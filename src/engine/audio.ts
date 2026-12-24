/**
 * Zero-asset procedural Web Audio API combat & UI synthesizer (`v0.9.7-alpha`).
 *
 * - Routes audio through 3 distinct Web Audio GainNode buses feeding a shared
 *   master mute gate and dynamics compressor:
 *     1. Gameplay Volume (`0..1`, default `0.80`): weapons, kills, synergies, bosses, leaks.
 *     2. UI Volume (`0..1`, default `0.70`): menu nav pops, toggles, Armory buys, upgrade clicks.
 *     3. Music Volume (`0..1`, default `0.50`): reserved bus ready for future tracks.
 * - Safely unlocks/resumes AudioContext on the very first pointer/touch/key gesture
 *   anywhere on the Main Menu or inside a match.
 * - Gameplay combat cues only fire while in an active match (`enabled === true`);
 *   UI cues remain responsive across both the Main Menu and matches.
 * - Caps concurrent voices and enforces per-channel cooldown throttling so 500+ swarms
 *   and 5x speed never clip or distort.
 */

export const AUDIO_MUTE_STORAGE_KEY = 'swarmfront_td_muted_v1';
export const MAX_CONCURRENT_VOICES = 10;

export const DEFAULT_GAMEPLAY_VOLUME = 0.8;
export const DEFAULT_UI_VOLUME = 0.7;
export const DEFAULT_MUSIC_VOLUME = 0.5;

/** Rapid kill / combo chain escalation window & cap (v0.9.6-alpha). */
export const KILL_CHAIN_WINDOW_MS = 450;
export const KILL_CHAIN_PITCH_STEP = 0.025;
export const KILL_CHAIN_MAX_MULT = 1.35;

export type AudioChannel = 'gameplay' | 'ui' | 'music';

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

export class TacticalAudio {
  private ctx: AudioContext | null = null;
  private masterMuteGain: GainNode | null = null;
  private gameplayGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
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

  constructor(
    initialMuted?: boolean,
    initialGameplayVolume = DEFAULT_GAMEPLAY_VOLUME,
    initialUiVolume = DEFAULT_UI_VOLUME,
    initialMusicVolume = DEFAULT_MUSIC_VOLUME
  ) {
    this.muted =
      typeof initialMuted === 'boolean' ? initialMuted : loadMutedPreference();
    this.gameplayVolume = clampVolume(
      initialGameplayVolume,
      DEFAULT_GAMEPLAY_VOLUME
    );
    this.uiVolume = clampVolume(initialUiVolume, DEFAULT_UI_VOLUME);
    this.musicVolume = clampVolume(initialMusicVolume, DEFAULT_MUSIC_VOLUME);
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

  private syncAllBusGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterMuteGain) {
      this.masterMuteGain.gain.setValueAtTime(
        this.getEffectiveMasterGate(),
        now
      );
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
      this.musicGain.gain.setValueAtTime(this.getEffectiveMusicGain(), now);
    }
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
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = clampVolume(volume, DEFAULT_MUSIC_VOLUME);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setValueAtTime(
        this.getEffectiveMusicGain(),
        this.ctx.currentTime
      );
    }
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

  /**
   * Advances the pitch-escalating kill chain inside the ~0.45s window and returns
   * the clamped multiplier (1.00x .. 1.35x). Resets cleanly after a pause.
   */
  advanceKillChain(nowMs = performance.now()): number {
    if (nowMs - this.lastKillChainMs <= KILL_CHAIN_WINDOW_MS) {
      this.killChainCount = Math.min(20, this.killChainCount + 1);
    } else {
      this.killChainCount = 0;
    }
    this.lastKillChainMs = nowMs;
    return computeKillChainPitchMult(this.killChainCount);
  }

  /**
   * Enables or disables match-only Gameplay combat audio.
   * Disabling gameplay resets the kill chain without tearing down UI audio on the Main Menu.
   */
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
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Safely unlocks/resumes the shared AudioContext on the very first pointer,
   * touch, or keyboard gesture anywhere on the Main Menu or inside a match.
   */
  unlockFromGesture(): void {
    if (this.muted) return;
    if (this.gameplayVolume <= 0 && this.uiVolume <= 0) return;
    this.ensureContext();
  }

  private getChannelGain(channel: AudioChannel): GainNode | null {
    if (channel === 'ui') return this.uiGain;
    if (channel === 'music') return this.musicGain;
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

        const gameplayBus = ctx.createGain();
        gameplayBus.gain.setValueAtTime(
          this.getEffectiveGameplayGain(),
          ctx.currentTime
        );
        gameplayBus.connect(masterMute);

        const uiBus = ctx.createGain();
        uiBus.gain.setValueAtTime(this.getEffectiveUiGain(), ctx.currentTime);
        uiBus.connect(masterMute);

        const musicBus = ctx.createGain();
        musicBus.gain.setValueAtTime(
          this.getEffectiveMusicGain(),
          ctx.currentTime
        );
        musicBus.connect(masterMute);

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
        this.gameplayGain = gameplayBus;
        this.uiGain = uiBus;
        this.musicGain = musicBus;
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
    } else if (channel === 'music') {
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

  /** Procedural two-pulse low tactical horn played ~2s before a Boss spawns */
  playBossWarning(): void {
    if (!this.canPlayChannel('gameplay', 'bossWarning', 900, true)) return;
    this.playTone(112, 148, 0.24, 0.085, 'sawtooth', 0, 'gameplay');
    this.playTone(74, 98, 0.26, 0.075, 'triangle', 0, 'gameplay');
    this.playTone(112, 148, 0.28, 0.095, 'sawtooth', 0.36, 'gameplay');
    this.playTone(74, 98, 0.30, 0.082, 'triangle', 0.36, 'gameplay');
  }

  playWaveStart(): void {
    if (!this.canPlayChannel('gameplay', 'wave', 180, true)) return;
    this.playTone(360, 540, 0.13, 0.058, 'sine', 0, 'gameplay');
  }

  playVictory(): void {
    if (!this.enabled || this.muted || this.gameplayVolume <= 0) return;
    const notes = [440, 554, 659, 880];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.18, 0.065, 'triangle', idx * 0.085, 'gameplay');
    });
  }

  playDefeat(): void {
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
}

let sharedAudioInstance: TacticalAudio | null = null;

export function getSharedAudio(): TacticalAudio {
  if (!sharedAudioInstance) {
    sharedAudioInstance = new TacticalAudio();
  }
  return sharedAudioInstance;
}
