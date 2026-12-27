import { SupplyCrateTierId } from './types';
import {
  CRATE_AUDIO_ENVELOPES,
  ROULETTE_BEAT_TICKS_MS,
  sampleCrateAudioEnvelope,
  snapRouletteCutoffToBeatTick,
} from './crateAudioEnvelopes';

export {
  CRATE_AUDIO_ENVELOPES,
  ROULETTE_BEAT_TICKS_MS,
  sampleCrateAudioEnvelope,
  snapRouletteCutoffToBeatTick,
};

/**
 * Exact waveform-measured audio cue timestamps (ms) and 25 Hz spectral envelope hooks
 * for the Black Market Supply Crate reveal pipeline (`v0.16.8-alpha`).
 *
 * Extracted via 48 kHz mono PyAV/FFmpeg band-split PCM analysis:
 * - `crate_arm.mp3` (5,144ms): Peak 1 = `80ms` (`handoffHitMs = 40ms`), Peak 2 hydraulic latch lock = `1,570ms`.
 * - `crate_roulette.mp3` (14,322ms): `65` detected eighth-note beat ticks (`134 BPM`, `~223.5ms` grid); constant `4,700ms` beat-tick cutoff across all 5 tiers (rarity only scales post-lock reveal).
 * - `crate_t4.mp3` (16,871ms):
 *     handoffHitMs = `50ms`, riserStartMs = `4,150ms`,
 *     fakeoutDip = `10,750ms → 11,460ms` (sub-bass cutout + screaming 2.5 kHz+ wire riser),
 *     dropRevealMs = `11,520ms` (top RMS spikes: `11,560ms`, `11,840ms`, `12,100ms`).
 * - `crate_t5.mp3` (20,447ms):
 *     handoffHitMs = `50ms` (into `160ms` downbeat), riserStartMs = `1,500ms`,
 *     fakeoutPeakMs = `15,600ms`,
 *     fakeoutDip = `16,550ms → 17,280ms` (`RE-CALIBRATING` lights-out silence valley),
 *     dropRevealMs = `17,450ms` (top RMS spikes: `17,510ms`, `15,600ms`, `17,830ms`).
 */
export interface CrateRevealCueDef {
  src: string;
  durationMs: number;
  handoffHitMs: number;
  riserStartMs: number;
  dropRevealMs: number;
  /** Optional seek offset (ms) to trim leading digital silence on snappy low-tier chimes. */
  startOffsetMs?: number;
  fakeoutPeakMs?: number;
  fakeoutDipStartMs?: number;
  fakeoutDipEndMs?: number;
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

export const CRATE_ROULETTE_CONSTANT_CUTOFF_MS = 4915;

export const CRATE_AUDIO_CUES = {
  arm: {
    src: '/audio/crate_arm.mp3',
    trimStartOriginalMs: 170,
    preRollMs: 10,
    peak1Ms: 80,
    peak2LockInMs: 1570,
    armPostLockMs: 420,
    durationMs: 5144,
  },
  roulette: {
    src: '/audio/crate_roulette.mp3',
    durationMs: 14322,
    bpm: 134,
    beatStepMs: 223,
    fadeInMs: 90,
    tailFadeOutMs: 520,
    skipFadeOutMs: 80,
    fadeOutMs: 85,
    fixedCutoffMs: CRATE_ROULETTE_CONSTANT_CUTOFF_MS,
    cutoffMsByTier: {
      t1: CRATE_ROULETTE_CONSTANT_CUTOFF_MS,
      t2: CRATE_ROULETTE_CONSTANT_CUTOFF_MS,
      t3: CRATE_ROULETTE_CONSTANT_CUTOFF_MS,
      t4: CRATE_ROULETTE_CONSTANT_CUTOFF_MS,
      t5: CRATE_ROULETTE_CONSTANT_CUTOFF_MS,
    } as Readonly<Record<SupplyCrateTierId, number>>,
  },
  /** Tight beat-tick crossfade window (`~60–100ms`) for zero-gap roulette -> rarity music switch. */
  handoffCrossfadeMs: 80,
  lockInHoldMs: 680,
  rarityFadeInMs: 140,
  reveals: {
    t1: {
      src: '/audio/crate_t1.mp3',
      durationMs: 2071,
      handoffHitMs: 310,
      riserStartMs: 0,
      dropRevealMs: 320,
      startOffsetMs: 220,
    },
    t2: {
      src: '/audio/crate_t2.mp3',
      durationMs: 2071,
      handoffHitMs: 230,
      riserStartMs: 140,
      dropRevealMs: 480,
    },
    t3: {
      src: '/audio/crate_t3.mp3',
      durationMs: 4537,
      handoffHitMs: 60,
      riserStartMs: 800,
      dropRevealMs: 1690,
    },
    t4: {
      src: '/audio/crate_t4.mp3',
      durationMs: 16871,
      handoffHitMs: 50,
      riserStartMs: 4150,
      fakeoutDipStartMs: 10750,
      fakeoutDipEndMs: 11460,
      dropRevealMs: 11520,
      topRmsSpikesMs: [11560, 11840, 12100],
      topOnsetSpikesMs: [11520, 11070, 11770],
    },
    t5: {
      src: '/audio/crate_t5.mp3',
      durationMs: 20447,
      handoffHitMs: 50,
      riserStartMs: 1500,
      fakeoutPeakMs: 15600,
      fakeoutDipStartMs: 16550,
      fakeoutDipEndMs: 17280,
      dropRevealMs: 17450,
      topRmsSpikesMs: [17510, 15600, 17830],
      topOnsetSpikesMs: [17450, 15600, 15950],
    },
  } as Readonly<Record<SupplyCrateTierId, CrateRevealCueDef>>,
} as const;

const MAX_SHAKE_BY_TIER: Record<SupplyCrateTierId, number> = {
  t1: 1.8,
  t2: 2.8,
  t3: 4.4,
  t4: 7.2,
  t5: 10.4,
};

export interface TierSpotlightBeamSpec {
  id: string;
  angleDeg: number;
  kind: 'fixed' | 'sweeper-left' | 'sweeper-right';
  /** Escalating ignition order: 0 = center (0°), 1 = inner pair, 2 = outer pair, 3 = T5 sweepers */
  staggerGroup: 0 | 1 | 2 | 3;
}

export interface TierSpotlightVisualProfile {
  tierId: SupplyCrateTierId;
  /** Peak opacity of lit volumetric shafts (`T1` dim wash `0.30` -> `T5` full flare `1.0`). */
  peakBeamOpacity: number;
  /** Horizontal width multiplier on overhead/angled shafts (`T1` soft wash -> `T2-T5` crisp shafts). */
  coneWidthScale: number;
  /** Floor reflection pool opacity target during lock-in & reveal pedestal. */
  floorPoolPeak: number;
  /** Extra rim highlight intensity on brushed-steel bevels. */
  rimAccentBoost: number;
  /** Pulsing volumetric core glow intensity behind crate/reward (`0` on `T1`, strong on `T4/T5`). */
  coreGlowPeak: number;
  /** Subtle gentle angular sweep oscillation (deg) on angled shafts (`T4/T5`). */
  angleOscillationDeg: number;
  /** Pooled drifting dust/spark motes inside lit beam volume (`T4/T5` only). */
  showDustMotes: boolean;
  /** Rotating radial prismatic/golden halo burst (`T5` Mythic signature). */
  showMythicHalo: boolean;
  /** Crisp lock-in flash burst when winning crate halts (`T3–T5`, strongest on `T5`). */
  lockInFlashPeak: number;
}

const TIER_SPOTLIGHT_PROFILES: Readonly<Record<SupplyCrateTierId, TierSpotlightVisualProfile>> = {
  t1: {
    tierId: 't1',
    peakBeamOpacity: 0.3,
    coneWidthScale: 1.28,
    floorPoolPeak: 0.34,
    rimAccentBoost: 0,
    coreGlowPeak: 0,
    angleOscillationDeg: 0,
    showDustMotes: false,
    showMythicHalo: false,
    lockInFlashPeak: 0,
  },
  t2: {
    tierId: 't2',
    peakBeamOpacity: 0.78,
    coneWidthScale: 0.96,
    floorPoolPeak: 0.68,
    rimAccentBoost: 0.22,
    coreGlowPeak: 0.16,
    angleOscillationDeg: 0,
    showDustMotes: false,
    showMythicHalo: false,
    lockInFlashPeak: 0.18,
  },
  t3: {
    tierId: 't3',
    peakBeamOpacity: 0.88,
    coneWidthScale: 0.9,
    floorPoolPeak: 0.82,
    rimAccentBoost: 0.34,
    coreGlowPeak: 0.38,
    angleOscillationDeg: 2.4,
    showDustMotes: false,
    showMythicHalo: false,
    lockInFlashPeak: 0.42,
  },
  t4: {
    tierId: 't4',
    peakBeamOpacity: 0.94,
    coneWidthScale: 0.86,
    floorPoolPeak: 0.92,
    rimAccentBoost: 0.48,
    coreGlowPeak: 0.76,
    angleOscillationDeg: 7.2,
    showDustMotes: true,
    showMythicHalo: false,
    lockInFlashPeak: 0.7,
  },
  t5: {
    tierId: 't5',
    peakBeamOpacity: 1.0,
    coneWidthScale: 0.84,
    floorPoolPeak: 1.0,
    rimAccentBoost: 0.64,
    coreGlowPeak: 1.0,
    angleOscillationDeg: 9.8,
    showDustMotes: true,
    showMythicHalo: true,
    lockInFlashPeak: 1.0,
  },
};

export function getTierSpotlightProfile(
  tierId: SupplyCrateTierId
): TierSpotlightVisualProfile {
  return TIER_SPOTLIGHT_PROFILES[tierId] ?? TIER_SPOTLIGHT_PROFILES.t1;
}

const SPOTLIGHTS_T1_T2: readonly TierSpotlightBeamSpec[] = [
  { id: 'spot-0', angleDeg: 0, kind: 'fixed', staggerGroup: 0 },
] as const;

const SPOTLIGHTS_T3: readonly TierSpotlightBeamSpec[] = [
  { id: 'spot-0', angleDeg: 0, kind: 'fixed', staggerGroup: 0 },
  { id: 'spot-l45', angleDeg: -45, kind: 'fixed', staggerGroup: 1 },
  { id: 'spot-r45', angleDeg: 45, kind: 'fixed', staggerGroup: 1 },
] as const;

const SPOTLIGHTS_T4: readonly TierSpotlightBeamSpec[] = [
  { id: 'spot-l60', angleDeg: -60, kind: 'fixed', staggerGroup: 2 },
  { id: 'spot-l30', angleDeg: -30, kind: 'fixed', staggerGroup: 1 },
  { id: 'spot-0', angleDeg: 0, kind: 'fixed', staggerGroup: 0 },
  { id: 'spot-r30', angleDeg: 30, kind: 'fixed', staggerGroup: 1 },
  { id: 'spot-r60', angleDeg: 60, kind: 'fixed', staggerGroup: 2 },
] as const;

const SPOTLIGHTS_T5: readonly TierSpotlightBeamSpec[] = [
  ...SPOTLIGHTS_T4,
  { id: 'spot-sweep-left', angleDeg: -26, kind: 'sweeper-left', staggerGroup: 3 },
  { id: 'spot-sweep-right', angleDeg: 26, kind: 'sweeper-right', staggerGroup: 3 },
] as const;

/**
 * Exact Tier Spotlight Rig counts & angles (`v0.17.2-alpha`):
 * - T1: 1 subtle dim overhead wash (`0°`)
 * - T2: 1 crisp overhead spotlight shaft (`0°`) + soft rim accent
 * - T3: 3 spotlights — center top flare (`0°`) + 2 angled crossing side beams (`-45°`, `+45°`)
 * - T4: 5 sweeping/intersecting volumetric shafts (`-60°`, `-30°`, `0°`, `+30°`, `+60°`) + pulsing core glow + motes
 * - T5: 7 converging golden/prismatic light shafts (`5` overhead/angled + `2` wide sweepers) + rotating radial halo + lock-in flash
 */
export function getTierSpotlightSpecs(
  tierId: SupplyCrateTierId
): readonly TierSpotlightBeamSpec[] {
  if (tierId === 't1' || tierId === 't2') return SPOTLIGHTS_T1_T2;
  if (tierId === 't3') return SPOTLIGHTS_T3;
  if (tierId === 't4') return SPOTLIGHTS_T4;
  return SPOTLIGHTS_T5;
}

/**
 * Escalating theatrical ignition stagger:
 * - Arming / Roulette / Locked: overhead (`0°`, staggerGroup 0) washes & locks first.
 * - Building: center (`0°`) -> inner pair (`±45°`/`±30°`) -> outer pair (`±60°`) -> T5 side sweepers.
 * - Detonating / Revealed: all spotlights for the rolled tier flare wide.
 */
export function isSpotlightBeamIgnited(
  beam: TierSpotlightBeamSpec,
  phase: CrateRevealPhase | 'idle',
  buildProgress: number
): boolean {
  if (phase === 'idle') return false;
  if (phase === 'arming' || phase === 'roulette' || phase === 'locked') {
    return beam.staggerGroup === 0;
  }
  if (phase === 'detonating' || phase === 'revealed') {
    return true;
  }
  if (beam.staggerGroup === 0) return true;
  if (beam.staggerGroup === 1) return buildProgress >= 0.1;
  if (beam.staggerGroup === 2) return buildProgress >= 0.28;
  return buildProgress >= 0.46;
}

export interface CrateBreakApartState {
  progress: number;
  latchesDetached: boolean;
  /** During build-up: count of sheared clamp/bolt stages (`0..3` at 35%, 60%, 85%); `6` on ballistic drop. */
  detachedPanels: number;
  crackGlow: number;
  /** Clamped tight (`<= 14px`) during build-up so the crate strains & snaps back between bass kicks instead of floating open. */
  seamGapPx: number;
  shakeAmpPx: number;
  isDropFrame: boolean;
  rms: number;
  low: number;
  high: number;
  bassPunch: number;
  inFakeoutDip: boolean;
  fakeoutDipDepth: number;
}

/** True on the exact audio playback frame when the drop impact hits. */
export function shouldTriggerCrateDrop(
  tierId: SupplyCrateTierId,
  elapsedAudioMs: number
): boolean {
  return elapsedAudioMs >= CRATE_AUDIO_CUES.reveals[tierId].dropRevealMs;
}

/**
 * Audio-envelope-driven crate strain, bolt-shear staging (`35% / 60% / 85%`),
 * fake-out dip silence hold, and tight clamped seam tension (`<= 14px` until `dropMs`).
 */
export function computeCrateBreakApartStage(
  tierId: SupplyCrateTierId,
  elapsedAudioMs: number,
  reducedMotion = false
): CrateBreakApartState {
  const dropMs = CRATE_AUDIO_CUES.reveals[tierId].dropRevealMs;
  const progress = Math.max(0, Math.min(1, elapsedAudioMs / Math.max(1, dropMs)));
  const isDropFrame = elapsedAudioMs >= dropMs;
  const env = sampleCrateAudioEnvelope(tierId, elapsedAudioMs);

  // Staged mechanical clamp & corner-bolt shears at 35%, 60%, and 85% of the build-up
  const latchesDetached = isDropFrame || progress >= 0.35;
  const detachedPanels = isDropFrame
    ? 6
    : progress >= 0.85
      ? 3
      : progress >= 0.6
        ? 2
        : progress >= 0.35
          ? 1
          : 0;

  // Envelope-driven tremor: ramps with build progress + live RMS and spikes sharply on low-end kicks
  const envelopeEnergy = 0.42 + env.rms * 0.58 + env.low * 0.34 + env.bassPunch * 0.48;
  let rawShake = MAX_SHAKE_BY_TIER[tierId] * Math.pow(progress, 1.35) * envelopeEnergy;

  // Pre-drop fake-out dip (`RE-CALIBRATING` lights-out silence hold on T4/T5): drop eerie-still!
  if (env.inFakeoutDip && !isDropFrame) {
    rawShake *= 1 - env.fakeoutDipDepth * 0.84;
  }

  const shakeAmpPx = reducedMotion ? Math.min(1.1, rawShake * 0.11) : rawShake;

  // Inner cavity glow scales with RMS + high-frequency riser sparks, dimming eerily during fake-out dip
  const dipDim = env.inFakeoutDip && !isDropFrame ? 1 - env.fakeoutDipDepth * 0.72 : 1;
  const crackGlow = Math.max(
    0.08,
    Math.min(1, (0.24 + progress * 0.48 + env.rms * 0.22 + env.high * 0.16) * dipDim)
  );

  // Tight clamped seam strain (`1.2px -> 14.0px` max, pulsing open on bass hits and snapping back tight!)
  const rawStrain =
    1.2 +
    Math.pow(progress, 1.25) * 5.8 +
    env.low * 3.6 +
    env.bassPunch * 3.4;
  const clampedStrain = env.inFakeoutDip
    ? Math.max(2.0, rawStrain * (1 - env.fakeoutDipDepth * 0.55))
    : rawStrain;
  const seamGapPx = isDropFrame
    ? 24
    : Math.min(14, Math.round(clampedStrain * 10) / 10);

  return {
    progress,
    latchesDetached,
    detachedPanels,
    crackGlow,
    seamGapPx,
    shakeAmpPx,
    isDropFrame,
    rms: env.rms,
    low: env.low,
    high: env.high,
    bassPunch: env.bassPunch,
    inFakeoutDip: env.inFakeoutDip && !isDropFrame,
    fakeoutDipDepth: isDropFrame ? 0 : env.fakeoutDipDepth,
  };
}
