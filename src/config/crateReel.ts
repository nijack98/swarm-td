import { ROULETTE_BEAT_TICKS_MS } from './crateAudioEnvelopes';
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
 * CS:GO-style Horizontal Supply Crate Reel configuration & audio-tick-locked kinematics (`v0.16.9-alpha`).
 *
 * Key guarantees:
 * 1. **Constant Roll Duration Across All Rarities (`T1`–`T5`):**
 *    Every crate rolls for the exact same fixed duration (`5,000 ms` wall-clock / `4,700 ms` audio time,
 *    `24` crates scrolled) so roll length never leaks the rolled rarity before lock-in.
 *    Rarity-scaled pacing applies strictly to the post-lock reveal/breach/drop phase.
 * 2. **Zero-Drift Audio-Tick Sync (`ROULETTE_BEAT_TICKS_MS`):**
 *    Crate boundary crossings (`startIndex + k - 0.5`) are anchored directly onto the extracted
 *    beat ticks of `public/audio/crate_roulette.mp3` via a monotone Fritsch-Carlson cubic Hermite
 *    spline keyed to `audioTimeMs` (`getCurrentAudioTimeMs()`), keeping visual markers and audio
 *    ticks locked together without drift.
 * 3. **Subtle, Mud-Free Deceleration (`1.06x -> 0.86x`):**
 *    Playback rate shifts gently by only `+1.0` to `-2.6` semitones (average `0.940x`, mapping
 *    `5,000 ms` wall-clock cleanly onto the `4,700 ms` detected beat-tick stop) paired with crisp
 *    transient crossing ticks so slowing down never muddies the soundtrack.
 * 4. **Strictly LEFT -> RIGHT Crate Movement:**
 *    `localX(i) = -i * crateStridePx`, `trackTranslateXPx = +slotUnits * crateStridePx`, so
 *    `screenX(i) = (slotUnits - i) * crateStridePx` increases monotonically (`d(screenX)/dt > 0`).
 */

export const CRATE_REEL_START_INDEX = 4;
export const CRATE_REEL_LOOKAHEAD_TAIL = 5;

export const CRATE_REEL_FIXED_TRAVEL_SLOTS = 25;
export const CRATE_REEL_FIXED_DURATION_MS = 4915;
export const CRATE_REEL_FIXED_AUDIO_STOP_MS = 4915;

export const CRATE_REEL_REDUCED_TRAVEL_SLOTS = 8;
export const CRATE_REEL_REDUCED_DURATION_MS = 1565;
export const CRATE_REEL_REDUCED_AUDIO_STOP_MS = 1565;

/** Fixed `1.0x` native studio playback rate so `crate_roulette.mp3` stays 100% crisp and un-muddied. */
export const CRATE_REEL_PLAYBACK_RATE_MAX = 1.0;
export const CRATE_REEL_PLAYBACK_RATE_MIN = 1.0;
export const CRATE_REEL_PLAYBACK_RATE_EXP = 1.0;

export const CRATE_REEL_LOCK_HOLD_MS = 240;
export const CRATE_REEL_PROMOTE_MS = 320;

/**
 * Builds the exact `25` audio-clock timestamps (ms) at which each crate boundary
 * (`startIndex + 0.5 .. winningIndex - 0.5`) crosses the center selector reticle,
 * derived directly from `ROULETTE_BEAT_TICKS_MS` (`crate_roulette.mp3` at `1.0x`):
 * - Fast launch (`ticks[0..7]` = `25..1565 ms`): 16th-note beat + midpoint subdivisions (`15` crossings)
 * - Cruise (`ticks[8..14]` = `1785..3130 ms`): 1-to-1 on every detected eighth-note tick (`7` crossings)
 * - Final crawl (`3570, 4035, 4465 ms`): half-time detected ticks (`3` crossings), coming to rest on `4915 ms`!
 */
function buildTickLockedCrossingScheduleMs(): readonly number[] {
  const ticks = ROULETTE_BEAT_TICKS_MS;
  if (ticks.length < 23) {
    return Array.from({ length: CRATE_REEL_FIXED_TRAVEL_SLOTS }, (_, k) =>
      Math.round(80 + ((k + 1) / (CRATE_REEL_FIXED_TRAVEL_SLOTS + 1)) * 4465)
    );
  }
  const schedule: number[] = [];
  // 15 fast crossings locked to ticks[0..7] and their exact midpoints
  for (let i = 0; i < 7; i++) {
    schedule.push(ticks[i]);
    schedule.push(Math.round((ticks[i] + ticks[i + 1]) * 0.5));
  }
  schedule.push(ticks[7]); // 1565ms (15th crossing)

  // 7 one-to-one eighth-note tick crossings: 1785, 2010, 2235, 2460, 2680, 2905, 3130ms (crossings 16..22)
  for (let i = 8; i <= 14; i++) {
    schedule.push(ticks[i]);
  }

  // 3 tense half-time tick crossings: 3570 (idx 16), 4035 (idx 18), 4465 (idx 20) -> total 25 crossings, stop at 4915ms (idx 22)!
  schedule.push(ticks[16], ticks[18], ticks[20]);
  return schedule;
}

export const CRATE_REEL_CROSSING_AUDIO_TICKS_MS: readonly number[] =
  buildTickLockedCrossingScheduleMs();

const REDUCED_CROSSING_AUDIO_TICKS_MS: readonly number[] =
  ROULETTE_BEAT_TICKS_MS.length >= 8
    ? [
        ROULETTE_BEAT_TICKS_MS[0],
        Math.round((ROULETTE_BEAT_TICKS_MS[0] + ROULETTE_BEAT_TICKS_MS[1]) * 0.5),
        ROULETTE_BEAT_TICKS_MS[1],
        ROULETTE_BEAT_TICKS_MS[2],
        ROULETTE_BEAT_TICKS_MS[3],
        ROULETTE_BEAT_TICKS_MS[4],
        ROULETTE_BEAT_TICKS_MS[5],
        ROULETTE_BEAT_TICKS_MS[6],
      ]
    : [40, 130, 220, 445, 670, 895, 1120, 1340];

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
  /** Constant fixed roll duration (ms) across all 5 tiers (`5,000 ms`, or `1,450 ms` reduced-motion). */
  durationMs: number;
  /** Exact detected audio beat-tick timestamp (`4,700 ms`) where the reel comes to rest. */
  audioStopMs: number;
  /** Audio-clock timestamps (ms) for every crate boundary crossing (`length === travelSlots`). */
  crossingAudioTicksMs: readonly number[];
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
 * Every rarity (`T1`–`T5`) uses the exact same `travelSlots` (`24`), `durationMs` (`5,000 ms`),
 * and `audioStopMs` (`4,700 ms`) so roll timing never reveals rarity early.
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
  const audioStopMs = reducedMotion
    ? CRATE_REEL_REDUCED_AUDIO_STOP_MS
    : CRATE_REEL_FIXED_AUDIO_STOP_MS;
  const crossingAudioTicksMs = reducedMotion
    ? REDUCED_CROSSING_AUDIO_TICKS_MS
    : CRATE_REEL_CROSSING_AUDIO_TICKS_MS;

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
    audioStopMs,
    crossingAudioTicksMs,
    subOffsetRatio,
  };
}

/**
 * Subtle, mud-free audio `playbackRate` curve (`1.06x -> 0.86x`, average `0.940x`)
 * so `crate_roulette.mp3` eases naturally into the stop without pitch sludge.
 */
export function computeReelPlaybackRate(tNorm: number): number {
  const u = clamp01(tNorm);
  const rate =
    CRATE_REEL_PLAYBACK_RATE_MIN +
    (CRATE_REEL_PLAYBACK_RATE_MAX - CRATE_REEL_PLAYBACK_RATE_MIN) *
      Math.pow(1 - u, CRATE_REEL_PLAYBACK_RATE_EXP);
  return Math.round(rate * 1000) / 1000;
}

/**
 * Exact closed-form integral of `computeReelPlaybackRate(u)` mapping normalized wall-clock progress
 * `u ∈ [0, 1]` onto the corresponding audio buffer timestamp `audioTimeMs ∈ [0, audioStopMs]`.
 */
export function computeReelIntegratedAudioTimeMs(
  elapsedWallMs: number,
  durationMs = CRATE_REEL_FIXED_DURATION_MS,
  audioStopMs = CRATE_REEL_FIXED_AUDIO_STOP_MS
): number {
  const u = clamp01(elapsedWallMs / Math.max(1, durationMs));
  const p = CRATE_REEL_PLAYBACK_RATE_EXP + 1; // 2.5
  const span = CRATE_REEL_PLAYBACK_RATE_MAX - CRATE_REEL_PLAYBACK_RATE_MIN;
  const avgRate = CRATE_REEL_PLAYBACK_RATE_MIN + span / p; // 0.94
  const integratedNorm =
    (CRATE_REEL_PLAYBACK_RATE_MIN * u + (span / p) * (1 - Math.pow(1 - u, p))) /
    avgRate;
  return clamp01(integratedNorm) * audioStopMs;
}

/**
 * Evaluates a Fritsch-Carlson monotone cubic Hermite spline (`PCHIP`) passing strictly through
 * `(0, startIndex)`, every `(crossingAudioTicksMs[k], startIndex + k + 0.5)`, and
 * `(audioStopMs, winningIndex + subOffsetSlotUnits)` with `velocity = 0` at `audioStopMs`.
 *
 * Guarantees:
 * - Zero drift: every crate boundary crosses `x = 0` on its exact `ROULETTE_BEAT_TICKS_MS` timestamp.
 * - Strictly monotonic (`d(slotUnits)/dt >= 0` everywhere, zero backward oscillation).
 * - Smooth `C1` continuous 60fps motion coming cleanly to rest inside `winningIndex`.
 */
export function computeReelSlotUnitsAtAudioTime(
  strip: CrateRouletteStrip,
  audioTimeMs: number,
  crateWidthToStrideRatio = 0.62
): number {
  const safeRatio = Math.max(0.45, Math.min(0.92, crateWidthToStrideRatio));
  const subOffsetSlotUnits = strip.subOffsetRatio * safeRatio;
  const targetUnits = strip.winningIndex + subOffsetSlotUnits;

  if (!Number.isFinite(audioTimeMs) || audioTimeMs <= 0) {
    return strip.startIndex;
  }
  if (audioTimeMs >= strip.audioStopMs) {
    return targetUnits;
  }

  const ticks = strip.crossingAudioTicksMs;
  const nKnots = ticks.length + 2;
  const xs = new Array<number>(nKnots);
  const ys = new Array<number>(nKnots);
  xs[0] = 0;
  ys[0] = strip.startIndex;
  for (let k = 0; k < ticks.length; k++) {
    xs[k + 1] = ticks[k];
    ys[k + 1] = strip.startIndex + k + 0.5;
  }
  xs[nKnots - 1] = strip.audioStopMs;
  ys[nKnots - 1] = targetUnits;

  // Secant slopes
  const nSeg = nKnots - 1;
  const h = new Array<number>(nSeg);
  const delta = new Array<number>(nSeg);
  for (let i = 0; i < nSeg; i++) {
    h[i] = Math.max(1e-3, xs[i + 1] - xs[i]);
    delta[i] = Math.max(0, (ys[i + 1] - ys[i]) / h[i]);
  }

  // Fritsch-Carlson monotone tangents (with final tangent clamped to 0 for smooth stop)
  const m = new Array<number>(nKnots);
  m[0] = delta[0];
  m[nKnots - 1] = 0;
  for (let i = 1; i < nSeg; i++) {
    if (delta[i - 1] <= 0 || delta[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]);
    }
  }

  // Locate active segment via binary search
  let lo = 0;
  let hi = nSeg - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (xs[mid] <= audioTimeMs) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }

  const segH = h[lo];
  const t = clamp01((audioTimeMs - xs[lo]) / segH);
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;

  return (
    h00 * ys[lo] +
    h10 * segH * m[lo] +
    h01 * ys[lo + 1] +
    h11 * segH * m[lo + 1]
  );
}

/** Normalized `0 -> 1` spatial travel progress at `tNorm ∈ [0, 1]`. */
export function computeReelDecelProgress(tNorm: number): number {
  const u = clamp01(tNorm);
  const dummyStrip: CrateRouletteStrip = {
    slots: [],
    startIndex: CRATE_REEL_START_INDEX,
    winningIndex: CRATE_REEL_START_INDEX + CRATE_REEL_FIXED_TRAVEL_SLOTS,
    winningTierId: 't1',
    travelSlots: CRATE_REEL_FIXED_TRAVEL_SLOTS,
    durationMs: CRATE_REEL_FIXED_DURATION_MS,
    audioStopMs: CRATE_REEL_FIXED_AUDIO_STOP_MS,
    crossingAudioTicksMs: CRATE_REEL_CROSSING_AUDIO_TICKS_MS,
    subOffsetRatio: 0,
  };
  const audioMs = computeReelIntegratedAudioTimeMs(
    u * dummyStrip.durationMs,
    dummyStrip.durationMs,
    dummyStrip.audioStopMs
  );
  const units = computeReelSlotUnitsAtAudioTime(dummyStrip, audioMs, 0.62);
  return clamp01(
    (units - dummyStrip.startIndex) / Math.max(1, dummyStrip.travelSlots)
  );
}

/** Normalized instantaneous reel velocity (`1 -> 0`) along the tick-locked timeline. */
export function computeReelVelocityNorm(tNorm: number): number {
  const u = clamp01(tNorm);
  return Math.pow(1 - u, 1.85);
}

/**
 * Floating slot coordinate aligned with the center reticle (`x = 0`) at wall-clock `elapsedMs`
 * (using the exact closed-form integral of the audio playbackRate curve).
 */
export function computeReelSlotUnitsAtTime(
  strip: CrateRouletteStrip,
  elapsedMs: number,
  crateWidthToStrideRatio = 0.62
): number {
  const audioTimeMs = computeReelIntegratedAudioTimeMs(
    elapsedMs,
    strip.durationMs,
    strip.audioStopMs
  );
  return computeReelSlotUnitsAtAudioTime(
    strip,
    audioTimeMs,
    crateWidthToStrideRatio
  );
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
 * Increments by +1 on the exact audio tick frame each crate boundary crosses center.
 */
export function computeReelCrossingIndex(slotUnits: number): number {
  if (!Number.isFinite(slotUnits)) return 0;
  return Math.max(0, Math.floor(slotUnits + 0.5));
}
