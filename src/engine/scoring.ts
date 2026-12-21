import {
  GameMode,
  HighScoreEntry,
  SaveData,
  ScreenState,
} from '../config/types';

export const MAX_HIGH_SCORE_ENTRIES = 5;

export function getHighScoreBoardKey(levelId: string, mode: GameMode): string {
  return `${levelId}:${mode}`;
}

/**
 * Biomass harvested when destroying a single enemy.
 * Scales smoothly with enemy biomassValue, wave depth, and difficulty mode.
 */
export function computeKillBiomass(
  baseBiomassValue: number,
  waveNumber: number,
  mode: GameMode
): number {
  const modeMult =
    mode === 'hardcore' ? 1.35 : mode === 'endless' ? 1.15 : 1.0;
  const waveMult = 1 + Math.max(0, waveNumber - 1) * 0.08;
  return Math.max(1, Math.round(baseBiomassValue * modeMult * waveMult));
}

/**
 * Completion bonus Biomass awarded upon Victory so clearing a sector feels rewarding.
 */
export function computeVictoryBiomassBonus(
  baseHp: number,
  maxBaseHp: number,
  mode: GameMode,
  levelIndex: number
): number {
  if (baseHp <= 0) return 0;
  const modeMult = mode === 'hardcore' ? 1.4 : 1.0;
  const sectorBonus = 150 + Math.max(0, levelIndex) * 75;
  const hpBonus = baseHp * 10 + (baseHp >= maxBaseHp ? 100 : 0);
  return Math.round((sectorBonus + hpBonus) * modeMult);
}

/**
 * Pure victory gate ensuring levels NEVER end prematurely while enemies remain alive
 * or while waves are still spawning.
 */
export function shouldTriggerVictory(params: {
  attractMode: boolean;
  screen: ScreenState;
  mode: GameMode;
  spawningComplete: boolean;
  aliveEnemies: number;
  activeEnemies: number;
  baseHp: number;
}): boolean {
  if (params.attractMode) return false;
  if (params.screen !== 'playing') return false;
  if (params.mode === 'endless') return false;
  if (params.baseHp <= 0) return false;
  if (!params.spawningComplete) return false;
  return params.aliveEnemies === 0 && params.activeEnemies === 0;
}

/** Breather delay (in sim seconds) before auto-starting the next wave when AUTO: ON. */
export const AUTO_WAVE_BREATHER_SECONDS = 1.5;

/**
 * Computes normalized wave completion progress in [0.0, 1.0] combining:
 * - remaining spawn progress (55% weight)
 * - cleared / remaining active enemy ratio (45% weight)
 *
 * Blending both prevents stalling one weak zombie after spawning ends to farm
 * a full early-call bonus, while still smoothly decaying throughout the wave.
 */
export function computeWaveProgress(params: {
  totalWaveEnemies: number;
  remainingToSpawn: number;
  aliveEnemies: number;
  previousPeakProgress?: number;
}): number {
  const total = Math.max(0, params.totalWaveEnemies);
  if (total <= 0) return 1;

  const remainingSpawn = Math.max(0, params.remainingToSpawn);
  const alive = Math.max(0, params.aliveEnemies);

  // If nothing left to spawn AND zero enemies remain alive, wave is 100% cleared.
  if (remainingSpawn === 0 && alive === 0) {
    return 1;
  }

  const spawnFracRemaining = Math.min(1, remainingSpawn / total);
  const unresolvedFracRemaining = Math.min(1, (remainingSpawn + alive) / total);

  const spawnProgress = 1 - spawnFracRemaining;
  const clearProgress = 1 - unresolvedFracRemaining;

  const blended = Math.max(0, Math.min(1, spawnProgress * 0.55 + clearProgress * 0.45));
  const peak =
    typeof params.previousPeakProgress === 'number' &&
    Number.isFinite(params.previousPeakProgress)
      ? Math.max(0, Math.min(1, params.previousPeakProgress))
      : 0;

  return Math.max(peak, blended);
}

/**
 * Decaying early-wave bonus payout using a smooth curved decay:
 *   earlyBonus = Math.round(maxEarlyBonus * Math.pow(1 - waveProgress, 1.5))
 * Clamped strictly to [0, maxEarlyBonus].
 */
export function computeDecayingEarlyBonus(
  maxEarlyBonus: number,
  waveProgress: number
): number {
  if (!Number.isFinite(maxEarlyBonus) || maxEarlyBonus <= 0) return 0;
  const clampedProgress = Math.max(
    0,
    Math.min(1, Number.isFinite(waveProgress) ? waveProgress : 1)
  );
  if (clampedProgress >= 1) return 0;
  const raw = Math.round(maxEarlyBonus * Math.pow(1 - clampedProgress, 1.5));
  return Math.max(0, Math.min(Math.round(maxEarlyBonus), raw));
}

export function getHighScoresForLevelMode(
  save: SaveData,
  levelId: string,
  mode: GameMode
): HighScoreEntry[] {
  const key = getHighScoreBoardKey(levelId, mode);
  const list = save.highScores?.[key];
  return Array.isArray(list) ? list : [];
}

/**
 * Inserts a run into the Top-5 High Score Board for (levelId, mode), ranked by Biomass
 * with Kills and Wave Reached as tie-breakers, and reports if it set a new Personal Best.
 */
export function recordHighScoreInSave(
  save: SaveData,
  levelId: string,
  mode: GameMode,
  entry: HighScoreEntry
): {
  nextSave: SaveData;
  isPersonalBest: boolean;
  rank: number | null;
} {
  const key = getHighScoreBoardKey(levelId, mode);
  const existing = getHighScoresForLevelMode(save, levelId, mode);
  const prevBestBiomass = existing.length > 0 ? existing[0].biomass : 0;

  if (entry.biomass <= 0 && entry.kills <= 0) {
    return { nextSave: save, isPersonalBest: false, rank: null };
  }

  const combined = [...existing, entry].sort((a, b) => {
    if (b.biomass !== a.biomass) return b.biomass - a.biomass;
    if (b.kills !== a.kills) return b.kills - a.kills;
    return b.waveReached - a.waveReached;
  });

  const top = combined.slice(0, MAX_HIGH_SCORE_ENTRIES);
  const idx = top.indexOf(entry);
  const isPersonalBest = entry.biomass > prevBestBiomass && entry.biomass > 0;

  const nextSave: SaveData = {
    ...save,
    highScores: {
      ...(save.highScores ?? {}),
      [key]: top,
    },
  };

  return {
    nextSave,
    isPersonalBest,
    rank: idx === -1 ? null : idx + 1,
  };
}
