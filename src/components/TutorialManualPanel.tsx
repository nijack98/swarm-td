import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Compass,
  Crosshair,
  Flame,
  GraduationCap,
  Lock,
  ShieldAlert,
  Snowflake,
  Sparkles,
  Wrench,
  Zap,
} from 'lucide-react';
import { BARRICADE_BRANCHES, BARRICADE_BRANCH_BY_ID } from '../config/barricades';
import { formatDistanceTiles } from '../config/units';
import { ENEMY_DEFS } from '../config/enemies';
import { DEFAULT_PC_KEYBINDS, PcKeybindMap } from '../config/hotkeys';
import {
  ManualJumpTarget,
  ManualSubTab,
  buildDynamicManualGuideSections,
} from '../config/manualData';
import { TOWER_BY_ID, TOWER_DEFS } from '../config/towers';
import {
  BarricadeBranchId,
  EnemyArchetype,
  MenuNotificationBucketId,
  SaveData,
} from '../config/types';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import {
  getUnseenItemsForBucket,
  hasUnseenInSubGroup,
  isMenuNotificationItemUnseen,
} from '../engine/seenNotifications';
import {
  COMBINED_ARMS_SYNERGIES,
  getMissingTowerCountForSynergy,
  getSynergiesForTower,
  getUnlockedSynergies,
  getUnlockedSynergiesForTower,
  isSynergyUnlocked,
} from '../engine/synergies';
import {
  AccountCosmeticsDemo,
  DeploymentDemo,
  MissionsGeneratorDemo,
  ProgressionDemo,
  TerrainLosDemo,
  TrapSlotsDemo,
} from './ManualInteractiveDemos';
import { FieldManualModal } from './FieldManualModal';
import {
  NewItemPill,
  NotificationDot,
  ReadAllNotificationsButton,
} from './NotificationDot';
import { StarGlyph } from './TowerGlyph';
import { TowerSpriteCanvas } from './TowerSpriteCanvas';
import { TurretPathsPreview } from './TurretPathsPreview';

interface TutorialManualPanelProps {
  unlockedTowers: string[];
  seenEnemies: EnemyArchetype[];
  notificationSave?: SaveData;
  adminMode?: boolean;
  isPcHoverClear?: boolean;
  pcKeybinds?: PcKeybindMap;
  jumpTarget?: ManualJumpTarget | null;
  onConsumeJumpTarget?: () => void;
  onJumpToArmory?: () => void;
  onSubTabChange?: (tab: ManualSubTab) => void;
  onMarkNotificationSeen?: (
    bucketId: MenuNotificationBucketId,
    itemId: string | readonly string[]
  ) => void;
  onReadAll?: () => void;
  onReplayBootcamp?: () => void;
}

interface ManualBackState {
  fromTab: ManualSubTab;
  fromItemId?: string;
  fromBranchId?: BarricadeBranchId;
  returnToArmory?: boolean;
}

const TAB_LABELS: Record<ManualSubTab, string> = {
  guide: 'Basics',
  turrets: 'Turrets',
  synergies: 'Synergies',
  roster: 'Enemies',
};

function getSynergyGlyph(id: string) {
  if (id === 'thermal_detonation' || id === 'funnel_inferno' || id === 'caustic_pyre') {
    return <Flame className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" />;
  }
  if (id === 'cryo_shatter' || id === 'frost_broadside' || id === 'conductive_surge') {
    return <Snowflake className="w-4 h-4 text-[var(--sf-secondary-text)] shrink-0" />;
  }
  return <Zap className="w-4 h-4 text-[var(--sf-star-text)] shrink-0" />;
}

/**
 * Dynamic, Data-Driven Field Manual (`v0.11.0-alpha`):
 * - Basics: Generated directly from central feature/turret/barricade/theme/account configs (`manualData.ts`)
 * - Turrets: Pulls live stats, upgrade tracks, Barricade branches, and `manual` metadata from `TOWER_DEFS` + `BARRICADE_BRANCHES`
 *   with strict unlock-aware `[ CLASSIFIED ]` redaction and unlocked synergy quick-links
 * - Synergies: Dedicated tab covering all 12 Combined-Arms Synergies, strictly gated until ALL required turrets are unlocked
 * - Enemies: Discovery-gated Enemy & Boss Roster
 * - Cross-Linked Navigation: Clickable turret, barricade branch, and synergy quick-links with a 48px+ Back button
 */
export const TutorialManualPanel: React.FC<TutorialManualPanelProps> = ({
  unlockedTowers,
  seenEnemies,
  notificationSave,
  adminMode = false,
  isPcHoverClear = false,
  pcKeybinds = DEFAULT_PC_KEYBINDS,
  jumpTarget = null,
  onConsumeJumpTarget,
  onJumpToArmory,
  onSubTabChange,
  onMarkNotificationSeen,
  onReadAll,
  onReplayBootcamp,
}) => {
  const [subTab, setSubTab] = useState<ManualSubTab>('guide');
  const [backStack, setBackStack] = useState<ManualBackState[]>([]);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [highlightedBranchId, setHighlightedBranchId] =
    useState<BarricadeBranchId | null>(null);
  const unseenCount = notificationSave
    ? getUnseenItemsForBucket(notificationSave, 'manual').length
    : 0;

  const markManualEntrySeen = useCallback(
    (tab: ManualSubTab, itemId?: string | null) => {
      if (!itemId || !onMarkNotificationSeen) return;
      if (tab === 'turrets') {
        onMarkNotificationSeen('manual', `turret:${itemId}`);
      } else if (tab === 'synergies') {
        onMarkNotificationSeen('manual', `synergy:${itemId}`);
      } else if (tab === 'roster') {
        onMarkNotificationSeen('manual', `enemy:${itemId}`);
      } else if (tab === 'guide') {
        onMarkNotificationSeen('manual', `guide:${itemId}`);
      }
    },
    [onMarkNotificationSeen]
  );

  const unlockedTowerSet = useMemo(
    () => new Set<string>(unlockedTowers),
    [unlockedTowers]
  );

  const isTowerRevealed = useCallback(
    (towerId: string) => adminMode || unlockedTowerSet.has(towerId),
    [adminMode, unlockedTowerSet]
  );

  const unlockedTurretCount = useMemo(
    () => TOWER_DEFS.filter((t) => isTowerRevealed(t.id)).length,
    [isTowerRevealed]
  );

  const unlockedSynergyCount = useMemo(
    () => getUnlockedSynergies(unlockedTowers, adminMode).length,
    [unlockedTowers, adminMode]
  );

  const seenEnemyCount = useMemo(
    () =>
      adminMode
        ? ENEMY_DEFS.length
        : ENEMY_DEFS.filter((e) => seenEnemies.includes(e.id)).length,
    [adminMode, seenEnemies]
  );

  const guideCards = useMemo(
    () =>
      buildDynamicManualGuideSections(
        unlockedTowers,
        adminMode,
        isPcHoverClear ? 'pc' : 'mobile',
        pcKeybinds
      ),
    [unlockedTowers, adminMode, isPcHoverClear, pcKeybinds]
  );

  const scrollToManualElement = useCallback(
    (tab: ManualSubTab, itemId?: string, branchId?: BarricadeBranchId) => {
      if (!itemId && !branchId) return;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const domId = branchId
            ? `manual-barricade-branch-${branchId}`
            : `manual-item-${tab}-${itemId}`;
          const el = document.getElementById(domId);
          if (el && typeof el.scrollIntoView === 'function') {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        });
      });
    },
    []
  );

  const navigateToTarget = useCallback(
    (target: ManualJumpTarget, pushBack = true) => {
      const audio = getSharedAudio();
      audio.unlockFromGesture();
      audio.playMenuTab();
      getSharedHaptics().uiTap();

      if (pushBack) {
        setBackStack((prev) => [
          ...prev.slice(-11),
          {
            fromTab: subTab,
            fromItemId: highlightedId ?? undefined,
            fromBranchId: highlightedBranchId ?? undefined,
            returnToArmory: Boolean(target.returnToArmory),
          },
        ]);
      }

      setSubTab(target.tab);
      onSubTabChange?.(target.tab);
      setHighlightedId(target.itemId ?? null);
      setHighlightedBranchId(target.branchId ?? null);
      markManualEntrySeen(target.tab, target.itemId);
      scrollToManualElement(target.tab, target.itemId, target.branchId);
    },
    [
      highlightedBranchId,
      highlightedId,
      markManualEntrySeen,
      onSubTabChange,
      scrollToManualElement,
      subTab,
    ]
  );

  // Consume external jump targets (e.g. "Manual" button on an Armory turret card)
  useEffect(() => {
    if (!jumpTarget) return;
    if (jumpTarget.returnToArmory) {
      setBackStack([
        {
          fromTab: 'guide',
          returnToArmory: true,
        },
      ]);
    } else {
      setBackStack((prev) => [
        ...prev.slice(-11),
        {
          fromTab: subTab,
          fromItemId: highlightedId ?? undefined,
          fromBranchId: highlightedBranchId ?? undefined,
        },
      ]);
    }
    setSubTab(jumpTarget.tab);
    onSubTabChange?.(jumpTarget.tab);
    setHighlightedId(jumpTarget.itemId ?? null);
    setHighlightedBranchId(jumpTarget.branchId ?? null);
    markManualEntrySeen(jumpTarget.tab, jumpTarget.itemId);
    scrollToManualElement(
      jumpTarget.tab,
      jumpTarget.itemId,
      jumpTarget.branchId
    );
    onConsumeJumpTarget?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpTarget]);

  const handleBack = () => {
    const top = backStack[backStack.length - 1];
    if (!top) return;
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuToggle(false);
    getSharedHaptics().uiTap();

    setBackStack((prev) => prev.slice(0, -1));
    if (top.returnToArmory && onJumpToArmory) {
      onJumpToArmory();
      return;
    }
    setSubTab(top.fromTab);
    onSubTabChange?.(top.fromTab);
    setHighlightedId(top.fromItemId ?? null);
    setHighlightedBranchId(top.fromBranchId ?? null);
    scrollToManualElement(top.fromTab, top.fromItemId, top.fromBranchId);
  };

  const selectTabDirectly = (nextTab: ManualSubTab) => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuTab();
    getSharedHaptics().uiTap();
    setHighlightedId(null);
    setHighlightedBranchId(null);
    setSubTab(nextTab);
    onSubTabChange?.(nextTab);
  };

  const topBackEntry =
    backStack.length > 0 ? backStack[backStack.length - 1] : null;
  const backButtonLabel = topBackEntry
    ? topBackEntry.returnToArmory
      ? 'Back to Armory'
      : `Back to ${TAB_LABELS[topBackEntry.fromTab]}`
    : null;

  return (
    <div data-testid="tutorial-manual-panel" className="w-full space-y-4">
      {/* Header & 4-Section Sub-Tab Switcher (solid opaque sticky bar so scrolled cards never bleed behind tabs) */}
      <div
        data-testid="manual-sticky-header"
        className="sf-manual-sticky-header sticky top-0 z-30 flex flex-col gap-2 sm:gap-2.5 bg-[var(--sf-surface)] border-x border-b border-[var(--sf-border-strong)] rounded-b-xl px-3 sm:px-4 pt-2.5 sm:pt-4 pb-2.5 sm:pb-3 shadow-lg"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-[var(--sf-text)] leading-tight truncate">
                Field Manual
              </h2>
              {adminMode && (
                <span className="px-2 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border-strong)] text-[var(--sf-admin-text)] font-mono-num text-[11px] font-extrabold uppercase tracking-wider shrink-0">
                  ADMIN
                </span>
              )}
            </div>
            <p className="hidden sm:block text-[13px] text-[var(--sf-text-muted)] mt-0.5">
              Interactive tactical guide, turrets, synergies &amp; enemy intel.
            </p>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {backButtonLabel && (
              <button
                type="button"
                data-testid="manual-back-btn"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[48px] rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] text-xs sm:text-[13px] font-bold transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>{backButtonLabel}</span>
              </button>
            )}
            {onReadAll && (
              <ReadAllNotificationsButton
                unseenCount={unseenCount}
                onReadAll={onReadAll}
                testId="read-all-manual-btn"
              />
            )}
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Manual Sections"
          className="grid grid-cols-2 sm:grid-cols-4 items-center bg-[var(--sf-surface-2)] border border-[var(--sf-border)] rounded-xl p-1 gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'guide'}
            data-testid="manual-subtab-guide"
            onClick={() => selectTabDirectly('guide')}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-[13px] font-bold transition-colors min-h-[48px] ${
              subTab === 'guide'
                ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
            }`}
          >
            <Compass className="w-4 h-4 shrink-0" />
            <span>Basics</span>
            {notificationSave &&
              hasUnseenInSubGroup(notificationSave, 'manual', 'guide') && (
                <NotificationDot
                  onAccentFill={subTab === 'guide'}
                  testId="manual-subtab-dot-guide"
                />
              )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'turrets'}
            data-testid="manual-subtab-turrets"
            onClick={() => selectTabDirectly('turrets')}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-[13px] font-bold transition-colors min-h-[48px] ${
              subTab === 'turrets'
                ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
            }`}
          >
            <Crosshair className="w-4 h-4 shrink-0" />
            <span>
              Turrets ({unlockedTurretCount}/{TOWER_DEFS.length})
            </span>
            {notificationSave &&
              hasUnseenInSubGroup(notificationSave, 'manual', 'turrets') && (
                <NotificationDot
                  onAccentFill={subTab === 'turrets'}
                  testId="manual-subtab-dot-turrets"
                />
              )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'synergies'}
            data-testid="manual-subtab-synergies"
            onClick={() => selectTabDirectly('synergies')}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-[13px] font-bold transition-colors min-h-[48px] ${
              subTab === 'synergies'
                ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              Synergies ({unlockedSynergyCount}/{COMBINED_ARMS_SYNERGIES.length})
            </span>
            {notificationSave &&
              hasUnseenInSubGroup(notificationSave, 'manual', 'synergies') && (
                <NotificationDot
                  onAccentFill={subTab === 'synergies'}
                  testId="manual-subtab-dot-synergies"
                />
              )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'roster'}
            data-testid="manual-subtab-roster"
            onClick={() => selectTabDirectly('roster')}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-[13px] font-bold transition-colors min-h-[48px] ${
              subTab === 'roster'
                ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
            }`}
          >
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              Enemies ({seenEnemyCount}/{ENEMY_DEFS.length})
            </span>
            {notificationSave &&
              hasUnseenInSubGroup(notificationSave, 'manual', 'roster') && (
                <NotificationDot
                  onAccentFill={subTab === 'roster'}
                  testId="manual-subtab-dot-roster"
                />
              )}
          </button>
        </div>
      </div>

      {/* =====================================================================
          1. BASICS TAB (Interactive animated demos + concise 1-line copy)
         ===================================================================== */}
      {subTab === 'guide' && (
        <div
          data-testid="illustrated-tactical-guide"
          className="relative z-0 grid grid-cols-1 md:grid-cols-2 gap-3.5"
        >
          {onReplayBootcamp && (
            <div className="md:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl border border-[var(--sf-accent-border)] bg-[var(--sf-accent-soft)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <GraduationCap className="w-5 h-5 text-[var(--sf-accent-text)] shrink-0" />
                <div className="min-w-0">
                  <div className="font-display text-base font-extrabold uppercase tracking-wide text-[var(--sf-text)] leading-tight">
                    Guided 5-Round Bootcamp
                  </div>
                  <p className="text-xs text-[var(--sf-text-secondary)] leading-snug">
                    Unlosable training yard — practice anytime.
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="manual-replay-bootcamp-btn"
                onClick={onReplayBootcamp}
                className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[48px] rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] text-xs font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors"
              >
                <GraduationCap className="w-4 h-4 shrink-0" />
                <span>Replay Bootcamp</span>
              </button>
            </div>
          )}

          {guideCards.map((card) => {
            const isWide = card.id === 'missions' || card.id === 'account';
            const unseen = Boolean(
              notificationSave &&
                isMenuNotificationItemUnseen(
                  notificationSave,
                  'manual',
                  `guide:${card.id}`
                )
            );
            const interactiveDemo = (() => {
              switch (card.id) {
                case 'placement':
                  return (
                    <DeploymentDemo
                      deviceMode={isPcHoverClear ? 'pc' : 'mobile'}
                      highlights={card.highlights}
                    />
                  );
                case 'economy':
                  return <ProgressionDemo />;
                case 'terrain':
                  return (
                    <TerrainLosDemo
                      unlockedTowers={unlockedTowers}
                      adminMode={adminMode}
                    />
                  );
                case 'barricades':
                  return <TrapSlotsDemo />;
                case 'missions':
                  return <MissionsGeneratorDemo />;
                case 'account':
                  return <AccountCosmeticsDemo />;
              }
            })();

            return (
              <article
                key={card.id}
                data-testid={`tutorial-card-${card.id}`}
                onMouseEnter={() => {
                  if (isPcHoverClear && unseen) {
                    onMarkNotificationSeen?.('manual', `guide:${card.id}`);
                  }
                }}
                onClick={() => {
                  if (unseen) {
                    onMarkNotificationSeen?.('manual', `guide:${card.id}`);
                  }
                }}
                className={`${
                  isWide ? 'md:col-span-2' : ''
                } bg-[var(--sf-surface)] border rounded-xl p-4 flex flex-col gap-3 transition-colors ${
                  unseen
                    ? 'border-[var(--sf-accent)] cursor-pointer'
                    : 'border-[var(--sf-border)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-num text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]">
                      {card.badge}
                    </span>
                    {unseen && <NewItemPill />}
                  </div>
                  <span className="text-[11px] font-mono-num text-[var(--sf-text-muted)]">
                    {card.tag}
                  </span>
                </div>

                <div className="space-y-0.5">
                  <h3 className="font-display text-lg font-bold text-[var(--sf-text)] leading-tight">
                    {card.title}
                  </h3>
                  <p className="text-xs text-[var(--sf-text-secondary)] leading-snug">
                    {card.body}
                  </p>
                </div>

                {interactiveDemo}

                {card.quickLinks.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--sf-border)]">
                    {card.quickLinks.map((ql) => (
                      <button
                        key={`${card.id}-${ql.label}`}
                        type="button"
                        onClick={() => navigateToTarget(ql.target)}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[48px] rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-xs font-bold text-[var(--sf-accent-text)] transition-colors"
                      >
                        <span>{ql.label}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* =====================================================================
          2. TURRETS TAB (Live TOWER_DEFS + BARRICADE_BRANCHES + Unlocked Synergies)
         ===================================================================== */}
      {subTab === 'turrets' && (
        <div
          data-testid="manual-turrets-panel"
          className="relative z-0 grid grid-cols-1 md:grid-cols-2 gap-3.5"
        >
          {TOWER_DEFS.map((tower) => {
            const unlocked = isTowerRevealed(tower.id);
            const t1 = tower.tiers[0];
            const isHighlighted = highlightedId === tower.id;

            if (!unlocked) {
              return (
                <article
                  key={tower.id}
                  id={`manual-item-turrets-${tower.id}`}
                  data-testid={`manual-turret-${tower.id}`}
                  data-unlocked="false"
                  className="bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-xl p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="relative w-14 h-14 rounded-xl bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] flex items-center justify-center shrink-0 overflow-hidden">
                      <TowerSpriteCanvas
                        towerId={tower.id}
                        tier={1}
                        size={46}
                        locked
                        className="opacity-25 blur-[1.5px]"
                      />
                      <Lock className="w-4 h-4 text-[var(--sf-text-muted)] absolute" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 text-[var(--sf-text-muted)] mb-1">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-mono-num text-xs font-extrabold uppercase tracking-wider">
                          [ CLASSIFIED ]
                        </span>
                      </div>
                      <p className="text-xs text-[var(--sf-text-muted)] leading-relaxed">
                        Unlock this classified platform in the Armory for{' '}
                        <span className="inline-flex items-center gap-0.5 font-mono-num font-bold text-[var(--sf-star-text)]">
                          <StarGlyph filled className="w-3 h-3 inline" />
                          {tower.starUnlockCost}
                        </span>{' '}
                        to reveal weapon stats, tactics, and synergies.
                      </p>
                    </div>
                  </div>

                  {onJumpToArmory && (
                    <button
                      type="button"
                      onClick={() => {
                        const audio = getSharedAudio();
                        audio.unlockFromGesture();
                        audio.playMenuTab();
                        getSharedHaptics().uiTap();
                        onJumpToArmory();
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 min-h-[48px] rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-xs font-bold text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] transition-colors"
                    >
                      <Wrench className="w-3.5 h-3.5 shrink-0" />
                      <span>Open Armory ({tower.starUnlockCost} Stars)</span>
                    </button>
                  )}
                </article>
              );
            }

            const allSynergies = getSynergiesForTower(tower.id);
            const unlockedSynergies = getUnlockedSynergiesForTower(
              tower.id,
              unlockedTowers,
              adminMode
            );
            const lockedSynergyCount =
              allSynergies.length - unlockedSynergies.length;

            const unseenTurret = Boolean(
              notificationSave &&
                isMenuNotificationItemUnseen(
                  notificationSave,
                  'manual',
                  `turret:${tower.id}`
                )
            );

            return (
              <article
                key={tower.id}
                id={`manual-item-turrets-${tower.id}`}
                data-testid={`manual-turret-${tower.id}`}
                data-unlocked="true"
                onMouseEnter={() => {
                  if (isPcHoverClear && unseenTurret) {
                    onMarkNotificationSeen?.('manual', `turret:${tower.id}`);
                  }
                }}
                onClick={() => {
                  if (unseenTurret) {
                    onMarkNotificationSeen?.('manual', `turret:${tower.id}`);
                  }
                }}
                className={`bg-[var(--sf-surface)] rounded-xl p-4 flex flex-col gap-3 transition-shadow ${
                  isHighlighted
                    ? 'border-2 border-[var(--sf-accent)] shadow-lg'
                    : unseenTurret
                      ? 'border border-[var(--sf-accent-border)] cursor-pointer'
                      : 'border border-[var(--sf-border-strong)]'
                }`}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-14 h-14 rounded-xl bg-[var(--sf-diagram-bg)] border border-[var(--sf-border-strong)] flex items-center justify-center shrink-0">
                      <TowerSpriteCanvas towerId={tower.id} tier={1} size={48} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display text-lg font-extrabold text-[var(--sf-text)] leading-tight">
                          {tower.name}
                        </h3>
                        <span className="font-mono-num text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]">
                          {tower.shortRole}
                        </span>
                        {unseenTurret && (
                          <NewItemPill
                            testId={`manual-turret-unseen-${tower.id}`}
                          />
                        )}
                      </div>
                      <div className="text-xs font-mono-num text-[var(--sf-text-muted)] mt-0.5">
                        ${tower.buildCost} ·{' '}
                        {tower.placementType === 'water'
                          ? 'WATER'
                          : tower.placementType === 'barricade'
                            ? '# SLOT'
                            : 'LAND'}{' '}
                        {tower.archetype === 'barricade'
                          ? `· 100% Invincible · ${BARRICADE_BRANCHES.length} Branches`
                          : tower.archetype === 'radar'
                            ? `· AURA ${formatDistanceTiles(t1.range)} · Support Relay`
                            : `· DMG ${t1.damage} · RNG ${t1.range >= 900 ? 'GLOBAL' : formatDistanceTiles(t1.range)} · ROF ${t1.fireRate.toFixed(1)}/s`}
                      </div>
                    </div>
                  </div>

                  {onJumpToArmory && (
                    <button
                      type="button"
                      data-testid={`manual-open-armory-${tower.id}`}
                      onClick={() => {
                        const audio = getSharedAudio();
                        audio.unlockFromGesture();
                        audio.playMenuTab();
                        getSharedHaptics().uiTap();
                        onJumpToArmory();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 min-h-[48px] rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-xs font-bold text-[var(--sf-secondary-text)] shrink-0 transition-colors"
                    >
                      <Wrench className="w-3.5 h-3.5 shrink-0" />
                      <span>Armory</span>
                    </button>
                  )}
                </div>

                {/* Live Central Description & Track / Branch Overview */}
                <p className="text-xs text-[var(--sf-text-secondary)] leading-relaxed">
                  {tower.description}
                </p>

                {tower.tracks && (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-num">
                      <span className="px-2 py-0.5 rounded bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)]">
                        {tower.tracks.damage.name}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)]">
                        {tower.tracks.fireRate.name}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)]">
                        {tower.tracks.coreStat.name}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] font-bold">
                        Path A: {tower.tracks.paths.A.name}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)] font-bold">
                        Path B: {tower.tracks.paths.B.name}
                      </span>
                    </div>

                    <TurretPathsPreview
                      tower={tower}
                      testIdPrefix="manual-paths"
                    />
                  </>
                )}

                {/* Barricade 4-Branch Specialization Tree (pulled directly from BARRICADE_BRANCHES) */}
                {tower.id === 'barricade' && (
                  <div
                    data-testid="manual-barricade-branches"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                  >
                    {BARRICADE_BRANCHES.map((branch) => {
                      const branchFocused = highlightedBranchId === branch.id;
                      return (
                        <div
                          key={branch.id}
                          id={`manual-barricade-branch-${branch.id}`}
                          data-testid={`manual-barricade-branch-${branch.id}`}
                          className={`rounded-lg p-2.5 text-xs space-y-1 transition-colors ${
                            branchFocused
                              ? 'bg-[var(--sf-accent-soft)] border-2 border-[var(--sf-accent)]'
                              : 'bg-[var(--sf-surface-2)] border border-[var(--sf-border)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-bold text-[var(--sf-text)]">
                              Branch {branch.letter} · {branch.name}
                            </span>
                            <span className="font-mono-num text-[11px] font-bold text-[var(--sf-accent-text)]">
                              ${branch.chooseCost}
                            </span>
                          </div>
                          <div className="font-mono-num text-[10px] uppercase tracking-wider text-[var(--sf-secondary-text)]">
                            {branch.shortRole} · {branch.baseTag}
                          </div>
                          <p className="text-[11px] text-[var(--sf-text-secondary)] leading-relaxed">
                            {branch.description}
                          </p>
                          <div className="text-[10px] font-mono-num text-[var(--sf-text-muted)]">
                            Upgrades: {branch.upgrades.map((u) => u.name).join(' → ')}
                          </div>
                          {branch.lureUpgrade && (
                            <div className="text-[10px] font-mono-num text-[var(--sf-secondary-text)]">
                              Optional Lure: {branch.lureUpgrade.name} (${branch.lureUpgrade.cost}) — {branch.lureUpgrade.shortTag}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Central Dossier Metadata from TOWER_DEFS[i].manual */}
                {tower.manual && (
                  <div className="space-y-2 text-xs leading-relaxed">
                    <div className="rounded-lg bg-[var(--sf-surface-2)] border border-[var(--sf-border)] px-3 py-2">
                      <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-secondary-text)] block mb-0.5">
                        Placement Tip
                      </span>
                      <span className="text-[var(--sf-text-secondary)]">
                        {tower.manual.placementTip}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="rounded-lg bg-[var(--sf-success-soft)] border border-[var(--sf-success-border)] px-2.5 py-2">
                        <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-success-text)] block mb-0.5">
                          Strength
                        </span>
                        <span className="text-[var(--sf-text)]">
                          {tower.manual.strength}
                        </span>
                      </div>
                      <div className="rounded-lg bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] px-2.5 py-2">
                        <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-danger-text)] block mb-0.5">
                          Weakness
                        </span>
                        <span className="text-[var(--sf-text)]">
                          {tower.manual.weakness}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Unlock-Aware Synergies Summary + Direct Quick-Links */}
                <div
                  data-testid={`manual-turret-synergies-${tower.id}`}
                  className="rounded-xl bg-[var(--sf-surface-2)] border border-[var(--sf-border-strong)] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-accent-text)]">
                      Combined-Arms Synergies ({unlockedSynergies.length}/{allSynergies.length})
                    </span>
                    {lockedSynergyCount > 0 && (
                      <span className="inline-flex items-center gap-1 font-mono-num text-[10px] font-bold text-[var(--sf-text-muted)]">
                        <Lock className="w-3 h-3 shrink-0" />
                        <span>
                          +{lockedSynergyCount} Classified
                        </span>
                      </span>
                    )}
                  </div>

                  {unlockedSynergies.length > 0 ? (
                    <div className="space-y-2">
                      {unlockedSynergies.map((syn) => {
                        const partnerDefs = syn.requiredTowerIds
                          .filter((id) => id !== tower.id)
                          .map((id) => TOWER_BY_ID[id])
                          .filter(Boolean);

                        return (
                          <div
                            key={syn.id}
                            className="rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)] p-2.5 space-y-2"
                          >
                            <p className="text-xs text-[var(--sf-text-secondary)] leading-relaxed">
                              Pairs with{' '}
                              <strong className="text-[var(--sf-text)]">
                                {partnerDefs.map((p) => p.name).join(' + ')}
                              </strong>{' '}
                              for{' '}
                              <strong className="text-[var(--sf-accent-text)]">
                                {syn.name}
                              </strong>{' '}
                              — {syn.shortSummary}
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                data-testid={`turret-${tower.id}-synergy-link-${syn.id}`}
                                onClick={() =>
                                  navigateToTarget({
                                    tab: 'synergies',
                                    itemId: syn.id,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 px-3 min-h-[48px] rounded-xl bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-accent-border)] text-xs font-bold text-[var(--sf-accent-text)] transition-colors"
                              >
                                {getSynergyGlyph(syn.id)}
                                <span>{syn.name}</span>
                                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                              </button>

                              {partnerDefs.map((partner) => (
                                <button
                                  key={`${syn.id}-${partner.id}`}
                                  type="button"
                                  onClick={() =>
                                    navigateToTarget({
                                      tab: 'turrets',
                                      itemId: partner.id,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 px-2.5 min-h-[48px] rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-xs font-bold text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] transition-colors"
                                >
                                  <TowerSpriteCanvas
                                    towerId={partner.id}
                                    tier={1}
                                    size={22}
                                  />
                                  <span>{partner.name}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--sf-text-muted)] leading-relaxed">
                      All {allSynergies.length} synergies for {tower.name} are currently{' '}
                      <strong className="font-mono-num uppercase text-[var(--sf-text-secondary)]">
                        [ CLASSIFIED ]
                      </strong>
                      . Unlock partner platforms in the Armory to reveal them.
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* =====================================================================
          3. DEDICATED SYNERGIES TAB (All 12 Synergies, Strictly Unlock-Gated)
         ===================================================================== */}
      {subTab === 'synergies' && (
        <div data-testid="manual-synergies-panel" className="relative z-0 space-y-3.5">
          <div className="bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-xl p-3.5 sm:px-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--sf-text)]">
                Combined-Arms Synergies
              </h3>
              <p className="text-xs sm:text-[13px] text-[var(--sf-text-secondary)]">
                Every turret has at least two synergies. A synergy declassifies automatically once you own every turret required to run it.
              </p>
            </div>
            <span className="font-mono-num text-xs font-bold px-2.5 py-1 rounded-lg bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]">
              {unlockedSynergyCount} / {COMBINED_ARMS_SYNERGIES.length} Declassified
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {COMBINED_ARMS_SYNERGIES.map((syn) => {
              const unlocked = isSynergyUnlocked(
                syn,
                unlockedTowers,
                adminMode
              );
              const missingCount = getMissingTowerCountForSynergy(
                syn,
                unlockedTowers,
                adminMode
              );
              const isHighlighted = highlightedId === syn.id;

              if (!unlocked) {
                return (
                  <article
                    key={syn.id}
                    id={`manual-item-synergies-${syn.id}`}
                    data-testid={`manual-synergy-${syn.id}`}
                    data-unlocked="false"
                    className="bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[var(--sf-text-muted)]">
                          <Lock className="w-4 h-4 shrink-0" />
                          <span className="font-mono-num text-xs font-extrabold uppercase tracking-wider">
                            [ CLASSIFIED SYNERGY ]
                          </span>
                        </div>
                        <span className="font-mono-num text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[var(--sf-text-dim)]">
                          {syn.requiredTowerIds.length}-Turret Combo
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {syn.requiredTowerIds.map((_, idx) => (
                          <span
                            key={`${syn.id}-slot-${idx}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--sf-surface-2)] border border-[var(--sf-border)] font-mono-num text-[11px] font-bold text-[var(--sf-text-dim)]"
                          >
                            <Lock className="w-3 h-3 shrink-0" />
                            <span>??? Platform</span>
                          </span>
                        ))}
                      </div>

                      <p className="text-xs text-[var(--sf-text-muted)] leading-relaxed">
                        Unlock{' '}
                        <strong className="font-mono-num text-[var(--sf-star-text)]">
                          {missingCount} more required Armory{' '}
                          {missingCount === 1 ? 'turret' : 'turrets'}
                        </strong>{' '}
                        to reveal this synergy’s tactical setup and damage combo.
                      </p>
                    </div>

                    {onJumpToArmory && (
                      <button
                        type="button"
                        onClick={() => {
                          const audio = getSharedAudio();
                          audio.unlockFromGesture();
                          audio.playMenuTab();
                          getSharedHaptics().uiTap();
                          onJumpToArmory();
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 min-h-[48px] rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-xs font-bold text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] transition-colors"
                      >
                        <Wrench className="w-3.5 h-3.5 shrink-0" />
                        <span>Unlock Turrets in Armory</span>
                      </button>
                    )}
                  </article>
                );
              }

              const unseenSynergy = Boolean(
                notificationSave &&
                  isMenuNotificationItemUnseen(
                    notificationSave,
                    'manual',
                    `synergy:${syn.id}`
                  )
              );

              return (
                <article
                  key={syn.id}
                  id={`manual-item-synergies-${syn.id}`}
                  data-testid={`manual-synergy-${syn.id}`}
                  data-unlocked="true"
                  onMouseEnter={() => {
                    if (isPcHoverClear && unseenSynergy) {
                      onMarkNotificationSeen?.('manual', `synergy:${syn.id}`);
                    }
                  }}
                  onClick={() => {
                    if (unseenSynergy) {
                      onMarkNotificationSeen?.('manual', `synergy:${syn.id}`);
                    }
                  }}
                  className={`bg-[var(--sf-surface)] rounded-xl p-4 flex flex-col gap-3 transition-shadow ${
                    isHighlighted
                      ? 'border-2 border-[var(--sf-accent)] shadow-lg'
                      : unseenSynergy
                        ? 'border border-[var(--sf-accent-border)] cursor-pointer'
                        : 'border border-[var(--sf-border-strong)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        {getSynergyGlyph(syn.id)}
                        <h4 className="font-display text-lg font-extrabold text-[var(--sf-text)] leading-tight">
                          {syn.name}
                        </h4>
                        {unseenSynergy && (
                          <NewItemPill
                            testId={`manual-synergy-unseen-${syn.id}`}
                          />
                        )}
                      </div>
                      <div className="font-mono-num text-xs text-[var(--sf-text-muted)]">
                        {syn.formula}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded border"
                        style={{
                          borderColor: syn.accentHex,
                          color: syn.accentHex,
                        }}
                      >
                        {syn.calloutTag}
                      </span>
                      <span className="font-mono-num text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)]">
                        {syn.mechanicKind === 'active_trigger'
                          ? 'Active Trigger'
                          : 'Tactical Combo'}
                      </span>
                    </div>
                  </div>

                  {/* Clickable Turret & Barricade Branch Quick-Links */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {syn.requiredTowerIds.map((reqId) => {
                      const def = TOWER_BY_ID[reqId];
                      if (!def) return null;
                      return (
                        <button
                          key={`${syn.id}-${reqId}`}
                          type="button"
                          data-testid={`synergy-${syn.id}-turret-link-${reqId}`}
                          onClick={() =>
                            navigateToTarget({
                              tab: 'turrets',
                              itemId: reqId,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 min-h-[48px] rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-xs font-bold text-[var(--sf-text)] transition-colors"
                        >
                          <TowerSpriteCanvas
                            towerId={reqId}
                            tier={1}
                            size={24}
                          />
                          <span>{def.name}</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[var(--sf-accent-text)] shrink-0" />
                        </button>
                      );
                    })}

                    {syn.barricadeBranchIds?.map((branchId) => {
                      const branch = BARRICADE_BRANCH_BY_ID[branchId];
                      if (!branch) return null;
                      return (
                        <button
                          key={`${syn.id}-branch-${branchId}`}
                          type="button"
                          data-testid={`synergy-${syn.id}-branch-link-${branchId}`}
                          onClick={() =>
                            navigateToTarget({
                              tab: 'turrets',
                              itemId: 'barricade',
                              branchId,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 min-h-[48px] rounded-xl bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-accent-border)] text-xs font-bold text-[var(--sf-accent-text)] transition-colors"
                        >
                          <span>
                            Branch {branch.letter}: {branch.name}
                          </span>
                          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-xs sm:text-[13px] text-[var(--sf-text-secondary)] leading-relaxed">
                    {syn.summary}
                  </p>

                  <div className="rounded-lg bg-[var(--sf-surface-2)] border border-[var(--sf-border)] px-3 py-2 text-xs leading-relaxed">
                    <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-secondary-text)] block mb-0.5">
                      Tactical Setup
                    </span>
                    <span className="text-[var(--sf-text)]">
                      {syn.tacticalNote}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          4. ENEMIES TAB (Discovery-Gated Hostile & Boss Roster)
         ===================================================================== */}
      {subTab === 'roster' && (
        <div className="relative z-0">
          <FieldManualModal
            seenEnemies={seenEnemies}
            unlockedTowers={unlockedTowers}
            adminMode={adminMode}
            inMatch={false}
            embedded
            isPcHoverClear={isPcHoverClear}
            notificationSave={notificationSave}
            onMarkNotificationSeen={onMarkNotificationSeen}
          />
        </div>
      )}
    </div>
  );
};
