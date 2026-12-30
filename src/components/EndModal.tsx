import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  ChevronDown,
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
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CURRENT_VERSION } from '../config/changelog';
import { LEVEL_BY_ID, LEVEL_DEFS } from '../config/levels';
import { SUPPLY_CRATE_TIER_BY_ID } from '../config/supplyCrates';
import { getThemePalette } from '../config/themes';
import { HudSnapshot, LevelDef, RunOutcome } from '../config/types';
import {
  VICTORY_HIGH_SCORE_CONFETTI_SPECS,
  createVictoryCelebrationController,
} from '../config/victoryCelebration';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import { StarGlyph } from './TowerGlyph';

function formatModeLabel(mode: HudSnapshot['mode']): string {
  if (mode === 'hardcore') return 'Hardcore Mode';
  if (mode === 'endless') return 'Endless Mode';
  return 'Normal Mode';
}

function readReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onToggleMute?: () => void;
  onOpenArmoury?: () => void;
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
  onOpenArmoury,
  onOpenSettings,
  onOpenFieldManual,
  onOpenChangelog,
  onRetireEndless,
  onSkipTutorial,
  onRestart,
  onQuitToTitle,
}) => {
  const [confirmingLoadoutEdit, setConfirmingLoadoutEdit] = useState(false);
  const pastWaveOne = hud.wave > 1;

  return (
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
          {!hud.isTutorial && onOpenArmoury && (
            confirmingLoadoutEdit ? (
              <div
                data-testid="pause-edit-loadout-confirm"
                className="rounded-lg border border-[var(--sf-warning-border)] bg-[var(--sf-warning-soft)] p-2.5 space-y-2"
              >
                <p className="text-xs font-semibold text-[var(--sf-text)] text-center leading-snug">
                  Changing loadout restarts this sector from Wave 1 (earned Biomass is banked).
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="pause-edit-loadout-cancel-btn"
                    onClick={() => setConfirmingLoadoutEdit(false)}
                    className="min-h-[44px] px-3 rounded-lg bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-xs font-bold text-[var(--sf-text)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    data-testid="pause-edit-loadout-confirm-btn"
                    onClick={() => {
                      setConfirmingLoadoutEdit(false);
                      onOpenArmoury();
                    }}
                    className="min-h-[44px] px-3 rounded-lg bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-xs font-extrabold text-[var(--sf-accent-fg)]"
                  >
                    Open Armoury
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                data-testid="pause-edit-loadout-btn"
                onClick={() => {
                  if (pastWaveOne) {
                    getSharedAudio().playSelect();
                    setConfirmingLoadoutEdit(true);
                    return;
                  }
                  onOpenArmoury();
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-accent-border)] text-[var(--sf-text)] text-sm font-bold min-h-[48px]"
              >
                <Sliders className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" />
                <span>Edit Loadout &amp; Restart</span>
              </button>
            )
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
};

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
  const isCampaign = !isGenerated && !isTutorial;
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

  // Victory Panel Choreography & Match Stats Drawer State (`v0.17.2-alpha`)
  const reducedMotion = useMemo(() => readReducedMotion(), []);
  const controller = useMemo(
    () =>
      createVictoryCelebrationController(outcome, {
        includeStars: isCampaign && outcome.victory,
        reducedMotion,
      }),
    [outcome, isCampaign, reducedMotion]
  );

  const initialFrame = useMemo(
    () => (reducedMotion ? controller.skip() : controller.sample(0)),
    [controller, reducedMotion]
  );

  const [celebrationSettled, setCelebrationSettled] = useState(
    initialFrame.settled
  );
  const [landedStarCount, setLandedStarCount] = useState(
    initialFrame.landedStarCount
  );
  const [starPillPopKey, setStarPillPopKey] = useState(0);
  const [bioPillPop, setBioPillPop] = useState(false);
  const [highScoreRevealed, setHighScoreRevealed] = useState(
    initialFrame.highScoreBannerRevealed
  );
  const [highScoreBurstActive, setHighScoreBurstActive] = useState(false);
  const [matchStatsOpen, setMatchStatsOpen] = useState(false);

  const starCounterPillRef = useRef<HTMLDivElement | null>(null);
  const starSlotRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const flyingStarRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const bioEarnedTextRef = useRef<HTMLSpanElement | null>(null);
  const bioBankTextRef = useRef<HTMLSpanElement | null>(null);
  const bioPillRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const skipVictoryCelebration = useCallback(() => {
    if (!outcome.victory || controller.isSkipped()) {
      setCelebrationSettled(true);
      return;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const settled = controller.skip();
    for (const el of Object.values(flyingStarRefs.current)) {
      if (el) el.style.opacity = '0';
    }
    if (bioEarnedTextRef.current) {
      bioEarnedTextRef.current.textContent = `+${settled.displayedBiomassEarned.toLocaleString()}`;
    }
    if (bioBankTextRef.current) {
      bioBankTextRef.current.textContent = settled.displayedBiomassBank.toLocaleString();
    }
    setLandedStarCount(settled.landedStarCount);
    setHighScoreRevealed(settled.showHighScoreBanner);
    setHighScoreBurstActive(false);
    setCelebrationSettled(true);
  }, [outcome.victory, controller]);

  useEffect(() => {
    if (!outcome.victory) return;

    if (reducedMotion) {
      const settled = controller.skip();
      if (bioEarnedTextRef.current) {
        bioEarnedTextRef.current.textContent = `+${settled.displayedBiomassEarned.toLocaleString()}`;
      }
      if (bioBankTextRef.current) {
        bioBankTextRef.current.textContent = settled.displayedBiomassBank.toLocaleString();
      }
      setLandedStarCount(settled.landedStarCount);
      setHighScoreRevealed(settled.showHighScoreBanner);
      setHighScoreBurstActive(false);
      setCelebrationSettled(true);
      return;
    }

    const audio = getSharedAudio();
    const haptics = getSharedHaptics();

    // Measure start/target anchors ONCE before animation starts (zero layout reads inside rAF loop!)
    const pillRect = starCounterPillRef.current?.getBoundingClientRect();
    const targetX = pillRect ? pillRect.left + pillRect.width * 0.5 : 220;
    const targetY = pillRect ? pillRect.top + pillRect.height * 0.5 : 200;
    const startCoords = controller.earnedStars.map((spec) => {
      const slotEl = starSlotRefs.current[spec.slotIndex];
      const r = slotEl?.getBoundingClientRect();
      return {
        sx: r ? r.left + r.width * 0.5 : targetX - 86 + spec.orderIndex * 24,
        sy: r ? r.top + r.height * 0.5 : targetY + 18,
      };
    });

    const startWallMs = performance.now();
    let burstClearTimer: ReturnType<typeof setTimeout> | null = null;

    const tick = (now: number) => {
      if (controller.isSkipped()) return;
      const elapsed = now - startWallMs;
      const frame = controller.sample(elapsed);

      // 1. Imperative 60fps GPU translate3d arc on flying Stars (zero React setState per frame)
      const activeByOrder = new Map<number, (typeof frame.flyingStars)[number]>();
      for (const fs of frame.flyingStars) {
        activeByOrder.set(fs.orderIndex, fs);
      }
      for (let i = 0; i < controller.earnedStars.length; i++) {
        const el = flyingStarRefs.current[i];
        if (!el) continue;
        const active = activeByOrder.get(i);
        if (!active) {
          el.style.opacity = '0';
          continue;
        }
        const { sx, sy } = startCoords[i] ?? { sx: targetX - 72, sy: targetY + 14 };
        const t = 1 - Math.pow(1 - active.progress01, 2.3);
        const omt = 1 - t;
        const ctrlX = (sx + targetX) * 0.5;
        const ctrlY = Math.min(sy, targetY) - 42 - i * 8;
        const x = omt * omt * sx + 2 * omt * t * ctrlX + t * t * targetX;
        const y = omt * omt * sy + 2 * omt * t * ctrlY + t * t * targetY;
        const sc = 0.85 + Math.sin(active.progress01 * Math.PI) * 0.42;
        const op = active.progress01 > 0.9 ? (1 - active.progress01) / 0.1 : 1;
        const tx = `translate3d(${(x - 13).toFixed(1)}px, ${(y - 13).toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
        el.style.webkitTransform = tx;
        el.style.transform = tx;
        el.style.opacity = op.toFixed(3);
      }

      if (frame.newlyLandedStarIndices.length > 0) {
        const latestIdx =
          frame.newlyLandedStarIndices[frame.newlyLandedStarIndices.length - 1];
        audio.playVictoryStarChime(latestIdx);
        haptics.uiTap();
        setLandedStarCount(frame.landedStarCount);
        setStarPillPopKey((k) => k + 1);
      }

      // 2. Imperative 60fps Biomass tick-up + crisp lock-in chime
      if (bioEarnedTextRef.current) {
        bioEarnedTextRef.current.textContent = `+${frame.displayedBiomassEarned.toLocaleString()}`;
      }
      if (bioBankTextRef.current) {
        bioBankTextRef.current.textContent = frame.displayedBiomassBank.toLocaleString();
      }
      if (frame.biomassJustLocked) {
        audio.playVictoryBiomassLockChime();
        haptics.place();
        setBioPillPop(true);
      }

      // 3. Genuine New High Score crest + pooled GPU confetti burst + celebratory chord
      if (frame.highScoreChordJustFired) {
        audio.playVictoryHighScoreChord();
        haptics.synergyBurst();
        setHighScoreRevealed(true);
        setHighScoreBurstActive(true);
        burstClearTimer = setTimeout(() => {
          setHighScoreBurstActive(false);
        }, 980);
      }

      if (frame.settled) {
        setCelebrationSettled(true);
        rafRef.current = null;
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (burstClearTimer !== null) {
        clearTimeout(burstClearTimer);
      }
    };
  }, [outcome, controller, reducedMotion]);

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
            isRetired
              ? 'border-[var(--sf-secondary-border)]'
              : 'border-[var(--sf-danger-border)]'
          }`}
        >
          <div className="flex items-start justify-between gap-2 mb-1">
            <div className="flex items-center gap-2">
              {isRetired ? (
                <Flag className="w-6 h-6 text-[var(--sf-secondary-text)] shrink-0" />
              ) : (
                <Skull className="w-6 h-6 text-[var(--sf-danger-text)] shrink-0" />
              )}
              <h2
                className={`font-display text-3xl font-extrabold tracking-wide uppercase ${
                  isRetired
                    ? 'text-[var(--sf-secondary-text)]'
                    : 'text-[var(--sf-danger-text)]'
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
                isRetired
                  ? 'text-[var(--sf-secondary-text)]'
                  : 'text-[var(--sf-danger-text)]'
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
            <div className="flex items-center justify-between gap-2 bg-[var(--sf-surface-2)] border border-[var(--sf-secondary-border)] rounded-lg px-3 py-2 mb-4 text-xs">
              <span className="text-[var(--sf-secondary-text)] font-medium">
                {levelDef.challenges.endlessLabel}
              </span>
              <StarGlyph filled={outcome.starsEarnedThisRun.endlessStar} endless />
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              data-testid="defeat-skills-btn"
              onClick={onOpenSkillTree}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[var(--sf-success-soft)] hover:bg-[var(--sf-surface-hover)] border-2 border-[var(--sf-success-border)] text-[var(--sf-success-text)] font-display text-base font-extrabold uppercase tracking-wider min-h-[48px] shadow-sm transition-colors"
            >
              <Sliders className="w-4 h-4 shrink-0" />
              <span>ARMOURY · LOADOUT &amp; UPGRADES</span>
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

  // Victory Star slots for campaign sectors (3 core + optional Hardcore/Endless if earned or active mode)
  const showHardcoreSlot =
    outcome.mode === 'hardcore' || outcome.starsEarnedThisRun.hardcoreClear;
  const showEndlessSlot =
    outcome.mode === 'endless' || outcome.starsEarnedThisRun.endlessStar;
  const starSlots = [
    {
      idx: 0,
      earned: outcome.starsEarnedThisRun.normalClear,
      hardcore: false,
      endless: false,
      show: true,
    },
    {
      idx: 1,
      earned: outcome.starsEarnedThisRun.perfectHp,
      hardcore: false,
      endless: false,
      show: true,
    },
    {
      idx: 2,
      earned: outcome.starsEarnedThisRun.speedClear,
      hardcore: false,
      endless: false,
      show: true,
    },
    {
      idx: 3,
      earned: outcome.starsEarnedThisRun.hardcoreClear,
      hardcore: true,
      endless: false,
      show: showHardcoreSlot,
    },
    {
      idx: 4,
      earned: outcome.starsEarnedThisRun.endlessStar,
      hardcore: false,
      endless: true,
      show: showEndlessSlot,
    },
  ];
  let earnedRenderCursor = 0;

  return (
    <div
      data-testid="victory-overlay"
      data-celebration-settled={celebrationSettled ? 'true' : 'false'}
      onClick={!celebrationSettled ? skipVictoryCelebration : undefined}
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-[var(--sf-backdrop)]"
      role="dialog"
      aria-modal="true"
      aria-label="Victory"
    >
      {/* Fixed GPU Flying Stars Layer (translate3d + opacity only, zero layout reads during flight) */}
      {isCampaign && controller.earnedStars.length > 0 && !reducedMotion && (
        <div
          data-testid="victory-flying-stars-layer"
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-50"
        >
          {controller.earnedStars.map((spec) => (
            <div
              key={`fly-star-${spec.orderIndex}`}
              ref={(el) => {
                flyingStarRefs.current[spec.orderIndex] = el;
              }}
              style={{ opacity: 0 }}
              className="sf-victory-flying-star absolute top-0 left-0 w-[26px] h-[26px] rounded-full flex items-center justify-center border border-[var(--sf-warning-border)] bg-[var(--sf-warning-soft)] shadow-md"
            >
              <StarGlyph
                filled
                hardcore={spec.hardcore}
                endless={spec.endless}
                className="w-4 h-4"
              />
            </div>
          ))}
        </div>
      )}

      <div
        data-testid="victory-panel-card"
        onClick={!celebrationSettled ? skipVictoryCelebration : undefined}
        className="sf-victory-panel-in relative w-full max-w-md max-h-[92dvh] overflow-y-auto bg-[var(--sf-surface)] border-2 border-[var(--sf-success-border)] rounded-2xl p-4 sm:p-5 shadow-2xl space-y-3"
      >
        {/* 1. Crisp Celebratory Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-mono-num font-extrabold uppercase tracking-widest text-[var(--sf-success-text)]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{isTutorial ? 'Bootcamp Graduated' : 'Sector Secured'}</span>
            </div>
            <h2
              data-testid="victory-heading"
              className="font-display text-3xl sm:text-4xl font-extrabold tracking-wide uppercase text-[var(--sf-success-text)] leading-none mt-0.5"
            >
              {isTutorial ? 'TUTORIAL COMPLETE' : 'VICTORY'}
            </h2>
            <p className="text-xs text-[var(--sf-text-secondary)] mt-1 truncate">
              {outcome.levelName} · {formatModeLabel(outcome.mode)} ·{' '}
              <span className="font-mono-num font-bold text-[var(--sf-text)]">
                {formattedTime}
              </span>
            </p>
          </div>

          {!celebrationSettled && (
            <button
              type="button"
              data-testid="victory-skip-celebration-btn"
              onClick={(e) => {
                e.stopPropagation();
                skipVictoryCelebration();
              }}
              className="min-h-[48px] px-3 py-1 rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] text-[var(--sf-text-muted)] hover:text-[var(--sf-text)] font-mono-num text-[10px] font-bold uppercase tracking-wider shrink-0 inline-flex items-center justify-center"
            >
              Skip
            </button>
          )}
        </div>

        {/* 2. Genuine NEW HIGH SCORE Celebration Banner + Pooled GPU Confetti Burst */}
        {controller.showHighScoreBanner && (
          <div
            data-testid="victory-high-score-banner"
            data-revealed={highScoreRevealed ? 'true' : 'false'}
            className={`relative rounded-xl border-2 border-[var(--sf-warning-border)] bg-[var(--sf-warning-soft)] px-3 py-2 flex items-center justify-between gap-2 overflow-visible transition-opacity duration-200 ${
              highScoreRevealed ? 'opacity-100 sf-victory-crest-pop' : 'opacity-0'
            }`}
          >
            {/* Shimmer clip wrapper (GPU translate3d sweep) */}
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-[10px] overflow-hidden pointer-events-none"
            >
              <div className="sf-victory-shimmer-sweep" />
            </div>

            {/* Pooled GPU-only confetti/spark burst (zero layout shift) */}
            {highScoreBurstActive && !reducedMotion && (
              <div
                data-testid="victory-high-score-confetti"
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-visible z-20"
              >
                {VICTORY_HIGH_SCORE_CONFETTI_SPECS.map((sp) => (
                  <span
                    key={sp.id}
                    className={`sf-victory-confetti-spark sf-victory-confetti-spark--${sp.tone}`}
                    style={
                      {
                        '--spark-dx': `${sp.dxPx}px`,
                        '--spark-dy': `${sp.dyPx}px`,
                        '--spark-rot': `${sp.rotDeg}deg`,
                        '--spark-scale': String(sp.scale),
                        animationDelay: `${sp.delayMs}ms`,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            <div className="relative z-10 flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-warning-border)] flex items-center justify-center text-[var(--sf-warning-text)] shrink-0">
                <Trophy className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div
                  data-testid="personal-best-badge"
                  className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-[var(--sf-warning-text)] leading-tight"
                >
                  NEW HIGH SCORE
                </div>
                <div className="text-[11px] text-[var(--sf-text-secondary)] leading-tight">
                  Personal Best Biomass Record
                  {outcome.highScoreRank ? ` · Rank #${outcome.highScoreRank}` : ''}
                </div>
              </div>
            </div>

            <Award
              aria-hidden="true"
              className="relative z-10 w-5 h-5 text-[var(--sf-warning-text)] shrink-0"
            />
          </div>
        )}

        {/* 3. Compact Reward Staging Area (Stars + Biomass Hero Cards) */}
        <div
          data-testid="victory-reward-stage"
          className={`grid gap-2.5 ${isCampaign ? 'grid-cols-2' : 'grid-cols-1'}`}
        >
          {isCampaign && (
            <div
              data-testid="victory-stars-card"
              className="rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-2.5 flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-mono-num font-extrabold uppercase tracking-wider text-[var(--sf-text-muted)]">
                  Stars
                </span>
                <div
                  ref={starCounterPillRef}
                  key={`star-pill-${starPillPopKey}`}
                  data-testid="victory-star-counter-pill"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[var(--sf-warning-border)] bg-[var(--sf-warning-soft)] text-[var(--sf-star-text)] font-mono-num text-xs font-extrabold ${
                    starPillPopKey > 0 ? 'sf-victory-pill-punch' : ''
                  }`}
                >
                  <span>+{landedStarCount}★</span>
                  {outcome.newStarsCount > 0 && celebrationSettled && (
                    <span className="text-[9px] uppercase tracking-wider text-[var(--sf-warning-text)]">
                      +{outcome.newStarsCount} New
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-center gap-1.5 py-0.5">
                {starSlots
                  .filter((slot) => slot.show)
                  .map((slot) => {
                    let isLit = false;
                    if (slot.earned) {
                      isLit = earnedRenderCursor < landedStarCount;
                      earnedRenderCursor += 1;
                    }
                    return (
                      <span
                        key={`star-slot-${slot.idx}`}
                        ref={(el) => {
                          starSlotRefs.current[slot.idx] = el;
                        }}
                        className={`inline-flex items-center justify-center transition-transform duration-200 ${
                          isLit ? 'scale-105' : 'opacity-65'
                        }`}
                      >
                        <StarGlyph
                          filled={isLit}
                          hardcore={slot.hardcore}
                          endless={slot.endless}
                          className="w-5 h-5"
                        />
                      </span>
                    );
                  })}
              </div>
            </div>
          )}

          <div
            data-testid="victory-biomass-card"
            className="rounded-xl border border-[var(--sf-success-border)] bg-[var(--sf-surface-2)] p-2.5 flex flex-col justify-between gap-1.5"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-mono-num font-extrabold uppercase tracking-wider text-[var(--sf-text-muted)]">
                Biomass
              </span>
              <div
                ref={bioPillRef}
                data-testid="victory-biomass-pill"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[var(--sf-success-border)] bg-[var(--sf-success-soft)] text-[var(--sf-bio-text)] font-mono-num text-[11px] font-extrabold ${
                  bioPillPop ? 'sf-biomass-pill-pop' : ''
                }`}
              >
                <Dna className="w-3 h-3 shrink-0" />
                <span ref={bioBankTextRef}>
                  {initialFrame.displayedBiomassBank.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex items-baseline justify-between gap-1">
              <span
                ref={bioEarnedTextRef}
                data-testid="victory-biomass-earned"
                className="font-mono-num text-xl sm:text-2xl font-extrabold text-[var(--sf-bio-text)] leading-none"
              >
                +{initialFrame.displayedBiomassEarned.toLocaleString()}
              </span>
              {outcome.victoryBiomassBonus > 0 && (
                <span className="font-mono-num text-[10px] font-bold text-[var(--sf-success-text)]">
                  +{outcome.victoryBiomassBonus} Clear
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 4. Conditional Bonus Strip (XP / Earned Supply Crates / Theme / Bootcamp / Skirmish — ONLY when earned!) */}
        {typeof outcome.xpEarned === 'number' && outcome.xpEarned > 0 && (
          <div
            data-testid="victory-xp-banner"
            className="rounded-xl border border-[var(--sf-secondary-border)] bg-[var(--sf-secondary-soft)] px-3 py-1.5 flex items-center justify-between gap-2 text-xs font-mono-num"
          >
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[var(--sf-secondary-text)] shrink-0" />
              <span className="font-bold text-[var(--sf-secondary-text)]">
                +{outcome.xpEarned.toLocaleString()} XP
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {outcome.leveledUp && outcome.accountLevelAfter ? (
                <span className="px-2 py-0.5 rounded bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] font-extrabold uppercase text-[11px]">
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

        {outcome.earnedCrates && outcome.earnedCrates.length > 0 && (
          <div
            data-testid="victory-earned-crates"
            className="rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-2.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[var(--sf-text)]">
                <Package className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" />
                <span>
                  {outcome.earnedCrates.length === 1
                    ? 'Supply Crate Drop'
                    : `${outcome.earnedCrates.length} Supply Crate Drops`}
                </span>
              </div>
              <span className="text-[10px] font-bold text-[var(--sf-text-muted)] uppercase">
                Stashed
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {outcome.earnedCrates.map((drop, idx) => {
                const tierDef = SUPPLY_CRATE_TIER_BY_ID[drop.tierId];
                return (
                  <div
                    key={`${drop.tierId}-${idx}`}
                    style={{
                      borderColor: tierDef.cssBorderVar,
                      backgroundColor: tierDef.cssSoftVar,
                    }}
                    className="flex-1 min-w-[140px] rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2"
                  >
                    <span
                      style={{ color: tierDef.cssVar }}
                      className="text-xs font-extrabold uppercase tracking-wide"
                    >
                      {tierDef.code} · {tierDef.name}
                    </span>
                    <span className="text-[10px] font-semibold text-[var(--sf-text-secondary)] truncate">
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
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenBlackMarket();
                }}
                className="w-full min-h-[48px] px-3 rounded-lg border border-[var(--sf-accent-border)] bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-accent-text)] text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Package className="w-4 h-4 shrink-0" />
                <span>Open Stash in Black Market</span>
              </button>
            )}
          </div>
        )}

        {newlyUnlockedThemes.length > 0 && (
          <div
            data-testid="victory-theme-unlocked-banner"
            className="rounded-xl border border-[var(--sf-accent)] bg-[var(--sf-accent-soft)] px-3 py-2 flex items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Palette className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" />
              <div className="min-w-0">
                <div className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-accent-text)]">
                  Theme Unlocked
                </div>
                <div className="font-display text-sm font-extrabold uppercase text-[var(--sf-text)] truncate">
                  {newlyUnlockedThemes.map((id) => getThemePalette(id).name).join(', ')}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
              {getThemePalette(newlyUnlockedThemes[0]).swatches.map((hex, idx) => (
                <span
                  key={idx}
                  className="w-2.5 h-5 rounded-sm border border-[var(--sf-border-strong)]"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
        )}

        {isTutorial && (
          <div
            data-testid="victory-tutorial-complete-banner"
            className="bg-[var(--sf-accent-soft)] border border-[var(--sf-accent)] rounded-xl p-3 flex items-start gap-2.5 text-xs"
          >
            <GraduationCap className="w-5 h-5 text-[var(--sf-accent-text)] shrink-0 mt-0.5" />
            <div>
              <div className="font-mono-num font-extrabold uppercase tracking-wider text-[var(--sf-accent-text)]">
                Testing Grounds Unlocked
              </div>
              <p className="text-[var(--sf-text-secondary)] mt-0.5 leading-snug">
                All 10 sectors, Armoury upgrades, and custom Skirmish maps are now open.
              </p>
            </div>
          </div>
        )}

        {isGenerated && (
          <div
            data-testid="victory-generated-banner"
            className="bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" />
              <span className="text-[var(--sf-text-secondary)] truncate">
                {levelDef.mapSizeLabel} · {levelDef.blockingPresetLabel} Blocking
              </span>
            </div>
            {levelDef.generatorSeedCode && (
              <span className="font-mono-num text-[11px] font-bold text-[var(--sf-text)] shrink-0">
                {levelDef.generatorSeedCode}
              </span>
            )}
          </div>
        )}

        {/* 5. Crisp Primary CTAs (`Next Sector`, `Retry`, `Armoury`, `Menu` — all >= 48px touch height) */}
        <div className="flex flex-col gap-2 pt-0.5">
          {isTutorial ? (
            <button
              type="button"
              data-testid="tutorial-enter-testing-grounds-btn"
              data-start="true"
              onClick={(e) => {
                e.stopPropagation();
                onQuitToTitle();
              }}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-lg font-extrabold uppercase tracking-wider min-h-[48px] shadow-sm transition-colors"
            >
              <span>Enter Testing Grounds</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          ) : nextLevel ? (
            <button
              type="button"
              data-testid="victory-next-sector-btn"
              data-start="true"
              onClick={(e) => {
                e.stopPropagation();
                onNextLevel(nextLevel.id);
              }}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-lg font-extrabold uppercase tracking-wider min-h-[48px] shadow-sm transition-colors"
            >
              <span>Next Sector: {nextLevel.name}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          ) : isGenerated && onOpenMapGenerator ? (
            <button
              type="button"
              data-testid="victory-new-map-btn"
              data-start="true"
              onClick={(e) => {
                e.stopPropagation();
                onOpenMapGenerator();
              }}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-lg font-extrabold uppercase tracking-wider min-h-[48px] shadow-sm transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>New Map</span>
            </button>
          ) : null}

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              data-testid="victory-retry-btn"
              onClick={(e) => {
                e.stopPropagation();
                onReplay();
              }}
              className="flex items-center justify-center gap-1.5 px-2.5 rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-xs font-extrabold uppercase tracking-wider min-h-[48px] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Retry</span>
            </button>

            <button
              type="button"
              data-testid="victory-armoury-btn"
              onClick={(e) => {
                e.stopPropagation();
                onOpenSkillTree();
              }}
              className="flex items-center justify-center gap-1.5 px-2.5 rounded-xl bg-[var(--sf-success-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-success-border)] text-[var(--sf-success-text)] text-xs font-extrabold uppercase tracking-wider min-h-[48px] transition-colors"
            >
              <Sliders className="w-3.5 h-3.5 shrink-0" />
              <span>Armoury</span>
            </button>

            <button
              type="button"
              data-testid="victory-menu-btn"
              onClick={(e) => {
                e.stopPropagation();
                onQuitToTitle();
              }}
              className="flex items-center justify-center gap-1.5 px-2.5 rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] text-xs font-extrabold uppercase tracking-wider min-h-[48px] transition-colors"
            >
              <Home className="w-3.5 h-3.5 shrink-0" />
              <span>Menu</span>
            </button>
          </div>
        </div>

        {/* 6. Collapsible `Match Stats` Drawer (Collapsed by default so celebration breathes) */}
        <div className="border-t border-[var(--sf-border)] pt-2">
          <button
            type="button"
            data-testid="victory-match-stats-toggle"
            aria-expanded={matchStatsOpen}
            onClick={(e) => {
              e.stopPropagation();
              getSharedAudio().playSelect();
              setMatchStatsOpen((prev) => !prev);
            }}
            className="w-full min-h-[48px] px-3 rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] flex items-center justify-between gap-2 text-xs transition-colors"
          >
            <span className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-[var(--sf-text-secondary)]">
              <BarChart3 className="w-3.5 h-3.5 text-[var(--sf-accent-text)] shrink-0" />
              <span>Match Stats</span>
            </span>
            <span className="inline-flex items-center gap-2 font-mono-num text-[11px] text-[var(--sf-text-muted)]">
              <span>
                {outcome.totalKills.toLocaleString()} Kills · {outcome.baseHp}/
                {outcome.maxBaseHp} HP
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  matchStatsOpen ? 'rotate-180' : ''
                }`}
              />
            </span>
          </button>

          {matchStatsOpen && (
            <div
              data-testid="victory-match-stats-drawer"
              className="mt-2 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] p-3 space-y-3 text-xs"
            >
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)] p-2">
                  <div className="font-mono-num text-sm font-bold text-[var(--sf-text)]">
                    {outcome.totalKills.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-[var(--sf-text-muted)] uppercase">
                    Kills
                  </div>
                </div>
                <div className="rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)] p-2">
                  <div className="font-mono-num text-sm font-bold text-[var(--sf-secondary-text)]">
                    {outcome.baseHp}/{outcome.maxBaseHp}
                  </div>
                  <div className="text-[10px] text-[var(--sf-text-muted)] uppercase">
                    Core HP
                  </div>
                </div>
                <div className="rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)] p-2">
                  <div className="font-mono-num text-sm font-bold text-[var(--sf-text)]">
                    {formattedTime}
                  </div>
                  <div className="text-[10px] text-[var(--sf-text-muted)] uppercase">
                    Clear Time
                  </div>
                </div>
                <div className="rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)] p-2">
                  <div className="font-mono-num text-sm font-bold text-[var(--sf-text)]">
                    {outcome.waveReached}/{outcome.totalWaves}
                  </div>
                  <div className="text-[10px] text-[var(--sf-text-muted)] uppercase">
                    Waves
                  </div>
                </div>
                <div className="rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)] p-2">
                  <div className="font-mono-num text-sm font-bold text-[var(--sf-text)]">
                    {outcome.peakSwarm.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-[var(--sf-text-muted)] uppercase">
                    Peak Swarm
                  </div>
                </div>
                <div className="rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)] p-2">
                  <div className="font-mono-num text-sm font-bold text-[var(--sf-bio-text)]">
                    +{outcome.victoryBiomassBonus.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-[var(--sf-text-muted)] uppercase">
                    Clear Bonus
                  </div>
                </div>
              </div>

              {isCampaign && (
                <div className="border-t border-[var(--sf-border)] pt-2.5 space-y-1.5">
                  <div className="text-[10px] font-mono-num font-extrabold uppercase tracking-wider text-[var(--sf-text-muted)]">
                    Challenge Objectives
                  </div>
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
                    <StarGlyph
                      filled={outcome.starsEarnedThisRun.hardcoreClear}
                      hardcore
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--sf-secondary-text)] font-medium">
                      {levelDef.challenges.endlessLabel}
                    </span>
                    <StarGlyph
                      filled={outcome.starsEarnedThisRun.endlessStar}
                      endless
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
