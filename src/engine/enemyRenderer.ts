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
  BOSS_FLAG_ARMOR_SURGE,
  BOSS_FLAG_OVERHEAT_VULN,
  BOSS_FLAG_OVERLOAD_INVULN,
  BOSS_FLAG_PHASE_2,
  BOSS_FLAG_SPRINT_ACTIVE,
  BOSS_FLAG_STATIC_ANCHOR,
  BOSS_FLAG_TELEGRAPHING,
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
// COLOUR & GEOMETRY UTILITIES (ZERO EXTERNAL ASSETS, ZERO BLUR FILTERS)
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
    case 'boss_blitz_train':
    case 'boss_split_hydra_twin':
    case 'boss_sovereign_vanguard':
      return 'sprint';
    case 'armored_brute':
    case 'reactive_breacher':
    case 'boss_test_rig_mk1':
    case 'boss_ironclad_ram':
    case 'boss_hive_truck':
    case 'boss_signal_jammer':
    case 'boss_plague_vat':
    case 'boss_sapper_king':
    case 'boss_iron_wall':
    case 'boss_split_hydra':
    case 'boss_blacksite_sovereign':
    case 'boss_sovereign_herald':
      return 'heavy';
    case 'signal_jammer':
    case 'siphon_leech':
    case 'boss_kraken_hull':
    case 'boss_sovereign_disruptor':
      return 'hover';
    case 'tunnel_burrower':
      return 'burrow';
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
  const outlineBase = canvasTheme.terrain?.actorOutline || '#141923';
  if (themeIsLight) {
    // Light themes (Daylight, Solar Paper, Sandstorm Tan):
    // Dual-contrast dark slate armored contour (#141923) so silhouettes pop cleanly on sunlit earth/foam.
    return {
      outerContourStroke: packPalette.outlineStroke ?? outlineBase,
      outerContourWidth: 1.4,
      darkModeRimLight: null,
      bossOuterFrame: mixHex(primaryFill, '#141923', 0.86),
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
  // Pair dark armored contour (#141923) with crisp NW specular rim-light so units pop over tarmac & fire.
  return {
    outerContourStroke: packPalette.outlineStroke ?? '#141923',
    outerContourWidth: 1.35,
    darkModeRimLight: 'rgba(241, 245, 249, 0.50)',
    bossOuterFrame: '#141923',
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
  const primary = packPalette.colorsByCode[code] ?? def?.color ?? '#ef4444';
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
const CARRIER_SAC_RATIOS: readonly (readonly [number, number, number, number])[] = [
  [0.28, 0, 0.28, 0],
  [-0.28, -0.34, 0.25, 2.1],
  [-0.28, 0.34, 0.25, 4.2],
];
const SOVEREIGN_OUTRIGGER_ANGLES: readonly number[] = [
  Math.PI * 0.25,
  Math.PI * 0.75,
  -Math.PI * 0.75,
  -Math.PI * 0.25,
];
const EMPTY_LINE_DASH: number[] = [];
const SHIELD_DAMAGE_DASH: number[] = [4.5, 2.2];
const OVERHEAT_VULN_DASH: number[] = [5, 3];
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

  const margin = params.isBoss
    ? Math.max(10, params.radius * 0.46)
    : params.radius >= 8
      ? 6.5
      : 4.8;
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
// PROCEDURAL 2.5D ENEMY & BOSS RIG BUILDERS (ALL 27 LIVE ARCHETYPES)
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
    state.enemyId === 'signal_jammer' ||
    state.enemyId === 'siphon_leech' ||
    state.enemyId === 'boss_kraken_hull' ||
    state.enemyId === 'boss_sovereign_disruptor';
  const isHeavy =
    state.isBoss ||
    state.enemyId === 'armored_brute' ||
    state.enemyId === 'reactive_breacher' ||
    state.enemyId === 'brood_carrier';

  // Scale directional NW -> SE shadow offset by unit stature
  const statureScale = state.isBoss
    ? 1.34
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
        ? r * 0.96
        : r * 0.98;

  // Outer soft ambient penumbra (zero blur filters: 2 concentric alpha layers)
  ctx.save();
  ctx.fillStyle = state.canvasTheme.contactShadow;
  ctx.globalAlpha = state.themeIsLight
    ? isHover
      ? 0.36
      : 0.5
    : isHover
      ? 0.46
      : 0.66;
  ctx.beginPath();
  ctx.arc(dx * 1.05, dy * 1.05, shadowR * 1.12, 0, Math.PI * 2);
  ctx.fill();

  // Inner grounded core contact shadow
  ctx.globalAlpha = state.themeIsLight
    ? isHover
      ? 0.44
      : 0.7
    : isHover
      ? 0.58
      : 0.88;
  ctx.beginPath();
  ctx.arc(dx * 0.62, dy * 0.62, shadowR * 0.88, 0, Math.PI * 2);
  ctx.fill();

  // Boss ground presence ring so bosses separate effortlessly from dense packs on any theme
  if (state.isBoss) {
    const bossColor =
      state.packPalette.colorsById[state.enemyId] ??
      ENEMY_BY_ID[state.enemyId]?.color ??
      '#ef4444';
    ctx.globalAlpha = state.themeIsLight ? 0.24 : 0.3;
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
  } else if (id === 'boss_test_rig_mk1') {
    // Bootcamp Boss: Boxy yellow-amber proving-ground test tank with hazard-striped glacis & bolt-on test coupons
    // Heavy caterpillar track sponsons
    ctx.fillStyle = '#141923';
    ctx.fillRect(-r * 1.0, -r * 0.96, r * 1.98, r * 0.28);
    ctx.fillRect(-r * 1.0, r * 0.68, r * 1.98, r * 0.28);
    ctx.fillStyle = metalDark;
    ctx.fillRect(-r * 0.94, -r * 0.91, r * 1.86, r * 0.18);
    ctx.fillRect(-r * 0.94, r * 0.73, r * 1.86, r * 0.18);

    // Boxy armored hull with dual-contrast dark slate contour
    ctx.beginPath();
    ctx.moveTo(r * 0.98, -r * 0.58);
    ctx.lineTo(r * 0.98, r * 0.58);
    ctx.lineTo(r * 0.62, r * 0.74);
    ctx.lineTo(-r * 0.92, r * 0.74);
    ctx.lineTo(-r * 0.92, -r * 0.74);
    ctx.lineTo(r * 0.62, -r * 0.74);
    ctx.closePath();
    ctx.fillStyle = darkHull;
    ctx.fill();
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Raised NW-lit upper proving-ground deck
    ctx.fillStyle = primary;
    ctx.fillRect(-r * 0.8, -r * 0.62, r * 1.54, r * 1.2);
    ctx.strokeStyle = brightBevel;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, r * 0.56);
    ctx.lineTo(-r * 0.8, -r * 0.62);
    ctx.lineTo(r * 0.74, -r * 0.62);
    ctx.stroke();

    // Hazard-striped front glacis plate
    ctx.fillStyle = '#141923';
    ctx.fillRect(r * 0.44, -r * 0.54, r * 0.44, r * 1.08);
    ctx.strokeStyle = brightBevel;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let s = -2; s <= 2; s++) {
      const sy = s * r * 0.21;
      ctx.moveTo(r * 0.48, sy - r * 0.1);
      ctx.lineTo(r * 0.84, sy + r * 0.08);
    }
    ctx.stroke();

    // 4 bolt-on armor test panels along flanks
    ctx.fillStyle = metalPlate;
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 1.1;
    for (let side = -1; side <= 1; side += 2) {
      const py = side < 0 ? -r * 0.78 : r * 0.56;
      ctx.fillRect(-r * 0.68, py, r * 0.44, r * 0.22);
      ctx.strokeRect(-r * 0.68, py, r * 0.44, r * 0.22);
      ctx.fillRect(-r * 0.1, py, r * 0.44, r * 0.22);
      ctx.strokeRect(-r * 0.1, py, r * 0.44, r * 0.22);
    }

    // Central telemetry beacon ring socket
    ctx.beginPath();
    ctx.arc(-r * 0.12, 0, r * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = metalDark;
    ctx.fill();
    ctx.strokeStyle = state.packPalette.armorRimColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (id === 'boss_ironclad_ram') {
    // S-01 Boss: Heavy forward-swept V-wedge siege battering plough + twin hydraulic cylinders + rear exhaust stacks
    // Twin rear exhaust stacks
    ctx.fillStyle = '#141923';
    ctx.fillRect(-r * 1.18, -r * 0.66, r * 0.32, r * 0.32);
    ctx.fillRect(-r * 1.18, r * 0.34, r * 0.32, r * 0.32);
    ctx.fillStyle = metalPlate;
    ctx.fillRect(-r * 1.1, -r * 0.6, r * 0.2, r * 0.2);
    ctx.fillRect(-r * 1.1, r * 0.4, r * 0.2, r * 0.2);

    // Armored rear siege engine block
    ctx.beginPath();
    ctx.moveTo(r * 0.34, -r * 0.78);
    ctx.lineTo(-r * 0.94, -r * 0.86);
    ctx.lineTo(-r * 1.04, 0);
    ctx.lineTo(-r * 0.94, r * 0.86);
    ctx.lineTo(r * 0.34, r * 0.78);
    ctx.closePath();
    ctx.fillStyle = darkHull;
    ctx.fill();
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Beveled NW-lit burnt-orange engine carapace
    ctx.beginPath();
    ctx.moveTo(r * 0.24, -r * 0.62);
    ctx.lineTo(-r * 0.82, -r * 0.68);
    ctx.lineTo(-r * 0.82, r * 0.64);
    ctx.lineTo(r * 0.24, r * 0.58);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.strokeStyle = brightBevel;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Exposed twin hydraulic piston housings feeding the battering plough
    ctx.fillStyle = metalPlate;
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 1.2;
    ctx.fillRect(r * 0.08, -r * 0.54, r * 0.52, r * 0.24);
    ctx.strokeRect(r * 0.08, -r * 0.54, r * 0.52, r * 0.24);
    ctx.fillRect(r * 0.08, r * 0.3, r * 0.52, r * 0.24);
    ctx.strokeRect(r * 0.08, r * 0.3, r * 0.52, r * 0.24);

    // Massive forward-swept V-wedge siege battering plough
    ctx.beginPath();
    ctx.moveTo(r * 1.34, 0);
    ctx.lineTo(r * 0.22, -r * 1.08);
    ctx.lineTo(r * 0.04, -r * 0.82);
    ctx.lineTo(r * 0.54, 0);
    ctx.lineTo(r * 0.04, r * 0.82);
    ctx.lineTo(r * 0.22, r * 1.08);
    ctx.closePath();
    ctx.fillStyle = metalPlate;
    ctx.fill();
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Bright NW chisel bevel along upper plough blade
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(r * 0.24, -r * 1.0);
    ctx.lineTo(r * 1.28, -r * 0.02);
    ctx.stroke();
  } else if (id === 'boss_hive_truck') {
    // S-02 Boss: Elongated 6-wheel armored APC transport with twin rear split-bay troop hatches
    // 6 heavy armored wheels (3 per flank)
    ctx.fillStyle = '#141923';
    for (let i = -1; i <= 1; i++) {
      const wx = i * r * 0.68;
      ctx.fillRect(wx - r * 0.22, -r * 0.98, r * 0.44, r * 0.24);
      ctx.fillRect(wx - r * 0.22, r * 0.74, r * 0.44, r * 0.24);
    }

    // Elongated armored APC hull
    ctx.beginPath();
    ctx.moveTo(r * 1.22, -r * 0.44);
    ctx.lineTo(r * 1.22, r * 0.44);
    ctx.lineTo(r * 0.76, r * 0.76);
    ctx.lineTo(-r * 1.14, r * 0.76);
    ctx.lineTo(-r * 1.14, -r * 0.76);
    ctx.lineTo(r * 0.76, -r * 0.76);
    ctx.closePath();
    ctx.fillStyle = darkHull;
    ctx.fill();
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Upper crimson armored roof & forward cab hood
    ctx.fillStyle = primary;
    ctx.fillRect(-r * 1.02, -r * 0.64, r * 1.86, r * 1.24);
    ctx.strokeStyle = brightBevel;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 1.02, r * 0.56);
    ctx.lineTo(-r * 1.02, -r * 0.64);
    ctx.lineTo(r * 0.84, -r * 0.64);
    ctx.stroke();

    // Armored cab ballistic slit windshield
    ctx.fillStyle = '#141923';
    ctx.fillRect(r * 0.68, -r * 0.48, r * 0.26, r * 0.96);
    ctx.fillStyle = state.packPalette.visorAccent ?? '#fda4af';
    ctx.fillRect(r * 0.74, -r * 0.38, r * 0.1, r * 0.76);

    // Twin rear split-bay troop compartment doors
    ctx.fillStyle = metalDark;
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 1.4;
    ctx.fillRect(-r * 0.98, -r * 0.54, r * 1.04, r * 0.5);
    ctx.strokeRect(-r * 0.98, -r * 0.54, r * 1.04, r * 0.5);
    ctx.fillRect(-r * 0.98, r * 0.04, r * 1.04, r * 0.5);
    ctx.strokeRect(-r * 0.98, r * 0.04, r * 1.04, r * 0.5);
  } else if (id === 'boss_signal_jammer') {
    // S-03 Boss: Wide 8-wheel mobile EW command truck with dorsal ECM dish ring
    // 8 heavy 8x8 wheels (4 per flank)
    ctx.fillStyle = '#141923';
    for (let i = 0; i < 4; i++) {
      const wx = (-0.81 + i * 0.54) * r;
      ctx.fillRect(wx - r * 0.19, -r * 1.02, r * 0.38, r * 0.24);
      ctx.fillRect(wx - r * 0.19, r * 0.78, r * 0.38, r * 0.24);
    }

    // Wide EW Faraday-shielded carrier chassis
    ctx.beginPath();
    ctx.moveTo(r * 1.16, -r * 0.56);
    ctx.lineTo(r * 1.16, r * 0.56);
    ctx.lineTo(r * 0.82, r * 0.82);
    ctx.lineTo(-r * 1.1, r * 0.82);
    ctx.lineTo(-r * 1.1, -r * 0.82);
    ctx.lineTo(r * 0.82, -r * 0.82);
    ctx.closePath();
    ctx.fillStyle = darkHull;
    ctx.fill();
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Beveled violet EW command deck + cab
    ctx.fillStyle = primary;
    ctx.fillRect(-r * 0.98, -r * 0.7, r * 1.9, r * 1.36);
    ctx.fillStyle = '#141923';
    ctx.fillRect(r * 0.74, -r * 0.5, r * 0.22, r * 1.0);

    // Recessed dorsal cruciform radar/ECM turret well
    ctx.beginPath();
    ctx.arc(-r * 0.12, 0, r * 0.58, 0, Math.PI * 2);
    ctx.fillStyle = '#141923';
    ctx.fill();
    ctx.strokeStyle = brightBevel;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (id === 'boss_plague_vat') {
    // S-04 Boss: Heavy twin-cylinder pressurized bio-chemical tanker with lime sight-glasses & rear spray manifold
    // Rear 3-nozzle spray manifold bar
    ctx.fillStyle = metalDark;
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-r * 1.2, -r * 0.74, r * 0.22, r * 1.48);
    ctx.strokeRect(-r * 1.2, -r * 0.74, r * 0.22, r * 1.48);
    for (let n = -1; n <= 1; n++) {
      ctx.fillStyle = '#141923';
      ctx.fillRect(-r * 1.3, n * r * 0.52 - r * 0.1, r * 0.14, r * 0.2);
    }

    // Tanker bed frame + armored tractor cab nose
    ctx.beginPath();
    ctx.moveTo(r * 1.2, -r * 0.46);
    ctx.lineTo(r * 1.2, r * 0.46);
    ctx.lineTo(r * 0.76, r * 0.88);
    ctx.lineTo(-r * 0.98, r * 0.88);
    ctx.lineTo(-r * 0.98, -r * 0.88);
    ctx.lineTo(r * 0.76, -r * 0.88);
    ctx.closePath();
    ctx.fillStyle = '#141923';
    ctx.fill();

    // Forward CBRN armored tractor cab
    ctx.fillStyle = metalPlate;
    ctx.fillRect(r * 0.68, -r * 0.56, r * 0.44, r * 1.12);
    ctx.fillStyle = state.packPalette.hazmatCoreFill;
    ctx.fillRect(r * 0.86, -r * 0.38, r * 0.18, r * 0.76);

    // Twin parallel pressurized bio-chemical tanker cylinders
    for (let side = -1; side <= 1; side += 2) {
      const cy = side * r * 0.42;
      ctx.fillStyle = side < 0 ? primary : midHull;
      ctx.fillRect(-r * 0.84, cy - r * 0.34, r * 1.42, r * 0.68);
      ctx.beginPath();
      ctx.arc(-r * 0.84, cy, r * 0.34, Math.PI * 0.5, Math.PI * 1.5);
      ctx.arc(r * 0.58, cy, r * 0.34, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.fill();

      // Sight-glass channel housing
      ctx.fillStyle = '#141923';
      ctx.fillRect(-r * 0.74, cy - r * 0.11, r * 1.22, r * 0.22);
      ctx.fillStyle = '#ecfccb';
      ctx.fillRect(-r * 0.7, cy - r * 0.06, r * 1.14, r * 0.12);
    }

    // 3 dark-steel hazard containment hoops strapping across both cylinders
    ctx.fillStyle = metalDark;
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 1.1;
    for (let h = -1; h <= 1; h++) {
      const hx = (-0.14 + h * 0.46) * r;
      ctx.fillRect(hx - r * 0.07, -r * 0.82, r * 0.14, r * 1.64);
      ctx.strokeRect(hx - r * 0.07, -r * 0.82, r * 0.14, r * 1.64);
    }
  } else if (id === 'boss_kraken_hull') {
    // S-05 Boss: Broad amphibious hover-skirted dreadnought with curved hydro-prow & twin stern fan ducts
    // Inflated dark segmented hover-skirt apron + curved hydro-prow
    ctx.beginPath();
    ctx.moveTo(r * 1.26, 0);
    ctx.quadraticCurveTo(r * 0.96, -r * 1.06, -r * 0.3, -r * 1.08);
    ctx.lineTo(-r * 1.08, -r * 0.92);
    ctx.lineTo(-r * 1.08, r * 0.92);
    ctx.lineTo(-r * 0.3, r * 1.08);
    ctx.quadraticCurveTo(r * 0.96, r * 1.06, r * 1.26, 0);
    ctx.closePath();
    ctx.fillStyle = '#141923';
    ctx.fill();
    ctx.strokeStyle = metalPlate;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Inner beveled cyan naval dreadnought hull deck
    ctx.beginPath();
    ctx.moveTo(r * 1.04, 0);
    ctx.quadraticCurveTo(r * 0.78, -r * 0.84, -r * 0.28, -r * 0.86);
    ctx.lineTo(-r * 0.9, -r * 0.74);
    ctx.lineTo(-r * 0.9, r * 0.74);
    ctx.lineTo(-r * 0.28, r * 0.86);
    ctx.quadraticCurveTo(r * 0.78, r * 0.84, r * 1.04, 0);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.strokeStyle = brightBevel;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Bow V-breakwater coaming
    ctx.strokeStyle = '#f0f9ff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(r * 0.34, -r * 0.56);
    ctx.lineTo(r * 0.88, 0);
    ctx.lineTo(r * 0.34, r * 0.56);
    ctx.stroke();

    // Twin ducted stern fan cowlings
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      ctx.arc(-r * 0.82, side * r * 0.48, r * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = '#141923';
      ctx.fill();
      ctx.strokeStyle = metalPlate;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Central dorsal Bio-Shield emitter dome housing
    ctx.beginPath();
    ctx.arc(r * 0.08, 0, r * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = darkHull;
    ctx.fill();
    ctx.strokeStyle = '#cffafe';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else if (id === 'boss_sapper_king') {
    // S-06 Boss: Tracked combat-engineer siege rig with dorsal twin-tube EMP canister mortar rack
    // Wide armored excavator caterpillar tracks
    ctx.fillStyle = '#141923';
    ctx.fillRect(-r * 1.04, -r * 1.02, r * 2.02, r * 0.32);
    ctx.fillRect(-r * 1.04, r * 0.7, r * 2.02, r * 0.32);
    ctx.fillStyle = metalPlate;
    for (let g = -3; g <= 3; g++) {
      const gx = g * r * 0.26;
      ctx.fillRect(gx - r * 0.06, -r * 0.98, r * 0.12, r * 0.24);
      ctx.fillRect(gx - r * 0.06, r * 0.74, r * 0.12, r * 0.24);
    }

    // Heavy sapper orange & gunmetal combat-engineer hull
    ctx.beginPath();
    ctx.moveTo(r * 0.92, -r * 0.66);
    ctx.lineTo(r * 0.92, r * 0.66);
    ctx.lineTo(-r * 0.96, r * 0.72);
    ctx.lineTo(-r * 0.96, -r * 0.72);
    ctx.closePath();
    ctx.fillStyle = darkHull;
    ctx.fill();
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = primary;
    ctx.fillRect(-r * 0.84, -r * 0.6, r * 1.62, r * 1.16);

    // Front dozer bulkhead bar
    ctx.fillStyle = metalPlate;
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 1.4;
    ctx.fillRect(r * 0.72, -r * 0.76, r * 0.24, r * 1.52);
    ctx.strokeRect(r * 0.72, -r * 0.76, r * 0.24, r * 1.52);

    // Dorsal twin-tube EMP canister mortar rack
    ctx.fillStyle = '#141923';
    ctx.fillRect(-r * 0.68, -r * 0.48, r * 0.98, r * 0.96);
    for (let side = -1; side <= 1; side += 2) {
      const ty = side * r * 0.24;
      ctx.fillStyle = metalPlate;
      ctx.fillRect(-r * 0.58, ty - r * 0.15, r * 0.96, r * 0.3);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-r * 0.18, ty - r * 0.08, r * 0.34, r * 0.16);
    }
  } else if (id === 'boss_blitz_train') {
    // S-07 Boss: Streamlined armored bullet-locomotive with sloped cowcatcher & dorsal heat-sink vents
    // Elongated narrow-beam locomotive hull + sharp V-cowcatcher nose
    ctx.beginPath();
    ctx.moveTo(r * 1.38, 0);
    ctx.lineTo(r * 0.84, -r * 0.68);
    ctx.lineTo(-r * 1.22, -r * 0.68);
    ctx.lineTo(-r * 1.28, -r * 0.46);
    ctx.lineTo(-r * 1.28, r * 0.46);
    ctx.lineTo(-r * 1.22, r * 0.68);
    ctx.lineTo(r * 0.84, r * 0.68);
    ctx.closePath();
    ctx.fillStyle = darkHull;
    ctx.fill();
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Sloped steel V-cowcatcher grille
    ctx.beginPath();
    ctx.moveTo(r * 1.36, 0);
    ctx.lineTo(r * 0.82, -r * 0.64);
    ctx.lineTo(r * 0.68, 0);
    ctx.lineTo(r * 0.82, r * 0.64);
    ctx.closePath();
    ctx.fillStyle = metalPlate;
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(r * 0.82, -r * 0.58);
    ctx.lineTo(r * 1.32, 0);
    ctx.stroke();

    // Streamlined crimson locomotive spine carapace
    ctx.fillStyle = primary;
    ctx.fillRect(-r * 1.14, -r * 0.54, r * 1.9, r * 1.04);
    ctx.strokeStyle = brightBevel;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 1.14, -r * 0.54);
    ctx.lineTo(r * 0.76, -r * 0.54);
    ctx.stroke();

    // Armored locomotive cab visor
    ctx.fillStyle = '#141923';
    ctx.fillRect(r * 0.46, -r * 0.42, r * 0.24, r * 0.84);

    // 4 recessed dorsal heat-sink radiator vent bays along spine
    ctx.fillStyle = '#141923';
    for (let v = 0; v < 4; v++) {
      const vx = (-0.98 + v * 0.34) * r;
      ctx.fillRect(vx, -r * 0.32, r * 0.24, r * 0.64);
    }
  } else if (id === 'boss_iron_wall') {
    // S-08 Boss: Ultra-wide interlocking 3-panel Roman-phalanx siege bulwark + dorsal rally mast
    // Tracked rear command pusher chassis
    ctx.fillStyle = darkHull;
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 2.4;
    ctx.fillRect(-r * 0.94, -r * 0.82, r * 1.24, r * 1.64);
    ctx.strokeRect(-r * 0.94, -r * 0.82, r * 1.24, r * 1.64);

    ctx.fillStyle = primary;
    ctx.fillRect(-r * 0.82, -r * 0.68, r * 1.0, r * 1.36);

    // Left & Right angled Roman-phalanx wing tower-shields (ultra-wide lateral span)
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      ctx.moveTo(r * 0.68, side * r * 0.42);
      ctx.lineTo(r * 0.34, side * r * 1.26);
      ctx.lineTo(r * 0.02, side * r * 1.18);
      ctx.lineTo(r * 0.32, side * r * 0.36);
      ctx.closePath();
      ctx.fillStyle = side < 0 ? shadeHex(primary, 0.14) : midHull;
      ctx.fill();
      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Gold/steel phalanx shield trim bar
      ctx.strokeStyle = read.bossCommandTrim;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(r * 0.56, side * r * 0.5);
      ctx.lineTo(r * 0.28, side * r * 1.14);
      ctx.stroke();
    }

    // Overlapping center keystone ballistic bulwark shield
    ctx.fillStyle = metalPlate;
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 2.4;
    ctx.fillRect(r * 0.38, -r * 0.56, r * 0.54, r * 1.12);
    ctx.strokeRect(r * 0.38, -r * 0.56, r * 0.54, r * 1.12);

    // Keystone vision slit & central boss emblem
    ctx.fillStyle = '#141923';
    ctx.fillRect(r * 0.66, -r * 0.36, r * 0.12, r * 0.72);
    ctx.fillStyle = read.bossCommandTrim;
    ctx.fillRect(r * 0.46, -r * 0.44, r * 0.12, r * 0.88);

    // Dorsal rally mast housing
    ctx.beginPath();
    ctx.arc(-r * 0.26, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = '#141923';
    ctx.fill();
    ctx.strokeStyle = read.bossCommandTrim;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (id === 'boss_split_hydra') {
    // S-09 Boss: Twin-hull catamaran siege rig with two symmetrical teal cores & central magnetic coupling seam
    // Magnetic coupling bridge struts across open central channel
    ctx.fillStyle = '#141923';
    ctx.fillRect(-r * 0.58, -r * 0.32, r * 0.32, r * 0.64);
    ctx.fillRect(r * 0.12, -r * 0.32, r * 0.32, r * 0.64);
    ctx.fillStyle = metalPlate;
    ctx.fillRect(-r * 0.5, -r * 0.26, r * 0.16, r * 0.52);
    ctx.fillRect(r * 0.2, -r * 0.26, r * 0.16, r * 0.52);

    // Symmetrical Port (-Y) and Starboard (+Y) catamaran hulls
    for (let side = -1; side <= 1; side += 2) {
      const cy = side * r * 0.64;
      ctx.beginPath();
      ctx.moveTo(r * 1.24, cy);
      ctx.lineTo(r * 0.48, cy - r * 0.36);
      ctx.lineTo(-r * 1.04, cy - r * 0.34);
      ctx.lineTo(-r * 1.14, cy);
      ctx.lineTo(-r * 1.04, cy + r * 0.34);
      ctx.lineTo(r * 0.48, cy + r * 0.36);
      ctx.closePath();
      ctx.fillStyle = side < 0 ? primary : midHull;
      ctx.fill();
      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 2.3;
      ctx.stroke();

      // Hull reactor socket
      ctx.beginPath();
      ctx.arc(r * 0.06, cy, r * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = '#141923';
      ctx.fill();
      ctx.strokeStyle = '#99f6e4';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  } else if (id === 'boss_split_hydra_twin') {
    // S-09 Sub-Boss: Detached sleek single-core half-hull skimmer with energized inner split rail
    ctx.beginPath();
    ctx.moveTo(r * 1.28, -r * 0.14);
    ctx.lineTo(r * 0.44, -r * 0.84);
    ctx.lineTo(-r * 1.04, -r * 0.72);
    ctx.lineTo(-r * 1.12, r * 0.26);
    ctx.lineTo(r * 0.72, r * 0.3);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Energized inner magnetic split rail along +Y edge
    ctx.fillStyle = '#141923';
    ctx.fillRect(-r * 0.94, r * 0.12, r * 1.56, r * 0.2);
    ctx.fillStyle = '#5eead4';
    ctx.fillRect(-r * 0.88, r * 0.16, r * 1.44, r * 0.1);

    // Single skimmer reactor socket
    ctx.beginPath();
    ctx.arc(r * 0.06, -r * 0.24, r * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = '#141923';
    ctx.fill();
    ctx.strokeStyle = '#ccfbf1';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (id === 'boss_blacksite_sovereign') {
    // S-10 Apex Boss (Phase 1 Orbital Bastion base stamp): Massive octagonal command fortress + 4 corner outriggers
    // 4 deployed diagonal corner stabilizer outriggers + seismic anchor pads
    for (let i = 0; i < 4; i++) {
      const a = SOVEREIGN_OUTRIGGER_ANGLES[i];
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = '#141923';
      ctx.fillRect(r * 0.62, -r * 0.2, r * 0.62, r * 0.4);
      ctx.fillStyle = metalPlate;
      ctx.fillRect(r * 0.68, -r * 0.13, r * 0.48, r * 0.26);
      ctx.fillStyle = primary;
      ctx.fillRect(r * 1.04, -r * 0.24, r * 0.2, r * 0.48);
      ctx.restore();
    }

    // Heavy outer octagonal ablative siege shell
    traceRegularPolygon(ctx, 0, 0, r * 1.06, 8, Math.PI / 8);
    ctx.fillStyle = '#141923';
    ctx.fill();

    traceRegularPolygon(ctx, 0, 0, r * 0.98, 8, Math.PI / 8);
    ctx.fillStyle = darkHull;
    ctx.fill();
    ctx.strokeStyle = read.bossCommandTrim;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Raised NW-beveled crimson bastion armor plates
    traceRegularPolygon(ctx, -r * 0.05, -r * 0.05, r * 0.8, 8, Math.PI / 8);
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.strokeStyle = brightBevel;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Central armored Omega vault ring
    traceRegularPolygon(ctx, 0, 0, r * 0.48, 8, 0);
    ctx.fillStyle = '#141923';
    ctx.fill();
    ctx.strokeStyle = state.packPalette.armorRimColor;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else if (id === 'boss_sovereign_vanguard') {
    // S-10 Phase-3 Sub-Boss: Sharp arrowhead assault shard with twin forward kinetic blades
    ctx.beginPath();
    ctx.moveTo(r * 1.34, -r * 0.2);
    ctx.lineTo(r * 0.72, -r * 0.14);
    ctx.lineTo(r * 0.72, r * 0.14);
    ctx.lineTo(r * 1.34, r * 0.2);
    ctx.lineTo(-r * 0.88, r * 0.98);
    ctx.lineTo(-r * 0.64, 0);
    ctx.lineTo(-r * 0.88, -r * 0.98);
    ctx.closePath();
    ctx.fillStyle = darkHull;
    ctx.fill();
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Swept crimson arrowhead upper plates + metallic twin forward blades
    ctx.beginPath();
    ctx.moveTo(r * 1.18, -r * 0.18);
    ctx.lineTo(-r * 0.68, -r * 0.74);
    ctx.lineTo(-r * 0.44, 0);
    ctx.lineTo(-r * 0.68, r * 0.74);
    ctx.lineTo(r * 1.18, r * 0.18);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(r * 0.74, -r * 0.26, r * 0.56, r * 0.1);
    ctx.fillRect(r * 0.74, r * 0.16, r * 0.56, r * 0.1);
  } else if (id === 'boss_sovereign_disruptor') {
    // S-10 Phase-3 Sub-Boss: Faceted hex-prism EW core
    traceRegularPolygon(ctx, 0, 0, r * 1.04, 6, 0);
    ctx.fillStyle = '#141923';
    ctx.fill();

    traceRegularPolygon(ctx, 0, 0, r * 0.94, 6, 0);
    ctx.fillStyle = darkHull;
    ctx.fill();
    ctx.strokeStyle = brightBevel;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    traceRegularPolygon(ctx, -r * 0.04, -r * 0.04, r * 0.72, 6, Math.PI / 6);
    ctx.fillStyle = primary;
    ctx.fill();

    // Central EW prism lens
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = '#141923';
    ctx.fill();
    ctx.strokeStyle = '#f3e8ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (id === 'boss_sovereign_herald') {
    // S-10 Phase-3 Sub-Boss: Heavy cruciform (+ shaped) command core
    ctx.beginPath();
    const armW = r * 0.42;
    const armL = r * 1.14;
    ctx.moveTo(armL, -armW);
    ctx.lineTo(armL, armW);
    ctx.lineTo(armW, armW);
    ctx.lineTo(armW, armL);
    ctx.lineTo(-armW, armL);
    ctx.lineTo(-armW, armW);
    ctx.lineTo(-armL, armW);
    ctx.lineTo(-armL, -armW);
    ctx.lineTo(-armW, -armW);
    ctx.lineTo(-armW, -armL);
    ctx.lineTo(armW, -armL);
    ctx.lineTo(armW, -armW);
    ctx.closePath();
    ctx.fillStyle = darkHull;
    ctx.fill();
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Inner beveled warm-amber cruciform plate
    ctx.fillStyle = primary;
    ctx.fillRect(-r * 0.96, -r * 0.28, r * 1.92, r * 0.56);
    ctx.fillRect(-r * 0.28, -r * 0.96, r * 0.56, r * 1.92);

    // Central command rally spire socket
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = '#141923';
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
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

function drawSovereignPhase2Hull(
  ctx: CanvasRenderingContext2D,
  state: EnemyRenderState,
  style: CachedEnemyDerivedStyle,
  gaitSin: number
): void {
  const r = state.radius;
  const primary = style.primary;
  const darkHull = shadeHex(primary, -0.46);
  const brightBevel = shadeHex(primary, 0.36);
  const metalPlate = state.colourSet.metal;
  const isCyber = state.packPalette.id === 'cyber-swarm';

  // 1. Twin roaring rear plasma thrusters (unveiled after outer bastion shell is shed)
  const flick = 0.78 + 0.22 * Math.sin(state.time * 26 + state.seed);
  for (let side = -1; side <= 1; side += 2) {
    const ty = side * r * 0.44;
    ctx.fillStyle = isCyber ? '#22d3ee' : '#fb7185';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(-r * 0.96, ty - r * 0.18);
    ctx.lineTo(-r * (1.46 + flick * 0.24), ty);
    ctx.lineTo(-r * 0.96, ty + r * 0.18);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff1f2';
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.moveTo(-r * 0.96, ty - r * 0.09);
    ctx.lineTo(-r * (1.24 + flick * 0.14), ty);
    ctx.lineTo(-r * 0.96, ty + r * 0.09);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 2. Twin heavy articulated assault treads (reciprocating slightly with heavy gait)
  const treadOffset = ((state.stridePhase * 0.35) % 1) * r * 0.28;
  for (let side = -1; side <= 1; side += 2) {
    const shift = side * gaitSin * r * 0.05;
    const ty = side < 0 ? -r * 1.02 : r * 0.68;
    ctx.fillStyle = '#141923';
    ctx.fillRect(-r * 1.04 + shift, ty, r * 2.04, r * 0.34);
    ctx.fillStyle = metalPlate;
    for (let c = -3; c <= 3; c++) {
      const cx = c * r * 0.28 + treadOffset * (side < 0 ? 1 : -1) + shift;
      if (cx >= -r * 0.96 && cx <= r * 0.9) {
        ctx.fillRect(cx - r * 0.05, ty + r * 0.05, r * 0.1, r * 0.24);
      }
    }
  }

  // 3. Angular shed-shell Breach Assault core chassis + twin forward breach fangs
  ctx.beginPath();
  ctx.moveTo(r * 1.26, -r * 0.36);
  ctx.lineTo(r * 0.78, -r * 0.18);
  ctx.lineTo(r * 0.78, r * 0.18);
  ctx.lineTo(r * 1.26, r * 0.36);
  ctx.lineTo(r * 0.68, r * 0.74);
  ctx.lineTo(-r * 0.96, r * 0.72);
  ctx.lineTo(-r * 1.06, 0);
  ctx.lineTo(-r * 0.96, -r * 0.72);
  ctx.lineTo(r * 0.68, -r * 0.74);
  ctx.closePath();
  ctx.fillStyle = darkHull;
  ctx.fill();
  ctx.strokeStyle = '#141923';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Raised crimson-obsidian assault breastplates
  ctx.beginPath();
  ctx.moveTo(r * 1.08, -r * 0.32);
  ctx.lineTo(r * 0.62, -r * 0.6);
  ctx.lineTo(-r * 0.82, -r * 0.56);
  ctx.lineTo(-r * 0.82, r * 0.56);
  ctx.lineTo(r * 0.62, r * 0.6);
  ctx.lineTo(r * 1.08, r * 0.32);
  ctx.lineTo(r * 0.64, 0);
  ctx.closePath();
  ctx.fillStyle = primary;
  ctx.fill();
  ctx.strokeStyle = brightBevel;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 4. Blazing exposed crimson-white central Omega reactor core
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
  ctx.fillStyle = '#141923';
  ctx.fill();
  ctx.strokeStyle = '#fecdd3';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  const corePulse = 0.84 + 0.16 * Math.sin(state.time * 8.4 + state.seed);
  const omegaGlow = isCyber ? '#22d3ee' : '#fb7185';
  drawSoftGlow(ctx, 0, 0, r * 0.98 * corePulse, omegaGlow, 0.76);

  ctx.save();
  ctx.rotate(state.time * 4.4);
  ctx.strokeStyle = '#fda4af';
  ctx.lineWidth = 1.8;
  for (let p = 0; p < 4; p++) {
    const pa = (p * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(pa) * r * 0.22, Math.sin(pa) * r * 0.22);
    ctx.lineTo(Math.cos(pa) * r * 0.44, Math.sin(pa) * r * 0.44);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = omegaGlow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.31 * corePulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff1f2';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.18 * corePulse, 0, Math.PI * 2);
  ctx.fill();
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
  const pFlags = state.phaseFlags ?? 0;
  const isBossOrSub = state.isBoss || id.startsWith('boss_');
  const style = getCachedEnemyDerivedStyle(
    state.code,
    state.themeIsLight,
    state.canvasTheme,
    state.packPalette
  );
  const read = style.read;
  const isCyber = state.packPalette.id === 'cyber-swarm';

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

  if ((pFlags & BOSS_FLAG_STATIC_ANCHOR) !== 0) {
    // Anchored Orbital Bastion holds rock-steady without gait wobble
    squashX = 1;
    squashY = 1;
  } else if (state.locomotion === 'stride') {
    bodyYaw += gaitSin * 0.085;
    squashX = 1 + Math.abs(gaitSin) * 0.04;
    squashY = 1 - Math.abs(gaitSin) * 0.03;
  } else if (state.locomotion === 'sprint') {
    bodyYaw += gaitSin * (isBossOrSub ? 0.035 : 0.11);
    squashX = 1.03 + Math.abs(gaitCos) * (isBossOrSub ? 0.03 : 0.06);
    squashY = 0.97 - Math.abs(gaitCos) * (isBossOrSub ? 0.02 : 0.04);
  } else if (state.locomotion === 'heavy') {
    const stomp = Math.abs(gaitSin);
    bodyYaw += gaitSin * (isBossOrSub ? 0.022 : 0.04);
    squashX = 1 - stomp * 0.028;
    squashY = 1 + stomp * 0.028;
  } else if (state.locomotion === 'hover') {
    const hoverWave = state.statuses.empSilenced
      ? 0
      : Math.sin(state.time * 4.4 + (state.seed & 15));
    hoverOffsetY = hoverWave * 1.35;
  } else if (state.locomotion === 'walker') {
    bodyYaw += gaitSin * 0.035;
  }

  if ((pFlags & BOSS_FLAG_SPRINT_ACTIVE) !== 0) {
    squashX *= 1.05;
    squashY *= 0.96;
  }

  // Ultra-fast single-save crowd LOD path for standard swarm units
  if (
    state.lod === 'low' &&
    !isBossOrSub &&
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

  // 1. Under-chassis articulated legs, claws, pistons & thruster plumes
  if (state.lod === 'high' || isBossOrSub) {
    ctx.save();
    ctx.rotate(bodyYaw);

    if (id === 'shambler' || id === 'sprinter' || id === 'hazmat' || id === 'field_medic') {
      const reach = id === 'sprinter' ? r * 0.42 : r * 0.34;
      const swingL = gaitSin * reach;
      const swingR = -gaitSin * reach;
      ctx.fillStyle = style.darkLimb;
      ctx.beginPath();
      ctx.arc(r * 0.42 + swingL, -r * 0.72, r * 0.26, 0, Math.PI * 2);
      ctx.arc(r * 0.42 + swingR, r * 0.72, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'signal_jammer' || id === 'siphon_leech') {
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
      const skitter = gaitSin * 0.25;
      ctx.strokeStyle = style.brightTrim;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(r * 1.0, -r * 0.22);
      ctx.lineTo(r * 1.45, -r * (0.35 - skitter));
      ctx.moveTo(r * 1.0, r * 0.22);
      ctx.lineTo(r * 1.45, r * (0.35 - skitter));
      ctx.stroke();
    } else if (id === 'boss_ironclad_ram') {
      // Twin rear exhaust stack ember plumes
      const puff = 0.6 + 0.4 * Math.sin(state.time * 18 + state.seed);
      ctx.fillStyle = '#fb923c';
      ctx.globalAlpha = 0.68 * puff;
      ctx.beginPath();
      ctx.arc(-r * (1.28 + puff * 0.14), -r * 0.5, r * 0.18, 0, Math.PI * 2);
      ctx.arc(-r * (1.28 + (1 - puff) * 0.14), r * 0.5, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (id === 'boss_sapper_king') {
      // Articulated front mine-clearing claw pincers ahead of dozer bulkhead
      const pinch = Math.sin(phase * 1.3 + state.time * 2.2) * 0.14;
      for (let side = -1; side <= 1; side += 2) {
        const yBase = side * r * 0.48;
        const yTip = side * r * (0.34 - pinch);
        ctx.strokeStyle = '#141923';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(r * 0.84, yBase);
        ctx.lineTo(r * 1.16, side * r * 0.56);
        ctx.lineTo(r * 1.38, yTip);
        ctx.stroke();

        ctx.strokeStyle = state.colourSet.metal;
        ctx.lineWidth = 2.1;
        ctx.stroke();
      }
    } else if (id === 'boss_blitz_train') {
      // Reciprocating locomotive side drive rods + Sprint overdrive stern jet flames
      const rodShift = gaitSin * r * 0.18;
      ctx.strokeStyle = state.colourSet.metal;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.84 + rodShift, -r * 0.78);
      ctx.lineTo(r * 0.48 + rodShift, -r * 0.78);
      ctx.moveTo(-r * 0.84 - rodShift, r * 0.78);
      ctx.lineTo(r * 0.48 - rodShift, r * 0.78);
      ctx.stroke();

      if ((pFlags & BOSS_FLAG_SPRINT_ACTIVE) !== 0) {
        const jet = 0.75 + 0.25 * Math.sin(state.time * 32);
        ctx.fillStyle = '#fb923c';
        ctx.globalAlpha = 0.88;
        ctx.beginPath();
        ctx.moveTo(-r * 1.24, -r * 0.42);
        ctx.lineTo(-r * (1.76 + jet * 0.28), 0);
        ctx.lineTo(-r * 1.24, r * 0.42);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(-r * 1.24, -r * 0.2);
        ctx.lineTo(-r * (1.52 + jet * 0.18), 0);
        ctx.lineTo(-r * 1.24, r * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    } else if (id === 'boss_split_hydra_twin' || id === 'boss_sovereign_vanguard') {
      // High-velocity rear skimmer / arrowhead thruster wake plume
      const flick = 0.7 + 0.3 * Math.sin(state.time * 26 + state.seed);
      ctx.fillStyle =
        id === 'boss_split_hydra_twin'
          ? isCyber
            ? '#67e8f9'
            : '#2dd4bf'
          : '#fb7185';
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      const wy = id === 'boss_split_hydra_twin' ? -r * 0.22 : 0;
      ctx.moveTo(-r * 0.88, wy - r * 0.24);
      ctx.lineTo(-r * (1.48 + flick * 0.22), wy);
      ctx.lineTo(-r * 0.88, wy + r * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // 2. Blit Offscreen-Cached 2.5D Layered Chassis Stamp (or Dynamic Phase 2 Sovereign Hull!)
  ctx.save();
  ctx.rotate(bodyYaw);
  ctx.scale(squashX, squashY);

  const isSovereignPhase2 =
    id === 'boss_blacksite_sovereign' && (pFlags & BOSS_FLAG_PHASE_2) !== 0;

  if (isSovereignPhase2) {
    drawSovereignPhase2Hull(ctx, state, style, gaitSin);
  } else if (chassisStamp && typeof ctx.drawImage === 'function') {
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

  // 3. Archetype-defining foreground articulated parts & bespoke boss cores
  if (id === 'riot_shielder') {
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
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, sr + 0.5, -0.78, -0.15);
      ctx.stroke();
    }
  } else if (id === 'tunnel_burrower' && state.lod === 'low') {
    ctx.fillStyle = state.colourSet.metal;
    ctx.beginPath();
    ctx.moveTo(r * 1.4, 0);
    ctx.lineTo(r * 0.7, -r * 0.4);
    ctx.lineTo(r * 0.7, r * 0.4);
    ctx.closePath();
    ctx.fill();
  }

  if (state.lod === 'high' || isBossOrSub) {
    if (id === 'armored_brute') {
      const shift = gaitSin * r * 0.14;
      ctx.fillStyle = state.colourSet.metal;
      ctx.strokeStyle = read.outerContourStroke;
      ctx.lineWidth = 1;
      ctx.fillRect(-r * 0.22 + shift, -r * 0.98, r * 0.62, r * 0.3);
      ctx.strokeRect(-r * 0.22 + shift, -r * 0.98, r * 0.62, r * 0.3);
      ctx.fillRect(-r * 0.22 - shift, r * 0.68, r * 0.62, r * 0.3);
      ctx.strokeRect(-r * 0.22 - shift, r * 0.68, r * 0.62, r * 0.3);
    } else if (id === 'reactive_breacher') {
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
      ctx.fillStyle = '#fbcfe8';
      for (let i = 0; i < CARRIER_SAC_RATIOS.length; i++) {
        const sac = CARRIER_SAC_RATIOS[i];
        const throb = 1 + 0.16 * Math.sin(state.time * 5.2 + sac[3]);
        ctx.beginPath();
        ctx.arc(r * sac[0], r * sac[1], r * sac[2] * throb, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === 'signal_jammer') {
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
    } else if (id === 'boss_test_rig_mk1') {
      // Top rotary telemetry beacon arm + amber proving-ground calibration strobe
      const strobe = 0.65 + 0.35 * Math.sin(state.time * 7.2);
      const beaconColor = isCyber ? '#22d3ee' : '#fef08a';
      ctx.save();
      ctx.translate(-r * 0.12, 0);
      ctx.rotate(state.time * 3.6);
      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(-r * 0.34, 0);
      ctx.lineTo(r * 0.34, 0);
      ctx.stroke();
      ctx.strokeStyle = beaconColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      drawSoftGlow(ctx, -r * 0.12, 0, r * 0.62 * strobe, beaconColor, 0.55);
      ctx.fillStyle = beaconColor;
      ctx.beginPath();
      ctx.arc(-r * 0.12, 0, r * 0.18 * strobe, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'boss_ironclad_ram') {
      // Reciprocating twin hydraulic piston rods + molten siege furnace core
      const ram =
        Math.sin(phase * 1.4) * r * 0.08 +
        ((pFlags & BOSS_FLAG_ARMOR_SURGE) !== 0 ? r * 0.08 : 0);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(r * 0.16 + ram, -r * 0.46, r * 0.38, r * 0.08);
      ctx.fillRect(r * 0.16 + ram, r * 0.38, r * 0.38, r * 0.08);

      const coreColor =
        (pFlags & BOSS_FLAG_ARMOR_SURGE) !== 0
          ? '#fde047'
          : isCyber
            ? '#22d3ee'
            : '#fb923c';
      const pulse = 0.78 + 0.22 * Math.sin(state.time * 6.0 + state.seed);
      drawSoftGlow(ctx, -r * 0.22, 0, r * 0.68 * pulse, coreColor, 0.58);
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(-r * 0.22, 0, r * 0.22 * pulse, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'boss_hive_truck') {
      // Twin rear split-bay troop hatches (glowing & swung ajar during BOSS_FLAG_TELEGRAPHING!)
      const bayOpen = (pFlags & BOSS_FLAG_TELEGRAPHING) !== 0;
      if (bayOpen) {
        const glowCol = isCyber ? '#22d3ee' : '#fbbf24';
        drawSoftGlow(ctx, -r * 0.72, 0, r * 0.78, glowCol, 0.68);
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(-r * 0.96, -r * 0.38, r * 0.74, r * 0.76);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-r * 0.88, -r * 0.22, r * 0.52, r * 0.44);

        // Ajar swung bay hatch leaves
        for (let side = -1; side <= 1; side += 2) {
          ctx.save();
          ctx.translate(-r * 0.98, side * r * 0.52);
          ctx.rotate(side * -0.42);
          ctx.fillStyle = state.colourSet.metal;
          ctx.strokeStyle = '#141923';
          ctx.lineWidth = 1.3;
          ctx.fillRect(-r * 0.36, -r * 0.1, r * 0.44, r * 0.2);
          ctx.strokeRect(-r * 0.36, -r * 0.1, r * 0.44, r * 0.2);
          ctx.restore();
        }
      }

      // Alternating twin roof caution strobes
      const strobeA = Math.sin(state.time * 9.5) > 0;
      const onCol = isCyber ? '#22d3ee' : '#fef08a';
      const offCol = '#fb7185';
      ctx.fillStyle = strobeA ? onCol : offCol;
      ctx.beginPath();
      ctx.arc(r * 0.38, -r * 0.44, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = strobeA ? offCol : onCol;
      ctx.beginPath();
      ctx.arc(r * 0.38, r * 0.44, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'boss_signal_jammer') {
      // Rotating cruciform (4-arm) radar/ECM dish array + twin whip antennas
      const dishAngle = state.statuses.empSilenced
        ? 0.35
        : state.time * 2.3 + (state.seed & 7);
      const ewColor = state.statuses.empSilenced
        ? '#64748b'
        : isCyber
          ? '#22d3ee'
          : '#e9d5ff';

      ctx.save();
      ctx.translate(-r * 0.12, 0);
      ctx.rotate(dishAngle);
      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, 0);
      ctx.lineTo(r * 0.56, 0);
      ctx.moveTo(0, -r * 0.56);
      ctx.lineTo(0, r * 0.56);
      ctx.stroke();

      ctx.strokeStyle = ewColor;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // 4 parabolic transceiver reflector arcs at cruciform tips
      for (let a = 0; a < 4; a++) {
        const ra = (a * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.58, ra - 0.24, ra + 0.24);
        ctx.stroke();
      }
      ctx.restore();

      // Twin rear whip antennas
      const whipSway = gaitSin * r * 0.1;
      ctx.strokeStyle = state.colourSet.metal;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.96, -r * 0.64);
      ctx.lineTo(-r * 1.36, -r * 0.78 + whipSway);
      ctx.moveTo(-r * 0.96, r * 0.64);
      ctx.lineTo(-r * 1.36, r * 0.78 + whipSway);
      ctx.stroke();

      if (!state.statuses.empSilenced) {
        const boost = (pFlags & BOSS_FLAG_TELEGRAPHING) !== 0 ? 0.76 : 0.52;
        drawSoftGlow(ctx, -r * 0.12, 0, r * 0.76, '#c084fc', boost);
      }
    } else if (id === 'boss_plague_vat') {
      // Pulsing lime sight-glass reagent levels + 3 rear manifold caustic spray puffs
      const limeGlow = isCyber ? '#22d3ee' : '#a3e635';
      for (let side = -1; side <= 1; side += 2) {
        const slosh = 0.68 + 0.32 * Math.sin(state.time * 4.8 + side * 1.2);
        const cy = side * r * 0.42;
        ctx.fillStyle = limeGlow;
        ctx.fillRect(-r * 0.68, cy - r * 0.06, r * 1.1 * slosh, r * 0.12);
      }
      drawSoftGlow(ctx, -r * 0.12, 0, r * 0.78, limeGlow, 0.46);

      // Rear 3-nozzle spray mist puffs
      const mist = 0.5 + 0.5 * Math.sin(state.time * 8.5 + state.seed);
      ctx.fillStyle = limeGlow;
      ctx.globalAlpha = 0.42 + mist * 0.25;
      for (let n = -1; n <= 1; n++) {
        ctx.beginPath();
        ctx.arc(
          -r * (1.36 + mist * 0.12),
          n * r * 0.52,
          r * (0.14 + mist * 0.05),
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (id === 'boss_kraken_hull') {
      // Twin spinning ducted stern fans + dorsal Bio-Shield emitter dome crown
      const fanSpin = state.time * 13;
      for (let side = -1; side <= 1; side += 2) {
        ctx.save();
        ctx.translate(-r * 0.82, side * r * 0.48);
        ctx.rotate(fanSpin * side);
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-r * 0.22, 0);
        ctx.lineTo(r * 0.22, 0);
        ctx.moveTo(0, -r * 0.22);
        ctx.lineTo(0, r * 0.22);
        ctx.stroke();
        ctx.restore();
      }

      const domeColor = isCyber ? '#67e8f9' : '#22d3ee';
      const domePulse = 0.78 + 0.22 * Math.sin(state.time * 5.4);
      drawSoftGlow(ctx, r * 0.08, 0, r * 0.74 * domePulse, domeColor, 0.56);
      ctx.strokeStyle = '#ecfeff';
      ctx.lineWidth = 1.6;
      for (let a = 0; a < 3; a++) {
        const sa = state.time * 1.9 + (a * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(r * 0.08, 0, r * 0.32, sa, sa + 0.9);
        ctx.stroke();
      }
      ctx.fillStyle = '#ecfeff';
      ctx.beginPath();
      ctx.arc(r * 0.08, 0, r * 0.16 * domePulse, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'boss_sapper_king') {
      // Twin-tube dorsal EMP mortar muzzle charge (brightens sharply when telegraphing lob!)
      const charging = (pFlags & BOSS_FLAG_TELEGRAPHING) !== 0;
      const empCol = charging ? '#fde047' : '#22d3ee';
      const pulse = 0.75 + 0.25 * Math.sin(state.time * (charging ? 18 : 6));
      for (let side = -1; side <= 1; side += 2) {
        const my = side * r * 0.24;
        ctx.fillStyle = empCol;
        ctx.beginPath();
        ctx.arc(r * 0.34, my, r * (charging ? 0.16 : 0.11) * pulse, 0, Math.PI * 2);
        ctx.fill();
      }
      drawSoftGlow(
        ctx,
        r * 0.16,
        0,
        r * (charging ? 0.85 : 0.58),
        empCol,
        charging ? 0.72 : 0.45
      );
    } else if (id === 'boss_blitz_train') {
      // 4 dorsal heat-sink radiator vents: Normal vs Sprint Overdrive vs Overheat Exposed!
      const sprinting = (pFlags & BOSS_FLAG_SPRINT_ACTIVE) !== 0;
      const overheated = (pFlags & BOSS_FLAG_OVERHEAT_VULN) !== 0;
      const ventCol = sprinting
        ? '#fef08a'
        : overheated
          ? '#fff1f2'
          : isCyber
            ? '#22d3ee'
            : '#fb923c';
      const pulse = 0.75 + 0.25 * Math.sin(state.time * (sprinting || overheated ? 16 : 6));

      for (let v = 0; v < 4; v++) {
        const vx = (-0.94 + v * 0.34) * r;
        ctx.fillStyle = ventCol;
        const vh = overheated ? r * 0.54 : r * 0.44;
        ctx.fillRect(vx, -vh * 0.5, r * 0.16, vh);
      }
      drawSoftGlow(
        ctx,
        -r * 0.24,
        0,
        r * (sprinting || overheated ? 0.96 : 0.65) * pulse,
        sprinting ? '#fb923c' : overheated ? '#f43f5e' : ventCol,
        sprinting || overheated ? 0.76 : 0.46
      );
    } else if (id === 'boss_iron_wall') {
      // Dorsal rotating tactical rally beacon mast + NW phalanx specular rim
      const beaconCol = isCyber ? '#22d3ee' : '#fde047';
      const pulse = 0.76 + 0.24 * Math.sin(state.time * 5.2);
      ctx.save();
      ctx.translate(-r * 0.26, 0);
      ctx.rotate(state.time * 2.4);
      ctx.strokeStyle = beaconCol;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-r * 0.26, 0);
      ctx.lineTo(r * 0.26, 0);
      ctx.moveTo(0, -r * 0.26);
      ctx.lineTo(0, r * 0.26);
      ctx.stroke();
      ctx.restore();

      drawSoftGlow(ctx, -r * 0.26, 0, r * 0.68 * pulse, beaconCol, 0.52);
    } else if (id === 'boss_split_hydra') {
      // Twin symmetrical glowing teal reactor cores + volatile central magnetic coupling seam!
      const coreCol = isCyber ? '#67e8f9' : '#5eead4';
      const pulse = 0.78 + 0.22 * Math.sin(state.time * 6.8);
      for (let side = -1; side <= 1; side += 2) {
        const cy = side * r * 0.64;
        drawSoftGlow(ctx, r * 0.06, cy, r * 0.52 * pulse, coreCol, 0.58);
        ctx.fillStyle = '#ccfbf1';
        ctx.beginPath();
        ctx.arc(r * 0.06, cy, r * 0.16 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crackling central magnetic coupling seam along y = 0
      const jag = Math.sin(state.time * 34 + state.seed) * r * 0.11;
      ctx.strokeStyle = '#ccfbf1';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-r * 0.66, 0);
      ctx.lineTo(-r * 0.22, jag);
      ctx.lineTo(r * 0.22, -jag);
      ctx.lineTo(r * 0.64, 0);
      ctx.stroke();
    } else if (id === 'boss_split_hydra_twin') {
      // Single blazing half-hull core + energized split rail sparks
      const coreCol = isCyber ? '#67e8f9' : '#5eead4';
      const pulse = 0.8 + 0.2 * Math.sin(state.time * 7.5 + state.seed);
      drawSoftGlow(ctx, r * 0.06, -r * 0.24, r * 0.58 * pulse, coreCol, 0.6);
      ctx.fillStyle = '#ccfbf1';
      ctx.beginPath();
      ctx.arc(r * 0.06, -r * 0.24, r * 0.18 * pulse, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'boss_blacksite_sovereign') {
      if (!isSovereignPhase2) {
        // Phase 1: 3 slowly counter-rotating segmented orbital shield arcs circling the fortress!
        const arcOuterCol = isCyber ? '#22d3ee' : '#fb7185';
        const arcInnerCol = '#fde047';
        const rotA = state.time * 0.85;
        const rotB = -state.time * 1.35;

        ctx.strokeStyle = '#141923';
        ctx.lineWidth = 4.2;
        for (let s = 0; s < 2; s++) {
          const a0 = rotA + s * Math.PI;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.22, a0, a0 + 1.15);
          ctx.stroke();
        }
        ctx.strokeStyle = arcOuterCol;
        ctx.lineWidth = 2.4;
        for (let s = 0; s < 2; s++) {
          const a0 = rotA + s * Math.PI;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.22, a0, a0 + 1.15);
          ctx.stroke();
        }

        // 3rd counter-rotating inner orbital shield arc
        ctx.strokeStyle = '#141923';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.1, rotB, rotB + 1.55);
        ctx.stroke();
        ctx.strokeStyle = arcInnerCol;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.1, rotB, rotB + 1.55);
        ctx.stroke();

        // Phase 1 armored central bastion core
        const p1Pulse = 0.78 + 0.22 * Math.sin(state.time * 5.2);
        const coreCol = isCyber ? '#22d3ee' : '#fbbf24';
        drawSoftGlow(ctx, 0, 0, r * 0.72 * p1Pulse, coreCol, 0.56);
        ctx.fillStyle = coreCol;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.24 * p1Pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      // Overload Transition: High-tension white-crimson reactor corona & fracture arcs across hull!
      if ((pFlags & BOSS_FLAG_OVERLOAD_INVULN) !== 0) {
        const surge = 0.75 + 0.25 * Math.sin(state.time * 28);
        drawSoftGlow(ctx, 0, 0, r * 1.28 * surge, '#fff1f2', 0.85);
        ctx.strokeStyle = '#fff1f2';
        ctx.lineWidth = 2.2;
        const baseA = state.time * 5.5;
        ctx.beginPath();
        for (let f = 0; f < 4; f++) {
          const fa = baseA + (f * Math.PI) / 2;
          const jag = (f % 2 === 0 ? 1 : -1) * 0.22;
          ctx.moveTo(0, 0);
          ctx.lineTo(
            Math.cos(fa + jag) * r * 0.62,
            Math.sin(fa + jag) * r * 0.62
          );
          ctx.lineTo(Math.cos(fa) * r * 1.16, Math.sin(fa) * r * 1.16);
        }
        ctx.stroke();
      }
    } else if (id === 'boss_sovereign_vanguard') {
      const pulse = 0.8 + 0.2 * Math.sin(state.time * 7.4);
      const coreCol = isCyber ? '#22d3ee' : '#fecdd3';
      drawSoftGlow(ctx, r * 0.14, 0, r * 0.64 * pulse, '#fb7185', 0.58);
      ctx.fillStyle = coreCol;
      ctx.beginPath();
      ctx.arc(r * 0.14, 0, r * 0.2 * pulse, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'boss_sovereign_disruptor') {
      // 3 orbiting floating Bio-Shield emitter nodes & violet EW arc ring
      const orbRot = state.time * 2.2;
      const ewCol = isCyber ? '#67e8f9' : '#e9d5ff';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
      ctx.stroke();

      for (let n = 0; n < 3; n++) {
        const na = orbRot + (n * Math.PI * 2) / 3;
        const nx = Math.cos(na) * r * 1.08;
        const ny = Math.sin(na) * r * 1.08;
        ctx.fillStyle = '#141923';
        ctx.beginPath();
        ctx.arc(nx, ny, r * 0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ewCol;
        ctx.beginPath();
        ctx.arc(nx, ny, r * 0.11, 0, Math.PI * 2);
        ctx.fill();
      }
      drawSoftGlow(ctx, 0, 0, r * 0.68, '#c084fc', 0.56);
    } else if (id === 'boss_sovereign_herald') {
      // Warm amber rally pulse ring + rotating golden command cross
      const pulse = (state.time * 1.6) % 1;
      ctx.strokeStyle = '#fde08d';
      ctx.globalAlpha = (1 - pulse) * 0.78;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.45 + pulse * 0.78), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      const coreCol = isCyber ? '#22d3ee' : '#fef08a';
      drawSoftGlow(ctx, 0, 0, r * 0.72, '#fb923c', 0.58);
      ctx.fillStyle = coreCol;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 4. World-space NW Directional Rim-Light Highlight (keeps dark units crisp on Dark Mode)
  if (read.darkModeRimLight && (state.lod === 'high' || isBossOrSub || r >= 7.4)) {
    ctx.strokeStyle = read.darkModeRimLight;
    ctx.lineWidth = isBossOrSub ? 1.6 : 1.15;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, Math.PI * 0.82, Math.PI * 1.68);
    ctx.stroke();
  }

  ctx.restore();
}

// =============================================================================
// STATUS EFFECTS, ARMOR INTEGRITY, BOSS PHASE FLAGS, SHIELDS & DEATH OVERLAYS
// =============================================================================

function drawProceduralStatusOverlay(
  ctx: CanvasRenderingContext2D,
  state: EnemyRenderState
): void {
  const baseR = state.radius * state.scale;
  const r = state.statuses.burrowed ? baseR * 0.75 : baseR;
  const st = state.statuses;
  const pFlags = state.phaseFlags ?? 0;

  ctx.save();

  // 0. Boss Phase-Flag Tactical Cues (Armor Surge, Sprint Wake, Overheat Exposed, Overload)
  if ((pFlags & BOSS_FLAG_ARMOR_SURGE) !== 0) {
    const surgeR = r + 3.4;
    ctx.strokeStyle = '#141923';
    ctx.globalAlpha = state.themeIsLight ? 0.55 : 0.72;
    ctx.lineWidth = 4.0;
    traceRegularPolygon(ctx, 0, 0, surgeR, 6, state.heading);
    ctx.stroke();

    ctx.strokeStyle = state.themeIsLight ? '#d97706' : '#fde047';
    ctx.globalAlpha = 0.95;
    ctx.lineWidth = 2.2;
    traceRegularPolygon(ctx, 0, 0, surgeR, 6, state.heading);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if ((pFlags & BOSS_FLAG_SPRINT_ACTIVE) !== 0) {
    ctx.save();
    ctx.rotate(state.heading);
    ctx.strokeStyle = state.themeIsLight ? '#c2410c' : '#fef08a';
    ctx.globalAlpha = 0.88;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    for (let w = 0; w < 2; w++) {
      const wx = -r * (1.22 + w * 0.28);
      ctx.moveTo(wx - r * 0.22, -r * 0.54);
      ctx.lineTo(wx, 0);
      ctx.lineTo(wx - r * 0.22, r * 0.54);
    }
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  if ((pFlags & BOSS_FLAG_OVERHEAT_VULN) !== 0) {
    const vulnPulse = 0.65 + 0.35 * Math.sin(state.time * 12);
    const vulnR = r + 3.8;
    ctx.strokeStyle = state.themeIsLight ? '#b91c1c' : '#fb7185';
    ctx.globalAlpha = 0.75 + 0.2 * vulnPulse;
    ctx.lineWidth = 2.1;
    ctx.setLineDash(OVERHEAT_VULN_DASH);
    ctx.beginPath();
    ctx.arc(0, 0, vulnR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash(EMPTY_LINE_DASH);

    // 4 inward vulnerability target ticks
    ctx.beginPath();
    for (let t = 0; t < 4; t++) {
      const ta = Math.PI * 0.25 + (t * Math.PI) / 2;
      ctx.moveTo(Math.cos(ta) * (vulnR + 3.2), Math.sin(ta) * (vulnR + 3.2));
      ctx.lineTo(Math.cos(ta) * (vulnR - 1.5), Math.sin(ta) * (vulnR - 1.5));
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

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

  // 2. Active Bio-Shield / Energy Barrier Dome (Kraken-Hull, Sovereign, Disruptor & Siphon Leech)
  if (st.shieldRatio > 0) {
    const sr = r + (state.isBoss ? 5.6 : 3.2);
    const shieldColor =
      state.enemyId === 'siphon_leech' || state.enemyId === 'boss_kraken_hull'
        ? state.themeIsLight
          ? '#0891b2'
          : '#22d3ee'
        : state.enemyId === 'boss_sovereign_disruptor'
          ? state.themeIsLight
            ? '#9333ea'
            : '#d8b4fe'
          : state.enemyId === 'boss_blacksite_sovereign'
            ? state.themeIsLight
              ? '#dc2626'
              : '#fb7185'
            : state.themeIsLight
              ? '#65a30d'
              : '#a3e635';
    if (state.lod === 'high' || state.isBoss) {
      drawSoftGlow(ctx, 0, 0, sr * 1.25, shieldColor, 0.26 * st.shieldRatio);
    }
    ctx.strokeStyle = shieldColor;
    ctx.lineWidth = state.isBoss ? 2.6 : 1.9;
    ctx.globalAlpha = 0.58 + 0.42 * st.shieldRatio;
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
    case 'boss_plague_vat':
      return { chipColorIdx: 9, sparkColorIdx: 12 };
    case 'armored_brute':
    case 'riot_shielder':
    case 'boss_iron_wall':
      return { chipColorIdx: 17, sparkColorIdx: 3 };
    case 'field_medic':
      return { chipColorIdx: 7, sparkColorIdx: 6 };
    case 'signal_jammer':
    case 'boss_signal_jammer':
    case 'boss_sovereign_disruptor':
      return { chipColorIdx: 20, sparkColorIdx: 11 };
    case 'tunnel_burrower':
    case 'boss_test_rig_mk1':
    case 'boss_sovereign_herald':
      return { chipColorIdx: 19, sparkColorIdx: 15 };
    case 'siphon_leech':
    case 'boss_kraken_hull':
    case 'boss_split_hydra':
    case 'boss_split_hydra_twin':
      return { chipColorIdx: 3, sparkColorIdx: 13 };
    case 'boss_sapper_king':
    case 'boss_ironclad_ram':
      return { chipColorIdx: 19, sparkColorIdx: 0 };
    case 'reactive_breacher':
    case 'boss_hive_truck':
    case 'boss_blitz_train':
    case 'boss_blacksite_sovereign':
    case 'boss_sovereign_vanguard':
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
  phaseFlags?: number;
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
  const isFallbackBoss = opts.enemyId.startsWith('boss_');
  if (!def && !isFallbackBoss) return;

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
  const primaryColor =
    packPalette.colorsById[opts.enemyId] ?? def?.color ?? '#ef4444';
  const colourSet = resolveColourSetPalette(
    colourSetId,
    theme.id,
    primaryColor
  );
  const effectSet = getEffectSet(opts.effectPackId);
  const pack = getRegisteredEnemySpritePack(opts.enemyPackId);

  const radius = opts.radius ?? def?.radius ?? 16;
  const code = def?.code ?? 0;
  const isBoss = Boolean(def?.isBoss || def?.isSubBoss || isFallbackBoss);
  const isMinion = Boolean(def?.isMinion);
  const baseArmor = clamp01(opts.baseArmor ?? def?.armor ?? 0.3);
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
    code,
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
    phaseFlags: opts.phaseFlags ?? 0,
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

  // Layer 1: Offscreen-cached world-aligned NW -> SE grounded shadow
  const shadowStamp = getOrBakeEnemyStamp(pack, 'shadow', {
    enemyId: opts.enemyId,
    code,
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
    code,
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

  // Layer 3: Integrated armor cracks, phase flags, energy shields, frost/acid/burn/stun & grounded hit-flash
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

const MAX_ENEMY_CODE_SLOTS = 64;
const SCRATCH_SHADOW_STAMPS: (CachedEnemyStamp | null)[] = new Array(
  MAX_ENEMY_CODE_SLOTS
).fill(null);
const SCRATCH_CHASSIS_STAMPS: (CachedEnemyStamp | null)[] = new Array(
  MAX_ENEMY_CODE_SLOTS
).fill(null);
const SCRATCH_COLOUR_SETS: (ColourSetPalette | null)[] = new Array(
  MAX_ENEMY_CODE_SLOTS
).fill(null);
const SCRATCH_DERIVED_STYLES: (CachedEnemyDerivedStyle | null)[] = new Array(
  MAX_ENEMY_CODE_SLOTS
).fill(null);
const SCRATCH_STAMP_READY: Uint8Array = new Uint8Array(MAX_ENEMY_CODE_SLOTS);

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
  phaseFlags: 0,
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
    const primary =
      params.packPalette.colorsByCode[code] ??
      params.packPalette.colorsById[def.id] ??
      def.color;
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
      isBoss: Boolean(def.isBoss || def.isSubBoss),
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
  const phaseFlagsArr = pool.phaseFlags;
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
    const pFlags = phaseFlagsArr ? phaseFlagsArr[idx] : 0;
    const effectiveIsBoss = isBoss || Boolean(def.isSubBoss);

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
      effectiveIsBoss,
      isMinion,
      r,
      params.cameraZoom,
      aliveCount
    );

    SCRATCH_STATE.enemyId = def.id;
    SCRATCH_STATE.code = code;
    SCRATCH_STATE.isBoss = effectiveIsBoss;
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
      koTimers[idx] > 0
        ? clamp01(koTimers[idx] / (effectiveIsBoss ? 0.24 : 0.16))
        : 0;
    SCRATCH_STATE.phaseFlags = pFlags;
    SCRATCH_STATE.lod = lod;
    SCRATCH_STATE.seed = seeds[idx];
    SCRATCH_STATE.colourSet = SCRATCH_COLOUR_SETS[code]!;

    return (
      pFlags !== 0 ||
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


