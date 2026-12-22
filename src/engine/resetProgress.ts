import { LEVEL_DEFS } from '../config/levels';
import { DEFAULT_UNLOCKED_TOWERS } from '../config/towers';
import { SaveData } from '../config/types';
import {
  countLevelStars,
  getAvailableBiomass,
  getAvailableStars,
  getLevelRecord,
  getTotalEarnedStars,
  getTotalTurretUpgradeRanks,
  getTotalUpgradeRanks,
} from './progression';

/** Required continuous press-and-hold duration to confirm a full progress wipe. */
export const RESET_HOLD_DURATION_MS = 5000;

/** Brief completion flash/shockwave duration before closing the modal into the drain sequence. */
export const RESET_POP_DURATION_MS = 380;

/** Main Menu counter drain duration before finalizing the localStorage wipe. */
export const RESET_DRAIN_DURATION_MS = 1500;

export type HoldDangerStage = 'idle' | 'amber' | 'orange' | 'crimson' | 'critical';

export interface HoldIntensityMetrics {
  progress: number;
  remainingSeconds: number;
  shakeAmplitudePx: number;
  shakeFreqHz: number;
  hapticIntervalMs: number;
  hapticDurationMs: number;
  dangerStage: HoldDangerStage;
}

export interface ResetDrainSnapshot {
  availableStars: number;
  totalStars: number;
  availableBiomass: number;
  unlockedExtraTowers: number;
  defaultTowersCount: number;
  totalSkillRanks: number;
  seenEnemiesCount: number;
  levelStarCounts: Record<string, number>;
  bestBiomassByKey: Record<string, number>;
  totalBestKills: number;
}

/**
 * Clamps normalized hold progress into [0, 1].
 */
export function computeHoldProgress(
  elapsedMs: number,
  durationMs = RESET_HOLD_DURATION_MS
): number {
  if (!Number.isFinite(elapsedMs) || !Number.isFinite(durationMs) || durationMs <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(1, elapsedMs / durationMs));
}

/**
 * Computes remaining hold seconds (clamped to [0, durationSeconds]).
 */
export function computeHoldRemainingSeconds(
  progress: number,
  durationMs = RESET_HOLD_DURATION_MS
): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  return Math.max(0, ((1 - clamped) * durationMs) / 1000);
}

/**
 * Computes escalating shake amplitude, jitter frequency, haptic cadence, and colour stage
 * across the 0% -> 100% 5-second press-and-hold curve.
 */
export function computeHoldIntensity(
  progress: number,
  durationMs = RESET_HOLD_DURATION_MS
): HoldIntensityMetrics {
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const remainingSeconds = computeHoldRemainingSeconds(p, durationMs);

  if (p <= 0) {
    return {
      progress: 0,
      remainingSeconds: durationMs / 1000,
      shakeAmplitudePx: 0,
      shakeFreqHz: 0,
      hapticIntervalMs: 520,
      hapticDurationMs: 12,
      dangerStage: 'idle',
    };
  }

  // Gentle tremor around 1s (~0.3px) escalating nonlinearly to heavy frantic shake near 4.5s-5s (~8.5px)
  const shakeAmplitudePx = p < 0.04 ? 0 : Math.pow(p, 2.15) * 8.5;
  const shakeFreqHz = 8 + p * 28;
  const hapticIntervalMs = Math.round(520 - p * 420); // 520ms -> 100ms
  const hapticDurationMs = Math.round(12 + Math.pow(p, 1.8) * 48); // 12ms -> 60ms

  let dangerStage: HoldDangerStage = 'amber';
  if (p >= 0.9) {
    dangerStage = 'critical';
  } else if (p >= 0.68) {
    dangerStage = 'crimson';
  } else if (p >= 0.35) {
    dangerStage = 'orange';
  }

  return {
    progress: p,
    remainingSeconds,
    shakeAmplitudePx,
    shakeFreqHz,
    hapticIntervalMs,
    hapticDurationMs,
    dangerStage,
  };
}

/**
 * Rapidly counts an integer stat value down toward a floor (default 0) over drainProgress [0, 1].
 */
export function computeDrainedValue(
  initialValue: number,
  drainProgress: number,
  targetFloor = 0
): number {
  const start = Number.isFinite(initialValue) ? initialValue : targetFloor;
  const floor = Number.isFinite(targetFloor) ? targetFloor : 0;
  if (start <= floor) return floor;
  const p = Math.max(0, Math.min(1, Number.isFinite(drainProgress) ? drainProgress : 1));
  if (p >= 1) return floor;
  if (p <= 0) return Math.round(start);
  // Smooth accelerating drain that finishes cleanly at targetFloor
  const remainingRatio = Math.pow(1 - p, 1.35);
  return Math.max(floor, Math.round(floor + (start - floor) * remainingRatio));
}

/**
 * Captures all visible Main Menu stats prior to wiping so the 1.5s drain animation
 * can visibly count them all down to zero before committing the reset.
 */
export function buildResetDrainSnapshot(save: SaveData): ResetDrainSnapshot {
  const levelStarCounts: Record<string, number> = {};
  for (const lvl of LEVEL_DEFS) {
    levelStarCounts[lvl.id] = countLevelStars(getLevelRecord(save, lvl.id));
  }

  const bestBiomassByKey: Record<string, number> = {};
  let totalBestKills = 0;
  if (save.highScores && typeof save.highScores === 'object') {
    for (const [key, entries] of Object.entries(save.highScores)) {
      if (Array.isArray(entries) && entries.length > 0) {
        bestBiomassByKey[key] = entries[0]?.biomass ?? 0;
        for (const entry of entries) {
          totalBestKills += Math.max(0, Math.floor(entry?.kills ?? 0));
        }
      }
    }
  }

  const unlockedCount = Array.isArray(save.unlockedTowers)
    ? save.unlockedTowers.length
    : DEFAULT_UNLOCKED_TOWERS.length;

  return {
    availableStars: getAvailableStars(save),
    totalStars: getTotalEarnedStars(save),
    availableBiomass: getAvailableBiomass(save),
    unlockedExtraTowers: Math.max(0, unlockedCount - DEFAULT_UNLOCKED_TOWERS.length),
    defaultTowersCount: DEFAULT_UNLOCKED_TOWERS.length,
    totalSkillRanks:
      getTotalUpgradeRanks(save) + getTotalTurretUpgradeRanks(save),
    seenEnemiesCount: Array.isArray(save.seenEnemies) ? save.seenEnemies.length : 0,
    levelStarCounts,
    bestBiomassByKey,
    totalBestKills,
  };
}

/**
 * Feature-detected mobile haptic vibration wrapper; safely no-ops on unsupported devices.
 */
export function triggerSafeVibrate(pattern: number | number[]): boolean {
  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      return Boolean(navigator.vibrate(pattern));
    }
  } catch {
    // Ignore permission or browser restriction errors silently
  }
  return false;
}
