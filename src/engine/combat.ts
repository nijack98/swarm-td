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
}

export interface DamageResolutionResult {
  totalDamage: number;
  shieldAbsorbed: number;
  hpDamage: number;
  remainingShieldHp: number;
  frontalBlocked: boolean;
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
 */
export function computeEffectiveMoveSpeed(
  baseSpeed: number,
  slowTimer: number,
  slowFactor: number,
  stunTimer: number,
  rallyTimer: number,
  rallyMult: number
): number {
  if (stunTimer > 0) return 0;
  let spd = baseSpeed;
  if (slowTimer > 0) {
    spd *= Math.max(0.2, 1 - Math.min(0.8, Math.max(0, slowFactor)));
  }
  if (rallyTimer > 0 && rallyMult > 1) {
    spd *= rallyMult;
  }
  return Math.max(0, spd);
}

/**
 * Resolves a single hit against an enemy's defenses (Armor, Flat Armor, Shred,
 * Frontal Riot Shield, Fire/Burn Resistance, +20% Shred amplification, and Boss Bio-Shield).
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

  let dmg = Math.max(1, input.rawDamage * (1 - effArmor) - effFlat);

  // 3. Fire / CBRN resistance (Pyro direct flame vs Hazmat / Siege-Walker)
  if (input.isFireDamage && input.burnResistance > 0) {
    const fireMitigation = Math.min(0.88, input.burnResistance * 0.8);
    dmg = Math.max(1, dmg * (1 - fireMitigation));
  }

  // 4. Riot Shielder frontal reduction (bypassed by AoE, flanking/rear shots, weakened by Shred)
  let frontalBlocked = false;
  if (
    !input.isAoE &&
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
      dmg = Math.max(1, dmg * (1 - effFrontBlock));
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

  // 6. Boss Bio-Shield absorption
  let shieldAbsorbed = 0;
  let remainingShieldHp = Math.max(0, input.bioShieldHp);
  let hpDamage = dmg;
  if (remainingShieldHp > 0) {
    shieldAbsorbed = Math.min(remainingShieldHp, dmg);
    remainingShieldHp -= shieldAbsorbed;
    hpDamage = dmg - shieldAbsorbed;
  }

  return {
    totalDamage: dmg,
    shieldAbsorbed,
    hpDamage,
    remainingShieldHp,
    frontalBlocked,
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
