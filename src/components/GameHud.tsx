import React from 'react';
import {
  BookOpen,
  Dna,
  FastForward,
  Maximize2,
  Menu,
  Pause,
  Play,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HudSnapshot, SimSpeed } from '../config/types';
import { SpeedDial } from './SpeedDial';

interface TopHudBarProps {
  hud: HudSnapshot;
  adminMode?: boolean;
  onToggleMute: () => void;
  onOpenFieldManual: () => void;
  onOpenMenu: () => void;
}

export const TopHudBar: React.FC<TopHudBarProps> = ({
  hud,
  adminMode = false,
  onToggleMute,
  onOpenFieldManual,
  onOpenMenu,
}) => {
  const hpLow = hud.baseHp <= Math.ceil(hud.maxBaseHp * 0.35);
  const isEndless = hud.mode === 'endless';

  return (
    <div className="relative z-20 shrink-0 flex items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-4 h-10 [@media(max-height:460px)]:h-9 bg-[#0d131b] border-b border-[#223041]">
      {/* Left: Base HP, Cash, Wave / Endless status, Biomass (md+) */}
      <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
        <div
          className="flex items-center gap-1"
          aria-label={`Base HP ${hud.baseHp} of ${hud.maxBaseHp}`}
        >
          <Shield
            className={`w-4 h-4 shrink-0 ${
              hpLow ? 'text-red-500' : 'text-emerald-400'
            }`}
          />
          <span
            className={`font-mono-num text-xs sm:text-sm font-bold ${
              hpLow ? 'text-red-400' : 'text-emerald-300'
            }`}
          >
            {hud.baseHp}
            <span className="text-[11px] text-slate-400 font-normal">
              /{hud.maxBaseHp}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1" aria-label={`Cash $${hud.cash}`}>
          <span className="text-amber-400 font-mono-num text-xs sm:text-sm font-bold">
            ${hud.cash}
          </span>
        </div>

        <div
          className="flex items-center gap-1"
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
          <span className="text-[10px] uppercase tracking-wider text-slate-400 hidden sm:inline">
            {hud.isPrepPhase
              ? 'Prep'
              : hud.waitingBetweenWaves && !hud.autoWave
                ? 'Ready'
                : isEndless
                  ? 'Endless'
                  : 'Wave'}
          </span>
          <span className="font-mono-num text-xs sm:text-sm font-bold text-slate-100 whitespace-nowrap">
            {isEndless ? `W${hud.wave} · ∞` : `${hud.wave}/${hud.totalWaves}`}
          </span>
          {hud.isPrepPhase && (
            <span className="text-[10px] font-semibold text-amber-300 uppercase tracking-wide sm:hidden">
              Prep
            </span>
          )}
        </div>

        <div
          data-testid="hud-biomass"
          className={`hidden md:flex items-center gap-1 text-[11px] font-mono-num rounded-md px-2 py-0.5 border ${
            adminMode
              ? 'text-amber-200 bg-fuchsia-950/40 border-fuchsia-400/55'
              : 'text-emerald-200/90 bg-[#11201f] border-emerald-500/35'
          }`}
          aria-label={
            adminMode
              ? 'Biomass unlimited in Admin Mode'
              : `Biomass harvested ${hud.biomassEarned}`
          }
        >
          <Dna
            className={`w-3.5 h-3.5 shrink-0 ${
              adminMode ? 'text-fuchsia-300' : 'text-emerald-400'
            }`}
          />
          <span
            className={`font-bold ${
              adminMode ? 'text-amber-200' : 'text-emerald-300'
            }`}
          >
            {adminMode ? '∞' : hud.biomassEarned.toLocaleString()}
          </span>
          {!adminMode && isEndless && (
            <span className="text-[10px] text-violet-300">
              /{hud.endlessBiomassThreshold.toLocaleString()}★
            </span>
          )}
        </div>
      </div>

      {/* Right: Optional ADMIN Badge + FPS & Swarm Telemetry + Field Manual + Mute + Menu */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {adminMode && (
          <span
            data-testid="hud-admin-badge"
            title="Admin Mode active — testing overrides enabled (real save untouched)"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-gradient-to-r from-amber-500/20 to-fuchsia-500/25 border border-fuchsia-400/70 text-amber-200 font-mono-num text-[10px] font-extrabold tracking-wider uppercase select-none"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-fuchsia-400 shrink-0" />
            <span>ADMIN</span>
          </span>
        )}
        <div
          className="flex items-center gap-1 text-[11px] font-mono-num text-slate-300 bg-[#141d28] border border-[#263445] rounded-md px-1.5 sm:px-2 py-0.5"
          aria-label={`Performance ${hud.fps} FPS and ${hud.activeEnemies} active enemies`}
        >
          <span
            className={
              hud.fps >= 50
                ? 'text-emerald-400 font-bold'
                : hud.fps >= 30
                  ? 'text-amber-400 font-bold'
                  : 'text-red-400 font-bold'
            }
          >
            {hud.fps}
            <span className="hidden sm:inline"> FPS</span>
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="text-rose-300 font-bold">
            {hud.activeEnemies.toLocaleString()}
            <span className="text-slate-400 font-normal hidden sm:inline">
              {' '}
              SWARM
            </span>
          </span>
        </div>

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
          className="w-8 h-8 flex items-center justify-center rounded-md bg-[#16202c] hover:bg-[#1f2c3c] border border-[#2a394b] text-amber-300 transition-colors"
        >
          <BookOpen className="w-4 h-4" />
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
          className="w-8 h-8 flex items-center justify-center rounded-md bg-[#16202c] hover:bg-[#1f2c3c] border border-[#2a394b] text-slate-200 transition-colors"
        >
          {hud.muted ? (
            <VolumeX className="w-4 h-4 text-slate-400" />
          ) : (
            <Volume2 className="w-4 h-4 text-slate-200" />
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="open-sector-menu-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenMenu();
          }}
          aria-label="Open sector menu"
          className="w-8 h-8 flex items-center justify-center rounded-md bg-[#16202c] hover:bg-[#1f2c3c] border border-[#2a394b] text-slate-300 transition-colors"
        >
          <Menu className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

interface BottomHudBarProps {
  hud: HudSnapshot;
  onSetSpeed: (speed: SimSpeed) => void;
  onToggleEmergencyPause: () => void;
  onToggleAutoWave: () => void;
  onCallWave: () => void;
}

export const BottomHudBar: React.FC<BottomHudBarProps> = ({
  hud,
  onSetSpeed,
  onToggleEmergencyPause,
  onToggleAutoWave,
  onCallWave,
}) => {
  const isPaused = hud.screen === 'paused' || hud.speed === 0;
  const hasBonus = hud.earlyCallBonus > 0;

  return (
    <div className="relative z-30 shrink-0 flex items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-4 h-12 [@media(max-height:460px)]:h-10 bg-[#0d131b] border-t border-[#223041]">
      {/* Bottom-Left Cluster: Radial Speed Dial + 1-Tap Emergency Pause Button */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <SpeedDial
          speed={hud.speed}
          isPaused={hud.screen === 'paused'}
          onSelectSpeed={onSetSpeed}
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
              ? 'Resume simulation at previous speed'
              : 'Emergency Pause (0x)'
          }
          aria-label={isPaused ? 'Resume simulation' : 'Emergency Pause'}
          className={`flex items-center justify-center gap-1 h-9 px-2.5 sm:px-3 rounded-lg border font-mono-num text-xs font-extrabold transition-all select-none ${
            isPaused
              ? 'bg-emerald-500 hover:bg-emerald-400 border-emerald-300 text-slate-950 shadow-lg'
              : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/70 text-amber-300'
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
              ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/70 text-emerald-300'
              : 'bg-[#141d28] hover:bg-[#1c2838] border-[#2c3c50] text-slate-400'
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              hud.autoWave ? 'bg-emerald-400' : 'bg-slate-500'
            }`}
          />
          <span>{hud.autoWave ? 'AUTO: ON' : 'AUTO: OFF'}</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="call-wave-btn"
          disabled={!hud.canCallWave}
          onClick={(e) => {
            e.currentTarget.blur();
            onCallWave();
          }}
          aria-label={
            hud.isPrepPhase
              ? 'Start Wave 1'
              : !hud.canCallWave
                ? 'Final Wave'
                : `Call next wave, bonus $${hud.earlyCallBonus}`
          }
          className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 h-9 rounded-lg text-xs sm:text-sm font-display font-bold tracking-wide uppercase transition-colors whitespace-nowrap ${
            !hud.canCallWave
              ? 'bg-[#141d28] text-slate-500 border border-[#223041] cursor-not-allowed'
              : hud.isPrepPhase
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 active:scale-[0.98]'
                : hud.waitingBetweenWaves
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 active:scale-[0.98]'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950 active:scale-[0.98]'
          }`}
        >
          {hud.isPrepPhase ? (
            <>
              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              <span>Start Wave 1</span>
            </>
          ) : !hud.canCallWave ? (
            <span>Final Wave</span>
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
                    ? 'bg-slate-950/15 text-slate-950 font-extrabold'
                    : 'bg-slate-950/65 text-slate-400 font-semibold'
                }`}
              >
                (+${hud.earlyCallBonus})
              </span>
            </>
          )}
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
        ? 'bg-[#152230] hover:bg-[#1e3044] border-sky-400/70 text-sky-200'
        : 'bg-[#101720]/90 hover:bg-[#182230] border-[#263547] text-slate-300'
    }`}
  >
    <Maximize2 className="w-3.5 h-3.5 shrink-0" />
    <span>{cameraZoom.toFixed(1)}x</span>
  </button>
);
