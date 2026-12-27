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
    swatches: ['#0e151d', '#151f2b', '#f97316', '#38bdf8'],
    canvas: {
      background: '#0e151d',
      menuBackdrop: '#090e14',
      gridLine: 'rgba(148, 163, 184, 0.055)',
      perimeterStroke: 'rgba(148, 163, 184, 0.12)',
      waterFill: '#0c2c42',
      waterStroke: '#0ea5e9',
      waterRipple: 'rgba(56, 189, 248, 0.16)',
      waterHighlightFill: 'rgba(6, 182, 212, 0.14)',
      waterHighlightStroke: '#38bdf8',
      roadOuter: '#263547',
      roadOuterBlocked: '#1f161b',
      roadInner: '#182330',
      roadInnerBlocked: '#161115',
      roadDash: 'rgba(148, 163, 184, 0.16)',
      roadDashBlocked: 'rgba(239, 68, 68, 0.28)',
      junctionFill: '#182330',
      junctionStroke: 'rgba(148, 163, 184, 0.14)',
      routeChevron: 'rgba(56, 189, 248, 0.24)',
      lowObsFill: '#29221c',
      lowObsStroke: '#78716c',
      lowObsDetail: 'rgba(168, 162, 158, 0.28)',
      tallObsShadow: 'rgba(0, 0, 0, 0.44)',
      tallObsFill: '#243140',
      tallObsStroke: '#64748b',
      tallObsHatch: 'rgba(245, 158, 11, 0.28)',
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
      roadRecess: 'rgba(2, 6, 12, 0.45)',
      roadKerbTrim: 'rgba(148, 163, 184, 0.24)',
      roadSeam: 'rgba(2, 6, 12, 0.34)',
      roadGrime: 'rgba(6, 10, 16, 0.22)',
      waterBankOuter: 'rgba(7, 17, 27, 0.62)',
      waterBankInner: 'rgba(56, 189, 248, 0.22)',
      coverHighlight: 'rgba(226, 232, 240, 0.36)',
      coverShadowRim: 'rgba(2, 6, 12, 0.56)',
      coverRivet: 'rgba(148, 163, 184, 0.65)',
      provingTick: 'rgba(148, 163, 184, 0.14)',
      provingCornerMark: 'rgba(148, 163, 184, 0.24)',
      spawnHazardLight: '#f59e0b',
      spawnHazardDark: '#1b1116',
      corePadOuter: '#1c2a3a',
      corePadRecess: 'rgba(16, 185, 129, 0.28)',
    },
  },
  daylight: {
    id: 'daylight',
    name: 'Daylight',
    shortDesc: 'Crisp sunlit map & dark ink UI',
    isLight: true,
    unlockType: 'default',
    swatches: ['#e5ecf3', '#f8fafc', '#ea580c', '#0284c7'],
    canvas: {
      background: '#dfe7ef',
      menuBackdrop: '#eef3f8',
      gridLine: 'rgba(30, 41, 59, 0.08)',
      perimeterStroke: 'rgba(30, 41, 59, 0.22)',
      waterFill: '#93c5fd',
      waterStroke: '#0284c7',
      waterRipple: 'rgba(255, 255, 255, 0.42)',
      waterHighlightFill: 'rgba(14, 165, 233, 0.22)',
      waterHighlightStroke: '#0369a1',
      roadOuter: '#94a3b8',
      roadOuterBlocked: '#d6b4b4',
      roadInner: '#cbd5e1',
      roadInnerBlocked: '#f1d5d5',
      roadDash: 'rgba(51, 65, 85, 0.34)',
      roadDashBlocked: 'rgba(220, 38, 38, 0.45)',
      junctionFill: '#cbd5e1',
      junctionStroke: 'rgba(51, 65, 85, 0.26)',
      routeChevron: 'rgba(2, 132, 199, 0.42)',
      lowObsFill: '#b8a99a',
      lowObsStroke: '#57534e',
      lowObsDetail: 'rgba(68, 64, 60, 0.32)',
      tallObsShadow: 'rgba(15, 23, 42, 0.24)',
      tallObsFill: '#64748b',
      tallObsStroke: '#334155',
      tallObsHatch: 'rgba(234, 88, 12, 0.36)',
      tallObsBadgeBg: '#1e293b',
      tallObsBadgeText: '#fde047',
      rangeFill: 'rgba(2, 132, 199, 0.11)',
      rangeStroke: 'rgba(2, 132, 199, 0.62)',
      rangeInvalidFill: 'rgba(220, 38, 38, 0.14)',
      rangeInvalidStroke: 'rgba(220, 38, 38, 0.78)',
      losShadow: 'rgba(15, 23, 42, 0.32)',
      spawnFill: '#fecaca',
      baseFill: '#bae6fd',
      floatingTextStroke: 'rgba(15, 23, 42, 0.88)',
      dangerHeatRgb: '194, 65, 12',
      dangerHeatCoreRgb: '185, 28, 28',
      roadRecess: 'rgba(51, 65, 85, 0.18)',
      roadKerbTrim: 'rgba(248, 250, 252, 0.68)',
      roadSeam: 'rgba(51, 65, 85, 0.2)',
      roadGrime: 'rgba(51, 65, 85, 0.13)',
      waterBankOuter: 'rgba(100, 116, 139, 0.36)',
      waterBankInner: 'rgba(255, 255, 255, 0.56)',
      coverHighlight: 'rgba(248, 250, 252, 0.55)',
      coverShadowRim: 'rgba(15, 23, 42, 0.34)',
      coverRivet: 'rgba(226, 232, 240, 0.82)',
      provingTick: 'rgba(30, 41, 59, 0.18)',
      provingCornerMark: 'rgba(30, 41, 59, 0.3)',
      spawnHazardLight: '#ea580c',
      spawnHazardDark: '#1e293b',
      corePadOuter: '#b4c6d9',
      corePadRecess: 'rgba(5, 150, 105, 0.36)',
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
    swatches: ['#141008', '#1d160b', '#f59e0b', '#fbbf24'],
    canvas: {
      background: '#141008',
      menuBackdrop: '#0d0a05',
      gridLine: 'rgba(245, 158, 11, 0.08)',
      perimeterStroke: 'rgba(245, 158, 11, 0.2)',
      waterFill: '#1e2920',
      waterStroke: '#84cc16',
      waterRipple: 'rgba(163, 230, 53, 0.18)',
      waterHighlightFill: 'rgba(163, 230, 53, 0.16)',
      waterHighlightStroke: '#bef264',
      roadOuter: '#352715',
      roadOuterBlocked: '#2b1612',
      roadInner: '#241a0d',
      roadInnerBlocked: '#1e100d',
      roadDash: 'rgba(251, 191, 36, 0.22)',
      roadDashBlocked: 'rgba(239, 68, 68, 0.36)',
      junctionFill: '#241a0d',
      junctionStroke: 'rgba(251, 191, 36, 0.2)',
      routeChevron: 'rgba(251, 191, 36, 0.3)',
      lowObsFill: '#2e2214',
      lowObsStroke: '#92672e',
      lowObsDetail: 'rgba(251, 191, 36, 0.22)',
      tallObsShadow: 'rgba(0, 0, 0, 0.52)',
      tallObsFill: '#332512',
      tallObsStroke: '#b45309',
      tallObsHatch: 'rgba(251, 191, 36, 0.32)',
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
      roadRecess: 'rgba(4, 2, 0, 0.52)',
      roadKerbTrim: 'rgba(251, 191, 36, 0.22)',
      roadSeam: 'rgba(4, 2, 0, 0.38)',
      roadGrime: 'rgba(6, 4, 1, 0.24)',
      waterBankOuter: 'rgba(10, 14, 8, 0.64)',
      waterBankInner: 'rgba(163, 230, 53, 0.22)',
      coverHighlight: 'rgba(253, 230, 138, 0.3)',
      coverShadowRim: 'rgba(6, 4, 1, 0.6)',
      coverRivet: 'rgba(251, 191, 36, 0.62)',
      provingTick: 'rgba(245, 158, 11, 0.18)',
      provingCornerMark: 'rgba(251, 191, 36, 0.28)',
      spawnHazardLight: '#fbbf24',
      spawnHazardDark: '#1c1108',
      corePadOuter: '#2d220f',
      corePadRecess: 'rgba(163, 230, 53, 0.3)',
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
    swatches: ['#101b29', '#172536', '#06b6d4', '#93c5fd'],
    canvas: {
      background: '#101b29',
      menuBackdrop: '#0b1420',
      gridLine: 'rgba(186, 230, 253, 0.065)',
      perimeterStroke: 'rgba(125, 211, 252, 0.18)',
      waterFill: '#0b3854',
      waterStroke: '#22d3ee',
      waterRipple: 'rgba(165, 243, 252, 0.2)',
      waterHighlightFill: 'rgba(34, 211, 238, 0.18)',
      waterHighlightStroke: '#67e8f9',
      roadOuter: '#273c54',
      roadOuterBlocked: '#271923',
      roadInner: '#1b2c40',
      roadInnerBlocked: '#1d121a',
      roadDash: 'rgba(186, 230, 253, 0.2)',
      roadDashBlocked: 'rgba(248, 113, 113, 0.32)',
      junctionFill: '#1b2c40',
      junctionStroke: 'rgba(186, 230, 253, 0.18)',
      routeChevron: 'rgba(34, 211, 238, 0.3)',
      lowObsFill: '#253547',
      lowObsStroke: '#6482a3',
      lowObsDetail: 'rgba(186, 230, 253, 0.24)',
      tallObsShadow: 'rgba(4, 10, 18, 0.48)',
      tallObsFill: '#2a3f57',
      tallObsStroke: '#7dd3fc',
      tallObsHatch: 'rgba(34, 211, 238, 0.28)',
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
      roadRecess: 'rgba(4, 10, 18, 0.46)',
      roadKerbTrim: 'rgba(186, 230, 253, 0.24)',
      roadSeam: 'rgba(4, 10, 18, 0.34)',
      roadGrime: 'rgba(6, 14, 24, 0.2)',
      waterBankOuter: 'rgba(6, 18, 30, 0.58)',
      waterBankInner: 'rgba(103, 232, 249, 0.26)',
      coverHighlight: 'rgba(224, 242, 254, 0.38)',
      coverShadowRim: 'rgba(4, 10, 18, 0.55)',
      coverRivet: 'rgba(186, 230, 253, 0.68)',
      provingTick: 'rgba(186, 230, 253, 0.16)',
      provingCornerMark: 'rgba(125, 211, 252, 0.28)',
      spawnHazardLight: '#fb7185',
      spawnHazardDark: '#171120',
      corePadOuter: '#1c334a',
      corePadRecess: 'rgba(34, 211, 238, 0.3)',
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
    swatches: ['#050806', '#0c140f', '#22c55e', '#4ade80'],
    canvas: {
      background: '#050907',
      menuBackdrop: '#020403',
      gridLine: 'rgba(74, 222, 128, 0.065)',
      perimeterStroke: 'rgba(74, 222, 128, 0.18)',
      waterFill: '#07241e',
      waterStroke: '#10b981',
      waterRipple: 'rgba(52, 211, 153, 0.2)',
      waterHighlightFill: 'rgba(16, 185, 129, 0.16)',
      waterHighlightStroke: '#34d399',
      roadOuter: '#14261c',
      roadOuterBlocked: '#221013',
      roadInner: '#0c1711',
      roadInnerBlocked: '#160a0c',
      roadDash: 'rgba(74, 222, 128, 0.2)',
      roadDashBlocked: 'rgba(239, 68, 68, 0.34)',
      junctionFill: '#0c1711',
      junctionStroke: 'rgba(74, 222, 128, 0.18)',
      routeChevron: 'rgba(74, 222, 128, 0.3)',
      lowObsFill: '#122118',
      lowObsStroke: '#3f6e52',
      lowObsDetail: 'rgba(74, 222, 128, 0.22)',
      tallObsShadow: 'rgba(0, 0, 0, 0.62)',
      tallObsFill: '#132419',
      tallObsStroke: '#22c55e',
      tallObsHatch: 'rgba(74, 222, 128, 0.28)',
      tallObsBadgeBg: '#040a06',
      tallObsBadgeText: '#4ade80',
      rangeFill: 'rgba(34, 197, 94, 0.08)',
      rangeStroke: 'rgba(74, 222, 128, 0.52)',
      rangeInvalidFill: 'rgba(239, 68, 68, 0.12)',
      rangeInvalidStroke: 'rgba(239, 68, 68, 0.78)',
      losShadow: 'rgba(0, 0, 0, 0.72)',
      spawnFill: '#240c10',
      baseFill: '#082414',
      floatingTextStroke: 'rgba(2, 6, 4, 0.95)',
      dangerHeatRgb: '239, 68, 68',
      dangerHeatCoreRgb: '249, 115, 22',
      roadRecess: 'rgba(0, 0, 0, 0.58)',
      roadKerbTrim: 'rgba(74, 222, 128, 0.22)',
      roadSeam: 'rgba(0, 0, 0, 0.45)',
      roadGrime: 'rgba(0, 0, 0, 0.3)',
      waterBankOuter: 'rgba(2, 8, 6, 0.68)',
      waterBankInner: 'rgba(52, 211, 153, 0.24)',
      coverHighlight: 'rgba(134, 239, 172, 0.32)',
      coverShadowRim: 'rgba(0, 0, 0, 0.68)',
      coverRivet: 'rgba(74, 222, 128, 0.65)',
      provingTick: 'rgba(74, 222, 128, 0.16)',
      provingCornerMark: 'rgba(74, 222, 128, 0.28)',
      spawnHazardLight: '#f87171',
      spawnHazardDark: '#12080a',
      corePadOuter: '#0e2418',
      corePadRecess: 'rgba(74, 222, 128, 0.28)',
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

const THEME_25D_PRESETS: Record<ThemeId, ResolvedCanvasThemeTokens> = {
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
  };

  if (
    typeof document === 'undefined' ||
    document.documentElement?.dataset?.theme === id
  ) {
    liveCanvasThemeCache.set(id, resolved);
  }
  return resolved;
}
