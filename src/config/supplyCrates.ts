import { BARRICADE_BRANCHES } from './barricades';
import { ESCALATION_ENEMY_IDS } from './enemies';
import { TOWER_BY_ID, TOWER_DEFS } from './towers';
import {
  BarricadeBranchId,
  BlackMarketRelicId,
  BlackMarketSaveState,
  SaveData,
  SupplyCrateTierId,
} from './types';

export const MAX_EQUIPPED_RELICS = 3;
export const OVERWATCH_CORE_HEADROOM_BONUS = 0.15;

export interface SupplyCrateOddsRow {
  label: string;
  pct: number;
  detail: string;
}

export interface SupplyCrateTierDef {
  id: SupplyCrateTierId;
  code: string;
  name: string;
  rarity: 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Mythic';
  biomassCost: number;
  salvageBiomass: number;
  tagline: string;
  biomassRange: [number, number];
  xpRange: [number, number];
  blueprintPool: string[];
  relicPool: BlackMarketRelicId[];
  cosmeticPool: string[];
  odds: SupplyCrateOddsRow[];
  cssVar: string;
  cssSoftVar: string;
  cssBorderVar: string;
}

export interface BlackMarketRelicDef {
  id: BlackMarketRelicId;
  name: string;
  tier: SupplyCrateTierId;
  rarity: SupplyCrateTierDef['rarity'];
  shortEffect: string;
  description: string;
  hitsGlobalBuffCap?: boolean;
}

export interface BlackMarketCosmeticDef {
  id: string;
  name: string;
  tier: SupplyCrateTierId;
  rarity: SupplyCrateTierDef['rarity'];
  kind: 'skin' | 'fx';
  shortDesc: string;
  combatBonusPct: 0;
}

export const BLACK_MARKET_RELICS: readonly BlackMarketRelicDef[] = [
  {
    id: 'field_calipers',
    name: 'Field Calipers',
    tier: 't1',
    rarity: 'Common',
    shortEffect: '+5% Global Range',
    description: 'Precision optical calipers extend firing range across all turrets by +5%.',
    hitsGlobalBuffCap: true,
  },
  {
    id: 'insulated_coils',
    name: 'Insulated Coils',
    tier: 't1',
    rarity: 'Common',
    shortEffect: '+6% Slow & Status Dur.',
    description: 'Stabilized windings extend slows and status durations by +6%.',
  },
  {
    id: 'seismic_sensor',
    name: 'Seismic Sensor',
    tier: 't2',
    rarity: 'Uncommon',
    shortEffect: '+12% AoE · +0.25s Unburrow Stun',
    description: 'Expands splash radius by +12% and extends Thumper unburrow stun by +0.25s.',
  },
  {
    id: 'drydock_charter',
    name: 'Drydock Charter',
    tier: 't2',
    rarity: 'Uncommon',
    shortEffect: '+10% Water DMG & Range',
    description: 'Upgrades naval hulls with +10% damage and +10% range on Water turrets.',
    hitsGlobalBuffCap: true,
  },
  {
    id: 'spotter_optics',
    name: 'Spotter Optics',
    tier: 't3',
    rarity: 'Rare',
    shortEffect: '+8% Mark · +6% Sniper/Rail Range',
    description: 'Marked targets take +8% extra damage; Marksman & Railgun gain +6% range.',
    hitsGlobalBuffCap: true,
  },
  {
    id: 'thermite_primer',
    name: 'Thermite Primer',
    tier: 't3',
    rarity: 'Rare',
    shortEffect: '+10% Burn & Acid DoT',
    description: 'Superheats Pyro Burn and Acid Spitter melt damage-over-time by +10%.',
  },
  {
    id: 'faraday_cage',
    name: 'Faraday Cage',
    tier: 't4',
    rarity: 'Epic',
    shortEffect: 'Halves Signal Jammer Cut',
    description: 'Reduces Signal Jammer external buff-bonus penalty from 50% down to 25%.',
    hitsGlobalBuffCap: true,
  },
  {
    id: 'era_breaker',
    name: 'ERA Breaker',
    tier: 't4',
    rarity: 'Epic',
    shortEffect: '+10% Pierce · +25 ERA Cap',
    description: 'Adds +10% armor pierce and raises Reactive Breacher hit cap from 95 to 120.',
  },
  {
    id: 'overwatch_core',
    name: 'Overwatch Core',
    tier: 't5',
    rarity: 'Mythic',
    shortEffect: '+0.15x Cap on 1 Turret',
    description: 'Raises the global 2.50x buff cap to 2.65x on a single chosen turret type.',
    hitsGlobalBuffCap: true,
  },
  {
    id: 'black_market_charter',
    name: 'Black Market Charter',
    tier: 't5',
    rarity: 'Mythic',
    shortEffect: '+12% Biomass · +8% Start Cash',
    description: 'Boosts harvested Biomass by +12% and match starting cash by +8%.',
  },
] as const;

export const BLACK_MARKET_RELIC_BY_ID: Record<BlackMarketRelicId, BlackMarketRelicDef> =
  Object.fromEntries(BLACK_MARKET_RELICS.map((r) => [r.id, r])) as Record<
    BlackMarketRelicId,
    BlackMarketRelicDef
  >;

export const BLACK_MARKET_COSMETICS: readonly BlackMarketCosmeticDef[] = [
  {
    id: 'matte-olive',
    name: 'Matte Olive Finish',
    tier: 't1',
    rarity: 'Common',
    kind: 'skin',
    shortDesc: 'Low-gloss surplus olive hull stencil (0% combat bonus).',
    combatBonusPct: 0,
  },
  {
    id: 'matte-slate',
    name: 'Matte Slate Finish',
    tier: 't1',
    rarity: 'Common',
    kind: 'skin',
    shortDesc: 'Flat bunker-slate surface coat (0% combat bonus).',
    combatBonusPct: 0,
  },
  {
    id: 'field-camo',
    name: 'Field Camo Trim',
    tier: 't2',
    rarity: 'Uncommon',
    kind: 'skin',
    shortDesc: 'Tactical woodland edge trim (0% combat bonus).',
    combatBonusPct: 0,
  },
  {
    id: 'desert-drab',
    name: 'Desert Drab Coat',
    tier: 't2',
    rarity: 'Uncommon',
    kind: 'skin',
    shortDesc: 'Dust-weathered sand chassis finish (0% combat bonus).',
    combatBonusPct: 0,
  },
  {
    id: 'specops-tracer',
    name: 'Spec-Ops Tracers',
    tier: 't3',
    rarity: 'Rare',
    kind: 'fx',
    shortDesc: 'Crisp high-contrast night tracer streaks (0% combat bonus).',
    combatBonusPct: 0,
  },
  {
    id: 'night-stencil',
    name: 'Night Stencil Hull',
    tier: 't3',
    rarity: 'Rare',
    kind: 'skin',
    shortDesc: 'Subdued night-ops unit markings (0% combat bonus).',
    combatBonusPct: 0,
  },
  {
    id: 'prism-amber',
    name: 'Prism Amber Beams',
    tier: 't4',
    rarity: 'Epic',
    kind: 'fx',
    shortDesc: 'Warm amber thermal beam glint (0% combat bonus).',
    combatBonusPct: 0,
  },
  {
    id: 'violet-arc',
    name: 'Violet Arc Discharge',
    tier: 't4',
    rarity: 'Epic',
    kind: 'fx',
    shortDesc: 'Ultraviolet EMP & lightning discharge shimmer (0% combat bonus).',
    combatBonusPct: 0,
  },
  {
    id: 'gold-obsidian-hull',
    name: 'Gold-Obsidian Chassis',
    tier: 't5',
    rarity: 'Mythic',
    kind: 'skin',
    shortDesc: 'Gilded obsidian prestige hull trim (0% combat bonus).',
    combatBonusPct: 0,
  },
  {
    id: 'gold-obsidian-fx',
    name: 'Gold-Obsidian FX',
    tier: 't5',
    rarity: 'Mythic',
    kind: 'fx',
    shortDesc: 'Gilded muzzle flares & shockwave halos (0% combat bonus).',
    combatBonusPct: 0,
  },
] as const;

export const BLACK_MARKET_COSMETIC_BY_ID: Record<string, BlackMarketCosmeticDef> =
  Object.fromEntries(BLACK_MARKET_COSMETICS.map((c) => [c.id, c]));

export const SUPPLY_CRATE_TIER_ORDER: readonly SupplyCrateTierId[] = [
  't1',
  't2',
  't3',
  't4',
  't5',
] as const;

/** Single purchasable Black Market Supply Crate price (100% Biomass, zero real money). */
export const SINGLE_SUPPLY_CRATE_COST = 750;

/** Transparent T1–T5 rarity roll odds for the single purchasable Supply Crate (sum = 100%). */
export const SINGLE_CRATE_TIER_ODDS: readonly { tierId: SupplyCrateTierId; pct: number }[] = [
  { tierId: 't1', pct: 52 },
  { tierId: 't2', pct: 27 },
  { tierId: 't3', pct: 13 },
  { tierId: 't4', pct: 6 },
  { tierId: 't5', pct: 2 },
] as const;

export function rollSingleCrateTier(rng: () => number = Math.random): SupplyCrateTierId {
  const roll = Math.max(0, Math.min(99.9999, rng() * 100));
  let acc = 0;
  for (const row of SINGLE_CRATE_TIER_ODDS) {
    acc += row.pct;
    if (roll < acc) return row.tierId;
  }
  return 't5';
}

export const CRATE_PITY_THRESHOLD = 20;
export const CRATE_PITY_T4_PROBABILITY = 0.85;

/**
 * Rolls the single crate tier while honoring the persistent 20-roll pity guarantee:
 * Every 20th roll guarantees a high-tier drop (85% T4 Black-Site / 15% T5 Prototype).
 */
export function rollSingleCrateTierWithPity(
  rollsSinceHighTier: number,
  rng: () => number = Math.random
): { tierId: SupplyCrateTierId; triggeredPity: boolean } {
  const safeCount = Number.isFinite(rollsSinceHighTier)
    ? Math.max(0, Math.floor(rollsSinceHighTier))
    : 0;
  if (safeCount + 1 >= CRATE_PITY_THRESHOLD) {
    return {
      tierId: rng() < CRATE_PITY_T4_PROBABILITY ? 't4' : 't5',
      triggeredPity: true,
    };
  }
  return {
    tierId: rollSingleCrateTier(rng),
    triggeredPity: false,
  };
}

/** Maps any Biomass reward payout into 10 escalating sprite tiers (1 = tiny vial, 10 = Bio-Reactor core). */
export function getBiomassSpriteTier(amount: number): 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 {
  if (amount < 220) return 1;
  if (amount < 350) return 2;
  if (amount < 550) return 3;
  if (amount < 800) return 4;
  if (amount < 1150) return 5;
  if (amount < 1600) return 6;
  if (amount < 2200) return 7;
  if (amount < 3000) return 8;
  if (amount < 4500) return 9;
  return 10;
}

export const SUPPLY_CRATE_TIERS: readonly SupplyCrateTierDef[] = [
  {
    id: 't1',
    code: 'T1',
    name: 'Surplus',
    rarity: 'Common',
    biomassCost: 250,
    salvageBiomass: 180,
    tagline: 'Biomass bundles, Account XP, Trap Vouchers, starter Relics & matte finishes.',
    biomassRange: [160, 340],
    xpRange: [120, 240],
    blueprintPool: [],
    relicPool: ['field_calipers', 'insulated_coils'],
    cosmeticPool: ['matte-olive', 'matte-slate'],
    odds: [
      { label: 'Biomass Bundle', pct: 40, detail: '160–340 Biomass' },
      { label: 'Account XP Drop', pct: 12, detail: '120–240 XP' },
      { label: 'Trap Voucher', pct: 18, detail: 'Random locked Trap Branch' },
      { label: 'Starter Relic', pct: 20, detail: 'Field Calipers / Insulated Coils' },
      { label: 'Matte Finish', pct: 10, detail: '0% combat bonus cosmetic' },
    ],
    cssVar: 'var(--sf-rarity-t1)',
    cssSoftVar: 'var(--sf-rarity-t1-soft)',
    cssBorderVar: 'var(--sf-rarity-t1-border)',
  },
  {
    id: 't2',
    code: 'T2',
    name: 'Field-Issue',
    rarity: 'Uncommon',
    biomassCost: 650,
    salvageBiomass: 460,
    tagline: 'Early Ripper & Thumper Blueprints, Relics, Account XP & field finishes.',
    biomassRange: [450, 800],
    xpRange: [260, 480],
    blueprintPool: ['ripper', 'thumper'],
    relicPool: ['seismic_sensor', 'drydock_charter'],
    cosmeticPool: ['field-camo', 'desert-drab'],
    odds: [
      { label: 'Early Blueprint', pct: 25, detail: 'Ripper / Thumper' },
      { label: 'Uncommon Relic', pct: 30, detail: 'Seismic Sensor / Drydock Charter' },
      { label: 'Uncommon Skin', pct: 20, detail: '0% combat bonus cosmetic' },
      { label: 'Account XP Drop', pct: 13, detail: '260–480 XP' },
      { label: 'Biomass Cache', pct: 12, detail: '450–800 Biomass' },
    ],
    cssVar: 'var(--sf-rarity-t2)',
    cssSoftVar: 'var(--sf-rarity-t2-soft)',
    cssBorderVar: 'var(--sf-rarity-t2-border)',
  },
  {
    id: 't3',
    code: 'T3',
    name: 'Spec-Ops',
    rarity: 'Rare',
    biomassCost: 1500,
    salvageBiomass: 1050,
    tagline: 'Marksman & Torpedo Barge Blueprints, Rare Relics, XP drops & spec-ops FX.',
    biomassRange: [1050, 1750],
    xpRange: [520, 850],
    blueprintPool: ['marksman', 'torpedo_barge'],
    relicPool: ['spotter_optics', 'thermite_primer'],
    cosmeticPool: ['specops-tracer', 'night-stencil'],
    odds: [
      { label: 'Early Blueprint', pct: 25, detail: 'Marksman / Torpedo Barge' },
      { label: 'Rare Relic', pct: 35, detail: 'Spotter Optics / Thermite Primer' },
      { label: 'Rare FX / Skin', pct: 16, detail: '0% combat bonus cosmetic' },
      { label: 'Account XP Drop', pct: 12, detail: '520–850 XP' },
      { label: 'Biomass Cache', pct: 12, detail: '1,050–1,750 Biomass' },
    ],
    cssVar: 'var(--sf-rarity-t3)',
    cssSoftVar: 'var(--sf-rarity-t3-soft)',
    cssBorderVar: 'var(--sf-rarity-t3-border)',
  },
  {
    id: 't4',
    code: 'T4',
    name: 'Black-Site',
    rarity: 'Epic',
    biomassCost: 3200,
    salvageBiomass: 2250,
    tagline: 'Helios Beam & EMP Disruptor Blueprints, Epic Relics, XP caches & beam FX.',
    biomassRange: [2200, 3600],
    xpRange: [950, 1500],
    blueprintPool: ['helios', 'emp'],
    relicPool: ['faraday_cage', 'era_breaker'],
    cosmeticPool: ['prism-amber', 'violet-arc'],
    odds: [
      { label: 'Early Blueprint', pct: 25, detail: 'Helios Beam / EMP Disruptor' },
      { label: 'Epic Relic', pct: 35, detail: 'Faraday Cage / ERA Breaker' },
      { label: 'Epic Beam / Arc FX', pct: 16, detail: '0% combat bonus cosmetic' },
      { label: 'Account XP Drop', pct: 10, detail: '950–1,500 XP' },
      { label: 'Biomass Cache', pct: 14, detail: '2,200–3,600 Biomass' },
    ],
    cssVar: 'var(--sf-rarity-t4)',
    cssSoftVar: 'var(--sf-rarity-t4-soft)',
    cssBorderVar: 'var(--sf-rarity-t4-border)',
  },
  {
    id: 't5',
    code: 'T5',
    name: 'Prototype',
    rarity: 'Mythic',
    biomassCost: 6500,
    salvageBiomass: 4200,
    tagline: 'Guaranteed unowned Turret Blueprint + 1,500 Biomass jackpot & Mythic drop.',
    biomassRange: [1500, 1500],
    xpRange: [0, 0],
    blueprintPool: ['marksman', 'helios', 'ripper', 'torpedo_barge', 'thumper', 'emp'],
    relicPool: ['overwatch_core', 'black_market_charter'],
    cosmeticPool: ['gold-obsidian-hull', 'gold-obsidian-fx'],
    odds: [
      { label: 'Turret Blueprint', pct: 100, detail: 'Unowned Escalation first (+1,500 Bio)' },
      { label: 'Mythic Relic', pct: 55, detail: 'Overwatch Core / Black Market Charter' },
      { label: 'Gold-Obsidian FX/Skin', pct: 45, detail: '0% combat bonus cosmetic' },
    ],
    cssVar: 'var(--sf-rarity-t5)',
    cssSoftVar: 'var(--sf-rarity-t5-soft)',
    cssBorderVar: 'var(--sf-rarity-t5-border)',
  },
] as const;

export const SUPPLY_CRATE_TIER_BY_ID: Record<SupplyCrateTierId, SupplyCrateTierDef> =
  Object.fromEntries(SUPPLY_CRATE_TIERS.map((t) => [t.id, t])) as Record<
    SupplyCrateTierId,
    SupplyCrateTierDef
  >;

export function createEmptyCrateStash(): Record<SupplyCrateTierId, number> {
  return { t1: 0, t2: 0, t3: 0, t4: 0, t5: 0 };
}

export function getTotalStashedCrates(
  stash?: Partial<Record<SupplyCrateTierId, number>> | null
): number {
  if (!stash) return 0;
  return SUPPLY_CRATE_TIER_ORDER.reduce(
    (sum, tier) => sum + Math.max(0, Math.floor(stash[tier] ?? 0)),
    0
  );
}

/** Tier-scaled earned crate mapping across Campaign Sectors 1–10 (index 0..9). */
export function getSectorCrateTier(levelIndex: number): SupplyCrateTierId {
  if (levelIndex <= 1) return 't1';
  if (levelIndex <= 3) return 't2';
  if (levelIndex <= 6) return 't3';
  return 't4';
}

export function getRelicSalvageValue(relicId: BlackMarketRelicId): number {
  const def = BLACK_MARKET_RELIC_BY_ID[relicId];
  return SUPPLY_CRATE_TIER_BY_ID[def.tier].salvageBiomass;
}

export function createDefaultBlackMarketState(): BlackMarketSaveState {
  return {
    blueprintUnlockedTowers: [],
    voucherUnlockedTrapBranches: [],
    ownedRelics: [],
    relicsOwned: {},
    equippedRelics: [],
    overwatchTargetTowerId: null,
    ownedCosmetics: [],
    equippedCrateCosmeticId: null,
    crateStash: createEmptyCrateStash(),
    claimedSectorCrateIds: [],
    claimedBossCrateIds: [],
    crateRollsSinceHighTier: 0,
    totalOpened: 0,
    openedByTier: { t1: 0, t2: 0, t3: 0, t4: 0, t5: 0 },
  };
}

export function sanitizeBlackMarketState(raw: unknown): BlackMarketSaveState {
  const base = createDefaultBlackMarketState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const r = raw as Record<string, unknown>;

  const validBranchIds = new Set<BarricadeBranchId>(BARRICADE_BRANCHES.map((b) => b.id));
  const blueprintUnlockedTowers = Array.isArray(r.blueprintUnlockedTowers)
    ? Array.from(
        new Set(
          r.blueprintUnlockedTowers.filter(
            (id): id is string => typeof id === 'string' && Boolean(TOWER_BY_ID[id])
          )
        )
      )
    : [];

  const voucherUnlockedTrapBranches = Array.isArray(r.voucherUnlockedTrapBranches)
    ? Array.from(
        new Set(
          r.voucherUnlockedTrapBranches.filter(
            (id): id is BarricadeBranchId =>
              typeof id === 'string' && validBranchIds.has(id as BarricadeBranchId)
          )
        )
      )
    : [];

  const toCount = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;

  // Compact Relic counts (`relicsOwned`), gracefully migrating legacy `ownedRelics` array
  const relicsOwned: Record<string, number> = {};
  if (r.relicsOwned && typeof r.relicsOwned === 'object' && !Array.isArray(r.relicsOwned)) {
    for (const [id, rawCount] of Object.entries(r.relicsOwned as Record<string, unknown>)) {
      if (!BLACK_MARKET_RELIC_BY_ID[id as BlackMarketRelicId]) continue;
      const cnt = toCount(rawCount);
      if (cnt > 0) relicsOwned[id] = cnt;
    }
  }
  if (Array.isArray(r.ownedRelics)) {
    for (const id of r.ownedRelics) {
      if (
        typeof id === 'string' &&
        Boolean(BLACK_MARKET_RELIC_BY_ID[id as BlackMarketRelicId]) &&
        !(relicsOwned[id] > 0)
      ) {
        relicsOwned[id] = 1;
      }
    }
  }
  const ownedRelics = Object.keys(relicsOwned) as BlackMarketRelicId[];
  const ownedRelicSet = new Set(ownedRelics);

  const equippedRelics = Array.isArray(r.equippedRelics)
    ? Array.from(
        new Set(
          r.equippedRelics.filter(
            (id): id is BlackMarketRelicId =>
              typeof id === 'string' && ownedRelicSet.has(id as BlackMarketRelicId)
          )
        )
      ).slice(0, MAX_EQUIPPED_RELICS)
    : [];

  const overwatchTargetTowerId =
    typeof r.overwatchTargetTowerId === 'string' &&
    TOWER_BY_ID[r.overwatchTargetTowerId] &&
    TOWER_BY_ID[r.overwatchTargetTowerId].placementType !== 'barricade'
      ? r.overwatchTargetTowerId
      : null;

  const ownedCosmetics = Array.isArray(r.ownedCosmetics)
    ? Array.from(
        new Set(
          r.ownedCosmetics.filter(
            (id): id is string =>
              typeof id === 'string' && Boolean(BLACK_MARKET_COSMETIC_BY_ID[id])
          )
        )
      )
    : [];

  const equippedCrateCosmeticId =
    typeof r.equippedCrateCosmeticId === 'string' &&
    ownedCosmetics.includes(r.equippedCrateCosmeticId)
      ? r.equippedCrateCosmeticId
      : null;

  const rawStash =
    r.crateStash && typeof r.crateStash === 'object' && !Array.isArray(r.crateStash)
      ? (r.crateStash as Record<string, unknown>)
      : {};
  const crateStash: Record<SupplyCrateTierId, number> = {
    t1: toCount(rawStash.t1),
    t2: toCount(rawStash.t2),
    t3: toCount(rawStash.t3),
    t4: toCount(rawStash.t4),
    t5: toCount(rawStash.t5),
  };

  const claimedSectorCrateIds = Array.isArray(r.claimedSectorCrateIds)
    ? Array.from(
        new Set(r.claimedSectorCrateIds.filter((id): id is string => typeof id === 'string' && id.length > 0))
      )
    : [];
  const claimedBossCrateIds = Array.isArray(r.claimedBossCrateIds)
    ? Array.from(
        new Set(r.claimedBossCrateIds.filter((id): id is string => typeof id === 'string' && id.length > 0))
      )
    : [];

  const rawOpened =
    r.openedByTier && typeof r.openedByTier === 'object' && !Array.isArray(r.openedByTier)
      ? (r.openedByTier as Record<string, unknown>)
      : {};
  const openedByTier: Record<SupplyCrateTierId, number> = {
    t1: toCount(rawOpened.t1),
    t2: toCount(rawOpened.t2),
    t3: toCount(rawOpened.t3),
    t4: toCount(rawOpened.t4),
    t5: toCount(rawOpened.t5),
  };
  const sumOpened =
    openedByTier.t1 + openedByTier.t2 + openedByTier.t3 + openedByTier.t4 + openedByTier.t5;
  const totalOpened = Math.max(toCount(r.totalOpened), sumOpened);
  const crateRollsSinceHighTier = Math.min(
    CRATE_PITY_THRESHOLD - 1,
    toCount(r.crateRollsSinceHighTier)
  );

  return {
    blueprintUnlockedTowers,
    voucherUnlockedTrapBranches,
    ownedRelics,
    relicsOwned,
    equippedRelics,
    overwatchTargetTowerId,
    ownedCosmetics,
    equippedCrateCosmeticId,
    crateStash,
    claimedSectorCrateIds,
    claimedBossCrateIds,
    crateRollsSinceHighTier,
    totalOpened,
    openedByTier,
  };
}

export type CrateRewardKind =
  | 'biomass'
  | 'blueprint'
  | 'trap_voucher'
  | 'relic'
  | 'cosmetic'
  | 'xp';

export interface SupplyCrateRollResult {
  tierId: SupplyCrateTierId;
  rewardKind: CrateRewardKind;
  rewardId: string;
  title: string;
  subtitle: string;
  isDuplicate: boolean;
  salvageBiomass: number;
  bonusBiomass: number;
  totalBiomassAwarded: number;
  xpAwarded?: number;
  accountLevelBefore?: number;
  accountLevelAfter?: number;
  leveledUp?: boolean;
  pityTriggered?: boolean;
  unlockedTowerId?: string;
  unlockedTrapBranchId?: BarricadeBranchId;
  unlockedRelicId?: BlackMarketRelicId;
  unlockedCosmeticId?: string;
  secondaryReward?: {
    kind: 'relic' | 'cosmetic' | 'biomass';
    id: string;
    title: string;
    subtitle: string;
    isDuplicate: boolean;
    salvageBiomass: number;
  };
}

function pickFrom<T>(arr: readonly T[], rng: () => number): T {
  const idx = Math.min(arr.length - 1, Math.max(0, Math.floor(rng() * arr.length)));
  return arr[idx];
}

function randomInt(min: number, max: number, rng: () => number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return lo + Math.floor(rng() * (hi - lo + 1));
}

export function getLockedEscalationBlueprintIds(save: SaveData): string[] {
  const unlocked = new Set(save.unlockedTowers);
  const escalationIds = ['marksman', 'helios', 'ripper', 'torpedo_barge', 'thumper', 'emp'];
  const lockedEsc = escalationIds.filter((id) => TOWER_BY_ID[id] && !unlocked.has(id));
  if (lockedEsc.length > 0) return lockedEsc;
  return TOWER_DEFS.filter(
    (t) => !t.unlockedByDefault && t.placementType !== 'barricade' && !unlocked.has(t.id)
  ).map((t) => t.id);
}

/** Keep ESCALATION_ENEMY_IDS referenced cleanly for future Black Market intel hooks. */
export const BLACK_MARKET_ESCALATION_TARGETS = ESCALATION_ENEMY_IDS;

/**
 * Deterministic-capable Supply Crate roller.
 * - T1–T4 roll strictly by published odds.
 * - T5 Prototype guarantees an unowned Turret Blueprint (Escalation prioritized),
 *   a +1,500 Biomass Jackpot, AND a Mythic Relic / Gold-Obsidian cosmetic roll.
 * - Duplicates convert cleanly to Biomass salvage (zero wasted rolls).
 */
export function rollSupplyCrate(
  save: SaveData,
  tierId: SupplyCrateTierId,
  rng: () => number = Math.random
): SupplyCrateRollResult {
  const tier = SUPPLY_CRATE_TIER_BY_ID[tierId];
  const bm = sanitizeBlackMarketState(save.blackMarket);
  const unlockedTowers = new Set(save.unlockedTowers);
  const unlockedTraps = new Set<BarricadeBranchId>(save.unlockedTrapBranches ?? []);
  const ownedRelics = new Set<BlackMarketRelicId>(bm.ownedRelics);
  const ownedCosmetics = new Set<string>(bm.ownedCosmetics);

  // T5 PROTOTYPE: Guaranteed unowned Blueprint + 1,500 Biomass Jackpot + Mythic bonus
  if (tierId === 't5') {
    const lockedBlueprints = getLockedEscalationBlueprintIds(save);
    const jackpot = 1500;
    const secondaryRoll = rng();
    let sec: SupplyCrateRollResult['secondaryReward'];
    let secSalvage = 0;
    let secRelicId: BlackMarketRelicId | undefined;
    let secCosmeticId: string | undefined;

    if (secondaryRoll < 0.55) {
      const relicId = pickFrom(tier.relicPool, rng);
      const rDef = BLACK_MARKET_RELIC_BY_ID[relicId];
      const dup = ownedRelics.has(relicId);
      const salvageVal = getRelicSalvageValue(relicId);
      secRelicId = relicId;
      sec = {
        kind: 'relic',
        id: relicId,
        title: rDef.name,
        subtitle: dup
          ? `Spare copy stored in Relic Vault · Salvageable for +${salvageVal.toLocaleString()} Biomass`
          : rDef.shortEffect,
        isDuplicate: dup,
        salvageBiomass: 0,
      };
    } else {
      const cosId = pickFrom(tier.cosmeticPool, rng);
      const cDef = BLACK_MARKET_COSMETIC_BY_ID[cosId];
      const dup = ownedCosmetics.has(cosId);
      if (dup) {
        secSalvage = Math.round(tier.salvageBiomass * 0.55);
      } else {
        secCosmeticId = cosId;
      }
      sec = {
        kind: 'cosmetic',
        id: cosId,
        title: cDef.name,
        subtitle: dup ? `Duplicate · Converted to +${secSalvage} Biomass` : cDef.shortDesc,
        isDuplicate: dup,
        salvageBiomass: secSalvage,
      };
    }

    if (lockedBlueprints.length > 0) {
      const bpId = pickFrom(lockedBlueprints, rng);
      const tDef = TOWER_BY_ID[bpId];
      return {
        tierId,
        rewardKind: 'blueprint',
        rewardId: bpId,
        title: `${tDef.name} Blueprint`,
        subtitle: `${tDef.shortRole} unlocked early (0 Stars spent) · +${jackpot.toLocaleString()} Biomass Jackpot`,
        isDuplicate: sec.isDuplicate,
        salvageBiomass: secSalvage,
        bonusBiomass: jackpot,
        totalBiomassAwarded: jackpot + secSalvage,
        unlockedTowerId: bpId,
        unlockedRelicId: secRelicId,
        unlockedCosmeticId: secCosmeticId,
        secondaryReward: sec,
      };
    }

    const fullRosterSalvage = 4500;
    return {
      tierId,
      rewardKind: 'biomass',
      rewardId: 'prototype_full_roster_salvage',
      title: 'Prototype Salvage Jackpot',
      subtitle: 'All turrets already unlocked · Converted Blueprint + Jackpot to Biomass',
      isDuplicate: true,
      salvageBiomass: fullRosterSalvage + secSalvage,
      bonusBiomass: jackpot,
      totalBiomassAwarded: fullRosterSalvage + jackpot + secSalvage,
      unlockedRelicId: secRelicId,
      unlockedCosmeticId: secCosmeticId,
      secondaryReward: sec,
    };
  }

  const roll = rng();

  // T1 SURPLUS
  if (tierId === 't1') {
    if (roll < 0.4) {
      const amt = randomInt(tier.biomassRange[0], tier.biomassRange[1], rng);
      return {
        tierId,
        rewardKind: 'biomass',
        rewardId: 't1_biomass',
        title: `+${amt.toLocaleString()} Biomass`,
        subtitle: 'Surplus Biomass bundle ready for upgrades or crates.',
        isDuplicate: false,
        salvageBiomass: 0,
        bonusBiomass: amt,
        totalBiomassAwarded: amt,
      };
    }
    if (roll < 0.52) {
      const xpAmt = randomInt(tier.xpRange[0], tier.xpRange[1], rng);
      return {
        tierId,
        rewardKind: 'xp',
        rewardId: 't1_xp',
        title: `+${xpAmt.toLocaleString()} Account XP`,
        subtitle: 'Tactical combat telemetry applied directly to your Account Level.',
        isDuplicate: false,
        salvageBiomass: 0,
        bonusBiomass: 0,
        totalBiomassAwarded: 0,
        xpAwarded: xpAmt,
      };
    }
    if (roll < 0.7) {
      const lockedBranches = BARRICADE_BRANCHES.filter(
        (b) => b.unlockedByDefault === false && !unlockedTraps.has(b.id)
      );
      if (lockedBranches.length > 0) {
        const chosen = pickFrom(lockedBranches, rng);
        return {
          tierId,
          rewardKind: 'trap_voucher',
          rewardId: chosen.id,
          title: `${chosen.name} Voucher`,
          subtitle: 'Unlocks this Trap Branch permanently (0 Stars spent).',
          isDuplicate: false,
          salvageBiomass: 0,
          bonusBiomass: 0,
          totalBiomassAwarded: 0,
          unlockedTrapBranchId: chosen.id,
        };
      }
      return {
        tierId,
        rewardKind: 'trap_voucher',
        rewardId: 'trap_voucher_dup',
        title: 'Duplicate Trap Voucher',
        subtitle: `All Trap Branches unlocked · Salvaged for +${tier.salvageBiomass} Biomass`,
        isDuplicate: true,
        salvageBiomass: tier.salvageBiomass,
        bonusBiomass: 0,
        totalBiomassAwarded: tier.salvageBiomass,
      };
    }
    if (roll < 0.9) {
      const relicId = pickFrom(tier.relicPool, rng);
      const rDef = BLACK_MARKET_RELIC_BY_ID[relicId];
      if (ownedRelics.has(relicId)) {
        const salvageVal = getRelicSalvageValue(relicId);
        return {
          tierId,
          rewardKind: 'relic',
          rewardId: relicId,
          title: rDef.name,
          subtitle: `Spare copy stored in Relic Vault · Salvageable for +${salvageVal.toLocaleString()} Biomass`,
          isDuplicate: true,
          salvageBiomass: 0,
          bonusBiomass: 0,
          totalBiomassAwarded: 0,
          unlockedRelicId: relicId,
        };
      }
      return {
        tierId,
        rewardKind: 'relic',
        rewardId: relicId,
        title: rDef.name,
        subtitle: rDef.shortEffect,
        isDuplicate: false,
        salvageBiomass: 0,
        bonusBiomass: 0,
        totalBiomassAwarded: 0,
        unlockedRelicId: relicId,
      };
    }
    const cosId = pickFrom(tier.cosmeticPool, rng);
    const cDef = BLACK_MARKET_COSMETIC_BY_ID[cosId];
    if (ownedCosmetics.has(cosId)) {
      return {
        tierId,
        rewardKind: 'cosmetic',
        rewardId: cosId,
        title: cDef.name,
        subtitle: `Duplicate Finish · Salvaged for +${tier.salvageBiomass} Biomass`,
        isDuplicate: true,
        salvageBiomass: tier.salvageBiomass,
        bonusBiomass: 0,
        totalBiomassAwarded: tier.salvageBiomass,
      };
    }
    return {
      tierId,
      rewardKind: 'cosmetic',
      rewardId: cosId,
      title: cDef.name,
      subtitle: cDef.shortDesc,
      isDuplicate: false,
      salvageBiomass: 0,
      bonusBiomass: 0,
      totalBiomassAwarded: 0,
      unlockedCosmeticId: cosId,
    };
  }

  // T2 / T3 / T4: 25% Blueprint, 30–35% Relic, 16–20% Cosmetic, 10–13% Account XP, 12–14% Biomass
  const relicCutoff = tierId === 't2' ? 0.55 : 0.6;
  const cosmeticCutoff = tierId === 't2' ? 0.75 : 0.76;
  const xpCutoff = tierId === 't4' ? 0.86 : 0.88;

  if (roll < 0.25) {
    const bpId = pickFrom(tier.blueprintPool, rng);
    const tDef = TOWER_BY_ID[bpId];
    if (unlockedTowers.has(bpId)) {
      return {
        tierId,
        rewardKind: 'blueprint',
        rewardId: bpId,
        title: `${tDef.name} Blueprint`,
        subtitle: `Already unlocked · Salvaged for +${tier.salvageBiomass.toLocaleString()} Biomass`,
        isDuplicate: true,
        salvageBiomass: tier.salvageBiomass,
        bonusBiomass: 0,
        totalBiomassAwarded: tier.salvageBiomass,
      };
    }
    return {
      tierId,
      rewardKind: 'blueprint',
      rewardId: bpId,
      title: `${tDef.name} Blueprint`,
      subtitle: `${tDef.shortRole} unlocked early (0 Stars spent)!`,
      isDuplicate: false,
      salvageBiomass: 0,
      bonusBiomass: 0,
      totalBiomassAwarded: 0,
      unlockedTowerId: bpId,
    };
  }

  if (roll < relicCutoff) {
    const relicId = pickFrom(tier.relicPool, rng);
    const rDef = BLACK_MARKET_RELIC_BY_ID[relicId];
    if (ownedRelics.has(relicId)) {
      const salvageVal = getRelicSalvageValue(relicId);
      return {
        tierId,
        rewardKind: 'relic',
        rewardId: relicId,
        title: rDef.name,
        subtitle: `Spare copy stored in Relic Vault · Salvageable for +${salvageVal.toLocaleString()} Biomass`,
        isDuplicate: true,
        salvageBiomass: 0,
        bonusBiomass: 0,
        totalBiomassAwarded: 0,
        unlockedRelicId: relicId,
      };
    }
    return {
      tierId,
      rewardKind: 'relic',
      rewardId: relicId,
      title: rDef.name,
      subtitle: rDef.shortEffect,
      isDuplicate: false,
      salvageBiomass: 0,
      bonusBiomass: 0,
      totalBiomassAwarded: 0,
      unlockedRelicId: relicId,
    };
  }

  if (roll < cosmeticCutoff) {
    const cosId = pickFrom(tier.cosmeticPool, rng);
    const cDef = BLACK_MARKET_COSMETIC_BY_ID[cosId];
    if (ownedCosmetics.has(cosId)) {
      return {
        tierId,
        rewardKind: 'cosmetic',
        rewardId: cosId,
        title: cDef.name,
        subtitle: `Duplicate Cosmetic · Salvaged for +${tier.salvageBiomass.toLocaleString()} Biomass`,
        isDuplicate: true,
        salvageBiomass: tier.salvageBiomass,
        bonusBiomass: 0,
        totalBiomassAwarded: tier.salvageBiomass,
      };
    }
    return {
      tierId,
      rewardKind: 'cosmetic',
      rewardId: cosId,
      title: cDef.name,
      subtitle: cDef.shortDesc,
      isDuplicate: false,
      salvageBiomass: 0,
      bonusBiomass: 0,
      totalBiomassAwarded: 0,
      unlockedCosmeticId: cosId,
    };
  }

  if (roll < xpCutoff) {
    const xpAmt = randomInt(tier.xpRange[0], tier.xpRange[1], rng);
    return {
      tierId,
      rewardKind: 'xp',
      rewardId: `${tierId}_xp`,
      title: `+${xpAmt.toLocaleString()} Account XP`,
      subtitle: `${tier.name} command telemetry boosted your Account Level.`,
      isDuplicate: false,
      salvageBiomass: 0,
      bonusBiomass: 0,
      totalBiomassAwarded: 0,
      xpAwarded: xpAmt,
    };
  }

  const amt = randomInt(tier.biomassRange[0], tier.biomassRange[1], rng);
  return {
    tierId,
    rewardKind: 'biomass',
    rewardId: `${tierId}_biomass`,
    title: `+${amt.toLocaleString()} Biomass`,
    subtitle: `${tier.name} Biomass cache transferred to your bank.`,
    isDuplicate: false,
    salvageBiomass: 0,
    bonusBiomass: amt,
    totalBiomassAwarded: amt,
  };
}
