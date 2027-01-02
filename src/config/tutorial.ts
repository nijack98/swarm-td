import { LevelDef, TutorialRuntimeSummary } from './types';

export const BOOTCAMP_LEVEL_ID = 'bootcamp_tutorial';
export const BOOTCAMP_LOANED_TOWERS = ['vulcan', 'cryo'] as const;

export type BootcampDeviceMode = 'pc' | 'mobile';
export type BootcampActiveModal = 'none' | 'manual' | 'menu' | 'settings';

export interface BootcampPadDef {
  id: 'pad_1' | 'pad_2' | 'pad_3';
  round: 1 | 3 | 4;
  x: number;
  y: number;
  shortLabel: string;
  towerId: string;
}

/**
 * Guided optimal placement pads on the Bootcamp map.
 * All pads sit >= 76u from road segments and >= 102u apart for crisp clearance.
 */
export const BOOTCAMP_PADS: readonly BootcampPadDef[] = [
  {
    id: 'pad_1',
    round: 1,
    x: 356,
    y: 210,
    shortLabel: 'TILE #1',
    towerId: 'vulcan',
  },
  {
    id: 'pad_2',
    round: 3,
    x: 448,
    y: 254,
    shortLabel: 'TILE #2',
    towerId: 'vulcan',
  },
  {
    id: 'pad_3',
    round: 4,
    x: 204,
    y: 210,
    shortLabel: 'TILE #3',
    towerId: 'cryo',
  },
] as const;

/**
 * Returns unlocked towers for the active match, temporarily loaning Vulcan and Cryo
 * during the Bootcamp tutorial without altering the player's real SaveData unlocks.
 */
export function getMatchUnlockedTowers(
  unlockedTowers: readonly string[],
  isTutorial: boolean
): string[] {
  if (!isTutorial) return [...unlockedTowers];
  return Array.from(new Set([...unlockedTowers, ...BOOTCAMP_LOANED_TOWERS]));
}

/**
 * Compact, unlosable 5-round Bootcamp Tutorial map.
 * Never part of `LEVEL_DEFS` so campaign counts (10 sectors / 50 stars) stay untouched.
 */
export const BOOTCAMP_LEVEL_DEF: LevelDef = {
  id: BOOTCAMP_LEVEL_ID,
  index: 0,
  isTutorial: true,
  name: 'Bootcamp',
  subtitle:
    'Guided 5-round training: placement, upgrades, turret cloning, and Cryo Shatter synergy.',
  plannedTheme: 'Training Proving Yard',
  mapSize: 'small',
  mapSizeLabel: 'Small',
  mapWidth: 760,
  mapHeight: 460,
  blockingFreedom: 'high',
  blockingFreedomLabel: 'Guided Training',
  laneCount: 1,
  difficultyLabel: 'Tutorial · 5 Rounds',
  startingCash: 220,
  enemyHpMultiplier: 0.72,
  enemySpeedMultiplier: 0.88,
  killRewardMultiplier: 1.3,
  waveClearBonus: 70,
  waveHpScalePerWave: 0.1,
  waveSpeedScalePerWave: 0.01,
  baseHp: 20,
  nodes: [
    { id: 'S0', x: 52, y: 130, kind: 'spawn' },
    { id: 'J1', x: 280, y: 130, kind: 'junction' },
    { id: 'J2', x: 280, y: 330, kind: 'junction' },
    { id: 'J3', x: 530, y: 330, kind: 'junction' },
    { id: 'J4', x: 630, y: 230, kind: 'junction' },
    { id: 'BASE', x: 696, y: 230, kind: 'base' },
  ],
  edges: [
    { id: 'e_s0_j1', from: 'S0', to: 'J1' },
    { id: 'e_j1_j2', from: 'J1', to: 'J2' },
    { id: 'e_j2_j3', from: 'J2', to: 'J3' },
    { id: 'e_j3_j4', from: 'J3', to: 'J4' },
    { id: 'e_j4_base', from: 'J4', to: 'BASE' },
  ],
  barricadeSlots: [],
  waterZones: [
    {
      id: 'w_boot_pond',
      label: 'Training Basin',
      shape: { kind: 'rect', x: 520, y: 56, width: 120, height: 60 },
    },
  ],
  mapObstacles: [
    {
      id: 'obs_boot_crates',
      kind: 'low',
      label: 'Supply Crates',
      blocksPlacement: true,
      blocksLOS: false,
      shape: { kind: 'rect', x: 88, y: 346, width: 56, height: 36 },
    },
  ],
  challenges: {
    normalClearLabel: 'Complete all 5 Bootcamp training rounds',
    perfectHpLabel: 'Keep Training Base intact',
    speedParSeconds: 180,
    speedClearLabel: 'Finish Bootcamp under 3:00',
    hardcoreLabel: 'Bootcamp runs in Guided Mode',
    endlessBiomassThreshold: 1000,
    endlessLabel: 'Tutorial training run',
  },
  waves: [
    {
      waveNumber: 1,
      label: 'Round 1 · Scout Pack',
      earlyBonus: 20,
      waveClearBonus: 70,
      groups: [
        { enemyType: 'shambler', count: 10, spawnInterval: 0.42, delay: 0 },
      ],
    },
    {
      waveNumber: 2,
      label: 'Round 2 · Upgraded Firepower',
      earlyBonus: 25,
      waveClearBonus: 85,
      groups: [
        { enemyType: 'shambler', count: 14, spawnInterval: 0.32, delay: 0 },
        { enemyType: 'sprinter', count: 6, spawnInterval: 0.36, delay: 1.2 },
      ],
    },
    {
      waveNumber: 3,
      label: 'Round 3 · Cloned Crossfire',
      earlyBonus: 25,
      waveClearBonus: 90,
      groups: [
        { enemyType: 'shambler', count: 22, spawnInterval: 0.24, delay: 0 },
        { enemyType: 'sprinter', count: 10, spawnInterval: 0.28, delay: 1.0 },
      ],
    },
    {
      waveNumber: 4,
      label: 'Round 4 · Cryo Shatter',
      earlyBonus: 30,
      waveClearBonus: 95,
      groups: [
        { enemyType: 'shambler', count: 28, spawnInterval: 0.18, delay: 0 },
        { enemyType: 'sprinter', count: 14, spawnInterval: 0.22, delay: 0.8 },
      ],
    },
    {
      waveNumber: 5,
      label: 'Round 5 · Test-Rig MK-I',
      earlyBonus: 35,
      waveClearBonus: 100,
      groups: [
        { enemyType: 'shambler', count: 30, spawnInterval: 0.15, delay: 0 },
        { enemyType: 'sprinter', count: 14, spawnInterval: 0.19, delay: 0.8 },
        { enemyType: 'riot_shielder', count: 3, spawnInterval: 0.45, delay: 1.5 },
        { enemyType: 'boss_test_rig_mk1', count: 1, spawnInterval: 1.0, delay: 2.2 },
      ],
    },
  ],
};

export type BootcampStepId =
  | 'r1_open_manual'
  | 'r1_manual_turrets'
  | 'r1_manual_synergies'
  | 'r1_manual_enemies'
  | 'r1_close_manual'
  | 'r1_open_menu'
  | 'r1_open_settings'
  | 'r1_settings_audio'
  | 'r1_settings_theme'
  | 'r1_settings_controls'
  | 'r1_close_settings'
  | 'r1_select_vulcan'
  | 'r1_place_vulcan'
  | 'r1_confirm_vulcan'
  | 'r1_start_wave'
  | 'r1_open_speed_dial'
  | 'r1_speed_up'
  | 'r1_speed_down'
  | 'r1_combat'
  | 'r2_select_turret'
  | 'r2_open_upgrades'
  | 'r2_upgrade_damage'
  | 'r2_start_wave'
  | 'r2_combat'
  | 'r3_clone_turret'
  | 'r3_start_wave'
  | 'r3_combat'
  | 'r4_select_cryo'
  | 'r4_place_cryo'
  | 'r4_confirm_cryo'
  | 'r4_start_wave'
  | 'r4_combat'
  | 'r5_start_final'
  | 'r5_final_combat';

export const ALL_BOOTCAMP_STEP_IDS: readonly BootcampStepId[] = [
  'r1_open_manual',
  'r1_manual_turrets',
  'r1_manual_synergies',
  'r1_manual_enemies',
  'r1_close_manual',
  'r1_open_menu',
  'r1_open_settings',
  'r1_settings_audio',
  'r1_settings_theme',
  'r1_settings_controls',
  'r1_close_settings',
  'r1_select_vulcan',
  'r1_place_vulcan',
  'r1_confirm_vulcan',
  'r1_start_wave',
  'r1_open_speed_dial',
  'r1_speed_up',
  'r1_speed_down',
  'r1_combat',
  'r2_select_turret',
  'r2_open_upgrades',
  'r2_upgrade_damage',
  'r2_start_wave',
  'r2_combat',
  'r3_clone_turret',
  'r3_start_wave',
  'r3_combat',
  'r4_select_cryo',
  'r4_place_cryo',
  'r4_confirm_cryo',
  'r4_start_wave',
  'r4_combat',
  'r5_start_final',
  'r5_final_combat',
] as const;

export function isBootcampSpeedTourStep(
  stepId: BootcampStepId | null | undefined
): boolean {
  return (
    stepId === 'r1_open_speed_dial' ||
    stepId === 'r1_speed_up' ||
    stepId === 'r1_speed_down'
  );
}

/**
 * While Bootcamp is active outside the 3-step Speed Dial mini-tour, enforce 1x speed
 * so players can never get stuck on 0.5x or paused unintentionally.
 */
export function resolveEnforcedTutorialSpeed(
  isTutorial: boolean,
  stepId: BootcampStepId | null | undefined,
  currentSpeed: number,
  isPlayingScreen: boolean
): 1 | null {
  if (!isTutorial || !isPlayingScreen) return null;
  if (isBootcampSpeedTourStep(stepId)) return null;
  return currentSpeed !== 1 ? 1 : null;
}

export interface BootcampStepCopy {
  title: string;
  body: string;
}

export interface BootcampCanvasSpotlight {
  kind: 'pad' | 'turret' | 'clone_pair' | 'playfield';
  padId?: BootcampPadDef['id'];
  secondPadId?: BootcampPadDef['id'];
  turretMode?: 'first_combat' | 'upgraded_source';
  radiusWorld?: number;
}

/**
 * Short, high-contrast, action-first prompts (one clear action per step).
 * - `'pc'` copy MUST ONLY reference desktop mouse/keyboard controls.
 * - `'mobile'` copy MUST ONLY reference touch controls.
 */
export function getBootcampStepCopy(
  stepId: BootcampStepId,
  deviceMode: BootcampDeviceMode
): BootcampStepCopy {
  if (deviceMode === 'pc') {
    switch (stepId) {
      case 'r1_open_manual':
        return {
          title: 'Click Field Manual',
          body: 'Open Field Manual (or press B).',
        };
      case 'r1_manual_turrets':
        return {
          title: 'Manual: Turrets Tab',
          body: 'Basics shows controls & maps. Click Turrets.',
        };
      case 'r1_manual_synergies':
        return {
          title: 'Manual: Synergies Tab',
          body: 'Turret stats live here. Click Synergies.',
        };
      case 'r1_manual_enemies':
        return {
          title: 'Manual: Enemies Tab',
          body: 'Combo guides live here. Click Enemies.',
        };
      case 'r1_close_manual':
        return {
          title: 'Close Manual',
          body: 'New hostiles log here. Click X (or Esc).',
        };
      case 'r1_open_menu':
        return {
          title: 'Click Menu',
          body: 'Open the top-right Menu (or press Esc).',
        };
      case 'r1_open_settings':
        return {
          title: 'Click Settings',
          body: 'Open Settings for audio, theme & controls.',
        };
      case 'r1_settings_audio':
        return {
          title: 'Settings: Audio',
          body: 'Adjust Music & SFX sliders, then click Next.',
        };
      case 'r1_settings_theme':
        return {
          title: 'Settings: Themes',
          body: 'Themes swap in Cosmetics. Click Next.',
        };
      case 'r1_settings_controls':
        return {
          title: 'Settings: PC Controls',
          body: 'Review PC shortcuts, then click Got It.',
        };
      case 'r1_close_settings':
        return {
          title: 'Close Settings',
          body: 'Click X (or Esc) to deploy.',
        };
      case 'r1_select_vulcan':
        return {
          title: 'Select Vulcan',
          body: 'Click Vulcan (or press 1).',
        };
      case 'r1_place_vulcan':
      case 'r1_confirm_vulcan':
        return {
          title: 'Place Vulcan Here',
          body: 'Click TILE #1 to deploy.',
        };
      case 'r1_start_wave':
        return {
          title: 'Start Round 1',
          body: 'Click Start Wave 1 (or press W).',
        };
      case 'r1_open_speed_dial':
        return {
          title: 'Open Speed Dial',
          body: 'Click 1x Speed in the bottom-left.',
        };
      case 'r1_speed_up':
        return {
          title: 'Speed Up Combat',
          body: 'Click 2x or 3x on the dial (or press ]).',
        };
      case 'r1_speed_down':
        return {
          title: 'Speed Back Down',
          body: 'Click 1x or 0.5x on the dial (or press [).',
        };
      case 'r1_combat':
        return {
          title: 'Clear Round 1',
          body: 'Defeat all enemies to unlock Round 2.',
        };
      case 'r2_select_turret':
      case 'r2_open_upgrades':
        return {
          title: 'Click Vulcan',
          body: 'Open the live side panel.',
        };
      case 'r2_upgrade_damage':
        return {
          title: 'Upgrade Damage',
          body: 'Click Damage to buy Rank 2.',
        };
      case 'r2_start_wave':
        return {
          title: 'Start Round 2',
          body: 'Wave clear! Click Next Wave (or press W).',
        };
      case 'r2_combat':
        return {
          title: 'Clear Round 2',
          body: 'Defeat every runner before Round 3.',
        };
      case 'r3_clone_turret':
        return {
          title: 'Shift+Drag to Copy',
          body: 'Hold Shift + Drag Vulcan onto TILE #2.',
        };
      case 'r3_start_wave':
        return {
          title: 'Start Round 3',
          body: 'Wave clear! Click Next Wave (or press W).',
        };
      case 'r3_combat':
        return {
          title: 'Clear Round 3',
          body: 'Twin upgraded Vulcans hold the crossfire.',
        };
      case 'r4_select_cryo':
        return {
          title: 'Select Cryo',
          body: 'Click loaned Cryo (or press 4).',
        };
      case 'r4_place_cryo':
      case 'r4_confirm_cryo':
        return {
          title: 'Place Cryo Here',
          body: 'Click TILE #3 for Cryo Shatter.',
        };
      case 'r4_start_wave':
        return {
          title: 'Start Round 4',
          body: 'Wave clear! Click Next Wave (or press W).',
        };
      case 'r4_combat':
        return {
          title: 'Cryo Shatter Live',
          body: 'Chilled targets burst under Vulcan fire.',
        };
      case 'r5_start_final':
        return {
          title: 'Start Final Round',
          body: 'Wave clear! Click Next Wave (or press W).',
        };
      case 'r5_final_combat':
        return {
          title: 'Final Swarm',
          body: 'Clear Round 5 to unlock Testing Grounds!',
        };
    }
  }

  // Mobile / Touch copy (strictly zero PC references)
  switch (stepId) {
    case 'r1_open_manual':
      return {
        title: 'Tap Field Manual',
        body: 'Open your tactical guide.',
      };
    case 'r1_manual_turrets':
      return {
        title: 'Tap Turrets Tab',
        body: 'Basics shows controls. Tap Turrets next.',
      };
    case 'r1_manual_synergies':
      return {
        title: 'Tap Synergies Tab',
        body: 'Turret stats live here. Tap Synergies.',
      };
    case 'r1_manual_enemies':
      return {
        title: 'Tap Enemies Tab',
        body: 'Combos live here. Tap Enemies.',
      };
    case 'r1_close_manual':
      return {
        title: 'Close Manual',
        body: 'New hostiles log here. Tap X.',
      };
    case 'r1_open_menu':
      return {
        title: 'Tap Menu',
        body: 'Open the top-right Menu.',
      };
    case 'r1_open_settings':
      return {
        title: 'Tap Settings',
        body: 'Open Settings for audio, theme & controls.',
      };
    case 'r1_settings_audio':
      return {
        title: 'Settings: Audio',
        body: 'Test Music & SFX sliders, then tap Next.',
      };
    case 'r1_settings_theme':
      return {
        title: 'Settings: Themes',
        body: 'Themes swap in Cosmetics. Tap Next.',
      };
    case 'r1_settings_controls':
      return {
        title: 'Settings: Touch Controls',
        body: 'Review touch gestures, then tap Got It.',
      };
    case 'r1_close_settings':
      return {
        title: 'Close Settings',
        body: 'Tap X to start deploying.',
      };
    case 'r1_select_vulcan':
      return {
        title: 'Tap Vulcan',
        body: 'Select Vulcan in the tray.',
      };
    case 'r1_place_vulcan':
      return {
        title: 'Place Vulcan Here',
        body: 'Drop Vulcan onto TILE #1.',
      };
    case 'r1_confirm_vulcan':
      return {
        title: 'Tap Confirm',
        body: 'Lock Vulcan onto TILE #1.',
      };
    case 'r1_start_wave':
      return {
        title: 'Start Round 1',
        body: 'Tap Start Wave 1.',
      };
    case 'r1_open_speed_dial':
      return {
        title: 'Open Speed Dial',
        body: 'Tap 1x Speed in the bottom-left.',
      };
    case 'r1_speed_up':
      return {
        title: 'Speed Up Combat',
        body: 'Tap 2x or 3x on the speed dial.',
      };
    case 'r1_speed_down':
      return {
        title: 'Speed Back Down',
        body: 'Tap 1x or 0.5x on the speed dial.',
      };
    case 'r1_combat':
      return {
        title: 'Clear Round 1',
        body: 'Defeat all enemies to unlock Round 2.',
      };
    case 'r2_select_turret':
      return {
        title: 'Tap Vulcan',
        body: 'Select your Vulcan on TILE #1.',
      };
    case 'r2_open_upgrades':
      return {
        title: 'Tap Upgrades',
        body: 'Open the upgrade sheet.',
      };
    case 'r2_upgrade_damage':
      return {
        title: 'Upgrade Damage',
        body: 'Tap Damage, then tap Confirm.',
      };
    case 'r2_start_wave':
      return {
        title: 'Start Round 2',
        body: 'Wave clear! Tap Next Wave.',
      };
    case 'r2_combat':
      return {
        title: 'Clear Round 2',
        body: 'Defeat every runner before Round 3.',
      };
    case 'r3_clone_turret':
      return {
        title: 'Short-Hold to Copy',
        body: 'Short-hold Vulcan, then drag to TILE #2.',
      };
    case 'r3_start_wave':
      return {
        title: 'Start Round 3',
        body: 'Wave clear! Tap Next Wave.',
      };
    case 'r3_combat':
      return {
        title: 'Clear Round 3',
        body: 'Twin upgraded Vulcans hold the crossfire.',
      };
    case 'r4_select_cryo':
      return {
        title: 'Tap Cryo',
        body: 'Select loaned Cryo in the tray.',
      };
    case 'r4_place_cryo':
      return {
        title: 'Place Cryo Here',
        body: 'Drop Cryo onto TILE #3.',
      };
    case 'r4_confirm_cryo':
      return {
        title: 'Tap Confirm',
        body: 'Arm Cryo Shatter on TILE #3.',
      };
    case 'r4_start_wave':
      return {
        title: 'Start Round 4',
        body: 'Wave clear! Tap Next Wave.',
      };
    case 'r4_combat':
      return {
        title: 'Cryo Shatter Live',
        body: 'Chilled targets burst into icy shards.',
      };
    case 'r5_start_final':
      return {
        title: 'Start Final Round',
        body: 'Wave clear! Tap Next Wave.',
      };
    case 'r5_final_combat':
      return {
        title: 'Final Swarm',
        body: 'Clear Round 5 to unlock Testing Grounds!',
      };
  }
}

export interface BootcampStepInput {
  wave: number;
  isPrepPhase: boolean;
  waitingBetweenWaves: boolean;
  /** Live enemy count on field; Next Wave is never prompted until 0. */
  activeEnemies?: number;
  /** Active spawn streams remaining; Next Wave is never prompted until 0. */
  wavesInProgress?: number;
  /** 0 = Manual tour pending, 1 = Settings tour pending, >=2 = tour done */
  tourStage: number;
  /** 0 = Turrets tab, 1 = Synergies tab, 2 = Enemies tab, >=3 = Close X */
  manualTourStage?: number;
  /** 0 = Audio sliders, 1 = Theme & Cosmetics, 2 = Controls, >=3 = Close X */
  settingsTourStage?: number;
  /** 0 = Speed Up (to 2x+), 1 = Speed Down (back to 1x/0.5x), >=2 = Done */
  speedTourStage?: number;
  /** Whether the radial Speed Dial popover is currently open */
  speedDialOpen?: boolean;
  activeModal?: BootcampActiveModal;
  deviceMode: BootcampDeviceMode;
  summary: TutorialRuntimeSummary | null | undefined;
  hasPendingPlacement: boolean;
  pendingTowerId?: string | null;
  pendingPhase?: 'dragging' | 'locked' | 'aiming' | null;
  hasInspectedTower: boolean;
  upgradeSheetOpen: boolean;
}

export interface BootcampResolvedStep {
  id: BootcampStepId;
  round: 1 | 2 | 3 | 4 | 5;
  title: string;
  body: string;
  /** Single DOM control cut out of the dimmed scrim (null when targeting a canvas tile/turret). */
  spotlightTestId: string | null;
  /** Single canvas region cut out of the dimmed scrim when `spotlightTestId` is null. */
  canvasSpotlight: BootcampCanvasSpotlight | null;
  highlightPadId: BootcampPadDef['id'] | null;
  highlightTurretMode: 'none' | 'first_combat' | 'upgraded_source';
  showCloneArrow: boolean;
}

export function resolveBootcampTutorialStep(
  input: BootcampStepInput
): BootcampResolvedStep {
  const s: TutorialRuntimeSummary = input.summary ?? {
    placedCombatCount: 0,
    hasVulcan: false,
    hasUpgradedTurret: false,
    upgradedTurretCount: 0,
    clonesPlacedCount: 0,
    hasCryo: false,
  };
  const isPc = input.deviceMode === 'pc';
  const modal: BootcampActiveModal = input.activeModal ?? 'none';
  const manualStage = input.manualTourStage ?? 0;
  const settingsStage = input.settingsTourStage ?? 0;
  const speedStage = input.speedTourStage ?? 2;
  const dialOpen = Boolean(input.speedDialOpen);
  const isWaveCleared =
    input.waitingBetweenWaves &&
    (input.activeEnemies ?? 0) === 0 &&
    (input.wavesInProgress ?? 0) === 0;

  const make = (
    id: BootcampStepId,
    round: 1 | 2 | 3 | 4 | 5,
    opts: {
      spotlightTestId?: string | null;
      canvasSpotlight?: BootcampCanvasSpotlight | null;
      highlightPadId?: BootcampPadDef['id'] | null;
      highlightTurretMode?: 'none' | 'first_combat' | 'upgraded_source';
      showCloneArrow?: boolean;
    } = {}
  ): BootcampResolvedStep => {
    const copy = getBootcampStepCopy(id, input.deviceMode);
    return {
      id,
      round,
      title: copy.title,
      body: copy.body,
      spotlightTestId: opts.spotlightTestId ?? null,
      canvasSpotlight: opts.canvasSpotlight ?? null,
      highlightPadId: opts.highlightPadId ?? null,
      highlightTurretMode: opts.highlightTurretMode ?? 'none',
      showCloneArrow: Boolean(opts.showCloneArrow),
    };
  };

  // Guided Field Manual Mini-Tour: Basics -> Turrets -> Synergies -> Enemies -> Close X
  if (modal === 'manual') {
    if (manualStage === 0) {
      return make('r1_manual_turrets', 1, {
        spotlightTestId: 'manual-subtab-turrets',
      });
    }
    if (manualStage === 1) {
      return make('r1_manual_synergies', 1, {
        spotlightTestId: 'manual-subtab-synergies',
      });
    }
    if (manualStage === 2) {
      return make('r1_manual_enemies', 1, {
        spotlightTestId: 'manual-subtab-roster',
      });
    }
    return make('r1_close_manual', 1, {
      spotlightTestId: 'close-field-manual-btn',
    });
  }

  // Guided Menu -> Settings Mini-Tour: Audio -> Theme -> Controls -> Close X
  if (modal === 'menu') {
    return make('r1_open_settings', 1, {
      spotlightTestId: 'pause-settings-btn',
    });
  }
  if (modal === 'settings') {
    if (settingsStage === 0) {
      return make('r1_settings_audio', 1, {
        spotlightTestId: 'settings-section-audio',
      });
    }
    if (settingsStage === 1) {
      return make('r1_settings_theme', 1, {
        spotlightTestId: 'settings-section-themes',
      });
    }
    if (settingsStage === 2) {
      return make('r1_settings_controls', 1, {
        spotlightTestId: 'settings-section-controls',
      });
    }
    return make('r1_close_settings', 1, {
      spotlightTestId: 'close-settings-btn',
    });
  }

  // Round 1 — Action-Driven Manual + Settings Tour -> Place Starter Vulcan -> Start Wave 1
  if (input.isPrepPhase || input.wave === 0) {
    if (s.placedCombatCount === 0 && input.tourStage === 0) {
      return make('r1_open_manual', 1, {
        spotlightTestId: 'open-field-manual-btn',
      });
    }
    if (s.placedCombatCount === 0 && input.tourStage === 1) {
      return make('r1_open_menu', 1, {
        spotlightTestId: 'open-sector-menu-btn',
      });
    }
    if (s.placedCombatCount === 0) {
      const hasVulcanPending =
        input.hasPendingPlacement &&
        (input.pendingTowerId === undefined ||
          input.pendingTowerId === null ||
          input.pendingTowerId === 'vulcan');
      if (!hasVulcanPending) {
        return make('r1_select_vulcan', 1, {
          spotlightTestId: 'tray-tower-vulcan',
          highlightPadId: 'pad_1',
        });
      }
      if (isPc || input.pendingPhase === 'dragging') {
        return make('r1_place_vulcan', 1, {
          canvasSpotlight: { kind: 'pad', padId: 'pad_1', radiusWorld: 44 },
          highlightPadId: 'pad_1',
        });
      }
      return make('r1_confirm_vulcan', 1, {
        spotlightTestId: 'confirm-placement-btn',
        highlightPadId: 'pad_1',
      });
    }
    return make('r1_start_wave', 1, {
      spotlightTestId: 'call-wave-btn',
    });
  }

  // Explicit Speed Controls Walkthrough (Speed Dial: Open -> Speed Up -> Speed Down)
  if (input.wave >= 1 && speedStage < 2) {
    if (speedStage === 0) {
      if (!dialOpen) {
        return make('r1_open_speed_dial', 1, {
          spotlightTestId: 'speed-control-trigger',
        });
      }
      return make('r1_speed_up', 1, {
        spotlightTestId: 'speed-dial-popover',
      });
    }
    return make('r1_speed_down', 1, {
      spotlightTestId: dialOpen ? 'speed-dial-popover' : 'speed-control-trigger',
    });
  }

  // Wave 1 active combat — wait until every enemy is defeated
  if (input.wave === 1 && !isWaveCleared) {
    return make('r1_combat', 1, {
      canvasSpotlight: { kind: 'playfield' },
    });
  }

  // Round 2 — Select Vulcan -> Upgrade Damage -> Launch Wave 2 (only after Wave 1 is 100% cleared)
  if (input.wave === 1 && isWaveCleared) {
    if (!s.hasUpgradedTurret) {
      if (!input.hasInspectedTower) {
        return make('r2_select_turret', 2, {
          canvasSpotlight: {
            kind: 'turret',
            turretMode: 'first_combat',
            radiusWorld: 42,
          },
          highlightTurretMode: 'first_combat',
        });
      }
      if (!isPc && !input.upgradeSheetOpen) {
        return make('r2_open_upgrades', 2, {
          spotlightTestId: 'radial-upgrades-btn',
        });
      }
      return make('r2_upgrade_damage', 2, {
        spotlightTestId: 'upgrade-track-damage-btn',
      });
    }
    return make('r2_start_wave', 2, {
      spotlightTestId: 'call-wave-btn',
    });
  }

  // Wave 2 active combat — wait until every enemy is defeated
  if (input.wave === 2 && !isWaveCleared) {
    return make('r2_combat', 2, {
      canvasSpotlight: { kind: 'playfield' },
    });
  }

  // Round 3 — Turret Copy / Clone onto TILE #2 -> Launch Wave 3 (only after Wave 2 is 100% cleared)
  if (input.wave === 2 && isWaveCleared) {
    if (s.clonesPlacedCount < 1 && s.placedCombatCount < 2) {
      return make('r3_clone_turret', 3, {
        canvasSpotlight: {
          kind: 'clone_pair',
          padId: 'pad_1',
          secondPadId: 'pad_2',
          turretMode: 'upgraded_source',
          radiusWorld: 48,
        },
        highlightPadId: 'pad_2',
        highlightTurretMode: 'upgraded_source',
        showCloneArrow: true,
      });
    }
    return make('r3_start_wave', 3, {
      spotlightTestId: 'call-wave-btn',
    });
  }

  // Wave 3 active combat — wait until every enemy is defeated
  if (input.wave === 3 && !isWaveCleared) {
    return make('r3_combat', 3, {
      canvasSpotlight: { kind: 'playfield' },
    });
  }

  // Round 4 — Synergy Showcase (Loaned Cryo on TILE #3 -> Cryo Shatter) -> Launch Wave 4
  if (input.wave === 3 && isWaveCleared) {
    if (!s.hasCryo) {
      const hasCryoPending =
        input.hasPendingPlacement &&
        (input.pendingTowerId === undefined ||
          input.pendingTowerId === null ||
          input.pendingTowerId === 'cryo');
      if (!hasCryoPending) {
        return make('r4_select_cryo', 4, {
          spotlightTestId: 'tray-tower-cryo',
          highlightPadId: 'pad_3',
        });
      }
      if (isPc || input.pendingPhase === 'dragging') {
        return make('r4_place_cryo', 4, {
          canvasSpotlight: { kind: 'pad', padId: 'pad_3', radiusWorld: 44 },
          highlightPadId: 'pad_3',
        });
      }
      return make('r4_confirm_cryo', 4, {
        spotlightTestId: 'confirm-placement-btn',
        highlightPadId: 'pad_3',
      });
    }
    return make('r4_start_wave', 4, {
      spotlightTestId: 'call-wave-btn',
    });
  }

  // Wave 4 active combat — wait until every enemy is defeated
  if (input.wave === 4 && !isWaveCleared) {
    return make('r4_combat', 4, {
      canvasSpotlight: { kind: 'playfield' },
    });
  }

  // Round 5 — Final Swarm Clear -> Unlock Testing Grounds (only after Wave 4 is 100% cleared)
  if (input.wave === 4 && isWaveCleared) {
    return make('r5_start_final', 5, {
      spotlightTestId: 'call-wave-btn',
    });
  }

  return make('r5_final_combat', 5, {
    canvasSpotlight: { kind: 'playfield' },
  });
}
