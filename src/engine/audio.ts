/**
 * Layered Multi-Bus Web Audio & 25-Track Streaming OST Engine (`v0.18.1-alpha`).
 *
 * Routes audio cleanly through 3 distinct buses feeding Master (`masterMuteGain` -> `DynamicsCompressor`):
 *   1. `musicBus` (`musicGain` -> `musicDuckGainNode`): Dual-deck (`Deck A` / `Deck B`) equal-power (`cos`/`sin`)
 *      crossfaded continuous OST (`M1–M5`, `C1A–C1C`, `C2A–C2C`, `C3A–C3C`, `R1–R3`, `B1–B3`) with near-end
 *      non-repeating shuffle transitions and Pause/Build (`R3`) playback-position retention.
 *   2. `stingerBus` (`stingerGain`): Dedicated overlay channel for `S1–S5` musical fanfares & warnings.
 *      Playing a stinger NEVER stops, replaces, or restarts the active `musicBus` track; instead it registers
 *      a reference-counted duck request on `MusicDuckingController` and swells `musicBus` smoothly back.
 *   3. `sfxBus` (`sfxGain` fed by `gameplayGain` + `uiGain`): Zero-asset procedural combat/UI synthesizer,
 *      `crate_roulette.mp3` varispeed reel bed, rarity crate reveals, and Victory reward chimes.
 */

import {
  ALL_OST_ASSETS,
  BossMusicMetadata,
  DuckCueId,
  DuckProfile,
  MusicDuckingController,
  OST_CROSSFADE_MS,
  OST_DUCK_PROFILES,
  OST_MENU_POOL,
  OST_MUSIC_TRACKS,
  OST_POOL_TRACKS,
  OST_STINGERS,
  OstAssetId,
  OstBossTrackId,
  OstCombatPoolId,
  OstMusicTrackDef,
  OstMusicTrackId,
  OstProgramPoolId,
  OstRoutingState,
  OstStingerDef,
  OstStingerId,
  getOstPoolCrossfadeMs,
  isCombatOrBossPool,
  pickNextShuffledTrack,
  resolveOstProgram,
  selectBossTrack,
  selectCombatStagePool,
} from '../config/ostConfig';

export {
  ALL_OST_ASSETS,
  MusicDuckingController,
  OST_CROSSFADE_MS,
  OST_DUCK_PROFILES,
  OST_MENU_POOL,
  OST_MUSIC_TRACKS,
  OST_POOL_TRACKS,
  OST_STINGERS,
  getOstPoolCrossfadeMs,
  isCombatOrBossPool,
  pickNextShuffledTrack,
  resolveOstProgram,
  selectBossTrack,
  selectCombatStagePool,
};
export type {
  BossMusicMetadata,
  DuckCueId,
  DuckProfile,
  OstAssetId,
  OstBossTrackId,
  OstCombatPoolId,
  OstMusicTrackDef,
  OstMusicTrackId,
  OstProgramPoolId,
  OstRoutingState,
  OstStingerDef,
  OstStingerId,
};

export const AUDIO_MUTE_STORAGE_KEY = 'swarmfront_td_muted_v1';
export const MAX_CONCURRENT_VOICES = 10;
/** Strict cap on live cached `<audio>` music elements so mobile RAM stays bounded (zero 25-file upfront load). */
export const MAX_CACHED_MUSIC_ELEMENTS = 4;

export const DEFAULT_GAMEPLAY_VOLUME = 0.8;
export const DEFAULT_UI_VOLUME = 0.7;
export const DEFAULT_MUSIC_VOLUME = 0.5;

/** Rapid kill / combo chain escalation window & cap (v0.9.6-alpha). */
export const KILL_CHAIN_WINDOW_MS = 450;
export const KILL_CHAIN_PITCH_STEP = 0.025;
export const KILL_CHAIN_MAX_MULT = 1.35;

export type AudioChannel = 'gameplay' | 'ui' | 'music' | 'stinger';

export type MusicTrackId = OstMusicTrackId;
export type MusicTrackDef = OstMusicTrackDef;

/** Full 20-track continuous `musicBus` registry + 5-track `stingerBus` registry (`25` total OST files). */
export const MUSIC_TRACKS: Readonly<Record<OstMusicTrackId, OstMusicTrackDef>> = OST_MUSIC_TRACKS;
export const STINGER_TRACKS: Readonly<Record<OstStingerId, OstStingerDef>> = OST_STINGERS;

/** Equal-power music transition durations (ms). */
export const MUSIC_INITIAL_FADE_IN_MS = OST_CROSSFADE_MS.initialBootFadeInMs;
export const LOOP_CROSSFADE_MS = OST_CROSSFADE_MS.roomEntryExitCrossfadeMs;
export const STINGER_DUCK_OUT_MS = 220;
export const STINGER_FADE_IN_MS = 45;
export const STINGER_OUTRO_CROSSFADE_MS = OST_CROSSFADE_MS.aftermathUnderStingerCrossfadeMs;

export interface MusicTransitionPlan {
  fadeOutMs: number;
  fadeInMs: number;
  rewindIncoming: boolean;
}

/**
 * Pure transition planner between two `musicBus` tracks.
 */
export function getMusicTransitionPlan(
  fromTrack: OstMusicTrackId | null,
  toTrack: OstMusicTrackId
): MusicTransitionPlan {
  if (!fromTrack) {
    return {
      fadeOutMs: 0,
      fadeInMs: MUSIC_INITIAL_FADE_IN_MS,
      rewindIncoming: false,
    };
  }
  const fromPool = OST_MUSIC_TRACKS[fromTrack]?.poolId ?? null;
  const toPool = OST_MUSIC_TRACKS[toTrack]?.poolId ?? 'menu';
  const xfade = getOstPoolCrossfadeMs(fromPool, toPool);
  return {
    fadeOutMs: xfade,
    fadeInMs: xfade,
    rewindIncoming: fromPool !== 'room_prep_pause' || !isCombatOrBossPool(toPool),
  };
}

/**
 * Equal-power crossfade curve (`cos`/`sin`) so `fadeOut^2 + fadeIn^2 === 1.0` across `[0, 1]`
 * with zero hollow midpoint volume dip.
 */
export function computeEqualPowerGains(progress: number): {
  fadeOut: number;
  fadeIn: number;
} {
  const t = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const angle = t * (Math.PI * 0.5);
  return {
    fadeOut: Math.cos(angle),
    fadeIn: Math.sin(angle),
  };
}

export interface CrateAudioHandle {
  getCurrentTimeMs: () => number;
  isPlaying: () => boolean;
  isEnded: () => boolean;
  stop: (fadeMs?: number) => void;
}

export interface RouletteReelAudioHandle {
  setPlaybackRate: (rate: number) => void;
  getPlaybackRate: () => number;
  setGainEnvelope: (envelope01: number) => void;
  getGainEnvelope: () => number;
  getCurrentAudioTimeMs: () => number;
  isUsingWebAudioBuffer: () => boolean;
  stop: (fadeMs?: number) => void;
}

export type MusicContextState = OstRoutingState;

/**
 * Pure representative track resolver for stateless callers/tests:
 * - Main Menu: `'M1'` (initial Hero Theme; runtime `setOstProgram` shuffles `M1–M5` non-repeating)
 * - Armoury / Loadout Workshop: `'R1'`
 * - Black Market / Crate Bay: `'R2'`
 * - Pre-Wave / Pause / Build Phase: `'R3'`
 * - Victory / Defeat post-match bed underneath `S1`/`S2`/`S3`: `'M5'`
 * - Bosses: `'B1'` / `'B2'` / `'B3'` via `selectBossTrack`
 * - Combat Stages 1–3: `'C1A'` / `'C2A'` / `'C3A'` (runtime `setOstProgram` shuffles `A/B/C` non-repeating)
 */
export function resolveMusicTrack(state: MusicContextState): OstMusicTrackId {
  const poolId = resolveOstProgram(state);
  return OST_POOL_TRACKS[poolId][0];
}

/**
 * Pure kill-chain pitch multiplier (+2.5% per consecutive kill/combo hit, capped at +35%).
 */
export function computeKillChainPitchMult(chainCount: number): number {
  const safeCount = Number.isFinite(chainCount)
    ? Math.max(0, Math.floor(chainCount))
    : 0;
  return Math.min(KILL_CHAIN_MAX_MULT, 1 + safeCount * KILL_CHAIN_PITCH_STEP);
}

function clampVolume(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

export function loadMutedPreference(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(AUDIO_MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function persistMutedPreference(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUDIO_MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export interface AudioMediaElementLike {
  src: string;
  preload: string;
  loop: boolean;
  volume: number;
  currentTime: number;
  readonly duration: number;
  readonly paused: boolean;
  readonly ended: boolean;
  readonly readyState?: number;
  play: () => Promise<void> | void;
  pause: () => void;
  load: () => void;
  removeAttribute?: (attr: string) => void;
  addEventListener: (type: string, listener: () => void, options?: boolean | AddEventListenerOptions) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

export type AudioElementFactory = (src: string) => AudioMediaElementLike | null;

interface MusicDeck {
  id: OstMusicTrackId;
  slot: 'A' | 'B';
  el: AudioMediaElementLike;
  currentGain: number;
  startGain: number;
  targetGain: number;
  elapsedMs: number;
  durationMs: number;
  curve: 'fade-in' | 'fade-out' | 'instant';
  stopOnComplete: boolean;
  rewindOnStop: boolean;
  nearEndTriggered: boolean;
  lastUsedOrder: number;
}

interface ActiveStingerVoice {
  id: OstStingerId;
  duckKey: string;
  el: AudioMediaElementLike | null;
  volumeScale: number;
  currentGain: number;
  startGain: number;
  targetGain: number;
  elapsedMs: number;
  durationMs: number;
  stopOnComplete: boolean;
  duckReleased: boolean;
  tailTimerId: ReturnType<typeof setTimeout> | null;
  endGuardTimerId: ReturnType<typeof setTimeout> | null;
}

export interface SuspendedCombatBookmark {
  trackId: OstMusicTrackId;
  poolId: OstProgramPoolId;
  savedTimeSec: number;
}

export class TacticalAudio {
  private ctx: AudioContext | null = null;
  private masterMuteGain: GainNode | null = null;
  /** 3 primary gain buses routed into `masterMuteGain`: `musicBus`, `stingerBus`, `sfxBus`. */
  private musicGain: GainNode | null = null;
  private musicDuckGainNode: GainNode | null = null;
  private stingerGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private gameplayGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted: boolean;
  private gameplayVolume: number;
  private uiVolume: number;
  private musicVolume: number;
  /** Whether match-only gameplay combat cues are enabled (`false` on Main Menu). */
  private enabled = false;
  private activeVoices = 0;
  private lastPlayed: Record<string, number> = {};
  private killChainCount = 0;
  private lastKillChainMs = -Infinity;

  // 25-Track OST Dual-Deck (`musicBus`) + Dedicated `stingerBus` + Reference-Counted Ducking
  private readonly duckController = new MusicDuckingController();
  private musicDecks = new Map<OstMusicTrackId, MusicDeck>();
  private stingerElements = new Map<OstStingerId, AudioMediaElementLike>();
  private prefetchedNextTrackEl: { id: OstMusicTrackId; el: AudioMediaElementLike } | null = null;
  private idlePrefetchTimerId: ReturnType<typeof setTimeout> | null = null;
  private failedMusicTracks = new Set<OstMusicTrackId>();
  private failedStingers = new Set<OstStingerId>();
  private warnedMissingAssets = new Set<string>();

  private currentProgramPool: OstProgramPoolId | null = null;
  private currentMusicTrack: OstMusicTrackId | null = null;
  private outgoingMusicTrack: OstMusicTrackId | null = null;
  private nextDeckSlot: 'A' | 'B' = 'A';
  private deckUseSeq = 0;
  private lastPlayedByPool: Partial<Record<OstProgramPoolId, OstMusicTrackId>> = {};
  private hasBootedMainMenu = false;
  private hasEnteredRunSinceBoot = false;
  private suspendedCombatBookmark: SuspendedCombatBookmark | null = null;
  private virtualTrackPositionsSec = new Map<OstMusicTrackId, number>();
  private pendingBossWarningTier: OstBossTrackId | null = null;

  private activeStingers: ActiveStingerVoice[] = [];
  private stingerSeq = 0;
  private lastS5WaveClearMs = -Infinity;
  private aftermathBridgeTimerId: ReturnType<typeof setTimeout> | null = null;

  private musicUnlocked = false;
  private musicPausedByVisibility = false;
  private musicFadeRafId: number | null = null;
  private musicFadeTimerId: number | null = null;
  private lastFadeTickMs = 0;
  private visibilityListenerBound = false;
  private shuffleRng: () => number = Math.random;
  private audioElementFactory: AudioElementFactory | null = null;

  // Black Market Supply Crate managed audio clips (`sfxBus`)
  private activeCrateClips: Array<{
    el: HTMLAudioElement;
    volumeScale: number;
    gainFactor: number;
    fadeInIntervalId: ReturnType<typeof setInterval> | null;
    fadeTimerId: ReturnType<typeof setTimeout> | null;
    fadeIntervalId: ReturnType<typeof setInterval> | null;
  }> = [];
  private preloadedCratePool = new Map<string, HTMLAudioElement>();
  private rouletteDecodedBuffer: AudioBuffer | null = null;
  private rouletteDecodePromise: Promise<void> | null = null;
  private activeRouletteBedStop: ((fadeMs?: number) => void) | null = null;
  private pendingCrateStopKillers = new Set<() => void>();

  constructor(
    initialMuted?: boolean,
    initialGameplayVolume = DEFAULT_GAMEPLAY_VOLUME,
    initialUiVolume = DEFAULT_UI_VOLUME,
    initialMusicVolume = DEFAULT_MUSIC_VOLUME,
    options?: {
      shuffleRng?: () => number;
      audioElementFactory?: AudioElementFactory;
    }
  ) {
    this.muted =
      typeof initialMuted === 'boolean' ? initialMuted : loadMutedPreference();
    this.gameplayVolume = clampVolume(
      initialGameplayVolume,
      DEFAULT_GAMEPLAY_VOLUME
    );
    this.uiVolume = clampVolume(initialUiVolume, DEFAULT_UI_VOLUME);
    this.musicVolume = clampVolume(initialMusicVolume, DEFAULT_MUSIC_VOLUME);
    if (options?.shuffleRng) {
      this.shuffleRng = options.shuffleRng;
    }
    if (options?.audioElementFactory) {
      this.audioElementFactory = options.audioElementFactory;
      this.musicUnlocked = true;
    }
  }

  private createMediaElement(src: string): AudioMediaElementLike | null {
    if (this.audioElementFactory) {
      return this.audioElementFactory(src);
    }
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      return null;
    }
    try {
      return new Audio(src);
    } catch {
      return null;
    }
  }

  private warnAssetFailureOnce(assetId: string, src: string): void {
    if (this.warnedMissingAssets.has(assetId)) return;
    this.warnedMissingAssets.add(assetId);
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn(`[Swarmfront Audio] Failed to load "${src}" (${assetId}); falling back gracefully.`);
    }
  }

  private getEffectiveMasterGate(): number {
    return this.muted ? 0 : 1;
  }

  private getEffectiveGameplayGain(): number {
    return this.gameplayVolume <= 0 ? 0 : this.gameplayVolume * 0.85;
  }

  private getEffectiveUiGain(): number {
    return this.uiVolume <= 0 ? 0 : this.uiVolume * 0.9;
  }

  private getEffectiveMusicGain(): number {
    return this.musicVolume <= 0 ? 0 : this.musicVolume * 0.7;
  }

  private getEffectiveStingerBusGain(): number {
    return this.musicVolume <= 0 ? 0 : this.musicVolume * 0.85;
  }

  /** Live `musicBus` duck multiplier (`0.05..1.0`) from reference-counted `MusicDuckingController`. */
  getMusicDuckGain(): number {
    return this.duckController.getCurrentGain();
  }

  getMusicDuckTargetGain(): number {
    return this.duckController.getTargetGain();
  }

  getActiveDuckCueIds(): string[] {
    return this.duckController.getActiveCueIds();
  }

  acquireMusicDuck(
    cueId: DuckCueId,
    override?: Partial<Omit<DuckProfile, 'cueId'>>
  ): number {
    const floor = this.duckController.acquire(cueId, override);
    this.syncDuckGainNodes();
    this.startFadeLoop();
    return floor;
  }

  releaseMusicDuck(cueId: DuckCueId, customReleaseMs?: number): number {
    const floor = this.duckController.release(cueId, customReleaseMs);
    this.syncDuckGainNodes();
    this.startFadeLoop();
    return floor;
  }

  private syncDuckGainNodes(): void {
    const duck = this.duckController.getCurrentGain();
    if (this.musicDuckGainNode && this.ctx) {
      try {
        this.musicDuckGainNode.gain.setTargetAtTime(duck, this.ctx.currentTime, 0.015);
      } catch {
        // ignore
      }
    }
    this.musicDecks.forEach((deck) => this.applyDeckVolume(deck));
  }

  private getDeckOutputVolume(trackId: OstMusicTrackId, normalizedGain: number): number {
    if (this.muted || this.musicVolume <= 0) return 0;
    const def = OST_MUSIC_TRACKS[trackId];
    if (!def) return 0;
    const duck = this.duckController.getCurrentGain();
    return Math.max(
      0,
      Math.min(1, normalizedGain * this.musicVolume * def.gainScale * duck)
    );
  }

  private getStingerOutputVolume(
    stingerId: OstStingerId,
    normalizedGain: number,
    volumeScale: number
  ): number {
    if (this.muted || this.musicVolume <= 0) return 0;
    const def = OST_STINGERS[stingerId];
    if (!def) return 0;
    // Dedicated `stingerBus`: NEVER attenuated by `musicBus` ducking!
    return Math.max(
      0,
      Math.min(1, normalizedGain * volumeScale * this.musicVolume * def.gainScale)
    );
  }

  private applyDeckVolume(deck: MusicDeck): void {
    try {
      deck.el.volume = this.getDeckOutputVolume(deck.id, deck.currentGain);
    } catch {
      // Ignore environments where volume is read-only
    }
  }

  private applyStingerVolume(voice: ActiveStingerVoice): void {
    if (!voice.el) return;
    try {
      voice.el.volume = this.getStingerOutputVolume(
        voice.id,
        voice.currentGain,
        voice.volumeScale
      );
    } catch {
      // Ignore read-only volume environments
    }
  }

  private syncAllMusicDeckVolumes(): void {
    this.musicDecks.forEach((deck) => {
      this.applyDeckVolume(deck);
      if (this.muted || this.musicVolume <= 0) {
        if (!deck.el.paused && deck.id !== this.currentMusicTrack) {
          try {
            deck.el.pause();
          } catch {
            // ignore
          }
        }
      } else if (
        this.musicUnlocked &&
        !this.musicPausedByVisibility &&
        deck.id === this.currentMusicTrack &&
        deck.el.paused
      ) {
        this.safePlayElement(deck.el, deck.id);
      }
    });
    for (const voice of this.activeStingers) {
      this.applyStingerVolume(voice);
    }
  }

  private bindVisibilityListener(): void {
    if (
      this.visibilityListenerBound ||
      typeof document === 'undefined' ||
      typeof document.addEventListener !== 'function'
    ) {
      return;
    }
    this.visibilityListenerBound = true;
    document.addEventListener('visibilitychange', this.handleMusicVisibilityChange);
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pagehide', this.handlePageHideCrateTeardown);
    }
  }

  private handlePageHideCrateTeardown = (): void => {
    this.stopAllCrateAudio(0);
    this.stopAllStingers(0);
    this.duckController.clearAll(true);
    this.clearMediaSessionState();
  };

  private handleMusicVisibilityChange = (): void => {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      this.pauseMusicForVisibility();
    } else {
      this.resumeMusicFromVisibility();
    }
  };

  private pauseMusicForVisibility(): void {
    this.musicPausedByVisibility = true;
    this.stopAllCrateAudio(0);
    this.stopAllStingers(0);
    this.duckController.clearAll(true);
    this.stopFadeLoop();
    this.musicDecks.forEach((deck) => {
      if (!deck.el.paused) {
        try {
          deck.el.pause();
        } catch {
          // ignore
        }
      }
    });
    if (this.ctx && this.ctx.state === 'running' && typeof this.ctx.suspend === 'function') {
      this.ctx.suspend().catch(() => {});
    }
    this.clearMediaSessionState();
  }

  private resumeMusicFromVisibility(): void {
    if (!this.musicPausedByVisibility) return;
    this.musicPausedByVisibility = false;
    if (this.muted || !this.musicUnlocked) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.musicVolume <= 0) return;
    let hasPendingFade = this.duckController.isAnimating();
    this.musicDecks.forEach((deck) => {
      const shouldResume =
        deck.id === this.currentMusicTrack ||
        (deck.targetGain === 0 && deck.currentGain > 0.002);
      if (shouldResume) {
        this.safePlayElement(deck.el, deck.id);
      }
      if (deck.elapsedMs < deck.durationMs) {
        hasPendingFade = true;
      }
    });
    if (hasPendingFade) {
      this.startFadeLoop();
    }
  }

  private releaseMediaElement(el: AudioMediaElementLike): void {
    try {
      el.pause();
      el.currentTime = 0;
      el.src = '';
      if (typeof el.removeAttribute === 'function') {
        el.removeAttribute('src');
      }
      el.load();
    } catch {
      // Ignore headless/read-only media errors
    }
  }

  /**
   * Evicts oldest idle music `<audio>` elements beyond `MAX_CACHED_MUSIC_ELEMENTS` (`4`),
   * strictly protecting the active deck, outgoing crossfade deck, and any paused combat bookmark (`R3`).
   */
  private enforceBoundedMusicDeckCache(): void {
    if (this.musicDecks.size <= MAX_CACHED_MUSIC_ELEMENTS) return;
    const protectedIds = new Set<OstMusicTrackId>();
    if (this.currentMusicTrack) protectedIds.add(this.currentMusicTrack);
    if (this.outgoingMusicTrack) protectedIds.add(this.outgoingMusicTrack);
    if (this.suspendedCombatBookmark) {
      protectedIds.add(this.suspendedCombatBookmark.trackId);
    }
    const evictable: MusicDeck[] = [];
    this.musicDecks.forEach((deck) => {
      if (!protectedIds.has(deck.id) && deck.currentGain <= 0.001 && deck.el.paused) {
        evictable.push(deck);
      }
    });
    evictable.sort((a, b) => a.lastUsedOrder - b.lastUsedOrder);
    while (this.musicDecks.size > MAX_CACHED_MUSIC_ELEMENTS && evictable.length > 0) {
      const victim = evictable.shift()!;
      this.musicDecks.delete(victim.id);
      this.releaseMediaElement(victim.el);
    }
  }

  private getOrCreateMusicDeck(trackId: OstMusicTrackId): MusicDeck | null {
    if (this.failedMusicTracks.has(trackId)) return null;
    const existing = this.musicDecks.get(trackId);
    if (existing) {
      existing.lastUsedOrder = ++this.deckUseSeq;
      return existing;
    }

    const def = OST_MUSIC_TRACKS[trackId];
    if (!def) return null;

    let el: AudioMediaElementLike | null = null;
    if (this.prefetchedNextTrackEl && this.prefetchedNextTrackEl.id === trackId) {
      el = this.prefetchedNextTrackEl.el;
      this.prefetchedNextTrackEl = null;
    } else {
      el = this.createMediaElement(def.src);
    }
    if (!el) return null;

    try {
      el.preload = this.musicUnlocked ? 'auto' : 'metadata';
      el.loop = def.loop;
      el.volume = 0;

      const slot = this.nextDeckSlot;
      this.nextDeckSlot = slot === 'A' ? 'B' : 'A';

      const deck: MusicDeck = {
        id: trackId,
        slot,
        el,
        currentGain: 0,
        startGain: 0,
        targetGain: 0,
        elapsedMs: 0,
        durationMs: 0,
        curve: 'instant',
        stopOnComplete: false,
        rewindOnStop: false,
        nearEndTriggered: false,
        lastUsedOrder: ++this.deckUseSeq,
      };

      el.addEventListener('error', () => {
        this.failedMusicTracks.add(trackId);
        this.warnAssetFailureOnce(trackId, def.src);
        deck.currentGain = 0;
        deck.targetGain = 0;
        deck.elapsedMs = deck.durationMs;
        try {
          el!.pause();
        } catch {
          // ignore
        }
        this.musicDecks.delete(trackId);
        // If the active track in a multi-track pool failed to load, advance cleanly to another candidate
        if (this.currentMusicTrack === trackId && this.currentProgramPool) {
          const pool = OST_POOL_TRACKS[this.currentProgramPool].filter(
            (id) => !this.failedMusicTracks.has(id)
          );
          if (pool.length > 0) {
            const fallback = pickNextShuffledTrack(pool, trackId, this.shuffleRng);
            this.transitionMusicDeck(fallback, this.currentProgramPool, 400, {
              rewindIncoming: true,
            });
          }
        }
      });

      el.addEventListener('timeupdate', () => {
        this.checkNearEndShuffleAdvance(deck);
      });

      el.addEventListener('ended', () => {
        if (!def.loop && this.currentMusicTrack === trackId && !deck.nearEndTriggered) {
          deck.nearEndTriggered = true;
          this.advanceShuffledPoolTrack(trackId);
        }
      });

      this.musicDecks.set(trackId, deck);
      this.enforceBoundedMusicDeckCache();
      this.bindVisibilityListener();
      return deck;
    } catch {
      this.failedMusicTracks.add(trackId);
      this.warnAssetFailureOnce(trackId, def.src);
      return null;
    }
  }

  private checkNearEndShuffleAdvance(deck: MusicDeck): void {
    if (
      deck.id !== this.currentMusicTrack ||
      deck.nearEndTriggered ||
      this.musicPausedByVisibility
    ) {
      return;
    }
    const def = OST_MUSIC_TRACKS[deck.id];
    if (!def || def.loop || !this.currentProgramPool) return;
    const pool = OST_POOL_TRACKS[this.currentProgramPool];
    if (!pool || pool.length < 2) return;

    const dur =
      Number.isFinite(deck.el.duration) && deck.el.duration > 5
        ? deck.el.duration
        : def.durationSec;
    const cur = Number.isFinite(deck.el.currentTime) ? deck.el.currentTime : 0;
    if (dur > 10 && dur - cur <= OST_CROSSFADE_MS.nearEndLeadSec) {
      deck.nearEndTriggered = true;
      this.advanceShuffledPoolTrack(deck.id);
    }
  }

  private advanceShuffledPoolTrack(fromTrackId: OstMusicTrackId): void {
    if (!this.currentProgramPool) return;
    const pool = OST_POOL_TRACKS[this.currentProgramPool].filter(
      (id) => !this.failedMusicTracks.has(id)
    );
    if (pool.length === 0) return;
    const nextTrack = pickNextShuffledTrack(pool, fromTrackId, this.shuffleRng);
    this.lastPlayedByPool[this.currentProgramPool] = nextTrack;
    this.transitionMusicDeck(
      nextTrack,
      this.currentProgramPool,
      OST_CROSSFADE_MS.nearEndShuffleCrossfadeMs,
      { rewindIncoming: true }
    );
  }

  /**
   * Low-priority idle prefetch of ONLY the next likely stinger / combat stage head track
   * after gesture unlock — never preloads all 25 MP3s upfront!
   */
  private scheduleIdlePrefetchForPool(poolId: OstProgramPoolId): void {
    if (!this.musicUnlocked || this.muted || this.musicVolume <= 0) return;
    if (this.idlePrefetchTimerId !== null) {
      clearTimeout(this.idlePrefetchTimerId);
      this.idlePrefetchTimerId = null;
    }
    if (typeof window === 'undefined' || typeof setTimeout !== 'function') return;

    this.idlePrefetchTimerId = setTimeout(() => {
      this.idlePrefetchTimerId = null;
      if (this.muted || this.musicVolume <= 0 || this.musicPausedByVisibility) return;

      // Prefetch tiny S4/S5 stingers (<250 KB) during active matches so boss warnings & escalations fire instantly
      if (isCombatOrBossPool(poolId) || poolId === 'room_prep_pause') {
        this.prefetchStingerElement('S4');
        this.prefetchStingerElement('S5');
      }

      // Prefetch at most 1 next-stage combat track metadata/head so tier escalation crossfades start zero-latency
      let nextCandidate: OstMusicTrackId | null = null;
      if (poolId === 'combat_c1') {
        nextCandidate = pickNextShuffledTrack(OST_POOL_TRACKS.combat_c2, null, this.shuffleRng);
      } else if (poolId === 'combat_c2') {
        nextCandidate = pickNextShuffledTrack(OST_POOL_TRACKS.combat_c3, null, this.shuffleRng);
      }
      if (
        nextCandidate &&
        !this.musicDecks.has(nextCandidate) &&
        !this.failedMusicTracks.has(nextCandidate) &&
        this.prefetchedNextTrackEl?.id !== nextCandidate
      ) {
        if (this.prefetchedNextTrackEl) {
          this.releaseMediaElement(this.prefetchedNextTrackEl.el);
          this.prefetchedNextTrackEl = null;
        }
        const el = this.createMediaElement(OST_MUSIC_TRACKS[nextCandidate].src);
        if (el) {
          el.preload = 'metadata';
          this.prefetchedNextTrackEl = { id: nextCandidate, el };
        }
      }
    }, 1100);
  }

  private prefetchStingerElement(stingerId: OstStingerId): void {
    if (this.failedStingers.has(stingerId) || this.stingerElements.has(stingerId)) return;
    const def = OST_STINGERS[stingerId];
    const el = this.createMediaElement(def.src);
    if (!el) return;
    el.preload = 'auto';
    el.loop = false;
    el.volume = 0;
    el.addEventListener('error', () => {
      this.failedStingers.add(stingerId);
      this.warnAssetFailureOnce(stingerId, def.src);
      this.stingerElements.delete(stingerId);
    });
    this.stingerElements.set(stingerId, el);
  }

  private safePlayElement(el: AudioMediaElementLike, assetId: string): void {
    if (
      this.failedMusicTracks.has(assetId as OstMusicTrackId) ||
      this.failedStingers.has(assetId as OstStingerId)
    ) {
      return;
    }
    try {
      if (el.preload !== 'auto') {
        el.preload = 'auto';
      }
      const result = el.play();
      if (result && typeof (result as Promise<void>).catch === 'function') {
        (result as Promise<void>).catch(() => {
          // Autoplay blocked before gesture or transient decode interruption; retries cleanly on unlock
        });
      }
    } catch {
      // Fail gracefully without throwing
    }
  }

  private stopFadeLoop(): void {
    if (this.musicFadeRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.musicFadeRafId);
      this.musicFadeRafId = null;
    }
    if (this.musicFadeTimerId !== null && typeof clearTimeout === 'function') {
      clearTimeout(this.musicFadeTimerId);
      this.musicFadeTimerId = null;
    }
  }

  private startFadeLoop(): void {
    if (this.musicFadeRafId !== null || this.musicFadeTimerId !== null) return;
    if (this.musicPausedByVisibility) return;
    this.lastFadeTickMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const tick = () => {
      this.musicFadeRafId = null;
      this.musicFadeTimerId = null;
      if (this.musicPausedByVisibility) return;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const dtMs = Math.max(0, Math.min(120, now - this.lastFadeTickMs));
      this.lastFadeTickMs = now;
      const stillActive = this.stepAudioEnvelopes(dtMs);
      if (stillActive) {
        if (typeof requestAnimationFrame === 'function') {
          this.musicFadeRafId = requestAnimationFrame(tick);
        } else if (typeof setTimeout === 'function') {
          this.musicFadeTimerId = setTimeout(tick, 16) as unknown as number;
        }
      }
    };
    if (typeof requestAnimationFrame === 'function') {
      this.musicFadeRafId = requestAnimationFrame(tick);
    } else if (typeof setTimeout === 'function') {
      this.musicFadeTimerId = setTimeout(tick, 16) as unknown as number;
    }
  }

  /**
   * Public deterministic step hook for unit tests and internal rAF loop:
   * advances equal-power `Deck A`/`Deck B` crossfades, reference-counted `musicBus` ducking,
   * and `stingerBus` gain envelopes in lockstep.
   */
  stepAudioEnvelopes(dtMs: number): boolean {
    let anyActive = false;

    // 1. Advance reference-counted `musicBus` ducking ramp
    const prevDuck = this.duckController.getCurrentGain();
    const duckStep = this.duckController.step(dtMs);
    const duckChanged = Math.abs(duckStep.gain - prevDuck) > 1e-5;
    if (duckStep.isAnimating) {
      anyActive = true;
    }
    if (duckChanged && this.musicDuckGainNode && this.ctx) {
      try {
        this.musicDuckGainNode.gain.setValueAtTime(duckStep.gain, this.ctx.currentTime);
      } catch {
        // ignore
      }
    }

    // 2. Advance equal-power `Deck A` / `Deck B` crossfades on `musicBus`
    this.musicDecks.forEach((deck) => {
      if (deck.id === this.currentMusicTrack) {
        this.checkNearEndShuffleAdvance(deck);
      }
      if (deck.elapsedMs >= deck.durationMs) {
        if (duckChanged) {
          this.applyDeckVolume(deck);
        }
        return;
      }
      deck.elapsedMs = Math.min(deck.durationMs, deck.elapsedMs + dtMs);
      const t = deck.durationMs > 0 ? deck.elapsedMs / deck.durationMs : 1;
      const eq = computeEqualPowerGains(t);
      if (deck.curve === 'fade-out') {
        deck.currentGain = deck.startGain * eq.fadeOut;
      } else if (deck.curve === 'fade-in') {
        deck.currentGain = deck.startGain + (deck.targetGain - deck.startGain) * eq.fadeIn;
      } else {
        deck.currentGain = deck.targetGain;
      }
      this.applyDeckVolume(deck);
      if (deck.elapsedMs < deck.durationMs) {
        anyActive = true;
      } else {
        deck.currentGain = deck.targetGain;
        this.applyDeckVolume(deck);
        if (deck.stopOnComplete && deck.targetGain <= 0.001) {
          if (this.outgoingMusicTrack === deck.id) {
            this.outgoingMusicTrack = null;
          }
          // Update saved pause bookmark position right before pausing the suspended combat element!
          if (
            this.suspendedCombatBookmark &&
            this.suspendedCombatBookmark.trackId === deck.id &&
            Number.isFinite(deck.el.currentTime) &&
            deck.el.currentTime > 0
          ) {
            this.suspendedCombatBookmark.savedTimeSec = deck.el.currentTime;
          }
          try {
            deck.el.pause();
            if (deck.rewindOnStop) {
              deck.el.currentTime = 0;
            }
          } catch {
            // Ignore pause/seek errors on torn-down media
          }
          this.enforceBoundedMusicDeckCache();
        }
      }
    });

    // 3. Advance dedicated `stingerBus` overlay voices (`S1–S5`)
    for (let i = this.activeStingers.length - 1; i >= 0; i--) {
      const voice = this.activeStingers[i];
      if (voice.elapsedMs < voice.durationMs) {
        voice.elapsedMs = Math.min(voice.durationMs, voice.elapsedMs + dtMs);
        const t = voice.durationMs > 0 ? voice.elapsedMs / voice.durationMs : 1;
        voice.currentGain =
          voice.startGain + (voice.targetGain - voice.startGain) * t;
        this.applyStingerVolume(voice);
        if (voice.elapsedMs < voice.durationMs) {
          anyActive = true;
        } else if (voice.stopOnComplete && voice.targetGain <= 0.001) {
          this.teardownStingerVoice(voice);
        }
      }
    }

    return anyActive;
  }

  getCurrentMusicTrack(): OstMusicTrackId | null {
    return this.currentMusicTrack;
  }

  getCurrentMusicPool(): OstProgramPoolId | null {
    return this.currentProgramPool;
  }

  getSuspendedCombatBookmark(): SuspendedCombatBookmark | null {
    return this.suspendedCombatBookmark ? { ...this.suspendedCombatBookmark } : null;
  }

  /** Test/diagnostic helper returning the live or virtual playback position (seconds) of a track. */
  getTrackPlaybackPositionSec(trackId: OstMusicTrackId): number {
    const deck = this.musicDecks.get(trackId);
    if (deck && Number.isFinite(deck.el.currentTime)) {
      return deck.el.currentTime;
    }
    return this.virtualTrackPositionsSec.get(trackId) ?? 0;
  }

  /** Test helper allowing headless Node tests to advance virtual playback cursor without real audio hardware. */
  setVirtualTrackPlaybackPositionSec(trackId: OstMusicTrackId, timeSec: number): void {
    const safe = Math.max(0, timeSec);
    this.virtualTrackPositionsSec.set(trackId, safe);
    const deck = this.musicDecks.get(trackId);
    if (deck) {
      try {
        deck.el.currentTime = safe;
      } catch {
        // ignore
      }
    }
  }

  getLoadedMusicDeckCount(): number {
    return this.musicDecks.size;
  }

  isStingerActive(stingerId?: OstStingerId): boolean {
    if (!stingerId) return this.activeStingers.length > 0;
    return this.activeStingers.some((v) => v.id === stingerId);
  }

  isMusicTrackPlayable(trackId: OstMusicTrackId): boolean {
    return (
      !this.muted &&
      this.musicVolume > 0 &&
      !this.failedMusicTracks.has(trackId) &&
      (this.audioElementFactory !== null ||
        (typeof window !== 'undefined' && typeof Audio !== 'undefined'))
    );
  }

  isStingerPlayable(stingerId: OstStingerId): boolean {
    return (
      !this.muted &&
      this.musicVolume > 0 &&
      !this.failedStingers.has(stingerId) &&
      (this.audioElementFactory !== null ||
        (typeof window !== 'undefined' && typeof Audio !== 'undefined'))
    );
  }

  /**
   * High-level 25-track OST program router:
   * - Starts Main Menu on `M1` (Hero Theme) on initial boot, then shuffles `M1–M5` non-repeating after runs.
   * - Shuffles `C1A–C1C`, `C2A–C2C`, and `C3A–C3C` non-repeating and plays `S5` automatically on `C1 -> C2` / `C2 -> C3` escalations.
   * - Preserves the active combat/boss track's exact `currentTime` when entering `R3` (Pause / Build Phase) and resumes seamlessly from that timestamp on unpause!
   */
  syncOstState(state: OstRoutingState): OstMusicTrackId | null {
    if (!state.hasBossWarning) {
      this.pendingBossWarningTier = null;
    }
    const effectiveState: OstRoutingState =
      !state.bossMusicTier &&
      !state.hasActiveBoss &&
      state.hasBossWarning &&
      this.pendingBossWarningTier
        ? { ...state, bossMusicTier: this.pendingBossWarningTier }
        : state;
    const nextPool = resolveOstProgram(effectiveState);
    return this.setOstProgram(nextPool);
  }

  setOstProgram(nextPool: OstProgramPoolId): OstMusicTrackId | null {
    const prevPool = this.currentProgramPool;
    const prevTrack = this.currentMusicTrack;

    // If already running in the exact same pool with an active track, keep playing undisturbed!
    if (nextPool === prevPool && prevTrack && OST_POOL_TRACKS[nextPool].includes(prevTrack)) {
      const deck = this.musicDecks.get(prevTrack);
      if (
        deck &&
        this.musicUnlocked &&
        !this.muted &&
        this.musicVolume > 0 &&
        !this.musicPausedByVisibility &&
        deck.el.paused
      ) {
        this.safePlayElement(deck.el, prevTrack);
      }
      return prevTrack;
    }

    // Track whether the player has entered any match since boot
    if (isCombatOrBossPool(nextPool) || nextPool === 'room_prep_pause') {
      this.hasEnteredRunSinceBoot = true;
    }

    // Trigger `S5` tier escalation cue automatically when combat escalates `C1 -> C2` or `C2 -> C3`!
    const isUpwardCombatEscalation =
      (prevPool === 'combat_c1' && (nextPool === 'combat_c2' || nextPool === 'combat_c3')) ||
      (prevPool === 'combat_c2' && nextPool === 'combat_c3');
    if (isUpwardCombatEscalation) {
      this.playWaveClearStinger({ isTierEscalation: true });
    }

    // 1. Entering `R3` (Pause / Build Phase) from active Combat or Boss: bookmark exact playback position!
    let preserveOutgoingPosition = false;
    if (nextPool === 'room_prep_pause' && prevTrack && isCombatOrBossPool(prevPool)) {
      const prevDeck = this.musicDecks.get(prevTrack);
      const liveTime =
        prevDeck && Number.isFinite(prevDeck.el.currentTime)
          ? prevDeck.el.currentTime
          : this.virtualTrackPositionsSec.get(prevTrack) ?? 0;
      this.suspendedCombatBookmark = {
        trackId: prevTrack,
        poolId: prevPool!,
        savedTimeSec: Math.max(0, liveTime),
      };
      preserveOutgoingPosition = true;
    }

    // Clear stale combat pause bookmark when leaving the match to Main Menu or Victory/Defeat Aftermath
    if (
      nextPool === 'menu' ||
      nextPool === 'aftermath' ||
      nextPool === 'room_armory' ||
      nextPool === 'room_black_market'
    ) {
      if (prevPool !== 'room_prep_pause' && !isCombatOrBossPool(prevPool)) {
        this.suspendedCombatBookmark = null;
      } else if (nextPool === 'menu' || nextPool === 'aftermath') {
        this.suspendedCombatBookmark = null;
      }
      if (nextPool === 'menu' || nextPool === 'aftermath') {
        this.pendingBossWarningTier = null;
      }
    }

    // 2. Select target track for `nextPool`
    let targetTrack: OstMusicTrackId;
    let resumeTimeSec: number | null = null;
    let rewindIncoming = true;

    if (
      isCombatOrBossPool(nextPool) &&
      this.suspendedCombatBookmark &&
      this.suspendedCombatBookmark.poolId === nextPool
    ) {
      // Resuming from `R3` Pause back into the paused combat/boss pool: restore exact track & timestamp!
      targetTrack = this.suspendedCombatBookmark.trackId;
      resumeTimeSec = this.suspendedCombatBookmark.savedTimeSec;
      rewindIncoming = false;
      this.suspendedCombatBookmark = null;
    } else if (nextPool === 'menu') {
      if (!this.hasBootedMainMenu) {
        this.hasBootedMainMenu = true;
        targetTrack = 'M1';
      } else if (!this.hasEnteredRunSinceBoot && this.lastPlayedByPool.menu) {
        // Navigating back from Armory/Black Market to Main Menu before any run: resume active menu theme smoothly
        targetTrack = this.lastPlayedByPool.menu;
        rewindIncoming = false;
      } else {
        const available = OST_MENU_POOL.filter((id) => !this.failedMusicTracks.has(id));
        const pool = available.length > 0 ? available : OST_MENU_POOL;
        const exclude = this.lastPlayedByPool.menu ?? prevTrack;
        targetTrack = pickNextShuffledTrack(
          pool,
          pool.includes(exclude as never) ? (exclude as typeof pool[number]) : null,
          this.shuffleRng
        );
      }
    } else {
      const rawPool = OST_POOL_TRACKS[nextPool];
      const available = rawPool.filter((id) => !this.failedMusicTracks.has(id));
      const pool = available.length > 0 ? available : rawPool;
      const lastInPool = this.lastPlayedByPool[nextPool] ?? null;
      targetTrack = pickNextShuffledTrack(pool, lastInPool, this.shuffleRng);
    }

    this.lastPlayedByPool[nextPool] = targetTrack;
    if (nextPool === 'aftermath') {
      // Record `M5` as the most recent menu-family track so returning to Main Menu picks `M1–M4` non-repeating!
      this.lastPlayedByPool.menu = 'M5';
    }

    const crossfadeMs = getOstPoolCrossfadeMs(prevPool, nextPool);
    this.currentProgramPool = nextPool;
    this.transitionMusicDeck(targetTrack, nextPool, crossfadeMs, {
      rewindIncoming,
      resumeTimeSec,
      preserveOutgoingPosition,
    });
    this.scheduleIdlePrefetchForPool(nextPool);
    return targetTrack;
  }

  /**
   * Direct track setter (supports explicit track overrides & unit tests).
   */
  setMusicTrack(nextTrack: OstMusicTrackId | null): void {
    if (!nextTrack) {
      this.currentMusicTrack = null;
      this.currentProgramPool = null;
      this.musicDecks.forEach((deck) => {
        if (deck.currentGain > 0.001 || !deck.el.paused) {
          deck.startGain = deck.currentGain;
          deck.targetGain = 0;
          deck.elapsedMs = 0;
          deck.durationMs = 450;
          deck.curve = 'fade-out';
          deck.stopOnComplete = true;
          deck.rewindOnStop = false;
        }
      });
      this.startFadeLoop();
      return;
    }

    const def = OST_MUSIC_TRACKS[nextTrack];
    if (!def) return;
    const prevPool = this.currentProgramPool;
    this.currentProgramPool = def.poolId;
    this.lastPlayedByPool[def.poolId] = nextTrack;
    const crossfadeMs = getOstPoolCrossfadeMs(prevPool, def.poolId);
    this.transitionMusicDeck(nextTrack, def.poolId, crossfadeMs, {
      rewindIncoming: prevPool !== 'room_prep_pause',
    });
  }

  private transitionMusicDeck(
    nextTrack: OstMusicTrackId,
    _nextPool: OstProgramPoolId,
    crossfadeMs: number,
    opts?: {
      rewindIncoming?: boolean;
      resumeTimeSec?: number | null;
      preserveOutgoingPosition?: boolean;
    }
  ): void {
    if (nextTrack === this.currentMusicTrack) {
      const activeDeck = this.musicDecks.get(nextTrack);
      if (activeDeck) {
        activeDeck.stopOnComplete = false;
        if (activeDeck.targetGain < 1) {
          activeDeck.startGain = activeDeck.currentGain;
          activeDeck.targetGain = 1;
          activeDeck.elapsedMs = 0;
          activeDeck.durationMs = Math.max(120, crossfadeMs);
          activeDeck.curve = 'fade-in';
          this.startFadeLoop();
        }
        if (
          this.musicUnlocked &&
          !this.muted &&
          this.musicVolume > 0 &&
          !this.musicPausedByVisibility &&
          activeDeck.el.paused
        ) {
          this.safePlayElement(activeDeck.el, nextTrack);
        }
      }
      return;
    }

    const prevTrack = this.currentMusicTrack;
    this.currentMusicTrack = nextTrack;
    this.outgoingMusicTrack = prevTrack;

    if (typeof opts?.resumeTimeSec === 'number' && opts.resumeTimeSec >= 0) {
      this.virtualTrackPositionsSec.set(nextTrack, opts.resumeTimeSec);
    } else if (opts?.rewindIncoming) {
      this.virtualTrackPositionsSec.set(nextTrack, 0);
    }

    // In headless Node without an AudioElementFactory, state tracking & bookmark positions are complete
    if (
      !this.audioElementFactory &&
      (typeof window === 'undefined' || typeof Audio === 'undefined')
    ) {
      return;
    }

    this.bindVisibilityListener();
    const fadeOutMs = prevTrack ? Math.max(1, crossfadeMs) : 0;
    const fadeInMs = Math.max(1, crossfadeMs);

    // Fade out active outgoing deck (`Deck A`), silence any older third deck immediately
    this.musicDecks.forEach((deck, id) => {
      if (id === nextTrack) return;
      const isPausedBookmark =
        this.suspendedCombatBookmark?.trackId === id && opts?.preserveOutgoingPosition;
      const shouldStopImmediately =
        id !== prevTrack ||
        deck.currentGain <= 0.005 ||
        fadeOutMs <= 0 ||
        this.muted ||
        this.musicVolume <= 0;

      if (shouldStopImmediately) {
        deck.startGain = 0;
        deck.currentGain = 0;
        deck.targetGain = 0;
        deck.elapsedMs = deck.durationMs;
        deck.stopOnComplete = true;
        deck.rewindOnStop = !isPausedBookmark && this.suspendedCombatBookmark?.trackId !== id;
        this.applyDeckVolume(deck);
        try {
          if (!deck.el.paused) deck.el.pause();
          if (deck.rewindOnStop) deck.el.currentTime = 0;
        } catch {
          // ignore
        }
        return;
      }

      if (deck.currentGain > 0.005 || !deck.el.paused) {
        deck.startGain = Math.max(0, deck.currentGain);
        deck.targetGain = 0;
        deck.elapsedMs = 0;
        deck.durationMs = fadeOutMs;
        deck.curve = 'fade-out';
        deck.stopOnComplete = true;
        deck.rewindOnStop = !isPausedBookmark;
      }
    });

    const nextDeck = this.getOrCreateMusicDeck(nextTrack);
    if (!nextDeck) {
      this.startFadeLoop();
      return;
    }

    const nextDef = OST_MUSIC_TRACKS[nextTrack];
    nextDeck.el.loop = nextDef.loop;
    nextDeck.nearEndTriggered = false;

    if (typeof opts?.resumeTimeSec === 'number' && opts.resumeTimeSec > 0) {
      try {
        // Restore exact paused combat playback position when leaving `R3` (skip seek if still audibly fading out mid-unpause)!
        if (
          (nextDeck.el.paused || nextDeck.currentGain <= 0.02) &&
          Math.abs(nextDeck.el.currentTime - opts.resumeTimeSec) > 0.25
        ) {
          nextDeck.el.currentTime = opts.resumeTimeSec;
        }
      } catch {
        // ignore seek errors before metadata finishes
      }
    } else if (opts?.rewindIncoming || nextDeck.el.ended) {
      try {
        nextDeck.el.currentTime = 0;
      } catch {
        // ignore
      }
    }

    nextDeck.startGain =
      nextDeck.currentGain > 0.001 && !nextDeck.el.paused ? nextDeck.currentGain : 0;
    nextDeck.targetGain = 1;
    nextDeck.elapsedMs = 0;
    nextDeck.durationMs = fadeInMs;
    nextDeck.curve = 'fade-in';
    nextDeck.stopOnComplete = false;
    nextDeck.rewindOnStop = false;
    nextDeck.currentGain = nextDeck.startGain;
    this.applyDeckVolume(nextDeck);

    if (
      this.musicUnlocked &&
      !this.muted &&
      this.musicVolume > 0 &&
      !this.musicPausedByVisibility
    ) {
      this.safePlayElement(nextDeck.el, nextTrack);
    }

    this.startFadeLoop();
  }

  /**
   * Plays an `S1–S5` musical stinger on the dedicated `stingerBus` OVER the live `musicBus`:
   * - Never stops or replaces `musicBus`!
   * - Acquires reference-counted ducking on `MusicDuckingController` and swells back cleanly on completion/stop.
   */
  playStinger(
    stingerId: OstStingerId,
    options?: {
      volumeScale?: number;
      duckOverride?: Partial<Omit<DuckProfile, 'cueId'>>;
      /** Optional early duck-release time (ms) so incoming beds (e.g. `B1–B3` under `S4` tail) surge out smoothly. */
      releaseDuckAfterMs?: number;
      /** Optional gentle stinger tail taper start (ms) for long 10s cues (`S4`). */
      taperTailAfterMs?: number;
      taperTailDurationMs?: number;
    }
  ): boolean {
    const def = OST_STINGERS[stingerId];
    if (!def) return false;

    const isTerminalFanfare =
      stingerId === 'S1' || stingerId === 'S2' || stingerId === 'S3';
    for (const prev of this.activeStingers) {
      if (
        !prev.stopOnComplete &&
        (prev.id === stingerId || isTerminalFanfare)
      ) {
        this.fadeOutAndStopStingerVoice(prev, isTerminalFanfare ? 110 : 70);
      }
    }
    // Cap concurrent non-fading stinger voices at 2 so memory stays bounded
    const liveNonFading = this.activeStingers.filter((v) => !v.stopOnComplete);
    if (liveNonFading.length >= 2) {
      this.fadeOutAndStopStingerVoice(liveNonFading[0], 70);
    }

    const volScale = Math.max(0.1, Math.min(1.2, options?.volumeScale ?? 1.0));
    const duckKey = `${def.duckCueId}#${++this.stingerSeq}`;
    const basePreset = OST_DUCK_PROFILES[def.duckCueId as keyof typeof OST_DUCK_PROFILES];
    this.acquireMusicDuck(duckKey, {
      ...basePreset,
      ...options?.duckOverride,
    });

    const canPlayMedia = this.isStingerPlayable(stingerId) && !this.musicPausedByVisibility;
    let el: AudioMediaElementLike | null = null;
    if (canPlayMedia) {
      const cached = this.stingerElements.get(stingerId);
      if (cached) {
        this.stingerElements.delete(stingerId);
        el = cached;
      } else {
        el = this.createMediaElement(def.src);
      }
    }

    const voice: ActiveStingerVoice = {
      id: stingerId,
      duckKey,
      el,
      volumeScale: volScale,
      currentGain: 0,
      startGain: 0,
      targetGain: 1,
      elapsedMs: 0,
      durationMs: Math.max(20, def.fadeInMs),
      stopOnComplete: false,
      duckReleased: false,
      tailTimerId: null,
      endGuardTimerId: null,
    };
    this.activeStingers.push(voice);

    const releaseVoiceDuck = () => {
      if (voice.duckReleased) return;
      voice.duckReleased = true;
      this.releaseMusicDuck(
        voice.duckKey,
        options?.duckOverride?.releaseMs ?? basePreset?.releaseMs
      );
    };

    if (!el) {
      // Headless Node or muted/failed asset: keep duck token active briefly or release immediately if unplayable
      if (!canPlayMedia) {
        releaseVoiceDuck();
        this.teardownStingerVoice(voice);
        return false;
      }
    } else {
      try {
        el.preload = 'auto';
        el.loop = false;
        el.currentTime = 0;
      } catch {
        // ignore
      }
      this.applyStingerVolume(voice);

      el.addEventListener(
        'ended',
        () => {
          releaseVoiceDuck();
          this.teardownStingerVoice(voice);
        },
        { once: true }
      );
      el.addEventListener(
        'error',
        () => {
          this.failedStingers.add(stingerId);
          this.warnAssetFailureOnce(stingerId, def.src);
          releaseVoiceDuck();
          this.teardownStingerVoice(voice);
        },
        { once: true }
      );

      if (this.musicUnlocked) {
        this.safePlayElement(el, stingerId);
      }
    }

    if (typeof setTimeout === 'function') {
      const releaseAfterMs =
        options?.releaseDuckAfterMs ?? Math.round(def.durationSec * 1000);
      voice.endGuardTimerId = setTimeout(() => {
        releaseVoiceDuck();
        if (!voice.el || voice.el.paused || voice.el.ended) {
          this.teardownStingerVoice(voice);
        }
      }, Math.max(120, releaseAfterMs));

      if (
        typeof options?.taperTailAfterMs === 'number' &&
        options.taperTailAfterMs > 0
      ) {
        const taperDur = Math.max(250, options.taperTailDurationMs ?? 1500);
        voice.tailTimerId = setTimeout(() => {
          releaseVoiceDuck();
          this.fadeOutAndStopStingerVoice(voice, taperDur);
        }, options.taperTailAfterMs);
      }
    }

    this.startFadeLoop();
    return true;
  }

  private fadeOutAndStopStingerVoice(voice: ActiveStingerVoice, fadeMs: number): void {
    if (!voice.duckReleased) {
      voice.duckReleased = true;
      this.releaseMusicDuck(voice.duckKey);
    }
    if (voice.tailTimerId !== null) {
      clearTimeout(voice.tailTimerId);
      voice.tailTimerId = null;
    }
    if (fadeMs <= 0 || !voice.el) {
      this.teardownStingerVoice(voice);
      return;
    }
    voice.startGain = voice.currentGain;
    voice.targetGain = 0;
    voice.elapsedMs = 0;
    voice.durationMs = fadeMs;
    voice.stopOnComplete = true;
    this.startFadeLoop();
  }

  private teardownStingerVoice(voice: ActiveStingerVoice): void {
    if (!voice.duckReleased) {
      voice.duckReleased = true;
      this.releaseMusicDuck(voice.duckKey);
    }
    if (voice.tailTimerId !== null) {
      clearTimeout(voice.tailTimerId);
      voice.tailTimerId = null;
    }
    if (voice.endGuardTimerId !== null) {
      clearTimeout(voice.endGuardTimerId);
      voice.endGuardTimerId = null;
    }
    const idx = this.activeStingers.indexOf(voice);
    if (idx !== -1) {
      this.activeStingers.splice(idx, 1);
    }
    if (voice.el) {
      this.releaseMediaElement(voice.el);
      voice.el = null;
    }
  }

  stopAllStingers(fadeMs = 80): void {
    if (this.aftermathBridgeTimerId !== null) {
      clearTimeout(this.aftermathBridgeTimerId);
      this.aftermathBridgeTimerId = null;
    }
    const snapshot = [...this.activeStingers];
    for (const v of snapshot) {
      this.fadeOutAndStopStingerVoice(v, fadeMs);
    }
  }

  private syncAllBusGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterMuteGain) {
      this.masterMuteGain.gain.setValueAtTime(
        this.getEffectiveMasterGate(),
        now
      );
    }
    if (this.sfxGain) {
      this.sfxGain.gain.setValueAtTime(1.0, now);
    }
    if (this.gameplayGain) {
      this.gameplayGain.gain.setValueAtTime(
        this.getEffectiveGameplayGain(),
        now
      );
    }
    if (this.uiGain) {
      this.uiGain.gain.setValueAtTime(this.getEffectiveUiGain(), now);
    }
    if (this.musicGain) {
      this.musicGain.gain.setValueAtTime(
        this.getEffectiveMusicGain(),
        now
      );
    }
    if (this.musicDuckGainNode) {
      this.musicDuckGainNode.gain.setValueAtTime(
        this.duckController.getCurrentGain(),
        now
      );
    }
    if (this.stingerGain) {
      this.stingerGain.gain.setValueAtTime(
        this.getEffectiveStingerBusGain(),
        now
      );
    }
    this.syncActiveCrateClipVolumes();
  }

  /** Diagnostic snapshot of the 3 primary gain buses (`musicBus`, `stingerBus`, `sfxBus`). */
  getBusSnapshot(): {
    muted: boolean;
    musicBusGain: number;
    musicDuckGain: number;
    stingerBusGain: number;
    sfxGameplayGain: number;
    sfxUiGain: number;
  } {
    return {
      muted: this.muted,
      musicBusGain: this.muted ? 0 : this.getEffectiveMusicGain(),
      musicDuckGain: this.duckController.getCurrentGain(),
      stingerBusGain: this.muted ? 0 : this.getEffectiveStingerBusGain(),
      sfxGameplayGain: this.muted ? 0 : this.getEffectiveGameplayGain(),
      sfxUiGain: this.muted ? 0 : this.getEffectiveUiGain(),
    };
  }

  isMuted(): boolean {
    return this.muted;
  }

  getGameplayVolume(): number {
    return this.gameplayVolume;
  }

  setGameplayVolume(volume: number): void {
    this.gameplayVolume = clampVolume(volume, DEFAULT_GAMEPLAY_VOLUME);
    if (this.gameplayGain && this.ctx) {
      this.gameplayGain.gain.setValueAtTime(
        this.getEffectiveGameplayGain(),
        this.ctx.currentTime
      );
    }
    this.syncActiveCrateClipVolumes();
  }

  getUiVolume(): number {
    return this.uiVolume;
  }

  setUiVolume(volume: number): void {
    this.uiVolume = clampVolume(volume, DEFAULT_UI_VOLUME);
    if (this.uiGain && this.ctx) {
      this.uiGain.gain.setValueAtTime(
        this.getEffectiveUiGain(),
        this.ctx.currentTime
      );
    }
    this.syncActiveCrateClipVolumes();
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = clampVolume(volume, DEFAULT_MUSIC_VOLUME);
    if (this.ctx) {
      if (this.musicGain) {
        this.musicGain.gain.setValueAtTime(
          this.getEffectiveMusicGain(),
          this.ctx.currentTime
        );
      }
      if (this.stingerGain) {
        this.stingerGain.gain.setValueAtTime(
          this.getEffectiveStingerBusGain(),
          this.ctx.currentTime
        );
      }
    }
    this.syncAllMusicDeckVolumes();
  }

  /** Legacy alias kept in sync with Gameplay Volume for backwards compatibility. */
  getMasterVolume(): number {
    return this.gameplayVolume;
  }

  /** Legacy alias kept in sync with Gameplay Volume for backwards compatibility. */
  setMasterVolume(volume: number): void {
    this.setGameplayVolume(volume);
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  hasContext(): boolean {
    return this.ctx !== null;
  }

  getActiveVoiceCount(): number {
    return this.activeVoices;
  }

  resetKillChain(): void {
    this.killChainCount = 0;
    this.lastKillChainMs = -Infinity;
  }

  getKillChainCount(nowMs = performance.now()): number {
    if (nowMs - this.lastKillChainMs > KILL_CHAIN_WINDOW_MS) {
      return 0;
    }
    return this.killChainCount;
  }

  getKillChainPitchMult(nowMs = performance.now()): number {
    return computeKillChainPitchMult(this.getKillChainCount(nowMs));
  }

  advanceKillChain(nowMs = performance.now()): number {
    if (nowMs - this.lastKillChainMs <= KILL_CHAIN_WINDOW_MS) {
      this.killChainCount = Math.min(20, this.killChainCount + 1);
    } else {
      this.killChainCount = 0;
    }
    this.lastKillChainMs = nowMs;
    return computeKillChainPitchMult(this.killChainCount);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.resetKillChain();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = Boolean(muted);
    persistMutedPreference(this.muted);
    this.syncAllBusGains();
    this.syncAllMusicDeckVolumes();
    if (this.muted) {
      this.clearMediaSessionState();
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Safely unlocks/resumes the single shared `AudioContext`, `musicBus`, and `stingerBus`
   * on the very first pointer, touch, or keyboard gesture anywhere on the Main Menu or in a match.
   */
  unlockFromGesture(): void {
    this.musicUnlocked = true;
    this.bindVisibilityListener();
    if (this.muted) return;
    if (this.gameplayVolume > 0 || this.uiVolume > 0 || this.musicVolume > 0) {
      this.ensureContext();
    }
    if (
      this.musicVolume > 0 &&
      this.currentMusicTrack &&
      !this.musicPausedByVisibility
    ) {
      const deck = this.getOrCreateMusicDeck(this.currentMusicTrack);
      if (deck && deck.el.paused) {
        if (deck.currentGain <= 0.001 && deck.targetGain >= 1) {
          deck.startGain = 0;
          deck.elapsedMs = 0;
          deck.durationMs = MUSIC_INITIAL_FADE_IN_MS;
          deck.curve = 'fade-in';
          this.startFadeLoop();
        }
        this.safePlayElement(deck.el, deck.id);
      }
      if (this.currentProgramPool) {
        this.scheduleIdlePrefetchForPool(this.currentProgramPool);
      }
    }
    for (const voice of this.activeStingers) {
      if (voice.el && voice.el.paused && !voice.el.ended) {
        this.safePlayElement(voice.el, voice.id);
      }
    }
  }

  private getChannelGain(channel: AudioChannel): GainNode | null {
    if (channel === 'ui') return this.uiGain;
    if (channel === 'music') return this.musicGain;
    if (channel === 'stinger') return this.stingerGain;
    return this.gameplayGain;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') {
      return null;
    }
    if (this.gameplayVolume <= 0 && this.uiVolume <= 0 && this.musicVolume <= 0) {
      return null;
    }
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return null;
      try {
        const ctx = new AudioCtor();
        const masterMute = ctx.createGain();
        masterMute.gain.setValueAtTime(
          this.getEffectiveMasterGate(),
          ctx.currentTime
        );

        // Bus 1: `musicBus` -> `musicDuckGainNode` -> `masterMute`
        const musicBus = ctx.createGain();
        musicBus.gain.setValueAtTime(this.getEffectiveMusicGain(), ctx.currentTime);
        const musicDuckNode = ctx.createGain();
        musicDuckNode.gain.setValueAtTime(
          this.duckController.getCurrentGain(),
          ctx.currentTime
        );
        musicBus.connect(musicDuckNode);
        musicDuckNode.connect(masterMute);

        // Bus 2: `stingerBus` -> `masterMute` (never ducked by `musicDuckNode`)
        const stingerBus = ctx.createGain();
        stingerBus.gain.setValueAtTime(
          this.getEffectiveStingerBusGain(),
          ctx.currentTime
        );
        stingerBus.connect(masterMute);

        // Bus 3: `sfxBus` (fed by `gameplayBus` + `uiBus`) -> `masterMute`
        const sfxBus = ctx.createGain();
        sfxBus.gain.setValueAtTime(1.0, ctx.currentTime);
        sfxBus.connect(masterMute);

        const gameplayBus = ctx.createGain();
        gameplayBus.gain.setValueAtTime(
          this.getEffectiveGameplayGain(),
          ctx.currentTime
        );
        gameplayBus.connect(sfxBus);

        const uiBus = ctx.createGain();
        uiBus.gain.setValueAtTime(this.getEffectiveUiGain(), ctx.currentTime);
        uiBus.connect(sfxBus);

        if (typeof ctx.createDynamicsCompressor === 'function') {
          const comp = ctx.createDynamicsCompressor();
          comp.threshold.setValueAtTime(-14, ctx.currentTime);
          comp.knee.setValueAtTime(16, ctx.currentTime);
          comp.ratio.setValueAtTime(8, ctx.currentTime);
          comp.attack.setValueAtTime(0.003, ctx.currentTime);
          comp.release.setValueAtTime(0.12, ctx.currentTime);
          masterMute.connect(comp);
          comp.connect(ctx.destination);
        } else {
          masterMute.connect(ctx.destination);
        }

        // Pre-bake reusable white-noise buffer once (zero per-shot allocation)
        const sampleCount = Math.max(2048, Math.floor(ctx.sampleRate * 0.38));
        const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < sampleCount; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        this.ctx = ctx;
        this.masterMuteGain = masterMute;
        this.musicGain = musicBus;
        this.musicDuckGainNode = musicDuckNode;
        this.stingerGain = stingerBus;
        this.sfxGain = sfxBus;
        this.gameplayGain = gameplayBus;
        this.uiGain = uiBus;
        this.noiseBuffer = buf;
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private canPlayChannel(
    channel: AudioChannel,
    key: string,
    minGapMs: number,
    priority = false
  ): boolean {
    if (this.muted) return false;
    if (channel === 'gameplay') {
      if (!this.enabled || this.gameplayVolume <= 0) return false;
    } else if (channel === 'ui') {
      if (this.uiVolume <= 0) return false;
    } else if (channel === 'music' || channel === 'stinger') {
      if (this.musicVolume <= 0) return false;
    }
    const cap = priority ? MAX_CONCURRENT_VOICES + 2 : MAX_CONCURRENT_VOICES;
    if (this.activeVoices >= cap) return false;
    const now = performance.now();
    const prev = this.lastPlayed[key] ?? -Infinity;
    if (now - prev < minGapMs) return false;
    this.lastPlayed[key] = now;
    return true;
  }

  private trackVoice(node: AudioScheduledSourceNode): void {
    this.activeVoices++;
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
    node.onended = release;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    volume: number,
    type: OscillatorType = 'triangle',
    delaySec = 0,
    channel: AudioChannel = 'gameplay'
  ): void {
    const ctx = this.ensureContext();
    const bus = this.getChannelGain(channel);
    if (!ctx || !bus) return;
    const t0 = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, freqStart), t0);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(24, freqEnd),
      t0 + Math.max(0.012, durationSec)
    );
    gain.gain.setValueAtTime(Math.max(0.0008, volume), t0);
    gain.gain.exponentialRampToValueAtTime(
      0.0008,
      t0 + Math.max(0.012, durationSec)
    );
    osc.connect(gain);
    gain.connect(bus);
    this.trackVoice(osc);
    osc.start(t0);
    osc.stop(t0 + durationSec + 0.015);
  }

  private playFilteredNoise(
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    durationSec: number,
    volume: number,
    attackSec = 0.004,
    delaySec = 0,
    channel: AudioChannel = 'gameplay'
  ): void {
    const ctx = this.ensureContext();
    const bus = this.getChannelGain(channel);
    if (!ctx || !bus || !this.noiseBuffer) return;
    const t0 = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, t0);
    filter.frequency.setValueAtTime(Math.max(40, freqStart), t0);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(40, freqEnd),
      t0 + Math.max(0.015, durationSec)
    );

    const gain = ctx.createGain();
    const peak = Math.max(0.001, volume);
    if (attackSec > 0.002) {
      gain.gain.setValueAtTime(0.0008, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + attackSec);
    } else {
      gain.gain.setValueAtTime(peak, t0);
    }
    gain.gain.exponentialRampToValueAtTime(
      0.0008,
      t0 + Math.max(0.015, durationSec)
    );

    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    this.trackVoice(src);
    src.start(t0, Math.random() * 0.12, durationSec + 0.02);
  }

  // =========================================================================
  // GAMEPLAY CHANNEL (match-only combat cues)
  // =========================================================================

  playShot(archetype: string): void {
    if (archetype === 'kinetic') {
      if (!this.canPlayChannel('gameplay', 'vulcan', 54)) return;
      const pitch = 510 + (Math.random() - 0.5) * 95;
      this.playTone(pitch, 165, 0.036, 0.042, 'triangle', 0, 'gameplay');
      this.playFilteredNoise(
        'bandpass',
        1950,
        950,
        2.2,
        0.022,
        0.032,
        0.001,
        0,
        'gameplay'
      );
    } else if (archetype === 'flamethrower') {
      if (!this.canPlayChannel('gameplay', 'pyro', 88)) return;
      const center = 760 + Math.random() * 240;
      this.playFilteredNoise(
        'bandpass',
        center,
        center * 0.55,
        1.35,
        0.11,
        0.048,
        0.016,
        0,
        'gameplay'
      );
    } else if (archetype === 'cryo') {
      if (!this.canPlayChannel('gameplay', 'cryo', 112)) return;
      const base = 1120 + (Math.random() - 0.5) * 110;
      this.playTone(base, base * 0.86, 0.11, 0.036, 'sine', 0, 'gameplay');
      this.playTone(
        base * 1.5,
        base * 1.42,
        0.085,
        0.022,
        'sine',
        0.012,
        'gameplay'
      );
    } else if (archetype === 'railgun') {
      if (!this.canPlayChannel('gameplay', 'rail', 96)) return;
      this.playTone(1640, 260, 0.105, 0.068, 'sawtooth', 0, 'gameplay');
      this.playTone(115, 42, 0.14, 0.095, 'sine', 0, 'gameplay');
      this.playFilteredNoise(
        'highpass',
        2500,
        950,
        1.25,
        0.06,
        0.046,
        0.001,
        0,
        'gameplay'
      );
    } else if (archetype === 'mortar') {
      if (!this.canPlayChannel('gameplay', 'mortar', 102)) return;
      this.playTone(148, 46, 0.14, 0.095, 'sine', 0, 'gameplay');
      this.playFilteredNoise(
        'lowpass',
        380,
        110,
        0.9,
        0.09,
        0.055,
        0.002,
        0,
        'gameplay'
      );
    } else if (archetype === 'gunboat') {
      if (!this.canPlayChannel('gameplay', 'gunboat', 70)) return;
      const pitch = 370 + (Math.random() - 0.5) * 55;
      this.playTone(pitch, 135, 0.046, 0.048, 'triangle', 0, 'gameplay');
      this.playTone(
        pitch * 1.09,
        145,
        0.046,
        0.042,
        'triangle',
        0.028,
        'gameplay'
      );
    } else if (archetype === 'tesla') {
      if (!this.canPlayChannel('gameplay', 'tesla', 82)) return;
      this.playTone(1380 + Math.random() * 240, 420, 0.068, 0.042, 'sawtooth', 0, 'gameplay');
      this.playFilteredNoise('highpass', 2400, 1200, 2.0, 0.055, 0.032, 0.001, 0, 'gameplay');
    } else if (archetype === 'acid') {
      if (!this.canPlayChannel('gameplay', 'acid', 90)) return;
      this.playTone(260 + Math.random() * 60, 140, 0.075, 0.036, 'triangle', 0, 'gameplay');
      this.playFilteredNoise('bandpass', 1100, 420, 1.4, 0.085, 0.038, 0.006, 0, 'gameplay');
    } else if (archetype === 'flak') {
      if (!this.canPlayChannel('gameplay', 'flak', 58)) return;
      const pitch = 295 + (Math.random() - 0.5) * 40;
      this.playTone(pitch, 92, 0.048, 0.054, 'square', 0, 'gameplay');
      this.playFilteredNoise('bandpass', 1500, 620, 1.8, 0.034, 0.034, 0.001, 0, 'gameplay');
    } else if (archetype === 'radar') {
      if (!this.canPlayChannel('gameplay', 'radar', 220)) return;
      this.playTone(880, 1180, 0.08, 0.022, 'sine', 0, 'gameplay');
    } else if (archetype === 'marksman') {
      if (!this.canPlayChannel('gameplay', 'marksman', 110)) return;
      this.playTone(980, 150, 0.11, 0.065, 'sawtooth', 0, 'gameplay');
      this.playFilteredNoise('highpass', 1800, 700, 1.5, 0.06, 0.048, 0.001, 0, 'gameplay');
    } else if (archetype === 'helios') {
      if (!this.canPlayChannel('gameplay', 'helios', 90)) return;
      this.playTone(540, 620, 0.075, 0.028, 'sine', 0, 'gameplay');
    } else if (archetype === 'ripper') {
      if (!this.canPlayChannel('gameplay', 'ripper', 78)) return;
      this.playTone(620, 290, 0.065, 0.042, 'triangle', 0, 'gameplay');
      this.playFilteredNoise('bandpass', 1900, 900, 1.6, 0.045, 0.03, 0.001, 0, 'gameplay');
    } else if (archetype === 'torpedo_barge') {
      if (!this.canPlayChannel('gameplay', 'torpedo_barge', 120)) return;
      this.playTone(165, 58, 0.15, 0.072, 'sine', 0, 'gameplay');
      this.playFilteredNoise('lowpass', 460, 140, 0.9, 0.1, 0.048, 0.004, 0, 'gameplay');
    } else if (archetype === 'thumper') {
      if (!this.canPlayChannel('gameplay', 'thumper', 140)) return;
      this.playTone(118, 36, 0.2, 0.088, 'triangle', 0, 'gameplay');
      this.playFilteredNoise('lowpass', 280, 70, 0.85, 0.16, 0.065, 0.003, 0, 'gameplay');
    } else if (archetype === 'emp') {
      if (!this.canPlayChannel('gameplay', 'emp', 140)) return;
      this.playTone(1240, 220, 0.14, 0.046, 'sine', 0, 'gameplay');
      this.playFilteredNoise('bandpass', 2600, 600, 2.0, 0.12, 0.032, 0.002, 0, 'gameplay');
    }
  }

  /** Mortar shell impact: crisp phone-speaker transient crack over booming muffled low thump */
  playExplosion(): void {
    if (!this.canPlayChannel('gameplay', 'boom', 82, true)) return;
    this.playTone(112, 32, 0.24, 0.11, 'sine', 0, 'gameplay');
    this.playTone(1240, 240, 0.028, 0.048, 'triangle', 0, 'gameplay');
    this.playFilteredNoise(
      'lowpass',
      520,
      88,
      0.85,
      0.24,
      0.092,
      0.003,
      0,
      'gameplay'
    );
  }

  /** Combined Arms: Thermal Detonation (pitch-escalating fiery punch + crisp blast snap) */
  playThermalDetonation(): void {
    if (!this.canPlayChannel('gameplay', 'synergy_detonate', 140, true)) return;
    const mult = this.advanceKillChain();
    this.playTone(180 * mult, 44, 0.19, 0.095, 'triangle', 0, 'gameplay');
    this.playTone(1680 * mult, 420, 0.032, 0.045, 'triangle', 0, 'gameplay');
    this.playFilteredNoise(
      'bandpass',
      820 * mult,
      190,
      1.15,
      0.17,
      0.082,
      0.001,
      0,
      'gameplay'
    );
  }

  /** Combined Arms: Cryo Shatter (pitch-escalating glassy crystalline burst) */
  playCryoShatter(): void {
    if (!this.canPlayChannel('gameplay', 'synergy_shatter', 130)) return;
    const mult = this.advanceKillChain();
    const base = (1650 + (Math.random() - 0.5) * 140) * mult;
    this.playTone(base, base * 1.32, 0.072, 0.038, 'sine', 0, 'gameplay');
    this.playTone(
      base * 0.72,
      base * 0.55,
      0.085,
      0.03,
      'triangle',
      0.014,
      'gameplay'
    );
    this.playFilteredNoise(
      'highpass',
      3200,
      1800,
      1.5,
      0.055,
      0.032,
      0.001,
      0,
      'gameplay'
    );
  }

  /** Combined Arms: Armor Shred crack (heavily throttled metallic fracture) */
  playArmorShred(): void {
    if (!this.canPlayChannel('gameplay', 'synergy_shred', 160)) return;
    const mult = this.advanceKillChain();
    this.playTone(940 * mult, 310, 0.078, 0.044, 'sawtooth', 0, 'gameplay');
    this.playFilteredNoise(
      'bandpass',
      2350 * mult,
      1100,
      2.0,
      0.048,
      0.036,
      0.001,
      0,
      'gameplay'
    );
  }

  /**
   * Standard zombie death: pitch-escalating kill-chain pop with crisp high-frequency transient
   * layered over a subtle low thump so kills punch cleanly on small phone speakers.
   */
  playEnemyKill(nowMs = performance.now()): void {
    if (!this.canPlayChannel('gameplay', 'kill', 58)) return;
    const mult = this.advanceKillChain(nowMs);
    const jitter = 1 + (Math.random() - 0.5) * 0.06;
    const lowPitch = 240 * mult * jitter;
    const tickPitch = 1480 * mult * jitter;
    this.playTone(lowPitch, 102, 0.036, 0.03, 'sine', 0, 'gameplay');
    this.playTone(tickPitch, 620 * mult, 0.016, 0.024, 'triangle', 0, 'gameplay');
  }

  /** Boss death: distinct deep boom + crisp impact snap + shockwave rumble */
  playBossKill(): void {
    if (!this.canPlayChannel('gameplay', 'bossKill', 200, true)) return;
    this.advanceKillChain();
    this.playTone(124, 28, 0.42, 0.14, 'sine', 0, 'gameplay');
    this.playTone(230, 68, 0.28, 0.078, 'triangle', 0.018, 'gameplay');
    this.playTone(1560, 290, 0.036, 0.055, 'triangle', 0, 'gameplay');
    this.playFilteredNoise(
      'lowpass',
      580,
      75,
      0.75,
      0.36,
      0.11,
      0.004,
      0,
      'gameplay'
    );
  }

  playBaseHit(): void {
    if (!this.canPlayChannel('gameplay', 'baseHit', 140, true)) return;
    this.playTone(150, 52, 0.24, 0.11, 'sawtooth', 0, 'gameplay');
    this.playFilteredNoise(
      'lowpass',
      420,
      95,
      1.0,
      0.16,
      0.06,
      0.002,
      0,
      'gameplay'
    );
  }

  /**
   * Plays `S4` (Boss Incoming Warning) on `stingerBus`, ducks `musicBus` to `0.24` (`160ms` attack),
   * begins equal-power crossfading `musicBus` into the incoming Boss theme (`B1`/`B2`/`B3`) underneath
   * `S4`'s tail, and releases the duck (`900ms`) so the Boss theme surges forward seamlessly.
   */
  playBossWarning(bossMeta?: BossMusicMetadata): void {
    const played = this.playStinger('S4', {
      releaseDuckAfterMs: 2800,
      taperTailAfterMs: 3200,
      taperTailDurationMs: 1400,
    });
    if (bossMeta || isCombatOrBossPool(this.currentProgramPool)) {
      const bossTrack = selectBossTrack(bossMeta ?? {});
      this.pendingBossWarningTier = bossMeta ? bossTrack : null;
      const bossPool: OstProgramPoolId =
        bossTrack === 'B1' ? 'boss_b1' : bossTrack === 'B3' ? 'boss_b3' : 'boss_b2';
      this.setOstProgram(bossPool);
    }
    if (played) return;
    if (!this.canPlayChannel('gameplay', 'bossWarning', 900, true)) return;
    this.playTone(112, 148, 0.24, 0.085, 'sawtooth', 0, 'gameplay');
    this.playTone(74, 98, 0.26, 0.075, 'triangle', 0, 'gameplay');
    this.playTone(112, 148, 0.28, 0.095, 'sawtooth', 0.36, 'gameplay');
    this.playTone(74, 98, 0.30, 0.082, 'triangle', 0.36, 'gameplay');
  }

  /**
   * Plays `S5` (Wave Clear / Tier Escalation) on `stingerBus` with a gentle `0.55` duck (`150ms` attack, `550ms` release).
   * Milestone wave clears use softer scaling (`0.72×`) and a `14s` anti-spam guard so minor waves stay crisp.
   */
  playWaveClearStinger(opts?: {
    isTierEscalation?: boolean;
    isMilestone?: boolean;
  }): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (opts?.isTierEscalation) {
      this.lastS5WaveClearMs = now;
      return this.playStinger('S5', { volumeScale: 1.0 });
    }
    if (opts?.isMilestone) {
      if (now - this.lastS5WaveClearMs < 14000) {
        return false;
      }
      this.lastS5WaveClearMs = now;
      return this.playStinger('S5', {
        volumeScale: 0.72,
        duckOverride: {
          targetDuckGain: 0.62,
          attackMs: 150,
          releaseMs: 520,
        },
      });
    }
    return false;
  }

  playWaveStart(): void {
    if (!this.canPlayChannel('gameplay', 'wave', 180, true)) return;
    this.playTone(360, 540, 0.13, 0.058, 'sine', 0, 'gameplay');
  }

  /**
   * Plays `S2` (High Score / Boss Clear) or `S1` (Standard Victory) on `stingerBus` OVER `musicBus`
   * while ducking (`0.14` / `0.20`) and smoothly crossfading `musicBus` underneath into `M5` (Aftermath).
   */
  playVictory(opts?: { isHighScoreOrBossClear?: boolean }): void {
    const stingerId: OstStingerId = opts?.isHighScoreOrBossClear ? 'S2' : 'S1';
    const played = this.playStinger(stingerId);
    this.setOstProgram('aftermath');
    if (played) return;
    if (!this.enabled || this.muted || this.gameplayVolume <= 0) return;
    const notes = [440, 554, 659, 880];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.18, 0.065, 'triangle', idx * 0.085, 'gameplay');
    });
  }

  /**
   * Plays `S3` (Defeat / Sector Breach) on `stingerBus` OVER `musicBus` while ducking to `0.18`
   * and smoothly crossfading `musicBus` underneath into quiet `M5` (Aftermath).
   */
  playDefeat(): void {
    const played = this.playStinger('S3');
    this.setOstProgram('aftermath');
    if (played) return;
    if (!this.enabled || this.muted || this.gameplayVolume <= 0) return;
    const notes = [330, 277, 220, 165];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 0.92, 0.22, 0.068, 'sawtooth', idx * 0.11, 'gameplay');
    });
  }

  // =========================================================================
  // UI CHANNEL (Main Menu navigation + Armory + Settings + in-match UI clicks)
  // =========================================================================

  /** Crisp short tactical pop/tick for Main Menu tabs, Armory sub-tabs, and Sector arrows */
  playMenuTab(): void {
    if (!this.canPlayChannel('ui', 'menu_tab', 38, true)) return;
    this.playTone(620, 920, 0.022, 0.042, 'triangle', 0, 'ui');
    this.playTone(1750, 1180, 0.012, 0.018, 'sine', 0, 'ui');
  }

  /** Snappy low-fatigue micro-click for Settings toggles, Difficulty pills, and Theme selectors */
  playMenuToggle(active = true): void {
    if (!this.canPlayChannel('ui', 'menu_toggle', 36, true)) return;
    if (active) {
      this.playTone(540, 780, 0.02, 0.036, 'triangle', 0, 'ui');
    } else {
      this.playTone(620, 410, 0.02, 0.032, 'triangle', 0, 'ui');
    }
    this.playFilteredNoise(
      'bandpass',
      2200,
      1400,
      2.4,
      0.012,
      0.018,
      0.001,
      0,
      'ui'
    );
  }

  /** Satisfying rising double-blip confirmation for Armory unlocks and permanent Biomass upgrades */
  playMenuPurchase(): void {
    if (!this.canPlayChannel('ui', 'menu_purchase', 44, true)) return;
    this.playTone(460, 690, 0.04, 0.048, 'triangle', 0, 'ui');
    this.playTone(720, 1080, 0.052, 0.052, 'triangle', 0.036, 'ui');
    this.playTone(180, 110, 0.045, 0.042, 'sine', 0, 'ui');
  }

  /** Heavier low-end tactical lock-in pulse for the DEPLOY mission button */
  playDeployConfirm(): void {
    if (!this.canPlayChannel('ui', 'menu_deploy', 120, true)) return;
    this.playTone(165, 58, 0.135, 0.095, 'sine', 0, 'ui');
    this.playTone(420, 760, 0.068, 0.052, 'triangle', 0.015, 'ui');
    this.playFilteredNoise(
      'bandpass',
      1250,
      460,
      1.6,
      0.055,
      0.038,
      0.002,
      0,
      'ui'
    );
  }

  /** Soft muted mechanical click for modal open, close, back, and pause actions */
  playMenuModal(opening = true): void {
    if (!this.canPlayChannel('ui', 'menu_modal', 42, true)) return;
    if (opening) {
      this.playTone(340, 510, 0.03, 0.034, 'sine', 0, 'ui');
    } else {
      this.playTone(440, 260, 0.03, 0.032, 'sine', 0, 'ui');
    }
  }

  /** Crisp tactical mechanical click for selecting towers or entering placement */
  playSelect(): void {
    if (!this.canPlayChannel('ui', 'select', 42, true)) return;
    this.playTone(720, 980, 0.024, 0.034, 'triangle', 0, 'ui');
    this.playTone(2200, 1400, 0.014, 0.018, 'sine', 0, 'ui');
  }

  /** Short crisp click-lock for tower placement / retarget confirmation */
  playBuild(): void {
    if (!this.canPlayChannel('ui', 'build', 48, true)) return;
    this.playTone(460, 780, 0.048, 0.052, 'triangle', 0, 'ui');
    this.playTone(1850, 1120, 0.018, 0.028, 'sine', 0, 'ui');
  }

  /** Soft upward mechanical micro-chirp when tapping an upgrade track to preview (Stage 1) */
  playUpgradePreview(): void {
    if (!this.canPlayChannel('ui', 'upgrade_preview', 44, true)) return;
    this.playTone(540, 820, 0.044, 0.034, 'sine', 0, 'ui');
    this.playTone(1280, 1520, 0.024, 0.016, 'triangle', 0.012, 'ui');
  }

  /** Heavier low mechanical clunk / lock-in tone for confirming an upgrade (Stage 2) */
  playUpgrade(): void {
    if (!this.canPlayChannel('ui', 'upgrade', 50, true)) return;
    this.playTone(172, 68, 0.095, 0.088, 'triangle', 0, 'ui');
    this.playTone(640, 920, 0.055, 0.048, 'triangle', 0.028, 'ui');
    this.playFilteredNoise(
      'bandpass',
      1100,
      420,
      1.8,
      0.042,
      0.036,
      0.001,
      0.008,
      'ui'
    );
  }

  playSell(): void {
    if (!this.canPlayChannel('ui', 'sell', 55, true)) return;
    this.playTone(540, 270, 0.085, 0.05, 'triangle', 0, 'ui');
  }

  /** Subtle warning blip for invalid placement or minRange violation */
  playError(): void {
    if (!this.canPlayChannel('ui', 'err', 130, true)) return;
    this.playTone(230, 155, 0.09, 0.065, 'sawtooth', 0, 'ui');
  }

  /**
   * Reusable one-shot SFX player routed strictly through the SFX/Gameplay volume bus
   * (independent of Music Volume). Ready for future external Loot Box / reward MP3 assets.
   * Fails gracefully in headless Node or on load errors.
   */
  playSfx(
    src: string,
    options?: { volume?: number; channel?: 'gameplay' | 'ui' }
  ): boolean {
    const channel = options?.channel ?? 'gameplay';
    const baseVol = channel === 'ui' ? this.uiVolume : this.gameplayVolume;
    if (this.muted || baseVol <= 0 || !src) return false;
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      return false;
    }
    try {
      const scale = Math.max(0, Math.min(1, options?.volume ?? 1));
      const el = new Audio(src);
      el.loop = false;
      el.volume = Math.max(0, Math.min(1, baseVol * scale));
      const playRes = el.play();
      if (playRes && typeof playRes.catch === 'function') {
        playRes.catch(() => {
          // Ignore autoplay/decode rejections gracefully
        });
      }
      return true;
    } catch {
      return false;
    }
  }

  // =========================================================================
  // BLACK MARKET SUPPLY CRATE AUDIO PIPELINE (v0.16.0-alpha)
  // =========================================================================

  private getEffectiveCrateSfxVolume(scale: number, gainFactor = 1): number {
    if (this.muted) return 0;
    const base = Math.max(this.uiVolume, this.gameplayVolume);
    if (base <= 0) return 0;
    return Math.max(0, Math.min(1, base * scale * gainFactor));
  }

  private syncActiveCrateClipVolumes(): void {
    for (const clip of this.activeCrateClips) {
      try {
        clip.el.volume = this.getEffectiveCrateSfxVolume(clip.volumeScale, clip.gainFactor);
      } catch {
        // Ignore read-only volume environments
      }
    }
  }

  setCrateAudioDucking(ducked: boolean): void {
    if (ducked) {
      this.acquireMusicDuck('crate_roulette');
    } else {
      this.releaseMusicDuck('crate_roulette');
    }
  }

  preloadCrateClip(src: string): void {
    if (!src || this.preloadedCratePool.has(src)) return;
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    try {
      const el = new Audio(src);
      el.preload = 'auto';
      el.load();
      this.preloadedCratePool.set(src, el);
    } catch {
      // Ignore environments without HTMLAudioElement preload
    }
  }

  playCrateClip(
    src: string,
    opts?: {
      loop?: boolean;
      volumeScale?: number;
      fadeInMs?: number;
      fadeOutAfterMs?: number;
      fadeOutMs?: number;
      startOffsetMs?: number;
    }
  ): CrateAudioHandle | null {
    if (!src) return null;
    // Cancel any previous crate audio / roulette bed immediately so voices never overlap
    this.stopAllCrateAudio(0);

    const scale = Math.max(0, Math.min(1, opts?.volumeScale ?? 0.92));
    if (this.muted || Math.max(this.uiVolume, this.gameplayVolume) <= 0) {
      return null;
    }
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      return null;
    }
    try {
      const preloaded = this.preloadedCratePool.get(src);
      if (preloaded) {
        this.preloadedCratePool.delete(src);
      }
      const el = preloaded ?? new Audio(src);
      const startSec = Math.max(0, (opts?.startOffsetMs ?? 0) / 1000);
      try {
        el.currentTime = startSec;
      } catch {
        // ignore
      }
      el.loop = Boolean(opts?.loop);
      const fadeInMs = Math.max(0, opts?.fadeInMs ?? 0);
      const initialGain = fadeInMs > 0 ? 0.01 : 1;
      el.volume = this.getEffectiveCrateSfxVolume(scale, initialGain);

      const clip = {
        el,
        volumeScale: scale,
        gainFactor: initialGain,
        fadeInIntervalId: null as ReturnType<typeof setInterval> | null,
        fadeTimerId: null as ReturnType<typeof setTimeout> | null,
        fadeIntervalId: null as ReturnType<typeof setInterval> | null,
      };
      const cleanup = (releaseMedia = false) => {
        if (clip.fadeInIntervalId !== null) {
          clearInterval(clip.fadeInIntervalId);
          clip.fadeInIntervalId = null;
        }
        if (clip.fadeTimerId !== null) {
          clearTimeout(clip.fadeTimerId);
          clip.fadeTimerId = null;
        }
        if (clip.fadeIntervalId !== null) {
          clearInterval(clip.fadeIntervalId);
          clip.fadeIntervalId = null;
        }
        const idx = this.activeCrateClips.indexOf(clip);
        if (idx !== -1) this.activeCrateClips.splice(idx, 1);
        if (releaseMedia) {
          this.releaseCrateAudioElement(clip.el);
          if (this.activeCrateClips.length === 0 && !this.activeRouletteBedStop) {
            this.clearMediaSessionState();
          }
        }
      };

      const onNaturalEnd = () => cleanup(true);
      el.addEventListener('ended', onNaturalEnd, { once: true });
      el.addEventListener('error', onNaturalEnd, { once: true });
      this.activeCrateClips.push(clip);

      // Smooth fade-in (120–200ms) for rarity reveal stingers
      if (fadeInMs > 0) {
        const steps = 8;
        const stepMs = Math.max(12, Math.floor(fadeInMs / steps));
        let cur = 0;
        clip.fadeInIntervalId = setInterval(() => {
          cur++;
          clip.gainFactor = Math.min(1, cur / steps);
          try {
            clip.el.volume = this.getEffectiveCrateSfxVolume(clip.volumeScale, clip.gainFactor);
          } catch {
            // ignore
          }
          if (cur >= steps && clip.fadeInIntervalId !== null) {
            clearInterval(clip.fadeInIntervalId);
            clip.fadeInIntervalId = null;
          }
        }, stepMs);
      }

      const fadeOutAfterMs = opts?.fadeOutAfterMs;
      const fadeOutMs = Math.max(40, opts?.fadeOutMs ?? 130);
      if (typeof fadeOutAfterMs === 'number' && fadeOutAfterMs >= 0) {
        const startFadeDelay = Math.max(0, fadeOutAfterMs - fadeOutMs);
        clip.fadeTimerId = setTimeout(() => {
          if (clip.fadeInIntervalId !== null) {
            clearInterval(clip.fadeInIntervalId);
            clip.fadeInIntervalId = null;
          }
          const startGain = clip.gainFactor;
          const steps = 6;
          const stepMs = Math.max(12, Math.floor(fadeOutMs / steps));
          let currentStep = 0;
          clip.fadeIntervalId = setInterval(() => {
            currentStep++;
            clip.gainFactor = Math.max(0, startGain * (1 - currentStep / steps));
            try {
              clip.el.volume = this.getEffectiveCrateSfxVolume(clip.volumeScale, clip.gainFactor);
            } catch {
              // ignore
            }
            if (currentStep >= steps) {
              try {
                clip.el.pause();
              } catch {
                // ignore
              }
              cleanup();
            }
          }, stepMs);
        }, startFadeDelay);
      }

      const playRes = el.play();
      if (playRes && typeof playRes.catch === 'function') {
        playRes.catch(() => {
          cleanup();
        });
      }

      const stopSingle = (stopFadeMs = 80) => {
        if (clip.fadeInIntervalId !== null) {
          clearInterval(clip.fadeInIntervalId);
          clip.fadeInIntervalId = null;
        }
        if (clip.fadeTimerId !== null) {
          clearTimeout(clip.fadeTimerId);
          clip.fadeTimerId = null;
        }
        if (clip.fadeIntervalId !== null) {
          clearInterval(clip.fadeIntervalId);
          clip.fadeIntervalId = null;
        }
        if (stopFadeMs <= 0 || clip.el.paused) {
          this.releaseCrateAudioElement(clip.el);
          cleanup();
          return;
        }
        const startFactor = clip.gainFactor;
        const steps = 4;
        const stepMs = Math.max(12, Math.floor(stopFadeMs / steps));
        let s = 0;
        clip.fadeIntervalId = setInterval(() => {
          s++;
          clip.gainFactor = Math.max(0, startFactor * (1 - s / steps));
          try {
            clip.el.volume = this.getEffectiveCrateSfxVolume(clip.volumeScale, clip.gainFactor);
          } catch {
            // ignore
          }
          if (s >= steps) {
            this.releaseCrateAudioElement(clip.el);
            cleanup();
          }
        }, stepMs);
      };

      return {
        getCurrentTimeMs: () => {
          try {
            return Number.isFinite(el.currentTime) ? el.currentTime * 1000 : 0;
          } catch {
            return 0;
          }
        },
        isPlaying: () => {
          try {
            return !el.paused && !el.ended && el.readyState >= 2;
          } catch {
            return false;
          }
        },
        isEnded: () => {
          try {
            return el.ended;
          } catch {
            return true;
          }
        },
        stop: stopSingle,
      };
    } catch {
      return null;
    }
  }

  /**
   * Resets `navigator.mediaSession` playbackState & metadata so mobile browsers (Android Chrome)
   * immediately drop any lingering `Swarmfront` media notification card after crate audio stops.
   */
  clearMediaSessionState(): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const ms = navigator.mediaSession;
      if (!ms) return;
      ms.metadata = null;
      ms.playbackState = 'none';
      for (const action of [
        'play',
        'pause',
        'stop',
        'seekbackward',
        'seekforward',
        'previoustrack',
        'nexttrack',
      ] as const) {
        try {
          ms.setActionHandler(action, null);
        } catch {
          // Ignore unsupported media session actions
        }
      }
    } catch {
      // Ignore restricted browser environments
    }
  }

  private releaseCrateAudioElement(el: HTMLAudioElement): void {
    try {
      el.pause();
      el.currentTime = 0;
      el.playbackRate = 1;
      el.src = '';
      el.removeAttribute('src');
      el.load();
    } catch {
      // ignore read-only / headless media errors
    }
  }

  private releasePreloadedCratePool(): void {
    this.preloadedCratePool.forEach((el) => {
      this.releaseCrateAudioElement(el);
    });
    this.preloadedCratePool.clear();
  }

  stopAllCrateAudio(fadeMs = 80): void {
    if (fadeMs <= 0) {
      // Immediately execute and clear any in-flight fade-out killers so voices never stack
      const killers = Array.from(this.pendingCrateStopKillers);
      this.pendingCrateStopKillers.clear();
      for (const kill of killers) {
        kill();
      }
      this.releasePreloadedCratePool();
    }
    if (this.activeRouletteBedStop) {
      const stopBed = this.activeRouletteBedStop;
      this.activeRouletteBedStop = null;
      stopBed(fadeMs);
    }
    const clips = [...this.activeCrateClips];
    this.activeCrateClips = [];
    for (const clip of clips) {
      if (clip.fadeInIntervalId !== null) {
        clearInterval(clip.fadeInIntervalId);
        clip.fadeInIntervalId = null;
      }
      if (clip.fadeTimerId !== null) {
        clearTimeout(clip.fadeTimerId);
        clip.fadeTimerId = null;
      }
      if (clip.fadeIntervalId !== null) {
        clearInterval(clip.fadeIntervalId);
        clip.fadeIntervalId = null;
      }
      if (fadeMs <= 0 || clip.el.paused) {
        this.releaseCrateAudioElement(clip.el);
        continue;
      }
      const startFactor = clip.gainFactor;
      const steps = 4;
      const stepMs = Math.max(12, Math.floor(fadeMs / steps));
      let s = 0;
      let iv: ReturnType<typeof setInterval> | null = null;
      const forceKill = () => {
        if (iv !== null) {
          clearInterval(iv);
          iv = null;
        }
        this.pendingCrateStopKillers.delete(forceKill);
        this.releaseCrateAudioElement(clip.el);
      };
      this.pendingCrateStopKillers.add(forceKill);
      iv = setInterval(() => {
        s++;
        const nextFactor = Math.max(0, startFactor * (1 - s / steps));
        try {
          clip.el.volume = this.getEffectiveCrateSfxVolume(clip.volumeScale, nextFactor);
        } catch {
          // ignore
        }
        if (s >= steps) {
          forceKill();
          if (this.activeCrateClips.length === 0 && !this.activeRouletteBedStop) {
            this.clearMediaSessionState();
          }
        }
      }, stepMs);
    }

    if (fadeMs <= 0) {
      this.clearMediaSessionState();
    }
  }

  /**
   * Asynchronously fetches & decodes `crate_roulette.mp3` into a single Web Audio `AudioBuffer`
   * (zero secondary tick slices or synthetic click layers).
   */
  preloadRouletteReelBuffer(src = '/audio/crate_roulette.mp3'): void {
    if (!src || this.rouletteDecodedBuffer || this.rouletteDecodePromise) return;
    if (
      typeof window === 'undefined' ||
      typeof window.fetch !== 'function'
    ) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || typeof ctx.decodeAudioData !== 'function') return;

    this.rouletteDecodePromise = window
      .fetch(src)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('roulette fetch failed'))))
      .then((buf) => ctx.decodeAudioData(buf.slice(0)))
      .then((decoded) => {
        this.rouletteDecodedBuffer = decoded;
      })
      .catch(() => {
        // Graceful fallback to single HTMLAudioElement on restricted mobile/file contexts
      })
      .finally(() => {
        this.rouletteDecodePromise = null;
      });
  }

  /**
   * Plays `public/audio/crate_roulette.mp3` as the SINGLE non-looping audio voice with gentle
   * varispeed deceleration (`1.00x -> 0.66x`, hard floor `0.60x`, `preservesPitch = false`),
   * smooth `90 ms` spin-start fade-in, smooth `520 ms` tail fade-out, and click-free `80 ms` skip ramp.
   */
  startDeceleratingRouletteBed(
    src = '/audio/crate_roulette.mp3',
    initialRate = 1.0,
    volumeScale = 0.78,
    fadeInMs = 90
  ): RouletteReelAudioHandle | null {
    // Hard-cancel all previous crate audio sources and pending fade timers before starting (strict 1-voice invariant)
    this.stopAllCrateAudio(0);

    if (this.muted || Math.max(this.uiVolume, this.gameplayVolume) <= 0) {
      return null;
    }
    const clampRate = (r: number) =>
      Number.isFinite(r) ? Math.max(0.6, Math.min(1.15, r)) : 1;
    const clampEnv = (g: number) =>
      Number.isFinite(g) ? Math.max(0, Math.min(1, g)) : 1;
    let currentRate = clampRate(initialRate);
    let currentEnvelope = 0;
    const safeFadeInSec = Math.max(0.03, Math.min(0.25, fadeInMs / 1000));

    const ctx = this.ensureContext();
    const targetBus = this.uiGain ?? this.gameplayGain;

    if (ctx && targetBus && this.rouletteDecodedBuffer) {
      try {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const bufferDurMs = Math.max(1000, this.rouletteDecodedBuffer.duration * 1000);
        const source = ctx.createBufferSource();
        source.buffer = this.rouletteDecodedBuffer;
        source.loop = false;
        source.playbackRate.setValueAtTime(currentRate, ctx.currentTime);

        const bedGain = ctx.createGain();
        const peakGain = Math.max(0.001, Math.min(1, volumeScale * 0.74));
        const startCtxSec = ctx.currentTime;
        // Smooth 90ms spin-start fade-in from near-silence to peakGain (zero attack pop)
        bedGain.gain.setValueAtTime(0.0001, startCtxSec);
        bedGain.gain.linearRampToValueAtTime(peakGain, startCtxSec + safeFadeInSec);
        currentEnvelope = 1;

        source.connect(bedGain);
        bedGain.connect(targetBus);
        source.start(0);

        let audioCursorMs = 0;
        let lastCtxSec = startCtxSec;
        const advanceCursor = () => {
          const nowSec = ctx.currentTime;
          const dtSec = Math.max(0, nowSec - lastCtxSec);
          lastCtxSec = nowSec;
          audioCursorMs = Math.min(bufferDurMs, audioCursorMs + dtSec * 1000 * currentRate);
          return audioCursorMs;
        };

        let stopped = false;
        let disconnectTimer: ReturnType<typeof setTimeout> | null = null;
        const disconnectNodes = () => {
          if (disconnectTimer !== null) {
            clearTimeout(disconnectTimer);
            disconnectTimer = null;
          }
          this.pendingCrateStopKillers.delete(forceKillWebBed);
          try {
            source.disconnect();
          } catch {
            // ignore
          }
          try {
            bedGain.disconnect();
          } catch {
            // ignore
          }
          if (this.activeCrateClips.length === 0 && !this.activeRouletteBedStop) {
            this.clearMediaSessionState();
          }
        };

        const forceKillWebBed = () => {
          try {
            source.stop();
          } catch {
            // ignore
          }
          disconnectNodes();
        };

        source.onended = () => {
          stopped = true;
          if (this.activeRouletteBedStop === stopWebAudioBed) {
            this.activeRouletteBedStop = null;
          }
          disconnectNodes();
        };

        const stopWebAudioBed = (fadeMs = 80) => {
          if (stopped) return;
          stopped = true;
          if (this.activeRouletteBedStop === stopWebAudioBed) {
            this.activeRouletteBedStop = null;
          }
          if (fadeMs <= 0) {
            forceKillWebBed();
            return;
          }
          this.pendingCrateStopKillers.add(forceKillWebBed);
          try {
            const now = ctx.currentTime;
            const durSec = Math.max(0.015, fadeMs / 1000);
            bedGain.gain.cancelScheduledValues(now);
            bedGain.gain.setValueAtTime(Math.max(0.0001, bedGain.gain.value), now);
            bedGain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
            source.stop(now + durSec + 0.01);
            disconnectTimer = setTimeout(disconnectNodes, fadeMs + 30);
          } catch {
            forceKillWebBed();
          }
        };

        this.activeRouletteBedStop = stopWebAudioBed;

        return {
          setPlaybackRate: (rate: number) => {
            if (stopped) return;
            advanceCursor();
            const nextRate = clampRate(rate);
            if (Math.abs(nextRate - currentRate) < 0.001) return;
            currentRate = nextRate;
            try {
              // 32ms exponential time-constant prevents zipper noise on frame-by-frame deceleration
              source.playbackRate.setTargetAtTime(currentRate, ctx.currentTime, 0.032);
            } catch {
              // ignore
            }
          },
          getPlaybackRate: () => currentRate,
          setGainEnvelope: (envelope01: number) => {
            if (stopped) return;
            const nextEnv = clampEnv(envelope01);
            currentEnvelope = nextEnv;
            // Let the scheduled 90ms linear spin-start fade-in run undisturbed until tail fade begins
            const now = ctx.currentTime;
            if (now - startCtxSec < safeFadeInSec && nextEnv >= 0.98) {
              return;
            }
            try {
              const targetGain = Math.max(0.0001, peakGain * nextEnv);
              bedGain.gain.setTargetAtTime(targetGain, now, 0.02);
            } catch {
              // ignore
            }
          },
          getGainEnvelope: () => currentEnvelope,
          getCurrentAudioTimeMs: () => (stopped ? audioCursorMs : advanceCursor()),
          isUsingWebAudioBuffer: () => true,
          stop: stopWebAudioBed,
        };
      } catch {
        // Fall through to single HTMLAudioElement fallback
      }
    }

    this.preloadRouletteReelBuffer(src);
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      return null;
    }

    try {
      const el = new Audio(src);
      el.loop = false;
      // Disable phase-vocoder pitch stretching so percussive ticks stay razor-sharp during 1.0x -> 0.66x slowdown
      const pitchAware = el as HTMLAudioElement & {
        preservesPitch?: boolean;
        mozPreservesPitch?: boolean;
        webkitPreservesPitch?: boolean;
      };
      pitchAware.preservesPitch = false;
      pitchAware.mozPreservesPitch = false;
      pitchAware.webkitPreservesPitch = false;
      el.playbackRate = currentRate;
      currentEnvelope = 0;
      el.volume = 0;

      const playRes = el.play();
      if (playRes && typeof playRes.catch === 'function') {
        playRes.catch(() => {});
      }

      let stopped = false;
      let fadeIv: ReturnType<typeof setInterval> | null = null;
      const forceKillHtmlBed = () => {
        if (fadeIv !== null) {
          clearInterval(fadeIv);
          fadeIv = null;
        }
        this.pendingCrateStopKillers.delete(forceKillHtmlBed);
        this.releaseCrateAudioElement(el);
        this.clearMediaSessionState();
      };

      el.addEventListener(
        'ended',
        () => {
          stopped = true;
          if (this.activeRouletteBedStop === stopHtmlBed) {
            this.activeRouletteBedStop = null;
          }
          forceKillHtmlBed();
        },
        { once: true }
      );

      const stopHtmlBed = (fadeMs = 80) => {
        if (stopped) return;
        stopped = true;
        if (this.activeRouletteBedStop === stopHtmlBed) {
          this.activeRouletteBedStop = null;
        }
        if (fadeMs <= 0 || el.paused) {
          forceKillHtmlBed();
          return;
        }
        this.pendingCrateStopKillers.add(forceKillHtmlBed);
        const startEnv = Math.max(0.02, currentEnvelope);
        const steps = 5;
        const stepMs = Math.max(12, Math.floor(fadeMs / steps));
        let s = 0;
        fadeIv = setInterval(() => {
          s++;
          try {
            el.volume = this.getEffectiveCrateSfxVolume(
              volumeScale * 0.9,
              Math.max(0, startEnv * (1 - s / steps))
            );
          } catch {
            // ignore
          }
          if (s >= steps) {
            forceKillHtmlBed();
          }
        }, stepMs);
      };

      this.activeRouletteBedStop = stopHtmlBed;

      return {
        setPlaybackRate: (rate: number) => {
          if (stopped) return;
          const nextRate = clampRate(rate);
          if (Math.abs(nextRate - currentRate) < 0.001) return;
          currentRate = nextRate;
          try {
            el.playbackRate = currentRate;
          } catch {
            // ignore
          }
        },
        getPlaybackRate: () => currentRate,
        setGainEnvelope: (envelope01: number) => {
          if (stopped) return;
          currentEnvelope = clampEnv(envelope01);
          try {
            el.volume = this.getEffectiveCrateSfxVolume(
              volumeScale * 0.9,
              currentEnvelope
            );
          } catch {
            // ignore
          }
        },
        getGainEnvelope: () => currentEnvelope,
        getCurrentAudioTimeMs: () => {
          try {
            return Number.isFinite(el.currentTime) ? el.currentTime * 1000 : 0;
          } catch {
            return 0;
          }
        },
        isUsingWebAudioBuffer: () => false,
        stop: stopHtmlBed,
      };
    } catch {
      return null;
    }
  }

  /**
   * Escalating crystalline harmonic chime (`C5 -> E5 -> G5 -> B5 -> C6`) as each earned Star
   * arcs into the Victory panel Star counter pill.
   */
  playVictoryStarChime(starIndex = 0): void {
    if (!this.canPlayChannel('ui', 'victory_star_chime', 55, true)) return;
    const scaleHz = [523.25, 659.25, 783.99, 987.77, 1046.5];
    const idx = Math.max(0, Math.min(scaleHz.length - 1, Math.floor(starIndex)));
    const freq = scaleHz[idx];
    this.playTone(freq, freq * 1.008, 0.22, 0.056, 'sine', 0, 'ui');
    this.playTone(freq * 2, freq * 2.02, 0.14, 0.024, 'triangle', 0.012, 'ui');
  }

  /** Crisp emerald lock-in chime (`D5 -> A5`) when Victory Biomass finishes popping into the balance pill. */
  playVictoryBiomassLockChime(): void {
    if (!this.canPlayChannel('ui', 'victory_bio_lock', 90, true)) return;
    this.playTone(587.33, 592, 0.11, 0.046, 'triangle', 0, 'ui');
    this.playTone(880.0, 888, 0.19, 0.052, 'sine', 0.055, 'ui');
  }

  /**
   * Celebratory High Score accent:
   * - When `S2` / `S1` is actively playing on `stingerBus`, emits a single subtle crystalline shimmer
   *   so the synthesized harmony never clashes with the authored OST fanfare.
   * - When music/stingers are muted or unavailable, plays the full golden major-9th chord (`C5 - E5 - G5 - D6`).
   */
  playVictoryHighScoreChord(): void {
    if (!this.canPlayChannel('ui', 'victory_highscore_chord', 250, true)) return;
    if (this.isStingerActive('S2') || this.isStingerActive('S1')) {
      this.playTone(1046.5, 1054, 0.16, 0.016, 'sine', 0, 'ui');
      return;
    }
    this.playTone(523.25, 525, 0.28, 0.042, 'sine', 0, 'ui');
    this.playTone(659.25, 661, 0.28, 0.038, 'sine', 0.038, 'ui');
    this.playTone(783.99, 786, 0.3, 0.038, 'triangle', 0.076, 'ui');
    this.playTone(1174.66, 1180, 0.36, 0.042, 'sine', 0.115, 'ui');
  }

  /**
   * Pitch-escalating procedural Web Audio pop for Biomass salvage orbs landing in the balance counter.
   * Clamped strictly (<= 0.05 gain, 28ms min spacing, <= 1480Hz) so overlapping hits never clip.
   */
  playSalvageOrbPop(orbIndex: number, _totalOrbs?: number): void {
    if (!this.canPlayChannel('ui', 'salvage_orb_pop', 28, true)) return;
    const baseHz = 440;
    const clampedIdx = Math.max(0, Math.min(16, Math.floor(orbIndex)));
    const freq = Math.min(1480, baseHz * Math.pow(1.068, clampedIdx));
    this.playTone(freq, freq * 1.24, 0.052, 0.044, 'triangle', 0, 'ui');
    this.playTone(freq * 1.5, freq * 1.85, 0.028, 0.02, 'sine', 0.008, 'ui');
  }

  /** Crisp hydraulic seal-break snap + sub thump on frame 0 of the roulette -> rarity music switch. */
  playCrateSealSnap(tierRank = 1): void {
    if (!this.canPlayChannel('ui', 'crate_seal_snap', 60, true)) return;
    const rank = Math.max(1, Math.min(5, tierRank));
    const subGain = 0.052 + rank * 0.007;
    this.playTone(138, 44, 0.13, subGain, 'sine', 0, 'ui');
    this.playTone(1680 + rank * 110, 340, 0.045, 0.042, 'triangle', 0, 'ui');
    this.playTone(920, 480, 0.032, 0.028, 'square', 0.008, 'ui');
  }

  /** Metallic clamp / corner-bolt shear ping during pressurized build-up (35%, 60%, 85%). */
  playCrateBoltShear(stageIndex = 1): void {
    if (!this.canPlayChannel('ui', 'crate_bolt_shear', 90, true)) return;
    const step = Math.max(1, Math.min(3, stageIndex));
    const base = 1320 + step * 210;
    this.playTone(base, base * 0.54, 0.055, 0.034, 'triangle', 0, 'ui');
    this.playTone(base * 1.45, base * 1.15, 0.038, 0.02, 'sine', 0.006, 'ui');
  }

  /** Heavy damped brushed-steel slab floor impact thud on first ballistic bounce. */
  playCrateFloorBounce(intensity = 1): void {
    if (!this.canPlayChannel('ui', 'crate_floor_bounce', 90, true)) return;
    const scale = Math.max(0.5, Math.min(1.25, intensity));
    this.playTone(112 * scale, 38, 0.14, 0.05 * scale, 'sine', 0, 'ui');
    this.playTone(420, 175, 0.048, 0.026 * scale, 'triangle', 0.006, 'ui');
  }
}

let sharedAudioInstance: TacticalAudio | null = null;

export function getSharedAudio(): TacticalAudio {
  if (!sharedAudioInstance) {
    sharedAudioInstance = new TacticalAudio();
  }
  return sharedAudioInstance;
}
