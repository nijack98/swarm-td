export type TowerArchetype =
  | 'kinetic'
  | 'flamethrower'
  | 'cryo'
  | 'railgun'
  | 'gunboat'
  | 'mortar'
  | 'tesla'
  | 'acid'
  | 'radar'
  | 'flak'
  | 'barricade'
  | 'marksman'
  | 'helios'
  | 'ripper'
  | 'torpedo_barge'
  | 'thumper'
  | 'emp';

export type TowerPlacementType = 'land' | 'water' | 'amphibious' | 'barricade';

export type TargetPriority = 'first' | 'closest' | 'strongest' | 'densest' | 'armored';

export type TowerBranchPathId = 'A' | 'B';
export type TowerActivePathId = 'none' | 'A' | 'B';
export type TowerPathTierRank = 1 | 2 | 3 | 4 | 5;
export type TowerPathTierMilestone = 'core' | 'late_wave' | 'endless_apex';

export type TowerTrackId =
  | 'damage'
  | 'fireRate'
  | 'coreStat'
  | 'uniquePerk'
  | 'pathA'
  | 'pathB';

export interface TowerTrackRanks {
  /** Track A — Damage (1..5) */
  damage: number;
  /** Track B — Fire Rate (1..5) */
  fireRate: number;
  /** Track C — Tower-Specific Core Stat (1..5) */
  coreStat: number;
  /** Active Specialization Tier (0..5) */
  uniquePerk: number;
  /** Committed Specialization Branch ('A' | 'B' when uniquePerk >= 1, null when 0). */
  perkPath?: TowerBranchPathId | null;
}

export interface TowerStatTrackDef {
  id: 'damage' | 'fireRate' | 'coreStat';
  letter: 'A' | 'B' | 'C';
  name: string;
  /** 5 stat values for Ranks 1..5 */
  values: [number, number, number, number, number];
  /** Optional secondary paired stat values for Ranks 1..5 (e.g., splash/cone/shred) */
  secondaryValues?: [number, number, number, number, number];
  /** Steep exponential cash costs for upgrading to Ranks 2, 3, 4, 5 */
  upgradeCosts: [number, number, number, number];
}

export type HazardZoneKind =
  | 'napalm'
  | 'caustic_mist'
  | 'blizzard'
  | 'ion_wake'
  | 'gravity_well'
  | 'molten_slag'
  | 'shrapnel_mine'
  | 'static_field'
  | 'blight_pool'
  | 'grinder_chakram'
  | 'maelstrom'
  | 'fissure'
  | 'null_dome'
  | 'shore_mine';

export type TowerDeliveryMode =
  | 'default'
  | 'rotary_volley'
  | 'piercing_flechette'
  | 'flame_cone'
  | 'thermobaric_rocket'
  | 'broadside_salvo'
  | 'siege_howitzer'
  | 'ice_lance'
  | 'blizzard_pulse'
  | 'hyper_rail'
  | 'singularity_cannon'
  | 'pinpoint_howitzer'
  | 'cluster_mlrs'
  | 'storm_chain'
  | 'ball_lightning'
  | 'blight_vial'
  | 'caustic_sprayer'
  | 'targeting_uplink'
  | 'overclock_relay'
  | 'rotary_executioner'
  | 'shrapnel_barrage'
  | 'deadeye_sniper'
  | 'ricochet_bola'
  | 'solar_lance'
  | 'prismatic_split'
  | 'ricochet_buzzsaw'
  | 'grinder_chakram'
  | 'seeker_vls'
  | 'maelstrom_mortar'
  | 'tectonic_crusher'
  | 'fissure_resonator'
  | 'shield_nova'
  | 'null_projector';

export interface TowerHazardZoneSpec {
  kind: HazardZoneKind;
  radius: number;
  duration: number;
  /** Fraction of turret resolved damage (or DoT DPS) dealt per second inside the zone. */
  dpsFactor: number;
  slowFactor?: number;
  shredAmount?: number;
  vulnBonus?: number;
  burnDps?: number;
  silence?: boolean;
  disablesJammers?: boolean;
  pullUnitsOnSpawn?: number;
  detonateOnContact?: boolean;
  spawnEveryNShots?: number;
}

/**
 * Single-source structured combat & visual config for a specialization tier (`T1..T5`).
 * Drives runtime combat execution, 2.5D barrel/muzzle counts, AND generated tooltips/tags
 * with zero hand-typed stat drift.
 */
export interface TowerPathTierEffects {
  /** Exact active physical barrels / nozzles / tubes / prism facets / VLS cells drawn & fired (0..6). */
  barrelCount: number;
  /** Projectiles / beams / shells fired per attack cycle (defaults to barrelCount or 1). */
  shotsPerCycle?: number;
  /** Per-shot damage multiplier (default 1.0). */
  damageMult?: number;
  /** Attack speed multiplier (default 1.0). */
  fireRateMult?: number;
  /** Range / pulse radius multiplier (default 1.0). */
  rangeMult?: number;
  /** Cone angle multiplier (Pyro / Railgun). */
  coneMult?: number;
  /** Flat splash / AoE radius bonus in world units. */
  splashBonusUnits?: number;
  /** Splash / AoE radius multiplier. */
  splashMult?: number;
  /** Scatter multiplier for Mortar (`0` = 0u pinpoint GPS accuracy). */
  scatterMult?: number;
  /** If true, attacks arc over or ignore tall LOS obstacles. */
  ignoresLOS?: boolean;
  /** If true, bypasses Riot Shielder frontal block. */
  ignoresFrontalShield?: boolean;
  /** Flat armor pierce bonus (0..1; `>= 1` ignores 100% armor). */
  armorPierceBonus?: number;
  /** Line pierce target count bonus (`+N`) or override (`pierceOverride`). */
  pierceBonus?: number;
  pierceOverride?: number;
  /** Chain jump / ricochet bounce target bonus (`+N`). */
  chainBonus?: number;
  /** Chain/ricochet jump reach multiplier. */
  bounceRangeMult?: number;
  /** Chain/ricochet per-hop damage retention (`1.0` = zero falloff, `>1.0` = ramps per bounce). */
  bounceRetention?: number;
  /** Simultaneous lightning forks or prismatic laser beams. */
  forkCount?: number;
  /** Armor Shred flat fraction (0..0.75) & duration (s). */
  shredAmount?: number;
  shredDuration?: number;
  /** Movement slow fraction (0..0.82) & duration (s) or duration multiplier. */
  slowFactor?: number;
  slowDuration?: number;
  slowDurationMult?: number;
  /** Stun duration (s) on hit / pulse / crit. */
  stunDuration?: number;
  /** Boss stun fraction override (default 0.4). */
  bossStunMult?: number;
  /** Burn DoT multiplier or flat base DPS (scaled by global damage/DoT mods). */
  burnDpsMult?: number;
  flatBurnDps?: number;
  burnDurationMult?: number;
  /** Fraction of enemy Fire Resistance bypassed (0..1). */
  fireResistBypass?: number;
  /** Acid / Blight DoT multiplier & duration multiplier. */
  acidDpsMult?: number;
  acidDurationMult?: number;
  acidSplashCap?: number;
  blocksEnemyHealing?: boolean;
  /** True physical Rending Bleed DPS & duration (s). */
  bleedDps?: number;
  bleedDuration?: number;
  /** Incoming ally damage debuff (`vulnBonus`) & stacked target-paint mark (`markBonus`). */
  vulnBonus?: number;
  markBonus?: number;
  markDuration?: number;
  /** Bonus damage multiplier vs Armored (25%+ armor) & Bosses (`1.35` = +35%). */
  heavyBossMult?: number;
  /** Bonus damage multiplier vs Slowed / Stunned / Burning / Marked foes (`1.40` = +40%). */
  condTargetMult?: number;
  /** Bio-Shield damage multiplier (`5.0` = 5.0x vs Bio-Shields). */
  bioShieldMult?: number;
  /** Ability silence duration (s) & whether it strips active Rally speed buffs. */
  silenceDuration?: number;
  stripsRallyBuff?: boolean;
  /** Every-Nth-shot crit cadence (`1` = every shot) & crit multiplier (`1.8` = 1.8x). */
  critEveryN?: number;
  critMult?: number;
  /** Extra flat crit bonus % for Marksman. */
  extraCritBonusPct?: number;
  /** Execute HP threshold (`0.35` = <35% HP) & execute damage multiplier (`1.45` = +45%). */
  executeHpThreshold?: number;
  executeMult?: number;
  /** Reload / cooldown refund fraction on kill (`0.40` = 40% refund). */
  killCooldownRefund?: number;
  /** Spool / heat ramp speed multiplier & max ramp ceiling multiplier (Flak / Helios). */
  rampSpeedMult?: number;
  maxRampMult?: number;
  /** Periodic flare / overload / saturation burst every N attacks (`radius`, `damageMult`, `extraShots`). */
  periodicNovaEveryN?: number;
  periodicNovaRadius?: number;
  periodicNovaMult?: number;
  /** Rapid twin echo beam / pulse delay & damage fraction (Railgun Path A). */
  echoBeamMult?: number;
  /** Lane-clamped displacement: knockback backward along lane (`lanePushUnits`) or pull toward impact (`lanePullUnits` within `lanePullRadius`). */
  lanePushUnits?: number;
  lanePullRadius?: number;
  lanePullUnits?: number;
  /** Real delayed seismic aftershock pulses (`1` or `2`) & damage fraction (`0.60..0.95`). */
  aftershockCount?: number;
  aftershockDamageMult?: number;
  /** On-death explosion / contagion (`radius`, `damageMult`, `maxTargets`, `maxDepth`). */
  deathBurstRadius?: number;
  deathBurstMult?: number;
  deathBurstMaxTargets?: number;
  deathBurstMaxDepth?: number;
  /** Persistent Ground Hazard Zone spawned on impact / pulse / lane. */
  hazardZone?: TowerHazardZoneSpec;
  /** Radar Support Relay specific fields: */
  radarDamageBonusPct?: number;
  radarFireRateExtraPct?: number;
  radarRangeExtraPct?: number;
  radarPierceBonus?: number;
  radarPaintTargets?: number;
  radarPaintMarkBonus?: number;
  radarUnburrowRadius?: number;
  radarBountyBonusPct?: number;
  radarBountyWaveCap?: number;
  radarSurgeEverySec?: number;
  radarSurgeDuration?: number;
  radarSurgeRofBonusPct?: number;
  radarJammerShieldFrac?: number;
}

export interface TowerPerkTierDef {
  rank: TowerPathTierRank;
  name: string;
  /** Generated straight from `effects` (single source of truth). */
  shortTag: string;
  /** Generated straight from `effects` (single source of truth). */
  description: string;
  cost: number;
  milestone: TowerPathTierMilestone;
  effects: TowerPathTierEffects;
}

export interface TowerBranchPathDef {
  id: TowerBranchPathId;
  name: string;
  /** Short crisp uppercase role tag (e.g. `BULLET HOSE · SHRED`). */
  roleTag: string;
  /** 1-line playstyle contrast summary shown before committing at T1. */
  playstyleLine: string;
  /** Distinct combat delivery mechanic & 2.5D visual archetype key. */
  deliveryMode: TowerDeliveryMode;
  /** 4 divergence axes tags for UI/Manual & audit verification. */
  divergenceAxes: {
    delivery: string;
    role: string;
    synergy: string;
    silhouette: string;
  };
  tiers: [
    TowerPerkTierDef,
    TowerPerkTierDef,
    TowerPerkTierDef,
    TowerPerkTierDef,
    TowerPerkTierDef,
  ];
}

export interface TowerTracksConfig {
  damage: TowerStatTrackDef;
  fireRate: TowerStatTrackDef;
  coreStat: TowerStatTrackDef;
  /** Dual mutually exclusive 5-tier specialization paths (`Path A` vs `Path B`). */
  paths: {
    A: TowerBranchPathDef;
    B: TowerBranchPathDef;
  };
  /** Backwards-compatible alias pointing to Path A tiers for legacy callers. */
  uniquePerk: {
    name: string;
    tiers: [
      TowerPerkTierDef,
      TowerPerkTierDef,
      TowerPerkTierDef,
      TowerPerkTierDef,
      TowerPerkTierDef,
    ];
  };
}

export type EnemyArchetype =
  | 'shambler'
  | 'sprinter'
  | 'hazmat'
  | 'armored_brute'
  | 'riot_shielder'
  | 'field_medic'
  | 'boss_test_rig_mk1'
  | 'boss_ironclad_ram'
  | 'boss_hive_truck'
  | 'signal_jammer'
  | 'tunnel_burrower'
  | 'brood_carrier'
  | 'siphon_leech'
  | 'reactive_breacher'
  | 'brood_mite'
  | 'boss_signal_jammer'
  | 'boss_plague_vat'
  | 'boss_kraken_hull'
  | 'boss_sapper_king'
  | 'boss_blitz_train'
  | 'boss_iron_wall'
  | 'boss_split_hydra'
  | 'boss_blacksite_sovereign'
  | 'boss_split_hydra_twin'
  | 'boss_sovereign_vanguard'
  | 'boss_sovereign_disruptor'
  | 'boss_sovereign_herald';

export type EnemyShape =
  | 'triangle'
  | 'chevron'
  | 'hazmat'
  | 'hexagon'
  | 'shield'
  | 'medic'
  | 'jammer'
  | 'burrower'
  | 'carrier'
  | 'leech'
  | 'breacher'
  | 'mite'
  | 'boss_test_rig'
  | 'boss_ram'
  | 'boss_hive_truck'
  | 'boss_ew_jammer'
  | 'boss_plague_vat'
  | 'boss_kraken_hull'
  | 'boss_sapper_king'
  | 'boss_blitz_train'
  | 'boss_iron_wall'
  | 'boss_split_hydra'
  | 'boss_hydra_twin'
  | 'boss_sovereign'
  | 'boss_sovereign_vanguard'
  | 'boss_sovereign_disruptor'
  | 'boss_sovereign_herald';

export type BossMusicTier = 'B1' | 'B2' | 'B3';

export type BossAbilityKind = 'none' | 'modular';

export type BossAbilityModuleId =
  | 'armor_surge'
  | 'frontal_shield'
  | 'drop_pod_spawn'
  | 'jammer_pulse'
  | 'turret_stun_lob'
  | 'caustic_trail'
  | 'rally_aura'
  | 'bio_shield_regen'
  | 'sprint_overheat'
  | 'split_on_threshold'
  | 'multi_phase_controller';

export interface BossAbilityModuleConfig {
  kind: BossAbilityModuleId;
  /** Periodic trigger interval in seconds (when periodic). */
  intervalSec?: number;
  /** Pre-trigger visual telegraph lead time in seconds. */
  telegraphSec?: number;
  /** Active effect duration in seconds. */
  durationSec?: number;
  /** Effect radius in world units (aura, jammer ring, stun search radius, trail radius). */
  radius?: number;
  /** Temporary armor bonus (+0..0.45) or directional frontal reduction (+0..0.75). */
  armorBonus?: number;
  frontalBonus?: number;
  /** Speed multiplier during sprint/charge or rally buff (e.g. 1.6). */
  speedMult?: number;
  /** Incoming damage bonus during exposed overheat/post-telegraph window (e.g. 0.35 = +35%). */
  vulnBonus?: number;
  /** Overheat stall / vulnerability window duration after sprint or major telegraph (seconds). */
  overheatDurationSec?: number;
  /** Turret fire-rate multiplier inside jammer_pulse (e.g. 0.65 = -35% ROF). */
  turretFireRateMult?: number;
  /** Max turrets stunned per turret_stun_lob volley (1..2) & stun duration in seconds (~2.4s). */
  stunTargetCount?: number;
  stunDurationSec?: number;
  /** Bio-Shield base amount (scaled by wave HP ratio). */
  shieldAmount?: number;
  /** Escort / pod spawn archetype, per-cycle count, and STRICT active-minion cap. */
  spawnArchetype?: EnemyArchetype;
  secondarySpawnArchetype?: EnemyArchetype;
  spawnCount?: number;
  maxActiveMinions?: number;
  /** Whether spawned escorts receive initial rally/shield buff (Sovereign Phase 1). */
  buffSpawnedMinions?: boolean;
  /** Ally heal amount per caustic/mist pulse. */
  allyHealAmount?: number;
  /** HP fraction threshold (0..1, e.g. 0.5) for split_on_threshold. */
  hpThreshold?: number;
  /** Target sub-boss archetype(s) spawned on threshold/fracture split. */
  splitArchetypes?: readonly EnemyArchetype[];
}

/** Shared zero-GC bitmask flags stored in `EnemyPool.phaseFlags[idx]`. */
export const BOSS_FLAG_PHASE_2 = 1 << 0;
export const BOSS_FLAG_STATIC_ANCHOR = 1 << 1;
export const BOSS_FLAG_OVERLOAD_INVULN = 1 << 2;
export const BOSS_FLAG_ARMOR_SURGE = 1 << 3;
export const BOSS_FLAG_SPRINT_ACTIVE = 1 << 4;
export const BOSS_FLAG_OVERHEAT_VULN = 1 << 5;
export const BOSS_FLAG_THRESHOLD_FIRED = 1 << 6;
export const BOSS_FLAG_TELEGRAPHING = 1 << 7;

export type BossGroundTelegraphKind =
  | 'drop_pod'
  | 'jammer_ring'
  | 'rally_ring'
  | 'stun_target'
  | 'orbital_drop'
  | 'overload_blast'
  | 'armor_surge';

export interface BossGroundTelegraphItem {
  active: boolean;
  kind: BossGroundTelegraphKind;
  x: number;
  y: number;
  radius: number;
  /** Normalized progress 0 (start) -> 1 (complete). */
  progress: number;
}

export interface BossAirborneCanisterItem {
  active: boolean;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  targetRadius: number;
  /** Normalized flight progress 0 (launch) -> 1 (impact). */
  progress: number;
}

export interface BossTurretDebuffOverlayItem {
  x: number;
  y: number;
  footprintRadius: number;
  /** Remaining EMP stun seconds (>0 when disabled by Sapper King stun canister). */
  bossStunTimer?: number;
  bossStunDuration?: number;
  /** Remaining fire-rate jammer pulse seconds (>0 when slowed by Boss jammer pulse). */
  bossJamTimer?: number;
}

export interface BossTelegraphRenderSnapshot {
  readonly groundItems: readonly BossGroundTelegraphItem[];
  readonly groundCount: number;
  readonly canisters: readonly BossAirborneCanisterItem[];
  readonly canisterCount: number;
}

export interface EnemyDef {
  id: EnemyArchetype;
  code: number;
  name: string;
  classification: string;
  hp: number;
  speed: number;
  /** Percentage armor damage reduction (0..0.7). */
  armor: number;
  /** Flat damage reduction against light rapid-fire hits (bypassed by pierce/shred). */
  flatArmor: number;
  /** Fraction of Burn/Pyro damage resisted (0..1; 1 = immune). */
  burnResistance: number;
  /** Fraction of frontal projectile damage reduced (0..0.8; bypassed by flank/AoE). */
  frontalReduction: number;
  bounty: number;
  baseDamage: number;
  radius: number;
  /** Base Biomass harvested when this enemy is destroyed. */
  biomassValue: number;
  /** Primary short trait summary. */
  trait: string;
  /** Structured tactical trait tags for Field Manual. */
  traits: string[];
  tacticalTip: string;
  color: string;
  shape: EnemyShape;
  isBoss?: boolean;
  /** True for mid-fight boss split children (Hydra Twin Cores & Sovereign Phase-3 Sub-Bosses). */
  isSubBoss?: boolean;
  /** Sector / encounter badge shown in Field Manual Boss Intel ('BOOTCAMP', 'S-01'..'S-10'). */
  bossSectorTag?: string;
  /** Dedicated OST Boss track tier ('B1' | 'B2' | 'B3'). */
  bossMusicTier?: BossMusicTier;
  /** Short tactical weakness summary for Field Manual Boss Dossier. */
  bossWeakness?: string;
  /** Recommended turret/mechanic counter tags for Field Manual Boss Dossier. */
  bossCounters?: string[];
  /** Multi-phase breakdown lines for Field Manual Boss Dossier. */
  bossPhases?: string[];
  /** Spoiler-protected Phase 3 intel revealed once Sovereign fractures (or in Admin Mode). */
  classifiedPhaseIntel?: string;
  /** Concise silhouette identity summary for documentation/audits. */
  bossSilhouetteSummary?: string;
  /** Modular zero-GC boss ability list (`v0.19.0-alpha`). */
  bossModules?: readonly BossAbilityModuleConfig[];
  /** Optional explicit Threat Point (TP) budget value anchored to shambler = 1.0 TP. */
  threatPoints?: number;
  /** Optional ability weight multiplier for computed TP formula. */
  tpAbilityWeight?: number;
  /** True for spawned death minions that do not trigger a first-seen pause modal. */
  isMinion?: boolean;
  /** Optional Signal Jammer radius cutting external turret buff bonuses by 50%. */
  jamRadius?: number;
  /** Optional Tunnel Burrower underground cycle interval (seconds). */
  burrowInterval?: number;
  /** Optional Tunnel Burrower underground duration (seconds). */
  burrowDuration?: number;
  /** Optional Brood Carrier death spawn count. */
  broodMiteCount?: number;
  /** Optional Brood Carrier death spawn count when burning or acid-melted. */
  broodCauterizedCount?: number;
  /** Optional Siphon Leech recharge interval (seconds). */
  siphonInterval?: number;
  /** Optional Siphon Leech self/ally heal amount per pulse. */
  siphonHealAmount?: number;
  /** Optional Siphon Leech Bio-Shield amount per pulse. */
  siphonShieldAmount?: number;
  /** Optional Reactive Breacher post-armor per-hit damage cap (disabled by Shred/Acid). */
  reactiveHitCap?: number;
  /** Optional Field Medic periodic heal pulse. */
  healInterval?: number;
  healRadius?: number;
  healAmount?: number;
  /** Optional unique Boss ability scheduling. */
  bossAbility?: BossAbilityKind;
  abilityInterval?: number;
  rallyRadius?: number;
  rallySpeedMult?: number;
  rallyDuration?: number;
  spawnMinionType?: EnemyArchetype;
  spawnMinionCount?: number;
  bioShieldDuration?: number;
  bioShieldAmount?: number;
  halfHpBurstType?: EnemyArchetype;
  halfHpBurstCount?: number;
}

export type GameMode = 'normal' | 'hardcore' | 'endless';

export type SimSpeed = 0 | 0.5 | 1 | 2 | 3 | 4 | 5;

export type ScreenState = 'title' | 'playing' | 'paused' | 'victory' | 'defeat';

export interface TowerTierStats {
  damage: number;
  range: number;
  fireRate: number; // shots/pulses per second
  upgradeCost: number; // cost to reach this tier (tier 0 = buildCost)
  splashRadius?: number;
  coneAngleRad?: number;
  slowFactor?: number; // e.g., 0.45 means 45% speed reduction
  slowDuration?: number;
  armorPierce?: number; // 0..1 fraction of armor ignored
  pierceCount?: number;
  projectileSpeed?: number;
}

export interface TowerManualMeta {
  placementTip: string;
  strength: string;
  weakness: string;
}

export interface TowerDef {
  id: string;
  name: string;
  shortRole: string;
  description: string;
  archetype: TowerArchetype;
  placementType: TowerPlacementType;
  /** Exact physical barrels / nozzles / tubes drawn & fired at un-upgraded base T0. */
  baseBarrelCount?: number;
  /** Exact collision footprint radius in world units (zero hidden padding). */
  footprintRadius: number;
  /** If true, turret shoots over Tall Obstacles (e.g. Mortar artillery). */
  ignoresLOS?: boolean;
  /** Optional minimum firing range dead-zone radius in world units (e.g. Mortar). */
  minRange?: number;
  /** Optional Mortar base scatter radius in world units. */
  baseScatterRadius?: number;
  /** Optional Railgun locked firing cone full angular width in radians. */
  railgunConeAngleRad?: number;
  unlockedByDefault: boolean;
  /** Stars required to unlock this tower (Stars are tower-unlock currency only). */
  starUnlockCost: number;
  buildCost: number;
  accentColor: string;
  secondaryColor: string;
  hotkey: string;
  tiers: [TowerTierStats, TowerTierStats, TowerTierStats];
  /** Independent 4-track upgrade definitions (A/B/C 5-tier stat tracks + D 3-tier Unique Perk). */
  tracks?: TowerTracksConfig;
  /** Central data-driven Field Manual dossier (never reveals locked partner turrets). */
  manual?: TowerManualMeta;
}

export type UpgradeBranch = 'firepower' | 'tactics' | 'logistics' | 'economy' | 'defense';

export interface UpgradeEffect {
  fireRatePct?: number;
  damagePct?: number;
  aoeRadiusPct?: number;
  rangePct?: number;
  startingCashPct?: number;
  barricadeDiscountPct?: number;
  slowDurationPct?: number;
  statusMasteryPct?: number;
  bountyPct?: number;
  bonusBaseHp?: number;
  armorPierceBonus?: number;
  biomassYieldPct?: number;
  earlyWaveBonusPct?: number;
}

export type UpgradeStatUnit = 'pct' | 'negPct' | 'flat';

export interface UpgradeNodeDef {
  id: string;
  name: string;
  branch: UpgradeBranch;
  tier: 1 | 2 | 3;
  /** Base Biomass cost for Rank 0 -> Rank 1. */
  baseCost: number;
  /** Exponential per-rank cost growth multiplier (cost = round(baseCost * costGrowth^rank)). */
  costGrowth: number;
  /** Optional rank cap; omit or set Infinity for uncapped endless upgrades. */
  maxRank?: number;
  /** Short stat label shown in rank bonus readout (e.g. "Biomass Yield"). */
  statLabel: string;
  /** Formatting unit for per-rank and cumulative bonus display. */
  statUnit: UpgradeStatUnit;
  /** Numeric bonus added per level for Lv 1..10 (soft-capped smoothly after Lv 10). */
  perRankDisplayValue: number;
  /** Prerequisite node IDs (each must be at least Rank 1). */
  requires?: string[];
  summary: string;
  /** Per-effective-level combat/economy effect. */
  effect: UpgradeEffect;
}

export type TurretUpgradeTrackId = 'damage' | 'fireRate' | 'special';

export type TurretUpgradeSpecialKind =
  | 'range'
  | 'burnDuration'
  | 'rangeAndSplash'
  | 'cryoPower'
  | 'railSpecial'
  | 'splashRadius'
  | 'teslaChain'
  | 'acidMelt';

export type BarricadeBranchId =
  | 'spike_strip'
  | 'slime_strip'
  | 'turret_platform'
  | 'spotlight';

export interface BarricadeUpgradeTierDef {
  tier: 2 | 3 | 4;
  name: string;
  shortTag: string;
  description: string;
  cost: number;
}

export interface BarricadeBranchDef {
  id: BarricadeBranchId;
  letter: 'A' | 'B' | 'C' | 'D';
  name: string;
  shortRole: string;
  description: string;
  accentColor: string;
  /** True for Spike Strip & Slime Strip (opens the lane so enemies walk over the hazard). */
  opensLane: boolean;
  /** True when this trap specialization is unlocked on a fresh save. */
  unlockedByDefault?: boolean;
  /** Stars required to unlock this trap specialization in the Armoury (0 when default). */
  starUnlockCost?: number;
  chooseCost: number;
  baseTag: string;
  /** Optional bait/lure upgrade available on open trap branches (Spike & Slime). */
  lureUpgrade?: {
    name: string;
    cost: number;
    shortTag: string;
    description: string;
  };
  upgrades: [BarricadeUpgradeTierDef, BarricadeUpgradeTierDef, BarricadeUpgradeTierDef];
}

export interface TurretBiomassUpgradeDef {
  /** Unique composite key (`${towerId}:${trackId}`). */
  key: string;
  towerId: string;
  trackId: TurretUpgradeTrackId;
  name: string;
  statLabel: string;
  /** Per-effective-level percentage gain in display points (e.g., 3 = +3%). */
  perLevelPct: number;
  baseCost: number;
  costGrowth: number;
  specialKind?: TurretUpgradeSpecialKind;
}

export interface TurretPermanentBonus {
  damageMult: number;
  fireRateMult: number;
  rangeMult: number;
  splashRadiusMult: number;
  burnDurationMult: number;
  cryoPowerMult: number;
  shredDurationMult: number;
  shredAmountBonus: number;
  bonusPierce: number;
}

export interface PlayerModifiers {
  fireRateMult: number;
  damageMult: number;
  aoeRadiusMult: number;
  rangeMult: number;
  startingCashMult: number;
  barricadeCostMult: number;
  slowDurationMult: number;
  statusMasteryMult: number;
  bountyMult: number;
  bonusBaseHp: number;
  armorPierceBonus: number;
  biomassYieldMult: number;
  earlyWaveBonusMult: number;
  /** Permanent per-turret Biomass upgrades keyed by towerId. */
  turretBonuses: Record<string, TurretPermanentBonus>;
  /** Optional bounded Black Market Relic modifiers (v0.16.0-alpha). */
  relicWaterDmgMult?: number;
  relicWaterRangeMult?: number;
  relicLongRangeMult?: number;
  relicBurnAcidDotMult?: number;
  relicMarkBonus?: number;
  relicJammerPenalty?: number;
  relicEraCapBonus?: number;
  relicThumperUnburrowStunBonus?: number;
  relicOverwatchTowerId?: string | null;
  relicOverwatchCapBonus?: number;
}

export interface LaneNode {
  id: string;
  x: number;
  y: number;
  kind: 'spawn' | 'junction' | 'base';
}

export interface LaneEdge {
  id: string;
  from: string;
  to: string;
}

export interface BarricadeSlotDef {
  id: string;
  x: number;
  y: number;
  /** Edge IDs sealed when a barricade is built in this slot. */
  blocksEdges: string[];
}

export interface RectShape {
  kind: 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CircleShape {
  kind: 'circle';
  x: number;
  y: number;
  radius: number;
}

export interface PolygonShape {
  kind: 'polygon';
  points: { x: number; y: number }[];
}

export type TerrainShape = RectShape | CircleShape | PolygonShape;

export interface WaterZoneDef {
  id: string;
  label?: string;
  shape: TerrainShape;
}

export interface MapObstacleDef {
  id: string;
  kind: 'low' | 'tall';
  label?: string;
  blocksPlacement: true;
  blocksLOS: boolean;
  shape: RectShape | CircleShape;
}

export interface WaveGroup {
  enemyType: EnemyArchetype;
  count: number;
  spawnInterval: number; // seconds between individual spawns
  delay: number; // delay after wave start
  spawnNodeIds?: string[]; // optional subset of spawns, defaults to all spawns
}

export interface WaveDef {
  waveNumber: number;
  label: string;
  groups: WaveGroup[];
  earlyBonus: number;
  /** Optional per-wave HP multiplier (defaults to 1.0). */
  hpMultiplier?: number;
  /** Optional per-wave bonus armor fraction (e.g. 0.08 = +8% armor & flat-armor plating). */
  armorBonus?: number;
  /** Optional per-wave speed multiplier (defaults to 1.0). */
  speedMultiplier?: number;
  /** Optional per-wave kill reward multiplier (defaults to 1.0). */
  killRewardMultiplier?: number;
  /** Optional per-wave clear bonus override (defaults to level.waveClearBonus). */
  waveClearBonus?: number;
}

export interface LevelChallenges {
  normalClearLabel: string;
  perfectHpLabel: string;
  speedParSeconds: number;
  speedClearLabel: string;
  hardcoreLabel: string;
  endlessBiomassThreshold: number;
  endlessLabel: string;
}

export type MapSize = 'small' | 'medium' | 'large';
export type MapSizeLabel = 'Small' | 'Medium' | 'Large';
export type BlockingFreedom = 'high' | 'mixed' | 'low';
export type GeneratorBlockingPreset = 'open' | 'mixed' | 'locked';
export type BlockingPresetLabel = 'Open' | 'Mixed' | 'Locked';
export type GeneratorArchetype =
  | 'random'
  | 'serpent'
  | 'split_fork'
  | 'pincer'
  | 'canal_crossing'
  | 'spiral_fortress'
  | 'open_arena';
export type ConcreteGeneratorArchetype = Exclude<GeneratorArchetype, 'random'>;
export type GeneratorSpawnCount = 'random' | 1 | 2 | 3 | 4;
export type GeneratorTwistiness = 'short' | 'balanced' | 'winding';
export type GeneratorWaterStyle = 'none' | 'river_bridges' | 'canals' | 'random';
export type GeneratorCoverDensity = 'none' | 'light' | 'heavy';

export interface LevelDef {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  /** Future visual biome teaser shown on the Sector card while active play uses the Proving Ground look. */
  plannedTheme: string;
  /** Arena footprint grade: Small (compact), Medium (standard), or Large (sprawling multi-front). */
  mapSize: MapSize;
  /** Human-readable size label displayed in sector metadata ('Small' | 'Medium' | 'Large'). */
  mapSizeLabel: MapSizeLabel;
  /** Authoritative world width in tactical units for this sector. */
  mapWidth: number;
  /** Authoritative world height in tactical units for this sector. */
  mapHeight: number;
  /** Barricade blocking freedom tier ('high' | 'mixed' | 'low'). */
  blockingFreedom: BlockingFreedom;
  /** Human-readable blocking freedom summary for sector metadata/docs. */
  blockingFreedomLabel: string;
  /** True when created by the procedural map generator instead of the campaign. */
  isGenerated?: boolean;
  /** True for the guided 5-round Bootcamp tutorial level. */
  isTutorial?: boolean;
  /** Deterministic seed used to generate this map (when isGenerated is true). */
  generatorSeed?: number;
  /** Self-contained shareable seed code encoding options + seed (SF2-XXXXXXXX-YYYYYY). */
  generatorSeedCode?: string;
  /** Human-readable layout archetype name for generated maps. */
  generatorArchetypeLabel?: string;
  /** Short generator preset label ('Open' | 'Mixed' | 'Locked'). */
  blockingPresetLabel?: BlockingPresetLabel;
  laneCount: number;
  difficultyLabel: string;
  startingCash: number;
  enemyHpMultiplier: number;
  enemySpeedMultiplier: number;
  killRewardMultiplier: number;
  waveClearBonus: number;
  /** Additive per-wave HP ramp step (e.g., 0.16 = +16% HP per wave index). */
  waveHpScalePerWave: number;
  /** Additive per-wave speed ramp step (e.g., 0.018 = +1.8% speed per wave index). */
  waveSpeedScalePerWave: number;
  baseHp: number;
  nodes: LaneNode[];
  edges: LaneEdge[];
  barricadeSlots: BarricadeSlotDef[];
  /** Maximum player-chosen barricade slots allowed in Barricade Setup (generated maps). */
  barricadeSlotAllowance?: number;
  waterZones: WaterZoneDef[];
  mapObstacles: MapObstacleDef[];
  waves: WaveDef[];
  challenges: LevelChallenges;
}

/**
 * Resolves a clean display label ("Small" | "Medium" | "Large") for a sector's arena size,
 * safely falling back based on lane count when a level does not define `mapSize` yet.
 */
export function resolveLevelMapSize(
  level: Pick<LevelDef, 'laneCount'> & {
    mapSize?: MapSize | MapSizeLabel;
    mapSizeLabel?: MapSizeLabel;
  }
): MapSizeLabel {
  const rawLabel =
    typeof level.mapSizeLabel === 'string' ? level.mapSizeLabel.trim().toLowerCase() : '';
  const raw =
    rawLabel || (typeof level.mapSize === 'string' ? level.mapSize.trim().toLowerCase() : '');
  if (raw === 'small') return 'Small';
  if (raw === 'medium') return 'Medium';
  if (raw === 'large') return 'Large';
  if (level.laneCount <= 2) return 'Small';
  if (level.laneCount === 3) return 'Medium';
  return 'Large';
}

export interface BiomePackDef {
  id: string;
  name: string;
  description: string;
  playable: boolean;
  /** Ordered level IDs contained in this biome pack when playable. */
  levelIds: string[];
}

export interface LevelStarRecord {
  normalClear: boolean;
  perfectHp: boolean;
  speedClear: boolean;
  hardcoreClear: boolean;
  endlessStar: boolean;
  bestClearSeconds: number | null;
  bestPeakSwarm: number;
  bestBiomass: number;
}

export interface HighScoreEntry {
  biomass: number;
  kills: number;
  waveReached: number;
  dateIso: string;
  victory: boolean;
}

export type ThemeId =
  | 'tactical-dark'
  | 'daylight'
  | 'amber-crt'
  | 'arctic-slate'
  | 'night-ops'
  | 'crimson-forge'
  | 'cobalt-fleet'
  | 'sandstorm-tan'
  | 'ultraviolet'
  | 'biohazard-olive'
  | 'solar-paper'
  | 'obsidian-gold';

export type ThemeUnlockType = 'default' | 'sector' | 'biomass';

export type TurretSpritePackId = 'default' | 'carbon-ops';
export type ColourSetId =
  | 'theme-adaptive'
  | 'hazard-amber'
  | 'arctic-spec'
  | 'crimson-siege';
export type EffectPackId = 'default' | 'plasma-cyan' | 'crimson-overload';
export type EnemySpritePackId = 'default' | 'cyber-swarm';

export type AvatarId =
  | 'avatar_vanguard'
  | 'avatar_shield'
  | 'avatar_crosshair'
  | 'avatar_flame'
  | 'avatar_bolt'
  | 'avatar_anchor'
  | 'avatar_bio'
  | 'avatar_radar'
  | 'avatar_mortar'
  | 'avatar_skull'
  | 'avatar_sector1'
  | 'avatar_sector5'
  | 'avatar_sector10'
  | 'avatar_hardcore'
  | 'avatar_perfect'
  | 'avatar_rank5';

export type CloudAuthProviderId = 'local' | 'google' | 'apple';

export interface EquippedCosmetics {
  turretPack: TurretSpritePackId;
  colourSet: ColourSetId;
  effectPack: EffectPackId;
  enemyPack: EnemySpritePackId;
}

export interface AccountProfile {
  username: string;
  discriminator: string;
  avatarId: AvatarId;
  /** 100% cosmetic account XP — zero gameplay stat bonuses. */
  xp: number;
  cloudProvider: CloudAuthProviderId;
  lastLocalSaveIso?: string | null;
}

export type FpsCap = 30 | 60 | 120;

export interface GameSettings {
  muted: boolean;
  /** Legacy alias kept synced with gameplayVolume for backwards-compatible saves (0.0 .. 1.0). */
  masterVolume: number;
  /** Gameplay SFX volume (0.0 .. 1.0, default 0.80). */
  gameplayVolume: number;
  /** Main Menu & UI SFX volume (0.0 .. 1.0, default 0.70). */
  uiVolume: number;
  /** Reserved Music channel volume (0.0 .. 1.0, default 0.50; disabled in UI until tracks ship). */
  musicVolume: number;
  /** Persisted haptic vibration feedback toggle (ON by default). */
  hapticsEnabled: boolean;
  screenShake: boolean;
  floatingLabels: boolean;
  theme: ThemeId;
  fpsCap: FpsCap;
  /** Temporary Alpha/Dev Tools wireframe overlay drawing real collision hitboxes vs sprite bounds. */
  debugHitboxes?: boolean;
}

export type MenuNotificationTabId =
  | 'play'
  | 'armory'
  | 'cosmetics'
  | 'manual'
  | 'account';

export type MenuNotificationBucketId = MenuNotificationTabId | 'changelog';

/** Persisted per-item seen tracker keyed by bucket/tab ID -> array of seen item IDs. */
export type SeenMenuNotifications = Partial<
  Record<MenuNotificationBucketId, string[]>
>;

export interface SaveData {
  version: number;
  unlockedTowers: string[];
  /** Repeatable global non-turret Skill ranks keyed by upgrade node ID (endless, soft-capped after Lv 10). */
  upgradeRanks: Record<string, number>;
  /** Repeatable per-turret Biomass upgrade ranks keyed by `${towerId}:${trackId}` (endless, soft-capped after Lv 10). */
  turretUpgradeRanks?: Record<string, number>;
  /** Persistent spendable Biomass currency banked across all runs. */
  biomassBank: number;
  levelStars: Record<string, LevelStarRecord>;
  highScores: Record<string, HighScoreEntry[]>;
  seenEnemies: EnemyArchetype[];
  /** Unlocked UI + Battlefield theme IDs (Tactical Dark & Daylight unlocked by default). */
  unlockedThemes?: ThemeId[];
  /** Player preference for auto-starting next wave after a brief breather (defaults OFF). */
  autoWave?: boolean;
  /** Persisted audio, visual juice, theme, and FPS Battery Saver preferences. */
  settings?: GameSettings;
  /** Local-first player account profile (cosmetic only — zero combat bonuses). */
  account?: AccountProfile;
  /** Equipped visual packs (turrets, effects, enemies). */
  cosmetics?: EquippedCosmetics;
  /** True once the player finishes or skips the 5-round Bootcamp tutorial. */
  tutorialCompleted?: boolean;
  /** Per-item seen state for Main Menu notification dots (tab dots only clear once every item inside is read/viewed). */
  seenMenuNotifications?: SeenMenuNotifications;
  /** Number of unlocked in-match loadout slots (4..8; Slots 1–4 default unlocked, 5–8 bought with Stars). */
  unlockedLoadoutSlots?: number;
  /** Equipped turret IDs across the 8-slot loadout bar (exact length 8, no duplicates). */
  equippedLoadout?: (string | null)[];
  /** Up to 3 quick-swap Loadout Presets (turret slots + equipped Black Market Relics), backward-compatible in SF1: codes. */
  loadoutPresets?: (LoadoutPreset | null)[];
  /** True once the player has dismissed the one-time post-defeat Armoury / Skill Tree guide. */
  firstDefeatArmouryGuideSeen?: boolean;
  /** True once the player has completed or skipped the First-Defeat Armoury Guided Tour. */
  hasSeenArmouryTour?: boolean;
  /** Trap specialization branches unlocked via Stars in the Armoury (Spike Strip unlocked by default). */
  unlockedTrapBranches?: BarricadeBranchId[];
  /** Black Market 5-tier Supply Crates, Blueprints, Relics, and cosmetic finishes (v0.16.0-alpha). */
  blackMarket?: BlackMarketSaveState;
}

export interface LoadoutPreset {
  name: string;
  towers: (string | null)[];
  relics: BlackMarketRelicId[];
}

export type SupplyCrateTierId = 't1' | 't2' | 't3' | 't4' | 't5';

export type BlackMarketRelicId =
  | 'field_calipers'
  | 'insulated_coils'
  | 'seismic_sensor'
  | 'drydock_charter'
  | 'spotter_optics'
  | 'thermite_primer'
  | 'faraday_cage'
  | 'era_breaker'
  | 'overwatch_core'
  | 'black_market_charter';

export interface EarnedCrateDrop {
  tierId: SupplyCrateTierId;
  reason: string;
}

export interface BlackMarketSaveState {
  /** Turret IDs unlocked early via Supply Crate Blueprints (cost 0 Stars). */
  blueprintUnlockedTowers: string[];
  /** Trap branches unlocked early via Supply Crate Vouchers (cost 0 Stars). */
  voucherUnlockedTrapBranches: BarricadeBranchId[];
  /** Owned Black Market Relics (kept in sync with keys of relicsOwned for compatibility). */
  ownedRelics: BlackMarketRelicId[];
  /** Compact Relic Inventory counts (ID -> total copies owned, >= 1). */
  relicsOwned: Record<string, number>;
  /** Equipped Black Market Relics (max 3). */
  equippedRelics: BlackMarketRelicId[];
  /** Single chosen turret ID receiving Overwatch Core's +0.15x cap headroom. */
  overwatchTargetTowerId: string | null;
  /** Owned Black Market cosmetic finishes (0% combat bonus). */
  ownedCosmetics: string[];
  /** Equipped Black Market cosmetic finish ID (0% combat bonus). */
  equippedCrateCosmeticId: string | null;
  /** Unopened Supply Crates earned from gameplay (tier -> count). */
  crateStash: Record<SupplyCrateTierId, number>;
  /** Sector IDs that already granted their first-time clear crate. */
  claimedSectorCrateIds: string[];
  /** Sector IDs that already granted their first-time Heavy Metal boss kill crate. */
  claimedBossCrateIds: string[];
  /** Consecutive non-T4/T5 rolls toward the 20-roll pity guarantee (85% T4 / 15% T5). */
  crateRollsSinceHighTier: number;
  /** Lifetime crates opened across all tiers. */
  totalOpened: number;
  /** Per-tier crate open counters. */
  openedByTier: Record<SupplyCrateTierId, number>;
}

export interface TutorialRuntimeSummary {
  placedCombatCount: number;
  hasVulcan: boolean;
  hasUpgradedTurret: boolean;
  upgradedTurretCount: number;
  clonesPlacedCount: number;
  hasCryo: boolean;
}

export interface InspectedTowerInfo {
  instanceId: number;
  towerId: string;
  isBarricade: boolean;
  worldX: number;
  worldY: number;
  /** Current turret barrel/chassis facing angle in radians for live preview parity. */
  angle: number;
  /** Screen-space anchor inside the playfield container for the 3-button radial wheel. */
  screenX: number;
  screenY: number;
  /** Independent track ranks (A/B/C: 1..5, D uniquePerk: 0..3). */
  trackRanks: TowerTrackRanks;
  /** Cheapest currently-available upgrade cost across all 4 tracks (null if all maxed). */
  minUpgradeCost: number | null;
  /** Count of purchased upgrades across all 4 tracks (0..15). */
  totalUpgradesPurchased: number;
  /** Maximum purchasable upgrades across all 4 tracks (15 for combat towers, 0 for barricade). */
  maxUpgradesPossible: number;
  targetPriority: TargetPriority;
  kills: number;
  totalInvested: number;
  sellRefund: number;
  /** Optional minimum firing range dead-zone (e.g. Mortar 72u). */
  minRange: number | null;
  /** Mortar-specific target coordinates and effective blast metrics. */
  mortarTargetX: number | null;
  mortarTargetY: number | null;
  mortarScatterRadius: number | null;
  mortarSplashRadius: number | null;
  retargetingMortar: boolean;
  retargetDraftX: number | null;
  retargetDraftY: number | null;
  retargetValid: boolean;
  retargetInvalidReason: string | null;
  /** Railgun-specific locked cone facing angle & angular width. */
  railgunAimAngle: number | null;
  railgunConeAngleRad: number | null;
  /** Barricade specialization & turret-platform / spotlight metadata. */
  barricadeBranch: BarricadeBranchId | null;
  barricadeTier: number;
  barricadeIsBlueprint?: boolean;
  barricadeWouldBlockAllPaths?: boolean;
  barricadeHasLure?: boolean;
  mountedTowerId: number | null;
  mountedOnBarricadeId: number | null;
  spotlightLockedAngle: number | null;
  spotlightConeAngleRad: number | null;
  spotlightRange: number | null;
  reaimingSpotlight: boolean;
}

export interface PendingPlacementInfo {
  towerId: string;
  /**
   * 'dragging': initial drag out of tray
   * 'locked': Stage 1 Drop & Lock position confirmation
   * 'aiming': Stage 2 Aim / Target-Zone confirmation (Railgun cone / Mortar target)
   */
  phase: 'dragging' | 'locked' | 'aiming';
  worldX: number;
  worldY: number;
  /** Stage 2 Railgun aim angle in radians. */
  aimAngle: number;
  /** Stage 2 Mortar target coordinates in world space. */
  targetX: number | null;
  targetY: number | null;
  /** Optional minimum range radius for Mortar dead-zone display. */
  minRange: number | null;
  valid: boolean;
  affordable: boolean;
  cost: number;
  invalidReason: string | null;
  snappedBarricadeSlotId: string | null;
  multiPlace: boolean;
  shiftMultiPlace?: boolean;
  isClone?: boolean;
}

export interface ActiveBossHudInfo {
  archetype: EnemyArchetype;
  name: string;
  classification: string;
  hp: number;
  maxHp: number;
  shieldHp: number;
  shieldMaxHp: number;
  burning: boolean;
  slowed: boolean;
  shredded: boolean;
  stunned: boolean;
  extraBossCount: number;
  /** Multi-phase indicator (1..3 for Black-Site Sovereign & Phase-3 fracture sub-bosses). */
  phase?: 1 | 2 | 3;
  totalPhases?: 1 | 3;
  phaseLabel?: string;
  armorSurgeActive?: boolean;
  vulnerableActive?: boolean;
  overloadTransition?: boolean;
  bossMusicTier?: BossMusicTier;
}

export interface HudSnapshot {
  screen: ScreenState;
  levelId: string;
  levelName: string;
  mapSizeLabel?: MapSizeLabel;
  blockingFreedomLabel?: string;
  blockingPresetLabel?: BlockingPresetLabel;
  generatorSeedCode?: string;
  generatorArchetypeLabel?: string;
  isGeneratedMap?: boolean;
  isBarricadeSetupPhase?: boolean;
  barricadeSetupPlaced?: number;
  barricadeSetupAllowance?: number;
  mode: GameMode;
  cash: number;
  baseHp: number;
  maxBaseHp: number;
  wave: number;
  totalWaves: number;
  isPrepPhase: boolean;
  activeEnemies: number;
  peakSwarm: number;
  totalKills: number;
  biomassEarned: number;
  endlessBiomassThreshold: number;
  endlessStarEarned: boolean;
  fps: number;
  speed: SimSpeed;
  elapsedSeconds: number;
  nextWaveCountdown: number; // seconds until auto next wave, 0 if none or prep
  /** Real-time anti-spam cooldown remaining on the Next Wave button (0..NEXT_WAVE_COOLDOWN_SECONDS). */
  callWaveCooldown?: number;
  canCallWave: boolean;
  earlyCallBonus: number;
  maxEarlyCallBonus: number;
  waveProgress: number; // 0.0 (wave start) .. 1.0 (all enemies spawned & cleared)
  autoWave: boolean;
  waitingBetweenWaves: boolean;
  wavesInProgress: number;
  muted: boolean;
  cameraZoom: number; // relative to fit zoom (1.0 = fit all, up to 2.5)
  cameraPanned: boolean;
  activeBoss: ActiveBossHudInfo | null;
  bossWarning: BossSpawnWarningInfo | null;
  /** Number of reversible PC-only Undo actions currently available (0..2). */
  undoCount?: number;
  /** Short human-readable label describing the top Undo entry for desktop tooltips. */
  undoLabel?: string | null;
  /** True when currently running the guided 5-round Bootcamp tutorial. */
  isTutorial?: boolean;
  /** Live tutorial completion counters pushed to the Bootcamp overlay. */
  tutorialSummary?: TutorialRuntimeSummary | null;
  /** True when multi-place stamp mode is active (used by compact landscape rail toggle). */
  multiPlaceEnabled?: boolean;
}

/** Real-time cooldown (seconds) applied after manually calling a wave to prevent spam-calling bonuses. */
export const NEXT_WAVE_COOLDOWN_SECONDS = 3.0;

export interface BossSpawnWarningInfo {
  name: string;
  role: string;
  remainingSec: number;
}

export interface RunOutcome {
  victory: boolean;
  retired?: boolean;
  levelId: string;
  levelName: string;
  mode: GameMode;
  elapsedSeconds: number;
  baseHp: number;
  maxBaseHp: number;
  waveReached: number;
  totalWaves: number;
  totalKills: number;
  biomassEarned: number;
  victoryBiomassBonus: number;
  biomassBankAfter: number;
  isPersonalBest: boolean;
  highScoreRank: number | null;
  peakSwarm: number;
  starsEarnedThisRun: {
    normalClear: boolean;
    perfectHp: boolean;
    speedClear: boolean;
    hardcoreClear: boolean;
    endlessStar: boolean;
  };
  newStarsCount: number;
  /** Themes newly unlocked by clearing this sector for the first time. */
  newlyUnlockedThemes?: ThemeId[];
  /** Cosmetic Account XP awarded for this run (zero combat impact). */
  xpEarned?: number;
  accountLevelBefore?: number;
  accountLevelAfter?: number;
  leveledUp?: boolean;
  newlyUnlockedAvatars?: AvatarId[];
  /** Free Supply Crates earned during this run (deposited into crateStash). */
  earnedCrates?: EarnedCrateDrop[];
}

export const WORLD_WIDTH = 1000;
export const WORLD_HEIGHT = 620;

export function getLevelDimensions(
  level?: { mapWidth?: number; mapHeight?: number } | null
): { width: number; height: number } {
  return {
    width: level?.mapWidth && level.mapWidth > 0 ? level.mapWidth : WORLD_WIDTH,
    height: level?.mapHeight && level.mapHeight > 0 ? level.mapHeight : WORLD_HEIGHT,
  };
}
