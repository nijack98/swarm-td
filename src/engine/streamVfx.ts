import { TurretLodTier } from '../config/cosmetics';
import { MapObstacleDef, TowerActivePathId } from '../config/types';
import { LANE_VISUAL_WIDTH, MAX_GROUND_HAZARD_ZONE_RADIUS } from './hitboxes';
import { clipRayToTallObstacles } from './mapGeometry';

/**
 * Shared Pooled World-Space Snaking Stream / Spray Engine (`v0.18.4-alpha`)
 *
 * Replaces rigid stick-like cone puffs with fixed SoA ring-buffer streams whose
 * nodes retain their launch velocity vector angle. When a turret swivels to track
 * moving targets, older nodes continue along their original launch trajectory while
 * new nodes leave the physical barrel tip at the new aim angle — organically bending
 * the stream into a fluid S-curve.
 *
 * Zero per-frame heap allocations, zero `ctx.shadowBlur`, pre-baked offscreen stamps,
 * and strict ground-decal layering below towers, enemies, and HP bars.
 */

export type StreamPresetId = 'fire' | 'acidJet' | 'aerosolMist' | 'frostVapor';
export type StreamRenderMode = 'ribbon' | 'viscousJet' | 'aerosolMist' | 'frostVapor';
export type StreamGroundDecalKind =
  | 'napalm_patch'
  | 'blight_pool'
  | 'caustic_mist'
  | 'frost_sheen';
export type StreamAccentKind = 'ember_soot' | 'bubble_droplet' | 'mist_droplet' | 'frost_spark';

export interface StreamThemeColors {
  core: string;
  mid: string;
  outer: string;
  accent: string;
}

export interface StreamPresetConfig {
  readonly id: StreamPresetId;
  readonly mode: StreamRenderMode;
  readonly nodesPerNozzle: number;
  readonly emitIntervalSec: number;
  readonly nodeSpeed: number;
  readonly drag: number;
  readonly droopY: number;
  readonly swayAmp: number;
  readonly swayFreq: number;
  readonly headBunching: number;
  readonly baseWidthRatio: number;
  readonly midWidthRatio: number;
  readonly headWidthRatio: number;
  readonly darkColors: StreamThemeColors;
  readonly lightColors: StreamThemeColors;
  readonly accentKind: StreamAccentKind;
  readonly decalKind: StreamGroundDecalKind;
  readonly decalLifetimeSec: number;
  readonly decalSpawnIntervalSec: number;
  readonly decalRadiusRatio: number;
  readonly maxDecalsPerKind: number;
}

export const STREAM_PRESET_IDS: readonly StreamPresetId[] = [
  'fire',
  'acidJet',
  'aerosolMist',
  'frostVapor',
] as const;

export const STREAM_DECAL_KINDS: readonly StreamGroundDecalKind[] = [
  'napalm_patch',
  'blight_pool',
  'caustic_mist',
  'frost_sheen',
] as const;

const PRESET_ID_TO_CODE: Record<StreamPresetId, number> = {
  fire: 0,
  acidJet: 1,
  aerosolMist: 2,
  frostVapor: 3,
};

const DECAL_KIND_TO_CODE: Record<StreamGroundDecalKind, number> = {
  napalm_patch: 0,
  blight_pool: 1,
  caustic_mist: 2,
  frost_sheen: 3,
};

export const STREAM_PRESETS: Readonly<Record<StreamPresetId, StreamPresetConfig>> = {
  fire: {
    id: 'fire',
    mode: 'ribbon',
    nodesPerNozzle: 24,
    emitIntervalSec: 0.022,
    nodeSpeed: 340,
    drag: 1.55,
    droopY: 0,
    swayAmp: 4.5,
    swayFreq: 14,
    headBunching: 0.2,
    baseWidthRatio: 0.48,
    midWidthRatio: 0.92,
    headWidthRatio: 1.15,
    darkColors: {
      core: '#fef9c3',
      mid: '#f97316',
      outer: '#9a3412',
      accent: '#292524',
    },
    lightColors: {
      core: '#fef08a',
      mid: '#ea580c',
      outer: '#7c2d12',
      accent: '#44403c',
    },
    accentKind: 'ember_soot',
    decalKind: 'napalm_patch',
    decalLifetimeSec: 2.4,
    decalSpawnIntervalSec: 0.08,
    decalRadiusRatio: 1.0,
    maxDecalsPerKind: 18,
  },
  acidJet: {
    id: 'acidJet',
    mode: 'viscousJet',
    nodesPerNozzle: 22,
    emitIntervalSec: 0.025,
    nodeSpeed: 255,
    drag: 3.1,
    droopY: 26,
    swayAmp: 3.2,
    swayFreq: 9.5,
    headBunching: 0.55,
    baseWidthRatio: 0.54,
    midWidthRatio: 1.06,
    headWidthRatio: 1.48,
    darkColors: {
      core: '#d9f99d',
      mid: '#84cc16',
      outer: '#3f6212',
      accent: '#bef264',
    },
    lightColors: {
      core: '#bef264',
      mid: '#65a30d',
      outer: '#365314',
      accent: '#4d7c0f',
    },
    accentKind: 'bubble_droplet',
    decalKind: 'blight_pool',
    decalLifetimeSec: 2.8, // strictly within 2.5–3.5s baseline for clean lane readability
    decalSpawnIntervalSec: 0.085,
    decalRadiusRatio: 1.05,
    maxDecalsPerKind: 18,
  },
  aerosolMist: {
    id: 'aerosolMist',
    mode: 'aerosolMist',
    nodesPerNozzle: 26,
    emitIntervalSec: 0.022,
    nodeSpeed: 290,
    drag: 3.8,
    droopY: 4,
    swayAmp: 6.2,
    swayFreq: 11,
    headBunching: 0.35,
    baseWidthRatio: 0.58,
    midWidthRatio: 1.28,
    headWidthRatio: 1.85,
    darkColors: {
      core: '#ecfccb',
      mid: '#a3e635',
      outer: '#365314',
      accent: '#5eead4',
    },
    lightColors: {
      core: '#d9f99d',
      mid: '#65a30d',
      outer: '#1a2e05',
      accent: '#0f766e',
    },
    accentKind: 'mist_droplet',
    decalKind: 'caustic_mist',
    decalLifetimeSec: 2.6,
    decalSpawnIntervalSec: 0.08,
    decalRadiusRatio: 1.18,
    maxDecalsPerKind: 18,
  },
  frostVapor: {
    id: 'frostVapor',
    mode: 'frostVapor',
    nodesPerNozzle: 22,
    emitIntervalSec: 0.026,
    nodeSpeed: 225,
    drag: 2.6,
    droopY: 5,
    swayAmp: 4.8,
    swayFreq: 8.5,
    headBunching: 0.25,
    baseWidthRatio: 0.52,
    midWidthRatio: 1.04,
    headWidthRatio: 1.42,
    darkColors: {
      core: '#f0f9ff',
      mid: '#7dd3fc',
      outer: '#0284c7',
      accent: '#e0f2fe',
    },
    lightColors: {
      core: '#e0f2fe',
      mid: '#0ea5e9',
      outer: '#0369a1',
      accent: '#bae6fd',
    },
    accentKind: 'frost_spark',
    decalKind: 'frost_sheen',
    decalLifetimeSec: 2.0,
    decalSpawnIntervalSec: 0.09,
    decalRadiusRatio: 0.92,
    maxDecalsPerKind: 18,
  },
};

/**
 * Single source of truth routing turrets & specialization paths to stream presets.
 * - Pyro Base & Path A (`Napalm Scorcher`): `'fire'` ribbon
 * - Pyro Path B (`Thermobaric Launcher`): `null` (preserves flare rockets!)
 * - Acid Spitter Base & Path A (`Blight Contagion`): `'acidJet'` viscous drooping jet
 * - Acid Spitter Path B (`Caustic Mist Sprayer`): `'aerosolMist'` wide pressurized mist
 * - Cryo Base/A/B: `null` (audit confirmed Base uses 360° radial ring pulses, A = ice lances, B = 360° Blizzard)
 * - All other 14 roster entries: `null`
 */
export function resolveTowerStreamPreset(
  towerId: string,
  pathId: TowerActivePathId,
  pathTier: number
): StreamPresetId | null {
  const isSpecialized = pathTier > 0 && pathId !== 'none';
  if (towerId === 'pyro') {
    return isSpecialized && pathId === 'B' ? null : 'fire';
  }
  if (towerId === 'acid') {
    return isSpecialized && pathId === 'B' ? 'aerosolMist' : 'acidJet';
  }
  return null;
}

export interface StreamGeometryInput {
  towerId: string;
  pathId: TowerActivePathId;
  pathTier: number;
  range: number;
  coneAngleRad?: number;
  splashRadius?: number;
  nozzleCount?: number;
}

export interface ResolvedStreamGeometry {
  nozzleWidth: number;
  streamWidth: number;
  midBodyWidth: number;
  decalRadius: number;
  hitHalfWidth: number;
  maxReach: number;
}

/**
 * Single-source width & hitbox parity calculator tying visual ribbon width,
 * mid-body thickness, ground decal radius, and active hit half-width to ONE config source,
 * respecting `v0.18.2-alpha` road-width scale clamping (`LANE_VISUAL_WIDTH = 42u`).
 */
export function resolveStreamGeometry(input: StreamGeometryInput): ResolvedStreamGeometry {
  const presetId = resolveTowerStreamPreset(input.towerId, input.pathId, input.pathTier);
  const preset = presetId ? STREAM_PRESETS[presetId] : STREAM_PRESETS.fire;
  const nozzles = Math.max(1, input.nozzleCount ?? 1);
  const maxStreamWidth = LANE_VISUAL_WIDTH * 0.62; // 26.04u — never swallows 42u lanes or HP bars
  const maxDecalRadius = Math.min(MAX_GROUND_HAZARD_ZONE_RADIUS, LANE_VISUAL_WIDTH * 0.72); // 30.24u
  const maxReach = Math.max(36, input.range);

  let rawStreamWidth: number;
  if (input.towerId === 'pyro') {
    const cone = Math.max(0.35, input.coneAngleRad ?? 0.72);
    // Derive single-nozzle width directly from effective cone arc so multi-nozzle fans stay readable
    const arcSpan = Math.sin(Math.min(Math.PI * 0.45, cone * 0.5)) * maxReach * 0.34;
    rawStreamWidth = arcSpan / Math.sqrt(nozzles);
  } else {
    const splash = Math.max(20, input.splashRadius ?? 44);
    rawStreamWidth =
      preset.id === 'aerosolMist'
        ? splash * 0.46 / Math.sqrt(nozzles * 0.75)
        : splash * 0.28 / Math.sqrt(nozzles * 0.85);
  }

  const streamWidth = Math.max(
    preset.id === 'aerosolMist' ? 11.5 : 8.5,
    Math.min(maxStreamWidth, Number(rawStreamWidth.toFixed(2)))
  );
  const nozzleWidth = Math.max(3.6, Number((streamWidth * preset.baseWidthRatio).toFixed(2)));
  const midBodyWidth = Number((streamWidth * preset.midWidthRatio).toFixed(2));
  const rawDecal = Math.max(14, streamWidth * 1.12 * preset.decalRadiusRatio);
  const decalRadius = Math.min(maxDecalRadius, Number(rawDecal.toFixed(2)));
  const hitHalfWidth = Number((streamWidth * 0.5).toFixed(2));

  return {
    nozzleWidth,
    streamWidth,
    midBodyWidth,
    decalRadius,
    hitHalfWidth,
    maxReach,
  };
}

// =============================================================================
// PRE-CACHED OFFSCREEN STAMPS (ZERO SHADOWBLUR, BOUNDED LRU CACHE)
// =============================================================================

type StreamStampKind = 'glow' | 'mist' | 'soot' | 'puddle';
const MAX_STAMP_CACHE = 48;
const stampCache = new Map<string, HTMLCanvasElement>();

function parseHexRgb(color: string): [number, number, number] {
  const c = color.trim();
  if (c.startsWith('#')) {
    if (c.length === 4) {
      return [
        parseInt(c[1] + c[1], 16),
        parseInt(c[2] + c[2], 16),
        parseInt(c[3] + c[3], 16),
      ];
    }
    if (c.length >= 7) {
      return [
        parseInt(c.slice(1, 3), 16),
        parseInt(c.slice(3, 5), 16),
        parseInt(c.slice(5, 7), 16),
      ];
    }
  }
  return [249, 115, 22];
}

function getStreamStamp(
  kind: StreamStampKind,
  color: string
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${kind}|${color}`;
  const cached = stampCache.get(key);
  if (cached) return cached;

  if (stampCache.size >= MAX_STAMP_CACHE) {
    const oldest = stampCache.keys().next().value;
    if (oldest !== undefined) stampCache.delete(oldest);
  }

  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (!g || typeof g.createRadialGradient !== 'function') return null;

  const [r, gr, b] = parseHexRgb(color);
  const grad = g.createRadialGradient(32, 32, kind === 'puddle' ? 8 : 2, 32, 32, 31);
  if (kind === 'puddle') {
    grad.addColorStop(0, `rgba(${r}, ${gr}, ${b}, 0.56)`);
    grad.addColorStop(0.68, `rgba(${r}, ${gr}, ${b}, 0.44)`);
    grad.addColorStop(0.92, `rgba(${r}, ${gr}, ${b}, 0.18)`);
    grad.addColorStop(1, `rgba(${r}, ${gr}, ${b}, 0)`);
  } else if (kind === 'mist') {
    grad.addColorStop(0, `rgba(${r}, ${gr}, ${b}, 0.46)`);
    grad.addColorStop(0.48, `rgba(${r}, ${gr}, ${b}, 0.24)`);
    grad.addColorStop(1, `rgba(${r}, ${gr}, ${b}, 0)`);
  } else if (kind === 'soot') {
    grad.addColorStop(0, `rgba(${r}, ${gr}, ${b}, 0.42)`);
    grad.addColorStop(0.55, `rgba(${r}, ${gr}, ${b}, 0.18)`);
    grad.addColorStop(1, `rgba(${r}, ${gr}, ${b}, 0)`);
  } else {
    grad.addColorStop(0, `rgba(${r}, ${gr}, ${b}, 0.85)`);
    grad.addColorStop(0.45, `rgba(${r}, ${gr}, ${b}, 0.34)`);
    grad.addColorStop(1, `rgba(${r}, ${gr}, ${b}, 0)`);
  }

  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  stampCache.set(key, c);
  return c;
}

export function clearStreamStampCache(): void {
  stampCache.clear();
}

// =============================================================================
// POOLED GROUND DECALS (STRICT CAP + MERGE/REFRESH + SHORT LIFETIME)
// =============================================================================

export const STREAM_DECAL_CAPACITY = 48;
export const STREAM_DECAL_MAX_PER_KIND = 18;

export interface StreamDecalSpawnParams {
  kind: StreamGroundDecalKind;
  x: number;
  y: number;
  radius: number;
  lifetime?: number;
  sourceTowerInstanceId: number;
}

export class StreamGroundDecalPool {
  readonly capacity: number;
  readonly maxPerKind: number;
  readonly active: Uint8Array;
  readonly kindCode: Uint8Array;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly radius: Float32Array;
  readonly remaining: Float32Array;
  readonly maxLifetime: Float32Array;
  readonly seed: Float32Array;
  readonly sourceTowerId: Int32Array;
  activeCount = 0;
  private cursor = 0;
  private readonly activeByKind = new Int32Array(STREAM_DECAL_KINDS.length);

  constructor(
    capacity = STREAM_DECAL_CAPACITY,
    maxPerKind = STREAM_DECAL_MAX_PER_KIND
  ) {
    this.capacity = capacity;
    this.maxPerKind = maxPerKind;
    this.active = new Uint8Array(capacity);
    this.kindCode = new Uint8Array(capacity);
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.radius = new Float32Array(capacity);
    this.remaining = new Float32Array(capacity);
    this.maxLifetime = new Float32Array(capacity);
    this.seed = new Float32Array(capacity);
    this.sourceTowerId = new Int32Array(capacity);
  }

  reset(): void {
    this.active.fill(0);
    this.activeByKind.fill(0);
    this.activeCount = 0;
    this.cursor = 0;
  }

  countActiveByKind(kind: StreamGroundDecalKind): number {
    const code = DECAL_KIND_TO_CODE[kind];
    return code >= 0 && code < this.activeByKind.length
      ? this.activeByKind[code]
      : 0;
  }

  private releaseIdx(idx: number): void {
    if (idx < 0 || idx >= this.capacity || this.active[idx] === 0) return;
    this.active[idx] = 0;
    const k = this.kindCode[idx];
    if (k < this.activeByKind.length) {
      this.activeByKind[k] = Math.max(0, this.activeByKind[k] - 1);
    }
    this.activeCount = Math.max(0, this.activeCount - 1);
  }

  spawn(params: StreamDecalSpawnParams): number {
    const code = DECAL_KIND_TO_CODE[params.kind];
    const presetDefaultLife =
      params.kind === 'napalm_patch'
        ? STREAM_PRESETS.fire.decalLifetimeSec
        : params.kind === 'blight_pool'
          ? STREAM_PRESETS.acidJet.decalLifetimeSec
          : params.kind === 'caustic_mist'
            ? STREAM_PRESETS.aerosolMist.decalLifetimeSec
            : STREAM_PRESETS.frostVapor.decalLifetimeSec;
    const life = Math.max(0.25, params.lifetime ?? presetDefaultLife);
    const maxR = Math.min(MAX_GROUND_HAZARD_ZONE_RADIUS, Math.max(10, params.radius));
    const mergeDist = Math.max(16, maxR * 0.72);
    const mergeDistSq = mergeDist * mergeDist;

    // 1. Merge/refresh overlapping same-kind patch instead of stacking unboundedly
    for (let i = 0; i < this.capacity; i++) {
      if (this.active[i] === 0 || this.kindCode[i] !== code) continue;
      const dx = this.x[i] - params.x;
      const dy = this.y[i] - params.y;
      if (dx * dx + dy * dy <= mergeDistSq) {
        this.x[i] = this.x[i] * 0.65 + params.x * 0.35;
        this.y[i] = this.y[i] * 0.65 + params.y * 0.35;
        this.radius[i] = Math.min(
          MAX_GROUND_HAZARD_ZONE_RADIUS,
          Math.max(this.radius[i], maxR)
        );
        this.remaining[i] = Math.max(this.remaining[i], life);
        this.maxLifetime[i] = Math.max(this.maxLifetime[i], life);
        this.sourceTowerId[i] = params.sourceTowerInstanceId;
        return i;
      }
    }

    // 2. Enforce strict per-kind cap by recycling the oldest patch of that kind
    let idx = -1;
    if (this.activeByKind[code] >= this.maxPerKind) {
      let oldestLife = Infinity;
      for (let i = 0; i < this.capacity; i++) {
        if (this.active[i] === 1 && this.kindCode[i] === code) {
          if (this.remaining[i] < oldestLife) {
            oldestLife = this.remaining[i];
            idx = i;
          }
        }
      }
    }

    // 3. Otherwise use fixed global ring cursor
    if (idx === -1) {
      idx = this.cursor;
      this.cursor = (this.cursor + 1) % this.capacity;
    }

    if (this.active[idx] === 1) {
      this.releaseIdx(idx);
    }

    this.active[idx] = 1;
    this.kindCode[idx] = code;
    this.x[idx] = params.x;
    this.y[idx] = params.y;
    this.radius[idx] = maxR;
    this.remaining[idx] = life;
    this.maxLifetime[idx] = life;
    this.seed[idx] = ((idx * 1.6180339) % 1) * Math.PI * 2;
    this.sourceTowerId[idx] = params.sourceTowerInstanceId;
    this.activeByKind[code]++;
    this.activeCount++;
    return idx;
  }

  step(rawDt: number): void {
    if (this.activeCount <= 0) return;
    const dt = Math.min(0.1, Math.max(0, Number.isFinite(rawDt) ? rawDt : 0));
    if (dt <= 0) return;
    for (let i = 0; i < this.capacity; i++) {
      if (this.active[i] === 0) continue;
      this.remaining[i] -= dt;
      if (this.remaining[i] <= 0) {
        this.releaseIdx(i);
      }
    }
  }

  render(
    ctx: CanvasRenderingContext2D,
    time: number,
    isLightTheme = false,
    lod: TurretLodTier = 'high'
  ): void {
    if (this.activeCount <= 0) return;
    const highDetail = lod === 'high';

    ctx.save();
    for (let i = 0; i < this.capacity; i++) {
      if (this.active[i] === 0) continue;
      const rem = this.remaining[i];
      const dur = Math.max(0.1, this.maxLifetime[i]);
      const elapsed = Math.max(0, dur - rem);
      const popIn = Math.min(1, elapsed / 0.14);
      const code = this.kindCode[i];
      const seed = this.seed[i];
      const px = this.x[i];
      const py = this.y[i];

      // Fast melt-away shrink/fade at end of lifetime so lanes stay crisp & readable
      const meltStart = code === 1 ? dur * 0.28 : Math.min(0.55, dur * 0.32);
      const fadeOut = rem < meltStart ? Math.max(0, rem / Math.max(0.05, meltStart)) : 1;
      const env = popIn * fadeOut;
      if (env <= 0.015) continue;

      const r = this.radius[i] * (0.82 + 0.18 * (code === 1 ? fadeOut : Math.min(1, fadeOut * 1.4)));
      const d = r * 2;
      const fx = Math.floor(px - r);
      const fy = Math.floor(py - r);

      if (code === 0) {
        // NAPALM PATCH: charred patch + warm amber core + subtle embers
        const soot = getStreamStamp('soot', isLightTheme ? '#44403c' : '#1c1917');
        const ember = getStreamStamp('glow', isLightTheme ? '#ea580c' : '#f97316');
        ctx.globalAlpha = env * (isLightTheme ? 0.42 : 0.5);
        if (soot) {
          ctx.drawImage(soot, fx, fy, d, d);
        } else {
          ctx.fillStyle = isLightTheme ? 'rgba(68, 64, 60, 0.32)' : 'rgba(28, 25, 23, 0.42)';
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
        const flicker = 0.72 + 0.28 * Math.sin(time * 9.5 + seed * 4.0);
        ctx.globalAlpha = env * (isLightTheme ? 0.44 : 0.38) * flicker;
        if (ember) {
          ctx.drawImage(ember, Math.floor(px - r * 0.78), Math.floor(py - r * 0.78), r * 1.56, r * 1.56);
        }
        if (highDetail) {
          ctx.globalAlpha = env * 0.78 * flicker;
          ctx.fillStyle = '#fde047';
          for (let e = 0; e < 2; e++) {
            const ea = seed + e * 2.9 + time * 1.2;
            const er = r * (0.28 + e * 0.22);
            ctx.beginPath();
            ctx.arc(px + Math.cos(ea) * er, py + Math.sin(ea) * er, 1.35, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (code === 1) {
        // BLIGHT POOL (Acid Base & Path A): short-lived glossy toxic-green puddle + popping bubble rings
        const puddle = getStreamStamp('puddle', isLightTheme ? '#4d7c0f' : '#65a30d');
        const sheen = getStreamStamp('glow', isLightTheme ? '#a3e635' : '#bef264');
        ctx.globalAlpha = env * (isLightTheme ? 0.62 : 0.56);
        if (puddle) {
          ctx.drawImage(puddle, fx, fy, d, d);
        } else {
          ctx.fillStyle = isLightTheme ? 'rgba(77, 124, 15, 0.36)' : 'rgba(101, 163, 13, 0.32)';
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
        // Glossy inner liquid highlight
        ctx.globalAlpha = env * 0.28;
        if (sheen) {
          ctx.drawImage(
            sheen,
            Math.floor(px - r * 0.58),
            Math.floor(py - r * 0.62),
            r * 1.1,
            r * 0.96
          );
        }
        // Glossy crescent rim + subtle popping bubble rings
        ctx.strokeStyle = isLightTheme ? '#65a30d' : '#bef264';
        ctx.lineWidth = 1.15;
        ctx.globalAlpha = env * 0.52;
        ctx.beginPath();
        ctx.arc(px, py, r * 0.86, Math.PI * 1.05, Math.PI * 1.62);
        ctx.stroke();

        const bubbleCount = highDetail ? 2 : 1;
        for (let b = 0; b < bubbleCount; b++) {
          const cycle = (time * (1.35 + b * 0.35) + seed + b * 0.47) % 1;
          const ba = seed + b * 2.55;
          const br = r * (0.2 + b * 0.28);
          const bx = px + Math.cos(ba) * br;
          const by = py + Math.sin(ba) * br;
          ctx.globalAlpha = env * (1 - cycle) * 0.68;
          ctx.strokeStyle = isLightTheme ? '#3f6212' : '#d9f99d';
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.arc(bx, by, 1.4 + cycle * 4.2, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (code === 2) {
        // CAUSTIC MIST (Acid Path B): soft translucent billowing chemical cloud
        const mist = getStreamStamp('mist', isLightTheme ? '#4d7c0f' : '#a3e635');
        ctx.globalAlpha = env * (isLightTheme ? 0.36 : 0.3);
        const wobbleX = Math.sin(time * 2.1 + seed) * 2.5;
        const wobbleY = Math.cos(time * 1.8 + seed) * 2.0;
        if (mist) {
          ctx.drawImage(mist, Math.floor(px - r + wobbleX), Math.floor(py - r + wobbleY), d, d);
          if (highDetail) {
            ctx.drawImage(
              mist,
              Math.floor(px - r * 0.72 - wobbleX),
              Math.floor(py - r * 0.72 - wobbleY),
              r * 1.44,
              r * 1.44
            );
          }
        } else {
          ctx.fillStyle = isLightTheme ? 'rgba(101, 163, 13, 0.22)' : 'rgba(163, 230, 53, 0.18)';
          ctx.beginPath();
          ctx.arc(px + wobbleX, py + wobbleY, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // FROST SHEEN (Cryo vapor fallback preset): pale cyan rime glaze, zero soot
        const frost = getStreamStamp('mist', isLightTheme ? '#0284c7' : '#7dd3fc');
        ctx.globalAlpha = env * (isLightTheme ? 0.34 : 0.28);
        if (frost) {
          ctx.drawImage(frost, fx, fy, d, d);
        } else {
          ctx.fillStyle = isLightTheme ? 'rgba(14, 165, 233, 0.2)' : 'rgba(125, 211, 252, 0.18)';
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }
}

// =============================================================================
// FIXED RING-BUFFER SNAKING STREAM / SPRAY POOL (ZERO PER-FRAME ALLOCATIONS)
// =============================================================================

export const MAX_STREAM_SLOTS = 48;
export const NODES_PER_STREAM = 28;

export interface StreamEmitParams {
  towerInstanceId: number;
  nozzleIndex: number;
  presetId: StreamPresetId;
  muzzleX: number;
  muzzleY: number;
  launchAngle: number;
  maxReach: number;
  streamWidth: number;
  nozzleWidth: number;
  decalRadius: number;
  ignoresLos: boolean;
  dt: number;
  time: number;
}

export class SnakingStreamPool {
  readonly maxSlots: number;
  readonly nodesPerStream: number;
  readonly slotActive: Uint8Array;
  readonly slotPresetCode: Uint8Array;
  readonly slotTowerId: Int32Array;
  readonly slotNozzleIdx: Int16Array;
  readonly slotHead: Uint16Array;
  readonly slotCount: Uint16Array;
  readonly slotEmitAccum: Float32Array;
  readonly slotDecalCooldown: Float32Array;
  readonly slotIdleTimer: Float32Array;
  readonly slotMaxReach: Float32Array;
  readonly slotDecalRadius: Float32Array;
  readonly slotIgnoresLos: Uint8Array;
  readonly slotOriginX: Float32Array;
  readonly slotOriginY: Float32Array;
  readonly slotSeed: Float32Array;
  readonly slotSegmentId: Uint32Array;

  // Flat SoA node ring buffers: index = slot * nodesPerStream + nodeIdx
  readonly nodeActive: Uint8Array;
  readonly nodeX: Float32Array;
  readonly nodeY: Float32Array;
  readonly nodeVx: Float32Array;
  readonly nodeVy: Float32Array;
  readonly nodeAge: Float32Array;
  readonly nodeMaxAge: Float32Array;
  readonly nodeBaseW: Float32Array;
  readonly nodePhase: Float32Array;
  readonly nodeStartX: Float32Array;
  readonly nodeStartY: Float32Array;
  readonly nodeSegmentId: Uint32Array;

  activeCount = 0;

  constructor(maxSlots = MAX_STREAM_SLOTS, nodesPerStream = NODES_PER_STREAM) {
    this.maxSlots = maxSlots;
    this.nodesPerStream = nodesPerStream;
    const totalNodes = maxSlots * nodesPerStream;

    this.slotActive = new Uint8Array(maxSlots);
    this.slotPresetCode = new Uint8Array(maxSlots);
    this.slotTowerId = new Int32Array(maxSlots);
    this.slotNozzleIdx = new Int16Array(maxSlots);
    this.slotHead = new Uint16Array(maxSlots);
    this.slotCount = new Uint16Array(maxSlots);
    this.slotEmitAccum = new Float32Array(maxSlots);
    this.slotDecalCooldown = new Float32Array(maxSlots);
    this.slotIdleTimer = new Float32Array(maxSlots);
    this.slotMaxReach = new Float32Array(maxSlots);
    this.slotDecalRadius = new Float32Array(maxSlots);
    this.slotIgnoresLos = new Uint8Array(maxSlots);
    this.slotOriginX = new Float32Array(maxSlots);
    this.slotOriginY = new Float32Array(maxSlots);
    this.slotSeed = new Float32Array(maxSlots);
    this.slotSegmentId = new Uint32Array(maxSlots);
    this.slotSegmentId.fill(1);

    this.nodeActive = new Uint8Array(totalNodes);
    this.nodeX = new Float32Array(totalNodes);
    this.nodeY = new Float32Array(totalNodes);
    this.nodeVx = new Float32Array(totalNodes);
    this.nodeVy = new Float32Array(totalNodes);
    this.nodeAge = new Float32Array(totalNodes);
    this.nodeMaxAge = new Float32Array(totalNodes);
    this.nodeBaseW = new Float32Array(totalNodes);
    this.nodePhase = new Float32Array(totalNodes);
    this.nodeStartX = new Float32Array(totalNodes);
    this.nodeStartY = new Float32Array(totalNodes);
    this.nodeSegmentId = new Uint32Array(totalNodes);
  }

  reset(): void {
    this.slotActive.fill(0);
    this.slotTowerId.fill(0);
    this.slotCount.fill(0);
    this.slotHead.fill(0);
    this.slotEmitAccum.fill(0);
    this.slotDecalCooldown.fill(0);
    this.slotIdleTimer.fill(0);
    this.slotSegmentId.fill(1);
    this.nodeActive.fill(0);
    this.nodeSegmentId.fill(0);
    this.activeCount = 0;
  }

  /**
   * Cleanly severs all active ribbon segments owned by `towerInstanceId`.
   * Already-emitted nodes finish fading naturally in place while future emissions
   * start a fresh segment ID — zero cross-lane bridge lines and zero node leaks.
   */
  severTowerStreams(towerInstanceId: number): void {
    if (this.activeCount <= 0) return;
    for (let s = 0; s < this.maxSlots; s++) {
      if (this.slotActive[s] === 1 && this.slotTowerId[s] === towerInstanceId) {
        const nextSeg = this.slotSegmentId[s] + 1;
        this.slotSegmentId[s] = nextSeg === 0 ? 1 : nextSeg;
        this.slotEmitAccum[s] = 0;
      }
    }
  }

  findOrAcquireSlot(towerInstanceId: number, nozzleIndex: number): number {
    let freeIdx = -1;
    let stalestIdx = 0;
    let stalestIdle = -1;

    for (let i = 0; i < this.maxSlots; i++) {
      if (
        this.slotActive[i] === 1 &&
        this.slotTowerId[i] === towerInstanceId &&
        this.slotNozzleIdx[i] === nozzleIndex
      ) {
        return i;
      }
      if (this.slotActive[i] === 0 && freeIdx === -1) {
        freeIdx = i;
      } else if (this.slotIdleTimer[i] > stalestIdle) {
        stalestIdle = this.slotIdleTimer[i];
        stalestIdx = i;
      }
    }

    const chosen = freeIdx !== -1 ? freeIdx : stalestIdx;
    const base = chosen * this.nodesPerStream;
    for (let n = 0; n < this.nodesPerStream; n++) {
      this.nodeActive[base + n] = 0;
    }
    if (this.slotActive[chosen] === 0) {
      this.activeCount++;
    }
    this.slotActive[chosen] = 1;
    this.slotTowerId[chosen] = towerInstanceId;
    this.slotNozzleIdx[chosen] = nozzleIndex;
    this.slotHead[chosen] = 0;
    this.slotCount[chosen] = 0;
    this.slotEmitAccum[chosen] = 0;
    this.slotDecalCooldown[chosen] = 0;
    this.slotIdleTimer[chosen] = 0;
    this.slotSegmentId[chosen] = 1;
    this.slotSeed[chosen] = ((towerInstanceId * 1.37 + nozzleIndex * 2.13) % 6.283);
    return chosen;
  }

  private pushNode(
    slot: number,
    x: number,
    y: number,
    vx: number,
    vy: number,
    maxAge: number,
    width: number,
    phase: number
  ): void {
    const cap = this.nodesPerStream;
    const head = (this.slotHead[slot] + 1) % cap;
    this.slotHead[slot] = head;
    const nIdx = slot * cap + head;
    this.nodeActive[nIdx] = 1;
    this.nodeX[nIdx] = x;
    this.nodeY[nIdx] = y;
    this.nodeStartX[nIdx] = x;
    this.nodeStartY[nIdx] = y;
    this.nodeVx[nIdx] = vx;
    this.nodeVy[nIdx] = vy;
    this.nodeAge[nIdx] = 0;
    this.nodeMaxAge[nIdx] = maxAge;
    this.nodeBaseW[nIdx] = width;
    this.nodePhase[nIdx] = phase;
    this.nodeSegmentId[nIdx] = this.slotSegmentId[slot];
    if (this.slotCount[slot] < cap) {
      this.slotCount[slot]++;
    }
  }

  emitNozzleSample(params: StreamEmitParams): number {
    const dt = Math.min(0.05, Math.max(0, Number.isFinite(params.dt) ? params.dt : 0));
    const slot = this.findOrAcquireSlot(params.towerInstanceId, params.nozzleIndex);
    const preset = STREAM_PRESETS[params.presetId];
    const presetCode = PRESET_ID_TO_CODE[params.presetId];

    // If turret switched preset (e.g. Acid upgraded to Path B), clear stale nodes cleanly
    if (this.slotPresetCode[slot] !== presetCode) {
      const base = slot * this.nodesPerStream;
      for (let n = 0; n < this.nodesPerStream; n++) {
        this.nodeActive[base + n] = 0;
      }
      this.slotCount[slot] = 0;
      this.slotEmitAccum[slot] = preset.emitIntervalSec;
    }

    this.slotPresetCode[slot] = presetCode;
    this.slotMaxReach[slot] = Math.max(32, params.maxReach);
    this.slotDecalRadius[slot] = params.decalRadius;
    this.slotIgnoresLos[slot] = params.ignoresLos ? 1 : 0;
    this.slotOriginX[slot] = params.muzzleX;
    this.slotOriginY[slot] = params.muzzleY;
    this.slotIdleTimer[slot] = 0;

    // Emit at least once immediately when slot starts empty, then pace via fixed emitIntervalSec
    let accum = this.slotEmitAccum[slot] + dt;
    if (this.slotCount[slot] === 0 && accum < preset.emitIntervalSec) {
      accum = preset.emitIntervalSec;
    }

    const baseMaxAge = Math.min(
      0.75,
      Math.max(0.24, this.slotMaxReach[slot] / Math.max(120, preset.nodeSpeed * 0.72))
    );
    const cosA = Math.cos(params.launchAngle);
    const sinA = Math.sin(params.launchAngle);

    let spawned = 0;
    while (accum >= preset.emitIntervalSec && spawned < 3) {
      accum -= preset.emitIntervalSec;
      const jitterAng =
        preset.mode === 'aerosolMist'
          ? Math.sin(params.time * 23 + this.slotHead[slot] * 1.9 + this.slotSeed[slot]) * 0.14
          : Math.sin(params.time * 19 + this.slotHead[slot] * 1.4 + this.slotSeed[slot]) * 0.04;
      const spdMul = 0.94 + 0.12 * (0.5 + 0.5 * Math.sin(params.time * 17 + spawned * 2.1));
      const ang = jitterAng === 0 ? params.launchAngle : params.launchAngle + jitterAng;
      const vx = (jitterAng === 0 ? cosA : Math.cos(ang)) * preset.nodeSpeed * spdMul;
      const vy = (jitterAng === 0 ? sinA : Math.sin(ang)) * preset.nodeSpeed * spdMul;
      const phase = this.slotSeed[slot] + params.time * preset.swayFreq + spawned * 0.65;
      this.pushNode(
        slot,
        params.muzzleX,
        params.muzzleY,
        vx,
        vy,
        baseMaxAge,
        params.streamWidth,
        phase
      );
      spawned++;
    }
    this.slotEmitAccum[slot] = Math.min(accum, preset.emitIntervalSec * 2);
    return slot;
  }

  step(
    rawDt: number,
    tallObstacles: readonly MapObstacleDef[],
    decals: StreamGroundDecalPool | null
  ): void {
    if (this.activeCount <= 0) return;
    const dt = Math.min(0.05, Math.max(0, Number.isFinite(rawDt) ? rawDt : 0));
    if (dt <= 0) return;
    const cap = this.nodesPerStream;
    const hasObs = tallObstacles.length > 0;

    for (let s = 0; s < this.maxSlots; s++) {
      if (this.slotActive[s] === 0) continue;
      const preset = STREAM_PRESETS[STREAM_PRESET_IDS[this.slotPresetCode[s]] ?? 'fire'];
      const dragFactor = Math.exp(-preset.drag * dt);
      const maxReach = this.slotMaxReach[s];
      const maxReachSq = maxReach * maxReach;
      const ignoresLos = this.slotIgnoresLos[s] === 1;

      this.slotIdleTimer[s] += dt;
      if (this.slotDecalCooldown[s] > 0) {
        this.slotDecalCooldown[s] = Math.max(0, this.slotDecalCooldown[s] - dt);
      }

      const base = s * cap;
      let liveNodes = 0;
      let headX = 0;
      let headY = 0;
      let oldestAgeFrac = -1;
      let hitWallOrEnd = false;

      for (let n = 0; n < cap; n++) {
        const nIdx = base + n;
        if (this.nodeActive[nIdx] === 0) continue;

        const nextAge = this.nodeAge[nIdx] + dt;
        const maxAge = this.nodeMaxAge[nIdx];
        if (nextAge >= maxAge) {
          this.nodeActive[nIdx] = 0;
          continue;
        }
        this.nodeAge[nIdx] = nextAge;

        // Retain original launch direction vector (only apply drag + gravity droop)
        // so swivelling turrets organically bend older nodes into an S-curve!
        const vx = this.nodeVx[nIdx] * dragFactor;
        const vy = this.nodeVy[nIdx] * dragFactor + preset.droopY * dt;
        let nx = this.nodeX[nIdx] + vx * dt;
        let ny = this.nodeY[nIdx] + vy * dt;

        // Clamp against maxReach from node origin
        const sx = this.nodeStartX[nIdx];
        const sy = this.nodeStartY[nIdx];
        const dx = nx - sx;
        const dy = ny - sy;
        const distSq = dx * dx + dy * dy;
        let clamped = false;
        if (distSq > maxReachSq) {
          const dist = Math.sqrt(distSq) || 1;
          nx = sx + (dx / dist) * maxReach;
          ny = sy + (dy / dist) * maxReach;
          clamped = true;
        }

        // Clip against tall LOS obstacles when tower respects LOS
        if (!ignoresLos && hasObs) {
          const prevX = this.nodeX[nIdx];
          const prevY = this.nodeY[nIdx];
          const stepDx = nx - prevX;
          const stepDy = ny - prevY;
          const stepLen = Math.hypot(stepDx, stepDy);
          if (stepLen > 0.25) {
            const clipped = clipRayToTallObstacles(
              prevX,
              prevY,
              stepDx / stepLen,
              stepDy / stepLen,
              stepLen,
              tallObstacles
            );
            if (clipped < stepLen - 0.1) {
              nx = prevX + (stepDx / stepLen) * clipped;
              ny = prevY + (stepDy / stepLen) * clipped;
              this.nodeVx[nIdx] = 0;
              this.nodeVy[nIdx] = 0;
              clamped = true;
            } else {
              this.nodeVx[nIdx] = vx;
              this.nodeVy[nIdx] = vy;
            }
          }
        } else {
          this.nodeVx[nIdx] = vx;
          this.nodeVy[nIdx] = vy;
        }

        this.nodeX[nIdx] = nx;
        this.nodeY[nIdx] = ny;
        liveNodes++;

        const ageFrac = nextAge / maxAge;
        if (ageFrac > oldestAgeFrac) {
          oldestAgeFrac = ageFrac;
          headX = nx;
          headY = ny;
          hitWallOrEnd = clamped;
        }
      }

      // Throttled ground decal painting where the active stream head meets the lane/wall
      if (
        decals &&
        liveNodes > 0 &&
        this.slotIdleTimer[s] < 0.25 &&
        this.slotDecalCooldown[s] <= 0 &&
        (oldestAgeFrac >= 0.68 || hitWallOrEnd)
      ) {
        decals.spawn({
          kind: preset.decalKind,
          x: headX,
          y: headY,
          radius: this.slotDecalRadius[s],
          lifetime: preset.decalLifetimeSec,
          sourceTowerInstanceId: this.slotTowerId[s],
        });
        this.slotDecalCooldown[s] = preset.decalSpawnIntervalSec;
      }

      if (liveNodes === 0 && this.slotIdleTimer[s] > 0.2) {
        this.slotActive[s] = 0;
        this.slotCount[s] = 0;
        this.activeCount = Math.max(0, this.activeCount - 1);
      }
    }
  }

  /** Helper returning the active node count across all slots (for unit tests & telemetry). */
  getTotalActiveNodes(): number {
    let total = 0;
    for (let i = 0; i < this.nodeActive.length; i++) {
      if (this.nodeActive[i] === 1) total++;
    }
    return total;
  }

  render(
    ctx: CanvasRenderingContext2D,
    time: number,
    isLightTheme = false,
    reducedMotion = false
  ): void {
    if (this.activeCount <= 0) return;
    const cap = this.nodesPerStream;
    const swayMult = reducedMotion ? 0.2 : 1.0;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let s = 0; s < this.maxSlots; s++) {
      if (this.slotActive[s] === 0) continue;
      const preset = STREAM_PRESETS[STREAM_PRESET_IDS[this.slotPresetCode[s]] ?? 'fire'];
      const colors = isLightTheme ? preset.lightColors : preset.darkColors;
      const head = this.slotHead[s];
      const base = s * cap;

      const glowStamp = getStreamStamp(
        preset.mode === 'aerosolMist' || preset.mode === 'frostVapor' ? 'mist' : 'glow',
        colors.mid
      );
      const sootStamp =
        preset.mode === 'ribbon' ? getStreamStamp('soot', colors.accent) : null;

      let hasPrev = false;
      let prevX = 0;
      let prevY = 0;
      let prevAgeFrac = 0;
      let prevSegId = 0;

      // Walk from newest (head) -> oldest so core draws tightly near nozzle and widens downstream
      for (let k = 0; k < cap; k++) {
        const ringIdx = (head - k + cap) % cap;
        const nIdx = base + ringIdx;
        if (this.nodeActive[nIdx] === 0) continue;

        const segId = this.nodeSegmentId[nIdx];
        const sameSeg = hasPrev && segId === prevSegId;
        const ageFrac = Math.min(1, this.nodeAge[nIdx] / Math.max(0.05, this.nodeMaxAge[nIdx]));
        const fade = ageFrac < 0.72 ? 1 : Math.max(0, (1 - ageFrac) / 0.28);
        const rawX = this.nodeX[nIdx];
        const rawY = this.nodeY[nIdx];
        const vx = this.nodeVx[nIdx];
        const vy = this.nodeVy[nIdx];
        const vLen = Math.hypot(vx, vy) || 1;
        const perpX = -vy / vLen;
        const perpY = vx / vLen;
        const sway =
          Math.sin(this.nodePhase[nIdx] - time * preset.swayFreq * 0.45) *
          preset.swayAmp *
          swayMult *
          Math.pow(ageFrac, 0.78);
        const x = rawX + perpX * sway;
        const y = rawY + perpY * sway;

        // Taper curve from nozzle -> mid-body -> bunched pooling head
        const baseW = this.nodeBaseW[nIdx];
        let segW: number;
        if (ageFrac < 0.45) {
          const t = ageFrac / 0.45;
          segW = baseW * (preset.baseWidthRatio + (preset.midWidthRatio - preset.baseWidthRatio) * t);
        } else {
          const t = (ageFrac - 0.45) / 0.55;
          segW =
            baseW *
            (preset.midWidthRatio +
              (preset.headWidthRatio - preset.midWidthRatio) * t * (1 + preset.headBunching * 0.3));
        }

        if (preset.mode === 'ribbon') {
          // PYRO FIRE RIBBON: outer soot/amber envelope -> bright fuel ribbon -> flickering yellow-white core
          if (sootStamp && ageFrac > 0.38 && k % 2 === 0) {
            const sr = segW * 0.85;
            ctx.globalAlpha = fade * (isLightTheme ? 0.32 : 0.38) * Math.min(1, (ageFrac - 0.38) * 2.2);
            ctx.drawImage(sootStamp, Math.floor(x - sr), Math.floor(y - sr), sr * 2, sr * 2);
          }
          if (sameSeg) {
            ctx.globalAlpha = fade * (isLightTheme ? 0.78 : 0.72);
            ctx.strokeStyle = ageFrac < 0.55 ? colors.mid : colors.outer;
            ctx.lineWidth = Math.max(2, segW);
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(x, y);
            ctx.stroke();

            if (ageFrac < 0.68) {
              ctx.globalAlpha = fade * (1 - ageFrac * 0.7) * 0.92;
              ctx.strokeStyle = colors.core;
              ctx.lineWidth = Math.max(1.2, segW * 0.42);
              ctx.beginPath();
              ctx.moveTo(prevX, prevY);
              ctx.lineTo(x, y);
              ctx.stroke();
            }
          }
          // Subtle ember sparks curling off the ribbon tail
          if (!reducedMotion && k % 4 === 1 && ageFrac > 0.3 && ageFrac < 0.9) {
            ctx.globalAlpha = fade * 0.82;
            ctx.fillStyle = colors.core;
            ctx.fillRect(
              Math.floor(x + perpX * (segW * 0.48)),
              Math.floor(y + perpY * (segW * 0.48)),
              2,
              2
            );
          }
        } else if (preset.mode === 'viscousJet') {
          // ACID JET (Base & Path A): chunkier olive-lime drooping stream + bright chartreuse core + droplets
          if (sameSeg) {
            ctx.globalAlpha = fade * (isLightTheme ? 0.76 : 0.7);
            ctx.strokeStyle = colors.outer;
            ctx.lineWidth = Math.max(2.6, segW * 1.05);
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(x, y);
            ctx.stroke();

            ctx.globalAlpha = fade * (isLightTheme ? 0.84 : 0.8);
            ctx.strokeStyle = colors.mid;
            ctx.lineWidth = Math.max(1.8, segW * 0.72);
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(x, y);
            ctx.stroke();

            if (ageFrac < 0.72) {
              ctx.globalAlpha = fade * 0.9;
              ctx.strokeStyle = colors.core;
              ctx.lineWidth = Math.max(1.1, segW * 0.34);
              ctx.beginPath();
              ctx.moveTo(prevX, prevY);
              ctx.lineTo(x, y);
              ctx.stroke();
            }
          }
          // Viscous head-bunching globs & satellite acid droplets
          if (k % 3 === 0 || ageFrac > 0.72) {
            const dr = Math.max(1.8, segW * (ageFrac > 0.72 ? 0.56 : 0.34));
            ctx.globalAlpha = fade * 0.76;
            ctx.fillStyle = ageFrac > 0.72 ? colors.mid : colors.accent;
            ctx.beginPath();
            ctx.arc(x + perpX * (k % 2 === 0 ? 1.5 : -1.5), y + perpY * (k % 2 === 0 ? 1.5 : -1.5), dr, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (preset.mode === 'aerosolMist') {
          // CAUSTIC MIST SPRAYER (Acid Path B): wide pressurized translucent chemical cone puffs
          const r = segW * 0.78;
          ctx.globalAlpha = fade * (isLightTheme ? 0.34 : 0.28);
          if (glowStamp) {
            ctx.drawImage(glowStamp, Math.floor(x - r), Math.floor(y - r), r * 2, r * 2);
          } else {
            ctx.fillStyle = colors.mid;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
          }
          if (sameSeg && ageFrac < 0.45) {
            ctx.globalAlpha = fade * (1 - ageFrac * 1.4) * 0.52;
            ctx.strokeStyle = colors.core;
            ctx.lineWidth = Math.max(1.2, segW * 0.28);
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(x, y);
            ctx.stroke();
          }
          if (k % 3 === 2) {
            ctx.globalAlpha = fade * 0.46;
            ctx.fillStyle = colors.accent;
            ctx.beginPath();
            ctx.arc(x + perpX * segW * 0.35, y + perpY * segW * 0.35, 1.4, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // FROST VAPOR (clean pale cyan-white drifting stream, zero soot)
          const r = segW * 0.72;
          ctx.globalAlpha = fade * (isLightTheme ? 0.36 : 0.32);
          if (glowStamp) {
            ctx.drawImage(glowStamp, Math.floor(x - r), Math.floor(y - r), r * 2, r * 2);
          }
          if (sameSeg && Math.abs(ageFrac - prevAgeFrac) < 0.4) {
            ctx.globalAlpha = fade * 0.58;
            ctx.strokeStyle = colors.core;
            ctx.lineWidth = Math.max(1.2, segW * 0.32);
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(x, y);
            ctx.stroke();
          }
        }

        prevX = x;
        prevY = y;
        prevAgeFrac = ageFrac;
        prevSegId = segId;
        hasPrev = true;
      }
    }

    ctx.restore();
  }
}
