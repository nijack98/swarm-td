import { getTowerActiveBarrelCount } from '../config/towers';
import {
  PlayerModifiers,
  TowerActivePathId,
  TowerBranchPathDef,
  TowerBranchPathId,
  TowerDef,
  TowerDeliveryMode,
  TowerHazardZoneSpec,
  TowerPathTierEffects,
  TowerTrackId,
  TowerTrackRanks,
} from '../config/types';
import { computeEffectiveBurnDps } from './combat';
import {
  clampBurstNovaRadius,
  clampHazardZoneRadius,
  clampImpactSplashRadius,
  clampLanePullRadius,
  clampStackedAoeMult,
} from './hitboxes';
import {
  formatBlastLabel,
  formatDistanceTiles,
  formatScatterLabel,
} from '../config/units';

export const MAX_STAT_TRACK_RANK = 5;
export const MAX_PERK_TRACK_RANK = 5;
/** 4 upgrades each on A, B, C (12) + 5 tiers on the chosen specialization path = 17 max upgrades per combat tower. */
export const MAX_TOTAL_COMBAT_UPGRADES =
  (MAX_STAT_TRACK_RANK - 1) * 3 + MAX_PERK_TRACK_RANK;

export const SELL_REFUND_RATE = 0.7;

export function createDefaultTrackRanks(): TowerTrackRanks {
  return {
    damage: 1,
    fireRate: 1,
    coreStat: 1,
    uniquePerk: 0,
    perkPath: null,
  };
}

/**
 * Safely normalizes arbitrary/legacy track ranks into valid bounded integers
 * and enforces the mutual-exclusion invariant (`uniquePerk === 0 => perkPath === null`).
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
  const uniquePerk = clampPerk(ranks?.uniquePerk);
  const perkPath: TowerBranchPathId | null =
    uniquePerk <= 0 ? null : ranks?.perkPath === 'B' ? 'B' : 'A';

  return {
    damage: clampStat(ranks?.damage),
    fireRate: clampStat(ranks?.fireRate),
    coreStat: clampStat(ranks?.coreStat),
    uniquePerk,
    perkPath,
  };
}

export function getActivePathId(
  ranks?: Partial<TowerTrackRanks> | null
): TowerActivePathId {
  const norm = normalizeTrackRanks(ranks);
  if (norm.uniquePerk <= 0 || !norm.perkPath) return 'none';
  return norm.perkPath;
}

export function isBranchPathLockedOut(
  ranks: Partial<TowerTrackRanks> | null | undefined,
  pathId: TowerBranchPathId
): boolean {
  const norm = normalizeTrackRanks(ranks);
  return norm.uniquePerk > 0 && norm.perkPath !== null && norm.perkPath !== pathId;
}

export function getActiveBranchDef(
  def: TowerDef,
  ranks?: Partial<TowerTrackRanks> | null
): TowerBranchPathDef | null {
  if (!def.tracks || def.archetype === 'barricade') return null;
  const norm = normalizeTrackRanks(ranks);
  if (norm.uniquePerk <= 0 || !norm.perkPath) return null;
  return def.tracks.paths[norm.perkPath] ?? null;
}

export function getNextTrackUpgradeCost(
  def: TowerDef,
  ranks: TowerTrackRanks,
  trackId: TowerTrackId
): number | null {
  if (!def.tracks || def.archetype === 'barricade') return null;
  const norm = normalizeTrackRanks(ranks);

  if (trackId === 'pathA' || trackId === 'pathB' || trackId === 'uniquePerk') {
    const targetPath: TowerBranchPathId =
      trackId === 'pathB'
        ? 'B'
        : trackId === 'pathA'
          ? 'A'
          : norm.perkPath === 'B'
            ? 'B'
            : 'A';
    if (isBranchPathLockedOut(norm, targetPath)) return null;
    if (norm.uniquePerk >= MAX_PERK_TRACK_RANK) return null;
    return def.tracks.paths[targetPath].tiers[norm.uniquePerk]?.cost ?? null;
  }

  const current = norm[trackId];
  if (current >= MAX_STAT_TRACK_RANK) return null;
  return def.tracks[trackId].upgradeCosts[current - 1] ?? null;
}

export function applyTrackUpgradeRank(
  ranks: TowerTrackRanks,
  trackId: TowerTrackId
): TowerTrackRanks {
  const norm = normalizeTrackRanks(ranks);
  if (trackId === 'pathA' || trackId === 'pathB' || trackId === 'uniquePerk') {
    const targetPath: TowerBranchPathId =
      trackId === 'pathB'
        ? 'B'
        : trackId === 'pathA'
          ? 'A'
          : norm.perkPath === 'B'
            ? 'B'
            : 'A';
    if (isBranchPathLockedOut(norm, targetPath)) return norm;
    if (norm.uniquePerk >= MAX_PERK_TRACK_RANK) return norm;
    return {
      ...norm,
      uniquePerk: norm.uniquePerk + 1,
      perkPath: targetPath,
    };
  }
  return {
    ...norm,
    [trackId]: Math.min(MAX_STAT_TRACK_RANK, norm[trackId] + 1),
  };
}

export function getCheapestAvailableTrackCost(
  def: TowerDef,
  ranks: TowerTrackRanks
): number | null {
  if (!def.tracks || def.archetype === 'barricade') return null;
  const trackIds: TowerTrackId[] = [
    'damage',
    'fireRate',
    'coreStat',
    'pathA',
    'pathB',
  ];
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
 * base build cost + every purchased upgrade cost across Tracks A, B, C, and the committed Path A/B.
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
  if (norm.uniquePerk > 0) {
    const pathId: TowerBranchPathId = norm.perkPath === 'B' ? 'B' : 'A';
    const pathTiers = def.tracks.paths[pathId].tiers;
    for (let i = 0; i < norm.uniquePerk && i < pathTiers.length; i++) {
      total += pathTiers[i].cost;
    }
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
  bossStunMult: number;
  projectileSpeed: number;
  perkRank: number;
  activePathId: TowerActivePathId;
  deliveryMode: TowerDeliveryMode;
  barrelCount: number;
  shotsPerCycle: number;
  ignoresLOS: boolean;
  ignoresFrontalShield: boolean;
  mortarSalvoCount: number;
  mortarSecondShellMult: number;
  bossHeavyBonusMult: number;
  condTargetMult: number;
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
  acidSplashCap: number;
  blocksEnemyHealing: boolean;
  // Bleed & Fire Resist Bypass
  bleedDps: number;
  bleedDuration: number;
  fireResistBypass: number;
  // Crits, Executes, Cooldown Refunds, Novas & Echoes
  critEveryN: number;
  critMult: number;
  executeHpThreshold: number;
  killCooldownRefund: number;
  periodicNovaEveryN: number;
  periodicNovaRadius: number;
  periodicNovaMult: number;
  echoBeamMult: number;
  // Lane-clamped Displacement & Delayed Aftershocks & Death Bursts
  lanePushUnits: number;
  lanePullRadius: number;
  lanePullUnits: number;
  aftershockCount: number;
  aftershockDamageMult: number;
  deathBurstRadius: number;
  deathBurstMult: number;
  deathBurstMaxTargets: number;
  deathBurstMaxDepth: number;
  // Persistent Ground Hazard Zone
  hazardZone: TowerHazardZoneSpec | null;
  // Radar
  radarRangeBonusPct: number;
  radarFireRateBonusPct: number;
  radarDamageBonusPct: number;
  radarArmorPierceBonus: number;
  radarPaintTargets: number;
  radarPaintMarkBonus: number;
  radarUnburrowRadius: number;
  radarBountyBonusPct: number;
  radarBountyWaveCap: number;
  radarSurgeEverySec: number;
  radarSurgeDuration: number;
  radarSurgeRofBonusPct: number;
  radarJammerShieldFrac: number;
  // Flak
  flakMaxRampBonus: number;
  flakRampPerHit: number;
  // Marksman
  marksmanCritBonusPct: number;
  marksmanExecuteMult: number;
  marksmanMarkBonus: number;
  markDuration: number;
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
  // EMP Disruptor & Universal Debuffs
  empSilenceDuration: number;
  empBioShieldMult: number;
  empVulnBonus: number;
  empBreakStunDuration: number;
  stripsRallyBuff: boolean;
  vulnBonus: number;
  markBonus: number;
}

/**
 * Pure combat stat resolver merging Tracks A/B/C + Active Specialization Path (`A` or `B`, `T1..T5`)
 * + global Skill Tree & Armoury modifiers directly from single-source `TowerPathTierEffects`.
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
  const activePathId: TowerActivePathId =
    perk > 0 && norm.perkPath ? norm.perkPath : 'none';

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
      bossStunMult: 0.4,
      projectileSpeed: 0,
      perkRank: 0,
      activePathId: 'none',
      deliveryMode: 'default',
      barrelCount: 0,
      shotsPerCycle: 0,
      ignoresLOS: true,
      ignoresFrontalShield: false,
      mortarSalvoCount: 1,
      mortarSecondShellMult: 0,
      bossHeavyBonusMult: 1,
      condTargetMult: 1,
      chainJumps: 0,
      chainJumpRadius: 0,
      chainFalloff: 0.82,
      chainForkCount: 1,
      acidDps: 0,
      acidDuration: 0,
      acidVulnBonus: 0,
      acidDeathBurst: false,
      acidSplashCap: ACID_SPLASH_MAX_SECONDARY,
      blocksEnemyHealing: false,
      bleedDps: 0,
      bleedDuration: 0,
      fireResistBypass: 0,
      critEveryN: 0,
      critMult: 1,
      executeHpThreshold: 0.35,
      killCooldownRefund: 0,
      periodicNovaEveryN: 0,
      periodicNovaRadius: 0,
      periodicNovaMult: 1,
      echoBeamMult: 0,
      lanePushUnits: 0,
      lanePullRadius: 0,
      lanePullUnits: 0,
      aftershockCount: 0,
      aftershockDamageMult: 0,
      deathBurstRadius: 0,
      deathBurstMult: 0,
      deathBurstMaxTargets: 0,
      deathBurstMaxDepth: 0,
      hazardZone: null,
      radarRangeBonusPct: 0,
      radarFireRateBonusPct: 0,
      radarDamageBonusPct: 0,
      radarArmorPierceBonus: 0,
      radarPaintTargets: 0,
      radarPaintMarkBonus: 0,
      radarUnburrowRadius: 0,
      radarBountyBonusPct: 0,
      radarBountyWaveCap: 0,
      radarSurgeEverySec: 0,
      radarSurgeDuration: 0,
      radarSurgeRofBonusPct: 0,
      radarJammerShieldFrac: 0,
      flakMaxRampBonus: 0,
      flakRampPerHit: 0,
      marksmanCritBonusPct: 0,
      marksmanExecuteMult: 1,
      marksmanMarkBonus: 0,
      markDuration: 0,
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
      stripsRallyBuff: false,
      vulnBonus: 0,
      markBonus: 0,
    };
  }

  const branchDef: TowerBranchPathDef | null =
    activePathId !== 'none' ? tracks.paths[activePathId] : null;
  const eff: TowerPathTierEffects | null =
    branchDef && perk >= 1 ? branchDef.tiers[perk - 1]?.effects ?? null : null;
  const deliveryMode: TowerDeliveryMode = branchDef?.deliveryMode ?? 'default';
  const barrelCount = getTowerActiveBarrelCount(def, activePathId, perk);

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
  let shredDuration = 3.5;
  let shredAmount = 0;
  let armorPierce = t0.armorPierce ?? 0;
  let stunDuration = 0;
  let projectileSpeed = t0.projectileSpeed ?? 700;
  let chainJumps = 0;
  let chainJumpRadius = 0;
  let chainFalloff = 0.82;
  let chainForkCount = 1;
  let acidDps = 0;
  let acidDuration = 0;
  let radarRangeBonusPct = 0;
  let radarFireRateBonusPct = 0;
  let flakMaxRampBonus = 0;
  let flakRampPerHit = 0;
  let marksmanCritBonusPct = 0;
  let heliosMaxRampBonus = 0;
  let heliosRampPerTick = 0;
  let ripperBounces = 0;
  let ripperBounceRadius = 0;
  let ripperFalloff = 0.85;
  let empSilenceDuration = 0;
  let empBioShieldMult = 1;
  let isRadialPulse = false;

  // 1. Base Archetype Resolution (Tracks A, B, C)
  if (def.archetype === 'kinetic') {
    range = corePrimary;
    armorPierce = 0.1;
    projectileSpeed = 680 + rateIdx * 35;
  } else if (def.archetype === 'flamethrower') {
    const trackADamageScale = baseDamage / Math.max(1, t0.damage);
    const rateBurnScale =
      1 + (baseFireRate / Math.max(0.1, tracks.fireRate.values[0]) - 1) * 0.55;
    burnDps = corePrimary * trackADamageScale * rateBurnScale;
    range = coreSecondary > 0 ? coreSecondary : t0.range;
    coneAngleRad = 0.72 + coreIdx * 0.05;
    burnDuration = 2.6 + coreIdx * 0.3;
    armorPierce = 0.2 + coreIdx * 0.04;
    projectileSpeed = 480 + rateIdx * 24;
  } else if (def.archetype === 'gunboat') {
    range = corePrimary;
    splashRadius = coreSecondary;
    armorPierce = 0.2;
    projectileSpeed = 740 + rateIdx * 35;
  } else if (def.archetype === 'cryo') {
    slowFactor = corePrimary / 100;
    range = coreSecondary > 0 ? coreSecondary : t0.range;
    slowDuration = 2.2 + coreIdx * 0.35;
    projectileSpeed = 660 + rateIdx * 32;
    isRadialPulse = deliveryMode !== 'ice_lance';
  } else if (def.archetype === 'railgun') {
    pierceCount = corePrimary;
    shredDuration = coreSecondary > 0 ? coreSecondary : 4.5;
    shredAmount = 0.35 + coreIdx * 0.05;
    range = t0.range;
    coneAngleRad = def.railgunConeAngleRad ?? 0.54;
    armorPierce = Math.min(1, 0.9 + coreIdx * 0.02);
  } else if (def.archetype === 'mortar') {
    range = 9999;
    scatterRadius = Math.round(corePrimary);
    splashRadius = coreSecondary > 0 ? coreSecondary : 68;
    stunDuration = 0.45;
    armorPierce = 0.35 + coreIdx * 0.05;
    projectileSpeed = 315 + rateIdx * 16;
  } else if (def.archetype === 'tesla') {
    chainJumps = corePrimary;
    pierceCount = corePrimary;
    range = coreSecondary > 0 ? coreSecondary : t0.range;
    chainJumpRadius = 82 + coreIdx * 6;
    armorPierce = 0.25;
    projectileSpeed = 290 + rateIdx * 18;
  } else if (def.archetype === 'acid') {
    shredAmount = corePrimary / 100;
    shredDuration = 4.0 + coreIdx * 0.4;
    splashRadius = coreSecondary > 0 ? coreSecondary : 44;
    range = t0.range;
    acidDps = baseDamage * 0.65;
    acidDuration = 3.2;
    armorPierce = 0.4 + coreIdx * 0.05;
    projectileSpeed = 460 + rateIdx * 24;
  } else if (def.archetype === 'radar') {
    range = corePrimary;
    radarRangeBonusPct = baseDamage;
    radarFireRateBonusPct = baseFireRate;
  } else if (def.archetype === 'flak') {
    flakMaxRampBonus = corePrimary / 100;
    flakRampPerHit = 0.08;
    range = coreSecondary > 0 ? coreSecondary : t0.range;
    armorPierce = 0.25;
    projectileSpeed = 760 + rateIdx * 36;
  } else if (def.archetype === 'marksman') {
    range = corePrimary;
    marksmanCritBonusPct = coreSecondary > 0 ? coreSecondary : 25;
    armorPierce = 0.45;
    projectileSpeed = 980 + rateIdx * 40;
  } else if (def.archetype === 'helios') {
    heliosMaxRampBonus = corePrimary / 100;
    heliosRampPerTick = 0.09;
    range = coreSecondary > 0 ? coreSecondary : t0.range;
    armorPierce = 0.35;
  } else if (def.archetype === 'ripper') {
    ripperBounces = corePrimary;
    pierceCount = corePrimary;
    range = coreSecondary > 0 ? coreSecondary : t0.range;
    ripperBounceRadius = 86 + coreIdx * 6;
    ripperFalloff = 0.85;
    armorPierce = 0.15;
    projectileSpeed = 540 + rateIdx * 28;
  } else if (def.archetype === 'torpedo_barge') {
    range = corePrimary;
    splashRadius = coreSecondary > 0 ? coreSecondary : 56;
    armorPierce = 0.35 + coreIdx * 0.05;
    projectileSpeed = 390 + rateIdx * 22;
  } else if (def.archetype === 'thumper') {
    range = corePrimary;
    stunDuration = coreSecondary > 0 ? coreSecondary : 0.35;
    armorPierce = 0.2 + coreIdx * 0.04;
    isRadialPulse = true;
  } else if (def.archetype === 'emp') {
    empSilenceDuration = corePrimary;
    range = coreSecondary > 0 ? coreSecondary : t0.range;
    empBioShieldMult = 3.5;
    armorPierce = 0.35 + coreIdx * 0.05;
    projectileSpeed = 520 + rateIdx * 26;
    isRadialPulse = deliveryMode !== 'null_projector';
  }

  // 2. Apply Active Specialization Tier (`eff`) from `paths.A` or `paths.B`
  let damageScale = eff?.damageMult ?? 1;
  let fireRateScale = eff?.fireRateMult ?? 1;
  if (eff) {
    if (eff.rangeMult !== undefined && def.archetype !== 'mortar') {
      range *= eff.rangeMult;
    }
    if (eff.coneMult !== undefined) {
      coneAngleRad *= eff.coneMult;
    }
    if (eff.splashMult !== undefined) {
      splashRadius *= eff.splashMult;
    }
    if (eff.splashBonusUnits !== undefined) {
      splashRadius += eff.splashBonusUnits;
    }
    if (eff.scatterMult !== undefined) {
      scatterRadius =
        eff.scatterMult <= 0.001
          ? 0
          : Math.max(0, Math.round(scatterRadius * eff.scatterMult));
    }
    if (eff.armorPierceBonus !== undefined) {
      armorPierce =
        eff.armorPierceBonus >= 0.99 ? 1.0 : Math.min(1, armorPierce + eff.armorPierceBonus);
    }
    if (eff.pierceOverride !== undefined) {
      pierceCount = eff.pierceOverride;
    } else if (eff.pierceBonus !== undefined) {
      pierceCount += eff.pierceBonus;
    }
    if (eff.chainBonus !== undefined) {
      chainJumps += eff.chainBonus;
      ripperBounces += eff.chainBonus;
    }
    if (eff.bounceRangeMult !== undefined) {
      chainJumpRadius *= eff.bounceRangeMult;
      ripperBounceRadius *= eff.bounceRangeMult;
    }
    if (eff.bounceRetention !== undefined) {
      chainFalloff = eff.bounceRetention;
      ripperFalloff = eff.bounceRetention;
    }
    if (eff.forkCount !== undefined) {
      chainForkCount = eff.forkCount;
    }
    if (eff.shredAmount !== undefined) {
      shredAmount = Math.max(shredAmount, eff.shredAmount);
    }
    if (eff.shredDuration !== undefined) {
      shredDuration = Math.max(shredDuration, eff.shredDuration);
    } else if (eff.shredAmount !== undefined && shredDuration <= 0) {
      shredDuration = slowDuration > 0 ? slowDuration : 3.5;
    }
    if (eff.slowFactor !== undefined) {
      slowFactor = Math.max(slowFactor, eff.slowFactor);
    }
    if (eff.slowDuration !== undefined) {
      slowDuration = Math.max(slowDuration, eff.slowDuration);
    }
    if (eff.slowDurationMult !== undefined) {
      slowDuration *= eff.slowDurationMult;
    }
    if (eff.stunDuration !== undefined) {
      stunDuration = Math.max(stunDuration, eff.stunDuration);
    }
    if (eff.burnDpsMult !== undefined) {
      burnDps *= eff.burnDpsMult;
    }
    if (eff.flatBurnDps !== undefined) {
      const dmgTrackRatio = baseDamage / Math.max(1, t0.damage);
      burnDps = Math.max(burnDps, eff.flatBurnDps * Math.sqrt(dmgTrackRatio));
    }
    if (eff.burnDurationMult !== undefined) {
      burnDuration *= eff.burnDurationMult;
    }
    if (eff.acidDpsMult !== undefined) {
      acidDps *= eff.acidDpsMult;
    }
    if (eff.acidDurationMult !== undefined) {
      acidDuration *= eff.acidDurationMult;
    }
    if (eff.rampSpeedMult !== undefined) {
      flakRampPerHit *= eff.rampSpeedMult;
      heliosRampPerTick *= eff.rampSpeedMult;
    }
    if (eff.maxRampMult !== undefined) {
      flakMaxRampBonus *= eff.maxRampMult;
      heliosMaxRampBonus *= eff.maxRampMult;
    }
    if (eff.bioShieldMult !== undefined) {
      empBioShieldMult = Math.max(empBioShieldMult, eff.bioShieldMult);
    }
    if (eff.silenceDuration !== undefined) {
      empSilenceDuration = Math.max(empSilenceDuration, eff.silenceDuration);
    }
    if (eff.extraCritBonusPct !== undefined) {
      marksmanCritBonusPct += eff.extraCritBonusPct;
    }
  }

  const shotsPerCycle = Math.max(
    1,
    eff?.shotsPerCycle ??
      (def.archetype === 'gunboat' && activePathId === 'none'
        ? 2
        : barrelCount > 0 &&
            (deliveryMode === 'broadside_salvo' ||
              deliveryMode === 'cluster_mlrs' ||
              deliveryMode === 'seeker_vls')
          ? barrelCount
          : 1)
  );

  // Preserve Gunboat base T0 twin-shell calibration (2 shells * 0.55x = 1.10x volley)
  if (def.archetype === 'gunboat' && activePathId === 'none') {
    damageScale *= 0.55;
  }

  // 3. Apply Global Skill Tree, Armoury Mastery & Relic Modifiers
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
  const relicWaterDmg =
    def.placementType === 'water' ? (mods.relicWaterDmgMult ?? 1) : 1;
  const relicWaterRange =
    def.placementType === 'water' ? (mods.relicWaterRangeMult ?? 1) : 1;
  const relicLongRange =
    def.archetype === 'marksman' || def.archetype === 'railgun'
      ? (mods.relicLongRangeMult ?? 1)
      : 1;
  const relicDotMult = mods.relicBurnAcidDotMult ?? 1;

  const resolvedRange =
    def.archetype === 'mortar'
      ? range
      : range *
        (1 + (eff?.radarRangeExtraPct ?? 0) / 100) *
        mods.rangeMult *
        tbRange *
        relicWaterRange *
        relicLongRange;

  // Unify radial pulse towers (Cryo Blizzard, Thumper, EMP Nova) so range ring === hit radius!
  const cappedAoeMult = clampStackedAoeMult(mods.aoeRadiusMult);
  const resolvedSplash = isRadialPulse
    ? resolvedRange
    : clampImpactSplashRadius(splashRadius, mods.aoeRadiusMult * tbSplash);

  const vulnBonus = eff?.vulnBonus ?? 0;
  const markBonus = eff?.markBonus ?? 0;
  const bleedScale = mods.damageMult * tbDmg * relicDotMult;

  return {
    damage: isRadar
      ? 0
      : baseDamage * damageScale * mods.damageMult * tbDmg * relicWaterDmg,
    fireRate: isRadar ? 0 : baseFireRate * fireRateScale * mods.fireRateMult * tbRate,
    range: resolvedRange,
    splashRadius: resolvedSplash,
    scatterRadius,
    coneAngleRad: coneAngleRad * cappedAoeMult,
    slowFactor: Math.min(
      0.82,
      slowFactor *
        (1 + (mods.statusMasteryMult - 1) * 0.5) *
        (1 + (tbCryo - 1) * 0.35)
    ),
    slowDuration: slowDuration * mods.slowDurationMult * tbCryo,
    burnDps:
      burnDps * mods.damageMult * mods.statusMasteryMult * tbDmg * relicDotMult,
    burnDuration: burnDuration * mods.statusMasteryMult * tbBurnDur,
    pierceCount: pierceCount + tbPierce,
    shredDuration:
      shredAmount > 0 ? shredDuration * mods.statusMasteryMult * tbShredDur : 0,
    shredAmount:
      shredAmount > 0 ? Math.min(0.85, shredAmount + tbShredBonus) : 0,
    armorPierce: Math.min(1, armorPierce + mods.armorPierceBonus),
    stunDuration,
    bossStunMult: eff?.bossStunMult ?? 0.4,
    projectileSpeed,
    perkRank: perk,
    activePathId,
    deliveryMode,
    barrelCount,
    shotsPerCycle,
    ignoresLOS: Boolean(def.ignoresLOS || eff?.ignoresLOS),
    ignoresFrontalShield: Boolean(eff?.ignoresFrontalShield),
    mortarSalvoCount: def.archetype === 'mortar' ? shotsPerCycle : 1,
    mortarSecondShellMult:
      def.archetype === 'mortar' && shotsPerCycle > 1 ? 1.0 : 0,
    bossHeavyBonusMult: eff?.heavyBossMult ?? 1,
    condTargetMult: eff?.condTargetMult ?? 1,
    chainJumps,
    chainJumpRadius,
    chainFalloff,
    chainForkCount,
    acidDps:
      acidDps * mods.damageMult * mods.statusMasteryMult * tbDmg * relicDotMult,
    acidDuration: acidDuration * mods.statusMasteryMult * tbShredDur,
    acidVulnBonus: def.archetype === 'acid' ? vulnBonus : 0,
    acidDeathBurst:
      def.archetype === 'acid' && (eff?.deathBurstRadius ?? 0) > 0,
    acidSplashCap: eff?.acidSplashCap ?? ACID_SPLASH_MAX_SECONDARY,
    blocksEnemyHealing: Boolean(eff?.blocksEnemyHealing),
    bleedDps: (eff?.bleedDps ?? 0) * bleedScale,
    bleedDuration: (eff?.bleedDuration ?? 0) * mods.statusMasteryMult,
    fireResistBypass: Math.max(0, Math.min(1, eff?.fireResistBypass ?? 0)),
    critEveryN:
      eff?.critEveryN ?? (def.archetype === 'marksman' ? 3 : 0),
    critMult:
      eff?.critMult ??
      (def.archetype === 'marksman' ? 1 + marksmanCritBonusPct / 100 : 1),
    executeHpThreshold: eff?.executeHpThreshold ?? 0.35,
    killCooldownRefund: Math.max(0, Math.min(0.85, eff?.killCooldownRefund ?? 0)),
    periodicNovaEveryN: eff?.periodicNovaEveryN ?? 0,
    periodicNovaRadius: clampBurstNovaRadius(
      eff?.periodicNovaRadius ?? 0,
      mods.aoeRadiusMult
    ),
    periodicNovaMult: eff?.periodicNovaMult ?? 1,
    echoBeamMult: eff?.echoBeamMult ?? 0,
    lanePushUnits: eff?.lanePushUnits ?? 0,
    lanePullRadius: clampLanePullRadius(
      eff?.lanePullRadius ?? 0,
      mods.aoeRadiusMult
    ),
    lanePullUnits: eff?.lanePullUnits ?? 0,
    aftershockCount: eff?.aftershockCount ?? 0,
    aftershockDamageMult: eff?.aftershockDamageMult ?? 0,
    deathBurstRadius: clampBurstNovaRadius(
      eff?.deathBurstRadius ?? 0,
      mods.aoeRadiusMult
    ),
    deathBurstMult: eff?.deathBurstMult ?? 0,
    deathBurstMaxTargets: eff?.deathBurstMaxTargets ?? 0,
    deathBurstMaxDepth: eff?.deathBurstMaxDepth ?? 1,
    hazardZone: eff?.hazardZone
      ? {
          ...eff.hazardZone,
          radius: clampHazardZoneRadius(
            eff.hazardZone.kind,
            eff.hazardZone.radius,
            mods.aoeRadiusMult
          ),
        }
      : null,
    radarRangeBonusPct: isRadar ? radarRangeBonusPct * tbDmg : 0,
    radarFireRateBonusPct: isRadar
      ? (radarFireRateBonusPct + (eff?.radarFireRateExtraPct ?? 0)) * tbRate
      : 0,
    radarDamageBonusPct: eff?.radarDamageBonusPct ?? 0,
    radarArmorPierceBonus: eff?.radarPierceBonus ?? 0,
    radarPaintTargets: eff?.radarPaintTargets ?? 0,
    radarPaintMarkBonus: eff?.radarPaintMarkBonus ?? 0,
    radarUnburrowRadius: eff?.radarUnburrowRadius ?? 0,
    radarBountyBonusPct: eff?.radarBountyBonusPct ?? 0,
    radarBountyWaveCap: eff?.radarBountyWaveCap ?? 0,
    radarSurgeEverySec: eff?.radarSurgeEverySec ?? 0,
    radarSurgeDuration: eff?.radarSurgeDuration ?? 0,
    radarSurgeRofBonusPct: eff?.radarSurgeRofBonusPct ?? 0,
    radarJammerShieldFrac: eff?.radarJammerShieldFrac ?? 0,
    flakMaxRampBonus,
    flakRampPerHit,
    marksmanCritBonusPct,
    marksmanExecuteMult: eff?.executeMult ?? 1,
    marksmanMarkBonus: def.archetype === 'marksman' ? markBonus : 0,
    markDuration: (eff?.markDuration ?? 3.5) * mods.statusMasteryMult,
    heliosMaxRampBonus,
    heliosRampPerTick,
    heliosSplitBeam:
      def.archetype === 'helios' && (eff?.forkCount ?? 1) >= 2,
    ripperBounces,
    ripperBounceRadius,
    ripperFalloff,
    ripperTwinBlades: def.archetype === 'ripper' && shotsPerCycle >= 2,
    ripperVulnBonus: def.archetype === 'ripper' ? vulnBonus : 0,
    torpedoSalvoCount: def.archetype === 'torpedo_barge' ? shotsPerCycle : 1,
    torpedoSecondMult:
      def.archetype === 'torpedo_barge' && shotsPerCycle > 1 ? 1.0 : 0,
    thumperAftershock: (eff?.aftershockCount ?? 0) > 0,
    empSilenceDuration: empSilenceDuration * mods.statusMasteryMult,
    empBioShieldMult,
    empVulnBonus: def.archetype === 'emp' ? vulnBonus : 0,
    empBreakStunDuration:
      def.archetype === 'emp' ? Math.max(stunDuration, 0) : 0,
    stripsRallyBuff: Boolean(eff?.stripsRallyBuff),
    vulnBonus,
    markBonus,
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
    return `${formatDistanceTiles(primary)} Aura`;
  }

  if (trackId === 'damage') {
    return `${Math.round(primary)} DMG`;
  }
  if (trackId === 'fireRate') {
    return `${primary.toFixed(2).replace(/\.?0+$/, '')}/s`;
  }

  if (def.archetype === 'kinetic') {
    return formatDistanceTiles(primary);
  }
  if (def.archetype === 'flamethrower') {
    return `${Math.round(primary)}/s · ${formatDistanceTiles(secondary ?? 115)}`;
  }
  if (def.archetype === 'gunboat') {
    return secondary && secondary > 0
      ? `${formatDistanceTiles(primary)} · ${formatBlastLabel(secondary)} AoE`
      : formatDistanceTiles(primary);
  }
  if (def.archetype === 'cryo') {
    return `${Math.round(primary)}% · ${formatDistanceTiles(secondary ?? 132)}`;
  }
  if (def.archetype === 'railgun') {
    const shredPct = 35 + idx * 5;
    return `${Math.round(primary)} Pierce · ${shredPct}% Shred`;
  }
  if (def.archetype === 'mortar') {
    return `${formatScatterLabel(primary, { signed: true })} · ${formatBlastLabel(secondary ?? 68)} AoE`;
  }
  if (def.archetype === 'tesla') {
    return `${Math.round(primary)} Jumps · ${formatDistanceTiles(secondary ?? 150)}`;
  }
  if (def.archetype === 'acid') {
    return `${Math.round(primary)}% Shred · ${formatBlastLabel(secondary ?? 44)} AoE`;
  }
  if (def.archetype === 'flak') {
    return `+${Math.round(primary)}% Ramp · ${formatDistanceTiles(secondary ?? 175)}`;
  }
  if (def.archetype === 'marksman') {
    return `${formatDistanceTiles(primary)} · +${Math.round(secondary ?? 25)}% Crit`;
  }
  if (def.archetype === 'helios') {
    return `+${Math.round(primary)}% Heat · ${formatDistanceTiles(secondary ?? 185)}`;
  }
  if (def.archetype === 'ripper') {
    return `${Math.round(primary)} Bounces · ${formatDistanceTiles(secondary ?? 155)}`;
  }
  if (def.archetype === 'torpedo_barge') {
    return `${formatDistanceTiles(primary)} · ${formatBlastLabel(secondary ?? 56)} AoE`;
  }
  if (def.archetype === 'thumper') {
    return `${formatDistanceTiles(primary)} · ${(secondary ?? 0.35).toFixed(2)}s Stun`;
  }
  if (def.archetype === 'emp') {
    return `${primary.toFixed(1)}s Silence · ${formatDistanceTiles(secondary ?? 165)}`;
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
  fireResistBypass?: number;
}): PyroContactEffect {
  const effResist =
    Math.max(0, Math.min(1, params.burnResistance)) *
    (1 - Math.max(0, Math.min(1, params.fireResistBypass ?? 0)));
  const effectiveBurnDps =
    params.burnResistance >= 0.99 && (params.fireResistBypass ?? 0) <= 0
      ? 0
      : computeEffectiveBurnDps(params.burnDps, effResist);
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
  maxChainDepth?: number;
}): boolean {
  const maxDepth = params.maxChainDepth ?? ACID_BURST_MAX_CHAIN_DEPTH;
  return (
    params.hasPerkLv3 &&
    params.acidTimer > 0 &&
    params.acidChainDepth < maxDepth &&
    params.synergyDepth === 0
  );
}

export function computeAcidBurstPayload(
  sourceAcidDps: number,
  sourceShredAmount = 0,
  burstDamageMult = ACID_BURST_DMG_DECAY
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
    burstDamage: safeDps * burstDamageMult,
    secondaryDps: safeDps * ACID_BURST_DOT_DECAY,
    secondaryDuration: ACID_BURST_DURATION,
    secondaryShredAmount: safeShred * ACID_BURST_SHRED_TRANSFER,
    secondaryShredDuration: ACID_BURST_DURATION,
  };
}
