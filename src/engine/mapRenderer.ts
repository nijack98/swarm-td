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
import {
  circleInsidePolygon,
  circleIntersectsShape,
  distSqPointToSegment,
  getWaterZoneShorelinePolygon,
} from './mapGeometry';
import {
  BridsonDebrisSample,
  SurfaceTileKind,
  createAsphaltPatternCanvas,
  createGroundNoiseCanvas,
  generateBridsonDebrisSamples,
} from './mapSurface';
import { CompiledGraph, RouteTable } from './pathfinding';

export const MAX_STATIC_OFFSCREEN_DPR = 2.0;
export const ROAD_TILE_SIZE = 50;
export const ROAD_COLLISION_HALF_WIDTH = 21;
export const OBSTACLE_SOUTH_EXTRUDE_TALL = 11; // 0.22 * 50u
export const OBSTACLE_SOUTH_EXTRUDE_LOW = 5;
export const ROOF_OVERHANG_NORTH_WING = 4; // 0.08 * 50u

const groundTextureCache = new Map<string, OffscreenCanvas | HTMLCanvasElement>();
const asphaltTextureCache = new Map<string, OffscreenCanvas | HTMLCanvasElement>();

function isLightTerrainColor(groundBase: string): boolean {
  const m = groundBase.match(/^oklch\(\s*([\d.]+)/i);
  if (m) return Number(m[1]) >= 0.55;
  if (groundBase.startsWith('#') && groundBase.length >= 7) {
    const r = parseInt(groundBase.slice(1, 3), 16) || 0;
    const g = parseInt(groundBase.slice(3, 5), 16) || 0;
    const b = parseInt(groundBase.slice(5, 7), 16) || 0;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b >= 140;
  }
  return false;
}

function getCachedGroundTile(
  baseColor: string,
  altColor: string,
  seed: number
): OffscreenCanvas | HTMLCanvasElement | null {
  const key = `${baseColor}|${altColor}|${seed & 0xffff}`;
  const hit = groundTextureCache.get(key);
  if (hit) return hit;
  const built = createGroundNoiseCanvas(200, baseColor, altColor, seed, 1.8);
  if (built) {
    if (groundTextureCache.size > 12) groundTextureCache.clear();
    groundTextureCache.set(key, built);
  }
  return built;
}

function getCachedAsphaltTile(
  asphaltColor: string,
  seed: number,
  isLight: boolean
): OffscreenCanvas | HTMLCanvasElement | null {
  const key = `${asphaltColor}|${isLight ? 'L' : 'D'}|${seed & 0xfff}`;
  const hit = asphaltTextureCache.get(key);
  if (hit) return hit;
  const built = createAsphaltPatternCanvas(96, asphaltColor, seed, isLight);
  if (built) {
    if (asphaltTextureCache.size > 12) asphaltTextureCache.clear();
    asphaltTextureCache.set(key, built);
  }
  return built;
}

export function clearMapProceduralTextureCaches(): void {
  groundTextureCache.clear();
  asphaltTextureCache.clear();
}

/**
 * Builds a read-only tile classification grid matching the map's exact geometry
 * strictly for deterministic Bridson Poisson-disc debris exclusion checks.
 */
export function buildLevelTileGridForDebris(
  level: LevelDef,
  graph: CompiledGraph,
  mapW: number,
  mapH: number,
  cellSize = ROAD_TILE_SIZE
): { cols: number; rows: number; grid: SurfaceTileKind[][] } {
  const cols = Math.max(1, Math.ceil(mapW / cellSize));
  const rows = Math.max(1, Math.ceil(mapH / cellSize));
  const grid: SurfaceTileKind[][] = Array.from({ length: rows }, () =>
    Array<SurfaceTileKind>(cols).fill('buildable')
  );

  for (let r = 0; r < rows; r++) {
    const cy = (r + 0.5) * cellSize;
    for (let c = 0; c < cols; c++) {
      const cx = (c + 0.5) * cellSize;
      // Check water first
      for (const wz of level.waterZones) {
        if (circleIntersectsShape(cx, cy, cellSize * 0.48, wz.shape)) {
          grid[r][c] = 'water_buildable';
          break;
        }
      }
      if (grid[r][c] !== 'buildable') continue;
      // Check obstacles
      for (const obs of level.mapObstacles) {
        if (circleIntersectsShape(cx, cy, cellSize * 0.45, obs.shape)) {
          grid[r][c] = obs.kind === 'tall' ? 'tall_obstacle' : 'obstacle';
          break;
        }
      }
      if (grid[r][c] !== 'buildable') continue;
      // Check road edges
      for (const e of graph.edges) {
        const dSq = distSqPointToSegment(cx, cy, e.ax, e.ay, e.bx, e.by);
        if (dSq <= Math.pow(cellSize * 0.56, 2)) {
          grid[r][c] = 'path';
          break;
        }
      }
    }
  }
  for (const sIdx of graph.spawnNodeIndices) {
    const n = graph.nodes[sIdx];
    const c = Math.max(0, Math.min(cols - 1, Math.floor(n.x / cellSize)));
    const r = Math.max(0, Math.min(rows - 1, Math.floor(n.y / cellSize)));
    grid[r][c] = 'spawn';
  }
  for (const bIdx of graph.baseNodeIndices) {
    const n = graph.nodes[bIdx];
    const c = Math.max(0, Math.min(cols - 1, Math.floor(n.x / cellSize)));
    const r = Math.max(0, Math.min(rows - 1, Math.floor(n.y / cellSize)));
    grid[r][c] = 'base';
  }

  return { cols, rows, grid };
}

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

function renderBridsonDebris(
  g: CanvasRenderingContext2D,
  samples: readonly BridsonDebrisSample[],
  t: TerrainPaletteTokens,
  isLight: boolean
): void {
  if (samples.length === 0) return;
  g.save();
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    g.save();
    g.translate(s.x, s.y);
    g.rotate(s.angle);
    if (s.kind === 'stain') {
      g.fillStyle = isLight ? '#2a3440' : '#060a10';
      g.globalAlpha = Math.min(0.28, Math.max(0.10, s.alpha * (isLight ? 0.58 : 0.85)));
      g.beginPath();
      g.ellipse(0, 0, s.radius * 1.32, s.radius * 0.86, 0, 0, Math.PI * 2);
      g.fill();
    } else if (s.kind === 'oil') {
      g.fillStyle = isLight ? '#1c232b' : '#030508';
      g.globalAlpha = Math.min(0.34, Math.max(0.14, s.alpha * (isLight ? 0.72 : 0.95)));
      g.beginPath();
      g.ellipse(0, 0, s.radius * 1.22, s.radius * 0.76, 0, 0, Math.PI * 2);
      g.fill();
    } else if (s.kind === 'rubble') {
      g.fillStyle = t.obsSide;
      g.strokeStyle = t.obsAo;
      g.globalAlpha = Math.min(0.86, Math.max(0.42, s.alpha * 1.45));
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(-s.radius * 1.05, -s.radius * 0.35);
      g.lineTo(s.radius * 0.42, -s.radius * 0.88);
      g.lineTo(s.radius * 1.05, s.radius * 0.28);
      g.lineTo(-s.radius * 0.25, s.radius * 0.82);
      g.closePath();
      g.fill();
      g.stroke();
    } else {
      g.fillStyle = isLight ? '#384654' : t.groundTick;
      g.globalAlpha = Math.min(0.72, Math.max(0.36, s.alpha * 1.35));
      g.beginPath();
      g.arc(0, 0, Math.max(1.3, s.radius), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
  g.restore();
}

/**
 * Renders the Proving Ground / Test Room idle floor: procedural 3-octave fBm grit,
 * subtle 2×2 / 4×4 slab expansion joints, faint 3 px L-shaped corner survey ticks,
 * deterministic Bridson border/wall debris, recessed border vignette, and registration marks.
 */
function renderProvingGroundFloor(
  g: CanvasRenderingContext2D,
  level: LevelDef,
  graph: CompiledGraph,
  pal: CanvasThemePalette,
  mapW: number,
  mapH: number
): void {
  const t = resolveTerrainTokens(pal);
  const isLight = isLightTerrainColor(t.groundBase);
  const seed = hashMapSeed(level.id, 17);
  g.save();

  // Base terrain tone fill (lifts dark themes out of black crush & clamps Daylight ~L=0.76)
  g.fillStyle = t.groundBase;
  g.fillRect(0, 0, mapW, mapH);

  // Seamless procedural 3-octave fBm surface grit tile (Uint32Array buffer cached per theme)
  const noiseTile = getCachedGroundTile(t.groundBase, t.groundAlt, seed);
  if (noiseTile && typeof g.createPattern === 'function') {
    const pattern = g.createPattern(noiseTile as CanvasImageSource, 'repeat');
    if (pattern) {
      g.fillStyle = pattern;
      g.fillRect(0, 0, mapW, mapH);
    }
  }

  // Subtle 2×2 (100u) and 4×4 (200u) concrete slab expansion joints (never noisy 50u grid)
  g.lineWidth = 1;
  g.strokeStyle = isLight ? 'rgba(34, 46, 62, 0.10)' : 'rgba(6, 10, 16, 0.24)';
  g.beginPath();
  for (let gx = 100; gx < mapW; gx += 100) {
    g.moveTo(gx + 0.5, 0);
    g.lineTo(gx + 0.5, mapH);
  }
  for (let gy = 100; gy < mapH; gy += 100) {
    g.moveTo(0, gy + 0.5);
    g.lineTo(mapW, gy + 0.5);
  }
  g.stroke();

  // Slightly bolder 4×4 (200u) expansion seam + subtle NW bevel highlight
  g.strokeStyle = isLight ? 'rgba(30, 42, 56, 0.14)' : 'rgba(4, 8, 14, 0.34)';
  g.beginPath();
  for (let gx = 200; gx < mapW; gx += 200) {
    g.moveTo(gx + 0.5, 0);
    g.lineTo(gx + 0.5, mapH);
  }
  for (let gy = 200; gy < mapH; gy += 200) {
    g.moveTo(0, gy + 0.5);
    g.lineTo(mapW, gy + 0.5);
  }
  g.stroke();

  g.strokeStyle = isLight ? 'rgba(248, 252, 255, 0.16)' : 'rgba(216, 228, 244, 0.055)';
  g.beginPath();
  for (let gx = 200; gx < mapW; gx += 200) {
    g.moveTo(gx + 1.5, 0);
    g.lineTo(gx + 1.5, mapH);
  }
  for (let gy = 200; gy < mapH; gy += 200) {
    g.moveTo(0, gy + 1.5);
    g.lineTo(mapW, gy + 1.5);
  }
  g.stroke();

  // Deterministic Bridson Poisson-disc debris clustered near walls & outer margins
  const { cols, rows, grid } = buildLevelTileGridForDebris(level, graph, mapW, mapH, ROAD_TILE_SIZE);
  const debrisSamples = generateBridsonDebrisSamples({
    cols,
    rows,
    cellSize: ROAD_TILE_SIZE,
    grid,
    seed: hashMapSeed(level.id, 313),
    roadExclusionRatio: 0.65,
    waterExclusionRatio: 0.50,
    buildCenterExclusionRatio: 0.45,
    maxSamples: 120,
  });
  renderBridsonDebris(g, debrisSamples, t, isLight);

  // Faint 3 px L-shaped corner survey ticks at 50u buildable grid intersections (quiet build slots)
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
  const vig = 44;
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

  // Outer perimeter concrete retaining curb & hairline
  g.strokeStyle = t.obsSide;
  g.lineWidth = 6;
  g.strokeRect(3, 3, mapW - 6, mapH - 6);
  g.strokeStyle = pal.perimeterStroke;
  g.lineWidth = 1.4;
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
export interface RoadWaterBridgeSpan {
  edgeIdx: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  ux: number;
  uy: number;
  nx: number;
  ny: number;
  length: number;
}

/**
 * Finds road segment spans crossing any water zone so C&C-style shadowed guardrail
 * bridges with concrete abutments are rendered strictly where lanes span water.
 */
export function findRoadWaterBridgeSpans(
  graph: CompiledGraph,
  waterZones: readonly WaterZoneDef[]
): RoadWaterBridgeSpan[] {
  if (waterZones.length === 0 || graph.edges.length === 0) return [];
  const spans: RoadWaterBridgeSpan[] = [];

  for (let ei = 0; ei < graph.edges.length; ei++) {
    const e = graph.edges[ei];
    if (e.length < 18) continue;
    const step = 10;
    const samples = Math.max(4, Math.ceil(e.length / step));
    let inWater = false;
    let startD = 0;

    for (let s = 0; s <= samples; s++) {
      const d = Math.min(e.length, s * (e.length / samples));
      const px = e.ax + e.ux * d;
      const py = e.ay + e.uy * d;
      let hit = false;
      for (let wi = 0; wi < waterZones.length; wi++) {
        if (circleIntersectsShape(px, py, 6, waterZones[wi].shape)) {
          hit = true;
          break;
        }
      }
      if (hit && !inWater) {
        inWater = true;
        startD = d;
      } else if ((!hit || s === samples) && inWater) {
        const endD = hit ? d : Math.max(startD, d - e.length / samples);
        const spanLen = endD - startD;
        if (spanLen >= 18) {
          const padStart = Math.max(0, startD - 6);
          const padEnd = Math.min(e.length, endD + 6);
          spans.push({
            edgeIdx: ei,
            ax: e.ax + e.ux * padStart,
            ay: e.ay + e.uy * padStart,
            bx: e.ax + e.ux * padEnd,
            by: e.ay + e.uy * padEnd,
            ux: e.ux,
            uy: e.uy,
            nx: e.nx,
            ny: e.ny,
            length: padEnd - padStart,
          });
        }
        inWater = false;
      }
    }
  }
  return spans;
}

/**
 * Renders C&C-style shadowed guardrail bridges with reinforced concrete abutments
 * over road-over-water crossings. Purely visual (zero hitbox/BFS changes).
 */
export function renderWaterBridges(
  g: CanvasRenderingContext2D,
  spans: readonly RoadWaterBridgeSpan[],
  pal: CanvasThemePalette
): void {
  if (spans.length === 0) return;
  const t = resolveTerrainTokens(pal);
  const isLight = isLightTerrainColor(t.groundBase);

  g.save();
  for (let i = 0; i < spans.length; i++) {
    const s = spans[i];
    const angle = Math.atan2(s.uy, s.ux);
    const halfW = 21.5;

    g.save();
    g.translate(s.ax, s.ay);
    g.rotate(angle);

    // 1. Cast bridge shadow onto recessed water surface (SE offset)
    g.fillStyle = t.obsShadow;
    g.fillRect(0, -halfW + 6, s.length, halfW * 2 + 2);

    // 2. Concrete wing abutments on both banks
    g.fillStyle = t.waterQuay;
    g.strokeStyle = t.obsAo;
    g.lineWidth = 1.4;
    for (const ax of [-4, s.length - 6]) {
      g.fillRect(ax, -halfW - 4, 10, halfW * 2 + 8);
      g.strokeRect(ax, -halfW - 4, 10, halfW * 2 + 8);
    }

    // 3. Armored steel deck edge & concrete curb parapets
    g.fillStyle = t.roadCurb;
    g.fillRect(0, -halfW, s.length, halfW * 2);
    g.fillStyle = t.roadAsphalt;
    g.fillRect(0, -halfW + 4.5, s.length, halfW * 2 - 9);

    // Expansion joints across bridge deck
    g.strokeStyle = isLight ? 'rgba(30, 42, 56, 0.25)' : 'rgba(6, 10, 14, 0.42)';
    g.lineWidth = 1.1;
    g.beginPath();
    for (let dx = 18; dx < s.length - 10; dx += 22) {
      g.moveTo(dx, -halfW + 4.5);
      g.lineTo(dx, halfW - 4.5);
    }
    g.stroke();

    // Dashed centerline across bridge
    g.save();
    g.setLineDash([7, 9]);
    g.strokeStyle = t.roadMarking;
    g.lineWidth = 1.7;
    g.beginPath();
    g.moveTo(8, 0);
    g.lineTo(s.length - 8, 0);
    g.stroke();
    g.restore();

    // 4. Twin raised guardrail trusses + posts (NW specular rim highlight)
    for (const side of [-1, 1] as const) {
      const ry = side * (halfW - 2.2);
      g.strokeStyle = t.obsAo;
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(0, ry);
      g.lineTo(s.length, ry);
      g.stroke();

      g.strokeStyle = side === -1 ? t.obsRim : t.roadCurb;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(0, ry);
      g.lineTo(s.length, ry);
      g.stroke();

      // Guardrail vertical stanchions
      g.fillStyle = t.obsSide;
      for (let px = 6; px < s.length - 4; px += 14) {
        g.fillRect(px - 1.5, ry - 2.2, 3, 4.4);
      }
    }

    g.restore();
  }
  g.restore();
}

/**
 * Renders recessed industrial concrete quay Water Zones with:
 * - Damp landward fringe
 * - Exposed N/W vertical concrete quay walls (tidal stain line + expansion joints)
 * - Submerged concrete caisson footings marking buildable shallow shelf vs deeper core
 * - Broken 1.5–2.5 px shoreline foam meniscus & subtle ripples
 */
function renderWaterZones(
  g: CanvasRenderingContext2D,
  waterZones: readonly WaterZoneDef[],
  pal: CanvasThemePalette,
  mapW: number,
  mapH: number
): void {
  const t = resolveTerrainTokens(pal);
  const isLight = isLightTerrainColor(t.groundBase);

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
    const quayWallH = Math.min(11, Math.max(6, Math.min(w, h) * 0.08));

    g.save();
    g.lineJoin = 'round';
    g.lineCap = 'round';

    // 1. Damp landward fringe darkening surrounding earth near shoreline
    traceClosedPolyline(g, pts);
    g.strokeStyle = isLight ? 'rgba(54, 68, 82, 0.24)' : 'rgba(4, 10, 16, 0.42)';
    g.lineWidth = 16;
    g.stroke();

    // 2. Concrete quay coping rim
    g.strokeStyle = t.waterQuay;
    g.lineWidth = 7.5;
    g.stroke();
    g.strokeStyle = t.obsAo;
    g.lineWidth = 2.0;
    g.stroke();

    // 3. Base shallow buildable water fill (low-chroma OKLCH waterShallow)
    g.fillStyle = t.waterShallow;
    g.fill();

    // 4. Clipped interior: subtle underwater footings, deep channel shelf, vertical quay walls, broken foam
    g.save();
    traceClosedPolyline(g, pts);
    g.clip();

    // Subtle dark submerged concrete footings along the buildable shallow zone
    // Drawn BEFORE the deep-water veil & shelves so they sit realistically underwater (~10–18% delta)
    g.save();
    g.fillStyle = isLight ? 'rgba(18, 44, 66, 0.12)' : 'rgba(3, 12, 22, 0.18)';
    g.strokeStyle = isLight ? 'rgba(12, 34, 54, 0.15)' : 'rgba(2, 8, 16, 0.22)';
    g.lineWidth = 1;
    const caissonStep = 50;
    const startCx = Math.floor(bounds.minX / caissonStep) * caissonStep;
    const startCy = Math.floor(bounds.minY / caissonStep) * caissonStep;
    for (let gy = startCy; gy <= bounds.maxY; gy += caissonStep) {
      for (let gx = startCx; gx <= bounds.maxX; gx += caissonStep) {
        const px = gx + 25;
        const py = gy + 25;
        if (!circleInsidePolygon(px, py, 16, pts)) continue;
        const rFoot = 9.5;
        const chFoot = 3.2;
        g.beginPath();
        g.moveTo(px - rFoot + chFoot, py - rFoot);
        g.lineTo(px + rFoot - chFoot, py - rFoot);
        g.lineTo(px + rFoot, py - rFoot + chFoot);
        g.lineTo(px + rFoot, py + rFoot - chFoot);
        g.lineTo(px + rFoot - chFoot, py + rFoot);
        g.lineTo(px - rFoot + chFoot, py + rFoot);
        g.lineTo(px - rFoot, py + rFoot - chFoot);
        g.lineTo(px - rFoot, py - rFoot + chFoot);
        g.closePath();
        g.fill();
        g.stroke();
      }
    }
    g.restore();

    // Deep water radial darkening + stepped deep channel shelf (over submerged footings)
    if (typeof g.createRadialGradient === 'function') {
      const gradR = Math.max(24, Math.min(w, h) * 0.72);
      const grad = g.createRadialGradient(cx, cy, gradR * 0.10, cx, cy, gradR);
      grad.addColorStop(0, t.waterDeep);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.save();
      g.globalAlpha = 0.62;
      g.fillStyle = grad;
      g.fillRect(bounds.minX - 12, bounds.minY - 12, w + 24, h + 24);
      g.restore();
    }

    const maxInset = Math.min(w, h) * 0.30;
    for (const [insetFrac, alpha] of [
      [0.44, 0.34],
      [0.78, 0.48],
    ] as const) {
      const inset = maxInset * insetFrac;
      if (inset < 8) continue;
      const inner = getWaterZoneShorelinePolygon(wz, mapW, mapH, inset);
      g.save();
      g.globalAlpha = alpha;
      traceClosedPolyline(g, inner.pts);
      g.fillStyle = t.waterDeep;
      g.fill();
      g.restore();
    }

    // Exposed vertical concrete quay walls along North & West faces (exact evenodd SE cutout)
    if (pts.length >= 3) {
      const qdx = quayWallH * 0.58;
      const qdy = quayWallH;
      const traceQuayStrip = () => {
        g.beginPath();
        g.rect(bounds.minX - 40, bounds.minY - 40, w + 80, h + 80);
        g.moveTo(pts[0].x + qdx, pts[0].y + qdy);
        for (let i = 1; i < pts.length; i++) {
          g.lineTo(pts[i].x + qdx, pts[i].y + qdy);
        }
        g.closePath();
      };

      g.save();
      traceQuayStrip();
      g.fillStyle = t.waterQuay;
      g.fill('evenodd');

      // Clip to exact exposed quay wall band for tidal stain & concrete joints
      traceQuayStrip();
      if (typeof g.clip === 'function') {
        g.clip('evenodd');
      }

      // Lower tidal watermark stain hugging waterline edge
      g.beginPath();
      g.moveTo(pts[0].x + qdx, pts[0].y + qdy);
      for (let i = 1; i < pts.length; i++) {
        g.lineTo(pts[i].x + qdx, pts[i].y + qdy);
      }
      g.closePath();
      g.strokeStyle = isLight ? 'rgba(26, 48, 62, 0.38)' : 'rgba(4, 14, 18, 0.58)';
      g.lineWidth = Math.max(3, quayWallH * 0.55);
      g.stroke();

      // Clipped concrete expansion joints across N/W vertical quay walls
      g.strokeStyle = isLight ? 'rgba(24, 34, 46, 0.30)' : 'rgba(4, 10, 14, 0.46)';
      g.lineWidth = 1;
      g.beginPath();
      for (let qx = bounds.minX + 12; qx < bounds.maxX; qx += 24) {
        g.moveTo(qx, bounds.minY - 4);
        g.lineTo(qx, bounds.maxY + 4);
      }
      for (let qy = bounds.minY + 12; qy < bounds.maxY; qy += 24) {
        g.moveTo(bounds.minX - 4, qy);
        g.lineTo(bounds.minX + qdx + 16, qy);
      }
      g.stroke();
      g.restore();
    }

    // Broken 1.5–2.5 px shoreline foam meniscus hugging inner bank contour
    const foamRng = createDeterministicRng(hashMapSeed(wz.id, 211));
    g.save();
    g.strokeStyle = t.waterFoam;
    g.lineCap = 'round';
    const foamBase = pts.length;
    for (let i = 0; i < foamBase; i++) {
      if (foamRng() < 0.26) continue;
      const p0 = pts[i];
      const p1 = pts[(i + 1) % foamBase];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const segLen = Math.hypot(dx, dy);
      if (segLen < 6) continue;
      // Offset foam slightly inward toward basin center
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      const ix = cx - mx;
      const iy = cy - my;
      const il = Math.max(1, Math.hypot(ix, iy));
      const off = 3.5 + foamRng() * 2.2;
      const ox = (ix / il) * off;
      const oy = (iy / il) * off;
      const t0 = foamRng() * 0.2;
      const t1 = 0.65 + foamRng() * 0.3;
      g.lineWidth = 1.5 + foamRng() * 1.0;
      g.beginPath();
      g.moveTo(p0.x + dx * t0 + ox, p0.y + dy * t0 + oy);
      g.lineTo(p0.x + dx * t1 + ox, p0.y + dy * t1 + oy);
      g.stroke();
    }
    g.restore();

    // Subtle organic wave ripple ticks inside basin
    const rippleRng = createDeterministicRng(hashMapSeed(wz.id, 97));
    g.strokeStyle = t.waterFoam;
    g.globalAlpha = 0.34;
    g.lineWidth = 1.25;
    g.beginPath();
    const rowStep = kind === 'river' ? 22 : 18;
    const colStep = kind === 'river' ? 42 : 34;
    for (let ry = bounds.minY + 16; ry < bounds.maxY - 10; ry += rowStep) {
      const stagger = rippleRng() * 16;
      for (let rx = bounds.minX + 14 + stagger; rx < bounds.maxX - 16; rx += colStep) {
        if (rippleRng() < 0.24) continue;
        const rLen = 11 + rippleRng() * 9;
        g.moveTo(rx, ry);
        g.quadraticCurveTo(rx + rLen * 0.5, ry - 2.4, rx + rLen, ry);
      }
    }
    g.stroke();
    g.globalAlpha = 1;

    g.restore();

    // Crisp outer NW coping specular rim highlight
    g.save();
    g.strokeStyle = t.obsRim;
    g.globalAlpha = isLight ? 0.55 : 0.28;
    g.lineWidth = 1.2;
    traceClosedPolyline(g, pts);
    g.stroke();
    g.restore();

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
 * Traces smooth visual-only `arcTo` corner fillets between adjacent incident edges
 * at `deg >= 3` junction nodes (e.g., smoothing left spawn-link Y/T corners like W1/W2)
 * without altering BFS paths, edge lengths, or collision hitboxes.
 */
function traceJunctionCornerFillets(
  g: CanvasRenderingContext2D,
  graph: CompiledGraph,
  blockedMask: Uint8Array,
  blockedFilter: boolean | 'any',
  tileSize = ROAD_TILE_SIZE
): boolean {
  let any = false;
  const edges = graph.edges;
  const nodes = graph.nodes;
  for (let nIdx = 0; nIdx < nodes.length; nIdx++) {
    const node = nodes[nIdx];
    if (node.kind !== 'junction' || node.incidentEdges.length < 3) continue;
    const arms: { ux: number; uy: number; len: number; angle: number; blocked: boolean }[] = [];
    for (let k = 0; k < node.incidentEdges.length; k++) {
      const eIdx = node.incidentEdges[k];
      const e = edges[eIdx];
      const forward = e.fromIdx === nIdx;
      const ux = forward ? e.ux : -e.ux;
      const uy = forward ? e.uy : -e.uy;
      arms.push({
        ux,
        uy,
        len: e.length,
        angle: Math.atan2(uy, ux),
        blocked: blockedMask[eIdx] === 1,
      });
    }
    arms.sort((a, b) => a.angle - b.angle);
    for (let k = 0; k < arms.length; k++) {
      const a = arms[k];
      const b = arms[(k + 1) % arms.length];
      let interior = b.angle - a.angle;
      if (interior < 0) interior += Math.PI * 2;
      if (interior < 0.35 || interior > Math.PI - 0.14) continue;
      if (blockedFilter !== 'any') {
        const pairBlocked = a.blocked && b.blocked;
        if (pairBlocked !== blockedFilter) continue;
      }
      const deflection = Math.PI - interior;
      const { tangentDist } = computeRoadFilletRadius(deflection, a.len, b.len, tileSize);
      const d = Math.min(tangentDist, Math.min(a.len, b.len) * 0.34, 24);
      if (d < 4) continue;
      const tanHalf = Math.tan(deflection * 0.5);
      const r = tanHalf > 1e-4 ? d / tanHalf : 0;
      if (r < 2 || typeof g.arcTo !== 'function') continue;
      any = true;
      g.moveTo(node.x + a.ux * d, node.y + a.uy * d);
      g.arcTo(node.x, node.y, node.x + b.ux * d, node.y + b.uy * d, r);
      g.lineTo(node.x + b.ux * d, node.y + b.uy * d);
    }
  }
  return any;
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
  const isLightRoad = isLightTerrainColor(t.groundBase);

  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // Pass 1: Global road shoulder base + smooth junction fillets
  g.strokeStyle = t.roadShoulder;
  g.lineWidth = 45;
  g.beginPath();
  for (let i = 0; i < chains.length; i++) {
    traceFilletedChain(g, chains[i]);
  }
  traceJunctionCornerFillets(g, graph, blockedMask, 'any', ROAD_TILE_SIZE);
  g.stroke();

  // Subtle deterministic curb-edge gravel & scuff specks hugging outer road shoulders
  g.save();
  g.fillStyle = isLightRoad ? '#34414f' : '#090e15';
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    if (e.length < 48) continue;
    const rng = createDeterministicRng(hashMapSeed(level.id, i * 193 + 41));
    const count = Math.min(12, Math.floor(e.length / 26));
    for (let k = 0; k < count; k++) {
      const dist = 16 + rng() * Math.max(4, e.length - 32);
      const side = rng() < 0.5 ? -1 : 1;
      const lateral = side * (20.5 + rng() * 3.8);
      const sx = e.ax + e.ux * dist + e.nx * lateral;
      const sy = e.ay + e.uy * dist + e.ny * lateral;
      const sr = 1.0 + rng() * 1.4;
      g.globalAlpha = isLightRoad ? 0.16 + rng() * 0.14 : 0.24 + rng() * 0.18;
      g.beginPath();
      g.arc(sx, sy, sr, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();

  // Pass 2: Recessed ambient occlusion lip + outer curb + bevel trim
  g.strokeStyle = t.roadAo;
  g.lineWidth = 42.5;
  g.beginPath();
  for (let i = 0; i < chains.length; i++) {
    traceFilletedChain(g, chains[i]);
  }
  traceJunctionCornerFillets(g, graph, blockedMask, 'any', ROAD_TILE_SIZE);
  g.stroke();

  for (const blockedState of [false, true]) {
    let any = false;
    g.beginPath();
    for (let i = 0; i < chains.length; i++) {
      if (chains[i].blocked !== blockedState) continue;
      any = true;
      traceFilletedChain(g, chains[i]);
    }
    if (traceJunctionCornerFillets(g, graph, blockedMask, blockedState, ROAD_TILE_SIZE)) {
      any = true;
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
  traceJunctionCornerFillets(g, graph, blockedMask, 'any', ROAD_TILE_SIZE);
  g.stroke();

  // Pass 3: Continuous solid tarmac asphalt core (procedural aggregate pattern) + trimmed concrete seams
  const asphaltTile = getCachedAsphaltTile(t.roadAsphalt, hashMapSeed(level.id, 71), isLightRoad);
  const asphaltPattern =
    asphaltTile && typeof g.createPattern === 'function'
      ? g.createPattern(asphaltTile as CanvasImageSource, 'repeat')
      : null;

  for (const blockedState of [false, true]) {
    let any = false;
    g.beginPath();
    for (let i = 0; i < chains.length; i++) {
      if (chains[i].blocked !== blockedState) continue;
      any = true;
      traceFilletedChain(g, chains[i]);
    }
    if (traceJunctionCornerFillets(g, graph, blockedMask, blockedState, ROAD_TILE_SIZE)) {
      any = true;
    }
    if (any) {
      g.strokeStyle = blockedState ? t.roadBlocked : (asphaltPattern ?? t.roadAsphalt);
      g.lineWidth = 35.5;
      g.stroke();
    }
  }

  // Subtle transverse expansion seams trimmed away from junctions & curves
  g.lineCap = 'butt';
  g.strokeStyle = pal.roadSeam;
  g.lineWidth = 1.1;
  g.beginPath();
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    if (e.length < 64) continue;
    const rng = createDeterministicRng(hashMapSeed(level.id, i * 131 + 17));
    const seamSpacing = 48 + Math.round(rng() * 10);
    for (let d = 28; d < e.length - 28; d += seamSpacing) {
      const px = e.ax + e.ux * d;
      const py = e.ay + e.uy * d;
      g.moveTo(px - e.nx * 16.5, py - e.ny * 16.5);
      g.lineTo(px + e.nx * 16.5, py + e.ny * 16.5);
    }
  }
  g.stroke();

  // Pass 4: Twin convoy wheel/tire ruts along straight open lane segments
  g.lineCap = 'round';
  g.strokeStyle = t.roadRut;
  g.lineWidth = 4.2;
  g.beginPath();
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    const startTrim = nodes[e.fromIdx].incidentEdges.length >= 2 ? 22 : 12;
    const endTrim = nodes[e.toIdx].incidentEdges.length >= 2 ? 22 : 12;
    if (e.length <= startTrim + endTrim + 10) continue;
    const t0 = startTrim;
    const t1 = e.length - endTrim;
    for (const side of [-8.0, 8.0]) {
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
  const dx = isTall ? 7.5 : 4.0;
  const dy = isTall ? 14.5 : 7.0;

  // 1. Unified SE cast shadow clearing the extruded south wall
  g.save();
  g.translate(dx, dy);
  traceShape();
  g.fillStyle = t.obsShadow;
  g.fill();
  g.restore();

  // 2. 3-step contact ambient occlusion rings hugging the grounded base
  g.save();
  g.translate(0, isTall ? 5 : 2);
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

    // 2.5D south vertical face extrusion (5px skirt)
    g.fillStyle = t.obsSide;
    g.strokeStyle = t.obsAo;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x, y + height - ch);
    g.lineTo(x + ch, y + height);
    g.lineTo(x + width - ch, y + height);
    g.lineTo(x + width, y + height - ch);
    g.lineTo(x + width, y + height - ch + OBSTACLE_SOUTH_EXTRUDE_LOW);
    g.lineTo(x + width - ch, y + height + OBSTACLE_SOUTH_EXTRUDE_LOW);
    g.lineTo(x + ch, y + height + OBSTACLE_SOUTH_EXTRUDE_LOW);
    g.lineTo(x, y + height - ch + OBSTACLE_SOUTH_EXTRUDE_LOW);
    g.closePath();
    g.fill();
    g.stroke();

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

    // Subtle south skirt extrusion
    g.fillStyle = t.obsSide;
    g.beginPath();
    g.arc(x, y + OBSTACLE_SOUTH_EXTRUDE_LOW * 0.75, radius * 0.92, 0, Math.PI);
    g.fill();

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

  // 2.5D south vertical rock cliff face extrusion (0.24C = 12px)
  const ext = OBSTACLE_SOUTH_EXTRUDE_TALL;
  g.save();
  g.fillStyle = t.obsSide;
  g.strokeStyle = t.obsAo;
  g.lineWidth = 1.6;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(outerPts[0].x, outerPts[0].y + ext);
  for (let i = 1; i < outerPts.length; i++) g.lineTo(outerPts[i].x, outerPts[i].y + ext);
  g.closePath();
  g.fill();
  g.stroke();
  // Vertical cliff strata cracks along extruded south skirt
  g.strokeStyle = t.obsAo;
  g.globalAlpha = 0.45;
  g.lineWidth = 1.0;
  g.beginPath();
  for (let i = 0; i < outerPts.length; i++) {
    if (outerPts[i].y < c.y) continue;
    g.moveTo(outerPts[i].x, outerPts[i].y);
    g.lineTo(outerPts[i].x, outerPts[i].y + ext);
  }
  g.stroke();
  g.restore();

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

    // 2.5D south vertical concrete wall extrusion (0.24C = 12px) with recessed firing slits
    const ext = OBSTACLE_SOUTH_EXTRUDE_TALL;
    g.save();
    g.fillStyle = t.obsSide;
    g.strokeStyle = t.obsAo;
    g.lineWidth = 1.6;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(x, y + height - ch);
    g.lineTo(x + ch, y + height);
    g.lineTo(x + width - ch, y + height);
    g.lineTo(x + width, y + height - ch);
    g.lineTo(x + width, y + height - ch + ext);
    g.lineTo(x + width - ch, y + height + ext);
    g.lineTo(x + ch, y + height + ext);
    g.lineTo(x, y + height - ch + ext);
    g.closePath();
    g.fill();
    g.stroke();

    // Recessed firing slits on bunker south face
    const innerW = width - ch * 2;
    if (innerW >= 18) {
      const slitCount = innerW >= 54 ? 2 : 1;
      const slitW = slitCount === 2 ? Math.min(20, innerW * 0.28) : Math.min(24, innerW * 0.56);
      const slitY = y + height + ext * 0.34;
      for (let s = 0; s < slitCount; s++) {
        const cxSlit =
          slitCount === 2
            ? x + ch + innerW * (s === 0 ? 0.28 : 0.72)
            : x + width * 0.5;
        g.fillStyle = t.obsAo;
        g.fillRect(cxSlit - slitW * 0.5, slitY, slitW, 2.8);
        g.fillStyle = t.obsRim;
        g.globalAlpha = 0.28;
        g.fillRect(cxSlit - slitW * 0.5, slitY + 2.8, slitW, 0.9);
        g.globalAlpha = 1;
      }
    }
    g.restore();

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

    // 2.5D south cylinder wall extrusion (0.24C = 12px) with embrasure slit
    const ext = OBSTACLE_SOUTH_EXTRUDE_TALL;
    g.save();
    g.fillStyle = t.obsSide;
    g.strokeStyle = t.obsAo;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x - radius, y);
    g.lineTo(x - radius, y + ext);
    g.arc(x, y + ext, radius, Math.PI, 0, true);
    g.lineTo(x + radius, y);
    g.closePath();
    g.fill();
    g.stroke();
    if (radius >= 12) {
      const slitW = Math.min(18, radius * 0.85);
      g.fillStyle = t.obsAo;
      g.fillRect(x - slitW * 0.5, y + radius + ext * 0.34, slitW, 2.5);
      g.fillStyle = t.obsRim;
      g.globalAlpha = 0.28;
      g.fillRect(x - slitW * 0.5, y + radius + ext * 0.34 + 2.5, slitW, 0.8);
      g.globalAlpha = 1;
    }
    g.restore();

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
  const cSize = Math.min(4.5, Math.min(width, height) * 0.22);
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

  // 2.5D south vertical shipping container face (0.24C = 12px) with corrugation ribs & corner castings
  const ext = OBSTACLE_SOUTH_EXTRUDE_TALL;
  g.save();
  g.fillStyle = t.obsSide;
  g.strokeStyle = t.obsAo;
  g.lineWidth = 1.6;
  g.beginPath();
  g.rect(x, y + height - 1, width, ext + 1);
  g.fill();
  g.stroke();

  // Vertical corrugation ribs down the south steel wall
  g.strokeStyle = t.obsAo;
  g.globalAlpha = 0.52;
  g.lineWidth = 1.3;
  g.beginPath();
  for (let rx = x + 6; rx < x + width - 5; rx += 6) {
    g.moveTo(rx, y + height);
    g.lineTo(rx, y + height + ext - 1);
  }
  g.stroke();
  g.globalAlpha = 1;

  // Lower steel corner castings on vertical face
  g.fillStyle = pal.coverRivet;
  g.fillRect(x + 1, y + height + ext - cSize - 0.5, cSize, cSize);
  g.fillRect(x + width - cSize - 1, y + height + ext - cSize - 0.5, cSize, cSize);
  g.restore();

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

  // Reinforced steel corner castings on roof
  g.fillStyle = pal.coverRivet;
  g.fillRect(x + 1, y + 1, cSize, cSize);
  g.fillRect(x + width - cSize - 1, y + 1, cSize, cSize);
  g.fillRect(x + 1, y + height - cSize - 1, cSize, cSize);
  g.fillRect(x + width - cSize - 1, y + height - cSize - 1, cSize, cSize);
}

export type TallObstacleArchetype = 'rock' | 'bunker' | 'container';

/**
 * Deterministic shared archetype classifier so tall cover rendering and `L4`
 * roof overhangs always agree (e.g., boulders never receive rectangular eaves).
 */
export function classifyTallObstacleArchetype(obs: MapObstacleDef): TallObstacleArchetype {
  const seed = hashMapSeed(obs.id + ':' + (obs.label ?? ''), 73);
  if (obs.shape.kind === 'circle') {
    return seed % 2 === 0 ? 'rock' : 'bunker';
  }
  const pick = seed % 3;
  if (pick === 0) return 'rock';
  if (pick === 1) return 'bunker';
  return 'container';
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
  const archetype = classifyTallObstacleArchetype(obs);
  g.save();

  if (archetype === 'rock') {
    renderRockFormation(g, obs, pal, rng);
  } else if (archetype === 'bunker') {
    renderConcreteBunker(g, obs, pal, rng);
  } else {
    renderShippingContainer(g, obs, pal);
  }

  g.restore();
}

/**
 * Pre-bakes a sparse `L4` north roof-overhang wing for rectangular bunkers &
 * shipping containers onto a transparent overlay canvas so ground decals and
 * combat craters tuck naturally beneath flat industrial roofs. Rocks and
 * circular pillboxes are intentionally excluded so silhouettes stay clean.
 */
export function renderTallObstacleRoofOverhangs(
  g: CanvasRenderingContext2D,
  obstacles: readonly MapObstacleDef[],
  pal: CanvasThemePalette
): void {
  const t = resolveTerrainTokens(pal);
  const flushWing = Math.min(2, ROOF_OVERHANG_NORTH_WING);
  g.save();
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.kind !== 'tall') continue;
    if (obs.shape.kind !== 'rect') continue;
    const archetype = classifyTallObstacleArchetype(obs);
    if (archetype === 'rock') continue;

    const { x, y, width, height } = obs.shape;
    const eaveH = Math.min(flushWing + 2.5, height * 0.25);
    // Flush overhang eave sitting directly on the northern roof edge
    g.fillStyle = pal.tallObsFill;
    g.fillRect(x + 1, y - flushWing, width - 2, eaveH);
    g.strokeStyle = pal.tallObsStroke;
    g.lineWidth = 1.3;
    g.strokeRect(x + 1, y - flushWing, width - 2, eaveH);
    g.strokeStyle = t.obsRim;
    g.lineWidth = 1.05;
    g.beginPath();
    g.moveTo(x + 2, y - flushWing + 1);
    g.lineTo(x + width - 2, y - flushWing + 1);
    g.stroke();
  }
  g.restore();
}

/**
 * Renders visual-only `3×2` (~150×100u) Breached Quarantine Blast Gates straddling
 * each spawn seam: radial carbon scorch fan, flanking concrete piers with caution
 * chevrons, blown-inward steel blast doors, breach rubble, and red portal core.
 * Strictly visual — never alters logical spawn coordinates or BFS paths.
 */
function renderSpawnGates(
  g: CanvasRenderingContext2D,
  graph: CompiledGraph,
  pal: CanvasThemePalette
): void {
  const t = resolveTerrainTokens(pal);

  for (const spawnIdx of graph.spawnNodeIndices) {
    const n = graph.nodes[spawnIdx];
    const rng = createDeterministicRng(hashMapSeed(`spawn:${spawnIdx}`, 619));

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
    g.rotate(angle);

    // 1. Radial carbon scorch blast fan extending into the tarmac lane
    if (typeof g.createRadialGradient === 'function') {
      const scorch = g.createRadialGradient(8, 0, 4, 24, 0, 72);
      scorch.addColorStop(0, 'rgba(8, 6, 5, 0.56)');
      scorch.addColorStop(0.55, 'rgba(18, 12, 10, 0.28)');
      scorch.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = scorch;
      g.beginPath();
      g.moveTo(-10, -28);
      g.lineTo(76, -42);
      g.lineTo(84, 0);
      g.lineTo(76, 42);
      g.lineTo(-10, 28);
      g.closePath();
      g.fill();
    }

    // 2. Flanking concrete quarantine blast-wall piers (y = ±24..±48, straddling 3x2 apron)
    for (const side of [-1, 1] as const) {
      const py = side === -1 ? -46 : 24;
      // SE cast shadow
      g.fillStyle = t.obsShadow;
      g.fillRect(-34 + 4, py + 5, 58, 22);
      // Extruded wall base
      g.fillStyle = t.obsSide;
      g.fillRect(-34, py + 5, 58, 19);
      // Reinforced pier cap
      g.fillStyle = pal.tallObsFill;
      g.strokeStyle = t.obsAo;
      g.lineWidth = 1.6;
      g.fillRect(-34, py, 58, 20);
      g.strokeRect(-34, py, 58, 20);
      // NW highlight bevel
      g.strokeStyle = t.obsRim;
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(-33, py + 1.2);
      g.lineTo(23, py + 1.2);
      g.stroke();

      // Caution chevron sill plate flanking lane threshold
      const stripY = side === -1 ? py + 15 : py + 1;
      g.save();
      g.beginPath();
      g.rect(-24, stripY, 44, 4.5);
      g.clip();
      g.fillStyle = pal.spawnHazardDark;
      g.fillRect(-24, stripY, 44, 4.5);
      g.fillStyle = pal.spawnHazardLight;
      for (let sx = -26; sx <= 26; sx += 9) {
        g.beginPath();
        g.moveTo(sx, stripY + 4.5);
        g.lineTo(sx + 4, stripY);
        g.lineTo(sx + 8, stripY);
        g.lineTo(sx + 4, stripY + 4.5);
        g.closePath();
        g.fill();
      }
      g.restore();
    }

    // 3. Blown-inward twisted armored steel blast doors splayed into the lane edges
    for (const side of [-1, 1] as const) {
      g.save();
      g.translate(4, side * 22);
      g.rotate(side * -0.52); // Blown outward into lane framing
      g.fillStyle = t.obsShadow;
      g.fillRect(1, side === -1 ? -4 : 1, 28, 7);
      g.fillStyle = t.obsSide;
      g.strokeStyle = t.obsAo;
      g.lineWidth = 1.4;
      const dy = side === -1 ? -7 : 0;
      g.fillRect(0, dy, 28, 7);
      g.strokeRect(0, dy, 28, 7);
      // Hazard edge & specular crease
      g.strokeStyle = t.obsRim;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(1, dy + 1.5);
      g.lineTo(27, dy + 1.5);
      g.stroke();
      g.fillStyle = pal.spawnHazardLight;
      g.fillRect(21, dy + 1, 5, 5);
      g.restore();
    }

    // 4. Scattered breach rubble chunks around the threshold
    g.fillStyle = t.obsSide;
    g.strokeStyle = t.obsAo;
    g.lineWidth = 0.8;
    for (let r = 0; r < 6; r++) {
      const rx = 24 + rng() * 34;
      const ry = (rng() - 0.5) * 44;
      const rr = 2 + rng() * 2.8;
      g.beginPath();
      g.moveTo(rx - rr, ry - rr * 0.5);
      g.lineTo(rx + rr * 0.6, ry - rr * 0.8);
      g.lineTo(rx + rr, ry + rr * 0.4);
      g.lineTo(rx - rr * 0.3, ry + rr * 0.9);
      g.closePath();
      g.fill();
      g.stroke();
    }

    // 5. Recessed quarantine hazard collar & red breach portal interior
    g.fillStyle = t.obsAo;
    g.beginPath();
    g.arc(0, 0, 26, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = pal.spawnFill;
    g.beginPath();
    g.arc(0, 0, 21.5, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#ef4444';
    g.lineWidth = 2.4;
    g.stroke();

    // Directional spawn chevron oriented strictly along outgoing lane
    g.fillStyle = '#ef4444';
    g.beginPath();
    g.moveTo(10, 0);
    g.lineTo(-5.5, -8.5);
    g.lineTo(-2.5, 0);
    g.lineTo(-5.5, 8.5);
    g.closePath();
    g.fill();

    g.restore();
  }
}

/**
 * Renders the visual-only Armored Command Bunker & Helipad over each exit/base node:
 * reinforced octagonal apron, extruded south parapet wall, marked 'H' helipad ring
 * with perimeter lights, comm mast shadow, and emerald Core reactor emblem.
 * Strictly visual — never alters logical exit coordinates or BFS paths.
 */
function renderCoreBastion(
  g: CanvasRenderingContext2D,
  graph: CompiledGraph,
  pal: CanvasThemePalette
): void {
  const t = resolveTerrainTokens(pal);

  for (const baseIdx of graph.baseNodeIndices) {
    const n = graph.nodes[baseIdx];
    g.save();
    g.translate(n.x, n.y);

    // 1. Unified SE cast shadow beneath armored Command Bunker / Helipad deck
    g.fillStyle = t.obsShadow;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * 52 + 6;
      const py = Math.sin(a) * 48 + 7;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();

    // 2. Extruded south concrete parapet wall (8px skirt)
    g.fillStyle = t.obsSide;
    g.strokeStyle = t.obsAo;
    g.lineWidth = 1.5;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * 51;
      const py = Math.sin(a) * 46 + 8;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    g.stroke();

    // 3. Reinforced octagonal Command Bunker / Helipad concrete deck
    g.fillStyle = pal.corePadOuter;
    g.strokeStyle = t.obsAo;
    g.lineWidth = 1.8;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * 51;
      const py = Math.sin(a) * 46;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    g.stroke();

    // NW bevel catchlight across top parapet edge
    g.strokeStyle = t.obsRim;
    g.lineWidth = 1.4;
    g.beginPath();
    for (let i = 4; i <= 7; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * 49.5;
      const py = Math.sin(a) * 44.5;
      if (i === 4) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke();

    // 4. Helipad landing ring + subtle tactical 'H' stencil framing the Core
    g.save();
    g.setLineDash([7, 5]);
    g.strokeStyle = t.roadMarking;
    g.lineWidth = 1.8;
    g.beginPath();
    g.arc(0, 0, 38.5, 0, Math.PI * 2);
    g.stroke();
    g.restore();

    // Corner perimeter marker lights (emerald/amber beacons)
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const lx = Math.cos(a) * 42;
      const ly = Math.sin(a) * 39;
      g.fillStyle = t.obsAo;
      g.beginPath();
      g.arc(lx, ly, 3.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = i % 2 === 0 ? '#10b981' : '#f59e0b';
      g.beginPath();
      g.arc(lx, ly, 1.8, 0, Math.PI * 2);
      g.fill();
    }

    // 5. Recessed luminous containment groove ring
    g.strokeStyle = pal.corePadRecess;
    g.lineWidth = 3.5;
    g.beginPath();
    g.arc(0, 0, 32, 0, Math.PI * 2);
    g.stroke();

    // 6. Core inner armored cupola plate
    g.fillStyle = pal.baseFill;
    g.beginPath();
    g.arc(0, 0, 28, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#10b981';
    g.lineWidth = 2.6;
    g.stroke();

    // Subtle 'H' helipad stencil under core crest
    g.fillStyle = 'rgba(16, 185, 129, 0.24)';
    g.fillRect(-13, -15, 5, 30);
    g.fillRect(8, -15, 5, 30);
    g.fillRect(-13, -2.5, 26, 5);

    // 7. Central emerald hexagonal core emblem with crisp highlight bevel
    g.fillStyle = '#10b981';
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 13.5;
      const py = Math.sin(a) * 13.5;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();

    g.fillStyle = 'rgba(236, 253, 245, 0.44)';
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 6.8;
      const py = Math.sin(a) * 6.8;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();

    // Comm-mast antenna dot silhouette on east rim
    g.fillStyle = t.obsAo;
    g.beginPath();
    g.arc(41, -18, 4.5, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = t.obsRim;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(41, -18);
    g.lineTo(48, -25);
    g.stroke();

    g.restore();
  }
}

/**
 * Renders the dressed industrial apron backdrop surrounding the playable arena
 * (perimeter fence with inward diagonal shadows, retaining curb, utility pipes,
 * apron expansion grid, and soft radial edge vignette) so portrait top/bottom
 * bands and widescreen flanks feel grounded with clean outer margins.
 */
export function renderIndustrialApronBackdrop(
  ctx: CanvasRenderingContext2D,
  cssWidth: number,
  cssHeight: number,
  camera: { x: number; y: number; zoom: number },
  mapW: number,
  mapH: number,
  pal: CanvasThemePalette,
  _levelId: string
): void {
  const t = resolveTerrainTokens(pal);
  const isLight = isLightTerrainColor(t.groundBase);
  const wInt = Math.round(cssWidth);
  const hInt = Math.round(cssHeight);

  // 1. Base recessed apron fill across full viewport
  ctx.save();
  ctx.fillStyle = t.groundSub;
  ctx.fillRect(0, 0, wInt, hInt);

  // Enter world coordinates matching the camera transform
  ctx.translate(cssWidth * 0.5, cssHeight * 0.5);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  const padX = Math.max(420, mapW * 0.65);
  const padY = Math.max(520, mapH * 0.85);
  const minX = -padX;
  const minY = -padY;
  const totalW = mapW + padX * 2;
  const totalH = mapH + padY * 2;

  // 2. Large recessed concrete apron expansion seams (120u grid)
  ctx.strokeStyle = isLight ? 'rgba(30, 42, 56, 0.10)' : 'rgba(180, 200, 224, 0.05)';
  ctx.lineWidth = 1.2 / Math.max(0.5, camera.zoom);
  ctx.beginPath();
  for (let gx = Math.floor(minX / 120) * 120; gx <= minX + totalW; gx += 120) {
    ctx.moveTo(gx, minY);
    ctx.lineTo(gx, minY + totalH);
  }
  for (let gy = Math.floor(minY / 120) * 120; gy <= minY + totalH; gy += 120) {
    ctx.moveTo(minX, gy);
    ctx.lineTo(minX + totalW, gy);
  }
  ctx.stroke();

  // 3. Outer concrete retaining apron collar + soft trench shadow hugging the arena
  ctx.fillStyle = isLight ? 'rgba(26, 38, 52, 0.22)' : 'rgba(2, 5, 9, 0.56)';
  ctx.fillRect(-16, -16, mapW + 32, mapH + 32);
  ctx.strokeStyle = t.obsSide;
  ctx.lineWidth = 6;
  ctx.strokeRect(-10, -10, mapW + 20, mapH + 20);

  // 4. Perimeter utility conduit pipes running parallel outside top/bottom margins
  ctx.strokeStyle = t.waterQuay;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-48, -52);
  ctx.lineTo(mapW + 48, -52);
  ctx.moveTo(-48, mapH + 52);
  ctx.lineTo(mapW + 48, mapH + 52);
  ctx.stroke();
  ctx.strokeStyle = t.obsRim;
  ctx.globalAlpha = isLight ? 0.30 : 0.16;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-48, -53.5);
  ctx.lineTo(mapW + 48, -53.5);
  ctx.moveTo(-48, mapH + 50.5);
  ctx.lineTo(mapW + 48, mapH + 50.5);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 5. Perimeter security fence line (+28u outside map) with inward diagonal cast shadows
  const fOff = 28;
  const fx0 = -fOff;
  const fy0 = -fOff;
  const fx1 = mapW + fOff;
  const fy1 = mapH + fOff;
  // Inward diagonal cast shadow
  ctx.strokeStyle = isLight ? 'rgba(20, 30, 42, 0.18)' : 'rgba(2, 4, 8, 0.42)';
  ctx.lineWidth = 4;
  ctx.strokeRect(fx0 + 7, fy0 + 9, fx1 - fx0, fy1 - fy0);
  // Fence rail
  ctx.strokeStyle = isLight ? 'rgba(42, 54, 68, 0.42)' : 'rgba(130, 148, 170, 0.24)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
  // Fenceposts every 40u
  ctx.fillStyle = t.obsAo;
  for (let x = fx0; x <= fx1; x += 40) {
    ctx.fillRect(x - 2, fy0 - 2, 4, 4);
    ctx.fillRect(x - 2, fy1 - 2, 4, 4);
  }
  for (let y = fy0; y <= fy1; y += 40) {
    ctx.fillRect(fx0 - 2, y - 2, 4, 4);
    ctx.fillRect(fx1 - 2, y - 2, 4, 4);
  }

  ctx.restore();

  // 6. Soft screen-space radial edge vignette framing viewport corners
  if (typeof ctx.createRadialGradient === 'function') {
    const rx = cssWidth * 0.5;
    const ry = cssHeight * 0.5;
    const outerR = Math.hypot(rx, ry);
    const vig = ctx.createRadialGradient(rx, ry, outerR * 0.45, rx, ry, outerR);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, isLight ? 'rgba(32, 44, 58, 0.24)' : 'rgba(2, 5, 10, 0.52)');
    ctx.save();
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, wInt, hInt);
    ctx.restore();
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

  // 0. Proving Ground / Test Room floor (3-octave fBm grit, slab joints, Bridson debris, 3px ticks)
  renderProvingGroundFloor(g, level, graph, pal, mapW, mapH);

  // 1. Water Zones (recessed concrete quay basins, caissons, broken foam)
  renderWaterZones(g, level.waterZones, pal, mapW, mapH);

  // 2. Layered procedural track lanes (asphalt pattern, curbs, ruts, markings, junctions)
  renderDetailedTracks(g, level, graph, routeTable, pal);

  // 2b. C&C-style shadowed guardrail bridges spanning road-over-water crossings
  const bridgeSpans = findRoadWaterBridgeSpans(graph, level.waterZones);
  renderWaterBridges(g, bridgeSpans, pal);

  // 3. Map Obstacles (low cover + 2.5D south-extruded tall LOS bunkers/containers/rocks)
  for (const obs of level.mapObstacles) {
    if (obs.kind === 'tall') {
      renderTallCoverObstacle(g, obs, pal);
    } else {
      renderLowObstacle(g, obs, pal);
    }
  }

  // 4. Visual-only 3x2 Breached Quarantine Blast Gates at Spawn Seams
  renderSpawnGates(g, graph, pal);

  // 5. Visual-only Armored Command Bunker / Helipad at Exit Bastions
  renderCoreBastion(g, graph, pal);
}
