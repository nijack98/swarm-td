import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CHANGELOG,
  CURRENT_SERIES_NAME,
  CURRENT_VERSION,
  ROADMAP,
  getRoadmapStatusGroups,
  parseChangelogHighlightSegments,
} from '../config/changelog';
import {
  WORLD_LANE_WIDTH,
  WORLD_TILE_SIZE,
  formatBlastLabel,
  formatDeltaTiles,
  formatDistanceRangeTiles,
  formatDistanceTiles,
  formatScatterLabel,
  getRadiusSizeTier,
} from '../config/units';
import {
  DEFAULT_THEME_ID,
  DEFAULT_UNLOCKED_THEMES,
  SECTOR_THEME_REWARDS,
  THEME_LIST,
  THEME_PALETTES,
  getSectorThemeReward,
  getThemePalette,
  isThemeId,
} from '../config/themes';
import {
  computeBootcampTetherGeometry,
  isBattlefieldClearStep,
} from '../components/BootcampOverlay';
import {
  EFFECT_PACKS,
  ENEMY_SPRITE_PACKS,
  TURRET_SPRITE_PACKS,
  sanitizeEquippedCosmetics,
} from '../config/cosmetics';
import {
  AVATAR_DEFS,
  DEFAULT_AVATAR_ID,
  computeRunXpReward,
  formatPlayerTag,
  getAccountLevelInfo,
  getUnlockedAvatars,
  sanitizeAccountProfile,
  sanitizeUsername,
} from '../config/account';
import { CloudSaveManager } from './cloudSave';
import { BOSS_ARCHETYPES, ENEMY_BY_ID, ENEMY_DEFS } from '../config/enemies';
import {
  BIOME_PACKS,
  LEVEL_DEFS,
  MODE_BALANCE_MULTIPLIERS,
  PLAYABLE_BIOME_ID,
  computeWaveBalance,
  generateEndlessWave,
  getHardcoreSector10HpFactor,
  getWaveDefForRun,
} from '../config/levels';
import {
  BARRICADE_BRANCHES,
  DEFAULT_UNLOCKED_TRAP_BRANCHES,
  MAX_BARRICADE_TIER,
  formatBarricadeSummaryLine,
  getNextBarricadeUpgradeCost,
  isTrapBranchUnlocked,
  resolveBarricadeBranchStats,
} from '../config/barricades';
import { TOWER_BY_ID, TOWER_DEFS } from '../config/towers';
import {
  ConcreteGeneratorArchetype,
  GeneratorBlockingPreset,
  GeneratorCoverDensity,
  GeneratorSpawnCount,
  GeneratorTwistiness,
  GeneratorWaterStyle,
  MapObstacleDef,
  MapSize,
  resolveLevelMapSize,
} from '../config/types';
import {
  computePreviewFitTransform,
  computeSafeBarricadeAllowance,
  encodeMapSeedCode,
  findDeadEndIssues,
  formatMapSeed,
  generateMapFromSeedCode,
  generateProceduralMap,
  parseMapSeedCode,
  DEFAULT_GENERATOR_OPTIONS,
  renderGeneratedMapPreview,
  validateGeneratedLevel,
} from './mapGenerator';
import {
  computeEffectiveBurnDps,
  GLOBAL_BUFF_STACK_CAP,
  clampExternalBuffMultipliers,
  computeEffectiveMoveSpeed,
  isFrontalHit,
  resolveEnemyDamage,
} from './combat';
import {
  DANGER_HEAT_KILL_BUMP,
  MAX_DANGER_COST_PENALTY,
  MAX_LURE_COST_DISCOUNT,
  MAX_TRAIL_COST_DISCOUNT,
  MIN_EDGE_COST_MULT,
  ROUTE_HEAT_REFRESH_INTERVAL,
  areAllSpawnsReachableBfs,
  boostDangerHeat,
  boostTrailHeat,
  compileLevelGraph,
  computeEffectiveEdgeCost,
  computeRouteTable,
  createHordeHeatField,
  decayHordeHeatField,
  pickNextDirectedEdge,
  refreshRouteTableWeightsInPlace,
  resetHordeHeatField,
  setLureHeat,
  validateBarricadePlacement,
} from './pathfinding';
import {
  LEGACY_V3_UPGRADE_COSTS,
  LEGACY_V4_RETIRED_NODES,
  SOFT_CAP_DECAY_RATE,
  SOFT_CAP_LEVEL,
  TURRET_UPGRADE_BY_KEY,
  TURRET_UPGRADE_DEFS,
  UPGRADE_BY_ID,
  UPGRADE_NODES,
  computeSoftCappedEffectiveLevels,
  computeSoftCappedLevelMarginal,
  computeSoftCappedNextIncrement,
  formatCompactBiomass,
  formatTurretUpgradeBonus,
  formatTurretUpgradeNextIncrement,
  formatUpgradeBonus,
  formatUpgradeNextIncrementValue,
  getCumulativeExponentialSpent,
  getTotalUpgradeSpentForRank,
  getUpgradeRankCost,
} from '../config/upgrades';
import {
  DEFAULT_PC_KEYBINDS,
  MOBILE_CONTROL_BINDINGS,
  PC_CONTROL_BINDINGS,
  PC_KEYBIND_DEFS,
  buildPcControlBindings,
  eventToKeybindSpec,
  findKeybindConflict,
  formatKeybindLabel,
  matchesKeybind,
  resolveBuildSlotHotkeyIndex,
  sanitizePcKeybinds,
  shouldIgnoreGameplayHotkey,
} from '../config/hotkeys';
import {
  BARRICADE_COLLISION_HITBOX_SCALE,
  ENEMY_COMBAT_HITBOX_SCALE,
  LANE_HAZARD_CORE_HALF_WIDTH,
  LANE_HAZARD_VISUAL_HALF_WIDTH,
  MIN_MOBILE_TOUCH_TARGET_RADIUS_PX,
  PICKUP_HITBOX_CORE_SCALE,
  PROJECTILE_HITBOX_CORE_SCALE,
  TOWER_COLLISION_HITBOX_SCALE,
  getBarricadeHitboxBounds,
  getEnemyCombatHitboxRadius,
  getInteractiveTapRadiusWorld,
  getPickupCollisionHitboxRadius,
  getProjectileCollisionRadius,
  getProjectileVisualRadius,
  getTowerCollisionHitboxRadius,
} from './hitboxes';
import {
  ENEMY_STATS,
  EnemyPool,
  FLOATING_TEXT_POOL_CAPACITY,
  FloatingTextPool,
  PROJ_ACID,
  PROJ_BULLET,
  PROJ_FLAK,
  PROJ_MORTAR,
  PROJ_NAVAL_BULLET,
  PROJ_RAIL,
} from './pools';
import {
  DEFAULT_GAME_SETTINGS,
  SAVE_SCHEMA_VERSION,
  bankBiomassInSave,
  buyTurretUpgradeInSave,
  buyUpgradeInSave,
  canUnlockLoadoutSlot,
  completeTutorialInSave,
  computePlayerModifiers,
  countLevelStars,
  createDefaultSave,
  getAvailableBiomass,
  getAvailableStars,
  getBiomassSpentOnTurretUpgrades,
  getBiomassSpentOnUpgrades,
  getEquippedLoadout,
  getLevelRecord,
  getMaxPossibleStars,
  getNextTurretUpgradeCost,
  getNextUpgradeCost,
  getStarsSpentOnLoadoutSlots,
  getTotalBiomassSpent,
  getTotalEarnedStars,
  getTurretUpgradeRank,
  getUnlockedLoadoutSlots,
  getUnlockedThemes,
  getUpgradeRank,
  isEndlessUnlocked,
  isHardcoreUnlocked,
  isLevelUnlocked,
  isThemeUnlocked,
  isTutorialCompleted,
  isValidFpsCap,
  markEnemySeenInSave,
  migrateSaveData,
  recordLevelVictory,
  recordRunCompletion,
  resetProgressPreservingSettings,
  respecUpgradesInSave,
  sanitizeGameSettings,
  unlockLoadoutSlotInSave,
  unlockTowerInSave,
  updateAccountProfileInSave,
  updateCosmeticsInSave,
  updateEquippedLoadoutInSave,
  markFirstDefeatArmouryGuideSeenInSave,
  canUnlockTrapBranch,
  getStarsSpentOnTrapBranches,
  unlockTrapBranchInSave,
} from './progression';
import {
  DEFAULT_UNLOCKED_LOADOUT_SLOTS,
  LOADOUT_TOWER_DEFS,
  MAX_LOADOUT_SLOTS,
  assignTowerToLoadoutSlot,
  clearLoadoutSlot,
  getLoadoutSlotUnlockCost,
  isLoadoutTowerId,
  sanitizeEquippedLoadout,
  swapLoadoutSlots,
  toggleTowerInLoadout,
} from '../config/loadout';
import {
  ALL_BOOTCAMP_STEP_IDS,
  BOOTCAMP_LEVEL_DEF,
  BOOTCAMP_LEVEL_ID,
  BOOTCAMP_LOANED_TOWERS,
  BOOTCAMP_PADS,
  getBootcampStepCopy,
  getMatchUnlockedTowers,
  isBootcampSpeedTourStep,
  resolveBootcampTutorialStep,
  resolveEnforcedTutorialSpeed,
} from '../config/tutorial';
import {
  MENU_NOTIFICATION_BUCKETS,
  getUnseenCountsByBucket,
  getUnseenItemsForBucket,
  hasUnseenInBucket,
  hasUnseenInSubGroup,
  isMenuNotificationItemUnseen,
  markAllBucketNotificationsSeenInSave,
  markMenuNotificationSeenInSave,
  sanitizeSeenMenuNotifications,
  shouldAutoClearTabOnVisit,
} from './seenNotifications';
import { buildDynamicManualGuideSections } from '../config/manualData';
import {
  ARMOR_SHRED_DAMAGE_AMP,
  ARMOR_SHRED_MIN_DURATION,
  COMBINED_ARMS_SYNERGIES,
  CONDUCTIVE_SURGE_SLOW_AMP,
  CRYO_SHATTER_MAX_TARGETS,
  SYNERGY_BY_ID,
  THERMAL_BLAST_MAX_PER_IMPACT,
  canTriggerConductiveSurge,
  canTriggerCryoShatter,
  canTriggerThermalDetonation,
  computeConductiveSurgeDamage,
  computeCryoShatterDamage,
  computeThermalDetonationDamage,
  countTowerUpgradeTierSum,
  getMissingTowerCountForSynergy,
  getSynergiesForTower,
  getUnlockedSynergies,
  getUnlockedSynergiesForTower,
  isEliteOrBossEnemy,
  isSynergyUnlocked,
} from './synergies';
import {
  ADMIN_MODE_STORAGE_KEY,
  areMainSectorsUnlocked,
  buyTurretUpgradeInAdminSandbox,
  buyUpgradeInAdminSandbox,
  canEffectivePurchaseTurretUpgrade,
  canEffectivePurchaseUpgrade,
  canEffectiveUnlockTower,
  createEmptyAdminSandbox,
  getEffectiveSave,
  getEffectiveUnlockedAvatars,
  isEffectiveAvatarUnlocked,
  isEffectiveEndlessUnlocked,
  isEffectiveHardcoreUnlocked,
  isEffectiveLevelUnlocked,
  isEffectiveThemeUnlocked,
  respecAdminSandbox,
  unlockTowerInAdminSandbox,
} from './adminMode';
import {
  RESET_DRAIN_DURATION_MS,
  RESET_HOLD_DURATION_MS,
  buildResetDrainSnapshot,
  computeDrainedValue,
  computeHoldIntensity,
  computeHoldProgress,
  computeHoldRemainingSeconds,
} from './resetProgress';
import {
  AUTO_WAVE_BREATHER_SECONDS,
  MAX_HIGH_SCORE_ENTRIES,
  computeDecayingEarlyBonus,
  computeKillBiomass,
  computeVictoryBiomassBonus,
  computeWaveProgress,
  getHighScoresForLevelMode,
  shouldTriggerVictory,
} from './scoring';
import { SpatialHashGrid } from './spatialGrid';
import { Camera2D, CAMERA_MAX_ZOOM_FACTOR } from './camera';
import {
  BARRICADE_SNAP_RADIUS,
  GHOST_DIRECT_GRAB_PADDING_PX,
  PATH_HALF_WIDTH,
  PRECISION_NUDGE_SENSITIVITY,
  circleIntersectsShape,
  clipRayToTallObstacles,
  computeObstacleShadowWedge,
  computePendingDragSensitivity,
  distSqPointToSegment,
  doesCircleOverlapAnyWater,
  findNearestOpenBarricadeSlot,
  findNextMultiPlacePosition,
  getWaterZoneShorelinePolygon,
  hasLineOfSight,
  isCircleInsideAnyWater,
  normalizeBarricadeSlots,
  validateTowerPlacement,
} from './mapGeometry';
import {
  BASE_SIM_TIME_SCALE,
  FPS_CAP_OPTIONS,
  MAX_PHYSICS_STEP_DT,
  SPEED_NOTCHES,
  computeSimulationSubsteps,
  getFrameCapThresholdMs,
  getNotchAngleDeg,
  shouldRenderFrame,
  snapPointerOffsetToSpeed,
} from './simClock';
import {
  TOUCH_THUMB_OFFSET_PX,
  applyTrayDragThumbOffset,
  classifyTrayGesture,
  shouldUsePcSingleClick,
  detectFinePointerDesktop,
} from './trayGesture';
import {
  MAX_UNDO_STACK_SIZE,
  UndoActionEntry,
  popUndoAction,
  pruneUndoStackForRemovedTowers,
  pushUndoAction,
} from './undoStack';
import {
  MAX_PERK_TRACK_RANK,
  MAX_STAT_TRACK_RANK,
  SELL_REFUND_RATE,
  computeSellRefund,
  computeTowerCloneCost,
  countPurchasedTrackUpgrades,
  createDefaultTrackRanks,
  formatTrackStatValue,
  getCheapestAvailableTrackCost,
  ACID_BURST_DMG_DECAY,
  ACID_BURST_DOT_DECAY,
  ACID_BURST_DURATION,
  ACID_BURST_MAX_CHAIN_DEPTH,
  ACID_BURST_MAX_TARGETS,
  ACID_BURST_RADIUS,
  ACID_BURST_SHRED_TRANSFER,
  ACID_BURST_TARGET_COOLDOWN,
  ACID_SPLASH_MAX_SECONDARY,
  ACID_SPLASH_SECONDARY_DMG_MULT,
  ACID_SPLASH_SECONDARY_DOT_MULT,
  canTriggerAcidDeathBurst,
  computeAcidBurstPayload,
  getMaxTrackUpgrades,
  getNextTrackUpgradeCost,
  normalizeTrackRanks,
  resolvePyroContactEffect,
  resolveTowerCombatStats,
} from './towerTracks';
import {
  MORTAR_DEFAULT_MIN_RANGE,
  MORTAR_SCATTER_CLOSE_MULT,
  MORTAR_SCATTER_FAR_MULT,
  MORTAR_SCATTER_MAX_DIST,
  MORTAR_TOO_CLOSE_REASON,
  RAILGUN_CORE_RATIO,
  clampMortarTargetPoint,
  computeDefaultRailgunAimAngle,
  computeInitialMortarTargetPoint,
  computeMortarDistanceScatterRadius,
  computeRadialWheelCenter,
  getRailgunAcquisitionRange,
  getRailgunDamageFalloffMultiplier,
  isPointInRailgunAcquisitionCore,
  isPointInRailgunCone,
  sampleMortarImpactPoint,
  validateMortarTargetPoint,
} from './towerAiming';
import { buildNextWavePreview, getEnemyShortTraitHint } from './wavePreview';
import {
  ALL_OST_ASSETS,
  AUDIO_MUTE_STORAGE_KEY,
  DEFAULT_GAMEPLAY_VOLUME,
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_UI_VOLUME,
  KILL_CHAIN_MAX_MULT,
  KILL_CHAIN_PITCH_STEP,
  KILL_CHAIN_WINDOW_MS,
  LOOP_CROSSFADE_MS,
  MAX_CACHED_MUSIC_ELEMENTS,
  MAX_CONCURRENT_VOICES,
  MUSIC_TRACKS,
  MusicDuckingController,
  OST_CROSSFADE_MS,
  OST_DUCK_PROFILES,
  OST_MENU_POOL,
  OST_MUSIC_TRACKS,
  OST_POOL_TRACKS,
  OST_STINGERS,
  STINGER_DUCK_OUT_MS,
  STINGER_FADE_IN_MS,
  STINGER_OUTRO_CROSSFADE_MS,
  STINGER_TRACKS,
  TacticalAudio,
  computeEqualPowerGains,
  computeKillChainPitchMult,
  getMusicTransitionPlan,
  pickNextShuffledTrack,
  resolveMusicTrack,
  resolveOstProgram,
  selectBossTrack,
  selectCombatStagePool,
} from './audio';
import {
  HAPTIC_COOLDOWNS_MS,
  HAPTIC_PATTERNS,
  HapticsController,
  triggerHaptic,
} from './haptics';
import {
  MAX_TOWER_FOOTPRINT_RADIUS,
  getMaxFootprintRadius,
  getTowerMuzzleTipDist,
  getTowerVisualBoundsRadius,
  renderTowerSilhouette,
} from './towerRenderer';
import {
  computeTrackPreviewDelta,
  getPreviewTrackRanks,
} from './upgradePreview';
import {
  createDeterministicRng,
  getTerrainShapeCenter,
  hashMapSeed,
  renderStaticMapTerrain,
  renderTallCoverObstacle,
} from './mapRenderer';

test('Hard Maze BFS allows valid barricades and rejects blocking the final open path', () => {
  const lvl1 = LEVEL_DEFS[0];
  const graph = compileLevelGraph(lvl1);
  const b1 = lvl1.barricadeSlots.find((s) => s.id === 'b1')!;
  const b2 = lvl1.barricadeSlots.find((s) => s.id === 'b2')!;
  const b3 = lvl1.barricadeSlots.find((s) => s.id === 'b3')!;

  const blocked = new Set<string>();

  const res1 = validateBarricadePlacement(graph, blocked, b1.blocksEdges);
  assert.equal(res1.valid, true);
  b1.blocksEdges.forEach((e) => blocked.add(e));

  const res2 = validateBarricadePlacement(graph, blocked, b3.blocksEdges);
  assert.equal(res2.valid, true);
  b3.blocksEdges.forEach((e) => blocked.add(e));

  const res3 = validateBarricadePlacement(graph, blocked, b2.blocksEdges);
  assert.equal(res3.valid, false);
  assert.equal(res3.reason, 'Cannot block all paths!');

  b1.blocksEdges.forEach((e) => blocked.delete(e));
  const res4 = validateBarricadePlacement(graph, blocked, b2.blocksEdges);
  assert.equal(res4.valid, true);
});

test('All 10 playable levels have valid routes, Water Zones, Low & Tall Obstacles, and zero road-overlapping obstacles', () => {
  assert.equal(LEVEL_DEFS.length, 10);
  for (const level of LEVEL_DEFS) {
    const graph = compileLevelGraph(level);
    const route = computeRouteTable(graph, new Set());
    assert.equal(
      route.allSpawnsConnected,
      true,
      `Level ${level.id} has disconnected spawns: ${route.disconnectedSpawns.join(', ')}`
    );
    assert.ok(level.waterZones.length >= 1, `${level.id} must have >= 1 Water Zone`);
    assert.ok(
      level.mapObstacles.some((o) => o.kind === 'low' && !o.blocksLOS),
      `${level.id} must have at least one Low obstacle`
    );
    assert.ok(
      level.mapObstacles.some((o) => o.kind === 'tall' && o.blocksLOS),
      `${level.id} must have at least one Tall obstacle`
    );

    // Ensure no obstacle overlaps any road segment
    const nodeMap = new Map(level.nodes.map((n) => [n.id, n]));
    for (const obs of level.mapObstacles) {
      const cx =
        obs.shape.kind === 'circle'
          ? obs.shape.x
          : obs.shape.x + obs.shape.width * 0.5;
      const cy =
        obs.shape.kind === 'circle'
          ? obs.shape.y
          : obs.shape.y + obs.shape.height * 0.5;
      const halfSpan =
        obs.shape.kind === 'circle'
          ? obs.shape.radius
          : Math.min(obs.shape.width, obs.shape.height) * 0.5;
      for (const edge of level.edges) {
        const a = nodeMap.get(edge.from)!;
        const b = nodeMap.get(edge.to)!;
        const dist = Math.sqrt(distSqPointToSegment(cx, cy, a.x, a.y, b.x, b.y));
        assert.ok(
          dist >= PATH_HALF_WIDTH + halfSpan - 2,
          `${level.id} obstacle ${obs.id} overlaps road ${edge.id} (dist=${dist.toFixed(1)})`
        );
      }
    }
  }
});

test('Exact zero-padding placement validation: Tower-to-Tower, Tower-to-Road, Obstacles, and Land vs Water', () => {
  const lvl1 = LEVEL_DEFS[0];
  const vulcan = TOWER_BY_ID.vulcan; // r=16, land
  const gunboat = TOWER_BY_ID.gunboat; // r=22, water
  const mortar = TOWER_BY_ID.mortar; // r=26, land

  assert.equal(vulcan.footprintRadius, 16);
  assert.equal(gunboat.footprintRadius, 22);
  assert.equal(gunboat.placementType, 'water');
  assert.equal(mortar.footprintRadius, 26);
  assert.equal(mortar.ignoresLOS, true);

  // 1. Tower-to-Road exact boundary on vertical West causeway W1(184,152)->W2(184,388)
  // Road half width = 21, vulcan r = 16 -> exact boundary = 37px
  const touchingInsideRoad = validateTowerPlacement(184 + 36.5, 270, 16, 'land', lvl1, []);
  assert.equal(touchingInsideRoad.valid, false);
  const exactClearOfRoad = validateTowerPlacement(184 + 37.2, 270, 16, 'land', lvl1, []);
  assert.equal(exactClearOfRoad.valid, true);

  // 2. Tower-to-Tower exact boundary (distance < rA + rB) in open land
  const existing = [{ x: 560, y: 48, footprintRadius: 16 }];
  const overlappingTower = validateTowerPlacement(560 + 31.5, 48, 16, 'land', lvl1, existing);
  assert.equal(overlappingTower.valid, false);
  const tightlyPackedTower = validateTowerPlacement(560 + 32.1, 48, 16, 'land', lvl1, existing);
  assert.equal(tightlyPackedTower.valid, true);

  // 3. Water vs Land placement rules
  // Center of Cooling Lagoon water rect (422, 179)
  const landInWater = validateTowerPlacement(422, 179, vulcan.footprintRadius, 'land', lvl1, []);
  assert.equal(landInWater.valid, false);
  const gunboatInWater = validateTowerPlacement(422, 179, gunboat.footprintRadius, 'water', lvl1, []);
  assert.equal(gunboatInWater.valid, true);
  const gunboatOnLand = validateTowerPlacement(250, 270, gunboat.footprintRadius, 'water', lvl1, []);
  assert.equal(gunboatOnLand.valid, false);
  const amphibInWater = validateTowerPlacement(422, 179, 16, 'amphibious', lvl1, []);
  assert.equal(amphibInWater.valid, true);

  // 4. Obstacle collision (both Low and Tall block placement)
  const onTallWall = validateTowerPlacement(420, 359, 16, 'land', lvl1, []);
  assert.equal(onTallWall.valid, false);
  const onLowCrates = validateTowerPlacement(247, 55, 16, 'land', lvl1, []);
  assert.equal(onLowCrates.valid, false);
});

test('High-performance 2D LOS blocks Tall Obstacles, ignores Low Obstacles, and filters spatial targeting cleanly', () => {
  const tallWall: MapObstacleDef = {
    id: 'tall_rect',
    kind: 'tall',
    blocksPlacement: true,
    blocksLOS: true,
    shape: { kind: 'rect', x: 200, y: 180, width: 40, height: 80 },
  };
  const lowRubble: MapObstacleDef = {
    id: 'low_rect',
    kind: 'low',
    blocksPlacement: true,
    blocksLOS: false,
    shape: { kind: 'rect', x: 200, y: 300, width: 40, height: 40 },
  };
  const tallPillar: MapObstacleDef = {
    id: 'tall_circle',
    kind: 'tall',
    blocksPlacement: true,
    blocksLOS: true,
    shape: { kind: 'circle', x: 500, y: 220, radius: 25 },
  };

  // Segment through tall wall is blocked
  assert.equal(hasLineOfSight(150, 220, 300, 220, [tallWall, lowRubble]), false);
  // Segment around tall wall is clear
  assert.equal(hasLineOfSight(150, 220, 260, 120, [tallWall, lowRubble]), true);
  // Segment through low rubble is clear (shoots over low obstacle!)
  assert.equal(hasLineOfSight(150, 320, 300, 320, [tallWall, lowRubble]), true);
  // Segment through circular tall pillar is blocked
  assert.equal(hasLineOfSight(430, 220, 560, 220, [tallPillar]), false);

  // Ray clipping stops at wall face (x=200 from x=150 -> distance 50)
  const clipped = clipRayToTallObstacles(150, 220, 1, 0, 250, [tallWall]);
  assert.ok(Math.abs(clipped - 50) < 0.01);

  // Shadow wedge projection works for both rect and circle Tall Obstacles
  const rectWedge = computeObstacleShadowWedge(150, 220, 200, tallWall);
  assert.ok(rectWedge !== null && rectWedge.polygon.length === 5);
  const circleWedge = computeObstacleShadowWedge(430, 220, 200, tallPillar);
  assert.ok(circleWedge !== null && circleWedge.polygon.length === 5);

  // SpatialHashGrid targeting with LOS skips closer-to-base enemy hidden behind tall wall
  const pool = new EnemyPool(50);
  const grid = new SpatialHashGrid(50, 50);

  // Enemy A: closer to base (distToBase=20), but behind tallWall at (290, 220)
  const a = pool.allocate();
  pool.x[a] = 290;
  pool.y[a] = 220;
  pool.hp[a] = 50;
  pool.distToBase[a] = 20;

  // Enemy B: visible above wall at (260, 130)
  const b = pool.allocate();
  pool.x[b] = 260;
  pool.y[b] = 130;
  pool.hp[b] = 50;
  pool.distToBase[b] = 90;

  grid.insert(a, pool.x[a], pool.y[a]);
  grid.insert(b, pool.x[b], pool.y[b]);

  // Turret respecting LOS skips A and targets B
  assert.equal(grid.findBestTarget(150, 220, 200, 'first', pool, 50, [tallWall]), b);
  // Artillery (ignoresLOS: true -> no obstacles passed) targets A straight over wall!
  assert.equal(grid.findBestTarget(150, 220, 200, 'first', pool, 50), a);
});

test('SpatialHashGrid accurately queries radius and all 4 targeting priorities', () => {
  const pool = new EnemyPool(200);
  const grid = new SpatialHashGrid(200, 50);

  const a = pool.allocate();
  pool.x[a] = 120;
  pool.y[a] = 100;
  pool.hp[a] = 50;
  pool.distToBase[a] = 400;

  const b = pool.allocate();
  pool.x[b] = 190;
  pool.y[b] = 100;
  pool.hp[b] = 120;
  pool.distToBase[b] = 90;

  const c = pool.allocate();
  pool.x[c] = 160;
  pool.y[c] = 150;
  pool.hp[c] = 500;
  pool.distToBase[c] = 250;

  const d = pool.allocate();
  pool.x[d] = 164;
  pool.y[d] = 152;
  pool.hp[d] = 40;
  pool.distToBase[d] = 255;

  const e = pool.allocate();
  pool.x[e] = 157;
  pool.y[e] = 148;
  pool.hp[e] = 40;
  pool.distToBase[e] = 252;

  const f = pool.allocate();
  pool.x[f] = 600;
  pool.y[f] = 500;
  pool.hp[f] = 9999;
  pool.distToBase[f] = 10;

  grid.clear();
  for (let k = 0; k < pool.activeCount; k++) {
    const idx = pool.activeList[k];
    grid.insert(idx, pool.x[idx], pool.y[idx]);
  }

  assert.equal(grid.findBestTarget(100, 100, 140, 'closest', pool), a);
  assert.equal(grid.findBestTarget(100, 100, 140, 'first', pool), b);
  assert.equal(grid.findBestTarget(100, 100, 140, 'strongest', pool), c);

  const densest = grid.findBestTarget(100, 100, 140, 'densest', pool, 25);
  assert.ok(densest === c || densest === d || densest === e);

  const out = new Int32Array(32);
  const count = grid.queryRadius(160, 150, 20, pool, out);
  assert.equal(count, 3);
});

test('EnemyPool supports 2,000+ concurrent swarm allocations and clean O(1) recycling', () => {
  const pool = new EnemyPool(2600);
  const allocated: number[] = [];
  for (let i = 0; i < 2000; i++) {
    const idx = pool.allocate();
    assert.notEqual(idx, -1);
    allocated.push(idx);
  }
  assert.equal(pool.activeCount, 2000);
  assert.equal(pool.aliveCount, 2000);

  for (let i = 0; i < 1000; i++) {
    pool.release(allocated[i]);
  }
  assert.equal(pool.activeCount, 1000);
  for (let i = 0; i < 1000; i++) {
    assert.notEqual(pool.allocate(), -1);
  }
  assert.equal(pool.activeCount, 2000);
});

test('2-Currency Economy: Stars unlock Towers ONLY, Biomass funds Skill Tree + 100% Free Respec', () => {
  let save = createDefaultSave();
  assert.equal(save.version, SAVE_SCHEMA_VERSION);
  assert.equal(save.unlockedTowers.length, 4); // Vulcan, Pyro, Gunboat, Barricade
  assert.equal(TOWER_DEFS.length, 17);
  assert.equal(isLevelUnlocked(save, 0), true);
  assert.equal(isLevelUnlocked(save, 1), false);
  assert.equal(isHardcoreUnlocked(save, 'lvl_1'), false);
  assert.equal(getAvailableBiomass(save), 0);

  // Modular tower unlock costs stay lean (26 total stars across 7 locked turrets vs 50 campaign stars)
  const lockedTowers = TOWER_DEFS.filter((t) => !t.unlockedByDefault);
  const avgLockedCost =
    lockedTowers.reduce((sum, t) => sum + t.starUnlockCost, 0) / lockedTowers.length;
  assert.ok(avgLockedCost <= 4, `Expected avg locked tower cost <= 4, got ${avgLockedCost}`);

  // Earn 3 Stars from Level 1 Normal
  const lvl1 = LEVEL_DEFS[0];
  const win1 = recordLevelVictory(save, lvl1, 'normal', 20, 20, 100, 420, 1200);
  save = win1.nextSave;
  assert.equal(win1.newStarsCount, 3);
  assert.equal(getAvailableStars(save), 3);
  assert.equal(isLevelUnlocked(save, 1), true);
  assert.equal(isHardcoreUnlocked(save, 'lvl_1'), true);

  // Unlock Cryo (2 Stars) -> Stars drop to 1; Biomass untouched
  save = unlockTowerInSave(save, 'cryo');
  assert.equal(save.unlockedTowers.includes('cryo'), true);
  assert.equal(getAvailableStars(save), 1);
  assert.equal(getAvailableBiomass(save), 0);

  // Cannot buy Global Skill upgrade without Biomass even when holding Stars
  const cashNode = UPGRADE_BY_ID.log_cash_1;
  assert.ok(cashNode.baseCost >= 200);
  const failedBuy = buyUpgradeInSave(save, 'log_cash_1');
  assert.equal(getUpgradeRank(failedBuy, 'log_cash_1'), 0);

  // Bank 10,000 Biomass -> buy multiple repeatable ranks with exponential cost scaling (Stars remain 1!)
  save = bankBiomassInSave(save, 10000);
  assert.equal(getAvailableBiomass(save), 10000);
  const costR0 = getNextUpgradeCost(save, 'log_cash_1')!;
  save = buyUpgradeInSave(save, 'log_cash_1'); // Rank 1
  const costR1 = getNextUpgradeCost(save, 'log_cash_1')!;
  save = buyUpgradeInSave(save, 'log_cash_1'); // Rank 2
  const costR2 = getNextUpgradeCost(save, 'log_cash_1')!;
  save = buyUpgradeInSave(save, 'log_cash_1'); // Rank 3
  save = buyUpgradeInSave(save, 'log_biomass_1'); // Rank 1
  save = buyUpgradeInSave(save, 'log_biomass_1'); // Rank 2

  assert.equal(getUpgradeRank(save, 'log_cash_1'), 3);
  assert.equal(getUpgradeRank(save, 'log_biomass_1'), 2);
  assert.ok(costR1 > costR0 && costR2 > costR1, 'Per-rank Biomass cost must grow exponentially');
  assert.equal(formatUpgradeBonus(cashNode, 3), '+12% Starting Cash');

  const expectedSpent =
    getTotalUpgradeSpentForRank(UPGRADE_BY_ID.log_cash_1, 3) +
    getTotalUpgradeSpentForRank(UPGRADE_BY_ID.log_biomass_1, 2);
  assert.equal(getBiomassSpentOnUpgrades(save), expectedSpent);
  assert.equal(getAvailableBiomass(save), 10000 - expectedSpent);
  assert.equal(getAvailableStars(save), 1); // Stars never spent on upgrades!

  const modsBefore = computePlayerModifiers(save);
  assert.ok(Math.abs(modsBefore.startingCashMult - 1.12) < 0.001);
  assert.ok(Math.abs(modsBefore.biomassYieldMult - 1.08) < 0.001);

  // Free Respec refunds 100% spent Biomass across all ranks while keeping unlocked towers & Stars intact
  save = respecUpgradesInSave(save);
  assert.equal(getUpgradeRank(save, 'log_cash_1'), 0);
  assert.equal(getUpgradeRank(save, 'log_biomass_1'), 0);
  assert.equal(save.unlockedTowers.includes('cryo'), true);
  assert.equal(getAvailableBiomass(save), 10000);
  assert.equal(getAvailableStars(save), 1);

  // Endless uncapped Skill Tree: can invest past Rank 15 (e.g. Rank 20) with exponential scaling & 100% Free Respec
  assert.equal(cashNode.maxRank, undefined);
  let endlessSave = bankBiomassInSave(createDefaultSave(), 50_000_000);
  for (let r = 0; r < 20; r++) {
    endlessSave = buyUpgradeInSave(endlessSave, 'log_cash_1');
  }
  assert.equal(getUpgradeRank(endlessSave, 'log_cash_1'), 20);
  assert.ok(getNextUpgradeCost(endlessSave, 'log_cash_1')! > 1_000_000);
  assert.equal(
    getBiomassSpentOnUpgrades(endlessSave),
    getTotalUpgradeSpentForRank(cashNode, 20)
  );
  endlessSave = respecUpgradesInSave(endlessSave);
  assert.equal(getUpgradeRank(endlessSave, 'log_cash_1'), 0);
  assert.equal(getAvailableBiomass(endlessSave), 50_000_000);

  // Compact Biomass formatting keeps high-rank buttons overflow-free
  assert.equal(formatCompactBiomass(1443), '1,443');
  assert.equal(formatCompactBiomass(12400), '12.4K');
  assert.equal(formatCompactBiomass(1240000), '1.24M');
  assert.equal(formatCompactBiomass(45200000), '45.2M');
  assert.equal(formatCompactBiomass(1500000000), '1.5B');

  // Escalating base costs across tiers (Tier 1 < Tier 2 < Tier 3)
  const tier1Max = Math.max(...UPGRADE_NODES.filter((n) => n.tier === 1).map((n) => n.baseCost));
  const tier2Min = Math.min(...UPGRADE_NODES.filter((n) => n.tier === 2).map((n) => n.baseCost));
  const tier3Min = Math.min(...UPGRADE_NODES.filter((n) => n.tier === 3).map((n) => n.baseCost));
  assert.ok(tier1Max < tier2Min && tier2Min < tier3Min);

  const winHc = recordLevelVictory(save, lvl1, 'hardcore', 14, 20, 145, 900, 2800);
  save = winHc.nextSave;
  assert.equal(winHc.newStarsCount, 1);
  assert.equal(getAvailableStars(save), 2);
});

test('Camera2D pan, focal zoom clamping (1x to 2.5x), exact inverse transforms, and orientation re-fit', () => {
  const cam = new Camera2D();
  cam.updateViewport(1440, 812, true);
  assert.equal(cam.getRelativeZoom(), 1);

  const anchorWorldBefore = cam.screenToWorld(900, 300);
  cam.zoomAtScreenPoint(cam.minZoom * 2.0, 900, 300);
  const anchorWorldAfter = cam.screenToWorld(900, 300);
  assert.ok(Math.abs(anchorWorldAfter.x - anchorWorldBefore.x) < 1.5);
  assert.ok(Math.abs(anchorWorldAfter.y - anchorWorldBefore.y) < 1.5);

  cam.zoomAtScreenPoint(cam.minZoom * 9.0, 720, 406);
  assert.ok(Math.abs(cam.getRelativeZoom() - CAMERA_MAX_ZOOM_FACTOR) < 0.001);

  cam.panByScreenDelta(-120, 80);
  const pt = cam.worldToScreen(445, 224);
  const back = cam.screenToWorld(pt.x, pt.y);
  assert.ok(Math.abs(back.x - 445) < 0.001);
  assert.ok(Math.abs(back.y - 224) < 0.001);
  assert.equal(cam.isMovedFromDefault(), true);

  cam.updateViewport(390, 752, false);
  assert.equal(cam.getRelativeZoom(), 1);
  assert.equal(cam.isMovedFromDefault(), false);
});

test('Barricade gentle magnetic snap (~45 world units) allows free travel to top, middle, and bottom slots', () => {
  const lvl1 = LEVEL_DEFS[0];
  const slots = normalizeBarricadeSlots(lvl1);
  const b1 = slots.find((s) => s.id === 'b1')!;
  const b2 = slots.find((s) => s.id === 'b2')!;
  const b3 = slots.find((s) => s.id === 'b3')!;
  const emptyOccupied = new Set<string>();

  assert.equal(BARRICADE_SNAP_RADIUS, 45);

  // Within 45 world units of middle slot -> snaps to b2
  assert.equal(
    findNearestOpenBarricadeSlot(b2.x, b2.y - 40, slots, emptyOccupied, BARRICADE_SNAP_RADIUS)?.id,
    'b2'
  );

  // Outside 45 world units (e.g. 52u above b2, moving toward top b1) -> detaches freely (null)
  assert.equal(
    findNearestOpenBarricadeSlot(b2.x, b2.y - 52, slots, emptyOccupied, BARRICADE_SNAP_RADIUS),
    null
  );

  // Within 45 world units of top slot b1 (even while middle b2 is still unoccupied!) -> snaps to b1
  assert.equal(
    findNearestOpenBarricadeSlot(b1.x + 12, b1.y + 38, slots, emptyOccupied, BARRICADE_SNAP_RADIUS)?.id,
    'b1'
  );

  // Within 45 world units of bottom slot b3 -> snaps to b3
  assert.equal(
    findNearestOpenBarricadeSlot(b3.x - 10, b3.y - 35, slots, emptyOccupied, BARRICADE_SNAP_RADIUS)?.id,
    'b3'
  );

  // Occupied slot is ignored even at exact center
  const occupiedB2 = new Set<string>(['b2']);
  assert.equal(
    findNearestOpenBarricadeSlot(b2.x, b2.y, slots, occupiedB2, BARRICADE_SNAP_RADIUS),
    null
  );
});

test('Tower Tray drag-out directional threshold separates horizontal scroll from upward pull-out and applies 45px touch offset', () => {
  const portraitTray = { left: 0, top: 700, right: 390, bottom: 784 };
  const landscapeTray = { left: 1336, top: 44, right: 1440, bottom: 840 };

  // Portrait: small jitter remains undecided (clean tap fallback)
  assert.equal(
    classifyTrayGesture({
      dx: 4,
      dy: -6,
      clientX: 100,
      clientY: 736,
      isLandscapeSidebar: false,
      trayRect: portraitTray,
    }),
    'undecided'
  );

  // Portrait: horizontal swipe -> native tray scroll (pan-x)
  assert.equal(
    classifyTrayGesture({
      dx: 16,
      dy: -3,
      clientX: 116,
      clientY: 739,
      isLandscapeSidebar: false,
      trayRect: portraitTray,
    }),
    'scroll'
  );

  // Portrait: upward pull (dy <= -18px) -> immediate drag-out onto canvas
  assert.equal(
    classifyTrayGesture({
      dx: 3,
      dy: -19,
      clientX: 103,
      clientY: 723,
      isLandscapeSidebar: false,
      trayRect: portraitTray,
    }),
    'drag'
  );

  // Landscape sidebar: vertical swipe -> native vertical scroll (pan-y)
  assert.equal(
    classifyTrayGesture({
      dx: -2,
      dy: 18,
      clientX: 1388,
      clientY: 218,
      isLandscapeSidebar: true,
      trayRect: landscapeTray,
    }),
    'scroll'
  );

  // Landscape sidebar: leftward pull (dx <= -18px) -> immediate drag-out onto canvas
  assert.equal(
    classifyTrayGesture({
      dx: -20,
      dy: 4,
      clientX: 1368,
      clientY: 204,
      isLandscapeSidebar: true,
      trayRect: landscapeTray,
    }),
    'drag'
  );

  // 45px upward thumb offset applies on touch/pen, 0px on mouse
  assert.equal(TOUCH_THUMB_OFFSET_PX, 45);
  assert.equal(applyTrayDragThumbOffset(500, 'touch'), 455);
  assert.equal(applyTrayDragThumbOffset(500, 'pen'), 455);
  assert.equal(applyTrayDragThumbOffset(500, 'mouse'), 500);
});

test('Centralized level economy/difficulty knobs: forgiving Level 1 onboarding, gentle Level 2 step-up, tough Level 3, and harsher Hardcore', () => {
  const [lvl1, lvl2, lvl3] = LEVEL_DEFS;

  // All 3 levels expose explicit centralized tuning knobs
  for (const lvl of LEVEL_DEFS) {
    assert.ok(lvl.startingCash > 0);
    assert.ok(lvl.enemyHpMultiplier > 0);
    assert.ok(lvl.enemySpeedMultiplier > 0);
    assert.ok(lvl.killRewardMultiplier > 0);
    assert.ok(lvl.waveClearBonus > 0);
  }

  // Level 1 economy (tightened in v0.12.20-alpha for a fair 2-run wall): $285 starting cash
  assert.equal(lvl1.startingCash, 285);

  // Level 1 early waves (1-3) stay approachable while building toward the Wave 8 Heavy Metal wall
  const l1w1 = computeWaveBalance(lvl1, 0, 'normal');
  const l1w2 = computeWaveBalance(lvl1, 1, 'normal');
  const l1w3 = computeWaveBalance(lvl1, 2, 'normal');
  assert.ok(l1w1.hpMult <= 0.8, `Expected L1 W1 hpMult <= 0.8, got ${l1w1.hpMult}`);
  assert.ok(l1w2.hpMult <= 0.92, `Expected L1 W2 hpMult <= 0.92, got ${l1w2.hpMult}`);
  assert.ok(l1w3.hpMult <= 1.12, `Expected L1 W3 hpMult <= 1.12, got ${l1w3.hpMult}`);
  assert.ok(l1w1.killRewardMult >= 1.1, `Expected L1 W1 boosted kill reward, got ${l1w1.killRewardMult}`);
  assert.ok(l1w1.waveClearBonus >= 35);

  // Progression curve: Level 1 < Level 2 < Level 3 in HP & speed difficulty
  const l2w1 = computeWaveBalance(lvl2, 0, 'normal');
  const l3w1 = computeWaveBalance(lvl3, 0, 'normal');
  assert.ok(lvl1.enemyHpMultiplier < lvl2.enemyHpMultiplier);
  assert.ok(lvl2.enemyHpMultiplier < lvl3.enemyHpMultiplier);
  assert.ok(lvl1.enemySpeedMultiplier < lvl2.enemySpeedMultiplier);
  assert.ok(lvl2.enemySpeedMultiplier < lvl3.enemySpeedMultiplier);
  assert.ok(l1w1.hpMult < l2w1.hpMult && l2w1.hpMult < l3w1.hpMult);

  // Hardcore mode applies noticeably harsher multipliers from centralized MODE_BALANCE_MULTIPLIERS
  const l3w1Hc = computeWaveBalance(lvl3, 0, 'hardcore');
  assert.ok(MODE_BALANCE_MULTIPLIERS.hardcore.enemyHpMult >= 1.5);
  assert.ok(l3w1Hc.hpMult > l3w1.hpMult * 1.5);
  assert.ok(l3w1Hc.speedMult > l3w1.speedMult * 1.15);
  assert.ok(l3w1Hc.countMult > l3w1.countMult * 1.4);
  assert.ok(l3w1Hc.killRewardMult < l3w1.killRewardMult);
});

test('Multi-Place ("Stamp Mode") nudges fresh ghost to nearest valid clearance edge without overlap', () => {
  const lvl1 = LEVEL_DEFS[0];
  const vulcan = TOWER_BY_ID.vulcan;
  const origin = { x: 250, y: 270, footprintRadius: vulcan.footprintRadius };

  // Confirm origin itself is valid before placement
  assert.equal(
    validateTowerPlacement(origin.x, origin.y, vulcan.footprintRadius, 'land', lvl1, []).valid,
    true
  );

  // After placing at origin, findNextMultiPlacePosition finds a valid adjacent spot
  const existing = [origin];
  const next1 = findNextMultiPlacePosition(
    origin.x,
    origin.y,
    vulcan.footprintRadius,
    'land',
    lvl1,
    existing
  );
  assert.equal(next1.foundValid, true);
  assert.equal(
    validateTowerPlacement(next1.x, next1.y, vulcan.footprintRadius, 'land', lvl1, existing).valid,
    true
  );
  const dist1 = Math.hypot(next1.x - origin.x, next1.y - origin.y);
  assert.ok(dist1 >= vulcan.footprintRadius * 2, `Expected clearance >= 2*r, got ${dist1}`);
  assert.ok(dist1 <= vulcan.footprintRadius * 2 + 12, `Expected tight edge nudge, got ${dist1}`);

  // Chaining a second stamp avoids both prior towers cleanly
  existing.push({ x: next1.x, y: next1.y, footprintRadius: vulcan.footprintRadius });
  const next2 = findNextMultiPlacePosition(
    next1.x,
    next1.y,
    vulcan.footprintRadius,
    'land',
    lvl1,
    existing
  );
  assert.equal(next2.foundValid, true);
  assert.equal(
    validateTowerPlacement(next2.x, next2.y, vulcan.footprintRadius, 'land', lvl1, existing).valid,
    true
  );
});

test('270-degree radial speed dial snaps all 7 notches (0x..5x) accurately including bottom dead-zone clamping', () => {
  assert.deepEqual([...SPEED_NOTCHES], [0, 0.5, 1, 2, 3, 4, 5]);

  // Every exact notch angle maps cleanly back to its notch speed
  for (let i = 0; i < SPEED_NOTCHES.length; i++) {
    const rad = (getNotchAngleDeg(i) * Math.PI) / 180;
    const snapped = snapPointerOffsetToSpeed(Math.cos(rad) * 70, Math.sin(rad) * 70);
    assert.equal(snapped, SPEED_NOTCHES[i]);
  }

  // Far-left bottom dead-zone clamps to 0x (Pause); far-right bottom dead-zone clamps to 5x
  assert.equal(snapPointerOffsetToSpeed(-10, 80), 0);
  assert.equal(snapPointerOffsetToSpeed(10, 80), 5);
  // Straight top (12 o'clock) maps to 2x
  assert.equal(snapPointerOffsetToSpeed(0, -70), 2);
});

test('1x baseline pacing is ~37.5% slower and 5x sub-stepping keeps every physics step <= 0.033s', () => {
  assert.ok(BASE_SIM_TIME_SCALE >= 0.6 && BASE_SIM_TIME_SCALE <= 0.65);

  // 0x (Pause) produces zero simulation substeps (dt = 0)
  const pausedPlan = computeSimulationSubsteps(1 / 60, 0, false);
  assert.equal(pausedPlan.count, 0);
  assert.equal(pausedPlan.stepDt, 0);
  assert.equal(pausedPlan.totalSimDt, 0);

  // 1x vs 5x ratio is exact 5.0x
  const plan1x = computeSimulationSubsteps(1 / 60, 1, false);
  const plan5x = computeSimulationSubsteps(1 / 60, 5, false);
  assert.ok(Math.abs(plan5x.totalSimDt / plan1x.totalSimDt - 5) < 0.001);

  // Even under heavy frame lag (50ms frame at 5x speed), every substep stays <= 1/60s (<= 0.033s)
  const heavy5x = computeSimulationSubsteps(0.05, 5, false);
  assert.ok(heavy5x.count >= 8, `Expected multi-substep at 5x lag, got ${heavy5x.count}`);
  assert.ok(heavy5x.stepDt <= MAX_PHYSICS_STEP_DT + 1e-6);
  assert.ok(heavy5x.stepDt <= 0.033);
  assert.ok(Math.abs(heavy5x.totalSimDt - 0.05 * 5 * BASE_SIM_TIME_SCALE) < 0.001);
});

test('Final Wave Clear Condition ONLY triggers Victory when spawningComplete AND activeEnemyCount === 0 AND baseHp > 0', () => {
  // Still spawning -> never Victory
  assert.equal(
    shouldTriggerVictory({
      attractMode: false,
      screen: 'playing',
      mode: 'normal',
      spawningComplete: false,
      aliveEnemies: 0,
      activeEnemies: 0,
      baseHp: 20,
    }),
    false
  );

  // Spawning complete, but zombies still alive on field -> MUST NOT trigger Victory!
  assert.equal(
    shouldTriggerVictory({
      attractMode: false,
      screen: 'playing',
      mode: 'normal',
      spawningComplete: true,
      aliveEnemies: 14,
      activeEnemies: 14,
      baseHp: 20,
    }),
    false
  );

  // Spawning complete, aliveEnemies 0 but 1 enemy still in active pool -> waits until cleared
  assert.equal(
    shouldTriggerVictory({
      attractMode: false,
      screen: 'playing',
      mode: 'normal',
      spawningComplete: true,
      aliveEnemies: 0,
      activeEnemies: 1,
      baseHp: 20,
    }),
    false
  );

  // Base HP hit 0 -> Defeat takes precedence, NEVER Victory
  assert.equal(
    shouldTriggerVictory({
      attractMode: false,
      screen: 'playing',
      mode: 'normal',
      spawningComplete: true,
      aliveEnemies: 0,
      activeEnemies: 0,
      baseHp: 0,
    }),
    false
  );

  // Endless mode NEVER ends in Victory
  assert.equal(
    shouldTriggerVictory({
      attractMode: false,
      screen: 'playing',
      mode: 'endless',
      spawningComplete: true,
      aliveEnemies: 0,
      activeEnemies: 0,
      baseHp: 20,
    }),
    false
  );

  // Exact valid Victory state: spawningComplete === true && alive === 0 && active === 0 && baseHp > 0
  assert.equal(
    shouldTriggerVictory({
      attractMode: false,
      screen: 'playing',
      mode: 'normal',
      spawningComplete: true,
      aliveEnemies: 0,
      activeEnemies: 0,
      baseHp: 12,
    }),
    true
  );
});

test('Biomass harvesting, banking on Defeat & Victory, Top-5 High Score Board, and Personal Best tracking', () => {
  const lvl1 = LEVEL_DEFS[0];

  // Kill Biomass scales cleanly with enemy value, wave depth, and mode
  const basicW1 = computeKillBiomass(10, 1, 'normal');
  const basicW5 = computeKillBiomass(10, 5, 'normal');
  const bossHc = computeKillBiomass(550, 6, 'hardcore');
  assert.ok(basicW5 > basicW1);
  assert.ok(bossHc > basicW5 * 20);
  assert.ok(
    computeVictoryBiomassBonus(20, 20, 'normal', 0) >
      computeVictoryBiomassBonus(10, 20, 'normal', 0)
  );
  assert.equal(computeVictoryBiomassBonus(0, 20, 'normal', 0), 0);

  let save = createDefaultSave();
  // Insert 6 runs (alternating Victory and Defeat) -> ALWAYS banks Biomass into biomassBank
  // and keeps Top 5 sorted descending by biomass
  const harvests = [1400, 3200, 2100, 900, 5800, 2600];
  let expectedBankTotal = 0;
  let bestCount = 0;
  for (let i = 0; i < harvests.length; i++) {
    expectedBankTotal += harvests[i];
    const res = recordRunCompletion(save, {
      level: lvl1,
      mode: 'normal',
      victory: i % 2 === 0,
      baseHp: i % 2 === 0 ? 18 : 0,
      maxBaseHp: 20,
      elapsedSeconds: 95,
      waveReached: 5,
      kills: 100 + i * 25,
      biomassEarned: harvests[i],
      peakSwarm: 90,
      dateIso: `2026-01-0${i + 1}T12:00:00.000Z`,
    });
    save = res.nextSave;
    if (res.isPersonalBest) bestCount++;
  }

  // Every run (both victories AND defeats) banked its Biomass cumulatively!
  assert.equal(getAvailableBiomass(save), expectedBankTotal);
  // Personal bests triggered on 1400, 3200, 5800 (3 times)
  assert.equal(bestCount, 3);
  const board = getHighScoresForLevelMode(save, lvl1.id, 'normal');
  assert.equal(board.length, MAX_HIGH_SCORE_ENTRIES);
  assert.deepEqual(
    board.map((e) => e.biomass),
    [5800, 3200, 2600, 2100, 1400]
  );

  // Separate board for hardcore remains empty until played
  assert.equal(getHighScoresForLevelMode(save, lvl1.id, 'hardcore').length, 0);
});

test('5-Star Progression unlocks Hardcore after Normal, Endless after Hardcore, and awards Star 5 via Endless Biomass threshold', () => {
  const lvl1 = LEVEL_DEFS[0];
  assert.equal(getMaxPossibleStars(), LEVEL_DEFS.length * 5);

  let save = createDefaultSave();
  assert.equal(isHardcoreUnlocked(save, lvl1.id), false);
  assert.equal(isEndlessUnlocked(save, lvl1.id), false);

  // Beat Normal (perfect HP + speed) -> 3 stars, Hardcore unlocked, Endless still locked
  save = recordRunCompletion(save, {
    level: lvl1,
    mode: 'normal',
    victory: true,
    baseHp: 20,
    maxBaseHp: 20,
    elapsedSeconds: 100,
    waveReached: lvl1.waves.length,
    kills: 400,
    biomassEarned: 1850,
    peakSwarm: 120,
  }).nextSave;
  assert.equal(countLevelStars(getLevelRecord(save, lvl1.id)), 3);
  assert.equal(isHardcoreUnlocked(save, lvl1.id), true);
  assert.equal(isEndlessUnlocked(save, lvl1.id), false);

  // Beat Hardcore -> 4th star, Endless now unlocked!
  save = recordRunCompletion(save, {
    level: lvl1,
    mode: 'hardcore',
    victory: true,
    baseHp: 14,
    maxBaseHp: 20,
    elapsedSeconds: 150,
    waveReached: lvl1.waves.length,
    kills: 650,
    biomassEarned: 3400,
    peakSwarm: 240,
  }).nextSave;
  assert.equal(countLevelStars(getLevelRecord(save, lvl1.id)), 4);
  assert.equal(isEndlessUnlocked(save, lvl1.id), true);

  // Endless run below biomass threshold -> does NOT award 5th star yet (but still banks Biomass!)
  save = recordRunCompletion(save, {
    level: lvl1,
    mode: 'endless',
    victory: false,
    baseHp: 0,
    maxBaseHp: 20,
    elapsedSeconds: 140,
    waveReached: 7,
    kills: 420,
    biomassEarned: lvl1.challenges.endlessBiomassThreshold - 100,
    peakSwarm: 220,
  }).nextSave;
  assert.equal(countLevelStars(getLevelRecord(save, lvl1.id)), 4);

  // Endless run crossing level Biomass threshold -> awards 5th star!
  const endlessWin = recordRunCompletion(save, {
    level: lvl1,
    mode: 'endless',
    victory: false,
    baseHp: 0,
    maxBaseHp: 20,
    elapsedSeconds: 230,
    waveReached: 11,
    kills: 980,
    biomassEarned: lvl1.challenges.endlessBiomassThreshold + 500,
    peakSwarm: 380,
  });
  save = endlessWin.nextSave;
  assert.equal(endlessWin.starsEarnedThisRun.endlessStar, true);
  assert.equal(endlessWin.newStarsCount, 1);
  assert.equal(countLevelStars(getLevelRecord(save, lvl1.id)), 5);
  assert.equal(getAvailableStars(save), 5);
  assert.ok(getAvailableBiomass(save) >= 1850 + 3400 + lvl1.challenges.endlessBiomassThreshold * 2);

  // Spending Biomass on upgrades NEVER touches Stars; respec returns 100% Biomass
  const bioBefore = getAvailableBiomass(save);
  save = buyUpgradeInSave(save, 'log_cash_1');
  save = buyUpgradeInSave(save, 'log_biomass_1');
  save = buyTurretUpgradeInSave(save, 'vulcan:damage');
  assert.equal(getAvailableStars(save), 5);
  assert.ok(getAvailableBiomass(save) < bioBefore);
  save = respecUpgradesInSave(save);
  assert.equal(getAvailableBiomass(save), bioBefore);
  assert.equal(getAvailableStars(save), 5);
});

test('Legacy localStorage SaveData (v1/v2/v3) migrates cleanly to v4 with automatic v3 Biomass refund and zero NaN balances', () => {
  const legacyV2 = {
    version: 2,
    unlockedTowers: ['vulcan', 'pyro', 'gunboat', 'barricade', 'cryo'],
    purchasedUpgrades: ['fp_rate_1', 'tac_aoe_1'], // legacy star-bought upgrades
    levelStars: {
      lvl_1: {
        normalClear: true,
        perfectHp: true,
        speedClear: true,
        hardcoreClear: false,
        endlessStar: false,
        bestClearSeconds: 95,
        bestPeakSwarm: 210,
        bestPurgeScore: 9800,
      },
    },
    highScores: {
      'lvl_1:normal': [
        {
          purgeScore: 9800,
          kills: 350,
          biomassCleared: 14200,
          waveReached: 6,
          dateIso: '2026-01-01T00:00:00.000Z',
          victory: true,
        },
      ],
    },
    seenEnemies: ['swarmer', 'runner', 'invalid_id'],
  };

  const migrated = migrateSaveData(legacyV2);
  assert.equal(migrated.version, SAVE_SCHEMA_VERSION);
  assert.equal(migrated.unlockedTowers.includes('cryo'), true);
  // Old star-bought upgrades reset so Stars return cleanly to Tower Unlock pool
  assert.deepEqual(migrated.upgradeRanks, {});
  assert.equal(getAvailableStars(migrated), 1); // 3 earned - 2 spent on cryo = 1
  assert.equal(getAvailableBiomass(migrated), 0);
  // Legacy enemy IDs ('swarmer', 'runner') migrate cleanly to military roster IDs
  assert.deepEqual(migrated.seenEnemies, ['shambler', 'sprinter']);
  // Legacy highScore migrated biomassCleared -> biomass
  assert.equal(migrated.highScores['lvl_1:normal'][0].biomass, 14200);
  assert.equal(migrated.highScores['lvl_1:normal'][0].kills, 350);

  // Legacy v3 boolean Biomass upgrades refund 100% of their spent Biomass into biomassBank
  const legacyV3 = {
    version: 3,
    biomassBank: 420,
    unlockedTowers: ['vulcan', 'pyro', 'gunboat', 'barricade', 'cryo'],
    purchasedUpgrades: ['fp_rate_1', 'fp_dmg_1', 'tac_cryo_1', 'fp_rate_1', 'invalid_id'],
    levelStars: {},
    highScores: {},
    seenEnemies: ['shambler', 'hazmat'],
  };
  const migratedV3 = migrateSaveData(legacyV3);
  const expectedV3Refund =
    LEGACY_V3_UPGRADE_COSTS.fp_rate_1 +
    LEGACY_V3_UPGRADE_COSTS.fp_dmg_1 +
    LEGACY_V3_UPGRADE_COSTS.tac_cryo_1;
  assert.equal(migratedV3.version, SAVE_SCHEMA_VERSION);
  assert.equal(migratedV3.biomassBank, 420 + expectedV3Refund);
  assert.deepEqual(migratedV3.upgradeRanks, {});
  assert.equal(migratedV3.unlockedTowers.includes('cryo'), true);

  // Pre-v0.9.6 v4 saves with retired global turret nodes refund 100% of spent Biomass cleanly into biomassBank
  const pre096Save = migrateSaveData({
    version: SAVE_SCHEMA_VERSION,
    biomassBank: 500,
    unlockedTowers: ['vulcan', 'pyro', 'gunboat', 'barricade'],
    upgradeRanks: {
      fp_rate_1: 2,
      tac_cryo_1: 1,
      log_cash_1: 3,
    },
    levelStars: {},
    highScores: {},
    seenEnemies: ['shambler'],
  });
  const expectedRetiredRefund =
    getCumulativeExponentialSpent(
      LEGACY_V4_RETIRED_NODES.fp_rate_1.baseCost,
      LEGACY_V4_RETIRED_NODES.fp_rate_1.costGrowth,
      2
    ) +
    getCumulativeExponentialSpent(
      LEGACY_V4_RETIRED_NODES.tac_cryo_1.baseCost,
      LEGACY_V4_RETIRED_NODES.tac_cryo_1.costGrowth,
      1
    );
  assert.equal(pre096Save.biomassBank, 500 + expectedRetiredRefund);
  assert.equal(pre096Save.upgradeRanks.fp_rate_1, undefined);
  assert.equal(pre096Save.upgradeRanks.tac_cryo_1, undefined);
  assert.equal(pre096Save.upgradeRanks.log_cash_1, 3);

  // Corrupted / NaN / negative / out-of-range / prototype-key v4 fields are sanitized cleanly
  const corruptedV4 = migrateSaveData({
    version: SAVE_SCHEMA_VERSION,
    biomassBank: -500,
    unlockedTowers: [null, 123, 'toString', 'constructor', 'cryo'],
    upgradeRanks: {
      log_biomass_1: 999,
      log_early_1: 4,
      log_cash_1: -3,
      nonexistent_node: 5,
      toString: 2,
    },
    turretUpgradeRanks: {
      'vulcan:damage': 999,
      'pyro:special': 3,
      'invalid:damage': 2,
      toString: 5,
    },
    levelStars: ['not', 'an', 'object'],
    highScores: {
      'lvl_1:normal': [null, 'bad', [], { kills: 12 }, { biomass: Number.NaN }],
    },
    seenEnemies: ['swarmer', 'boss', 'toString', 42],
  });
  assert.equal(Number.isNaN(corruptedV4.biomassBank), false);
  assert.equal(corruptedV4.biomassBank, 0);
  assert.equal(corruptedV4.upgradeRanks.log_biomass_1, 500); // safety upper bound against absurd corrupted JSON
  assert.equal(corruptedV4.upgradeRanks.log_early_1, 4);
  assert.equal(corruptedV4.upgradeRanks.log_cash_1, undefined);
  assert.equal(corruptedV4.upgradeRanks.nonexistent_node, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(corruptedV4.upgradeRanks, 'toString'), false);
  assert.equal(corruptedV4.turretUpgradeRanks?.['vulcan:damage'], 500);
  assert.equal(corruptedV4.turretUpgradeRanks?.['pyro:special'], 3);
  assert.equal(corruptedV4.turretUpgradeRanks?.['invalid:damage'], undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(corruptedV4.turretUpgradeRanks, 'toString'), false);
  assert.equal(corruptedV4.unlockedTowers.includes('toString'), false);
  assert.equal(corruptedV4.unlockedTowers.includes('cryo'), true);
  assert.deepEqual(corruptedV4.levelStars, {});
  assert.deepEqual(corruptedV4.seenEnemies, ['shambler', 'boss_ironclad_ram']);
  assert.equal(corruptedV4.highScores['lvl_1:normal']?.length, 1);
  assert.equal(corruptedV4.highScores['lvl_1:normal'][0].biomass, 0);
  assert.equal(corruptedV4.highScores['lvl_1:normal'][0].kills, 12);
  // Early-Wave Bonus scales cleanly from log_early_1 Rank 4 (+24%)
  const v4Mods = computePlayerModifiers(corruptedV4);
  assert.ok(Math.abs(v4Mods.earlyWaveBonusMult - 1.24) < 0.001);

  // Non-object / array / null JSON payloads safely fall back to clean defaults
  for (const badPayload of [null, undefined, 'broken', 42, [], [{ version: 4 }]]) {
    const safe = migrateSaveData(badPayload);
    assert.equal(safe.version, SAVE_SCHEMA_VERSION);
    assert.equal(safe.biomassBank, 0);
    assert.deepEqual(safe.upgradeRanks, {});
    assert.equal(safe.unlockedTowers.length, 4);
  }
});

test('Endless Mode generates indefinitely escalating waves mixing all 6 archetypes with Boss waves every 5 waves', () => {
  const lvl1 = LEVEL_DEFS[0];
  const lastAuthoredIdx = lvl1.waves.length - 1;

  // Normal mode stops after authored waves; Endless mode generates infinite waves
  assert.equal(getWaveDefForRun(lvl1, lastAuthoredIdx + 1, 'normal'), null);
  const wNext1 = getWaveDefForRun(lvl1, lastAuthoredIdx + 1, 'endless');
  assert.ok(wNext1 && wNext1.groups.length >= 4);

  // Wave 10 (index 9), Wave 15 (index 14), Wave 20 (index 19) are Boss waves cycling late-sector & Apex bosses
  const bossWave10 = generateEndlessWave(lvl1, 9);
  const bossWave15 = generateEndlessWave(lvl1, 14);
  const bossWave20 = generateEndlessWave(lvl1, 19);
  const nonBossWave11 = generateEndlessWave(lvl1, 10);

  assert.equal(bossWave10.waveNumber, 10);
  assert.ok(
    bossWave10.groups.some((g) => BOSS_ARCHETYPES.includes(g.enemyType)),
    'Wave 10 must include a Boss'
  );
  assert.ok(
    bossWave15.groups.some((g) => BOSS_ARCHETYPES.includes(g.enemyType)),
    'Wave 15 must include a Boss'
  );
  assert.ok(
    bossWave20.groups.some((g) => BOSS_ARCHETYPES.includes(g.enemyType)),
    'Wave 20 must include a Boss'
  );
  assert.equal(
    nonBossWave11.groups.some((g) => BOSS_ARCHETYPES.includes(g.enemyType)),
    false,
    'Non-multiple-of-5 Endless wave should not spawn a Boss'
  );

  // Standard archetypes appear across Endless waves
  const endlessTypes = new Set<string>();
  for (let i = 7; i <= 15; i++) {
    for (const g of generateEndlessWave(lvl1, i).groups) {
      endlessTypes.add(g.enemyType);
    }
  }
  for (const std of [
    'shambler',
    'sprinter',
    'hazmat',
    'armored_brute',
    'riot_shielder',
    'field_medic',
  ]) {
    assert.ok(endlessTypes.has(std), `Endless mode missing standard archetype ${std}`);
  }

  const bal1 = computeWaveBalance(lvl1, lastAuthoredIdx + 1, 'endless');
  const bal5 = computeWaveBalance(lvl1, lastAuthoredIdx + 5, 'endless');
  assert.ok(bal5.hpMult > bal1.hpMult * 1.5);
  assert.ok(bal5.speedMult > bal1.speedMult);
  assert.ok(bal5.countMult > bal1.countMult);
  assert.ok(bal5.armorBonus > bal1.armorBonus);
});

test('Data-driven Military Zombie Roster & 11 Unique Bosses sync 1:1 with ENEMY_STATS and rollout cleanly across Levels 1-3', () => {
  assert.equal(ENEMY_DEFS.length, 27);
  assert.equal(ENEMY_STATS.length, ENEMY_DEFS.length);
  assert.equal(ENEMY_BY_ID.shambler.name, 'Shambler');
  assert.equal(ENEMY_DEFS.filter((e) => !e.isBoss).length, 12);
  assert.equal(ENEMY_DEFS.filter((e) => e.isBoss).length, 15);
  assert.equal(BOSS_ARCHETYPES.length, 11);

  for (const def of ENEMY_DEFS) {
    const stat = ENEMY_STATS[def.code];
    assert.equal(stat.hp, def.hp);
    assert.equal(stat.speed, def.speed);
    assert.equal(stat.armor, def.armor);
    assert.equal(stat.flatArmor, def.flatArmor);
    assert.equal(stat.burnResistance, def.burnResistance);
    assert.equal(stat.frontalReduction, def.frontalReduction);
    assert.equal(stat.biomassValue, def.biomassValue);
    assert.equal(stat.isBoss, Boolean(def.isBoss));
    assert.ok(def.biomassValue > 0);
    assert.ok(def.traits.length >= 1);
    assert.ok(def.tacticalTip.length > 10);
  }

  // Level 1: Shamblers, Sprinters, Armored Brutes + Wave 8 Hazmat/Medic wall -> Boss: Ironclad Ram
  const lvl1Types = new Set<string>(
    LEVEL_DEFS[0].waves.flatMap((w) => w.groups.map((g) => g.enemyType))
  );
  assert.ok(
    lvl1Types.has('shambler') &&
      lvl1Types.has('sprinter') &&
      lvl1Types.has('armored_brute') &&
      lvl1Types.has('hazmat') &&
      lvl1Types.has('field_medic')
  );
  assert.ok(
    LEVEL_DEFS[0].waves[LEVEL_DEFS[0].waves.length - 1].groups.some(
      (g) => g.enemyType === 'boss_ironclad_ram'
    )
  );
  assert.equal(lvl1Types.has('riot_shielder'), false);

  // Level 2: Adds Riot Shielders & Field Medics -> Boss: Hive-Truck
  const lvl2Types = new Set<string>(
    LEVEL_DEFS[1].waves.flatMap((w) => w.groups.map((g) => g.enemyType))
  );
  assert.ok(lvl2Types.has('riot_shielder') && lvl2Types.has('field_medic'));
  assert.ok(
    LEVEL_DEFS[1].waves[LEVEL_DEFS[1].waves.length - 1].groups.some(
      (g) => g.enemyType === 'boss_hive_truck'
    )
  );

  // Level 3: Combines all 6 standard archetypes -> Boss: Signal Jammer
  const lvl3Types = new Set<string>(
    LEVEL_DEFS[2].waves.flatMap((w) => w.groups.map((g) => g.enemyType))
  );
  for (const std of [
    'shambler',
    'sprinter',
    'hazmat',
    'armored_brute',
    'riot_shielder',
    'field_medic',
  ]) {
    assert.ok(lvl3Types.has(std), `Level 3 missing standard archetype ${std}`);
  }
  assert.ok(
    LEVEL_DEFS[2].waves[LEVEL_DEFS[2].waves.length - 1].groups.some(
      (g) => g.enemyType === 'boss_signal_jammer'
    )
  );

  // seenEnemies persists cleanly for standard zombies, bosses, and legacy boss ID fallback
  let save = createDefaultSave();
  assert.deepEqual(save.seenEnemies, []);
  save = markEnemySeenInSave(save, 'shambler');
  save = markEnemySeenInSave(save, 'shambler'); // idempotent
  save = markEnemySeenInSave(save, 'boss_juggernaut');
  assert.deepEqual(save.seenEnemies, ['shambler', 'boss_ironclad_ram']);
});

test('Zero-GC Status Effect & Combat Math: Flat Armor, Shred, Frontal Riot Shield, Hazmat Burn Immunity, Bio-Shield, and Stun/Slow/Rally', () => {
  const brute = ENEMY_BY_ID.armored_brute;
  const shielder = ENEMY_BY_ID.riot_shielder;
  const hazmat = ENEMY_BY_ID.hazmat;
  const plagueVat = ENEMY_BY_ID.boss_plague_vat;

  // 1. Armored Brute flat armor heavily mitigates light Vulcan hits; Railgun Shred cracks it open
  const lightHit = resolveEnemyDamage({
    rawDamage: 12,
    armor: brute.armor,
    flatArmor: brute.flatArmor,
    armorPierce: 0,
    shredAmount: 0,
    frontalReduction: 0,
    burnResistance: 0,
    isFireDamage: false,
    isAoE: false,
    enemyAngle: 0,
    bioShieldHp: 0,
  });
  const shreddedHit = resolveEnemyDamage({
    rawDamage: 12,
    armor: brute.armor,
    flatArmor: brute.flatArmor,
    armorPierce: 0,
    shredAmount: 0.5,
    frontalReduction: 0,
    burnResistance: 0,
    isFireDamage: false,
    isAoE: false,
    enemyAngle: 0,
    bioShieldHp: 0,
  });
  assert.ok(shreddedHit.hpDamage > lightHit.hpDamage * 2);

  // 2. Riot Shielder blocks frontal hits, but takes full damage from flanking or Mortar AoE
  assert.equal(isFrontalHit(0, 100, 0), true); // enemy faces +X, source is at +X (ahead)
  assert.equal(isFrontalHit(0, -100, 0), false); // source is behind (-X)
  assert.equal(isFrontalHit(0, 0, 100), false); // source is at 90-degree flank

  const frontalShot = resolveEnemyDamage({
    rawDamage: 40,
    armor: shielder.armor,
    flatArmor: shielder.flatArmor,
    armorPierce: 0,
    shredAmount: 0,
    frontalReduction: shielder.frontalReduction,
    burnResistance: 0,
    isFireDamage: false,
    isAoE: false,
    enemyAngle: 0,
    toSourceX: 120,
    toSourceY: 0,
    bioShieldHp: 0,
  });
  const flankShot = resolveEnemyDamage({
    rawDamage: 40,
    armor: shielder.armor,
    flatArmor: shielder.flatArmor,
    armorPierce: 0,
    shredAmount: 0,
    frontalReduction: shielder.frontalReduction,
    burnResistance: 0,
    isFireDamage: false,
    isAoE: false,
    enemyAngle: 0,
    toSourceX: -120,
    toSourceY: 0,
    bioShieldHp: 0,
  });
  const mortarAoE = resolveEnemyDamage({
    rawDamage: 40,
    armor: shielder.armor,
    flatArmor: shielder.flatArmor,
    armorPierce: 0,
    shredAmount: 0,
    frontalReduction: shielder.frontalReduction,
    burnResistance: 0,
    isFireDamage: false,
    isAoE: true,
    enemyAngle: 0,
    toSourceX: 120,
    toSourceY: 0,
    bioShieldHp: 0,
  });
  assert.equal(frontalShot.frontalBlocked, true);
  assert.equal(flankShot.frontalBlocked, false);
  assert.equal(mortarAoE.frontalBlocked, false);
  assert.ok(flankShot.hpDamage > frontalShot.hpDamage * 2.2);
  assert.ok(mortarAoE.hpDamage > frontalShot.hpDamage * 2.2);

  // 3. Hazmat resists >90% Burn; Plague Vat resists 85% Burn and 1.0 cap is 100% immune
  assert.ok(computeEffectiveBurnDps(20, hazmat.burnResistance) <= 2.1);
  assert.ok(computeEffectiveBurnDps(20, plagueVat.burnResistance) <= 3.1);
  assert.equal(computeEffectiveBurnDps(20, 1.0), 0);
  const directFireOnPlagueVat = resolveEnemyDamage({
    rawDamage: 25,
    armor: plagueVat.armor,
    flatArmor: plagueVat.flatArmor,
    armorPierce: 0,
    shredAmount: 0,
    frontalReduction: 0,
    burnResistance: plagueVat.burnResistance,
    isFireDamage: true,
    isAoE: true,
    enemyAngle: 0,
    bioShieldHp: 0,
  });
  assert.ok(directFireOnPlagueVat.hpDamage <= 6);

  // 4. Bio-Shield absorbs incoming damage before touching HP
  const shielded = resolveEnemyDamage({
    rawDamage: 200,
    armor: 0,
    flatArmor: 0,
    armorPierce: 0,
    shredAmount: 0,
    frontalReduction: 0,
    burnResistance: 0,
    isFireDamage: false,
    isAoE: false,
    enemyAngle: 0,
    bioShieldHp: 120,
  });
  assert.equal(shielded.shieldAbsorbed, 120);
  assert.equal(shielded.remainingShieldHp, 0);
  assert.equal(shielded.hpDamage, 80);

  // 5. Movement speed: Stun freezes to 0, Slow cuts speed, Rally boosts speed
  assert.equal(computeEffectiveMoveSpeed(100, 0, 0, 0.5, 2.0, 1.4), 0);
  assert.ok(Math.abs(computeEffectiveMoveSpeed(100, 2.0, 0.45, 0, 0, 1) - 55) < 0.01);
  assert.ok(Math.abs(computeEffectiveMoveSpeed(100, 0, 0, 0, 2.0, 1.38) - 138) < 0.01);
});

test('Dual-speed PENDING_PLACEMENT drag: 1:1 on ghost tower grab vs 0.35x precision nudge outside', () => {
  const ghostX = 400;
  const ghostY = 300;
  const footprintRadius = 18;
  const zoom = 1.5;
  const grabR = footprintRadius * zoom + GHOST_DIRECT_GRAB_PADDING_PX; // 27 + 24 = 51px

  // Directly on ghost center -> 1:1 fast move
  assert.equal(
    computePendingDragSensitivity({
      pointerScreenX: ghostX,
      pointerScreenY: ghostY,
      ghostScreenX: ghostX,
      ghostScreenY: ghostY,
      footprintRadiusWorld: footprintRadius,
      cameraZoom: zoom,
      isBarricade: false,
    }),
    1.0
  );

  // Within generous grab padding (+24px) -> still 1:1 fast move
  assert.equal(
    computePendingDragSensitivity({
      pointerScreenX: ghostX + grabR - 2,
      pointerScreenY: ghostY,
      ghostScreenX: ghostX,
      ghostScreenY: ghostY,
      footprintRadiusWorld: footprintRadius,
      cameraZoom: zoom,
      isBarricade: false,
    }),
    1.0
  );

  // Outside ghost grab radius on empty canvas -> 0.35x fine-tune precision nudge
  assert.equal(
    computePendingDragSensitivity({
      pointerScreenX: ghostX + grabR + 12,
      pointerScreenY: ghostY,
      ghostScreenX: ghostX,
      ghostScreenY: ghostY,
      footprintRadiusWorld: footprintRadius,
      cameraZoom: zoom,
      isBarricade: false,
    }),
    PRECISION_NUDGE_SENSITIVITY
  );

  // Barricades always move 1:1 regardless of drag start point
  assert.equal(
    computePendingDragSensitivity({
      pointerScreenX: ghostX + 200,
      pointerScreenY: ghostY + 150,
      ghostScreenX: ghostX,
      ghostScreenY: ghostY,
      footprintRadiusWorld: 18,
      cameraZoom: zoom,
      isBarricade: true,
    }),
    1.0
  );
});

test('Decaying early-wave call bonus decays smoothly with spawn/clear progress, blocks 1-zombie stalling, and persists autoWave preference', () => {
  assert.equal(AUTO_WAVE_BREATHER_SECONDS, 1.5);

  // Wave just launched -> waveProgress === 0 -> full maxEarlyBonus
  const pStart = computeWaveProgress({
    totalWaveEnemies: 20,
    remainingToSpawn: 20,
    aliveEnemies: 0,
  });
  assert.equal(pStart, 0);
  assert.equal(computeDecayingEarlyBonus(50, pStart), 50);

  // Mid-wave (half spawned, 5 killed, 5 alive) -> partial curved decay matching Math.round(max * (1 - p)^1.5)
  const pMid = computeWaveProgress({
    totalWaveEnemies: 20,
    remainingToSpawn: 10,
    aliveEnemies: 5,
    previousPeakProgress: pStart,
  });
  assert.ok(pMid > 0.3 && pMid < 0.5);
  assert.equal(
    computeDecayingEarlyBonus(50, pMid),
    Math.round(50 * Math.pow(1 - pMid, 1.5))
  );

  // Spawning complete with 1 weak zombie stalled out of 20 -> bonus drops to $0 (cannot stall to farm bonus)
  const pStall = computeWaveProgress({
    totalWaveEnemies: 20,
    remainingToSpawn: 0,
    aliveEnemies: 1,
    previousPeakProgress: pMid,
  });
  assert.ok(pStall > 0.95);
  assert.equal(computeDecayingEarlyBonus(50, pStall), 0);

  // Monotonic peak clamp ensures bonus never ticks upward mid-wave
  const pClamped = computeWaveProgress({
    totalWaveEnemies: 20,
    remainingToSpawn: 18,
    aliveEnemies: 2,
    previousPeakProgress: 0.6,
  });
  assert.equal(pClamped, 0.6);

  // Wave fully cleared -> waveProgress === 1.0 -> $0
  const pClear = computeWaveProgress({
    totalWaveEnemies: 20,
    remainingToSpawn: 0,
    aliveEnemies: 0,
    previousPeakProgress: pStall,
  });
  assert.equal(pClear, 1);
  assert.equal(computeDecayingEarlyBonus(50, pClear), 0);
  assert.equal(computeDecayingEarlyBonus(0, 0), 0);

  // autoWave preference defaults to false and migrates safely from localStorage
  const freshSave = createDefaultSave();
  assert.equal(freshSave.autoWave, false);
  const migratedOn = migrateSaveData({ ...freshSave, autoWave: true });
  assert.equal(migratedOn.autoWave, true);
  const migratedMissing = migrateSaveData({ version: SAVE_SCHEMA_VERSION });
  assert.equal(migratedMissing.autoWave, false);
});

test('Hold-to-Reset 5s escalation curve, stat-drain countdown, and settings-preserving save wipe', () => {
  assert.equal(RESET_HOLD_DURATION_MS, 5000);
  assert.ok(RESET_DRAIN_DURATION_MS >= 1200 && RESET_DRAIN_DURATION_MS <= 1800);

  // Progress and remaining countdown clamp cleanly across 0 -> 5000ms
  assert.equal(computeHoldProgress(0), 0);
  assert.equal(computeHoldProgress(2500), 0.5);
  assert.equal(computeHoldProgress(6500), 1);
  assert.equal(computeHoldRemainingSeconds(0), 5);
  assert.ok(Math.abs(computeHoldRemainingSeconds(0.32) - 3.4) < 0.001);
  assert.equal(computeHoldRemainingSeconds(1), 0);

  // Escalating shake, frequency, haptics, and colour stages climb smoothly
  const idle = computeHoldIntensity(0);
  const early = computeHoldIntensity(0.2); // 1.0s
  const mid = computeHoldIntensity(0.55); // 2.75s
  const late = computeHoldIntensity(0.92); // 4.6s
  assert.equal(idle.dangerStage, 'idle');
  assert.equal(idle.shakeAmplitudePx, 0);
  assert.equal(early.dangerStage, 'amber');
  assert.equal(mid.dangerStage, 'orange');
  assert.equal(late.dangerStage, 'critical');
  assert.ok(early.shakeAmplitudePx > 0 && early.shakeAmplitudePx < mid.shakeAmplitudePx);
  assert.ok(mid.shakeAmplitudePx < late.shakeAmplitudePx);
  assert.ok(early.shakeFreqHz < mid.shakeFreqHz && mid.shakeFreqHz < late.shakeFreqHz);
  assert.ok(early.hapticIntervalMs > mid.hapticIntervalMs && mid.hapticIntervalMs > late.hapticIntervalMs);
  assert.ok(early.hapticDurationMs < mid.hapticDurationMs && mid.hapticDurationMs < late.hapticDurationMs);

  // Stat drain smoothly counts down from initial to targetFloor (0 or starter count)
  assert.equal(computeDrainedValue(4800, 0), 4800);
  const midDrain = computeDrainedValue(4800, 0.5);
  assert.ok(midDrain > 0 && midDrain < 4800);
  assert.equal(computeDrainedValue(4800, 1), 0);
  assert.equal(computeDrainedValue(6, 0, 4), 6);
  assert.equal(computeDrainedValue(6, 1, 4), 4);

  // Build populated save with Stars, Biomass, Skills, Unlocked Tower, High Scores, Field Manual, and autoWave=true
  let richSave = createDefaultSave();
  richSave = { ...richSave, autoWave: true };
  richSave = recordRunCompletion(richSave, {
    level: LEVEL_DEFS[0],
    mode: 'normal',
    victory: true,
    baseHp: 20,
    maxBaseHp: 20,
    elapsedSeconds: 95,
    waveReached: LEVEL_DEFS[0].waves.length,
    kills: 420,
    biomassEarned: 3500,
    peakSwarm: 180,
  }).nextSave;
  richSave = unlockTowerInSave(richSave, 'cryo');
  richSave = buyUpgradeInSave(richSave, 'log_cash_1');
  richSave = buyUpgradeInSave(richSave, 'log_cash_1');
  richSave = buyTurretUpgradeInSave(richSave, 'vulcan:damage');
  richSave = markEnemySeenInSave(richSave, 'shambler');
  richSave = markEnemySeenInSave(richSave, 'boss_juggernaut');

  const snap = buildResetDrainSnapshot(richSave);
  assert.equal(snap.totalStars, 3);
  assert.equal(snap.availableStars, 1);
  assert.ok(snap.availableBiomass > 0);
  assert.equal(snap.unlockedExtraTowers, 1);
  assert.equal(snap.totalSkillRanks, 3); // 2 global Skill ranks + 1 per-turret rank
  assert.equal(snap.seenEnemiesCount, 2);
  assert.equal(snap.levelStarCounts.lvl_1, 3);
  assert.equal(snap.bestBiomassByKey['lvl_1:normal'], 3500);

  // Clean wipe clears all progress while preserving autoWave preference!
  const wiped = resetProgressPreservingSettings(richSave);
  assert.equal(getAvailableStars(wiped), 0);
  assert.equal(getAvailableBiomass(wiped), 0);
  assert.equal(wiped.unlockedTowers.length, 4);
  assert.deepEqual(wiped.upgradeRanks, {});
  assert.deepEqual(wiped.turretUpgradeRanks, {});
  assert.deepEqual(wiped.levelStars, {});
  assert.deepEqual(wiped.highScores, {});
  assert.deepEqual(wiped.seenEnemies, []);
  assert.equal(wiped.autoWave, true);

  // And keeps autoWave false if it was false
  const wipedOff = resetProgressPreservingSettings({ ...richSave, autoWave: false });
  assert.equal(wipedOff.autoWave, false);
});

test('Non-destructive Admin Mode unlocks all levels/modes & infinite Armory/Skills while keeping real SaveData 100% untouched', () => {
  assert.notEqual(ADMIN_MODE_STORAGE_KEY, 'swarmfront_td_save_v1');

  // Fresh save with 0 Stars, 0 Biomass, only Level 1 Normal unlocked
  const realSave = createDefaultSave();
  const realSnapshotJson = JSON.stringify(realSave);

  assert.equal(isEffectiveLevelUnlocked(realSave, 2, false), false);
  assert.equal(isEffectiveHardcoreUnlocked(realSave, 'lvl_1', false), false);
  assert.equal(isEffectiveEndlessUnlocked(realSave, 'lvl_1', false), false);
  assert.equal(canEffectiveUnlockTower(realSave, 'cryo', false), false);
  assert.equal(canEffectivePurchaseUpgrade(realSave, 'log_cash_1', false), false);
  assert.equal(canEffectivePurchaseTurretUpgrade(realSave, 'vulcan:damage', false), false);

  // Admin Mode ON -> all levels & Normal/Hardcore/Endless immediately unlocked
  for (const lvl of LEVEL_DEFS) {
    assert.equal(isEffectiveLevelUnlocked(realSave, lvl.index, true), true);
    assert.equal(isEffectiveHardcoreUnlocked(realSave, lvl.id, true), true);
    assert.equal(isEffectiveEndlessUnlocked(realSave, lvl.id, true), true);
  }

  // Admin Mode ON -> immediately unlocks ALL turrets & ALL Field Manual entries without touching realSave
  let sandbox = createEmptyAdminSandbox();
  const effectiveImmediate = getEffectiveSave(realSave, true, sandbox);
  for (const tower of TOWER_DEFS) {
    assert.equal(
      effectiveImmediate.unlockedTowers.includes(tower.id),
      true,
      `Admin Mode must unlock tower ${tower.id}`
    );
  }
  for (const enemy of ENEMY_DEFS) {
    assert.equal(
      effectiveImmediate.seenEnemies.includes(enemy.id),
      true,
      `Admin Mode must unlock Field Manual entry ${enemy.id}`
    );
  }
  // Real save underneath remains strictly unchanged
  assert.equal(realSave.unlockedTowers.includes('railgun'), false);
  assert.equal(realSave.seenEnemies.length, 0);

  // Purchase multiple Global Skills and per-turret upgrades freely in Admin sandbox
  sandbox = unlockTowerInAdminSandbox(realSave, sandbox, 'cryo');
  sandbox = buyUpgradeInAdminSandbox(realSave, sandbox, 'log_cash_1');
  sandbox = buyUpgradeInAdminSandbox(realSave, sandbox, 'log_cash_1');
  sandbox = buyUpgradeInAdminSandbox(realSave, sandbox, 'log_biomass_1');
  sandbox = buyTurretUpgradeInAdminSandbox(realSave, sandbox, 'railgun:damage');
  sandbox = buyTurretUpgradeInAdminSandbox(realSave, sandbox, 'railgun:special');

  const effectiveOn = getEffectiveSave(realSave, true, sandbox);
  assert.equal(effectiveOn.unlockedTowers.length, TOWER_DEFS.length);
  assert.equal(effectiveOn.seenEnemies.length, ENEMY_DEFS.length);
  assert.equal(getUpgradeRank(effectiveOn, 'log_cash_1'), 2);
  assert.equal(getUpgradeRank(effectiveOn, 'log_biomass_1'), 1);
  assert.equal(getTurretUpgradeRank(effectiveOn, 'railgun:damage'), 1);
  assert.equal(getTurretUpgradeRank(effectiveOn, 'railgun:special'), 1);

  // Respec in Admin sandbox clears both global Skills and per-turret sandbox ranks without touching realSave
  sandbox = respecAdminSandbox(sandbox);
  const effectiveAfterRespec = getEffectiveSave(realSave, true, sandbox);
  assert.equal(getUpgradeRank(effectiveAfterRespec, 'log_cash_1'), 0);
  assert.equal(getTurretUpgradeRank(effectiveAfterRespec, 'railgun:damage'), 0);

  // Toggling Admin Mode OFF restores realSave verbatim (unlocked towers, seenEnemies, Stars, Biomass) with zero mutation!
  const effectiveOff = getEffectiveSave(realSave, false, sandbox);
  assert.equal(effectiveOff, realSave);
  assert.equal(effectiveOff.unlockedTowers.includes('railgun'), false);
  assert.equal(effectiveOff.seenEnemies.length, 0);
  assert.equal(JSON.stringify(realSave), realSnapshotJson);
});

test('Independent 4-Track Tower Upgrades (Tracks A/B/C 5-tier + Track D 3-tier Unique Perk) & 70% Sell Refund', () => {
  const combatTowers = TOWER_DEFS.filter((t) => t.placementType !== 'barricade');
  assert.equal(combatTowers.length, 16);
  const baseMods = computePlayerModifiers(createDefaultSave());

  for (const def of combatTowers) {
    assert.ok(def.tracks, `${def.id} must define 4 independent upgrade tracks`);
    assert.equal(def.tracks.damage.values.length, MAX_STAT_TRACK_RANK);
    assert.equal(def.tracks.fireRate.values.length, MAX_STAT_TRACK_RANK);
    assert.equal(def.tracks.coreStat.values.length, MAX_STAT_TRACK_RANK);
    assert.equal(def.tracks.uniquePerk.tiers.length, MAX_PERK_TRACK_RANK);

    // Steep exponential costs increase monotonically along each track
    for (const track of [def.tracks.damage, def.tracks.fireRate, def.tracks.coreStat]) {
      assert.equal(track.upgradeCosts.length, MAX_STAT_TRACK_RANK - 1);
      for (let i = 1; i < track.upgradeCosts.length; i++) {
        assert.ok(
          track.upgradeCosts[i] > track.upgradeCosts[i - 1],
          `${def.id}.${track.id} cost must grow steeply`
        );
      }
    }
    for (let i = 1; i < def.tracks.uniquePerk.tiers.length; i++) {
      assert.ok(
        def.tracks.uniquePerk.tiers[i].cost > def.tracks.uniquePerk.tiers[i - 1].cost,
        `${def.id}.uniquePerk cost must grow steeply`
      );
    }
  }

  // Safe defaulting via normalizeTrackRanks
  const defRanks = normalizeTrackRanks(undefined);
  assert.deepEqual(defRanks, {
    damage: 1,
    fireRate: 1,
    coreStat: 1,
    uniquePerk: 0,
    perkPath: null,
  });
  assert.deepEqual(
    normalizeTrackRanks({ damage: 99, fireRate: -4, coreStat: 3, uniquePerk: 8 }),
    { damage: 5, fireRate: 1, coreStat: 3, uniquePerk: 5, perkPath: 'A' }
  );

  // Independent progression: upgrading Damage + Core Stat + Unique Perk leaves Fire Rate at Lv 1/5
  const railgun = TOWER_BY_ID.railgun;
  const baseRanks = createDefaultTrackRanks();
  assert.equal(countPurchasedTrackUpgrades(railgun, baseRanks), 0);
  assert.equal(getMaxTrackUpgrades(railgun), 17); // 4 + 4 + 4 + 5

  const customRanks = { damage: 3, fireRate: 1, coreStat: 5, uniquePerk: 2, perkPath: 'A' as const };
  assert.equal(countPurchasedTrackUpgrades(railgun, customRanks), 8);
  assert.equal(getNextTrackUpgradeCost(railgun, customRanks, 'coreStat'), null);
  assert.ok(getNextTrackUpgradeCost(railgun, customRanks, 'fireRate')! > 0);
  assert.ok(getCheapestAvailableTrackCost(railgun, customRanks)! > 0);

  // Railgun Track C: Pierce 2 -> 6 & Shred duration scales 4.5s -> 8.8s; Path A adds column pierce, Path B boosts Boss/Heavy bonus
  const rgBaseStats = resolveTowerCombatStats(railgun, baseRanks, baseMods);
  const rgCoreOnlyStats = resolveTowerCombatStats(
    railgun,
    { damage: 3, fireRate: 1, coreStat: 5, uniquePerk: 0, perkPath: null },
    baseMods
  );
  const rgPathAStats = resolveTowerCombatStats(railgun, customRanks, baseMods);
  const rgPathBStats = resolveTowerCombatStats(
    railgun,
    { damage: 3, fireRate: 1, coreStat: 5, uniquePerk: 2, perkPath: 'B' },
    baseMods
  );
  assert.equal(rgBaseStats.pierceCount, 2);
  assert.equal(rgCoreOnlyStats.pierceCount, 6);
  assert.ok(rgPathAStats.pierceCount > rgCoreOnlyStats.pierceCount);
  assert.ok(rgPathAStats.shredDuration >= 8.5);
  assert.ok(rgPathBStats.bossHeavyBonusMult > 1);
  assert.ok(formatTrackStatValue(railgun, 'coreStat', 5).includes('6'));

  // Mortar Track C tightens scatter & expands splash; Path A locks pinpoint 0-scatter while Path B unlocks multi-shell cluster barrage
  const mortar = TOWER_BY_ID.mortar;
  const mortarBase = resolveTowerCombatStats(mortar, baseRanks, baseMods);
  const mortarPathA = resolveTowerCombatStats(
    mortar,
    {
      damage: 2,
      fireRate: 1,
      coreStat: 5,
      uniquePerk: 3,
      perkPath: 'A',
    },
    baseMods
  );
  const mortarPathB = resolveTowerCombatStats(
    mortar,
    {
      damage: 2,
      fireRate: 1,
      coreStat: 5,
      uniquePerk: 3,
      perkPath: 'B',
    },
    baseMods
  );
  assert.equal(mortarPathA.scatterRadius, 0);
  assert.ok(mortarPathA.splashRadius > mortarBase.splashRadius);
  assert.equal(mortarBase.mortarSalvoCount, 1);
  assert.equal(mortarPathA.mortarSalvoCount, 1);
  assert.ok(mortarPathB.mortarSalvoCount >= 4);

  // 70% sell refund reflects base cost + all invested independent tracks
  const dmgCost = getNextTrackUpgradeCost(mortar, baseRanks, 'damage')!;
  const perkCost = getNextTrackUpgradeCost(mortar, baseRanks, 'uniquePerk')!;
  const totalInvested = mortar.buildCost + dmgCost + perkCost;
  assert.equal(SELL_REFUND_RATE, 0.7);
  assert.equal(computeSellRefund(totalInvested), Math.round(totalInvested * 0.7));
});

test('Mortar 2-Stage Aiming, 72u Minimum Range Dead-Zone, Accuracy Scatter, Railgun Locked Cone & Radial Wheel Clamping', () => {
  const mortar = TOWER_BY_ID.mortar;
  assert.equal(mortar.minRange, MORTAR_DEFAULT_MIN_RANGE);
  assert.equal(MORTAR_DEFAULT_MIN_RANGE, 72);

  // Neutral initial Mortar target starts cleanly outside minRange without snapping to any road
  const initialTarget = computeInitialMortarTargetPoint(100, 310, 72);
  const initDist = Math.hypot(initialTarget.x - 100, initialTarget.y - 310);
  assert.ok(initDist >= 100, `Initial Mortar target should start outside minRange, got ${initDist}`);
  assert.equal(validateMortarTargetPoint(100, 310, initialTarget.x, initialTarget.y, 72).valid, true);

  // Target strictly inside 72u dead-zone is rejected with exact user-facing warning
  const tooClose = validateMortarTargetPoint(200, 300, 240, 310, 72);
  assert.equal(tooClose.valid, false);
  assert.equal(tooClose.reason, MORTAR_TOO_CLOSE_REASON);
  assert.equal(tooClose.reason, 'Too close (minimum range)');

  // Target at/beyond 72u is valid
  const exactEdge = validateMortarTargetPoint(200, 300, 272.5, 300, 72);
  assert.equal(exactEdge.valid, true);

  // Clamping keeps Mortar blast zone inside world bounds
  const clamped = clampMortarTargetPoint(-120, 9999);
  assert.ok(clamped.x >= 20 && clamped.y <= 620);

  // Accuracy scatter stays strictly within scatter radius disk
  for (let i = 0; i < 60; i++) {
    const impact = sampleMortarImpactPoint(420, 260, 48, (i * 0.017) % 1, (i * 0.031) % 1);
    const d = Math.hypot(impact.x - 420, impact.y - 260);
    assert.ok(d <= 48.001, `Scatter impact exceeded radius: ${d}`);
  }

  // Railgun locked cone acquisition (strictly first 80% core) & stepped 5%-increment tail damage falloff
  const aimAngle = computeDefaultRailgunAimAngle(100, 310, LEVEL_DEFS[0]);
  assert.equal(Number.isFinite(aimAngle), true);
  assert.equal(RAILGUN_CORE_RATIO, 0.8);
  assert.equal(getRailgunAcquisitionRange(300), 240);
  assert.equal(isPointInRailgunCone(100, 300, 0, 0.54, 300, 250, 305), true);
  assert.equal(isPointInRailgunCone(100, 300, 0, 0.54, 300, 100, 460), false); // 90 deg outside cone
  assert.equal(isPointInRailgunCone(100, 300, 0, 0.54, 300, 500, 300), false); // beyond range

  // Acquisition core accepts targets inside 0..80% (e.g. 240u of 300u) and rejects tail targets (85% = 255u)
  assert.equal(isPointInRailgunAcquisitionCore(100, 300, 0, 0.54, 300, 335, 300), true); // 235u <= 240u
  assert.equal(isPointInRailgunAcquisitionCore(100, 300, 0, 0.54, 300, 340, 300), true); // exact 80%
  assert.equal(isPointInRailgunAcquisitionCore(100, 300, 0, 0.54, 300, 355, 300), false); // 85% tail rejected for acquisition

  // Stepped pierce damage falloff across exact 5% tail buckets
  assert.equal(getRailgunDamageFalloffMultiplier(0, 300), 1.0);
  assert.equal(getRailgunDamageFalloffMultiplier(150, 300), 1.0); // 50%
  assert.equal(getRailgunDamageFalloffMultiplier(240, 300), 1.0); // 80%
  assert.equal(getRailgunDamageFalloffMultiplier(246, 300), 0.85); // 82% (80-85%)
  assert.equal(getRailgunDamageFalloffMultiplier(255, 300), 0.85); // 85%
  assert.equal(getRailgunDamageFalloffMultiplier(264, 300), 0.7); // 88% (85-90%)
  assert.equal(getRailgunDamageFalloffMultiplier(270, 300), 0.7); // 90%
  assert.equal(getRailgunDamageFalloffMultiplier(279, 300), 0.55); // 93% (90-95%)
  assert.equal(getRailgunDamageFalloffMultiplier(285, 300), 0.55); // 95%
  assert.equal(getRailgunDamageFalloffMultiplier(294, 300), 0.4); // 98% (95-100%)
  assert.equal(getRailgunDamageFalloffMultiplier(300, 300), 0.4); // 100%
  assert.equal(getRailgunDamageFalloffMultiplier(305, 300), 0); // > 100%

  // Radial wheel stays clamped inside mobile portrait viewport bounds
  const clampedWheel = computeRadialWheelCenter(12, 18, 390, 620);
  assert.ok(clampedWheel.x >= 96 && clampedWheel.y >= 80);
});

test('Next Wave Preview builds scaled rosters for Normal, Hardcore, Endless, Boss waves, and returns null on Final Wave', () => {
  const lvl1 = LEVEL_DEFS[0];

  // Prep phase (currentWave = 0) previews Wave 1
  const w1Preview = buildNextWavePreview(lvl1, 0, 'normal');
  assert.ok(w1Preview !== null);
  assert.equal(w1Preview.waveNumber, 1);
  assert.equal(w1Preview.isEndless, false);
  assert.equal(w1Preview.hasBoss, false);
  assert.ok(w1Preview.totalHostiles > 0);
  assert.ok(w1Preview.enemies.length >= 1);

  // Hardcore scales hostiles higher than Normal for the same wave
  const w1Hardcore = buildNextWavePreview(lvl1, 0, 'hardcore');
  assert.ok(w1Hardcore !== null && w1Hardcore.totalHostiles > w1Preview.totalHostiles);

  // Penultimate wave previews the Final Boss wave with hasBoss === true
  const bossPreview = buildNextWavePreview(lvl1, lvl1.waves.length - 1, 'normal');
  assert.ok(bossPreview !== null);
  assert.equal(bossPreview.hasBoss, true);
  assert.ok(bossPreview.enemies.some((e) => e.isBoss));

  // On Final Wave (currentWave === totalWaves), Normal/Hardcore return null -> FINAL WAVE badge
  assert.equal(buildNextWavePreview(lvl1, lvl1.waves.length, 'normal'), null);
  assert.equal(buildNextWavePreview(lvl1, lvl1.waves.length, 'hardcore'), null);

  // Endless Mode continues generating preview waves indefinitely
  const endlessPreview = buildNextWavePreview(lvl1, lvl1.waves.length, 'endless');
  assert.ok(endlessPreview !== null);
  assert.equal(endlessPreview.isEndless, true);
  assert.equal(endlessPreview.waveNumber, lvl1.waves.length + 1);
  assert.ok(getEnemyShortTraitHint(ENEMY_BY_ID.boss_ironclad_ram).length > 0);
});

test('TacticalAudio stays disabled on Main Menu, supports all 6 weapon & UI cues, and respects mute toggle safely', () => {
  assert.notEqual(AUDIO_MUTE_STORAGE_KEY, 'swarmfront_td_save_v1');
  assert.ok(MAX_CONCURRENT_VOICES >= 6 && MAX_CONCURRENT_VOICES <= 16);

  const audio = new TacticalAudio(false);
  assert.equal(audio.isEnabled(), false);
  assert.equal(audio.isMuted(), false);
  assert.equal(audio.hasContext(), false);
  assert.equal(audio.getActiveVoiceCount(), 0);

  // Calling combat/UI SFX while disabled must be a silent no-op and never touch AudioContext
  audio.unlockFromGesture();
  for (const arch of ['kinetic', 'flamethrower', 'cryo', 'railgun', 'mortar', 'gunboat']) {
    audio.playShot(arch);
  }
  audio.playExplosion();
  audio.playEnemyKill();
  audio.playBossKill();
  audio.playBuild();
  audio.playUpgrade();
  audio.playSell();
  audio.playError();
  audio.playWaveStart();
  assert.equal(audio.hasContext(), false);

  // Enabling audio for an active match and toggling mute works cleanly in headless Node
  audio.setEnabled(true);
  assert.equal(audio.isEnabled(), true);
  assert.equal(audio.toggleMute(), true);
  assert.equal(audio.isMuted(), true);
  assert.equal(audio.toggleMute(), false);
  assert.equal(audio.isMuted(), false);
  audio.setEnabled(false);
  assert.equal(audio.isEnabled(), false);
});

test('Zero-GC FloatingTextPool wraps cleanly at capacity, rises smoothly, expires on timeout, and resets cleanly', () => {
  const pool = new FloatingTextPool();
  assert.equal(pool.capacity, FLOATING_TEXT_POOL_CAPACITY);
  assert.equal(pool.countActive(), 0);

  pool.spawn(500, 300, '+$120', 0, 1.0, -30);
  pool.spawn(880, 260, '+$45', 1, 0.5, -30);
  assert.equal(pool.countActive(), 2);

  // After 0.6s: second pop expires, first rises by 18px and stays active
  pool.step(0.6);
  assert.equal(pool.countActive(), 1);
  assert.ok(Math.abs(pool.y[0] - 282) < 0.01);

  // Overfilling past capacity wraps smoothly without allocating beyond fixed ring buffer
  for (let i = 0; i < FLOATING_TEXT_POOL_CAPACITY + 10; i++) {
    pool.spawn(100 + i, 200, `+$${i}`, 0, 1.0, -25);
  }
  assert.equal(pool.countActive(), FLOATING_TEXT_POOL_CAPACITY);

  pool.reset();
  assert.equal(pool.countActive(), 0);
});

test('Shared Turret Visual Evolutions stay strictly clamped inside fixed placement hitboxes across all 6 archetypes & tiers', () => {
  for (const def of TOWER_DEFS) {
    assert.equal(
      MAX_TOWER_FOOTPRINT_RADIUS[def.id],
      def.footprintRadius,
      `MAX_TOWER_FOOTPRINT_RADIUS for ${def.id} must match exact placement hitbox`
    );
    assert.equal(getMaxFootprintRadius(def.id), def.footprintRadius);

    if (def.placementType === 'barricade') continue;

    let prevBounds = 0;
    for (let perk = 0; perk <= MAX_PERK_TRACK_RANK; perk++) {
      const normalBounds = getTowerVisualBoundsRadius(def.archetype, perk, 1);
      const maxedStatBounds = getTowerVisualBoundsRadius(def.archetype, perk, MAX_STAT_TRACK_RANK);
      assert.ok(
        normalBounds <= def.footprintRadius - 0.5,
        `${def.id} perk ${perk} bounds (${normalBounds}) exceeded hitbox (${def.footprintRadius})`
      );
      assert.ok(
        maxedStatBounds <= def.footprintRadius - 0.5,
        `${def.id} perk ${perk} maxed-stat bounds (${maxedStatBounds}) exceeded hitbox (${def.footprintRadius})`
      );
      assert.ok(
        normalBounds >= prevBounds,
        `${def.id} evolution silhouette should grow inward/denser monotonically`
      );
      prevBounds = normalBounds;
    }
  }
});

test('2-Stage Upgrade Preview computes accurate stat deltas, ghost flags, and insufficient-funds previews without mutating ranks', () => {
  const baseMods = computePlayerModifiers(createDefaultSave());
  const baseRanks = createDefaultTrackRanks();

  // Immutability & clamping of getPreviewTrackRanks
  const vulcanPreviewCore = getPreviewTrackRanks(baseRanks, 'coreStat');
  assert.equal(baseRanks.coreStat, 1);
  assert.equal(vulcanPreviewCore.coreStat, 2);
  assert.equal(getPreviewTrackRanks({ ...baseRanks, damage: 5 }, 'damage').damage, 5);
  assert.equal(
    getPreviewTrackRanks({ ...baseRanks, uniquePerk: 5, perkPath: 'A' }, 'uniquePerk').uniquePerk,
    5
  );

  // Vulcan Track C expands circular range ghost ring; preview works even with insufficient funds (canAfford=false)
  const vulcan = TOWER_BY_ID.vulcan;
  const vulcanAffordable = computeTrackPreviewDelta(vulcan, baseRanks, 'coreStat', 5000, baseMods);
  assert.ok(vulcanAffordable !== null);
  assert.equal(vulcanAffordable.canAfford, true);
  assert.equal(vulcanAffordable.rangeExpanded, true);
  assert.ok(vulcanAffordable.previewStats.range > vulcanAffordable.currentStats.range);

  const vulcanTooPoor = computeTrackPreviewDelta(vulcan, baseRanks, 'coreStat', 5, baseMods);
  assert.ok(vulcanTooPoor !== null);
  assert.equal(vulcanTooPoor.canAfford, false);
  assert.equal(vulcanTooPoor.rangeExpanded, true);
  assert.equal(vulcanTooPoor.previewRanks.coreStat, 2);

  // Railgun Unique Perk 1 expands both range and firing cone for main-canvas ghost cone overlay
  const railgun = TOWER_BY_ID.railgun;
  const rgPerkPreview = computeTrackPreviewDelta(railgun, baseRanks, 'uniquePerk', 9999, baseMods);
  assert.ok(rgPerkPreview !== null);
  assert.equal(rgPerkPreview.nextRank, 1);
  assert.equal(rgPerkPreview.rangeExpanded, true);
  assert.equal(rgPerkPreview.coneExpanded, true);

  // Mortar Track C tightens scatter AND expands splash for dual ghost rings
  const mortar = TOWER_BY_ID.mortar;
  const mortarCorePreview = computeTrackPreviewDelta(mortar, baseRanks, 'coreStat', 9999, baseMods);
  assert.ok(mortarCorePreview !== null);
  assert.equal(mortarCorePreview.scatterChanged, true);
  assert.equal(mortarCorePreview.splashExpanded, true);
  assert.ok(mortarCorePreview.previewStats.scatterRadius < mortarCorePreview.currentStats.scatterRadius);
  assert.ok(mortarCorePreview.previewStats.splashRadius > mortarCorePreview.currentStats.splashRadius);

  // Maxed track returns null cleanly
  const maxedDelta = computeTrackPreviewDelta(
    vulcan,
    { damage: 5, fireRate: 1, coreStat: 1, uniquePerk: 0 },
    'damage',
    9999,
    baseMods
  );
  assert.equal(maxedDelta, null);
});

test('Combined Arms Synergies (v0.9.0-alpha): Thermal Detonation, Cryo Shatter, and Railgun +20% Armor Shred amp', () => {
  assert.equal(COMBINED_ARMS_SYNERGIES.length, 20);
  assert.equal(ARMOR_SHRED_DAMAGE_AMP, 0.2);
  assert.equal(ARMOR_SHRED_MIN_DURATION, 4.5);
  assert.equal(CRYO_SHATTER_MAX_TARGETS, 4);
  assert.equal(THERMAL_BLAST_MAX_PER_IMPACT, 6);

  // 1. Thermal Detonation requires active burn + Mortar/Railgun + primary depth 0
  assert.equal(
    canTriggerThermalDetonation({ burnTimer: 2.5, sourceArchetype: 'mortar', synergyDepth: 0 }),
    true
  );
  assert.equal(
    canTriggerThermalDetonation({ burnTimer: 0.4, sourceArchetype: 'railgun', synergyDepth: 0 }),
    true
  );
  assert.equal(
    canTriggerThermalDetonation({ burnTimer: 0, sourceArchetype: 'mortar', synergyDepth: 0 }),
    false
  );
  assert.equal(
    canTriggerThermalDetonation({ burnTimer: 2.5, sourceArchetype: 'kinetic', synergyDepth: 0 }),
    false
  );
  assert.equal(
    canTriggerThermalDetonation({ burnTimer: 2.5, sourceArchetype: 'mortar', synergyDepth: 1 }),
    false
  );

  const baseDetDmg = computeThermalDetonationDamage(100, 1, 0);
  const upgradedDetDmg = computeThermalDetonationDamage(100, 6, 8);
  assert.ok(baseDetDmg > 35 && upgradedDetDmg > baseDetDmg);
  assert.equal(
    countTowerUpgradeTierSum({ damage: 3, fireRate: 2, coreStat: 4, uniquePerk: 1 }),
    7
  );

  // 2. Cryo Shatter requires Chill/Freeze + Kinetic (Vulcan / Gunboat) killing blow + primary depth 0
  assert.equal(
    canTriggerCryoShatter({ slowTimer: 1.8, sourceArchetype: 'kinetic', synergyDepth: 0 }),
    true
  );
  assert.equal(
    canTriggerCryoShatter({ slowTimer: 0.5, sourceArchetype: 'gunboat', synergyDepth: 0 }),
    true
  );
  assert.equal(
    canTriggerCryoShatter({ slowTimer: 0, sourceArchetype: 'kinetic', synergyDepth: 0 }),
    false
  );
  assert.equal(
    canTriggerCryoShatter({ slowTimer: 1.8, sourceArchetype: 'flamethrower', synergyDepth: 0 }),
    false
  );
  assert.equal(
    canTriggerCryoShatter({ slowTimer: 1.8, sourceArchetype: 'kinetic', synergyDepth: 1 }),
    false
  );
  assert.ok(computeCryoShatterDamage(40, 200, 2) > computeCryoShatterDamage(40, 60, 0));

  // 3. Railgun Armor Shred adds +20% damage amplification from ALL sources
  const unshredded = resolveEnemyDamage({
    rawDamage: 100,
    armor: 0.2,
    flatArmor: 0,
    armorPierce: 0,
    shredAmount: 0,
    shredActive: false,
    frontalReduction: 0,
    burnResistance: 0,
    isFireDamage: false,
    isAoE: false,
    enemyAngle: 0,
    bioShieldHp: 0,
  });
  const shreddedAmp = resolveEnemyDamage({
    rawDamage: 100,
    armor: 0.2,
    flatArmor: 0,
    armorPierce: 0,
    shredAmount: 0,
    shredActive: true,
    frontalReduction: 0,
    burnResistance: 0,
    isFireDamage: false,
    isAoE: false,
    enemyAngle: 0,
    bioShieldHp: 0,
  });
  assert.ok(
    Math.abs(shreddedAmp.hpDamage / unshredded.hpDamage - (1 + ARMOR_SHRED_DAMAGE_AMP)) < 0.001,
    `Expected exact +20% Shred damage amp, got ratio ${shreddedAmp.hpDamage / unshredded.hpDamage}`
  );

  // Elite/Boss check used to throttle SHRED callouts cleanly
  assert.equal(isEliteOrBossEnemy(ENEMY_BY_ID.shambler.code, 0), false);
  assert.equal(isEliteOrBossEnemy(ENEMY_BY_ID.armored_brute.code, 0), true);
  assert.equal(isEliteOrBossEnemy(ENEMY_BY_ID.boss_ironclad_ram.code, 1), true);
});

test('Settings, 12 Themes, Audio Master Volume, and Hold-to-Reset Settings Preservation (v0.9.2-alpha / v0.10.0-alpha)', () => {
  // All 12 themes exist (2 default + 10 sector unlocks) with 4 preview swatches and complete Canvas palettes
  assert.equal(THEME_LIST.length, 12);
  assert.equal(DEFAULT_THEME_ID, 'tactical-dark');
  for (const id of ['tactical-dark', 'daylight', 'amber-crt', 'arctic-slate', 'night-ops'] as const) {
    assert.equal(isThemeId(id), true);
    const palette = getThemePalette(id);
    assert.equal(palette.id, id);
    assert.equal(palette.swatches.length, 4);
    assert.ok(palette.canvas.background.startsWith('#'));
    assert.ok(palette.canvas.roadInner.startsWith('#'));
    assert.equal(THEME_PALETTES[id].id, id);
  }
  assert.equal(isThemeId('neon-invalid'), false);
  assert.equal(getThemePalette('neon-invalid').id, DEFAULT_THEME_ID);

  // Settings sanitization clamps bad inputs cleanly
  assert.equal(isValidFpsCap(30), true);
  assert.equal(isValidFpsCap(60), true);
  assert.equal(isValidFpsCap(120), true);
  assert.equal(isValidFpsCap(45), false);

  const sanitized = sanitizeGameSettings({
    muted: true,
    masterVolume: 1.8,
    screenShake: false,
    floatingLabels: false,
    theme: 'daylight',
    fpsCap: 30,
  });
  assert.equal(sanitized.muted, true);
  assert.equal(sanitized.masterVolume, 1);
  assert.equal(sanitized.screenShake, false);
  assert.equal(sanitized.floatingLabels, false);
  assert.equal(sanitized.theme, 'daylight');
  assert.equal(sanitized.fpsCap, 30);

  const fallback = sanitizeGameSettings({
    masterVolume: Number.NaN,
    theme: 'bad' as unknown as 'daylight',
    fpsCap: 999 as unknown as 60,
  });
  assert.equal(fallback.masterVolume, DEFAULT_GAME_SETTINGS.masterVolume);
  assert.equal(fallback.theme, DEFAULT_GAME_SETTINGS.theme);
  assert.equal(fallback.fpsCap, DEFAULT_GAME_SETTINGS.fpsCap);

  // Audio masterVolume clamps cleanly in [0, 1] and synergy cues stay silent when disabled
  const audio = new TacticalAudio(false);
  audio.setMasterVolume(0.45);
  assert.ok(Math.abs(audio.getMasterVolume() - 0.45) < 0.001);
  audio.setMasterVolume(2.5);
  assert.equal(audio.getMasterVolume(), 1);
  audio.setMasterVolume(-0.5);
  assert.equal(audio.getMasterVolume(), 0);
  audio.playThermalDetonation();
  audio.playCryoShatter();
  audio.playArmorShred();
  assert.equal(audio.hasContext(), false);

  // Hold-to-Reset preserves player Settings (with default-unlocked themes) & autoWave while wiping progression
  let populated = createDefaultSave();
  populated = {
    ...populated,
    autoWave: true,
    settings: {
      muted: true,
      masterVolume: 0.35,
      gameplayVolume: 0.35,
      uiVolume: 0.65,
      musicVolume: 0.5,
      screenShake: false,
      floatingLabels: true,
      hapticsEnabled: false,
      theme: 'daylight',
      fpsCap: 30,
      debugHitboxes: false,
    },
  };
  populated = bankBiomassInSave(populated, 2500);
  const wiped = resetProgressPreservingSettings(populated);
  assert.equal(wiped.biomassBank, 0);
  assert.equal(wiped.autoWave, true);
  assert.deepEqual(wiped.settings, populated.settings);
});

test('3-Stage FPS Battery Saver (30 / 60 / 120 FPS) caps render cadence with exact simulation speed parity at 1x and 5x', () => {
  assert.deepEqual([...FPS_CAP_OPTIONS], [30, 60, 120]);

  // Frame gate intervals match exact caps (with small vsync tolerance)
  assert.ok(getFrameCapThresholdMs(30) > 31 && getFrameCapThresholdMs(30) < 33.4);
  assert.ok(getFrameCapThresholdMs(60) > 15 && getFrameCapThresholdMs(60) < 16.7);
  assert.ok(getFrameCapThresholdMs(120) > 7 && getFrameCapThresholdMs(120) < 8.4);

  assert.equal(shouldRenderFrame(10, 30), false);
  assert.equal(shouldRenderFrame(33.4, 30), true);
  assert.equal(shouldRenderFrame(16.7, 60), true);
  assert.equal(shouldRenderFrame(8.4, 120), true);

  // Simulate 2.0 real seconds on a 120Hz display under 30, 60, and 120 FPS caps at 1x and 5x speed:
  // total accumulated simulation time must be virtually identical across all 3 FPS caps!
  for (const speed of [1, 5] as const) {
    const totals: number[] = [];
    for (const cap of [30, 60, 120] as const) {
      let lastRenderMs = 0;
      let totalSimTime = 0;
      let renderedFrames = 0;
      const tickMs = 1000 / 120; // 120Hz rAF
      for (let t = tickMs; t <= 2000.001; t += tickMs) {
        const elapsedMs = t - lastRenderMs;
        if (!shouldRenderFrame(elapsedMs, cap)) continue;
        lastRenderMs = t;
        renderedFrames++;
        const plan = computeSimulationSubsteps(elapsedMs / 1000, speed, false);
        assert.ok(plan.stepDt <= MAX_PHYSICS_STEP_DT + 1e-6);
        totalSimTime += plan.totalSimDt;
      }
      totals.push(totalSimTime);
      if (cap === 30) {
        assert.ok(renderedFrames >= 55 && renderedFrames <= 65, `30 FPS cap rendered ${renderedFrames} frames in 2s`);
      } else if (cap === 60) {
        assert.ok(renderedFrames >= 115 && renderedFrames <= 125, `60 FPS cap rendered ${renderedFrames} frames in 2s`);
      } else {
        assert.ok(renderedFrames >= 230 && renderedFrames <= 245, `120 FPS cap rendered ${renderedFrames} frames in 2s`);
      }
    }

    const expected = 2.0 * speed * BASE_SIM_TIME_SCALE;
    for (const simTotal of totals) {
      assert.ok(
        Math.abs(simTotal - expected) < 0.08 * speed,
        `FPS cap altered simulation parity at ${speed}x: got ${simTotal}, expected ${expected}`
      );
    }
  }
});

test('Dynamic Horde Pathing (v0.9.3-alpha): zero-GC heat field decay, bounded costs, anti-oscillation guard, kill-zone rerouting, and multi-lane fork splitting', () => {
  assert.equal(MAX_TRAIL_COST_DISCOUNT, 0.1);
  assert.equal(MAX_DANGER_COST_PENALTY, 0.44);
  assert.ok(ROUTE_HEAT_REFRESH_INTERVAL >= 0.3 && ROUTE_HEAT_REFRESH_INTERVAL <= 0.6);

  // 1. Kill kind escalation: normal < mortar < thermal_detonation < boss
  assert.ok(DANGER_HEAT_KILL_BUMP.normal < DANGER_HEAT_KILL_BUMP.mortar);
  assert.ok(DANGER_HEAT_KILL_BUMP.mortar < DANGER_HEAT_KILL_BUMP.thermal_detonation);
  assert.ok(DANGER_HEAT_KILL_BUMP.thermal_detonation < DANGER_HEAT_KILL_BUMP.boss);

  // 2. Bounded effective edge cost strictly within [-10%, +44%]
  assert.equal(computeEffectiveEdgeCost(100, 0, 0), 100);
  assert.ok(Math.abs(computeEffectiveEdgeCost(100, 1, 0) - 90) < 1e-6);
  assert.ok(Math.abs(computeEffectiveEdgeCost(100, 0, 1) - 144) < 1e-6);
  assert.ok(Math.abs(computeEffectiveEdgeCost(100, 5, -3) - 90) < 1e-6); // clamps cleanly

  // 3. Flat Float32Array heat field & 8-12s dangerHeat decay window
  const lvl1Graph = compileLevelGraph(LEVEL_DEFS[0]);
  const heat = createHordeHeatField(lvl1Graph);
  assert.equal(heat.trailHeat instanceof Float32Array, true);
  assert.equal(heat.dangerHeat instanceof Float32Array, true);
  assert.equal(heat.trailHeat.length, lvl1Graph.edges.length);
  assert.equal(heat.dangerHeat.length, lvl1Graph.edges.length);

  boostTrailHeat(heat, 0, 0.5);
  assert.ok(Math.abs(heat.trailHeat[0] - 0.5) < 1e-5);
  boostTrailHeat(heat, 0, 2.0);
  assert.equal(heat.trailHeat[0], 1);

  boostDangerHeat(heat, 1, 'normal');
  const afterNormal = heat.dangerHeat[1];
  boostDangerHeat(heat, 1, 'thermal_detonation');
  assert.ok(heat.dangerHeat[1] > afterNormal + DANGER_HEAT_KILL_BUMP.mortar);

  // Saturate dangerHeat = 1.0 and decay in 0.1s steps -> still present at 6s, <0.12 by 9s, 0 by 12s
  heat.dangerHeat[2] = 1.0;
  for (let i = 0; i < 60; i++) decayHordeHeatField(heat, 0.1); // 6s
  assert.ok(heat.dangerHeat[2] > 0.12 && heat.dangerHeat[2] < 0.5, `6s dangerHeat=${heat.dangerHeat[2]}`);
  for (let i = 0; i < 30; i++) decayHordeHeatField(heat, 0.1); // 9s
  assert.ok(heat.dangerHeat[2] < 0.12, `9s dangerHeat=${heat.dangerHeat[2]}`);
  for (let i = 0; i < 30; i++) decayHordeHeatField(heat, 0.1); // 12s
  assert.equal(heat.dangerHeat[2], 0);

  resetHordeHeatField(heat);
  assert.equal(heat.trailHeat[0], 0);
  assert.equal(heat.dangerHeat[1], 0);

  // 4. Strict Anti-Oscillation Guard across all 3 levels even under extreme alternating heat
  for (const level of LEVEL_DEFS) {
    const graph = compileLevelGraph(level);
    const field = createHordeHeatField(graph);
    for (let e = 0; e < graph.edges.length; e++) {
      field.dangerHeat[e] = e % 2 === 0 ? 1.0 : 0.0;
      field.trailHeat[e] = e % 2 === 1 ? 1.0 : 0.0;
    }
    const route = computeRouteTable(graph, new Set(), field);
    assert.equal(route.allSpawnsConnected, true);

    // Every outgoing option from every node MUST strictly reduce unweighted distToBase (DAG guarantee)
    for (let nodeIdx = 0; nodeIdx < graph.nodes.length; nodeIdx++) {
      const dNode = route.distToBase[nodeIdx];
      for (const opt of route.optionsByNode[nodeIdx]) {
        assert.ok(
          route.distToBase[opt.targetNodeIdx] < dNode - 0.5,
          `${level.id} node ${graph.nodes[nodeIdx].id} -> ${graph.nodes[opt.targetNodeIdx].id} violated anti-oscillation guard`
        );
      }
    }

    // Walk from every spawn using various squadBias & seeds: must terminate at Base within nodes.length steps (zero loops)
    for (const spawnIdx of graph.spawnNodeIndices) {
      for (let squadBias = 0; squadBias < 4; squadBias++) {
        let curr = spawnIdx;
        let steps = 0;
        const visited = new Set<number>([curr]);
        while (graph.nodes[curr].kind !== 'base') {
          const next = pickNextDirectedEdge(route, curr, 1337 + steps * 31 + squadBias * 7, squadBias);
          assert.ok(next !== null, `${level.id} got stuck at ${graph.nodes[curr].id}`);
          assert.equal(
            visited.has(next.targetNodeIdx),
            false,
            `${level.id} entered a loop at ${graph.nodes[next.targetNodeIdx].id}`
          );
          curr = next.targetNodeIdx;
          visited.add(curr);
          steps++;
          assert.ok(steps <= graph.nodes.length);
        }
      }
    }
  }

  // 5. Danger-Heat Kill-Zone Rerouting on Level 1 (zero-GC in-place refresh)
  const lvl1Route = computeRouteTable(lvl1Graph, new Set(), heat);
  const forkNodeIdx = lvl1Graph.nodeIndexById['W1'];
  assert.ok(forkNodeIdx !== undefined);
  const upperEdgeIdx = lvl1Graph.edgeIndexById['e_w1_u1'];
  const upperLongIdx = lvl1Graph.edgeIndexById['e_u1_e1'];
  assert.ok(upperEdgeIdx !== undefined && upperLongIdx !== undefined);

  // Baseline cold graph: Upper corridor is shortest topological option at W1
  assert.equal(lvl1Route.optionsByNode[forkNodeIdx][0].edgeIdx, upperEdgeIdx);

  // Saturate Upper corridor with heavy kill-zone dangerHeat and refresh weights in-place
  heat.dangerHeat[upperEdgeIdx] = 1.0;
  heat.dangerHeat[upperLongIdx] = 1.0;
  refreshRouteTableWeightsInPlace(lvl1Graph, lvl1Route, heat);

  // Top-ranked weighted option at W1 must divert away from the deadly Upper corridor!
  assert.notEqual(
    lvl1Route.optionsByNode[forkNodeIdx][0].edgeIdx,
    upperEdgeIdx,
    'Heavy dangerHeat on Upper corridor should divert primary route to alternate lane'
  );
  // And squads should strongly choose non-upper edges while Upper is hot
  let divertedCount = 0;
  for (let s = 0; s < 16; s++) {
    const pick = pickNextDirectedEdge(lvl1Route, forkNodeIdx, 100 + s * 17, s % 4);
    if (pick && pick.edgeIdx !== upperEdgeIdx) divertedCount++;
  }
  assert.ok(divertedCount >= 12, `Expected >= 12/16 diverted picks, got ${divertedCount}`);

  // Once dangerHeat decays completely, Upper corridor naturally returns as shortest primary option
  for (let i = 0; i < 120; i++) decayHordeHeatField(heat, 0.1);
  refreshRouteTableWeightsInPlace(lvl1Graph, lvl1Route, heat);
  assert.equal(lvl1Route.optionsByNode[forkNodeIdx][0].edgeIdx, upperEdgeIdx);

  // 6. Multi-Lane Fork Splitting across Level 1, 2, and 3 on cold graphs
  const splitChecks: { levelIdx: number; forkNodeId: string; minDistinctLanes: number }[] = [
    { levelIdx: 0, forkNodeId: 'W1', minDistinctLanes: 2 },
    { levelIdx: 1, forkNodeId: 'W1', minDistinctLanes: 2 },
    { levelIdx: 2, forkNodeId: 'W1', minDistinctLanes: 2 },
  ];
  for (const check of splitChecks) {
    const graph = compileLevelGraph(LEVEL_DEFS[check.levelIdx]);
    const coldField = createHordeHeatField(graph);
    const route = computeRouteTable(graph, new Set(), coldField);
    const nodeIdx = graph.nodeIndexById[check.forkNodeId];
    assert.ok(nodeIdx !== undefined, `Missing fork node ${check.forkNodeId}`);
    const chosenEdges = new Set<number>();
    for (let squadBias = 0; squadBias < 4; squadBias++) {
      const pick = pickNextDirectedEdge(route, nodeIdx, 42 + squadBias * 97, squadBias);
      if (pick) chosenEdges.add(pick.edgeIdx);
    }
    assert.ok(
      chosenEdges.size >= check.minDistinctLanes,
      `Expected >= ${check.minDistinctLanes} distinct lanes from ${check.forkNodeId}, got ${chosenEdges.size}`
    );
  }
});

test('Theme Unlock Progression, Victory Theme Callouts, Admin Mode Non-Destructive Unlock & Biomass Sprite-Pack Schema (v0.9.5-alpha)', () => {
  // 1. Fresh save starts with only Tactical Dark & Daylight unlocked; Sector 1–3 themes locked
  const fresh = createDefaultSave();
  assert.deepEqual(getUnlockedThemes(fresh), [...DEFAULT_UNLOCKED_THEMES]);
  assert.equal(isThemeUnlocked(fresh, 'tactical-dark'), true);
  assert.equal(isThemeUnlocked(fresh, 'daylight'), true);
  assert.equal(isThemeUnlocked(fresh, 'amber-crt'), false);
  assert.equal(isThemeUnlocked(fresh, 'arctic-slate'), false);
  assert.equal(isThemeUnlocked(fresh, 'night-ops'), false);

  assert.equal(getSectorThemeReward('lvl_1'), 'amber-crt');
  assert.equal(getSectorThemeReward('lvl_2'), 'arctic-slate');
  assert.equal(getSectorThemeReward('lvl_3'), 'night-ops');
  assert.equal(getSectorThemeReward('lvl_99'), null);
  assert.equal(SECTOR_THEME_REWARDS.lvl_1, 'amber-crt');

  // 2. Clearing Sector 1 unlocks Amber CRT once and surfaces newlyUnlockedThemes on RunOutcome
  const clear1 = recordRunCompletion(fresh, {
    level: LEVEL_DEFS[0],
    mode: 'normal',
    victory: true,
    baseHp: 20,
    maxBaseHp: 20,
    elapsedSeconds: 92,
    waveReached: LEVEL_DEFS[0].waves.length,
    kills: 240,
    biomassEarned: 900,
    peakSwarm: 110,
  });
  assert.deepEqual(clear1.newlyUnlockedThemes, ['amber-crt']);
  assert.equal(isThemeUnlocked(clear1.nextSave, 'amber-crt'), true);
  assert.equal(isThemeUnlocked(clear1.nextSave, 'arctic-slate'), false);

  // Re-clearing Sector 1 does not duplicate Amber CRT or re-trigger banner
  const reclear1 = recordRunCompletion(clear1.nextSave, {
    level: LEVEL_DEFS[0],
    mode: 'normal',
    victory: true,
    baseHp: 18,
    maxBaseHp: 20,
    elapsedSeconds: 110,
    waveReached: LEVEL_DEFS[0].waves.length,
    kills: 240,
    biomassEarned: 850,
    peakSwarm: 105,
  });
  assert.deepEqual(reclear1.newlyUnlockedThemes, []);

  // Clearing Sector 2 unlocks Arctic Slate; Sector 3 unlocks Night Ops
  const clear2 = recordRunCompletion(clear1.nextSave, {
    level: LEVEL_DEFS[1],
    mode: 'normal',
    victory: true,
    baseHp: 15,
    maxBaseHp: 20,
    elapsedSeconds: 120,
    waveReached: LEVEL_DEFS[1].waves.length,
    kills: 350,
    biomassEarned: 1500,
    peakSwarm: 160,
  });
  assert.deepEqual(clear2.newlyUnlockedThemes, ['arctic-slate']);
  assert.equal(isThemeUnlocked(clear2.nextSave, 'arctic-slate'), true);

  const clear3 = recordRunCompletion(clear2.nextSave, {
    level: LEVEL_DEFS[2],
    mode: 'normal',
    victory: true,
    baseHp: 12,
    maxBaseHp: 20,
    elapsedSeconds: 140,
    waveReached: LEVEL_DEFS[2].waves.length,
    kills: 500,
    biomassEarned: 2400,
    peakSwarm: 220,
  });
  assert.deepEqual(clear3.newlyUnlockedThemes, ['night-ops']);
  assert.equal(getUnlockedThemes(clear3.nextSave).length, 5);

  // 3. Legacy save migration retroactively grants sector themes for already-cleared sectors
  //    and clamps an illegally equipped locked theme back to DEFAULT_THEME_ID
  const migratedCleared = migrateSaveData({
    version: SAVE_SCHEMA_VERSION,
    levelStars: {
      lvl_1: { normalClear: true, perfectHp: false, speedClear: false, hardcoreClear: false, endlessStar: false },
    },
    settings: { ...DEFAULT_GAME_SETTINGS, theme: 'amber-crt' },
  });
  assert.equal(isThemeUnlocked(migratedCleared, 'amber-crt'), true);
  assert.equal(migratedCleared.settings?.theme, 'amber-crt');

  const migratedLockedEquip = migrateSaveData({
    version: SAVE_SCHEMA_VERSION,
    levelStars: {},
    settings: { ...DEFAULT_GAME_SETTINGS, theme: 'night-ops' },
  });
  assert.equal(isThemeUnlocked(migratedLockedEquip, 'night-ops'), false);
  assert.equal(migratedLockedEquip.settings?.theme, DEFAULT_THEME_ID);

  // Hold-to-Reset clamps sector-locked equipped theme back to default while preserving audio & FPS cap
  const equippedLocked = {
    ...clear1.nextSave,
    settings: { ...DEFAULT_GAME_SETTINGS, theme: 'amber-crt' as const, fpsCap: 30 as const, muted: true },
  };
  const wipedLocked = resetProgressPreservingSettings(equippedLocked);
  assert.equal(wipedLocked.settings?.theme, DEFAULT_THEME_ID);
  assert.equal(wipedLocked.settings?.fpsCap, 30);
  assert.equal(wipedLocked.settings?.muted, true);
  assert.deepEqual(getUnlockedThemes(wipedLocked), [...DEFAULT_UNLOCKED_THEMES]);

  // 4. Admin Mode non-destructively unlocks all 12 themes without mutating realSave
  const realJsonBefore = JSON.stringify(fresh);
  for (const theme of THEME_LIST) {
    assert.equal(isEffectiveThemeUnlocked(fresh, theme.id, true), true);
  }
  const effectiveAdmin = getEffectiveSave(fresh, true, createEmptyAdminSandbox());
  assert.equal(getUnlockedThemes(effectiveAdmin).length, THEME_LIST.length);
  assert.equal(JSON.stringify(fresh), realJsonBefore);
  assert.equal(isEffectiveThemeUnlocked(fresh, 'night-ops', false), false);

  // 5. Real Cosmetic Packs (Turrets, Effects, Enemies) are shipped & well-formed
  assert.equal(TURRET_SPRITE_PACKS.length, 2);
  assert.equal(EFFECT_PACKS.length, 3);
  assert.equal(ENEMY_SPRITE_PACKS.length, 2);
  for (const pack of [...TURRET_SPRITE_PACKS, ...EFFECT_PACKS, ...ENEMY_SPRITE_PACKS]) {
    assert.equal(pack.swatches.length, 4);
    assert.ok(pack.name.trim().length > 0);
  }
});

test('Data-driven Version, Punchy Colour-Coded Changelog & Dynamic Roadmap (v0.19.0-alpha)', () => {
  assert.equal(CURRENT_VERSION, 'v0.19.0-alpha');
  assert.equal(CURRENT_SERIES_NAME, 'Black Market');
  assert.equal(CHANGELOG.length, 100);
  assert.equal(CHANGELOG[0].version, CURRENT_VERSION);
  assert.deepEqual(
    CHANGELOG.map((e) => e.version),
    [
      'v0.19.0-alpha',
      'v0.18.12-alpha',
      'v0.18.11-alpha',
      'v0.18.10-alpha',
      'v0.18.9-alpha',
      'v0.18.8-alpha',
      'v0.18.7-alpha',
      'v0.18.6-alpha',
      'v0.18.5-alpha',
      'v0.18.4-alpha',
      'v0.18.3-alpha',
      'v0.18.2-alpha',
      'v0.18.1-alpha',
      'v0.18.0-alpha',
      'v0.17.3-alpha',
      'v0.17.2-alpha',
      'v0.17.1-alpha',
      'v0.17.0-alpha',
      'v0.16.11-alpha',
      'v0.16.10-alpha',
      'v0.16.9-alpha',
      'v0.16.8-alpha',
      'v0.16.7-alpha',
      'v0.16.6-alpha',
      'v0.16.5-alpha',
      'v0.16.4-alpha',
      'v0.16.3-alpha',
      'v0.16.2-alpha',
      'v0.16.1-alpha',
      'v0.16.0-alpha',
      'v0.15.0-alpha',
      'v0.13.2-alpha',
      'v0.13.1-alpha',
      'v0.13.0-alpha',
      'v0.12.21-alpha',
      'v0.12.20-alpha',
      'v0.12.19-alpha',
      'v0.12.18-alpha',
      'v0.12.17-alpha',
      'v0.12.16-alpha',
      'v0.12.15-alpha',
      'v0.12.14-alpha',
      'v0.12.13-alpha',
      'v0.12.12-alpha',
      'v0.12.11-alpha',
      'v0.12.10-alpha',
      'v0.12.9-alpha',
      'v0.12.8-alpha',
      'v0.12.7-alpha',
      'v0.12.6-alpha',
      'v0.12.5-alpha',
      'v0.12.4-alpha',
      'v0.12.3-alpha',
      'v0.12.2-alpha',
      'v0.12.1-alpha',
      'v0.12.0-alpha',
      'v0.11.12-alpha',
      'v0.11.11-alpha',
      'v0.11.10-alpha',
      'v0.11.9-alpha',
      'v0.11.8-alpha',
      'v0.11.7-alpha',
      'v0.11.6-alpha',
      'v0.11.5-alpha',
      'v0.11.4-alpha',
      'v0.11.3-alpha',
      'v0.11.2-alpha',
      'v0.11.1-alpha',
      'v0.11.0-alpha',
      'v0.10.0-alpha',
      'v0.9.9-alpha',
      'v0.9.8-alpha',
      'v0.9.7-alpha',
      'v0.9.6-alpha',
      'v0.9.5-alpha',
      'v0.9.4-alpha',
      'v0.9.3-alpha',
      'v0.9.2-alpha',
      'v0.9.1-alpha',
      'v0.9.0-alpha',
      'v0.8.2-alpha',
      'v0.8.1-alpha',
      'v0.8.0-alpha',
      'v0.7.3-alpha',
      'v0.7.2-alpha',
      'v0.7.1-alpha',
      'v0.7.0-alpha',
      'v0.6.5-alpha',
      'v0.6.4-alpha',
      'v0.6.3-alpha',
      'v0.6.2-alpha',
      'v0.6.1-alpha',
      'v0.6.0-alpha',
      'v0.5.1-alpha',
      'v0.5.0-alpha',
      'v0.4.0-alpha',
      'v0.3.1-alpha',
      'v0.3.0-alpha',
      'v0.2.0-alpha',
      'v0.1.0-alpha',
    ]
  );

  // Guarantee zero duplicate versions and crisp single-sentence bullets
  assert.equal(new Set(CHANGELOG.map((e) => e.version)).size, CHANGELOG.length);

  const validTypes = new Set(['Major', 'Update', 'Fix']);
  for (const entry of CHANGELOG) {
    assert.equal(entry.stage, 'Alpha');
    assert.equal(validTypes.has(entry.type), true);
    assert.ok(entry.title.trim().length > 0);
    assert.ok(entry.changes.length >= 3);
    for (const note of entry.changes) {
      assert.ok(note.trim().length > 0);
      assert.ok(
        note.length <= 135,
        `Changelog bullet in ${entry.version} too long (${note.length} chars): ${note}`
      );
      const segments = parseChangelogHighlightSegments(note);
      assert.equal(
        segments.map((s) => s.text).join(''),
        note,
        `Highlight parser altered text in ${entry.version}`
      );
    }
  }

  // Keyword-only red (combat) and blue (system) highlighting never colours whole sentences
  const sample = parseChangelogHighlightSegments(
    'Reworked Pyro to refresh Burn duration while the Side Panel stops Hover jitter.'
  );
  assert.equal(
    sample.some((s) => s.tone === 'combat' && s.text === 'Pyro'),
    true
  );
  assert.equal(
    sample.some((s) => s.tone === 'combat' && s.text === 'Burn'),
    true
  );
  assert.equal(
    sample.some((s) => s.tone === 'system' && s.text === 'Side Panel'),
    true
  );
  assert.equal(
    sample.some((s) => s.tone === 'system' && s.text === 'Hover'),
    true
  );
  assert.equal(
    sample.some((s) => s.tone === 'plain'),
    true
  );
  // Whole-word guard: "range" must NOT match inside "orange"
  const orangeCheck = parseChangelogHighlightSegments('Clean orange glow');
  assert.equal(
    orangeCheck.some((s) => s.tone !== 'plain'),
    false
  );

  // Dynamic Roadmap groups derived from src/data/roadmap.ts single source of truth
  assert.equal(new Set(ROADMAP.map((m) => m.id)).size, ROADMAP.length);
  const groups = getRoadmapStatusGroups(ROADMAP);
  const groupCounts = Object.fromEntries(
    groups.map((g) => [g.status, g.items.length])
  );
  assert.ok(groupCounts.done >= 8, 'Expected >= 8 shipped era/live stops');
  assert.ok(groupCounts.next >= 1, 'Up Next must never be empty during alpha/beta');
  assert.ok(groupCounts.planned >= 6, 'Expected >= 6 planned & 1.0 launch stops');
  assert.ok(groupCounts.parked >= 4, 'Expected >= 4 future concept stops');
  assert.equal(
    ROADMAP.find((m) => m.id === 'supply-crates-relics')?.status,
    'done'
  );
  assert.equal(
    ROADMAP.find((m) => m.id === 'odst-drop-pod-deploy')?.status,
    'planned'
  );
  assert.equal(
    ROADMAP.find((m) => m.id === 'firebase-cloud-save')?.status,
    'planned'
  );
  assert.equal(
    ROADMAP.find((m) => m.id === 'play-store-closed-testing')?.status,
    'planned'
  );
});

test('v0.9.6-alpha Tactile Audio kill-chain pitch escalation (+2.5% per hit, capped at +35%, resets after pause) & menu silence', () => {
  assert.equal(KILL_CHAIN_WINDOW_MS, 450);
  assert.equal(KILL_CHAIN_PITCH_STEP, 0.025);
  assert.equal(KILL_CHAIN_MAX_MULT, 1.35);

  // Pure helper climbs linearly and caps cleanly at 1.35x
  assert.equal(computeKillChainPitchMult(0), 1);
  assert.ok(Math.abs(computeKillChainPitchMult(1) - 1.025) < 1e-9);
  assert.ok(Math.abs(computeKillChainPitchMult(4) - 1.1) < 1e-9);
  assert.equal(computeKillChainPitchMult(14), 1.35);
  assert.equal(computeKillChainPitchMult(50), 1.35);

  // Stateful TacticalAudio stays silent on Main Menu and tracks rapid chain timestamps cleanly
  const audio = new TacticalAudio(false, 0.8);
  assert.equal(audio.isEnabled(), false);
  audio.playSelect();
  audio.playUpgradePreview();
  audio.playUpgrade();
  audio.playEnemyKill(1);
  assert.equal(audio.hasContext(), false);

  // Rapid hits within 450ms escalate pitch up to 1.35x; pause > 450ms resets to 1.0x
  const t0 = 1000;
  assert.equal(audio.advanceKillChain(t0), 1);
  assert.ok(Math.abs(audio.advanceKillChain(t0 + 100) - 1.025) < 1e-9);
  assert.ok(Math.abs(audio.advanceKillChain(t0 + 220) - 1.05) < 1e-9);
  assert.equal(audio.getKillChainCount(t0 + 300), 2);
  let peak = 1;
  for (let i = 1; i <= 20; i++) {
    peak = audio.advanceKillChain(t0 + 220 + i * 50);
  }
  assert.equal(peak, 1.35);
  assert.equal(audio.getKillChainCount(t0 + 5000), 0);
  assert.equal(audio.advanceKillChain(t0 + 5000), 1);
});

test('v0.9.6-alpha Fast-fading visualDangerHeat clears in ~2.5s while persistent dangerHeat retains 8-12s pathing memory', () => {
  const level = LEVEL_DEFS[0];
  const graph = compileLevelGraph(level);
  const heat = createHordeHeatField(graph);

  // Saturate edge 0 with heavy combat kills
  for (let k = 0; k < 5; k++) {
    boostDangerHeat(heat, 0, 'boss');
  }
  assert.equal(heat.dangerHeat[0], 1.0);
  assert.equal(heat.visualDangerHeat[0], 1.0);

  // After 2.8 seconds (28 steps of 0.1s), visual heat has faded completely to 0 while pathing danger remains active (> 0.45)
  for (let i = 0; i < 28; i++) {
    decayHordeHeatField(heat, 0.1);
  }
  assert.equal(heat.visualDangerHeat[0], 0, 'visualDangerHeat must fade completely within ~2-3s');
  assert.ok(heat.dangerHeat[0] > 0.45, 'pathing dangerHeat must stay strong for 8-12s routing memory');

  // After another 10 seconds, dangerHeat has cleared as well
  for (let i = 0; i < 100; i++) {
    decayHordeHeatField(heat, 0.1);
  }
  assert.ok(heat.dangerHeat[0] < 0.1);

  // Reset clears both arrays cleanly
  boostDangerHeat(heat, 0, 'thermal_detonation');
  resetHordeHeatField(heat);
  assert.equal(heat.dangerHeat[0], 0);
  assert.equal(heat.visualDangerHeat[0], 0);
});

test('v0.9.6-alpha Lv 10 Smooth Soft-Cap diminishing returns & Per-Turret 3-Track Biomass Upgrades', () => {
  assert.equal(SOFT_CAP_LEVEL, 10);
  assert.equal(SOFT_CAP_DECAY_RATE, 0.08);

  // Linear through Lv 10, smooth diminishing marginal gain above Lv 10
  assert.equal(computeSoftCappedEffectiveLevels(0), 0);
  assert.equal(computeSoftCappedEffectiveLevels(10), 10);
  assert.equal(computeSoftCappedLevelMarginal(10), 1);
  assert.ok(Math.abs(computeSoftCappedLevelMarginal(11) - 1 / 1.08) < 1e-9);
  assert.ok(Math.abs(computeSoftCappedLevelMarginal(20) - 1 / 1.8) < 1e-9);
  assert.ok(computeSoftCappedNextIncrement(10) < 1);
  assert.ok(computeSoftCappedNextIncrement(15) < computeSoftCappedNextIncrement(10));
  assert.ok(computeSoftCappedEffectiveLevels(15) > computeSoftCappedEffectiveLevels(10));
  assert.ok(computeSoftCappedEffectiveLevels(15) < 15);

  // Per-turret tracks (3 tracks x 16 combat turrets)
  assert.equal(TURRET_UPGRADE_DEFS.length, 48);
  assert.equal(UPGRADE_NODES.length, 6);

  // Locked turrets cannot be upgraded; unlocked combat turrets scale resolveTowerCombatStats directly
  let save = bankBiomassInSave(createDefaultSave(), 50_000);
  const blockedBuy = buyTurretUpgradeInSave(save, 'railgun:damage');
  assert.equal(getTurretUpgradeRank(blockedBuy, 'railgun:damage'), 0);

  const baseVulcan = resolveTowerCombatStats(
    TOWER_BY_ID.vulcan,
    createDefaultTrackRanks(),
    computePlayerModifiers(save)
  );
  const basePyro = resolveTowerCombatStats(
    TOWER_BY_ID.pyro,
    createDefaultTrackRanks(),
    computePlayerModifiers(save)
  );

  save = buyTurretUpgradeInSave(save, 'vulcan:damage'); // +3%
  save = buyTurretUpgradeInSave(save, 'vulcan:fireRate'); // +2.5%
  save = buyTurretUpgradeInSave(save, 'vulcan:special'); // +2.5% range
  save = buyTurretUpgradeInSave(save, 'pyro:special'); // +4% burn duration
  save = buyTurretUpgradeInSave(save, 'pyro:special'); // +8% burn duration

  assert.equal(getTurretUpgradeRank(save, 'vulcan:damage'), 1);
  assert.equal(getTurretUpgradeRank(save, 'pyro:special'), 2);
  assert.ok(getNextTurretUpgradeCost(save, 'vulcan:damage')! > TURRET_UPGRADE_BY_KEY['vulcan:damage'].baseCost);
  assert.ok(getBiomassSpentOnTurretUpgrades(save) > 0);
  assert.equal(getTotalBiomassSpent(save), getBiomassSpentOnTurretUpgrades(save));

  const upgradedMods = computePlayerModifiers(save);
  const upgradedVulcan = resolveTowerCombatStats(
    TOWER_BY_ID.vulcan,
    createDefaultTrackRanks(),
    upgradedMods
  );
  const upgradedPyro = resolveTowerCombatStats(
    TOWER_BY_ID.pyro,
    createDefaultTrackRanks(),
    upgradedMods
  );

  assert.ok(upgradedVulcan.damage > baseVulcan.damage);
  assert.ok(upgradedVulcan.fireRate > baseVulcan.fireRate);
  assert.ok(upgradedVulcan.range > baseVulcan.range);
  assert.ok(upgradedPyro.burnDuration > basePyro.burnDuration);
  // Vulcan upgrades do NOT bleed into Pyro damage
  assert.equal(upgradedPyro.damage, basePyro.damage);

  // Formatters clearly display Total and Next Level gain
  assert.equal(formatTurretUpgradeBonus(TURRET_UPGRADE_BY_KEY['vulcan:damage'], 1), '+3%');
  assert.equal(formatTurretUpgradeNextIncrement(TURRET_UPGRADE_BY_KEY['vulcan:damage'], 0), '+3%');
  assert.equal(formatUpgradeNextIncrementValue(UPGRADE_BY_ID.log_cash_1, 0), '+4%');

  // Unified 100% Free Respec refunds both global Skills and per-turret Biomass upgrades
  save = buyUpgradeInSave(save, 'log_biomass_1');
  const afterRespec = respecUpgradesInSave(save);
  assert.equal(getTurretUpgradeRank(afterRespec, 'vulcan:damage'), 0);
  assert.equal(getTurretUpgradeRank(afterRespec, 'pyro:special'), 0);
  assert.equal(getUpgradeRank(afterRespec, 'log_biomass_1'), 0);
  assert.equal(getAvailableBiomass(afterRespec), 50_000);
});

test('v0.9.7-alpha Split Audio Channels (Gameplay / UI / Music), Non-Destructive Mute, and Main Menu UI Cues', () => {
  assert.equal(DEFAULT_GAMEPLAY_VOLUME, 0.8);
  assert.equal(DEFAULT_UI_VOLUME, 0.7);
  assert.equal(DEFAULT_MUSIC_VOLUME, 0.5);

  const audio = new TacticalAudio(false);
  assert.equal(audio.getGameplayVolume(), 0.8);
  assert.equal(audio.getUiVolume(), 0.7);
  assert.equal(audio.getMusicVolume(), 0.5);

  // Adjusting channels independently clamps cleanly in [0, 1] without disturbing sibling channels
  audio.setGameplayVolume(0.45);
  audio.setUiVolume(0.95);
  audio.setMusicVolume(0.3);
  assert.ok(Math.abs(audio.getGameplayVolume() - 0.45) < 1e-9);
  assert.ok(Math.abs(audio.getUiVolume() - 0.95) < 1e-9);
  assert.ok(Math.abs(audio.getMusicVolume() - 0.3) < 1e-9);

  audio.setGameplayVolume(1.8);
  audio.setUiVolume(-0.4);
  audio.setMusicVolume(Number.NaN);
  assert.equal(audio.getGameplayVolume(), 1);
  assert.equal(audio.getUiVolume(), 0);
  assert.equal(audio.getMusicVolume(), DEFAULT_MUSIC_VOLUME);

  // Toggling Mute ON and OFF silences master bus without resetting individual channel slider levels
  audio.setGameplayVolume(0.62);
  audio.setUiVolume(0.54);
  audio.setMuted(true);
  assert.equal(audio.isMuted(), true);
  assert.ok(Math.abs(audio.getGameplayVolume() - 0.62) < 1e-9);
  assert.ok(Math.abs(audio.getUiVolume() - 0.54) < 1e-9);
  audio.setMuted(false);
  assert.equal(audio.isMuted(), false);
  assert.ok(Math.abs(audio.getGameplayVolume() - 0.62) < 1e-9);
  assert.ok(Math.abs(audio.getUiVolume() - 0.54) < 1e-9);

  // All Main Menu UI audio helpers remain safe no-ops in headless Node (no AudioContext)
  audio.unlockFromGesture();
  audio.playMenuTab();
  audio.playMenuToggle(true);
  audio.playMenuToggle(false);
  audio.playMenuPurchase();
  audio.playDeployConfirm();
  audio.playMenuModal(true);
  audio.playMenuModal(false);
  assert.equal(audio.hasContext(), false);
});

test('v0.9.7-alpha Legacy Settings Migration (masterVolume -> gameplayVolume) & Haptics Persistence', () => {
  assert.equal(DEFAULT_GAME_SETTINGS.gameplayVolume, 0.8);
  assert.equal(DEFAULT_GAME_SETTINGS.uiVolume, 0.7);
  assert.equal(DEFAULT_GAME_SETTINGS.musicVolume, 0.5);
  assert.equal(DEFAULT_GAME_SETTINGS.hapticsEnabled, true);

  // Pre-v0.9.7 save with only legacy masterVolume migrates smoothly into gameplayVolume + fresh UI/Haptics defaults
  const migratedLegacy = sanitizeGameSettings({
    muted: false,
    masterVolume: 0.42,
    screenShake: true,
    floatingLabels: false,
    theme: 'daylight',
    fpsCap: 60,
  });
  assert.ok(Math.abs(migratedLegacy.gameplayVolume - 0.42) < 1e-9);
  assert.ok(Math.abs(migratedLegacy.masterVolume - 0.42) < 1e-9);
  assert.equal(migratedLegacy.uiVolume, DEFAULT_GAME_SETTINGS.uiVolume);
  assert.equal(migratedLegacy.musicVolume, DEFAULT_GAME_SETTINGS.musicVolume);
  assert.equal(migratedLegacy.hapticsEnabled, true);

  // Explicit split settings override legacy masterVolume and survive full save migration & Hold-to-Reset
  const migratedSplit = migrateSaveData({
    version: SAVE_SCHEMA_VERSION,
    settings: {
      muted: false,
      masterVolume: 0.9,
      gameplayVolume: 0.35,
      uiVolume: 0.55,
      musicVolume: 0.5,
      screenShake: true,
      floatingLabels: true,
      hapticsEnabled: false,
      theme: 'tactical-dark',
      fpsCap: 30,
    },
  });
  assert.ok(Math.abs(migratedSplit.settings!.gameplayVolume - 0.35) < 1e-9);
  assert.ok(Math.abs(migratedSplit.settings!.masterVolume - 0.35) < 1e-9);
  assert.ok(Math.abs(migratedSplit.settings!.uiVolume - 0.55) < 1e-9);
  assert.equal(migratedSplit.settings!.hapticsEnabled, false);

  const afterReset = resetProgressPreservingSettings(migratedSplit);
  assert.equal(afterReset.settings!.hapticsEnabled, false);
  assert.ok(Math.abs(afterReset.settings!.uiVolume - 0.55) < 1e-9);
  assert.ok(Math.abs(afterReset.settings!.gameplayVolume - 0.35) < 1e-9);
});

test('v0.9.7-alpha Safe triggerHaptic Fallback & Cooldown-Throttled HapticsController Patterns', () => {
  // Safe fallback never throws when navigator.vibrate is absent or throws an error
  assert.equal(triggerHaptic(10), false);
  assert.equal(
    triggerHaptic([15, 25, 15], () => {
      throw new Error('blocked');
    }),
    false
  );

  // Exact spec patterns and minimum throttle cooldown windows
  assert.equal(HAPTIC_PATTERNS.uiTap, 10);
  assert.deepEqual(HAPTIC_PATTERNS.deploy, [15, 25, 15]);
  assert.equal(HAPTIC_PATTERNS.place, 12);
  assert.equal(HAPTIC_PATTERNS.upgradeConfirm, 18);
  assert.equal(HAPTIC_PATTERNS.synergyBurst, 15);
  assert.deepEqual(HAPTIC_PATTERNS.bossKill, [20, 30, 35]);
  assert.deepEqual(HAPTIC_PATTERNS.leak, [25, 30, 25]);
  assert.ok(HAPTIC_COOLDOWNS_MS.synergyBurst >= 120);
  assert.ok(HAPTIC_COOLDOWNS_MS.leak >= 250);

  let fakeNow = 1000;
  const fired: Array<number | number[]> = [];
  const haptics = new HapticsController(true, (pattern) => {
    fired.push(pattern);
    return true;
  });

  // Respects enabled toggle: OFF emits zero vibrations
  haptics.setEnabled(false);
  assert.equal(haptics.uiTap(fakeNow), false);
  assert.equal(haptics.deploy(fakeNow), false);
  assert.equal(haptics.place(fakeNow), false);
  assert.equal(haptics.upgradeConfirm(fakeNow), false);
  assert.equal(haptics.synergyBurst(fakeNow), false);
  assert.equal(haptics.bossKill(fakeNow), false);
  assert.equal(haptics.leak(fakeNow), false);
  assert.equal(fired.length, 0);

  // ON emits exact tactile patterns
  haptics.setEnabled(true);
  assert.equal(haptics.uiTap(fakeNow), true);
  assert.equal(haptics.deploy(fakeNow), true);
  assert.equal(haptics.place(fakeNow), true);
  assert.equal(haptics.upgradeConfirm(fakeNow), true);
  assert.equal(haptics.bossKill(fakeNow), true);
  assert.deepEqual(fired, [10, [15, 25, 15], 12, 18, [20, 30, 35]]);

  // Synergy bursts throttle rapid hits inside cooldown (>= 120ms) and resume cleanly afterward
  fired.length = 0;
  fakeNow = 5000;
  assert.equal(haptics.synergyBurst(fakeNow), true);
  fakeNow += 40;
  assert.equal(haptics.synergyBurst(fakeNow), false);
  fakeNow += 60; // +100ms total < 140ms cooldown
  assert.equal(haptics.synergyBurst(fakeNow), false);
  fakeNow += 50; // +150ms total >= 140ms cooldown
  assert.equal(haptics.synergyBurst(fakeNow), true);
  assert.deepEqual(fired, [15, 15]);

  // Leak alerts throttle rapid leaks inside cooldown (>= 250ms) and resume cleanly afterward
  fired.length = 0;
  fakeNow = 8000;
  assert.equal(haptics.leak(fakeNow), true);
  fakeNow += 120;
  assert.equal(haptics.leak(fakeNow), false);
  fakeNow += 120; // +240ms total < 280ms cooldown
  assert.equal(haptics.leak(fakeNow), false);
  fakeNow += 60; // +300ms total >= 280ms cooldown
  assert.equal(haptics.leak(fakeNow), true);
  assert.deepEqual(fired, [
    [25, 30, 25],
    [25, 30, 25],
  ]);
});

test('v0.9.8-alpha 10-Sector Expansion: metadata, Planned Biome teasers, sequential progression, Sector 1-3 theme unlocks, and non-destructive Admin unlock', () => {
  assert.equal(LEVEL_DEFS.length, 10);
  const expectedRoster: { id: string; name: string; plannedTheme: string }[] = [
    { id: 'lvl_1', name: 'Twin Causeway', plannedTheme: 'Industrial Bridgehead' },
    { id: 'lvl_2', name: 'Tri-Sector Junction', plannedTheme: 'Flooded Dockyards' },
    { id: 'lvl_3', name: 'Quad-Grid Bastion', plannedTheme: 'Overgrown Depot' },
    { id: 'lvl_4', name: 'Switchback Trench', plannedTheme: 'Ashfall Quarries' },
    { id: 'lvl_5', name: 'Drydock Channels', plannedTheme: 'Coastal Drydock' },
    { id: 'lvl_6', name: 'Bunker Alley', plannedTheme: 'Ruined Suburbs' },
    { id: 'lvl_7', name: 'Railgun Straight', plannedTheme: 'Abandoned Rail Yard' },
    { id: 'lvl_8', name: 'The Funnel', plannedTheme: 'Quarantine Wall' },
    { id: 'lvl_9', name: 'Split Archipelago', plannedTheme: 'Submerged Causeway' },
    { id: 'lvl_10', name: 'Black Site Zero', plannedTheme: 'Sub-Zero Reactor' },
  ];

  LEVEL_DEFS.forEach((lvl, idx) => {
    assert.equal(lvl.index, idx);
    assert.equal(lvl.id, expectedRoster[idx].id);
    assert.equal(lvl.name, expectedRoster[idx].name);
    assert.equal(lvl.plannedTheme, expectedRoster[idx].plannedTheme);
    assert.ok(lvl.waves.length >= 7, `${lvl.id} should have >= 7 waves`);
    assert.ok(
      lvl.waves[lvl.waves.length - 1].groups.some(
        (g) => Boolean(ENEMY_BY_ID[g.enemyType]?.isBoss)
      ),
      `${lvl.id} final wave must include a Boss`
    );
  });

  // Sector 1-3 theme unlock rewards preserved verbatim
  assert.equal(SECTOR_THEME_REWARDS.lvl_1, 'amber-crt');
  assert.equal(SECTOR_THEME_REWARDS.lvl_2, 'arctic-slate');
  assert.equal(SECTOR_THEME_REWARDS.lvl_3, 'night-ops');

  // Normal sequential progression unlocks Sector k+1 only after clearing Sector k
  let save = createDefaultSave();
  assert.equal(isLevelUnlocked(save, 0), true);
  for (let i = 1; i < LEVEL_DEFS.length; i++) {
    assert.equal(isLevelUnlocked(save, i), false, `Sector ${i + 1} must start locked`);
  }

  // Admin Mode non-destructively unlocks all 10 sectors without altering real SaveData
  const realJson = JSON.stringify(save);
  for (let i = 0; i < LEVEL_DEFS.length; i++) {
    assert.equal(isEffectiveLevelUnlocked(save, i, true), true);
  }
  assert.equal(JSON.stringify(save), realJson);

  // Clearing sectors sequentially unlocks up to Sector 10
  for (let i = 0; i < LEVEL_DEFS.length - 1; i++) {
    const res = recordRunCompletion(save, {
      level: LEVEL_DEFS[i],
      mode: 'normal',
      victory: true,
      elapsedSeconds: 120,
      baseHp: LEVEL_DEFS[i].baseHp,
      maxBaseHp: LEVEL_DEFS[i].baseHp,
      waveReached: LEVEL_DEFS[i].waves.length,
      kills: 500,
      biomassEarned: 3500,
      peakSwarm: 90,
    });
    save = res.nextSave;
    assert.equal(isLevelUnlocked(save, i + 1), true, `Clearing Sector ${i + 1} should unlock Sector ${i + 2}`);
    if (i + 2 < LEVEL_DEFS.length) {
      assert.equal(isLevelUnlocked(save, i + 2), false, `Sector ${i + 3} must remain locked`);
    }
  }
});

test('v0.9.8-alpha All 10 Sectors have usable Gunboat Water Zones, valid Barricade Slots (zero single-slot soft-locks), and zero obstacle/water collisions', () => {
  const gunboat = TOWER_BY_ID.gunboat;

  for (const level of LEVEL_DEFS) {
    const graph = compileLevelGraph(level);
    const edgeIds = new Set(level.edges.map((e) => e.id));

    // 1. Every Water Zone across all 10 maps must fit at least one valid Gunboat (r = 22)
    for (const wz of level.waterZones) {
      const center = getTerrainShapeCenter(wz.shape);
      let foundValidSpot = validateTowerPlacement(
        center.x,
        center.y,
        gunboat.footprintRadius,
        'water',
        level,
        []
      ).valid;

      if (!foundValidSpot) {
        const offsets = [-24, -12, 0, 12, 24];
        for (const dx of offsets) {
          for (const dy of offsets) {
            if (
              validateTowerPlacement(
                center.x + dx,
                center.y + dy,
                gunboat.footprintRadius,
                'water',
                level,
                []
              ).valid
            ) {
              foundValidSpot = true;
              break;
            }
          }
          if (foundValidSpot) break;
        }
      }

      assert.equal(
        foundValidSpot,
        true,
        `${level.id} water zone ${wz.id} has no valid Gunboat placement pad!`
      );
    }

    // 2. Every Barricade Slot references real edges and placing any single barricade leaves all spawns connected
    assert.ok(level.barricadeSlots.length >= 2, `${level.id} must expose >= 2 barricade slots`);
    for (const slot of level.barricadeSlots) {
      assert.ok(slot.blocksEdges.length >= 1, `${level.id} slot ${slot.id} must block >= 1 edge`);
      for (const eid of slot.blocksEdges) {
        assert.ok(edgeIds.has(eid), `${level.id} slot ${slot.id} references unknown edge ${eid}`);
      }
      const singleCheck = validateBarricadePlacement(graph, new Set(), slot.blocksEdges);
      assert.equal(
        singleCheck.valid,
        true,
        `${level.id} single barricade ${slot.id} soft-locked spawns!`
      );
    }

    // 3. No obstacle overlaps any Water Zone
    for (const obs of level.mapObstacles) {
      const c = getTerrainShapeCenter(obs.shape);
      const r =
        obs.shape.kind === 'circle'
          ? obs.shape.radius
          : Math.min(obs.shape.width, obs.shape.height) * 0.5;
      for (const wz of level.waterZones) {
        if (wz.shape.kind === 'rect') {
          const overlaps =
            c.x + r > wz.shape.x &&
            c.x - r < wz.shape.x + wz.shape.width &&
            c.y + r > wz.shape.y &&
            c.y - r < wz.shape.y + wz.shape.height;
          assert.equal(
            overlaps,
            false,
            `${level.id} obstacle ${obs.id} overlaps water zone ${wz.id}`
          );
        } else if (wz.shape.kind === 'circle') {
          const dist = Math.hypot(c.x - wz.shape.x, c.y - wz.shape.y);
          assert.ok(
            dist >= r + wz.shape.radius - 1,
            `${level.id} obstacle ${obs.id} overlaps water zone ${wz.id}`
          );
        }
      }
    }
  }
});

test('v0.9.8-alpha Procedural Static Map Renderer is deterministic per map and renders cleanly across all 10 sectors and all 5 themes (including Daylight)', () => {
  // 1. Deterministic per-map seeding (zero flicker across rebuilds)
  for (const level of LEVEL_DEFS) {
    const seedA = hashMapSeed(level.id, 17);
    const seedB = hashMapSeed(level.id, 17);
    assert.equal(seedA, seedB);
    const rngA = createDeterministicRng(seedA);
    const rngB = createDeterministicRng(seedB);
    for (let k = 0; k < 10; k++) {
      assert.equal(rngA(), rngB());
    }
  }
  assert.notEqual(hashMapSeed('lvl_1', 17), hashMapSeed('lvl_10', 17));

  // 2. Render all 10 sectors across all 5 themes with a lightweight Canvas2D call recorder
  let drawCalls = 0;
  const renderedTexts: string[] = [];
  const mockCtx = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'fillText') {
          return (text: string) => {
            drawCalls++;
            renderedTexts.push(String(text));
          };
        }
        if (
          prop === 'save' ||
          prop === 'restore' ||
          prop === 'clearRect' ||
          prop === 'strokeRect' ||
          prop === 'fillRect' ||
          prop === 'beginPath' ||
          prop === 'closePath' ||
          prop === 'moveTo' ||
          prop === 'lineTo' ||
          prop === 'quadraticCurveTo' ||
          prop === 'arc' ||
          prop === 'ellipse' ||
          prop === 'rect' ||
          prop === 'fill' ||
          prop === 'stroke' ||
          prop === 'clip' ||
          prop === 'translate' ||
          prop === 'rotate' ||
          prop === 'setLineDash'
        ) {
          return () => {
            drawCalls++;
          };
        }
        return undefined;
      },
      set() {
        return true;
      },
    }
  ) as unknown as CanvasRenderingContext2D;

  for (const theme of THEME_LIST) {
    // Verify every theme defines the procedural detail palette tokens
    assert.ok(theme.canvas.roadKerbTrim.length > 0);
    assert.ok(theme.canvas.roadSeam.length > 0);
    assert.ok(theme.canvas.waterBankOuter.length > 0);
    assert.ok(theme.canvas.coverHighlight.length > 0);
    assert.ok(theme.canvas.coverRivet.length > 0);
    assert.ok(theme.canvas.provingCornerMark.length > 0);
    assert.ok(theme.canvas.spawnHazardLight.length > 0);

    for (const level of LEVEL_DEFS) {
      const before = drawCalls;
      const graph = compileLevelGraph(level);
      const route = computeRouteTable(graph, new Set());
      renderStaticMapTerrain(mockCtx, level, graph, route, theme.canvas);
      for (const obs of level.mapObstacles) {
        if (obs.kind === 'tall') {
          renderTallCoverObstacle(mockCtx, obs, theme.canvas);
        }
      }
      assert.ok(
        drawCalls > before + 50,
        `Expected rich procedural draw calls for ${level.id} (${theme.id})`
      );
    }
  }
  assert.equal(
    renderedTexts.filter((t) => t.trim().toUpperCase() === 'LOS').length,
    0,
    'Tall cover obstacles must never render literal "LOS" placeholder text'
  );
});

test('3-stage Play flow Biome Packs: Testing Grounds holds all 10 sectors and 10 upcoming biomes are locked Coming Soon', () => {
  assert.equal(BIOME_PACKS.length, 11);
  const playable = BIOME_PACKS.filter((p) => p.playable);
  const locked = BIOME_PACKS.filter((p) => !p.playable);

  assert.equal(playable.length, 1);
  assert.equal(playable[0].id, PLAYABLE_BIOME_ID);
  assert.equal(playable[0].name, 'Testing Grounds');
  assert.deepEqual(
    playable[0].levelIds,
    LEVEL_DEFS.map((l) => l.id)
  );

  assert.equal(locked.length, 10);
  assert.deepEqual(
    locked.map((p) => p.name),
    [
      'Industrial Bridgehead',
      'Flooded Dockyards',
      'Overgrown Depot',
      'Ashfall Quarries',
      'Coastal Drydock',
      'Ruined Suburbs',
      'Abandoned Rail Yard',
      'Quarantine Wall',
      'Submerged Causeway',
      'Sub-Zero Reactor',
    ]
  );
  for (const pack of locked) {
    assert.equal(pack.playable, false);
    assert.deepEqual(pack.levelIds, []);
  }
  assert.equal(new Set(BIOME_PACKS.map((p) => p.id)).size, BIOME_PACKS.length);
  assert.equal(new Set(BIOME_PACKS.map((p) => p.name)).size, BIOME_PACKS.length);
});

test('resolveLevelMapSize handles explicit Small/Medium/Large labels and safely falls back for all 10 sectors', () => {
  assert.equal(resolveLevelMapSize({ mapSize: 'small', laneCount: 4 }), 'Small');
  assert.equal(resolveLevelMapSize({ mapSize: 'Small', laneCount: 4 }), 'Small');
  assert.equal(resolveLevelMapSize({ mapSize: 'medium', laneCount: 2 }), 'Medium');
  assert.equal(resolveLevelMapSize({ mapSize: 'Medium', laneCount: 2 }), 'Medium');
  assert.equal(resolveLevelMapSize({ mapSize: 'large', laneCount: 2 }), 'Large');
  assert.equal(resolveLevelMapSize({ mapSize: 'Large', laneCount: 2 }), 'Large');

  // Fallback by lane count when mapSize is omitted
  assert.equal(resolveLevelMapSize({ laneCount: 1 }), 'Small');
  assert.equal(resolveLevelMapSize({ laneCount: 2 }), 'Small');
  assert.equal(resolveLevelMapSize({ laneCount: 3 }), 'Medium');
  assert.equal(resolveLevelMapSize({ laneCount: 4 }), 'Large');

  // Every sector resolves cleanly and matches its authoritative mapSizeLabel
  const validLabels = new Set(['Small', 'Medium', 'Large']);
  for (const level of LEVEL_DEFS) {
    const label = resolveLevelMapSize(level);
    assert.ok(validLabels.has(label), `Unexpected size label ${label} for ${level.id}`);
    assert.equal(label, level.mapSizeLabel, `resolveLevelMapSize mismatch for ${level.id}`);
  }
});

test('Map Overhaul: Varied Map Sizes (Small/Medium/Large), Metadata Labels, Mobile Full-Map Camera Fit, and Large SpatialHashGrid Coverage', () => {
  const expectedGrades: Record<string, { size: 'small' | 'medium' | 'large'; label: 'Small' | 'Medium' | 'Large'; freedom: 'high' | 'mixed' | 'low' }> = {
    lvl_1: { size: 'small', label: 'Small', freedom: 'high' },
    lvl_2: { size: 'small', label: 'Small', freedom: 'high' },
    lvl_3: { size: 'medium', label: 'Medium', freedom: 'high' },
    lvl_4: { size: 'medium', label: 'Medium', freedom: 'mixed' },
    lvl_5: { size: 'medium', label: 'Medium', freedom: 'mixed' },
    lvl_6: { size: 'medium', label: 'Medium', freedom: 'mixed' },
    lvl_7: { size: 'large', label: 'Large', freedom: 'mixed' },
    lvl_8: { size: 'large', label: 'Large', freedom: 'low' },
    lvl_9: { size: 'large', label: 'Large', freedom: 'low' },
    lvl_10: { size: 'large', label: 'Large', freedom: 'low' },
  };

  const smallAreas: number[] = [];
  const mediumAreas: number[] = [];
  const largeAreas: number[] = [];

  const mobileViewports = [
    { name: 'Mobile Portrait 375x540', w: 375, h: 540 },
    { name: 'Mobile Portrait 390x640', w: 390, h: 640 },
    { name: 'Mobile Landscape 844x300', w: 844, h: 300 },
    { name: 'Desktop 1440x812', w: 1440, h: 812 },
  ];

  for (const level of LEVEL_DEFS) {
    const exp = expectedGrades[level.id];
    assert.ok(exp, `Unexpected level ${level.id}`);
    assert.equal(level.mapSize, exp.size);
    assert.equal(level.mapSizeLabel, exp.label);
    assert.equal(level.blockingFreedom, exp.freedom);
    assert.ok(
      level.difficultyLabel.includes(exp.label),
      `${level.id} difficultyLabel "${level.difficultyLabel}" must surface size label "${exp.label}"`
    );
    assert.ok(level.blockingFreedomLabel.length > 0);

    const area = level.mapWidth * level.mapHeight;
    if (exp.size === 'small') smallAreas.push(area);
    else if (exp.size === 'medium') mediumAreas.push(area);
    else largeAreas.push(area);

    // Camera smoothly fits full arena on mobile portrait, mobile landscape, and desktop
    for (const vp of mobileViewports) {
      const cam = new Camera2D();
      cam.updateViewport(vp.w, vp.h, true);
      cam.setWorldBounds(level.mapWidth, level.mapHeight, true);

      assert.equal(cam.x, level.mapWidth * 0.5);
      assert.equal(cam.y, level.mapHeight * 0.5);
      assert.equal(cam.getRelativeZoom(), 1);
      const bounds = cam.getVisibleWorldBounds();
      assert.ok(
        bounds.minX <= 0.5 && bounds.maxX >= level.mapWidth - 0.5,
        `${level.id} horizontal clipping on ${vp.name}: [${bounds.minX.toFixed(1)}, ${bounds.maxX.toFixed(1)}] vs 0..${level.mapWidth}`
      );
      assert.ok(
        bounds.minY <= 0.5 && bounds.maxY >= level.mapHeight - 0.5,
        `${level.id} vertical clipping on ${vp.name}: [${bounds.minY.toFixed(1)}, ${bounds.maxY.toFixed(1)}] vs 0..${level.mapHeight}`
      );

      // Post-load HUD resize while still at default fit keeps full map cleanly fitted
      cam.updateViewport(vp.w, Math.max(220, vp.h - 90), false);
      assert.equal(cam.getRelativeZoom(), 1);
      const afterResize = cam.getVisibleWorldBounds();
      assert.ok(afterResize.minX <= 0.5 && afterResize.maxX >= level.mapWidth - 0.5);
      assert.ok(afterResize.minY <= 0.5 && afterResize.maxY >= level.mapHeight - 0.5);
    }

    // Large maps span well beyond a single center turret's range (forcing split defenses)
    if (exp.size === 'large') {
      const cx = level.mapWidth * 0.5;
      const cy = level.mapHeight * 0.5;
      const maxVulcanRange = TOWER_BY_ID.vulcan.tiers[2].range; // 188u
      const outerSpawns = level.nodes.filter(
        (n) => n.kind === 'spawn' && Math.hypot(n.x - cx, n.y - cy) > maxVulcanRange * 2
      );
      assert.ok(
        outerSpawns.length >= 2,
        `${level.id} (Large) must force multi-front defenses far beyond a central turret cluster`
      );
    }
  }

  assert.ok(Math.max(...smallAreas) < Math.min(...mediumAreas), 'Small maps must be strictly smaller than Medium');
  assert.ok(Math.max(...mediumAreas) * 1.5 < Math.min(...largeAreas), 'Large maps must be >1.5x area of Medium');

  // SpatialHashGrid resize covers far corners of Large 1360x840 maps accurately
  const grid = new SpatialHashGrid(64, 50);
  grid.resize(1360, 840);
  const pool = new EnemyPool(64);
  const idx = pool.allocate();
  pool.x[idx] = 1310;
  pool.y[idx] = 790;
  pool.koTimer[idx] = 0;
  grid.insert(idx, 1310, 790);
  const out = new Int32Array(16);
  const found = grid.queryRadius(1300, 785, 40, pool, out);
  assert.equal(found, 1);
  assert.equal(out[0], idx);
});

test('Map Overhaul: Natural Difficulty Curve (High -> Mixed -> Low Blocking Freedom) & Strict Zero-Defect Map Audit Across All 10 Sectors', () => {
  const vulcan = TOWER_BY_ID.vulcan;
  const gunboat = TOWER_BY_ID.gunboat;

  for (const level of LEVEL_DEFS) {
    const graph = compileLevelGraph(level);
    const nodeMap = new Map(level.nodes.map((n) => [n.id, n]));
    const { mapWidth: W, mapHeight: H } = level;

    // 1. All nodes, barricade slots, water zones, and obstacles strictly inside map bounds
    for (const n of level.nodes) {
      assert.ok(n.x >= 20 && n.x <= W - 20 && n.y >= 20 && n.y <= H - 20, `${level.id} node ${n.id} out of bounds`);
    }
    for (const slot of normalizeBarricadeSlots(level)) {
      assert.ok(slot.x >= 20 && slot.x <= W - 20 && slot.y >= 20 && slot.y <= H - 20, `${level.id} slot ${slot.id} out of bounds`);
    }
    for (const wz of level.waterZones) {
      if (wz.shape.kind === 'rect') {
        assert.ok(
          wz.shape.x >= 8 && wz.shape.y >= 8 &&
          wz.shape.x + wz.shape.width <= W - 8 && wz.shape.y + wz.shape.height <= H - 8,
          `${level.id} water ${wz.id} out of bounds`
        );
      } else if (wz.shape.kind === 'circle') {
        assert.ok(
          wz.shape.x - wz.shape.radius >= 8 && wz.shape.x + wz.shape.radius <= W - 8 &&
          wz.shape.y - wz.shape.radius >= 8 && wz.shape.y + wz.shape.radius <= H - 8,
          `${level.id} water ${wz.id} out of bounds`
        );
      }
    }
    for (const obs of level.mapObstacles) {
      if (obs.shape.kind === 'rect') {
        assert.ok(
          obs.shape.x >= 8 && obs.shape.y >= 8 &&
          obs.shape.x + obs.shape.width <= W - 8 && obs.shape.y + obs.shape.height <= H - 8,
          `${level.id} obstacle ${obs.id} out of bounds`
        );
      } else {
        assert.ok(
          obs.shape.x - obs.shape.radius >= 8 && obs.shape.x + obs.shape.radius <= W - 8 &&
          obs.shape.y - obs.shape.radius >= 8 && obs.shape.y + obs.shape.radius <= H - 8,
          `${level.id} obstacle ${obs.id} out of bounds`
        );
      }
    }

    // 2. Exact road-vs-obstacle zero-overlap check (sampled along every road edge with PATH_HALF_WIDTH)
    for (const edge of level.edges) {
      const a = nodeMap.get(edge.from)!;
      const b = nodeMap.get(edge.to)!;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(4, Math.ceil(len / 12));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = a.x + (b.x - a.x) * t;
        const py = a.y + (b.y - a.y) * t;
        for (const obs of level.mapObstacles) {
          assert.equal(
            circleIntersectsShape(px, py, PATH_HALF_WIDTH - 1, obs.shape),
            false,
            `${level.id} obstacle ${obs.id} intrudes on road ${edge.id} near (${px.toFixed(0)}, ${py.toFixed(0)})`
          );
        }
      }
    }

    // 3. Every water zone fits at least 1 valid Gunboat (r=22) clear of roads, obstacles, and bounds
    for (const wz of level.waterZones) {
      const c = getTerrainShapeCenter(wz.shape);
      let validPadCount = 0;
      for (let dx = -24; dx <= 24; dx += 12) {
        for (let dy = -24; dy <= 24; dy += 12) {
          if (validateTowerPlacement(c.x + dx, c.y + dy, gunboat.footprintRadius, 'water', level, []).valid) {
            validPadCount++;
          }
        }
      }
      assert.ok(validPadCount >= 1, `${level.id} water zone ${wz.id} has no usable Gunboat pad`);
    }

    // 4. Every map has generous valid land turret placements so every sector is genuinely defendable/winnable
    let validLandSpots = 0;
    for (let x = 40; x <= W - 40; x += 48) {
      for (let y = 40; y <= H - 40; y += 48) {
        if (validateTowerPlacement(x, y, vulcan.footprintRadius, 'land', level, []).valid) {
          validLandSpots++;
        }
      }
    }
    assert.ok(validLandSpots >= 20, `${level.id} only has ${validLandSpots} buildable land spots`);

    // 5. Blocking Freedom curve verification
    if (level.blockingFreedom === 'high') {
      // Sectors 1-3: all primary corridors/gates blockable, but sealing ALL of them is rejected by Hard Maze BFS
      const primaryGateIds = level.id === 'lvl_1'
        ? ['b1', 'b2', 'b3']
        : level.id === 'lvl_2'
          ? ['b1', 'b2', 'b3', 'b4']
          : ['b1', 'b2', 'b3', 'b4'];
      const blocked = new Set<string>();
      for (let i = 0; i < primaryGateIds.length - 1; i++) {
        const slot = level.barricadeSlots.find((s) => s.id === primaryGateIds[i])!;
        const check = validateBarricadePlacement(graph, blocked, slot.blocksEdges);
        assert.equal(check.valid, true, `${level.id} high-freedom slot ${slot.id} should be placeable`);
        slot.blocksEdges.forEach((e) => blocked.add(e));
      }
      const finalSlot = level.barricadeSlots.find((s) => s.id === primaryGateIds[primaryGateIds.length - 1])!;
      const finalCheck = validateBarricadePlacement(graph, blocked, finalSlot.blocksEdges);
      assert.equal(finalCheck.valid, false, `${level.id} sealing all primary corridors must be rejected`);
    } else if (level.blockingFreedom === 'mixed') {
      // Sectors 4-7: 2-3 tactical slots; placing ALL barricade slots still leaves all spawns connected (open approaches remain)
      assert.ok(
        level.barricadeSlots.length >= 2 && level.barricadeSlots.length <= 3,
        `${level.id} mixed-freedom should have 2-3 barricade slots, got ${level.barricadeSlots.length}`
      );
      const allBlocked = new Set<string>();
      for (const slot of level.barricadeSlots) {
        slot.blocksEdges.forEach((e) => allBlocked.add(e));
      }
      const routeAll = computeRouteTable(graph, allBlocked);
      assert.equal(
        routeAll.allSpawnsConnected,
        true,
        `${level.id} (Mixed) should retain open un-blockable paths even with all barricades placed`
      );
    } else {
      // Sectors 8-10 (Low Freedom): strictly 2 slots; even with BOTH placed, >= 2 distinct Base entry approaches stay actively fed!
      assert.equal(
        level.barricadeSlots.length,
        2,
        `${level.id} (Low Freedom) must limit barricades to 2 slots`
      );
      const allBlocked = new Set<string>();
      for (const slot of level.barricadeSlots) {
        slot.blocksEdges.forEach((e) => allBlocked.add(e));
      }
      const routeAll = computeRouteTable(graph, allBlocked);
      assert.equal(
        routeAll.allSpawnsConnected,
        true,
        `${level.id} (Low Freedom) must keep all spawns connected even with all barricades placed`
      );
      const baseIdx = graph.baseNodeIndices[0];
      const openBaseEntryNodes = graph.nodes[baseIdx].incidentEdges
        .filter((eIdx) => !routeAll.blockedEdgeMask[eIdx])
        .map((eIdx) => {
          const e = graph.edges[eIdx];
          return e.fromIdx === baseIdx ? e.toIdx : e.fromIdx;
        })
        .filter((nIdx) => Number.isFinite(routeAll.distToBase[nIdx]));
      assert.ok(
        openBaseEntryNodes.length >= 2,
        `${level.id} (Low Freedom) must retain >= 2 open un-blockable approaches into Base, got ${openBaseEntryNodes.length}`
      );
    }
  }

  // 6. Verify Sector 1 attract demo tower positions are all valid on the Small 840x540 map
  const lvl1 = LEVEL_DEFS[0];
  const demoSpots: { towerId: string; x: number; y: number }[] = [
    { towerId: 'gunboat', x: 422, y: 179 },
    { towerId: 'pyro', x: 356, y: 318 },
    { towerId: 'vulcan', x: 484, y: 318 },
    { towerId: 'cryo', x: 248, y: 270 },
    { towerId: 'mortar', x: 545, y: 368 },
    { towerId: 'railgun', x: 760, y: 128 },
  ];
  const placedDemo: { x: number; y: number; footprintRadius: number }[] = [];
  for (const spot of demoSpots) {
    const def = TOWER_BY_ID[spot.towerId];
    const check = validateTowerPlacement(spot.x, spot.y, def.footprintRadius, def.placementType, lvl1, placedDemo);
    assert.equal(
      check.valid,
      true,
      `Attract demo tower ${spot.towerId} at (${spot.x},${spot.y}) invalid: ${check.reason}`
    );
    placedDemo.push({ x: spot.x, y: spot.y, footprintRadius: def.footprintRadius });
  }
});

test('v0.9.9-alpha Barricade Specialization Tree: 4 branches, opensLane rules, Lv 1-4 scaling, and damageTakenBonus math', () => {
  assert.equal(BARRICADE_BRANCHES.length, 4);
  assert.equal(MAX_BARRICADE_TIER, 4);

  const byId = new Map(BARRICADE_BRANCHES.map((b) => [b.id, b]));
  assert.equal(byId.get('spike_strip')?.opensLane, true);
  assert.equal(byId.get('slime_strip')?.opensLane, true);
  assert.equal(byId.get('turret_platform')?.opensLane, false);
  assert.equal(byId.get('spotlight')?.opensLane, false);

  for (const branch of BARRICADE_BRANCHES) {
    assert.equal(branch.upgrades.length, 3);
    assert.ok(branch.chooseCost > 0);
    assert.equal(getNextBarricadeUpgradeCost(branch.id, 1), branch.upgrades[0].cost);
    assert.equal(getNextBarricadeUpgradeCost(branch.id, 2), branch.upgrades[1].cost);
    assert.equal(getNextBarricadeUpgradeCost(branch.id, 3), branch.upgrades[2].cost);
    assert.equal(getNextBarricadeUpgradeCost(branch.id, 4), null);
  }

  // Spike Strip scaling: chip DMG -> armor pierce -> heavy stagger
  const sp1 = resolveBarricadeBranchStats('spike_strip', 1);
  const sp3 = resolveBarricadeBranchStats('spike_strip', 3);
  const sp4 = resolveBarricadeBranchStats('spike_strip', 4);
  assert.ok(sp3.spikeDps > sp1.spikeDps && sp3.spikeArmorPierce > sp1.spikeArmorPierce);
  assert.equal(sp3.spikeStaggerDuration, 0);
  assert.ok(sp4.spikeStaggerDuration > 0);

  // Slime Strip scaling: stronger slow -> linger -> vulnerability debuff
  const sl1 = resolveBarricadeBranchStats('slime_strip', 1);
  const sl3 = resolveBarricadeBranchStats('slime_strip', 3);
  const sl4 = resolveBarricadeBranchStats('slime_strip', 4);
  assert.ok(sl3.slimeSlowFactor > sl1.slimeSlowFactor);
  assert.ok(sl3.slimeSlowDuration > sl1.slimeSlowDuration);
  assert.equal(sl3.slimeVulnBonus, 0);
  assert.ok(sl4.slimeVulnBonus > 0);

  // Turret Platform scaling: range -> fire rate -> damage
  const tp1 = resolveBarricadeBranchStats('turret_platform', 1);
  const tp2 = resolveBarricadeBranchStats('turret_platform', 2);
  const tp3 = resolveBarricadeBranchStats('turret_platform', 3);
  const tp4 = resolveBarricadeBranchStats('turret_platform', 4);
  assert.ok(tp2.platformRangeBonusPct > tp1.platformRangeBonusPct);
  assert.ok(tp3.platformFireRateBonusPct > 0);
  assert.ok(tp4.platformDamageBonusPct > 0);

  // Spotlight Beacon scaling: wider/longer cone -> stronger mark -> armor strip
  const spot1 = resolveBarricadeBranchStats('spotlight', 1);
  const spot2 = resolveBarricadeBranchStats('spotlight', 2);
  const spot3 = resolveBarricadeBranchStats('spotlight', 3);
  const spot4 = resolveBarricadeBranchStats('spotlight', 4);
  assert.ok(spot2.spotlightRange > spot1.spotlightRange);
  assert.ok(spot2.spotlightConeAngleRad > spot1.spotlightConeAngleRad);
  assert.ok(spot3.spotlightMarkBonus > spot1.spotlightMarkBonus);
  assert.equal(spot3.spotlightShredAmount, 0);
  assert.ok(spot4.spotlightShredAmount > 0);

  // Spotlight Mark + Slime/Acid vulnerability amplify damage taken from all turrets
  const baseDmg = resolveEnemyDamage({
    rawDamage: 100,
    armor: 0,
    flatArmor: 0,
    armorPierce: 0,
    shredAmount: 0,
    frontalReduction: 0,
    burnResistance: 0,
    isFireDamage: false,
    isAoE: false,
    enemyAngle: 0,
    bioShieldHp: 0,
  });
  const markedDmg = resolveEnemyDamage({
    rawDamage: 100,
    armor: 0,
    flatArmor: 0,
    armorPierce: 0,
    shredAmount: 0,
    frontalReduction: 0,
    burnResistance: 0,
    isFireDamage: false,
    isAoE: false,
    enemyAngle: 0,
    damageTakenBonus: 0.38 + 0.15,
    bioShieldHp: 0,
  });
  assert.ok(Math.abs(markedDmg.totalDamage - baseDmg.totalDamage * 1.53) < 0.01);
});

test('v0.9.9-alpha 4 New Turrets (Tesla, Acid Spitter, Radar, Flak) & Armored Target Priority', () => {
  const newIds = ['tesla', 'acid', 'radar', 'flak'] as const;
  const defaultMods = computePlayerModifiers(createDefaultSave());

  assert.equal(TOWER_BY_ID.acid.name, 'Acid Spitter');
  assert.equal(TOWER_DEFS.filter((t) => t.archetype === 'cryo').length, 1);

  for (const id of newIds) {
    const def = TOWER_BY_ID[id];
    assert.ok(def, `Missing tower ${id}`);
    assert.ok(def.tracks, `${id} must have 4-track config`);
    assert.equal(def.tracks!.uniquePerk.tiers.length, 5);

    // Hitbox-clamped visual evolution bounds across all perk tiers
    for (let perk = 0; perk <= 5; perk++) {
      const bounds = getTowerVisualBoundsRadius(def.archetype, perk, 5);
      assert.ok(
        bounds <= def.footprintRadius,
        `${id} perk ${perk} bounds (${bounds}) exceed footprint (${def.footprintRadius})`
      );
    }

    // 3 Biomass upgrade tracks registered for each new turret
    const bioTracks = TURRET_UPGRADE_DEFS.filter((u) => u.towerId === id);
    assert.equal(bioTracks.length, 3, `${id} should have 3 Biomass upgrade tracks`);

    const baseStats = resolveTowerCombatStats(def, { damage: 1, fireRate: 1, coreStat: 1, uniquePerk: 0 }, defaultMods);
    const maxStats = resolveTowerCombatStats(def, { damage: 5, fireRate: 5, coreStat: 5, uniquePerk: 3 }, defaultMods);

    if (id === 'tesla') {
      assert.ok(maxStats.chainJumps > baseStats.chainJumps);
      assert.equal(maxStats.chainForkCount, 2);
      assert.equal(maxStats.chainFalloff, 1.0);
      assert.ok(formatTrackStatValue(def, 'coreStat', 5).includes('Jumps'));
    } else if (id === 'acid') {
      assert.ok(maxStats.shredAmount > baseStats.shredAmount);
      assert.ok(maxStats.acidVulnBonus > 0);
      assert.equal(maxStats.acidDeathBurst, true);
      assert.ok(formatTrackStatValue(def, 'coreStat', 1).includes('Shred'));
    } else if (id === 'radar') {
      assert.equal(baseStats.damage, 0);
      assert.ok(maxStats.radarRangeBonusPct > baseStats.radarRangeBonusPct);
      assert.ok(maxStats.radarFireRateBonusPct > baseStats.radarFireRateBonusPct);
      assert.ok(maxStats.radarDamageBonusPct > 0);
      assert.ok(maxStats.radarArmorPierceBonus > 0);
      assert.ok(formatTrackStatValue(def, 'damage', 1).includes('RNG'));
      assert.ok(formatTrackStatValue(def, 'fireRate', 1).includes('ROF'));
      assert.ok(formatTrackStatValue(def, 'coreStat', 1).includes('Aura'));
    } else if (id === 'flak') {
      assert.ok(maxStats.flakMaxRampBonus > baseStats.flakMaxRampBonus);
      assert.ok(maxStats.bossHeavyBonusMult > 1);
      assert.ok(formatTrackStatValue(def, 'coreStat', 1).includes('Ramp'));
    }
  }

  // Armored target priority selects highest armor target (and prioritizes bosses)
  const pool = new EnemyPool(16);
  const grid = new SpatialHashGrid(16, 50, 800, 600);
  const unarmored = pool.allocate();
  pool.x[unarmored] = 110;
  pool.y[unarmored] = 100;
  pool.hp[unarmored] = 500;
  pool.armor[unarmored] = 0.0;
  pool.isBoss[unarmored] = 0;
  pool.distToBase[unarmored] = 50;
  grid.insert(unarmored, 110, 100);

  const armored = pool.allocate();
  pool.x[armored] = 130;
  pool.y[armored] = 100;
  pool.hp[armored] = 200;
  pool.armor[armored] = 0.45;
  pool.isBoss[armored] = 0;
  pool.distToBase[armored] = 150;
  grid.insert(armored, 130, 100);

  assert.equal(grid.findBestTarget(100, 100, 150, 'armored', pool), armored);
  assert.equal(grid.findBestTarget(100, 100, 150, 'first', pool), unarmored);
});


test('Procedural Map Generator V2: 6 archetypes, 120+ fuzz matrix, SF2 seed sharing, real layout variation, symmetry, camera fit, 5 themes, biomass-only progression', () => {
  const sizes: MapSize[] = ['small', 'medium', 'large'];
  const presets: GeneratorBlockingPreset[] = ['open', 'mixed', 'locked'];
  const archetypes: ConcreteGeneratorArchetype[] = [
    'serpent',
    'split_fork',
    'pincer',
    'canal_crossing',
    'spiral_fortress',
    'open_arena',
  ];
  const twistOptions: GeneratorTwistiness[] = ['short', 'balanced', 'winding'];
  const waterOptions: GeneratorWaterStyle[] = ['none', 'river_bridges', 'canals', 'random'];
  const coverOptions: GeneratorCoverDensity[] = ['none', 'light', 'heavy'];
  const spawnOptions: GeneratorSpawnCount[] = ['random', 1, 2, 3, 4];

  // 1. Primary matrix: all 6 archetypes x 3 sizes x 3 blocking presets = 54 maps
  let testedCount = 0;
  for (let ai = 0; ai < archetypes.length; ai++) {
    for (let si = 0; si < sizes.length; si++) {
      for (let pi = 0; pi < presets.length; pi++) {
        const opts = {
          size: sizes[si],
          archetype: archetypes[ai],
          blockingFreedom: presets[pi],
          spawnCount: spawnOptions[(ai + si + pi) % spawnOptions.length],
          twistiness: twistOptions[(ai + pi) % twistOptions.length],
          waterStyle: waterOptions[(ai + si) % waterOptions.length],
          coverDensity: coverOptions[(si + pi) % coverOptions.length],
          symmetry: (ai + si + pi) % 2 === 1,
          seed: 1000 + ai * 97 + si * 31 + pi * 17,
        };
        const lvl = generateProceduralMap(opts);
        assert.equal(lvl.isGenerated, true);
        assert.equal(lvl.mapSize, opts.size);
        assert.ok(lvl.generatorSeedCode && lvl.generatorSeedCode.startsWith('SF2-'));
        assert.ok(lvl.generatorArchetypeLabel && lvl.generatorArchetypeLabel.length > 0);
        assert.ok(formatMapSeed(opts.seed).startsWith('#'));

        const res = validateGeneratedLevel(lvl, opts);
        assert.equal(
          res.valid,
          true,
          `Archetype matrix invalid for ${JSON.stringify(opts)}: ${res.errors.join('; ')}`
        );
        testedCount++;
      }
    }
  }

  // 2. Secondary fuzz: 72 additional randomized/explicit combos covering every spawnCount, water, cover, twist, and symmetry
  for (let i = 0; i < 72; i++) {
    const opts = {
      size: sizes[i % sizes.length],
      archetype: (i % 7 === 0 ? 'random' : archetypes[i % archetypes.length]) as ConcreteGeneratorArchetype | 'random',
      blockingFreedom: presets[(i * 3) % presets.length],
      spawnCount: spawnOptions[(i * 2) % spawnOptions.length],
      twistiness: twistOptions[(i + 1) % twistOptions.length],
      waterStyle: waterOptions[(i * 5) % waterOptions.length],
      coverDensity: coverOptions[(i * 2 + 1) % coverOptions.length],
      symmetry: i % 3 === 0,
      seed: 0x10203 + i * 4099,
    };
    const lvl = generateProceduralMap(opts);
    const res = validateGeneratedLevel(lvl, opts);
    assert.equal(
      res.valid,
      true,
      `Fuzz #${i} invalid for ${JSON.stringify(opts)}: ${res.errors.join('; ')}`
    );
    testedCount++;
  }
  assert.ok(testedCount >= 120, `Expected >= 120 fuzz maps, ran ${testedCount}`);

  // 3. Self-contained SF2 seed code round-trip & free-form custom seed hashing
  const shareOpts = {
    size: 'large' as MapSize,
    archetype: 'canal_crossing' as ConcreteGeneratorArchetype,
    spawnCount: 3 as GeneratorSpawnCount,
    twistiness: 'winding' as GeneratorTwistiness,
    blockingFreedom: 'mixed' as GeneratorBlockingPreset,
    waterStyle: 'river_bridges' as GeneratorWaterStyle,
    coverDensity: 'heavy' as GeneratorCoverDensity,
    symmetry: true,
    seed: 0x2b7e15,
  };
  const code = encodeMapSeedCode(shareOpts, shareOpts.seed);
  const parsed = parseMapSeedCode(code.toLowerCase());
  assert.ok(parsed && parsed.kind === 'full');
  assert.equal(parsed.seed, shareOpts.seed);
  assert.deepEqual(parsed.options, {
    size: 'large',
    archetype: 'canal_crossing',
    spawnCount: 3,
    twistiness: 'winding',
    blockingFreedom: 'mixed',
    waterStyle: 'river_bridges',
    coverDensity: 'heavy',
    symmetry: true,
  });
  const fromDirect = generateProceduralMap(shareOpts);
  const fromCode = generateMapFromSeedCode(code);
  assert.deepEqual(fromDirect.nodes, fromCode.nodes);
  assert.deepEqual(fromDirect.edges, fromCode.edges);
  assert.deepEqual(fromDirect.barricadeSlots, fromCode.barricadeSlots);
  assert.deepEqual(fromDirect.waterZones, fromCode.waterZones);
  assert.deepEqual(fromDirect.mapObstacles, fromCode.mapObstacles);
  assert.equal(fromDirect.generatorSeedCode, fromCode.generatorSeedCode);

  const free1 = parseMapSeedCode('NIGHT_RAID');
  const free2 = parseMapSeedCode(' night_raid ');
  assert.ok(free1 && free1.kind === 'seed_only');
  assert.ok(free2 && free2.kind === 'seed_only');
  assert.equal(free1.seed, free2.seed);
  assert.equal(parseMapSeedCode('   '), null);

  // 4. True layout variation across archetypes and across seeds
  const archSignatures = new Set<string>();
  for (const arch of archetypes) {
    const lvl = generateProceduralMap({
      size: 'medium',
      archetype: arch,
      blockingFreedom: 'mixed',
      waterStyle: 'canals',
      coverDensity: 'light',
      seed: 0xabc123,
    });
    archSignatures.add(
      JSON.stringify({
        nodes: lvl.nodes.map((n) => [Math.round(n.x / 20), Math.round(n.y / 20), n.kind]),
        edges: lvl.edges.length,
      })
    );
  }
  assert.equal(archSignatures.size, 6, 'All 6 archetypes must yield 6 distinct layouts');

  const varA = generateProceduralMap({
    size: 'medium',
    archetype: 'serpent',
    spawnCount: 2,
    twistiness: 'winding',
    blockingFreedom: 'mixed',
    waterStyle: 'none',
    coverDensity: 'none',
    seed: 11111,
  });
  const varB = generateProceduralMap({
    size: 'medium',
    archetype: 'serpent',
    spawnCount: 2,
    twistiness: 'winding',
    blockingFreedom: 'mixed',
    waterStyle: 'none',
    coverDensity: 'none',
    seed: 99999,
  });
  assert.notDeepEqual(varA.nodes, varB.nodes, 'Different seeds must produce visibly different routes');

  // 5. Camera framing for Small/Medium/Large on mobile portrait, mobile landscape, and desktop
  const viewports = [
    { w: 375, h: 540 },
    { w: 390, h: 640 },
    { w: 844, h: 300 },
    { w: 1440, h: 812 },
  ];
  for (const size of sizes) {
    const lvl = generateProceduralMap({
      size,
      archetype: 'spiral_fortress',
      blockingFreedom: 'open',
      waterStyle: 'canals',
      coverDensity: 'light',
      seed: 2026,
    });
    for (const vp of viewports) {
      const cam = new Camera2D();
      cam.updateViewport(vp.w, vp.h, true);
      cam.setWorldBounds(lvl.mapWidth, lvl.mapHeight, true);
      assert.equal(cam.x, lvl.mapWidth * 0.5);
      assert.equal(cam.y, lvl.mapHeight * 0.5);
      assert.equal(cam.getRelativeZoom(), 1);
      const bounds = cam.getVisibleWorldBounds();
      assert.ok(bounds.minX <= 0.5 && bounds.maxX >= lvl.mapWidth - 0.5);
      assert.ok(bounds.minY <= 0.5 && bounds.maxY >= lvl.mapHeight - 0.5);
    }
  }

  // 6. Render preview & static terrain across all 5 themes (including Daylight) + fit-to-bounds + zero "LOS" text
  let previewCalls = 0;
  const previewTexts: string[] = [];
  const mockCtx = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'fillText') {
          return (text: string) => {
            previewCalls++;
            previewTexts.push(String(text));
          };
        }
        if (
          typeof prop === 'string' &&
          [
            'save',
            'restore',
            'clearRect',
            'strokeRect',
            'fillRect',
            'beginPath',
            'closePath',
            'moveTo',
            'lineTo',
            'quadraticCurveTo',
            'arc',
            'ellipse',
            'rect',
            'fill',
            'stroke',
            'clip',
            'translate',
            'scale',
            'rotate',
            'setLineDash',
          ].includes(prop)
        ) {
          return () => {
            previewCalls++;
          };
        }
        return undefined;
      },
      set() {
        return true;
      },
    }
  ) as unknown as CanvasRenderingContext2D;

  const sampleMap = generateProceduralMap({
    size: 'medium',
    archetype: 'canal_crossing',
    blockingFreedom: 'mixed',
    waterStyle: 'river_bridges',
    coverDensity: 'heavy',
    seed: 1337,
  });
  for (const theme of THEME_LIST) {
    const before = previewCalls;
    renderGeneratedMapPreview(mockCtx, sampleMap, theme.canvas, 440, 275);
    assert.ok(previewCalls > before, `Preview should issue draw calls for theme ${theme.id}`);
  }
  assert.equal(
    previewTexts.filter((t) => t.trim().toUpperCase() === 'LOS').length,
    0,
    'Generated map preview must never render literal "LOS" text'
  );

  // Explicit verification for user seed SF2-LP4BLRLB-871CE5
  const userSeedCode = 'SF2-LP4BLRLB-871CE5';
  const parsedUserSeed = parseMapSeedCode(userSeedCode);
  assert.ok(parsedUserSeed && parsedUserSeed.kind === 'full', 'User seed must parse as full SF2 config');
  const userMap = generateMapFromSeedCode(userSeedCode);
  const userVal = validateGeneratedLevel(userMap, parsedUserSeed.options);
  assert.equal(userVal.valid, true, `User seed ${userSeedCode} failed validation: ${userVal.errors.join('; ')}`);
  assert.equal(userMap.mapSize, 'large');
  assert.equal(userMap.nodes.filter((n) => n.kind === 'spawn').length, 4);
  const userNodeMap = new Map(userMap.nodes.map((n) => [n.id, n]));
  for (const e of userMap.edges) {
    const na = userNodeMap.get(e.from)!;
    const nb = userNodeMap.get(e.to)!;
    const adx = Math.abs(nb.x - na.x);
    const ady = Math.abs(nb.y - na.y);
    assert.ok(
      adx < 0.05 || ady < 0.05 || Math.abs(adx - ady) < 0.05,
      `User seed edge ${e.id} skewed: (${adx.toFixed(1)}, ${ady.toFixed(1)})`
    );
  }
  // Preview fit-to-bounds on mobile (300x188) and desktop (520x325)
  for (const box of [
    { w: 300, h: 188 },
    { w: 520, h: 325 },
  ]) {
    const fit = computePreviewFitTransform(userMap, box.w, box.h, 12);
    const sxMin = fit.offsetX + fit.minX * fit.scale;
    const sxMax = fit.offsetX + fit.maxX * fit.scale;
    const syMin = fit.offsetY + fit.minY * fit.scale;
    const syMax = fit.offsetY + fit.maxY * fit.scale;
    assert.ok(sxMin >= -0.5 && sxMax <= box.w + 0.5, `Preview X clipped on ${box.w}x${box.h}`);
    assert.ok(syMin >= -0.5 && syMax <= box.h + 0.5, `Preview Y clipped on ${box.w}x${box.h}`);
  }

  // 7. Progression: generated map banks biomass ONLY (no stars, high scores, or theme unlocks)
  const baseSave = createDefaultSave();
  const prevStars = JSON.stringify(baseSave.levelStars);
  const prevScores = JSON.stringify(baseSave.highScores);
  const prevThemes = JSON.stringify(baseSave.unlockedThemes);
  const prevBank = baseSave.biomassBank;
  const result = recordRunCompletion(baseSave, {
    level: sampleMap,
    mode: 'normal',
    victory: true,
    baseHp: sampleMap.baseHp,
    maxBaseHp: sampleMap.baseHp,
    elapsedSeconds: 90,
    waveReached: sampleMap.waves.length,
    kills: 240,
    biomassEarned: 185,
    peakSwarm: 30,
  });
  assert.equal(result.nextSave.biomassBank, prevBank + 185);
  assert.equal(result.newStarsCount, 0);
  assert.equal(result.isPersonalBest, false);
  assert.equal(result.highScoreRank, null);
  assert.deepEqual(result.newlyUnlockedThemes, []);
  assert.equal(JSON.stringify(result.nextSave.levelStars), prevStars);
  assert.equal(JSON.stringify(result.nextSave.highScores), prevScores);
  assert.equal(JSON.stringify(result.nextSave.unlockedThemes), prevThemes);
});

test('v0.10.0-alpha 12 Colour Themes (Sectors 1-10), Light Themes & Cosmetic Packs', () => {
  // Every Sector 1..10 unlocks its own unique theme ID
  assert.equal(THEME_LIST.length, 12);
  const sectorThemeIds = new Set<string>();
  for (let i = 1; i <= 10; i++) {
    const id = `lvl_${i}`;
    const reward = getSectorThemeReward(id);
    assert.ok(reward, `Missing theme reward for ${id}`);
    assert.equal(isThemeId(reward), true);
    assert.equal(sectorThemeIds.has(reward!), false, `Duplicate theme reward ${reward}`);
    sectorThemeIds.add(reward!);
  }
  assert.equal(sectorThemeIds.size, 10);

  // Light themes flagged properly for UI contrast
  assert.equal(getThemePalette('daylight').isLight, true);
  assert.equal(getThemePalette('sandstorm-tan').isLight, true);
  assert.equal(getThemePalette('solar-paper').isLight, true);
  assert.equal(THEME_LIST.filter((t) => t.isLight).length, 3);

  // Clearing Sector 10 grants Obsidian Gold retroactively on migration
  const migratedAll = migrateSaveData({
    version: SAVE_SCHEMA_VERSION,
    levelStars: Object.fromEntries(
      LEVEL_DEFS.map((l) => [
        l.id,
        { normalClear: true, perfectHp: false, speedClear: false, hardcoreClear: false, endlessStar: false },
      ])
    ),
    settings: { ...DEFAULT_GAME_SETTINGS, theme: 'obsidian-gold' },
  });
  assert.equal(getUnlockedThemes(migratedAll).length, 12);
  assert.equal(migratedAll.settings?.theme, 'obsidian-gold');

  // Turret (2), Effect (3 with 15 particle slots), Enemy (2 with 9 slots)
  assert.equal(TURRET_SPRITE_PACKS.length, 2);
  assert.equal(EFFECT_PACKS.length, 3);
  assert.equal(ENEMY_SPRITE_PACKS.length, 2);
  for (const fx of EFFECT_PACKS) {
    assert.equal(fx.particlePalette.length, 21);
    assert.equal(fx.flameConeStops.length, 3);
  }
  for (const ep of ENEMY_SPRITE_PACKS) {
    assert.equal(ep.colorsByCode.length, ENEMY_DEFS.length);
  }
  assert.deepEqual(
    sanitizeEquippedCosmetics({ turretPack: 'bad', effectPack: 'bad', enemyPack: 'bad' }),
    {
      turretPack: 'default',
      colourSet: 'theme-adaptive',
      effectPack: 'default',
      enemyPack: 'default',
    }
  );

  // Cosmetic pack updates preserve save cleanly & never alter turret bounds
  const withPacks = updateCosmeticsInSave(createDefaultSave(), {
    turretPack: 'carbon-ops',
    effectPack: 'plasma-cyan',
    enemyPack: 'cyber-swarm',
  });
  assert.equal(withPacks.cosmetics?.turretPack, 'carbon-ops');
  assert.equal(withPacks.cosmetics?.effectPack, 'plasma-cyan');
  assert.equal(withPacks.cosmetics?.enemyPack, 'cyber-swarm');
  for (const t of TOWER_DEFS) {
    assert.ok(getTowerVisualBoundsRadius(t.archetype, 3, 5) <= t.footprintRadius);
  }
});

test('v0.10.0-alpha Account Profile, 16 Avatars, Cosmetic XP (Zero Combat Bonus) & Local-First Cloud Save', async () => {
  // Username sanitization & persistent #ID tag
  assert.equal(sanitizeUsername('   Alpha!! @Cmdr  '), 'Alpha Cmdr');
  assert.equal(sanitizeUsername('   '), 'Commander');
  const fresh = createDefaultSave();
  const profile = sanitizeAccountProfile(fresh.account);
  assert.match(profile.discriminator, /^\d{4}$/);
  assert.equal(formatPlayerTag({ username: 'Nova', discriminator: '4821' }), 'Nova#4821');

  // 10 default + 6 unlockable avatars
  assert.equal(AVATAR_DEFS.length, 16);
  assert.equal(AVATAR_DEFS.filter((a) => a.unlockType === 'default').length, 10);
  assert.equal(AVATAR_DEFS.filter((a) => a.unlockType !== 'default').length, 6);
  assert.equal(getUnlockedAvatars(fresh).length, 10);

  // Admin Mode non-destructively unlocks all 16 avatars
  assert.equal(getEffectiveUnlockedAvatars(fresh, true).length, 16);
  assert.equal(isEffectiveAvatarUnlocked(fresh, 'avatar_sector10', true), true);
  assert.equal(isEffectiveAvatarUnlocked(fresh, 'avatar_sector10', false), false);

  // Locked avatar cannot be equipped in normal mode
  const blockedAvatar = updateAccountProfileInSave(fresh, { avatarId: 'avatar_sector10' }, false);
  assert.equal(blockedAvatar.account?.avatarId, DEFAULT_AVATAR_ID);

  // Victory awards XP, unlocks Sector 1 + Perfect HP avatars, and can trigger level-up
  const xpReward = computeRunXpReward({
    victory: true,
    mode: 'hardcore',
    waveReached: 8,
    kills: 400,
    newStarsCount: 3,
    perfectHp: true,
    speedClear: true,
  });
  assert.ok(xpReward >= 500);

  const runRes = recordRunCompletion(fresh, {
    level: LEVEL_DEFS[0],
    mode: 'normal',
    victory: true,
    baseHp: 20,
    maxBaseHp: 20,
    elapsedSeconds: 85,
    waveReached: LEVEL_DEFS[0].waves.length,
    kills: 300,
    biomassEarned: 800,
    peakSwarm: 90,
  });
  assert.ok(runRes.xpEarned > 0);
  assert.ok(runRes.leveledUp);
  assert.ok(runRes.accountLevelAfter > runRes.accountLevelBefore);
  assert.ok(runRes.newlyUnlockedAvatars.includes('avatar_sector1'));
  assert.ok(runRes.newlyUnlockedAvatars.includes('avatar_perfect'));

  // Reset preserves username + discriminator while resetting XP and clamping locked avatars
  const named = updateAccountProfileInSave(
    { ...runRes.nextSave, account: { ...runRes.nextSave.account!, xp: 999999, avatarId: 'avatar_sector1' } },
    { username: 'Valkyrie' },
    false
  );
  const wiped = resetProgressPreservingSettings(named);
  assert.equal(wiped.account?.username, 'Valkyrie');
  assert.equal(wiped.account?.discriminator, named.account?.discriminator);
  assert.equal(wiped.account?.xp, 0);
  assert.equal(wiped.account?.avatarId, DEFAULT_AVATAR_ID);

  // STRICT GUARANTEE: Account Level 1 vs Account Level 50 has ZERO gameplay stat bonuses
  const lvl1Save = { ...fresh, account: { ...profile, xp: 0 } };
  const lvl50Save = { ...fresh, account: { ...profile, xp: 500000 } };
  assert.ok(getAccountLevelInfo(lvl50Save.account.xp).level >= 25);
  assert.deepEqual(computePlayerModifiers(lvl1Save), computePlayerModifiers(lvl50Save));
  const mods1 = computePlayerModifiers(lvl1Save);
  const mods50 = computePlayerModifiers(lvl50Save);
  for (const t of TOWER_DEFS) {
    assert.deepEqual(
      resolveTowerCombatStats(t, { damage: 1, fireRate: 1, coreStat: 1, uniquePerk: 0 }, mods1),
      resolveTowerCombatStats(t, { damage: 1, fireRate: 1, coreStat: 1, uniquePerk: 0 }, mods50)
    );
  }

  // Local-First Cloud Save framework: local works; Google & Apple resolve cleanly with zero errors
  const cloud = new CloudSaveManager();
  assert.equal(cloud.listProviderMeta().length, 3);
  const localSync = await cloud.syncNow(named);
  assert.equal(localSync.ok, true);
  assert.equal(localSync.status, 'local_only');
  const googleRes = await cloud.requestSignIn('google');
  assert.equal(googleRes.ok, false);
  assert.equal(googleRes.status, 'local_only');
  const appleRes = await cloud.requestSignIn('apple');
  assert.equal(appleRes.ok, false);
  assert.equal(appleRes.status, 'local_only');
});

test('v0.11.0-alpha Dynamic Data-Driven Manual, 12 All-Turret Synergies, Conductive Surge & Strict Unlock-Aware Filtering', () => {
  // 1. Every turret in TOWER_DEFS defines central manual metadata and participates in >= 2 synergies
  const branchIds = new Set(BARRICADE_BRANCHES.map((b) => b.id));
  for (const tower of TOWER_DEFS) {
    assert.ok(tower.manual, `${tower.id} must define central manual metadata on TOWER_DEFS`);
    assert.ok(tower.manual!.placementTip.trim().length > 15, `${tower.id} placementTip empty`);
    assert.ok(tower.manual!.strength.trim().length > 15, `${tower.id} strength empty`);
    assert.ok(tower.manual!.weakness.trim().length > 15, `${tower.id} weakness empty`);

    const towerSynergies = getSynergiesForTower(tower.id);
    assert.ok(
      towerSynergies.length >= 2,
      `${tower.id} must participate in >= 2 synergies (got ${towerSynergies.length})`
    );
  }

  // 2. Every synergy references valid turret IDs and optional barricade branches
  assert.equal(COMBINED_ARMS_SYNERGIES.length, 20);
  assert.equal(Object.keys(SYNERGY_BY_ID).length, 20);
  for (const syn of COMBINED_ARMS_SYNERGIES) {
    assert.ok(syn.requiredTowerIds.length >= 2);
    for (const reqId of syn.requiredTowerIds) {
      assert.ok(TOWER_BY_ID[reqId], `Synergy ${syn.id} references unknown tower ${reqId}`);
    }
    for (const bId of syn.barricadeBranchIds ?? []) {
      assert.ok(branchIds.has(bId), `Synergy ${syn.id} references unknown barricade branch ${bId}`);
    }
    assert.ok(syn.shortSummary.trim().length > 10);
    assert.ok(syn.summary.trim().length > 20);
    assert.ok(syn.tacticalNote.trim().length > 20);
  }

  // 3. Strict Synergy Unlock Rule: reveals ONLY when ALL required turrets are unlocked (or Admin Mode)
  const freshSave = createDefaultSave();
  // Starter unlocked towers: vulcan, pyro, gunboat, barricade -> only funnel_inferno (pyro + barricade) has all required towers
  const starterUnlocked = getUnlockedSynergies(freshSave.unlockedTowers, false);
  assert.deepEqual(
    starterUnlocked.map((s) => s.id),
    ['funnel_inferno']
  );
  assert.equal(getUnlockedSynergiesForTower('vulcan', freshSave.unlockedTowers, false).length, 0);
  assert.equal(getUnlockedSynergiesForTower('pyro', freshSave.unlockedTowers, false).length, 1);
  assert.equal(
    getMissingTowerCountForSynergy(SYNERGY_BY_ID.high_ground_shredder, freshSave.unlockedTowers, false),
    2
  );

  // Partial unlock of a 3-turret synergy (barricade + radar unlocked, flak still locked) stays strictly CLASSIFIED
  const partialTowers = [...freshSave.unlockedTowers, 'radar'];
  assert.equal(
    isSynergyUnlocked(SYNERGY_BY_ID.high_ground_shredder, partialTowers, false),
    false
  );
  assert.equal(
    getMissingTowerCountForSynergy(SYNERGY_BY_ID.high_ground_shredder, partialTowers, false),
    1
  );
  const fullKillBoxTowers = [...partialTowers, 'flak'];
  assert.equal(
    isSynergyUnlocked(SYNERGY_BY_ID.high_ground_shredder, fullKillBoxTowers, false),
    true
  );

  // Admin Mode reveals all 20 synergies without mutating save
  assert.equal(getUnlockedSynergies(freshSave.unlockedTowers, true).length, 20);

  // 4. Conductive Surge live engine math (+20% Tesla chain damage on chilled/slowed targets)
  assert.equal(CONDUCTIVE_SURGE_SLOW_AMP, 0.2);
  assert.equal(canTriggerConductiveSurge(0), false);
  assert.equal(canTriggerConductiveSurge(1.2), true);
  assert.equal(computeConductiveSurgeDamage(50, 0), 50);
  assert.equal(computeConductiveSurgeDamage(50, 1.5), 60);

  // 5. Dynamic Manual Basics sections strictly omit locked turret links & names on a starter profile
  const starterGuide = buildDynamicManualGuideSections(freshSave.unlockedTowers, false);
  assert.equal(starterGuide.length, 6);
  const starterLinkItemIds = starterGuide
    .flatMap((c) => c.quickLinks)
    .map((ql) => ql.target.itemId)
    .filter(Boolean) as string[];
  for (const itemId of starterLinkItemIds) {
    assert.ok(
      freshSave.unlockedTowers.includes(itemId),
      `Starter guide leaked quick-link to locked tower ${itemId}`
    );
  }
  const lockedNames = TOWER_DEFS.filter((t) => !freshSave.unlockedTowers.includes(t.id)).map(
    (t) => t.name
  );
  const starterGuideSerialized = JSON.stringify(starterGuide);
  for (const lockedName of lockedNames) {
    assert.equal(
      starterGuideSerialized.includes(lockedName),
      false,
      `Starter guide leaked locked turret name "${lockedName}"`
    );
  }
  const barricadesCard = starterGuide.find((c) => c.id === 'barricades');
  assert.ok(barricadesCard);
  assert.equal(barricadesCard!.quickLinks.length, 4);

  // Admin Mode reveals unlocked quick-links across guide cards
  const adminGuide = buildDynamicManualGuideSections(freshSave.unlockedTowers, true);
  const adminLinkIds = new Set(
    adminGuide.flatMap((c) => c.quickLinks).map((ql) => ql.target.itemId)
  );
  assert.ok(adminLinkIds.has('railgun'));
  assert.ok(adminLinkIds.has('mortar'));
  assert.ok(adminLinkIds.has('radar'));
});

test('Barricade Setup & Dead-End Pruner: zero dead-end stubs, hard-capped slot allowance, empty pre-placed slots, and dynamic soft-lock prevention', () => {
  const freshSeeds: Array<{
    label: string;
    options: Parameters<typeof generateProceduralMap>[0];
  }> = [
    {
      label: 'Medium Open Split Fork',
      options: {
        size: 'medium',
        archetype: 'split_fork',
        blockingFreedom: 'open',
        spawnCount: 2,
        twistiness: 'balanced',
        waterStyle: 'river_bridges',
        coverDensity: 'light',
        seed: 24680,
      },
    },
    {
      label: 'Small Mixed Serpent',
      options: {
        size: 'small',
        archetype: 'serpent',
        blockingFreedom: 'mixed',
        spawnCount: 2,
        twistiness: 'winding',
        waterStyle: 'none',
        coverDensity: 'light',
        seed: 91337,
      },
    },
    {
      label: 'Large Locked Canal Crossing',
      options: {
        size: 'large',
        archetype: 'canal_crossing',
        blockingFreedom: 'locked',
        spawnCount: 3,
        twistiness: 'balanced',
        waterStyle: 'canals',
        coverDensity: 'heavy',
        seed: 55123,
      },
    },
  ];

  const maps = [
    {
      label: 'SF2-LP4BLRLB-871CE5',
      preset: 'locked' as const,
      level: generateMapFromSeedCode('SF2-LP4BLRLB-871CE5'),
    },
    ...freshSeeds.map((entry) => ({
      label: entry.label,
      preset: (entry.options.blockingFreedom ?? 'open') as 'open' | 'mixed' | 'locked',
      level: generateProceduralMap(entry.options),
    })),
  ];

  for (const { label, preset, level } of maps) {
    // 1. Zero dead-end stubs or dangling branches
    const deadEnds = findDeadEndIssues(level);
    assert.deepEqual(
      deadEnds,
      [],
      `${label} (${level.generatorSeedCode}) has dead-end issues: ${deadEnds.join('; ')}`
    );

    // 2. Generated maps start with 0 pre-placed barricade slots (player chooses in Barricade Setup)
    assert.equal(
      level.barricadeSlots.length,
      0,
      `${label} should leave barricadeSlots empty for Barricade Setup phase`
    );

    // 3. Hard-capped slot allowance never exceeds safely blockable segments
    const stats = computeSafeBarricadeAllowance(level, preset);
    const allowance = level.barricadeSlotAllowance ?? 0;
    assert.equal(allowance, stats.allowance, `${label} allowance mismatch`);
    assert.ok(allowance >= 1, `${label} allowance must be >= 1`);
    assert.ok(
      allowance <= stats.maxSafeSimultaneous,
      `${label} allowance (${allowance}) exceeded maxSafeSimultaneous (${stats.maxSafeSimultaneous})`
    );
    assert.ok(
      allowance <= stats.singleSafeEdgeIds.length,
      `${label} allowance (${allowance}) exceeded singleSafeEdgeIds (${stats.singleSafeEdgeIds.length})`
    );

    // 4. Greedy player placement up to allowance succeeds without soft-locking any spawn
    const graph = compileLevelGraph(level);
    const chosen = new Set<string>();
    for (const eid of stats.singleSafeEdgeIds) {
      if (chosen.size >= allowance) break;
      const check = validateBarricadePlacement(graph, chosen, [eid]);
      if (check.valid) {
        chosen.add(eid);
      }
    }
    assert.equal(
      chosen.size,
      allowance,
      `${label} should allow placing all ${allowance} barricade slots without soft-locking`
    );
    const finalRoute = computeRouteTable(graph, chosen);
    assert.equal(
      finalRoute.allSpawnsConnected,
      true,
      `${label} must keep all spawns connected after placing ${allowance} slots`
    );

    // 5. Attempting to seal off all remaining routes from a spawn is dynamically rejected
    const baseEdges = graph.edges.filter((e) =>
      graph.baseNodeIndices.includes(e.fromIdx) || graph.baseNodeIndices.includes(e.toIdx)
    );
    if (baseEdges.length > 0) {
      const sealCheck = validateBarricadePlacement(
        graph,
        new Set(),
        baseEdges.map((e) => e.id)
      );
      assert.equal(
        sealCheck.valid,
        false,
        `${label} must reject sealing every route into the base`
      );
    }
  }
});

test('v0.11.1-alpha Sprint 1: 1-8 Hotkey Guardrails, Manual Controls Sync, Tightened 70-85% Core Hitboxes, 48px+ Mobile Touch Padding & DEBUG_HITBOXES Migration', () => {
  // 1. Number hotkeys 1..8 map cleanly (including Shift + Digit1..Digit8) while 0/9/letters return -1
  for (let s = 1; s <= 8; s++) {
    assert.equal(resolveBuildSlotHotkeyIndex(String(s), `Digit${s}`), s - 1);
    assert.equal(resolveBuildSlotHotkeyIndex('!', `Digit${s}`), s - 1);
  }
  assert.equal(resolveBuildSlotHotkeyIndex('9', 'Digit9'), -1);
  assert.equal(resolveBuildSlotHotkeyIndex('0', 'Digit0'), -1);
  assert.equal(resolveBuildSlotHotkeyIndex('w', 'KeyW'), -1);

  // 2. Strict modal / input / seed / settings guardrail blocks hotkeys whenever typing or a modal is open
  const activeMatchBase = {
    screen: 'playing' as const,
    activeOverlay: 'none',
    upgradeSheetOpen: false,
    hasActiveIntelAlert: false,
    isBarricadeSetupPhase: false,
    isResetDraining: false,
    targetTagName: 'BODY',
    targetRole: null,
    isTargetContentEditable: false,
    isInsideModalDialog: false,
  };
  assert.equal(shouldIgnoreGameplayHotkey(activeMatchBase), false);
  assert.equal(shouldIgnoreGameplayHotkey({ ...activeMatchBase, screen: 'paused' }), false);
  assert.equal(shouldIgnoreGameplayHotkey({ ...activeMatchBase, targetTagName: 'INPUT' }), true);
  assert.equal(shouldIgnoreGameplayHotkey({ ...activeMatchBase, targetTagName: 'TEXTAREA' }), true);
  assert.equal(shouldIgnoreGameplayHotkey({ ...activeMatchBase, targetRole: 'textbox' }), true);
  assert.equal(shouldIgnoreGameplayHotkey({ ...activeMatchBase, isTargetContentEditable: true }), true);
  assert.equal(shouldIgnoreGameplayHotkey({ ...activeMatchBase, isInsideModalDialog: true }), true);
  assert.equal(shouldIgnoreGameplayHotkey({ ...activeMatchBase, activeOverlay: 'settings' }), true);
  assert.equal(shouldIgnoreGameplayHotkey({ ...activeMatchBase, activeOverlay: 'map_generator' }), true);
  assert.equal(shouldIgnoreGameplayHotkey({ ...activeMatchBase, upgradeSheetOpen: true }), true);
  assert.equal(shouldIgnoreGameplayHotkey({ ...activeMatchBase, hasActiveIntelAlert: true }), true);
  assert.equal(shouldIgnoreGameplayHotkey({ ...activeMatchBase, isBarricadeSetupPhase: true }), true);
  assert.equal(shouldIgnoreGameplayHotkey({ ...activeMatchBase, screen: 'title' }), true);
  assert.equal(shouldIgnoreGameplayHotkey({ ...activeMatchBase, ctrlKey: true }), true);

  // 3. Field Manual automatically syncs PC_CONTROL_BINDINGS into the 01 Deployment & Controls card
  const guide = buildDynamicManualGuideSections(createDefaultSave().unlockedTowers, false);
  const controlsCard = guide.find((c) => c.id === 'placement');
  assert.ok(controlsCard && controlsCard.highlights);
  assert.equal(controlsCard!.highlights!.length, PC_CONTROL_BINDINGS.length);
  const serializedControls = JSON.stringify(controlsCard);
  assert.ok(serializedControls.includes('1 – 8'));
  assert.ok(serializedControls.includes('xMULTI'));
  assert.ok(serializedControls.includes('Right-Click / Esc'));

  // 4. All combat/collision hitboxes sit strictly inside the 70-85% visible sprite core band
  for (const scale of [
    ENEMY_COMBAT_HITBOX_SCALE,
    TOWER_COLLISION_HITBOX_SCALE,
    BARRICADE_COLLISION_HITBOX_SCALE,
    PROJECTILE_HITBOX_CORE_SCALE,
    PICKUP_HITBOX_CORE_SCALE,
  ]) {
    assert.ok(scale >= 0.7 && scale <= 0.85, `Hitbox scale ${scale} outside 70-85% band`);
  }

  for (const enemy of ENEMY_DEFS) {
    const coreR = getEnemyCombatHitboxRadius(enemy.radius);
    const ratio = coreR / enemy.radius;
    assert.ok(ratio >= 0.7 && ratio <= 0.85, `${enemy.id} hitbox ratio ${ratio} outside 70-85%`);
  }

  for (const tower of TOWER_DEFS) {
    const coreR = getTowerCollisionHitboxRadius(tower.footprintRadius);
    const ratio = coreR / tower.footprintRadius;
    assert.ok(ratio >= 0.7 && ratio <= 0.85, `${tower.id} collision ratio ${ratio} outside 70-85%`);
  }

  for (const branch of [null, 'spike_strip', 'slime_strip', 'turret_platform', 'spotlight']) {
    const box = getBarricadeHitboxBounds(branch);
    assert.ok(box.coreHalfW / box.visualHalfW >= 0.7 && box.coreHalfW / box.visualHalfW <= 0.85);
    assert.ok(box.coreHalfH / box.visualHalfH >= 0.7 && box.coreHalfH / box.visualHalfH <= 0.85);
  }
  assert.ok(
    LANE_HAZARD_CORE_HALF_WIDTH / LANE_HAZARD_VISUAL_HALF_WIDTH >= 0.7 &&
      LANE_HAZARD_CORE_HALF_WIDTH / LANE_HAZARD_VISUAL_HALF_WIDTH <= 0.85
  );

  for (const pKind of [PROJ_BULLET, PROJ_NAVAL_BULLET, PROJ_FLAK, PROJ_ACID, PROJ_MORTAR, PROJ_RAIL]) {
    const visR = getProjectileVisualRadius(pKind);
    const colR = getProjectileCollisionRadius(pKind);
    assert.ok(colR / visR >= 0.7 && colR / visR <= 0.85, `Projectile ${pKind} ratio out of band`);
  }

  const pickupR = getPickupCollisionHitboxRadius(10);
  assert.ok(pickupR / 10 >= 0.7 && pickupR / 10 <= 0.85);

  // 5. Mobile touch-tap padding stays generous (>= 48px screen-space diameter across all zooms)
  assert.equal(MIN_MOBILE_TOUCH_TARGET_RADIUS_PX, 24);
  for (const zoom of [0.4, 0.75, 1.0, 1.5, 2.2]) {
    for (const tower of TOWER_DEFS) {
      const tapWorldR = getInteractiveTapRadiusWorld(tower.footprintRadius, zoom);
      const tapScreenDiameterPx = tapWorldR * zoom * 2;
      assert.ok(
        tapScreenDiameterPx >= 48 - 0.01,
        `${tower.id} at zoom ${zoom} had screen tap diameter ${tapScreenDiameterPx}px (< 48px)`
      );
    }
  }

  // 6. Safe localStorage migration for debugHitboxes
  assert.equal(DEFAULT_GAME_SETTINGS.debugHitboxes, false);
  assert.equal(sanitizeGameSettings({}).debugHitboxes, false);
  assert.equal(sanitizeGameSettings({ debugHitboxes: 'invalid' }).debugHitboxes, false);
  assert.equal(sanitizeGameSettings({ debugHitboxes: true }).debugHitboxes, true);
});

test('v0.11.2-alpha P0 Hotfixes: Turret Muzzle Alignment, Single Rotation, Water Shoreline Parity, Pyro Burn-Refresh & Track A Scaling, Boss Warning Audio', () => {
  // 1. Muzzle tips: positive inside footprint for all 7 barrel/nozzle turrets, 0 for omni/barricade
  for (const id of ['vulcan', 'pyro', 'gunboat', 'railgun', 'mortar', 'acid', 'flak'] as const) {
    const def = TOWER_BY_ID[id];
    const tip = getTowerMuzzleTipDist(def.archetype, def.footprintRadius);
    assert.ok(tip > 10 && tip < def.footprintRadius, `${id} muzzle tip ${tip} out of bounds`);
  }
  for (const id of ['cryo', 'tesla', 'radar', 'barricade'] as const) {
    const def = TOWER_BY_ID[id];
    assert.equal(getTowerMuzzleTipDist(def.archetype, def.footprintRadius), 0, `${id} must have 0 muzzle tip`);
  }

  // Verify acid, radar, and flak rotate EXACTLY ONCE by opts.angle (no 2x backwards-firing bug)
  for (const id of ['flak', 'acid', 'radar'] as const) {
    const rotatedAngles: number[] = [];
    const mockCtx = {
      save() {},
      restore() {},
      translate() {},
      rotate(a: number) {
        rotatedAngles.push(a);
      },
      scale() {},
      beginPath() {},
      closePath() {},
      moveTo() {},
      lineTo() {},
      arc() {},
      roundRect() {},
      fill() {},
      stroke() {},
      fillRect() {},
      strokeRect() {},
      clip() {},
      setLineDash() {},
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      globalAlpha: 1,
    } as unknown as CanvasRenderingContext2D;

    const testAngle = 1.234;
    renderTowerSilhouette(mockCtx, {
      x: 0,
      y: 0,
      towerId: id,
      angle: testAngle,
      visualTime: 0,
      perkRank: 0,
    });
    const totalAimRot = rotatedAngles.reduce((sum, a) => sum + a, 0);
    assert.ok(
      Math.abs(totalAimRot - testAngle) < 0.0001,
      `${id} rotated total ${totalAimRot} rad instead of ${testAngle} rad`
    );
  }

  // 2. Water shoreline polygon parity across all 10 sectors
  const gunboat = TOWER_BY_ID.gunboat;
  for (const level of LEVEL_DEFS) {
    for (const wz of level.waterZones) {
      const poly = getWaterZoneShorelinePolygon(wz, 1000, 620, 0);
      assert.ok(poly.pts.length >= 6, `${level.id}/${wz.id} shoreline polygon too sparse`);
      const c =
        wz.shape.kind === 'rect'
          ? { x: wz.shape.x + wz.shape.width * 0.5, y: wz.shape.y + wz.shape.height * 0.5 }
          : wz.shape.kind === 'circle'
            ? { x: wz.shape.x, y: wz.shape.y }
            : { x: wz.shape.points[0].x, y: wz.shape.points[0].y };
      assert.equal(
        isCircleInsideAnyWater(c.x, c.y, Math.min(gunboat.footprintRadius, 22), [wz], 1000, 620) ||
          doesCircleOverlapAnyWater(c.x, c.y, 2, [wz], 1000, 620),
        true,
        `${level.id}/${wz.id} center must count as water`
      );
    }
  }
  // Curved pond rect corner outside the shoreline must NOT falsely flag as water for a tiny probe
  const pondCornerTest = {
    id: 'test_pond',
    label: 'Pond',
    shape: { kind: 'rect' as const, x: 100, y: 100, width: 140, height: 100 },
  };
  assert.equal(
    doesCircleOverlapAnyWater(101, 101, 1, [pondCornerTest], 1000, 620),
    false,
    'Rounded pond corner outside painted shoreline must not count as water'
  );
  assert.equal(
    isCircleInsideAnyWater(170, 150, 22, [pondCornerTest], 1000, 620),
    true,
    'Rounded pond center must fit a Gunboat'
  );

  // 3. Pyro Track A Burn DPS scaling + burn-refresh rework (zero repeated direct shotgun hits)
  const pyroDef = TOWER_BY_ID.pyro;
  const baseMods = computePlayerModifiers(createDefaultSave());
  const pyroRank1 = resolveTowerCombatStats(pyroDef, { damage: 1, fireRate: 1, coreStat: 1, uniquePerk: 0 }, baseMods);
  const pyroRank3A = resolveTowerCombatStats(pyroDef, { damage: 3, fireRate: 1, coreStat: 1, uniquePerk: 0 }, baseMods);
  assert.ok(
    pyroRank3A.burnDps > pyroRank1.burnDps * 2.0,
    `Pyro Track A should scale burnDps (${pyroRank1.burnDps} -> ${pyroRank3A.burnDps})`
  );

  const firstHit = resolvePyroContactEffect({
    wasBurning: false,
    initialDamage: 17,
    burnDps: 25,
    burnDuration: 2.6,
    burnResistance: 0,
  });
  assert.equal(firstHit.applyBurn, true);
  assert.equal(firstHit.directDamage, 17);
  assert.equal(firstHit.effectiveBurnDps, 25);

  const refreshHit = resolvePyroContactEffect({
    wasBurning: true,
    initialDamage: 17,
    burnDps: 25,
    burnDuration: 2.6,
    burnResistance: 0,
  });
  assert.equal(refreshHit.applyBurn, true);
  assert.equal(refreshHit.directDamage, 0, 'Already-burning enemies must not take repeated direct shotgun damage');
  assert.equal(refreshHit.burnDuration, 2.6);

  const immuneHit = resolvePyroContactEffect({
    wasBurning: false,
    initialDamage: 17,
    burnDps: 25,
    burnDuration: 2.6,
    burnResistance: 1,
  });
  assert.equal(immuneHit.applyBurn, false);
  assert.equal(immuneHit.directDamage, 0);

  // 4. Boss warning audio executes cleanly with no AudioContext in headless Node
  const audio = new TacticalAudio(false);
  audio.playBossWarning();
  assert.equal(audio.hasContext(), false);
});

test('Soundtrack MP3 Wiring: All 25 OST Assets Exist, Track Routing, Equal-Power Crossfades & Layered Stinger Transitions', () => {
  // 1. All 20 continuous musicBus MP3s + 5 stingerBus MP3s exist in public/audio/ with expected loop flags
  assert.equal(Object.keys(MUSIC_TRACKS).length, 20);
  assert.equal(Object.keys(STINGER_TRACKS).length, 5);
  assert.equal(ALL_OST_ASSETS.length, 25);

  for (const def of ALL_OST_ASSETS) {
    assert.equal(def.src, `/audio/${def.id}.mp3`, `${def.id} path mismatch`);
    const diskPath = path.join(process.cwd(), 'public', def.src.slice(1));
    assert.equal(fs.existsSync(diskPath), true, `Missing soundtrack file: ${diskPath}`);
    assert.ok(
      fs.statSync(diskPath).size > 50_000,
      `Soundtrack file looks empty/truncated: ${diskPath}`
    );
  }

  // 2. Track routing covers Menu (M1), Prep/Pause (R3), Stages 1-3 (C1/C2/C3), Rooms (R1/R2), Bosses (B1-B3), Aftermath (M5)
  const base = {
    screen: 'playing' as const,
    mode: 'normal' as const,
    wave: 1,
    totalWaves: 8,
    isPrepPhase: false,
    isBarricadeSetupPhase: false,
    hasActiveBoss: false,
    hasBossWarning: false,
    levelId: 'lvl_4',
  };
  assert.equal(resolveMusicTrack({ ...base, screen: 'title' }), 'M1');
  assert.equal(resolveMusicTrack({ ...base, activeRoom: 'armory' }), 'R1');
  assert.equal(resolveMusicTrack({ ...base, activeRoom: 'black_market' }), 'R2');
  assert.equal(resolveMusicTrack({ ...base, isBarricadeSetupPhase: true, wave: 0 }), 'R3');
  assert.equal(resolveMusicTrack({ ...base, isPrepPhase: true, wave: 0 }), 'R3');
  assert.equal(resolveMusicTrack({ ...base, screen: 'paused', wave: 4 }), 'R3');
  assert.equal(resolveMusicTrack({ ...base, wave: 1 }), 'C1A');
  assert.equal(resolveMusicTrack({ ...base, wave: 2 }), 'C1A');
  assert.equal(resolveMusicTrack({ ...base, wave: 4 }), 'C2A');
  assert.equal(resolveMusicTrack({ ...base, wave: 5 }), 'C2A');
  assert.equal(resolveMusicTrack({ ...base, wave: 6 }), 'C3A');
  assert.equal(resolveMusicTrack({ ...base, wave: 7 }), 'C3A');
  assert.equal(resolveMusicTrack({ ...base, mode: 'hardcore', wave: 6 }), 'C3A');
  assert.equal(resolveMusicTrack({ ...base, mode: 'endless', wave: 6 }), 'C3A');
  assert.equal(resolveMusicTrack({ ...base, mode: 'hardcore', isPrepPhase: true, wave: 0 }), 'R3');
  assert.equal(resolveMusicTrack({ ...base, wave: 4, hasBossWarning: true }), 'B1');
  assert.equal(resolveMusicTrack({ ...base, wave: 8, hasActiveBoss: true }), 'B2');
  assert.equal(
    resolveMusicTrack({ ...base, levelId: 'lvl_10', wave: 10, totalWaves: 10, hasActiveBoss: true }),
    'B3'
  );
  assert.equal(resolveMusicTrack({ ...base, screen: 'victory', hasActiveBoss: true }), 'M5');
  assert.equal(resolveMusicTrack({ ...base, screen: 'defeat', wave: 6 }), 'M5');

  // 3. Equal-power crossfade curve stays constant power (fadeOut^2 + fadeIn^2 === 1)
  for (const t of [0, 0.15, 0.35, 0.5, 0.75, 1]) {
    const { fadeOut, fadeIn } = computeEqualPowerGains(t);
    const power = fadeOut * fadeOut + fadeIn * fadeIn;
    assert.ok(Math.abs(power - 1) < 1e-6, `Equal-power mismatch at t=${t}: ${power}`);
  }
  assert.equal(computeEqualPowerGains(0).fadeOut, 1);
  assert.equal(computeEqualPowerGains(0).fadeIn, 0);
  assert.ok(Math.abs(computeEqualPowerGains(1).fadeOut) < 1e-6);
  assert.equal(computeEqualPowerGains(1).fadeIn, 1);

  // 4. Transition timing windows match spec
  assert.ok(LOOP_CROSSFADE_MS >= 800 && LOOP_CROSSFADE_MS <= 1500);
  assert.ok(STINGER_DUCK_OUT_MS >= 150 && STINGER_DUCK_OUT_MS <= 600);
  assert.ok(STINGER_FADE_IN_MS >= 25 && STINGER_FADE_IN_MS <= 300);
  assert.ok(STINGER_OUTRO_CROSSFADE_MS >= 600 && STINGER_OUTRO_CROSSFADE_MS <= 1600);

  const tierPlan = getMusicTransitionPlan('C1A', 'C2A');
  assert.equal(tierPlan.fadeOutMs, OST_CROSSFADE_MS.combatTierEscalationCrossfadeMs);
  assert.equal(tierPlan.fadeInMs, OST_CROSSFADE_MS.combatTierEscalationCrossfadeMs);

  const pauseResumePlan = getMusicTransitionPlan('R3', 'C2A');
  assert.equal(pauseResumePlan.fadeOutMs, OST_CROSSFADE_MS.pausePrepCrossfadeMs);
  assert.equal(pauseResumePlan.rewindIncoming, false);

  // 5. Music volume = 0 never mutes gameplay/UI SFX; headless transitions never crash
  const audio = new TacticalAudio(false, 0.8, 0.7, 0);
  assert.equal(audio.getMusicVolume(), 0);
  assert.equal(audio.getGameplayVolume(), 0.8);
  assert.equal(audio.getUiVolume(), 0.7);
  audio.setMusicTrack('M1');
  assert.equal(audio.getCurrentMusicTrack(), 'M1');
  audio.setMusicTrack('B2');
  assert.equal(audio.getCurrentMusicTrack(), 'B2');
  audio.playVictory();
  assert.equal(audio.getCurrentMusicTrack(), 'M5');
  audio.setMusicTrack('R3');
  assert.equal(audio.getCurrentMusicTrack(), 'R3');
  audio.playDefeat();
  assert.equal(audio.getCurrentMusicTrack(), 'M5');
});

test('v0.11.4-alpha Audio & Settings QoL: Music/SFX/Mute Persistence, playSfx() Routing & Channel Independence', () => {
  // 1. 0% Music or 0% SFX and mute state persist faithfully through sanitizeGameSettings
  const musicZero = sanitizeGameSettings({
    musicVolume: 0,
    gameplayVolume: 0.75,
    uiVolume: 0.6,
    muted: false,
  });
  assert.equal(musicZero.musicVolume, 0);
  assert.equal(musicZero.gameplayVolume, 0.75);
  assert.equal(musicZero.uiVolume, 0.6);
  assert.equal(musicZero.muted, false);

  const sfxZero = sanitizeGameSettings({
    musicVolume: 0.85,
    gameplayVolume: 0,
    uiVolume: 0,
    muted: true,
  });
  assert.equal(sfxZero.musicVolume, 0.85);
  assert.equal(sfxZero.gameplayVolume, 0);
  assert.equal(sfxZero.uiVolume, 0);
  assert.equal(sfxZero.muted, true);

  // 2. Music=0 keeps SFX playable & SFX=0 keeps Music track playable (strict independence)
  const audioMusicOff = new TacticalAudio(false, 0.8, 0.7, 0);
  assert.equal(audioMusicOff.isMusicTrackPlayable('M1'), false);
  assert.equal(audioMusicOff.getGameplayVolume(), 0.8);
  assert.equal(audioMusicOff.getUiVolume(), 0.7);

  const audioSfxOff = new TacticalAudio(false, 0, 0, 0.65);
  assert.equal(audioSfxOff.getMusicVolume(), 0.65);
  assert.equal(audioSfxOff.getGameplayVolume(), 0);
  assert.equal(audioSfxOff.playSfx('/audio/loot_open.mp3'), false);

  // 3. Mute silences playSfx() cleanly and fails safely in headless Node
  const audioMuted = new TacticalAudio(true, 1, 1, 1);
  assert.equal(audioMuted.playSfx('/audio/loot_open.mp3'), false);
  assert.equal(audioMuted.isMusicTrackPlayable('M5'), false);
  assert.equal(audioMuted.isStingerPlayable('S1'), false);

  // 4. Headless playSfx returns false safely when Audio constructor is absent
  const audioHeadless = new TacticalAudio(false, 0.9, 0.8, 0.5);
  assert.equal(audioHeadless.playSfx('/audio/loot_open.mp3'), false);
  assert.equal(audioHeadless.playSfx(''), false);
});

test('v0.11.5-alpha Turret Clone Cost: Base + All Purchased Upgrades, Maxed 15/15, Discounts & Immutability', () => {
  const vulcan = TOWER_BY_ID.vulcan;
  const barricade = TOWER_BY_ID.barricade;
  assert.ok(vulcan && vulcan.tracks);
  assert.ok(barricade);

  // 1. Level 1 un-upgraded turret equals exact base build cost
  const baseRanks = createDefaultTrackRanks();
  assert.equal(computeTowerCloneCost(vulcan, baseRanks), vulcan.buildCost);

  // 2. Partial upgrades sum base + every bought stat tier + bought perk tier
  const partialRanks = {
    damage: 3, // tiers 2 & 3 bought (indexes 0, 1)
    fireRate: 2, // tier 2 bought (index 0)
    coreStat: 1,
    uniquePerk: 2, // perk tiers 1 & 2 bought (indexes 0, 1)
  };
  const snapshotBefore = { ...partialRanks };
  const expectedPartial =
    vulcan.buildCost +
    vulcan.tracks.damage.upgradeCosts[0] +
    vulcan.tracks.damage.upgradeCosts[1] +
    vulcan.tracks.fireRate.upgradeCosts[0] +
    vulcan.tracks.uniquePerk.tiers[0].cost +
    vulcan.tracks.uniquePerk.tiers[1].cost;
  assert.equal(computeTowerCloneCost(vulcan, partialRanks), expectedPartial);
  // Ensure helper never mutates input rank object
  assert.deepEqual(partialRanks, snapshotBefore);

  // 3. Maxed 15/15 turret includes all 12 stat upgrades + all 3 perk tiers
  const maxedRanks = {
    damage: MAX_STAT_TRACK_RANK,
    fireRate: MAX_STAT_TRACK_RANK,
    coreStat: MAX_STAT_TRACK_RANK,
    uniquePerk: MAX_PERK_TRACK_RANK,
  };
  const expectedMax =
    vulcan.buildCost +
    vulcan.tracks.damage.upgradeCosts.reduce((s, c) => s + c, 0) +
    vulcan.tracks.fireRate.upgradeCosts.reduce((s, c) => s + c, 0) +
    vulcan.tracks.coreStat.upgradeCosts.reduce((s, c) => s + c, 0) +
    vulcan.tracks.uniquePerk.tiers.reduce((s, t) => s + t.cost, 0);
  assert.equal(computeTowerCloneCost(vulcan, maxedRanks), expectedMax);

  // 4. Discounted baseBuildCost override applies accurately while preserving full upgrade costs
  const discountedBase = Math.max(1, vulcan.buildCost - 25);
  assert.equal(
    computeTowerCloneCost(vulcan, partialRanks, discountedBase),
    expectedPartial - (vulcan.buildCost - discountedBase)
  );

  // 5. Barricades (no combat tracks) return exact base cost safely
  assert.equal(computeTowerCloneCost(barricade, baseRanks), barricade.buildCost);
});

test('v0.11.6-alpha PC Single-Click Bypass: Strictly Desktop + Fine Pointer Only (Mobile Protected)', () => {
  // Only true when BOTH viewport is desktop AND pointer is fine (mouse / trackpad)
  assert.equal(shouldUsePcSingleClick(true, true), true);
  // Mobile touchscreens, tablets with coarse touch, and narrow viewports always keep two-stage confirm
  assert.equal(shouldUsePcSingleClick(false, false), false);
  assert.equal(shouldUsePcSingleClick(true, false), false);
  assert.equal(shouldUsePcSingleClick(false, true), false);
  // Headless / non-DOM environment safely defaults to false
  assert.equal(detectFinePointerDesktop(), false);
});

test('v0.11.7-alpha PC-Only Undo Stack: Max 2 Actions, Oldest Dropped, LIFO Pop & Sold-Turret Pruning', () => {
  assert.equal(MAX_UNDO_STACK_SIZE, 2);

  const a1: UndoActionEntry = {
    kind: 'place_tower',
    towerInstanceId: 1,
    towerName: 'Vulcan',
    cost: 60,
    isClone: false,
    mountedOnBarricadeId: null,
  };
  const a2: UndoActionEntry = {
    kind: 'upgrade_track',
    towerInstanceId: 1,
    towerName: 'Vulcan',
    cost: 45,
    trackId: 'damage',
    prevRank: 1,
    prevTotalInvested: 60,
  };
  const a3: UndoActionEntry = {
    kind: 'place_tower',
    towerInstanceId: 2,
    towerName: 'Cryo',
    cost: 120,
    isClone: true,
    mountedOnBarricadeId: null,
  };

  // 1. Pushing 3 actions strictly caps at 2 (oldest action dropped)
  let stack: UndoActionEntry[] = [];
  stack = pushUndoAction(stack, a1);
  assert.equal(stack.length, 1);
  stack = pushUndoAction(stack, a2);
  assert.equal(stack.length, 2);
  stack = pushUndoAction(stack, a3);
  assert.equal(stack.length, 2);
  assert.deepEqual(
    stack.map((e) => `${e.kind}:${e.towerInstanceId}`),
    ['upgrade_track:1', 'place_tower:2']
  );

  // 2. Pruning a sold turret drops only matching entries and never crashes
  const pruned = pruneUndoStackForRemovedTowers(stack, [1]);
  assert.equal(pruned.length, 1);
  assert.equal(pruned[0].towerInstanceId, 2);
  assert.equal(pruned[0].cost, 120);

  // 3. LIFO pop returns most recent entry first and safely handles empty stack
  const pop1 = popUndoAction(pruned);
  assert.equal(pop1.entry?.towerInstanceId, 2);
  assert.equal(pop1.entry?.cost, 120);
  assert.equal(pop1.remaining.length, 0);

  const popEmpty = popUndoAction(pop1.remaining);
  assert.equal(popEmpty.entry, null);
  assert.deepEqual(popEmpty.remaining, []);

  // 4. Pruning with unrelated IDs leaves stack intact
  assert.deepEqual(pruneUndoStackForRemovedTowers(stack, [999]), stack);
});

test('v0.11.8-alpha Guided 5-Round Bootcamp Tutorial: First-Time Gate, Safe Migration, Unlosable 5-Wave Map & Strict PC/Mobile Copy', () => {
  // 1. First-Time Gate & Admin Override
  const fresh = createDefaultSave();
  assert.equal(fresh.tutorialCompleted, false);
  assert.equal(isTutorialCompleted(fresh), false);
  assert.equal(areMainSectorsUnlocked(fresh, false), false);
  assert.equal(areMainSectorsUnlocked(fresh, true), true);

  const completed = completeTutorialInSave(fresh);
  assert.equal(completed.tutorialCompleted, true);
  assert.equal(isTutorialCompleted(completed), true);
  assert.equal(areMainSectorsUnlocked(completed, false), true);

  // 2. Safe localStorage Migration
  const migratedWithProgress = migrateSaveData({
    version: SAVE_SCHEMA_VERSION,
    biomassBank: 120,
  });
  assert.equal(migratedWithProgress.tutorialCompleted, true);

  const migratedEmpty = migrateSaveData({ version: SAVE_SCHEMA_VERSION });
  assert.equal(migratedEmpty.tutorialCompleted, false);

  const migratedExplicitFalse = migrateSaveData({
    version: SAVE_SCHEMA_VERSION,
    biomassBank: 120,
    tutorialCompleted: false,
  });
  assert.equal(migratedExplicitFalse.tutorialCompleted, false);

  const customCompleted = {
    ...completed,
    settings: {
      ...sanitizeGameSettings(completed.settings),
      musicVolume: 0.35,
    },
  };
  const resetAfterComplete = resetProgressPreservingSettings(customCompleted);
  assert.equal(resetAfterComplete.tutorialCompleted, false);
  assert.equal(resetAfterComplete.settings?.musicVolume, 0.35);

  // 3. Loaned Turrets & Bootcamp Run Completion
  const bootcampUnlocked = getMatchUnlockedTowers(fresh.unlockedTowers, true);
  for (const loanedId of BOOTCAMP_LOANED_TOWERS) {
    assert.ok(bootcampUnlocked.includes(loanedId));
  }
  assert.equal(fresh.unlockedTowers.includes('cryo'), false);
  assert.equal(
    getMatchUnlockedTowers(fresh.unlockedTowers, false).includes('cryo'),
    false
  );

  const runResult = recordRunCompletion(fresh, {
    level: BOOTCAMP_LEVEL_DEF,
    mode: 'normal',
    victory: true,
    baseHp: 20,
    maxBaseHp: 20,
    elapsedSeconds: 95,
    waveReached: 5,
    kills: 167,
    biomassEarned: 140,
    peakSwarm: 28,
  });
  assert.equal(runResult.nextSave.tutorialCompleted, true);
  assert.ok(runResult.nextSave.biomassBank >= 140);
  assert.ok(runResult.xpEarned > 0);
  assert.equal(getTotalEarnedStars(runResult.nextSave), 0);
  assert.equal(LEVEL_DEFS.length, 10);

  // 4. 5-Wave Map & Pad Geometry
  assert.equal(BOOTCAMP_LEVEL_DEF.id, BOOTCAMP_LEVEL_ID);
  assert.equal(BOOTCAMP_LEVEL_DEF.isTutorial, true);
  assert.equal(BOOTCAMP_LEVEL_DEF.waves.length, 5);
  assert.equal(BOOTCAMP_LEVEL_DEF.barricadeSlots.length, 0);

  const graph = compileLevelGraph(BOOTCAMP_LEVEL_DEF);
  const route = computeRouteTable(graph, new Set());
  assert.equal(route.allSpawnsConnected, true);

  const placedFootprints: Array<{ x: number; y: number; footprintRadius: number }> = [];
  for (const pad of BOOTCAMP_PADS) {
    const def = TOWER_BY_ID[pad.towerId];
    assert.ok(def, `Missing tower def for Bootcamp pad ${pad.id}`);
    const check = validateTowerPlacement(
      pad.x,
      pad.y,
      def.footprintRadius,
      def.placementType,
      BOOTCAMP_LEVEL_DEF,
      placedFootprints
    );
    assert.equal(
      check.valid,
      true,
      `Bootcamp pad ${pad.id} invalid: ${check.reason ?? 'unknown'}`
    );
    placedFootprints.push({
      x: pad.x,
      y: pad.y,
      footprintRadius: def.footprintRadius,
    });
  }

  // 5. Strict Device-Specific Spotlights & Concise Action-First Copy
  const mobileForbiddenInPc = [
    'Short-Hold',
    'Short-hold',
    'short-hold',
    'tap Confirm',
    'Tap Confirm',
    'bottom tray',
    'On mobile',
  ];
  const pcForbiddenInMobile = [
    'Ctrl+Z',
    'Shift+',
    'Shift +',
    'Right-Click',
    'hotkey',
    'single-click',
    'docked side panel',
    'press B',
    'press Esc',
    'press W',
    'press 1',
    'press 5',
  ];

  assert.equal(ALL_BOOTCAMP_STEP_IDS.length, 34);
  for (const stepId of ALL_BOOTCAMP_STEP_IDS) {
    const pcCopy = getBootcampStepCopy(stepId, 'pc');
    const pcText = `${pcCopy.title} ${pcCopy.body}`;
    assert.ok(
      pcCopy.title.length <= 28 && pcCopy.body.length <= 64,
      `PC prompt for ${stepId} should stay short and action-first: ${pcText}`
    );
    for (const phrase of mobileForbiddenInPc) {
      assert.equal(
        pcText.includes(phrase),
        false,
        `PC copy for ${stepId} leaked mobile term "${phrase}": ${pcText}`
      );
    }

    const mobileCopy = getBootcampStepCopy(stepId, 'mobile');
    const mobileText = `${mobileCopy.title} ${mobileCopy.body}`;
    assert.ok(
      mobileCopy.title.length <= 28 && mobileCopy.body.length <= 64,
      `Mobile prompt for ${stepId} should stay short and action-first: ${mobileText}`
    );
    for (const phrase of pcForbiddenInMobile) {
      assert.equal(
        mobileText.includes(phrase),
        false,
        `Mobile copy for ${stepId} leaked PC term "${phrase}": ${mobileText}`
      );
    }
  }

  // Strict action-driven step resolver progression across Rounds 1 -> 5 for both PC and Mobile
  const emptySummary = {
    placedCombatCount: 0,
    hasVulcan: false,
    hasUpgradedTurret: false,
    upgradedTurretCount: 0,
    clonesPlacedCount: 0,
    hasCryo: false,
  };
  const oneVulcanSummary = {
    ...emptySummary,
    placedCombatCount: 1,
    hasVulcan: true,
  };
  const upgradedSummary = {
    ...oneVulcanSummary,
    hasUpgradedTurret: true,
    upgradedTurretCount: 1,
  };
  const clonedSummary = {
    ...upgradedSummary,
    placedCombatCount: 2,
    upgradedTurretCount: 2,
    clonesPlacedCount: 1,
  };
  const synergySummary = {
    ...clonedSummary,
    placedCombatCount: 3,
    hasCryo: true,
  };

  for (const deviceMode of ['pc', 'mobile'] as const) {
    // Round 1 Field Manual Mini-Tour: Open Manual -> Turrets -> Synergies -> Enemies -> Close X
    const stepOpenManual = resolveBootcampTutorialStep({
      wave: 0,
      isPrepPhase: true,
      waitingBetweenWaves: false,
      tourStage: 0,
      manualTourStage: 0,
      activeModal: 'none',
      deviceMode,
      summary: emptySummary,
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(stepOpenManual.id, 'r1_open_manual');
    assert.equal(stepOpenManual.spotlightTestId, 'open-field-manual-btn');

    const stepManualTurrets = resolveBootcampTutorialStep({
      wave: 0,
      isPrepPhase: true,
      waitingBetweenWaves: false,
      tourStage: 0,
      manualTourStage: 0,
      activeModal: 'manual',
      deviceMode,
      summary: emptySummary,
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(stepManualTurrets.id, 'r1_manual_turrets');
    assert.equal(stepManualTurrets.spotlightTestId, 'manual-subtab-turrets');

    const stepManualSynergies = resolveBootcampTutorialStep({
      wave: 0,
      isPrepPhase: true,
      waitingBetweenWaves: false,
      tourStage: 0,
      manualTourStage: 1,
      activeModal: 'manual',
      deviceMode,
      summary: emptySummary,
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(stepManualSynergies.id, 'r1_manual_synergies');
    assert.equal(stepManualSynergies.spotlightTestId, 'manual-subtab-synergies');

    const stepManualEnemies = resolveBootcampTutorialStep({
      wave: 0,
      isPrepPhase: true,
      waitingBetweenWaves: false,
      tourStage: 0,
      manualTourStage: 2,
      activeModal: 'manual',
      deviceMode,
      summary: emptySummary,
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(stepManualEnemies.id, 'r1_manual_enemies');
    assert.equal(stepManualEnemies.spotlightTestId, 'manual-subtab-roster');

    const stepCloseManual = resolveBootcampTutorialStep({
      wave: 0,
      isPrepPhase: true,
      waitingBetweenWaves: false,
      tourStage: 0,
      manualTourStage: 3,
      activeModal: 'manual',
      deviceMode,
      summary: emptySummary,
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(stepCloseManual.id, 'r1_close_manual');
    assert.equal(stepCloseManual.spotlightTestId, 'close-field-manual-btn');

    // Round 1 Menu -> Settings Mini-Tour: Audio -> Themes -> Controls -> Close X
    const stepOpenMenu = resolveBootcampTutorialStep({
      wave: 0,
      isPrepPhase: true,
      waitingBetweenWaves: false,
      tourStage: 1,
      activeModal: 'none',
      deviceMode,
      summary: emptySummary,
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(stepOpenMenu.id, 'r1_open_menu');
    assert.equal(stepOpenMenu.spotlightTestId, 'open-sector-menu-btn');

    const stepOpenSettings = resolveBootcampTutorialStep({
      wave: 0,
      isPrepPhase: true,
      waitingBetweenWaves: false,
      tourStage: 1,
      activeModal: 'menu',
      deviceMode,
      summary: emptySummary,
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(stepOpenSettings.id, 'r1_open_settings');
    assert.equal(stepOpenSettings.spotlightTestId, 'pause-settings-btn');

    const stepSettingsAudio = resolveBootcampTutorialStep({
      wave: 0,
      isPrepPhase: true,
      waitingBetweenWaves: false,
      tourStage: 1,
      settingsTourStage: 0,
      activeModal: 'settings',
      deviceMode,
      summary: emptySummary,
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(stepSettingsAudio.id, 'r1_settings_audio');
    assert.equal(stepSettingsAudio.spotlightTestId, 'settings-section-audio');

    const stepSettingsTheme = resolveBootcampTutorialStep({
      wave: 0,
      isPrepPhase: true,
      waitingBetweenWaves: false,
      tourStage: 1,
      settingsTourStage: 1,
      activeModal: 'settings',
      deviceMode,
      summary: emptySummary,
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(stepSettingsTheme.id, 'r1_settings_theme');
    assert.equal(stepSettingsTheme.spotlightTestId, 'settings-section-themes');

    const stepSettingsControls = resolveBootcampTutorialStep({
      wave: 0,
      isPrepPhase: true,
      waitingBetweenWaves: false,
      tourStage: 1,
      settingsTourStage: 2,
      activeModal: 'settings',
      deviceMode,
      summary: emptySummary,
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(stepSettingsControls.id, 'r1_settings_controls');
    assert.equal(stepSettingsControls.spotlightTestId, 'settings-section-controls');

    const stepCloseSettings = resolveBootcampTutorialStep({
      wave: 0,
      isPrepPhase: true,
      waitingBetweenWaves: false,
      tourStage: 1,
      settingsTourStage: 3,
      activeModal: 'settings',
      deviceMode,
      summary: emptySummary,
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(stepCloseSettings.id, 'r1_close_settings');
    assert.equal(stepCloseSettings.spotlightTestId, 'close-settings-btn');

    // Round 1 Vulcan Selection & Placement
    assert.equal(
      resolveBootcampTutorialStep({
        wave: 0,
        isPrepPhase: true,
        waitingBetweenWaves: false,
        tourStage: 2,
        deviceMode,
        summary: emptySummary,
        hasPendingPlacement: false,
        hasInspectedTower: false,
        upgradeSheetOpen: false,
      }).id,
      'r1_select_vulcan'
    );
    assert.equal(
      resolveBootcampTutorialStep({
        wave: 0,
        isPrepPhase: true,
        waitingBetweenWaves: false,
        tourStage: 2,
        deviceMode,
        summary: emptySummary,
        hasPendingPlacement: true,
        pendingTowerId: 'vulcan',
        pendingPhase: 'dragging',
        hasInspectedTower: false,
        upgradeSheetOpen: false,
      }).id,
      'r1_place_vulcan'
    );
    if (deviceMode === 'mobile') {
      assert.equal(
        resolveBootcampTutorialStep({
          wave: 0,
          isPrepPhase: true,
          waitingBetweenWaves: false,
          tourStage: 2,
          deviceMode,
          summary: emptySummary,
          hasPendingPlacement: true,
          pendingTowerId: 'vulcan',
          pendingPhase: 'locked',
          hasInspectedTower: false,
          upgradeSheetOpen: false,
        }).id,
        'r1_confirm_vulcan'
      );
    }

    assert.equal(
      resolveBootcampTutorialStep({
        wave: 0,
        isPrepPhase: true,
        waitingBetweenWaves: false,
        tourStage: 2,
        deviceMode,
        summary: oneVulcanSummary,
        hasPendingPlacement: false,
        hasInspectedTower: false,
        upgradeSheetOpen: false,
      }).id,
      'r1_start_wave'
    );

    // Explicit Speed Dial Walkthrough: Open -> Speed Up -> Speed Down -> Combat
    const stepOpenDial = resolveBootcampTutorialStep({
      wave: 1,
      isPrepPhase: false,
      waitingBetweenWaves: false,
      activeEnemies: 8,
      wavesInProgress: 1,
      tourStage: 2,
      speedTourStage: 0,
      speedDialOpen: false,
      deviceMode,
      summary: oneVulcanSummary,
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(stepOpenDial.id, 'r1_open_speed_dial');
    assert.equal(stepOpenDial.spotlightTestId, 'speed-control-trigger');

    const stepSpeedUp = resolveBootcampTutorialStep({
      wave: 1,
      isPrepPhase: false,
      waitingBetweenWaves: false,
      activeEnemies: 8,
      wavesInProgress: 1,
      tourStage: 2,
      speedTourStage: 0,
      speedDialOpen: true,
      deviceMode,
      summary: oneVulcanSummary,
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(stepSpeedUp.id, 'r1_speed_up');
    assert.equal(stepSpeedUp.spotlightTestId, 'speed-dial-popover');

    const stepSpeedDown = resolveBootcampTutorialStep({
      wave: 1,
      isPrepPhase: false,
      waitingBetweenWaves: false,
      activeEnemies: 6,
      wavesInProgress: 1,
      tourStage: 2,
      speedTourStage: 1,
      speedDialOpen: true,
      deviceMode,
      summary: oneVulcanSummary,
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(stepSpeedDown.id, 'r1_speed_down');
    assert.equal(stepSpeedDown.spotlightTestId, 'speed-dial-popover');

    assert.equal(
      resolveBootcampTutorialStep({
        wave: 1,
        isPrepPhase: false,
        waitingBetweenWaves: false,
        activeEnemies: 4,
        wavesInProgress: 0,
        tourStage: 2,
        speedTourStage: 2,
        deviceMode,
        summary: oneVulcanSummary,
        hasPendingPlacement: false,
        hasInspectedTower: false,
        upgradeSheetOpen: false,
      }).id,
      'r1_combat'
    );

    // Strict Wave-Clear Guard: even if waitingBetweenWaves flips true early, if activeEnemies > 0
    // or wavesInProgress > 0, NEVER prompt Round 2 build/Next Wave yet!
    assert.equal(
      resolveBootcampTutorialStep({
        wave: 1,
        isPrepPhase: false,
        waitingBetweenWaves: true,
        activeEnemies: 2,
        wavesInProgress: 0,
        tourStage: 2,
        speedTourStage: 2,
        deviceMode,
        summary: upgradedSummary,
        hasPendingPlacement: false,
        hasInspectedTower: false,
        upgradeSheetOpen: false,
      }).id,
      'r1_combat'
    );

    // Round 2 Upgrade Sequence (only after activeEnemies === 0 && wavesInProgress === 0)
    assert.equal(
      resolveBootcampTutorialStep({
        wave: 1,
        isPrepPhase: false,
        waitingBetweenWaves: true,
        activeEnemies: 0,
        wavesInProgress: 0,
        tourStage: 2,
        speedTourStage: 2,
        deviceMode,
        summary: oneVulcanSummary,
        hasPendingPlacement: false,
        hasInspectedTower: false,
        upgradeSheetOpen: false,
      }).id,
      'r2_select_turret'
    );
    if (deviceMode === 'mobile') {
      assert.equal(
        resolveBootcampTutorialStep({
          wave: 1,
          isPrepPhase: false,
          waitingBetweenWaves: true,
          activeEnemies: 0,
          wavesInProgress: 0,
          tourStage: 2,
          speedTourStage: 2,
          deviceMode,
          summary: oneVulcanSummary,
          hasPendingPlacement: false,
          hasInspectedTower: true,
          upgradeSheetOpen: false,
        }).id,
        'r2_open_upgrades'
      );
    }
    assert.equal(
      resolveBootcampTutorialStep({
        wave: 1,
        isPrepPhase: false,
        waitingBetweenWaves: true,
        activeEnemies: 0,
        wavesInProgress: 0,
        tourStage: 2,
        speedTourStage: 2,
        deviceMode,
        summary: oneVulcanSummary,
        hasPendingPlacement: false,
        hasInspectedTower: true,
        upgradeSheetOpen: deviceMode === 'mobile',
      }).id,
      'r2_upgrade_damage'
    );
    assert.equal(
      resolveBootcampTutorialStep({
        wave: 1,
        isPrepPhase: false,
        waitingBetweenWaves: true,
        activeEnemies: 0,
        wavesInProgress: 0,
        tourStage: 2,
        speedTourStage: 2,
        deviceMode,
        summary: upgradedSummary,
        hasPendingPlacement: false,
        hasInspectedTower: true,
        upgradeSheetOpen: deviceMode === 'mobile',
      }).id,
      'r2_start_wave'
    );

    // Round 2 active combat blocks Round 3 prompt until every enemy is defeated
    assert.equal(
      resolveBootcampTutorialStep({
        wave: 2,
        isPrepPhase: false,
        waitingBetweenWaves: true,
        activeEnemies: 3,
        wavesInProgress: 0,
        tourStage: 2,
        speedTourStage: 2,
        deviceMode,
        summary: clonedSummary,
        hasPendingPlacement: false,
        hasInspectedTower: false,
        upgradeSheetOpen: false,
      }).id,
      'r2_combat'
    );

    // Round 3 Clone Sequence
    const cloneStep = resolveBootcampTutorialStep({
      wave: 2,
      isPrepPhase: false,
      waitingBetweenWaves: true,
      activeEnemies: 0,
      wavesInProgress: 0,
      tourStage: 2,
      speedTourStage: 2,
      deviceMode,
      summary: upgradedSummary,
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(cloneStep.id, 'r3_clone_turret');
    assert.equal(cloneStep.canvasSpotlight?.kind, 'clone_pair');

    assert.equal(
      resolveBootcampTutorialStep({
        wave: 2,
        isPrepPhase: false,
        waitingBetweenWaves: true,
        activeEnemies: 0,
        wavesInProgress: 0,
        tourStage: 2,
        speedTourStage: 2,
        deviceMode,
        summary: clonedSummary,
        hasPendingPlacement: false,
        hasInspectedTower: false,
        upgradeSheetOpen: false,
      }).id,
      'r3_start_wave'
    );

    // Round 4 Cryo Shatter Synergy Sequence
    assert.equal(
      resolveBootcampTutorialStep({
        wave: 3,
        isPrepPhase: false,
        waitingBetweenWaves: true,
        activeEnemies: 0,
        wavesInProgress: 0,
        tourStage: 2,
        speedTourStage: 2,
        deviceMode,
        summary: clonedSummary,
        hasPendingPlacement: false,
        hasInspectedTower: false,
        upgradeSheetOpen: false,
      }).id,
      'r4_select_cryo'
    );
    assert.equal(
      resolveBootcampTutorialStep({
        wave: 3,
        isPrepPhase: false,
        waitingBetweenWaves: true,
        activeEnemies: 0,
        wavesInProgress: 0,
        tourStage: 2,
        speedTourStage: 2,
        deviceMode,
        summary: clonedSummary,
        hasPendingPlacement: true,
        pendingTowerId: 'cryo',
        pendingPhase: 'dragging',
        hasInspectedTower: false,
        upgradeSheetOpen: false,
      }).id,
      'r4_place_cryo'
    );
    if (deviceMode === 'mobile') {
      assert.equal(
        resolveBootcampTutorialStep({
          wave: 3,
          isPrepPhase: false,
          waitingBetweenWaves: true,
          activeEnemies: 0,
          wavesInProgress: 0,
          tourStage: 2,
          speedTourStage: 2,
          deviceMode,
          summary: clonedSummary,
          hasPendingPlacement: true,
          pendingTowerId: 'cryo',
          pendingPhase: 'locked',
          hasInspectedTower: false,
          upgradeSheetOpen: false,
        }).id,
        'r4_confirm_cryo'
      );
    }
    assert.equal(
      resolveBootcampTutorialStep({
        wave: 3,
        isPrepPhase: false,
        waitingBetweenWaves: true,
        activeEnemies: 0,
        wavesInProgress: 0,
        tourStage: 2,
        speedTourStage: 2,
        deviceMode,
        summary: synergySummary,
        hasPendingPlacement: false,
        hasInspectedTower: false,
        upgradeSheetOpen: false,
      }).id,
      'r4_start_wave'
    );

    // Round 5 Final Swarm (waits until Round 4 has 0 enemies remaining)
    assert.equal(
      resolveBootcampTutorialStep({
        wave: 4,
        isPrepPhase: false,
        waitingBetweenWaves: true,
        activeEnemies: 1,
        wavesInProgress: 0,
        tourStage: 2,
        speedTourStage: 2,
        deviceMode,
        summary: synergySummary,
        hasPendingPlacement: false,
        hasInspectedTower: false,
        upgradeSheetOpen: false,
      }).id,
      'r4_combat'
    );
    assert.equal(
      resolveBootcampTutorialStep({
        wave: 4,
        isPrepPhase: false,
        waitingBetweenWaves: true,
        activeEnemies: 0,
        wavesInProgress: 0,
        tourStage: 2,
        speedTourStage: 2,
        deviceMode,
        summary: synergySummary,
        hasPendingPlacement: false,
        hasInspectedTower: false,
        upgradeSheetOpen: false,
      }).id,
      'r5_start_final'
    );
    assert.equal(
      resolveBootcampTutorialStep({
        wave: 5,
        isPrepPhase: false,
        waitingBetweenWaves: false,
        activeEnemies: 12,
        wavesInProgress: 1,
        tourStage: 2,
        speedTourStage: 2,
        deviceMode,
        summary: synergySummary,
        hasPendingPlacement: false,
        hasInspectedTower: false,
        upgradeSheetOpen: false,
      }).id,
      'r5_final_combat'
    );
  }
});

test('v0.11.10-alpha Seen Notifications Overhaul: Fresh-Start Launch Notifications (Incl. Default Cosmetics), Mobile Tab-Visit Clear, PC Hover-to-Clear, Read All & Safe Migration', () => {
  // 1. Device policy: Mobile auto-clears visited tabs; PC does NOT auto-clear (requires hovering individual options or Read All)
  assert.equal(shouldAutoClearTabOnVisit(false), true);
  assert.equal(shouldAutoClearTabOnVisit(true), false);

  // 2. Fresh default save starts WITH active notifications on EVERYTHING available at launch across all 6 buckets!
  const fresh = createDefaultSave();
  const initialCounts = getUnseenCountsByBucket(fresh, CURRENT_VERSION);
  for (const bucket of MENU_NOTIFICATION_BUCKETS) {
    assert.ok(
      initialCounts[bucket] > 0,
      `Expected fresh save to start with active notifications in "${bucket}", got ${initialCounts[bucket]}`
    );
    assert.equal(hasUnseenInBucket(fresh, bucket, CURRENT_VERSION), true);
  }

  // Already-unlocked Cosmetics (starter themes, turret/effect/enemy packs, and all 10 default avatars) start with notifications
  assert.equal(
    isMenuNotificationItemUnseen(fresh, 'cosmetics', 'theme:tactical-dark'),
    true
  );
  assert.equal(
    isMenuNotificationItemUnseen(fresh, 'cosmetics', 'theme:daylight'),
    true
  );
  assert.equal(
    isMenuNotificationItemUnseen(fresh, 'cosmetics', 'turret_pack:default'),
    true
  );
  assert.equal(
    isMenuNotificationItemUnseen(fresh, 'cosmetics', 'effect_pack:default'),
    true
  );
  assert.equal(
    isMenuNotificationItemUnseen(fresh, 'cosmetics', 'enemy_pack:default'),
    true
  );
  const defaultAvatarIds = AVATAR_DEFS.filter((a) => a.unlockType === 'default').map(
    (a) => a.id
  );
  assert.equal(defaultAvatarIds.length, 10);
  for (const avatarId of defaultAvatarIds) {
    assert.equal(
      isMenuNotificationItemUnseen(fresh, 'cosmetics', `avatar:${avatarId}`),
      true
    );
    assert.equal(
      isMenuNotificationItemUnseen(fresh, 'account', `avatar:${avatarId}`),
      true
    );
  }
  assert.equal(
    isMenuNotificationItemUnseen(fresh, 'account', 'rank:lv_1'),
    true
  );
  assert.equal(
    isMenuNotificationItemUnseen(fresh, 'play', 'bootcamp:first_deployment'),
    true
  );

  // 3. PC Hover-to-Clear: hovering a single item clears ONLY that item while keeping the tab dot lit until all items in the tab are hovered
  const afterOneThemeHover = markMenuNotificationSeenInSave(
    fresh,
    'cosmetics',
    'theme:tactical-dark'
  );
  assert.equal(
    isMenuNotificationItemUnseen(
      afterOneThemeHover,
      'cosmetics',
      'theme:tactical-dark'
    ),
    false
  );
  assert.equal(
    isMenuNotificationItemUnseen(afterOneThemeHover, 'cosmetics', 'theme:daylight'),
    true
  );
  assert.equal(
    hasUnseenInBucket(afterOneThemeHover, 'cosmetics', CURRENT_VERSION),
    true
  );

  // 4. "Read All" / Mobile Tab Visit (`markAllBucketNotificationsSeenInSave`) clears every notification inside that tab in one call without touching sibling tabs
  const afterCosmeticsReadAll = markAllBucketNotificationsSeenInSave(
    afterOneThemeHover,
    'cosmetics',
    CURRENT_VERSION
  );
  assert.equal(
    hasUnseenInBucket(afterCosmeticsReadAll, 'cosmetics', CURRENT_VERSION),
    false
  );
  assert.equal(
    getUnseenCountsByBucket(afterCosmeticsReadAll, CURRENT_VERSION).cosmetics,
    0
  );
  // Sibling tabs remain untouched
  assert.equal(
    hasUnseenInBucket(afterCosmeticsReadAll, 'armory', CURRENT_VERSION),
    true
  );
  assert.equal(
    hasUnseenInBucket(afterCosmeticsReadAll, 'manual', CURRENT_VERSION),
    true
  );

  // Clear all initial launch buckets via Read All, then verify new unlocks & discoveries light dots back up dynamically
  let allLaunchCleared = afterCosmeticsReadAll;
  for (const bucket of MENU_NOTIFICATION_BUCKETS) {
    allLaunchCleared = markAllBucketNotificationsSeenInSave(
      allLaunchCleared,
      bucket,
      CURRENT_VERSION
    );
    assert.equal(hasUnseenInBucket(allLaunchCleared, bucket, CURRENT_VERSION), false);
  }

  // 5. Completing Bootcamp unlocks Testing Grounds + Sector 1 -> lights up Play tab
  const afterBootcamp = completeTutorialInSave(allLaunchCleared);
  assert.equal(hasUnseenInBucket(afterBootcamp, 'play', CURRENT_VERSION), true);
  assert.equal(
    isMenuNotificationItemUnseen(afterBootcamp, 'play', 'biome:testing_grounds'),
    true
  );
  assert.equal(
    isMenuNotificationItemUnseen(afterBootcamp, 'play', 'sector:lvl_1'),
    true
  );
  assert.equal(
    isMenuNotificationItemUnseen(afterBootcamp, 'play', 'mode:lvl_1:normal'),
    true
  );

  // 6. Discovering 2 enemies lights up Manual tab + Enemies sub-tab; hovering ONLY 1 enemy on PC keeps Manual dot lit!
  let withDiscoveries = markEnemySeenInSave(afterBootcamp, 'shambler');
  withDiscoveries = markEnemySeenInSave(withDiscoveries, 'sprinter');
  assert.equal(hasUnseenInBucket(withDiscoveries, 'manual', CURRENT_VERSION), true);
  assert.equal(
    hasUnseenInSubGroup(withDiscoveries, 'manual', 'roster', CURRENT_VERSION),
    true
  );
  assert.equal(
    getUnseenCountsByBucket(withDiscoveries, CURRENT_VERSION).manual,
    2
  );

  const afterOneEnemyHovered = markMenuNotificationSeenInSave(
    withDiscoveries,
    'manual',
    'enemy:shambler'
  );
  assert.equal(
    isMenuNotificationItemUnseen(afterOneEnemyHovered, 'manual', 'enemy:shambler'),
    false
  );
  assert.equal(
    isMenuNotificationItemUnseen(afterOneEnemyHovered, 'manual', 'enemy:sprinter'),
    true
  );
  assert.equal(
    hasUnseenInBucket(afterOneEnemyHovered, 'manual', CURRENT_VERSION),
    true
  );

  const afterBothEnemiesHovered = markMenuNotificationSeenInSave(
    afterOneEnemyHovered,
    'manual',
    'enemy:sprinter'
  );
  assert.equal(
    hasUnseenInBucket(afterBothEnemiesHovered, 'manual', CURRENT_VERSION),
    false
  );

  // 7. Clearing Sector 1 dynamically lights up Play (Sector 2 + Hardcore), Armory, Cosmetics (Amber CRT), and Account (Lv 2+)
  const afterSector1 = recordRunCompletion(afterBothEnemiesHovered, {
    level: LEVEL_DEFS[0],
    mode: 'normal',
    victory: true,
    baseHp: 20,
    maxBaseHp: 20,
    elapsedSeconds: 85,
    waveReached: LEVEL_DEFS[0].waves.length,
    kills: 260,
    biomassEarned: 900,
    peakSwarm: 100,
  }).nextSave;

  assert.equal(
    isMenuNotificationItemUnseen(afterSector1, 'play', 'sector:lvl_2'),
    true
  );
  assert.equal(
    isMenuNotificationItemUnseen(afterSector1, 'play', 'mode:lvl_1:hardcore'),
    true
  );
  assert.equal(
    isMenuNotificationItemUnseen(afterSector1, 'cosmetics', 'theme:amber-crt'),
    true
  );
  assert.equal(
    isMenuNotificationItemUnseen(afterSector1, 'armory', 'unlock_ready:cryo'),
    true
  );
  assert.equal(
    isMenuNotificationItemUnseen(afterSector1, 'armory', 'skill_unlock:first_biomass'),
    true
  );

  // 8. Future patch / version bump automatically triggers the Update Log dot until viewed
  assert.equal(
    hasUnseenInBucket(afterSector1, 'changelog', 'v0.14.0-alpha'),
    true
  );

  // 9. Safe localStorage migration fallback never crashes on missing or malformed seenMenuNotifications
  const legacyMigrated = migrateSaveData({
    version: SAVE_SCHEMA_VERSION,
    tutorialCompleted: true,
    seenMenuNotifications: {
      manual: ['enemy:shambler', 12345, null, ''],
      play: 'corrupted-not-an-array',
      cosmetics: null,
    },
  });
  assert.ok(legacyMigrated.seenMenuNotifications);
  assert.equal(
    legacyMigrated.seenMenuNotifications?.manual?.includes('enemy:shambler'),
    true
  );
  assert.ok(Array.isArray(legacyMigrated.seenMenuNotifications?.play));
  assert.equal(
    sanitizeSeenMenuNotifications('invalid-primitive').changelog?.length,
    0
  );
});

test('v0.11.12-alpha Device-Specific Controls & Rebindable PC Keybinds', () => {
  // 1. Default keybinds cover all 19 actions with zero duplicate defaults
  assert.equal(PC_KEYBIND_DEFS.length, 19);
  for (const def of PC_KEYBIND_DEFS) {
    assert.equal(findKeybindConflict(DEFAULT_PC_KEYBINDS, def.id, DEFAULT_PC_KEYBINDS[def.id]), null);
  }

  // 2. Corrupted or partial localStorage falls back safely to defaults
  const sanitizedCorrupt = sanitizePcKeybinds('not-an-object');
  assert.deepEqual(sanitizedCorrupt, DEFAULT_PC_KEYBINDS);

  const sanitizedPartial = sanitizePcKeybinds({
    mute: { code: 'KeyN', key: 'n' },
    pause: { key: 'Shift' }, // bare modifier invalid -> falls back to Space
    undo: 12345, // invalid type -> falls back to Ctrl+Z
  });
  assert.equal(sanitizedPartial.mute.key, 'n');
  assert.equal(sanitizedPartial.pause.key, ' ');
  assert.equal(sanitizedPartial.undo.ctrl, true);
  assert.equal(sanitizedPartial.undo.key, 'z');

  // 3. eventToKeybindSpec ignores bare modifier keys and formats combos cleanly
  assert.equal(eventToKeybindSpec({ key: 'Shift', shiftKey: true }), null);
  assert.equal(eventToKeybindSpec({ key: 'Control', ctrlKey: true }), null);
  const captured = eventToKeybindSpec({ key: 'K', code: 'KeyK', ctrlKey: true });
  assert.ok(captured);
  assert.equal(formatKeybindLabel(captured), 'Ctrl + K');

  // 4. Duplicate conflict detection flags matching keybinds accurately
  const conflict = findKeybindConflict(DEFAULT_PC_KEYBINDS, 'mute', {
    code: 'KeyW',
    key: 'w',
  });
  assert.equal(conflict?.id, 'call_wave');
  assert.equal(
    findKeybindConflict(DEFAULT_PC_KEYBINDS, 'call_wave', { code: 'KeyW', key: 'w' }),
    null
  );

  // 5. matchesKeybind distinguishes Ctrl+Z from plain Z and supports Shift+1..8 for xMULTI
  assert.equal(
    matchesKeybind({ key: 'z', code: 'KeyZ', ctrlKey: true }, DEFAULT_PC_KEYBINDS.undo),
    true
  );
  assert.equal(
    matchesKeybind({ key: 'z', code: 'KeyZ', ctrlKey: false }, DEFAULT_PC_KEYBINDS.undo),
    false
  );
  assert.equal(
    matchesKeybind(
      { key: '!', code: 'Digit1', shiftKey: true },
      DEFAULT_PC_KEYBINDS.slot_1,
      { allowShiftCombo: true }
    ),
    true
  );

  // 6. Manual guide stays strictly device-specific (zero cross-platform leakage) and syncs custom binds
  const customBinds = {
    ...DEFAULT_PC_KEYBINDS,
    mute: { code: 'KeyN', key: 'n' },
  };
  const pcGuide = buildDynamicManualGuideSections(
    createDefaultSave().unlockedTowers,
    false,
    'pc',
    customBinds
  );
  const pcPlacement = pcGuide.find((c) => c.id === 'placement');
  assert.ok(pcPlacement);
  assert.equal(pcPlacement.highlights?.length, buildPcControlBindings(customBinds).length);
  const pcText = JSON.stringify(pcPlacement);
  assert.equal(pcText.includes('Mute (N)'), true);
  assert.equal(pcText.includes('Pinch / 2-Finger Drag'), false);

  const mobileGuide = buildDynamicManualGuideSections(
    createDefaultSave().unlockedTowers,
    false,
    'mobile',
    customBinds
  );
  const mobilePlacement = mobileGuide.find((c) => c.id === 'placement');
  assert.ok(mobilePlacement);
  assert.equal(mobilePlacement.highlights?.length, MOBILE_CONTROL_BINDINGS.length);
  const mobileText = JSON.stringify(mobilePlacement);
  assert.equal(mobileText.includes('Pinch / 2-Finger Drag'), true);
  assert.equal(mobileText.includes('Short-Hold'), true);
  assert.equal(mobileText.includes('Ctrl + Z'), false);
  assert.equal(mobileText.includes('Shift + Drag'), false);
});

test('v0.12.0-alpha Mortar Distance-Based Scatter & Pre-Level 8-Slot Loadout System', () => {
  // 1. Mortar distance-based scatter scales monotonically from close (minRange) to long/global range
  const closeScatter = computeMortarDistanceScatterRadius(70, 100, 100, 172, 100, 72);
  const midScatter = computeMortarDistanceScatterRadius(70, 100, 100, 476, 100, 72);
  const farScatter = computeMortarDistanceScatterRadius(
    70,
    100,
    100,
    100 + MORTAR_SCATTER_MAX_DIST + 120,
    100,
    72
  );
  assert.equal(closeScatter, Math.round(70 * MORTAR_SCATTER_CLOSE_MULT));
  assert.equal(farScatter, Math.round(70 * MORTAR_SCATTER_FAR_MULT));
  assert.ok(closeScatter < midScatter && midScatter < farScatter);

  // 2. Mortar Track C meaningfully tightens long-range scatter (Lv 1 -> Lv 5 -> Lv 5 + Perk 3)
  const mortar = TOWER_BY_ID.mortar;
  const baseMods = computePlayerModifiers(createDefaultSave());
  const lv1Base = resolveTowerCombatStats(
    mortar,
    { damage: 1, fireRate: 1, coreStat: 1, uniquePerk: 0 },
    baseMods
  );
  const lv5Base = resolveTowerCombatStats(
    mortar,
    { damage: 1, fireRate: 1, coreStat: 5, uniquePerk: 0 },
    baseMods
  );
  const lv5Perk3 = resolveTowerCombatStats(
    mortar,
    { damage: 1, fireRate: 1, coreStat: 5, uniquePerk: 3 },
    baseMods
  );
  const farLv1 = computeMortarDistanceScatterRadius(lv1Base.scatterRadius, 0, 0, 900, 0, 72);
  const farLv5 = computeMortarDistanceScatterRadius(lv5Base.scatterRadius, 0, 0, 900, 0, 72);
  const farPerk3 = computeMortarDistanceScatterRadius(lv5Perk3.scatterRadius, 0, 0, 900, 0, 72);
  assert.ok(farLv5 < farLv1 * 0.25, `Track C Lv 5 should drastically tighten long-range scatter (${farLv1} -> ${farLv5})`);
  assert.ok(farPerk3 < farLv5, `Perk Lv 3 should tighten long-range scatter further (${farLv5} -> ${farPerk3})`);

  // 3. Fresh save unlocks Slots 1–4 by default with 4 distinct starter turrets
  const fresh = createDefaultSave();
  assert.equal(getUnlockedLoadoutSlots(fresh), DEFAULT_UNLOCKED_LOADOUT_SLOTS);
  assert.equal(DEFAULT_UNLOCKED_LOADOUT_SLOTS, 4);
  assert.equal(MAX_LOADOUT_SLOTS, 8);
  const defaultLoadout = getEquippedLoadout(fresh);
  assert.equal(defaultLoadout.length, 8);
  const activeDefaults = defaultLoadout.filter((id): id is string => id !== null);
  assert.equal(activeDefaults.length, 3);
  assert.equal(new Set(activeDefaults).size, 3);
  assert.equal(activeDefaults.includes('barricade'), false);

  // 4. Slots 5–8 unlock sequentially with Stars and deduct cleanly from available Stars
  let save: typeof fresh = {
    ...fresh,
    levelStars: {
      ...fresh.levelStars,
      [LEVEL_DEFS[0].id]: {
        normalClear: true,
        perfectHp: true,
        speedClear: true,
        hardcoreClear: true,
        endlessStar: true,
        bestClearSeconds: 120,
        bestPeakSwarm: 40,
        bestBiomass: 500,
      },
      [LEVEL_DEFS[1].id]: {
        normalClear: true,
        perfectHp: true,
        speedClear: true,
        hardcoreClear: true,
        endlessStar: true,
        bestClearSeconds: 120,
        bestPeakSwarm: 40,
        bestBiomass: 500,
      },
    },
  };
  const starsBefore = getAvailableStars(save);
  assert.equal(starsBefore, 10);
  // Cannot skip directly to Slot 6 (index 5) before Slot 5 (index 4)
  assert.equal(canUnlockLoadoutSlot(save, 5), false);
  assert.equal(canUnlockLoadoutSlot(save, 4), true);
  save = unlockLoadoutSlotInSave(save, 4); // Slot 5 costs 2★
  assert.equal(getUnlockedLoadoutSlots(save), 5);
  assert.equal(getStarsSpentOnLoadoutSlots(save), getLoadoutSlotUnlockCost(5));
  assert.equal(getAvailableStars(save), starsBefore - getLoadoutSlotUnlockCost(5));

  // 5. Assign & swap never create duplicate turrets
  save = { ...save, unlockedTowers: [...save.unlockedTowers, 'cryo', 'mortar'] };
  const swappedAssign = assignTowerToLoadoutSlot(
    ['vulcan', 'pyro', 'gunboat', 'barricade', null, null, null, null],
    0,
    'pyro',
    5,
    save.unlockedTowers
  );
  assert.deepEqual(swappedAssign.slice(0, 5), [
    'pyro',
    'vulcan',
    'gunboat',
    null,
    null,
  ]);
  const swappedSlots = swapLoadoutSlots(
    swappedAssign,
    1,
    4,
    5,
    save.unlockedTowers
  );
  assert.equal(swappedSlots[4], 'vulcan');
  assert.equal(swappedSlots[1], null);

  // Clearing a slot preserves remaining slots cleanly
  const cleared = clearLoadoutSlot(swappedSlots, 0, 5, save.unlockedTowers);
  assert.equal(cleared[0], null);
  assert.equal(cleared[4], 'vulcan');

  // 6. Save migration deduplicates, removes locked/unknown turrets, and handles corrupt data safely
  const migratedCorrupt = migrateSaveData({
    version: SAVE_SCHEMA_VERSION,
    unlockedLoadoutSlots: 99, // clamps to 8
    equippedLoadout: ['vulcan', 'vulcan', 'locked_mortar_fake', 'pyro', 123],
  });
  assert.equal(migratedCorrupt.unlockedLoadoutSlots, 8);
  assert.equal(
    migratedCorrupt.equippedLoadout?.filter((id) => id === 'vulcan').length,
    1
  );
  assert.equal(
    migratedCorrupt.equippedLoadout?.includes('locked_mortar_fake'),
    false
  );
  const sanitizedEmpty = sanitizeEquippedLoadout(
    'corrupted',
    fresh.unlockedTowers,
    4
  );
  assert.equal(sanitizedEmpty.filter((id) => id !== null).length, 3);

  // 7. Persisting updated loadout via updateEquippedLoadoutInSave keeps duplicates out
  const updated = updateEquippedLoadoutInSave(save, [
    'cryo',
    'cryo',
    'mortar',
    'vulcan',
    'pyro',
    'gunboat', // slot 6 is still locked -> stripped
    null,
    null,
  ]);
  assert.deepEqual(updated.equippedLoadout, [
    'cryo',
    null,
    'mortar',
    'vulcan',
    'pyro',
    null,
    null,
    null,
  ]);

  // 8. Tap/Click-to-toggle selection (v0.12.1-alpha): equip into first open slot, toggle off, Loadout Full guard
  const equipRes = toggleTowerInLoadout(
    ['vulcan', null, 'gunboat', 'mortar', null, null, null, null],
    'pyro',
    4,
    save.unlockedTowers
  );
  assert.equal(equipRes.action, 'equipped');
  assert.equal(equipRes.slotIndex, 1);
  assert.deepEqual(equipRes.nextLoadout.slice(0, 4), [
    'vulcan',
    'pyro',
    'gunboat',
    'mortar',
  ]);

  // Full loadout refuses extra turret without overwriting or duplicating
  const fullRes = toggleTowerInLoadout(
    equipRes.nextLoadout,
    'cryo',
    4,
    save.unlockedTowers
  );
  assert.equal(fullRes.action, 'full');
  assert.deepEqual(fullRes.nextLoadout.slice(0, 4), [
    'vulcan',
    'pyro',
    'gunboat',
    'mortar',
  ]);

  // Tapping an already-equipped turret toggles it off cleanly
  const removeRes = toggleTowerInLoadout(
    equipRes.nextLoadout,
    'pyro',
    4,
    save.unlockedTowers
  );
  assert.equal(removeRes.action, 'removed');
  assert.equal(removeRes.slotIndex, 1);
  assert.deepEqual(removeRes.nextLoadout.slice(0, 4), [
    'vulcan',
    null,
    'gunboat',
    'mortar',
  ]);
});

test('v0.12.2-alpha Bootcamp Soundtrack Wiring & Randomized Procedural Menu Background', () => {
  // 1. Bootcamp standard waves route to Combat Stage 1 (`C1A–C1C`) and Bootcamp Boss routes to `B1`
  assert.equal(MUSIC_TRACKS.C1A.src, '/audio/C1A.mp3');
  assert.equal(MUSIC_TRACKS.C1A.isStinger, false);
  assert.equal(MUSIC_TRACKS.B1.src, '/audio/B1.mp3');

  // 2. Bootcamp standard waves stay in `combat_c1` across all 5 rounds, pausing into `R3`
  const base = {
    screen: 'playing' as const,
    mode: 'normal' as const,
    wave: 4,
    totalWaves: 5,
    isPrepPhase: false,
    isBarricadeSetupPhase: false,
    hasActiveBoss: false,
    hasBossWarning: false,
    isTutorial: true,
    levelId: 'tutorial_bootcamp',
  };
  assert.equal(resolveMusicTrack(base), 'C1A');
  assert.equal(resolveMusicTrack({ ...base, screen: 'paused' }), 'R3');
  assert.equal(resolveMusicTrack({ ...base, hasActiveBoss: true }), 'B1');
  assert.equal(resolveMusicTrack({ ...base, screen: 'title' }), 'M1');
  assert.equal(resolveMusicTrack({ ...base, screen: 'victory' }), 'M5');
  assert.equal(resolveMusicTrack({ ...base, screen: 'defeat' }), 'M5');
  assert.equal(resolveMusicTrack({ ...base, isTutorial: false, levelId: 'lvl_1' }), 'C3A');

  // 3. Crossfade transition uses standard equal-power menu->combat crossfade
  const toBootcamp = getMusicTransitionPlan('M1', 'C1A');
  assert.equal(toBootcamp.fadeOutMs, OST_CROSSFADE_MS.menuReturnCrossfadeMs);
  assert.equal(toBootcamp.fadeInMs, OST_CROSSFADE_MS.menuReturnCrossfadeMs);

  // 4. Procedural generator produces valid distinct maps for randomized menu background seeds
  const menuMapA = generateProceduralMap({
    ...DEFAULT_GENERATOR_OPTIONS,
    size: 'medium',
    archetype: 'random',
    spawnCount: 'random',
    waterStyle: 'random',
    coverDensity: 'light',
    twistiness: 'balanced',
    seed: 10101,
  });
  const menuMapB = generateProceduralMap({
    ...DEFAULT_GENERATOR_OPTIONS,
    size: 'medium',
    archetype: 'random',
    spawnCount: 'random',
    waterStyle: 'random',
    coverDensity: 'light',
    twistiness: 'balanced',
    seed: 987654,
  });
  assert.ok(menuMapA.nodes.length > 0 && menuMapA.edges.length > 0);
  assert.ok(menuMapB.nodes.length > 0 && menuMapB.edges.length > 0);
  assert.notEqual(menuMapA.generatorSeedCode, menuMapB.generatorSeedCode);
});

test('v0.12.4-alpha Mathematical Balance Pass: Pyro, Flak, 2.50x Buff Cap & Hardcore Sector 10 Curve', () => {
  // 1. Pyro 5-target base DPS ~153 (~30.6 DPS/target) at $85 cost (~1.80 DPS/G)
  const pyro = TOWER_BY_ID.pyro;
  const pyroBase = pyro.tiers[0];
  const pyroSingleDps = pyroBase.damage * pyroBase.fireRate;
  const pyroFiveTargetDps = pyroSingleDps * 5;
  assert.equal(pyro.buildCost, 85);
  assert.ok(Math.abs(pyroSingleDps - 30.6) < 0.1, `Pyro single DPS expected ~30.6, got ${pyroSingleDps}`);
  assert.ok(Math.abs(pyroFiveTargetDps - 153) < 0.5, `Pyro 5-target DPS expected ~153, got ${pyroFiveTargetDps}`);
  assert.ok(Math.abs(pyroFiveTargetDps / pyro.buildCost - 1.8) < 0.02);

  // Pyro Track A Burn DoT scaling remains proportional (Rank 1 = 1x, Rank 5 = 6x)
  const baseMods = computePlayerModifiers(createDefaultSave());
  const pyroR1 = resolveTowerCombatStats(pyro, { damage: 1, fireRate: 1, coreStat: 1, uniquePerk: 0 }, baseMods);
  const pyroR5 = resolveTowerCombatStats(pyro, { damage: 5, fireRate: 1, coreStat: 1, uniquePerk: 0 }, baseMods);
  assert.ok(pyroR5.burnDps > pyroR1.burnDps * 5.0);

  // 2. Flak / Shredder single-target base DPS ~119.7 at $135 cost (~0.89 DPS/G, trimmed in v0.12.20-alpha)
  const flak = TOWER_BY_ID.flak;
  const flakBase = flak.tiers[0];
  const flakSingleDps = flakBase.damage * flakBase.fireRate;
  assert.equal(flak.buildCost, 135);
  assert.ok(Math.abs(flakSingleDps - 119.7) < 0.5, `Flak base DPS expected ~119.7, got ${flakSingleDps}`);
  assert.ok(Math.abs(flakSingleDps / flak.buildCost - 0.887) < 0.02);

  // 3. Global external buff cap = 2.50x (clamps runaway Platform+Radar stacks cleanly)
  assert.equal(GLOBAL_BUFF_STACK_CAP, 2.5);
  const unClamped = clampExternalBuffMultipliers(1.3, 1.4);
  assert.ok(Math.abs(unClamped.damageMult - 1.3) < 1e-6);
  assert.ok(Math.abs(unClamped.fireRateMult - 1.4) < 1e-6);
  const clamped = clampExternalBuffMultipliers(1.8, 1.9);
  assert.ok(Math.abs(clamped.damageMult * clamped.fireRateMult - 2.5) < 1e-6);

  // 4. Hardcore Sector 10 HP curve smoothly adjusts -28% at Wave 10 -> -12% at Wave 20
  assert.ok(Math.abs(getHardcoreSector10HpFactor('lvl_10', 'hardcore', 9) - 0.72) < 1e-6);
  assert.ok(Math.abs(getHardcoreSector10HpFactor('lvl_10', 'hardcore', 14) - 0.8) < 1e-6);
  assert.ok(Math.abs(getHardcoreSector10HpFactor('lvl_10', 'hardcore', 19) - 0.88) < 1e-6);
  assert.equal(getHardcoreSector10HpFactor('lvl_10', 'normal', 9), 1.0);
  assert.equal(getHardcoreSector10HpFactor('lvl_1', 'hardcore', 9), 1.0);
});

test('v0.12.5-alpha Sector 1 Progression Wall & First-Defeat Armoury Guide Persistence', () => {
  const sector1 = LEVEL_DEFS.find((l) => l.id === 'lvl_1');
  assert.ok(sector1, 'Sector 1 should exist');
  assert.equal(sector1.waves.length, 8);

  // Early waves remain welcoming
  assert.equal(sector1.waves[0].hpMultiplier, 0.8);
  assert.equal(sector1.waves[1].hpMultiplier, 0.78);
  assert.equal(sector1.waves[2].hpMultiplier, 0.82);

  // Late waves ramped to reward initial Armoury upgrades
  assert.ok((sector1.waves[4].hpMultiplier ?? 0) >= 1.0);
  assert.ok((sector1.waves[5].hpMultiplier ?? 0) >= 1.08);
  assert.ok((sector1.waves[6].hpMultiplier ?? 0) >= 1.15);
  assert.ok((sector1.waves[7].hpMultiplier ?? 0) >= 1.24);

  // Bootcamp remains untouched with 5 scripted waves
  assert.equal(BOOTCAMP_LEVEL_DEF.waves.length, 5);

  // firstDefeatArmouryGuideSeen defaults to false, migrates safely, and marks idempotently
  const fresh = createDefaultSave();
  assert.equal(fresh.firstDefeatArmouryGuideSeen, false);

  const migratedMissing = migrateSaveData({});
  assert.equal(migratedMissing.firstDefeatArmouryGuideSeen, false);

  const migratedTrue = migrateSaveData({ firstDefeatArmouryGuideSeen: true });
  assert.equal(migratedTrue.firstDefeatArmouryGuideSeen, true);

  const marked = markFirstDefeatArmouryGuideSeenInSave(fresh);
  assert.equal(marked.firstDefeatArmouryGuideSeen, true);
  assert.equal(fresh.firstDefeatArmouryGuideSeen, false);
  const markedAgain = markFirstDefeatArmouryGuideSeenInSave(marked);
  assert.equal(markedAgain, marked);
});

test('v0.12.6-alpha Acid Spitter Chain-Reaction Nerf & Trap Blueprint Ghost Setup', () => {
  // 1. Secondary splash & burst caps and decay multipliers
  assert.ok(ACID_SPLASH_MAX_SECONDARY <= 4);
  assert.ok(ACID_SPLASH_SECONDARY_DMG_MULT < 1);
  assert.ok(ACID_SPLASH_SECONDARY_DOT_MULT < 1);
  assert.ok(ACID_BURST_RADIUS <= 45);
  assert.ok(ACID_BURST_MAX_TARGETS <= 3);
  assert.equal(ACID_BURST_MAX_CHAIN_DEPTH, 1);
  assert.ok(ACID_BURST_TARGET_COOLDOWN >= 1.5);
  assert.ok(ACID_BURST_DMG_DECAY < 0.6);
  assert.ok(ACID_BURST_DOT_DECAY < 0.6);
  assert.ok(ACID_BURST_DURATION < 2.0);
  assert.ok(ACID_BURST_SHRED_TRANSFER < 0.6);

  // 2. Primary corroded target bursts; secondary-infected (depth >= 1) or synergy-depth kills NEVER re-burst
  assert.equal(
    canTriggerAcidDeathBurst({
      acidTimer: 2.0,
      acidChainDepth: 0,
      synergyDepth: 0,
      hasPerkLv3: true,
    }),
    true
  );
  assert.equal(
    canTriggerAcidDeathBurst({
      acidTimer: 2.0,
      acidChainDepth: 1,
      synergyDepth: 0,
      hasPerkLv3: true,
    }),
    false
  );
  assert.equal(
    canTriggerAcidDeathBurst({
      acidTimer: 2.0,
      acidChainDepth: 0,
      synergyDepth: 1,
      hasPerkLv3: true,
    }),
    false
  );
  assert.equal(
    canTriggerAcidDeathBurst({
      acidTimer: 2.0,
      acidChainDepth: 0,
      synergyDepth: 0,
      hasPerkLv3: false,
    }),
    false
  );

  // 3. Decayed burst payload scales strictly below source DPS and shred
  const payload = computeAcidBurstPayload(40, 0.35);
  assert.ok(Math.abs(payload.burstDamage - 40 * ACID_BURST_DMG_DECAY) < 1e-6);
  assert.ok(Math.abs(payload.secondaryDps - 40 * ACID_BURST_DOT_DECAY) < 1e-6);
  assert.ok(payload.secondaryDps < 40);
  assert.equal(payload.secondaryDuration, ACID_BURST_DURATION);
  assert.ok(Math.abs(payload.secondaryShredAmount - 0.35 * ACID_BURST_SHRED_TRANSFER) < 1e-6);

  // 4. EnemyPool allocates & resets acidChainDepth and acidBurstCooldown cleanly
  const pool = new EnemyPool(4);
  const e0 = pool.allocate();
  pool.acidChainDepth[e0] = 2;
  pool.acidBurstCooldown[e0] = 1.8;
  pool.release(e0);
  const eReused = pool.allocate();
  assert.equal(pool.acidChainDepth[eReused], 0);
  assert.equal(pool.acidBurstCooldown[eReused], 0);

  // 5. Acid Spitter Path A T3 perk text stays auto-synced directly from config effects
  const perk3 = TOWER_BY_ID.acid.tracks!.paths.A.tiers[2];
  assert.equal(perk3.effects.deathBurstRadius, 36);
  assert.ok(perk3.description.includes(formatBlastLabel(perk3.effects.deathBurstRadius)));
  assert.ok(perk3.description.includes('max 5'));

  // 6. Trap Blueprint summary clearly communicates ghost non-blocking state
  const ghostSummary = formatBarricadeSummaryLine(null, 0, true);
  assert.ok(ghostSummary.toLowerCase().includes('blueprint'));
  assert.ok(ghostSummary.toLowerCase().includes('pass through'));
  const activeSummary = formatBarricadeSummaryLine(null, 0, false);
  assert.ok(activeSummary.toLowerCase().includes('invincible'));
});

test('v0.12.7-alpha Plain-English Upgrade Labels & Concise Descriptions Across Armoury, Turrets & Barricades', () => {
  const bannedJargon = [
    'Caustic Mix',
    'Relay Dish',
    'Sync Speed',
    'Range Optics',
    'Barrel Range',
    'Caliber Damage',
    'Rotary Cadence',
    'Fuel Pressure',
    'Autoloader Rate',
    'Frostbite Pulse',
    'Cycle Tempo',
    'Kinetic Lance',
    'Capacitor Charge',
    'Shredder RPM',
    'Biomass Harvesters',
    'Forward Supply Drop',
    'Salvage Protocol',
    'Rapid Dispatch',
    'Prefabricated Gates',
    'Reinforced Bulkheads',
    'Serrated Plates',
    'Tungsten Spikes',
    'Shock Caltraps',
    'Thickened Tar',
    'Clinging Residue',
    'Corrosive Muck',
    'Elevated Optics',
    'Powered Ammo Feed',
    'Command Overdrive',
    'Wide-Beam Floodlight',
    'Target Designation',
    'Weakpoint Lock',
  ];
  const bannedSet = new Set(bannedJargon);

  for (const node of UPGRADE_NODES) {
    assert.ok(!bannedSet.has(node.name), `Global skill kept jargon name: ${node.name}`);
    assert.ok(node.summary.length <= 95, `Skill summary too long: ${node.name}`);
  }
  for (const track of TURRET_UPGRADE_DEFS) {
    assert.ok(!bannedSet.has(track.name), `Biomass track kept jargon name: ${track.name}`);
    assert.ok(!bannedSet.has(track.statLabel), `Biomass statLabel kept jargon: ${track.statLabel}`);
  }
  for (const def of TOWER_DEFS) {
    if (!def.tracks) continue;
    for (const k of ['damage', 'fireRate', 'coreStat'] as const) {
      const name = def.tracks[k].name;
      assert.ok(!bannedSet.has(name), `${def.id}.${k} kept jargon name: ${name}`);
    }
    assert.equal(def.tracks.uniquePerk.name, 'Special Upgrades');
    for (const tier of def.tracks.uniquePerk.tiers) {
      assert.ok(
        tier.description.length <= 105,
        `${def.id} perk tier ${tier.rank} description too long (${tier.description.length})`
      );
    }
  }
  for (const branch of BARRICADE_BRANCHES) {
    for (const upg of branch.upgrades) {
      assert.ok(!bannedSet.has(upg.name), `Barricade ${branch.id} kept jargon name: ${upg.name}`);
      assert.ok(upg.description.length <= 90, `Barricade ${branch.id} tier ${upg.tier} desc too long`);
    }
  }
});

test('v0.12.8-alpha Canals Generator Water Channels & 100% Un-Upgraded Turret Sell Refund', () => {
  // 1. Un-upgraded turrets refund 100%; upgraded turrets refund standard 70%
  assert.equal(computeSellRefund(60, false), 60);
  assert.equal(computeSellRefund(135, false), 135);
  assert.equal(computeSellRefund(60, true), Math.round(60 * SELL_REFUND_RATE));
  assert.equal(computeSellRefund(200, true), Math.round(200 * SELL_REFUND_RATE));
  // Backward-compatible default remains standard partial refund
  assert.equal(computeSellRefund(100), Math.round(100 * SELL_REFUND_RATE));

  // 2. Canals water style produces real elongated water channels (kind 'canal' or 'river')
  //    with valid Gunboat spots and full BFS path connectivity
  const archetypes: ConcreteGeneratorArchetype[] = [
    'canal_crossing',
    'serpent',
    'split_fork',
    'pincer',
    'open_arena',
  ];
  for (const archetype of archetypes) {
    const lvl = generateProceduralMap({
      size: 'medium',
      archetype,
      blockingFreedom: 'mixed',
      waterStyle: 'canals',
      coverDensity: 'light',
      seed: 0x51a7c + archetypes.indexOf(archetype) * 131,
    });
    assert.ok(lvl.waterZones.length >= 1, `${archetype} with canals must emit water zones`);

    const elongated = lvl.waterZones.filter((wz) => {
      if (wz.shape.kind !== 'rect') return false;
      const aspect = Math.max(
        wz.shape.width / wz.shape.height,
        wz.shape.height / wz.shape.width
      );
      return aspect >= 1.9;
    });
    assert.ok(
      elongated.length >= 1,
      `${archetype} with canals must produce at least one elongated water channel`
    );

    // Every water zone produces a valid canal/river shoreline polygon matching water bounds
    for (const wz of elongated) {
      const poly = getWaterZoneShorelinePolygon(wz, lvl.mapWidth, lvl.mapHeight);
      assert.ok(
        poly.kind === 'canal' || poly.kind === 'river',
        `Expected canal/river shoreline kind for ${wz.id}, got ${poly.kind}`
      );
      assert.ok(poly.pts.length >= 8);
    }

    // BFS route table stays completely connected from all spawns to base
    const graph = compileLevelGraph(lvl);
    const route = computeRouteTable(graph, new Set());
    assert.equal(route.allSpawnsConnected, true, `${archetype} canals must keep all routes open`);
  }
});

test('v0.12.10-alpha Trap Blueprint Overhaul, Smart BFS Validation & Zombie Lure', () => {
  // 1. Player-facing rename synced across central definitions
  assert.equal(TOWER_BY_ID.barricade.name, 'Trap Blueprint');
  assert.equal(TOWER_BY_ID.barricade.shortRole, 'Ghost Trap');
  assert.equal(UPGRADE_BY_ID.log_barricade_1.name, 'Trap Blueprint Cost');
  assert.equal(MAX_BARRICADE_TIER, 4);

  // 2. Optional Lure upgrades strictly on Spike Strip & Slime Strip (preserving 3-tier branch track)
  const spike = BARRICADE_BRANCHES.find((b) => b.id === 'spike_strip')!;
  const slime = BARRICADE_BRANCHES.find((b) => b.id === 'slime_strip')!;
  const platform = BARRICADE_BRANCHES.find((b) => b.id === 'turret_platform')!;
  const spotlight = BARRICADE_BRANCHES.find((b) => b.id === 'spotlight')!;
  assert.equal(spike.upgrades.length, 3);
  assert.equal(slime.upgrades.length, 3);
  assert.equal(spike.lureUpgrade?.name, 'Acoustic Bait');
  assert.equal(slime.lureUpgrade?.name, 'Scent Lure');
  assert.equal(platform.lureUpgrade, undefined);
  assert.equal(spotlight.lureUpgrade, undefined);
  assert.equal(spike.opensLane, true);
  assert.equal(slime.opensLane, true);

  // 3. Lure heat cost math stays bounded, backward compatible, and decays smoothly to 0
  const baseLen = 100;
  assert.equal(
    computeEffectiveEdgeCost(baseLen, 1, 0),
    baseLen * (1 - MAX_TRAIL_COST_DISCOUNT)
  );
  assert.ok(
    Math.abs(
      computeEffectiveEdgeCost(baseLen, 0, 0, 1) -
        baseLen * (1 - MAX_LURE_COST_DISCOUNT)
    ) < 1e-6
  );
  assert.equal(
    computeEffectiveEdgeCost(baseLen, 1, 0, 1),
    baseLen * MIN_EDGE_COST_MULT
  );

  // 4. Smart BFS validator ignores unknown edge IDs, never falsely rejects valid detours, and biases toward baited forks
  const lvl = generateProceduralMap({
    size: 'medium',
    archetype: 'split_fork',
    blockingFreedom: 'open',
    waterStyle: 'none',
    coverDensity: 'none',
    seed: 0x2468ace,
  });
  const graph = compileLevelGraph(lvl);
  const heat = createHordeHeatField(graph);
  const baseRoute = computeRouteTable(graph, new Set(), heat);
  assert.equal(areAllSpawnsReachableBfs(graph, baseRoute.blockedEdgeMask), true);

  // Unknown edge IDs never falsely block placement
  const unknownCheck = validateBarricadePlacement(
    graph,
    new Set(['__stale_edge__']),
    ['__missing_edge__'],
    heat
  );
  assert.equal(unknownCheck.valid, true);

  // Find a valid single-edge block with an alternate open detour
  const openableEdge = graph.edges.find(
    (e) => validateBarricadePlacement(graph, new Set(), [e.id], heat).valid
  );
  assert.ok(openableEdge, 'split_fork must have at least one safely blockable edge');
  const firstSeal = validateBarricadePlacement(graph, new Set(), [openableEdge.id], heat);
  assert.equal(firstSeal.valid, true);
  assert.equal(areAllSpawnsReachableBfs(graph, firstSeal.route!.blockedEdgeMask), true);

  // Re-validating an already blocked edge short-circuits valid
  const alreadyBlockedCheck = validateBarricadePlacement(
    graph,
    new Set([openableEdge.id]),
    [openableEdge.id],
    heat
  );
  assert.equal(alreadyBlockedCheck.valid, true);

  // Lure heat attracts squads toward a fork edge without breaking DAG anti-oscillation
  const forkNode = graph.nodes.find((n) => {
    const opts = baseRoute.optionsByNode[n.index];
    return opts.length >= 2 && opts[1].weightedDist <= opts[0].weightedDist * 1.12;
  });
  if (forkNode) {
    const altOpt = baseRoute.optionsByNode[forkNode.index][1];
    const altEdgeIdx = altOpt.edgeIdx;
    const distBefore = altOpt.weightedDist;
    const countPicks = () => {
      let c = 0;
      for (let s = 0; s < 40; s++) {
        const choice = pickNextDirectedEdge(baseRoute, forkNode.index, s, s);
        if (choice && choice.edgeIdx === altEdgeIdx) c++;
      }
      return c;
    };
    const picksBefore = countPicks();
    setLureHeat(heat, altEdgeIdx, 1.0);
    refreshRouteTableWeightsInPlace(graph, baseRoute, heat);
    assert.equal(heat.lureHeat[altEdgeIdx], 1.0, 'setLureHeat must activate lureHeat on the baited edge');
    const updatedAlt = baseRoute.optionsByNode[forkNode.index].find(
      (o) => o.edgeIdx === altEdgeIdx
    )!;
    assert.ok(
      updatedAlt.weightedDist < distBefore,
      `lureHeat must lower weightedDist (${updatedAlt.weightedDist} < ${distBefore})`
    );
    const picksAfter = countPicks();
    assert.ok(
      picksAfter > picksBefore,
      `Baited branch must attract more traffic from pickNextDirectedEdge (before=${picksBefore}, after=${picksAfter})`
    );
    for (let step = 0; step < 80; step++) decayHordeHeatField(heat, 0.1);
    assert.equal(heat.lureHeat[altEdgeIdx], 0, 'lureHeat must decay cleanly to 0 after removal');
  } else {
    // Fallback check: verify lureHeat strictly lowers weightedDist on the first alternate fork edge
    const anyFork = graph.nodes.find((n) => baseRoute.optionsByNode[n.index].length >= 2);
    assert.ok(anyFork, 'split_fork must contain at least one fork node');
    const altOpt = baseRoute.optionsByNode[anyFork.index][1];
    const altEdgeIdx = altOpt.edgeIdx;
    const distBefore = altOpt.weightedDist;
    setLureHeat(heat, altEdgeIdx, 1.0);
    refreshRouteTableWeightsInPlace(graph, baseRoute, heat);
    const updatedAlt = baseRoute.optionsByNode[anyFork.index].find(
      (o) => o.edgeIdx === altEdgeIdx
    )!;
    assert.ok(
      updatedAlt.weightedDist < distBefore,
      `lureHeat must lower weightedDist (${updatedAlt.weightedDist} < ${distBefore})`
    );
    for (let step = 0; step < 80; step++) decayHordeHeatField(heat, 0.1);
    assert.equal(heat.lureHeat[altEdgeIdx], 0, 'lureHeat must decay cleanly to 0 after removal');
  }

  // 5. Changelog keyword colour-coding matches red/blue specification
  const combatCheck = parseChangelogHighlightSegments('Trap Blueprint Spike Slime Lure');
  for (const seg of combatCheck.filter((s) => s.text.trim().length > 0)) {
    assert.equal(seg.tone, 'combat', `Expected red combat highlight for "${seg.text}"`);
  }
  const systemCheck = parseChangelogHighlightSegments('Manual Tutorial Pathing');
  for (const seg of systemCheck.filter((s) => s.text.trim().length > 0)) {
    assert.equal(seg.tone, 'system', `Expected blue system highlight for "${seg.text}"`);
  }
});

test('UI Polish: Bootcamp tether geometry, scroll-lock guards, and clear header/Update Log icons (no backward-clock History)', () => {
  // 1. Target directly ABOVE callout (e.g., mobile top-right Manual icon)
  const above = computeBootcampTetherGeometry(
    { top: 680, left: 10, width: 370, height: 110 },
    { top: 4, left: 290, right: 334, bottom: 48, width: 44, height: 44 }
  );
  assert.ok(above, 'Tether should render when target is above callout');
  assert.equal(above.targetIsCompact, true);
  assert.equal(above.startY, 680);
  assert.equal(above.endY, 48);

  // 2. Diagonal target ABOVE-RIGHT (desktop corner button -> bottom-left callout)
  const diag = computeBootcampTetherGeometry(
    { top: 640, left: 16, width: 372, height: 108 },
    { top: 6, left: 1190, right: 1258, bottom: 42, width: 68, height: 36 }
  );
  assert.ok(diag, 'Diagonal tether should render');
  assert.equal(diag.targetIsCompact, true);
  assert.equal(diag.pathD.split(' L ').length, 3, `Diagonal tether should contain an elbow segment (got: ${diag.pathD})`);

  // 3. Large target BELOW callout (e.g., Settings section)
  const below = computeBootcampTetherGeometry(
    { top: 48, left: 446, width: 388, height: 106 },
    { top: 260, left: 320, right: 960, bottom: 620, width: 640, height: 360 }
  );
  assert.ok(below, 'Tether should render for non-overlapping section below callout');
  assert.equal(below.targetIsCompact, false);
  assert.equal(below.startY, 154);
  assert.equal(below.endY, 260);

  // 4. Target to the LEFT / RIGHT of callout
  const leftTether = computeBootcampTetherGeometry(
    { top: 200, left: 500, width: 320, height: 100 },
    { top: 210, left: 80, right: 140, bottom: 270, width: 60, height: 60 }
  );
  assert.ok(leftTether);
  assert.equal(leftTether.startX, 500);
  assert.equal(leftTether.endX, 140);

  const rightTether = computeBootcampTetherGeometry(
    { top: 200, left: 40, width: 320, height: 100 },
    { top: 210, left: 600, right: 660, bottom: 270, width: 60, height: 60 }
  );
  assert.ok(rightTether);
  assert.equal(rightTether.startX, 360);
  assert.equal(rightTether.endX, 600);

  // 5. Overlap & flush (<16px) return null (no mangled stub lines)
  assert.equal(
    computeBootcampTetherGeometry(
      { top: 100, left: 100, width: 200, height: 100 },
      { top: 150, left: 150, width: 80, height: 80, right: 230, bottom: 230 }
    ),
    null
  );
  assert.equal(
    computeBootcampTetherGeometry(
      { top: 100, left: 100, width: 200, height: 100 },
      { top: 210, left: 150, right: 230, bottom: 270, width: 80, height: 60 }
    ),
    null
  );

  // 6. Verify backward-clock History icon is replaced across TitleScreen, ChangelogModal, and EndModal
  const root = path.resolve(process.cwd());
  for (const rel of [
    'src/components/TitleScreen.tsx',
    'src/components/ChangelogModal.tsx',
    'src/components/EndModal.tsx',
  ]) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.equal(/(<History\b|\bHistory\s*,)/.test(src), false, `${rel} must not use the cryptic History icon`);
    assert.equal(/\bScrollText\b/.test(src), true, `${rel} should use ScrollText for Update Log`);
  }

  // 7. Verify BootcampOverlay uses scroll lock, --sf-* tokens only (zero hexes), and 48px+ Skip target
  const bootcampSrc = fs.readFileSync(
    path.join(root, 'src/components/BootcampOverlay.tsx'),
    'utf8'
  );
  assert.equal(bootcampSrc.includes('data-bootcamp-scroll-lock'), true);
  assert.equal(bootcampSrc.includes('bootcamp-tether-svg'), true);
  assert.equal(bootcampSrc.includes('min-h-[48px]'), true);
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(bootcampSrc), false, 'BootcampOverlay must have zero hardcoded hexes');
});

test('v0.12.12-alpha Bootcamp Battlefield-Clear Spotlight & PC/Mobile Upgrade Panel Auto-Close', () => {
  const baseSummary = {
    placedCombatCount: 0,
    hasVulcan: false,
    hasUpgradedTurret: false,
    upgradedTurretCount: 0,
    clonesPlacedCount: 0,
    hasCryo: false,
  };

  for (const deviceMode of ['pc', 'mobile'] as const) {
    // 1. Play/Watch steps keep the full battlefield unobstructed
    const combatStep = resolveBootcampTutorialStep({
      wave: 1,
      isPrepPhase: false,
      waitingBetweenWaves: false,
      activeEnemies: 5,
      wavesInProgress: 1,
      tourStage: 2,
      speedTourStage: 2,
      deviceMode,
      summary: { ...baseSummary, placedCombatCount: 1, hasVulcan: true },
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(combatStep.id, 'r1_combat');
    assert.equal(isBattlefieldClearStep(combatStep), true);

    // 2. Drag / Place Vulcan onto TILE #1 keeps the battlefield unobstructed
    const placeVulcanStep = resolveBootcampTutorialStep({
      wave: 0,
      isPrepPhase: true,
      waitingBetweenWaves: false,
      tourStage: 2,
      deviceMode,
      summary: baseSummary,
      hasPendingPlacement: true,
      pendingTowerId: 'vulcan',
      pendingPhase: 'dragging',
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(placeVulcanStep.id, 'r1_place_vulcan');
    assert.equal(isBattlefieldClearStep(placeVulcanStep), true);

    // 3. Round 2 Select Vulcan keeps the battlefield unobstructed
    const selectTurretStep = resolveBootcampTutorialStep({
      wave: 1,
      isPrepPhase: false,
      waitingBetweenWaves: true,
      activeEnemies: 0,
      wavesInProgress: 0,
      tourStage: 2,
      speedTourStage: 2,
      deviceMode,
      summary: { ...baseSummary, placedCombatCount: 1, hasVulcan: true },
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(selectTurretStep.id, 'r2_select_turret');
    assert.equal(isBattlefieldClearStep(selectTurretStep), true);

    // 4. Round 3 Shift+Drag / Short-Hold Clone onto TILE #2 keeps the battlefield unobstructed
    const cloneStep = resolveBootcampTutorialStep({
      wave: 2,
      isPrepPhase: false,
      waitingBetweenWaves: true,
      activeEnemies: 0,
      wavesInProgress: 0,
      tourStage: 2,
      speedTourStage: 2,
      deviceMode,
      summary: {
        ...baseSummary,
        placedCombatCount: 1,
        hasVulcan: true,
        hasUpgradedTurret: true,
        upgradedTurretCount: 1,
      },
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(cloneStep.id, 'r3_clone_turret');
    assert.equal(isBattlefieldClearStep(cloneStep), true);

    // 5. Round 4 Place Cryo onto TILE #3 keeps the battlefield unobstructed
    const placeCryoStep = resolveBootcampTutorialStep({
      wave: 3,
      isPrepPhase: false,
      waitingBetweenWaves: true,
      activeEnemies: 0,
      wavesInProgress: 0,
      tourStage: 2,
      speedTourStage: 2,
      deviceMode,
      summary: {
        ...baseSummary,
        placedCombatCount: 2,
        hasVulcan: true,
        hasUpgradedTurret: true,
        upgradedTurretCount: 2,
        clonesPlacedCount: 1,
      },
      hasPendingPlacement: true,
      pendingTowerId: 'cryo',
      pendingPhase: 'dragging',
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(placeCryoStep.id, 'r4_place_cryo');
    assert.equal(isBattlefieldClearStep(placeCryoStep), true);

    // 6. DOM UI button steps stay tightly spotlighted (not inverted to full playfield)
    const manualBtnStep = resolveBootcampTutorialStep({
      wave: 0,
      isPrepPhase: true,
      waitingBetweenWaves: false,
      tourStage: 0,
      deviceMode,
      summary: baseSummary,
      hasPendingPlacement: false,
      hasInspectedTower: false,
      upgradeSheetOpen: false,
    });
    assert.equal(manualBtnStep.id, 'r1_open_manual');
    assert.equal(isBattlefieldClearStep(manualBtnStep), false);

    const upgradeBtnStep = resolveBootcampTutorialStep({
      wave: 1,
      isPrepPhase: false,
      waitingBetweenWaves: true,
      activeEnemies: 0,
      wavesInProgress: 0,
      tourStage: 2,
      speedTourStage: 2,
      deviceMode,
      summary: { ...baseSummary, placedCombatCount: 1, hasVulcan: true },
      hasPendingPlacement: false,
      hasInspectedTower: true,
      upgradeSheetOpen: deviceMode === 'mobile',
    });
    assert.equal(upgradeBtnStep.id, 'r2_upgrade_damage');
    assert.equal(isBattlefieldClearStep(upgradeBtnStep), false);
  }

  // 7. Verify App.tsx auto-closes BOTH mobile sheet and PC docked side panel after upgrading
  const root = path.resolve(process.cwd());
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  assert.equal(
    appSrc.includes('(upgradeSheetOpen || Boolean(inspectedTower))'),
    true,
    'App.tsx must auto-close both PC docked side panel and mobile sheet after Bootcamp upgrade'
  );
  assert.equal(appSrc.includes('engineRef.current?.clearInspection()'), true);

  // 8. Verify BootcampOverlay inverts scrim onto playfieldCutout while keeping targetCutout ring
  const overlaySrc = fs.readFileSync(
    path.join(root, 'src/components/BootcampOverlay.tsx'),
    'utf8'
  );
  assert.equal(overlaySrc.includes('data-battlefield-clear='), true);
  assert.equal(overlaySrc.includes('scrimCutout'), true);
  assert.equal(overlaySrc.includes('targetCutout'), true);
});

test('v0.12.13-alpha Mini Armoury Empty Loadout Control, Deploy Gating & Quick Restart Confirmation', () => {
  const fresh = createDefaultSave();

  // 1. Intentionally empty loadout array stays at 0 equipped turrets (no random/starter auto-refill)
  const emptyArray = [null, null, null, null, null, null, null, null];
  const keptEmpty = sanitizeEquippedLoadout(emptyArray, fresh.unlockedTowers, 4);
  assert.equal(keptEmpty.length, 8);
  assert.equal(keptEmpty.filter((id) => id !== null).length, 0);

  const savedEmpty = updateEquippedLoadoutInSave(fresh, emptyArray);
  assert.equal(getEquippedLoadout(savedEmpty).filter((id) => id !== null).length, 0);

  // 2. Removing the last equipped turret leaves 0 equipped cleanly
  const singleOnly = toggleTowerInLoadout(
    ['vulcan', null, null, null, null, null, null, null],
    'vulcan',
    4,
    fresh.unlockedTowers
  );
  assert.equal(singleOnly.action, 'removed');
  assert.equal(singleOnly.nextLoadout.filter((id) => id !== null).length, 0);

  // 3. Corrupted / non-array save data still safely falls back to defaults (3 deployable starter turrets)
  const corrupted = sanitizeEquippedLoadout('corrupted', fresh.unlockedTowers, 4);
  assert.equal(corrupted.filter((id) => id !== null).length, 3);

  // 4. PreLevelSetupModal gates Deploy when < 1 turret equipped with clear inline text
  const root = path.resolve(process.cwd());
  const preLevelSrc = fs.readFileSync(
    path.join(root, 'src/components/PreLevelSetupModal.tsx'),
    'utf8'
  );
  assert.equal(preLevelSrc.includes('disabled={!canDeploy}'), true);
  assert.equal(preLevelSrc.includes('Select at least 1 turret to deploy'), true);

  // 5. GameHud & App.tsx provide theme-aware Quick Restart with 2-stage confirmation
  const hudSrc = fs.readFileSync(path.join(root, 'src/components/GameHud.tsx'), 'utf8');
  assert.equal(hudSrc.includes('data-testid="hud-quick-restart-btn"'), true);
  assert.equal(hudSrc.includes('onRequestRestart'), true);

  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  assert.equal(appSrc.includes('data-testid="quick-restart-confirm-modal"'), true);
  assert.equal(appSrc.includes('data-testid="quick-restart-cancel-btn"'), true);
  assert.equal(appSrc.includes('data-testid="quick-restart-confirm-btn"'), true);
  assert.equal(appSrc.includes('Restart level? Are you sure?'), true);
  assert.equal(appSrc.includes('engineRef.current?.restartCurrentLevel()'), true);
  assert.equal(appSrc.includes('Select at least 1 turret to deploy'), true);

  // 6. Changelog blue highlights for Mini Armoury, Loadout, and Quick Restart
  const sysSegs = parseChangelogHighlightSegments('Mini Armoury Loadout Quick Restart');
  for (const seg of sysSegs.filter((s) => s.text.trim().length > 0)) {
    assert.equal(seg.tone, 'system', `Expected blue highlight for "${seg.text}"`);
  }
});

test('v0.12.14-alpha Direct-Tap Trap Slots, Loadout Cleanup & Armoury Trap Branch Star Unlocks', () => {
  const fresh = createDefaultSave();

  // 1. Trap Blueprint (barricade) is completely excluded from deployable loadouts & build bar
  assert.equal(isLoadoutTowerId('barricade'), false);
  assert.equal(isLoadoutTowerId('vulcan'), true);
  assert.equal(
    LOADOUT_TOWER_DEFS.some((t) => t.id === 'barricade'),
    false,
    'LOADOUT_TOWER_DEFS must exclude map Trap Slots'
  );
  const injected = sanitizeEquippedLoadout(
    ['vulcan', 'barricade', 'pyro', null, null, null, null, null],
    [...fresh.unlockedTowers, 'barricade'],
    4
  );
  assert.equal(injected.includes('barricade'), false);
  const toggledTrap = toggleTowerInLoadout(
    ['vulcan', null, null, null, null, null, null, null],
    'barricade',
    4,
    [...fresh.unlockedTowers, 'barricade']
  );
  assert.equal(toggledTrap.action, 'ignored');

  // 2. Trap branch Star unlocks: Spike Strip unlocked by default; others unlock cleanly via Stars
  assert.deepEqual(DEFAULT_UNLOCKED_TRAP_BRANCHES, ['spike_strip']);
  assert.equal(isTrapBranchUnlocked('spike_strip', fresh.unlockedTrapBranches, false), true);
  assert.equal(isTrapBranchUnlocked('slime_strip', fresh.unlockedTrapBranches, false), false);
  assert.equal(isTrapBranchUnlocked('slime_strip', fresh.unlockedTrapBranches, true), true);

  const starredSave = {
    ...fresh,
    levelStars: {
      ...fresh.levelStars,
      [LEVEL_DEFS[0].id]: {
        normalClear: true,
        perfectHp: true,
        speedClear: true,
        hardcoreClear: false,
        endlessStar: false,
        bestClearSeconds: 100,
        bestPeakSwarm: 30,
        bestBiomass: 200,
      },
    },
  };
  assert.equal(canUnlockTrapBranch(starredSave, 'slime_strip'), true);
  const afterSlimeUnlock = unlockTrapBranchInSave(starredSave, 'slime_strip');
  assert.equal(isTrapBranchUnlocked('slime_strip', afterSlimeUnlock.unlockedTrapBranches, false), true);
  assert.equal(getStarsSpentOnTrapBranches(afterSlimeUnlock), 1);

  // 3. Direct-tap trap slot wiring + empty ghost cleanup on close + Armoury & Manual sync
  const root = path.resolve(process.cwd());
  const engineSrc = fs.readFileSync(path.join(root, 'src/engine/SwarmEngine.ts'), 'utf8');
  assert.equal(engineSrc.includes('openTrapBlueprintAtSlot'), true);
  assert.equal(engineSrc.includes('isTrapBranchUnlocked'), true);

  const traySrc = fs.readFileSync(path.join(root, 'src/components/TowerTray.tsx'), 'utf8');
  assert.equal(traySrc.includes("placementType !== 'barricade'"), true);

  const armorySrc = fs.readFileSync(path.join(root, 'src/components/ArmoryModal.tsx'), 'utf8');
  assert.equal(armorySrc.includes('data-testid="armory-trap-branches"'), true);

  const manualSrc = fs.readFileSync(path.join(root, 'src/config/manualData.ts'), 'utf8');
  assert.equal(manualSrc.includes('Direct-Tap Trap Slots'), true);

  // 4. Changelog colour-coding matches red/blue specification
  const combatSegs = parseChangelogHighlightSegments('Trap Slots Barricade Spike Slime');
  for (const seg of combatSegs.filter((s) => s.text.trim().length > 0)) {
    assert.equal(seg.tone, 'combat', `Expected red combat highlight for "${seg.text}"`);
  }
  const systemSegs = parseChangelogHighlightSegments('Loadout Armoury Manual Tutorial');
  for (const seg of systemSegs.filter((s) => s.text.trim().length > 0)) {
    assert.equal(seg.tone, 'system', `Expected blue system highlight for "${seg.text}"`);
  }
});

test('v0.12.15-alpha Bootcamp 1x Speed Lock & Normal-Play Speed Control', () => {
  // 1. Speed Dial mini-tour steps allow player to test 2x/3x/0.5x freely
  assert.equal(isBootcampSpeedTourStep('r1_open_speed_dial'), true);
  assert.equal(isBootcampSpeedTourStep('r1_speed_up'), true);
  assert.equal(isBootcampSpeedTourStep('r1_speed_down'), true);
  assert.equal(resolveEnforcedTutorialSpeed(true, 'r1_speed_up', 2, true), null);
  assert.equal(resolveEnforcedTutorialSpeed(true, 'r1_speed_down', 0.5, true), null);

  // 2. All other active Bootcamp steps on playing screen enforce 1x speed (never stuck on 0.5x/0x/3x)
  assert.equal(isBootcampSpeedTourStep('r1_combat'), false);
  assert.equal(resolveEnforcedTutorialSpeed(true, 'r1_combat', 0.5, true), 1);
  assert.equal(resolveEnforcedTutorialSpeed(true, 'r1_combat', 3, true), 1);
  assert.equal(resolveEnforcedTutorialSpeed(true, 'r2_start_wave', 0.5, true), 1);
  assert.equal(resolveEnforcedTutorialSpeed(true, 'r3_clone_turret', 0, true), 1);
  assert.equal(resolveEnforcedTutorialSpeed(true, 'r1_combat', 1, true), null);

  // 3. Paused modal steps (Manual/Settings/Menu) stay paused cleanly
  assert.equal(resolveEnforcedTutorialSpeed(true, 'r1_settings_audio', 0, false), null);

  // 4. Outside Bootcamp (normal play / after tutorial completed or skipped), speed is never locked
  assert.equal(resolveEnforcedTutorialSpeed(false, null, 0.5, true), null);
  assert.equal(resolveEnforcedTutorialSpeed(false, null, 3, true), null);

  // 5. Verify SwarmEngine & App.tsx wiring enforce 1x on wave start, step transitions, and end of speed tour
  const root = path.resolve(process.cwd());
  const engineSrc = fs.readFileSync(path.join(root, 'src/engine/SwarmEngine.ts'), 'utf8');
  assert.equal(engineSrc.includes('resolveEnforcedTutorialSpeed('), true);
  assert.equal(engineSrc.includes('this.speed = 1;'), true);

  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  assert.equal(appSrc.includes('engineRef.current?.setSpeed(1);'), true);

  // 6. Changelog blue highlights for Tutorial and Speed
  const sysSegs = parseChangelogHighlightSegments('Tutorial Speed');
  for (const seg of sysSegs.filter((s) => s.text.trim().length > 0)) {
    assert.equal(seg.tone, 'system', `Expected blue highlight for "${seg.text}"`);
  }
});

test('Interactive Field Manual: opaque sticky tab bar, concise 1-line Basics copy, 6 interactive demos, --sf-* tokens, and reduced-motion rules', () => {
  const root = path.resolve(process.cwd());
  const pcCards = buildDynamicManualGuideSections(['vulcan', 'barricade'], false, 'pc');
  const mobileCards = buildDynamicManualGuideSections(['vulcan', 'barricade'], false, 'mobile');

  // 1. Every Basics card body is 1 crisp short line (<= 115 chars, zero multi-sentence walls)
  for (const card of [...pcCards, ...mobileCards]) {
    assert.ok(card.body.length <= 115, `Card ${card.id} body too long (${card.body.length}): ${card.body}`);
    assert.equal(card.body.includes('\n'), false, `Card ${card.id} body must be single-line`);
  }

  // 2. Sticky header uses opaque override class and z-30 above z-0 tab panels
  const manualSrc = fs.readFileSync(
    path.join(root, 'src/components/TutorialManualPanel.tsx'),
    'utf8'
  );
  assert.equal(manualSrc.includes('sf-manual-sticky-header'), true);
  assert.equal(manualSrc.includes('sticky top-0 z-30'), true);
  assert.equal(manualSrc.includes('manual-sticky-header'), true);
  assert.equal(manualSrc.includes('DeploymentDemo'), true);
  assert.equal(manualSrc.includes('ProgressionDemo'), true);
  assert.equal(manualSrc.includes('TerrainLosDemo'), true);
  assert.equal(manualSrc.includes('TrapSlotsDemo'), true);
  assert.equal(manualSrc.includes('MissionsGeneratorDemo'), true);
  assert.equal(manualSrc.includes('AccountCosmeticsDemo'), true);

  // 3. Interactive demos contain zero hardcoded hex colors (ignoring PLAYER#0421 tag), reuse TowerSpriteCanvas, and expose 48px+ touch targets
  const demosSrc = fs.readFileSync(
    path.join(root, 'src/components/ManualInteractiveDemos.tsx'),
    'utf8'
  );
  const demosWithoutTags = demosSrc.replace(/PLAYER#0421/g, '');
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(demosWithoutTags), false, 'ManualInteractiveDemos must use --sf-* tokens only');
  assert.equal(demosSrc.includes('TowerSpriteCanvas'), true);
  assert.equal(demosSrc.includes('min-h-[48px]'), true);
  for (const snippet of [
    'demo-deploy-${item.id}',
    "id: 'place'",
    "id: 'multi'",
    "id: 'aim'",
    'demo-prog-stars',
    'demo-prog-biomass',
    'demo-terrain-cover-toggle',
    'demo-trap-${tab.id}',
    "id: 'barricade'",
    "id: 'spike'",
    "id: 'slime'",
    "id: 'platform'",
    "id: 'spotlight'",
    'demo-trap-lure-toggle',
    'demo-arch-${arch.id}',
    "id: 'serpent'",
    "id: 'split_fork'",
    "id: 'pincer'",
    "id: 'canal'",
    "id: 'spiral'",
    "id: 'blitz'",
  ]) {
    assert.equal(demosSrc.includes(snippet), true, `Missing interactive control ${snippet}`);
  }

  // 4. CSS forces opaque sticky background and disables demo animations under prefers-reduced-motion
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
  assert.equal(cssSrc.includes('.sf-manual-sticky-header'), true);
  assert.equal(cssSrc.includes('background-color: var(--sf-surface) !important;'), true);
  assert.equal(cssSrc.includes('.manual-aim-sweep'), true);
  assert.equal(cssSrc.includes('.manual-spotlight-sweep'), true);
  assert.equal(cssSrc.includes('animation: none !important;'), true);
});

test('v0.12.16-alpha 3-second Next Wave Cooldown & Blue Changelog Highlights', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const typesMod = await import('../config/types');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  // 1. Single source-of-truth cooldown constant is 3.0 seconds
  assert.equal(typesMod.NEXT_WAVE_COOLDOWN_SECONDS, 3.0);

  // 2. Engine blocks spam-calls, ticks cooldown in real time, resets on start/restart, and clears on Bootcamp wave clear
  const engineSrc = fs.readFileSync(
    path.join(root, 'src/engine/SwarmEngine.ts'),
    'utf8'
  );
  assert.equal(engineSrc.includes('if (this.callWaveCooldown > 0) return;'), true);
  assert.equal(
    engineSrc.includes('this.callWaveCooldown = NEXT_WAVE_COOLDOWN_SECONDS;'),
    true
  );
  assert.equal(
    engineSrc.includes('Math.max(0, this.callWaveCooldown - rawDt)'),
    true
  );
  assert.equal(engineSrc.includes('this.callWaveCooldown = 0;'), true);
  assert.equal(
    engineSrc.includes('callWaveCooldown: Math.max(0, this.callWaveCooldown)'),
    true
  );
  assert.equal(engineSrc.includes('this.callWaveCooldown <= 0 &&'), true);

  // 3. GameHud shows disabled state, countdown text, and theme-aware cooldown fill
  const hudSrc = fs.readFileSync(
    path.join(root, 'src/components/GameHud.tsx'),
    'utf8'
  );
  assert.equal(hudSrc.includes('disabled={!hud.canCallWave || isOnCallCooldown}'), true);
  assert.equal(hudSrc.includes('data-testid="call-wave-cooldown-fill"'), true);
  assert.equal(hudSrc.includes('data-testid="call-wave-cooldown-timer"'), true);
  assert.equal(hudSrc.includes('bg-[var(--sf-accent)]/25'), true);
  assert.equal(hudSrc.includes('{callCooldownSeconds}s'), true);

  // 4. Required v0.12.16-alpha keywords highlight in blue
  const v16Entry = changelogMod.CHANGELOG.find((e) => e.version === 'v0.12.16-alpha');
  assert.ok(v16Entry);
  const segs = v16Entry.changes.flatMap((line) =>
    changelogMod.parseChangelogHighlightSegments(line)
  );
  const blueWords = segs.filter((s) => s.tone === 'system').map((s) => s.text);
  assert.equal(blueWords.includes('Field Manual'), true);
  assert.equal(blueWords.includes('Next Wave'), true);
  assert.equal(blueWords.includes('Cooldown'), true);
});

test('v0.12.17-alpha Upgrade Panel Clear Battlefield (No Backdrop Scrim/Tint)', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  const panelSrc = fs.readFileSync(
    path.join(root, 'src/components/TowerUpgradeSheetModal.tsx'),
    'utf8'
  );
  // Zero dark backdrop/scrim/blur behind either Trap Blueprint or Turret Upgrade Panel
  assert.equal(panelSrc.includes('--sf-backdrop'), false);
  assert.equal(panelSrc.includes('backdrop-blur'), false);
  assert.equal(
    panelSrc.match(/data-testid="upgrade-panel-overlay"/g)?.length,
    2
  );
  assert.equal(panelSrc.match(/bg-transparent/g)?.length, 2);

  // Panel cards stay opaque and theme-matched via --sf-surface
  assert.equal(panelSrc.includes('bg-[var(--sf-surface)]'), true);

  // Required v0.12.17-alpha keyword highlights in blue
  const v17Entry = changelogMod.CHANGELOG.find((e) => e.version === 'v0.12.17-alpha');
  assert.ok(v17Entry);
  const segs = v17Entry.changes.flatMap((line) =>
    changelogMod.parseChangelogHighlightSegments(line)
  );
  const blueWords = segs.filter((s) => s.tone === 'system').map((s) => s.text);
  assert.equal(blueWords.includes('Upgrade Panel'), true);
});

test('v0.12.18-alpha Zero-Flash Inspector Drawers & Clear Canvas Stacking', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = path.resolve(process.cwd());

  // 1. Canvas resizes redraw immediately when not on title screen
  const engineSrc = fs.readFileSync(
    path.join(root, 'src/engine/SwarmEngine.ts'),
    'utf8'
  );
  const resizeIdx = engineSrc.indexOf('private applyCanvasResize(');
  assert.ok(resizeIdx > 0);
  const resizeSlice = engineSrc.slice(resizeIdx, resizeIdx + 850);
  assert.equal(resizeSlice.includes('this.render();'), true);

  // 2. Playfield canvas has explicit relative z-0 stacking and transparent wrapper
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  assert.equal(
    appSrc.includes('relative z-0 flex-1 min-h-[160px] min-w-0 overflow-hidden bg-transparent'),
    true
  );
  assert.equal(
    appSrc.includes('relative z-0 block w-full h-full touch-none'),
    true
  );

  // 3. Both non-docked inspector modal overlays explicitly mark zero backdrop
  const panelSrc = fs.readFileSync(
    path.join(root, 'src/components/TowerUpgradeSheetModal.tsx'),
    'utf8'
  );
  assert.equal(panelSrc.match(/data-backdrop="none"/g)?.length, 2);
});

test('v0.12.19-alpha Narrow-Viewport Docked Breakpoint Alignment & Panel Caps', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  // Docked panel layout requires BOTH >=1024px width AND landscape aspect-ratio >=115/100
  assert.equal(
    appSrc.includes('(min-width: 1024px) and (min-aspect-ratio: 115/100)'),
    true
  );
  assert.equal(appSrc.includes("window.matchMedia('(min-aspect-ratio: 115/100)')"), true);
  assert.equal(appSrc.includes('const dockedDesktop = wideDesktop && mqLandscape.matches;'), true);

  // Both docked panels cap width at 42vw so narrow landscape windows stay unobstructed
  const panelSrc = fs.readFileSync(
    path.join(root, 'src/components/TowerUpgradeSheetModal.tsx'),
    'utf8'
  );
  assert.equal(panelSrc.match(/max-w-\[42vw\]/g)?.length, 2);

  // Required v0.12.19-alpha keywords highlight in blue
  const v19Entry = changelogMod.CHANGELOG.find((e) => e.version === 'v0.12.19-alpha');
  assert.ok(v19Entry);
  const segs = v19Entry.changes.flatMap((line) =>
    changelogMod.parseChangelogHighlightSegments(line)
  );
  const blueWords = segs.filter((s) => s.tone === 'system').map((s) => s.text);
  assert.equal(blueWords.includes('Viewport'), true);
  assert.equal(blueWords.includes('Upgrade Panel'), true);
});

test('v0.12.20-alpha Heavy Metal Final Wave, 2-Run Wall Curve, Flak/Tesla Balance & Early-Bonus Fix', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const changelogMod = await import('../config/changelog');
  const enemiesMod = await import('../config/enemies');
  const levelsMod = await import('../config/levels');
  const towersMod = await import('../config/towers');
  const audioMod = await import('./audio');
  const root = path.resolve(process.cwd());

  // 1. Late & Endless waves route to Stage 3 (`C3A–C3C`), escalating into `B2`/`B3` on Boss warning/spawn
  const baseAudio = {
    screen: 'playing' as const,
    mode: 'normal' as const,
    wave: 8,
    totalWaves: 8,
    isPrepPhase: false,
    isBarricadeSetupPhase: false,
    hasActiveBoss: false,
    hasBossWarning: false,
    isTutorial: false,
    levelId: 'lvl_1',
  };
  assert.equal(audioMod.resolveMusicTrack(baseAudio), 'C3A');
  assert.equal(
    audioMod.resolveMusicTrack({ ...baseAudio, hasBossWarning: true }),
    'B1'
  );
  assert.equal(
    audioMod.resolveMusicTrack({
      ...baseAudio,
      levelId: 'lvl_4',
      hasBossWarning: true,
    }),
    'B2'
  );
  assert.equal(
    audioMod.resolveMusicTrack({
      ...baseAudio,
      levelId: 'lvl_10',
      mode: 'hardcore',
      wave: 10,
      totalWaves: 10,
      hasActiveBoss: true,
    }),
    'B3'
  );
  // Endless stays in Stage 3 (`C3A–C3C`) when no boss is active
  assert.equal(
    audioMod.resolveMusicTrack({ ...baseAudio, mode: 'endless', wave: 12, totalWaves: 8 }),
    'C3A'
  );

  // 2. Sector 1 Run 1 wall & Ironclad Ram tuning
  const ram = enemiesMod.ENEMY_BY_ID.boss_ironclad_ram;
  assert.equal(ram.hp, 2100);
  assert.equal(ram.armor, 0.38);
  const lvl1 = levelsMod.LEVEL_DEFS.find((l) => l.id === 'lvl_1')!;
  const lvl3 = levelsMod.LEVEL_DEFS.find((l) => l.id === 'lvl_3')!;
  const lvl4 = levelsMod.LEVEL_DEFS.find((l) => l.id === 'lvl_4')!;
  assert.equal(lvl1.startingCash, 285);
  assert.equal(lvl1.killRewardMultiplier, 1.05);
  assert.equal(lvl1.waves[lvl1.waves.length - 1].hpMultiplier, 1.75);
  assert.ok(lvl4.killRewardMultiplier < lvl3.killRewardMultiplier);

  // 3. Flak and Tesla outlier rebalances
  const flak = towersMod.TOWER_BY_ID.flak;
  const flakMaxDps = flak.tracks!.damage.values[4] * flak.tracks!.fireRate.values[4];
  assert.ok(flakMaxDps <= 1200, `Flak max AxB DPS should be <= 1200, got ${flakMaxDps}`);
  const tesla = towersMod.TOWER_BY_ID.tesla;
  assert.equal(tesla.tracks!.coreStat.values[4], 6);

  // 4. Engine forfeits overlapping previous waveClearBonus on early calls and warns on final wave
  const engineSrc = fs.readFileSync(path.join(root, 'src/engine/SwarmEngine.ts'), 'utf8');
  assert.equal(engineSrc.includes('forfeitPrevClearBonus = false'), true);
  assert.equal(engineSrc.includes('calledEarlyWhileActive && bonus > 0'), true);
  assert.equal(engineSrc.includes('waveIndex === this.level.waves.length - 1'), true);

  // 5. Required v0.12.20-alpha changelog keywords highlight in blue
  const v20Entry = changelogMod.CHANGELOG.find((e) => e.version === 'v0.12.20-alpha');
  assert.ok(v20Entry);
  const segs = v20Entry.changes.flatMap((line) =>
    changelogMod.parseChangelogHighlightSegments(line)
  );
  const blueWords = segs.filter((s) => s.tone === 'system').map((s) => s.text);
  assert.equal(blueWords.includes('Audio'), true);
  assert.equal(blueWords.includes('Economy'), true);
});

test('v0.12.21-alpha Synergy-Proof 2-Run Heavy Metal Wall, Continuous-DoT Fix & Boss Slow Resistance', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const changelogMod = await import('../config/changelog');
  const combatMod = await import('./combat');
  const enemiesMod = await import('../config/enemies');
  const levelsMod = await import('../config/levels');
  const typesMod = await import('../config/types');
  const tracksMod = await import('./towerTracks');
  const tutorialMod = await import('../config/tutorial');
  const root = path.resolve(process.cwd());

  // 1. Continuous per-frame DoT fix: Spike Strip Lv1 (16 DPS) & Pyro Burn vs Hazmat (0.96 DPS) never floor to 60 DPS
  const dt = 1 / 60;
  const spikeTick = combatMod.resolveEnemyDamage({
    rawDamage: 16 * dt,
    armor: 0,
    flatArmor: 0,
    armorPierce: 0.15,
    shredAmount: 0,
    frontalReduction: 0,
    burnResistance: 0,
    isFireDamage: false,
    isAoE: true,
    enemyAngle: 0,
    bioShieldHp: 0,
    tickDt: dt,
  });
  assert.ok(Math.abs(spikeTick.totalDamage / dt - 16) < 0.05, `Expected ~16 DPS, got ${spikeTick.totalDamage / dt}`);

  const pyroHazmatTick = combatMod.resolveEnemyDamage({
    rawDamage: 12 * (1 - 0.92) * dt,
    armor: 0.08,
    flatArmor: 0,
    armorPierce: 1,
    shredAmount: 0,
    frontalReduction: 0,
    burnResistance: 0,
    isFireDamage: true,
    isAoE: true,
    enemyAngle: 0,
    bioShieldHp: 0,
    tickDt: dt,
  });
  assert.ok(
    Math.abs(pyroHazmatTick.totalDamage / dt - 0.96) < 0.05,
    `Expected ~0.96 DPS vs Hazmat, got ${pyroHazmatTick.totalDamage / dt}`
  );

  // Direct hits without tickDt still keep the >= 1 damage floor
  const directHit = combatMod.resolveEnemyDamage({
    rawDamage: 0.4,
    armor: 0.5,
    flatArmor: 10,
    armorPierce: 0,
    shredAmount: 0,
    frontalReduction: 0,
    burnResistance: 0,
    isFireDamage: false,
    isAoE: false,
    enemyAngle: 0,
    bioShieldHp: 0,
  });
  assert.equal(directHit.totalDamage, 1);

  // 2. Boss slow resistance: halves slow strength and caps at 35% max slow
  assert.equal(combatMod.BOSS_SLOW_RESISTANCE, 0.5);
  assert.equal(combatMod.BOSS_MAX_SLOW_FACTOR, 0.35);
  assert.ok(Math.abs(combatMod.computeEffectiveMoveSpeed(100, 2, 0.5, 0, 0, 1, false) - 50) < 0.01);
  assert.ok(Math.abs(combatMod.computeEffectiveMoveSpeed(100, 2, 0.5, 0, 0, 1, true) - 75) < 0.01);
  assert.ok(Math.abs(combatMod.computeEffectiveMoveSpeed(100, 2, 0.9, 0, 0, 1, true) - 65) < 0.01);

  // 3. SwarmEngine wires tickDt on Burn, Acid, and Spike Strip, and passes isBoss to both move-speed calls
  const engineSrc = fs.readFileSync(path.join(root, 'src/engine/SwarmEngine.ts'), 'utf8');
  assert.equal(engineSrc.includes('tickDt: burnDt,'), true);
  assert.equal(engineSrc.includes('tickDt: acidDt,'), true);
  assert.equal(engineSrc.includes('tickDt: dt,'), true);
  assert.equal(engineSrc.includes('tickDt: opts?.tickDt,'), true);
  assert.equal(engineSrc.includes('pool.isBoss[idx] === 1'), true);
  assert.equal(engineSrc.includes('pool.isBoss[eIdx] === 1'), true);

  // 4. Across Sectors 1-10: monotonic EHP/PreFinalCash, FinEHP/PrevEHP >= 2.0, armorBonus >= 0.08, S1 W8 mix
  let prevRatio = -Infinity;
  for (let s = 1; s <= 10; s++) {
    const lvl = levelsMod.LEVEL_DEFS.find((l) => l.id === `lvl_${s}`)!;
    assert.ok(lvl, `Missing lvl_${s}`);
    const wN = lvl.waves.length;
    const finalW = lvl.waves[wN - 1];
    const prevW = lvl.waves[wN - 2];
    const balFinal = levelsMod.computeWaveBalance(lvl, wN - 1, 'normal');
    const balPrev = levelsMod.computeWaveBalance(lvl, wN - 2, 'normal');
    assert.ok((finalW.armorBonus ?? 0) >= 0.08, `lvl_${s} final wave armorBonus too low`);

    let preCash = lvl.startingCash;
    for (let i = 0; i < wN - 1; i++) {
      const b = levelsMod.computeWaveBalance(lvl, i, 'normal');
      for (const g of lvl.waves[i].groups) {
        preCash += g.count * Math.max(0.5, enemiesMod.ENEMY_BY_ID[g.enemyType].bounty * b.killRewardMult);
      }
      preCash += b.waveClearBonus;
    }

    const waveEhp = (w: typeof finalW, b: typeof balFinal) =>
      w.groups.reduce((sum, g) => {
        const e = enemiesMod.ENEMY_BY_ID[g.enemyType];
        const hp = e.hp * b.hpMult;
        const arm = Math.min(0.78, e.armor + b.armorBonus);
        return sum + g.count * (hp / (1 - arm));
      }, 0);

    const prevEhp = waveEhp(prevW, balPrev);
    const finEhp = waveEhp(finalW, balFinal);
    const finPerPrev = finEhp / prevEhp;
    const ehpPerDollar = finEhp / preCash;
    assert.ok(finPerPrev >= 2.0, `lvl_${s} FinEHP/PrevEHP expected >= 2.0, got ${finPerPrev.toFixed(2)}`);
    assert.ok(
      ehpPerDollar > prevRatio,
      `lvl_${s} EHP/$ (${ehpPerDollar.toFixed(1)}) must exceed prior sector (${prevRatio.toFixed(1)})`
    );
    prevRatio = ehpPerDollar;

    if (s === 1) {
      const types = new Set(finalW.groups.map((g) => g.enemyType));
      assert.equal(types.has('hazmat'), true);
      assert.equal(types.has('field_medic'), true);
      assert.equal(types.has('armored_brute'), true);
      assert.equal(types.has('boss_ironclad_ram'), true);
    }
  }

  // 5. Guardrails stay intact
  assert.equal(typesMod.NEXT_WAVE_COOLDOWN_SECONDS, 3.0);
  assert.equal(tracksMod.SELL_REFUND_RATE, 0.7);
  assert.equal(tracksMod.computeSellRefund(100, false), 100);
  assert.equal(tracksMod.computeSellRefund(100, true), 70);
  assert.equal(tutorialMod.BOOTCAMP_LEVEL_DEF.waves.length, 5);

  // 6. Changelog highlights both red (combat) and blue (system) keywords
  const v1221 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.12.21-alpha')!;
  assert.ok(v1221, 'Missing v0.12.21-alpha changelog entry');
  const segs = v1221.changes.flatMap((line) =>
    changelogMod.parseChangelogHighlightSegments(line)
  );
  const redWords = segs.filter((s) => s.tone === 'combat').map((s) => s.text);
  const blueWords = segs.filter((s) => s.tone === 'system').map((s) => s.text);
  assert.equal(redWords.includes('Spike Strip'), true);
  assert.equal(redWords.includes('Bosses'), true);
  assert.equal(blueWords.includes('Economy'), true);
});

test('v0.13.0-alpha Iron Curtain Series Badge, Reduced-Motion Glow & Balance Milestone', async () => {
  const changelogMod = await import('../config/changelog');
  const combatMod = await import('./combat');
  const typesMod = await import('../config/types');
  const tracksMod = await import('./towerTracks');
  const tutorialMod = await import('../config/tutorial');

  const root = path.resolve(process.cwd());
  const titleSrc = fs.readFileSync(path.join(root, 'src/components/TitleScreen.tsx'), 'utf8');
  const settingsSrc = fs.readFileSync(path.join(root, 'src/components/SettingsModal.tsx'), 'utf8');
  const modalSrc = fs.readFileSync(path.join(root, 'src/components/ChangelogModal.tsx'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');

  // 1. Version & Series Name exports remain active
  assert.ok(changelogMod.CURRENT_SERIES_NAME.length > 0);

  // 2. Series badge relocated out of persistent TitleScreen header into SettingsModal & ChangelogModal
  assert.equal(titleSrc.includes('CURRENT_SERIES_NAME'), true);
  assert.equal(titleSrc.includes('sf-series-badge'), false);
  assert.equal(settingsSrc.includes('data-testid="settings-version-badge"'), true);
  assert.equal(settingsSrc.includes('data-series={CURRENT_SERIES_NAME}'), true);
  assert.equal(settingsSrc.includes('sf-series-badge'), true);
  assert.equal(modalSrc.includes('CURRENT_SERIES_NAME'), true);
  assert.equal(modalSrc.includes('sf-series-badge'), true);
  assert.equal(modalSrc.includes('{CURRENT_VERSION} · {CURRENT_SERIES_NAME}'), true);

  // 3. Calm breathing glow uses ONLY --sf-* tokens (zero hardcoded hexes) & respects reduced motion
  const breathIdx = cssSrc.indexOf('@keyframes sfSeriesBadgeBreath');
  assert.ok(breathIdx > 0, 'Missing sfSeriesBadgeBreath keyframes');
  const badgeSlice = cssSrc.slice(breathIdx, breathIdx + 700);
  assert.equal(badgeSlice.includes('var(--sf-accent-soft)'), true);
  assert.equal(badgeSlice.includes('var(--sf-accent-border)'), true);
  assert.equal(badgeSlice.includes('3.6s'), true);
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(badgeSlice), false, 'Series badge CSS must not contain hardcoded hex colors');

  const rmIdx = cssSrc.lastIndexOf('@media (prefers-reduced-motion: reduce)');
  assert.ok(rmIdx > breathIdx, 'Reduced-motion rule must follow badge definition');
  const rmSlice = cssSrc.slice(rmIdx);
  assert.equal(rmSlice.includes('.sf-series-badge'), true);
  assert.equal(rmSlice.includes('animation: none'), true);

  // 4. v0.13.0-alpha changelog entry highlights combat (red) and system (blue) keywords
  const v130 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.13.0-alpha')!;
  assert.ok(v130, 'Missing v0.13.0-alpha changelog entry');
  assert.equal(v130.type, 'Major');
  assert.equal(v130.title.includes('Iron Curtain'), true);
  const segs = v130.changes.flatMap((line) =>
    changelogMod.parseChangelogHighlightSegments(line)
  );
  const redWords = new Set(segs.filter((s) => s.tone === 'combat').map((s) => s.text));
  const blueWords = new Set(segs.filter((s) => s.tone === 'system').map((s) => s.text));
  for (const kw of ['Bosses', 'Flak', 'Tesla', 'Spike Strip']) {
    assert.equal(redWords.has(kw), true, `Missing red highlight for "${kw}"`);
  }
  for (const kw of ['Audio', 'Economy', 'UI', 'Cooldown', 'Refund']) {
    assert.equal(blueWords.has(kw), true, `Missing blue highlight for "${kw}"`);
  }

  // 5. Core guardrails stay intact
  assert.equal(typesMod.NEXT_WAVE_COOLDOWN_SECONDS, 3.0);
  assert.equal(tracksMod.SELL_REFUND_RATE, 0.7);
  assert.equal(tracksMod.computeSellRefund(100, false), 100);
  assert.equal(tutorialMod.BOOTCAMP_LEVEL_DEF.waves.length, 5);
  assert.equal(combatMod.BOSS_SLOW_RESISTANCE, 0.5);
});

test('v0.13.1-alpha First-Defeat Armoury Guided Tour: Persistence, Tether Spotlight, Non-Blocking Flow & Replay', async () => {
  const progMod = await import('./progression');
  const changelogMod = await import('../config/changelog');
  const tourMod = await import('../components/ArmouryTourOverlay');

  const root = path.resolve(process.cwd());
  const tourSrc = fs.readFileSync(path.join(root, 'src/components/ArmouryTourOverlay.tsx'), 'utf8');
  const titleSrc = fs.readFileSync(path.join(root, 'src/components/TitleScreen.tsx'), 'utf8');
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  const settingsSrc = fs.readFileSync(path.join(root, 'src/components/SettingsModal.tsx'), 'utf8');

  // 1. Persistence: defaults false, migrates safely, marks idempotently, resets cleanly
  const fresh = progMod.createDefaultSave();
  assert.equal(fresh.hasSeenArmouryTour, false);

  const migratedMissing = progMod.migrateSaveData({});
  assert.equal(migratedMissing.hasSeenArmouryTour, false);

  const migratedTrue = progMod.migrateSaveData({ hasSeenArmouryTour: true });
  assert.equal(migratedTrue.hasSeenArmouryTour, true);

  const marked = progMod.markArmouryTourSeenInSave(fresh);
  assert.equal(marked.hasSeenArmouryTour, true);
  assert.equal(marked.firstDefeatArmouryGuideSeen, true);
  assert.equal(fresh.hasSeenArmouryTour, false);
  assert.equal(progMod.markArmouryTourSeenInSave(marked), marked);

  const reset = progMod.resetArmouryTourInSave(marked);
  assert.equal(reset.hasSeenArmouryTour, false);
  assert.equal(reset.firstDefeatArmouryGuideSeen, false);
  assert.equal(progMod.resetArmouryTourInSave(reset), reset);

  // 2. Tour steps cover Main Menu nudge + 3 Armoury tips (no forced purchase)
  assert.deepEqual(
    tourMod.ARMOURY_TOUR_STEPS.map((s) => s.id),
    ['nudge', 'upgrades', 'unlocks', 'synergies']
  );
  assert.equal(tourSrc.includes('computeBootcampTetherGeometry'), true);
  assert.equal(tourSrc.includes('pointer-events-none'), true);
  assert.equal(tourSrc.includes('min-h-[48px]'), true);
  assert.equal(tourSrc.includes('data-testid="armoury-tour-skip-btn"'), true);
  assert.equal(tourSrc.includes('data-testid="armoury-tour-next-btn"'), true);
  assert.equal(tourSrc.includes('var(--sf-accent)'), true);
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(tourSrc), false, 'ArmouryTourOverlay must not hardcode hex colors');

  // 3. App, TitleScreen & Settings wiring (defeat with >0 Biomass triggers Main Menu nudge; replay in Alpha/Dev Tools)
  assert.equal(titleSrc.includes('ArmouryTourOverlay'), true);
  assert.equal(appSrc.includes("saveRef.current.biomassBank > 0 || (outcome?.biomassEarned ?? 0) > 0"), true);
  assert.equal(appSrc.includes("setArmouryTourStep('nudge')"), true);
  assert.equal(appSrc.includes("if (armouryTourStep === 'nudge' && nextTab === 'armory')"), true);
  assert.equal(settingsSrc.includes('data-testid="settings-replay-armoury-tour-btn"'), true);
  assert.equal(settingsSrc.includes('min-h-[48px]'), true);

  // 4. v0.13.1-alpha changelog highlights Armoury, Tutorial & Biomass in blue
  const v131 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.13.1-alpha')!;
  assert.ok(v131, 'Missing v0.13.1-alpha changelog entry');
  const segs = v131.changes.flatMap((line) =>
    changelogMod.parseChangelogHighlightSegments(line)
  );
  const blueWords = new Set(segs.filter((s) => s.tone === 'system').map((s) => s.text));
  for (const kw of ['Armoury', 'Tutorial', 'Biomass']) {
    assert.equal(blueWords.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.13.2-alpha Export / Import Save Code Tool: Round-Trip, Checksum Validation, 1-Step Confirm & Theme Tokens', async () => {
  const progMod = await import('./progression');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());
  const settingsSrc = fs.readFileSync(path.join(root, 'src/components/SettingsModal.tsx'), 'utf8');

  // 1. Round-trip preserves progress, Biomass, Armoury upgrades, tour flags, settings, and account
  const sample = progMod.createDefaultSave();
  sample.biomassBank = 12345;
  sample.turretUpgradeRanks = { 'vulcan:damage': 4, 'pyro:damage': 2 };
  sample.tutorialCompleted = true;
  sample.hasSeenArmouryTour = true;
  sample.firstDefeatArmouryGuideSeen = true;
  if (sample.settings) {
    sample.settings.gameplayVolume = 0.42;
    sample.settings.uiVolume = 0.65;
  }
  if (sample.account) {
    sample.account.username = 'IronCmdr';
  }

  const code = progMod.exportSaveCode(sample);
  assert.equal(code.startsWith('SF1:'), true);
  assert.equal(code.includes('.'), true);

  const imported = progMod.importSaveCode(code);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.save.biomassBank, 12345);
    assert.equal(imported.save.turretUpgradeRanks?.['vulcan:damage'], 4);
    assert.equal(imported.save.turretUpgradeRanks?.['pyro:damage'], 2);
    assert.equal(imported.save.tutorialCompleted, true);
    assert.equal(imported.save.hasSeenArmouryTour, true);
    assert.equal(imported.save.firstDefeatArmouryGuideSeen, true);
    assert.ok(Math.abs((imported.save.settings?.gameplayVolume ?? -1) - 0.42) < 0.001);
    assert.ok(Math.abs((imported.save.settings?.uiVolume ?? -1) - 0.65) < 0.001);
    assert.equal(imported.save.account?.username, 'IronCmdr');
  }

  // Whitespace-wrapped paste still succeeds cleanly
  const wrapped = `  ${code.slice(0, 20)}\n${code.slice(20)}  `;
  assert.equal(progMod.importSaveCode(wrapped).ok, true);

  // 2. Strict validation rejects empty, malformed, tampered, wrong-format, and future-schema codes
  assert.equal(progMod.importSaveCode('').ok, false);
  assert.equal(progMod.importSaveCode('   ').ok, false);
  assert.equal(progMod.importSaveCode('NOT_A_CODE').ok, false);
  assert.equal(progMod.importSaveCode('SF1:no-dot-separator').ok, false);
  assert.equal(progMod.importSaveCode(code.slice(0, -1)).ok, false); // truncated
  assert.equal(progMod.importSaveCode(code.replace('SF1:', 'SF1:deadbeef').replace(/deadbeef[0-9a-f]{8}/, 'deadbeef')).ok, false);

  // Future schema rejection
  const makeCodeWithEnvelope = (env: unknown) => {
    const payload = Buffer.from(JSON.stringify(env), 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    let hash = 0x811c9dc5;
    for (let i = 0; i < payload.length; i++) {
      hash ^= payload.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    const csum = (hash >>> 0).toString(16).padStart(8, '0');
    return `SF1:${csum}.${payload}`;
  };
  assert.equal(
    progMod.importSaveCode(
      makeCodeWithEnvelope({ fmt: 'other-game', schema: progMod.SAVE_SCHEMA_VERSION, data: {} })
    ).ok,
    false
  );
  assert.equal(
    progMod.importSaveCode(
      makeCodeWithEnvelope({ fmt: 'swarmfront-save', schema: progMod.SAVE_SCHEMA_VERSION + 1, data: {} })
    ).ok,
    false
  );

  // 3. SettingsModal Save Data UI: 48px+ targets, Copy confirmation, 1-step confirm, zero hardcoded hexes
  const sectionIdx = settingsSrc.indexOf('data-testid="settings-save-data-section"');
  assert.ok(sectionIdx > 0, 'Missing Save Data section in SettingsModal');
  const sectionEnd = settingsSrc.indexOf('/* 5. Collapsible Alpha / Dev Tools', sectionIdx);
  const sectionSlice = settingsSrc.slice(sectionIdx, sectionEnd);
  assert.equal(sectionSlice.includes('data-testid="settings-export-save-btn"'), true);
  assert.equal(sectionSlice.includes('data-testid="settings-export-copied-badge"'), true);
  assert.equal(sectionSlice.includes('data-testid="settings-import-save-input"'), true);
  assert.equal(sectionSlice.includes('data-testid="settings-import-save-btn"'), true);
  assert.equal(sectionSlice.includes('data-testid="settings-import-confirm-panel"'), true);
  assert.equal(sectionSlice.includes('data-testid="settings-import-error"'), true);
  assert.equal(sectionSlice.includes('data-testid="settings-import-success"'), true);
  assert.equal(sectionSlice.includes('min-h-[48px]'), true);
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(sectionSlice), false, 'Save Data UI must not hardcode hex colors');

  // 4. v0.13.2-alpha changelog highlights Settings and Save Data in blue
  const top = changelogMod.CHANGELOG.find((e) => e.version === 'v0.13.2-alpha');
  assert.ok(top, 'Missing v0.13.2-alpha changelog entry');
  const segs = top.changes.flatMap((line) =>
    changelogMod.parseChangelogHighlightSegments(line)
  );
  const blueWords = new Set(segs.filter((s) => s.tone === 'system').map((s) => s.text));
  for (const kw of ['Settings', 'Save Data']) {
    assert.equal(blueWords.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.15.0-alpha Escalation Phase 1: TP Budget, 5 New Enemies, 6 New Turrets & Series Badge', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const enemiesMod = await import('../config/enemies');
  const levelsMod = await import('../config/levels');
  const combatMod = await import('./combat');
  const changelogMod = await import('../config/changelog');

  // 1. TP Budget anchored to shambler = 1.0 TP + economy ratios ($0.70-$1.40/TP, 6-10 Biomass/TP)
  assert.equal(enemiesMod.computeEnemyThreatPoints(enemiesMod.ENEMY_BY_ID.shambler), 1.0);
  const expectedTP: Partial<Record<keyof typeof enemiesMod.ENEMY_BY_ID, number>> = {
    signal_jammer: 9.5,
    tunnel_burrower: 8.5,
    brood_carrier: 12,
    siphon_leech: 9.5,
    reactive_breacher: 34,
  };
  for (const [id, tp] of Object.entries(expectedTP) as [keyof typeof enemiesMod.ENEMY_BY_ID, number][]) {
    const def = enemiesMod.ENEMY_BY_ID[id];
    assert.ok(def, `Missing Escalation enemy ${id}`);
    assert.equal(enemiesMod.computeEnemyThreatPoints(def), tp, `${id} TP mismatch`);
    const goldPerTP = def.bounty / tp;
    const bioPerTP = def.biomassValue / tp;
    assert.ok(
      goldPerTP >= 0.7 && goldPerTP <= 1.4,
      `${id} gold/TP ${goldPerTP.toFixed(2)} out of [0.70, 1.40]`
    );
    assert.ok(
      bioPerTP >= 6 && bioPerTP <= 10,
      `${id} biomass/TP ${bioPerTP.toFixed(2)} out of [6, 10]`
    );
  }

  // 2. TP swap helper preserves wave TP budget within rounding tolerance
  const lvl1Wave = levelsMod.LEVEL_DEFS[0].waves[2];
  const beforeBudget = levelsMod.computeWaveThreatBudget(lvl1Wave);
  const swappedGroups = levelsMod.swapWaveGroupByTP(lvl1Wave.groups, 'shambler', 'signal_jammer', 0.5);
  const afterBudget = levelsMod.computeWaveThreatBudget({ groups: swappedGroups });
  const tpDrift = Math.abs(afterBudget.totalTP - beforeBudget.totalTP) / Math.max(1, beforeBudget.totalTP);
  assert.ok(tpDrift <= 0.12, `TP drift too large after swap: ${(tpDrift * 100).toFixed(1)}%`);
  assert.equal(swappedGroups.some((g) => g.enemyType === 'signal_jammer'), true);

  // 3. Signal Jammer cuts external buff bonuses by 50% (never below 100% base stats)
  assert.equal(combatMod.applySignalJammerToBuffBonus(40, true), 20);
  assert.equal(combatMod.applySignalJammerToBuffBonus(0, true), 0);

  // 4. Brood Carrier spawns 3 Brood Mites normally, 2 if burning or acid-melted
  assert.equal(combatMod.computeBroodCarrierMiteCount(0, 0), 3);
  assert.equal(combatMod.computeBroodCarrierMiteCount(2, 0), 2);
  assert.equal(combatMod.computeBroodCarrierMiteCount(0, 2), 2);

  // 5. Reactive Breacher ERA 95 post-armor cap & Shred / Acid / Helios bypass + EMP 3.5x Bio-Shield mult
  const eraBase = {
    rawDamage: 250,
    armor: 0.44,
    flatArmor: 10,
    armorPierce: 0.5,
    shredAmount: 0,
    isFireDamage: false,
    burnResistance: 0,
    isAoE: false,
    enemyAngle: 0,
    frontalReduction: 0,
    bioShieldHp: 0,
    reactiveHitCap: 95,
  };
  const capped = combatMod.resolveEnemyDamage({ ...eraBase, shredActive: false, acidActive: false });
  assert.equal(capped.eraCapped, true);
  assert.equal(capped.hpDamage, 95);

  const shredBypass = combatMod.resolveEnemyDamage({ ...eraBase, shredActive: true, shredAmount: 0.25 });
  assert.equal(shredBypass.eraCapped, false);
  assert.ok(shredBypass.hpDamage > 95);

  const acidBypass = combatMod.resolveEnemyDamage({ ...eraBase, acidActive: true });
  assert.equal(acidBypass.eraCapped, false);
  assert.ok(acidBypass.hpDamage > 95);

  const heliosBypass = combatMod.resolveEnemyDamage({ ...eraBase, bypassesEraCap: true });
  assert.equal(heliosBypass.eraCapped, false);
  assert.ok(heliosBypass.hpDamage > 95);

  const empShieldHit = combatMod.resolveEnemyDamage({
    ...eraBase,
    reactiveHitCap: 0,
    armor: 0,
    flatArmor: 0,
    rawDamage: 20,
    bioShieldHp: 100,
    bioShieldDamageMult: 3.5,
  });
  assert.equal(empShieldHit.shieldAbsorbed, 70);
  assert.equal(empShieldHit.remainingShieldHp, 30);

  // 6. All 6 new turrets exist with exact build/star costs & placement type
  const expectedTurrets: Array<{ id: string; cost: number; stars: number; placement: string }> = [
    { id: 'marksman', cost: 110, stars: 4, placement: 'land' },
    { id: 'helios', cost: 130, stars: 5, placement: 'land' },
    { id: 'ripper', cost: 95, stars: 3, placement: 'land' },
    { id: 'torpedo_barge', cost: 120, stars: 4, placement: 'water' },
    { id: 'thumper', cost: 105, stars: 3, placement: 'land' },
    { id: 'emp', cost: 125, stars: 5, placement: 'land' },
  ];
  for (const spec of expectedTurrets) {
    const t = TOWER_BY_ID[spec.id];
    assert.ok(t, `Missing Escalation turret ${spec.id}`);
    assert.equal(t.buildCost, spec.cost, `${spec.id} buildCost mismatch`);
    assert.equal(t.starUnlockCost, spec.stars, `${spec.id} starUnlockCost mismatch`);
    assert.equal(t.placementType, spec.placement, `${spec.id} placementType mismatch`);
  }

  // 7. SwarmEngine wiring checks: visual expiry, Thumper includeBurrowed=true, Siphon Leech fields
  const engineSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/engine/SwarmEngine.ts'), 'utf8');
  assert.equal(engineSrc.includes('kind === PROJ_SNIPER'), true);
  assert.equal(engineSrc.includes('kind === PROJ_HELIOS_BEAM'), true);
  assert.equal(engineSrc.includes('kind === PROJ_THUMPER_RING'), true);
  assert.equal(engineSrc.includes('kind === PROJ_EMP_RING'), true);
  assert.equal(engineSrc.includes('def.siphonInterval && def.siphonHealAmount'), true);
  assert.equal(engineSrc.includes('thumperR,\n          this.enemies,\n          this.queryBuf,\n          true'), true);

  // 8. Version & colour-coded changelog highlights for v0.15.0-alpha
  const top = changelogMod.CHANGELOG.find((e) => e.version === 'v0.15.0-alpha');
  assert.ok(top, 'Missing v0.15.0-alpha changelog entry');
  const segs = top.changes.flatMap((line) => changelogMod.parseChangelogHighlightSegments(line));
  const redWords = new Set(segs.filter((s) => s.tone === 'combat').map((s) => s.text));
  const blueWords = new Set(segs.filter((s) => s.tone === 'system').map((s) => s.text));
  for (const kw of ['Signal Jammer', 'Tunnel Burrower', 'Reactive Breacher', 'Marksman', 'Helios Beam']) {
    assert.equal(redWords.has(kw), true, `Missing red highlight for "${kw}"`);
  }
  for (const kw of ['Turrets', 'Armoury']) {
    assert.equal(blueWords.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.16.0-alpha Black Market: Waveform-Synced Crates, 5-Tier Pools, Bounded Relics, Salvage Burst & SF1 Compatibility', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const cratesMod = await import('../config/supplyCrates');
  const cuesMod = await import('../config/crateAudio');
  const combatMod = await import('./combat');
  const progMod = await import('./progression');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  // 1. All 7 crate MP3s exist cleanly in public/audio/ with zero hidden Unicode spaces
  const audioDir = path.join(root, 'public/audio');
  const dirEntries = fs.readdirSync(audioDir);
  for (const entry of dirEntries) {
    assert.equal(entry.includes('\u200b'), false, `Hidden zero-width space found in ${entry}`);
  }
  for (const fn of [
    'crate_arm.mp3',
    'crate_roulette.mp3',
    'crate_t1.mp3',
    'crate_t2.mp3',
    'crate_t3.mp3',
    'crate_t4.mp3',
    'crate_t5.mp3',
  ]) {
    assert.equal(fs.existsSync(path.join(audioDir, fn)), true, `Missing ${fn}`);
    assert.ok(fs.statSync(path.join(audioDir, fn)).size > 10_000, `${fn} unexpectedly small`);
  }

  // 2. Waveform cue timestamps locked inside expected ranges (constant roulette cutoff across all tiers; rarity scales post-lock reveal)
  assert.ok(cuesMod.CRATE_AUDIO_CUES.arm.peak2LockInMs > 1400 && cuesMod.CRATE_AUDIO_CUES.arm.peak2LockInMs < 1800);
  for (const tid of ['t1', 't2', 't3', 't4', 't5'] as const) {
    assert.equal(
      cuesMod.CRATE_AUDIO_CUES.roulette.cutoffMsByTier[tid],
      cuesMod.CRATE_ROULETTE_CONSTANT_CUTOFF_MS
    );
  }
  assert.ok(cuesMod.CRATE_AUDIO_CUES.reveals.t4.dropRevealMs >= 11200 && cuesMod.CRATE_AUDIO_CUES.reveals.t4.dropRevealMs <= 11800);
  assert.ok(cuesMod.CRATE_AUDIO_CUES.reveals.t5.dropRevealMs >= 17200 && cuesMod.CRATE_AUDIO_CUES.reveals.t5.dropRevealMs <= 17700);

  // 3. 5-tier 100% Biomass pricing, 10 Relics, 10 zero-bonus cosmetics
  assert.equal(cratesMod.SUPPLY_CRATE_TIERS.length, 5);
  assert.equal(cratesMod.BLACK_MARKET_RELICS.length, 10);
  assert.equal(cratesMod.BLACK_MARKET_COSMETICS.length, 10);
  for (const c of cratesMod.BLACK_MARKET_COSMETICS) {
    assert.equal(c.combatBonusPct, 0);
  }

  // 4. T5 Prototype guarantees unowned Blueprint + 1,500 Biomass jackpot & costs 0 Stars
  let save = progMod.bankBiomassInSave(progMod.createDefaultSave(), 20_000);
  const starsBefore = progMod.getAvailableStars(save);
  const t5 = progMod.openSupplyCrateInSave(save, 't5', () => 0.1);
  assert.ok(t5, 'T5 crate should open when affordable');
  assert.ok(t5!.result.unlockedTowerId, 'T5 must unlock an unowned Blueprint');
  assert.equal(t5!.result.bonusBiomass, 1500);
  assert.equal(progMod.getStarsSpentOnTowers(t5!.nextSave), 0, 'Blueprint unlock must spend 0 Stars');
  assert.equal(progMod.getAvailableStars(t5!.nextSave), starsBefore);
  save = t5!.nextSave;

  // 5. Faraday Cage halves Signal Jammer cut (50% -> 25%), Overwatch Core raises cap on 1 chosen turret only
  assert.equal(combatMod.applySignalJammerToBuffBonus(40, true, 0.25), 30);
  assert.equal(combatMod.applySignalJammerToBuffBonus(0, true, 0.25), 0);
  const relicSave: typeof save = {
    ...save,
    blackMarket: {
      ...cratesMod.sanitizeBlackMarketState(save.blackMarket),
      ownedRelics: ['faraday_cage', 'era_breaker', 'overwatch_core'],
      equippedRelics: ['faraday_cage', 'era_breaker', 'overwatch_core'],
      overwatchTargetTowerId: 'vulcan',
    },
  };
  const rMods = progMod.computePlayerModifiers(relicSave);
  assert.equal(rMods.relicJammerPenalty, 0.25);
  assert.equal(rMods.relicEraCapBonus, 25);
  assert.equal(rMods.relicOverwatchTowerId, 'vulcan');
  assert.equal(rMods.relicOverwatchCapBonus, 0.15);

  // 6. SF1 export / import round-trip preserves Black Market state cleanly
  const code = progMod.exportSaveCode(relicSave);
  const imported = progMod.importSaveCode(code);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.deepEqual(imported.save.blackMarket?.equippedRelics, ['faraday_cage', 'era_breaker', 'overwatch_core']);
    assert.equal(imported.save.blackMarket?.overwatchTargetTowerId, 'vulcan');
    assert.equal(imported.save.blackMarket?.totalOpened, 1);
  }

  // 7. UI uses --sf-* tokens only (zero hardcoded hexes) & 48px+ touch targets
  for (const rel of ['src/components/BlackMarketPanel.tsx', 'src/components/SupplyCrateRevealModal.tsx']) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.equal(/#[0-9a-fA-F]{3,8}/.test(src), false, `${rel} must not hardcode hex colors`);
    assert.equal(src.includes('min-h-[48px]'), true, `${rel} must keep 48px+ touch targets`);
  }

  // 8. Version, Series Badge, Roadmap & colour-coded changelog highlights
  assert.equal(changelogMod.CURRENT_SERIES_NAME, 'Black Market');
  assert.equal(changelogMod.ROADMAP.find((m) => m.id === 'supply-crates-relics')?.status, 'done');
  const top = changelogMod.CHANGELOG.find((e) => e.version === 'v0.16.0-alpha')!;
  assert.ok(top, 'Missing v0.16.0-alpha changelog entry');
  const segs = top.changes.flatMap((line) => changelogMod.parseChangelogHighlightSegments(line));
  const blueWords = new Set(segs.filter((s) => s.tone === 'system').map((s) => s.text));
  for (const kw of ['Supply Crates', 'Audio', 'Armoury', 'UI', 'Biomass']) {
    assert.equal(blueWords.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.16.1-alpha Black Market: Earned Crate Drops, Stash, Relic Vault, 3-Slot Loadout & Salvage Burst', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const cratesMod = await import('../config/supplyCrates');
  const levelsMod = await import('../config/levels');
  const tutorialMod = await import('../config/tutorial');
  const progMod = await import('./progression');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  // 1. Sector-to-tier scaling across Sectors 1–10
  assert.equal(cratesMod.getSectorCrateTier(0), 't1');
  assert.equal(cratesMod.getSectorCrateTier(1), 't1');
  assert.equal(cratesMod.getSectorCrateTier(2), 't2');
  assert.equal(cratesMod.getSectorCrateTier(3), 't2');
  assert.equal(cratesMod.getSectorCrateTier(4), 't3');
  assert.equal(cratesMod.getSectorCrateTier(6), 't3');
  assert.equal(cratesMod.getSectorCrateTier(7), 't4');
  assert.equal(cratesMod.getSectorCrateTier(9), 't4');

  // 2. Defeat, Tutorial & Generated runs award ZERO crates (2-run Heavy_Metal wall intact)
  const fresh = progMod.createDefaultSave();
  const s1 = levelsMod.LEVEL_DEFS[0];
  const defeatRes = progMod.recordRunCompletion(fresh, {
    level: s1,
    mode: 'normal',
    victory: false,
    baseHp: 0,
    maxBaseHp: s1.baseHp,
    elapsedSeconds: 90,
    waveReached: 8,
    kills: 40,
    biomassEarned: 80,
    peakSwarm: 15,
    bossKills: 0,
  });
  assert.equal(defeatRes.earnedCrates.length, 0);
  assert.equal(cratesMod.getTotalStashedCrates(defeatRes.nextSave.blackMarket?.crateStash), 0);

  const tutRes = progMod.recordRunCompletion(fresh, {
    level: tutorialMod.BOOTCAMP_LEVEL_DEF,
    mode: 'normal',
    victory: true,
    baseHp: 20,
    maxBaseHp: 20,
    elapsedSeconds: 60,
    waveReached: 5,
    kills: 30,
    biomassEarned: 50,
    peakSwarm: 10,
  });
  assert.equal(tutRes.earnedCrates.length, 0);

  // 3. First-time Sector clear + First-time Heavy Metal Boss kill drop tier-scaled crates
  const s10 = levelsMod.LEVEL_DEFS[9];
  const firstWinS10 = progMod.recordRunCompletion(fresh, {
    level: s10,
    mode: 'normal',
    victory: true,
    baseHp: s10.baseHp,
    maxBaseHp: s10.baseHp,
    elapsedSeconds: 200,
    waveReached: s10.waves.length,
    kills: 150,
    biomassEarned: 600,
    peakSwarm: 40,
    bossKills: 1,
    rng: () => 0.0,
  });
  assert.equal(firstWinS10.earnedCrates.length, 2);
  assert.equal(firstWinS10.earnedCrates[0].tierId, 't4');
  assert.equal(firstWinS10.earnedCrates[1].tierId, 't4');
  assert.equal(firstWinS10.nextSave.blackMarket?.crateStash.t4, 2);

  // 4. Repeat clear anti-exploit gate: NEVER drops t3/t4/t5 even with rng() === 0
  const repeatWinS10 = progMod.recordRunCompletion(firstWinS10.nextSave, {
    level: s10,
    mode: 'normal',
    victory: true,
    baseHp: s10.baseHp,
    maxBaseHp: s10.baseHp,
    elapsedSeconds: 200,
    waveReached: s10.waves.length,
    kills: 150,
    biomassEarned: 600,
    peakSwarm: 40,
    bossKills: 1,
    rng: () => 0.0,
  });
  assert.equal(repeatWinS10.earnedCrates.length, 1);
  assert.equal(repeatWinS10.earnedCrates[0].tierId, 't2', 'Repeat clears must never drop T3+');
  assert.equal(repeatWinS10.nextSave.blackMarket?.crateStash.t4, 2);
  assert.equal(repeatWinS10.nextSave.blackMarket?.crateStash.t2, 1);

  // 5. Opening a stashed crate consumes stash count and spends 0 Biomass
  const bioBeforeStash = progMod.getAvailableBiomass(repeatWinS10.nextSave);
  const stashOpen = progMod.openStashedCrateInSave(repeatWinS10.nextSave, 't2', () => 0.99);
  assert.ok(stashOpen, 'Stashed T2 crate should open even with low Biomass');
  assert.equal(stashOpen!.nextSave.blackMarket?.crateStash.t2, 0);
  assert.ok(
    progMod.getAvailableBiomass(stashOpen!.nextSave) >= bioBeforeStash,
    'Opening stashed crate must cost 0 Biomass'
  );

  // 6. Duplicate Relic rolls store spare copy in Vault; Salvage protects last copy
  const withRelicSave: typeof fresh = {
    ...fresh,
    biomassBank: 500,
    blackMarket: cratesMod.sanitizeBlackMarketState({
      ownedRelics: ['field_calipers'], // legacy v0.16.0-alpha shape
      equippedRelics: [],
    }),
  };
  assert.equal(withRelicSave.blackMarket?.relicsOwned.field_calipers, 1);
  // Unequipped relic must have ZERO combat effect
  assert.equal(progMod.computePlayerModifiers(withRelicSave).rangeMult, 1);
  // Equipped relic applies bounded effect
  const equippedSave = progMod.toggleEquipRelicInSave(withRelicSave, 'field_calipers');
  assert.ok(Math.abs(progMod.computePlayerModifiers(equippedSave).rangeMult - 1.05) < 0.001);
  // Cannot salvage last remaining copy
  assert.equal(progMod.salvageDuplicateRelicInSave(equippedSave, 'field_calipers'), null);

  // Roll a duplicate T1 relic (0.8 lands in relic band, 0.0 picks field_calipers)
  const rngSeq = [0.8, 0.0];
  let rngIdx = 0;
  const dupRoll = progMod.openSupplyCrateInSave(equippedSave, 't1', () => rngSeq[rngIdx++] ?? 0);
  assert.ok(dupRoll);
  assert.equal(dupRoll!.result.isDuplicate, true);
  assert.equal(dupRoll!.result.salvageBiomass, 0);
  assert.equal(dupRoll!.nextSave.blackMarket?.relicsOwned.field_calipers, 2);

  // Manual salvage converts 1 spare copy to Biomass and keeps 1 copy intact
  const bioPreSalvage = progMod.getAvailableBiomass(dupRoll!.nextSave);
  const salvaged = progMod.salvageDuplicateRelicInSave(dupRoll!.nextSave, 'field_calipers');
  assert.ok(salvaged);
  assert.equal(salvaged!.biomassAwarded, cratesMod.getRelicSalvageValue('field_calipers'));
  assert.equal(salvaged!.nextSave.blackMarket?.relicsOwned.field_calipers, 1);
  assert.equal(
    progMod.getAvailableBiomass(salvaged!.nextSave),
    bioPreSalvage + salvaged!.biomassAwarded
  );
  assert.equal(progMod.salvageDuplicateRelicInSave(salvaged!.nextSave, 'field_calipers'), null);

  // 7. SF1 round-trip preserves crateStash, relicsOwned, equippedRelics & claimed milestones
  const sfCode = progMod.exportSaveCode(repeatWinS10.nextSave);
  const sfImported = progMod.importSaveCode(sfCode);
  assert.equal(sfImported.ok, true);
  if (sfImported.ok) {
    assert.equal(sfImported.save.blackMarket?.crateStash.t4, 2);
    assert.equal(sfImported.save.blackMarket?.crateStash.t2, 1);
    assert.deepEqual(sfImported.save.blackMarket?.claimedSectorCrateIds, [s10.id]);
    assert.deepEqual(sfImported.save.blackMarket?.claimedBossCrateIds, [s10.id]);
  }

  // 8. UI token hygiene (zero hardcoded hexes), 48px+ targets & required vault/stash testids
  const bmSrc = fs.readFileSync(path.join(root, 'src/components/BlackMarketPanel.tsx'), 'utf8');
  const orbSrc = fs.readFileSync(path.join(root, 'src/components/BiomassOrbBurst.tsx'), 'utf8');
  const revealSrc = fs.readFileSync(path.join(root, 'src/components/SupplyCrateRevealModal.tsx'), 'utf8');
  const endSrc = fs.readFileSync(path.join(root, 'src/components/EndModal.tsx'), 'utf8');
  for (const [label, src] of [
    ['BlackMarketPanel.tsx', bmSrc],
    ['BiomassOrbBurst.tsx', orbSrc],
    ['SupplyCrateRevealModal.tsx', revealSrc],
  ] as const) {
    assert.equal(/#[0-9a-fA-F]{3,8}/.test(src), false, `${label} must not hardcode hex colors`);
  }
  for (const marker of [
    'data-testid="crate-stash-strip"',
    'data-testid="relic-active-loadout-bar"',
    'data-testid="relic-buff-cap-indicator"',
    'data-testid="relic-vault-owned-list"',
    'min-h-[48px]',
  ]) {
    assert.equal(bmSrc.includes(marker), true, `BlackMarketPanel missing ${marker}`);
  }
  const earnedStart = endSrc.indexOf('data-testid="victory-earned-crates"');
  assert.ok(earnedStart > 0, 'EndModal missing victory-earned-crates block');
  const earnedSlice = endSrc.slice(earnedStart, endSrc.indexOf('/* Primary Actions */', earnedStart));
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(earnedSlice), false, 'EndModal earned crates must not hardcode hex colors');
  assert.equal(earnedSlice.includes('min-h-[48px]'), true);

  // 9. Version, Series Badge & colour-coded changelog highlights
  assert.equal(changelogMod.CURRENT_SERIES_NAME, 'Black Market');
  const v161 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.16.1-alpha')!;
  assert.ok(v161, 'Missing v0.16.1-alpha changelog entry');
  const segs = v161.changes.flatMap((line) => changelogMod.parseChangelogHighlightSegments(line));
  const blueWords = new Set(segs.filter((s) => s.tone === 'system').map((s) => s.text));
  for (const kw of ['Supply Crates', 'Relics', 'Armoury', 'Save Data', 'Biomass']) {
    assert.equal(blueWords.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.16.2-alpha Black Market: Single Crate Store, 3D Industrial Crate, Audio-Synced Drops & RMS Verification', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const cratesMod = await import('../config/supplyCrates');
  const cuesMod = await import('../config/crateAudio');
  const progMod = await import('./progression');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  // 1. Single purchasable Supply Crate (750 Biomass, T1–T5 odds sum to 100%)
  assert.equal(cratesMod.SINGLE_SUPPLY_CRATE_COST, 750);
  const totalPct = cratesMod.SINGLE_CRATE_TIER_ODDS.reduce((s, r) => s + r.pct, 0);
  assert.equal(totalPct, 100);
  assert.equal(cratesMod.rollSingleCrateTier(() => 0.0), 't1');
  assert.equal(cratesMod.rollSingleCrateTier(() => 0.55), 't2');
  assert.equal(cratesMod.rollSingleCrateTier(() => 0.80), 't3');
  assert.equal(cratesMod.rollSingleCrateTier(() => 0.94), 't4');
  assert.equal(cratesMod.rollSingleCrateTier(() => 0.99), 't5');

  const funded = progMod.bankBiomassInSave(progMod.createDefaultSave(), 2000);
  const stdOpen = progMod.openStandardSupplyCrateInSave(funded, () => 0.55);
  assert.ok(stdOpen);
  assert.equal(stdOpen!.result.tierId, 't2');
  assert.equal(
    progMod.getAvailableBiomass(stdOpen!.nextSave),
    2000 - 750 + stdOpen!.result.totalBiomassAwarded
  );
  // Cannot buy if below 750 Biomass
  assert.equal(progMod.openStandardSupplyCrateInSave(progMod.createDefaultSave(), () => 0.5), null);

  // 2. Verified windowed RMS / onset drop timestamps locked for T4 & T5
  assert.equal(cuesMod.CRATE_AUDIO_CUES.reveals.t4.dropRevealMs, 11520);
  assert.deepEqual(cuesMod.CRATE_AUDIO_CUES.reveals.t4.topRmsSpikesMs, [11560, 11840, 12100]);
  assert.equal(cuesMod.CRATE_AUDIO_CUES.reveals.t5.fakeoutPeakMs, 15600);
  assert.equal(cuesMod.CRATE_AUDIO_CUES.reveals.t5.dropRevealMs, 17450);
  assert.deepEqual(cuesMod.CRATE_AUDIO_CUES.reveals.t5.topRmsSpikesMs, [17510, 15600, 17830]);
  assert.ok(
    cuesMod.CRATE_AUDIO_CUES.rarityFadeInMs >= 120 &&
      cuesMod.CRATE_AUDIO_CUES.rarityFadeInMs <= 200
  );

  // 3. Exact audio frame trigger & progressive break-apart stages + reduced motion
  assert.equal(cuesMod.shouldTriggerCrateDrop('t4', 11519), false);
  assert.equal(cuesMod.shouldTriggerCrateDrop('t4', 11520), true);
  assert.equal(cuesMod.shouldTriggerCrateDrop('t5', 17449), false);
  assert.equal(cuesMod.shouldTriggerCrateDrop('t5', 17450), true);

  const stageEarly = cuesMod.computeCrateBreakApartStage('t5', 1000, false);
  const stageMid = cuesMod.computeCrateBreakApartStage('t5', 8000, false);
  const stageLate = cuesMod.computeCrateBreakApartStage('t5', 15000, false);
  const stageDrop = cuesMod.computeCrateBreakApartStage('t5', 17450, false);
  const stageReduced = cuesMod.computeCrateBreakApartStage('t5', 15000, true);
  assert.equal(stageEarly.latchesDetached, false);
  assert.equal(stageMid.latchesDetached, true);
  assert.ok(stageMid.detachedPanels >= 1);
  assert.ok(stageLate.detachedPanels >= 3);
  assert.equal(stageDrop.isDropFrame, true);
  assert.equal(stageDrop.detachedPanels, 6);
  assert.ok(stageLate.shakeAmpPx > stageMid.shakeAmpPx);
  assert.ok(stageReduced.shakeAmpPx <= 1.5, 'Reduced motion must damp shake amplitude');

  // 4. Single-crate store UI, no individual T1-T5 buy buttons, 3D CSS, audio currentTime sync & zero hexes
  const bmSrc = fs.readFileSync(path.join(root, 'src/components/BlackMarketPanel.tsx'), 'utf8');
  const crateSrc = fs.readFileSync(path.join(root, 'src/components/IndustrialCrate3D.tsx'), 'utf8');
  const revealSrc = fs.readFileSync(path.join(root, 'src/components/SupplyCrateRevealModal.tsx'), 'utf8');
  const audioSrc = fs.readFileSync(path.join(root, 'src/engine/audio.ts'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');

  assert.equal(bmSrc.includes('data-testid="buy-supply-crate-btn"'), true);
  assert.equal(bmSrc.includes('data-testid="single-supply-crate-card"'), true);
  for (const tid of ['t1', 't2', 't3', 't4', 't5']) {
    assert.equal(
      bmSrc.includes(`open-crate-btn-${tid}`),
      false,
      `Individual buy button open-crate-btn-${tid} must be removed`
    );
  }
  assert.equal(audioSrc.includes('fadeInMs'), true);
  assert.equal(audioSrc.includes('getCurrentTimeMs'), true);
  assert.equal(revealSrc.includes('getCurrentTimeMs'), true);
  assert.equal(revealSrc.includes('IndustrialCrate3D'), true);
  assert.equal(revealSrc.includes('data-testid="crate-skip-btn"'), true);
  assert.equal(crateSrc.includes('translate3d'), true);
  assert.equal(crateSrc.includes('rotate3d'), true);
  assert.equal(cssSrc.includes('transform-style: preserve-3d'), true);
  assert.equal(cssSrc.includes('perspective: var(--crate-perspective, 840px)'), true);
  assert.equal(cssSrc.includes('.sf-crate3d-shockwave'), true);
  const rmSlice = cssSrc.slice(cssSrc.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
  assert.equal(rmSlice.includes('.sf-crate3d-idle'), true);

  for (const [label, src] of [
    ['BlackMarketPanel.tsx', bmSrc],
    ['IndustrialCrate3D.tsx', crateSrc],
    ['SupplyCrateRevealModal.tsx', revealSrc],
  ] as const) {
    assert.equal(/#[0-9a-fA-F]{3,8}/.test(src), false, `${label} must not hardcode hex colors`);
    assert.equal(
      label === 'IndustrialCrate3D.tsx' || src.includes('min-h-[48px]'),
      true,
      `${label} must keep 48px+ touch targets`
    );
  }

  // 5. Version, Series Badge & blue changelog highlights
  assert.equal(changelogMod.CURRENT_SERIES_NAME, 'Black Market');
  const v162 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.16.2-alpha')!;
  assert.ok(v162, 'Missing v0.16.2-alpha changelog entry');
  const segs = v162.changes.flatMap((line) => changelogMod.parseChangelogHighlightSegments(line));
  const blueWords = new Set(segs.filter((s) => s.tone === 'system').map((s) => s.text));
  for (const kw of ['Supply Crates', 'Audio', 'UI']) {
    assert.equal(blueWords.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.16.3-alpha Black Market: 20-Roll Pity 85/15 Split, XP Drops, 10 Biomass Sprites, Volumetric Light Leak & Duplicate Dismantle', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const cratesMod = await import('../config/supplyCrates');
  const cuesMod = await import('../config/crateAudio');
  const progMod = await import('./progression');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  // 1. 20-Roll Pity Guarantee: 85% T4 / 15% T5 + reset on natural or pity T4/T5 + SF1 round-trip
  assert.equal(cratesMod.CRATE_PITY_THRESHOLD, 20);
  assert.equal(cratesMod.CRATE_PITY_T4_PROBABILITY, 0.85);
  assert.deepEqual(cratesMod.rollSingleCrateTierWithPity(18, () => 0.1), {
    tierId: 't1',
    triggeredPity: false,
  });
  assert.deepEqual(cratesMod.rollSingleCrateTierWithPity(19, () => 0.84), {
    tierId: 't4',
    triggeredPity: true,
  });
  assert.deepEqual(cratesMod.rollSingleCrateTierWithPity(19, () => 0.85), {
    tierId: 't5',
    triggeredPity: true,
  });

  // Simulate 19 non-high-tier rolls -> 20th triggers pity and resets counter to 0
  let pitySave = progMod.bankBiomassInSave(progMod.createDefaultSave(), 30_000);
  for (let i = 0; i < 19; i++) {
    const out = progMod.openStandardSupplyCrateInSave(pitySave, () => 0.1);
    assert.ok(out);
    assert.equal(out!.result.pityTriggered, false);
    assert.equal(out!.nextSave.blackMarket?.crateRollsSinceHighTier, i + 1);
    pitySave = out!.nextSave;
  }
  const sfPity = progMod.importSaveCode(progMod.exportSaveCode(pitySave));
  assert.equal(sfPity.ok, true);
  if (sfPity.ok) {
    assert.equal(sfPity.save.blackMarket?.crateRollsSinceHighTier, 19);
  }
  // 20th roll guarantees T4/T5 and resets counter to 0
  const roll20 = progMod.openStandardSupplyCrateInSave(pitySave, () => 0.84);
  assert.ok(roll20);
  assert.equal(roll20!.result.pityTriggered, true);
  assert.equal(roll20!.result.tierId, 't4');
  assert.equal(roll20!.nextSave.blackMarket?.crateRollsSinceHighTier, 0);

  // Natural T4/T5 pull mid-streak resets counter immediately to 0
  const midSave = {
    ...roll20!.nextSave,
    blackMarket: cratesMod.sanitizeBlackMarketState({
      ...roll20!.nextSave.blackMarket,
      crateRollsSinceHighTier: 7,
    }),
  };
  const naturalT5 = progMod.openStandardSupplyCrateInSave(midSave, () => 0.99);
  assert.ok(naturalT5);
  assert.equal(naturalT5!.result.tierId, 't5');
  assert.equal(naturalT5!.result.pityTriggered, false);
  assert.equal(naturalT5!.nextSave.blackMarket?.crateRollsSinceHighTier, 0);

  // 2. Account XP Drop awards XP directly to Account Level profile
  const xpBase = progMod.bankBiomassInSave(progMod.createDefaultSave(), 5000);
  const xpRoll = progMod.openSupplyCrateInSave(xpBase, 't1', () => 0.45);
  assert.ok(xpRoll);
  assert.equal(xpRoll!.result.rewardKind, 'xp');
  assert.ok((xpRoll!.result.xpAwarded ?? 0) >= 120);
  assert.equal(xpRoll!.nextSave.account?.xp, xpRoll!.result.xpAwarded);

  // 3. 10 distinct Biomass sprite tiers monotonically mapped across payout brackets
  const sampleAmounts = [150, 260, 400, 650, 950, 1300, 1800, 2500, 3500, 5000];
  const mappedTiers = sampleAmounts.map((amt) => cratesMod.getBiomassSpriteTier(amt));
  assert.deepEqual(mappedTiers, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

  // 4. Audio sync exact timestamps preserved while opening build-up extended
  assert.equal(cuesMod.CRATE_AUDIO_CUES.arm.peak2LockInMs, 1570);
  assert.ok(cuesMod.CRATE_AUDIO_CUES.arm.armPostLockMs >= 350);
  assert.ok(cuesMod.CRATE_AUDIO_CUES.lockInHoldMs >= 650);
  assert.equal(cuesMod.CRATE_AUDIO_CUES.reveals.t4.dropRevealMs, 11520);
  assert.equal(cuesMod.CRATE_AUDIO_CUES.reveals.t5.dropRevealMs, 17450);
  assert.ok(cuesMod.computeCrateBreakApartStage('t4', 5000, false).seamGapPx > 0);

  // 5. UI hygiene: volumetric light leak, rubble reveal, 10 sprites, dismantle sequence, zero hexes, reduced motion
  const bmSrc = fs.readFileSync(path.join(root, 'src/components/BlackMarketPanel.tsx'), 'utf8');
  const crateSrc = fs.readFileSync(path.join(root, 'src/components/IndustrialCrate3D.tsx'), 'utf8');
  const spriteSrc = fs.readFileSync(path.join(root, 'src/components/CrateRewardSprite.tsx'), 'utf8');
  const revealSrc = fs.readFileSync(path.join(root, 'src/components/SupplyCrateRevealModal.tsx'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');

  for (const [label, src] of [
    ['BlackMarketPanel.tsx', bmSrc],
    ['IndustrialCrate3D.tsx', crateSrc],
    ['CrateRewardSprite.tsx', spriteSrc],
    ['SupplyCrateRevealModal.tsx', revealSrc],
  ] as const) {
    assert.equal(/#[0-9a-fA-F]{3,8}/.test(src), false, `${label} must not hardcode hex colors`);
  }
  assert.equal(bmSrc.includes('data-testid="crate-pity-indicator"'), true);
  assert.equal(crateSrc.includes('sf-crate3d-spotlight-cone'), true);
  assert.equal(crateSrc.includes('sf-crate3d-floor-plane'), true);
  assert.equal(crateSrc.includes('sf-crate3d-floor-spotlight'), true);
  assert.equal(crateSrc.includes('<svg'), false, 'Flat SVG crack lines must be replaced by volumetric core glow');
  assert.equal(spriteSrc.includes('TowerSpriteCanvas'), true);
  assert.equal(spriteSrc.includes('XpDropSprite'), true);
  for (let t = 1; t <= 10; t++) {
    assert.equal(spriteSrc.includes(`tier === ${t}`), true, `Missing Biomass sprite tier ${t}`);
  }
  assert.equal(revealSrc.includes('data-testid="crate-revealed-stage"'), true);
  assert.equal(revealSrc.includes('sf-dismantle-laser'), true);
  assert.equal(revealSrc.includes('sf-dismantle-shard'), true);
  assert.equal(revealSrc.includes('min-h-[48px]'), true);
  const rmSlice = cssSrc.slice(cssSrc.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
  for (const cls of ['.sf-crate3d-ember', '.sf-reward-hover-3d', '.sf-dismantle-laser', '.sf-dismantle-glitch']) {
    assert.equal(rmSlice.includes(cls), true, `Reduced motion missing ${cls}`);
  }

  // 6. Series Badge & blue changelog highlights
  assert.equal(changelogMod.CURRENT_SERIES_NAME, 'Black Market');
  const v163 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.16.3-alpha')!;
  assert.ok(v163, 'Missing v0.16.3-alpha changelog entry');
  const segs = v163.changes.flatMap((line) => changelogMod.parseChangelogHighlightSegments(line));
  const blueWords = new Set(segs.filter((s) => s.tone === 'system').map((s) => s.text));
  for (const kw of ['Supply Crates', 'XP', 'UI', 'Biomass']) {
    assert.equal(blueWords.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.16.4-alpha Black Market: Isometric 3D Geometry, Normal-Drifting Steel Plates, Opaque Floor Rubble & Elliptical Spotlight', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const changelogMod = await import('../config/changelog');
  const cuesMod = await import('../config/crateAudio');
  const cratesMod = await import('../config/supplyCrates');
  const root = path.resolve(process.cwd());

  const bmSrc = fs.readFileSync(path.join(root, 'src/components/BlackMarketPanel.tsx'), 'utf8');
  const crateSrc = fs.readFileSync(path.join(root, 'src/components/IndustrialCrate3D.tsx'), 'utf8');
  const spriteSrc = fs.readFileSync(path.join(root, 'src/components/CrateRewardSprite.tsx'), 'utf8');
  const revealSrc = fs.readFileSync(path.join(root, 'src/components/SupplyCrateRevealModal.tsx'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
  const crateCssSlice = cssSrc.slice(cssSrc.indexOf('.sf-crate3d-scene'));
  const cubeRuleBlock = crateCssSlice.slice(
    crateCssSlice.indexOf('.sf-crate3d-cube {'),
    crateCssSlice.indexOf('}', crateCssSlice.indexOf('.sf-crate3d-cube {')) + 1
  );

  // 1. Flat spinning conic-gradient pinwheel removed & .sf-crate3d-cube preserve-3d kept unflattened
  assert.equal(crateSrc.includes('sf-crate3d-rays'), false, 'Spinning pinwheel rays element must be removed');
  assert.equal(crateSrc.includes('sf-crate3d-core-orb'), false, 'Flat core orb must be removed');
  assert.equal(crateCssSlice.includes('conic-gradient'), false, 'Spinning conic-gradient sunburst must be removed');
  assert.equal(crateCssSlice.includes('sfCrateRaysSpin'), false, 'Pinwheel spin keyframes must be removed');
  assert.equal(cubeRuleBlock.includes('transform-style: preserve-3d'), true);
  assert.equal(cubeRuleBlock.includes('mix-blend-mode'), false, '.sf-crate3d-cube parent must not flatten preserve-3d');
  assert.equal(cubeRuleBlock.includes('filter:'), false, '.sf-crate3d-cube parent must not flatten preserve-3d');
  assert.equal(cubeRuleBlock.includes('overflow:'), false, '.sf-crate3d-cube parent must not flatten preserve-3d');
  assert.equal(crateSrc.includes('backdrop-blur'), false, 'backdrop-blur flattens preserve-3d');
  assert.equal(revealSrc.includes('backdrop-blur'), false, 'Full-screen backdrop-blur removed for 60fps mobile');

  // 2. Proper isometric 3/4 3D angle (-22deg X, +32deg Y) maintained across idle, Arm, Roulette, Lock-In & Build-Up
  assert.equal(crateCssSlice.includes('rotateX(-22deg) rotateY(32deg)'), true);
  assert.equal(crateSrc.includes('rotateX(${(-22 +'), true);
  assert.equal(crateSrc.includes('rotateY(${(32 +'), true);

  // 3. Solid opaque outer steel faces drifting outward along 3D normals
  assert.equal(crateSrc.includes('translateZ(calc(${halfVar} + ${normalGap.toFixed(1)}px))'), true);
  assert.equal(crateSrc.includes('opacity: 0.78'), false, 'Translucent overlapping rubble squares must be removed');

  // 4. Opaque brushed-steel rubble slabs on rotateX(72deg) perspective floor plane + elliptical spotlight + thumb shadow
  assert.equal(crateSrc.includes('data-testid="crate-rubble-floor"'), true);
  assert.equal(crateCssSlice.includes('.sf-crate3d-rubble-plate'), true);
  assert.equal(crateCssSlice.includes('.sf-crate3d-floor-plane'), true);
  assert.equal(crateCssSlice.includes('rotateX(72deg)'), true);
  assert.equal(crateCssSlice.includes('.sf-crate3d-floor-spotlight'), true);
  assert.equal(crateCssSlice.includes('.sf-crate3d-thumb-shadow'), true);

  // 5. Harsh circular background halos removed from reward sprites & zero hardcoded hexes
  assert.equal(spriteSrc.includes('r="40"'), false, 'Harsh circular halo behind XP badge must be removed');
  assert.equal(spriteSrc.includes('rounded-full'), false, 'Circular glass bubble around blueprint/plaques must be removed');
  for (const [label, src] of [
    ['BlackMarketPanel.tsx', bmSrc],
    ['IndustrialCrate3D.tsx', crateSrc],
    ['CrateRewardSprite.tsx', spriteSrc],
    ['SupplyCrateRevealModal.tsx', revealSrc],
  ] as const) {
    assert.equal(/#[0-9a-fA-F]{3,8}/.test(src), false, `${label} must not hardcode hex colors`);
  }

  // 6. All working Black Market logic & audio cues untouched + v0.16.4-alpha changelog verified
  assert.equal(cratesMod.SINGLE_SUPPLY_CRATE_COST, 750);
  assert.equal(cratesMod.CRATE_PITY_THRESHOLD, 20);
  assert.equal(cuesMod.CRATE_AUDIO_CUES.arm.peak2LockInMs, 1570);
  assert.equal(cuesMod.CRATE_AUDIO_CUES.reveals.t4.dropRevealMs, 11520);
  assert.equal(cuesMod.CRATE_AUDIO_CUES.reveals.t5.dropRevealMs, 17450);

  const v164 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.16.4-alpha')!;
  assert.ok(v164, 'Missing v0.16.4-alpha changelog entry');
  const segs = v164.changes.flatMap((line) => changelogMod.parseChangelogHighlightSegments(line));
  assert.equal(
    segs.some((s) => s.tone === 'combat'),
    false,
    'v0.16.4-alpha visual-only changelog entry must not highlight stray combat keywords in red'
  );
  const blueWords = new Set(segs.filter((s) => s.tone === 'system').map((s) => s.text));
  for (const kw of ['Supply Crates', 'UI']) {
    assert.equal(blueWords.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.16.5-alpha Historical Inner Cube Removal & Changelog Hygiene', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  const crateSrc = fs.readFileSync(path.join(root, 'src/components/IndustrialCrate3D.tsx'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
  const crateCssSlice = cssSrc.slice(cssSrc.indexOf('.sf-crate3d-scene'));

  assert.equal(crateSrc.includes('sf-crate3d-core-face'), false, '6-sided solid inner core cube must remain removed');
  assert.equal(crateCssSlice.includes('.sf-crate3d-core-face'), false, 'Solid inner cube CSS rule must remain removed');
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(crateSrc), false, 'IndustrialCrate3D.tsx must not hardcode hex colors');

  const v165 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.16.5-alpha')!;
  assert.ok(v165, 'Missing v0.16.5-alpha changelog entry');
  const segs = v165.changes.flatMap((line) => changelogMod.parseChangelogHighlightSegments(line));
  assert.equal(segs.some((s) => s.tone === 'combat'), false);
  const blueWords = new Set(segs.filter((s) => s.tone === 'system').map((s) => s.text));
  for (const kw of ['Supply Crates', 'UI']) {
    assert.equal(blueWords.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.16.6-alpha Black Market: Mobile/Desktop preserve-3d Isolation, Sibling FX Layers & Responsive 3D Rig', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  const bmSrc = fs.readFileSync(path.join(root, 'src/components/BlackMarketPanel.tsx'), 'utf8');
  const crateSrc = fs.readFileSync(path.join(root, 'src/components/IndustrialCrate3D.tsx'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
  const crateCssSlice = cssSrc.slice(cssSrc.indexOf('.sf-crate3d-scene'));

  // 1. Responsive 3D rig CSS custom properties for Mobile (390x844 portrait & landscape) + PC (1280px+)
  assert.equal(crateCssSlice.includes('--crate-size: clamp(132px, 34vw, 196px)'), true);
  assert.equal(crateCssSlice.includes('--crate-half: calc(var(--crate-size) / 2)'), true);
  assert.equal(crateCssSlice.includes('--crate-perspective: clamp(680px, 140vw, 1100px)'), true);

  // 2. Pure unclipped 3D viewport & cube: zero blur/blend/clip layers inside .sf-crate3d-viewport
  const viewportStart = crateSrc.indexOf('data-testid="crate-3d-viewport"');
  const frontFxStart = crateSrc.indexOf('className="sf-crate3d-front-fx"');
  assert.ok(viewportStart > 0 && frontFxStart > viewportStart);
  const pure3dSubtree = crateSrc.slice(viewportStart, frontFxStart);
  assert.equal(pure3dSubtree.includes('sf-crate3d-spotlight'), false);
  assert.equal(pure3dSubtree.includes('filter'), false);
  assert.equal(pure3dSubtree.includes('mix-blend-mode'), false);
  assert.equal(pure3dSubtree.includes('clip-path'), false);
  assert.equal(pure3dSubtree.includes('-translate-y-'), false);

  // 3. No overflow-hidden on single-supply-crate-card & pure will-change: transform + WebKit prefixes on faceplates
  const singleCardLine = bmSrc.slice(
    bmSrc.indexOf('data-testid="single-supply-crate-card"'),
    bmSrc.indexOf('>', bmSrc.indexOf('data-testid="single-supply-crate-card"')) + 1
  );
  assert.equal(singleCardLine.includes('overflow-hidden'), false);

  const faceBlock = crateCssSlice.slice(
    crateCssSlice.indexOf('.sf-crate3d-face {'),
    crateCssSlice.indexOf('}', crateCssSlice.indexOf('.sf-crate3d-face {')) + 1
  );
  assert.equal(faceBlock.includes('will-change: transform;'), true);
  assert.equal(faceBlock.includes('will-change: transform, opacity'), false);
  assert.equal(faceBlock.includes('-webkit-backface-visibility: hidden'), true);
  assert.equal(faceBlock.includes('backface-visibility: hidden'), true);
  assert.equal(crateCssSlice.includes('-webkit-transform-style: preserve-3d'), true);
  assert.equal(crateCssSlice.includes('-webkit-perspective: var(--crate-perspective, 840px)'), true);
  assert.equal(crateSrc.includes('WebkitTransform:'), true);

  // 4. v0.16.6-alpha changelog highlights preserved
  const v166 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.16.6-alpha')!;
  assert.ok(v166, 'Missing v0.16.6-alpha changelog entry');
  const segs = v166.changes.flatMap((line) => changelogMod.parseChangelogHighlightSegments(line));
  assert.equal(segs.some((s) => s.tone === 'combat'), false);
  const blueWords = new Set(segs.filter((s) => s.tone === 'system').map((s) => s.text));
  for (const kw of ['Supply Crates', 'UI', 'Mobile']) {
    assert.equal(blueWords.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.16.7-alpha Black Market: Tier Spotlight Rig, Seam-Leak Removal, Smooth Breach, Curved Salvage Arc & Admin Crate Odds', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const cuesMod = await import('../config/crateAudio');
  const adminMod = await import('./adminMode');
  const progMod = await import('./progression');
  const cratesMod = await import('../config/supplyCrates');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  const bmSrc = fs.readFileSync(path.join(root, 'src/components/BlackMarketPanel.tsx'), 'utf8');
  const crateSrc = fs.readFileSync(path.join(root, 'src/components/IndustrialCrate3D.tsx'), 'utf8');
  const revealSrc = fs.readFileSync(path.join(root, 'src/components/SupplyCrateRevealModal.tsx'), 'utf8');
  const orbSrc = fs.readFileSync(path.join(root, 'src/components/BiomassOrbBurst.tsx'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
  const crateCssSlice = cssSrc.slice(cssSrc.indexOf('.sf-crate-reveal-backdrop'));

  // 1. Seam light-leak, internal white puff & blinding white starburst flash completely removed
  for (const removedCls of [
    'sf-crate3d-core-bloom',
    'sf-crate3d-seam-beam',
    'sf-crate3d-flash',
    'sf-crate3d-rays',
    'sf-crate3d-core-face',
  ]) {
    assert.equal(crateSrc.includes(removedCls), false, `${removedCls} must be removed from IndustrialCrate3D.tsx`);
    assert.equal(crateCssSlice.includes(removedCls), false, `${removedCls} must be removed from crate CSS`);
  }

  // 2. Dark 92–96% vignette backdrop, smooth badge flip, continuous 6-panel floor glide & curved salvage arc
  assert.equal(revealSrc.includes('sf-crate-reveal-backdrop'), true);
  assert.equal(crateCssSlice.includes('color-mix(in srgb, var(--sf-bg) 92%'), true);
  assert.equal(crateCssSlice.includes('color-mix(in srgb, var(--sf-bg) 95%'), true);
  assert.equal(crateSrc.includes('FACE_FLOOR_REST_TRANSFORM'), true);
  assert.equal(crateSrc.includes('opacity: 0,'), false, 'Steel panels must glide onto the floor at opacity: 1 without vanishing');
  assert.equal(crateSrc.includes('SF-CRATE'), true);
  assert.equal(crateSrc.includes('sf-crate3d-dust-puff'), true);
  assert.equal(orbSrc.includes('lateralEdge + arcSide *'), true, 'Duplicate salvage orbs must arc outward around center UI text');

  // 3. Exact Tier Spotlight Rig counts, angles, T5 side sweepers, ignition stagger & reduced-motion rules
  const sT1 = cuesMod.getTierSpotlightSpecs('t1');
  const sT2 = cuesMod.getTierSpotlightSpecs('t2');
  const sT3 = cuesMod.getTierSpotlightSpecs('t3');
  const sT4 = cuesMod.getTierSpotlightSpecs('t4');
  const sT5 = cuesMod.getTierSpotlightSpecs('t5');

  assert.deepEqual(sT1.map((b) => [b.kind, b.angleDeg]), [['fixed', 0]]);
  assert.deepEqual(sT2.map((b) => [b.kind, b.angleDeg]), [['fixed', 0]]);
  assert.deepEqual(sT3.map((b) => [b.kind, b.angleDeg]), [
    ['fixed', 0],
    ['fixed', -45],
    ['fixed', 45],
  ]);
  assert.deepEqual(sT4.map((b) => [b.kind, b.angleDeg]), [
    ['fixed', -60],
    ['fixed', -30],
    ['fixed', 0],
    ['fixed', 30],
    ['fixed', 60],
  ]);
  assert.equal(sT5.filter((b) => b.kind === 'fixed').length, 5);
  assert.deepEqual(
    sT5.filter((b) => b.kind === 'fixed').map((b) => b.angleDeg),
    [-60, -30, 0, 30, 60]
  );
  assert.deepEqual(
    sT5.filter((b) => b.kind !== 'fixed').map((b) => b.kind),
    ['sweeper-left', 'sweeper-right']
  );

  // Ignition stagger: center (0°) ignites first -> inner pair -> outer pair -> T5 sweepers
  const centerBeam = sT5.find((b) => b.staggerGroup === 0)!;
  const innerBeam = sT5.find((b) => b.staggerGroup === 1)!;
  const outerBeam = sT5.find((b) => b.staggerGroup === 2)!;
  const sweeperBeam = sT5.find((b) => b.staggerGroup === 3)!;
  assert.equal(cuesMod.isSpotlightBeamIgnited(centerBeam, 'locked', 0), true);
  assert.equal(cuesMod.isSpotlightBeamIgnited(innerBeam, 'locked', 0), false);
  assert.equal(cuesMod.isSpotlightBeamIgnited(innerBeam, 'building', 0.15), true);
  assert.equal(cuesMod.isSpotlightBeamIgnited(outerBeam, 'building', 0.15), false);
  assert.equal(cuesMod.isSpotlightBeamIgnited(outerBeam, 'building', 0.35), true);
  assert.equal(cuesMod.isSpotlightBeamIgnited(sweeperBeam, 'building', 0.35), false);
  assert.equal(cuesMod.isSpotlightBeamIgnited(sweeperBeam, 'building', 0.55), true);

  const rmSlice = cssSrc.slice(cssSrc.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
  assert.equal(rmSlice.includes('.sf-spotlight-sweeper-left'), true);
  assert.equal(rmSlice.includes('.sf-spotlight-sweeper-right'), true);

  // 4. Admin Mode Crate Odds & Force Tier Controls (override, normalization, reset & strict SaveData / SF1 isolation)
  let sandbox = adminMod.createEmptyAdminSandbox();
  assert.equal(adminMod.getAdminCrateOverrideStatus(sandbox.crateTestConfig).active, false);

  for (const forced of cratesMod.SUPPLY_CRATE_TIER_ORDER) {
    sandbox = adminMod.setAdminForcedCrateTier(sandbox, forced);
    const status = adminMod.getAdminCrateOverrideStatus(sandbox.crateTestConfig);
    assert.equal(status.active, true);
    assert.equal(status.mode, 'forced');
    assert.equal(status.badgeLabel, `Forced: ${forced.toUpperCase()}`);
    assert.equal(adminMod.rollAdminCrateTier(sandbox.crateTestConfig, () => 0.01), forced);
    assert.equal(adminMod.rollAdminCrateTier(sandbox.crateTestConfig, () => 0.99), forced);
  }

  // Clear force tier and set custom weights (e.g. 0 / 0 / 0 / 1 / 3 -> 25% T4 / 75% T5 = 100%)
  sandbox = adminMod.setAdminForcedCrateTier(sandbox, null);
  for (const [tierId, w] of [
    ['t1', 0],
    ['t2', 0],
    ['t3', 0],
    ['t4', 1],
    ['t5', 3],
  ] as const) {
    sandbox = adminMod.setAdminCustomCrateWeight(sandbox, tierId, w);
  }
  const customStatus = adminMod.getAdminCrateOverrideStatus(sandbox.crateTestConfig);
  assert.equal(customStatus.active, true);
  assert.equal(customStatus.mode, 'custom');
  assert.equal(customStatus.badgeLabel, 'Custom Odds');
  assert.equal(customStatus.normalizedPct.t4, 25);
  assert.equal(customStatus.normalizedPct.t5, 75);
  const pctSum = Object.values(customStatus.normalizedPct).reduce((a, b) => a + b, 0);
  assert.equal(Math.round(pctSum * 10) / 10, 100);
  assert.equal(adminMod.rollAdminCrateTier(sandbox.crateTestConfig, () => 0.2), 't4');
  assert.equal(adminMod.rollAdminCrateTier(sandbox.crateTestConfig, () => 0.3), 't5');

  // All-zero fallback safely normalizes back to default 100% odds
  const zeroNorm = adminMod.normalizeAdminCrateWeights({ t1: 0, t2: 0, t3: 0, t4: 0, t5: 0 });
  assert.deepEqual(zeroNorm, { t1: 52, t2: 27, t3: 13, t4: 6, t5: 2 });

  // Player SaveData & SF1 export remain 100% isolated from active Admin crate overrides
  const playerSave = progMod.bankBiomassInSave(progMod.createDefaultSave(), 5000);
  const exportedSf1 = progMod.exportSaveCode(playerSave);
  assert.equal(exportedSf1.startsWith('SF1:'), true);
  const normalPlayerRoll = progMod.openStandardSupplyCrateInSave(playerSave, () => 0.1);
  assert.ok(normalPlayerRoll);
  assert.equal(normalPlayerRoll!.result.tierId, 't1', 'Normal player save roll must ignore Admin T4/T5 custom weights');

  // Reset to Default Odds cleanly restores default state
  sandbox = adminMod.resetAdminCrateTestConfig(sandbox);
  const resetStatus = adminMod.getAdminCrateOverrideStatus(sandbox.crateTestConfig);
  assert.equal(resetStatus.active, false);
  assert.equal(resetStatus.badgeLabel, null);
  assert.deepEqual(resetStatus.normalizedPct, { t1: 52, t2: 27, t3: 13, t4: 6, t5: 2 });

  // UI strictly gated behind adminMode & zero hardcoded hexes
  assert.equal(bmSrc.includes('{adminMode && (() => {'), true);
  assert.equal(bmSrc.includes('data-testid="admin-crate-test-controls"'), true);
  assert.equal(bmSrc.includes('data-testid="admin-crate-reset-odds-btn"'), true);
  for (const [label, src] of [
    ['BlackMarketPanel.tsx', bmSrc],
    ['IndustrialCrate3D.tsx', crateSrc],
    ['SupplyCrateRevealModal.tsx', revealSrc],
    ['BiomassOrbBurst.tsx', orbSrc],
  ] as const) {
    assert.equal(/#[0-9a-fA-F]{3,8}/.test(src), false, `${label} must not hardcode hex colors`);
  }

  // 5. Historical v0.16.7-alpha blue changelog highlights (Supply Crates, UI, Admin)
  assert.equal(changelogMod.CURRENT_SERIES_NAME, 'Black Market');
  const v167 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.16.7-alpha')!;
  assert.ok(v167, 'Missing v0.16.7-alpha changelog entry');
  const segs = v167.changes.flatMap((line) => changelogMod.parseChangelogHighlightSegments(line));
  assert.equal(
    segs.some((s) => s.tone === 'combat'),
    false,
    'v0.16.7-alpha changelog must not highlight stray combat keywords in red'
  );
  const blueWords = new Set(segs.filter((s) => s.tone === 'system').map((s) => s.text));
  for (const kw of ['Supply Crates', 'UI', 'Admin']) {
    assert.equal(blueWords.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.16.8-alpha Black Market: 25 Hz Audio Envelopes, Full-Viewport Off-Screen Spotlights, Extruded 3D Steel Slabs, Reactive Metal Sheen & Ballistic Floor Bounce', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const envMod = await import('../config/crateAudioEnvelopes');
  const cuesMod = await import('../config/crateAudio');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  // 1. 25 Hz Spectral Audio Envelopes & Exact Extracted Waveform Markers
  const expectedKeys = ['arm', 'roulette', 't1', 't2', 't3', 't4', 't5'] as const;
  for (const key of expectedKeys) {
    const clip = envMod.CRATE_AUDIO_ENVELOPES[key];
    assert.ok(clip, `Missing envelope data for ${key}`);
    assert.equal(clip.sampleRateHz, 25);
    assert.equal(clip.frameStepMs, 40);
    assert.ok(clip.rms.length >= 50, `${key} rms array too short`);
    assert.equal(clip.rms.length, clip.low.length);
    assert.equal(clip.low.length, clip.high.length);
    for (const arr of [clip.rms, clip.low, clip.high]) {
      for (const v of arr) {
        assert.ok(v >= 0 && v <= 1, `${key} sample out of [0,1]: ${v}`);
      }
    }
  }
  assert.equal(envMod.CRATE_AUDIO_ENVELOPES.roulette.durationMs, 14322);
  assert.equal(envMod.ROULETTE_BEAT_TICKS_MS.length, 65);
  for (const tid of ['t1', 't2', 't3', 't4', 't5'] as const) {
    const cutoff = cuesMod.CRATE_AUDIO_CUES.roulette.cutoffMsByTier[tid];
    assert.equal(
      envMod.ROULETTE_BEAT_TICKS_MS.includes(cutoff),
      true,
      `Roulette cutoff ${cutoff}ms for ${tid} must snap onto an exact detected beat tick`
    );
  }
  assert.equal(cuesMod.CRATE_AUDIO_CUES.handoffCrossfadeMs, 80);

  // Exact T4 & T5 extracted markers
  const t4Env = envMod.CRATE_AUDIO_ENVELOPES.t4.markers;
  assert.equal(t4Env.handoffHitMs, 50);
  assert.equal(t4Env.riserStartMs, 4150);
  assert.equal(t4Env.fakeoutDipStartMs, 10750);
  assert.equal(t4Env.fakeoutDipEndMs, 11460);
  assert.equal(t4Env.dropMs, 11520);

  const t5Env = envMod.CRATE_AUDIO_ENVELOPES.t5.markers;
  assert.equal(t5Env.handoffHitMs, 50);
  assert.equal(t5Env.riserStartMs, 1500);
  assert.equal(t5Env.fakeoutPeakMs, 15600);
  assert.equal(t5Env.fakeoutDipStartMs, 16550);
  assert.equal(t5Env.fakeoutDipEndMs, 17280);
  assert.equal(t5Env.dropMs, 17450);

  assert.equal(envMod.sampleCrateAudioEnvelope('t4', 11120).inFakeoutDip, true);
  assert.equal(envMod.sampleCrateAudioEnvelope('t4', 11520).inFakeoutDip, false);
  assert.equal(envMod.sampleCrateAudioEnvelope('t5', 16950).inFakeoutDip, true);
  assert.equal(envMod.sampleCrateAudioEnvelope('t5', 17450).inFakeoutDip, false);

  // 2. Clamped build-up seam tension (<= 14px), staged bolt shears (35% / 60% / 85%) & fake-out dip stillness
  for (let ms = 0; ms < 17450; ms += 250) {
    const st = cuesMod.computeCrateBreakApartStage('t5', ms, false);
    assert.ok(st.seamGapPx <= 14, `Pre-drop seamGapPx must stay clamped <= 14px, got ${st.seamGapPx} at ${ms}ms`);
  }
  assert.equal(cuesMod.computeCrateBreakApartStage('t5', 3000, false).detachedPanels, 0);
  assert.equal(cuesMod.computeCrateBreakApartStage('t5', 6500, false).detachedPanels, 1);
  assert.equal(cuesMod.computeCrateBreakApartStage('t5', 11000, false).detachedPanels, 2);
  assert.equal(cuesMod.computeCrateBreakApartStage('t5', 15200, false).detachedPanels, 3);
  assert.equal(cuesMod.computeCrateBreakApartStage('t5', 17450, false).detachedPanels, 6);

  const preDipStage = cuesMod.computeCrateBreakApartStage('t5', 15540, false);
  const inDipStage = cuesMod.computeCrateBreakApartStage('t5', 16950, false);
  assert.equal(inDipStage.inFakeoutDip, true);
  assert.ok(inDipStage.shakeAmpPx < preDipStage.shakeAmpPx * 0.45, 'T5 fake-out dip must drop eerie-still');

  // 3. Full-viewport off-screen spotlights, extruded 6-face 3D steel slabs, reflective metal & ballistic physics
  const crateSrc = fs.readFileSync(path.join(root, 'src/components/IndustrialCrate3D.tsx'), 'utf8');
  const revealSrc = fs.readFileSync(path.join(root, 'src/components/SupplyCrateRevealModal.tsx'), 'utf8');
  const audioSrc = fs.readFileSync(path.join(root, 'src/engine/audio.ts'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');

  // Off-screen full-viewport beam anchoring + foreground atmospheric haze pass
  assert.equal(cssSrc.includes('.sf-crate-viewport-spotlights {'), true);
  assert.equal(cssSrc.includes('top: -28vmax;'), true);
  assert.equal(cssSrc.includes('height: 170vmax;'), true);
  assert.equal(cssSrc.includes('transform-origin: 50% calc(28vmax + 47vh);'), true);
  assert.equal(cssSrc.includes('left: -32vmax;'), true);
  assert.equal(cssSrc.includes('right: -32vmax;'), true);
  assert.equal(crateSrc.includes('sf-crate-viewport-spotlights--back'), true);
  assert.equal(crateSrc.includes('sf-crate-viewport-spotlights--haze'), true);
  assert.equal(crateSrc.includes('sf-crate-cone-mote'), true);

  // Watertight 6-face extruded 3D steel slabs + pressurized armored core + live surface reflections
  assert.equal(cssSrc.includes('--slab-thick: clamp(12px, calc(var(--crate-size) * 0.084), 16px);'), true);
  assert.equal(crateSrc.includes('sf-crate3d-slab-inner'), true);
  assert.equal(crateSrc.includes('sf-crate3d-slab-edge--top'), true);
  assert.equal(crateSrc.includes('sf-crate3d-slab-edge--bottom'), true);
  assert.equal(crateSrc.includes('sf-crate3d-slab-edge--left'), true);
  assert.equal(crateSrc.includes('sf-crate3d-slab-edge--right'), true);
  assert.equal(crateSrc.includes('sf-crate3d-payload-core'), true);
  assert.equal(crateSrc.includes('sf-crate3d-core-vessel'), true);
  assert.equal(crateSrc.includes('sf-crate3d-face-sheen'), true);
  assert.equal(crateSrc.includes('sf-crate3d-rim-top'), true);
  assert.equal(crateSrc.includes('sf-crate3d-rim-left'), true);
  assert.equal(crateSrc.includes('sf-crate3d-rim-right'), true);
  assert.equal(crateSrc.includes('sf-crate3d-cavity-spill'), true);
  assert.equal(crateSrc.includes('sf-crate3d-led'), true);
  assert.equal(crateSrc.includes('sf-crate3d-shear-bolt'), true);
  assert.equal(crateSrc.includes('sf-crate3d-vent-spark'), true);
  assert.equal(crateSrc.includes('sf-crate-switch-hit-ring'), true);

  // Ballistic physics + damped floor bounce + procedural seal/bolt/bounce SFX
  assert.equal(revealSrc.includes('SLAB_BOUNCE_RESTITUTION'), true);
  assert.equal(revealSrc.includes('HIT_STOP_DURATION_MS'), true);
  assert.equal(revealSrc.includes('createInitialBallisticSlabs'), true);
  assert.equal(revealSrc.includes('computeLiveSurfaceLighting'), true);
  assert.equal(revealSrc.includes('playCrateFloorBounce'), true);
  assert.equal(revealSrc.includes('playCrateSealSnap'), true);
  assert.equal(revealSrc.includes('playCrateBoltShear'), true);
  assert.equal(revealSrc.includes('preloadCrateClip'), true);
  assert.equal(audioSrc.includes('playCrateFloorBounce'), true);
  assert.equal(audioSrc.includes('playCrateSealSnap'), true);
  assert.equal(audioSrc.includes('playCrateBoltShear'), true);
  assert.equal(audioSrc.includes('preloadCrateClip'), true);

  // Zero hardcoded hexes across touched crate files
  for (const [label, src] of [
    ['IndustrialCrate3D.tsx', crateSrc],
    ['SupplyCrateRevealModal.tsx', revealSrc],
  ] as const) {
    assert.equal(/#[0-9a-fA-F]{3,8}/.test(src), false, `${label} must not hardcode hex colors`);
  }

  // 4. Historical v0.16.8-alpha blue changelog highlights (Supply Crates, Audio, Spotlight, UI, Mobile)
  assert.equal(changelogMod.CURRENT_SERIES_NAME, 'Black Market');
  const v168 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.16.8-alpha')!;
  assert.ok(v168, 'Missing v0.16.8-alpha changelog entry');
  const segs = v168.changes.flatMap((line) => changelogMod.parseChangelogHighlightSegments(line));
  assert.equal(
    segs.some((s) => s.tone === 'combat'),
    false,
    'v0.16.8-alpha changelog must not highlight stray combat keywords in red'
  );
  const blueWords = new Set(segs.filter((s) => s.tone === 'system').map((s) => s.text));
  for (const kw of ['Supply Crates', 'Audio', 'Spotlight', 'UI', 'Mobile']) {
    assert.equal(blueWords.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.16.9-alpha Black Market: Tick-Locked Constant-Duration 3D Crate Reel, Widened Mobile Spacing & Strict Audio Teardown', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const envMod = await import('../config/crateAudioEnvelopes');
  const cuesMod = await import('../config/crateAudio');
  const reelMod = await import('../config/crateReel');
  const cratesMod = await import('../config/supplyCrates');
  const adminMod = await import('./adminMode');
  const progMod = await import('./progression');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  let seed = 0x9e3779b9;
  const nextRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  // 1. Extracted `crate_roulette.mp3` Envelope Asset Integrity (post-lock envelopes kept; reel decoupled from beat ticks in v0.17.2)
  assert.equal(envMod.CRATE_AUDIO_ENVELOPES.roulette.durationMs, 14322);
  assert.equal(envMod.ROULETTE_BEAT_TICKS_MS.length, 65);

  // 2. Constant Roll Duration Across All 5 Rarities (Rarity Only Scales Post-Lock Reveal)
  const stripsByTier = cratesMod.SUPPLY_CRATE_TIER_ORDER.map((tierId) =>
    reelMod.generateCrateRouletteStrip({ winningTierId: tierId, rng: nextRng })
  );
  for (const s of stripsByTier) {
    assert.equal(s.durationMs, reelMod.CRATE_REEL_FIXED_DURATION_MS);
    assert.equal(s.travelSlots, reelMod.CRATE_REEL_FIXED_TRAVEL_SLOTS);
    assert.equal(s.winningIndex, reelMod.CRATE_REEL_START_INDEX + reelMod.CRATE_REEL_FIXED_TRAVEL_SLOTS);
  }
  assert.ok(
    cuesMod.CRATE_AUDIO_CUES.reveals.t1.dropRevealMs <
      cuesMod.CRATE_AUDIO_CUES.reveals.t3.dropRevealMs &&
      cuesMod.CRATE_AUDIO_CUES.reveals.t3.dropRevealMs <
        cuesMod.CRATE_AUDIO_CUES.reveals.t4.dropRevealMs &&
      cuesMod.CRATE_AUDIO_CUES.reveals.t4.dropRevealMs <
        cuesMod.CRATE_AUDIO_CUES.reveals.t5.dropRevealMs,
    'Post-lock reveal/breach/drop phase must remain rarity-scaled'
  );

  // 3. Winning-Index Landing Math & Edge-Stop Sub-Offset Bounds
  for (let trial = 0; trial < 60; trial++) {
    const tierId = cratesMod.SUPPLY_CRATE_TIER_ORDER[trial % 5];
    const strip = reelMod.generateCrateRouletteStrip({
      winningTierId: tierId,
      rng: nextRng,
    });
    assert.equal(strip.winningTierId, tierId);
    assert.equal(strip.slots[strip.winningIndex].tierId, tierId);
    assert.equal(strip.slots[strip.winningIndex].isWinner, true);
    assert.ok(
      Math.abs(strip.subOffsetRatio) >= 0.2 && Math.abs(strip.subOffsetRatio) <= 0.38,
      `Sub-offset ${strip.subOffsetRatio} must stay inside ±20–38% edge-stop window`
    );

    for (const widthRatio of [0.55, 0.62, 0.72]) {
      const stopUnits = reelMod.computeReelSlotUnitsAtTime(strip, strip.durationMs, widthRatio);
      assert.equal(
        reelMod.computeReelCrossingIndex(stopUnits),
        strip.winningIndex,
        `Final stop crossed wrong slot at ratio ${widthRatio}`
      );
    }
  }

  // Reduced-motion mode uses brief low-motion strip slide with 0 sub-offset
  const rmStrip = reelMod.generateCrateRouletteStrip({
    winningTierId: 't4',
    reducedMotion: true,
    rng: nextRng,
  });
  assert.equal(rmStrip.subOffsetRatio, 0);
  assert.equal(rmStrip.travelSlots, 8);
  assert.equal(rmStrip.slots[rmStrip.winningIndex].tierId, 't4');

  // 4. Strictly Left-to-Right Scrolling & Gentle Clamped Audio Deceleration (1.00x -> 0.66x)
  const dirStrip = reelMod.generateCrateRouletteStrip({
    winningTierId: 't5',
    rng: nextRng,
  });
  const stridePx = 140;
  let prevTrackX = reelMod.computeReelTrackTranslateXPx(
    reelMod.computeReelSlotUnitsAtTime(dirStrip, 0),
    stridePx
  );
  let prevScreenX = reelMod.computeReelCrateScreenXPx(
    dirStrip.winningIndex,
    reelMod.computeReelSlotUnitsAtTime(dirStrip, 0),
    stridePx
  );
  assert.ok(prevScreenX < 0, 'Winning crate must start off-screen to the LEFT (screenX < 0)');

  const crossedIndices: number[] = [dirStrip.startIndex];
  for (let ms = 25; ms <= dirStrip.durationMs; ms += 25) {
    const units = reelMod.computeReelSlotUnitsAtTime(dirStrip, ms);
    const trackX = reelMod.computeReelTrackTranslateXPx(units, stridePx);
    const screenX = reelMod.computeReelCrateScreenXPx(dirStrip.winningIndex, units, stridePx);
    assert.ok(trackX >= prevTrackX - 1e-6, 'Track must translate rightward (+X) monotonically');
    assert.ok(screenX >= prevScreenX - 1e-6, 'Every crate screenX must move strictly LEFT -> RIGHT');
    prevTrackX = trackX;
    prevScreenX = screenX;

    const cIdx = reelMod.computeReelCrossingIndex(units);
    if (cIdx !== crossedIndices[crossedIndices.length - 1]) {
      assert.ok(cIdx > crossedIndices[crossedIndices.length - 1]);
      crossedIndices.push(cIdx);
    }
  }
  assert.equal(crossedIndices[0], dirStrip.startIndex);
  assert.equal(crossedIndices[crossedIndices.length - 1], dirStrip.winningIndex);

  assert.equal(reelMod.computeReelPlaybackRate(0), 1.0);
  assert.equal(reelMod.computeReelPlaybackRate(1), 0.66);
  assert.ok(reelMod.computeReelDecelProgress(0.5) >= 0.72);

  // 5. Real Drop Odds / 20-Roll Pity Isolation & Admin Mode Force / Custom Overrides
  const baseSave = progMod.bankBiomassInSave(progMod.createDefaultSave(), 5000);
  const rolledOutcome = progMod.openStandardSupplyCrateInSave(baseSave, () => 0.1)!;
  const savedPityBefore = rolledOutcome.nextSave.blackMarket?.crateRollsSinceHighTier;
  const oddsSnapshotBefore = JSON.stringify(cratesMod.SINGLE_CRATE_TIER_ODDS);
  for (let i = 0; i < 40; i++) {
    const cosmeticStrip = reelMod.generateCrateRouletteStrip({
      winningTierId: rolledOutcome.result.tierId,
      rng: nextRng,
    });
    assert.equal(cosmeticStrip.winningTierId, rolledOutcome.result.tierId);
    assert.equal(
      cosmeticStrip.slots[cosmeticStrip.winningIndex].tierId,
      rolledOutcome.result.tierId
    );
  }
  assert.equal(rolledOutcome.nextSave.blackMarket?.crateRollsSinceHighTier, savedPityBefore);
  assert.equal(JSON.stringify(cratesMod.SINGLE_CRATE_TIER_ODDS), oddsSnapshotBefore);

  let adminSb = adminMod.createEmptyAdminSandbox();
  for (const forcedTier of cratesMod.SUPPLY_CRATE_TIER_ORDER) {
    adminSb = adminMod.setAdminForcedCrateTier(adminSb, forcedTier);
    const forcedStrip = reelMod.generateCrateRouletteStrip({
      winningTierId: 't1',
      adminMode: true,
      adminCrateTestConfig: adminSb.crateTestConfig,
      rng: nextRng,
    });
    assert.equal(forcedStrip.winningTierId, forcedTier);
    assert.equal(forcedStrip.slots[forcedStrip.winningIndex].tierId, forcedTier);
  }

  let customSb = adminMod.createEmptyAdminSandbox();
  for (const tid of cratesMod.SUPPLY_CRATE_TIER_ORDER) {
    customSb = adminMod.setAdminCustomCrateWeight(customSb, tid, tid === 't4' ? 100 : 0);
  }
  const customStrip = reelMod.generateCrateRouletteStrip({
    winningTierId: 't4',
    adminMode: true,
    adminCrateTestConfig: customSb.crateTestConfig,
    rng: nextRng,
  });
  assert.equal(customStrip.slots.every((s) => s.tierId === 't4'), true);

  // 6. Widened Mobile Reel Spacing, Pure-3D Guardrails & Strict Audio Teardown
  const reelSrc = fs.readFileSync(path.join(root, 'src/components/CrateReelStrip.tsx'), 'utf8');
  const revealSrc = fs.readFileSync(path.join(root, 'src/components/SupplyCrateRevealModal.tsx'), 'utf8');
  const audioSrc = fs.readFileSync(path.join(root, 'src/engine/audio.ts'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');

  assert.equal(reelSrc.includes('data-testid="crate-roulette-reel"'), true);
  assert.equal(reelSrc.includes('data-testid="crate-reel-track"'), true);
  assert.equal(reelSrc.includes('data-testid="crate-reel-reticle"'), true);
  assert.equal(reelSrc.includes('gapProbeRef'), true);
  assert.equal(cssSrc.includes('--reel-crate-size: clamp(74px, 19.5vw, 118px);'), true);
  assert.equal(cssSrc.includes('--reel-gap: clamp(46px, 12.5vw, 76px);'), true);
  assert.equal(revealSrc.includes('visibilitychange'), true);
  assert.equal(revealSrc.includes('pagehide'), true);
  assert.equal(audioSrc.includes('releaseCrateAudioElement'), true);
  assert.equal(audioSrc.includes('handlePageHideCrateTeardown'), true);
  assert.equal(audioSrc.includes('getCurrentAudioTimeMs'), true);

  const reelVpStart = reelSrc.indexOf('className="sf-reel-viewport"');
  const reelEdgeStart = reelSrc.indexOf('className="sf-reel-edge-vignette"');
  assert.ok(reelVpStart > 0 && reelEdgeStart > reelVpStart);
  const pureReel3d = reelSrc.slice(reelVpStart, reelEdgeStart);
  for (const forbidden of ['filter', 'mix-blend-mode', 'clip-path', 'overflow-hidden']) {
    assert.equal(pureReel3d.includes(forbidden), false, `Reel 3D subtree must not contain ${forbidden}`);
  }

  for (const [label, src] of [
    ['CrateReelStrip.tsx', reelSrc],
    ['crateReel.ts', fs.readFileSync(path.join(root, 'src/config/crateReel.ts'), 'utf8')],
    ['SupplyCrateRevealModal.tsx', revealSrc],
  ] as const) {
    assert.equal(/#[0-9a-fA-F]{3,8}/.test(src), false, `${label} must not hardcode hex colors`);
  }

  // 7. Historical v0.16.9-alpha blue changelog highlights (Supply Crates, Audio, UI, Mobile)
  assert.equal(changelogMod.CURRENT_SERIES_NAME, 'Black Market');
  const v169 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.16.9-alpha')!;
  assert.ok(v169, 'Missing v0.16.9-alpha changelog entry');
  const segs = v169.changes.flatMap((line) => changelogMod.parseChangelogHighlightSegments(line));
  assert.equal(
    segs.some((s) => s.tone === 'combat'),
    false,
    'v0.16.9-alpha changelog must not highlight stray combat keywords in red'
  );
  const blueWords = new Set(segs.filter((s) => s.tone === 'system').map((s) => s.text));
  for (const kw of ['Supply Crates', 'Audio', 'UI', 'Mobile']) {
    assert.equal(blueWords.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.16.10-alpha Black Market: Instant Zero-Boom Reel Start, Single-Source Roulette Audio, Constant Roll Duration & MediaSession Cleanup', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const envMod = await import('../config/crateAudioEnvelopes');
  const cuesMod = await import('../config/crateAudio');
  const reelMod = await import('../config/crateReel');
  const cratesMod = await import('../config/supplyCrates');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  const revealSrc = fs.readFileSync(
    path.join(root, 'src/components/SupplyCrateRevealModal.tsx'),
    'utf8'
  );
  const audioSrc = fs.readFileSync(path.join(root, 'src/engine/audio.ts'), 'utf8');

  // 1. Opening Boom (`crate_arm.mp3`) & Frozen `ARMING` Wait Completely Bypassed
  assert.equal(
    revealSrc.includes('CRATE_AUDIO_CUES.arm.src'),
    false,
    'SupplyCrateRevealModal must not play or preload crate_arm.mp3'
  );
  assert.equal(
    revealSrc.includes("useState<CrateRevealPhase>('roulette')"),
    true,
    'SupplyCrateRevealModal must initialize directly in horizontal roulette phase (0ms dead wait)'
  );
  assert.equal(
    revealSrc.includes("preloadCrateClip(CRATE_AUDIO_CUES.roulette.src)"),
    false,
    'SupplyCrateRevealModal must not create a duplicate preloaded <audio> tag for crate_roulette.mp3'
  );

  // 2. Zero Layered / Synthetic Crossing Ticks or Lock Clunks (Single Audio Source Only)
  for (const removedSymbol of [
    'playCrateReelCrossingTick',
    'playCrateReelLockClunk',
    'extractRouletteTickTransient',
    'rouletteTickSliceBuffer',
  ]) {
    assert.equal(
      audioSrc.includes(removedSymbol),
      false,
      `audio.ts must not contain layered/synthetic reel sound ${removedSymbol}`
    );
    assert.equal(
      revealSrc.includes(removedSymbol),
      false,
      `SupplyCrateRevealModal.tsx must not call layered/synthetic reel sound ${removedSymbol}`
    );
  }
  assert.equal(audioSrc.includes('source.loop = false;'), true);
  assert.equal(reelMod.CRATE_REEL_PLAYBACK_RATE_MAX, 1.0);
  assert.ok(
    reelMod.CRATE_REEL_PLAYBACK_RATE_MIN >= 0.6 &&
      reelMod.CRATE_REEL_PLAYBACK_RATE_MIN <= 0.75
  );

  // 3. Re-extracted `crate_roulette.mp3` (14,322ms) & Constant 4,915ms Roll Across T1–T5
  assert.equal(envMod.CRATE_AUDIO_ENVELOPES.roulette.durationMs, 14322);
  assert.equal(envMod.ROULETTE_BEAT_TICKS_MS.length, 65);
  assert.equal(cuesMod.CRATE_ROULETTE_CONSTANT_CUTOFF_MS, 4915);
  assert.equal(reelMod.CRATE_REEL_FIXED_DURATION_MS, 4915);
  assert.equal(reelMod.CRATE_REEL_FIXED_TRAVEL_SLOTS, 25);

  for (const tierId of cratesMod.SUPPLY_CRATE_TIER_ORDER) {
    assert.equal(cuesMod.CRATE_AUDIO_CUES.roulette.cutoffMsByTier[tierId], 4915);
    const strip = reelMod.generateCrateRouletteStrip({ winningTierId: tierId });
    assert.equal(strip.durationMs, 4915);
    assert.equal(strip.travelSlots, 25);
  }

  // Snappy T1 reveal trims leading silence (`startOffsetMs: 220`) to pop crisp like T2
  assert.equal(cuesMod.CRATE_AUDIO_CUES.reveals.t1.startOffsetMs, 220);

  // 4. Mobile MediaSession Teardown (`playbackState = 'none'`, `metadata = null`)
  assert.equal(audioSrc.includes('clearMediaSessionState(): void'), true);
  assert.equal(audioSrc.includes('ms.metadata = null;'), true);
  assert.equal(audioSrc.includes("ms.playbackState = 'none';"), true);
  assert.equal(revealSrc.includes('audio.clearMediaSessionState()'), true);

  // 5. Historical v0.16.10-alpha blue changelog highlights (`Supply Crates`, `Audio`, `Mobile`, `UI`)
  assert.equal(changelogMod.CURRENT_SERIES_NAME, 'Black Market');
  const v1610 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.16.10-alpha')!;
  assert.ok(v1610, 'Missing v0.16.10-alpha changelog entry');
  const segs = v1610.changes.flatMap((line) => changelogMod.parseChangelogHighlightSegments(line));
  assert.equal(
    segs.some((s) => s.tone === 'combat'),
    false,
    'v0.16.10-alpha changelog must not highlight stray combat keywords in red'
  );
  const blueWords = new Set(segs.filter((s) => s.tone === 'system').map((s) => s.text));
  for (const kw of ['Supply Crates', 'Audio', 'Mobile', 'UI']) {
    assert.equal(blueWords.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.16.11-alpha Black Market: Q/E Speed Keybinds Migration, Live Tooltips & Armoury Per-Stat Downgrade Parity', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const hotkeysMod = await import('../config/hotkeys');
  const upgradesMod = await import('../config/upgrades');
  const progMod = await import('./progression');
  const adminMod = await import('./adminMode');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  // 1. Default Q / W / E keybinds have zero collisions across all 18 actions
  assert.deepEqual(hotkeysMod.DEFAULT_PC_KEYBINDS.speed_down, { code: 'KeyQ', key: 'q' });
  assert.deepEqual(hotkeysMod.DEFAULT_PC_KEYBINDS.call_wave, { code: 'KeyW', key: 'w' });
  assert.deepEqual(hotkeysMod.DEFAULT_PC_KEYBINDS.speed_up, { code: 'KeyE', key: 'e' });
  for (const def of hotkeysMod.PC_KEYBIND_DEFS) {
    assert.equal(
      hotkeysMod.findKeybindConflict(
        hotkeysMod.DEFAULT_PC_KEYBINDS,
        def.id,
        hotkeysMod.DEFAULT_PC_KEYBINDS[def.id]
      ),
      null,
      `Default keybind collision on ${def.id}`
    );
  }

  // 2. Graceful legacy [ / ] -> Q / E migration (skips custom binds & avoids collisions)
  const legacyMap = {
    ...hotkeysMod.DEFAULT_PC_KEYBINDS,
    speed_down: { ...hotkeysMod.LEGACY_SPEED_DOWN_SPEC },
    speed_up: { ...hotkeysMod.LEGACY_SPEED_UP_SPEC },
  };
  const migratedRes = hotkeysMod.migrateLegacySpeedKeybinds(legacyMap);
  assert.equal(migratedRes.migrated, true);
  assert.deepEqual(migratedRes.map.speed_down, { code: 'KeyQ', key: 'q' });
  assert.deepEqual(migratedRes.map.speed_up, { code: 'KeyE', key: 'e' });

  const customMap = {
    ...hotkeysMod.DEFAULT_PC_KEYBINDS,
    speed_down: { code: 'Minus', key: '-' },
    speed_up: { code: 'Equal', key: '=' },
  };
  const customRes = hotkeysMod.migrateLegacySpeedKeybinds(customMap);
  assert.equal(customRes.migrated, false);
  assert.deepEqual(customRes.map.speed_down, { code: 'Minus', key: '-' });
  assert.deepEqual(customRes.map.speed_up, { code: 'Equal', key: '=' });

  const collidingLegacy = {
    ...legacyMap,
    mute: { code: 'KeyQ', key: 'q' },
  };
  const collisionRes = hotkeysMod.migrateLegacySpeedKeybinds(collidingLegacy);
  assert.deepEqual(collisionRes.map.speed_down, hotkeysMod.LEGACY_SPEED_DOWN_SPEC);
  assert.deepEqual(collisionRes.map.speed_up, { code: 'KeyE', key: 'e' });

  // 3. Armoury Per-Stat Downgrade (`↓`), Lv 0 Guard, Exact Round-Trip Parity & Invested Bio Sum
  let save = progMod.bankBiomassInSave(progMod.createDefaultSave(), 5000);
  const startBio = progMod.getAvailableBiomass(save);
  const dmgDef = upgradesMod.TURRET_UPGRADE_BY_KEY['vulcan:damage'];
  const rofDef = upgradesMod.TURRET_UPGRADE_BY_KEY['vulcan:fireRate'];

  // At Lv 0: downgrade disabled, refund 0, save unchanged
  assert.equal(progMod.canDowngradeTurretUpgrade(save, 'vulcan:damage'), false);
  assert.equal(progMod.getTurretUpgradeRefundForPrevRank(save, 'vulcan:damage'), 0);
  assert.equal(progMod.downgradeTurretUpgradeInSave(save, 'vulcan:damage'), save);
  assert.equal(progMod.getBiomassSpentOnTower(save, 'vulcan'), 0);

  // Upgrade vulcan:damage 0 -> 1 -> 2 -> 3 and vulcan:fireRate 0 -> 1
  const c0 = upgradesMod.getTurretUpgradeCost(dmgDef, 0);
  const c1 = upgradesMod.getTurretUpgradeCost(dmgDef, 1);
  const c2 = upgradesMod.getTurretUpgradeCost(dmgDef, 2);
  const r0 = upgradesMod.getTurretUpgradeCost(rofDef, 0);
  save = progMod.buyTurretUpgradeInSave(save, 'vulcan:damage');
  save = progMod.buyTurretUpgradeInSave(save, 'vulcan:damage');
  save = progMod.buyTurretUpgradeInSave(save, 'vulcan:damage');
  save = progMod.buyTurretUpgradeInSave(save, 'vulcan:fireRate');

  assert.equal(progMod.getTurretUpgradeRank(save, 'vulcan:damage'), 3);
  assert.equal(progMod.getTurretUpgradeRefundForPrevRank(save, 'vulcan:damage'), c2);
  assert.equal(progMod.getBiomassSpentOnTower(save, 'vulcan'), c0 + c1 + c2 + r0);
  assert.equal(progMod.getAvailableBiomass(save), startBio - (c0 + c1 + c2 + r0));

  // Downgrade vulcan:damage 3 -> 2 -> 1 -> 0 and vulcan:fireRate 1 -> 0 => exact 0 Biomass drift!
  save = progMod.downgradeTurretUpgradeInSave(save, 'vulcan:damage');
  assert.equal(progMod.getTurretUpgradeRank(save, 'vulcan:damage'), 2);
  assert.equal(progMod.getTurretUpgradeRefundForPrevRank(save, 'vulcan:damage'), c1);
  assert.equal(progMod.getBiomassSpentOnTower(save, 'vulcan'), c0 + c1 + r0);

  save = progMod.downgradeTurretUpgradeInSave(save, 'vulcan:damage');
  save = progMod.downgradeTurretUpgradeInSave(save, 'vulcan:damage');
  save = progMod.downgradeTurretUpgradeInSave(save, 'vulcan:fireRate');

  assert.equal(progMod.getTurretUpgradeRank(save, 'vulcan:damage'), 0);
  assert.equal(progMod.getTurretUpgradeRank(save, 'vulcan:fireRate'), 0);
  assert.equal(progMod.getBiomassSpentOnTower(save, 'vulcan'), 0);
  assert.equal(progMod.getAvailableBiomass(save), startBio, 'Round-trip ↑ then ↓ must net exact 0 Biomass drift');

  // Admin Mode downgrade leaves real save untouched
  const realSave = progMod.bankBiomassInSave(progMod.createDefaultSave(), 100);
  let sb = adminMod.createEmptyAdminSandbox();
  sb = adminMod.buyTurretUpgradeInAdminSandbox(realSave, sb, 'vulcan:damage');
  assert.equal(progMod.getTurretUpgradeRank(adminMod.getEffectiveSave(realSave, true, sb), 'vulcan:damage'), 1);
  sb = adminMod.downgradeTurretUpgradeInAdminSandbox(realSave, sb, 'vulcan:damage');
  assert.equal(progMod.getTurretUpgradeRank(adminMod.getEffectiveSave(realSave, true, sb), 'vulcan:damage'), 0);
  assert.equal(progMod.getAvailableBiomass(realSave), 100);

  // 4. Live Tooltip Wiring & Mobile 48px+ Armoury Layout Checks
  const speedSrc = fs.readFileSync(path.join(root, 'src/components/SpeedDial.tsx'), 'utf8');
  const hudSrc = fs.readFileSync(path.join(root, 'src/components/GameHud.tsx'), 'utf8');
  const armorySrc = fs.readFileSync(path.join(root, 'src/components/ArmoryModal.tsx'), 'utf8');
  assert.equal(speedSrc.includes('title={speedTooltip}'), true);
  assert.equal(hudSrc.includes('title={callWaveTooltip}'), true);
  assert.equal(hudSrc.includes('pcKeybinds={pcKeybinds}'), true);
  assert.equal(armorySrc.includes('downgrade-turret-upgrade-'), true);
  assert.equal(armorySrc.includes('armory-tower-invested-'), true);
  assert.equal(armorySrc.includes('min-h-[48px]'), true);
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(armorySrc), false, 'ArmoryModal must not hardcode hex colors');

  // 5. Historical v0.16.11-alpha blue changelog highlights (`Controls`, `Armoury`, `UI`)
  assert.equal(changelogMod.CURRENT_SERIES_NAME, 'Black Market');
  const v1611 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.16.11-alpha')!;
  assert.ok(v1611, 'Missing v0.16.11-alpha changelog entry');
  const segs1611 = v1611.changes.flatMap((line) => changelogMod.parseChangelogHighlightSegments(line));
  assert.equal(
    segs1611.some((s) => s.tone === 'combat'),
    false,
    'v0.16.11-alpha changelog must not highlight stray combat keywords in red'
  );
  const blueWords1611 = new Set(segs1611.filter((s) => s.tone === 'system').map((s) => s.text));
  for (const kw of ['Controls', 'Armoury', 'UI']) {
    assert.equal(blueWords1611.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.17.0-alpha UI Shell Overhaul Phase 1: Slim Header, Desktop Rail, High-Density Cards & Pop-Up Crate Bezel Modal', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  const titleSrc = fs.readFileSync(path.join(root, 'src/components/TitleScreen.tsx'), 'utf8');
  const armorySrc = fs.readFileSync(path.join(root, 'src/components/ArmoryModal.tsx'), 'utf8');
  const bmSrc = fs.readFileSync(path.join(root, 'src/components/BlackMarketPanel.tsx'), 'utf8');
  const notifSrc = fs.readFileSync(path.join(root, 'src/components/NotificationDot.tsx'), 'utf8');
  const revealSrc = fs.readFileSync(
    path.join(root, 'src/components/SupplyCrateRevealModal.tsx'),
    'utf8'
  );
  const reelSrc = fs.readFileSync(path.join(root, 'src/components/CrateReelStrip.tsx'), 'utf8');
  const crateSrc = fs.readFileSync(
    path.join(root, 'src/components/IndustrialCrate3D.tsx'),
    'utf8'
  );
  const settingsSrc = fs.readFileSync(
    path.join(root, 'src/components/SettingsModal.tsx'),
    'utf8'
  );
  const changelogModalSrc = fs.readFileSync(
    path.join(root, 'src/components/ChangelogModal.tsx'),
    'utf8'
  );
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');

  // 1. Single Slim Header, Series Badge Relocation, Non-Floating Rail Toggle & Unread-Only Read All
  assert.equal(titleSrc.includes('data-testid="title-slim-header"'), true);
  assert.equal(titleSrc.includes('data-testid="top-version-label"'), false);
  assert.equal(titleSrc.includes('sf-series-badge'), false);
  assert.equal(titleSrc.includes('data-testid="desktop-rail-toggle-btn"'), true);
  assert.equal(settingsSrc.includes('data-testid="settings-version-badge"'), true);
  assert.equal(changelogModalSrc.includes('testId="read-all-updates-btn"'), true);
  assert.equal(notifSrc.includes('if (unseenCount <= 0)'), true);
  assert.equal(notifSrc.includes('return null;'), true);

  // 2. Responsive Split Navigation (<1024px bottom nav, >=1024px left sidebar rail) & Collapsed Coming Soon Bloat
  assert.equal(titleSrc.includes('flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden'), true);
  assert.equal(titleSrc.includes('order-2 lg:order-1'), true);
  assert.equal(titleSrc.includes('data-testid="upcoming-biomes-toggle"'), true);
  assert.equal(armorySrc.includes('aria-label="Armoury Live Sections"'), true);
  assert.equal(armorySrc.includes('data-testid="armory-planned-toggle"'), true);
  assert.equal(armorySrc.includes('data-testid="armory-desktop-turret-list"'), true);
  assert.equal(armorySrc.includes('data-testid="armory-active-turret-panel"'), true);
  assert.equal(armorySrc.includes('{!embedded && ('), true);

  // 3. Duplicate Biomass Banner Removed & Unique Single Supply Crate Card Placed Above Stash
  assert.equal(bmSrc.includes('black-market-biomass-pill'), false);
  assert.equal(
    (bmSrc.match(/data-testid="single-supply-crate-card"/g) ?? []).length,
    1,
    'Must render exactly one single-supply-crate-card'
  );
  assert.ok(
    bmSrc.indexOf('data-testid="single-supply-crate-card"') <
      bmSrc.indexOf('data-testid="crate-stash-strip"'),
    'Supply Crate card must render above Crate Stash strip for 390x844 above-the-fold priority'
  );

  // 4. Pop-Up Crate Modal over Lightweight Translucent Bezel Scrim (Zero Blur, Zero Layout Thrashing, Zero Nested Overflow)
  assert.equal(revealSrc.includes('sf-crate-bezel-scrim'), true);
  assert.equal(revealSrc.includes('data-testid="crate-reveal-popup"'), true);
  assert.equal(revealSrc.includes('sf-crate-popup-frame'), true);
  assert.equal(revealSrc.includes('backdrop-blur'), false);
  const bezelBlock = cssSrc.slice(
    cssSrc.indexOf('.sf-crate-bezel-scrim'),
    cssSrc.indexOf('}', cssSrc.indexOf('.sf-crate-bezel-scrim')) + 1
  );
  assert.equal(bezelBlock.includes('backdrop-filter'), false);
  assert.equal(reelSrc.includes('ResizeObserver'), true);
  assert.equal(reelSrc.includes('metricsCacheRef.current'), true);
  assert.equal(crateSrc.includes('ResizeObserver'), true);
  assert.equal(crateSrc.includes('halfSizeCacheRef.current'), true);

  const spotBlock = cssSrc.slice(
    cssSrc.indexOf('.sf-crate-viewport-spotlights {'),
    cssSrc.indexOf('}', cssSrc.indexOf('.sf-crate-viewport-spotlights {')) + 1
  );
  assert.equal(spotBlock.includes('overflow: visible;'), true);

  // 5. Token Purity: Zero Hardcoded Hexes Across All Overhauled Shell Components
  for (const [label, src] of [
    ['TitleScreen.tsx', titleSrc],
    ['ArmoryModal.tsx', armorySrc],
    ['BlackMarketPanel.tsx', bmSrc],
    ['NotificationDot.tsx', notifSrc],
    ['SupplyCrateRevealModal.tsx', revealSrc],
    ['CrateReelStrip.tsx', reelSrc],
    ['IndustrialCrate3D.tsx', crateSrc],
    ['ChangelogModal.tsx', changelogModalSrc],
  ] as const) {
    assert.equal(/#[0-9a-fA-F]{3,8}/.test(src), false, `${label} must not hardcode hex colors`);
  }

  // 6. Version History Entry & Blue Changelog Highlights (`UI`, `Layout`, `Performance`)
  const v170 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.17.0-alpha');
  assert.ok(v170, 'Expected v0.17.0-alpha entry in CHANGELOG');
  const segs170 = v170.changes.flatMap((line) =>
    changelogMod.parseChangelogHighlightSegments(line)
  );
  assert.equal(
    segs170.some((s) => s.tone === 'combat'),
    false,
    'v0.17.0-alpha UI overhaul changelog must not highlight stray combat keywords in red'
  );
  const blueWords170 = new Set(
    segs170.filter((s) => s.tone === 'system').map((s) => s.text)
  );
  for (const kw of ['UI', 'Layout', 'Performance']) {
    assert.equal(blueWords170.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.17.1-alpha Visual & Effects Overhaul Pass 1: Theme-Match Audit, Pluggable Packs, 2.5D Stamp Cache, Barrel Heat & Pooled VFX', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const themesMod = await import('../config/themes');
  const cosmeticsMod = await import('../config/cosmetics');
  const towersMod = await import('../config/towers');
  const rendererMod = await import('./towerRenderer');
  const poolsMod = await import('./pools');
  const progMod = await import('./progression');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  // 1. Full-Game Theme-Match & Zero-shadowBlur Audit across DOM/CSS Shell + Canvas Renderers
  const engineSrc = fs.readFileSync(path.join(root, 'src/engine/SwarmEngine.ts'), 'utf8');
  const towerRendSrc = fs.readFileSync(path.join(root, 'src/engine/towerRenderer.ts'), 'utf8');
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');

  // Verify zero executable ctx.shadowBlur assignments in entity/turret/canvas renderers
  assert.equal(/\.\s*shadowBlur\s*=/.test(engineSrc), false, 'SwarmEngine.ts must not use ctx.shadowBlur');
  assert.equal(/\.\s*shadowBlur\s*=/.test(towerRendSrc), false, 'towerRenderer.ts must not use ctx.shadowBlur');

  // Verify 1:1 viewport backdrop cache & drift-compensated frame pacing exist in SwarmEngine
  assert.equal(engineSrc.includes('ensureViewportBackdropCache'), true);
  assert.equal(engineSrc.includes('lastPacedFrameTime'), true);
  assert.equal(engineSrc.includes('resolveLiveCanvasThemePalette'), true);

  // Verify zero forbidden hardcoded dark fills / legacy dark trap bars in SwarmEngine.ts
  for (const forbidden of [
    'rgba(24, 24, 27',
    '#291a11',
    '#1a2e05',
    '#1e1b11',
    '#292211',
    '#151d26',
    '#0b1018',
  ]) {
    assert.equal(
      engineSrc.includes(forbidden),
      false,
      `SwarmEngine.ts must not contain hardcoded dark fill ${forbidden}`
    );
  }

  // Verify UI & Shell surfaces have zero hardcoded dark bg-black/border-black/undefined tokens or canvas backdrop-blur
  assert.equal(appSrc.includes('--sf-danger-bg'), false, 'App.tsx must not reference undefined --sf-danger-bg');
  assert.equal(appSrc.includes('bg-amber-950'), false, 'App.tsx must use theme tokens instead of bg-amber-950');
  const glassBarBlock = cssSrc.slice(
    cssSrc.indexOf('.sf-glass-bar {'),
    cssSrc.indexOf('}', cssSrc.indexOf('.sf-glass-bar {')) + 1
  );
  assert.equal(glassBarBlock.includes('backdrop-filter'), false, '.sf-glass-bar must not blur live canvas');

  const auditedUiFiles = [
    'src/App.tsx',
    'src/components/CosmeticsPanel.tsx',
    'src/components/TowerPreviewCanvas.tsx',
    'src/components/TowerGlyph.tsx',
    'src/components/TowerTray.tsx',
    'src/components/BarricadeSetupBar.tsx',
    'src/components/PreLevelSetupModal.tsx',
    'src/components/GameHud.tsx',
    'src/components/ResetProgressModal.tsx',
    'src/components/HighScoreModal.tsx',
    'src/components/EndModal.tsx',
    'src/components/NextWavePreview.tsx',
    'src/components/AvatarBadge.tsx',
    'src/components/EnemyGlyph.tsx',
    'src/components/SpeedDial.tsx',
    'src/components/TowerRadialWheel.tsx',
    'src/components/SupplyCrateRevealModal.tsx',
  ];
  for (const rel of auditedUiFiles) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.equal(/\bbg-black\//.test(src), false, `${rel} must not use raw bg-black/* scrims`);
    assert.equal(/\bborder-black\//.test(src), false, `${rel} must not use raw border-black/* borders`);
    assert.equal(/#0b1018/i.test(src), false, `${rel} must not hardcode #0b1018 dark canvas fill`);
  }

  // Verify all 12 themes resolve complete 2.5D canvas tokens without missing fields
  assert.equal(themesMod.THEME_LIST.length, 12);
  for (const theme of themesMod.THEME_LIST) {
    const resolved = themesMod.resolveLiveCanvasThemePalette(theme.id);
    for (const key of [
      'background',
      'roadOuter',
      'roadInner',
      'padHousing',
      'padRecess',
      'padStroke',
      'trapHousing',
      'trapRecess',
      'trapBlade',
      'contactShadow',
      'losShadow',
      'uiSurface',
      'uiText',
      'turretBase',
      'turretPlate',
    ] as const) {
      assert.ok(
        typeof resolved[key] === 'string' && resolved[key].length > 0,
        `Theme ${theme.id} missing resolved 2.5D canvas token ${key}`
      );
    }
  }

  // 2. Pluggable Customization Contracts: 4 Starter ColourSets, EffectSets & TurretSpritePack (Procedural + Atlas)
  const starterColourIds = cosmeticsMod.COLOUR_SETS.map((c) => c.id);
  assert.deepEqual(starterColourIds, [
    'theme-adaptive',
    'hazard-amber',
    'arctic-spec',
    'crimson-siege',
  ]);
  // Theme Adaptive automatically shifts turret base lightness between Light Mode ('daylight') and Dark Mode ('tactical-dark')
  const daylightAdaptive = cosmeticsMod.resolveColourSetPalette(
    'theme-adaptive',
    'daylight',
    '#f59e0b',
    '#fbbf24'
  );
  const darkAdaptive = cosmeticsMod.resolveColourSetPalette(
    'theme-adaptive',
    'tactical-dark',
    '#f59e0b',
    '#fbbf24'
  );
  assert.notEqual(daylightAdaptive.base, darkAdaptive.base);
  // Unknown ColourSet ID falls back safely to Theme Adaptive
  assert.equal(cosmeticsMod.getColourSetDef('non-existent-colour-set').id, 'theme-adaptive');

  // EffectSet registry & safe fallback
  for (const fxId of ['default', 'plasma-cyan', 'crimson-overload'] as const) {
    const fx = cosmeticsMod.getEffectSet(fxId);
    assert.equal(fx.id, fxId);
    assert.ok(fx.muzzleFlash.coreColor.length > 0);
    assert.ok(fx.casings.brassColor.length > 0);
    assert.ok(fx.steam.ventColor.length > 0);
  }
  assert.equal(cosmeticsMod.getEffectSet('unknown-fx-id').id, 'default');

  // TurretSpritePack registry + Atlas SpritePack helper contract
  assert.equal(rendererMod.getRegisteredTurretSpritePack('default').renderType, 'procedural');
  assert.equal(rendererMod.getRegisteredTurretSpritePack('carbon-ops').id, 'carbon-ops');
  assert.equal(rendererMod.getRegisteredTurretSpritePack('missing-pack-id').id, 'default');

  let atlasDrawCalls = 0;
  const fakeAtlasImg = { width: 256, height: 256 } as unknown as CanvasImageSource;
  const atlasPack = rendererMod.createAtlasTurretSpritePack({
    id: 'unit-test-atlas-v1',
    label: 'Unit Test Atlas Pack',
    version: '1.0.0',
    atlasMeta: {
      image: fakeAtlasImg,
      frames: {
        'vulcan:base': { x: 0, y: 0, w: 64, h: 64 },
        'vulcan:head:2': { x: 64, y: 0, w: 64, h: 64 },
      },
    },
  });
  assert.equal(atlasPack.renderType, 'atlas');
  rendererMod.registerTurretSpritePack(atlasPack);
  assert.equal(rendererMod.getRegisteredTurretSpritePack('unit-test-atlas-v1').id, 'unit-test-atlas-v1');
  assert.equal(cosmeticsMod.isTurretSpritePackId('unit-test-atlas-v1'), true);

  // 3. Offscreen Static 2.5D Base-Stamp Cache Keys, Theme Invalidation, Bounded Memory & All 16 Live Turrets Rigged
  const makeMock2dCtx = () =>
    ({
      save() {},
      restore() {},
      translate() {},
      rotate() {},
      scale() {},
      beginPath() {},
      closePath() {},
      moveTo() {},
      lineTo() {},
      arc() {},
      rect() {},
      roundRect() {},
      fill() {},
      stroke() {},
      fillRect() {},
      strokeRect() {},
      fillText() {},
      clip() {},
      setLineDash() {},
      drawImage(img: unknown) {
        if (img === fakeAtlasImg) atlasDrawCalls += 1;
      },
      createRadialGradient() {
        return { addColorStop() {} };
      },
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineDashOffset: 0,
      globalAlpha: 1,
      font: '',
      textAlign: 'center',
      textBaseline: 'middle',
    }) as unknown as CanvasRenderingContext2D;

  const keyDaylight = rendererMod.buildTowerBaseStampCacheKey({
    spritePackId: 'default',
    turretId: 'vulcan',
    inRunTier: 2,
    masteryTier: 1,
    colourSetId: 'theme-adaptive',
    themeId: 'daylight',
    dprBucket: 2,
  });
  const keyDark = rendererMod.buildTowerBaseStampCacheKey({
    spritePackId: 'default',
    turretId: 'vulcan',
    inRunTier: 2,
    masteryTier: 1,
    colourSetId: 'theme-adaptive',
    themeId: 'tactical-dark',
    dprBucket: 2,
  });
  const keyAmber = rendererMod.buildTowerBaseStampCacheKey({
    spritePackId: 'default',
    turretId: 'vulcan',
    inRunTier: 2,
    masteryTier: 1,
    colourSetId: 'hazard-amber',
    themeId: 'daylight',
    dprBucket: 2,
  });
  assert.notEqual(keyDaylight, keyDark, 'Base-stamp cache key must vary by themeId');
  assert.notEqual(keyDaylight, keyAmber, 'Base-stamp cache key must vary by colourSetId');

  // Verify offscreen stamp baking, atlas blitting, all 16 live turrets (tiers 0..3, low/high LOD), traps/pads, & 192-entry LRU cap
  const liveCombatTurrets = towersMod.TOWER_DEFS.filter((t) => t.placementType !== 'barricade');
  assert.equal(liveCombatTurrets.length, 16, 'Expected all 16 live combat turrets to be present');

  const prevDoc = (globalThis as { document?: unknown }).document;
  try {
    (globalThis as { document?: unknown }).document = {
      documentElement: { dataset: { theme: 'daylight' } },
      createElement(tag: string) {
        if (tag === 'canvas') {
          return {
            width: 64,
            height: 64,
            getContext: () => makeMock2dCtx(),
          };
        }
        return {};
      },
    };

    rendererMod.clearTowerStampCache();
    assert.equal(rendererMod.getTowerStampCacheStats().size, 0);

    const ctx = makeMock2dCtx();

    // Test Atlas SpritePack blitting both base stamp and tier-2 head frame
    rendererMod.renderTowerSilhouette(ctx, {
      x: 50,
      y: 50,
      towerId: 'vulcan',
      perkRank: 2,
      angle: 0.5,
      recoil: 0.4,
      visualTime: 1.2,
      spritePackId: 'unit-test-atlas-v1',
      colourSetId: 'hazard-amber',
      themeId: 'daylight',
    });
    assert.equal(atlasDrawCalls, 2, 'Atlas TurretSpritePack must blit base frame + tier head frame');

    // Render every live turret across tiers 0..3 and both LODs ('low' & 'high') with barrelHeat & masteryLevel
    for (const t of towersMod.TOWER_DEFS) {
      for (const tier of [0, 1, 2, 3] as const) {
        for (const lod of ['low', 'high'] as const) {
          rendererMod.renderTowerSilhouette(ctx, {
            x: 100,
            y: 100,
            towerId: t.id,
            perkRank: tier,
            trackRanks: { damage: 1 + tier, fireRate: 1 + tier, coreStat: 1 + tier, uniquePerk: tier },
            angle: 0.75,
            recoil: 0.5,
            spinPhase: 1.8,
            chargeLevel: 0.85,
            barrelHeat: 0.9,
            muzzleFlash: 0.6,
            firing: true,
            masteryLevel: tier * 6,
            lod,
            visualTime: 2.5,
            colourSetId: 'theme-adaptive',
            effectPackId: 'plasma-cyan',
            themeId: 'daylight',
          });
        }
      }
    }

    // Render 2.5D empty trap pads, spike strips (retracted + deployed), and slime strips across themes
    const mockEdge = {
      ax: 100,
      ay: 100,
      bx: 160,
      by: 100,
      length: 60,
      ux: 1,
      uy: 0,
      nx: 0,
      ny: 1,
    };
    for (const thId of ['daylight', 'tactical-dark', 'solar-paper', 'amber-crt'] as const) {
      const pal = themesMod.resolveLiveCanvasThemePalette(thId);
      const cs = cosmeticsMod.resolveColourSetPalette('theme-adaptive', thId, '#f59e0b', '#fbbf24');
      rendererMod.renderEmptyTrapPad25D(ctx, {
        isSnapped: false,
        isRejected: false,
        pulse: 0.5,
        colourSet: cs,
        canvasTheme: pal,
      });
      rendererMod.renderLaneSpikeStrip25D(ctx, mockEdge, 2, 0.85, cs, pal);
      rendererMod.renderLaneSlimeStrip25D(ctx, mockEdge, 2, 3.1, cs, pal);
    }

    // Push > 220 distinct combinations into baseStampCache and confirm strict MAX_BASE_STAMP_CACHE_ENTRIES (192) bound
    for (const th of themesMod.THEME_LIST) {
      for (const cs of cosmeticsMod.COLOUR_SETS) {
        for (const t of liveCombatTurrets.slice(0, 6)) {
          rendererMod.renderTowerSilhouette(ctx, {
            x: 0,
            y: 0,
            towerId: t.id,
            perkRank: 1,
            angle: 0,
            visualTime: 0,
            colourSetId: cs.id,
            themeId: th.id,
          });
        }
      }
    }
    const statsAfterFlood = rendererMod.getTowerStampCacheStats();
    assert.ok(
      statsAfterFlood.size <= rendererMod.MAX_BASE_STAMP_CACHE_ENTRIES,
      `Stamp cache size ${statsAfterFlood.size} exceeded cap ${rendererMod.MAX_BASE_STAMP_CACHE_ENTRIES}`
    );
    assert.equal(statsAfterFlood.size, rendererMod.MAX_BASE_STAMP_CACHE_ENTRIES);

    rendererMod.clearTowerStampCache();
    assert.equal(rendererMod.getTowerStampCacheStats().size, 0);
  } finally {
    if (prevDoc === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document?: unknown }).document = prevDoc;
    }
    rendererMod.clearTowerStampCache();
  }

  // 4. Dynamic Barrel Heat Climb, Exponential Cooldown Clamping & Cryo Sub-Zero Frost Shift
  const vulcanVis = rendererMod.createDefaultTurretVisualRuntime();
  for (let i = 0; i < 30; i++) {
    const res = rendererMod.stepTurretVisualState(vulcanVis, {
      archetype: 'kinetic',
      dt: 0.05,
      firedThisStep: true,
      firingContinuous: false,
      cooldown: 0.05,
      fireInterval: 0.1,
    });
    assert.equal(res.isColdFrost, false);
  }
  assert.equal(vulcanVis.barrelHeat, 1, 'Sustained firing must clamp barrelHeat cleanly at 1.0');
  assert.ok(vulcanVis.spinSpeed > 10, 'Rotary vulcan barrel must spin up during sustained fire');

  let emittedCooldownWisp = false;
  let prevHeat = vulcanVis.barrelHeat;
  for (let i = 0; i < 40; i++) {
    const res = rendererMod.stepTurretVisualState(vulcanVis, {
      archetype: 'kinetic',
      dt: 0.1,
      firedThisStep: false,
      firingContinuous: false,
      cooldown: 0,
      fireInterval: 0.1,
    });
    if (res.emitVentWisp) emittedCooldownWisp = true;
    assert.ok(vulcanVis.barrelHeat <= prevHeat, 'Cooldown barrelHeat must decay monotonically');
    assert.ok(vulcanVis.barrelHeat >= 0 && vulcanVis.barrelHeat <= 1);
    prevHeat = vulcanVis.barrelHeat;
  }
  assert.equal(emittedCooldownWisp, true, 'High-heat turret cooldown must emit heat-vent steam wisps');
  assert.ok(vulcanVis.barrelHeat < 0.05, 'Exponential decay must cool turret back toward 0');

  const cryoVis = rendererMod.createDefaultTurretVisualRuntime();
  const cryoStep = rendererMod.stepTurretVisualState(cryoVis, {
    archetype: 'cryo',
    dt: 0.05,
    firedThisStep: true,
    firingContinuous: false,
    cooldown: 0.5,
    fireInterval: 0.8,
  });
  assert.equal(cryoStep.isColdFrost, true);
  const cryoFrostGlow = rendererMod.resolveBarrelHeatColor('cryo', 0.95, daylightAdaptive);
  const vulcanFireGlow = rendererMod.resolveBarrelHeatColor('kinetic', 0.95, daylightAdaptive);
  assert.notEqual(cryoFrostGlow, vulcanFireGlow, 'Cryo must use sub-zero frost glow instead of fire-red heat');

  // 5. SF1: Save Code & Migration Backwards Compatibility for New colourSet Field
  const customSave = progMod.updateCosmeticsInSave(progMod.createDefaultSave(), {
    turretPack: 'carbon-ops',
    colourSet: 'crimson-siege',
    effectPack: 'plasma-cyan',
    enemyPack: 'cyber-swarm',
  });
  const exportedSf1 = progMod.exportSaveCode(customSave);
  assert.equal(exportedSf1.startsWith('SF1:'), true);
  const importedSf1 = progMod.importSaveCode(exportedSf1);
  assert.equal(importedSf1.ok, true);
  if (importedSf1.ok) {
    assert.equal(importedSf1.save.cosmetics?.colourSet, 'crimson-siege');
    assert.equal(importedSf1.save.cosmetics?.turretPack, 'carbon-ops');
    assert.equal(importedSf1.save.cosmetics?.effectPack, 'plasma-cyan');
  }

  // Legacy save object missing colourSet migrates cleanly to 'theme-adaptive'
  const legacyRawSave = {
    ...progMod.createDefaultSave(),
    cosmetics: {
      turretPack: 'carbon-ops',
      effectPack: 'crimson-overload',
      enemyPack: 'default',
    },
  };
  const migratedLegacy = progMod.migrateSaveData(legacyRawSave);
  assert.equal(migratedLegacy.cosmetics?.colourSet, 'theme-adaptive');
  assert.equal(migratedLegacy.cosmetics?.turretPack, 'carbon-ops');
  assert.equal(migratedLegacy.cosmetics?.effectPack, 'crimson-overload');

  // 6. Pooled VFX Particle Caps (Casings, Heat-Vent Steam Wisps & Impact Chips)
  const pPool = new poolsMod.ParticlePool();
  for (let i = 0; i < 260; i++) {
    pPool.spawn(poolsMod.PARTICLE_CASING, 0, 0, 10, -10, 0.4, 2, 0);
    pPool.spawn(poolsMod.PARTICLE_STEAM, 0, 0, 0, -12, 0.5, 3, 2);
    pPool.spawn(poolsMod.PARTICLE_CHIP, 0, 0, 15, 15, 0.3, 2, 1);
  }
  assert.equal(pPool.countActiveByKind(poolsMod.PARTICLE_CASING), poolsMod.PARTICLE_CASING_CAP);
  assert.equal(pPool.countActiveByKind(poolsMod.PARTICLE_STEAM), poolsMod.PARTICLE_STEAM_CAP);
  assert.equal(pPool.countActiveByKind(poolsMod.PARTICLE_CHIP), poolsMod.PARTICLE_CHIP_CAP);

  pPool.step(1.0);
  assert.equal(pPool.countActiveByKind(poolsMod.PARTICLE_CASING), 0);
  assert.equal(pPool.countActiveByKind(poolsMod.PARTICLE_STEAM), 0);
  assert.equal(pPool.countActiveByKind(poolsMod.PARTICLE_CHIP), 0);
  assert.equal(pPool.activeCount, 0);

  // 7. v0.17.1-alpha Version Entry & Blue Changelog Highlights (`Graphics`, `Themes`, `Performance`, `Cosmetics`)
  const v171 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.17.1-alpha')!;
  assert.ok(v171, 'Expected v0.17.1-alpha entry in CHANGELOG');
  const segs171 = v171.changes.flatMap((line) =>
    changelogMod.parseChangelogHighlightSegments(line)
  );
  assert.equal(
    segs171.some((s) => s.tone === 'combat'),
    false,
    'v0.17.1-alpha visual overhaul changelog must not highlight stray combat keywords in red'
  );
  const blueWords171 = new Set(
    segs171.filter((s) => s.tone === 'system').map((s) => s.text)
  );
  for (const kw of ['Graphics', 'Themes', 'Performance', 'Cosmetics']) {
    assert.equal(blueWords171.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.17.2-alpha Smooth 60 FPS Crate Reel, Clamped Roulette Slowdown & Fades, Full-Bleed T1–T5 Spotlights & Celebratory Victory Panel', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const reelMod = await import('../config/crateReel');
  const cuesMod = await import('../config/crateAudio');
  const victoryMod = await import('../config/victoryCelebration');
  const changelogMod = await import('../config/changelog');
  const root = path.resolve(process.cwd());

  const crateReelSrc = fs.readFileSync(path.join(root, 'src/config/crateReel.ts'), 'utf8');
  const revealSrc = fs.readFileSync(
    path.join(root, 'src/components/SupplyCrateRevealModal.tsx'),
    'utf8'
  );
  const reelStripSrc = fs.readFileSync(
    path.join(root, 'src/components/CrateReelStrip.tsx'),
    'utf8'
  );
  const crate3dSrc = fs.readFileSync(
    path.join(root, 'src/components/IndustrialCrate3D.tsx'),
    'utf8'
  );
  const endModalSrc = fs.readFileSync(
    path.join(root, 'src/components/EndModal.tsx'),
    'utf8'
  );
  const audioSrc = fs.readFileSync(path.join(root, 'src/engine/audio.ts'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');

  // 1. Zero MP3 Envelope / Beat-Tick Coupling on Crate Reel & Zero React setState During Spin
  assert.equal(
    crateReelSrc.includes('crateAudioEnvelopes'),
    false,
    'crateReel.ts must be completely decoupled from crateAudioEnvelopes.ts'
  );
  assert.equal(
    revealSrc.includes('ROULETTE_BEAT_TICKS_MS'),
    false,
    'SupplyCrateRevealModal must not drive reel from ROULETTE_BEAT_TICKS_MS'
  );
  assert.equal(
    revealSrc.includes("sampleCrateAudioEnvelope('roulette'"),
    false,
    'SupplyCrateRevealModal must not sample roulette MP3 envelope'
  );
  // Inside `if (stage === 'roulette')` up to `if (tNorm >= 1)`, zero React setState calls fire
  const rouletteBlockStart = revealSrc.indexOf("if (stage === 'roulette')");
  const rouletteLockStart = revealSrc.indexOf('if (tNorm >= 1)', rouletteBlockStart);
  assert.ok(rouletteBlockStart > 0 && rouletteLockStart > rouletteBlockStart);
  const hotRouletteLoopSlice = revealSrc.slice(rouletteBlockStart, rouletteLockStart);
  assert.equal(
    /(?<![.?])\bset[A-Z][A-Za-z0-9_]*\(/.test(hotRouletteLoopSlice),
    false,
    'Hot 60fps stage === roulette loop must not trigger React setState calls'
  );
  assert.equal(
    /getBoundingClientRect|offsetWidth|clientWidth/.test(hotRouletteLoopSlice),
    false,
    'Hot 60fps stage === roulette loop must perform zero DOM layout reads'
  );

  // 2. Continuous Easing Curve Strict Monotonicity & Velocity Decay
  const testStrip = reelMod.generateCrateRouletteStrip({ winningTierId: 't5' });
  let prevProgress = reelMod.computeReelDecelProgress(0);
  let prevUnits = reelMod.computeReelSlotUnitsAtTime(testStrip, 0, 0.62);
  let prevVel = reelMod.computeReelVelocityNorm(0);
  assert.equal(prevProgress, 0);
  assert.equal(prevUnits, testStrip.startIndex);
  assert.equal(prevVel, 1);

  const steps = 500;
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const prog = reelMod.computeReelDecelProgress(u);
    const units = reelMod.computeReelSlotUnitsAtTime(
      testStrip,
      u * testStrip.durationMs,
      0.62
    );
    const vel = reelMod.computeReelVelocityNorm(u);
    assert.ok(prog > prevProgress, `Easing progress not strictly monotonic at step ${i}`);
    assert.ok(units > prevUnits, `Slot units not strictly monotonic at step ${i}`);
    assert.ok(vel < prevVel, `Velocity not strictly decelerating at step ${i}`);
    prevProgress = prog;
    prevUnits = units;
    prevVel = vel;
  }
  assert.equal(reelMod.computeReelDecelProgress(1), 1);
  assert.equal(reelMod.computeReelVelocityNorm(1), 0);

  // 3. Conservative `crate_roulette.mp3` Playback Rate Clamp (`1.00x -> 0.66x`, NEVER `< 0.60x`) & Clean Fades
  let prevRate = reelMod.computeReelPlaybackRate(0);
  assert.equal(prevRate, 1.0);
  for (let i = 1; i <= 100; i++) {
    const r = reelMod.computeReelPlaybackRate(i / 100);
    assert.ok(r <= prevRate, 'playbackRate must decelerate monotonically');
    assert.ok(
      r >= 0.6 && r <= 1.0,
      `playbackRate ${r} violated [0.60, 1.00] clamp bounds`
    );
    prevRate = r;
  }
  assert.equal(reelMod.computeReelPlaybackRate(-5), 1.0);
  assert.equal(reelMod.computeReelPlaybackRate(5), 0.66);
  assert.ok(reelMod.computeReelPlaybackRate(NaN) >= 0.6);

  // Spin-start fade-in (90ms), steady mid-spin (1.0), and tail fade-out (520ms) reaching exact 0 at lock-in
  const dur = reelMod.CRATE_REEL_FIXED_DURATION_MS;
  assert.equal(reelMod.computeReelAudioGainEnvelope(0, dur), 0);
  assert.ok(
    reelMod.computeReelAudioGainEnvelope(45, dur) > 0.35 &&
      reelMod.computeReelAudioGainEnvelope(45, dur) < 0.65,
    'Mid-fade-in (45ms of 90ms) should sit around ~0.5 gain'
  );
  assert.equal(reelMod.computeReelAudioGainEnvelope(150, dur), 1);
  assert.equal(reelMod.computeReelAudioGainEnvelope(2500, dur), 1);
  assert.ok(
    reelMod.computeReelAudioGainEnvelope(dur - 260, dur) > 0.35 &&
      reelMod.computeReelAudioGainEnvelope(dur - 260, dur) < 0.65,
    'Mid-tail-fade-out (260ms before stop) should sit around ~0.5 gain'
  );
  assert.equal(reelMod.computeReelAudioGainEnvelope(dur, dur), 0);
  assert.equal(reelMod.CRATE_REEL_AUDIO_SKIP_FADE_MS, 80);
  assert.equal(audioSrc.includes('preservesPitch = false'), true);
  assert.equal(
    revealSrc.includes('audio.stopAllCrateAudio(CRATE_REEL_AUDIO_SKIP_FADE_MS)'),
    true,
    'SKIP >> must ramp crate audio down smoothly over ~80ms to prevent clicks'
  );

  // 4. Full-Bleed Edge Fades (`px-0`, `--sf-crate-stage-edge`) & Tiered T1–T5 GPU Volumetric Spotlights
  assert.equal(
    revealSrc.includes('py-3 sm:py-4 px-0'),
    true,
    'Crate reveal popup frame must use px-0 so reel viewport runs full-bleed edge-to-edge'
  );
  assert.equal(reelStripSrc.includes('data-testid="crate-reel-edge-fade"'), true);
  assert.equal(cssSrc.includes('--sf-crate-stage-edge:'), true);

  // Zero `filter: blur()` or `shadowBlur` in reel/spotlight components & CSS
  for (const [label, src] of [
    ['CrateReelStrip.tsx', reelStripSrc],
    ['IndustrialCrate3D.tsx', crate3dSrc],
    ['SupplyCrateRevealModal.tsx', revealSrc],
  ] as const) {
    assert.equal(/filter\s*:\s*blur/i.test(src), false, `${label} must not use filter: blur()`);
    assert.equal(/shadowBlur/.test(src), false, `${label} must not use shadowBlur`);
  }
  const crateCssRegion = cssSrc.slice(cssSrc.indexOf('.sf-crate-bezel-scrim'));
  assert.equal(
    /filter\s*:\s*blur/i.test(crateCssRegion),
    false,
    'Crate/Victory CSS must not use filter: blur()'
  );

  const p1 = cuesMod.getTierSpotlightProfile('t1');
  const p2 = cuesMod.getTierSpotlightProfile('t2');
  const p3 = cuesMod.getTierSpotlightProfile('t3');
  const p4 = cuesMod.getTierSpotlightProfile('t4');
  const p5 = cuesMod.getTierSpotlightProfile('t5');
  assert.ok(
    p1.peakBeamOpacity < p2.peakBeamOpacity &&
      p2.peakBeamOpacity < p3.peakBeamOpacity &&
      p3.peakBeamOpacity < p4.peakBeamOpacity &&
      p4.peakBeamOpacity < p5.peakBeamOpacity,
    'T1 -> T5 peak spotlight beam opacity must escalate strictly'
  );
  assert.equal(p1.showDustMotes, false);
  assert.equal(p2.showDustMotes, false);
  assert.equal(p3.showDustMotes, false);
  assert.equal(p4.showDustMotes, true);
  assert.equal(p5.showDustMotes, true);
  assert.equal(p4.showMythicHalo, false);
  assert.equal(p5.showMythicHalo, true);
  assert.equal(cuesMod.getTierSpotlightSpecs('t1').length, 1);
  assert.equal(cuesMod.getTierSpotlightSpecs('t2').length, 1);
  assert.equal(cuesMod.getTierSpotlightSpecs('t3').length, 3);
  assert.equal(cuesMod.getTierSpotlightSpecs('t4').length, 5);
  assert.equal(cuesMod.getTierSpotlightSpecs('t5').length, 7);

  // 5. Decluttered Victory Panel & Idempotent Reward Choreography
  assert.equal(endModalSrc.includes('data-testid="victory-heading"'), true);
  assert.equal(endModalSrc.includes('data-testid="victory-reward-stage"'), true);
  assert.equal(endModalSrc.includes('data-testid="victory-star-counter-pill"'), true);
  assert.equal(endModalSrc.includes('data-testid="victory-biomass-pill"'), true);
  assert.equal(endModalSrc.includes('data-testid="victory-high-score-banner"'), true);
  assert.equal(endModalSrc.includes('data-testid="victory-match-stats-toggle"'), true);
  assert.equal(endModalSrc.includes('const [matchStatsOpen, setMatchStatsOpen] = useState(false);'), true);
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(endModalSrc), false, 'EndModal.tsx must not hardcode hex colors');

  // High Score detection fires ONLY on victorious genuine Personal Best runs
  assert.equal(
    victoryMod.shouldShowHighScoreCelebration({
      victory: true,
      isPersonalBest: true,
      biomassEarned: 420,
    }),
    true
  );
  assert.equal(
    victoryMod.shouldShowHighScoreCelebration({
      victory: true,
      isPersonalBest: false,
      biomassEarned: 420,
    }),
    false
  );
  assert.equal(
    victoryMod.shouldShowHighScoreCelebration({
      victory: false,
      isPersonalBest: true,
      biomassEarned: 420,
    }),
    false
  );

  // Sequential Star flights (`140ms` stagger, `C5 -> E5 -> G5`), Biomass tick-up & single-fire chimes
  const pbOutcome = {
    victory: true,
    isPersonalBest: true,
    biomassEarned: 600,
    biomassBankAfter: 1600,
    newStarsCount: 3,
    starsEarnedThisRun: {
      normalClear: true,
      perfectHp: true,
      speedClear: true,
      hardcoreClear: false,
      endlessStar: false,
    },
  };
  const ctrl = victoryMod.createVictoryCelebrationController(pbOutcome, {
    includeStars: true,
    reducedMotion: false,
  });
  assert.equal(ctrl.earnedStars.length, 3);
  assert.equal(
    ctrl.earnedStars[1].launchAtMs - ctrl.earnedStars[0].launchAtMs,
    victoryMod.VICTORY_STAR_STAGGER_MS
  );
  assert.ok(
    ctrl.earnedStars[0].chimeHz < ctrl.earnedStars[1].chimeHz &&
      ctrl.earnedStars[1].chimeHz < ctrl.earnedStars[2].chimeHz,
    'Star harmonic chimes must escalate in pitch (C5 -> E5 -> G5)'
  );

  let totalStarLandEvents = 0;
  let totalBioLockEvents = 0;
  let totalHsChordEvents = 0;
  for (let ms = 0; ms <= ctrl.totalDurationMs + 100; ms += 20) {
    const f = ctrl.sample(ms);
    totalStarLandEvents += f.newlyLandedStarIndices.length;
    if (f.biomassJustLocked) totalBioLockEvents += 1;
    if (f.highScoreChordJustFired) totalHsChordEvents += 1;
  }
  assert.equal(totalStarLandEvents, 3, 'Each earned Star must land and chime exactly once');
  assert.equal(totalBioLockEvents, 1, 'Biomass lock-in chime must fire exactly once');
  assert.equal(totalHsChordEvents, 1, 'High Score chord must fire exactly once on PB run');

  // Tap-to-skip idempotency (mid-flight skip + 10 repeated skips = exact final totals, zero double-grant)
  const skipCtrl = victoryMod.createVictoryCelebrationController(pbOutcome, {
    includeStars: true,
    reducedMotion: false,
  });
  const midFrame = skipCtrl.sample(250);
  assert.equal(midFrame.settled, false);
  assert.ok(midFrame.displayedBiomassEarned < 600);

  for (let attempt = 0; attempt < 10; attempt++) {
    const settled = skipCtrl.skip();
    assert.equal(settled.settled, true);
    assert.equal(settled.landedStarCount, 3);
    assert.equal(settled.displayedBiomassEarned, 600);
    assert.equal(settled.displayedBiomassBank, 1600);
    assert.equal(settled.newlyLandedStarIndices.length, 0);
    assert.equal(settled.biomassJustLocked, false);
    assert.equal(settled.highScoreChordJustFired, false);
  }
  const postSkipSample = skipCtrl.sample(500);
  assert.equal(postSkipSample.settled, true);
  assert.equal(postSkipSample.displayedBiomassEarned, 600);
  assert.equal(postSkipSample.displayedBiomassBank, 1600);

  // Non-PB run never fires High Score banner or chord
  const nonPbCtrl = victoryMod.createVictoryCelebrationController(
    { ...pbOutcome, isPersonalBest: false },
    { includeStars: true, reducedMotion: false }
  );
  assert.equal(nonPbCtrl.showHighScoreBanner, false);
  for (let ms = 0; ms <= nonPbCtrl.totalDurationMs + 60; ms += 40) {
    const f = nonPbCtrl.sample(ms);
    assert.equal(f.showHighScoreBanner, false);
    assert.equal(f.highScoreBannerRevealed, false);
    assert.equal(f.highScoreChordJustFired, false);
  }

  // 6. v0.17.2-alpha Changelog Highlights (`Supply Crates`, `UI`, `Audio`, `Performance`)
  const v172 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.17.2-alpha');
  assert.ok(v172, 'Expected v0.17.2-alpha changelog entry');
  const segs172 = v172.changes.flatMap((line) =>
    changelogMod.parseChangelogHighlightSegments(line)
  );
  assert.equal(
    segs172.some((s) => s.tone === 'combat'),
    false,
    'v0.17.2-alpha changelog must not highlight stray combat keywords in red'
  );
  const blueWords172 = new Set(
    segs172.filter((s) => s.tone === 'system').map((s) => s.text)
  );
  for (const kw of ['Supply Crates', 'UI', 'Audio', 'Performance']) {
    assert.equal(blueWords172.has(kw), true, `Missing blue highlight for "${kw}"`);
  }
});

test('v0.17.3-alpha Pass 2 Visual Overhaul: Pluggable EnemySpritePack, 2.5D Enemy/Boss Rigs, Stamp Cache, Crowd LOD, Status Clamping & Capped Death Pools', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const cosmeticsMod = await import('../config/cosmetics');
  const enemiesMod = await import('../config/enemies');
  const themesMod = await import('../config/themes');
  const changelogMod = await import('../config/changelog');
  const poolsMod = await import('./pools');
  const progressionMod = await import('./progression');
  const enemyRendererMod = await import('./enemyRenderer');

  const root = path.resolve(process.cwd());

  // 1. Zero per-frame ctx.shadowBlur across enemyRenderer.ts and SwarmEngine.ts
  for (const rel of ['src/engine/enemyRenderer.ts', 'src/engine/SwarmEngine.ts']) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.equal(
      /\.\s*shadowBlur\s*=/.test(src),
      false,
      `${rel} must never use per-frame ctx.shadowBlur`
    );
  }

  // Roster guardrail: exact 27 live enemy & boss archetypes (12 standard/specialist + 11 primary bosses + 4 fracture sub-bosses)
  assert.equal(enemiesMod.ENEMY_DEFS.length, 27);
  assert.equal(enemiesMod.BOSS_ARCHETYPES.length, 11);

  // 2. Pluggable EnemySpritePack Registry, Safe Fallback & Atlas Pack Helper
  assert.equal(
    enemyRendererMod.getRegisteredEnemySpritePack('default').renderType,
    'procedural'
  );
  assert.equal(
    enemyRendererMod.getRegisteredEnemySpritePack('cyber-swarm').id,
    'cyber-swarm'
  );
  assert.equal(
    enemyRendererMod.getRegisteredEnemySpritePack('non-existent-enemy-pack').id,
    'default'
  );

  let atlasDraws = 0;
  const fakeEnemyAtlas = { width: 256, height: 256 } as unknown as CanvasImageSource;
  const customAtlasEnemyPack = enemyRendererMod.createAtlasEnemySpritePack({
    id: 'test-enemy-atlas-v1',
    label: 'Test Enemy Atlas Pack',
    version: '1.0.0',
    atlasMeta: {
      image: fakeEnemyAtlas,
      frames: {
        'shambler:shadow': { x: 0, y: 0, w: 32, h: 32 },
        'shambler:body': { x: 32, y: 0, w: 32, h: 32 },
        'shambler:walk:1': { x: 64, y: 0, w: 32, h: 32 },
      },
    },
  });
  assert.equal(customAtlasEnemyPack.renderType, 'atlas');
  enemyRendererMod.registerEnemySpritePack(customAtlasEnemyPack);
  assert.equal(
    enemyRendererMod.getRegisteredEnemySpritePack('test-enemy-atlas-v1').id,
    'test-enemy-atlas-v1'
  );
  assert.equal(cosmeticsMod.isEnemySpritePackId('test-enemy-atlas-v1'), true);

  // 3. Cache-Key Invalidation with themeId, spritePackId, enemyId, colourSetId & dprBucket + Bounded LRU
  const kDaylight = enemyRendererMod.buildEnemyStampCacheKey({
    spritePackId: 'default',
    enemyId: 'armored_brute',
    layer: 'chassis',
    themeId: 'daylight',
    colourSetId: 'theme-adaptive',
    dprBucket: 2,
  });
  const kDark = enemyRendererMod.buildEnemyStampCacheKey({
    spritePackId: 'default',
    enemyId: 'armored_brute',
    layer: 'chassis',
    themeId: 'tactical-dark',
    colourSetId: 'theme-adaptive',
    dprBucket: 2,
  });
  const kCyber = enemyRendererMod.buildEnemyStampCacheKey({
    spritePackId: 'cyber-swarm',
    enemyId: 'armored_brute',
    layer: 'chassis',
    themeId: 'daylight',
    colourSetId: 'theme-adaptive',
    dprBucket: 2,
  });
  const kDpr1 = enemyRendererMod.buildEnemyStampCacheKey({
    spritePackId: 'default',
    enemyId: 'armored_brute',
    layer: 'chassis',
    themeId: 'daylight',
    colourSetId: 'theme-adaptive',
    dprBucket: 1,
  });
  assert.notEqual(kDaylight, kDark, 'Enemy stamp cache key must vary with themeId');
  assert.notEqual(kDaylight, kCyber, 'Enemy stamp cache key must vary with spritePackId');
  assert.notEqual(kDaylight, kDpr1, 'Enemy stamp cache key must vary with dprBucket');

  // 4. Zoom & Crowd LOD Threshold Switching
  assert.equal(
    enemyRendererMod.computeEnemyLodTier({
      isBoss: false,
      radius: 5.2,
      cameraZoom: 1.0,
      activeEnemyCount: 20,
    }),
    'high'
  );
  assert.equal(
    enemyRendererMod.computeEnemyLodTier({
      isBoss: false,
      radius: 5.2,
      cameraZoom: 1.0,
      activeEnemyCount: 75,
    }),
    'low',
    'Dense 75-enemy crowd must switch standard swarmers to low LOD'
  );
  assert.equal(
    enemyRendererMod.computeEnemyLodTier({
      isBoss: false,
      radius: 5.2,
      cameraZoom: 0.7,
      activeEnemyCount: 10,
    }),
    'low',
    'Zoomed-out camera must switch standard swarmers to low LOD'
  );
  assert.equal(
    enemyRendererMod.computeEnemyLodTier({
      isBoss: false,
      radius: 9.2,
      cameraZoom: 1.0,
      activeEnemyCount: 70,
    }),
    'high',
    'Heavy brutes retain high LOD at 70 crowd while < 85 specialist threshold'
  );
  assert.equal(
    enemyRendererMod.computeEnemyLodTier({
      isBoss: false,
      radius: 9.2,
      cameraZoom: 1.0,
      activeEnemyCount: 95,
    }),
    'low'
  );
  assert.equal(
    enemyRendererMod.computeEnemyLodTier({
      isBoss: true,
      radius: 15.5,
      cameraZoom: 0.85,
      activeEnemyCount: 120,
    }),
    'high',
    'Bosses retain articulated high LOD inside 120-enemy dense swarms'
  );

  // 5. Status Visual Clamping & Armor Integrity Degradation
  const clamped = enemyRendererMod.clampEnemyStatusSnapshot({
    burnTimer: 999,
    slowTimer: 4,
    slowFactor: 2.5,
    acidTimer: -5,
    shredTimer: 3,
    shredAmount: Number.NaN,
    stunTimer: 2,
    empSilenceTimer: 1.5,
    rallyTimer: 1,
    markTimer: 1,
    burrowed: 1,
    bioShieldHp: 900,
    bioShieldMaxHp: 650,
  });
  assert.ok(clamped.burn >= 0 && clamped.burn <= 1);
  assert.equal(clamped.cryo, 1);
  assert.equal(clamped.acid, 0);
  assert.ok(clamped.shred >= 0 && clamped.shred <= 1);
  assert.equal(clamped.stun, 1);
  assert.equal(clamped.empSilenced, true);
  assert.equal(clamped.rallied, true);
  assert.equal(clamped.marked, true);
  assert.equal(clamped.burrowed, true);
  assert.equal(clamped.shieldRatio, 1);

  assert.equal(enemyRendererMod.computeEnemyArmorIntegrity(0.4, 0), 1);
  assert.ok(
    Math.abs(enemyRendererMod.computeEnemyArmorIntegrity(0.4, 0.2) - 0.5) < 1e-6
  );
  assert.equal(enemyRendererMod.computeEnemyArmorIntegrity(0.4, 0.9), 0);
  assert.equal(enemyRendererMod.computeEnemyArmorIntegrity(0, 0.3), 0);

  // 6. Render All 15 Live Enemies & Bosses Across Light/Dark/Cosmetics Themes, LODs & Batched Pool
  const makeMockCtx = () =>
    ({
      save() {},
      restore() {},
      translate() {},
      rotate() {},
      scale() {},
      beginPath() {},
      closePath() {},
      moveTo() {},
      lineTo() {},
      quadraticCurveTo() {},
      arc() {},
      rect() {},
      fill() {},
      stroke() {},
      fillRect() {},
      strokeRect() {},
      setLineDash() {},
      drawImage(img: unknown) {
        if (img === fakeEnemyAtlas) atlasDraws += 1;
      },
      createRadialGradient() {
        return { addColorStop() {} };
      },
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineJoin: 'round',
      lineCap: 'round',
      globalAlpha: 1,
    }) as unknown as CanvasRenderingContext2D;

  const prevDoc = (globalThis as { document?: unknown }).document;
  try {
    (globalThis as { document?: unknown }).document = {
      documentElement: { dataset: { theme: 'daylight' } },
      createElement(tag: string) {
        if (tag === 'canvas') {
          return {
            width: 64,
            height: 64,
            getContext: () => makeMockCtx(),
          };
        }
        return {};
      },
    };

    enemyRendererMod.clearEnemyStampCache();
    const ctx = makeMockCtx();

    // Test Atlas pack blitting
    enemyRendererMod.renderEnemyUnit(ctx, {
      x: 40,
      y: 40,
      enemyId: 'shambler',
      heading: 0.4,
      stridePhase: 1.2,
      visualTime: 1.0,
      enemyPackId: 'test-enemy-atlas-v1',
      themeId: 'daylight',
    });
    assert.ok(atlasDraws >= 1, 'Atlas EnemySpritePack must blit authored atlas frames');

    // Render every live enemy & boss across 4 themes and both LODs + Verify bounded 192-entry cache cap
    for (const themeId of ['daylight', 'tactical-dark', 'amber-crt', 'crimson-forge'] as const) {
      for (const packId of ['default', 'cyber-swarm'] as const) {
        for (const def of enemiesMod.ENEMY_DEFS) {
          for (const lod of ['low', 'high'] as const) {
            enemyRendererMod.renderEnemyUnit(ctx, {
              x: 100,
              y: 100,
              enemyId: def.id,
              heading: 0.75,
              stridePhase: 2.1,
              hpRatio: 0.62,
              baseArmor: def.armor,
              armorRatio: 0.5,
              hitFlash: 0.4,
              visualTime: 2.5,
              lod,
              themeId,
              enemyPackId: packId,
              statuses: {
                burn: 0.7,
                cryo: 0.6,
                acid: 0.8,
                shred: 0.65,
                stun: 0.5,
                empSilenced: def.id === 'signal_jammer',
                burrowed: def.id === 'tunnel_burrower' && lod === 'low',
                shieldRatio: def.isBoss || def.id === 'siphon_leech' ? 0.8 : 0,
              },
            });
          }
        }
      }
    }
    const cacheStats = enemyRendererMod.getEnemyStampCacheStats();
    assert.ok(cacheStats.size > 0);
    assert.ok(
      cacheStats.size <= enemyRendererMod.MAX_ENEMY_STAMP_CACHE_ENTRIES,
      `Enemy stamp cache (${cacheStats.size}) must stay within ${enemyRendererMod.MAX_ENEMY_STAMP_CACHE_ENTRIES} LRU cap`
    );

    // Batched zero-GC SoA pool rendering smoke check (90 mixed swarm + 3 bosses)
    const testPool = new poolsMod.EnemyPool(256);
    for (let i = 0; i < 90; i++) {
      const idx = testPool.allocate();
      const def = enemiesMod.ENEMY_BY_CODE[i % enemiesMod.ENEMY_BY_CODE.length];
      testPool.type[idx] = def.code;
      testPool.isBoss[idx] = def.isBoss ? 1 : 0;
      testPool.x[idx] = 40 + (i % 12) * 18;
      testPool.y[idx] = 40 + Math.floor(i / 12) * 18;
      testPool.angle[idx] = 0.3;
      testPool.radius[idx] = def.radius;
      testPool.hp[idx] = def.hp * 0.7;
      testPool.maxHp[idx] = def.hp;
      testPool.armor[idx] = def.armor;
      testPool.stridePhase[idx] = i * 0.4;
      if (i % 3 === 0) testPool.acidTimer[idx] = 2.0;
      if (i % 4 === 0) {
        testPool.slowTimer[idx] = 2.0;
        testPool.slowFactor[idx] = 0.4;
      }
    }
    enemyRendererMod.renderEnemyPool25D(ctx, {
      pool: testPool,
      cameraZoom: 1,
      dpr: 2,
      visualTime: 3.2,
      dt: 0.016,
      themeId: 'daylight',
      themeIsLight: true,
      canvasTheme: themesMod.resolveLiveCanvasThemePalette('daylight'),
      enemyPackId: 'default',
      packPalette: cosmeticsMod.getEnemySpritePack('default'),
      colourSetId: 'theme-adaptive',
      effectSet: cosmeticsMod.getEffectSet('default'),
    });
  } finally {
    if (prevDoc === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document?: unknown }).document = prevDoc;
    }
  }

  // 7. Strictly Capped Death Particle Pools (Zero Pool Overflow Across 600 Consecutive Kills)
  const pPool = new poolsMod.ParticlePool();
  for (let i = 0; i < 600; i++) {
    const def = enemiesMod.ENEMY_DEFS[i % enemiesMod.ENEMY_DEFS.length];
    enemyRendererMod.spawnEnemyDeathBurst(pPool, {
      enemyId: def.id,
      isBoss: Boolean(def.isBoss),
      x: 120,
      y: 140,
      seed: i * 17,
      aliveEnemyCount: 125,
      enemyPackId: i % 2 === 0 ? 'default' : 'cyber-swarm',
    });
  }
  assert.ok(
    pPool.countActiveByKind(poolsMod.PARTICLE_CHIP) <= poolsMod.PARTICLE_CHIP_CAP,
    'Death fragments must never exceed PARTICLE_CHIP_CAP'
  );
  assert.ok(
    pPool.countActiveByKind(poolsMod.PARTICLE_SPARK) <=
      poolsMod.PARTICLE_KIND_CAPS[poolsMod.PARTICLE_SPARK],
    'Death sparks must never exceed PARTICLE_SPARK cap'
  );
  assert.ok(pPool.activeCount <= pPool.capacity);

  // 8. SF1: Save Code Backwards & Round-Trip Compatibility with Equipped Enemy Pack / ColourSet
  const baseSave = progressionMod.createDefaultSave();
  const saveWithEnemyCosmetics = progressionMod.updateCosmeticsInSave(baseSave, {
    turretPack: 'carbon-ops',
    colourSet: 'crimson-siege',
    effectPack: 'plasma-cyan',
    enemyPack: 'cyber-swarm',
  });
  const sf1 = progressionMod.exportSaveCode(saveWithEnemyCosmetics);
  assert.ok(sf1.startsWith('SF1:'));
  const imported = progressionMod.importSaveCode(sf1);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.save.cosmetics?.enemyPack, 'cyber-swarm');
    assert.equal(imported.save.cosmetics?.colourSet, 'crimson-siege');
    assert.equal(imported.save.cosmetics?.effectPack, 'plasma-cyan');
    assert.equal(imported.save.cosmetics?.turretPack, 'carbon-ops');
  }

  // 9. Version & Changelog Verification (`v0.17.3-alpha`: `Enemies`, `Graphics`, `Themes`, `Performance`)
  const v173 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.17.3-alpha');
  assert.ok(v173);
  const segs173 = v173.changes.flatMap((line) =>
    changelogMod.parseChangelogHighlightSegments(line)
  );
  const highlighted173 = new Set(
    segs173.filter((s) => s.tone !== 'plain').map((s) => s.text)
  );
  for (const kw of ['Enemies', 'Graphics', 'Themes', 'Performance']) {
    assert.equal(highlighted173.has(kw), true, `Expected highlight on "${kw}"`);
  }
});

test('v0.18.0-alpha Dual Mutually Exclusive 5-Tier Paths, Single-Source Tooltips, 1-to-1 Muzzle Parity & Bounded Combat Primitives', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = path.resolve(process.cwd());
  const changelogMod = await import('../config/changelog');
  const towersMod = await import('../config/towers');
  const towerPathsMod = await import('../config/towerPaths');
  const tracksMod = await import('./towerTracks');
  const previewMod = await import('./upgradePreview');
  const poolsMod = await import('./pools');
  const combatMod = await import('./combat');
  const towerRendererMod = await import('./towerRenderer');
  const progressionMod = await import('./progression');

  const combatTowers = towersMod.TOWER_DEFS.filter((t) => t.archetype !== 'barricade');
  assert.equal(combatTowers.length, 16);
  const baseMods = progressionMod.computePlayerModifiers(progressionMod.createDefaultSave());

  // 1. Dual-Path Mutual Exclusion Lock-Out, Undo Reset, Clone Cost & 100%/70% Sell Refund
  for (const def of combatTowers) {
    let ranksA = tracksMod.createDefaultTrackRanks();
    assert.equal(tracksMod.isBranchPathLockedOut(ranksA, 'A'), false);
    assert.equal(tracksMod.isBranchPathLockedOut(ranksA, 'B'), false);
    assert.equal(
      tracksMod.computeSellRefund(def.buildCost, false),
      def.buildCost,
      `${def.id} un-upgraded sell refund must be 100%`
    );

    // Commit to Path A at T1 -> locks out Path B immediately
    const costAT1 = tracksMod.getNextTrackUpgradeCost(def, ranksA, 'pathA');
    const costBT1 = tracksMod.getNextTrackUpgradeCost(def, ranksA, 'pathB');
    assert.ok(costAT1 !== null && costAT1 > 0);
    assert.ok(costBT1 !== null && costBT1 > 0);

    ranksA = tracksMod.applyTrackUpgradeRank(ranksA, 'pathA');
    assert.equal(ranksA.uniquePerk, 1);
    assert.equal(ranksA.perkPath, 'A');
    assert.equal(tracksMod.isBranchPathLockedOut(ranksA, 'B'), true);
    assert.equal(tracksMod.isBranchPathLockedOut(ranksA, 'A'), false);
    assert.equal(tracksMod.getNextTrackUpgradeCost(def, ranksA, 'pathB'), null);
    assert.equal(previewMod.computeTrackPreviewDelta(def, ranksA, 'pathB', 99999, baseMods), null);

    // 70% sell refund once branched upgrade T1 is purchased
    const investedAT1 = def.buildCost + costAT1!;
    assert.equal(
      tracksMod.computeSellRefund(investedAT1, true),
      Math.round(investedAT1 * 0.7),
      `${def.id} upgraded sell refund must be 70%`
    );

    // Undo T1 -> T0 unlocks both paths cleanly
    const undone = tracksMod.normalizeTrackRanks({
      ...ranksA,
      uniquePerk: 0,
      perkPath: null,
    });
    assert.equal(undone.perkPath, null);
    assert.equal(tracksMod.isBranchPathLockedOut(undone, 'A'), false);
    assert.equal(tracksMod.isBranchPathLockedOut(undone, 'B'), false);
    assert.equal(tracksMod.getNextTrackUpgradeCost(def, undone, 'pathB'), costBT1);

    // Advance Path A all the way to T5, then verify null at max
    let sumACosts = costAT1!;
    for (let t = 2; t <= 5; t++) {
      const stepCost = tracksMod.getNextTrackUpgradeCost(def, ranksA, 'pathA');
      assert.ok(stepCost !== null && stepCost > 0, `${def.id} Path A T${t} cost missing`);
      sumACosts += stepCost!;
      ranksA = tracksMod.applyTrackUpgradeRank(ranksA, 'pathA');
      assert.equal(ranksA.uniquePerk, t);
      assert.equal(ranksA.perkPath, 'A');
      assert.equal(tracksMod.getNextTrackUpgradeCost(def, ranksA, 'pathB'), null);
    }
    assert.equal(tracksMod.getNextTrackUpgradeCost(def, ranksA, 'pathA'), null);
    assert.equal(tracksMod.computeTowerCloneCost(def, ranksA), def.buildCost + sumACosts);

    // Commit to Path B at T1 -> locks out Path A immediately and sums Path B clone cost
    let ranksB = tracksMod.applyTrackUpgradeRank(tracksMod.createDefaultTrackRanks(), 'pathB');
    assert.equal(ranksB.uniquePerk, 1);
    assert.equal(ranksB.perkPath, 'B');
    assert.equal(tracksMod.isBranchPathLockedOut(ranksB, 'A'), true);
    assert.equal(tracksMod.getNextTrackUpgradeCost(def, ranksB, 'pathA'), null);
    let sumBCosts = costBT1!;
    for (let t = 2; t <= 5; t++) {
      const stepCost = tracksMod.getNextTrackUpgradeCost(def, ranksB, 'pathB')!;
      sumBCosts += stepCost;
      ranksB = tracksMod.applyTrackUpgradeRank(ranksB, 'pathB');
    }
    assert.equal(ranksB.uniquePerk, 5);
    assert.equal(tracksMod.getNextTrackUpgradeCost(def, ranksB, 'pathB'), null);
    assert.equal(tracksMod.computeTowerCloneCost(def, ranksB), def.buildCost + sumBCosts);
  }

  // 2. Anti-Reskin Gate, Cost-Curve Monotonicity & Single-Source Tooltip Generation (160 Tiers)
  for (const def of combatTowers) {
    assert.ok(def.tracks?.paths, `${def.id} missing dual paths`);
    const pathA = def.tracks!.paths.A;
    const pathB = def.tracks!.paths.B;

    // Distinct machine identities across all 4 divergence axes
    assert.notEqual(pathA.name, pathB.name, `${def.id} Path A/B names must differ`);
    assert.notEqual(pathA.roleTag, pathB.roleTag, `${def.id} Path A/B role tags must differ`);
    assert.notEqual(
      pathA.deliveryMode,
      pathB.deliveryMode,
      `${def.id} Path A/B delivery modes must differ`
    );
    for (const axis of ['delivery', 'role', 'synergy', 'silhouette'] as const) {
      assert.ok(pathA.divergenceAxes[axis].trim().length >= 12);
      assert.ok(pathB.divergenceAxes[axis].trim().length >= 12);
      assert.notEqual(
        pathA.divergenceAxes[axis],
        pathB.divergenceAxes[axis],
        `${def.id} divergence axis "${axis}" must differ between Path A and Path B`
      );
    }

    const baseBarrels = def.baseBarrelCount ?? 1;
    for (const branch of [pathA, pathB]) {
      assert.equal(branch.tiers.length, 5);
      const expectedMilestones = ['core', 'core', 'late_wave', 'endless_apex', 'endless_apex'];
      for (let i = 0; i < 5; i++) {
        const tier = branch.tiers[i];
        const prevEffects = i > 0 ? branch.tiers[i - 1].effects : null;
        assert.equal(tier.rank, i + 1);
        assert.equal(tier.milestone, expectedMilestones[i]);

        // Strict cost monotonicity T1 < T2 < T3 < T4 < T5
        if (i > 0) {
          assert.ok(
            tier.cost > branch.tiers[i - 1].cost,
            `${def.id} Path ${branch.id} T${i + 1} cost (${tier.cost}) must exceed T${i} (${branch.tiers[i - 1].cost})`
          );
        }

        // Single source of truth: tooltips match config generator output 1-to-1
        const expectedTag = towerPathsMod.generatePathTierShortTag(
          branch.deliveryMode,
          tier.effects,
          prevEffects,
          baseBarrels
        );
        const expectedDesc = towerPathsMod.generatePathTierDescription(
          branch.deliveryMode,
          tier.effects,
          prevEffects,
          baseBarrels
        );
        assert.equal(tier.shortTag, expectedTag, `${def.id} ${branch.id} T${i + 1} shortTag drift`);
        assert.equal(
          tier.description,
          expectedDesc,
          `${def.id} ${branch.id} T${i + 1} description drift`
        );
        assert.ok(
          tier.description.length <= 105,
          `${def.id} ${branch.id} T${i + 1} description exceeds 105 chars (${tier.description.length})`
        );
      }

      // Wave-income pacing bands: T3 late normal wave, T4-T5 Endless/Hardcore apex
      assert.ok(
        branch.tiers[2].cost >= 700 && branch.tiers[2].cost <= 1500,
        `${def.id} ${branch.id} T3 cost (${branch.tiers[2].cost}) out of Late-Wave band`
      );
      assert.ok(
        branch.tiers[3].cost >= 1500 && branch.tiers[4].cost >= 2800,
        `${def.id} ${branch.id} T4/T5 costs (${branch.tiers[3].cost}/${branch.tiers[4].cost}) out of Endless/Hardcore band`
      );
    }
  }

  // 3. Exact 1-to-1 Barrel, Shot & Physical Muzzle Parity + Offscreen Stamp Cache Keying
  for (const def of combatTowers) {
    for (const pathId of ['none', 'A', 'B'] as const) {
      const tiers = pathId === 'none' ? [0] : [1, 2, 3, 4, 5];
      for (const tier of tiers) {
        const expectedBarrels = towerPathsMod.getTowerActiveBarrelCount(def, pathId, tier);
        const localMuzzles = towerRendererMod.getTowerMuzzleLocalOffsets(def.id, pathId, tier);
        const worldMuzzles = towerRendererMod.getTowerMuzzleWorldPositions(
          def.id,
          120,
          240,
          Math.PI / 3,
          pathId,
          tier
        );
        assert.equal(
          localMuzzles.length,
          expectedBarrels,
          `${def.id} path=${pathId} T${tier} local muzzle count (${localMuzzles.length}) !== barrelCount (${expectedBarrels})`
        );
        assert.equal(
          worldMuzzles.length,
          expectedBarrels,
          `${def.id} path=${pathId} T${tier} world muzzle count (${worldMuzzles.length}) !== barrelCount (${expectedBarrels})`
        );

        // Verify world transform rotation matches local offset at 60 deg
        if (localMuzzles.length > 0) {
          const cos = Math.cos(Math.PI / 3);
          const sin = Math.sin(Math.PI / 3);
          const expX = 120 + localMuzzles[0].forward * cos - localMuzzles[0].lateral * sin;
          const expY = 240 + localMuzzles[0].forward * sin + localMuzzles[0].lateral * cos;
          assert.ok(Math.abs(worldMuzzles[0].x - expX) < 1e-4);
          assert.ok(Math.abs(worldMuzzles[0].y - expY) < 1e-4);
        }

        // Visual bounds stay within footprint across all 5 tiers
        const bounds = towerRendererMod.getTowerVisualBoundsRadius(def.archetype, tier, 5);
        assert.ok(
          bounds <= def.footprintRadius,
          `${def.id} path=${pathId} T${tier} visual bounds (${bounds}) exceed footprint (${def.footprintRadius})`
        );

        // Combat stats barrelCount & deliveryMode stay 1-to-1 with active path
        if (pathId !== 'none') {
          const resolved = tracksMod.resolveTowerCombatStats(
            def,
            {
              damage: 1,
              fireRate: 1,
              coreStat: 1,
              uniquePerk: tier,
              perkPath: pathId,
            },
            baseMods
          );
          assert.equal(resolved.activePathId, pathId);
          assert.equal(resolved.barrelCount, expectedBarrels);
          assert.equal(resolved.deliveryMode, def.tracks!.paths[pathId].deliveryMode);
        }
      }
    }

    // Offscreen static 2.5D base stamp cache key invalidates cleanly on pathId & pathTier change
    const keyBase = towerRendererMod.buildTowerBaseStampCacheKey({
      spritePackId: 'standard-25d',
      turretId: def.id,
      pathId: 'none',
      pathTier: 0,
      colourSetId: 'theme-adaptive',
      themeId: 'command-dark',
      dprBucket: 2,
    });
    const keyPathAT1 = towerRendererMod.buildTowerBaseStampCacheKey({
      spritePackId: 'standard-25d',
      turretId: def.id,
      pathId: 'A',
      pathTier: 1,
      colourSetId: 'theme-adaptive',
      themeId: 'command-dark',
      dprBucket: 2,
    });
    const keyPathBT1 = towerRendererMod.buildTowerBaseStampCacheKey({
      spritePackId: 'standard-25d',
      turretId: def.id,
      pathId: 'B',
      pathTier: 1,
      colourSetId: 'theme-adaptive',
      themeId: 'command-dark',
      dprBucket: 2,
    });
    const keyPathAT5 = towerRendererMod.buildTowerBaseStampCacheKey({
      spritePackId: 'standard-25d',
      turretId: def.id,
      pathId: 'A',
      pathTier: 5,
      colourSetId: 'theme-adaptive',
      themeId: 'command-dark',
      dprBucket: 2,
    });
    assert.notEqual(keyBase, keyPathAT1);
    assert.notEqual(keyPathAT1, keyPathBT1);
    assert.notEqual(keyPathAT1, keyPathAT5);
  }

  // 4. Bounded Combat Primitives: HazardZonePool Cap, 8-Slot Visited Dedup, Lane-Clamped Push/Pull, Contagion Depth & Resistance Bypass
  const hzPool = new poolsMod.HazardZonePool();
  for (let i = 0; i < 120; i++) {
    hzPool.spawn({
      kind: 'napalm',
      x: i * 50,
      y: 100,
      radius: 60,
      duration: 3 + (i % 4),
      dps: 30,
      sourceTowerInstanceId: 7,
    });
  }
  assert.equal(
    hzPool.activeCount,
    poolsMod.HAZARD_ZONE_POOL_CAPACITY,
    'HazardZonePool must never exceed HAZARD_ZONE_POOL_CAPACITY (48)'
  );
  // Spawning within 22u of an active zone from the same tower refreshes in-place instead of allocating a duplicate
  const overlapTargetIdx = 0;
  const refreshedIdx = hzPool.spawn({
    kind: 'napalm',
    x: hzPool.x[overlapTargetIdx] + 10,
    y: hzPool.y[overlapTargetIdx] + 8,
    radius: 75,
    duration: 6,
    dps: 45,
    sourceTowerInstanceId: 7,
  });
  assert.equal(refreshedIdx, overlapTargetIdx);
  assert.equal(hzPool.radius[overlapTargetIdx], 75);

  // Zero-GC 8-slot visited-enemy deduplication on ProjectilePool
  const projPool = new poolsMod.ProjectilePool(8);
  const p0 = projPool.allocate();
  const visitedTargets = [3, 14, 27, 42, 55, 68, 79, 91];
  for (const eId of visitedTargets) {
    assert.equal(projPool.hasVisitedEnemy(p0, eId), false);
    projPool.recordVisitedEnemy(p0, eId);
    assert.equal(projPool.hasVisitedEnemy(p0, eId), true);
  }
  assert.equal(projPool.hasVisitedEnemy(p0, 99), false);
  projPool.release(p0);
  const pReused = projPool.allocate();
  for (const eId of visitedTargets) {
    assert.equal(projPool.hasVisitedEnemy(pReused, eId), false);
  }

  // Lane-clamped knockback/pull never pushes enemies off-edge (< 1.5 or > edgeLength - 1.5)
  assert.equal(combatMod.clampDisplacementToEdgeProgress(20, 120, 1, -9999).nextProgress, 1.5);
  assert.equal(combatMod.clampDisplacementToEdgeProgress(20, 120, 1, 9999).nextProgress, 118.5);
  assert.equal(combatMod.clampDisplacementToEdgeProgress(100, 120, 0, -9999).nextProgress, 118.5);
  assert.equal(combatMod.clampDisplacementToEdgeProgress(100, 120, 0, 9999).nextProgress, 1.5);

  // Flak Math.ceil spool-stack bugfix: max stacks ALWAYS reach flakMaxRampBonus across all ranks/tiers
  const flakDef = towersMod.TOWER_BY_ID.flak;
  for (let coreRank = 1; coreRank <= 5; coreRank++) {
    for (let perkTier = 0; perkTier <= 5; perkTier++) {
      const fStats = tracksMod.resolveTowerCombatStats(
        flakDef,
        {
          damage: 1,
          fireRate: 1,
          coreStat: coreRank,
          uniquePerk: perkTier,
          perkPath: perkTier > 0 ? 'A' : null,
        },
        baseMods
      );
      const maxStacks = Math.max(
        1,
        Math.ceil(fStats.flakMaxRampBonus / Math.max(0.01, fStats.flakRampPerHit))
      );
      assert.ok(
        maxStacks * fStats.flakRampPerHit >= fStats.flakMaxRampBonus - 1e-9,
        `Flak core=${coreRank} T${perkTier} maxStacks (${maxStacks}) failed to reach maxRampBonus (${fStats.flakMaxRampBonus})`
      );
    }
  }

  // Contagion anti-recursion depth cap (depth 0 & 1 allowed when maxChainDepth=2; depth 2 blocked)
  assert.equal(
    tracksMod.canTriggerAcidDeathBurst({
      acidTimer: 2.0,
      acidChainDepth: 1,
      synergyDepth: 0,
      hasPerkLv3: true,
      maxChainDepth: 2,
    }),
    true
  );
  assert.equal(
    tracksMod.canTriggerAcidDeathBurst({
      acidTimer: 2.0,
      acidChainDepth: 2,
      synergyDepth: 0,
      hasPerkLv3: true,
      maxChainDepth: 2,
    }),
    false
  );

  // Fire-resistance bypass (Helios / Pyro Path B) & Riot-Shield frontal bypass
  const hazmatNormalFire = combatMod.resolveEnemyDamage({
    rawDamage: 100,
    armor: 0.2,
    flatArmor: 0,
    armorPierce: 0,
    shredAmount: 0,
    frontalReduction: 0,
    burnResistance: 0.92,
    isFireDamage: true,
    isAoE: false,
    enemyAngle: 0,
    bioShieldHp: 0,
    fireResistBypass: 0,
  });
  const hazmatBypassedFire = combatMod.resolveEnemyDamage({
    rawDamage: 100,
    armor: 0.2,
    flatArmor: 0,
    armorPierce: 0,
    shredAmount: 0,
    frontalReduction: 0,
    burnResistance: 0.92,
    isFireDamage: true,
    isAoE: false,
    enemyAngle: 0,
    bioShieldHp: 0,
    fireResistBypass: 1.0,
  });
  assert.ok(Math.abs(hazmatBypassedFire.totalDamage - 80) < 1e-6);
  assert.ok(hazmatBypassedFire.totalDamage > hazmatNormalFire.totalDamage * 3.5);

  const shieldBlocked = combatMod.resolveEnemyDamage({
    rawDamage: 100,
    armor: 0.3,
    flatArmor: 0,
    armorPierce: 0,
    shredAmount: 0,
    frontalReduction: 0.65,
    burnResistance: 0,
    isFireDamage: false,
    isAoE: false,
    enemyAngle: 0,
    toSourceX: 100,
    toSourceY: 0,
    bioShieldHp: 0,
    ignoresFrontalShield: false,
  });
  const shieldBypassed = combatMod.resolveEnemyDamage({
    rawDamage: 100,
    armor: 0.3,
    flatArmor: 0,
    armorPierce: 0,
    shredAmount: 0,
    frontalReduction: 0.65,
    burnResistance: 0,
    isFireDamage: false,
    isAoE: false,
    enemyAngle: 0,
    toSourceX: 100,
    toSourceY: 0,
    bioShieldHp: 0,
    ignoresFrontalShield: true,
  });
  assert.ok(shieldBypassed.totalDamage > shieldBlocked.totalDamage * 2.0);

  // 5. Parity & UI Token Guard: Acid Path B monotonic splash cap, Marksman kill-reset tooltip, Flak max-spool crit phrasing, zero ctx.shadowBlur & --sf-* tokens
  const acidDef = towersMod.TOWER_BY_ID.acid;
  let prevAcidCap = 4;
  for (let t = 1; t <= 5; t++) {
    const aResolved = tracksMod.resolveTowerCombatStats(
      acidDef,
      { damage: 1, fireRate: 1, coreStat: 1, uniquePerk: t, perkPath: 'B' },
      baseMods
    );
    assert.ok(
      aResolved.acidSplashCap > prevAcidCap,
      `Acid Path B T${t} acidSplashCap (${aResolved.acidSplashCap}) must increase over T${t - 1} (${prevAcidCap})`
    );
    prevAcidCap = aResolved.acidSplashCap;
  }
  for (const tIdx of [2, 3, 4]) {
    assert.ok(
      towersMod.TOWER_BY_ID.marksman.tracks!.paths.A.tiers[tIdx].description
        .toLowerCase()
        .includes('reload on kill'),
      `Marksman Path A T${tIdx + 1} tooltip must expose kill cooldown refund`
    );
  }
  assert.ok(
    towersMod.TOWER_BY_ID.flak.tracks!.paths.A.tiers[2].description.includes('max spool'),
    'Flak Path A T3 tooltip must state max-spool crit condition'
  );

  for (const relPath of [
    'src/engine/towerRenderer.ts',
    'src/engine/turretVfxRenderer.ts',
    'src/engine/SwarmEngine.ts',
    'src/components/TowerUpgradeSheetModal.tsx',
    'src/components/TurretPathsPreview.tsx',
  ]) {
    const src = fs.readFileSync(path.join(root, relPath), 'utf8');
    assert.equal(
      /\.shadowBlur\s*=\s*[1-9]/.test(src),
      false,
      `${relPath} must not set non-zero ctx.shadowBlur`
    );
  }
  for (const uiRel of [
    'src/components/TowerUpgradeSheetModal.tsx',
    'src/components/TurretPathsPreview.tsx',
    'src/components/ArmoryModal.tsx',
    'src/components/TutorialManualPanel.tsx',
  ]) {
    const uiSrc = fs.readFileSync(path.join(root, uiRel), 'utf8');
    assert.equal(uiSrc.includes('var(--sf-'), true);
    assert.equal(uiSrc.includes('bg-emerald-600'), false, `${uiRel} must use --sf-* tokens`);
    assert.equal(uiSrc.includes('bg-fuchsia-500'), false, `${uiRel} must use --sf-* tokens`);
  }

  // 6. SF1: Save Compatibility & v0.18.0-alpha Changelog Highlight Check
  const save = progressionMod.createDefaultSave();
  const sf1Code = progressionMod.exportSaveCode(save);
  assert.ok(sf1Code.startsWith('SF1:'));
  const roundTrip = progressionMod.importSaveCode(sf1Code);
  assert.equal(roundTrip.ok, true);

  const v180 = changelogMod.CHANGELOG.find((e) => e.version === 'v0.18.0-alpha')!;
  assert.ok(v180);
  assert.equal(v180.version, 'v0.18.0-alpha');
  const segs180 = v180.changes.flatMap((line) =>
    changelogMod.parseChangelogHighlightSegments(line)
  );
  const highlighted180 = new Set(
    segs180.filter((s) => s.tone !== 'plain').map((s) => s.text)
  );
  for (const kw of ['Turrets', 'Upgrades', 'Graphics', 'UI', 'Balance']) {
    assert.equal(highlighted180.has(kw), true, `Expected highlight on "${kw}"`);
  }
});

test('v0.18.1-alpha 25-Track OST Manifest, Case-Sensitive Cleanup, Equal-Power Crossfades, Reference-Counted Ducking, Pause Retention & Lazy-Loading', () => {
  const root = process.cwd();
  const audioDir = path.join(root, 'public', 'audio');
  const diskFiles = new Set(fs.readdirSync(audioDir));

  // 1. Exact case-sensitive check for all 25 new OST MP3s, 7 kept crate SFX MP3s, and 0 deleted legacy soundtrack MP3s
  const expected25OstFiles = [
    'M1.mp3', 'M2.mp3', 'M3.mp3', 'M4.mp3', 'M5.mp3',
    'C1A.mp3', 'C1B.mp3', 'C1C.mp3',
    'C2A.mp3', 'C2B.mp3', 'C2C.mp3',
    'C3A.mp3', 'C3B.mp3', 'C3C.mp3',
    'R1.mp3', 'R2.mp3', 'R3.mp3',
    'B1.mp3', 'B2.mp3', 'B3.mp3',
    'S1.mp3', 'S2.mp3', 'S3.mp3', 'S4.mp3', 'S5.mp3',
  ];
  for (const fname of expected25OstFiles) {
    assert.equal(diskFiles.has(fname), true, `Exact case-sensitive file missing in public/audio: ${fname}`);
    const stat = fs.statSync(path.join(audioDir, fname));
    assert.ok(stat.size > 100_000, `${fname} should be > 100 KB, got ${stat.size}`);
  }

  const keptCrateSfxFiles = [
    'crate_arm.mp3',
    'crate_roulette.mp3',
    'crate_t1.mp3',
    'crate_t2.mp3',
    'crate_t3.mp3',
    'crate_t4.mp3',
    'crate_t5.mp3',
  ];
  for (const sfx of keptCrateSfxFiles) {
    assert.equal(diskFiles.has(sfx), true, `Kept crate SFX missing: ${sfx}`);
  }

  const deletedLegacySoundtrackFiles = [
    'Bootcamp.mp3',
    'Calm_Before_the_Storm.mp3',
    'Command_Center.mp3',
    'Defeat_Stinger.mp3',
    'First_Contact.mp3',
    'Heavy_Metal.mp3',
    'Overrun.mp3',
    'Victory_Stinger.mp3',
  ];
  for (const legacy of deletedLegacySoundtrackFiles) {
    assert.equal(diskFiles.has(legacy), false, `Superseded soundtrack must be deleted: public/audio/${legacy}`);
    assert.equal(fs.existsSync(path.join(root, legacy)), false, `Root duplicate must be deleted: ${legacy}`);
  }

  // Flagged stingers > 10s (`S2` = 10.03s, `S4` = 10.01s) are explicitly annotated in OST_STINGERS
  assert.equal(OST_STINGERS.S2.exceedsTenSecGuideline, true);
  assert.equal(OST_STINGERS.S4.exceedsTenSecGuideline, true);
  assert.equal(Boolean(OST_STINGERS.S1.exceedsTenSecGuideline), false);
  assert.equal(Boolean(OST_STINGERS.S3.exceedsTenSecGuideline), false);
  assert.equal(Boolean(OST_STINGERS.S5.exceedsTenSecGuideline), false);

  // 2. Equal-power crossfade curve bounds [0, 1] & constant-power invariant across dense samples + clamped edge inputs
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const { fadeOut, fadeIn } = computeEqualPowerGains(t);
    assert.ok(fadeOut >= 0 && fadeOut <= 1, `fadeOut out of bounds at t=${t}: ${fadeOut}`);
    assert.ok(fadeIn >= 0 && fadeIn <= 1, `fadeIn out of bounds at t=${t}: ${fadeIn}`);
    assert.ok(
      Math.abs(fadeOut * fadeOut + fadeIn * fadeIn - 1) < 1e-6,
      `Constant-power violation at t=${t}`
    );
  }
  assert.equal(computeEqualPowerGains(-3).fadeOut, 1);
  assert.equal(computeEqualPowerGains(9).fadeIn, 1);
  assert.equal(computeEqualPowerGains(Number.NaN).fadeOut, 1);

  // 3. Reference-counted MusicDuckingController overlap & release (zero volume pumping, min(activeDuckGains), swell back to 1.0)
  const ducker = new MusicDuckingController();
  assert.equal(ducker.getCurrentGain(), 1.0);

  // Acquire `S5` (0.55 target, 150ms attack, 550ms release)
  assert.equal(ducker.acquire('S5'), OST_DUCK_PROFILES.S5.targetDuckGain);
  ducker.step(160);
  assert.ok(Math.abs(ducker.getCurrentGain() - 0.55) < 1e-4);

  // Overlap `S4` (0.24 target, 160ms attack) while `S5` is still active -> deepest duck wins (`0.24`)
  assert.equal(ducker.acquire('S4'), OST_DUCK_PROFILES.S4.targetDuckGain);
  ducker.step(170);
  assert.ok(Math.abs(ducker.getCurrentGain() - 0.24) < 1e-4);

  // Overlap shallower `crate_roulette` (`0.25`) while `S4` (`0.24`) is active -> MUST stay at `0.24` (zero upward pump!)
  assert.equal(ducker.acquire('crate_roulette'), 0.24);
  ducker.step(80);
  assert.ok(Math.abs(ducker.getCurrentGain() - 0.24) < 1e-4);

  // Release `S4` -> rises only to `crate_roulette` (`0.25`), NOT `1.0`
  assert.equal(ducker.release('S4'), 0.25);
  ducker.step(1000);
  assert.ok(Math.abs(ducker.getCurrentGain() - 0.25) < 1e-4);

  // Release `crate_roulette` -> rises only to `S5` (`0.55`), NOT `1.0`
  assert.equal(ducker.release('crate_roulette'), 0.55);
  ducker.step(800);
  assert.ok(Math.abs(ducker.getCurrentGain() - 0.55) < 1e-4);

  // Release final cue `S5` -> swells smoothly back to `1.0`
  assert.equal(ducker.release('S5'), 1.0);
  ducker.step(275);
  const midSwell = ducker.getCurrentGain();
  assert.ok(midSwell > 0.65 && midSwell < 0.92, `Expected smooth midpoint swell, got ${midSwell}`);
  ducker.step(400);
  assert.ok(Math.abs(ducker.getCurrentGain() - 1.0) < 1e-4);

  // 4. Non-repeating shuffle picker across M1–M5 and C1/C2/C3 pools
  let rngState = 1337;
  const detRng = () => {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 0x100000000;
  };
  for (const pool of [
    OST_MENU_POOL as readonly string[],
    OST_POOL_TRACKS.combat_c1 as readonly string[],
    OST_POOL_TRACKS.combat_c2 as readonly string[],
    OST_POOL_TRACKS.combat_c3 as readonly string[],
  ]) {
    let prev: string | null = null;
    for (let k = 0; k < 150; k++) {
      const next: string = pickNextShuffledTrack<string>(pool, prev, detRng);
      if (prev !== null) {
        assert.notEqual(next, prev, `Back-to-back repeat "${next}" in pool [${pool.join(',')}]`);
      }
      prev = next;
    }
  }

  // 5. Wave-tier & Boss-track selectors (`selectCombatStagePool` & `selectBossTrack`)
  assert.equal(selectCombatStagePool({ wave: 4, totalWaves: 5, mode: 'normal', isTutorial: true }), 'combat_c1');
  assert.equal(selectCombatStagePool({ wave: 1, totalWaves: 9, mode: 'normal' }), 'combat_c1');
  assert.equal(selectCombatStagePool({ wave: 3, totalWaves: 9, mode: 'normal' }), 'combat_c1');
  assert.equal(selectCombatStagePool({ wave: 4, totalWaves: 9, mode: 'normal' }), 'combat_c2');
  assert.equal(selectCombatStagePool({ wave: 6, totalWaves: 9, mode: 'normal' }), 'combat_c2');
  assert.equal(selectCombatStagePool({ wave: 7, totalWaves: 9, mode: 'normal' }), 'combat_c3');
  assert.equal(selectCombatStagePool({ wave: 1, totalWaves: 8, mode: 'endless' }), 'combat_c1');
  assert.equal(selectCombatStagePool({ wave: 4, totalWaves: 8, mode: 'endless' }), 'combat_c2');
  assert.equal(selectCombatStagePool({ wave: 8, totalWaves: 8, mode: 'endless' }), 'combat_c3');

  assert.equal(selectBossTrack({ isTutorial: true, levelId: 'tutorial_bootcamp' }), 'B1');
  assert.equal(selectBossTrack({ levelId: 'lvl_5', sectorIndex: 5, isMiniBoss: true }), 'B1');
  assert.equal(selectBossTrack({ levelId: 'lvl_1', sectorIndex: 1 }), 'B1');
  assert.equal(selectBossTrack({ levelId: 'lvl_3', sectorIndex: 3 }), 'B1');
  assert.equal(selectBossTrack({ levelId: 'lvl_4', sectorIndex: 4 }), 'B2');
  assert.equal(selectBossTrack({ levelId: 'lvl_9', sectorIndex: 9 }), 'B2');
  assert.equal(selectBossTrack({ levelId: 'lvl_10', sectorIndex: 10 }), 'B3');
  assert.equal(selectBossTrack({ levelId: 'lvl_10', sectorIndex: 9 }), 'B3');
  assert.equal(selectBossTrack({ levelId: 'lvl_3', mode: 'endless', wave: 12, totalWaves: 8 }), 'B3');
  assert.equal(selectBossTrack({ levelId: 'lvl_2', bossMusicTier: 'B3' }), 'B3');

  // 6. Lazy-loading budget, Dual-Deck R3 Pause position retention, Layered Stingers, & Missing-Asset Graceful Fallback
  type MockEl = {
    src: string;
    loop: boolean;
    preload: string;
    volume: number;
    currentTime: number;
    duration: number;
    paused: boolean;
    ended: boolean;
    listeners: Map<string, Set<() => void>>;
    play: () => Promise<void>;
    pause: () => void;
    load: () => void;
    addEventListener: (type: string, fn: () => void) => void;
    removeEventListener: (type: string, fn: () => void) => void;
    removeAttribute: (attr: string) => void;
    emit: (type: string) => void;
  };

  const createdSrcs: string[] = [];
  const elementsBySrc = new Map<string, MockEl>();
  const makeMockAudio = (src: string): MockEl => {
    createdSrcs.push(src);
    const el: MockEl = {
      src,
      loop: false,
      preload: 'auto',
      volume: 1,
      currentTime: 0,
      duration: 175,
      paused: true,
      ended: false,
      listeners: new Map(),
      play() {
        el.paused = false;
        return Promise.resolve();
      },
      pause() {
        el.paused = true;
      },
      load() {},
      addEventListener(type, fn) {
        if (!el.listeners.has(type)) el.listeners.set(type, new Set());
        el.listeners.get(type)!.add(fn);
      },
      removeEventListener(type, fn) {
        el.listeners.get(type)?.delete(fn);
      },
      removeAttribute() {
        el.src = '';
      },
      emit(type) {
        for (const fn of [...(el.listeners.get(type) ?? [])]) {
          fn();
        }
      },
    };
    elementsBySrc.set(src, el);
    return el;
  };

  const engineAudio = new TacticalAudio(false, 0.8, 0.7, 0.6, {
    shuffleRng: detRng,
    audioElementFactory: makeMockAudio,
  });

  // Zero upfront 25-file preload on startup!
  assert.equal(createdSrcs.length, 0);
  assert.equal(engineAudio.getLoadedMusicDeckCount(), 0);

  // Initial Main Menu boot starts on `M1` (Hero Theme) and loads only 1 deck
  assert.equal(engineAudio.setOstProgram('menu'), 'M1');
  assert.equal(engineAudio.getLoadedMusicDeckCount(), 1);

  // Enter Armory (`R1`) -> Black Market (`R2`) -> Combat Stage 1 -> Combat Stage 2
  assert.equal(engineAudio.setOstProgram('room_armory'), 'R1');
  assert.equal(engineAudio.setOstProgram('room_black_market'), 'R2');

  // Crate spin ducks `R2` to `0.25` without stopping `R2`
  engineAudio.setCrateAudioDucking(true);
  assert.equal(engineAudio.getMusicDuckTargetGain(), 0.25);
  assert.equal(engineAudio.getCurrentMusicTrack(), 'R2');
  engineAudio.setCrateAudioDucking(false);
  assert.equal(engineAudio.getMusicDuckTargetGain(), 1.0);

  const c1Track = engineAudio.setOstProgram('combat_c1')!;
  assert.equal(OST_POOL_TRACKS.combat_c1.includes(c1Track), true);

  // Escalating `C1 -> C2` automatically triggers `S5` on `stingerBus` while crossfading `musicBus`!
  const c2Track = engineAudio.setOstProgram('combat_c2')!;
  assert.equal(OST_POOL_TRACKS.combat_c2.includes(c2Track), true);
  assert.equal(engineAudio.isStingerActive('S5'), true);
  assert.equal(engineAudio.getCurrentMusicTrack(), c2Track);

  // Bounded memory cache: even after visiting 5+ tracks, live cached music decks never exceed MAX_CACHED_MUSIC_ELEMENTS (4)
  for (let step = 0; step < 30; step++) {
    engineAudio.stepAudioEnvelopes(120);
  }
  assert.ok(
    engineAudio.getLoadedMusicDeckCount() <= MAX_CACHED_MUSIC_ELEMENTS,
    `Expected <= ${MAX_CACHED_MUSIC_ELEMENTS} cached decks, got ${engineAudio.getLoadedMusicDeckCount()}`
  );

  // Advance combat track to 63.4s, enter Pause (`R3`), and verify resume restores 63.4s without resetting!
  engineAudio.setVirtualTrackPlaybackPositionSec(c2Track, 63.4);
  assert.equal(engineAudio.setOstProgram('room_prep_pause'), 'R3');
  const bookmark = engineAudio.getSuspendedCombatBookmark();
  assert.ok(bookmark);
  assert.equal(bookmark.trackId, c2Track);
  assert.ok(Math.abs(bookmark.savedTimeSec - 63.4) < 1e-3);

  for (let step = 0; step < 12; step++) {
    engineAudio.stepAudioEnvelopes(100);
  }
  const resumedTrack = engineAudio.setOstProgram('combat_c2');
  assert.equal(resumedTrack, c2Track);
  assert.ok(
    Math.abs(engineAudio.getTrackPlaybackPositionSec(c2Track) - 63.4) < 0.05,
    `Expected paused combat track to resume at 63.4s, got ${engineAudio.getTrackPlaybackPositionSec(c2Track)}`
  );

  // `S4` Boss Warning bridges `musicBus` into `B2` underneath `S4` without stopping `musicBus`
  engineAudio.playBossWarning({ levelId: 'lvl_5', sectorIndex: 5 });
  assert.equal(engineAudio.isStingerActive('S4'), true);
  assert.equal(engineAudio.getCurrentMusicTrack(), 'B2');
  assert.equal(engineAudio.getMusicDuckTargetGain(), OST_DUCK_PROFILES.S4.targetDuckGain);

  // `S2` High Score / Boss Clear Victory plays OVER `musicBus` while transitioning underneath to `M5` (Aftermath)
  engineAudio.playVictory({ isHighScoreOrBossClear: true });
  assert.equal(engineAudio.isStingerActive('S2'), true);
  assert.equal(engineAudio.getCurrentMusicTrack(), 'M5');
  assert.equal(engineAudio.getMusicDuckTargetGain(), OST_DUCK_PROFILES.S2.targetDuckGain);

  // Returning to Main Menu after `M5` Aftermath picks a non-repeating `M1–M4` track (never repeating `M5` back-to-back)
  const postRunMenuTrack = engineAudio.setOstProgram('menu');
  assert.notEqual(postRunMenuTrack, 'M5');
  assert.equal(OST_MENU_POOL.includes(postRunMenuTrack as never), true);

  // Missing-asset graceful fallback: firing `error` on a stinger releases its duck cleanly and never crashes
  const origWarn = console.warn;
  let warnCount = 0;
  console.warn = () => {
    warnCount++;
  };
  try {
    engineAudio.stopAllStingers(0);
    engineAudio.playStinger('S1');
    const s1El = elementsBySrc.get('/audio/S1.mp3');
    assert.ok(s1El);
    s1El.emit('error');
    assert.equal(warnCount, 1);
    assert.equal(engineAudio.isStingerActive('S1'), false);
    assert.equal(engineAudio.getMusicDuckTargetGain(), 1.0);
  } finally {
    console.warn = origWarn;
  }

  engineAudio.stopAllStingers(0);

  // 7. v0.18.1-alpha Changelog Highlights (`Audio`, `OST`, `Cleanup`, `Performance`)
  const v181 = CHANGELOG.find((e) => e.version === 'v0.18.1-alpha');
  assert.ok(v181);
  const segs181 = v181.changes.flatMap((line) => parseChangelogHighlightSegments(line));
  const highlighted181 = new Set(
    segs181.filter((s) => s.tone !== 'plain').map((s) => s.text)
  );
  for (const kw of ['Audio', 'OST', 'Cleanup', 'Performance']) {
    assert.equal(highlighted181.has(kw), true, `Expected changelog highlight on "${kw}"`);
  }
});

// =============================================================================
// v0.18.2-alpha — RIPPER BLADE FIX, FULL-ROSTER SCALE AUDIT, DPR 1/2/3 BLITS & TOP-LAYER HP BARS
// =============================================================================

test('v0.18.2-alpha: Ripper blade scale & hollow ring parity, full-roster AoE clamps, DPR 1/2/3 blit invariance & HP bar z-order', async () => {
  const fsMod = await import('node:fs');
  const pathMod = await import('node:path');
  const hitboxesMod = await import('./hitboxes');
  const mapGeomMod = await import('./mapGeometry');
  const towersMod = await import('../config/towers');
  const towerPathsMod = await import('../config/towerPaths');
  const tracksMod = await import('./towerTracks');
  const poolsMod = await import('./pools');
  const towerRendererMod = await import('./towerRenderer');
  const turretVfxMod = await import('./turretVfxRenderer');
  const enemyRendererMod = await import('./enemyRenderer');
  const enemiesMod = await import('../config/enemies');
  const themesMod = await import('../config/themes');
  const cosmeticsMod = await import('../config/cosmetics');
  const saveMod = await import('./progression');

  const laneW = mapGeomMod.PATH_VISUAL_WIDTH; // 42u
  assert.equal(laneW, 42);
  assert.equal(hitboxesMod.LANE_VISUAL_WIDTH, 42);

  // 1. Ripper Flying Blade (Base + Path A T1-T5) & Grinder Chakram (Path B T1-T5) Scale & Hitbox Parity
  const ripperFlyVisR = hitboxesMod.getProjectileVisualRadius(poolsMod.PROJ_RIPPER);
  const ripperFlyColR = hitboxesMod.getProjectileCollisionRadius(poolsMod.PROJ_RIPPER);
  const ripperFlyDiam = ripperFlyVisR * 2;
  assert.ok(
    ripperFlyDiam >= laneW * 0.34 && ripperFlyDiam <= laneW * 0.55,
    `Ripper flying blade diameter (${ripperFlyDiam}u) must sit inside 0.34x-0.55x lane width (${laneW}u)`
  );
  assert.ok(
    ripperFlyColR / ripperFlyVisR >= 0.75 && ripperFlyColR / ripperFlyVisR <= 0.82,
    `Ripper flying blade collision/visual ratio (${ripperFlyColR / ripperFlyVisR}) must match 78% hitbox core band`
  );

  const ripperDef = towersMod.TOWER_BY_ID.ripper;
  const normalMods = saveMod.computePlayerModifiers(saveMod.createDefaultSave());
  const extremeAoeMods = { ...normalMods, aoeRadiusMult: 1.65 };

  for (let tier = 1; tier <= 5; tier++) {
    const statsNormal = tracksMod.resolveTowerCombatStats(
      ripperDef,
      { damage: 1, fireRate: 1, coreStat: 1, uniquePerk: tier, perkPath: 'B' },
      normalMods
    );
    const statsExtreme = tracksMod.resolveTowerCombatStats(
      ripperDef,
      { damage: 5, fireRate: 5, coreStat: 5, uniquePerk: tier, perkPath: 'B' },
      extremeAoeMods
    );
    assert.ok(statsNormal.hazardZone, `Ripper Path B T${tier} must define grinder_chakram zone`);
    assert.equal(statsNormal.hazardZone!.kind, 'grinder_chakram');
    // Normal diameter strictly under 1.0x road width (28u..40u <= 42u)
    const normalDiam = statsNormal.hazardZone!.radius * 2;
    assert.ok(
      normalDiam >= laneW * 0.6 && normalDiam <= laneW,
      `Ripper Path B T${tier} chakram diameter (${normalDiam}u) must stay <= 1.0x lane width (${laneW}u)`
    );
    // Even under extreme stacked aoeRadiusMult = 1.65, hard clamp keeps diameter <= 1.0x lane width (42u)
    const extremeDiam = statsExtreme.hazardZone!.radius * 2;
    assert.ok(
      extremeDiam <= laneW,
      `Ripper Path B T${tier} maxed AoE chakram diameter (${extremeDiam}u) exceeded lane width (${laneW}u)`
    );
  }

  // Verify Grinder Chakram draws a genuine hollow evenodd ring cutout with ZERO center radial spoke lines
  const fillRules: string[] = [];
  const centerOriginLines: number[] = [];
  let lastMoveX = NaN;
  let lastMoveY = NaN;
  const vfxSpyCtx = {
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    beginPath() {},
    closePath() {},
    moveTo(x: number, y: number) {
      lastMoveX = x;
      lastMoveY = y;
    },
    lineTo(x: number, y: number) {
      if (Math.abs(lastMoveX) < 1e-6 && Math.abs(lastMoveY) < 1e-6) {
        centerOriginLines.push(Math.hypot(x, y));
      }
    },
    arc() {},
    fill(rule?: string) {
      fillRules.push(rule ?? 'nonzero');
    },
    stroke() {},
    setLineDash() {},
    createRadialGradient() {
      return { addColorStop() {} };
    },
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
  } as unknown as CanvasRenderingContext2D;

  turretVfxMod.drawHazardZone(
    vfxSpyCtx,
    {
      kind: 'grinder_chakram',
      x: 200,
      y: 160,
      radius: 18,
      remaining: 2.2,
      duration: 3.6,
      spinPhase: 1.1,
    },
    4.0,
    true,
    'high'
  );
  assert.equal(
    fillRules.includes('evenodd'),
    true,
    'Grinder Chakram must cut out a hollow open center via evenodd fill rule'
  );
  assert.equal(
    centerOriginLines.length,
    0,
    'Grinder Chakram must not draw radial center spoke lines that create pie-wedge seam artifacts'
  );

  // 2. Full-Roster Visual & Hitbox Clamp Sanity Across All 16 Combat Turrets (Base + Path A/B T1-T5)
  const combatTowers = towersMod.TOWER_DEFS.filter((d) => d.archetype !== 'barricade');
  assert.equal(combatTowers.length, 16);

  for (const def of combatTowers) {
    // Check all projectile visual/collision pairs stay compact (<= 0.5x lane width diameter)
    for (const pKind of [
      poolsMod.PROJ_BULLET,
      poolsMod.PROJ_NAVAL_BULLET,
      poolsMod.PROJ_FLAK,
      poolsMod.PROJ_ACID,
      poolsMod.PROJ_MORTAR,
      poolsMod.PROJ_RAIL,
      poolsMod.PROJ_SNIPER,
      poolsMod.PROJ_HELIOS_BEAM,
      poolsMod.PROJ_RIPPER,
      poolsMod.PROJ_TORPEDO,
      poolsMod.PROJ_FLECHETTE,
      poolsMod.PROJ_ICE_LANCE,
      poolsMod.PROJ_THERMOBARIC,
      poolsMod.PROJ_PLASMA_ORB,
      poolsMod.PROJ_NULL_SPHERE,
    ]) {
      const vr = hitboxesMod.getProjectileVisualRadius(pKind);
      const cr = hitboxesMod.getProjectileCollisionRadius(pKind);
      assert.ok(vr * 2 <= laneW * 0.5, `Projectile kind ${pKind} diameter (${vr * 2}u) > 0.5x lane width`);
      assert.ok(cr / vr >= 0.74 && cr / vr <= 0.82);
    }

    const isRadialPulse =
      def.archetype === 'cryo' || def.archetype === 'thumper' || def.archetype === 'emp';

    for (const pathId of ['none', 'A', 'B'] as const) {
      const tiers = pathId === 'none' ? [0] : [1, 2, 3, 4, 5];
      for (const tier of tiers) {
        const ranks = {
          damage: 5,
          fireRate: 5,
          coreStat: 5,
          uniquePerk: tier,
          perkPath: pathId === 'none' ? null : pathId,
        };
        const resolvedBase = tracksMod.resolveTowerCombatStats(def, ranks, normalMods);
        const resolvedMaxAoe = tracksMod.resolveTowerCombatStats(def, ranks, extremeAoeMods);

        if (resolvedMaxAoe.hazardZone) {
          const hz = resolvedMaxAoe.hazardZone;
          if (hz.kind === 'grinder_chakram') {
            assert.ok(hz.radius <= hitboxesMod.MAX_BLADE_ZONE_RADIUS);
          } else if (hz.kind === 'shore_mine' || hz.kind === 'shrapnel_mine') {
            assert.ok(
              hz.radius <= hitboxesMod.MAX_MINE_ZONE_RADIUS,
              `${def.id} ${pathId} T${tier} mine radius (${hz.radius}) > ${hitboxesMod.MAX_MINE_ZONE_RADIUS}`
            );
          } else {
            assert.ok(
              hz.radius <= hitboxesMod.MAX_GROUND_HAZARD_ZONE_RADIUS,
              `${def.id} ${pathId} T${tier} hazard ${hz.kind} radius (${hz.radius}) > ${hitboxesMod.MAX_GROUND_HAZARD_ZONE_RADIUS}`
            );
          }
        }

        const usesDirectAimedProj =
          (def.archetype === 'cryo' && pathId === 'A') ||
          (def.archetype === 'emp' && pathId === 'B');
        if (!isRadialPulse || usesDirectAimedProj) {
          assert.ok(
            resolvedMaxAoe.splashRadius <= hitboxesMod.MAX_IMPACT_EXPLOSION_RADIUS,
            `${def.id} ${pathId} T${tier} impact splash (${resolvedMaxAoe.splashRadius}) > ${hitboxesMod.MAX_IMPACT_EXPLOSION_RADIUS}`
          );
        }

        assert.ok(resolvedMaxAoe.deathBurstRadius <= hitboxesMod.MAX_DEATH_NOVA_BURST_RADIUS);
        assert.ok(resolvedMaxAoe.periodicNovaRadius <= hitboxesMod.MAX_DEATH_NOVA_BURST_RADIUS);
        assert.ok(resolvedMaxAoe.lanePullRadius <= hitboxesMod.MAX_LANE_PULL_RADIUS);

        // Single-source tooltip parity check: authored hazardZone radius appears verbatim in description when changed
        if (pathId !== 'none') {
          const branch = def.tracks!.paths[pathId];
          const tDef = branch.tiers[tier - 1];
          const prevEff = tier > 1 ? branch.tiers[tier - 2].effects : null;
          assert.equal(
            tDef.description,
            towerPathsMod.generatePathTierDescription(
              branch.deliveryMode,
              tDef.effects,
              prevEff,
              def.baseBarrelCount ?? 1
            )
          );
          if (
            tDef.effects.hazardZone &&
            (!prevEff?.hazardZone ||
              prevEff.hazardZone.radius !== tDef.effects.hazardZone.radius)
          ) {
            assert.equal(
              tDef.description.includes(formatBlastLabel(tDef.effects.hazardZone.radius)),
              true,
              `${def.id} Path ${pathId} T${tier} tooltip ("${tDef.description}") missing formatted ${formatBlastLabel(tDef.effects.hazardZone.radius)} zone radius`
            );
          }
          // Base (unmodified) combat stats match tooltip authored hazard radius 1-to-1
          if (tDef.effects.hazardZone) {
            assert.equal(resolvedBase.hazardZone?.radius, tDef.effects.hazardZone.radius);
          }
        }
      }
    }
  }

  // Verify Pyro flame cone reach is NOT double-multiplied by aoeRadiusMult in SwarmEngine.ts
  const swarmEngineSrc = fsMod.readFileSync(
    pathMod.resolve(process.cwd(), 'src/engine/SwarmEngine.ts'),
    'utf8'
  );
  assert.equal(
    swarmEngineSrc.includes('effRange * mods.aoeRadiusMult'),
    false,
    'Pyro combat cone must not multiply effRange by aoeRadiusMult past its range ring'
  );
  assert.equal(
    swarmEngineSrc.includes('stats.range * extBuff.rangeMult * this.modifiers.aoeRadiusMult'),
    false,
    'Pyro visual flame cone must match stats.range * extBuff.rangeMult 1-to-1'
  );

  // 3. DPR 1 / 2 / 3 Offscreen Stamp Blit Logical Dimension Invariance + Source Audit for 3-Arg drawImage Bugs
  const engineDir = pathMod.resolve(process.cwd(), 'src/engine');
  for (const file of fsMod.readdirSync(engineDir)) {
    if (!file.endsWith('.ts') || file.endsWith('.test.ts')) continue;
    const src = fsMod.readFileSync(pathMod.join(engineDir, file), 'utf8');
    const re = /\.drawImage\s*\(/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src)) !== null) {
      // Walk balanced parentheses from opening '('; 5-arg has 4 top-level commas, 9-arg has 8; raw 3-arg has 2!
      const openIdx = m.index + m[0].length - 1;
      let depth = 1;
      let commas = 0;
      let c = openIdx + 1;
      for (; c < src.length && depth > 0; c++) {
        const ch = src[c];
        if (ch === '(' || ch === '[' || ch === '{') depth++;
        else if (ch === ')' || ch === ']' || ch === '}') depth--;
        else if (ch === ',' && depth === 1) commas++;
      }
      const callText = src.slice(m.index, c);
      assert.ok(
        commas === 4 || commas === 8,
        `Found non-explicit logical-dimension drawImage call in ${file}: ${callText}`
      );
    }
  }

  const prevDoc = (globalThis as { document?: unknown }).document;
  try {
    const createRecordingCtx = (blits?: Array<{ w: number; h: number }>) =>
      ({
        save() {},
        restore() {},
        translate() {},
        rotate() {},
        scale() {},
        setTransform() {},
        clearRect() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        bezierCurveTo() {},
        arc() {},
        ellipse() {},
        rect() {},
        roundRect() {},
        fill() {},
        stroke() {},
        clip() {},
        fillRect() {},
        strokeRect() {},
        setLineDash() {},
        drawImage(...args: unknown[]) {
          if (!blits) return;
          if (args.length === 5) {
            blits.push({ w: Number(args[3]), h: Number(args[4]) });
          } else if (args.length === 9) {
            blits.push({ w: Number(args[7]), h: Number(args[8]) });
          }
        },
        createRadialGradient() {
          return { addColorStop() {} };
        },
        createLinearGradient() {
          return { addColorStop() {} };
        },
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        lineJoin: 'round',
        lineCap: 'round',
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
      }) as unknown as CanvasRenderingContext2D;

    (globalThis as { document?: unknown }).document = {
      documentElement: { dataset: { theme: 'daylight' } },
      createElement(tag: string) {
        if (tag === 'canvas') {
          return {
            width: 64,
            height: 64,
            getContext: () => createRecordingCtx(),
          };
        }
        return {};
      },
    };

    towerRendererMod.clearTowerStampCache();
    enemyRendererMod.clearEnemyStampCache();

    const towerBlitsByDpr: Array<{ w: number; h: number }> = [];
    const enemyBlitsByDpr: Array<{ w: number; h: number }> = [];
    const dprPool = new poolsMod.EnemyPool(8);
    const e0 = dprPool.allocate();
    const brute = enemiesMod.ENEMY_BY_CODE[2];
    dprPool.type[e0] = brute.code;
    dprPool.x[e0] = 100;
    dprPool.y[e0] = 100;
    dprPool.radius[e0] = brute.radius;
    dprPool.hp[e0] = brute.hp * 0.6;
    dprPool.maxHp[e0] = brute.hp;
    dprPool.armor[e0] = brute.armor;

    for (const dpr of [1, 2, 3]) {
      const tBlits: Array<{ w: number; h: number }> = [];
      towerRendererMod.renderTowerSilhouette(createRecordingCtx(tBlits), {
        x: 120,
        y: 120,
        towerId: 'ripper',
        angle: 0.4,
        visualTime: 1.5,
        dprBucket: dpr,
        themeId: 'daylight',
        trackRanks: { damage: 3, fireRate: 3, coreStat: 3, uniquePerk: 5, perkPath: 'B' },
      });
      assert.ok(tBlits.length >= 1, `Expected cached tower base stamp blit at DPR=${dpr}`);
      towerBlitsByDpr.push(tBlits[0]);

      const eBlits: Array<{ w: number; h: number }> = [];
      enemyRendererMod.renderEnemyPool25D(createRecordingCtx(eBlits), {
        pool: dprPool,
        cameraZoom: 1.0,
        dpr,
        visualTime: 1.5,
        dt: 0.016,
        themeId: 'daylight',
        themeIsLight: true,
        canvasTheme: themesMod.resolveLiveCanvasThemePalette('daylight'),
        enemyPackId: 'default',
        packPalette: cosmeticsMod.getEnemySpritePack('default'),
        colourSetId: 'theme-adaptive',
        effectSet: cosmeticsMod.getEffectSet('default'),
        includeOverheadBars: false,
      });
      assert.ok(eBlits.length >= 1, `Expected cached enemy stamp blit at DPR=${dpr}`);
      enemyBlitsByDpr.push(eBlits[0]);
    }

    // Logical world dimensions blitted at DPR 1, 2, and 3 must match to < 1e-6!
    for (let i = 1; i < 3; i++) {
      assert.ok(Math.abs(towerBlitsByDpr[i].w - towerBlitsByDpr[0].w) < 1e-6);
      assert.ok(Math.abs(towerBlitsByDpr[i].h - towerBlitsByDpr[0].h) < 1e-6);
      assert.ok(Math.abs(enemyBlitsByDpr[i].w - enemyBlitsByDpr[0].w) < 1e-6);
      assert.ok(Math.abs(enemyBlitsByDpr[i].h - enemyBlitsByDpr[0].h) < 1e-6);
    }

    // 4. Z-Order Check: Enemy Overhead HP Bars Render Strictly After Projectiles & Particles
    const idxEnemiesCall = swarmEngineSrc.indexOf('this.renderEnemiesBatched(ctx);');
    const idxProjCall = swarmEngineSrc.indexOf('this.renderProjectiles(ctx);');
    const idxPartCall = swarmEngineSrc.indexOf('this.renderParticles(ctx);');
    const idxBarsCall = swarmEngineSrc.indexOf('this.renderEnemyOverheadBars(ctx);');
    assert.ok(idxEnemiesCall > 0 && idxProjCall > idxEnemiesCall);
    assert.ok(idxPartCall > idxProjCall && idxBarsCall > idxPartCall);

    let barRectCount = 0;
    const barSpyCtx = createRecordingCtx();
    barSpyCtx.fillRect = () => {
      barRectCount++;
    };
    enemyRendererMod.renderEnemyOverheadBars25D(barSpyCtx, {
      pool: dprPool,
      themeIsLight: true,
      canvasTheme: themesMod.resolveLiveCanvasThemePalette('daylight'),
      packPalette: cosmeticsMod.getEnemySpritePack('default'),
    });
    assert.ok(barRectCount >= 2, 'Dedicated top-layer renderEnemyOverheadBars25D must draw damaged enemy HP bars');
  } finally {
    (globalThis as { document?: unknown }).document = prevDoc;
  }

  // 5. SF1: Save Code Backwards Compatibility & v0.18.2-alpha Changelog Highlights
  const sampleSave = saveMod.createDefaultSave();
  const sf1Code = saveMod.exportSaveCode(sampleSave);
  assert.equal(sf1Code.startsWith('SF1:'), true);
  const imported = saveMod.importSaveCode(sf1Code);
  assert.equal(imported.ok, true);

  const v182 = CHANGELOG.find((e) => e.version === 'v0.18.2-alpha')!;
  assert.ok(v182, 'Missing v0.18.2-alpha changelog entry');
  const segs182 = v182.changes.flatMap((line) => parseChangelogHighlightSegments(line));
  const highlighted182 = new Set(
    segs182.filter((s) => s.tone !== 'plain').map((s) => s.text)
  );
  for (const kw of ['Ripper', 'Turrets', 'Graphics', 'Balance']) {
    assert.equal(highlighted182.has(kw), true, `Expected changelog highlight on "${kw}"`);
  }
});

// ============================================================================
// v0.18.3-alpha — SHARED 4-TAB ARMOURY LOADOUT, PRESETS, ACCESSIBILITY & DYNAMIC ROADMAP
// ============================================================================
test('v0.18.3-alpha Part A: Vulcan-free canDeployLoadout, dynamic 1..N slot hotkeys, 3 Quick-Swap Presets, Relic sync, SF1: migration & WCAG AA >= 4.5:1 theme contrast', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = path.resolve(process.cwd());

  const loadoutMod = await import('../config/loadout');
  const progMod = await import('./progression');

  // 1. Vulcan-free deployment rule: >= 1 unlocked combat turret of ANY kind deploys; 0 turrets & barricade-only fail
  const unlocked = ['vulcan', 'pyro', 'cryo', 'gunboat', 'barricade'];
  assert.equal(
    loadoutMod.canDeployLoadout([null, 'cryo', null, null, null, null, null, null], 4, unlocked),
    true,
    'Single non-Vulcan turret in slot 2 with leading/trailing empties must deploy'
  );
  assert.equal(
    loadoutMod.canDeployLoadout(['gunboat', null, 'pyro', null, null, null, null, null], 4, unlocked),
    true,
    'Vulcan-free Gunboat + Pyro combo must deploy'
  );
  assert.equal(
    loadoutMod.canDeployLoadout([null, null, null, null, null, null, null, null], 4, unlocked),
    false,
    '0 equipped turrets must be rejected'
  );
  assert.equal(
    loadoutMod.canDeployLoadout(['barricade', null, null, null, null, null, null, null], 4, unlocked),
    false,
    'Map Trap Slot (barricade) alone is not a loadout slot turret'
  );
  assert.equal(
    loadoutMod.canDeployLoadout([null, null, null, null, 'pyro', null, null, null], 4, unlocked),
    false,
    'Turret sitting in locked slot 5 while only 4 slots are unlocked must not count'
  );

  // 2. Dynamic 1..N slot hotkeys follow current slot order (compacting empty holes cleanly)
  const sparseLoadout = [null, 'cryo', null, 'pyro', null, null, null, null];
  assert.deepEqual(
    loadoutMod.getEquippedTowerIds(sparseLoadout, 4),
    ['cryo', 'pyro'],
    'Dynamic 1..N hotkeys follow current equipped slot order'
  );

  // 3. Duplicate / invalid legacy SF1: migration & 3 Quick-Swap Presets + Black Market Relic sync
  let save = progMod.createDefaultSave();
  save = {
    ...save,
    unlockedTowers: ['vulcan', 'pyro', 'cryo', 'mortar', 'barricade'],
    unlockedLoadoutSlots: 5,
    equippedLoadout: ['cryo', 'cryo', 'unknown_turret', 'barricade', 'mortar', 'pyro', null, null],
    blackMarket: {
      ...save.blackMarket!,
      ownedRelics: ['field_calipers', 'thermite_primer', 'spotter_optics'],
      relicsOwned: {
        field_calipers: 1,
        thermite_primer: 1,
        spotter_optics: 1,
      },
      equippedRelics: ['field_calipers', 'thermite_primer'],
    },
  };

  const migrated = progMod.migrateSaveData(save);
  assert.deepEqual(
    migrated.equippedLoadout,
    ['cryo', null, null, null, 'mortar', null, null, null],
    'Migration must deduplicate turrets, strip unknown/barricade IDs, and clear slots beyond unlockedSlots'
  );
  assert.equal(migrated.loadoutPresets?.length, 3);
  assert.deepEqual(migrated.loadoutPresets, [null, null, null]);

  // Save Preset 1 (Cryo + Mortar + 2 Relics), then switch active loadout to Pyro-only + Spotter Optics
  let withPreset = progMod.saveLoadoutPresetInSave(migrated, 0, 'Frost Artillery');
  withPreset = progMod.updateEquippedLoadoutInSave(withPreset, [
    'pyro',
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
  withPreset = progMod.toggleEquipRelicInSave(withPreset, 'field_calipers'); // unequip
  withPreset = progMod.toggleEquipRelicInSave(withPreset, 'thermite_primer'); // unequip
  withPreset = progMod.toggleEquipRelicInSave(withPreset, 'spotter_optics'); // equip

  assert.deepEqual(
    loadoutMod.getEquippedTowerIds(progMod.getEquippedLoadout(withPreset), 5),
    ['pyro']
  );
  assert.deepEqual(withPreset.blackMarket?.equippedRelics, ['spotter_optics']);

  // Round-trip through SF1: portable save code
  const code = progMod.exportSaveCode(withPreset);
  assert.equal(code.startsWith('SF1:'), true);
  const decoded = progMod.importSaveCode(code);
  assert.equal(decoded.ok, true);
  if (!decoded.ok) throw new Error('Expected SF1 import to succeed');

  // Apply Preset 1 back -> restores Cryo + Mortar AND both synced Black Market Relics!
  const restored = progMod.applyLoadoutPresetInSave(decoded.save, 0);
  assert.deepEqual(
    restored.equippedLoadout,
    ['cryo', null, null, null, 'mortar', null, null, null]
  );
  assert.deepEqual(restored.blackMarket?.equippedRelics, [
    'field_calipers',
    'thermite_primer',
  ]);

  // 4. Shared 4-Tab ArmouryModal, Contextual Footer CTAs & UK Armoury Copy Checks
  const armorySrc = fs.readFileSync(
    path.join(root, 'src/components/ArmoryModal.tsx'),
    'utf8'
  );
  const endModalSrc = fs.readFileSync(
    path.join(root, 'src/components/EndModal.tsx'),
    'utf8'
  );
  const titleSrc = fs.readFileSync(
    path.join(root, 'src/components/TitleScreen.tsx'),
    'utf8'
  );

  for (const tabId of ['loadout', 'towers', 'skills', 'crates']) {
    assert.equal(
      armorySrc.includes(`id: '${tabId}'`),
      true,
      `Shared ArmouryModal must include "${tabId}" tab`
    );
  }
  assert.equal(armorySrc.includes('Equip at least 1 turret to deploy'), true);
  assert.equal(armorySrc.includes('RETRY SECTOR'), true);
  assert.equal(armorySrc.includes('DEPLOY NEXT SECTOR'), true);
  assert.equal(armorySrc.includes('APPLY & RESTART'), true);
  assert.equal(armorySrc.includes('data-testid="armory-presets-bar"'), true);
  assert.equal(armorySrc.includes('data-testid="armory-relic-loadout"'), true);
  assert.equal(armorySrc.includes('data-testid="armory-sector-threat-preview"'), true);
  assert.equal(
    /\#[0-9a-fA-F]{3,8}/.test(armorySrc),
    false,
    'ArmoryModal must strictly use --sf-* CSS tokens with zero hardcoded hex colors'
  );
  assert.equal(endModalSrc.includes('ARMOURY · LOADOUT &amp; UPGRADES'), true);
  assert.equal(endModalSrc.includes('data-testid="pause-edit-loadout-btn"'), true);
  assert.equal(titleSrc.includes("label: 'Armoury'"), true);

  // 5. Automated WCAG 2.1 AA (>= 4.5:1) Contrast Check on Active Accent Tabs across all 12 Themes
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
  const parseHexRgb = (hex: string): [number, number, number] => {
    const clean = hex.replace('#', '').trim();
    const full =
      clean.length === 3
        ? clean
            .split('')
            .map((c) => c + c)
            .join('')
        : clean;
    return [
      parseInt(full.slice(0, 2), 16),
      parseInt(full.slice(2, 4), 16),
      parseInt(full.slice(4, 6), 16),
    ];
  };
  const relLum = ([r, g, b]: [number, number, number]): number => {
    const chan = (v: number) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
  };
  const contrastRatio = (hexA: string, hexB: string): number => {
    const l1 = relLum(parseHexRgb(hexA));
    const l2 = relLum(parseHexRgb(hexB));
    const bright = Math.max(l1, l2);
    const dark = Math.min(l1, l2);
    return (bright + 0.05) / (dark + 0.05);
  };

  const themeBlockRegex = /\[data-theme="([^"]+)"\]\s*\{([^}]+)\}/g;
  const auditedThemes = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = themeBlockRegex.exec(cssSrc)) !== null) {
    const themeName = match[1];
    const body = match[2];
    const accentMatch = body.match(/--sf-accent:\s*(#[0-9a-fA-F]{3,6})\s*;/);
    const fgMatch = body.match(/--sf-accent-fg:\s*(#[0-9a-fA-F]{3,6})\s*;/);
    if (!accentMatch && !fgMatch) continue;
    assert.ok(accentMatch && fgMatch, `Missing --sf-accent / --sf-accent-fg on theme ${themeName}`);
    const ratio = contrastRatio(accentMatch[1], fgMatch[1]);
    assert.ok(
      ratio >= 4.5,
      `Theme "${themeName}" active tab contrast ${ratio.toFixed(2)}:1 is below WCAG AA 4.5:1`
    );
    auditedThemes.add(themeName);
  }
  assert.equal(auditedThemes.size, 12, 'Expected all 12 themes in index.css to be audited for WCAG AA contrast');
});

test('v0.18.3-alpha Part B: Interactive Journey Roadmap single source of truth, 4 automated sync guards & Mandatory Roadmap Sync Rule', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = path.resolve(process.cwd());

  const roadmapMod = await import('../data/roadmap');

  // Guard 1–3: Live validateRoadmapIntegrity passes for CURRENT_VERSION ('v0.18.3-alpha')
  const liveValidation = roadmapMod.validateRoadmapIntegrity(
    roadmapMod.ROADMAP_JOURNEY_NODES,
    CURRENT_VERSION
  );
  assert.deepEqual(liveValidation.errors, []);
  assert.equal(liveValidation.valid, true);

  // Guard 1 negative test: Bumping CURRENT_VERSION without syncing roadmap.ts must fail validation
  const staleVersionCheck = roadmapMod.validateRoadmapIntegrity(
    roadmapMod.ROADMAP_JOURNEY_NODES,
    'v0.99.0-alpha'
  );
  assert.equal(staleVersionCheck.valid, false);
  assert.equal(
    staleVersionCheck.errors.some((e) => e.includes('v0.99.0-alpha')),
    true
  );

  // Guard 2 negative test: Removing all `up_next` nodes during alpha/beta must fail validation
  const withoutUpNext = roadmapMod.ROADMAP_JOURNEY_NODES.map((n) =>
    n.status === 'up_next' ? { ...n, status: 'planned' as const } : n
  );
  const emptyUpNextCheck = roadmapMod.validateRoadmapIntegrity(
    withoutUpNext,
    CURRENT_VERSION
  );
  assert.equal(emptyUpNextCheck.valid, false);

  // Guard 3 negative test: Duplicate IDs or `up_next` sharing a shipped `linkedVersion` must fail
  const duplicateVersionNodes = [
    ...roadmapMod.ROADMAP_JOURNEY_NODES,
    {
      ...roadmapMod.ROADMAP_JOURNEY_NODES[0],
      id: 'bad-up-next-collision',
      phase: 'next' as const,
      status: 'up_next' as const,
      linkedVersion: CURRENT_VERSION,
    },
  ];
  const collisionCheck = roadmapMod.validateRoadmapIntegrity(
    duplicateVersionNodes,
    CURRENT_VERSION
  );
  assert.equal(collisionCheck.valid, false);

  // Guard 4: Compact roadmap helper returns non-empty current + next stops during alpha
  const compact = roadmapMod.getCompactRoadmapSummary(
    roadmapMod.ROADMAP_JOURNEY_NODES,
    CURRENT_VERSION
  );
  assert.equal(compact.currentNode.linkedVersion, CURRENT_VERSION);
  assert.equal(compact.currentNode.phase, 'now');
  assert.ok(compact.nextNode, 'Compact roadmap summary must expose a live Up Next stop in alpha');
  assert.equal(compact.nextNode.linkedVersion, 'v0.20.0-alpha');
  assert.ok(compact.upNextCount >= 1);
  assert.ok(compact.historyCount >= 7);
  assert.ok(compact.plannedCount >= 5);
  assert.ok(compact.conceptCount >= 5);
  assert.ok(compact.launchNode);

  // Verify already-shipped features (Docked PC Panel, Cloning, Mortar Scatter, OST, Dual 5-Tier Paths) are NOT listed as planned
  const nonShippedTitles = roadmapMod.ROADMAP_JOURNEY_NODES
    .filter((n) => n.status !== 'shipped')
    .map((n) => `${n.title} ${n.summary}`)
    .join(' ');
  assert.equal(/Mortar Distance-Based Scatter/i.test(nonShippedTitles), false);
  assert.equal(/Docked PC Side Panel/i.test(nonShippedTitles), false);

  // Verify ChangelogModal interactive track + keyboard nav + theme token compliance
  const changelogModalSrc = fs.readFileSync(
    path.join(root, 'src/components/ChangelogModal.tsx'),
    'utf8'
  );
  assert.equal(changelogModalSrc.includes('data-testid="roadmap-compact-strip"'), true);
  assert.equal(changelogModalSrc.includes('data-testid="roadmap-timeline-track"'), true);
  assert.equal(changelogModalSrc.includes('data-testid="roadmap-detail-card"'), true);
  assert.equal(changelogModalSrc.includes("e.key === 'ArrowRight'"), true);
  assert.equal(changelogModalSrc.includes("e.key === 'ArrowLeft'"), true);
  assert.equal(changelogModalSrc.includes("isCurrentHere ? 'step' : undefined"), true);
  assert.equal(
    /\#[0-9a-fA-F]{3,8}/.test(changelogModalSrc),
    false,
    'ChangelogModal must strictly use --sf-* CSS tokens with zero hardcoded hex colors'
  );

  // Verify .agents/rules/swarmfront.md Mandatory Roadmap Sync Rule & v0.18.3-alpha changelog highlights
  const rulesSrc = fs.readFileSync(
    path.join(root, '.agents/rules/swarmfront.md'),
    'utf8'
  );
  assert.equal(rulesSrc.includes('Roadmap Sync:'), true);
  assert.equal(rulesSrc.includes('src/data/roadmap.ts'), true);

  const v183 = CHANGELOG.find((e) => e.version === 'v0.18.3-alpha')!;
  assert.ok(v183);
  assert.equal(v183.version, 'v0.18.3-alpha');
  const segs183 = v183.changes.flatMap((line) => parseChangelogHighlightSegments(line));
  const highlighted183 = new Set(
    segs183.filter((s) => s.tone !== 'plain').map((s) => s.text)
  );
  for (const kw of ['Armoury', 'Loadout', 'Roadmap', 'Accessibility']) {
    assert.equal(highlighted183.has(kw), true, `Expected changelog highlight on "${kw}"`);
  }
});

// =============================================================================
// v0.18.4-alpha — SNAKING STREAMS, TIP-TO-BASE BARREL GLOW, WISPS & ADMIN HUD
// =============================================================================
test('v0.18.4-alpha: Pooled snaking streams, short-lived decals, layer z-order, barrelHeat creep, muzzle-tip wisps & mobile Admin HUD', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = path.resolve(process.cwd());

  const streamMod = await import('./streamVfx');
  const rendererMod = await import('./towerRenderer');
  const hitboxesMod = await import('./hitboxes');
  const towersMod = await import('../config/towers');
  const roadmapMod = await import('../data/roadmap');
  const progMod = await import('./progression');

  // 1. Pooled ring-buffer node reuse, zero unbounded growth & launch-vector retention (swivel bends stream)
  const pool = new streamMod.SnakingStreamPool(8, 24);
  const decals = new streamMod.StreamGroundDecalPool(48, 18);
  let t = 0;
  for (let i = 0; i < 600; i++) {
    t += 0.016;
    const swivelAngle = i < 30 ? 0 : Math.PI * 0.5;
    pool.emitNozzleSample({
      towerInstanceId: 101 + (i % 12), // exceed 8 slots to prove eviction/reuse
      nozzleIndex: 0,
      presetId: 'fire',
      muzzleX: 100,
      muzzleY: 100,
      launchAngle: swivelAngle,
      maxReach: 120,
      streamWidth: 14,
      nozzleWidth: 7,
      decalRadius: 20,
      ignoresLos: true,
      dt: 0.016,
      time: t,
    });
    pool.step(0.016, [], decals);
  }
  assert.ok(pool.activeCount <= 8, `Stream slot count ${pool.activeCount} exceeded maxSlots 8`);
  assert.ok(
    pool.getTotalActiveNodes() <= 8 * 24,
    `Total active nodes ${pool.getTotalActiveNodes()} exceeded fixed buffer`
  );

  // Verify launch-vector retention: fire straight right (+X), then swivel down (+Y)
  pool.reset();
  decals.reset();
  for (let k = 0; k < 6; k++) {
    pool.emitNozzleSample({
      towerInstanceId: 7,
      nozzleIndex: 0,
      presetId: 'acidJet',
      muzzleX: 50,
      muzzleY: 50,
      launchAngle: 0,
      maxReach: 140,
      streamWidth: 12,
      nozzleWidth: 6.5,
      decalRadius: 18,
      ignoresLos: true,
      dt: 0.03,
      time: k * 0.03,
    });
    pool.step(0.03, [], null);
  }
  const oldestSlot = pool.findOrAcquireSlot(7, 0);
  const oldBase = oldestSlot * pool.nodesPerStream;
  let foundRightwardNode = false;
  for (let n = 0; n < pool.nodesPerStream; n++) {
    if (pool.nodeActive[oldBase + n] === 1 && pool.nodeX[oldBase + n] > 60) {
      foundRightwardNode = true;
    }
  }
  assert.equal(foundRightwardNode, true, 'Initial nodes must travel along launch angle +X');

  // Swivel to +PI/2 (downward): old node continues right while newly emitted node travels downward
  pool.emitNozzleSample({
    towerInstanceId: 7,
    nozzleIndex: 0,
    presetId: 'acidJet',
    muzzleX: 50,
    muzzleY: 50,
    launchAngle: Math.PI * 0.5,
    maxReach: 140,
    streamWidth: 12,
    nozzleWidth: 6.5,
    decalRadius: 18,
    ignoresLos: true,
    dt: 0.03,
    time: 0.21,
  });
  pool.step(0.03, [], null);
  let hasRightNode = false;
  let hasDownNode = false;
  for (let n = 0; n < pool.nodesPerStream; n++) {
    if (pool.nodeActive[oldBase + n] === 0) continue;
    if (pool.nodeVx[oldBase + n] > 40) hasRightNode = true;
    if (pool.nodeVy[oldBase + n] > 100) hasDownNode = true;
  }
  assert.equal(hasRightNode, true, 'Older nodes must retain original +X launch velocity on swivel');
  assert.equal(hasDownNode, true, 'New nodes must emit along updated +Y launch velocity');

  // 2. Ground Decal Pool: global cap (48), per-kind cap (18), merge/refresh, and short Acid puddle lifetime (2.5-3.5s)
  const acidLife = streamMod.STREAM_PRESETS.acidJet.decalLifetimeSec;
  assert.ok(acidLife >= 2.5 && acidLife <= 3.5, `Acid blight_pool lifetime ${acidLife}s must be within 2.5-3.5s`);
  decals.reset();
  for (let i = 0; i < 40; i++) {
    decals.spawn({
      kind: 'blight_pool',
      x: i * 80,
      y: 100,
      radius: 20,
      sourceTowerInstanceId: 1,
    });
  }
  assert.equal(decals.countActiveByKind('blight_pool'), 18, 'Per-kind decal cap must strictly hold at 18');
  assert.ok(decals.activeCount <= 48, 'Global decal cap must strictly hold at 48');

  // Overlap merge/refresh check
  decals.reset();
  const d0 = decals.spawn({ kind: 'napalm_patch', x: 200, y: 200, radius: 22, sourceTowerInstanceId: 2 });
  const d1 = decals.spawn({ kind: 'napalm_patch', x: 206, y: 204, radius: 22, sourceTowerInstanceId: 2 });
  assert.equal(d0, d1, 'Overlapping same-kind patches must merge/refresh instead of stacking');
  assert.equal(decals.activeCount, 1);

  // Short blight_pool expiration check
  decals.reset();
  decals.spawn({ kind: 'blight_pool', x: 300, y: 300, radius: 20, sourceTowerInstanceId: 3 });
  assert.equal(decals.countActiveByKind('blight_pool'), 1);
  for (let s = 0; s < 36; s++) decals.step(0.1); // 3.6s total
  assert.equal(decals.countActiveByKind('blight_pool'), 0, 'Short-lived acid puddle must expire within 3.6s');

  // 3. Single-source width/hitbox parity & road-width scale clamping
  const pyroGeom = streamMod.resolveStreamGeometry({
    towerId: 'pyro',
    pathId: 'A',
    pathTier: 5,
    range: 172,
    coneAngleRad: 1.6,
    nozzleCount: 3,
  });
  assert.ok(pyroGeom.streamWidth <= hitboxesMod.LANE_VISUAL_WIDTH * 0.62 + 1e-6);
  assert.equal(pyroGeom.hitHalfWidth, Number((pyroGeom.streamWidth * 0.5).toFixed(2)));
  assert.ok(pyroGeom.decalRadius <= hitboxesMod.MAX_GROUND_HAZARD_ZONE_RADIUS);
  const acidGeomB = streamMod.resolveStreamGeometry({
    towerId: 'acid',
    pathId: 'B',
    pathTier: 5,
    range: 200,
    splashRadius: 80,
    nozzleCount: 3,
  });
  const acidGeomA = streamMod.resolveStreamGeometry({
    towerId: 'acid',
    pathId: 'A',
    pathTier: 5,
    range: 200,
    splashRadius: 80,
    nozzleCount: 3,
  });
  assert.ok(acidGeomB.streamWidth >= acidGeomA.streamWidth, 'Acid Path B mist should be at least as wide as Path A jet');

  // 4. Preset Separation Audit (Pyro A vs B, Acid A vs B, Cryo untouched)
  assert.equal(streamMod.resolveTowerStreamPreset('pyro', 'none', 0), 'fire');
  assert.equal(streamMod.resolveTowerStreamPreset('pyro', 'A', 5), 'fire');
  assert.equal(streamMod.resolveTowerStreamPreset('pyro', 'B', 5), null, 'Pyro Path B rockets must have zero stream crossover');
  assert.equal(streamMod.resolveTowerStreamPreset('acid', 'none', 0), 'acidJet');
  assert.equal(streamMod.resolveTowerStreamPreset('acid', 'A', 5), 'acidJet');
  assert.equal(streamMod.resolveTowerStreamPreset('acid', 'B', 5), 'aerosolMist');
  assert.equal(streamMod.resolveTowerStreamPreset('cryo', 'none', 0), null, 'Cryo Base uses radial rings (not cone puffs)');
  assert.equal(streamMod.resolveTowerStreamPreset('cryo', 'A', 5), null);
  assert.equal(streamMod.resolveTowerStreamPreset('cryo', 'B', 5), null);
  assert.equal(streamMod.resolveTowerStreamPreset('radar', 'none', 0), null);
  assert.equal(streamMod.resolveTowerStreamPreset('barricade', 'none', 0), null);

  // 5. Gradual tip-to-base barrelHeat (clamped dt), creep curve, exact muzzle-tip wisp origin & Radar/Trap exclusion
  assert.equal(rendererMod.computeBarrelHeatCreepFraction(0), 0);
  const lowCreep = rendererMod.computeBarrelHeatCreepFraction(0.15);
  const highCreep = rendererMod.computeBarrelHeatCreepFraction(1.0);
  assert.ok(lowCreep > 0 && lowCreep < 0.25, `Low heat creep (${lowCreep}) must stay near muzzle tip`);
  assert.ok(highCreep > lowCreep && highCreep <= 0.85, `Peak creep (${highCreep}) must stay <= 85%`);

  // Huge background-tab dt clamp check
  const bigDtVis = rendererMod.createDefaultTurretVisualRuntime();
  rendererMod.stepTurretVisualState(bigDtVis, {
    archetype: 'flamethrower',
    towerId: 'pyro',
    dt: 5.0, // huge tab-resume dt
    firedThisStep: false,
    firingContinuous: true,
    cooldown: 0,
    fireInterval: 0.15,
  });
  assert.ok(bigDtVis.barrelHeat < 0.1, `dt=5.0 must clamp cleanly so barrelHeat (${bigDtVis.barrelHeat}) never spikes to 1.0`);

  // Exact muzzle-tip wisp origin parity
  const vulcanMuzzles = rendererMod.getTowerMuzzleWorldPositions('vulcan', 200, 150, 0.7, 'A', 3);
  const wispOrigin = rendererMod.computeMuzzleWispOrigin('vulcan', 200, 150, 0.7, 'A', 3, 0xffff, 0);
  assert.ok(wispOrigin);
  assert.equal(wispOrigin.x, vulcanMuzzles[0].x);
  assert.equal(wispOrigin.y, vulcanMuzzles[0].y);

  // Radar & Trap Blueprint strictly excluded
  for (const id of ['radar', 'barricade'] as const) {
    const prof = rendererMod.resolveTurretBarrelVfxProfile(id, id, 'none', 0);
    assert.equal(prof.enabled, false);
    assert.equal(prof.glowStyle, 'none');
    assert.equal(prof.wispStyle, 'none');
    assert.equal(rendererMod.computeMuzzleWispOrigin(id, 100, 100, 0), null);
    const rv = rendererMod.createDefaultTurretVisualRuntime();
    const step = rendererMod.stepTurretVisualState(rv, {
      archetype: id,
      towerId: id,
      dt: 0.05,
      firedThisStep: true,
      firingContinuous: true,
      cooldown: 0,
      fireInterval: 0.2,
    });
    assert.equal(rv.barrelHeat, 0);
    assert.equal(step.emitVentWisp, false);
  }

  // Cryo & Acid must use frost/chemical vapor (never grey cordite gun smoke)
  assert.equal(rendererMod.resolveTurretBarrelVfxProfile('cryo', 'cryo', 'A', 3).wispStyle, 'frost_vapor');
  assert.equal(rendererMod.resolveTurretBarrelVfxProfile('acid', 'acid', 'A', 3).wispStyle, 'chemical_vapor');
  assert.equal(rendererMod.resolveTurretBarrelVfxProfile('ripper', 'ripper', 'A', 3).wispStyle, 'none');
  assert.equal(rendererMod.resolveTurretBarrelVfxProfile('thumper', 'thumper', 'B', 3).wispStyle, 'none');
  assert.equal(towersMod.TOWER_DEFS.length, 17, 'All 17 roster entries must remain present');

  // 6. Layer Z-order & Zero shadowBlur guard + GameHud narrow wrap guard + Roadmap sync + SF1 save compatibility
  const engineSrc = fs.readFileSync(path.join(root, 'src/engine/SwarmEngine.ts'), 'utf8');
  const idxDecals = engineSrc.indexOf('this.renderStreamDecals(ctx);');
  const idxStreams = engineSrc.indexOf('this.renderSnakingStreams(ctx);');
  const idxTowers = engineSrc.indexOf('this.renderPlacedTowers(ctx);');
  const idxEnemies = engineSrc.indexOf('this.renderEnemiesBatched(ctx);');
  const idxBars = engineSrc.indexOf('this.renderEnemyOverheadBars(ctx);');
  assert.ok(idxDecals > 0 && idxDecals < idxTowers && idxTowers < idxEnemies, 'Ground decals must stay strictly below towers and enemies');
  assert.ok(idxEnemies < idxStreams && idxStreams < idxBars, 'Airborne L8 streams must render strictly above enemies/towers and below L9 HP bars');

  const streamSrc = fs.readFileSync(path.join(root, 'src/engine/streamVfx.ts'), 'utf8');
  assert.equal(/\.shadowBlur\s*=\s*[1-9]/.test(streamSrc), false, 'streamVfx.ts must not use shadowBlur');

  const hudSrc = fs.readFileSync(path.join(root, 'src/components/GameHud.tsx'), 'utf8');
  assert.equal(hudSrc.includes('flex-wrap sm:flex-nowrap'), true, 'TopHudBar must wrap cleanly on narrow 390px screens with Admin Mode active');
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(hudSrc), false, 'GameHud.tsx must not hardcode hex colors');

  const roadmapVal = roadmapMod.validateRoadmapIntegrity(roadmapMod.ROADMAP_JOURNEY_NODES, CURRENT_VERSION);
  assert.equal(roadmapVal.valid, true, `Roadmap validation failed: ${roadmapVal.errors.join('; ')}`);

  const sf1Code = progMod.exportSaveCode(progMod.createDefaultSave());
  assert.equal(sf1Code.startsWith('SF1:'), true);
  assert.equal(progMod.importSaveCode(sf1Code).ok, true);
});

// =============================================================================
// v0.18.5-alpha — TURN SPEEDS, STICKY TARGETING, STREAM SEVER & RULES CLARIFICATION
// =============================================================================
test('v0.18.5-alpha: Shortest-arc rotation, overshoot clamping, sticky targeting, fire-gate, stream severing, 17-entry config & rules line', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = path.resolve(process.cwd());

  const aimingMod = await import('./towerAiming');
  const streamMod = await import('./streamVfx');
  const poolsMod = await import('./pools');
  const towersMod = await import('../config/towers');
  const roadmapMod = await import('../data/roadmap');
  const progMod = await import('./progression');

  // 1. Shortest-arc -PI / +PI wraparound (+170° -> -170° crosses seam by +20°, never -340°)
  const startRad = (170 * Math.PI) / 180;
  const targetRad = (-170 * Math.PI) / 180;
  const stepRes = aimingMod.stepTurretRotation(startRad, targetRad, 200, 0.05); // max 10° step
  const stepDeg = (aimingMod.normalizeAngleDelta(stepRes.angle, startRad) * 180) / Math.PI;
  assert.ok(stepDeg > 9.5 && stepDeg < 10.5, `Expected +10° shortest-arc step across seam, got ${stepDeg.toFixed(2)}°`);
  assert.ok(
    Math.abs((stepRes.remainingDeltaRad * 180) / Math.PI - 10) < 0.25,
    'Remaining delta after +10° step of 20° gap must be ~10°'
  );

  // 2. Fixed-step overshoot clamping under large dt / 5x speed
  const clamped = aimingMod.stepTurretRotation(0, 0.35, 360, 2.0);
  assert.ok(Math.abs(clamped.angle - 0.35) < 1e-6, 'Rotation must clamp tightly at target without overshoot');
  assert.equal(clamped.remainingDeltaRad, 0);

  // 3. Fire-gate cone holds shots on 180° flips until barrel rotates within aimToleranceDeg
  const flipRot = aimingMod.stepTurretRotation(0, Math.PI, 220, 0.1); // turns 22°, leaves 158°
  assert.equal(aimingMod.isWithinAimTolerance(flipRot.remainingDeltaRad, 22), false);
  const almostThere = aimingMod.stepTurretRotation(0, (18 * Math.PI) / 180, 220, 0.02);
  assert.equal(aimingMod.isWithinAimTolerance(almostThere.remainingDeltaRad, 22), true);

  // 4. Sticky targeting: immediate re-acquire on kill/exit, anti-flicker hold, margin/dwell switch, manual override
  assert.equal(
    aimingMod.shouldSwitchStickyTarget({
      priority: 'first',
      lockedValid: false,
      lockedIdx: 5,
      challengerIdx: 8,
      lockedMetric: 100,
      challengerMetric: 120,
      dwellElapsed: 0.01,
      stickyLeadMargin: 0.12,
      stickyDwellSec: 0.3,
    }),
    true,
    'Dead/exited target must immediately re-acquire with zero pause'
  );
  assert.equal(
    aimingMod.shouldSwitchStickyTarget({
      priority: 'first',
      lockedValid: true,
      lockedIdx: 5,
      challengerIdx: 8,
      lockedMetric: 200,
      challengerMetric: 190, // only 5% ahead (< 12% margin)
      dwellElapsed: 0.1, // < 0.30s dwell
      stickyLeadMargin: 0.12,
      stickyDwellSec: 0.3,
    }),
    false,
    'Must hold current target against minor 5% overlap challenger within dwell'
  );
  assert.equal(
    aimingMod.shouldSwitchStickyTarget({
      priority: 'first',
      lockedValid: true,
      lockedIdx: 5,
      challengerIdx: 8,
      lockedMetric: 200,
      challengerMetric: 160, // 20% ahead (>= 12% margin)
      dwellElapsed: 0.05,
      stickyLeadMargin: 0.12,
      stickyDwellSec: 0.3,
    }),
    true,
    'Must switch immediately when challenger leads by >= margin'
  );
  assert.equal(
    aimingMod.shouldSwitchStickyTarget({
      priority: 'strongest',
      lockedValid: true,
      lockedIdx: 5,
      challengerIdx: 8,
      lockedMetric: 100,
      challengerMetric: 104,
      dwellElapsed: 0.35, // >= 0.30s dwell
      stickyLeadMargin: 0.12,
      stickyDwellSec: 0.3,
    }),
    true,
    'Must switch once dwell time elapses'
  );
  assert.equal(
    aimingMod.shouldSwitchStickyTarget({
      priority: 'strongest',
      lockedValid: true,
      lockedIdx: 5,
      challengerIdx: 8,
      lockedMetric: 100,
      challengerMetric: 102,
      dwellElapsed: 0.01,
      stickyLeadMargin: 0.12,
      stickyDwellSec: 0.3,
      manualOverride: true,
    }),
    true,
    'Manual priority override must bypass dwell/hysteresis immediately'
  );

  // EnemyPool generation tracking guarantees recycled slot identity never aliases old lock
  const ep = new poolsMod.EnemyPool(8);
  const eIdx0 = ep.allocate();
  const gen0 = ep.generation[eIdx0];
  assert.ok(gen0 > 0);
  ep.release(eIdx0);
  const eIdx1 = ep.allocate();
  assert.equal(eIdx1, eIdx0);
  assert.notEqual(ep.generation[eIdx1], gen0, 'Reused enemy slot must receive a fresh generation ID');

  // 5. Stream-ribbon Option 1: sweep-spray on small turns, clean sever on big flips (zero node leaks)
  assert.equal(aimingMod.evaluateStreamTurnAction((28 * Math.PI) / 180, 22, 40, false), 'emit');
  assert.equal(aimingMod.evaluateStreamTurnAction((65 * Math.PI) / 180, 22, 40, false), 'sever_and_hold');
  assert.equal(aimingMod.evaluateStreamTurnAction((30 * Math.PI) / 180, 22, 40, true), 'sever_and_hold');
  assert.equal(aimingMod.evaluateStreamTurnAction((18 * Math.PI) / 180, 22, 40, true), 'emit');

  const sp = new streamMod.SnakingStreamPool(8, 24);
  const sSlot = sp.emitNozzleSample({
    towerInstanceId: 42,
    nozzleIndex: 0,
    presetId: 'fire',
    muzzleX: 100,
    muzzleY: 100,
    launchAngle: 0,
    maxReach: 115,
    streamWidth: 14,
    nozzleWidth: 7,
    decalRadius: 18,
    ignoresLos: true,
    dt: 0.03,
    time: 0.03,
  });
  const segBefore = sp.slotSegmentId[sSlot];
  const nodesBefore = sp.getTotalActiveNodes();
  assert.ok(nodesBefore > 0);
  sp.severTowerStreams(42);
  assert.equal(sp.slotSegmentId[sSlot], segBefore + 1, 'severTowerStreams must bump segment ID');
  assert.equal(sp.getTotalActiveNodes(), nodesBefore, 'Severing must leave old nodes alive to fade naturally');
  // Emit fresh node after flip -> stamped with new segment ID
  sp.emitNozzleSample({
    towerInstanceId: 42,
    nozzleIndex: 0,
    presetId: 'fire',
    muzzleX: 100,
    muzzleY: 100,
    launchAngle: Math.PI,
    maxReach: 115,
    streamWidth: 14,
    nozzleWidth: 7,
    decalRadius: 18,
    ignoresLos: true,
    dt: 0.03,
    time: 0.2,
  });
  const headIdx = sSlot * sp.nodesPerStream + sp.slotHead[sSlot];
  assert.equal(sp.nodeSegmentId[headIdx], segBefore + 1);
  // Step long enough for all nodes to expire -> zero leaks
  for (let k = 0; k < 40; k++) sp.step(0.05, [], null);
  assert.equal(sp.getTotalActiveNodes(), 0, 'All severed and new nodes must fade out cleanly');

  // 6. Config coverage across all 17 roster entries & exempt checks
  assert.equal(towersMod.TOWER_DEFS.length, 17);
  for (const def of towersMod.TOWER_DEFS) {
    const baseCfg = aimingMod.resolveTurretAimConfig(def.id, 'none', 0);
    assert.ok(baseCfg.stickyLeadMargin > 0 && baseCfg.stickyDwellSec > 0);
    if (['radar', 'barricade', 'thumper', 'emp', 'cryo'].includes(def.id)) {
      assert.equal(baseCfg.exempt, true, `${def.id} base must be exempt`);
    } else {
      assert.equal(baseCfg.exempt, false, `${def.id} base must have turn speed`);
      assert.ok(baseCfg.turnSpeedDeg >= 120 && baseCfg.turnSpeedDeg <= 540);
    }
  }
  assert.equal(aimingMod.resolveTurretAimConfig('cryo', 'A', 3).exempt, false);
  assert.equal(aimingMod.resolveTurretAimConfig('cryo', 'B', 3).exempt, true);
  assert.equal(aimingMod.resolveTurretAimConfig('pyro', 'A', 3).streamSweepAngleDeg, 40);
  assert.equal(aimingMod.resolveTurretAimConfig('pyro', 'B', 3).streamSweepAngleDeg, 0);
  assert.equal(aimingMod.resolveTurretAimConfig('acid', 'B', 3).streamSweepAngleDeg, 42);
  assert.equal(aimingMod.resolveTurretAimConfig('tesla', 'A', 3).instantVisualSnap, true);
  assert.equal(aimingMod.resolveTurretAimConfig('tesla', 'B', 3).instantVisualSnap, false);

  // 7. Rules clarification line, roadmap sync & SF1 save compatibility
  const rulesSrc = fs.readFileSync(path.join(root, '.agents/rules/swarmfront.md'), 'utf8');
  assert.equal(rulesSrc.includes('fictional in-game credits'), true);
  assert.equal(rulesSrc.includes('zero real-money checkout'), true);

  const roadmapVal = roadmapMod.validateRoadmapIntegrity(roadmapMod.ROADMAP_JOURNEY_NODES, CURRENT_VERSION);
  assert.equal(roadmapVal.valid, true, `Roadmap validation failed: ${roadmapVal.errors.join('; ')}`);

  const sf1 = progMod.exportSaveCode(progMod.createDefaultSave());
  assert.equal(sf1.startsWith('SF1:'), true);
  assert.equal(progMod.importSaveCode(sf1).ok, true);
});

// =============================================================================
// v0.18.6-alpha — MAP PHASE 1, STRICT L0-L9 LAYERS, FREE RE-AIM & CONTROLS
// =============================================================================
test('v0.18.6-alpha: 15-token OKLCH terrain palette, DPR/ImageBitmap cleanup, arcTo fillet bounds, L0-L9 z-order, Re-Aim (T) & device controls', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = path.resolve(process.cwd());

  const themesMod = await import('../config/themes');
  const mapMod = await import('./mapRenderer');
  const levelsMod = await import('../config/levels');
  const pfMod = await import('./pathfinding');
  const hotkeysMod = await import('../config/hotkeys');
  const towersMod = await import('../config/towers');
  const roadmapMod = await import('../data/roadmap');
  const progMod = await import('./progression');

  // 1. 15-token OKLCH terrain palette & Daylight dark-road polarity across 5 Phase-1 themes
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
  assert.equal(themesMod.TERRAIN_TOKEN_KEYS.length, 15);
  assert.equal(cssSrc.includes('@supports (color: oklch('), true, 'index.css must include @supports OKLCH block');

  const phase1Ids = ['tactical-dark', 'daylight', 'amber-crt', 'arctic-slate', 'night-ops'] as const;
  for (const tid of phase1Ids) {
    const spec = themesMod.PHASE1_TERRAIN_OKLCH_SPECS[tid];
    assert.ok(spec, `Missing OKLCH spec for ${tid}`);
    assert.ok(spec.groundC <= 0.035 && spec.roadC <= 0.035, `${tid} terrain chroma must stay low`);
    if (tid === 'daylight') {
      assert.ok(Math.abs(spec.groundL - 0.76) <= 0.02, `Daylight ground L should be ~0.76, got ${spec.groundL}`);
      assert.ok(Math.abs(spec.roadL - 0.60) <= 0.02, `Daylight road L should be ~0.60, got ${spec.roadL}`);
      assert.ok(spec.roadL < spec.groundL, 'Daylight road must be darker than sunlit ground');
      assert.ok(Math.abs(spec.shadowAlpha - 0.32) <= 0.03, 'Daylight SE shadow alpha must be ~0.32');
    } else {
      assert.ok(spec.groundL >= 0.17, `${tid} dark ground must be lifted out of black crush`);
      assert.ok(spec.shadowAlpha >= 0.46 && spec.shadowAlpha <= 0.54, `${tid} SE shadow alpha must be ~0.48-0.52`);
    }
    for (const token of themesMod.TERRAIN_TOKEN_KEYS) {
      assert.equal(cssSrc.includes(`${token}:`), true, `Missing CSS token ${token}`);
    }
    const okMatch = cssSrc.match(
      new RegExp(`@supports[\\s\\S]*?\\[data-theme="${tid}"\\]\\s*\\{([^}]+)\\}`)
    );
    assert.ok(okMatch, `Missing OKLCH @supports override for ${tid}`);
    for (const token of themesMod.TERRAIN_TOKEN_KEYS) {
      assert.equal(
        okMatch[1].includes(`${token}: oklch(`),
        true,
        `${tid} @supports block missing oklch() for ${token}`
      );
    }
    const resolved = themesMod.resolveLiveCanvasThemePalette(tid);
    assert.equal(resolved.terrain.groundBase, spec.fallback.groundBase);
    assert.equal(resolved.terrain.roadAsphalt, spec.fallback.roadAsphalt);
  }

  // 2. Static offscreen DPR <= 2.0 clamp & ImageBitmap .close() cleanup
  assert.equal(mapMod.MAX_STATIC_OFFSCREEN_DPR, 2.0);
  assert.equal(mapMod.clampStaticOffscreenDpr(3, 2), 2.0);
  assert.equal(mapMod.clampStaticOffscreenDpr(2.5, 1.5), 2.0);
  assert.equal(mapMod.clampStaticOffscreenDpr(1, 0.5), 1.0);
  let closeCalls = 0;
  const mockBitmap = { close: () => { closeCalls += 1; } };
  assert.equal(mapMod.releaseBitmapSafely(mockBitmap), null);
  assert.equal(closeCalls, 1, 'releaseBitmapSafely must invoke .close() exactly once');
  assert.equal(mapMod.releaseBitmapSafely(null), null);

  // 3. arcTo road fillet radius targets & clamping (zero hitbox encroachment) across all 10 campaign maps
  const f90 = mapMod.computeRoadFilletRadius(Math.PI * 0.5, 120, 120, 50);
  assert.ok(Math.abs(f90.radius - 22.5) < 0.01, `Expected 90° Rc = 22.5 (0.45C), got ${f90.radius}`);
  const f135 = mapMod.computeRoadFilletRadius(Math.PI * 0.25, 200, 200, 50);
  assert.ok(Math.abs(f135.radius - 37.5) < 0.01, `Expected 135°/45° Rc = 37.5 (0.75C), got ${f135.radius}`);
  const fShort = mapMod.computeRoadFilletRadius(Math.PI * 0.5, 24, 100, 50);
  assert.ok(fShort.tangentDist <= 24 * 0.45 + 1e-6, 'Short edges must clamp fillet tangent strictly <= 0.45 * minLen');

  for (const level of levelsMod.LEVEL_DEFS) {
    const graph = pfMod.compileLevelGraph(level);
    const chains = mapMod.buildFilletedRoadChains(graph, undefined, 50);
    assert.ok(chains.length > 0, `${level.id} must produce filleted road chains`);
    for (const c of chains) {
      for (const r of c.radii) {
        assert.ok(Number.isFinite(r) && r >= 0, `${level.id} has non-finite fillet radius ${r}`);
      }
    }
  }

  // 4. Strict L0-L9 draw order, { alpha: false }, integer blits, bitmap teardown & zero shadowBlur
  const engineSrc = fs.readFileSync(path.join(root, 'src/engine/SwarmEngine.ts'), 'utf8');
  const mapSrc = fs.readFileSync(path.join(root, 'src/engine/mapRenderer.ts'), 'utf8');
  assert.equal(engineSrc.includes("getContext('2d', { alpha: false })"), true);
  assert.equal(engineSrc.includes('this.releaseStaticBitmaps();'), true);
  assert.equal(engineSrc.includes('clampStaticOffscreenDpr('), true);
  assert.equal(/\.shadowBlur\s*=\s*[1-9]/.test(mapSrc), false, 'mapRenderer.ts must not use shadowBlur');
  assert.equal(/\.shadowBlur\s*=\s*[1-9]/.test(engineSrc), false, 'SwarmEngine.ts must not use shadowBlur');

  const idxDecals = engineSrc.indexOf('this.renderStreamDecals(ctx);');
  const idxHazards = engineSrc.indexOf('this.renderHazardZones(ctx);');
  const idxTowers = engineSrc.indexOf('this.renderPlacedTowers(ctx);');
  const idxEnemies = engineSrc.indexOf('this.renderEnemiesBatched(ctx);');
  const idxFlashes = engineSrc.indexOf('this.renderTowerMuzzleFlashes(ctx);');
  const idxStreams = engineSrc.indexOf('this.renderSnakingStreams(ctx);');
  const idxProj = engineSrc.indexOf('this.renderProjectiles(ctx);');
  const idxBars = engineSrc.indexOf('this.renderEnemyOverheadBars(ctx);');
  assert.ok(
    idxHazards > 0 && idxDecals > 0 && idxHazards < idxTowers && idxDecals < idxTowers,
    'L3 ground decals/hazards must render strictly below L5 towers'
  );
  assert.ok(
    idxTowers < idxEnemies &&
      idxEnemies < idxFlashes &&
      idxFlashes < idxStreams &&
      idxStreams < idxProj &&
      idxProj < idxBars,
    'Strict L0-L9 order violated: L5 towers < L6 enemies < L8 flashes/streams/projectiles < L9 HP bars'
  );

  // 5. Free Re-Aim hotkey (T), device-specific Controls isolation, roadmap sync, SF1 & 17-entry roster
  assert.equal(hotkeysMod.DEFAULT_PC_KEYBINDS.reaim_tower.code, 'KeyT');
  assert.equal(
    hotkeysMod.findKeybindConflict(
      hotkeysMod.DEFAULT_PC_KEYBINDS,
      'reaim_tower',
      hotkeysMod.DEFAULT_PC_KEYBINDS.reaim_tower
    ),
    null
  );
  const pcControls = hotkeysMod.buildPcControlBindings(hotkeysMod.DEFAULT_PC_KEYBINDS);
  assert.equal(pcControls.some((b) => b.id === 'reaim_tower'), true);
  assert.equal(hotkeysMod.MOBILE_CONTROL_BINDINGS.some((b) => b.id === 'touch_reaim'), true);
  for (const b of pcControls) {
    assert.equal(/\bpinch\b|\b2-finger\b|\bshort-hold\b/i.test(`${b.keysLabel} ${b.actionTitle} ${b.description}`), false, `PC controls leaked mobile term: ${b.id}`);
  }
  for (const b of hotkeysMod.MOBILE_CONTROL_BINDINGS) {
    assert.equal(/\bshift\b|\bctrl\b|\bright-click\b|\bhotkey\b|\bkeybind\b/i.test(`${b.gestureLabel} ${b.actionTitle} ${b.description}`), false, `Mobile controls leaked PC term: ${b.id}`);
  }

  const demoSrc = fs.readFileSync(path.join(root, 'src/components/ManualInteractiveDemos.tsx'), 'utf8');
  assert.equal(demoSrc.includes('data-testid="manual-controls-section"'), true);
  assert.equal(demoSrc.includes('useState(true)'), true, 'Manual controls section must default visible');

  assert.equal(towersMod.TOWER_DEFS.length, 17);
  const roadmapVal = roadmapMod.validateRoadmapIntegrity(roadmapMod.ROADMAP_JOURNEY_NODES, CURRENT_VERSION);
  assert.equal(roadmapVal.valid, true, `Roadmap validation failed: ${roadmapVal.errors.join('; ')}`);
  const sf1 = progMod.exportSaveCode(progMod.createDefaultSave());
  assert.equal(sf1.startsWith('SF1:'), true);
  assert.equal(progMod.importSaveCode(sf1).ok, true);
});

test('v0.18.7-alpha: Map Visual Punch Pass, OKLCH Contrast, fBm/Bridson, 64-Crater Buffer & Responsive Orientation', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const themesMod = await import('../config/themes');
  const mapMod = await import('./mapRenderer');
  const surfaceMod = await import('./mapSurface');
  const orientMod = await import('./orientation');
  const camMod = await import('./camera');
  const levelsMod = await import('../config/levels');
  const pfMod = await import('./pathfinding');
  const towersMod = await import('../config/towers');
  const roadmapMod = await import('../data/roadmap');
  const progMod = await import('./progression');
  const root = process.cwd();

  // 1. Enforced Phase 2 OKLCH contrast separation & chroma caps across all 5 core themes
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
  assert.equal(themesMod.PHASE2_TERRAIN_EXTRA_KEYS.length, 7);
  const coreIds = ['tactical-dark', 'daylight', 'amber-crt', 'arctic-slate', 'night-ops'] as const;
  for (const tid of coreIds) {
    const spec = themesMod.PHASE1_TERRAIN_OKLCH_SPECS[tid];
    assert.ok(spec, `Missing spec for ${tid}`);
    assert.ok(spec.groundC <= 0.038 && spec.roadC <= 0.038, `${tid} land/road chroma must stay <= 0.038`);
    assert.ok(spec.waterShallowC <= 0.072 && spec.waterDeepC <= 0.072, `${tid} water chroma must stay <= 0.072`);
    assert.ok(Math.abs(spec.surfaceAltL - spec.groundL) <= 0.03 + 1e-6, `${tid} buildable fBm ΔL must stay <= 0.03`);
    if (tid === 'daylight') {
      assert.ok(Math.abs(spec.groundL - 0.76) <= 0.02);
      assert.ok(Math.abs(spec.roadL - 0.60) <= 0.02);
      assert.ok(spec.roadL < spec.groundL, 'Daylight road must be inverted darker than sunlit ground');
    } else {
      assert.ok(spec.groundL >= 0.24 && spec.groundL <= 0.27, `${tid} dark groundL=${spec.groundL} out of [0.24, 0.27]`);
      assert.ok(spec.roadL >= 0.36 && spec.roadL <= 0.39, `${tid} dark roadL=${spec.roadL} out of [0.36, 0.39]`);
      assert.ok(spec.borderL >= 0.14 && spec.borderL <= 0.17, `${tid} borderL=${spec.borderL} out of [0.14, 0.17]`);
      assert.ok(spec.roadL - spec.groundL >= 0.10 - 1e-6, `${tid} road vs ground contrast gap too small`);
    }
    const okMatch = cssSrc.match(new RegExp(`@supports[\\s\\S]*?\\[data-theme="${tid}"\\]\\s*\\{([^}]+)\\}`));
    assert.ok(okMatch, `Missing @supports block for ${tid}`);
    for (const key of themesMod.PHASE2_TERRAIN_EXTRA_KEYS) {
      assert.equal(okMatch[1].includes(`${key}: oklch(`), true, `${tid} missing oklch() for ${key}`);
    }
  }

  // 2. Procedural 3-octave fBm ground noise buffer determinism & non-flat pixel variance
  const nbA = surfaceMod.synthesizeGroundNoiseBuffer(64, 64, '#1c232d', '#232b36', 12345, { gamma: 1.8 });
  const nbB = surfaceMod.synthesizeGroundNoiseBuffer(64, 64, '#1c232d', '#232b36', 12345, { gamma: 1.8 });
  assert.equal(nbA.pixels.length, 64 * 64);
  assert.deepEqual(nbA.pixels, nbB.pixels, 'fBm ground buffer must be deterministic for same seed');
  const uniquePixels = new Set<number>(nbA.pixels);
  assert.ok(uniquePixels.size > 8, `Expected non-flat fBm grit variance, got ${uniquePixels.size} unique colors`);
  const parsedOklch = surfaceMod.parseColorToRgb('oklch(0.76 0.015 232)');
  assert.ok(parsedOklch.r > 150 && parsedOklch.g > 160 && parsedOklch.b > 170);

  // 3. Bridson Poisson-disc debris determinism & strict exclusion bounds
  const s1 = levelsMod.LEVEL_DEFS[0];
  const g1 = pfMod.compileLevelGraph(s1);
  const { cols, rows, grid } = mapMod.buildLevelTileGridForDebris(s1, g1, 1000, 620, 50);
  const debrisA = surfaceMod.generateBridsonDebrisSamples({
    cols,
    rows,
    cellSize: 50,
    grid,
    seed: 991,
    roadExclusionRatio: 0.65,
    waterExclusionRatio: 0.50,
    buildCenterExclusionRatio: 0.45,
    maxSamples: 100,
  });
  const debrisB = surfaceMod.generateBridsonDebrisSamples({
    cols,
    rows,
    cellSize: 50,
    grid,
    seed: 991,
    roadExclusionRatio: 0.65,
    waterExclusionRatio: 0.50,
    buildCenterExclusionRatio: 0.45,
    maxSamples: 100,
  });
  assert.deepEqual(debrisA, debrisB, 'Bridson debris sampling must be deterministic');
  for (const s of debrisA) {
    const c = Math.floor(s.x / 50);
    const r = Math.floor(s.y / 50);
    assert.equal(grid[r]?.[c], 'buildable', 'Debris must stay on buildable outer/wall cells');
    const centerDist = Math.hypot(s.x - (c + 0.5) * 50, s.y - (r + 0.5) * 50);
    assert.ok(centerDist >= 50 * 0.45 - 1e-4, `Debris violated quiet build-center exclusion: ${centerDist}`);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const t = grid[r + dr]?.[c + dc];
        if (!t) continue;
        const x0 = (c + dc) * 50;
        const y0 = (r + dr) * 50;
        const dRect = Math.hypot(
          s.x < x0 ? x0 - s.x : s.x > x0 + 50 ? s.x - (x0 + 50) : 0,
          s.y < y0 ? y0 - s.y : s.y > y0 + 50 ? s.y - (y0 + 50) : 0
        );
        if (t === 'path' || t === 'spawn' || t === 'base') {
          assert.ok(dRect >= 50 * 0.65 - 1e-4, `Debris violated road exclusion: ${dRect}`);
        } else if (t === 'water' || t === 'water_buildable') {
          assert.ok(dRect >= 50 * 0.50 - 1e-4, `Debris violated water exclusion: ${dRect}`);
        }
      }
    }
  }

  // 4. Water bridges, roof overhangs, industrial apron & static map smoke-render (zero BFS/coord mutation)
  const makeNoopCtx = () => {
    const grad = { addColorStop: () => {} };
    return new Proxy(
      {
        createLinearGradient: () => grad,
        createRadialGradient: () => grad,
        createPattern: () => null,
        createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      },
      {
        get(target, prop) {
          if (prop in target) return (target as Record<PropertyKey, unknown>)[prop];
          return () => {};
        },
        set() {
          return true;
        },
      }
    ) as unknown as CanvasRenderingContext2D;
  };
  const pal = themesMod.resolveLiveCanvasThemePalette('tactical-dark');
  for (const lvl of levelsMod.LEVEL_DEFS.slice(0, 4)) {
    const gBefore = pfMod.compileLevelGraph(lvl);
    const rtBefore = pfMod.computeRouteTable(gBefore, new Set());
    const spawnSnapshot = gBefore.spawnNodeIndices.map((i) => ({ x: gBefore.nodes[i].x, y: gBefore.nodes[i].y }));
    const baseSnapshot = gBefore.baseNodeIndices.map((i) => ({ x: gBefore.nodes[i].x, y: gBefore.nodes[i].y }));
    const ctx = makeNoopCtx();
    mapMod.renderStaticMapTerrain(ctx, lvl, gBefore, rtBefore, pal);
    mapMod.renderTallObstacleRoofOverhangs(ctx, lvl.mapObstacles, pal);
    mapMod.renderIndustrialApronBackdrop(ctx, 1280, 720, { x: 500, y: 310, zoom: 1 }, 1000, 620, pal, lvl.id);
    const gAfter = pfMod.compileLevelGraph(lvl);
    assert.deepEqual(
      gAfter.spawnNodeIndices.map((i) => ({ x: gAfter.nodes[i].x, y: gAfter.nodes[i].y })),
      spawnSnapshot
    );
    assert.deepEqual(
      gAfter.baseNodeIndices.map((i) => ({ x: gAfter.nodes[i].x, y: gAfter.nodes[i].y })),
      baseSnapshot
    );
    if (lvl.waterZones.length > 0) {
      assert.ok(Array.isArray(mapMod.findRoadWaterBridgeSpans(gBefore, lvl.waterZones)));
    }
  }

  // 5. Dirty-baked L2 CombatCraterBuffer 64-cap ring buffer & safe bitmap release
  assert.equal(surfaceMod.MAX_COMBAT_CRATERS, 64);
  const craters = new surfaceMod.CombatCraterBuffer();
  for (let i = 0; i < 80; i++) {
    craters.stamp(50 + i * 5, 100 + (i % 6) * 12, 18, i % 3 === 0 ? 'scorch' : 'blast');
  }
  assert.equal(craters.count, 64, 'CombatCraterBuffer must cap strictly at 64 entries');
  assert.equal(craters.isDirty(), true);
  craters.releaseBitmap();
  craters.clear();
  assert.equal(craters.count, 0);
  craters.dispose();

  // 6. Strict L0-L9 order including L2 craters & L4 roof overhangs + zero shadowBlur
  const engineSrc = fs.readFileSync(path.join(root, 'src/engine/SwarmEngine.ts'), 'utf8');
  const mapSrc = fs.readFileSync(path.join(root, 'src/engine/mapRenderer.ts'), 'utf8');
  const surfaceSrc = fs.readFileSync(path.join(root, 'src/engine/mapSurface.ts'), 'utf8');
  assert.equal(/\.shadowBlur\s*=\s*[1-9]/.test(engineSrc), false);
  assert.equal(/\.shadowBlur\s*=\s*[1-9]/.test(mapSrc), false);
  assert.equal(/\.shadowBlur\s*=\s*[1-9]/.test(surfaceSrc), false);
  const idxCraters = engineSrc.indexOf('this.renderCombatCraters(ctx, pal);');
  const idxDecals = engineSrc.indexOf('this.renderStreamDecals(ctx);');
  const idxOverhangs = engineSrc.indexOf('this.renderRoofOverhangs(ctx);');
  const idxTowers = engineSrc.indexOf('this.renderPlacedTowers(ctx);');
  const idxEnemies = engineSrc.indexOf('this.renderEnemiesBatched(ctx);');
  const idxFlashes = engineSrc.indexOf('this.renderTowerMuzzleFlashes(ctx);');
  const idxStreams = engineSrc.indexOf('this.renderSnakingStreams(ctx);');
  const idxProj = engineSrc.indexOf('this.renderProjectiles(ctx);');
  const idxBars = engineSrc.indexOf('this.renderEnemyOverheadBars(ctx);');
  assert.ok(
    idxCraters > 0 &&
      idxCraters < idxDecals &&
      idxDecals < idxOverhangs &&
      idxOverhangs < idxTowers &&
      idxTowers < idxEnemies &&
      idxEnemies < idxFlashes &&
      idxFlashes < idxStreams &&
      idxStreams < idxProj &&
      idxProj < idxBars,
    'Strict L0-L9 order with craters (L2) and roof overhangs (L4) must be preserved'
  );

  // 7. Camera2D non-rotation & coordinate round-trip across repeated portrait <-> landscape switches
  const cam = new camMod.Camera2D();
  cam.setWorldBounds(1000, 620);
  for (let i = 0; i < 4; i++) {
    cam.updateViewport(390, 844, true);
    assert.equal(cam.worldWidth, 1000);
    assert.equal(cam.worldHeight, 620);
    const spP = cam.worldToScreen(240, 310);
    const wpP = cam.screenToWorld(spP.x, spP.y);
    assert.ok(Math.abs(wpP.x - 240) < 0.01 && Math.abs(wpP.y - 310) < 0.01);

    cam.updateViewport(844, 390, true);
    assert.equal(cam.worldWidth, 1000);
    assert.equal(cam.worldHeight, 620);
    const spL = cam.worldToScreen(760, 180);
    const wpL = cam.screenToWorld(spL.x, spL.y);
    assert.ok(Math.abs(wpL.x - 760) < 0.01 && Math.abs(wpL.y - 180) < 0.01);
  }

  // 8. viewport-fit=cover, balanced safe-area CSS & graceful orientation lock fallback
  const htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.equal(htmlSrc.includes('viewport-fit=cover'), true);
  assert.equal(cssSrc.includes('max(0.5rem, env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px))'), true);
  const resFallback = await orientMod.requestOrientationToggle('landscape', {
    width: 390,
    height: 844,
    lockOrientation: async () => {
      throw new Error('NotSupportedError');
    },
  });
  assert.equal(resFallback.ok, false);
  assert.equal(resFallback.usedApi, 'fallback');
  assert.equal(resFallback.message, 'Rotate your device sideways');
  const resOk = await orientMod.requestOrientationToggle('portrait', {
    width: 844,
    height: 390,
    lockOrientation: async () => {},
  });
  assert.equal(resOk.ok, true);
  assert.equal(resOk.usedApi, 'lock');

  // 9. Roadmap sync, SF1 save round-trip & 17-entry roster HARD FREEZE sanity
  assert.equal(towersMod.TOWER_DEFS.length, 17);
  const rv = roadmapMod.validateRoadmapIntegrity(roadmapMod.ROADMAP_JOURNEY_NODES, CURRENT_VERSION);
  assert.equal(rv.valid, true, `Roadmap invalid: ${rv.errors.join('; ')}`);
  const sf1 = progMod.exportSaveCode(progMod.createDefaultSave());
  assert.equal(sf1.startsWith('SF1:'), true);
  assert.equal(progMod.importSaveCode(sf1).ok, true);
});

test('v0.18.8-alpha: AI Transparency Panel, Prompt-Count Tracking & Rule Hygiene', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const clMod = await import('../config/changelog');
  const roadmapMod = await import('../data/roadmap');
  const progMod = await import('./progression');
  const root = process.cwd();

  // 1. Rules file updates (Engine MP3/CDN wording + Commit Output standalone line)
  const rulesSrc = fs.readFileSync(path.join(root, '.agents/rules/swarmfront.md'), 'utf8');
  assert.equal(rulesSrc.includes('zero external image/audio assets'), false);
  assert.equal(rulesSrc.includes('public/audio/'), true);
  assert.equal(rulesSrc.includes('CDN Sprite/Effect Packs'), true);
  assert.equal(
    rulesSrc.includes('Commit Output: End every push/commit summary with a single standalone line: `Commit: <7-char lowercase SHA on test>`'),
    true
  );

  // 2. Prompt-count metadata (v0.18.8-alpha through v0.19.0-alpha tracked at 1 each; older builds unmarked)
  assert.equal(clMod.CURRENT_VERSION, 'v0.19.0-alpha');
  assert.equal(clMod.CHANGELOG[0].version, 'v0.19.0-alpha');
  assert.equal(clMod.CHANGELOG[0].promptCount, 1);
  assert.equal(clMod.CHANGELOG[1].version, 'v0.18.12-alpha');
  assert.equal(clMod.CHANGELOG[1].promptCount, 1);
  assert.equal(clMod.CHANGELOG[2].version, 'v0.18.11-alpha');
  assert.equal(clMod.CHANGELOG[2].promptCount, 1);
  assert.equal(clMod.CHANGELOG[3].version, 'v0.18.10-alpha');
  assert.equal(clMod.CHANGELOG[3].promptCount, 1);
  assert.equal(clMod.CHANGELOG[4].version, 'v0.18.9-alpha');
  assert.equal(clMod.CHANGELOG[4].promptCount, 1);
  assert.equal(clMod.CHANGELOG[5].version, 'v0.18.8-alpha');
  assert.equal(clMod.CHANGELOG[5].promptCount, 1);
  for (let i = 6; i < clMod.CHANGELOG.length; i++) {
    assert.equal(
      clMod.CHANGELOG[i].promptCount,
      undefined,
      `Pre-tracker entry ${clMod.CHANGELOG[i].version} must remain unmarked`
    );
  }
  const summary = clMod.getTrackedPromptSummary(clMod.CHANGELOG);
  assert.equal(summary.trackedVersions, 6);
  assert.equal(summary.totalTrackedPrompts, 6);
  assert.equal(
    clMod.PRE_TRACKER_COMMIT_BASELINE,
    '96 commits on test ahead of main (be378c8 -> 5202897; exact pre-tracker prompt count archived/untracked)'
  );

  // 3. Theme-aware AI Transparency panel in ChangelogModal (zero hardcoded dark hexes, 48px touch target)
  const modalSrc = fs.readFileSync(path.join(root, 'src/components/ChangelogModal.tsx'), 'utf8');
  assert.equal(modalSrc.includes('data-testid="ai-transparency-panel"'), true);
  assert.equal(modalSrc.includes('How Swarmfront Is Built'), true);
  assert.equal(modalSrc.includes('25-track Suno MP3 soundtrack'), true);
  assert.equal(modalSrc.includes('Human-Led'), true);
  assert.equal(modalSrc.includes('min-h-[48px]'), true);
  assert.equal(modalSrc.includes('PRE_TRACKER_COMMIT_BASELINE'), true);
  assert.equal(modalSrc.includes('getTrackedPromptSummary'), true);
  assert.equal(/#[0-9a-fA-F]{3,6}/.test(modalSrc.slice(modalSrc.indexOf('ai-transparency-panel'), modalSrc.indexOf('{CHANGELOG.map'))), false);

  // 4. Roadmap sync & SF1 save compatibility
  const rv = roadmapMod.validateRoadmapIntegrity(roadmapMod.ROADMAP_JOURNEY_NODES, CURRENT_VERSION);
  assert.equal(rv.valid, true, `Roadmap invalid: ${rv.errors.join('; ')}`);
  const sf1 = progMod.exportSaveCode(progMod.createDefaultSave());
  assert.equal(sf1.startsWith('SF1:'), true);
  assert.equal(progMod.importSaveCode(sf1).ok, true);
});

test('v0.18.9-alpha: Map Visual Cleanup & Compact Landscape Docked Side-Panel HUD', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const mapRendMod = await import('./mapRenderer');
  const levelsMod = await import('../config/levels');
  const themesMod = await import('../config/themes');
  const roadmapMod = await import('../data/roadmap');
  const progMod = await import('./progression');
  const root = process.cwd();

  // 1. Sector 1 obs_1_bulkhead_c classifies as 'rock' and roof overhangs skip rocks & circles
  const lvl1 = levelsMod.LEVEL_DEFS[0];
  const rockObs = lvl1.mapObstacles.find((o) => o.id === 'obs_1_bulkhead_c');
  assert.ok(rockObs, 'Expected Sector 1 obs_1_bulkhead_c');
  assert.equal(mapRendMod.classifyTallObstacleArchetype(rockObs), 'rock');
  const circleObs = lvl1.mapObstacles.find((o) => o.kind === 'tall' && o.shape.kind === 'circle');
  assert.ok(circleObs, 'Expected Sector 1 circular tall obstacle');

  const drawnCalls: string[] = [];
  const fakeCtx = {
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    arc() { drawnCalls.push('arc'); },
    stroke() { drawnCalls.push('stroke'); },
    fillRect() { drawnCalls.push('fillRect'); },
    strokeRect() { drawnCalls.push('strokeRect'); },
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
  } as unknown as CanvasRenderingContext2D;
  mapRendMod.renderTallObstacleRoofOverhangs(
    fakeCtx,
    [rockObs, circleObs],
    themesMod.THEME_PALETTES['tactical-dark'].canvas
  );
  assert.equal(drawnCalls.length, 0, 'Rocks and circular obstacles must produce zero roof overhang flaps');

  // 2. Water zones clip interior, use circleInsidePolygon, no glaring cyan/white caisson slabs, no outerProps stamps
  const mrSrc = fs.readFileSync(path.join(root, 'src/engine/mapRenderer.ts'), 'utf8');
  assert.equal(mrSrc.includes('circleInsidePolygon(px, py, 16, pts)'), true);
  assert.equal(mrSrc.includes('rgba(218, 238, 250, 0.24)'), false);
  assert.equal(mrSrc.includes('rgba(138, 198, 224, 0.16)'), false);
  assert.equal(mrSrc.includes('outerProps'), false);
  assert.equal(mrSrc.includes('traceJunctionCornerFillets'), true);

  // 3. CompactLandscapeHud uses --sf-* tokens only (zero hardcoded hexes), TowerSpriteCanvas, single-copy utility icons, STAMP & zoom
  const railSrc = fs.readFileSync(path.join(root, 'src/components/CompactLandscapeHud.tsx'), 'utf8');
  assert.equal(/#[0-9a-fA-F]{3,6}/.test(railSrc), false, 'CompactLandscapeHud must not contain hardcoded hex colours');
  assert.equal(railSrc.includes('<TowerSpriteCanvas'), true);
  assert.equal(railSrc.includes('data-testid="landscape-stamp-btn"'), true);
  assert.equal(railSrc.includes('data-testid="landscape-zoom-btn"'), true);
  assert.equal(railSrc.includes('data-testid="landscape-settings-btn"'), true);
  assert.equal(railSrc.includes('data-testid="open-field-manual-btn"'), true);
  assert.equal(railSrc.includes('data-testid="hud-rotate-btn"'), true);
  assert.equal(railSrc.includes('data-testid="hud-mute-btn"'), true);
  assert.equal(railSrc.includes('data-testid="hud-menu-btn"'), true);
  assert.equal(railSrc.includes('data-testid="landscape-selected-tower"'), true);
  assert.equal((railSrc.match(/data-testid="hud-rotate-btn"/g) ?? []).length, 1);
  assert.equal((railSrc.match(/data-testid="hud-mute-btn"/g) ?? []).length, 1);
  assert.equal((railSrc.match(/data-testid="hud-menu-btn"/g) ?? []).length, 1);

  // 4. App.tsx gates compact landscape strictly on (orientation: landscape) and (max-height: 600px)
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  assert.equal(appSrc.includes('(orientation: landscape) and (max-height: 600px)'), true);
  assert.equal(appSrc.includes('useCompactLandscapeHud'), true);
  assert.equal(appSrc.includes('CompactLandscapeLeftRail'), true);
  assert.equal(appSrc.includes('CompactLandscapeRightRail'), true);

  // 5. Roadmap & SF1 save compatibility
  const rv = roadmapMod.validateRoadmapIntegrity(roadmapMod.ROADMAP_JOURNEY_NODES, CURRENT_VERSION);
  assert.equal(rv.valid, true, `Roadmap invalid: ${rv.errors.join('; ')}`);
  const sf1 = progMod.exportSaveCode(progMod.createDefaultSave());
  assert.equal(sf1.startsWith('SF1:'), true);
  assert.equal(progMod.importSaveCode(sf1).ok, true);
});

test('v0.18.10-alpha: Plain-English Turret Stat & Range Clarity Pass', async () => {
  const hitboxesMod = await import('./hitboxes');
  const mapRendMod = await import('./mapRenderer');
  const mapGeomMod = await import('./mapGeometry');
  const tracksMod = await import('./towerTracks');
  const synMod = await import('./synergies');
  const roadmapMod = await import('../data/roadmap');

  // 1. Single source of truth anchored to real world-space tile size & lane width
  assert.equal(WORLD_TILE_SIZE, hitboxesMod.TACTICAL_TILE_SIZE);
  assert.equal(WORLD_TILE_SIZE, mapRendMod.ROAD_TILE_SIZE);
  assert.equal(WORLD_LANE_WIDTH, mapGeomMod.PATH_VISUAL_WIDTH);

  // 2. Sample conversions into player-readable tiles & consistent size tiers
  assert.equal(formatDistanceTiles(0), '0 tiles');
  assert.equal(formatDistanceTiles(50), '1 tile');
  assert.equal(formatDistanceTiles(120), '2.4 tiles');
  assert.equal(formatDistanceTiles(122), '~2.4 tiles');
  assert.equal(formatDistanceTiles(36), '~0.7 tiles');
  assert.equal(formatDistanceRangeTiles(22, 38), '~0.4–0.8 tiles');
  assert.equal(formatScatterLabel(0), 'Pinpoint');
  assert.equal(formatScatterLabel(70, { signed: true }), '±1.4 tiles');
  assert.equal(formatBlastLabel(68), '~1.4 tiles (Wide)');
  assert.equal(formatDeltaTiles(40), '+0.8 tiles');
  assert.equal(getRadiusSizeTier(0), 'Pinpoint');
  assert.equal(getRadiusSizeTier(18), 'Tight');
  assert.equal(getRadiusSizeTier(36), 'Small');
  assert.equal(getRadiusSizeTier(56), 'Medium');
  assert.equal(getRadiusSizeTier(68), 'Wide');
  assert.equal(getRadiusSizeTier(145), 'Massive');
  assert.equal(getRadiusSizeTier(215), 'Full-Lane');

  // 3. Zero stray raw `\d+u\b` tokens in player-facing tower/path/barricade/synergy strings
  const rawUnitRe = /\b\d+(?:\.\d+)?u\b/;
  const offenders: string[] = [];

  for (const def of TOWER_DEFS) {
    const check = (label: string, text: string | undefined) => {
      if (text && rawUnitRe.test(text)) {
        offenders.push(`${def.id} ${label}: "${text}"`);
      }
    };
    check('description', def.description);
    check('manual.placementTip', def.manual?.placementTip);
    check('manual.strength', def.manual?.strength);
    check('manual.weakness', def.manual?.weakness);
    if (def.tracks) {
      for (const trackId of ['damage', 'fireRate', 'coreStat'] as const) {
        for (let rank = 1; rank <= 5; rank++) {
          check(
            `track.${trackId}.r${rank}`,
            tracksMod.formatTrackStatValue(def, trackId, rank)
          );
        }
      }
      for (const pathId of ['A', 'B'] as const) {
        const p = def.tracks.paths[pathId];
        check(`path.${pathId}.roleTag`, p.roleTag);
        check(`path.${pathId}.playstyleLine`, p.playstyleLine);
        check(`path.${pathId}.divergenceAxes.synergy`, p.divergenceAxes.synergy);
        for (let idx = 0; idx < p.tiers.length; idx++) {
          const t = p.tiers[idx];
          check(`path.${pathId}.T${idx + 1}.shortTag`, t.shortTag);
          check(`path.${pathId}.T${idx + 1}.description`, t.description);
        }
      }
    }
  }

  for (const b of BARRICADE_BRANCHES) {
    if (rawUnitRe.test(b.baseTag)) offenders.push(`barricade.${b.id}.baseTag: "${b.baseTag}"`);
    if (rawUnitRe.test(b.description)) offenders.push(`barricade.${b.id}.description: "${b.description}"`);
    for (const u of b.upgrades) {
      if (rawUnitRe.test(u.shortTag)) offenders.push(`barricade.${b.id}.T${u.tier}.shortTag: "${u.shortTag}"`);
      if (rawUnitRe.test(u.description)) offenders.push(`barricade.${b.id}.T${u.tier}.description: "${u.description}"`);
    }
  }

  for (const s of synMod.COMBINED_ARMS_SYNERGIES) {
    if (rawUnitRe.test(s.shortSummary)) offenders.push(`synergy.${s.id}.shortSummary: "${s.shortSummary}"`);
    if (rawUnitRe.test(s.summary)) offenders.push(`synergy.${s.id}.summary: "${s.summary}"`);
    if (rawUnitRe.test(s.tacticalNote)) offenders.push(`synergy.${s.id}.tacticalNote: "${s.tacticalNote}"`);
  }

  assert.deepEqual(offenders, [], `Found stray raw u tokens:\n${offenders.join('\n')}`);

  // 4. Roadmap marks v0.19.0-alpha shipped, advances v0.20.0-alpha to up_next, and validates cleanly
  const rv = roadmapMod.validateRoadmapIntegrity(roadmapMod.ROADMAP_JOURNEY_NODES, CURRENT_VERSION);
  assert.equal(rv.valid, true, `Roadmap invalid: ${rv.errors.join('; ')}`);
  const v190Node = roadmapMod.ROADMAP_JOURNEY_NODES.find((n) => n.linkedVersion === 'v0.19.0-alpha');
  assert.equal(v190Node?.status, 'shipped');
  const nextNode = roadmapMod.ROADMAP_JOURNEY_NODES.find((n) => n.linkedVersion === 'v0.20.0-alpha');
  assert.equal(nextNode?.status, 'up_next');
});

test('v0.18.11-alpha: Skippable Boot Intro Video & Placeholder Auth Front Page', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const authMod = await import('../config/authProviders');
  const roadmapMod = await import('../data/roadmap');
  const progMod = await import('./progression');
  const root = process.cwd();

  // 1. Auth provider stub config: tester active, google/apple/email disabled Coming Soon
  assert.equal(authMod.AUTH_PROVIDER_SLOTS.length, 4);
  const tester = authMod.getAuthProviderSlot('tester');
  assert.equal(tester.label, 'Login as Tester');
  assert.equal(tester.enabled, true);
  assert.equal(tester.comingSoon, false);
  for (const [id, expectedLabel] of [
    ['google', 'Continue with Google'],
    ['apple', 'Sign in with Apple'],
    ['email', 'Register with Email'],
  ] as const) {
    const slot = authMod.getAuthProviderSlot(id);
    assert.equal(slot.label, expectedLabel);
    assert.equal(slot.enabled, false);
    assert.equal(slot.comingSoon, true);
  }

  // 2. Intro sessionStorage flag helpers (safe with mock storage & null storage)
  const mem = new Map<string, string>();
  const mockStorage: import('../config/authProviders').MinimalSessionStorage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
    removeItem: (k) => {
      mem.delete(k);
    },
  };
  assert.equal(authMod.hasSeenIntroInSession(null), false);
  assert.equal(authMod.getInitialBootPhase(null), 'intro');
  assert.equal(authMod.getInitialBootPhase(mockStorage), 'intro');
  authMod.markIntroSeenInSession(mockStorage);
  assert.equal(authMod.hasSeenIntroInSession(mockStorage), true);
  assert.equal(authMod.getInitialBootPhase(mockStorage), 'auth');
  authMod.clearIntroSeenInSession(mockStorage);
  assert.equal(authMod.hasSeenIntroInSession(mockStorage), false);
  assert.equal(authMod.getInitialBootPhase(mockStorage), 'intro');

  // 3. public/intro.mp4 stays directly in public/ and rules mention it
  assert.equal(authMod.INTRO_VIDEO_SRC, '/intro.mp4');
  assert.equal(fs.existsSync(path.join(root, 'public/intro.mp4')), true);
  const rulesSrc = fs.readFileSync(path.join(root, '.agents/rules/swarmfront.md'), 'utf8');
  assert.equal(rulesSrc.includes('public/intro.mp4'), true);
  assert.equal(rulesSrc.includes('public/audio/'), true);

  // 4. AuthGateScreen uses --sf-* tokens only (zero hardcoded hex colours), disabled Coming Soon & Replay Intro
  const authSrc = fs.readFileSync(path.join(root, 'src/components/AuthGateScreen.tsx'), 'utf8');
  assert.equal(/#[0-9a-fA-F]{3,6}/.test(authSrc), false, 'AuthGateScreen must use theme tokens only');
  assert.equal(authSrc.includes('data-testid="auth-login-tester-btn"'), true);
  assert.equal(authSrc.includes('data-testid="auth-replay-intro-btn"'), true);
  assert.equal(authSrc.includes('Coming Soon'), true);
  assert.equal(authSrc.includes('aria-disabled="true"'), true);

  // 5. BootIntroScreen uses /intro.mp4, matte #14181E backdrop, playsInline, unmuted first, Skip & Tap to Start
  const introSrc = fs.readFileSync(path.join(root, 'src/components/BootIntroScreen.tsx'), 'utf8');
  assert.equal(introSrc.includes('#14181E'), true);
  assert.equal(introSrc.includes('playsInline'), true);
  assert.equal(introSrc.includes('preload="auto"'), true);
  assert.equal(introSrc.includes('video.muted = false'), true);
  assert.equal(introSrc.includes('Tap to Start'), true);
  assert.equal(introSrc.includes('Skip'), true);

  // 6. App.tsx holds menu music & TitleScreen until bootPhase === 'menu'
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  assert.equal(appSrc.includes("if (bootPhase !== 'menu') return;"), true);
  assert.equal(appSrc.includes("if (bootPhaseRef.current !== 'menu') return;"), true);
  assert.equal(appSrc.includes("bootPhase === 'menu' && hud.screen === 'title'"), true);

  // 7. Roadmap sync & SF1 save compatibility
  const rv = roadmapMod.validateRoadmapIntegrity(roadmapMod.ROADMAP_JOURNEY_NODES, CURRENT_VERSION);
  assert.equal(rv.valid, true, `Roadmap invalid: ${rv.errors.join('; ')}`);
  const v190Node = roadmapMod.ROADMAP_JOURNEY_NODES.find((n) => n.linkedVersion === 'v0.19.0-alpha');
  assert.equal(v190Node?.status, 'shipped');
  const nextNode = roadmapMod.ROADMAP_JOURNEY_NODES.find((n) => n.linkedVersion === 'v0.20.0-alpha');
  assert.equal(nextNode?.status, 'up_next');
  const sf1 = progMod.exportSaveCode(progMod.createDefaultSave());
  assert.equal(sf1.startsWith('SF1:'), true);
  assert.equal(progMod.importSaveCode(sf1).ok, true);
});

test('v0.18.12-alpha: Dual-Orientation Boot Intro, War-Room Radar Graph, Biome Recon & Locked Previews', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const authMod = await import('../config/authProviders');
  const radarMod = await import('../data/radarGraph');
  const roadmapMod = await import('../data/roadmap');
  const levelsMod = await import('../config/levels');
  const progMod = await import('./progression');
  const root = process.cwd();

  // 1. pickIntroVideoSrc pure orientation switching
  assert.equal(authMod.INTRO_VIDEO_SRC, '/intro.mp4');
  assert.equal(authMod.INTRO_VIDEO_HORIZONTAL_SRC, '/intro_h.mp4');
  assert.equal(authMod.pickIntroVideoSrc(1920, 1080), '/intro_h.mp4');
  assert.equal(authMod.pickIntroVideoSrc(844, 390), '/intro_h.mp4');
  assert.equal(authMod.pickIntroVideoSrc(390, 844), '/intro.mp4');
  assert.equal(authMod.pickIntroVideoSrc(800, 800), '/intro.mp4');
  assert.equal(authMod.pickIntroVideoSrc(Number.NaN, 800), '/intro.mp4');

  // 2. Auth provider slots & intro sessionStorage flag helpers
  assert.equal(authMod.getAuthProviderSlot('tester').enabled, true);
  assert.equal(authMod.getAuthProviderSlot('tester').comingSoon, false);
  for (const id of ['google', 'apple', 'email'] as const) {
    assert.equal(authMod.getAuthProviderSlot(id).enabled, false);
    assert.equal(authMod.getAuthProviderSlot(id).comingSoon, true);
  }
  const mem = new Map<string, string>();
  const mockStorage: import('../config/authProviders').MinimalSessionStorage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => { mem.set(k, v); },
    removeItem: (k) => { mem.delete(k); },
  };
  assert.equal(authMod.getInitialBootPhase(mockStorage), 'intro');
  authMod.markIntroSeenInSession(mockStorage);
  assert.equal(authMod.getInitialBootPhase(mockStorage), 'auth');
  authMod.clearIntroSeenInSession(mockStorage);
  assert.equal(authMod.getInitialBootPhase(mockStorage), 'intro');

  // 3. Roadmap War-Room Radar graph adapter preserves every milestone with zero dropped entries
  const radarGraph = radarMod.buildRoadmapRadarGraph(
    roadmapMod.ROADMAP_JOURNEY_NODES,
    CURRENT_VERSION
  );
  assert.equal(radarGraph.nodes.length, roadmapMod.ROADMAP_JOURNEY_NODES.length);
  assert.equal(radarGraph.edges.length, roadmapMod.ROADMAP_JOURNEY_NODES.length - 1);
  assert.deepEqual(
    radarGraph.nodes.map((n) => n.id),
    roadmapMod.ROADMAP_JOURNEY_NODES.map((m) => m.id)
  );
  const currentBeacons = radarGraph.nodes.filter((n) => n.state === 'current');
  assert.equal(currentBeacons.length, 1);
  assert.equal(currentBeacons[0].isCurrent, true);
  assert.equal(currentBeacons[0].milestone.linkedVersion, CURRENT_VERSION);
  assert.equal(radarGraph.currentNodeId, currentBeacons[0].id);

  // 4. Biome Recon graph preserves all upcoming (non-playable) biomes verbatim
  const upcomingBiomes = levelsMod.BIOME_PACKS.filter((b) => !b.playable);
  const biomeGraph = radarMod.buildBiomeReconGraph(levelsMod.BIOME_PACKS);
  assert.equal(biomeGraph.nodes.length, upcomingBiomes.length);
  assert.equal(biomeGraph.edges.length, Math.max(0, upcomingBiomes.length - 1));
  assert.deepEqual(
    biomeGraph.nodes.map((n) => n.pack.id),
    upcomingBiomes.map((b) => b.id)
  );

  // 5. Both MP4s exist directly in public/, rules mention both, theme tokens enforced
  assert.equal(fs.existsSync(path.join(root, 'public/intro.mp4')), true);
  assert.equal(fs.existsSync(path.join(root, 'public/intro_h.mp4')), true);
  const rulesSrc = fs.readFileSync(path.join(root, '.agents/rules/swarmfront.md'), 'utf8');
  assert.equal(rulesSrc.includes('public/intro.mp4'), true);
  assert.equal(rulesSrc.includes('public/intro_h.mp4'), true);
  for (const rel of [
    'src/components/WarRoomRadarKit.tsx',
    'src/components/ChangelogModal.tsx',
    'src/components/AuthGateScreen.tsx',
  ]) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.equal(/#[0-9a-fA-F]{3,6}/.test(src), false, `${rel} must not contain hardcoded hex colours`);
  }

  // 6. Roadmap integrity & SF1 save compatibility
  const rv = roadmapMod.validateRoadmapIntegrity(roadmapMod.ROADMAP_JOURNEY_NODES, CURRENT_VERSION);
  assert.equal(rv.valid, true, `Roadmap invalid: ${rv.errors.join('; ')}`);
  const v190Node = roadmapMod.ROADMAP_JOURNEY_NODES.find((n) => n.linkedVersion === 'v0.19.0-alpha');
  assert.equal(v190Node?.status, 'shipped');
  const nextNode = roadmapMod.ROADMAP_JOURNEY_NODES.find((n) => n.linkedVersion === 'v0.20.0-alpha');
  assert.equal(nextNode?.status, 'up_next');
  const sf1 = progMod.exportSaveCode(progMod.createDefaultSave());
  assert.equal(sf1.startsWith('SF1:'), true);
  assert.equal(progMod.importSaveCode(sf1).ok, true);
});

// ============================================================================
// v0.19.0-alpha — 11-BOSS CAMPAIGN ROSTER, MODULAR ABILITIES & 3-PHASE SOVEREIGN
// ============================================================================

async function withHeadlessSwarmEngineGlobals<T>(
  fn: (makeCanvas: () => HTMLCanvasElement) => Promise<T> | T
): Promise<T> {
  const g = globalThis as Record<string, unknown>;
  const savedKeys = [
    'window',
    'document',
    'ResizeObserver',
    'requestAnimationFrame',
    'cancelAnimationFrame',
  ] as const;
  const prev = new Map<string, unknown>();
  const hadKey = new Map<string, boolean>();
  for (const k of savedKeys) {
    hadKey.set(k, Object.prototype.hasOwnProperty.call(g, k));
    prev.set(k, g[k]);
  }

  const makeMockCtx2D = (): CanvasRenderingContext2D => {
    const noop = () => {};
    const gradientStub = { addColorStop: noop };
    const target: Record<string, unknown> = {
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      font: '12px sans-serif',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      measureText: (txt: string) => ({ width: String(txt).length * 7 }),
      createLinearGradient: () => gradientStub,
      createRadialGradient: () => gradientStub,
      createPattern: () => null,
      createImageData: (w: number, h: number) => ({
        data: new Uint8ClampedArray(Math.max(4, w * h * 4)),
        width: w,
        height: h,
      }),
      getImageData: (_x: number, _y: number, w: number, h: number) => ({
        data: new Uint8ClampedArray(Math.max(4, w * h * 4)),
        width: w,
        height: h,
      }),
    };
    return new Proxy(target, {
      get(obj, prop: string) {
        if (prop in obj) return obj[prop];
        return noop;
      },
      set(obj, prop: string, val: unknown) {
        obj[prop] = val;
        return true;
      },
    }) as unknown as CanvasRenderingContext2D;
  };

  const makeCanvas = (): HTMLCanvasElement => {
    const ctx2d = makeMockCtx2D();
    return {
      width: 960,
      height: 600,
      style: { cursor: '' },
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        right: 960,
        bottom: 600,
        width: 960,
        height: 600,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }),
      getContext: (kind: string) => (kind === '2d' ? ctx2d : null),
      addEventListener: () => {},
      removeEventListener: () => {},
      setPointerCapture: () => {},
      releasePointerCapture: () => {},
      hasPointerCapture: () => false,
    } as unknown as HTMLCanvasElement;
  };

  g.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  g.requestAnimationFrame = () => 1;
  g.cancelAnimationFrame = () => {};
  g.window = {
    devicePixelRatio: 1,
    innerWidth: 960,
    innerHeight: 600,
    addEventListener: () => {},
    removeEventListener: () => {},
    setTimeout,
    clearTimeout,
  };
  g.document = {
    hidden: false,
    addEventListener: () => {},
    removeEventListener: () => {},
    createElement: (tag: string) => (tag === 'canvas' ? makeCanvas() : {}),
    documentElement: {
      getAttribute: () => null,
      style: { getPropertyValue: () => '' },
    },
  };

  try {
    return await fn(makeCanvas);
  } finally {
    for (const k of savedKeys) {
      if (hadKey.get(k)) {
        g[k] = prev.get(k);
      } else {
        delete g[k];
      }
    }
  }
}

test('v0.19.0-alpha Part 1: 11 Unique Boss Roster, 27 Contiguous Codes, Legacy Retirement/Fallback & Endless Wave Picker (Waves 5..60)', async () => {
  const enemiesMod = await import('../config/enemies');
  const levelsMod = await import('../config/levels');
  const tutorialMod = await import('../config/tutorial');
  const mapGenMod = await import('./mapGenerator');
  const progMod = await import('./progression');
  const previewMod = await import('./wavePreview');

  // 1. Contiguous 0..26 codes with preserved non-boss indices 0..5 & 9..14
  assert.equal(enemiesMod.ENEMY_DEFS.length, 27);
  assert.equal(enemiesMod.CATALOG_ENEMY_DEFS.length, 23);
  assert.equal(enemiesMod.PRIMARY_BOSS_ARCHETYPES.length, 11);
  assert.equal(enemiesMod.BOSS_ARCHETYPES.length, 11);
  assert.equal(enemiesMod.ENDLESS_BOSS_ROTATION.length, 7);

  for (let i = 0; i < enemiesMod.ENEMY_DEFS.length; i++) {
    assert.equal(enemiesMod.ENEMY_DEFS[i].code, i, `Code mismatch at index ${i}`);
    assert.equal(enemiesMod.ENEMY_BY_CODE[i].id, enemiesMod.ENEMY_DEFS[i].id);
  }
  const preservedStandardCodes: Record<number, string> = {
    0: 'shambler',
    1: 'sprinter',
    2: 'hazmat',
    3: 'armored_brute',
    4: 'riot_shielder',
    5: 'field_medic',
    9: 'signal_jammer',
    10: 'tunnel_burrower',
    11: 'brood_carrier',
    12: 'siphon_leech',
    13: 'reactive_breacher',
    14: 'brood_mite',
  };
  for (const [codeStr, expectedId] of Object.entries(preservedStandardCodes)) {
    assert.equal(enemiesMod.ENEMY_BY_CODE[Number(codeStr)].id, expectedId);
  }

  // 2. All 11 primary bosses carry complete dossier fields, OST tiers, and short preview hints
  const expectedPrimaryBosses = [
    ['boss_test_rig_mk1', 'BOOTCAMP', 'B1'],
    ['boss_ironclad_ram', 'S-01', 'B1'],
    ['boss_hive_truck', 'S-02', 'B1'],
    ['boss_signal_jammer', 'S-03', 'B1'],
    ['boss_plague_vat', 'S-04', 'B2'],
    ['boss_kraken_hull', 'S-05', 'B2'],
    ['boss_sapper_king', 'S-06', 'B2'],
    ['boss_blitz_train', 'S-07', 'B2'],
    ['boss_iron_wall', 'S-08', 'B2'],
    ['boss_split_hydra', 'S-09', 'B2'],
    ['boss_blacksite_sovereign', 'S-10', 'B3'],
  ] as const;

  assert.deepEqual(
    enemiesMod.PRIMARY_BOSS_ARCHETYPES,
    expectedPrimaryBosses.map(([id]) => id)
  );
  for (const [id, tag, tier] of expectedPrimaryBosses) {
    const def = enemiesMod.ENEMY_BY_ID[id];
    assert.ok(def, `Missing primary boss ${id}`);
    assert.equal(def.isBoss, true);
    assert.equal(Boolean(def.isSubBoss), false);
    assert.equal(def.bossSectorTag, tag);
    assert.equal(def.bossMusicTier, tier);
    assert.ok((def.bossWeakness ?? '').length > 10, `${id} missing bossWeakness`);
    assert.ok((def.bossCounters ?? []).length >= 2, `${id} missing bossCounters`);
    assert.ok((def.bossSilhouetteSummary ?? '').length > 12, `${id} missing bossSilhouetteSummary`);
    assert.ok((def.bossModules ?? []).length >= 1, `${id} missing bossModules`);
    assert.ok(previewMod.getEnemyShortTraitHint(def).length >= 4);
  }
  assert.equal(enemiesMod.ENEMY_BY_ID.boss_blacksite_sovereign.bossPhases?.length, 2);
  assert.ok(enemiesMod.ENEMY_BY_ID.boss_blacksite_sovereign.classifiedPhaseIntel);

  // 3. Campaign S-01..S-10 + Bootcamp bindings & full retirement of legacy 3 placeholder bosses
  const retiredSet = new Set<string>(enemiesMod.RETIRED_LEGACY_BOSS_IDS);
  const bootcampR5 = tutorialMod.BOOTCAMP_LEVEL_DEF.waves[4];
  assert.equal(bootcampR5.label, 'Round 5 · Test-Rig MK-I');
  assert.equal(
    bootcampR5.groups.some((g) => g.enemyType === 'boss_test_rig_mk1' && g.count === 1),
    true
  );

  const sectorExpectedFinalBoss: Record<string, string> = {
    lvl_1: 'boss_ironclad_ram',
    lvl_2: 'boss_hive_truck',
    lvl_3: 'boss_signal_jammer',
    lvl_4: 'boss_plague_vat',
    lvl_5: 'boss_kraken_hull',
    lvl_6: 'boss_sapper_king',
    lvl_7: 'boss_blitz_train',
    lvl_8: 'boss_iron_wall',
    lvl_9: 'boss_split_hydra',
    lvl_10: 'boss_blacksite_sovereign',
  };
  for (const lvl of levelsMod.LEVEL_DEFS) {
    for (const w of lvl.waves) {
      for (const g of w.groups) {
        assert.equal(retiredSet.has(g.enemyType), false, `Retired boss ${g.enemyType} found in ${lvl.id}`);
        assert.ok(enemiesMod.ENEMY_BY_ID[g.enemyType], `Unknown enemy ${g.enemyType} in ${lvl.id}`);
        assert.equal(Boolean(enemiesMod.ENEMY_BY_ID[g.enemyType].isSubBoss), false);
      }
    }
    const finalWave = lvl.waves[lvl.waves.length - 1];
    const finalBosses = finalWave.groups.filter((g) => enemiesMod.ENEMY_BY_ID[g.enemyType].isBoss);
    assert.equal(finalBosses.length, 1, `${lvl.id} final wave should feature exactly 1 primary boss`);
    assert.equal(finalBosses[0].enemyType, sectorExpectedFinalBoss[lvl.id]);
  }
  const lvl10 = levelsMod.LEVEL_BY_ID.lvl_10;
  assert.equal(lvl10.waves[4].label, 'Mid-Boss: Iron Wall');
  assert.equal(lvl10.waves[8].label, 'Final Boss: Black-Site Sovereign');

  // Procedural SF2 maps never emit retired legacy boss IDs
  for (const preset of ['open', 'mixed', 'locked'] as const) {
    const gen = mapGenMod.generateProceduralMap({
      ...mapGenMod.DEFAULT_GENERATOR_OPTIONS,
      blockingFreedom: preset,
      seed: 4242,
    });
    for (const w of gen.waves) {
      for (const g of w.groups) {
        assert.equal(retiredSet.has(g.enemyType), false);
        assert.ok(enemiesMod.ENEMY_BY_ID[g.enemyType]);
      }
    }
  }

  // 4. Legacy save migration & resolveEnemyDefWithLegacyFallback never crash
  assert.equal(enemiesMod.resolveEnemyDefWithLegacyFallback('boss_juggernaut')?.id, 'boss_ironclad_ram');
  assert.equal(enemiesMod.resolveEnemyDefWithLegacyFallback('boss_breach_commander')?.id, 'boss_hive_truck');
  assert.equal(enemiesMod.resolveEnemyDefWithLegacyFallback('boss_siege_walker')?.id, 'boss_plague_vat');
  assert.equal(enemiesMod.resolveEnemyDefWithLegacyFallback('totally_unknown_id'), undefined);

  const migratedLegacy = progMod.migrateSaveData({
    version: 7,
    seenEnemies: [
      'shambler',
      'boss_juggernaut',
      'boss_breach_commander',
      'boss_siege_walker',
      'boss_ironclad_ram',
      'unknown_deleted_enemy',
    ],
  });
  assert.deepEqual(migratedLegacy.seenEnemies, [
    'shambler',
    'boss_ironclad_ram',
    'boss_hive_truck',
    'boss_plague_vat',
  ]);
  let s = progMod.createDefaultSave();
  s = progMod.markEnemySeenInSave(s, 'boss_siege_walker');
  s = progMod.markEnemySeenInSave(s, 'nonexistent_ghost_id');
  assert.deepEqual(s.seenEnemies, ['boss_plague_vat']);

  // 5. Endless wave boss picker across Waves 5..60
  const pickedEndlessBosses = new Set<string>();
  for (let waveNum = 5; waveNum <= 60; waveNum++) {
    const picked = levelsMod.pickEndlessMilestoneBoss(waveNum);
    const def = enemiesMod.ENEMY_BY_ID[picked];
    assert.ok(def, `Undefined Endless boss at wave ${waveNum}`);
    assert.equal(def.isBoss, true);
    assert.equal(Boolean(def.isSubBoss), false);
    assert.equal(retiredSet.has(picked), false);
    if (waveNum % 5 === 0) {
      pickedEndlessBosses.add(picked);
      const endlessWave = levelsMod.generateEndlessWave(levelsMod.LEVEL_DEFS[0], waveNum - 1);
      const bossGroups = endlessWave.groups.filter((g) => enemiesMod.ENEMY_BY_ID[g.enemyType].isBoss);
      assert.equal(bossGroups.length, 1);
      assert.equal(bossGroups[0].enemyType, picked);
    }
  }
  assert.equal(levelsMod.pickEndlessMilestoneBoss(20), 'boss_blacksite_sovereign');
  assert.equal(levelsMod.pickEndlessMilestoneBoss(30), 'boss_blacksite_sovereign');
  assert.equal(levelsMod.pickEndlessMilestoneBoss(45), 'boss_blacksite_sovereign');
  assert.equal(pickedEndlessBosses.size, 7);
});

test('v0.19.0-alpha Part 2: Live SwarmEngine Bootcamp Round 5 (Test-Rig MK-I) Simulation Clears Cleanly with Loaned Vulcan + Cryo', async () => {
  const { SwarmEngine } = await import('./SwarmEngine');
  const { BOOTCAMP_LEVEL_DEF, BOOTCAMP_PADS } = await import('../config/tutorial');
  const { createDefaultSave } = await import('./progression');
  const typeMod = await import('../config/types');

  await withHeadlessSwarmEngineGlobals((makeCanvas) => {
    const canvas = makeCanvas();
    let runResult: import('../config/types').RunOutcome | null = null;
    let latestSave = createDefaultSave();
    let sawArmorSurgeOnTestRig = false;

    const engine = new SwarmEngine(canvas, latestSave, {
      onHudUpdate: (hud) => {
        if (hud.activeBoss?.archetype === 'boss_test_rig_mk1' && hud.activeBoss.armorSurgeActive) {
          sawArmorSurgeOnTestRig = true;
        }
      },
      onPendingPlacementChange: () => {},
      onInspectorChange: () => {},
      onToast: () => {},
      onRunComplete: (outcome, nextSave) => {
        runResult = outcome;
        latestSave = nextSave;
      },
      onFirstSeenEnemy: (_enemy, nextSave) => {
        latestSave = nextSave;
      },
      onSaveUpdated: (nextSave) => {
        latestSave = nextSave;
      },
    });

    try {
      engine.startCustomLevel(BOOTCAMP_LEVEL_DEF, 'normal');
      const sim = engine as unknown as {
        stepSimulation: (dt: number) => void;
        callWaveCooldown: number;
        waitingBetweenWaves: boolean;
        bossKillsThisRun: number;
        placedTowers: Array<{ instanceId: number; towerId: string; x: number; y: number }>;
        enemies: import('./pools').EnemyPool;
      };

      const stepUntilWaveDone = (maxSeconds = 90) => {
        const maxTicks = Math.ceil(maxSeconds * 60);
        for (let t = 0; t < maxTicks; t++) {
          sim.stepSimulation(1 / 60);
          for (let k = 0; k < sim.enemies.activeCount; k++) {
            const eIdx = sim.enemies.activeList[k];
            if (
              sim.enemies.isBoss[eIdx] === 1 &&
              (sim.enemies.phaseFlags[eIdx] & typeMod.BOSS_FLAG_ARMOR_SURGE) !== 0
            ) {
              sawArmorSurgeOnTestRig = true;
            }
          }
          if (runResult || sim.waitingBetweenWaves) return;
        }
        assert.fail('Bootcamp wave timed out before finishing');
      };

      // Round 1: Place Vulcan on Pad 1 (356, 210)
      engine.setTutorialHighlightState('pad_1', 'none', false, null);
      engine.startPendingPlacement('vulcan');
      assert.equal(engine.confirmPendingPlacement(), true);
      assert.equal(sim.placedTowers.length, 1);
      sim.callWaveCooldown = 0;
      engine.callNextWaveEarly();
      stepUntilWaveDone();

      // Round 2: Upgrade Pad 1 Vulcan Damage to Rank 2
      const pad1Vulcan = sim.placedTowers[0];
      engine.inspectTowerById(pad1Vulcan.instanceId);
      assert.equal(engine.upgradeInspectedTowerTrack('damage'), true);
      sim.callWaveCooldown = 0;
      engine.callNextWaveEarly();
      stepUntilWaveDone();

      // Round 3: Clone upgraded Pad 1 Vulcan onto Pad 2 (448, 254)
      const pad2 = BOOTCAMP_PADS.find((p) => p.id === 'pad_2')!;
      const pad2Client = engine.worldToClient(pad2.x, pad2.y);
      assert.equal(engine.startCloneDrag(pad1Vulcan.instanceId, pad2Client.x, pad2Client.y), true);
      const pendingRef = (engine as unknown as {
        pendingPlacement: { phase: string; cursorX: number; cursorY: number; worldX: number; worldY: number };
      }).pendingPlacement;
      pendingRef.phase = 'locked';
      pendingRef.cursorX = pad2.x;
      pendingRef.cursorY = pad2.y;
      pendingRef.worldX = pad2.x;
      pendingRef.worldY = pad2.y;
      assert.equal(engine.confirmPendingPlacement(), true);
      assert.equal(sim.placedTowers.length, 2);
      sim.callWaveCooldown = 0;
      engine.callNextWaveEarly();
      stepUntilWaveDone();

      // Round 4: Place Cryo on Pad 3 (204, 210)
      engine.setTutorialHighlightState('pad_3', 'none', false, null);
      engine.startPendingPlacement('cryo');
      assert.equal(engine.confirmPendingPlacement(), true);
      assert.equal(sim.placedTowers.length, 3);
      sim.callWaveCooldown = 0;
      engine.callNextWaveEarly();
      stepUntilWaveDone();

      // Round 5: Final Exam featuring Test-Rig MK-I Boss
      sim.callWaveCooldown = 0;
      engine.callNextWaveEarly();
      stepUntilWaveDone(120);

      assert.ok(runResult, 'Expected Bootcamp Round 5 to emit RunOutcome');
      const finalBootcampOutcome = runResult as import('../config/types').RunOutcome;
      assert.equal(finalBootcampOutcome.victory, true, 'Loaned Twin Vulcans + Cryo must beat Bootcamp Round 5 Test-Rig MK-I');
      assert.equal(sim.bossKillsThisRun, 1, 'Test-Rig MK-I must be slain before reaching the Base Core');
      assert.ok(finalBootcampOutcome.baseHp >= 2, `Expected Base HP > 1 without safety-net clamp, got ${finalBootcampOutcome.baseHp}`);
      assert.equal(sawArmorSurgeOnTestRig, true, 'Test-Rig MK-I should trigger its armor_surge plating pulse');
      assert.equal(
        latestSave.seenEnemies.includes('boss_test_rig_mk1'),
        true,
        'Bootcamp Round 5 should silently unlock Test-Rig MK-I in Field Manual'
      );
    } finally {
      engine.destroy();
    }
  });
});

test('v0.19.0-alpha Part 3: Modular Boss Abilities, Fixed-Step dt Scaling, Turret Stun/Jammer Expiration & Strict Active-Minion Caps', async () => {
  const { BossAbilitySystem } = await import('./bossAbilities');
  const { EnemyPool, ParticlePool } = await import('./pools');
  const { SpatialHashGrid } = await import('./spatialGrid');
  const { StreamGroundDecalPool } = await import('./streamVfx');
  const { compileLevelGraph, computeRouteTable, pickNextDirectedEdge } = await import('./pathfinding');
  const { LEVEL_BY_ID } = await import('../config/levels');
  const { ENEMY_BY_ID } = await import('../config/enemies');
  const typesMod = await import('../config/types');

  const makeHarness = (levelId = 'lvl_2') => {
    const level = LEVEL_BY_ID[levelId];
    const graph = compileLevelGraph(level);
    const routeTable = computeRouteTable(graph, new Set());
    const pool = new EnemyPool(256);
    const spatialGrid = new SpatialHashGrid(256, 64);
    spatialGrid.resize(1200, 800);
    const queryBuf = new Int32Array(256);
    const streamDecals = new StreamGroundDecalPool();
    const particles = new ParticlePool(128);
    const towers: import('./bossAbilities').BossTowerTarget[] = [];
    const sys = new BossAbilitySystem();
    let seed = 12345;
    const unlocked: string[] = [];

    const ctx: import('./bossAbilities').BossAbilityStepContext = {
      pool,
      graph,
      routeTable,
      spatialGrid,
      queryBuf,
      towers,
      streamDecals,
      particles,
      waveHpMult: 1,
      waveSpeedMult: 1,
      waveArmorBonus: 0,
      waveKillRewardMult: 1,
      attractMode: false,
      nextSeed: () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed;
      },
      isCombatTower: (t) => t.barricadeSlotId === null && t.towerId !== 'radar',
      onScreenJolt: () => {},
      onToast: () => {},
      onSilentUnlockEnemy: (arch) => unlocked.push(arch),
    };

    const spawnBoss = (id: import('../config/types').EnemyArchetype, progress = 80) => {
      const idx = pool.allocate();
      const def = ENEMY_BY_ID[id];
      const spawnNode = graph.spawnNodeIndices[0];
      const edgeOpt = pickNextDirectedEdge(routeTable, spawnNode, 7, 0)!;
      const edge = graph.edges[edgeOpt.edgeIdx];
      const clampedProg = Math.min(progress, edge.length * 0.8);
      pool.type[idx] = def.code;
      pool.isBoss[idx] = 1;
      pool.hp[idx] = def.hp;
      pool.maxHp[idx] = def.hp;
      pool.armor[idx] = def.armor;
      pool.flatArmor[idx] = def.flatArmor;
      pool.frontalReduction[idx] = def.frontalReduction;
      pool.baseSpeed[idx] = def.speed;
      pool.radius[idx] = def.radius;
      pool.edgeIdx[idx] = edgeOpt.edgeIdx;
      pool.edgeForward[idx] = edgeOpt.forward ? 1 : 0;
      pool.edgeProgress[idx] = clampedProg;
      const t = clampedProg / Math.max(1, edge.length);
      pool.x[idx] = edgeOpt.forward
        ? edge.ax + (edge.bx - edge.ax) * t
        : edge.bx + (edge.ax - edge.bx) * t;
      pool.y[idx] = edgeOpt.forward
        ? edge.ay + (edge.by - edge.ay) * t
        : edge.by + (edge.ay - edge.by) * t;
      pool.distToBase[idx] = routeTable.distToBase[edgeOpt.targetNodeIdx] + (edge.length - clampedProg);
      sys.onBossSpawned(pool, idx, def);
      return idx;
    };

    const step = (dt: number, ticks = 1) => {
      for (let i = 0; i < ticks; i++) {
        spatialGrid.clear();
        for (let k = 0; k < pool.activeCount; k++) {
          const eIdx = pool.activeList[k];
          if (pool.koTimer[eIdx] <= 0) {
            spatialGrid.insert(eIdx, pool.x[eIdx], pool.y[eIdx]);
          }
        }
        sys.step(dt, ctx);
      }
    };

    return { pool, sys, ctx, towers, streamDecals, unlocked, spawnBoss, step };
  };

  // 1. Pause (dt = 0) & EMP silence suppression + fixed-step dt parity
  {
    const hA = makeHarness('lvl_1');
    const hB = makeHarness('lvl_1');
    const idxA = hA.spawnBoss('boss_ironclad_ram');
    const idxB = hB.spawnBoss('boss_ironclad_ram');
    const initialTimer = hA.pool.abilityTimer[idxA];
    hA.step(0, 30); // paused: zero timer change
    assert.equal(hA.pool.abilityTimer[idxA], initialTimer);

    // Silence freezes active casting
    hA.pool.empSilenceTimer[idxA] = 5.0;
    hA.step(1 / 60, 120);
    assert.equal(hA.pool.bossFrontalBonus[idxA], 0);
    hA.pool.empSilenceTimer[idxA] = 0;

    // 300 steps @ 1/60s === 150 steps @ 1/30s (5.0s elapsed -> telegraph -> frontal charge active)
    const hC = makeHarness('lvl_1');
    const idxC = hC.spawnBoss('boss_ironclad_ram');
    hB.step(1 / 60, 300);
    hC.step(1 / 30, 150);
    assert.ok(Math.abs(hB.pool.bossStateTimer[idxB] - hC.pool.bossStateTimer[idxC]) < 0.05);
    assert.equal(hB.pool.bossFrontalBonus[idxB] > 0.3, true);
    assert.equal(hB.pool.bossSpeedMult[idxB] > 1.4, true);
    // Expires cleanly back to baseline
    hB.step(1 / 60, 200);
    assert.equal(hB.pool.bossFrontalBonus[idxB], 0);
    assert.equal(hB.pool.bossSpeedMult[idxB], 1);
  }

  // 2. Hive-Truck drop_pod_spawn strictly enforces maxActiveMinions <= 10 across repeated cycles
  {
    const h = makeHarness('lvl_2');
    const bossIdx = h.spawnBoss('boss_hive_truck');
    const bossUid = h.pool.generation[bossIdx];
    for (let sec = 0; sec < 45; sec++) {
      h.step(1 / 60, 60);
      const counts = h.sys.countActiveBossMinions(h.pool, bossUid);
      assert.ok(counts.owned <= 10, `Hive-Truck exceeded maxActiveMinions=10 (got ${counts.owned})`);
    }
    assert.equal(h.sys.countActiveBossMinions(h.pool, bossUid).owned, 10);

    // Release 3 minions -> next drop-pod cycle tops back up to 10 and never 11+
    let released = 0;
    for (let k = h.pool.activeCount - 1; k >= 0 && released < 3; k--) {
      const eIdx = h.pool.activeList[k];
      if (h.pool.bossOwnerUid[eIdx] === bossUid) {
        h.pool.release(eIdx);
        released++;
      }
    }
    assert.equal(h.sys.countActiveBossMinions(h.pool, bossUid).owned, 7);
    h.step(1 / 60, 60 * 9);
    assert.equal(h.sys.countActiveBossMinions(h.pool, bossUid).owned, 10);
  }

  // 3. Sapper King turret_stun_lob airborne canister flight & Signal Jammer jammer_pulse debuff
  {
    const h = makeHarness('lvl_6');
    const sapperIdx = h.spawnBoss('boss_sapper_king');
    const bx = h.pool.x[sapperIdx];
    const by = h.pool.y[sapperIdx];
    h.towers.push(
      { instanceId: 1, towerId: 'vulcan', x: bx + 60, y: by + 20, footprintRadius: 16, barricadeSlotId: null },
      { instanceId: 2, towerId: 'railgun', x: bx - 70, y: by + 35, footprintRadius: 16, barricadeSlotId: null },
      { instanceId: 3, towerId: 'radar', x: bx + 30, y: by - 30, footprintRadius: 16, barricadeSlotId: null }
    );
    // Advance until canisters are airborne
    let sawAirborne = false;
    for (let t = 0; t < 360; t++) {
      h.step(1 / 60, 1);
      if (h.sys.getRenderSnapshot().canisterCount === 2) {
        sawAirborne = true;
        break;
      }
    }
    assert.equal(sawAirborne, true, 'Sapper King should lob 2 EMP canisters at combat towers (skipping radar)');
    // Step past 1.1s flight -> both combat towers stunned for 2.5s, radar untouched
    h.step(1 / 60, 80);
    assert.ok((h.towers[0].bossStunTimer ?? 0) >= 2.4);
    assert.ok((h.towers[1].bossStunTimer ?? 0) >= 2.4);
    assert.equal(h.towers[2].bossStunTimer, undefined);

    // Signal Jammer boss jammer_pulse hits combat towers in radius
    const hJam = makeHarness('lvl_3');
    const jamIdx = hJam.spawnBoss('boss_signal_jammer');
    hJam.towers.push({
      instanceId: 10,
      towerId: 'vulcan',
      x: hJam.pool.x[jamIdx] + 50,
      y: hJam.pool.y[jamIdx] + 20,
      footprintRadius: 16,
      barricadeSlotId: null,
    });
    hJam.step(1 / 60, 300);
    assert.ok((hJam.towers[0].bossJamTimer ?? 0) > 0);
    assert.ok(Math.abs((hJam.towers[0].bossJamFireRateMult ?? 1) - 0.68) < 0.01);
  }

  // 4. Blitz-Train sprint_overheat bursts speed then enters vulnerable overheat stall
  {
    const h = makeHarness('lvl_7');
    const idx = h.spawnBoss('boss_blitz_train');
    let sawSprint = false;
    let sawOverheatVuln = false;
    for (let t = 0; t < 480; t++) {
      h.step(1 / 60, 1);
      if ((h.pool.phaseFlags[idx] & typesMod.BOSS_FLAG_SPRINT_ACTIVE) !== 0 && h.pool.bossSpeedMult[idx] > 1.6) {
        sawSprint = true;
      }
      if ((h.pool.phaseFlags[idx] & typesMod.BOSS_FLAG_OVERHEAT_VULN) !== 0 && h.pool.vulnTimer[idx] > 0) {
        sawOverheatVuln = true;
        assert.ok(h.pool.bossSpeedMult[idx] <= 0.1);
        assert.ok(Math.abs(h.pool.vulnBonus[idx] - 0.38) < 0.01);
        break;
      }
    }
    assert.equal(sawSprint, true);
    assert.equal(sawOverheatVuln, true);
  }
});

test('v0.19.0-alpha Part 4: Split-Hydra Zero-Progress-Loss Twin Fission & Black-Site Sovereign 3-Phase Finale (Zero Premature Victory)', async () => {
  const { SwarmEngine } = await import('./SwarmEngine');
  const { createDefaultSave } = await import('./progression');
  const { ENEMY_BY_ID, ENEMY_BY_CODE } = await import('../config/enemies');
  const typesMod = await import('../config/types');

  await withHeadlessSwarmEngineGlobals((makeCanvas) => {
    // A. Split-Hydra splits cleanly into 2 Hydra Cores at <= 50% HP (even on massive overkill hit) without losing progress
    {
      const canvas = makeCanvas();
      let prematureRunEnd = false;
      const engine = new SwarmEngine(canvas, createDefaultSave(), {
        onHudUpdate: () => {},
        onPendingPlacementChange: () => {},
        onInspectorChange: () => {},
        onToast: () => {},
        onRunComplete: () => {
          prematureRunEnd = true;
        },
        onFirstSeenEnemy: () => {},
      });
      try {
        engine.startLevel('lvl_9', 'normal');
        const sim = engine as unknown as {
          stepSimulation: (dt: number) => void;
          spawnEnemyOnGraph: (arch: string, nodeIdx: number, hpMult: number, speedMult: number) => void;
          applyDamageToEnemy: (eIdx: number, raw: number, ap: number, opts?: { isTrueDamage?: boolean }) => void;
          isPrepPhase: boolean;
          currentWaveIdx: number;
          spawningComplete: boolean;
          activeStreams: unknown[];
          seenEnemiesSet: Set<string>;
          enemies: import('./pools').EnemyPool;
        };
        sim.seenEnemiesSet.add('boss_split_hydra');
        sim.isPrepPhase = false;
        sim.currentWaveIdx = 9;
        sim.activeStreams = [];
        sim.spawningComplete = true;
        sim.spawnEnemyOnGraph('boss_split_hydra', 0, 1.0, 1.0);
        // Let Hydra walk forward along the lane for 2.5 seconds
        for (let i = 0; i < 150; i++) sim.stepSimulation(1 / 60);
        assert.equal(sim.enemies.aliveCount, 1);
        const hydraIdx = sim.enemies.activeList[0];
        const parentDistToBase = sim.enemies.distToBase[hydraIdx];
        const parentProgress = sim.enemies.edgeProgress[hydraIdx];
        assert.ok(parentProgress > 40, 'Hydra should have advanced down the lane');

        // Massive 99,999 true-damage hit intercepts via onBossLethalHit -> splits into 2 Hydra Cores with ZERO premature Victory!
        sim.applyDamageToEnemy(hydraIdx, 99999, 1.0, { isTrueDamage: true });
        assert.equal(prematureRunEnd, false, 'Split-Hydra lethal split must NOT trigger premature Victory');
        assert.equal(sim.enemies.aliveCount, 2, 'Split-Hydra must split into exact 2 Hydra Cores');
        for (let k = 0; k < sim.enemies.activeCount; k++) {
          const tIdx = sim.enemies.activeList[k];
          assert.equal(ENEMY_BY_CODE[sim.enemies.type[tIdx]].id, 'boss_split_hydra_twin');
          assert.ok(
            Math.abs(sim.enemies.distToBase[tIdx] - parentDistToBase) <= 2,
            `Twin core lost lane progress: ${sim.enemies.distToBase[tIdx]} vs ${parentDistToBase}`
          );
        }
      } finally {
        engine.destroy();
      }
    }

    // B. Black-Site Sovereign 3-Phase Finale: Phase 1 Bastion -> Phase 2 Mobile Assault -> Phase 3 Final Fracture (3 Sub-Bosses) -> Victory ONLY after all 3 die!
    {
      const canvas = makeCanvas();
      let runSummary: import('../config/types').RunOutcome | null = null;
      let latestSave = createDefaultSave();
      let latestBossHud: import('../config/types').ActiveBossHudInfo | null = null;
      const engine = new SwarmEngine(canvas, latestSave, {
        onHudUpdate: (hud) => {
          latestBossHud = hud.activeBoss;
        },
        onPendingPlacementChange: () => {},
        onInspectorChange: () => {},
        onToast: () => {},
        onRunComplete: (outcome, nextSave) => {
          runSummary = outcome;
          latestSave = nextSave;
        },
        onFirstSeenEnemy: (_e, nextSave) => {
          latestSave = nextSave;
        },
        onSaveUpdated: (nextSave) => {
          latestSave = nextSave;
        },
      });
      try {
        engine.startLevel('lvl_10', 'normal');
        const sim = engine as unknown as {
          stepSimulation: (dt: number) => void;
          spawnEnemyOnGraph: (arch: string, nodeIdx: number, hpMult: number, speedMult: number) => void;
          applyDamageToEnemy: (eIdx: number, raw: number, ap: number, opts?: { isTrueDamage?: boolean }) => void;
          emitHud: (force: boolean) => void;
          isPrepPhase: boolean;
          currentWaveIdx: number;
          spawningComplete: boolean;
          activeStreams: unknown[];
          seenEnemiesSet: Set<string>;
          screen: string;
          enemies: import('./pools').EnemyPool;
          bossAbilities: import('./bossAbilities').BossAbilitySystem;
        };
        sim.seenEnemiesSet.add('boss_blacksite_sovereign');
        sim.isPrepPhase = false;
        sim.currentWaveIdx = 9;
        sim.activeStreams = [];
        sim.spawningComplete = true;

        sim.spawnEnemyOnGraph('boss_blacksite_sovereign', 0, 1.0, 1.0);
        const sovIdx = sim.enemies.activeList[0];
        const sovUid = sim.enemies.generation[sovIdx];
        assert.equal(sim.enemies.bossPhase[sovIdx], 1);

        // Step 5 seconds: Sovereign walks into breach plaza, engages STATIC_ANCHOR, Bio-Shield, and spawns capped <= 12 buffed escorts
        for (let i = 0; i < 300; i++) sim.stepSimulation(1 / 60);
        assert.notEqual(sim.enemies.phaseFlags[sovIdx] & typesMod.BOSS_FLAG_STATIC_ANCHOR, 0);
        assert.equal(sim.enemies.bossSpeedMult[sovIdx], 0);
        assert.ok(sim.enemies.bioShieldHp[sovIdx] > 0);
        // Step another 20s to ensure Sovereign minion cap never exceeds 12
        for (let i = 0; i < 1200; i++) {
          sim.stepSimulation(1 / 60);
          assert.ok(sim.bossAbilities.countActiveBossMinions(sim.enemies, sovUid).owned <= 12);
        }
        sim.emitHud(true);
        const hudSnap = latestBossHud as import('../config/types').ActiveBossHudInfo | null;
        assert.equal(hudSnap?.phase, 1);
        assert.equal(hudSnap?.totalPhases, 3);
        assert.equal(hudSnap?.bossMusicTier, 'B3');

        // Clear escorts so Sovereign is the sole enemy on the map before testing Phase transitions
        for (let k = sim.enemies.activeCount - 1; k >= 0; k--) {
          const eIdx = sim.enemies.activeList[k];
          if (eIdx !== sovIdx) sim.enemies.release(eIdx);
        }
        assert.equal(sim.enemies.aliveCount, 1);

        // Lethal hit in Phase 1 -> intercepted into 1.2s overload -> transitions to Phase 2 Mobile Assault at 85% HP!
        sim.enemies.bioShieldHp[sovIdx] = 0;
        sim.applyDamageToEnemy(sovIdx, 99999, 1.0, { isTrueDamage: true });
        assert.equal(runSummary, null, 'Phase 1 lethal hit must NOT trigger Victory');
        assert.equal(sim.screen, 'playing');
        assert.notEqual(sim.enemies.phaseFlags[sovIdx] & typesMod.BOSS_FLAG_OVERLOAD_INVULN, 0);
        for (let i = 0; i < 90; i++) sim.stepSimulation(1 / 60); // 1.5s > 1.2s overload
        assert.equal(sim.enemies.bossPhase[sovIdx], 2);
        assert.equal(sim.enemies.phaseFlags[sovIdx] & typesMod.BOSS_FLAG_STATIC_ANCHOR, 0);
        assert.ok(sim.enemies.hp[sovIdx] >= ENEMY_BY_ID.boss_blacksite_sovereign.hp * 0.8);
        assert.ok(sim.enemies.bossSpeedMult[sovIdx] > 1.1);

        // Lethal hit in Phase 2 -> intercepted into 1.6s Phase 3 Final Fracture overload (ZERO premature Victory!)
        sim.enemies.bioShieldHp[sovIdx] = 0;
        sim.applyDamageToEnemy(sovIdx, 99999, 1.0, { isTrueDamage: true });
        assert.equal(runSummary, null, 'Phase 2 lethal hit must NOT trigger premature Victory');
        assert.equal(sim.screen, 'playing');
        assert.equal(sim.enemies.bossPhase[sovIdx], 3);
        assert.equal(sim.enemies.aliveCount, 1);

        // Step through the 1.6s fracture overload -> spawns all 3 sub-bosses & releases parent on exact same tick
        for (let i = 0; i < 110; i++) {
          sim.stepSimulation(1 / 60);
          assert.equal(runSummary, null, `Premature Victory fired during Phase 3 fracture tick ${i}`);
          assert.equal(sim.screen, 'playing');
        }

        const activeSubBossIds: string[] = [];
        for (let k = 0; k < sim.enemies.activeCount; k++) {
          const eIdx = sim.enemies.activeList[k];
          if (sim.enemies.koTimer[eIdx] <= 0) {
            activeSubBossIds.push(ENEMY_BY_CODE[sim.enemies.type[eIdx]].id);
          }
        }
        assert.deepEqual(
          activeSubBossIds.sort(),
          ['boss_sovereign_disruptor', 'boss_sovereign_herald', 'boss_sovereign_vanguard']
        );
        assert.equal(
          latestSave.seenEnemies.includes('boss_sovereign_vanguard'),
          true,
          'Phase 3 fracture must silently decrypt Sovereign Phase 3 dossier without pausing'
        );

        // Kill sub-bosses one by one: Victory MUST NOT fire after 1st or 2nd kill, ONLY after all 3 die!
        const killFirstLivingSubBoss = () => {
          for (let k = 0; k < sim.enemies.activeCount; k++) {
            const eIdx = sim.enemies.activeList[k];
            if (sim.enemies.koTimer[eIdx] <= 0) {
              sim.enemies.bioShieldHp[eIdx] = 0;
              sim.applyDamageToEnemy(eIdx, 99999, 1.0, { isTrueDamage: true });
              return;
            }
          }
        };

        killFirstLivingSubBoss();
        for (let i = 0; i < 20; i++) sim.stepSimulation(1 / 60);
        assert.equal(runSummary, null, 'Victory must not fire with 2 Sovereign sub-bosses still alive');

        killFirstLivingSubBoss();
        for (let i = 0; i < 20; i++) sim.stepSimulation(1 / 60);
        assert.equal(runSummary, null, 'Victory must not fire with 1 Sovereign sub-boss still alive');

        killFirstLivingSubBoss();
        for (let i = 0; i < 30; i++) {
          sim.stepSimulation(1 / 60);
          if (runSummary) break;
        }
        assert.ok(runSummary, 'Expected Victory after all 3 Phase-3 Sovereign sub-bosses are eliminated');
        assert.equal((runSummary as import('../config/types').RunOutcome).victory, true);
        assert.equal(sim.screen, 'victory');
      } finally {
        engine.destroy();
      }
    }
  });
});

test('v0.19.0-alpha Part 5: OST B1–B3 Boss Routing, UI Theme-Token Guardrails, Zero shadowBlur & Frozen 17-Turret Roster Check', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { execSync } = await import('node:child_process');
  const ostMod = await import('../config/ostConfig');
  const enemiesMod = await import('../config/enemies');
  const towersMod = await import('../config/towers');
  const barricadesMod = await import('../config/barricades');
  const root = process.cwd();

  // 1. Exact B1 / B2 / B3 OST routing across Bootcamp, S-01..S-10, all 3 Sovereign phases, and Endless Apex
  assert.equal(
    ostMod.selectBossTrack({ isTutorial: true, levelId: 'bootcamp_tutorial', bossArchetype: 'boss_test_rig_mk1' }),
    'B1'
  );
  for (const [lvl, arch] of [
    ['lvl_1', 'boss_ironclad_ram'],
    ['lvl_2', 'boss_hive_truck'],
    ['lvl_3', 'boss_signal_jammer'],
  ] as const) {
    assert.equal(ostMod.selectBossTrack({ levelId: lvl, bossArchetype: arch }), 'B1');
  }
  for (const [lvl, arch] of [
    ['lvl_4', 'boss_plague_vat'],
    ['lvl_5', 'boss_kraken_hull'],
    ['lvl_6', 'boss_sapper_king'],
    ['lvl_7', 'boss_blitz_train'],
    ['lvl_8', 'boss_iron_wall'],
    ['lvl_9', 'boss_split_hydra'],
    ['lvl_9', 'boss_split_hydra_twin'],
  ] as const) {
    assert.equal(ostMod.selectBossTrack({ levelId: lvl, bossArchetype: arch }), 'B2');
  }
  for (const sovArch of [
    'boss_blacksite_sovereign',
    'boss_sovereign_vanguard',
    'boss_sovereign_disruptor',
    'boss_sovereign_herald',
  ] as const) {
    assert.equal(
      ostMod.selectBossTrack({
        levelId: 'lvl_10',
        bossArchetype: sovArch,
        bossMusicTier: enemiesMod.ENEMY_BY_ID[sovArch].bossMusicTier,
      }),
      'B3'
    );
  }
  assert.equal(
    ostMod.selectBossTrack({ mode: 'endless', wave: 20, totalWaves: 8, bossArchetype: 'boss_blacksite_sovereign' }),
    'B3'
  );

  // 2. UI panels use --sf-* tokens only (zero hardcoded hex literals) & Canvas renderers have zero shadowBlur
  for (const rel of ['src/components/BossHpBar.tsx', 'src/components/FieldManualModal.tsx']) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.equal(/#[0-9a-fA-F]{3,8}/.test(src), false, `${rel} must use --sf-* theme tokens with zero hardcoded hex literals`);
  }
  for (const rel of ['src/engine/enemyRenderer.ts', 'src/engine/bossTelegraphs.ts']) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.equal(src.includes('shadowBlur'), false, `${rel} must never use per-frame ctx.shadowBlur`);
  }

  // 3. Frozen 17-turret roster check (16 combat/support towers + 1 barricade blueprint with 4 branches; zero git diff)
  assert.equal(towersMod.TOWER_DEFS.length, 17);
  assert.equal(barricadesMod.BARRICADE_BRANCHES.length, 4);
  const frozenDiff = execSync(
    'git diff --name-only -- src/config/towers.ts src/config/towerPaths.ts src/config/barricades.ts src/engine/towerTracks.ts',
    { cwd: root, encoding: 'utf8' }
  ).trim();
  assert.equal(frozenDiff, '', `Frozen turret files must have zero edits in v0.19.0-alpha, found: ${frozenDiff}`);
});

