import React, { useState } from 'react';
import {
  BatteryCharging,
  Check,
  ChevronDown,
  Gauge,
  Lock,
  Palette,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { THEME_LIST } from '../config/themes';
import { FpsCap, GameSettings, ThemeId } from '../config/types';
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
 * Dedicated Settings Modal (`v0.9.5-alpha`).
 * Accessible from both Main Menu and in-match Pause screen; persists live to localStorage.
 * Houses Audio, Visual Juice, unlock-aware 5-Theme Selector (synced with Armory),
 * 3-Stage FPS Battery Saver, and collapsible "Alpha / Dev Tools" (Admin Mode + Reset Progress).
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
  const volumePercent = Math.round(settings.masterVolume * 100);
  const unlockedThemeSet = new Set<ThemeId>(unlockedThemes);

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
                Audio, visual juice, themes, FPS cap &amp; dev tools
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-settings-btn"
            onClick={onClose}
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
          {/* 1. Audio Controls */}
          <section
            aria-label="Audio Settings"
            className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {settings.muted ? (
                  <VolumeX className="w-4 h-4 text-[var(--sf-text-muted)]" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[var(--sf-accent-text)]" />
                )}
                <h3 className="font-display text-base font-bold uppercase tracking-wide text-[var(--sf-text)]">
                  Audio
                </h3>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={!settings.muted}
                data-testid="settings-mute-toggle"
                onClick={() => onUpdateSettings({ muted: !settings.muted })}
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

            <div className="space-y-2">
              <div className="flex items-center justify-between text-[13px]">
                <label
                  htmlFor="settings-master-volume"
                  className="font-semibold text-[var(--sf-text-secondary)]"
                >
                  Master Volume
                </label>
                <span
                  data-testid="settings-volume-value"
                  className="font-mono-num font-bold text-[var(--sf-accent-text)]"
                >
                  {volumePercent}%
                </span>
              </div>
              <input
                id="settings-master-volume"
                data-testid="settings-volume-slider"
                type="range"
                min={0}
                max={100}
                step={5}
                value={volumePercent}
                onChange={(e) => {
                  const pct = Number(e.target.value);
                  onUpdateSettings({
                    masterVolume: Math.max(0, Math.min(1, pct / 100)),
                    muted:
                      pct === 0
                        ? true
                        : settings.muted && pct > 0
                          ? false
                          : settings.muted,
                  });
                }}
                className="w-full h-6 accent-[var(--sf-accent)] cursor-pointer"
              />
            </div>
          </section>

          {/* 2. Visual Juice */}
          <section
            aria-label="Visual Juice Settings"
            className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] p-3.5 space-y-2.5"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--sf-secondary-text)]" />
              <h3 className="font-display text-base font-bold uppercase tracking-wide text-[var(--sf-text)]">
                Visual Juice
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                role="switch"
                aria-checked={settings.screenShake}
                data-testid="settings-shake-toggle"
                onClick={() =>
                  onUpdateSettings({ screenShake: !settings.screenShake })
                }
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left transition-colors min-h-[52px] ${
                  settings.screenShake
                    ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)]'
                    : 'bg-[var(--sf-surface)] border-[var(--sf-border)]'
                }`}
              >
                <div>
                  <div className="text-[13px] font-bold text-[var(--sf-text)]">
                    Screen Shake
                  </div>
                  <div className="text-xs text-[var(--sf-text-muted)]">
                    Impact recoil &amp; boss tremors
                  </div>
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
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={settings.floatingLabels}
                data-testid="settings-labels-toggle"
                onClick={() =>
                  onUpdateSettings({ floatingLabels: !settings.floatingLabels })
                }
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left transition-colors min-h-[52px] ${
                  settings.floatingLabels
                    ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)]'
                    : 'bg-[var(--sf-surface)] border-[var(--sf-border)]'
                }`}
              >
                <div>
                  <div className="text-[13px] font-bold text-[var(--sf-text)]">
                    Floating Labels
                  </div>
                  <div className="text-xs text-[var(--sf-text-muted)]">
                    Cash popups &amp; synergy callouts
                  </div>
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
                    onClick={() => onUpdateSettings({ fpsCap: cap as FpsCap })}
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
              onClick={() => setDevToolsOpen((prev) => !prev)}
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
                  onClick={onToggleAdminMode}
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
                    onClick={onOpenResetProgress}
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
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] text-xs font-bold uppercase tracking-wider min-h-[48px]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
