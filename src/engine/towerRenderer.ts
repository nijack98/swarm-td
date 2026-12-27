import {
  ColourSetPalette,
  EffectSet,
  TrapRenderState,
  TurretLodTier,
  TurretRenderState,
  TurretSpritePack,
  TurretUpgradeVisualSpec,
  getEffectSet,
  markTurretSpritePackIdRegistered,
  resolveColourSetPalette,
} from '../config/cosmetics';
import {
  CanvasThemePalette,
  DEFAULT_THEME_ID,
  ResolvedCanvasThemeTokens,
  getThemePalette,
  resolveLiveCanvasThemePalette,
} from '../config/themes';
import { TOWER_BY_ID } from '../config/towers';
import {
  BarricadeBranchId,
  ColourSetId,
  EffectPackId,
  ThemeId,
  TowerArchetype,
  TowerTrackId,
  TowerTrackRanks,
  TurretSpritePackId,
} from '../config/types';
import { normalizeTrackRanks } from './towerTracks';

/**
 * Consistent top-left -> bottom-right global directional light vector
 * shared across turrets, placement pads, traps, and static terrain props.
 */
export const LIGHT_SHADOW_DX = 2.4;
export const LIGHT_SHADOW_DY = 3.0;

/**
 * Fixed hard hitbox bounds per tower (matches placement/collision footprintRadius).
 * Every visual evolution scales INWARD via density, layered armor, vents, and glow—
 * never clipping past neighboring placement circles.
 */
export const MAX_TOWER_FOOTPRINT_RADIUS: Readonly<Record<string, number>> = {
  vulcan: 16,
  pyro: 18,
  gunboat: 22,
  barricade: 18,
  cryo: 16,
  railgun: 20,
  mortar: 26,
  tesla: 18,
  acid: 18,
  radar: 18,
  flak: 20,
  marksman: 18,
  helios: 20,
  ripper: 18,
  torpedo_barge: 24,
  thumper: 20,
  emp: 18,
};

export function getMaxFootprintRadius(towerId: string): number {
  return (
    MAX_TOWER_FOOTPRINT_RADIUS[towerId] ??
    TOWER_BY_ID[towerId]?.footprintRadius ??
    18
  );
}

/**
 * Shared forward muzzle-tip distance (in world units from turret center along aim angle)
 * so projectile spawn points, Pyro flame cones, and muzzle flashes stay locked onto every
 * rendered barrel tip across all turrets. Returns 0 for omni-directional / non-barrel towers.
 */
export function getTowerMuzzleTipDist(
  archetype: TowerArchetype,
  footprintRadius: number
): number {
  switch (archetype) {
    case 'kinetic':
      return Math.min(footprintRadius - 1.5, 14.5);
    case 'flamethrower':
      return Math.min(footprintRadius - 2.5, 15.2);
    case 'gunboat':
      return Math.min(footprintRadius - 4.5, 17.2);
    case 'railgun':
      return Math.min(footprintRadius - 2.5, 17.5);
    case 'mortar':
      return Math.min(footprintRadius - 6.0, 19.8);
    case 'acid':
      return Math.min(footprintRadius - 3.0, 14.8);
    case 'flak':
      return Math.min(footprintRadius - 3.0, 17.0);
    case 'marksman':
      return Math.min(footprintRadius - 1.5, 16.5);
    case 'helios':
      return Math.min(footprintRadius - 3.0, 16.2);
    case 'ripper':
      return Math.min(footprintRadius - 3.0, 14.5);
    case 'torpedo_barge':
      return Math.min(footprintRadius - 4.5, 18.8);
    default:
      return 0;
  }
}

/**
 * Returns the maximum radial extent (in world units from tower center) of any drawn
 * geometry for the given archetype & evolution tier. Strictly <= maxFootprintRadius
 * across all archetypes, all 4 perk tiers (0..3), and maxed stat tiers.
 */
export function getTowerVisualBoundsRadius(
  archetype: TowerArchetype,
  perkRank: number,
  maxStatRank = 1
): number {
  const perk = Math.max(0, Math.min(3, Math.floor(perkRank)));
  const highStat = maxStatRank >= 4 ? 0.02 : 0;
  const maxR =
    archetype === 'kinetic'
      ? MAX_TOWER_FOOTPRINT_RADIUS.vulcan
      : archetype === 'flamethrower'
        ? MAX_TOWER_FOOTPRINT_RADIUS.pyro
        : archetype === 'gunboat'
          ? MAX_TOWER_FOOTPRINT_RADIUS.gunboat
          : archetype === 'cryo'
            ? MAX_TOWER_FOOTPRINT_RADIUS.cryo
            : archetype === 'railgun'
              ? MAX_TOWER_FOOTPRINT_RADIUS.railgun
              : archetype === 'mortar'
                ? MAX_TOWER_FOOTPRINT_RADIUS.mortar
                : archetype === 'tesla'
                  ? MAX_TOWER_FOOTPRINT_RADIUS.tesla
                  : archetype === 'acid'
                    ? MAX_TOWER_FOOTPRINT_RADIUS.acid
                    : archetype === 'radar'
                      ? MAX_TOWER_FOOTPRINT_RADIUS.radar
                      : archetype === 'flak'
                        ? MAX_TOWER_FOOTPRINT_RADIUS.flak
                        : archetype === 'marksman'
                          ? MAX_TOWER_FOOTPRINT_RADIUS.marksman
                          : archetype === 'helios'
                            ? MAX_TOWER_FOOTPRINT_RADIUS.helios
                            : archetype === 'ripper'
                              ? MAX_TOWER_FOOTPRINT_RADIUS.ripper
                              : archetype === 'torpedo_barge'
                                ? MAX_TOWER_FOOTPRINT_RADIUS.torpedo_barge
                                : archetype === 'thumper'
                                  ? MAX_TOWER_FOOTPRINT_RADIUS.thumper
                                  : archetype === 'emp'
                                    ? MAX_TOWER_FOOTPRINT_RADIUS.emp
                                    : MAX_TOWER_FOOTPRINT_RADIUS.barricade;

  const ratioByPerk =
    archetype === 'railgun' || archetype === 'marksman'
      ? [0.88, 0.91, 0.93, 0.95][perk]
      : archetype === 'gunboat' || archetype === 'torpedo_barge'
        ? [0.86, 0.89, 0.92, 0.94][perk]
        : archetype === 'mortar' || archetype === 'thumper'
          ? [0.84, 0.88, 0.91, 0.94][perk]
          : archetype === 'cryo' ||
              archetype === 'tesla' ||
              archetype === 'radar' ||
              archetype === 'emp'
            ? [0.82, 0.87, 0.91, 0.94][perk]
            : [0.84, 0.88, 0.91, 0.94][perk];

  return Math.min(
    maxR - 0.5,
    Number((maxR * Math.min(0.96, ratioByPerk + highStat)).toFixed(2))
  );
}

// =============================================================================
// VISUAL-ONLY TURRET RUNTIME STATE (BARREL HEAT, SPIN, CHARGE & VENTING)
// =============================================================================

export interface TurretVisualRuntime {
  barrelHeat: number;
  spinPhase: number;
  spinSpeed: number;
  chargeLevel: number;
  ventTimer: number;
}

export function createDefaultTurretVisualRuntime(): TurretVisualRuntime {
  return {
    barrelHeat: 0,
    spinPhase: 0,
    spinSpeed: 0,
    chargeLevel: 1,
    ventTimer: 0.22,
  };
}

/**
 * Pure visual state stepper for per-turret barrel heat climb/cooldown, rotary spin inertia,
 * capacitor charge pulses, and cooling vent wisp triggers. Zero gameplay DPS impact.
 */
export function stepTurretVisualState(
  runtime: TurretVisualRuntime,
  params: {
    archetype: TowerArchetype;
    dt: number;
    firedThisStep: boolean;
    firingContinuous: boolean;
    cooldown: number;
    fireInterval: number;
  }
): { emitVentWisp: boolean; isColdFrost: boolean } {
  const dt = Math.max(0, params.dt);
  const arch = params.archetype;
  const isColdFrost = arch === 'cryo';

  // 1. Barrel heat / cryo frost intensity climb & exponential cooldown (clamped 0..1)
  if (params.firedThisStep) {
    const heatImpulse =
      arch === 'kinetic' || arch === 'flak'
        ? 0.075
        : arch === 'railgun' ||
            arch === 'marksman' ||
            arch === 'mortar' ||
            arch === 'torpedo_barge' ||
            arch === 'thumper' ||
            arch === 'emp' ||
            arch === 'cryo'
          ? 0.26
          : 0.12;
    runtime.barrelHeat = Math.min(1, Math.max(0, runtime.barrelHeat + heatImpulse));
  } else if (params.firingContinuous) {
    runtime.barrelHeat = Math.min(1, Math.max(0, runtime.barrelHeat + 0.56 * dt));
  } else if (runtime.barrelHeat > 0 && dt > 0) {
    runtime.barrelHeat *= Math.exp(-dt * 0.82);
    if (runtime.barrelHeat < 0.002) {
      runtime.barrelHeat = 0;
    }
  }
  runtime.barrelHeat = Math.min(1, Math.max(0, runtime.barrelHeat));

  // 2. Rotary barrel / sawblade / cryo / coil / radar angular inertia
  const idleSpin =
    arch === 'ripper'
      ? 4.2
      : arch === 'cryo'
        ? 1.35
        : arch === 'radar'
          ? 1.9
          : arch === 'tesla' || arch === 'emp'
            ? 1.5
            : arch === 'gunboat'
              ? 2.2
              : 0;
  const activeSpin =
    arch === 'kinetic'
      ? 18.5
      : arch === 'flak'
        ? 13.0
        : arch === 'ripper'
          ? 16.0
          : arch === 'cryo'
            ? 4.2
            : idleSpin;
  const targetSpin =
    params.firedThisStep || params.firingContinuous || runtime.barrelHeat > 0.22
      ? Math.max(idleSpin, activeSpin * (0.45 + 0.55 * runtime.barrelHeat))
      : idleSpin;
  const accel = targetSpin > runtime.spinSpeed ? 9.5 : 3.2;
  runtime.spinSpeed += (targetSpin - runtime.spinSpeed) * Math.min(1, dt * accel);
  runtime.spinPhase = (runtime.spinPhase + runtime.spinSpeed * dt) % (Math.PI * 2);

  // 3. Capacitor / chamber charge progress (0 -> 1 between shots)
  if (params.firingContinuous) {
    runtime.chargeLevel = Math.min(1, 0.55 + runtime.barrelHeat * 0.45);
  } else if (params.fireInterval > 0.001) {
    const rawCharge = 1 - Math.min(1, Math.max(0, params.cooldown / params.fireInterval));
    runtime.chargeLevel = Math.min(1, Math.max(0, rawCharge));
  } else {
    runtime.chargeLevel = 1;
  }

  // 4. Subtle cooling-vent steam / frost mist wisp emission while cooling from high heat
  let emitVentWisp = false;
  if (
    !params.firedThisStep &&
    !params.firingContinuous &&
    runtime.barrelHeat >= 0.42 &&
    arch !== 'radar' &&
    arch !== 'barricade'
  ) {
    runtime.ventTimer -= dt;
    if (runtime.ventTimer <= 0) {
      runtime.ventTimer = 0.24;
      emitVentWisp = true;
    }
  } else {
    runtime.ventTimer = Math.min(runtime.ventTimer, 0.14);
  }

  return { emitVentWisp, isColdFrost };
}

// =============================================================================
// COLOUR & CACHED OFFSCREEN RADIAL GLOW HELPERS (ZERO ctx.shadowBlur!)
// =============================================================================

function parseHexRgb(color: string): [number, number, number] | null {
  const c = color.trim();
  if (!c.startsWith('#')) return null;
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
  return null;
}

export function lerpHexColor(a: string, b: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= 0.001) return a;
  if (clamped >= 0.999) return b;
  const ra = parseHexRgb(a);
  const rb = parseHexRgb(b);
  if (!ra || !rb) return clamped < 0.5 ? a : b;
  const r = Math.round(ra[0] + (rb[0] - ra[0]) * clamped);
  const g = Math.round(ra[1] + (rb[1] - ra[1]) * clamped);
  const bl = Math.round(ra[2] + (rb[2] - ra[2]) * clamped);
  return `rgb(${r}, ${g}, ${bl})`;
}

/**
 * Resolves barrel/emitter thermal tint along `heatCool -> heatMid -> heatHot`,
 * or sub-zero frost/ice shift (`#0284c7 -> #38bdf8 -> #f0f9ff`) for Cryo turrets.
 */
export function resolveBarrelHeatColor(
  archetype: TowerArchetype,
  barrelHeat: number,
  colourSet: ColourSetPalette
): string {
  const h = Math.max(0, Math.min(1, barrelHeat));
  if (archetype === 'cryo') {
    return h < 0.5
      ? lerpHexColor('#0284c7', '#38bdf8', h * 2)
      : lerpHexColor('#38bdf8', '#f0f9ff', (h - 0.5) * 2);
  }
  return h < 0.55
    ? lerpHexColor(colourSet.heatCool, colourSet.heatMid, h / 0.55)
    : lerpHexColor(colourSet.heatMid, colourSet.heatHot, (h - 0.55) / 0.45);
}

const MAX_GLOW_SPRITE_CACHE = 48;
const glowSpriteCache = new Map<string, HTMLCanvasElement>();

/**
 * Pre-baked 64x64 radial glow sprite replacing expensive per-frame `ctx.shadowBlur`.
 */
export function getCachedRadialGlowSprite(color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = color.trim();
  const hit = glowSpriteCache.get(key);
  if (hit) return hit;

  if (glowSpriteCache.size >= MAX_GLOW_SPRITE_CACHE) {
    const oldest = glowSpriteCache.keys().next().value;
    if (oldest !== undefined) glowSpriteCache.delete(oldest);
  }

  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (!g || typeof g.createRadialGradient !== 'function') return null;

  const rgb = parseHexRgb(key);
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  if (rgb) {
    grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.9)`);
    grad.addColorStop(0.42, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.36)`);
    grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
  } else {
    grad.addColorStop(0, key);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glowSpriteCache.set(key, c);
  return c;
}

export function drawSoftGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number
): void {
  if (alpha <= 0.01 || radius <= 0.5) return;
  const sprite = getCachedRadialGlowSprite(color);
  ctx.save();
  ctx.globalAlpha *= Math.min(1, alpha);
  if (sprite && typeof ctx.drawImage === 'function') {
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
  } else {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// =============================================================================
// OFFSCREEN STATIC 2.5D BASE-STAMP CACHE
// Keyed by (spritePackId, turretId, inRunTier, masteryTier, colourSetId, themeId, dprBucket)
// =============================================================================

export const MAX_BASE_STAMP_CACHE_ENTRIES = 192;

interface CachedBaseStamp {
  canvas: HTMLCanvasElement;
  halfWorldSpan: number;
  pixelScale: number;
}

const baseStampCache = new Map<string, CachedBaseStamp>();

export function buildTowerBaseStampCacheKey(params: {
  spritePackId: string;
  turretId: string;
  inRunTier: number;
  masteryTier?: number;
  colourSetId: string;
  themeId: string;
  dprBucket: number;
}): string {
  const mTier = params.masteryTier ?? 0;
  return `${params.spritePackId}|${params.turretId}|${params.inRunTier}|${mTier}|${params.colourSetId}|${params.themeId}|${params.dprBucket}`;
}

export function clearTowerStampCache(): void {
  baseStampCache.clear();
}

export function getTowerStampCacheStats(): {
  size: number;
  maxEntries: number;
  keys: string[];
} {
  return {
    size: baseStampCache.size,
    maxEntries: MAX_BASE_STAMP_CACHE_ENTRIES,
    keys: Array.from(baseStampCache.keys()),
  };
}

export function quantizeDprBucket(pixelScale: number): number {
  if (pixelScale <= 1.15) return 1;
  if (pixelScale <= 1.75) return 1.5;
  if (pixelScale <= 2.4) return 2;
  return 3;
}

export function computeMasteryTrimTier(masteryLevel: number): 0 | 1 | 2 | 3 {
  if (masteryLevel >= 18) return 3;
  if (masteryLevel >= 8) return 2;
  if (masteryLevel >= 2) return 1;
  return 0;
}

function getOrBakeStaticBaseStamp(
  pack: TurretSpritePack,
  params: {
    towerId: string;
    archetype: TowerArchetype;
    maxRadius: number;
    inRunTier: 0 | 1 | 2 | 3;
    masteryLevel: number;
    colourSetId: string;
    themeId: string;
    dprBucket: number;
    colourSet: ColourSetPalette;
    canvasTheme: CanvasThemePalette & ResolvedCanvasThemeTokens;
  }
): CachedBaseStamp | null {
  if (typeof document === 'undefined') return null;

  const masteryTier = computeMasteryTrimTier(params.masteryLevel);
  const key = buildTowerBaseStampCacheKey({
    spritePackId: pack.id,
    turretId: params.towerId,
    inRunTier: params.inRunTier,
    masteryTier,
    colourSetId: params.colourSetId,
    themeId: params.themeId,
    dprBucket: params.dprBucket,
  });

  const existing = baseStampCache.get(key);
  if (existing) {
    // Promote hit to most-recently-used slot in bounded LRU Map
    baseStampCache.delete(key);
    baseStampCache.set(key, existing);
    return existing;
  }

  if (baseStampCache.size >= MAX_BASE_STAMP_CACHE_ENTRIES) {
    const oldestKey = baseStampCache.keys().next().value;
    if (oldestKey !== undefined) {
      baseStampCache.delete(oldestKey);
    }
  }

  // Leave +5u margin around maxRadius so grounded SE contact shadow never clips
  const halfWorldSpan = params.maxRadius + 5;
  const pixelScale = Math.max(1, params.dprBucket * 1.5);
  const pxDim = Math.max(32, Math.ceil(halfWorldSpan * 2 * pixelScale));
  const c = document.createElement('canvas');
  c.width = pxDim;
  c.height = pxDim;
  const g = c.getContext('2d');
  if (!g) return null;

  g.save();
  g.translate(pxDim * 0.5, pxDim * 0.5);
  g.scale(pixelScale, pixelScale);
  pack.buildStaticBaseStamp(g, {
    towerId: params.towerId,
    archetype: params.archetype,
    maxRadius: params.maxRadius,
    inRunTier: params.inRunTier,
    masteryLevel: params.masteryLevel,
    colourSet: params.colourSet,
    canvasTheme: params.canvasTheme,
  });
  g.restore();

  const stamp: CachedBaseStamp = {
    canvas: c,
    halfWorldSpan: pxDim / (2 * pixelScale),
    pixelScale,
  };
  baseStampCache.set(key, stamp);
  return stamp;
}

// =============================================================================
// SHARED 2.5D MECHANICAL DRAWING PRIMITIVES
// =============================================================================

function traceOctagon(
  ctx: CanvasRenderingContext2D,
  r: number,
  chamferAngleOffset = Math.PI / 8
): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + chamferAngleOffset;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawRivet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  cs: ColourSetPalette
): void {
  ctx.fillStyle = cs.baseDark;
  ctx.beginPath();
  ctx.arc(x + 0.35, y + 0.45, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = cs.baseLight;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
}

function drawBeveledBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  fill: string,
  edgeStroke: string,
  highlightStroke: string,
  lineWidth = 1.15
): void {
  ctx.fillStyle = fill;
  ctx.strokeStyle = edgeStroke;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();

  // Top-left sunlit bevel glint
  ctx.strokeStyle = highlightStroke;
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(x + radius, y + h - radius);
  ctx.lineTo(x + radius * 0.5, y + radius * 0.5);
  ctx.lineTo(x + w - radius, y + radius * 0.5);
  ctx.stroke();
}

// =============================================================================
// STATIC 2.5D BASEPLATE BUILDER (CACHED OFFSCREEN)
// =============================================================================

function buildProceduralStaticBaseStamp(
  ctx: CanvasRenderingContext2D,
  state: Pick<
    TurretRenderState,
    | 'towerId'
    | 'archetype'
    | 'maxRadius'
    | 'inRunTier'
    | 'masteryLevel'
    | 'colourSet'
    | 'canvasTheme'
  >,
  isCarbonOps: boolean
): void {
  const { archetype, maxRadius, inRunTier, masteryLevel, colourSet: cs } = state;
  const baseR = Math.max(10, maxRadius - 0.85);
  const masteryTier = computeMasteryTrimTier(masteryLevel);
  const isNaval = archetype === 'gunboat' || archetype === 'torpedo_barge';

  ctx.save();

  // 1. Grounded top-left -> bottom-right soft contact shadow
  ctx.save();
  ctx.translate(LIGHT_SHADOW_DX, LIGHT_SHADOW_DY);
  ctx.fillStyle = cs.shadow;
  ctx.beginPath();
  ctx.arc(0, 0, baseR + 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (isNaval) {
    // Hydrodynamic naval cradle ring / wake collar on water tiles
    ctx.fillStyle = isCarbonOps ? '#0a1929' : cs.baseDark;
    ctx.strokeStyle = cs.trimSecondary;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(0, 0, baseR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = cs.baseLight;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, baseR - 2.2, Math.PI * 0.8, Math.PI * 1.75);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 2. Outer beveled octagonal/circular armored mounting plinth
  const useOctagon =
    archetype === 'railgun' ||
    archetype === 'tesla' ||
    archetype === 'radar' ||
    archetype === 'flak' ||
    archetype === 'thumper' ||
    archetype === 'emp' ||
    inRunTier >= 2;

  ctx.fillStyle = isCarbonOps ? '#111827' : cs.base;
  ctx.strokeStyle = cs.metalEdge;
  ctx.lineWidth = 1.5;
  if (useOctagon) {
    traceOctagon(ctx, baseR);
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, baseR, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();

  // 3. Directional 2.5D top-left sunlit rim & bottom-right shaded bevel
  ctx.strokeStyle = isCarbonOps ? 'rgba(148, 163, 184, 0.38)' : cs.baseLight;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, baseR - 1.2, Math.PI * 0.82, Math.PI * 1.82);
  ctx.stroke();

  ctx.strokeStyle = cs.baseDark;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, baseR - 1.2, -Math.PI * 0.18, Math.PI * 0.82);
  ctx.stroke();

  // Optional Stealth Carbon weave hatch inside plinth
  if (isCarbonOps) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, baseR - 1.8, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let gx = -baseR * 1.6; gx <= baseR * 1.6; gx += 4.2) {
      ctx.moveTo(gx - baseR, -baseR);
      ctx.lineTo(gx + baseR, baseR);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 4. Tier-evolved outer armor skirt flanges (inRunTier 1..3)
  if (inRunTier >= 1) {
    const skirtCount = inRunTier >= 3 ? 4 : 2;
    ctx.fillStyle = isCarbonOps ? '#1e293b' : cs.plate;
    ctx.strokeStyle = inRunTier >= 3 ? cs.trimPrimary : cs.metalEdge;
    ctx.lineWidth = 1;
    for (let s = 0; s < skirtCount; s++) {
      const a = (s / skirtCount) * Math.PI * 2 + Math.PI * 0.25;
      ctx.beginPath();
      ctx.arc(0, 0, baseR - 0.6, a - 0.34, a + 0.34);
      ctx.arc(0, 0, baseR - 3.1, a + 0.34, a - 0.34, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // 5. Recessed turret traverse raceway ring
  const ringR = Math.max(5.5, baseR - 3.4);
  ctx.fillStyle = isCarbonOps ? '#090d16' : cs.baseDark;
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle =
    inRunTier >= 3
      ? cs.trimPrimary
      : inRunTier >= 2
        ? cs.trimSecondary
        : cs.metal;
  ctx.lineWidth = inRunTier >= 2 ? 1.35 : 1.0;
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  // 6. Four grounded perimeter anchor rivets
  const rivetR = baseR - 2.1;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    drawRivet(ctx, Math.cos(a) * rivetR, Math.sin(a) * rivetR, 1.05, cs);
  }

  // 7. Subtle Armoury permanent mastery trim accent along bottom bezel arc
  if (masteryTier > 0) {
    ctx.strokeStyle = isCarbonOps ? '#22d3ee' : '#fbbf24';
    ctx.lineWidth = masteryTier >= 3 ? 1.7 : 1.25;
    const span = 0.22 + masteryTier * 0.14;
    ctx.beginPath();
    ctx.arc(0, 0, baseR - 0.5, Math.PI * 0.5 - span, Math.PI * 0.5 + span);
    ctx.stroke();
  }

  ctx.restore();
}

// =============================================================================
// DYNAMIC ARTICULATED 2.5D TURRET RIGS (ALL 16 LIVE COMBAT/SUPPORT TURRETS)
// =============================================================================

function computeDefaultUpgradeVisuals(
  _towerId: string,
  inRunTier: 0 | 1 | 2 | 3,
  masteryLevel: number,
  trackRanks?: TowerTrackRanks
): TurretUpgradeVisualSpec {
  const highStats =
    (trackRanks?.damage ?? 1) >= 4 ||
    (trackRanks?.fireRate ?? 1) >= 4 ||
    (trackRanks?.coreStat ?? 1) >= 4;
  return {
    armorPlateCount: inRunTier,
    barrelCountBonus: inRunTier >= 2 ? 1 : 0,
    hasSidePods: inRunTier >= 1,
    hasHeatSinkFins: inRunTier >= 2 || highStats,
    hasRecoilBraces: inRunTier >= 2,
    emissiveIntensity: 0.3 + inRunTier * 0.22 + (highStats ? 0.08 : 0),
    masteryTrimTier: computeMasteryTrimTier(masteryLevel),
  };
}

function drawProceduralDynamicTurret(
  ctx: CanvasRenderingContext2D,
  state: TurretRenderState,
  isCarbonOps: boolean
): void {
  const {
    archetype,
    maxRadius: u,
    angle,
    recoil,
    spinPhase,
    chargeLevel,
    barrelHeat,
    inRunTier: perk,
    trackRanks,
    lod,
    time: t,
    colourSet: cs,
  } = state;
  const highDetail = lod === 'high';
  const highDmg = trackRanks.damage >= 4;
  const highRate = trackRanks.fireRate >= 4;
  const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
  const heatColor = resolveBarrelHeatColor(archetype, barrelHeat, cs);
  const hullPlate = isCarbonOps ? '#1e293b' : cs.plate;
  const hullDark = isCarbonOps ? '#0f172a' : cs.baseDark;
  const trimA = isCarbonOps ? '#22d3ee' : cs.trimPrimary;
  const trimB = isCarbonOps ? '#a78bfa' : cs.trimSecondary;

  // Hard circular clip strictly inside maxFootprintRadius so moving parts NEVER overflow hitbox
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, u - 0.35, 0, Math.PI * 2);
  ctx.clip();

  // Unrotated tier pips along bottom rim for instant tier readability at any rotation
  const totalUpgrades =
    trackRanks.damage - 1 + (trackRanks.fireRate - 1) + (trackRanks.coreStat - 1) + perk;
  if (state.alpha >= 0.92 && (perk > 0 || totalUpgrades > 0)) {
    const pipCount = Math.min(
      3,
      Math.max(perk, totalUpgrades >= 6 ? 2 : totalUpgrades >= 2 ? 1 : 0)
    );
    const baseR = Math.max(10, u - 0.85);
    for (let i = 0; i < pipCount; i++) {
      const px = (i - (pipCount - 1) * 0.5) * 4.6;
      ctx.fillStyle = i < perk ? (isCarbonOps ? '#22d3ee' : '#fbbf24') : trimB;
      ctx.beginPath();
      ctx.arc(px, baseR - 2.4, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.rotate(angle);
  const kick = -recoil * Math.min(2.8, u * 0.15);

  // Turret head drop shadow onto baseplate (consistent light vector rotated into local turret space)
  if (highDetail) {
    const cosA = Math.cos(-angle);
    const sinA = Math.sin(-angle);
    const lx = LIGHT_SHADOW_DX * 0.55 * cosA - LIGHT_SHADOW_DY * 0.55 * sinA;
    const ly = LIGHT_SHADOW_DX * 0.55 * sinA + LIGHT_SHADOW_DY * 0.55 * cosA;
    ctx.fillStyle = cs.shadow;
    ctx.beginPath();
    ctx.arc(lx, ly, u * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stealth Carbon twin shoulder fins
  if (isCarbonOps && highDetail) {
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(-u * 0.44, -u * 0.62);
    ctx.lineTo(-u * 0.16, -u * 0.7);
    ctx.moveTo(-u * 0.44, u * 0.62);
    ctx.lineTo(-u * 0.16, u * 0.7);
    ctx.stroke();
  }

  // =========================================================================
  // 1. VULCAN (kinetic, r=16): 2.5D Orbiting Rotary Barrel Cluster + Ammo Belt Drums
  // =========================================================================
  if (archetype === 'kinetic') {
    const barrelLen = u * (0.76 + perk * 0.04);
    const barrelCount = perk >= 2 ? 4 : 3;
    const clusterRadius = perk >= 2 ? 3.5 : 2.3;

    // Side ammo-belt feed pods (Perk 1+ dual drums with rotating feed rollers)
    if (perk >= 1 || highDetail) {
      const drumW = u * 0.5;
      const drumH = perk >= 2 ? 4.3 : 3.4;
      const drumY = perk >= 1 ? u * 0.66 : u * 0.44;
      drawBeveledBox(ctx, -u * 0.5, drumY - drumH, drumW, drumH, 1.8, trimA, cs.metalEdge, cs.baseLight);
      if (perk >= 1) {
        drawBeveledBox(ctx, -u * 0.5, -drumY, drumW, drumH, 1.8, trimA, cs.metalEdge, cs.baseLight);
      }
      if (highDetail) {
        // Animated brass belt links feeding into breech
        const beltShift = ((spinPhase / (Math.PI * 2)) * 3) % 1;
        ctx.fillStyle = '#fbbf24';
        for (let b = 0; b < 2; b++) {
          const by = drumY - drumH - 1.6 + b * 0.9 + beltShift * 0.8;
          ctx.fillRect(-u * 0.28, by, 3.2, 0.9);
          if (perk >= 1) ctx.fillRect(-u * 0.28, -by - 0.9, 3.2, 0.9);
        }
      }
    }

    // 2.5D depth-sorted orbiting Gatling barrels
    if (highDetail) {
      const order: { y: number; z: number }[] = [];
      for (let b = 0; b < barrelCount; b++) {
        const phi = spinPhase + (b / barrelCount) * Math.PI * 2;
        order.push({ y: Math.sin(phi) * clusterRadius, z: Math.cos(phi) });
      }
      order.sort((a, b) => a.z - b.z);
      for (const bar of order) {
        const shade = bar.z > 0.15 ? cs.baseLight : bar.z < -0.2 ? hullDark : cs.metal;
        const tipTint = barrelHeat > 0.12 ? lerpHexColor(shade, heatColor, barrelHeat * 0.8) : shade;
        ctx.fillStyle = tipTint;
        ctx.fillRect(1.5 + kick, bar.y - 1.05, barrelLen, 2.1);
      }
    } else {
      ctx.fillStyle = barrelHeat > 0.15 ? heatColor : cs.metal;
      ctx.fillRect(1.5 + kick, -3.2, barrelLen, 6.4);
    }

    // Rotating front muzzle clamp ring & shroud
    if (perk >= 2) {
      drawBeveledBox(ctx, u * 0.15 + kick, -5.8, u * 0.54, 11.6, 2, hullPlate, cs.metalEdge, cs.baseLight);
      if (highDetail) {
        // Glowing thermal vent louvers along shroud
        ctx.fillStyle =
          barrelHeat > 0.15 || perk >= 3
            ? heatColor
            : hullDark;
        for (let v = 0; v < 3; v++) {
          const vx = u * 0.23 + v * 2.5 + kick;
          ctx.fillRect(vx, -4.1, 1.4, 2.5);
          ctx.fillRect(vx, 1.6, 1.4, 2.5);
        }
      }
    }
    ctx.fillStyle = highDmg || perk >= 3 ? trimA : hullDark;
    ctx.fillRect(barrelLen - 1.2 + kick, -clusterRadius - 1.4, 2.5, (clusterRadius + 1.4) * 2);

    // Beveled armored breech carapace
    drawBeveledBox(
      ctx,
      -u * 0.52,
      -u * 0.45,
      u * 0.86,
      u * 0.9,
      3,
      hullPlate,
      cs.metalEdge,
      cs.baseLight,
      1.3
    );
    // Accent command stripe + top bolt hatch
    ctx.fillStyle = trimA;
    ctx.fillRect(-u * 0.36, -u * 0.3, u * 0.46, u * 0.6);
    ctx.fillStyle = highRate ? '#34d399' : trimB;
    ctx.fillRect(-u * 0.22, -1.8, u * 0.22, 3.6);

  // =========================================================================
  // 2. PYRO (flamethrower, r=18): Pressurized Fuel Tanks + Blast Shield + Pilot Igniter
  // =========================================================================
  } else if (archetype === 'flamethrower') {
    const tankPositions =
      perk >= 2
        ? [
            [-9.2, -5.2],
            [-9.2, 5.2],
            [-3.8, -7.8],
            [-3.8, 7.8],
          ]
        : [
            [-5.6, -6.6],
            [-5.6, 6.6],
          ];
    // Pressurized fuel canisters with liquid sight-glass highlight
    for (const [tx, ty] of tankPositions) {
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = cs.metalEdge;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(tx, ty, perk >= 2 ? 3.7 : 4.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (highDetail) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(tx - 0.8, ty - 0.8, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Dual hydraulic recoil/feed pipes + ribbed thermal nozzle
    const nozW = u * (0.72 + perk * 0.03);
    const nozH = 6.6 + perk * 1.2;
    drawBeveledBox(
      ctx,
      2 + kick,
      -nozH * 0.5,
      nozW,
      nozH,
      2,
      barrelHeat > 0.2 ? lerpHexColor(cs.metal, heatColor, barrelHeat * 0.75) : cs.metal,
      cs.metalEdge,
      cs.baseLight
    );
    // Curved forward blast shield
    if (perk >= 1) {
      ctx.strokeStyle = trimA;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(1.5, 0, u * 0.54, -0.78, 0.78);
      ctx.stroke();
    }
    // Flickering pilot-flame igniter tip
    const pilotGlow = Math.max(barrelHeat, perk >= 3 ? 0.65 + pulse * 0.35 : 0.35);
    ctx.fillStyle = lerpHexColor('#fb923c', '#fef9c3', pilotGlow);
    ctx.beginPath();
    ctx.arc(nozW + 1.4 + kick, 0, 2.0 + pilotGlow * 1.1, 0, Math.PI * 2);
    ctx.fill();

    // Central armored manifold with hazard stripes
    drawBeveledBox(ctx, -6.5, -5.5, 11.8, 11.0, 2.5, hullPlate, cs.metalEdge, cs.baseLight, 1.25);
    ctx.fillStyle = trimA;
    ctx.fillRect(-4.8, -4.1, 2.2, 8.2);
    ctx.fillRect(-0.8, -4.1, 2.2, 8.2);

  // =========================================================================
  // 3. CRYO (cryo, r=16): Counter-Rotating Cryogenic Rotors + Sub-Zero Frost Glow
  // =========================================================================
  } else if (archetype === 'cryo') {
    const finCount = 6 + (perk >= 3 ? 2 : 0);
    // Sub-zero frost aura inside footprint when chilled
    if (barrelHeat > 0.1 || perk >= 2) {
      drawSoftGlow(ctx, 0, 0, u * 0.88, '#38bdf8', 0.22 + barrelHeat * 0.42);
    }

    // Outer rotating frost-blade rotor
    ctx.strokeStyle = heatColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, u * 0.7, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = lerpHexColor('#0284c7', '#bae6fd', barrelHeat * 0.7);
    ctx.strokeStyle = cs.metalEdge;
    ctx.lineWidth = 0.95;
    for (let k = 0; k < finCount; k++) {
      const a = spinPhase + (k / finCount) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(u * 0.42, -2.0);
      ctx.lineTo(u * (0.82 + perk * 0.03), 0);
      ctx.lineTo(u * 0.42, 2.0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Counter-rotating inner hexagonal liquid-nitrogen manifold
    ctx.save();
    ctx.rotate(-spinPhase * 1.35);
    ctx.fillStyle = hullPlate;
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const rr = u * 0.46;
      if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Pulsing crystalline sub-zero core
    ctx.fillStyle = lerpHexColor('#bae6fd', '#ffffff', Math.max(chargeLevel, barrelHeat));
    ctx.beginPath();
    ctx.arc(0, 0, 3.3 + chargeLevel * 0.9, 0, Math.PI * 2);
    ctx.fill();

  // =========================================================================
  // 4. RAILGUN (railgun, r=20): Sliding Dual Accelerator Rails + Sequential Coil Charge
  // =========================================================================
  } else if (archetype === 'railgun') {
    const railLen = u * (0.82 + perk * 0.03);
    const railSlide = kick * 1.25;

    // Winged side capacitor banks (Perk 1+)
    if (perk >= 1) {
      drawBeveledBox(ctx, -u * 0.56, -u * 0.64, u * 0.6, 4.0, 1.8, hullPlate, cs.metalEdge, cs.baseLight);
      drawBeveledBox(ctx, -u * 0.56, u * 0.64 - 4.0, u * 0.6, 4.0, 1.8, hullPlate, cs.metalEdge, cs.baseLight);
    }

    // Glowing electromagnetic plasma channel scaling with chargeLevel + barrelHeat
    const plasmaAlpha = 0.28 + chargeLevel * 0.55;
    ctx.fillStyle = trimA;
    ctx.globalAlpha *= plasmaAlpha;
    ctx.fillRect(0 + railSlide, -2.0, railLen - 1.2, 4.0);
    ctx.globalAlpha /= plasmaAlpha;

    // Precision sliding upper & lower accelerator rails
    const railFill = barrelHeat > 0.2 ? lerpHexColor(cs.baseLight, heatColor, barrelHeat * 0.65) : cs.baseLight;
    drawBeveledBox(ctx, -1 + railSlide, -5.2, railLen, 2.5, 0.8, railFill, cs.metalEdge, '#ffffff', 1);
    drawBeveledBox(ctx, -1 + railSlide, 2.7, railLen, 2.5, 0.8, railFill, cs.metalEdge, '#ffffff', 1);

    // Sequential charging magnetic coil ribs along barrel
    if (highDetail) {
      const coilCount = 3 + (perk >= 2 ? 1 : 0);
      for (let c = 0; c < coilCount; c++) {
        const lit = chargeLevel >= (c + 1) / (coilCount + 0.2);
        ctx.fillStyle = lit ? (perk >= 3 ? '#fde047' : trimB) : cs.metal;
        ctx.fillRect(2.4 + c * 3.8 + railSlide, -5.9, 1.8, 11.8);
      }
    }

    // Armored breech housing + pulsing rear capacitor core
    drawBeveledBox(ctx, -u * 0.68, -6.8, u * 0.74, 13.6, 2.8, hullPlate, cs.metalEdge, cs.baseLight, 1.4);
    ctx.fillStyle = lerpHexColor(trimA, '#ffffff', chargeLevel * 0.75);
    ctx.beginPath();
    ctx.arc(-u * 0.34, 0, 2.8 + chargeLevel * 0.9, 0, Math.PI * 2);
    ctx.fill();

  // =========================================================================
  // 5. MORTAR (mortar, r=26): 2.5D Recessed Pit + Stabilizer Jacks + Elevation Pistons
  // =========================================================================
  } else if (archetype === 'mortar') {
    // Deployable radial hydraulic stabilizer jacks (Perk 2+)
    if (perk >= 2 && highDetail) {
      const jackAngles = [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.75, -Math.PI * 0.25];
      for (const ja of jackAngles) {
        ctx.save();
        ctx.rotate(ja);
        ctx.fillStyle = cs.metal;
        ctx.fillRect(u * 0.44, -2.0, u * 0.38, 4.0);
        drawBeveledBox(ctx, u * 0.74, -3.4, 3.6, 6.8, 1.2, trimA, cs.metalEdge, cs.baseLight, 1);
        ctx.restore();
      }
    }

    // Rear composite blast berm blocks (Perk 1+)
    if (perk >= 1 && highDetail) {
      for (let b = -2; b <= 2; b++) {
        const ba = Math.PI + b * 0.42;
        ctx.save();
        ctx.translate(Math.cos(ba) * u * 0.66, Math.sin(ba) * u * 0.66);
        ctx.rotate(ba + Math.PI * 0.5);
        drawBeveledBox(ctx, -4.4, -2.4, 8.8, 4.8, 2, hullPlate, cs.metalEdge, cs.baseLight, 1);
        ctx.restore();
      }
    }

    // Recessed artillery turntable pit
    ctx.fillStyle = hullDark;
    ctx.strokeStyle = trimA;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, u * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Heavy breech cradle + hydraulic elevation pistons
    drawBeveledBox(ctx, -u * 0.38, -9.2, 11.5, 18.4, 2.8, hullPlate, cs.metalEdge, cs.baseLight, 1.3);
    const tubeFill = barrelHeat > 0.18 ? lerpHexColor(trimA, heatColor, barrelHeat * 0.65) : trimA;
    if (perk >= 2) {
      // Twin siege howitzer tubes
      drawBeveledBox(ctx, -1 + kick * 1.3, -8.2, u * 0.76, 6.6, 2, tubeFill, cs.metalEdge, cs.baseLight);
      drawBeveledBox(ctx, -1 + kick * 1.3, 1.6, u * 0.76, 6.6, 2, tubeFill, cs.metalEdge, cs.baseLight);
      ctx.fillStyle = hullDark;
      ctx.beginPath();
      ctx.arc(u * 0.66 + kick * 1.3, -4.9, 2.6, 0, Math.PI * 2);
      ctx.arc(u * 0.66 + kick * 1.3, 4.9, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Single heavy howitzer tube + recoil collar
      drawBeveledBox(ctx, -1 + kick * 1.3, -5.6, u * 0.74, 11.2, 2.5, tubeFill, cs.metalEdge, cs.baseLight);
      ctx.fillStyle = cs.metal;
      ctx.fillRect(u * 0.28 + kick * 1.3, -6.5, 3.8, 13.0);
      ctx.fillStyle = hullDark;
      ctx.beginPath();
      ctx.arc(u * 0.64 + kick * 1.3, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (perk >= 3 && highDetail) {
      // Laser rangefinder pod
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(-u * 0.16, 0, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

  // =========================================================================
  // 6. GUNBOAT (gunboat, r=22): 2.5D Naval Corvette Hull + Spinning Radar + Deck Battery
  // =========================================================================
  } else if (archetype === 'gunboat') {
    // Beveled 2.5D corvette hull
    ctx.fillStyle = hullPlate;
    ctx.strokeStyle = cs.metalEdge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(u * 0.86, 0);
    ctx.lineTo(u * 0.28, -u * 0.48);
    ctx.lineTo(-u * 0.66, -u * 0.44);
    ctx.lineTo(-u * 0.78, 0);
    ctx.lineTo(-u * 0.66, u * 0.44);
    ctx.lineTo(u * 0.28, u * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Port/bow sunlit chine highlight + armored prow chevron
    ctx.strokeStyle = trimA;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(-u * 0.64, -u * 0.4);
    ctx.lineTo(u * 0.26, -u * 0.44);
    ctx.lineTo(u * 0.82, 0);
    ctx.stroke();

    if (perk >= 2) {
      ctx.fillStyle = perk >= 3 ? '#fbbf24' : trimA;
      ctx.beginPath();
      ctx.moveTo(u * 0.86, 0);
      ctx.lineTo(u * 0.44, -u * 0.34);
      ctx.lineTo(u * 0.32, -u * 0.26);
      ctx.lineTo(u * 0.62, 0);
      ctx.lineTo(u * 0.32, u * 0.26);
      ctx.lineTo(u * 0.44, u * 0.34);
      ctx.closePath();
      ctx.fill();
    }

    // Recoiling naval deck barrels
    ctx.fillStyle = barrelHeat > 0.18 ? heatColor : cs.baseLight;
    if (perk >= 2) {
      ctx.fillRect(1 + kick, -5.4, u * 0.7, 2.2);
      ctx.fillRect(2 + kick, -1.2, u * 0.74, 2.4);
      ctx.fillRect(1 + kick, 3.2, u * 0.7, 2.2);
    } else {
      ctx.fillRect(2 + kick, -4.1, u * 0.66, 2.7);
      ctx.fillRect(2 + kick, 1.4, u * 0.66, 2.7);
    }

    // Armored bridge superstructure + gun cupola
    drawBeveledBox(ctx, -u * 0.4, -u * 0.3, u * 0.5, u * 0.6, 2.2, hullDark, trimA, cs.baseLight, 1.1);
    ctx.fillStyle = trimA;
    ctx.strokeStyle = cs.metalEdge;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(u * 0.08, 0, 5.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Independently spinning mast radar bar
    if (highDetail) {
      ctx.save();
      ctx.translate(-u * 0.16, 0);
      ctx.rotate(spinPhase);
      ctx.strokeStyle = perk >= 3 ? '#fde047' : '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4.5, 0);
      ctx.lineTo(4.5, 0);
      ctx.stroke();
      ctx.restore();
    }

  // =========================================================================
  // 7. TESLA (tesla, r=18): Copper/Titanium Stator Rings + Rotating Arc Rotor + Capacitors
  // =========================================================================
  } else if (archetype === 'tesla') {
    const r = u * 0.84;
    // Copper/electric concentric stator rings
    ctx.strokeStyle = trimA;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating tri-spoke commutator rotor
    if (highDetail) {
      ctx.save();
      ctx.rotate(spinPhase);
      ctx.strokeStyle = trimB;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Peripheral high-voltage capacitor nodes pulsing with chargeLevel
    const capCount = perk >= 3 ? 4 : perk >= 1 ? 3 : 2;
    for (let i = 0; i < capCount; i++) {
      const a = (i / capCount) * Math.PI * 2;
      const cx = Math.cos(a) * r * 0.76;
      const cy = Math.sin(a) * r * 0.76;
      ctx.fillStyle = lerpHexColor(trimA, '#ffffff', chargeLevel * 0.8);
      ctx.strokeStyle = cs.metalEdge;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Elevated plasma discharge sphere
    drawSoftGlow(ctx, 0, 0, r * 0.72, trimA, 0.25 + chargeLevel * 0.45);
    ctx.fillStyle = trimB;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-0.7, -0.7, r * 0.16, 0, Math.PI * 2);
    ctx.fill();

  // =========================================================================
  // 8. ACID SPITTER (acid, r=18): Pressurized Glass Bio-Vats + Peristaltic Pistons + Nozzle
  // =========================================================================
  } else if (archetype === 'acid') {
    const r = u * 0.86;
    // Twin pressurized glass chemical vats with sloshing caustic level
    for (const side of [-1, 1]) {
      const vx = -r * 0.3;
      const vy = side * r * 0.48;
      const vr = r * 0.31;
      ctx.fillStyle = '#365314';
      ctx.strokeStyle = cs.metalEdge;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(vx, vy, vr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Glowing caustic liquid + glass meniscus glint
      ctx.fillStyle = '#a3e635';
      ctx.beginPath();
      ctx.arc(vx + 0.4, vy + 0.4, vr * (0.58 + 0.2 * chargeLevel), 0, Math.PI * 2);
      ctx.fill();
      if (highDetail) {
        ctx.fillStyle = '#f7fee7';
        ctx.beginPath();
        ctx.arc(vx - vr * 0.32, vy - vr * 0.32, vr * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Oscillating pump pistons + wide recoiling corrosion sprayer nozzle
    const pumpShift = Math.sin(t * 7.5) * (0.6 + barrelHeat * 1.1);
    if (highDetail) {
      ctx.fillStyle = cs.metal;
      ctx.fillRect(-2 + pumpShift, -5.8, 5.5, 2.0);
      ctx.fillRect(-2 - pumpShift, 3.8, 5.5, 2.0);
    }
    drawBeveledBox(
      ctx,
      1 + kick,
      -4.4,
      r * 0.9,
      8.8,
      2.4,
      barrelHeat > 0.2 ? lerpHexColor('#84cc16', '#ecfccb', barrelHeat * 0.65) : '#84cc16',
      cs.metalEdge,
      '#ecfccb'
    );
    // Central pressurized dome
    ctx.fillStyle = hullPlate;
    ctx.strokeStyle = '#a3e635';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(-1.5, 0, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d9f99d';
    ctx.beginPath();
    ctx.arc(-1.5, 0, r * 0.19, 0, Math.PI * 2);
    ctx.fill();

  // =========================================================================
  // 9. RADAR (radar, r=18): Sweeping Parabolic Dish + Feedhorn Boom + Uplink Ring
  // =========================================================================
  } else if (archetype === 'radar') {
    const r = u * 0.86;
    // Holographic range calibration ring
    ctx.strokeStyle = trimA;
    ctx.globalAlpha *= 0.55;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha /= 0.55;

    // Rotating parabolic reflector dish (uses spinPhase when idle so dish visibly sweeps!)
    ctx.save();
    if (spinPhase !== 0) {
      ctx.rotate(spinPhase * 0.65);
    }
    // Curved 2.5D reflector dish + back brace
    ctx.strokeStyle = cs.metalEdge;
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.arc(-r * 0.14, 0, r * 0.54, -Math.PI * 0.44, Math.PI * 0.44);
    ctx.stroke();

    ctx.strokeStyle = perk >= 3 ? '#fbbf24' : cs.baseLight;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-r * 0.14, 0, r * 0.54, -Math.PI * 0.44, Math.PI * 0.44);
    ctx.stroke();

    if (perk >= 2) {
      ctx.strokeStyle = trimA;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(r * 0.12, 0, r * 0.38, Math.PI * 0.64, Math.PI * 1.36);
      ctx.stroke();
    }

    // Feedhorn boom & blinking transceiver tip
    ctx.strokeStyle = cs.metal;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-r * 0.1, 0);
    ctx.lineTo(r * 0.68, 0);
    ctx.stroke();

    ctx.fillStyle = pulse > 0.45 ? '#5eead4' : trimA;
    ctx.beginPath();
    ctx.arc(r * 0.68, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Central pedestal hub
    ctx.fillStyle = hullPlate;
    ctx.strokeStyle = trimA;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

  // =========================================================================
  // 10. FLAK (flak, r=20): Sloped Gunshield Casemate + Alternating Triple Shredder Barrels
  // =========================================================================
  } else if (archetype === 'flak') {
    const r = u * 0.88;
    // Alternating cyclic recoil across all 3 autocannon barrels
    const k0 = kick * (0.6 + 0.4 * Math.sin(spinPhase));
    const k1 = kick * (0.6 + 0.4 * Math.sin(spinPhase + 2.09));
    const k2 = kick * (0.6 + 0.4 * Math.sin(spinPhase + 4.18));
    const bFill = barrelHeat > 0.18 ? lerpHexColor(cs.baseLight, heatColor, barrelHeat * 0.8) : cs.baseLight;

    drawBeveledBox(ctx, r * 0.08 + k0, -6.4, r * 0.84, 3.0, 0.8, bFill, cs.metalEdge, '#ffffff', 0.95);
    drawBeveledBox(ctx, r * 0.15 + k1, -1.5, r * 0.8, 3.0, 0.8, bFill, cs.metalEdge, '#ffffff', 0.95);
    drawBeveledBox(ctx, r * 0.08 + k2, 3.4, r * 0.84, 3.0, 0.8, bFill, cs.metalEdge, '#ffffff', 0.95);

    // Heavy sloped anti-armor gunshield casemate
    drawBeveledBox(
      ctx,
      -r * 0.72,
      -r * 0.66,
      r * 1.12,
      r * 1.32,
      4.5,
      hullPlate,
      cs.metalEdge,
      cs.baseLight,
      1.4
    );
    // Side box magazines (Perk 1+)
    if (perk >= 1 && highDetail) {
      drawBeveledBox(ctx, -r * 0.48, -r * 0.84, r * 0.48, 3.2, 1.2, trimA, cs.metalEdge, cs.baseLight, 0.9);
      drawBeveledBox(ctx, -r * 0.48, r * 0.84 - 3.2, r * 0.48, 3.2, 1.2, trimA, cs.metalEdge, cs.baseLight, 0.9);
    }

    // Glowing ramp-up tachometer core
    ctx.fillStyle = trimA;
    ctx.beginPath();
    ctx.arc(-r * 0.16, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = lerpHexColor(trimB, '#ffffff', barrelHeat);
    ctx.beginPath();
    ctx.arc(-r * 0.16, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();

  // =========================================================================
  // 11. MARKSMAN (marksman, r=18): Fluted Sniper Barrel + Muzzle Brake + Bolt Slide + Scope
  // =========================================================================
  } else if (archetype === 'marksman') {
    const r = u * 0.9;
    // Folding front stabilizer bipod legs (Perk 1+)
    if (perk >= 1 && highDetail) {
      ctx.strokeStyle = cs.metal;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(r * 0.25, -2);
      ctx.lineTo(r * 0.48, -7.2);
      ctx.moveTo(r * 0.25, 2);
      ctx.lineTo(r * 0.48, 7.2);
      ctx.stroke();
    }

    // Long fluted precision barrel + slotted muzzle brake
    const bFill = barrelHeat > 0.2 ? lerpHexColor(cs.baseLight, heatColor, barrelHeat * 0.7) : cs.baseLight;
    drawBeveledBox(ctx, 0 + kick * 1.35, -2.1, r * 0.94, 4.2, 1, bFill, cs.metalEdge, '#ffffff', 1);
    ctx.fillStyle = hullDark;
    ctx.fillRect(r * 0.8 + kick * 1.35, -3.0, 2.8, 6.0);

    // Compact sniper receiver chassis + reciprocating bolt handle
    drawBeveledBox(ctx, -r * 0.64, -r * 0.5, r * 1.0, r * 1.0, 3.5, hullPlate, cs.metalEdge, cs.baseLight, 1.3);
    if (highDetail) {
      ctx.fillStyle = trimA;
      ctx.fillRect(-r * 0.28 + kick * 1.5, 3.6, 4.2, 2.0);
    }

    // Illuminated variable-zoom optic scope tube
    drawBeveledBox(ctx, -r * 0.36, -3.4, r * 0.62, 3.2, 1.4, hullDark, trimA, cs.baseLight, 1);
    ctx.fillStyle = lerpHexColor(trimA, '#ffffff', chargeLevel * 0.8);
    ctx.beginPath();
    ctx.arc(r * 0.24, -1.8, 1.35, 0, Math.PI * 2);
    ctx.fill();

  // =========================================================================
  // 12. HELIOS BEAM (helios, r=20): Faceted Solar Collector Wings + Focusing Iris + Crystal Core
  // =========================================================================
  } else if (archetype === 'helios') {
    const r = u * 0.88;
    const wingFlare = barrelHeat * 1.2;

    // Articulated solar mirror collector wings
    ctx.fillStyle = hullPlate;
    ctx.strokeStyle = trimA;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(r * 0.82, 0);
    ctx.lineTo(0, r * 0.76 + wingFlare);
    ctx.lineTo(-r * 0.76, 0);
    ctx.lineTo(0, -r * 0.76 - wingFlare);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rear heat-sink radiator fins (Perk 1+)
    if (perk >= 1 && highDetail) {
      ctx.fillStyle = barrelHeat > 0.25 ? heatColor : cs.metal;
      for (let f = -1; f <= 1; f++) {
        ctx.fillRect(-r * 0.72, f * 3.4 - 0.9, 4.2, 1.8);
      }
    }

    // Focusing aperture barrel + dilating iris petals
    const irisOpen = 1.8 + (chargeLevel * 0.5 + barrelHeat * 0.5) * 2.2;
    drawBeveledBox(ctx, r * 0.06, -irisOpen - 1.4, r * 0.74, (irisOpen + 1.4) * 2, 1.8, trimA, cs.metalEdge, '#ffffff');
    ctx.fillStyle = lerpHexColor('#fb923c', '#ffffff', Math.max(chargeLevel * 0.5, barrelHeat));
    ctx.fillRect(r * 0.1, -irisOpen * 0.55, r * 0.7, irisOpen * 1.1);

    // Central glowing solar crystal core
    drawSoftGlow(ctx, -r * 0.06, 0, r * 0.62, '#fb923c', 0.25 + barrelHeat * 0.55);
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(-r * 0.06, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fill();

  // =========================================================================
  // 13. RIPPER (ripper, r=18): Magnetic Feed Rails + High-RPM Serrated Sawblade Disc
  // =========================================================================
  } else if (archetype === 'ripper') {
    const r = u * 0.88;
    // Armored launch carriage & forward guide rails
    drawBeveledBox(ctx, -r * 0.68, -r * 0.58, r * 1.1, r * 1.16, 4, hullPlate, cs.metalEdge, cs.baseLight, 1.3);
    ctx.fillStyle = cs.metal;
    ctx.fillRect(0, -5.8, r * 0.82, 2.0);
    ctx.fillRect(0, 3.8, r * 0.82, 2.0);

    // High-RPM spinning serrated carbide sawblade sitting in launch slot
    const discX = r * 0.18 + kick * 1.4;
    ctx.save();
    ctx.translate(discX, 0);
    ctx.rotate(spinPhase);
    const toothCount = perk >= 2 ? 8 : 6;
    const discR = r * 0.58;
    ctx.fillStyle = barrelHeat > 0.25 ? lerpHexColor('#e2e8f0', heatColor, barrelHeat * 0.55) : '#e2e8f0';
    ctx.strokeStyle = cs.metalEdge;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let i = 0; i < toothCount; i++) {
      const a0 = (i / toothCount) * Math.PI * 2;
      const a1 = a0 + (Math.PI * 2) / (toothCount * 1.8);
      ctx.lineTo(Math.cos(a0) * (discR * 0.66), Math.sin(a0) * (discR * 0.66));
      ctx.lineTo(Math.cos(a1) * discR, Math.sin(a1) * discR);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Central spindle clamp nut
    ctx.fillStyle = perk >= 3 ? '#fbbf24' : trimA;
    ctx.strokeStyle = cs.metalEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(discX, 0, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

  // =========================================================================
  // 14. TORPEDO BARGE (torpedo_barge, r=24): Heavy Naval Artillery Barge + Twin Torpedo Tubes
  // =========================================================================
  } else if (archetype === 'torpedo_barge') {
    const r = u * 0.9;
    // Broad beveled armored barge deck
    ctx.fillStyle = hullPlate;
    ctx.strokeStyle = cs.metalEdge;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(r * 0.9, 0);
    ctx.lineTo(r * 0.36, r * 0.6);
    ctx.lineTo(-r * 0.8, r * 0.54);
    ctx.lineTo(-r * 0.9, 0);
    ctx.lineTo(-r * 0.8, -r * 0.54);
    ctx.lineTo(r * 0.36, -r * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sunlit port deck edge
    ctx.strokeStyle = cs.baseLight;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, -r * 0.5);
    ctx.lineTo(r * 0.34, -r * 0.56);
    ctx.lineTo(r * 0.85, 0);
    ctx.stroke();

    // Twin heavy recoiling torpedo launch tubes + warhead tips
    const tubeFill = barrelHeat > 0.2 ? lerpHexColor(trimB, heatColor, barrelHeat * 0.6) : trimB;
    for (const side of [-1, 1]) {
      const ty = side * r * 0.32 - 2.3;
      drawBeveledBox(ctx, -r * 0.14 + kick * 1.2, ty, r * 0.86, 4.6, 1.4, tubeFill, cs.metalEdge, '#ffffff', 1);
      if (highDetail && chargeLevel > 0.45) {
        // Loaded torpedo warhead nosecone peeking inside tube mouth
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(r * 0.7 + kick * 1.2, ty + 2.3, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Aft command bridge & sonar dome
    drawBeveledBox(ctx, -r * 0.64, -r * 0.26, r * 0.46, r * 0.52, 2, hullDark, trimA, cs.baseLight, 1.1);
    ctx.fillStyle = perk >= 3 ? '#fbbf24' : trimA;
    ctx.beginPath();
    ctx.arc(-r * 0.4, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();

  // =========================================================================
  // 15. THUMPER (thumper, r=20): 4 Radial Shock Struts + Vertical Slamming Pile-Driver Mass
  // =========================================================================
  } else if (archetype === 'thumper') {
    const r = u * 0.86;
    const slamScale = 1 - recoil * 0.18 + chargeLevel * 0.05;

    // 4 radial hydraulic shock-absorber struts
    if (highDetail) {
      ctx.fillStyle = cs.metal;
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2 + Math.PI * 0.25);
        ctx.fillRect(r * 0.32, -1.8, r * 0.5, 3.6);
        ctx.restore();
      }
    }

    // Heavy reciprocating seismic hammer block
    const hw = r * 0.82 * slamScale;
    drawBeveledBox(
      ctx,
      -hw * 0.5,
      -hw * 0.5,
      hw,
      hw,
      3,
      barrelHeat > 0.2 ? lerpHexColor(trimA, heatColor, barrelHeat * 0.65) : trimA,
      cs.metalEdge,
      '#fef3c7',
      1.4
    );

    // Inner seismic resonator core
    ctx.fillStyle = hullDark;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3 * slamScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = lerpHexColor('#fbbf24', '#ffffff', chargeLevel);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.17 * slamScale, 0, Math.PI * 2);
    ctx.fill();

  // =========================================================================
  // 16. EMP DISRUPTOR (emp, r=18): Faraday Hex Chassis + Rotating Tri-Pole Flux Coils
  // =========================================================================
  } else if (archetype === 'emp') {
    const r = u * 0.86;
    // Rotating tri-pole electromagnetic flux coils
    ctx.save();
    ctx.rotate(spinPhase);
    ctx.strokeStyle = trimB;
    ctx.lineWidth = 1.7;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, a - 0.36, a + 0.36);
      ctx.stroke();
    }
    ctx.restore();

    // Expanding/charging capacitor pulse ring
    ctx.strokeStyle = lerpHexColor(trimA, '#ffffff', chargeLevel * 0.75);
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.44 + chargeLevel * 0.18), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Central Faraday disruptor core
    drawSoftGlow(ctx, 0, 0, r * 0.72, '#a855f7', 0.25 + chargeLevel * 0.45);
    ctx.fillStyle = hullPlate;
    ctx.strokeStyle = trimA;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f3e8ff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  // Barrel heat radial glow halo at muzzle / center when hot (cached sprite — zero shadowBlur!)
  if (barrelHeat > 0.22) {
    const tipDist = getTowerMuzzleTipDist(archetype, u);
    const gx = tipDist > 0 ? tipDist * 0.82 + kick : 0;
    drawSoftGlow(ctx, gx, 0, 5.5 + barrelHeat * 5.5, heatColor, barrelHeat * 0.52);
  }

  ctx.restore(); // release circular hitbox clip
}

function drawProceduralTurretOverlay(
  ctx: CanvasRenderingContext2D,
  state: TurretRenderState,
  isCarbonOps: boolean
): void {
  const { maxRadius: u, trackRanks, isSelected, isHovered, canvasTheme: pal } = state;

  // Stealth Carbon neon-cyan optic iris
  if (isCarbonOps) {
    ctx.save();
    ctx.rotate(state.angle);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.58)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, u - 1.3, -0.52, 0.52);
    ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(u * 0.18, 0, 1.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ecfeff';
    ctx.beginPath();
    ctx.arc(u * 0.18, 0, 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (trackRanks.coreStat >= 4 && state.alpha >= 0.95) {
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.arc(0, 0, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // High-contrast theme-aware selection / hover reticle ring
  if (isSelected || isHovered) {
    ctx.save();
    ctx.strokeStyle = isSelected ? pal.selectionRing : pal.secondary;
    ctx.lineWidth = isSelected ? 2.1 : 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(10, u - 0.65), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// =============================================================================
// 2.5D THEME-MATCHED TRAPS, BARRICADES & PLACEMENT PADS
// =============================================================================

export function renderEmptyTrapPad25D(
  ctx: CanvasRenderingContext2D,
  opts: {
    isSnapped: boolean;
    isRejected: boolean;
    pulse: number;
    colourSet: ColourSetPalette;
    canvasTheme: CanvasThemePalette & ResolvedCanvasThemeTokens;
  }
): void {
  const { isSnapped, isRejected, pulse, colourSet: cs, canvasTheme: pal } = opts;
  ctx.save();

  // Grounded top-left -> bottom-right contact shadow
  ctx.fillStyle = cs.shadow;
  ctx.beginPath();
  ctx.roundRect(-20 + LIGHT_SHADOW_DX * 0.8, -14 + LIGHT_SHADOW_DY * 0.8, 40, 28, 5);
  ctx.fill();

  // Recessed steel/concrete mounting frame (never washes out on Light Mode!)
  ctx.globalAlpha = isRejected || isSnapped ? 0.98 : 0.84 + pulse * 0.12;
  ctx.fillStyle = isRejected ? pal.rangeInvalidFill : pal.padHousing;
  ctx.strokeStyle = isRejected
    ? pal.rangeInvalidStroke
    : isSnapped
      ? pal.selectionRing
      : pal.padStroke;
  ctx.lineWidth = isRejected || isSnapped ? 2.4 : 1.65;
  ctx.beginPath();
  ctx.roundRect(-20, -14, 40, 28, 5);
  ctx.fill();
  ctx.stroke();

  // Inner recessed socket well + top-left catchlight
  ctx.fillStyle = pal.padRecess;
  ctx.beginPath();
  ctx.roundRect(-16, -10, 32, 20, 3.5);
  ctx.fill();

  ctx.strokeStyle = cs.baseLight;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-19, 10);
  ctx.lineTo(-19, -12.5);
  ctx.lineTo(17, -12.5);
  ctx.stroke();

  // Corner tactical alignment brackets
  ctx.strokeStyle = isRejected ? pal.rangeInvalidStroke : pal.padStroke;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-15, -6.5); ctx.lineTo(-15, -9.5); ctx.lineTo(-11.5, -9.5);
  ctx.moveTo(11.5, -9.5); ctx.lineTo(15, -9.5); ctx.lineTo(15, -6.5);
  ctx.moveTo(-15, 6.5); ctx.lineTo(-15, 9.5); ctx.lineTo(-11.5, 9.5);
  ctx.moveTo(11.5, 9.5); ctx.lineTo(15, 9.5); ctx.lineTo(15, 6.5);
  ctx.stroke();

  // High-contrast 'BP' stencil
  ctx.fillStyle = isRejected ? pal.rangeInvalidStroke : pal.uiText;
  ctx.font = '900 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BP', 0, 0.5);

  ctx.restore();
}

/**
 * Renders the full-lane 2.5D recessed steel/concrete Spike Strip housing with
 * recessed spike slots, directional bevels, and animated metallic spike pop-out/retract.
 */
export function renderLaneSpikeStrip25D(
  ctx: CanvasRenderingContext2D,
  edge: { ax: number; ay: number; bx: number; by: number; length: number; ux: number; uy: number; nx: number; ny: number },
  tier: number,
  triggerPhase: number,
  colourSet: ColourSetPalette,
  pal: CanvasThemePalette & ResolvedCanvasThemeTokens
): void {
  const len = Math.max(16, edge.length);
  const halfW = 14.5;
  const angle = Math.atan2(edge.uy, edge.ux);
  const extend = Math.max(0.25, Math.min(1, triggerPhase));

  ctx.save();
  ctx.translate(edge.ax, edge.ay);
  ctx.rotate(angle);

  // 1. Grounded contact shadow along bottom-right kerb
  ctx.fillStyle = colourSet.shadow;
  ctx.fillRect(4 + LIGHT_SHADOW_DX * 0.6, -halfW + LIGHT_SHADOW_DY * 0.6, Math.max(8, len - 8), halfW * 2);

  // 2. Recessed brushed-steel / concrete trap bed housing (theme-matched, never a flat black bar!)
  drawBeveledBox(
    ctx,
    4,
    -halfW,
    Math.max(8, len - 8),
    halfW * 2,
    3,
    colourSet.trapHousing,
    colourSet.metalEdge,
    colourSet.baseLight,
    1.3
  );

  // 3. Longitudinal hazard trim rails
  const accentRail = tier >= 4 ? '#fbbf24' : '#f97316';
  ctx.fillStyle = accentRail;
  ctx.fillRect(6, -halfW + 1.4, Math.max(4, len - 12), 1.8);
  ctx.fillRect(6, halfW - 3.2, Math.max(4, len - 12), 1.8);

  // 4. Recessed spike-slot channels + animated 2.5D popping metallic blades
  const step = 16;
  const steps = Math.max(2, Math.floor(len / step));
  const rowOffsets = [-7.2, 0, 7.2];
  for (let s = 1; s < steps; s++) {
    const px = (s / steps) * len;
    if (px < 10 || px > len - 10) continue;

    // Transverse recessed slot well
    ctx.fillStyle = pal.trapRecess;
    ctx.fillRect(px - 2.3, -10.2, 4.6, 20.4);

    // Gleaming 2.5D triangular spikes popping out of each slot
    const spikeH = 2.0 + extend * (tier >= 3 ? 4.4 : 3.6);
    for (const ry of rowOffsets) {
      // Shaded blade half
      ctx.fillStyle = colourSet.metal;
      ctx.beginPath();
      ctx.moveTo(px - 1.6, ry + 1.6);
      ctx.lineTo(px + spikeH * 0.75, ry - spikeH * 0.45);
      ctx.lineTo(px + 1.6, ry + 1.6);
      ctx.closePath();
      ctx.fill();

      // Sunlit razor bevel edge
      ctx.fillStyle = tier >= 4 ? '#fef08a' : colourSet.trapBlade;
      ctx.beginPath();
      ctx.moveTo(px - 1.5, ry + 1.2);
      ctx.lineTo(px + spikeH * 0.75, ry - spikeH * 0.45);
      ctx.lineTo(px, ry + 0.3);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Renders the full-lane 2.5D recessed Slime Strip drainage channel with beveled grates
 * and flowing translucent bio-sludge.
 */
export function renderLaneSlimeStrip25D(
  ctx: CanvasRenderingContext2D,
  edge: { ax: number; ay: number; bx: number; by: number; length: number; ux: number; uy: number },
  tier: number,
  time: number,
  colourSet: ColourSetPalette,
  pal: CanvasThemePalette & ResolvedCanvasThemeTokens
): void {
  const len = Math.max(16, edge.length);
  const halfW = 14.5;
  const angle = Math.atan2(edge.uy, edge.ux);
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.8);

  ctx.save();
  ctx.translate(edge.ax, edge.ay);
  ctx.rotate(angle);

  // Recessed concrete/steel containment trough
  drawBeveledBox(
    ctx,
    4,
    -halfW,
    Math.max(8, len - 8),
    halfW * 2,
    3.5,
    colourSet.trapHousing,
    colourSet.metalEdge,
    colourSet.baseLight,
    1.25
  );

  // Recessed dark trough basin + glowing caustic slime fill
  ctx.fillStyle = pal.trapRecess;
  ctx.fillRect(7, -halfW + 2.8, Math.max(4, len - 14), (halfW - 2.8) * 2);

  ctx.fillStyle =
    tier >= 4
      ? `rgba(132, 204, 22, ${(0.58 + pulse * 0.14).toFixed(3)})`
      : `rgba(101, 163, 13, ${(0.5 + pulse * 0.12).toFixed(3)})`;
  ctx.beginPath();
  ctx.roundRect(7, -halfW + 2.8, Math.max(4, len - 14), (halfW - 2.8) * 2, 2);
  ctx.fill();

  // Flowing surface sheen streaks
  ctx.strokeStyle = 'rgba(236, 252, 203, 0.58)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([9, 13]);
  ctx.lineDashOffset = -time * 18;
  ctx.beginPath();
  ctx.moveTo(10, -3.5);
  ctx.lineTo(Math.max(12, len - 10), -3.5);
  ctx.moveTo(10, 3.8);
  ctx.lineTo(Math.max(12, len - 10), 3.8);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

function drawProceduralTrap25D(
  ctx: CanvasRenderingContext2D,
  state: TrapRenderState
): void {
  const {
    branch,
    tier,
    isBlueprint,
    wouldSealAll,
    hasLure,
    hasMountedTower,
    spotlightAngle,
    triggerPhase,
    highlighted,
    lod,
    time,
    colourSet: cs,
    canvasTheme: pal,
  } = state;

  if (isBlueprint && !branch) {
    renderEmptyTrapPad25D(ctx, {
      isSnapped: highlighted,
      isRejected: wouldSealAll,
      pulse: 0.5 + 0.5 * Math.sin(time * 4.5),
      colourSet: cs,
      canvasTheme: pal,
    });
    return;
  }

  ctx.save();

  if (branch === 'turret_platform') {
    // Elevated 2.5D High-Ground steel bastion platform
    ctx.fillStyle = cs.shadow;
    ctx.beginPath();
    ctx.roundRect(-24 + LIGHT_SHADOW_DX * 1.3, -22 + LIGHT_SHADOW_DY * 1.3, 48, 44, 7);
    ctx.fill();

    drawBeveledBox(
      ctx,
      -24,
      -22,
      48,
      44,
      7,
      cs.plate,
      highlighted ? pal.selectionRing : cs.metalEdge,
      cs.baseLight,
      highlighted ? 2.5 : 1.8
    );

    // Corner support columns + recessed turret mounting ring
    if (lod === 'high') {
      for (const [cx, cy] of [
        [-19, -17],
        [19, -17],
        [-19, 17],
        [19, 17],
      ]) {
        drawRivet(ctx, cx, cy, 1.8, cs);
      }
    }
    ctx.fillStyle = cs.baseDark;
    ctx.strokeStyle = tier >= 4 ? '#facc15' : '#38bdf8';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, 16.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!hasMountedTower) {
      ctx.fillStyle = pal.secondary;
      ctx.globalAlpha *= 0.55;
      ctx.fillRect(-5.5, -1.3, 11, 2.6);
      ctx.fillRect(-1.3, -5.5, 2.6, 11);
      ctx.globalAlpha /= 0.55;
    }
  } else if (branch === 'spotlight') {
    // 2.5D Armored Searchlight Plinth + Rotating Gimbal Lamp
    ctx.fillStyle = cs.shadow;
    ctx.beginPath();
    ctx.roundRect(-20 + LIGHT_SHADOW_DX, -14 + LIGHT_SHADOW_DY, 40, 28, 5);
    ctx.fill();

    drawBeveledBox(
      ctx,
      -20,
      -14,
      40,
      28,
      5,
      cs.trapHousing,
      highlighted ? pal.selectionRing : cs.metalEdge,
      cs.baseLight,
      highlighted ? 2.4 : 1.7
    );

    ctx.save();
    ctx.rotate(spotlightAngle);
    ctx.fillStyle = cs.baseDark;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Parabolic reflector housing & glowing lens
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.roundRect(-4, -5.6, 12, 11.2, 2.5);
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.moveTo(6, -5);
    ctx.lineTo(14.5, -7.6);
    ctx.lineTo(14.5, 7.6);
    ctx.lineTo(6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (branch === 'spike_strip') {
    if (hasLure) {
      const p = (time * 0.9) % 1;
      ctx.save();
      ctx.strokeStyle = pal.rangeStroke;
      ctx.globalAlpha = 0.52 * (1 - p);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18 + p * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Central 2.5D recessed mechanical spike actuator housing
    ctx.fillStyle = cs.shadow;
    ctx.beginPath();
    ctx.roundRect(-20 + LIGHT_SHADOW_DX * 0.8, -12 + LIGHT_SHADOW_DY * 0.8, 40, 24, 4);
    ctx.fill();

    drawBeveledBox(
      ctx,
      -20,
      -12,
      40,
      24,
      4,
      cs.trapHousing,
      highlighted ? pal.selectionRing : '#f97316',
      cs.baseLight,
      highlighted ? 2.4 : 1.8
    );

    // Recessed slot bar + animated popping metallic blades
    ctx.fillStyle = pal.trapRecess;
    ctx.fillRect(-15.5, -7.2, 31, 14.4);
    const lift = 3.5 + Math.max(0.25, triggerPhase) * 3.2;
    for (let sx = -12; sx <= 12; sx += 6) {
      ctx.fillStyle = cs.metal;
      ctx.beginPath();
      ctx.moveTo(sx - 2.4, 5.4);
      ctx.lineTo(sx, 5.4 - lift * 1.6);
      ctx.lineTo(sx + 2.4, 5.4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = tier >= 4 ? '#fef08a' : cs.trapBlade;
      ctx.beginPath();
      ctx.moveTo(sx - 2.2, 5.2);
      ctx.lineTo(sx, 5.4 - lift * 1.6);
      ctx.lineTo(sx, 5.2);
      ctx.closePath();
      ctx.fill();
    }
  } else if (branch === 'slime_strip') {
    if (hasLure) {
      const p = (time * 0.9) % 1;
      ctx.save();
      ctx.strokeStyle = pal.waterHighlightStroke;
      ctx.globalAlpha = 0.52 * (1 - p);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18 + p * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Central 2.5D pressurized chemical dispenser manifold
    ctx.fillStyle = cs.shadow;
    ctx.beginPath();
    ctx.roundRect(-20 + LIGHT_SHADOW_DX * 0.8, -12 + LIGHT_SHADOW_DY * 0.8, 40, 24, 4);
    ctx.fill();

    drawBeveledBox(
      ctx,
      -20,
      -12,
      40,
      24,
      4,
      cs.trapHousing,
      highlighted ? pal.selectionRing : '#84cc16',
      cs.baseLight,
      highlighted ? 2.4 : 1.8
    );

    ctx.fillStyle = pal.trapRecess;
    ctx.beginPath();
    ctx.roundRect(-15.5, -7.5, 31, 15, 3);
    ctx.fill();

    const bubble = Math.sin(time * 4.2) * 0.7;
    ctx.fillStyle = tier >= 4 ? '#bef264' : '#84cc16';
    ctx.beginPath();
    ctx.arc(-7.5, 0, 4.8 + bubble * 0.4, 0, Math.PI * 2);
    ctx.arc(1.5, -1, 4.0 - bubble * 0.3, 0, Math.PI * 2);
    ctx.arc(8.5, 1, 5.2 + bubble * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Solid 2.5D Reinforced Blast Barricade Wall (Jersey barrier bevel + hazard stripe)
    ctx.fillStyle = cs.shadow;
    ctx.beginPath();
    ctx.roundRect(-20 + LIGHT_SHADOW_DX * 1.2, -14 + LIGHT_SHADOW_DY * 1.2, 40, 28, 5);
    ctx.fill();

    drawBeveledBox(
      ctx,
      -20,
      -14,
      40,
      28,
      5,
      cs.trapHousing,
      highlighted ? pal.selectionRing : '#eab308',
      cs.baseLight,
      highlighted ? 2.6 : 1.9
    );

    // Recessed caution chevron channel
    ctx.fillStyle = pal.trapRecess;
    ctx.fillRect(-16, -7.5, 32, 15);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-16, -7.5, 32, 15);
    ctx.clip();
    ctx.fillStyle = '#eab308';
    for (let sx = -24; sx <= 20; sx += 10) {
      ctx.beginPath();
      ctx.moveTo(sx, -8);
      ctx.lineTo(sx + 5, -8);
      ctx.lineTo(sx + 11, 8);
      ctx.lineTo(sx + 6, 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Top ridge steel cap bar
    drawBeveledBox(ctx, -17, -2.4, 34, 4.8, 1.5, '#ef4444', cs.metalEdge, '#fecaca', 0.9);
  }

  // Tier pips on specialized traps
  if (branch && tier > 0) {
    const pipColor =
      branch === 'spike_strip'
        ? '#f97316'
        : branch === 'slime_strip'
          ? '#84cc16'
          : branch === 'turret_platform'
            ? '#38bdf8'
            : '#facc15';
    for (let p = 0; p < tier; p++) {
      ctx.fillStyle = cs.metalEdge;
      ctx.beginPath();
      ctx.arc(-9 + p * 6, 17, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pipColor;
      ctx.beginPath();
      ctx.arc(-9 + p * 6, 17, 1.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

// =============================================================================
// PLUGGABLE TURRET SPRITE PACK REGISTRY (PROCEDURAL + ATLAS ADAPTER)
// =============================================================================

const STANDARD_TURRET_SPRITE_PACK: TurretSpritePack = {
  id: 'default',
  label: 'Standard Issue 2.5D',
  version: '1.0.0',
  renderType: 'procedural',
  getUpgradeVisuals: computeDefaultUpgradeVisuals,
  buildStaticBaseStamp: (ctx, state) =>
    buildProceduralStaticBaseStamp(ctx, state, false),
  drawDynamicTurret: (ctx, state) =>
    drawProceduralDynamicTurret(ctx, state, false),
  drawTurretOverlay: (ctx, state) =>
    drawProceduralTurretOverlay(ctx, state, false),
  drawTrap: drawProceduralTrap25D,
};

const CARBON_OPS_TURRET_SPRITE_PACK: TurretSpritePack = {
  id: 'carbon-ops',
  label: 'Stealth Carbon 2.5D',
  version: '1.0.0',
  renderType: 'procedural',
  getUpgradeVisuals: computeDefaultUpgradeVisuals,
  buildStaticBaseStamp: (ctx, state) =>
    buildProceduralStaticBaseStamp(ctx, state, true),
  drawDynamicTurret: (ctx, state) =>
    drawProceduralDynamicTurret(ctx, state, true),
  drawTurretOverlay: (ctx, state) =>
    drawProceduralTurretOverlay(ctx, state, true),
  drawTrap: drawProceduralTrap25D,
};

const turretSpritePackRegistry = new Map<string, TurretSpritePack>([
  [STANDARD_TURRET_SPRITE_PACK.id, STANDARD_TURRET_SPRITE_PACK],
  [CARBON_OPS_TURRET_SPRITE_PACK.id, CARBON_OPS_TURRET_SPRITE_PACK],
]);

export function registerTurretSpritePack(pack: TurretSpritePack): void {
  if (!pack || typeof pack.id !== 'string' || !pack.id.trim()) return;
  turretSpritePackRegistry.set(pack.id, pack);
  markTurretSpritePackIdRegistered(pack.id);
  clearTowerStampCache();
}

export function getRegisteredTurretSpritePack(id: unknown): TurretSpritePack {
  if (typeof id === 'string' && turretSpritePackRegistry.has(id)) {
    return turretSpritePackRegistry.get(id)!;
  }
  return STANDARD_TURRET_SPRITE_PACK;
}

export function listRegisteredTurretSpritePacks(): TurretSpritePack[] {
  return Array.from(turretSpritePackRegistry.values());
}

/**
 * Convenience adapter for registering a future PNG/WebP sprite-atlas `TurretSpritePack`
 * (`renderType: 'atlas'`) without touching combat logic. Draws sub-rectangles from
 * `atlasMeta.image` keyed by `${towerId}:base` and `${towerId}:head:${inRunTier}`,
 * falling back cleanly to `STANDARD_TURRET_SPRITE_PACK` while an atlas image loads.
 */
export function createAtlasTurretSpritePack(config: {
  id: string;
  label: string;
  version?: string;
  atlasMeta: NonNullable<TurretSpritePack['atlasMeta']>;
}): TurretSpritePack {
  return {
    id: config.id,
    label: config.label,
    version: config.version ?? '1.0.0',
    renderType: 'atlas',
    atlasMeta: config.atlasMeta,
    getUpgradeVisuals: computeDefaultUpgradeVisuals,
    buildStaticBaseStamp: (ctx, state) => {
      const img = config.atlasMeta.image;
      const frame =
        config.atlasMeta.frames?.[`${state.towerId}:base:${state.inRunTier}`] ??
        config.atlasMeta.frames?.[`${state.towerId}:base`];
      if (img && frame && typeof ctx.drawImage === 'function') {
        const r = state.maxRadius;
        ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h, -r, -r, r * 2, r * 2);
        return;
      }
      STANDARD_TURRET_SPRITE_PACK.buildStaticBaseStamp(ctx, state);
    },
    drawDynamicTurret: (ctx, state) => {
      const img = config.atlasMeta.image;
      const frame =
        config.atlasMeta.frames?.[`${state.towerId}:head:${state.inRunTier}`] ??
        config.atlasMeta.frames?.[`${state.towerId}:head`];
      if (img && frame && typeof ctx.drawImage === 'function') {
        const r = state.maxRadius;
        const kick = -state.recoil * Math.min(2.6, r * 0.14);
        ctx.save();
        ctx.rotate(state.angle);
        ctx.drawImage(
          img,
          frame.x,
          frame.y,
          frame.w,
          frame.h,
          -r + kick,
          -r,
          r * 2,
          r * 2
        );
        ctx.restore();
        return;
      }
      STANDARD_TURRET_SPRITE_PACK.drawDynamicTurret(ctx, state);
    },
    drawTurretOverlay: STANDARD_TURRET_SPRITE_PACK.drawTurretOverlay,
    drawTrap: STANDARD_TURRET_SPRITE_PACK.drawTrap,
  };
}

// =============================================================================
// UNIFIED ENTRYPOINT: renderTowerSilhouette (Battlefield + Build Tray + Armory + Manual + Sheet)
// =============================================================================

export interface RenderTowerBodyOptions {
  x: number;
  y: number;
  towerId: string;
  trackRanks?: Partial<TowerTrackRanks> | null;
  perkRank?: number;
  totalUpgrades?: number;
  angle: number;
  recoil?: number;
  spinPhase?: number;
  chargeLevel?: number;
  barrelHeat?: number;
  muzzleFlash?: number;
  firing?: boolean;
  masteryLevel?: number;
  lod?: TurretLodTier;
  dprBucket?: number;
  dt?: number;
  visualTime: number;
  isSelected?: boolean;
  isHovered?: boolean;
  alpha?: number;
  /** When previewing an upgrade inside the Upgrade Sheet, highlights newly added parts. */
  previewHighlightTrack?: TowerTrackId | null;
  /** Show subtle hitbox clamp ring (used inside the Upgrade Sheet mini-canvas preview). */
  showHitboxRing?: boolean;
  /** Optional Turret Sprite Pack ID ('default' | 'carbon-ops' | custom registered ID). */
  spritePackId?: TurretSpritePackId | string;
  /** Optional ColourSet ID ('theme-adaptive' | 'hazard-amber' | 'arctic-spec' | 'crimson-siege'). */
  colourSetId?: ColourSetId | string;
  /** Optional EffectSet / EffectPack ID. */
  effectPackId?: EffectPackId | string;
  /** Optional explicit ThemeId (defaults to live document.documentElement.dataset.theme). */
  themeId?: ThemeId | string;
}

export function renderTowerSilhouette(
  ctx: CanvasRenderingContext2D,
  opts: RenderTowerBodyOptions
): void {
  const def = TOWER_BY_ID[opts.towerId];
  if (!def) return;

  const maxR = getMaxFootprintRadius(opts.towerId);
  const normRanks = opts.trackRanks
    ? normalizeTrackRanks(opts.trackRanks)
    : {
        damage: 1,
        fireRate: 1,
        coreStat: 1,
        uniquePerk: Math.max(0, Math.min(3, opts.perkRank ?? 0)),
      };
  const perk = (
    opts.perkRank !== undefined
      ? Math.max(0, Math.min(3, Math.floor(opts.perkRank)))
      : Math.max(0, Math.min(3, Math.floor(normRanks.uniquePerk)))
  ) as 0 | 1 | 2 | 3;

  const resolvedThemeId =
    opts.themeId ??
    (typeof document !== 'undefined'
      ? document.documentElement?.dataset?.theme
      : undefined) ??
    DEFAULT_THEME_ID;
  const theme = getThemePalette(resolvedThemeId);
  const canvasTheme = resolveLiveCanvasThemePalette(theme.id);
  const colourSetId = opts.colourSetId ?? 'theme-adaptive';
  const colourSet = resolveColourSetPalette(
    colourSetId,
    theme.id,
    def.accentColor,
    def.secondaryColor
  );
  const effectSet = getEffectSet(opts.effectPackId);
  const pack = getRegisteredTurretSpritePack(opts.spritePackId);

  const alpha = opts.alpha ?? 1.0;
  const recoil = Math.max(0, Math.min(1, opts.recoil ?? 0));
  const t = opts.visualTime;
  const defaultIdleSpin =
    def.archetype === 'ripper'
      ? t * 6.5
      : def.archetype === 'cryo'
        ? t * 1.25
        : def.archetype === 'radar'
          ? t * 1.8
          : def.archetype === 'gunboat'
            ? t * 2.4
            : def.archetype === 'tesla' || def.archetype === 'emp'
              ? t * 1.5
              : 0;
  const spinPhase = opts.spinPhase ?? defaultIdleSpin;
  const chargeLevel = Math.max(0, Math.min(1, opts.chargeLevel ?? 0.65));
  const barrelHeat = Math.max(0, Math.min(1, opts.barrelHeat ?? 0));
  const muzzleFlash = Math.max(0, Math.min(1, opts.muzzleFlash ?? 0));
  const masteryLevel = Math.max(0, Math.floor(opts.masteryLevel ?? 0));
  const lod: TurretLodTier = opts.lod ?? 'high';
  const dprBucket = opts.dprBucket ?? 2;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(opts.x, opts.y);

  if (opts.showHitboxRing) {
    ctx.save();
    ctx.strokeStyle = canvasTheme.footprintRing;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, maxR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  if (def.archetype === 'barricade') {
    pack.drawTrap(ctx, {
      branch: null,
      tier: perk,
      isBlueprint: true,
      wouldSealAll: false,
      hasLure: false,
      hasMountedTower: false,
      spotlightAngle: 0,
      triggerPhase: 0.5,
      highlighted: Boolean(opts.isSelected || opts.isHovered),
      lod,
      time: t,
      colourSet,
      canvasTheme,
    });
    ctx.restore();
    return;
  }

  const renderState: TurretRenderState = {
    towerId: opts.towerId,
    archetype: def.archetype,
    maxRadius: maxR,
    angle: opts.angle,
    recoil,
    spinPhase,
    chargeLevel,
    barrelHeat,
    muzzleFlash,
    firing: Boolean(opts.firing || recoil > 0.25),
    inRunTier: perk,
    trackRanks: normRanks,
    masteryLevel,
    lod,
    isSelected: Boolean(opts.isSelected),
    isHovered: Boolean(opts.isHovered),
    alpha,
    time: t,
    dt: opts.dt ?? 0.016,
    colourSet,
    effectSet,
    canvasTheme,
  };

  // Layer 1: Offscreen-cached static 2.5D baseplate + directional contact shadow
  const stamp = getOrBakeStaticBaseStamp(pack, {
    towerId: opts.towerId,
    archetype: def.archetype,
    maxRadius: maxR,
    inRunTier: perk,
    masteryLevel,
    colourSetId: String(colourSetId),
    themeId: theme.id,
    dprBucket,
    colourSet,
    canvasTheme,
  });
  if (stamp && typeof ctx.drawImage === 'function') {
    const span = stamp.halfWorldSpan;
    ctx.drawImage(stamp.canvas, -span, -span, span * 2, span * 2);
  } else {
    pack.buildStaticBaseStamp(ctx, renderState);
  }

  // Layer 2: Dynamic articulated rotating turret head, recoiling barrels & barrel heat glow
  pack.drawDynamicTurret(ctx, renderState);

  // Layer 3: Pack overlay + high-contrast theme-aware selection/hover reticle
  pack.drawTurretOverlay?.(ctx, renderState);

  // Optional Upgrade Sheet preview highlight pulse ring
  const previewTrack = opts.previewHighlightTrack ?? null;
  if (previewTrack) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
    const highlightColor =
      previewTrack === 'uniquePerk'
        ? `rgba(251, 191, 36, ${0.42 + pulse * 0.48})`
        : previewTrack === 'damage'
          ? `rgba(251, 113, 133, ${0.38 + pulse * 0.42})`
          : previewTrack === 'fireRate'
            ? `rgba(52, 211, 153, ${0.38 + pulse * 0.42})`
            : `rgba(56, 189, 248, ${0.38 + pulse * 0.42})`;
    ctx.strokeStyle = highlightColor;
    ctx.lineWidth = previewTrack === 'uniquePerk' ? 2.2 : 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, maxR - 1.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}
