import React, { useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Dna,
  History,
  Infinity as InfinityIcon,
  Lock,
  Play,
  Settings,
  ShieldAlert,
  Trophy,
  Wrench,
} from 'lucide-react';
import { CURRENT_VERSION } from '../config/changelog';
import { ENEMY_DEFS } from '../config/enemies';
import { LEVEL_DEFS } from '../config/levels';
import { TOWER_DEFS } from '../config/towers';
import { GameMode, SaveData, ThemeId } from '../config/types';
import { formatCompactBiomass } from '../config/upgrades';
import {
  isEffectiveEndlessUnlocked,
  isEffectiveHardcoreUnlocked,
  isEffectiveLevelUnlocked,
} from '../engine/adminMode';
import {
  countLevelStars,
  getAvailableBiomass,
  getAvailableStars,
  getLevelRecord,
  getTotalEarnedStars,
} from '../engine/progression';
import {
  ResetDrainSnapshot,
  computeDrainedValue,
} from '../engine/resetProgress';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import { getHighScoreBoardKey, getHighScoresForLevelMode } from '../engine/scoring';
import { ArmoryModal } from './ArmoryModal';
import { StarGlyph, SwarmfrontEmblem } from './TowerGlyph';
import { TutorialManualPanel } from './TutorialManualPanel';

export type MainMenuTab = 'play' | 'armory' | 'manual';

interface TitleScreenProps {
  save: SaveData;
  activeTheme: ThemeId;
  unlockedThemes: ThemeId[];
  adminMode: boolean;
  activeTab: MainMenuTab;
  selectedLevelId: string;
  selectedMode: GameMode;
  resetDrain?: { snapshot: ResetDrainSnapshot; progress: number } | null;
  onChangeTab: (tab: MainMenuTab) => void;
  onSelectLevel: (levelId: string) => void;
  onSelectMode: (mode: GameMode) => void;
  onStart: () => void;
  onUnlockTower: (towerId: string) => void;
  onBuyTurretUpgrade: (upgradeKey: string) => void;
  onSelectTheme: (themeId: ThemeId) => void;
  onBuyUpgrade: (nodeId: string) => void;
  onRespec: () => void;
  onOpenLeaderboards: () => void;
  onOpenSettings: () => void;
  onOpenChangelog: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  activeTheme,
  unlockedThemes,
  adminMode,
  activeTab,
  selectedLevelId,
  selectedMode,
  resetDrain = null,
  onChangeTab,
  onSelectLevel,
  onSelectMode,
  onStart,
  onUnlockTower,
  onBuyTurretUpgrade,
  onSelectTheme,
  onBuyUpgrade,
  onRespec,
  onOpenLeaderboards,
  onOpenSettings,
  onOpenChangelog,
}) => {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const swipeStartXRef = useRef<number | null>(null);
  const swipeStartYRef = useRef<number | null>(null);

  const isDraining = Boolean(resetDrain);
  const drainP = resetDrain?.progress ?? 0;
  const snap = resetDrain?.snapshot ?? null;

  const rawAvailableStars = getAvailableStars(save);
  const rawAvailableBiomass = getAvailableBiomass(save);
  const rawTotalStars = getTotalEarnedStars(save);
  const rawUnlockedTowers = save.unlockedTowers.length;
  const rawSeenEnemies = save.seenEnemies.length;

  const availableStars = snap
    ? computeDrainedValue(snap.availableStars, drainP, 0)
    : rawAvailableStars;
  const totalStars = snap
    ? computeDrainedValue(snap.totalStars, drainP, 0)
    : rawTotalStars;
  const availableBiomass = snap
    ? computeDrainedValue(snap.availableBiomass, drainP, 0)
    : rawAvailableBiomass;
  const unlockedTowersDisplay = snap
    ? computeDrainedValue(
        snap.defaultTowersCount + snap.unlockedExtraTowers,
        drainP,
        snap.defaultTowersCount
      )
    : rawUnlockedTowers;
  const seenEnemiesDisplay = snap
    ? computeDrainedValue(snap.seenEnemiesCount, drainP, 0)
    : rawSeenEnemies;

  const currentIndex = Math.max(
    0,
    LEVEL_DEFS.findIndex((l) => l.id === selectedLevelId)
  );
  const currentLevel = LEVEL_DEFS[currentIndex] ?? LEVEL_DEFS[0];
  const currentUnlocked = isEffectiveLevelUnlocked(
    save,
    currentLevel.index,
    adminMode
  );
  const currentRecord = getLevelRecord(save, currentLevel.id);
  const rawLevelStars = countLevelStars(currentRecord);
  const displayedLevelStars = snap
    ? computeDrainedValue(
        snap.levelStarCounts[currentLevel.id] ?? rawLevelStars,
        drainP,
        0
      )
    : rawLevelStars;

  const hardcoreReady =
    currentUnlocked &&
    isEffectiveHardcoreUnlocked(save, currentLevel.id, adminMode);
  const endlessReady =
    currentUnlocked &&
    isEffectiveEndlessUnlocked(save, currentLevel.id, adminMode);

  const modeTopEntry =
    getHighScoresForLevelMode(save, currentLevel.id, selectedMode)[0] ?? null;
  const modeBoardKey = getHighScoreBoardKey(currentLevel.id, selectedMode);
  const displayedBestBiomass = snap
    ? computeDrainedValue(snap.bestBiomassByKey[modeBoardKey] ?? 0, drainP, 0)
    : modeTopEntry?.biomass ?? 0;
  const showBestBadge = Boolean(
    modeTopEntry || (snap && (snap.bestBiomassByKey[modeBoardKey] ?? 0) > 0)
  );
  const showAdminInfinity = adminMode && !isDraining;

  const switchToLevelIndex = (nextIdx: number) => {
    if (isDraining) return;
    const wrapped = (nextIdx + LEVEL_DEFS.length) % LEVEL_DEFS.length;
    const target = LEVEL_DEFS[wrapped];
    if (!target) return;
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuTab();
    getSharedHaptics().uiTap();
    onSelectLevel(target.id);
    if (
      selectedMode === 'endless' &&
      !isEffectiveEndlessUnlocked(save, target.id, adminMode)
    ) {
      onSelectMode(
        isEffectiveHardcoreUnlocked(save, target.id, adminMode)
          ? 'hardcore'
          : 'normal'
      );
    } else if (
      selectedMode === 'hardcore' &&
      !isEffectiveHardcoreUnlocked(save, target.id, adminMode)
    ) {
      onSelectMode('normal');
    }
  };

  const handleCardTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    swipeStartXRef.current = e.touches[0].clientX;
    swipeStartYRef.current = e.touches[0].clientY;
  };

  const handleCardTouchEnd = (e: React.TouchEvent) => {
    if (swipeStartXRef.current === null || swipeStartYRef.current === null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - swipeStartXRef.current;
    const dy = touch.clientY - swipeStartYRef.current;
    swipeStartXRef.current = null;
    swipeStartYRef.current = null;
    if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      switchToLevelIndex(dx < 0 ? currentIndex + 1 : currentIndex - 1);
    }
  };

  const primaryTabs: {
    id: MainMenuTab;
    label: string;
    badge?: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'play',
      label: 'Play',
      icon: <Play className="w-5 h-5 md:w-4 md:h-4 shrink-0" />,
    },
    {
      id: 'armory',
      label: 'Armory',
      badge: `${unlockedTowersDisplay}/${TOWER_DEFS.length}`,
      icon: <Wrench className="w-5 h-5 md:w-4 md:h-4 shrink-0" />,
    },
    {
      id: 'manual',
      label: 'Manual',
      badge: `${seenEnemiesDisplay}/${ENEMY_DEFS.length}`,
      icon: <BookOpen className="w-5 h-5 md:w-4 md:h-4 shrink-0" />,
    },
  ];

  const deployDisabled = isDraining || !currentUnlocked;

  return (
    <div
      data-testid="title-screen"
      data-draining={isDraining ? 'true' : 'false'}
      className={`sf-menu-backdrop sf-safe-top sf-safe-x fixed inset-0 z-20 h-[100dvh] flex flex-col overflow-hidden ${
        isDraining ? 'select-none' : ''
      }`}
    >
      {/* Subtle crimson vignette while draining stats down to zero */}
      {isDraining && (
        <div
          aria-hidden="true"
          data-testid="reset-drain-overlay"
          className="pointer-events-none fixed inset-0 z-30 ring-2 ring-inset ring-red-500/45 bg-red-950/[0.08]"
        />
      )}

      {/* Compact Top Bar (Order 1 on both Mobile and Desktop) */}
      <header className="order-1 shrink-0 w-full border-b border-[var(--sf-border)] bg-[var(--sf-surface)]/95">
        <div className="max-w-5xl mx-auto px-2.5 sm:px-6 min-h-[56px] py-1 flex items-center justify-between gap-1.5 sm:gap-2">
          {/* Left: Compact SWARMFRONT Mark + tiny version tag */}
          <div className="flex items-center min-w-0">
            <div className="flex flex-col min-w-0">
              <SwarmfrontEmblem className="w-[112px] sm:w-[172px] h-auto shrink-0" />
              <div className="flex items-center gap-1 pl-0.5 leading-none mt-0.5">
                <span
                  data-testid="top-version-label"
                  className="font-mono-num text-[11px] font-medium tracking-tight text-[var(--sf-text-muted)] whitespace-nowrap"
                >
                  {CURRENT_VERSION}
                </span>
                {showAdminInfinity && (
                  <span
                    data-testid="title-admin-badge"
                    title="Admin Mode active — all sectors, modes, turrets & Field Manual unlocked (real save untouched)"
                    className="font-mono-num text-[11px] font-extrabold uppercase tracking-tight text-[var(--sf-admin-text)] whitespace-nowrap"
                  >
                    · ADMIN
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Compact Stars / Biomass readouts + Trophy, Roadmap, Settings icon buttons */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {isDraining && (
              <span
                data-testid="reset-drain-banner"
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] font-mono-num text-xs font-bold uppercase tracking-wider animate-pulse"
              >
                Wiping…
              </span>
            )}

            {/* Compact Combined Stars & Biomass Capsule */}
            <div
              className={`flex items-center rounded-xl px-2 sm:px-3 min-h-[40px] border transition-colors ${
                isDraining
                  ? 'bg-[var(--sf-danger-soft)] border-[var(--sf-danger-border)] animate-pulse'
                  : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)]'
              }`}
            >
              <div
                data-testid="title-stars-counter"
                title={
                  showAdminInfinity
                    ? 'Unlimited Stars (Admin Mode)'
                    : `${availableStars} available Stars (${totalStars} earned)`
                }
                className="flex items-center gap-1 pr-2 border-r border-[var(--sf-border)]"
              >
                <StarGlyph
                  filled={!isDraining || totalStars > 0}
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0"
                />
                <span
                  className={`font-mono-num text-xs sm:text-sm font-bold whitespace-nowrap ${
                    isDraining
                      ? 'text-red-400'
                      : showAdminInfinity
                        ? 'text-[var(--sf-admin-text)]'
                        : 'text-[var(--sf-star-text)]'
                  }`}
                >
                  {showAdminInfinity ? '∞' : availableStars}
                </span>
              </div>

              <div
                data-testid="title-biomass-counter"
                title={
                  showAdminInfinity
                    ? 'Unlimited Biomass (Admin Mode)'
                    : `${availableBiomass.toLocaleString()} Biomass available`
                }
                className="flex items-center gap-1 pl-2"
              >
                <Dna
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                    isDraining
                      ? 'text-orange-400'
                      : showAdminInfinity
                        ? 'text-[var(--sf-admin-text)]'
                        : 'text-[var(--sf-bio-text)]'
                  }`}
                />
                <span
                  className={`font-mono-num text-xs sm:text-sm font-bold whitespace-nowrap ${
                    isDraining
                      ? 'text-orange-400'
                      : showAdminInfinity
                        ? 'text-[var(--sf-admin-text)]'
                        : 'text-[var(--sf-bio-text)]'
                  }`}
                >
                  {showAdminInfinity ? '∞' : formatCompactBiomass(availableBiomass)}
                </span>
              </div>
            </div>

            {/* Leaderboards Trophy Icon Button */}
            <button
              type="button"
              data-testid="open-leaderboards-btn"
              disabled={isDraining}
              onClick={onOpenLeaderboards}
              aria-label="Open Leaderboards"
              title="Leaderboards (Top Biomass Runs)"
              className="w-10 sm:w-12 min-h-[48px] flex items-center justify-center rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] hover:border-[var(--sf-accent-border)] text-[var(--sf-text)] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-40"
            >
              <Trophy className="w-[18px] h-[18px]" />
            </button>

            {/* Update Log / Visual Roadmap Icon Button */}
            <button
              type="button"
              data-testid="title-version-badge"
              disabled={isDraining}
              onClick={onOpenChangelog}
              aria-label={`Open Update Log and Visual Roadmap (${CURRENT_VERSION})`}
              title={`Update Log & Visual Roadmap (${CURRENT_VERSION})`}
              className="w-10 sm:w-12 min-h-[48px] flex items-center justify-center rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] hover:border-[var(--sf-secondary-border)] text-[var(--sf-text)] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-40"
            >
              <History className="w-[18px] h-[18px]" />
            </button>

            {/* Settings Gear Icon Button */}
            <button
              type="button"
              data-testid="open-settings-btn"
              disabled={isDraining}
              onClick={onOpenSettings}
              aria-label="Open Settings"
              title="Settings, Themes, FPS Cap & Dev Tools"
              className="w-10 sm:w-12 min-h-[48px] flex items-center justify-center rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] hover:border-[var(--sf-accent-border)] text-[var(--sf-text)] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-40"
            >
              <Settings className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Primary 3-Destination Navigation:
          - Mobile (< 768px): Docked Bottom Navigation Bar (order-3)
          - Desktop (>= 768px): Centered Top Pill Bar (md:order-2) */}
      <nav
        data-testid="main-menu-tabs"
        role="tablist"
        aria-label="Primary Menu Navigation"
        className="order-3 md:order-2 shrink-0 w-full border-t md:border-t-0 border-[var(--sf-border)] bg-[var(--sf-surface)] md:bg-transparent sf-safe-bottom md:pb-0 md:pt-3 md:px-6"
      >
        <div className="grid grid-cols-3 md:flex md:items-center md:justify-center md:w-fit md:mx-auto md:p-1 md:rounded-2xl md:bg-[var(--sf-surface)] md:border md:border-[var(--sf-border)] md:shadow-sm md:gap-1">
          {primaryTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`menu-tab-${tab.id}`}
                disabled={isDraining}
                onClick={() => {
                  const audio = getSharedAudio();
                  audio.unlockFromGesture();
                  audio.playMenuTab();
                  getSharedHaptics().uiTap();
                  onChangeTab(tab.id);
                }}
                className={`relative flex flex-col md:flex-row items-center justify-center gap-0.5 md:gap-2 px-2 md:px-5 min-h-[56px] md:min-h-[48px] md:rounded-xl font-display font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-50 ${
                  isActive
                    ? 'text-[var(--sf-accent-text)] bg-[var(--sf-accent-soft)] md:bg-[var(--sf-accent)] md:text-[var(--sf-accent-fg)]'
                    : 'text-[var(--sf-text-muted)] hover:text-[var(--sf-text)] hover:bg-[var(--sf-surface-2)]'
                }`}
              >
                {tab.icon}
                <span className="text-[11px] md:text-sm uppercase leading-none">
                  {tab.label}
                </span>
                {tab.badge && (
                  <span
                    className={`hidden md:inline font-mono-num text-[11px] font-semibold opacity-90 ${
                      isActive ? 'text-[var(--sf-accent-fg)]' : 'text-[var(--sf-text-muted)]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Single-Focus Scrollable Center Stage (Order 2 on Mobile, Order 3 on Desktop) */}
      <div
        data-testid="menu-center-stage"
        className="order-2 md:order-3 flex-1 min-h-0 overflow-y-auto overscroll-contain"
      >
        {activeTab === 'play' ? (
          <div
            data-testid="menu-panel-play"
            className="max-w-xl mx-auto w-full min-h-full px-3.5 sm:px-6 py-4 sm:py-6 flex flex-col justify-between md:justify-center gap-4"
          >
            {/* Single Focused Sector Card with Prev/Next Arrows & Horizontal Touch Swipe */}
            <section
              data-testid={`sector-card-${currentLevel.id}`}
              aria-label={`Selected Sector: ${currentLevel.name}`}
              onTouchStart={handleCardTouchStart}
              onTouchEnd={handleCardTouchEnd}
              className="w-full bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-2xl p-4 sm:p-6 shadow-xl space-y-4"
            >
              {/* Card Header: < Prev | Sector Title & Index | Next > */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="sector-prev-btn"
                  disabled={isDraining}
                  onClick={() => switchToLevelIndex(currentIndex - 1)}
                  aria-label="Previous Sector"
                  className="w-12 h-12 shrink-0 flex items-center justify-center rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] transition-colors active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-40"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <div className="flex-1 min-w-0 text-center px-1">
                  <div
                    data-testid="sector-counter"
                    className="font-mono-num text-[11px] font-bold uppercase tracking-widest text-[var(--sf-text-muted)]"
                  >
                    SECTOR {currentLevel.index + 1} / {LEVEL_DEFS.length}
                  </div>
                  <div className="flex items-center justify-center gap-1.5 mt-0.5">
                    {!currentUnlocked && (
                      <Lock
                        className="w-4 h-4 text-[var(--sf-text-muted)] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-[var(--sf-text)] truncate leading-tight">
                      {currentLevel.name}
                    </h1>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="sector-next-btn"
                  disabled={isDraining}
                  onClick={() => switchToLevelIndex(currentIndex + 1)}
                  aria-label="Next Sector"
                  className="w-12 h-12 shrink-0 flex items-center justify-center rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] transition-colors active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-40"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              {/* Slim Touch-Friendly 1–10 Sector Quick-Jump Strip */}
              <div
                data-testid="sector-quick-jump"
                className="grid grid-cols-5 sm:grid-cols-10 gap-1.5"
                role="group"
                aria-label="Quick-jump to Sector 1 through 10"
              >
                {LEVEL_DEFS.map((lvl, idx) => {
                  const isCurrent = idx === currentIndex;
                  const lvlUnlocked = isEffectiveLevelUnlocked(
                    save,
                    lvl.index,
                    adminMode
                  );
                  const lvlCleared = getLevelRecord(save, lvl.id).normalClear;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      data-testid={`sector-dot-${lvl.id}`}
                      aria-label={`Jump to Sector ${lvl.index + 1}: ${lvl.name}${lvlUnlocked ? '' : ' (Locked)'}`}
                      aria-current={isCurrent ? 'true' : undefined}
                      title={`Sector ${lvl.index + 1} — ${lvl.name}${lvlUnlocked ? '' : ' (Locked)'}`}
                      disabled={isDraining}
                      onClick={() => switchToLevelIndex(idx)}
                      className={`relative min-h-[38px] sm:min-h-[34px] px-1 rounded-lg border font-mono-num text-xs font-bold flex items-center justify-center transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-40 ${
                        isCurrent
                          ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] border-[var(--sf-accent)] shadow-sm'
                          : lvlUnlocked
                            ? 'bg-[var(--sf-surface-2)] text-[var(--sf-text)] border-[var(--sf-border)] hover:border-[var(--sf-accent-border)] hover:bg-[var(--sf-surface-hover)]'
                            : 'bg-[var(--sf-surface-2)]/55 text-[var(--sf-text-dim)] border-[var(--sf-border)]/60 hover:text-[var(--sf-text-muted)]'
                      }`}
                    >
                      <span>{lvl.index + 1}</span>
                      {lvlCleared && !isCurrent && !isDraining && (
                        <span
                          aria-hidden="true"
                          className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[var(--sf-star-text)]"
                        />
                      )}
                      {!lvlUnlocked && !isCurrent && (
                        <Lock
                          aria-hidden="true"
                          className="w-2.5 h-2.5 ml-0.5 opacity-60 shrink-0"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Quiet Unboxed Sector Metadata + Planned Biome Teaser + 5-Star Progress Pips */}
              <div className="flex flex-col items-center gap-2 pt-2 pb-2.5 border-y border-[var(--sf-border)]">
                <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[13px] sm:text-sm font-medium text-[var(--sf-text-secondary)]">
                  <span data-testid="sector-lane-badge" className="font-mono-num font-bold text-[var(--sf-text)]">
                    {currentLevel.laneCount} Lanes
                  </span>
                  <span aria-hidden="true" className="text-[var(--sf-text-dim)]">
                    ·
                  </span>
                  <span>{currentLevel.difficultyLabel}</span>
                  {showBestBadge && (
                    <>
                      <span aria-hidden="true" className="text-[var(--sf-text-dim)]">
                        ·
                      </span>
                      <span
                        data-testid="title-best-biomass"
                        className={`font-mono-num font-bold ${
                          isDraining
                            ? 'text-red-400 animate-pulse'
                            : 'text-[var(--sf-bio-text)]'
                        }`}
                      >
                        Best {displayedBestBiomass.toLocaleString()} Bio
                      </span>
                    </>
                  )}
                </div>

                {/* Subtle Planned Biome Teaser Badge (Proving Ground active look) */}
                <div
                  data-testid="sector-planned-biome-badge"
                  title="Currently running in Proving Ground test layout — custom biome visuals planned for a future update"
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[11px] font-medium text-[var(--sf-text-muted)] max-w-full"
                >
                  <Compass
                    className="w-3 h-3 text-[var(--sf-secondary-text)] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    Planned Biome:{' '}
                    <span className="font-semibold text-[var(--sf-text-secondary)]">
                      {currentLevel.plannedTheme}
                    </span>
                  </span>
                </div>

                <div
                  className="flex items-center gap-2"
                  aria-label={`${displayedLevelStars} of 5 stars earned`}
                >
                  <div className="flex items-center gap-1.5">
                    <StarGlyph
                      filled={snap ? displayedLevelStars >= 1 : currentRecord.normalClear}
                      className="w-5 h-5"
                    />
                    <StarGlyph
                      filled={snap ? displayedLevelStars >= 2 : currentRecord.perfectHp}
                      className="w-5 h-5"
                    />
                    <StarGlyph
                      filled={snap ? displayedLevelStars >= 3 : currentRecord.speedClear}
                      className="w-5 h-5"
                    />
                    <StarGlyph
                      filled={snap ? displayedLevelStars >= 4 : currentRecord.hardcoreClear}
                      hardcore
                      className="w-5 h-5"
                    />
                    <StarGlyph
                      filled={snap ? displayedLevelStars >= 5 : currentRecord.endlessStar}
                      endless
                      className="w-5 h-5"
                    />
                  </div>
                  <span className="font-mono-num text-xs font-bold text-[var(--sf-text-muted)]">
                    {displayedLevelStars}/5
                  </span>
                </div>
              </div>

              {/* Compact 3-Segment Difficulty Mode Pill Toggle */}
              <div
                role="group"
                aria-label="Mission Difficulty Mode"
                className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--sf-surface-2)] border border-[var(--sf-border)]"
              >
                <button
                  type="button"
                  data-testid="mode-normal-btn"
                  aria-pressed={selectedMode === 'normal'}
                  disabled={!currentUnlocked || isDraining}
                  onClick={() => {
                    const audio = getSharedAudio();
                    audio.unlockFromGesture();
                    audio.playMenuToggle(true);
                    getSharedHaptics().uiTap();
                    onSelectMode('normal');
                  }}
                  className={`flex items-center justify-center gap-1.5 px-2 min-h-[48px] text-[13px] sm:text-sm font-bold rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-50 ${
                    selectedMode === 'normal'
                      ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] shadow-sm'
                      : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
                  }`}
                >
                  <span>Normal</span>
                </button>

                <button
                  type="button"
                  data-testid="mode-hardcore-btn"
                  aria-pressed={selectedMode === 'hardcore'}
                  disabled={!hardcoreReady || isDraining}
                  onClick={() => {
                    const audio = getSharedAudio();
                    audio.unlockFromGesture();
                    audio.playMenuToggle(true);
                    getSharedHaptics().uiTap();
                    onSelectMode('hardcore');
                  }}
                  title={
                    hardcoreReady
                      ? 'Hardcore: +65% HP, +24% Speed, +65% Swarm Density'
                      : 'Clear Normal mode on this sector to unlock Hardcore'
                  }
                  className={`flex items-center justify-center gap-1.5 px-2 min-h-[48px] text-[13px] sm:text-sm font-bold rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] ${
                    !hardcoreReady
                      ? 'text-[var(--sf-text-dim)] cursor-not-allowed'
                      : selectedMode === 'hardcore'
                        ? 'bg-red-600 text-white shadow-sm'
                        : 'text-rose-500 hover:text-[var(--sf-text)]'
                  }`}
                >
                  {!hardcoreReady ? (
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>Hardcore</span>
                </button>

                <button
                  type="button"
                  data-testid="mode-endless-btn"
                  aria-pressed={selectedMode === 'endless'}
                  disabled={!endlessReady || isDraining}
                  onClick={() => {
                    const audio = getSharedAudio();
                    audio.unlockFromGesture();
                    audio.playMenuToggle(true);
                    getSharedHaptics().uiTap();
                    onSelectMode('endless');
                  }}
                  title={
                    endlessReady
                      ? `Endless: Infinite waves — harvest ${currentLevel.challenges.endlessBiomassThreshold.toLocaleString()} Biomass for Star 5`
                      : 'Clear Hardcore mode on this sector to unlock Endless'
                  }
                  className={`flex items-center justify-center gap-1.5 px-2 min-h-[48px] text-[13px] sm:text-sm font-bold rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] ${
                    !endlessReady
                      ? 'text-[var(--sf-text-dim)] cursor-not-allowed'
                      : selectedMode === 'endless'
                        ? 'bg-violet-600 text-white shadow-sm'
                        : 'text-violet-500 hover:text-[var(--sf-text)]'
                  }`}
                >
                  {!endlessReady ? (
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <InfinityIcon className="w-4 h-4 shrink-0" />
                  )}
                  <span>Endless</span>
                </button>
              </div>

              {/* Collapsible Details Drawer (collapsed by default) */}
              <div className="border-t border-[var(--sf-border)] pt-2">
                <button
                  type="button"
                  data-testid="sector-details-toggle"
                  aria-expanded={detailsOpen}
                  onClick={() => {
                    const next = !detailsOpen;
                    const audio = getSharedAudio();
                    audio.unlockFromGesture();
                    audio.playMenuToggle(next);
                    getSharedHaptics().uiTap();
                    setDetailsOpen(next);
                  }}
                  className="w-full min-h-[48px] px-2 flex items-center justify-between gap-2 rounded-xl text-left text-[13px] sm:text-sm font-semibold text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] hover:bg-[var(--sf-surface-2)] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)]"
                >
                  <span>Details &amp; 5-Star Objectives</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-[var(--sf-text-muted)] transition-transform duration-200 ${
                      detailsOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {detailsOpen && (
                  <div
                    data-testid="sector-details-drawer"
                    className="mt-2 px-2 pb-1 space-y-3"
                  >
                    <p className="text-[13px] sm:text-sm text-[var(--sf-text-secondary)] leading-relaxed">
                      {currentLevel.subtitle}
                    </p>

                    <div
                      data-testid="sector-details-planned-biome"
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-xs"
                    >
                      <span className="inline-flex items-center gap-1.5 text-[var(--sf-text-muted)] font-medium">
                        <Compass
                          className="w-3.5 h-3.5 text-[var(--sf-secondary-text)] shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          Planned Biome:{' '}
                          <strong className="text-[var(--sf-text)] font-semibold">
                            {currentLevel.plannedTheme}
                          </strong>
                        </span>
                      </span>
                      <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-[var(--sf-text-dim)]">
                        Proving Ground Active
                      </span>
                    </div>

                    <div className="space-y-2 text-[13px] text-[var(--sf-text-secondary)] pt-2 border-t border-[var(--sf-border)]">
                      <div className="flex items-start gap-2">
                        <StarGlyph
                          filled={currentRecord.normalClear}
                          className="w-4 h-4 shrink-0 mt-0.5"
                        />
                        <span className="leading-snug">
                          {currentLevel.challenges.normalClearLabel}
                        </span>
                      </div>
                      <div className="flex items-start gap-2">
                        <StarGlyph
                          filled={currentRecord.perfectHp}
                          className="w-4 h-4 shrink-0 mt-0.5"
                        />
                        <span className="leading-snug">
                          {currentLevel.challenges.perfectHpLabel}
                        </span>
                      </div>
                      <div className="flex items-start gap-2">
                        <StarGlyph
                          filled={currentRecord.speedClear}
                          className="w-4 h-4 shrink-0 mt-0.5"
                        />
                        <span className="leading-snug">
                          {currentLevel.challenges.speedClearLabel}
                        </span>
                      </div>
                      <div className="flex items-start gap-2">
                        <StarGlyph
                          filled={currentRecord.hardcoreClear}
                          hardcore
                          className="w-4 h-4 shrink-0 mt-0.5"
                        />
                        <span className="leading-snug">
                          {currentLevel.challenges.hardcoreLabel}
                        </span>
                      </div>
                      <div className="flex items-start gap-2">
                        <StarGlyph
                          filled={currentRecord.endlessStar}
                          endless
                          className="w-4 h-4 shrink-0 mt-0.5"
                        />
                        <span className="leading-snug text-violet-500 font-medium">
                          {currentLevel.challenges.endlessLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Prominent Primary DEPLOY CTA in natural thumb reach above mobile bottom nav */}
            <div className="w-full pt-1">
              <button
                type="button"
                data-testid="deploy-mission-btn"
                data-start="true"
                disabled={deployDisabled}
                onClick={onStart}
                className={`w-full flex items-center justify-center gap-2.5 px-6 min-h-[56px] rounded-2xl active:scale-[0.985] font-display text-2xl font-extrabold tracking-wider uppercase transition-all shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-55 disabled:cursor-not-allowed ${
                  !currentUnlocked
                    ? 'bg-[var(--sf-surface-2)] border border-[var(--sf-border-strong)] text-[var(--sf-text-muted)] shadow-none'
                    : selectedMode === 'endless'
                      ? 'bg-violet-600 hover:bg-violet-500 text-white'
                      : selectedMode === 'hardcore'
                        ? 'bg-red-600 hover:bg-red-500 text-white'
                        : 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)]'
                }`}
              >
                {!currentUnlocked ? (
                  <>
                    <Lock className="w-5 h-5 shrink-0" />
                    <span className="text-lg">Clear Sector {currentLevel.index} to Unlock</span>
                  </>
                ) : (
                  <>
                    <Play className="w-5 h-5 fill-current shrink-0" />
                    <span>
                      Deploy
                      {selectedMode === 'hardcore'
                        ? ' · Hardcore'
                        : selectedMode === 'endless'
                          ? ' · Endless'
                          : ''}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-5">
            {activeTab === 'armory' && (
              <ArmoryModal
                save={save}
                activeTheme={activeTheme}
                unlockedThemes={unlockedThemes}
                adminMode={adminMode}
                embedded
                onUnlockTower={onUnlockTower}
                onBuyTurretUpgrade={onBuyTurretUpgrade}
                onBuyUpgrade={onBuyUpgrade}
                onRespec={onRespec}
                onSelectTheme={onSelectTheme}
              />
            )}

            {activeTab === 'manual' && (
              <TutorialManualPanel
                unlockedTowers={save.unlockedTowers}
                seenEnemies={save.seenEnemies}
                adminMode={adminMode}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
};
