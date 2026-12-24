import { LevelDef, TutorialRuntimeSummary } from './types';

export const BOOTCAMP_LEVEL_ID = 'bootcamp_tutorial';
export const BOOTCAMP_LOANED_TOWERS = ['vulcan', 'cryo'] as const;

export type BootcampDeviceMode = 'pc' | 'mobile';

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
      label: 'Round 5 · Final Swarm',
      earlyBonus: 35,
      waveClearBonus: 100,
      groups: [
        { enemyType: 'shambler', count: 40, spawnInterval: 0.15, delay: 0 },
        { enemyType: 'sprinter', count: 18, spawnInterval: 0.19, delay: 0.8 },
        { enemyType: 'riot_shielder', count: 5, spawnInterval: 0.45, delay: 1.5 },
      ],
    },
  ],
};

export type BootcampStepId =
  | 'r1_tour_manual'
  | 'r1_tour_settings'
  | 'r1_place_vulcan'
  | 'r1_start_wave'
  | 'r1_combat'
  | 'r2_upgrade_turret'
  | 'r2_start_wave'
  | 'r2_combat'
  | 'r3_clone_turret'
  | 'r3_start_wave'
  | 'r3_combat'
  | 'r4_place_synergy'
  | 'r4_start_wave'
  | 'r4_combat'
  | 'r5_start_final'
  | 'r5_final_combat';

export const ALL_BOOTCAMP_STEP_IDS: readonly BootcampStepId[] = [
  'r1_tour_manual',
  'r1_tour_settings',
  'r1_place_vulcan',
  'r1_start_wave',
  'r1_combat',
  'r2_upgrade_turret',
  'r2_start_wave',
  'r2_combat',
  'r3_clone_turret',
  'r3_start_wave',
  'r3_combat',
  'r4_place_synergy',
  'r4_start_wave',
  'r4_combat',
  'r5_start_final',
  'r5_final_combat',
] as const;

export interface BootcampStepCopy {
  title: string;
  body: string;
}

/**
 * Strict device-specific callout copy.
 * - `'pc'` copy MUST ONLY reference desktop mouse/keyboard controls.
 * - `'mobile'` copy MUST ONLY reference touch controls.
 */
export function getBootcampStepCopy(
  stepId: BootcampStepId,
  deviceMode: BootcampDeviceMode
): BootcampStepCopy {
  if (deviceMode === 'pc') {
    switch (stepId) {
      case 'r1_tour_manual':
        return {
          title: 'Field Manual',
          body: 'This button (or hotkey B) opens your Field Manual with enemy intel, turret dossiers, and unlocked combos anytime.',
        };
      case 'r1_tour_settings':
        return {
          title: 'Settings & Menu',
          body: 'Open the menu (or press Esc) to adjust Music/SFX volume, pause, or replay Bootcamp whenever you want.',
        };
      case 'r1_place_vulcan':
        return {
          title: 'Deploy Vulcan',
          body: 'Select Vulcan (slot 1 or hotkey 1) and single-click TILE #1. Press Right-Click or Esc to cancel, and Ctrl+Z to Undo.',
        };
      case 'r1_start_wave':
        return {
          title: 'Launch Round 1',
          body: 'Click Start Wave 1 (or press W) to deploy the scout pack. Training Base HP cannot drop below 1 during Bootcamp.',
        };
      case 'r1_combat':
        return {
          title: 'Hold the Bend',
          body: 'Watch your Vulcan sweep the corner. Made a mistake? Ctrl+Z undoes your last 2 actions with a 100% refund.',
        };
      case 'r2_upgrade_turret':
        return {
          title: 'Upgrade Live',
          body: 'Click your Vulcan to open the docked side panel without pausing. Hover any track to preview stats, then single-click to buy.',
        };
      case 'r2_start_wave':
        return {
          title: 'Launch Round 2',
          body: 'Nice upgrade! Click Next Wave (or press W) to test your boosted firepower against faster runners.',
        };
      case 'r2_combat':
        return {
          title: 'Upgrade Anytime',
          body: 'The docked side panel stays live while enemies advance so you never lose combat momentum.',
        };
      case 'r3_clone_turret':
        return {
          title: 'Copy & Clone Turret',
          body: 'With no build slot selected, hold Shift + Click & Drag your upgraded Vulcan to TILE #2. Watch the full upgraded cost above the ghost.',
        };
      case 'r3_start_wave':
        return {
          title: 'Launch Round 3',
          body: 'Twin upgraded Vulcans are online! Click Next Wave (or press W) to shred the reinforced swarm.',
        };
      case 'r3_combat':
        return {
          title: 'Crossfire Active',
          body: 'Cloning duplicates all upgrade levels and target priority in one quick drag.',
        };
      case 'r4_place_synergy':
        return {
          title: 'Trigger Cryo Shatter',
          body: 'Cryo is loaned for this round! Select Cryo (hotkey 5) and single-click TILE #3 so chilled enemies shatter under Vulcan fire.',
        };
      case 'r4_start_wave':
        return {
          title: 'Launch Round 4',
          body: 'Cryo Shatter is ready. Click Next Wave (or press W) and watch chilled enemies burst into icy shrapnel.',
        };
      case 'r4_combat':
        return {
          title: 'Cryo Shatter Live',
          body: 'Killing a chilled target with Vulcan bursts shards across nearby enemies for huge swarm damage.',
        };
      case 'r5_start_final':
        return {
          title: 'Final Training Swarm',
          body: 'Everything is in place. Click Next Wave (or press W) to clear Round 5 and unlock Testing Grounds!',
        };
      case 'r5_final_combat':
        return {
          title: 'Clear the Swarm',
          body: 'Finish off the final wave to complete Bootcamp and unlock all 10 sectors inside Testing Grounds.',
        };
    }
  }

  // Mobile / Touch copy (zero PC-only references)
  switch (stepId) {
    case 'r1_tour_manual':
      return {
        title: 'Field Manual',
        body: 'Tap the book icon anytime to open your Field Manual for enemy intel, turret guides, and unlocked combos.',
      };
    case 'r1_tour_settings':
      return {
        title: 'Settings & Menu',
        body: 'Tap the menu icon to adjust Music/SFX volume, pause the match, or replay Bootcamp whenever you like.',
      };
    case 'r1_place_vulcan':
      return {
        title: 'Deploy Vulcan',
        body: 'Tap or drag Vulcan from the bottom tray onto TILE #1, adjust the ghost if needed, then tap Confirm.',
      };
    case 'r1_start_wave':
      return {
        title: 'Launch Round 1',
        body: 'Tap Start Wave 1 to send the scout pack. Your Base Core cannot drop below 1 HP during Bootcamp.',
      };
    case 'r1_combat':
      return {
        title: 'Hold the Bend',
        body: 'Great placement! Your Vulcan guards the bend automatically while you earn cash from every defeat.',
      };
    case 'r2_upgrade_turret':
      return {
        title: 'Upgrade Turret',
        body: 'Tap your Vulcan, open Upgrades, tap any track once to preview stats, then tap Confirm to buy it.',
      };
    case 'r2_start_wave':
      return {
        title: 'Launch Round 2',
        body: 'Upgrade installed! Tap Next Wave to test your stronger Vulcan against faster enemies.',
      };
    case 'r2_combat':
      return {
        title: 'Two-Stage Protection',
        body: 'On mobile, tapping once previews an upgrade so you never spend cash by accident.',
      };
    case 'r3_clone_turret':
      return {
        title: 'Copy & Clone Turret',
        body: 'Short-hold your upgraded Vulcan until the clone ghost lifts, drag it to TILE #2, and check the full upgraded cost above its head.',
      };
    case 'r3_start_wave':
      return {
        title: 'Launch Round 3',
        body: 'Both upgraded Vulcans are locked in! Tap Next Wave to watch their twin crossfire in action.',
      };
    case 'r3_combat':
      return {
        title: 'Crossfire Active',
        body: 'Short-hold cloning copies every upgrade rank and target priority in one smooth move.',
      };
    case 'r4_place_synergy':
      return {
        title: 'Trigger Cryo Shatter',
        body: 'Cryo is loaned for this round! Tap or drag Cryo onto TILE #3, then tap Confirm to pair it with your Vulcans.',
      };
    case 'r4_start_wave':
      return {
        title: 'Launch Round 4',
        body: 'Cryo Shatter is primed. Tap Next Wave to watch chilled enemies burst into icy shrapnel.',
      };
    case 'r4_combat':
      return {
        title: 'Cryo Shatter Live',
        body: 'When Vulcan finishes a chilled target, icy shards explode across nearby enemies.',
      };
    case 'r5_start_final':
      return {
        title: 'Final Training Swarm',
        body: 'Your defense is ready. Tap Next Wave to clear Round 5 and unlock Testing Grounds!',
      };
    case 'r5_final_combat':
      return {
        title: 'Clear the Swarm',
        body: 'Hold the line until every enemy drops to finish Bootcamp and unlock all 10 sectors.',
      };
  }
}

export interface BootcampStepInput {
  wave: number;
  isPrepPhase: boolean;
  waitingBetweenWaves: boolean;
  tourStage: number;
  deviceMode: BootcampDeviceMode;
  summary: TutorialRuntimeSummary | null | undefined;
  hasPendingPlacement: boolean;
  hasInspectedTower: boolean;
  upgradeSheetOpen: boolean;
}

export interface BootcampResolvedStep {
  id: BootcampStepId;
  round: 1 | 2 | 3 | 4 | 5;
  title: string;
  body: string;
  spotlightTestId: string | null;
  highlightPadId: BootcampPadDef['id'] | null;
  highlightTurretMode: 'none' | 'first_combat' | 'upgraded_source';
  showCloneArrow: boolean;
  showTourNextBtn: boolean;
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

  const make = (
    id: BootcampStepId,
    round: 1 | 2 | 3 | 4 | 5,
    opts: {
      spotlightTestId?: string | null;
      highlightPadId?: BootcampPadDef['id'] | null;
      highlightTurretMode?: 'none' | 'first_combat' | 'upgraded_source';
      showCloneArrow?: boolean;
      showTourNextBtn?: boolean;
    } = {}
  ): BootcampResolvedStep => {
    const copy = getBootcampStepCopy(id, input.deviceMode);
    return {
      id,
      round,
      title: copy.title,
      body: copy.body,
      spotlightTestId: opts.spotlightTestId ?? null,
      highlightPadId: opts.highlightPadId ?? null,
      highlightTurretMode: opts.highlightTurretMode ?? 'none',
      showCloneArrow: Boolean(opts.showCloneArrow),
      showTourNextBtn: Boolean(opts.showTourNextBtn),
    };
  };

  // Round 1 — Prep Tour + Place Starter Vulcan + Start Wave 1
  if (input.isPrepPhase || input.wave === 0) {
    if (s.placedCombatCount === 0 && input.tourStage === 0) {
      return make('r1_tour_manual', 1, {
        spotlightTestId: 'open-field-manual-btn',
        showTourNextBtn: true,
      });
    }
    if (s.placedCombatCount === 0 && input.tourStage === 1) {
      return make('r1_tour_settings', 1, {
        spotlightTestId: 'open-sector-menu-btn',
        showTourNextBtn: true,
      });
    }
    if (s.placedCombatCount === 0) {
      return make('r1_place_vulcan', 1, {
        spotlightTestId: input.hasPendingPlacement
          ? isPc
            ? null
            : 'confirm-placement-btn'
          : 'tray-tower-vulcan',
        highlightPadId: 'pad_1',
      });
    }
    return make('r1_start_wave', 1, {
      spotlightTestId: 'call-wave-btn',
    });
  }

  // Wave 1 active combat
  if (input.wave === 1 && !input.waitingBetweenWaves) {
    return make('r1_combat', 1);
  }

  // Round 2 — Upgrade Turret + Launch Wave 2
  if (input.wave === 1 && input.waitingBetweenWaves) {
    if (!s.hasUpgradedTurret) {
      return make('r2_upgrade_turret', 2, {
        spotlightTestId:
          !isPc && input.hasInspectedTower && !input.upgradeSheetOpen
            ? 'radial-upgrades-btn'
            : input.hasInspectedTower && (isPc || input.upgradeSheetOpen)
              ? 'upgrade-track-damage-btn'
              : null,
        highlightTurretMode: input.hasInspectedTower ? 'none' : 'first_combat',
      });
    }
    return make('r2_start_wave', 2, {
      spotlightTestId: 'call-wave-btn',
    });
  }

  if (input.wave === 2 && !input.waitingBetweenWaves) {
    return make('r2_combat', 2);
  }

  // Round 3 — Turret Copy / Clone + Launch Wave 3
  if (input.wave === 2 && input.waitingBetweenWaves) {
    if (s.clonesPlacedCount < 1 && s.placedCombatCount < 2) {
      return make('r3_clone_turret', 3, {
        spotlightTestId:
          !isPc && input.hasPendingPlacement ? 'confirm-placement-btn' : null,
        highlightPadId: 'pad_2',
        highlightTurretMode: 'upgraded_source',
        showCloneArrow: true,
      });
    }
    return make('r3_start_wave', 3, {
      spotlightTestId: 'call-wave-btn',
    });
  }

  if (input.wave === 3 && !input.waitingBetweenWaves) {
    return make('r3_combat', 3);
  }

  // Round 4 — Synergy Showcase (Cryo Shatter) + Launch Wave 4
  if (input.wave === 3 && input.waitingBetweenWaves) {
    if (!s.hasCryo) {
      return make('r4_place_synergy', 4, {
        spotlightTestId: input.hasPendingPlacement
          ? isPc
            ? null
            : 'confirm-placement-btn'
          : 'tray-tower-cryo',
        highlightPadId: 'pad_3',
      });
    }
    return make('r4_start_wave', 4, {
      spotlightTestId: 'call-wave-btn',
    });
  }

  if (input.wave === 4 && !input.waitingBetweenWaves) {
    return make('r4_combat', 4);
  }

  // Round 5 — Final Swarm Clear -> Unlock Testing Grounds
  if (input.wave === 4 && input.waitingBetweenWaves) {
    return make('r5_start_final', 5, {
      spotlightTestId: 'call-wave-btn',
    });
  }

  return make('r5_final_combat', 5);
}
