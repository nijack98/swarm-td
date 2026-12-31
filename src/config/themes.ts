import { ThemeId, ThemeUnlockType } from './types';

export interface CanvasThemePalette {
  background: string;
  menuBackdrop: string;
  gridLine: string;
  perimeterStroke: string;
  waterFill: string;
  waterStroke: string;
  waterRipple: string;
  waterHighlightFill: string;
  waterHighlightStroke: string;
  roadOuter: string;
  roadOuterBlocked: string;
  roadInner: string;
  roadInnerBlocked: string;
  roadDash: string;
  roadDashBlocked: string;
  junctionFill: string;
  junctionStroke: string;
  routeChevron: string;
  lowObsFill: string;
  lowObsStroke: string;
  lowObsDetail: string;
  tallObsShadow: string;
  tallObsFill: string;
  tallObsStroke: string;
  tallObsHatch: string;
  tallObsBadgeBg: string;
  tallObsBadgeText: string;
  rangeFill: string;
  rangeStroke: string;
  rangeInvalidFill: string;
  rangeInvalidStroke: string;
  losShadow: string;
  spawnFill: string;
  baseFill: string;
  floatingTextStroke: string;
  /** Subtle danger-heat ground wash RGB triplet (e.g. "234, 88, 12") for v0.9.3-alpha. */
  dangerHeatRgb: string;
  dangerHeatCoreRgb: string;
  /** Procedural track & proving ground detail tokens (v0.9.8-alpha). */
  roadRecess: string;
  roadKerbTrim: string;
  roadSeam: string;
  roadGrime: string;
  waterBankOuter: string;
  waterBankInner: string;
  coverHighlight: string;
  coverShadowRim: string;
  coverRivet: string;
  provingTick: string;
  provingCornerMark: string;
  spawnHazardLight: string;
  spawnHazardDark: string;
  corePadOuter: string;
  corePadRecess: string;
  /** Unified theme-adaptive 2.5D turret, trap, pad, selection & callout tokens (v0.17.1-alpha). */
  uiSurface?: string;
  uiSurface2?: string;
  uiText?: string;
  uiTextMuted?: string;
  uiBorder?: string;
  accent?: string;
  secondary?: string;
  danger?: string;
  success?: string;
  warning?: string;
  selectionRing?: string;
  footprintRing?: string;
  padHousing?: string;
  padRecess?: string;
  padStroke?: string;
  trapHousing?: string;
  trapRecess?: string;
  trapBlade?: string;
  turretBase?: string;
  turretBaseDark?: string;
  turretBaseLight?: string;
  turretPlate?: string;
  turretMetal?: string;
  turretMetalEdge?: string;
  contactShadow?: string;
  /** Phase 1 15-token OKLCH terrain palette (v0.18.6-alpha). */
  terrain?: TerrainPaletteTokens;
}

export const TERRAIN_TOKEN_KEYS = [
  '--sf-ground-base',
  '--sf-ground-sub',
  '--sf-ground-tick',
  '--sf-ground-grid',
  '--sf-ground-vignette',
  '--sf-road-shoulder',
  '--sf-road-ao',
  '--sf-road-curb',
  '--sf-road-asphalt',
  '--sf-road-rut',
  '--sf-road-marking',
  '--sf-road-blocked',
  '--sf-obs-ao',
  '--sf-obs-shadow',
  '--sf-obs-rim',
] as const;

export const PHASE2_TERRAIN_EXTRA_KEYS = [
  '--sf-ground-alt',
  '--sf-obs-side',
  '--sf-water-shallow',
  '--sf-water-deep',
  '--sf-water-quay',
  '--sf-water-foam',
  '--sf-actor-outline',
] as const;

export type Phase1TerrainThemeId =
  | 'tactical-dark'
  | 'daylight'
  | 'amber-crt'
  | 'arctic-slate'
  | 'night-ops';

export interface TerrainPaletteTokens {
  groundBase: string;
  groundAlt: string;
  groundSub: string;
  groundTick: string;
  groundGrid: string;
  groundVignette: string;
  roadShoulder: string;
  roadAo: string;
  roadCurb: string;
  roadAsphalt: string;
  roadRut: string;
  roadMarking: string;
  roadBlocked: string;
  obsAo: string;
  obsShadow: string;
  obsRim: string;
  obsSide: string;
  waterShallow: string;
  waterDeep: string;
  waterQuay: string;
  waterFoam: string;
  actorOutline: string;
}

export interface Phase1TerrainOklchSpec {
  groundL: number;
  surfaceAltL: number;
  borderL: number;
  groundC: number;
  roadL: number;
  roadC: number;
  waterShallowC: number;
  waterDeepC: number;
  shadowAlpha: number;
  oklch: TerrainPaletteTokens;
  fallback: TerrainPaletteTokens;
}

export interface ResolvedCanvasThemeTokens {
  uiSurface: string;
  uiSurface2: string;
  uiText: string;
  uiTextMuted: string;
  uiBorder: string;
  accent: string;
  secondary: string;
  danger: string;
  success: string;
  warning: string;
  selectionRing: string;
  footprintRing: string;
  padHousing: string;
  padRecess: string;
  padStroke: string;
  trapHousing: string;
  trapRecess: string;
  trapBlade: string;
  turretBase: string;
  turretBaseDark: string;
  turretBaseLight: string;
  turretPlate: string;
  turretMetal: string;
  turretMetalEdge: string;
  contactShadow: string;
  terrain: TerrainPaletteTokens;
}

export interface ThemePalette {
  id: ThemeId;
  name: string;
  shortDesc: string;
  isLight: boolean;
  /** Progression unlock channel (supports default, sector clear, or future Biomass sprite packs). */
  unlockType: ThemeUnlockType;
  /** Sector ID required to unlock when unlockType === 'sector'. */
  unlockSectorId?: string;
  /** Human-readable unlock requirement label (e.g. "Clear Sector 1"). */
  unlockSectorLabel?: string;
  /** Future Biomass unlock cost when unlockType === 'biomass'. */
  biomassCost?: number;
  /** Optional custom turret/enemy sprite pack ID for future visual packs. */
  spritePackId?: string;
  /** Preview swatch hexes: [canvasBg, uiPanel, accent, secondary] */
  swatches: [string, string, string, string];
  canvas: CanvasThemePalette;
}

export const DEFAULT_THEME_ID: ThemeId = 'tactical-dark';

export const DEFAULT_UNLOCKED_THEMES: readonly ThemeId[] = [
  'tactical-dark',
  'daylight',
] as const;

export const SECTOR_THEME_REWARDS: Readonly<Record<string, ThemeId>> = {
  lvl_1: 'amber-crt',
  lvl_2: 'arctic-slate',
  lvl_3: 'night-ops',
  lvl_4: 'crimson-forge',
  lvl_5: 'cobalt-fleet',
  lvl_6: 'sandstorm-tan',
  lvl_7: 'ultraviolet',
  lvl_8: 'biohazard-olive',
  lvl_9: 'solar-paper',
  lvl_10: 'obsidian-gold',
};

export const THEME_PALETTES: Record<ThemeId, ThemePalette> = {
  'tactical-dark': {
    id: 'tactical-dark',
    name: 'Tactical Dark',
    shortDesc: 'Military slate & hazard orange',
    isLight: false,
    unlockType: 'default',
    swatches: ['#1c232d', '#151f2b', '#f97316', '#38bdf8'],
    canvas: {
      background: '#1c232d',
      menuBackdrop: '#0d1218',
      gridLine: 'rgba(176, 192, 212, 0.16)',
      perimeterStroke: 'rgba(176, 192, 212, 0.24)',
      waterFill: '#1c4b68',
      waterStroke: '#2a6f96',
      waterRipple: 'rgba(196, 226, 240, 0.24)',
      waterHighlightFill: 'rgba(6, 182, 212, 0.16)',
      waterHighlightStroke: '#38bdf8',
      roadOuter: '#4e5c6c',
      roadOuterBlocked: '#361c24',
      roadInner: '#384351',
      roadInnerBlocked: '#311a21',
      roadDash: 'rgba(206, 218, 232, 0.30)',
      roadDashBlocked: 'rgba(239, 68, 68, 0.38)',
      junctionFill: '#384351',
      junctionStroke: 'rgba(176, 192, 212, 0.22)',
      routeChevron: 'rgba(56, 189, 248, 0.26)',
      lowObsFill: '#312922',
      lowObsStroke: '#78716c',
      lowObsDetail: 'rgba(168, 162, 158, 0.28)',
      tallObsShadow: 'rgba(4, 8, 14, 0.50)',
      tallObsFill: '#2f3d4e',
      tallObsStroke: '#64748b',
      tallObsHatch: 'rgba(245, 158, 11, 0.32)',
      tallObsBadgeBg: '#0f1722',
      tallObsBadgeText: '#fbbf24',
      rangeFill: 'rgba(56, 189, 248, 0.08)',
      rangeStroke: 'rgba(56, 189, 248, 0.48)',
      rangeInvalidFill: 'rgba(239, 68, 68, 0.1)',
      rangeInvalidStroke: 'rgba(239, 68, 68, 0.72)',
      losShadow: 'rgba(2, 6, 12, 0.62)',
      spawnFill: '#2a1218',
      baseFill: '#0c2334',
      floatingTextStroke: 'rgba(9, 13, 18, 0.92)',
      dangerHeatRgb: '234, 88, 12',
      dangerHeatCoreRgb: '239, 68, 68',
      roadRecess: 'rgba(4, 8, 14, 0.52)',
      roadKerbTrim: 'rgba(206, 218, 232, 0.26)',
      roadSeam: 'rgba(4, 8, 14, 0.38)',
      roadGrime: 'rgba(8, 12, 18, 0.28)',
      waterBankOuter: 'rgba(6, 14, 22, 0.66)',
      waterBankInner: 'rgba(196, 226, 240, 0.28)',
      coverHighlight: 'rgba(226, 236, 248, 0.42)',
      coverShadowRim: 'rgba(4, 8, 14, 0.58)',
      coverRivet: 'rgba(168, 184, 204, 0.72)',
      provingTick: 'rgba(176, 192, 212, 0.20)',
      provingCornerMark: 'rgba(176, 192, 212, 0.30)',
      spawnHazardLight: '#f59e0b',
      spawnHazardDark: '#1b1116',
      corePadOuter: '#202e3f',
      corePadRecess: 'rgba(16, 185, 129, 0.30)',
    },
  },
  daylight: {
    id: 'daylight',
    name: 'Daylight',
    shortDesc: 'Crisp sunlit map & dark ink UI',
    isLight: true,
    unlockType: 'default',
    swatches: ['#aeb7bf', '#f8fafc', '#ea580c', '#0284c7'],
    canvas: {
      background: '#aeb7bf',
      menuBackdrop: '#86909a',
      gridLine: 'rgba(30, 42, 56, 0.16)',
      perimeterStroke: 'rgba(30, 41, 59, 0.30)',
      waterFill: '#6fa7cf',
      waterStroke: '#417199',
      waterRipple: 'rgba(240, 248, 252, 0.52)',
      waterHighlightFill: 'rgba(14, 165, 233, 0.24)',
      waterHighlightStroke: '#0369a1',
      roadOuter: '#a2abb4',
      roadOuterBlocked: '#aa8080',
      roadInner: '#7a838e',
      roadInnerBlocked: '#9c7272',
      roadDash: 'rgba(238, 243, 248, 0.62)',
      roadDashBlocked: 'rgba(220, 38, 38, 0.56)',
      junctionFill: '#7a838e',
      junctionStroke: 'rgba(30, 42, 56, 0.32)',
      routeChevron: 'rgba(224, 242, 254, 0.58)',
      lowObsFill: '#9a8c7e',
      lowObsStroke: '#46403a',
      lowObsDetail: 'rgba(40, 36, 32, 0.36)',
      tallObsShadow: 'rgba(18, 28, 42, 0.32)',
      tallObsFill: '#637181',
      tallObsStroke: '#283340',
      tallObsHatch: 'rgba(234, 88, 12, 0.42)',
      tallObsBadgeBg: '#1e293b',
      tallObsBadgeText: '#fde047',
      rangeFill: 'rgba(2, 132, 199, 0.12)',
      rangeStroke: 'rgba(2, 132, 199, 0.66)',
      rangeInvalidFill: 'rgba(220, 38, 38, 0.14)',
      rangeInvalidStroke: 'rgba(220, 38, 38, 0.78)',
      losShadow: 'rgba(18, 28, 42, 0.32)',
      spawnFill: '#d49494',
      baseFill: '#8bbcd8',
      floatingTextStroke: 'rgba(15, 23, 42, 0.90)',
      dangerHeatRgb: '194, 65, 12',
      dangerHeatCoreRgb: '185, 28, 28',
      roadRecess: 'rgba(20, 30, 42, 0.32)',
      roadKerbTrim: 'rgba(240, 244, 248, 0.52)',
      roadSeam: 'rgba(20, 30, 42, 0.28)',
      roadGrime: 'rgba(20, 30, 42, 0.20)',
      waterBankOuter: 'rgba(48, 60, 74, 0.42)',
      waterBankInner: 'rgba(240, 248, 252, 0.58)',
      coverHighlight: 'rgba(244, 248, 252, 0.68)',
      coverShadowRim: 'rgba(18, 28, 42, 0.44)',
      coverRivet: 'rgba(226, 232, 240, 0.86)',
      provingTick: 'rgba(30, 42, 56, 0.22)',
      provingCornerMark: 'rgba(26, 36, 50, 0.38)',
      spawnHazardLight: '#ea580c',
      spawnHazardDark: '#1e293b',
      corePadOuter: '#8495a8',
      corePadRecess: 'rgba(5, 150, 105, 0.42)',
    },
  },
  'amber-crt': {
    id: 'amber-crt',
    name: 'Amber CRT',
    shortDesc: 'Retro bunker phosphor & gold',
    isLight: false,
    unlockType: 'sector',
    unlockSectorId: 'lvl_1',
    unlockSectorLabel: 'Clear Sector 1',
    swatches: ['#251e13', '#1d160b', '#f59e0b', '#fbbf24'],
    canvas: {
      background: '#251e13',
      menuBackdrop: '#130e07',
      gridLine: 'rgba(232, 198, 128, 0.16)',
      perimeterStroke: 'rgba(245, 158, 11, 0.28)',
      waterFill: '#244931',
      waterStroke: '#467a56',
      waterRipple: 'rgba(214, 232, 186, 0.24)',
      waterHighlightFill: 'rgba(163, 230, 53, 0.18)',
      waterHighlightStroke: '#bef264',
      roadOuter: '#5c492f',
      roadOuterBlocked: '#3e1f18',
      roadInner: '#443723',
      roadInnerBlocked: '#311a14',
      roadDash: 'rgba(248, 212, 126, 0.34)',
      roadDashBlocked: 'rgba(239, 68, 68, 0.40)',
      junctionFill: '#443723',
      junctionStroke: 'rgba(248, 212, 126, 0.26)',
      routeChevron: 'rgba(251, 191, 36, 0.32)',
      lowObsFill: '#382b1b',
      lowObsStroke: '#92672e',
      lowObsDetail: 'rgba(251, 191, 36, 0.24)',
      tallObsShadow: 'rgba(8, 5, 2, 0.50)',
      tallObsFill: '#3d2e1b',
      tallObsStroke: '#b45309',
      tallObsHatch: 'rgba(251, 191, 36, 0.36)',
      tallObsBadgeBg: '#171006',
      tallObsBadgeText: '#fcd34d',
      rangeFill: 'rgba(245, 158, 11, 0.09)',
      rangeStroke: 'rgba(251, 191, 36, 0.55)',
      rangeInvalidFill: 'rgba(239, 68, 68, 0.12)',
      rangeInvalidStroke: 'rgba(239, 68, 68, 0.78)',
      losShadow: 'rgba(8, 5, 2, 0.68)',
      spawnFill: '#30140d',
      baseFill: '#26200b',
      floatingTextStroke: 'rgba(16, 11, 4, 0.94)',
      dangerHeatRgb: '239, 68, 68',
      dangerHeatCoreRgb: '251, 146, 60',
      roadRecess: 'rgba(6, 4, 1, 0.54)',
      roadKerbTrim: 'rgba(248, 212, 126, 0.28)',
      roadSeam: 'rgba(8, 5, 2, 0.42)',
      roadGrime: 'rgba(10, 6, 2, 0.30)',
      waterBankOuter: 'rgba(10, 14, 8, 0.68)',
      waterBankInner: 'rgba(214, 232, 186, 0.28)',
      coverHighlight: 'rgba(250, 228, 160, 0.38)',
      coverShadowRim: 'rgba(8, 5, 2, 0.62)',
      coverRivet: 'rgba(251, 191, 36, 0.68)',
      provingTick: 'rgba(232, 198, 128, 0.20)',
      provingCornerMark: 'rgba(248, 212, 126, 0.32)',
      spawnHazardLight: '#fbbf24',
      spawnHazardDark: '#1c1108',
      corePadOuter: '#332612',
      corePadRecess: 'rgba(163, 230, 53, 0.32)',
    },
  },
  'arctic-slate': {
    id: 'arctic-slate',
    name: 'Arctic Slate',
    shortDesc: 'Cool blue-steel & crisp cyan',
    isLight: false,
    unlockType: 'sector',
    unlockSectorId: 'lvl_2',
    unlockSectorLabel: 'Clear Sector 2',
    swatches: ['#1b2839', '#172536', '#06b6d4', '#93c5fd'],
    canvas: {
      background: '#1b2839',
      menuBackdrop: '#0d1622',
      gridLine: 'rgba(186, 220, 248, 0.16)',
      perimeterStroke: 'rgba(125, 211, 252, 0.26)',
      waterFill: '#1d5575',
      waterStroke: '#2d7aa6',
      waterRipple: 'rgba(204, 236, 252, 0.26)',
      waterHighlightFill: 'rgba(34, 211, 238, 0.18)',
      waterHighlightStroke: '#67e8f9',
      roadOuter: '#506a88',
      roadOuterBlocked: '#3b2333',
      roadInner: '#384d67',
      roadInnerBlocked: '#2d1b28',
      roadDash: 'rgba(206, 232, 250, 0.32)',
      roadDashBlocked: 'rgba(248, 113, 113, 0.38)',
      junctionFill: '#384d67',
      junctionStroke: 'rgba(206, 232, 250, 0.26)',
      routeChevron: 'rgba(34, 211, 238, 0.32)',
      lowObsFill: '#2f4157',
      lowObsStroke: '#6482a3',
      lowObsDetail: 'rgba(186, 230, 253, 0.26)',
      tallObsShadow: 'rgba(4, 10, 18, 0.48)',
      tallObsFill: '#354d6b',
      tallObsStroke: '#7dd3fc',
      tallObsHatch: 'rgba(34, 211, 238, 0.32)',
      tallObsBadgeBg: '#0c1826',
      tallObsBadgeText: '#67e8f9',
      rangeFill: 'rgba(34, 211, 238, 0.09)',
      rangeStroke: 'rgba(34, 211, 238, 0.55)',
      rangeInvalidFill: 'rgba(248, 113, 113, 0.11)',
      rangeInvalidStroke: 'rgba(248, 113, 113, 0.76)',
      losShadow: 'rgba(4, 10, 18, 0.62)',
      spawnFill: '#2e1624',
      baseFill: '#0e304a',
      floatingTextStroke: 'rgba(8, 15, 26, 0.92)',
      dangerHeatRgb: '249, 115, 22',
      dangerHeatCoreRgb: '244, 63, 94',
      roadRecess: 'rgba(4, 10, 18, 0.50)',
      roadKerbTrim: 'rgba(206, 232, 250, 0.28)',
      roadSeam: 'rgba(4, 10, 18, 0.40)',
      roadGrime: 'rgba(6, 14, 24, 0.26)',
      waterBankOuter: 'rgba(6, 18, 30, 0.62)',
      waterBankInner: 'rgba(204, 236, 252, 0.30)',
      coverHighlight: 'rgba(226, 242, 255, 0.44)',
      coverShadowRim: 'rgba(4, 10, 18, 0.56)',
      coverRivet: 'rgba(186, 230, 253, 0.72)',
      provingTick: 'rgba(186, 220, 248, 0.20)',
      provingCornerMark: 'rgba(125, 211, 252, 0.32)',
      spawnHazardLight: '#fb7185',
      spawnHazardDark: '#171120',
      corePadOuter: '#203852',
      corePadRecess: 'rgba(34, 211, 238, 0.32)',
    },
  },
  'night-ops': {
    id: 'night-ops',
    name: 'Night Ops',
    shortDesc: 'OLED black & phosphor green',
    isLight: false,
    unlockType: 'sector',
    unlockSectorId: 'lvl_3',
    unlockSectorLabel: 'Clear Sector 3',
    swatches: ['#17271d', '#0c140f', '#22c55e', '#4ade80'],
    canvas: {
      background: '#17271d',
      menuBackdrop: '#09120c',
      gridLine: 'rgba(142, 222, 170, 0.16)',
      perimeterStroke: 'rgba(74, 222, 128, 0.26)',
      waterFill: '#144a3c',
      waterStroke: '#257862',
      waterRipple: 'rgba(182, 236, 208, 0.24)',
      waterHighlightFill: 'rgba(16, 185, 129, 0.18)',
      waterHighlightStroke: '#34d399',
      roadOuter: '#3e604b',
      roadOuterBlocked: '#351a1f',
      roadInner: '#30493a',
      roadInnerBlocked: '#271317',
      roadDash: 'rgba(154, 232, 180, 0.30)',
      roadDashBlocked: 'rgba(239, 68, 68, 0.38)',
      junctionFill: '#30493a',
      junctionStroke: 'rgba(154, 232, 180, 0.24)',
      routeChevron: 'rgba(74, 222, 128, 0.32)',
      lowObsFill: '#1d3225',
      lowObsStroke: '#3f6e52',
      lowObsDetail: 'rgba(74, 222, 128, 0.24)',
      tallObsShadow: 'rgba(2, 8, 5, 0.52)',
      tallObsFill: '#203829',
      tallObsStroke: '#22c55e',
      tallObsHatch: 'rgba(74, 222, 128, 0.32)',
      tallObsBadgeBg: '#040a06',
      tallObsBadgeText: '#4ade80',
      rangeFill: 'rgba(34, 197, 94, 0.08)',
      rangeStroke: 'rgba(74, 222, 128, 0.52)',
      rangeInvalidFill: 'rgba(239, 68, 68, 0.12)',
      rangeInvalidStroke: 'rgba(239, 68, 68, 0.78)',
      losShadow: 'rgba(2, 8, 5, 0.68)',
      spawnFill: '#240c10',
      baseFill: '#082414',
      floatingTextStroke: 'rgba(2, 6, 4, 0.95)',
      dangerHeatRgb: '239, 68, 68',
      dangerHeatCoreRgb: '249, 115, 22',
      roadRecess: 'rgba(2, 8, 5, 0.54)',
      roadKerbTrim: 'rgba(154, 232, 180, 0.26)',
      roadSeam: 'rgba(2, 8, 5, 0.44)',
      roadGrime: 'rgba(2, 8, 5, 0.30)',
      waterBankOuter: 'rgba(2, 8, 6, 0.70)',
      waterBankInner: 'rgba(182, 236, 208, 0.28)',
      coverHighlight: 'rgba(168, 238, 192, 0.40)',
      coverShadowRim: 'rgba(2, 8, 5, 0.62)',
      coverRivet: 'rgba(74, 222, 128, 0.70)',
      provingTick: 'rgba(142, 222, 170, 0.20)',
      provingCornerMark: 'rgba(142, 222, 170, 0.32)',
      spawnHazardLight: '#f87171',
      spawnHazardDark: '#12080a',
      corePadOuter: '#143021',
      corePadRecess: 'rgba(74, 222, 128, 0.30)',
    },
  },
  'crimson-forge': {
    id: 'crimson-forge',
    name: 'Crimson Forge',
    shortDesc: 'Volcanic basalt & ember red',
    isLight: false,
    unlockType: 'sector',
    unlockSectorId: 'lvl_4',
    unlockSectorLabel: 'Clear Sector 4',
    swatches: ['#180c0d', '#261518', '#ef4444', '#f59e0b'],
    canvas: {
      background: '#180c0d',
      menuBackdrop: '#110809',
      gridLine: 'rgba(248, 113, 113, 0.065)',
      perimeterStroke: 'rgba(248, 113, 113, 0.18)',
      waterFill: '#291518',
      waterStroke: '#f97316',
      waterRipple: 'rgba(251, 146, 60, 0.2)',
      waterHighlightFill: 'rgba(239, 68, 68, 0.16)',
      waterHighlightStroke: '#fb923c',
      roadOuter: '#381e23',
      roadOuterBlocked: '#2b1016',
      roadInner: '#261317',
      roadInnerBlocked: '#1d0a0e',
      roadDash: 'rgba(252, 165, 165, 0.22)',
      roadDashBlocked: 'rgba(239, 68, 68, 0.36)',
      junctionFill: '#261317',
      junctionStroke: 'rgba(248, 113, 113, 0.2)',
      routeChevron: 'rgba(251, 191, 36, 0.28)',
      lowObsFill: '#331d1f',
      lowObsStroke: '#a14b4f',
      lowObsDetail: 'rgba(252, 165, 165, 0.24)',
      tallObsShadow: 'rgba(0, 0, 0, 0.56)',
      tallObsFill: '#381d21',
      tallObsStroke: '#ef4444',
      tallObsHatch: 'rgba(245, 158, 11, 0.3)',
      tallObsBadgeBg: '#16090b',
      tallObsBadgeText: '#fca5a5',
      rangeFill: 'rgba(239, 68, 68, 0.1)',
      rangeStroke: 'rgba(248, 113, 113, 0.55)',
      rangeInvalidFill: 'rgba(251, 191, 36, 0.12)',
      rangeInvalidStroke: 'rgba(251, 191, 36, 0.78)',
      losShadow: 'rgba(8, 2, 3, 0.7)',
      spawnFill: '#381115',
      baseFill: '#291c0d',
      floatingTextStroke: 'rgba(12, 4, 5, 0.94)',
      dangerHeatRgb: '245, 158, 11',
      dangerHeatCoreRgb: '239, 68, 68',
      roadRecess: 'rgba(8, 2, 3, 0.54)',
      roadKerbTrim: 'rgba(252, 165, 165, 0.22)',
      roadSeam: 'rgba(8, 2, 3, 0.4)',
      roadGrime: 'rgba(6, 2, 2, 0.26)',
      waterBankOuter: 'rgba(16, 6, 7, 0.62)',
      waterBankInner: 'rgba(251, 146, 60, 0.24)',
      coverHighlight: 'rgba(254, 202, 202, 0.3)',
      coverShadowRim: 'rgba(8, 2, 3, 0.64)',
      coverRivet: 'rgba(248, 113, 113, 0.62)',
      provingTick: 'rgba(248, 113, 113, 0.16)',
      provingCornerMark: 'rgba(251, 191, 36, 0.28)',
      spawnHazardLight: '#fb923c',
      spawnHazardDark: '#1c0a0c',
      corePadOuter: '#2e181b',
      corePadRecess: 'rgba(251, 191, 36, 0.3)',
    },
  },
  'cobalt-fleet': {
    id: 'cobalt-fleet',
    name: 'Cobalt Fleet',
    shortDesc: 'Deep naval indigo & sonar teal',
    isLight: false,
    unlockType: 'sector',
    unlockSectorId: 'lvl_5',
    unlockSectorLabel: 'Clear Sector 5',
    swatches: ['#0b142a', '#152347', '#3b82f6', '#14b8a6'],
    canvas: {
      background: '#0b142a',
      menuBackdrop: '#070d1d',
      gridLine: 'rgba(147, 197, 253, 0.065)',
      perimeterStroke: 'rgba(96, 165, 250, 0.2)',
      waterFill: '#0b2f4f',
      waterStroke: '#2dd4bf',
      waterRipple: 'rgba(94, 234, 212, 0.22)',
      waterHighlightFill: 'rgba(20, 184, 166, 0.18)',
      waterHighlightStroke: '#5eead4',
      roadOuter: '#203463',
      roadOuterBlocked: '#27172b',
      roadInner: '#152347',
      roadInnerBlocked: '#1d1020',
      roadDash: 'rgba(147, 197, 253, 0.22)',
      roadDashBlocked: 'rgba(244, 63, 94, 0.34)',
      junctionFill: '#152347',
      junctionStroke: 'rgba(96, 165, 250, 0.2)',
      routeChevron: 'rgba(45, 212, 191, 0.3)',
      lowObsFill: '#1d2d52',
      lowObsStroke: '#60a5fa',
      lowObsDetail: 'rgba(191, 219, 254, 0.24)',
      tallObsShadow: 'rgba(2, 5, 14, 0.56)',
      tallObsFill: '#1f3361',
      tallObsStroke: '#60a5fa',
      tallObsHatch: 'rgba(45, 212, 191, 0.28)',
      tallObsBadgeBg: '#091329',
      tallObsBadgeText: '#5eead4',
      rangeFill: 'rgba(59, 130, 246, 0.1)',
      rangeStroke: 'rgba(96, 165, 250, 0.56)',
      rangeInvalidFill: 'rgba(244, 63, 94, 0.12)',
      rangeInvalidStroke: 'rgba(251, 113, 133, 0.78)',
      losShadow: 'rgba(2, 5, 14, 0.68)',
      spawnFill: '#29152d',
      baseFill: '#0b2d3b',
      floatingTextStroke: 'rgba(4, 10, 24, 0.94)',
      dangerHeatRgb: '244, 63, 94',
      dangerHeatCoreRgb: '251, 146, 60',
      roadRecess: 'rgba(2, 5, 14, 0.5)',
      roadKerbTrim: 'rgba(147, 197, 253, 0.26)',
      roadSeam: 'rgba(2, 5, 14, 0.38)',
      roadGrime: 'rgba(4, 8, 20, 0.22)',
      waterBankOuter: 'rgba(4, 12, 26, 0.62)',
      waterBankInner: 'rgba(94, 234, 212, 0.26)',
      coverHighlight: 'rgba(219, 234, 254, 0.36)',
      coverShadowRim: 'rgba(2, 5, 14, 0.62)',
      coverRivet: 'rgba(147, 197, 253, 0.68)',
      provingTick: 'rgba(147, 197, 253, 0.16)',
      provingCornerMark: 'rgba(45, 212, 191, 0.28)',
      spawnHazardLight: '#fb7185',
      spawnHazardDark: '#171024',
      corePadOuter: '#152d52',
      corePadRecess: 'rgba(45, 212, 191, 0.3)',
    },
  },
  'sandstorm-tan': {
    id: 'sandstorm-tan',
    name: 'Sandstorm',
    shortDesc: 'Warm desert parchment & dark ink',
    isLight: true,
    unlockType: 'sector',
    unlockSectorId: 'lvl_6',
    unlockSectorLabel: 'Clear Sector 6',
    swatches: ['#e7dac0', '#fbf6eb', '#c2410c', '#0f766e'],
    canvas: {
      background: '#e7dac0',
      menuBackdrop: '#efe5d1',
      gridLine: 'rgba(70, 49, 29, 0.09)',
      perimeterStroke: 'rgba(70, 49, 29, 0.24)',
      waterFill: '#7ab9b5',
      waterStroke: '#0f766e',
      waterRipple: 'rgba(255, 252, 240, 0.45)',
      waterHighlightFill: 'rgba(15, 118, 110, 0.2)',
      waterHighlightStroke: '#115e59',
      roadOuter: '#a8906b',
      roadOuterBlocked: '#d1a394',
      roadInner: '#ccb794',
      roadInnerBlocked: '#eccdc2',
      roadDash: 'rgba(70, 49, 29, 0.34)',
      roadDashBlocked: 'rgba(185, 28, 28, 0.46)',
      junctionFill: '#ccb794',
      junctionStroke: 'rgba(70, 49, 29, 0.26)',
      routeChevron: 'rgba(15, 118, 110, 0.42)',
      lowObsFill: '#b59c77',
      lowObsStroke: '#5c4328',
      lowObsDetail: 'rgba(70, 49, 29, 0.32)',
      tallObsShadow: 'rgba(44, 30, 16, 0.28)',
      tallObsFill: '#7d6343',
      tallObsStroke: '#46311d',
      tallObsHatch: 'rgba(194, 65, 12, 0.36)',
      tallObsBadgeBg: '#271a0e',
      tallObsBadgeText: '#fde68a',
      rangeFill: 'rgba(15, 118, 110, 0.12)',
      rangeStroke: 'rgba(15, 118, 110, 0.65)',
      rangeInvalidFill: 'rgba(185, 28, 28, 0.14)',
      rangeInvalidStroke: 'rgba(185, 28, 28, 0.8)',
      losShadow: 'rgba(44, 30, 16, 0.32)',
      spawnFill: '#f5b8a4',
      baseFill: '#b0dcd6',
      floatingTextStroke: 'rgba(39, 26, 14, 0.9)',
      dangerHeatRgb: '194, 65, 12',
      dangerHeatCoreRgb: '153, 27, 27',
      roadRecess: 'rgba(70, 49, 29, 0.2)',
      roadKerbTrim: 'rgba(255, 250, 240, 0.65)',
      roadSeam: 'rgba(70, 49, 29, 0.22)',
      roadGrime: 'rgba(70, 49, 29, 0.14)',
      waterBankOuter: 'rgba(100, 74, 42, 0.34)',
      waterBankInner: 'rgba(255, 252, 240, 0.55)',
      coverHighlight: 'rgba(255, 250, 240, 0.52)',
      coverShadowRim: 'rgba(44, 30, 16, 0.34)',
      coverRivet: 'rgba(251, 246, 235, 0.8)',
      provingTick: 'rgba(70, 49, 29, 0.2)',
      provingCornerMark: 'rgba(70, 49, 29, 0.32)',
      spawnHazardLight: '#c2410c',
      spawnHazardDark: '#271a0e',
      corePadOuter: '#b8a98e',
      corePadRecess: 'rgba(15, 118, 110, 0.36)',
    },
  },
  ultraviolet: {
    id: 'ultraviolet',
    name: 'Ultraviolet',
    shortDesc: 'Stealth obsidian & neon violet',
    isLight: false,
    unlockType: 'sector',
    unlockSectorId: 'lvl_7',
    unlockSectorLabel: 'Clear Sector 7',
    swatches: ['#120b20', '#201538', '#a855f7', '#ec4899'],
    canvas: {
      background: '#120b20',
      menuBackdrop: '#0b0714',
      gridLine: 'rgba(192, 132, 252, 0.07)',
      perimeterStroke: 'rgba(168, 85, 247, 0.22)',
      waterFill: '#19143d',
      waterStroke: '#c084fc',
      waterRipple: 'rgba(216, 180, 254, 0.22)',
      waterHighlightFill: 'rgba(168, 85, 247, 0.18)',
      waterHighlightStroke: '#e879f9',
      roadOuter: '#2d1f4d',
      roadOuterBlocked: '#2e1424',
      roadInner: '#1d1333',
      roadInnerBlocked: '#200d19',
      roadDash: 'rgba(216, 180, 254, 0.22)',
      roadDashBlocked: 'rgba(244, 63, 94, 0.34)',
      junctionFill: '#1d1333',
      junctionStroke: 'rgba(192, 132, 252, 0.2)',
      routeChevron: 'rgba(244, 114, 182, 0.3)',
      lowObsFill: '#291b42',
      lowObsStroke: '#a855f7',
      lowObsDetail: 'rgba(233, 213, 255, 0.24)',
      tallObsShadow: 'rgba(4, 1, 9, 0.58)',
      tallObsFill: '#2b1b47',
      tallObsStroke: '#c084fc',
      tallObsHatch: 'rgba(236, 72, 153, 0.3)',
      tallObsBadgeBg: '#120921',
      tallObsBadgeText: '#f5d0fe',
      rangeFill: 'rgba(168, 85, 247, 0.1)',
      rangeStroke: 'rgba(192, 132, 252, 0.58)',
      rangeInvalidFill: 'rgba(244, 63, 94, 0.12)',
      rangeInvalidStroke: 'rgba(251, 113, 133, 0.8)',
      losShadow: 'rgba(4, 1, 9, 0.7)',
      spawnFill: '#331229',
      baseFill: '#1b1640',
      floatingTextStroke: 'rgba(10, 4, 18, 0.94)',
      dangerHeatRgb: '236, 72, 153',
      dangerHeatCoreRgb: '244, 63, 94',
      roadRecess: 'rgba(4, 1, 9, 0.52)',
      roadKerbTrim: 'rgba(216, 180, 254, 0.24)',
      roadSeam: 'rgba(4, 1, 9, 0.4)',
      roadGrime: 'rgba(6, 2, 12, 0.24)',
      waterBankOuter: 'rgba(10, 4, 24, 0.62)',
      waterBankInner: 'rgba(232, 121, 249, 0.25)',
      coverHighlight: 'rgba(243, 232, 255, 0.34)',
      coverShadowRim: 'rgba(4, 1, 9, 0.64)',
      coverRivet: 'rgba(216, 180, 254, 0.68)',
      provingTick: 'rgba(192, 132, 252, 0.17)',
      provingCornerMark: 'rgba(244, 114, 182, 0.3)',
      spawnHazardLight: '#f472b6',
      spawnHazardDark: '#1b0a1a',
      corePadOuter: '#261a45',
      corePadRecess: 'rgba(192, 132, 252, 0.32)',
    },
  },
  'biohazard-olive': {
    id: 'biohazard-olive',
    name: 'Biohazard Olive',
    shortDesc: 'Military olive drab & toxic lime',
    isLight: false,
    unlockType: 'sector',
    unlockSectorId: 'lvl_8',
    unlockSectorLabel: 'Clear Sector 8',
    swatches: ['#13180c', '#212a16', '#84cc16', '#eab308'],
    canvas: {
      background: '#13180c',
      menuBackdrop: '#0c1008',
      gridLine: 'rgba(163, 230, 53, 0.065)',
      perimeterStroke: 'rgba(132, 204, 22, 0.2)',
      waterFill: '#182b1d',
      waterStroke: '#84cc16',
      waterRipple: 'rgba(190, 242, 100, 0.2)',
      waterHighlightFill: 'rgba(132, 204, 22, 0.16)',
      waterHighlightStroke: '#bef264',
      roadOuter: '#2f3b21',
      roadOuterBlocked: '#2b1b16',
      roadInner: '#202916',
      roadInnerBlocked: '#1e120f',
      roadDash: 'rgba(190, 242, 100, 0.2)',
      roadDashBlocked: 'rgba(239, 68, 68, 0.34)',
      junctionFill: '#202916',
      junctionStroke: 'rgba(163, 230, 53, 0.18)',
      routeChevron: 'rgba(250, 204, 21, 0.28)',
      lowObsFill: '#2b331d',
      lowObsStroke: '#84cc16',
      lowObsDetail: 'rgba(217, 249, 157, 0.22)',
      tallObsShadow: 'rgba(4, 6, 2, 0.56)',
      tallObsFill: '#2b361e',
      tallObsStroke: '#a3e635',
      tallObsHatch: 'rgba(234, 179, 8, 0.32)',
      tallObsBadgeBg: '#0e1409',
      tallObsBadgeText: '#fde047',
      rangeFill: 'rgba(132, 204, 22, 0.09)',
      rangeStroke: 'rgba(163, 230, 53, 0.54)',
      rangeInvalidFill: 'rgba(239, 68, 68, 0.12)',
      rangeInvalidStroke: 'rgba(248, 113, 113, 0.78)',
      losShadow: 'rgba(4, 6, 2, 0.68)',
      spawnFill: '#2e1612',
      baseFill: '#1c2b12',
      floatingTextStroke: 'rgba(8, 12, 4, 0.94)',
      dangerHeatRgb: '234, 179, 8',
      dangerHeatCoreRgb: '239, 68, 68',
      roadRecess: 'rgba(4, 6, 2, 0.52)',
      roadKerbTrim: 'rgba(190, 242, 100, 0.22)',
      roadSeam: 'rgba(4, 6, 2, 0.4)',
      roadGrime: 'rgba(5, 8, 2, 0.24)',
      waterBankOuter: 'rgba(8, 14, 6, 0.62)',
      waterBankInner: 'rgba(190, 242, 100, 0.22)',
      coverHighlight: 'rgba(236, 252, 203, 0.3)',
      coverShadowRim: 'rgba(4, 6, 2, 0.62)',
      coverRivet: 'rgba(190, 242, 100, 0.62)',
      provingTick: 'rgba(163, 230, 53, 0.16)',
      provingCornerMark: 'rgba(250, 204, 21, 0.28)',
      spawnHazardLight: '#eab308',
      spawnHazardDark: '#171c0e',
      corePadOuter: '#253318',
      corePadRecess: 'rgba(163, 230, 53, 0.3)',
    },
  },
  'solar-paper': {
    id: 'solar-paper',
    name: 'Blueprint Light',
    shortDesc: 'Crisp ice-white & cobalt ink',
    isLight: true,
    unlockType: 'sector',
    unlockSectorId: 'lvl_9',
    unlockSectorLabel: 'Clear Sector 9',
    swatches: ['#e0ebfc', '#ffffff', '#2563eb', '#0891b2'],
    canvas: {
      background: '#e0ebfc',
      menuBackdrop: '#e8f0fe',
      gridLine: 'rgba(37, 99, 235, 0.085)',
      perimeterStroke: 'rgba(37, 99, 235, 0.26)',
      waterFill: '#93c5fd',
      waterStroke: '#2563eb',
      waterRipple: 'rgba(255, 255, 255, 0.5)',
      waterHighlightFill: 'rgba(37, 99, 235, 0.2)',
      waterHighlightStroke: '#1d4ed8',
      roadOuter: '#93b4e8',
      roadOuterBlocked: '#d8b0b8',
      roadInner: '#c8daf7',
      roadInnerBlocked: '#f2d3d9',
      roadDash: 'rgba(30, 58, 110, 0.34)',
      roadDashBlocked: 'rgba(220, 38, 38, 0.45)',
      junctionFill: '#c8daf7',
      junctionStroke: 'rgba(30, 58, 110, 0.28)',
      routeChevron: 'rgba(37, 99, 235, 0.42)',
      lowObsFill: '#9cb5d9',
      lowObsStroke: '#1e3a6e',
      lowObsDetail: 'rgba(30, 58, 110, 0.3)',
      tallObsShadow: 'rgba(15, 35, 72, 0.24)',
      tallObsFill: '#5478b0',
      tallObsStroke: '#1e3a6e',
      tallObsHatch: 'rgba(37, 99, 235, 0.38)',
      tallObsBadgeBg: '#0f2348',
      tallObsBadgeText: '#bae6fd',
      rangeFill: 'rgba(37, 99, 235, 0.11)',
      rangeStroke: 'rgba(37, 99, 235, 0.65)',
      rangeInvalidFill: 'rgba(220, 38, 38, 0.14)',
      rangeInvalidStroke: 'rgba(220, 38, 38, 0.8)',
      losShadow: 'rgba(15, 35, 72, 0.3)',
      spawnFill: '#fecaca',
      baseFill: '#bae6fd',
      floatingTextStroke: 'rgba(15, 35, 72, 0.9)',
      dangerHeatRgb: '220, 38, 38',
      dangerHeatCoreRgb: '185, 28, 28',
      roadRecess: 'rgba(30, 58, 110, 0.18)',
      roadKerbTrim: 'rgba(255, 255, 255, 0.72)',
      roadSeam: 'rgba(30, 58, 110, 0.2)',
      roadGrime: 'rgba(30, 58, 110, 0.11)',
      waterBankOuter: 'rgba(59, 130, 246, 0.32)',
      waterBankInner: 'rgba(255, 255, 255, 0.6)',
      coverHighlight: 'rgba(255, 255, 255, 0.6)',
      coverShadowRim: 'rgba(15, 35, 72, 0.32)',
      coverRivet: 'rgba(239, 246, 255, 0.88)',
      provingTick: 'rgba(37, 99, 235, 0.2)',
      provingCornerMark: 'rgba(37, 99, 235, 0.34)',
      spawnHazardLight: '#2563eb',
      spawnHazardDark: '#0f2348',
      corePadOuter: '#aec8ed',
      corePadRecess: 'rgba(8, 145, 178, 0.36)',
    },
  },
  'obsidian-gold': {
    id: 'obsidian-gold',
    name: 'Black Site Gold',
    shortDesc: 'Pitch obsidian & gilded titanium',
    isLight: false,
    unlockType: 'sector',
    unlockSectorId: 'lvl_10',
    unlockSectorLabel: 'Clear Sector 10',
    swatches: ['#0d0d0f', '#19191e', '#eab308', '#cbd5e1'],
    canvas: {
      background: '#0d0d0f',
      menuBackdrop: '#070708',
      gridLine: 'rgba(250, 204, 21, 0.06)',
      perimeterStroke: 'rgba(234, 179, 8, 0.2)',
      waterFill: '#111b24',
      waterStroke: '#cbd5e1',
      waterRipple: 'rgba(253, 224, 71, 0.18)',
      waterHighlightFill: 'rgba(234, 179, 8, 0.14)',
      waterHighlightStroke: '#fde047',
      roadOuter: '#27272f',
      roadOuterBlocked: '#261414',
      roadInner: '#18181e',
      roadInnerBlocked: '#1b0d0d',
      roadDash: 'rgba(250, 204, 21, 0.24)',
      roadDashBlocked: 'rgba(239, 68, 68, 0.34)',
      junctionFill: '#18181e',
      junctionStroke: 'rgba(234, 179, 8, 0.22)',
      routeChevron: 'rgba(250, 204, 21, 0.32)',
      lowObsFill: '#24242b',
      lowObsStroke: '#eab308',
      lowObsDetail: 'rgba(254, 240, 138, 0.24)',
      tallObsShadow: 'rgba(0, 0, 0, 0.65)',
      tallObsFill: '#232329',
      tallObsStroke: '#facc15',
      tallObsHatch: 'rgba(234, 179, 8, 0.3)',
      tallObsBadgeBg: '#09090b',
      tallObsBadgeText: '#fde047',
      rangeFill: 'rgba(234, 179, 8, 0.09)',
      rangeStroke: 'rgba(250, 204, 21, 0.56)',
      rangeInvalidFill: 'rgba(239, 68, 68, 0.12)',
      rangeInvalidStroke: 'rgba(248, 113, 113, 0.78)',
      losShadow: 'rgba(0, 0, 0, 0.74)',
      spawnFill: '#2b1212',
      baseFill: '#241f0b',
      floatingTextStroke: 'rgba(0, 0, 0, 0.96)',
      dangerHeatRgb: '234, 179, 8',
      dangerHeatCoreRgb: '239, 68, 68',
      roadRecess: 'rgba(0, 0, 0, 0.58)',
      roadKerbTrim: 'rgba(250, 204, 21, 0.24)',
      roadSeam: 'rgba(0, 0, 0, 0.44)',
      roadGrime: 'rgba(0, 0, 0, 0.28)',
      waterBankOuter: 'rgba(4, 4, 6, 0.68)',
      waterBankInner: 'rgba(250, 204, 21, 0.22)',
      coverHighlight: 'rgba(254, 249, 195, 0.34)',
      coverShadowRim: 'rgba(0, 0, 0, 0.68)',
      coverRivet: 'rgba(250, 204, 21, 0.72)',
      provingTick: 'rgba(250, 204, 21, 0.16)',
      provingCornerMark: 'rgba(250, 204, 21, 0.3)',
      spawnHazardLight: '#eab308',
      spawnHazardDark: '#121215',
      corePadOuter: '#222229',
      corePadRecess: 'rgba(250, 204, 21, 0.34)',
    },
  },
};

export const THEME_LIST: readonly ThemePalette[] = [
  THEME_PALETTES['tactical-dark'],
  THEME_PALETTES['daylight'],
  THEME_PALETTES['amber-crt'],
  THEME_PALETTES['arctic-slate'],
  THEME_PALETTES['night-ops'],
  THEME_PALETTES['crimson-forge'],
  THEME_PALETTES['cobalt-fleet'],
  THEME_PALETTES['sandstorm-tan'],
  THEME_PALETTES['ultraviolet'],
  THEME_PALETTES['biohazard-olive'],
  THEME_PALETTES['solar-paper'],
  THEME_PALETTES['obsidian-gold'],
] as const;

export function isThemeId(value: unknown): value is ThemeId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(THEME_PALETTES, value)
  );
}

export function getThemePalette(themeId: unknown): ThemePalette {
  return isThemeId(themeId)
    ? THEME_PALETTES[themeId]
    : THEME_PALETTES[DEFAULT_THEME_ID];
}

export function getSectorThemeReward(levelId: string): ThemeId | null {
  return Object.prototype.hasOwnProperty.call(SECTOR_THEME_REWARDS, levelId)
    ? SECTOR_THEME_REWARDS[levelId]
    : null;
}

export function applyThemeToDocument(themeId: ThemeId): void {
  if (typeof document === 'undefined') return;
  const palette = getThemePalette(themeId);
  document.documentElement.dataset.theme = palette.id;
  document.documentElement.style.colorScheme = palette.isLight ? 'light' : 'dark';
  liveCanvasThemeCache.clear();
}

const THEME_25D_PRESETS: Record<ThemeId, Omit<ResolvedCanvasThemeTokens, 'terrain'>> = {
  'tactical-dark': {
    uiSurface: '#101822',
    uiSurface2: '#131d29',
    uiText: '#e8eef5',
    uiTextMuted: '#94a3b8',
    uiBorder: 'rgba(71, 85, 105, 0.9)',
    accent: '#f97316',
    secondary: '#38bdf8',
    danger: '#f87171',
    success: '#34d399',
    warning: '#fbbf24',
    selectionRing: '#f8fafc',
    footprintRing: 'rgba(148, 163, 184, 0.46)',
    padHousing: '#1e2c3b',
    padRecess: '#131d28',
    padStroke: '#38bdf8',
    trapHousing: '#273647',
    trapRecess: '#121a24',
    trapBlade: '#e2e8f0',
    turretBase: '#1e2b3a',
    turretBaseDark: '#101822',
    turretBaseLight: '#475c73',
    turretPlate: '#2a3b4f',
    turretMetal: '#94a3b8',
    turretMetalEdge: '#0b1016',
    contactShadow: 'rgba(2, 6, 12, 0.46)',
  },
  daylight: {
    uiSurface: '#ffffff',
    uiSurface2: '#f4f7fb',
    uiText: '#0f172a',
    uiTextMuted: '#475569',
    uiBorder: 'rgba(100, 116, 139, 0.78)',
    accent: '#ea580c',
    secondary: '#0284c7',
    danger: '#dc2626',
    success: '#059669',
    warning: '#d97706',
    selectionRing: '#0f172a',
    footprintRing: 'rgba(15, 23, 42, 0.4)',
    padHousing: '#b2c2d4',
    padRecess: '#d7e2ee',
    padStroke: '#0284c7',
    trapHousing: '#8fa3b8',
    trapRecess: '#475569',
    trapBlade: '#f8fafc',
    turretBase: '#b8c7d8',
    turretBaseDark: '#7c90a6',
    turretBaseLight: '#f8fafc',
    turretPlate: '#d2deeb',
    turretMetal: '#64748b',
    turretMetalEdge: '#1e293b',
    contactShadow: 'rgba(15, 23, 42, 0.24)',
  },
  'amber-crt': {
    uiSurface: '#191208',
    uiSurface2: '#21180b',
    uiText: '#fef3c7',
    uiTextMuted: '#d9a04b',
    uiBorder: 'rgba(217, 119, 6, 0.72)',
    accent: '#f59e0b',
    secondary: '#a3e635',
    danger: '#f87171',
    success: '#a3e635',
    warning: '#fbbf24',
    selectionRing: '#fef3c7',
    footprintRing: 'rgba(251, 191, 36, 0.44)',
    padHousing: '#302210',
    padRecess: '#1d1408',
    padStroke: '#fbbf24',
    trapHousing: '#3b2a14',
    trapRecess: '#1a1207',
    trapBlade: '#fde68a',
    turretBase: '#2e2110',
    turretBaseDark: '#171006',
    turretBaseLight: '#6b4d23',
    turretPlate: '#3d2c15',
    turretMetal: '#d6b37c',
    turretMetalEdge: '#120c04',
    contactShadow: 'rgba(4, 2, 0, 0.5)',
  },
  'arctic-slate': {
    uiSurface: '#132132',
    uiSurface2: '#18293d',
    uiText: '#f0f9ff',
    uiTextMuted: '#8cb2d4',
    uiBorder: 'rgba(125, 211, 252, 0.55)',
    accent: '#06b6d4',
    secondary: '#93c5fd',
    danger: '#fb7185',
    success: '#34d399',
    warning: '#fbbf24',
    selectionRing: '#f0f9ff',
    footprintRing: 'rgba(125, 211, 252, 0.44)',
    padHousing: '#21354b',
    padRecess: '#142334',
    padStroke: '#22d3ee',
    trapHousing: '#294059',
    trapRecess: '#132030',
    trapBlade: '#e0f2fe',
    turretBase: '#203449',
    turretBaseDark: '#111d2b',
    turretBaseLight: '#4e7194',
    turretPlate: '#2b4560',
    turretMetal: '#93c5fd',
    turretMetalEdge: '#0b1420',
    contactShadow: 'rgba(4, 10, 18, 0.48)',
  },
  'night-ops': {
    uiSurface: '#09100c',
    uiSurface2: '#0e1812',
    uiText: '#e6f9ed',
    uiTextMuted: '#76b88e',
    uiBorder: 'rgba(74, 222, 128, 0.52)',
    accent: '#22c55e',
    secondary: '#34d399',
    danger: '#f87171',
    success: '#4ade80',
    warning: '#fbbf24',
    selectionRing: '#dcfce7',
    footprintRing: 'rgba(74, 222, 128, 0.44)',
    padHousing: '#132419',
    padRecess: '#0a140e',
    padStroke: '#4ade80',
    trapHousing: '#182e20',
    trapRecess: '#09120c',
    trapBlade: '#bbf7d0',
    turretBase: '#122218',
    turretBaseDark: '#070f0a',
    turretBaseLight: '#2d573d',
    turretPlate: '#1a3022',
    turretMetal: '#86efac',
    turretMetalEdge: '#030704',
    contactShadow: 'rgba(0, 0, 0, 0.58)',
  },
  'crimson-forge': {
    uiSurface: '#1d1012',
    uiSurface2: '#261518',
    uiText: '#fef2f2',
    uiTextMuted: '#e5989b',
    uiBorder: 'rgba(248, 113, 113, 0.56)',
    accent: '#ef4444',
    secondary: '#f59e0b',
    danger: '#fb7185',
    success: '#34d399',
    warning: '#fbbf24',
    selectionRing: '#fef2f2',
    footprintRing: 'rgba(248, 113, 113, 0.44)',
    padHousing: '#331a1e',
    padRecess: '#1f0f12',
    padStroke: '#f87171',
    trapHousing: '#3d1f24',
    trapRecess: '#1c0c0f',
    trapBlade: '#fecaca',
    turretBase: '#30181c',
    turretBaseDark: '#190b0d',
    turretBaseLight: '#6e3840',
    turretPlate: '#402026',
    turretMetal: '#fda4af',
    turretMetalEdge: '#110607',
    contactShadow: 'rgba(8, 2, 3, 0.54)',
  },
  'cobalt-fleet': {
    uiSurface: '#0f1a36',
    uiSurface2: '#152347',
    uiText: '#eff6ff',
    uiTextMuted: '#93b7e8',
    uiBorder: 'rgba(147, 197, 253, 0.56)',
    accent: '#3b82f6',
    secondary: '#14b8a6',
    danger: '#fb7185',
    success: '#2dd4bf',
    warning: '#fbbf24',
    selectionRing: '#eff6ff',
    footprintRing: 'rgba(147, 197, 253, 0.44)',
    padHousing: '#1c2f5c',
    padRecess: '#111d3b',
    padStroke: '#60a5fa',
    trapHousing: '#233a70',
    trapRecess: '#101b38',
    trapBlade: '#dbeafe',
    turretBase: '#1b2d57',
    turretBaseDark: '#0d1730',
    turretBaseLight: '#4366ad',
    turretPlate: '#243c73',
    turretMetal: '#93c5fd',
    turretMetalEdge: '#070d1d',
    contactShadow: 'rgba(2, 5, 14, 0.54)',
  },
  'sandstorm-tan': {
    uiSurface: '#fbf6eb',
    uiSurface2: '#f1e7d3',
    uiText: '#271a0e',
    uiTextMuted: '#694d31',
    uiBorder: 'rgba(100, 68, 34, 0.68)',
    accent: '#c2410c',
    secondary: '#0f766e',
    danger: '#b91c1c',
    success: '#047857',
    warning: '#b45309',
    selectionRing: '#271a0e',
    footprintRing: 'rgba(44, 30, 16, 0.4)',
    padHousing: '#bfa884',
    padRecess: '#ded0b6',
    padStroke: '#0f766e',
    trapHousing: '#a18963',
    trapRecess: '#5c4529',
    trapBlade: '#fbf6eb',
    turretBase: '#c2ad8c',
    turretBaseDark: '#8c7350',
    turretBaseLight: '#fbf6eb',
    turretPlate: '#d9c7a9',
    turretMetal: '#6e563a',
    turretMetalEdge: '#271a0e',
    contactShadow: 'rgba(44, 30, 16, 0.26)',
  },
  ultraviolet: {
    uiSurface: '#170f29',
    uiSurface2: '#201538',
    uiText: '#faf5ff',
    uiTextMuted: '#c09de6',
    uiBorder: 'rgba(192, 132, 252, 0.58)',
    accent: '#a855f7',
    secondary: '#ec4899',
    danger: '#fb7185',
    success: '#34d399',
    warning: '#fbbf24',
    selectionRing: '#faf5ff',
    footprintRing: 'rgba(216, 180, 254, 0.44)',
    padHousing: '#281a45',
    padRecess: '#170e29',
    padStroke: '#c084fc',
    trapHousing: '#322057',
    trapRecess: '#160d29',
    trapBlade: '#f3e8ff',
    turretBase: '#261842',
    turretBaseDark: '#130b24',
    turretBaseLight: '#5e3f99',
    turretPlate: '#332159',
    turretMetal: '#d8b4fe',
    turretMetalEdge: '#0b0714',
    contactShadow: 'rgba(4, 1, 9, 0.56)',
  },
  'biohazard-olive': {
    uiSurface: '#181f10',
    uiSurface2: '#212a16',
    uiText: '#f7fee7',
    uiTextMuted: '#a3c278',
    uiBorder: 'rgba(163, 230, 53, 0.54)',
    accent: '#84cc16',
    secondary: '#eab308',
    danger: '#f87171',
    success: '#a3e635',
    warning: '#facc15',
    selectionRing: '#f7fee7',
    footprintRing: 'rgba(190, 242, 100, 0.44)',
    padHousing: '#28331a',
    padRecess: '#181f0f',
    padStroke: '#a3e635',
    trapHousing: '#313f20',
    trapRecess: '#161d0d',
    trapBlade: '#ecfccb',
    turretBase: '#263019',
    turretBaseDark: '#13180c',
    turretBaseLight: '#566b38',
    turretPlate: '#334221',
    turretMetal: '#bef264',
    turretMetalEdge: '#0c1008',
    contactShadow: 'rgba(4, 6, 2, 0.54)',
  },
  'solar-paper': {
    uiSurface: '#ffffff',
    uiSurface2: '#f1f6ff',
    uiText: '#0f2348',
    uiTextMuted: '#3b5b92',
    uiBorder: 'rgba(37, 99, 235, 0.58)',
    accent: '#2563eb',
    secondary: '#0891b2',
    danger: '#dc2626',
    success: '#059669',
    warning: '#d97706',
    selectionRing: '#0f2348',
    footprintRing: 'rgba(15, 35, 72, 0.4)',
    padHousing: '#b0c7eb',
    padRecess: '#dae7fc',
    padStroke: '#2563eb',
    trapHousing: '#89a8d9',
    trapRecess: '#3b5b92',
    trapBlade: '#ffffff',
    turretBase: '#b4caec',
    turretBaseDark: '#7999cc',
    turretBaseLight: '#ffffff',
    turretPlate: '#cfe0fa',
    turretMetal: '#496da6',
    turretMetalEdge: '#0f2348',
    contactShadow: 'rgba(15, 35, 72, 0.24)',
  },
  'obsidian-gold': {
    uiSurface: '#121215',
    uiSurface2: '#19191e',
    uiText: '#fefce8',
    uiTextMuted: '#c9b97e',
    uiBorder: 'rgba(250, 204, 21, 0.56)',
    accent: '#eab308',
    secondary: '#cbd5e1',
    danger: '#f87171',
    success: '#34d399',
    warning: '#facc15',
    selectionRing: '#fef08a',
    footprintRing: 'rgba(250, 204, 21, 0.44)',
    padHousing: '#222229',
    padRecess: '#131317',
    padStroke: '#eab308',
    trapHousing: '#2a2a33',
    trapRecess: '#111115',
    trapBlade: '#fef9c3',
    turretBase: '#202027',
    turretBaseDark: '#0e0e12',
    turretBaseLight: '#524e3a',
    turretPlate: '#2b2b34',
    turretMetal: '#e2e8f0',
    turretMetalEdge: '#070708',
    contactShadow: 'rgba(0, 0, 0, 0.6)',
  },
};

export const PHASE1_TERRAIN_OKLCH_SPECS: Readonly<
  Record<Phase1TerrainThemeId, Phase1TerrainOklchSpec>
> = {
  'tactical-dark': {
    groundL: 0.25,
    surfaceAltL: 0.275,
    borderL: 0.15,
    groundC: 0.016,
    roadL: 0.37,
    roadC: 0.018,
    waterShallowC: 0.062,
    waterDeepC: 0.056,
    shadowAlpha: 0.50,
    oklch: {
      groundBase: 'oklch(0.25 0.016 242)',
      groundAlt: 'oklch(0.275 0.016 242)',
      groundSub: 'oklch(0.15 0.014 244)',
      groundTick: 'oklch(0.76 0.020 242 / 0.20)',
      groundGrid: 'oklch(0.76 0.020 242 / 0.16)',
      groundVignette: 'oklch(0.08 0.012 245 / 0.48)',
      roadShoulder: 'oklch(0.21 0.018 240)',
      roadAo: 'oklch(0.08 0.010 245 / 0.52)',
      roadCurb: 'oklch(0.45 0.018 240)',
      roadAsphalt: 'oklch(0.37 0.018 242)',
      roadRut: 'oklch(0.24 0.014 242 / 0.44)',
      roadMarking: 'oklch(0.86 0.014 242 / 0.30)',
      roadBlocked: 'oklch(0.28 0.030 18)',
      obsAo: 'oklch(0.08 0.010 245)',
      obsShadow: 'oklch(0.08 0.010 245 / 0.50)',
      obsRim: 'oklch(0.93 0.016 242 / 0.42)',
      obsSide: 'oklch(0.18 0.016 244)',
      waterShallow: 'oklch(0.38 0.062 230)',
      waterDeep: 'oklch(0.24 0.056 238)',
      waterQuay: 'oklch(0.30 0.018 242)',
      waterFoam: 'oklch(0.86 0.024 225 / 0.46)',
      actorOutline: 'oklch(0.21 0.016 245)',
    },
    fallback: {
      groundBase: '#1c232d',
      groundAlt: '#232b36',
      groundSub: '#0d1218',
      groundTick: 'rgba(176, 192, 212, 0.20)',
      groundGrid: 'rgba(176, 192, 212, 0.16)',
      groundVignette: 'rgba(6, 10, 16, 0.48)',
      roadShoulder: '#141b23',
      roadAo: 'rgba(4, 8, 14, 0.52)',
      roadCurb: '#4e5c6c',
      roadAsphalt: '#384351',
      roadRut: 'rgba(16, 22, 30, 0.44)',
      roadMarking: 'rgba(206, 218, 232, 0.30)',
      roadBlocked: '#311a21',
      obsAo: '#060a10',
      obsShadow: 'rgba(4, 8, 14, 0.50)',
      obsRim: 'rgba(226, 236, 248, 0.42)',
      obsSide: '#111720',
      waterShallow: '#1c4b68',
      waterDeep: '#0d263b',
      waterQuay: '#27313e',
      waterFoam: 'rgba(196, 226, 240, 0.46)',
      actorOutline: '#161d26',
    },
  },
  daylight: {
    groundL: 0.76,
    surfaceAltL: 0.735,
    borderL: 0.64,
    groundC: 0.015,
    roadL: 0.60,
    roadC: 0.014,
    waterShallowC: 0.068,
    waterDeepC: 0.064,
    shadowAlpha: 0.32,
    oklch: {
      groundBase: 'oklch(0.76 0.015 232)',
      groundAlt: 'oklch(0.735 0.016 230)',
      groundSub: 'oklch(0.64 0.016 234)',
      groundTick: 'oklch(0.28 0.020 245 / 0.22)',
      groundGrid: 'oklch(0.28 0.020 245 / 0.16)',
      groundVignette: 'oklch(0.38 0.018 240 / 0.30)',
      roadShoulder: 'oklch(0.68 0.016 226)',
      roadAo: 'oklch(0.22 0.018 245 / 0.32)',
      roadCurb: 'oklch(0.72 0.012 236)',
      roadAsphalt: 'oklch(0.60 0.014 242)',
      roadRut: 'oklch(0.45 0.014 242 / 0.28)',
      roadMarking: 'oklch(0.95 0.008 235 / 0.62)',
      roadBlocked: 'oklch(0.58 0.034 20)',
      obsAo: 'oklch(0.24 0.018 248)',
      obsShadow: 'oklch(0.22 0.020 250 / 0.32)',
      obsRim: 'oklch(0.97 0.008 235 / 0.68)',
      obsSide: 'oklch(0.39 0.018 242)',
      waterShallow: 'oklch(0.67 0.068 230)',
      waterDeep: 'oklch(0.51 0.064 238)',
      waterQuay: 'oklch(0.56 0.016 238)',
      waterFoam: 'oklch(0.96 0.010 225 / 0.68)',
      actorOutline: 'oklch(0.22 0.018 248)',
    },
    fallback: {
      groundBase: '#aeb7bf',
      groundAlt: '#a4aeb7',
      groundSub: '#86909a',
      groundTick: 'rgba(30, 42, 56, 0.22)',
      groundGrid: 'rgba(30, 42, 56, 0.16)',
      groundVignette: 'rgba(46, 58, 72, 0.30)',
      roadShoulder: '#969fa6',
      roadAo: 'rgba(20, 30, 42, 0.32)',
      roadCurb: '#a2abb4',
      roadAsphalt: '#7a838e',
      roadRut: 'rgba(54, 62, 72, 0.28)',
      roadMarking: 'rgba(238, 243, 248, 0.62)',
      roadBlocked: '#9c7272',
      obsAo: '#1e2936',
      obsShadow: 'rgba(18, 28, 42, 0.32)',
      obsRim: 'rgba(244, 248, 252, 0.68)',
      obsSide: '#404b58',
      waterShallow: '#6fa7cf',
      waterDeep: '#417199',
      waterQuay: '#6f7984',
      waterFoam: 'rgba(240, 248, 252, 0.68)',
      actorOutline: '#1a222e',
    },
  },
  'amber-crt': {
    groundL: 0.24,
    surfaceAltL: 0.265,
    borderL: 0.15,
    groundC: 0.020,
    roadL: 0.36,
    roadC: 0.026,
    waterShallowC: 0.056,
    waterDeepC: 0.048,
    shadowAlpha: 0.50,
    oklch: {
      groundBase: 'oklch(0.24 0.020 75)',
      groundAlt: 'oklch(0.265 0.021 75)',
      groundSub: 'oklch(0.15 0.016 74)',
      groundTick: 'oklch(0.80 0.028 80 / 0.20)',
      groundGrid: 'oklch(0.80 0.028 80 / 0.16)',
      groundVignette: 'oklch(0.08 0.014 72 / 0.50)',
      roadShoulder: 'oklch(0.20 0.022 74)',
      roadAo: 'oklch(0.08 0.012 72 / 0.54)',
      roadCurb: 'oklch(0.44 0.026 75)',
      roadAsphalt: 'oklch(0.36 0.026 75)',
      roadRut: 'oklch(0.22 0.018 74 / 0.44)',
      roadMarking: 'oklch(0.86 0.028 82 / 0.34)',
      roadBlocked: 'oklch(0.29 0.032 32)',
      obsAo: 'oklch(0.08 0.012 72)',
      obsShadow: 'oklch(0.08 0.012 72 / 0.50)',
      obsRim: 'oklch(0.92 0.028 84 / 0.38)',
      obsSide: 'oklch(0.20 0.020 75)',
      waterShallow: 'oklch(0.37 0.056 142)',
      waterDeep: 'oklch(0.24 0.048 148)',
      waterQuay: 'oklch(0.29 0.022 75)',
      waterFoam: 'oklch(0.88 0.026 112 / 0.44)',
      actorOutline: 'oklch(0.20 0.018 74)',
    },
    fallback: {
      groundBase: '#251e13',
      groundAlt: '#2d2417',
      groundSub: '#130e07',
      groundTick: 'rgba(232, 198, 128, 0.20)',
      groundGrid: 'rgba(232, 198, 128, 0.16)',
      groundVignette: 'rgba(8, 5, 2, 0.50)',
      roadShoulder: '#1b140b',
      roadAo: 'rgba(6, 4, 1, 0.54)',
      roadCurb: '#5c492f',
      roadAsphalt: '#443723',
      roadRut: 'rgba(16, 11, 5, 0.44)',
      roadMarking: 'rgba(248, 212, 126, 0.34)',
      roadBlocked: '#3e1f18',
      obsAo: '#070502',
      obsShadow: 'rgba(8, 5, 2, 0.50)',
      obsRim: 'rgba(250, 228, 160, 0.38)',
      obsSide: '#1c160d',
      waterShallow: '#244931',
      waterDeep: '#132b1c',
      waterQuay: '#332919',
      waterFoam: 'rgba(214, 232, 186, 0.44)',
      actorOutline: '#1d170d',
    },
  },
  'arctic-slate': {
    groundL: 0.26,
    surfaceAltL: 0.285,
    borderL: 0.16,
    groundC: 0.020,
    roadL: 0.38,
    roadC: 0.024,
    waterShallowC: 0.068,
    waterDeepC: 0.062,
    shadowAlpha: 0.48,
    oklch: {
      groundBase: 'oklch(0.26 0.020 248)',
      groundAlt: 'oklch(0.285 0.020 248)',
      groundSub: 'oklch(0.16 0.018 250)',
      groundTick: 'oklch(0.86 0.024 235 / 0.20)',
      groundGrid: 'oklch(0.86 0.024 235 / 0.16)',
      groundVignette: 'oklch(0.08 0.014 250 / 0.48)',
      roadShoulder: 'oklch(0.22 0.022 246)',
      roadAo: 'oklch(0.08 0.014 250 / 0.50)',
      roadCurb: 'oklch(0.46 0.024 244)',
      roadAsphalt: 'oklch(0.38 0.024 246)',
      roadRut: 'oklch(0.24 0.018 248 / 0.44)',
      roadMarking: 'oklch(0.90 0.018 232 / 0.32)',
      roadBlocked: 'oklch(0.30 0.030 335)',
      obsAo: 'oklch(0.08 0.014 250)',
      obsShadow: 'oklch(0.08 0.014 250 / 0.48)',
      obsRim: 'oklch(0.94 0.018 232 / 0.44)',
      obsSide: 'oklch(0.22 0.020 248)',
      waterShallow: 'oklch(0.42 0.068 222)',
      waterDeep: 'oklch(0.27 0.062 232)',
      waterQuay: 'oklch(0.32 0.022 246)',
      waterFoam: 'oklch(0.90 0.022 222 / 0.48)',
      actorOutline: 'oklch(0.21 0.018 248)',
    },
    fallback: {
      groundBase: '#1b2839',
      groundAlt: '#223144',
      groundSub: '#0d1622',
      groundTick: 'rgba(186, 220, 248, 0.20)',
      groundGrid: 'rgba(186, 220, 248, 0.16)',
      groundVignette: 'rgba(4, 10, 18, 0.48)',
      roadShoulder: '#14202f',
      roadAo: 'rgba(4, 10, 18, 0.50)',
      roadCurb: '#506a88',
      roadAsphalt: '#384d67',
      roadRut: 'rgba(12, 22, 34, 0.44)',
      roadMarking: 'rgba(206, 232, 250, 0.32)',
      roadBlocked: '#3b2333',
      obsAo: '#060d18',
      obsShadow: 'rgba(4, 10, 18, 0.48)',
      obsRim: 'rgba(226, 242, 255, 0.44)',
      obsSide: '#14202f',
      waterShallow: '#1d5575',
      waterDeep: '#0e304a',
      waterQuay: '#293d54',
      waterFoam: 'rgba(204, 236, 252, 0.48)',
      actorOutline: '#131e2c',
    },
  },
  'night-ops': {
    groundL: 0.24,
    surfaceAltL: 0.265,
    borderL: 0.14,
    groundC: 0.020,
    roadL: 0.36,
    roadC: 0.024,
    waterShallowC: 0.062,
    waterDeepC: 0.052,
    shadowAlpha: 0.52,
    oklch: {
      groundBase: 'oklch(0.24 0.020 155)',
      groundAlt: 'oklch(0.265 0.020 155)',
      groundSub: 'oklch(0.14 0.016 155)',
      groundTick: 'oklch(0.80 0.028 155 / 0.20)',
      groundGrid: 'oklch(0.80 0.028 155 / 0.16)',
      groundVignette: 'oklch(0.06 0.012 155 / 0.52)',
      roadShoulder: 'oklch(0.20 0.020 155)',
      roadAo: 'oklch(0.06 0.010 155 / 0.54)',
      roadCurb: 'oklch(0.43 0.024 155)',
      roadAsphalt: 'oklch(0.36 0.024 155)',
      roadRut: 'oklch(0.22 0.016 155 / 0.44)',
      roadMarking: 'oklch(0.84 0.026 155 / 0.30)',
      roadBlocked: 'oklch(0.27 0.030 18)',
      obsAo: 'oklch(0.06 0.010 155)',
      obsShadow: 'oklch(0.06 0.010 155 / 0.52)',
      obsRim: 'oklch(0.90 0.024 155 / 0.40)',
      obsSide: 'oklch(0.19 0.018 155)',
      waterShallow: 'oklch(0.35 0.062 172)',
      waterDeep: 'oklch(0.22 0.052 176)',
      waterQuay: 'oklch(0.29 0.022 155)',
      waterFoam: 'oklch(0.86 0.024 170 / 0.44)',
      actorOutline: 'oklch(0.19 0.018 155)',
    },
    fallback: {
      groundBase: '#17271d',
      groundAlt: '#1d3024',
      groundSub: '#09120c',
      groundTick: 'rgba(142, 222, 170, 0.20)',
      groundGrid: 'rgba(142, 222, 170, 0.16)',
      groundVignette: 'rgba(2, 8, 5, 0.52)',
      roadShoulder: '#101d15',
      roadAo: 'rgba(2, 8, 5, 0.54)',
      roadCurb: '#3e604b',
      roadAsphalt: '#30493a',
      roadRut: 'rgba(6, 14, 9, 0.44)',
      roadMarking: 'rgba(154, 232, 180, 0.30)',
      roadBlocked: '#351a1f',
      obsAo: '#020704',
      obsShadow: 'rgba(2, 8, 5, 0.52)',
      obsRim: 'rgba(168, 238, 192, 0.40)',
      obsSide: '#101d15',
      waterShallow: '#144a3c',
      waterDeep: '#092922',
      waterQuay: '#21372a',
      waterFoam: 'rgba(182, 236, 208, 0.44)',
      actorOutline: '#101d15',
    },
  },
};

export function deriveFallbackTerrainTokens(
  canvas: CanvasThemePalette,
  themeId?: ThemeId
): TerrainPaletteTokens {
  if (
    themeId &&
    Object.prototype.hasOwnProperty.call(PHASE1_TERRAIN_OKLCH_SPECS, themeId)
  ) {
    return { ...PHASE1_TERRAIN_OKLCH_SPECS[themeId as Phase1TerrainThemeId].fallback };
  }
  return {
    groundBase: canvas.background,
    groundAlt: canvas.roadOuter,
    groundSub: canvas.menuBackdrop,
    groundTick: canvas.provingTick,
    groundGrid: canvas.gridLine,
    groundVignette: canvas.roadRecess,
    roadShoulder: canvas.roadOuter,
    roadAo: canvas.roadRecess,
    roadCurb: canvas.roadOuter,
    roadAsphalt: canvas.roadInner,
    roadRut: canvas.roadGrime,
    roadMarking: canvas.roadDash,
    roadBlocked: canvas.roadInnerBlocked,
    obsAo: canvas.coverShadowRim,
    obsShadow: canvas.tallObsShadow,
    obsRim: canvas.coverHighlight,
    obsSide: canvas.coverShadowRim,
    waterShallow: canvas.waterFill,
    waterDeep: canvas.waterBankOuter,
    waterQuay: canvas.lowObsFill,
    waterFoam: canvas.waterRipple,
    actorOutline: canvas.floatingTextStroke,
  };
}

export function resolveTerrainTokens(pal: CanvasThemePalette): TerrainPaletteTokens {
  return pal.terrain ?? deriveFallbackTerrainTokens(pal);
}

const liveCanvasThemeCache = new Map<
  ThemeId,
  CanvasThemePalette & ResolvedCanvasThemeTokens
>();

export function clearLiveCanvasThemeCache(): void {
  liveCanvasThemeCache.clear();
}

/**
 * Resolves a unified Battlefield Canvas palette combining THEME_PALETTES[id].canvas,
 * 2.5D turret/trap/pad tokens, and live `--sf-*` CSS custom properties when mounted
 * in the DOM (cached per ThemeId so zero getComputedStyle calls run inside 60 FPS loops).
 */
export function resolveLiveCanvasThemePalette(
  themeId?: unknown
): CanvasThemePalette & ResolvedCanvasThemeTokens {
  const palette = getThemePalette(themeId);
  const id = palette.id;
  const cached = liveCanvasThemeCache.get(id);
  if (cached) return cached;

  const preset = THEME_25D_PRESETS[id];
  const baseTerrain = deriveFallbackTerrainTokens(palette.canvas, id);
  let uiSurface = preset.uiSurface;
  let uiSurface2 = preset.uiSurface2;
  let uiText = preset.uiText;
  let uiTextMuted = preset.uiTextMuted;
  let uiBorder = preset.uiBorder;
  let accent = preset.accent;
  let secondary = preset.secondary;
  let danger = preset.danger;
  let success = preset.success;
  let warning = preset.warning;
  let terrain: TerrainPaletteTokens = { ...baseTerrain };

  if (
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    typeof window.getComputedStyle === 'function' &&
    document.documentElement?.dataset?.theme === id
  ) {
    const cs = window.getComputedStyle(document.documentElement);
    const readVar = (name: string, fallback: string): string => {
      const v = cs.getPropertyValue(name)?.trim();
      return v ? v : fallback;
    };
    uiSurface = readVar('--sf-surface', uiSurface);
    uiSurface2 = readVar('--sf-surface-2', uiSurface2);
    uiText = readVar('--sf-text', uiText);
    uiTextMuted = readVar('--sf-text-muted', uiTextMuted);
    uiBorder = readVar('--sf-border-strong', uiBorder);
    accent = readVar('--sf-accent', accent);
    secondary = readVar('--sf-secondary', secondary);
    danger = readVar('--sf-danger-text', danger);
    success = readVar('--sf-success-text', success);
    warning = readVar('--sf-warning-text', warning);
    terrain = {
      groundBase: readVar('--sf-ground-base', baseTerrain.groundBase),
      groundAlt: readVar('--sf-ground-alt', baseTerrain.groundAlt),
      groundSub: readVar('--sf-ground-sub', baseTerrain.groundSub),
      groundTick: readVar('--sf-ground-tick', baseTerrain.groundTick),
      groundGrid: readVar('--sf-ground-grid', baseTerrain.groundGrid),
      groundVignette: readVar('--sf-ground-vignette', baseTerrain.groundVignette),
      roadShoulder: readVar('--sf-road-shoulder', baseTerrain.roadShoulder),
      roadAo: readVar('--sf-road-ao', baseTerrain.roadAo),
      roadCurb: readVar('--sf-road-curb', baseTerrain.roadCurb),
      roadAsphalt: readVar('--sf-road-asphalt', baseTerrain.roadAsphalt),
      roadRut: readVar('--sf-road-rut', baseTerrain.roadRut),
      roadMarking: readVar('--sf-road-marking', baseTerrain.roadMarking),
      roadBlocked: readVar('--sf-road-blocked', baseTerrain.roadBlocked),
      obsAo: readVar('--sf-obs-ao', baseTerrain.obsAo),
      obsShadow: readVar('--sf-obs-shadow', baseTerrain.obsShadow),
      obsRim: readVar('--sf-obs-rim', baseTerrain.obsRim),
      obsSide: readVar('--sf-obs-side', baseTerrain.obsSide),
      waterShallow: readVar('--sf-water-shallow', baseTerrain.waterShallow),
      waterDeep: readVar('--sf-water-deep', baseTerrain.waterDeep),
      waterQuay: readVar('--sf-water-quay', baseTerrain.waterQuay),
      waterFoam: readVar('--sf-water-foam', baseTerrain.waterFoam),
      actorOutline: readVar('--sf-actor-outline', baseTerrain.actorOutline),
    };
  }

  const resolved: CanvasThemePalette & ResolvedCanvasThemeTokens = {
    ...palette.canvas,
    ...preset,
    uiSurface,
    uiSurface2,
    uiText,
    uiTextMuted,
    uiBorder,
    accent,
    secondary,
    danger,
    success,
    warning,
    terrain,
  };

  if (
    typeof document === 'undefined' ||
    document.documentElement?.dataset?.theme === id
  ) {
    liveCanvasThemeCache.set(id, resolved);
  }
  return resolved;
}
