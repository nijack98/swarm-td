import {
  SINGLE_CRATE_TIER_ODDS,
  SUPPLY_CRATE_TIER_BY_ID,
  SUPPLY_CRATE_TIER_ORDER,
} from './supplyCrates';
import { SupplyCrateTierId } from './types';
import {
  AdminCrateTestConfig,
  getAdminCrateOverrideStatus,
} from '../engine/adminMode';

/**
 * CS:GO-style Horizontal Supply Crate Reel configuration & kinematics (`v0.16.9-alpha`).
 *
 * Coordinate convention (strictly LEFT -> RIGHT crate movement):
 * - Each crate `i` is anchored on the track at `localX(i) = -i * crateStridePx`.
 * - As `slotUnits` advances monotonically from `startIndex` -> `winningIndex + subOffsetUnits`,
 *   the track translates rightward (`trackTranslateXPx = +slotUnits * crateStridePx`).
 * - Every crate's screen coordinate relative to the center reticle (`x = 0`) is:
 *     `screenX(i) = (slotUnits - i) * crateStridePx`
 *   so `d(screenX)/dt > 0`: crates enter from the LEFT, cross the center reticle moving RIGHT,
 *   and exit off the RIGHT edge.
 */

export const CRATE_REEL_START_INDEX = 4;
export const CRATE_REEL_LOOKAHEAD_TAIL = 5;
export const CRATE_REEL_DECEL_EXPONENT = 3.35;

export const CRATE_REEL_PLAYBACK_RATE_MAX = 1.15;
export const CRATE_REEL_PLAYBACK_RATE_MIN = 0.54;

export const CRATE_REEL_LOCK_HOLD_MS = 300;
export const CRATE_REEL_PROMOTE_MS = 400;

export const CRATE_REEL_TRAVEL_SLOTS_BY_TIER: Readonly<
  Record<SupplyCrateTierId, number>
> = {
  t1: 26,
  t2: 28,
  t3: 30,
  t4: 32,
  t5: 34,
};

export const CRATE_REEL_DURATION_MS_BY_TIER: Readonly<
  Record<SupplyCrateTierId, number>
> = {
  t1: 4100,
  t2: 4350,
  t3: 4650,
  t4: 5050,
  t5: 5400,
};

export interface CrateReelSlot {
  index: number;
  tierId: SupplyCrateTierId;
  isWinner: boolean;
}

export interface CrateRouletteStrip {
  slots: readonly CrateReelSlot[];
  startIndex: number;
  winningIndex: number;
  winningTierId: SupplyCrateTierId;
  travelSlots: number;
  durationMs: number;
  /**
   * Edge-stop suspense offset inside the winning crate's faceplate width:
   * `[-0.38, -0.20]` (barely crawls past leading edge) or `[+0.20, +0.38]` (almost overshoots trailing edge),
   * or `0` when `prefers-reduced-motion` is enabled.
   */
  subOffsetRatio: number;
}

export interface GenerateCrateReelOptions {
  winningTierId: SupplyCrateTierId;
  adminMode?: boolean;
  adminCrateTestConfig?: AdminCrateTestConfig | null;
  reducedMotion?: boolean;
  rng?: () => number;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function rollVisualFillerTier(
  pctByTier: Readonly<Record<SupplyCrateTierId, number>>,
  rng: () => number
): SupplyCrateTierId {
  const roll = Math.max(0, Math.min(99.9999, rng() * 100));
  let acc = 0;
  for (const tierId of SUPPLY_CRATE_TIER_ORDER) {
    acc += Math.max(0, pctByTier[tierId] ?? 0);
    if (roll < acc) return tierId;
  }
  return 't1';
}

/**
 * Generates a visual horizontal crate strip around an ALREADY-determined `winningTierId`.
 * Cosmetic filler generation never modifies real drop probabilities, SaveData, or pity state.
 */
export function generateCrateRouletteStrip(
  options: GenerateCrateReelOptions
): CrateRouletteStrip {
  const rng = options.rng ?? Math.random;
  const reducedMotion = Boolean(options.reducedMotion);
  const overrideStatus = options.adminMode
    ? getAdminCrateOverrideStatus(options.adminCrateTestConfig)
    : null;

  const effectiveWinner: SupplyCrateTierId =
    overrideStatus?.mode === 'forced' &&
    options.adminCrateTestConfig?.forcedTier &&
    SUPPLY_CRATE_TIER_BY_ID[options.adminCrateTestConfig.forcedTier]
      ? options.adminCrateTestConfig.forcedTier
      : options.winningTierId;

  // Use custom Admin weights for filler when Custom Odds mode is active; otherwise standard T1–T5 visual odds
  const fillerOddsMap: Record<SupplyCrateTierId, number> = {
    t1: 52,
    t2: 27,
    t3: 13,
    t4: 6,
    t5: 2,
  };
  if (overrideStatus?.mode === 'custom') {
    for (const tid of SUPPLY_CRATE_TIER_ORDER) {
      fillerOddsMap[tid] = overrideStatus.normalizedPct[tid];
    }
  } else {
    for (const row of SINGLE_CRATE_TIER_ODDS) {
      fillerOddsMap[row.tierId] = row.pct;
    }
  }

  const startIndex = CRATE_REEL_START_INDEX;
  const travelSlots = reducedMotion
    ? 8
    : CRATE_REEL_TRAVEL_SLOTS_BY_TIER[effectiveWinner];
  const winningIndex = startIndex + travelSlots;
  const totalSlots = winningIndex + CRATE_REEL_LOOKAHEAD_TAIL + 1;
  const durationMs = reducedMotion
    ? 1450
    : CRATE_REEL_DURATION_MS_BY_TIER[effectiveWinner];

  const sign = rng() < 0.5 ? -1 : 1;
  const mag = 0.2 + rng() * 0.18;
  const subOffsetRatio = reducedMotion
    ? 0
    : Math.round(sign * mag * 1000) / 1000;

  const tierList: SupplyCrateTierId[] = [];
  for (let i = 0; i < totalSlots; i++) {
    if (i === winningIndex) {
      tierList.push(effectiveWinner);
    } else {
      tierList.push(rollVisualFillerTier(fillerOddsMap, rng));
    }
  }

  // Occasional natural near-miss right beside the winning slot (respecting custom 0% weights & never touching winningIndex)
  if (!reducedMotion && rng() < 0.32) {
    const canShowT5 = fillerOddsMap.t5 > 0;
    const canShowT4 = fillerOddsMap.t4 > 0;
    let teaseTier: SupplyCrateTierId | null = null;
    if (effectiveWinner !== 't5' && canShowT5 && rng() < 0.38) {
      teaseTier = 't5';
    } else if (effectiveWinner !== 't4' && canShowT4) {
      teaseTier = 't4';
    }
    if (teaseTier) {
      // Negative sub-offset barely crawls past winningIndex - 1; positive sub-offset almost overshoots onto winningIndex + 1
      const neighborIdx =
        subOffsetRatio < 0 ? winningIndex - 1 : winningIndex + 1;
      if (
        neighborIdx >= 0 &&
        neighborIdx < totalSlots &&
        neighborIdx !== winningIndex
      ) {
        tierList[neighborIdx] = teaseTier;
      }
    }
  }

  // Guarantee winning slot is unconditionally locked to effectiveWinner
  tierList[winningIndex] = effectiveWinner;

  const slots: CrateReelSlot[] = tierList.map((tierId, index) => ({
    index,
    tierId,
    isWinner: index === winningIndex,
  }));

  return {
    slots,
    startIndex,
    winningIndex,
    winningTierId: effectiveWinner,
    travelSlots,
    durationMs,
    subOffsetRatio,
  };
}

/** Shared ease-out progress curve (`0 -> 1`) with fast launch and dramatic final 3–4 crate crawl. */
export function computeReelDecelProgress(tNorm: number): number {
  const u = clamp01(tNorm);
  return 1 - Math.pow(1 - u, CRATE_REEL_DECEL_EXPONENT);
}

/** Normalized instantaneous reel velocity (`1 -> 0`) derived from the shared deceleration curve. */
export function computeReelVelocityNorm(tNorm: number): number {
  const u = clamp01(tNorm);
  return Math.pow(1 - u, CRATE_REEL_DECEL_EXPONENT - 1);
}

/**
 * Shared audio `playbackRate` curve (`1.15x -> 0.54x`) driven by the same normalized timeline
 * as the horizontal reel so `crate_roulette.mp3` slows smoothly without muddy sub-0.5x artifacts.
 */
export function computeReelPlaybackRate(tNorm: number): number {
  const u = clamp01(tNorm);
  const rate =
    CRATE_REEL_PLAYBACK_RATE_MIN +
    (CRATE_REEL_PLAYBACK_RATE_MAX - CRATE_REEL_PLAYBACK_RATE_MIN) *
      Math.pow(1 - u, 1.75);
  return Math.round(rate * 1000) / 1000;
}

/**
 * Floating slot coordinate currently aligned with the center reticle (`x = 0`) at `elapsedMs`.
 * `crateWidthToStrideRatio` (`<= 1`) converts faceplate sub-offset into stride units.
 */
export function computeReelSlotUnitsAtTime(
  strip: CrateRouletteStrip,
  elapsedMs: number,
  crateWidthToStrideRatio = 0.84
): number {
  const safeRatio = Math.max(0.5, Math.min(0.95, crateWidthToStrideRatio));
  const tNorm = clamp01(elapsedMs / Math.max(1, strip.durationMs));
  const p = computeReelDecelProgress(tNorm);
  const subOffsetSlotUnits = strip.subOffsetRatio * safeRatio;
  const targetUnits = strip.winningIndex + subOffsetSlotUnits;
  return strip.startIndex + (targetUnits - strip.startIndex) * p;
}

/** Track translation (`+X` pixels rightward as `slotUnits` increases -> LEFT-to-RIGHT scrolling). */
export function computeReelTrackTranslateXPx(
  slotUnits: number,
  crateStridePx: number
): number {
  return slotUnits * crateStridePx;
}

/** Screen X offset (px relative to center reticle `0`) for a specific crate slot index. */
export function computeReelCrateScreenXPx(
  slotIndex: number,
  slotUnits: number,
  crateStridePx: number
): number {
  return (slotUnits - slotIndex) * crateStridePx;
}

/**
 * Exact crate slot index currently beneath the center selector reticle.
 * Equivalent to `Math.floor(reelX / crateStride)` where `reelX = (slotUnits + 0.5) * crateStride`.
 * Increments by +1 on the exact frame each crate boundary crosses center.
 */
export function computeReelCrossingIndex(slotUnits: number): number {
  if (!Number.isFinite(slotUnits)) return 0;
  return Math.max(0, Math.floor(slotUnits + 0.5));
}
