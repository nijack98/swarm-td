import {
  AtlasFrameRect,
  ColourSetPalette,
  EffectSet,
  EnemyLocomotionKind,
  EnemyLodTier,
  EnemyRenderState,
  EnemySpritePack,
  EnemySpritePackDef,
  EnemyStatusSnapshot,
  getEffectSet,
  getEnemySpritePack,
  markEnemySpritePackIdRegistered,
  resolveColourSetPalette,
} from '../config/cosmetics';
import { ENEMY_BY_CODE, ENEMY_BY_ID } from '../config/enemies';
import {
  CanvasThemePalette,
  DEFAULT_THEME_ID,
  ResolvedCanvasThemeTokens,
  getThemePalette,
  resolveLiveCanvasThemePalette,
} from '../config/themes';
import {
  ColourSetId,
  EffectPackId,
  EnemyArchetype,
  EnemySpritePackId,
  ThemeId,
} from '../config/types';
import {
  PARTICLE_CHIP,
  PARTICLE_RING,
  PARTICLE_SPARK,
  ParticlePool,
} from './pools';
import {
  LIGHT_SHADOW_DX,
  LIGHT_SHADOW_DY,
  drawSoftGlow,
  quantizeDprBucket,
} from './towerRenderer';

// =============================================================================
// COLOUR & GEOMETRY UTILITIES (ZERO EXTERNAL ASSETS, ZERO ctx.shadowBlur)
// =============================================================================

function parseHexRgb(hex: string): [number, number, number] | null {
  const h = hex.trim();
  if (!h.startsWith('#')) return null;
  if (h.length === 4) {
    const r = parseInt(h[1] + h[1], 16);
    const g = parseInt(h[2] + h[2], 16);
    const b = parseInt(h[3] + h[3], 16);
    return Number.isNaN(r + g + b) ? null : [r, g, b];
  }
  if (h.length >= 7) {
    const r = parseInt(h.slice(1, 3), 16);
    const g = parseInt(h.slice(3, 5), 16);
    const b = parseInt(h.slice(5, 7), 16);
    return Number.isNaN(r + g + b) ? null : [r, g, b];
  }
  return null;
}

function mixHex(hexA: string, hexB: string, tRaw: number): string {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  if (!a || !b) return tRaw < 0.5 ? hexA : hexB;
  const t = Math.max(0, Math.min(1, tRaw));
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

function shadeHex(hex: string, factor: number): string {
  return factor >= 0
    ? mixHex(hex, '#ffffff', Math.min(1, factor))
    : mixHex(hex, '#090d16', Math.min(1, -factor));
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return value <= 0 ? 0 : value >= 1 ? 1 : value;
}

function traceRegularPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  phaseOffset = 0,
  altRadiusRatio = 1
): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = phaseOffset + (i * Math.PI * 2) / sides;
    const rr = i % 2 === 1 ? radius * altRadiusRatio : radius;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

// =============================================================================
// LOCOMOTION, STATUS CLAMPING & CROWD / ZOOM LOD THRESHOLDS
// =============================================================================

export const ENEMY_LOD_THRESHOLDS = {
  /** Standard swarmers & minions drop micro-articulation at >= 55 live enemies or < 0.85x zoom. */
  swarmerHighMaxCrowd: 55,
  swarmerMinZoom: 0.85,
  swarmerMinScreenRadiusPx: 4.5,
  /** Heavy units & Escalation specialists keep articulation up to 85 live enemies / >= 0.78x zoom. */
  specialistHighMaxCrowd: 85,
  specialistMinZoom: 0.78,
  specialistMinScreenRadiusPx: 6.8,
  /** Bosses retain full articulated limbs/rotors/cores up to 160 live enemies / >= 0.55x zoom. */
  bossHighMaxCrowd: 160,
  bossMinZoom: 0.55,
} as const;

export function computeEnemyLodTierFast(
  isBoss: boolean,
  isMinion: boolean,
  radius: number,
  cameraZoom: number,
  activeEnemyCount: number
): EnemyLodTier {
  const zoom = Number.isFinite(cameraZoom) ? cameraZoom : 1;
  const crowd = Number.isFinite(activeEnemyCount) ? activeEnemyCount : 0;
  const screenRadius = radius * zoom;

  if (isBoss) {
    return zoom >= ENEMY_LOD_THRESHOLDS.bossMinZoom &&
      crowd <= ENEMY_LOD_THRESHOLDS.bossHighMaxCrowd
      ? 'high'
      : 'low';
  }

  const isHeavyOrSpecialist = !isMinion && radius >= 7.4;
  if (isHeavyOrSpecialist) {
    return zoom >= ENEMY_LOD_THRESHOLDS.specialistMinZoom &&
      screenRadius >= ENEMY_LOD_THRESHOLDS.specialistMinScreenRadiusPx &&
      crowd < ENEMY_LOD_THRESHOLDS.specialistHighMaxCrowd
      ? 'high'
      : 'low';
  }

  return zoom >= ENEMY_LOD_THRESHOLDS.swarmerMinZoom &&
    screenRadius >= ENEMY_LOD_THRESHOLDS.swarmerMinScreenRadiusPx &&
    crowd < ENEMY_LOD_THRESHOLDS.swarmerHighMaxCrowd
    ? 'high'
    : 'low';
}

export function computeEnemyLodTier(params: {
  isBoss: boolean;
  isMinion?: boolean;
  radius: number;
  cameraZoom: number;
  activeEnemyCount: number;
}): EnemyLodTier {
  return computeEnemyLodTierFast(
    params.isBoss,
    Boolean(params.isMinion),
    params.radius,
    params.cameraZoom,
    params.activeEnemyCount
  );
}

export function getEnemyLocomotionKind(
  enemyId: EnemyArchetype
): EnemyLocomotionKind {
  switch (enemyId) {
    case 'sprinter':
    case 'brood_mite':
      return 'sprint';
    case 'armored_brute':
    case 'reactive_breacher':
    case 'boss_juggernaut':
      return 'heavy';
    case 'signal_jammer':
    case 'siphon_leech':
      return 'hover';
    case 'tunnel_burrower':
      return 'burrow';
    case 'boss_siege_walker':
      return 'walker';
    default:
      return 'stride';
  }
}

export function computeEnemyArmorIntegrity(
  baseArmor: number,
  shredAmount: number
): number {
  const armor = clamp01(baseArmor);
  if (armor <= 0.001) return 0;
  const shred = Math.max(0, Number.isFinite(shredAmount) ? shredAmount : 0);
  return clamp01((armor - shred) / armor);
}

export function clampEnemyStatusSnapshot(raw: {
  burnTimer?: number;
  slowTimer?: number;
  slowFactor?: number;
  acidTimer?: number;
  shredTimer?: number;
  shredAmount?: number;
  stunTimer?: number;
  empSilenceTimer?: number;
  rallyTimer?: number;
  markTimer?: number;
  vulnTimer?: number;
  burrowed?: boolean | number;
  bioShieldHp?: number;
  bioShieldMaxHp?: number;
}): EnemyStatusSnapshot {
  const burnT = raw.burnTimer ?? 0;
  const slowT = raw.slowTimer ?? 0;
  const acidT = raw.acidTimer ?? 0;
  const shredT = raw.shredTimer ?? 0;
  const stunT = raw.stunTimer ?? 0;
  const shieldMax = raw.bioShieldMaxHp ?? 0;
  const shieldHp = raw.bioShieldHp ?? 0;

  return {
    burn: burnT > 0 ? clamp01(0.45 + Math.min(0.55, burnT * 0.25)) : 0,
    cryo:
      slowT > 0
        ? clamp01(
            Math.max(0.38, Math.min(1, (raw.slowFactor ?? 0.35) * 1.45))
          )
        : 0,
    acid: acidT > 0 ? clamp01(0.48 + Math.min(0.52, acidT * 0.22)) : 0,
    shred:
      shredT > 0
        ? clamp01(Math.max(0.45, Math.min(1, (raw.shredAmount ?? 0.2) * 2.5)))
        : 0,
    stun: stunT > 0 ? clamp01(0.55 + Math.min(0.45, stunT * 0.6)) : 0,
    empSilenced: (raw.empSilenceTimer ?? 0) > 0,
    rallied: (raw.rallyTimer ?? 0) > 0,
    marked: (raw.markTimer ?? 0) > 0 || (raw.vulnTimer ?? 0) > 0,
    burrowed: Boolean(raw.burrowed),
    shieldRatio:
      shieldHp > 0 && shieldMax > 0 ? clamp01(shieldHp / shieldMax) : 0,
  };
}

// =============================================================================
// THEME-MATCHED SILHOUETTE & BAR READABILITY TOKENS
// =============================================================================

export interface EnemyThemeReadabilityTokens {
  outerContourStroke: string;
  outerContourWidth: number;
  darkModeRimLight: string | null;
  bossOuterFrame: string;
  bossCommandTrim: string;
  barTrackFill: string;
  barBorderStroke: string;
  hpFill: string;
  hpLowFill: string;
  bossHpFill: string;
  armorFill: string;
  armorShreddedFill: string;
  bioShieldFill: string;
}

export function resolveEnemyThemeReadability(
  themeIsLight: boolean,
  canvasTheme: CanvasThemePalette & ResolvedCanvasThemeTokens,
  packPalette: EnemySpritePackDef,
  primaryFill: string
): EnemyThemeReadabilityTokens {
  const outlineBase = canvasTheme.terrain?.actorOutline || '#1a222e';
  if (themeIsLight) {
    // Light themes (Daylight, Solar Paper, Sandstorm Tan):
    // Use dark armored contour token (OKLCH L ~ 0.19-0.22) so silhouettes pop cleanly on bright earth/foam.
    return {
      outerContourStroke: packPalette.outlineStroke ?? outlineBase,
      outerContourWidth: 1.35,
      darkModeRimLight: null,
      bossOuterFrame: mixHex(primaryFill, '#0f172a', 0.8),
      bossCommandTrim: canvasTheme.accent || '#d97706',
      barTrackFill: 'rgba(15, 23, 42, 0.90)',
      barBorderStroke: outlineBase,
      hpFill: '#f59e0b',
      hpLowFill: '#ef4444',
      bossHpFill: '#e11d48',
      armorFill: '#e2e8f0',
      armorShreddedFill: '#fb923c',
      bioShieldFill: '#65a30d',
    };
  }

  // Dark themes (Tactical Dark, Night Ops, Amber CRT, Arctic Slate, etc.):
  // Pair dark armored contour with crisp top-left specular rim-light so units pop over tarmac & fire.
  return {
    outerContourStroke: packPalette.outlineStroke ?? outlineBase,
    outerContourWidth: 1.3,
    darkModeRimLight: 'rgba(241, 245, 249, 0.48)',
    bossOuterFrame: 'rgba(2, 6, 23, 0.92)',
    bossCommandTrim: packPalette.bossCoreColor || '#fbbf24',
    barTrackFill: 'rgba(10, 15, 24, 0.92)',
    barBorderStroke: 'rgba(226, 232, 240, 0.36)',
    hpFill: '#fbbf24',
    hpLowFill: '#f87171',
    bossHpFill: '#fb7185',
    armorFill: '#cbd5e1',
    armorShreddedFill: '#fdba74',
    bioShieldFill: '#a3e635',
  };
}

interface CachedEnemyDerivedStyle {
  primary: string;
  darkLimb: string;
  brightTrim: string;
  earthHighlight: string;
  damagedShieldColor: string;
  read: EnemyThemeReadabilityTokens;
}

const MAX_DERIVED_STYLE_CACHE = 256;
const derivedStyleCache = new Map<string, CachedEnemyDerivedStyle>();

function getCachedEnemyDerivedStyle(
  code: number,
  themeIsLight: boolean,
  canvasTheme: CanvasThemePalette & ResolvedCanvasThemeTokens,
  packPalette: EnemySpritePackDef
): CachedEnemyDerivedStyle {
  const key = `${themeIsLight ? 1 : 0}|${canvasTheme.accent ?? ''}|${packPalette.id}|${code}`;
  const hit = derivedStyleCache.get(key);
  if (hit) return hit;

  if (derivedStyleCache.size >= MAX_DERIVED_STYLE_CACHE) {
    const oldest = derivedStyleCache.keys().next().value;
    if (oldest !== undefined) derivedStyleCache.delete(oldest);
  }

  const def = ENEMY_BY_CODE[code] ?? ENEMY_BY_CODE[0];
  const primary = packPalette.colorsByCode[code] ?? def.color ?? '#ef4444';
  const entry: CachedEnemyDerivedStyle = {
    primary,
    darkLimb: shadeHex(primary, -0.38),
    brightTrim: shadeHex(primary, 0.38),
    earthHighlight: mixHex(primary, '#fde68a', 0.35),
    damagedShieldColor: mixHex(packPalette.shieldArcColor, '#fb923c', 0.45),
    read: resolveEnemyThemeReadability(
      themeIsLight,
      canvasTheme,
      packPalette,
      primary
    ),
  };
  derivedStyleCache.set(key, entry);
  return entry;
}

// Reusable zero-GC static & scratch arrays for hot per-frame enemy draw loops
const WALKER_LEG_ANGLES: readonly number[] = [0.72, 2.38, -0.72, -2.38];
const CARRIER_SAC_RATIOS: readonly (readonly [number, number, number, number])[] = [
  [0.28, 0, 0.28, 0],
  [-0.28, -0.34, 0.25, 2.1],
  [-0.28, 0.34, 0.25, 4.2],
];
const EMPTY_LINE_DASH: number[] = [];
const SHIELD_DAMAGE_DASH: number[] = [4.5, 2.2];
const SCRATCH_ARMOR_DASH: number[] = [4, 2.5];

// =============================================================================
// OFFSCREEN 2.5D ENEMY SHADOW & CHASSIS STAMP CACHE (BOUNDED LRU)
// Keyed by (spritePackId, enemyId, layer, themeId, colourSetId, dprBucket)
// =============================================================================

export const MAX_ENEMY_STAMP_CACHE_ENTRIES = 192;

export type EnemyStampLayerKind = 'shadow' | 'chassis';

interface CachedEnemyStamp {
  canvas: HTMLCanvasElement;
  halfWorldSpan: number;
  pixelScale: number;
}

const enemyStampCache = new Map<string, CachedEnemyStamp>();

export function buildEnemyStampCacheKey(params: {
  spritePackId: string;
  enemyId: EnemyArchetype | string;
  layer?: EnemyStampLayerKind;
  themeId: string;
  colourSetId?: string;
  dprBucket: number;
}): string {
  const layer = params.layer ?? 'chassis';
  const cs = params.colourSetId ?? 'theme-adaptive';
  return `${params.spritePackId}|${params.enemyId}|${layer}|${params.themeId}|${cs}|${params.dprBucket}`;
}

export function clearEnemyStampCache(): void {
  enemyStampCache.clear();
  derivedStyleCache.clear();
}

export function getEnemyStampCacheStats(): {
  size: number;
  maxEntries: number;
  keys: string[];
} {
  return {
    size: enemyStampCache.size,
    maxEntries: MAX_ENEMY_STAMP_CACHE_ENTRIES,
    keys: Array.from(enemyStampCache.keys()),
  };
}

function getOrBakeEnemyStamp(
  pack: EnemySpritePack,
  layer: EnemyStampLayerKind,
  params: {
    enemyId: EnemyArchetype;
    code: number;
    isBoss: boolean;
    isMinion: boolean;
    radius: number;
    themeId: string;
    themeIsLight: boolean;
    colourSetId: string;
    dprBucket: number;
    packPalette: EnemySpritePackDef;
    colourSet: ColourSetPalette;
    canvasTheme: CanvasThemePalette & ResolvedCanvasThemeTokens;
  }
): CachedEnemyStamp | null {
  if (typeof document === 'undefined') return null;

  const key = buildEnemyStampCacheKey({
    spritePackId: pack.id,
    enemyId: params.enemyId,
    layer,
    themeId: params.themeId,
    colourSetId: params.colourSetId,
    dprBucket: params.dprBucket,
  });

  const hit = enemyStampCache.get(key);
  if (hit) {
    enemyStampCache.delete(key);
    enemyStampCache.set(key, hit);
    return hit;
  }

  if (enemyStampCache.size >= MAX_ENEMY_STAMP_CACHE_ENTRIES) {
    const oldest = enemyStampCache.keys().next().value;
    if (oldest !== undefined) enemyStampCache.delete(oldest);
  }

  const margin = params.isBoss ? 10 : params.radius >= 8 ? 6.5 : 4.8;
  const halfWorldSpan = params.radius + margin;
  const pixelScale = Math.max(1.5, params.dprBucket * 1.75);
  const pxDim = Math.max(24, Math.ceil(halfWorldSpan * 2 * pixelScale));

  const c = document.createElement('canvas');
  c.width = pxDim;
  c.height = pxDim;
  const g = c.getContext('2d');
  if (!g) return null;

  g.save();
  g.translate(pxDim * 0.5, pxDim * 0.5);
  g.scale(pixelScale, pixelScale);
  if (layer === 'shadow') {
    pack.buildStaticShadowStamp(g, params);
  } else {
    pack.buildStaticChassisStamp(g, params);
  }
  g.restore();

  const entry: CachedEnemyStamp = { canvas: c, halfWorldSpan, pixelScale };
  enemyStampCache.set(key, entry);
  return entry;
}

// =============================================================================
// PROCEDURAL 2.5D ENEMY & BOSS RIG BUILDERS (ALL 15 LIVE ARCHETYPES)
// =============================================================================

function buildProceduralShadowStamp(
  ctx: CanvasRenderingContext2D,
  state: Pick<
    EnemyRenderState,
    | 'enemyId'
    | 'isBoss'
    | 'isMinion'
    | 'radius'
    | 'themeIsLight'
    | 'packPalette'
    | 'colourSet'
    | 'canvasTheme'
  >
): void {
  const r = state.radius;
  const isHover =
    state.enemyId === 'signal_jammer' || state.enemyId === 'siphon_leech';
  const isHeavy =
    state.isBoss ||
    state.enemyId === 'armored_brute' ||
    state.enemyId === 'reactive_breacher' ||
    state.enemyId === 'brood_carrier';

  // Scale directional top-left -> bottom-right shadow offset by unit stature
  const statureScale = state.isBoss
    ? 1.32
    : isHover
      ? 1.25
      : isHeavy
        ? 1.05
        : state.isMinion
          ? 0.55
          : 0.78;
  const dx = LIGHT_SHADOW_DX * statureScale;
  const dy = LIGHT_SHADOW_DY * statureScale;
  const shadowR = state.isBoss
    ? r * 1.18
    : isHeavy
      ? r * 1.1
      : isHover
        ? r * 0.92
        : r * 0.98;

  // Outer soft ambient penumbra (zero shadowBlur: 2 concentric alpha layers)
  ctx.save();
  ctx.fillStyle = state.canvasTheme.contactShadow;
  ctx.globalAlpha = state.themeIsLight
    ? isHover
      ? 0.34
      : 0.48
    : isHover
      ? 0.45
      : 0.65;
  ctx.beginPath();
  ctx.arc(dx * 1.05, dy * 1.05, shadowR * 1.12, 0, Math.PI * 2);
  ctx.fill();

  // Inner grounded core contact shadow
  ctx.globalAlpha = state.themeIsLight
    ? isHover
      ? 0.42
      : 0.68
    : isHover
      ? 0.56
      : 0.88;
  ctx.beginPath();
  ctx.arc(dx * 0.62, dy * 0.62, shadowR * 0.88, 0, Math.PI * 2);
  ctx.fill();

  // Boss ground presence ring so bosses separate effortlessly from dense packs on any theme
  if (state.isBoss) {
    const bossColor =
      state.packPalette.colorsById[state.enemyId] ??
      ENEMY_BY_ID[state.enemyId].color;
    ctx.globalAlpha = state.themeIsLight ? 0.22 : 0.28;
    ctx.strokeStyle = bossColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 3.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function buildProceduralChassisStamp(
  ctx: CanvasRenderingContext2D,
  state: Pick<
    EnemyRenderState,
    | 'enemyId'
    | 'code'
    | 'isBoss'
    | 'isMinion'
    | 'radius'
    | 'themeIsLight'
    | 'packPalette'
    | 'colourSet'
    | 'canvasTheme'
  >
): void {
  const id = state.enemyId;
  const r = state.radius;
  const primary =
    state.packPalette.colorsById[id] ?? ENEMY_BY_ID[id]?.color ?? '#ef4444';
  const darkHull = shadeHex(primary, -0.44);
  const midHull = shadeHex(primary, -0.18);
  const brightBevel = shadeHex(primary, 0.34);
  const metalPlate = state.colourSet.metal;
  const metalDark = state.colourSet.baseDark;
  const read = resolveEnemyThemeReadability(
    state.themeIsLight,
    state.canvasTheme,
    state.packPalette,
    primary
  );
  const isCyber = state.packPalette.id === 'cyber-swarm';

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const strokeHull = () => {
    ctx.strokeStyle = read.outerContourStroke;
    ctx.lineWidth = state.isBoss ? 2.2 : read.outerContourWidth;
    ctx.stroke();
  };

  if (id === 'shambler') {
    // Layered 2.5D hunched infected infantry torso + torn flak shoulders + cranium dome
    ctx.beginPath();
    ctx.moveTo(r * 1.18, 0);
    ctx.lineTo(-r * 0.2, -r * 0.96);
    ctx.lineTo(-r * 1.02, -r * 0.62);
    ctx.lineTo(-r * 0.78, 0);
    ctx.lineTo(-r * 1.02, r * 0.62);
    ctx.lineTo(-r * 0.2, r * 0.96);
    ctx.closePath();
    ctx.fillStyle = darkHull;
    ctx.fill();
    strokeHull();

    // Upper bevel vest plate
    ctx.beginPath();
    ctx.moveTo(r * 0.92, -r * 0.05);
    ctx.lineTo(-r * 0.16, -r * 0.74);
    ctx.lineTo(-r * 0.72, -r * 0.36);
    ctx.lineTo(-r * 0.52, r * 0.38);
    ctx.lineTo(-r * 0.12, r * 0.68);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.fill();

    // Forward helmet / skull dome
    ctx.beginPath();
    ctx.arc(r * 0.22, -r * 0.04, r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = brightBevel;
    ctx.fill();
  } else if (id === 'sprinter') {
    // Lean aerodynamic recon dart with swept twin shoulder blades & scout hood
    ctx.beginPath();
    ctx.moveTo(r * 1.42, 0);
    ctx.lineTo(-r * 0.72, -r * 1.02);
    ctx.lineTo(-r * 0.32, -r * 0.24);
    ctx.lineTo(-r * 1.02, 0);
    ctx.lineTo(-r * 0.32, r * 0.24);
    ctx.lineTo(-r * 0.72, r * 1.02);
    ctx.closePath();
    ctx.fillStyle = darkHull;
    ctx.fill();
    strokeHull();

    // Top-left swept spine highlight
    ctx.beginPath();
    ctx.moveTo(r * 1.24, 0);
    ctx.lineTo(-r * 0.52, -r * 0.72);
    ctx.lineTo(-r * 0.18, 0);
    ctx.lineTo(-r * 0.42, r * 0.42);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.fill();

    // High-vis dorsal sprint chevron
    ctx.beginPath();
    ctx.moveTo(r * 0.78, 0);
    ctx.lineTo(r * 0.05, -r * 0.34);
    ctx.lineTo(r * 0.24, 0);
    ctx.lineTo(r * 0.05, r * 0.34);
    ctx.closePath();
    ctx.fillStyle = brightBevel;
    ctx.fill();
  } else if (id === 'hazmat') {
    // Bulky pressurized CBRN containment suit + twin dorsal oxygen tanks + visor dome
    ctx.beginPath();
    ctx.moveTo(r * 1.14, 0);
    ctx.lineTo(r * 0.22, -r * 0.96);
    ctx.lineTo(-r * 0.96, -r * 0.64);
    ctx.lineTo(-r * 0.96, r * 0.64);
    ctx.lineTo(r * 0.22, r * 0.96);
    ctx.closePath();
    ctx.fillStyle = midHull;
    ctx.fill();
    strokeHull();

    // Pressurized upper suit bevel
    ctx.beginPath();
    ctx.arc(0, -r * 0.06, r * 0.74, 0, Math.PI * 2);
    ctx.fillStyle = primary;
    ctx.fill();

    // Twin dorsal air cylinders
    ctx.fillStyle = metalDark;
    ctx.fillRect(-r * 0.88, -r * 0.52, r * 0.46, r * 0.38);
    ctx.fillRect(-r * 0.88, r * 0.14, r * 0.46, r * 0.38);
    ctx.fillStyle = metalPlate;
    ctx.fillRect(-r * 0.82, -r * 0.46, r * 0.34, r * 0.14);
    ctx.fillRect(-r * 0.82, r * 0.2, r * 0.34, r * 0.14);

    // Dark curved polycarbonate CBRN face-shield dome + specular reflection
    ctx.beginPath();
    ctx.arc(r * 0.26, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = state.packPalette.hazmatCoreFill;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(r * 0.32, -r * 0.12, r * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = state.packPalette.visorAccent ?? '#fef08a';
    ctx.fill();
  } else if (id === 'armored_brute') {
    // Heavy hexagonal ballistic juggernaut with beveled steel carapace & rivets
    traceRegularPolygon(ctx, 0, 0, r * 1.04, 6, 0);
    ctx.fillStyle = darkHull;
    ctx.fill();
    strokeHull();

    traceRegularPolygon(ctx, -r * 0.04, -r * 0.05, r * 0.86, 6, 0);
    ctx.fillStyle = primary;
    ctx.fill();

    // Beveled dorsal chest plate
    traceRegularPolygon(ctx, r * 0.06, -r * 0.06, r * 0.54, 6, Math.PI / 6);
    ctx.fillStyle = shadeHex(primary, 0.22);
    ctx.fill();
    ctx.strokeStyle = state.packPalette.armorRimColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Corner ballistic rivets
    ctx.fillStyle = brightBevel;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'riot_shielder') {
    // Tactical vanguard breacher hull (articulated front riot shield drawn in dynamic pass)
    ctx.beginPath();
    ctx.moveTo(r * 0.78, -r * 0.76);
    ctx.lineTo(-r * 0.94, -r * 0.68);
    ctx.lineTo(-r * 0.94, r * 0.68);
    ctx.lineTo(r * 0.78, r * 0.76);
    ctx.closePath();
    ctx.fillStyle = darkHull;
    ctx.fill();
    strokeHull();

    ctx.fillStyle = primary;
    ctx.fillRect(-r * 0.74, -r * 0.54, r * 1.28, r * 1.04);

    // Breacher helmet dome
    ctx.beginPath();
    ctx.arc(r * 0.08, -r * 0.04, r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = brightBevel;
    ctx.fill();
  } else if (id === 'field_medic') {
    // Armored triage corpsman rig + medical canister + crisp beveled triage cross
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = darkHull;
    ctx.fill();
    strokeHull();

    ctx.beginPath();
    ctx.arc(-r * 0.05, -r * 0.06, r * 0.84, 0, Math.PI * 2);
    ctx.fillStyle = primary;
    ctx.fill();

    // Dorsal bio-med pack
    ctx.fillStyle = metalDark;
    ctx.fillRect(-r * 0.95, -r * 0.38, r * 0.36, r * 0.76);

    // Crisp beveled medical cross emblem
    const cw = r * 0.22;
    const cl = r * 0.54;
    ctx.fillStyle = state.packPalette.medicCrossColor;
    ctx.fillRect(-cl, -cw, cl * 2, cw * 2);
    ctx.fillRect(-cw, -cl, cw * 2, cl * 2);
  } else if (id === 'signal_jammer') {
    // Faceted diamond hover-ECM hull with recessed dark conduit channels
    ctx.beginPath();
    ctx.moveTo(r * 1.2, 0);
    ctx.lineTo(0, -r * 1.06);
    ctx.lineTo(-r * 1.16, 0);
    ctx.lineTo(0, r * 1.06);
    ctx.closePath();
    ctx.fillStyle = darkHull;
    ctx.fill();
    strokeHull();

    ctx.beginPath();
    ctx.moveTo(r * 0.94, -r * 0.04);
    ctx.lineTo(0, -r * 0.82);
    ctx.lineTo(-r * 0.88, -r * 0.04);
    ctx.lineTo(0, r * 0.74);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.fill();

    // Recessed dark dish mount ring
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = metalDark;
    ctx.fill();
    ctx.strokeStyle = brightBevel;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  } else if (id === 'tunnel_burrower') {
    // Armored subterranean borer chassis (spinning drill cone drawn in dynamic pass)
    ctx.beginPath();
    ctx.moveTo(r * 0.88, -r * 0.62);
    ctx.lineTo(-r * 0.25, -r * 0.92);
    ctx.lineTo(-r * 1.08, -r * 0.48);
    ctx.lineTo(-r * 1.08, r * 0.48);
    ctx.lineTo(-r * 0.25, r * 0.92);
    ctx.lineTo(r * 0.88, r * 0.62);
    ctx.closePath();
    ctx.fillStyle = darkHull;
    ctx.fill();
    strokeHull();

    // Ribbed amber carapace segments
    ctx.beginPath();
    ctx.moveTo(r * 0.72, -r * 0.46);
    ctx.lineTo(-r * 0.22, -r * 0.72);
    ctx.lineTo(-r * 0.86, 0);
    ctx.lineTo(-r * 0.22, r * 0.72);
    ctx.lineTo(r * 0.72, r * 0.46);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.fill();

    // Hazard borer chevrons
    ctx.strokeStyle = brightBevel;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.35, -r * 0.44);
    ctx.lineTo(r * 0.05, 0);
    ctx.lineTo(-r * 0.35, r * 0.44);
    ctx.stroke();
  } else if (id === 'brood_carrier') {
    // Wide segmented bio-incubator carapace with 6 chitinous lateral ribs
    traceRegularPolygon(ctx, 0, 0, r * 1.06, 8, 0, 0.92);
    ctx.fillStyle = darkHull;
    ctx.fill();
    strokeHull();

    traceRegularPolygon(ctx, -r * 0.04, -r * 0.05, r * 0.88, 8, 0, 0.94);
    ctx.fillStyle = midHull;
    ctx.fill();

    // Static base sockets for the 3 pulsing dorsal brood egg-sacs
    const sacs: [number, number, number][] = [
      [r * 0.28, 0, r * 0.3],
      [-r * 0.28, -r * 0.34, r * 0.27],
      [-r * 0.28, r * 0.34, r * 0.27],
    ];
    ctx.fillStyle = shadeHex(primary, 0.28);
    for (const [sx, sy, sr] of sacs) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'siphon_leech') {
    // Streamlined teardrop hover bio-parasite with dorsal energy conduit
    ctx.beginPath();
    ctx.moveTo(r * 1.15, 0);
    ctx.quadraticCurveTo(r * 0.35, -r * 0.98, -r * 0.95, -r * 0.42);
    ctx.lineTo(-r * 0.72, 0);
    ctx.lineTo(-r * 0.95, r * 0.42);
    ctx.quadraticCurveTo(r * 0.35, r * 0.98, r * 1.15, 0);
    ctx.closePath();
    ctx.fillStyle = darkHull;
    ctx.fill();
    strokeHull();

    ctx.beginPath();
    ctx.arc(r * 0.08, -r * 0.04, r * 0.64, 0, Math.PI * 2);
    ctx.fillStyle = primary;
    ctx.fill();

    // Siphon energy ring socket
    ctx.beginPath();
    ctx.arc(r * 0.16, 0, r * 0.32, 0, Math.PI * 2);
    ctx.strokeStyle = '#cffafe';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  } else if (id === 'reactive_breacher') {
    // Heavy octagonal ERA assault chassis with recessed dark steel frame
    traceRegularPolygon(ctx, 0, 0, r * 1.06, 8, Math.PI / 8);
    ctx.fillStyle = darkHull;
    ctx.fill();
    strokeHull();

    traceRegularPolygon(ctx, -r * 0.04, -r * 0.04, r * 0.86, 8, Math.PI / 8);
    ctx.fillStyle = primary;
    ctx.fill();

    // Central armored turret cupola
    ctx.fillStyle = metalDark;
    ctx.fillRect(-r * 0.42, -r * 0.42, r * 0.84, r * 0.84);
    ctx.strokeStyle = brightBevel;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(-r * 0.42, -r * 0.42, r * 0.84, r * 0.84);
  } else if (id === 'brood_mite') {
    // Compact segmented chitinous larva dart
    ctx.beginPath();
    ctx.moveTo(r * 1.34, 0);
    ctx.lineTo(-r * 0.25, -r * 0.88);
    ctx.lineTo(-r * 1.02, 0);
    ctx.lineTo(-r * 0.25, r * 0.88);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.fill();
    strokeHull();

    ctx.beginPath();
    ctx.moveTo(r * 0.95, 0);
    ctx.lineTo(-r * 0.2, -r * 0.44);
    ctx.lineTo(-r * 0.55, 0);
    ctx.closePath();
    ctx.fillStyle = brightBevel;
    ctx.fill();
  } else if (id === 'boss_juggernaut') {
    // Level 1 Boss: Multi-plated octagonal Siege Dreadnought hull + dorsal louvers
    traceRegularPolygon(ctx, 0, 0, r * 1.05, 8, Math.PI / 8);
    ctx.fillStyle = read.bossOuterFrame;
    ctx.fill();

    traceRegularPolygon(ctx, 0, 0, r * 0.97, 8, Math.PI / 8);
    ctx.fillStyle = darkHull;
    ctx.fill();
    ctx.strokeStyle = read.bossCommandTrim;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Raised beveled dreadnought upper carapace
    traceRegularPolygon(ctx, -r * 0.05, -r * 0.06, r * 0.78, 8, Math.PI / 8);
    ctx.fillStyle = primary;
    ctx.fill();

    // Rear dorsal exhaust louvers
    ctx.fillStyle = metalDark;
    for (let i = -1; i <= 1; i += 2) {
      ctx.fillRect(-r * 0.72, i * r * 0.34 - r * 0.12, r * 0.36, r * 0.24);
    }

    // Inner reactor containment collar
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = metalDark;
    ctx.fill();
    ctx.strokeStyle = state.packPalette.armorRimColor;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else if (id === 'boss_breach_commander') {
    // Level 2 Boss: Swept Assault Officer command mech with flared vanguard wings
    ctx.beginPath();
    ctx.moveTo(r * 1.16, 0);
    ctx.lineTo(r * 0.36, -r * 0.44);
    ctx.lineTo(r * 0.22, -r * 1.08);
    ctx.lineTo(-r * 0.56, -r * 0.88);
    ctx.lineTo(-r * 1.02, -r * 0.46);
    ctx.lineTo(-r * 0.76, 0);
    ctx.lineTo(-r * 1.02, r * 0.46);
    ctx.lineTo(-r * 0.56, r * 0.88);
    ctx.lineTo(r * 0.22, r * 1.08);
    ctx.lineTo(r * 0.36, r * 0.44);
    ctx.closePath();
    ctx.fillStyle = darkHull;
    ctx.fill();
    ctx.strokeStyle = read.bossOuterFrame;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Inner beveled command breastplate
    ctx.beginPath();
    ctx.moveTo(r * 0.92, 0);
    ctx.lineTo(r * 0.12, -r * 0.78);
    ctx.lineTo(-r * 0.68, -r * 0.52);
    ctx.lineTo(-r * 0.48, 0);
    ctx.lineTo(-r * 0.68, r * 0.52);
    ctx.lineTo(r * 0.12, r * 0.78);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.strokeStyle = read.bossCommandTrim;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Dorsal rally beacon housing
    ctx.beginPath();
    ctx.arc(-r * 0.04, 0, r * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = metalDark;
    ctx.fill();
  } else if (id === 'boss_siege_walker') {
    // Level 3 Boss: Towering hexagonal CBRN Exo-Walker hull (4 walker legs drawn dynamically)
    traceRegularPolygon(ctx, 0, 0, r * 1.02, 6, 0);
    ctx.fillStyle = darkHull;
    ctx.fill();
    ctx.strokeStyle = read.bossOuterFrame;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    traceRegularPolygon(ctx, -r * 0.05, -r * 0.05, r * 0.82, 6, 0);
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.strokeStyle = read.bossCommandTrim;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Pressurized CBRN bio-vat ring
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
    ctx.fillStyle = state.packPalette.hazmatCoreFill;
    ctx.fill();
    ctx.strokeStyle = state.packPalette.armorRimColor;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 2.5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Synth-Infected cyber optic visor pip baked cleanly onto non-boss hulls
  if (isCyber && state.packPalette.visorAccent && !state.isBoss && id !== 'field_medic') {
    ctx.beginPath();
    ctx.arc(r * 0.38, 0, Math.max(1.3, r * 0.18), 0, Math.PI * 2);
    ctx.fillStyle = state.packPalette.visorAccent;
    ctx.fill();
  }

  ctx.restore();
}

function drawBurrowedMound25D(
  ctx: CanvasRenderingContext2D,
  state: EnemyRenderState
): void {
  const r = state.radius * state.scale * 0.86;
  const style = getCachedEnemyDerivedStyle(
    state.code,
    state.themeIsLight,
    state.canvasTheme,
    state.packPalette
  );
  const earthDark = state.themeIsLight ? '#57534e' : '#292524';
  const earthMid = state.themeIsLight ? '#78716c' : '#44403c';
  const pulse = 0.5 + 0.5 * Math.sin(state.stridePhase * 1.8 + state.time * 7);

  ctx.save();
  // Seismic dust ring
  ctx.strokeStyle = style.earthHighlight;
  ctx.globalAlpha = 0.25 + pulse * 0.2;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, r * (1.05 + pulse * 0.18), 0, Math.PI * 2);
  ctx.stroke();

  // Raised 2.5D earth mound (top-left lit, bottom-right shaded)
  ctx.globalAlpha = 0.94;
  ctx.fillStyle = earthDark;
  ctx.beginPath();
  ctx.arc(0.8, 1.0, r * 0.92, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = earthMid;
  ctx.beginPath();
  ctx.arc(-0.5, -0.6, r * 0.74, 0, Math.PI * 2);
  ctx.fill();

  // Amber auger tip glint poking through cracked soil
  ctx.rotate(state.heading);
  ctx.fillStyle = style.primary;
  ctx.beginPath();
  ctx.moveTo(r * 0.65, 0);
  ctx.lineTo(-r * 0.2, -r * 0.34);
  ctx.lineTo(-r * 0.2, r * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawProceduralDynamicEnemy(
  ctx: CanvasRenderingContext2D,
  state: EnemyRenderState,
  chassisStamp: HTMLCanvasElement | null,
  chassisHalfSpan: number
): void {
  if (state.statuses.burrowed) {
    drawBurrowedMound25D(ctx, state);
    return;
  }

  const id = state.enemyId;
  const r = state.radius;
  const style = getCachedEnemyDerivedStyle(
    state.code,
    state.themeIsLight,
    state.canvasTheme,
    state.packPalette
  );
  const read = style.read;

  // Stun freezes stride progression and adds a high-frequency electric shudder
  const stunJitter =
    state.statuses.stun > 0
      ? Math.sin(state.time * 52 + state.seed) * 0.14 * state.statuses.stun
      : 0;
  const phase = state.stridePhase + (state.seed & 31) * 0.2;
  const gaitSin = Math.sin(phase);
  const gaitCos = Math.cos(phase);

  // Locomotion-specific heading sway & hover offset
  let bodyYaw = state.heading + stunJitter;
  let hoverOffsetY = 0;
  let squashX = 1;
  let squashY = 1;

  if (state.locomotion === 'stride') {
    bodyYaw += gaitSin * 0.085;
    squashX = 1 + Math.abs(gaitSin) * 0.04;
    squashY = 1 - Math.abs(gaitSin) * 0.03;
  } else if (state.locomotion === 'sprint') {
    bodyYaw += gaitSin * 0.11;
    squashX = 1.04 + Math.abs(gaitCos) * 0.06;
    squashY = 0.96 - Math.abs(gaitCos) * 0.04;
  } else if (state.locomotion === 'heavy') {
    const stomp = Math.abs(gaitSin);
    bodyYaw += gaitSin * 0.04;
    squashX = 1 - stomp * 0.035;
    squashY = 1 + stomp * 0.035;
  } else if (state.locomotion === 'hover') {
    const hoverWave = state.statuses.empSilenced
      ? 0
      : Math.sin(state.time * 4.4 + (state.seed & 15));
    hoverOffsetY = hoverWave * 1.35;
  } else if (state.locomotion === 'walker') {
    bodyYaw += gaitSin * 0.035;
  }

  // Ultra-fast single-save crowd LOD path for standard swarm units
  if (
    state.lod === 'low' &&
    !state.isBoss &&
    id !== 'riot_shielder' &&
    id !== 'tunnel_burrower'
  ) {
    ctx.save();
    if (hoverOffsetY !== 0) ctx.translate(0, hoverOffsetY);
    ctx.rotate(bodyYaw);
    ctx.scale(squashX * state.scale, squashY * state.scale);
    if (chassisStamp && typeof ctx.drawImage === 'function') {
      ctx.drawImage(
        chassisStamp,
        -chassisHalfSpan,
        -chassisHalfSpan,
        chassisHalfSpan * 2,
        chassisHalfSpan * 2
      );
    } else {
      buildProceduralChassisStamp(ctx, state);
    }
    ctx.restore();

    if (read.darkModeRimLight && r >= 7.4) {
      ctx.strokeStyle = read.darkModeRimLight;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(0, hoverOffsetY, r * state.scale * 0.94, Math.PI * 0.82, Math.PI * 1.68);
      ctx.stroke();
    }
    return;
  }

  ctx.save();
  if (hoverOffsetY !== 0) {
    ctx.translate(0, hoverOffsetY);
  }
  if (state.scale !== 1) {
    ctx.scale(state.scale, state.scale);
  }

  // 1. High-LOD under-chassis articulated legs / walker struts / hover thrusters
  if (state.lod === 'high') {
    ctx.save();
    ctx.rotate(bodyYaw);

    if (id === 'boss_siege_walker') {
      // 4 articulated diagonal exo-walker leg struts + mechanical footpads
      for (let i = 0; i < 4; i++) {
        const baseA = WALKER_LEG_ANGLES[i];
        const pairSwing = (i === 0 || i === 3 ? gaitSin : -gaitSin) * 0.22;
        const a = baseA + pairSwing;
        const kx = Math.cos(a) * r * 1.02;
        const ky = Math.sin(a) * r * 1.02;
        const fx = Math.cos(a + pairSwing * 0.45) * r * 1.28;
        const fy = Math.sin(a + pairSwing * 0.45) * r * 1.28;

        ctx.strokeStyle = state.colourSet.baseDark;
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(baseA) * r * 0.58, Math.sin(baseA) * r * 0.58);
        ctx.lineTo(kx, ky);
        ctx.lineTo(fx, fy);
        ctx.stroke();

        ctx.strokeStyle = state.colourSet.metal;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = style.primary;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === 'shambler' || id === 'sprinter' || id === 'hazmat' || id === 'field_medic') {
      // Alternating reaching arms / stride shoulders
      const reach = id === 'sprinter' ? r * 0.42 : r * 0.34;
      const swingL = gaitSin * reach;
      const swingR = -gaitSin * reach;
      ctx.fillStyle = style.darkLimb;
      ctx.beginPath();
      ctx.arc(r * 0.42 + swingL, -r * 0.72, r * 0.26, 0, Math.PI * 2);
      ctx.arc(r * 0.42 + swingR, r * 0.72, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'signal_jammer' || id === 'siphon_leech') {
      // Hover thruster flicker plume + undulating leech tail
      if (!state.statuses.empSilenced) {
        const flick = 0.65 + 0.35 * Math.sin(state.time * 24 + state.seed);
        ctx.fillStyle = id === 'signal_jammer' ? '#c084fc' : '#67e8f9';
        ctx.globalAlpha = 0.7 * flick;
        ctx.beginPath();
        ctx.moveTo(-r * 0.85, -r * 0.24);
        ctx.lineTo(-r * (1.35 + flick * 0.28), 0);
        ctx.lineTo(-r * 0.85, r * 0.24);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (id === 'siphon_leech') {
        // Scissoring front siphon mandibles
        const pinch = Math.abs(Math.sin(state.time * 6.5 + state.seed)) * 0.22;
        ctx.strokeStyle = '#a5f3fc';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(r * 0.88, -r * 0.22);
        ctx.lineTo(r * 1.34, -r * (0.34 - pinch));
        ctx.moveTo(r * 0.88, r * 0.22);
        ctx.lineTo(r * 1.34, r * (0.34 - pinch));
        ctx.stroke();
      }
    } else if (id === 'tunnel_burrower') {
      // Spinning multi-flute steel drill-auger nose cone
      const spin = Math.sin(state.stridePhase * 2.4 + state.time * 14);
      ctx.fillStyle = state.colourSet.metal;
      ctx.beginPath();
      ctx.moveTo(r * 1.48, 0);
      ctx.lineTo(r * 0.68, -r * 0.46);
      ctx.lineTo(r * 0.68, r * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = state.colourSet.baseDark;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(r * 0.78, -r * 0.32 * spin);
      ctx.lineTo(r * 1.24, r * 0.22 * spin);
      ctx.stroke();
    } else if (id === 'brood_mite') {
      // Rapid skittering chitin mandibles
      const skitter = gaitSin * 0.25;
      ctx.strokeStyle = style.brightTrim;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(r * 1.0, -r * 0.22);
      ctx.lineTo(r * 1.45, -r * (0.35 - skitter));
      ctx.moveTo(r * 1.0, r * 0.22);
      ctx.lineTo(r * 1.45, r * (0.35 - skitter));
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Blit Offscreen-Cached 2.5D Layered Chassis Stamp
  ctx.save();
  ctx.rotate(bodyYaw);
  ctx.scale(squashX, squashY);
  if (chassisStamp && typeof ctx.drawImage === 'function') {
    ctx.drawImage(
      chassisStamp,
      -chassisHalfSpan,
      -chassisHalfSpan,
      chassisHalfSpan * 2,
      chassisHalfSpan * 2
    );
  } else {
    buildProceduralChassisStamp(ctx, state);
  }

  // 3. Archetype-defining foreground articulated parts & pulsing cores
  if (id === 'riot_shielder') {
    // Always render Riot Shielder's signature curved 2.5D ballistic shield arc (low & high LOD)
    const sr = r * 1.14;
    const shieldDamaged = state.armorRatio < 0.72 || state.statuses.shred > 0;
    ctx.strokeStyle = state.colourSet.baseDark;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, sr, -0.9, 0.9);
    ctx.stroke();

    ctx.strokeStyle = shieldDamaged
      ? style.damagedShieldColor
      : state.packPalette.shieldArcColor;
    ctx.lineWidth = 2.6;
    if (shieldDamaged) ctx.setLineDash(SHIELD_DAMAGE_DASH);
    ctx.beginPath();
    ctx.arc(0, 0, sr, -0.88, 0.88);
    ctx.stroke();
    if (shieldDamaged) ctx.setLineDash(EMPTY_LINE_DASH);

    if (state.lod === 'high') {
      // Top-left bevel specular glint & visor slit on riot shield
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, sr + 0.5, -0.78, -0.15);
      ctx.stroke();
    }
  } else if (id === 'tunnel_burrower' && state.lod === 'low') {
    // Keep compact drill tip silhouette clear even at distant crowd LOD
    ctx.fillStyle = state.colourSet.metal;
    ctx.beginPath();
    ctx.moveTo(r * 1.4, 0);
    ctx.lineTo(r * 0.7, -r * 0.4);
    ctx.lineTo(r * 0.7, r * 0.4);
    ctx.closePath();
    ctx.fill();
  }

  if (state.lod === 'high') {
    if (id === 'armored_brute') {
      // Reciprocating heavy ballistic shoulder pauldrons
      const shift = gaitSin * r * 0.14;
      ctx.fillStyle = state.colourSet.metal;
      ctx.strokeStyle = read.outerContourStroke;
      ctx.lineWidth = 1;
      ctx.fillRect(-r * 0.22 + shift, -r * 0.98, r * 0.62, r * 0.3);
      ctx.strokeRect(-r * 0.22 + shift, -r * 0.98, r * 0.62, r * 0.3);
      ctx.fillRect(-r * 0.22 - shift, r * 0.68, r * 0.62, r * 0.3);
      ctx.strokeRect(-r * 0.22 - shift, r * 0.68, r * 0.62, r * 0.3);
    } else if (id === 'reactive_breacher') {
      // 6 distinct 2.5D ERA armor bricks (armed glow vs spent/cracked when shredded or acid-melted)
      const eraActive = state.statuses.shred <= 0 && state.statuses.acid <= 0;
      for (let i = 0; i < 6; i++) {
        const ba = -Math.PI * 0.66 + (i * Math.PI * 1.32) / 5;
        const bx = Math.cos(ba) * r * 0.78;
        const by = Math.sin(ba) * r * 0.78;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(ba);
        ctx.fillStyle = eraActive ? style.brightTrim : state.colourSet.baseDark;
        ctx.fillRect(-1.5, -2.4, 3.0, 4.8);
        if (eraActive) {
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(0.2, -0.8, 1.1, 1.6);
        }
        ctx.restore();
      }
    } else if (id === 'brood_carrier') {
      // 3 out-of-phase pulsing bioluminescent brood egg-sacs
      ctx.fillStyle = '#fbcfe8';
      for (let i = 0; i < CARRIER_SAC_RATIOS.length; i++) {
        const sac = CARRIER_SAC_RATIOS[i];
        const throb = 1 + 0.16 * Math.sin(state.time * 5.2 + sac[3]);
        ctx.beginPath();
        ctx.arc(r * sac[0], r * sac[1], r * sac[2] * throb, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === 'signal_jammer') {
      // Rotating 3-spoke dorsal ECM dish + violet core glow stamp
      const dishAngle = state.statuses.empSilenced
        ? 0.4
        : state.time * 3.8 + (state.seed & 7);
      ctx.save();
      ctx.rotate(dishAngle);
      ctx.strokeStyle = state.statuses.empSilenced ? '#64748b' : '#f3e8ff';
      ctx.lineWidth = 1.5;
      for (let s = 0; s < 3; s++) {
        const sa = (s * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(sa) * r * 0.48, Math.sin(sa) * r * 0.48);
        ctx.stroke();
      }
      ctx.restore();
      if (!state.statuses.empSilenced) {
        drawSoftGlow(ctx, 0, 0, r * 0.72, '#c084fc', 0.46);
      }
    } else if (id === 'field_medic') {
      const pulse = 0.5 + 0.5 * Math.sin(state.time * 4.2 + state.seed);
      drawSoftGlow(ctx, 0, 0, r * 0.78, '#34d399', 0.22 + pulse * 0.22);
    } else if (id === 'boss_juggernaut') {
      // Twin reciprocating hydraulic siege shoulder rams + molten reactor core
      const ram = gaitSin * r * 0.13;
      ctx.fillStyle = state.colourSet.metal;
      ctx.strokeStyle = read.bossOuterFrame;
      ctx.lineWidth = 1.4;
      ctx.fillRect(r * 0.08 + ram, -r * 0.98, r * 0.68, r * 0.28);
      ctx.strokeRect(r * 0.08 + ram, -r * 0.98, r * 0.68, r * 0.28);
      ctx.fillRect(r * 0.08 - ram, r * 0.7, r * 0.68, r * 0.28);
      ctx.strokeRect(r * 0.08 - ram, r * 0.7, r * 0.68, r * 0.28);
    } else if (id === 'boss_breach_commander') {
      // Rotating tactical rally radar mast + articulating vanguard pincer arms
      const pincer = Math.sin(phase * 1.2) * 0.14;
      ctx.strokeStyle = state.colourSet.metal;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(r * 0.54, -r * 0.48);
      ctx.lineTo(r * 1.08, -r * (0.36 - pincer));
      ctx.moveTo(r * 0.54, r * 0.48);
      ctx.lineTo(r * 1.08, r * (0.36 - pincer));
      ctx.stroke();

      ctx.save();
      ctx.translate(-r * 0.04, 0);
      ctx.rotate(state.time * 3.1);
      ctx.strokeStyle = state.packPalette.bossCoreColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-r * 0.34, 0);
      ctx.lineTo(r * 0.34, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Boss pulsing exposed reactor core (both LODs, cached radial glow stamp -> zero shadowBlur!)
  if (state.isBoss) {
    const corePulse = 0.75 + 0.25 * Math.sin(state.time * 5.6 + state.seed);
    const coreColor = state.packPalette.bossCoreColor;
    drawSoftGlow(ctx, 0, 0, r * 0.74 * corePulse, coreColor, 0.58);
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.26 * corePulse, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 4. World-space Top-Left Directional Rim-Light Highlight (keeps dark units crisp on Dark Mode)
  if (read.darkModeRimLight && (state.lod === 'high' || state.isBoss || r >= 7.4)) {
    ctx.strokeStyle = read.darkModeRimLight;
    ctx.lineWidth = state.isBoss ? 1.6 : 1.15;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, Math.PI * 0.82, Math.PI * 1.68);
    ctx.stroke();
  }

  ctx.restore();
}

// =============================================================================
// STATUS EFFECTS, ARMOR INTEGRITY, ENERGY SHIELDS & DEATH OVERLAYS
// =============================================================================

function drawProceduralStatusOverlay(
  ctx: CanvasRenderingContext2D,
  state: EnemyRenderState
): void {
  const baseR = state.radius * state.scale;
  const r = state.statuses.burrowed ? baseR * 0.75 : baseR;
  const st = state.statuses;

  ctx.save();

  // 1. Plated Armor Collar / Arc (cracks & dims visually as armor shreds)
  if (state.baseArmor >= 0.15 && !st.burrowed) {
    const integrity = state.armorRatio;
    const collarR = r + (state.isBoss ? 2.4 : 1.5);
    ctx.save();
    ctx.rotate(state.heading);
    ctx.strokeStyle =
      st.shred > 0
        ? state.effectSet.impact.sparkColor
        : state.packPalette.armorRimColor;
    ctx.globalAlpha = 0.35 + integrity * 0.55;
    ctx.lineWidth = state.isBoss ? 2.2 : 1.5;
    const dashed = integrity < 0.82 || st.shred > 0;
    if (dashed) {
      // Segmented cracked gaps widen as armor shreds (mutates scratch array in place -> zero GC)
      SCRATCH_ARMOR_DASH[0] = Math.max(2, 6 * integrity);
      SCRATCH_ARMOR_DASH[1] = 2.2 + (1 - integrity) * 4.5;
      ctx.setLineDash(SCRATCH_ARMOR_DASH);
    }
    ctx.beginPath();
    ctx.arc(0, 0, collarR, -Math.PI * 0.72, Math.PI * 0.72);
    ctx.stroke();
    if (dashed) ctx.setLineDash(EMPTY_LINE_DASH);
    ctx.restore();
  }

  // 2. Active Bio-Shield / Energy Barrier Dome (Siege-Walker & Siphon Leech)
  if (st.shieldRatio > 0) {
    const sr = r + (state.isBoss ? 5.6 : 3.2);
    const shieldColor =
      state.enemyId === 'siphon_leech' ? '#22d3ee' : '#a3e635';
    if (state.lod === 'high' || state.isBoss) {
      drawSoftGlow(ctx, 0, 0, sr * 1.25, shieldColor, 0.26 * st.shieldRatio);
    }
    ctx.strokeStyle = shieldColor;
    ctx.lineWidth = state.isBoss ? 2.6 : 1.9;
    ctx.globalAlpha = 0.55 + 0.45 * st.shieldRatio;
    traceRegularPolygon(ctx, 0, 0, sr, 6, state.time * 0.8);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // 3. Cryo / Slow / Freeze: Crystalline frost tint & ice facets (preserves silhouette)
  if (st.cryo > 0) {
    const iceColor = state.effectSet.shockwave.cryoRing;
    ctx.fillStyle = iceColor;
    ctx.globalAlpha = 0.18 * st.cryo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e0f2fe';
    ctx.globalAlpha = 0.75 * st.cryo;
    ctx.lineWidth = state.isBoss ? 1.9 : 1.35;
    ctx.beginPath();
    if (state.lod === 'high') {
      // Sharp crystalline ice facets hugging shoulder rims
      for (let i = 0; i < 3; i++) {
        const fa = state.heading + 0.9 + i * 2.1;
        const fx = Math.cos(fa) * r * 0.95;
        const fy = Math.sin(fa) * r * 0.95;
        ctx.moveTo(fx + Math.cos(fa) * 2.6, fy + Math.sin(fa) * 2.6);
        ctx.lineTo(fx + Math.cos(fa + 0.8) * 1.6, fy + Math.sin(fa + 0.8) * 1.6);
        ctx.lineTo(fx + Math.cos(fa - 0.8) * 1.6, fy + Math.sin(fa - 0.8) * 1.6);
        ctx.closePath();
      }
    } else {
      ctx.arc(0, 0, r + 1.6, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // 4. Acid / Corrosive: Dissolve rim tint + rising corrosive bubbles
  if (st.acid > 0) {
    const acidOuter = state.effectSet.impact.acidOuter;
    const acidCore = state.effectSet.impact.acidCore;
    ctx.strokeStyle = acidOuter;
    ctx.globalAlpha = 0.82 * st.acid;
    ctx.lineWidth = state.isBoss ? 2.0 : 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.1, 0, Math.PI * 2);
    ctx.stroke();

    if (state.lod === 'high') {
      const bPhase = state.time * 4.8 + state.seed * 0.13;
      ctx.fillStyle = acidCore;
      for (let b = 0; b < 2; b++) {
        const lift = ((bPhase + b * 0.5) % 1) * 4.2;
        const bx = (b === 0 ? -0.45 : 0.42) * r;
        const by = -r * 0.65 - lift;
        ctx.beginPath();
        ctx.arc(bx, by, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // 5. Burn / Pyro: Warm ember rim glint + sparse capped embers at close LOD
  if (st.burn > 0) {
    ctx.strokeStyle = state.effectSet.ember.burnRimRgba;
    ctx.lineWidth = state.isBoss ? 2.0 : 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 0.9, 0, Math.PI * 2);
    ctx.stroke();

    if (state.lod === 'high') {
      const ePhase = state.time * 6.2 + state.seed * 0.09;
      const lift = (ePhase % 1) * 4.6;
      const ex = Math.sin(ePhase) * r * 0.38;
      const ey = -r - 0.8 - lift;
      ctx.fillStyle = state.effectSet.ember.emberColor;
      ctx.beginPath();
      ctx.arc(ex, ey, 1.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 6. Rally Speed Aura Ring
  if (st.rallied) {
    ctx.strokeStyle = '#fb7185';
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, r + 3.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // 7. Stun / EMP Spark Flicker
  if (st.stun > 0 || st.empSilenced) {
    const sparkColor = st.empSilenced
      ? state.effectSet.shockwave.empRing
      : '#facc15';
    const jag = Math.sin(state.time * 38 + state.seed) * 2.2;
    ctx.strokeStyle = sparkColor;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-r * 0.65, -r * 0.35);
    ctx.lineTo(-r * 0.1, -r * 0.55 + jag);
    ctx.lineTo(r * 0.15, -r * 0.1 - jag);
    ctx.lineTo(r * 0.65, -r * 0.35);
    ctx.stroke();
  }

  // 8. Grounded Impact Hit-Flash (drawn strictly over body, preserving dark contact shadow!)
  const flash = Math.max(state.hitFlash, state.heavyFlash * 1.15);
  if (flash > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = state.heavyFlash > 0 ? 0.72 : 0.34 * clamp01(flash * 14);
    ctx.beginPath();
    ctx.arc(-0.4, -0.5, r * 0.88, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = state.effectSet.muzzleFlash.coreColor;
    ctx.globalAlpha = 0.82;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 0.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function drawProceduralDeathOverlay(
  ctx: CanvasRenderingContext2D,
  state: EnemyRenderState
): void {
  if (state.koProgress <= 0) return;
  const p = clamp01(state.koProgress);
  const expandR = state.radius * state.scale * (0.45 + (1 - p) * 1.15);
  const style = getCachedEnemyDerivedStyle(
    state.code,
    state.themeIsLight,
    state.canvasTheme,
    state.packPalette
  );

  ctx.save();
  // Expanding class-tinted fracture ring + crisp inner core flash
  ctx.strokeStyle = style.primary;
  ctx.globalAlpha = p * 0.85;
  ctx.lineWidth = state.isBoss ? 3.2 : 1.9;
  ctx.beginPath();
  ctx.arc(0, 0, expandR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = state.effectSet.muzzleFlash.coreColor;
  ctx.globalAlpha = p * 0.78;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.5, expandR * 0.62), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// =============================================================================
// THEME-MATCHED OVERHEAD HP, ARMOR & BIO-SHIELD BARS
// =============================================================================

function renderEnemyOverheadBarFast(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  isBoss: boolean,
  code: number,
  hpRatio: number,
  baseArmor: number,
  armorRatio: number,
  shieldRatio: number,
  shredded: boolean,
  read: EnemyThemeReadabilityTokens
): void {
  if (!isBoss) {
    if (code < 2 || code === 14) return;
    if (hpRatio >= 0.99 && shieldRatio <= 0 && !shredded) {
      return;
    }
  }

  const w = isBoss ? 40 : radius >= 9 ? 22 : 18;
  const h = isBoss ? 5.0 : 3.2;
  const hasArmorStrip = baseArmor >= 0.18;
  const totalH = h + (hasArmorStrip ? 1.8 : 0);
  const bx = x - w * 0.5;
  const by = y - radius - (isBoss ? 14 : 8.5);

  // Crisp dark armored outer halo so bars pop on bright Daylight ground, fire, and foam
  ctx.fillStyle = 'rgba(8, 12, 20, 0.86)';
  ctx.fillRect(bx - 1.5, by - 1.5, w + 3, totalH + 3);
  ctx.fillStyle = read.barTrackFill;
  ctx.fillRect(bx - 1, by - 1, w + 2, totalH + 2);
  ctx.strokeStyle = read.barBorderStroke;
  ctx.lineWidth = 0.85;
  ctx.strokeRect(bx - 1, by - 1, w + 2, totalH + 2);

  const hpClamped = clamp01(hpRatio);
  ctx.fillStyle = isBoss
    ? read.bossHpFill
    : hpClamped < 0.35
      ? read.hpLowFill
      : read.hpFill;
  ctx.fillRect(bx, by, w * hpClamped, h);

  if (hasArmorStrip) {
    ctx.fillStyle = shredded ? read.armorShreddedFill : read.armorFill;
    ctx.fillRect(bx, by + h + 0.3, w * clamp01(armorRatio), 1.5);
  }

  if (shieldRatio > 0) {
    ctx.fillStyle = read.barTrackFill;
    ctx.fillRect(bx - 0.5, by - 3.8, w + 1, 2.4);
    ctx.fillStyle = read.bioShieldFill;
    ctx.fillRect(bx, by - 3.5, w * clamp01(shieldRatio), 1.9);
  }
}

export function renderEnemyOverheadBar(
  ctx: CanvasRenderingContext2D,
  params: {
    x: number;
    y: number;
    radius: number;
    isBoss: boolean;
    code: number;
    hpRatio: number;
    baseArmor: number;
    armorRatio: number;
    shieldRatio: number;
    shredded: boolean;
    themeIsLight: boolean;
    canvasTheme: CanvasThemePalette & ResolvedCanvasThemeTokens;
    packPalette: EnemySpritePackDef;
  }
): void {
  const style = getCachedEnemyDerivedStyle(
    params.code,
    params.themeIsLight,
    params.canvasTheme,
    params.packPalette
  );
  renderEnemyOverheadBarFast(
    ctx,
    params.x,
    params.y,
    params.radius,
    params.isBoss,
    params.code,
    params.hpRatio,
    params.baseArmor,
    params.armorRatio,
    params.shieldRatio,
    params.shredded,
    style.read
  );
}

// =============================================================================
// STRICTLY CAPPED POOLED DEATH BURSTS (ZERO HEAP ALLOCATIONS / ZERO GC SPIKES)
// =============================================================================

export const ENEMY_DEATH_BURST_CAPS = {
  bossMaxChips: 8,
  bossMaxSparks: 10,
  heavyMaxChips: 4,
  heavyMaxSparks: 4,
  standardMaxChips: 2,
  standardMaxSparks: 2,
  denseCrowdThreshold: 65,
  extremeCrowdThreshold: 110,
} as const;

function resolveEnemyDeathColorIdx(
  enemyId: EnemyArchetype,
  packId: string
): { chipColorIdx: number; sparkColorIdx: number } {
  if (packId === 'cyber-swarm') {
    return { chipColorIdx: 20, sparkColorIdx: 3 };
  }
  switch (enemyId) {
    case 'hazmat':
    case 'boss_siege_walker':
      return { chipColorIdx: 9, sparkColorIdx: 12 };
    case 'armored_brute':
    case 'riot_shielder':
      return { chipColorIdx: 17, sparkColorIdx: 3 };
    case 'field_medic':
      return { chipColorIdx: 7, sparkColorIdx: 6 };
    case 'signal_jammer':
      return { chipColorIdx: 20, sparkColorIdx: 11 };
    case 'tunnel_burrower':
      return { chipColorIdx: 19, sparkColorIdx: 0 };
    case 'siphon_leech':
      return { chipColorIdx: 3, sparkColorIdx: 13 };
    case 'reactive_breacher':
    case 'boss_juggernaut':
    case 'boss_breach_commander':
      return { chipColorIdx: 14, sparkColorIdx: 0 };
    default:
      return { chipColorIdx: 2, sparkColorIdx: 1 };
  }
}

/**
 * Spawns class-matched & pack-matched pooled death fragments/sparks into the fixed
 * ring-buffer ParticlePool, scaling down automatically under dense swarm load so
 * particle caps are strictly respected with zero heap allocations.
 */
export function spawnEnemyDeathBurst(
  particles: ParticlePool,
  params: {
    enemyId: EnemyArchetype;
    isBoss: boolean;
    x: number;
    y: number;
    seed: number;
    aliveEnemyCount: number;
    enemyPackId: string;
  }
): { chipsSpawned: number; sparksSpawned: number } {
  const isHeavy =
    params.isBoss ||
    params.enemyId === 'armored_brute' ||
    params.enemyId === 'riot_shielder' ||
    params.enemyId === 'reactive_breacher' ||
    params.enemyId === 'brood_carrier';

  const crowdScale = params.isBoss
    ? 1
    : params.aliveEnemyCount >= ENEMY_DEATH_BURST_CAPS.extremeCrowdThreshold
      ? 0.35
      : params.aliveEnemyCount >= ENEMY_DEATH_BURST_CAPS.denseCrowdThreshold
        ? 0.55
        : 1;

  const chipTarget = Math.max(
    params.isBoss ? 4 : 1,
    Math.round(
      (params.isBoss
        ? ENEMY_DEATH_BURST_CAPS.bossMaxChips
        : isHeavy
          ? ENEMY_DEATH_BURST_CAPS.heavyMaxChips
          : ENEMY_DEATH_BURST_CAPS.standardMaxChips) * crowdScale
    )
  );
  const sparkTarget = Math.max(
    params.isBoss ? 5 : 1,
    Math.round(
      (params.isBoss
        ? ENEMY_DEATH_BURST_CAPS.bossMaxSparks
        : isHeavy
          ? ENEMY_DEATH_BURST_CAPS.heavyMaxSparks
          : ENEMY_DEATH_BURST_CAPS.standardMaxSparks) * crowdScale
    )
  );

  const { chipColorIdx, sparkColorIdx } = resolveEnemyDeathColorIdx(
    params.enemyId,
    params.enemyPackId
  );

  let chipsSpawned = 0;
  let sparksSpawned = 0;
  const baseAngle = (params.seed & 63) * 0.098;

  for (let i = 0; i < chipTarget; i++) {
    const a = baseAngle + (i * Math.PI * 2) / Math.max(1, chipTarget);
    const spd = (params.isBoss ? 78 : isHeavy ? 56 : 44) + ((i * 19) % 28);
    const ok = particles.spawn(
      PARTICLE_CHIP,
      params.x,
      params.y,
      Math.cos(a) * spd,
      Math.sin(a) * spd,
      params.isBoss ? 0.32 : 0.2,
      params.isBoss ? 3.4 : isHeavy ? 2.6 : 2.0,
      chipColorIdx,
      a,
      (i % 2 === 0 ? 1 : -1) * 9
    );
    if (ok) chipsSpawned++;
  }

  for (let i = 0; i < sparkTarget; i++) {
    const a = baseAngle + 0.4 + (i * Math.PI * 2) / Math.max(1, sparkTarget);
    const spd = (params.isBoss ? 115 : 62) + ((i * 29) % 42);
    const ok = particles.spawn(
      PARTICLE_SPARK,
      params.x,
      params.y,
      Math.cos(a) * spd,
      Math.sin(a) * spd,
      params.isBoss ? 0.28 : 0.18,
      params.isBoss ? 3.6 : 2.1,
      params.isBoss && i % 2 === 0 ? 0 : sparkColorIdx
    );
    if (ok) sparksSpawned++;
  }

  if (params.isBoss) {
    particles.spawn(PARTICLE_RING, params.x, params.y, 0, 0, 0.38, 42, sparkColorIdx);
  }

  return { chipsSpawned, sparksSpawned };
}

// =============================================================================
// PLUGGABLE ENEMY SPRITE PACK REGISTRY (PROCEDURAL + ATLAS)
// =============================================================================

export const STANDARD_ENEMY_SPRITE_PACK: EnemySpritePack = {
  id: 'default',
  label: 'Gritty Military 2.5D',
  version: '1.0.0',
  renderType: 'procedural',
  buildStaticShadowStamp: buildProceduralShadowStamp,
  buildStaticChassisStamp: buildProceduralChassisStamp,
  drawDynamicEnemy: drawProceduralDynamicEnemy,
  drawStatusOverlay: drawProceduralStatusOverlay,
  drawDeathOverlay: drawProceduralDeathOverlay,
};

export const CYBER_ENEMY_SPRITE_PACK: EnemySpritePack = {
  id: 'cyber-swarm',
  label: 'Synth-Infected 2.5D',
  version: '1.0.0',
  renderType: 'procedural',
  buildStaticShadowStamp: buildProceduralShadowStamp,
  buildStaticChassisStamp: buildProceduralChassisStamp,
  drawDynamicEnemy: drawProceduralDynamicEnemy,
  drawStatusOverlay: drawProceduralStatusOverlay,
  drawDeathOverlay: drawProceduralDeathOverlay,
};

const enemySpritePackRegistry = new Map<string, EnemySpritePack>([
  [STANDARD_ENEMY_SPRITE_PACK.id, STANDARD_ENEMY_SPRITE_PACK],
  [CYBER_ENEMY_SPRITE_PACK.id, CYBER_ENEMY_SPRITE_PACK],
]);

export function registerEnemySpritePack(pack: EnemySpritePack): void {
  if (!pack || typeof pack.id !== 'string' || !pack.id.trim()) return;
  enemySpritePackRegistry.set(pack.id, pack);
  markEnemySpritePackIdRegistered(pack.id);
  clearEnemyStampCache();
}

export function getRegisteredEnemySpritePack(
  id: unknown
): EnemySpritePack {
  if (typeof id === 'string' && enemySpritePackRegistry.has(id)) {
    return enemySpritePackRegistry.get(id)!;
  }
  return STANDARD_ENEMY_SPRITE_PACK;
}

/**
 * Helper to create a plug-and-play PNG/WebP Sprite-Atlas EnemySpritePack.
 * Looks up `<enemyId>:shadow`, `<enemyId>:body`, and `<enemyId>:walk:<0..3>` frames
 * in `atlasMeta.frames` and falls back gracefully to procedural 2.5D layers for any
 * unauthored frames or status overlays.
 */
export function createAtlasEnemySpritePack(opts: {
  id: string;
  label: string;
  version?: string;
  atlasMeta: {
    image?: CanvasImageSource | null;
    imageUrl?: string;
    tileSize?: number;
    frames?: Record<string, AtlasFrameRect>;
  };
}): EnemySpritePack {
  return {
    id: opts.id,
    label: opts.label,
    version: opts.version ?? '1.0.0',
    renderType: 'atlas',
    atlasMeta: opts.atlasMeta,
    buildStaticShadowStamp: (ctx, state) => {
      const img = opts.atlasMeta.image;
      const frame = opts.atlasMeta.frames?.[`${state.enemyId}:shadow`];
      if (img && frame && typeof ctx.drawImage === 'function') {
        const span = state.radius * 1.35;
        ctx.drawImage(
          img,
          frame.x,
          frame.y,
          frame.w,
          frame.h,
          -span + LIGHT_SHADOW_DX,
          -span + LIGHT_SHADOW_DY,
          span * 2,
          span * 2
        );
        return;
      }
      buildProceduralShadowStamp(ctx, state);
    },
    buildStaticChassisStamp: (ctx, state) => {
      const img = opts.atlasMeta.image;
      const frame = opts.atlasMeta.frames?.[`${state.enemyId}:body`];
      if (img && frame && typeof ctx.drawImage === 'function') {
        const span = state.radius * 1.25;
        ctx.drawImage(
          img,
          frame.x,
          frame.y,
          frame.w,
          frame.h,
          -span,
          -span,
          span * 2,
          span * 2
        );
        return;
      }
      buildProceduralChassisStamp(ctx, state);
    },
    drawDynamicEnemy: (ctx, state, chassisStamp, chassisHalfSpan) => {
      const img = opts.atlasMeta.image;
      const walkIdx = Math.abs(Math.floor(state.stridePhase)) & 3;
      const frame =
        opts.atlasMeta.frames?.[`${state.enemyId}:walk:${walkIdx}`] ??
        opts.atlasMeta.frames?.[`${state.enemyId}:body`];
      if (img && frame && !state.statuses.burrowed && typeof ctx.drawImage === 'function') {
        const span = state.radius * 1.25 * state.scale;
        ctx.save();
        ctx.rotate(state.heading);
        ctx.drawImage(
          img,
          frame.x,
          frame.y,
          frame.w,
          frame.h,
          -span,
          -span,
          span * 2,
          span * 2
        );
        ctx.restore();
        return;
      }
      drawProceduralDynamicEnemy(ctx, state, chassisStamp, chassisHalfSpan);
    },
    drawStatusOverlay: drawProceduralStatusOverlay,
    drawDeathOverlay: drawProceduralDeathOverlay,
  };
}

// =============================================================================
// UNIFIED ENTRYPOINT: renderEnemyUnit (Battlefield + Previews + Unit Tests)
// =============================================================================

export interface RenderEnemyUnitOptions {
  x: number;
  y: number;
  enemyId: EnemyArchetype;
  radius?: number;
  heading: number;
  stridePhase?: number;
  scale?: number;
  hpRatio?: number;
  baseArmor?: number;
  armorRatio?: number;
  hitFlash?: number;
  heavyFlash?: number;
  koProgress?: number;
  statuses?: Partial<EnemyStatusSnapshot>;
  lod?: EnemyLodTier;
  dprBucket?: number;
  seed?: number;
  visualTime: number;
  dt?: number;
  enemyPackId?: EnemySpritePackId | string;
  colourSetId?: ColourSetId | string;
  effectPackId?: EffectPackId | string;
  themeId?: ThemeId | string;
}

export function renderEnemyUnit(
  ctx: CanvasRenderingContext2D,
  opts: RenderEnemyUnitOptions
): void {
  const def = ENEMY_BY_ID[opts.enemyId];
  if (!def) return;

  const resolvedThemeId =
    opts.themeId ??
    (typeof document !== 'undefined'
      ? document.documentElement?.dataset?.theme
      : undefined) ??
    DEFAULT_THEME_ID;
  const theme = getThemePalette(resolvedThemeId);
  const canvasTheme = resolveLiveCanvasThemePalette(theme.id);
  const colourSetId = String(opts.colourSetId ?? 'theme-adaptive');
  const packPalette = getEnemySpritePack(opts.enemyPackId);
  const primaryColor = packPalette.colorsById[opts.enemyId] ?? def.color;
  const colourSet = resolveColourSetPalette(
    colourSetId,
    theme.id,
    primaryColor
  );
  const effectSet = getEffectSet(opts.effectPackId);
  const pack = getRegisteredEnemySpritePack(opts.enemyPackId);

  const radius = opts.radius ?? def.radius;
  const isBoss = Boolean(def.isBoss);
  const isMinion = Boolean(def.isMinion);
  const baseArmor = clamp01(opts.baseArmor ?? def.armor);
  const armorRatio = clamp01(opts.armorRatio ?? 1);
  const koProgress = clamp01(opts.koProgress ?? 0);
  const dprBucket = quantizeDprBucket(opts.dprBucket ?? 2);

  const statuses: EnemyStatusSnapshot = {
    burn: clamp01(opts.statuses?.burn ?? 0),
    cryo: clamp01(opts.statuses?.cryo ?? 0),
    acid: clamp01(opts.statuses?.acid ?? 0),
    shred: clamp01(opts.statuses?.shred ?? 0),
    stun: clamp01(opts.statuses?.stun ?? 0),
    empSilenced: Boolean(opts.statuses?.empSilenced),
    rallied: Boolean(opts.statuses?.rallied),
    marked: Boolean(opts.statuses?.marked),
    burrowed: Boolean(opts.statuses?.burrowed),
    shieldRatio: clamp01(opts.statuses?.shieldRatio ?? 0),
  };

  const state: EnemyRenderState = {
    enemyId: opts.enemyId,
    code: def.code,
    isBoss,
    isMinion,
    locomotion: getEnemyLocomotionKind(opts.enemyId),
    radius,
    heading: opts.heading,
    stridePhase: opts.stridePhase ?? 0,
    scale: opts.scale ?? 1,
    hpRatio: clamp01(opts.hpRatio ?? 1),
    armorRatio,
    baseArmor,
    hitFlash: clamp01(opts.hitFlash ?? 0),
    heavyFlash: clamp01(opts.heavyFlash ?? 0),
    koProgress,
    statuses,
    lod: opts.lod ?? 'high',
    seed: opts.seed ?? 0,
    time: opts.visualTime,
    dt: opts.dt ?? 0.016,
    themeIsLight: theme.isLight,
    packPalette,
    colourSet,
    effectSet,
    canvasTheme,
  };

  ctx.save();
  ctx.translate(opts.x, opts.y);

  if (koProgress > 0) {
    pack.drawDeathOverlay(ctx, state);
    ctx.restore();
    return;
  }

  // Layer 1: Offscreen-cached world-aligned top-left -> bottom-right grounded shadow
  const shadowStamp = getOrBakeEnemyStamp(pack, 'shadow', {
    enemyId: opts.enemyId,
    code: def.code,
    isBoss,
    isMinion,
    radius,
    themeId: theme.id,
    themeIsLight: theme.isLight,
    colourSetId,
    dprBucket,
    packPalette,
    colourSet,
    canvasTheme,
  });
  if (shadowStamp && typeof ctx.drawImage === 'function') {
    const sSpan = shadowStamp.halfWorldSpan;
    ctx.drawImage(shadowStamp.canvas, -sSpan, -sSpan, sSpan * 2, sSpan * 2);
  } else {
    pack.buildStaticShadowStamp(ctx, state);
  }

  // Layer 2: Offscreen-cached 2.5D chassis stamp + dynamic articulated limbs/rotors/cores
  const chassisStamp = getOrBakeEnemyStamp(pack, 'chassis', {
    enemyId: opts.enemyId,
    code: def.code,
    isBoss,
    isMinion,
    radius,
    themeId: theme.id,
    themeIsLight: theme.isLight,
    colourSetId,
    dprBucket,
    packPalette,
    colourSet,
    canvasTheme,
  });
  pack.drawDynamicEnemy(
    ctx,
    state,
    chassisStamp ? chassisStamp.canvas : null,
    chassisStamp ? chassisStamp.halfWorldSpan : radius + 5
  );

  // Layer 3: Integrated armor cracks, energy shields, frost/acid/burn/stun & grounded hit-flash
  pack.drawStatusOverlay(ctx, state);

  ctx.restore();
}

// =============================================================================
// ZERO-GC BATCHED BATTLEFIELD ENEMY POOL RENDERER (PASS 1 SWARM + PASS 2 BOSSES)
// =============================================================================

const SCRATCH_STATUSES: EnemyStatusSnapshot = {
  burn: 0,
  cryo: 0,
  acid: 0,
  shred: 0,
  stun: 0,
  empSilenced: false,
  rallied: false,
  marked: false,
  burrowed: false,
  shieldRatio: 0,
};

const SCRATCH_SHADOW_STAMPS: (CachedEnemyStamp | null)[] = new Array(24).fill(null);
const SCRATCH_CHASSIS_STAMPS: (CachedEnemyStamp | null)[] = new Array(24).fill(null);
const SCRATCH_COLOUR_SETS: (ColourSetPalette | null)[] = new Array(24).fill(null);
const SCRATCH_DERIVED_STYLES: (CachedEnemyDerivedStyle | null)[] = new Array(24).fill(null);
const SCRATCH_STAMP_READY: Uint8Array = new Uint8Array(24);

const SCRATCH_STATE: EnemyRenderState = {
  enemyId: ENEMY_BY_CODE[0].id,
  code: 0,
  isBoss: false,
  isMinion: false,
  locomotion: 'stride',
  radius: ENEMY_BY_CODE[0].radius,
  heading: 0,
  stridePhase: 0,
  scale: 1,
  hpRatio: 1,
  armorRatio: 1,
  baseArmor: 0,
  hitFlash: 0,
  heavyFlash: 0,
  koProgress: 0,
  statuses: SCRATCH_STATUSES,
  lod: 'high',
  seed: 0,
  time: 0,
  dt: 0.016,
  themeIsLight: false,
  packPalette: getEnemySpritePack('default'),
  colourSet: resolveColourSetPalette('theme-adaptive', DEFAULT_THEME_ID),
  effectSet: getEffectSet('default'),
  canvasTheme: resolveLiveCanvasThemePalette(DEFAULT_THEME_ID),
};

export interface RenderEnemyPool25DParams {
  pool: import('./pools').EnemyPool;
  cameraZoom: number;
  dpr: number;
  visualTime: number;
  dt: number;
  themeId: ThemeId | string;
  themeIsLight: boolean;
  canvasTheme: CanvasThemePalette & ResolvedCanvasThemeTokens;
  enemyPackId: EnemySpritePackId | string;
  packPalette: EnemySpritePackDef;
  colourSetId: ColourSetId | string;
  effectSet: EffectSet;
  /** Defaults to true; pass false when drawing overhead bars in a dedicated top pass above projectiles/VFX. */
  includeOverheadBars?: boolean;
}

export function renderEnemyPool25D(
  ctx: CanvasRenderingContext2D,
  params: RenderEnemyPool25DParams
): void {
  const pool = params.pool;
  const count = pool.activeCount;
  if (count === 0) return;
  const includeOverheadBars = params.includeOverheadBars !== false;

  const pack = getRegisteredEnemySpritePack(params.enemyPackId);
  const dprBucket = quantizeDprBucket(params.dpr * params.cameraZoom);
  const colourSetId = String(params.colourSetId || 'theme-adaptive');
  const themeId = String(params.themeId || DEFAULT_THEME_ID);
  const aliveCount = pool.aliveCount;

  SCRATCH_STAMP_READY.fill(0);

  const ensureCodeAssets = (code: number) => {
    if (SCRATCH_STAMP_READY[code] === 1) return;
    const def = ENEMY_BY_CODE[code] ?? ENEMY_BY_CODE[0];
    const primary = params.packPalette.colorsByCode[code] ?? def.color;
    const cs = resolveColourSetPalette(colourSetId, themeId, primary);
    SCRATCH_COLOUR_SETS[code] = cs;
    SCRATCH_DERIVED_STYLES[code] = getCachedEnemyDerivedStyle(
      code,
      params.themeIsLight,
      params.canvasTheme,
      params.packPalette
    );
    // Bake cached shadow & chassis stamps at canonical def.radius so state.scale
    // applies per-instance size jitter uniformly once across stamp + dynamic limbs.
    const bakeArgs = {
      enemyId: def.id,
      code,
      isBoss: Boolean(def.isBoss),
      isMinion: Boolean(def.isMinion),
      radius: def.radius,
      themeId,
      themeIsLight: params.themeIsLight,
      colourSetId,
      dprBucket,
      packPalette: params.packPalette,
      colourSet: cs,
      canvasTheme: params.canvasTheme,
    };
    SCRATCH_SHADOW_STAMPS[code] = getOrBakeEnemyStamp(pack, 'shadow', bakeArgs);
    SCRATCH_CHASSIS_STAMPS[code] = getOrBakeEnemyStamp(pack, 'chassis', bakeArgs);
    SCRATCH_STAMP_READY[code] = 1;
  };

  const activeList = pool.activeList;
  const types = pool.type;
  const isBossArr = pool.isBoss;
  const xs = pool.x;
  const ys = pool.y;
  const angles = pool.angle;
  const strides = pool.stridePhase;
  const radii = pool.radius;
  const hps = pool.hp;
  const maxHps = pool.maxHp;
  const armors = pool.armor;
  const hitFlashes = pool.hitFlash;
  const heavyFlashes = pool.heavyFlash;
  const koTimers = pool.koTimer;
  const burnTimers = pool.burnTimer;
  const slowTimers = pool.slowTimer;
  const slowFactors = pool.slowFactor;
  const acidTimers = pool.acidTimer;
  const shredTimers = pool.shredTimer;
  const shredAmounts = pool.shredAmount;
  const stunTimers = pool.stunTimer;
  const empTimers = pool.empSilenceTimer;
  const rallyTimers = pool.rallyTimer;
  const markTimers = pool.markTimer;
  const vulnTimers = pool.vulnTimer;
  const burrowedArr = pool.burrowed;
  const bioShieldHps = pool.bioShieldHp;
  const bioShieldMaxHps = pool.bioShieldMaxHp;
  const seeds = pool.seed;

  const defaultDef = ENEMY_BY_CODE[0];
  SCRATCH_STATE.time = params.visualTime;
  SCRATCH_STATE.dt = params.dt;
  SCRATCH_STATE.themeIsLight = params.themeIsLight;
  SCRATCH_STATE.packPalette = params.packPalette;
  SCRATCH_STATE.effectSet = params.effectSet;
  SCRATCH_STATE.canvasTheme = params.canvasTheme;

  let hasLiveBoss = false;

  const populateScratchForIdx = (
    idx: number,
    code: number,
    isBoss: boolean
  ): boolean => {
    const def = ENEMY_BY_CODE[code] ?? defaultDef;
    const r = radii[idx];
    ensureCodeAssets(code);

    const baseArmor = armors[idx];
    const burnT = burnTimers[idx];
    const slowT = slowTimers[idx];
    const acidT = acidTimers[idx];
    const shredT = shredTimers[idx];
    const stunT = stunTimers[idx];
    const empT = empTimers[idx];
    const rallyT = rallyTimers[idx];
    const shredAmt = shredT > 0 ? shredAmounts[idx] : 0;
    const shieldMax = bioShieldMaxHps[idx];
    const shieldHp = bioShieldHps[idx];
    const hitF = hitFlashes[idx];
    const heavyF = heavyFlashes[idx];
    const isBurrowed = burrowedArr[idx] === 1;
    const isMinion = Boolean(def.isMinion);

    SCRATCH_STATUSES.burn =
      burnT > 0 ? clamp01(0.45 + Math.min(0.55, burnT * 0.25)) : 0;
    SCRATCH_STATUSES.cryo =
      slowT > 0
        ? clamp01(Math.max(0.38, Math.min(1, slowFactors[idx] * 1.45)))
        : 0;
    SCRATCH_STATUSES.acid =
      acidT > 0 ? clamp01(0.48 + Math.min(0.52, acidT * 0.22)) : 0;
    SCRATCH_STATUSES.shred =
      shredT > 0 ? clamp01(Math.max(0.45, Math.min(1, shredAmt * 2.5))) : 0;
    SCRATCH_STATUSES.stun =
      stunT > 0 ? clamp01(0.55 + Math.min(0.45, stunT * 0.6)) : 0;
    SCRATCH_STATUSES.empSilenced = empT > 0;
    SCRATCH_STATUSES.rallied = rallyT > 0;
    SCRATCH_STATUSES.marked = markTimers[idx] > 0 || vulnTimers[idx] > 0;
    SCRATCH_STATUSES.burrowed = isBurrowed;
    SCRATCH_STATUSES.shieldRatio =
      shieldHp > 0 && shieldMax > 0 ? clamp01(shieldHp / shieldMax) : 0;

    const lod = computeEnemyLodTierFast(
      isBoss,
      isMinion,
      r,
      params.cameraZoom,
      aliveCount
    );

    SCRATCH_STATE.enemyId = def.id;
    SCRATCH_STATE.code = code;
    SCRATCH_STATE.isBoss = isBoss;
    SCRATCH_STATE.isMinion = isMinion;
    SCRATCH_STATE.locomotion = getEnemyLocomotionKind(def.id);
    SCRATCH_STATE.radius = def.radius;
    SCRATCH_STATE.heading = angles[idx];
    SCRATCH_STATE.stridePhase = strides[idx];
    SCRATCH_STATE.scale = def.radius > 0 ? r / def.radius : 1;
    SCRATCH_STATE.hpRatio = maxHps[idx] > 0 ? clamp01(hps[idx] / maxHps[idx]) : 0;
    SCRATCH_STATE.baseArmor = baseArmor;
    SCRATCH_STATE.armorRatio = computeEnemyArmorIntegrity(baseArmor, shredAmt);
    SCRATCH_STATE.hitFlash = hitF;
    SCRATCH_STATE.heavyFlash = heavyF;
    SCRATCH_STATE.koProgress =
      koTimers[idx] > 0 ? clamp01(koTimers[idx] / (isBoss ? 0.24 : 0.16)) : 0;
    SCRATCH_STATE.lod = lod;
    SCRATCH_STATE.seed = seeds[idx];
    SCRATCH_STATE.colourSet = SCRATCH_COLOUR_SETS[code]!;

    return (
      burnT > 0 ||
      slowT > 0 ||
      acidT > 0 ||
      shredT > 0 ||
      stunT > 0 ||
      empT > 0 ||
      rallyT > 0 ||
      shieldHp > 0 ||
      hitF > 0 ||
      heavyF > 0 ||
      (baseArmor >= 0.15 && !isBurrowed)
    );
  };

  // ===========================================================================
  // PASS 1: Standard & Escalation Swarm Units (strictly UNDER all Bosses)
  // ===========================================================================

  // 1A. Grounded world-aligned contact shadows (drawn beneath all swarm bodies)
  for (let k = 0; k < count; k++) {
    const idx = activeList[k];
    if (isBossArr[idx] === 1) {
      hasLiveBoss = true;
      continue;
    }
    if (koTimers[idx] > 0 || burrowedArr[idx] === 1) continue;
    const code = types[idx];
    ensureCodeAssets(code);
    const shadow = SCRATCH_SHADOW_STAMPS[code];
    if (shadow && typeof ctx.drawImage === 'function') {
      const defR = ENEMY_BY_CODE[code]?.radius ?? radii[idx];
      const sc = defR > 0 ? radii[idx] / defR : 1;
      const span = shadow.halfWorldSpan * sc;
      ctx.drawImage(
        shadow.canvas,
        xs[idx] - span,
        ys[idx] - span,
        span * 2,
        span * 2
      );
    }
  }

  // 1B. Articulated 2.5D chassis + moving limbs + status overlays + KO pops
  for (let k = 0; k < count; k++) {
    const idx = activeList[k];
    if (isBossArr[idx] === 1) continue;
    const code = types[idx];
    const hasOverlay = populateScratchForIdx(idx, code, false);
    const ex = xs[idx];
    const ey = ys[idx];

    ctx.translate(ex, ey);
    if (SCRATCH_STATE.koProgress > 0) {
      pack.drawDeathOverlay(ctx, SCRATCH_STATE);
    } else {
      const chassis = SCRATCH_CHASSIS_STAMPS[code];
      pack.drawDynamicEnemy(
        ctx,
        SCRATCH_STATE,
        chassis ? chassis.canvas : null,
        chassis ? chassis.halfWorldSpan : SCRATCH_STATE.radius + 5
      );
      if (hasOverlay) {
        pack.drawStatusOverlay(ctx, SCRATCH_STATE);
      }
    }
    ctx.translate(-ex, -ey);
  }

  // 1C. Non-boss theme-matched overhead HP + Armor + Bio-Shield bars (optional inline pass)
  if (includeOverheadBars) {
    for (let k = 0; k < count; k++) {
      const idx = activeList[k];
      if (isBossArr[idx] === 1 || koTimers[idx] > 0) continue;
      const code = types[idx];
      if (code < 2 || code === 14) continue;
      const hpRatio = maxHps[idx] > 0 ? hps[idx] / maxHps[idx] : 0;
      const shieldRatio =
        bioShieldHps[idx] > 0 && bioShieldMaxHps[idx] > 0
          ? bioShieldHps[idx] / bioShieldMaxHps[idx]
          : 0;
      const shredded = shredTimers[idx] > 0;
      if (hpRatio >= 0.99 && shieldRatio <= 0 && !shredded) continue;

      ensureCodeAssets(code);
      renderEnemyOverheadBarFast(
        ctx,
        xs[idx],
        ys[idx],
        radii[idx],
        false,
        code,
        hpRatio,
        armors[idx],
        computeEnemyArmorIntegrity(
          armors[idx],
          shredded ? shredAmounts[idx] : 0
        ),
        shieldRatio,
        shredded,
        SCRATCH_DERIVED_STYLES[code]!.read
      );
    }
  }

  // ===========================================================================
  // PASS 2: BOSS TOP Z-LAYER (strictly ABOVE all swarm units & bars)
  // ===========================================================================
  if (!hasLiveBoss) return;

  for (let k = 0; k < count; k++) {
    const idx = activeList[k];
    if (isBossArr[idx] !== 1) continue;
    const code = types[idx];
    const hasOverlay = populateScratchForIdx(idx, code, true);

    ctx.save();
    ctx.translate(xs[idx], ys[idx]);
    if (SCRATCH_STATE.koProgress > 0) {
      pack.drawDeathOverlay(ctx, SCRATCH_STATE);
    } else {
      const shadow = SCRATCH_SHADOW_STAMPS[code];
      if (shadow && typeof ctx.drawImage === 'function') {
        const span = shadow.halfWorldSpan * SCRATCH_STATE.scale;
        ctx.drawImage(shadow.canvas, -span, -span, span * 2, span * 2);
      } else {
        pack.buildStaticShadowStamp(ctx, SCRATCH_STATE);
      }

      const chassis = SCRATCH_CHASSIS_STAMPS[code];
      pack.drawDynamicEnemy(
        ctx,
        SCRATCH_STATE,
        chassis ? chassis.canvas : null,
        chassis ? chassis.halfWorldSpan : SCRATCH_STATE.radius + 8
      );
      if (hasOverlay) {
        pack.drawStatusOverlay(ctx, SCRATCH_STATE);
      }
    }
    ctx.restore();

    if (includeOverheadBars && SCRATCH_STATE.koProgress <= 0) {
      renderEnemyOverheadBarFast(
        ctx,
        xs[idx],
        ys[idx],
        radii[idx],
        true,
        code,
        SCRATCH_STATE.hpRatio,
        SCRATCH_STATE.baseArmor,
        SCRATCH_STATE.armorRatio,
        SCRATCH_STATE.statuses.shieldRatio,
        SCRATCH_STATE.statuses.shred > 0,
        SCRATCH_DERIVED_STYLES[code]!.read
      );
    }
  }
}

export interface RenderEnemyOverheadBarsParams {
  pool: import('./pools').EnemyPool;
  themeIsLight: boolean;
  canvasTheme: CanvasThemePalette & ResolvedCanvasThemeTokens;
  packPalette: EnemySpritePackDef;
}

/**
 * Dedicated top-layer pass drawing non-boss and boss overhead HP/Armor/Bio-Shield bars
 * AFTER projectiles, spinning blades, beams, and explosion rings so combat readability is never obscured.
 */
export function renderEnemyOverheadBars25D(
  ctx: CanvasRenderingContext2D,
  params: RenderEnemyOverheadBarsParams
): void {
  const pool = params.pool;
  const count = pool.activeCount;
  if (count === 0) return;

  const activeList = pool.activeList;
  const types = pool.type;
  const isBossArr = pool.isBoss;
  const xs = pool.x;
  const ys = pool.y;
  const radii = pool.radius;
  const hps = pool.hp;
  const maxHps = pool.maxHp;
  const armors = pool.armor;
  const koTimers = pool.koTimer;
  const shredTimers = pool.shredTimer;
  const shredAmounts = pool.shredAmount;
  const bioShieldHps = pool.bioShieldHp;
  const bioShieldMaxHps = pool.bioShieldMaxHp;

  let hasLiveBoss = false;

  // 1. Non-boss overhead bars
  for (let k = 0; k < count; k++) {
    const idx = activeList[k];
    if (isBossArr[idx] === 1) {
      if (koTimers[idx] <= 0) hasLiveBoss = true;
      continue;
    }
    if (koTimers[idx] > 0) continue;
    const code = types[idx];
    if (code < 2 || code === 14) continue;
    const hpRatio = maxHps[idx] > 0 ? hps[idx] / maxHps[idx] : 0;
    const shieldRatio =
      bioShieldHps[idx] > 0 && bioShieldMaxHps[idx] > 0
        ? bioShieldHps[idx] / bioShieldMaxHps[idx]
        : 0;
    const shredded = shredTimers[idx] > 0;
    if (hpRatio >= 0.99 && shieldRatio <= 0 && !shredded) continue;

    const style = getCachedEnemyDerivedStyle(
      code,
      params.themeIsLight,
      params.canvasTheme,
      params.packPalette
    );
    renderEnemyOverheadBarFast(
      ctx,
      xs[idx],
      ys[idx],
      radii[idx],
      false,
      code,
      hpRatio,
      armors[idx],
      computeEnemyArmorIntegrity(armors[idx], shredded ? shredAmounts[idx] : 0),
      shieldRatio,
      shredded,
      style.read
    );
  }

  // 2. Boss overhead bars strictly above non-boss bars
  if (!hasLiveBoss) return;
  for (let k = 0; k < count; k++) {
    const idx = activeList[k];
    if (isBossArr[idx] !== 1 || koTimers[idx] > 0) continue;
    const code = types[idx];
    const hpRatio = maxHps[idx] > 0 ? Math.max(0, Math.min(1, hps[idx] / maxHps[idx])) : 0;
    const shieldRatio =
      bioShieldHps[idx] > 0 && bioShieldMaxHps[idx] > 0
        ? Math.max(0, Math.min(1, bioShieldHps[idx] / bioShieldMaxHps[idx]))
        : 0;
    const shredded = shredTimers[idx] > 0;
    const style = getCachedEnemyDerivedStyle(
      code,
      params.themeIsLight,
      params.canvasTheme,
      params.packPalette
    );
    renderEnemyOverheadBarFast(
      ctx,
      xs[idx],
      ys[idx],
      radii[idx],
      true,
      code,
      hpRatio,
      armors[idx],
      computeEnemyArmorIntegrity(armors[idx], shredded ? shredAmounts[idx] : 0),
      shieldRatio,
      shredded,
      style.read
    );
  }
}


