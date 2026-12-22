import React, { useState } from 'react';
import {
  BatteryCharging,
  Check,
  ChevronDown,
  Gauge,
  Lock,
  Music,
  Palette,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { THEME_LIST } from '../config/themes';
import { FpsCap, GameSettings, ThemeId } from '../config/types';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import { FPS_CAP_OPTIONS } from '../engine/simClock';

interface SettingsModalProps {
  settings: GameSettings;
  unlockedThemes: ThemeId[];
  inMatch: boolean;
  liveFps: number;
  adminMode: boolean;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onToggleAdminMode: () => void;
  onOpenResetProgress: () => void;
  onClose: () => void;
}

/**
 * Dedicated Settings Modal (`v0.9.7-alpha`).
 * Accessible from both Main Menu and in-match Pause screen; persists live to localStorage.
 * Houses Split Audio Channels (Gameplay, UI, Music — Coming Soon), Haptics & Visual Juice,
 * unlock-aware 5-Theme Selector (synced with Armory), 3-Stage FPS Battery Saver,
 * and collapsible "Alpha / Dev Tools" (Admin Mode + Reset Progress).
 */
export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  unlockedThemes,
  inMatch,
  liveFps,
  adminMode,
  onUpdateSettings,
  onToggleAdminMode,
  onOpenResetProgress,
  onClose,
}) => {
  const [devToolsOpen, setDevToolsOpen] = useState(false);
  const gameplayPercent = Math.round(settings.gameplayVolume * 100);
  const uiPercent = Math.round(settings.uiVolume * 100);
  const musicPercent = Math.round(settings.musicVolume * 100);
  const unlockedThemeSet = new Set<ThemeId>(unlockedThemes);

  const playToggleFeedback = (active = true) => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuToggle(active);
    getSharedHaptics().uiTap();
  };

  const handleClose = () => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuModal(false);
    getSharedHaptics().uiTap();
    onClose();
  };

  return (
    <div
      data-testid="settings-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[var(--sf-backdrop)]"
      role="dialog"
      aria-modal="true"
      aria-label="Game Settings"
    >
      <div className="w-full max-w-2xl max-h-[90dvh] flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[var(--sf-surface-2)] border-b border-[var(--sf-border)] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Settings className="w-5 h-5 text-[var(--sf-accent-text)] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold tracking-wide text-[var(--sf-text)] leading-tight">
                Settings
              </h2>
              <p className="text-[13px] text-[var(--sf-text-muted)]">
                Audio channels, haptics, juice, themes, FPS cap &amp; dev tools
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-settings-btn"
            onClick={handleClose}
            aria-label="Close Settings"
            className="w-12 h-12 flex items-center justify-center rounded-xl bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div
          data-testid="settings-scroll-body"
          className="flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-4 space-y-4"
        >
          {/* 1. Split Audio Channels */}
          <section
            aria-label="Audio Settings"
            className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] p-3.5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {settings.muted ? (
                  <VolumeX className="w-4 h-4 text-[var(--sf-text-muted)]" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[var(--sf-accent-text)]" />
                )}
                <h3 className="font-display text-base font-bold uppercase tracking-wide text-[var(--sf-text)]">
                  Audio Channels
                </h3>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={!settings.muted}
                data-testid="settings-mute-toggle"
                onClick={() => {
                  const nextMuted = !settings.muted;
                  onUpdateSettings({ muted: nextMuted });
                  getSharedHaptics().uiTap();
                  if (!nextMuted) {
                    const audio = getSharedAudio();
                    audio.setMuted(false);
                    audio.unlockFromGesture();
                    audio.playMenuToggle(true);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 rounded-xl border font-mono-num text-xs font-bold transition-colors min-h-[48px] ${
                  settings.muted
                    ? 'bg-[var(--sf-danger-soft)] border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]'
                    : 'bg-[var(--sf-success-soft)] border-[var(--sf-success-border)] text-[var(--sf-success-text)]'
                }`}
              >
                {settings.muted ? (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>Muted</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>Sound ON</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-3">
              {/* Gameplay Volume (Combat SFX) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[13px] gap-2">
                  <label
                    htmlFor="settings-gameplay-volume"
                    className="font-semibold text-[var(--sf-text-secondary)]"
                  >
                    Gameplay Volume
                    <span className="hidden sm:inline text-xs font-normal text-[var(--sf-text-muted)] ml-1.5">
                      · Weapons, kills, synergies &amp; bosses
                    </span>
                  </label>
                  <span
                    data-testid="settings-gameplay-volume-value"
                    className={`font-mono-num font-bold ${
                      settings.muted
                        ? 'text-[var(--sf-text-dim)]'
                        : 'text-[var(--sf-accent-text)]'
                    }`}
                  >
                    {gameplayPercent}%
                  </span>
                </div>
                <input
                  id="settings-gameplay-volume"
                  data-testid="settings-gameplay-volume-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={gameplayPercent}
                  onChange={(e) => {
                    const pct = Number(e.target.value);
                    const normalized = Math.max(0, Math.min(1, pct / 100));
                    onUpdateSettings({
                      gameplayVolume: normalized,
                      masterVolume: normalized,
                      muted: settings.muted && pct > 0 ? false : settings.muted,
                    });
                  }}
                  className={`w-full h-6 accent-[var(--sf-accent)] cursor-pointer ${
                    settings.muted ? 'opacity-55' : ''
                  }`}
                />
              </div>

              {/* UI Volume (Main Menu, Armory, Upgrades, Settings) */}
              <div className="space-y-1 pt-2 border-t border-[var(--sf-border)]/70">
                <div className="flex items-center justify-between text-[13px] gap-2">
                  <label
                    htmlFor="settings-ui-volume"
                    className="font-semibold text-[var(--sf-text-secondary)]"
                  >
                    UI Volume
                    <span className="hidden sm:inline text-xs font-normal text-[var(--sf-text-muted)] ml-1.5">
                      · Menu pops, Armory buys &amp; clicks
                    </span>
                  </label>
                  <span
                    data-testid="settings-ui-volume-value"
                    className={`font-mono-num font-bold ${
                      settings.muted
                        ? 'text-[var(--sf-text-dim)]'
                        : 'text-[var(--sf-accent-text)]'
                    }`}
                  >
                    {uiPercent}%
                  </span>
                </div>
                <input
                  id="settings-ui-volume"
                  data-testid="settings-ui-volume-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={uiPercent}
                  onChange={(e) => {
                    const pct = Number(e.target.value);
                    const normalized = Math.max(0, Math.min(1, pct / 100));
                    onUpdateSettings({
                      uiVolume: normalized,
                      muted: settings.muted && pct > 0 ? false : settings.muted,
                    });
                    if (pct > 0) {
                      const audio = getSharedAudio();
                      audio.setUiVolume(normalized);
                      if (settings.muted) audio.setMuted(false);
                      audio.unlockFromGesture();
                      audio.playMenuToggle(true);
                    }
                  }}
                  className={`w-full h-6 accent-[var(--sf-accent)] cursor-pointer ${
                    settings.muted ? 'opacity-55' : ''
                  }`}
                />
              </div>

              {/* Music Volume — Coming Soon (Disabled / Grayed Out) */}
              <div
                data-testid="settings-music-volume-row"
                aria-disabled="true"
                className="space-y-1 pt-2 border-t border-[var(--sf-border)]/70 opacity-50 select-none"
              >
                <div className="flex items-center justify-between text-[13px] gap-2">
                  <label
                    htmlFor="settings-music-volume"
                    className="inline-flex items-center gap-1.5 font-semibold text-[var(--sf-text-muted)]"
                  >
                    <Music className="w-3.5 h-3.5 shrink-0" />
                    <span>Music — Coming Soon</span>
                  </label>
                  <span className="font-mono-num text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-dim)]">
                    Coming Soon
                  </span>
                </div>
                <input
                  id="settings-music-volume"
                  data-testid="settings-music-volume-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={musicPercent}
                  disabled
                  readOnly
                  tabIndex={-1}
                  aria-label="Music Volume (Coming Soon)"
                  className="w-full h-6 accent-[var(--sf-text-dim)] cursor-not-allowed"
                />
              </div>
            </div>
          </section>

          {/* 2. Tactile Feedback & Visual Juice */}
          <section
            aria-label="Haptics and Visual Juice Settings"
            className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] p-3.5 space-y-2.5"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--sf-secondary-text)]" />
              <h3 className="font-display text-base font-bold uppercase tracking-wide text-[var(--sf-text)]">
                Haptics &amp; Visual Juice
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* Vibration / Haptics Toggle (ON by default) */}
              <button
                type="button"
                role="switch"
                aria-checked={settings.hapticsEnabled}
                data-testid="settings-haptics-toggle"
                onClick={() => {
                  const next = !settings.hapticsEnabled;
                  onUpdateSettings({ hapticsEnabled: next });
                  const audio = getSharedAudio();
                  audio.unlockFromGesture();
                  audio.playMenuToggle(next);
                  const haptics = getSharedHaptics();
                  haptics.setEnabled(next);
                  if (next) haptics.uiTap();
                }}
                className={`flex flex-col justify-between gap-1 px-3 py-2.5 rounded-xl border text-left transition-colors min-h-[60px] ${
                  settings.hapticsEnabled
                    ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)]'
                    : 'bg-[var(--sf-surface)] border-[var(--sf-border)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 w-full">
                  <div className="flex items-center gap-1 text-[13px] font-bold text-[var(--sf-text)] leading-tight">
                    <Smartphone className="w-3.5 h-3.5 shrink-0 text-[var(--sf-accent-text)]" />
                    <span>Vibration / Haptics</span>
                  </div>
                  <span
                    className={`font-mono-num text-[11px] font-extrabold uppercase px-2 py-0.5 rounded shrink-0 ${
                      settings.hapticsEnabled
                        ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                        : 'bg-[var(--sf-surface-3)] text-[var(--sf-text-dim)]'
                    }`}
                  >
                    {settings.hapticsEnabled ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div className="text-xs text-[var(--sf-text-muted)] leading-snug">
                  Tactile menu &amp; combat pulses
                </div>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={settings.screenShake}
                data-testid="settings-shake-toggle"
                onClick={() => {
                  const next = !settings.screenShake;
                  onUpdateSettings({ screenShake: next });
                  playToggleFeedback(next);
                }}
                className={`flex flex-col justify-between gap-1 px-3 py-2.5 rounded-xl border text-left transition-colors min-h-[60px] ${
                  settings.screenShake
                    ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)]'
                    : 'bg-[var(--sf-surface)] border-[var(--sf-border)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 w-full">
                  <div className="text-[13px] font-bold text-[var(--sf-text)] leading-tight">
                    Screen Shake
                  </div>
                  <span
                    className={`font-mono-num text-[11px] font-extrabold uppercase px-2 py-0.5 rounded shrink-0 ${
                      settings.screenShake
                        ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                        : 'bg-[var(--sf-surface-3)] text-[var(--sf-text-dim)]'
                    }`}
                  >
                    {settings.screenShake ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div className="text-xs text-[var(--sf-text-muted)] leading-snug">
                  Impact recoil &amp; boss tremors
                </div>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={settings.floatingLabels}
                data-testid="settings-labels-toggle"
                onClick={() => {
                  const next = !settings.floatingLabels;
                  onUpdateSettings({ floatingLabels: next });
                  playToggleFeedback(next);
                }}
                className={`flex flex-col justify-between gap-1 px-3 py-2.5 rounded-xl border text-left transition-colors min-h-[60px] ${
                  settings.floatingLabels
                    ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)]'
                    : 'bg-[var(--sf-surface)] border-[var(--sf-border)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 w-full">
                  <div className="text-[13px] font-bold text-[var(--sf-text)] leading-tight">
                    Floating Labels
                  </div>
                  <span
                    className={`font-mono-num text-[11px] font-extrabold uppercase px-2 py-0.5 rounded shrink-0 ${
                      settings.floatingLabels
                        ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                        : 'bg-[var(--sf-surface-3)] text-[var(--sf-text-dim)]'
                    }`}
                  >
                    {settings.floatingLabels ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div className="text-xs text-[var(--sf-text-muted)] leading-snug">
                  Cash popups &amp; synergy callouts
                </div>
              </button>
            </div>
          </section>

          {/* 3. 5-Theme Selector (Synced with Armory Unlocks) */}
          <section
            aria-label="Theme Palette Selector"
            className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-[var(--sf-accent-text)]" />
                <h3 className="font-display text-base font-bold uppercase tracking-wide text-[var(--sf-text)]">
                  Visual Theme
                </h3>
              </div>
              <span className="text-xs text-[var(--sf-text-muted)]">
                Synced with Armory · {unlockedThemes.length}/{THEME_LIST.length} unlocked
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {THEME_LIST.map((theme) => {
                const active = settings.theme === theme.id;
                const unlocked = unlockedThemeSet.has(theme.id);
                return (
                  <button
                    key={theme.id}
                    type="button"
                    data-testid={`theme-option-${theme.id}`}
                    data-unlocked={unlocked ? 'true' : 'false'}
                    aria-pressed={active}
                    disabled={!unlocked}
                    onClick={() => {
                      if (!unlocked) return;
                      playToggleFeedback(true);
                      onUpdateSettings({ theme: theme.id as ThemeId });
                    }}
                    title={
                      unlocked
                        ? `${theme.name}: ${theme.shortDesc}`
                        : `Locked — ${theme.unlockSectorLabel ?? 'Clear sector'} to unlock`
                    }
                    className={`flex flex-col gap-1.5 p-3 rounded-xl border text-left transition-all min-h-[56px] ${
                      !unlocked
                        ? 'bg-[var(--sf-surface)]/65 border-[var(--sf-border)] opacity-70 cursor-not-allowed'
                        : active
                          ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] ring-1 ring-[var(--sf-accent)]'
                          : 'bg-[var(--sf-surface)] border-[var(--sf-border)] hover:border-[var(--sf-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-display text-[15px] font-bold text-[var(--sf-text)] truncate">
                        {theme.name}
                      </span>
                      {!unlocked ? (
                        <Lock className="w-3.5 h-3.5 text-[var(--sf-text-dim)] shrink-0" />
                      ) : active ? (
                        <Check className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" />
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1">
                      {theme.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className={`h-3 flex-1 rounded-sm border border-black/25 ${
                            unlocked ? '' : 'grayscale opacity-70'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] text-[var(--sf-text-muted)] leading-tight truncate">
                      {unlocked
                        ? theme.shortDesc
                        : `Locked · ${theme.unlockSectorLabel ?? 'Clear Sector'}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. 3-Stage FPS Battery Saver */}
          <section
            aria-label="FPS Battery Saver"
            className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <BatteryCharging className="w-4 h-4 text-[var(--sf-bio-text)]" />
                <h3 className="font-display text-base font-bold uppercase tracking-wide text-[var(--sf-text)]">
                  FPS Battery Saver
                </h3>
              </div>
              <div
                data-testid="settings-live-fps"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)] font-mono-num text-xs font-bold text-[var(--sf-secondary-text)]"
              >
                <Gauge className="w-3.5 h-3.5" />
                <span>
                  {inMatch ? `Live: ${liveFps} FPS` : `Target: ${settings.fpsCap} FPS`}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {FPS_CAP_OPTIONS.map((cap) => {
                const active = settings.fpsCap === cap;
                const label =
                  cap === 30 ? 'Eco' : cap === 60 ? 'Standard' : 'Ultra';
                const hint =
                  cap === 30
                    ? 'Max battery life'
                    : cap === 60
                      ? 'Balanced default'
                      : 'High-refresh';
                return (
                  <button
                    key={cap}
                    type="button"
                    data-testid={`fps-option-${cap}`}
                    aria-pressed={active}
                    onClick={() => {
                      playToggleFeedback(true);
                      onUpdateSettings({ fpsCap: cap as FpsCap });
                    }}
                    className={`flex flex-col items-center justify-center gap-0.5 px-2 py-2.5 rounded-xl border text-center transition-colors min-h-[58px] ${
                      active
                        ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] text-[var(--sf-text)]'
                        : 'bg-[var(--sf-surface)] border-[var(--sf-border)] text-[var(--sf-text-secondary)] hover:border-[var(--sf-border-strong)]'
                    }`}
                  >
                    <span className="font-display text-[15px] font-extrabold leading-tight">
                      {label}
                    </span>
                    <span className="font-mono-num text-xs font-bold text-[var(--sf-accent-text)]">
                      {cap} FPS
                    </span>
                    <span className="text-[11px] text-[var(--sf-text-muted)] leading-tight hidden sm:block">
                      {hint}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-[var(--sf-text-muted)] leading-snug">
              Caps canvas render rate to save battery on mobile without changing simulation speed, turret DPS, or wave pacing.
            </p>
          </section>

          {/* 5. Collapsible Alpha / Dev Tools (Admin Mode + Hold-to-Reset Progress) */}
          <section
            aria-label="Alpha and Developer Tools"
            className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] overflow-hidden"
          >
            <button
              type="button"
              data-testid="settings-dev-tools-toggle"
              aria-expanded={devToolsOpen}
              onClick={() => {
                const next = !devToolsOpen;
                setDevToolsOpen(next);
                playToggleFeedback(next);
              }}
              className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--sf-surface-hover)]/60 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Wrench className="w-4 h-4 text-[var(--sf-text-muted)] shrink-0" />
                <span className="font-display text-base font-bold uppercase tracking-wide text-[var(--sf-text)]">
                  Alpha / Dev Tools
                </span>
                {adminMode && (
                  <span className="font-mono-num text-[11px] font-extrabold uppercase text-[var(--sf-admin-text)]">
                    · Admin ON
                  </span>
                )}
              </div>
              <ChevronDown
                className={`w-4 h-4 shrink-0 text-[var(--sf-text-muted)] transition-transform duration-200 ${
                  devToolsOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {devToolsOpen && (
              <div
                data-testid="settings-dev-tools-panel"
                className="px-3.5 pb-3.5 pt-2 border-t border-[var(--sf-border)] space-y-2.5"
              >
                {/* Admin Mode Toggle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={adminMode}
                  aria-label={`Admin Mode ${adminMode ? 'ON' : 'OFF'}`}
                  data-testid="admin-mode-toggle"
                  onClick={() => {
                    playToggleFeedback(!adminMode);
                    onToggleAdminMode();
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border text-left transition-colors min-h-[54px] ${
                    adminMode
                      ? 'bg-fuchsia-500/15 border-fuchsia-500/60'
                      : 'bg-[var(--sf-surface)] border-[var(--sf-border)] hover:border-[var(--sf-border-strong)]'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <ShieldCheck
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        adminMode
                          ? 'text-[var(--sf-admin-text)]'
                          : 'text-[var(--sf-text-muted)]'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-[var(--sf-text)]">
                        Admin Mode
                      </div>
                      <div className="text-xs text-[var(--sf-text-muted)] leading-snug">
                        Unlocks all sectors, modes, themes, turrets &amp; Field Manual with ∞ Stars/Biomass without altering your real save.
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-mono-num text-[11px] font-extrabold uppercase px-2.5 py-1 rounded shrink-0 ${
                      adminMode
                        ? 'bg-fuchsia-600 text-white'
                        : 'bg-[var(--sf-surface-3)] text-[var(--sf-text-dim)]'
                    }`}
                  >
                    {adminMode ? 'ON' : 'OFF'}
                  </span>
                </button>

                {/* Hold-to-Reset Progress */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-3 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)]">
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-[var(--sf-text)]">
                      Reset All Progress
                    </div>
                    <div className="text-xs text-[var(--sf-text-muted)] leading-snug">
                      {inMatch
                        ? 'Return to the Main Menu to permanently wipe saved progression.'
                        : 'Permanently wipe Stars, Biomass, Skills, Unlocks, High Scores & Field Manual.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="open-reset-progress-btn"
                    disabled={inMatch}
                    onClick={() => {
                      const audio = getSharedAudio();
                      audio.unlockFromGesture();
                      audio.playMenuModal(true);
                      getSharedHaptics().uiTap();
                      onOpenResetProgress();
                    }}
                    aria-label="Reset All Progress"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl border border-red-500/55 bg-red-500/12 hover:bg-red-500/20 text-rose-500 text-xs font-bold uppercase tracking-wider min-h-[48px] whitespace-nowrap shrink-0 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>Reset Progress</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[var(--sf-surface-2)] border-t border-[var(--sf-border)] shrink-0">
          <span className="text-xs text-[var(--sf-text-muted)]">
            {inMatch
              ? 'Changes apply live · Match stays paused until resumed.'
              : 'All preferences save automatically.'}
          </span>
          <button
            type="button"
            data-testid="settings-done-btn"
            onClick={handleClose}
            className="px-5 py-2 rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] text-xs font-bold uppercase tracking-wider min-h-[48px]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
