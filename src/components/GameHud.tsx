import React from 'react';
import {
  BookOpen,
  Dna,
  FastForward,
  Maximize2,
  Menu,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Shield,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DEFAULT_PC_KEYBINDS,
  PcKeybindMap,
  formatKeybindLabel,
} from '../config/hotkeys';
import {
  HudSnapshot,
  NEXT_WAVE_COOLDOWN_SECONDS,
  SimSpeed,
} from '../config/types';
import { SpeedDial } from './SpeedDial';

interface TopHudBarProps {
  hud: HudSnapshot;
  adminMode?: boolean;
  showUndo?: boolean;
  onUndo?: () => void;
  onRequestRestart?: () => void;
  onToggleOrientation?: () => void;
  onToggleMute: () => void;
  onOpenFieldManual: () => void;
  onOpenMenu: () => void;
}

export const TopHudBar: React.FC<TopHudBarProps> = ({
  hud,
  adminMode = false,
  showUndo = false,
  onUndo,
  onRequestRestart,
  onToggleOrientation,
  onToggleMute,
  onOpenFieldManual,
  onOpenMenu,
}) => {
  const hpLow = hud.baseHp <= Math.ceil(hud.maxBaseHp * 0.35);
  const isEndless = hud.mode === 'endless';

  return (
    <div className="sf-safe-top-bar sf-safe-x-sym relative z-20 shrink-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2 gap-y-1 sm:gap-2 sm:px-4 min-h-10 sm:h-10 py-1 sm:py-0 [@media(max-height:500px)]:min-h-8 [@media(max-height:500px)]:py-0.5 bg-[var(--sf-surface)] border-b border-[var(--sf-border)]">
      {/* Left: Base HP, Cash, Wave / Endless status, Biomass (md+) */}
      <div className="flex items-center gap-2 sm:gap-4 shrink-0 min-w-0">
        <div
          className="flex items-center gap-1"
          aria-label={`Base HP ${hud.baseHp} of ${hud.maxBaseHp}`}
        >
          <Shield
            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
              hpLow ? 'text-red-500' : 'text-emerald-500'
            }`}
          />
          <span
            className={`font-mono-num text-[11px] sm:text-sm font-bold whitespace-nowrap ${
              hpLow ? 'text-red-500' : 'text-emerald-500'
            }`}
          >
            {hud.baseHp}
            <span className="text-[10px] sm:text-[11px] text-[var(--sf-text-muted)] font-normal">
              /{hud.maxBaseHp}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1" aria-label={`Cash $${hud.cash}`}>
          <span className="text-[var(--sf-accent-text)] font-mono-num text-[11px] sm:text-sm font-bold whitespace-nowrap">
            ${hud.cash}
          </span>
        </div>

        <div
          className="flex items-center gap-1 shrink-0 whitespace-nowrap"
          aria-label={
            hud.isPrepPhase
              ? isEndless
                ? 'Prep Phase Endless Mode'
                : `Prep Phase Wave 0 of ${hud.totalWaves}`
              : isEndless
                ? `Endless Wave ${hud.wave}`
                : `Wave ${hud.wave} of ${hud.totalWaves}`
          }
        >
          <span className="text-[10px] uppercase tracking-wider text-[var(--sf-text-muted)] hidden sm:inline">
            {hud.isPrepPhase
              ? 'Prep'
              : hud.waitingBetweenWaves && !hud.autoWave
                ? 'Ready'
                : isEndless
                  ? 'Endless'
                  : 'Wave'}
          </span>
          <span className="font-mono-num text-[11px] sm:text-sm font-bold text-[var(--sf-text)] whitespace-nowrap">
            {isEndless ? `W${hud.wave} · ∞` : `${hud.wave}/${hud.totalWaves}`}
          </span>
          {hud.isPrepPhase && (
            <span className="text-[10px] font-semibold text-[var(--sf-accent-text)] uppercase tracking-wide sm:hidden whitespace-nowrap">
              Prep
            </span>
          )}
        </div>

        <div
          data-testid="hud-biomass"
          className={`hidden md:flex items-center gap-1 text-[11px] font-mono-num rounded-md px-2 py-0.5 border ${
            adminMode
              ? 'text-[var(--sf-admin-text)] bg-fuchsia-500/15 border-fuchsia-500/50'
              : 'text-[var(--sf-bio-text)] bg-[var(--sf-success-soft)] border-[var(--sf-success-border)]'
          }`}
          aria-label={
            adminMode
              ? 'Biomass unlimited in Admin Mode'
              : `Biomass harvested ${hud.biomassEarned}`
          }
        >
          <Dna className="w-3.5 h-3.5 shrink-0" />
          <span className="font-bold">
            {adminMode ? '∞' : hud.biomassEarned.toLocaleString()}
          </span>
          {!adminMode && isEndless && (
            <span className="text-[10px] text-violet-500">
              /{hud.endlessBiomassThreshold.toLocaleString()}★
            </span>
          )}
        </div>
      </div>

      {/* Right: Optional ADMIN Badge + FPS & Swarm Telemetry + Field Manual + Mute + Menu */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0 ml-auto">
        {adminMode && (
          <span
            data-testid="hud-admin-badge"
            title="Admin Mode active — testing overrides enabled (real save untouched)"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-500/60 text-[var(--sf-admin-text)] font-mono-num text-[9px] sm:text-[10px] font-extrabold tracking-wide sm:tracking-wider uppercase select-none whitespace-nowrap"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-fuchsia-500 shrink-0" />
            <span>ADMIN</span>
          </span>
        )}
        <div
          className="flex items-center gap-1 text-[10px] sm:text-[11px] font-mono-num text-[var(--sf-text-secondary)] bg-[var(--sf-surface-2)] border border-[var(--sf-border)] rounded-md px-1.5 sm:px-2 py-0.5 whitespace-nowrap"
          aria-label={`Performance ${hud.fps} FPS and ${hud.activeEnemies} active enemies`}
        >
          <span
            className={
              hud.fps >= 50
                ? 'text-emerald-500 font-bold'
                : hud.fps >= 30
                  ? 'text-amber-500 font-bold'
                  : 'text-red-500 font-bold'
            }
          >
            {hud.fps}
            <span className="hidden sm:inline"> FPS</span>
          </span>
          <span className="text-[var(--sf-text-dim)]" aria-hidden="true">
            ·
          </span>
          <span className="text-rose-400 font-bold">
            {hud.activeEnemies.toLocaleString()}
            <span className="text-[var(--sf-text-muted)] font-normal hidden sm:inline">
              {' '}
              SWARM
            </span>
          </span>
        </div>

        {showUndo && (
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-undo-btn"
            disabled={(hud.undoCount ?? 0) === 0}
            onClick={(e) => {
              e.currentTarget.blur();
              onUndo?.();
            }}
            title={
              (hud.undoCount ?? 0) > 0
                ? `${hud.undoLabel ?? 'Undo last action'} (Ctrl+Z · 100% refund)`
                : 'No recent actions to undo (Ctrl+Z)'
            }
            aria-label={
              (hud.undoCount ?? 0) > 0
                ? `Undo last action, ${hud.undoCount} available`
                : 'Undo unavailable'
            }
            className={`inline-flex items-center gap-1 px-2 h-8 rounded-md border font-mono-num text-[11px] font-bold transition-colors whitespace-nowrap ${
              (hud.undoCount ?? 0) > 0
                ? 'bg-[var(--sf-warning-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]'
                : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)] text-[var(--sf-text-dim)] opacity-60 cursor-not-allowed'
            }`}
          >
            <Undo2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              Undo{(hud.undoCount ?? 0) > 0 ? ` (${hud.undoCount})` : ''}
            </span>
          </button>
        )}

        {onRequestRestart && (
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-quick-restart-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onRequestRestart();
            }}
            title="Quick Restart Level"
            aria-label="Quick Restart Level"
            className="relative w-8 md:w-auto md:px-2.5 h-8 flex items-center justify-center gap-1 rounded-md bg-[var(--sf-surface-2)] hover:bg-[var(--sf-danger-soft)] border border-[var(--sf-border)] hover:border-[var(--sf-danger-border)] text-[var(--sf-warning-text)] hover:text-[var(--sf-danger-text)] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline font-display text-xs font-bold uppercase tracking-wide">
              Restart
            </span>
          </button>
        )}

        <button
          type="button"
          tabIndex={-1}
          data-testid="open-field-manual-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenFieldManual();
          }}
          title="Field Manual (Enemy Encyclopedia)"
          aria-label="Open Field Manual"
          className="w-8 md:w-auto md:px-2.5 h-8 flex items-center justify-center gap-1 rounded-md bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-accent-text)] transition-colors whitespace-nowrap"
        >
          <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline font-display text-xs font-bold uppercase tracking-wide text-[var(--sf-text)]">
            Manual
          </span>
        </button>

        {onToggleOrientation && (
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-rotate-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleOrientation();
            }}
            title="Switch Portrait / Landscape"
            aria-label="Switch Portrait or Landscape orientation"
            className="lg:hidden w-8 h-8 [@media(max-height:500px)]:w-7 [@media(max-height:500px)]:h-7 flex items-center justify-center rounded-md bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)] transition-colors whitespace-nowrap"
          >
            <RotateCw className="w-4 h-4 [@media(max-height:500px)]:w-3.5 [@media(max-height:500px)]:h-3.5 shrink-0" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-mute-toggle"
          aria-pressed={hud.muted}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          title={hud.muted ? 'Unmute all audio (M)' : 'Mute all audio (M)'}
          aria-label={hud.muted ? 'Unmute all audio' : 'Mute all audio'}
          className={`w-8 md:w-auto md:px-2.5 h-8 [@media(max-height:500px)]:h-7 flex items-center justify-center gap-1 rounded-md border transition-colors whitespace-nowrap ${
            hud.muted
              ? 'bg-[var(--sf-danger-soft)] border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]'
              : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text)]'
          }`}
        >
          {hud.muted ? (
            <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span className="hidden md:inline font-display text-xs font-bold uppercase tracking-wide">
            {hud.muted ? 'Muted' : 'Audio'}
          </span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="open-sector-menu-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenMenu();
          }}
          title="Open sector menu (Esc)"
          aria-label="Open sector menu"
          className="w-8 md:w-auto md:px-2.5 h-8 [@media(max-height:500px)]:h-7 flex items-center justify-center gap-1 rounded-md bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] transition-colors whitespace-nowrap"
        >
          <Menu className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline font-display text-xs font-bold uppercase tracking-wide">
            Menu
          </span>
        </button>
      </div>
    </div>
  );
};

interface BottomHudBarProps {
  hud: HudSnapshot;
  speedDialOpen?: boolean;
  onSpeedDialOpenChange?: (open: boolean) => void;
  onSetSpeed: (speed: SimSpeed) => void;
  onToggleEmergencyPause: () => void;
  onToggleAutoWave: () => void;
  onCallWave: () => void;
  pcKeybinds?: PcKeybindMap;
}

export const BottomHudBar: React.FC<BottomHudBarProps> = ({
  hud,
  speedDialOpen,
  onSpeedDialOpenChange,
  onSetSpeed,
  onToggleEmergencyPause,
  onToggleAutoWave,
  onCallWave,
  pcKeybinds = DEFAULT_PC_KEYBINDS,
}) => {
  const isPaused = hud.screen === 'paused' || hud.speed === 0;
  const hasBonus = hud.earlyCallBonus > 0;
  const isFinalWaveReached =
    hud.mode !== 'endless' && hud.wave >= hud.totalWaves;
  const callWaveCooldown = Math.max(0, hud.callWaveCooldown ?? 0);
  const isOnCallCooldown =
    !hud.isPrepPhase && !isFinalWaveReached && callWaveCooldown > 0;
  const callCooldownSeconds = Math.max(1, Math.ceil(callWaveCooldown));
  const callCooldownPct = Math.max(
    0,
    Math.min(100, (callWaveCooldown / NEXT_WAVE_COOLDOWN_SECONDS) * 100)
  );
  const pauseKeyLabel = formatKeybindLabel(pcKeybinds.pause);
  const callWaveKeyLabel = formatKeybindLabel(pcKeybinds.call_wave);
  const callWaveTooltip = hud.isPrepPhase
    ? `Start Wave 1 (${callWaveKeyLabel})`
    : isOnCallCooldown
      ? `Next wave ready in ${callCooldownSeconds} second${callCooldownSeconds === 1 ? '' : 's'} (${callWaveKeyLabel})`
      : !hud.canCallWave
        ? isFinalWaveReached
          ? 'Final Wave'
          : 'Clear current wave first'
        : `Call next wave (${callWaveKeyLabel}) · Bonus +$${hud.earlyCallBonus}`;

  return (
    <div className="sf-safe-bottom-bar sf-safe-x-sym relative z-30 shrink-0 flex items-center justify-between gap-1.5 sm:gap-2 sm:px-4 h-12 [@media(max-height:500px)]:h-10 bg-[var(--sf-surface)] border-t border-[var(--sf-border)]">
      {/* Bottom-Left Cluster: Radial Speed Dial + 1-Tap Emergency Pause Button */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <SpeedDial
          speed={hud.speed}
          isPaused={hud.screen === 'paused'}
          open={speedDialOpen}
          onOpenChange={onSpeedDialOpenChange}
          onSelectSpeed={onSetSpeed}
          pcKeybinds={pcKeybinds}
        />

        <button
          type="button"
          tabIndex={-1}
          data-testid="emergency-pause-btn"
          data-paused={isPaused ? 'true' : 'false'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleEmergencyPause();
          }}
          title={
            isPaused
              ? `Resume simulation at previous speed (${pauseKeyLabel})`
              : `Emergency Pause (0x) (${pauseKeyLabel})`
          }
          aria-label={
            isPaused
              ? `Resume simulation (${pauseKeyLabel})`
              : `Emergency Pause (${pauseKeyLabel})`
          }
          className={`flex items-center justify-center gap-1 h-9 px-2.5 sm:px-3 rounded-lg border font-mono-num text-xs font-extrabold transition-all select-none ${
            isPaused
              ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white shadow-lg'
              : 'bg-[var(--sf-warning-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]'
          }`}
        >
          {isPaused ? (
            <Play className="w-4 h-4 fill-current shrink-0" />
          ) : (
            <Pause className="w-4 h-4 fill-current shrink-0" />
          )}
          <span className="hidden sm:inline uppercase tracking-wide">
            {isPaused ? 'Resume' : 'Pause'}
          </span>
        </button>
      </div>

      {/* Right: Auto-Wave Toggle + Start Wave 1 / Call Next Wave */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          tabIndex={-1}
          data-testid="auto-wave-toggle"
          aria-pressed={hud.autoWave}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleAutoWave();
          }}
          title={
            hud.autoWave
              ? 'Auto-Start Waves ON: starts next wave ~1.5s after clearing (no early bonus)'
              : 'Auto-Start Waves OFF: waits between waves until you tap Next Wave'
          }
          aria-label={`Auto-start waves ${hud.autoWave ? 'ON' : 'OFF'}`}
          className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-3 h-9 rounded-lg border font-mono-num text-[11px] sm:text-xs font-bold tracking-tight uppercase transition-colors whitespace-nowrap select-none ${
            hud.autoWave
              ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-500/70 text-emerald-500'
              : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-muted)]'
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              hud.autoWave ? 'bg-emerald-400' : 'bg-[var(--sf-text-dim)]'
            }`}
          />
          <span>{hud.autoWave ? 'AUTO: ON' : 'AUTO: OFF'}</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="call-wave-btn"
          data-cooldown={isOnCallCooldown ? 'true' : 'false'}
          disabled={!hud.canCallWave || isOnCallCooldown}
          onClick={(e) => {
            e.currentTarget.blur();
            if (isOnCallCooldown) return;
            onCallWave();
          }}
          title={callWaveTooltip}
          aria-label={callWaveTooltip}
          className={`relative overflow-hidden flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 h-9 rounded-lg text-xs sm:text-sm font-display font-bold tracking-wide uppercase transition-colors whitespace-nowrap ${
            !hud.canCallWave || isOnCallCooldown
              ? 'bg-[var(--sf-surface-3)] text-[var(--sf-text-dim)] border border-[var(--sf-border)] cursor-not-allowed'
              : hud.isPrepPhase
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white active:scale-[0.98]'
                : hud.waitingBetweenWaves
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white active:scale-[0.98]'
                  : 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] active:scale-[0.98]'
          }`}
        >
          {isOnCallCooldown && (
            <span
              aria-hidden="true"
              data-testid="call-wave-cooldown-fill"
              className="absolute inset-y-0 left-0 bg-[var(--sf-accent)]/25 transition-[width] duration-100 ease-linear pointer-events-none"
              style={{ width: `${callCooldownPct}%` }}
            />
          )}
          <span className="relative z-10 flex items-center gap-1 sm:gap-1.5">
            {hud.isPrepPhase ? (
              <>
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>Start Wave 1</span>
              </>
            ) : isOnCallCooldown ? (
              <>
                <FastForward className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 opacity-60" />
                <span>
                  {hud.mode === 'endless' ? `Wave ${hud.wave + 1}` : 'Next Wave'}
                </span>
                <span
                  data-testid="call-wave-cooldown-timer"
                  className="font-mono-num text-[10px] sm:text-xs px-1.5 py-0.5 rounded leading-none bg-[var(--sf-surface)]/80 border border-[var(--sf-border)] text-[var(--sf-text)] font-extrabold"
                >
                  {callCooldownSeconds}s
                </span>
              </>
            ) : !hud.canCallWave ? (
              <span>{isFinalWaveReached ? 'Final Wave' : 'Wave Active'}</span>
            ) : (
              <>
                <FastForward className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>
                  {hud.mode === 'endless' ? `Wave ${hud.wave + 1}` : 'Next Wave'}
                </span>
                <span
                  data-testid="early-bonus-readout"
                  data-zero={hasBonus ? 'false' : 'true'}
                  className={`font-mono-num text-[10px] sm:text-xs px-1 py-0.5 rounded leading-none transition-colors ${
                    hasBonus
                      ? 'bg-[var(--sf-surface)]/25 font-extrabold'
                      : 'bg-[var(--sf-surface)]/20 opacity-80 font-semibold'
                  }`}
                >
                  (+${hud.earlyCallBonus})
                </span>
              </>
            )}
          </span>
        </button>
      </div>
    </div>
  );
};

interface ResetViewButtonProps {
  cameraZoom: number;
  cameraPanned: boolean;
  lifted?: boolean;
  onResetView: () => void;
}

export const ResetViewButton: React.FC<ResetViewButtonProps> = ({
  cameraZoom,
  cameraPanned,
  lifted = false,
  onResetView,
}) => (
  <button
    type="button"
    tabIndex={-1}
    onClick={(e) => {
      e.currentTarget.blur();
      onResetView();
    }}
    title="Reset camera view to fit map"
    aria-label="Reset View"
    className={`absolute left-2.5 z-20 flex items-center gap-1.5 px-2.5 h-9 rounded-lg border text-xs font-mono-num font-semibold transition-all shadow-lg ${
      lifted ? 'bottom-[74px] sm:bottom-2.5' : 'bottom-2.5'
    } ${
      cameraPanned
        ? 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]'
        : 'bg-[var(--sf-surface)]/92 hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
    }`}
  >
    <Maximize2 className="w-3.5 h-3.5 shrink-0" />
    <span>{cameraZoom.toFixed(1)}x</span>
  </button>
);
