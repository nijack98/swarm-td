import { ENEMY_BY_ID, computeEnemyThreatPoints } from './enemies';
import {
  BiomePackDef,
  EnemyArchetype,
  GameMode,
  LevelDef,
  WaveDef,
  WaveGroup,
} from './types';

export interface WaveThreatBudget {
  totalTP: number;
  totalBounty: number;
  totalBiomass: number;
  bountyPerTP: number;
  biomassPerTP: number;
}

/**
 * Computes total Threat Points (TP) and economy ratios anchored to `shambler = 1.0 TP`.
 */
export function computeWaveThreatBudget(wave: Pick<WaveDef, 'groups'>): WaveThreatBudget {
  let totalTP = 0;
  let totalBounty = 0;
  let totalBiomass = 0;
  for (const g of wave.groups) {
    const def = ENEMY_BY_ID[g.enemyType];
    if (!def || g.count <= 0) continue;
    totalTP += computeEnemyThreatPoints(def) * g.count;
    totalBounty += def.bounty * g.count;
    totalBiomass += def.biomassValue * g.count;
  }
  const safeTP = Math.max(0.0001, totalTP);
  return {
    totalTP: Number(totalTP.toFixed(1)),
    totalBounty: Number(totalBounty.toFixed(1)),
    totalBiomass: Math.round(totalBiomass),
    bountyPerTP: Number((totalBounty / safeTP).toFixed(2)),
    biomassPerTP: Number((totalBiomass / safeTP).toFixed(2)),
  };
}

/**
 * Swaps a fraction (0..1) of `targetEnemyType` groups with `replacementEnemyType`
 * on a 1-for-1 Threat Point (TP) basis while preserving untouched groups and wave pacing.
 */
export function swapWaveGroupByTP(
  groups: readonly WaveGroup[],
  targetEnemyType: EnemyArchetype,
  replacementEnemyType: EnemyArchetype,
  replaceFraction = 1
): WaveGroup[] {
  const frac = Math.max(0, Math.min(1, replaceFraction));
  if (frac <= 0 || targetEnemyType === replacementEnemyType) {
    return groups.map((g) => ({ ...g }));
  }
  const targetDef = ENEMY_BY_ID[targetEnemyType];
  const replDef = ENEMY_BY_ID[replacementEnemyType];
  if (!targetDef || !replDef) return groups.map((g) => ({ ...g }));

  const targetTP = computeEnemyThreatPoints(targetDef);
  const replTP = Math.max(0.1, computeEnemyThreatPoints(replDef));
  const out: WaveGroup[] = [];

  for (const g of groups) {
    if (g.enemyType !== targetEnemyType || g.count <= 0) {
      out.push({ ...g });
      continue;
    }
    const swapCount = Math.round(g.count * frac);
    const keepCount = Math.max(0, g.count - swapCount);
    if (keepCount > 0) {
      out.push({ ...g, count: keepCount });
    }
    if (swapCount > 0) {
      const removedTP = swapCount * targetTP;
      const newCount = Math.max(1, Math.round(removedTP / replTP));
      const scaledInterval = Math.max(
        0.04,
        Number(((g.spawnInterval * swapCount) / newCount).toFixed(3))
      );
      out.push({
        enemyType: replacementEnemyType,
        count: newCount,
        spawnInterval: scaledInterval,
        delay: (g.delay ?? 0) + (keepCount > 0 ? 0.5 : 0),
      });
    }
  }
  return out;
}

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

const ENDLESS_STANDARD_MILESTONE_BOSSES: readonly EnemyArchetype[] = [
  'boss_plague_vat',
  'boss_kraken_hull',
  'boss_sapper_king',
  'boss_blitz_train',
  'boss_iron_wall',
  'boss_split_hydra',
] as const;

/**
 * Selects the Endless milestone Boss for multiple-of-5 waves:
 * - Major Apex milestones (`waveNumber >= 20 && (waveNumber % 15 === 0 || waveNumber % 20 === 0)`):
 *   spawns the 3-phase `'boss_blacksite_sovereign'`.
 * - All other `waveNumber % 5 === 0` waves: cycles late-sector bosses (`S-04`..`S-09`) without skipping.
 * Never emits retired legacy IDs or `isSubBoss` IDs.
 */
export function pickEndlessMilestoneBoss(waveNumber: number): EnemyArchetype {
  const safeWave = Math.max(5, Math.floor(waveNumber));
  if (safeWave >= 20 && (safeWave % 15 === 0 || safeWave % 20 === 0)) {
    return 'boss_blacksite_sovereign';
  }
  let nonApexIdx = 0;
  for (let w = 5; w < safeWave && w <= 600; w += 5) {
    if (!(w >= 20 && (w % 15 === 0 || w % 20 === 0))) {
      nonApexIdx++;
    }
  }
  return (
    ENDLESS_STANDARD_MILESTONE_BOSSES[
      nonApexIdx % ENDLESS_STANDARD_MILESTONE_BOSSES.length
    ] ?? 'boss_plague_vat'
  );
}

/**
 * Generates an escalating procedural wave for Endless Mode once a run advances
 * beyond the level's authored wave list.
 * Mixes all 6 military zombie archetypes in escalating densities, weaves in
 * Escalation specialists from overflow 2+, and spawns scaled Boss waves every 5 waves.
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
  const bossType: EnemyArchetype = pickEndlessMilestoneBoss(waveNumber);
  const bossCount = isBossWave
    ? bossType === 'boss_blacksite_sovereign'
      ? Math.min(2, 1 + Math.floor(overflow / 15))
      : Math.min(6, 1 + Math.floor(overflow / 5))
    : 0;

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

  // Weave Escalation specialists into Endless Mode from overflow wave 2+
  if (overflow >= 2) {
    const specialistCycle: readonly EnemyArchetype[] = [
      'signal_jammer',
      'tunnel_burrower',
      'brood_carrier',
      'siphon_leech',
      'reactive_breacher',
    ];
    const specType = specialistCycle[(overflow - 2) % specialistCycle.length];
    const specCount =
      specType === 'reactive_breacher'
        ? Math.min(18, 2 + Math.floor(overflow / 3))
        : Math.min(28, 4 + Math.floor(overflow / 2));
    groups.push({
      enemyType: specType,
      count: specCount,
      spawnInterval: specType === 'reactive_breacher' ? 0.95 : 0.48,
      delay: 2.8,
    });
  }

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
 * Smooth Hardcore Sector 10 TTK adjustment (`v0.12.4-alpha`):
 * - Wave 10 (index 9): 0.72x (-28% HP, fixes -30.2% clear margin)
 * - Wave 20 (index 19): 0.88x (-12% HP, fixes -9.5% clear margin)
 */
export function getHardcoreSector10HpFactor(
  levelId: string,
  mode: GameMode,
  waveIndex: number
): number {
  if (mode !== 'hardcore' || levelId !== 'lvl_10') return 1.0;
  const t = Math.max(0, Math.min(1, (waveIndex - 9) / 10));
  return 0.72 + t * (0.88 - 0.72);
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

  const hcSector10Factor = getHardcoreSector10HpFactor(level.id, mode, waveIndex);
  const hpMult =
    level.enemyHpMultiplier *
    waveHpStep *
    endlessHpBoost *
    (waveDef?.hpMultiplier ?? 1.0) *
    modeMult.enemyHpMult *
    hcSector10Factor;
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
    (waveDef?.armorBonus ?? 0) +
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
export function buildTacticalSectorWaves(config: {
  tier: number; // 1..7 for Sectors 4..10
  finalBoss: EnemyArchetype;
  midBoss?: EnemyArchetype;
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
          count: Math.min(440, Math.round((120 + i * 40) * sBias * (1 + t * 0.06))),
          spawnInterval: Math.max(0.02, 0.056 / density),
          delay: 0,
        },
        {
          enemyType: 'sprinter',
          count: Math.min(165, Math.round((45 + i * 18) * sBias * (1 + t * 0.05))),
          spawnInterval: Math.max(0.038, 0.1 / density),
          delay: 0.9,
        },
        {
          enemyType: 'hazmat',
          count: Math.min(100, Math.round((22 + i * 9) * hBias * (1 + t * 0.06))),
          spawnInterval: Math.max(0.085, 0.21 / density),
          delay: 1.3,
        },
        {
          enemyType: 'riot_shielder',
          count: Math.min(46, Math.round((14 + i * 5) * aBias * (1 + t * 0.05))),
          spawnInterval: Math.max(0.16, 0.36 / density),
          delay: 1.7,
        },
        {
          enemyType: 'armored_brute',
          count: Math.min(42, Math.round((12 + i * 4) * aBias * (1 + t * 0.05))),
          spawnInterval: Math.max(0.18, 0.38 / density),
          delay: 2.1,
        },
        {
          enemyType: 'field_medic',
          count: Math.min(20, Math.round((7 + i * 2) * (1 + t * 0.04))),
          spawnInterval: Math.max(0.32, 0.68 / density),
          delay: 2.5,
        }
      );
      if (isMidBoss) {
        groups.push({
          enemyType: config.midBoss ?? 'boss_iron_wall',
          count: 1,
          spawnInterval: 1.0,
          delay: 3.2,
        });
      }
    } else {
      // Final Boss wave (synergy-proof Heavy_Metal wall scaling)
      groups.push(
        {
          enemyType: 'shambler',
          count: Math.min(600, Math.round((430 + t * 24) * sBias)),
          spawnInterval: Math.max(0.016, 0.03 / (1 + t * 0.05)),
          delay: 0,
        },
        {
          enemyType: 'sprinter',
          count: Math.min(220, Math.round((165 + t * 10) * sBias)),
          spawnInterval: Math.max(0.032, 0.062 / (1 + t * 0.05)),
          delay: 1.0,
        },
        {
          enemyType: 'hazmat',
          count: Math.min(130, Math.round((90 + t * 7) * hBias)),
          spawnInterval: Math.max(0.072, 0.13 / (1 + t * 0.05)),
          delay: 1.4,
        },
        {
          enemyType: 'riot_shielder',
          count: Math.min(62, Math.round((42 + t * 3) * aBias)),
          spawnInterval: Math.max(0.15, 0.26 / (1 + t * 0.05)),
          delay: 1.9,
        },
        {
          enemyType: 'armored_brute',
          count: Math.min(58, Math.round((38 + t * 3) * aBias)),
          spawnInterval: Math.max(0.16, 0.28 / (1 + t * 0.05)),
          delay: 2.3,
        },
        {
          enemyType: 'field_medic',
          count: Math.min(26, Math.round(18 + t * 1.5)),
          spawnInterval: Math.max(0.3, 0.52 / (1 + t * 0.04)),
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
      earlyBonus: 30 + i * 10 + t * 4,
      hpMultiplier: isFinal ? Number((1.78 + (t - 1) * 0.01).toFixed(2)) : 1.0,
      armorBonus: isFinal
        ? Number((0.1 + Math.floor((t - 1) / 2) * 0.01).toFixed(2))
        : 0,
      waveClearBonus: 45 + i * 6 + t * 3,
      groups,
    });
  }

  return waves;
}

/**
 * 10 Playable Tactical Sectors inside "Testing Grounds" with varied arena sizes
 * (Small 840x540 / 900x560, Medium 1040x640, Large 1360x840), a natural difficulty
 * curve across Blocking Freedom (High -> Mixed -> Low) and Multi-Lane Pressure,
 * Bloons-style free placement terrain, Water Zones, Low & Tall Obstacles (LOS),
 * fixed Hard Maze Barricade Slots (#), and centralized per-level tuning knobs.
 */
export const LEVEL_DEFS: LevelDef[] = [
  // =========================================================================
  // SECTOR 1: TWIN CAUSEWAY (Small 840x540 — 2 Lanes, High Blocking Freedom)
  // =========================================================================
  {
    id: 'lvl_1',
    index: 0,
    name: 'Twin Causeway',
    subtitle:
      'Small 2-lane proving arena with dense crossfire; all 3 corridors can be barricaded to learn horde redirection.',
    plannedTheme: 'Industrial Bridgehead',
    mapSize: 'small',
    mapSizeLabel: 'Small',
    mapWidth: 840,
    mapHeight: 540,
    blockingFreedom: 'high',
    blockingFreedomLabel: 'High (All 3 corridors blockable)',
    laneCount: 2,
    difficultyLabel: 'Small · Onboarding',
    startingCash: 285,
    enemyHpMultiplier: 0.96,
    enemySpeedMultiplier: 0.92,
    killRewardMultiplier: 1.05,
    waveClearBonus: 35,
    waveHpScalePerWave: 0.19,
    waveSpeedScalePerWave: 0.018,
    baseHp: 20,
    nodes: [
      { id: 'S0', x: 48, y: 128, kind: 'spawn' },
      { id: 'S1', x: 48, y: 412, kind: 'spawn' },
      { id: 'W1', x: 184, y: 152, kind: 'junction' },
      { id: 'W2', x: 184, y: 388, kind: 'junction' },
      { id: 'U1', x: 428, y: 86, kind: 'junction' },
      { id: 'C1', x: 328, y: 270, kind: 'junction' },
      { id: 'C2', x: 512, y: 270, kind: 'junction' },
      { id: 'L1', x: 428, y: 454, kind: 'junction' },
      { id: 'E1', x: 664, y: 158, kind: 'junction' },
      { id: 'E2', x: 664, y: 382, kind: 'junction' },
      { id: 'BASE', x: 786, y: 270, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_w1', from: 'S0', to: 'W1' },
      { id: 'e_s1_w2', from: 'S1', to: 'W2' },
      { id: 'e_w1_w2', from: 'W1', to: 'W2' },
      // Upper corridor (Barricade b1 seals e_w1_u1 & e_u1_e1)
      { id: 'e_w1_u1', from: 'W1', to: 'U1' },
      { id: 'e_u1_e1', from: 'U1', to: 'E1' },
      // Center viaduct (Barricade b2 seals e_c1_c2)
      { id: 'e_w1_c1', from: 'W1', to: 'C1' },
      { id: 'e_w2_c1', from: 'W2', to: 'C1' },
      { id: 'e_c1_c2', from: 'C1', to: 'C2' },
      { id: 'e_c2_e1', from: 'C2', to: 'E1' },
      { id: 'e_c2_e2', from: 'C2', to: 'E2' },
      // Lower corridor (Barricade b3 seals e_w2_l1 & e_l1_e2)
      { id: 'e_w2_l1', from: 'W2', to: 'L1' },
      { id: 'e_l1_e2', from: 'L1', to: 'E2' },
      // Base entry
      { id: 'e_e1_base', from: 'E1', to: 'BASE' },
      { id: 'e_e2_base', from: 'E2', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 428, y: 86, blocksEdges: ['e_w1_u1', 'e_u1_e1'] },
      { id: 'b2', x: 420, y: 270, blocksEdges: ['e_c1_c2'] },
      { id: 'b3', x: 428, y: 454, blocksEdges: ['e_w2_l1', 'e_l1_e2'] },
    ],
    waterZones: [
      {
        id: 'w1_central_lagoon',
        label: 'Cooling Lagoon',
        shape: { kind: 'rect', x: 356, y: 142, width: 132, height: 74 },
      },
      {
        id: 'w1_west_basin',
        label: 'West Sump',
        shape: { kind: 'circle', x: 108, y: 270, radius: 44 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_1_bulkhead_c',
        kind: 'tall',
        label: 'Concrete Bulkhead',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 392, y: 340, width: 56, height: 38 },
      },
      {
        id: 'obs_1_tower_e',
        kind: 'tall',
        label: 'Control Pylon',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 640, y: 270, radius: 22 },
      },
      {
        id: 'obs_1_crates_nw',
        kind: 'low',
        label: 'Supply Crates',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 222, y: 40, width: 50, height: 30 },
      },
      {
        id: 'obs_1_rubble_sw',
        kind: 'low',
        label: 'Rubble Mound',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 222, y: 470, width: 50, height: 30 },
      },
      {
        id: 'obs_1_crater_se',
        kind: 'low',
        label: 'Blast Crater',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'circle', x: 742, y: 466, radius: 22 },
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
        killRewardMultiplier: 1.08,
        waveClearBonus: 40,
        groups: [{ enemyType: 'shambler', count: 24, spawnInterval: 0.34, delay: 0 }],
      },
      {
        waveNumber: 2,
        label: 'Twin Flanking',
        earlyBonus: 30,
        hpMultiplier: 0.78,
        killRewardMultiplier: 1.04,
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
        killRewardMultiplier: 1.0,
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
        hpMultiplier: 1.0,
        waveClearBonus: 50,
        groups: [
          { enemyType: 'armored_brute', count: 12, spawnInterval: 0.7, delay: 0 },
          { enemyType: 'shambler', count: 116, spawnInterval: 0.085, delay: 1.5 },
        ],
      },
      {
        waveNumber: 6,
        label: 'Tidal Wave',
        earlyBonus: 55,
        hpMultiplier: 1.08,
        waveClearBonus: 55,
        groups: [
          { enemyType: 'shambler', count: 205, spawnInterval: 0.056, delay: 0 },
          { enemyType: 'armored_brute', count: 18, spawnInterval: 0.56, delay: 1.7 },
          { enemyType: 'sprinter', count: 56, spawnInterval: 0.115, delay: 3.6 },
        ],
      },
      {
        waveNumber: 7,
        label: 'Iron Phalanx',
        earlyBonus: 65,
        hpMultiplier: 1.15,
        waveClearBonus: 60,
        groups: [
          { enemyType: 'armored_brute', count: 28, spawnInterval: 0.44, delay: 0 },
          { enemyType: 'shambler', count: 255, spawnInterval: 0.046, delay: 1.0 },
          { enemyType: 'sprinter', count: 74, spawnInterval: 0.09, delay: 2.6 },
        ],
      },
      {
        waveNumber: 8,
        label: 'Boss: Ironclad Ram',
        earlyBonus: 70,
        hpMultiplier: 1.75,
        armorBonus: 0.08,
        waveClearBonus: 75,
        groups: [
          { enemyType: 'shambler', count: 340, spawnInterval: 0.034, delay: 0 },
          { enemyType: 'sprinter', count: 115, spawnInterval: 0.07, delay: 1.0 },
          { enemyType: 'hazmat', count: 24, spawnInterval: 0.28, delay: 1.4 },
          { enemyType: 'armored_brute', count: 26, spawnInterval: 0.42, delay: 1.8 },
          { enemyType: 'field_medic', count: 6, spawnInterval: 1.1, delay: 2.4 },
          { enemyType: 'boss_ironclad_ram', count: 1, spawnInterval: 1.0, delay: 3.8 },
        ],
      },
    ],
  },

  // =========================================================================
  // SECTOR 2: TRI-SECTOR JUNCTION (Small 900x560 — 3 Lanes, High Freedom)
  // =========================================================================
  {
    id: 'lvl_2',
    index: 1,
    name: 'Tri-Sector Junction',
    subtitle:
      'Small 3-lane plaza converging on a central diamond with generous blocking spots for kill-box funneling.',
    plannedTheme: 'Flooded Dockyards',
    mapSize: 'small',
    mapSizeLabel: 'Small',
    mapWidth: 900,
    mapHeight: 560,
    blockingFreedom: 'high',
    blockingFreedomLabel: 'High (All 4 junction lanes blockable)',
    laneCount: 3,
    difficultyLabel: 'Small · Recruit',
    startingCash: 300,
    enemyHpMultiplier: 1.0,
    enemySpeedMultiplier: 1.0,
    killRewardMultiplier: 1.0,
    waveClearBonus: 40,
    waveHpScalePerWave: 0.2,
    waveSpeedScalePerWave: 0.022,
    baseHp: 18,
    nodes: [
      { id: 'S0', x: 48, y: 96, kind: 'spawn' },
      { id: 'S1', x: 48, y: 280, kind: 'spawn' },
      { id: 'S2', x: 48, y: 464, kind: 'spawn' },
      { id: 'W0', x: 178, y: 96, kind: 'junction' },
      { id: 'W1', x: 178, y: 280, kind: 'junction' },
      { id: 'W2', x: 178, y: 464, kind: 'junction' },
      { id: 'N1', x: 450, y: 78, kind: 'junction' },
      { id: 'PW', x: 328, y: 280, kind: 'junction' },
      { id: 'PN', x: 450, y: 192, kind: 'junction' },
      { id: 'PS', x: 450, y: 368, kind: 'junction' },
      { id: 'PE', x: 572, y: 280, kind: 'junction' },
      { id: 'S4', x: 450, y: 482, kind: 'junction' },
      { id: 'E1', x: 718, y: 158, kind: 'junction' },
      { id: 'E2', x: 718, y: 402, kind: 'junction' },
      { id: 'BASE', x: 846, y: 280, kind: 'base' },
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
      { id: 'b1', x: 450, y: 78, blocksEdges: ['e_w0_n1', 'e_n1_e1'] },
      { id: 'b2', x: 450, y: 192, blocksEdges: ['e_pw_pn', 'e_pn_pe'] },
      { id: 'b3', x: 450, y: 368, blocksEdges: ['e_pw_ps', 'e_ps_pe'] },
      { id: 'b4', x: 450, y: 482, blocksEdges: ['e_w2_s4', 'e_s4_e2'] },
    ],
    waterZones: [
      {
        id: 'w2_west_lagoon_n',
        label: 'North Dock Slip',
        shape: { kind: 'circle', x: 106, y: 188, radius: 42 },
      },
      {
        id: 'w2_west_lagoon_s',
        label: 'South Dock Slip',
        shape: { kind: 'circle', x: 106, y: 372, radius: 42 },
      },
      {
        id: 'w2_east_basin_n',
        label: 'Northeast Basin',
        shape: { kind: 'rect', x: 552, y: 16, width: 146, height: 60 },
      },
      {
        id: 'w2_east_basin_s',
        label: 'Southeast Basin',
        shape: { kind: 'rect', x: 552, y: 484, width: 146, height: 60 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_2_plaza_n',
        kind: 'tall',
        label: 'North Wharf Wall',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 318, y: 132, width: 46, height: 30 },
      },
      {
        id: 'obs_2_plaza_s',
        kind: 'tall',
        label: 'South Wharf Wall',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 318, y: 398, width: 46, height: 30 },
      },
      {
        id: 'obs_2_east_bunker',
        kind: 'tall',
        label: 'Harbor Pillar',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 706, y: 280, radius: 22 },
      },
      {
        id: 'obs_2_crates_ne',
        kind: 'low',
        label: 'Cargo Crates',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 794, y: 56, width: 46, height: 30 },
      },
      {
        id: 'obs_2_crater_se',
        kind: 'low',
        label: 'Impact Crater',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'circle', x: 814, y: 480, radius: 22 },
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
        hpMultiplier: 1.15,
        groups: [
          { enemyType: 'sprinter', count: 160, spawnInterval: 0.055, delay: 0 },
          { enemyType: 'shambler', count: 300, spawnInterval: 0.032, delay: 1.0 },
          { enemyType: 'riot_shielder', count: 26, spawnInterval: 0.34, delay: 2.0 },
          { enemyType: 'field_medic', count: 14, spawnInterval: 0.65, delay: 2.6 },
        ],
      },
      {
        waveNumber: 8,
        label: 'Boss: Hive-Truck',
        earlyBonus: 95,
        hpMultiplier: 1.72,
        armorBonus: 0.09,
        groups: [
          { enemyType: 'shambler', count: 380, spawnInterval: 0.028, delay: 0 },
          { enemyType: 'sprinter', count: 120, spawnInterval: 0.068, delay: 0.8 },
          { enemyType: 'hazmat', count: 36, spawnInterval: 0.2, delay: 1.2 },
          { enemyType: 'riot_shielder', count: 32, spawnInterval: 0.3, delay: 1.6 },
          { enemyType: 'armored_brute', count: 28, spawnInterval: 0.36, delay: 2.1 },
          { enemyType: 'field_medic', count: 14, spawnInterval: 0.64, delay: 2.4 },
          { enemyType: 'boss_hive_truck', count: 1, spawnInterval: 1.0, delay: 3.6 },
        ],
      },
    ],
  },

  // =========================================================================
  // SECTOR 3: QUAD-GRID BASTION (Medium 1040x640 — 4 Corners, High Freedom)
  // =========================================================================
  {
    id: 'lvl_3',
    index: 2,
    name: 'Quad-Grid Bastion',
    subtitle:
      'Medium 4-corner siege around a central core; 6 blocking points let you reroute waves around the perimeter.',
    plannedTheme: 'Overgrown Depot',
    mapSize: 'medium',
    mapSizeLabel: 'Medium',
    mapWidth: 1040,
    mapHeight: 640,
    blockingFreedom: 'high',
    blockingFreedomLabel: 'High (All 4 gates + 2 ring deflectors)',
    laneCount: 4,
    difficultyLabel: 'Medium · Standard',
    startingCash: 310,
    enemyHpMultiplier: 1.18,
    enemySpeedMultiplier: 1.08,
    killRewardMultiplier: 0.94,
    waveClearBonus: 45,
    waveHpScalePerWave: 0.24,
    waveSpeedScalePerWave: 0.028,
    baseHp: 15,
    nodes: [
      { id: 'S0', x: 66, y: 68, kind: 'spawn' },
      { id: 'S1', x: 66, y: 572, kind: 'spawn' },
      { id: 'S2', x: 974, y: 68, kind: 'spawn' },
      { id: 'S3', x: 974, y: 572, kind: 'spawn' },
      { id: 'W1', x: 198, y: 122, kind: 'junction' },
      { id: 'W2', x: 198, y: 518, kind: 'junction' },
      { id: 'E1', x: 842, y: 122, kind: 'junction' },
      { id: 'E2', x: 842, y: 518, kind: 'junction' },
      { id: 'N0', x: 520, y: 96, kind: 'junction' },
      { id: 'S4', x: 520, y: 544, kind: 'junction' },
      { id: 'WL', x: 198, y: 320, kind: 'junction' },
      { id: 'ER', x: 842, y: 320, kind: 'junction' },
      { id: 'IN_N', x: 520, y: 198, kind: 'junction' },
      { id: 'IN_S', x: 520, y: 442, kind: 'junction' },
      { id: 'IN_W', x: 358, y: 320, kind: 'junction' },
      { id: 'IN_E', x: 682, y: 320, kind: 'junction' },
      { id: 'BASE', x: 520, y: 320, kind: 'base' },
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
      { id: 'b1', x: 520, y: 147, blocksEdges: ['e_n0_inn'] },
      { id: 'b2', x: 520, y: 493, blocksEdges: ['e_s4_ins'] },
      { id: 'b3', x: 278, y: 320, blocksEdges: ['e_wl_inw'] },
      { id: 'b4', x: 762, y: 320, blocksEdges: ['e_er_ine'] },
      { id: 'b5', x: 198, y: 221, blocksEdges: ['e_w1_wl'] },
      { id: 'b6', x: 842, y: 419, blocksEdges: ['e_e2_er'] },
    ],
    waterZones: [
      {
        id: 'w3_nw_sump',
        label: 'NW Drainage Sump',
        shape: { kind: 'rect', x: 250, y: 164, width: 92, height: 96 },
      },
      {
        id: 'w3_se_sump',
        label: 'SE Drainage Sump',
        shape: { kind: 'rect', x: 698, y: 380, width: 92, height: 96 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_3_bunker_nw',
        kind: 'tall',
        label: 'Central Bunker NW',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 390, y: 180, width: 56, height: 48 },
      },
      {
        id: 'obs_3_bunker_ne',
        kind: 'tall',
        label: 'Central Bunker NE',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 594, y: 180, width: 56, height: 48 },
      },
      {
        id: 'obs_3_bunker_sw',
        kind: 'tall',
        label: 'Central Bunker SW',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 390, y: 412, width: 56, height: 48 },
      },
      {
        id: 'obs_3_bunker_se',
        kind: 'tall',
        label: 'Central Bunker SE',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 594, y: 412, width: 56, height: 48 },
      },
      {
        id: 'obs_3_crates_w',
        kind: 'low',
        label: 'Depot Crates W',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 64, y: 296, width: 48, height: 48 },
      },
      {
        id: 'obs_3_crates_e',
        kind: 'low',
        label: 'Depot Crates E',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 928, y: 296, width: 48, height: 48 },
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
        label: 'Boss: Signal Jammer',
        earlyBonus: 110,
        hpMultiplier: 1.42,
        armorBonus: 0.1,
        groups: [
          { enemyType: 'shambler', count: 520, spawnInterval: 0.02, delay: 0 },
          { enemyType: 'hazmat', count: 100, spawnInterval: 0.095, delay: 0.9 },
          { enemyType: 'riot_shielder', count: 38, spawnInterval: 0.24, delay: 1.5 },
          { enemyType: 'armored_brute', count: 36, spawnInterval: 0.27, delay: 2.0 },
          { enemyType: 'field_medic', count: 18, spawnInterval: 0.5, delay: 2.4 },
          { enemyType: 'sprinter', count: 180, spawnInterval: 0.048, delay: 2.8 },
          { enemyType: 'boss_signal_jammer', count: 1, spawnInterval: 1.0, delay: 3.6 },
        ],
      },
    ],
  },

  // =========================================================================
  // SECTOR 4: SWITCHBACK TRENCH (Medium 1040x640 — 2 Lanes, Mixed Freedom)
  // =========================================================================
  {
    id: 'lvl_4',
    index: 3,
    name: 'Switchback Trench',
    subtitle:
      'Medium serpentine trenches built for Mortar splash and Pyro burn; key mid-bends are blockable while outer entries stay wide.',
    plannedTheme: 'Ashfall Quarries',
    mapSize: 'medium',
    mapSizeLabel: 'Medium',
    mapWidth: 1040,
    mapHeight: 640,
    blockingFreedom: 'mixed',
    blockingFreedomLabel: 'Mixed (Key bends blockable; outer trenches open)',
    laneCount: 2,
    difficultyLabel: 'Medium · Tactical',
    startingCash: 325,
    enemyHpMultiplier: 1.24,
    enemySpeedMultiplier: 1.08,
    killRewardMultiplier: 0.78,
    waveClearBonus: 48,
    waveHpScalePerWave: 0.23,
    waveSpeedScalePerWave: 0.026,
    baseHp: 16,
    nodes: [
      { id: 'S0', x: 52, y: 112, kind: 'spawn' },
      { id: 'S1', x: 52, y: 528, kind: 'spawn' },
      { id: 'A1', x: 180, y: 112, kind: 'junction' },
      { id: 'A2', x: 180, y: 262, kind: 'junction' },
      { id: 'A3', x: 368, y: 262, kind: 'junction' },
      { id: 'A4', x: 368, y: 108, kind: 'junction' },
      { id: 'A5', x: 590, y: 108, kind: 'junction' },
      { id: 'A6', x: 590, y: 262, kind: 'junction' },
      { id: 'A7', x: 786, y: 262, kind: 'junction' },
      { id: 'A8', x: 786, y: 148, kind: 'junction' },
      { id: 'B1', x: 180, y: 528, kind: 'junction' },
      { id: 'B2', x: 180, y: 378, kind: 'junction' },
      { id: 'B3', x: 368, y: 378, kind: 'junction' },
      { id: 'B4', x: 368, y: 532, kind: 'junction' },
      { id: 'B5', x: 590, y: 532, kind: 'junction' },
      { id: 'B6', x: 590, y: 378, kind: 'junction' },
      { id: 'B7', x: 786, y: 378, kind: 'junction' },
      { id: 'B8', x: 786, y: 492, kind: 'junction' },
      { id: 'BASE', x: 978, y: 320, kind: 'base' },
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
      { id: 'b1', x: 479, y: 108, blocksEdges: ['e_a4_a5'] },
      { id: 'b2', x: 786, y: 205, blocksEdges: ['e_a7_a8'] },
      { id: 'b3', x: 180, y: 320, blocksEdges: ['e_a2_b2'] },
    ],
    waterZones: [
      {
        id: 'w4_north_sump',
        label: 'North Quarry Sump',
        shape: { kind: 'rect', x: 228, y: 120, width: 92, height: 88 },
      },
      {
        id: 'w4_south_sump',
        label: 'South Quarry Sump',
        shape: { kind: 'rect', x: 642, y: 432, width: 92, height: 88 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_4_quarry_n',
        kind: 'tall',
        label: 'Quarry Buttress N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 448, y: 164, width: 60, height: 46 },
      },
      {
        id: 'obs_4_quarry_s',
        kind: 'tall',
        label: 'Quarry Buttress S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 448, y: 430, width: 60, height: 46 },
      },
      {
        id: 'obs_4_crater_w',
        kind: 'low',
        label: 'Blast Pit',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'circle', x: 96, y: 320, radius: 26 },
      },
      {
        id: 'obs_4_crates_e',
        kind: 'low',
        label: 'Quarry Spoil',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 874, y: 50, width: 56, height: 34 },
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
      finalBoss: 'boss_plague_vat',
      swarmBias: 1.15,
      waveNames: [
        'Trench Skirmishers',
        'Hairpin Stampede',
        'Quarry Breachers',
        'Ashfall Swarm',
        'Shielded Column',
        'Thermal Crucible',
        'Saturated Trenches',
        'Boss: Plague Vat',
      ],
    }),
  },

  // =========================================================================
  // SECTOR 5: DRYDOCK CHANNELS (Medium 1040x640 — 3 Lanes, Mixed Freedom)
  // =========================================================================
  {
    id: 'lvl_5',
    index: 4,
    name: 'Drydock Channels',
    subtitle:
      'Medium naval canals built for Gunboat flanks; only 3 canal bridges allow barricades while main crossings stay open.',
    plannedTheme: 'Coastal Drydock',
    mapSize: 'medium',
    mapSizeLabel: 'Medium',
    mapWidth: 1040,
    mapHeight: 640,
    blockingFreedom: 'mixed',
    blockingFreedomLabel: 'Mixed (3 canal bridges; center & east open)',
    laneCount: 3,
    difficultyLabel: 'Medium · Veteran',
    startingCash: 335,
    enemyHpMultiplier: 1.32,
    enemySpeedMultiplier: 1.1,
    killRewardMultiplier: 0.76,
    waveClearBonus: 50,
    waveHpScalePerWave: 0.24,
    waveSpeedScalePerWave: 0.027,
    baseHp: 16,
    nodes: [
      { id: 'S0', x: 52, y: 96, kind: 'spawn' },
      { id: 'S1', x: 52, y: 320, kind: 'spawn' },
      { id: 'S2', x: 52, y: 544, kind: 'spawn' },
      { id: 'W0', x: 184, y: 96, kind: 'junction' },
      { id: 'W1', x: 184, y: 320, kind: 'junction' },
      { id: 'W2', x: 184, y: 544, kind: 'junction' },
      { id: 'M0', x: 520, y: 96, kind: 'junction' },
      { id: 'M1', x: 520, y: 320, kind: 'junction' },
      { id: 'M2', x: 520, y: 544, kind: 'junction' },
      { id: 'E0', x: 848, y: 96, kind: 'junction' },
      { id: 'EC', x: 848, y: 320, kind: 'junction' },
      { id: 'E2', x: 848, y: 544, kind: 'junction' },
      { id: 'BASE', x: 980, y: 320, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_w0', from: 'S0', to: 'W0' },
      { id: 'e_s1_w1', from: 'S1', to: 'W1' },
      { id: 'e_s2_w2', from: 'S2', to: 'W2' },
      { id: 'e_w0_w1', from: 'W0', to: 'W1' },
      { id: 'e_w1_w2', from: 'W1', to: 'W2' },
      // West-to-Mid Canal Bridges (b1 North, b2 South; Center stays open)
      { id: 'e_w0_m0', from: 'W0', to: 'M0' },
      { id: 'e_w1_m1', from: 'W1', to: 'M1' },
      { id: 'e_w2_m2', from: 'W2', to: 'M2' },
      // Mid-Canal Pier Spine
      { id: 'e_m0_m1', from: 'M0', to: 'M1' },
      { id: 'e_m1_m2', from: 'M1', to: 'M2' },
      // Mid-to-East Canal Bridges (b3 Center only; North & South stay open)
      { id: 'e_m0_e0', from: 'M0', to: 'E0' },
      { id: 'e_m1_ec', from: 'M1', to: 'EC' },
      { id: 'e_m2_e2', from: 'M2', to: 'E2' },
      // East Quay Convergence
      { id: 'e_e0_ec', from: 'E0', to: 'EC' },
      { id: 'e_e2_ec', from: 'E2', to: 'EC' },
      { id: 'e_ec_base', from: 'EC', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 352, y: 96, blocksEdges: ['e_w0_m0'] },
      { id: 'b2', x: 352, y: 544, blocksEdges: ['e_w2_m2'] },
      { id: 'b3', x: 684, y: 320, blocksEdges: ['e_m1_ec'] },
    ],
    waterZones: [
      {
        id: 'w5_nw_channel',
        label: 'NW Drydock Canal',
        shape: { kind: 'rect', x: 234, y: 146, width: 236, height: 124 },
      },
      {
        id: 'w5_sw_channel',
        label: 'SW Drydock Canal',
        shape: { kind: 'rect', x: 234, y: 370, width: 236, height: 124 },
      },
      {
        id: 'w5_ne_channel',
        label: 'NE Drydock Canal',
        shape: { kind: 'rect', x: 570, y: 146, width: 228, height: 124 },
      },
      {
        id: 'w5_se_channel',
        label: 'SE Drydock Canal',
        shape: { kind: 'rect', x: 570, y: 370, width: 228, height: 124 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_5_gantry_nw',
        kind: 'tall',
        label: 'Crane Gantry N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 88, y: 180, width: 44, height: 54 },
      },
      {
        id: 'obs_5_gantry_sw',
        kind: 'tall',
        label: 'Crane Gantry S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 88, y: 406, width: 44, height: 54 },
      },
      {
        id: 'obs_5_radar_e',
        kind: 'tall',
        label: 'Harbor Control',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 940, y: 182, radius: 24 },
      },
      {
        id: 'obs_5_bollards_n',
        kind: 'low',
        label: 'Mooring Bollards',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 490, y: 16, width: 60, height: 28 },
      },
      {
        id: 'obs_5_bollards_s',
        kind: 'low',
        label: 'Dockside Crates',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 490, y: 596, width: 60, height: 28 },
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
      finalBoss: 'boss_kraken_hull',
      hazmatBias: 1.15,
      waveNames: [
        'Pier Breach',
        'Causeway Sprint',
        'Dockyard Riot',
        'Floodgate Surge',
        'Armored Convoy',
        'Bio-Spill Assault',
        'Naval Barrage Test',
        'Boss: Kraken-Hull',
      ],
    }),
  },

  // =========================================================================
  // SECTOR 6: BUNKER ALLEY (Medium 1040x640 — 3 Lanes, Mixed Freedom)
  // =========================================================================
  {
    id: 'lvl_6',
    index: 5,
    name: 'Bunker Alley',
    subtitle:
      'Medium urban gauntlet packed with heavy LOS cover pillars and only 2 choke slots, forcing smart close-range sightlines.',
    plannedTheme: 'Ruined Suburbs',
    mapSize: 'medium',
    mapSizeLabel: 'Medium',
    mapWidth: 1040,
    mapHeight: 640,
    blockingFreedom: 'mixed',
    blockingFreedomLabel: 'Mixed (2 outer alley chokes; center open)',
    laneCount: 3,
    difficultyLabel: 'Medium · Veteran',
    startingCash: 345,
    enemyHpMultiplier: 1.4,
    enemySpeedMultiplier: 1.12,
    killRewardMultiplier: 0.74,
    waveClearBonus: 52,
    waveHpScalePerWave: 0.25,
    waveSpeedScalePerWave: 0.028,
    baseHp: 15,
    nodes: [
      { id: 'S0', x: 52, y: 128, kind: 'spawn' },
      { id: 'S1', x: 52, y: 320, kind: 'spawn' },
      { id: 'S2', x: 52, y: 512, kind: 'spawn' },
      { id: 'A0', x: 198, y: 128, kind: 'junction' },
      { id: 'A1', x: 198, y: 320, kind: 'junction' },
      { id: 'A2', x: 198, y: 512, kind: 'junction' },
      { id: 'B0', x: 432, y: 128, kind: 'junction' },
      { id: 'B1', x: 432, y: 320, kind: 'junction' },
      { id: 'B2', x: 432, y: 512, kind: 'junction' },
      { id: 'C0', x: 672, y: 128, kind: 'junction' },
      { id: 'C1', x: 672, y: 320, kind: 'junction' },
      { id: 'C2', x: 672, y: 512, kind: 'junction' },
      { id: 'D0', x: 852, y: 170, kind: 'junction' },
      { id: 'D1', x: 852, y: 320, kind: 'junction' },
      { id: 'D2', x: 852, y: 470, kind: 'junction' },
      { id: 'BASE', x: 980, y: 320, kind: 'base' },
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
      { id: 'b1', x: 552, y: 128, blocksEdges: ['e_b0_c0'] },
      { id: 'b2', x: 552, y: 512, blocksEdges: ['e_b2_c2'] },
    ],
    waterZones: [
      {
        id: 'w6_north_cistern',
        label: 'North Storm Cistern',
        shape: { kind: 'rect', x: 580, y: 18, width: 160, height: 66 },
      },
      {
        id: 'w6_south_cistern',
        label: 'South Storm Cistern',
        shape: { kind: 'rect', x: 580, y: 556, width: 160, height: 66 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_6_bunker_1',
        kind: 'tall',
        label: 'Blockhouse NW',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 268, y: 186, width: 96, height: 76 },
      },
      {
        id: 'obs_6_bunker_2',
        kind: 'tall',
        label: 'Blockhouse SW',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 268, y: 378, width: 96, height: 76 },
      },
      {
        id: 'obs_6_bunker_3',
        kind: 'tall',
        label: 'Central Ruin N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 496, y: 190, width: 112, height: 70 },
      },
      {
        id: 'obs_6_bunker_4',
        kind: 'tall',
        label: 'Central Ruin S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 496, y: 380, width: 112, height: 70 },
      },
      {
        id: 'obs_6_bunker_5',
        kind: 'tall',
        label: 'East Bunker N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 730, y: 202, width: 68, height: 64 },
      },
      {
        id: 'obs_6_bunker_6',
        kind: 'tall',
        label: 'East Bunker S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 730, y: 374, width: 68, height: 64 },
      },
      {
        id: 'obs_6_pillar_w',
        kind: 'tall',
        label: 'Street Pillar',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 122, y: 224, radius: 26 },
      },
      {
        id: 'obs_6_rubble_w',
        kind: 'low',
        label: 'Collapsed Wall',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'circle', x: 122, y: 416, radius: 24 },
      },
      {
        id: 'obs_6_barricade_n',
        kind: 'low',
        label: 'Road Debris',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 396, y: 30, width: 72, height: 34 },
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
      finalBoss: 'boss_sapper_king',
      armorBias: 1.15,
      waveNames: [
        'Alley Incursion',
        'Corner Ambush',
        'Riot Sweep',
        'Close-Quarters Siege',
        'Suburban Swarm',
        'Heavy Blockade',
        'Urban Saturation',
        'Boss: Sapper King',
      ],
    }),
  },

  // =========================================================================
  // SECTOR 7: RAILGUN STRAIGHT (Large 1360x840 — 3 Lanes, Mixed Freedom)
  // =========================================================================
  {
    id: 'lvl_7',
    index: 6,
    name: 'Railgun Straight',
    subtitle:
      'Large sprawling railyard with 920-unit straightaways; wide tracks resist cheap blocking and reward long-range Railgun pierce.',
    plannedTheme: 'Abandoned Rail Yard',
    mapSize: 'large',
    mapSizeLabel: 'Large',
    mapWidth: 1360,
    mapHeight: 840,
    blockingFreedom: 'mixed',
    blockingFreedomLabel: 'Mixed (2 staggered switches; wide lanes open)',
    laneCount: 3,
    difficultyLabel: 'Large · Elite',
    startingCash: 355,
    enemyHpMultiplier: 1.5,
    enemySpeedMultiplier: 1.14,
    killRewardMultiplier: 0.72,
    waveClearBonus: 55,
    waveHpScalePerWave: 0.25,
    waveSpeedScalePerWave: 0.029,
    baseHp: 15,
    nodes: [
      { id: 'S0', x: 58, y: 168, kind: 'spawn' },
      { id: 'S1', x: 58, y: 420, kind: 'spawn' },
      { id: 'S2', x: 58, y: 672, kind: 'spawn' },
      { id: 'W0', x: 200, y: 168, kind: 'junction' },
      { id: 'W1', x: 200, y: 420, kind: 'junction' },
      { id: 'W2', x: 200, y: 672, kind: 'junction' },
      { id: 'M0', x: 660, y: 168, kind: 'junction' },
      { id: 'M1', x: 660, y: 420, kind: 'junction' },
      { id: 'M2', x: 660, y: 672, kind: 'junction' },
      { id: 'E0', x: 1120, y: 168, kind: 'junction' },
      { id: 'E1', x: 1120, y: 420, kind: 'junction' },
      { id: 'E2', x: 1120, y: 672, kind: 'junction' },
      { id: 'BASE', x: 1292, y: 420, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_w0', from: 'S0', to: 'W0' },
      { id: 'e_s1_w1', from: 'S1', to: 'W1' },
      { id: 'e_s2_w2', from: 'S2', to: 'W2' },
      { id: 'e_w0_w1', from: 'W0', to: 'W1' },
      { id: 'e_w1_w2', from: 'W1', to: 'W2' },
      // West-half 460u straightaways
      { id: 'e_w0_m0', from: 'W0', to: 'M0' },
      { id: 'e_w1_m1', from: 'W1', to: 'M1' },
      { id: 'e_w2_m2', from: 'W2', to: 'M2' },
      // Mid-yard switch crossovers
      { id: 'e_m0_m1', from: 'M0', to: 'M1' },
      { id: 'e_m1_m2', from: 'M1', to: 'M2' },
      // East-half 460u straightaways (920u total uninterrupted Railgun lanes)
      { id: 'e_m0_e0', from: 'M0', to: 'E0' },
      { id: 'e_m1_e1', from: 'M1', to: 'E1' },
      { id: 'e_m2_e2', from: 'M2', to: 'E2' },
      // East terminus convergence
      { id: 'e_e0_e1', from: 'E0', to: 'E1' },
      { id: 'e_e2_e1', from: 'E2', to: 'E1' },
      { id: 'e_e0_base', from: 'E0', to: 'BASE' },
      { id: 'e_e1_base', from: 'E1', to: 'BASE' },
      { id: 'e_e2_base', from: 'E2', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 430, y: 168, blocksEdges: ['e_w0_m0'] },
      { id: 'b2', x: 890, y: 672, blocksEdges: ['e_m2_e2'] },
    ],
    waterZones: [
      {
        id: 'w7_north_basin',
        label: 'North Retention Basin',
        shape: { kind: 'rect', x: 750, y: 24, width: 240, height: 86 },
      },
      {
        id: 'w7_south_basin',
        label: 'South Retention Basin',
        shape: { kind: 'rect', x: 750, y: 730, width: 240, height: 86 },
      },
      {
        id: 'w7_mid_pit',
        label: 'Turntable Pit',
        shape: { kind: 'rect', x: 310, y: 252, width: 170, height: 88 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_7_depot_n',
        kind: 'tall',
        label: 'Freight Shed N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 320, y: 30, width: 148, height: 56 },
      },
      {
        id: 'obs_7_depot_s',
        kind: 'tall',
        label: 'Freight Shed S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 320, y: 754, width: 148, height: 56 },
      },
      {
        id: 'obs_7_signal_w',
        kind: 'tall',
        label: 'Signal Tower',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 120, y: 294, radius: 28 },
      },
      {
        id: 'obs_7_ties_n',
        kind: 'low',
        label: 'Rail Ties N',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 830, y: 274, width: 112, height: 38 },
      },
      {
        id: 'obs_7_ties_s',
        kind: 'low',
        label: 'Rail Ties S',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 360, y: 528, width: 112, height: 38 },
      },
    ],
    challenges: {
      normalClearLabel: 'Clear Railgun Straight on Normal',
      perfectHpLabel: 'Clear with 100% Base HP intact',
      speedParSeconds: 195,
      speedClearLabel: 'Speed Clear under 3:15',
      hardcoreLabel: 'Clear on Hardcore Mode (+HP, +Speed, +Swarm)',
      endlessBiomassThreshold: 17000,
      endlessLabel: 'Endless: Harvest 17,000 Biomass',
    },
    waves: buildTacticalSectorWaves({
      tier: 4,
      finalBoss: 'boss_blitz_train',
      armorBias: 1.25,
      waveNames: [
        'Express Vanguard',
        'Switchyard Blitz',
        'Iron Lineup',
        'Armored Freight',
        'Ballistic Corridor',
        'Heavy Stampede',
        'Full-Track Overload',
        'Boss: Blitz-Train',
      ],
    }),
  },

  // =========================================================================
  // SECTOR 8: THE FUNNEL (Large 1360x840 — 4 Spawns, Low Blocking Freedom)
  // =========================================================================
  {
    id: 'lvl_8',
    index: 7,
    name: 'The Funnel',
    subtitle:
      'Large 4-spawn frontline squeezing toward a lethal quarantine throat; outer breaches cannot all be walled off, forcing split defenses.',
    plannedTheme: 'Quarantine Wall',
    mapSize: 'large',
    mapSizeLabel: 'Large',
    mapWidth: 1360,
    mapHeight: 840,
    blockingFreedom: 'low',
    blockingFreedomLabel: 'Low (2 redirect slots; throat & south breach open)',
    laneCount: 4,
    difficultyLabel: 'Large · Elite',
    startingCash: 365,
    enemyHpMultiplier: 1.6,
    enemySpeedMultiplier: 1.16,
    killRewardMultiplier: 0.7,
    waveClearBonus: 58,
    waveHpScalePerWave: 0.26,
    waveSpeedScalePerWave: 0.03,
    baseHp: 15,
    nodes: [
      { id: 'S0', x: 82, y: 88, kind: 'spawn' },
      { id: 'S1', x: 58, y: 304, kind: 'spawn' },
      { id: 'S2', x: 58, y: 536, kind: 'spawn' },
      { id: 'S3', x: 82, y: 752, kind: 'spawn' },
      { id: 'W0', x: 275, y: 140, kind: 'junction' },
      { id: 'W1', x: 275, y: 304, kind: 'junction' },
      { id: 'W2', x: 275, y: 536, kind: 'junction' },
      { id: 'W3', x: 275, y: 700, kind: 'junction' },
      { id: 'FN', x: 530, y: 210, kind: 'junction' },
      { id: 'MID_W', x: 490, y: 420, kind: 'junction' },
      { id: 'FS', x: 530, y: 630, kind: 'junction' },
      { id: 'TH_IN', x: 720, y: 420, kind: 'junction' },
      { id: 'TH_OUT', x: 1080, y: 420, kind: 'junction' },
      { id: 'BN', x: 920, y: 148, kind: 'junction' },
      { id: 'EN', x: 1150, y: 224, kind: 'junction' },
      { id: 'BS', x: 920, y: 692, kind: 'junction' },
      { id: 'ES', x: 1150, y: 616, kind: 'junction' },
      { id: 'BASE', x: 1292, y: 420, kind: 'base' },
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
      // Lethal Central Quarantine Throat (un-blockable)
      { id: 'e_thin_thout', from: 'TH_IN', to: 'TH_OUT' },
      { id: 'e_thout_base', from: 'TH_OUT', to: 'BASE' },
      // North Wall Breach (blockable via b1 -> squeezes north pressure into throat)
      { id: 'e_fn_bn', from: 'FN', to: 'BN' },
      { id: 'e_bn_en', from: 'BN', to: 'EN' },
      { id: 'e_en_base', from: 'EN', to: 'BASE' },
      // South Wall Breach (permanently open — forces split defenses)
      { id: 'e_fs_bs', from: 'FS', to: 'BS' },
      { id: 'e_bs_es', from: 'BS', to: 'ES' },
      { id: 'e_es_base', from: 'ES', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 725, y: 179, blocksEdges: ['e_fn_bn'] },
      { id: 'b2', x: 605, y: 420, blocksEdges: ['e_midw_thin'] },
    ],
    waterZones: [
      {
        id: 'w8_throat_moat_n',
        label: 'North Quarantine Moat',
        shape: { kind: 'rect', x: 790, y: 224, width: 220, height: 124 },
      },
      {
        id: 'w8_throat_moat_s',
        label: 'South Quarantine Moat',
        shape: { kind: 'rect', x: 790, y: 492, width: 220, height: 124 },
      },
      {
        id: 'w8_west_pond',
        label: 'Forward Retention Sump',
        shape: { kind: 'circle', x: 168, y: 420, radius: 56 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_8_wall_n',
        kind: 'tall',
        label: 'Quarantine Wall N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 660, y: 28, width: 58, height: 112 },
      },
      {
        id: 'obs_8_wall_s',
        kind: 'tall',
        label: 'Quarantine Wall S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 660, y: 700, width: 58, height: 112 },
      },
      {
        id: 'obs_8_bunker_w',
        kind: 'tall',
        label: 'Forward Bastion',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 374, y: 420, radius: 28 },
      },
      {
        id: 'obs_8_sandbags_ne',
        kind: 'low',
        label: 'Perimeter Sandbags N',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 1094, y: 288, width: 64, height: 38 },
      },
      {
        id: 'obs_8_sandbags_se',
        kind: 'low',
        label: 'Perimeter Sandbags S',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 1094, y: 514, width: 64, height: 38 },
      },
    ],
    challenges: {
      normalClearLabel: 'Clear The Funnel on Normal',
      perfectHpLabel: 'Clear with 100% Base HP intact',
      speedParSeconds: 205,
      speedClearLabel: 'Speed Clear under 3:25',
      hardcoreLabel: 'Clear on Hardcore Mode (+HP, +Speed, +Swarm)',
      endlessBiomassThreshold: 19000,
      endlessLabel: 'Endless: Harvest 19,000 Biomass',
    },
    waves: buildTacticalSectorWaves({
      tier: 5,
      finalBoss: 'boss_iron_wall',
      swarmBias: 1.25,
      waveNames: [
        'Perimeter Breach',
        'Four-Gate Rush',
        'Quarantine Crush',
        'Choke Point Phalanx',
        'Tidal Convergence',
        'CBRN Bottleneck',
        'Critical Pressure',
        'Boss: Iron Wall',
      ],
    }),
  },

  // =========================================================================
  // SECTOR 9: SPLIT ARCHIPELAGO (Large 1360x840 — 3 Lanes, Low Freedom)
  // =========================================================================
  {
    id: 'lvl_9',
    index: 8,
    name: 'Split Archipelago',
    subtitle:
      'Large separated island pads surrounded by wide moats; very limited blocking freedom rewards Gunboat fleets and Mortar fire.',
    plannedTheme: 'Submerged Causeway',
    mapSize: 'large',
    mapSizeLabel: 'Large',
    mapWidth: 1360,
    mapHeight: 840,
    blockingFreedom: 'low',
    blockingFreedomLabel: 'Low (2 inner bridge slots; outer causeways open)',
    laneCount: 3,
    difficultyLabel: 'Large · Extreme',
    startingCash: 380,
    enemyHpMultiplier: 1.72,
    enemySpeedMultiplier: 1.18,
    killRewardMultiplier: 0.68,
    waveClearBonus: 62,
    waveHpScalePerWave: 0.27,
    waveSpeedScalePerWave: 0.031,
    baseHp: 14,
    nodes: [
      { id: 'S0', x: 60, y: 160, kind: 'spawn' },
      { id: 'S1', x: 60, y: 420, kind: 'spawn' },
      { id: 'S2', x: 60, y: 680, kind: 'spawn' },
      { id: 'W0', x: 200, y: 160, kind: 'junction' },
      { id: 'W1', x: 200, y: 420, kind: 'junction' },
      { id: 'W2', x: 200, y: 680, kind: 'junction' },
      { id: 'C1', x: 460, y: 420, kind: 'junction' },
      { id: 'N1', x: 680, y: 160, kind: 'junction' },
      { id: 'S4', x: 680, y: 680, kind: 'junction' },
      { id: 'C2', x: 900, y: 420, kind: 'junction' },
      { id: 'E0', x: 1140, y: 160, kind: 'junction' },
      { id: 'E2', x: 1140, y: 680, kind: 'junction' },
      { id: 'BASE', x: 1290, y: 420, kind: 'base' },
    ],
    edges: [
      { id: 'e_s0_w0', from: 'S0', to: 'W0' },
      { id: 'e_s1_w1', from: 'S1', to: 'W1' },
      { id: 'e_s2_w2', from: 'S2', to: 'W2' },
      { id: 'e_w0_w1', from: 'W0', to: 'W1' },
      { id: 'e_w1_w2', from: 'W1', to: 'W2' },
      // Outer Sea Causeways (permanently un-blockable)
      { id: 'e_w0_n1', from: 'W0', to: 'N1' },
      { id: 'e_w1_c1', from: 'W1', to: 'C1' },
      { id: 'e_w2_s4', from: 'W2', to: 'S4' },
      // Inner Island Diagonal Bridges (only b1 & b2 blockable)
      { id: 'e_c1_n1', from: 'C1', to: 'N1' },
      { id: 'e_c1_s4', from: 'C1', to: 'S4' },
      // East Island Approaches (un-blockable)
      { id: 'e_n1_c2', from: 'N1', to: 'C2' },
      { id: 'e_s4_c2', from: 'S4', to: 'C2' },
      { id: 'e_n1_e0', from: 'N1', to: 'E0' },
      { id: 'e_s4_e2', from: 'S4', to: 'E2' },
      { id: 'e_c2_base', from: 'C2', to: 'BASE' },
      { id: 'e_e0_base', from: 'E0', to: 'BASE' },
      { id: 'e_e2_base', from: 'E2', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 570, y: 290, blocksEdges: ['e_c1_n1'] },
      { id: 'b2', x: 570, y: 550, blocksEdges: ['e_c1_s4'] },
    ],
    waterZones: [
      {
        id: 'w9_north_sea',
        label: 'North Moat Channel',
        shape: { kind: 'rect', x: 240, y: 20, width: 860, height: 92 },
      },
      {
        id: 'w9_south_sea',
        label: 'South Moat Channel',
        shape: { kind: 'rect', x: 240, y: 728, width: 860, height: 92 },
      },
      {
        id: 'w9_nw_lagoon',
        label: 'NW Inner Strait',
        shape: { kind: 'circle', x: 365, y: 280, radius: 64 },
      },
      {
        id: 'w9_sw_lagoon',
        label: 'SW Inner Strait',
        shape: { kind: 'circle', x: 365, y: 560, radius: 64 },
      },
      {
        id: 'w9_ne_lagoon',
        label: 'NE Inner Strait',
        shape: { kind: 'circle', x: 995, y: 280, radius: 64 },
      },
      {
        id: 'w9_se_lagoon',
        label: 'SE Inner Strait',
        shape: { kind: 'circle', x: 995, y: 560, radius: 64 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_9_beacon_c',
        kind: 'tall',
        label: 'Island Beacon',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 680, y: 420, radius: 32 },
      },
      {
        id: 'obs_9_pillar_w',
        kind: 'tall',
        label: 'Seawall Tower',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 94, y: 266, width: 48, height: 50 },
      },
      {
        id: 'obs_9_crates_c',
        kind: 'low',
        label: 'Munitions Drop',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 650, y: 312, width: 60, height: 34 },
      },
      {
        id: 'obs_9_crates_w',
        kind: 'low',
        label: 'Tidal Debris',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 94, y: 524, width: 48, height: 50 },
      },
    ],
    challenges: {
      normalClearLabel: 'Clear Split Archipelago on Normal',
      perfectHpLabel: 'Clear with 100% Base HP intact',
      speedParSeconds: 210,
      speedClearLabel: 'Speed Clear under 3:30',
      hardcoreLabel: 'Clear on Hardcore Mode (+HP, +Speed, +Swarm)',
      endlessBiomassThreshold: 21500,
      endlessLabel: 'Endless: Harvest 21,500 Biomass',
    },
    waves: buildTacticalSectorWaves({
      tier: 6,
      finalBoss: 'boss_split_hydra',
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
        'Boss: Split-Hydra',
      ],
    }),
  },

  // =========================================================================
  // SECTOR 10: BLACK SITE ZERO (Large 1360x840 — 4 Lanes, Low Freedom)
  // =========================================================================
  {
    id: 'lvl_10',
    index: 9,
    name: 'Black Site Zero',
    subtitle:
      'Large final containment gauntlet combining 4 un-blockable approaches, tight cover baffles, and split coolant moats.',
    plannedTheme: 'Sub-Zero Reactor',
    mapSize: 'large',
    mapSizeLabel: 'Large',
    mapWidth: 1360,
    mapHeight: 840,
    blockingFreedom: 'low',
    blockingFreedomLabel: 'Low (2 interior links; all 4 approaches open)',
    laneCount: 4,
    difficultyLabel: 'Large · Omega',
    startingCash: 400,
    enemyHpMultiplier: 1.85,
    enemySpeedMultiplier: 1.2,
    killRewardMultiplier: 0.66,
    waveClearBonus: 68,
    waveHpScalePerWave: 0.28,
    waveSpeedScalePerWave: 0.032,
    baseHp: 14,
    nodes: [
      { id: 'S0', x: 62, y: 148, kind: 'spawn' },
      { id: 'S1', x: 62, y: 692, kind: 'spawn' },
      { id: 'S2', x: 510, y: 56, kind: 'spawn' },
      { id: 'S3', x: 510, y: 784, kind: 'spawn' },
      { id: 'W0', x: 245, y: 224, kind: 'junction' },
      { id: 'W1', x: 245, y: 616, kind: 'junction' },
      { id: 'M0', x: 510, y: 224, kind: 'junction' },
      { id: 'M1', x: 510, y: 420, kind: 'junction' },
      { id: 'M2', x: 510, y: 616, kind: 'junction' },
      { id: 'K0', x: 810, y: 176, kind: 'junction' },
      { id: 'K1', x: 810, y: 420, kind: 'junction' },
      { id: 'K2', x: 810, y: 664, kind: 'junction' },
      { id: 'E0', x: 1095, y: 236, kind: 'junction' },
      { id: 'E1', x: 1095, y: 604, kind: 'junction' },
      { id: 'BASE', x: 1292, y: 420, kind: 'base' },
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
      // Intersecting Containment Grid (only interior core link e_m1_k1 blockable)
      { id: 'e_m0_k0', from: 'M0', to: 'K0' },
      { id: 'e_m0_k1', from: 'M0', to: 'K1' },
      { id: 'e_m1_k1', from: 'M1', to: 'K1' },
      { id: 'e_m2_k1', from: 'M2', to: 'K1' },
      { id: 'e_m2_k2', from: 'M2', to: 'K2' },
      { id: 'e_k0_k1', from: 'K0', to: 'K1' },
      { id: 'e_k1_k2', from: 'K1', to: 'K2' },
      // Reactor Core Ring (only interior cross e_k1_e0 blockable; all outer approaches open)
      { id: 'e_k0_e0', from: 'K0', to: 'E0' },
      { id: 'e_k1_e0', from: 'K1', to: 'E0' },
      { id: 'e_k1_e1', from: 'K1', to: 'E1' },
      { id: 'e_k2_e1', from: 'K2', to: 'E1' },
      { id: 'e_e0_e1', from: 'E0', to: 'E1' },
      { id: 'e_e0_base', from: 'E0', to: 'BASE' },
      { id: 'e_e1_base', from: 'E1', to: 'BASE' },
    ],
    barricadeSlots: [
      { id: 'b1', x: 660, y: 420, blocksEdges: ['e_m1_k1'] },
      { id: 'b2', x: 952.5, y: 328, blocksEdges: ['e_k1_e0'] },
    ],
    waterZones: [
      {
        id: 'w10_west_moat',
        label: 'West Coolant Trench',
        shape: { kind: 'rect', x: 54, y: 324, width: 126, height: 192 },
      },
      {
        id: 'w10_ne_moat',
        label: 'North Coolant Basin',
        shape: { kind: 'rect', x: 880, y: 26, width: 224, height: 92 },
      },
      {
        id: 'w10_se_moat',
        label: 'South Coolant Basin',
        shape: { kind: 'rect', x: 880, y: 722, width: 224, height: 92 },
      },
      {
        id: 'w10_east_sump',
        label: 'Core Cooling Sump',
        shape: { kind: 'circle', x: 660, y: 72, radius: 50 },
      },
    ],
    mapObstacles: [
      {
        id: 'obs_10_reactor_n',
        kind: 'tall',
        label: 'Vault Shield N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 324, y: 46, width: 88, height: 68 },
      },
      {
        id: 'obs_10_reactor_s',
        kind: 'tall',
        label: 'Vault Shield S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 324, y: 726, width: 88, height: 68 },
      },
      {
        id: 'obs_10_baffle_n',
        kind: 'tall',
        label: 'Cryo Baffle N',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 564, y: 742, width: 96, height: 56 },
      },
      {
        id: 'obs_10_baffle_s',
        kind: 'tall',
        label: 'Cryo Baffle S',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'rect', x: 702, y: 742, width: 96, height: 56 },
      },
      {
        id: 'obs_10_core_pillar',
        kind: 'tall',
        label: 'Reactor Column',
        blocksPlacement: true,
        blocksLOS: true,
        shape: { kind: 'circle', x: 962, y: 420, radius: 30 },
      },
      {
        id: 'obs_10_debris_w',
        kind: 'low',
        label: 'Blast Debris',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'circle', x: 368, y: 420, radius: 26 },
      },
      {
        id: 'obs_10_crates_e',
        kind: 'low',
        label: 'Reactor Crates',
        blocksPlacement: true,
        blocksLOS: false,
        shape: { kind: 'rect', x: 1200, y: 96, width: 72, height: 42 },
      },
    ],
    challenges: {
      normalClearLabel: 'Clear Black Site Zero on Normal',
      perfectHpLabel: 'Clear with 100% Base HP intact',
      speedParSeconds: 240,
      speedClearLabel: 'Speed Clear under 4:00',
      hardcoreLabel: 'Clear on Hardcore Mode (+HP, +Speed, +Swarm)',
      endlessBiomassThreshold: 25000,
      endlessLabel: 'Endless: Harvest 25,000 Biomass',
    },
    waves: buildTacticalSectorWaves({
      tier: 7,
      waveCount: 9,
      finalBoss: 'boss_blacksite_sovereign',
      midBoss: 'boss_iron_wall',
      swarmBias: 1.2,
      armorBias: 1.2,
      hazmatBias: 1.2,
      waveNames: [
        'Zero-Hour Breach',
        'Cryo-Vault Rush',
        'Containment Failure',
        'Multi-Vector Phalanx',
        'Mid-Boss: Iron Wall',
        'Sub-Zero Stampede',
        'Bio-Reactor Overload',
        'Omega Saturation',
        'Final Boss: Black-Site Sovereign',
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
