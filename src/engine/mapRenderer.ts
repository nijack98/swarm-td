import {
  CanvasThemePalette,
  TerrainPaletteTokens,
  resolveTerrainTokens,
} from '../config/themes';
import {
  LevelDef,
  MapObstacleDef,
  TerrainShape,
  WaterZoneDef,
  getLevelDimensions,
} from '../config/types';
import { getWaterZoneShorelinePolygon } from './mapGeometry';
import { CompiledGraph, RouteTable } from './pathfinding';

export const MAX_STATIC_OFFSCREEN_DPR = 2.0;
export const ROAD_TILE_SIZE = 50;
export const ROAD_COLLISION_HALF_WIDTH = 21;

/**
 * Clamps static offscreen terrain/backdrop DPR strictly to [1.0, 2.0] so high-DPI
 * mobile GPUs stay fast and crisp without multi-megapixel memory bloat.
 */
export function clampStaticOffscreenDpr(dpr: number, zoom = 1): number {
  const safeDpr = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  const raw = Math.max(1, safeDpr * Math.max(0.5, safeZoom));
  const quantized = Math.round(raw * 4) / 4;
  return Math.min(MAX_STATIC_OFFSCREEN_DPR, Math.max(1, quantized));
}

/**
 * Safely releases an ImageBitmap (if supported & present) to free GPU textures on
 * teardown, level reload, or theme re-bake. Always returns null for inline assignment.
 */
export function releaseBitmapSafely(
  bitmap: { close?: () => void } | null | undefined
): null {
  if (bitmap && typeof bitmap.close === 'function') {
    try {
      bitmap.close();
    } catch {
      // Ignore already-closed bitmap errors safely
    }
  }
  return null;
}

/**
 * Deterministic 32-bit FNV-1a string hash for per-map procedural detail seeding
 * so concrete seams, edge grime, and hairline cracks never flicker across frames.
 */
export function hashMapSeed(levelId: string, salt = 0): number {
  let h = (2166136261 ^ (salt >>> 0)) >>> 0;
  for (let i = 0; i < levelId.length; i++) {
    h ^= levelId.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Fast, deterministic Mulberry32 PRNG returning floats in [0, 1).
 */
export function createDeterministicRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function traceTerrainShape(
  ctx: CanvasRenderingContext2D,
  shape: TerrainShape
): void {
  ctx.beginPath();
  if (shape.kind === 'rect') {
    ctx.rect(shape.x, shape.y, shape.width, shape.height);
  } else if (shape.kind === 'circle') {
    ctx.arc(shape.x, shape.y, shape.radius, 0, Math.PI * 2);
  } else if (shape.points.length > 0) {
    ctx.moveTo(shape.points[0].x, shape.points[0].y);
    for (let i = 1; i < shape.points.length; i++) {
      ctx.lineTo(shape.points[i].x, shape.points[i].y);
    }
    ctx.closePath();
  }
}

export function getTerrainShapeCenter(shape: TerrainShape): { x: number; y: number } {
  if (shape.kind === 'rect') {
    return { x: shape.x + shape.width * 0.5, y: shape.y + shape.height * 0.5 };
  }
  if (shape.kind === 'circle') {
    return { x: shape.x, y: shape.y };
  }
  let sx = 0;
  let sy = 0;
  for (const p of shape.points) {
    sx += p.x;
    sy += p.y;
  }
  const n = Math.max(1, shape.points.length);
  return { x: sx / n, y: sy / n };
}

/**
 * Renders the Proving Ground / Test Room idle floor: faint 3 px L-shaped corner
 * survey ticks (zero noisy grid lines), recessed border vignette, and subtle
 * registration brackets onto the cached static terrain canvas.
 */
function renderProvingGroundFloor(
  g: CanvasRenderingContext2D,
  level: LevelDef,
  pal: CanvasThemePalette,
  mapW: number,
  mapH: number
): void {
  const t = resolveTerrainTokens(pal);
  g.save();

  // Base terrain tone fill (lifts dark themes out of black crush & clamps Daylight ~L=0.76)
  g.fillStyle = t.groundBase;
  g.fillRect(0, 0, mapW, mapH);

  // Faint 3 px L-shaped corner survey ticks at 50u buildable grid intersections
  g.strokeStyle = t.groundTick;
  g.lineWidth = 1;
  g.lineCap = 'square';
  g.beginPath();
  for (let gx = 50; gx <= mapW - 50; gx += 50) {
    for (let gy = 50; gy <= mapH - 50; gy += 50) {
      g.moveTo(gx, gy + 3);
      g.lineTo(gx, gy);
      g.lineTo(gx + 3, gy);
    }
  }
  // Tiny perimeter ruler ticks every 50u along all 4 edges
  for (let rx = 50; rx < mapW; rx += 50) {
    const len = rx % 100 === 0 ? 5 : 3;
    g.moveTo(rx, 4);
    g.lineTo(rx, 4 + len);
    g.moveTo(rx, mapH - 4);
    g.lineTo(rx, mapH - 4 - len);
  }
  for (let ry = 50; ry < mapH; ry += 50) {
    const len = ry % 100 === 0 ? 5 : 3;
    g.moveTo(4, ry);
    g.lineTo(4 + len, ry);
    g.moveTo(mapW - 4, ry);
    g.lineTo(mapW - 4 - len, ry);
  }
  g.stroke();

  // Recessed border vignette framing the playable arena cleanly
  const vig = 38;
  if (typeof g.createLinearGradient === 'function') {
    const topG = g.createLinearGradient(0, 0, 0, vig);
    if (topG && typeof topG.addColorStop === 'function') {
      topG.addColorStop(0, t.groundVignette);
      topG.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = topG;
      g.fillRect(0, 0, mapW, vig);
    }
    const botG = g.createLinearGradient(0, mapH, 0, mapH - vig);
    if (botG && typeof botG.addColorStop === 'function') {
      botG.addColorStop(0, t.groundVignette);
      botG.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = botG;
      g.fillRect(0, mapH - vig, mapW, vig);
    }
    const leftG = g.createLinearGradient(0, 0, vig, 0);
    if (leftG && typeof leftG.addColorStop === 'function') {
      leftG.addColorStop(0, t.groundVignette);
      leftG.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = leftG;
      g.fillRect(0, 0, vig, mapH);
    }
    const rightG = g.createLinearGradient(mapW, 0, mapW - vig, 0);
    if (rightG && typeof rightG.addColorStop === 'function') {
      rightG.addColorStop(0, t.groundVignette);
      rightG.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = rightG;
      g.fillRect(mapW - vig, 0, vig, mapH);
    }
  }

  // Outer perimeter tactical border hairline
  g.strokeStyle = pal.perimeterStroke;
  g.lineWidth = 1.5;
  g.strokeRect(4, 4, mapW - 8, mapH - 8);

  // Crisp subtle corner registration brackets (L-marks + tiny fiducial dots)
  const pad = 16;
  const arm = 14;
  const corners: [number, number, number, number][] = [
    [pad, pad, 1, 1],
    [mapW - pad, pad, -1, 1],
    [pad, mapH - pad, 1, -1],
    [mapW - pad, mapH - pad, -1, -1],
  ];
  g.strokeStyle = pal.provingCornerMark;
  g.fillStyle = pal.provingCornerMark;
  g.lineWidth = 1.6;
  g.beginPath();
  for (const [cx, cy, dx, dy] of corners) {
    g.moveTo(cx, cy + dy * arm);
    g.lineTo(cx, cy);
    g.lineTo(cx + dx * arm, cy);
  }
  g.stroke();
  for (const [cx, cy, dx, dy] of corners) {
    g.beginPath();
    g.arc(cx + dx * 5.5, cy + dy * 5.5, 1.35, 0, Math.PI * 2);
    g.fill();
  }

  // Faint blueprint sector stencil in top-left margin with size grade
  const sizeTag = level.mapSizeLabel ? ` · ${level.mapSizeLabel.toUpperCase()}` : '';
  const presetTag = level.blockingPresetLabel ? ` · ${level.blockingPresetLabel.toUpperCase()}` : '';
  const seedTag = level.generatorSeedCode ? ` · ${level.generatorSeedCode}` : '';
  const sectorTag = level.isGenerated
    ? `PG // GEN${sizeTag}${presetTag}${seedTag}`
    : `PG // S-${String(level.index + 1).padStart(2, '0')}${sizeTag}`;
  g.font = 'bold 9px "JetBrains Mono", ui-monospace, monospace';
  g.fillStyle = pal.provingCornerMark;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.fillText(sectorTag, 24, 21);

  g.restore();
}

function traceClosedPolyline(
  g: CanvasRenderingContext2D,
  pts: readonly { x: number; y: number }[]
): void {
  const n = pts.length;
  if (n < 3) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < n; i++) {
    g.lineTo(pts[i].x, pts[i].y);
  }
  g.closePath();
}

/**
 * Traces the stylized organic/chamfered shoreline contour for a WaterZoneDef.
 * Shared between static terrain rendering, live Gunboat placement highlights,
 * DEBUG_HITBOXES, and placement collision checks (exact 1:1 geometry parity).
 */
export function traceStylizedWaterPath(
  g: CanvasRenderingContext2D,
  wz: WaterZoneDef,
  mapW = 1000,
  mapH = 620
): void {
  const { pts } = getWaterZoneShorelinePolygon(wz, mapW, mapH, 0);
  if (pts.length >= 3) {
    traceClosedPolyline(g, pts);
  } else {
    traceTerrainShape(g, wz.shape);
  }
}

/**
 * Renders stylized top-down Water Zones with organic/chamfered shorelines,
 * soft recessed banks, layered shallow-to-deep water shading, and subtle ripples.
 */
function renderWaterZones(
  g: CanvasRenderingContext2D,
  waterZones: readonly WaterZoneDef[],
  pal: CanvasThemePalette,
  mapW: number,
  mapH: number
): void {
  for (const wz of waterZones) {
    const { pts, kind } = getWaterZoneShorelinePolygon(wz, mapW, mapH, 0);
    const bounds =
      wz.shape.kind === 'rect'
        ? {
            minX: wz.shape.x,
            minY: wz.shape.y,
            maxX: wz.shape.x + wz.shape.width,
            maxY: wz.shape.y + wz.shape.height,
          }
        : wz.shape.kind === 'circle'
        ? {
            minX: wz.shape.x - wz.shape.radius,
            minY: wz.shape.y - wz.shape.radius,
            maxX: wz.shape.x + wz.shape.radius,
            maxY: wz.shape.y + wz.shape.radius,
          }
        : {
            minX: Math.min(...wz.shape.points.map((p) => p.x)),
            minY: Math.min(...wz.shape.points.map((p) => p.y)),
            maxX: Math.max(...wz.shape.points.map((p) => p.x)),
            maxY: Math.max(...wz.shape.points.map((p) => p.y)),
          };
    const w = Math.max(16, bounds.maxX - bounds.minX);
    const h = Math.max(16, bounds.maxY - bounds.minY);
    const cx = bounds.minX + w * 0.5;
    const cy = bounds.minY + h * 0.5;

    g.save();
    g.lineJoin = 'round';
    g.lineCap = 'round';

    // 1. Soft outer earthen/concrete shoreline bank lip
    traceClosedPolyline(g, pts);
    g.strokeStyle = pal.waterBankOuter;
    g.lineWidth = 10;
    g.stroke();

    // 2. Crisp bank rim / shallow water edge
    g.strokeStyle = pal.waterStroke;
    g.lineWidth = 3.2;
    g.stroke();

    // 3. Base shallow water fill
    g.fillStyle = pal.waterFill;
    g.fill();

    // 4. Clipped interior: layered depth shading + shoreline foam + subtle ripples
    g.clip();

    // Inner bright shallow shoreline band
    traceClosedPolyline(g, pts);
    g.strokeStyle = pal.waterBankInner;
    g.lineWidth = 10;
    g.stroke();

    // Smooth radial depth gradient fading toward deeper center (guarded for mock contexts)
    if (typeof g.createRadialGradient === 'function') {
      const gradR = Math.max(24, Math.min(w, h) * 0.72);
      const grad = g.createRadialGradient(cx, cy, gradR * 0.12, cx, cy, gradR);
      grad.addColorStop(0, pal.waterBankOuter);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.save();
      g.globalAlpha = 0.28;
      g.fillStyle = grad;
      g.fillRect(bounds.minX - 12, bounds.minY - 12, w + 24, h + 24);
      g.restore();
    }

    // Stepped organic inner deep-water shelves (no sharp box wireframes!)
    const maxInset = Math.min(w, h) * 0.28;
    for (const [insetFrac, alpha] of [
      [0.42, 0.14],
      [0.78, 0.18],
    ] as const) {
      const inset = maxInset * insetFrac;
      if (inset < 6) continue;
      const inner = getWaterZoneShorelinePolygon(wz, mapW, mapH, inset);
      g.save();
      g.globalAlpha = alpha;
      traceClosedPolyline(g, inner.pts);
      g.fillStyle = pal.waterBankOuter;
      g.fill();
      g.restore();
    }

    // Subtle sunlit top-left shoreline glint
    g.save();
    g.globalAlpha = 0.45;
    traceClosedPolyline(g, pts);
    g.translate(1.5, 1.5);
    g.strokeStyle = pal.waterRipple;
    g.lineWidth = 2.2;
    g.stroke();
    g.restore();

    // Organic curved wave ripple ticks inside basin
    const rippleRng = createDeterministicRng(hashMapSeed(wz.id, 97));
    g.strokeStyle = pal.waterRipple;
    g.lineWidth = 1.3;
    g.beginPath();
    const rowStep = kind === 'river' ? 22 : 18;
    const colStep = kind === 'river' ? 42 : 34;
    for (let ry = bounds.minY + 14; ry < bounds.maxY - 10; ry += rowStep) {
      const stagger = rippleRng() * 16;
      for (let rx = bounds.minX + 12 + stagger; rx < bounds.maxX - 16; rx += colStep) {
        if (rippleRng() < 0.22) continue;
        const rLen = 11 + rippleRng() * 9;
        g.moveTo(rx, ry);
        g.quadraticCurveTo(rx + rLen * 0.5, ry - 2.6, rx + rLen, ry);
      }
    }
    g.stroke();

    g.restore();
  }
}

/**
 * Renders bevelled concrete/asphalt track lanes with outer/inner kerb trim,
 * expansion joint seams, deterministic edge grime/cracks, light dashed center markings,
 * reinforced junction plates, and faint spawn-opening directional flow arrows.
 */
export interface FilletedRoadChain {
  points: { x: number; y: number }[];
  radii: number[];
  edgeIndices: number[];
  blocked: boolean;
}

/**
 * Computes a clamped `arcTo` corner fillet radius and tangent offset at a road bend:
 * - ~90° turns target `Rc = 0.45 * C`
 * - Gentler ~135° interior / 45° deflection bends target `Rc = 0.75 * C`
 * - Tangent offset is strictly clamped to `<= 0.45 * min(lenA, lenB)` so adjacent
 *   corners never overlap and roads never encroach into turret hitboxes.
 */
export function computeRoadFilletRadius(
  turnDeflectionRad: number,
  lenA: number,
  lenB: number,
  tileSize = ROAD_TILE_SIZE
): { radius: number; tangentDist: number } {
  if (
    !Number.isFinite(turnDeflectionRad) ||
    !Number.isFinite(lenA) ||
    !Number.isFinite(lenB) ||
    lenA <= 1 ||
    lenB <= 1 ||
    turnDeflectionRad < 0.08 ||
    turnDeflectionRad > Math.PI - 0.05
  ) {
    return { radius: 0, tangentDist: 0 };
  }
  const tanHalf = Math.tan(turnDeflectionRad * 0.5);
  if (!Number.isFinite(tanHalf) || tanHalf <= 1e-4) {
    return { radius: 0, tangentDist: 0 };
  }
  let targetR = 0.45 * tileSize;
  if (turnDeflectionRad < Math.PI * 0.5 - 0.35) {
    targetR = 0.75 * tileSize;
  } else if (turnDeflectionRad > Math.PI * 0.5 + 0.35) {
    targetR = 0.34 * tileSize;
  }
  const rawT = targetR * tanHalf;
  const maxT = Math.min(lenA, lenB) * 0.45;
  const tangentDist = Math.min(rawT, maxT);
  const radius = tangentDist / tanHalf;
  if (!Number.isFinite(radius) || radius < 0.5) {
    return { radius: 0, tangentDist: 0 };
  }
  return { radius, tangentDist };
}

/**
 * Walks the level road graph and merges consecutive degree-2 interior bend edges
 * of matching open/blocked state into smooth continuous polyline chains for global
 * `arcTo` filleting. Splits cleanly at junctions (deg >= 3), spawns, bases, and block borders.
 */
export function buildFilletedRoadChains(
  graph: CompiledGraph,
  blockedMask?: Uint8Array,
  tileSize = ROAD_TILE_SIZE
): FilletedRoadChain[] {
  const edges = graph.edges;
  const nodes = graph.nodes;
  const visited = new Uint8Array(edges.length);
  const chains: FilletedRoadChain[] = [];

  const isEdgeBlocked = (edgeIdx: number): boolean =>
    blockedMask ? blockedMask[edgeIdx] === 1 : false;

  const isPassThroughNode = (nodeIdx: number, edgeBlocked: boolean): boolean => {
    const node = nodes[nodeIdx];
    if (!node || node.kind === 'spawn' || node.kind === 'base') return false;
    if (node.incidentEdges.length !== 2) return false;
    return isEdgeBlocked(node.incidentEdges[0]) === isEdgeBlocked(node.incidentEdges[1]) &&
      isEdgeBlocked(node.incidentEdges[0]) === edgeBlocked;
  };

  const traceFrom = (startEdgeIdx: number, startNodeIdx: number) => {
    const blocked = isEdgeBlocked(startEdgeIdx);
    const points: { x: number; y: number }[] = [
      { x: nodes[startNodeIdx].x, y: nodes[startNodeIdx].y },
    ];
    const edgeIndices: number[] = [];

    let curNodeIdx = startNodeIdx;
    let curEdgeIdx = startEdgeIdx;

    while (curEdgeIdx >= 0 && visited[curEdgeIdx] === 0) {
      visited[curEdgeIdx] = 1;
      edgeIndices.push(curEdgeIdx);
      const e = edges[curEdgeIdx];
      const nextNodeIdx = e.fromIdx === curNodeIdx ? e.toIdx : e.fromIdx;
      points.push({ x: nodes[nextNodeIdx].x, y: nodes[nextNodeIdx].y });

      if (!isPassThroughNode(nextNodeIdx, blocked)) break;
      const inc = nodes[nextNodeIdx].incidentEdges;
      const nextEdgeIdx = inc[0] === curEdgeIdx ? inc[1] : inc[0];
      if (visited[nextEdgeIdx] === 1) break;
      curNodeIdx = nextNodeIdx;
      curEdgeIdx = nextEdgeIdx;
    }

    const radii = new Array<number>(points.length).fill(0);
    for (let i = 1; i < points.length - 1; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];
      const v1x = p1.x - p0.x;
      const v1y = p1.y - p0.y;
      const v2x = p2.x - p1.x;
      const v2y = p2.y - p1.y;
      const lenA = Math.hypot(v1x, v1y);
      const lenB = Math.hypot(v2x, v2y);
      if (lenA <= 1 || lenB <= 1) continue;
      const cosA = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (lenA * lenB)));
      const deflection = Math.acos(cosA);
      radii[i] = computeRoadFilletRadius(deflection, lenA, lenB, tileSize).radius;
    }

    chains.push({ points, radii, edgeIndices, blocked });
  };

  // Start from non-pass-through anchor nodes first (spawns, bases, deg-1, deg-3+, blocked seams)
  for (let nIdx = 0; nIdx < nodes.length; nIdx++) {
    const node = nodes[nIdx];
    for (const eIdx of node.incidentEdges) {
      if (visited[eIdx] === 1) continue;
      const blocked = isEdgeBlocked(eIdx);
      if (!isPassThroughNode(nIdx, blocked)) {
        traceFrom(eIdx, nIdx);
      }
    }
  }

  // Fallback for any closed pure deg-2 loop
  for (let eIdx = 0; eIdx < edges.length; eIdx++) {
    if (visited[eIdx] === 1) continue;
    traceFrom(eIdx, edges[eIdx].fromIdx);
  }

  return chains;
}

function traceFilletedChain(
  g: CanvasRenderingContext2D,
  chain: FilletedRoadChain
): void {
  const pts = chain.points;
  if (pts.length < 2) return;
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const r = chain.radii[i];
    if (r > 0.5 && typeof g.arcTo === 'function') {
      g.arcTo(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, r);
    } else {
      g.lineTo(pts[i].x, pts[i].y);
    }
  }
  const last = pts[pts.length - 1];
  g.lineTo(last.x, last.y);
}

/**
 * 5-pass global `arcTo` filleted road graph renderer:
 * 1) Shoulder, 2) AO + Curb, 3) Asphalt Core, 4) Tire Ruts,
 * 5) Junction-trimmed Markings, Drainage Grates & Stop-Bars.
 */
function renderDetailedTracks(
  g: CanvasRenderingContext2D,
  level: LevelDef,
  graph: CompiledGraph,
  routeTable: RouteTable,
  pal: CanvasThemePalette
): void {
  const edges = graph.edges;
  const nodes = graph.nodes;
  const blockedMask = routeTable.blockedEdgeMask;
  const t = resolveTerrainTokens(pal);
  const chains = buildFilletedRoadChains(graph, blockedMask, ROAD_TILE_SIZE);

  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // Pass 1: Global road shoulder base
  g.strokeStyle = t.roadShoulder;
  g.lineWidth = 45;
  g.beginPath();
  for (let i = 0; i < chains.length; i++) {
    traceFilletedChain(g, chains[i]);
  }
  g.stroke();

  // Pass 2: Recessed ambient occlusion lip + outer curb + bevel trim
  g.strokeStyle = t.roadAo;
  g.lineWidth = 42.5;
  g.beginPath();
  for (let i = 0; i < chains.length; i++) {
    traceFilletedChain(g, chains[i]);
  }
  g.stroke();

  for (const blockedState of [false, true]) {
    let any = false;
    g.beginPath();
    for (let i = 0; i < chains.length; i++) {
      if (chains[i].blocked !== blockedState) continue;
      any = true;
      traceFilletedChain(g, chains[i]);
    }
    if (any) {
      g.strokeStyle = blockedState ? pal.roadOuterBlocked : t.roadCurb;
      g.lineWidth = 40.5;
      g.stroke();
    }
  }

  g.strokeStyle = pal.roadKerbTrim;
  g.lineWidth = 36;
  g.beginPath();
  for (let i = 0; i < chains.length; i++) {
    traceFilletedChain(g, chains[i]);
  }
  g.stroke();

  // Pass 3: Continuous asphalt core + subtle trimmed concrete seams
  for (const blockedState of [false, true]) {
    let any = false;
    g.beginPath();
    for (let i = 0; i < chains.length; i++) {
      if (chains[i].blocked !== blockedState) continue;
      any = true;
      traceFilletedChain(g, chains[i]);
    }
    if (any) {
      g.strokeStyle = blockedState ? t.roadBlocked : t.roadAsphalt;
      g.lineWidth = 34;
      g.stroke();
    }
  }

  // Subtle transverse expansion seams trimmed away from junctions & curves
  g.lineCap = 'butt';
  g.strokeStyle = pal.roadSeam;
  g.lineWidth = 1.05;
  g.beginPath();
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    if (e.length < 64) continue;
    const rng = createDeterministicRng(hashMapSeed(level.id, i * 131 + 17));
    const seamSpacing = 48 + Math.round(rng() * 10);
    for (let d = 28; d < e.length - 28; d += seamSpacing) {
      const px = e.ax + e.ux * d;
      const py = e.ay + e.uy * d;
      g.moveTo(px - e.nx * 15.5, py - e.ny * 15.5);
      g.lineTo(px + e.nx * 15.5, py + e.ny * 15.5);
    }
  }
  g.stroke();

  // Pass 4: Parallel wheel/tire ruts along straight open lane segments
  g.lineCap = 'round';
  g.strokeStyle = t.roadRut;
  g.lineWidth = 3.2;
  g.beginPath();
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    const startTrim = nodes[e.fromIdx].incidentEdges.length >= 2 ? 22 : 12;
    const endTrim = nodes[e.toIdx].incidentEdges.length >= 2 ? 22 : 12;
    if (e.length <= startTrim + endTrim + 10) continue;
    const t0 = startTrim;
    const t1 = e.length - endTrim;
    for (const side of [-7.5, 7.5]) {
      const ox = e.nx * side;
      const oy = e.ny * side;
      g.moveTo(e.ax + e.ux * t0 + ox, e.ay + e.uy * t0 + oy);
      g.lineTo(e.ax + e.ux * t1 + ox, e.ay + e.uy * t1 + oy);
    }
  }
  g.stroke();

  // Pass 5: Junction-trimmed dashed center markings, curb grates, stop-bars & flow arrows
  const isAnchor = (nodeIdx: number): boolean => {
    const n = nodes[nodeIdx];
    return n.kind === 'spawn' || n.kind === 'base' || n.incidentEdges.length >= 3;
  };

  for (const blockedState of [false, true]) {
    let any = false;
    g.save();
    g.setLineDash([9, 13]);
    g.lineWidth = 1.9;
    g.strokeStyle = blockedState ? pal.roadDashBlocked : t.roadMarking;
    g.beginPath();
    for (let i = 0; i < edges.length; i++) {
      if ((blockedMask[i] === 1) !== blockedState) continue;
      const e = edges[i];
      const trimA = isAnchor(e.fromIdx) ? 24 : 10;
      const trimB = isAnchor(e.toIdx) ? 24 : 10;
      if (e.length <= trimA + trimB + 8) continue;
      any = true;
      g.moveTo(e.ax + e.ux * trimA, e.ay + e.uy * trimA);
      g.lineTo(e.ax + e.ux * (e.length - trimB), e.ay + e.uy * (e.length - trimB));
    }
    if (any) g.stroke();
    g.restore();
  }

  // Painted transverse stop-bars pulled back cleanly before multi-lane junctions
  g.lineCap = 'butt';
  g.strokeStyle = t.roadMarking;
  g.lineWidth = 2.6;
  g.beginPath();
  for (let i = 0; i < edges.length; i++) {
    if (blockedMask[i] === 1) continue;
    const e = edges[i];
    if (e.length < 56) continue;
    if (nodes[e.fromIdx].incidentEdges.length >= 3) {
      const sx = e.ax + e.ux * 21;
      const sy = e.ay + e.uy * 21;
      g.moveTo(sx - e.nx * 12.5, sy - e.ny * 12.5);
      g.lineTo(sx + e.nx * 12.5, sy + e.ny * 12.5);
    }
    if (nodes[e.toIdx].incidentEdges.length >= 3) {
      const sx = e.bx - e.ux * 21;
      const sy = e.by - e.uy * 21;
      g.moveTo(sx - e.nx * 12.5, sy - e.ny * 12.5);
      g.lineTo(sx + e.nx * 12.5, sy + e.ny * 12.5);
    }
  }
  g.stroke();

  // Deterministic curb-side storm drainage grates on longer straight segments
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    if (e.length < 130) continue;
    const rng = createDeterministicRng(hashMapSeed(level.id, i * 257 + 91));
    const d = e.length * (0.35 + rng() * 0.3);
    const side = rng() < 0.5 ? -1 : 1;
    const gx = e.ax + e.ux * d + e.nx * (side * 13.2);
    const gy = e.ay + e.uy * d + e.ny * (side * 13.2);
    const angle = Math.atan2(e.uy, e.ux);
    g.save();
    g.translate(gx, gy);
    g.rotate(angle);
    g.fillStyle = t.roadAo;
    g.fillRect(-5, -2.2, 10, 4.4);
    g.strokeStyle = t.roadCurb;
    g.lineWidth = 0.8;
    g.beginPath();
    for (let sx = -3.2; sx <= 3.2; sx += 2.1) {
      g.moveTo(sx, -1.8);
      g.lineTo(sx, 1.8);
    }
    g.stroke();
    g.restore();
  }

  // Reinforced junction pads for deg >= 3 intersections (keeps curves clean & seamless)
  for (const node of nodes) {
    if (node.kind !== 'junction' || node.incidentEdges.length < 3) continue;
    g.save();
    g.fillStyle = t.roadAsphalt;
    g.beginPath();
    g.arc(node.x, node.y, 16.5, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = t.roadRut;
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(node.x, node.y, 11.5, 0, Math.PI * 2);
    g.stroke();

    // Subtle maintenance hatch cross-ticks
    g.strokeStyle = pal.roadSeam;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(node.x - 4, node.y);
    g.lineTo(node.x + 4, node.y);
    g.moveTo(node.x, node.y - 4);
    g.lineTo(node.x, node.y + 4);
    g.stroke();
    g.restore();
  }

  // Faint painted directional flow arrows leaving each Spawn Gate
  g.strokeStyle = t.roadMarking;
  g.lineWidth = 1.8;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  for (const spawnIdx of graph.spawnNodeIndices) {
    const sNode = nodes[spawnIdx];
    for (const edgeIdx of sNode.incidentEdges) {
      const e = edges[edgeIdx];
      const forward = e.fromIdx === spawnIdx;
      const ux = forward ? e.ux : -e.ux;
      const uy = forward ? e.uy : -e.uy;
      const nx = -uy;
      const ny = ux;
      for (const dist of [42, 62]) {
        if (dist > e.length - 18) continue;
        const cx = sNode.x + ux * dist;
        const cy = sNode.y + uy * dist;
        g.moveTo(cx - ux * 5 - nx * 5.5, cy - uy * 5 - ny * 5.5);
        g.lineTo(cx + ux * 4.5, cy + uy * 4.5);
        g.lineTo(cx - ux * 5 + nx * 5.5, cy - uy * 5 + ny * 5.5);
      }
    }
  }
  g.stroke();

  g.restore();
}

/**
 * Shared Phase-1 grounding helper: bakes a unified SE cast shadow (Daylight ~0.32,
 * Dark ~0.48–0.52 alpha) plus a 3-step contact ambient occlusion ring directly under
 * every obstacle footprint with zero per-frame shadowBlur.
 */
function renderObstacleContactAoAndShadow(
  g: CanvasRenderingContext2D,
  traceShape: () => void,
  t: TerrainPaletteTokens,
  isTall: boolean
): void {
  const dx = isTall ? 5.5 : 2.5;
  const dy = isTall ? 6.5 : 3.0;

  // 1. Unified SE cast shadow
  g.save();
  g.translate(dx, dy);
  traceShape();
  g.fillStyle = t.obsShadow;
  g.fill();
  g.restore();

  // 2. 3-step contact ambient occlusion rings right around footprint base
  g.save();
  g.strokeStyle = t.obsAo;
  g.lineJoin = 'round';
  const rings: readonly [number, number][] = isTall
    ? [
        [10, 0.08],
        [6, 0.15],
        [2.8, 0.24],
      ]
    : [
        [6.5, 0.06],
        [4, 0.12],
        [1.8, 0.18],
      ];
  for (const [lw, alpha] of rings) {
    g.globalAlpha = alpha;
    g.lineWidth = lw;
    traceShape();
    g.stroke();
  }
  g.restore();
}

/**
 * Renders low obstacles (shoot-over cover: supply pallets/crates & sandbag/rubble clusters)
 * with subtle low ground shadow and grounded detail — no dashed wireframe boxes.
 */
function renderLowObstacle(
  g: CanvasRenderingContext2D,
  obs: MapObstacleDef,
  pal: CanvasThemePalette
): void {
  const rng = createDeterministicRng(hashMapSeed(obs.id + ':' + (obs.label ?? ''), 29));
  const t = resolveTerrainTokens(pal);
  g.save();

  if (obs.shape.kind === 'rect') {
    const { x, y, width, height } = obs.shape;
    const ch = Math.min(4, Math.min(width, height) * 0.16);
    const tracePallet = () => {
      g.beginPath();
      g.moveTo(x + ch, y);
      g.lineTo(x + width - ch, y);
      g.lineTo(x + width, y + ch);
      g.lineTo(x + width, y + height - ch);
      g.lineTo(x + width - ch, y + height);
      g.lineTo(x + ch, y + height);
      g.lineTo(x, y + height - ch);
      g.lineTo(x, y + ch);
      g.closePath();
    };

    // Unified SE cast shadow + 3-step contact AO ring
    renderObstacleContactAoAndShadow(g, tracePallet, t, false);

    // Base crate/pallet body
    tracePallet();
    g.fillStyle = pal.lowObsFill;
    g.fill();
    g.strokeStyle = pal.lowObsStroke;
    g.lineWidth = 1.6;
    g.stroke();

    // Slat planks running across the pallet/crate
    g.save();
    tracePallet();
    g.clip();
    const horiz = width >= height;
    g.strokeStyle = pal.lowObsDetail;
    g.lineWidth = 1.1;
    g.beginPath();
    if (horiz) {
      for (let py = y + 6; py < y + height - 3; py += 6) {
        g.moveTo(x + 2, py);
        g.lineTo(x + width - 2, py);
      }
    } else {
      for (let px = x + 6; px < x + width - 3; px += 6) {
        g.moveTo(px, y + 2);
        g.lineTo(px, y + height - 2);
      }
    }
    g.stroke();
    g.restore();

    // NW specular rim bevel catchlight
    g.strokeStyle = t.obsRim;
    g.lineWidth = 1.35;
    g.beginPath();
    g.moveTo(x + ch, y + 1.2);
    g.lineTo(x + width - ch, y + 1.2);
    g.moveTo(x + 1.2, y + ch);
    g.lineTo(x + 1.2, y + height - ch);
    g.stroke();

    if (width >= 20 && height >= 16) {
      g.fillStyle = pal.lowObsStroke;
      const sx = x + width * 0.25;
      const sy = y + height * 0.25;
      g.globalAlpha = 0.45;
      g.fillRect(sx, sy, Math.max(4, width * 0.16), height * 0.5);
      g.fillRect(x + width * 0.62, sy, Math.max(4, width * 0.16), height * 0.5);
      g.globalAlpha = 1;
    }
  } else {
    // Low sandbag / rubble cluster inside circular footprint
    const { x, y, radius } = obs.shape;
    const bagCount = radius >= 15 ? 4 : 3;
    const traceBase = () => {
      g.beginPath();
      g.arc(x, y, radius * 0.94, 0, Math.PI * 2);
    };
    renderObstacleContactAoAndShadow(g, traceBase, t, false);

    // Outer rubble ring
    g.fillStyle = pal.lowObsFill;
    g.beginPath();
    g.arc(x, y, radius * 0.92, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = pal.lowObsStroke;
    g.lineWidth = 1.4;
    g.stroke();

    for (let i = 0; i < bagCount; i++) {
      const a = (i / bagCount) * Math.PI * 2 + rng() * 0.5;
      const dist = radius * (0.28 + rng() * 0.16);
      const bx = x + Math.cos(a) * dist;
      const by = y + Math.sin(a) * dist;
      const rw = radius * (0.36 + rng() * 0.14);
      const rh = radius * (0.24 + rng() * 0.1);
      g.save();
      g.translate(bx, by);
      g.rotate(a + Math.PI * 0.5);
      g.fillStyle = pal.lowObsFill;
      g.beginPath();
      g.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = pal.lowObsStroke;
      g.lineWidth = 1.1;
      g.stroke();
      g.strokeStyle = t.obsRim;
      g.lineWidth = 0.95;
      g.beginPath();
      g.ellipse(0, -rh * 0.25, rw * 0.55, rh * 0.22, 0, Math.PI, Math.PI * 2);
      g.stroke();
      g.restore();
    }
  }

  g.restore();
}

function renderRockFormation(
  g: CanvasRenderingContext2D,
  obs: MapObstacleDef,
  pal: CanvasThemePalette,
  rng: () => number
): void {
  const t = resolveTerrainTokens(pal);
  const c = getTerrainShapeCenter(obs.shape);
  const rx = obs.shape.kind === 'rect' ? obs.shape.width * 0.5 : obs.shape.radius;
  const ry = obs.shape.kind === 'rect' ? obs.shape.height * 0.5 : obs.shape.radius;
  const verts = obs.shape.kind === 'rect' ? 9 : 10;
  const outerPts: { x: number; y: number }[] = [];
  for (let i = 0; i < verts; i++) {
    const a = (i / verts) * Math.PI * 2 + (rng() - 0.5) * 0.18;
    const radScale = 0.8 + rng() * 0.2;
    outerPts.push({
      x: c.x + Math.cos(a) * rx * radScale,
      y: c.y + Math.sin(a) * ry * radScale,
    });
  }
  const traceRock = (pts: readonly { x: number; y: number }[]) => {
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.closePath();
  };

  // Unified SE cast shadow + 3-step contact AO ring
  renderObstacleContactAoAndShadow(g, () => traceRock(outerPts), t, true);

  // Main rock body
  traceRock(outerPts);
  g.fillStyle = pal.tallObsFill;
  g.fill();
  g.strokeStyle = pal.tallObsStroke;
  g.lineWidth = 2;
  g.lineJoin = 'round';
  g.stroke();

  // Sunlit top-left facet & shaded bottom-right cliff face
  const ridgeX = c.x - rx * (0.1 + rng() * 0.12);
  const ridgeY = c.y - ry * (0.12 + rng() * 0.12);
  g.save();
  traceRock(outerPts);
  g.clip();

  // Shadowed SE side
  g.fillStyle = pal.coverShadowRim;
  g.beginPath();
  g.moveTo(ridgeX, ridgeY);
  for (let i = 0; i <= Math.floor(verts * 0.55); i++) {
    const p = outerPts[i % verts];
    g.lineTo(p.x, p.y);
  }
  g.closePath();
  g.fill();

  // Highlighted NW plateau facet
  g.fillStyle = t.obsRim;
  g.globalAlpha = 0.30;
  g.beginPath();
  g.moveTo(ridgeX, ridgeY);
  for (let i = Math.floor(verts * 0.45); i < verts; i++) {
    const p = outerPts[i];
    g.lineTo(p.x, p.y);
  }
  g.lineTo(outerPts[0].x, outerPts[0].y);
  g.closePath();
  g.fill();
  g.globalAlpha = 1;

  // Facet ridge creases
  g.strokeStyle = pal.coverShadowRim;
  g.lineWidth = 1.1;
  g.beginPath();
  for (let i = 0; i < verts; i += 2) {
    g.moveTo(ridgeX, ridgeY);
    g.lineTo(outerPts[i].x, outerPts[i].y);
  }
  g.stroke();
  g.restore();

  // Crisp NW specular rim crest along ridge
  g.strokeStyle = t.obsRim;
  g.lineWidth = 1.35;
  g.beginPath();
  g.moveTo(ridgeX - rx * 0.25, ridgeY - ry * 0.15);
  g.lineTo(ridgeX, ridgeY);
  g.lineTo(ridgeX + rx * 0.18, ridgeY - ry * 0.22);
  g.stroke();

  // Accent rock pebble tucked on the corner
  if (Math.min(rx, ry) >= 13) {
    const ax = c.x + rx * 0.42;
    const ay = c.y + ry * 0.36;
    const ar = Math.min(rx, ry) * 0.24;
    g.fillStyle = pal.tallObsFill;
    g.beginPath();
    g.arc(ax, ay, ar, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = pal.tallObsStroke;
    g.lineWidth = 1.2;
    g.stroke();
  }
}

function renderConcreteBunker(
  g: CanvasRenderingContext2D,
  obs: MapObstacleDef,
  pal: CanvasThemePalette,
  rng: () => number
): void {
  const t = resolveTerrainTokens(pal);
  const drawBolt = (bx: number, by: number) => {
    g.fillStyle = pal.coverShadowRim;
    g.beginPath();
    g.arc(bx + 0.5, by + 0.6, 1.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = pal.coverRivet;
    g.beginPath();
    g.arc(bx, by, 1.25, 0, Math.PI * 2);
    g.fill();
  };

  if (obs.shape.kind === 'rect') {
    const { x, y, width, height } = obs.shape;
    const ch = Math.min(6, Math.min(width, height) * 0.22);
    const traceCasemate = () => {
      g.beginPath();
      g.moveTo(x + ch, y);
      g.lineTo(x + width - ch, y);
      g.lineTo(x + width, y + ch);
      g.lineTo(x + width, y + height - ch);
      g.lineTo(x + width - ch, y + height);
      g.lineTo(x + ch, y + height);
      g.lineTo(x, y + height - ch);
      g.lineTo(x, y + ch);
      g.closePath();
    };

    // Unified SE cast shadow + 3-step contact AO ring
    renderObstacleContactAoAndShadow(g, traceCasemate, t, true);

    // Concrete casemate body
    traceCasemate();
    g.fillStyle = pal.tallObsFill;
    g.fill();
    g.strokeStyle = pal.tallObsStroke;
    g.lineWidth = 2.1;
    g.lineJoin = 'round';
    g.stroke();

    // NW specular rim bevel catchlight & SE shadow rim
    g.strokeStyle = t.obsRim;
    g.lineWidth = 1.65;
    g.beginPath();
    g.moveTo(x + 1.5, y + height - ch);
    g.lineTo(x + 1.5, y + ch);
    g.lineTo(x + ch, y + 1.5);
    g.lineTo(x + width - ch, y + 1.5);
    g.stroke();

    g.strokeStyle = pal.coverShadowRim;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x + width - 1.5, y + ch);
    g.lineTo(x + width - 1.5, y + height - ch);
    g.lineTo(x + width - ch, y + height - 1.5);
    g.lineTo(x + ch, y + height - 1.5);
    g.stroke();

    // Recessed parapet roof
    if (width >= 18 && height >= 16) {
      g.strokeStyle = pal.coverShadowRim;
      g.lineWidth = 1.2;
      g.strokeRect(x + 5, y + 5, width - 10, height - 10);

      // Slatted roof vent / blast hatch (no text!)
      const vw = Math.max(8, (width - 14) * 0.55);
      const vh = Math.max(6, (height - 14) * 0.5);
      const vx = x + (width - vw) * 0.5;
      const vy = y + (height - vh) * 0.5;
      g.fillStyle = pal.coverShadowRim;
      g.globalAlpha = 0.42;
      g.fillRect(vx, vy, vw, vh);
      g.globalAlpha = 1;
      g.strokeStyle = pal.coverHighlight;
      g.lineWidth = 1;
      g.beginPath();
      for (let sy = vy + 2.5; sy < vy + vh - 1.5; sy += 3.5) {
        g.moveTo(vx + 1.5, sy);
        g.lineTo(vx + vw - 1.5, sy);
      }
      g.stroke();

      // Subtle hairline crack across concrete slab
      if (rng() < 0.7) {
        const cx = x + 4 + rng() * (width - 8);
        const cy = y + 3;
        g.strokeStyle = pal.coverShadowRim;
        g.lineWidth = 0.9;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + (rng() - 0.5) * 6, cy + 5);
        g.lineTo(cx + (rng() - 0.5) * 8, cy + 9);
        g.stroke();
      }
    }

    // Corner anchor bolts
    if (width >= 20 && height >= 20) {
      drawBolt(x + 5.5, y + 5.5);
      drawBolt(x + width - 5.5, y + 5.5);
      drawBolt(x + 5.5, y + height - 5.5);
      drawBolt(x + width - 5.5, y + height - 5.5);
    }
  } else {
    // Circular fortified concrete pillbox turret base
    const { x, y, radius } = obs.shape;
    const tracePillbox = () => {
      g.beginPath();
      g.arc(x, y, radius, 0, Math.PI * 2);
    };
    renderObstacleContactAoAndShadow(g, tracePillbox, t, true);

    g.fillStyle = pal.tallObsFill;
    tracePillbox();
    g.fill();
    g.strokeStyle = pal.tallObsStroke;
    g.lineWidth = 2.1;
    g.stroke();

    // Directional NW specular rim bevel / SE shadow rim
    g.strokeStyle = t.obsRim;
    g.lineWidth = 1.85;
    g.beginPath();
    g.arc(x, y, Math.max(2, radius - 1.6), Math.PI * 0.85, Math.PI * 1.85);
    g.stroke();
    g.strokeStyle = pal.coverShadowRim;
    g.lineWidth = 1.8;
    g.beginPath();
    g.arc(x, y, Math.max(2, radius - 1.6), -Math.PI * 0.15, Math.PI * 0.85);
    g.stroke();

    // Recessed inner bunker cupola & blast slit ring
    if (radius > 10) {
      g.strokeStyle = pal.coverShadowRim;
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(x, y, radius * 0.56, 0, Math.PI * 2);
      g.stroke();

      g.fillStyle = pal.coverShadowRim;
      g.globalAlpha = 0.4;
      g.beginPath();
      g.arc(x, y, radius * 0.34, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;

      // Cross-brace steel ribs radiating from cupola
      g.strokeStyle = pal.coverHighlight;
      g.lineWidth = 1.1;
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        g.moveTo(x + Math.cos(a) * radius * 0.36, y + Math.sin(a) * radius * 0.36);
        g.lineTo(x + Math.cos(a) * radius * 0.82, y + Math.sin(a) * radius * 0.82);
      }
      g.stroke();
    }

    const boltR = Math.max(6, radius - 4.5);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      drawBolt(x + Math.cos(a) * boltR, y + Math.sin(a) * boltR);
    }
  }
}

function renderShippingContainer(
  g: CanvasRenderingContext2D,
  obs: MapObstacleDef,
  pal: CanvasThemePalette
): void {
  if (obs.shape.kind !== 'rect') {
    renderConcreteBunker(g, obs, pal, createDeterministicRng(hashMapSeed(obs.id, 13)));
    return;
  }
  const t = resolveTerrainTokens(pal);
  const { x, y, width, height } = obs.shape;
  const r = Math.min(3.5, Math.min(width, height) * 0.14);
  const traceBox = () => {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + width - r, y);
    g.quadraticCurveTo(x + width, y, x + width, y + r);
    g.lineTo(x + width, y + height - r);
    g.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    g.lineTo(x + r, y + height);
    g.quadraticCurveTo(x, y + height, x, y + height - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  };

  // Unified SE cast shadow + 3-step contact AO ring
  renderObstacleContactAoAndShadow(g, traceBox, t, true);

  // Container hull
  traceBox();
  g.fillStyle = pal.tallObsFill;
  g.fill();
  g.strokeStyle = pal.tallObsStroke;
  g.lineWidth = 2;
  g.stroke();

  // Subtle accent stripe along one end cap
  const horiz = width >= height;
  g.save();
  traceBox();
  g.clip();
  g.fillStyle = pal.tallObsHatch;
  if (horiz) {
    g.fillRect(x, y, Math.min(7, width * 0.18), height);
  } else {
    g.fillRect(x, y, width, Math.min(7, height * 0.18));
  }

  // Corrugated steel roof ribs perpendicular to the long axis
  const step = 6;
  if (horiz) {
    for (let rx = x + 6; rx < x + width - 4; rx += step) {
      g.strokeStyle = pal.coverShadowRim;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(rx, y + 2);
      g.lineTo(rx, y + height - 2);
      g.stroke();
      g.strokeStyle = pal.coverHighlight;
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(rx + 1.5, y + 2);
      g.lineTo(rx + 1.5, y + height - 2);
      g.stroke();
    }
  } else {
    for (let ry = y + 6; ry < y + height - 4; ry += step) {
      g.strokeStyle = pal.coverShadowRim;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x + 2, ry);
      g.lineTo(x + width - 2, ry);
      g.stroke();
      g.strokeStyle = pal.coverHighlight;
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(x + 2, ry + 1.5);
      g.lineTo(x + width - 2, ry + 1.5);
      g.stroke();
    }
  }
  g.restore();

  // NW specular rim bevel catchlight
  g.strokeStyle = t.obsRim;
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(x + 1.5, y + height - r);
  g.lineTo(x + 1.5, y + r);
  g.lineTo(x + width - r, y + 1.5);
  g.stroke();

  // Reinforced steel corner castings
  const cSize = Math.min(4.5, Math.min(width, height) * 0.22);
  g.fillStyle = pal.coverRivet;
  g.fillRect(x + 1, y + 1, cSize, cSize);
  g.fillRect(x + width - cSize - 1, y + 1, cSize, cSize);
  g.fillRect(x + 1, y + height - cSize - 1, cSize, cSize);
  g.fillRect(x + width - cSize - 1, y + height - cSize - 1, cSize, cSize);
}

/**
 * Renders Tall LOS Cover obstacles as illustrated, grounded top-down terrain:
 * jagged rock formations, reinforced concrete bunkers/pillboxes, or industrial
 * shipping containers — keeping exact collision/LOS footprints with zero "LOS" text.
 */
export function renderTallCoverObstacle(
  g: CanvasRenderingContext2D,
  obs: MapObstacleDef,
  pal: CanvasThemePalette
): void {
  const seed = hashMapSeed(obs.id + ':' + (obs.label ?? ''), 73);
  const rng = createDeterministicRng(seed);
  g.save();

  if (obs.shape.kind === 'circle') {
    if (seed % 2 === 0) {
      renderRockFormation(g, obs, pal, rng);
    } else {
      renderConcreteBunker(g, obs, pal, rng);
    }
  } else {
    const pick = seed % 3;
    if (pick === 0) {
      renderRockFormation(g, obs, pal, rng);
    } else if (pick === 1) {
      renderConcreteBunker(g, obs, pal, rng);
    } else {
      renderShippingContainer(g, obs, pal);
    }
  }

  g.restore();
}

/**
 * Renders Spawn Gates with crisp painted hazard chevron striping around each entry collar
 * and an entry chevron oriented along the spawn's actual outgoing lane vector.
 */
function renderSpawnGates(
  g: CanvasRenderingContext2D,
  graph: CompiledGraph,
  pal: CanvasThemePalette
): void {
  for (const spawnIdx of graph.spawnNodeIndices) {
    const n = graph.nodes[spawnIdx];

    // Determine outgoing lane direction so spawn arrows always point into the lane
    let dirX = 1;
    let dirY = 0;
    if (n.incidentEdges.length > 0) {
      const e = graph.edges[n.incidentEdges[0]];
      const forward = e.fromIdx === spawnIdx;
      dirX = forward ? e.ux : -e.ux;
      dirY = forward ? e.uy : -e.uy;
    }
    const angle = Math.atan2(dirY, dirX);

    g.save();
    g.translate(n.x, n.y);

    // Outer recessed collar shadow
    g.fillStyle = pal.roadRecess;
    g.beginPath();
    g.arc(0, 0, 30.5, 0, Math.PI * 2);
    g.fill();

    // Painted hazard chevron ring (annulus r=22.5..29)
    g.save();
    g.beginPath();
    g.arc(0, 0, 29, 0, Math.PI * 2);
    g.arc(0, 0, 22.5, 0, Math.PI * 2, true);
    g.clip('evenodd');

    g.fillStyle = pal.spawnHazardDark;
    g.fillRect(-32, -32, 64, 64);

    g.rotate(angle - Math.PI * 0.25);
    g.fillStyle = pal.spawnHazardLight;
    for (let sx = -44; sx <= 44; sx += 11) {
      g.fillRect(sx, -36, 5.2, 72);
    }
    g.restore();

    // Crisp outer rim stroke around hazard ring
    g.strokeStyle = pal.coverShadowRim;
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(0, 0, 29, 0, Math.PI * 2);
    g.stroke();

    // Recessed spawn portal interior
    g.fillStyle = pal.spawnFill;
    g.beginPath();
    g.arc(0, 0, 22.5, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#ef4444';
    g.lineWidth = 2.4;
    g.stroke();

    // Directional spawn chevron oriented along the lane
    g.rotate(angle);
    g.fillStyle = '#ef4444';
    g.beginPath();
    g.moveTo(9.5, 0);
    g.lineTo(-5.5, -8.2);
    g.lineTo(-2.5, 0);
    g.lineTo(-5.5, 8.2);
    g.closePath();
    g.fill();

    g.restore();
  }
}

/**
 * Renders the Core / Base Bastion with a reinforced recessed pad, anchor bolts,
 * double concentric armor ring, and faceted hexagonal core emblem.
 */
function renderCoreBastion(
  g: CanvasRenderingContext2D,
  graph: CompiledGraph,
  pal: CanvasThemePalette
): void {
  for (const baseIdx of graph.baseNodeIndices) {
    const n = graph.nodes[baseIdx];
    g.save();
    g.translate(n.x, n.y);

    // 1. Outer recessed concrete foundation shadow
    g.fillStyle = pal.roadRecess;
    g.beginPath();
    g.arc(0, 0, 41, 0, Math.PI * 2);
    g.fill();

    // 2. Reinforced octagonal apron framing the Core
    g.fillStyle = pal.corePadOuter;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * 39;
      const py = Math.sin(a) * 39;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    g.strokeStyle = pal.coverHighlight;
    g.lineWidth = 1.4;
    g.stroke();

    // 3. Recessed luminous containment groove ring
    g.strokeStyle = pal.corePadRecess;
    g.lineWidth = 3.5;
    g.beginPath();
    g.arc(0, 0, 33.5, 0, Math.PI * 2);
    g.stroke();

    // 4. 8 perimeter anchor bolts on the reinforced apron
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const bx = Math.cos(a) * 35.2;
      const by = Math.sin(a) * 35.2;
      g.fillStyle = pal.coverShadowRim;
      g.beginPath();
      g.arc(bx + 0.5, by + 0.6, 1.7, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = pal.coverRivet;
      g.beginPath();
      g.arc(bx, by, 1.4, 0, Math.PI * 2);
      g.fill();
    }

    // 5. Core inner bastion plate
    g.fillStyle = pal.baseFill;
    g.beginPath();
    g.arc(0, 0, 30, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#10b981';
    g.lineWidth = 2.8;
    g.stroke();

    // Subtle inner reticle ticks
    g.strokeStyle = pal.corePadRecess;
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(0, 0, 22, 0, Math.PI * 2);
    g.stroke();

    // 6. Central emerald hexagonal core emblem with crisp highlight bevel
    g.fillStyle = '#10b981';
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 14;
      const py = Math.sin(a) * 14;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();

    g.fillStyle = 'rgba(236, 253, 245, 0.42)';
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 7.2;
      const py = Math.sin(a) * 7.2;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();

    g.restore();
  }
}

/**
 * Renders the full static tactical map terrain onto an offscreen canvas context.
 * Called ONLY when a map loads, barricades change, or the active theme switches,
 * keeping steady-state 60 FPS rendering at a single drawImage blit.
 */
export function renderStaticMapTerrain(
  g: CanvasRenderingContext2D,
  level: LevelDef,
  graph: CompiledGraph,
  routeTable: RouteTable,
  pal: CanvasThemePalette,
  options?: { skipClear?: boolean }
): void {
  const { width: mapW, height: mapH } = getLevelDimensions(level);
  if (!options?.skipClear) {
    g.clearRect(0, 0, mapW, mapH);
  }

  // 0. Proving Ground / Test Room floor blueprint ticks & corner registration marks
  renderProvingGroundFloor(g, level, pal, mapW, mapH);

  // 1. Water Zones (under roads so bridges cleanly span rivers/canals)
  renderWaterZones(g, level.waterZones, pal, mapW, mapH);

  // 2. Layered procedural track lanes (kerbs, seams, deterministic grime, dashes, junctions, flow arrows)
  renderDetailedTracks(g, level, graph, routeTable, pal);

  // 3. Map Obstacles (low cover + bevelled 3D tall LOS bunkers)
  for (const obs of level.mapObstacles) {
    if (obs.kind === 'tall') {
      renderTallCoverObstacle(g, obs, pal);
    } else {
      renderLowObstacle(g, obs, pal);
    }
  }

  // 4. Spawn Gates (painted hazard chevron collar + lane-oriented entry chevron)
  renderSpawnGates(g, graph, pal);

  // 5. Core / Base Bastion (reinforced octagonal recessed pad + anchor bolts + core hex)
  renderCoreBastion(g, graph, pal);
}
