import {
  BarricadeSlotDef,
  CircleShape,
  LevelDef,
  MapObstacleDef,
  RectShape,
  TerrainShape,
  TowerPlacementType,
  WaterZoneDef,
  getLevelDimensions,
} from '../config/types';

export const PATH_VISUAL_WIDTH = 42;
export const PATH_HALF_WIDTH = PATH_VISUAL_WIDTH * 0.5; // 21
export const SPAWN_NODE_RADIUS = 24;
export const BASE_NODE_RADIUS = 31;

export interface SegmentProjection {
  distance: number;
  closestX: number;
  closestY: number;
  t: number;
}

export interface ExistingFootprint {
  x: number;
  y: number;
  footprintRadius: number;
}

export interface PlacementValidationResult {
  valid: boolean;
  reason?: string;
}

export function projectPointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): SegmentProjection {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 0.0001) {
    t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
  }
  const closestX = ax + dx * t;
  const closestY = ay + dy * t;
  const distance = Math.hypot(px - closestX, py - closestY);
  return { distance, closestX, closestY, t };
}

/** Zero-allocation squared distance from point (px, py) to segment (ax, ay)-(bx, by). */
export function distSqPointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 0.000001) {
    t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
  }
  const cx = ax + dx * t;
  const cy = ay + dy * t;
  const ex = px - cx;
  const ey = py - cy;
  return ex * ex + ey * ey;
}

// ---------------------------------------------------------------------------
// Exact Circle-vs-Shape Collision & Containment (Zero Hidden Padding)
// ---------------------------------------------------------------------------

export function circleIntersectsRect(
  cx: number,
  cy: number,
  r: number,
  rect: RectShape
): boolean {
  const clampedX = Math.max(rect.x, Math.min(cx, rect.x + rect.width));
  const clampedY = Math.max(rect.y, Math.min(cy, rect.y + rect.height));
  const dx = cx - clampedX;
  const dy = cy - clampedY;
  return dx * dx + dy * dy < r * r;
}

export function circleInsideRect(
  cx: number,
  cy: number,
  r: number,
  rect: RectShape
): boolean {
  return (
    cx - r >= rect.x &&
    cx + r <= rect.x + rect.width &&
    cy - r >= rect.y &&
    cy + r <= rect.y + rect.height
  );
}

export function circleIntersectsCircle(
  cx: number,
  cy: number,
  r: number,
  circle: CircleShape
): boolean {
  const dx = cx - circle.x;
  const dy = cy - circle.y;
  const sumR = r + circle.radius;
  return dx * dx + dy * dy < sumR * sumR;
}

export function circleInsideCircle(
  cx: number,
  cy: number,
  r: number,
  circle: CircleShape
): boolean {
  const maxCenterDist = circle.radius - r;
  if (maxCenterDist < 0) return false;
  const dx = cx - circle.x;
  const dy = cy - circle.y;
  return dx * dx + dy * dy <= maxCenterDist * maxCenterDist;
}

export function pointInPolygon(
  px: number,
  py: number,
  points: { x: number; y: number }[]
): boolean {
  let inside = false;
  const n = points.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = points[i].x;
    const yi = points[i].y;
    const xj = points[j].x;
    const yj = points[j].y;
    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function circleIntersectsPolygon(
  cx: number,
  cy: number,
  r: number,
  points: { x: number; y: number }[]
): boolean {
  if (pointInPolygon(cx, cy, points)) return true;
  const rSq = r * r;
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    if (distSqPointToSegment(cx, cy, a.x, a.y, b.x, b.y) < rSq) {
      return true;
    }
  }
  return false;
}

export function circleInsidePolygon(
  cx: number,
  cy: number,
  r: number,
  points: { x: number; y: number }[]
): boolean {
  if (!pointInPolygon(cx, cy, points)) return false;
  const rSq = r * r;
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    if (distSqPointToSegment(cx, cy, a.x, a.y, b.x, b.y) < rSq) {
      return false;
    }
  }
  return true;
}

export function circleIntersectsShape(
  cx: number,
  cy: number,
  r: number,
  shape: TerrainShape
): boolean {
  if (shape.kind === 'rect') return circleIntersectsRect(cx, cy, r, shape);
  if (shape.kind === 'circle') return circleIntersectsCircle(cx, cy, r, shape);
  return circleIntersectsPolygon(cx, cy, r, shape.points);
}

export function circleInsideShape(
  cx: number,
  cy: number,
  r: number,
  shape: TerrainShape
): boolean {
  if (shape.kind === 'rect') return circleInsideRect(cx, cy, r, shape);
  if (shape.kind === 'circle') return circleInsideCircle(cx, cy, r, shape);
  return circleInsidePolygon(cx, cy, r, shape.points);
}

function hashWaterZoneSeed(id: string, salt = 0): number {
  let h = (2166136261 ^ (salt >>> 0)) >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function createWaterRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleClosedSmoothLoop(
  pts: readonly { x: number; y: number }[],
  subdivisions = 3
): { x: number; y: number }[] {
  const n = pts.length;
  if (n < 3) return pts.map((p) => ({ x: p.x, y: p.y }));
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[(i + n - 1) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const sx = (prev.x + curr.x) * 0.5;
    const sy = (prev.y + curr.y) * 0.5;
    const ex = (curr.x + next.x) * 0.5;
    const ey = (curr.y + next.y) * 0.5;
    for (let k = 0; k < subdivisions; k++) {
      const t = k / subdivisions;
      const omt = 1 - t;
      out.push({
        x: omt * omt * sx + 2 * omt * t * curr.x + t * t * ex,
        y: omt * omt * sy + 2 * omt * t * curr.y + t * t * ey,
      });
    }
  }
  return out;
}

export interface WaterShorelinePolygon {
  pts: { x: number; y: number }[];
  kind: 'river' | 'canal' | 'pond' | 'poly';
}

const shorelineCache = new WeakMap<
  WaterZoneDef,
  { mapW: number; mapH: number; poly: WaterShorelinePolygon }
>();

/**
 * Single source of truth for stylized water shoreline geometry used identically by
 * static terrain rendering, live Gunboat highlights, DEBUG_HITBOXES, and placement collision.
 * Every generated shoreline point stays strictly within `wz.shape` bounds so obstacles/roads
 * are never encroached and Gunboats always fit cleanly.
 */
export function getWaterZoneShorelinePolygon(
  wz: WaterZoneDef,
  mapW = 1000,
  mapH = 620,
  inset = 0
): WaterShorelinePolygon {
  if (inset === 0) {
    const cached = shorelineCache.get(wz);
    if (cached && cached.mapW === mapW && cached.mapH === mapH) {
      return cached.poly;
    }
  }

  const rng = createWaterRng(hashWaterZoneSeed(wz.id, 41));
  const shape = wz.shape;
  let result: WaterShorelinePolygon;

  if (shape.kind === 'circle') {
    const { x, y, radius } = shape;
    const baseR = Math.max(8, radius - inset);
    const count = 14;
    const ctrl: { x: number; y: number }[] = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const wobble = 0.94 + rng() * 0.06;
      ctrl.push({
        x: x + Math.cos(a) * baseR * wobble,
        y: y + Math.sin(a) * baseR * wobble,
      });
    }
    result = { pts: sampleClosedSmoothLoop(ctrl, 3), kind: 'pond' };
  } else if (shape.kind === 'rect') {
    const x = shape.x + inset;
    const y = shape.y + inset;
    const w = Math.max(12, shape.width - inset * 2);
    const h = Math.max(12, shape.height - inset * 2);
    const aspect = Math.max(w / h, h / w);
    const isSpanningRiver =
      shape.width > mapW * 0.68 || shape.height > mapH * 0.68 || aspect >= 3.2;

    if (isSpanningRiver) {
      const horiz = w >= h;
      const segs = Math.max(6, Math.min(14, Math.round((horiz ? w : h) / 90)));
      const amp = Math.min(3.5, Math.max(0, (Math.min(w, h) - 50) * 0.22));
      const ctrl: { x: number; y: number }[] = [];
      if (horiz) {
        // Top bank left -> right (clamped strictly inward)
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const wave = i === 0 || i === segs ? 0 : rng() * amp;
          ctrl.push({ x: x + t * w, y: y + wave });
        }
        // Bottom bank right -> left (clamped strictly inward)
        for (let i = segs; i >= 0; i--) {
          const t = i / segs;
          const wave = i === 0 || i === segs ? 0 : rng() * amp;
          ctrl.push({ x: x + t * w, y: y + h - wave });
        }
      } else {
        // Right bank top -> bottom (clamped strictly inward)
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const wave = i === 0 || i === segs ? 0 : rng() * amp;
          ctrl.push({ x: x + w - wave, y: y + t * h });
        }
        // Left bank bottom -> top (clamped strictly inward)
        for (let i = segs; i >= 0; i--) {
          const t = i / segs;
          const wave = i === 0 || i === segs ? 0 : rng() * amp;
          ctrl.push({ x: x + wave, y: y + t * h });
        }
      }
      result = { pts: sampleClosedSmoothLoop(ctrl, 2), kind: 'river' };
    } else if (aspect >= 1.9) {
      const ch = Math.min(14, Math.min(w, h) * 0.28);
      const ctrl = [
        { x: x + ch, y },
        { x: x + w - ch, y },
        { x: x + w, y: y + ch },
        { x: x + w, y: y + h - ch },
        { x: x + w - ch, y: y + h },
        { x: x + ch, y: y + h },
        { x, y: y + h - ch },
        { x, y: y + ch },
      ];
      result = { pts: sampleClosedSmoothLoop(ctrl, 2), kind: 'canal' };
    } else {
      const cx = x + w * 0.5;
      const cy = y + h * 0.5;
      const rx = w * 0.5;
      const ry = h * 0.5;
      const count = 14;
      const ctrl: { x: number; y: number }[] = [];
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const wobble = 0.93 + rng() * 0.07;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const px = Math.sign(ca) * Math.pow(Math.abs(ca), 0.68) * rx * wobble;
        const py = Math.sign(sa) * Math.pow(Math.abs(sa), 0.68) * ry * wobble;
        ctrl.push({ x: cx + px, y: cy + py });
      }
      result = { pts: sampleClosedSmoothLoop(ctrl, 3), kind: 'pond' };
    }
  } else {
    let sx = 0;
    let sy = 0;
    for (const pt of shape.points) {
      sx += pt.x;
      sy += pt.y;
    }
    const n = Math.max(1, shape.points.length);
    const cx = sx / n;
    const cy = sy / n;
    const pts = shape.points.map((p) => {
      const dx = p.x - cx;
      const dy = p.y - cy;
      const len = Math.hypot(dx, dy) || 1;
      const s = Math.max(0.35, (len - inset) / len);
      return { x: cx + dx * s, y: cy + dy * s };
    });
    result = { pts, kind: 'poly' };
  }

  if (inset === 0) {
    shorelineCache.set(wz, { mapW, mapH, poly: result });
  }
  return result;
}

export function isCircleInsideAnyWater(
  cx: number,
  cy: number,
  r: number,
  waterZones: WaterZoneDef[],
  mapW = 1000,
  mapH = 620
): boolean {
  for (let i = 0; i < waterZones.length; i++) {
    const poly = getWaterZoneShorelinePolygon(waterZones[i], mapW, mapH, 0);
    if (circleInsidePolygon(cx, cy, r, poly.pts)) {
      return true;
    }
  }
  return false;
}

export function doesCircleOverlapAnyWater(
  cx: number,
  cy: number,
  r: number,
  waterZones: WaterZoneDef[],
  mapW = 1000,
  mapH = 620
): boolean {
  for (let i = 0; i < waterZones.length; i++) {
    const poly = getWaterZoneShorelinePolygon(waterZones[i], mapW, mapH, 0);
    if (circleIntersectsPolygon(cx, cy, r, poly.pts)) {
      return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// Exact Free-Placement Validation (Zero Invisible Padding)
// ---------------------------------------------------------------------------

export function validateTowerPlacement(
  x: number,
  y: number,
  footprintRadius: number,
  placementType: TowerPlacementType,
  level: LevelDef,
  existingTowers: ExistingFootprint[]
): PlacementValidationResult {
  const { width: mapW, height: mapH } = getLevelDimensions(level);

  // 1. World boundary containment
  if (
    x < footprintRadius ||
    x > mapW - footprintRadius ||
    y < footprintRadius ||
    y > mapH - footprintRadius
  ) {
    return { valid: false, reason: 'Out of bounds' };
  }

  // 2. Exact Tower-to-Road distance (< pathWidth/2 + footprintRadius)
  const nodeMap = new Map(level.nodes.map((n) => [n.id, n]));
  const minRoadDist = PATH_HALF_WIDTH + footprintRadius;
  const minRoadDistSq = minRoadDist * minRoadDist;
  for (let i = 0; i < level.edges.length; i++) {
    const e = level.edges[i];
    const a = nodeMap.get(e.from);
    const b = nodeMap.get(e.to);
    if (!a || !b) continue;
    if (distSqPointToSegment(x, y, a.x, a.y, b.x, b.y) < minRoadDistSq) {
      return { valid: false, reason: 'Blocked by road' };
    }
  }

  // Also check spawn & base circular pads
  for (let i = 0; i < level.nodes.length; i++) {
    const n = level.nodes[i];
    if (n.kind === 'junction') continue;
    const padR = n.kind === 'base' ? BASE_NODE_RADIUS : SPAWN_NODE_RADIUS;
    const minNodeDist = padR + footprintRadius;
    const dx = x - n.x;
    const dy = y - n.y;
    if (dx * dx + dy * dy < minNodeDist * minNodeDist) {
      return { valid: false, reason: n.kind === 'base' ? 'Blocked by Base' : 'Blocked by Spawn' };
    }
  }

  // 3. Exact Tower-to-Obstacle intersection
  for (let i = 0; i < level.mapObstacles.length; i++) {
    const obs = level.mapObstacles[i];
    if (!obs.blocksPlacement) continue;
    if (circleIntersectsShape(x, y, footprintRadius, obs.shape)) {
      return { valid: false, reason: obs.kind === 'tall' ? 'Blocked by wall' : 'Blocked by obstacle' };
    }
  }

  // 4. Exact Terrain / Water zone rules (matched 1:1 with rendered shoreline polygon)
  if (placementType === 'water') {
    if (!isCircleInsideAnyWater(x, y, footprintRadius, level.waterZones, mapW, mapH)) {
      return { valid: false, reason: 'Water placement only' };
    }
  } else if (placementType === 'land') {
    if (doesCircleOverlapAnyWater(x, y, footprintRadius, level.waterZones, mapW, mapH)) {
      return { valid: false, reason: 'Land placement only' };
    }
  }

  // 5. Exact Tower-to-Tower collision (< rA + rB)
  for (let i = 0; i < existingTowers.length; i++) {
    const other = existingTowers[i];
    const sumR = footprintRadius + other.footprintRadius;
    const dx = x - other.x;
    const dy = y - other.y;
    if (dx * dx + dy * dy < sumR * sumR) {
      return { valid: false, reason: 'Overlaps tower' };
    }
  }

  return { valid: true };
}

/**
 * Finds the nearest valid placement spot right outside a just-placed tower's
 * clearance edge for Multi-Place ("Stamp Mode") so consecutive placements never
 * start trapped on an invalid red overlapping footprint.
 */
export function findNextMultiPlacePosition(
  originX: number,
  originY: number,
  footprintRadius: number,
  placementType: TowerPlacementType,
  level: LevelDef,
  existingTowers: ExistingFootprint[]
): { x: number; y: number; foundValid: boolean } {
  const { width: mapW, height: mapH } = getLevelDimensions(level);
  // Exact kissing clearance outside the just-placed identical tower (+1.5 world units)
  const baseClearance = footprintRadius * 2 + 1.5;
  const radialSteps = [0, 8, 18, 30, 44, 64, 90, 125];
  // Check 24 evenly spaced directions prioritizing right/cardinal/diagonal packing
  const angleCount = 24;

  for (let rIdx = 0; rIdx < radialSteps.length; rIdx++) {
    const dist = baseClearance + radialSteps[rIdx];
    for (let aIdx = 0; aIdx < angleCount; aIdx++) {
      // Alternate + and - angles around 0° (right) so stamping moves naturally rightward/outward
      const step = aIdx === 0 ? 0 : aIdx % 2 === 1 ? Math.ceil(aIdx / 2) : -Math.ceil(aIdx / 2);
      const angle = (step * Math.PI * 2) / angleCount;
      const cx = originX + Math.cos(angle) * dist;
      const cy = originY + Math.sin(angle) * dist;

      const res = validateTowerPlacement(
        cx,
        cy,
        footprintRadius,
        placementType,
        level,
        existingTowers
      );
      if (res.valid) {
        return {
          x: Math.round(cx * 10) / 10,
          y: Math.round(cy * 10) / 10,
          foundValid: true,
        };
      }
    }
  }

  // Fallback: nudge to tight right/left clearance edge inside world bounds
  const dirX = originX + baseClearance <= mapW - footprintRadius ? 1 : -1;
  const fx = Math.max(
    footprintRadius,
    Math.min(mapW - footprintRadius, originX + dirX * baseClearance)
  );
  const fy = Math.max(
    footprintRadius,
    Math.min(mapH - footprintRadius, originY)
  );
  return {
    x: Math.round(fx * 10) / 10,
    y: Math.round(fy * 10) / 10,
    foundValid: false,
  };
}

// ---------------------------------------------------------------------------
// High-Performance 2D Line of Sight (Zero-GC Segment vs AABB / Circle)
// ---------------------------------------------------------------------------

/**
 * Exact 2D line segment (ax, ay)->(bx, by) vs AABB intersection using slab clipping.
 * Zero heap allocations.
 */
export function segmentIntersectsRect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  rect: RectShape
): boolean {
  const minX = rect.x;
  const maxX = rect.x + rect.width;
  const minY = rect.y;
  const maxY = rect.y + rect.height;

  // Quick bounding reject
  if (
    (ax < minX && bx < minX) ||
    (ax > maxX && bx > maxX) ||
    (ay < minY && by < minY) ||
    (ay > maxY && by > maxY)
  ) {
    return false;
  }

  const dx = bx - ax;
  const dy = by - ay;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (ax < minX || ax > maxX) return false;
  } else {
    const invDx = 1 / dx;
    let t1 = (minX - ax) * invDx;
    let t2 = (maxX - ax) * invDx;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return false;
  }

  if (Math.abs(dy) < 1e-8) {
    if (ay < minY || ay > maxY) return false;
  } else {
    const invDy = 1 / dy;
    let t1 = (minY - ay) * invDy;
    let t2 = (maxY - ay) * invDy;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return false;
  }

  return tMax >= tMin && tMax >= 0 && tMin <= 1;
}

export function segmentIntersectsCircle(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  circle: CircleShape
): boolean {
  return (
    distSqPointToSegment(circle.x, circle.y, ax, ay, bx, by) <
    circle.radius * circle.radius
  );
}

/**
 * Returns true if segment (ax, ay)->(bx, by) has clear Line of Sight past all
 * provided Tall Obstacles (`blocksLOS === true`). Zero heap allocations.
 */
export function hasLineOfSight(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  tallObstacles: readonly MapObstacleDef[]
): boolean {
  for (let i = 0; i < tallObstacles.length; i++) {
    const obs = tallObstacles[i];
    if (!obs.blocksLOS) continue;
    const s = obs.shape;
    if (s.kind === 'rect') {
      if (segmentIntersectsRect(ax, ay, bx, by, s)) return false;
    } else {
      if (segmentIntersectsCircle(ax, ay, bx, by, s)) return false;
    }
  }
  return true;
}

/**
 * Clips a ray from (ox, oy) along unit direction (dirX, dirY) of maxLength against
 * all tall obstacles, returning the hit distance (used for Railgun beam clipping).
 */
export function clipRayToTallObstacles(
  ox: number,
  oy: number,
  dirX: number,
  dirY: number,
  maxLength: number,
  tallObstacles: readonly MapObstacleDef[]
): number {
  let best = maxLength;

  for (let i = 0; i < tallObstacles.length; i++) {
    const obs = tallObstacles[i];
    if (!obs.blocksLOS) continue;
    const s = obs.shape;

    if (s.kind === 'rect') {
      const minX = s.x;
      const maxX = s.x + s.width;
      const minY = s.y;
      const maxY = s.y + s.height;

      let tMin = 0;
      let tMax = best;
      let hit = true;

      if (Math.abs(dirX) < 1e-8) {
        if (ox < minX || ox > maxX) hit = false;
      } else {
        const inv = 1 / dirX;
        let t1 = (minX - ox) * inv;
        let t2 = (maxX - ox) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        if (t1 > tMin) tMin = t1;
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) hit = false;
      }

      if (hit) {
        if (Math.abs(dirY) < 1e-8) {
          if (oy < minY || oy > maxY) hit = false;
        } else {
          const inv = 1 / dirY;
          let t1 = (minY - oy) * inv;
          let t2 = (maxY - oy) * inv;
          if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
          }
          if (t1 > tMin) tMin = t1;
          if (t2 < tMax) tMax = t2;
          if (tMin > tMax) hit = false;
        }
      }

      if (hit && tMin >= 0 && tMin < best) {
        best = tMin;
      }
    } else {
      // Ray-circle intersection
      const ocx = ox - s.x;
      const ocy = oy - s.y;
      const b = ocx * dirX + ocy * dirY;
      const c = ocx * ocx + ocy * ocy - s.radius * s.radius;
      const disc = b * b - c;
      if (disc >= 0) {
        const t = -b - Math.sqrt(disc);
        if (t >= 0 && t < best) {
          best = t;
        }
      }
    }
  }

  return best;
}

// ---------------------------------------------------------------------------
// Visual LOS Dead-Zone Umbra Projection (for PENDING_PLACEMENT & Inspector)
// ---------------------------------------------------------------------------

export interface ShadowWedge {
  polygon: { x: number; y: number }[];
  rayLeft: [{ x: number; y: number }, { x: number; y: number }];
  rayRight: [{ x: number; y: number }, { x: number; y: number }];
}

function normalizeAngleDiff(a: number): number {
  let diff = a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Projects the exact geometric shadow wedge cast by a Tall Obstacle from (tx, ty)
 * out beyond `range` so Canvas can clip it to the tower's range circle.
 */
export function computeObstacleShadowWedge(
  tx: number,
  ty: number,
  range: number,
  obs: MapObstacleDef
): ShadowWedge | null {
  if (!obs.blocksLOS) return null;
  const extend = range + 160;
  const shape = obs.shape;

  if (shape.kind === 'circle') {
    const dx = shape.x - tx;
    const dy = shape.y - ty;
    const dist = Math.hypot(dx, dy);
    if (dist <= shape.radius + 1 || dist - shape.radius > range) return null;

    const baseAngle = Math.atan2(dy, dx);
    const halfAngle = Math.asin(Math.min(0.999, shape.radius / dist));
    const tLen = Math.sqrt(dist * dist - shape.radius * shape.radius);

    const aLeft = baseAngle - halfAngle;
    const aRight = baseAngle + halfAngle;

    const pLeft = { x: tx + Math.cos(aLeft) * tLen, y: ty + Math.sin(aLeft) * tLen };
    const pRight = { x: tx + Math.cos(aRight) * tLen, y: ty + Math.sin(aRight) * tLen };
    const eLeft = { x: tx + Math.cos(aLeft) * extend, y: ty + Math.sin(aLeft) * extend };
    const eMid = { x: tx + Math.cos(baseAngle) * (extend + 80), y: ty + Math.sin(baseAngle) * (extend + 80) };
    const eRight = { x: tx + Math.cos(aRight) * extend, y: ty + Math.sin(aRight) * extend };

    return {
      polygon: [pLeft, eLeft, eMid, eRight, pRight],
      rayLeft: [pLeft, eLeft],
      rayRight: [pRight, eRight],
    };
  }

  // Rect obstacle: check distance to closest point first
  const clampedX = Math.max(shape.x, Math.min(tx, shape.x + shape.width));
  const clampedY = Math.max(shape.y, Math.min(ty, shape.y + shape.height));
  const nearDist = Math.hypot(tx - clampedX, ty - clampedY);
  if (nearDist <= 0.5 || nearDist > range) return null;

  const corners = [
    { x: shape.x, y: shape.y },
    { x: shape.x + shape.width, y: shape.y },
    { x: shape.x + shape.width, y: shape.y + shape.height },
    { x: shape.x, y: shape.y + shape.height },
  ];

  const rcx = shape.x + shape.width * 0.5;
  const rcy = shape.y + shape.height * 0.5;
  const centerAngle = Math.atan2(rcy - ty, rcx - tx);

  let minRel = Infinity;
  let maxRel = -Infinity;
  let leftCorner = corners[0];
  let rightCorner = corners[0];

  for (let i = 0; i < 4; i++) {
    const c = corners[i];
    const ang = Math.atan2(c.y - ty, c.x - tx);
    const rel = normalizeAngleDiff(ang - centerAngle);
    if (rel < minRel) {
      minRel = rel;
      leftCorner = c;
    }
    if (rel > maxRel) {
      maxRel = rel;
      rightCorner = c;
    }
  }

  const aLeft = centerAngle + minRel;
  const aRight = centerAngle + maxRel;
  const aMid = centerAngle + (minRel + maxRel) * 0.5;

  const eLeft = { x: tx + Math.cos(aLeft) * extend, y: ty + Math.sin(aLeft) * extend };
  const eMid = { x: tx + Math.cos(aMid) * (extend + 100), y: ty + Math.sin(aMid) * (extend + 100) };
  const eRight = { x: tx + Math.cos(aRight) * extend, y: ty + Math.sin(aRight) * extend };

  return {
    polygon: [leftCorner, eLeft, eMid, eRight, rightCorner],
    rayLeft: [leftCorner, eLeft],
    rayRight: [rightCorner, eRight],
  };
}

// ---------------------------------------------------------------------------
// Barricade Slot Centering Helper
// ---------------------------------------------------------------------------

export const BARRICADE_SNAP_RADIUS = 45;

/**
 * Finds the nearest unoccupied Barricade Slot within `maxRadius` world units.
 * Returns `null` when outside `maxRadius`, allowing the ghost barricade to move
 * freely between top, middle, and bottom slots without locking hard to one slot.
 */
export function findNearestOpenBarricadeSlot(
  wx: number,
  wy: number,
  slots: readonly BarricadeSlotDef[],
  occupiedSlotIds: ReadonlySet<string>,
  maxRadius = Infinity
): BarricadeSlotDef | null {
  const maxDistSq = Number.isFinite(maxRadius) ? maxRadius * maxRadius : Infinity;
  let best: BarricadeSlotDef | null = null;
  let bestDistSq = maxDistSq;

  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (occupiedSlotIds.has(slot.id)) continue;
    const dx = wx - slot.x;
    const dy = wy - slot.y;
    const dSq = dx * dx + dy * dy;
    if (dSq <= bestDistSq) {
      bestDistSq = dSq;
      best = slot;
    }
  }
  return best;
}

export function normalizeBarricadeSlots(level: LevelDef): BarricadeSlotDef[] {
  const nodeMap = new Map(level.nodes.map((n) => [n.id, n]));
  const edgeMap = new Map(level.edges.map((e) => [e.id, e]));

  return level.barricadeSlots.map((slot) => {
    if (slot.blocksEdges.length === 1) {
      const edge = edgeMap.get(slot.blocksEdges[0]);
      if (edge) {
        const a = nodeMap.get(edge.from);
        const b = nodeMap.get(edge.to);
        if (a && b) {
          return {
            ...slot,
            x: Math.round(((a.x + b.x) / 2) * 10) / 10,
            y: Math.round(((a.y + b.y) / 2) * 10) / 10,
          };
        }
      }
    } else if (slot.blocksEdges.length === 2) {
      const e1 = edgeMap.get(slot.blocksEdges[0]);
      const e2 = edgeMap.get(slot.blocksEdges[1]);
      if (e1 && e2) {
        const sharedId =
          e1.from === e2.from || e1.from === e2.to
            ? e1.from
            : e1.to === e2.from || e1.to === e2.to
              ? e1.to
              : null;
        if (sharedId) {
          const shared = nodeMap.get(sharedId);
          if (shared) {
            return { ...slot, x: shared.x, y: shared.y };
          }
        }
      }
    }
    return { ...slot };
  });
}

/** Generous screen-space grab padding around a pending ghost tower's footprint for 1:1 direct dragging. */
export const GHOST_DIRECT_GRAB_PADDING_PX = 24;
/** Fine-tune sensitivity when dragging empty canvas outside the pending ghost tower. */
export const PRECISION_NUDGE_SENSITIVITY = 0.35;

/**
 * Dual-speed drag sensitivity during PENDING_PLACEMENT:
 * - Barricades always move 1:1 so they glide effortlessly between `#` slots.
 * - Starting a drag directly on the ghost tower (within `footprintRadius * zoom + 24px`
 *   in screen space) moves 1:1 at exact cursor/finger speed.
 * - Starting a drag outside the ghost tower keeps `0.35x` precision nudging.
 */
export function computePendingDragSensitivity(params: {
  pointerScreenX: number;
  pointerScreenY: number;
  ghostScreenX: number;
  ghostScreenY: number;
  footprintRadiusWorld: number;
  cameraZoom: number;
  isBarricade: boolean;
}): number {
  if (params.isBarricade) return 1.0;
  const grabRadiusPx =
    params.footprintRadiusWorld * Math.max(0.15, params.cameraZoom) +
    GHOST_DIRECT_GRAB_PADDING_PX;
  const dist = Math.hypot(
    params.pointerScreenX - params.ghostScreenX,
    params.pointerScreenY - params.ghostScreenY
  );
  return dist <= grabRadiusPx ? 1.0 : PRECISION_NUDGE_SENSITIVITY;
}

