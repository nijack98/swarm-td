import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Dna,
  GraduationCap,
  Infinity as InfinityIcon,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Palette,
  Play,
  Settings,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Star,
  Trophy,
  User,
  Wrench,
} from 'lucide-react';
import { getAccountLevelInfo } from '../config/account';
import { CURRENT_SERIES_NAME, CURRENT_VERSION } from '../config/changelog';
import { ENEMY_DEFS } from '../config/enemies';
import { BIOME_PACKS, LEVEL_DEFS } from '../config/levels';
import { THEME_LIST } from '../config/themes';
import { TOWER_DEFS } from '../config/towers';
import {
  AvatarId,
  BarricadeBranchId,
  BlackMarketRelicId,
  EquippedCosmetics,
  GameMode,
  MenuNotificationBucketId,
  SaveData,
  SupplyCrateTierId,
  ThemeId,
  resolveLevelMapSize,
} from '../config/types';
import { formatCompactBiomass } from '../config/upgrades';
import {
  AdminCrateTestConfig,
  areMainSectorsUnlocked,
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
import {
  getUnseenCountsByBucket,
  isMenuNotificationItemUnseen,
  shouldAutoClearTabOnVisit,
} from '../engine/seenNotifications';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import { getHighScoreBoardKey, getHighScoresForLevelMode } from '../engine/scoring';
import { ManualJumpTarget } from '../config/manualData';
import { AccountPanel } from './AccountPanel';
import { ArmoryLiveSubTab, ArmoryModal } from './ArmoryModal';
import { ArmouryTourOverlay, ArmouryTourStep } from './ArmouryTourOverlay';
import { CompactRoadmapStrip } from './ChangelogModal';
import { CosmeticsPanel } from './CosmeticsPanel';
import {
  NewItemPill,
  NotificationDot,
  ReadAllNotificationsButton,
} from './NotificationDot';
import { DEFAULT_PC_KEYBINDS, PcKeybindMap } from '../config/hotkeys';
import { buildBiomeReconGraph } from '../data/radarGraph';
import { StarGlyph, SwarmfrontEmblem } from './TowerGlyph';
import { TutorialManualPanel } from './TutorialManualPanel';
import {
  ClassifiedIntelPeek,
  RadarCrosshairBrackets,
  triggerRadarFeedback,
} from './WarRoomRadarKit';

export type MainMenuTab = 'play' | 'armory' | 'cosmetics' | 'manual' | 'account';
export type PlayStage = 'biome' | 'level' | 'mode';

interface TitleScreenProps {
  save: SaveData;
  notificationSave?: SaveData;
  activeTheme: ThemeId;
  unlockedThemes: ThemeId[];
  adminMode: boolean;
  isPcHoverClear?: boolean;
  pcKeybinds?: PcKeybindMap;
  activeTab: MainMenuTab;
  selectedLevelId: string;
  selectedMode: GameMode;
  resetDrain?: { snapshot: ResetDrainSnapshot; progress: number } | null;
  onChangeTab: (tab: MainMenuTab) => void;
  onArmorySubTabChange?: (subTab: ArmoryLiveSubTab) => void;
  onSelectLevel: (levelId: string) => void;
  onSelectMode: (mode: GameMode) => void;
  onStart: () => void;
  onStartBootcamp?: () => void;
  onSkipBootcamp?: () => void;
  onUpdateLoadout?: (nextLoadout: (string | null)[]) => void;
  onUnlockLoadoutSlot?: (slotIndex: number) => void;
  onSaveLoadoutPreset?: (presetIndex: number) => void;
  onApplyLoadoutPreset?: (presetIndex: number) => void;
  onUnlockTower: (towerId: string) => void;
  onUnlockTrapBranch?: (branchId: BarricadeBranchId) => void;
  onBuyTurretUpgrade: (upgradeKey: string) => void;
  onDowngradeTurretUpgrade?: (upgradeKey: string) => void;
  onSelectTheme: (themeId: ThemeId) => void;
  onUpdateCosmetics: (patch: Partial<EquippedCosmetics>) => void;
  onUpdateAccount: (patch: { username?: string; avatarId?: AvatarId }) => void;
  onMarkNotificationSeen?: (
    bucketId: MenuNotificationBucketId,
    itemIds: string | readonly string[]
  ) => void;
  onReadAllNotifications?: (bucketId: MenuNotificationBucketId) => void;
  onNotify: (msg: string, tone: 'info' | 'success' | 'error') => void;
  onBuyUpgrade: (nodeId: string) => void;
  onRespec: () => void;
  onOpenStandardCrate?: () => void;
  onOpenStashedCrate?: (tierId: SupplyCrateTierId) => void;
  onToggleRelic?: (relicId: BlackMarketRelicId) => void;
  onSalvageDuplicateRelic?: (relicId: BlackMarketRelicId) => number;
  onSetOverwatchTarget?: (towerId: string | null) => void;
  onEquipCrateCosmetic?: (cosmeticId: string | null) => void;
  adminCrateTestConfig?: AdminCrateTestConfig;
  onSetAdminForcedCrateTier?: (tierId: SupplyCrateTierId | null) => void;
  onSetAdminCustomCrateWeight?: (tierId: SupplyCrateTierId, weight: number) => void;
  onResetAdminCrateTestConfig?: () => void;
  onOpenLeaderboards: () => void;
  onOpenSettings: () => void;
  onOpenChangelog: () => void;
  onOpenRoadmap?: (nodeId?: string) => void;
  onOpenMapGenerator?: () => void;
  armouryTourStep?: ArmouryTourStep | null;
  onAdvanceArmouryTour?: () => void;
  onSkipArmouryTour?: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  notificationSave,
  activeTheme,
  unlockedThemes,
  adminMode,
  isPcHoverClear = false,
  pcKeybinds = DEFAULT_PC_KEYBINDS,
  activeTab,
  selectedLevelId,
  selectedMode,
  resetDrain = null,
  onChangeTab,
  onArmorySubTabChange,
  onSelectLevel,
  onSelectMode,
  onStart,
  onStartBootcamp,
  onSkipBootcamp,
  onUpdateLoadout,
  onUnlockLoadoutSlot,
  onSaveLoadoutPreset,
  onApplyLoadoutPreset,
  onUnlockTower,
  onUnlockTrapBranch,
  onBuyTurretUpgrade,
  onDowngradeTurretUpgrade,
  onSelectTheme,
  onUpdateCosmetics,
  onUpdateAccount,
  onMarkNotificationSeen,
  onReadAllNotifications,
  onNotify,
  onBuyUpgrade,
  onRespec,
  onOpenStandardCrate,
  onOpenStashedCrate,
  onToggleRelic,
  onSalvageDuplicateRelic,
  onSetOverwatchTarget,
  onEquipCrateCosmetic,
  adminCrateTestConfig,
  onSetAdminForcedCrateTier,
  onSetAdminCustomCrateWeight,
  onResetAdminCrateTestConfig,
  onOpenLeaderboards,
  onOpenSettings,
  onOpenChangelog,
  onOpenRoadmap,
  onOpenMapGenerator,
  armouryTourStep = null,
  onAdvanceArmouryTour,
  onSkipArmouryTour,
}) => {
  const [playStage, setPlayStage] = useState<PlayStage>('biome');
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [upcomingBiomesOpen, setUpcomingBiomesOpen] = useState(false);
  const [selectedReconBiomeId, setSelectedReconBiomeId] = useState<string | null>(null);
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [mapGenSelected, setMapGenSelected] = useState(false);
  const [manualJumpTarget, setManualJumpTarget] =
    useState<ManualJumpTarget | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const swipeStartYRef = useRef<number | null>(null);

  const handleSelectMainTab = (nextTab: MainMenuTab) => {
    if (shouldAutoClearTabOnVisit(isPcHoverClear)) {
      onReadAllNotifications?.(nextTab);
    }
    onChangeTab(nextTab);
  };

  const isDraining = Boolean(resetDrain);
  const drainP = resetDrain?.progress ?? 0;
  const snap = resetDrain?.snapshot ?? null;

  const notifSource = notificationSave ?? save;
  const unseenCounts = getUnseenCountsByBucket(notifSource, CURRENT_VERSION);
  const accountLevel = getAccountLevelInfo(save.account?.xp ?? 0).level;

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
  const currentMapSize = resolveLevelMapSize(currentLevel);
  const displayDifficultyLabel = currentLevel.difficultyLabel.replace(
    new RegExp(`^${currentMapSize}\\s*·\\s*`, 'i'),
    ''
  );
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
  const mainSectorsUnlocked = areMainSectorsUnlocked(save, adminMode);
  const effectivePlayStage: PlayStage = !mainSectorsUnlocked
    ? 'biome'
    : playStage === 'mode' && !currentUnlocked
      ? 'level'
      : playStage;

  const playableBiome =
    BIOME_PACKS.find((pack) => pack.playable) ?? BIOME_PACKS[0];
  const upcomingBiomes = BIOME_PACKS.filter((pack) => !pack.playable);
  const rawClearedSectors = LEVEL_DEFS.filter(
    (lvl) => getLevelRecord(save, lvl.id).normalClear
  ).length;
  const clearedSectorsCount = snap
    ? computeDrainedValue(rawClearedSectors, drainP, 0)
    : rawClearedSectors;
  const maxCampaignStars = LEVEL_DEFS.length * 5;

  const goToPlayStage = (nextStage: PlayStage, isBack = false) => {
    if (isDraining) return;
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    if (isBack) {
      audio.playMenuToggle(false);
    } else {
      audio.playMenuTab();
    }
    getSharedHaptics().uiTap();
    setDetailsOpen(false);
    setPlayStage(nextStage);
  };

  const lastSector = LEVEL_DEFS[LEVEL_DEFS.length - 1];
  const mapGenUnlocked = Boolean(
    adminMode || (lastSector && getLevelRecord(save, lastSector.id).normalClear)
  );
  const totalStripCount = LEVEL_DEFS.length + 1;
  const activeStripIndex = mapGenSelected ? LEVEL_DEFS.length : currentIndex;

  const selectMapGeneratorTile = () => {
    if (isDraining) return;
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuTab();
    getSharedHaptics().uiTap();
    setDetailsOpen(false);
    setMapGenSelected(true);
  };

  const switchToLevelIndex = (nextIdx: number) => {
    if (isDraining) return;
    const wrapped = (nextIdx + totalStripCount) % totalStripCount;
    if (wrapped === LEVEL_DEFS.length) {
      selectMapGeneratorTile();
      return;
    }
    const target = LEVEL_DEFS[wrapped];
    if (!target) return;
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuTab();
    getSharedHaptics().uiTap();
    setMapGenSelected(false);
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
      switchToLevelIndex(dx < 0 ? activeStripIndex + 1 : activeStripIndex - 1);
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
      badge: mainSectorsUnlocked
        ? `${clearedSectorsCount}/${LEVEL_DEFS.length}`
        : 'Bootcamp',
      icon: <Play className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'armory',
      label: 'Armoury',
      badge: `${unlockedTowersDisplay}/${TOWER_DEFS.length}`,
      icon: <Wrench className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'cosmetics',
      label: 'Cosmetics',
      badge: `${unlockedThemes.length}/${THEME_LIST.length}`,
      icon: <Palette className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'manual',
      label: 'Manual',
      badge: `${seenEnemiesDisplay}/${ENEMY_DEFS.length}`,
      icon: <BookOpen className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'account',
      label: 'Account',
      badge: `Lv ${accountLevel}`,
      icon: <User className="w-4 h-4 shrink-0" />,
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
      {/* Subtle danger vignette while draining stats down to zero */}
      {isDraining && (
        <div
          aria-hidden="true"
          data-testid="reset-drain-overlay"
          className="pointer-events-none fixed inset-0 z-30 border-2 border-[var(--sf-danger-border)] bg-[var(--sf-danger-soft)] opacity-60"
        />
      )}

      {/* Single Slim Persistent Top Header Row (Logo, Stars, Biomass, Ranks, Updates dot, Settings) */}
      <header
        data-testid="title-slim-header"
        className="shrink-0 w-full border-b border-[var(--sf-border)] sf-glass-bar"
      >
        <div className="w-full px-2.5 sm:px-4 lg:px-5 min-h-[54px] py-1 flex items-center justify-between gap-1.5 sm:gap-3">
          {/* Left: Non-floating Desktop Rail Toggle + Compact SWARMFRONT Mark + Optional Admin Chip */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 pl-0.5 sm:pl-0">
            <button
              type="button"
              data-testid="desktop-rail-toggle-btn"
              onClick={() => {
                const audio = getSharedAudio();
                audio.unlockFromGesture();
                audio.playMenuToggle(!railCollapsed);
                getSharedHaptics().uiTap();
                setRailCollapsed((prev) => !prev);
              }}
              aria-label={railCollapsed ? 'Expand navigation rail' : 'Collapse navigation rail'}
              title={railCollapsed ? 'Expand sidebar rail' : 'Collapse sidebar rail'}
              className="hidden lg:inline-flex w-10 h-10 items-center justify-center rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] transition-colors shrink-0"
            >
              {railCollapsed ? (
                <PanelLeftOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
            </button>

            <SwarmfrontEmblem className="w-[100px] min-[380px]:w-[112px] sm:w-[138px] max-w-full h-auto shrink-0" />

            {showAdminInfinity && (
              <span
                data-testid="title-admin-badge"
                title="Admin Mode active — all sectors, modes, turrets & Field Manual unlocked (real save untouched)"
                className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] font-mono-num text-[10px] font-extrabold uppercase tracking-tight text-[var(--sf-admin-text)] whitespace-nowrap shrink-0"
              >
                ADMIN
              </span>
            )}
          </div>

          {/* Right: Stars + Biomass Capsule, Ranks, Updates (with dot), Settings */}
          <div className="flex items-center justify-end gap-0.5 min-[380px]:gap-1 sm:gap-1.5 shrink-0">
            {isDraining && (
              <span
                data-testid="reset-drain-banner"
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] font-mono-num text-xs font-bold uppercase tracking-wider animate-pulse"
              >
                Wiping…
              </span>
            )}

            {/* Combined Stars & Biomass Capsule */}
            <div
              className={`flex items-center rounded-xl px-1.5 sm:px-2.5 min-h-[38px] sm:min-h-[42px] border transition-colors ${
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
                className="flex items-center gap-0.5 sm:gap-1 pr-1.5 sm:pr-2 border-r border-[var(--sf-border)]"
              >
                <StarGlyph
                  filled={!isDraining || totalStars > 0}
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0"
                />
                <span
                  className={`font-mono-num text-[10.5px] sm:text-sm font-bold whitespace-nowrap ${
                    isDraining
                      ? 'text-[var(--sf-danger-text)]'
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
                className="flex items-center gap-0.5 sm:gap-1 pl-1.5 sm:pl-2"
              >
                <Dna
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                    isDraining
                      ? 'text-[var(--sf-accent-text)]'
                      : showAdminInfinity
                        ? 'text-[var(--sf-admin-text)]'
                        : 'text-[var(--sf-bio-text)]'
                  }`}
                />
                <span
                  className={`font-mono-num text-[10.5px] sm:text-sm font-bold whitespace-nowrap ${
                    isDraining
                      ? 'text-[var(--sf-accent-text)]'
                      : showAdminInfinity
                        ? 'text-[var(--sf-admin-text)]'
                        : 'text-[var(--sf-bio-text)]'
                  }`}
                >
                  {showAdminInfinity ? '∞' : formatCompactBiomass(availableBiomass)}
                </span>
              </div>
            </div>

            {/* Ranks / Leaderboards Button */}
            <button
              type="button"
              data-testid="open-leaderboards-btn"
              disabled={isDraining}
              onClick={onOpenLeaderboards}
              aria-label="Open Leaderboards"
              title="Leaderboards (Top Biomass Runs)"
              className="min-w-[40px] min-[380px]:min-w-[44px] sm:min-w-[48px] min-h-[48px] px-0.5 min-[380px]:px-1 sm:px-2.5 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] hover:border-[var(--sf-accent-border)] text-[var(--sf-text)] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-40 whitespace-nowrap"
            >
              <Trophy className="w-4 h-4 shrink-0 text-[var(--sf-star-text)]" aria-hidden="true" />
              <span className="font-display text-[8.5px] min-[380px]:text-[9px] sm:text-xs font-bold uppercase tracking-wide leading-none">
                Ranks
              </span>
            </button>

            {/* Updates Button + Unread Dot */}
            <button
              type="button"
              data-testid="title-version-badge"
              disabled={isDraining}
              onClick={onOpenChangelog}
              aria-label={`Open Update Log and Visual Roadmap (${CURRENT_VERSION} — ${CURRENT_SERIES_NAME})`}
              title={`Update Log & Visual Roadmap (${CURRENT_VERSION} — ${CURRENT_SERIES_NAME})`}
              className="relative min-w-[40px] min-[380px]:min-w-[44px] sm:min-w-[48px] min-h-[48px] px-0.5 min-[380px]:px-1 sm:px-2.5 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] hover:border-[var(--sf-secondary-border)] text-[var(--sf-text)] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-40 whitespace-nowrap"
            >
              <ScrollText className="w-4 h-4 shrink-0 text-[var(--sf-secondary-text)]" aria-hidden="true" />
              <span className="font-display text-[8.5px] min-[380px]:text-[9px] sm:text-xs font-bold uppercase tracking-wide leading-none">
                Updates
              </span>
              {!isDraining && unseenCounts.changelog > 0 && (
                <NotificationDot
                  testId="changelog-unseen-dot"
                  className="absolute top-1 right-1"
                />
              )}
            </button>

            {/* Settings Button */}
            <button
              type="button"
              data-testid="open-settings-btn"
              disabled={isDraining}
              onClick={onOpenSettings}
              aria-label="Open Settings"
              title="Settings, Audio, FPS Cap & Build Info"
              className="min-w-[40px] min-[380px]:min-w-[44px] sm:min-w-[48px] min-h-[48px] px-0.5 min-[380px]:px-1 sm:px-2.5 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] hover:border-[var(--sf-accent-border)] text-[var(--sf-text)] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-40 whitespace-nowrap"
            >
              <Settings className="w-4 h-4 shrink-0 text-[var(--sf-text-secondary)]" aria-hidden="true" />
              <span className="font-display text-[8.5px] min-[380px]:text-[9px] sm:text-xs font-bold uppercase tracking-wide leading-none">
                Settings
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Responsive Split Shell:
          - Mobile / Compact (<1024px): Scrollable center stage on top + Slim docked bottom nav
          - Desktop (>=1024px): Non-floating left sidebar rail + Scrollable center stage */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <nav
          data-testid="main-menu-tabs"
          data-rail-collapsed={railCollapsed ? 'true' : 'false'}
          role="tablist"
          aria-label="Primary Menu Navigation"
          className={`order-2 lg:order-1 shrink-0 w-full border-t lg:border-t-0 lg:border-r border-[var(--sf-border)] sf-glass-bar sf-safe-bottom lg:pb-0 lg:py-3 lg:px-2.5 transition-[width] duration-150 ${
            railCollapsed ? 'lg:w-[68px]' : 'lg:w-52 xl:w-56'
          }`}
        >
          <div className="grid grid-cols-5 lg:flex lg:flex-col lg:gap-1.5">
            {primaryTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              const hasUnseen = !isDraining && unseenCounts[tab.id] > 0;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={tab.label}
                  title={railCollapsed ? `${tab.label}${tab.badge ? ` (${tab.badge})` : ''}` : undefined}
                  data-testid={`menu-tab-${tab.id}`}
                  data-has-unseen={hasUnseen ? 'true' : 'false'}
                  disabled={isDraining}
                  onClick={() => {
                    const audio = getSharedAudio();
                    audio.unlockFromGesture();
                    audio.playMenuTab();
                    getSharedHaptics().uiTap();
                    handleSelectMainTab(tab.id);
                  }}
                  className={`relative flex flex-col [@media(max-height:440px)]:flex-row lg:flex-row items-center ${
                    railCollapsed ? 'lg:justify-center lg:px-0' : 'lg:justify-between lg:px-3'
                  } justify-center gap-0.5 [@media(max-height:440px)]:gap-1.5 lg:gap-2.5 px-1 min-h-[50px] [@media(max-height:440px)]:min-h-[44px] lg:min-h-[48px] lg:rounded-xl font-display font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-50 ${
                    isActive
                      ? 'text-[var(--sf-accent-text)] bg-[var(--sf-accent-soft)] lg:bg-[var(--sf-accent)] lg:text-[var(--sf-accent-fg)] lg:shadow-sm'
                      : 'text-[var(--sf-text-muted)] hover:text-[var(--sf-text)] hover:bg-[var(--sf-surface-2)]'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="lg:hidden absolute top-0 inset-x-2.5 h-0.5 rounded-b-full bg-[var(--sf-accent)]"
                    />
                  )}
                  <span className="flex items-center gap-2 min-w-0">
                    {tab.icon}
                    <span
                      className={`text-[10px] [@media(max-height:440px)]:text-xs lg:text-sm uppercase leading-none ${
                        railCollapsed ? 'lg:sr-only' : ''
                      }`}
                    >
                      {tab.label}
                    </span>
                  </span>
                  {tab.badge && !railCollapsed && (
                    <span
                      className={`hidden lg:inline font-mono-num text-[11px] font-semibold px-1.5 py-0.5 rounded-md ${
                        isActive
                          ? 'bg-[var(--sf-surface)]/20 text-[var(--sf-accent-fg)]'
                          : 'bg-[var(--sf-surface-2)] text-[var(--sf-text-muted)]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                  {hasUnseen && (
                    <NotificationDot
                      onAccentFill={isActive}
                      testId={`menu-tab-dot-${tab.id}`}
                      className="absolute top-1.5 right-2 lg:top-1.5 lg:right-1.5"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Single-Focus Scrollable Center Stage */}
        <div
          data-testid="menu-center-stage"
          className="order-1 lg:order-2 flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain"
        >
          {activeTab === 'play' ? (
            effectivePlayStage === 'biome' ? (
              /* =============================================================
                 STAGE 1: BIOME SELECT (Testing Grounds + Collapsible Upcoming Biomes)
                 ============================================================= */
              <div
                data-testid="menu-panel-play"
                data-play-stage="biome"
                className="max-w-3xl mx-auto w-full px-3.5 sm:px-6 py-3.5 sm:py-5 flex flex-col gap-3.5"
              >
                <div className="flex flex-wrap items-end justify-between gap-2 px-0.5">
                  <div>
                    <div className="font-mono-num text-[11px] font-bold uppercase tracking-widest text-[var(--sf-text-muted)]">
                      Step 1 / 3 · Select Biome
                    </div>
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-[var(--sf-text)] leading-tight mt-0.5">
                      Deployment Zones
                    </h1>
                  </div>
                  <span className="font-mono-num text-[11px] font-semibold text-[var(--sf-text-muted)]">
                    1 / {BIOME_PACKS.length} Active
                  </span>
                </div>

                {!isDraining && unseenCounts.play > 0 && onReadAllNotifications && (
                  <div
                    data-testid="play-unread-strip"
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)]"
                  >
                    <span className="text-xs font-semibold text-[var(--sf-text)]">
                      {unseenCounts.play} unread deployment notification{unseenCounts.play === 1 ? '' : 's'}
                    </span>
                    <ReadAllNotificationsButton
                      unseenCount={unseenCounts.play}
                      onReadAll={() => onReadAllNotifications('play')}
                      testId="read-all-play-btn"
                    />
                  </div>
                )}

              {/* First-Time Bootcamp Gate Card */}
              {!mainSectorsUnlocked &&
                (() => {
                  const isBootcampUnseen =
                    !isDraining &&
                    isMenuNotificationItemUnseen(
                      notifSource,
                      'play',
                      'bootcamp:first_deployment'
                    );
                  return (
                    <div
                      data-testid="bootcamp-gate-card"
                      onMouseEnter={() => {
                        if (isPcHoverClear && isBootcampUnseen) {
                          onMarkNotificationSeen?.(
                            'play',
                            'bootcamp:first_deployment'
                          );
                        }
                      }}
                      className="w-full bg-[var(--sf-surface)] border-2 border-[var(--sf-accent)] rounded-2xl p-4 sm:p-5 shadow-xl space-y-3"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] font-mono-num text-[10px] font-extrabold uppercase tracking-wider">
                          <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          First Deployment · 5 Guided Rounds
                        </span>
                        {isBootcampUnseen && (
                          <NewItemPill
                            label="New"
                            testId="bootcamp-first-deployment-unseen"
                          />
                        )}
                      </div>

                      <div>
                        <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-[var(--sf-text)] leading-tight">
                          Bootcamp Training
                        </h2>
                        <p className="text-[13px] sm:text-sm text-[var(--sf-text-secondary)] mt-1 leading-snug">
                          Learn placement, live upgrades, turret cloning, and Cryo Shatter in a quick 5-round unlosable training run — or skip straight to Testing Grounds.
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                        <button
                          type="button"
                          data-testid="start-bootcamp-btn"
                          disabled={isDraining}
                          onClick={() => {
                            if (isBootcampUnseen) {
                              onMarkNotificationSeen?.(
                                'play',
                                'bootcamp:first_deployment'
                              );
                            }
                            onStartBootcamp?.();
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-base font-extrabold uppercase tracking-wider shadow-md transition-colors disabled:opacity-50"
                        >
                          <GraduationCap className="w-5 h-5 shrink-0" aria-hidden="true" />
                          <span>Start Bootcamp</span>
                        </button>
                        <button
                          type="button"
                          data-testid="menu-skip-tutorial-btn"
                          disabled={isDraining}
                          onClick={() => {
                            if (isBootcampUnseen) {
                              onMarkNotificationSeen?.(
                                'play',
                                'bootcamp:first_deployment'
                              );
                            }
                            onSkipBootcamp?.();
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-3 min-h-[48px] rounded-xl bg-transparent hover:bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[var(--sf-text-muted)] hover:text-[var(--sf-text)] text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-50"
                        >
                          <SkipForward className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
                          <span>Skip Tutorial</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}

              {/* Featured Playable Biome Card: Testing Grounds */}
              {playableBiome &&
                (mainSectorsUnlocked ? (
                  (() => {
                    const isTestingGroundsUnseen =
                      !isDraining &&
                      isMenuNotificationItemUnseen(
                        notifSource,
                        'play',
                        'biome:testing_grounds'
                      );
                    return (
                      <button
                        type="button"
                        data-testid={`biome-card-${playableBiome.id}`}
                        disabled={isDraining}
                        onMouseEnter={() => {
                          if (isPcHoverClear && isTestingGroundsUnseen) {
                            onMarkNotificationSeen?.(
                              'play',
                              'biome:testing_grounds'
                            );
                          }
                        }}
                        onClick={() => {
                          if (isTestingGroundsUnseen) {
                            onMarkNotificationSeen?.(
                              'play',
                              'biome:testing_grounds'
                            );
                          }
                          goToPlayStage('level', false);
                        }}
                        className="group w-full text-left bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-2)] border-2 border-[var(--sf-accent-border)] hover:border-[var(--sf-accent)] rounded-2xl p-4 sm:p-5 shadow-xl transition-all active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-50"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] font-mono-num text-[10px] font-extrabold uppercase tracking-wider">
                                <Compass className="w-3 h-3 shrink-0" aria-hidden="true" />
                                Playable
                              </span>
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)] font-mono-num text-[10px] font-bold uppercase tracking-wider">
                                {playableBiome.levelIds.length} Sectors
                              </span>
                              {isTestingGroundsUnseen && (
                                <NewItemPill
                                  label="Unlocked"
                                  testId="biome-testing-grounds-unseen"
                                />
                              )}
                            </div>

                            <div>
                              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-[var(--sf-text)] leading-tight">
                                {playableBiome.name}
                              </h2>
                              <p className="text-[13px] sm:text-sm text-[var(--sf-text-secondary)] mt-0.5 leading-snug">
                                {playableBiome.description}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs font-mono-num font-bold text-[var(--sf-text-muted)]">
                              <span className="inline-flex items-center gap-1 text-[var(--sf-star-text)]">
                                <StarGlyph filled className="w-3.5 h-3.5 shrink-0" />
                                {totalStars}/{maxCampaignStars} Stars
                              </span>
                              <span aria-hidden="true" className="text-[var(--sf-text-dim)]">
                                ·
                              </span>
                              <span className="text-[var(--sf-text-secondary)]">
                                {clearedSectorsCount}/{LEVEL_DEFS.length} Cleared
                              </span>
                            </div>
                          </div>

                          <div className="w-12 h-12 rounded-xl bg-[var(--sf-accent)] group-hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] flex items-center justify-center shrink-0 shadow-md transition-colors">
                            <ChevronRight className="w-6 h-6" />
                          </div>
                        </div>
                      </button>
                    );
                  })()
                ) : (
                  <button
                    type="button"
                    data-testid={`biome-card-${playableBiome.id}`}
                    disabled
                    aria-disabled="true"
                    className="w-full text-left bg-[var(--sf-surface-2)] border border-[var(--sf-border)] rounded-2xl p-4 sm:p-5 opacity-70 cursor-not-allowed select-none"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-muted)] font-mono-num text-[10px] font-extrabold uppercase tracking-wider">
                            <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                            Locked — Complete or Skip Bootcamp First
                          </span>
                        </div>
                        <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-[var(--sf-text-secondary)] leading-tight">
                          {playableBiome.name}
                        </h2>
                        <p className="text-[13px] sm:text-sm text-[var(--sf-text-muted)] leading-snug">
                          {playableBiome.description}
                        </p>
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-muted)] flex items-center justify-center shrink-0">
                        <Lock className="w-5 h-5" />
                      </div>
                    </div>
                  </button>
                ))}

              {/* Compact Replay Bootcamp Card (when unlocked) */}
              {mainSectorsUnlocked && onStartBootcamp && (
                <div className="w-full rounded-xl bg-[var(--sf-surface)] border border-[var(--sf-border)] px-3.5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-lg bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] flex items-center justify-center shrink-0">
                      <GraduationCap className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-base font-bold text-[var(--sf-text)] leading-tight">
                        Bootcamp Training
                      </div>
                      <div className="text-xs text-[var(--sf-text-muted)] leading-snug">
                        5 guided rounds · Practice core controls anytime
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="play-replay-bootcamp-btn"
                    disabled={isDraining}
                    onClick={onStartBootcamp}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[48px] rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-xs font-bold whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                  >
                    <GraduationCap className="w-4 h-4 shrink-0 text-[var(--sf-accent-text)]" aria-hidden="true" />
                    <span>Replay Bootcamp</span>
                  </button>
                </div>
              )}

              {/* Collapsible Upcoming Biomes Sector Recon Radar */}
              <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] overflow-hidden">
                <button
                  type="button"
                  data-testid="upcoming-biomes-toggle"
                  aria-expanded={upcomingBiomesOpen}
                  onClick={() => {
                    const next = !upcomingBiomesOpen;
                    const audio = getSharedAudio();
                    audio.unlockFromGesture();
                    audio.playMenuToggle(next);
                    getSharedHaptics().uiTap();
                    setUpcomingBiomesOpen(next);
                    if (next && !selectedReconBiomeId && upcomingBiomes[0]) {
                      setSelectedReconBiomeId(upcomingBiomes[0].id);
                    }
                  }}
                  className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--sf-surface-2)] transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Lock className="w-3.5 h-3.5 text-[var(--sf-text-muted)] shrink-0" aria-hidden="true" />
                    <span className="font-mono-num text-xs font-bold uppercase tracking-wider text-[var(--sf-text-secondary)]">
                      Upcoming Biomes
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--sf-surface-2)] border border-[var(--sf-border)] font-mono-num text-[10px] font-bold text-[var(--sf-text-muted)] whitespace-nowrap">
                      {upcomingBiomes.length} Planned
                    </span>
                    <span className="hidden sm:inline text-xs text-[var(--sf-text-muted)] truncate">
                      · {upcomingBiomes.slice(0, 2).map((b) => b.name).join(', ')} +{Math.max(0, upcomingBiomes.length - 2)}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-[var(--sf-text-muted)] transition-transform duration-200 ${
                      upcomingBiomesOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {upcomingBiomesOpen && (() => {
                  const reconGraph = buildBiomeReconGraph(BIOME_PACKS);
                  const activeReconNode =
                    reconGraph.nodes.find((n) => n.id === selectedReconBiomeId) ??
                    reconGraph.nodes[0] ??
                    null;

                  return (
                    <div
                      data-testid="upcoming-biomes-grid"
                      className="border-t border-[var(--sf-border)] p-3 space-y-2.5"
                    >
                      <div className="relative rounded-xl border border-[var(--sf-border-strong)] sf-radar-grid overflow-hidden">
                        <div
                          aria-hidden="true"
                          className="sf-radar-sweep absolute inset-y-0 left-0 w-1/4 pointer-events-none z-[1]"
                        />
                        <div className="relative z-[2] overflow-x-auto touch-pan-x">
                          <div
                            className="relative"
                            style={{ width: reconGraph.width, height: reconGraph.height }}
                          >
                            <svg
                              aria-hidden="true"
                              width={reconGraph.width}
                              height={reconGraph.height}
                              className="absolute inset-0 pointer-events-none"
                            >
                              {reconGraph.edges.map((edge) => (
                                <line
                                  key={`${edge.fromId}-${edge.toId}`}
                                  x1={edge.x1}
                                  y1={edge.y1}
                                  x2={edge.x2}
                                  y2={edge.y2}
                                  stroke="var(--sf-border-strong)"
                                  strokeWidth="1.8"
                                  strokeDasharray="6 6"
                                  strokeLinecap="round"
                                  className="sf-radar-dash-flow"
                                />
                              ))}
                            </svg>

                            {activeReconNode && (
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute top-0 left-0 z-[4] transition-transform duration-200 ease-out"
                                style={{
                                  width: 68,
                                  height: 68,
                                  transform: `translate3d(${activeReconNode.x - 34}px, ${activeReconNode.y - 34}px, 0)`,
                                }}
                              >
                                <RadarCrosshairBrackets sizeClass="w-3 h-3" />
                              </div>
                            )}

                            {reconGraph.nodes.map((node) => {
                              const isSelected = activeReconNode?.id === node.id;
                              return (
                                <div
                                  key={node.id}
                                  style={{
                                    position: 'absolute',
                                    left: node.x,
                                    top: node.y,
                                    transform: 'translate(-50%, -50%)',
                                  }}
                                  className="z-[3] flex flex-col items-center"
                                >
                                  <button
                                    type="button"
                                    data-testid={`biome-card-${node.id}`}
                                    aria-pressed={isSelected}
                                    onClick={() => {
                                      triggerRadarFeedback();
                                      setSelectedReconBiomeId(node.id);
                                    }}
                                    className={`relative w-12 h-12 min-w-[48px] min-h-[48px] rounded-full border-2 flex items-center justify-center transition-colors shadow-sm ${
                                      isSelected
                                        ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] text-[var(--sf-accent-text)]'
                                        : 'bg-[var(--sf-surface)] border-[var(--sf-border-strong)] text-[var(--sf-text-secondary)] hover:border-[var(--sf-accent-border)]'
                                    }`}
                                  >
                                    {isSelected && (
                                      <span
                                        aria-hidden="true"
                                        className="sf-radar-ping pointer-events-none absolute inset-0 rounded-full border border-[var(--sf-accent)]"
                                      />
                                    )}
                                    <Lock className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                  <div className="mt-1 px-1.5 py-0.5 rounded bg-[var(--sf-surface)]/95 border border-[var(--sf-border)] text-center max-w-[116px] pointer-events-none">
                                    <div className="font-mono-num text-[8px] font-extrabold uppercase tracking-wider text-[var(--sf-text-muted)] leading-none">
                                      CLASSIFIED
                                    </div>
                                    <div className="font-display text-[11px] font-bold text-[var(--sf-text)] truncate leading-tight mt-0.5">
                                      {node.pack.name}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {activeReconNode && (
                        <ClassifiedIntelPeek
                          testId="biome-recon-intel-card"
                          tag="CLASSIFIED · PLANNED"
                          subtitle="Sector Recon"
                          title={activeReconNode.pack.name}
                          detail={activeReconNode.pack.description}
                          triggerKey={activeReconNode.id}
                        />
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Slim Interactive Horizontal Journey Roadmap Strip */}
              <CompactRoadmapStrip
                onSelectNode={(nodeId) => {
                  if (onOpenRoadmap) {
                    onOpenRoadmap(nodeId);
                  } else {
                    onOpenChangelog();
                  }
                }}
                onExploreRoadmap={() => {
                  if (onOpenRoadmap) {
                    onOpenRoadmap();
                  } else {
                    onOpenChangelog();
                  }
                }}
              />
            </div>
          ) : effectivePlayStage === 'level' ? (
            /* =============================================================
               STAGE 2: LEVEL SELECT (10 Sectors inside Testing Grounds)
               ============================================================= */
            (() => {
              const currentSectorUnseen =
                !isDraining &&
                currentUnlocked &&
                isMenuNotificationItemUnseen(
                  notifSource,
                  'play',
                  `sector:${currentLevel.id}`
                );
              const currentSectorBaseUnseen =
                !isDraining &&
                currentUnlocked &&
                (currentSectorUnseen ||
                  isMenuNotificationItemUnseen(
                    notifSource,
                    'play',
                    `mode:${currentLevel.id}:normal`
                  ));

              return (
                <div
                  data-testid="menu-panel-play"
                  data-play-stage="level"
                  className="max-w-xl mx-auto w-full min-h-full px-3.5 sm:px-6 py-4 sm:py-6 flex flex-col justify-between md:justify-center gap-3.5"
                >
                  {/* Top Stage Bar: Back to Biomes + Breadcrumb */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      data-testid="back-to-biomes-btn"
                      disabled={isDraining}
                      onClick={() => goToPlayStage('biome', true)}
                      className="min-h-[48px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] text-sm font-semibold transition-colors active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-40"
                    >
                      <ArrowLeft className="w-4 h-4 shrink-0" />
                      <span>Back to Biomes</span>
                    </button>
                    <span className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[var(--sf-text-muted)] text-right truncate">
                      {playableBiome?.name ?? 'Testing Grounds'} · 2 / 3
                    </span>
                  </div>

                  {/* Single Focused Sector Card with Prev/Next Arrows & Horizontal Touch Swipe */}
                  <section
                    data-testid={
                      mapGenSelected
                        ? 'sector-card-map-gen'
                        : `sector-card-${currentLevel.id}`
                    }
                    aria-label={
                      mapGenSelected
                        ? 'Selected Sector: Map Generator'
                        : `Selected Sector: ${currentLevel.name}`
                    }
                    onTouchStart={handleCardTouchStart}
                    onTouchEnd={handleCardTouchEnd}
                    onMouseEnter={() => {
                      if (!mapGenSelected && isPcHoverClear && currentSectorUnseen) {
                        onMarkNotificationSeen?.(
                          'play',
                          `sector:${currentLevel.id}`
                        );
                      }
                    }}
                    onClick={() => {
                      if (!mapGenSelected && currentSectorBaseUnseen) {
                        onMarkNotificationSeen?.('play', [
                          `sector:${currentLevel.id}`,
                          `mode:${currentLevel.id}:normal`,
                        ]);
                      }
                    }}
                    className={`w-full bg-[var(--sf-surface)] rounded-2xl p-4 sm:p-6 shadow-xl space-y-4 ${
                      !mapGenSelected && currentSectorUnseen
                        ? 'border border-[var(--sf-accent-border)]'
                        : 'border border-[var(--sf-border)]'
                    }`}
                  >
                    {/* Card Header: < Prev | Sector Title & Index | Next > */}
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        data-testid="sector-prev-btn"
                        disabled={isDraining}
                        onClick={() => switchToLevelIndex(activeStripIndex - 1)}
                        aria-label="Previous Sector"
                        className="w-12 h-12 shrink-0 flex items-center justify-center rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] transition-colors active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-40"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>

                      <div className="flex-1 min-w-0 text-center px-1">
                        <div className="flex items-center justify-center gap-1.5">
                          <span
                            data-testid="sector-counter"
                            className="font-mono-num text-[11px] font-bold uppercase tracking-widest text-[var(--sf-text-muted)]"
                          >
                            {mapGenSelected
                              ? 'CUSTOM ARENA · ★'
                              : `SECTOR ${currentLevel.index + 1} / ${LEVEL_DEFS.length}`}
                          </span>
                          {!mapGenSelected && currentSectorUnseen && (
                            <NewItemPill
                              label="Unlocked"
                              testId={`sector-unseen-pill-${currentLevel.id}`}
                            />
                          )}
                        </div>
                        <div className="flex items-center justify-center gap-1.5 mt-0.5">
                          {(mapGenSelected ? !mapGenUnlocked : !currentUnlocked) && (
                            <Lock
                              className="w-4 h-4 text-[var(--sf-text-muted)] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-[var(--sf-text)] truncate leading-tight">
                            {mapGenSelected ? 'Map Generator' : currentLevel.name}
                          </h1>
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid="sector-next-btn"
                        disabled={isDraining}
                        onClick={() => switchToLevelIndex(activeStripIndex + 1)}
                        aria-label="Next Sector"
                        className="w-12 h-12 shrink-0 flex items-center justify-center rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] transition-colors active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-40"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Slim Touch-Friendly 1–10 + ★ Sector Quick-Jump Strip */}
                    <div
                      data-testid="sector-quick-jump"
                      className="grid grid-cols-6 sm:grid-cols-11 gap-1.5"
                      role="group"
                      aria-label="Quick-jump to Sector 1 through 10 or Map Generator"
                    >
                      {LEVEL_DEFS.map((lvl, idx) => {
                        const isCurrent = !mapGenSelected && idx === currentIndex;
                        const lvlUnlocked = isEffectiveLevelUnlocked(
                          save,
                          lvl.index,
                          adminMode
                        );
                        const lvlCleared = getLevelRecord(save, lvl.id).normalClear;
                        const lvlSectorUnseen =
                          !isDraining &&
                          lvlUnlocked &&
                          isMenuNotificationItemUnseen(
                            notifSource,
                            'play',
                            `sector:${lvl.id}`
                          );
                        const lvlBaseUnseen =
                          !isDraining &&
                          lvlUnlocked &&
                          (lvlSectorUnseen ||
                            isMenuNotificationItemUnseen(
                              notifSource,
                              'play',
                              `mode:${lvl.id}:normal`
                            ));
                        const lvlAnyModeUnseen =
                          !isDraining &&
                          lvlUnlocked &&
                          (lvlBaseUnseen ||
                            isMenuNotificationItemUnseen(
                              notifSource,
                              'play',
                              `mode:${lvl.id}:hardcore`
                            ) ||
                            isMenuNotificationItemUnseen(
                              notifSource,
                              'play',
                              `mode:${lvl.id}:endless`
                            ));

                        return (
                          <button
                            key={lvl.id}
                            type="button"
                            data-testid={`sector-dot-${lvl.id}`}
                            aria-label={`Jump to Sector ${lvl.index + 1}: ${lvl.name}${lvlUnlocked ? '' : ' (Locked)'}`}
                            aria-current={isCurrent ? 'true' : undefined}
                            title={`Sector ${lvl.index + 1} — ${lvl.name}${lvlUnlocked ? '' : ' (Locked)'}`}
                            disabled={isDraining}
                            onMouseEnter={() => {
                              if (isPcHoverClear && lvlSectorUnseen) {
                                onMarkNotificationSeen?.(
                                  'play',
                                  `sector:${lvl.id}`
                                );
                              }
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (lvlSectorUnseen) {
                                onMarkNotificationSeen?.(
                                  'play',
                                  `sector:${lvl.id}`
                                );
                              }
                              switchToLevelIndex(idx);
                            }}
                            className={`relative min-h-[48px] sm:min-h-[40px] px-1 rounded-lg border font-mono-num text-xs font-bold flex items-center justify-center transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-40 ${
                              isCurrent
                                ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] border-[var(--sf-accent)] shadow-sm'
                                : lvlUnlocked
                                  ? 'bg-[var(--sf-surface-2)] text-[var(--sf-text)] border-[var(--sf-border)] hover:border-[var(--sf-accent-border)] hover:bg-[var(--sf-surface-hover)]'
                                  : 'bg-[var(--sf-surface-3)]/75 text-[var(--sf-text-muted)] border-[var(--sf-border)] hover:text-[var(--sf-text)]'
                            }`}
                          >
                            <span>{lvl.index + 1}</span>
                            {lvlAnyModeUnseen ? (
                              <NotificationDot
                                testId={`sector-unseen-dot-${lvl.id}`}
                                className="absolute -top-1 -right-1"
                              />
                            ) : (
                              lvlCleared &&
                              !isCurrent &&
                              !isDraining && (
                                <span
                                  aria-hidden="true"
                                  className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[var(--sf-star-text)]"
                                />
                              )
                            )}
                            {!lvlUnlocked && !isCurrent && (
                              <Lock
                                aria-hidden="true"
                                className="w-2.5 h-2.5 ml-0.5 opacity-80 shrink-0"
                              />
                            )}
                          </button>
                        );
                      })}

                      {/* Dedicated Star (★) Map Generator Tile */}
                      <button
                        type="button"
                        data-testid="sector-dot-map-gen"
                        aria-label={`Open Map Generator${mapGenUnlocked ? '' : ' (Locked — Clear Sector 10)'}`}
                        aria-current={mapGenSelected ? 'true' : undefined}
                        title={
                          mapGenUnlocked
                            ? 'Map Generator — Custom procedural arenas'
                            : 'Map Generator (Locked — Clear Sector 10 to unlock)'
                        }
                        disabled={isDraining}
                        onClick={(e) => {
                          e.stopPropagation();
                          selectMapGeneratorTile();
                        }}
                        className={`relative min-h-[48px] sm:min-h-[40px] px-1 rounded-lg border font-mono-num text-xs font-bold flex items-center justify-center transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-40 ${
                          mapGenSelected
                            ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] border-[var(--sf-accent)] shadow-sm'
                            : mapGenUnlocked
                              ? 'bg-[var(--sf-surface-2)] text-[var(--sf-star-text)] border-[var(--sf-border)] hover:border-[var(--sf-accent-border)] hover:bg-[var(--sf-surface-hover)]'
                              : 'bg-[var(--sf-surface-3)]/75 text-[var(--sf-text-muted)] border-[var(--sf-border)] hover:text-[var(--sf-text)]'
                        }`}
                      >
                        <Star
                          aria-hidden="true"
                          className={`w-3.5 h-3.5 shrink-0 ${
                            mapGenSelected || mapGenUnlocked ? 'fill-current' : ''
                          }`}
                        />
                        {!mapGenUnlocked && !mapGenSelected && (
                          <Lock
                            aria-hidden="true"
                            className="w-2.5 h-2.5 ml-0.5 opacity-80 shrink-0"
                          />
                        )}
                      </button>
                    </div>

                    {mapGenSelected ? (
                      <div
                        data-testid="map-gen-card-body"
                        className="flex flex-col items-center text-center gap-3 py-4 border-y border-[var(--sf-border)]"
                      >
                        <div className="w-12 h-12 rounded-2xl bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] flex items-center justify-center">
                          <Sparkles className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <div className="space-y-1 max-w-sm">
                          <p className="text-sm font-semibold text-[var(--sf-text)]">
                            Build endless custom arenas with 6 layout archetypes.
                          </p>
                          <p className="text-xs text-[var(--sf-text-secondary)] leading-relaxed">
                            Customize map size, water canals, tall cover, blocking freedom, and share seed codes with friends.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-mono-num font-bold text-[var(--sf-text-secondary)]">
                          <span className="px-2 py-0.5 rounded-full bg-[var(--sf-surface-2)] border border-[var(--sf-border)]">
                            6 Archetypes
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[var(--sf-surface-2)] border border-[var(--sf-border)]">
                            Seed Sharing
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[var(--sf-surface-2)] border border-[var(--sf-border)]">
                            Live Preview
                          </span>
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* Clean Unboxed Sector Metadata + Map Size Badge + 5-Star Progress Pips */}
                        <div className="flex flex-col items-center gap-2.5 pt-2 pb-2.5 border-y border-[var(--sf-border)]">
                          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 text-[13px] sm:text-sm font-medium text-[var(--sf-text-secondary)]">
                            <span
                              data-testid="sector-map-size-badge"
                              className="px-2 py-0.5 rounded-full bg-[var(--sf-surface-2)] border border-[var(--sf-border-strong)] font-mono-num text-[11px] font-bold text-[var(--sf-text)]"
                            >
                              {currentMapSize}
                            </span>
                            <span aria-hidden="true" className="text-[var(--sf-text-dim)]">
                              ·
                            </span>
                            <span
                              data-testid="sector-lane-badge"
                              className="font-mono-num font-bold text-[var(--sf-text)]"
                            >
                              {currentLevel.laneCount} Lanes
                            </span>
                            <span aria-hidden="true" className="text-[var(--sf-text-dim)]">
                              ·
                            </span>
                            <span>{displayDifficultyLabel}</span>
                            {showBestBadge && (
                              <>
                                <span aria-hidden="true" className="text-[var(--sf-text-dim)]">
                                  ·
                                </span>
                                <span
                                  data-testid="title-best-biomass"
                                  className={`font-mono-num font-bold ${
                                    isDraining
                                      ? 'text-[var(--sf-danger-text)] animate-pulse'
                                      : 'text-[var(--sf-bio-text)]'
                                  }`}
                                >
                                  Best {displayedBestBiomass.toLocaleString()} Bio
                                </span>
                              </>
                            )}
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

                        {/* Collapsible Details Drawer (collapsed by default) */}
                        <div>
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
                                data-testid="sector-details-map-size"
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-xs"
                              >
                                <span className="font-semibold text-[var(--sf-text-secondary)]">
                                  Arena Size
                                </span>
                                <span className="font-mono-num font-bold text-[var(--sf-text)] px-2 py-0.5 rounded-full bg-[var(--sf-surface-3)] border border-[var(--sf-border-strong)]">
                                  {currentMapSize}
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
                                  <span className="leading-snug text-[var(--sf-admin-text)] font-medium">
                                    {currentLevel.challenges.endlessLabel}
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </section>

                  {/* Stage 2 Primary CTA: Map Generator (on ★ tile) OR Advance to Stage 3 */}
                  <div className="w-full pt-1">
                    {mapGenSelected ? (
                      <button
                        type="button"
                        data-testid="open-map-generator-btn"
                        disabled={!mapGenUnlocked || isDraining}
                        onClick={() => {
                          if (!mapGenUnlocked) return;
                          const audio = getSharedAudio();
                          audio.unlockFromGesture();
                          audio.playMenuModal(true);
                          getSharedHaptics().uiTap();
                          onOpenMapGenerator?.();
                        }}
                        className={`relative w-full flex items-center justify-center gap-2 px-6 min-h-[56px] rounded-2xl active:scale-[0.985] font-display text-2xl font-extrabold tracking-wider uppercase transition-all shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-55 disabled:cursor-not-allowed ${
                          !mapGenUnlocked
                            ? 'bg-[var(--sf-surface-2)] border border-[var(--sf-border-strong)] text-[var(--sf-text-muted)] shadow-none'
                            : 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)]'
                        }`}
                      >
                        {!mapGenUnlocked ? (
                          <>
                            <Lock className="w-5 h-5 shrink-0" />
                            <span className="text-lg">Clear Sector 10 to unlock</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-5 h-5 shrink-0" aria-hidden="true" />
                            <span>Open Map Generator</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid="select-mode-btn"
                        disabled={deployDisabled}
                        onClick={() => {
                          if (currentSectorUnseen) {
                            onMarkNotificationSeen?.(
                              'play',
                              `sector:${currentLevel.id}`
                            );
                          }
                          goToPlayStage('mode', false);
                        }}
                        className={`relative w-full flex items-center justify-center gap-2 px-6 min-h-[56px] rounded-2xl active:scale-[0.985] font-display text-2xl font-extrabold tracking-wider uppercase transition-all shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-55 disabled:cursor-not-allowed ${
                          !currentUnlocked
                            ? 'bg-[var(--sf-surface-2)] border border-[var(--sf-border-strong)] text-[var(--sf-text-muted)] shadow-none'
                            : 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)]'
                        }`}
                      >
                        {!currentUnlocked ? (
                          <>
                            <Lock className="w-5 h-5 shrink-0" />
                            <span className="text-lg">
                              Clear Sector {currentLevel.index} to Unlock
                            </span>
                          </>
                        ) : (
                          <>
                            <span>Choose Game Mode</span>
                            <ChevronRight className="w-6 h-6 shrink-0" />
                            {!isDraining &&
                              (isMenuNotificationItemUnseen(
                                notifSource,
                                'play',
                                `mode:${currentLevel.id}:normal`
                              ) ||
                                isMenuNotificationItemUnseen(
                                  notifSource,
                                  'play',
                                  `mode:${currentLevel.id}:hardcore`
                                ) ||
                                isMenuNotificationItemUnseen(
                                  notifSource,
                                  'play',
                                  `mode:${currentLevel.id}:endless`
                                )) && (
                                <NotificationDot
                                  onAccentFill
                                  testId="select-mode-unseen-dot"
                                  className="absolute top-2.5 right-3"
                                />
                              )}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })()
          ) : (
            /* =============================================================
               STAGE 3: GAME MODE SELECT & DEPLOY
               ============================================================= */
            (() => {
              const normalUnseen =
                !isDraining &&
                currentUnlocked &&
                isMenuNotificationItemUnseen(
                  notifSource,
                  'play',
                  `mode:${currentLevel.id}:normal`
                );
              const hardcoreUnseen =
                !isDraining &&
                hardcoreReady &&
                isMenuNotificationItemUnseen(
                  notifSource,
                  'play',
                  `mode:${currentLevel.id}:hardcore`
                );
              const endlessUnseen =
                !isDraining &&
                endlessReady &&
                isMenuNotificationItemUnseen(
                  notifSource,
                  'play',
                  `mode:${currentLevel.id}:endless`
                );

              return (
                <div
                  data-testid="menu-panel-play"
                  data-play-stage="mode"
                  className="max-w-xl mx-auto w-full min-h-full px-3.5 sm:px-6 py-4 sm:py-6 flex flex-col justify-between md:justify-center gap-3.5"
                >
                  {/* Top Stage Bar: Back to Levels + Breadcrumb */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      data-testid="back-to-levels-btn"
                      disabled={isDraining}
                      onClick={() => goToPlayStage('level', true)}
                      className="min-h-[48px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] text-sm font-semibold transition-colors active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-40"
                    >
                      <ArrowLeft className="w-4 h-4 shrink-0" />
                      <span>Back to Levels</span>
                    </button>
                    <span className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[var(--sf-text-muted)] text-right truncate">
                      Step 3 / 3 · Game Mode
                    </span>
                  </div>

                  {/* Game Mode Selection Card */}
                  <section
                    data-testid="mode-select-card"
                    aria-label={`Choose Game Mode for ${currentLevel.name}`}
                    className="w-full bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-2xl p-4 sm:p-6 shadow-xl space-y-4"
                  >
                    {/* Selected Sector Recap */}
                    <div className="text-center space-y-1.5 pb-3 border-b border-[var(--sf-border)]">
                      <div className="font-mono-num text-[11px] font-bold uppercase tracking-widest text-[var(--sf-text-muted)]">
                        {playableBiome?.name ?? 'Testing Grounds'} · SECTOR{' '}
                        {currentLevel.index + 1} / {LEVEL_DEFS.length}
                      </div>
                      <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-[var(--sf-text)] leading-tight">
                        {currentLevel.name}
                      </h1>
                      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 text-[13px] text-[var(--sf-text-secondary)]">
                        <span className="px-2 py-0.5 rounded-full bg-[var(--sf-surface-2)] border border-[var(--sf-border-strong)] font-mono-num text-[11px] font-bold text-[var(--sf-text)]">
                          {currentMapSize}
                        </span>
                        <span aria-hidden="true" className="text-[var(--sf-text-dim)]">
                          ·
                        </span>
                        <span className="font-mono-num font-bold text-[var(--sf-text)]">
                          {currentLevel.laneCount} Lanes
                        </span>
                        <span aria-hidden="true" className="text-[var(--sf-text-dim)]">
                          ·
                        </span>
                        <span>{displayDifficultyLabel}</span>
                        {showBestBadge && (
                          <>
                            <span aria-hidden="true" className="text-[var(--sf-text-dim)]">
                              ·
                            </span>
                            <span
                              data-testid="title-best-biomass"
                              className={`font-mono-num font-bold ${
                                isDraining
                                  ? 'text-[var(--sf-danger-text)] animate-pulse'
                                  : 'text-[var(--sf-bio-text)]'
                              }`}
                            >
                              Best {displayedBestBiomass.toLocaleString()} Bio
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Compact 3-Segment Difficulty Mode Pill Toggle */}
                    <div className="space-y-2.5">
                      <div className="font-mono-num text-[11px] font-bold uppercase tracking-widest text-[var(--sf-text-muted)] text-center">
                        Select Difficulty
                      </div>
                      <div
                        role="group"
                        aria-label="Mission Difficulty Mode"
                        className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--sf-surface-2)] border border-[var(--sf-border)]"
                      >
                        <button
                          type="button"
                          data-testid="mode-normal-btn"
                          aria-pressed={selectedMode === 'normal'}
                          disabled={!currentUnlocked || isDraining}
                          onMouseEnter={() => {
                            if (isPcHoverClear && normalUnseen) {
                              onMarkNotificationSeen?.(
                                'play',
                                `mode:${currentLevel.id}:normal`
                              );
                            }
                          }}
                          onClick={() => {
                            const audio = getSharedAudio();
                            audio.unlockFromGesture();
                            audio.playMenuToggle(true);
                            getSharedHaptics().uiTap();
                            if (normalUnseen) {
                              onMarkNotificationSeen?.(
                                'play',
                                `mode:${currentLevel.id}:normal`
                              );
                            }
                            onSelectMode('normal');
                          }}
                          className={`relative flex items-center justify-center gap-1.5 px-2 min-h-[52px] text-[13px] sm:text-sm font-bold rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-50 ${
                            selectedMode === 'normal'
                              ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] shadow-sm'
                              : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
                          }`}
                        >
                          <span>Normal</span>
                          {normalUnseen && (
                            <NotificationDot
                              onAccentFill={selectedMode === 'normal'}
                              testId="mode-normal-unseen-dot"
                              className="absolute top-1.5 right-1.5"
                            />
                          )}
                        </button>

                        <button
                          type="button"
                          data-testid="mode-hardcore-btn"
                          aria-pressed={selectedMode === 'hardcore'}
                          disabled={!hardcoreReady || isDraining}
                          onMouseEnter={() => {
                            if (isPcHoverClear && hardcoreUnseen) {
                              onMarkNotificationSeen?.(
                                'play',
                                `mode:${currentLevel.id}:hardcore`
                              );
                            }
                          }}
                          onClick={() => {
                            const audio = getSharedAudio();
                            audio.unlockFromGesture();
                            audio.playMenuToggle(true);
                            getSharedHaptics().uiTap();
                            if (hardcoreUnseen) {
                              onMarkNotificationSeen?.(
                                'play',
                                `mode:${currentLevel.id}:hardcore`
                              );
                            }
                            onSelectMode('hardcore');
                          }}
                          title={
                            hardcoreReady
                              ? 'Hardcore: +65% HP, +24% Speed, +65% Swarm Density'
                              : 'Clear Normal mode on this sector to unlock Hardcore'
                          }
                          className={`relative flex items-center justify-center gap-1.5 px-2 min-h-[52px] text-[13px] sm:text-sm font-bold rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] ${
                            !hardcoreReady
                              ? 'text-[var(--sf-text-muted)] opacity-80 cursor-not-allowed'
                              : selectedMode === 'hardcore'
                                ? 'bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] shadow-sm'
                                : 'text-[var(--sf-danger-text)] hover:text-[var(--sf-text)]'
                          }`}
                        >
                          {!hardcoreReady ? (
                            <Lock className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>Hardcore</span>
                          {hardcoreUnseen && (
                            <NotificationDot
                              testId="mode-hardcore-unseen-dot"
                              className="absolute top-1.5 right-1.5"
                            />
                          )}
                        </button>

                        <button
                          type="button"
                          data-testid="mode-endless-btn"
                          aria-pressed={selectedMode === 'endless'}
                          disabled={!endlessReady || isDraining}
                          onMouseEnter={() => {
                            if (isPcHoverClear && endlessUnseen) {
                              onMarkNotificationSeen?.(
                                'play',
                                `mode:${currentLevel.id}:endless`
                              );
                            }
                          }}
                          onClick={() => {
                            const audio = getSharedAudio();
                            audio.unlockFromGesture();
                            audio.playMenuToggle(true);
                            getSharedHaptics().uiTap();
                            if (endlessUnseen) {
                              onMarkNotificationSeen?.(
                                'play',
                                `mode:${currentLevel.id}:endless`
                              );
                            }
                            onSelectMode('endless');
                          }}
                          title={
                            endlessReady
                              ? `Endless: Infinite waves — harvest ${currentLevel.challenges.endlessBiomassThreshold.toLocaleString()} Biomass for Star 5`
                              : 'Clear Hardcore mode on this sector to unlock Endless'
                          }
                          className={`relative flex items-center justify-center gap-1.5 px-2 min-h-[52px] text-[13px] sm:text-sm font-bold rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)] ${
                            !endlessReady
                              ? 'text-[var(--sf-text-muted)] opacity-80 cursor-not-allowed'
                              : selectedMode === 'endless'
                                ? 'bg-[var(--sf-surface-3)] border border-[var(--sf-border-strong)] text-[var(--sf-admin-text)] shadow-sm'
                                : 'text-[var(--sf-admin-text)] hover:text-[var(--sf-text)]'
                          }`}
                        >
                          {!endlessReady ? (
                            <Lock className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <InfinityIcon className="w-4 h-4 shrink-0" />
                          )}
                          <span>Endless</span>
                          {endlessUnseen && (
                            <NotificationDot
                              testId="mode-endless-unseen-dot"
                              className="absolute top-1.5 right-1.5"
                            />
                          )}
                        </button>
                      </div>

                      {/* Active Mode Summary */}
                      <div
                        data-testid="mode-summary-banner"
                        className="px-3.5 py-2.5 rounded-xl bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-xs sm:text-[13px] text-[var(--sf-text-secondary)] text-center leading-relaxed"
                      >
                        {selectedMode === 'normal' ? (
                          <span>
                            Standard {currentLevel.waves.length}-wave defense. Clear to earn
                            Stars &amp; unlock Hardcore.
                          </span>
                        ) : selectedMode === 'hardcore' ? (
                          <span>
                            High-intensity assault:{' '}
                            <strong className="text-[var(--sf-danger-text)]">
                              +65% HP, +24% Speed &amp; +65% Swarm Density
                            </strong>
                            . Clear to unlock Endless.
                          </span>
                        ) : (
                          <span>
                            Infinite escalating waves. Harvest{' '}
                            <strong className="text-[var(--sf-bio-text)]">
                              {currentLevel.challenges.endlessBiomassThreshold.toLocaleString()}{' '}
                              Biomass
                            </strong>{' '}
                            to earn Star 5.
                          </span>
                        )}
                      </div>
                    </div>
                  </section>

                  {/* Prominent Primary DEPLOY CTA in natural thumb reach above mobile bottom nav */}
                  <div className="w-full pt-1">
                    <button
                      type="button"
                      data-testid="deploy-mission-btn"
                      data-start="true"
                      disabled={deployDisabled}
                      onClick={() => {
                        if (selectedMode === 'normal' && normalUnseen) {
                          onMarkNotificationSeen?.(
                            'play',
                            `mode:${currentLevel.id}:normal`
                          );
                        } else if (selectedMode === 'hardcore' && hardcoreUnseen) {
                          onMarkNotificationSeen?.(
                            'play',
                            `mode:${currentLevel.id}:hardcore`
                          );
                        } else if (selectedMode === 'endless' && endlessUnseen) {
                          onMarkNotificationSeen?.(
                            'play',
                            `mode:${currentLevel.id}:endless`
                          );
                        }
                        onStart();
                      }}
                      className={`w-full flex items-center justify-center gap-2.5 px-6 min-h-[56px] rounded-2xl active:scale-[0.985] font-display text-2xl font-extrabold tracking-wider uppercase transition-all shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sf-accent)] disabled:opacity-55 disabled:cursor-not-allowed ${
                        !currentUnlocked
                          ? 'bg-[var(--sf-surface-2)] border border-[var(--sf-border-strong)] text-[var(--sf-text-muted)] shadow-none'
                          : selectedMode === 'endless'
                            ? 'bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border-2 border-[var(--sf-border-strong)] text-[var(--sf-admin-text)]'
                            : selectedMode === 'hardcore'
                              ? 'bg-[var(--sf-danger-soft)] hover:bg-[var(--sf-surface-hover)] border-2 border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]'
                              : 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)]'
                      }`}
                    >
                      <Play className="w-5 h-5 fill-current shrink-0" />
                      <span>
                        Deploy
                        {selectedMode === 'hardcore'
                          ? ' · Hardcore'
                          : selectedMode === 'endless'
                            ? ' · Endless'
                            : ''}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })()
          )
        ) : (
          <div
            className={`max-w-6xl mx-auto px-3 sm:px-5 ${
              activeTab === 'manual' ? 'pt-0 pb-3.5 sm:pb-5' : 'py-3 sm:py-4'
            }`}
          >
            {activeTab === 'armory' && (
              <ArmoryModal
                save={save}
                adminMode={adminMode}
                adminCrateTestConfig={adminCrateTestConfig}
                onSetAdminForcedCrateTier={onSetAdminForcedCrateTier}
                onSetAdminCustomCrateWeight={onSetAdminCustomCrateWeight}
                onResetAdminCrateTestConfig={onResetAdminCrateTestConfig}
                embedded
                context="menu"
                activeLevel={
                  LEVEL_DEFS.find((l) => l.id === selectedLevelId) ?? LEVEL_DEFS[0]
                }
                activeMode={selectedMode}
                pcKeybinds={pcKeybinds}
                isPcHoverClear={isPcHoverClear}
                onUpdateLoadout={onUpdateLoadout}
                onUnlockLoadoutSlot={onUnlockLoadoutSlot}
                onSaveLoadoutPreset={onSaveLoadoutPreset}
                onApplyLoadoutPreset={onApplyLoadoutPreset}
                onUnlockTower={onUnlockTower}
                onUnlockTrapBranch={onUnlockTrapBranch}
                onBuyTurretUpgrade={onBuyTurretUpgrade}
                onDowngradeTurretUpgrade={onDowngradeTurretUpgrade}
                onBuyUpgrade={onBuyUpgrade}
                onRespec={onRespec}
                onOpenStandardCrate={onOpenStandardCrate}
                onOpenStashedCrate={onOpenStashedCrate}
                onToggleRelic={onToggleRelic}
                onSalvageDuplicateRelic={onSalvageDuplicateRelic}
                onSetOverwatchTarget={onSetOverwatchTarget}
                onEquipCrateCosmetic={onEquipCrateCosmetic}
                onOpenManualTarget={(target) => {
                  setManualJumpTarget(target);
                  handleSelectMainTab('manual');
                }}
                onSubTabChange={onArmorySubTabChange}
                notificationSave={notifSource}
                onMarkNotificationSeen={onMarkNotificationSeen}
                onReadAll={
                  onReadAllNotifications
                    ? () => onReadAllNotifications('armory')
                    : undefined
                }
              />
            )}

            {activeTab === 'cosmetics' && (
              <CosmeticsPanel
                save={save}
                activeTheme={activeTheme}
                unlockedThemes={unlockedThemes}
                adminMode={adminMode}
                isPcHoverClear={isPcHoverClear}
                onSelectTheme={onSelectTheme}
                onUpdateCosmetics={onUpdateCosmetics}
                onUpdateAccount={onUpdateAccount}
                onOpenAccountTab={() => handleSelectMainTab('account')}
                onNotify={onNotify}
                notificationSave={notifSource}
                onMarkNotificationSeen={onMarkNotificationSeen}
                onReadAll={
                  onReadAllNotifications
                    ? () => onReadAllNotifications('cosmetics')
                    : undefined
                }
              />
            )}

            {activeTab === 'manual' && (
              <TutorialManualPanel
                unlockedTowers={save.unlockedTowers}
                seenEnemies={save.seenEnemies}
                adminMode={adminMode}
                isPcHoverClear={isPcHoverClear}
                pcKeybinds={pcKeybinds}
                jumpTarget={manualJumpTarget}
                onConsumeJumpTarget={() => setManualJumpTarget(null)}
                onJumpToArmory={() => handleSelectMainTab('armory')}
                onReplayBootcamp={onStartBootcamp}
                notificationSave={notifSource}
                onMarkNotificationSeen={onMarkNotificationSeen}
                onReadAll={
                  onReadAllNotifications
                    ? () => onReadAllNotifications('manual')
                    : undefined
                }
              />
            )}

            {activeTab === 'account' && (
              <AccountPanel
                save={save}
                adminMode={adminMode}
                isPcHoverClear={isPcHoverClear}
                onUpdateAccount={onUpdateAccount}
                onNotify={onNotify}
                notificationSave={notifSource}
                onMarkNotificationSeen={onMarkNotificationSeen}
                onReadAll={
                  onReadAllNotifications
                    ? () => onReadAllNotifications('account')
                    : undefined
                }
              />
            )}
          </div>
        )}
        </div>
      </div>

      {/* First-Defeat Armoury Guided Tour (Main Menu nudge + 3-step Armoury walkthrough) */}
      {armouryTourStep && !isDraining && onAdvanceArmouryTour && onSkipArmouryTour && (
        <ArmouryTourOverlay
          step={armouryTourStep}
          onAdvance={onAdvanceArmouryTour}
          onSkip={onSkipArmouryTour}
        />
      )}
    </div>
  );
};
