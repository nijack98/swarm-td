import { SupplyCrateTierId } from './types';

/**
 * Exact waveform-measured audio cue timestamps (ms) for the Black Market
 * 5-tier Supply Crate reveal pipeline (`v0.16.0-alpha`).
 *
 * - `crate_arm.mp3` was trimmed at `170ms` (keeping `10ms` pre-roll before the
 *   initial attack) and re-encoded at 48kHz stereo 192kbps with libmp3lame.
 * - Post-trim Peak 1 lands at `80ms`, Peak 2 lock-in snaps at `1570ms`.
 * - `crate_roulette.mp3` runs at ~120 BPM (250ms beat step); tier cutoffs
 *   snap onto beat exits with a 120ms smooth fade-out.
 * - T4 drop snaps at `11200ms` (inside the 16.4s track).
 * - T5 fake-out peaks at `15000ms` and the mythic drop snaps at `16870ms`.
 */
export interface CrateRevealCueDef {
  src: string;
  durationMs: number;
  dropRevealMs: number;
  fakeoutPeakMs?: number;
}

export const CRATE_AUDIO_CUES = {
  arm: {
    src: '/audio/crate_arm.mp3',
    trimStartOriginalMs: 170,
    preRollMs: 10,
    peak1Ms: 80,
    peak2LockInMs: 1570,
    durationMs: 5004,
  },
  roulette: {
    src: '/audio/crate_roulette.mp3',
    durationMs: 19774,
    bpm: 120,
    beatStepMs: 250,
    fadeOutMs: 120,
    cutoffMsByTier: {
      t1: 1390,
      t2: 1890,
      t3: 2900,
      t4: 4400,
      t5: 5400,
    } as Readonly<Record<SupplyCrateTierId, number>>,
  },
  reveals: {
    t1: {
      src: '/audio/crate_t1.mp3',
      durationMs: 2014,
      dropRevealMs: 300,
    },
    t2: {
      src: '/audio/crate_t2.mp3',
      durationMs: 2014,
      dropRevealMs: 470,
    },
    t3: {
      src: '/audio/crate_t3.mp3',
      durationMs: 4414,
      dropRevealMs: 1620,
    },
    t4: {
      src: '/audio/crate_t4.mp3',
      durationMs: 16414,
      dropRevealMs: 11200,
    },
    t5: {
      src: '/audio/crate_t5.mp3',
      durationMs: 19894,
      fakeoutPeakMs: 15000,
      dropRevealMs: 16870,
    },
  } as Readonly<Record<SupplyCrateTierId, CrateRevealCueDef>>,
} as const;
