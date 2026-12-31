import React, { useEffect, useState } from 'react';
import {
  BatteryCharging,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Crosshair,
  Database,
  Gauge,
  GraduationCap,
  Keyboard,
  Music,
  Palette,
  RotateCcw,
  RotateCw,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import {
  DEFAULT_PC_KEYBINDS,
  MOBILE_CONTROL_BINDINGS,
  PC_KEYBIND_DEFS,
  PcKeybindActionId,
  PcKeybindMap,
  eventToKeybindSpec,
  findKeybindConflict,
  formatKeybindLabel,
} from '../config/hotkeys';
import { CURRENT_SERIES_NAME, CURRENT_VERSION } from '../config/changelog';
import { getThemePalette } from '../config/themes';
import { FpsCap, GameSettings, SaveData } from '../config/types';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import {
  exportSaveCode,
  getAvailableBiomass,
  getAvailableStars,
  importSaveCode,
} from '../engine/progression';
import { FPS_CAP_OPTIONS } from '../engine/simClock';

export type BootcampSettingsTourStep = 'audio' | 'theme' | 'controls' | 'close';

interface SettingsModalProps {
  settings: GameSettings;
  currentSave?: SaveData;
  onImportSave?: (imported: SaveData) => void;
  inMatch: boolean;
  liveFps: number;
  adminMode: boolean;
  isPcDesktop?: boolean;
  pcKeybinds?: PcKeybindMap;
  onUpdatePcKeybinds?: (next: PcKeybindMap) => void;
  bootcampTourStep?: BootcampSettingsTourStep | null;
  onAdvanceBootcampSettingsTour?: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onToggleOrientation?: () => void;
  onToggleAdminMode: () => void;
  onOpenResetProgress: () => void;
  onReplayBootcamp?: () => void;
  onReplayArmouryTour?: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  currentSave,
  onImportSave,
  inMatch,
  liveFps,
  adminMode,
  isPcDesktop = false,
  pcKeybinds = DEFAULT_PC_KEYBINDS,
  onUpdatePcKeybinds,
  bootcampTourStep = null,
  onAdvanceBootcampSettingsTour,
  onUpdateSettings,
  onToggleOrientation,
  onToggleAdminMode,
  onOpenResetProgress,
  onReplayBootcamp,
  onReplayArmouryTour,
  onClose,
}) => {
  const [devToolsOpen, setDevToolsOpen] = useState(false);
  const [capturingActionId, setCapturingActionId] = useState<PcKeybindActionId | null>(null);
  const [saveCopied, setSaveCopied] = useState(false);
  const [importInput, setImportInput] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [pendingImportSave, setPendingImportSave] = useState<SaveData | null>(null);
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);
  const gameplayPercent = Math.round(settings.gameplayVolume * 100);
  const uiPercent = Math.round(settings.uiVolume * 100);
  const musicPercent = Math.round(settings.musicVolume * 100);
  const activeThemeMeta = getThemePalette(settings.theme);

  useEffect(() => {
    if (!capturingActionId || !onUpdatePcKeybinds) return;
    const onCaptureKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape' && capturingActionId !== 'cancel' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
        setCapturingActionId(null);
        setConflictWarning(null);
        return;
      }

      const candidate = eventToKeybindSpec(e);
      if (!candidate) {
        // Ignore bare modifier presses like Shift/Ctrl/Alt while waiting for the combo key.
        return;
      }

      const conflict = findKeybindConflict(pcKeybinds, capturingActionId, candidate);
      if (conflict) {
        const audio = getSharedAudio();
        audio.unlockFromGesture();
        audio.playError();
        getSharedHaptics().uiTap();
        setConflictWarning(
          `${formatKeybindLabel(candidate)} is already assigned to "${conflict.label}". Pick another key or clear the conflict.`
        );
        return;
      }

      const next: PcKeybindMap = {
        ...pcKeybinds,
        [capturingActionId]: candidate,
      };
      onUpdatePcKeybinds(next);
      setCapturingActionId(null);
      setConflictWarning(null);
      const audio = getSharedAudio();
      audio.unlockFromGesture();
      audio.playMenuToggle(true);
      getSharedHaptics().uiTap();
    };

    window.addEventListener('keydown', onCaptureKeyDown, true);
    return () => window.removeEventListener('keydown', onCaptureKeyDown, true);
  }, [capturingActionId, onUpdatePcKeybinds, pcKeybinds]);

  useEffect(() => {
    if (!bootcampTourStep || bootcampTourStep === 'close') return;
    const targetTestId =
      bootcampTourStep === 'audio'
        ? 'settings-section-audio'
        : bootcampTourStep === 'theme'
          ? 'settings-section-themes'
          : 'settings-section-controls';
    const el = document.querySelector(`[data-testid="${targetTestId}"]`);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'auto', block: 'center' });
    }
  }, [bootcampTourStep]);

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
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-xl font-bold tracking-wide text-[var(--sf-text)] leading-tight">
                  Settings
                </h2>
                <span
                  data-testid="settings-version-badge"
                  data-series={CURRENT_SERIES_NAME}
                  className="sf-series-badge inline-flex items-center px-2.5 py-0.5 rounded-full border font-mono-num text-[10px] sm:text-[11px] font-semibold tracking-tight whitespace-nowrap"
                >
                  <span className="text-[var(--sf-text-secondary)]">{CURRENT_VERSION}</span>
                  <span aria-hidden="true" className="mx-1 text-[var(--sf-accent-text)] opacity-75">·</span>
                  <span className="font-display font-bold uppercase tracking-wider text-[var(--sf-accent-text)]">
                    {CURRENT_SERIES_NAME}
                  </span>
                </span>
              </div>
              <p className="text-[13px] text-[var(--sf-text-muted)] truncate">
                Audio channels, haptics, visual juice, FPS cap &amp; build info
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
            data-testid="settings-section-audio"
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
                    SFX Volume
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

              {/* UI Volume (Main Menu, Armoury, Upgrades, Settings) */}
              <div className="space-y-1 pt-2 border-t border-[var(--sf-border)]/70">
                <div className="flex items-center justify-between text-[13px] gap-2">
                  <label
                    htmlFor="settings-ui-volume"
                    className="font-semibold text-[var(--sf-text-secondary)]"
                  >
                    UI Volume
                    <span className="hidden sm:inline text-xs font-normal text-[var(--sf-text-muted)] ml-1.5">
                      · Menu pops, Armoury buys &amp; clicks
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

              {/* Music Volume (Streaming Soundtrack MP3s) */}
              <div
                data-testid="settings-music-volume-row"
                className="space-y-1 pt-2 border-t border-[var(--sf-border)]/70"
              >
                <div className="flex items-center justify-between text-[13px] gap-2">
                  <label
                    htmlFor="settings-music-volume"
                    className="inline-flex items-center gap-1.5 font-semibold text-[var(--sf-text-secondary)]"
                  >
                    <Music className="w-3.5 h-3.5 shrink-0 text-[var(--sf-accent-text)]" />
                    <span>Music Volume</span>
                    <span className="hidden sm:inline text-xs font-normal text-[var(--sf-text-muted)] ml-0.5">
                      · Soundtrack &amp; victory/defeat stingers
                    </span>
                  </label>
                  <span
                    data-testid="settings-music-volume-value"
                    className={`font-mono-num font-bold ${
                      settings.muted
                        ? 'text-[var(--sf-text-dim)]'
                        : 'text-[var(--sf-accent-text)]'
                    }`}
                  >
                    {musicPercent}%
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
                  aria-label="Music Volume"
                  onChange={(e) => {
                    const pct = Number(e.target.value);
                    const normalized = Math.max(0, Math.min(1, pct / 100));
                    onUpdateSettings({
                      musicVolume: normalized,
                      muted: settings.muted && pct > 0 ? false : settings.muted,
                    });
                    const audio = getSharedAudio();
                    audio.setMusicVolume(normalized);
                    if (pct > 0) {
                      if (settings.muted) audio.setMuted(false);
                      audio.unlockFromGesture();
                    }
                  }}
                  className={`w-full h-6 accent-[var(--sf-accent)] cursor-pointer ${
                    settings.muted ? 'opacity-55' : ''
                  }`}
                />
              </div>
            </div>

            {bootcampTourStep === 'audio' && onAdvanceBootcampSettingsTour && (
              <div className="pt-2 border-t border-[var(--sf-border)] flex justify-end">
                <button
                  type="button"
                  data-testid="settings-tour-audio-next"
                  onClick={() => {
                    playToggleFeedback(true);
                    onAdvanceBootcampSettingsTour();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[48px] rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-xs font-extrabold uppercase tracking-wider shadow-sm transition-colors"
                >
                  <span>Next: Themes</span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            )}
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

              {onToggleOrientation && (
                <button
                  type="button"
                  data-testid="settings-rotate-btn"
                  onClick={() => {
                    playToggleFeedback(true);
                    onToggleOrientation();
                  }}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] text-left transition-colors min-h-[60px] sm:col-span-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <RotateCw className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-[var(--sf-text)] leading-tight">
                        Rotate Screen
                      </div>
                      <div className="text-xs text-[var(--sf-text-muted)] leading-snug">
                        Switch between portrait &amp; landscape view
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-num text-[11px] font-extrabold uppercase px-2.5 py-1 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] shrink-0">
                    Rotate
                  </span>
                </button>
              )}
            </div>
          </section>

          {/* 2b. Active Theme & Cosmetics Summary */}
          <section
            data-testid="settings-section-themes"
            aria-label="Active Theme and Cosmetics"
            className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] p-3.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" />
                <h3 className="font-display text-base font-bold uppercase tracking-wide text-[var(--sf-text)]">
                  Theme &amp; Cosmetics
                </h3>
              </div>
              <span
                data-testid="settings-active-theme-badge"
                className="font-mono-num text-xs font-bold px-2.5 py-0.5 rounded-lg bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]"
              >
                Active: {activeThemeMeta?.name ?? 'Tactical Dark'}
              </span>
            </div>
            <p
              data-testid="settings-cosmetics-note"
              className="text-xs text-[var(--sf-text-muted)] leading-snug"
            >
              Visual colour themes, turret skins, effect packs &amp; enemy packs live in the{' '}
              <strong className="text-[var(--sf-text-secondary)]">Cosmetics</strong> tab on the Main Menu and are swapped between matches.
            </p>
            {bootcampTourStep === 'theme' && onAdvanceBootcampSettingsTour && (
              <div className="pt-2 border-t border-[var(--sf-border)] flex justify-end">
                <button
                  type="button"
                  data-testid="settings-tour-theme-next"
                  onClick={() => {
                    playToggleFeedback(true);
                    onAdvanceBootcampSettingsTour();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[48px] rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-xs font-extrabold uppercase tracking-wider shadow-sm transition-colors"
                >
                  <span>Next: Controls</span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            )}
          </section>

          {/* 2c. Device-Specific Controls & Rebindable PC Keybinds */}
          <section
            data-testid="settings-section-controls"
            aria-label={isPcDesktop ? 'PC Controls and Keybinds' : 'Touch Controls'}
            className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] p-3.5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {isPcDesktop ? (
                  <Keyboard className="w-4 h-4 text-[var(--sf-secondary-text)] shrink-0" />
                ) : (
                  <Smartphone className="w-4 h-4 text-[var(--sf-secondary-text)] shrink-0" />
                )}
                <h3 className="font-display text-base font-bold uppercase tracking-wide text-[var(--sf-text)]">
                  {isPcDesktop ? 'PC Controls & Keybinds' : 'Touch Controls'}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono-num text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-[var(--sf-surface)] border border-[var(--sf-border)] text-[var(--sf-text-muted)]">
                  {isPcDesktop ? 'Mouse & Keyboard' : 'Mobile Touch'}
                </span>
                {isPcDesktop && onUpdatePcKeybinds && (
                  <button
                    type="button"
                    data-testid="keybinds-reset-defaults-btn"
                    onClick={() => {
                      setCapturingActionId(null);
                      setConflictWarning(null);
                      onUpdatePcKeybinds({ ...DEFAULT_PC_KEYBINDS });
                      const audio = getSharedAudio();
                      audio.unlockFromGesture();
                      audio.playMenuToggle(false);
                      getSharedHaptics().uiTap();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[48px] rounded-xl bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-xs font-bold text-[var(--sf-text-secondary)] transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>Reset to Defaults</span>
                  </button>
                )}
              </div>
            </div>

            {isPcDesktop ? (
              <div className="space-y-3">
                {/* Mouse Gestures (Fixed) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-xs text-[var(--sf-text-secondary)]">
                  <div className="rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)] px-2.5 py-2">
                    <strong className="font-mono-num text-[var(--sf-accent-text)]">Hover / Click</strong> · Instant preview &amp; buy
                  </div>
                  <div className="rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)] px-2.5 py-2">
                    <strong className="font-mono-num text-[var(--sf-accent-text)]">Shift + Drag</strong> · Copy upgraded turret
                  </div>
                  <div className="rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)] px-2.5 py-2">
                    <strong className="font-mono-num text-[var(--sf-accent-text)]">Right-Click</strong> · Cancel &amp; deselect
                  </div>
                </div>

                {conflictWarning && (
                  <div
                    role="alert"
                    data-testid="keybind-conflict-warning"
                    className="rounded-xl border border-[var(--sf-danger-border)] bg-[var(--sf-danger-soft)] px-3 py-2.5 text-xs font-semibold text-[var(--sf-danger-text)]"
                  >
                    {conflictWarning}
                  </div>
                )}

                <p className="text-[11px] text-[var(--sf-text-muted)] leading-snug">
                  Click any shortcut button below, then press your new key (supports Ctrl / Alt / Shift combos). Esc cancels capture.
                </p>

                {/* Tactical Shortcuts */}
                <div className="space-y-1.5">
                  <div className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[var(--sf-text-muted)]">
                    Tactical Shortcuts
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {PC_KEYBIND_DEFS.filter((d) => d.group === 'tactical').map((def) => {
                      const isCapturing = capturingActionId === def.id;
                      return (
                        <div
                          key={def.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[var(--sf-surface)] border border-[var(--sf-border)] px-3 py-1.5"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[var(--sf-text)] truncate">
                              {def.label}
                            </div>
                          </div>
                          <button
                            type="button"
                            data-testid={`keybind-btn-${def.id}`}
                            onClick={() => {
                              setConflictWarning(null);
                              setCapturingActionId((prev) => (prev === def.id ? null : def.id));
                              getSharedAudio().playMenuToggle(true);
                            }}
                            className={`min-h-[48px] min-w-[96px] px-2.5 rounded-lg border font-mono-num text-xs font-bold transition-colors shrink-0 ${
                              isCapturing
                                ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] text-[var(--sf-accent-text)] animate-pulse'
                                : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-text)]'
                            }`}
                          >
                            {isCapturing ? 'Press key…' : formatKeybindLabel(pcKeybinds[def.id])}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Loadout Slots 1–8 */}
                <div className="space-y-1.5">
                  <div className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[var(--sf-text-muted)]">
                    Loadout Slots (1–8)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {PC_KEYBIND_DEFS.filter((d) => d.group === 'slots').map((def) => {
                      const isCapturing = capturingActionId === def.id;
                      const slotNumber = def.id.slice(5);
                      return (
                        <button
                          key={def.id}
                          type="button"
                          data-testid={`keybind-btn-${def.id}`}
                          onClick={() => {
                            setConflictWarning(null);
                            setCapturingActionId((prev) => (prev === def.id ? null : def.id));
                            getSharedAudio().playMenuToggle(true);
                          }}
                          className={`flex flex-col items-center justify-center min-h-[48px] px-2 py-1.5 rounded-xl border transition-colors ${
                            isCapturing
                              ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] text-[var(--sf-accent-text)] animate-pulse'
                              : 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text)]'
                          }`}
                        >
                          <span className="text-[10px] font-mono-num uppercase text-[var(--sf-text-muted)]">
                            Slot {slotNumber}
                          </span>
                          <span className="font-mono-num text-xs font-extrabold">
                            {isCapturing ? 'Press…' : formatKeybindLabel(pcKeybinds[def.id])}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-[var(--sf-text-secondary)]">
                {MOBILE_CONTROL_BINDINGS.map((binding) => (
                  <div
                    key={binding.id}
                    className="rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)] px-3 py-2.5 space-y-0.5"
                  >
                    <div className="font-mono-num text-[11px] font-extrabold text-[var(--sf-accent-text)]">
                      {binding.gestureLabel} · {binding.actionTitle}
                    </div>
                    <p className="text-[11px] text-[var(--sf-text-muted)] leading-snug">
                      {binding.description}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {bootcampTourStep === 'controls' && onAdvanceBootcampSettingsTour && (
              <div className="pt-2 border-t border-[var(--sf-border)] flex justify-end">
                <button
                  type="button"
                  data-testid="settings-tour-controls-next"
                  onClick={() => {
                    playToggleFeedback(true);
                    onAdvanceBootcampSettingsTour();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[48px] rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-xs font-extrabold uppercase tracking-wider shadow-sm transition-colors"
                >
                  <span>Got It</span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            )}
          </section>

          {/* 3. 3-Stage FPS Battery Saver */}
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

          {/* 4b. Guided Bootcamp Tutorial Replay */}
          {onReplayBootcamp && (
            <section
              aria-label="Bootcamp Tutorial"
              className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <GraduationCap className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-display text-base font-bold uppercase tracking-wide text-[var(--sf-text)]">
                    Bootcamp Tutorial
                  </div>
                  <p className="text-xs text-[var(--sf-text-muted)] leading-snug">
                    Replay the guided 5-round training yard covering placement, upgrades, turret cloning, and synergy combos.
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="settings-replay-bootcamp-btn"
                onClick={() => {
                  playToggleFeedback(true);
                  onReplayBootcamp();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[48px] rounded-xl bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] text-xs font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors"
              >
                <GraduationCap className="w-4 h-4 shrink-0" />
                <span>Replay Bootcamp</span>
              </button>
            </section>
          )}

          {/* 4c. Save Data — Export / Import Save Code (temporary bridge before Cloud Save) */}
          {currentSave && onImportSave && (
            <section
              aria-label="Save Data Export and Import"
              data-testid="settings-save-data-section"
              className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] p-3.5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Database className="w-4 h-4 text-[var(--sf-secondary-text)] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-display text-base font-bold uppercase tracking-wide text-[var(--sf-text)]">
                      Save Data
                    </div>
                    <p className="text-xs text-[var(--sf-text-muted)] leading-snug">
                      {inMatch
                        ? 'Export anytime, or return to the Main Menu to import a save code.'
                        : 'Copy your save code to back up progress or move between devices before Cloud Save.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="settings-export-save-btn"
                  onClick={async () => {
                    const code = exportSaveCode(currentSave);
                    let copied = false;
                    try {
                      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                        await navigator.clipboard.writeText(code);
                        copied = true;
                      }
                    } catch {
                      copied = false;
                    }
                    if (!copied && typeof document !== 'undefined') {
                      try {
                        const ta = document.createElement('textarea');
                        ta.value = code;
                        ta.setAttribute('readonly', '');
                        ta.style.position = 'fixed';
                        ta.style.opacity = '0';
                        document.body.appendChild(ta);
                        ta.select();
                        copied = document.execCommand('copy');
                        document.body.removeChild(ta);
                      } catch {
                        copied = false;
                      }
                    }
                    setImportError(null);
                    setImportSuccess(null);
                    if (copied) {
                      getSharedAudio().playMenuToggle(true);
                      getSharedHaptics().uiTap();
                      setSaveCopied(true);
                      window.setTimeout(() => setSaveCopied(false), 2200);
                    } else {
                      setImportInput(code);
                      setImportError('Clipboard blocked — code placed in the box below to copy manually.');
                    }
                  }}
                  aria-label="Copy Save Code"
                  className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[48px] rounded-xl bg-[var(--sf-secondary-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)] text-xs font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors"
                >
                  {saveCopied ? (
                    <>
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span data-testid="settings-export-copied-badge">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Copy Save Code</span>
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-2 pt-1 border-t border-[var(--sf-border)]">
                <label
                  htmlFor="sf-import-save-input"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[var(--sf-text-muted)]"
                >
                  Import Save Code
                </label>
                <div className="flex flex-col sm:flex-row gap-2 min-w-0">
                  <textarea
                    id="sf-import-save-input"
                    data-testid="settings-import-save-input"
                    value={importInput}
                    disabled={inMatch}
                    onChange={(e) => {
                      setImportInput(e.target.value);
                      if (importError) setImportError(null);
                      if (importSuccess) setImportSuccess(null);
                      if (pendingImportSave) setPendingImportSave(null);
                    }}
                    rows={2}
                    spellCheck={false}
                    placeholder="Paste save code (starts with SF1:)"
                    className="w-full min-w-0 flex-1 rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] px-3 py-2 font-mono-num text-xs text-[var(--sf-text)] placeholder:text-[var(--sf-text-dim)] break-all resize-none focus:outline-none focus:border-[var(--sf-accent)] disabled:opacity-50"
                  />
                  <button
                    type="button"
                    data-testid="settings-import-save-btn"
                    disabled={inMatch}
                    onClick={() => {
                      const result = importSaveCode(importInput);
                      if (!result.ok) {
                        getSharedAudio().playError();
                        setPendingImportSave(null);
                        setImportSuccess(null);
                        setImportError(result.error);
                        return;
                      }
                      getSharedAudio().playMenuToggle(true);
                      getSharedHaptics().uiTap();
                      setImportError(null);
                      setImportSuccess(null);
                      setPendingImportSave(result.save);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[48px] rounded-xl bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-xs font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Import Save</span>
                  </button>
                </div>

                {importError && (
                  <p
                    role="alert"
                    data-testid="settings-import-error"
                    className="rounded-xl border border-[var(--sf-danger-border)] bg-[var(--sf-danger-soft)] px-3 py-2 text-xs font-semibold text-[var(--sf-danger-text)] leading-snug"
                  >
                    {importError}
                  </p>
                )}

                {importSuccess && (
                  <p
                    role="status"
                    data-testid="settings-import-success"
                    className="rounded-xl border border-[var(--sf-success-border)] bg-[var(--sf-success-soft)] px-3 py-2 text-xs font-semibold text-[var(--sf-success-text)] leading-snug"
                  >
                    {importSuccess}
                  </p>
                )}

                {pendingImportSave && (
                  <div
                    role="alertdialog"
                    aria-label="Confirm Save Overwrite"
                    data-testid="settings-import-confirm-panel"
                    className="rounded-xl border border-[var(--sf-warning-border)] bg-[var(--sf-warning-soft)] p-3 space-y-2.5"
                  >
                    <div className="text-xs text-[var(--sf-text)] leading-snug">
                      <strong className="text-[var(--sf-warning-text)]">Overwrite local progress?</strong>{' '}
                      Imported save has{' '}
                      <strong className="font-mono-num">
                        {getAvailableBiomass(pendingImportSave).toLocaleString()}
                      </strong>{' '}
                      Biomass and{' '}
                      <strong className="font-mono-num">
                        {getAvailableStars(pendingImportSave)}
                      </strong>{' '}
                      available Stars.
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-testid="settings-import-cancel-btn"
                        onClick={() => {
                          getSharedAudio().playMenuToggle(false);
                          getSharedHaptics().uiTap();
                          setPendingImportSave(null);
                        }}
                        className="flex-1 min-h-[48px] px-3 rounded-xl bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-xs font-bold uppercase tracking-wider transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        data-testid="settings-import-confirm-btn"
                        onClick={() => {
                          const target = pendingImportSave;
                          setPendingImportSave(null);
                          setImportInput('');
                          setImportError(null);
                          onImportSave(target);
                          setImportSuccess('Save imported successfully! All progress and settings updated.');
                          getSharedAudio().playDeployConfirm();
                          getSharedHaptics().place();
                        }}
                        className="flex-1 min-h-[48px] px-3 rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] text-xs font-extrabold uppercase tracking-wider transition-colors"
                      >
                        Confirm Overwrite
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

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
                {settings.debugHitboxes && (
                  <span className="font-mono-num text-[11px] font-extrabold uppercase text-[var(--sf-secondary-text)]">
                    · Hitboxes ON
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

                {/* DEBUG_HITBOXES Wireframe Audit Toggle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(settings.debugHitboxes)}
                  aria-label={`DEBUG_HITBOXES Wireframe ${settings.debugHitboxes ? 'ON' : 'OFF'}`}
                  data-testid="debug-hitboxes-toggle"
                  onClick={() => {
                    const next = !settings.debugHitboxes;
                    playToggleFeedback(next);
                    onUpdateSettings({ debugHitboxes: next });
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border text-left transition-colors min-h-[54px] ${
                    settings.debugHitboxes
                      ? 'bg-[var(--sf-secondary-soft)] border-[var(--sf-secondary)]'
                      : 'bg-[var(--sf-surface)] border-[var(--sf-border)] hover:border-[var(--sf-border-strong)]'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Crosshair
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        settings.debugHitboxes
                          ? 'text-[var(--sf-secondary-text)]'
                          : 'text-[var(--sf-text-muted)]'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="font-mono-num text-[13px] font-bold text-[var(--sf-text)]">
                        DEBUG_HITBOXES
                      </div>
                      <div className="text-xs text-[var(--sf-text-muted)] leading-snug">
                        Draws real collision hitboxes (solid 78–80% core) vs. outer sprite bounds (dashed) &amp; 48px+ mobile tap rings.
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-mono-num text-[11px] font-extrabold uppercase px-2.5 py-1 rounded shrink-0 ${
                      settings.debugHitboxes
                        ? 'bg-[var(--sf-secondary)] text-[var(--sf-accent-fg)]'
                        : 'bg-[var(--sf-surface-3)] text-[var(--sf-text-dim)]'
                    }`}
                  >
                    {settings.debugHitboxes ? 'ON' : 'OFF'}
                  </span>
                </button>

                {/* Replay First-Defeat Armoury Tour */}
                {onReplayArmouryTour && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-3 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)]">
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-[var(--sf-text)]">
                        Armoury Guided Tour
                      </div>
                      <div className="text-xs text-[var(--sf-text-muted)] leading-snug">
                        {inMatch
                          ? 'Return to the Main Menu to replay the Armoury spotlight tour.'
                          : 'Reset and replay the Main Menu nudge and 3-step Armoury spotlight tour.'}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="settings-replay-armoury-tour-btn"
                      disabled={inMatch}
                      onClick={() => {
                        const audio = getSharedAudio();
                        audio.unlockFromGesture();
                        audio.playMenuTab();
                        getSharedHaptics().uiTap();
                        onReplayArmouryTour();
                      }}
                      aria-label="Replay Armoury Tour"
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl border border-[var(--sf-accent-border)] bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-accent)] hover:text-[var(--sf-accent-fg)] text-[var(--sf-accent-text)] text-xs font-bold uppercase tracking-wider min-h-[48px] whitespace-nowrap shrink-0 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Replay Tour</span>
                    </button>
                  </div>
                )}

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
