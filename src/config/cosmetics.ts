import {
  BarricadeBranchId,
  ColourSetId,
  EffectPackId,
  EnemyArchetype,
  EnemySpritePackId,
  EquippedCosmetics,
  TowerActivePathId,
  TowerArchetype,
  TowerDeliveryMode,
  TowerTrackRanks,
  TurretSpritePackId,
} from './types';
import { ENEMY_BY_CODE, ENEMY_BY_ID } from './enemies';
import {
  CanvasThemePalette,
  ResolvedCanvasThemeTokens,
  ThemePalette,
  getThemePalette,
  resolveLiveCanvasThemePalette,
} from './themes';
import { PARTICLE_PALETTE } from '../engine/pools';

export const DEFAULT_EQUIPPED_COSMETICS: EquippedCosmetics = {
  turretPack: 'default',
  colourSet: 'theme-adaptive',
  effectPack: 'default',
  enemyPack: 'default',
};

// =============================================================================
// 1. PLUGGABLE COLOUR SETS (4 Starter Selectable Sets + Extensible Registry)
// =============================================================================

export interface ColourSetPalette {
  base: string;
  baseDark: string;
  baseLight: string;
  plate: string;
  metal: string;
  metalEdge: string;
  trimPrimary: string;
  trimSecondary: string;
  emissiveCore: string;
  heatCool: string;
  heatMid: string;
  heatHot: string;
  shadow: string;
  trapHousing: string;
  trapBlade: string;
}

export interface ColourSetDef<TId extends string = ColourSetId | string> {
  id: TId;
  name: string;
  shortDesc: string;
  swatches: [string, string, string, string];
  /** True when surfaces derive automatically from active `--sf-*` / theme tokens. */
  derivesFromTheme: boolean;
  resolve: (
    theme: ThemePalette,
    canvasTokens: CanvasThemePalette & ResolvedCanvasThemeTokens,
    towerAccent?: string,
    towerSecondary?: string
  ) => ColourSetPalette;
}

export const COLOUR_SETS: readonly ColourSetDef<ColourSetId>[] = [
  {
    id: 'theme-adaptive',
    name: 'Theme Adaptive',
    shortDesc: 'Automatically harmonizes chassis, plates & traps with your active UI/Map theme',
    swatches: ['#64748b', '#cbd5e1', '#f97316', '#38bdf8'],
    derivesFromTheme: true,
    resolve: (_theme, pal, towerAccent, towerSecondary) => ({
      base: pal.turretBase,
      baseDark: pal.turretBaseDark,
      baseLight: pal.turretBaseLight,
      plate: pal.turretPlate,
      metal: pal.turretMetal,
      metalEdge: pal.turretMetalEdge,
      trimPrimary: towerAccent ?? pal.accent,
      trimSecondary: towerSecondary ?? pal.secondary,
      emissiveCore: pal.secondary,
      heatCool: pal.turretMetal,
      heatMid: '#fb923c',
      heatHot: '#fef08a',
      shadow: pal.contactShadow,
      trapHousing: pal.trapHousing,
      trapBlade: pal.trapBlade,
    }),
  },
  {
    id: 'hazard-amber',
    name: 'Hazard Amber',
    shortDesc: 'Industrial ochre-steel armor, high-vis hazard gold trim & white-hot muzzles',
    swatches: ['#292218', '#574934', '#f59e0b', '#fef08a'],
    derivesFromTheme: false,
    resolve: (theme, pal) => ({
      base: theme.isLight ? '#b8a688' : '#2b2318',
      baseDark: theme.isLight ? '#7d6c50' : '#17120c',
      baseLight: theme.isLight ? '#f7eedc' : '#635138',
      plate: theme.isLight ? '#d4c3a3' : '#3d3121',
      metal: theme.isLight ? '#6b5e4c' : '#b8a993',
      metalEdge: theme.isLight ? '#291f12' : '#0f0b06',
      trimPrimary: '#f59e0b',
      trimSecondary: '#fde047',
      emissiveCore: '#fbbf24',
      heatCool: '#a8a29e',
      heatMid: '#f97316',
      heatHot: '#fef9c3',
      shadow: pal.contactShadow,
      trapHousing: theme.isLight ? '#9c8b6e' : '#362c1e',
      trapBlade: '#fde68a',
    }),
  },
  {
    id: 'arctic-spec',
    name: 'Arctic Spec',
    shortDesc: 'Polar ceramic-slate armor, brushed titanium barrels & sub-zero cyan conduits',
    swatches: ['#cbd5e1', '#64748b', '#06b6d4', '#e0f2fe'],
    derivesFromTheme: false,
    resolve: (theme, pal) => ({
      base: theme.isLight ? '#cbd8e6' : '#26384d',
      baseDark: theme.isLight ? '#859bb2' : '#132030',
      baseLight: '#f8fafc',
      plate: theme.isLight ? '#e2ecf5' : '#364f6b',
      metal: theme.isLight ? '#526880' : '#cbd5e1',
      metalEdge: theme.isLight ? '#0f172a' : '#09111c',
      trimPrimary: '#06b6d4',
      trimSecondary: '#bae6fd',
      emissiveCore: '#22d3ee',
      heatCool: '#94a3b8',
      heatMid: '#38bdf8',
      heatHot: '#ecfeff',
      shadow: pal.contactShadow,
      trapHousing: theme.isLight ? '#9bb0c4' : '#293f57',
      trapBlade: '#f0f9ff',
    }),
  },
  {
    id: 'crimson-siege',
    name: 'Crimson Siege',
    shortDesc: 'Obsidian-basalt plating, scarlet command stripes & molten-ember barrel glow',
    swatches: ['#1f1215', '#4c1d24', '#e11d48', '#fda4af'],
    derivesFromTheme: false,
    resolve: (theme, pal) => ({
      base: theme.isLight ? '#b59da2' : '#281519',
      baseDark: theme.isLight ? '#7d5f66' : '#14090c',
      baseLight: theme.isLight ? '#f5e9eb' : '#5e3039',
      plate: theme.isLight ? '#cfb9be' : '#381d23',
      metal: theme.isLight ? '#634b50' : '#cbd5e1',
      metalEdge: theme.isLight ? '#240d12' : '#0c0406',
      trimPrimary: '#e11d48',
      trimSecondary: '#fda4af',
      emissiveCore: '#fb7185',
      heatCool: '#94a3b8',
      heatMid: '#f43f5e',
      heatHot: '#ffe4e6',
      shadow: pal.contactShadow,
      trapHousing: theme.isLight ? '#997e84' : '#331a20',
      trapBlade: '#ffe4e6',
    }),
  },
] as const;

const colourSetRegistry = new Map<string, ColourSetDef>(
  COLOUR_SETS.map((c) => [c.id, c])
);

export const COLOUR_SET_BY_ID: Record<ColourSetId, ColourSetDef> = {
  'theme-adaptive': COLOUR_SETS[0],
  'hazard-amber': COLOUR_SETS[1],
  'arctic-spec': COLOUR_SETS[2],
  'crimson-siege': COLOUR_SETS[3],
};

export function registerColourSet(def: ColourSetDef): void {
  if (!def || typeof def.id !== 'string' || !def.id.trim()) return;
  colourSetRegistry.set(def.id, def);
}

export function isColourSetId(value: unknown): value is ColourSetId {
  return (
    typeof value === 'string' &&
    (value === 'theme-adaptive' ||
      value === 'hazard-amber' ||
      value === 'arctic-spec' ||
      value === 'crimson-siege' ||
      colourSetRegistry.has(value))
  );
}

export function getColourSetDef(value: unknown): ColourSetDef {
  if (typeof value === 'string' && colourSetRegistry.has(value)) {
    return colourSetRegistry.get(value)!;
  }
  return COLOUR_SETS[0];
}

export function resolveColourSetPalette(
  colourSetId: unknown,
  themeId?: unknown,
  towerAccent?: string,
  towerSecondary?: string
): ColourSetPalette {
  const def = getColourSetDef(colourSetId);
  const theme = getThemePalette(themeId);
  const canvasTokens = resolveLiveCanvasThemePalette(theme.id);
  return def.resolve(theme, canvasTokens, towerAccent, towerSecondary);
}

// =============================================================================
// 2. PLUGGABLE TURRET SPRITE PACKS & RENDER CONTRACTS
// =============================================================================

export type TurretLodTier = 'low' | 'high';
export type TurretInRunTier = 0 | 1 | 2 | 3 | 4 | 5;

export interface TurretUpgradeVisualSpec {
  armorPlateCount: number;
  barrelCountBonus: number;
  hasSidePods: boolean;
  hasHeatSinkFins: boolean;
  hasRecoilBraces: boolean;
  emissiveIntensity: number;
  masteryTrimTier: number;
}

export interface TurretRenderState {
  towerId: string;
  archetype: TowerArchetype;
  maxRadius: number;
  angle: number;
  recoil: number;
  spinPhase: number;
  chargeLevel: number;
  barrelHeat: number;
  barrelHeats?: readonly number[];
  muzzleFlash: number;
  firing: boolean;
  inRunTier: 0 | 1 | 2 | 3 | 4 | 5;
  pathId: TowerActivePathId;
  pathTier: 0 | 1 | 2 | 3 | 4 | 5;
  barrelCount: number;
  deliveryMode: TowerDeliveryMode;
  trackRanks: TowerTrackRanks;
  masteryLevel: number;
  lod: TurretLodTier;
  isSelected: boolean;
  isHovered: boolean;
  alpha: number;
  time: number;
  dt: number;
  colourSet: ColourSetPalette;
  effectSet: EffectSet;
  canvasTheme: CanvasThemePalette & ResolvedCanvasThemeTokens;
}

export interface TrapRenderState {
  branch: BarricadeBranchId | null;
  tier: number;
  isBlueprint: boolean;
  wouldSealAll: boolean;
  hasLure: boolean;
  hasMountedTower: boolean;
  spotlightAngle: number;
  triggerPhase: number;
  highlighted: boolean;
  lod: TurretLodTier;
  time: number;
  colourSet: ColourSetPalette;
  canvasTheme: CanvasThemePalette & ResolvedCanvasThemeTokens;
}

export interface AtlasFrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
  pivotX?: number;
  pivotY?: number;
}

export interface TurretSpritePack {
  id: string;
  label: string;
  version: string;
  renderType: 'procedural' | 'atlas';
  atlasMeta?: {
    image?: CanvasImageSource | null;
    imageUrl?: string;
    tileSize?: number;
    frames?: Record<string, AtlasFrameRect>;
  };
  getUpgradeVisuals: (
    towerId: string,
    inRunTier: 0 | 1 | 2 | 3 | 4 | 5,
    masteryLevel: number,
    trackRanks?: TowerTrackRanks
  ) => TurretUpgradeVisualSpec;
  buildStaticBaseStamp: (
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
    > &
      Partial<Pick<TurretRenderState, 'pathId' | 'pathTier' | 'deliveryMode'>>
  ) => void;
  drawDynamicTurret: (
    ctx: CanvasRenderingContext2D,
    state: TurretRenderState
  ) => void;
  drawTurretOverlay?: (
    ctx: CanvasRenderingContext2D,
    state: TurretRenderState
  ) => void;
  drawTrap: (ctx: CanvasRenderingContext2D, state: TrapRenderState) => void;
}

export interface TurretSpritePackDef {
  id: TurretSpritePackId;
  name: string;
  shortDesc: string;
  swatches: [string, string, string, string];
}

export const TURRET_SPRITE_PACKS: readonly TurretSpritePackDef[] = [
  {
    id: 'default',
    name: 'Standard Issue',
    shortDesc: 'Articulated 2.5D military chassis with beveled plates & dynamic thermal glow',
    swatches: ['#334155', '#94a3b8', '#f59e0b', '#38bdf8'],
  },
  {
    id: 'carbon-ops',
    name: 'Stealth Carbon',
    shortDesc: 'Faceted carbon-weave hulls, twin shoulder stabilizers & cyan optic irises',
    swatches: ['#0f172a', '#334155', '#22d3ee', '#a78bfa'],
  },
] as const;

export const TURRET_SPRITE_PACK_BY_ID: Record<
  TurretSpritePackId,
  TurretSpritePackDef
> = {
  default: TURRET_SPRITE_PACKS[0],
  'carbon-ops': TURRET_SPRITE_PACKS[1],
};

const customTurretPackIds = new Set<string>(['default', 'carbon-ops']);

export function markTurretSpritePackIdRegistered(id: string): void {
  if (id && typeof id === 'string') {
    customTurretPackIds.add(id);
  }
}

export function isTurretSpritePackId(
  value: unknown
): value is TurretSpritePackId {
  return typeof value === 'string' && customTurretPackIds.has(value);
}

export function getTurretSpritePack(value: unknown): TurretSpritePackDef {
  return value === 'carbon-ops'
    ? TURRET_SPRITE_PACK_BY_ID['carbon-ops']
    : TURRET_SPRITE_PACK_BY_ID.default;
}

export interface TowerSkinPalette {
  baseFill: string;
  gunboatBaseFill: string;
  barricadeFill: string;
  barricadeStroke: string;
  barricadeStripe: string;
  barricadeRivet: string;
  trimStroke: string;
  weaveLine: string | null;
  sensorPip: string | null;
  accentOverride: string | null;
}

export function getTowerSkinPalette(
  packId: TurretSpritePackId | undefined,
  defaultAccent: string,
  isSelected: boolean,
  isHovered: boolean,
  perk: number,
  themeId?: unknown,
  colourSetId?: unknown
): TowerSkinPalette {
  const pal = resolveLiveCanvasThemePalette(themeId);
  const cs = resolveColourSetPalette(colourSetId, themeId, defaultAccent);
  if (packId === 'carbon-ops') {
    const theme = getThemePalette(themeId);
    return {
      baseFill: theme.isLight ? '#334155' : '#0d1422',
      gunboatBaseFill: theme.isLight ? '#1e3a5f' : '#071626',
      barricadeFill: cs.trapHousing,
      barricadeStroke: isSelected
        ? pal.selectionRing
        : isHovered
          ? '#a78bfa'
          : '#22d3ee',
      barricadeStripe: '#22d3ee',
      barricadeRivet: '#a78bfa',
      trimStroke: isSelected
        ? pal.selectionRing
        : isHovered
          ? '#c4b5fd'
          : perk >= 3
            ? '#38bdf8'
            : perk >= 2
              ? '#a78bfa'
              : '#22d3ee',
      weaveLine: theme.isLight
        ? 'rgba(226, 232, 240, 0.22)'
        : 'rgba(148, 163, 184, 0.16)',
      sensorPip: '#22d3ee',
      accentOverride: '#38bdf8',
    };
  }
  return {
    baseFill: cs.base,
    gunboatBaseFill: cs.baseDark,
    barricadeFill: cs.trapHousing,
    barricadeStroke: isSelected
      ? pal.selectionRing
      : isHovered
        ? pal.secondary
        : cs.trimPrimary,
    barricadeStripe: cs.trimPrimary,
    barricadeRivet: cs.trimSecondary,
    trimStroke: isSelected
      ? pal.selectionRing
      : isHovered
        ? pal.secondary
        : perk >= 3
          ? '#fbbf24'
          : perk >= 2
            ? cs.trimSecondary
            : cs.trimPrimary,
    weaveLine: null,
    sensorPip: null,
    accentOverride: null,
  };
}

// =============================================================================
// 3. PLUGGABLE EFFECT SETS (Decoupled VFX Config + 3 Starter Packs)
// =============================================================================

export interface EffectSet {
  id: string;
  label: string;
  muzzleFlash: {
    coreColor: string;
    glowColor: string;
    spokeCount: number;
    scale: number;
  };
  tracer: {
    kineticColor: string;
    navalColor: string;
    flakColor: string;
    sniperColor: string;
    glowColor: string | null;
    widthMult: number;
  };
  beam: {
    railOuter: string;
    railOuterRgb: string;
    railCore: string;
    railCoreRgb: string;
    heliosOuter: string;
    heliosCore: string;
    lightningOuter: string;
    lightningCore: string;
  };
  impact: {
    sparkColor: string;
    chipColor: string;
    acidOuter: string;
    acidCore: string;
  };
  casings: {
    brassColor: string;
    glintColor: string;
  };
  steam: {
    ventColor: string;
    frostColor: string;
    alpha: number;
  };
  ember: {
    flameConeStops: [string, string, string];
    flameEdgeRgb: string;
    burnRimRgba: string;
    emberColor: string;
  };
  shockwave: {
    style: 'solid' | 'double' | 'spiky';
    cryoRing: string;
    thumperRing: string;
    empRing: string;
    mortarRingRgba: string;
  };
}

export interface EffectPackPalette {
  id: EffectPackId;
  name: string;
  shortDesc: string;
  swatches: [string, string, string, string];
  /** 21 colour slots mirroring pools.ts PARTICLE_PALETTE indices 0..20. */
  particlePalette: readonly string[];
  vulcanTracer: string;
  navalTracer: string;
  flakTracer: string;
  tracerGlow: string | null;
  muzzleFlashColor: string;
  lightningOuter: string;
  lightningCore: string;
  acidOuter: string;
  acidCore: string;
  railOuter: string;
  railOuterRgb: string;
  railCore: string;
  railCoreRgb: string;
  cryoRing: string;
  mortarRingRgba: string;
  mortarShell: string;
  mortarCore: string;
  /** RGB triplets for flame cone gradient & tongues: [innerHot, midBody, outerTip]. */
  flameConeStops: [string, string, string];
  flameConeEdgeRgb: string;
  burnRimRgba: string;
  burnEmberColor: string;
  slowRingColor: string;
  shredRingColor: string;
  explosionRingStyle: 'solid' | 'double' | 'spiky';
  /** Decoupled EffectSet contract for v0.17.1-alpha+ VFX consumers. */
  effectSet: EffectSet;
}

const DEFAULT_EFFECT_SET: EffectSet = {
  id: 'default',
  label: 'Standard Ballistics',
  muzzleFlash: {
    coreColor: '#ffffff',
    glowColor: '#fef08a',
    spokeCount: 3,
    scale: 1,
  },
  tracer: {
    kineticColor: '#fde68a',
    navalColor: '#67e8f9',
    flakColor: '#fda4af',
    sniperColor: '#eab308',
    glowColor: null,
    widthMult: 1,
  },
  beam: {
    railOuter: '#818cf8',
    railOuterRgb: '129, 140, 248',
    railCore: '#f8fafc',
    railCoreRgb: '248, 250, 252',
    heliosOuter: '#fb923c',
    heliosCore: '#fef3c7',
    lightningOuter: '#60a5fa',
    lightningCore: '#e0f2fe',
  },
  impact: {
    sparkColor: '#fbbf24',
    chipColor: '#cbd5e1',
    acidOuter: '#84cc16',
    acidCore: '#ecfccb',
  },
  casings: {
    brassColor: '#f59e0b',
    glintColor: '#fef3c7',
  },
  steam: {
    ventColor: '#e2e8f0',
    frostColor: '#bae6fd',
    alpha: 0.42,
  },
  ember: {
    flameConeStops: ['251, 191, 36', '249, 115, 22', '234, 88, 12'],
    flameEdgeRgb: '251, 146, 60',
    burnRimRgba: 'rgba(249, 115, 22, 0.85)',
    emberColor: '#fdba74',
  },
  shockwave: {
    style: 'solid',
    cryoRing: '#38bdf8',
    thumperRing: '#d97706',
    empRing: '#a855f7',
    mortarRingRgba: 'rgba(34, 197, 94, 0.35)',
  },
};

const PLASMA_CYAN_EFFECT_SET: EffectSet = {
  id: 'plasma-cyan',
  label: 'Plasma Surge',
  muzzleFlash: {
    coreColor: '#ecfeff',
    glowColor: '#67e8f9',
    spokeCount: 4,
    scale: 1.12,
  },
  tracer: {
    kineticColor: '#67e8f9',
    navalColor: '#a5f3fc',
    flakColor: '#93c5fd',
    sniperColor: '#38bdf8',
    glowColor: 'rgba(34, 211, 238, 0.34)',
    widthMult: 1.08,
  },
  beam: {
    railOuter: '#22d3ee',
    railOuterRgb: '34, 211, 238',
    railCore: '#ecfeff',
    railCoreRgb: '236, 254, 255',
    heliosOuter: '#38bdf8',
    heliosCore: '#ecfeff',
    lightningOuter: '#22d3ee',
    lightningCore: '#ffffff',
  },
  impact: {
    sparkColor: '#67e8f9',
    chipColor: '#bae6fd',
    acidOuter: '#2dd4bf',
    acidCore: '#ccfbf1',
  },
  casings: {
    brassColor: '#38bdf8',
    glintColor: '#ecfeff',
  },
  steam: {
    ventColor: '#a5f3fc',
    frostColor: '#e0f2fe',
    alpha: 0.48,
  },
  ember: {
    flameConeStops: ['207, 250, 254', '34, 211, 238', '14, 165, 233'],
    flameEdgeRgb: '103, 232, 249',
    burnRimRgba: 'rgba(34, 211, 238, 0.9)',
    emberColor: '#a5f3fc',
  },
  shockwave: {
    style: 'double',
    cryoRing: '#a5f3fc',
    thumperRing: '#38bdf8',
    empRing: '#c084fc',
    mortarRingRgba: 'rgba(34, 211, 238, 0.42)',
  },
};

const CRIMSON_OVERLOAD_EFFECT_SET: EffectSet = {
  id: 'crimson-overload',
  label: 'Inferno Crimson',
  muzzleFlash: {
    coreColor: '#fff1f2',
    glowColor: '#fb7185',
    spokeCount: 5,
    scale: 1.15,
  },
  tracer: {
    kineticColor: '#fda4af',
    navalColor: '#fb7185',
    flakColor: '#fecdd3',
    sniperColor: '#fcd34d',
    glowColor: 'rgba(244, 63, 94, 0.36)',
    widthMult: 1.1,
  },
  beam: {
    railOuter: '#f43f5e',
    railOuterRgb: '244, 63, 94',
    railCore: '#fff1f2',
    railCoreRgb: '255, 241, 242',
    heliosOuter: '#f97316',
    heliosCore: '#fff1f2',
    lightningOuter: '#f43f5e',
    lightningCore: '#ffe4e6',
  },
  impact: {
    sparkColor: '#fda4af',
    chipColor: '#fecdd3',
    acidOuter: '#f59e0b',
    acidCore: '#fef3c7',
  },
  casings: {
    brassColor: '#fb7185',
    glintColor: '#ffe4e6',
  },
  steam: {
    ventColor: '#fecdd3',
    frostColor: '#fbcfe8',
    alpha: 0.46,
  },
  ember: {
    flameConeStops: ['254, 205, 211', '244, 63, 94', '159, 18, 57'],
    flameEdgeRgb: '251, 113, 133',
    burnRimRgba: 'rgba(244, 63, 94, 0.92)',
    emberColor: '#fda4af',
  },
  shockwave: {
    style: 'spiky',
    cryoRing: '#f9a8d4',
    thumperRing: '#f59e0b',
    empRing: '#c084fc',
    mortarRingRgba: 'rgba(244, 63, 94, 0.44)',
  },
};

export const EFFECT_PACK_PALETTES: Record<EffectPackId, EffectPackPalette> = {
  default: {
    id: 'default',
    name: 'Standard Ballistics',
    shortDesc: 'Classic amber brass tracers, ejected casings, orange fire & clean shockwaves',
    swatches: ['#fbbf24', '#f97316', '#ef4444', '#818cf8'],
    particlePalette: [...PARTICLE_PALETTE],
    vulcanTracer: '#fde68a',
    navalTracer: '#67e8f9',
    flakTracer: '#fda4af',
    tracerGlow: null,
    muzzleFlashColor: '#fef08a',
    lightningOuter: '#60a5fa',
    lightningCore: '#e0f2fe',
    acidOuter: '#84cc16',
    acidCore: '#ecfccb',
    railOuter: '#818cf8',
    railOuterRgb: '129, 140, 248',
    railCore: '#f8fafc',
    railCoreRgb: '248, 250, 252',
    cryoRing: '#38bdf8',
    mortarRingRgba: 'rgba(34, 197, 94, 0.35)',
    mortarShell: '#4ade80',
    mortarCore: '#f8fafc',
    flameConeStops: ['251, 191, 36', '249, 115, 22', '234, 88, 12'],
    flameConeEdgeRgb: '251, 146, 60',
    burnRimRgba: 'rgba(249, 115, 22, 0.85)',
    burnEmberColor: '#fdba74',
    slowRingColor: '#38bdf8',
    shredRingColor: '#fb923c',
    explosionRingStyle: 'solid',
    effectSet: DEFAULT_EFFECT_SET,
  },
  'plasma-cyan': {
    id: 'plasma-cyan',
    name: 'Plasma Surge',
    shortDesc: 'Electric cyan fire, neon-teal burn, ionized casings & double blast rings',
    swatches: ['#67e8f9', '#06b6d4', '#3b82f6', '#e0f2fe'],
    particlePalette: [
      '#67e8f9', // 0: vulcan plasma spark
      '#06b6d4', // 1: pyro cyan flame
      '#38bdf8', // 2: blue-cyan blast
      '#a5f3fc', // 3: ice frost cyan
      '#2dd4bf', // 4: railgun teal
      '#0ea5e9', // 5: mortar plasma burst
      '#ecfeff', // 6: white-cyan flash
      '#34d399', // 7: medic ring
      '#818cf8', // 8: rally ring
      '#5eead4', // 9: bio-shield
      '#bae6fd', // 10: stun spark
      '#e0f2fe', // 11: tesla arc
      '#2dd4bf', // 12: acid plasma
      '#38bdf8', // 13: radar teal
      '#60a5fa', // 14: flak cobalt
      '#fde047', // 15: marksman gold
      '#67e8f9', // 16: helios cyan
      '#e2e8f0', // 17: ripper steel
      '#0284c7', // 18: torpedo cobalt
      '#38bdf8', // 19: thumper cyan
      '#a855f7', // 20: emp violet
    ],
    vulcanTracer: '#67e8f9',
    navalTracer: '#a5f3fc',
    flakTracer: '#93c5fd',
    tracerGlow: 'rgba(34, 211, 238, 0.34)',
    muzzleFlashColor: '#a5f3fc',
    lightningOuter: '#22d3ee',
    lightningCore: '#ffffff',
    acidOuter: '#2dd4bf',
    acidCore: '#ccfbf1',
    railOuter: '#22d3ee',
    railOuterRgb: '34, 211, 238',
    railCore: '#ecfeff',
    railCoreRgb: '236, 254, 255',
    cryoRing: '#a5f3fc',
    mortarRingRgba: 'rgba(34, 211, 238, 0.42)',
    mortarShell: '#22d3ee',
    mortarCore: '#ecfeff',
    flameConeStops: ['207, 250, 254', '34, 211, 238', '14, 165, 233'],
    flameConeEdgeRgb: '103, 232, 249',
    burnRimRgba: 'rgba(34, 211, 238, 0.9)',
    burnEmberColor: '#a5f3fc',
    slowRingColor: '#c4b5fd',
    shredRingColor: '#67e8f9',
    explosionRingStyle: 'double',
    effectSet: PLASMA_CYAN_EFFECT_SET,
  },
  'crimson-overload': {
    id: 'crimson-overload',
    name: 'Inferno Crimson',
    shortDesc: 'Scarlet magma flames, ruby explosions, rose beams & spiky shockwaves',
    swatches: ['#fecdd3', '#f43f5e', '#be123c', '#fb7185'],
    particlePalette: [
      '#fda4af', // 0: vulcan rose spark
      '#f43f5e', // 1: pyro crimson flame
      '#e11d48', // 2: deep scarlet blast
      '#fbcfe8', // 3: pink-ice contrast
      '#fb7185', // 4: railgun magenta-red
      '#f97316', // 5: mortar magma burst
      '#fff1f2', // 6: white-rose flash
      '#34d399', // 7: medic ring
      '#facc15', // 8: rally ring
      '#fb923c', // 9: bio-shield
      '#fde047', // 10: stun spark
      '#fb7185', // 11: tesla crimson arc
      '#f59e0b', // 12: acid amber-magma
      '#fb7185', // 13: radar rose
      '#e11d48', // 14: flak crimson
      '#fcd34d', // 15: marksman gold
      '#fb923c', // 16: helios solar
      '#fecdd3', // 17: ripper rose-steel
      '#e11d48', // 18: torpedo crimson
      '#f59e0b', // 19: thumper magma
      '#c084fc', // 20: emp violet
    ],
    vulcanTracer: '#fda4af',
    navalTracer: '#fb7185',
    flakTracer: '#fecdd3',
    tracerGlow: 'rgba(244, 63, 94, 0.36)',
    muzzleFlashColor: '#fecdd3',
    lightningOuter: '#f43f5e',
    lightningCore: '#ffe4e6',
    acidOuter: '#f59e0b',
    acidCore: '#fef3c7',
    railOuter: '#f43f5e',
    railOuterRgb: '244, 63, 94',
    railCore: '#fff1f2',
    railCoreRgb: '255, 241, 242',
    cryoRing: '#f9a8d4',
    mortarRingRgba: 'rgba(244, 63, 94, 0.44)',
    mortarShell: '#fb7185',
    mortarCore: '#fff1f2',
    flameConeStops: ['254, 205, 211', '244, 63, 94', '159, 18, 57'],
    flameConeEdgeRgb: '251, 113, 133',
    burnRimRgba: 'rgba(244, 63, 94, 0.92)',
    burnEmberColor: '#fda4af',
    slowRingColor: '#f9a8d4',
    shredRingColor: '#fecdd3',
    explosionRingStyle: 'spiky',
    effectSet: CRIMSON_OVERLOAD_EFFECT_SET,
  },
};

export const EFFECT_PACKS: readonly EffectPackPalette[] = [
  EFFECT_PACK_PALETTES.default,
  EFFECT_PACK_PALETTES['plasma-cyan'],
  EFFECT_PACK_PALETTES['crimson-overload'],
] as const;

const effectSetRegistry = new Map<string, EffectSet>([
  [DEFAULT_EFFECT_SET.id, DEFAULT_EFFECT_SET],
  [PLASMA_CYAN_EFFECT_SET.id, PLASMA_CYAN_EFFECT_SET],
  [CRIMSON_OVERLOAD_EFFECT_SET.id, CRIMSON_OVERLOAD_EFFECT_SET],
]);

export function registerEffectSet(def: EffectSet): void {
  if (!def || typeof def.id !== 'string' || !def.id.trim()) return;
  effectSetRegistry.set(def.id, def);
}

export function isEffectPackId(value: unknown): value is EffectPackId {
  return (
    value === 'default' ||
    value === 'plasma-cyan' ||
    value === 'crimson-overload'
  );
}

export function getEffectPackPalette(value: unknown): EffectPackPalette {
  return isEffectPackId(value)
    ? EFFECT_PACK_PALETTES[value]
    : EFFECT_PACK_PALETTES.default;
}

export function getEffectSet(value: unknown): EffectSet {
  if (typeof value === 'string' && effectSetRegistry.has(value)) {
    return effectSetRegistry.get(value)!;
  }
  return DEFAULT_EFFECT_SET;
}

// =============================================================================
// 4. ENEMY SPRITE PACKS
// =============================================================================

export interface EnemySpritePackDef {
  id: EnemySpritePackId;
  name: string;
  shortDesc: string;
  swatches: [string, string, string, string];
  /** Indexed by ENEMY_BY_CODE (0..26). */
  colorsByCode: readonly string[];
  colorsById: Record<EnemyArchetype, string>;
  outlineStroke: string | null;
  visorAccent: string | null;
  shieldArcColor: string;
  medicCrossColor: string;
  hazmatCoreFill: string;
  armorRimColor: string;
  bossCoreColor: string;
}

const DEFAULT_ENEMY_COLORS_BY_ID: Record<EnemyArchetype, string> = {
  shambler: ENEMY_BY_ID.shambler?.color ?? '#ef4444',
  sprinter: ENEMY_BY_ID.sprinter?.color ?? '#fb7185',
  hazmat: ENEMY_BY_ID.hazmat?.color ?? '#a3e635',
  armored_brute: ENEMY_BY_ID.armored_brute?.color ?? '#94a3b8',
  riot_shielder: ENEMY_BY_ID.riot_shielder?.color ?? '#38bdf8',
  field_medic: ENEMY_BY_ID.field_medic?.color ?? '#34d399',
  boss_test_rig_mk1: ENEMY_BY_ID.boss_test_rig_mk1?.color ?? '#f59e0b',
  boss_ironclad_ram: ENEMY_BY_ID.boss_ironclad_ram?.color ?? '#ea580c',
  boss_hive_truck: ENEMY_BY_ID.boss_hive_truck?.color ?? '#e11d48',
  signal_jammer: ENEMY_BY_ID.signal_jammer?.color ?? '#a855f7',
  tunnel_burrower: ENEMY_BY_ID.tunnel_burrower?.color ?? '#d97706',
  brood_carrier: ENEMY_BY_ID.brood_carrier?.color ?? '#ec4899',
  siphon_leech: ENEMY_BY_ID.siphon_leech?.color ?? '#06b6d4',
  reactive_breacher: ENEMY_BY_ID.reactive_breacher?.color ?? '#f43f5e',
  brood_mite: ENEMY_BY_ID.brood_mite?.color ?? '#f472b6',
  boss_signal_jammer: ENEMY_BY_ID.boss_signal_jammer?.color ?? '#a855f7',
  boss_plague_vat: ENEMY_BY_ID.boss_plague_vat?.color ?? '#84cc16',
  boss_kraken_hull: ENEMY_BY_ID.boss_kraken_hull?.color ?? '#06b6d4',
  boss_sapper_king: ENEMY_BY_ID.boss_sapper_king?.color ?? '#f97316',
  boss_blitz_train: ENEMY_BY_ID.boss_blitz_train?.color ?? '#ef4444',
  boss_iron_wall: ENEMY_BY_ID.boss_iron_wall?.color ?? '#64748b',
  boss_split_hydra: ENEMY_BY_ID.boss_split_hydra?.color ?? '#14b8a6',
  boss_blacksite_sovereign: ENEMY_BY_ID.boss_blacksite_sovereign?.color ?? '#dc2626',
  boss_split_hydra_twin: ENEMY_BY_ID.boss_split_hydra_twin?.color ?? '#2dd4bf',
  boss_sovereign_vanguard: ENEMY_BY_ID.boss_sovereign_vanguard?.color ?? '#f43f5e',
  boss_sovereign_disruptor: ENEMY_BY_ID.boss_sovereign_disruptor?.color ?? '#c084fc',
  boss_sovereign_herald: ENEMY_BY_ID.boss_sovereign_herald?.color ?? '#fb923c',
};

const CYBER_ENEMY_COLORS_BY_ID: Record<EnemyArchetype, string> = {
  shambler: '#a855f7',
  sprinter: '#ec4899',
  hazmat: '#22d3ee',
  armored_brute: '#475569',
  riot_shielder: '#6366f1',
  field_medic: '#2dd4bf',
  boss_test_rig_mk1: '#fbbf24',
  boss_ironclad_ram: '#f97316',
  boss_hive_truck: '#f43f5e',
  signal_jammer: '#c084fc',
  tunnel_burrower: '#f59e0b',
  brood_carrier: '#f472b6',
  siphon_leech: '#38bdf8',
  reactive_breacher: '#fb7185',
  brood_mite: '#e879f9',
  boss_signal_jammer: '#c084fc',
  boss_plague_vat: '#22c55e',
  boss_kraken_hull: '#22d3ee',
  boss_sapper_king: '#fb923c',
  boss_blitz_train: '#f87171',
  boss_iron_wall: '#94a3b8',
  boss_split_hydra: '#2dd4bf',
  boss_blacksite_sovereign: '#e11d48',
  boss_split_hydra_twin: '#5eead4',
  boss_sovereign_vanguard: '#fb7185',
  boss_sovereign_disruptor: '#d8b4fe',
  boss_sovereign_herald: '#fdba74',
};

export const ENEMY_SPRITE_PACK_BY_ID: Record<
  EnemySpritePackId,
  EnemySpritePackDef
> = {
  default: {
    id: 'default',
    name: 'Gritty Military',
    shortDesc: 'Classic battlefield reds, hazmat lime & ballistic steel',
    swatches: ['#ef4444', '#a3e635', '#94a3b8', '#f97316'],
    colorsByCode: ENEMY_BY_CODE.map(
      (d) => DEFAULT_ENEMY_COLORS_BY_ID[d.id] ?? d.color
    ),
    colorsById: DEFAULT_ENEMY_COLORS_BY_ID,
    outlineStroke: null,
    visorAccent: null,
    shieldArcColor: '#93c5fd',
    medicCrossColor: '#f8fafc',
    hazmatCoreFill: '#18181b',
    armorRimColor: '#e2e8f0',
    bossCoreColor: '#fef08a',
  },
  'cyber-swarm': {
    id: 'cyber-swarm',
    name: 'Synth-Infected',
    shortDesc:
      'Violet/magenta cyber hulls with glowing cyan optics & dark plating rims',
    swatches: ['#a855f7', '#ec4899', '#22d3ee', '#c026d3'],
    colorsByCode: ENEMY_BY_CODE.map(
      (d) => CYBER_ENEMY_COLORS_BY_ID[d.id] ?? d.color
    ),
    colorsById: CYBER_ENEMY_COLORS_BY_ID,
    outlineStroke: '#0b0416',
    visorAccent: '#22d3ee',
    shieldArcColor: '#67e8f9',
    medicCrossColor: '#ecfeff',
    hazmatCoreFill: '#0f172a',
    armorRimColor: '#c084fc',
    bossCoreColor: '#22d3ee',
  },
};

export type EnemyLodTier = 'low' | 'high';

export type EnemyLocomotionKind =
  | 'stride'
  | 'sprint'
  | 'heavy'
  | 'hover'
  | 'burrow'
  | 'walker';

export interface EnemyStatusSnapshot {
  /** Clamped 0..1 burn intensity (Pyro / incendiary DoT). */
  burn: number;
  /** Clamped 0..1 cryo chill/freeze intensity. */
  cryo: number;
  /** Clamped 0..1 corrosive acid dissolve intensity. */
  acid: number;
  /** Clamped 0..1 armor shred intensity. */
  shred: number;
  /** Clamped 0..1 stun / EMP shock intensity. */
  stun: number;
  /** True while EMP Disruptor has silenced enemy abilities/auras. */
  empSilenced: boolean;
  /** True while boosted by Breach Commander rally aura. */
  rallied: boolean;
  /** True while marked/vulnerable for bonus damage. */
  marked: boolean;
  /** True while Tunnel Burrower is submerged underground. */
  burrowed: boolean;
  /** Clamped 0..1 active bio-shield / energy barrier fill ratio. */
  shieldRatio: number;
}

export interface EnemyRenderState {
  enemyId: EnemyArchetype;
  code: number;
  isBoss: boolean;
  isMinion: boolean;
  locomotion: EnemyLocomotionKind;
  radius: number;
  /** Facing angle in radians along current velocity vector. */
  heading: number;
  /** Continuous travel-locked stride / tread / hover phase. */
  stridePhase: number;
  scale: number;
  /** Clamped 0..1 current health ratio. */
  hpRatio: number;
  /** Clamped 0..1 remaining effective armor integrity (drops as armor shreds). */
  armorRatio: number;
  /** Clamped 0..1 base armor value for plated collar/arc visibility. */
  baseArmor: number;
  /** Clamped 0..1 standard impact hit-flash intensity. */
  hitFlash: number;
  /** Clamped 0..1 heavy kinetic/rail impact flash intensity. */
  heavyFlash: number;
  /** Clamped 0..1 KO pop progress (> 0 only during brief death pop frames). */
  koProgress: number;
  /** Zero-GC bitmask phase & ability flags from EnemyPool.phaseFlags[idx]. */
  phaseFlags?: number;
  statuses: EnemyStatusSnapshot;
  lod: EnemyLodTier;
  seed: number;
  time: number;
  dt: number;
  themeIsLight: boolean;
  packPalette: EnemySpritePackDef;
  colourSet: ColourSetPalette;
  effectSet: EffectSet;
  canvasTheme: CanvasThemePalette & ResolvedCanvasThemeTokens;
}

export interface EnemySpritePack {
  id: string;
  label: string;
  version: string;
  renderType: 'procedural' | 'atlas';
  atlasMeta?: {
    image?: CanvasImageSource | null;
    imageUrl?: string;
    tileSize?: number;
    frames?: Record<string, AtlasFrameRect>;
  };
  /**
   * Builds the world-aligned (unrotated) grounded top-left -> bottom-right
   * soft contact shadow & boss/elite presence halo on an offscreen stamp canvas.
   */
  buildStaticShadowStamp: (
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
  ) => void;
  /**
   * Builds the static 2.5D layered chassis/carapace stamp (oriented along +X)
   * cached offscreen per (spritePackId, enemyId, themeId, colourSetId, dprBucket).
   */
  buildStaticChassisStamp: (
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
  ) => void;
  /**
   * Draws the rotated chassis stamp + articulated moving limbs/pauldrons/rotors/augers,
   * world-space top-left bevel specular glint, and pulsing weakpoint/boss cores.
   */
  drawDynamicEnemy: (
    ctx: CanvasRenderingContext2D,
    state: EnemyRenderState,
    chassisStamp: HTMLCanvasElement | null,
    chassisHalfSpan: number
  ) => void;
  /**
   * Draws integrated armor-crack collars, energy shields, cryo frost facets,
   * corrosive acid bubbles, burn ember glints, stun/EMP arcs, and grounded hit-flashes.
   */
  drawStatusOverlay: (
    ctx: CanvasRenderingContext2D,
    state: EnemyRenderState
  ) => void;
  /**
   * Draws brief KO rupture flash / core collapse during death pop frames.
   */
  drawDeathOverlay: (
    ctx: CanvasRenderingContext2D,
    state: EnemyRenderState
  ) => void;
}

const customEnemyPackIds = new Set<string>(['default', 'cyber-swarm']);

export function markEnemySpritePackIdRegistered(id: string): void {
  if (id && typeof id === 'string') {
    customEnemyPackIds.add(id);
  }
}

export const ENEMY_SPRITE_PACKS: readonly EnemySpritePackDef[] = [
  ENEMY_SPRITE_PACK_BY_ID.default,
  ENEMY_SPRITE_PACK_BY_ID['cyber-swarm'],
] as const;

export function isEnemySpritePackId(value: unknown): value is EnemySpritePackId {
  return typeof value === 'string' && customEnemyPackIds.has(value);
}

export function getEnemySpritePack(value: unknown): EnemySpritePackDef {
  return value === 'cyber-swarm'
    ? ENEMY_SPRITE_PACK_BY_ID['cyber-swarm']
    : ENEMY_SPRITE_PACK_BY_ID.default;
}

export function sanitizeEquippedCosmetics(raw: unknown): EquippedCosmetics {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_EQUIPPED_COSMETICS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    turretPack: isTurretSpritePackId(obj.turretPack) ? obj.turretPack : 'default',
    colourSet: isColourSetId(obj.colourSet) ? obj.colourSet : 'theme-adaptive',
    effectPack: isEffectPackId(obj.effectPack) ? obj.effectPack : 'default',
    enemyPack: isEnemySpritePackId(obj.enemyPack) ? obj.enemyPack : 'default',
  };
}
