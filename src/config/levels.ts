import { BOSS_ARCHETYPES } from './enemies';
import { EnemyArchetype, GameMode, LevelDef, WaveDef, WaveGroup } from './types';

export interface ModeBalanceMultipliers {
  enemyHpMult: number;
  enemySpeedMult: number;
  enemyArmorBonus: number;
  enemyCountMult: number;
  spawnRateMult: number;
  killRewardMult: number;
  waveClearBonusMult: number;
}

/**
 * Centralized difficulty multipliers for Normal, Hardcore, and Endless modes.
 * Kept here alongside per-level knobs so no balance numbers are buried in engine code.
 */
export const MODE_BALANCE_MULTIPLIERS: Record<GameMode, ModeBalanceMultipliers> = {
  normal: {
    enemyHpMult: 1.0,
    enemySpeedMult: 1.0,
    enemyArmorBonus: 0,
    enemyCountMult: 1.0,
    spawnRateMult: 1.0,
    killRewardMult: 1.0,
    waveClearBonusMult: 1.0,
  },
  hardcore: {
    enemyHpMult: 1.65,
    enemySpeedMult: 1.24,
    enemyArmorBonus: 0.08,
    enemyCountMult: 1.65,
    spawnRateMult: 1.55,
    killRewardMult: 0.9,
    waveClearBonusMult: 0.85,
  },
  endless: {
    enemyHpMult: 1.15,
    enemySpeedMult: 1.08,
    enemyArmorBonus: 0.03,
    enemyCountMult: 1.18,
    spawnRateMult: 1.15,
    killRewardMult: 0.95,
    waveClearBonusMult: 1.0,
  },
};

export interface ComputedWaveBalance {
  hpMult: number;
  speedMult: number;
  armorBonus: number;
  killRewardMult: number;
  waveClearBonus: number;
  countMult: number;
  spawnRateMult: number;
}

/**
 * Generates an escalating procedural wave for Endless Mode once a run advances
 * beyond the level's authored wave list.
 * Mixes all 6 military zombie archetypes in escalating densities and spawns
 * scaled Boss waves every 5 waves (rotating across all 3 unique Level Bosses).
 */
export function generateEndlessWave(level: LevelDef, waveIndex: number): WaveDef {
  const waveNumber = waveIndex + 1;
  const overflow = Math.max(1, waveIndex - level.waves.length + 1);
  const shamblerCount = Math.min(920, Math.round(210 + overflow * 52));
  const sprinterCount = Math.min(320, Math.round(68 + overflow * 20));
  const hazmatCount = Math.min(180, Math.round(28 + overflow * 10));
  const bruteCount = Math.min(95, Math.round(16 + overflow * 6));
  const shielderCount = Math.min(110, Math.round(18 + overflow * 7));
  const medicCount = Math.min(48, Math.round(8 + overflow * 3));

  const isBossWave = waveNumber % 5 === 0;
  const bossCycleIdx = Math.floor(waveNumber / 5) % BOSS_ARCHETYPES.length;
  const bossType: EnemyArchetype = BOSS_ARCHETYPES[bossCycleIdx] ?? 'boss_juggernaut';
  const bossCount = isBossWave ? Math.min(6, 1 + Math.floor(overflow / 5)) : 0;

  const densityScale = 1 + overflow * 0.08;
  const groups: WaveGroup[] = [
    {
      enemyType: 'shambler',
      count: shamblerCount,
      spawnInterval: Math.max(0.012, 0.038 / densityScale),
      delay: 0,
    },
    {
      enemyType: 'sprinter',
      count: sprinterCount,
      spawnInterval: Math.max(0.025, 0.075 / densityScale),
      delay: 0.7,
    },
    {
      enemyType: 'hazmat',
      count: hazmatCount,
      spawnInterval: Math.max(0.08, 0.22 / densityScale),
      delay: 1.2,
    },
    {
      enemyType: overflow % 2 === 1 ? 'armored_brute' : 'riot_shielder',
      count: overflow % 2 === 1 ? bruteCount : shielderCount,
      spawnInterval: Math.max(0.12, 0.34 / densityScale),
      delay: 1.6,
    },
    {
      enemyType: overflow % 2 === 1 ? 'riot_shielder' : 'armored_brute',
      count: Math.round((overflow % 2 === 1 ? shielderCount : bruteCount) * 0.8),
      spawnInterval: Math.max(0.14, 0.38 / densityScale),
      delay: 2.2,
    },
    {
      enemyType: 'field_medic',
      count: medicCount,
      spawnInterval: Math.max(0.28, 0.75 / densityScale),
      delay: 2.5,
    },
  ];

  if (bossCount > 0) {
    groups.push({
      enemyType: bossType,
      count: bossCount,
      spawnInterval: Math.max(2.6, 4.4 - overflow * 0.12),
      delay: 3.0,
    });
  }

  return {
    waveNumber,
    label: bossCount > 0 ? `Endless Surge ${waveNumber} (Boss)` : `Endless Surge ${waveNumber}`,
    earlyBonus: Math.min(220, 60 + overflow * 12),
    waveClearBonus: Math.min(180, level.waveClearBonus + overflow * 8),
    groups,
  };
}

/**
 * Returns the authored WaveDef or generates an escalating Endless wave.
 */
export function getWaveDefForRun(
  level: LevelDef,
  waveIndex: number,
  mode: GameMode
): WaveDef | null {
  if (waveIndex < 0) return null;
  if (waveIndex < level.waves.length) {
    return level.waves[waveIndex];
  }
  if (mode === 'endless') {
    return generateEndlessWave(level, waveIndex);
  }
  return null;
}

/**
 * Computes effective wave HP, speed, bounty, spawn density, and wave-clear bonus
 * purely from `LevelDef` + `WaveDef` + `MODE_BALANCE_MULTIPLIERS`.
 */
export function computeWaveBalance(
  level: LevelDef,
  waveIndex: number,
  mode: GameMode
): ComputedWaveBalance {
  const modeMult = MODE_BALANCE_MULTIPLIERS[mode];
  const waveDef = getWaveDefForRun(level, waveIndex, mode);
  const waveHpStep = 1 + waveIndex * level.waveHpScalePerWave;
  const waveSpeedStep = 1 + waveIndex * level.waveSpeedScalePerWave;

  // Endless mode applies compounding escalation beyond authored waves
  const endlessOverflow =
    mode === 'endless' ? Math.max(0, waveIndex - level.waves.length + 1) : 0;
  const endlessHpBoost = endlessOverflow > 0 ? Math.pow(1.13, endlessOverflow) : 1.0;
  const endlessSpeedBoost =
    endlessOverflow > 0 ? Math.min(1.65, 1 + endlessOverflow * 0.035) : 1.0;
  const endlessCountBoost =
    endlessOverflow > 0 ? Math.min(2.1, 1 + endlessOverflow * 0.05) : 1.0;
  const endlessRateBoost =
    endlessOverflow > 0 ? Math.min(2.2, 1 + endlessOverflow * 0.06) : 1.0;

  const hpMult =
    level.enemyHpMultiplier *
    waveHpStep *
    endlessHpBoost *
    (waveDef?.hpMultiplier ?? 1.0) *
    modeMult.enemyHpMult;
  const speedMult =
    level.enemySpeedMultiplier *
    waveSpeedStep *
    endlessSpeedBoost *
    (waveDef?.speedMultiplier ?? 1.0) *
    modeMult.enemySpeedMult;
  const killRewardMult =
    level.killRewardMultiplier *
    (waveDef?.killRewardMultiplier ?? 1.0) *
    modeMult.killRewardMult;
  const baseClearBonus = waveDef?.waveClearBonus ?? level.waveClearBonus;
  const waveClearBonus = Math.max(
    0,
    Math.round(baseClearBonus * modeMult.waveClearBonusMult)
  );

  const armorBonus =
    modeMult.enemyArmorBonus +
    (endlessOverflow > 0 ? Math.min(0.16, endlessOverflow * 0.008) : 0);

  return {
    hpMult,
    speedMult,
    armorBonus,
    killRewardMult,
    waveClearBonus,
    countMult: modeMult.enemyCountMult * endlessCountBoost,
    spawnRateMult: modeMult.spawnRateMult * endlessRateBoost,
  };
}

/**
 * 3 Playable Levels with Bloons-style free placement terrain, Water Zones,
 * Low & Tall Obstacles (LOS), fixed Hard Maze Barricade Slots (#), and
 * centralized per-level economy & difficulty tuning knobs.
 * Coordinate space: 1000 x 620.
 */
export const LEVEL_DEFS: LevelDef[] = [
  // =========================================================================
  // LEVEL 1: TWIN CAUSEWAY (Forgiving Onboarding Map — 2 Spawns, 3 Corridors)
  // =========================================================================
  {
    id: 'lvl_1',
    index: 0,
    name: 'Twin Causeway',
    subtitle: '2-lane industrial bridgehead with cooling basins and concrete bulkheads.',
    laneCount: 2,
    difficultyLabel: 'Onboarding',
    startingCash: 320,
    enemyHpMultiplier: 0.85,
    enemySpeedMultiplier: 0.92,
    killRewardMultiplier: 1.25,
    waveClearBonus: 35,
    waveHpScalePerWave: 0.16,
    waveSpeedScalePerWave: 0.018,
    baseHp: 20,
    nodes: [
      { id: 'S0', x: 52, y: 180, kind: 'spawn' },
      { id: 'S1', x: 52, y: 440, kind: 'spawn' },
      { id: 'W1', x: 215, y: 180, kind: 'junction' },
      { id: 'W2', x: 215, y: 440, kind: 'junction' },
      { id: 'U1', x: 500, y: 112, kind: 'junction' },
      { id: 'C1', x: 395, y: 310, kind: 'junction' },
      { id: 'C2', x: 615, y: 310, kind: 'junction' },
      { id: 'L1', x: 500, y: 508, kind: 'junction' },
      { id: 'E1', x: 785, y: 195, kind: 'junction' },
      { id: 'E2', x: 785, y: 425, kind: 'junction' },
      { id: 'BASE', x: 938, y: 310, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_w1', from: 'S0', to: 'W1' },
      { id: 'e_s1_w2', from: 'S1', to: 'W2' },
      { id: 'e_w1_w2', from: 'W1', to: 'W2' },
      // Upper corridor (Barricade B1 seals e_w1_u1 & e_u1_e1)
      { id: 'e_w1_u1', from: 'W1', to: 'U1' },
      { id: 'e_u1_e1', from: 'U1', to: 'E1' },
      // Center corridor (Barricade B2 seals e_c1_c2)
      { id: 'e_w1_c1', from: 'W1', to: 'C1' },
      { id: 'e_w2_c1', from: 'W2', to: 'C1' },
      { id: 'e_c1_c2', from: 'C1', to: 'C2' },
      { id: 'e_c2_e1', from: 'C2', to: 'E1' },
      { id: 'e_c2_e2', from: 'C2', to: 'E2' },
      // Lower corridor (Barricade B3 seals e_w2_l1 & e_l1_e2)
      { id: 'e_w2_l1', from: 'W2', to: 'L1' },
      { id: 'e_l1_e2', from: 'L1', to: 'E2' },
      // Base entry
      { id: 'e_e1_base', from: 'E1', to: 'BASE' },
      { id: 'e_e2_base', from: 'E2', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 500, y: 112, blocksEdges: ['e_w1_u1', 'e_u1_e1'] },
      { id: 'b2', x: 505, y: 310, blocksEdges: ['e_c1_c2'] },
      { id: 'b3', x: 500, y: 508, blocksEdges: ['e_w2_l1', 'e_l1_e2'] },
    ],
    waterZones: [
      {
        id: 'w1_north_basin',
        label: 'North Basin',
        shape: {
          kind: 'polygon',
          points: [
            { x: 420, y: 180 },
            { x: 585, y: 180 },
            { x: 605, y: 252 },
            { x: 405, y: 252 },
          ],
        },
      },
      {
        id: 'w1_south_pond',
        label: 'South Pond',
        shape: { kind: 'circle', x: 765, y: 530, radius: 66 },
      },
    ],
    mapObstacles: [
      // Tall Obstacles (block placement AND block Line of Sight)
      {
        id: 'obs_1_wall_nw',
        kind: 'tall',
        label: 'Concrete Wall',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 270, y: 280, width: 42, height: 60 },
      },
      {
        id: 'obs_1_bunker_se',
        kind: 'tall',
        label: 'Control Pillar',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 505, y: 402, radius: 28 },
      },
      {
        id: 'obs_1_wall_east',
        kind: 'tall',
        label: 'Blast Bulkhead',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 745, y: 286, width: 58, height: 48 },
      },
      // Low Obstacles (block placement, turrets shoot straight over them)
      {
        id: 'obs_1_crates_nw',
        kind: 'low',
        label: 'Supply Crates',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 112, y: 84, width: 64, height: 38 },
      },
      {
        id: 'obs_1_crater_sw',
        kind: 'low',
        label: 'Blast Crater',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'circle', x: 136, y: 536, radius: 26 },
      },
      {
        id: 'obs_1_rubble_ne',
        kind: 'low',
        label: 'Rubble Mound',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 668, y: 66, width: 56, height: 34 },
      },
    ],
    challenges: {
      normalClearLabel: 'Clear Twin Causeway on Normal',
      perfectHpLabel: 'Clear with 100% Base HP intact',
      speedParSeconds: 135,
      speedClearLabel: 'Speed Clear under 2:15 (call waves early)',
      hardcoreLabel: 'Clear on Hardcore Mode (+HP, +Speed, +Swarm)',
      endlessBiomassThreshold: 4000,
      endlessLabel: 'Endless: Harvest 4,000 Biomass',
    },
    waves: [
      {
        waveNumber: 1,
        label: 'Scout Swarm',
        earlyBonus: 25,
        hpMultiplier: 0.8,
        killRewardMultiplier: 1.2,
        waveClearBonus: 40,
        groups: [{ enemyType: 'shambler', count: 24, spawnInterval: 0.34, delay: 0 }],
      },
      {
        waveNumber: 2,
        label: 'Twin Flanking',
        earlyBonus: 30,
        hpMultiplier: 0.78,
        killRewardMultiplier: 1.15,
        waveClearBonus: 45,
        groups: [
          { enemyType: 'shambler', count: 38, spawnInterval: 0.23, delay: 0 },
          { enemyType: 'sprinter', count: 14, spawnInterval: 0.45, delay: 2.8 },
        ],
      },
      {
        waveNumber: 3,
        label: 'Horde Surge',
        earlyBonus: 35,
        hpMultiplier: 0.82,
        killRewardMultiplier: 1.1,
        waveClearBonus: 50,
        groups: [
          { enemyType: 'shambler', count: 68, spawnInterval: 0.16, delay: 0 },
          { enemyType: 'sprinter', count: 20, spawnInterval: 0.32, delay: 2.2 },
        ],
      },
      {
        waveNumber: 4,
        label: 'Sprinter Pack',
        earlyBonus: 40,
        hpMultiplier: 0.9,
        waveClearBonus: 45,
        groups: [
          { enemyType: 'sprinter', count: 48, spawnInterval: 0.17, delay: 0 },
          { enemyType: 'shambler', count: 72, spawnInterval: 0.12, delay: 2.2 },
        ],
      },
      {
        waveNumber: 5,
        label: 'Armored Column',
        earlyBonus: 45,
        hpMultiplier: 0.94,
        waveClearBonus: 50,
        groups: [
          { enemyType: 'armored_brute', count: 10, spawnInterval: 0.75, delay: 0 },
          { enemyType: 'shambler', count: 100, spawnInterval: 0.09, delay: 1.5 },
        ],
      },
      {
        waveNumber: 6,
        label: 'Tidal Wave',
        earlyBonus: 55,
        waveClearBonus: 55,
        groups: [
          { enemyType: 'shambler', count: 175, spawnInterval: 0.06, delay: 0 },
          { enemyType: 'armored_brute', count: 14, spawnInterval: 0.62, delay: 1.8 },
          { enemyType: 'sprinter', count: 46, spawnInterval: 0.13, delay: 4.0 },
        ],
      },
      {
        waveNumber: 7,
        label: 'Iron Phalanx',
        earlyBonus: 65,
        waveClearBonus: 60,
        groups: [
          { enemyType: 'armored_brute', count: 22, spawnInterval: 0.48, delay: 0 },
          { enemyType: 'shambler', count: 210, spawnInterval: 0.05, delay: 1.0 },
          { enemyType: 'sprinter', count: 60, spawnInterval: 0.1, delay: 2.8 },
        ],
      },
      {
        waveNumber: 8,
        label: 'Boss: The Juggernaut',
        earlyBonus: 80,
        waveClearBonus: 75,
        groups: [
          { enemyType: 'shambler', count: 260, spawnInterval: 0.042, delay: 0 },
          { enemyType: 'sprinter', count: 80, spawnInterval: 0.09, delay: 1.4 },
          { enemyType: 'armored_brute', count: 16, spawnInterval: 0.55, delay: 2.6 },
          { enemyType: 'boss_juggernaut', count: 1, spawnInterval: 1.0, delay: 4.0 },
        ],
      },
    ],
  },

  // =========================================================================
  // LEVEL 2: TRI-SECTOR JUNCTION (3 Spawns, River Canal cutting map, Obstacles)
  // =========================================================================
  {
    id: 'lvl_2',
    index: 1,
    name: 'Tri-Sector Junction',
    subtitle: '3 converging lanes spanning a flooded reactor canal with sightline blocks.',
    laneCount: 3,
    difficultyLabel: 'Tactical',
    startingCash: 300,
    enemyHpMultiplier: 1.0,
    enemySpeedMultiplier: 1.0,
    killRewardMultiplier: 1.1,
    waveClearBonus: 40,
    waveHpScalePerWave: 0.2,
    waveSpeedScalePerWave: 0.022,
    baseHp: 18,
    nodes: [
      { id: 'S0', x: 48, y: 120, kind: 'spawn' },
      { id: 'S1', x: 48, y: 310, kind: 'spawn' },
      { id: 'S2', x: 48, y: 500, kind: 'spawn' },
      { id: 'W0', x: 205, y: 120, kind: 'junction' },
      { id: 'W1', x: 205, y: 310, kind: 'junction' },
      { id: 'W2', x: 205, y: 500, kind: 'junction' },
      { id: 'N1', x: 485, y: 92, kind: 'junction' },
      { id: 'M1', x: 395, y: 235, kind: 'junction' },
      { id: 'M2', x: 585, y: 235, kind: 'junction' },
      { id: 'M3', x: 395, y: 385, kind: 'junction' },
      { id: 'M4', x: 585, y: 385, kind: 'junction' },
      { id: 'S4', x: 485, y: 528, kind: 'junction' },
      { id: 'E1', x: 775, y: 185, kind: 'junction' },
      { id: 'E2', x: 775, y: 435, kind: 'junction' },
      { id: 'BASE', x: 942, y: 310, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_w0', from: 'S0', to: 'W0' },
      { id: 'e_s1_w1', from: 'S1', to: 'W1' },
      { id: 'e_s2_w2', from: 'S2', to: 'W2' },
      { id: 'e_w0_w1', from: 'W0', to: 'W1' },
      { id: 'e_w1_w2', from: 'W1', to: 'W2' },
      // Bridge 1 (North)
      { id: 'e_w0_n1', from: 'W0', to: 'N1' },
      { id: 'e_n1_e1', from: 'N1', to: 'E1' },
      // Bridge 2 (Mid-North)
      { id: 'e_w0_m1', from: 'W0', to: 'M1' },
      { id: 'e_w1_m1', from: 'W1', to: 'M1' },
      { id: 'e_m1_m2', from: 'M1', to: 'M2' },
      { id: 'e_m2_e1', from: 'M2', to: 'E1' },
      // Bridge 3 (Mid-South)
      { id: 'e_w1_m3', from: 'W1', to: 'M3' },
      { id: 'e_w2_m3', from: 'W2', to: 'M3' },
      { id: 'e_m3_m4', from: 'M3', to: 'M4' },
      { id: 'e_m4_e2', from: 'M4', to: 'E2' },
      // Bridge 4 (South)
      { id: 'e_w2_s4', from: 'W2', to: 'S4' },
      { id: 'e_s4_e2', from: 'S4', to: 'E2' },
      // East exit
      { id: 'e_e1_e2', from: 'E1', to: 'E2' },
      { id: 'e_e1_base', from: 'E1', to: 'BASE' },
      { id: 'e_e2_base', from: 'E2', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 485, y: 92, blocksEdges: ['e_w0_n1', 'e_n1_e1'] },
      { id: 'b2', x: 490, y: 235, blocksEdges: ['e_m1_m2'] },
      { id: 'b3', x: 490, y: 385, blocksEdges: ['e_m3_m4'] },
      { id: 'b4', x: 485, y: 528, blocksEdges: ['e_w2_s4', 'e_s4_e2'] },
    ],
    waterZones: [
      // Flooded reactor canal cutting vertically under the 4 central bridges
      {
        id: 'w2_center_canal',
        label: 'Reactor Canal',
        shape: { kind: 'rect', x: 425, y: 22, width: 130, height: 576 },
      },
    ],
    mapObstacles: [
      // Tall Obstacles
      {
        id: 'obs_2_pillar_w',
        kind: 'tall',
        label: 'Reactor Core',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 356, y: 310, radius: 24 },
      },
      {
        id: 'obs_2_wall_e1',
        kind: 'tall',
        label: 'Blast Wall N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 642, y: 252, width: 46, height: 34 },
      },
      {
        id: 'obs_2_wall_e2',
        kind: 'tall',
        label: 'Blast Wall S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 642, y: 334, width: 46, height: 34 },
      },
      // Low Obstacles
      {
        id: 'obs_2_rubble_nw',
        kind: 'low',
        label: 'Scrap Pile',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 96, y: 192, width: 54, height: 46 },
      },
      {
        id: 'obs_2_crater_sw',
        kind: 'low',
        label: 'Impact Crater',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'circle', x: 122, y: 405, radius: 26 },
      },
      {
        id: 'obs_2_crates_e',
        kind: 'low',
        label: 'Munitions',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 830, y: 290, width: 42, height: 40 },
      },
    ],
    challenges: {
      normalClearLabel: 'Clear Tri-Sector Junction on Normal',
      perfectHpLabel: 'Clear with 100% Base HP intact',
      speedParSeconds: 155,
      speedClearLabel: 'Speed Clear under 2:35',
      hardcoreLabel: 'Clear on Hardcore Mode (+HP, +Speed, +Swarm)',
      endlessBiomassThreshold: 7000,
      endlessLabel: 'Endless: Harvest 7,000 Biomass',
    },
    waves: [
      {
        waveNumber: 1,
        label: 'Three-Prong Probe',
        earlyBonus: 30,
        hpMultiplier: 0.9,
        killRewardMultiplier: 1.1,
        waveClearBonus: 45,
        groups: [{ enemyType: 'shambler', count: 44, spawnInterval: 0.19, delay: 0 }],
      },
      {
        waveNumber: 2,
        label: 'Velocity Blitz',
        earlyBonus: 35,
        hpMultiplier: 0.94,
        waveClearBonus: 45,
        groups: [
          { enemyType: 'sprinter', count: 34, spawnInterval: 0.21, delay: 0 },
          { enemyType: 'shambler', count: 64, spawnInterval: 0.12, delay: 1.8 },
        ],
      },
      {
        waveNumber: 3,
        label: 'Riot Vanguard',
        earlyBonus: 40,
        groups: [
          { enemyType: 'riot_shielder', count: 14, spawnInterval: 0.62, delay: 0 },
          { enemyType: 'shambler', count: 110, spawnInterval: 0.08, delay: 1.0 },
        ],
      },
      {
        waveNumber: 4,
        label: 'Triage Column',
        earlyBonus: 50,
        groups: [
          { enemyType: 'armored_brute', count: 16, spawnInterval: 0.52, delay: 0 },
          { enemyType: 'field_medic', count: 8, spawnInterval: 0.95, delay: 0.8 },
          { enemyType: 'sprinter', count: 60, spawnInterval: 0.11, delay: 1.6 },
        ],
      },
      {
        waveNumber: 5,
        label: 'Shield Wall Surge',
        earlyBonus: 60,
        groups: [
          { enemyType: 'riot_shielder', count: 26, spawnInterval: 0.36, delay: 0 },
          { enemyType: 'field_medic', count: 10, spawnInterval: 0.78, delay: 1.0 },
          { enemyType: 'shambler', count: 210, spawnInterval: 0.045, delay: 1.6 },
        ],
      },
      {
        waveNumber: 6,
        label: 'Armored Phalanx',
        earlyBonus: 70,
        groups: [
          { enemyType: 'armored_brute', count: 28, spawnInterval: 0.36, delay: 0 },
          { enemyType: 'riot_shielder', count: 20, spawnInterval: 0.42, delay: 0.8 },
          { enemyType: 'field_medic', count: 12, spawnInterval: 0.72, delay: 1.4 },
          { enemyType: 'shambler', count: 240, spawnInterval: 0.04, delay: 1.8 },
        ],
      },
      {
        waveNumber: 7,
        label: 'Relentless Stampede',
        earlyBonus: 80,
        groups: [
          { enemyType: 'sprinter', count: 160, spawnInterval: 0.055, delay: 0 },
          { enemyType: 'shambler', count: 300, spawnInterval: 0.032, delay: 1.0 },
          { enemyType: 'riot_shielder', count: 26, spawnInterval: 0.34, delay: 2.0 },
          { enemyType: 'field_medic', count: 14, spawnInterval: 0.65, delay: 2.6 },
        ],
      },
      {
        waveNumber: 8,
        label: 'Boss: Breach Commander',
        earlyBonus: 95,
        groups: [
          { enemyType: 'shambler', count: 380, spawnInterval: 0.028, delay: 0 },
          { enemyType: 'riot_shielder', count: 28, spawnInterval: 0.34, delay: 1.0 },
          { enemyType: 'field_medic', count: 14, spawnInterval: 0.68, delay: 1.8 },
          { enemyType: 'armored_brute', count: 22, spawnInterval: 0.4, delay: 2.4 },
          { enemyType: 'boss_breach_commander', count: 1, spawnInterval: 1.0, delay: 3.6 },
        ],
      },
    ],
  },

  // =========================================================================
  // LEVEL 3: QUAD-GRID BASTION (4 Intersecting Lanes, Dual Reservoirs, Fortified Obstacles)
  // =========================================================================
  {
    id: 'lvl_3',
    index: 2,
    name: 'Quad-Grid Bastion',
    subtitle: '4 intersecting lanes, fortified LOS walls, and twin perimeter reservoirs.',
    laneCount: 4,
    difficultyLabel: 'High Threat',
    startingCash: 310,
    enemyHpMultiplier: 1.18,
    enemySpeedMultiplier: 1.08,
    killRewardMultiplier: 1.0,
    waveClearBonus: 45,
    waveHpScalePerWave: 0.24,
    waveSpeedScalePerWave: 0.028,
    baseHp: 15,
    nodes: [
      { id: 'S0', x: 48, y: 105, kind: 'spawn' },
      { id: 'S1', x: 48, y: 242, kind: 'spawn' },
      { id: 'S2', x: 48, y: 378, kind: 'spawn' },
      { id: 'S3', x: 48, y: 515, kind: 'spawn' },
      { id: 'W0', x: 188, y: 105, kind: 'junction' },
      { id: 'W1', x: 188, y: 242, kind: 'junction' },
      { id: 'W2', x: 188, y: 378, kind: 'junction' },
      { id: 'W3', x: 188, y: 515, kind: 'junction' },
      { id: 'C0', x: 455, y: 105, kind: 'junction' },
      { id: 'C1', x: 455, y: 242, kind: 'junction' },
      { id: 'C2', x: 455, y: 378, kind: 'junction' },
      { id: 'C3', x: 455, y: 515, kind: 'junction' },
      { id: 'E0', x: 735, y: 155, kind: 'junction' },
      { id: 'E1', x: 735, y: 310, kind: 'junction' },
      { id: 'E2', x: 735, y: 465, kind: 'junction' },
      { id: 'BASE', x: 942, y: 310, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_w0', from: 'S0', to: 'W0' },
      { id: 'e_s1_w1', from: 'S1', to: 'W1' },
      { id: 'e_s2_w2', from: 'S2', to: 'W2' },
      { id: 'e_s3_w3', from: 'S3', to: 'W3' },
      // West vertical spines
      { id: 'e_w0_w1', from: 'W0', to: 'W1' },
      { id: 'e_w1_w2', from: 'W1', to: 'W2' },
      { id: 'e_w2_w3', from: 'W2', to: 'W3' },
      // Intersecting West-to-Center grid
      { id: 'e_w0_c0', from: 'W0', to: 'C0' },
      { id: 'e_w1_c0', from: 'W1', to: 'C0' },
      { id: 'e_w1_c1', from: 'W1', to: 'C1' },
      { id: 'e_w2_c2', from: 'W2', to: 'C2' },
      { id: 'e_w2_c3', from: 'W2', to: 'C3' },
      { id: 'e_w3_c3', from: 'W3', to: 'C3' },
      // Center vertical cross-links
      { id: 'e_c0_c1', from: 'C0', to: 'C1' },
      { id: 'e_c1_c2', from: 'C1', to: 'C2' },
      { id: 'e_c2_c3', from: 'C2', to: 'C3' },
      // Center-to-East intersecting lanes
      { id: 'e_c0_e0', from: 'C0', to: 'E0' },
      { id: 'e_c1_e0', from: 'C1', to: 'E0' },
      { id: 'e_c1_e1', from: 'C1', to: 'E1' },
      { id: 'e_c2_e1', from: 'C2', to: 'E1' },
      { id: 'e_c2_e2', from: 'C2', to: 'E2' },
      { id: 'e_c3_e2', from: 'C3', to: 'E2' },
      // East convergence to Base
      { id: 'e_e0_base', from: 'E0', to: 'BASE' },
      { id: 'e_e1_base', from: 'E1', to: 'BASE' },
      { id: 'e_e2_base', from: 'E2', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 595, y: 130, blocksEdges: ['e_c0_e0'] },
      { id: 'b2', x: 595, y: 198.5, blocksEdges: ['e_c1_e0'] },
      { id: 'b3', x: 595, y: 276, blocksEdges: ['e_c1_e1'] },
      { id: 'b4', x: 595, y: 344, blocksEdges: ['e_c2_e1'] },
      { id: 'b5', x: 838.5, y: 387.5, blocksEdges: ['e_e2_base'] },
    ],
    waterZones: [
      {
        id: 'w3_center_reservoir',
        label: 'Central Sump',
        shape: { kind: 'rect', x: 245, y: 272, width: 155, height: 76 },
      },
      {
        id: 'w3_east_north_basin',
        label: 'North Moat',
        shape: { kind: 'circle', x: 865, y: 108, radius: 64 },
      },
      {
        id: 'w3_east_south_basin',
        label: 'South Moat',
        shape: { kind: 'circle', x: 865, y: 512, radius: 64 },
      },
    ],
    mapObstacles: [
      // Tall Obstacles
      {
        id: 'obs_3_fort_n',
        kind: 'tall',
        label: 'North Citadel',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 530, y: 34, width: 120, height: 34 },
      },
      {
        id: 'obs_3_fort_s',
        kind: 'tall',
        label: 'South Citadel',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 530, y: 552, width: 120, height: 34 },
      },
      {
        id: 'obs_3_pillar_mid',
        kind: 'tall',
        label: 'Radar Tower',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 678, y: 234, radius: 22 },
      },
      // Low Obstacles
      {
        id: 'obs_3_crates_w1',
        kind: 'low',
        label: 'Barrels',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 96, y: 154, width: 46, height: 38 },
      },
      {
        id: 'obs_3_crates_w2',
        kind: 'low',
        label: 'Debris',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 96, y: 428, width: 46, height: 38 },
      },
      {
        id: 'obs_3_crater_mid',
        kind: 'low',
        label: 'Shell Crater',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'circle', x: 678, y: 386, radius: 22 },
      },
    ],
    challenges: {
      normalClearLabel: 'Clear Quad-Grid Bastion on Normal',
      perfectHpLabel: 'Clear with 100% Base HP intact',
      speedParSeconds: 165,
      speedClearLabel: 'Speed Clear under 2:45',
      hardcoreLabel: 'Clear on Hardcore Mode (+HP, +Speed, +Swarm)',
      endlessBiomassThreshold: 11000,
      endlessLabel: 'Endless: Harvest 11,000 Biomass',
    },
    waves: [
      {
        waveNumber: 1,
        label: 'CBRN Incursion',
        earlyBonus: 35,
        groups: [
          { enemyType: 'shambler', count: 64, spawnInterval: 0.13, delay: 0 },
          { enemyType: 'hazmat', count: 18, spawnInterval: 0.42, delay: 1.2 },
        ],
      },
      {
        waveNumber: 2,
        label: 'Crossfire Rush',
        earlyBonus: 40,
        groups: [
          { enemyType: 'sprinter', count: 56, spawnInterval: 0.13, delay: 0 },
          { enemyType: 'hazmat', count: 28, spawnInterval: 0.28, delay: 1.0 },
          { enemyType: 'shambler', count: 96, spawnInterval: 0.085, delay: 1.6 },
        ],
      },
      {
        waveNumber: 3,
        label: 'Combined Arms Wedge',
        earlyBonus: 50,
        groups: [
          { enemyType: 'riot_shielder', count: 24, spawnInterval: 0.38, delay: 0 },
          { enemyType: 'armored_brute', count: 22, spawnInterval: 0.42, delay: 0.8 },
          { enemyType: 'field_medic', count: 10, spawnInterval: 0.78, delay: 1.4 },
          { enemyType: 'shambler', count: 150, spawnInterval: 0.06, delay: 1.8 },
        ],
      },
      {
        waveNumber: 4,
        label: 'Bio-Hazard Monsoon',
        earlyBonus: 65,
        groups: [
          { enemyType: 'hazmat', count: 64, spawnInterval: 0.14, delay: 0 },
          { enemyType: 'shambler', count: 280, spawnInterval: 0.036, delay: 0.8 },
          { enemyType: 'armored_brute', count: 24, spawnInterval: 0.38, delay: 1.6 },
          { enemyType: 'field_medic', count: 12, spawnInterval: 0.68, delay: 2.2 },
        ],
      },
      {
        waveNumber: 5,
        label: 'Phalanx & Medics',
        earlyBonus: 75,
        groups: [
          { enemyType: 'riot_shielder', count: 38, spawnInterval: 0.26, delay: 0 },
          { enemyType: 'armored_brute', count: 32, spawnInterval: 0.3, delay: 0.9 },
          { enemyType: 'field_medic', count: 16, spawnInterval: 0.56, delay: 1.5 },
          { enemyType: 'sprinter', count: 130, spawnInterval: 0.065, delay: 2.0 },
        ],
      },
      {
        waveNumber: 6,
        label: 'Containment Cascade',
        earlyBonus: 90,
        groups: [
          { enemyType: 'shambler', count: 440, spawnInterval: 0.024, delay: 0 },
          { enemyType: 'hazmat', count: 85, spawnInterval: 0.11, delay: 1.0 },
          { enemyType: 'sprinter', count: 160, spawnInterval: 0.05, delay: 1.6 },
          { enemyType: 'riot_shielder', count: 36, spawnInterval: 0.25, delay: 2.2 },
          { enemyType: 'armored_brute', count: 32, spawnInterval: 0.28, delay: 2.6 },
          { enemyType: 'field_medic', count: 18, spawnInterval: 0.5, delay: 3.0 },
        ],
      },
      {
        waveNumber: 7,
        label: 'Boss: Hazmat Siege-Walker',
        earlyBonus: 110,
        groups: [
          { enemyType: 'shambler', count: 520, spawnInterval: 0.02, delay: 0 },
          { enemyType: 'hazmat', count: 95, spawnInterval: 0.1, delay: 0.9 },
          { enemyType: 'riot_shielder', count: 36, spawnInterval: 0.25, delay: 1.5 },
          { enemyType: 'armored_brute', count: 34, spawnInterval: 0.28, delay: 2.1 },
          { enemyType: 'field_medic', count: 18, spawnInterval: 0.5, delay: 2.5 },
          { enemyType: 'sprinter', count: 180, spawnInterval: 0.048, delay: 2.8 },
          { enemyType: 'boss_siege_walker', count: 1, spawnInterval: 1.0, delay: 3.6 },
        ],
      },
    ],
  },
];

export const LEVEL_BY_ID: Record<string, LevelDef> = Object.fromEntries(
  LEVEL_DEFS.map((l) => [l.id, l])
);
