import { BOSS_ARCHETYPES } from './enemies';
import {
  BiomePackDef,
  EnemyArchetype,
  GameMode,
  LevelDef,
  WaveDef,
  WaveGroup,
} from './types';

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
 * Helper to build escalating multi-archetype wave rosters for Sectors 4–10
 * while keeping each sector's boss cadence, swarm density, and pacing distinct.
 */
function buildTacticalSectorWaves(config: {
  tier: number; // 1..7 for Sectors 4..10
  finalBoss: EnemyArchetype;
  secondaryBoss?: EnemyArchetype;
  waveCount?: number;
  swarmBias?: number;
  armorBias?: number;
  hazmatBias?: number;
  waveNames: string[];
}): WaveDef[] {
  const waveCount = config.waveCount ?? 8;
  const t = config.tier;
  const sBias = config.swarmBias ?? 1;
  const aBias = config.armorBias ?? 1;
  const hBias = config.hazmatBias ?? 1;
  const waves: WaveDef[] = [];

  for (let i = 0; i < waveCount; i++) {
    const waveNumber = i + 1;
    const isFinal = waveNumber === waveCount;
    const isMidBoss = waveCount >= 9 && waveNumber === 5;
    const scale = 1 + t * 0.11 + i * 0.18;
    const density = 1 + t * 0.06 + i * 0.08;
    const groups: WaveGroup[] = [];

    if (waveNumber === 1) {
      groups.push(
        {
          enemyType: 'shambler',
          count: Math.round(72 * scale * sBias * 0.72),
          spawnInterval: Math.max(0.045, 0.13 / density),
          delay: 0,
        },
        {
          enemyType: 'sprinter',
          count: Math.round(30 * scale * sBias * 0.65),
          spawnInterval: Math.max(0.08, 0.24 / density),
          delay: 1.4,
        },
        {
          enemyType: 'hazmat',
          count: Math.round(14 * scale * hBias * 0.6),
          spawnInterval: Math.max(0.16, 0.42 / density),
          delay: 2.2,
        }
      );
    } else if (waveNumber === 2) {
      groups.push(
        {
          enemyType: 'sprinter',
          count: Math.round(52 * scale * sBias * 0.78),
          spawnInterval: Math.max(0.05, 0.14 / density),
          delay: 0,
        },
        {
          enemyType: 'riot_shielder',
          count: Math.round(14 * scale * aBias * 0.65),
          spawnInterval: Math.max(0.18, 0.46 / density),
          delay: 0.9,
        },
        {
          enemyType: 'shambler',
          count: Math.round(98 * scale * sBias * 0.76),
          spawnInterval: Math.max(0.036, 0.095 / density),
          delay: 1.6,
        }
      );
    } else if (waveNumber === 3) {
      groups.push(
        {
          enemyType: 'armored_brute',
          count: Math.round(16 * scale * aBias * 0.7),
          spawnInterval: Math.max(0.18, 0.45 / density),
          delay: 0,
        },
        {
          enemyType: 'field_medic',
          count: Math.round(8 * scale * 0.6),
          spawnInterval: Math.max(0.32, 0.78 / density),
          delay: 1.0,
        },
        {
          enemyType: 'hazmat',
          count: Math.round(28 * scale * hBias * 0.7),
          spawnInterval: Math.max(0.11, 0.26 / density),
          delay: 1.4,
        },
        {
          enemyType: 'shambler',
          count: Math.round(135 * scale * sBias * 0.75),
          spawnInterval: Math.max(0.028, 0.068 / density),
          delay: 2.0,
        }
      );
    } else if (!isFinal) {
      groups.push(
        {
          enemyType: 'shambler',
          count: Math.min(540, Math.round((150 + i * 52) * sBias * (1 + t * 0.06))),
          spawnInterval: Math.max(0.018, 0.052 / density),
          delay: 0,
        },
        {
          enemyType: 'sprinter',
          count: Math.min(200, Math.round((56 + i * 22) * sBias * (1 + t * 0.05))),
          spawnInterval: Math.max(0.036, 0.095 / density),
          delay: 0.9,
        },
        {
          enemyType: 'hazmat',
          count: Math.min(120, Math.round((26 + i * 11) * hBias * (1 + t * 0.06))),
          spawnInterval: Math.max(0.08, 0.2 / density),
          delay: 1.3,
        },
        {
          enemyType: 'riot_shielder',
          count: Math.min(52, Math.round((16 + i * 6) * aBias * (1 + t * 0.05))),
          spawnInterval: Math.max(0.16, 0.36 / density),
          delay: 1.7,
        },
        {
          enemyType: 'armored_brute',
          count: Math.min(48, Math.round((14 + i * 5) * aBias * (1 + t * 0.05))),
          spawnInterval: Math.max(0.18, 0.38 / density),
          delay: 2.1,
        },
        {
          enemyType: 'field_medic',
          count: Math.min(24, Math.round((8 + i * 3) * (1 + t * 0.04))),
          spawnInterval: Math.max(0.32, 0.68 / density),
          delay: 2.5,
        }
      );
      if (isMidBoss) {
        groups.push({
          enemyType: 'boss_breach_commander',
          count: 1,
          spawnInterval: 1.0,
          delay: 3.2,
        });
      }
    } else {
      // Final Boss wave
      groups.push(
        {
          enemyType: 'shambler',
          count: Math.min(620, Math.round((340 + t * 34) * sBias)),
          spawnInterval: Math.max(0.016, 0.03 / (1 + t * 0.05)),
          delay: 0,
        },
        {
          enemyType: 'sprinter',
          count: Math.min(210, Math.round((125 + t * 14) * sBias)),
          spawnInterval: Math.max(0.032, 0.062 / (1 + t * 0.05)),
          delay: 1.0,
        },
        {
          enemyType: 'hazmat',
          count: Math.min(115, Math.round((62 + t * 8) * hBias)),
          spawnInterval: Math.max(0.075, 0.13 / (1 + t * 0.05)),
          delay: 1.4,
        },
        {
          enemyType: 'riot_shielder',
          count: Math.min(50, Math.round((28 + t * 4) * aBias)),
          spawnInterval: Math.max(0.16, 0.28 / (1 + t * 0.05)),
          delay: 1.9,
        },
        {
          enemyType: 'armored_brute',
          count: Math.min(46, Math.round((24 + t * 4) * aBias)),
          spawnInterval: Math.max(0.18, 0.3 / (1 + t * 0.05)),
          delay: 2.3,
        },
        {
          enemyType: 'field_medic',
          count: Math.min(24, Math.round(14 + t * 2)),
          spawnInterval: Math.max(0.32, 0.56 / (1 + t * 0.04)),
          delay: 2.7,
        },
        {
          enemyType: config.finalBoss,
          count: 1,
          spawnInterval: 1.0,
          delay: 3.5,
        }
      );
      if (config.secondaryBoss) {
        groups.push({
          enemyType: config.secondaryBoss,
          count: 1,
          spawnInterval: 1.0,
          delay: 6.2,
        });
      }
    }

    waves.push({
      waveNumber,
      label: config.waveNames[i] ?? `Wave ${waveNumber}`,
      earlyBonus: 35 + i * 11 + t * 4,
      waveClearBonus: 45 + i * 6 + t * 3,
      groups,
    });
  }

  return waves;
}

/**
 * 10 Playable Tactical Sectors (Proving Ground visual style + Planned Biome teasers)
 * with Bloons-style free placement terrain, Water Zones, Low & Tall Obstacles (LOS),
 * fixed Hard Maze Barricade Slots (#), and centralized per-level tuning knobs.
 * Coordinate space: 1000 x 620.
 */
export const LEVEL_DEFS: LevelDef[] = [
  // =========================================================================
  // SECTOR 1: TWIN CAUSEWAY (2 lanes, reshuffled — Balanced Onboarding)
  // =========================================================================
  {
    id: 'lvl_1',
    index: 0,
    name: 'Twin Causeway',
    subtitle:
      'Reshuffled 2-lane causeway with staggered north/south bypasses and a central cooling lagoon.',
    plannedTheme: 'Industrial Bridgehead',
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
      { id: 'S0', x: 56, y: 128, kind: 'spawn' },
      { id: 'S1', x: 56, y: 492, kind: 'spawn' },
      { id: 'W1', x: 225, y: 165, kind: 'junction' },
      { id: 'W2', x: 225, y: 455, kind: 'junction' },
      { id: 'U1', x: 510, y: 96, kind: 'junction' },
      { id: 'C1', x: 385, y: 290, kind: 'junction' },
      { id: 'C2', x: 620, y: 330, kind: 'junction' },
      { id: 'L1', x: 520, y: 524, kind: 'junction' },
      { id: 'E1', x: 790, y: 175, kind: 'junction' },
      { id: 'E2', x: 790, y: 445, kind: 'junction' },
      { id: 'BASE', x: 940, y: 310, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_w1', from: 'S0', to: 'W1' },
      { id: 'e_s1_w2', from: 'S1', to: 'W2' },
      { id: 'e_w1_w2', from: 'W1', to: 'W2' },
      // Upper arch causeway (Barricade b1 seals e_w1_u1 & e_u1_e1)
      { id: 'e_w1_u1', from: 'W1', to: 'U1' },
      { id: 'e_u1_e1', from: 'U1', to: 'E1' },
      // Staggered center viaduct (Barricade b2 seals e_c1_c2)
      { id: 'e_w1_c1', from: 'W1', to: 'C1' },
      { id: 'e_w2_c1', from: 'W2', to: 'C1' },
      { id: 'e_c1_c2', from: 'C1', to: 'C2' },
      { id: 'e_c2_e1', from: 'C2', to: 'E1' },
      { id: 'e_c2_e2', from: 'C2', to: 'E2' },
      // Lower viaduct (Barricade b3 seals e_w2_l1 & e_l1_e2)
      { id: 'e_w2_l1', from: 'W2', to: 'L1' },
      { id: 'e_l1_e2', from: 'L1', to: 'E2' },
      // Base entry
      { id: 'e_e1_base', from: 'E1', to: 'BASE' },
      { id: 'e_e2_base', from: 'E2', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 510, y: 96, blocksEdges: ['e_w1_u1', 'e_u1_e1'] },
      { id: 'b2', x: 502.5, y: 310, blocksEdges: ['e_c1_c2'] },
      { id: 'b3', x: 520, y: 524, blocksEdges: ['e_w2_l1', 'e_l1_e2'] },
    ],
    waterZones: [
      {
        id: 'w1_central_lagoon',
        label: 'Cooling Lagoon',
        shape: { kind: 'rect', x: 430, y: 158, width: 156, height: 84 },
      },
      {
        id: 'w1_west_basin',
        label: 'West Sump',
        shape: { kind: 'circle', x: 128, y: 310, radius: 56 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_1_bulkhead_c',
        kind: 'tall',
        label: 'Concrete Bulkhead',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 472, y: 392, width: 64, height: 42 },
      },
      {
        id: 'obs_1_tower_e',
        kind: 'tall',
        label: 'Control Pylon',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 750, y: 310, radius: 26 },
      },
      {
        id: 'obs_1_crates_nw',
        kind: 'low',
        label: 'Supply Crates',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 265, y: 50, width: 58, height: 34 },
      },
      {
        id: 'obs_1_rubble_sw',
        kind: 'low',
        label: 'Rubble Mound',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 270, y: 536, width: 58, height: 34 },
      },
      {
        id: 'obs_1_crater_se',
        kind: 'low',
        label: 'Blast Crater',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'circle', x: 882, y: 518, radius: 26 },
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
  // SECTOR 2: TRI-SECTOR JUNCTION (3 lanes, reshuffled — Central Plaza Fork)
  // =========================================================================
  {
    id: 'lvl_2',
    index: 1,
    name: 'Tri-Sector Junction',
    subtitle:
      'Reshuffled 3-lane plaza diamond with crossfire pockets and perimeter dock basins.',
    plannedTheme: 'Flooded Dockyards',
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
      { id: 'S0', x: 52, y: 108, kind: 'spawn' },
      { id: 'S1', x: 52, y: 310, kind: 'spawn' },
      { id: 'S2', x: 52, y: 512, kind: 'spawn' },
      { id: 'W0', x: 195, y: 108, kind: 'junction' },
      { id: 'W1', x: 195, y: 310, kind: 'junction' },
      { id: 'W2', x: 195, y: 512, kind: 'junction' },
      { id: 'N1', x: 490, y: 96, kind: 'junction' },
      { id: 'PW', x: 360, y: 310, kind: 'junction' },
      { id: 'PN', x: 500, y: 215, kind: 'junction' },
      { id: 'PS', x: 500, y: 405, kind: 'junction' },
      { id: 'PE', x: 640, y: 310, kind: 'junction' },
      { id: 'S4', x: 490, y: 524, kind: 'junction' },
      { id: 'E1', x: 790, y: 175, kind: 'junction' },
      { id: 'E2', x: 790, y: 445, kind: 'junction' },
      { id: 'BASE', x: 942, y: 310, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_w0', from: 'S0', to: 'W0' },
      { id: 'e_s1_w1', from: 'S1', to: 'W1' },
      { id: 'e_s2_w2', from: 'S2', to: 'W2' },
      { id: 'e_w0_w1', from: 'W0', to: 'W1' },
      { id: 'e_w1_w2', from: 'W1', to: 'W2' },
      // North dockyard bypass
      { id: 'e_w0_n1', from: 'W0', to: 'N1' },
      { id: 'e_n1_e1', from: 'N1', to: 'E1' },
      // Central Plaza Diamond entry & fork
      { id: 'e_w0_pw', from: 'W0', to: 'PW' },
      { id: 'e_w1_pw', from: 'W1', to: 'PW' },
      { id: 'e_w2_pw', from: 'W2', to: 'PW' },
      { id: 'e_pw_pn', from: 'PW', to: 'PN' },
      { id: 'e_pn_pe', from: 'PN', to: 'PE' },
      { id: 'e_pw_ps', from: 'PW', to: 'PS' },
      { id: 'e_ps_pe', from: 'PS', to: 'PE' },
      // South dockyard bypass
      { id: 'e_w2_s4', from: 'W2', to: 'S4' },
      { id: 'e_s4_e2', from: 'S4', to: 'E2' },
      // East exit into Core
      { id: 'e_pe_e1', from: 'PE', to: 'E1' },
      { id: 'e_pe_e2', from: 'PE', to: 'E2' },
      { id: 'e_e1_base', from: 'E1', to: 'BASE' },
      { id: 'e_e2_base', from: 'E2', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 490, y: 96, blocksEdges: ['e_w0_n1', 'e_n1_e1'] },
      { id: 'b2', x: 500, y: 215, blocksEdges: ['e_pw_pn', 'e_pn_pe'] },
      { id: 'b3', x: 500, y: 405, blocksEdges: ['e_pw_ps', 'e_ps_pe'] },
      { id: 'b4', x: 490, y: 524, blocksEdges: ['e_w2_s4', 'e_s4_e2'] },
    ],
    waterZones: [
      {
        id: 'w2_west_lagoon_n',
        label: 'North Dock Slip',
        shape: { kind: 'circle', x: 112, y: 208, radius: 46 },
      },
      {
        id: 'w2_west_lagoon_s',
        label: 'South Dock Slip',
        shape: { kind: 'circle', x: 112, y: 412, radius: 46 },
      },
      {
        id: 'w2_east_basin_n',
        label: 'Northeast Basin',
        shape: { kind: 'rect', x: 605, y: 20, width: 165, height: 68 },
      },
      {
        id: 'w2_east_basin_s',
        label: 'Southeast Basin',
        shape: { kind: 'rect', x: 605, y: 532, width: 165, height: 68 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_2_plaza_n',
        kind: 'tall',
        label: 'North Wharf Wall',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 356, y: 152, width: 52, height: 34 },
      },
      {
        id: 'obs_2_plaza_s',
        kind: 'tall',
        label: 'South Wharf Wall',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 356, y: 434, width: 52, height: 34 },
      },
      {
        id: 'obs_2_east_bunker',
        kind: 'tall',
        label: 'Harbor Pillar',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 778, y: 310, radius: 24 },
      },
      {
        id: 'obs_2_crates_ne',
        kind: 'low',
        label: 'Cargo Crates',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 878, y: 74, width: 52, height: 34 },
      },
      {
        id: 'obs_2_crater_se',
        kind: 'low',
        label: 'Impact Crater',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'circle', x: 904, y: 528, radius: 24 },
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
  // SECTOR 3: QUAD-GRID BASTION (4 lanes, reshuffled — Four-Corner Central Bunker)
  // =========================================================================
  {
    id: 'lvl_3',
    index: 2,
    name: 'Quad-Grid Bastion',
    subtitle:
      'Reshuffled 4-corner assault converging around a fortified central bunker core.',
    plannedTheme: 'Overgrown Depot',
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
      { id: 'S0', x: 66, y: 68, kind: 'spawn' },
      { id: 'S1', x: 66, y: 552, kind: 'spawn' },
      { id: 'S2', x: 934, y: 68, kind: 'spawn' },
      { id: 'S3', x: 934, y: 552, kind: 'spawn' },
      { id: 'W1', x: 190, y: 120, kind: 'junction' },
      { id: 'W2', x: 190, y: 500, kind: 'junction' },
      { id: 'E1', x: 810, y: 120, kind: 'junction' },
      { id: 'E2', x: 810, y: 500, kind: 'junction' },
      { id: 'N0', x: 500, y: 92, kind: 'junction' },
      { id: 'S4', x: 500, y: 528, kind: 'junction' },
      { id: 'WL', x: 190, y: 310, kind: 'junction' },
      { id: 'ER', x: 810, y: 310, kind: 'junction' },
      { id: 'IN_N', x: 500, y: 192, kind: 'junction' },
      { id: 'IN_S', x: 500, y: 428, kind: 'junction' },
      { id: 'IN_W', x: 345, y: 310, kind: 'junction' },
      { id: 'IN_E', x: 655, y: 310, kind: 'junction' },
      { id: 'BASE', x: 500, y: 310, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_w1', from: 'S0', to: 'W1' },
      { id: 'e_s1_w2', from: 'S1', to: 'W2' },
      { id: 'e_s2_e1', from: 'S2', to: 'E1' },
      { id: 'e_s3_e2', from: 'S3', to: 'E2' },
      // Outer perimeter ring
      { id: 'e_w1_n0', from: 'W1', to: 'N0' },
      { id: 'e_e1_n0', from: 'E1', to: 'N0' },
      { id: 'e_w1_wl', from: 'W1', to: 'WL' },
      { id: 'e_w2_wl', from: 'W2', to: 'WL' },
      { id: 'e_w2_s4', from: 'W2', to: 'S4' },
      { id: 'e_e2_s4', from: 'E2', to: 'S4' },
      { id: 'e_e1_er', from: 'E1', to: 'ER' },
      { id: 'e_e2_er', from: 'E2', to: 'ER' },
      // Four cardinal bunker gates into Central Core
      { id: 'e_n0_inn', from: 'N0', to: 'IN_N' },
      { id: 'e_inn_base', from: 'IN_N', to: 'BASE' },
      { id: 'e_s4_ins', from: 'S4', to: 'IN_S' },
      { id: 'e_ins_base', from: 'IN_S', to: 'BASE' },
      { id: 'e_wl_inw', from: 'WL', to: 'IN_W' },
      { id: 'e_inw_base', from: 'IN_W', to: 'BASE' },
      { id: 'e_er_ine', from: 'ER', to: 'IN_E' },
      { id: 'e_ine_base', from: 'IN_E', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 500, y: 142, blocksEdges: ['e_n0_inn'] },
      { id: 'b2', x: 500, y: 478, blocksEdges: ['e_s4_ins'] },
      { id: 'b3', x: 267.5, y: 310, blocksEdges: ['e_wl_inw'] },
      { id: 'b4', x: 732.5, y: 310, blocksEdges: ['e_er_ine'] },
    ],
    waterZones: [
      {
        id: 'w3_nw_sump',
        label: 'NW Drainage Sump',
        shape: { kind: 'rect', x: 242, y: 162, width: 84, height: 92 },
      },
      {
        id: 'w3_se_sump',
        label: 'SE Drainage Sump',
        shape: { kind: 'rect', x: 674, y: 366, width: 84, height: 92 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_3_bunker_nw',
        kind: 'tall',
        label: 'Central Bunker NW',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 374, y: 176, width: 54, height: 48 },
      },
      {
        id: 'obs_3_bunker_ne',
        kind: 'tall',
        label: 'Central Bunker NE',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 572, y: 176, width: 54, height: 48 },
      },
      {
        id: 'obs_3_bunker_sw',
        kind: 'tall',
        label: 'Central Bunker SW',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 374, y: 396, width: 54, height: 48 },
      },
      {
        id: 'obs_3_bunker_se',
        kind: 'tall',
        label: 'Central Bunker SE',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 572, y: 396, width: 54, height: 48 },
      },
      {
        id: 'obs_3_crates_w',
        kind: 'low',
        label: 'Depot Crates W',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 64, y: 286, width: 46, height: 48 },
      },
      {
        id: 'obs_3_crates_e',
        kind: 'low',
        label: 'Depot Crates E',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 890, y: 286, width: 46, height: 48 },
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

  // =========================================================================
  // SECTOR 4: SWITCHBACK TRENCH (2 lanes — Tight Serpentine Mortar/Pyro Bends)
  // =========================================================================
  {
    id: 'lvl_4',
    index: 3,
    name: 'Switchback Trench',
    subtitle:
      'Tight serpentine bends built for overlapping Mortar splash zones and Pyro burn traps.',
    plannedTheme: 'Ashfall Quarries',
    laneCount: 2,
    difficultyLabel: 'High Threat',
    startingCash: 325,
    enemyHpMultiplier: 1.24,
    enemySpeedMultiplier: 1.08,
    killRewardMultiplier: 1.0,
    waveClearBonus: 48,
    waveHpScalePerWave: 0.23,
    waveSpeedScalePerWave: 0.026,
    baseHp: 16,
    nodes: [
      { id: 'S0', x: 52, y: 110, kind: 'spawn' },
      { id: 'S1', x: 52, y: 510, kind: 'spawn' },
      { id: 'A1', x: 175, y: 110, kind: 'junction' },
      { id: 'A2', x: 175, y: 255, kind: 'junction' },
      { id: 'A3', x: 355, y: 255, kind: 'junction' },
      { id: 'A4', x: 355, y: 105, kind: 'junction' },
      { id: 'A5', x: 565, y: 105, kind: 'junction' },
      { id: 'A6', x: 565, y: 255, kind: 'junction' },
      { id: 'A7', x: 755, y: 255, kind: 'junction' },
      { id: 'A8', x: 755, y: 145, kind: 'junction' },
      { id: 'B1', x: 175, y: 510, kind: 'junction' },
      { id: 'B2', x: 175, y: 365, kind: 'junction' },
      { id: 'B3', x: 355, y: 365, kind: 'junction' },
      { id: 'B4', x: 355, y: 515, kind: 'junction' },
      { id: 'B5', x: 565, y: 515, kind: 'junction' },
      { id: 'B6', x: 565, y: 365, kind: 'junction' },
      { id: 'B7', x: 755, y: 365, kind: 'junction' },
      { id: 'B8', x: 755, y: 475, kind: 'junction' },
      { id: 'BASE', x: 938, y: 310, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_a1', from: 'S0', to: 'A1' },
      { id: 'e_a1_a2', from: 'A1', to: 'A2' },
      { id: 'e_a2_a3', from: 'A2', to: 'A3' },
      { id: 'e_a3_a4', from: 'A3', to: 'A4' },
      { id: 'e_a4_a5', from: 'A4', to: 'A5' },
      { id: 'e_a5_a6', from: 'A5', to: 'A6' },
      { id: 'e_a6_a7', from: 'A6', to: 'A7' },
      { id: 'e_a7_a8', from: 'A7', to: 'A8' },
      { id: 'e_a8_base', from: 'A8', to: 'BASE' },
      { id: 'e_s1_b1', from: 'S1', to: 'B1' },
      { id: 'e_b1_b2', from: 'B1', to: 'B2' },
      { id: 'e_b2_b3', from: 'B2', to: 'B3' },
      { id: 'e_b3_b4', from: 'B3', to: 'B4' },
      { id: 'e_b4_b5', from: 'B4', to: 'B5' },
      { id: 'e_b5_b6', from: 'B5', to: 'B6' },
      { id: 'e_b6_b7', from: 'B6', to: 'B7' },
      { id: 'e_b7_b8', from: 'B7', to: 'B8' },
      { id: 'e_b8_base', from: 'B8', to: 'BASE' },
      // Cross-trench tactical crossovers
      { id: 'e_a2_b2', from: 'A2', to: 'B2' },
      { id: 'e_a3_b3', from: 'A3', to: 'B3' },
      { id: 'e_a6_b6', from: 'A6', to: 'B6' },
      { id: 'e_a7_b7', from: 'A7', to: 'B7' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 460, y: 105, blocksEdges: ['e_a4_a5'] },
      { id: 'b2', x: 460, y: 515, blocksEdges: ['e_b4_b5'] },
      { id: 'b3', x: 565, y: 310, blocksEdges: ['e_a6_b6'] },
    ],
    waterZones: [
      {
        id: 'w4_north_sump',
        label: 'North Quarry Sump',
        shape: { kind: 'rect', x: 222, y: 118, width: 86, height: 86 },
      },
      {
        id: 'w4_south_sump',
        label: 'South Quarry Sump',
        shape: { kind: 'rect', x: 616, y: 416, width: 86, height: 86 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_4_quarry_n',
        kind: 'tall',
        label: 'Quarry Buttress N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 432, y: 162, width: 56, height: 44 },
      },
      {
        id: 'obs_4_quarry_s',
        kind: 'tall',
        label: 'Quarry Buttress S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 432, y: 414, width: 56, height: 44 },
      },
      {
        id: 'obs_4_crater_w',
        kind: 'low',
        label: 'Blast Pit',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'circle', x: 94, y: 310, radius: 26 },
      },
      {
        id: 'obs_4_crates_e',
        kind: 'low',
        label: 'Quarry Spoil',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 836, y: 48, width: 54, height: 34 },
      },
    ],
    challenges: {
      normalClearLabel: 'Clear Switchback Trench on Normal',
      perfectHpLabel: 'Clear with 100% Base HP intact',
      speedParSeconds: 185,
      speedClearLabel: 'Speed Clear under 3:05',
      hardcoreLabel: 'Clear on Hardcore Mode (+HP, +Speed, +Swarm)',
      endlessBiomassThreshold: 12500,
      endlessLabel: 'Endless: Harvest 12,500 Biomass',
    },
    waves: buildTacticalSectorWaves({
      tier: 1,
      finalBoss: 'boss_juggernaut',
      swarmBias: 1.15,
      waveNames: [
        'Trench Skirmishers',
        'Hairpin Stampede',
        'Quarry Breachers',
        'Ashfall Swarm',
        'Shielded Column',
        'Thermal Crucible',
        'Saturated Trenches',
        'Boss: Quarry Juggernaut',
      ],
    }),
  },

  // =========================================================================
  // SECTOR 5: DRYDOCK CHANNELS (3 lanes — Wide Water Canals for Gunboats)
  // =========================================================================
  {
    id: 'lvl_5',
    index: 4,
    name: 'Drydock Channels',
    subtitle:
      '3 bridge lanes split by wide drydock water channels giving Gunboats prime flanking angles.',
    plannedTheme: 'Coastal Drydock',
    laneCount: 3,
    difficultyLabel: 'Veteran',
    startingCash: 335,
    enemyHpMultiplier: 1.32,
    enemySpeedMultiplier: 1.1,
    killRewardMultiplier: 0.98,
    waveClearBonus: 50,
    waveHpScalePerWave: 0.24,
    waveSpeedScalePerWave: 0.027,
    baseHp: 16,
    nodes: [
      { id: 'S0', x: 52, y: 92, kind: 'spawn' },
      { id: 'S1', x: 52, y: 310, kind: 'spawn' },
      { id: 'S2', x: 52, y: 528, kind: 'spawn' },
      { id: 'W0', x: 178, y: 92, kind: 'junction' },
      { id: 'W1', x: 178, y: 310, kind: 'junction' },
      { id: 'W2', x: 178, y: 528, kind: 'junction' },
      { id: 'M0', x: 500, y: 92, kind: 'junction' },
      { id: 'M1', x: 500, y: 310, kind: 'junction' },
      { id: 'M2', x: 500, y: 528, kind: 'junction' },
      { id: 'E0', x: 815, y: 92, kind: 'junction' },
      { id: 'EC', x: 815, y: 310, kind: 'junction' },
      { id: 'E2', x: 815, y: 528, kind: 'junction' },
      { id: 'BASE', x: 942, y: 310, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_w0', from: 'S0', to: 'W0' },
      { id: 'e_s1_w1', from: 'S1', to: 'W1' },
      { id: 'e_s2_w2', from: 'S2', to: 'W2' },
      { id: 'e_w0_w1', from: 'W0', to: 'W1' },
      { id: 'e_w1_w2', from: 'W1', to: 'W2' },
      // West-to-Mid Canal Bridges
      { id: 'e_w0_m0', from: 'W0', to: 'M0' },
      { id: 'e_w1_m1', from: 'W1', to: 'M1' },
      { id: 'e_w2_m2', from: 'W2', to: 'M2' },
      // Mid-Canal Pier Spine
      { id: 'e_m0_m1', from: 'M0', to: 'M1' },
      { id: 'e_m1_m2', from: 'M1', to: 'M2' },
      // Mid-to-East Canal Bridges
      { id: 'e_m0_e0', from: 'M0', to: 'E0' },
      { id: 'e_m1_ec', from: 'M1', to: 'EC' },
      { id: 'e_m2_e2', from: 'M2', to: 'E2' },
      // East Quay Convergence
      { id: 'e_e0_ec', from: 'E0', to: 'EC' },
      { id: 'e_e2_ec', from: 'E2', to: 'EC' },
      { id: 'e_ec_base', from: 'EC', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 339, y: 92, blocksEdges: ['e_w0_m0'] },
      { id: 'b2', x: 339, y: 310, blocksEdges: ['e_w1_m1'] },
      { id: 'b3', x: 339, y: 528, blocksEdges: ['e_w2_m2'] },
      { id: 'b4', x: 657.5, y: 92, blocksEdges: ['e_m0_e0'] },
    ],
    waterZones: [
      {
        id: 'w5_nw_channel',
        label: 'NW Drydock Canal',
        shape: { kind: 'rect', x: 226, y: 142, width: 226, height: 118 },
      },
      {
        id: 'w5_sw_channel',
        label: 'SW Drydock Canal',
        shape: { kind: 'rect', x: 226, y: 360, width: 226, height: 118 },
      },
      {
        id: 'w5_ne_channel',
        label: 'NE Drydock Canal',
        shape: { kind: 'rect', x: 548, y: 142, width: 218, height: 118 },
      },
      {
        id: 'w5_se_channel',
        label: 'SE Drydock Canal',
        shape: { kind: 'rect', x: 548, y: 360, width: 218, height: 118 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_5_gantry_nw',
        kind: 'tall',
        label: 'Crane Gantry N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 86, y: 174, width: 42, height: 52 },
      },
      {
        id: 'obs_5_gantry_sw',
        kind: 'tall',
        label: 'Crane Gantry S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 86, y: 394, width: 42, height: 52 },
      },
      {
        id: 'obs_5_radar_e',
        kind: 'tall',
        label: 'Harbor Control',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 904, y: 175, radius: 24 },
      },
      {
        id: 'obs_5_bollards_n',
        kind: 'low',
        label: 'Mooring Bollards',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 472, y: 16, width: 56, height: 28 },
      },
      {
        id: 'obs_5_bollards_s',
        kind: 'low',
        label: 'Dockside Crates',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 472, y: 576, width: 56, height: 28 },
      },
    ],
    challenges: {
      normalClearLabel: 'Clear Drydock Channels on Normal',
      perfectHpLabel: 'Clear with 100% Base HP intact',
      speedParSeconds: 175,
      speedClearLabel: 'Speed Clear under 2:55',
      hardcoreLabel: 'Clear on Hardcore Mode (+HP, +Speed, +Swarm)',
      endlessBiomassThreshold: 14000,
      endlessLabel: 'Endless: Harvest 14,000 Biomass',
    },
    waves: buildTacticalSectorWaves({
      tier: 2,
      finalBoss: 'boss_breach_commander',
      hazmatBias: 1.15,
      waveNames: [
        'Pier Breach',
        'Causeway Sprint',
        'Dockyard Riot',
        'Floodgate Surge',
        'Armored Convoy',
        'Bio-Spill Assault',
        'Naval Barrage Test',
        'Boss: Drydock Commander',
      ],
    }),
  },

  // =========================================================================
  // SECTOR 6: BUNKER ALLEY (3 narrow lanes — Heavy LOS Blocker Pillars)
  // =========================================================================
  {
    id: 'lvl_6',
    index: 5,
    name: 'Bunker Alley',
    subtitle:
      '3 narrow lanes broken up by heavy LOS blocker pillars forcing smart close-range sightlines.',
    plannedTheme: 'Ruined Suburbs',
    laneCount: 3,
    difficultyLabel: 'Veteran',
    startingCash: 345,
    enemyHpMultiplier: 1.4,
    enemySpeedMultiplier: 1.12,
    killRewardMultiplier: 0.96,
    waveClearBonus: 52,
    waveHpScalePerWave: 0.25,
    waveSpeedScalePerWave: 0.028,
    baseHp: 15,
    nodes: [
      { id: 'S0', x: 50, y: 125, kind: 'spawn' },
      { id: 'S1', x: 50, y: 310, kind: 'spawn' },
      { id: 'S2', x: 50, y: 495, kind: 'spawn' },
      { id: 'A0', x: 190, y: 125, kind: 'junction' },
      { id: 'A1', x: 190, y: 310, kind: 'junction' },
      { id: 'A2', x: 190, y: 495, kind: 'junction' },
      { id: 'B0', x: 415, y: 125, kind: 'junction' },
      { id: 'B1', x: 415, y: 310, kind: 'junction' },
      { id: 'B2', x: 415, y: 495, kind: 'junction' },
      { id: 'C0', x: 645, y: 125, kind: 'junction' },
      { id: 'C1', x: 645, y: 310, kind: 'junction' },
      { id: 'C2', x: 645, y: 495, kind: 'junction' },
      { id: 'D0', x: 820, y: 165, kind: 'junction' },
      { id: 'D1', x: 820, y: 310, kind: 'junction' },
      { id: 'D2', x: 820, y: 455, kind: 'junction' },
      { id: 'BASE', x: 942, y: 310, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_a0', from: 'S0', to: 'A0' },
      { id: 'e_s1_a1', from: 'S1', to: 'A1' },
      { id: 'e_s2_a2', from: 'S2', to: 'A2' },
      { id: 'e_a0_a1', from: 'A0', to: 'A1' },
      { id: 'e_a1_a2', from: 'A1', to: 'A2' },
      { id: 'e_a0_b0', from: 'A0', to: 'B0' },
      { id: 'e_a1_b1', from: 'A1', to: 'B1' },
      { id: 'e_a2_b2', from: 'A2', to: 'B2' },
      { id: 'e_b0_b1', from: 'B0', to: 'B1' },
      { id: 'e_b1_b2', from: 'B1', to: 'B2' },
      { id: 'e_b0_c0', from: 'B0', to: 'C0' },
      { id: 'e_b1_c1', from: 'B1', to: 'C1' },
      { id: 'e_b2_c2', from: 'B2', to: 'C2' },
      { id: 'e_c0_c1', from: 'C0', to: 'C1' },
      { id: 'e_c1_c2', from: 'C1', to: 'C2' },
      { id: 'e_c0_d0', from: 'C0', to: 'D0' },
      { id: 'e_c1_d1', from: 'C1', to: 'D1' },
      { id: 'e_c2_d2', from: 'C2', to: 'D2' },
      { id: 'e_d0_base', from: 'D0', to: 'BASE' },
      { id: 'e_d1_base', from: 'D1', to: 'BASE' },
      { id: 'e_d2_base', from: 'D2', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 530, y: 125, blocksEdges: ['e_b0_c0'] },
      { id: 'b2', x: 530, y: 310, blocksEdges: ['e_b1_c1'] },
      { id: 'b3', x: 530, y: 495, blocksEdges: ['e_b2_c2'] },
      { id: 'b4', x: 302.5, y: 310, blocksEdges: ['e_a1_b1'] },
    ],
    waterZones: [
      {
        id: 'w6_north_cistern',
        label: 'North Storm Cistern',
        shape: { kind: 'rect', x: 560, y: 18, width: 150, height: 64 },
      },
      {
        id: 'w6_south_cistern',
        label: 'South Storm Cistern',
        shape: { kind: 'rect', x: 560, y: 538, width: 150, height: 64 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_6_bunker_1',
        kind: 'tall',
        label: 'Blockhouse NW',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 258, y: 180, width: 92, height: 74 },
      },
      {
        id: 'obs_6_bunker_2',
        kind: 'tall',
        label: 'Blockhouse SW',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 258, y: 366, width: 92, height: 74 },
      },
      {
        id: 'obs_6_bunker_3',
        kind: 'tall',
        label: 'Central Ruin N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 476, y: 184, width: 108, height: 68 },
      },
      {
        id: 'obs_6_bunker_4',
        kind: 'tall',
        label: 'Central Ruin S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 476, y: 368, width: 108, height: 68 },
      },
      {
        id: 'obs_6_bunker_5',
        kind: 'tall',
        label: 'East Bunker N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 702, y: 196, width: 64, height: 62 },
      },
      {
        id: 'obs_6_bunker_6',
        kind: 'tall',
        label: 'East Bunker S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 702, y: 362, width: 64, height: 62 },
      },
      {
        id: 'obs_6_pillar_w',
        kind: 'tall',
        label: 'Street Pillar',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 118, y: 218, radius: 26 },
      },
      {
        id: 'obs_6_rubble_w',
        kind: 'low',
        label: 'Collapsed Wall',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'circle', x: 118, y: 402, radius: 24 },
      },
      {
        id: 'obs_6_barricade_n',
        kind: 'low',
        label: 'Road Debris',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 382, y: 32, width: 68, height: 32 },
      },
    ],
    challenges: {
      normalClearLabel: 'Clear Bunker Alley on Normal',
      perfectHpLabel: 'Clear with 100% Base HP intact',
      speedParSeconds: 180,
      speedClearLabel: 'Speed Clear under 3:00',
      hardcoreLabel: 'Clear on Hardcore Mode (+HP, +Speed, +Swarm)',
      endlessBiomassThreshold: 15500,
      endlessLabel: 'Endless: Harvest 15,500 Biomass',
    },
    waves: buildTacticalSectorWaves({
      tier: 3,
      finalBoss: 'boss_siege_walker',
      armorBias: 1.15,
      waveNames: [
        'Alley Incursion',
        'Corner Ambush',
        'Riot Sweep',
        'Close-Quarters Siege',
        'Suburban Swarm',
        'Heavy Blockade',
        'Urban Saturation',
        'Boss: Alley Siege-Walker',
      ],
    }),
  },

  // =========================================================================
  // SECTOR 7: RAILGUN STRAIGHT (3 lanes — Long Open Firing Corridors)
  // =========================================================================
  {
    id: 'lvl_7',
    index: 6,
    name: 'Railgun Straight',
    subtitle:
      'Long open firing corridors ideal for 80/20 tapered Railgun pierce lines.',
    plannedTheme: 'Abandoned Rail Yard',
    laneCount: 3,
    difficultyLabel: 'Elite',
    startingCash: 355,
    enemyHpMultiplier: 1.5,
    enemySpeedMultiplier: 1.14,
    killRewardMultiplier: 0.95,
    waveClearBonus: 55,
    waveHpScalePerWave: 0.25,
    waveSpeedScalePerWave: 0.029,
    baseHp: 15,
    nodes: [
      { id: 'S0', x: 48, y: 128, kind: 'spawn' },
      { id: 'S1', x: 48, y: 310, kind: 'spawn' },
      { id: 'S2', x: 48, y: 492, kind: 'spawn' },
      { id: 'W0', x: 150, y: 128, kind: 'junction' },
      { id: 'W1', x: 150, y: 310, kind: 'junction' },
      { id: 'W2', x: 150, y: 492, kind: 'junction' },
      { id: 'E0', x: 790, y: 128, kind: 'junction' },
      { id: 'E1', x: 790, y: 310, kind: 'junction' },
      { id: 'E2', x: 790, y: 492, kind: 'junction' },
      { id: 'BASE', x: 944, y: 310, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_w0', from: 'S0', to: 'W0' },
      { id: 'e_s1_w1', from: 'S1', to: 'W1' },
      { id: 'e_s2_w2', from: 'S2', to: 'W2' },
      { id: 'e_w0_w1', from: 'W0', to: 'W1' },
      { id: 'e_w1_w2', from: 'W1', to: 'W2' },
      // 640-unit uninterrupted straightaways
      { id: 'e_w0_e0', from: 'W0', to: 'E0' },
      { id: 'e_w1_e1', from: 'W1', to: 'E1' },
      { id: 'e_w2_e2', from: 'W2', to: 'E2' },
      // East switchyard convergence
      { id: 'e_e0_e1', from: 'E0', to: 'E1' },
      { id: 'e_e2_e1', from: 'E2', to: 'E1' },
      { id: 'e_e0_base', from: 'E0', to: 'BASE' },
      { id: 'e_e1_base', from: 'E1', to: 'BASE' },
      { id: 'e_e2_base', from: 'E2', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 470, y: 128, blocksEdges: ['e_w0_e0'] },
      { id: 'b2', x: 470, y: 310, blocksEdges: ['e_w1_e1'] },
      { id: 'b3', x: 470, y: 492, blocksEdges: ['e_w2_e2'] },
    ],
    waterZones: [
      {
        id: 'w7_north_basin',
        label: 'North Retention Basin',
        shape: { kind: 'rect', x: 560, y: 20, width: 165, height: 64 },
      },
      {
        id: 'w7_south_basin',
        label: 'South Retention Basin',
        shape: { kind: 'rect', x: 560, y: 536, width: 165, height: 64 },
      },
      {
        id: 'w7_mid_pit',
        label: 'Turntable Pit',
        shape: { kind: 'rect', x: 225, y: 184, width: 120, height: 70 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_7_depot_n',
        kind: 'tall',
        label: 'Freight Shed N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 250, y: 24, width: 110, height: 42 },
      },
      {
        id: 'obs_7_depot_s',
        kind: 'tall',
        label: 'Freight Shed S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 250, y: 554, width: 110, height: 42 },
      },
      {
        id: 'obs_7_signal_w',
        kind: 'tall',
        label: 'Signal Tower',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 96, y: 219, radius: 22 },
      },
      {
        id: 'obs_7_ties_n',
        kind: 'low',
        label: 'Rail Ties N',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 430, y: 204, width: 80, height: 30 },
      },
      {
        id: 'obs_7_ties_s',
        kind: 'low',
        label: 'Rail Ties S',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 430, y: 386, width: 80, height: 30 },
      },
    ],
    challenges: {
      normalClearLabel: 'Clear Railgun Straight on Normal',
      perfectHpLabel: 'Clear with 100% Base HP intact',
      speedParSeconds: 170,
      speedClearLabel: 'Speed Clear under 2:50',
      hardcoreLabel: 'Clear on Hardcore Mode (+HP, +Speed, +Swarm)',
      endlessBiomassThreshold: 17000,
      endlessLabel: 'Endless: Harvest 17,000 Biomass',
    },
    waves: buildTacticalSectorWaves({
      tier: 4,
      finalBoss: 'boss_juggernaut',
      armorBias: 1.25,
      waveNames: [
        'Express Vanguard',
        'Switchyard Blitz',
        'Iron Lineup',
        'Armored Freight',
        'Ballistic Corridor',
        'Heavy Stampede',
        'Full-Track Overload',
        'Boss: Ironclad Juggernaut',
      ],
    }),
  },

  // =========================================================================
  // SECTOR 8: THE FUNNEL (4 outer spawns -> 1 brutal throat)
  // =========================================================================
  {
    id: 'lvl_8',
    index: 7,
    name: 'The Funnel',
    subtitle:
      '4 outer perimeter spawns collapsing under high pressure into a single defendable throat.',
    plannedTheme: 'Quarantine Wall',
    laneCount: 4,
    difficultyLabel: 'Elite',
    startingCash: 365,
    enemyHpMultiplier: 1.6,
    enemySpeedMultiplier: 1.16,
    killRewardMultiplier: 0.94,
    waveClearBonus: 58,
    waveHpScalePerWave: 0.26,
    waveSpeedScalePerWave: 0.03,
    baseHp: 15,
    nodes: [
      { id: 'S0', x: 66, y: 72, kind: 'spawn' },
      { id: 'S1', x: 48, y: 232, kind: 'spawn' },
      { id: 'S2', x: 48, y: 388, kind: 'spawn' },
      { id: 'S3', x: 66, y: 548, kind: 'spawn' },
      { id: 'W0', x: 215, y: 108, kind: 'junction' },
      { id: 'W1', x: 215, y: 232, kind: 'junction' },
      { id: 'W2', x: 215, y: 388, kind: 'junction' },
      { id: 'W3', x: 215, y: 512, kind: 'junction' },
      { id: 'FN', x: 405, y: 165, kind: 'junction' },
      { id: 'MID_W', x: 375, y: 310, kind: 'junction' },
      { id: 'FS', x: 405, y: 455, kind: 'junction' },
      { id: 'TH_IN', x: 545, y: 310, kind: 'junction' },
      { id: 'TH_OUT', x: 795, y: 310, kind: 'junction' },
      { id: 'BASE', x: 942, y: 310, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_w0', from: 'S0', to: 'W0' },
      { id: 'e_s1_w1', from: 'S1', to: 'W1' },
      { id: 'e_s2_w2', from: 'S2', to: 'W2' },
      { id: 'e_s3_w3', from: 'S3', to: 'W3' },
      { id: 'e_w0_w1', from: 'W0', to: 'W1' },
      { id: 'e_w1_w2', from: 'W1', to: 'W2' },
      { id: 'e_w2_w3', from: 'W2', to: 'W3' },
      // Funnel arms
      { id: 'e_w0_fn', from: 'W0', to: 'FN' },
      { id: 'e_w1_fn', from: 'W1', to: 'FN' },
      { id: 'e_w1_midw', from: 'W1', to: 'MID_W' },
      { id: 'e_w2_midw', from: 'W2', to: 'MID_W' },
      { id: 'e_w2_fs', from: 'W2', to: 'FS' },
      { id: 'e_w3_fs', from: 'W3', to: 'FS' },
      { id: 'e_fn_thin', from: 'FN', to: 'TH_IN' },
      { id: 'e_midw_thin', from: 'MID_W', to: 'TH_IN' },
      { id: 'e_fs_thin', from: 'FS', to: 'TH_IN' },
      // Single Brutal Quarantine Throat
      { id: 'e_thin_thout', from: 'TH_IN', to: 'TH_OUT' },
      { id: 'e_thout_base', from: 'TH_OUT', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 475, y: 237.5, blocksEdges: ['e_fn_thin'] },
      { id: 'b2', x: 460, y: 310, blocksEdges: ['e_midw_thin'] },
      { id: 'b3', x: 475, y: 382.5, blocksEdges: ['e_fs_thin'] },
    ],
    waterZones: [
      {
        id: 'w8_throat_moat_n',
        label: 'North Quarantine Moat',
        shape: { kind: 'rect', x: 590, y: 120, width: 175, height: 105 },
      },
      {
        id: 'w8_throat_moat_s',
        label: 'South Quarantine Moat',
        shape: { kind: 'rect', x: 590, y: 395, width: 175, height: 105 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_8_wall_n',
        kind: 'tall',
        label: 'Quarantine Wall N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 512, y: 42, width: 48, height: 112 },
      },
      {
        id: 'obs_8_wall_s',
        kind: 'tall',
        label: 'Quarantine Wall S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 512, y: 466, width: 48, height: 112 },
      },
      {
        id: 'obs_8_bunker_w',
        kind: 'tall',
        label: 'Forward Bastion',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 132, y: 310, radius: 24 },
      },
      {
        id: 'obs_8_sandbags_ne',
        kind: 'low',
        label: 'Perimeter Sandbags N',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 830, y: 170, width: 58, height: 34 },
      },
      {
        id: 'obs_8_sandbags_se',
        kind: 'low',
        label: 'Perimeter Sandbags S',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 830, y: 416, width: 58, height: 34 },
      },
    ],
    challenges: {
      normalClearLabel: 'Clear The Funnel on Normal',
      perfectHpLabel: 'Clear with 100% Base HP intact',
      speedParSeconds: 180,
      speedClearLabel: 'Speed Clear under 3:00',
      hardcoreLabel: 'Clear on Hardcore Mode (+HP, +Speed, +Swarm)',
      endlessBiomassThreshold: 19000,
      endlessLabel: 'Endless: Harvest 19,000 Biomass',
    },
    waves: buildTacticalSectorWaves({
      tier: 5,
      finalBoss: 'boss_breach_commander',
      swarmBias: 1.25,
      waveNames: [
        'Perimeter Breach',
        'Four-Gate Rush',
        'Quarantine Crush',
        'Choke Point Phalanx',
        'Tidal Convergence',
        'CBRN Bottleneck',
        'Critical Pressure',
        'Boss: Wall Breach Commander',
      ],
    }),
  },

  // =========================================================================
  // SECTOR 9: SPLIT ARCHIPELAGO (3 island pads + moats — Gunboat + Mortar)
  // =========================================================================
  {
    id: 'lvl_9',
    index: 8,
    name: 'Split Archipelago',
    subtitle:
      '3 island turret pads surrounded by wide water moats rewarding Gunboat and Mortar synergy.',
    plannedTheme: 'Submerged Causeway',
    laneCount: 3,
    difficultyLabel: 'Extreme',
    startingCash: 380,
    enemyHpMultiplier: 1.72,
    enemySpeedMultiplier: 1.18,
    killRewardMultiplier: 0.92,
    waveClearBonus: 62,
    waveHpScalePerWave: 0.27,
    waveSpeedScalePerWave: 0.031,
    baseHp: 14,
    nodes: [
      { id: 'S0', x: 52, y: 130, kind: 'spawn' },
      { id: 'S1', x: 52, y: 310, kind: 'spawn' },
      { id: 'S2', x: 52, y: 490, kind: 'spawn' },
      { id: 'W0', x: 155, y: 130, kind: 'junction' },
      { id: 'W1', x: 155, y: 310, kind: 'junction' },
      { id: 'W2', x: 155, y: 490, kind: 'junction' },
      { id: 'C1', x: 340, y: 310, kind: 'junction' },
      { id: 'N1', x: 495, y: 130, kind: 'junction' },
      { id: 'S4', x: 495, y: 490, kind: 'junction' },
      { id: 'C2', x: 655, y: 310, kind: 'junction' },
      { id: 'E0', x: 840, y: 130, kind: 'junction' },
      { id: 'E2', x: 840, y: 490, kind: 'junction' },
      { id: 'BASE', x: 942, y: 310, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_w0', from: 'S0', to: 'W0' },
      { id: 'e_s1_w1', from: 'S1', to: 'W1' },
      { id: 'e_s2_w2', from: 'S2', to: 'W2' },
      { id: 'e_w0_w1', from: 'W0', to: 'W1' },
      { id: 'e_w1_w2', from: 'W1', to: 'W2' },
      // Causeway bridges wrapping the Central Island Pad
      { id: 'e_w0_n1', from: 'W0', to: 'N1' },
      { id: 'e_w1_c1', from: 'W1', to: 'C1' },
      { id: 'e_w2_s4', from: 'W2', to: 'S4' },
      { id: 'e_c1_n1', from: 'C1', to: 'N1' },
      { id: 'e_c1_s4', from: 'C1', to: 'S4' },
      { id: 'e_n1_c2', from: 'N1', to: 'C2' },
      { id: 'e_s4_c2', from: 'S4', to: 'C2' },
      { id: 'e_n1_e0', from: 'N1', to: 'E0' },
      { id: 'e_s4_e2', from: 'S4', to: 'E2' },
      { id: 'e_c2_base', from: 'C2', to: 'BASE' },
      { id: 'e_e0_base', from: 'E0', to: 'BASE' },
      { id: 'e_e2_base', from: 'E2', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 325, y: 130, blocksEdges: ['e_w0_n1'] },
      { id: 'b2', x: 417.5, y: 220, blocksEdges: ['e_c1_n1'] },
      { id: 'b3', x: 417.5, y: 400, blocksEdges: ['e_c1_s4'] },
      { id: 'b4', x: 325, y: 490, blocksEdges: ['e_w2_s4'] },
    ],
    waterZones: [
      {
        id: 'w9_north_sea',
        label: 'North Moat Channel',
        shape: { kind: 'rect', x: 180, y: 16, width: 630, height: 74 },
      },
      {
        id: 'w9_south_sea',
        label: 'South Moat Channel',
        shape: { kind: 'rect', x: 180, y: 530, width: 630, height: 74 },
      },
      {
        id: 'w9_nw_lagoon',
        label: 'NW Inner Lagoon',
        shape: { kind: 'circle', x: 268, y: 212, radius: 46 },
      },
      {
        id: 'w9_sw_lagoon',
        label: 'SW Inner Lagoon',
        shape: { kind: 'circle', x: 268, y: 408, radius: 46 },
      },
      {
        id: 'w9_ne_lagoon',
        label: 'NE Inner Lagoon',
        shape: { kind: 'circle', x: 726, y: 212, radius: 46 },
      },
      {
        id: 'w9_se_lagoon',
        label: 'SE Inner Lagoon',
        shape: { kind: 'circle', x: 726, y: 408, radius: 46 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_9_beacon_c',
        kind: 'tall',
        label: 'Island Beacon',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 495, y: 310, radius: 26 },
      },
      {
        id: 'obs_9_pillar_w',
        kind: 'tall',
        label: 'Seawall Tower',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 74, y: 202, width: 38, height: 40 },
      },
      {
        id: 'obs_9_crates_c',
        kind: 'low',
        label: 'Munitions Drop',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 472, y: 224, width: 46, height: 28 },
      },
      {
        id: 'obs_9_crates_w',
        kind: 'low',
        label: 'Tidal Debris',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 74, y: 382, width: 38, height: 40 },
      },
    ],
    challenges: {
      normalClearLabel: 'Clear Split Archipelago on Normal',
      perfectHpLabel: 'Clear with 100% Base HP intact',
      speedParSeconds: 185,
      speedClearLabel: 'Speed Clear under 3:05',
      hardcoreLabel: 'Clear on Hardcore Mode (+HP, +Speed, +Swarm)',
      endlessBiomassThreshold: 21500,
      endlessLabel: 'Endless: Harvest 21,500 Biomass',
    },
    waves: buildTacticalSectorWaves({
      tier: 6,
      finalBoss: 'boss_siege_walker',
      hazmatBias: 1.2,
      armorBias: 1.15,
      waveNames: [
        'Causeway Crossing',
        'High-Tide Rush',
        'Island Siege',
        'Amphibious Swarm',
        'Bridgehead Phalanx',
        'Submerged Monsoon',
        'Archipelago Overload',
        'Boss: Abyssal Siege-Walker',
      ],
    }),
  },

  // =========================================================================
  // SECTOR 10: BLACK SITE ZERO (4-lane gauntlet — Final Combined-Arms Test)
  // =========================================================================
  {
    id: 'lvl_10',
    index: 9,
    name: 'Black Site Zero',
    subtitle:
      'Final 4-lane containment gauntlet combining tight cover, coolant moats, and intersecting routes.',
    plannedTheme: 'Sub-Zero Reactor',
    laneCount: 4,
    difficultyLabel: 'Omega',
    startingCash: 400,
    enemyHpMultiplier: 1.85,
    enemySpeedMultiplier: 1.2,
    killRewardMultiplier: 0.9,
    waveClearBonus: 68,
    waveHpScalePerWave: 0.28,
    waveSpeedScalePerWave: 0.032,
    baseHp: 14,
    nodes: [
      { id: 'S0', x: 54, y: 108, kind: 'spawn' },
      { id: 'S1', x: 54, y: 512, kind: 'spawn' },
      { id: 'S2', x: 370, y: 48, kind: 'spawn' },
      { id: 'S3', x: 370, y: 572, kind: 'spawn' },
      { id: 'W0', x: 185, y: 165, kind: 'junction' },
      { id: 'W1', x: 185, y: 455, kind: 'junction' },
      { id: 'M0', x: 370, y: 165, kind: 'junction' },
      { id: 'M1', x: 370, y: 310, kind: 'junction' },
      { id: 'M2', x: 370, y: 455, kind: 'junction' },
      { id: 'K0', x: 585, y: 130, kind: 'junction' },
      { id: 'K1', x: 585, y: 310, kind: 'junction' },
      { id: 'K2', x: 585, y: 490, kind: 'junction' },
      { id: 'E0', x: 795, y: 175, kind: 'junction' },
      { id: 'E1', x: 795, y: 445, kind: 'junction' },
      { id: 'BASE', x: 942, y: 310, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_w0', from: 'S0', to: 'W0' },
      { id: 'e_s1_w1', from: 'S1', to: 'W1' },
      { id: 'e_s2_m0', from: 'S2', to: 'M0' },
      { id: 'e_s3_m2', from: 'S3', to: 'M2' },
      { id: 'e_w0_w1', from: 'W0', to: 'W1' },
      { id: 'e_w0_m0', from: 'W0', to: 'M0' },
      { id: 'e_w0_m1', from: 'W0', to: 'M1' },
      { id: 'e_w1_m1', from: 'W1', to: 'M1' },
      { id: 'e_w1_m2', from: 'W1', to: 'M2' },
      { id: 'e_m0_m1', from: 'M0', to: 'M1' },
      { id: 'e_m1_m2', from: 'M1', to: 'M2' },
      // Intersecting Containment Grid
      { id: 'e_m0_k0', from: 'M0', to: 'K0' },
      { id: 'e_m0_k1', from: 'M0', to: 'K1' },
      { id: 'e_m1_k1', from: 'M1', to: 'K1' },
      { id: 'e_m2_k1', from: 'M2', to: 'K1' },
      { id: 'e_m2_k2', from: 'M2', to: 'K2' },
      { id: 'e_k0_k1', from: 'K0', to: 'K1' },
      { id: 'e_k1_k2', from: 'K1', to: 'K2' },
      // Reactor Core Ring
      { id: 'e_k0_e0', from: 'K0', to: 'E0' },
      { id: 'e_k1_e0', from: 'K1', to: 'E0' },
      { id: 'e_k1_e1', from: 'K1', to: 'E1' },
      { id: 'e_k2_e1', from: 'K2', to: 'E1' },
      { id: 'e_e0_e1', from: 'E0', to: 'E1' },
      { id: 'e_e0_base', from: 'E0', to: 'BASE' },
      { id: 'e_e1_base', from: 'E1', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 477.5, y: 147.5, blocksEdges: ['e_m0_k0'] },
      { id: 'b2', x: 477.5, y: 310, blocksEdges: ['e_m1_k1'] },
      { id: 'b3', x: 477.5, y: 472.5, blocksEdges: ['e_m2_k2'] },
      { id: 'b4', x: 690, y: 242.5, blocksEdges: ['e_k1_e0'] },
    ],
    waterZones: [
      {
        id: 'w10_west_moat',
        label: 'West Coolant Trench',
        shape: { kind: 'rect', x: 46, y: 242, width: 92, height: 136 },
      },
      {
        id: 'w10_ne_moat',
        label: 'North Coolant Basin',
        shape: { kind: 'rect', x: 645, y: 22, width: 155, height: 68 },
      },
      {
        id: 'w10_se_moat',
        label: 'South Coolant Basin',
        shape: { kind: 'rect', x: 645, y: 530, width: 155, height: 68 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_10_reactor_n',
        kind: 'tall',
        label: 'Vault Shield N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 242, y: 36, width: 64, height: 52 },
      },
      {
        id: 'obs_10_reactor_s',
        kind: 'tall',
        label: 'Vault Shield S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 242, y: 532, width: 64, height: 52 },
      },
      {
        id: 'obs_10_baffle_n',
        kind: 'tall',
        label: 'Cryo Baffle N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 454, y: 38, width: 68, height: 42 },
      },
      {
        id: 'obs_10_baffle_s',
        kind: 'tall',
        label: 'Cryo Baffle S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 454, y: 540, width: 68, height: 42 },
      },
      {
        id: 'obs_10_core_pillar',
        kind: 'tall',
        label: 'Reactor Column',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 702, y: 310, radius: 24 },
      },
      {
        id: 'obs_10_debris_w',
        kind: 'low',
        label: 'Blast Debris',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'circle', x: 274, y: 310, radius: 20 },
      },
      {
        id: 'obs_10_crates_e',
        kind: 'low',
        label: 'Reactor Crates',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 874, y: 78, width: 54, height: 34 },
      },
    ],
    challenges: {
      normalClearLabel: 'Clear Black Site Zero on Normal',
      perfectHpLabel: 'Clear with 100% Base HP intact',
      speedParSeconds: 215,
      speedClearLabel: 'Speed Clear under 3:35',
      hardcoreLabel: 'Clear on Hardcore Mode (+HP, +Speed, +Swarm)',
      endlessBiomassThreshold: 25000,
      endlessLabel: 'Endless: Harvest 25,000 Biomass',
    },
    waves: buildTacticalSectorWaves({
      tier: 7,
      waveCount: 9,
      finalBoss: 'boss_siege_walker',
      secondaryBoss: 'boss_juggernaut',
      swarmBias: 1.2,
      armorBias: 1.2,
      hazmatBias: 1.2,
      waveNames: [
        'Zero-Hour Breach',
        'Cryo-Vault Rush',
        'Containment Failure',
        'Multi-Vector Phalanx',
        'Mid-Boss: Breach Commander',
        'Sub-Zero Stampede',
        'Bio-Reactor Overload',
        'Omega Saturation',
        'Final Boss: Dual Containment Breach',
      ],
    }),
  },
];

export const LEVEL_BY_ID: Record<string, LevelDef> = Object.fromEntries(
  LEVEL_DEFS.map((l) => [l.id, l])
);

export const PLAYABLE_BIOME_ID = 'testing-grounds';

/**
 * Stage 1 Biome Map Packs for the 3-stage Play selector (Biome -> Level -> Game Mode).
 * "Testing Grounds" holds all 10 playable tactical sectors; the remaining 10 biomes
 * are displayed as locked Coming Soon packs.
 */
export const BIOME_PACKS: readonly BiomePackDef[] = [
  {
    id: PLAYABLE_BIOME_ID,
    name: 'Testing Grounds',
    description:
      '10 tactical proving-ground sectors built for combined-arms playtesting.',
    playable: true,
    levelIds: LEVEL_DEFS.map((l) => l.id),
  },
  ...LEVEL_DEFS.map((l) => ({
    id: `biome-${l.id}`,
    name: l.plannedTheme,
    description: 'Upcoming biome map pack.',
    playable: false,
    levelIds: [] as string[],
  })),
];
