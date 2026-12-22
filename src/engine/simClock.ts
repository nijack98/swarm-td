import { FpsCap, SimSpeed } from '../config/types';

/** Ordered speed notches along the 270° radial speedometer arc (far-left to far-right). */
export const SPEED_NOTCHES: readonly SimSpeed[] = [0, 0.5, 1, 2, 3, 4, 5] as const;

/** Supported 3-stage Battery Saver / FPS Cap targets. */
export const FPS_CAP_OPTIONS: readonly FpsCap[] = [30, 60, 120] as const;

/**
 * Returns the minimum elapsed wall-clock milliseconds between rendered frames for a given FPS cap.
 * Applies a small vsync jitter tolerance (~1.4ms at 60 FPS, ~0.8ms at 120 FPS) so 60Hz/120Hz displays
 * do not drop to half refresh rate due to sub-millisecond rAF timestamp drift.
 */
export function getFrameCapThresholdMs(fpsCap: FpsCap): number {
  if (fpsCap <= 30) return 1000 / 30 - 1.8; // ~31.53ms -> steady 30 FPS on 60/120Hz
  if (fpsCap <= 60) return 1000 / 60 - 1.4; // ~15.27ms -> steady 60 FPS on 60/120Hz
  return 1000 / 120 - 0.8; // ~7.53ms -> up to 120 FPS on high-refresh displays
}

/**
 * Frame-rate limiter predicate used by SwarmEngine.loop().
 * Skipped rAF ticks do NOT advance `lastFrameTime`, so when the next frame renders,
 * `rawDt` includes the full wall-clock elapsed time fed into `computeSimulationSubsteps()`.
 * This guarantees identical enemy speed, fire rates, cooldowns, and DPS at 30, 60, and 120 FPS.
 */
export function shouldRenderFrame(elapsedMsSinceLastRender: number, fpsCap: FpsCap): boolean {
  if (elapsedMsSinceLastRender <= 0) return false;
  return elapsedMsSinceLastRender >= getFrameCapThresholdMs(fpsCap);
}

/**
 * Baseline 1x simulation pacing multiplier (37.5% slower than legacy 1.0x).
 * Scales enemy movement, spawn cadence, turret fire rates, and projectile speeds
 * uniformly so 1x feels calm and deliberate while 5x feels fast and readable.
 */
export const BASE_SIM_TIME_SCALE = 0.625;

/** Hard upper bound for a single physics/simulation substep (<= 0.033s). */
export const MAX_PHYSICS_STEP_DT = 1 / 60;

/** Maximum substeps per rendered frame to preserve full 5x fidelity without tunneling. */
export const MAX_SUBSTEPS_PER_FRAME = 16;

/** Maximum frame delta accepted from requestAnimationFrame before clamping. */
export const MAX_RAW_FRAME_DT = 0.05;

export interface SubstepPlan {
  count: number;
  stepDt: number;
  totalSimDt: number;
}

/**
 * Computes fixed-timestep-clamped substep count and per-step dt for a frame.
 * Guarantees every individual physics step is <= MAX_PHYSICS_STEP_DT (0.0167s <= 0.033s)
 * even at 5x speed and low frame rates, preventing waypoint overshoot and bullet tunneling.
 */
export function computeSimulationSubsteps(
  rawDt: number,
  speed: SimSpeed,
  isAttractMode = false
): SubstepPlan {
  const clampedRaw = Math.min(Math.max(rawDt, 0), MAX_RAW_FRAME_DT);
  const effectiveMult = isAttractMode ? 1 : speed;
  if (clampedRaw <= 0 || effectiveMult <= 0) {
    return { count: 0, stepDt: 0, totalSimDt: 0 };
  }

  const totalSimDt = clampedRaw * effectiveMult * BASE_SIM_TIME_SCALE;
  if (totalSimDt <= 1e-6) {
    return { count: 0, stepDt: 0, totalSimDt: 0 };
  }

  const rawCount = Math.ceil(totalSimDt / MAX_PHYSICS_STEP_DT);
  const count = Math.max(1, Math.min(MAX_SUBSTEPS_PER_FRAME, rawCount));
  const stepDt = Math.min(MAX_PHYSICS_STEP_DT, totalSimDt / count);

  return {
    count,
    stepDt,
    totalSimDt: stepDt * count,
  };
}

/** Speedometer arc starts at 135° (7:30 o'clock) and sweeps 270° clockwise to 405° (4:30 o'clock). */
export const DIAL_START_ANGLE_DEG = 135;
export const DIAL_SWEEP_ANGLE_DEG = 270;

export function getSpeedNotchIndex(speed: SimSpeed): number {
  const idx = SPEED_NOTCHES.indexOf(speed);
  return idx >= 0 ? idx : 2; // fallback to 1x
}

export function getNotchAngleDeg(notchIndex: number): number {
  const clamped = Math.max(0, Math.min(SPEED_NOTCHES.length - 1, notchIndex));
  const stepDeg = DIAL_SWEEP_ANGLE_DEG / (SPEED_NOTCHES.length - 1);
  return DIAL_START_ANGLE_DEG + clamped * stepDeg;
}

/**
 * Maps a pointer offset (dx, dy) relative to the radial dial center to the
 * nearest snapped speed notch along the 270° clockwise arc (0x .. 5x).
 */
export function snapPointerOffsetToSpeed(dx: number, dy: number): SimSpeed {
  const rawDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const deg = (rawDeg + 360) % 360;

  // Bottom 90° dead-zone (45°..135°) clamps cleanly to the nearer end notch
  if (deg > 45 && deg < 135) {
    return deg >= 90 ? SPEED_NOTCHES[0] : SPEED_NOTCHES[SPEED_NOTCHES.length - 1];
  }

  const cwFromStart = (deg - DIAL_START_ANGLE_DEG + 360) % 360;
  const stepDeg = DIAL_SWEEP_ANGLE_DEG / (SPEED_NOTCHES.length - 1);
  const idx = Math.max(
    0,
    Math.min(SPEED_NOTCHES.length - 1, Math.round(cwFromStart / stepDeg))
  );
  return SPEED_NOTCHES[idx];
}
