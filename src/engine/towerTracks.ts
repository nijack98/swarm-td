import {
  PlayerModifiers,
  TowerDef,
  TowerTrackId,
  TowerTrackRanks,
} from '../config/types';
import { computeEffectiveBurnDps } from './combat';

export const MAX_STAT_TRACK_RANK = 5;
export const MAX_PERK_TRACK_RANK = 3;
/** 4 upgrades each on A, B, C (12) + 3 tiers on D = 15 total upgrades per combat tower. */
export const MAX_TOTAL_COMBAT_UPGRADES =
  (MAX_STAT_TRACK_RANK - 1) * 3 + MAX_PERK_TRACK_RANK;

export const SELL_REFUND_RATE = 0.7;

export function createDefaultTrackRanks(): TowerTrackRanks {
  return {
    damage: 1,
    fireRate: 1,
    coreStat: 1,
    uniquePerk: 0,
  };
}

/**
 * Safely normalizes arbitrary/legacy track ranks into valid bounded integers.
 */
export function normalizeTrackRanks(
  ranks?: Partial<TowerTrackRanks> | null
): TowerTrackRanks {
  const clampStat = (v: unknown) => {
    const n = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : 1;
    return Math.max(1, Math.min(MAX_STAT_TRACK_RANK, n));
  };
  const clampPerk = (v: unknown) => {
    const n = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : 0;
    return Math.max(0, Math.min(MAX_PERK_TRACK_RANK, n));
  };
  return {
    damage: clampStat(ranks?.damage),
    fireRate: clampStat(ranks?.fireRate),
    coreStat: clampStat(ranks?.coreStat),
    uniquePerk: clampPerk(ranks?.uniquePerk),
  };
}

export function getNextTrackUpgradeCost(
  def: TowerDef,
  ranks: TowerTrackRanks,
  trackId: TowerTrackId
): number | null {
  if (!def.tracks || def.archetype === 'barricade') return null;
  const norm = normalizeTrackRanks(ranks);
  if (trackId === 'uniquePerk') {
    if (norm.uniquePerk >= MAX_PERK_TRACK_RANK) return null;
    return def.tracks.uniquePerk.tiers[norm.uniquePerk]?.cost ?? null;
  }
  const current = norm[trackId];
  if (current >= MAX_STAT_TRACK_RANK) return null;
  return def.tracks[trackId].upgradeCosts[current - 1] ?? null;
}

export function getCheapestAvailableTrackCost(
  def: TowerDef,
  ranks: TowerTrackRanks
): number | null {
  if (!def.tracks || def.archetype === 'barricade') return null;
  const trackIds: TowerTrackId[] = ['damage', 'fireRate', 'coreStat', 'uniquePerk'];
  let best: number | null = null;
  for (const id of trackIds) {
    const cost = getNextTrackUpgradeCost(def, ranks, id);
    if (cost !== null && (best === null || cost < best)) {
      best = cost;
    }
  }
  return best;
}

export function countPurchasedTrackUpgrades(
  def: TowerDef,
  ranks: TowerTrackRanks
): number {
  if (!def.tracks || def.archetype === 'barricade') return 0;
  const norm = normalizeTrackRanks(ranks);
  return (
    norm.damage - 1 + (norm.fireRate - 1) + (norm.coreStat - 1) + norm.uniquePerk
  );
}

export function getMaxTrackUpgrades(def: TowerDef): number {
  if (!def.tracks || def.archetype === 'barricade') return 0;
  return MAX_TOTAL_COMBAT_UPGRADES;
}

export function computeSellRefund(
  totalInvested: number,
  hasUpgrades = true
): number {
  const safe = Math.max(0, Math.round(totalInvested));
  if (!hasUpgrades) return safe;
  return Math.max(0, Math.round(totalInvested * SELL_REFUND_RATE));
}

/**
 * Computes exact total purchase cost required to clone a combat turret:
 * base build cost + every purchased upgrade cost across Tracks A, B, C, and D.
 */
export function computeTowerCloneCost(
  def: TowerDef,
  ranks: Partial<TowerTrackRanks> | null | undefined,
  baseBuildCost?: number
): number {
  const base = Math.max(0, Math.round(baseBuildCost ?? def.buildCost));
  if (!def.tracks || def.archetype === 'barricade') return base;
  const norm = normalizeTrackRanks(ranks);
  let total = base;

  const statTracks: Array<'damage' | 'fireRate' | 'coreStat'> = [
    'damage',
    'fireRate',
    'coreStat',
  ];
  for (const id of statTracks) {
    const purchased = norm[id] - 1;
    const costs = def.tracks[id].upgradeCosts;
    for (let i = 0; i < purchased && i < costs.length; i++) {
      total += costs[i];
    }
  }
  for (let i = 0; i < norm.uniquePerk && i < def.tracks.uniquePerk.tiers.length; i++) {
    total += def.tracks.uniquePerk.tiers[i].cost;
  }
  return total;
}

export interface ResolvedTowerCombatStats {
  damage: number;
  fireRate: number;
  range: number;
  splashRadius: number;
  scatterRadius: number;
  coneAngleRad: number;
  slowFactor: number;
  slowDuration: number;
  burnDps: number;
  burnDuration: number;
  pierceCount: number;
  shredDuration: number;
  shredAmount: number;
  armorPierce: number;
  stunDuration: number;
  projectileSpeed: number;
  perkRank: number;
  mortarSalvoCount: number;
  mortarSecondShellMult: number;
  bossHeavyBonusMult: number;
  // Tesla
  chainJumps: number;
  chainJumpRadius: number;
  chainFalloff: number;
  chainForkCount: number;
  // Acid Spitter
  acidDps: number;
  acidDuration: number;
  acidVulnBonus: number;
  acidDeathBurst: boolean;
  // Radar
  radarRangeBonusPct: number;
  radarFireRateBonusPct: number;
  radarDamageBonusPct: number;
  radarArmorPierceBonus: number;
  // Flak
  flakMaxRampBonus: number;
  flakRampPerHit: number;
  // Marksman
  marksmanCritBonusPct: number;
  marksmanExecuteMult: number;
  marksmanMarkBonus: number;
  // Helios Beam
  heliosMaxRampBonus: number;
  heliosRampPerTick: number;
  heliosSplitBeam: boolean;
  // Ripper
  ripperBounces: number;
  ripperBounceRadius: number;
  ripperFalloff: number;
  ripperTwinBlades: boolean;
  ripperVulnBonus: number;
  // Torpedo Barge
  torpedoSalvoCount: number;
  torpedoSecondMult: number;
  // Thumper
  thumperAftershock: boolean;
  // EMP Disruptor
  empSilenceDuration: number;
  empBioShieldMult: number;
  empVulnBonus: number;
  empBreakStunDuration: number;
}

/**
 * Pure combat stat resolver merging all 4 independent tracks + global Skill Tree modifiers.
 */
export function resolveTowerCombatStats(
  def: TowerDef,
  ranks: TowerTrackRanks,
  mods: PlayerModifiers
): ResolvedTowerCombatStats {
  const norm = normalizeTrackRanks(ranks);
  const t0 = def.tiers[0];
  const tracks = def.tracks;
  const perk = norm.uniquePerk;

  if (!tracks || def.archetype === 'barricade') {
    return {
      damage: 0,
      fireRate: 0,
      range: 0,
      splashRadius: 0,
      scatterRadius: 0,
      coneAngleRad: 0,
      slowFactor: 0,
      slowDuration: 0,
      burnDps: 0,
      burnDuration: 0,
      pierceCount: 0,
      shredDuration: 0,
      shredAmount: 0,
      armorPierce: 0,
      stunDuration: 0,
      projectileSpeed: 0,
      perkRank: 0,
      mortarSalvoCount: 1,
      mortarSecondShellMult: 0,
      bossHeavyBonusMult: 1,
      chainJumps: 0,
      chainJumpRadius: 0,
      chainFalloff: 0.78,
      chainForkCount: 1,
      acidDps: 0,
      acidDuration: 0,
      acidVulnBonus: 0,
      acidDeathBurst: false,
      radarRangeBonusPct: 0,
      radarFireRateBonusPct: 0,
      radarDamageBonusPct: 0,
      radarArmorPierceBonus: 0,
      flakMaxRampBonus: 0,
      flakRampPerHit: 0,
      marksmanCritBonusPct: 0,
      marksmanExecuteMult: 1,
      marksmanMarkBonus: 0,
      heliosMaxRampBonus: 0,
      heliosRampPerTick: 0,
      heliosSplitBeam: false,
      ripperBounces: 0,
      ripperBounceRadius: 0,
      ripperFalloff: 0.85,
      ripperTwinBlades: false,
      ripperVulnBonus: 0,
      torpedoSalvoCount: 1,
      torpedoSecondMult: 0,
      thumperAftershock: false,
      empSilenceDuration: 0,
      empBioShieldMult: 1,
      empVulnBonus: 0,
      empBreakStunDuration: 0,
    };
  }

  const dmgIdx = norm.damage - 1;
  const rateIdx = norm.fireRate - 1;
  const coreIdx = norm.coreStat - 1;

  const baseDamage = tracks.damage.values[dmgIdx];
  const baseFireRate = tracks.fireRate.values[rateIdx];
  const corePrimary = tracks.coreStat.values[coreIdx];
  const coreSecondary = tracks.coreStat.secondaryValues?.[coreIdx] ?? 0;

  let range = t0.range;
  let splashRadius = t0.splashRadius ?? 0;
  let scatterRadius = def.baseScatterRadius ?? 0;
  let coneAngleRad = t0.coneAngleRad ?? 0.72;
  let slowFactor = t0.slowFactor ?? 0;
  let slowDuration = t0.slowDuration ?? 2.2;
  let burnDps = 0;
  let burnDuration = 2.6;
  let pierceCount = t0.pierceCount ?? 1;
  let shredDuration = 0;
  let shredAmount = 0;
  let armorPierce = t0.armorPierce ?? 0;
  let stunDuration = 0;
  let projectileSpeed = t0.projectileSpeed ?? 700;
  let mortarSalvoCount = 1;
  let mortarSecondShellMult = 0;
  let bossHeavyBonusMult = 1;
  let chainJumps = 0;
  let chainJumpRadius = 0;
  let chainFalloff = 0.78;
  let chainForkCount = 1;
  let acidDps = 0;
  let acidDuration = 0;
  let acidVulnBonus = 0;
  let acidDeathBurst = false;
  let radarRangeBonusPct = 0;
  let radarFireRateBonusPct = 0;
  let radarDamageBonusPct = 0;
  let radarArmorPierceBonus = 0;
  let flakMaxRampBonus = 0;
  let flakRampPerHit = 0;
  let marksmanCritBonusPct = 0;
  let marksmanExecuteMult = 1;
  let marksmanMarkBonus = 0;
  let heliosMaxRampBonus = 0;
  let heliosRampPerTick = 0;
  let heliosSplitBeam = false;
  let ripperBounces = 0;
  let ripperBounceRadius = 0;
  let ripperFalloff = 0.85;
  let ripperTwinBlades = false;
  let ripperVulnBonus = 0;
  let torpedoSalvoCount = 1;
  let torpedoSecondMult = 0;
  let thumperAftershock = false;
  let empSilenceDuration = 0;
  let empBioShieldMult = 1;
  let empVulnBonus = 0;
  let empBreakStunDuration = 0;

  if (def.archetype === 'kinetic') {
    range = corePrimary;
    armorPierce = 0.1 + (perk >= 3 ? 0.35 : perk >= 1 ? 0.2 : 0);
    projectileSpeed = 680 + rateIdx * 35;
  } else if (def.archetype === 'flamethrower') {
    const trackADamageScale = baseDamage / Math.max(1, t0.damage);
    burnDps = corePrimary * trackADamageScale * (perk >= 2 ? 1.35 : 1);
    range = coreSecondary > 0 ? coreSecondary : t0.range;
    coneAngleRad = (0.72 + coreIdx * 0.05) * (perk >= 1 ? 1.3 : 1);
    burnDuration = (2.6 + coreIdx * 0.3) * (perk >= 2 ? 1.5 : 1);
    armorPierce = 0.2 + coreIdx * 0.04;
  } else if (def.archetype === 'gunboat') {
    range = corePrimary;
    splashRadius = coreSecondary + (perk >= 3 ? 20 : 0);
    armorPierce = 0.2 + (perk >= 1 ? 0.2 : 0);
    projectileSpeed = 740 + rateIdx * 35;
  } else if (def.archetype === 'cryo') {
    slowFactor = corePrimary / 100;
    range = coreSecondary > 0 ? coreSecondary : t0.range;
    splashRadius = range;
    slowDuration = (2.2 + coreIdx * 0.35) * (perk >= 3 ? 1.65 : 1);
    shredAmount = perk >= 3 ? 0.28 : perk >= 1 ? 0.15 : 0;
    shredDuration = perk >= 1 ? slowDuration : 0;
    stunDuration = perk >= 2 ? 0.35 : 0;
  } else if (def.archetype === 'railgun') {
    pierceCount = corePrimary + (perk >= 3 ? 2 : 0);
    shredDuration = coreSecondary > 0 ? coreSecondary : 4.5;
    shredAmount = perk >= 3 ? 0.6 : 0.35 + coreIdx * 0.05;
    range = t0.range * (perk >= 1 ? 1.18 : 1);
    coneAngleRad = (def.railgunConeAngleRad ?? 0.54) * (perk >= 1 ? 1.2 : 1);
    armorPierce = perk >= 3 ? 1.0 : Math.min(1, 0.9 + coreIdx * 0.02);
    bossHeavyBonusMult = perk >= 2 ? 1.3 : 1;
  } else if (def.archetype === 'mortar') {
    range = 9999; // Global targetable zone outside minRange
    scatterRadius = Math.max(8, Math.round(corePrimary * (perk >= 3 ? 0.75 : 1)));
    splashRadius =
      (coreSecondary > 0 ? coreSecondary : 68) * (perk >= 1 ? 1.1 : 1);
    stunDuration = perk >= 3 ? 1.05 : perk >= 2 ? 0.8 : perk >= 1 ? 0.7 : 0.45;
    mortarSalvoCount = perk >= 2 ? 2 : 1;
    mortarSecondShellMult = perk >= 3 ? 0.75 : perk >= 2 ? 0.55 : 0;
    armorPierce = 0.35 + coreIdx * 0.05;
    projectileSpeed = 315 + rateIdx * 16;
  } else if (def.archetype === 'tesla') {
    chainJumps = corePrimary;
    pierceCount = corePrimary;
    range = coreSecondary > 0 ? coreSecondary : t0.range;
    chainJumpRadius = (82 + coreIdx * 6) * (perk >= 1 ? 1.25 : 1);
    armorPierce = 0.25 + (perk >= 1 ? 0.15 : 0);
    stunDuration = perk >= 2 ? 0.28 : 0;
    chainFalloff = perk >= 3 ? 1.0 : 0.82;
    chainForkCount = perk >= 3 ? 2 : 1;
  } else if (def.archetype === 'acid') {
    shredAmount = corePrimary / 100;
    shredDuration = 4.0 + coreIdx * 0.4;
    splashRadius = coreSecondary > 0 ? coreSecondary : 44;
    range = t0.range * (perk >= 1 ? 1.2 : 1);
    acidDps = baseDamage * 0.65;
    acidDuration = 3.2 * (perk >= 1 ? 1.25 : 1);
    acidVulnBonus = perk >= 2 ? 0.15 : 0;
    acidDeathBurst = perk >= 3;
    armorPierce = 0.4 + coreIdx * 0.05;
    projectileSpeed = 460 + rateIdx * 24;
  } else if (def.archetype === 'radar') {
    range = corePrimary;
    radarRangeBonusPct = baseDamage;
    radarFireRateBonusPct = baseFireRate;
    radarDamageBonusPct = perk >= 3 ? 22 : perk >= 1 ? 10 : 0;
    radarArmorPierceBonus = perk >= 3 ? 0.2 : perk >= 2 ? 0.15 : 0;
  } else if (def.archetype === 'flak') {
    flakMaxRampBonus = corePrimary / 100;
    flakRampPerHit = perk >= 1 ? 0.14 : 0.08;
    range = coreSecondary > 0 ? coreSecondary : t0.range;
    armorPierce = 0.25 + (perk >= 1 ? 0.25 : 0);
    bossHeavyBonusMult = perk >= 2 ? 1.3 : 1;
    shredAmount = perk >= 3 ? 0.25 : 0;
    shredDuration = perk >= 3 ? 3.5 : 0;
    projectileSpeed = 760 + rateIdx * 36;
  } else if (def.archetype === 'marksman') {
    range = corePrimary;
    marksmanCritBonusPct = coreSecondary > 0 ? coreSecondary : 25;
    armorPierce = perk >= 3 ? 1.0 : 0.45 + (perk >= 1 ? 0.25 : 0);
    marksmanExecuteMult = perk >= 2 ? 1.4 : 1;
    marksmanMarkBonus = perk >= 3 ? 0.2 : 0;
    projectileSpeed = 980 + rateIdx * 40;
  } else if (def.archetype === 'helios') {
    heliosMaxRampBonus = corePrimary / 100;
    heliosRampPerTick = perk >= 2 ? 0.18 : 0.09;
    range = coreSecondary > 0 ? coreSecondary : t0.range;
    armorPierce = 0.35 + (perk >= 1 ? 0.2 : 0);
    if (perk >= 1) {
      burnDps = baseDamage * 2.2;
      burnDuration = 2.6;
    }
    heliosSplitBeam = perk >= 3;
  } else if (def.archetype === 'ripper') {
    ripperBounces = corePrimary;
    pierceCount = corePrimary;
    range = coreSecondary > 0 ? coreSecondary : t0.range;
    ripperBounceRadius = (86 + coreIdx * 6) * (perk >= 2 ? 1.35 : 1);
    ripperFalloff = perk >= 2 ? 1.0 : 0.85;
    ripperTwinBlades = perk >= 3;
    ripperVulnBonus = perk >= 1 ? 0.1 : 0;
    armorPierce = 0.15 + (perk >= 1 ? 0.2 : 0);
    projectileSpeed = 540 + rateIdx * 28;
  } else if (def.archetype === 'torpedo_barge') {
    range = corePrimary;
    splashRadius = coreSecondary > 0 ? coreSecondary : 56;
    shredAmount = perk >= 1 ? 0.22 : 0;
    shredDuration = perk >= 1 ? 4.0 : 0;
    torpedoSalvoCount = perk >= 2 ? 2 : 1;
    torpedoSecondMult = perk >= 2 ? 0.65 : 0;
    stunDuration = perk >= 3 ? 0.65 : 0;
    bossHeavyBonusMult = perk >= 3 ? 1.25 : 1;
    armorPierce = 0.35 + coreIdx * 0.05;
    projectileSpeed = 390 + rateIdx * 22;
  } else if (def.archetype === 'thumper') {
    range = corePrimary;
    splashRadius = corePrimary;
    stunDuration = coreSecondary > 0 ? coreSecondary : 0.35;
    slowFactor = perk >= 1 ? 0.3 : 0;
    slowDuration = perk >= 1 ? 2.5 : 0;
    shredAmount = perk >= 2 ? 0.2 : 0;
    shredDuration = perk >= 2 ? 4.0 : 0;
    thumperAftershock = perk >= 3;
    armorPierce = 0.2 + coreIdx * 0.04;
  } else if (def.archetype === 'emp') {
    empSilenceDuration = corePrimary;
    range = coreSecondary > 0 ? coreSecondary : t0.range;
    splashRadius = range;
    empBioShieldMult = perk >= 1 ? 4.5 : 3.5;
    empVulnBonus = perk >= 2 ? 0.18 : 0;
    empBreakStunDuration = perk >= 3 ? 0.45 : 0;
    armorPierce = 0.35 + coreIdx * 0.05;
  }

  const tb = mods.turretBonuses?.[def.id];
  const tbDmg = tb?.damageMult ?? 1;
  const tbRate = tb?.fireRateMult ?? 1;
  const tbRange = tb?.rangeMult ?? 1;
  const tbSplash = tb?.splashRadiusMult ?? 1;
  const tbBurnDur = tb?.burnDurationMult ?? 1;
  const tbCryo = tb?.cryoPowerMult ?? 1;
  const tbShredDur = tb?.shredDurationMult ?? 1;
  const tbShredBonus = tb?.shredAmountBonus ?? 0;
  const tbPierce = tb?.bonusPierce ?? 0;

  const isRadar = def.archetype === 'radar';
  const relicWaterDmg = def.placementType === 'water' ? (mods.relicWaterDmgMult ?? 1) : 1;
  const relicWaterRange = def.placementType === 'water' ? (mods.relicWaterRangeMult ?? 1) : 1;
  const relicLongRange =
    def.archetype === 'marksman' || def.archetype === 'railgun'
      ? (mods.relicLongRangeMult ?? 1)
      : 1;
  const relicDotMult = mods.relicBurnAcidDotMult ?? 1;

  return {
    damage: isRadar ? 0 : baseDamage * mods.damageMult * tbDmg * relicWaterDmg,
    fireRate: isRadar ? 0 : baseFireRate * mods.fireRateMult * tbRate,
    range:
      def.archetype === 'mortar'
        ? range
        : range * mods.rangeMult * tbRange * relicWaterRange * relicLongRange,
    splashRadius: splashRadius * mods.aoeRadiusMult * tbSplash,
    scatterRadius,
    coneAngleRad: coneAngleRad * Math.min(1.3, mods.aoeRadiusMult),
    slowFactor: Math.min(
      0.8,
      slowFactor *
        (1 + (mods.statusMasteryMult - 1) * 0.5) *
        (1 + (tbCryo - 1) * 0.35)
    ),
    slowDuration: slowDuration * mods.slowDurationMult * tbCryo,
    burnDps: burnDps * mods.damageMult * mods.statusMasteryMult * tbDmg * relicDotMult,
    burnDuration: burnDuration * mods.statusMasteryMult * tbBurnDur,
    pierceCount: pierceCount + tbPierce,
    shredDuration: shredDuration * mods.statusMasteryMult * tbShredDur,
    shredAmount: Math.min(0.85, shredAmount + tbShredBonus),
    armorPierce: Math.min(1, armorPierce + mods.armorPierceBonus),
    stunDuration,
    projectileSpeed,
    perkRank: perk,
    mortarSalvoCount,
    mortarSecondShellMult,
    bossHeavyBonusMult,
    chainJumps,
    chainJumpRadius,
    chainFalloff,
    chainForkCount,
    acidDps: acidDps * mods.damageMult * mods.statusMasteryMult * tbDmg * relicDotMult,
    acidDuration: acidDuration * mods.statusMasteryMult * tbShredDur,
    acidVulnBonus,
    acidDeathBurst,
    radarRangeBonusPct: isRadar ? radarRangeBonusPct * tbDmg : 0,
    radarFireRateBonusPct: isRadar ? radarFireRateBonusPct * tbRate : 0,
    radarDamageBonusPct,
    radarArmorPierceBonus,
    flakMaxRampBonus,
    flakRampPerHit,
    marksmanCritBonusPct,
    marksmanExecuteMult,
    marksmanMarkBonus,
    heliosMaxRampBonus,
    heliosRampPerTick,
    heliosSplitBeam,
    ripperBounces,
    ripperBounceRadius,
    ripperFalloff,
    ripperTwinBlades,
    ripperVulnBonus,
    torpedoSalvoCount,
    torpedoSecondMult,
    thumperAftershock,
    empSilenceDuration: empSilenceDuration * mods.statusMasteryMult,
    empBioShieldMult,
    empVulnBonus,
    empBreakStunDuration,
  };
}

/**
 * Formats a concise human-readable stat value for Track A/B/C rows (`current -> next`).
 */
export function formatTrackStatValue(
  def: TowerDef,
  trackId: 'damage' | 'fireRate' | 'coreStat',
  rank: number
): string {
  if (!def.tracks) return '-';
  const idx = Math.max(0, Math.min(MAX_STAT_TRACK_RANK - 1, rank - 1));
  const track = def.tracks[trackId];
  const primary = track.values[idx];
  const secondary = track.secondaryValues?.[idx];

  if (def.archetype === 'radar') {
    if (trackId === 'damage') return `+${Math.round(primary)}% RNG`;
    if (trackId === 'fireRate') return `+${Math.round(primary)}% ROF`;
    return `${Math.round(primary)}u Aura`;
  }

  if (trackId === 'damage') {
    return `${Math.round(primary)} DMG`;
  }
  if (trackId === 'fireRate') {
    return `${primary.toFixed(2).replace(/\.?0+$/, '')}/s`;
  }

  // Track C — Tower-specific Core Stat formatting
  if (def.archetype === 'kinetic') {
    return `${Math.round(primary)}u`;
  }
  if (def.archetype === 'flamethrower') {
    return `${Math.round(primary)}/s · ${Math.round(secondary ?? 115)}u`;
  }
  if (def.archetype === 'gunboat') {
    return secondary && secondary > 0
      ? `${Math.round(primary)}u · ${Math.round(secondary)}u AoE`
      : `${Math.round(primary)}u`;
  }
  if (def.archetype === 'cryo') {
    return `${Math.round(primary)}% · ${Math.round(secondary ?? 132)}u`;
  }
  if (def.archetype === 'railgun') {
    return `${Math.round(primary)} Pierce · ${(secondary ?? 4.5).toFixed(1)}s`;
  }
  if (def.archetype === 'mortar') {
    return `±${Math.round(primary)}u · ${Math.round(secondary ?? 68)}u AoE`;
  }
  if (def.archetype === 'tesla') {
    return `${Math.round(primary)} Jumps · ${Math.round(secondary ?? 150)}u`;
  }
  if (def.archetype === 'acid') {
    return `${Math.round(primary)}% Shred · ${Math.round(secondary ?? 44)}u AoE`;
  }
  if (def.archetype === 'flak') {
    return `+${Math.round(primary)}% Ramp · ${Math.round(secondary ?? 175)}u`;
  }
  if (def.archetype === 'marksman') {
    return `${Math.round(primary)}u · +${Math.round(secondary ?? 25)}% Crit`;
  }
  if (def.archetype === 'helios') {
    return `+${Math.round(primary)}% Heat · ${Math.round(secondary ?? 185)}u`;
  }
  if (def.archetype === 'ripper') {
    return `${Math.round(primary)} Bounces · ${Math.round(secondary ?? 155)}u`;
  }
  if (def.archetype === 'torpedo_barge') {
    return `${Math.round(primary)}u · ${Math.round(secondary ?? 56)}u AoE`;
  }
  if (def.archetype === 'thumper') {
    return `${Math.round(primary)}u · ${(secondary ?? 0.35).toFixed(2)}s Stun`;
  }
  if (def.archetype === 'emp') {
    return `${primary.toFixed(1)}s Silence · ${Math.round(secondary ?? 165)}u`;
  }
  return `${primary}`;
}

export interface PyroContactEffect {
  directDamage: number;
  applyBurn: boolean;
  effectiveBurnDps: number;
  burnDuration: number;
}

/**
 * Pyro burn-refresh rework:
 * - Initial contact on an unburned enemy applies Burn DoT and deals 1 ignition hit.
 * - Subsequent hits on an already-burning enemy refresh Burn duration / upgrade peak DPS
 *   with ZERO repeated direct "shotgun" damage.
 * - Fire-immune enemies (burnResistance >= 1) take no burn or direct ignition damage.
 */
export function resolvePyroContactEffect(params: {
  wasBurning: boolean;
  initialDamage: number;
  burnDps: number;
  burnDuration: number;
  burnResistance: number;
}): PyroContactEffect {
  const effectiveBurnDps = computeEffectiveBurnDps(params.burnDps, params.burnResistance);
  if (effectiveBurnDps <= 0) {
    return {
      directDamage: 0,
      applyBurn: false,
      effectiveBurnDps: 0,
      burnDuration: 0,
    };
  }
  return {
    directDamage: params.wasBurning ? 0 : params.initialDamage,
    applyBurn: true,
    effectiveBurnDps,
    burnDuration: params.burnDuration,
  };
}

/**
 * Acid Spitter (T-08) splash & chain-reaction balance constants (`v0.12.6-alpha`).
 * Preserves primary corrosive armor-melt support while preventing infinite
 * death-burst chain reactions or uncapped lane-wide DoT propagation.
 */
export const ACID_SPLASH_MAX_SECONDARY = 4;
export const ACID_SPLASH_SECONDARY_DMG_MULT = 0.5;
export const ACID_SPLASH_SECONDARY_DOT_MULT = 0.55;
export const ACID_SPLASH_SECONDARY_DUR_MULT = 0.65;
export const ACID_SPLASH_SECONDARY_SHRED_MULT = 0.6;
export const ACID_SPLASH_SECONDARY_SHRED_DUR_MULT = 0.75;
export const ACID_SPLASH_SECONDARY_VULN_MULT = 0.6;

export const ACID_BURST_RADIUS = 45;
export const ACID_BURST_MAX_TARGETS = 3;
export const ACID_BURST_MAX_CHAIN_DEPTH = 1;
export const ACID_BURST_DMG_DECAY = 0.45;
export const ACID_BURST_DOT_DECAY = 0.45;
export const ACID_BURST_DURATION = 1.5;
export const ACID_BURST_SHRED_TRANSFER = 0.4;
export const ACID_BURST_TARGET_COOLDOWN = 2.0;

export function canTriggerAcidDeathBurst(params: {
  acidTimer: number;
  acidChainDepth: number;
  synergyDepth: number;
  hasPerkLv3: boolean;
}): boolean {
  return (
    params.hasPerkLv3 &&
    params.acidTimer > 0 &&
    params.acidChainDepth < ACID_BURST_MAX_CHAIN_DEPTH &&
    params.synergyDepth === 0
  );
}

export function computeAcidBurstPayload(
  sourceAcidDps: number,
  sourceShredAmount = 0
): {
  burstDamage: number;
  secondaryDps: number;
  secondaryDuration: number;
  secondaryShredAmount: number;
  secondaryShredDuration: number;
} {
  const safeDps = Math.max(0, sourceAcidDps);
  const safeShred = Math.max(0, Math.min(0.85, sourceShredAmount));
  return {
    burstDamage: safeDps * ACID_BURST_DMG_DECAY,
    secondaryDps: safeDps * ACID_BURST_DOT_DECAY,
    secondaryDuration: ACID_BURST_DURATION,
    secondaryShredAmount: safeShred * ACID_BURST_SHRED_TRANSFER,
    secondaryShredDuration: ACID_BURST_DURATION,
  };
}

