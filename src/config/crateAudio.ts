import { SupplyCrateTierId } from './types';

/**
 * Exact waveform-measured audio cue timestamps (ms) for the Black Market
 * Supply Crate reveal pipeline (`v0.16.2-alpha`).
 *
 * Windowed RMS & onset-energy scan (50ms window, 10ms hop, >=250ms separation):
 * - `crate_arm.mp3`: trimmed at `170ms` (`10ms` pre-roll). Peak 1 = `80ms`, Peak 2 = `1570ms`.
 * - `crate_roulette.mp3`: ~120 BPM (250ms beat step); fades out cleanly over `130ms`.
 * - `crate_t4.mp3` (16,871ms, scanned 9.5s–12.5s):
 *     Top 3 RMS spikes:   11,560ms (0.5330), 11,840ms (0.4330), 12,100ms (0.3644)
 *     Top 3 Onset spikes: 11,520ms (+0.3190), 11,070ms (+0.0454), 11,770ms (+0.0167)
 *     -> Locked dropRevealMs = 11520ms
 * - `crate_t5.mp3` (20,447ms, scanned 15.5s–18.5s):
 *     Top 3 RMS spikes:   17,510ms (0.4156), 15,600ms (0.4067), 17,830ms (0.2907)
 *     Top 3 Onset spikes: 17,450ms (+0.1999), 15,600ms (+0.0584), 15,950ms (+0.0309)
 *     -> Locked fakeoutPeakMs = 15600ms, dropRevealMs = 17450ms
 */
export interface CrateRevealCueDef {
  src: string;
  durationMs: number;
  dropRevealMs: number;
  fakeoutPeakMs?: number;
  topRmsSpikesMs?: readonly [number, number, number];
  topOnsetSpikesMs?: readonly [number, number, number];
}

export type CrateRevealPhase =
  | 'arming'
  | 'roulette'
  | 'locked'
  | 'building'
  | 'detonating'
  | 'revealed';

export const CRATE_AUDIO_CUES = {
  arm: {
    src: '/audio/crate_arm.mp3',
    trimStartOriginalMs: 170,
    preRollMs: 10,
    peak1Ms: 80,
    peak2LockInMs: 1570,
    armPostLockMs: 420,
    durationMs: 5004,
  },
  roulette: {
    src: '/audio/crate_roulette.mp3',
    durationMs: 19774,
    bpm: 120,
    beatStepMs: 250,
    fadeOutMs: 130,
    cutoffMsByTier: {
      t1: 1950,
      t2: 2000,
      t3: 3450,
      t4: 5600,
      t5: 5950,
    } as Readonly<Record<SupplyCrateTierId, number>>,
  },
  lockInHoldMs: 720,
  rarityFadeInMs: 160,
  reveals: {
    t1: {
      src: '/audio/crate_t1.mp3',
      durationMs: 2071,
      dropRevealMs: 320,
    },
    t2: {
      src: '/audio/crate_t2.mp3',
      durationMs: 2071,
      dropRevealMs: 480,
    },
    t3: {
      src: '/audio/crate_t3.mp3',
      durationMs: 4537,
      dropRevealMs: 1690,
    },
    t4: {
      src: '/audio/crate_t4.mp3',
      durationMs: 16871,
      dropRevealMs: 11520,
      topRmsSpikesMs: [11560, 11840, 12100],
      topOnsetSpikesMs: [11520, 11070, 11770],
    },
    t5: {
      src: '/audio/crate_t5.mp3',
      durationMs: 20447,
      fakeoutPeakMs: 15600,
      dropRevealMs: 17450,
      topRmsSpikesMs: [17510, 15600, 17830],
      topOnsetSpikesMs: [17450, 15600, 15950],
    },
  } as Readonly<Record<SupplyCrateTierId, CrateRevealCueDef>>,
} as const;

const MAX_SHAKE_BY_TIER: Record<SupplyCrateTierId, number> = {
  t1: 2.2,
  t2: 3.8,
  t3: 6.0,
  t4: 9.0,
  t5: 12.5,
};

export interface CrateBreakApartState {
  progress: number;
  latchesDetached: boolean;
  detachedPanels: number;
  crackGlow: number;
  seamGapPx: number;
  shakeAmpPx: number;
  isDropFrame: boolean;
}

/** True on the exact audio playback frame when the drop impact hits. */
export function shouldTriggerCrateDrop(
  tierId: SupplyCrateTierId,
  elapsedAudioMs: number
): boolean {
  return elapsedAudioMs >= CRATE_AUDIO_CUES.reveals[tierId].dropRevealMs;
}

/**
 * Computes progressive shake intensity, volumetric crack glow, physical seam gap,
 * latch release, and panel break-away stages synced to the active rarity audio clock.
 */
export function computeCrateBreakApartStage(
  tierId: SupplyCrateTierId,
  elapsedAudioMs: number,
  reducedMotion = false
): CrateBreakApartState {
  const dropMs = CRATE_AUDIO_CUES.reveals[tierId].dropRevealMs;
  const progress = Math.max(0, Math.min(1, elapsedAudioMs / Math.max(1, dropMs)));
  const isDropFrame = elapsedAudioMs >= dropMs;
  const latchesDetached = isDropFrame || progress >= 0.2;
  const detachedPanels = isDropFrame
    ? 6
    : progress >= 0.82
      ? 3
      : progress >= 0.64
        ? 2
        : progress >= 0.42
          ? 1
          : 0;

  let rawShake = MAX_SHAKE_BY_TIER[tierId] * Math.pow(progress, 1.5);
  // T5 Mythic tension-valley breath right before the 17,450ms drop impact
  if (tierId === 't5' && elapsedAudioMs >= 16300 && elapsedAudioMs < 17200) {
    rawShake *= 0.35;
  }
  const shakeAmpPx = reducedMotion ? Math.min(1.5, rawShake * 0.15) : rawShake;
  const crackGlow = Math.min(1, 0.35 + progress * 0.65);
  const seamGapPx = isDropFrame ? 36 : Math.round(progress * 18 * 10) / 10;

  return {
    progress,
    latchesDetached,
    detachedPanels,
    crackGlow,
    seamGapPx,
    shakeAmpPx,
    isDropFrame,
  };
}
