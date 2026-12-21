import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Dna,
  Flag,
  History,
  Home,
  Play,
  RotateCcw,
  Skull,
  Sliders,
} from 'lucide-react';
import { CURRENT_VERSION } from '../config/changelog';
import { LEVEL_BY_ID, LEVEL_DEFS } from '../config/levels';
import { HudSnapshot, RunOutcome } from '../config/types';
import { StarGlyph } from './TowerGlyph';

function formatModeLabel(mode: HudSnapshot['mode']): string {
  if (mode === 'hardcore') return 'Hardcore Mode';
  if (mode === 'endless') return 'Endless Mode';
  return 'Normal Mode';
}

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onOpenFieldManual: () => void;
  onOpenChangelog: () => void;
  onRetireEndless?: () => void;
  onRestart: () => void;
  onQuitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onOpenFieldManual,
  onOpenChangelog,
  onRetireEndless,
  onRestart,
  onQuitToTitle,
}) => (
  <div
    data-testid="sector-menu-modal"
    className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#070a0f]/82"
    role="dialog"
    aria-modal="true"
    aria-label="Game Paused"
  >
    <div className="w-full max-w-sm bg-[#111821] border border-[#2a394b] rounded-xl p-5 shadow-2xl">
      <div className="flex items-center justify-between gap-2 mb-1">
        <h2 className="font-display text-2xl font-bold tracking-wide text-slate-100">
          Paused
        </h2>
        <button
          type="button"
          data-testid="pause-version-badge"
          onClick={onOpenChangelog}
          aria-label={`Version ${CURRENT_VERSION} — Open Update Log`}
          title="View Update Log"
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#141e2a] hover:bg-[#1c2a3a] border border-[#2a394b] hover:border-sky-400/60 font-mono-num text-[11px] font-semibold text-sky-300 transition-colors"
        >
          <span>{CURRENT_VERSION}</span>
        </button>
      </div>
      <p className="text-xs text-slate-400 mb-4">
        {hud.levelName} · {formatModeLabel(hud.mode)} ·{' '}
        {hud.mode === 'endless'
          ? `Wave ${hud.wave} · Endless`
          : `Wave ${hud.wave}/${hud.totalWaves}`}
      </p>

      <div className="grid grid-cols-3 gap-2 mb-5 text-center bg-[#0d131b] border border-[#1f2b3a] rounded-lg p-3">
        <div>
          <div className="font-mono-num text-base font-bold text-emerald-400">
            {hud.baseHp}/{hud.maxBaseHp}
          </div>
          <div className="text-[10px] text-slate-400">Base HP</div>
        </div>
        <div>
          <div className="font-mono-num text-base font-bold text-slate-100">
            {hud.totalKills.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-400">Kills</div>
        </div>
        <div>
          <div className="font-mono-num text-base font-bold text-emerald-300">
            {hud.biomassEarned.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-400">Biomass</div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-base font-extrabold uppercase tracking-wider min-h-[46px]"
        >
          <Play className="w-4 h-4 fill-current" />
          Resume
        </button>
        {hud.mode === 'endless' && onRetireEndless && hud.biomassEarned > 0 && (
          <button
            type="button"
            data-testid="retire-endless-btn"
            onClick={onRetireEndless}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/35 border border-emerald-400/60 text-emerald-200 text-sm font-bold min-h-[44px]"
          >
            <Flag className="w-4 h-4 text-emerald-300" />
            Retire &amp; Bank Biomass (+{hud.biomassEarned.toLocaleString()})
          </button>
        )}
        <button
          type="button"
          onClick={onOpenFieldManual}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#192431] hover:bg-[#223041] border border-[#2c3d51] text-amber-200 text-sm font-semibold min-h-[44px]"
        >
          <BookOpen className="w-4 h-4 text-amber-400" />
          Field Manual
        </button>
        <button
          type="button"
          data-testid="pause-update-log-btn"
          onClick={onOpenChangelog}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#192431] hover:bg-[#223041] border border-[#2c3d51] text-sky-200 text-sm font-semibold min-h-[44px]"
        >
          <History className="w-4 h-4 text-sky-400" />
          Update Log
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#192431] hover:bg-[#223041] border border-[#2c3d51] text-slate-100 text-sm font-semibold min-h-[44px]"
        >
          <RotateCcw className="w-4 h-4" />
          Restart Sector
        </button>
        <button
          type="button"
          onClick={onQuitToTitle}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#141c26] hover:bg-[#1b2634] border border-[#233041] text-slate-300 text-sm font-semibold min-h-[44px]"
        >
          <Home className="w-4 h-4" />
          Campaign Map
        </button>
      </div>
    </div>
  </div>
);

interface OutcomeModalProps {
  outcome: RunOutcome;
  onReplay: () => void;
  onNextLevel: (nextLevelId: string) => void;
  onOpenSkillTree: () => void;
  onQuitToTitle: () => void;
}

export const OutcomeModal: React.FC<OutcomeModalProps> = ({
  outcome,
  onReplay,
  onNextLevel,
  onOpenSkillTree,
  onQuitToTitle,
}) => {
  const levelDef = LEVEL_BY_ID[outcome.levelId] ?? LEVEL_DEFS[0];
  const nextLevel = LEVEL_DEFS[levelDef.index + 1] ?? null;

  const mins = Math.floor(outcome.elapsedSeconds / 60);
  const secs = Math.floor(outcome.elapsedSeconds % 60);
  const formattedTime = `${mins}:${secs.toString().padStart(2, '0')}`;

  // Dedicated Defeat / Base Breached (or Retired Endless) Overlay
  if (!outcome.victory) {
    const waveSubtitle =
      outcome.mode === 'endless'
        ? `Wave ${outcome.waveReached} · Endless`
        : `Wave ${outcome.waveReached} / ${outcome.totalWaves}`;
    const isRetired = Boolean(outcome.retired);

    return (
      <div
        data-testid="defeat-overlay"
        className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#07090e]/84"
        role="dialog"
        aria-modal="true"
        aria-label={isRetired ? 'Endless Run Banked' : 'Base Breached'}
      >
        <div
          className={`w-full max-w-md bg-[#11161f] border-2 rounded-xl p-5 sm:p-6 shadow-2xl ${
            isRetired ? 'border-violet-500/65' : 'border-red-500/60'
          }`}
        >
          <div className="flex items-start justify-between gap-2 mb-1">
            <div className="flex items-center gap-2">
              {isRetired ? (
                <Flag className="w-6 h-6 text-violet-400 shrink-0" />
              ) : (
                <Skull className="w-6 h-6 text-red-400 shrink-0" />
              )}
              <h2
                className={`font-display text-3xl font-extrabold tracking-wide uppercase ${
                  isRetired ? 'text-violet-300' : 'text-red-400'
                }`}
              >
                {isRetired ? 'RUN BANKED' : 'BASE BREACHED'}
              </h2>
            </div>
            {outcome.isPersonalBest && (
              <span
                data-testid="personal-best-badge"
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-500/20 border border-amber-400/60 text-amber-300 text-[11px] font-mono-num font-bold uppercase shrink-0"
              >
                <Award className="w-3.5 h-3.5" />
                Personal Best
              </span>
            )}
          </div>

          <p className="text-xs text-slate-300 mb-4">
            {outcome.levelName} · {formatModeLabel(outcome.mode)} ·{' '}
            <span
              className={`font-mono-num font-bold ${
                isRetired ? 'text-violet-300' : 'text-red-300'
              }`}
            >
              {waveSubtitle}
            </span>
          </p>

          {/* Defeat Run Stats: Kills, Biomass Earned, Banked Total */}
          <div className="grid grid-cols-3 gap-2 mb-4 text-center bg-[#0b1017] border border-[#222b3a] rounded-lg p-3">
            <div>
              <div
                data-testid="defeat-kills"
                className="font-mono-num text-lg font-bold text-slate-100"
              >
                {outcome.totalKills.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-400 uppercase">Kills</div>
            </div>
            <div>
              <div
                data-testid="defeat-biomass"
                className="font-mono-num text-lg font-bold text-emerald-400"
              >
                +{outcome.biomassEarned.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-400 uppercase">
                Biomass Earned
              </div>
            </div>
            <div>
              <div
                data-testid="defeat-biomass-bank"
                className="font-mono-num text-lg font-bold text-emerald-200 flex items-center justify-center gap-1"
              >
                <Dna className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{outcome.biomassBankAfter.toLocaleString()}</span>
              </div>
              <div className="text-[10px] text-slate-400 uppercase">
                Banked Total
              </div>
            </div>
          </div>

          {outcome.mode === 'endless' && (
            <div className="flex items-center justify-between gap-2 bg-[#141322] border border-violet-500/40 rounded-lg px-3 py-2 mb-4 text-xs">
              <span className="text-violet-200">
                {levelDef.challenges.endlessLabel}
              </span>
              <StarGlyph filled={outcome.starsEarnedThisRun.endlessStar} endless />
            </div>
          )}

          {/* Primary RETRY + Skill Tree / MENU Actions */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              data-testid="defeat-retry-btn"
              data-start="true"
              onClick={onReplay}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-display text-lg font-extrabold uppercase tracking-wider min-h-[48px]"
            >
              <RotateCcw className="w-4 h-4 stroke-[2.5]" />
              <span>RETRY</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="defeat-skills-btn"
                onClick={onOpenSkillTree}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#142523] hover:bg-[#1b3330] border border-emerald-500/45 text-emerald-200 text-xs font-semibold min-h-[44px]"
              >
                <Sliders className="w-4 h-4 text-emerald-400" />
                Skill Tree
              </button>
              <button
                type="button"
                data-testid="defeat-menu-btn"
                onClick={onQuitToTitle}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#141c26] hover:bg-[#1b2634] border border-[#233041] text-slate-200 text-xs font-bold uppercase tracking-wider min-h-[44px]"
              >
                <Home className="w-4 h-4" />
                MENU
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Victory Overlay
  return (
    <div
      data-testid="victory-overlay"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#070a0f]/86"
      role="dialog"
      aria-modal="true"
      aria-label="Sector Cleared"
    >
      <div className="w-full max-w-md bg-[#111821] border border-emerald-500/50 rounded-xl p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-2 mb-1">
          <h2 className="font-display text-3xl font-extrabold tracking-wide text-emerald-400">
            Sector Cleared
          </h2>
          <div className="flex items-center gap-1.5 shrink-0">
            {outcome.isPersonalBest && (
              <span
                data-testid="personal-best-badge"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/55 text-amber-300 text-[10px] font-mono-num font-bold uppercase"
              >
                <Award className="w-3 h-3" />
                Personal Best
              </span>
            )}
            {outcome.newStarsCount > 0 && (
              <span className="font-mono-num text-sm font-bold text-amber-400">
                +{outcome.newStarsCount}★
              </span>
            )}
          </div>
        </div>
        <p className="text-xs text-slate-400 mb-4">
          {outcome.levelName} · {formatModeLabel(outcome.mode)} · Wave{' '}
          {outcome.waveReached}/{outcome.totalWaves} · Clear Time{' '}
          <span className="font-mono-num text-slate-200 font-semibold">
            {formattedTime}
          </span>
        </p>

        {/* Kills, Biomass Earned, Banked Total, Core HP */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4 text-center bg-[#0d131b] border border-[#1f2b3a] rounded-lg p-3">
          <div>
            <div className="font-mono-num text-base font-bold text-slate-100">
              {outcome.totalKills.toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-400">Kills</div>
          </div>
          <div>
            <div className="font-mono-num text-base font-bold text-emerald-400">
              +{outcome.biomassEarned.toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-400">
              Biomass
              {outcome.victoryBiomassBonus > 0
                ? ` (+${outcome.victoryBiomassBonus})`
                : ''}
            </div>
          </div>
          <div>
            <div className="font-mono-num text-base font-bold text-emerald-200">
              {outcome.biomassBankAfter.toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-400">Banked</div>
          </div>
          <div>
            <div className="font-mono-num text-base font-bold text-sky-300">
              {outcome.baseHp}/{outcome.maxBaseHp}
            </div>
            <div className="text-[10px] text-slate-400">Core HP</div>
          </div>
        </div>

        {/* 5-Star Challenge Breakdown */}
        <div className="bg-[#0d131b] border border-[#1f2b3a] rounded-lg p-3 mb-5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-200">
              {levelDef.challenges.normalClearLabel}
            </span>
            <StarGlyph filled={outcome.starsEarnedThisRun.normalClear} />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-200">
              {levelDef.challenges.perfectHpLabel}
            </span>
            <StarGlyph filled={outcome.starsEarnedThisRun.perfectHp} />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-200">
              {levelDef.challenges.speedClearLabel}
            </span>
            <StarGlyph filled={outcome.starsEarnedThisRun.speedClear} />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-200">
              {levelDef.challenges.hardcoreLabel}
            </span>
            <StarGlyph filled={outcome.starsEarnedThisRun.hardcoreClear} hardcore />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-violet-200/90">
              {levelDef.challenges.endlessLabel}
            </span>
            <StarGlyph filled={outcome.starsEarnedThisRun.endlessStar} endless />
          </div>
        </div>

        {/* Primary Actions */}
        <div className="flex flex-col gap-2.5">
          {nextLevel ? (
            <button
              type="button"
              data-start="true"
              onClick={() => onNextLevel(nextLevel.id)}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-lg font-extrabold uppercase tracking-wider min-h-[48px]"
            >
              <span>Next Sector: {nextLevel.name}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onReplay}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-lg font-extrabold uppercase tracking-wider min-h-[48px]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenSkillTree}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#142523] hover:bg-[#1b3330] border border-emerald-500/45 text-emerald-200 text-xs font-semibold min-h-[44px]"
            >
              <Sliders className="w-4 h-4 text-emerald-400" />
              Skill Tree
            </button>
            <button
              type="button"
              onClick={onQuitToTitle}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#141c26] hover:bg-[#1b2634] border border-[#233041] text-slate-300 text-xs font-semibold min-h-[44px]"
            >
              <Home className="w-4 h-4" />
              MENU
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
