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
 * CS:GO-style Horizontal Supply Crate Reel configuration & continuous 60 FPS kinematics (`v0.17.2-alpha`).
 *
 * Key guarantees:
 * 1. **Zero MP3 Envelope / Beat-Tick Coupling:**
 *    Horizontal crate movement is driven purely by a continuous `requestAnimationFrame` eased
 *    deceleration curve (`1 - (1 - u)^4.2`) writing `translate3d(x, 0, 0)` directly to DOM refs —
 *    never chasing audio transients or piecewise spline knots.
 * 2. **Constant Roll Duration Across All Rarities (`T1`–`T5`):**
 *    Every crate rolls for the exact same fixed duration (`4,915 ms`, `25` crates scrolled) so
 *    spin length never leaks rarity before lock-in. Rarity-scaled pacing applies strictly post-lock.
 * 3. **Gentle, Clamped `crate_roulette.mp3` Slowdown & Clean Fades:**
 *    `playbackRate` glides smoothly from `1.00x` down to `0.66x` (strictly clamped `>= 0.60x`)
 *    with a `90 ms` spin-start fade-in and a `520 ms` tail fade-out reaching `0.0` at lock-in.
 * 4. **Strictly LEFT -> RIGHT Crate Movement:**
 *    `localX(i) = -i * crateStridePx`, `trackTranslateXPx = +slotUnits * crateStridePx`, so
 *    `screenX(i) = (slotUnits - i) * crateStridePx` increases monotonically (`d(screenX)/dt > 0`).
 */

export const CRATE_REEL_START_INDEX = 4;
export const CRATE_REEL_LOOKAHEAD_TAIL = 5;

export const CRATE_REEL_FIXED_TRAVEL_SLOTS = 25;
export const CRATE_REEL_FIXED_DURATION_MS = 4915;

export const CRATE_REEL_REDUCED_TRAVEL_SLOTS = 8;
export const CRATE_REEL_REDUCED_DURATION_MS = 1565;

/** Continuous smooth quartic-plus ease-out exponent (`C∞`, strictly monotonic, zero velocity at `u = 1`). */
export const CRATE_REEL_EASE_EXPONENT = 4.2;

/**
 * Conservative `crate_roulette.mp3` slowdown range (`1.00x -> 0.66x`, hard floor `0.60x`).
 * Uses natural Web Audio varispeed resampling (`preservesPitch = false` on HTMLAudio fallback)
 * so percussive ticks slow down cleanly without WSOLA time-stretch smearing or pitch muddiness.
 */
export const CRATE_REEL_PLAYBACK_RATE_MAX = 1.0;
export const CRATE_REEL_PLAYBACK_RATE_MIN = 0.66;
export const CRATE_REEL_PLAYBACK_RATE_FLOOR = 0.6;
export const CRATE_REEL_PLAYBACK_RATE_EXP = 1.55;

/** Smooth spin-start fade-in (`90 ms`), tail fade-out (`520 ms`), and fast `SKIP >>` ramp (`80 ms`). */
export const CRATE_REEL_AUDIO_FADE_IN_MS = 90;
export const CRATE_REEL_AUDIO_TAIL_FADE_OUT_MS = 520;
export const CRATE_REEL_AUDIO_SKIP_FADE_MS = 80;

export const CRATE_REEL_LOCK_HOLD_MS = 240;
export const CRATE_REEL_PROMOTE_MS = 320;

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
  /** Constant fixed roll duration (ms) across all 5 tiers (`4,915 ms`, or `1,565 ms` reduced-motion). */
  durationMs: number;
  /**
   * Edge-stop suspense offset inside the winning crate's faceplate width:
   * `[-0.38, -0.20]` or `[+0.20, +0.38]`, or `0` when `prefers-reduced-motion` is enabled.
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
 * Generates a constant-duration horizontal crate strip around an ALREADY-determined `winningTierId`.
 * Every rarity (`T1`–`T5`) uses the exact same `travelSlots` (`25`) and `durationMs` (`4,915 ms`)
 * so roll timing never reveals rarity early.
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
    ? CRATE_REEL_REDUCED_TRAVEL_SLOTS
    : CRATE_REEL_FIXED_TRAVEL_SLOTS;
  const winningIndex = startIndex + travelSlots;
  const totalSlots = winningIndex + CRATE_REEL_LOOKAHEAD_TAIL + 1;
  const durationMs = reducedMotion
    ? CRATE_REEL_REDUCED_DURATION_MS
    : CRATE_REEL_FIXED_DURATION_MS;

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

  // Occasional natural near-miss right beside the winning slot (never alters winningIndex)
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

/**
 * Continuous, strictly monotonic `0 -> 1` spatial ease-out curve (`1 - (1 - u)^4.2`).
 * Zero knots, zero audio-clock coupling, zero per-frame allocations, and zero velocity at `u = 1`.
 */
export function computeReelDecelProgress(tNorm: number): number {
  const u = clamp01(tNorm);
  return 1 - Math.pow(1 - u, CRATE_REEL_EASE_EXPONENT);
}

/** Normalized instantaneous reel velocity (`1 -> 0`) along the continuous deceleration curve. */
export function computeReelVelocityNorm(tNorm: number): number {
  const u = clamp01(tNorm);
  return Math.pow(1 - u, CRATE_REEL_EASE_EXPONENT - 1);
}

/**
 * Floating slot coordinate aligned with the center reticle (`x = 0`) at wall-clock `elapsedMs`.
 */
export function computeReelSlotUnitsAtTime(
  strip: CrateRouletteStrip,
  elapsedMs: number,
  crateWidthToStrideRatio = 0.62
): number {
  const safeRatio = Math.max(0.45, Math.min(0.92, crateWidthToStrideRatio));
  const subOffsetSlotUnits = strip.subOffsetRatio * safeRatio;
  const targetUnits = strip.winningIndex + subOffsetSlotUnits;

  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) {
    return strip.startIndex;
  }
  if (elapsedMs >= strip.durationMs) {
    return targetUnits;
  }

  const tNorm = clamp01(elapsedMs / Math.max(1, strip.durationMs));
  const progress = computeReelDecelProgress(tNorm);
  return strip.startIndex + (targetUnits - strip.startIndex) * progress;
}

/**
 * Gentle, mud-free `crate_roulette.mp3` `playbackRate` curve (`1.00x -> 0.66x`, never `< 0.60x`)
 * so ticking decelerates naturally without pitch-warping or time-stretch smearing.
 */
export function computeReelPlaybackRate(tNorm: number): number {
  const u = clamp01(tNorm);
  const raw =
    CRATE_REEL_PLAYBACK_RATE_MIN +
    (CRATE_REEL_PLAYBACK_RATE_MAX - CRATE_REEL_PLAYBACK_RATE_MIN) *
      Math.pow(1 - u, CRATE_REEL_PLAYBACK_RATE_EXP);
  const clamped = Math.max(
    CRATE_REEL_PLAYBACK_RATE_FLOOR,
    Math.min(CRATE_REEL_PLAYBACK_RATE_MAX, raw)
  );
  return Math.round(clamped * 1000) / 1000;
}

/**
 * Raised-cosine audio gain envelope (`0..1`) for `crate_roulette.mp3`:
 * - Smooth `90 ms` spin-start fade-in (`0 -> 1`)
 * - Steady `1.0` cruise
 * - Smooth `520 ms` final deceleration tail fade-out (`1 -> 0`), reaching `0` right at lock-in.
 */
export function computeReelAudioGainEnvelope(
  elapsedMs: number,
  durationMs = CRATE_REEL_FIXED_DURATION_MS,
  fadeInMs = CRATE_REEL_AUDIO_FADE_IN_MS,
  tailFadeOutMs = CRATE_REEL_AUDIO_TAIL_FADE_OUT_MS
): number {
  if (!Number.isFinite(elapsedMs) || !Number.isFinite(durationMs) || durationMs <= 0) {
    return 0;
  }
  if (elapsedMs <= 0 || elapsedMs >= durationMs) {
    return 0;
  }

  let gain = 1;
  if (fadeInMs > 0 && elapsedMs < fadeInMs) {
    const pIn = clamp01(elapsedMs / fadeInMs);
    gain *= 0.5 - 0.5 * Math.cos(Math.PI * pIn);
  }

  const effectiveFadeOutMs = Math.min(tailFadeOutMs, durationMs * 0.65);
  const fadeOutStartMs = durationMs - effectiveFadeOutMs;
  if (effectiveFadeOutMs > 0 && elapsedMs > fadeOutStartMs) {
    const pOut = clamp01((elapsedMs - fadeOutStartMs) / effectiveFadeOutMs);
    gain *= 0.5 * (1 + Math.cos(Math.PI * pOut));
  }

  return clamp01(gain);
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
 */
export function computeReelCrossingIndex(slotUnits: number): number {
  if (!Number.isFinite(slotUnits)) return 0;
  return Math.max(0, Math.floor(slotUnits + 0.5));
}
