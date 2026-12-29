/**
 * Pure, decoupled combat & status-effect math for zero-GC simulation and unit testing.
 * Handles Armor, Flat Armor, Armor Shred, Armor Pierce, Riot Shielder frontal reduction,
 * Hazmat Burn resistance, Stun/Slow/Rally movement speed, and Bio-Shield absorption.
 */

import { ARMOR_SHRED_DAMAGE_AMP } from './synergies';

export interface DamageResolutionInput {
  rawDamage: number;
  armor: number;
  flatArmor: number;
  armorPierce: number;
  shredAmount: number;
  /** True when the enemy currently has the Railgun Armor Shred debuff (+20% all incoming damage). */
  shredActive?: boolean;
  frontalReduction: number;
  burnResistance: number;
  isFireDamage: boolean;
  isAoE: boolean;
  /** Enemy facing angle in radians. */
  enemyAngle: number;
  /** Optional vector from enemy position toward the attacker/projectile source. */
  toSourceX?: number;
  toSourceY?: number;
  /** Combined bonus damage taken multiplier (e.g. Spotlight Mark + Slime/Acid vulnerability). */
  damageTakenBonus?: number;
  /** Current active Bio-Shield HP (0 if none). */
  bioShieldHp: number;
  /**
   * Optional frame delta (seconds) for continuous per-frame DoT/hazard ticks
   * (Pyro Burn, Acid DoT, Spike Strip). Scales flat armor and the minimum damage floor
   * proportionally by `tickDt` so low-DPS DoTs never get floored to 60 DPS at 60 FPS.
   */
  tickDt?: number;
  /** Optional Reactive Breacher post-armor per-hit damage cap (0 = none). */
  reactiveHitCap?: number;
  /** True when enemy currently has Acid DoT active (disables ERA hit cap). */
  acidActive?: boolean;
  /** True for continuous Helios Beam hits (bypasses ERA hit cap). */
  bypassesEraCap?: boolean;
  /** Optional multiplier applied against active Bio-Shields (EMP = 3.5x..8.5x). */
  bioShieldDamageMult?: number;
  /** Optional fraction of enemy Fire/Burn resistance bypassed (0..1). */
  fireResistBypass?: number;
  /** True when the attack bypasses Riot Shielder frontal block (e.g. Tungsten Sabots / Hydrofluoric Melt). */
  ignoresFrontalShield?: boolean;
}

export const BOSS_SLOW_RESISTANCE = 0.5;
export const BOSS_MAX_SLOW_FACTOR = 0.35;
export const SIGNAL_JAMMER_BONUS_PENALTY = 0.5;
export const REACTIVE_BREACHER_HIT_CAP = 95;
export const EMP_BASE_BIOSHIELD_MULT = 3.5;

/**
 * Signal Jammer cuts positive external buff bonuses by 50% — reduced by Radar Jammer Shield (`0..1`),
 * and never below 0% so turret multipliers never drop beneath 100% base stats.
 */
export function applySignalJammerToBuffBonus(
  bonusPct: number,
  isJammed: boolean,
  penalty: number = SIGNAL_JAMMER_BONUS_PENALTY,
  jammerShieldFrac = 0
): number {
  const safe = Math.max(0, bonusPct);
  if (!isJammed) return safe;
  const shield = Math.max(0, Math.min(1, jammerShieldFrac));
  const clampedPenalty = Math.max(0, Math.min(1, penalty)) * (1 - shield);
  return safe * (1 - clampedPenalty);
}

/**
 * Clamps knockback (`deltaAlongPath < 0` = pushed backward toward spawn) or magnetic pull
 * strictly within the enemy's active road edge `[0, edgeLength]` so displacement can NEVER
 * push an enemy off-map, across disconnected edges, or corrupt wave-clear state.
 *
 * `edgeForward === 1`: enemy travels `0 -> edgeLength` toward base (`+` progress = toward base).
 * `edgeForward === 0`: enemy travels `edgeLength -> 0` toward base (`-` progress = toward base).
 * `signedTowardBaseDelta`: negative = knockback away from base; positive = pull toward base.
 */
export function clampDisplacementToEdgeProgress(
  currentProgress: number,
  edgeLength: number,
  edgeForward: number,
  signedTowardBaseDelta: number,
  margin = 1.5
): { nextProgress: number; appliedTowardBaseDelta: number } {
  const safeLen = Math.max(0, edgeLength);
  if (safeLen <= margin * 2) {
    const clamped = Math.max(0, Math.min(safeLen, currentProgress));
    return { nextProgress: clamped, appliedTowardBaseDelta: 0 };
  }
  const minP = margin;
  const maxP = safeLen - margin;
  const rawProgressDelta =
    edgeForward === 1 ? signedTowardBaseDelta : -signedTowardBaseDelta;
  const nextProgress = Math.max(
    minP,
    Math.min(maxP, currentProgress + rawProgressDelta)
  );
  const actualProgressDelta = nextProgress - currentProgress;
  const appliedTowardBaseDelta =
    edgeForward === 1 ? actualProgressDelta : -actualProgressDelta;
  return { nextProgress, appliedTowardBaseDelta };
}

/**
 * Brood Carrier spawns 3 Brood Mites on death, or 2 if cauterized by Burn or Acid.
 */
export function computeBroodCarrierMiteCount(
  burnTimer: number,
  acidTimer: number
): number {
  return burnTimer > 0 || acidTimer > 0 ? 2 : 3;
}

export interface DamageResolutionResult {
  totalDamage: number;
  shieldAbsorbed: number;
  hpDamage: number;
  remainingShieldHp: number;
  frontalBlocked: boolean;
  eraCapped: boolean;
}

/**
 * Returns true if an incoming hit arrives within the enemy's frontal ~145° shield arc.
 * `toSourceX/Y` points FROM the enemy TOWARD the attacker or projectile origin.
 */
export function isFrontalHit(
  enemyAngle: number,
  toSourceX: number,
  toSourceY: number
): boolean {
  const len = Math.hypot(toSourceX, toSourceY);
  if (len < 1e-4) return false;
  const fx = Math.cos(enemyAngle);
  const fy = Math.sin(enemyAngle);
  const dot = (fx * toSourceX + fy * toSourceY) / len;
  // cos(72.5°) ≈ 0.30 — frontal ~145° shield cone; side/flank & rear shots bypass
  return dot > 0.3;
}

/**
 * Computes effective Burn DPS after applying an enemy's Burn resistance.
 */
export function computeEffectiveBurnDps(
  baseBurnDps: number,
  burnResistance: number
): number {
  if (baseBurnDps <= 0) return 0;
  const clamped = Math.min(1, Math.max(0, burnResistance));
  if (clamped >= 0.99) return 0;
  return baseBurnDps * (1 - clamped);
}

/**
 * Computes effective movement speed accounting for Stun, Cryo Slow, and Commander Rally Pulse.
 * Bosses resist 50% of slow strength and are capped at 35% max slow.
 */
export function computeEffectiveMoveSpeed(
  baseSpeed: number,
  slowTimer: number,
  slowFactor: number,
  stunTimer: number,
  rallyTimer: number,
  rallyMult: number,
  isBoss = false
): number {
  if (stunTimer > 0) return 0;
  let spd = baseSpeed;
  if (slowTimer > 0) {
    const rawSlow = Math.max(0, slowFactor);
    const effSlow = isBoss
      ? Math.min(BOSS_MAX_SLOW_FACTOR, rawSlow * (1 - BOSS_SLOW_RESISTANCE))
      : Math.min(0.8, rawSlow);
    spd *= Math.max(0.2, 1 - effSlow);
  }
  if (rallyTimer > 0 && rallyMult > 1) {
    spd *= rallyMult;
  }
  return Math.max(0, spd);
}

/**
 * Resolves a single hit against an enemy's defenses (Armor, Flat Armor, Shred,
 * Frontal Riot Shield, Fire/Burn Resistance, +20% Shred amplification, ERA hit cap, and Bio-Shield).
 */
export function resolveEnemyDamage(
  input: DamageResolutionInput
): DamageResolutionResult {
  const pierce = Math.min(1, Math.max(0, input.armorPierce));
  const shred = Math.min(0.85, Math.max(0, input.shredAmount));

  // 1. Armor Shred directly strips base armor before percentage Armor Pierce applies
  const shreddedArmor = Math.max(0, input.armor - shred);
  const effArmor = shreddedArmor * (1 - pierce);

  // 2. Flat armor reduction blunts light rapid-fire shots, bypassed by high pierce or shred
  const flatBypass = Math.min(1, pierce * 0.85 + shred * 1.15);
  const effFlat = Math.max(0, input.flatArmor) * (1 - flatBypass);

  const isContinuousTick =
    typeof input.tickDt === 'number' &&
    Number.isFinite(input.tickDt) &&
    input.tickDt > 0;
  const effFlatScaled = isContinuousTick ? effFlat * input.tickDt! : effFlat;
  const minDamageFloor = isContinuousTick
    ? Math.min(Math.max(0, input.rawDamage), input.tickDt!)
    : 1;

  let dmg = Math.max(
    minDamageFloor,
    input.rawDamage * (1 - effArmor) - effFlatScaled
  );

  // 3. Fire / CBRN resistance (Pyro / Helios vs Hazmat / Siege-Walker, reduced by fireResistBypass)
  if (input.isFireDamage && input.burnResistance > 0) {
    const bypass = Math.max(0, Math.min(1, input.fireResistBypass ?? 0));
    const effBurnRes = input.burnResistance * (1 - bypass);
    const fireMitigation = Math.min(0.88, effBurnRes * 0.8);
    if (fireMitigation > 0) {
      dmg = Math.max(minDamageFloor, dmg * (1 - fireMitigation));
    }
  }

  // 4. Riot Shielder frontal reduction (bypassed by AoE, ignoresFrontalShield, flanking/rear shots, weakened by Shred)
  let frontalBlocked = false;
  if (
    !input.isAoE &&
    !input.ignoresFrontalShield &&
    input.frontalReduction > 0 &&
    input.toSourceX !== undefined &&
    input.toSourceY !== undefined &&
    isFrontalHit(input.enemyAngle, input.toSourceX, input.toSourceY)
  ) {
    const effFrontBlock = Math.max(
      0,
      input.frontalReduction * (1 - shred * 0.8)
    );
    if (effFrontBlock > 0.05) {
      frontalBlocked = true;
      dmg = Math.max(minDamageFloor, dmg * (1 - effFrontBlock));
    }
  }

  // 5. Combined Arms Armor Shred amplification (+20% incoming damage from ALL sources)
  if (input.shredActive) {
    dmg *= 1 + ARMOR_SHRED_DAMAGE_AMP;
  }

  // 5b. Spotlight Mark + Slime / Acid vulnerability bonus damage taken
  if (input.damageTakenBonus && input.damageTakenBonus > 0) {
    dmg *= 1 + input.damageTakenBonus;
  }

  // 5c. Reactive Breacher ERA post-armor per-hit cap (disabled by Shred, Acid, or Helios Beam)
  let eraCapped = false;
  const eraActive =
    (input.reactiveHitCap ?? 0) > 0 &&
    !input.shredActive &&
    !input.acidActive &&
    !input.bypassesEraCap;
  if (eraActive && dmg > input.reactiveHitCap!) {
    dmg = input.reactiveHitCap!;
    eraCapped = true;
  }

  // 6. Bio-Shield absorption (supports EMP bonus multiplier vs shields)
  let shieldAbsorbed = 0;
  let remainingShieldHp = Math.max(0, input.bioShieldHp);
  let hpDamage = dmg;
  const shieldMult = Math.max(1, input.bioShieldDamageMult ?? 1);
  if (remainingShieldHp > 0) {
    const effectiveVsShield = dmg * shieldMult;
    if (effectiveVsShield <= remainingShieldHp) {
      shieldAbsorbed = effectiveVsShield;
      remainingShieldHp -= effectiveVsShield;
      hpDamage = 0;
    } else {
      shieldAbsorbed = remainingShieldHp;
      const leftoverFraction = Math.max(0, 1 - remainingShieldHp / effectiveVsShield);
      remainingShieldHp = 0;
      hpDamage = dmg * leftoverFraction;
    }
  }

  return {
    totalDamage: dmg,
    shieldAbsorbed,
    hpDamage,
    remainingShieldHp,
    frontalBlocked,
    eraCapped,
  };
}

/**
 * Global external buff-stack cap (`v0.12.4-alpha`, raised from 2.25x to 2.50x)
 * so stacked Platform + Radar + Beacon + Slime multipliers stay rewarding without runaway scaling.
 */
export const GLOBAL_BUFF_STACK_CAP = 2.5;

export function clampExternalBuffMultipliers(
  damageMult: number,
  fireRateMult: number,
  cap: number = GLOBAL_BUFF_STACK_CAP
): { damageMult: number; fireRateMult: number } {
  const safeDmg = Math.max(1, damageMult);
  const safeRof = Math.max(1, fireRateMult);
  const combined = safeDmg * safeRof;
  if (combined <= cap) {
    return { damageMult: safeDmg, fireRateMult: safeRof };
  }
  const scale = Math.sqrt(cap / combined);
  return {
    damageMult: Math.max(1, safeDmg * scale),
    fireRateMult: Math.max(1, safeRof * scale),
  };
}
