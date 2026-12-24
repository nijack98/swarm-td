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
