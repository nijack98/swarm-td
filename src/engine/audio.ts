/**
 * Zero-asset procedural Web Audio API combat & UI synthesizer.
 *
 * - Strictly silent and never creates an AudioContext while in the Main Menu (`enabled === false`).
 * - Lazily unlocks/resumes AudioContext on the first real user gesture inside a match.
 * - Caps concurrent voices and enforces per-channel cooldown throttling (40–140ms) plus
 *   master soft compression so 500+ swarms and 5x speed never clip or distort.
 * - Persists `isMuted` safely in localStorage.
 */

export const AUDIO_MUTE_STORAGE_KEY = 'swarmfront_td_muted_v1';
export const MAX_CONCURRENT_VOICES = 10;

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
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean;
  private enabled = false;
  private activeVoices = 0;
  private lastPlayed: Record<string, number> = {};

  constructor(initialMuted?: boolean) {
    this.muted =
      typeof initialMuted === 'boolean' ? initialMuted : loadMutedPreference();
  }

  isMuted(): boolean {
    return this.muted;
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

  setEnabled(enabled: boolean): void {
    this.enabled = Boolean(enabled);
    if (!this.enabled && this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  setMuted(muted: boolean): void {
    this.muted = Boolean(muted);
    persistMutedPreference(this.muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(
        this.muted ? 0 : 0.78,
        this.ctx.currentTime
      );
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Lazily unlocks/resumes AudioContext on a genuine user gesture inside an active match.
   * No-op while in the Main Menu (`enabled === false`) or muted.
   */
  unlockFromGesture(): void {
    if (!this.enabled || this.muted) return;
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || this.muted || typeof window === 'undefined') {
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
        const master = ctx.createGain();
        master.gain.setValueAtTime(this.muted ? 0 : 0.78, ctx.currentTime);

        if (typeof ctx.createDynamicsCompressor === 'function') {
          const comp = ctx.createDynamicsCompressor();
          comp.threshold.setValueAtTime(-14, ctx.currentTime);
          comp.knee.setValueAtTime(16, ctx.currentTime);
          comp.ratio.setValueAtTime(8, ctx.currentTime);
          comp.attack.setValueAtTime(0.003, ctx.currentTime);
          comp.release.setValueAtTime(0.12, ctx.currentTime);
          master.connect(comp);
          comp.connect(ctx.destination);
        } else {
          master.connect(ctx.destination);
        }

        // Pre-bake reusable white-noise buffer once (zero per-shot allocation)
        const sampleCount = Math.max(2048, Math.floor(ctx.sampleRate * 0.38));
        const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < sampleCount; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        this.ctx = ctx;
        this.masterGain = master;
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

  private canPlay(key: string, minGapMs: number, priority = false): boolean {
    if (!this.enabled || this.muted) return false;
    const cap = priority ? MAX_CONCURRENT_VOICES + 3 : MAX_CONCURRENT_VOICES;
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
    delaySec = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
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
    gain.connect(this.masterGain);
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
    delaySec = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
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
    gain.connect(this.masterGain);
    this.trackVoice(src);
    src.start(t0, Math.random() * 0.12, durationSec + 0.02);
  }

  /**
   * Per-weapon throttled combat sound effects.
   */
  playShot(archetype: string): void {
    if (archetype === 'kinetic') {
      // Vulcan: crisp, punchy muted rat-tat tick with subtle pitch variance
      if (!this.canPlay('vulcan', 52)) return;
      const pitch = 510 + (Math.random() - 0.5) * 95;
      this.playTone(pitch, 165, 0.036, 0.042, 'triangle');
      this.playFilteredNoise('bandpass', 1900, 950, 2.2, 0.024, 0.032, 0.001);
    } else if (archetype === 'flamethrower') {
      // Pyro: soft filtered white-noise hiss/whoosh
      if (!this.canPlay('pyro', 85)) return;
      const center = 760 + Math.random() * 240;
      this.playFilteredNoise('bandpass', center, center * 0.55, 1.35, 0.11, 0.048, 0.016);
    } else if (archetype === 'cryo') {
      // Cryo: light crystalline chime/pulse
      if (!this.canPlay('cryo', 110)) return;
      const base = 1120 + (Math.random() - 0.5) * 110;
      this.playTone(base, base * 0.86, 0.11, 0.036, 'sine');
      this.playTone(base * 1.5, base * 1.42, 0.085, 0.022, 'sine', 0.012);
    } else if (archetype === 'railgun') {
      // Railgun: tight high-energy metallic crack + subtle sub-bass thump
      if (!this.canPlay('rail', 95)) return;
      this.playTone(1580, 260, 0.11, 0.068, 'sawtooth');
      this.playTone(115, 42, 0.14, 0.095, 'sine');
      this.playFilteredNoise('highpass', 2400, 900, 1.2, 0.065, 0.045, 0.001);
    } else if (archetype === 'mortar') {
      // Mortar launch: deep low-end launch thud
      if (!this.canPlay('mortar', 100)) return;
      this.playTone(148, 46, 0.14, 0.095, 'sine');
      this.playFilteredNoise('lowpass', 380, 110, 0.9, 0.09, 0.055, 0.002);
    } else if (archetype === 'gunboat') {
      // Gunboat: punchy twin-cannon pop
      if (!this.canPlay('gunboat', 68)) return;
      const pitch = 370 + (Math.random() - 0.5) * 55;
      this.playTone(pitch, 135, 0.048, 0.048, 'triangle', 0);
      this.playTone(pitch * 1.09, 145, 0.048, 0.042, 'triangle', 0.028);
    }
  }

  /** Mortar shell impact: booming muffled explosion */
  playExplosion(): void {
    if (!this.canPlay('boom', 78, true)) return;
    this.playTone(108, 32, 0.24, 0.11, 'sine');
    this.playFilteredNoise('lowpass', 460, 88, 0.85, 0.25, 0.095, 0.004);
  }

  /** Standard zombie death: heavily throttled subtle soft pop */
  playEnemyKill(): void {
    if (!this.canPlay('kill', 72)) return;
    const pitch = 250 + (Math.random() - 0.5) * 55;
    this.playTone(pitch, 115, 0.032, 0.024, 'sine');
  }

  /** Boss death: distinct deep boom + shockwave rumble */
  playBossKill(): void {
    if (!this.canPlay('bossKill', 200, true)) return;
    this.playTone(124, 28, 0.42, 0.14, 'sine');
    this.playTone(220, 68, 0.28, 0.075, 'triangle', 0.02);
    this.playFilteredNoise('lowpass', 540, 75, 0.75, 0.36, 0.11, 0.005);
  }

  /** Short crisp click for tower placement / retarget confirmation */
  playBuild(): void {
    if (!this.canPlay('build', 48, true)) return;
    this.playTone(420, 740, 0.058, 0.055, 'triangle');
  }

  /** Short crisp tactile double-click for independent track upgrade */
  playUpgrade(): void {
    if (!this.canPlay('upgrade', 48, true)) return;
    this.playTone(520, 780, 0.055, 0.052, 'triangle', 0);
    this.playTone(780, 1040, 0.068, 0.048, 'sine', 0.045);
  }

  playSell(): void {
    if (!this.canPlay('sell', 55, true)) return;
    this.playTone(540, 270, 0.085, 0.05, 'triangle');
  }

  /** Subtle warning blip for invalid placement or minRange violation */
  playError(): void {
    if (!this.canPlay('err', 130, true)) return;
    this.playTone(230, 155, 0.09, 0.065, 'sawtooth');
  }

  playBaseHit(): void {
    if (!this.canPlay('baseHit', 140, true)) return;
    this.playTone(150, 52, 0.24, 0.11, 'sawtooth');
    this.playFilteredNoise('lowpass', 420, 95, 1.0, 0.16, 0.06, 0.002);
  }

  playWaveStart(): void {
    if (!this.canPlay('wave', 180, true)) return;
    this.playTone(360, 540, 0.13, 0.058, 'sine');
  }

  playVictory(): void {
    if (!this.enabled || this.muted) return;
    const notes = [440, 554, 659, 880];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.18, 0.065, 'triangle', idx * 0.085);
    });
  }

  playDefeat(): void {
    if (!this.enabled || this.muted) return;
    const notes = [330, 277, 220, 165];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 0.92, 0.22, 0.068, 'sawtooth', idx * 0.11);
    });
  }
}
