/**
 * Swarmfront 25-Track Original Soundtrack (OST) Manifest, Routing & Ducking Config (`v0.18.1-alpha`).
 *
 * Single source of truth for:
 * - All 25 case-sensitive `/audio/*.mp3` assets (`M1–M5`, `C1A–C1C`, `C2A–C2C`, `C3A–C3C`, `R1–R3`, `B1–B3`, `S1–S5`)
 * - Multi-bus equal-power crossfade timings
 * - Reference-counted `MusicDuckingController` (`S1–S5` + `crate_roulette`)
 * - Non-repeating shuffle picker, wave-tier combat stage selector, and `selectBossTrack` (`v0.19.0-alpha`-ready)
 */

export type OstMenuTrackId = 'M1' | 'M2' | 'M3' | 'M4' | 'M5';
export type OstCombatStage1TrackId = 'C1A' | 'C1B' | 'C1C';
export type OstCombatStage2TrackId = 'C2A' | 'C2B' | 'C2C';
export type OstCombatStage3TrackId = 'C3A' | 'C3B' | 'C3C';
export type OstRoomTrackId = 'R1' | 'R2' | 'R3';
export type OstBossTrackId = 'B1' | 'B2' | 'B3';

export type OstMusicTrackId =
  | OstMenuTrackId
  | OstCombatStage1TrackId
  | OstCombatStage2TrackId
  | OstCombatStage3TrackId
  | OstRoomTrackId
  | OstBossTrackId;

export type OstStingerId = 'S1' | 'S2' | 'S3' | 'S4' | 'S5';

export type OstAssetId = OstMusicTrackId | OstStingerId;

export type OstCombatPoolId = 'combat_c1' | 'combat_c2' | 'combat_c3';

export type OstProgramPoolId =
  | 'menu'
  | OstCombatPoolId
  | 'room_armory'
  | 'room_black_market'
  | 'room_prep_pause'
  | 'boss_b1'
  | 'boss_b2'
  | 'boss_b3'
  | 'aftermath';

export interface OstMusicTrackDef {
  id: OstMusicTrackId;
  src: string;
  label: string;
  poolId: OstProgramPoolId;
  /** Native loop for single-track rooms/bosses; false for shuffled pools that equal-power crossfade near track end. */
  loop: boolean;
  isStinger: false;
  gainScale: number;
  /** Audited MP3 runtime duration in seconds. */
  durationSec: number;
}

export interface OstStingerDef {
  id: OstStingerId;
  src: string;
  label: string;
  loop: false;
  isStinger: true;
  gainScale: number;
  fadeInMs: number;
  duckCueId: DuckCueId;
  /** Audited MP3 runtime duration in seconds. */
  durationSec: number;
  /** True when the authored stinger exceeds the ~8-10s stinger guideline. */
  exceedsTenSecGuideline?: boolean;
}

export const OST_MENU_POOL: readonly OstMenuTrackId[] = [
  'M1',
  'M2',
  'M3',
  'M4',
  'M5',
] as const;

export const OST_COMBAT_C1_POOL: readonly OstCombatStage1TrackId[] = [
  'C1A',
  'C1B',
  'C1C',
] as const;

export const OST_COMBAT_C2_POOL: readonly OstCombatStage2TrackId[] = [
  'C2A',
  'C2B',
  'C2C',
] as const;

export const OST_COMBAT_C3_POOL: readonly OstCombatStage3TrackId[] = [
  'C3A',
  'C3B',
  'C3C',
] as const;

export const OST_POOL_TRACKS: Readonly<Record<OstProgramPoolId, readonly OstMusicTrackId[]>> = {
  menu: OST_MENU_POOL,
  combat_c1: OST_COMBAT_C1_POOL,
  combat_c2: OST_COMBAT_C2_POOL,
  combat_c3: OST_COMBAT_C3_POOL,
  room_armory: ['R1'],
  room_black_market: ['R2'],
  room_prep_pause: ['R3'],
  boss_b1: ['B1'],
  boss_b2: ['B2'],
  boss_b3: ['B3'],
  aftermath: ['M5'],
};

export const OST_MUSIC_TRACKS: Readonly<Record<OstMusicTrackId, OstMusicTrackDef>> = {
  M1: {
    id: 'M1',
    src: '/audio/M1.mp3',
    label: 'Main Menu I — Hero Theme',
    poolId: 'menu',
    loop: false,
    isStinger: false,
    gainScale: 0.64,
    durationSec: 167.26,
  },
  M2: {
    id: 'M2',
    src: '/audio/M2.mp3',
    label: 'Main Menu II — Command Grid',
    poolId: 'menu',
    loop: false,
    isStinger: false,
    gainScale: 0.64,
    durationSec: 173.26,
  },
  M3: {
    id: 'M3',
    src: '/audio/M3.mp3',
    label: 'Main Menu III — Strategic Horizon',
    poolId: 'menu',
    loop: false,
    isStinger: false,
    gainScale: 0.64,
    durationSec: 177.65,
  },
  M4: {
    id: 'M4',
    src: '/audio/M4.mp3',
    label: 'Main Menu IV — Distant Perimeter',
    poolId: 'menu',
    loop: false,
    isStinger: false,
    gainScale: 0.64,
    durationSec: 177.26,
  },
  M5: {
    id: 'M5',
    src: '/audio/M5.mp3',
    label: 'Main Menu V — Aftermath',
    poolId: 'menu',
    loop: false,
    isStinger: false,
    gainScale: 0.62,
    durationSec: 178.85,
  },
  C1A: {
    id: 'C1A',
    src: '/audio/C1A.mp3',
    label: 'Combat Stage 1A — Perimeter Contact',
    poolId: 'combat_c1',
    loop: false,
    isStinger: false,
    gainScale: 0.66,
    durationSec: 172.06,
  },
  C1B: {
    id: 'C1B',
    src: '/audio/C1B.mp3',
    label: 'Combat Stage 1B — Recon Patrol',
    poolId: 'combat_c1',
    loop: false,
    isStinger: false,
    gainScale: 0.66,
    durationSec: 177.26,
  },
  C1C: {
    id: 'C1C',
    src: '/audio/C1C.mp3',
    label: 'Combat Stage 1C — Outpost Skirmish',
    poolId: 'combat_c1',
    loop: false,
    isStinger: false,
    gainScale: 0.66,
    durationSec: 172.06,
  },
  C2A: {
    id: 'C2A',
    src: '/audio/C2A.mp3',
    label: 'Combat Stage 2A — Escalating Front',
    poolId: 'combat_c2',
    loop: false,
    isStinger: false,
    gainScale: 0.68,
    durationSec: 172.7,
  },
  C2B: {
    id: 'C2B',
    src: '/audio/C2B.mp3',
    label: 'Combat Stage 2B — Kill-Zone Pressure',
    poolId: 'combat_c2',
    loop: false,
    isStinger: false,
    gainScale: 0.68,
    durationSec: 169.85,
  },
  C2C: {
    id: 'C2C',
    src: '/audio/C2C.mp3',
    label: 'Combat Stage 2C — Crossfire Surge',
    poolId: 'combat_c2',
    loop: false,
    isStinger: false,
    gainScale: 0.68,
    durationSec: 178.06,
  },
  C3A: {
    id: 'C3A',
    src: '/audio/C3A.mp3',
    label: 'Combat Stage 3A — Total Overrun',
    poolId: 'combat_c3',
    loop: false,
    isStinger: false,
    gainScale: 0.7,
    durationSec: 192.17,
  },
  C3B: {
    id: 'C3B',
    src: '/audio/C3B.mp3',
    label: 'Combat Stage 3B — Iron Siege',
    poolId: 'combat_c3',
    loop: false,
    isStinger: false,
    gainScale: 0.7,
    durationSec: 181.78,
  },
  C3C: {
    id: 'C3C',
    src: '/audio/C3C.mp3',
    label: 'Combat Stage 3C — Last Bastion',
    poolId: 'combat_c3',
    loop: false,
    isStinger: false,
    gainScale: 0.7,
    durationSec: 182.18,
  },
  R1: {
    id: 'R1',
    src: '/audio/R1.mp3',
    label: 'Room 1 — Armoury & Loadout Workshop',
    poolId: 'room_armory',
    loop: true,
    isStinger: false,
    gainScale: 0.63,
    durationSec: 174.86,
  },
  R2: {
    id: 'R2',
    src: '/audio/R2.mp3',
    label: 'Room 2 — Black Market & Supply Crate Bay',
    poolId: 'room_black_market',
    loop: true,
    isStinger: false,
    gainScale: 0.63,
    durationSec: 176.86,
  },
  R3: {
    id: 'R3',
    src: '/audio/R3.mp3',
    label: 'Room 3 — Pre-Wave, Pause & Build Phase Bed',
    poolId: 'room_prep_pause',
    loop: true,
    isStinger: false,
    gainScale: 0.6,
    durationSec: 177.17,
  },
  B1: {
    id: 'B1',
    src: '/audio/B1.mp3',
    label: 'Boss I — Bootcamp & Early Sector Boss (Sectors 1–3)',
    poolId: 'boss_b1',
    loop: true,
    isStinger: false,
    gainScale: 0.72,
    durationSec: 170.06,
  },
  B2: {
    id: 'B2',
    src: '/audio/B2.mp3',
    label: 'Boss II — Mid & Late Sector Boss (Sectors 4–9)',
    poolId: 'boss_b2',
    loop: true,
    isStinger: false,
    gainScale: 0.73,
    durationSec: 177.46,
  },
  B3: {
    id: 'B3',
    src: '/audio/B3.mp3',
    label: 'Boss III — Sector 10 Sovereign & Endless Apex Boss',
    poolId: 'boss_b3',
    loop: true,
    isStinger: false,
    gainScale: 0.75,
    durationSec: 172.66,
  },
};

export type DuckCueId = 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'crate_roulette' | (string & {});

export interface DuckProfile {
  cueId: string;
  /** Target multiplier (`0.05..1.0`) applied to `musicBus` while this cue is active. */
  targetDuckGain: number;
  /** Smooth ramp-down time in milliseconds when ducking engages. */
  attackMs: number;
  /** Smooth swell-back time in milliseconds after the ducker releases. */
  releaseMs: number;
}

export const OST_DUCK_PROFILES: Readonly<Record<
  'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'crate_roulette',
  DuckProfile
>> = {
  S1: {
    cueId: 'S1',
    targetDuckGain: 0.2,
    attackMs: 220,
    releaseMs: 1150,
  },
  S2: {
    cueId: 'S2',
    targetDuckGain: 0.14,
    attackMs: 200,
    releaseMs: 1250,
  },
  S3: {
    cueId: 'S3',
    targetDuckGain: 0.18,
    attackMs: 220,
    releaseMs: 1250,
  },
  S4: {
    cueId: 'S4',
    targetDuckGain: 0.24,
    attackMs: 160,
    releaseMs: 900,
  },
  S5: {
    cueId: 'S5',
    targetDuckGain: 0.55,
    attackMs: 150,
    releaseMs: 550,
  },
  crate_roulette: {
    cueId: 'crate_roulette',
    targetDuckGain: 0.25,
    attackMs: 180,
    releaseMs: 720,
  },
};

export const OST_STINGERS: Readonly<Record<OstStingerId, OstStingerDef>> = {
  S1: {
    id: 'S1',
    src: '/audio/S1.mp3',
    label: 'Stinger 1 — Victory Fanfare (Standard)',
    loop: false,
    isStinger: true,
    gainScale: 0.84,
    fadeInMs: 45,
    duckCueId: 'S1',
    durationSec: 4.87,
  },
  S2: {
    id: 'S2',
    src: '/audio/S2.mp3',
    label: 'Stinger 2 — Victory Fanfare (High Score / Boss Clear)',
    loop: false,
    isStinger: true,
    gainScale: 0.86,
    fadeInMs: 45,
    duckCueId: 'S2',
    durationSec: 10.03,
    exceedsTenSecGuideline: true,
  },
  S3: {
    id: 'S3',
    src: '/audio/S3.mp3',
    label: 'Stinger 3 — Defeat / Sector Breach',
    loop: false,
    isStinger: true,
    gainScale: 0.82,
    fadeInMs: 55,
    duckCueId: 'S3',
    durationSec: 6.86,
  },
  S4: {
    id: 'S4',
    src: '/audio/S4.mp3',
    label: 'Stinger 4 — Boss Incoming Warning',
    loop: false,
    isStinger: true,
    gainScale: 0.82,
    fadeInMs: 40,
    duckCueId: 'S4',
    durationSec: 10.01,
    exceedsTenSecGuideline: true,
  },
  S5: {
    id: 'S5',
    src: '/audio/S5.mp3',
    label: 'Stinger 5 — Wave Clear / Tier Escalation',
    loop: false,
    isStinger: true,
    gainScale: 0.72,
    fadeInMs: 35,
    duckCueId: 'S5',
    durationSec: 4.46,
  },
};

export const ALL_OST_ASSETS: readonly (OstMusicTrackDef | OstStingerDef)[] = [
  ...Object.values(OST_MUSIC_TRACKS),
  ...Object.values(OST_STINGERS),
];

/** Equal-power crossfade & transition timings (ms) across all pools and rooms. */
export const OST_CROSSFADE_MS = {
  initialBootFadeInMs: 650,
  nearEndLeadSec: 2.5,
  nearEndShuffleCrossfadeMs: 2500,
  combatTierEscalationCrossfadeMs: 2200,
  roomEntryExitCrossfadeMs: 1200,
  pausePrepCrossfadeMs: 900,
  bossBridgeCrossfadeMs: 1800,
  bossClearedReturnCrossfadeMs: 2000,
  aftermathUnderStingerCrossfadeMs: 1400,
  menuReturnCrossfadeMs: 1300,
} as const;

/**
 * Picks a track from `pool` guaranteed NOT to repeat `excludeId` whenever `pool.length >= 2`.
 */
export function pickNextShuffledTrack<T extends string>(
  pool: readonly T[],
  excludeId: T | null,
  rng: () => number = Math.random
): T {
  if (pool.length === 0) {
    throw new Error('pickNextShuffledTrack called with empty pool');
  }
  if (pool.length === 1) {
    return pool[0];
  }
  const candidates = excludeId ? pool.filter((id) => id !== excludeId) : pool;
  const effective = candidates.length > 0 ? candidates : pool;
  const raw = rng();
  const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(0.999999, raw)) : 0;
  const idx = Math.floor(clamped * effective.length);
  return effective[idx] ?? effective[0];
}

export interface CombatStageQuery {
  wave: number;
  totalWaves: number;
  mode: 'normal' | 'hardcore' | 'endless';
  isTutorial?: boolean;
}

/**
 * Resolves the active combat stage pool (`C1A–C1C`, `C2A–C2C`, or `C3A–C3C`):
 * - Bootcamp standard waves & opening ~35% of Normal Sectors: `combat_c1`
 * - Mid Sector progression (~35%–70%): `combat_c2`
 * - Late waves (~70%+) & Hardcore / Endless escalation: `combat_c3`
 */
export function selectCombatStagePool(query: CombatStageQuery): OstCombatPoolId {
  if (query.isTutorial) {
    return 'combat_c1';
  }
  const wave = Math.max(1, Math.floor(query.wave || 1));
  if (query.mode === 'endless') {
    if (wave <= 2) return 'combat_c1';
    if (wave <= 5) return 'combat_c2';
    return 'combat_c3';
  }
  const total = Math.max(1, Math.floor(query.totalWaves || 8));
  const progress = wave / total;
  if (query.mode === 'hardcore') {
    if (progress <= 0.25) return 'combat_c1';
    if (progress < 0.55) return 'combat_c2';
    return 'combat_c3';
  }
  // Standard Normal Sector curve (~35% -> Stage 2, ~70% -> Stage 3)
  if (progress <= 0.35) return 'combat_c1';
  if (progress < 0.7) return 'combat_c2';
  return 'combat_c3';
}

export interface BossMusicMetadata {
  levelId?: string;
  /** 0 = Bootcamp, 1..9 = Sectors 1–9, 10+ = Sector 10 / Apex */
  sectorIndex?: number;
  isTutorial?: boolean;
  mode?: 'normal' | 'hardcore' | 'endless';
  wave?: number;
  totalWaves?: number;
  /** True when this boss is a mid-sector mini-boss rather than the final Sector Boss. */
  isMiniBoss?: boolean;
  bossArchetype?: string | null;
  /** Direct override hook for `v0.19.0-alpha` 11-boss expansion (`'B1' | 'B2' | 'B3'`). */
  bossMusicTier?: OstBossTrackId;
}

const B1_BOSS_ARCHETYPES: ReadonlySet<string> = new Set([
  'boss_test_rig_mk1',
  'boss_ironclad_ram',
  'boss_hive_truck',
  'boss_signal_jammer',
]);

const B2_BOSS_ARCHETYPES: ReadonlySet<string> = new Set([
  'boss_plague_vat',
  'boss_kraken_hull',
  'boss_sapper_king',
  'boss_blitz_train',
  'boss_iron_wall',
  'boss_split_hydra',
  'boss_split_hydra_twin',
]);

const B3_BOSS_ARCHETYPES: ReadonlySet<string> = new Set([
  'boss_blacksite_sovereign',
  'boss_sovereign_vanguard',
  'boss_sovereign_disruptor',
  'boss_sovereign_herald',
]);

/**
 * Boss Theme selector (`v0.19.0-alpha` 11-Boss Campaign Roster):
 * - `B1`: Bootcamp (`boss_test_rig_mk1`), Mid-Sector Mini-Bosses, and Sectors 1–3 (`lvl_1`..`lvl_3`)
 * - `B2`: Mid/Late Sector Bosses — Sectors 4–9 (`lvl_4`..`lvl_9`)
 * - `B3`: Sector 10 (`lvl_10`) across all 3 Sovereign phases & Endless Apex (Wave 10+)
 */
export function selectBossTrack(bossMeta: BossMusicMetadata): OstBossTrackId {
  if (
    bossMeta.bossMusicTier === 'B1' ||
    bossMeta.bossMusicTier === 'B2' ||
    bossMeta.bossMusicTier === 'B3'
  ) {
    return bossMeta.bossMusicTier;
  }

  const parsedLevelNum =
    typeof bossMeta.levelId === 'string' && /^lvl_(\d+)$/.test(bossMeta.levelId)
      ? Number(bossMeta.levelId.slice(4))
      : undefined;

  const effSector = parsedLevelNum ?? bossMeta.sectorIndex;
  const arch = (bossMeta.bossArchetype ?? '').toLowerCase();

  if (
    bossMeta.isTutorial ||
    bossMeta.levelId === 'bootcamp_tutorial' ||
    bossMeta.levelId === 'tutorial_bootcamp' ||
    effSector === 0 ||
    bossMeta.isMiniBoss ||
    arch === 'boss_test_rig_mk1' ||
    arch.includes('bootcamp') ||
    arch.includes('miniboss') ||
    arch.includes('mini_boss')
  ) {
    return 'B1';
  }

  if (
    (effSector !== undefined && effSector >= 10) ||
    bossMeta.levelId === 'lvl_10' ||
    B3_BOSS_ARCHETYPES.has(arch) ||
    (bossMeta.mode === 'endless' &&
      (bossMeta.wave ?? 0) >= Math.max(10, bossMeta.totalWaves ?? 10)) ||
    arch.includes('sovereign') ||
    arch.includes('apex') ||
    arch.includes('overlord') ||
    arch.includes('leviathan')
  ) {
    return 'B3';
  }

  if (B2_BOSS_ARCHETYPES.has(arch)) {
    return 'B2';
  }
  if (B1_BOSS_ARCHETYPES.has(arch)) {
    return 'B1';
  }

  if (effSector !== undefined && effSector >= 1 && effSector <= 3) {
    return 'B1';
  }

  return 'B2';
}

export interface OstRoutingState {
  screen: 'title' | 'playing' | 'paused' | 'victory' | 'defeat';
  mode: 'normal' | 'hardcore' | 'endless';
  wave: number;
  totalWaves: number;
  isPrepPhase: boolean;
  isBarricadeSetupPhase: boolean;
  hasActiveBoss: boolean;
  hasBossWarning: boolean;
  isTutorial?: boolean;
  levelId?: string;
  sectorIndex?: number;
  bossArchetype?: string | null;
  bossMusicTier?: OstBossTrackId;
  /** Optional UI room context (`R1` Armoury/Loadout vs `R2` Black Market vs `R3` In-Match Pause). */
  activeRoom?: 'none' | 'armory' | 'black_market' | 'pause_menu';
  crateModalOpen?: boolean;
  preLevelSetupOpen?: boolean;
}

/**
 * Resolves the target continuous `musicBus` program pool from live UI + match state.
 * Note: Victory (`S1`/`S2`) and Defeat (`S3`) play on `stingerBus` OVER `musicBus`,
 * while `musicBus` smoothly transitions underneath into `'aftermath'` (`M5`).
 */
export function resolveOstProgram(state: OstRoutingState): OstProgramPoolId {
  if (state.crateModalOpen || state.activeRoom === 'black_market') {
    return 'room_black_market';
  }
  if (state.activeRoom === 'armory' || state.preLevelSetupOpen) {
    return 'room_armory';
  }
  if (state.screen === 'title') {
    return 'menu';
  }
  if (state.screen === 'victory' || state.screen === 'defeat') {
    return 'aftermath';
  }
  if (
    state.screen === 'paused' ||
    state.activeRoom === 'pause_menu' ||
    state.isBarricadeSetupPhase ||
    state.isPrepPhase ||
    state.wave <= 0
  ) {
    return 'room_prep_pause';
  }
  if (state.hasActiveBoss || state.hasBossWarning) {
    const isMidBoss =
      state.mode !== 'endless' &&
      !state.isTutorial &&
      state.totalWaves > 0 &&
      state.wave > 0 &&
      state.wave < state.totalWaves;
    const bossTrack = selectBossTrack({
      levelId: state.levelId,
      sectorIndex: state.sectorIndex,
      isTutorial: state.isTutorial,
      mode: state.mode,
      wave: state.wave,
      totalWaves: state.totalWaves,
      isMiniBoss: isMidBoss,
      bossArchetype: state.bossArchetype,
      bossMusicTier: state.bossMusicTier,
    });
    return bossTrack === 'B1' ? 'boss_b1' : bossTrack === 'B3' ? 'boss_b3' : 'boss_b2';
  }
  return selectCombatStagePool({
    wave: state.wave,
    totalWaves: state.totalWaves,
    mode: state.mode,
    isTutorial: state.isTutorial,
  });
}

/**
 * Resolves the exact equal-power crossfade duration (ms) when switching between two `OstProgramPoolId`s.
 */
export function getOstPoolCrossfadeMs(
  fromPool: OstProgramPoolId | null,
  toPool: OstProgramPoolId
): number {
  if (!fromPool) {
    return OST_CROSSFADE_MS.initialBootFadeInMs;
  }
  if (fromPool === toPool) {
    return OST_CROSSFADE_MS.nearEndShuffleCrossfadeMs;
  }
  if (toPool === 'room_prep_pause' || fromPool === 'room_prep_pause') {
    return OST_CROSSFADE_MS.pausePrepCrossfadeMs;
  }
  if (
    toPool === 'room_armory' ||
    fromPool === 'room_armory' ||
    toPool === 'room_black_market' ||
    fromPool === 'room_black_market'
  ) {
    return OST_CROSSFADE_MS.roomEntryExitCrossfadeMs;
  }
  if (toPool === 'aftermath') {
    return OST_CROSSFADE_MS.aftermathUnderStingerCrossfadeMs;
  }
  if (toPool === 'boss_b1' || toPool === 'boss_b2' || toPool === 'boss_b3') {
    return OST_CROSSFADE_MS.bossBridgeCrossfadeMs;
  }
  if (
    (fromPool === 'boss_b1' || fromPool === 'boss_b2' || fromPool === 'boss_b3') &&
    (toPool === 'combat_c1' || toPool === 'combat_c2' || toPool === 'combat_c3')
  ) {
    return OST_CROSSFADE_MS.bossClearedReturnCrossfadeMs;
  }
  if (
    (fromPool === 'combat_c1' || fromPool === 'combat_c2' || fromPool === 'combat_c3') &&
    (toPool === 'combat_c1' || toPool === 'combat_c2' || toPool === 'combat_c3')
  ) {
    return OST_CROSSFADE_MS.combatTierEscalationCrossfadeMs;
  }
  return OST_CROSSFADE_MS.menuReturnCrossfadeMs;
}

export function isCombatOrBossPool(poolId: OstProgramPoolId | null): boolean {
  return (
    poolId === 'combat_c1' ||
    poolId === 'combat_c2' ||
    poolId === 'combat_c3' ||
    poolId === 'boss_b1' ||
    poolId === 'boss_b2' ||
    poolId === 'boss_b3'
  );
}

/**
 * Reference-counted smooth `musicBus` ducking manager:
 * - Overlapping cues (`S5` + `S4`, `S1` + reward chimes, `crate_roulette`) apply `min(activeDuckGains)`.
 * - Smooth S-curve attack/release interpolation prevents zipper clicks, volume pumping, or stuck-quiet music.
 * - Swells back to `1.0` ONLY once all active duck requests have released.
 */
export class MusicDuckingController {
  private activeRequests = new Map<string, DuckProfile>();
  private currentGain = 1.0;
  private rampStartGain = 1.0;
  private rampTargetGain = 1.0;
  private rampElapsedMs = 0;
  private rampDurationMs = 0;

  getCurrentGain(): number {
    return this.currentGain;
  }

  getTargetGain(): number {
    return this.rampTargetGain;
  }

  getActiveCueIds(): string[] {
    return Array.from(this.activeRequests.keys());
  }

  hasCue(cueId: string): boolean {
    return this.activeRequests.has(cueId);
  }

  isAnimating(): boolean {
    return this.rampElapsedMs < this.rampDurationMs;
  }

  private computeActiveFloor(): { floor: number; fastestAttackMs: number } {
    let floor = 1.0;
    let fastestAttackMs = 200;
    this.activeRequests.forEach((req) => {
      const clamped = Math.max(0.05, Math.min(1.0, req.targetDuckGain));
      if (clamped < floor) {
        floor = clamped;
        fastestAttackMs = Math.max(20, req.attackMs);
      } else if (Math.abs(clamped - floor) < 1e-4) {
        fastestAttackMs = Math.min(fastestAttackMs, Math.max(20, req.attackMs));
      }
    });
    return { floor, fastestAttackMs };
  }

  private beginRamp(nextTarget: number, durationMs: number): void {
    const clampedTarget = Math.max(0.05, Math.min(1.0, nextTarget));
    if (Math.abs(clampedTarget - this.rampTargetGain) < 1e-4 && this.isAnimating()) {
      return;
    }
    if (Math.abs(clampedTarget - this.currentGain) < 1e-4) {
      this.currentGain = clampedTarget;
      this.rampStartGain = clampedTarget;
      this.rampTargetGain = clampedTarget;
      this.rampElapsedMs = 0;
      this.rampDurationMs = 0;
      return;
    }
    this.rampStartGain = this.currentGain;
    this.rampTargetGain = clampedTarget;
    this.rampElapsedMs = 0;
    this.rampDurationMs = Math.max(16, durationMs);
  }

  acquire(cueId: DuckCueId, override?: Partial<Omit<DuckProfile, 'cueId'>>): number {
    const preset =
      OST_DUCK_PROFILES[cueId as keyof typeof OST_DUCK_PROFILES] ?? {
        cueId,
        targetDuckGain: 0.25,
        attackMs: 180,
        releaseMs: 750,
      };
    const profile: DuckProfile = {
      cueId,
      targetDuckGain: Math.max(
        0.05,
        Math.min(1.0, override?.targetDuckGain ?? preset.targetDuckGain)
      ),
      attackMs: Math.max(16, override?.attackMs ?? preset.attackMs),
      releaseMs: Math.max(40, override?.releaseMs ?? preset.releaseMs),
    };
    this.activeRequests.set(cueId, profile);
    const { floor, fastestAttackMs } = this.computeActiveFloor();
    // Only ramp down (or toward deeper floor); never pump upward on a shallower overlapping acquire!
    const duration =
      floor < this.currentGain ? fastestAttackMs : profile.releaseMs;
    this.beginRamp(floor, duration);
    return floor;
  }

  release(cueId: DuckCueId, customReleaseMs?: number): number {
    const existing = this.activeRequests.get(cueId);
    if (!existing) {
      return this.rampTargetGain;
    }
    this.activeRequests.delete(cueId);
    const { floor } = this.computeActiveFloor();
    const relMs = Math.max(40, customReleaseMs ?? existing.releaseMs);
    this.beginRamp(floor, relMs);
    return floor;
  }

  clearAll(instant = false, releaseMs = 550): void {
    this.activeRequests.clear();
    if (instant) {
      this.currentGain = 1.0;
      this.rampStartGain = 1.0;
      this.rampTargetGain = 1.0;
      this.rampElapsedMs = 0;
      this.rampDurationMs = 0;
      return;
    }
    this.beginRamp(1.0, releaseMs);
  }

  step(dtMs: number): { gain: number; isAnimating: boolean } {
    const safeDt = Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0;
    if (this.rampElapsedMs >= this.rampDurationMs || this.rampDurationMs <= 0) {
      this.currentGain = this.rampTargetGain;
      return { gain: this.currentGain, isAnimating: false };
    }
    this.rampElapsedMs = Math.min(this.rampDurationMs, this.rampElapsedMs + safeDt);
    const t = this.rampElapsedMs / this.rampDurationMs;
    // Click-free raised-cosine S-curve (`0 -> 1` with zero derivative at both endpoints)
    const smooth = 0.5 - 0.5 * Math.cos(t * Math.PI);
    this.currentGain =
      this.rampStartGain + (this.rampTargetGain - this.rampStartGain) * smooth;
    const stillAnimating = this.rampElapsedMs < this.rampDurationMs;
    if (!stillAnimating) {
      this.currentGain = this.rampTargetGain;
    }
    return { gain: this.currentGain, isAnimating: stillAnimating };
  }
}
