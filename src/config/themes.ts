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

export interface SpritePackThemePreview {
  id: string;
  name: string;
  shortDesc: string;
  unlockType: 'biomass';
  biomassCost: number;
  spritePackId: string;
  swatches: [string, string, string, string];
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
};

export const FUTURE_SPRITE_THEME_PACKS: readonly SpritePackThemePreview[] = [
  {
    id: 'desert-chassis',
    name: 'Desert Siege Corps',
    shortDesc: 'Sand-camo turret hulls & weathered plating',
    unlockType: 'biomass',
    biomassCost: 2500,
    spritePackId: 'pack_desert_siege',
    swatches: ['#2b2218', '#c29b6c', '#ea580c', '#fde68a'],
  },
  {
    id: 'obsidian-rail',
    name: 'Obsidian Vanguard',
    shortDesc: 'Matte carbon turrets with plasma edge trim',
    unlockType: 'biomass',
    biomassCost: 5000,
    spritePackId: 'pack_obsidian_vanguard',
    swatches: ['#090b10', '#1e2433', '#818cf8', '#38bdf8'],
  },
] as const;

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
};

export const THEME_LIST: readonly ThemePalette[] = [
  THEME_PALETTES['tactical-dark'],
  THEME_PALETTES['daylight'],
  THEME_PALETTES['amber-crt'],
  THEME_PALETTES['arctic-slate'],
  THEME_PALETTES['night-ops'],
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
}
