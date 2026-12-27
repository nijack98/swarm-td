import { ENEMY_BY_CODE, ENEMY_BY_ID } from '../config/enemies';
import {
  LEVEL_BY_ID,
  LEVEL_DEFS,
  computeWaveBalance,
  getWaveDefForRun,
} from '../config/levels';
import { TOWER_BY_ID } from '../config/towers';
import {
  BOOTCAMP_LOANED_TOWERS,
  BOOTCAMP_PADS,
  BootcampCanvasSpotlight,
  BootcampStepId,
  resolveEnforcedTutorialSpeed,
} from '../config/tutorial';
import {
  BARRICADE_BRANCH_BY_ID,
  MAX_BARRICADE_TIER,
  getNextBarricadeUpgradeCost,
  isTrapBranchUnlocked,
  resolveBarricadeBranchStats,
} from '../config/barricades';
import {
  ActiveBossHudInfo,
  BarricadeBranchId,
  BarricadeSlotDef,
  EnemyArchetype,
  EquippedCosmetics,
  FpsCap,
  GameMode,
  GameSettings,
  HudSnapshot,
  InspectedTowerInfo,
  LevelDef,
  MapObstacleDef,
  NEXT_WAVE_COOLDOWN_SECONDS,
  PendingPlacementInfo,
  PlayerModifiers,
  RunOutcome,
  SaveData,
  ScreenState,
  SimSpeed,
  TargetPriority,
  TerrainShape,
  ThemeId,
  TowerArchetype,
  TowerTrackId,
  TowerTrackRanks,
  TutorialRuntimeSummary,
  getLevelDimensions,
} from '../config/types';
import {
  DEFAULT_EQUIPPED_COSMETICS,
  EffectPackPalette,
  EffectSet,
  EnemySpritePackDef,
  getEffectPackPalette,
  getEffectSet,
  getEnemySpritePack,
  resolveColourSetPalette,
  sanitizeEquippedCosmetics,
} from '../config/cosmetics';
import {
  CanvasThemePalette,
  ResolvedCanvasThemeTokens,
  ThemePalette,
  getThemePalette,
  resolveLiveCanvasThemePalette,
} from '../config/themes';
import { getSharedAudio } from './audio';
import { getSharedHaptics } from './haptics';
import { Camera2D } from './camera';
import {
  GLOBAL_BUFF_STACK_CAP,
  SIGNAL_JAMMER_BONUS_PENALTY,
  applySignalJammerToBuffBonus,
  clampExternalBuffMultipliers,
  computeBroodCarrierMiteCount,
  computeEffectiveBurnDps,
  computeEffectiveMoveSpeed,
  resolveEnemyDamage,
} from './combat';
import {
  BARRICADE_SNAP_RADIUS,
  BASE_NODE_RADIUS,
  ExistingFootprint,
  PATH_HALF_WIDTH,
  circleInsideShape,
  clipRayToTallObstacles,
  computeObstacleShadowWedge,
  computePendingDragSensitivity,
  distSqPointToSegment,
  findNearestOpenBarricadeSlot,
  findNextMultiPlacePosition,
  getWaterZoneShorelinePolygon,
  hasLineOfSight,
  normalizeBarricadeSlots,
  validateTowerPlacement,
} from './mapGeometry';
import {
  LANE_HAZARD_CORE_HALF_WIDTH,
  LANE_HAZARD_VISUAL_HALF_WIDTH,
  getBarricadeHitboxBounds,
  getEnemyCombatHitboxRadius,
  getInteractiveTapRadiusWorld,
  getProjectileCollisionRadius,
  getProjectileVisualRadius,
  getTowerCollisionHitboxRadius,
} from './hitboxes';
import {
  createDeterministicRng,
  hashMapSeed,
  renderStaticMapTerrain,
  renderTallCoverObstacle,
  traceStylizedWaterPath,
} from './mapRenderer';
import { computeSafeBarricadeAllowance } from './mapGenerator';
import {
  CompiledEdge,
  CompiledGraph,
  DangerHeatKillKind,
  HordeHeatField,
  ROUTE_HEAT_REFRESH_INTERVAL,
  RouteTable,
  TRAIL_HEAT_STEP_RATE,
  boostDangerHeat,
  boostTrailHeat,
  compileLevelGraph,
  computeRouteTable,
  createHordeHeatField,
  decayHordeHeatField,
  pickNextDirectedEdge,
  refreshRouteTableWeightsInPlace,
  setLureHeat,
  validateBarricadePlacement,
} from './pathfinding';
import {
  ENEMY_POOL_CAPACITY,
  ENEMY_STATS,
  ENEMY_TYPE_CODE,
  EnemyPool,
  FLOATING_TEXT_COLORS,
  FloatingTextPool,
  PARTICLE_CASING,
  PARTICLE_CHIP,
  PARTICLE_FLAME,
  PARTICLE_ICE,
  PARTICLE_PALETTE,
  PARTICLE_RING,
  PARTICLE_SPARK,
  PARTICLE_STEAM,
  PROJ_ACID,
  PROJ_BULLET,
  PROJ_CRYO_RING,
  PROJ_EMP_RING,
  PROJ_FLAK,
  PROJ_HELIOS_BEAM,
  PROJ_LIGHTNING,
  PROJ_MORTAR,
  PROJ_NAVAL_BULLET,
  PROJ_RAIL,
  PROJ_RIPPER,
  PROJ_SNIPER,
  PROJ_THUMPER_RING,
  PROJ_TORPEDO,
  ParticlePool,
  ProjectilePool,
} from './pools';
import {
  DEFAULT_GENERATOR_OPTIONS,
  generateProceduralMap,
} from './mapGenerator';
import {
  awardEndlessStarInSave,
  bankBiomassInSave,
  computePlayerModifiers,
  getLevelRecord,
  markEnemySeenInSave,
  recordRunCompletion,
  sanitizeGameSettings,
} from './progression';
import {
  AUTO_WAVE_BREATHER_SECONDS,
  computeDecayingEarlyBonus,
  computeKillBiomass,
  computeVictoryBiomassBonus,
  computeWaveProgress,
  shouldTriggerVictory,
} from './scoring';
import {
  SPEED_NOTCHES,
  computeSimulationSubsteps,
  shouldRenderFrame,
} from './simClock';
import { SpatialHashGrid } from './spatialGrid';
import {
  ARMOR_SHRED_MIN_DURATION,
  CRYO_SHATTER_MAX_TARGETS,
  CRYO_SHATTER_RADIUS,
  THERMAL_BLAST_MAX_PER_IMPACT,
  THERMAL_BLAST_RADIUS,
  canTriggerCryoShatter,
  canTriggerThermalDetonation,
  computeConductiveSurgeDamage,
  computeCryoShatterDamage,
  computeThermalDetonationDamage,
  countTowerUpgradeTierSum,
  isEliteOrBossEnemy,
} from './synergies';
import {
  MORTAR_DEFAULT_MIN_RANGE,
  RAILGUN_CORE_RATIO,
  clampMortarTargetPoint,
  computeDefaultRailgunAimAngle,
  computeInitialMortarTargetPoint,
  computeMortarDistanceScatterRadius,
  getRailgunAcquisitionRange,
  getRailgunDamageFalloffMultiplier,
  isPointInRailgunAcquisitionCore,
  isPointInRailgunCone,
  normalizeAngleDelta,
  sampleMortarImpactPoint,
  validateMortarTargetPoint,
} from './towerAiming';
import {
  TurretVisualRuntime,
  clearTowerStampCache,
  createDefaultTurretVisualRuntime,
  getRegisteredTurretSpritePack,
  getTowerMuzzleTipDist,
  quantizeDprBucket,
  renderEmptyTrapPad25D,
  renderLaneSlimeStrip25D,
  renderLaneSpikeStrip25D,
  renderTowerSilhouette,
  stepTurretVisualState,
} from './towerRenderer';
import {
  computeSellRefund,
  computeTowerCloneCost,
  countPurchasedTrackUpgrades,
  createDefaultTrackRanks,
  getCheapestAvailableTrackCost,
  ACID_BURST_MAX_CHAIN_DEPTH,
  ACID_BURST_MAX_TARGETS,
  ACID_BURST_RADIUS,
  ACID_BURST_TARGET_COOLDOWN,
  ACID_SPLASH_MAX_SECONDARY,
  ACID_SPLASH_SECONDARY_DMG_MULT,
  ACID_SPLASH_SECONDARY_DOT_MULT,
  ACID_SPLASH_SECONDARY_DUR_MULT,
  ACID_SPLASH_SECONDARY_SHRED_DUR_MULT,
  ACID_SPLASH_SECONDARY_SHRED_MULT,
  ACID_SPLASH_SECONDARY_VULN_MULT,
  canTriggerAcidDeathBurst,
  computeAcidBurstPayload,
  getMaxTrackUpgrades,
  getNextTrackUpgradeCost,
  normalizeTrackRanks,
  resolvePyroContactEffect,
  resolveTowerCombatStats,
} from './towerTracks';
import { applyTrayDragThumbOffset } from './trayGesture';
import {
  UndoActionEntry,
  popUndoAction,
  pruneUndoStackForRemovedTowers,
  pushUndoAction,
} from './undoStack';
import { getPreviewTrackRanks } from './upgradePreview';

interface PlacedTower {
  instanceId: number;
  x: number;
  y: number;
  footprintRadius: number;
  towerId: string;
  trackRanks: TowerTrackRanks;
  angle: number;
  cooldown: number;
  recoil: number;
  shotCounter: number;
  flameVisualTimer: number;
  targetPriority: TargetPriority;
  kills: number;
  totalInvested: number;
  barricadeSlotId: string | null;
  /** Barricade specialization branch (null when unspecialized or non-barricade). */
  barricadeBranch: BarricadeBranchId | null;
  /** Barricade tier: 0 = base, 1 = specialized, 2..4 = unique upgrades. */
  barricadeTier: number;
  /** True while placed as a non-blocking ghost Trap Blueprint. */
  barricadeIsBlueprint?: boolean;
  /** True when optional Lure/Bait upgrade (Acoustic Bait / Scent Lure) is active on Spike/Slime Strip. */
  barricadeLurePurchased?: boolean;
  /** Instance ID of combat turret mounted on top of this Turret Platform barricade. */
  mountedTowerId: number | null;
  /** Instance ID of Turret Platform barricade this turret is perched on. */
  mountedOnBarricadeId: number | null;
  /** Spotlight locked manual aim angle (null = auto-track by priority). */
  spotlightLockedAngle: number | null;
  /** Flak single-target ramp state. */
  rampTargetIdx: number;
  rampStacks: number;
  rampDecayTimer: number;
  /** Mortar persistent target-zone coordinates in world space. */
  mortarTargetX: number | null;
  mortarTargetY: number | null;
  /** Railgun locked directional cone angle in radians. */
  railgunAimAngle: number | null;
  /** Visual-only 2.5D runtime state (barrelHeat, spinPhase, chargeLevel, ventTimer). */
  visual?: TurretVisualRuntime;
  /** Tracks last processed shotCounter for visual recoil/heat/casing triggers. */
  lastVisualShotCounter?: number;
}

interface ActiveSpawnStream {
  enemyType: EnemyArchetype;
  remaining: number;
  spawnInterval: number;
  timer: number;
  spawnNodeIndices: number[];
  spawnCursor: number;
  squadOffset: number;
  hpMult: number;
  speedMult: number;
  killRewardMult: number;
  armorBonus: number;
  isStressTest?: boolean;
  bossWarningEmitted?: boolean;
}

interface PendingPlacementInternal {
  towerId: string;
  phase: 'dragging' | 'locked' | 'aiming';
  worldX: number;
  worldY: number;
  /** Virtual cursor for smooth 0.35x barricade slot snapping while locked. */
  cursorX: number;
  cursorY: number;
  /** Stage 2 locked cone aim angle for Railgun. */
  aimAngle: number;
  /** Stage 2 target-zone coordinates for Mortar. */
  targetX: number | null;
  targetY: number | null;
  snappedBarricadeSlotId: string | null;
  /** When snapping a combat turret onto an empty Turret Platform barricade. */
  snappedPlatformBarricadeId: number | null;
  valid: boolean;
  affordable: boolean;
  cost: number;
  invalidReason: string | null;
  lastEmittedKey: string;
  cloneSource?: {
    trackRanks: TowerTrackRanks;
    targetPriority: TargetPriority;
    cloneCost: number;
    sourceAngle: number;
    railgunAimAngle: number | null;
    mortarTargetX: number | null;
    mortarTargetY: number | null;
  };
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onInspectorChange: (inspected: InspectedTowerInfo | null) => void;
  onPendingPlacementChange: (pending: PendingPlacementInfo | null) => void;
  onToast: (message: string, tone: 'error' | 'info' | 'success') => void;
  onRunComplete: (outcome: RunOutcome, nextSave: SaveData) => void;
  onFirstSeenEnemy: (enemyType: EnemyArchetype, nextSave: SaveData) => void;
  onSaveUpdated?: (nextSave: SaveData) => void;
}

const PRIORITY_CYCLE: TargetPriority[] = [
  'first',
  'closest',
  'strongest',
  'densest',
  'armored',
];

const SPOTLIGHT_PRIORITY_CYCLE: TargetPriority[] = [
  'first',
  'strongest',
  'closest',
  'armored',
];

const DEFAULT_MODIFIERS: PlayerModifiers = {
  fireRateMult: 1,
  damageMult: 1,
  aoeRadiusMult: 1,
  rangeMult: 1,
  startingCashMult: 1,
  barricadeCostMult: 1,
  slowDurationMult: 1,
  statusMasteryMult: 1,
  bountyMult: 1,
  bonusBaseHp: 0,
  armorPierceBonus: 0,
  biomassYieldMult: 1,
  earlyWaveBonusMult: 1,
  turretBonuses: {},
};

/** Relative drag fine-tuning sensitivity in PENDING_PLACEMENT mode. */
export const PRECISION_DRAG_SENSITIVITY = 0.35;

export class SwarmEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly callbacks: EngineCallbacks;
  private readonly audio = getSharedAudio();
  private readonly haptics = getSharedHaptics();

  // Pre-allocated zero-GC simulation pools & spatial hash
  private readonly enemies = new EnemyPool(ENEMY_POOL_CAPACITY);
  private readonly projectiles = new ProjectilePool();
  private readonly particles = new ParticlePool();
  private readonly floatingTexts = new FloatingTextPool();
  private readonly spatialGrid = new SpatialHashGrid(ENEMY_POOL_CAPACITY, 50);
  private readonly queryBuf = new Int32Array(512);

  // Offscreen static terrain cache + 1:1 viewport backdrop cache (background + grid + terrain)
  private terrainCache: HTMLCanvasElement | null = null;
  private terrainDirty = true;
  private lastTerrainScale = 1;
  private viewportBackdropCache: HTMLCanvasElement | null = null;
  private lastBackdropCamKey = '';

  // Full-bleed 2D Camera (pan, pinch-to-zoom, wheel zoom, orientation auto-fit)
  private readonly camera = new Camera2D();
  private cssWidth = 1000;
  private cssHeight = 620;
  private viewportInitialized = false;
  private dpr = 1;
  private resizeObserver: ResizeObserver | null = null;

  // Multi-touch & mouse gesture tracking
  private readonly activePointers = new Map<number, { x: number; y: number }>();
  private gestureStartX = 0;
  private gestureStartY = 0;
  private gestureDragged = false;
  private pinchGestureActive = false;
  private pendingDragStartCursorX = 0;
  private pendingDragStartCursorY = 0;
  private pendingDragSensitivity = PRECISION_DRAG_SENSITIVITY;
  private lastPinchDist = 0;
  private lastPinchMidX = 0;
  private lastPinchMidY = 0;

  // Game & level state
  private screen: ScreenState = 'title';
  private attractMode = true;
  private isPrepPhase = false;
  private level: LevelDef = LEVEL_DEFS[0];
  private barricadeSlots: BarricadeSlotDef[] = [];
  private tallObstacles: MapObstacleDef[] = [];
  private waterShimmerPoints: { x: number; y: number; len: number; phase: number }[] = [];
  private mode: GameMode = 'normal';
  private saveSnapshot: SaveData;
  private modifiers: PlayerModifiers = DEFAULT_MODIFIERS;

  private graph: CompiledGraph;
  private heatField: HordeHeatField;
  private routeTable: RouteTable;
  private routeHeatRefreshTimer = 0;
  private blockedEdgeIds = new Set<string>();
  private placedTowers: PlacedTower[] = [];
  private nextTowerInstanceId = 1;
  // Zero-GC scratch buffers for ordered near-to-far Railgun pierce resolution
  private readonly railHitIdx = new Int32Array(16);
  private readonly railHitProj = new Float32Array(16);

  // Economy, wave, and Biomass state
  private cash = 220;
  private baseHp = 20;
  private maxBaseHp = 20;
  private currentWaveIdx = 0;
  private waveClearAwardedForWave = 0;
  private spawningComplete = false;
  private activeStreams: ActiveSpawnStream[] = [];
  private bossWarningName: string | null = null;
  private bossWarningRole = '';
  private bossWarningTimer = 0;
  private nextWaveCountdown = 0;
  private callWaveCooldown = 0;
  private autoWave = false;
  private waitingBetweenWaves = false;
  private currentWaveTotalEnemies = 0;
  private currentWaveProgressPeak = 0;
  private elapsedSeconds = 0;
  private totalKills = 0;
  private bossKillsThisRun = 0;
  private biomassEarned = 0;
  private runBanked = false;
  private endlessStarEarnedThisRun = false;
  private peakSwarm = 0;
  private speed: SimSpeed = 1;
  private lastNonZeroSpeed: Exclude<SimSpeed, 0> = 1;
  private spawnRngSeed = 1337;
  private seenEnemiesSet = new Set<EnemyArchetype>();

  // Bloons-style Drop & Lock + Multi-Place ("Stamp Mode") + PC Shift-Multi + Inspector state
  private pendingPlacement: PendingPlacementInternal | null = null;
  private multiPlaceEnabled = false;
  private shiftMultiPlaceActive = false;
  private shiftStampedCount = 0;
  private lastHoverWorld: { x: number; y: number } | null = null;
  private inspectedTowerId: number | null = null;
  private previewUpgradeTrack: TowerTrackId | null = null;
  private retargetingMortar = false;
  private retargetDraftWorld: { x: number; y: number } | null = null;
  private reaimingSpotlight = false;
  private spotlightDraftAngle: number | null = null;
  private edgeHazardKind: Uint8Array = new Uint8Array(64);
  private edgeHazardTowerId: Int32Array = new Int32Array(64);
  private edgeSpikeTrigger: Float32Array = new Float32Array(64);
  private hoveredTowerId: number | null = null;
  private rejectedBarricadeSlotId: string | null = null;
  private rejectedFlashTimer = 0;
  private isBarricadeSetupPhase = false;
  private barricadeSetupAllowance = 0;
  private barricadeSetupEdgeIds: string[] = [];
  private setupRejectedEdgeId: string | null = null;
  private setupRejectedMessage: string | null = null;
  private setupRejectedTimer = 0;
  private setupHoveredEdgeId: string | null = null;
  private lastBlockedToastSlotId: string | null = null;
  private cloneHoldTimerId: number | null = null;
  private cloneHoldPointerId: number | null = null;
  private cloneCandidateTowerId: number | null = null;
  private cloneCandidatePointerType: string = 'mouse';
  private cloneCandidateShiftHeld = false;
  private cloneDragActive = false;
  private pcSingleClickEnabled = false;
  private undoStack: UndoActionEntry[] = [];
  private tutorialClonesPlaced = 0;
  private lastTutorialSafetyToastMs = -Infinity;
  private tutorialActivePadId: string | null = null;
  private tutorialHighlightTurretMode: 'none' | 'first_combat' | 'upgraded_source' = 'none';
  private tutorialShowCloneArrow = false;
  private tutorialStrictStepId: BootcampStepId | null = null;

  // Visual juice & Combined Arms Synergy scratch buffers (zero-GC)
  private baseHitFlash = 0;
  private shakeTrauma = 0;
  private hitstopTimer = 0;
  private visualTime = 0;
  private attractSpawnTimer = 0;
  private readonly synergyQueryBuf = new Int32Array(ENEMY_POOL_CAPACITY);
  private lastDetonateLabelMs = -Infinity;
  private lastShatterLabelMs = -Infinity;
  private lastShredLabelMs = -Infinity;
  private multiKillWindowMs = -Infinity;
  private multiKillBurstCount = 0;
  private lastMultiKillRingMs = -Infinity;

  // Settings & active Canvas theme palette
  private settings: GameSettings;
  private themePalette: ThemePalette;
  // Equipped cosmetic packs (Turrets, ColourSets, Effects, Enemies)
  private cosmetics: EquippedCosmetics = { ...DEFAULT_EQUIPPED_COSMETICS };
  private effectPalette: EffectPackPalette = getEffectPackPalette('default');
  private effectSet: EffectSet = getEffectSet('default');
  private enemyPack: EnemySpritePackDef = getEnemySpritePack('default');

  // Loop, drift-compensated FPS pacing & HUD dirty-signature telemetry
  private rafId = 0;
  private lastFrameTime = 0;
  private lastPacedFrameTime = 0;
  private fpsFrames = 0;
  private fpsTimer = 0;
  private currentFps = 60;
  private hudEmitTimer = 0;
  private lastEmittedHudSignature = '';
  private lastEmittedInspectorSignature = '';
  private destroyed = false;

  constructor(
    canvas: HTMLCanvasElement,
    initialSave: SaveData,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not acquire 2D context for SwarmEngine');
    }
    this.ctx = ctx;
    this.saveSnapshot = initialSave;
    this.autoWave = Boolean(initialSave.autoWave);
    this.settings = sanitizeGameSettings(initialSave.settings);
    this.themePalette = getThemePalette(this.settings.theme);
    this.cosmetics = sanitizeEquippedCosmetics(initialSave.cosmetics);
    this.effectPalette = getEffectPackPalette(this.cosmetics.effectPack);
    this.effectSet = getEffectSet(this.cosmetics.effectPack);
    this.enemyPack = getEnemySpritePack(this.cosmetics.enemyPack);
    this.audio.setMuted(this.settings.muted);
    this.audio.setGameplayVolume(this.settings.gameplayVolume);
    this.audio.setUiVolume(this.settings.uiVolume);
    this.audio.setMusicVolume(this.settings.musicVolume);
    this.haptics.setEnabled(this.settings.hapticsEnabled);
    this.seenEnemiesSet = new Set<EnemyArchetype>(initialSave.seenEnemies ?? []);
    this.modifiers = computePlayerModifiers(initialSave);
    this.callbacks = callbacks;

    this.graph = compileLevelGraph(this.level);
    this.heatField = createHordeHeatField(this.graph);
    this.routeHeatRefreshTimer = 0;
    this.routeTable = computeRouteTable(
      this.graph,
      this.blockedEdgeIds,
      this.heatField
    );

    this.setupResize();
    this.setupPointerListeners();
    this.startAttractMode();
  }

  private getLiveCanvasPalette(): CanvasThemePalette & ResolvedCanvasThemeTokens {
    return resolveLiveCanvasThemePalette(this.settings.theme);
  }

  private startLoop(): void {
    if (this.destroyed || this.rafId !== 0) return;
    const now = performance.now();
    this.lastFrameTime = now;
    this.lastPacedFrameTime = now;
    this.rafId = requestAnimationFrame(this.loop);
  }

  private stopLoop(): void {
    if (this.rafId !== 0) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private clearCanvasToStaticGround(): void {
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w <= 0 || h <= 0) return;
    const pal = this.getLiveCanvasPalette();
    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.fillStyle = pal.menuBackdrop;
    this.ctx.fillRect(0, 0, w, h);
    this.ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Public Control API (called by React shell)
  // -------------------------------------------------------------------------

  updateSave(save: SaveData): void {
    this.saveSnapshot = save;
    this.autoWave = Boolean(save.autoWave);
    this.seenEnemiesSet = new Set<EnemyArchetype>(save.seenEnemies ?? []);
    this.modifiers = computePlayerModifiers(save);
    if (save.settings) {
      this.applySettings(sanitizeGameSettings(save.settings));
    }
    if (save.cosmetics) {
      this.applyCosmetics(sanitizeEquippedCosmetics(save.cosmetics));
    }
  }

  /**
   * Immediately applies equipped Turret SpritePack, ColourSet, EffectSet, and Enemy visual packs.
   */
  applyCosmetics(next: EquippedCosmetics): void {
    const sanitized = sanitizeEquippedCosmetics(next);
    const changed =
      sanitized.turretPack !== this.cosmetics.turretPack ||
      sanitized.colourSet !== this.cosmetics.colourSet ||
      sanitized.effectPack !== this.cosmetics.effectPack ||
      sanitized.enemyPack !== this.cosmetics.enemyPack;
    this.cosmetics = sanitized;
    this.effectPalette = getEffectPackPalette(sanitized.effectPack);
    this.effectSet = getEffectSet(sanitized.effectPack);
    this.enemyPack = getEnemySpritePack(sanitized.enemyPack);
    if (changed && this.screen !== 'title') {
      this.render();
    }
  }

  /**
   * Immediately applies Audio, Visual Juice, Live Theme Canvas palette, and FPS Battery Saver
   * settings without resetting active match wave, cash, towers, or enemy state.
   */
  applySettings(next: GameSettings): void {
    const sanitized = sanitizeGameSettings(next);
    const themeChanged = sanitized.theme !== this.settings.theme;
    const debugChanged =
      Boolean(sanitized.debugHitboxes) !== Boolean(this.settings.debugHitboxes);
    this.settings = sanitized;
    this.audio.setMuted(sanitized.muted);
    this.audio.setGameplayVolume(sanitized.gameplayVolume);
    this.audio.setUiVolume(sanitized.uiVolume);
    this.audio.setMusicVolume(sanitized.musicVolume);
    this.haptics.setEnabled(sanitized.hapticsEnabled);

    if (!sanitized.screenShake) {
      this.shakeTrauma = 0;
    }
    if (!sanitized.floatingLabels) {
      this.floatingTexts.reset();
    }

    if (themeChanged) {
      this.themePalette = getThemePalette(sanitized.theme);
      clearTowerStampCache();
      this.terrainDirty = true;
      this.lastBackdropCamKey = '';
      if (this.screen === 'title') {
        this.clearCanvasToStaticGround();
      } else {
        this.render();
      }
    } else if (debugChanged && this.screen !== 'title') {
      this.render();
    }
    this.emitHud(true);
  }

  setAutoWave(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.autoWave === next) return;
    this.autoWave = next;
    const nextSave: SaveData = {
      ...this.saveSnapshot,
      autoWave: next,
    };
    this.saveSnapshot = nextSave;
    this.callbacks.onSaveUpdated?.(nextSave);

    const hasMoreWaves =
      this.mode === 'endless' || this.currentWaveIdx < this.level.waves.length;
    if (this.waitingBetweenWaves && hasMoreWaves) {
      this.nextWaveCountdown = next ? AUTO_WAVE_BREATHER_SECONDS : 0;
    } else if (!next) {
      this.nextWaveCountdown = 0;
    }
    this.emitHud(true);
  }

  toggleAutoWave(): boolean {
    this.setAutoWave(!this.autoWave);
    return this.autoWave;
  }

  /**
   * Places the engine in a zero-CPU, zero-audio idle state for the Main Menu.
   * No rAF simulation loop, enemy spawning, or Web Audio triggers run until a real match starts.
   */
  enterMenuIdle(): void {
    this.bankProgressOnAbandon();
    this.stopLoop();
    this.audio.setEnabled(false);
    this.screen = 'title';
    this.attractMode = false;
    this.placedTowers = [];
    this.nextTowerInstanceId = 1;
    this.blockedEdgeIds.clear();
    this.enemies.reset();
    this.projectiles.reset();
    this.particles.reset();
    this.floatingTexts.reset();
    this.spatialGrid.clear();
    this.activeStreams = [];
    this.bossWarningName = null;
    this.bossWarningRole = '';
    this.bossWarningTimer = 0;
    this.isPrepPhase = true;
    this.spawningComplete = false;
    this.waitingBetweenWaves = false;
    this.nextWaveCountdown = 0;
    this.callWaveCooldown = 0;
    this.currentWaveIdx = 0;
    this.currentWaveTotalEnemies = 0;
    this.currentWaveProgressPeak = 0;
    this.elapsedSeconds = 0;
    this.totalKills = 0;
    this.bossKillsThisRun = 0;
    this.biomassEarned = 0;
    this.peakSwarm = 0;
    this.retargetingMortar = false;
    this.retargetDraftWorld = null;
    this.multiPlaceEnabled = false;
    this.shiftMultiPlaceActive = false;
    this.shiftStampedCount = 0;
    this.undoStack = [];
    this.tutorialClonesPlaced = 0;
    this.lastTutorialSafetyToastMs = -Infinity;
    this.tutorialActivePadId = null;
    this.tutorialHighlightTurretMode = 'none';
    this.tutorialShowCloneArrow = false;
    this.tutorialStrictStepId = null;
    this.cancelPendingPlacement();
    this.clearInspection();
    this.clearCanvasToStaticGround();
    this.emitHud(true);
  }

  startAttractMode(): void {
    this.bankProgressOnAbandon();
    this.stopLoop();
    this.audio.setEnabled(false);
    this.screen = 'title';
    this.attractMode = true;
    this.speed = 1;
    this.lastNonZeroSpeed = 1;
    this.multiPlaceEnabled = false;
    this.shiftMultiPlaceActive = false;
    this.shiftStampedCount = 0;
    this.undoStack = [];
    this.tutorialClonesPlaced = 0;
    this.tutorialActivePadId = null;
    this.tutorialHighlightTurretMode = 'none';
    this.tutorialShowCloneArrow = false;
    this.tutorialStrictStepId = null;
    this.cancelPendingPlacement();
    this.clearInspection();

    const randomSeed =
      Math.floor((Math.random() * 0xfffffe + Date.now()) % 0xffffff) || 1;
    const demoLevel = generateProceduralMap({
      ...DEFAULT_GENERATOR_OPTIONS,
      size: 'medium',
      archetype: 'random',
      spawnCount: 'random',
      waterStyle: 'random',
      coverDensity: 'light',
      twistiness: 'balanced',
      seed: randomSeed,
    });

    this.loadLevelInternal(demoLevel, 'normal', true);
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.applyCanvasResize(rect.width, rect.height, true);
    }
    this.emitHud(true);
    if (typeof document === 'undefined' || !document.hidden) {
      this.startLoop();
    }
  }

  startLevel(levelId: string, mode: GameMode): void {
    const levelDef = LEVEL_BY_ID[levelId] ?? LEVEL_DEFS[0];
    this.startCustomLevel(levelDef, mode);
  }

  startCustomLevel(levelDef: LevelDef, mode: GameMode): void {
    this.attractMode = false;
    this.screen = 'playing';
    this.speed = 1;
    this.lastNonZeroSpeed = 1;
    this.multiPlaceEnabled = false;
    this.shiftMultiPlaceActive = false;
    this.shiftStampedCount = 0;
    this.undoStack = [];
    this.tutorialClonesPlaced = 0;
    this.lastTutorialSafetyToastMs = -Infinity;
    this.tutorialActivePadId = null;
    this.tutorialHighlightTurretMode = 'none';
    this.tutorialShowCloneArrow = false;
    this.tutorialStrictStepId = null;
    this.audio.setEnabled(true);
    this.loadLevelInternal(levelDef, mode, false);
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.applyCanvasResize(rect.width, rect.height, true);
    }
    this.cancelPendingPlacement();
    this.clearInspection();
    this.emitHud(true);
    this.startLoop();
  }

  restartCurrentLevel(): void {
    this.bankProgressOnAbandon();
    if (this.level.isGenerated || this.level.isTutorial) {
      this.startCustomLevel(this.level, this.mode);
    } else {
      this.startLevel(this.level.id, this.mode);
    }
  }

  /**
   * Cleanly ends an active Endless run, banking all harvested Biomass and recording the High Score.
   */
  retireEndlessRun(): void {
    if (!this.isInteractiveMatch() || this.mode !== 'endless') return;
    this.finishRun(false, true);
  }

  private bankProgressOnAbandon(): void {
    if (this.attractMode || this.runBanked) return;
    const harvested = Math.round(this.biomassEarned);
    if (harvested <= 0) return;
    this.runBanked = true;
    const nextSave = bankBiomassInSave(this.saveSnapshot, harvested);
    this.saveSnapshot = nextSave;
    this.callbacks.onSaveUpdated?.(nextSave);
  }

  private isInteractiveMatch(): boolean {
    return (
      !this.attractMode &&
      (this.screen === 'playing' || this.screen === 'paused')
    );
  }

  setPaused(paused: boolean): void {
    if (this.screen !== 'playing' && this.screen !== 'paused') return;
    if (paused) {
      if (this.speed !== 0) {
        this.lastNonZeroSpeed = this.speed;
      }
      this.speed = 0;
      this.screen = 'paused';
    } else {
      this.speed = this.lastNonZeroSpeed;
      this.screen = 'playing';
    }
    this.emitHud(true);
  }

  togglePause(): void {
    if (this.screen === 'playing') this.setPaused(true);
    else if (this.screen === 'paused') this.setPaused(false);
  }

  setSpeed(speed: SimSpeed): void {
    if (speed === 0) {
      if (this.screen === 'playing' || this.screen === 'paused') {
        this.setPaused(true);
      } else {
        this.speed = 0;
        this.emitHud(true);
      }
      return;
    }

    this.speed = speed;
    this.lastNonZeroSpeed = speed;
    if (this.screen === 'paused') {
      this.screen = 'playing';
    }
    this.emitHud(true);
  }

  cycleSpeed(): void {
    const idx = SPEED_NOTCHES.indexOf(this.speed);
    const next = SPEED_NOTCHES[(idx + 1) % SPEED_NOTCHES.length];
    this.setSpeed(next);
  }

  private isEffectiveMultiPlace(): boolean {
    return this.multiPlaceEnabled || this.shiftMultiPlaceActive;
  }

  setMultiPlaceEnabled(enabled: boolean): void {
    if (this.multiPlaceEnabled === enabled) return;
    this.multiPlaceEnabled = enabled;
    if (this.pendingPlacement) {
      this.revalidatePendingPlacement(true);
      this.render();
    }
  }

  toggleMultiPlace(): void {
    this.setMultiPlaceEnabled(!this.multiPlaceEnabled);
  }

  /**
   * PC QoL: Holding Shift activates temporary xMULTI stamp mode while placing turrets.
   * Releasing Shift after stamping >= 1 turret immediately finishes the multi-place chain.
   */
  setShiftMultiPlaceActive(held: boolean): void {
    const next = Boolean(held);
    if (this.shiftMultiPlaceActive === next) return;
    this.shiftMultiPlaceActive = next;
    if (!next) {
      const stampedDuringShift = this.shiftStampedCount > 0;
      this.shiftStampedCount = 0;
      if (stampedDuringShift && !this.multiPlaceEnabled && this.pendingPlacement) {
        this.cancelPendingPlacement();
        this.render();
        return;
      }
    }
    if (this.pendingPlacement) {
      this.revalidatePendingPlacement(true);
      this.render();
    }
  }

  private clearCloneHoldTimer(): void {
    if (this.cloneHoldTimerId !== null) {
      window.clearTimeout(this.cloneHoldTimerId);
      this.cloneHoldTimerId = null;
    }
    this.cloneHoldPointerId = null;
    this.cloneCandidateTowerId = null;
    this.cloneCandidateShiftHeld = false;
  }

  /**
   * Clears stuck pointers, pinch gestures, Shift multi-place flags, clone holds, and any active
   * mid-drag placement ghost when the window loses focus, tab hides, or pointer cancels.
   */
  resetTransientPointerAndDragState(): void {
    this.clearCloneHoldTimer();
    this.cloneDragActive = false;
    this.activePointers.clear();
    this.gestureDragged = false;
    this.pinchGestureActive = false;
    this.shiftMultiPlaceActive = false;
    this.shiftStampedCount = 0;
    if (this.canvas) {
      this.canvas.style.cursor = 'grab';
    }
    if (this.pendingPlacement?.phase === 'dragging') {
      this.cancelPendingPlacement();
    } else if (this.pendingPlacement) {
      this.revalidatePendingPlacement(false);
    }
    if (this.isInteractiveMatch()) {
      this.render();
    }
  }

  /**
   * Instant Cancel / Deselect (Right-Click or Escape):
   * Cancels active placement, exits Shift / UI multi-place, cancels Mortar/Spotlight retargeting,
   * clears transient drag pointers, or deselects the currently inspected turret cleanly.
   * Returns true if an active state was cleared.
   */
  cancelOrDeselectActiveAction(): boolean {
    this.clearCloneHoldTimer();
    this.cloneDragActive = false;
    this.activePointers.clear();
    this.gestureDragged = false;
    this.pinchGestureActive = false;
    if (this.canvas) {
      this.canvas.style.cursor = 'grab';
    }
    if (
      this.pendingPlacement !== null ||
      this.multiPlaceEnabled ||
      this.shiftMultiPlaceActive
    ) {
      this.multiPlaceEnabled = false;
      this.shiftMultiPlaceActive = false;
      this.shiftStampedCount = 0;
      this.cancelPendingPlacement();
      if (this.isInteractiveMatch()) {
        this.render();
      }
      return true;
    }
    if (this.retargetingMortar) {
      this.cancelMortarRetarget();
      this.render();
      return true;
    }
    if (this.reaimingSpotlight) {
      this.cancelSpotlightReaim();
      this.render();
      return true;
    }
    if (this.inspectedTowerId !== null) {
      this.clearInspection();
      this.render();
      return true;
    }
    return false;
  }

  toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    this.settings = { ...this.settings, muted };
    const nextSave: SaveData = {
      ...this.saveSnapshot,
      settings: this.settings,
    };
    this.saveSnapshot = nextSave;
    this.callbacks.onSaveUpdated?.(nextSave);
    this.emitHud(true);
    return muted;
  }

  resetCameraView(): void {
    this.camera.resetToFit();
    this.emitHud(true);
  }

  getCameraDebugState(): {
    x: number;
    y: number;
    zoom: number;
    relZoom: number;
    minZoom: number;
    maxZoom: number;
  } {
    return {
      x: this.camera.x,
      y: this.camera.y,
      zoom: this.camera.zoom,
      relZoom: this.camera.getRelativeZoom(),
      minZoom: this.camera.minZoom,
      maxZoom: this.camera.maxZoom,
    };
  }

  getDebugSnapshot(): {
    screen: ScreenState;
    paused: boolean;
    mode: GameMode;
    speed: SimSpeed;
    cash: number;
    baseHp: number;
    maxBaseHp: number;
    wave: number;
    totalWaves: number;
    spawningComplete: boolean;
    elapsedSeconds: number;
    activeEnemies: number;
    activePoolEnemies: number;
    totalKills: number;
    biomassEarned: number;
    biomassBank: number;
    endlessStarEarned: boolean;
    sampleEnemy: { x: number; y: number } | null;
    towerCount: number;
    towers: {
      id: number;
      towerId: string;
      x: number;
      y: number;
      trackRanks: TowerTrackRanks;
      priority: TargetPriority;
      mortarTargetX: number | null;
      mortarTargetY: number | null;
      railgunAimAngle: number | null;
    }[];
    barricadeSlots: { id: string; x: number; y: number }[];
    pending: PendingPlacementInfo | null;
    inspectedId: number | null;
    inspectedTotalInvested: number | null;
    inspectedSellRefund: number | null;
    retargetingMortar: boolean;
    rafActive: boolean;
    audioEnabled: boolean;
    audioContextCreated: boolean;
    muted: boolean;
    masterVolume: number;
    gameplayVolume: number;
    uiVolume: number;
    musicVolume: number;
    hapticsEnabled: boolean;
    screenShake: boolean;
    floatingLabels: boolean;
    theme: ThemeId;
    fpsCap: FpsCap;
    shakeTrauma: number;
    activeFloatingTexts: number;
    hordePathing: {
      maxDangerHeat: number;
      maxTrailHeat: number;
      activeEdgeCount: number;
      activeEdgeIds: string[];
      edgeDangerHeat: Record<string, number>;
    };
  } {
    let sampleEnemy: { x: number; y: number } | null = null;
    for (let k = 0; k < this.enemies.activeCount; k++) {
      const idx = this.enemies.activeList[k];
      if (this.enemies.koTimer[idx] <= 0) {
        sampleEnemy = {
          x: Math.round(this.enemies.x[idx] * 100) / 100,
          y: Math.round(this.enemies.y[idx] * 100) / 100,
        };
        break;
      }
    }
    const pendingDef = this.pendingPlacement
      ? TOWER_BY_ID[this.pendingPlacement.towerId]
      : null;
    return {
      screen: this.screen,
      paused: this.screen === 'paused' || this.speed === 0,
      mode: this.mode,
      speed: this.speed,
      cash: Math.round(this.cash),
      baseHp: Math.round(this.baseHp),
      maxBaseHp: Math.round(this.maxBaseHp),
      wave: this.currentWaveIdx,
      totalWaves: this.level.waves.length,
      spawningComplete: this.spawningComplete,
      elapsedSeconds: Math.round(this.elapsedSeconds * 1000) / 1000,
      activeEnemies: this.enemies.aliveCount,
      activePoolEnemies: this.enemies.activeCount,
      totalKills: this.totalKills,
      biomassEarned: Math.round(this.biomassEarned),
      biomassBank: this.saveSnapshot.biomassBank,
      endlessStarEarned: this.endlessStarEarnedThisRun,
      sampleEnemy,
      towerCount: this.placedTowers.length,
      towers: this.placedTowers.map((t) => ({
        id: t.instanceId,
        towerId: t.towerId,
        x: Math.round(t.x * 10) / 10,
        y: Math.round(t.y * 10) / 10,
        trackRanks: normalizeTrackRanks(t.trackRanks),
        priority: t.targetPriority,
        mortarTargetX: t.mortarTargetX !== null ? Math.round(t.mortarTargetX * 10) / 10 : null,
        mortarTargetY: t.mortarTargetY !== null ? Math.round(t.mortarTargetY * 10) / 10 : null,
        railgunAimAngle:
          t.railgunAimAngle !== null ? Math.round(t.railgunAimAngle * 1000) / 1000 : null,
      })),
      barricadeSlots: this.barricadeSlots.map((s) => ({
        id: s.id,
        x: s.x,
        y: s.y,
      })),
      pending: this.pendingPlacement
        ? {
            towerId: this.pendingPlacement.towerId,
            phase: this.pendingPlacement.phase,
            worldX: Math.round(this.pendingPlacement.worldX * 10) / 10,
            worldY: Math.round(this.pendingPlacement.worldY * 10) / 10,
            aimAngle: this.pendingPlacement.aimAngle,
            targetX:
              this.pendingPlacement.targetX !== null
                ? Math.round(this.pendingPlacement.targetX * 10) / 10
                : null,
            targetY:
              this.pendingPlacement.targetY !== null
                ? Math.round(this.pendingPlacement.targetY * 10) / 10
                : null,
            minRange: pendingDef?.minRange ?? null,
            valid: this.pendingPlacement.valid,
            affordable: this.pendingPlacement.affordable,
            cost: this.pendingPlacement.cost,
            invalidReason: this.pendingPlacement.invalidReason,
            snappedBarricadeSlotId: this.pendingPlacement.snappedBarricadeSlotId,
            multiPlace: this.isEffectiveMultiPlace(),
            shiftMultiPlace: this.shiftMultiPlaceActive,
          }
        : null,
      inspectedId: this.inspectedTowerId,
      inspectedTotalInvested:
        this.inspectedTowerId !== null
          ? (this.findTowerByInstanceId(this.inspectedTowerId)?.totalInvested ?? null)
          : null,
      inspectedSellRefund:
        this.inspectedTowerId !== null
          ? (() => {
              const inspected = this.findTowerByInstanceId(this.inspectedTowerId);
              return inspected
                ? computeSellRefund(
                    inspected.totalInvested,
                    this.hasPurchasedUpgradesForSell(inspected)
                  )
                : null;
            })()
          : null,
      retargetingMortar: this.retargetingMortar,
      rafActive: this.rafId !== 0,
      audioEnabled: this.audio.isEnabled(),
      audioContextCreated: this.audio.hasContext(),
      muted: this.audio.isMuted(),
      masterVolume: this.settings.masterVolume,
      gameplayVolume: this.settings.gameplayVolume,
      uiVolume: this.settings.uiVolume,
      musicVolume: this.settings.musicVolume,
      hapticsEnabled: this.settings.hapticsEnabled,
      screenShake: this.settings.screenShake,
      floatingLabels: this.settings.floatingLabels,
      theme: this.settings.theme,
      fpsCap: this.settings.fpsCap,
      shakeTrauma: Math.round(this.shakeTrauma * 1000) / 1000,
      activeFloatingTexts: this.floatingTexts.countActive(),
      hordePathing: this.buildHordePathingDebugStats(),
    };
  }

  private buildHordePathingDebugStats(): {
    maxDangerHeat: number;
    maxTrailHeat: number;
    activeEdgeCount: number;
    activeEdgeIds: string[];
    edgeDangerHeat: Record<string, number>;
  } {
    let maxDangerHeat = 0;
    let maxTrailHeat = 0;
    const edgeDangerHeat: Record<string, number> = {};
    for (let i = 0; i < this.heatField.edgeCount; i++) {
      const d = this.heatField.dangerHeat[i];
      const t = this.heatField.trailHeat[i];
      if (d > maxDangerHeat) maxDangerHeat = d;
      if (t > maxTrailHeat) maxTrailHeat = t;
      if (d >= 0.01) {
        edgeDangerHeat[this.graph.edges[i].id] = Math.round(d * 1000) / 1000;
      }
    }
    const occupied = new Set<string>();
    for (let k = 0; k < this.enemies.activeCount; k++) {
      const idx = this.enemies.activeList[k];
      if (this.enemies.koTimer[idx] > 0) continue;
      const e = this.graph.edges[this.enemies.edgeIdx[idx]];
      if (e) occupied.add(e.id);
    }
    const activeEdgeIds = Array.from(occupied);
    return {
      maxDangerHeat: Math.round(maxDangerHeat * 1000) / 1000,
      maxTrailHeat: Math.round(maxTrailHeat * 1000) / 1000,
      activeEdgeCount: activeEdgeIds.length,
      activeEdgeIds,
      edgeDangerHeat,
    };
  }

  worldToClient(wx: number, wy: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const local = this.camera.worldToScreen(wx, wy);
    return {
      x: rect.left + local.x,
      y: rect.top + local.y,
    };
  }

  callNextWaveEarly(): void {
    if (!this.isInteractiveMatch() || this.isBarricadeSetupPhase) return;
    if (this.callWaveCooldown > 0) return;
    if (this.level.isTutorial) {
      if (
        !this.isPrepPhase &&
        (!this.waitingBetweenWaves ||
          this.enemies.aliveCount > 0 ||
          this.activeStreams.length > 0)
      ) {
        return;
      }
      if (
        this.tutorialStrictStepId !== null &&
        this.tutorialStrictStepId !== 'r1_start_wave' &&
        this.tutorialStrictStepId !== 'r2_start_wave' &&
        this.tutorialStrictStepId !== 'r3_start_wave' &&
        this.tutorialStrictStepId !== 'r4_start_wave' &&
        this.tutorialStrictStepId !== 'r5_start_final'
      ) {
        return;
      }
    }
    this.audio.unlockFromGesture();
    const waveDef = getWaveDefForRun(this.level, this.currentWaveIdx, this.mode);
    if (!waveDef) return;
    if (this.screen === 'paused') {
      this.setPaused(false);
    }
    if (this.level.isTutorial) {
      const enforced = resolveEnforcedTutorialSpeed(
        true,
        this.tutorialStrictStepId,
        this.speed,
        this.screen === 'playing'
      );
      if (enforced === 1) {
        this.speed = 1;
        this.lastNonZeroSpeed = 1;
      }
    }
    const calledEarlyWhileActive =
      !this.isPrepPhase &&
      !this.waitingBetweenWaves &&
      (this.enemies.aliveCount > 0 || this.activeStreams.length > 0);
    const { bonus } = this.computeLiveEarlyCallBonus();
    this.isPrepPhase = false;
    this.waitingBetweenWaves = false;
    this.nextWaveCountdown = 0;
    if (bonus > 0) {
      this.cash += bonus;
      const baseIdx = this.graph.baseNodeIndices[0] ?? 0;
      const baseNode = this.graph.nodes[baseIdx];
      if (baseNode && this.settings.floatingLabels) {
        this.floatingTexts.spawn(
          baseNode.x,
          Math.max(42, baseNode.y - 36),
          `+$${bonus}`,
          1,
          1.2,
          -30
        );
      }
    }
    this.launchWave(this.currentWaveIdx, calledEarlyWhileActive && bonus > 0);
    this.callWaveCooldown = NEXT_WAVE_COOLDOWN_SECONDS;
    this.audio.playWaveStart();
    if (bonus > 0) {
      this.callbacks.onToast(
        `Wave ${waveDef.waveNumber} deployed (+$${bonus} early bonus)`,
        'info'
      );
    }
    this.emitHud(true);
  }

  // -------------------------------------------------------------------------
  // Generated-map Barricade Setup phase (player chooses blockable lanes)
  // -------------------------------------------------------------------------

  /** Toggles a barricade slot on the given lane edge during Barricade Setup. */
  toggleBarricadeSetupEdge(edgeId: string): boolean {
    if (!this.isBarricadeSetupPhase) return false;
    const edge = this.graph.edges.find((e) => e.id === edgeId);
    if (!edge) return false;
    const existingIdx = this.barricadeSetupEdgeIds.indexOf(edgeId);
    if (existingIdx >= 0) {
      this.barricadeSetupEdgeIds.splice(existingIdx, 1);
      this.syncBarricadeSlotsFromSetup();
      this.audio.playMenuToggle(false);
      getSharedHaptics().uiTap();
      this.emitHud(true);
      return true;
    }
    if (this.barricadeSetupEdgeIds.length >= this.barricadeSetupAllowance) {
      this.rejectBarricadeSetupEdge(
        edgeId,
        `All ${this.barricadeSetupAllowance} blueprints used — tap a blueprint to remove`
      );
      return false;
    }
    // Ghost Trap Blueprints never block enemy paths during setup, so allow free layout experimentation.
    this.barricadeSetupEdgeIds.push(edgeId);
    this.syncBarricadeSlotsFromSetup();
    this.audio.playMenuToggle(true);
    getSharedHaptics().uiTap();
    this.emitHud(true);
    return true;
  }

  resetBarricadeSetup(): void {
    if (!this.isBarricadeSetupPhase) return;
    this.barricadeSetupEdgeIds = [];
    this.setupRejectedEdgeId = null;
    this.setupRejectedMessage = null;
    this.setupRejectedTimer = 0;
    this.syncBarricadeSlotsFromSetup();
    this.audio.playMenuToggle(false);
    this.emitHud(true);
  }

  confirmBarricadeSetup(): void {
    if (!this.isBarricadeSetupPhase) return;
    this.audio.unlockFromGesture();
    this.isBarricadeSetupPhase = false;
    this.setupRejectedEdgeId = null;
    this.setupRejectedMessage = null;
    this.setupRejectedTimer = 0;
    this.setupHoveredEdgeId = null;
    this.syncBarricadeSlotsFromSetup();
    this.isPrepPhase = true;
    this.audio.playDeployConfirm();
    getSharedHaptics().deploy();
    const n = this.barricadeSetupEdgeIds.length;
    this.callbacks.onToast(
      n > 0
        ? `${n} Trap Blueprint${n === 1 ? '' : 's'} placed — blueprints stay open until activated!`
        : 'No Trap Blueprints placed — build your defense!',
      'success'
    );
    this.emitHud(true);
  }

  private rejectBarricadeSetupEdge(edgeId: string, message: string): void {
    this.setupRejectedEdgeId = edgeId;
    this.setupRejectedMessage = message;
    this.setupRejectedTimer = 1.9;
    this.audio.playMenuToggle(false);
    getSharedHaptics().uiTap();
    this.callbacks.onToast(message, 'error');
    this.emitHud(true);
  }

  private syncBarricadeSlotsFromSetup(): void {
    const slots: BarricadeSlotDef[] = [];
    this.barricadeSetupEdgeIds.forEach((eid, i) => {
      const edge = this.graph.edges.find((e) => e.id === eid);
      if (!edge) return;
      slots.push({
        id: `setup_slot_${i}`,
        x: (edge.ax + edge.bx) / 2,
        y: (edge.ay + edge.by) / 2,
        blocksEdges: [eid],
      } as BarricadeSlotDef);
    });
    this.barricadeSlots = normalizeBarricadeSlots({
      ...this.level,
      barricadeSlots: slots,
    } as LevelDef);
  }

  private findEdgeAtWorld(x: number, y: number): CompiledEdge | null {
    const tol = Math.max(PATH_HALF_WIDTH + 10, 26 / Math.max(0.35, this.camera.zoom));
    let best: CompiledEdge | null = null;
    let bestD = tol * tol;
    for (const edge of this.graph.edges) {
      const d = distSqPointToSegment(x, y, edge.ax, edge.ay, edge.bx, edge.by);
      if (d < bestD) {
        bestD = d;
        best = edge;
      }
    }
    return best;
  }

  private renderBarricadeSetupOverlay(ctx: CanvasRenderingContext2D): void {
    const selectedSet = new Set(this.barricadeSetupEdgeIds);
    const hasRemainingSlots =
      this.barricadeSetupEdgeIds.length < this.barricadeSetupAllowance;
    const pulse = 0.5 + 0.5 * Math.sin(this.visualTime * 5.2);
    const rejectPulse = 0.5 + 0.5 * Math.sin(this.visualTime * 16);
    const { width: mapW, height: mapH } = getLevelDimensions(this.level);

    ctx.save();
    for (const edge of this.graph.edges) {
      const mx = (edge.ax + edge.bx) * 0.5;
      const my = (edge.ay + edge.by) * 0.5;
      const isSelected = selectedSet.has(edge.id);
      const isRejected =
        this.setupRejectedTimer > 0 && this.setupRejectedEdgeId === edge.id;
      const isHovered = this.setupHoveredEdgeId === edge.id;

      if (isRejected) {
        ctx.save();
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.55 + 0.45 * rejectPulse})`;
        ctx.lineWidth = PATH_HALF_WIDTH * 1.45;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(edge.ax, edge.ay);
        ctx.lineTo(edge.bx, edge.by);
        ctx.stroke();

        ctx.strokeStyle = '#fef2f2';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(edge.ax, edge.ay);
        ctx.lineTo(edge.bx, edge.by);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      if (isSelected) {
        // Ghost blueprints do not block paths until activated — only flag amber if sealing this slot alone cuts off a route.
        const wouldSealAll = !validateBarricadePlacement(
          this.graph,
          new Set<string>(),
          [edge.id]
        ).valid;
        ctx.save();
        ctx.strokeStyle = wouldSealAll
          ? 'rgba(245, 158, 11, 0.28)'
          : 'rgba(16, 185, 129, 0.24)';
        ctx.lineWidth = PATH_HALF_WIDTH * 1.45;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(edge.ax, edge.ay);
        ctx.lineTo(edge.bx, edge.by);
        ctx.stroke();

        ctx.strokeStyle = wouldSealAll ? '#f59e0b' : '#10b981';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(edge.ax, edge.ay);
        ctx.lineTo(edge.bx, edge.by);
        ctx.stroke();
        ctx.setLineDash([]);

        // Ghost Trap Blueprint badge at midpoint
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = wouldSealAll ? 'rgba(120, 53, 15, 0.85)' : 'rgba(6, 95, 70, 0.85)';
        ctx.strokeStyle = wouldSealAll ? '#fcd34d' : '#34d399';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(mx, my, isHovered ? 16 : 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = wouldSealAll ? '#fef3c7' : '#ecfdf5';
        ctx.font = '900 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('BP', mx, my + 0.5);
        ctx.restore();
        continue;
      }

      if (!hasRemainingSlots) continue;

      const canSealLater = validateBarricadePlacement(
        this.graph,
        new Set<string>(),
        [edge.id]
      ).valid;

      ctx.save();
      ctx.strokeStyle = isHovered
        ? 'rgba(245, 158, 11, 0.92)'
        : canSealLater
          ? `rgba(245, 158, 11, ${0.42 + 0.28 * pulse})`
          : `rgba(148, 163, 184, ${0.38 + 0.24 * pulse})`;
      ctx.lineWidth = isHovered ? 3.5 : 2.5;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(edge.ax, edge.ay);
      ctx.lineTo(edge.bx, edge.by);
      ctx.stroke();
      ctx.setLineDash([]);

      // Plus socket marker at midpoint (theme-adaptive across Light & Dark themes)
      const setupPal = this.getLiveCanvasPalette();
      ctx.fillStyle = isHovered ? 'rgba(120, 53, 15, 0.95)' : setupPal.uiSurface;
      ctx.strokeStyle = isHovered
        ? '#fcd34d'
        : canSealLater
          ? '#f59e0b'
          : setupPal.padStroke;
      ctx.lineWidth = isHovered ? 2.5 : 2;
      ctx.beginPath();
      ctx.arc(mx, my, isHovered ? 15 : 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isHovered
        ? '#fef3c7'
        : canSealLater
          ? this.themePalette.isLight
            ? '#b45309'
            : '#fef3c7'
          : setupPal.uiText;
      ctx.font = '800 15px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', mx, my + 0.5);
      ctx.restore();
    }

    // Draw rejection tooltip pill on top of all edges
    if (
      this.setupRejectedTimer > 0 &&
      this.setupRejectedEdgeId &&
      this.setupRejectedMessage
    ) {
      const rejEdge = this.graph.edges.find(
        (e) => e.id === this.setupRejectedEdgeId
      );
      if (rejEdge) {
        const mx = (rejEdge.ax + rejEdge.bx) * 0.5;
        const my = (rejEdge.ay + rejEdge.by) * 0.5;
        ctx.save();
        ctx.font = '700 13px system-ui, -apple-system, sans-serif';
        const textW = ctx.measureText(this.setupRejectedMessage).width;
        const padX = 12;
        const boxW = textW + padX * 2;
        const boxH = 30;
        const bx = Math.max(12, Math.min(mapW - boxW - 12, mx - boxW * 0.5));
        const by =
          my - boxH - 22 >= 12
            ? my - boxH - 22
            : Math.min(mapH - boxH - 12, my + 22);

        ctx.fillStyle = 'rgba(127, 29, 29, 0.95)';
        ctx.strokeStyle = `rgba(252, 165, 165, ${0.7 + 0.3 * rejectPulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx, by, boxW, boxH, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fef2f2';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.setupRejectedMessage, bx + boxW * 0.5, by + boxH * 0.5 + 0.5);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  triggerStressSwarm(count = 500): void {
    if (!this.isInteractiveMatch() || this.isBarricadeSetupPhase) return;
    if (this.screen === 'paused') {
      this.setPaused(false);
    }
    if (this.isPrepPhase) {
      this.isPrepPhase = false;
    }
    const refWaveIdx = Math.max(0, this.currentWaveIdx - 1);
    const bal = computeWaveBalance(this.level, refWaveIdx, this.mode);
    this.spawningComplete = false;
    this.activeStreams.push({
      enemyType: 'shambler',
      remaining: count,
      spawnInterval: 0.008,
      timer: 0,
      spawnNodeIndices: [...this.graph.spawnNodeIndices],
      spawnCursor: 0,
      squadOffset: 0,
      hpMult: bal.hpMult,
      speedMult: bal.speedMult,
      killRewardMult: bal.killRewardMult,
      armorBonus: bal.armorBonus,
      isStressTest: true,
    });
    this.audio.playWaveStart();
    this.callbacks.onToast(`Stress Surge: +${count} Shamblers incoming!`, 'info');
    this.emitHud(true);
  }

  // -------------------------------------------------------------------------
  // Bloons-Style Drop & Lock Placement API
  // -------------------------------------------------------------------------

  private isTowerUnlockedInCurrentMatch(towerId: string): boolean {
    if (this.saveSnapshot.unlockedTowers.includes(towerId)) return true;
    return (
      Boolean(this.level.isTutorial) &&
      (BOOTCAMP_LOANED_TOWERS as readonly string[]).includes(towerId)
    );
  }

  /**
   * Updates Bootcamp canvas highlights and strict-rails active step ID.
   */
  setTutorialHighlightState(
    padId: string | null,
    turretMode: 'none' | 'first_combat' | 'upgraded_source',
    showCloneArrow: boolean,
    strictStepId: BootcampStepId | null = null
  ): void {
    const changed =
      this.tutorialActivePadId !== padId ||
      this.tutorialHighlightTurretMode !== turretMode ||
      this.tutorialShowCloneArrow !== showCloneArrow ||
      this.tutorialStrictStepId !== strictStepId;
    this.tutorialActivePadId = padId;
    this.tutorialHighlightTurretMode = turretMode;
    this.tutorialShowCloneArrow = showCloneArrow;
    this.tutorialStrictStepId = strictStepId;
    const enforced = resolveEnforcedTutorialSpeed(
      Boolean(this.level.isTutorial),
      strictStepId,
      this.speed,
      this.screen === 'playing'
    );
    let speedCorrected = false;
    if (enforced === 1) {
      this.speed = 1;
      this.lastNonZeroSpeed = 1;
      speedCorrected = true;
    }
    if (speedCorrected && this.isInteractiveMatch()) {
      this.emitHud(true);
    }
    if (changed && this.isInteractiveMatch()) {
      this.render();
    }
  }

  private findTutorialTargetTower(
    mode: 'first_combat' | 'upgraded_source'
  ): PlacedTower | null {
    const combatTowers = this.placedTowers.filter(
      (t) => t.barricadeSlotId === null
    );
    if (combatTowers.length === 0) return null;
    if (mode === 'upgraded_source') {
      const upgraded = combatTowers.find((t) => {
        const r = normalizeTrackRanks(t.trackRanks);
        return (
          r.damage > 1 || r.fireRate > 1 || r.coreStat > 1 || r.uniquePerk > 0
        );
      });
      return upgraded ?? combatTowers[0];
    }
    return combatTowers[0];
  }

  private getTutorialRequiredBuildTarget(): {
    towerId: string;
    pad: (typeof BOOTCAMP_PADS)[number];
  } | null {
    if (!this.level.isTutorial || !this.tutorialStrictStepId) return null;
    const step = this.tutorialStrictStepId;
    if (
      step === 'r1_select_vulcan' ||
      step === 'r1_place_vulcan' ||
      step === 'r1_confirm_vulcan'
    ) {
      const pad = BOOTCAMP_PADS.find((p) => p.id === 'pad_1');
      return pad ? { towerId: 'vulcan', pad } : null;
    }
    if (
      step === 'r4_select_cryo' ||
      step === 'r4_place_cryo' ||
      step === 'r4_confirm_cryo'
    ) {
      const pad = BOOTCAMP_PADS.find((p) => p.id === 'pad_3');
      return pad ? { towerId: 'cryo', pad } : null;
    }
    return null;
  }

  /**
   * Projects a Bootcamp canvas spotlight region (tile pad, turret, clone corridor, or playfield)
   * into exact viewport client coordinates for the dimmed 4-pane spotlight cutout.
   */
  getTutorialSpotlightScreenRect(
    spec: BootcampCanvasSpotlight
  ): { top: number; left: number; width: number; height: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    if (spec.kind === 'playfield') {
      return {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      };
    }

    const rWorld = spec.radiusWorld ?? 44;
    const rPx = Math.max(32, rWorld * this.camera.zoom);

    const clampBox = (
      minX: number,
      minY: number,
      maxX: number,
      maxY: number
    ) => {
      const left = Math.max(rect.left + 2, minX);
      const top = Math.max(rect.top + 2, minY);
      const right = Math.min(rect.right - 2, maxX);
      const bottom = Math.min(rect.bottom - 2, maxY);
      if (right <= left || bottom <= top) return null;
      return {
        top,
        left,
        width: right - left,
        height: bottom - top,
      };
    };

    if (spec.kind === 'pad') {
      const pad = BOOTCAMP_PADS.find((p) => p.id === spec.padId);
      if (!pad) return null;
      const pt = this.worldToClient(pad.x, pad.y);
      return clampBox(pt.x - rPx, pt.y - rPx - 8, pt.x + rPx, pt.y + rPx);
    }

    if (spec.kind === 'turret') {
      const tower = this.findTutorialTargetTower(
        spec.turretMode ?? 'first_combat'
      );
      if (!tower) return null;
      const pt = this.worldToClient(tower.x, tower.y);
      return clampBox(pt.x - rPx, pt.y - rPx, pt.x + rPx, pt.y + rPx);
    }

    if (spec.kind === 'clone_pair') {
      const src =
        this.findTutorialTargetTower(spec.turretMode ?? 'upgraded_source') ??
        BOOTCAMP_PADS.find((p) => p.id === (spec.padId ?? 'pad_1'));
      const dst = BOOTCAMP_PADS.find(
        (p) => p.id === (spec.secondPadId ?? 'pad_2')
      );
      if (!src || !dst) return null;
      const a = this.worldToClient(src.x, src.y);
      const b = this.worldToClient(dst.x, dst.y);
      return clampBox(
        Math.min(a.x, b.x) - rPx,
        Math.min(a.y, b.y) - rPx - 14,
        Math.max(a.x, b.x) + rPx,
        Math.max(a.y, b.y) + rPx
      );
    }

    return null;
  }

  private ensureBootcampSupplyStipend(clearedWave: number): void {
    const combatTowers = this.placedTowers.filter((t) => t.barricadeSlotId === null);
    let minNeeded = 0;

    if (combatTowers.length === 0) {
      minNeeded = 150;
    } else if (clearedWave === 1) {
      minNeeded = 75;
    } else if (clearedWave === 2) {
      const upgraded = combatTowers.find((t) => {
        const r = normalizeTrackRanks(t.trackRanks);
        return r.damage > 1 || r.fireRate > 1 || r.coreStat > 1 || r.uniquePerk > 0;
      });
      const src = upgraded ?? combatTowers[0];
      const def = TOWER_BY_ID[src.towerId];
      const cloneCost = def
        ? computeTowerCloneCost(
            def,
            normalizeTrackRanks(src.trackRanks),
            this.getEffectiveBuildCost(def.id)
          )
        : 125;
      minNeeded = Math.max(125, cloneCost);
    } else if (clearedWave === 3) {
      minNeeded = Math.max(95, this.getEffectiveBuildCost('cryo'));
    }

    if (minNeeded > 0 && this.cash < minNeeded) {
      this.cash = minNeeded;
      this.callbacks.onToast(
        'Bootcamp Supply Drop — Training funds replenished!',
        'info'
      );
    }
  }

  private computeTutorialRuntimeSummary(): TutorialRuntimeSummary {
    let placedCombatCount = 0;
    let hasVulcan = false;
    let hasCryo = false;
    let upgradedTurretCount = 0;

    for (const t of this.placedTowers) {
      if (t.barricadeSlotId !== null) continue;
      placedCombatCount++;
      if (t.towerId === 'vulcan') hasVulcan = true;
      if (t.towerId === 'cryo') hasCryo = true;
      const r = normalizeTrackRanks(t.trackRanks);
      if (r.damage > 1 || r.fireRate > 1 || r.coreStat > 1 || r.uniquePerk > 0) {
        upgradedTurretCount++;
      }
    }

    return {
      placedCombatCount,
      hasVulcan,
      hasUpgradedTurret: upgradedTurretCount > 0,
      upgradedTurretCount,
      clonesPlacedCount: this.tutorialClonesPlaced,
      hasCryo,
    };
  }

  private renderTutorialCanvasHighlights(ctx: CanvasRenderingContext2D): void {
    if (!this.level.isTutorial || !this.isInteractiveMatch()) return;

    const pal = this.themePalette.canvas;
    const pulse = 0.5 + 0.5 * Math.sin(this.visualTime * 5.2);

    const findTargetTower = (mode: 'first_combat' | 'upgraded_source') => {
      const combatTowers = this.placedTowers.filter((t) => t.barricadeSlotId === null);
      if (combatTowers.length === 0) return null;
      if (mode === 'upgraded_source') {
        const upgraded = combatTowers.find((t) => {
          const r = normalizeTrackRanks(t.trackRanks);
          return r.damage > 1 || r.fireRate > 1 || r.coreStat > 1 || r.uniquePerk > 0;
        });
        return upgraded ?? combatTowers[0];
      }
      return combatTowers[0];
    };

    ctx.save();

    // 1. Highlighted placement pad (TILE #1 / #2 / #3)
    if (this.tutorialActivePadId) {
      const pad = BOOTCAMP_PADS.find((p) => p.id === this.tutorialActivePadId);
      if (pad) {
        const occupied = this.placedTowers.some(
          (t) => Math.hypot(t.x - pad.x, t.y - pad.y) < 34
        );
        if (!occupied) {
          const ringR = 25 + pulse * 4;
          ctx.fillStyle = pal.rangeFill;
          ctx.beginPath();
          ctx.arc(pad.x, pad.y, 24, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = pal.rangeStroke;
          ctx.lineWidth = 2.5;
          ctx.setLineDash([7, 5]);
          ctx.lineDashOffset = -this.visualTime * 24;
          ctx.beginPath();
          ctx.arc(pad.x, pad.y, ringR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Corner target ticks
          const d = 22;
          const tk = 6;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(pad.x - d, pad.y - d + tk);
          ctx.lineTo(pad.x - d, pad.y - d);
          ctx.lineTo(pad.x - d + tk, pad.y - d);
          ctx.moveTo(pad.x + d - tk, pad.y - d);
          ctx.lineTo(pad.x + d, pad.y - d);
          ctx.lineTo(pad.x + d, pad.y - d + tk);
          ctx.moveTo(pad.x - d, pad.y + d - tk);
          ctx.lineTo(pad.x - d, pad.y + d);
          ctx.lineTo(pad.x - d + tk, pad.y + d);
          ctx.moveTo(pad.x + d - tk, pad.y + d);
          ctx.lineTo(pad.x + d, pad.y + d);
          ctx.lineTo(pad.x + d, pad.y + d - tk);
          ctx.stroke();

          // Crisp pill label above pad
          const label = pad.shortLabel;
          ctx.font = '800 10px ui-monospace, SFMono-Regular, Menlo, monospace';
          const textW = ctx.measureText(label).width;
          const pillW = textW + 12;
          const pillH = 18;
          const px = pad.x - pillW * 0.5;
          const py = pad.y - 45;
          ctx.fillStyle = pal.tallObsBadgeBg;
          ctx.strokeStyle = pal.rangeStroke;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(px, py, pillW, pillH, 5);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = pal.tallObsBadgeText;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, pad.x, py + pillH * 0.5 + 0.5);
        }
      }
    }

    // 2. Highlighted target turret ring
    if (this.tutorialHighlightTurretMode !== 'none') {
      const target = findTargetTower(this.tutorialHighlightTurretMode);
      if (target) {
        ctx.strokeStyle = pal.rangeStroke;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(target.x, target.y, 26 + pulse * 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 3. Animated clone drag arrow from upgraded turret to TILE #2
    if (this.tutorialShowCloneArrow) {
      const src = findTargetTower('upgraded_source');
      const pad2 = BOOTCAMP_PADS.find((p) => p.id === 'pad_2');
      if (src && pad2) {
        const pad2Occupied = this.placedTowers.some(
          (t) => Math.hypot(t.x - pad2.x, t.y - pad2.y) < 34
        );
        if (!pad2Occupied) {
          const dx = pad2.x - src.x;
          const dy = pad2.y - src.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 60) {
            const ux = dx / dist;
            const uy = dy / dist;
            const sx = src.x + ux * 30;
            const sy = src.y + uy * 30;
            const ex = pad2.x - ux * 30;
            const ey = pad2.y - uy * 30;

            ctx.strokeStyle = pal.rangeStroke;
            ctx.lineWidth = 2.5;
            ctx.setLineDash([8, 6]);
            ctx.lineDashOffset = -this.visualTime * 36;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            ctx.setLineDash([]);

            const angle = Math.atan2(ey - sy, ex - sx);
            const headLen = 10;
            ctx.fillStyle = pal.rangeStroke;
            ctx.beginPath();
            ctx.moveTo(ex, ey);
            ctx.lineTo(
              ex - headLen * Math.cos(angle - Math.PI / 6),
              ey - headLen * Math.sin(angle - Math.PI / 6)
            );
            ctx.lineTo(
              ex - headLen * Math.cos(angle + Math.PI / 6),
              ey - headLen * Math.sin(angle + Math.PI / 6)
            );
            ctx.closePath();
            ctx.fill();
          }
        }
      }
    }

    ctx.restore();
  }

  /**
   * Begins dragging a tower directly out of the Tower Tray onto the canvas.
   */
  beginTrayDrag(towerId: string, clientX: number, clientY: number): void {
    if (!this.isInteractiveMatch() || this.isBarricadeSetupPhase) return;
    if (this.level.isTutorial && this.tutorialStrictStepId !== null) {
      const req = this.getTutorialRequiredBuildTarget();
      if (!req || req.towerId !== towerId) return;
    }
    const def = TOWER_BY_ID[towerId];
    if (!def || !this.isTowerUnlockedInCurrentMatch(towerId)) return;

    this.clearInspection();
    this.lastBlockedToastSlotId = null;
    const world = this.clientToWorld(clientX, clientY);
    this.pendingPlacement = {
      towerId,
      phase: 'dragging',
      worldX: world.x,
      worldY: world.y,
      cursorX: world.x,
      cursorY: world.y,
      aimAngle: 0,
      targetX: null,
      targetY: null,
      snappedBarricadeSlotId: null,
      snappedPlatformBarricadeId: null,
      valid: false,
      affordable: false,
      cost: this.getEffectiveBuildCost(towerId),
      invalidReason: null,
      lastEmittedKey: '',
    };
    this.revalidatePendingPlacement(true);
  }

  /**
   * Updates live ghost position during initial tray drag (1:1 under pointer).
   */
  updateTrayDrag(clientX: number, clientY: number): void {
    const p = this.pendingPlacement;
    if (!p || p.phase !== 'dragging') return;
    const world = this.clientToWorld(clientX, clientY);
    p.cursorX = world.x;
    p.cursorY = world.y;
    p.worldX = world.x;
    p.worldY = world.y;
    this.revalidatePendingPlacement(false);
  }

  /**
   * Configures desktop hover-preview + single-click placement/retargeting and PC-only Undo.
   * Always kept false on mobile/touchscreens so Drop & Lock stays intact and Undo is hidden.
   */
  setPcSingleClickEnabled(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.pcSingleClickEnabled !== next) {
      this.pcSingleClickEnabled = next;
      if (!next && this.undoStack.length > 0) {
        this.undoStack = [];
        this.emitHud(true);
      }
    }
  }

  private recordUndoAction(entry: UndoActionEntry): void {
    if (!this.pcSingleClickEnabled) return;
    this.undoStack = pushUndoAction(this.undoStack, entry);
  }

  private getTopUndoLabel(): string | null {
    if (!this.pcSingleClickEnabled || this.undoStack.length === 0) return null;
    const top = this.undoStack[this.undoStack.length - 1];
    switch (top.kind) {
      case 'place_tower':
        return top.isClone
          ? `Undo Clone ${top.towerName} (+$${top.cost})`
          : `Undo Place ${top.towerName} (+$${top.cost})`;
      case 'place_barricade':
        return `Undo Trap Blueprint (+$${top.cost})`;
      case 'upgrade_track':
        return `Undo ${top.towerName} Upgrade (+$${top.cost})`;
      case 'specialize_barricade':
        return `Undo ${top.towerName} Branch (+$${top.cost})`;
      case 'upgrade_barricade':
        return `Undo ${top.towerName} Upgrade (+$${top.cost})`;
      case 'buy_barricade_lure':
        return `Undo ${top.towerName} Lure (+$${top.cost})`;
    }
  }

  /**
   * PC-only Undo: reverts the most recent reversible action (max 2 deep) with a
   * 100% full cash refund. Safely skips/pops stale entries if a turret was sold
   * or removed without crashing or duplicating money.
   */
  undoLastAction(): boolean {
    if (!this.pcSingleClickEnabled || !this.isInteractiveMatch()) return false;
    if (this.undoStack.length === 0) return false;

    while (this.undoStack.length > 0) {
      const { entry, remaining } = popUndoAction(this.undoStack);
      this.undoStack = remaining;
      if (!entry) break;

      if (entry.kind === 'place_tower') {
        const idx = this.placedTowers.findIndex(
          (t) => t.instanceId === entry.towerInstanceId
        );
        if (idx < 0) continue; // Sold/removed — skip safely
        const st = this.placedTowers[idx];
        if (st.mountedTowerId !== null) {
          this.undoStack.push(entry);
          this.callbacks.onToast('Undo or sell the mounted turret first', 'info');
          this.emitHud(true);
          return false;
        }
        if (st.mountedOnBarricadeId !== null) {
          const parent = this.findTowerByInstanceId(st.mountedOnBarricadeId);
          if (parent && parent.mountedTowerId === st.instanceId) {
            parent.mountedTowerId = null;
          }
        }
        this.placedTowers.splice(idx, 1);
        if (entry.isClone) {
          this.tutorialClonesPlaced = Math.max(0, this.tutorialClonesPlaced - 1);
        }
        this.cash += entry.cost;
        if (this.inspectedTowerId === entry.towerInstanceId) {
          this.clearInspection();
        }
        this.audio.playSell();
        this.haptics.uiTap();
        this.callbacks.onToast(
          `Undid ${entry.isClone ? 'clone of ' : ''}${entry.towerName} (+$${entry.cost} refunded)`,
          'info'
        );
        this.emitHud(true);
        this.render();
        return true;
      }

      if (entry.kind === 'place_barricade') {
        const idx = this.placedTowers.findIndex(
          (t) => t.instanceId === entry.towerInstanceId
        );
        if (idx < 0) continue; // Sold/removed — skip safely
        const st = this.placedTowers[idx];
        if (st.mountedTowerId !== null) {
          this.undoStack.push(entry);
          this.callbacks.onToast('Undo or sell the mounted turret first', 'info');
          this.emitHud(true);
          return false;
        }
        this.placedTowers.splice(idx, 1);
        if (!st.barricadeIsBlueprint) {
          const slot = this.barricadeSlots.find((s) => s.id === entry.slotId);
          if (slot) {
            for (const eid of slot.blocksEdges) {
              this.blockedEdgeIds.delete(eid);
            }
            this.routeTable = computeRouteTable(
              this.graph,
              this.blockedEdgeIds,
              this.heatField
            );
            this.routeHeatRefreshTimer = 0;
            this.rerouteActiveEnemiesAfterMazeChange();
            this.terrainDirty = true;
          }
        }
        this.rebuildEdgeHazards();
        this.cash += entry.cost;
        if (this.inspectedTowerId === entry.towerInstanceId) {
          this.clearInspection();
        }
        this.audio.playSell();
        this.haptics.uiTap();
        this.callbacks.onToast(
          st.barricadeIsBlueprint
            ? `Undid Trap Blueprint (+$${entry.cost} refunded)`
            : `Undid Barricade Wall (+$${entry.cost} refunded)`,
          'info'
        );
        this.emitHud(true);
        this.render();
        return true;
      }

      if (entry.kind === 'upgrade_track') {
        const st = this.findTowerByInstanceId(entry.towerInstanceId);
        if (!st) continue; // Sold/removed — skip safely
        st.trackRanks = normalizeTrackRanks(st.trackRanks);
        if (st.trackRanks[entry.trackId] <= entry.prevRank) continue;
        st.trackRanks[entry.trackId] = entry.prevRank;
        st.totalInvested = Math.max(0, st.totalInvested - entry.cost);
        this.cash += entry.cost;
        this.previewUpgradeTrack = null;
        this.audio.playSell();
        this.haptics.uiTap();
        if (this.inspectedTowerId === st.instanceId) {
          this.emitInspector();
        }
        this.callbacks.onToast(
          `Undid ${entry.towerName} upgrade (+$${entry.cost} refunded)`,
          'info'
        );
        this.emitHud(true);
        this.render();
        return true;
      }

      if (entry.kind === 'specialize_barricade') {
        const st = this.findTowerByInstanceId(entry.towerInstanceId);
        if (!st || st.barricadeBranch !== entry.branch) continue;
        if (st.mountedTowerId !== null) {
          this.undoStack.push(entry);
          this.callbacks.onToast('Undo or sell the mounted turret first', 'info');
          this.emitHud(true);
          return false;
        }
        st.barricadeBranch = null;
        st.barricadeTier = 0;
        st.barricadeLurePurchased = false;
        st.spotlightLockedAngle = null;
        st.totalInvested = Math.max(0, st.totalInvested - entry.cost);
        if (entry.wasBlueprint) {
          st.barricadeIsBlueprint = true;
          if (!entry.openedLane) {
            const slot = this.barricadeSlots.find((s) => s.id === entry.slotId);
            if (slot) {
              for (const eid of slot.blocksEdges) {
                this.blockedEdgeIds.delete(eid);
              }
              this.routeTable = computeRouteTable(
                this.graph,
                this.blockedEdgeIds,
                this.heatField
              );
              this.routeHeatRefreshTimer = 0;
              this.rerouteActiveEnemiesAfterMazeChange();
              this.terrainDirty = true;
            }
          }
        } else if (entry.openedLane) {
          const slot = this.barricadeSlots.find((s) => s.id === entry.slotId);
          if (
            slot &&
            validateBarricadePlacement(
              this.graph,
              this.blockedEdgeIds,
              slot.blocksEdges,
              this.heatField
            ).valid
          ) {
            for (const eid of slot.blocksEdges) {
              this.blockedEdgeIds.add(eid);
            }
            this.routeTable = computeRouteTable(
              this.graph,
              this.blockedEdgeIds,
              this.heatField
            );
            this.routeHeatRefreshTimer = 0;
            this.rerouteActiveEnemiesAfterMazeChange();
            this.terrainDirty = true;
          }
        }
        this.rebuildEdgeHazards();
        this.cash += entry.cost;
        this.audio.playSell();
        this.haptics.uiTap();
        if (this.inspectedTowerId === st.instanceId) {
          this.emitInspector();
        }
        this.callbacks.onToast(
          `Undid ${entry.towerName} branch (+$${entry.cost} refunded)`,
          'info'
        );
        this.emitHud(true);
        this.render();
        return true;
      }

      if (entry.kind === 'upgrade_barricade') {
        const st = this.findTowerByInstanceId(entry.towerInstanceId);
        if (!st || st.barricadeTier <= entry.prevTier) continue;
        st.barricadeTier = entry.prevTier;
        st.totalInvested = Math.max(0, st.totalInvested - entry.cost);
        this.rebuildEdgeHazards();
        this.cash += entry.cost;
        this.audio.playSell();
        this.haptics.uiTap();
        if (this.inspectedTowerId === st.instanceId) {
          this.emitInspector();
        }
        this.callbacks.onToast(
          `Undid ${entry.towerName} upgrade (+$${entry.cost} refunded)`,
          'info'
        );
        this.emitHud(true);
        this.render();
        return true;
      }

      if (entry.kind === 'buy_barricade_lure') {
        const st = this.findTowerByInstanceId(entry.towerInstanceId);
        if (!st || !st.barricadeLurePurchased) continue;
        st.barricadeLurePurchased = false;
        st.totalInvested = Math.max(0, st.totalInvested - entry.cost);
        this.rebuildEdgeHazards();
        this.cash += entry.cost;
        this.audio.playSell();
        this.haptics.uiTap();
        if (this.inspectedTowerId === st.instanceId) {
          this.emitInspector();
        }
        this.callbacks.onToast(
          `Undid ${entry.towerName} lure (+$${entry.cost} refunded)`,
          'info'
        );
        this.emitHud(true);
        this.render();
        return true;
      }
    }

    // All popped entries were stale (sold/removed) — refresh HUD badge cleanly
    this.emitHud(true);
    return false;
  }

  /**
   * Releases initial tray drag: if over the canvas, locks into `PENDING_PLACEMENT`
   * on touchscreens (does NOT buy yet!). On desktop fine-pointer mouse drag,
   * places immediately when valid & affordable (or advances Railgun/Mortar to aiming).
   * If released outside the canvas (back over tray), cancels.
   */
  endTrayDrag(clientX: number, clientY: number, pointerType?: string): void {
    const p = this.pendingPlacement;
    if (!p || p.phase !== 'dragging') return;

    if (!Number.isFinite(clientX) || !Number.isFinite(clientY) || clientX < 0 || clientY < 0) {
      this.cancelPendingPlacement();
      return;
    }

    const rect = this.canvas.getBoundingClientRect();
    const insideCanvas =
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom;

    if (!insideCanvas) {
      this.cancelPendingPlacement();
      return;
    }

    const world = this.clientToWorld(clientX, clientY);
    const def = TOWER_BY_ID[p.towerId];
    const colR = def ? getTowerCollisionHitboxRadius(def.footprintRadius) : 16;
    const { width: mapW, height: mapH } = getLevelDimensions(this.level);

    if (this.level.isTutorial && this.tutorialStrictStepId !== null) {
      const req = this.getTutorialRequiredBuildTarget();
      if (!req || req.towerId !== p.towerId) {
        this.cancelPendingPlacement();
        return;
      }
      const distToPad = Math.hypot(world.x - req.pad.x, world.y - req.pad.y);
      if (pointerType === 'mouse' && this.pcSingleClickEnabled) {
        if (distToPad > 56) {
          this.audio.playError();
          this.callbacks.onToast(
            `Place ${def?.name ?? 'turret'} on ${req.pad.shortLabel}`,
            'info'
          );
          this.cancelPendingPlacement();
          this.render();
          return;
        }
        p.phase = 'locked';
        p.cursorX = req.pad.x;
        p.cursorY = req.pad.y;
        p.worldX = req.pad.x;
        p.worldY = req.pad.y;
        this.revalidatePendingPlacement(true);
        if (p.valid && p.affordable) {
          this.confirmPendingPlacement();
          this.render();
        }
        return;
      }
      // Mobile / Touch: lock ghost directly onto the highlighted target pad ready for Confirm
      p.phase = 'locked';
      p.cursorX = req.pad.x;
      p.cursorY = req.pad.y;
      p.worldX = req.pad.x;
      p.worldY = req.pad.y;
      this.revalidatePendingPlacement(true);
      this.render();
      return;
    }

    p.phase = 'locked';
    p.cursorX = Math.max(colR, Math.min(mapW - colR, world.x));
    p.cursorY = Math.max(colR, Math.min(mapH - colR, world.y));
    p.worldX = p.cursorX;
    p.worldY = p.cursorY;
    this.revalidatePendingPlacement(true);

    if (pointerType === 'mouse' && this.pcSingleClickEnabled && p.valid && p.affordable) {
      this.confirmPendingPlacement();
      this.render();
    }
  }

  /**
   * 1-tap accessibility / quick placement from tray: drops ghost directly into
   * `PENDING_PLACEMENT` at a convenient visible spot (water center for water towers,
   * nearest open slot for barricades, or camera center for land towers).
   */
  startPendingPlacement(towerId: string): void {
    if (!this.isInteractiveMatch()) return;
    if (this.level.isTutorial && this.tutorialStrictStepId !== null) {
      const req = this.getTutorialRequiredBuildTarget();
      if (!req || req.towerId !== towerId) return;
    }
    const def = TOWER_BY_ID[towerId];
    if (!def || !this.isTowerUnlockedInCurrentMatch(towerId)) return;

    this.clearInspection();
    this.lastBlockedToastSlotId = null;
    this.shiftStampedCount = 0;

    const hoverAnchorX = this.lastHoverWorld ? this.lastHoverWorld.x : this.camera.x;
    const hoverAnchorY = this.lastHoverWorld ? this.lastHoverWorld.y : this.camera.y;
    let initX = hoverAnchorX;
    let initY = hoverAnchorY;
    const { width: mapW, height: mapH } = getLevelDimensions(this.level);
    const colR = getTowerCollisionHitboxRadius(def.footprintRadius);

    if (this.level.isTutorial && (!this.lastHoverWorld || !this.pcSingleClickEnabled)) {
      const targetPad =
        BOOTCAMP_PADS.find(
          (pad) => pad.id === this.tutorialActivePadId && pad.towerId === towerId
        ) ?? BOOTCAMP_PADS.find((pad) => pad.towerId === towerId);
      if (
        targetPad &&
        validateTowerPlacement(
          targetPad.x,
          targetPad.y,
          colR,
          def.placementType,
          this.level,
          this.getPlacedCollisionFootprints()
        ).valid
      ) {
        initX = targetPad.x;
        initY = targetPad.y;
      }
    } else if (def.placementType === 'barricade') {
      const occupied = this.getOccupiedBarricadeSlotIds();
      const openSlots = this.barricadeSlots.filter((s) => !occupied.has(s.id));
      const validOpen = openSlots.filter(
        (s) =>
          validateBarricadePlacement(this.graph, this.blockedEdgeIds, s.blocksEdges)
            .valid
      );
      const candidates = validOpen.length > 0 ? validOpen : openSlots;
      const openSlot = findNearestOpenBarricadeSlot(
        hoverAnchorX,
        hoverAnchorY,
        candidates,
        occupied
      );
      if (openSlot) {
        initX = openSlot.x;
        initY = openSlot.y;
      }
    } else if (def.placementType === 'water' && this.level.waterZones.length > 0) {
      if (
        this.lastHoverWorld &&
        validateTowerPlacement(
          this.lastHoverWorld.x,
          this.lastHoverWorld.y,
          colR,
          'water',
          this.level,
          this.getPlacedCollisionFootprints()
        ).valid
      ) {
        initX = this.lastHoverWorld.x;
        initY = this.lastHoverWorld.y;
      } else {
        const center = this.getShapeCenter(this.level.waterZones[0].shape);
        initX = center.x;
        initY = center.y;
      }
    } else {
      initX = Math.max(colR, Math.min(mapW - colR, initX));
      initY = Math.max(colR, Math.min(mapH - colR, initY));
    }

    this.pendingPlacement = {
      towerId,
      phase: 'locked',
      worldX: initX,
      worldY: initY,
      cursorX: initX,
      cursorY: initY,
      aimAngle: 0,
      targetX: null,
      targetY: null,
      snappedBarricadeSlotId: null,
      snappedPlatformBarricadeId: null,
      valid: false,
      affordable: false,
      cost: this.getEffectiveBuildCost(towerId),
      invalidReason: null,
      lastEmittedKey: '',
    };
    this.audio.unlockFromGesture();
    this.audio.playSelect();
    this.revalidatePendingPlacement(true);
    this.render();
  }

  private getPlacedCollisionFootprints(): ExistingFootprint[] {
    return this.placedTowers
      .filter((t) => t.barricadeSlotId === null && t.mountedOnBarricadeId === null)
      .map((t) => ({
        x: t.x,
        y: t.y,
        footprintRadius: getTowerCollisionHitboxRadius(t.footprintRadius),
      }));
  }

  /**
   * Moves locked ghost tower using relative screen-space delta.
   * Dual-speed behavior: grabbing directly on the ghost tower (or any barricade)
   * moves 1:1 with cursor/finger speed; dragging outside the ghost uses 0.35x precision nudge.
   */
  nudgePendingPlacementByScreenDelta(
    dxScreen: number,
    dyScreen: number,
    sensitivityOverride?: number
  ): void {
    const p = this.pendingPlacement;
    if (!p || p.phase !== 'locked') return;
    const def = TOWER_BY_ID[p.towerId];
    if (!def) return;

    const sensitivity =
      sensitivityOverride ??
      (def.placementType === 'barricade' ? 1.0 : PRECISION_DRAG_SENSITIVITY);
    const scale = sensitivity / Math.max(0.15, this.camera.zoom);
    const r = def.footprintRadius;
    const { width: mapW, height: mapH } = getLevelDimensions(this.level);
    p.cursorX = Math.max(r, Math.min(mapW - r, p.cursorX + dxScreen * scale));
    p.cursorY = Math.max(r, Math.min(mapH - r, p.cursorY + dyScreen * scale));
    p.worldX = p.cursorX;
    p.worldY = p.cursorY;
    this.revalidatePendingPlacement(false);
  }

  setPendingAimAngle(angleRad: number): void {
    const p = this.pendingPlacement;
    if (!p || p.phase !== 'aiming') return;
    const def = TOWER_BY_ID[p.towerId];
    if (!def || def.archetype !== 'railgun') return;
    p.aimAngle = angleRad;
    this.revalidatePendingPlacement(false);
  }

  aimPendingTowardWorld(worldX: number, worldY: number): void {
    const p = this.pendingPlacement;
    if (!p || p.phase !== 'aiming') return;
    const def = TOWER_BY_ID[p.towerId];
    if (!def) return;
    if (def.archetype === 'railgun') {
      const dx = worldX - p.worldX;
      const dy = worldY - p.worldY;
      if (dx * dx + dy * dy > 4) {
        p.aimAngle = Math.atan2(dy, dx);
        this.revalidatePendingPlacement(false);
      }
    } else if (def.archetype === 'mortar') {
      this.setPendingMortarTarget(worldX, worldY);
    }
  }

  setPendingMortarTarget(worldX: number, worldY: number): void {
    const p = this.pendingPlacement;
    if (!p || p.phase !== 'aiming') return;
    const def = TOWER_BY_ID[p.towerId];
    if (!def || def.archetype !== 'mortar') return;
    const { width: mapW, height: mapH } = getLevelDimensions(this.level);
    const clamped = clampMortarTargetPoint(worldX, worldY, mapW, mapH);
    p.targetX = clamped.x;
    p.targetY = clamped.y;
    p.aimAngle = Math.atan2(clamped.y - p.worldY, clamped.x - p.worldX);
    this.revalidatePendingPlacement(false);
  }

  /**
   * Starts a Turret Copy / Clone drag ghost from an existing placed combat turret.
   * Copies exact upgrade track ranks, target priority, facing angle, and exact total cost
   * (base build cost + all purchased upgrades). Barricades are excluded.
   */
  startCloneDrag(
    sourceInstanceId: number,
    clientX: number,
    clientY: number
  ): boolean {
    if (!this.isInteractiveMatch() || this.isBarricadeSetupPhase) return false;
    if (
      this.level.isTutorial &&
      this.tutorialStrictStepId !== null &&
      this.tutorialStrictStepId !== 'r3_clone_turret'
    ) {
      return false;
    }
    const source = this.findTowerByInstanceId(sourceInstanceId);
    if (!source) return false;
    if (source.barricadeSlotId !== null) {
      this.callbacks.onToast('Place new Trap Blueprints from the tray', 'info');
      return false;
    }
    const def = TOWER_BY_ID[source.towerId];
    if (!def || !this.isTowerUnlockedInCurrentMatch(source.towerId)) {
      return false;
    }

    const normRanks = normalizeTrackRanks(source.trackRanks);
    const cloneCost = computeTowerCloneCost(
      def,
      normRanks,
      this.getEffectiveBuildCost(def.id)
    );
    const world = this.clientToWorld(clientX, clientY);
    const { width: mapW, height: mapH } = getLevelDimensions(this.level);
    const colR = getTowerCollisionHitboxRadius(def.footprintRadius);
    const cx = Math.max(colR, Math.min(mapW - colR, world.x));
    const cy = Math.max(colR, Math.min(mapH - colR, world.y));

    this.clearInspection();
    this.lastBlockedToastSlotId = null;
    this.cloneDragActive = true;
    this.pendingPlacement = {
      towerId: def.id,
      phase: 'dragging',
      worldX: cx,
      worldY: cy,
      cursorX: cx,
      cursorY: cy,
      aimAngle: source.railgunAimAngle ?? source.angle,
      targetX: source.mortarTargetX,
      targetY: source.mortarTargetY,
      snappedBarricadeSlotId: null,
      snappedPlatformBarricadeId: null,
      valid: false,
      affordable: this.cash >= cloneCost,
      cost: cloneCost,
      invalidReason: null,
      lastEmittedKey: '',
      cloneSource: {
        trackRanks: { ...normRanks },
        targetPriority: source.targetPriority,
        cloneCost,
        sourceAngle: source.angle,
        railgunAimAngle: source.railgunAimAngle,
        mortarTargetX: source.mortarTargetX,
        mortarTargetY: source.mortarTargetY,
      },
    };
    this.audio.unlockFromGesture();
    this.audio.playSelect();
    this.haptics.uiTap();
    this.revalidatePendingPlacement(true);
    this.render();
    return true;
  }

  cancelPendingPlacement(): void {
    this.cloneDragActive = false;
    if (this.pendingPlacement) {
      this.pendingPlacement = null;
      this.lastBlockedToastSlotId = null;
      this.callbacks.onPendingPlacementChange(null);
    }
  }

  confirmPendingPlacement(): boolean {
    const p = this.pendingPlacement;
    if (
      !p ||
      (p.phase !== 'locked' && p.phase !== 'aiming') ||
      !this.isInteractiveMatch()
    ) {
      return false;
    }
    const def = TOWER_BY_ID[p.towerId];
    if (!def) return false;

    if (this.level.isTutorial && this.tutorialStrictStepId !== null) {
      this.shiftMultiPlaceActive = false;
      this.multiPlaceEnabled = false;
      if (p.cloneSource) {
        const pad2 = BOOTCAMP_PADS.find((pad) => pad.id === 'pad_2');
        if (this.tutorialStrictStepId !== 'r3_clone_turret' || !pad2) {
          return false;
        }
        if (Math.hypot(p.worldX - pad2.x, p.worldY - pad2.y) > 58) {
          this.audio.playError();
          this.callbacks.onToast('Drop clone onto TILE #2', 'info');
          return false;
        }
        p.cursorX = pad2.x;
        p.cursorY = pad2.y;
        p.worldX = pad2.x;
        p.worldY = pad2.y;
      } else {
        const req = this.getTutorialRequiredBuildTarget();
        if (!req || req.towerId !== p.towerId) {
          return false;
        }
        if (Math.hypot(p.worldX - req.pad.x, p.worldY - req.pad.y) > 58) {
          this.audio.playError();
          this.callbacks.onToast(
            `Place ${def.name} on ${req.pad.shortLabel}`,
            'info'
          );
          return false;
        }
        p.cursorX = req.pad.x;
        p.cursorY = req.pad.y;
        p.worldX = req.pad.x;
        p.worldY = req.pad.y;
      }
    }

    this.revalidatePendingPlacement(true);
    const cloneSrc = p.cloneSource;
    const cost = cloneSrc ? cloneSrc.cloneCost : this.getEffectiveBuildCost(p.towerId);

    if (this.cash < cost) {
      this.audio.playError();
      this.callbacks.onToast(
        cloneSrc
          ? `Insufficient funds — need $${cost} to clone ${def.name}`
          : `Need $${cost} to build ${def.name}`,
        'error'
      );
      return false;
    }

    // 2-Stage Placement: Stage 1 ('locked') -> Stage 2 ('aiming') for Railgun & Mortar ($0 spent yet!)
    // Clones inherit the source turret's facing / target zone and skip Stage 2 aiming.
    if (
      !cloneSrc &&
      p.phase === 'locked' &&
      (def.archetype === 'railgun' || def.archetype === 'mortar')
    ) {
      if (!p.valid) {
        this.audio.playError();
        this.callbacks.onToast(p.invalidReason ?? 'Invalid placement', 'error');
        return false;
      }
      p.phase = 'aiming';
      if (def.archetype === 'railgun') {
        p.aimAngle = computeDefaultRailgunAimAngle(p.worldX, p.worldY, this.level);
        p.targetX = null;
        p.targetY = null;
      } else {
        const minR = def.minRange ?? MORTAR_DEFAULT_MIN_RANGE;
        const { width: mapW, height: mapH } = getLevelDimensions(this.level);
        const initTarget = computeInitialMortarTargetPoint(
          p.worldX,
          p.worldY,
          minR,
          mapW,
          mapH
        );
        p.targetX = initTarget.x;
        p.targetY = initTarget.y;
        p.aimAngle = Math.atan2(initTarget.y - p.worldY, initTarget.x - p.worldX);
      }
      this.revalidatePendingPlacement(true);
      return true;
    }

    if (def.placementType === 'barricade') {
      const slot = this.barricadeSlots.find((s) => s.id === p.snappedBarricadeSlotId);
      if (!slot) {
        this.audio.playError();
        this.callbacks.onToast('Snap onto an open # Trap Blueprint Slot', 'error');
        return false;
      }

      // Placed as a ghost Trap Blueprint: enemies pass through until activated or specialized.
      this.cash -= cost;
      const placed: PlacedTower = {
        instanceId: this.nextTowerInstanceId++,
        x: slot.x,
        y: slot.y,
        footprintRadius: def.footprintRadius,
        towerId: def.id,
        trackRanks: createDefaultTrackRanks(),
        angle: 0,
        cooldown: 0,
        recoil: 0,
        shotCounter: 0,
        flameVisualTimer: 0,
        targetPriority: 'first',
        kills: 0,
        totalInvested: cost,
        barricadeSlotId: slot.id,
        barricadeBranch: null,
        barricadeTier: 0,
        barricadeIsBlueprint: true,
        mountedTowerId: null,
        mountedOnBarricadeId: null,
        spotlightLockedAngle: null,
        rampTargetIdx: -1,
        rampStacks: 0,
        rampDecayTimer: 0,
        mortarTargetX: null,
        mortarTargetY: null,
        railgunAimAngle: null,
      };
      this.placedTowers.push(placed);
      this.recordUndoAction({
        kind: 'place_barricade',
        towerInstanceId: placed.instanceId,
        towerName: 'Trap Blueprint',
        cost,
        slotId: slot.id,
      });
      this.rebuildEdgeHazards();
      this.spawnBuildSparks(slot.x, slot.y, 0);
      this.audio.playBuild();
      this.haptics.place();
      this.callbacks.onToast(
        'Trap Blueprint placed — tap to activate Wall or branch',
        'info'
      );

      const nextBarricadeCost = this.getEffectiveBuildCost(def.id);
      if (this.shiftMultiPlaceActive) {
        this.shiftStampedCount += 1;
      }
      if (this.isEffectiveMultiPlace()) {
        if (this.shiftMultiPlaceActive && !this.multiPlaceEnabled && this.cash < nextBarricadeCost) {
          this.shiftStampedCount = 0;
          this.cancelPendingPlacement();
          this.callbacks.onToast(`Out of cash for another ${def.name}`, 'info');
        } else {
          const occupied = this.getOccupiedBarricadeSlotIds();
          const openSlots = this.barricadeSlots.filter((s) => !occupied.has(s.id));
          const validOpen = openSlots.filter(
            (s) =>
              validateBarricadePlacement(this.graph, this.blockedEdgeIds, s.blocksEdges)
                .valid
          );
          const candidates = validOpen.length > 0 ? validOpen : openSlots;
          const nextSlot = findNearestOpenBarricadeSlot(
            slot.x,
            slot.y,
            candidates,
            occupied
          );
          if (nextSlot) {
            p.cursorX = nextSlot.x;
            p.cursorY = nextSlot.y;
            p.worldX = nextSlot.x;
            p.worldY = nextSlot.y;
            this.lastBlockedToastSlotId = null;
            this.revalidatePendingPlacement(true);
          } else {
            this.shiftStampedCount = 0;
            this.cancelPendingPlacement();
            this.callbacks.onToast('All Trap Blueprint slots occupied', 'info');
          }
        }
      } else {
        this.cancelPendingPlacement();
      }
      this.emitHud(true);
      return true;
    }

    if (!p.valid) {
      this.audio.playError();
      this.callbacks.onToast(p.invalidReason ?? 'Invalid placement', 'error');
      return false;
    }

    this.cash -= cost;
    const defaultPriority: TargetPriority =
      def.archetype === 'railgun' || def.archetype === 'marksman'
        ? 'strongest'
        : def.archetype === 'flak' || def.archetype === 'helios' || def.archetype === 'emp'
          ? 'armored'
          : def.archetype === 'mortar' || def.archetype === 'flamethrower'
            ? 'densest'
            : 'first';

    const { width: mapW, height: mapH } = getLevelDimensions(this.level);
    const mortarMinR = def.minRange ?? MORTAR_DEFAULT_MIN_RANGE;
    const mortarFallback =
      def.archetype === 'mortar'
        ? computeInitialMortarTargetPoint(p.worldX, p.worldY, mortarMinR, mapW, mapH)
        : null;
    let mortarTargetX: number | null = null;
    let mortarTargetY: number | null = null;
    if (def.archetype === 'mortar') {
      if (
        cloneSrc &&
        cloneSrc.mortarTargetX !== null &&
        cloneSrc.mortarTargetY !== null &&
        validateMortarTargetPoint(
          p.worldX,
          p.worldY,
          cloneSrc.mortarTargetX,
          cloneSrc.mortarTargetY,
          mortarMinR
        ).valid
      ) {
        mortarTargetX = cloneSrc.mortarTargetX;
        mortarTargetY = cloneSrc.mortarTargetY;
      } else {
        mortarTargetX = p.targetX ?? mortarFallback!.x;
        mortarTargetY = p.targetY ?? mortarFallback!.y;
      }
    }
    const railgunAimAngle =
      def.archetype === 'railgun'
        ? cloneSrc?.railgunAimAngle ?? p.aimAngle
        : null;
    const initialAngle =
      def.archetype === 'railgun'
        ? railgunAimAngle ?? p.aimAngle
        : def.archetype === 'mortar' && mortarTargetX !== null && mortarTargetY !== null
          ? Math.atan2(mortarTargetY - p.worldY, mortarTargetX - p.worldX)
          : cloneSrc
            ? cloneSrc.sourceAngle
            : 0;

    const platformBarricade =
      p.snappedPlatformBarricadeId !== null
        ? this.findTowerByInstanceId(p.snappedPlatformBarricadeId)
        : null;
    const validPlatform =
      platformBarricade &&
      platformBarricade.barricadeBranch === 'turret_platform' &&
      platformBarricade.mountedTowerId === null
        ? platformBarricade
        : null;

    const placed: PlacedTower = {
      instanceId: this.nextTowerInstanceId++,
      x: validPlatform ? validPlatform.x : p.worldX,
      y: validPlatform ? validPlatform.y : p.worldY,
      footprintRadius: def.footprintRadius,
      towerId: def.id,
      trackRanks: cloneSrc ? { ...cloneSrc.trackRanks } : createDefaultTrackRanks(),
      angle: initialAngle,
      cooldown: 0,
      recoil: 0,
      shotCounter: 0,
      flameVisualTimer: 0,
      targetPriority: cloneSrc ? cloneSrc.targetPriority : defaultPriority,
      kills: 0,
      totalInvested: cost,
      barricadeSlotId: null,
      barricadeBranch: null,
      barricadeTier: 0,
      mountedTowerId: null,
      mountedOnBarricadeId: validPlatform ? validPlatform.instanceId : null,
      spotlightLockedAngle: null,
      rampTargetIdx: -1,
      rampStacks: 0,
      rampDecayTimer: 0,
      mortarTargetX,
      mortarTargetY,
      railgunAimAngle,
    };
    this.placedTowers.push(placed);
    this.recordUndoAction({
      kind: 'place_tower',
      towerInstanceId: placed.instanceId,
      towerName: def.name,
      cost,
      isClone: Boolean(cloneSrc),
      mountedOnBarricadeId: validPlatform ? validPlatform.instanceId : null,
    });
    if (validPlatform) {
      validPlatform.mountedTowerId = placed.instanceId;
    }
    this.spawnBuildSparks(
      placed.x,
      placed.y,
      def.archetype === 'tesla'
        ? 11
        : def.archetype === 'acid'
          ? 12
          : def.archetype === 'radar'
            ? 13
            : def.archetype === 'flak'
              ? 14
              : def.archetype === 'marksman'
                ? 15
                : def.archetype === 'helios'
                  ? 16
                  : def.archetype === 'ripper'
                    ? 17
                    : def.archetype === 'torpedo_barge'
                      ? 18
                      : def.archetype === 'thumper'
                        ? 19
                        : def.archetype === 'emp'
                          ? 20
                          : def.archetype === 'cryo' || def.archetype === 'gunboat'
                            ? 3
                            : 0
    );
    this.audio.playBuild();
    this.haptics.place();

    if (cloneSrc) {
      this.tutorialClonesPlaced += 1;
      this.cancelPendingPlacement();
      this.emitHud(true);
      return true;
    }

    const nextBuildCost = this.getEffectiveBuildCost(def.id);
    if (this.shiftMultiPlaceActive) {
      this.shiftStampedCount += 1;
    }
    if (this.isEffectiveMultiPlace()) {
      if (this.shiftMultiPlaceActive && !this.multiPlaceEnabled && this.cash < nextBuildCost) {
        this.shiftStampedCount = 0;
        this.cancelPendingPlacement();
        this.callbacks.onToast(`Out of cash for another ${def.name}`, 'info');
      } else {
        const colR = getTowerCollisionHitboxRadius(def.footprintRadius);
        const nextSpot = findNextMultiPlacePosition(
          placed.x,
          placed.y,
          colR,
          def.placementType,
          this.level,
          this.getPlacedCollisionFootprints()
        );
        p.phase = 'locked';
        p.cursorX = nextSpot.x;
        p.cursorY = nextSpot.y;
        p.worldX = nextSpot.x;
        p.worldY = nextSpot.y;
        p.targetX = null;
        p.targetY = null;
        p.snappedPlatformBarricadeId = null;
        this.revalidatePendingPlacement(true);
      }
    } else {
      this.cancelPendingPlacement();
    }
    this.emitHud(true);
    return true;
  }

  private revalidatePendingPlacement(forceEmit: boolean): void {
    const p = this.pendingPlacement;
    if (!p) return;
    const def = TOWER_BY_ID[p.towerId];
    if (!def) return;

    const cost = p.cloneSource ? p.cloneSource.cloneCost : this.getEffectiveBuildCost(p.towerId);
    const affordable = this.cash >= cost;
    p.cost = cost;
    p.affordable = affordable;

    if (p.phase === 'aiming') {
      p.snappedBarricadeSlotId = null;
      if (def.archetype === 'mortar') {
        const minR = def.minRange ?? MORTAR_DEFAULT_MIN_RANGE;
        const tx = p.targetX ?? p.worldX;
        const ty = p.targetY ?? p.worldY;
        const check = validateMortarTargetPoint(p.worldX, p.worldY, tx, ty, minR);
        p.valid = check.valid;
        p.invalidReason = !check.valid
          ? check.reason
          : !affordable
            ? `Insufficient funds (Need $${cost})`
            : null;
      } else {
        p.valid = true;
        p.invalidReason = affordable ? null : `Insufficient funds (Need $${cost})`;
      }
    } else if (def.placementType === 'barricade') {
      p.snappedPlatformBarricadeId = null;
      const occupied = this.getOccupiedBarricadeSlotIds();
      const hasAnyOpen = this.barricadeSlots.some((s) => !occupied.has(s.id));
      const nearest = findNearestOpenBarricadeSlot(
        p.cursorX,
        p.cursorY,
        this.barricadeSlots,
        occupied,
        BARRICADE_SNAP_RADIUS
      );
      if (!hasAnyOpen) {
        p.snappedBarricadeSlotId = null;
        p.worldX = p.cursorX;
        p.worldY = p.cursorY;
        p.valid = false;
        p.invalidReason = 'No open Trap Blueprint slots';
      } else if (!nearest) {
        p.snappedBarricadeSlotId = null;
        p.worldX = p.cursorX;
        p.worldY = p.cursorY;
        p.valid = false;
        p.invalidReason = 'Move to or tap an open # slot';
        this.lastBlockedToastSlotId = null;
      } else {
        p.snappedBarricadeSlotId = nearest.id;
        p.worldX = nearest.x;
        p.worldY = nearest.y;
        // Ghost Trap Blueprints never block paths until activated, so allow placing on any open slot.
        p.valid = true;
        p.invalidReason = affordable ? null : `Insufficient funds (Need $${cost})`;
        this.lastBlockedToastSlotId = null;
      }
    } else {
      p.snappedBarricadeSlotId = null;
      // Check if cursor snaps onto an empty Turret Platform barricade (High Ground)
      let snappedPlatform: PlacedTower | null = null;
      let bestDistSq = 36 * 36;
      for (const t of this.placedTowers) {
        if (t.barricadeBranch === 'turret_platform' && t.mountedTowerId === null) {
          const dx = p.cursorX - t.x;
          const dy = p.cursorY - t.y;
          const dSq = dx * dx + dy * dy;
          if (dSq <= bestDistSq) {
            bestDistSq = dSq;
            snappedPlatform = t;
          }
        }
      }
      if (snappedPlatform) {
        p.snappedPlatformBarricadeId = snappedPlatform.instanceId;
        p.worldX = snappedPlatform.x;
        p.worldY = snappedPlatform.y;
        p.valid = true;
        p.invalidReason = affordable ? null : `Insufficient funds (Need $${cost})`;
      } else {
        p.snappedPlatformBarricadeId = null;
        const colR = getTowerCollisionHitboxRadius(def.footprintRadius);
        const res = validateTowerPlacement(
          p.worldX,
          p.worldY,
          colR,
          def.placementType,
          this.level,
          this.getPlacedCollisionFootprints()
        );
        p.valid = res.valid;
        p.invalidReason = !res.valid
          ? res.reason ?? 'Invalid spot'
          : !affordable
            ? `Insufficient funds (Need $${cost})`
            : null;
      }
    }

    const effectiveMulti = this.isEffectiveMultiPlace();
    const isClone = Boolean(p.cloneSource);
    const emitKey = `${p.towerId}|${p.phase}|${p.valid ? 1 : 0}|${p.affordable ? 1 : 0}|${p.cost}|${p.invalidReason ?? ''}|${p.snappedBarricadeSlotId ?? ''}|${p.snappedPlatformBarricadeId ?? ''}|${effectiveMulti ? 1 : 0}|${this.shiftMultiPlaceActive ? 1 : 0}|${isClone ? 1 : 0}|${p.targetX !== null ? Math.round(p.targetX) : 'n'}|${p.targetY !== null ? Math.round(p.targetY) : 'n'}`;
    if (forceEmit || emitKey !== p.lastEmittedKey) {
      p.lastEmittedKey = emitKey;
      this.callbacks.onPendingPlacementChange({
        towerId: p.towerId,
        phase: p.phase,
        worldX: p.worldX,
        worldY: p.worldY,
        aimAngle: p.aimAngle,
        targetX: p.targetX,
        targetY: p.targetY,
        minRange: def.minRange ?? null,
        valid: p.valid,
        affordable: p.affordable,
        cost: p.cost,
        invalidReason: p.invalidReason,
        snappedBarricadeSlotId: p.snappedBarricadeSlotId,
        multiPlace: effectiveMulti,
        shiftMultiPlace: this.shiftMultiPlaceActive,
        isClone,
      });
    }
  }

  // -------------------------------------------------------------------------
  // Placed Tower Inspector, Radial Wheel & Independent Track Upgrade API
  // -------------------------------------------------------------------------

  clearInspection(): void {
    if (this.inspectedTowerId !== null) {
      const idx = this.placedTowers.findIndex(
        (t) =>
          t.instanceId === this.inspectedTowerId &&
          t.barricadeSlotId !== null &&
          t.barricadeIsBlueprint &&
          t.barricadeBranch === null &&
          t.totalInvested === 0
      );
      if (idx >= 0) {
        this.placedTowers.splice(idx, 1);
      }
    }
    if (
      this.inspectedTowerId !== null ||
      this.retargetingMortar ||
      this.reaimingSpotlight ||
      this.previewUpgradeTrack !== null
    ) {
      this.inspectedTowerId = null;
      this.previewUpgradeTrack = null;
      this.retargetingMortar = false;
      this.retargetDraftWorld = null;
      this.reaimingSpotlight = false;
      this.spotlightDraftAngle = null;
      this.callbacks.onInspectorChange(null);
    }
  }

  setUpgradePreviewTrack(trackId: TowerTrackId | null): void {
    if (this.previewUpgradeTrack === trackId) return;
    this.previewUpgradeTrack = trackId;
    if (this.inspectedTowerId !== null && this.isInteractiveMatch()) {
      if (trackId !== null) {
        this.audio.unlockFromGesture();
        this.audio.playUpgradePreview();
      }
      this.render();
    }
  }

  inspectTowerById(instanceId: number): void {
    if (!this.isInteractiveMatch()) return;
    const found = this.placedTowers.find((t) => t.instanceId === instanceId);
    if (!found) return;
    this.cancelPendingPlacement();
    this.previewUpgradeTrack = null;
    this.retargetingMortar = false;
    this.retargetDraftWorld = null;
    this.inspectedTowerId = found.instanceId;
    this.audio.unlockFromGesture();
    this.audio.playSelect();
    this.emitInspector();
  }

  beginMortarRetarget(): boolean {
    if (!this.isInteractiveMatch() || this.inspectedTowerId === null) return false;
    const st = this.findTowerByInstanceId(this.inspectedTowerId);
    if (!st) return false;
    const def = TOWER_BY_ID[st.towerId];
    if (!def || def.archetype !== 'mortar') return false;
    const minR = def.minRange ?? MORTAR_DEFAULT_MIN_RANGE;
    const { width: mapW, height: mapH } = getLevelDimensions(this.level);
    const fallback = computeInitialMortarTargetPoint(st.x, st.y, minR, mapW, mapH);
    this.retargetingMortar = true;
    this.retargetDraftWorld = {
      x: st.mortarTargetX ?? fallback.x,
      y: st.mortarTargetY ?? fallback.y,
    };
    this.emitInspector();
    return true;
  }

  cancelMortarRetarget(): void {
    if (!this.retargetingMortar) return;
    this.retargetingMortar = false;
    this.retargetDraftWorld = null;
    this.emitInspector();
  }

  setMortarRetargetDraft(worldX: number, worldY: number): boolean {
    if (!this.retargetingMortar || this.inspectedTowerId === null) return false;
    const st = this.findTowerByInstanceId(this.inspectedTowerId);
    if (!st) return false;
    const { width: mapW, height: mapH } = getLevelDimensions(this.level);
    const clamped = clampMortarTargetPoint(worldX, worldY, mapW, mapH);
    this.retargetDraftWorld = clamped;
    st.angle = Math.atan2(clamped.y - st.y, clamped.x - st.x);
    this.emitInspector();
    return true;
  }

  confirmMortarRetarget(): boolean {
    if (
      !this.isInteractiveMatch() ||
      !this.retargetingMortar ||
      this.inspectedTowerId === null ||
      !this.retargetDraftWorld
    ) {
      return false;
    }
    const st = this.findTowerByInstanceId(this.inspectedTowerId);
    if (!st) return false;
    const def = TOWER_BY_ID[st.towerId];
    if (!def || def.archetype !== 'mortar') return false;
    const minR = def.minRange ?? MORTAR_DEFAULT_MIN_RANGE;
    const check = validateMortarTargetPoint(
      st.x,
      st.y,
      this.retargetDraftWorld.x,
      this.retargetDraftWorld.y,
      minR
    );
    if (!check.valid) {
      this.audio.playError();
      this.callbacks.onToast(check.reason ?? 'Too close (minimum range)', 'error');
      return false;
    }
    st.mortarTargetX = this.retargetDraftWorld.x;
    st.mortarTargetY = this.retargetDraftWorld.y;
    st.angle = Math.atan2(st.mortarTargetY - st.y, st.mortarTargetX - st.x);
    this.retargetingMortar = false;
    this.retargetDraftWorld = null;
    this.audio.playBuild();
    this.emitInspector();
    return true;
  }

  setMortarTargetPoint(worldX: number, worldY: number): boolean {
    if (!this.isInteractiveMatch() || this.inspectedTowerId === null) return false;
    const st = this.findTowerByInstanceId(this.inspectedTowerId);
    if (!st) return false;
    const def = TOWER_BY_ID[st.towerId];
    if (!def || def.archetype !== 'mortar') return false;
    const { width: mapW, height: mapH } = getLevelDimensions(this.level);
    const clamped = clampMortarTargetPoint(worldX, worldY, mapW, mapH);
    const minR = def.minRange ?? MORTAR_DEFAULT_MIN_RANGE;
    const check = validateMortarTargetPoint(st.x, st.y, clamped.x, clamped.y, minR);
    if (!check.valid) {
      this.audio.playError();
      return false;
    }
    st.mortarTargetX = clamped.x;
    st.mortarTargetY = clamped.y;
    st.angle = Math.atan2(clamped.y - st.y, clamped.x - st.x);
    this.retargetingMortar = false;
    this.retargetDraftWorld = null;
    this.emitInspector();
    return true;
  }

  upgradeInspectedTowerTrack(trackId: TowerTrackId): boolean {
    if (!this.isInteractiveMatch() || this.inspectedTowerId === null) return false;
    if (this.level.isTutorial && this.tutorialStrictStepId !== null) {
      if (
        this.tutorialStrictStepId !== 'r2_upgrade_damage' ||
        trackId !== 'damage'
      ) {
        return false;
      }
    }
    const st = this.findTowerByInstanceId(this.inspectedTowerId);
    if (!st) return false;
    const def = TOWER_BY_ID[st.towerId];
    if (!def || def.archetype === 'barricade' || !def.tracks) return false;

    st.trackRanks = normalizeTrackRanks(st.trackRanks);
    const cost = getNextTrackUpgradeCost(def, st.trackRanks, trackId);
    if (cost === null) return false;

    if (this.cash < cost) {
      this.audio.playError();
      this.callbacks.onToast(`Need $${cost} to upgrade ${def.name}`, 'error');
      return false;
    }

    const prevRank = st.trackRanks[trackId];
    const prevTotalInvested = st.totalInvested;
    this.cash -= cost;
    st.trackRanks[trackId] += 1;
    st.totalInvested += cost;
    this.recordUndoAction({
      kind: 'upgrade_track',
      towerInstanceId: st.instanceId,
      towerName: def.name,
      cost,
      trackId,
      prevRank,
      prevTotalInvested,
    });
    this.previewUpgradeTrack = null;
    this.spawnBuildSparks(st.x, st.y, trackId === 'uniquePerk' ? 0 : 6, 14);
    this.audio.unlockFromGesture();
    this.audio.playUpgrade();
    this.haptics.upgradeConfirm();
    this.emitInspector();
    this.emitHud(true);
    this.render();
    return true;
  }

  private hasPurchasedUpgradesForSell(st: PlacedTower): boolean {
    const def = TOWER_BY_ID[st.towerId];
    if (!def) return true;
    if (st.barricadeSlotId !== null || def.archetype === 'barricade') {
      if (
        st.barricadeBranch !== null ||
        st.barricadeTier > 0 ||
        st.barricadeLurePurchased
      ) {
        return true;
      }
      if (st.mountedTowerId !== null) {
        const mounted = this.findTowerByInstanceId(st.mountedTowerId);
        if (mounted) return this.hasPurchasedUpgradesForSell(mounted);
      }
      return false;
    }
    return countPurchasedTrackUpgrades(def, st.trackRanks) > 0;
  }

  sellInspectedTower(): boolean {
    if (!this.isInteractiveMatch() || this.inspectedTowerId === null) return false;
    if (this.level.isTutorial) return false;
    const idx = this.placedTowers.findIndex((t) => t.instanceId === this.inspectedTowerId);
    if (idx < 0) return false;
    const st = this.placedTowers[idx];
    const hasUpgrades = this.hasPurchasedUpgradesForSell(st);

    let totalToRefund = st.totalInvested;
    const removedIds: number[] = [st.instanceId];

    // If selling a Turret Platform with a perched turret, refund and remove both cleanly
    if (st.mountedTowerId !== null) {
      const mIdx = this.placedTowers.findIndex((t) => t.instanceId === st.mountedTowerId);
      if (mIdx >= 0) {
        removedIds.push(this.placedTowers[mIdx].instanceId);
        totalToRefund += this.placedTowers[mIdx].totalInvested;
        this.placedTowers.splice(mIdx, 1);
      }
    }

    // If selling a turret perched on a Turret Platform, free the platform socket
    if (st.mountedOnBarricadeId !== null) {
      const parent = this.findTowerByInstanceId(st.mountedOnBarricadeId);
      if (parent) parent.mountedTowerId = null;
    }

    const currIdx = this.placedTowers.findIndex((t) => t.instanceId === st.instanceId);
    if (currIdx >= 0) {
      this.placedTowers.splice(currIdx, 1);
    }
    this.undoStack = pruneUndoStackForRemovedTowers(this.undoStack, removedIds);

    const refund = computeSellRefund(totalToRefund, hasUpgrades);
    this.cash += refund;

    if (st.barricadeSlotId) {
      const slot = this.barricadeSlots.find((s) => s.id === st.barricadeSlotId);
      if (slot && !st.barricadeIsBlueprint) {
        for (const eid of slot.blocksEdges) {
          this.blockedEdgeIds.delete(eid);
        }
        this.routeTable = computeRouteTable(
          this.graph,
          this.blockedEdgeIds,
          this.heatField
        );
        this.routeHeatRefreshTimer = 0;
        this.rerouteActiveEnemiesAfterMazeChange();
        this.terrainDirty = true;
      }
      this.rebuildEdgeHazards();
    }

    this.audio.playSell();
    this.clearInspection();
    this.emitHud(true);
    return true;
  }

  cycleInspectedPriority(): void {
    if (!this.isInteractiveMatch() || this.inspectedTowerId === null) return;
    if (this.level.isTutorial) return;
    const st = this.findTowerByInstanceId(this.inspectedTowerId);
    if (!st) return;
    if (st.barricadeSlotId !== null) {
      if (st.barricadeBranch !== 'spotlight') return;
      const curIdx = SPOTLIGHT_PRIORITY_CYCLE.indexOf(st.targetPriority);
      st.targetPriority =
        SPOTLIGHT_PRIORITY_CYCLE[(curIdx + 1) % SPOTLIGHT_PRIORITY_CYCLE.length];
      this.audio.playMenuToggle(true);
      this.haptics.uiTap();
      this.emitInspector();
      return;
    }
    const def = TOWER_BY_ID[st.towerId];
    if (
      !def ||
      def.archetype === 'mortar' ||
      def.archetype === 'railgun' ||
      def.archetype === 'radar'
    ) {
      return;
    }
    const curIdx = PRIORITY_CYCLE.indexOf(st.targetPriority);
    st.targetPriority = PRIORITY_CYCLE[(curIdx + 1) % PRIORITY_CYCLE.length];
    this.audio.playMenuToggle(true);
    this.haptics.uiTap();
    this.emitInspector();
  }

  /**
   * Opens the Trap Specialization menu directly on an empty map trap slot by spawning
   * a temporary $0 ghost blueprint marker (removed cleanly if closed without buying).
   */
  private openTrapBlueprintAtSlot(slot: BarricadeSlotDef): void {
    const existing = this.placedTowers.find((t) => t.barricadeSlotId === slot.id);
    if (existing) {
      this.inspectedTowerId = existing.instanceId;
      this.retargetingMortar = false;
      this.retargetDraftWorld = null;
      this.emitInspector();
      return;
    }

    const def = TOWER_BY_ID.barricade;
    if (!def) return;
    this.clearInspection();
    const placed: PlacedTower = {
      instanceId: this.nextTowerInstanceId++,
      x: slot.x,
      y: slot.y,
      footprintRadius: def.footprintRadius,
      towerId: def.id,
      trackRanks: createDefaultTrackRanks(),
      angle: 0,
      cooldown: 0,
      recoil: 0,
      shotCounter: 0,
      flameVisualTimer: 0,
      targetPriority: 'first',
      kills: 0,
      totalInvested: 0,
      barricadeSlotId: slot.id,
      barricadeBranch: null,
      barricadeTier: 0,
      barricadeIsBlueprint: true,
      mountedTowerId: null,
      mountedOnBarricadeId: null,
      spotlightLockedAngle: null,
      rampTargetIdx: -1,
      rampStacks: 0,
      rampDecayTimer: 0,
      mortarTargetX: null,
      mortarTargetY: null,
      railgunAimAngle: null,
    };
    this.placedTowers.push(placed);
    this.inspectedTowerId = placed.instanceId;
    this.retargetingMortar = false;
    this.retargetDraftWorld = null;
    this.audio.unlockFromGesture();
    this.audio.playMenuToggle(true);
    this.haptics.uiTap();
    this.emitInspector();
    this.render();
  }

  /**
   * Commits a ghost Trap Blueprint into a live lane-sealing Barricade wall.
   * Runs the path-reachability/anti-lock check before sealing any route.
   */
  activateInspectedBarricadeBlueprint(): boolean {
    if (!this.isInteractiveMatch() || this.inspectedTowerId === null) return false;
    const st = this.findTowerByInstanceId(this.inspectedTowerId);
    if (
      !st ||
      st.barricadeSlotId === null ||
      st.barricadeBranch !== null ||
      !st.barricadeIsBlueprint
    ) {
      return false;
    }
    const slot = this.barricadeSlots.find((s) => s.id === st.barricadeSlotId);
    if (!slot) return false;

    const wallCost = st.totalInvested > 0 ? 0 : this.getEffectiveBuildCost('barricade');
    if (wallCost > 0 && this.cash < wallCost) {
      this.audio.playError();
      this.callbacks.onToast(`Need $${wallCost} for Barricade Wall`, 'error');
      return false;
    }

    this.syncBlockedEdgesFromTowers();
    const check = validateBarricadePlacement(
      this.graph,
      this.blockedEdgeIds,
      slot.blocksEdges,
      this.heatField
    );
    if (!check.valid || !check.route) {
      this.rejectedBarricadeSlotId = slot.id;
      this.rejectedFlashTimer = 0.95;
      this.audio.playError();
      this.callbacks.onToast(
        'Cannot seal all paths! Keep one route open or pick Spike/Slime Strip.',
        'error'
      );
      this.emitInspector();
      this.render();
      return false;
    }

    if (wallCost > 0) {
      this.cash -= wallCost;
      st.totalInvested += wallCost;
      this.recordUndoAction({
        kind: 'place_barricade',
        towerInstanceId: st.instanceId,
        towerName: 'Barricade Wall',
        cost: wallCost,
        slotId: slot.id,
      });
    }
    st.barricadeIsBlueprint = false;
    for (const eid of slot.blocksEdges) {
      this.blockedEdgeIds.add(eid);
    }
    this.routeTable = check.route;
    this.routeHeatRefreshTimer = 0;
    this.rerouteActiveEnemiesAfterMazeChange();
    this.terrainDirty = true;
    this.spawnBuildSparks(st.x, st.y, 0, 12);
    this.audio.unlockFromGesture();
    this.audio.playDeployConfirm();
    this.haptics.place();
    this.callbacks.onToast('Barricade Wall activated — lane sealed!', 'success');
    this.emitInspector();
    this.emitHud(true);
    this.render();
    return true;
  }

  specializeInspectedBarricade(branch: BarricadeBranchId): boolean {
    if (!this.isInteractiveMatch() || this.inspectedTowerId === null) return false;
    const st = this.findTowerByInstanceId(this.inspectedTowerId);
    if (!st || st.barricadeSlotId === null || st.barricadeBranch !== null) return false;
    const branchDef = BARRICADE_BRANCH_BY_ID[branch];
    if (!branchDef) return false;
    if (!isTrapBranchUnlocked(branch, this.saveSnapshot.unlockedTrapBranches)) {
      this.audio.playError();
      this.callbacks.onToast(
        `Unlock ${branchDef.name} in the Armoury (${branchDef.starUnlockCost ?? 0}★)`,
        'error'
      );
      return false;
    }
    if (this.cash < branchDef.chooseCost) {
      this.audio.playError();
      this.callbacks.onToast(
        `Need $${branchDef.chooseCost} for ${branchDef.name}`,
        'error'
      );
      return false;
    }

    const wasBlueprint = Boolean(st.barricadeIsBlueprint);
    const slot = this.barricadeSlots.find((s) => s.id === st.barricadeSlotId) ?? null;

    // Run anti-lock path reachability check when committing a ghost blueprint into a lane-sealing branch.
    let sealedRoute: ReturnType<typeof computeRouteTable> | null = null;
    if (wasBlueprint && !branchDef.opensLane && slot) {
      this.syncBlockedEdgesFromTowers();
      const check = validateBarricadePlacement(
        this.graph,
        this.blockedEdgeIds,
        slot.blocksEdges,
        this.heatField
      );
      if (!check.valid || !check.route) {
        this.rejectedBarricadeSlotId = slot.id;
        this.rejectedFlashTimer = 0.95;
        this.audio.playError();
        this.callbacks.onToast(
          `Cannot seal all paths with ${branchDef.name}! Keep one route open or pick Spike/Slime Strip.`,
          'error'
        );
        this.emitInspector();
        this.render();
        return false;
      }
      sealedRoute = check.route;
    }

    const prevTotalInvested = st.totalInvested;
    this.cash -= branchDef.chooseCost;
    st.barricadeBranch = branch;
    st.barricadeTier = 1;
    st.barricadeIsBlueprint = false;
    st.totalInvested += branchDef.chooseCost;
    this.recordUndoAction({
      kind: 'specialize_barricade',
      towerInstanceId: st.instanceId,
      towerName: branchDef.name,
      cost: branchDef.chooseCost,
      slotId: st.barricadeSlotId,
      branch,
      prevTotalInvested,
      openedLane: Boolean(branchDef.opensLane),
      wasBlueprint,
    });

    if (branch === 'spotlight') {
      st.targetPriority = 'strongest';
      st.spotlightLockedAngle = null;
      st.angle = computeDefaultRailgunAimAngle(st.x, st.y, this.level);
    }

    if (branchDef.opensLane && !wasBlueprint && slot) {
      for (const eid of slot.blocksEdges) {
        this.blockedEdgeIds.delete(eid);
      }
      this.routeTable = computeRouteTable(
        this.graph,
        this.blockedEdgeIds,
        this.heatField
      );
      this.routeHeatRefreshTimer = 0;
      this.rerouteActiveEnemiesAfterMazeChange();
      this.terrainDirty = true;
    } else if (!branchDef.opensLane && wasBlueprint && slot && sealedRoute) {
      for (const eid of slot.blocksEdges) {
        this.blockedEdgeIds.add(eid);
      }
      this.routeTable = sealedRoute;
      this.routeHeatRefreshTimer = 0;
      this.rerouteActiveEnemiesAfterMazeChange();
      this.terrainDirty = true;
    }

    this.rebuildEdgeHazards();
    this.spawnBuildSparks(
      st.x,
      st.y,
      branch === 'spike_strip'
        ? 1
        : branch === 'slime_strip'
          ? 12
          : branch === 'turret_platform'
            ? 3
            : 10,
      14
    );
    this.audio.unlockFromGesture();
    this.audio.playUpgrade();
    this.haptics.upgradeConfirm();
    this.emitInspector();
    this.emitHud(true);
    this.render();
    return true;
  }

  upgradeInspectedBarricade(): boolean {
    if (!this.isInteractiveMatch() || this.inspectedTowerId === null) return false;
    const st = this.findTowerByInstanceId(this.inspectedTowerId);
    if (!st || st.barricadeSlotId === null || !st.barricadeBranch) return false;
    if (st.barricadeTier >= MAX_BARRICADE_TIER) return false;

    const cost = getNextBarricadeUpgradeCost(st.barricadeBranch, st.barricadeTier);
    if (cost === null) return false;
    if (this.cash < cost) {
      const bName = BARRICADE_BRANCH_BY_ID[st.barricadeBranch].name;
      this.audio.playError();
      this.callbacks.onToast(`Need $${cost} to upgrade ${bName}`, 'error');
      return false;
    }

    const prevTier = st.barricadeTier;
    const prevTotalInvested = st.totalInvested;
    const bName = BARRICADE_BRANCH_BY_ID[st.barricadeBranch].name;
    this.cash -= cost;
    st.barricadeTier += 1;
    st.totalInvested += cost;
    this.recordUndoAction({
      kind: 'upgrade_barricade',
      towerInstanceId: st.instanceId,
      towerName: bName,
      cost,
      prevTier,
      prevTotalInvested,
    });
    this.rebuildEdgeHazards();
    this.spawnBuildSparks(st.x, st.y, 6, 14);
    this.audio.unlockFromGesture();
    this.audio.playUpgrade();
    this.haptics.upgradeConfirm();
    this.emitInspector();
    this.emitHud(true);
    this.render();
    return true;
  }

  /**
   * Buys the optional Lure / Bait upgrade (Acoustic Bait on Spike Strip, Scent Lure on Slime Strip)
   * which subtly biases nearby zombies toward this trap lane via HordeHeatField.lureHeat.
   */
  buyInspectedBarricadeLure(): boolean {
    if (!this.isInteractiveMatch() || this.inspectedTowerId === null) return false;
    const st = this.findTowerByInstanceId(this.inspectedTowerId);
    if (!st || st.barricadeSlotId === null || !st.barricadeBranch) return false;
    if (st.barricadeLurePurchased) return false;

    const branchDef = BARRICADE_BRANCH_BY_ID[st.barricadeBranch];
    const lure = branchDef?.lureUpgrade;
    if (!lure) return false;

    if (this.cash < lure.cost) {
      this.audio.playError();
      this.callbacks.onToast(`Need $${lure.cost} for ${lure.name}`, 'error');
      return false;
    }

    const prevTotalInvested = st.totalInvested;
    this.cash -= lure.cost;
    st.barricadeLurePurchased = true;
    st.totalInvested += lure.cost;
    this.recordUndoAction({
      kind: 'buy_barricade_lure',
      towerInstanceId: st.instanceId,
      towerName: branchDef.name,
      cost: lure.cost,
      prevTotalInvested,
    });
    this.rebuildEdgeHazards();
    refreshRouteTableWeightsInPlace(this.graph, this.routeTable, this.heatField);
    this.spawnBuildSparks(st.x, st.y, 12, 12);
    this.audio.unlockFromGesture();
    this.audio.playUpgrade();
    this.haptics.upgradeConfirm();
    this.callbacks.onToast(`${lure.name} active — zombies drawn to lane`, 'success');
    this.emitInspector();
    this.emitHud(true);
    this.render();
    return true;
  }

  beginSpotlightReaim(): boolean {
    if (!this.isInteractiveMatch() || this.inspectedTowerId === null) return false;
    const st = this.findTowerByInstanceId(this.inspectedTowerId);
    if (!st || st.barricadeBranch !== 'spotlight') return false;
    this.reaimingSpotlight = true;
    this.spotlightDraftAngle = st.spotlightLockedAngle ?? st.angle;
    this.emitInspector();
    this.render();
    return true;
  }

  cancelSpotlightReaim(): void {
    if (!this.reaimingSpotlight) return;
    this.reaimingSpotlight = false;
    this.spotlightDraftAngle = null;
    this.emitInspector();
    this.render();
  }

  confirmSpotlightReaim(): boolean {
    if (!this.reaimingSpotlight || this.inspectedTowerId === null) return false;
    const st = this.findTowerByInstanceId(this.inspectedTowerId);
    if (!st || st.barricadeBranch !== 'spotlight') return false;
    st.spotlightLockedAngle = this.spotlightDraftAngle ?? st.angle;
    st.angle = st.spotlightLockedAngle;
    this.reaimingSpotlight = false;
    this.spotlightDraftAngle = null;
    this.audio.playMenuToggle(true);
    this.haptics.uiTap();
    this.emitInspector();
    this.render();
    return true;
  }

  setSpotlightAutoTrack(): void {
    if (this.inspectedTowerId === null) return;
    const st = this.findTowerByInstanceId(this.inspectedTowerId);
    if (!st || st.barricadeBranch !== 'spotlight') return;
    st.spotlightLockedAngle = null;
    this.reaimingSpotlight = false;
    this.spotlightDraftAngle = null;
    this.audio.playMenuToggle(false);
    this.haptics.uiTap();
    this.emitInspector();
    this.render();
  }

  /**
   * Authoritatively rebuilds blockedEdgeIds strictly from active solid lane-sealing towers.
   * Ghost Trap Blueprints, Spike Strips, and Slime Strips never block paths.
   */
  private syncBlockedEdgesFromTowers(): void {
    this.blockedEdgeIds.clear();
    for (let i = 0; i < this.placedTowers.length; i++) {
      const st = this.placedTowers[i];
      if (!st.barricadeSlotId || st.barricadeIsBlueprint) continue;
      if (st.barricadeBranch) {
        const bDef = BARRICADE_BRANCH_BY_ID[st.barricadeBranch];
        if (bDef?.opensLane) continue;
      }
      const slot = this.barricadeSlots.find((s) => s.id === st.barricadeSlotId);
      if (!slot) continue;
      for (const eid of slot.blocksEdges) {
        if (this.graph.edgeIndexById[eid] !== undefined) {
          this.blockedEdgeIds.add(eid);
        }
      }
    }
  }

  /** Keeps lureHeat active on every Spike/Slime edge with Acoustic Bait / Scent Lure purchased. */
  private refreshLureHeat(): void {
    const edgeCount = this.graph.edges.length;
    for (let i = 0; i < this.placedTowers.length; i++) {
      const st = this.placedTowers[i];
      if (!st.barricadeSlotId || !st.barricadeLurePurchased) continue;
      if (st.barricadeBranch !== 'spike_strip' && st.barricadeBranch !== 'slime_strip') {
        continue;
      }
      const slot = this.barricadeSlots.find((s) => s.id === st.barricadeSlotId);
      if (!slot) continue;
      for (const eid of slot.blocksEdges) {
        const eIdx = this.graph.edgeIndexById[eid];
        if (eIdx !== undefined && eIdx >= 0 && eIdx < edgeCount) {
          setLureHeat(this.heatField, eIdx, 1.0);
        }
      }
    }
  }

  private rebuildEdgeHazards(): void {
    this.syncBlockedEdgesFromTowers();
    const edgeCount = this.graph.edges.length;
    if (this.edgeHazardKind.length < edgeCount) {
      this.edgeHazardKind = new Uint8Array(edgeCount);
      this.edgeHazardTowerId = new Int32Array(edgeCount);
    } else {
      this.edgeHazardKind.fill(0);
      this.edgeHazardTowerId.fill(0);
    }
    for (let i = 0; i < this.placedTowers.length; i++) {
      const st = this.placedTowers[i];
      if (!st.barricadeSlotId) continue;
      const kind =
        st.barricadeBranch === 'spike_strip'
          ? 1
          : st.barricadeBranch === 'slime_strip'
            ? 2
            : 0;
      if (kind === 0) continue;
      const slot = this.barricadeSlots.find((s) => s.id === st.barricadeSlotId);
      if (!slot) continue;
      for (const eid of slot.blocksEdges) {
        const eIdx = this.graph.edgeIndexById[eid];
        if (eIdx !== undefined && eIdx >= 0 && eIdx < edgeCount) {
          this.edgeHazardKind[eIdx] = kind;
          this.edgeHazardTowerId[eIdx] = st.instanceId;
        }
      }
    }
    this.refreshLureHeat();
  }

  /**
   * Computes combined external buffs at an arbitrary world position from:
   * - Mounted Turret Platform barricade (High Ground)
   * - Strongest nearby Radar Buff Relay aura (non-stacking per stat)
   */
  private isPositionSignalJammed(x: number, y: number): boolean {
    const pool = this.enemies;
    const jamCode = ENEMY_TYPE_CODE.signal_jammer;
    for (let k = 0; k < pool.activeCount; k++) {
      const idx = pool.activeList[k];
      if (pool.koTimer[idx] > 0 || pool.type[idx] !== jamCode) continue;
      if (pool.stunTimer[idx] > 0 || pool.empSilenceTimer[idx] > 0) continue;
      const def = ENEMY_BY_CODE[jamCode];
      const jamR = def?.jamRadius ?? 135;
      const dx = x - pool.x[idx];
      const dy = y - pool.y[idx];
      if (dx * dx + dy * dy <= jamR * jamR) {
        return true;
      }
    }
    return false;
  }

  private getExternalBuffsAtPosition(
    x: number,
    y: number,
    mountedOnBarricadeId: number | null,
    excludeInstanceId = -1,
    towerId?: string
  ): {
    rangeMult: number;
    fireRateMult: number;
    damageMult: number;
    armorPierceBonus: number;
    radarLinked: boolean;
    platformLinked: boolean;
    signalJammed: boolean;
  } {
    let rangePct = 0;
    let fireRatePct = 0;
    let damagePct = 0;
    let armorPierceBonus = 0;
    let radarLinked = false;
    let platformLinked = false;

    if (mountedOnBarricadeId !== null) {
      const plat = this.findTowerByInstanceId(mountedOnBarricadeId);
      if (plat && plat.barricadeBranch === 'turret_platform') {
        const bs = resolveBarricadeBranchStats('turret_platform', plat.barricadeTier);
        platformLinked = true;
        rangePct += bs.platformRangeBonusPct;
        fireRatePct += bs.platformFireRateBonusPct;
        damagePct += bs.platformDamageBonusPct;
      }
    }

    let bestRadarRange = 0;
    let bestRadarRof = 0;
    let bestRadarDmg = 0;
    let bestRadarPierce = 0;
    for (let i = 0; i < this.placedTowers.length; i++) {
      const other = this.placedTowers[i];
      if (other.instanceId === excludeInstanceId || other.barricadeSlotId !== null) continue;
      const oDef = TOWER_BY_ID[other.towerId];
      if (!oDef || oDef.archetype !== 'radar') continue;
      const oStats = resolveTowerCombatStats(oDef, other.trackRanks, this.modifiers);
      const dx = x - other.x;
      const dy = y - other.y;
      if (dx * dx + dy * dy <= oStats.range * oStats.range) {
        radarLinked = true;
        if (oStats.radarRangeBonusPct > bestRadarRange) bestRadarRange = oStats.radarRangeBonusPct;
        if (oStats.radarFireRateBonusPct > bestRadarRof) bestRadarRof = oStats.radarFireRateBonusPct;
        if (oStats.radarDamageBonusPct > bestRadarDmg) bestRadarDmg = oStats.radarDamageBonusPct;
        if (oStats.radarArmorPierceBonus > bestRadarPierce) bestRadarPierce = oStats.radarArmorPierceBonus;
      }
    }

    rangePct += bestRadarRange;
    fireRatePct += bestRadarRof;
    damagePct += bestRadarDmg;
    armorPierceBonus += bestRadarPierce;

    const signalJammed = (rangePct > 0 || fireRatePct > 0 || damagePct > 0 || armorPierceBonus > 0)
      ? this.isPositionSignalJammed(x, y)
      : false;
    const jamPenalty = this.modifiers.relicJammerPenalty ?? SIGNAL_JAMMER_BONUS_PENALTY;
    const rawRangeMult = 1 + applySignalJammerToBuffBonus(rangePct, signalJammed, jamPenalty) / 100;
    const rawDmgMult = 1 + applySignalJammerToBuffBonus(damagePct, signalJammed, jamPenalty) / 100;
    const rawRofMult = 1 + applySignalJammerToBuffBonus(fireRatePct, signalJammed, jamPenalty) / 100;
    const effArmorPierce = signalJammed ? armorPierceBonus * (1 - jamPenalty) : armorPierceBonus;

    const buffCap =
      towerId && this.modifiers.relicOverwatchTowerId === towerId
        ? GLOBAL_BUFF_STACK_CAP + (this.modifiers.relicOverwatchCapBonus ?? 0)
        : GLOBAL_BUFF_STACK_CAP;
    const clamped = clampExternalBuffMultipliers(rawDmgMult, rawRofMult, buffCap);

    return {
      rangeMult: rawRangeMult,
      fireRateMult: clamped.fireRateMult,
      damageMult: clamped.damageMult,
      armorPierceBonus: effArmorPierce,
      radarLinked,
      platformLinked,
      signalJammed,
    };
  }

  private getTowerExternalBuffs(st: PlacedTower): {
    rangeMult: number;
    fireRateMult: number;
    damageMult: number;
    armorPierceBonus: number;
    radarLinked: boolean;
    platformLinked: boolean;
  } {
    return this.getExternalBuffsAtPosition(
      st.x,
      st.y,
      st.mountedOnBarricadeId,
      st.instanceId,
      st.towerId
    );
  }

  getEffectiveBuildCost(towerId: string): number {
    const def = TOWER_BY_ID[towerId];
    if (!def) return 999;
    if (def.archetype === 'barricade') {
      return Math.max(10, Math.round(def.buildCost * this.modifiers.barricadeCostMult));
    }
    return def.buildCost;
  }

  destroy(): void {
    this.destroyed = true;
    this.stopLoop();
    this.audio.setEnabled(false);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    window.removeEventListener('orientationchange', this.handleOrientationChange);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  // -------------------------------------------------------------------------
  // Internal Level Setup & Attract Mode
  // -------------------------------------------------------------------------

  private loadLevelInternal(level: LevelDef, mode: GameMode, isAttract: boolean): void {
    this.level = level;
    this.barricadeSlots = normalizeBarricadeSlots(level);
    this.tallObstacles = level.mapObstacles.filter((o) => o.blocksLOS);
    this.mode = mode;
    this.graph = compileLevelGraph(level);
    this.heatField = createHordeHeatField(this.graph);
    this.routeHeatRefreshTimer = 0;
    this.blockedEdgeIds.clear();
    this.routeTable = computeRouteTable(
      this.graph,
      this.blockedEdgeIds,
      this.heatField
    );
    this.placedTowers = [];
    this.nextTowerInstanceId = 1;
    this.previewUpgradeTrack = null;

    const { width: mapW, height: mapH } = getLevelDimensions(level);
    this.enemies.reset();
    this.projectiles.reset();
    this.particles.reset();
    this.floatingTexts.reset();
    this.spatialGrid.resize(mapW, mapH);

    this.modifiers = isAttract
      ? DEFAULT_MODIFIERS
      : computePlayerModifiers(this.saveSnapshot);

    this.maxBaseHp = level.baseHp + (isAttract ? 0 : this.modifiers.bonusBaseHp);
    this.baseHp = this.maxBaseHp;
    this.cash = Math.round(level.startingCash * this.modifiers.startingCashMult);

    this.currentWaveIdx = 0;
    this.waveClearAwardedForWave = 0;
    this.spawningComplete = false;
    this.isPrepPhase = !isAttract;
    this.activeStreams = [];
    this.bossWarningName = null;
    this.bossWarningRole = '';
    this.bossWarningTimer = 0;
    this.nextWaveCountdown = 0;
    this.waitingBetweenWaves = false;
    this.currentWaveTotalEnemies = 0;
    this.currentWaveProgressPeak = 0;
    this.elapsedSeconds = 0;
    this.totalKills = 0;
    this.bossKillsThisRun = 0;
    this.biomassEarned = 0;
    this.runBanked = false;
    this.endlessStarEarnedThisRun =
      mode === 'endless' ? getLevelRecord(this.saveSnapshot, level.id).endlessStar : false;
    this.peakSwarm = 0;
    this.retargetingMortar = false;
    this.retargetDraftWorld = null;
    this.reaimingSpotlight = false;
    this.spotlightDraftAngle = null;
    this.rebuildEdgeHazards();
    this.rejectedBarricadeSlotId = null;
    this.rejectedFlashTimer = 0;
    this.isBarricadeSetupPhase = false;
    this.barricadeSetupAllowance = 0;
    this.barricadeSetupEdgeIds = [];
    this.setupRejectedEdgeId = null;
    this.setupRejectedMessage = null;
    this.setupRejectedTimer = 0;
    this.setupHoveredEdgeId = null;
    if (!isAttract && level.isGenerated) {
      const preset =
        level.blockingPresetLabel === 'Locked'
          ? 'locked'
          : level.blockingPresetLabel === 'Mixed'
            ? 'mixed'
            : 'open';
      const allowance =
        typeof level.barricadeSlotAllowance === 'number'
          ? level.barricadeSlotAllowance
          : computeSafeBarricadeAllowance(level, preset).allowance;
      if (allowance > 0) {
        this.isBarricadeSetupPhase = true;
        this.barricadeSetupAllowance = allowance;
        this.barricadeSlots = [];
      }
    }
    this.baseHitFlash = 0;
    this.shakeTrauma = 0;
    this.hitstopTimer = 0;
    this.terrainDirty = true;

    this.camera.setWorldBounds(mapW, mapH, true);

    if (isAttract) {
      this.setupAttractDemo();
    }
  }

  private setupAttractDemo(): void {
    const { width: mapW, height: mapH } = getLevelDimensions(this.level);

    // Pick a focal road midpoint near the middle of the map for Mortar/Railgun framing
    let focusX = mapW * 0.5;
    let focusY = mapH * 0.5;
    if (this.graph.edges.length > 0) {
      let bestDist = Infinity;
      for (const edge of this.graph.edges) {
        const mx = (edge.ax + edge.bx) * 0.5;
        const my = (edge.ay + edge.by) * 0.5;
        const d = Math.hypot(mx - mapW * 0.5, my - mapH * 0.5);
        if (d < bestDist) {
          bestDist = d;
          focusX = mx;
          focusY = my;
        }
      }
    }

    const demoRoster: { towerId: string; ranks: TowerTrackRanks }[] = [
      { towerId: 'vulcan', ranks: { damage: 3, fireRate: 3, coreStat: 2, uniquePerk: 2 } },
      { towerId: 'pyro', ranks: { damage: 2, fireRate: 2, coreStat: 2, uniquePerk: 1 } },
      { towerId: 'cryo', ranks: { damage: 2, fireRate: 2, coreStat: 2, uniquePerk: 1 } },
      { towerId: 'tesla', ranks: { damage: 2, fireRate: 2, coreStat: 2, uniquePerk: 1 } },
      { towerId: 'acid', ranks: { damage: 2, fireRate: 2, coreStat: 2, uniquePerk: 1 } },
      { towerId: 'mortar', ranks: { damage: 2, fireRate: 2, coreStat: 2, uniquePerk: 2 } },
      { towerId: 'railgun', ranks: { damage: 2, fireRate: 2, coreStat: 2, uniquePerk: 1 } },
      { towerId: 'gunboat', ranks: { damage: 2, fireRate: 2, coreStat: 2, uniquePerk: 1 } },
    ];

    const isDemoSpotValid = (
      towerId: string,
      tx: number,
      ty: number,
      radius: number
    ): boolean => {
      if (tx < 42 || ty < 42 || tx > mapW - 42 || ty > mapH - 42) return false;
      for (const t of this.placedTowers) {
        if (Math.hypot(t.x - tx, t.y - ty) < t.footprintRadius + radius + 12) {
          return false;
        }
      }
      const def = TOWER_BY_ID[towerId];
      if (!def) return false;
      const onWater = this.level.waterZones.some((z) => {
        const s = z.shape;
        if (s.kind === 'rect') {
          return (
            tx >= s.x - radius * 0.2 &&
            tx <= s.x + s.width + radius * 0.2 &&
            ty >= s.y - radius * 0.2 &&
            ty <= s.y + s.height + radius * 0.2
          );
        }
        if (s.kind === 'circle') {
          return Math.hypot(tx - s.x, ty - s.y) <= s.radius + radius * 0.2;
        }
        return false;
      });
      if (def.placementType === 'water') {
        const inStrictWater = this.level.waterZones.some((z) => {
          const s = z.shape;
          if (s.kind === 'rect') {
            return (
              tx >= s.x + radius * 0.5 &&
              tx <= s.x + s.width - radius * 0.5 &&
              ty >= s.y + radius * 0.5 &&
              ty <= s.y + s.height - radius * 0.5
            );
          }
          if (s.kind === 'circle') {
            return Math.hypot(tx - s.x, ty - s.y) <= Math.max(4, s.radius - radius * 0.5);
          }
          return false;
        });
        return inStrictWater;
      }
      if (onWater) return false;
      const inObstacle = this.level.mapObstacles.some((o) => {
        const s = o.shape;
        if (s.kind === 'rect') {
          return (
            tx >= s.x - radius &&
            tx <= s.x + s.width + radius &&
            ty >= s.y - radius &&
            ty <= s.y + s.height + radius
          );
        }
        return Math.hypot(tx - s.x, ty - s.y) <= s.radius + radius;
      });
      if (inObstacle) return false;
      // Keep turrets neatly off road centerlines
      for (const e of this.graph.edges) {
        const vx = e.bx - e.ax;
        const vy = e.by - e.ay;
        const lenSq = vx * vx + vy * vy || 1;
        const proj = Math.max(0, Math.min(1, ((tx - e.ax) * vx + (ty - e.ay) * vy) / lenSq));
        const cx = e.ax + proj * vx;
        const cy = e.ay + proj * vy;
        if (Math.hypot(tx - cx, ty - cy) < radius + 24) {
          return false;
        }
      }
      return true;
    };

    const pushDemoTower = (
      towerId: string,
      ranks: TowerTrackRanks,
      tx: number,
      ty: number
    ) => {
      const def = TOWER_BY_ID[towerId];
      if (!def) return;
      const isMortar = towerId === 'mortar';
      const isRailgun = towerId === 'railgun';
      const mortarTarget = isMortar
        ? Math.hypot(focusX - tx, focusY - ty) >= (def.minRange ?? 72) + 12
          ? { x: focusX, y: focusY }
          : computeInitialMortarTargetPoint(tx, ty, def.minRange ?? 72, mapW, mapH)
        : null;
      const railgunAngle = isRailgun ? Math.atan2(focusY - ty, focusX - tx) : null;

      this.placedTowers.push({
        instanceId: this.nextTowerInstanceId++,
        x: tx,
        y: ty,
        footprintRadius: def.footprintRadius,
        towerId,
        trackRanks: normalizeTrackRanks(ranks),
        angle: railgunAngle ?? 0,
        cooldown: 0,
        recoil: 0,
        shotCounter: 0,
        flameVisualTimer: 0,
        targetPriority: isRailgun ? 'strongest' : 'first',
        kills: 0,
        totalInvested: 100,
        barricadeSlotId: null,
        barricadeBranch: null,
        barricadeTier: 0,
        mountedTowerId: null,
        mountedOnBarricadeId: null,
        spotlightLockedAngle: null,
        rampTargetIdx: -1,
        rampStacks: 0,
        rampDecayTimer: 0,
        mortarTargetX: mortarTarget?.x ?? null,
        mortarTargetY: mortarTarget?.y ?? null,
        railgunAimAngle: railgunAngle,
      });
    };

    for (const item of demoRoster) {
      const def = TOWER_BY_ID[item.towerId];
      if (!def) continue;
      if (item.towerId === 'gunboat') {
        const zone = this.level.waterZones[0];
        if (zone) {
          const center = this.getShapeCenter(zone.shape);
          if (isDemoSpotValid(item.towerId, center.x, center.y, def.footprintRadius)) {
            pushDemoTower(item.towerId, item.ranks, center.x, center.y);
          }
        }
        continue;
      }

      // Sample concentric rings around the map focus so turrets always cover live roads
      let placed = false;
      for (const ringRadius of [72, 112, 154, 198, 245, 300]) {
        for (let step = 0; step < 16; step++) {
          const angle = (step / 16) * Math.PI * 2 + Math.random() * 0.2;
          const tx = focusX + Math.cos(angle) * ringRadius;
          const ty = focusY + Math.sin(angle) * ringRadius;
          if (isDemoSpotValid(item.towerId, tx, ty, def.footprintRadius)) {
            pushDemoTower(item.towerId, item.ranks, tx, ty);
            placed = true;
            break;
          }
        }
        if (placed) break;
      }
    }

    this.routeTable = computeRouteTable(this.graph, this.blockedEdgeIds);
    this.terrainDirty = true;
    this.attractSpawnTimer = 0;

    for (let i = 0; i < 42; i++) {
      const demoType: EnemyArchetype =
        i % 15 === 0
          ? 'field_medic'
          : i % 11 === 0
            ? 'riot_shielder'
            : i % 9 === 0
              ? 'armored_brute'
              : i % 7 === 0
                ? 'hazmat'
                : i % 4 === 0
                  ? 'sprinter'
                  : 'shambler';
      this.spawnEnemyOnGraph(
        demoType,
        this.graph.spawnNodeIndices[i % this.graph.spawnNodeIndices.length],
        1.0,
        1.0
      );
    }
  }

  private awardWaveClearBonusIfEligible(showToast: boolean): void {
    if (this.attractMode || this.currentWaveIdx <= 0) return;
    if (this.waveClearAwardedForWave >= this.currentWaveIdx) return;

    const clearedWaveIdx = this.currentWaveIdx - 1;
    const bal = computeWaveBalance(this.level, clearedWaveIdx, this.mode);
    this.waveClearAwardedForWave = this.currentWaveIdx;

    if (bal.waveClearBonus > 0) {
      this.cash += bal.waveClearBonus;
      if (showToast) {
        this.callbacks.onToast(
          `Wave ${this.currentWaveIdx} cleared (+$${bal.waveClearBonus} bonus)`,
          'success'
        );
      }
      this.emitHud(true);
    }
  }

  private getCurrentWaveRemainingToSpawn(): number {
    let remaining = 0;
    for (let i = 0; i < this.activeStreams.length; i++) {
      const s = this.activeStreams[i];
      if (!s.isStressTest) {
        remaining += s.remaining;
      }
    }
    return remaining;
  }

  private computeCurrentWaveProgress(): number {
    if (this.isPrepPhase || this.currentWaveIdx <= 0) return 0;
    if (this.waitingBetweenWaves) {
      this.currentWaveProgressPeak = 1;
      return 1;
    }
    const progress = computeWaveProgress({
      totalWaveEnemies: this.currentWaveTotalEnemies,
      remainingToSpawn: this.getCurrentWaveRemainingToSpawn(),
      aliveEnemies: this.enemies.aliveCount,
      previousPeakProgress: this.currentWaveProgressPeak,
    });
    this.currentWaveProgressPeak = progress;
    return progress;
  }

  private computeLiveEarlyCallBonus(): {
    bonus: number;
    maxBonus: number;
    progress: number;
  } {
    const hasMoreWaves =
      this.mode === 'endless' || this.currentWaveIdx < this.level.waves.length;
    if (!hasMoreWaves || this.isPrepPhase || this.currentWaveIdx <= 0) {
      return {
        bonus: 0,
        maxBonus: 0,
        progress: this.isPrepPhase ? 0 : 1,
      };
    }
    const nextWave = getWaveDefForRun(this.level, this.currentWaveIdx, this.mode);
    if (!nextWave) {
      return { bonus: 0, maxBonus: 0, progress: 1 };
    }
    const maxBonus = Math.max(
      0,
      Math.round(nextWave.earlyBonus * this.modifiers.earlyWaveBonusMult)
    );
    if (this.waitingBetweenWaves) {
      return { bonus: 0, maxBonus, progress: 1 };
    }
    const progress = this.computeCurrentWaveProgress();
    const bonus = computeDecayingEarlyBonus(maxBonus, progress);
    return { bonus, maxBonus, progress };
  }

  private launchWave(waveIndex: number, forfeitPrevClearBonus = false): void {
    const waveDef = getWaveDefForRun(this.level, waveIndex, this.mode);
    if (!waveDef) return;
    // Prevent early-call bonus stacking: forfeit the overlapping previous wave-clear bonus
    // when taking an early-call bonus while the previous wave is still active.
    if (forfeitPrevClearBonus && this.currentWaveIdx > 0) {
      this.waveClearAwardedForWave = this.currentWaveIdx;
    } else {
      this.awardWaveClearBonusIfEligible(false);
    }

    const prevRemaining = this.getCurrentWaveRemainingToSpawn();
    const prevAlive = this.enemies.aliveCount;

    this.currentWaveIdx = waveIndex + 1;
    this.spawningComplete = false;
    this.waitingBetweenWaves = false;
    this.nextWaveCountdown = 0;

    // Trigger pre-wave warning banner & audio cue for the final wave of every sector (1-10)
    // so Heavy_Metal.mp3 and the warning banner sync crisply right as the final assault starts.
    if (
      this.mode !== 'endless' &&
      !this.level.isTutorial &&
      waveIndex === this.level.waves.length - 1 &&
      this.bossWarningTimer <= 0
    ) {
      this.bossWarningName = waveDef.label || 'Final Wave';
      this.bossWarningRole = 'Final Assault — Hold the Line';
      this.bossWarningTimer = 2.2;
      this.audio.playBossWarning();
    }

    const bal = computeWaveBalance(this.level, waveIndex, this.mode);
    let addedCount = 0;

    let groupIdx = 0;
    for (const group of waveDef.groups) {
      const spawnIndices =
        group.spawnNodeIds && group.spawnNodeIds.length > 0
          ? group.spawnNodeIds
              .map((id) => this.graph.nodeIndexById[id])
              .filter((idx) => idx !== undefined)
          : [...this.graph.spawnNodeIndices];

      const def = ENEMY_BY_ID[group.enemyType];
      // Preserve authored boss counts (never round 1 boss up to 2 on Hardcore)
      const totalCount = def?.isBoss
        ? Math.max(1, group.count)
        : Math.max(1, Math.round(group.count * bal.countMult));
      const interval = Math.max(0.012, group.spawnInterval / bal.spawnRateMult);
      addedCount += totalCount;

      this.activeStreams.push({
        enemyType: group.enemyType,
        remaining: totalCount,
        spawnInterval: interval,
        timer: def?.isBoss ? Math.max(group.delay, 2.0) : group.delay,
        spawnNodeIndices: spawnIndices,
        spawnCursor: 0,
        squadOffset: (waveIndex * 3 + groupIdx) & 3,
        hpMult: bal.hpMult,
        speedMult: bal.speedMult,
        killRewardMult: bal.killRewardMult,
        armorBonus: bal.armorBonus,
        bossWarningEmitted: false,
      });
      groupIdx++;
    }

    this.currentWaveTotalEnemies = Math.max(1, addedCount + prevRemaining + prevAlive);
    this.currentWaveProgressPeak = 0;
  }

  // -------------------------------------------------------------------------
  // Main Loop (Fixed-Timestep Substepping + Clamped dt)
  // -------------------------------------------------------------------------

  private loop = (now: number): void => {
    if (this.destroyed || this.screen === 'title') {
      this.rafId = 0;
      return;
    }
    this.rafId = requestAnimationFrame(this.loop);

    // Drift-compensated Battery Saver / FPS Cap gate:
    // Prevents non-60Hz desktop displays (e.g. 75Hz = 13.33ms vsync) from quantizing down
    // to 37.5 FPS while preserving exact wall-clock rawDt for 100% gameplay parity.
    const pacedElapsedMs = now - this.lastPacedFrameTime;
    if (!shouldRenderFrame(pacedElapsedMs, this.settings.fpsCap)) {
      return;
    }

    const elapsedMs = now - this.lastFrameTime;
    const rawDt = Math.min(Math.max(elapsedMs / 1000, 0), 0.05);
    this.lastFrameTime = now;
    const targetIntervalMs = 1000 / Math.max(30, this.settings.fpsCap);
    if (pacedElapsedMs > targetIntervalMs * 2.5 || pacedElapsedMs < targetIntervalMs) {
      this.lastPacedFrameTime = now;
    } else {
      this.lastPacedFrameTime += targetIntervalMs;
    }

    this.fpsFrames++;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.45) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsTimer);
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    if (this.rejectedFlashTimer > 0) {
      this.rejectedFlashTimer = Math.max(0, this.rejectedFlashTimer - rawDt);
    }
    if (this.setupRejectedTimer > 0) {
      this.setupRejectedTimer = Math.max(0, this.setupRejectedTimer - rawDt);
      if (this.setupRejectedTimer === 0) {
        this.setupRejectedEdgeId = null;
        this.setupRejectedMessage = null;
      }
    }
    if (this.baseHitFlash > 0) {
      this.baseHitFlash = Math.max(0, this.baseHitFlash - rawDt);
    }
    if (this.shakeTrauma > 0) {
      this.shakeTrauma = Math.max(0, this.shakeTrauma - rawDt * 2.8);
    }

    if (this.screen === 'playing' || this.attractMode) {
      if (this.screen === 'playing' && this.callWaveCooldown > 0) {
        const prevCeil = Math.ceil(this.callWaveCooldown);
        this.callWaveCooldown = Math.max(0, this.callWaveCooldown - rawDt);
        if (Math.ceil(this.callWaveCooldown) !== prevCeil) {
          this.emitHud(true);
        }
      }
      if (this.screen === 'playing' && this.bossWarningTimer > 0) {
        this.bossWarningTimer = Math.max(0, this.bossWarningTimer - rawDt);
        if (this.bossWarningTimer === 0) {
          this.bossWarningName = null;
          this.bossWarningRole = '';
        }
      }
      this.floatingTexts.step(rawDt);
      if (this.hitstopTimer > 0 && !this.attractMode) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      } else {
        const plan = computeSimulationSubsteps(rawDt, this.speed, this.attractMode);
        for (let s = 0; s < plan.count; s++) {
          this.stepSimulation(plan.stepDt);
          // Immediately halt remaining substeps if auto-pause, defeat, or victory occurred
          if (!this.attractMode && this.screen !== 'playing') {
            break;
          }
        }
      }
    }

    this.render();

    this.hudEmitTimer += rawDt;
    if (this.hudEmitTimer >= 0.1) {
      this.hudEmitTimer = 0;
      if (this.pendingPlacement) {
        this.revalidatePendingPlacement(false);
      }
      if (this.inspectedTowerId !== null) {
        this.emitInspector(true);
      }
      this.emitHud(false);
    }
  };

  private stepSimulation(dt: number): void {
    this.visualTime += dt;

    // Zero-GC Dynamic Horde Pathing heat decay + active trap lure refresh + throttled route refresh
    decayHordeHeatField(this.heatField, dt);
    this.refreshLureHeat();
    this.routeHeatRefreshTimer += dt;
    if (this.routeHeatRefreshTimer >= ROUTE_HEAT_REFRESH_INTERVAL) {
      this.routeHeatRefreshTimer = 0;
      refreshRouteTableWeightsInPlace(this.graph, this.routeTable, this.heatField);
    }

    if (this.attractMode) {
      this.attractSpawnTimer -= dt;
      if (this.attractSpawnTimer <= 0 && this.enemies.aliveCount < 160) {
        this.attractSpawnTimer = 0.09;
        const r = this.nextSeed();
        const type: EnemyArchetype =
          r % 23 === 0
            ? 'field_medic'
            : r % 19 === 0
              ? 'riot_shielder'
              : r % 13 === 0
                ? 'armored_brute'
                : r % 9 === 0
                  ? 'hazmat'
                  : r % 4 === 0
                    ? 'sprinter'
                    : 'shambler';
        const spawnIdx =
          this.graph.spawnNodeIndices[r % this.graph.spawnNodeIndices.length];
        this.spawnEnemyOnGraph(type, spawnIdx, 1.15, 1.0, 1.0, 0, r & 3);
      }
    } else if (!this.isPrepPhase) {
      this.elapsedSeconds += dt;
      const hasMoreWaves =
        this.mode === 'endless' || this.currentWaveIdx < this.level.waves.length;

      for (let i = this.activeStreams.length - 1; i >= 0; i--) {
        const s = this.activeStreams[i];
        s.timer -= dt;
        const sDef = ENEMY_BY_ID[s.enemyType];
        if (sDef?.isBoss && !s.bossWarningEmitted && s.remaining > 0 && s.timer <= 2.0) {
          s.bossWarningEmitted = true;
          this.bossWarningName = sDef.name;
          this.bossWarningRole = sDef.trait;
          this.bossWarningTimer = 2.2;
          this.audio.playBossWarning();
          this.emitHud(true);
        }
        while (s.timer <= 0 && s.remaining > 0) {
          const spawnNodeIdx =
            s.spawnNodeIndices[s.spawnCursor % s.spawnNodeIndices.length];
          // Rotate deterministic squad lane preference every sub-group of 4 enemies
          // so waves split into readable parallel streams across 2-4 lanes
          const squadBias = (s.squadOffset + (s.spawnCursor >> 2)) & 3;
          s.spawnCursor++;
          this.spawnEnemyOnGraph(
            s.enemyType,
            spawnNodeIdx,
            s.hpMult,
            s.speedMult,
            s.killRewardMult,
            s.armorBonus,
            squadBias
          );
          s.remaining--;
          s.timer += s.spawnInterval;
          if (!this.attractMode && this.screen !== 'playing') {
            break;
          }
        }
        if (s.remaining <= 0) {
          this.activeStreams.splice(i, 1);
        }
        if (!this.attractMode && this.screen !== 'playing') {
          break;
        }
      }

      // Explicitly track when ALL authored waves have finished spawning
      this.spawningComplete =
        this.mode !== 'endless' &&
        this.currentWaveIdx >= this.level.waves.length &&
        this.activeStreams.length === 0;

      // Freeze immediately on the exact tick a First-Seen Enemy Alert auto-paused
      if (this.screen !== 'playing') {
        return;
      }

      // Auto-Wave Breather when current wave is cleared and AUTO: ON (never auto-fires during guided Bootcamp)
      if (this.currentWaveIdx > 0 && hasMoreWaves && this.waitingBetweenWaves) {
        if (this.autoWave && !this.level.isTutorial) {
          this.nextWaveCountdown = Math.max(0, this.nextWaveCountdown - dt);
          if (this.nextWaveCountdown <= 0) {
            this.waitingBetweenWaves = false;
            this.launchWave(this.currentWaveIdx);
            this.audio.playWaveStart();
            this.emitHud(true);
          }
        } else {
          this.nextWaveCountdown = 0;
        }
      }
    }

    this.stepEnemies(dt);
    // Abort immediately if base breach froze the simulation into Defeat
    if (!this.attractMode && this.screen !== 'playing') {
      return;
    }

    this.stepTurrets(dt);
    this.stepTurretVisuals(dt);
    this.stepProjectiles(dt);
    this.stepParticles(dt);

    if (this.enemies.aliveCount > this.peakSwarm) {
      this.peakSwarm = this.enemies.aliveCount;
    }

    if (!this.attractMode && !this.isPrepPhase && this.currentWaveIdx > 0) {
      this.computeCurrentWaveProgress();
    }

    if (
      !this.attractMode &&
      this.screen === 'playing' &&
      this.baseHp > 0 &&
      this.currentWaveIdx > 0 &&
      this.activeStreams.length === 0 &&
      this.enemies.aliveCount === 0
    ) {
      const hasMoreWaves =
        this.mode === 'endless' || this.currentWaveIdx < this.level.waves.length;
      if (this.waveClearAwardedForWave < this.currentWaveIdx) {
        this.awardWaveClearBonusIfEligible(hasMoreWaves);
        if (this.level.isTutorial && hasMoreWaves) {
          this.ensureBootcampSupplyStipend(this.currentWaveIdx);
        }
      }
      if (hasMoreWaves && !this.waitingBetweenWaves) {
        this.waitingBetweenWaves = true;
        this.currentWaveProgressPeak = 1;
        if (this.level.isTutorial) {
          this.callWaveCooldown = 0;
        }
        this.nextWaveCountdown =
          this.autoWave && !this.level.isTutorial ? AUTO_WAVE_BREATHER_SECONDS : 0;
        this.emitHud(true);
      }
    }

    // Strict Final Wave Clear Condition: ONLY trigger Victory when ALL waves have finished
    // spawning (spawningComplete === true) AND zero enemies remain active on the field (baseHp > 0).
    if (
      shouldTriggerVictory({
        attractMode: this.attractMode,
        screen: this.screen,
        mode: this.mode,
        spawningComplete: this.spawningComplete,
        aliveEnemies: this.enemies.aliveCount,
        activeEnemies: this.enemies.activeCount,
        baseHp: this.baseHp,
      })
    ) {
      this.finishRun(true);
    }
  }

  private spawnEnemyOnGraph(
    archetype: EnemyArchetype,
    spawnNodeIdx: number,
    hpMult: number,
    speedMult: number,
    killRewardMult = 1.0,
    armorBonus = 0,
    squadBias = 0
  ): void {
    const idx = this.enemies.allocate();
    if (idx === -1) return;

    const code = ENEMY_TYPE_CODE[archetype];
    const def = ENEMY_BY_ID[archetype];
    const baseStats = ENEMY_STATS[code];
    const seed = this.nextSeed();
    const edgeOpt = pickNextDirectedEdge(
      this.routeTable,
      spawnNodeIdx,
      seed,
      squadBias
    );
    if (!edgeOpt) {
      this.enemies.release(idx);
      return;
    }

    const edge = this.graph.edges[edgeOpt.edgeIdx];
    const laneJitter = def.isBoss ? 0 : ((seed % 21) - 10) * 1.15;
    const speedJitter = def.isBoss ? 1 : 0.94 + (seed % 13) / 100;
    const sx = edgeOpt.forward ? edge.ax : edge.bx;
    const sy = edgeOpt.forward ? edge.ay : edge.by;

    this.enemies.type[idx] = code;
    this.enemies.isBoss[idx] = def.isBoss ? 1 : 0;
    this.enemies.hp[idx] = baseStats.hp * hpMult;
    this.enemies.maxHp[idx] = baseStats.hp * hpMult;
    this.enemies.armor[idx] = Math.min(0.78, baseStats.armor + armorBonus);
    this.enemies.flatArmor[idx] =
      baseStats.flatArmor +
      (armorBonus > 0 && baseStats.flatArmor > 0 ? Math.round(armorBonus * 15) : 0);
    this.enemies.burnResistance[idx] = baseStats.burnResistance;
    this.enemies.frontalReduction[idx] = baseStats.frontalReduction;
    this.enemies.baseSpeed[idx] = baseStats.speed * speedMult * speedJitter;
    this.enemies.bounty[idx] = baseStats.bounty * killRewardMult;
    this.enemies.baseDamage[idx] = baseStats.baseDamage;
    this.enemies.radius[idx] = def.isBoss
      ? baseStats.radius
      : baseStats.radius * (0.94 + (seed % 7) * 0.02);
    this.enemies.seed[idx] = seed;
    this.enemies.squadBias[idx] = squadBias & 3;
    this.enemies.reactiveHitCap[idx] = baseStats.reactiveHitCap;
    this.enemies.burrowed[idx] = 0;
    this.enemies.burrowTimer[idx] = archetype === 'tunnel_burrower' ? (def.burrowInterval ?? 4.5) * 0.45 : 0;
    this.enemies.empSilenceTimer[idx] = 0;

    if (archetype === 'siphon_leech') {
      const startShield = (def.siphonShieldAmount ?? 85) * hpMult;
      this.enemies.bioShieldHp[idx] = startShield;
      this.enemies.bioShieldMaxHp[idx] = startShield;
      this.enemies.bioShieldTimer[idx] = 8.0;
    }

    if (def.healInterval && def.healInterval > 0) {
      this.enemies.abilityTimer[idx] = def.healInterval * 0.55;
    } else if (def.siphonInterval && def.siphonInterval > 0) {
      this.enemies.abilityTimer[idx] = def.siphonInterval * 0.6;
    } else if (def.abilityInterval && def.abilityInterval > 0) {
      this.enemies.abilityTimer[idx] = def.abilityInterval * 0.45;
    }

    this.enemies.edgeIdx[idx] = edgeOpt.edgeIdx;
    this.enemies.edgeForward[idx] = edgeOpt.forward ? 1 : 0;
    this.enemies.edgeProgress[idx] = 0;
    this.enemies.laneOffset[idx] = laneJitter;
    this.enemies.x[idx] = sx + edge.nx * laneJitter;
    this.enemies.y[idx] = sy + edge.ny * laneJitter;
    this.enemies.angle[idx] = Math.atan2(
      edgeOpt.forward ? edge.uy : -edge.uy,
      edgeOpt.forward ? edge.ux : -edge.ux
    );
    this.enemies.distToBase[idx] =
      this.routeTable.distToBase[edgeOpt.targetNodeIdx] + edge.length;

    if (def.isBoss && !this.attractMode) {
      this.callbacks.onToast(`BOSS INCOMING: ${def.name}`, 'error');
    }

    // First-Seen Enemy Alert: immediately auto-pause & notify React encyclopedia
    if (!def.isMinion && !this.attractMode && !this.level.isTutorial && !this.seenEnemiesSet.has(archetype)) {
      this.seenEnemiesSet.add(archetype);
      this.saveSnapshot = markEnemySeenInSave(this.saveSnapshot, archetype);
      this.setPaused(true);
      this.callbacks.onFirstSeenEnemy(archetype, this.saveSnapshot);
    }
  }

  /**
   * Spawns a boss-summoned minion slightly behind its parent on the exact active graph edge.
   * Counts directly toward aliveCount so victory waits until every minion is eliminated.
   */
  private spawnMinionNearEnemy(
    parentIdx: number,
    archetype: EnemyArchetype,
    offsetBack: number,
    hpMult: number,
    speedMult: number,
    armorBonus: number
  ): void {
    const idx = this.enemies.allocate();
    if (idx === -1) return;

    const pool = this.enemies;
    const code = ENEMY_TYPE_CODE[archetype];
    const def = ENEMY_BY_ID[archetype];
    const baseStats = ENEMY_STATS[code];
    const seed = this.nextSeed();

    const eIdx = pool.edgeIdx[parentIdx];
    const edge = this.graph.edges[eIdx];
    const forward = pool.edgeForward[parentIdx] === 1;
    const prog = Math.max(0, pool.edgeProgress[parentIdx] - offsetBack);
    const laneJitter = ((seed % 21) - 10) * 1.1;
    const t = edge.length > 0 ? prog / edge.length : 0;
    const baseX = forward
      ? edge.ax + (edge.bx - edge.ax) * t
      : edge.bx + (edge.ax - edge.bx) * t;
    const baseY = forward
      ? edge.ay + (edge.by - edge.ay) * t
      : edge.by + (edge.ay - edge.by) * t;
    const wx = baseX + edge.nx * laneJitter;
    const wy = baseY + edge.ny * laneJitter;
    const targetNodeIdx = forward ? edge.toIdx : edge.fromIdx;

    pool.type[idx] = code;
    pool.isBoss[idx] = 0;
    pool.hp[idx] = baseStats.hp * hpMult;
    pool.maxHp[idx] = baseStats.hp * hpMult;
    pool.armor[idx] = Math.min(0.78, baseStats.armor + armorBonus);
    pool.flatArmor[idx] = baseStats.flatArmor;
    pool.burnResistance[idx] = baseStats.burnResistance;
    pool.frontalReduction[idx] = baseStats.frontalReduction;
    pool.baseSpeed[idx] = baseStats.speed * speedMult * (0.95 + (seed % 11) / 100);
    pool.bounty[idx] = Math.max(1, baseStats.bounty * 0.5);
    pool.baseDamage[idx] = baseStats.baseDamage;
    pool.radius[idx] = baseStats.radius * (0.94 + (seed % 7) * 0.02);
    pool.seed[idx] = seed;
    pool.squadBias[idx] = pool.squadBias[parentIdx];
    pool.reactiveHitCap[idx] = baseStats.reactiveHitCap;
    pool.burrowed[idx] = 0;
    pool.burrowTimer[idx] = 0;
    pool.empSilenceTimer[idx] = 0;

    pool.edgeIdx[idx] = eIdx;
    pool.edgeForward[idx] = forward ? 1 : 0;
    pool.edgeProgress[idx] = prog;
    pool.laneOffset[idx] = laneJitter;
    pool.x[idx] = wx;
    pool.y[idx] = wy;
    pool.angle[idx] = pool.angle[parentIdx];
    pool.distToBase[idx] =
      this.routeTable.distToBase[targetNodeIdx] + Math.max(0, edge.length - prog);

    this.spatialGrid.insert(idx, wx, wy);

    if (!def.isMinion && !this.attractMode && !this.level.isTutorial && !this.seenEnemiesSet.has(archetype)) {
      this.seenEnemiesSet.add(archetype);
      this.saveSnapshot = markEnemySeenInSave(this.saveSnapshot, archetype);
      this.setPaused(true);
      this.callbacks.onFirstSeenEnemy(archetype, this.saveSnapshot);
    }
  }

  private rerouteActiveEnemiesAfterMazeChange(): void {
    const pool = this.enemies;
    const edges = this.graph.edges;
    const distTable = this.routeTable.distToBase;
    const blockedMask = this.routeTable.blockedEdgeMask;

    for (let k = 0; k < pool.activeCount; k++) {
      const idx = pool.activeList[k];
      if (pool.koTimer[idx] > 0) continue;
      const eIdx = pool.edgeIdx[idx];
      const edge = edges[eIdx];
      const forward = pool.edgeForward[idx] === 1;
      const targetNode = forward ? edge.toIdx : edge.fromIdx;
      const originNode = forward ? edge.fromIdx : edge.toIdx;

      const isBlocked = blockedMask[eIdx] === 1;
      const targetDist = distTable[targetNode];
      const originDist = distTable[originNode];

      if (isBlocked || !Number.isFinite(targetDist) || originDist + 10 < targetDist) {
        if (Number.isFinite(originDist)) {
          pool.edgeForward[idx] = forward ? 0 : 1;
          pool.edgeProgress[idx] = Math.max(0, edge.length - pool.edgeProgress[idx]);
          pool.angle[idx] = Math.atan2(
            forward ? -edge.uy : edge.uy,
            forward ? -edge.ux : edge.ux
          );
          pool.distToBase[idx] = originDist + (edge.length - pool.edgeProgress[idx]);
        }
      } else {
        pool.distToBase[idx] = targetDist + Math.max(0, edge.length - pool.edgeProgress[idx]);
      }
    }
  }

  private stepEnemies(dt: number): void {
    const pool = this.enemies;
    const edges = this.graph.edges;
    const nodes = this.graph.nodes;
    const distTable = this.routeTable.distToBase;

    this.spatialGrid.clear();

    for (let k = pool.activeCount - 1; k >= 0; k--) {
      const idx = pool.activeList[k];

      if (pool.koTimer[idx] > 0) {
        pool.koTimer[idx] -= dt;
        if (pool.koTimer[idx] <= 0) {
          pool.release(idx);
        }
        continue;
      }

      if (pool.hitFlash[idx] > 0) {
        pool.hitFlash[idx] = Math.max(0, pool.hitFlash[idx] - dt);
      }
      if (pool.heavyFlash[idx] > 0) {
        pool.heavyFlash[idx] = Math.max(0, pool.heavyFlash[idx] - dt);
      }

      // Zero-GC Status Effect Timers
      if (pool.burnTimer[idx] > 0) {
        const burnDt = Math.min(dt, pool.burnTimer[idx]);
        pool.burnTimer[idx] -= dt;
        const dps = pool.burnDps[idx];
        if (pool.burnTimer[idx] <= 0) {
          pool.burnTimer[idx] = 0;
          pool.burnDps[idx] = 0;
        }
        if (dps > 0 && burnDt > 0) {
          this.applyDamageToEnemy(idx, dps * burnDt, 1, null, {
            isBurnTick: true,
            isFireDamage: true,
            isAoE: true,
            tickDt: burnDt,
          });
          if (pool.active[idx] === 0 || pool.koTimer[idx] > 0) {
            continue;
          }
        }
      }

      if (pool.slowTimer[idx] > 0) {
        pool.slowTimer[idx] -= dt;
        if (pool.slowTimer[idx] <= 0) {
          pool.slowTimer[idx] = 0;
          pool.slowFactor[idx] = 0;
        }
      }

      if (pool.shredTimer[idx] > 0) {
        pool.shredTimer[idx] -= dt;
        if (pool.shredTimer[idx] <= 0) {
          pool.shredTimer[idx] = 0;
          pool.shredAmount[idx] = 0;
        }
      }

      if (pool.stunTimer[idx] > 0) {
        pool.stunTimer[idx] -= dt;
        if (pool.stunTimer[idx] <= 0) {
          pool.stunTimer[idx] = 0;
        }
      }

      if (pool.empSilenceTimer[idx] > 0) {
        pool.empSilenceTimer[idx] = Math.max(0, pool.empSilenceTimer[idx] - dt);
      }

      if (pool.type[idx] === ENEMY_TYPE_CODE.tunnel_burrower && pool.stunTimer[idx] <= 0 && pool.empSilenceTimer[idx] <= 0) {
        if (pool.distToBase[idx] <= 110) {
          pool.burrowed[idx] = 0;
          pool.burrowTimer[idx] = 99;
        } else {
          const burrowDef = ENEMY_BY_CODE[ENEMY_TYPE_CODE.tunnel_burrower];
          pool.burrowTimer[idx] -= dt;
          if (pool.burrowTimer[idx] <= 0) {
            if (pool.burrowed[idx] === 0) {
              pool.burrowed[idx] = 1;
              pool.burrowTimer[idx] = burrowDef?.burrowDuration ?? 2.6;
              this.particles.spawn(PARTICLE_RING, pool.x[idx], pool.y[idx], 0, 0, 0.28, 22, 19);
            } else {
              pool.burrowed[idx] = 0;
              pool.burrowTimer[idx] = burrowDef?.burrowInterval ?? 4.5;
              this.particles.spawn(PARTICLE_RING, pool.x[idx], pool.y[idx], 0, 0, 0.28, 22, 19);
            }
          }
        }
      }

      if (pool.rallyTimer[idx] > 0) {
        pool.rallyTimer[idx] -= dt;
        if (pool.rallyTimer[idx] <= 0) {
          pool.rallyTimer[idx] = 0;
          pool.rallyMult[idx] = 1;
        }
      }

      if (pool.bioShieldTimer[idx] > 0) {
        pool.bioShieldTimer[idx] -= dt;
        if (pool.bioShieldTimer[idx] <= 0) {
          pool.bioShieldTimer[idx] = 0;
          pool.bioShieldHp[idx] = 0;
        }
      }

      if (pool.markTimer[idx] > 0) {
        pool.markTimer[idx] -= dt;
        if (pool.markTimer[idx] <= 0) {
          pool.markTimer[idx] = 0;
          pool.markBonus[idx] = 0;
        }
      }

      if (pool.vulnTimer[idx] > 0) {
        pool.vulnTimer[idx] -= dt;
        if (pool.vulnTimer[idx] <= 0) {
          pool.vulnTimer[idx] = 0;
          pool.vulnBonus[idx] = 0;
        }
      }

      if (pool.spikeStaggerCd[idx] > 0) {
        pool.spikeStaggerCd[idx] = Math.max(0, pool.spikeStaggerCd[idx] - dt);
      }

      if (pool.acidBurstCooldown[idx] > 0) {
        pool.acidBurstCooldown[idx] = Math.max(0, pool.acidBurstCooldown[idx] - dt);
      }

      if (pool.acidTimer[idx] > 0) {
        const acidDt = Math.min(dt, pool.acidTimer[idx]);
        pool.acidTimer[idx] -= dt;
        const aDps = pool.acidDps[idx];
        const aDepth = pool.acidChainDepth[idx];
        if (pool.acidTimer[idx] <= 0) {
          pool.acidTimer[idx] = 0;
          pool.acidDps[idx] = 0;
          pool.acidChainDepth[idx] = 0;
        }
        if (aDps > 0 && acidDt > 0) {
          this.applyDamageToEnemy(idx, aDps * acidDt, 0.85, null, {
            isBurnTick: true,
            isAoE: true,
            sourceArchetype: 'acid',
            synergyDepth: aDepth >= ACID_BURST_MAX_CHAIN_DEPTH ? 1 : 0,
            tickDt: acidDt,
          });
          if (pool.active[idx] === 0 || pool.koTimer[idx] > 0) {
            continue;
          }
        }
      }

      // Active Barricade Lane Hazards (Branch A: Spike Strip, Branch B: Slime Strip)
      const hazEdgeIdx = pool.edgeIdx[idx];
      if (pool.burrowed[idx] === 0 && hazEdgeIdx >= 0 && hazEdgeIdx < this.edgeHazardKind.length) {
        const hazKind = this.edgeHazardKind[hazEdgeIdx];
        const enemyCoreR = getEnemyCombatHitboxRadius(pool.radius[idx]);
        if (
          hazKind > 0 &&
          Math.abs(pool.laneOffset[idx]) <= LANE_HAZARD_CORE_HALF_WIDTH + enemyCoreR
        ) {
          const hazTowerId = this.edgeHazardTowerId[hazEdgeIdx];
          const hazTower = hazTowerId > 0 ? this.findTowerByInstanceId(hazTowerId) : null;
          if (hazTower && hazTower.barricadeBranch) {
            const bs = resolveBarricadeBranchStats(
              hazTower.barricadeBranch,
              hazTower.barricadeTier
            );
            if (hazKind === 1 && bs.spikeDps > 0) {
              if (
                bs.spikeStaggerDuration > 0 &&
                pool.spikeStaggerCd[idx] <= 0 &&
                (pool.isBoss[idx] === 1 || pool.armor[idx] >= 0.25)
              ) {
                pool.stunTimer[idx] = Math.max(
                  pool.stunTimer[idx],
                  pool.isBoss[idx] === 1 ? bs.spikeStaggerDuration * 0.65 : bs.spikeStaggerDuration
                );
                pool.spikeStaggerCd[idx] = bs.spikeStaggerCooldown;
              }
              this.applyDamageToEnemy(idx, bs.spikeDps * dt, bs.spikeArmorPierce, hazTower, {
                isBurnTick: true,
                isAoE: true,
                sourceArchetype: 'barricade',
                tickDt: dt,
              });
              if (pool.active[idx] === 0 || pool.koTimer[idx] > 0) {
                continue;
              }
            } else if (hazKind === 2 && bs.slimeSlowFactor > 0) {
              pool.slowTimer[idx] = Math.max(pool.slowTimer[idx], bs.slimeSlowDuration);
              pool.slowFactor[idx] = Math.max(pool.slowFactor[idx], bs.slimeSlowFactor);
              if (bs.slimeVulnBonus > 0) {
                pool.vulnTimer[idx] = Math.max(pool.vulnTimer[idx], 2.5);
                pool.vulnBonus[idx] = Math.max(pool.vulnBonus[idx], bs.slimeVulnBonus);
              }
            }
          }
        }
      }

      const baseEffSpeed = computeEffectiveMoveSpeed(
        pool.baseSpeed[idx],
        pool.slowTimer[idx],
        pool.slowFactor[idx],
        pool.stunTimer[idx],
        pool.rallyTimer[idx],
        pool.rallyMult[idx],
        pool.isBoss[idx] === 1
      );
      const speed = pool.burrowed[idx] === 1 ? baseEffSpeed * 1.15 : baseEffSpeed;

      if (speed <= 0) {
        // Stunned in place — still targetable in spatial grid
        this.spatialGrid.insert(idx, pool.x[idx], pool.y[idx]);
        continue;
      }

      let eIdx = pool.edgeIdx[idx];
      let edge = edges[eIdx];
      let forward = pool.edgeForward[idx] === 1;
      let prog = pool.edgeProgress[idx] + speed * dt;
      let reachedBase = false;

      let hops = 0;
      while (prog >= edge.length && hops < 4) {
        prog -= edge.length;
        const arrivedNodeIdx = forward ? edge.toIdx : edge.fromIdx;
        if (nodes[arrivedNodeIdx].kind === 'base') {
          reachedBase = true;
          break;
        }
        const nextOpt = pickNextDirectedEdge(
          this.routeTable,
          arrivedNodeIdx,
          pool.seed[idx] + hops * 7,
          pool.squadBias[idx]
        );
        if (!nextOpt) {
          reachedBase = true;
          break;
        }
        eIdx = nextOpt.edgeIdx;
        edge = edges[eIdx];
        forward = nextOpt.forward;
        hops++;
      }

      if (reachedBase) {
        const dmg = pool.baseDamage[idx];
        pool.release(idx);
        if (!this.attractMode && this.screen === 'playing') {
          if (this.level.isTutorial) {
            const nextHp = this.baseHp - dmg;
            this.baseHp = Math.max(1, nextHp);
            this.baseHitFlash = 0.25;
            if (this.settings.screenShake) {
              this.shakeTrauma = Math.min(0.45, this.shakeTrauma + 0.16);
            }
            this.audio.playBaseHit();
            this.haptics.leak();
            const nowMs = performance.now();
            if (nextHp <= 0 && nowMs - this.lastTutorialSafetyToastMs > 4500) {
              this.lastTutorialSafetyToastMs = nowMs;
              this.callbacks.onToast('Bootcamp Safety Net — Base Core reinforced!', 'info');
            }
          } else {
            this.baseHp = Math.max(0, this.baseHp - dmg);
            this.baseHitFlash = 0.35;
            if (this.settings.screenShake) {
              this.shakeTrauma = Math.min(0.9, this.shakeTrauma + 0.38);
            }
            this.audio.playBaseHit();
            this.haptics.leak();
            if (this.baseHp <= 0) {
              // Freeze simulation cleanly and display dedicated BASE BREACHED Defeat Overlay
              this.baseHp = 0;
              this.speed = 0;
              this.audio.playDefeat();
              this.finishRun(false);
              return;
            }
          }
        }
        continue;
      }

      pool.edgeIdx[idx] = eIdx;
      pool.edgeForward[idx] = forward ? 1 : 0;
      pool.edgeProgress[idx] = prog;
      // Gently reinforce Horde Trail heat along actively traversed edges
      boostTrailHeat(this.heatField, eIdx, TRAIL_HEAT_STEP_RATE * dt);

      const t = prog / edge.length;
      const dir = forward ? 1 : -1;
      const baseX = forward
        ? edge.ax + (edge.bx - edge.ax) * t
        : edge.bx + (edge.ax - edge.bx) * t;
      const baseY = forward
        ? edge.ay + (edge.by - edge.ay) * t
        : edge.by + (edge.ay - edge.by) * t;

      const offset = pool.laneOffset[idx];
      const wx = baseX + edge.nx * offset;
      const wy = baseY + edge.ny * offset;

      pool.x[idx] = wx;
      pool.y[idx] = wy;
      pool.angle[idx] = Math.atan2(edge.uy * dir, edge.ux * dir);

      const targetNodeIdx = forward ? edge.toIdx : edge.fromIdx;
      pool.distToBase[idx] = distTable[targetNodeIdx] + (edge.length - prog);

      this.spatialGrid.insert(idx, wx, wy);
    }

    // Second lightweight pass: Field Medic heal pulse & Boss active abilities
    const bal = computeWaveBalance(
      this.level,
      Math.max(0, this.currentWaveIdx - 1),
      this.mode
    );
    const snapshotCount = pool.activeCount;
    const siphonCode = ENEMY_TYPE_CODE.siphon_leech;
    for (let k = snapshotCount - 1; k >= 0; k--) {
      const idx = pool.activeList[k];
      if (pool.koTimer[idx] > 0 || pool.stunTimer[idx] > 0 || pool.empSilenceTimer[idx] > 0) continue;

      const code = pool.type[idx];
      // Field Medic (5), Breach Commander (7), Hazmat Siege-Walker (8), Siphon Leech (12)
      if (code !== 5 && code !== 7 && code !== 8 && code !== siphonCode) continue;

      const def = ENEMY_BY_CODE[code];
      if (!def) continue;
      const wx = pool.x[idx];
      const wy = pool.y[idx];

      if (code === 5 && def.healInterval && def.healRadius && def.healAmount) {
        pool.abilityTimer[idx] -= dt;
        if (pool.abilityTimer[idx] <= 0) {
          pool.abilityTimer[idx] = def.healInterval;
          const nearbyCount = this.spatialGrid.queryRadius(
            wx,
            wy,
            def.healRadius,
            pool,
            this.queryBuf
          );
          let healedAny = false;
          for (let i = 0; i < nearbyCount; i++) {
            const ally = this.queryBuf[i];
            if (pool.hp[ally] < pool.maxHp[ally]) {
              pool.hp[ally] = Math.min(pool.maxHp[ally], pool.hp[ally] + def.healAmount);
              healedAny = true;
            }
          }
          if (healedAny || nearbyCount > 1) {
            this.particles.spawn(PARTICLE_RING, wx, wy, 0, 0, 0.36, def.healRadius, 7);
          }
        }
      } else if (code === 7 && def.abilityInterval) {
        // Breach Commander: Rally Pulse + Sprinter Squad Deployment
        pool.abilityTimer[idx] -= dt;
        if (pool.abilityTimer[idx] <= 0) {
          pool.abilityTimer[idx] = def.abilityInterval;
          const rallyRadius = def.rallyRadius ?? 145;
          const rallyDur = def.rallyDuration ?? 3.6;
          const rallyMult = def.rallySpeedMult ?? 1.38;
          const nearbyCount = this.spatialGrid.queryRadius(
            wx,
            wy,
            rallyRadius,
            pool,
            this.queryBuf
          );
          for (let i = 0; i < nearbyCount; i++) {
            const ally = this.queryBuf[i];
            pool.rallyTimer[ally] = Math.max(pool.rallyTimer[ally], rallyDur);
            pool.rallyMult[ally] = Math.max(pool.rallyMult[ally], rallyMult);
          }
          this.particles.spawn(PARTICLE_RING, wx, wy, 0, 0, 0.42, rallyRadius, 8);

          const summonCount = def.spawnMinionCount ?? 4;
          const summonType = def.spawnMinionType ?? 'sprinter';
          for (let m = 0; m < summonCount; m++) {
            this.spawnMinionNearEnemy(
              idx,
              summonType,
              14 + m * 10,
              bal.hpMult,
              bal.speedMult,
              bal.armorBonus
            );
          }
          if (!this.attractMode && this.screen !== 'playing') {
            return;
          }
        }
      } else if (code === 8) {
        // Hazmat Siege-Walker: Periodic Bio-Shield + <50% HP Hazmat Burst
        if (def.abilityInterval) {
          pool.abilityTimer[idx] -= dt;
          if (pool.abilityTimer[idx] <= 0) {
            pool.abilityTimer[idx] = def.abilityInterval;
            const scaleRatio = Math.max(1, pool.maxHp[idx] / def.hp);
            const shieldAmt = (def.bioShieldAmount ?? 550) * scaleRatio;
            pool.bioShieldHp[idx] = shieldAmt;
            pool.bioShieldMaxHp[idx] = shieldAmt;
            pool.bioShieldTimer[idx] = def.bioShieldDuration ?? 4.5;
            this.particles.spawn(PARTICLE_RING, wx, wy, 0, 0, 0.44, 58, 9);
          }
        }

        if (
          (pool.phaseFlags[idx] & 1) === 0 &&
          pool.hp[idx] <= pool.maxHp[idx] * 0.5
        ) {
          pool.phaseFlags[idx] |= 1;
          const burstCount = def.halfHpBurstCount ?? 6;
          const burstType = def.halfHpBurstType ?? 'hazmat';
          for (let m = 0; m < burstCount; m++) {
            this.spawnMinionNearEnemy(
              idx,
              burstType,
              12 + m * 9,
              bal.hpMult,
              bal.speedMult,
              bal.armorBonus
            );
          }
          this.particles.spawn(PARTICLE_RING, wx, wy, 0, 0, 0.48, 80, 9);
          if (!this.attractMode) {
            this.callbacks.onToast(
              'Siege-Walker breached 50% — 6 Hazmat deployed!',
              'error'
            );
          }
          if (!this.attractMode && this.screen !== 'playing') {
            return;
          }
        }
      } else if (code === siphonCode && def.siphonInterval && def.siphonHealAmount) {
        // Siphon Leech: Periodic Bio-Shield recharge + self-heal
        pool.abilityTimer[idx] -= dt;
        if (pool.abilityTimer[idx] <= 0) {
          pool.abilityTimer[idx] = def.siphonInterval;
          const scaleRatio = Math.max(1, pool.maxHp[idx] / def.hp);
          pool.hp[idx] = Math.min(pool.maxHp[idx], pool.hp[idx] + def.siphonHealAmount * scaleRatio);
          if (pool.bioShieldHp[idx] <= 0) {
            const shieldAmt = (def.siphonShieldAmount ?? 85) * scaleRatio;
            pool.bioShieldHp[idx] = shieldAmt;
            pool.bioShieldMaxHp[idx] = shieldAmt;
            pool.bioShieldTimer[idx] = 8.0;
          }
          this.particles.spawn(PARTICLE_RING, wx, wy, 0, 0, 0.34, 34, 18);
        }
      }
    }
  }

  private stepTurrets(dt: number): void {
    const mods = this.modifiers;
    const ex = this.enemies.x;
    const ey = this.enemies.y;
    const tallObs = this.tallObstacles;

    for (let s = 0; s < this.placedTowers.length; s++) {
      const st = this.placedTowers[s];
      const def = TOWER_BY_ID[st.towerId];
      if (!def) continue;

      if (def.archetype === 'barricade') {
        if (st.barricadeBranch === 'spotlight') {
          const bs = resolveBarricadeBranchStats('spotlight', st.barricadeTier);
          const sRange = bs.spotlightRange;
          const sCone = bs.spotlightConeAngleRad;
          const needsLos = tallObs.length > 0;
          if (st.spotlightLockedAngle !== null) {
            st.angle = st.spotlightLockedAngle;
          } else {
            const targetIdx = this.spatialGrid.findBestTarget(
              st.x,
              st.y,
              sRange,
              st.targetPriority,
              this.enemies,
              56,
              needsLos ? tallObs : undefined
            );
            if (targetIdx !== -1) {
              const desired = Math.atan2(ey[targetIdx] - st.y, ex[targetIdx] - st.x);
              const delta = normalizeAngleDelta(desired, st.angle);
              const maxTurn = dt * 4.5;
              st.angle += Math.max(-maxTurn, Math.min(maxTurn, delta));
            } else {
              st.angle += dt * 0.45;
            }
          }
          // Mark every visible enemy inside the spotlight vision cone
          st.cooldown -= dt;
          if (st.cooldown <= 0) {
            st.cooldown = 0.1;
            const candCount = this.spatialGrid.queryRadius(
              st.x,
              st.y,
              sRange,
              this.enemies,
              this.queryBuf
            );
            for (let i = 0; i < candCount; i++) {
              const eIdx = this.queryBuf[i];
              if (
                !isPointInRailgunCone(
                  st.x,
                  st.y,
                  st.angle,
                  sCone,
                  sRange,
                  ex[eIdx],
                  ey[eIdx]
                )
              ) {
                continue;
              }
              if (needsLos && !hasLineOfSight(st.x, st.y, ex[eIdx], ey[eIdx], tallObs)) {
                continue;
              }
              const spotlightJammed = this.isPositionSignalJammed(st.x, st.y);
              const jamPenalty = this.modifiers.relicJammerPenalty ?? SIGNAL_JAMMER_BONUS_PENALTY;
              const effMarkBonus =
                applySignalJammerToBuffBonus(bs.spotlightMarkBonus * 100, spotlightJammed, jamPenalty) / 100;
              this.enemies.markTimer[eIdx] = Math.max(this.enemies.markTimer[eIdx], 0.35);
              this.enemies.markBonus[eIdx] = Math.max(
                this.enemies.markBonus[eIdx],
                effMarkBonus
              );
              if (
                bs.spotlightShredAmount > 0 &&
                (this.enemies.isBoss[eIdx] === 1 || this.enemies.armor[eIdx] >= 0.25)
              ) {
                this.enemies.shredTimer[eIdx] = Math.max(this.enemies.shredTimer[eIdx], 1.5);
                this.enemies.shredAmount[eIdx] = Math.max(
                  this.enemies.shredAmount[eIdx],
                  bs.spotlightShredAmount
                );
              }
            }
          }
        }
        continue;
      }

      if (def.archetype === 'radar') {
        st.angle += dt * 1.4;
        continue;
      }

      if (st.recoil > 0) st.recoil = Math.max(0, st.recoil - dt * 6);
      if (st.flameVisualTimer > 0) st.flameVisualTimer = Math.max(0, st.flameVisualTimer - dt);
      if (st.rampDecayTimer > 0) {
        st.rampDecayTimer -= dt;
        if (st.rampDecayTimer <= 0) {
          st.rampStacks = 0;
          st.rampTargetIdx = -1;
        }
      }
      if (st.cooldown > 0) st.cooldown -= dt;

      // High-performance gate: NEVER run spatial or LOS queries until ready to fire!
      if (st.cooldown > 0) continue;

      const stats = resolveTowerCombatStats(def, st.trackRanks, mods);
      const extBuff = this.getTowerExternalBuffs(st);
      const effRange = def.archetype === 'mortar' ? stats.range : stats.range * extBuff.rangeMult;
      const effFireRate = Math.max(0.1, stats.fireRate * extBuff.fireRateMult);
      const effDamage = stats.damage * extBuff.damageMult;
      const effSplash = Math.max(20, stats.splashRadius);
      const effPierce = Math.min(1, stats.armorPierce + extBuff.armorPierceBonus);
      const needsLos = !def.ignoresLOS && tallObs.length > 0;
      const sx = st.x;
      const sy = st.y;

      // Cryo turret pulses radially whenever any visible enemy enters range
      if (def.archetype === 'cryo') {
        const cryoRadius = Math.max(20, stats.splashRadius * extBuff.rangeMult);
        const hitCount = this.spatialGrid.queryRadius(
          sx,
          sy,
          cryoRadius,
          this.enemies,
          this.queryBuf
        );
        if (hitCount > 0) {
          let affected = 0;
          for (let i = 0; i < hitCount; i++) {
            const eIdx = this.queryBuf[i];
            if (needsLos && !hasLineOfSight(sx, sy, ex[eIdx], ey[eIdx], tallObs)) {
              continue;
            }
            this.enemies.slowTimer[eIdx] = Math.max(
              this.enemies.slowTimer[eIdx],
              stats.slowDuration
            );
            this.enemies.slowFactor[eIdx] = Math.max(
              this.enemies.slowFactor[eIdx],
              stats.slowFactor
            );
            if (stats.shredAmount > 0 && stats.shredDuration > 0) {
              this.enemies.shredTimer[eIdx] = Math.max(
                this.enemies.shredTimer[eIdx],
                stats.shredDuration
              );
              this.enemies.shredAmount[eIdx] = Math.max(
                this.enemies.shredAmount[eIdx],
                stats.shredAmount
              );
            }
            if (stats.stunDuration > 0 && this.enemies.isBoss[eIdx] !== 1) {
              this.enemies.stunTimer[eIdx] = Math.max(
                this.enemies.stunTimer[eIdx],
                stats.stunDuration
              );
            }
            this.applyDamageToEnemy(eIdx, effDamage, effPierce, st, { isAoE: true });
            affected++;
          }
          if (affected > 0) {
            const pIdx = this.projectiles.allocate();
            if (pIdx !== -1) {
              this.projectiles.kind[pIdx] = PROJ_CRYO_RING;
              this.projectiles.x[pIdx] = sx;
              this.projectiles.y[pIdx] = sy;
              this.projectiles.splashRadius[pIdx] = cryoRadius;
              this.projectiles.duration[pIdx] = 0.34;
            }
            st.cooldown = 1 / effFireRate;
            st.recoil = 1;
            st.shotCounter += 1;
            this.audio.playShot('cryo');
          }
        }
        continue;
      }

      // Thumper emits a cover-ignoring seismic slam that unburrows underground Tunnel Burrowers
      if (def.archetype === 'thumper') {
        const thumperR = Math.max(20, stats.splashRadius * extBuff.rangeMult);
        const hitCount = this.spatialGrid.queryRadius(
          sx,
          sy,
          thumperR,
          this.enemies,
          this.queryBuf,
          true
        );
        if (hitCount > 0) {
          for (let hi = 0; hi < hitCount; hi++) {
            const eIdx = this.queryBuf[hi];
            const wasBurrowed = this.enemies.burrowed[eIdx] === 1;
            if (wasBurrowed) {
              this.enemies.burrowed[eIdx] = 0;
              this.enemies.burrowTimer[eIdx] = 3.2;
              this.particles.spawn(PARTICLE_SPARK, ex[eIdx], ey[eIdx], 0, -45, 0.28, 3.2, 19);
            }
            if (stats.stunDuration > 0 && (this.enemies.isBoss[eIdx] === 0 || wasBurrowed)) {
              const stunDur = wasBurrowed
                ? stats.stunDuration + 0.35 + (this.modifiers.relicThumperUnburrowStunBonus ?? 0)
                : this.enemies.isBoss[eIdx] === 1
                  ? stats.stunDuration * 0.45
                  : stats.stunDuration;
              this.enemies.stunTimer[eIdx] = Math.max(this.enemies.stunTimer[eIdx], stunDur);
            }
            if (stats.slowFactor > 0 && stats.slowDuration > 0) {
              this.enemies.slowTimer[eIdx] = Math.max(this.enemies.slowTimer[eIdx], stats.slowDuration);
              this.enemies.slowFactor[eIdx] = Math.max(this.enemies.slowFactor[eIdx], stats.slowFactor);
            }
            if (stats.shredAmount > 0 && stats.shredDuration > 0) {
              this.enemies.shredTimer[eIdx] = Math.max(this.enemies.shredTimer[eIdx], stats.shredDuration);
              this.enemies.shredAmount[eIdx] = Math.max(this.enemies.shredAmount[eIdx], stats.shredAmount);
            }
            const pulseDmg =
              effDamage * (wasBurrowed ? 1.45 : 1) * (stats.thumperAftershock ? 1.6 : 1);
            this.applyDamageToEnemy(eIdx, pulseDmg, effPierce, st, {
              isAoE: true,
              sourceArchetype: 'thumper',
            });
          }
          const pIdx = this.projectiles.allocate();
          if (pIdx !== -1) {
            this.projectiles.kind[pIdx] = PROJ_THUMPER_RING;
            this.projectiles.x[pIdx] = sx;
            this.projectiles.y[pIdx] = sy;
            this.projectiles.splashRadius[pIdx] = thumperR;
            this.projectiles.duration[pIdx] = 0.36;
          }
          st.cooldown = 1 / effFireRate;
          st.recoil = 1;
          st.shotCounter += 1;
          this.audio.playShot('thumper');
        }
        continue;
      }

      // EMP Disruptor pulses radially to silence abilities and shatter Bio-Shields (leaves burrowed enemies to Thumper)
      if (def.archetype === 'emp') {
        const empR = Math.max(20, stats.splashRadius * extBuff.rangeMult);
        const hitCount = this.spatialGrid.queryRadius(
          sx,
          sy,
          empR,
          this.enemies,
          this.queryBuf,
          false
        );
        if (hitCount > 0) {
          const silenceDur = stats.empSilenceDuration || 3.5;
          const shieldMult = stats.empBioShieldMult || 3.5;
          for (let hi = 0; hi < hitCount; hi++) {
            const eIdx = this.queryBuf[hi];
            this.enemies.empSilenceTimer[eIdx] = Math.max(
              this.enemies.empSilenceTimer[eIdx],
              silenceDur
            );
            if (stats.empVulnBonus > 0) {
              this.enemies.vulnTimer[eIdx] = Math.max(this.enemies.vulnTimer[eIdx], silenceDur);
              this.enemies.vulnBonus[eIdx] = Math.max(this.enemies.vulnBonus[eIdx], stats.empVulnBonus);
            }
            const hadShield = this.enemies.bioShieldHp[eIdx] > 0;
            this.applyDamageToEnemy(eIdx, effDamage, effPierce, st, {
              isAoE: true,
              bioShieldDamageMult: shieldMult,
              sourceArchetype: 'emp',
            });
            if (
              hadShield &&
              this.enemies.bioShieldHp[eIdx] <= 0 &&
              stats.empBreakStunDuration > 0 &&
              this.enemies.active[eIdx] === 1 &&
              this.enemies.koTimer[eIdx] <= 0
            ) {
              this.enemies.stunTimer[eIdx] = Math.max(
                this.enemies.stunTimer[eIdx],
                stats.empBreakStunDuration
              );
            }
          }
          const pIdx = this.projectiles.allocate();
          if (pIdx !== -1) {
            this.projectiles.kind[pIdx] = PROJ_EMP_RING;
            this.projectiles.x[pIdx] = sx;
            this.projectiles.y[pIdx] = sy;
            this.projectiles.splashRadius[pIdx] = empR;
            this.projectiles.duration[pIdx] = 0.38;
          }
          st.cooldown = 1 / effFireRate;
          st.recoil = 1;
          st.shotCounter += 1;
          this.audio.playShot('emp');
        }
        continue;
      }

      // Mortar fires globally onto its manually targeted blast zone (with shrinking scatter)
      if (def.archetype === 'mortar') {
        const minR = def.minRange ?? MORTAR_DEFAULT_MIN_RANGE;
        const { width: mapW, height: mapH } = getLevelDimensions(this.level);
        const fallback = computeInitialMortarTargetPoint(sx, sy, minR, mapW, mapH);
        const targetX = st.mortarTargetX ?? fallback.x;
        const targetY = st.mortarTargetY ?? fallback.y;
        const effectiveScatter = computeMortarDistanceScatterRadius(
          stats.scatterRadius,
          sx,
          sy,
          targetX,
          targetY,
          minR
        );
        const senseRadius = effectiveScatter + effSplash + 55;
        const nearbyCount = this.spatialGrid.queryRadius(
          targetX,
          targetY,
          senseRadius,
          this.enemies,
          this.queryBuf
        );
        if (nearbyCount === 0) continue;

        st.angle = Math.atan2(targetY - sy, targetX - sx);
        st.cooldown = 1 / effFireRate;
        st.recoil = 1;
        st.shotCounter += 1;

        const mortarMuzzleDist = getTowerMuzzleTipDist('mortar', st.footprintRadius);
        const mortarMuzzleX = sx + Math.cos(st.angle) * mortarMuzzleDist;
        const mortarMuzzleY = sy + Math.sin(st.angle) * mortarMuzzleDist;

        const salvoCount = stats.mortarSalvoCount;
        for (let shell = 0; shell < salvoCount; shell++) {
          const pIdx = this.projectiles.allocate();
          if (pIdx === -1) break;
          const impact = sampleMortarImpactPoint(
            targetX,
            targetY,
            effectiveScatter,
            Math.random(),
            Math.random(),
            mapW,
            mapH
          );
          const dist = Math.hypot(impact.x - sx, impact.y - sy);
          const flightTime = Math.max(
            0.35,
            Math.min(1.2, dist / Math.max(220, stats.projectileSpeed))
          );
          const shellDamage =
            shell === 0 ? effDamage : effDamage * stats.mortarSecondShellMult;

          this.projectiles.kind[pIdx] = PROJ_MORTAR;
          this.projectiles.startX[pIdx] = mortarMuzzleX;
          this.projectiles.startY[pIdx] = mortarMuzzleY;
          this.projectiles.x[pIdx] = mortarMuzzleX;
          this.projectiles.y[pIdx] = mortarMuzzleY;
          this.projectiles.targetX[pIdx] = impact.x;
          this.projectiles.targetY[pIdx] = impact.y;
          this.projectiles.damage[pIdx] = shellDamage;
          this.projectiles.armorPierce[pIdx] = effPierce;
          this.projectiles.splashRadius[pIdx] = effSplash;
          this.projectiles.stunDuration[pIdx] = stats.stunDuration;
          this.projectiles.duration[pIdx] = flightTime + shell * 0.12;
          this.projectiles.sourceSlotIdx[pIdx] = st.instanceId;
        }
        this.audio.playShot('mortar');
        continue;
      }

      // Railgun acquires targets ONLY within its locked 80% full-damage core cone & clear LOS
      if (def.archetype === 'railgun') {
        const lockedAngle = st.railgunAimAngle ?? st.angle;
        const coneWidth = stats.coneAngleRad;
        const acqRange = getRailgunAcquisitionRange(effRange);
        const candCount = this.spatialGrid.queryRadius(
          sx,
          sy,
          acqRange,
          this.enemies,
          this.queryBuf
        );
        let bestIdx = -1;
        let bestScore = -Infinity;
        for (let i = 0; i < candCount; i++) {
          const eIdx = this.queryBuf[i];
          if (
            !isPointInRailgunAcquisitionCore(
              sx,
              sy,
              lockedAngle,
              coneWidth,
              effRange,
              ex[eIdx],
              ey[eIdx]
            )
          ) {
            continue;
          }
          if (needsLos && !hasLineOfSight(sx, sy, ex[eIdx], ey[eIdx], tallObs)) {
            continue;
          }
          const score =
            this.enemies.maxHp[eIdx] * 1.4 -
            this.enemies.distToBase[eIdx] * 0.25 +
            (this.enemies.isBoss[eIdx] === 1 ? 5000 : 0);
          if (score > bestScore) {
            bestScore = score;
            bestIdx = eIdx;
          }
        }
        if (bestIdx === -1) continue;

        const tx = ex[bestIdx];
        const ty = ey[bestIdx];
        const fireAngle = Math.atan2(ty - sy, tx - sx);
        st.angle = fireAngle;
        st.cooldown = 1 / effFireRate;
        st.recoil = 1;
        st.shotCounter += 1;

        const dirX = Math.cos(fireAngle);
        const dirY = Math.sin(fireAngle);
        const maxBeamLen = effRange;
        const beamLen = needsLos
          ? clipRayToTallObstacles(sx, sy, dirX, dirY, maxBeamLen, tallObs)
          : maxBeamLen;
        const endX = sx + dirX * beamLen;
        const endY = sy + dirY * beamLen;

        const beamCand = this.spatialGrid.queryRadius(
          sx + dirX * (beamLen * 0.5),
          sy + dirY * (beamLen * 0.5),
          beamLen * 0.55,
          this.enemies,
          this.queryBuf
        );
        // Zero-GC near-to-far insertion sort of up to pierceCount enemies along the ray
        const maxHits = Math.min(stats.pierceCount, this.railHitIdx.length);
        const railCoreHalfW = getProjectileCollisionRadius(PROJ_RAIL);
        let hitCount = 0;
        for (let i = 0; i < beamCand; i++) {
          const eIdx = this.queryBuf[i];
          const px = ex[eIdx] - sx;
          const py = ey[eIdx] - sy;
          const proj = px * dirX + py * dirY;
          if (proj < 0 || proj > beamLen) continue;
          const perpDist = Math.abs(px * -dirY + py * dirX);
          const enemyCoreR = getEnemyCombatHitboxRadius(this.enemies.radius[eIdx]);
          if (perpDist > enemyCoreR + railCoreHalfW) continue;

          if (hitCount < maxHits) {
            let pos = hitCount++;
            while (pos > 0 && this.railHitProj[pos - 1] > proj) {
              this.railHitProj[pos] = this.railHitProj[pos - 1];
              this.railHitIdx[pos] = this.railHitIdx[pos - 1];
              pos--;
            }
            this.railHitProj[pos] = proj;
            this.railHitIdx[pos] = eIdx;
          } else if (proj < this.railHitProj[maxHits - 1]) {
            let pos = maxHits - 1;
            while (pos > 0 && this.railHitProj[pos - 1] > proj) {
              this.railHitProj[pos] = this.railHitProj[pos - 1];
              this.railHitIdx[pos] = this.railHitIdx[pos - 1];
              pos--;
            }
            this.railHitProj[pos] = proj;
            this.railHitIdx[pos] = eIdx;
          }
        }

        let railThermalCount = 0;
        for (let i = 0; i < hitCount; i++) {
          const eIdx = this.railHitIdx[i];
          const proj = this.railHitProj[i];
          const falloffMult = getRailgunDamageFalloffMultiplier(proj, effRange);
          if (falloffMult <= 0) continue;

          const wasShredded = this.enemies.shredTimer[eIdx] > 0;
          const shredDur = Math.max(ARMOR_SHRED_MIN_DURATION, stats.shredDuration);
          this.enemies.shredTimer[eIdx] = Math.max(
            this.enemies.shredTimer[eIdx],
            shredDur
          );
          this.enemies.shredAmount[eIdx] = Math.max(
            this.enemies.shredAmount[eIdx],
            stats.shredAmount
          );

          // Combined Arms: Armor Shred metallic sparks, audio, and Elite/Boss callout
          if (!wasShredded) {
            const tx = ex[eIdx];
            const ty = ey[eIdx];
            for (let s = 0; s < 3; s++) {
              const sa = Math.random() * Math.PI * 2;
              const sp = 45 + Math.random() * 65;
              this.particles.spawn(
                PARTICLE_SPARK,
                tx,
                ty,
                Math.cos(sa) * sp,
                Math.sin(sa) * sp,
                0.19,
                2.5,
                s === 0 ? 6 : 0
              );
            }
            if (!this.attractMode) {
              this.audio.playArmorShred();
              if (
                this.settings.floatingLabels &&
                isEliteOrBossEnemy(
                  this.enemies.type[eIdx],
                  this.enemies.isBoss[eIdx]
                )
              ) {
                const nowMs = performance.now();
                if (nowMs - this.lastShredLabelMs >= 420) {
                  this.lastShredLabelMs = nowMs;
                  this.floatingTexts.spawn(
                    tx,
                    ty - this.enemies.radius[eIdx] - 8,
                    'SHRED',
                    4,
                    0.85,
                    -26,
                    true
                  );
                }
              }
            }
          }

          const isHeavy =
            this.enemies.isBoss[eIdx] === 1 || this.enemies.armor[eIdx] >= 0.25;
          const baseDmg = isHeavy ? effDamage * stats.bossHeavyBonusMult : effDamage;
          const dmg = baseDmg * falloffMult;
          const canDetonate =
            railThermalCount < THERMAL_BLAST_MAX_PER_IMPACT &&
            canTriggerThermalDetonation({
              burnTimer: this.enemies.burnTimer[eIdx],
              sourceArchetype: 'railgun',
              synergyDepth: 0,
            });
          const hitX = ex[eIdx];
          const hitY = ey[eIdx];
          this.applyDamageToEnemy(eIdx, dmg, effPierce, st, {
            toSourceX: sx - hitX,
            toSourceY: sy - hitY,
            sourceArchetype: 'railgun',
            synergyDepth: 0,
          });
          if (canDetonate) {
            railThermalCount++;
            this.triggerThermalDetonation(hitX, hitY, dmg, st);
          }
        }

        const railMuzzleDist = getTowerMuzzleTipDist('railgun', st.footprintRadius);
        const pIdx = this.projectiles.allocate();
        if (pIdx !== -1) {
          this.projectiles.kind[pIdx] = PROJ_RAIL;
          this.projectiles.startX[pIdx] = sx + dirX * railMuzzleDist;
          this.projectiles.startY[pIdx] = sy + dirY * railMuzzleDist;
          this.projectiles.targetX[pIdx] = endX;
          this.projectiles.targetY[pIdx] = endY;
          this.projectiles.vx[pIdx] = sx;
          this.projectiles.vy[pIdx] = sy;
          this.projectiles.splashRadius[pIdx] = effRange;
          this.projectiles.duration[pIdx] = stats.perkRank >= 3 ? 0.34 : 0.24;
        }
        this.audio.playShot('railgun');
        continue;
      }

      const targetIdx = this.spatialGrid.findBestTarget(
        sx,
        sy,
        effRange,
        st.targetPriority,
        this.enemies,
        effSplash,
        needsLos ? tallObs : undefined
      );
      if (targetIdx === -1) continue;

      const tx = ex[targetIdx];
      const ty = ey[targetIdx];
      st.angle = Math.atan2(ty - sy, tx - sx);
      st.cooldown = 1 / effFireRate;
      st.recoil = 1;
      st.shotCounter += 1;

      if (def.archetype === 'kinetic') {
        const pSpeed = stats.projectileSpeed || 700;
        const aimPt = this.computePredictedTargetPoint(targetIdx, sx, sy, pSpeed);
        st.angle = Math.atan2(aimPt.y - sy, aimPt.x - sx);
        const dx = aimPt.x - sx;
        const dy = aimPt.y - sy;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        const nx = -uy;
        const ny = ux;
        const twinBurst = stats.perkRank >= 2 && st.shotCounter % 4 === 0;
        const shrapnelShot = stats.perkRank >= 3 && st.shotCounter % 3 === 0;
        const barrels = twinBurst ? [-3.5, 3.5] : [0];
        const muzzleDist = getTowerMuzzleTipDist('kinetic', st.footprintRadius);

        for (const offset of barrels) {
          const pIdx = this.projectiles.allocate();
          if (pIdx === -1) continue;
          const muzzleX = sx + ux * muzzleDist + nx * offset;
          const muzzleY = sy + uy * muzzleDist + ny * offset;
          this.projectiles.kind[pIdx] = PROJ_BULLET;
          this.projectiles.x[pIdx] = muzzleX;
          this.projectiles.y[pIdx] = muzzleY;
          this.projectiles.startX[pIdx] = muzzleX;
          this.projectiles.startY[pIdx] = muzzleY;
          this.projectiles.vx[pIdx] = ux * pSpeed;
          this.projectiles.vy[pIdx] = uy * pSpeed;
          this.projectiles.damage[pIdx] = effDamage;
          this.projectiles.armorPierce[pIdx] = effPierce;
          this.projectiles.splashRadius[pIdx] = shrapnelShot ? 34 * mods.aoeRadiusMult : 0;
          this.projectiles.duration[pIdx] = Math.min(0.55, dist / pSpeed + 0.08);
          this.projectiles.targetEnemyIdx[pIdx] = targetIdx;
          this.projectiles.sourceSlotIdx[pIdx] = st.instanceId;
        }
        this.audio.playShot('kinetic');
      } else if (def.archetype === 'gunboat') {
        const pSpeed = stats.projectileSpeed || 760;
        const aimPt = this.computePredictedTargetPoint(targetIdx, sx, sy, pSpeed);
        st.angle = Math.atan2(aimPt.y - sy, aimPt.x - sx);
        const dx = aimPt.x - sx;
        const dy = aimPt.y - sy;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        const nx = -uy;
        const ny = ux;
        const offsets = stats.perkRank >= 2 ? [-5.5, 0, 5.5] : [-4.5, 4.5];
        const perShellDmg =
          stats.perkRank >= 2 ? effDamage * 0.48 : effDamage * 0.55;
        const navalSplash = stats.splashRadius > 0 ? stats.splashRadius : 0;
        const muzzleDist = getTowerMuzzleTipDist('gunboat', st.footprintRadius);

        for (const b of offsets) {
          const pIdx = this.projectiles.allocate();
          if (pIdx === -1) continue;
          const muzzleX = sx + ux * muzzleDist + nx * b;
          const muzzleY = sy + uy * muzzleDist + ny * b;
          this.projectiles.kind[pIdx] = PROJ_NAVAL_BULLET;
          this.projectiles.x[pIdx] = muzzleX;
          this.projectiles.y[pIdx] = muzzleY;
          this.projectiles.startX[pIdx] = muzzleX;
          this.projectiles.startY[pIdx] = muzzleY;
          this.projectiles.vx[pIdx] = ux * pSpeed;
          this.projectiles.vy[pIdx] = uy * pSpeed;
          this.projectiles.damage[pIdx] = perShellDmg;
          this.projectiles.armorPierce[pIdx] = effPierce;
          this.projectiles.splashRadius[pIdx] = navalSplash;
          this.projectiles.stunDuration[pIdx] = stats.perkRank >= 3 ? 0.25 : 0;
          this.projectiles.duration[pIdx] = Math.min(0.6, dist / pSpeed + 0.09);
          this.projectiles.targetEnemyIdx[pIdx] = targetIdx;
          this.projectiles.sourceSlotIdx[pIdx] = st.instanceId;
        }
        this.audio.playShot('gunboat');
      } else if (def.archetype === 'flamethrower') {
        st.flameVisualTimer = 0.22;
        const coneRange = effRange * mods.aoeRadiusMult;
        const halfCone = stats.coneAngleRad * 0.5;
        const dirX = Math.cos(st.angle);
        const dirY = Math.sin(st.angle);
        const cosThresh = Math.cos(halfCone);

        const candCount = this.spatialGrid.queryRadius(
          sx,
          sy,
          coneRange,
          this.enemies,
          this.queryBuf
        );
        for (let i = 0; i < candCount; i++) {
          const eIdx = this.queryBuf[i];
          const dx = ex[eIdx] - sx;
          const dy = ey[eIdx] - sy;
          const dist = Math.hypot(dx, dy) || 1;
          const dot = (dx * dirX + dy * dirY) / dist;
          if (dot >= cosThresh || dist < 20) {
            if (needsLos && !hasLineOfSight(sx, sy, ex[eIdx], ey[eIdx], tallObs)) {
              continue;
            }
            const wasBurning = this.enemies.burnTimer[eIdx] > 0;
            const contact = resolvePyroContactEffect({
              wasBurning,
              initialDamage: effDamage,
              burnDps: stats.burnDps * extBuff.damageMult,
              burnDuration: stats.burnDuration,
              burnResistance: this.enemies.burnResistance[eIdx],
            });
            if (contact.applyBurn) {
              this.enemies.burnTimer[eIdx] = Math.max(
                this.enemies.burnTimer[eIdx],
                contact.burnDuration
              );
              this.enemies.burnDps[eIdx] = Math.max(
                this.enemies.burnDps[eIdx],
                contact.effectiveBurnDps
              );
              if (stats.perkRank >= 3) {
                this.enemies.slowTimer[eIdx] = Math.max(
                  this.enemies.slowTimer[eIdx],
                  1.4
                );
                this.enemies.slowFactor[eIdx] = Math.max(
                  this.enemies.slowFactor[eIdx],
                  0.2
                );
              }
            }
            if (contact.directDamage > 0) {
              this.applyDamageToEnemy(eIdx, contact.directDamage, effPierce, st, {
                isFireDamage: true,
                isAoE: true,
              });
            }
          }
        }
        const nozzleDist = getTowerMuzzleTipDist('flamethrower', st.footprintRadius);
        for (let f = 0; f < 7; f++) {
          const laneFrac = (f + 0.5) / 7 - 0.5;
          const jitter = (Math.random() - 0.5) * (halfCone * 0.3);
          const spread = st.angle + laneFrac * halfCone * 1.88 + jitter;
          const fx = Math.cos(spread);
          const fy = Math.sin(spread);
          const maxRay = needsLos
            ? clipRayToTallObstacles(sx, sy, fx, fy, coneRange, tallObs)
            : coneRange;
          const targetReach = maxRay * (0.95 + Math.random() * 0.05);
          if (targetReach <= nozzleDist + 4) continue;
          const staggerOffset = (f % 3) * (targetReach - nozzleDist) * 0.14;
          const spawnDist = Math.min(targetReach - 4, nozzleDist + staggerOffset);
          const travelDist = Math.max(4, targetReach - spawnDist);
          const spd = Math.max(250, (coneRange / 0.28) * (0.86 + Math.random() * 0.28));
          const life = Math.min(0.42, Math.max(0.05, travelDist / spd));
          this.particles.spawn(
            PARTICLE_FLAME,
            sx + fx * spawnDist,
            sy + fy * spawnDist,
            fx * spd,
            fy * spd,
            life,
            3.6 + Math.random() * 2.2,
            f % 3 === 0 ? 0 : 1
          );
        }
        this.audio.playShot('flamethrower');
      } else if (def.archetype === 'tesla') {
        const forks = stats.chainForkCount;
        const maxJumps = Math.max(1, stats.chainJumps);
        const jumpR = Math.max(48, stats.chainJumpRadius);
        const visited = new Set<number>();

        const fireChain = (firstIdx: number) => {
          let curIdx = firstIdx;
          let fromX = sx;
          let fromY = sy;
          let chainDmg = effDamage;
          for (let j = 0; j < maxJumps; j++) {
            if (curIdx === -1 || visited.has(curIdx)) break;
            visited.add(curIdx);
            const txJ = ex[curIdx];
            const tyJ = ey[curIdx];

            // Visual lightning arc segment
            const pIdx = this.projectiles.allocate();
            if (pIdx !== -1) {
              this.projectiles.kind[pIdx] = PROJ_LIGHTNING;
              this.projectiles.startX[pIdx] = fromX;
              this.projectiles.startY[pIdx] = fromY;
              this.projectiles.targetX[pIdx] = txJ;
              this.projectiles.targetY[pIdx] = tyJ;
              this.projectiles.duration[pIdx] = 0.18;
            }

            if (stats.stunDuration > 0 && j < 2 && this.enemies.isBoss[curIdx] !== 1) {
              this.enemies.stunTimer[curIdx] = Math.max(
                this.enemies.stunTimer[curIdx],
                stats.stunDuration
              );
            }

            const surgeDmg = computeConductiveSurgeDamage(
              chainDmg,
              this.enemies.slowTimer[curIdx]
            );
            this.applyDamageToEnemy(curIdx, surgeDmg, effPierce, st, {
              isAoE: j > 0,
              sourceArchetype: 'tesla',
              synergyDepth: 0,
            });
            this.particles.spawn(
              PARTICLE_SPARK,
              txJ,
              tyJ,
              (Math.random() - 0.5) * 90,
              (Math.random() - 0.5) * 90,
              0.14,
              2.6,
              11
            );

            fromX = txJ;
            fromY = tyJ;
            chainDmg *= stats.chainFalloff;

            // Find closest unvisited neighbor within jump reach
            const nCount = this.spatialGrid.queryRadius(
              fromX,
              fromY,
              jumpR,
              this.enemies,
              this.queryBuf
            );
            let nextIdx = -1;
            let bestDistSq = Infinity;
            for (let ni = 0; ni < nCount; ni++) {
              const cand = this.queryBuf[ni];
              if (visited.has(cand)) continue;
              const dx = ex[cand] - fromX;
              const dy = ey[cand] - fromY;
              const dSq = dx * dx + dy * dy;
              if (dSq < bestDistSq) {
                bestDistSq = dSq;
                nextIdx = cand;
              }
            }
            curIdx = nextIdx;
          }
        };

        fireChain(targetIdx);
        if (forks > 1) {
          // Secondary forked bolt targets a nearby unvisited enemy in range
          const altCount = this.spatialGrid.queryRadius(
            sx,
            sy,
            effRange,
            this.enemies,
            this.queryBuf
          );
          let altIdx = -1;
          let altDist = Infinity;
          for (let ai = 0; ai < altCount; ai++) {
            const cand = this.queryBuf[ai];
            if (visited.has(cand)) continue;
            if (needsLos && !hasLineOfSight(sx, sy, ex[cand], ey[cand], tallObs)) continue;
            const dSq = (ex[cand] - sx) * (ex[cand] - sx) + (ey[cand] - sy) * (ey[cand] - sy);
            if (dSq < altDist) {
              altDist = dSq;
              altIdx = cand;
            }
          }
          if (altIdx !== -1) fireChain(altIdx);
        }
        this.audio.playShot('tesla');
      } else if (def.archetype === 'acid') {
        const pSpeed = stats.projectileSpeed || 480;
        const aimPt = this.computePredictedTargetPoint(targetIdx, sx, sy, pSpeed);
        st.angle = Math.atan2(aimPt.y - sy, aimPt.x - sx);
        const dx = aimPt.x - sx;
        const dy = aimPt.y - sy;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        const acidMuzzleDist = getTowerMuzzleTipDist('acid', st.footprintRadius);
        const pIdx = this.projectiles.allocate();
        if (pIdx !== -1) {
          const muzzleX = sx + ux * acidMuzzleDist;
          const muzzleY = sy + uy * acidMuzzleDist;
          this.projectiles.kind[pIdx] = PROJ_ACID;
          this.projectiles.x[pIdx] = muzzleX;
          this.projectiles.y[pIdx] = muzzleY;
          this.projectiles.startX[pIdx] = muzzleX;
          this.projectiles.startY[pIdx] = muzzleY;
          this.projectiles.targetX[pIdx] = aimPt.x;
          this.projectiles.targetY[pIdx] = aimPt.y;
          this.projectiles.vx[pIdx] = ux * pSpeed;
          this.projectiles.vy[pIdx] = uy * pSpeed;
          this.projectiles.damage[pIdx] = effDamage;
          this.projectiles.armorPierce[pIdx] = effPierce;
          this.projectiles.splashRadius[pIdx] = stats.splashRadius;
          this.projectiles.duration[pIdx] = Math.min(0.85, dist / pSpeed + 0.08);
          this.projectiles.targetEnemyIdx[pIdx] = targetIdx;
          this.projectiles.sourceSlotIdx[pIdx] = st.instanceId;
        }
        this.audio.playShot('acid');
      } else if (def.archetype === 'flak') {
        if (st.rampTargetIdx === targetIdx) {
          const maxStacks = Math.max(
            1,
            Math.round(stats.flakMaxRampBonus / Math.max(0.01, stats.flakRampPerHit))
          );
          st.rampStacks = Math.min(maxStacks, st.rampStacks + 1);
        } else {
          st.rampTargetIdx = targetIdx;
          st.rampStacks = 0;
        }
        st.rampDecayTimer = 1.5;

        const rampBonus = Math.min(
          stats.flakMaxRampBonus,
          st.rampStacks * stats.flakRampPerHit
        );
        const isHeavy =
          this.enemies.isBoss[targetIdx] === 1 || this.enemies.armor[targetIdx] >= 0.25;
        const maxSpool = rampBonus >= stats.flakMaxRampBonus - 0.01;
        const critShot = stats.perkRank >= 3 && maxSpool && st.shotCounter % 5 === 0;
        const shotDmg =
          effDamage *
          (1 + rampBonus) *
          (isHeavy ? stats.bossHeavyBonusMult : 1) *
          (critShot ? 1.5 : 1);

        const pSpeed = stats.projectileSpeed || 760;
        const aimPt = this.computePredictedTargetPoint(targetIdx, sx, sy, pSpeed);
        st.angle = Math.atan2(aimPt.y - sy, aimPt.x - sx);
        const dx = aimPt.x - sx;
        const dy = aimPt.y - sy;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        const nx = -uy;
        const ny = ux;
        const flakMuzzleDist = getTowerMuzzleTipDist('flak', st.footprintRadius);
        const barrelLat = [-4.6, 0, 4.6][st.shotCounter % 3];
        const pIdx = this.projectiles.allocate();
        if (pIdx !== -1) {
          const muzzleX = sx + ux * flakMuzzleDist + nx * barrelLat;
          const muzzleY = sy + uy * flakMuzzleDist + ny * barrelLat;
          this.projectiles.kind[pIdx] = PROJ_FLAK;
          this.projectiles.x[pIdx] = muzzleX;
          this.projectiles.y[pIdx] = muzzleY;
          this.projectiles.startX[pIdx] = muzzleX;
          this.projectiles.startY[pIdx] = muzzleY;
          this.projectiles.vx[pIdx] = ux * pSpeed;
          this.projectiles.vy[pIdx] = uy * pSpeed;
          this.projectiles.damage[pIdx] = shotDmg;
          this.projectiles.armorPierce[pIdx] = effPierce;
          this.projectiles.splashRadius[pIdx] = 0;
          this.projectiles.stunDuration[pIdx] = critShot ? stats.shredAmount : 0;
          this.projectiles.duration[pIdx] = Math.min(0.55, dist / pSpeed + 0.08);
          this.projectiles.targetEnemyIdx[pIdx] = targetIdx;
          this.projectiles.sourceSlotIdx[pIdx] = st.instanceId;
        }
        this.audio.playShot('flak');
      } else if (def.archetype === 'marksman') {
        const aimX = ex[targetIdx];
        const aimY = ey[targetIdx];
        st.angle = Math.atan2(aimY - sy, aimX - sx);
        const dx = aimX - sx;
        const dy = aimY - sy;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        const muzzleDist = getTowerMuzzleTipDist('marksman', st.footprintRadius);
        const muzzleX = sx + ux * muzzleDist;
        const muzzleY = sy + uy * muzzleDist;
        const isMarked = this.enemies.markTimer[targetIdx] > 0;
        const isCrit = st.shotCounter % 3 === 0;
        const eCode = this.enemies.type[targetIdx];
        const isSupportOrLow =
          eCode === 5 ||
          eCode === 9 ||
          eCode === 12 ||
          this.enemies.hp[targetIdx] / Math.max(1, this.enemies.maxHp[targetIdx]) < 0.35;
        const shotDmg =
          effDamage *
          (isMarked ? 1.25 : 1) *
          (isCrit ? 1 + stats.marksmanCritBonusPct / 100 : 1) *
          (isSupportOrLow ? stats.marksmanExecuteMult : 1);
        this.applyDamageToEnemy(targetIdx, shotDmg, effPierce, st, {
          toSourceX: -ux,
          toSourceY: -uy,
          sourceArchetype: 'marksman',
        });
        if (this.enemies.active[targetIdx] === 1 && this.enemies.koTimer[targetIdx] <= 0) {
          if (stats.marksmanMarkBonus > 0) {
            this.enemies.markTimer[targetIdx] = Math.max(this.enemies.markTimer[targetIdx], 3.5);
            this.enemies.markBonus[targetIdx] = Math.max(
              this.enemies.markBonus[targetIdx],
              stats.marksmanMarkBonus
            );
          }
          if (stats.shredAmount > 0 && stats.shredDuration > 0) {
            this.enemies.shredTimer[targetIdx] = Math.max(this.enemies.shredTimer[targetIdx], stats.shredDuration);
            this.enemies.shredAmount[targetIdx] = Math.max(this.enemies.shredAmount[targetIdx], stats.shredAmount);
          }
          if (stats.stunDuration > 0 && this.enemies.isBoss[targetIdx] === 0) {
            this.enemies.stunTimer[targetIdx] = Math.max(this.enemies.stunTimer[targetIdx], stats.stunDuration);
          }
        }
        const pIdx = this.projectiles.allocate();
        if (pIdx !== -1) {
          this.projectiles.kind[pIdx] = PROJ_SNIPER;
          this.projectiles.startX[pIdx] = muzzleX;
          this.projectiles.startY[pIdx] = muzzleY;
          this.projectiles.targetX[pIdx] = aimX;
          this.projectiles.targetY[pIdx] = aimY;
          this.projectiles.duration[pIdx] = 0.22;
        }
        this.particles.spawn(PARTICLE_SPARK, aimX, aimY, -ux * 60, -uy * 60, 0.16, 3.0, 15);
        this.audio.playShot('marksman');
      } else if (def.archetype === 'helios') {
        const aimX = ex[targetIdx];
        const aimY = ey[targetIdx];
        st.angle = Math.atan2(aimY - sy, aimX - sx);
        const dx = aimX - sx;
        const dy = aimY - sy;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        const muzzleDist = getTowerMuzzleTipDist('helios', st.footprintRadius);
        const muzzleX = sx + ux * muzzleDist;
        const muzzleY = sy + uy * muzzleDist;
        // Ramp beam intensity on sustained lock-on
        const maxStacks = Math.max(
          1,
          Math.round(stats.heliosMaxRampBonus / Math.max(0.01, stats.heliosRampPerTick))
        );
        if (st.rampTargetIdx === targetIdx) {
          st.rampStacks = Math.min(maxStacks, st.rampStacks + 1);
        } else {
          st.rampTargetIdx = targetIdx;
          st.rampStacks = 0;
        }
        st.rampDecayTimer = 0.65;
        const rampMult = 1 + Math.min(stats.heliosMaxRampBonus, st.rampStacks * stats.heliosRampPerTick);
        const shotDmg = effDamage * rampMult;
        // Helios continuous beam bypasses Reactive Breacher ERA hit cap
        this.applyDamageToEnemy(targetIdx, shotDmg, effPierce, st, {
          toSourceX: -ux,
          toSourceY: -uy,
          isFireDamage: true,
          bypassesEraCap: true,
          sourceArchetype: 'helios',
        });
        if (this.enemies.active[targetIdx] === 1 && this.enemies.koTimer[targetIdx] <= 0 && stats.burnDps > 0) {
          const effBurn = computeEffectiveBurnDps(stats.burnDps, this.enemies.burnResistance[targetIdx]);
          this.enemies.burnTimer[targetIdx] = Math.max(this.enemies.burnTimer[targetIdx], stats.burnDuration || 2.0);
          this.enemies.burnDps[targetIdx] = Math.max(this.enemies.burnDps[targetIdx], effBurn);
        }
        const pIdx = this.projectiles.allocate();
        if (pIdx !== -1) {
          this.projectiles.kind[pIdx] = PROJ_HELIOS_BEAM;
          this.projectiles.startX[pIdx] = muzzleX;
          this.projectiles.startY[pIdx] = muzzleY;
          this.projectiles.targetX[pIdx] = aimX;
          this.projectiles.targetY[pIdx] = aimY;
          this.projectiles.duration[pIdx] = 0.14;
        }
        // Perk Lv 3: Prismatic Split secondary beam at 55% damage
        if (stats.heliosSplitBeam) {
          const altCount = this.spatialGrid.queryRadius(sx, sy, effRange, this.enemies, this.queryBuf);
          let altIdx = -1;
          let altDistSq = Infinity;
          for (let ai = 0; ai < altCount; ai++) {
            const cand = this.queryBuf[ai];
            if (cand === targetIdx) continue;
            if (needsLos && !hasLineOfSight(sx, sy, ex[cand], ey[cand], tallObs)) continue;
            const dSq = (ex[cand] - sx) * (ex[cand] - sx) + (ey[cand] - sy) * (ey[cand] - sy);
            if (dSq < altDistSq) {
              altDistSq = dSq;
              altIdx = cand;
            }
          }
          if (altIdx !== -1) {
            const ax = ex[altIdx];
            const ay = ey[altIdx];
            const ad = Math.hypot(ax - sx, ay - sy) || 1;
            this.applyDamageToEnemy(altIdx, shotDmg * 0.55, effPierce, st, {
              toSourceX: -(ax - sx) / ad,
              toSourceY: -(ay - sy) / ad,
              isFireDamage: true,
              bypassesEraCap: true,
              sourceArchetype: 'helios',
            });
            const p2 = this.projectiles.allocate();
            if (p2 !== -1) {
              this.projectiles.kind[p2] = PROJ_HELIOS_BEAM;
              this.projectiles.startX[p2] = muzzleX;
              this.projectiles.startY[p2] = muzzleY;
              this.projectiles.targetX[p2] = ax;
              this.projectiles.targetY[p2] = ay;
              this.projectiles.duration[p2] = 0.14;
            }
          }
        }
        this.audio.playShot('helios');
      } else if (def.archetype === 'ripper') {
        const pSpeed = stats.projectileSpeed || 540;
        const aimPt = this.computePredictedTargetPoint(targetIdx, sx, sy, pSpeed);
        const baseAngle = Math.atan2(aimPt.y - sy, aimPt.x - sx);
        st.angle = baseAngle;
        const bladeCount = stats.ripperTwinBlades ? 2 : 1;
        const muzzleDist = getTowerMuzzleTipDist('ripper', st.footprintRadius);
        for (let bi = 0; bi < bladeCount; bi++) {
          const spread = bladeCount === 2 ? (bi === 0 ? -0.14 : 0.14) : 0;
          const bAng = baseAngle + spread;
          const ux = Math.cos(bAng);
          const uy = Math.sin(bAng);
          const pIdx = this.projectiles.allocate();
          if (pIdx !== -1) {
            const muzzleX = sx + ux * muzzleDist;
            const muzzleY = sy + uy * muzzleDist;
            this.projectiles.kind[pIdx] = PROJ_RIPPER;
            this.projectiles.x[pIdx] = muzzleX;
            this.projectiles.y[pIdx] = muzzleY;
            this.projectiles.startX[pIdx] = muzzleX;
            this.projectiles.startY[pIdx] = muzzleY;
            this.projectiles.vx[pIdx] = ux * pSpeed;
            this.projectiles.vy[pIdx] = uy * pSpeed;
            this.projectiles.damage[pIdx] = effDamage;
            this.projectiles.armorPierce[pIdx] = effPierce;
            this.projectiles.splashRadius[pIdx] = stats.ripperBounceRadius || 105;
            this.projectiles.bouncesLeft[pIdx] = Math.max(0, stats.ripperBounces || 3);
            this.projectiles.lastHitEnemyIdx[pIdx] = -1;
            this.projectiles.duration[pIdx] = 1.1;
            this.projectiles.targetEnemyIdx[pIdx] = targetIdx;
            this.projectiles.sourceSlotIdx[pIdx] = st.instanceId;
          }
        }
        this.audio.playShot('ripper');
      } else if (def.archetype === 'torpedo_barge') {
        const pSpeed = stats.projectileSpeed || 390;
        const aimPt = this.computePredictedTargetPoint(targetIdx, sx, sy, pSpeed);
        const baseAngle = Math.atan2(aimPt.y - sy, aimPt.x - sx);
        st.angle = baseAngle;
        const dist = Math.hypot(aimPt.x - sx, aimPt.y - sy) || 1;
        const salvoCount = stats.torpedoSalvoCount || 1;
        const muzzleDist = getTowerMuzzleTipDist('torpedo_barge', st.footprintRadius);
        for (let si = 0; si < salvoCount; si++) {
          const spread = salvoCount === 2 ? (si === 0 ? -0.09 : 0.09) : 0;
          const sAng = baseAngle + spread;
          const ux = Math.cos(sAng);
          const uy = Math.sin(sAng);
          const pIdx = this.projectiles.allocate();
          if (pIdx !== -1) {
            const muzzleX = sx + ux * muzzleDist;
            const muzzleY = sy + uy * muzzleDist;
            this.projectiles.kind[pIdx] = PROJ_TORPEDO;
            this.projectiles.x[pIdx] = muzzleX;
            this.projectiles.y[pIdx] = muzzleY;
            this.projectiles.startX[pIdx] = muzzleX;
            this.projectiles.startY[pIdx] = muzzleY;
            this.projectiles.targetX[pIdx] = aimPt.x;
            this.projectiles.targetY[pIdx] = aimPt.y;
            this.projectiles.vx[pIdx] = ux * pSpeed;
            this.projectiles.vy[pIdx] = uy * pSpeed;
            this.projectiles.damage[pIdx] =
              si === 0 ? effDamage : effDamage * (stats.torpedoSecondMult || 0.65);
            this.projectiles.armorPierce[pIdx] = effPierce;
            this.projectiles.splashRadius[pIdx] = stats.splashRadius || 56;
            this.projectiles.duration[pIdx] = Math.min(0.95, dist / pSpeed + 0.12);
            this.projectiles.targetEnemyIdx[pIdx] = targetIdx;
            this.projectiles.sourceSlotIdx[pIdx] = st.instanceId;
          }
        }
        this.audio.playShot('torpedo_barge');
      }
    }
  }

  /**
   * Projects a moving enemy's current position forward by projectile flight time
   * (clamped to the end of its current road segment) so visible tracers connect cleanly
   * with the tightened 78% enemy combat hitbox without altering weapon stats.
   */
  private computePredictedTargetPoint(
    eIdx: number,
    sx: number,
    sy: number,
    projectileSpeed: number
  ): { x: number; y: number } {
    const pool = this.enemies;
    const tx = pool.x[eIdx];
    const ty = pool.y[eIdx];
    const effSpeed = computeEffectiveMoveSpeed(
      pool.baseSpeed[eIdx],
      pool.slowTimer[eIdx],
      pool.slowFactor[eIdx],
      pool.stunTimer[eIdx],
      pool.rallyTimer[eIdx],
      pool.rallyMult[eIdx],
      pool.isBoss[eIdx] === 1
    );
    if (effSpeed <= 1) return { x: tx, y: ty };

    const rawDist = Math.hypot(tx - sx, ty - sy);
    const flightSec = Math.min(0.24, rawDist / Math.max(240, projectileSpeed)) * 0.88;
    const edge = this.graph.edges[pool.edgeIdx[eIdx]];
    const remainingOnEdge = edge
      ? Math.max(0, edge.length - pool.edgeProgress[eIdx])
      : 18;
    const leadDist = Math.min(effSpeed * flightSec, remainingOnEdge + 4);
    const ang = pool.angle[eIdx];
    return {
      x: tx + Math.cos(ang) * leadDist,
      y: ty + Math.sin(ang) * leadDist,
    };
  }

  private findTowerByInstanceId(instanceId: number): PlacedTower | null {
    for (let i = 0; i < this.placedTowers.length; i++) {
      if (this.placedTowers[i].instanceId === instanceId) {
        return this.placedTowers[i];
      }
    }
    return null;
  }

  private stepProjectiles(dt: number): void {
    const p = this.projectiles;
    // Maximum tightened boss combat hitbox radius (~13.3u) for broadphase spatial query
    const maxEnemyCoreR = 14.5;
    for (let k = p.activeCount - 1; k >= 0; k--) {
      const idx = p.activeList[k];
      p.elapsed[idx] += dt;
      const kind = p.kind[idx];

      if (
        kind === PROJ_RAIL ||
        kind === PROJ_CRYO_RING ||
        kind === PROJ_LIGHTNING ||
        kind === PROJ_SNIPER ||
        kind === PROJ_HELIOS_BEAM ||
        kind === PROJ_THUMPER_RING ||
        kind === PROJ_EMP_RING
      ) {
        if (p.elapsed[idx] >= p.duration[idx]) {
          p.release(idx);
        }
        continue;
      }

      if (kind === PROJ_ACID) {
        const prevX = p.x[idx];
        const prevY = p.y[idx];
        const nextX = prevX + p.vx[idx] * dt;
        const nextY = prevY + p.vy[idx] * dt;
        p.x[idx] = nextX;
        p.y[idx] = nextY;

        const projCoreR = getProjectileCollisionRadius(PROJ_ACID);
        const segHalfLen = Math.hypot(nextX - prevX, nextY - prevY) * 0.5;
        const hitCount = this.spatialGrid.queryRadius(
          (prevX + nextX) * 0.5,
          (prevY + nextY) * 0.5,
          maxEnemyCoreR + projCoreR + segHalfLen,
          this.enemies,
          this.queryBuf
        );
        let hitEnemy = -1;
        let bestSq = Infinity;
        for (let i = 0; i < hitCount; i++) {
          const eIdx = this.queryBuf[i];
          const contactR =
            getEnemyCombatHitboxRadius(this.enemies.radius[eIdx]) + projCoreR;
          const dSq = distSqPointToSegment(
            this.enemies.x[eIdx],
            this.enemies.y[eIdx],
            prevX,
            prevY,
            nextX,
            nextY
          );
          if (dSq <= contactR * contactR && dSq < bestSq) {
            bestSq = dSq;
            hitEnemy = eIdx;
          }
        }
        const expired = p.elapsed[idx] >= p.duration[idx];
        if (hitEnemy !== -1 || expired) {
          const ix = hitEnemy !== -1 ? this.enemies.x[hitEnemy] : p.x[idx];
          const iy = hitEnemy !== -1 ? this.enemies.y[hitEnemy] : p.y[idx];
          const splash = Math.max(24, p.splashRadius[idx]);
          const srcId = p.sourceSlotIdx[idx];
          const st = srcId > 0 ? this.findTowerByInstanceId(srcId) : null;
          const aDef = st ? TOWER_BY_ID[st.towerId] : null;
          const aStats = st && aDef ? resolveTowerCombatStats(aDef, st.trackRanks, this.modifiers) : null;
          const aCount = this.spatialGrid.queryRadius(ix, iy, splash, this.enemies, this.queryBuf);
          // Collect up to ACID_SPLASH_MAX_SECONDARY closest secondary targets.
          const secondaryTargets: { idx: number; distSq: number }[] = [];
          for (let i = 0; i < aCount; i++) {
            const eIdx = this.queryBuf[i];
            if (eIdx === hitEnemy) continue;
            const dx = this.enemies.x[eIdx] - ix;
            const dy = this.enemies.y[eIdx] - iy;
            secondaryTargets.push({ idx: eIdx, distSq: dx * dx + dy * dy });
          }
          if (secondaryTargets.length > ACID_SPLASH_MAX_SECONDARY) {
            secondaryTargets.sort((a, b) => a.distSq - b.distSq);
            secondaryTargets.length = ACID_SPLASH_MAX_SECONDARY;
          }

          if (hitEnemy !== -1 && this.enemies.active[hitEnemy] === 1) {
            if (aStats) {
              this.enemies.acidTimer[hitEnemy] = Math.max(this.enemies.acidTimer[hitEnemy], aStats.acidDuration);
              this.enemies.acidDps[hitEnemy] = Math.max(this.enemies.acidDps[hitEnemy], aStats.acidDps);
              this.enemies.acidChainDepth[hitEnemy] = 0;
              if (aStats.shredAmount > 0 && aStats.shredDuration > 0) {
                this.enemies.shredTimer[hitEnemy] = Math.max(this.enemies.shredTimer[hitEnemy], aStats.shredDuration);
                this.enemies.shredAmount[hitEnemy] = Math.max(this.enemies.shredAmount[hitEnemy], aStats.shredAmount);
              }
              if (aStats.acidVulnBonus > 0) {
                this.enemies.vulnTimer[hitEnemy] = Math.max(this.enemies.vulnTimer[hitEnemy], aStats.acidDuration);
                this.enemies.vulnBonus[hitEnemy] = Math.max(this.enemies.vulnBonus[hitEnemy], aStats.acidVulnBonus);
              }
            }
            this.applyDamageToEnemy(hitEnemy, p.damage[idx], p.armorPierce[idx], st, {
              isAoE: false,
              sourceArchetype: 'acid',
              synergyDepth: 0,
            });
          }

          for (let i = 0; i < secondaryTargets.length; i++) {
            const eIdx = secondaryTargets[i].idx;
            if (this.enemies.active[eIdx] !== 1 || this.enemies.koTimer[eIdx] > 0) continue;
            if (aStats) {
              const secDur = aStats.acidDuration * ACID_SPLASH_SECONDARY_DUR_MULT;
              const secDps = aStats.acidDps * ACID_SPLASH_SECONDARY_DOT_MULT;
              const hadAcid = this.enemies.acidTimer[eIdx] > 0;
              this.enemies.acidTimer[eIdx] = Math.max(this.enemies.acidTimer[eIdx], secDur);
              this.enemies.acidDps[eIdx] = Math.max(this.enemies.acidDps[eIdx], secDps);
              if (!hadAcid) {
                this.enemies.acidChainDepth[eIdx] = Math.max(
                  this.enemies.acidChainDepth[eIdx],
                  ACID_BURST_MAX_CHAIN_DEPTH
                );
              }
              if (aStats.shredAmount > 0 && aStats.shredDuration > 0) {
                this.enemies.shredTimer[eIdx] = Math.max(
                  this.enemies.shredTimer[eIdx],
                  aStats.shredDuration * ACID_SPLASH_SECONDARY_SHRED_DUR_MULT
                );
                this.enemies.shredAmount[eIdx] = Math.max(
                  this.enemies.shredAmount[eIdx],
                  aStats.shredAmount * ACID_SPLASH_SECONDARY_SHRED_MULT
                );
              }
              if (aStats.acidVulnBonus > 0) {
                this.enemies.vulnTimer[eIdx] = Math.max(this.enemies.vulnTimer[eIdx], secDur);
                this.enemies.vulnBonus[eIdx] = Math.max(
                  this.enemies.vulnBonus[eIdx],
                  aStats.acidVulnBonus * ACID_SPLASH_SECONDARY_VULN_MULT
                );
              }
            }
            this.applyDamageToEnemy(
              eIdx,
              p.damage[idx] * ACID_SPLASH_SECONDARY_DMG_MULT,
              p.armorPierce[idx],
              st,
              {
                isAoE: true,
                sourceArchetype: 'acid',
                synergyDepth: 1,
              }
            );
          }
          this.particles.spawn(PARTICLE_RING, ix, iy, 0, 0, 0.24, splash, 12);
          for (let s = 0; s < 4; s++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 35 + Math.random() * 55;
            this.particles.spawn(PARTICLE_SPARK, ix, iy, Math.cos(a) * sp, Math.sin(a) * sp, 0.18, 2.5, 12);
          }
          p.release(idx);
        }
        continue;
      }

      if (kind === PROJ_RIPPER) {
        const prevX = p.x[idx];
        const prevY = p.y[idx];
        const nextX = prevX + p.vx[idx] * dt;
        const nextY = prevY + p.vy[idx] * dt;
        p.x[idx] = nextX;
        p.y[idx] = nextY;

        const projCoreR = getProjectileCollisionRadius(kind);
        const hitCount = this.spatialGrid.queryRadius(
          (prevX + nextX) * 0.5,
          (prevY + nextY) * 0.5,
          maxEnemyCoreR + projCoreR + Math.hypot(nextX - prevX, nextY - prevY) * 0.5,
          this.enemies,
          this.queryBuf
        );
        let hitEnemy = -1;
        let bestSq = Infinity;
        for (let i = 0; i < hitCount; i++) {
          const eIdx = this.queryBuf[i];
          if (eIdx === p.lastHitEnemyIdx[idx]) continue;
          const contactR = getEnemyCombatHitboxRadius(this.enemies.radius[eIdx]) + projCoreR;
          const dSq = distSqPointToSegment(this.enemies.x[eIdx], this.enemies.y[eIdx], prevX, prevY, nextX, nextY);
          if (dSq <= contactR * contactR && dSq < bestSq) {
            bestSq = dSq;
            hitEnemy = eIdx;
          }
        }
        if (hitEnemy !== -1) {
          const srcId = p.sourceSlotIdx[idx];
          const st = srcId > 0 ? this.findTowerByInstanceId(srcId) : null;
          const rDef = st ? TOWER_BY_ID[st.towerId] : null;
          const rStats = st && rDef ? resolveTowerCombatStats(rDef, st.trackRanks, this.modifiers) : null;
          const ix = this.enemies.x[hitEnemy];
          const iy = this.enemies.y[hitEnemy];
          const isSlowed = this.enemies.slowTimer[hitEnemy] > 0;
          if (rStats && rStats.ripperVulnBonus > 0) {
            this.enemies.vulnTimer[hitEnemy] = Math.max(this.enemies.vulnTimer[hitEnemy], 3.0);
            this.enemies.vulnBonus[hitEnemy] = Math.max(
              this.enemies.vulnBonus[hitEnemy],
              rStats.ripperVulnBonus
            );
          }
          this.applyDamageToEnemy(hitEnemy, p.damage[idx] * (isSlowed ? 1.2 : 1), p.armorPierce[idx], st, {
            toSourceX: prevX - ix,
            toSourceY: prevY - iy,
            sourceArchetype: 'ripper',
          });
          this.particles.spawn(PARTICLE_SPARK, ix, iy, (Math.random() - 0.5) * 95, (Math.random() - 0.5) * 95, 0.14, 2.6, 17);
          if (p.bouncesLeft[idx] > 0) {
            const searchR = p.splashRadius[idx] || 105;
            const nCount = this.spatialGrid.queryRadius(ix, iy, searchR, this.enemies, this.queryBuf);
            let nextTarget = -1;
            let bestDist = Infinity;
            for (let ni = 0; ni < nCount; ni++) {
              const cand = this.queryBuf[ni];
              if (cand === hitEnemy || cand === p.lastHitEnemyIdx[idx]) continue;
              const dSq = (this.enemies.x[cand] - ix) ** 2 + (this.enemies.y[cand] - iy) ** 2;
              if (dSq < bestDist) {
                bestDist = dSq;
                nextTarget = cand;
              }
            }
            if (nextTarget !== -1) {
              const sp = Math.hypot(p.vx[idx], p.vy[idx]) || 540;
              const dx = this.enemies.x[nextTarget] - ix;
              const dy = this.enemies.y[nextTarget] - iy;
              const d = Math.hypot(dx, dy) || 1;
              p.x[idx] = ix;
              p.y[idx] = iy;
              p.vx[idx] = (dx / d) * sp;
              p.vy[idx] = (dy / d) * sp;
              p.lastHitEnemyIdx[idx] = hitEnemy;
              p.bouncesLeft[idx] -= 1;
              p.damage[idx] *= rStats?.ripperFalloff ?? 0.85;
              p.duration[idx] = p.elapsed[idx] + 0.55;
              continue;
            }
          }
          p.release(idx);
          continue;
        }
        if (p.elapsed[idx] >= p.duration[idx]) {
          p.release(idx);
        }
        continue;
      }

      if (kind === PROJ_TORPEDO) {
        const prevX = p.x[idx];
        const prevY = p.y[idx];
        const nextX = prevX + p.vx[idx] * dt;
        const nextY = prevY + p.vy[idx] * dt;
        p.x[idx] = nextX;
        p.y[idx] = nextY;

        const projCoreR = getProjectileCollisionRadius(kind);
        const hitCount = this.spatialGrid.queryRadius(
          (prevX + nextX) * 0.5,
          (prevY + nextY) * 0.5,
          maxEnemyCoreR + projCoreR + Math.hypot(nextX - prevX, nextY - prevY) * 0.5,
          this.enemies,
          this.queryBuf
        );
        let hitEnemy = -1;
        let bestSq = Infinity;
        for (let i = 0; i < hitCount; i++) {
          const eIdx = this.queryBuf[i];
          const contactR = getEnemyCombatHitboxRadius(this.enemies.radius[eIdx]) + projCoreR;
          const dSq = distSqPointToSegment(this.enemies.x[eIdx], this.enemies.y[eIdx], prevX, prevY, nextX, nextY);
          if (dSq <= contactR * contactR && dSq < bestSq) {
            bestSq = dSq;
            hitEnemy = eIdx;
          }
        }
        if (hitEnemy !== -1 || p.elapsed[idx] >= p.duration[idx]) {
          const ix = hitEnemy !== -1 ? this.enemies.x[hitEnemy] : p.x[idx];
          const iy = hitEnemy !== -1 ? this.enemies.y[hitEnemy] : p.y[idx];
          const splash = Math.max(36, p.splashRadius[idx]);
          const srcId = p.sourceSlotIdx[idx];
          const st = srcId > 0 ? this.findTowerByInstanceId(srcId) : null;
          const tDef = st ? TOWER_BY_ID[st.towerId] : null;
          const tStats = st && tDef ? resolveTowerCombatStats(tDef, st.trackRanks, this.modifiers) : null;
          const sCount = this.spatialGrid.queryRadius(ix, iy, splash, this.enemies, this.queryBuf);
          for (let si = 0; si < sCount; si++) {
            const eIdx = this.queryBuf[si];
            const isHeavy = this.enemies.isBoss[eIdx] === 1 || this.enemies.armor[eIdx] >= 0.25;
            const dmgMult =
              (eIdx === hitEnemy ? 1 : 0.72) *
              (isHeavy && tStats ? tStats.bossHeavyBonusMult : 1);
            if (tStats && tStats.shredAmount > 0 && tStats.shredDuration > 0) {
              this.enemies.shredTimer[eIdx] = Math.max(
                this.enemies.shredTimer[eIdx],
                tStats.shredDuration
              );
              this.enemies.shredAmount[eIdx] = Math.max(
                this.enemies.shredAmount[eIdx],
                tStats.shredAmount
              );
            }
            if (tStats && tStats.stunDuration > 0 && this.enemies.isBoss[eIdx] === 0) {
              this.enemies.stunTimer[eIdx] = Math.max(
                this.enemies.stunTimer[eIdx],
                tStats.stunDuration
              );
            }
            this.applyDamageToEnemy(eIdx, p.damage[idx] * dmgMult, p.armorPierce[idx], st, {
              isAoE: eIdx !== hitEnemy,
              sourceArchetype: 'torpedo_barge',
            });
          }
          this.particles.spawn(PARTICLE_RING, ix, iy, 0, 0, 0.28, splash, 18);
          for (let s = 0; s < 5; s++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 40 + Math.random() * 65;
            this.particles.spawn(PARTICLE_SPARK, ix, iy, Math.cos(a) * sp, Math.sin(a) * sp, 0.2, 2.8, 18);
          }
          p.release(idx);
        }
        continue;
      }

      if (kind === PROJ_BULLET || kind === PROJ_NAVAL_BULLET || kind === PROJ_FLAK) {
        const prevX = p.x[idx];
        const prevY = p.y[idx];
        const nextX = prevX + p.vx[idx] * dt;
        const nextY = prevY + p.vy[idx] * dt;
        p.x[idx] = nextX;
        p.y[idx] = nextY;

        // Swept segment-vs-circle hit query using tightened 78% enemy & projectile core hitboxes
        const projCoreR = getProjectileCollisionRadius(kind);
        const segHalfLen = Math.hypot(nextX - prevX, nextY - prevY) * 0.5;
        const midX = (prevX + nextX) * 0.5;
        const midY = (prevY + nextY) * 0.5;
        const hitCount = this.spatialGrid.queryRadius(
          midX,
          midY,
          maxEnemyCoreR + projCoreR + segHalfLen,
          this.enemies,
          this.queryBuf
        );

        let targetIdx = -1;
        let bestDistSq = Infinity;
        for (let i = 0; i < hitCount; i++) {
          const eIdx = this.queryBuf[i];
          const contactR =
            getEnemyCombatHitboxRadius(this.enemies.radius[eIdx]) + projCoreR;
          const dSq = distSqPointToSegment(
            this.enemies.x[eIdx],
            this.enemies.y[eIdx],
            prevX,
            prevY,
            nextX,
            nextY
          );
          if (dSq <= contactR * contactR && dSq < bestDistSq) {
            bestDistSq = dSq;
            targetIdx = eIdx;
          }
        }

        if (targetIdx !== -1) {
          const srcId = p.sourceSlotIdx[idx];
          const st = srcId > 0 ? this.findTowerByInstanceId(srcId) : null;
          const hitX = this.enemies.x[targetIdx];
          const hitY = this.enemies.y[targetIdx];
          const projArchetype: TowerArchetype =
            kind === PROJ_NAVAL_BULLET
              ? 'gunboat'
              : kind === PROJ_FLAK
                ? 'flak'
                : 'kinetic';
          const res = this.applyDamageToEnemy(
            targetIdx,
            p.damage[idx],
            p.armorPierce[idx],
            st,
            {
              toSourceX: p.startX[idx] - hitX,
              toSourceY: p.startY[idx] - hitY,
              sourceArchetype: projArchetype,
              synergyDepth: 0,
            }
          );
          if (
            kind === PROJ_FLAK &&
            p.stunDuration[idx] > 0 &&
            this.enemies.active[targetIdx] === 1 &&
            this.enemies.koTimer[targetIdx] <= 0
          ) {
            this.enemies.shredTimer[targetIdx] = Math.max(this.enemies.shredTimer[targetIdx], 3.5);
            this.enemies.shredAmount[targetIdx] = Math.max(
              this.enemies.shredAmount[targetIdx],
              p.stunDuration[idx]
            );
          }
          // Optional splash & concussive slow from Gunboat Track C / Destroyer Retrofit or Vulcan Shrapnel
          const bulletSplash = p.splashRadius[idx];
          const bulletSlow = kind === PROJ_NAVAL_BULLET ? p.stunDuration[idx] : 0;
          if (bulletSlow > 0 && this.enemies.active[targetIdx] === 1 && this.enemies.koTimer[targetIdx] <= 0) {
            this.enemies.slowTimer[targetIdx] = Math.max(this.enemies.slowTimer[targetIdx], 1.2);
            this.enemies.slowFactor[targetIdx] = Math.max(this.enemies.slowFactor[targetIdx], bulletSlow);
          }
          if (bulletSplash > 0) {
            const splashCount = this.spatialGrid.queryRadius(
              hitX,
              hitY,
              bulletSplash,
              this.enemies,
              this.queryBuf
            );
            for (let si = 0; si < splashCount; si++) {
              const eIdx = this.queryBuf[si];
              if (eIdx === targetIdx) continue;
              this.applyDamageToEnemy(eIdx, p.damage[idx] * 0.55, p.armorPierce[idx], st, {
                isAoE: true,
              });
              if (bulletSlow > 0 && this.enemies.active[eIdx] === 1 && this.enemies.koTimer[eIdx] <= 0) {
                this.enemies.slowTimer[eIdx] = Math.max(this.enemies.slowTimer[eIdx], 1.1);
                this.enemies.slowFactor[eIdx] = Math.max(this.enemies.slowFactor[eIdx], bulletSlow);
              }
            }
            this.particles.spawn(
              PARTICLE_RING,
              hitX,
              hitY,
              0,
              0,
              0.2,
              bulletSplash,
              kind === PROJ_NAVAL_BULLET ? 3 : 0
            );
          }
          this.particles.spawn(
            PARTICLE_SPARK,
            hitX,
            hitY,
            (Math.random() - 0.5) * 90,
            (Math.random() - 0.5) * 90,
            0.16,
            res.frontalBlocked ? 3.1 : 2.4,
            res.frontalBlocked ? 3 : kind === PROJ_NAVAL_BULLET ? 3 : kind === PROJ_FLAK ? 14 : 0
          );
          p.release(idx);
          continue;
        }

        if (p.elapsed[idx] >= p.duration[idx]) {
          p.release(idx);
        }
        continue;
      }

      if (kind === PROJ_MORTAR) {
        const t = Math.min(1, p.elapsed[idx] / p.duration[idx]);
        p.x[idx] = p.startX[idx] + (p.targetX[idx] - p.startX[idx]) * t;
        p.y[idx] = p.startY[idx] + (p.targetY[idx] - p.startY[idx]) * t;

        if (t >= 1) {
          const ex = p.targetX[idx];
          const ey = p.targetY[idx];
          const splash = p.splashRadius[idx];
          const stunBase = p.stunDuration[idx];
          const hitCount = this.spatialGrid.queryRadius(
            ex,
            ey,
            splash,
            this.enemies,
            this.queryBuf
          );
          const srcId = p.sourceSlotIdx[idx];
          const st = srcId > 0 ? this.findTowerByInstanceId(srcId) : null;
          let mortarThermalCount = 0;
          for (let i = 0; i < hitCount; i++) {
            const eIdx = this.queryBuf[i];
            const tx = this.enemies.x[eIdx];
            const ty = this.enemies.y[eIdx];
            const dist = Math.hypot(tx - ex, ty - ey);
            const falloff = Math.max(0.45, 1 - (dist / splash) * 0.5);
            const hitDmg = p.damage[idx] * falloff;
            const canDetonate =
              mortarThermalCount < THERMAL_BLAST_MAX_PER_IMPACT &&
              canTriggerThermalDetonation({
                burnTimer: this.enemies.burnTimer[eIdx],
                sourceArchetype: 'mortar',
                synergyDepth: 0,
              });
            this.applyDamageToEnemy(
              eIdx,
              hitDmg,
              p.armorPierce[idx],
              st,
              { isAoE: true, sourceArchetype: 'mortar', synergyDepth: 0 }
            );
            if (canDetonate) {
              mortarThermalCount++;
              this.triggerThermalDetonation(tx, ty, hitDmg, st);
            }
            // Concussion Stun in inner blast zone (Bosses resist 60% of stun duration)
            if (
              stunBase > 0 &&
              dist <= splash * 0.8 &&
              this.enemies.active[eIdx] === 1 &&
              this.enemies.koTimer[eIdx] <= 0
            ) {
              const effStun =
                this.enemies.isBoss[eIdx] === 1 ? stunBase * 0.4 : stunBase;
              this.enemies.stunTimer[eIdx] = Math.max(
                this.enemies.stunTimer[eIdx],
                effStun
              );
            }
          }

          this.particles.spawn(PARTICLE_RING, ex, ey, 0, 0, 0.32, splash, 5);
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + Math.random() * 0.65;
            const spd = 55 + Math.random() * 95;
            this.particles.spawn(
              PARTICLE_SPARK,
              ex,
              ey,
              Math.cos(a) * spd,
              Math.sin(a) * spd,
              0.24 + Math.random() * 0.12,
              3.0,
              i === 0 ? 10 : i % 2 === 0 ? 1 : 5
            );
          }
          if (!this.attractMode && this.settings.screenShake) {
            this.shakeTrauma = Math.min(0.65, this.shakeTrauma + 0.16);
          }
          this.audio.playExplosion();
          p.release(idx);
        }
      }
    }
  }

  private triggerThermalDetonation(
    x: number,
    y: number,
    triggerHitDamage: number,
    sourceTower: PlacedTower | null
  ): void {
    const tierSum = countTowerUpgradeTierSum(sourceTower?.trackRanks);
    const blastDmg = computeThermalDetonationDamage(
      triggerHitDamage,
      Math.max(1, this.currentWaveIdx),
      tierSum
    );
    const radius = THERMAL_BLAST_RADIUS * this.modifiers.aoeRadiusMult;
    const nearCount = this.spatialGrid.queryRadius(
      x,
      y,
      radius,
      this.enemies,
      this.synergyQueryBuf
    );
    for (let i = 0; i < nearCount; i++) {
      const nIdx = this.synergyQueryBuf[i];
      if (this.enemies.active[nIdx] === 0 || this.enemies.koTimer[nIdx] > 0) continue;
      this.applyDamageToEnemy(nIdx, blastDmg, 0.2, sourceTower, {
        isFireDamage: true,
        isAoE: true,
        isThermalDetonation: true,
        synergyDepth: 1,
      });
    }

    // Fiery orange shock-ring + ember sparks
    this.particles.spawn(PARTICLE_RING, x, y, 0, 0, 0.28, radius, 1);
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 65 + Math.random() * 85;
      this.particles.spawn(
        PARTICLE_SPARK,
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        0.22 + Math.random() * 0.08,
        3.2,
        s % 2 === 0 ? 1 : 0
      );
    }

    if (!this.attractMode) {
      this.audio.playThermalDetonation();
      this.haptics.synergyBurst();
      if (this.settings.floatingLabels) {
        const nowMs = performance.now();
        if (nowMs - this.lastDetonateLabelMs >= 360) {
          this.lastDetonateLabelMs = nowMs;
          this.floatingTexts.spawn(x, y - 14, 'DETONATE', 2, 0.82, -30, true);
        }
      }
    }
  }

  private triggerCryoShatter(
    killedIdx: number,
    x: number,
    y: number,
    finisherDamage: number,
    killedMaxHp: number,
    sourceTower: PlacedTower | null
  ): void {
    const tierSum = countTowerUpgradeTierSum(sourceTower?.trackRanks);
    const cryoBonusMult = this.modifiers.turretBonuses?.cryo?.cryoPowerMult ?? 1;
    const shardDmg =
      computeCryoShatterDamage(finisherDamage, killedMaxHp, tierSum) *
      cryoBonusMult;
    const radius = CRYO_SHATTER_RADIUS * this.modifiers.aoeRadiusMult;
    const nearCount = this.spatialGrid.queryRadius(
      x,
      y,
      radius,
      this.enemies,
      this.synergyQueryBuf
    );

    let struck = 0;
    for (let i = 0; i < nearCount && struck < CRYO_SHATTER_MAX_TARGETS; i++) {
      const nIdx = this.synergyQueryBuf[i];
      if (nIdx === killedIdx) continue;
      if (this.enemies.active[nIdx] === 0 || this.enemies.koTimer[nIdx] > 0) continue;
      struck++;
      this.applyDamageToEnemy(nIdx, shardDmg, 0.15, sourceTower, {
        isAoE: true,
        isCryoShatter: true,
        synergyDepth: 1,
      });
    }

    // Crisp icy blue diamond shards
    this.particles.spawn(PARTICLE_RING, x, y, 0, 0, 0.22, radius * 0.72, 3);
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 75 + Math.random() * 85;
      this.particles.spawn(
        PARTICLE_ICE,
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        0.24 + Math.random() * 0.08,
        4.2,
        s % 3 === 0 ? 6 : 3
      );
    }

    if (!this.attractMode) {
      this.audio.playCryoShatter();
      this.haptics.synergyBurst();
      if (this.settings.floatingLabels) {
        const nowMs = performance.now();
        if (nowMs - this.lastShatterLabelMs >= 380) {
          this.lastShatterLabelMs = nowMs;
          this.floatingTexts.spawn(x, y - 12, 'SHATTER', 3, 0.8, -28, true);
        }
      }
    }
  }

  private applyDamageToEnemy(
    eIdx: number,
    rawDamage: number,
    armorPierce: number,
    sourceTower: PlacedTower | null,
    opts?: {
      isFireDamage?: boolean;
      isBurnTick?: boolean;
      isAoE?: boolean;
      toSourceX?: number;
      toSourceY?: number;
      sourceArchetype?: TowerArchetype;
      isThermalDetonation?: boolean;
      isCryoShatter?: boolean;
      synergyDepth?: number;
      tickDt?: number;
      bypassesEraCap?: boolean;
      bioShieldDamageMult?: number;
    }
  ): { frontalBlocked: boolean; shieldAbsorbed: number } {
    const pool = this.enemies;
    if (pool.active[eIdx] === 0 || pool.koTimer[eIdx] > 0) {
      return { frontalBlocked: false, shieldAbsorbed: 0 };
    }

    const shredActive = pool.shredTimer[eIdx] > 0;
    const acidActive = pool.acidTimer[eIdx] > 0;
    const damageTakenBonus =
      (pool.markTimer[eIdx] > 0
        ? pool.markBonus[eIdx] + (this.modifiers.relicMarkBonus ?? 0)
        : 0) +
      (pool.vulnTimer[eIdx] > 0 ? pool.vulnBonus[eIdx] : 0);
    const res = resolveEnemyDamage({
      rawDamage,
      armor: pool.armor[eIdx],
      flatArmor: pool.flatArmor[eIdx],
      armorPierce,
      shredAmount: shredActive ? pool.shredAmount[eIdx] : 0,
      shredActive,
      acidActive,
      reactiveHitCap:
        pool.reactiveHitCap[eIdx] > 0
          ? pool.reactiveHitCap[eIdx] + (this.modifiers.relicEraCapBonus ?? 0)
          : 0,
      bypassesEraCap: Boolean(opts?.bypassesEraCap),
      bioShieldDamageMult: opts?.bioShieldDamageMult,
      isFireDamage: Boolean(opts?.isFireDamage),
      burnResistance: opts?.isBurnTick ? 0 : pool.burnResistance[eIdx],
      isAoE: Boolean(opts?.isAoE),
      frontalReduction: pool.frontalReduction[eIdx],
      enemyAngle: pool.angle[eIdx],
      toSourceX: opts?.toSourceX,
      toSourceY: opts?.toSourceY,
      damageTakenBonus,
      bioShieldHp: pool.bioShieldHp[eIdx],
      tickDt: opts?.tickDt,
    });

    pool.bioShieldHp[eIdx] = res.remainingShieldHp;
    if (res.hpDamage > 0) {
      pool.hp[eIdx] -= res.hpDamage;
      // Keep hitFlash snappy (~48ms) and only on direct hits (not periodic burn ticks)
      if (!opts?.isBurnTick) {
        pool.hitFlash[eIdx] = 0.048;
        // Brief 2-frame (~34ms) crisp white hit-flash on Elites/Bosses for Thermal Detonation, Cryo Shatter, or Railgun
        if (
          (opts?.isThermalDetonation ||
            opts?.isCryoShatter ||
            opts?.sourceArchetype === 'railgun') &&
          isEliteOrBossEnemy(pool.type[eIdx], pool.isBoss[eIdx])
        ) {
          pool.heavyFlash[eIdx] = 0.036;
        }
        // Pooled armor impact chip shards (strictly capped by PARTICLE_CHIP_CAP)
        if (
          (pool.armor[eIdx] > 0.15 || res.frontalBlocked) &&
          ((eIdx + this.totalKills) & 1) === 0
        ) {
          const ca = Math.random() * Math.PI * 2;
          const cs = 38 + Math.random() * 44;
          this.particles.spawn(
            PARTICLE_CHIP,
            pool.x[eIdx],
            pool.y[eIdx],
            Math.cos(ca) * cs,
            Math.sin(ca) * cs,
            0.18 + Math.random() * 0.08,
            2.4,
            res.frontalBlocked ? 6 : 0,
            ca,
            (Math.random() - 0.5) * 14
          );
        }
      }
    } else if (res.shieldAbsorbed > 0) {
      pool.hitFlash[eIdx] = Math.max(pool.hitFlash[eIdx], 0.035);
      if (!opts?.isBurnTick && (eIdx & 1) === 0) {
        const ca = Math.random() * Math.PI * 2;
        this.particles.spawn(
          PARTICLE_CHIP,
          pool.x[eIdx],
          pool.y[eIdx],
          Math.cos(ca) * 46,
          Math.sin(ca) * 46,
          0.16,
          2.2,
          12,
          ca,
          8
        );
      }
    }

    if (pool.hp[eIdx] <= 0) {
      const code = pool.type[eIdx];
      const isBoss = pool.isBoss[eIdx] === 1;
      const isHeavy = isBoss || code === 3 || code === 4;
      const slowAtKill = pool.slowTimer[eIdx];
      const burnAtKill = pool.burnTimer[eIdx];
      const acidAtKill = pool.acidTimer[eIdx];
      const acidDpsAtKill = pool.acidDps[eIdx];
      const acidDepthAtKill = pool.acidChainDepth[eIdx];
      const shredAtKill = pool.shredAmount[eIdx];
      const maxHpAtKill = pool.maxHp[eIdx];
      const ex = pool.x[eIdx];
      const ey = pool.y[eIdx];

      const deathEdgeIdx = pool.edgeIdx[eIdx];
      const killKind: DangerHeatKillKind = isBoss
        ? 'boss'
        : opts?.isThermalDetonation
          ? 'thermal_detonation'
          : opts?.sourceArchetype === 'mortar'
            ? 'mortar'
            : 'normal';
      boostDangerHeat(this.heatField, deathEdgeIdx, killKind);

      pool.markKo(eIdx, isHeavy ? 0.24 : 0.16);
      this.totalKills++;
      if (isBoss) this.bossKillsThisRun++;
      if (sourceTower) sourceTower.kills++;

      // Brood Carrier death spawn (3x Brood Mites, or 2x if burning/acid-melted)
      if (code === ENEMY_TYPE_CODE.brood_carrier) {
        const miteCount = computeBroodCarrierMiteCount(burnAtKill, acidAtKill);
        const carrierBal = computeWaveBalance(
          this.level,
          Math.max(0, this.currentWaveIdx - 1),
          this.mode
        );
        for (let m = 0; m < miteCount; m++) {
          this.spawnMinionNearEnemy(
            eIdx,
            'brood_mite',
            8 + m * 8,
            carrierBal.hpMult,
            carrierBal.speedMult,
            carrierBal.armorBonus
          );
        }
        this.particles.spawn(PARTICLE_RING, ex, ey, 0, 0, 0.32, 28, 12);
      }

      let awardedBounty = 0;
      if (!this.attractMode) {
        const bounty = Math.max(0.5, pool.bounty[eIdx] * this.modifiers.bountyMult);
        awardedBounty = bounty;
        this.cash += bounty;

        const baseBiomass = ENEMY_STATS[code]?.biomassValue ?? 10;
        this.biomassEarned +=
          computeKillBiomass(
            baseBiomass,
            Math.max(1, this.currentWaveIdx),
            this.mode
          ) * this.modifiers.biomassYieldMult;

        // Award Star 5 live during Endless Mode once Biomass harvested passes level threshold
        if (
          this.mode === 'endless' &&
          !this.endlessStarEarnedThisRun &&
          this.biomassEarned >= this.level.challenges.endlessBiomassThreshold
        ) {
          this.endlessStarEarnedThisRun = true;
          const awarded = awardEndlessStarInSave(
            this.saveSnapshot,
            this.level.id,
            Math.round(this.biomassEarned)
          );
          this.saveSnapshot = awarded.nextSave;
          this.callbacks.onSaveUpdated?.(this.saveSnapshot);
          this.callbacks.onToast(
            `★ Endless Star Earned! (${this.level.challenges.endlessBiomassThreshold.toLocaleString()} Biomass)`,
            'success'
          );
        }
      }

      // Combined Arms: Cryo Shatter on chilled/frozen kill by Vulcan or Gunboat
      if (
        opts?.sourceArchetype &&
        canTriggerCryoShatter({
          slowTimer: slowAtKill,
          sourceArchetype: opts.sourceArchetype,
          synergyDepth: opts.synergyDepth ?? 0,
        })
      ) {
        this.triggerCryoShatter(eIdx, ex, ey, rawDamage, maxHpAtKill, sourceTower);
      }

      // Acid Spitter Lv 3 (Bio-Acid Surge): capped single-bounce rupture with decay & per-target cooldown
      if (
        canTriggerAcidDeathBurst({
          acidTimer: acidAtKill,
          acidChainDepth: acidDepthAtKill,
          synergyDepth: opts?.synergyDepth ?? 0,
          hasPerkLv3: this.placedTowers.some(
            (t) => t.towerId === 'acid' && t.trackRanks.uniquePerk >= 3
          ),
        })
      ) {
        const burstR = ACID_BURST_RADIUS;
        const burstCount = this.spatialGrid.queryRadius(
          ex,
          ey,
          burstR,
          this.enemies,
          this.synergyQueryBuf
        );
        const candidates: { idx: number; distSq: number }[] = [];
        for (let bi = 0; bi < burstCount; bi++) {
          const bIdx = this.synergyQueryBuf[bi];
          if (bIdx === eIdx) continue;
          if (pool.active[bIdx] !== 1 || pool.koTimer[bIdx] > 0) continue;
          if (pool.acidBurstCooldown[bIdx] > 0) continue;
          const dx = pool.x[bIdx] - ex;
          const dy = pool.y[bIdx] - ey;
          candidates.push({ idx: bIdx, distSq: dx * dx + dy * dy });
        }
        if (candidates.length > ACID_BURST_MAX_TARGETS) {
          candidates.sort((a, b) => a.distSq - b.distSq);
          candidates.length = ACID_BURST_MAX_TARGETS;
        }
        if (candidates.length > 0) {
          const payload = computeAcidBurstPayload(acidDpsAtKill, shredAtKill);
          for (let ci = 0; ci < candidates.length; ci++) {
            const bIdx = candidates[ci].idx;
            pool.acidTimer[bIdx] = Math.max(pool.acidTimer[bIdx], payload.secondaryDuration);
            pool.acidDps[bIdx] = Math.max(pool.acidDps[bIdx], payload.secondaryDps);
            pool.acidChainDepth[bIdx] = Math.max(
              pool.acidChainDepth[bIdx],
              acidDepthAtKill + 1
            );
            pool.acidBurstCooldown[bIdx] = ACID_BURST_TARGET_COOLDOWN;
            if (payload.secondaryShredAmount > 0) {
              pool.shredTimer[bIdx] = Math.max(
                pool.shredTimer[bIdx],
                payload.secondaryShredDuration
              );
              pool.shredAmount[bIdx] = Math.max(
                pool.shredAmount[bIdx],
                payload.secondaryShredAmount
              );
            }
            this.applyDamageToEnemy(bIdx, payload.burstDamage, 0.55, sourceTower, {
              isAoE: true,
              sourceArchetype: 'acid',
              synergyDepth: 1,
            });
          }
          this.particles.spawn(PARTICLE_RING, ex, ey, 0, 0, 0.28, burstR, 12);
        }
      }

      const burst = isBoss ? 10 : isHeavy ? 4 : 2 + (eIdx & 1);
      for (let i = 0; i < burst; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 42 + Math.random() * (isBoss ? 135 : 68);
        this.particles.spawn(
          PARTICLE_SPARK,
          ex,
          ey,
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          0.2 + Math.random() * 0.12,
          isBoss ? 3.8 : 2.2,
          isBoss && i % 2 === 0 ? 0 : 2
        );
      }
      if (isBoss && !this.attractMode) {
        this.hitstopTimer = 0.04;
        if (this.settings.screenShake) {
          this.shakeTrauma = Math.min(0.85, this.shakeTrauma + 0.34);
        }
        this.particles.spawn(PARTICLE_RING, ex, ey, 0, 0, 0.4, 56, 2);
        this.audio.playBossKill();
        this.haptics.bossKill();
        const bossCash = Math.max(1, Math.round(awardedBounty));
        if (this.settings.floatingLabels) {
          this.floatingTexts.spawn(ex, ey - 14, `+$${bossCash}`, 0, 1.25, -34);
        }
      } else if (!this.attractMode) {
        const nowMs = performance.now();
        if (nowMs - this.multiKillWindowMs <= 180) {
          this.multiKillBurstCount++;
          if (
            this.multiKillBurstCount >= 2 &&
            nowMs - this.lastMultiKillRingMs >= 165
          ) {
            this.lastMultiKillRingMs = nowMs;
            this.particles.spawn(
              PARTICLE_RING,
              ex,
              ey,
              0,
              0,
              0.18,
              isHeavy ? 26 : 18,
              6
            );
          }
        } else {
          this.multiKillBurstCount = 1;
        }
        this.multiKillWindowMs = nowMs;
        this.audio.playEnemyKill(nowMs);
      }
    }

    return {
      frontalBlocked: res.frontalBlocked,
      shieldAbsorbed: res.shieldAbsorbed,
    };
  }

  private stepTurretVisuals(dt: number): void {
    // 1. Smoothly animate Spike Strip pop-out / retract triggerPhase per hazard lane
    const edgeCount = this.graph.edges.length;
    if (this.edgeSpikeTrigger.length < edgeCount) {
      this.edgeSpikeTrigger = new Float32Array(edgeCount);
    }
    let hasSpikeStrip = false;
    for (let i = 0; i < this.placedTowers.length; i++) {
      if (this.placedTowers[i].barricadeBranch === 'spike_strip') {
        hasSpikeStrip = true;
        break;
      }
    }
    for (let e = 0; e < edgeCount; e++) {
      if (this.edgeSpikeTrigger[e] > 0) {
        this.edgeSpikeTrigger[e] = Math.max(0, this.edgeSpikeTrigger[e] - dt * 2.6);
      }
    }
    if (hasSpikeStrip && this.enemies.activeCount > 0) {
      const pool = this.enemies;
      for (let k = 0; k < pool.activeCount; k++) {
        const idx = pool.activeList[k];
        if (pool.koTimer[idx] > 0) continue;
        const eIdx = pool.edgeIdx[idx];
        if (eIdx >= 0 && eIdx < edgeCount && this.edgeHazardKind[eIdx] === 1) {
          this.edgeSpikeTrigger[eIdx] = Math.min(1, this.edgeSpikeTrigger[eIdx] + dt * 8.5);
        }
      }
    }

    // 2. Step visual-only barrelHeat, rotary spinPhase, chargeLevel, and pooled casings/vent steam
    const zoomScale = this.camera.zoom * this.dpr;
    for (let i = 0; i < this.placedTowers.length; i++) {
      const st = this.placedTowers[i];
      if (st.barricadeSlotId !== null) continue;
      const def = TOWER_BY_ID[st.towerId];
      if (!def) continue;

      const vis =
        st.visual ?? (st.visual = createDefaultTurretVisualRuntime());
      const prevShots = st.lastVisualShotCounter ?? st.shotCounter;
      const firedThisStep = st.shotCounter !== prevShots;
      st.lastVisualShotCounter = st.shotCounter;

      const firingContinuous =
        (def.archetype === 'flamethrower' || def.archetype === 'helios') &&
        st.flameVisualTimer > 0;
      const fireInterval = Math.max(
        0.08,
        1 / Math.max(0.25, def.tiers[0].fireRate * this.modifiers.fireRateMult)
      );
      const stepRes = stepTurretVisualState(vis, {
        archetype: def.archetype,
        dt,
        firedThisStep,
        firingContinuous,
        cooldown: st.cooldown,
        fireInterval,
      });

      const isHighLod = st.footprintRadius * zoomScale >= 22;
      if (
        firedThisStep &&
        isHighLod &&
        (def.archetype === 'kinetic' ||
          def.archetype === 'gunboat' ||
          def.archetype === 'flak' ||
          def.archetype === 'marksman')
      ) {
        const ejectAng =
          st.angle + Math.PI * 0.58 + (Math.random() - 0.5) * 0.34;
        const ejectSpd = 26 + Math.random() * 18;
        const bx = st.x - Math.cos(st.angle) * 2 + Math.cos(ejectAng) * 4;
        const by = st.y - Math.sin(st.angle) * 2 + Math.sin(ejectAng) * 4;
        this.particles.spawn(
          PARTICLE_CASING,
          bx,
          by,
          Math.cos(ejectAng) * ejectSpd,
          Math.sin(ejectAng) * ejectSpd,
          0.36 + Math.random() * 0.12,
          def.archetype === 'marksman' || def.archetype === 'gunboat' ? 3.2 : 2.5,
          0,
          st.angle + (Math.random() - 0.5) * 0.4,
          (Math.random() - 0.5 ? 1 : -1) * (10 + Math.random() * 10)
        );
      }

      if (stepRes.emitVentWisp && isHighLod) {
        const wx = st.x - Math.cos(st.angle) * 3.5 + (Math.random() - 0.5) * 4;
        const wy = st.y - Math.sin(st.angle) * 3.5 - 2;
        this.particles.spawn(
          PARTICLE_STEAM,
          wx,
          wy,
          (Math.random() - 0.5) * 9 - 3,
          -14 - Math.random() * 9,
          0.48 + Math.random() * 0.18,
          3.2 + vis.barrelHeat * 2.4,
          stepRes.isColdFrost ? 3 : 6
        );
      }
    }
  }

  private stepParticles(dt: number): void {
    this.particles.step(dt);
  }

  private finishRun(victory: boolean, retired = false): void {
    if (this.runBanked) return;
    this.runBanked = true;
    this.screen = victory ? 'victory' : 'defeat';
    this.speed = 0;
    this.undoStack = [];
    this.cancelPendingPlacement();
    this.clearInspection();

    const victoryBiomassBonus =
      victory && this.mode !== 'endless'
        ? Math.round(
            computeVictoryBiomassBonus(
              this.baseHp,
              this.maxBaseHp,
              this.mode,
              this.level.index
            ) * this.modifiers.biomassYieldMult
          )
        : 0;

    if (victory) {
      this.audio.playVictory();
    }

    const finalBiomass = Math.round(this.biomassEarned) + victoryBiomassBonus;
    this.biomassEarned = finalBiomass;

    const res = recordRunCompletion(this.saveSnapshot, {
      level: this.level,
      mode: this.mode,
      victory,
      baseHp: this.baseHp,
      maxBaseHp: this.maxBaseHp,
      elapsedSeconds: this.elapsedSeconds,
      waveReached: this.currentWaveIdx,
      kills: this.totalKills,
      biomassEarned: finalBiomass,
      peakSwarm: this.peakSwarm,
      bossKills: this.bossKillsThisRun,
    });

    this.saveSnapshot = res.nextSave;
    this.modifiers = computePlayerModifiers(res.nextSave);

    const outcome: RunOutcome = {
      victory,
      retired,
      levelId: this.level.id,
      levelName: this.level.name,
      mode: this.mode,
      elapsedSeconds: this.elapsedSeconds,
      baseHp: this.baseHp,
      maxBaseHp: this.maxBaseHp,
      waveReached: this.currentWaveIdx,
      totalWaves: this.level.waves.length,
      totalKills: this.totalKills,
      biomassEarned: finalBiomass,
      victoryBiomassBonus,
      biomassBankAfter: res.nextSave.biomassBank,
      isPersonalBest: res.isPersonalBest,
      highScoreRank: res.highScoreRank,
      peakSwarm: this.peakSwarm,
      starsEarnedThisRun: res.starsEarnedThisRun,
      newStarsCount: res.newStarsCount,
      newlyUnlockedThemes: res.newlyUnlockedThemes,
      xpEarned: res.xpEarned,
      accountLevelBefore: res.accountLevelBefore,
      accountLevelAfter: res.accountLevelAfter,
      leveledUp: res.leveledUp,
      newlyUnlockedAvatars: res.newlyUnlockedAvatars,
      earnedCrates: res.earnedCrates,
    };

    this.emitHud(true);
    this.callbacks.onRunComplete(outcome, res.nextSave);
  }

  // -------------------------------------------------------------------------
  // High-FPS Canvas Rendering (Water, Roads, Low/Tall Obstacles, Ghost & LOS)
  // -------------------------------------------------------------------------

  private traceTerrainShape(g: CanvasRenderingContext2D, shape: TerrainShape): void {
    g.beginPath();
    if (shape.kind === 'rect') {
      g.rect(shape.x, shape.y, shape.width, shape.height);
    } else if (shape.kind === 'circle') {
      g.arc(shape.x, shape.y, shape.radius, 0, Math.PI * 2);
    } else {
      const pts = shape.points;
      if (pts.length > 0) {
        g.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          g.lineTo(pts[i].x, pts[i].y);
        }
        g.closePath();
      }
    }
  }

  private rebuildTerrainCache(): void {
    if (!this.terrainCache) {
      this.terrainCache = document.createElement('canvas');
    }
    const { width: mapW, height: mapH } = getLevelDimensions(this.level);
    const terrainScale = Math.min(
      2,
      Math.max(1, quantizeDprBucket(this.dpr * this.camera.zoom))
    );
    const targetW = Math.max(1, Math.round(mapW * terrainScale));
    const targetH = Math.max(1, Math.round(mapH * terrainScale));
    const cache = this.terrainCache;
    if (cache.width !== targetW) cache.width = targetW;
    if (cache.height !== targetH) cache.height = targetH;
    const g = cache.getContext('2d');
    if (!g) return;

    const pal = this.getLiveCanvasPalette();
    g.save();
    g.setTransform(terrainScale, 0, 0, terrainScale, 0, 0);
    g.clearRect(0, 0, mapW, mapH);
    renderStaticMapTerrain(
      g,
      this.level,
      this.graph,
      this.routeTable,
      pal
    );
    g.restore();

    this.lastTerrainScale = terrainScale;
    this.lastBackdropCamKey = '';
    this.terrainDirty = false;
  }

  /**
   * Bakes background fill + world-aligned 50u grid + static terrain into an opaque
   * 1:1 viewport-resolution offscreen canvas. Re-baked ONLY on resize, theme switch,
   * terrain rebuild, or camera pan/zoom change—eliminating fractional-scale multi-megapixel
   * alpha resampling on every animation frame.
   */
  private ensureViewportBackdropCache(
    pal: CanvasThemePalette & ResolvedCanvasThemeTokens
  ): boolean {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    if (cw <= 0 || ch <= 0) return false;

    const desiredScale = Math.min(
      2,
      Math.max(1, quantizeDprBucket(this.dpr * this.camera.zoom))
    );
    if (this.terrainDirty || desiredScale !== this.lastTerrainScale) {
      this.rebuildTerrainCache();
    }

    const camKey = `${cw}x${ch}|${this.dpr}|${this.settings.theme}|${this.camera.x.toFixed(2)},${this.camera.y.toFixed(2)},${this.camera.zoom.toFixed(4)}|${this.lastTerrainScale}`;
    if (this.viewportBackdropCache && this.lastBackdropCamKey === camKey) {
      return true;
    }

    if (!this.viewportBackdropCache) {
      this.viewportBackdropCache = document.createElement('canvas');
    }
    const bgCanvas = this.viewportBackdropCache;
    if (bgCanvas.width !== cw) bgCanvas.width = cw;
    if (bgCanvas.height !== ch) bgCanvas.height = ch;
    const bgCtx = bgCanvas.getContext('2d', { alpha: false });
    if (!bgCtx) return false;

    bgCtx.save();
    bgCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    bgCtx.fillStyle = pal.background;
    bgCtx.fillRect(0, 0, this.cssWidth, this.cssHeight);

    bgCtx.translate(this.cssWidth * 0.5, this.cssHeight * 0.5);
    bgCtx.scale(this.camera.zoom, this.camera.zoom);
    bgCtx.translate(-this.camera.x, -this.camera.y);

    // World-aligned 50u tactical grid baked into static backdrop
    const vis = this.camera.getVisibleWorldBounds();
    const gridStep = 50;
    const startX = Math.floor(vis.minX / gridStep) * gridStep;
    const endX = Math.ceil(vis.maxX / gridStep) * gridStep;
    const startY = Math.floor(vis.minY / gridStep) * gridStep;
    const endY = Math.ceil(vis.maxY / gridStep) * gridStep;
    bgCtx.strokeStyle = pal.gridLine;
    bgCtx.lineWidth = 1 / this.camera.zoom;
    bgCtx.beginPath();
    for (let gx = startX; gx <= endX; gx += gridStep) {
      bgCtx.moveTo(gx, startY);
      bgCtx.lineTo(gx, endY);
    }
    for (let gy = startY; gy <= endY; gy += gridStep) {
      bgCtx.moveTo(startX, gy);
      bgCtx.lineTo(endX, gy);
    }
    bgCtx.stroke();

    if (this.terrainCache) {
      const { width: mapW, height: mapH } = getLevelDimensions(this.level);
      bgCtx.drawImage(this.terrainCache, 0, 0, mapW, mapH);
    }
    bgCtx.restore();

    this.lastBackdropCamKey = camKey;
    return true;
  }

  private render(): void {
    const pal = this.getLiveCanvasPalette();
    const hasBackdrop = this.ensureViewportBackdropCache(pal);
    const ctx = this.ctx;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTrauma > 0 && this.settings.screenShake) {
      const mag = this.shakeTrauma * this.shakeTrauma * 6.5;
      shakeX = (Math.random() - 0.5) * mag;
      shakeY = (Math.random() - 0.5) * mag;
    }

    ctx.save();
    if (hasBackdrop && this.viewportBackdropCache) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (shakeX !== 0 || shakeY !== 0) {
        ctx.fillStyle = pal.background;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.drawImage(
          this.viewportBackdropCache,
          Math.round(shakeX * this.dpr),
          Math.round(shakeY * this.dpr)
        );
      } else {
        ctx.drawImage(this.viewportBackdropCache, 0, 0);
      }
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.translate(this.cssWidth * 0.5 + shakeX, this.cssHeight * 0.5 + shakeY);
      ctx.scale(this.camera.zoom, this.camera.zoom);
      ctx.translate(-this.camera.x, -this.camera.y);
    } else {
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.fillStyle = pal.background;
      ctx.fillRect(0, 0, this.cssWidth, this.cssHeight);
      ctx.translate(this.cssWidth * 0.5 + shakeX, this.cssHeight * 0.5 + shakeY);
      ctx.scale(this.camera.zoom, this.camera.zoom);
      ctx.translate(-this.camera.x, -this.camera.y);
      if (this.terrainCache) {
        const { width: mapW, height: mapH } = getLevelDimensions(this.level);
        ctx.drawImage(this.terrainCache, 0, 0, mapW, mapH);
      }
    }

    // 1b. Subtle animated surface ripples / shimmer over open water (2-bucket batched stroke)
    if (this.waterShimmerPoints.length > 0) {
      const t = this.visualTime * 1.45;
      ctx.save();
      ctx.strokeStyle = pal.waterRipple;
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      for (let bucket = 0; bucket < 2; bucket++) {
        let countInBucket = 0;
        ctx.globalAlpha = bucket === 0 ? 0.27 : 0.52;
        ctx.beginPath();
        for (let i = 0; i < this.waterShimmerPoints.length; i++) {
          const pt = this.waterShimmerPoints[i];
          const wave = Math.sin(t + pt.phase);
          if ((wave >= 0 ? 1 : 0) !== bucket) continue;
          countInBucket++;
          const driftX = Math.cos(t * 0.65 + pt.phase) * 2.5;
          const halfLen = pt.len * 0.5;
          ctx.moveTo(pt.x + driftX - halfLen, pt.y);
          ctx.quadraticCurveTo(
            pt.x + driftX,
            pt.y - 2.2 * (wave * 0.5 + 0.6),
            pt.x + driftX + halfLen,
            pt.y
          );
        }
        if (countInBucket > 0) {
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 2. Highlight water shorelines softly when placing a Water tower
    if (this.pendingPlacement) {
      const pDef = TOWER_BY_ID[this.pendingPlacement.towerId];
      if (pDef && pDef.placementType === 'water') {
        const { width: mapW, height: mapH } = getLevelDimensions(this.level);
        for (const wz of this.level.waterZones) {
          ctx.save();
          traceStylizedWaterPath(ctx, wz, mapW, mapH);
          ctx.fillStyle = pal.waterHighlightFill;
          ctx.fill();
          ctx.strokeStyle = pal.waterHighlightStroke;
          ctx.lineWidth = 2.8;
          ctx.setLineDash([8, 5]);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 2b. Subtle theme-aware Danger Heat ground wash on active kill-zone segments
    this.renderDangerHeatOverlay(ctx);

    // 3. Animated directional chevrons along open BFS routes
    this.renderOpenRouteChevrons(ctx);

    // 3b. Active 2.5D Spike/Slime lane hazards, Radar auras & Spotlight vision cones
    this.renderLaneHazardsAndAuras(ctx);

    // 4. Range & LOS dead-zone overlay for inspected tower OR pending ghost (under towers so footprints stay crisp)
    this.renderRangeAndLosOverlays(ctx);

    // 4b. Subtle Pyro flame cones & outward flame streaks rendered strictly UNDER Tall LOS blocks and enemies
    const hasFiringPyro = this.placedTowers.some(
      (st) => st.flameVisualTimer > 0 && st.towerId === 'pyro'
    );
    const hasFlameParticles =
      this.particles.activeCount > 0 &&
      this.particles.countActiveByKind(PARTICLE_FLAME) > 0;
    if (hasFiringPyro) {
      this.renderPyroFlameCones(ctx);
    }
    if (hasFlameParticles) {
      this.renderFlameParticles(ctx);
    }

    // 4c. Tall LOS Obstacles are ALREADY baked into viewportBackdropCache; only re-mask them
    // on frames where an active Pyro flame cone or flame stream could overlap a wall.
    if ((hasFiringPyro || hasFlameParticles) && this.tallObstacles.length > 0) {
      for (const obs of this.tallObstacles) {
        this.renderTallObstacle(ctx, obs);
      }
    }

    // 5. Fixed # Barricade Slots (open sockets) & All Placed Towers
    this.renderBarricadeSlots(ctx);
    if (this.isBarricadeSetupPhase) {
      this.renderBarricadeSetupOverlay(ctx);
    }
    this.renderTutorialCanvasHighlights(ctx);
    this.renderPlacedTowers(ctx);

    // 6. Batched high-contrast geometric Swarm Enemies (always crisp above Pyro flames)
    this.renderEnemiesBatched(ctx);

    // 7. Projectiles, Railgun beams, Cryo rings, Mortar shells
    this.renderProjectiles(ctx);

    // 8. Non-flame Pooled Particles (impacts, casings, steam wisps, rings) & Floating Cash/Combo Pops
    if (this.particles.activeCount > 0) {
      this.renderParticles(ctx);
    }
    if (this.settings.floatingLabels) {
      this.renderFloatingTexts(ctx);
    }

    // 9. Ghost Tower & exact footprint outline in PENDING_PLACEMENT / tray-drag
    this.renderPendingPlacementGhost(ctx);

    // 9b. Alpha / Dev Tools: DEBUG_HITBOXES wireframe audit overlay (collision core vs sprite bounds)
    if (this.settings.debugHitboxes) {
      this.renderDebugHitboxesOverlay(ctx);
    }

    // 10. Peripheral damage flash
    if (this.baseHitFlash > 0) {
      const { width: mapW, height: mapH } = getLevelDimensions(this.level);
      ctx.strokeStyle = `rgba(239, 68, 68, ${this.baseHitFlash * 1.1})`;
      ctx.lineWidth = 18;
      ctx.strokeRect(9, 9, mapW - 18, mapH - 18);
    }

    ctx.restore();

    if (this.settings.debugHitboxes && this.isInteractiveMatch()) {
      this.renderDebugHitboxesLegend(ctx);
    }
  }

  private renderDangerHeatOverlay(ctx: CanvasRenderingContext2D): void {
    const danger = this.heatField.visualDangerHeat;
    const blockedMask = this.routeTable.blockedEdgeMask;
    const edges = this.graph.edges;
    const pal = this.getLiveCanvasPalette();

    let anyHeat = false;
    for (let i = 0; i < edges.length; i++) {
      if (blockedMask[i] === 0 && danger[i] >= 0.04) {
        anyHeat = true;
        break;
      }
    }
    if (!anyHeat) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < edges.length; i++) {
      if (blockedMask[i] === 1) continue;
      const heat = danger[i];
      if (heat < 0.04) continue;
      const edge = edges[i];
      // Subtle, fast-fading charred/dusty ground scorch strictly capped to ~10-16% alpha
      const outerAlpha = Math.min(0.14, heat * 0.14);
      const innerAlpha = Math.min(0.1, heat * 0.1);

      ctx.strokeStyle = `rgba(${pal.dangerHeatRgb}, ${outerAlpha.toFixed(3)})`;
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.moveTo(edge.ax, edge.ay);
      ctx.lineTo(edge.bx, edge.by);
      ctx.stroke();

      ctx.strokeStyle = `rgba(${pal.dangerHeatCoreRgb}, ${innerAlpha.toFixed(3)})`;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(edge.ax, edge.ay);
      ctx.lineTo(edge.bx, edge.by);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderOpenRouteChevrons(ctx: CanvasRenderingContext2D): void {
    const phase = (this.visualTime * 48) % 64;
    const pal = this.getLiveCanvasPalette();
    ctx.strokeStyle = pal.routeChevron;
    ctx.lineWidth = 2;
    ctx.beginPath();

    for (let n = 0; n < this.routeTable.optionsByNode.length; n++) {
      const opts = this.routeTable.optionsByNode[n];
      if (!opts || opts.length === 0) continue;
      const bestWeighted = opts[0].weightedDist;
      for (let i = 0; i < opts.length; i++) {
        const opt = opts[i];
        if (opt.weightedDist > bestWeighted * 1.22) break;
        const edge = this.graph.edges[opt.edgeIdx];
        const dir = opt.forward ? 1 : -1;
        const ux = edge.ux * dir;
        const uy = edge.uy * dir;
        const sx = opt.forward ? edge.ax : edge.bx;
        const sy = opt.forward ? edge.ay : edge.by;

        for (let d = phase; d < edge.length - 16; d += 64) {
          if (d < 16) continue;
          const cx = sx + ux * d;
          const cy = sy + uy * d;
          ctx.moveTo(cx - ux * 5 - edge.nx * 5, cy - uy * 5 - edge.ny * 5);
          ctx.lineTo(cx + ux * 4, cy + uy * 4);
          ctx.lineTo(cx - ux * 5 + edge.nx * 5, cy - uy * 5 + edge.ny * 5);
        }
      }
    }
    ctx.stroke();
  }

  private renderBarricadeSlots(ctx: CanvasRenderingContext2D): void {
    const pal = this.getLiveCanvasPalette();
    const cs = resolveColourSetPalette(
      this.cosmetics.colourSet,
      this.settings.theme,
      '#38bdf8',
      '#0ea5e9'
    );
    const placingBarricade =
      this.pendingPlacement !== null &&
      TOWER_BY_ID[this.pendingPlacement.towerId]?.placementType === 'barricade';
    const snappedId = this.pendingPlacement?.snappedBarricadeSlotId ?? null;
    const pulse = 0.5 + 0.5 * Math.sin(this.visualTime * 4.5);

    for (const slot of this.barricadeSlots) {
      const occupied = this.placedTowers.some((t) => t.barricadeSlotId === slot.id);
      if (occupied) continue;

      const isSnapped = placingBarricade && snappedId === slot.id;
      const isRejected =
        (this.rejectedBarricadeSlotId === slot.id && this.rejectedFlashTimer > 0) ||
        (isSnapped && !this.pendingPlacement!.valid);

      ctx.save();
      ctx.translate(slot.x, slot.y);
      renderEmptyTrapPad25D(ctx, {
        isSnapped,
        isRejected,
        pulse,
        colourSet: cs,
        canvasTheme: pal,
      });
      ctx.restore();
    }
  }

  private renderLaneHazardsAndAuras(ctx: CanvasRenderingContext2D): void {
    const t = this.visualTime;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.8);
    const pal = this.getLiveCanvasPalette();
    const trapColourSet = resolveColourSetPalette(
      this.cosmetics.colourSet,
      this.settings.theme,
      '#f97316',
      '#fb923c'
    );

    // 1. 2.5D Theme-Matched Spike Strip & Slime Strip full-lane recessed housings
    for (let i = 0; i < this.placedTowers.length; i++) {
      const st = this.placedTowers[i];
      if (!st.barricadeSlotId) continue;
      if (st.barricadeBranch !== 'spike_strip' && st.barricadeBranch !== 'slime_strip') {
        continue;
      }
      const slot = this.barricadeSlots.find((s) => s.id === st.barricadeSlotId);
      if (!slot) continue;

      for (const eid of slot.blocksEdges) {
        const eIdx = this.graph.edgeIndexById[eid];
        if (eIdx === undefined) continue;
        const edge = this.graph.edges[eIdx];
        if (st.barricadeBranch === 'spike_strip') {
          const triggerPhase = 0.25 + 0.75 * (this.edgeSpikeTrigger[eIdx] ?? 0);
          renderLaneSpikeStrip25D(
            ctx,
            edge,
            st.barricadeTier,
            triggerPhase,
            trapColourSet,
            pal
          );
        } else {
          renderLaneSlimeStrip25D(
            ctx,
            edge,
            st.barricadeTier,
            t,
            trapColourSet,
            pal
          );
        }
      }
    }

    // 2. Radar Buff Relay auras & link lines
    for (let i = 0; i < this.placedTowers.length; i++) {
      const st = this.placedTowers[i];
      const def = TOWER_BY_ID[st.towerId];
      if (!def || def.archetype !== 'radar') continue;
      const stats = resolveTowerCombatStats(def, st.trackRanks, this.modifiers);
      const isSelected = st.instanceId === this.inspectedTowerId;

      ctx.save();
      ctx.strokeStyle = isSelected
        ? 'rgba(20, 184, 166, 0.65)'
        : `rgba(20, 184, 166, ${(0.18 + pulse * 0.1).toFixed(3)})`;
      ctx.fillStyle = isSelected
        ? 'rgba(20, 184, 166, 0.08)'
        : 'rgba(20, 184, 166, 0.03)';
      ctx.lineWidth = isSelected ? 2 : 1.2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(st.x, st.y, stats.range, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw uplink beams to nearby combat turrets when selected or subtle when idle
      ctx.strokeStyle = isSelected
        ? 'rgba(94, 234, 212, 0.58)'
        : 'rgba(45, 212, 191, 0.22)';
      ctx.lineWidth = isSelected ? 1.8 : 1.0;
      for (let j = 0; j < this.placedTowers.length; j++) {
        const ally = this.placedTowers[j];
        if (ally.instanceId === st.instanceId || ally.barricadeSlotId !== null) continue;
        const aDef = TOWER_BY_ID[ally.towerId];
        if (!aDef || aDef.archetype === 'radar') continue;
        const dx = ally.x - st.x;
        const dy = ally.y - st.y;
        if (dx * dx + dy * dy <= stats.range * stats.range) {
          ctx.beginPath();
          ctx.moveTo(st.x, st.y);
          ctx.lineTo(ally.x, ally.y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 3. Spotlight Beacon rotatable vision cones
    for (let i = 0; i < this.placedTowers.length; i++) {
      const st = this.placedTowers[i];
      if (st.barricadeBranch !== 'spotlight') continue;
      const bs = resolveBarricadeBranchStats('spotlight', st.barricadeTier);
      const isSelected = st.instanceId === this.inspectedTowerId;
      const isDrafting = isSelected && this.reaimingSpotlight;
      const coneAngle = isDrafting
        ? this.spotlightDraftAngle ?? st.angle
        : st.angle;
      const halfCone = bs.spotlightConeAngleRad * 0.5;
      const r = bs.spotlightRange;

      ctx.save();
      const grad = ctx.createRadialGradient(st.x, st.y, 12, st.x, st.y, r);
      grad.addColorStop(0, isDrafting ? 'rgba(250, 204, 21, 0.36)' : 'rgba(250, 204, 21, 0.24)');
      grad.addColorStop(0.75, 'rgba(250, 204, 21, 0.12)');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.arc(st.x, st.y, r, coneAngle - halfCone, coneAngle + halfCone);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isDrafting
        ? 'rgba(250, 204, 21, 0.9)'
        : isSelected
          ? 'rgba(250, 204, 21, 0.65)'
          : 'rgba(250, 204, 21, 0.32)';
      ctx.lineWidth = isDrafting ? 2.2 : 1.4;
      if (isDrafting) ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.arc(st.x, st.y, r, coneAngle - halfCone, coneAngle + halfCone);
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 4. Subtle platform snap hint when dragging a combat turret
    if (this.pendingPlacement) {
      const pDef = TOWER_BY_ID[this.pendingPlacement.towerId];
      if (pDef && pDef.placementType !== 'barricade') {
        for (const t of this.placedTowers) {
          if (t.barricadeBranch === 'turret_platform' && t.mountedTowerId === null) {
            const isSnapped = this.pendingPlacement.snappedPlatformBarricadeId === t.instanceId;
            ctx.save();
            ctx.strokeStyle = isSnapped ? pal.selectionRing : pal.rangeStroke;
            ctx.lineWidth = isSnapped ? 3 : 1.8;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.arc(t.x, t.y, 26, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }
        }
      }
    }
  }

  private getTowerMasteryLevel(towerId: string): number {
    const ranks = this.saveSnapshot?.turretUpgradeRanks;
    if (!ranks) return 0;
    return (
      (ranks[`${towerId}:damage`] ?? 0) +
      (ranks[`${towerId}:fireRate`] ?? 0) +
      (ranks[`${towerId}:secondary`] ?? 0)
    );
  }

  private renderPlacedTowers(ctx: CanvasRenderingContext2D): void {
    const showAllFootprints = this.pendingPlacement !== null;
    const pal = this.getLiveCanvasPalette();
    const zoomScale = this.camera.zoom * this.dpr;
    const dprBucket = quantizeDprBucket(zoomScale);

    // Pass 1: Barricades & Turret Platforms underneath perched combat turrets
    for (const st of this.placedTowers) {
      if (st.barricadeSlotId === null) continue;
      const isSelected = st.instanceId === this.inspectedTowerId;
      const isHovered = st.instanceId === this.hoveredTowerId;
      this.renderPlacedBarricade(ctx, st, isSelected || isHovered);
    }

    // Pass 2: All combat turrets (drawn cleanly on top of Turret Platforms)
    for (const st of this.placedTowers) {
      if (st.barricadeSlotId !== null) continue;
      const isSelected = st.instanceId === this.inspectedTowerId;
      const isHovered = st.instanceId === this.hoveredTowerId;
      const def = TOWER_BY_ID[st.towerId];
      const normRanks = normalizeTrackRanks(st.trackRanks);
      const activePreviewTrack = isSelected ? this.previewUpgradeTrack : null;
      const displayRanks = activePreviewTrack
        ? getPreviewTrackRanks(normRanks, activePreviewTrack)
        : normRanks;
      const totalUpgrades = def ? countPurchasedTrackUpgrades(def, displayRanks) : 0;
      const flashAmt =
        st.recoil > 0.35 ? Math.min(1, (st.recoil - 0.35) / 0.65) : 0;
      const lod = st.footprintRadius * zoomScale >= 22 ? 'high' : 'low';
      this.renderTowerBody(
        ctx,
        st.x,
        st.y,
        st.towerId,
        displayRanks.uniquePerk,
        totalUpgrades,
        st.angle,
        st.recoil,
        st.flameVisualTimer,
        isSelected,
        isHovered,
        1.0,
        displayRanks,
        activePreviewTrack,
        st.visual,
        flashAmt,
        lod,
        dprBucket
      );
      // Shooting muzzle flash animation tinted by equipped EffectSet (barrel turrets only)
      const tipDist = def ? getTowerMuzzleTipDist(def.archetype, st.footprintRadius) : 0;
      if (
        flashAmt > 0 &&
        def &&
        tipDist > 0 &&
        def.archetype !== 'flamethrower'
      ) {
        const fx = st.x + Math.cos(st.angle) * tipDist;
        const fy = st.y + Math.sin(st.angle) * tipDist;
        const flashR = 3.2 + flashAmt * 5.2;
        ctx.save();
        ctx.globalAlpha = 0.45 + flashAmt * 0.45;
        ctx.fillStyle = this.effectSet.muzzleFlash.glowColor;
        ctx.beginPath();
        ctx.arc(fx, fy, flashR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = this.effectSet.muzzleFlash.coreColor;
        ctx.beginPath();
        ctx.arc(fx, fy, flashR * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (showAllFootprints || isSelected) {
        ctx.save();
        ctx.strokeStyle = isSelected ? pal.selectionRing : pal.footprintRing;
        ctx.lineWidth = isSelected ? 2 : 1.3;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.footprintRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private renderPlacedBarricade(
    ctx: CanvasRenderingContext2D,
    st: PlacedTower,
    highlighted: boolean
  ): void {
    const pal = this.getLiveCanvasPalette();
    const def = TOWER_BY_ID[st.towerId];
    const colourSet = resolveColourSetPalette(
      this.cosmetics.colourSet,
      this.settings.theme,
      def?.accentColor ?? '#eab308',
      def?.secondaryColor ?? '#ca8a04'
    );
    const slot = st.barricadeSlotId
      ? this.barricadeSlots.find((s) => s.id === st.barricadeSlotId)
      : null;
    const wouldSealAll =
      Boolean(st.barricadeIsBlueprint) && slot
        ? !validateBarricadePlacement(
            this.graph,
            this.blockedEdgeIds,
            slot.blocksEdges
          ).valid
        : false;
    let triggerPhase = 0.35;
    if (st.barricadeBranch === 'spike_strip' && slot) {
      let maxTrig = 0;
      for (const eid of slot.blocksEdges) {
        const eIdx = this.graph.edgeIndexById[eid];
        if (eIdx !== undefined) {
          maxTrig = Math.max(maxTrig, this.edgeSpikeTrigger[eIdx] ?? 0);
        }
      }
      triggerPhase = 0.25 + 0.75 * maxTrig;
    }
    const spotlightAngle =
      this.reaimingSpotlight && st.instanceId === this.inspectedTowerId
        ? this.spotlightDraftAngle ?? st.angle
        : st.angle;
    const lod =
      st.footprintRadius * this.camera.zoom * this.dpr >= 22 ? 'high' : 'low';

    ctx.save();
    ctx.translate(st.x, st.y);
    getRegisteredTurretSpritePack(this.cosmetics.turretPack).drawTrap(ctx, {
      branch: st.barricadeBranch,
      tier: st.barricadeTier,
      isBlueprint: Boolean(st.barricadeIsBlueprint),
      wouldSealAll,
      hasLure: Boolean(st.barricadeLurePurchased),
      hasMountedTower: st.mountedTowerId !== null,
      spotlightAngle,
      triggerPhase,
      highlighted,
      lod,
      time: this.visualTime,
      colourSet,
      canvasTheme: pal,
    });
    ctx.restore();
  }

  private renderTowerBody(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    towerId: string,
    perkRank: number,
    totalUpgrades: number,
    angle: number,
    recoil: number,
    flameVisualTimer: number,
    isSelected: boolean,
    isHovered: boolean,
    alpha: number,
    trackRanks?: TowerTrackRanks,
    previewHighlightTrack?: TowerTrackId | null,
    visual?: TurretVisualRuntime,
    muzzleFlash = 0,
    lod: 'low' | 'high' = 'high',
    dprBucket = 2
  ): void {
    renderTowerSilhouette(ctx, {
      x,
      y,
      towerId,
      trackRanks,
      perkRank,
      totalUpgrades,
      angle,
      recoil,
      spinPhase: visual?.spinPhase,
      chargeLevel: visual?.chargeLevel,
      barrelHeat: visual?.barrelHeat ?? 0,
      muzzleFlash,
      firing: flameVisualTimer > 0 || recoil > 0.25,
      masteryLevel: this.getTowerMasteryLevel(towerId),
      lod,
      dprBucket,
      visualTime: this.visualTime,
      isSelected,
      isHovered,
      alpha,
      previewHighlightTrack: previewHighlightTrack ?? null,
      spritePackId: this.cosmetics.turretPack,
      colourSetId: this.cosmetics.colourSet,
      effectPackId: this.cosmetics.effectPack,
      themeId: this.settings.theme,
    });
  }

  /**
   * Draws live range circle + geometric LOS dead-zone shading, Railgun locked cone,
   * or Mortar minRange dead-zone + targetable blast/scatter zone.
   */
  private renderRangeAndLosOverlays(ctx: CanvasRenderingContext2D): void {
    if (!this.isInteractiveMatch()) return;

    let x = 0;
    let y = 0;
    let baseRange = 0;
    let range = 0;
    let buffSource: 'radar' | 'platform' | 'both' | null = null;
    let previewRange: number | null = null;
    let ignoresLOS = true;
    let accentValid = true;
    let barricadeSlotId: string | null = null;
    let mortarOverlay: {
      minRange: number;
      targetX: number | null;
      targetY: number | null;
      scatterRadius: number;
      splashRadius: number;
      previewScatterRadius: number | null;
      previewSplashRadius: number | null;
      targetValid: boolean;
    } | null = null;
    let railgunOverlay: {
      aimAngle: number;
      coneAngleRad: number;
      baseRange: number;
      range: number;
      buffSource: 'radar' | 'platform' | 'both' | null;
      previewConeAngleRad: number | null;
      previewRange: number | null;
      isAiming: boolean;
    } | null = null;

    const resolveBuffSource = (b: {
      radarLinked: boolean;
      platformLinked: boolean;
      rangeMult: number;
    }): 'radar' | 'platform' | 'both' | null => {
      if (b.rangeMult <= 1.001) return null;
      if (b.radarLinked && b.platformLinked) return 'both';
      if (b.radarLinked) return 'radar';
      if (b.platformLinked) return 'platform';
      return null;
    };

    if (this.pendingPlacement) {
      const p = this.pendingPlacement;
      const def = TOWER_BY_ID[p.towerId];
      if (!def) return;
      if (def.placementType === 'barricade') {
        barricadeSlotId = p.snappedBarricadeSlotId;
        accentValid = p.valid && p.affordable;
      } else if (def.archetype === 'mortar') {
        const stats = resolveTowerCombatStats(def, createDefaultTrackRanks(), this.modifiers);
        x = p.worldX;
        y = p.worldY;
        accentValid = p.valid && p.affordable;
        const minR = def.minRange ?? MORTAR_DEFAULT_MIN_RANGE;
        const targetValid =
          p.phase === 'aiming' && p.targetX !== null && p.targetY !== null
            ? validateMortarTargetPoint(x, y, p.targetX, p.targetY, minR).valid
            : true;
        const activeTx = p.phase === 'aiming' ? p.targetX : null;
        const activeTy = p.phase === 'aiming' ? p.targetY : null;
        const effectiveScatter =
          activeTx !== null && activeTy !== null
            ? computeMortarDistanceScatterRadius(
                stats.scatterRadius,
                x,
                y,
                activeTx,
                activeTy,
                minR
              )
            : stats.scatterRadius;
        mortarOverlay = {
          minRange: minR,
          targetX: activeTx,
          targetY: activeTy,
          scatterRadius: effectiveScatter,
          splashRadius: stats.splashRadius,
          previewScatterRadius: null,
          previewSplashRadius: null,
          targetValid,
        };
      } else if (def.archetype === 'railgun') {
        const stats = resolveTowerCombatStats(def, createDefaultTrackRanks(), this.modifiers);
        const extBuff = this.getExternalBuffsAtPosition(
          p.worldX,
          p.worldY,
          p.snappedPlatformBarricadeId
        );
        x = p.worldX;
        y = p.worldY;
        baseRange = stats.range;
        range = stats.range * extBuff.rangeMult;
        buffSource = resolveBuffSource(extBuff);
        ignoresLOS = false;
        accentValid = p.valid && p.affordable;
        if (p.phase === 'aiming') {
          railgunOverlay = {
            aimAngle: p.aimAngle,
            coneAngleRad: stats.coneAngleRad,
            baseRange,
            range,
            buffSource,
            previewConeAngleRad: null,
            previewRange: null,
            isAiming: true,
          };
        }
      } else {
        const stats = resolveTowerCombatStats(def, createDefaultTrackRanks(), this.modifiers);
        const extBuff =
          def.archetype === 'radar'
            ? { rangeMult: 1, radarLinked: false, platformLinked: false }
            : this.getExternalBuffsAtPosition(
                p.worldX,
                p.worldY,
                p.snappedPlatformBarricadeId
              );
        x = p.worldX;
        y = p.worldY;
        baseRange = stats.range;
        range = stats.range * extBuff.rangeMult;
        buffSource = resolveBuffSource(extBuff);
        ignoresLOS = Boolean(def.ignoresLOS);
        accentValid = p.valid && p.affordable;
      }
    } else if (this.inspectedTowerId !== null) {
      const st = this.findTowerByInstanceId(this.inspectedTowerId);
      if (!st) return;
      if (st.barricadeSlotId) {
        barricadeSlotId = st.barricadeSlotId;
      } else {
        const def = TOWER_BY_ID[st.towerId];
        if (!def) return;
        const normRanks = normalizeTrackRanks(st.trackRanks);
        const stats = resolveTowerCombatStats(def, normRanks, this.modifiers);
        const extBuff =
          def.archetype === 'radar'
            ? { rangeMult: 1, radarLinked: false, platformLinked: false }
            : this.getTowerExternalBuffs(st);
        const previewStats = this.previewUpgradeTrack
          ? resolveTowerCombatStats(
              def,
              getPreviewTrackRanks(normRanks, this.previewUpgradeTrack),
              this.modifiers
            )
          : null;
        x = st.x;
        y = st.y;
        if (def.archetype === 'mortar') {
          const minR = def.minRange ?? MORTAR_DEFAULT_MIN_RANGE;
          const activeTx = this.retargetingMortar
            ? this.retargetDraftWorld?.x ?? st.mortarTargetX
            : st.mortarTargetX;
          const activeTy = this.retargetingMortar
            ? this.retargetDraftWorld?.y ?? st.mortarTargetY
            : st.mortarTargetY;
          const targetValid =
            activeTx !== null && activeTy !== null
              ? validateMortarTargetPoint(x, y, activeTx, activeTy, minR).valid
              : true;
          mortarOverlay = {
            minRange: minR,
            targetX: activeTx,
            targetY: activeTy,
            scatterRadius: stats.scatterRadius,
            splashRadius: stats.splashRadius,
            previewScatterRadius: previewStats ? previewStats.scatterRadius : null,
            previewSplashRadius: previewStats ? previewStats.splashRadius : null,
            targetValid,
          };
        } else if (def.archetype === 'railgun') {
          const effR = stats.range * extBuff.rangeMult;
          railgunOverlay = {
            aimAngle: st.railgunAimAngle ?? st.angle,
            coneAngleRad: stats.coneAngleRad,
            baseRange: stats.range,
            range: effR,
            buffSource: resolveBuffSource(extBuff),
            previewConeAngleRad: previewStats ? previewStats.coneAngleRad : null,
            previewRange: previewStats ? previewStats.range * extBuff.rangeMult : null,
            isAiming: false,
          };
        } else {
          baseRange = stats.range;
          range = stats.range * extBuff.rangeMult;
          buffSource = resolveBuffSource(extBuff);
          previewRange = previewStats ? previewStats.range * extBuff.rangeMult : null;
          ignoresLOS = Boolean(def.ignoresLOS);
        }
      }
    } else {
      return;
    }

    if (barricadeSlotId) {
      const slot = this.barricadeSlots.find((s) => s.id === barricadeSlotId);
      if (slot) {
        ctx.save();
        ctx.strokeStyle = accentValid
          ? 'rgba(234, 179, 8, 0.58)'
          : 'rgba(239, 68, 68, 0.85)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        for (const eid of slot.blocksEdges) {
          const eIdx = this.graph.edgeIndexById[eid];
          if (eIdx === undefined) continue;
          const e = this.graph.edges[eIdx];
          ctx.moveTo(e.ax, e.ay);
          ctx.lineTo(e.bx, e.by);
        }
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    // Mortar dead-zone ring (minRange) + targetable scatter/blast overlay + 2-stage ghost preview
    if (mortarOverlay) {
      const {
        minRange,
        targetX,
        targetY,
        scatterRadius,
        splashRadius,
        previewScatterRadius,
        previewSplashRadius,
        targetValid,
      } = mortarOverlay;
      ctx.save();

      // Subtle dashed red/amber minimum-range dead-zone centered on the Mortar
      ctx.beginPath();
      ctx.arc(x, y, minRange, 0, Math.PI * 2);
      ctx.fillStyle = targetValid
        ? 'rgba(239, 68, 68, 0.055)'
        : 'rgba(239, 68, 68, 0.16)';
      ctx.fill();
      ctx.strokeStyle = targetValid
        ? 'rgba(248, 113, 113, 0.55)'
        : 'rgba(239, 68, 68, 0.92)';
      ctx.lineWidth = targetValid ? 1.5 : 2.1;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Clean MIN 72u tag on top edge of dead-zone ring
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = targetValid
        ? 'rgba(252, 165, 165, 0.85)'
        : 'rgba(254, 202, 202, 0.98)';
      ctx.fillText(`MIN ${Math.round(minRange)}u`, x, y - minRange - 8);

      if (targetX !== null && targetY !== null) {
        // Dashed trajectory arc line from Mortar to Target
        ctx.strokeStyle = targetValid
          ? 'rgba(74, 222, 128, 0.45)'
          : 'rgba(248, 113, 113, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(targetX, targetY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Outer scatter+splash preview ring
        const outerR = scatterRadius + splashRadius * 0.5;
        ctx.beginPath();
        ctx.arc(targetX, targetY, outerR, 0, Math.PI * 2);
        ctx.fillStyle = targetValid
          ? 'rgba(34, 197, 94, 0.09)'
          : 'rgba(239, 68, 68, 0.16)';
        ctx.fill();
        ctx.strokeStyle = targetValid
          ? 'rgba(74, 222, 128, 0.42)'
          : 'rgba(248, 113, 113, 0.75)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Inner scatter accuracy ring
        ctx.beginPath();
        ctx.arc(targetX, targetY, Math.max(8, scatterRadius), 0, Math.PI * 2);
        ctx.fillStyle = targetValid
          ? 'rgba(74, 222, 128, 0.12)'
          : 'rgba(239, 68, 68, 0.24)';
        ctx.fill();
        ctx.strokeStyle = targetValid ? '#4ade80' : '#ef4444';
        ctx.lineWidth = 2;
        ctx.stroke();

        // 2-stage Upgrade Preview ghost rings: expanded outer splash & tightened inner scatter
        if (previewSplashRadius !== null && previewSplashRadius > splashRadius + 0.5) {
          const previewOuterR =
            (previewScatterRadius ?? scatterRadius) + previewSplashRadius * 0.5;
          const ghostSplashR = Math.max(outerR + 4, previewOuterR);
          ctx.beginPath();
          ctx.arc(targetX, targetY, ghostSplashR, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.96)';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([6, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
          const blastLabel = `BLAST ${Math.round(previewSplashRadius)}u`;
          const bw = ctx.measureText(blastLabel).width + 10;
          const overlayPal = this.getLiveCanvasPalette();
          ctx.fillStyle = overlayPal.uiSurface;
          ctx.fillRect(targetX - bw * 0.5, targetY - ghostSplashR - 17, bw, 15);
          ctx.fillStyle = this.themePalette.isLight ? '#047857' : '#6ee7b7';
          ctx.fillText(blastLabel, targetX, targetY - ghostSplashR - 9.5);
        }

        if (previewScatterRadius !== null && previewScatterRadius < scatterRadius - 0.5) {
          const tightR = Math.max(8, previewScatterRadius);
          ctx.beginPath();
          ctx.arc(targetX, targetY, tightR, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(251, 191, 36, 0.18)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.98)';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([5, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
          const scatLabel = `SCATTER ${Math.round(previewScatterRadius)}u`;
          const sw = ctx.measureText(scatLabel).width + 10;
          const ly = targetY + Math.max(outerR, tightR) + 12;
          const overlayPal = this.getLiveCanvasPalette();
          ctx.fillStyle = overlayPal.uiSurface;
          ctx.fillRect(targetX - sw * 0.5, ly - 7.5, sw, 15);
          ctx.fillStyle = this.themePalette.isLight ? '#b45309' : '#fde047';
          ctx.fillText(scatLabel, targetX, ly);
        }

        // Crisp target crosshair
        ctx.strokeStyle = targetValid ? '#bbf7d0' : '#fecaca';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(targetX - 9, targetY);
        ctx.lineTo(targetX + 9, targetY);
        ctx.moveTo(targetX, targetY - 9);
        ctx.lineTo(targetX, targetY + 9);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // Railgun locked directional firing cone with live LOS wall clipping, 80/20 indicator & ghost preview
    if (railgunOverlay) {
      const {
        aimAngle,
        coneAngleRad,
        range: coneRange,
        previewConeAngleRad,
        previewRange: railPreviewRange,
      } = railgunOverlay;
      const halfCone = coneAngleRad * 0.5;
      const coreRange = coneRange * RAILGUN_CORE_RATIO;
      const segments = 24;
      const tallObs = this.tallObstacles;

      ctx.save();

      // 2-stage Upgrade Preview: translucent dashed expanded cone around current cone
      const hasRailPreviewExpansion =
        (railPreviewRange !== null && railPreviewRange > coneRange + 0.5) ||
        (previewConeAngleRad !== null && previewConeAngleRad > coneAngleRad + 0.005);
      if (hasRailPreviewExpansion) {
        const pRange = Math.max(coneRange, railPreviewRange ?? coneRange);
        const pCone = Math.max(coneAngleRad, previewConeAngleRad ?? coneAngleRad);
        const pHalf = pCone * 0.5;

        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let i = 0; i <= segments; i++) {
          const a = aimAngle - pHalf + (i / segments) * pCone;
          const rx = Math.cos(a);
          const ry = Math.sin(a);
          const dist =
            tallObs.length > 0
              ? clipRayToTallObstacles(x, y, rx, ry, pRange, tallObs)
              : pRange;
          ctx.lineTo(x + rx * dist, y + ry * dist);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.96)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let i = 0; i <= segments; i++) {
        const a = aimAngle - halfCone + (i / segments) * coneAngleRad;
        const rx = Math.cos(a);
        const ry = Math.sin(a);
        const dist =
          tallObs.length > 0
            ? clipRayToTallObstacles(x, y, rx, ry, coneRange, tallObs)
            : coneRange;
        ctx.lineTo(x + rx * dist, y + ry * dist);
      }
      ctx.closePath();

      // Radial gradient clearly separates the 80% full-damage acquisition core from the 20% taper tail
      const coneGrad = ctx.createRadialGradient(x, y, 0, x, y, coneRange);
      coneGrad.addColorStop(0, 'rgba(129, 140, 248, 0.20)');
      coneGrad.addColorStop(RAILGUN_CORE_RATIO, 'rgba(129, 140, 248, 0.16)');
      coneGrad.addColorStop(RAILGUN_CORE_RATIO + 0.008, 'rgba(129, 140, 248, 0.075)');
      coneGrad.addColorStop(1, 'rgba(129, 140, 248, 0.01)');
      ctx.fillStyle = coneGrad;
      ctx.fill();

      // Subtle full outer cone border (fades gently in the tail)
      const borderGrad = ctx.createRadialGradient(x, y, 0, x, y, coneRange);
      borderGrad.addColorStop(0, 'rgba(165, 180, 252, 0.88)');
      borderGrad.addColorStop(RAILGUN_CORE_RATIO, 'rgba(165, 180, 252, 0.78)');
      borderGrad.addColorStop(1, 'rgba(165, 180, 252, 0.22)');
      ctx.strokeStyle = borderGrad;
      ctx.lineWidth = 1.7;
      ctx.stroke();

      // Faint 80% core-boundary arc clipped to tall obstacles
      ctx.strokeStyle = 'rgba(224, 231, 255, 0.56)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      let drawingCoreArc = false;
      ctx.beginPath();
      for (let i = 0; i <= segments; i++) {
        const a = aimAngle - halfCone + (i / segments) * coneAngleRad;
        const rx = Math.cos(a);
        const ry = Math.sin(a);
        const dist =
          tallObs.length > 0
            ? clipRayToTallObstacles(x, y, rx, ry, coneRange, tallObs)
            : coneRange;
        if (dist >= coreRange - 0.5) {
          const px = x + rx * coreRange;
          const py = y + ry * coreRange;
          if (!drawingCoreArc) {
            ctx.moveTo(px, py);
            drawingCoreArc = true;
          } else {
            ctx.lineTo(px, py);
          }
        } else {
          drawingCoreArc = false;
        }
      }
      ctx.stroke();

      // Center aim guide lance line: solid core segment + fainter tail + subtle 80% tick
      const cx = Math.cos(aimAngle);
      const cy = Math.sin(aimAngle);
      const centerDist =
        tallObs.length > 0
          ? clipRayToTallObstacles(x, y, cx, cy, coneRange, tallObs)
          : coneRange;
      const coreCenterDist = Math.min(centerDist, coreRange);
      ctx.strokeStyle = 'rgba(224, 231, 255, 0.68)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + cx * coreCenterDist, y + cy * coreCenterDist);
      ctx.stroke();

      if (centerDist > coreRange + 1) {
        ctx.strokeStyle = 'rgba(199, 210, 254, 0.28)';
        ctx.lineWidth = 1.05;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(x + cx * coreRange, y + cy * coreRange);
        ctx.lineTo(x + cx * centerDist, y + cy * centerDist);
        ctx.stroke();

        // Crisp subtle tick at the 80% mark on the center guide
        const tx = x + cx * coreRange;
        const ty = y + cy * coreRange;
        const perpX = -cy;
        const perpY = cx;
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(224, 231, 255, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(tx - perpX * 6, ty - perpY * 6);
        ctx.lineTo(tx + perpX * 6, ty + perpY * 6);
        ctx.stroke();
      }
      if (railgunOverlay.buffSource && coneRange > railgunOverlay.baseRange + 0.5) {
        const buffColor =
          railgunOverlay.buffSource === 'platform'
            ? 'rgba(251, 191, 36, 0.9)'
            : 'rgba(45, 212, 191, 0.9)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.arc(x, y, railgunOverlay.baseRange, aimAngle - halfCone, aimAngle + halfCone);
        ctx.stroke();

        ctx.strokeStyle = buffColor;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(x, y, coneRange, aimAngle - halfCone, aimAngle + halfCone);
        ctx.stroke();

        ctx.setLineDash([]);
        const buffPct = Math.round((coneRange / railgunOverlay.baseRange - 1) * 100);
        const tag = `+${buffPct}% BUFFED`;
        ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(tag).width + 10;
        const lx = x + cx * Math.min(centerDist, coneRange - 16);
        const ly = y + cy * Math.min(centerDist, coneRange - 16) - 12;
        const overlayPal = this.getLiveCanvasPalette();
        ctx.fillStyle = overlayPal.uiSurface;
        ctx.fillRect(lx - tw * 0.5, ly - 7.5, tw, 15);
        ctx.fillStyle =
          railgunOverlay.buffSource === 'platform'
            ? this.themePalette.isLight
              ? '#b45309'
              : '#fde047'
            : this.themePalette.isLight
              ? '#0f766e'
              : '#5eead4';
        ctx.fillText(tag, lx, ly);
      }
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    if (range <= 0) return;

    const pal = this.getLiveCanvasPalette();
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, range, 0, Math.PI * 2);
    ctx.fillStyle = accentValid ? pal.rangeFill : pal.rangeInvalidFill;
    ctx.fill();

    if (!ignoresLOS && this.tallObstacles.length > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, range, 0, Math.PI * 2);
      ctx.clip();

      for (let i = 0; i < this.tallObstacles.length; i++) {
        const wedge = computeObstacleShadowWedge(x, y, range, this.tallObstacles[i]);
        if (!wedge) continue;

        ctx.fillStyle = pal.losShadow;
        ctx.beginPath();
        ctx.moveTo(wedge.polygon[0].x, wedge.polygon[0].y);
        for (let j = 1; j < wedge.polygon.length; j++) {
          ctx.lineTo(wedge.polygon[j].x, wedge.polygon[j].y);
        }
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
        ctx.fill();

        ctx.strokeStyle = 'rgba(248, 113, 113, 0.52)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(wedge.rayLeft[0].x, wedge.rayLeft[0].y);
        ctx.lineTo(wedge.rayLeft[1].x, wedge.rayLeft[1].y);
        ctx.moveTo(wedge.rayRight[0].x, wedge.rayRight[0].y);
        ctx.lineTo(wedge.rayRight[1].x, wedge.rayRight[1].y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    ctx.strokeStyle = accentValid
      ? buffSource === 'platform'
        ? 'rgba(251, 191, 36, 0.88)'
        : buffSource === 'radar' || buffSource === 'both'
          ? 'rgba(45, 212, 191, 0.88)'
          : pal.rangeStroke
      : pal.rangeInvalidStroke;
    ctx.lineWidth = buffSource ? 1.9 : 1.6;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(x, y, range, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Radar / Turret Platform Buffed Reach: subtle inner dotted base ring + bonus annulus + badge
    if (buffSource && range > baseRange + 0.5) {
      const isPlatform = buffSource === 'platform';
      ctx.beginPath();
      ctx.arc(x, y, range, 0, Math.PI * 2);
      ctx.arc(x, y, baseRange, 0, Math.PI * 2, true);
      ctx.fillStyle = isPlatform
        ? 'rgba(251, 191, 36, 0.11)'
        : 'rgba(45, 212, 191, 0.12)';
      ctx.fill('evenodd');

      ctx.strokeStyle = pal.footprintRing;
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.arc(x, y, baseRange, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const buffPct = Math.round((range / baseRange - 1) * 100);
      const buffSrc =
        buffSource === 'both'
          ? 'RADAR+PLAT'
          : isPlatform
            ? 'PLATFORM'
            : 'RADAR';
      const buffLabel = `+${buffPct}% ${buffSrc}`;
      ctx.font = 'bold 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const bw = ctx.measureText(buffLabel).width + 10;
      const ly = previewRange && previewRange > range + 0.5 ? y + range + 10 : y - range - 10;
      ctx.fillStyle = pal.uiSurface;
      ctx.fillRect(x - bw * 0.5, ly - 7, bw, 14);
      ctx.fillStyle = isPlatform
        ? this.themePalette.isLight
          ? '#b45309'
          : '#fde047'
        : this.themePalette.isLight
          ? '#0f766e'
          : '#5eead4';
      ctx.fillText(buffLabel, x, ly);
    }

    // 2-stage Upgrade Preview: translucent dashed outer range expansion ring
    if (previewRange !== null && previewRange > range + 0.5) {
      ctx.beginPath();
      ctx.arc(x, y, previewRange, 0, Math.PI * 2);
      ctx.arc(x, y, range, 0, Math.PI * 2, true);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.15)';
      ctx.fill('evenodd');

      ctx.strokeStyle = 'rgba(52, 211, 153, 0.96)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(x, y, previewRange, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const deltaU = Math.round(previewRange - range);
      const label = `+${deltaU}u RANGE`;
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lw = ctx.measureText(label).width + 10;
      ctx.fillStyle = pal.uiSurface;
      ctx.fillRect(x - lw * 0.5, y - previewRange - 17, lw, 15);
      ctx.fillStyle = this.themePalette.isLight ? '#047857' : '#6ee7b7';
      ctx.fillText(label, x, y - previewRange - 9.5);
    }

    ctx.restore();
  }

  private renderGhostMultiBadge(ctx: CanvasRenderingContext2D, offsetY: number): void {
    if (!this.isEffectiveMultiPlace()) return;
    const pal = this.getLiveCanvasPalette();
    const isLight = this.themePalette.isLight;
    ctx.save();
    ctx.font = '800 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = 'xMULTI';
    const padW = 46;
    const padH = 16;
    ctx.fillStyle = pal.uiSurface;
    ctx.strokeStyle = pal.rangeStroke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-padW * 0.5, offsetY - padH * 0.5, padW, padH, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isLight ? '#0369a1' : '#7dd3fc';
    ctx.fillText(label, 0, offsetY + 0.5);
    ctx.restore();
  }

  private renderGhostCloneBadge(
    ctx: CanvasRenderingContext2D,
    offsetY: number,
    cost: number,
    ok: boolean
  ): void {
    const pal = this.getLiveCanvasPalette();
    const isLight = this.themePalette.isLight;
    ctx.save();
    ctx.font = '800 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = `CLONE · $${cost.toLocaleString()}`;
    const padW = Math.max(76, ctx.measureText(label).width + 16);
    const padH = 18;
    ctx.fillStyle = pal.uiSurface;
    ctx.strokeStyle = ok ? '#34d399' : '#ef4444';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-padW * 0.5, offsetY - padH * 0.5, padW, padH, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ok
      ? isLight
        ? '#047857'
        : '#6ee7b7'
      : isLight
        ? '#b91c1c'
        : '#fca5a5';
    ctx.fillText(label, 0, offsetY + 0.5);
    ctx.restore();
  }

  private renderPendingPlacementGhost(ctx: CanvasRenderingContext2D): void {
    const p = this.pendingPlacement;
    if (!p || !this.isInteractiveMatch()) return;
    const def = TOWER_BY_ID[p.towerId];
    if (!def) return;

    const ok = p.valid && p.affordable;
    const pal = this.getLiveCanvasPalette();

    if (def.placementType === 'barricade') {
      ctx.save();
      ctx.translate(p.worldX, p.worldY);
      ctx.fillStyle = ok ? 'rgba(16, 185, 129, 0.25)' : pal.rangeInvalidFill;
      ctx.strokeStyle = ok ? '#34d399' : pal.rangeInvalidStroke;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-20, -14, 40, 28, 5);
      ctx.fill();
      ctx.stroke();
      this.renderGhostMultiBadge(ctx, -24);
      ctx.restore();
      return;
    }

    const cloneSrc = p.cloneSource;
    const previewAngle = cloneSrc
      ? cloneSrc.railgunAimAngle ?? cloneSrc.sourceAngle
      : p.phase === 'aiming'
        ? p.aimAngle
        : 0;
    this.renderTowerBody(
      ctx,
      p.worldX,
      p.worldY,
      p.towerId,
      cloneSrc ? cloneSrc.trackRanks.uniquePerk : 0,
      cloneSrc ? countPurchasedTrackUpgrades(def, cloneSrc.trackRanks) : 0,
      previewAngle,
      0,
      0,
      p.phase === 'aiming',
      false,
      p.phase === 'aiming' ? 0.94 : 0.78,
      cloneSrc ? cloneSrc.trackRanks : undefined
    );

    const r = def.footprintRadius;
    const colR = getTowerCollisionHitboxRadius(r);
    ctx.save();
    ctx.translate(p.worldX, p.worldY);

    ctx.fillStyle =
      p.phase === 'aiming'
        ? pal.rangeFill
        : ok
          ? 'rgba(52, 211, 153, 0.16)'
          : pal.rangeInvalidFill;
    ctx.beginPath();
    ctx.arc(0, 0, colR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle =
      p.phase === 'aiming' ? pal.rangeStroke : ok ? '#34d399' : pal.rangeInvalidStroke;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, colR, 0, Math.PI * 2);
    ctx.stroke();

    if (ok || p.phase === 'aiming') {
      ctx.strokeStyle = pal.footprintRing;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (p.phase === 'locked') {
      ctx.strokeStyle = ok ? pal.selectionRing : pal.rangeInvalidStroke;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-r - 5, 0);
      ctx.lineTo(-r - 1, 0);
      ctx.moveTo(r + 1, 0);
      ctx.lineTo(r + 5, 0);
      ctx.moveTo(0, -r - 5);
      ctx.lineTo(0, -r - 1);
      ctx.moveTo(0, r + 1);
      ctx.lineTo(0, r + 5);
      ctx.stroke();
    }

    if (cloneSrc) {
      this.renderGhostCloneBadge(ctx, -r - 22, p.cost, ok);
    } else {
      this.renderGhostMultiBadge(ctx, -r - 14);
    }
    ctx.restore();
  }

  /**
   * Alpha / Dev Tools: `DEBUG_HITBOXES` wireframe overlay.
   * Renders outer visible sprite bounds (dashed amber) vs. tightened real collision hitboxes
   * (solid lime for zombies/bosses, cyan for turrets/barricades, magenta for projectiles/beams)
   * plus generous 48px+ mobile touch-tap rings (faint dotted sky-blue).
   */
  private renderDebugHitboxesOverlay(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    // 1. Obstacles, Water Shoreline Polygons & Base Core collision bounds
    const { width: mapW, height: mapH } = getLevelDimensions(this.level);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([]);
    for (const wz of this.level.waterZones) {
      const { pts } = getWaterZoneShorelinePolygon(wz, mapW, mapH, 0);
      if (pts.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.closePath();
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    for (const obs of this.level.mapObstacles) {
      if (!obs.blocksPlacement) continue;
      if (obs.shape.kind === 'rect') {
        ctx.strokeRect(obs.shape.x, obs.shape.y, obs.shape.width, obs.shape.height);
      } else if (obs.shape.kind === 'circle') {
        ctx.beginPath();
        ctx.arc(obs.shape.x, obs.shape.y, obs.shape.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    for (const n of this.level.nodes) {
      if (n.kind === 'base') {
        ctx.beginPath();
        ctx.arc(n.x, n.y, BASE_NODE_RADIUS, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);

    // 2. Placed Turrets, Barricades & Lane Hazard Strips
    for (let i = 0; i < this.placedTowers.length; i++) {
      const st = this.placedTowers[i];
      if (st.barricadeSlotId !== null) {
        const box = getBarricadeHitboxBounds(st.barricadeBranch);
        // Outer visible sprite box (amber dashed)
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(
          st.x - box.visualHalfW,
          st.y - box.visualHalfH,
          box.visualHalfW * 2,
          box.visualHalfH * 2
        );
        // Tightened 78% collision core box (solid cyan)
        ctx.setLineDash([]);
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 1.7;
        ctx.strokeRect(
          st.x - box.coreHalfW,
          st.y - box.coreHalfH,
          box.coreHalfW * 2,
          box.coreHalfH * 2
        );

        // Spike/Slime strip lane hazard bounds
        if (st.barricadeBranch === 'spike_strip' || st.barricadeBranch === 'slime_strip') {
          const slot = this.barricadeSlots.find((s) => s.id === st.barricadeSlotId);
          if (slot) {
            for (const eid of slot.blocksEdges) {
              const eIdx = this.graph.edgeIndexById[eid];
              if (eIdx === undefined) continue;
              const edge = this.graph.edges[eIdx];
              // Outer visual strip half-width (dashed amber)
              ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
              ctx.lineWidth = 1.1;
              ctx.setLineDash([4, 4]);
              for (const sign of [-1, 1]) {
                ctx.beginPath();
                ctx.moveTo(
                  edge.ax + edge.nx * LANE_HAZARD_VISUAL_HALF_WIDTH * sign,
                  edge.ay + edge.ny * LANE_HAZARD_VISUAL_HALF_WIDTH * sign
                );
                ctx.lineTo(
                  edge.bx + edge.nx * LANE_HAZARD_VISUAL_HALF_WIDTH * sign,
                  edge.by + edge.ny * LANE_HAZARD_VISUAL_HALF_WIDTH * sign
                );
                ctx.stroke();
              }
              // Tightened 78% hazard core half-width (solid cyan)
              ctx.setLineDash([]);
              ctx.strokeStyle = '#22d3ee';
              ctx.lineWidth = 1.5;
              for (const sign of [-1, 1]) {
                ctx.beginPath();
                ctx.moveTo(
                  edge.ax + edge.nx * LANE_HAZARD_CORE_HALF_WIDTH * sign,
                  edge.ay + edge.ny * LANE_HAZARD_CORE_HALF_WIDTH * sign
                );
                ctx.lineTo(
                  edge.bx + edge.nx * LANE_HAZARD_CORE_HALF_WIDTH * sign,
                  edge.by + edge.ny * LANE_HAZARD_CORE_HALF_WIDTH * sign
                );
                ctx.stroke();
              }
            }
          }
        }
      } else {
        const spriteR = st.footprintRadius;
        const coreR = getTowerCollisionHitboxRadius(spriteR);
        const tapR = getInteractiveTapRadiusWorld(spriteR, this.camera.zoom);

        // Generous 48px+ mobile touch-tap padding ring (subtle dotted sky)
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.arc(st.x, st.y, tapR, 0, Math.PI * 2);
        ctx.stroke();

        // Outer visible sprite radius (dashed amber)
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(st.x, st.y, spriteR, 0, Math.PI * 2);
        ctx.stroke();

        // Tightened 80% collision hitbox radius (solid cyan)
        ctx.setLineDash([]);
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(st.x, st.y, coreR, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 3. Active Pending Ghost wireframe
    if (this.pendingPlacement) {
      const pDef = TOWER_BY_ID[this.pendingPlacement.towerId];
      if (pDef && pDef.placementType !== 'barricade') {
        const spriteR = pDef.footprintRadius;
        const coreR = getTowerCollisionHitboxRadius(spriteR);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(this.pendingPlacement.worldX, this.pendingPlacement.worldY, spriteR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(this.pendingPlacement.worldX, this.pendingPlacement.worldY, coreR, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 4. Zombies & Bosses (batched outer sprite dashed vs batched 78% combat hitbox solid lime)
    const ep = this.enemies;
    if (ep.activeCount > 0) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
      ctx.lineWidth = 1.05;
      ctx.setLineDash([2.5, 2.5]);
      ctx.beginPath();
      for (let k = 0; k < ep.activeCount; k++) {
        const idx = ep.activeList[k];
        if (ep.koTimer[idx] > 0) continue;
        const vr = ep.radius[idx];
        ctx.moveTo(ep.x[idx] + vr, ep.y[idx]);
        ctx.arc(ep.x[idx], ep.y[idx], vr, 0, Math.PI * 2);
      }
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let k = 0; k < ep.activeCount; k++) {
        const idx = ep.activeList[k];
        if (ep.koTimer[idx] > 0) continue;
        const cr = getEnemyCombatHitboxRadius(ep.radius[idx]);
        ctx.moveTo(ep.x[idx] + cr, ep.y[idx]);
        ctx.arc(ep.x[idx], ep.y[idx], cr, 0, Math.PI * 2);
      }
      ctx.stroke();
    }

    // 5. Projectiles & Railgun Beams
    const pp = this.projectiles;
    if (pp.activeCount > 0) {
      for (let k = 0; k < pp.activeCount; k++) {
        const idx = pp.activeList[k];
        const kind = pp.kind[idx];
        if (kind === PROJ_CRYO_RING || kind === PROJ_LIGHTNING) continue;
        if (kind === PROJ_RAIL) {
          const sx = pp.startX[idx];
          const sy = pp.startY[idx];
          const ex = pp.targetX[idx];
          const ey = pp.targetY[idx];
          const len = Math.hypot(ex - sx, ey - sy);
          if (len > 1) {
            const nx = -(ey - sy) / len;
            const ny = (ex - sx) / len;
            const coreW = getProjectileCollisionRadius(PROJ_RAIL);
            ctx.setLineDash([]);
            ctx.strokeStyle = '#f472b6';
            ctx.lineWidth = 1.3;
            for (const sign of [-1, 1]) {
              ctx.beginPath();
              ctx.moveTo(sx + nx * coreW * sign, sy + ny * coreW * sign);
              ctx.lineTo(ex + nx * coreW * sign, ey + ny * coreW * sign);
              ctx.stroke();
            }
          }
          continue;
        }
        const visR = getProjectileVisualRadius(kind);
        const colR = getProjectileCollisionRadius(kind);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.arc(pp.x[idx], pp.y[idx], visR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(pp.x[idx], pp.y[idx], colR, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private renderDebugHitboxesLegend(ctx: CanvasRenderingContext2D): void {
    const pal = this.getLiveCanvasPalette();
    const isCompact = this.cssWidth < 520;
    ctx.save();
    ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    const text = isCompact
      ? 'HITBOXES · SOLID: CORE · DASH: SPRITE · DOT: TAP'
      : 'DEBUG_HITBOXES · SOLID: HITBOX (78-80%) · DASHED: SPRITE · DOTTED: 48px+ TAP';
    const tw = Math.min(this.cssWidth - 16, ctx.measureText(text).width + 18);
    const x = Math.max(8, this.cssWidth - tw - 10);
    const y = isCompact ? 44 : 8;
    ctx.fillStyle = pal.uiSurface;
    ctx.strokeStyle = pal.rangeStroke;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(x, y, tw, 20, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.uiText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 9, y + 10.5, tw - 16);
    ctx.restore();
  }

  private renderEnemiesBatched(ctx: CanvasRenderingContext2D): void {
    const pool = this.enemies;
    const count = pool.activeCount;
    if (count === 0) return;

    const pal = this.getLiveCanvasPalette();
    const activeList = pool.activeList;
    const types = pool.type;
    const isBossArr = pool.isBoss;
    const xs = pool.x;
    const ys = pool.y;
    const angles = pool.angle;
    const radii = pool.radius;
    const hitFlash = pool.hitFlash;
    const heavyFlash = pool.heavyFlash;
    const slowTimer = pool.slowTimer;
    const burnTimer = pool.burnTimer;
    const shredTimer = pool.shredTimer;
    const stunTimer = pool.stunTimer;
    const rallyTimer = pool.rallyTimer;
    const bioShieldHp = pool.bioShieldHp;
    const bioShieldMaxHp = pool.bioShieldMaxHp;
    const koTimer = pool.koTimer;
    const hps = pool.hp;
    const maxHps = pool.maxHp;

    const ePack = this.enemyPack;
    const fx = this.effectPalette;
    const seeds = pool.seed;
    const emberPhase = this.visualTime * 6.5;

    // =========================================================================
    // PASS 1: Standard & Specialist Swarm Enemies — strictly UNDER all Bosses
    // =========================================================================
    for (let t = 0; t < ENEMY_BY_CODE.length; t++) {
      if (ENEMY_BY_CODE[t].isBoss) continue;
      ctx.fillStyle = ePack.colorsByCode[t] ?? ENEMY_BY_CODE[t].color;
      ctx.beginPath();

      for (let k = 0; k < count; k++) {
        const idx = activeList[k];
        if (types[idx] !== t || isBossArr[idx] === 1) continue;
        if (koTimer[idx] > 0) continue;

        const x = xs[idx];
        const y = ys[idx];
        const isBurrowed = pool.burrowed[idx] === 1;
        const r = isBurrowed ? radii[idx] * 0.65 : radii[idx];
        const a = angles[idx];
        const cos = Math.cos(a);
        const sin = Math.sin(a);

        if (t === 0) {
          // Shambler: compact directional triangle
          ctx.moveTo(x + cos * r * 1.25, y + sin * r * 1.25);
          ctx.lineTo(x - cos * r - sin * r * 0.82, y - sin * r + cos * r * 0.82);
          ctx.lineTo(x - cos * r + sin * r * 0.82, y - sin * r - cos * r * 0.82);
          ctx.closePath();
        } else if (t === 1) {
          // Sprinter: swept chevron dart
          ctx.moveTo(x + cos * r * 1.45, y + sin * r * 1.45);
          ctx.lineTo(x - cos * r * 0.9 - sin * r * 0.95, y - sin * r * 0.9 + cos * r * 0.95);
          ctx.lineTo(x - cos * r * 0.3, y - sin * r * 0.3);
          ctx.lineTo(x - cos * r * 0.9 + sin * r * 0.95, y - sin * r * 0.9 - cos * r * 0.95);
          ctx.closePath();
        } else if (t === 2) {
          // Hazmat: bold CBRN diamond-pentagon
          ctx.moveTo(x + cos * r * 1.2, y + sin * r * 1.2);
          ctx.lineTo(x + cos * r * 0.1 - sin * r * 0.95, y + sin * r * 0.1 + cos * r * 0.95);
          ctx.lineTo(x - cos * r * 1.05 - sin * r * 0.55, y - sin * r * 1.05 + cos * r * 0.55);
          ctx.lineTo(x - cos * r * 1.05 + sin * r * 0.55, y - sin * r * 1.05 - cos * r * 0.55);
          ctx.lineTo(x + cos * r * 0.1 + sin * r * 0.95, y + sin * r * 0.1 - cos * r * 0.95);
          ctx.closePath();
        } else if (t === 3) {
          // Armored Brute: heavy steel hexagon
          for (let s = 0; s < 6; s++) {
            const sa = a + (s * Math.PI) / 3;
            const px = x + Math.cos(sa) * r;
            const py = y + Math.sin(sa) * r;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        } else if (t === 4) {
          // Riot Shielder: compact armored square hull
          ctx.moveTo(x + cos * r * 0.9 - sin * r * 0.85, y + sin * r * 0.9 + cos * r * 0.85);
          ctx.lineTo(x - cos * r * 0.95 - sin * r * 0.72, y - sin * r * 0.95 + cos * r * 0.72);
          ctx.lineTo(x - cos * r * 0.95 + sin * r * 0.72, y - sin * r * 0.95 - cos * r * 0.72);
          ctx.lineTo(x + cos * r * 0.9 + sin * r * 0.85, y + sin * r * 0.9 - cos * r * 0.85);
          ctx.closePath();
        } else if (t === 5) {
          // Field Medic: crisp circular silhouette
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, Math.PI * 2);
        } else if (t === 9) {
          // Signal Jammer: diamond-chevron relay hull
          ctx.moveTo(x + cos * r * 1.15, y + sin * r * 1.15);
          ctx.lineTo(x - sin * r * 1.05, y + cos * r * 1.05);
          ctx.lineTo(x - cos * r * 1.15, y - sin * r * 1.15);
          ctx.lineTo(x + sin * r * 1.05, y - cos * r * 1.05);
          ctx.closePath();
        } else if (t === 10) {
          // Tunnel Burrower: pointed auger/oval (compact dirt mound when burrowed)
          ctx.moveTo(x + cos * r * 1.35, y + sin * r * 1.35);
          ctx.lineTo(x + cos * r * 0.1 - sin * r * 0.9, y + sin * r * 0.1 + cos * r * 0.9);
          ctx.lineTo(x - cos * r * 1.1, y - sin * r * 1.1);
          ctx.lineTo(x + cos * r * 0.1 + sin * r * 0.9, y + sin * r * 0.1 - cos * r * 0.9);
          ctx.closePath();
        } else if (t === 11) {
          // Brood Carrier: wide bloated octagon
          for (let s = 0; s < 8; s++) {
            const sa = a + (s * Math.PI) / 4;
            const rr = s % 2 === 0 ? r * 1.1 : r * 0.92;
            const px = x + Math.cos(sa) * rr;
            const py = y + Math.sin(sa) * rr;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        } else if (t === 12) {
          // Siphon Leech: curved diamond-circle orb
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r * 0.95, 0, Math.PI * 2);
        } else if (t === 13) {
          // Reactive Breacher: heavy angled ERA-plated octagon
          for (let s = 0; s < 8; s++) {
            const sa = a + Math.PI / 8 + (s * Math.PI) / 4;
            const px = x + Math.cos(sa) * r * 1.08;
            const py = y + Math.sin(sa) * r * 1.08;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        } else if (t === 14) {
          // Brood Mite: tiny sharp dart
          ctx.moveTo(x + cos * r * 1.35, y + sin * r * 1.35);
          ctx.lineTo(x - cos * r * 0.85 - sin * r * 0.85, y - sin * r * 0.85 + cos * r * 0.85);
          ctx.lineTo(x - cos * r * 0.85 + sin * r * 0.85, y - sin * r * 0.85 - cos * r * 0.85);
          ctx.closePath();
        }
      }
      ctx.fill();
      if (ePack.outlineStroke) {
        ctx.strokeStyle = ePack.outlineStroke;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    }

    // Optional cyber visor accent dots (Synth-Infected pack)
    if (ePack.visorAccent) {
      ctx.fillStyle = ePack.visorAccent;
      ctx.beginPath();
      for (let k = 0; k < count; k++) {
        const idx = activeList[k];
        if (koTimer[idx] > 0 || types[idx] === 5 || isBossArr[idx] === 1) continue;
        const a = angles[idx];
        const vx = xs[idx] + Math.cos(a) * radii[idx] * 0.38;
        const vy = ys[idx] + Math.sin(a) * radii[idx] * 0.38;
        ctx.moveTo(vx + 1.4, vy);
        ctx.arc(vx, vy, 1.4, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    // Riot Shielder front ballistic shield arc
    ctx.strokeStyle = ePack.shieldArcColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (types[idx] !== 4 || koTimer[idx] > 0) continue;
      const a = angles[idx];
      const sr = radii[idx] * 1.18;
      ctx.moveTo(xs[idx] + Math.cos(a - 0.85) * sr, ys[idx] + Math.sin(a - 0.85) * sr);
      ctx.arc(xs[idx], ys[idx], sr, a - 0.85, a + 0.85);
    }
    ctx.stroke();

    // Field Medic crisp white medical cross
    ctx.strokeStyle = ePack.medicCrossColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (types[idx] !== 5 || koTimer[idx] > 0) continue;
      const cr = radii[idx] * 0.56;
      ctx.moveTo(xs[idx] - cr, ys[idx]);
      ctx.lineTo(xs[idx] + cr, ys[idx]);
      ctx.moveTo(xs[idx], ys[idx] - cr);
      ctx.lineTo(xs[idx], ys[idx] + cr);
    }
    ctx.stroke();

    // Hazmat dark biohazard center dot
    ctx.fillStyle = ePack.hazmatCoreFill;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (types[idx] !== 2 || koTimer[idx] > 0) continue;
      const dr = Math.max(2, radii[idx] * 0.36);
      ctx.moveTo(xs[idx] + dr, ys[idx]);
      ctx.arc(xs[idx], ys[idx], dr, 0, Math.PI * 2);
    }
    ctx.fill();

    // Armored Brute inner armor rim
    ctx.strokeStyle = ePack.armorRimColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (koTimer[idx] > 0 || types[idx] !== 3) continue;
      const ir = radii[idx] * 0.54;
      ctx.moveTo(xs[idx] + ir, ys[idx]);
      ctx.arc(xs[idx], ys[idx], ir, 0, Math.PI * 2);
    }
    ctx.stroke();

    // Non-boss KO pop
    ctx.fillStyle = this.effectSet.muzzleFlash.coreColor;
    ctx.globalAlpha = 0.86;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (koTimer[idx] <= 0 || isBossArr[idx] === 1) continue;
      const r = radii[idx] * (0.4 + koTimer[idx] * 3.5);
      ctx.moveTo(xs[idx] + r, ys[idx]);
      ctx.arc(xs[idx], ys[idx], Math.max(1.5, r), 0, Math.PI * 2);
    }
    ctx.fill();

    // Non-boss hit flash
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (hitFlash[idx] <= 0 || koTimer[idx] > 0 || isBossArr[idx] === 1) continue;
      const r = radii[idx] * 0.86;
      ctx.moveTo(xs[idx] + r, ys[idx]);
      ctx.arc(xs[idx], ys[idx], Math.max(1.5, r), 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.strokeStyle = this.effectSet.muzzleFlash.coreColor;
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (hitFlash[idx] <= 0 || koTimer[idx] > 0 || isBossArr[idx] === 1) continue;
      const r = radii[idx] + 1.1;
      ctx.moveTo(xs[idx] + r, ys[idx]);
      ctx.arc(xs[idx], ys[idx], r, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Non-boss heavy hit flash
    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (heavyFlash[idx] <= 0 || koTimer[idx] > 0 || isBossArr[idx] === 1) continue;
      const r = radii[idx] * 0.96;
      ctx.moveTo(xs[idx] + r, ys[idx]);
      ctx.arc(xs[idx], ys[idx], Math.max(2, r), 0, Math.PI * 2);
    }
    ctx.fill();

    // Non-boss status rings
    ctx.strokeStyle = fx.slowRingColor;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (slowTimer[idx] <= 0 || koTimer[idx] > 0 || isBossArr[idx] === 1) continue;
      const r = radii[idx] + 2.4;
      ctx.moveTo(xs[idx] + r, ys[idx]);
      ctx.arc(xs[idx], ys[idx], r, 0, Math.PI * 2);
    }
    ctx.stroke();

    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (rallyTimer[idx] <= 0 || koTimer[idx] > 0 || isBossArr[idx] === 1) continue;
      const r = radii[idx] + 4.2;
      ctx.moveTo(xs[idx] + r, ys[idx]);
      ctx.arc(xs[idx], ys[idx], r, 0, Math.PI * 2);
    }
    ctx.stroke();

    ctx.strokeStyle = fx.burnRimRgba;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (burnTimer[idx] <= 0 || koTimer[idx] > 0 || isBossArr[idx] === 1) continue;
      const r = radii[idx] + 1.4;
      ctx.moveTo(xs[idx] + r, ys[idx]);
      ctx.arc(xs[idx], ys[idx], r, 0, Math.PI * 2);
    }
    ctx.stroke();

    ctx.fillStyle = fx.burnEmberColor;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (burnTimer[idx] <= 0 || koTimer[idx] > 0 || isBossArr[idx] === 1) continue;
      const s = seeds[idx] * 0.017;
      const r = radii[idx];
      const lift1 = ((emberPhase + s) % 1) * 4.5;
      const e1x = xs[idx] - r * 0.42 + Math.sin(emberPhase + s) * 1.8;
      const e1y = ys[idx] - r - 1.2 - lift1;
      ctx.moveTo(e1x + 1.4, e1y);
      ctx.arc(e1x, e1y, 1.4, 0, Math.PI * 2);
      const lift2 = ((emberPhase + s + 0.5) % 1) * 4.2;
      const e2x = xs[idx] + r * 0.36 + Math.cos(emberPhase + s * 1.3) * 1.6;
      const e2y = ys[idx] - r - 0.8 - lift2;
      ctx.moveTo(e2x + 1.15, e2y);
      ctx.arc(e2x, e2y, 1.15, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.strokeStyle = fx.shredRingColor;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (shredTimer[idx] <= 0 || koTimer[idx] > 0 || isBossArr[idx] === 1) continue;
      const r = radii[idx] + 2.6;
      ctx.moveTo(xs[idx] + r, ys[idx]);
      ctx.arc(xs[idx], ys[idx], r, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (shredTimer[idx] <= 0 || koTimer[idx] > 0 || isBossArr[idx] === 1) continue;
      const px = xs[idx] + radii[idx] * 0.58;
      const py = ys[idx] - radii[idx] * 0.58;
      const sz = Math.max(2.6, radii[idx] * 0.3);
      ctx.moveTo(px, py - sz);
      ctx.lineTo(px + sz, py);
      ctx.lineTo(px, py + sz);
      ctx.lineTo(px - sz, py);
      ctx.closePath();
    }
    ctx.fill();

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (stunTimer[idx] <= 0 || koTimer[idx] > 0 || isBossArr[idx] === 1) continue;
      const sx = xs[idx];
      const sy = ys[idx] - radii[idx] - 3.5;
      ctx.moveTo(sx - 4.5, sy);
      ctx.lineTo(sx + 4.5, sy);
      ctx.moveTo(sx, sy - 3);
      ctx.lineTo(sx, sy + 2);
    }
    ctx.stroke();

    // Non-boss overhead health bars (theme-aware backing)
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (koTimer[idx] > 0 || isBossArr[idx] === 1 || types[idx] < 2) continue;
      const ratio = hps[idx] / maxHps[idx];
      if (ratio >= 0.99) continue;
      const w = 18;
      const h = 3.2;
      const bx = xs[idx] - w * 0.5;
      const by = ys[idx] - radii[idx] - 7;
      ctx.fillStyle = pal.uiSurface;
      ctx.fillRect(bx, by, w, h);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(bx, by, w * Math.max(0, Math.min(1, ratio)), h);
    }

    // =========================================================================
    // PASS 2: BOSS TOP Z-LAYER — always drawn ABOVE all swarm units & bars
    // =========================================================================
    let hasLiveBoss = false;
    for (let k = 0; k < count; k++) {
      if (isBossArr[activeList[k]] === 1) {
        hasLiveBoss = true;
        break;
      }
    }
    if (!hasLiveBoss) return;

    const traceBossPolygon = (t: number, x: number, y: number, r: number, a: number) => {
      if (t === 6) {
        for (let s = 0; s < 8; s++) {
          const sa = a + (s * Math.PI) / 4;
          const px = x + Math.cos(sa) * r;
          const py = y + Math.sin(sa) * r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else if (t === 7) {
        for (let s = 0; s < 10; s++) {
          const sa = a + (s * Math.PI) / 5;
          const rad = s % 2 === 0 ? r * 1.12 : r * 0.72;
          const px = x + Math.cos(sa) * rad;
          const py = y + Math.sin(sa) * rad;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else {
        for (let s = 0; s < 6; s++) {
          const sa = a + (s * Math.PI) / 3;
          const rad = s % 3 === 0 ? r * 1.12 : r * 0.98;
          const px = x + Math.cos(sa) * rad;
          const py = y + Math.sin(sa) * rad;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      }
    };

    // 2a. Ground contrast shadow halo so bosses separate cleanly from dense swarms on all themes
    ctx.fillStyle = pal.tallObsShadow;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (isBossArr[idx] !== 1 || koTimer[idx] > 0) continue;
      const hr = radii[idx] + 4.5;
      ctx.moveTo(xs[idx] + hr, ys[idx]);
      ctx.arc(xs[idx], ys[idx], hr, 0, Math.PI * 2);
    }
    ctx.fill();

    // 2b. Double-framed high-contrast silhouette outline + body fill
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (isBossArr[idx] !== 1 || koTimer[idx] > 0) continue;
      const t = types[idx];
      ctx.beginPath();
      traceBossPolygon(t, xs[idx], ys[idx], radii[idx], angles[idx]);
      ctx.strokeStyle = pal.tallObsStroke;
      ctx.lineWidth = 5.2;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.fillStyle = ePack.colorsByCode[t] ?? ENEMY_BY_CODE[t]?.color ?? '#ef4444';
      ctx.fill();
    }

    // 2c. Boss inner armor rim & bright tactical core
    ctx.strokeStyle = ePack.armorRimColor;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (isBossArr[idx] !== 1 || koTimer[idx] > 0) continue;
      const ir = radii[idx] * 0.58;
      ctx.moveTo(xs[idx] + ir, ys[idx]);
      ctx.arc(xs[idx], ys[idx], ir, 0, Math.PI * 2);
    }
    ctx.stroke();

    ctx.fillStyle = ePack.bossCoreColor;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (isBossArr[idx] !== 1 || koTimer[idx] > 0) continue;
      const cr = radii[idx] * 0.3;
      ctx.moveTo(xs[idx] + cr, ys[idx]);
      ctx.arc(xs[idx], ys[idx], cr, 0, Math.PI * 2);
    }
    ctx.fill();

    // 2d. Boss KO pop, hit flashes & status rings
    ctx.fillStyle = this.effectSet.muzzleFlash.coreColor;
    ctx.globalAlpha = 0.86;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (koTimer[idx] <= 0 || isBossArr[idx] !== 1) continue;
      const r = radii[idx] * (0.4 + koTimer[idx] * 3.5);
      ctx.moveTo(xs[idx] + r, ys[idx]);
      ctx.arc(xs[idx], ys[idx], Math.max(2, r), 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (hitFlash[idx] <= 0 || koTimer[idx] > 0 || isBossArr[idx] !== 1) continue;
      const r = radii[idx] * 0.86;
      ctx.moveTo(xs[idx] + r, ys[idx]);
      ctx.arc(xs[idx], ys[idx], Math.max(2, r), 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (heavyFlash[idx] <= 0 || koTimer[idx] > 0 || isBossArr[idx] !== 1) continue;
      const r = radii[idx] * 0.96;
      ctx.moveTo(xs[idx] + r, ys[idx]);
      ctx.arc(xs[idx], ys[idx], Math.max(2, r), 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.strokeStyle = '#a3e635';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (isBossArr[idx] !== 1 || bioShieldHp[idx] <= 0 || koTimer[idx] > 0) continue;
      const r = radii[idx] + 6.2;
      ctx.moveTo(xs[idx] + r, ys[idx]);
      ctx.arc(xs[idx], ys[idx], r, 0, Math.PI * 2);
    }
    ctx.stroke();

    ctx.strokeStyle = fx.slowRingColor;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (isBossArr[idx] !== 1 || slowTimer[idx] <= 0 || koTimer[idx] > 0) continue;
      const r = radii[idx] + 3.2;
      ctx.moveTo(xs[idx] + r, ys[idx]);
      ctx.arc(xs[idx], ys[idx], r, 0, Math.PI * 2);
    }
    ctx.stroke();

    ctx.strokeStyle = fx.burnRimRgba;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (isBossArr[idx] !== 1 || burnTimer[idx] <= 0 || koTimer[idx] > 0) continue;
      const r = radii[idx] + 2.2;
      ctx.moveTo(xs[idx] + r, ys[idx]);
      ctx.arc(xs[idx], ys[idx], r, 0, Math.PI * 2);
    }
    ctx.stroke();

    ctx.strokeStyle = fx.shredRingColor;
    ctx.lineWidth = 2.0;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (isBossArr[idx] !== 1 || shredTimer[idx] <= 0 || koTimer[idx] > 0) continue;
      const r = radii[idx] + 4.4;
      ctx.moveTo(xs[idx] + r, ys[idx]);
      ctx.arc(xs[idx], ys[idx], r, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 2e. Boss overhead health & bio-shield bars
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (isBossArr[idx] !== 1 || koTimer[idx] > 0) continue;
      const ratio = hps[idx] / maxHps[idx];
      const w = 38;
      const h = 5;
      const bx = xs[idx] - w * 0.5;
      const by = ys[idx] - radii[idx] - 13;
      ctx.fillStyle = pal.uiSurface;
      ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(bx, by, w * Math.max(0, Math.min(1, ratio)), h);

      if (bioShieldHp[idx] > 0 && bioShieldMaxHp[idx] > 0) {
        const sRatio = Math.max(0, Math.min(1, bioShieldHp[idx] / bioShieldMaxHp[idx]));
        ctx.fillStyle = '#a3e635';
        ctx.fillRect(bx, by - 3.5, w * sRatio, 2.4);
      }
    }
  }

  private renderProjectiles(ctx: CanvasRenderingContext2D): void {
    const p = this.projectiles;
    if (p.activeCount === 0) return;
    const fx = this.effectPalette;

    // Optional wider glow pass for alternate effect packs
    if (fx.tracerGlow) {
      ctx.strokeStyle = fx.tracerGlow;
      ctx.lineWidth = 5.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let k = 0; k < p.activeCount; k++) {
        const idx = p.activeList[k];
        const kind = p.kind[idx];
        if (kind !== PROJ_BULLET && kind !== PROJ_NAVAL_BULLET && kind !== PROJ_FLAK) continue;
        const x = p.x[idx];
        const y = p.y[idx];
        ctx.moveTo(x, y);
        ctx.lineTo(x - p.vx[idx] * 0.021, y - p.vy[idx] * 0.021);
      }
      ctx.stroke();
    }

    // 1. Batched Vulcan kinetic tracers
    ctx.strokeStyle = fx.vulcanTracer;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let k = 0; k < p.activeCount; k++) {
      const idx = p.activeList[k];
      if (p.kind[idx] !== PROJ_BULLET) continue;
      const x = p.x[idx];
      const y = p.y[idx];
      ctx.moveTo(x, y);
      ctx.lineTo(x - p.vx[idx] * 0.018, y - p.vy[idx] * 0.018);
    }
    ctx.stroke();

    // 2. Batched Gunboat twin naval tracers
    ctx.strokeStyle = fx.navalTracer;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let k = 0; k < p.activeCount; k++) {
      const idx = p.activeList[k];
      if (p.kind[idx] !== PROJ_NAVAL_BULLET) continue;
      const x = p.x[idx];
      const y = p.y[idx];
      ctx.moveTo(x, y);
      ctx.lineTo(x - p.vx[idx] * 0.02, y - p.vy[idx] * 0.02);
    }
    ctx.stroke();

    // 2b. Batched Flak shredder tracers
    ctx.strokeStyle = fx.flakTracer;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    for (let k = 0; k < p.activeCount; k++) {
      const idx = p.activeList[k];
      if (p.kind[idx] !== PROJ_FLAK) continue;
      const x = p.x[idx];
      const y = p.y[idx];
      ctx.moveTo(x, y);
      ctx.lineTo(x - p.vx[idx] * 0.022, y - p.vy[idx] * 0.022);
    }
    ctx.stroke();

    // 3. Railgun beams, Cryo rings, Mortar shells, Lightning arcs, Acid globs
    for (let k = 0; k < p.activeCount; k++) {
      const idx = p.activeList[k];
      const kind = p.kind[idx];

      if (kind === PROJ_SNIPER) {
        const alpha = Math.max(0, 1 - p.elapsed[idx] / p.duration[idx]);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = PARTICLE_PALETTE[15];
        ctx.lineWidth = 2.6 * alpha + 0.8;
        ctx.beginPath();
        ctx.moveTo(p.startX[idx], p.startY[idx]);
        ctx.lineTo(p.targetX[idx], p.targetY[idx]);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.0;
        ctx.stroke();
        ctx.restore();
      } else if (kind === PROJ_HELIOS_BEAM) {
        const alpha = Math.max(0, 1 - p.elapsed[idx] / p.duration[idx]);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = PARTICLE_PALETTE[16];
        ctx.lineWidth = 5.5 * alpha + 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.startX[idx], p.startY[idx]);
        ctx.lineTo(p.targetX[idx], p.targetY[idx]);
        ctx.stroke();
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 2.0 * alpha + 0.6;
        ctx.stroke();
        ctx.restore();
      } else if (kind === PROJ_RIPPER) {
        const x = p.x[idx];
        const y = p.y[idx];
        const spin = p.elapsed[idx] * 26;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(spin);
        ctx.strokeStyle = PARTICLE_PALETTE[17];
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        for (let b = 0; b < 4; b++) {
          const ba = (b * Math.PI) / 2;
          ctx.moveTo(Math.cos(ba) * 3.5, Math.sin(ba) * 3.5);
          ctx.lineTo(Math.cos(ba + 0.35) * 7.2, Math.sin(ba + 0.35) * 7.2);
        }
        ctx.stroke();
        ctx.restore();
      } else if (kind === PROJ_TORPEDO) {
        const x = p.x[idx];
        const y = p.y[idx];
        const ang = Math.atan2(p.vy[idx], p.vx[idx]);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.fillStyle = PARTICLE_PALETTE[18];
        ctx.beginPath();
        ctx.ellipse(0, 0, 7.2, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(-6, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (kind === PROJ_THUMPER_RING || kind === PROJ_EMP_RING) {
        const frac = Math.min(1, p.elapsed[idx] / p.duration[idx]);
        const alpha = Math.max(0, 1 - frac);
        const rad = p.splashRadius[idx] * (0.2 + frac * 0.8);
        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = kind === PROJ_THUMPER_RING ? PARTICLE_PALETTE[19] : PARTICLE_PALETTE[20];
        ctx.lineWidth = (kind === PROJ_THUMPER_RING ? 4.2 : 3.2) * alpha + 1;
        ctx.beginPath();
        ctx.arc(p.x[idx], p.y[idx], rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (kind === PROJ_LIGHTNING) {
        const alpha = Math.max(0, 1 - p.elapsed[idx] / p.duration[idx]);
        const sx = p.startX[idx];
        const sy = p.startY[idx];
        const ex = p.targetX[idx];
        const ey = p.targetY[idx];
        const dx = ex - sx;
        const dy = ey - sy;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = fx.lightningOuter;
        ctx.lineWidth = 3.4 * alpha + 1;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        for (let seg = 1; seg <= 3; seg++) {
          const f = seg / 4;
          const jit = ((seg % 2 === 0 ? 1 : -1) * (5 + ((idx * 17 + seg * 31) % 7)));
          ctx.lineTo(sx + dx * f + nx * jit, sy + dy * f + ny * jit);
        }
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = fx.lightningCore;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      } else if (kind === PROJ_ACID) {
        ctx.save();
        ctx.fillStyle = fx.acidOuter;
        ctx.beginPath();
        ctx.arc(p.x[idx], p.y[idx], 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = fx.acidCore;
        ctx.beginPath();
        ctx.arc(p.x[idx] - 1.2, p.y[idx] - 1.2, 2.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (kind === PROJ_RAIL) {
        const alpha = Math.max(0, 1 - p.elapsed[idx] / p.duration[idx]);
        const muzzleX = p.startX[idx];
        const muzzleY = p.startY[idx];
        const endX = p.targetX[idx];
        const endY = p.targetY[idx];
        const dx = endX - muzzleX;
        const dy = endY - muzzleY;
        const beamLen = Math.hypot(dx, dy);

        if (beamLen > 0.5 && alpha > 0.01) {
          const ux = dx / beamLen;
          const uy = dy / beamLen;
          const nx = -uy;
          const ny = ux;
          const originX = p.vx[idx];
          const originY = p.vy[idx];
          const totalRange =
            p.splashRadius[idx] > 1 ? p.splashRadius[idx] : beamLen + 18;
          const muzzleOffset = Math.hypot(muzzleX - originX, muzzleY - originY);
          const coreDist = Math.max(0, totalRange * RAILGUN_CORE_RATIO - muzzleOffset);
          const fullTailDist = Math.max(coreDist + 1, totalRange - muzzleOffset);
          const solidEndDist = Math.min(beamLen, coreDist);
          const solidEndX = muzzleX + ux * solidEndDist;
          const solidEndY = muzzleY + uy * solidEndDist;

          const outerWidth = 6 * alpha;
          const innerWidth = 2.2 * alpha;

          ctx.save();
          // 1) First 80% of range: 100% solid intensity & uniform beam width
          if (solidEndDist > 0.5) {
            ctx.lineCap = 'butt';
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = fx.railOuter;
            ctx.lineWidth = outerWidth;
            ctx.beginPath();
            ctx.moveTo(muzzleX, muzzleY);
            ctx.lineTo(solidEndX, solidEndY);
            ctx.stroke();

            ctx.strokeStyle = fx.railCore;
            ctx.lineWidth = innerWidth;
            ctx.beginPath();
            ctx.moveTo(muzzleX, muzzleY);
            ctx.lineTo(solidEndX, solidEndY);
            ctx.stroke();
          }

          // 2) Final 20% (80% -> 100%): smoothly taper width & fade opacity down to alpha = 0
          if (beamLen > coreDist + 0.5) {
            const tailEndDist = Math.min(beamLen, fullTailDist);
            const tailFrac = Math.max(
              0,
              Math.min(1, (tailEndDist - coreDist) / (fullTailDist - coreDist))
            );
            const tailStartX = muzzleX + ux * coreDist;
            const tailStartY = muzzleY + uy * coreDist;
            const tailEndX = muzzleX + ux * tailEndDist;
            const tailEndY = muzzleY + uy * tailEndDist;
            const fullEndX = muzzleX + ux * fullTailDist;
            const fullEndY = muzzleY + uy * fullTailDist;

            const outerHalf0 = outerWidth * 0.5;
            const outerHalf1 = outerHalf0 * (1 - tailFrac);
            const innerHalf0 = innerWidth * 0.5;
            const innerHalf1 = innerHalf0 * (1 - tailFrac);

            ctx.globalAlpha = 1;
            const outerGrad = ctx.createLinearGradient(
              tailStartX,
              tailStartY,
              fullEndX,
              fullEndY
            );
            outerGrad.addColorStop(0, `rgba(${fx.railOuterRgb}, ${alpha.toFixed(3)})`);
            outerGrad.addColorStop(
              0.55,
              `rgba(${fx.railOuterRgb}, ${(alpha * 0.42).toFixed(3)})`
            );
            outerGrad.addColorStop(1, `rgba(${fx.railOuterRgb}, 0)`);
            ctx.fillStyle = outerGrad;
            ctx.beginPath();
            ctx.moveTo(tailStartX + nx * outerHalf0, tailStartY + ny * outerHalf0);
            ctx.lineTo(tailEndX + nx * outerHalf1, tailEndY + ny * outerHalf1);
            ctx.lineTo(tailEndX - nx * outerHalf1, tailEndY - ny * outerHalf1);
            ctx.lineTo(tailStartX - nx * outerHalf0, tailStartY - ny * outerHalf0);
            ctx.closePath();
            ctx.fill();

            const innerGrad = ctx.createLinearGradient(
              tailStartX,
              tailStartY,
              fullEndX,
              fullEndY
            );
            innerGrad.addColorStop(0, `rgba(${fx.railCoreRgb}, ${alpha.toFixed(3)})`);
            innerGrad.addColorStop(
              0.5,
              `rgba(${fx.railCoreRgb}, ${(alpha * 0.38).toFixed(3)})`
            );
            innerGrad.addColorStop(1, `rgba(${fx.railCoreRgb}, 0)`);
            ctx.fillStyle = innerGrad;
            ctx.beginPath();
            ctx.moveTo(tailStartX + nx * innerHalf0, tailStartY + ny * innerHalf0);
            ctx.lineTo(tailEndX + nx * innerHalf1, tailEndY + ny * innerHalf1);
            ctx.lineTo(tailEndX - nx * innerHalf1, tailEndY - ny * innerHalf1);
            ctx.lineTo(tailStartX - nx * innerHalf0, tailStartY - ny * innerHalf0);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
      } else if (kind === PROJ_CRYO_RING) {
        const t = Math.min(1, p.elapsed[idx] / p.duration[idx]);
        const r = p.splashRadius[idx] * t;
        ctx.save();
        ctx.globalAlpha = (1 - t) * 0.72;
        ctx.strokeStyle = fx.cryoRing;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(p.x[idx], p.y[idx], r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (kind === PROJ_MORTAR) {
        const t = Math.min(1, p.elapsed[idx] / p.duration[idx]);
        const arcLift = Math.sin(t * Math.PI) * 58;
        ctx.strokeStyle = fx.mortarRingRgba;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(
          p.targetX[idx],
          p.targetY[idx],
          p.splashRadius[idx] * (0.35 + t * 0.65),
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.fillStyle = this.getLiveCanvasPalette().tallObsShadow;
        ctx.beginPath();
        ctx.arc(p.x[idx], p.y[idx], 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = fx.mortarShell;
        ctx.beginPath();
        ctx.arc(p.x[idx], p.y[idx] - arcLift, 5.5 + arcLift * 0.04, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = fx.mortarCore;
        ctx.beginPath();
        ctx.arc(p.x[idx], p.y[idx] - arcLift, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private renderTallObstacle(
    g: CanvasRenderingContext2D,
    obs: MapObstacleDef
  ): void {
    renderTallCoverObstacle(g, obs, this.getLiveCanvasPalette());
  }

  private renderPyroFlameCones(ctx: CanvasRenderingContext2D): void {
    let firingCount = 0;
    for (let i = 0; i < this.placedTowers.length; i++) {
      const st = this.placedTowers[i];
      if (st.flameVisualTimer > 0 && st.towerId === 'pyro') {
        firingCount++;
      }
    }
    if (firingCount === 0) return;

    const fx = this.effectPalette;
    const [flameInnerRgb, flameMidRgb, flameOuterRgb] = fx.flameConeStops;

    // Dynamically cap per-cone alpha when multiple Pyros fire so overlapping arcs stay clean & readable
    const overlapScale = Math.min(1, 1.35 / firingCount);
    const tallObs = this.tallObstacles;
    const raySegments = 14;

    for (let i = 0; i < this.placedTowers.length; i++) {
      const st = this.placedTowers[i];
      if (st.flameVisualTimer <= 0) continue;
      const def = TOWER_BY_ID[st.towerId];
      if (!def || def.archetype !== 'flamethrower') continue;

      const stats = resolveTowerCombatStats(def, st.trackRanks, this.modifiers);
      const extBuff = this.getTowerExternalBuffs(st);
      const coneRange = stats.range * extBuff.rangeMult * this.modifiers.aoeRadiusMult;
      const halfCone = stats.coneAngleRad * 0.5;
      const needsLos = !def.ignoresLOS && tallObs.length > 0;
      const fireFade = Math.min(1, st.flameVisualTimer / 0.16);
      const peakAlpha = 0.16 * overlapScale * fireFade;
      const midAlpha = 0.105 * overlapScale * fireFade;
      const outerAlpha = 0.05 * overlapScale * fireFade;
      const edgeAlpha = 0.24 * overlapScale * fireFade;

      const nozzleDist = getTowerMuzzleTipDist('flamethrower', st.footprintRadius);
      const nozzleX = st.x + Math.cos(st.angle) * nozzleDist;
      const nozzleY = st.y + Math.sin(st.angle) * nozzleDist;

      ctx.save();

      // Feathered full-range radial gradient clipped cleanly against Tall LOS obstacles
      const grad = ctx.createRadialGradient(
        nozzleX,
        nozzleY,
        4,
        st.x,
        st.y,
        coneRange
      );
      grad.addColorStop(0, `rgba(${flameInnerRgb}, ${peakAlpha.toFixed(3)})`);
      grad.addColorStop(0.4, `rgba(${flameMidRgb}, ${midAlpha.toFixed(3)})`);
      grad.addColorStop(0.82, `rgba(${flameOuterRgb}, ${outerAlpha.toFixed(3)})`);
      grad.addColorStop(1, `rgba(${flameOuterRgb}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(nozzleX, nozzleY);

      let firstTipX = nozzleX;
      let firstTipY = nozzleY;
      let lastTipX = nozzleX;
      let lastTipY = nozzleY;

      for (let s = 0; s <= raySegments; s++) {
        const frac = s / raySegments;
        const rayAngle = st.angle - halfCone + frac * halfCone * 2;
        const rx = Math.cos(rayAngle);
        const ry = Math.sin(rayAngle);
        const dist = needsLos
          ? clipRayToTallObstacles(st.x, st.y, rx, ry, coneRange, tallObs)
          : coneRange;
        const tx = st.x + rx * dist;
        const ty = st.y + ry * dist;
        ctx.lineTo(tx, ty);
        if (s === 0) {
          firstTipX = tx;
          firstTipY = ty;
        }
        if (s === raySegments) {
          lastTipX = tx;
          lastTipY = ty;
        }
      }
      ctx.closePath();
      ctx.fill();

      // Continuous animated tapered flame tongues reaching 95-100% of LOS-clipped range
      // Drawn strictly below Tall LOS blocks & enemy silhouettes with overlap-capped alpha
      const tongueCount = 5;
      const shimmerBase = this.elapsedSeconds * 16 + st.instanceId * 2.1;
      for (let tIdx = 0; tIdx < tongueCount; tIdx++) {
        const laneNorm = (tIdx / (tongueCount - 1)) * 2 - 1; // -1..1 across cone
        const centerBias = 1 - Math.abs(laneNorm) * 0.35;
        const flutter = Math.sin(shimmerBase + tIdx * 1.7) * halfCone * 0.1;
        const rayAngle = st.angle + laneNorm * halfCone * 0.78 + flutter;
        const rx = Math.cos(rayAngle);
        const ry = Math.sin(rayAngle);
        const maxDist = needsLos
          ? clipRayToTallObstacles(st.x, st.y, rx, ry, coneRange, tallObs)
          : coneRange;
        const reach = maxDist * (0.95 + 0.05 * Math.sin(shimmerBase * 0.7 + tIdx * 2.3));
        if (reach <= 16) continue;

        const tipX = st.x + rx * reach;
        const tipY = st.y + ry * reach;
        const perpX = -ry;
        const perpY = rx;
        const baseHalfW = (4.2 + centerBias * 2.4) * fireFade;
        const midDist = 10 + (reach - 10) * 0.45;
        const sway = Math.sin(shimmerBase * 1.15 + tIdx * 2.9) * 3.4;
        const midX = st.x + rx * midDist + perpX * sway;
        const midY = st.y + ry * midDist + perpY * sway;
        const midHalfW = baseHalfW * 0.62;

        const tAlpha = (0.28 + centerBias * 0.16) * overlapScale * fireFade;
        const tGrad = ctx.createLinearGradient(nozzleX, nozzleY, tipX, tipY);
        tGrad.addColorStop(0, `rgba(${flameInnerRgb}, ${(tAlpha * 1.1).toFixed(3)})`);
        tGrad.addColorStop(0.28, `rgba(${flameMidRgb}, ${tAlpha.toFixed(3)})`);
        tGrad.addColorStop(0.75, `rgba(${flameOuterRgb}, ${(tAlpha * 0.58).toFixed(3)})`);
        tGrad.addColorStop(1, `rgba(${flameOuterRgb}, 0)`);

        ctx.fillStyle = tGrad;
        ctx.beginPath();
        ctx.moveTo(nozzleX + perpX * baseHalfW, nozzleY + perpY * baseHalfW);
        ctx.quadraticCurveTo(
          midX + perpX * midHalfW,
          midY + perpY * midHalfW,
          tipX,
          tipY
        );
        ctx.quadraticCurveTo(
          midX - perpX * midHalfW,
          midY - perpY * midHalfW,
          nozzleX - perpX * baseHalfW,
          nozzleY - perpY * baseHalfW
        );
        ctx.closePath();
        ctx.fill();
      }

      // Faint outer cone boundary guides clipped to exact LOS wall hit distance
      ctx.strokeStyle = `rgba(${fx.flameConeEdgeRgb}, ${edgeAlpha.toFixed(3)})`;
      ctx.lineWidth = 1.15;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(nozzleX, nozzleY);
      ctx.lineTo(firstTipX, firstTipY);
      ctx.moveTo(nozzleX, nozzleY);
      ctx.lineTo(lastTipX, lastTipY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.restore();
    }
  }

  private renderFlameParticles(ctx: CanvasRenderingContext2D): void {
    const pt = this.particles;
    if (pt.activeCount === 0) return;
    const cap = pt.capacity;
    const palette = this.effectPalette.particlePalette;

    ctx.lineCap = 'round';
    for (let i = 0; i < cap; i++) {
      if (pt.active[i] === 0 || pt.kind[i] !== PARTICLE_FLAME) continue;
      const maxLife = pt.maxLife[i] || 0.25;
      const ratio = Math.max(0, Math.min(1, pt.life[i] / maxLife));
      const elapsed = Math.max(0, maxLife - pt.life[i]);
      const color = palette[pt.colorIdx[i]] ?? PARTICLE_PALETTE[pt.colorIdx[i]] ?? '#f97316';
      // Smoothly taper width & opacity from nozzle core toward full-range wispy tip
      const tailDt = Math.min(0.085, Math.max(0.018, elapsed));
      ctx.globalAlpha = Math.pow(ratio, 0.65) * 0.72;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.1, pt.size[i] * (0.24 + ratio * 0.85));
      ctx.beginPath();
      ctx.moveTo(pt.x[i], pt.y[i]);
      ctx.lineTo(pt.x[i] - pt.vx[i] * tailDt, pt.y[i] - pt.vy[i] * tailDt);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    const pt = this.particles;
    if (pt.activeCount === 0) return;
    const cap = pt.capacity;
    const fx = this.effectPalette;
    const fxSet = this.effectSet;
    const palette = fx.particlePalette;

    for (let i = 0; i < cap; i++) {
      if (pt.active[i] === 0) continue;
      const kind = pt.kind[i];
      if (kind === PARTICLE_FLAME) continue;
      const ratio = Math.max(0, pt.life[i] / (pt.maxLife[i] || 1));
      ctx.globalAlpha = ratio;
      const color = palette[pt.colorIdx[i]] ?? PARTICLE_PALETTE[pt.colorIdx[i]] ?? '#fbbf24';

      if (kind === PARTICLE_RING) {
        const r = Math.max(4, pt.size[i] * (1 - ratio * 0.72));
        ctx.strokeStyle = color;
        ctx.lineWidth = 3 * ratio;
        ctx.beginPath();
        ctx.arc(pt.x[i], pt.y[i], r, 0, Math.PI * 2);
        ctx.stroke();

        if (fx.explosionRingStyle === 'double' && r > 7) {
          ctx.globalAlpha = ratio * 0.65;
          ctx.lineWidth = 1.6 * ratio;
          ctx.beginPath();
          ctx.arc(pt.x[i], pt.y[i], r * 0.66, 0, Math.PI * 2);
          ctx.stroke();
        } else if (fx.explosionRingStyle === 'spiky') {
          ctx.globalAlpha = ratio * 0.85;
          ctx.lineWidth = 1.8 * ratio;
          ctx.beginPath();
          for (let s = 0; s < 6; s++) {
            const ang = (s * Math.PI) / 3 + (1 - ratio) * 0.8;
            ctx.moveTo(pt.x[i] + Math.cos(ang) * (r * 0.82), pt.y[i] + Math.sin(ang) * (r * 0.82));
            ctx.lineTo(pt.x[i] + Math.cos(ang) * (r * 1.18), pt.y[i] + Math.sin(ang) * (r * 1.18));
          }
          ctx.stroke();
        }
      } else if (kind === PARTICLE_ICE) {
        // Cryo Shatter crystalline diamond shard
        const sz = pt.size[i] * (0.45 + ratio * 0.65);
        const px = pt.x[i];
        const py = pt.y[i];
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(px, py - sz);
        ctx.lineTo(px + sz * 0.65, py);
        ctx.lineTo(px, py + sz);
        ctx.lineTo(px - sz * 0.65, py);
        ctx.closePath();
        ctx.fill();
      } else if (kind === PARTICLE_CASING) {
        // Ejected spinning shell casing tinted by active EffectSet
        const w = pt.size[i] * 1.35;
        const h = Math.max(1.1, pt.size[i] * 0.55);
        const rot = pt.rot[i];
        ctx.save();
        ctx.translate(pt.x[i], pt.y[i]);
        ctx.rotate(rot);
        ctx.fillStyle = fxSet.casings.brassColor;
        ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
        ctx.fillStyle = fxSet.casings.glintColor;
        ctx.fillRect(-w * 0.35, -h * 0.45, w * 0.45, h * 0.38);
        ctx.restore();
      } else if (kind === PARTICLE_STEAM) {
        // Rising cooling-vent heat steam or sub-zero Cryo frost wisp
        const expandR = pt.size[i] * (1.7 - ratio * 0.8);
        ctx.globalAlpha = Math.sin(ratio * Math.PI) * (0.42 * fxSet.steam.alpha);
        ctx.fillStyle =
          pt.colorIdx[i] === 3 ? fxSet.steam.frostColor : fxSet.steam.ventColor;
        ctx.beginPath();
        ctx.arc(pt.x[i], pt.y[i], Math.max(1.2, expandR), 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === PARTICLE_CHIP) {
        // Angled armor/shield impact shard
        const sz = pt.size[i] * (0.45 + ratio * 0.6);
        const rot = pt.rot[i];
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);
        const px = pt.x[i];
        const py = pt.y[i];
        ctx.fillStyle =
          pt.colorIdx[i] === 12 ? fxSet.impact.acidCore : fxSet.impact.chipColor;
        ctx.beginPath();
        ctx.moveTo(px + cos * sz, py + sin * sz);
        ctx.lineTo(px - sin * sz * 0.55, py + cos * sz * 0.55);
        ctx.lineTo(px - cos * sz * 0.8, py - sin * sz * 0.8);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = color;
        const sz = pt.size[i] * ratio;
        ctx.fillRect(pt.x[i] - sz * 0.5, pt.y[i] - sz * 0.5, sz, sz);
      }
    }
    ctx.globalAlpha = 1;
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D): void {
    const ft = this.floatingTexts;
    let hasAny = false;
    for (let i = 0; i < ft.capacity; i++) {
      if (ft.active[i] === 1) {
        hasAny = true;
        break;
      }
    }
    if (!hasAny) return;

    const pal = this.getLiveCanvasPalette();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = pal.floatingTextStroke;

    for (let i = 0; i < ft.capacity; i++) {
      if (ft.active[i] === 0) continue;
      const ratio = Math.max(0, Math.min(1, ft.life[i] / (ft.maxLife[i] || 1)));
      // Quick fade-in, crisp hold, smooth fade-out
      const alpha = ratio > 0.85 ? (1 - ratio) / 0.15 : Math.min(1, ratio * 1.45);
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.font =
        ft.compact[i] === 1
          ? '800 10px "JetBrains Mono", monospace'
          : '800 14px "JetBrains Mono", monospace';
      const label = ft.texts[i];
      const tx = ft.x[i];
      const ty = ft.y[i];
      ctx.strokeText(label, tx, ty);
      ctx.fillStyle = FLOATING_TEXT_COLORS[ft.colorIdx[i]] ?? '#fbbf24';
      ctx.fillText(label, tx, ty);
    }

    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Full-Bleed Camera Viewport, Orientation & Pointer Handling
  // -------------------------------------------------------------------------

  private handleOrientationChange = (): void => {
    window.setTimeout(() => {
      if (this.destroyed) return;
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.applyCanvasResize(rect.width, rect.height, true);
      }
    }, 60);
  };

  /** Caps backing pixel area at 3.6M px so 1080p+ Retina stays locked at 60 FPS. */
  private applyCanvasResize(width: number, height: number, forceFit: boolean): void {
    const firstInit = !this.viewportInitialized;
    this.viewportInitialized = true;
    this.cssWidth = width;
    this.cssHeight = height;
    const rawDpr = Math.min(window.devicePixelRatio || 1, 2);
    const areaDpr = Math.sqrt(3.6e6 / Math.max(1, width * height));
    this.dpr = Math.max(1, Math.min(rawDpr, Number(areaDpr.toFixed(2))));
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.lastBackdropCamKey = '';

    this.camera.updateViewport(width, height, forceFit || firstInit);
    if (this.screen === 'title') {
      this.clearCanvasToStaticGround();
    } else {
      if (this.inspectedTowerId !== null) {
        this.emitInspector();
      }
      this.render();
    }
  }

  private setupResize(): void {
    const updateSize = () => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.applyCanvasResize(rect.width, rect.height, false);
    };

    updateSize();
    this.resizeObserver = new ResizeObserver(updateSize);
    this.resizeObserver.observe(this.canvas);
    window.addEventListener('orientationchange', this.handleOrientationChange);
  }

  private clientToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return this.camera.screenToWorld(clientX - rect.left, clientY - rect.top);
  }

  private findTowerAtWorld(wx: number, wy: number): PlacedTower | null {
    let bestCombat: PlacedTower | null = null;
    let bestCombatDistSq = Infinity;
    let bestBarricade: PlacedTower | null = null;
    let bestBarricadeDistSq = Infinity;
    for (let i = 0; i < this.placedTowers.length; i++) {
      const t = this.placedTowers[i];
      // Generous 48px+ screen-space diameter touch-tap padding (unaffected by tightened combat hitboxes)
      const hitR = getInteractiveTapRadiusWorld(t.footprintRadius, this.camera.zoom);
      const dx = wx - t.x;
      const dy = wy - t.y;
      const dSq = dx * dx + dy * dy;
      if (dSq <= hitR * hitR) {
        if (t.barricadeSlotId === null) {
          if (dSq < bestCombatDistSq) {
            bestCombatDistSq = dSq;
            bestCombat = t;
          }
        } else if (dSq < bestBarricadeDistSq) {
          bestBarricadeDistSq = dSq;
          bestBarricade = t;
        }
      }
    }
    return bestCombat ?? bestBarricade;
  }

  private getOccupiedBarricadeSlotIds(): Set<string> {
    const occupied = new Set<string>();
    for (let i = 0; i < this.placedTowers.length; i++) {
      const sid = this.placedTowers[i].barricadeSlotId;
      if (sid !== null) occupied.add(sid);
    }
    return occupied;
  }

  private jumpPendingBarricadeToSlot(slot: BarricadeSlotDef): void {
    const p = this.pendingPlacement;
    if (!p || p.phase !== 'locked') return;
    p.cursorX = slot.x;
    p.cursorY = slot.y;
    p.worldX = slot.x;
    p.worldY = slot.y;
    this.lastBlockedToastSlotId = null;
    this.revalidatePendingPlacement(true);
  }

  private getShapeCenter(shape: TerrainShape): { x: number; y: number } {
    if (shape.kind === 'rect') {
      return { x: shape.x + shape.width * 0.5, y: shape.y + shape.height * 0.5 };
    }
    if (shape.kind === 'circle') {
      return { x: shape.x, y: shape.y };
    }
    let sx = 0;
    let sy = 0;
    for (const pt of shape.points) {
      sx += pt.x;
      sy += pt.y;
    }
    const n = Math.max(1, shape.points.length);
    return { x: sx / n, y: sy / n };
  }

  private setupPointerListeners(): void {
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private handleWindowBlur = (): void => {
    this.resetTransientPointerAndDragState();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.resetTransientPointerAndDragState();
      if (this.attractMode) {
        this.stopLoop();
      }
    } else if (this.attractMode && this.screen === 'title' && !this.destroyed) {
      this.startLoop();
    }
  };

  private handlePointerCancel = (e: PointerEvent): void => {
    this.clearCloneHoldTimer();
    this.cloneDragActive = false;
    this.activePointers.delete(e.pointerId);
    try {
      if (this.canvas.hasPointerCapture?.(e.pointerId)) {
        this.canvas.releasePointerCapture?.(e.pointerId);
      }
    } catch {
      // Ignore synthetic or already-released pointers
    }
    this.gestureDragged = false;
    this.pinchGestureActive = false;
    this.canvas.style.cursor = 'grab';
    if (this.pendingPlacement?.phase === 'dragging') {
      this.cancelPendingPlacement();
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
    if (!this.isInteractiveMatch() || this.level.isTutorial) return;
    this.cancelOrDeselectActiveAction();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (!this.isInteractiveMatch()) return;
    if (this.level.isTutorial && this.tutorialStrictStepId !== null) {
      if (e.pointerType === 'mouse' && e.button === 2) {
        e.preventDefault();
        return;
      }
      const step = this.tutorialStrictStepId;
      const allowCanvasDown =
        step === 'r1_place_vulcan' ||
        step === 'r2_select_turret' ||
        step === 'r3_clone_turret' ||
        step === 'r4_place_cryo';
      if (!allowCanvasDown) {
        return;
      }
    }
    if (e.pointerType === 'mouse') {
      this.lastHoverWorld = this.clientToWorld(e.clientX, e.clientY);
      if (e.button === 2) {
        e.preventDefault();
        if (!this.level.isTutorial) {
          this.cancelOrDeselectActiveAction();
        }
        return;
      }
      if (e.button !== 0) return;
      if (e.shiftKey !== this.shiftMultiPlaceActive) {
        this.setShiftMultiPlaceActive(e.shiftKey);
      }
    }
    this.audio.unlockFromGesture();

    try {
      this.canvas.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore synthetic or already-cancelled pointers
    }
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 1) {
      this.gestureStartX = e.clientX;
      this.gestureStartY = e.clientY;
      this.gestureDragged = false;
      this.pinchGestureActive = false;
      this.clearCloneHoldTimer();
      if (this.pendingPlacement?.phase === 'aiming') {
        const w = this.clientToWorld(e.clientX, e.clientY);
        this.aimPendingTowardWorld(w.x, w.y);
      } else if (this.retargetingMortar) {
        const w = this.clientToWorld(e.clientX, e.clientY);
        this.setMortarRetargetDraft(w.x, w.y);
      } else if (this.reaimingSpotlight && this.inspectedTowerId !== null) {
        const st = this.findTowerByInstanceId(this.inspectedTowerId);
        if (st) {
          const w = this.clientToWorld(e.clientX, e.clientY);
          this.spotlightDraftAngle = Math.atan2(w.y - st.y, w.x - st.x);
          this.render();
        }
      } else if (this.pendingPlacement?.phase === 'locked') {
        this.pendingDragStartCursorX = this.pendingPlacement.cursorX;
        this.pendingDragStartCursorY = this.pendingPlacement.cursorY;
        const def = TOWER_BY_ID[this.pendingPlacement.towerId];
        const rect = this.canvas.getBoundingClientRect();
        const ghostScreen = this.camera.worldToScreen(
          this.pendingPlacement.worldX,
          this.pendingPlacement.worldY
        );
        this.pendingDragSensitivity = computePendingDragSensitivity({
          pointerScreenX: e.clientX - rect.left,
          pointerScreenY: e.clientY - rect.top,
          ghostScreenX: ghostScreen.x,
          ghostScreenY: ghostScreen.y,
          footprintRadiusWorld: def?.footprintRadius ?? 18,
          cameraZoom: this.camera.zoom,
          isBarricade: def?.placementType === 'barricade',
        });
      } else if (
        !this.pendingPlacement &&
        !this.isBarricadeSetupPhase &&
        (!this.level.isTutorial ||
          this.tutorialStrictStepId === null ||
          this.tutorialStrictStepId === 'r3_clone_turret')
      ) {
        // Turret Copy / Clone candidate:
        // PC: Shift + Click & Drag from an existing combat turret (empty hand).
        // Mobile/Touch: Short-hold (~320ms) on an existing combat turret.
        const w = this.clientToWorld(e.clientX, e.clientY);
        const tower = this.findTowerAtWorld(w.x, w.y);
        if (tower && tower.barricadeSlotId === null) {
          if (e.pointerType === 'mouse' && e.shiftKey) {
            this.cloneCandidateTowerId = tower.instanceId;
            this.cloneCandidatePointerType = 'mouse';
            this.cloneCandidateShiftHeld = true;
            this.cloneHoldPointerId = e.pointerId;
          } else if (e.pointerType !== 'mouse') {
            const towerId = tower.instanceId;
            const startX = e.clientX;
            const startY = e.clientY;
            const pointerType = e.pointerType;
            this.cloneCandidateTowerId = towerId;
            this.cloneCandidatePointerType = pointerType;
            this.cloneCandidateShiftHeld = false;
            this.cloneHoldPointerId = e.pointerId;
            this.cloneHoldTimerId = window.setTimeout(() => {
              this.cloneHoldTimerId = null;
              if (
                this.cloneCandidateTowerId !== towerId ||
                this.activePointers.size !== 1 ||
                this.gestureDragged ||
                this.pinchGestureActive ||
                this.pendingPlacement !== null
              ) {
                return;
              }
              const offsetY = applyTrayDragThumbOffset(startY, pointerType);
              this.cloneCandidateTowerId = null;
              this.gestureDragged = true;
              this.startCloneDrag(towerId, startX, offsetY);
            }, 320);
          }
        }
      }
    } else if (this.activePointers.size >= 2) {
      this.clearCloneHoldTimer();
      if (this.pendingPlacement?.phase === 'locked' && !this.pinchGestureActive) {
        const firstPtr = Array.from(this.activePointers.values())[0];
        const prePinchTravel = Math.hypot(
          firstPtr.x - this.gestureStartX,
          firstPtr.y - this.gestureStartY
        );
        if (prePinchTravel < 14) {
          this.pendingPlacement.cursorX = this.pendingDragStartCursorX;
          this.pendingPlacement.cursorY = this.pendingDragStartCursorY;
          this.pendingPlacement.worldX = this.pendingDragStartCursorX;
          this.pendingPlacement.worldY = this.pendingDragStartCursorY;
          this.revalidatePendingPlacement(false);
        }
      }
      this.pinchGestureActive = true;
      this.gestureDragged = true;
      const pts = Array.from(this.activePointers.values());
      this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      this.lastPinchMidX = (pts[0].x + pts[1].x) * 0.5;
      this.lastPinchMidY = (pts[0].y + pts[1].y) * 0.5;
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.isInteractiveMatch()) return;

    if (e.pointerType === 'mouse') {
      this.lastHoverWorld = this.clientToWorld(e.clientX, e.clientY);
      if (e.shiftKey !== this.shiftMultiPlaceActive) {
        this.setShiftMultiPlaceActive(e.shiftKey);
      }
    }

    const prev = this.activePointers.get(e.pointerId);
    if (!prev) {
      if (this.isBarricadeSetupPhase) {
        const { x, y } = this.clientToWorld(e.clientX, e.clientY);
        const edge = this.findEdgeAtWorld(x, y);
        this.setupHoveredEdgeId = edge ? edge.id : null;
        this.canvas.style.cursor = edge ? 'pointer' : 'grab';
        return;
      }
      if (this.pendingPlacement?.phase === 'aiming' || this.retargetingMortar || this.reaimingSpotlight) {
        if (e.pointerType === 'mouse') {
          const w = this.clientToWorld(e.clientX, e.clientY);
          if (this.pendingPlacement?.phase === 'aiming') {
            this.aimPendingTowardWorld(w.x, w.y);
            this.render();
          } else if (this.pcSingleClickEnabled && this.retargetingMortar) {
            this.setMortarRetargetDraft(w.x, w.y);
          } else if (
            this.pcSingleClickEnabled &&
            this.reaimingSpotlight &&
            this.inspectedTowerId !== null
          ) {
            const st = this.findTowerByInstanceId(this.inspectedTowerId);
            if (st) {
              this.spotlightDraftAngle = Math.atan2(w.y - st.y, w.x - st.x);
              this.render();
            }
          }
        }
        this.canvas.style.cursor = 'crosshair';
        return;
      }
      if (this.pendingPlacement?.phase === 'locked') {
        const def = TOWER_BY_ID[this.pendingPlacement.towerId];
        // PC QoL: on desktop fine-pointer (or while holding Shift in Multi-Place), keep ghost attached to cursor
        if (
          e.pointerType === 'mouse' &&
          (this.pcSingleClickEnabled || this.shiftMultiPlaceActive) &&
          !this.pendingPlacement.cloneSource &&
          def
        ) {
          const w = this.clientToWorld(e.clientX, e.clientY);
          const { width: mapW, height: mapH } = getLevelDimensions(this.level);
          const colR = getTowerCollisionHitboxRadius(def.footprintRadius);
          this.pendingPlacement.cursorX = Math.max(colR, Math.min(mapW - colR, w.x));
          this.pendingPlacement.cursorY = Math.max(colR, Math.min(mapH - colR, w.y));
          this.pendingPlacement.worldX = this.pendingPlacement.cursorX;
          this.pendingPlacement.worldY = this.pendingPlacement.cursorY;
          this.revalidatePendingPlacement(false);
          this.canvas.style.cursor = 'crosshair';
          this.render();
          return;
        }
        const rect = this.canvas.getBoundingClientRect();
        const ghostScreen = this.camera.worldToScreen(
          this.pendingPlacement.worldX,
          this.pendingPlacement.worldY
        );
        const hoverSens = computePendingDragSensitivity({
          pointerScreenX: e.clientX - rect.left,
          pointerScreenY: e.clientY - rect.top,
          ghostScreenX: ghostScreen.x,
          ghostScreenY: ghostScreen.y,
          footprintRadiusWorld: def?.footprintRadius ?? 18,
          cameraZoom: this.camera.zoom,
          isBarricade: def?.placementType === 'barricade',
        });
        this.canvas.style.cursor = hoverSens >= 1.0 ? 'grab' : 'move';
        return;
      }
      const { x, y } = this.clientToWorld(e.clientX, e.clientY);
      const tower = this.findTowerAtWorld(x, y);
      this.hoveredTowerId = tower ? tower.instanceId : null;
      this.canvas.style.cursor = tower ? 'pointer' : 'grab';
      return;
    }

    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;

    // Active clone drag ghost tracks pointer 1:1 (with thumb offset on touch/pen)
    if (this.pendingPlacement?.phase === 'dragging' && this.cloneDragActive) {
      if (this.activePointers.size === 1) {
        this.updateTrayDrag(
          e.clientX,
          applyTrayDragThumbOffset(e.clientY, this.cloneCandidatePointerType)
        );
        this.canvas.style.cursor = 'copy';
        this.render();
      }
      return;
    }

    // Pending clone trigger check (PC Shift+Drag >= 6px, touch short-hold canceled on >10px pan)
    if (this.cloneCandidateTowerId !== null && this.cloneHoldPointerId === e.pointerId) {
      const travel = Math.hypot(
        e.clientX - this.gestureStartX,
        e.clientY - this.gestureStartY
      );
      if (this.cloneCandidateShiftHeld && e.pointerType === 'mouse') {
        if (!e.shiftKey) {
          this.clearCloneHoldTimer();
        } else if (travel >= 6) {
          const towerId = this.cloneCandidateTowerId;
          this.clearCloneHoldTimer();
          this.gestureDragged = true;
          this.startCloneDrag(towerId, e.clientX, e.clientY);
          this.canvas.style.cursor = 'copy';
          return;
        }
      } else if (travel > 10) {
        this.clearCloneHoldTimer();
      }
    }

    if (this.pendingPlacement?.phase === 'aiming' || this.retargetingMortar || this.reaimingSpotlight) {
      if (this.activePointers.size === 1) {
        if (this.pinchGestureActive) return;
        const w = this.clientToWorld(e.clientX, e.clientY);
        if (this.pendingPlacement?.phase === 'aiming') {
          this.aimPendingTowardWorld(w.x, w.y);
        } else if (this.reaimingSpotlight && this.inspectedTowerId !== null) {
          const st = this.findTowerByInstanceId(this.inspectedTowerId);
          if (st) {
            this.spotlightDraftAngle = Math.atan2(w.y - st.y, w.x - st.x);
            this.render();
          }
        } else {
          this.setMortarRetargetDraft(w.x, w.y);
        }
        this.canvas.style.cursor = 'crosshair';
      } else if (this.activePointers.size >= 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        this.camera.panByScreenDelta(midX - this.lastPinchMidX, midY - this.lastPinchMidY);
        if (this.lastPinchDist > 8 && dist > 8) {
          const rect = this.canvas.getBoundingClientRect();
          this.camera.zoomAtScreenPoint(
            this.camera.zoom * (dist / this.lastPinchDist),
            midX - rect.left,
            midY - rect.top
          );
        }
        this.lastPinchDist = dist;
        this.lastPinchMidX = midX;
        this.lastPinchMidY = midY;
      }
      return;
    }

    if (this.pendingPlacement?.phase === 'locked') {
      if (this.level.isTutorial) {
        return;
      }
      if (this.activePointers.size === 1) {
        if (this.pinchGestureActive) {
          return;
        }
        const isBarricade =
          TOWER_BY_ID[this.pendingPlacement.towerId]?.placementType === 'barricade';
        const totalTravel = Math.hypot(
          e.clientX - this.gestureStartX,
          e.clientY - this.gestureStartY
        );
        const dragThreshold = isBarricade ? 7 : 3;
        if (!this.gestureDragged && totalTravel > dragThreshold) {
          this.gestureDragged = true;
        }
        if (!isBarricade || this.gestureDragged) {
          this.nudgePendingPlacementByScreenDelta(
            dx,
            dy,
            this.pendingDragSensitivity
          );
        }
        this.canvas.style.cursor =
          this.pendingDragSensitivity >= 1.0 ? 'grabbing' : 'move';
      } else if (this.activePointers.size >= 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;

        this.camera.panByScreenDelta(
          midX - this.lastPinchMidX,
          midY - this.lastPinchMidY
        );

        if (this.lastPinchDist > 8 && dist > 8) {
          const rect = this.canvas.getBoundingClientRect();
          this.camera.zoomAtScreenPoint(
            this.camera.zoom * (dist / this.lastPinchDist),
            midX - rect.left,
            midY - rect.top
          );
        }
        this.lastPinchDist = dist;
        this.lastPinchMidX = midX;
        this.lastPinchMidY = midY;
      }
      return;
    }

    if (this.level.isTutorial) {
      return;
    }

    if (this.activePointers.size === 1) {
      if (this.pinchGestureActive) return;
      // Don't pan the map while Shift+Drag is poised to clone a turret
      if (this.cloneCandidateShiftHeld && this.cloneCandidateTowerId !== null) {
        return;
      }
      const totalTravel = Math.hypot(
        e.clientX - this.gestureStartX,
        e.clientY - this.gestureStartY
      );
      if (!this.gestureDragged && totalTravel > 7) {
        this.gestureDragged = true;
      }
      if (this.gestureDragged) {
        this.camera.panByScreenDelta(dx, dy);
        this.canvas.style.cursor = 'grabbing';
        if (this.inspectedTowerId !== null) {
          this.emitInspector();
        }
      }
    } else if (this.activePointers.size >= 2) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;

      this.camera.panByScreenDelta(
        midX - this.lastPinchMidX,
        midY - this.lastPinchMidY
      );

      if (this.lastPinchDist > 8 && dist > 8) {
        const rect = this.canvas.getBoundingClientRect();
        const factor = dist / this.lastPinchDist;
        this.camera.zoomAtScreenPoint(
          this.camera.zoom * factor,
          midX - rect.left,
          midY - rect.top
        );
      }

      this.lastPinchDist = dist;
      this.lastPinchMidX = midX;
      this.lastPinchMidY = midY;
      if (this.inspectedTowerId !== null) {
        this.emitInspector();
      }
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    this.clearCloneHoldTimer();
    const wasTracked = this.activePointers.has(e.pointerId);
    const remainingBeforeDelete = this.activePointers.size;
    this.activePointers.delete(e.pointerId);
    try {
      if (this.canvas.hasPointerCapture?.(e.pointerId)) {
        this.canvas.releasePointerCapture?.(e.pointerId);
      }
    } catch {
      // Ignore synthetic or already-released pointers
    }

    if (this.activePointers.size === 1) {
      const [only] = Array.from(this.activePointers.values());
      this.gestureStartX = only.x;
      this.gestureStartY = only.y;
      return;
    }

    const endedPinch = this.pinchGestureActive;
    if (this.activePointers.size === 0) {
      this.pinchGestureActive = false;
    }

    if (!this.isInteractiveMatch()) return;

    if (e.pointerType === 'mouse' && e.shiftKey !== this.shiftMultiPlaceActive) {
      this.setShiftMultiPlaceActive(e.shiftKey);
    }

    // Clone drag release: place immediately if valid & affordable; otherwise lock with clear warning.
    if (this.pendingPlacement?.phase === 'dragging' && this.cloneDragActive) {
      const p = this.pendingPlacement;
      const pointerType = this.cloneCandidatePointerType;
      this.cloneDragActive = false;
      this.canvas.style.cursor = 'grab';
      const rect = this.canvas.getBoundingClientRect();
      const insideCanvas =
        Number.isFinite(e.clientX) &&
        Number.isFinite(e.clientY) &&
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      if (!insideCanvas) {
        this.cancelPendingPlacement();
        this.render();
        return;
      }
      const dropY = applyTrayDragThumbOffset(e.clientY, pointerType);
      const world = this.clientToWorld(e.clientX, dropY);
      const def = TOWER_BY_ID[p.towerId];

      if (this.level.isTutorial && this.tutorialStrictStepId !== null) {
        const pad2 = BOOTCAMP_PADS.find((pad) => pad.id === 'pad_2');
        if (
          this.tutorialStrictStepId !== 'r3_clone_turret' ||
          !pad2 ||
          Math.hypot(world.x - pad2.x, world.y - pad2.y) > 58
        ) {
          this.audio.playError();
          this.callbacks.onToast('Drop clone onto TILE #2', 'info');
          this.cancelPendingPlacement();
          this.render();
          return;
        }
        p.phase = 'locked';
        p.cursorX = pad2.x;
        p.cursorY = pad2.y;
        p.worldX = pad2.x;
        p.worldY = pad2.y;
        this.revalidatePendingPlacement(true);
        if (p.valid && p.affordable) {
          this.confirmPendingPlacement();
        } else {
          this.cancelPendingPlacement();
        }
        this.render();
        return;
      }

      const colR = def ? getTowerCollisionHitboxRadius(def.footprintRadius) : 16;
      const { width: mapW, height: mapH } = getLevelDimensions(this.level);
      p.phase = 'locked';
      p.cursorX = Math.max(colR, Math.min(mapW - colR, world.x));
      p.cursorY = Math.max(colR, Math.min(mapH - colR, world.y));
      p.worldX = p.cursorX;
      p.worldY = p.cursorY;
      this.revalidatePendingPlacement(true);
      if (p.valid && p.affordable) {
        this.confirmPendingPlacement();
      } else {
        this.audio.playError();
        this.callbacks.onToast(
          !p.affordable
            ? `Insufficient funds — need $${p.cost} to clone ${def?.name ?? 'turret'}`
            : p.invalidReason ?? 'Invalid clone spot',
          'error'
        );
      }
      this.render();
      return;
    }

    if (this.isBarricadeSetupPhase) {
      if (
        wasTracked &&
        remainingBeforeDelete === 1 &&
        !this.gestureDragged &&
        !endedPinch
      ) {
        const { x, y } = this.clientToWorld(e.clientX, e.clientY);
        const edge = this.findEdgeAtWorld(x, y);
        if (edge) {
          this.toggleBarricadeSetupEdge(edge.id);
        }
      } else if (endedPinch) {
        this.emitHud(true);
      }
      return;
    }

    if (this.pendingPlacement?.phase === 'aiming' || this.retargetingMortar || this.reaimingSpotlight) {
      this.canvas.style.cursor = 'crosshair';
      if (endedPinch) {
        this.emitHud(true);
        return;
      }
      // PC Single-Click (or Shift-Click) confirms Stage 2 Aiming, Mortar Retarget, or Spotlight Re-Aim immediately
      if (
        e.pointerType === 'mouse' &&
        wasTracked &&
        remainingBeforeDelete === 1 &&
        !this.gestureDragged
      ) {
        const w = this.clientToWorld(e.clientX, e.clientY);
        if (
          this.pendingPlacement?.phase === 'aiming' &&
          (this.pcSingleClickEnabled || e.shiftKey || this.shiftMultiPlaceActive)
        ) {
          this.aimPendingTowardWorld(w.x, w.y);
          this.confirmPendingPlacement();
          this.render();
        } else if (this.pcSingleClickEnabled && this.retargetingMortar) {
          this.setMortarRetargetDraft(w.x, w.y);
          this.confirmMortarRetarget();
          this.render();
        } else if (
          this.pcSingleClickEnabled &&
          this.reaimingSpotlight &&
          this.inspectedTowerId !== null
        ) {
          const st = this.findTowerByInstanceId(this.inspectedTowerId);
          if (st) {
            this.spotlightDraftAngle = Math.atan2(w.y - st.y, w.x - st.x);
            this.confirmSpotlightReaim();
            this.render();
          }
        }
      }
      return;
    }

    if (this.pendingPlacement?.phase === 'locked') {
      this.canvas.style.cursor = 'move';
      if (endedPinch) {
        this.emitHud(true);
        return;
      }
      if (
        wasTracked &&
        remainingBeforeDelete === 1 &&
        !this.gestureDragged
      ) {
        const def = TOWER_BY_ID[this.pendingPlacement.towerId];
        // PC QoL: Single-Click on desktop fine-pointer (or Shift-Click) places immediately at the clicked spot
        if (
          e.pointerType === 'mouse' &&
          def &&
          !this.pendingPlacement.cloneSource &&
          (this.pcSingleClickEnabled || e.shiftKey || this.shiftMultiPlaceActive)
        ) {
          const w = this.clientToWorld(e.clientX, e.clientY);
          const { width: mapW, height: mapH } = getLevelDimensions(this.level);
          const colR = getTowerCollisionHitboxRadius(def.footprintRadius);
          this.pendingPlacement.cursorX = Math.max(colR, Math.min(mapW - colR, w.x));
          this.pendingPlacement.cursorY = Math.max(colR, Math.min(mapH - colR, w.y));
          this.pendingPlacement.worldX = this.pendingPlacement.cursorX;
          this.pendingPlacement.worldY = this.pendingPlacement.cursorY;
          this.revalidatePendingPlacement(true);
          this.confirmPendingPlacement();
          this.render();
          return;
        }
        if (def?.placementType === 'barricade') {
          const { x, y } = this.clientToWorld(e.clientX, e.clientY);
          const tapRadius = Math.max(
            BARRICADE_SNAP_RADIUS,
            34 / Math.max(0.25, this.camera.zoom)
          );
          const tappedSlot = findNearestOpenBarricadeSlot(
            x,
            y,
            this.barricadeSlots,
            this.getOccupiedBarricadeSlotIds(),
            tapRadius
          );
          if (tappedSlot) {
            this.jumpPendingBarricadeToSlot(tappedSlot);
          }
        }
      }
      return;
    }

    this.canvas.style.cursor = 'grab';

    if (wasTracked && remainingBeforeDelete === 1 && !this.gestureDragged && !endedPinch) {
      if (
        this.level.isTutorial &&
        this.tutorialStrictStepId !== null &&
        this.tutorialStrictStepId !== 'r2_select_turret'
      ) {
        return;
      }
      const { x, y } = this.clientToWorld(e.clientX, e.clientY);
      const tower = this.findTowerAtWorld(x, y);
      if (this.level.isTutorial) {
        if (tower && tower.barricadeSlotId === null) {
          this.inspectedTowerId = tower.instanceId;
          this.retargetingMortar = false;
          this.retargetDraftWorld = null;
          this.emitInspector();
        }
        return;
      }
      if (!tower) {
        const tapRadius = Math.max(
          BARRICADE_SNAP_RADIUS,
          34 / Math.max(0.25, this.camera.zoom)
        );
        const tappedSlot = findNearestOpenBarricadeSlot(
          x,
          y,
          this.barricadeSlots,
          this.getOccupiedBarricadeSlotIds(),
          tapRadius
        );
        if (tappedSlot) {
          this.openTrapBlueprintAtSlot(tappedSlot);
        } else {
          this.clearInspection();
        }
      } else if (tower.instanceId === this.inspectedTowerId) {
        this.clearInspection();
      } else {
        this.inspectedTowerId = tower.instanceId;
        this.retargetingMortar = false;
        this.retargetDraftWorld = null;
        this.emitInspector();
      }
    } else if (this.gestureDragged || endedPinch) {
      this.emitHud(true);
      if (this.inspectedTowerId !== null) {
        this.emitInspector();
      }
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    if (!this.isInteractiveMatch() || this.level.isTutorial) return;
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const factor = Math.exp(-e.deltaY * 0.0014);
    this.camera.zoomAtScreenPoint(
      this.camera.zoom * factor,
      e.clientX - rect.left,
      e.clientY - rect.top
    );
    this.emitHud(true);
    if (this.inspectedTowerId !== null) {
      this.emitInspector();
    }
  };

  private handlePointerLeave = (): void => {
    this.hoveredTowerId = null;
    this.lastHoverWorld = null;
    if (this.activePointers.size === 0) {
      this.canvas.style.cursor =
        this.pendingPlacement?.phase === 'aiming' || this.retargetingMortar
          ? 'crosshair'
          : this.pendingPlacement?.phase === 'locked'
            ? 'move'
            : 'default';
    }
  };

  private spawnBuildSparks(x: number, y: number, colorIdx: number, count = 10): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      this.particles.spawn(
        PARTICLE_SPARK,
        x,
        y,
        Math.cos(a) * 72,
        Math.sin(a) * 72,
        0.3,
        2.6,
        colorIdx
      );
    }
  }

  private emitInspector(periodic = false): void {
    if (this.inspectedTowerId === null) {
      if (this.lastEmittedInspectorSignature !== 'null') {
        this.lastEmittedInspectorSignature = 'null';
        this.callbacks.onInspectorChange(null);
      } else if (!periodic) {
        this.callbacks.onInspectorChange(null);
      }
      return;
    }
    const st = this.findTowerByInstanceId(this.inspectedTowerId);
    if (!st) {
      this.inspectedTowerId = null;
      this.retargetingMortar = false;
      this.retargetDraftWorld = null;
      this.reaimingSpotlight = false;
      this.spotlightDraftAngle = null;
      this.lastEmittedInspectorSignature = 'null';
      this.callbacks.onInspectorChange(null);
      return;
    }
    const def = TOWER_BY_ID[st.towerId];
    const isBarricade = st.barricadeSlotId !== null;
    const normRanks = normalizeTrackRanks(st.trackRanks);
    const stats = resolveTowerCombatStats(def, normRanks, this.modifiers);
    const screenPt = this.camera.worldToScreen(st.x, st.y);

    const isMortar = def.archetype === 'mortar';
    const minRange = isMortar ? def.minRange ?? MORTAR_DEFAULT_MIN_RANGE : null;
    const retargetDraftX =
      isMortar && this.retargetingMortar ? this.retargetDraftWorld?.x ?? null : null;
    const retargetDraftY =
      isMortar && this.retargetingMortar ? this.retargetDraftWorld?.y ?? null : null;
    const retargetCheck =
      isMortar &&
      this.retargetingMortar &&
      retargetDraftX !== null &&
      retargetDraftY !== null
        ? validateMortarTargetPoint(
            st.x,
            st.y,
            retargetDraftX,
            retargetDraftY,
            minRange ?? MORTAR_DEFAULT_MIN_RANGE
          )
        : { valid: true, reason: null };

    const mountedTower =
      isBarricade && st.mountedTowerId !== null
        ? this.findTowerByInstanceId(st.mountedTowerId)
        : null;
    const totalInvestedWithMounted = st.totalInvested + (mountedTower?.totalInvested ?? 0);
    const barricadeMinCost = isBarricade
      ? st.barricadeBranch === null
        ? Math.min(
            BARRICADE_BRANCH_BY_ID.spike_strip.chooseCost,
            BARRICADE_BRANCH_BY_ID.slime_strip.chooseCost,
            BARRICADE_BRANCH_BY_ID.turret_platform.chooseCost,
            BARRICADE_BRANCH_BY_ID.spotlight.chooseCost
          )
        : getNextBarricadeUpgradeCost(st.barricadeBranch, st.barricadeTier)
      : null;
    const spotlightStats =
      isBarricade && st.barricadeBranch === 'spotlight'
        ? resolveBarricadeBranchStats('spotlight', st.barricadeTier)
        : null;
    const minUpgradeCost = isBarricade
      ? barricadeMinCost
      : getCheapestAvailableTrackCost(def, normRanks);
    const wouldBlockAllPaths = (() => {
      if (!isBarricade || !st.barricadeIsBlueprint || !st.barricadeSlotId) {
        return false;
      }
      const slot = this.barricadeSlots.find((s) => s.id === st.barricadeSlotId);
      if (!slot) return false;
      this.syncBlockedEdgesFromTowers();
      return !validateBarricadePlacement(
        this.graph,
        this.blockedEdgeIds,
        slot.blocksEdges
      ).valid;
    })();

    const inspectorSig = `${st.instanceId}|${Math.round(screenPt.x)},${Math.round(screenPt.y)}|${normRanks.damage},${normRanks.fireRate},${normRanks.coreStat},${normRanks.uniquePerk}|${minUpgradeCost ?? -1}|${st.targetPriority}|${st.kills}|${totalInvestedWithMounted}|${st.barricadeBranch ?? ''}|${st.barricadeTier}|${Boolean(st.barricadeIsBlueprint)}|${Boolean(st.barricadeLurePurchased)}|${wouldBlockAllPaths}|${st.mountedTowerId ?? -1}|${this.retargetingMortar}|${retargetDraftX ?? ''},${retargetDraftY ?? ''}|${this.reaimingSpotlight}|${st.spotlightLockedAngle ?? ''}`;
    if (periodic && inspectorSig === this.lastEmittedInspectorSignature) {
      return;
    }
    this.lastEmittedInspectorSignature = inspectorSig;

    this.callbacks.onInspectorChange({
      instanceId: st.instanceId,
      towerId: st.towerId,
      isBarricade,
      worldX: st.x,
      worldY: st.y,
      screenX: screenPt.x,
      screenY: screenPt.y,
      angle: st.angle,
      trackRanks: normRanks,
      minUpgradeCost,
      totalUpgradesPurchased: isBarricade
        ? st.barricadeTier
        : countPurchasedTrackUpgrades(def, normRanks),
      maxUpgradesPossible: isBarricade
        ? MAX_BARRICADE_TIER
        : getMaxTrackUpgrades(def),
      targetPriority: st.targetPriority,
      kills: st.kills,
      totalInvested: totalInvestedWithMounted,
      sellRefund: computeSellRefund(
        totalInvestedWithMounted,
        this.hasPurchasedUpgradesForSell(st)
      ),
      minRange,
      mortarTargetX: st.mortarTargetX,
      mortarTargetY: st.mortarTargetY,
      mortarScatterRadius: isMortar
        ? (() => {
            const tx = retargetDraftX ?? st.mortarTargetX;
            const ty = retargetDraftY ?? st.mortarTargetY;
            return tx !== null && ty !== null
              ? computeMortarDistanceScatterRadius(
                  stats.scatterRadius,
                  st.x,
                  st.y,
                  tx,
                  ty,
                  minRange ?? MORTAR_DEFAULT_MIN_RANGE
                )
              : Math.round(stats.scatterRadius);
          })()
        : null,
      mortarSplashRadius: isMortar ? Math.round(stats.splashRadius) : null,
      retargetingMortar: isMortar && this.retargetingMortar,
      retargetDraftX,
      retargetDraftY,
      retargetValid: retargetCheck.valid,
      retargetInvalidReason: retargetCheck.reason,
      railgunAimAngle: st.railgunAimAngle,
      railgunConeAngleRad: def.archetype === 'railgun' ? stats.coneAngleRad : null,
      barricadeBranch: st.barricadeBranch,
      barricadeTier: st.barricadeTier,
      barricadeIsBlueprint: Boolean(st.barricadeIsBlueprint),
      barricadeHasLure: Boolean(st.barricadeLurePurchased),
      barricadeWouldBlockAllPaths: wouldBlockAllPaths,
      mountedTowerId: st.mountedTowerId,
      mountedOnBarricadeId: st.mountedOnBarricadeId,
      spotlightLockedAngle: st.spotlightLockedAngle,
      spotlightConeAngleRad: spotlightStats ? spotlightStats.spotlightConeAngleRad : null,
      spotlightRange: spotlightStats ? spotlightStats.spotlightRange : null,
      reaimingSpotlight: isBarricade && st.barricadeBranch === 'spotlight' && this.reaimingSpotlight,
    });
  }

  private computeActiveBossHud(): ActiveBossHudInfo | null {
    if (this.attractMode) return null;
    const pool = this.enemies;
    let leadIdx = -1;
    let bestDist = Infinity;
    let totalBosses = 0;

    for (let k = 0; k < pool.activeCount; k++) {
      const idx = pool.activeList[k];
      if (pool.isBoss[idx] !== 1 || pool.koTimer[idx] > 0) continue;
      totalBosses++;
      if (pool.distToBase[idx] < bestDist) {
        bestDist = pool.distToBase[idx];
        leadIdx = idx;
      }
    }

    if (leadIdx === -1) return null;
    const def = ENEMY_BY_CODE[pool.type[leadIdx]];
    if (!def) return null;

    return {
      archetype: def.id,
      name: def.name,
      classification: def.classification,
      hp: Math.max(0, Math.ceil(pool.hp[leadIdx])),
      maxHp: Math.max(1, Math.ceil(pool.maxHp[leadIdx])),
      shieldHp: Math.max(0, Math.ceil(pool.bioShieldHp[leadIdx])),
      shieldMaxHp: Math.max(0, Math.ceil(pool.bioShieldMaxHp[leadIdx])),
      burning: pool.burnTimer[leadIdx] > 0,
      slowed: pool.slowTimer[leadIdx] > 0,
      shredded: pool.shredTimer[leadIdx] > 0,
      stunned: pool.stunTimer[leadIdx] > 0,
      extraBossCount: Math.max(0, totalBosses - 1),
    };
  }

  private emitHud(force: boolean): void {
    if (!force && this.attractMode) return;
    const hasMoreWaves =
      this.mode === 'endless' || this.currentWaveIdx < this.level.waves.length;
    const liveBonus = this.computeLiveEarlyCallBonus();
    const cashRound = Math.round(this.cash);
    const baseHpRound = Math.round(this.baseHp);
    const maxBaseHpRound = Math.round(this.maxBaseHp);
    const bioRound = Math.round(this.biomassEarned);
    const canCallWave =
      this.callWaveCooldown <= 0 &&
      (this.level.isTutorial
        ? hasMoreWaves &&
          (this.isPrepPhase ||
            (this.waitingBetweenWaves &&
              this.enemies.aliveCount === 0 &&
              this.activeStreams.length === 0))
        : hasMoreWaves);
    const activeBoss = this.computeActiveBossHud();
    const bossWarnActive = Boolean(this.bossWarningName && this.bossWarningTimer > 0);
    const undoCount = this.pcSingleClickEnabled ? this.undoStack.length : 0;
    const tutorialSummary = this.level.isTutorial
      ? this.computeTutorialRuntimeSummary()
      : null;

    const hudSig = `${this.screen}|${this.level.id}|${this.mode}|${cashRound}|${baseHpRound}/${maxBaseHpRound}|${this.currentWaveIdx}|${this.isPrepPhase}|${this.isBarricadeSetupPhase}|${this.barricadeSetupEdgeIds.length}|${this.enemies.aliveCount}|${this.totalKills}|${bioRound}|${this.endlessStarEarnedThisRun}|${this.currentFps}|${this.speed}|${Math.floor(this.elapsedSeconds)}|${Math.ceil(this.nextWaveCountdown * 10)}|${Math.ceil(this.callWaveCooldown * 10)}|${canCallWave}|${liveBonus.bonus}|${Math.round(liveBonus.progress * 100)}|${this.autoWave}|${this.waitingBetweenWaves}|${this.activeStreams.length}|${this.audio.isMuted()}|${Math.round(this.camera.getRelativeZoom() * 100)}|${this.camera.isMovedFromDefault()}|${activeBoss ? `${activeBoss.archetype}:${activeBoss.hp}:${activeBoss.shieldHp}:${activeBoss.extraBossCount}` : ''}|${bossWarnActive ? Math.ceil(this.bossWarningTimer * 10) : 0}|${undoCount}|${tutorialSummary ? `${tutorialSummary.placedCombatCount}:${tutorialSummary.upgradedTurretCount}:${tutorialSummary.clonesPlacedCount}` : ''}`;
    if (!force && hudSig === this.lastEmittedHudSignature) {
      return;
    }
    this.lastEmittedHudSignature = hudSig;

    this.callbacks.onHudUpdate({
      screen: this.screen,
      levelId: this.level.id,
      levelName: this.level.name,
      mapSizeLabel: this.level.mapSizeLabel,
      blockingFreedomLabel: this.level.blockingFreedomLabel,
      blockingPresetLabel: this.level.blockingPresetLabel,
      generatorSeedCode: this.level.generatorSeedCode,
      generatorArchetypeLabel: this.level.generatorArchetypeLabel,
      isGeneratedMap: Boolean(this.level.isGenerated),
      mode: this.mode,
      cash: cashRound,
      baseHp: baseHpRound,
      maxBaseHp: maxBaseHpRound,
      wave: this.currentWaveIdx,
      totalWaves: this.level.waves.length,
      isPrepPhase: this.isPrepPhase,
      isBarricadeSetupPhase: this.isBarricadeSetupPhase,
      barricadeSetupPlaced: this.barricadeSetupEdgeIds.length,
      barricadeSetupAllowance: this.barricadeSetupAllowance,
      activeEnemies: this.enemies.aliveCount,
      peakSwarm: this.peakSwarm,
      totalKills: this.totalKills,
      biomassEarned: bioRound,
      endlessBiomassThreshold: this.level.challenges.endlessBiomassThreshold,
      endlessStarEarned: this.endlessStarEarnedThisRun,
      fps: this.currentFps,
      speed: this.speed,
      elapsedSeconds: this.elapsedSeconds,
      nextWaveCountdown: Math.max(0, this.nextWaveCountdown),
      callWaveCooldown: Math.max(0, this.callWaveCooldown),
      canCallWave,
      earlyCallBonus: liveBonus.bonus,
      maxEarlyCallBonus: liveBonus.maxBonus,
      waveProgress: liveBonus.progress,
      autoWave: this.autoWave,
      waitingBetweenWaves: this.waitingBetweenWaves,
      wavesInProgress: this.activeStreams.length,
      muted: this.audio.isMuted(),
      cameraZoom: this.camera.getRelativeZoom(),
      cameraPanned: this.camera.isMovedFromDefault(),
      activeBoss,
      bossWarning:
        bossWarnActive && this.bossWarningName
          ? {
              name: this.bossWarningName,
              role: this.bossWarningRole,
              remainingSec: this.bossWarningTimer,
            }
          : null,
      undoCount,
      undoLabel: this.getTopUndoLabel(),
      isTutorial: Boolean(this.level.isTutorial),
      tutorialSummary,
    });
  }

  private nextSeed(): number {
    this.spawnRngSeed = (this.spawnRngSeed * 1664525 + 1013904223) >>> 0;
    return this.spawnRngSeed & 0xffff;
  }
}
