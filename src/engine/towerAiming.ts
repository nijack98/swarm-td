import { LevelDef, WORLD_HEIGHT, WORLD_WIDTH, getLevelDimensions } from '../config/types';

export const MORTAR_TOO_CLOSE_REASON = 'Too close (minimum range)';
export const MORTAR_DEFAULT_MIN_RANGE = 72;
export const MORTAR_TARGET_MARGIN = 22;
/** Mortar scatter multiplier when aiming right at `minRange` (tight & reliable). */
export const MORTAR_SCATTER_CLOSE_MULT = 0.55;
/** Mortar scatter multiplier at long/global range (`>= MORTAR_SCATTER_MAX_DIST`). */
export const MORTAR_SCATTER_FAR_MULT = 1.65;
/** Distance (world units) at which Mortar scatter reaches its full long-range multiplier. */
export const MORTAR_SCATTER_MAX_DIST = 680;
export const MORTAR_MIN_SCATTER_RADIUS = 8;

export interface MortarTargetValidation {
  valid: boolean;
  distance: number;
  minRange: number;
  reason: string | null;
}

/**
 * Clamps a Mortar target coordinate cleanly inside playable map bounds.
 */
export function clampMortarTargetPoint(
  x: number,
  y: number,
  worldWidth: number = WORLD_WIDTH,
  worldHeight: number = WORLD_HEIGHT
): { x: number; y: number } {
  return {
    x: Math.max(MORTAR_TARGET_MARGIN, Math.min(worldWidth - MORTAR_TARGET_MARGIN, x)),
    y: Math.max(MORTAR_TARGET_MARGIN, Math.min(worldHeight - MORTAR_TARGET_MARGIN, y)),
  };
}

/**
 * Validates whether a Mortar target zone lies outside the tower's minimum range dead-zone.
 */
export function validateMortarTargetPoint(
  towerX: number,
  towerY: number,
  targetX: number,
  targetY: number,
  minRange: number = MORTAR_DEFAULT_MIN_RANGE
): MortarTargetValidation {
  const distance = Math.hypot(targetX - towerX, targetY - towerY);
  if (distance < minRange) {
    return {
      valid: false,
      distance,
      minRange,
      reason: MORTAR_TOO_CLOSE_REASON,
    };
  }
  return {
    valid: true,
    distance,
    minRange,
    reason: null,
  };
}

/**
 * Computes a neutral initial Stage-2 Mortar aim point cleanly outside `minRange`
 * toward the center of the arena WITHOUT auto-snapping to any road/track point.
 */
export function computeInitialMortarTargetPoint(
  towerX: number,
  towerY: number,
  minRange: number = MORTAR_DEFAULT_MIN_RANGE,
  worldWidth: number = WORLD_WIDTH,
  worldHeight: number = WORLD_HEIGHT
): { x: number; y: number } {
  const centerX = worldWidth * 0.5;
  const centerY = worldHeight * 0.5;
  let dx = centerX - towerX;
  let dy = centerY - towerY;
  const len = Math.hypot(dx, dy);
  if (len < 1) {
    dx = 1;
    dy = 0;
  } else {
    dx /= len;
    dy /= len;
  }
  const offsetDist = Math.max(minRange + 58, 130);
  const candidate = clampMortarTargetPoint(
    towerX + dx * offsetDist,
    towerY + dy * offsetDist,
    worldWidth,
    worldHeight
  );
  if (Math.hypot(candidate.x - towerX, candidate.y - towerY) >= minRange + 4) {
    return candidate;
  }
  // Fallback opposite direction if clamped near edge
  return clampMortarTargetPoint(
    towerX - dx * offsetDist,
    towerY - dy * offsetDist,
    worldWidth,
    worldHeight
  );
}

/**
 * Scales a Mortar's base scatter radius proportionally with distance from the Mortar to its target:
 * - Near `minRange` (72u): tight `0.55x` scatter.
 * - Mid range (~320u): roughly `1.00x` base Track C scatter.
 * - Long/global range (`>= 680u`): wide `1.65x` scatter.
 *
 * Because Track C (*Accuracy & Splash*) lowers `baseScatterRadius`, upgrading Track C
 * meaningfully tightens long-range accuracy as well as close-range precision.
 */
export function computeMortarDistanceScatterRadius(
  baseScatterRadius: number,
  towerX: number,
  towerY: number,
  targetX: number,
  targetY: number,
  minRange: number = MORTAR_DEFAULT_MIN_RANGE
): number {
  const safeBase = Math.max(0, baseScatterRadius);
  if (safeBase <= 0) return 0;
  const dist = Math.hypot(targetX - towerX, targetY - towerY);
  const span = Math.max(1, MORTAR_SCATTER_MAX_DIST - minRange);
  const t = Math.max(0, Math.min(1, (dist - minRange) / span));
  const distMult =
    MORTAR_SCATTER_CLOSE_MULT +
    t * (MORTAR_SCATTER_FAR_MULT - MORTAR_SCATTER_CLOSE_MULT);
  return Math.max(MORTAR_MIN_SCATTER_RADIUS, Math.round(safeBase * distMult));
}

/**
 * Samples a uniform point inside a Mortar's circular scatter disk around its target point.
 */
export function sampleMortarImpactPoint(
  targetX: number,
  targetY: number,
  scatterRadius: number,
  randAngle01: number,
  randRadius01: number,
  worldWidth: number = WORLD_WIDTH,
  worldHeight: number = WORLD_HEIGHT
): { x: number; y: number } {
  const safeScatter = Math.max(0, scatterRadius);
  const angle = randAngle01 * Math.PI * 2;
  const r = Math.sqrt(Math.max(0, Math.min(1, randRadius01))) * safeScatter;
  return clampMortarTargetPoint(
    targetX + Math.cos(angle) * r,
    targetY + Math.sin(angle) * r,
    worldWidth,
    worldHeight
  );
}

/**
 * Computes shortest signed angular delta in [-PI, PI].
 */
export function normalizeAngleDelta(a: number, b: number): number {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export const RAILGUN_CORE_RATIO = 0.8;

/**
 * Returns the Railgun's target acquisition range (strictly the first 80% full-damage core).
 */
export function getRailgunAcquisitionRange(totalRange: number): number {
  return Math.max(0, totalRange) * RAILGUN_CORE_RATIO;
}

/**
 * Returns true if an enemy point lies inside a Railgun's locked directional cone and range.
 */
export function isPointInRailgunCone(
  towerX: number,
  towerY: number,
  aimAngle: number,
  coneAngleRad: number,
  range: number,
  enemyX: number,
  enemyY: number
): boolean {
  const dx = enemyX - towerX;
  const dy = enemyY - towerY;
  const distSq = dx * dx + dy * dy;
  if (distSq > range * range) return false;
  if (distSq < 1e-4) return true;
  const enemyAngle = Math.atan2(dy, dx);
  return Math.abs(normalizeAngleDelta(enemyAngle, aimAngle)) <= coneAngleRad * 0.5;
}

/**
 * Returns true only if an enemy lies inside the Railgun's 80% full-damage core
 * acquisition zone so the Railgun never wastes shots nicking edge-of-tail stragglers.
 */
export function isPointInRailgunAcquisitionCore(
  towerX: number,
  towerY: number,
  aimAngle: number,
  coneAngleRad: number,
  totalRange: number,
  enemyX: number,
  enemyY: number
): boolean {
  return isPointInRailgunCone(
    towerX,
    towerY,
    aimAngle,
    coneAngleRad,
    getRailgunAcquisitionRange(totalRange),
    enemyX,
    enemyY
  );
}

/**
 * Computes stepped Railgun pierce damage falloff across its 80/20 range profile:
 * - 0% – 80%:   100% damage (1.00)
 * - 80% – 85%:   85% damage (0.85)
 * - 85% – 90%:   70% damage (0.70)
 * - 90% – 95%:   55% damage (0.55)
 * - 95% – 100%:  40% damage (0.40)
 * - > 100%:       0% damage (0.00)
 */
export function getRailgunDamageFalloffMultiplier(
  distance: number,
  totalRange: number
): number {
  if (totalRange <= 0 || distance < 0) return 0;
  const ratio = distance / totalRange;
  const eps = 1e-9;
  if (ratio <= 0.8 + eps) return 1.0;
  if (ratio <= 0.85 + eps) return 0.85;
  if (ratio <= 0.9 + eps) return 0.7;
  if (ratio <= 0.95 + eps) return 0.55;
  if (ratio <= 1.0 + eps) return 0.4;
  return 0;
}

/**
 * Computes a sensible initial Railgun aim angle facing the nearest lane midpoint or center.
 */
export function computeDefaultRailgunAimAngle(
  towerX: number,
  towerY: number,
  level: LevelDef
): number {
  const { width: mapW, height: mapH } = getLevelDimensions(level);
  let bestX = mapW * 0.5;
  let bestY = mapH * 0.5;
  let bestDistSq = Infinity;

  for (const node of level.nodes) {
    if (node.kind === 'junction') {
      const dx = node.x - towerX;
      const dy = node.y - towerY;
      const dSq = dx * dx + dy * dy;
      if (dSq > 16 && dSq < bestDistSq) {
        bestDistSq = dSq;
        bestX = node.x;
        bestY = node.y;
      }
    }
  }

  return Math.atan2(bestY - towerY, bestX - towerX);
}

/**
 * Computes safe viewport-clamped center coordinates for the 3-button Radial Wheel
 * so buttons never clip off mobile or desktop screen edges.
 */
export function computeRadialWheelCenter(
  anchorX: number,
  anchorY: number,
  containerWidth: number,
  containerHeight: number,
  marginX = 112,
  marginTop = 94,
  marginBottom = 104
): { x: number; y: number } {
  const minX = Math.min(marginX, containerWidth * 0.5);
  const maxX = Math.max(minX, containerWidth - marginX);
  const minY = Math.min(marginTop, containerHeight * 0.5);
  const maxY = Math.max(minY, containerHeight - marginBottom);
  return {
    x: Math.max(minX, Math.min(maxX, anchorX)),
    y: Math.max(minY, Math.min(maxY, anchorY)),
  };
}

// =============================================================================
// v0.18.5-alpha: TIERED TURRET TURN SPEEDS, FIRE-GATE & STICKY TARGETING
// =============================================================================

import { TargetPriority, TowerActivePathId } from '../config/types';

export interface TurretAimConfig {
  readonly exempt: boolean;
  readonly turnSpeedDeg: number;
  readonly aimToleranceDeg: number;
  readonly streamSweepAngleDeg: number;
  readonly stickyLeadMargin: number;
  readonly stickyDwellSec: number;
  readonly instantVisualSnap?: boolean;
}

const DEG_TO_RAD = Math.PI / 180;

const EXEMPT_AIM_CONFIG: TurretAimConfig = Object.freeze({
  exempt: true,
  turnSpeedDeg: 0,
  aimToleranceDeg: 180,
  streamSweepAngleDeg: 0,
  stickyLeadMargin: 0.12,
  stickyDwellSec: 0.3,
});

export const TURRET_AIM_CONFIGS: Readonly<Record<string, TurretAimConfig>> = Object.freeze({
  // Exempt / Omni (zero barrel turn delay)
  radar: EXEMPT_AIM_CONFIG,
  barricade: EXEMPT_AIM_CONFIG,
  thumper: EXEMPT_AIM_CONFIG,
  emp: EXEMPT_AIM_CONFIG,
  cryo: EXEMPT_AIM_CONFIG, // Base & Path B are 360° pulses; Path A overridden below

  // Stream & Beam (180–260 deg/s)
  pyro: Object.freeze({
    exempt: false,
    turnSpeedDeg: 220,
    aimToleranceDeg: 22,
    streamSweepAngleDeg: 40,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.3,
  }),
  acid: Object.freeze({
    exempt: false,
    turnSpeedDeg: 235,
    aimToleranceDeg: 22,
    streamSweepAngleDeg: 40,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.3,
  }),
  helios: Object.freeze({
    exempt: false,
    turnSpeedDeg: 240,
    aimToleranceDeg: 20,
    streamSweepAngleDeg: 0,
    stickyLeadMargin: 0.14,
    stickyDwellSec: 0.35,
  }),

  // Nimble Rotational (300–540 deg/s, 15–25° fire-gate)
  vulcan: Object.freeze({
    exempt: false,
    turnSpeedDeg: 420,
    aimToleranceDeg: 20,
    streamSweepAngleDeg: 0,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.3,
  }),
  marksman: Object.freeze({
    exempt: false,
    turnSpeedDeg: 460,
    aimToleranceDeg: 15,
    streamSweepAngleDeg: 0,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.32,
  }),
  ripper: Object.freeze({
    exempt: false,
    turnSpeedDeg: 440,
    aimToleranceDeg: 20,
    streamSweepAngleDeg: 0,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.3,
  }),
  gunboat: Object.freeze({
    exempt: false,
    turnSpeedDeg: 360,
    aimToleranceDeg: 20,
    streamSweepAngleDeg: 0,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.3,
  }),
  torpedo_barge: Object.freeze({
    exempt: false,
    turnSpeedDeg: 320,
    aimToleranceDeg: 22,
    streamSweepAngleDeg: 0,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.3,
  }),
  flak: Object.freeze({
    exempt: false,
    turnSpeedDeg: 315,
    aimToleranceDeg: 22,
    streamSweepAngleDeg: 0,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.3,
  }),
  tesla: Object.freeze({
    exempt: false,
    turnSpeedDeg: 540,
    aimToleranceDeg: 25,
    streamSweepAngleDeg: 0,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.28,
    instantVisualSnap: true,
  }),

  // Heavy / Fixed-Aim (120–210 deg/s, 10–15° fire-gate)
  railgun: Object.freeze({
    exempt: false,
    turnSpeedDeg: 165,
    aimToleranceDeg: 12,
    streamSweepAngleDeg: 0,
    stickyLeadMargin: 0.14,
    stickyDwellSec: 0.35,
  }),
  mortar: Object.freeze({
    exempt: false,
    turnSpeedDeg: 145,
    aimToleranceDeg: 14,
    streamSweepAngleDeg: 0,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.35,
  }),
});

const PATH_OVERRIDES: Readonly<Record<string, TurretAimConfig>> = Object.freeze({
  'vulcan|A': Object.freeze({
    exempt: false,
    turnSpeedDeg: 340,
    aimToleranceDeg: 22,
    streamSweepAngleDeg: 0,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.3,
  }),
  'vulcan|B': Object.freeze({
    exempt: false,
    turnSpeedDeg: 480,
    aimToleranceDeg: 18,
    streamSweepAngleDeg: 0,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.3,
  }),
  'pyro|B': Object.freeze({
    exempt: false,
    turnSpeedDeg: 340,
    aimToleranceDeg: 20,
    streamSweepAngleDeg: 0,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.3,
  }),
  'acid|B': Object.freeze({
    exempt: false,
    turnSpeedDeg: 205,
    aimToleranceDeg: 24,
    streamSweepAngleDeg: 42,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.3,
  }),
  'cryo|A': Object.freeze({
    exempt: false,
    turnSpeedDeg: 380,
    aimToleranceDeg: 18,
    streamSweepAngleDeg: 0,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.3,
  }),
  'gunboat|B': Object.freeze({
    exempt: false,
    turnSpeedDeg: 310,
    aimToleranceDeg: 18,
    streamSweepAngleDeg: 0,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.32,
  }),
  'tesla|B': Object.freeze({
    exempt: false,
    turnSpeedDeg: 390,
    aimToleranceDeg: 22,
    streamSweepAngleDeg: 0,
    stickyLeadMargin: 0.12,
    stickyDwellSec: 0.3,
    instantVisualSnap: false,
  }),
});

/**
 * Resolves the data-driven aiming/turn-speed/sticky-targeting config for any turret & branch.
 */
export function resolveTurretAimConfig(
  towerId: string,
  pathId: TowerActivePathId = 'none',
  pathTier = 0
): TurretAimConfig {
  if (pathTier > 0 && pathId !== 'none') {
    const key = `${towerId}|${pathId}`;
    const override = PATH_OVERRIDES[key];
    if (override) return override;
  }
  return TURRET_AIM_CONFIGS[towerId] ?? EXEMPT_AIM_CONFIG;
}

/**
 * Fixed-timestep rotation along the shortest arc across `-PI / +PI`, clamped so barrels
 * never overshoot or jitter under large `dt` or `5x` speed.
 */
export function stepTurretRotation(
  currentAngle: number,
  targetAngle: number,
  turnSpeedDeg: number,
  dt: number
): { angle: number; remainingDeltaRad: number } {
  const safeDt = Math.max(0, Number.isFinite(dt) ? dt : 0);
  const delta = normalizeAngleDelta(targetAngle, currentAngle);
  const absDelta = Math.abs(delta);
  if (absDelta <= 1e-6) {
    return {
      angle: normalizeAngleDelta(targetAngle, 0),
      remainingDeltaRad: 0,
    };
  }
  const maxStep = Math.max(0, turnSpeedDeg) * DEG_TO_RAD * safeDt;
  const step = Math.min(absDelta, maxStep);
  const nextRaw = currentAngle + (delta >= 0 ? step : -step);
  const angle = normalizeAngleDelta(nextRaw, 0);
  const remainingDeltaRad = Math.abs(normalizeAngleDelta(targetAngle, angle));
  return { angle, remainingDeltaRad };
}

/**
 * Returns true if the barrel is aligned within `aimToleranceDeg` of its target.
 */
export function isWithinAimTolerance(
  remainingDeltaRad: number,
  aimToleranceDeg: number
): boolean {
  return Math.abs(remainingDeltaRad) <= Math.max(0, aimToleranceDeg) * DEG_TO_RAD + 1e-6;
}

/**
 * Stream-ribbon Option 1:
 * - Small tracking turns (`<= streamSweepAngleDeg`): emit continuously so ribbon curves smoothly.
 * - Large flips (`> streamSweepAngleDeg`): cleanly sever active ribbon segment and hold new emission
 *   until the barrel re-enters `aimToleranceDeg`.
 */
export function evaluateStreamTurnAction(
  remainingDeltaRad: number,
  aimToleranceDeg: number,
  streamSweepAngleDeg: number,
  wasSevered: boolean
): 'emit' | 'sever_and_hold' {
  const absDeg = Math.abs(remainingDeltaRad) / DEG_TO_RAD;
  if (absDeg > streamSweepAngleDeg + 1e-5) {
    return 'sever_and_hold';
  }
  if (wasSevered && absDeg > aimToleranceDeg + 1e-5) {
    return 'sever_and_hold';
  }
  return 'emit';
}

export interface StickyTargetDecisionInput {
  priority: TargetPriority;
  lockedValid: boolean;
  lockedIdx: number;
  challengerIdx: number;
  lockedMetric: number;
  challengerMetric: number;
  dwellElapsed: number;
  stickyLeadMargin: number;
  stickyDwellSec: number;
  manualOverride?: boolean;
}

/**
 * Anti-flicker sticky target decision helper:
 * - Dead/invalid/exited lock OR manual priority override -> switch immediately (zero pause).
 * - Valid lock -> keep target unless challenger beats active rule by `stickyLeadMargin` OR
 *   minimum dwell (`stickyDwellSec`) has elapsed.
 */
export function shouldSwitchStickyTarget(input: StickyTargetDecisionInput): boolean {
  if (input.manualOverride || !input.lockedValid || input.lockedIdx < 0) {
    return true;
  }
  if (input.challengerIdx < 0 || input.challengerIdx === input.lockedIdx) {
    return false;
  }
  const margin = Math.max(0, input.stickyLeadMargin);
  let beatsByMargin = false;
  switch (input.priority) {
    case 'first': {
      const pctGain = input.challengerMetric <= input.lockedMetric * (1 - margin);
      const minGap = input.lockedMetric - input.challengerMetric >= 18;
      beatsByMargin = pctGain && (input.lockedMetric < 120 ? minGap : true);
      break;
    }
    case 'closest':
      beatsByMargin = input.challengerMetric <= input.lockedMetric * (1 - margin);
      break;
    case 'strongest':
      beatsByMargin = input.challengerMetric >= input.lockedMetric * (1 + margin);
      break;
    case 'armored':
      beatsByMargin =
        input.challengerMetric >=
        input.lockedMetric + Math.max(0.1, input.lockedMetric * margin);
      break;
    case 'densest':
      beatsByMargin =
        input.challengerMetric >=
        input.lockedMetric + Math.max(2, Math.ceil(input.lockedMetric * margin));
      break;
  }
  return beatsByMargin || input.dwellElapsed >= input.stickyDwellSec;
}

