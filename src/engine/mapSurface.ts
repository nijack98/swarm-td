export type SurfaceTileKind =
  | 'buildable'
  | 'path'
  | 'spawn'
  | 'base'
  | 'water'
  | 'water_buildable'
  | 'obstacle'
  | 'tall_obstacle';

export const MAX_COMBAT_CRATERS = 64;
export const DEFAULT_GROUND_NOISE_GAMMA = 1.8;

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface GroundNoiseBufferResult {
  width: number;
  height: number;
  pixels: Uint32Array;
  gamma: number;
}

export type DebrisKind = 'stain' | 'oil' | 'rubble' | 'pebble';

export interface BridsonDebrisSample {
  x: number;
  y: number;
  kind: DebrisKind;
  radius: number;
  angle: number;
  alpha: number;
  nearObstacle: boolean;
  nearBorder: boolean;
}

export interface BridsonDebrisConfig {
  cols: number;
  rows: number;
  cellSize: number;
  grid: SurfaceTileKind[][];
  isBlockedCell?: (col: number, row: number) => boolean;
  seed: number;
  minDistRatio?: number;
  maxSamples?: number;
  /** Minimum clearance from road cell bounds as a fraction of cellSize. */
  roadExclusionRatio?: number;
  /** Minimum clearance from water cell bounds as a fraction of cellSize. */
  waterExclusionRatio?: number;
  /** Minimum clearance from empty buildable cell centers as a fraction of cellSize. */
  buildCenterExclusionRatio?: number;
}

export type CombatCraterKind = 'blast' | 'scorch' | 'torpedo' | 'mine';

export interface CombatCraterEntry {
  x: number;
  y: number;
  radius: number;
  kind: CombatCraterKind;
  seed: number;
  angle: number;
}

/** Deterministic fast 32-bit PRNG (split safely per subsystem). */
export function createMulberry32(seed: number): () => number {
  let s = (seed | 0) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampByte(n: number): number {
  if (n <= 0) return 0;
  if (n >= 255) return 255;
  return n | 0;
}

function linearToSrgbChannel(c: number): number {
  const clamped = Math.max(0, Math.min(1, c));
  return clamped <= 0.0031308
    ? clamped * 12.92
    : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
}

function oklchToRgb(l: number, c: number, hDeg: number): RgbColor {
  const hRad = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(hRad);
  const b = c * Math.sin(hRad);
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;
  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;
  const lr = 4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const lg = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const lb = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3;
  return {
    r: clampByte(Math.round(linearToSrgbChannel(lr) * 255)),
    g: clampByte(Math.round(linearToSrgbChannel(lg) * 255)),
    b: clampByte(Math.round(linearToSrgbChannel(lb) * 255)),
  };
}

/** Parses `#rgb`, `#rrggbb`, `rgb(...)`, `rgba(...)`, or `oklch(...)` into sRGB 0..255. */
export function parseColorToRgb(color: string, fallback: RgbColor = { r: 30, g: 38, b: 48 }): RgbColor {
  const s = (color || '').trim();
  if (!s) return fallback;
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3) {
      return {
        r: parseInt(hex[0] + hex[0], 16) || 0,
        g: parseInt(hex[1] + hex[1], 16) || 0,
        b: parseInt(hex[2] + hex[2], 16) || 0,
      };
    }
    if (hex.length >= 6) {
      return {
        r: parseInt(hex.slice(0, 2), 16) || 0,
        g: parseInt(hex.slice(2, 4), 16) || 0,
        b: parseInt(hex.slice(4, 6), 16) || 0,
      };
    }
  }
  const rgbMatch = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgbMatch) {
    return {
      r: clampByte(Math.round(Number(rgbMatch[1]))),
      g: clampByte(Math.round(Number(rgbMatch[2]))),
      b: clampByte(Math.round(Number(rgbMatch[3]))),
    };
  }
  const oklchMatch = s.match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/i);
  if (oklchMatch) {
    const lRaw = Number(oklchMatch[1]);
    const l = oklchMatch[2] === '%' ? lRaw / 100 : lRaw;
    const c = Number(oklchMatch[3]);
    const h = Number(oklchMatch[4]);
    return oklchToRgb(l, c, h);
  }
  return fallback;
}

function hash2dPeriodic(ix: number, iy: number, period: number, seed: number): number {
  const wx = ((ix % period) + period) % period;
  const wy = ((iy % period) + period) % period;
  let h = (Math.imul(wx, 374761393) + Math.imul(wy, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function fadeQuint(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function gradDot2(ix: number, iy: number, dx: number, dy: number, period: number, seed: number): number {
  const angle = hash2dPeriodic(ix, iy, period, seed) * Math.PI * 2;
  return Math.cos(angle) * dx + Math.sin(angle) * dy;
}

function periodicGradientNoise2D(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fadeQuint(fx);
  const sy = fadeQuint(fy);

  const n00 = gradDot2(x0, y0, fx, fy, period, seed);
  const n10 = gradDot2(x0 + 1, y0, fx - 1, fy, period, seed);
  const n01 = gradDot2(x0, y0 + 1, fx, fy - 1, period, seed);
  const n11 = gradDot2(x0 + 1, y0 + 1, fx - 1, fy - 1, period, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  // Normalize gradient noise (~[-0.7, 0.7]) into [0, 1]
  return Math.max(0, Math.min(1, 0.5 + (nx0 + (nx1 - nx0) * sy) * 0.72));
}

function packAbgr(r: number, g: number, b: number, a = 255): number {
  return ((clampByte(a) << 24) | (clampByte(b) << 16) | (clampByte(g) << 8) | clampByte(r)) >>> 0;
}

/**
 * Synthesizes a seamless tileable `Uint32Array` RGBA buffer using 3-octave periodic
 * gradient fBm noise blended between `baseColor` and `altColor`, plus subtle
 * luminance-relief black/white micro-grit so ground planes never look flat.
 */
export function synthesizeGroundNoiseBuffer(
  width: number,
  height: number,
  baseColor: string,
  altColor: string,
  seed: number,
  options?: {
    gamma?: number;
    gritStrength?: number;
    basePeriod?: number;
  }
): GroundNoiseBufferResult {
  const w = Math.max(16, Math.round(width));
  const h = Math.max(16, Math.round(height));
  const gamma = Math.max(1.2, Math.min(2.4, options?.gamma ?? DEFAULT_GROUND_NOISE_GAMMA));
  const gritStrength = Math.max(0, Math.min(10, options?.gritStrength ?? 4.2));
  const p0 = Math.max(2, Math.round(options?.basePeriod ?? 4));

  const c0 = parseColorToRgb(baseColor);
  const c1 = parseColorToRgb(altColor, c0);
  const pixels = new Uint32Array(w * h);
  const invW = 1 / w;
  const invH = 1 / h;

  for (let y = 0; y < h; y++) {
    const v = y * invH;
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const u = x * invW;
      // 3-octave periodic gradient fBm (weights 0.56, 0.29, 0.15)
      const o1 = periodicGradientNoise2D(u, v, p0, seed + 11);
      const o2 = periodicGradientNoise2D(u, v, p0 * 2, seed + 37);
      const o3 = periodicGradientNoise2D(u, v, p0 * 4, seed + 73);
      const raw = o1 * 0.56 + o2 * 0.29 + o3 * 0.15;
      const t = Math.pow(Math.max(0, Math.min(1, raw)), gamma);

      // Subtle black/white luminance-relief micro-grit
      const gHash = hash2dPeriodic(x, y, Math.max(w, h), seed + 131);
      const relief = (gHash - 0.5) * 2 * gritStrength;

      const r = c0.r + (c1.r - c0.r) * t + relief;
      const g = c0.g + (c1.g - c0.g) * t + relief;
      const b = c0.b + (c1.b - c0.b) * t + relief;
      pixels[rowOff + x] = packAbgr(r, g, b, 255);
    }
  }

  return { width: w, height: h, pixels, gamma };
}

/** Synthesizes a tileable asphalt aggregate buffer (`Uint32Array`) for road Pass 3. */
export function synthesizeAsphaltNoiseBuffer(
  size: number,
  asphaltColor: string,
  seed: number,
  isLight: boolean
): GroundNoiseBufferResult {
  const s = Math.max(32, Math.round(size));
  const base = parseColorToRgb(asphaltColor);
  const delta = isLight ? -12 : 12;
  const alt = `rgb(${clampByte(base.r + delta)}, ${clampByte(base.g + delta)}, ${clampByte(base.b + delta)})`;
  const result = synthesizeGroundNoiseBuffer(s, s, asphaltColor, alt, seed + 907, {
    gamma: 1.65,
    gritStrength: isLight ? 7.5 : 6.8,
    basePeriod: 3,
  });
  const rng = createMulberry32(seed + 419);
  const flecks = Math.round(s * s * 0.045);
  for (let i = 0; i < flecks; i++) {
    const px = Math.floor(rng() * s);
    const py = Math.floor(rng() * s);
    const idx = py * s + px;
    const packed = result.pixels[idx];
    const r = packed & 0xff;
    const g = (packed >>> 8) & 0xff;
    const b = (packed >>> 16) & 0xff;
    const bump = rng() < 0.58 ? (isLight ? -11 : -9) : isLight ? 14 : 15;
    result.pixels[idx] = packAbgr(r + bump, g + bump, b + bump, 255);
  }
  return result;
}

function createCanvasElement(width: number, height: number): OffscreenCanvas | HTMLCanvasElement | null {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(width, height);
  }
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    return c;
  }
  return null;
}

function bufferToCanvas(buf: GroundNoiseBufferResult): OffscreenCanvas | HTMLCanvasElement | null {
  const canvas = createCanvasElement(buf.width, buf.height);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
  if (!ctx || typeof ctx.createImageData !== 'function') return null;
  const img = ctx.createImageData(buf.width, buf.height);
  new Uint32Array(img.data.buffer).set(buf.pixels);
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function createGroundNoiseCanvas(
  size: number,
  baseColor: string,
  altColor: string,
  seed: number,
  gamma = DEFAULT_GROUND_NOISE_GAMMA
): OffscreenCanvas | HTMLCanvasElement | null {
  const buf = synthesizeGroundNoiseBuffer(size, size, baseColor, altColor, seed, { gamma });
  return bufferToCanvas(buf);
}

export function createAsphaltPatternCanvas(
  size: number,
  asphaltColor: string,
  seed: number,
  isLight: boolean
): OffscreenCanvas | HTMLCanvasElement | null {
  const buf = synthesizeAsphaltNoiseBuffer(size, asphaltColor, seed, isLight);
  return bufferToCanvas(buf);
}

function distPointToCellRect(px: number, py: number, col: number, row: number, cellSize: number): number {
  const x0 = col * cellSize;
  const y0 = row * cellSize;
  const x1 = x0 + cellSize;
  const y1 = y0 + cellSize;
  const dx = px < x0 ? x0 - px : px > x1 ? px - x1 : 0;
  const dy = py < y0 ? y0 - py : py > y1 ? py - y1 : 0;
  return Math.hypot(dx, dy);
}

function isObstacleTile(t: SurfaceTileKind): boolean {
  return t === 'obstacle' || t === 'tall_obstacle';
}

function isWaterTile(t: SurfaceTileKind): boolean {
  return t === 'water' || t === 'water_buildable';
}

function isRoadOrSpecialTile(t: SurfaceTileKind): boolean {
  return t === 'path' || t === 'spawn' || t === 'base';
}

/**
 * Deterministic Bridson Poisson-disc sampling using a split `mulberry32` PRNG.
 * Enforces strict exclusion bounds so build slots remain quiet "areas of rest"
 * and debris clusters organically near obstacle walls and outer margins.
 */
export function generateBridsonDebrisSamples(config: BridsonDebrisConfig): BridsonDebrisSample[] {
  const {
    cols,
    rows,
    cellSize,
    grid,
    seed,
    minDistRatio = 0.34,
    maxSamples = 140,
    roadExclusionRatio = 0.65,
    waterExclusionRatio = 0.50,
    buildCenterExclusionRatio = 0.45,
  } = config;

  if (cols <= 0 || rows <= 0 || cellSize <= 0) return [];
  const worldW = cols * cellSize;
  const worldH = rows * cellSize;
  const minDist = Math.max(8, cellSize * minDistRatio);
  const roadMinDist = cellSize * roadExclusionRatio;
  const waterMinDist = cellSize * waterExclusionRatio;
  const buildCenterMinDist = cellSize * buildCenterExclusionRatio;

  const isValidPlacement = (px: number, py: number): { ok: boolean; nearObstacle: boolean; nearBorder: boolean } => {
    if (px < 4 || py < 4 || px > worldW - 4 || py > worldH - 4) {
      return { ok: false, nearObstacle: false, nearBorder: false };
    }
    const c = Math.floor(px / cellSize);
    const r = Math.floor(py / cellSize);
    if (r < 0 || r >= rows || c < 0 || c >= cols) {
      return { ok: false, nearObstacle: false, nearBorder: false };
    }
    const selfTile = grid[r]?.[c];
    if (selfTile !== 'buildable') {
      return { ok: false, nearObstacle: false, nearBorder: false };
    }
    if (config.isBlockedCell && config.isBlockedCell(c, r)) {
      return { ok: false, nearObstacle: false, nearBorder: false };
    }

    let nearObstacle = false;
    const nearBorder =
      px < cellSize * 1.15 ||
      py < cellSize * 1.15 ||
      px > worldW - cellSize * 1.15 ||
      py > worldH - cellSize * 1.15;

    // Check 3x3 neighborhood for road/water/obstacle/build-center clearances
    for (let dr = -1; dr <= 1; dr++) {
      const nr = r + dr;
      if (nr < 0 || nr >= rows) continue;
      for (let dc = -1; dc <= 1; dc++) {
        const nc = c + dc;
        if (nc < 0 || nc >= cols) continue;
        const t = grid[nr]?.[nc];
        if (!t) continue;
        if (isRoadOrSpecialTile(t)) {
          if (distPointToCellRect(px, py, nc, nr, cellSize) < roadMinDist) {
            return { ok: false, nearObstacle: false, nearBorder: false };
          }
        } else if (isWaterTile(t)) {
          if (distPointToCellRect(px, py, nc, nr, cellSize) < waterMinDist) {
            return { ok: false, nearObstacle: false, nearBorder: false };
          }
        } else if (isObstacleTile(t)) {
          if (distPointToCellRect(px, py, nc, nr, cellSize) <= cellSize * 0.52) {
            nearObstacle = true;
          }
        }
      }
    }

    // Keep empty buildable slot centers completely clear ("areas of rest")
    const cx = (c + 0.5) * cellSize;
    const cy = (r + 0.5) * cellSize;
    if (Math.hypot(px - cx, py - cy) < buildCenterMinDist) {
      return { ok: false, nearObstacle: false, nearBorder: false };
    }

    // Also bias toward wall edges or outer margins so interior corners stay restrained
    if (!nearObstacle && !nearBorder) {
      return { ok: false, nearObstacle: false, nearBorder: false };
    }
    return { ok: true, nearObstacle, nearBorder };
  };

  // Spatial acceleration grid for Bridson Poisson-disc sampling
  const hashCell = minDist / Math.SQRT2;
  const gw = Math.ceil(worldW / hashCell);
  const gh = Math.ceil(worldH / hashCell);
  const spatial = new Int32Array(gw * gh).fill(-1);
  const pts: Array<{ x: number; y: number; nearObstacle: boolean; nearBorder: boolean }> = [];
  const active: number[] = [];
  const rng = createMulberry32(seed ^ 0x9e3779b9);

  const canInsert = (px: number, py: number): boolean => {
    const gx = Math.floor(px / hashCell);
    const gy = Math.floor(py / hashCell);
    const minDistSq = minDist * minDist;
    for (let dy = -2; dy <= 2; dy++) {
      const ny = gy + dy;
      if (ny < 0 || ny >= gh) continue;
      for (let dx = -2; dx <= 2; dx++) {
        const nx = gx + dx;
        if (nx < 0 || nx >= gw) continue;
        const idx = spatial[ny * gw + nx];
        if (idx >= 0) {
          const ex = pts[idx].x - px;
          const ey = pts[idx].y - py;
          if (ex * ex + ey * ey < minDistSq) return false;
        }
      }
    }
    return true;
  };

  const pushPoint = (px: number, py: number, nearObstacle: boolean, nearBorder: boolean): void => {
    const idx = pts.length;
    pts.push({ x: px, y: py, nearObstacle, nearBorder });
    const gx = Math.max(0, Math.min(gw - 1, Math.floor(px / hashCell)));
    const gy = Math.max(0, Math.min(gh - 1, Math.floor(py / hashCell)));
    spatial[gy * gw + gx] = idx;
    active.push(idx);
  };

  // Seed candidates along outer edges and obstacle-adjacent cells
  const seedTries = Math.min(64, cols * rows);
  for (let i = 0; i < seedTries && pts.length < maxSamples; i++) {
    const sx = 6 + rng() * (worldW - 12);
    const sy = 6 + rng() * (worldH - 12);
    const check = isValidPlacement(sx, sy);
    if (check.ok && canInsert(sx, sy)) {
      pushPoint(sx, sy, check.nearObstacle, check.nearBorder);
      if (pts.length >= 6) break;
    }
  }

  // Deterministic scan fallback for dense maps with small margin corridors
  if (pts.length === 0) {
    for (let r = 0; r < rows && pts.length < 4; r++) {
      for (let c = 0; c < cols && pts.length < 4; c++) {
        if (grid[r]?.[c] !== 'buildable') continue;
        const corners = [
          [c * cellSize + 4, r * cellSize + 4],
          [(c + 1) * cellSize - 4, r * cellSize + 4],
          [c * cellSize + 4, (r + 1) * cellSize - 4],
          [(c + 1) * cellSize - 4, (r + 1) * cellSize - 4],
        ];
        for (const [cx, cy] of corners) {
          const check = isValidPlacement(cx, cy);
          if (check.ok && canInsert(cx, cy)) {
            pushPoint(cx, cy, check.nearObstacle, check.nearBorder);
            break;
          }
        }
      }
    }
  }

  // Standard Bridson k=18 annulus expansion
  while (active.length > 0 && pts.length < maxSamples) {
    const pick = Math.floor(rng() * active.length);
    const baseIdx = active[pick];
    const base = pts[baseIdx];
    let found = false;
    for (let attempt = 0; attempt < 18; attempt++) {
      const ang = rng() * Math.PI * 2;
      const rad = minDist * (1 + rng());
      const nx = base.x + Math.cos(ang) * rad;
      const ny = base.y + Math.sin(ang) * rad;
      const check = isValidPlacement(nx, ny);
      if (check.ok && canInsert(nx, ny)) {
        pushPoint(nx, ny, check.nearObstacle, check.nearBorder);
        found = true;
        break;
      }
    }
    if (!found) {
      active[pick] = active[active.length - 1];
      active.pop();
    }
  }

  // Separate PRNG stream for visual attributes so changing style never shifts coordinates
  const attrRng = createMulberry32(seed ^ 0x517cc1b7);
  const samples: BridsonDebrisSample[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const roll = attrRng();
    const kind: DebrisKind =
      roll < 0.34 ? 'stain' : roll < 0.56 ? 'oil' : roll < 0.80 ? 'rubble' : 'pebble';
    const radius =
      kind === 'stain'
        ? cellSize * (0.10 + attrRng() * 0.08)
        : kind === 'oil'
          ? cellSize * (0.06 + attrRng() * 0.05)
          : kind === 'rubble'
            ? cellSize * (0.045 + attrRng() * 0.03)
            : cellSize * (0.03 + attrRng() * 0.025);
    samples.push({
      x: p.x,
      y: p.y,
      kind,
      radius,
      angle: attrRng() * Math.PI * 2,
      alpha: kind === 'stain' ? 0.16 + attrRng() * 0.12 : kind === 'oil' ? 0.22 + attrRng() * 0.14 : 0.42 + attrRng() * 0.22,
      nearObstacle: p.nearObstacle,
      nearBorder: p.nearBorder,
    });
  }
  return samples;
}

/**
 * Dirty-baked persistent `L2` combat crater & scorch ring buffer.
 * Strictly capped at `MAX_COMBAT_CRATERS` (64) and stamped only on blast events.
 * Zero per-frame redraw cost when no craters are added.
 */
export class CombatCraterBuffer {
  private readonly maxEntries: number;
  private entries: CombatCraterEntry[] = [];
  private writeIndex = 0;
  private dirty = false;
  private canvas: OffscreenCanvas | HTMLCanvasElement | null = null;
  private bitmap: ImageBitmap | null = null;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private isLight = false;
  private stampCounter = 1;

  constructor(maxEntries = MAX_COMBAT_CRATERS) {
    this.maxEntries = Math.max(1, maxEntries);
  }

  public get count(): number {
    return this.entries.length;
  }

  public get capacity(): number {
    return this.maxEntries;
  }

  public getEntriesSnapshot(): readonly CombatCraterEntry[] {
    return this.entries;
  }

  public isDirty(): boolean {
    return this.dirty;
  }

  public configure(width: number, height: number, dpr: number, isLight: boolean): void {
    const safeW = Math.max(1, Math.round(width));
    const safeH = Math.max(1, Math.round(height));
    const safeDpr = Math.max(1, Math.min(2.0, dpr));
    if (
      this.width !== safeW ||
      this.height !== safeH ||
      Math.abs(this.dpr - safeDpr) > 0.01 ||
      this.isLight !== isLight
    ) {
      this.width = safeW;
      this.height = safeH;
      this.dpr = safeDpr;
      this.isLight = isLight;
      this.releaseBitmap();
      this.canvas = null;
      this.dirty = true;
    }
  }

  public stamp(x: number, y: number, radius: number, kind: CombatCraterKind = 'blast'): void {
    if (!Number.isFinite(x) || !Number.isFinite(y) || radius <= 1) return;
    const clampedR = Math.max(6, Math.min(48, radius));
    const seed = (this.stampCounter++ * 2654435761) >>> 0;
    const rng = createMulberry32(seed);
    const entry: CombatCraterEntry = {
      x,
      y,
      radius: clampedR,
      kind,
      seed,
      angle: rng() * Math.PI * 2,
    };
    if (this.entries.length < this.maxEntries) {
      this.entries.push(entry);
    } else {
      this.entries[this.writeIndex] = entry;
      this.writeIndex = (this.writeIndex + 1) % this.maxEntries;
    }
    this.dirty = true;
  }

  public clear(): void {
    this.entries = [];
    this.writeIndex = 0;
    this.dirty = true;
    if (this.canvas) {
      const ctx = this.canvas.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
      ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
    this.releaseBitmap();
  }

  public releaseBitmap(): void {
    if (this.bitmap) {
      try {
        this.bitmap.close();
      } catch {
        // Ignore already-closed ImageBitmap
      }
      this.bitmap = null;
    }
  }

  public dispose(): void {
    this.releaseBitmap();
    this.canvas = null;
    this.dirty = false;
  }

  public renderToContext(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    worldHeight: number,
    dpr: number,
    isLight: boolean
  ): void {
    if (this.entries.length === 0) return;
    this.configure(worldWidth, worldHeight, dpr, isLight);
    if (this.dirty || !this.canvas) {
      this.bake();
    }
    const source: CanvasImageSource | null = this.bitmap ?? (this.canvas as CanvasImageSource | null);
    if (!source) return;
    ctx.drawImage(source, 0, 0, Math.round(this.width), Math.round(this.height));
  }

  private bake(): void {
    const pxW = Math.max(1, Math.round(this.width * this.dpr));
    const pxH = Math.max(1, Math.round(this.height * this.dpr));
    if (!this.canvas || this.canvas.width !== pxW || this.canvas.height !== pxH) {
      this.canvas = createCanvasElement(pxW, pxH);
    }
    const canvas = this.canvas;
    if (!canvas) {
      this.dirty = false;
      return;
    }
    const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
    if (!ctx) {
      this.dirty = false;
      return;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pxW, pxH);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    for (let i = 0; i < this.entries.length; i++) {
      drawCraterEntry(ctx, this.entries[i], this.isLight);
    }

    this.dirty = false;
    this.releaseBitmap();
    if (typeof createImageBitmap === 'function' && typeof OffscreenCanvas !== 'undefined' && canvas instanceof OffscreenCanvas) {
      try {
        this.bitmap = canvas.transferToImageBitmap();
        this.canvas = null;
        // Recreate backing canvas only when next blast stamps so memory stays lean
      } catch {
        this.bitmap = null;
      }
    }
  }
}

function drawCraterEntry(
  ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
  entry: CombatCraterEntry,
  isLight: boolean
): void {
  const rng = createMulberry32(entry.seed);
  const { x, y, radius: r, kind, angle } = entry;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Outer soot / scorch halo
  const scorchGrad = ctx.createRadialGradient(0, 0, r * 0.12, 0, 0, r * 1.15);
  if (kind === 'torpedo') {
    scorchGrad.addColorStop(0, isLight ? 'rgba(18, 42, 62, 0.34)' : 'rgba(8, 22, 34, 0.42)');
    scorchGrad.addColorStop(0.55, isLight ? 'rgba(204, 228, 244, 0.22)' : 'rgba(128, 196, 224, 0.18)');
    scorchGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    scorchGrad.addColorStop(0, isLight ? 'rgba(28, 24, 22, 0.46)' : 'rgba(6, 6, 8, 0.56)');
    scorchGrad.addColorStop(0.52, isLight ? 'rgba(42, 34, 28, 0.24)' : 'rgba(16, 12, 10, 0.32)');
    scorchGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  ctx.fillStyle = scorchGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.15, r * 0.96, 0, 0, Math.PI * 2);
  ctx.fill();

  if (kind !== 'scorch' && kind !== 'torpedo') {
    // Inner gouged pit
    const pitR = r * (kind === 'mine' ? 0.5 : 0.44);
    ctx.fillStyle = isLight ? 'rgba(38, 36, 34, 0.48)' : 'rgba(4, 5, 7, 0.62)';
    ctx.beginPath();
    const lobes = 7;
    for (let i = 0; i <= lobes; i++) {
      const a = (i / lobes) * Math.PI * 2;
      const jitter = i === lobes ? 1 : 0.82 + rng() * 0.34;
      const px = Math.cos(a) * pitR * jitter;
      const py = Math.sin(a) * pitR * 0.88 * jitter;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Subtle NW crater rim highlight + SE shadow edge
    ctx.strokeStyle = isLight ? 'rgba(242, 246, 250, 0.26)' : 'rgba(182, 194, 208, 0.20)';
    ctx.lineWidth = Math.max(0.8, r * 0.06);
    ctx.beginPath();
    ctx.arc(0, 0, pitR * 1.02, Math.PI * 0.12, Math.PI * 0.88);
    ctx.stroke();

    // Hairline radial fracture cracks
    ctx.strokeStyle = isLight ? 'rgba(24, 22, 20, 0.34)' : 'rgba(6, 7, 9, 0.46)';
    ctx.lineWidth = 0.9;
    const cracks = 3 + Math.floor(rng() * 3);
    for (let c = 0; c < cracks; c++) {
      const ca = rng() * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ca) * pitR * 0.7, Math.sin(ca) * pitR * 0.7);
      const midR = pitR * (1.25 + rng() * 0.35);
      const endR = pitR * (1.75 + rng() * 0.55);
      ctx.lineTo(Math.cos(ca + 0.18) * midR, Math.sin(ca + 0.18) * midR);
      ctx.lineTo(Math.cos(ca - 0.12) * endR, Math.sin(ca - 0.12) * endR);
      ctx.stroke();
    }
  } else if (kind === 'scorch') {
    // Radiating carbon streaks for thermal / thermobaric hits
    ctx.strokeStyle = isLight ? 'rgba(30, 22, 18, 0.28)' : 'rgba(12, 8, 6, 0.38)';
    ctx.lineWidth = 1.2;
    for (let s = 0; s < 5; s++) {
      const sa = rng() * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(sa) * r * 0.12, Math.sin(sa) * r * 0.12);
      ctx.lineTo(Math.cos(sa) * r * (0.72 + rng() * 0.38), Math.sin(sa) * r * (0.72 + rng() * 0.38));
      ctx.stroke();
    }
  }

  // Scattered dark ejecta grit specks
  ctx.fillStyle = isLight ? 'rgba(40, 36, 32, 0.36)' : 'rgba(8, 10, 14, 0.45)';
  const specks = kind === 'torpedo' ? 0 : 4;
  for (let i = 0; i < specks; i++) {
    const sa = rng() * Math.PI * 2;
    const sr = r * (0.55 + rng() * 0.55);
    ctx.beginPath();
    ctx.arc(Math.cos(sa) * sr, Math.sin(sa) * sr, 1 + rng() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
