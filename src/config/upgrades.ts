import { UpgradeNodeDef } from './types';

/**
 * Legacy v3 one-time Biomass upgrade costs used exclusively when migrating
 * v3 boolean `purchasedUpgrades` saves into v4 repeatable `upgradeRanks`
 * (100% of previously spent Biomass is refunded directly into `biomassBank`).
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
 * Endless Repeatable Exponential Skill Tree organized across 3 branches.
 * Nodes have NO hard rank cap — exponential per-rank cost growth
 * (`round(baseCost * costGrowth^rank)`) acts as the natural progression gate,
 * and 100% of spent Biomass is refundable via Free Respec.
 */
export const UPGRADE_NODES: UpgradeNodeDef[] = [
  // Branch 1: Firepower
  {
    id: 'fp_rate_1',
    name: 'Overclocked Servos',
    branch: 'firepower',
    tier: 1,
    baseCost: 250,
    costGrowth: 1.55,
    statLabel: 'Fire Rate',
    statUnit: 'pct',
    perRankDisplayValue: 2,
    summary: '+2% Fire Rate per rank for all turrets.',
    effect: { fireRatePct: 0.02 },
  },
  {
    id: 'fp_dmg_1',
    name: 'Tungsten Rounds',
    branch: 'firepower',
    tier: 2,
    baseCost: 350,
    costGrowth: 1.58,
    statLabel: 'Base Damage',
    statUnit: 'pct',
    perRankDisplayValue: 3,
    requires: ['fp_rate_1'],
    summary: '+3% Base Damage per rank for all turrets.',
    effect: { damagePct: 0.03 },
  },
  {
    id: 'fp_pierce_1',
    name: 'Depleted Sabots',
    branch: 'firepower',
    tier: 3,
    baseCost: 450,
    costGrowth: 1.62,
    statLabel: 'Armor Penetration',
    statUnit: 'pct',
    perRankDisplayValue: 3,
    requires: ['fp_dmg_1'],
    summary: '+3% Armor Penetration per rank against armored targets.',
    effect: { armorPierceBonus: 0.03 },
  },

  // Branch 2: Tactics
  {
    id: 'tac_aoe_1',
    name: 'Expanded Blast Cones',
    branch: 'tactics',
    tier: 1,
    baseCost: 250,
    costGrowth: 1.56,
    statLabel: 'AoE / Cone Radius',
    statUnit: 'pct',
    perRankDisplayValue: 3,
    summary: '+3% AoE splash, Pyro cone, and Cryo pulse radius per rank.',
    effect: { aoeRadiusPct: 0.03 },
  },
  {
    id: 'tac_range_1',
    name: 'Tactical Optics',
    branch: 'tactics',
    tier: 2,
    baseCost: 350,
    costGrowth: 1.58,
    statLabel: 'Targeting Range',
    statUnit: 'pct',
    perRankDisplayValue: 2,
    requires: ['tac_aoe_1'],
    summary: '+2% Targeting Range per rank on all turrets.',
    effect: { rangePct: 0.02 },
  },
  {
    id: 'tac_cryo_1',
    name: 'Thermal & Cryo Mastery',
    branch: 'tactics',
    tier: 3,
    baseCost: 400,
    costGrowth: 1.6,
    statLabel: 'Slow & Burn Power',
    statUnit: 'pct',
    perRankDisplayValue: 3,
    requires: ['tac_range_1'],
    summary: '+3% Slow & Burn status effectiveness and duration per rank.',
    effect: { statusMasteryPct: 0.03, slowDurationPct: 0.03 },
  },

  // Branch 3: Logistics
  {
    id: 'log_cash_1',
    name: 'Forward Supply Drop',
    branch: 'logistics',
    tier: 1,
    baseCost: 250,
    costGrowth: 1.56,
    statLabel: 'Starting Cash',
    statUnit: 'pct',
    perRankDisplayValue: 4,
    summary: '+4% Starting Cash per rank on every mission.',
    effect: { startingCashPct: 0.04 },
  },
  {
    id: 'log_barricade_1',
    name: 'Prefabricated Gates',
    branch: 'logistics',
    tier: 2,
    baseCost: 320,
    costGrowth: 1.58,
    statLabel: 'Barricade Cost',
    statUnit: 'negPct',
    perRankDisplayValue: 3,
    requires: ['log_cash_1'],
    summary: '-3% Barricade Cost per rank for rapid Hard Maze setups.',
    effect: { barricadeDiscountPct: 0.03 },
  },
  {
    id: 'log_bounty_1',
    name: 'Salvage Protocol',
    branch: 'logistics',
    tier: 2,
    baseCost: 360,
    costGrowth: 1.6,
    statLabel: 'Cash Bounty',
    statUnit: 'pct',
    perRankDisplayValue: 3,
    requires: ['log_cash_1'],
    summary: '+3% Cash Bounty per rank from eliminated swarms.',
    effect: { bountyPct: 0.03 },
  },
  {
    id: 'log_fortress_1',
    name: 'Reinforced Bulkheads',
    branch: 'logistics',
    tier: 3,
    baseCost: 450,
    costGrowth: 1.65,
    statLabel: 'Max Base HP',
    statUnit: 'flat',
    perRankDisplayValue: 1,
    requires: ['log_barricade_1', 'log_bounty_1'],
    summary: '+1 Max Base HP per rank to absorb late-wave breaches.',
    effect: { bonusBaseHp: 1 },
  },
];

export const UPGRADE_BY_ID: Record<string, UpgradeNodeDef> = Object.fromEntries(
  UPGRADE_NODES.map((n) => [n.id, n])
);

/**
 * Computes the Biomass cost to advance `node` from `currentRank` to `currentRank + 1`.
 */
export function getUpgradeRankCost(
  node: UpgradeNodeDef,
  currentRank: number
): number {
  const safeRank = Math.max(0, Math.floor(currentRank));
  const raw = Math.round(node.baseCost * Math.pow(node.costGrowth, safeRank));
  if (!Number.isFinite(raw) || raw > Number.MAX_SAFE_INTEGER) {
    return Number.MAX_SAFE_INTEGER;
  }
  return raw;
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
  const clamped = Math.max(0, Math.min(cap, Math.floor(rank)));
  let total = 0;
  for (let r = 0; r < clamped; r++) {
    const stepCost = getUpgradeRankCost(node, r);
    if (total + stepCost >= Number.MAX_SAFE_INTEGER) {
      return Number.MAX_SAFE_INTEGER;
    }
    total += stepCost;
  }
  return total;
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
      const trimmed = scaled.toFixed(decimals).replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
      return `${trimmed}${u.suffix}`;
    }
  }
  return safe.toLocaleString();
}

/**
 * Formats a node's cumulative numeric bonus at a given rank (e.g. "+12%", "-9%", "+3").
 */
export function formatUpgradeBonusValue(
  node: UpgradeNodeDef,
  rank: number
): string {
  const safeRank = Math.max(0, Math.floor(rank));
  const raw = safeRank * node.perRankDisplayValue;
  if (node.statUnit === 'negPct') {
    return raw === 0 ? '0%' : `-${raw}%`;
  }
  if (node.statUnit === 'pct') {
    return `+${raw}%`;
  }
  return `+${raw}`;
}

/**
 * Formats a full human-readable bonus string (e.g. "+12% Fire Rate").
 */
export function formatUpgradeBonus(
  node: UpgradeNodeDef,
  rank: number
): string {
  return `${formatUpgradeBonusValue(node, rank)} ${node.statLabel}`;
}
