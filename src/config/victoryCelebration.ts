import { RunOutcome } from './types';

export type VictoryStarSlotKey =
  | 'normalClear'
  | 'perfectHp'
  | 'speedClear'
  | 'hardcoreClear'
  | 'endlessStar';

export interface EarnedVictoryStarSpec {
  key: VictoryStarSlotKey;
  orderIndex: number;
  slotIndex: number;
  hardcore: boolean;
  endless: boolean;
  launchAtMs: number;
  landAtMs: number;
  chimeHz: number;
}

export const VICTORY_STAR_INITIAL_DELAY_MS = 85;
export const VICTORY_STAR_STAGGER_MS = 140;
export const VICTORY_STAR_FLIGHT_MS = 340;

/** Escalating crystalline harmonic progression (`C5 -> E5 -> G5 -> B5 -> C6`). */
export const VICTORY_STAR_CHIME_FREQUENCIES_HZ = [
  523.25,
  659.25,
  783.99,
  987.77,
  1046.5,
] as const;

export const VICTORY_BIOMASS_TICK_START_MS = 210;
export const VICTORY_BIOMASS_TICK_DURATION_MS = 540;
export const VICTORY_HIGH_SCORE_TRIGGER_MS = 360;

/** Pooled GPU confetti/spark burst specs (`transform` + `opacity` only, zero layout shift). */
export interface VictoryConfettiSparkSpec {
  id: number;
  dxPx: number;
  dyPx: number;
  rotDeg: number;
  scale: number;
  delayMs: number;
  tone: 'warning' | 'accent' | 'star' | 'success';
}

export const VICTORY_HIGH_SCORE_CONFETTI_SPECS: readonly VictoryConfettiSparkSpec[] = [
  { id: 0, dxPx: -116, dyPx: -48, rotDeg: -145, scale: 1.0, delayMs: 0, tone: 'warning' },
  { id: 1, dxPx: -88, dyPx: -72, rotDeg: -95, scale: 0.85, delayMs: 25, tone: 'star' },
  { id: 2, dxPx: -54, dyPx: -82, rotDeg: -52, scale: 1.1, delayMs: 40, tone: 'accent' },
  { id: 3, dxPx: -18, dyPx: -88, rotDeg: -22, scale: 0.9, delayMs: 15, tone: 'warning' },
  { id: 4, dxPx: 22, dyPx: -86, rotDeg: 28, scale: 1.05, delayMs: 30, tone: 'star' },
  { id: 5, dxPx: 58, dyPx: -80, rotDeg: 64, scale: 0.88, delayMs: 45, tone: 'success' },
  { id: 6, dxPx: 92, dyPx: -68, rotDeg: 108, scale: 1.0, delayMs: 20, tone: 'warning' },
  { id: 7, dxPx: 118, dyPx: -44, rotDeg: 152, scale: 0.92, delayMs: 35, tone: 'accent' },
  { id: 8, dxPx: -104, dyPx: 24, rotDeg: -170, scale: 0.82, delayMs: 55, tone: 'star' },
  { id: 9, dxPx: -66, dyPx: 42, rotDeg: -120, scale: 0.95, delayMs: 65, tone: 'success' },
  { id: 10, dxPx: 68, dyPx: 40, rotDeg: 126, scale: 0.94, delayMs: 60, tone: 'warning' },
  { id: 11, dxPx: 106, dyPx: 22, rotDeg: 168, scale: 0.84, delayMs: 50, tone: 'star' },
] as const;

type VictoryOutcomeSlice = Pick<
  RunOutcome,
  | 'victory'
  | 'isPersonalBest'
  | 'biomassEarned'
  | 'biomassBankAfter'
  | 'starsEarnedThisRun'
  | 'newStarsCount'
>;

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

/**
 * Returns true strictly when a victorious run genuinely sets a new personal best score.
 */
export function shouldShowHighScoreCelebration(
  outcome: Pick<RunOutcome, 'victory' | 'isPersonalBest' | 'biomassEarned'>
): boolean {
  return Boolean(
    outcome.victory && outcome.isPersonalBest && outcome.biomassEarned > 0
  );
}

/**
 * Extracts the ordered list of Stars earned during this run along with their sequential
 * launch/land timestamps (`140 ms` stagger) and harmonic chime pitches (`C5 -> E5 -> G5...`).
 */
export function extractEarnedVictoryStars(
  starsEarnedThisRun: RunOutcome['starsEarnedThisRun'],
  includeStars = true
): EarnedVictoryStarSpec[] {
  if (!includeStars) return [];

  const orderedSlots: ReadonlyArray<{
    key: VictoryStarSlotKey;
    slotIndex: number;
    earned: boolean;
    hardcore: boolean;
    endless: boolean;
  }> = [
    {
      key: 'normalClear',
      slotIndex: 0,
      earned: Boolean(starsEarnedThisRun.normalClear),
      hardcore: false,
      endless: false,
    },
    {
      key: 'perfectHp',
      slotIndex: 1,
      earned: Boolean(starsEarnedThisRun.perfectHp),
      hardcore: false,
      endless: false,
    },
    {
      key: 'speedClear',
      slotIndex: 2,
      earned: Boolean(starsEarnedThisRun.speedClear),
      hardcore: false,
      endless: false,
    },
    {
      key: 'hardcoreClear',
      slotIndex: 3,
      earned: Boolean(starsEarnedThisRun.hardcoreClear),
      hardcore: true,
      endless: false,
    },
    {
      key: 'endlessStar',
      slotIndex: 4,
      earned: Boolean(starsEarnedThisRun.endlessStar),
      hardcore: false,
      endless: true,
    },
  ];

  const earned: EarnedVictoryStarSpec[] = [];
  for (const slot of orderedSlots) {
    if (!slot.earned) continue;
    const orderIndex = earned.length;
    const launchAtMs =
      VICTORY_STAR_INITIAL_DELAY_MS + orderIndex * VICTORY_STAR_STAGGER_MS;
    const landAtMs = launchAtMs + VICTORY_STAR_FLIGHT_MS;
    const chimeHz =
      VICTORY_STAR_CHIME_FREQUENCIES_HZ[
        Math.min(VICTORY_STAR_CHIME_FREQUENCIES_HZ.length - 1, orderIndex)
      ];
    earned.push({
      key: slot.key,
      orderIndex,
      slotIndex: slot.slotIndex,
      hardcore: slot.hardcore,
      endless: slot.endless,
      launchAtMs,
      landAtMs,
      chimeHz,
    });
  }
  return earned;
}

export function computeVictoryBiomassDisplayAtTime(
  outcome: Pick<RunOutcome, 'biomassEarned' | 'biomassBankAfter'>,
  elapsedMs: number,
  instantSettle = false
): {
  displayedEarned: number;
  displayedBank: number;
  progress01: number;
  completed: boolean;
} {
  const totalEarned = Math.max(0, Math.round(outcome.biomassEarned));
  const bankAfter = Math.max(0, Math.round(outcome.biomassBankAfter));
  const bankBefore = Math.max(0, bankAfter - totalEarned);

  if (instantSettle || totalEarned <= 0) {
    return {
      displayedEarned: totalEarned,
      displayedBank: bankAfter,
      progress01: 1,
      completed: true,
    };
  }

  if (!Number.isFinite(elapsedMs) || elapsedMs <= VICTORY_BIOMASS_TICK_START_MS) {
    return {
      displayedEarned: 0,
      displayedBank: bankBefore,
      progress01: 0,
      completed: false,
    };
  }

  const rawProgress =
    (elapsedMs - VICTORY_BIOMASS_TICK_START_MS) /
    Math.max(1, VICTORY_BIOMASS_TICK_DURATION_MS);
  if (rawProgress >= 1) {
    return {
      displayedEarned: totalEarned,
      displayedBank: bankAfter,
      progress01: 1,
      completed: true,
    };
  }

  const u = clamp01(rawProgress);
  const eased = 1 - Math.pow(1 - u, 3);
  const displayedEarned = Math.min(totalEarned, Math.round(totalEarned * eased));
  const displayedBank = Math.min(bankAfter, bankBefore + displayedEarned);

  return {
    displayedEarned,
    displayedBank,
    progress01: eased,
    completed: false,
  };
}

export interface ActiveFlyingStarFrame {
  orderIndex: number;
  slotIndex: number;
  progress01: number;
  hardcore: boolean;
  endless: boolean;
}

export interface VictoryCelebrationFrame {
  settled: boolean;
  landedStarCount: number;
  totalEarnedStars: number;
  newlyLandedStarIndices: number[];
  flyingStars: ActiveFlyingStarFrame[];
  displayedBiomassEarned: number;
  displayedBiomassBank: number;
  biomassProgress01: number;
  biomassJustLocked: boolean;
  showHighScoreBanner: boolean;
  highScoreBannerRevealed: boolean;
  highScoreChordJustFired: boolean;
}

/**
 * Pure, idempotent choreography controller for the Victory panel:
 * - Coordinates flying Star arcs, Biomass counter tick-up, and High Score celebration triggers.
 * - `skip()` is strictly idempotent: calling it once or repeatedly snaps immediately to exact
 *   final totals without ever losing awards, overshooting counters, or double-firing chimes.
 */
export function createVictoryCelebrationController(
  outcome: VictoryOutcomeSlice,
  options?: {
    includeStars?: boolean;
    reducedMotion?: boolean;
  }
) {
  const includeStars = options?.includeStars ?? true;
  const reducedMotion = Boolean(options?.reducedMotion);
  const earnedStars = extractEarnedVictoryStars(
    outcome.starsEarnedThisRun,
    includeStars
  );
  const showHighScoreBanner = shouldShowHighScoreCelebration(outcome);
  const totalEarned = Math.max(0, Math.round(outcome.biomassEarned));
  const bankAfter = Math.max(0, Math.round(outcome.biomassBankAfter));

  const lastStarLandMs =
    earnedStars.length > 0 ? earnedStars[earnedStars.length - 1].landAtMs : 0;
  const bioEndMs =
    totalEarned > 0
      ? VICTORY_BIOMASS_TICK_START_MS + VICTORY_BIOMASS_TICK_DURATION_MS
      : 0;
  const hsEndMs = showHighScoreBanner ? VICTORY_HIGH_SCORE_TRIGGER_MS + 520 : 0;
  const totalDurationMs = Math.max(lastStarLandMs, bioEndMs, hsEndMs, 180);

  let skipped = reducedMotion;
  const landedSet = new Set<number>(
    reducedMotion ? earnedStars.map((s) => s.orderIndex) : []
  );
  let biomassLocked = reducedMotion || totalEarned <= 0;
  let highScoreFired = reducedMotion || !showHighScoreBanner;

  const buildSettledFrame = (): VictoryCelebrationFrame => ({
    settled: true,
    landedStarCount: earnedStars.length,
    totalEarnedStars: earnedStars.length,
    newlyLandedStarIndices: [],
    flyingStars: [],
    displayedBiomassEarned: totalEarned,
    displayedBiomassBank: bankAfter,
    biomassProgress01: 1,
    biomassJustLocked: false,
    showHighScoreBanner,
    highScoreBannerRevealed: showHighScoreBanner,
    highScoreChordJustFired: false,
  });

  return {
    earnedStars,
    showHighScoreBanner,
    totalDurationMs,
    isSkipped: () => skipped,
    skip(): VictoryCelebrationFrame {
      skipped = true;
      for (const s of earnedStars) {
        landedSet.add(s.orderIndex);
      }
      biomassLocked = true;
      highScoreFired = true;
      return buildSettledFrame();
    },
    sample(elapsedMs: number): VictoryCelebrationFrame {
      if (skipped) {
        return buildSettledFrame();
      }

      const safeMs = Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0);
      const newlyLandedStarIndices: number[] = [];
      const flyingStars: ActiveFlyingStarFrame[] = [];

      for (const star of earnedStars) {
        if (safeMs >= star.landAtMs) {
          if (!landedSet.has(star.orderIndex)) {
            landedSet.add(star.orderIndex);
            newlyLandedStarIndices.push(star.orderIndex);
          }
        } else if (safeMs >= star.launchAtMs) {
          const p = clamp01(
            (safeMs - star.launchAtMs) / Math.max(1, VICTORY_STAR_FLIGHT_MS)
          );
          flyingStars.push({
            orderIndex: star.orderIndex,
            slotIndex: star.slotIndex,
            progress01: p,
            hardcore: star.hardcore,
            endless: star.endless,
          });
        }
      }

      const bio = computeVictoryBiomassDisplayAtTime(outcome, safeMs, false);
      let biomassJustLocked = false;
      if (bio.completed && !biomassLocked) {
        biomassLocked = true;
        biomassJustLocked = totalEarned > 0;
      }

      let highScoreChordJustFired = false;
      const highScoreBannerRevealed =
        showHighScoreBanner && safeMs >= VICTORY_HIGH_SCORE_TRIGGER_MS;
      if (highScoreBannerRevealed && !highScoreFired) {
        highScoreFired = true;
        highScoreChordJustFired = true;
      }

      const allDone =
        safeMs >= totalDurationMs &&
        landedSet.size >= earnedStars.length &&
        bio.completed &&
        (!showHighScoreBanner || highScoreFired);

      if (allDone) {
        skipped = true;
      }

      return {
        settled: allDone,
        landedStarCount: landedSet.size,
        totalEarnedStars: earnedStars.length,
        newlyLandedStarIndices,
        flyingStars,
        displayedBiomassEarned: bio.displayedEarned,
        displayedBiomassBank: bio.displayedBank,
        biomassProgress01: bio.progress01,
        biomassJustLocked,
        showHighScoreBanner,
        highScoreBannerRevealed,
        highScoreChordJustFired,
      };
    },
  };
}
