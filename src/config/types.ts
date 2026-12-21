export type TowerArchetype =
  | 'kinetic'
  | 'flamethrower'
  | 'cryo'
  | 'railgun'
  | 'gunboat'
  | 'mortar'
  | 'barricade';

export type TowerPlacementType = 'land' | 'water' | 'amphibious' | 'barricade';

export type TargetPriority = 'first' | 'closest' | 'strongest' | 'densest';

export type TowerTrackId = 'damage' | 'fireRate' | 'coreStat' | 'uniquePerk';

export interface TowerTrackRanks {
  /** Track A — Damage (1..5) */
  damage: number;
  /** Track B — Fire Rate (1..5) */
  fireRate: number;
  /** Track C — Tower-Specific Core Stat (1..5) */
  coreStat: number;
  /** Track D — Unique Perk & Visual Evolution (0..3) */
  uniquePerk: number;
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

export interface TowerPerkTierDef {
  rank: 1 | 2 | 3;
  name: string;
  shortTag: string;
  description: string;
  cost: number;
}

export interface TowerTracksConfig {
  damage: TowerStatTrackDef;
  fireRate: TowerStatTrackDef;
  coreStat: TowerStatTrackDef;
  uniquePerk: {
    name: string;
    tiers: [TowerPerkTierDef, TowerPerkTierDef, TowerPerkTierDef];
  };
}

export type EnemyArchetype =
  | 'shambler'
  | 'sprinter'
  | 'hazmat'
  | 'armored_brute'
  | 'riot_shielder'
  | 'field_medic'
  | 'boss_juggernaut'
  | 'boss_breach_commander'
  | 'boss_siege_walker';

export type EnemyShape =
  | 'triangle'
  | 'chevron'
  | 'hazmat'
  | 'hexagon'
  | 'shield'
  | 'medic'
  | 'boss_juggernaut'
  | 'boss_commander'
  | 'boss_walker';

export type BossAbilityKind = 'none' | 'rally_spawn' | 'bioshield_burst';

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

export interface TowerDef {
  id: string;
  name: string;
  shortRole: string;
  description: string;
  archetype: TowerArchetype;
  placementType: TowerPlacementType;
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
}

export type UpgradeBranch = 'firepower' | 'tactics' | 'logistics';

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
  /** Short stat label shown in rank bonus readout (e.g. "Fire Rate"). */
  statLabel: string;
  /** Formatting unit for per-rank and cumulative bonus display. */
  statUnit: UpgradeStatUnit;
  /** Numeric bonus added per rank in display units (e.g., 2 for +2%, 1 for +1 HP). */
  perRankDisplayValue: number;
  /** Prerequisite node IDs (each must be at least Rank 1). */
  requires?: string[];
  summary: string;
  /** Per-rank combat/economy effect applied multiplied by current rank. */
  effect: UpgradeEffect;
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

export interface LevelDef {
  id: string;
  index: number;
  name: string;
  subtitle: string;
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
  waterZones: WaterZoneDef[];
  mapObstacles: MapObstacleDef[];
  waves: WaveDef[];
  challenges: LevelChallenges;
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

export interface SaveData {
  version: number;
  unlockedTowers: string[];
  /** Repeatable Skill Tree ranks keyed by upgrade node ID (0..node.maxRank). */
  upgradeRanks: Record<string, number>;
  /** Persistent spendable Biomass currency banked across all runs. */
  biomassBank: number;
  levelStars: Record<string, LevelStarRecord>;
  highScores: Record<string, HighScoreEntry[]>;
  seenEnemies: EnemyArchetype[];
  /** Player preference for auto-starting next wave after a brief breather (defaults OFF). */
  autoWave?: boolean;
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
}

export interface HudSnapshot {
  screen: ScreenState;
  levelId: string;
  levelName: string;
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
}

export const WORLD_WIDTH = 1000;
export const WORLD_HEIGHT = 620;
