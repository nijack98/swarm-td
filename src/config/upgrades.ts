import {
  TurretBiomassUpgradeDef,
  TurretUpgradeTrackId,
  UpgradeNodeDef,
} from './types';

/**
 * Endless soft-cap constants (`v0.9.6-alpha`):
 * - Levels 1..10 grant 100% of `baseGain` per level.
 * - Levels above 10 remain endless with escalating Biomass costs, while marginal
 *   stat gain scales smoothly via `baseGain / (1 + SOFT_CAP_DECAY_RATE * (lvl - 10))`.
 */
export const SOFT_CAP_LEVEL = 10;
export const SOFT_CAP_DECAY_RATE = 0.08;

/**
 * Returns the marginal gain multiplier for advancing to 1-indexed `levelNumber`.
 */
export function computeSoftCappedLevelMarginal(levelNumber: number): number {
  const lvl = Math.floor(levelNumber);
  if (!Number.isFinite(lvl) || lvl <= 0) return 0;
  if (lvl <= SOFT_CAP_LEVEL) return 1;
  return 1 / (1 + SOFT_CAP_DECAY_RATE * (lvl - SOFT_CAP_LEVEL));
}

/**
 * Computes the cumulative effective level multiplier for `rank` levels,
 * matching linear scaling through Level 10 and smooth diminishing returns above Level 10.
 */
export function computeSoftCappedEffectiveLevels(rank: number): number {
  const safeRank = Number.isFinite(rank) ? Math.max(0, Math.floor(rank)) : 0;
  if (safeRank <= SOFT_CAP_LEVEL) return safeRank;
  let total = SOFT_CAP_LEVEL;
  for (let lvl = SOFT_CAP_LEVEL + 1; lvl <= safeRank; lvl++) {
    total += 1 / (1 + SOFT_CAP_DECAY_RATE * (lvl - SOFT_CAP_LEVEL));
  }
  return total;
}

/**
 * Computes the marginal effective level increment gained by purchasing the next level (`currentRank -> currentRank + 1`).
 */
export function computeSoftCappedNextIncrement(currentRank: number): number {
  const safeRank = Number.isFinite(currentRank)
    ? Math.max(0, Math.floor(currentRank))
    : 0;
  return computeSoftCappedLevelMarginal(safeRank + 1);
}

/**
 * Legacy v3 one-time Biomass upgrade costs used exclusively when migrating
 * v3 boolean `purchasedUpgrades` saves into v4+ repeatable saves.
 */
export const LEGACY_V3_UPGRADE_COSTS: Record<string, number> = {
  fp_rate_1: 250,
  fp_dmg_1: 650,
  fp_pierce_1: 1800,
  tac_aoe_1: 250,
  tac_range_1: 600,
  tac_cryo_1: 1400,
  log_cash_1: 250,
  log_barricade_1: 550,
  log_bounty_1: 750,
  log_fortress_1: 2500,
};

/**
 * Legacy v4 turret-wide Skill Tree nodes retired in v0.9.6-alpha when turret upgrades
 * moved onto per-turret tracks inside Armory -> Towers.
 * Used during safe migration to refund 100% of Biomass spent on these deprecated IDs.
 */
export const LEGACY_V4_RETIRED_NODES: Record<
  string,
  { baseCost: number; costGrowth: number }
> = {
  fp_rate_1: { baseCost: 250, costGrowth: 1.55 },
  fp_dmg_1: { baseCost: 350, costGrowth: 1.58 },
  fp_pierce_1: { baseCost: 450, costGrowth: 1.62 },
  tac_aoe_1: { baseCost: 250, costGrowth: 1.56 },
  tac_range_1: { baseCost: 350, costGrowth: 1.58 },
  tac_cryo_1: { baseCost: 400, costGrowth: 1.6 },
};

/**
 * Global Non-Turret Endless Biomass Upgrades housed inside `Armory -> Skills` (`v0.9.6-alpha`).
 * Normal full scaling for Levels 1–10, smooth diminishing returns above Level 10,
 * exponential Biomass cost curve, and 100% Free Respec.
 */
export const UPGRADE_NODES: UpgradeNodeDef[] = [
  {
    id: 'log_biomass_1',
    name: 'Biomass Gain',
    branch: 'economy',
    tier: 1,
    baseCost: 240,
    costGrowth: 1.56,
    statLabel: 'Biomass Gain',
    statUnit: 'pct',
    perRankDisplayValue: 4,
    summary: 'Earn +4% more Biomass from kills and clears (smaller gains after Lv 10).',
    effect: { biomassYieldPct: 0.04 },
  },
  {
    id: 'log_cash_1',
    name: 'Starting Cash',
    branch: 'economy',
    tier: 1,
    baseCost: 250,
    costGrowth: 1.56,
    statLabel: 'Starting Cash',
    statUnit: 'pct',
    perRankDisplayValue: 4,
    summary: 'Start each match with +4% more cash (smaller gains after Lv 10).',
    effect: { startingCashPct: 0.04 },
  },
  {
    id: 'log_bounty_1',
    name: 'Kill Cash',
    branch: 'economy',
    tier: 2,
    baseCost: 310,
    costGrowth: 1.58,
    statLabel: 'Kill Cash',
    statUnit: 'pct',
    perRankDisplayValue: 3,
    summary: 'Earn +3% more cash from every enemy kill (smaller gains after Lv 10).',
    effect: { bountyPct: 0.03 },
  },
  {
    id: 'log_early_1',
    name: 'Early Wave Bonus',
    branch: 'logistics',
    tier: 2,
    baseCost: 280,
    costGrowth: 1.56,
    statLabel: 'Early Wave Bonus',
    statUnit: 'pct',
    perRankDisplayValue: 6,
    summary: 'Get +6% more bonus cash when calling waves early (smaller gains after Lv 10).',
    effect: { earlyWaveBonusPct: 0.06 },
  },
  {
    id: 'log_barricade_1',
    name: 'Trap Blueprint Cost',
    branch: 'defense',
    tier: 2,
    baseCost: 290,
    costGrowth: 1.57,
    statLabel: 'Trap Blueprint Cost',
    statUnit: 'negPct',
    perRankDisplayValue: 3,
    summary: 'Lower Trap Blueprint build cost by 3% (smaller gains after Lv 10).',
    effect: { barricadeDiscountPct: 0.03 },
  },
  {
    id: 'log_fortress_1',
    name: 'Max Base Health',
    branch: 'defense',
    tier: 3,
    baseCost: 420,
    costGrowth: 1.64,
    statLabel: 'Max Base Health',
    statUnit: 'flat',
    perRankDisplayValue: 1,
    summary: 'Add +1 max base health to survive more leaks (smaller gains after Lv 10).',
    effect: { bonusBaseHp: 1 },
  },
];

export const UPGRADE_BY_ID: Record<string, UpgradeNodeDef> = Object.fromEntries(
  UPGRADE_NODES.map((n) => [n.id, n])
);

/**
 * Per-Turret Endless Biomass Upgrades (`Armory -> Towers`, 3 tracks per combat turret).
 * Escalating Biomass costs with linear scaling for Lv 1–10 and smooth diminishing returns after Lv 10.
 */
export function getTurretUpgradeKey(
  towerId: string,
  trackId: TurretUpgradeTrackId
): string {
  return `${towerId}:${trackId}`;
}

export const TURRET_UPGRADE_DEFS: TurretBiomassUpgradeDef[] = [
  // Vulcan
  {
    key: getTurretUpgradeKey('vulcan', 'damage'),
    towerId: 'vulcan',
    trackId: 'damage',
    name: 'Damage',
    statLabel: 'Damage',
    perLevelPct: 3,
    baseCost: 220,
    costGrowth: 1.54,
  },
  {
    key: getTurretUpgradeKey('vulcan', 'fireRate'),
    towerId: 'vulcan',
    trackId: 'fireRate',
    name: 'Attack Speed',
    statLabel: 'Attack Speed',
    perLevelPct: 2.5,
    baseCost: 220,
    costGrowth: 1.54,
  },
  {
    key: getTurretUpgradeKey('vulcan', 'special'),
    towerId: 'vulcan',
    trackId: 'special',
    name: 'Range',
    statLabel: 'Range',
    perLevelPct: 2.5,
    baseCost: 240,
    costGrowth: 1.55,
    specialKind: 'range',
  },

  // Pyro
  {
    key: getTurretUpgradeKey('pyro', 'damage'),
    towerId: 'pyro',
    trackId: 'damage',
    name: 'Damage & Burn',
    statLabel: 'Damage & Burn',
    perLevelPct: 3,
    baseCost: 230,
    costGrowth: 1.54,
  },
  {
    key: getTurretUpgradeKey('pyro', 'fireRate'),
    towerId: 'pyro',
    trackId: 'fireRate',
    name: 'Attack Speed',
    statLabel: 'Attack Speed',
    perLevelPct: 2.5,
    baseCost: 230,
    costGrowth: 1.54,
  },
  {
    key: getTurretUpgradeKey('pyro', 'special'),
    towerId: 'pyro',
    trackId: 'special',
    name: 'Burn Duration',
    statLabel: 'Burn Duration',
    perLevelPct: 4,
    baseCost: 250,
    costGrowth: 1.55,
    specialKind: 'burnDuration',
  },

  // Gunboat
  {
    key: getTurretUpgradeKey('gunboat', 'damage'),
    towerId: 'gunboat',
    trackId: 'damage',
    name: 'Damage',
    statLabel: 'Damage',
    perLevelPct: 3,
    baseCost: 240,
    costGrowth: 1.55,
  },
  {
    key: getTurretUpgradeKey('gunboat', 'fireRate'),
    towerId: 'gunboat',
    trackId: 'fireRate',
    name: 'Attack Speed',
    statLabel: 'Attack Speed',
    perLevelPct: 2.5,
    baseCost: 240,
    costGrowth: 1.55,
  },
  {
    key: getTurretUpgradeKey('gunboat', 'special'),
    towerId: 'gunboat',
    trackId: 'special',
    name: 'Range & Splash',
    statLabel: 'Range & Splash',
    perLevelPct: 3,
    baseCost: 260,
    costGrowth: 1.56,
    specialKind: 'rangeAndSplash',
  },

  // Cryo
  {
    key: getTurretUpgradeKey('cryo', 'damage'),
    towerId: 'cryo',
    trackId: 'damage',
    name: 'Damage',
    statLabel: 'Damage',
    perLevelPct: 3,
    baseCost: 240,
    costGrowth: 1.55,
  },
  {
    key: getTurretUpgradeKey('cryo', 'fireRate'),
    towerId: 'cryo',
    trackId: 'fireRate',
    name: 'Attack Speed',
    statLabel: 'Attack Speed',
    perLevelPct: 2.5,
    baseCost: 240,
    costGrowth: 1.55,
  },
  {
    key: getTurretUpgradeKey('cryo', 'special'),
    towerId: 'cryo',
    trackId: 'special',
    name: 'Slow Strength',
    statLabel: 'Slow Strength',
    perLevelPct: 4,
    baseCost: 260,
    costGrowth: 1.56,
    specialKind: 'cryoPower',
  },

  // Railgun
  {
    key: getTurretUpgradeKey('railgun', 'damage'),
    towerId: 'railgun',
    trackId: 'damage',
    name: 'Damage',
    statLabel: 'Damage',
    perLevelPct: 3,
    baseCost: 260,
    costGrowth: 1.56,
  },
  {
    key: getTurretUpgradeKey('railgun', 'fireRate'),
    towerId: 'railgun',
    trackId: 'fireRate',
    name: 'Attack Speed',
    statLabel: 'Attack Speed',
    perLevelPct: 2.5,
    baseCost: 260,
    costGrowth: 1.56,
  },
  {
    key: getTurretUpgradeKey('railgun', 'special'),
    towerId: 'railgun',
    trackId: 'special',
    name: 'Pierce & Armor Shred',
    statLabel: 'Pierce & Armor Shred',
    perLevelPct: 4,
    baseCost: 280,
    costGrowth: 1.56,
    specialKind: 'railSpecial',
  },

  // Mortar
  {
    key: getTurretUpgradeKey('mortar', 'damage'),
    towerId: 'mortar',
    trackId: 'damage',
    name: 'Damage',
    statLabel: 'Damage',
    perLevelPct: 3,
    baseCost: 260,
    costGrowth: 1.56,
  },
  {
    key: getTurretUpgradeKey('mortar', 'fireRate'),
    towerId: 'mortar',
    trackId: 'fireRate',
    name: 'Attack Speed',
    statLabel: 'Attack Speed',
    perLevelPct: 2.5,
    baseCost: 260,
    costGrowth: 1.56,
  },
  {
    key: getTurretUpgradeKey('mortar', 'special'),
    towerId: 'mortar',
    trackId: 'special',
    name: 'Splash Radius',
    statLabel: 'Splash Radius',
    perLevelPct: 3.5,
    baseCost: 280,
    costGrowth: 1.56,
    specialKind: 'splashRadius',
  },

  // Tesla
  {
    key: getTurretUpgradeKey('tesla', 'damage'),
    towerId: 'tesla',
    trackId: 'damage',
    name: 'Damage',
    statLabel: 'Damage',
    perLevelPct: 3,
    baseCost: 260,
    costGrowth: 1.56,
  },
  {
    key: getTurretUpgradeKey('tesla', 'fireRate'),
    towerId: 'tesla',
    trackId: 'fireRate',
    name: 'Attack Speed',
    statLabel: 'Attack Speed',
    perLevelPct: 2.5,
    baseCost: 255,
    costGrowth: 1.56,
  },
  {
    key: getTurretUpgradeKey('tesla', 'special'),
    towerId: 'tesla',
    trackId: 'special',
    name: 'Chain Range',
    statLabel: 'Chain Range',
    perLevelPct: 3,
    baseCost: 270,
    costGrowth: 1.56,
    specialKind: 'teslaChain',
  },

  // Acid Spitter
  {
    key: getTurretUpgradeKey('acid', 'damage'),
    towerId: 'acid',
    trackId: 'damage',
    name: 'Damage',
    statLabel: 'Damage',
    perLevelPct: 3,
    baseCost: 255,
    costGrowth: 1.56,
  },
  {
    key: getTurretUpgradeKey('acid', 'fireRate'),
    towerId: 'acid',
    trackId: 'fireRate',
    name: 'Attack Speed',
    statLabel: 'Attack Speed',
    perLevelPct: 2.5,
    baseCost: 250,
    costGrowth: 1.56,
  },
  {
    key: getTurretUpgradeKey('acid', 'special'),
    towerId: 'acid',
    trackId: 'special',
    name: 'Armor Shred & Splash',
    statLabel: 'Armor Shred & Splash',
    perLevelPct: 3.5,
    baseCost: 270,
    costGrowth: 1.56,
    specialKind: 'acidMelt',
  },

  // Radar
  {
    key: getTurretUpgradeKey('radar', 'damage'),
    towerId: 'radar',
    trackId: 'damage',
    name: 'Buff Range',
    statLabel: 'Buff Range',
    perLevelPct: 3,
    baseCost: 270,
    costGrowth: 1.57,
  },
  {
    key: getTurretUpgradeKey('radar', 'fireRate'),
    towerId: 'radar',
    trackId: 'fireRate',
    name: 'Buff Attack Speed',
    statLabel: 'Buff Attack Speed',
    perLevelPct: 3,
    baseCost: 275,
    costGrowth: 1.57,
  },
  {
    key: getTurretUpgradeKey('radar', 'special'),
    towerId: 'radar',
    trackId: 'special',
    name: 'Buff Radius',
    statLabel: 'Buff Radius',
    perLevelPct: 3,
    baseCost: 280,
    costGrowth: 1.57,
    specialKind: 'range',
  },

  // Flak
  {
    key: getTurretUpgradeKey('flak', 'damage'),
    towerId: 'flak',
    trackId: 'damage',
    name: 'Damage',
    statLabel: 'Damage',
    perLevelPct: 3,
    baseCost: 280,
    costGrowth: 1.57,
  },
  {
    key: getTurretUpgradeKey('flak', 'fireRate'),
    towerId: 'flak',
    trackId: 'fireRate',
    name: 'Attack Speed',
    statLabel: 'Attack Speed',
    perLevelPct: 2.5,
    baseCost: 275,
    costGrowth: 1.57,
  },
  {
    key: getTurretUpgradeKey('flak', 'special'),
    towerId: 'flak',
    trackId: 'special',
    name: 'Range',
    statLabel: 'Range',
    perLevelPct: 2.5,
    baseCost: 285,
    costGrowth: 1.57,
    specialKind: 'range',
  },

  // Marksman
  {
    key: getTurretUpgradeKey('marksman', 'damage'),
    towerId: 'marksman',
    trackId: 'damage',
    name: 'Damage',
    statLabel: 'Damage',
    perLevelPct: 3,
    baseCost: 270,
    costGrowth: 1.56,
  },
  {
    key: getTurretUpgradeKey('marksman', 'fireRate'),
    towerId: 'marksman',
    trackId: 'fireRate',
    name: 'Attack Speed',
    statLabel: 'Attack Speed',
    perLevelPct: 2.5,
    baseCost: 265,
    costGrowth: 1.56,
  },
  {
    key: getTurretUpgradeKey('marksman', 'special'),
    towerId: 'marksman',
    trackId: 'special',
    name: 'Range',
    statLabel: 'Range',
    perLevelPct: 2.5,
    baseCost: 275,
    costGrowth: 1.56,
    specialKind: 'range',
  },

  // Helios Beam
  {
    key: getTurretUpgradeKey('helios', 'damage'),
    towerId: 'helios',
    trackId: 'damage',
    name: 'Damage',
    statLabel: 'Damage',
    perLevelPct: 3,
    baseCost: 280,
    costGrowth: 1.57,
  },
  {
    key: getTurretUpgradeKey('helios', 'fireRate'),
    towerId: 'helios',
    trackId: 'fireRate',
    name: 'Attack Speed',
    statLabel: 'Attack Speed',
    perLevelPct: 2.5,
    baseCost: 275,
    costGrowth: 1.57,
  },
  {
    key: getTurretUpgradeKey('helios', 'special'),
    towerId: 'helios',
    trackId: 'special',
    name: 'Range',
    statLabel: 'Range',
    perLevelPct: 2.5,
    baseCost: 285,
    costGrowth: 1.57,
    specialKind: 'range',
  },

  // Ripper
  {
    key: getTurretUpgradeKey('ripper', 'damage'),
    towerId: 'ripper',
    trackId: 'damage',
    name: 'Damage',
    statLabel: 'Damage',
    perLevelPct: 3,
    baseCost: 250,
    costGrowth: 1.55,
  },
  {
    key: getTurretUpgradeKey('ripper', 'fireRate'),
    towerId: 'ripper',
    trackId: 'fireRate',
    name: 'Attack Speed',
    statLabel: 'Attack Speed',
    perLevelPct: 2.5,
    baseCost: 245,
    costGrowth: 1.55,
  },
  {
    key: getTurretUpgradeKey('ripper', 'special'),
    towerId: 'ripper',
    trackId: 'special',
    name: 'Range',
    statLabel: 'Range',
    perLevelPct: 2.5,
    baseCost: 255,
    costGrowth: 1.55,
    specialKind: 'range',
  },

  // Torpedo Barge
  {
    key: getTurretUpgradeKey('torpedo_barge', 'damage'),
    towerId: 'torpedo_barge',
    trackId: 'damage',
    name: 'Damage',
    statLabel: 'Damage',
    perLevelPct: 3,
    baseCost: 270,
    costGrowth: 1.56,
  },
  {
    key: getTurretUpgradeKey('torpedo_barge', 'fireRate'),
    towerId: 'torpedo_barge',
    trackId: 'fireRate',
    name: 'Attack Speed',
    statLabel: 'Attack Speed',
    perLevelPct: 2.5,
    baseCost: 265,
    costGrowth: 1.56,
  },
  {
    key: getTurretUpgradeKey('torpedo_barge', 'special'),
    towerId: 'torpedo_barge',
    trackId: 'special',
    name: 'Range & Splash',
    statLabel: 'Range & Splash',
    perLevelPct: 3,
    baseCost: 280,
    costGrowth: 1.56,
    specialKind: 'rangeAndSplash',
  },

  // Thumper
  {
    key: getTurretUpgradeKey('thumper', 'damage'),
    towerId: 'thumper',
    trackId: 'damage',
    name: 'Damage',
    statLabel: 'Damage',
    perLevelPct: 3,
    baseCost: 260,
    costGrowth: 1.56,
  },
  {
    key: getTurretUpgradeKey('thumper', 'fireRate'),
    towerId: 'thumper',
    trackId: 'fireRate',
    name: 'Attack Speed',
    statLabel: 'Attack Speed',
    perLevelPct: 2.5,
    baseCost: 255,
    costGrowth: 1.56,
  },
  {
    key: getTurretUpgradeKey('thumper', 'special'),
    towerId: 'thumper',
    trackId: 'special',
    name: 'Splash Radius',
    statLabel: 'Splash Radius',
    perLevelPct: 3.5,
    baseCost: 270,
    costGrowth: 1.56,
    specialKind: 'splashRadius',
  },

  // EMP Disruptor
  {
    key: getTurretUpgradeKey('emp', 'damage'),
    towerId: 'emp',
    trackId: 'damage',
    name: 'Damage',
    statLabel: 'Damage',
    perLevelPct: 3,
    baseCost: 275,
    costGrowth: 1.57,
  },
  {
    key: getTurretUpgradeKey('emp', 'fireRate'),
    towerId: 'emp',
    trackId: 'fireRate',
    name: 'Attack Speed',
    statLabel: 'Attack Speed',
    perLevelPct: 2.5,
    baseCost: 270,
    costGrowth: 1.57,
  },
  {
    key: getTurretUpgradeKey('emp', 'special'),
    towerId: 'emp',
    trackId: 'special',
    name: 'Range',
    statLabel: 'Range',
    perLevelPct: 3,
    baseCost: 280,
    costGrowth: 1.57,
    specialKind: 'range',
  },
];

export const TURRET_UPGRADE_BY_KEY: Record<string, TurretBiomassUpgradeDef> =
  Object.fromEntries(TURRET_UPGRADE_DEFS.map((u) => [u.key, u]));

export const TURRET_UPGRADES_BY_TOWER: Record<string, TurretBiomassUpgradeDef[]> =
  TURRET_UPGRADE_DEFS.reduce<Record<string, TurretBiomassUpgradeDef[]>>(
    (acc, def) => {
      if (!acc[def.towerId]) acc[def.towerId] = [];
      acc[def.towerId].push(def);
      return acc;
    },
    {}
  );

/**
 * Computes the Biomass cost to advance an exponential node from `currentRank` to `currentRank + 1`.
 */
export function getExponentialRankCost(
  baseCost: number,
  costGrowth: number,
  currentRank: number
): number {
  const safeRank = Math.max(0, Math.floor(currentRank));
  const raw = Math.round(baseCost * Math.pow(costGrowth, safeRank));
  if (!Number.isFinite(raw) || raw > Number.MAX_SAFE_INTEGER) {
    return Number.MAX_SAFE_INTEGER;
  }
  return raw;
}

/**
 * Computes the Biomass cost to advance `node` from `currentRank` to `currentRank + 1`.
 */
export function getUpgradeRankCost(
  node: UpgradeNodeDef,
  currentRank: number
): number {
  return getExponentialRankCost(node.baseCost, node.costGrowth, currentRank);
}

/**
 * Computes the Biomass cost to advance a per-turret upgrade track from `currentRank` to `currentRank + 1`.
 */
export function getTurretUpgradeCost(
  def: TurretBiomassUpgradeDef,
  currentRank: number
): number {
  return getExponentialRankCost(def.baseCost, def.costGrowth, currentRank);
}

/**
 * Computes cumulative Biomass spent across `rank` exponential purchases.
 */
export function getCumulativeExponentialSpent(
  baseCost: number,
  costGrowth: number,
  rank: number,
  cap = 500
): number {
  const clamped = Math.max(0, Math.min(cap, Math.floor(rank)));
  let total = 0;
  for (let r = 0; r < clamped; r++) {
    const stepCost = getExponentialRankCost(baseCost, costGrowth, r);
    if (total + stepCost >= Number.MAX_SAFE_INTEGER) {
      return Number.MAX_SAFE_INTEGER;
    }
    total += stepCost;
  }
  return total;
}

/**
 * Computes the exact cumulative Biomass spent to reach `rank` (used for 100% Free Respec).
 */
export function getTotalUpgradeSpentForRank(
  node: UpgradeNodeDef,
  rank: number
): number {
  const cap =
    typeof node.maxRank === 'number' && Number.isFinite(node.maxRank)
      ? Math.floor(node.maxRank)
      : 500;
  return getCumulativeExponentialSpent(node.baseCost, node.costGrowth, rank, cap);
}

export function getTotalTurretUpgradeSpentForRank(
  def: TurretBiomassUpgradeDef,
  rank: number
): number {
  return getCumulativeExponentialSpent(def.baseCost, def.costGrowth, rank, 500);
}

/**
 * Formats large Biomass values cleanly so card buttons and HUD pills never overflow
 * at high endless ranks (e.g. "1,443", "12.4K", "1.24M", "4.8B", "1.5T").
 */
export function formatCompactBiomass(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  if (safe < 10_000) {
    return safe.toLocaleString();
  }
  const units: { threshold: number; suffix: string }[] = [
    { threshold: 1e12, suffix: 'T' },
    { threshold: 1e9, suffix: 'B' },
    { threshold: 1e6, suffix: 'M' },
    { threshold: 1e3, suffix: 'K' },
  ];
  for (const u of units) {
    if (safe >= u.threshold) {
      const scaled = safe / u.threshold;
      const decimals = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
      const trimmed = scaled
        .toFixed(decimals)
        .replace(/\.0+$/, '')
        .replace(/(\.\d*[1-9])0+$/, '$1');
      return `${trimmed}${u.suffix}`;
    }
  }
  return safe.toLocaleString();
}

function formatScaledNumber(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  if (Math.abs(rounded - Math.round(rounded)) < 0.001) {
    return `${Math.round(rounded)}`;
  }
  return rounded.toFixed(1);
}

/**
 * Formats a global Skill node's soft-capped cumulative numeric bonus at `rank`
 * (e.g. "+12%", "-9%", "+42.4%", "+3").
 */
export function formatUpgradeBonusValue(
  node: UpgradeNodeDef,
  rank: number
): string {
  const effLevels = computeSoftCappedEffectiveLevels(rank);
  const raw = effLevels * node.perRankDisplayValue;
  const formatted = formatScaledNumber(raw);
  if (node.statUnit === 'negPct') {
    return raw <= 0 ? '0%' : `-${formatted}%`;
  }
  if (node.statUnit === 'pct') {
    return `+${formatted}%`;
  }
  return `+${formatted}`;
}

/**
 * Formats the marginal `+next` gain for purchasing the next rank of a global Skill node.
 */
export function formatUpgradeNextIncrementValue(
  node: UpgradeNodeDef,
  currentRank: number
): string {
  const nextMult = computeSoftCappedNextIncrement(currentRank);
  const delta = nextMult * node.perRankDisplayValue;
  const formatted = formatScaledNumber(delta);
  if (node.statUnit === 'negPct') {
    return `-${formatted}%`;
  }
  if (node.statUnit === 'pct') {
    return `+${formatted}%`;
  }
  return `+${formatted}`;
}

/**
 * Formats a full human-readable bonus string (e.g. "+12% Biomass Yield").
 */
export function formatUpgradeBonus(
  node: UpgradeNodeDef,
  rank: number
): string {
  return `${formatUpgradeBonusValue(node, rank)} ${node.statLabel}`;
}

/**
 * Formats a per-turret Biomass track's soft-capped cumulative bonus (e.g. "+9%", "+32.8%").
 */
export function formatTurretUpgradeBonus(
  def: TurretBiomassUpgradeDef,
  rank: number
): string {
  const effLevels = computeSoftCappedEffectiveLevels(rank);
  return `+${formatScaledNumber(effLevels * def.perLevelPct)}%`;
}

/**
 * Formats a per-turret Biomass track's marginal `+next` gain (e.g. "+3%", "+2.2%").
 */
export function formatTurretUpgradeNextIncrement(
  def: TurretBiomassUpgradeDef,
  currentRank: number
): string {
  const nextMult = computeSoftCappedNextIncrement(currentRank);
  return `+${formatScaledNumber(nextMult * def.perLevelPct)}%`;
}
