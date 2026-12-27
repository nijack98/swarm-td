import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Dna,
  Flag,
  GraduationCap,
  Home,
  Package,
  Palette,
  Play,
  RotateCcw,
  ScrollText,
  Settings,
  SkipForward,
  Skull,
  Sliders,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CURRENT_VERSION } from '../config/changelog';
import { LEVEL_BY_ID, LEVEL_DEFS } from '../config/levels';
import { SUPPLY_CRATE_TIER_BY_ID } from '../config/supplyCrates';
import { getThemePalette } from '../config/themes';
import { HudSnapshot, LevelDef, RunOutcome } from '../config/types';
import { StarGlyph } from './TowerGlyph';

function formatModeLabel(mode: HudSnapshot['mode']): string {
  if (mode === 'hardcore') return 'Hardcore Mode';
  if (mode === 'endless') return 'Endless Mode';
  return 'Normal Mode';
}

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onToggleMute?: () => void;
  onOpenSettings: () => void;
  onOpenFieldManual: () => void;
  onOpenChangelog: () => void;
  onRetireEndless?: () => void;
  onSkipTutorial?: () => void;
  onRestart: () => void;
  onQuitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onToggleMute,
  onOpenSettings,
  onOpenFieldManual,
  onOpenChangelog,
  onRetireEndless,
  onSkipTutorial,
  onRestart,
  onQuitToTitle,
}) => (
  <div
    data-testid="sector-menu-modal"
    className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[var(--sf-backdrop)]"
    role="dialog"
    aria-modal="true"
    aria-label="Game Paused"
  >
    <div className="w-full max-w-sm bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] rounded-xl p-5 shadow-2xl">
      <div className="flex items-center justify-between gap-2 mb-1">
        <h2 className="font-display text-2xl font-bold tracking-wide text-[var(--sf-text)]">
          Paused
        </h2>
        <div className="flex items-center gap-1.5">
          {onToggleMute && (
            <button
              type="button"
              data-testid="pause-mute-toggle"
              aria-pressed={hud.muted}
              aria-label={hud.muted ? 'Unmute all audio' : 'Mute all audio'}
              title={hud.muted ? 'Unmute all audio (M)' : 'Mute all audio (M)'}
              onClick={onToggleMute}
              className={`min-w-[48px] min-h-[48px] flex items-center justify-center rounded-xl border transition-colors ${
                hud.muted
                  ? 'bg-[var(--sf-danger-soft)] border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]'
                  : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text)]'
              }`}
            >
              {hud.muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
          )}
          <button
            type="button"
            data-testid="pause-version-badge"
            onClick={onOpenChangelog}
            aria-label={`Version ${CURRENT_VERSION} — Open Update Log`}
            title="View Update Log & Roadmap"
            className="inline-flex items-center gap-1.5 px-2.5 min-h-[48px] rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] hover:border-[var(--sf-secondary-border)] font-mono-num text-[11px] font-semibold text-[var(--sf-secondary-text)] transition-colors"
          >
            <ScrollText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{CURRENT_VERSION}</span>
          </button>
        </div>
      </div>
      <p className="text-xs text-[var(--sf-text-muted)] mb-4">
        {hud.levelName}
        {hud.isGeneratedMap && hud.mapSizeLabel && hud.blockingPresetLabel
          ? ` · ${hud.mapSizeLabel} · ${hud.blockingPresetLabel} Blocking`
          : ''}
        {hud.isGeneratedMap && hud.generatorSeedCode ? ` · ${hud.generatorSeedCode}` : ''}{' '}
        · {formatModeLabel(hud.mode)} ·{' '}
        {hud.mode === 'endless'
          ? `Wave ${hud.wave} · Endless`
          : `Wave ${hud.wave}/${hud.totalWaves}`}
      </p>

      <div className="grid grid-cols-3 gap-2 mb-5 text-center bg-[var(--sf-surface-2)] border border-[var(--sf-border)] rounded-lg p-3">
        <div>
          <div className="font-mono-num text-base font-bold text-[var(--sf-success-text)]">
            {hud.baseHp}/{hud.maxBaseHp}
          </div>
          <div className="text-[10px] text-[var(--sf-text-muted)]">Base HP</div>
        </div>
        <div>
          <div className="font-mono-num text-base font-bold text-[var(--sf-text)]">
            {hud.totalKills.toLocaleString()}
          </div>
          <div className="text-[10px] text-[var(--sf-text-muted)]">Kills</div>
        </div>
        <div>
          <div className="font-mono-num text-base font-bold text-[var(--sf-bio-text)]">
            {hud.biomassEarned.toLocaleString()}
          </div>
          <div className="text-[10px] text-[var(--sf-text-muted)]">Biomass</div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onResume}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-base font-extrabold uppercase tracking-wider min-h-[48px]"
        >
          <Play className="w-4 h-4 fill-current" />
          Resume
        </button>
        {hud.mode === 'endless' && onRetireEndless && hud.biomassEarned > 0 && (
          <button
            type="button"
            data-testid="retire-endless-btn"
            onClick={onRetireEndless}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[var(--sf-success-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-success-border)] text-[var(--sf-success-text)] text-sm font-bold min-h-[48px]"
          >
            <Flag className="w-4 h-4" />
            Retire &amp; Bank Biomass (+{hud.biomassEarned.toLocaleString()})
          </button>
        )}
        <button
          type="button"
          data-testid="pause-settings-btn"
          onClick={onOpenSettings}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] text-sm font-semibold min-h-[48px]"
        >
          <Settings className="w-4 h-4 text-[var(--sf-accent-text)]" />
          Settings
        </button>
        <button
          type="button"
          onClick={onOpenFieldManual}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] text-sm font-semibold min-h-[48px]"
        >
          <BookOpen className="w-4 h-4 text-[var(--sf-star-text)]" />
          Field Manual
        </button>
        <button
          type="button"
          data-testid="pause-update-log-btn"
          onClick={onOpenChangelog}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-secondary-text)] text-sm font-semibold min-h-[48px]"
        >
          <ScrollText className="w-4 h-4 shrink-0" aria-hidden="true" />
          Update Log &amp; Roadmap
        </button>
        {hud.isTutorial && onSkipTutorial && (
          <button
            type="button"
            data-testid="pause-skip-tutorial-btn"
            onClick={onSkipTutorial}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] text-sm font-bold min-h-[48px]"
          >
            <SkipForward className="w-4 h-4 shrink-0" />
            <span>Skip Tutorial &amp; Unlock Sectors</span>
          </button>
        )}
        <button
          type="button"
          onClick={onRestart}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] text-sm font-semibold min-h-[48px]"
        >
          <RotateCcw className="w-4 h-4" />
          {hud.isTutorial ? 'Restart Bootcamp' : 'Restart Sector'}
        </button>
        <button
          type="button"
          onClick={onQuitToTitle}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)] text-sm font-semibold min-h-[48px]"
        >
          <Home className="w-4 h-4" />
          Main Menu
        </button>
      </div>
    </div>
  </div>
);

interface OutcomeModalProps {
  outcome: RunOutcome;
  activeLevel?: LevelDef | null;
  onReplay: () => void;
  onNextLevel: (nextLevelId: string) => void;
  onOpenSkillTree: () => void;
  onOpenBlackMarket?: () => void;
  onOpenMapGenerator?: () => void;
  onQuitToTitle: () => void;
}

export const OutcomeModal: React.FC<OutcomeModalProps> = ({
  outcome,
  activeLevel = null,
  onReplay,
  onNextLevel,
  onOpenSkillTree,
  onOpenBlackMarket,
  onOpenMapGenerator,
  onQuitToTitle,
}) => {
  const isGenerated = Boolean(
    activeLevel && activeLevel.id === outcome.levelId && activeLevel.isGenerated
  );
  const isTutorial = Boolean(
    activeLevel && activeLevel.id === outcome.levelId && activeLevel.isTutorial
  );
  const levelDef =
    activeLevel && activeLevel.id === outcome.levelId
      ? activeLevel
      : LEVEL_BY_ID[outcome.levelId] ?? LEVEL_DEFS[0];
  const nextLevel =
    isGenerated || isTutorial ? null : LEVEL_DEFS[levelDef.index + 1] ?? null;

  const mins = Math.floor(outcome.elapsedSeconds / 60);
  const secs = Math.floor(outcome.elapsedSeconds % 60);
  const formattedTime = `${mins}:${secs.toString().padStart(2, '0')}`;
  const newlyUnlockedThemes = outcome.newlyUnlockedThemes ?? [];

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
        className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[var(--sf-backdrop)]"
        role="dialog"
        aria-modal="true"
        aria-label={isRetired ? 'Endless Run Banked' : 'Base Breached'}
      >
        <div
          className={`w-full max-w-md bg-[var(--sf-surface)] border-2 rounded-xl p-5 sm:p-6 shadow-2xl ${
            isRetired ? 'border-violet-500/70' : 'border-[var(--sf-danger-border)]'
          }`}
        >
          <div className="flex items-start justify-between gap-2 mb-1">
            <div className="flex items-center gap-2">
              {isRetired ? (
                <Flag className="w-6 h-6 text-violet-500 shrink-0" />
              ) : (
                <Skull className="w-6 h-6 text-[var(--sf-danger-text)] shrink-0" />
              )}
              <h2
                className={`font-display text-3xl font-extrabold tracking-wide uppercase ${
                  isRetired ? 'text-violet-500' : 'text-[var(--sf-danger-text)]'
                }`}
              >
                {isRetired ? 'RUN BANKED' : 'BASE BREACHED'}
              </h2>
            </div>
            {outcome.isPersonalBest && (
              <span
                data-testid="personal-best-badge"
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] text-[11px] font-mono-num font-bold uppercase shrink-0"
              >
                <Award className="w-3.5 h-3.5" />
                Personal Best
              </span>
            )}
          </div>

          <p className="text-xs text-[var(--sf-text-secondary)] mb-4">
            {outcome.levelName} · {formatModeLabel(outcome.mode)} ·{' '}
            <span
              className={`font-mono-num font-bold ${
                isRetired ? 'text-violet-500' : 'text-[var(--sf-danger-text)]'
              }`}
            >
              {waveSubtitle}
            </span>
          </p>

          {/* Defeat Run Stats: Kills, Biomass Earned, Banked Total */}
          <div className="grid grid-cols-3 gap-2 mb-4 text-center bg-[var(--sf-surface-2)] border border-[var(--sf-border)] rounded-lg p-3">
            <div>
              <div
                data-testid="defeat-kills"
                className="font-mono-num text-lg font-bold text-[var(--sf-text)]"
              >
                {outcome.totalKills.toLocaleString()}
              </div>
              <div className="text-[10px] text-[var(--sf-text-muted)] uppercase">Kills</div>
            </div>
            <div>
              <div
                data-testid="defeat-biomass"
                className="font-mono-num text-lg font-bold text-[var(--sf-bio-text)]"
              >
                +{outcome.biomassEarned.toLocaleString()}
              </div>
              <div className="text-[10px] text-[var(--sf-text-muted)] uppercase">
                Biomass Earned
              </div>
            </div>
            <div>
              <div
                data-testid="defeat-biomass-bank"
                className="font-mono-num text-lg font-bold text-[var(--sf-bio-text)] flex items-center justify-center gap-1"
              >
                <Dna className="w-3.5 h-3.5 shrink-0" />
                <span>{outcome.biomassBankAfter.toLocaleString()}</span>
              </div>
              <div className="text-[10px] text-[var(--sf-text-muted)] uppercase">
                Banked Total
              </div>
            </div>
          </div>

          {typeof outcome.xpEarned === 'number' && outcome.xpEarned > 0 && (
            <div
              data-testid="defeat-xp-banner"
              className="mb-4 rounded-lg border border-[var(--sf-accent-border)] bg-[var(--sf-accent-soft)] px-3 py-2 flex items-center justify-between gap-2 text-xs font-mono-num"
            >
              <span className="font-bold text-[var(--sf-accent-text)]">
                +{outcome.xpEarned.toLocaleString()} Account XP
              </span>
              {outcome.leveledUp && outcome.accountLevelAfter ? (
                <span className="px-2 py-0.5 rounded bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] font-extrabold uppercase">
                  Level Up! Lv {outcome.accountLevelAfter}
                </span>
              ) : outcome.accountLevelAfter ? (
                <span className="text-[var(--sf-text-secondary)] font-semibold">
                  Lv {outcome.accountLevelAfter}
                </span>
              ) : null}
            </div>
          )}

          {outcome.mode === 'endless' && (
            <div className="flex items-center justify-between gap-2 bg-[var(--sf-surface-2)] border border-violet-500/45 rounded-lg px-3 py-2 mb-4 text-xs">
              <span className="text-violet-500 font-medium">
                {levelDef.challenges.endlessLabel}
              </span>
              <StarGlyph filled={outcome.starsEarnedThisRun.endlessStar} endless />
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            {/* Primary Go to Armoury nudge + Retry / Menu actions */}
            <button
              type="button"
              data-testid="defeat-skills-btn"
              onClick={onOpenSkillTree}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[var(--sf-success-soft)] hover:bg-[var(--sf-surface-hover)] border-2 border-[var(--sf-success-border)] text-[var(--sf-success-text)] font-display text-base font-extrabold uppercase tracking-wider min-h-[48px] shadow-sm transition-colors"
            >
              <Dna className="w-4 h-4 shrink-0" />
              <span>Go to Armoury · Spend Biomass</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="defeat-retry-btn"
                data-start="true"
                onClick={onReplay}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] active:scale-[0.99] text-[var(--sf-accent-fg)] font-display text-sm font-extrabold uppercase tracking-wider min-h-[48px]"
              >
                <RotateCcw className="w-4 h-4 stroke-[2.5]" />
                <span>RETRY</span>
              </button>
              <button
                type="button"
                data-testid="defeat-menu-btn"
                onClick={onQuitToTitle}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-xs font-bold uppercase tracking-wider min-h-[48px]"
              >
                <Home className="w-4 h-4" />
                MENU
              </button>
            </div>

            {isGenerated && onOpenMapGenerator && (
              <button
                type="button"
                data-testid="defeat-new-map-btn"
                onClick={onOpenMapGenerator}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] font-display text-base font-extrabold uppercase tracking-wider min-h-[48px]"
              >
                <Sparkles className="w-4 h-4" />
                <span>New Map</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Victory Overlay
  return (
    <div
      data-testid="victory-overlay"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[var(--sf-backdrop)]"
      role="dialog"
      aria-modal="true"
      aria-label="Sector Cleared"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-[var(--sf-surface)] border-2 border-[var(--sf-success-border)] rounded-xl p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-2 mb-1">
          <h2 className="font-display text-3xl font-extrabold tracking-wide text-[var(--sf-success-text)]">
            {isTutorial ? 'Tutorial Complete!' : 'Sector Cleared'}
          </h2>
          <div className="flex items-center gap-1.5 shrink-0">
            {outcome.isPersonalBest && (
              <span
                data-testid="personal-best-badge"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] text-[10px] font-mono-num font-bold uppercase"
              >
                <Award className="w-3 h-3" />
                Personal Best
              </span>
            )}
            {outcome.newStarsCount > 0 && (
              <span className="font-mono-num text-sm font-bold text-[var(--sf-star-text)]">
                +{outcome.newStarsCount}★
              </span>
            )}
          </div>
        </div>
        <p className="text-xs text-[var(--sf-text-muted)] mb-4">
          {outcome.levelName} · {formatModeLabel(outcome.mode)} · Wave{' '}
          {outcome.waveReached}/{outcome.totalWaves} · Clear Time{' '}
          <span className="font-mono-num text-[var(--sf-text)] font-semibold">
            {formattedTime}
          </span>
        </p>

        {/* Newly Unlocked Theme Callout Banner */}
        {newlyUnlockedThemes.length > 0 && (
          <div
            data-testid="victory-theme-unlocked-banner"
            className="mb-4 rounded-xl border-2 border-[var(--sf-accent)] bg-[var(--sf-accent-soft)] p-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] flex items-center justify-center shrink-0">
                <Palette className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-mono-num text-[10px] font-extrabold uppercase tracking-widest text-[var(--sf-accent-text)]">
                  Theme Unlocked
                </div>
                <div className="font-display text-base font-extrabold uppercase tracking-wide text-[var(--sf-text)] truncate">
                  {newlyUnlockedThemes
                    .map((id) => getThemePalette(id).name)
                    .join(', ')}
                </div>
                <div className="text-[11px] text-[var(--sf-text-secondary)]">
                  Equip anytime in Cosmetics → Themes
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
              {getThemePalette(newlyUnlockedThemes[0]).swatches.map((hex, idx) => (
                <span
                  key={idx}
                  className="w-3 h-6 rounded-sm border border-[var(--sf-border-strong)]"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
        )}

        {/* Cosmetic Account XP Earned */}
        {typeof outcome.xpEarned === 'number' && outcome.xpEarned > 0 && (
          <div
            data-testid="victory-xp-banner"
            className="mb-4 rounded-xl border border-[var(--sf-secondary-border)] bg-[var(--sf-secondary-soft)] px-3 py-2 flex items-center justify-between gap-2 text-xs font-mono-num"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--sf-secondary-text)] shrink-0" />
              <span className="font-bold text-[var(--sf-secondary-text)]">
                +{outcome.xpEarned.toLocaleString()} Account XP
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {outcome.leveledUp && outcome.accountLevelAfter ? (
                <span className="px-2 py-0.5 rounded bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] font-extrabold uppercase">
                  Level Up! Lv {outcome.accountLevelAfter}
                </span>
              ) : outcome.accountLevelAfter ? (
                <span className="text-[var(--sf-text-secondary)] font-semibold">
                  Lv {outcome.accountLevelAfter}
                </span>
              ) : null}
              {outcome.newlyUnlockedAvatars && outcome.newlyUnlockedAvatars.length > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[var(--sf-surface)] border border-[var(--sf-border)] text-[var(--sf-text)] font-bold">
                  +{outcome.newlyUnlockedAvatars.length} Avatar
                </span>
              )}
            </div>
          </div>
        )}

        {/* Kills, Biomass Earned, Banked Total, Core HP */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4 text-center bg-[var(--sf-surface-2)] border border-[var(--sf-border)] rounded-lg p-3">
          <div>
            <div className="font-mono-num text-base font-bold text-[var(--sf-text)]">
              {outcome.totalKills.toLocaleString()}
            </div>
            <div className="text-[10px] text-[var(--sf-text-muted)]">Kills</div>
          </div>
          <div>
            <div className="font-mono-num text-base font-bold text-[var(--sf-bio-text)]">
              +{outcome.biomassEarned.toLocaleString()}
            </div>
            <div className="text-[10px] text-[var(--sf-text-muted)]">
              Biomass
              {outcome.victoryBiomassBonus > 0
                ? ` (+${outcome.victoryBiomassBonus})`
                : ''}
            </div>
          </div>
          <div>
            <div className="font-mono-num text-base font-bold text-[var(--sf-bio-text)]">
              {outcome.biomassBankAfter.toLocaleString()}
            </div>
            <div className="text-[10px] text-[var(--sf-text-muted)]">Banked</div>
          </div>
          <div>
            <div className="font-mono-num text-base font-bold text-[var(--sf-secondary-text)]">
              {outcome.baseHp}/{outcome.maxBaseHp}
            </div>
            <div className="text-[10px] text-[var(--sf-text-muted)]">Core HP</div>
          </div>
        </div>

        {/* 5-Star Challenge Breakdown (campaign), Bootcamp Complete, or Generated Skirmish Banner */}
        {isTutorial ? (
          <div
            data-testid="victory-tutorial-complete-banner"
            className="bg-[var(--sf-accent-soft)] border-2 border-[var(--sf-accent)] rounded-xl p-3.5 mb-5 flex items-start gap-3 text-xs"
          >
            <GraduationCap className="w-5 h-5 text-[var(--sf-accent-text)] shrink-0 mt-0.5" />
            <div>
              <div className="font-mono-num font-extrabold uppercase tracking-wider text-[var(--sf-accent-text)]">
                Testing Grounds Unlocked
              </div>
              <p className="text-[var(--sf-text-secondary)] mt-0.5 leading-snug">
                All 10 Testing Grounds sectors, Armory unlocks, and custom Map Generator skirmishes are now open! Replay Bootcamp anytime from Settings or the Manual.
              </p>
            </div>
          </div>
        ) : isGenerated ? (
          <div
            data-testid="victory-generated-banner"
            className="bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] rounded-lg p-3 mb-5 flex items-center gap-2.5 text-xs"
          >
            <Sparkles className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" />
            <div>
              <div className="font-mono-num font-bold uppercase tracking-wider text-[var(--sf-accent-text)]">
                Generated Skirmish · Biomass Banked
              </div>
              <div className="text-[var(--sf-text-secondary)]">
                {levelDef.generatorArchetypeLabel ? `${levelDef.generatorArchetypeLabel} · ` : ''}
                {levelDef.mapSizeLabel} · {levelDef.blockingPresetLabel} Blocking · Campaign stars unchanged
              </div>
              {levelDef.generatorSeedCode && (
                <div className="font-mono-num text-[11px] font-bold text-[var(--sf-text)] mt-0.5">
                  Seed: {levelDef.generatorSeedCode}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-[var(--sf-surface-2)] border border-[var(--sf-border)] rounded-lg p-3 mb-5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--sf-text)]">
                {levelDef.challenges.normalClearLabel}
              </span>
              <StarGlyph filled={outcome.starsEarnedThisRun.normalClear} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--sf-text)]">
                {levelDef.challenges.perfectHpLabel}
              </span>
              <StarGlyph filled={outcome.starsEarnedThisRun.perfectHp} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--sf-text)]">
                {levelDef.challenges.speedClearLabel}
              </span>
              <StarGlyph filled={outcome.starsEarnedThisRun.speedClear} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--sf-text)]">
                {levelDef.challenges.hardcoreLabel}
              </span>
              <StarGlyph filled={outcome.starsEarnedThisRun.hardcoreClear} hardcore />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-violet-500 font-medium">
                {levelDef.challenges.endlessLabel}
              </span>
              <StarGlyph filled={outcome.starsEarnedThisRun.endlessStar} endless />
            </div>
          </div>
        )}

        {/* Earned Black Market Supply Crates */}
        {outcome.earnedCrates && outcome.earnedCrates.length > 0 && (
          <div
            data-testid="victory-earned-crates"
            className="rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-3 mb-4 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[var(--sf-text)]">
                <Package className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" />
                <span>
                  {outcome.earnedCrates.length === 1
                    ? 'Supply Crate Earned'
                    : `${outcome.earnedCrates.length} Supply Crates Earned`}
                </span>
              </div>
              <span className="text-[10px] font-bold text-[var(--sf-text-muted)] uppercase">
                Sent to Stash
              </span>
            </div>
            <div className="space-y-1.5">
              {outcome.earnedCrates.map((drop, idx) => {
                const tierDef = SUPPLY_CRATE_TIER_BY_ID[drop.tierId];
                return (
                  <div
                    key={`${drop.tierId}-${idx}`}
                    style={{
                      borderColor: tierDef.cssBorderVar,
                      backgroundColor: tierDef.cssSoftVar,
                    }}
                    className="rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2"
                  >
                    <span
                      style={{ color: tierDef.cssVar }}
                      className="text-xs font-extrabold uppercase tracking-wide"
                    >
                      {tierDef.code} · {tierDef.name} Crate
                    </span>
                    <span className="text-[11px] font-semibold text-[var(--sf-text-secondary)] text-right">
                      {drop.reason}
                    </span>
                  </div>
                );
              })}
            </div>
            {onOpenBlackMarket && (
              <button
                type="button"
                data-testid="victory-open-black-market-btn"
                onClick={onOpenBlackMarket}
                className="w-full min-h-[48px] px-3 rounded-lg border border-[var(--sf-accent-border)] bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-accent-text)] text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Package className="w-4 h-4 shrink-0" />
                <span>Open Stash in Black Market</span>
              </button>
            )}
          </div>
        )}

        {/* Primary Actions */}
        <div className="flex flex-col gap-2.5">
          {isTutorial ? (
            <button
              type="button"
              data-testid="tutorial-enter-testing-grounds-btn"
              data-start="true"
              onClick={onQuitToTitle}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-lg font-extrabold uppercase tracking-wider min-h-[48px]"
            >
              <span>Enter Testing Grounds</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          ) : nextLevel ? (
            <button
              type="button"
              data-start="true"
              onClick={() => onNextLevel(nextLevel.id)}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-lg font-extrabold uppercase tracking-wider min-h-[48px]"
            >
              <span>Next Sector: {nextLevel.name}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onReplay}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-lg font-extrabold uppercase tracking-wider min-h-[48px]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
          )}

          {isGenerated && onOpenMapGenerator && (
            <button
              type="button"
              data-testid="victory-new-map-btn"
              onClick={onOpenMapGenerator}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] font-display text-base font-extrabold uppercase tracking-wider min-h-[48px]"
            >
              <Sparkles className="w-4 h-4" />
              <span>New Map</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenSkillTree}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[var(--sf-success-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-success-border)] text-[var(--sf-success-text)] text-xs font-semibold min-h-[44px]"
            >
              <Sliders className="w-4 h-4" />
              Skill Tree
            </button>
            <button
              type="button"
              onClick={onQuitToTitle}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-xs font-semibold min-h-[44px]"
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
