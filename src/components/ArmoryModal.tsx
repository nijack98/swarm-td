import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Award,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  Crosshair,
  Dna,
  Flame,
  Layers,
  Lock,
  Package,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Shield,
  Sliders,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { BARRICADE_BRANCHES, isTrapBranchUnlocked } from '../config/barricades';
import { ENEMY_BY_ID } from '../config/enemies';
import {
  DEFAULT_PC_KEYBINDS,
  PC_KEYBIND_SLOT_IDS,
  PcKeybindMap,
  formatKeybindLabel,
} from '../config/hotkeys';
import {
  LOADOUT_PRESET_COUNT,
  MAX_LOADOUT_SLOTS,
  assignTowerToLoadoutSlot,
  canDeployLoadout,
  clearLoadoutSlot,
  getEquippedTowerIds,
  getLoadoutSlotUnlockCost,
  isLoadoutTowerId,
  toggleTowerInLoadout,
} from '../config/loadout';
import { ManualJumpTarget } from '../config/manualData';
import {
  BLACK_MARKET_RELICS,
  BLACK_MARKET_RELIC_BY_ID,
  MAX_EQUIPPED_RELICS,
  getTotalStashedCrates,
  sanitizeBlackMarketState,
} from '../config/supplyCrates';
import { TOWER_BY_ID, TOWER_DEFS } from '../config/towers';
import {
  BarricadeBranchId,
  BlackMarketRelicId,
  EnemyArchetype,
  EnemyDef,
  GameMode,
  LevelDef,
  MenuNotificationBucketId,
  SaveData,
  SupplyCrateTierId,
  TowerDef,
} from '../config/types';
import {
  SOFT_CAP_LEVEL,
  TURRET_UPGRADES_BY_TOWER,
  UPGRADE_NODES,
  formatCompactBiomass,
  formatTurretUpgradeBonus,
  formatTurretUpgradeNextIncrement,
  formatUpgradeBonusValue,
  formatUpgradeNextIncrementValue,
  getTurretUpgradeCost,
  getUpgradeRankCost,
} from '../config/upgrades';
import {
  AdminCrateTestConfig,
  canEffectivePurchaseTurretUpgrade,
  canEffectivePurchaseUpgrade,
  canEffectiveUnlockTower,
} from '../engine/adminMode';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import {
  canUnlockLoadoutSlot,
  canUnlockTrapBranch,
  getAvailableBiomass,
  getAvailableStars,
  getBiomassSpentOnTower,
  getEquippedLoadout,
  getLoadoutPresets,
  getTotalBiomassSpent,
  getTotalTurretUpgradeRanks,
  getTotalUpgradeRanks,
  getTurretUpgradeRank,
  getTurretUpgradeRefundForPrevRank,
  getUnlockedLoadoutSlots,
  getUpgradeRank,
} from '../engine/progression';
import {
  getUnseenItemsForBucket,
  hasUnseenInSubGroup,
  isMenuNotificationItemUnseen,
} from '../engine/seenNotifications';
import { getEnemyShortTraitHint } from '../engine/wavePreview';
import { BlackMarketPanel } from './BlackMarketPanel';
import { EnemyGlyph } from './EnemyGlyph';
import {
  NewItemPill,
  NotificationDot,
  ReadAllNotificationsButton,
} from './NotificationDot';
import { StarGlyph } from './TowerGlyph';
import { TowerSpriteCanvas } from './TowerSpriteCanvas';
import { TurretPathsPreview } from './TurretPathsPreview';
import {
  ClassifiedBeaconBadge,
  ClassifiedIntelPeek,
  triggerRadarFeedback,
} from './WarRoomRadarKit';

export type ArmoryContext = 'menu' | 'victory' | 'defeat' | 'pause';
export type ArmoryLiveSubTab = 'loadout' | 'towers' | 'skills' | 'crates';
export type ArmorySubTab =
  | ArmoryLiveSubTab
  | 'commander'
  | 'field-ops'
  | 'medals';

interface ArmoryModalProps {
  save: SaveData;
  notificationSave?: SaveData;
  adminMode?: boolean;
  adminCrateTestConfig?: AdminCrateTestConfig;
  onSetAdminForcedCrateTier?: (tierId: SupplyCrateTierId | null) => void;
  onSetAdminCustomCrateWeight?: (tierId: SupplyCrateTierId, weight: number) => void;
  onResetAdminCrateTestConfig?: () => void;
  embedded?: boolean;
  context?: ArmoryContext;
  activeLevel?: LevelDef | null;
  activeMode?: GameMode;
  currentWave?: number;
  pcKeybinds?: PcKeybindMap;
  isPcHoverClear?: boolean;
  initialSubTab?: ArmorySubTab;
  showFirstDefeatGuide?: boolean;
  onDismissFirstDefeatGuide?: () => void;
  onUpdateLoadout?: (nextLoadout: (string | null)[]) => void;
  onUnlockLoadoutSlot?: (slotIndex: number) => void;
  onSaveLoadoutPreset?: (presetIndex: number) => void;
  onApplyLoadoutPreset?: (presetIndex: number) => void;
  onUnlockTower: (towerId: string) => void;
  onUnlockTrapBranch?: (branchId: BarricadeBranchId) => void;
  onBuyTurretUpgrade: (upgradeKey: string) => void;
  onDowngradeTurretUpgrade?: (upgradeKey: string) => void;
  onBuyUpgrade: (nodeId: string) => void;
  onRespec: () => void;
  onOpenStandardCrate?: () => void;
  onOpenStashedCrate?: (tierId: SupplyCrateTierId) => void;
  onToggleRelic?: (relicId: BlackMarketRelicId) => void;
  onSalvageDuplicateRelic?: (relicId: BlackMarketRelicId) => number;
  onSetOverwatchTarget?: (towerId: string | null) => void;
  onEquipCrateCosmetic?: (cosmeticId: string | null) => void;
  onMarkNotificationSeen?: (
    bucketId: MenuNotificationBucketId,
    itemId: string | readonly string[]
  ) => void;
  onReadAll?: () => void;
  onOpenManualTarget?: (target: ManualJumpTarget) => void;
  onSubTabChange?: (subTab: ArmoryLiveSubTab) => void;
  onContextPrimaryAction?: () => void;
  contextPrimaryLabel?: string;
  onClose?: () => void;
}

const PLANNED_SYSTEMS = [
  {
    id: 'commander',
    title: 'Commander Call-Ins',
    icon: <Radio className="w-3.5 h-3.5 text-[var(--sf-accent-text)] shrink-0" />,
    items: 'Recon Flare (+20% mark) · Razor Wire Drop · Precision Airstrike',
  },
  {
    id: 'field-ops',
    title: 'Field Ops Mutators',
    icon: <Flame className="w-3.5 h-3.5 text-[var(--sf-warning-text)] shrink-0" />,
    items: 'Armored Rush (+35% Bio) · Double Speed (+30% Bio) · Blackout (+40% Bio)',
  },
  {
    id: 'medals',
    title: 'Service Medals',
    icon: <Award className="w-3.5 h-3.5 text-[var(--sf-star-text)] shrink-0" />,
    items: 'Pyroclast · Iron Bastion · Shatter Specialist · Deadeye Sabot',
  },
] as const;

const MODE_BADGE_LABELS: Record<GameMode, string> = {
  normal: 'Normal',
  hardcore: 'Hardcore',
  endless: 'Endless',
};

function resolveInitialLiveSubTab(
  tab: ArmorySubTab | undefined,
  context: ArmoryContext
): ArmoryLiveSubTab {
  if (tab === 'loadout' || tab === 'towers' || tab === 'skills' || tab === 'crates') {
    return tab;
  }
  if (context === 'pause' || context === 'defeat' || context === 'victory') {
    return 'loadout';
  }
  return 'loadout';
}

function extractSectorThreatEnemies(level: LevelDef | null | undefined): EnemyDef[] {
  if (!level || !Array.isArray(level.waves)) return [];
  const seen = new Set<EnemyArchetype>();
  const threats: EnemyDef[] = [];
  for (const wave of level.waves) {
    if (!wave || !Array.isArray(wave.groups)) continue;
    for (const group of wave.groups) {
      if (!group || group.count <= 0) continue;
      const def = ENEMY_BY_ID[group.enemyType];
      if (!def || seen.has(def.id)) continue;
      seen.add(def.id);
      threats.push(def);
    }
  }
  return threats;
}

/**
 * Shared 4-Tab Unified Armoury Hub (`v0.18.3-alpha`):
 * - 4 Live Tabs (`Loadout`, `Towers 17/17`, `Skills`, `Black Market`) fitting cleanly on 390x844 mobile & desktop.
 * - Context-aware (`menu | victory | defeat | pause`) with direct sticky footer CTAs (`RETRY SECTOR`,
 *   `DEPLOY NEXT SECTOR`, `APPLY & RESTART`), Sector Threat Preview, 3 Quick-Swap Presets, synced Active Relic
 *   Loadout, and `Vulcan`-free deployment validation (`>= 1` any unlocked combat turret).
 */
export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  save,
  notificationSave,
  adminMode = false,
  adminCrateTestConfig,
  onSetAdminForcedCrateTier,
  onSetAdminCustomCrateWeight,
  onResetAdminCrateTestConfig,
  embedded = false,
  context = 'menu',
  activeLevel = null,
  activeMode = 'normal',
  currentWave = 1,
  pcKeybinds = DEFAULT_PC_KEYBINDS,
  isPcHoverClear = false,
  initialSubTab,
  showFirstDefeatGuide = false,
  onDismissFirstDefeatGuide,
  onUpdateLoadout,
  onUnlockLoadoutSlot,
  onSaveLoadoutPreset,
  onApplyLoadoutPreset,
  onUnlockTower,
  onUnlockTrapBranch,
  onBuyTurretUpgrade,
  onDowngradeTurretUpgrade,
  onBuyUpgrade,
  onRespec,
  onOpenStandardCrate,
  onOpenStashedCrate,
  onToggleRelic,
  onSalvageDuplicateRelic,
  onSetOverwatchTarget,
  onEquipCrateCosmetic,
  onMarkNotificationSeen,
  onReadAll,
  onOpenManualTarget,
  onSubTabChange,
  onContextPrimaryAction,
  contextPrimaryLabel,
  onClose,
}) => {
  const notifSource = notificationSave ?? save;
  const unseenCount = getUnseenItemsForBucket(notifSource, 'armory').length;
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const [subTab, setSubTab] = useState<ArmoryLiveSubTab>(() =>
    resolveInitialLiveSubTab(initialSubTab, context)
  );
  const [plannedOpen, setPlannedOpen] = useState<boolean>(
    initialSubTab === 'commander' ||
      initialSubTab === 'field-ops' ||
      initialSubTab === 'medals'
  );
  const [selectedTowerId, setSelectedTowerId] = useState<string>(
    () => save.unlockedTowers[0] ?? TOWER_DEFS[0].id
  );
  const [pendingSwapTowerId, setPendingSwapTowerId] = useState<string | null>(null);
  const [confirmingSlotUnlockIdx, setConfirmingSlotUnlockIdx] = useState<number | null>(
    null
  );
  const [peekedTowerId, setPeekedTowerId] = useState<string | null>(null);
  const [peekedPlannedId, setPeekedPlannedId] = useState<string | null>(null);
  const [isDesktopSplit, setIsDesktopSplit] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1024px)').matches
      : false
  );

  useEffect(() => {
    setSubTab(resolveInitialLiveSubTab(initialSubTab, context));
    if (
      initialSubTab === 'commander' ||
      initialSubTab === 'field-ops' ||
      initialSubTab === 'medals'
    ) {
      setPlannedOpen(true);
    }
  }, [initialSubTab, context]);

  useEffect(() => {
    onSubTabChange?.(subTab);
  }, [subTab, onSubTabChange]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsDesktopSplit(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  // Accessible modal focus trap, focus restore, and Escape close when standalone (!embedded)
  useEffect(() => {
    if (embedded || typeof document === 'undefined') return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusTimer = window.setTimeout(() => {
      const root = dialogRef.current;
      if (!root) return;
      if (root.contains(document.activeElement)) return;
      const firstFocusable = root.querySelector<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      firstFocusable?.focus();
    }, 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (showFirstDefeatGuide) {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onDismissFirstDefeatGuide?.();
        }
        return;
      }
      if (e.key === 'Escape' && onClose) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, [embedded, onClose, showFirstDefeatGuide, onDismissFirstDefeatGuide]);

  const unlockedSlots = adminMode
    ? MAX_LOADOUT_SLOTS
    : getUnlockedLoadoutSlots(save);
  const bmState = useMemo(
    () => sanitizeBlackMarketState(save.blackMarket),
    [save.blackMarket]
  );
  const effectiveUnlockedTowers = useMemo(() => {
    const set = new Set<string>(save.unlockedTowers);
    for (const bpId of bmState.blueprintUnlockedTowers) {
      if (TOWER_BY_ID[bpId]) set.add(bpId);
    }
    if (adminMode) {
      for (const t of TOWER_DEFS) set.add(t.id);
    }
    return Array.from(set);
  }, [save.unlockedTowers, bmState.blueprintUnlockedTowers, adminMode]);

  const loadoutSlots = useMemo(
    () => getEquippedLoadout({ ...save, unlockedTowers: effectiveUnlockedTowers, unlockedLoadoutSlots: unlockedSlots }),
    [save, effectiveUnlockedTowers, unlockedSlots]
  );
  const equippedIds = useMemo(
    () => getEquippedTowerIds(loadoutSlots, unlockedSlots),
    [loadoutSlots, unlockedSlots]
  );
  const canDeploy = useMemo(
    () => canDeployLoadout(loadoutSlots, unlockedSlots, effectiveUnlockedTowers),
    [loadoutSlots, unlockedSlots, effectiveUnlockedTowers]
  );
  const presets = useMemo(
    () => getLoadoutPresets({ ...save, unlockedTowers: effectiveUnlockedTowers, unlockedLoadoutSlots: unlockedSlots }),
    [save, effectiveUnlockedTowers, unlockedSlots]
  );

  // Map towerId -> 1-based slot number AND dynamic 1..K hotkey index (following current slot order!)
  const equippedSlotMap = useMemo(() => {
    const map = new Map<string, { slotIndex: number; hotkeyOrder: number }>();
    let order = 0;
    for (let i = 0; i < unlockedSlots; i++) {
      const id = loadoutSlots[i];
      if (typeof id === 'string' && isLoadoutTowerId(id) && !map.has(id)) {
        map.set(id, { slotIndex: i, hotkeyOrder: order });
        order += 1;
      }
    }
    return map;
  }, [loadoutSlots, unlockedSlots]);

  const sectorThreats = useMemo(
    () => extractSectorThreatEnemies(activeLevel),
    [activeLevel]
  );

  const availableStars = getAvailableStars(save);
  const availableBiomass = getAvailableBiomass(save);
  const totalSkillRanks = getTotalUpgradeRanks(save);
  const totalTurretRanks = getTotalTurretUpgradeRanks(save);
  const totalSpentBiomass = getTotalBiomassSpent(save);
  const totalStashedCrates = getTotalStashedCrates(save.blackMarket?.crateStash);
  const canRespec =
    totalSpentBiomass > 0 || totalSkillRanks > 0 || totalTurretRanks > 0;

  const unlockedTrapCount = BARRICADE_BRANCHES.filter((b) =>
    isTrapBranchUnlocked(b.id, save.unlockedTrapBranches, adminMode)
  ).length;

  const handleToggleTowerEquip = (towerId: string) => {
    if (!onUpdateLoadout || !isLoadoutTowerId(towerId)) return;
    const audio = getSharedAudio();
    audio.unlockFromGesture();

    if (pendingSwapTowerId === towerId) {
      setPendingSwapTowerId(null);
      audio.playMenuToggle(false);
      return;
    }

    const res = toggleTowerInLoadout(
      loadoutSlots,
      towerId,
      unlockedSlots,
      effectiveUnlockedTowers
    );
    if (res.action === 'equipped') {
      setPendingSwapTowerId(null);
      audio.playSelect();
      getSharedHaptics().uiTap();
      onUpdateLoadout(res.nextLoadout);
    } else if (res.action === 'removed') {
      setPendingSwapTowerId(null);
      audio.playMenuToggle(false);
      getSharedHaptics().uiTap();
      onUpdateLoadout(res.nextLoadout);
    } else if (res.action === 'full') {
      // Arm 1-tap slot replacement so players can swap into a full bar effortlessly
      setPendingSwapTowerId(towerId);
      audio.playSelect();
      getSharedHaptics().uiTap();
    }
  };

  const handleSlotTap = (slotIdx: number) => {
    if (!onUpdateLoadout || slotIdx < 0 || slotIdx >= unlockedSlots) return;
    const audio = getSharedAudio();
    audio.unlockFromGesture();

    if (pendingSwapTowerId) {
      const next = assignTowerToLoadoutSlot(
        loadoutSlots,
        slotIdx,
        pendingSwapTowerId,
        unlockedSlots,
        effectiveUnlockedTowers
      );
      setPendingSwapTowerId(null);
      audio.playSelect();
      getSharedHaptics().uiTap();
      onUpdateLoadout(next);
      return;
    }

    if (loadoutSlots[slotIdx]) {
      const next = clearLoadoutSlot(
        loadoutSlots,
        slotIdx,
        unlockedSlots,
        effectiveUnlockedTowers
      );
      audio.playMenuToggle(false);
      getSharedHaptics().uiTap();
      onUpdateLoadout(next);
    }
  };

  const liveSubTabs: {
    id: ArmoryLiveSubTab;
    label: string;
    mobileLabel?: string;
    badge?: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'loadout',
      label: 'Loadout',
      badge: `${equippedIds.length}/${unlockedSlots}`,
      icon: <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />,
    },
    {
      id: 'towers',
      label: 'Towers',
      badge: `${effectiveUnlockedTowers.length}/${TOWER_DEFS.length}`,
      icon: <Wrench className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />,
    },
    {
      id: 'skills',
      label: 'Skills',
      badge: totalSkillRanks > 0 ? `Lv ${totalSkillRanks}` : undefined,
      icon: <Sliders className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />,
    },
    {
      id: 'crates',
      label: 'Black Market',
      mobileLabel: 'Market',
      badge: totalStashedCrates > 0 ? `${totalStashedCrates}` : undefined,
      icon: <Package className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />,
    },
  ];

  const showRespecAction = subTab === 'towers' || subTab === 'skills';
  const showContextFooter =
    !embedded &&
    (context === 'defeat' || context === 'victory' || context === 'pause') &&
    Boolean(onContextPrimaryAction);

  const resolvedFooterPrimaryLabel =
    contextPrimaryLabel ??
    (context === 'defeat'
      ? 'RETRY SECTOR'
      : context === 'victory'
        ? 'DEPLOY NEXT SECTOR'
        : 'APPLY & RESTART');

  const activeDesktopTower =
    TOWER_DEFS.find((t) => t.id === selectedTowerId) ?? TOWER_DEFS[0];

  const renderTurretCard = (tower: TowerDef, showDesktopSpecs = false) => {
    const unlocked = effectiveUnlockedTowers.includes(tower.id);
    const affordable = canEffectiveUnlockTower(save, tower.id, adminMode);
    const t1 = tower.tiers[0];
    const turretTracks = TURRET_UPGRADES_BY_TOWER[tower.id] ?? [];
    const slotMeta = equippedSlotMap.get(tower.id);

    if (!unlocked) {
      const unseenReady = isMenuNotificationItemUnseen(
        notifSource,
        'armory',
        `unlock_ready:${tower.id}`
      );
      const isPeeked = peekedTowerId === tower.id;
      return (
        <div
          key={tower.id}
          data-testid={`armory-tower-card-${tower.id}`}
          data-unlocked="false"
          onMouseEnter={() => {
            if (isPcHoverClear && unseenReady) {
              onMarkNotificationSeen?.('armory', `unlock_ready:${tower.id}`);
            }
          }}
          onClick={() => {
            triggerRadarFeedback();
            if (unseenReady) {
              onMarkNotificationSeen?.('armory', `unlock_ready:${tower.id}`);
            }
            setPeekedTowerId((prev) => (prev === tower.id ? null : tower.id));
          }}
          className={`flex flex-col gap-2.5 p-2.5 sm:p-3.5 rounded-xl border bg-[var(--sf-surface-2)] cursor-pointer transition-colors ${
            isPeeked || unseenReady
              ? 'border-[var(--sf-accent)]'
              : 'border-[var(--sf-border)] hover:border-[var(--sf-accent-border)]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative w-10 h-10 rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] flex items-center justify-center shrink-0 overflow-hidden">
                <TowerSpriteCanvas
                  towerId={tower.id}
                  tier={1}
                  size={34}
                  locked
                  className="opacity-25 blur-[1.5px]"
                />
                <Lock className="w-3.5 h-3.5 text-[var(--sf-text-muted)] absolute" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono-num text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[var(--sf-text-muted)] leading-tight">
                    [ CLASSIFIED ]
                  </span>
                  {unseenReady && (
                    <NewItemPill
                      label="Ready"
                      testId={`armory-unlock-ready-${tower.id}`}
                    />
                  )}
                </div>
                <div className="flex items-center gap-1 text-[11px] font-mono-num font-bold text-[var(--sf-star-text)]">
                  <StarGlyph filled className="w-3 h-3 shrink-0" />
                  <span>{tower.starUnlockCost} Stars Required</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={!affordable}
              onClick={(e) => {
                e.stopPropagation();
                onMarkNotificationSeen?.('armory', [
                  `unlock_ready:${tower.id}`,
                  `tower:${tower.id}`,
                ]);
                onUnlockTower(tower.id);
              }}
              aria-label={`Unlock classified platform for ${tower.starUnlockCost} stars`}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[48px] rounded-xl text-xs font-extrabold transition-colors shrink-0 ${
                affordable
                  ? 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)]'
                  : 'bg-[var(--sf-surface-3)] text-[var(--sf-text-muted)] border border-[var(--sf-border)] opacity-75 cursor-not-allowed'
              }`}
            >
              {!affordable && <Lock className="w-3.5 h-3.5 shrink-0" />}
              <span>
                {adminMode ? 'Unlock (Free)' : `Unlock · ${tower.starUnlockCost}★`}
              </span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <ClassifiedBeaconBadge active={isPeeked} />
          </div>

          {(isPeeked || showDesktopSpecs) && (
            <ClassifiedIntelPeek
              testId={`armory-tower-intel-${tower.id}`}
              tag="CLASSIFIED · WEAPON PLATFORM"
              subtitle={`${tower.starUnlockCost}★ Unlock`}
              title="Redacted Turret Dossier"
              detail={
                affordable
                  ? 'Ready to unlock now with Campaign Stars. Unlock to reveal its live weapon silhouette, dual 5-tier paths, synergies, and 3 permanent Biomass tracks.'
                  : `Earn ${tower.starUnlockCost} Campaign Stars to unlock this platform and reveal its combat stats, dual 5-tier paths, synergies, and 3 permanent Biomass tracks.`
              }
              triggerKey={`${tower.id}:${isPeeked ? 'open' : 'spec'}`}
            />
          )}
        </div>
      );
    }

    const unseenTower = isMenuNotificationItemUnseen(
      notifSource,
      'armory',
      `tower:${tower.id}`
    );
    const towerInvestedBio = getBiomassSpentOnTower(save, tower.id);
    const isDeployableTurret = isLoadoutTowerId(tower.id);
    const isEquipped = Boolean(slotMeta);

    return (
      <div
        key={tower.id}
        data-testid={`armory-tower-card-${tower.id}`}
        data-unlocked="true"
        onMouseEnter={() => {
          if (isPcHoverClear && unseenTower) {
            onMarkNotificationSeen?.('armory', `tower:${tower.id}`);
          }
        }}
        onClick={() => {
          if (unseenTower) {
            onMarkNotificationSeen?.('armory', `tower:${tower.id}`);
          }
        }}
        className={`flex flex-col gap-2 p-2.5 sm:p-3.5 rounded-xl border bg-[var(--sf-surface-2)] transition-colors ${
          unseenTower
            ? 'border-[var(--sf-accent)] cursor-pointer'
            : 'border-[var(--sf-border-strong)]'
        }`}
      >
        {/* Single Crisp Header: Sprite · Name · Slot/Status · Invested: X Bio (+ Equip/Unequip + Manual) */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border-strong)] flex items-center justify-center shrink-0">
              <TowerSpriteCanvas towerId={tower.id} tier={1} size={34} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-display text-base sm:text-lg font-bold text-[var(--sf-text)] leading-tight truncate">
                  {tower.name}
                </span>
                {slotMeta ? (
                  <span
                    data-testid={`armory-tower-slot-badge-${tower.id}`}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[10px] font-mono-num font-extrabold text-[var(--sf-accent-text)] shrink-0"
                  >
                    <Check className="w-2.5 h-2.5" aria-hidden="true" />
                    <span>Slot {slotMeta.slotIndex + 1}</span>
                  </span>
                ) : tower.archetype === 'barricade' ? (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary-border)] text-[10px] font-mono-num font-bold text-[var(--sf-secondary-text)] shrink-0">
                    <Shield className="w-2.5 h-2.5" aria-hidden="true" />
                    <span># Map Traps</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--sf-success-soft)] border border-[var(--sf-success-border)] text-[10px] font-bold text-[var(--sf-bio-text)] shrink-0">
                    <Check className="w-2.5 h-2.5" aria-hidden="true" />
                    <span>Unlocked</span>
                  </span>
                )}
                {unseenTower && (
                  <NewItemPill testId={`armory-tower-unseen-${tower.id}`} />
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--sf-text-muted)] truncate">
                <span className="truncate">{tower.shortRole}</span>
                {turretTracks.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      data-testid={`armory-tower-invested-${tower.id}`}
                      className="inline-flex items-center gap-0.5 font-mono-num font-bold text-[var(--sf-bio-text)] shrink-0"
                    >
                      <span>Invested: {formatCompactBiomass(towerInvestedBio)} Bio</span>
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isDeployableTurret && onUpdateLoadout && (
              <button
                type="button"
                data-testid={`armory-card-equip-toggle-${tower.id}`}
                aria-pressed={isEquipped}
                aria-label={
                  slotMeta
                    ? `Unequip ${tower.name} from Slot ${slotMeta.slotIndex + 1}`
                    : equippedIds.length >= unlockedSlots
                      ? `Swap ${tower.name} into Loadout`
                      : `Equip ${tower.name} to Loadout`
                }
                onClick={(e) => {
                  e.stopPropagation();
                  if (
                    !isEquipped &&
                    equippedIds.length >= unlockedSlots
                  ) {
                    setPendingSwapTowerId(tower.id);
                    setSubTab('loadout');
                    getSharedAudio().unlockFromGesture();
                    getSharedAudio().playSelect();
                    getSharedHaptics().uiTap();
                    return;
                  }
                  handleToggleTowerEquip(tower.id);
                }}
                className={`inline-flex items-center justify-center gap-1 px-2.5 min-w-[44px] min-h-[48px] rounded-xl border text-xs font-extrabold transition-colors shrink-0 ${
                  isEquipped
                    ? 'bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-accent)] text-[var(--sf-accent-text)]'
                    : 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-text)]'
                }`}
              >
                {slotMeta ? (
                  <>
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Unequip (#{slotMeta.slotIndex + 1})</span>
                  </>
                ) : equippedIds.length >= unlockedSlots ? (
                  <>
                    <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Swap Slot</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Equip</span>
                  </>
                )}
              </button>
            )}

            {onOpenManualTarget && (
              <button
                type="button"
                data-testid={`armory-open-manual-${tower.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  const audio = getSharedAudio();
                  audio.unlockFromGesture();
                  audio.playMenuTab();
                  getSharedHaptics().uiTap();
                  onOpenManualTarget({
                    tab: 'turrets',
                    itemId: tower.id,
                    returnToArmory: true,
                  });
                }}
                aria-label={`Open Manual entry for ${tower.name}`}
                title={`Open Manual entry for ${tower.name}`}
                className="inline-flex items-center justify-center gap-1 px-2.5 min-w-[44px] min-h-[48px] rounded-xl bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-xs font-bold text-[var(--sf-secondary-text)] transition-colors shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Manual</span>
              </button>
            )}
          </div>
        </div>

        {/* Desktop Detail Extra 1-Line Base Stats Strip */}
        {showDesktopSpecs && tower.archetype !== 'barricade' && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-2.5 py-1.5 rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)] text-[11px] font-mono-num text-[var(--sf-text-muted)]">
            <span>${tower.buildCost} Build</span>
            <span aria-hidden="true">·</span>
            <span>DMG {t1.damage}</span>
            <span aria-hidden="true">·</span>
            <span>RNG {t1.range >= 900 ? 'GLOBAL' : t1.range}</span>
            <span aria-hidden="true">·</span>
            <span>ROF {t1.fireRate.toFixed(1)}/s</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                tower.placementType === 'water'
                  ? 'text-[var(--sf-secondary-text)]'
                  : 'text-[var(--sf-text-secondary)]'
              }
            >
              {tower.placementType === 'water' ? 'WATER' : 'LAND'} r={tower.footprintRadius}
            </span>
          </div>
        )}

        {/* Barricade / Trap Slot Branches */}
        {tower.archetype === 'barricade' && (
          <div
            data-testid="armory-trap-branches"
            className="grid grid-cols-1 sm:grid-cols-2 gap-1.5"
          >
            {BARRICADE_BRANCHES.map((branch) => {
              const branchUnlocked = isTrapBranchUnlocked(
                branch.id,
                save.unlockedTrapBranches,
                adminMode
              );
              const canUnlock = !adminMode && canUnlockTrapBranch(save, branch.id);
              const cost = branch.starUnlockCost ?? 0;
              return (
                <div
                  key={branch.id}
                  data-testid={`armory-trap-branch-${branch.id}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] px-2.5 py-1.5 min-h-[48px]"
                >
                  <div className="min-w-0">
                    <div className="font-display text-xs font-bold text-[var(--sf-text)] truncate">
                      {branch.letter} · {branch.name}
                    </div>
                    <div className="text-[10px] text-[var(--sf-text-muted)] truncate">
                      {branch.shortRole}
                    </div>
                  </div>
                  {branchUnlocked ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--sf-bio-text)] shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      <span>Ready</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      data-testid={`armory-unlock-trap-${branch.id}`}
                      disabled={!canUnlock}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!canUnlock) return;
                        getSharedAudio().unlockFromGesture();
                        getSharedAudio().playDeployConfirm();
                        getSharedHaptics().upgradeConfirm();
                        onUnlockTrapBranch?.(branch.id);
                      }}
                      className={`inline-flex items-center gap-1 min-h-[48px] px-2.5 rounded-lg border font-mono-num text-[11px] font-extrabold shrink-0 transition-colors ${
                        canUnlock
                          ? 'bg-[var(--sf-warning-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-warning-border)] text-[var(--sf-star-text)]'
                          : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-muted)] opacity-75 cursor-not-allowed'
                      }`}
                    >
                      <Lock className="w-3 h-3 shrink-0" />
                      <span>{cost}★</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 3 Compact Horizontal Track Rows: Stat · Lv X · +Y% + Side-by-Side 48px+ ↓ / ↑ Pills */}
        {turretTracks.length > 0 && (
          <div
            data-testid={`armory-turret-upgrades-${tower.id}`}
            className="space-y-1.5"
          >
            {turretTracks.map((track) => {
              const rank = getTurretUpgradeRank(save, track.key);
              const cost = getTurretUpgradeCost(track, rank);
              const prevRefund = getTurretUpgradeRefundForPrevRank(save, track.key);
              const canDowngrade = rank > 0 && Boolean(onDowngradeTurretUpgrade);
              const canBuy = canEffectivePurchaseTurretUpgrade(
                save,
                track.key,
                adminMode
              );
              const totalLabel = formatTurretUpgradeBonus(track, rank);
              const nextDelta = formatTurretUpgradeNextIncrement(track, rank);
              const isSoftCapped = rank >= SOFT_CAP_LEVEL;

              return (
                <div
                  key={track.key}
                  data-testid={`turret-upgrade-row-${track.key}`}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--sf-surface)] border border-[var(--sf-border)]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap leading-tight">
                      <span className="text-xs font-bold text-[var(--sf-text)] truncate">
                        {track.name}
                      </span>
                      <span
                        data-testid={`turret-upgrade-lv-${track.key}`}
                        className="px-1.5 py-0.2 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] font-mono-num text-[10px] font-bold text-[var(--sf-text-secondary)] shrink-0"
                      >
                        Lv {rank}
                      </span>
                      <span className="font-mono-num text-[11px] font-extrabold text-[var(--sf-bio-text)] shrink-0">
                        {totalLabel}
                      </span>
                    </div>
                    <div className="font-mono-num text-[10px] text-[var(--sf-text-muted)] leading-tight mt-0.5 truncate">
                      <span>Next {nextDelta}</span>
                      {isSoftCapped && (
                        <span className="text-[var(--sf-warning-text)] font-semibold">
                          {' '}· Soft-Cap
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid={`downgrade-turret-upgrade-${track.key}`}
                      disabled={!canDowngrade}
                      aria-disabled={!canDowngrade}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDowngradeTurretUpgrade?.(track.key);
                      }}
                      title={
                        rank <= 0
                          ? 'Already at Lv 0 (nothing to refund)'
                          : adminMode
                            ? `Downgrade ${track.name} to Lv ${rank - 1} (Admin)`
                            : `Downgrade ${track.name} to Lv ${rank - 1} (+${prevRefund} Bio exact refund)`
                      }
                      aria-label={
                        rank <= 0
                          ? `Cannot downgrade ${tower.name} ${track.name}, already at level 0`
                          : adminMode
                            ? `Downgrade ${tower.name} ${track.name} to level ${rank - 1}`
                            : `Downgrade ${tower.name} ${track.name} to level ${rank - 1} and refund ${prevRefund} Biomass`
                      }
                      className={`shrink-0 inline-flex items-center justify-center gap-0.5 px-2 sm:px-2.5 min-h-[48px] min-w-[52px] sm:min-w-[64px] rounded-xl font-mono-num text-[11px] sm:text-xs font-extrabold border transition-colors ${
                        canDowngrade
                          ? adminMode
                            ? 'bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-admin-text)]'
                            : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-text)]'
                          : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-muted)] opacity-65 cursor-not-allowed'
                      }`}
                    >
                      <ArrowDown className="w-3.5 h-3.5 shrink-0" />
                      {rank <= 0 ? (
                        <span>—</span>
                      ) : adminMode ? (
                        <span>-1</span>
                      ) : (
                        <span>+{formatCompactBiomass(prevRefund)}</span>
                      )}
                    </button>

                    <button
                      type="button"
                      data-testid={`buy-turret-upgrade-${track.key}`}
                      disabled={!canBuy}
                      onClick={(e) => {
                        e.stopPropagation();
                        onBuyTurretUpgrade(track.key);
                      }}
                      title={
                        adminMode
                          ? `Upgrade ${track.name} to Lv ${rank + 1} (Admin Free)`
                          : `Upgrade ${track.name} to Lv ${rank + 1} (${cost} Bio)`
                      }
                      aria-label={`Upgrade ${tower.name} ${track.name} to level ${rank + 1}`}
                      className={`shrink-0 inline-flex items-center justify-center gap-1 px-2.5 min-h-[48px] min-w-[68px] sm:min-w-[82px] rounded-xl font-mono-num text-[11px] sm:text-xs font-extrabold border transition-colors ${
                        canBuy
                          ? adminMode
                            ? 'bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-admin-text)]'
                            : 'bg-[var(--sf-success-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-success-border)] text-[var(--sf-bio-text)]'
                          : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-muted)] opacity-70 cursor-not-allowed'
                      }`}
                    >
                      <ArrowUp className="w-3.5 h-3.5 shrink-0" />
                      {adminMode ? (
                        <span>Free</span>
                      ) : (
                        <>
                          <Dna className="w-3 h-3 shrink-0" />
                          <span>{formatCompactBiomass(cost)}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {unlocked && tower.tracks && (
          <TurretPathsPreview tower={tower} testIdPrefix="armory-paths" />
        )}
      </div>
    );
  };

  const card = (
    <div
      ref={dialogRef}
      data-testid={embedded ? 'armory-tab-panel' : 'armory-modal-panel'}
      className={
        embedded
          ? 'w-full flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-2xl overflow-hidden'
          : 'w-full max-w-5xl max-h-[92dvh] flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] rounded-2xl shadow-2xl overflow-hidden'
      }
    >
      {/* Compact Header: UK `Armoury` Title + 4-Tab Sub-Nav + Respec */}
      <div className="flex flex-col gap-2.5 px-3 sm:px-5 py-2.5 sm:py-3.5 bg-[var(--sf-surface-2)] border-b border-[var(--sf-border)] shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-[var(--sf-text)] leading-none">
              Armoury
            </h2>
            {context !== 'menu' && !embedded && (
              <span className="hidden sm:inline-flex px-2 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)] font-mono-num text-[10px] font-bold uppercase tracking-wider shrink-0">
                {context === 'defeat'
                  ? 'Post-Defeat Prep'
                  : context === 'victory'
                    ? 'Next Sector Prep'
                    : 'Mid-Run Loadout'}
              </span>
            )}
            {adminMode && (
              <span className="px-2 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border-strong)] text-[var(--sf-admin-text)] font-mono-num text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                ADMIN
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!embedded && (
              <>
                <div
                  data-testid="armory-stars-balance"
                  className="flex items-center gap-1 rounded-lg px-2 py-1 border border-[var(--sf-border)] bg-[var(--sf-surface-3)] min-h-[36px]"
                >
                  <StarGlyph filled className="w-3.5 h-3.5 shrink-0" />
                  <span
                    className={`font-mono-num text-xs font-bold ${
                      adminMode ? 'text-[var(--sf-admin-text)]' : 'text-[var(--sf-star-text)]'
                    }`}
                  >
                    {adminMode ? '∞' : availableStars}
                  </span>
                </div>
                <div
                  data-testid="armory-biomass-balance"
                  className="flex items-center gap-1 rounded-lg px-2 py-1 border border-[var(--sf-border)] bg-[var(--sf-surface-3)] min-h-[36px]"
                >
                  <Dna
                    className={`w-3.5 h-3.5 shrink-0 ${
                      adminMode ? 'text-[var(--sf-admin-text)]' : 'text-[var(--sf-bio-text)]'
                    }`}
                  />
                  <span
                    className={`font-mono-num text-xs font-bold ${
                      adminMode ? 'text-[var(--sf-admin-text)]' : 'text-[var(--sf-bio-text)]'
                    }`}
                  >
                    {adminMode ? '∞' : formatCompactBiomass(availableBiomass)}
                  </span>
                </div>
              </>
            )}

            {showRespecAction && (
              <button
                type="button"
                data-testid="armory-respec-btn"
                disabled={!canRespec}
                onClick={onRespec}
                title="Refund 100% of Biomass spent across all turret upgrades and global skills"
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[48px] rounded-xl text-xs font-bold border transition-colors ${
                  canRespec
                    ? 'bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-text)]'
                    : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-muted)] opacity-60 cursor-not-allowed'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Free Respec</span>
                <span className="sm:hidden">Respec</span>
              </button>
            )}

            {!embedded && onClose && (
              <button
                type="button"
                data-testid="armory-close-btn"
                onClick={onClose}
                aria-label="Close Armoury"
                className="w-12 h-12 flex items-center justify-center rounded-xl bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)]"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Non-Clipping 4-Tab Live Armoury Sub-Nav (`Loadout`, `Towers 17/17`, `Skills`, `Black Market`) */}
        <div
          role="tablist"
          aria-label="Armoury Live Sections"
          data-testid="armory-subnav"
          className="grid grid-cols-4 gap-1 sm:gap-1.5"
        >
          {liveSubTabs.map((tab) => {
            const isActive = subTab === tab.id;
            const hasUnseen =
              tab.id !== 'loadout' && hasUnseenInSubGroup(notifSource, 'armory', tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`armory-subtab-${tab.id}`}
                onClick={() => {
                  const audio = getSharedAudio();
                  audio.unlockFromGesture();
                  audio.playMenuTab();
                  getSharedHaptics().uiTap();
                  setPendingSwapTowerId(null);
                  setSubTab(tab.id);
                }}
                className={`relative min-w-0 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 sm:px-3 py-1 min-h-[48px] rounded-xl text-[10.5px] sm:text-[13px] font-bold transition-colors border ${
                  isActive
                    ? 'bg-[var(--sf-accent)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)] shadow-sm'
                    : 'bg-[var(--sf-surface)] border-[var(--sf-border)] text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] hover:border-[var(--sf-border-strong)]'
                }`}
              >
                <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
                  {tab.icon}
                  {tab.mobileLabel ? (
                    <>
                      <span className="sm:hidden truncate leading-tight">
                        {tab.mobileLabel}
                      </span>
                      <span className="hidden sm:inline truncate leading-tight">
                        {tab.label}
                      </span>
                    </>
                  ) : (
                    <span className="truncate leading-tight">{tab.label}</span>
                  )}
                </span>
                {tab.badge && (
                  <span
                    className={`font-mono-num text-[9.5px] sm:text-[11px] font-extrabold leading-none ${
                      isActive
                        ? 'text-[var(--sf-accent-fg)]'
                        : 'text-[var(--sf-text-muted)]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
                {hasUnseen && (
                  <NotificationDot
                    onAccentFill={isActive}
                    testId={`armory-subtab-dot-${tab.id}`}
                    className="absolute top-1 right-1 sm:static"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Body */}
      <div
        className={
          embedded ? 'p-2.5 sm:p-4 space-y-3' : 'flex-1 overflow-y-auto p-2.5 sm:p-4 space-y-3'
        }
      >
        {/* Conditional Unread Strip (ONLY shown when unread Armoury items exist) */}
        {unseenCount > 0 && onReadAll && (
          <div
            data-testid="armory-unread-strip"
            className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)]"
          >
            <span className="text-xs font-semibold text-[var(--sf-text)]">
              {unseenCount} unread Armoury notification{unseenCount === 1 ? '' : 's'}
            </span>
            <ReadAllNotificationsButton
              unseenCount={unseenCount}
              onReadAll={onReadAll}
              testId="read-all-armory-btn"
            />
          </div>
        )}

        {/* 1. LOADOUT: Active Turret & Trap Slots, 3 Quick Presets, Sector Threats, 17/17 Roster & 3 Relic Slots */}
        {subTab === 'loadout' && (
          <div data-testid="armory-loadout-panel" className="space-y-3">
            {/* Compact Sector Threat Preview (when opened from defeat / victory / pause with an active level) */}
            {activeLevel && sectorThreats.length > 0 && (
              <div
                data-testid="armory-sector-threat-preview"
                className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] px-3 py-2 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--sf-text)]">
                    <Crosshair className="w-3.5 h-3.5 text-[var(--sf-accent-text)] shrink-0" />
                    <span>Sector Threat Preview: {activeLevel.name}</span>
                  </div>
                  <span className="px-1.5 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] font-mono-num text-[10px] font-bold uppercase text-[var(--sf-text-secondary)]">
                    {MODE_BADGE_LABELS[activeMode]} · {activeLevel.waves.length} Waves
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {sectorThreats.map((enemy) => (
                    <span
                      key={enemy.id}
                      data-testid={`armory-threat-chip-${enemy.id}`}
                      title={`${enemy.name} — ${enemy.trait}`}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${
                        enemy.isBoss
                          ? 'bg-[var(--sf-danger-soft)] border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]'
                          : 'bg-[var(--sf-surface)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
                      }`}
                    >
                      <EnemyGlyph
                        enemyId={enemy.id}
                        shape={enemy.shape}
                        color={enemy.color}
                        className="w-3.5 h-3.5 shrink-0"
                      />
                      <span>{enemy.name}</span>
                      <span className="hidden sm:inline text-[10px] text-[var(--sf-text-muted)]">
                        · {getEnemyShortTraitHint(enemy)}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* 3 Quick-Swap Loadout Presets Bar */}
            {(onSaveLoadoutPreset || onApplyLoadoutPreset) && (
              <div
                data-testid="armory-presets-bar"
                className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--sf-text)]">
                    <Bookmark className="w-3.5 h-3.5 text-[var(--sf-accent-text)] shrink-0" />
                    <span>Quick-Swap Presets</span>
                  </span>
                  <span className="text-[11px] text-[var(--sf-text-muted)]">
                    Saves turrets + 3 relics
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {Array.from({ length: LOADOUT_PRESET_COUNT }, (_, idx) => {
                    const preset = presets[idx];
                    const presetTurretCount = preset
                      ? getEquippedTowerIds(preset.towers, unlockedSlots).length
                      : 0;
                    const presetRelicCount = preset?.relics.length ?? 0;
                    return (
                      <div
                        key={idx}
                        data-testid={`armory-preset-card-${idx}`}
                        className="flex items-center justify-between gap-1.5 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] px-2.5 py-1.5"
                      >
                        <div className="min-w-0">
                          <div className="font-display text-xs font-bold text-[var(--sf-text)] truncate">
                            {preset ? preset.name : `Preset ${idx + 1}`}
                          </div>
                          <div className="font-mono-num text-[10px] text-[var(--sf-text-muted)] truncate">
                            {preset
                              ? `${presetTurretCount} Turret${presetTurretCount === 1 ? '' : 's'} · ${presetRelicCount} Relic${presetRelicCount === 1 ? '' : 's'}`
                              : 'Empty slot'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {onApplyLoadoutPreset && (
                            <button
                              type="button"
                              data-testid={`armory-preset-load-${idx}`}
                              disabled={!preset}
                              aria-label={`Load Preset ${idx + 1}`}
                              onClick={() => {
                                if (!preset) return;
                                getSharedAudio().unlockFromGesture();
                                getSharedAudio().playSelect();
                                getSharedHaptics().uiTap();
                                setPendingSwapTowerId(null);
                                onApplyLoadoutPreset(idx);
                              }}
                              className={`px-2.5 min-h-[44px] rounded-lg border font-mono-num text-[11px] font-extrabold transition-colors ${
                                preset
                                  ? 'bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]'
                                  : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-muted)] opacity-60 cursor-not-allowed'
                              }`}
                            >
                              Load
                            </button>
                          )}
                          {onSaveLoadoutPreset && (
                            <button
                              type="button"
                              data-testid={`armory-preset-save-${idx}`}
                              aria-label={`Save current loadout to Preset ${idx + 1}`}
                              onClick={() => {
                                getSharedAudio().unlockFromGesture();
                                getSharedAudio().playDeployConfirm();
                                getSharedHaptics().upgradeConfirm();
                                onSaveLoadoutPreset(idx);
                              }}
                              className="px-2.5 min-h-[44px] rounded-lg border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] font-mono-num text-[11px] font-extrabold text-[var(--sf-text)] transition-colors"
                            >
                              Save
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Active Turret & Trap Slot Bar (Slots 1..8 + Map Trap Blueprint Status) */}
            <div
              data-testid="armory-loadout-slots"
              className="rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-2.5 sm:p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm sm:text-base font-bold text-[var(--sf-text)]">
                    Active Turret Slots ({equippedIds.length}/{unlockedSlots})
                  </span>
                  <span className="font-mono-num text-[10px] font-semibold text-[var(--sf-text-muted)]">
                    {pendingSwapTowerId && TOWER_BY_ID[pendingSwapTowerId]
                      ? `Tap a slot below to swap in ${TOWER_BY_ID[pendingSwapTowerId].name}`
                      : 'Tap equipped slot to remove · Any unlocked turret deploys'}
                  </span>
                </div>
                {pendingSwapTowerId && (
                  <button
                    type="button"
                    onClick={() => setPendingSwapTowerId(null)}
                    className="px-2.5 min-h-[36px] rounded-lg border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] text-[11px] font-bold text-[var(--sf-text-secondary)]"
                  >
                    Cancel Swap
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                {Array.from({ length: MAX_LOADOUT_SLOTS }, (_, slotIdx) => {
                  const isSlotUnlocked = slotIdx < unlockedSlots;
                  const towerId = isSlotUnlocked ? loadoutSlots[slotIdx] : null;
                  const tower = towerId ? TOWER_BY_ID[towerId] : null;
                  const slotMeta = towerId ? equippedSlotMap.get(towerId) : undefined;
                  const hotkeyOrder = slotMeta?.hotkeyOrder ?? slotIdx;
                  const hotkeyId = PC_KEYBIND_SLOT_IDS[hotkeyOrder];
                  const hotkeyLabel = hotkeyId
                    ? formatKeybindLabel(pcKeybinds[hotkeyId])
                    : `${hotkeyOrder + 1}`;

                  if (!isSlotUnlocked) {
                    const isNextUnlockable = slotIdx === unlockedSlots;
                    const slotCost = getLoadoutSlotUnlockCost(slotIdx + 1);
                    const canAffordSlot = canUnlockLoadoutSlot(save, slotIdx);
                    const isConfirming = confirmingSlotUnlockIdx === slotIdx;

                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        data-testid={`armory-loadout-slot-${slotIdx}`}
                        disabled={!isNextUnlockable || !canAffordSlot || !onUnlockLoadoutSlot}
                        aria-label={
                          isNextUnlockable
                            ? `Unlock Loadout Slot ${slotIdx + 1} for ${slotCost} Stars`
                            : `Loadout Slot ${slotIdx + 1} locked`
                        }
                        onClick={() => {
                          if (!isNextUnlockable || !canAffordSlot || !onUnlockLoadoutSlot) {
                            return;
                          }
                          if (!isPcHoverClear && !isConfirming) {
                            setConfirmingSlotUnlockIdx(slotIdx);
                            getSharedAudio().playSelect();
                            return;
                          }
                          setConfirmingSlotUnlockIdx(null);
                          onUnlockLoadoutSlot(slotIdx);
                        }}
                        className={`flex flex-col items-center justify-center gap-0.5 p-1.5 min-h-[62px] rounded-xl border text-center transition-colors ${
                          isNextUnlockable && canAffordSlot && onUnlockLoadoutSlot
                            ? 'bg-[var(--sf-warning-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-warning-border)] text-[var(--sf-star-text)]'
                            : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-muted)] opacity-65 cursor-not-allowed'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-mono-num text-[10px] font-extrabold leading-tight">
                          {isConfirming
                            ? `Tap: ${slotCost}★`
                            : isNextUnlockable
                              ? `+Slot · ${slotCost}★`
                              : `Slot ${slotIdx + 1}`}
                        </span>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      data-testid={`armory-loadout-slot-${slotIdx}`}
                      disabled={!onUpdateLoadout || (!tower && !pendingSwapTowerId)}
                      aria-label={
                        pendingSwapTowerId && TOWER_BY_ID[pendingSwapTowerId]
                          ? `Place ${TOWER_BY_ID[pendingSwapTowerId].name} into Slot ${slotIdx + 1}`
                          : tower
                            ? `Slot ${slotIdx + 1}: ${tower.name} (Hotkey ${hotkeyLabel}). Activate to unequip`
                            : `Slot ${slotIdx + 1}: Empty`
                      }
                      onClick={() => handleSlotTap(slotIdx)}
                      className={`relative flex flex-col items-center justify-center gap-0.5 p-1.5 min-h-[62px] rounded-xl border text-center transition-colors ${
                        pendingSwapTowerId
                          ? 'bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border-2 border-[var(--sf-accent)] text-[var(--sf-text)]'
                          : tower
                            ? 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-text)]'
                            : 'bg-[var(--sf-surface-3)] border-dashed border-[var(--sf-border)] text-[var(--sf-text-muted)]'
                      }`}
                    >
                      <span className="absolute top-1 left-1.5 font-mono-num text-[9px] font-extrabold text-[var(--sf-text-muted)]">
                        #{slotIdx + 1}
                      </span>
                      {tower && (
                        <span
                          data-testid={`armory-slot-hotkey-${slotIdx}`}
                          className="absolute top-1 right-1.5 px-1 rounded bg-[var(--sf-surface-2)] border border-[var(--sf-border)] font-mono-num text-[9px] font-bold text-[var(--sf-secondary-text)]"
                        >
                          {hotkeyLabel}
                        </span>
                      )}
                      {tower ? (
                        <>
                          <div className="mt-2">
                            <TowerSpriteCanvas towerId={tower.id} tier={1} size={28} />
                          </div>
                          <span className="font-display text-[11px] font-bold leading-tight truncate max-w-full">
                            {tower.name}
                          </span>
                        </>
                      ) : (
                        <span className="font-mono-num text-[10px] font-semibold mt-2">
                          Empty
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Dedicated Map Trap Blueprint Readiness Strip */}
              <div
                data-testid="armory-trap-readiness-strip"
                className="flex items-center justify-between gap-2 flex-wrap rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] px-2.5 py-1.5 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <TowerSpriteCanvas towerId="barricade" tier={1} size={24} />
                  <span className="font-semibold text-[var(--sf-text)] truncate">
                    Trap Blueprint:
                  </span>
                  <span className="text-[var(--sf-text-secondary)] truncate">
                    Always active on road <strong>#</strong> Trap Slots ({unlockedTrapCount}/{BARRICADE_BRANCHES.length} branches ready)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTowerId('barricade');
                    setSubTab('towers');
                  }}
                  className="px-2.5 min-h-[36px] rounded-lg border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] text-[11px] font-bold text-[var(--sf-secondary-text)] shrink-0"
                >
                  Trap Branches →
                </button>
              </div>

              {/* 0-Turret Inline Warning Guard (Non-color icon + clear text) */}
              {!canDeploy && (
                <div
                  data-testid="armory-empty-loadout-warning"
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-[var(--sf-danger-border)] bg-[var(--sf-danger-soft)] px-3 py-2 text-xs font-bold text-[var(--sf-danger-text)]"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Equip at least 1 turret to deploy</span>
                </div>
              )}
            </div>

            {/* Selectable 17/17 Turret & Trap Roster Grid */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-[var(--sf-text)]">
                  Turret &amp; Trap Roster ({effectiveUnlockedTowers.length}/{TOWER_DEFS.length} Unlocked)
                </h3>
                <span className="text-[11px] text-[var(--sf-text-muted)]">
                  Tap card to equip or unequip
                </span>
              </div>

              <div
                data-testid="armory-loadout-roster-grid"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"
              >
                {TOWER_DEFS.map((tower) => {
                  const unlocked = effectiveUnlockedTowers.includes(tower.id);
                  const isTrap = tower.placementType === 'barricade';
                  const slotMeta = equippedSlotMap.get(tower.id);
                  const isEquipped = Boolean(slotMeta);
                  const isSwapPending = pendingSwapTowerId === tower.id;
                  const affordableUnlock = canEffectiveUnlockTower(
                    save,
                    tower.id,
                    adminMode
                  );
                  const pathATag = tower.tracks?.paths.A.roleTag;
                  const pathBTag = tower.tracks?.paths.B.roleTag;

                  if (!unlocked) {
                    const isPeeked = peekedTowerId === `loadout:${tower.id}`;
                    return (
                      <div
                        key={tower.id}
                        data-testid={`armory-loadout-card-${tower.id}`}
                        onClick={() => {
                          triggerRadarFeedback();
                          setPeekedTowerId((prev) =>
                            prev === `loadout:${tower.id}` ? null : `loadout:${tower.id}`
                          );
                        }}
                        className={`flex flex-col gap-2 rounded-xl border bg-[var(--sf-surface-2)] px-2.5 py-2 min-h-[60px] cursor-pointer transition-colors ${
                          isPeeked
                            ? 'border-[var(--sf-accent)]'
                            : 'border-[var(--sf-border)] hover:border-[var(--sf-accent-border)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="relative w-9 h-9 rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] flex items-center justify-center shrink-0">
                              <TowerSpriteCanvas
                                towerId={tower.id}
                                tier={1}
                                size={28}
                                locked
                                className="opacity-25 blur-[1px]"
                              />
                              <Lock className="w-3 h-3 text-[var(--sf-text-muted)] absolute" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-mono-num text-xs font-extrabold uppercase text-[var(--sf-text-muted)] truncate">
                                Classified
                              </div>
                              <div className="font-mono-num text-[10px] font-bold text-[var(--sf-star-text)]">
                                {tower.starUnlockCost}★ Required
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            data-testid={`armory-loadout-unlock-${tower.id}`}
                            disabled={!affordableUnlock}
                            aria-label={`Unlock turret for ${tower.starUnlockCost} Stars`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onUnlockTower(tower.id);
                            }}
                            className={`px-2.5 min-h-[48px] rounded-xl border font-mono-num text-xs font-extrabold shrink-0 transition-colors ${
                              affordableUnlock
                                ? 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                                : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-muted)] opacity-70 cursor-not-allowed'
                            }`}
                          >
                            {adminMode ? 'Unlock' : `${tower.starUnlockCost}★`}
                          </button>
                        </div>

                        <ClassifiedBeaconBadge active={isPeeked} className="self-start" />

                        {isPeeked && (
                          <ClassifiedIntelPeek
                            testId={`armory-loadout-intel-${tower.id}`}
                            tag="CLASSIFIED · LOCKED"
                            subtitle={`${tower.starUnlockCost}★ Required`}
                            title="Redacted Loadout Mount"
                            detail="Unlock with Campaign Stars to equip this turret in your active Loadout and inspect its combat stats and branching paths."
                            triggerKey={`loadout:${tower.id}`}
                          />
                        )}
                      </div>
                    );
                  }

                  if (isTrap) {
                    return (
                      <button
                        key={tower.id}
                        type="button"
                        data-testid={`armory-loadout-card-${tower.id}`}
                        aria-label={`${tower.name} — Always active on road Trap Slots. Open Trap Branches in Towers tab`}
                        onClick={() => {
                          setSelectedTowerId(tower.id);
                          setSubTab('towers');
                        }}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--sf-secondary-border)] bg-[var(--sf-secondary-soft)] hover:bg-[var(--sf-surface-hover)] px-2.5 py-2 min-h-[60px] text-left transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border-strong)] flex items-center justify-center shrink-0">
                            <TowerSpriteCanvas towerId={tower.id} tier={1} size={28} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-display text-sm font-bold text-[var(--sf-text)] truncate">
                                {tower.name}
                              </span>
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--sf-surface)] border border-[var(--sf-secondary-border)] font-mono-num text-[10px] font-extrabold text-[var(--sf-secondary-text)] shrink-0">
                                <Shield className="w-2.5 h-2.5" aria-hidden="true" />
                                <span># Auto</span>
                              </span>
                            </div>
                            <div className="text-[10px] font-semibold text-[var(--sf-text-secondary)] truncate">
                              Road Trap Slots · {unlockedTrapCount}/{BARRICADE_BRANCHES.length} Branches
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={tower.id}
                      type="button"
                      data-testid={`armory-loadout-card-${tower.id}`}
                      aria-pressed={isEquipped}
                      disabled={!onUpdateLoadout}
                      aria-label={
                        slotMeta
                          ? `${tower.name}, equipped in Slot ${slotMeta.slotIndex + 1}. Activate to unequip`
                          : `${tower.name}, $${tower.buildCost}. Activate to equip`
                      }
                      onClick={() => handleToggleTowerEquip(tower.id)}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 min-h-[60px] text-left transition-colors ${
                        isSwapPending
                          ? 'bg-[var(--sf-warning-soft)] border-2 border-[var(--sf-warning-border)]'
                          : isEquipped
                            ? 'bg-[var(--sf-accent-soft)] border-2 border-[var(--sf-accent)]'
                            : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <div className="w-9 h-9 rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border-strong)] flex items-center justify-center shrink-0">
                          <TowerSpriteCanvas towerId={tower.id} tier={1} size={28} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-display text-sm font-bold text-[var(--sf-text)] truncate">
                              {tower.name}
                            </span>
                            <span className="font-mono-num text-[10px] font-bold text-[var(--sf-text-muted)]">
                              ${tower.buildCost}
                            </span>
                          </div>
                          {pathATag && pathBTag ? (
                            <div className="font-mono-num text-[9.5px] font-semibold text-[var(--sf-text-secondary)] truncate mt-0.5">
                              <span>A: {pathATag}</span>
                              <span aria-hidden="true"> · </span>
                              <span>B: {pathBTag}</span>
                            </div>
                          ) : (
                            <div className="text-[10px] text-[var(--sf-text-muted)] truncate">
                              {tower.shortRole}
                            </div>
                          )}
                        </div>
                      </div>

                      {slotMeta ? (
                        <span
                          data-testid={`armory-loadout-badge-${tower.id}`}
                          className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] font-mono-num text-[10px] font-extrabold shrink-0"
                        >
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>Slot {slotMeta.slotIndex + 1}</span>
                        </span>
                      ) : isSwapPending ? (
                        <span className="px-2 py-1 rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-warning-border)] font-mono-num text-[10px] font-extrabold text-[var(--sf-warning-text)] shrink-0">
                          Pick Slot
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)] font-mono-num text-[10px] font-bold text-[var(--sf-text-secondary)] shrink-0">
                          <Plus className="w-3 h-3" aria-hidden="true" />
                          <span>Equip</span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Relic Loadout (3 Slots — Single Shared State Synced with Black Market) */}
            <div
              data-testid="armory-relic-loadout"
              className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] p-2.5 sm:p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--sf-accent-text)] shrink-0" />
                  <span className="font-display text-sm font-bold text-[var(--sf-text)]">
                    Active Relic Loadout ({bmState.equippedRelics.length}/{MAX_EQUIPPED_RELICS} Equipped)
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="armory-jump-black-market-btn"
                  onClick={() => setSubTab('crates')}
                  className="px-2.5 min-h-[36px] rounded-lg border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] text-[11px] font-bold text-[var(--sf-secondary-text)] transition-colors"
                >
                  Black Market Vault →
                </button>
              </div>

              {bmState.ownedRelics.length === 0 && !adminMode ? (
                <p className="text-xs text-[var(--sf-text-muted)]">
                  No Relics unlocked yet. Open Supply Crates in the Black Market tab to discover passive Relics.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                  {(adminMode
                    ? BLACK_MARKET_RELICS
                    : bmState.ownedRelics
                        .map((id) => BLACK_MARKET_RELIC_BY_ID[id])
                        .filter(Boolean)
                  ).map((relic) => {
                    const isRelicEquipped = bmState.equippedRelics.includes(relic.id);
                    const canToggle =
                      Boolean(onToggleRelic) &&
                      bmState.ownedRelics.includes(relic.id);
                    return (
                      <button
                        key={relic.id}
                        type="button"
                        data-testid={`armory-loadout-relic-${relic.id}`}
                        disabled={!canToggle}
                        aria-pressed={isRelicEquipped}
                        onClick={() => {
                          if (!canToggle) return;
                          getSharedAudio().unlockFromGesture();
                          getSharedAudio().playSelect();
                          getSharedHaptics().uiTap();
                          onToggleRelic?.(relic.id);
                        }}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 min-h-[48px] text-left transition-colors ${
                          isRelicEquipped
                            ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] text-[var(--sf-text)]'
                            : 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
                        } ${!canToggle ? 'opacity-65 cursor-not-allowed' : ''}`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-display text-xs font-bold text-[var(--sf-text)] truncate">
                            {relic.name}
                          </div>
                          <div className="text-[10px] text-[var(--sf-text-muted)] truncate">
                            {relic.shortEffect}
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded font-mono-num text-[10px] font-extrabold shrink-0 ${
                            isRelicEquipped
                              ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                              : 'bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
                          }`}
                        >
                          {isRelicEquipped ? (
                            <>
                              <Check className="w-2.5 h-2.5" aria-hidden="true" />
                              <span>Active</span>
                            </>
                          ) : (
                            <span>Equip</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. TOWERS: Desktop 2-Column Split (`>=1024px`) vs Mobile High-Density Cards (`<1024px`) */}
        {subTab === 'towers' &&
          (isDesktopSplit ? (
            <div
              data-testid="armory-towers-grid"
              className="grid grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)] gap-4 items-start"
            >
              {/* Left Column: Compact 2-Column Selectable Turret Roster */}
              <div
                data-testid="armory-desktop-turret-list"
                className="grid grid-cols-2 gap-1.5"
              >
                {TOWER_DEFS.map((tower) => {
                  const unlocked = effectiveUnlockedTowers.includes(tower.id);
                  const isSelected = activeDesktopTower.id === tower.id;
                  const invested = unlocked ? getBiomassSpentOnTower(save, tower.id) : 0;
                  const slotMeta = equippedSlotMap.get(tower.id);
                  const unseen = unlocked
                    ? isMenuNotificationItemUnseen(notifSource, 'armory', `tower:${tower.id}`)
                    : isMenuNotificationItemUnseen(
                        notifSource,
                        'armory',
                        `unlock_ready:${tower.id}`
                      );
                  return (
                    <button
                      key={tower.id}
                      type="button"
                      data-testid={`armory-select-tower-${tower.id}`}
                      aria-pressed={isSelected}
                      onMouseEnter={() => {
                        if (isPcHoverClear && unseen) {
                          onMarkNotificationSeen?.(
                            'armory',
                            unlocked ? `tower:${tower.id}` : `unlock_ready:${tower.id}`
                          );
                        }
                      }}
                      onClick={() => {
                        const audio = getSharedAudio();
                        audio.unlockFromGesture();
                        audio.playMenuTab();
                        getSharedHaptics().uiTap();
                        if (unseen) {
                          onMarkNotificationSeen?.(
                            'armory',
                            unlocked ? `tower:${tower.id}` : `unlock_ready:${tower.id}`
                          );
                        }
                        setSelectedTowerId(tower.id);
                      }}
                      className={`relative flex items-center gap-2 p-2 min-h-[54px] rounded-xl border text-left transition-colors ${
                        isSelected
                          ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] ring-1 ring-[var(--sf-accent)]'
                          : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)]'
                      }`}
                    >
                      <div className="relative w-9 h-9 rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] flex items-center justify-center shrink-0 overflow-hidden">
                        <TowerSpriteCanvas
                          towerId={tower.id}
                          tier={1}
                          size={30}
                          locked={!unlocked}
                          className={!unlocked ? 'opacity-25 blur-[1px]' : ''}
                        />
                        {!unlocked && (
                          <Lock className="w-3 h-3 text-[var(--sf-text-muted)] absolute" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-sm font-bold text-[var(--sf-text)] truncate leading-tight">
                          {unlocked ? tower.name : 'Classified'}
                        </div>
                        <div className="font-mono-num text-[10px] font-bold truncate mt-0.5 flex items-center gap-1">
                          {!unlocked ? (
                            <span className="text-[var(--sf-star-text)]">
                              {tower.starUnlockCost}★ Unlock
                            </span>
                          ) : tower.archetype === 'barricade' ? (
                            <span className="text-[var(--sf-secondary-text)]"># Traps</span>
                          ) : (
                            <>
                              {slotMeta && (
                                <span className="inline-flex items-center gap-0.5 text-[var(--sf-accent-text)]">
                                  <Check className="w-2.5 h-2.5" aria-hidden="true" />
                                  <span>Slot {slotMeta.slotIndex + 1}</span>
                                </span>
                              )}
                              {slotMeta && invested > 0 && <span aria-hidden="true">·</span>}
                              {invested > 0 ? (
                                <span className="text-[var(--sf-bio-text)]">
                                  {formatCompactBiomass(invested)} Bio
                                </span>
                              ) : !slotMeta ? (
                                <span className="text-[var(--sf-text-muted)]">Ready</span>
                              ) : null}
                            </>
                          )}
                        </div>
                      </div>
                      {unseen && (
                        <NotificationDot className="absolute top-1.5 right-1.5" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Right Column: Active Turret Upgrade Panel */}
              <div
                data-testid="armory-active-turret-panel"
                className="min-w-0"
              >
                {renderTurretCard(activeDesktopTower, true)}
              </div>
            </div>
          ) : (
            <div
              data-testid="armory-towers-grid"
              className="grid grid-cols-1 md:grid-cols-2 gap-2.5"
            >
              {TOWER_DEFS.map((tower) => renderTurretCard(tower, false))}
            </div>
          ))}

        {/* 3. SKILLS: Compact 1–2 Line Readout + Right-Aligned 48px+ Upgrade Button */}
        {subTab === 'skills' && (
          <div data-testid="armory-skills-panel" className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap px-3 py-2 rounded-xl bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-xs">
              <span className="text-[var(--sf-text-secondary)]">
                <strong className="text-[var(--sf-text)]">Soft-Cap Lv {SOFT_CAP_LEVEL}:</strong>{' '}
                Full gain Lv 1–{SOFT_CAP_LEVEL}, smooth diminishing returns Lv {SOFT_CAP_LEVEL + 1}+.
              </span>
              <span className="font-mono-num font-bold text-[var(--sf-bio-text)] shrink-0">
                {totalSkillRanks} Total Lv
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
              {UPGRADE_NODES.map((node) => {
                const rank = getUpgradeRank(save, node.id);
                const nextCost = getUpgradeRankCost(node, rank);
                const canBuy = canEffectivePurchaseUpgrade(save, node.id, adminMode);
                const totalBonus = formatUpgradeBonusValue(node, rank);
                const nextDelta = formatUpgradeNextIncrementValue(node, rank);
                const isSoftCapped = rank >= SOFT_CAP_LEVEL;
                const branchLabel =
                  node.branch === 'economy'
                    ? 'Econ'
                    : node.branch === 'defense'
                      ? 'Def'
                      : 'Log';

                const skillsUnseen = isMenuNotificationItemUnseen(
                  notifSource,
                  'armory',
                  'skill_unlock:first_biomass'
                );

                return (
                  <div
                    key={node.id}
                    data-testid={`armory-skill-card-${node.id}`}
                    onMouseEnter={() => {
                      if (isPcHoverClear && skillsUnseen) {
                        onMarkNotificationSeen?.('armory', 'skill_unlock:first_biomass');
                      }
                    }}
                    onClick={() => {
                      if (skillsUnseen) {
                        onMarkNotificationSeen?.('armory', 'skill_unlock:first_biomass');
                      }
                    }}
                    className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-[var(--sf-surface-2)] border transition-colors ${
                      skillsUnseen
                        ? 'border-[var(--sf-accent)] cursor-pointer'
                        : 'border-[var(--sf-border-strong)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap leading-tight">
                        <h3 className="font-display text-base font-bold text-[var(--sf-text)] truncate">
                          {node.name}
                        </h3>
                        <span
                          data-testid={`skill-rank-badge-${node.id}`}
                          className="px-1.5 py-0.2 rounded bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] font-mono-num text-[11px] font-extrabold text-[var(--sf-text)] shrink-0"
                        >
                          Lv {rank}
                        </span>
                        <span className="px-1.5 py-0.2 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] font-mono-num text-[9px] font-bold uppercase tracking-wider text-[var(--sf-text-muted)] shrink-0">
                          {branchLabel}
                        </span>
                        {isSoftCapped && (
                          <span
                            data-testid={`skill-softcap-badge-${node.id}`}
                            className="px-1.5 py-0.2 rounded bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] font-mono-num text-[9px] font-bold uppercase text-[var(--sf-warning-text)] shrink-0"
                          >
                            Cap+
                          </span>
                        )}
                      </div>

                      <div className="font-mono-num text-[11px] text-[var(--sf-text-muted)] leading-snug truncate">
                        <span
                          data-testid={`skill-total-${node.id}`}
                          className="font-extrabold text-[var(--sf-text-secondary)]"
                        >
                          {totalBonus} {node.statLabel}
                        </span>
                        <span> · Next </span>
                        <span
                          data-testid={`skill-next-${node.id}`}
                          className="font-extrabold text-[var(--sf-bio-text)]"
                        >
                          {nextDelta}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid={`buy-skill-${node.id}`}
                      disabled={!canBuy}
                      onClick={(e) => {
                        e.stopPropagation();
                        onBuyUpgrade(node.id);
                      }}
                      aria-label={`Upgrade ${node.name} to level ${rank + 1}`}
                      title={
                        adminMode
                          ? `${node.summary} — Upgrade to Lv ${rank + 1} (Admin Free)`
                          : `${node.summary} — Upgrade to Lv ${rank + 1} (${nextCost} Bio)`
                      }
                      className={`shrink-0 inline-flex items-center justify-center gap-1 px-3 min-h-[48px] min-w-[84px] rounded-xl font-mono-num text-xs font-extrabold border transition-colors ${
                        canBuy
                          ? adminMode
                            ? 'bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-admin-text)]'
                            : 'bg-[var(--sf-success-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-success-border)] text-[var(--sf-bio-text)]'
                          : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-muted)] opacity-70 cursor-not-allowed'
                      }`}
                    >
                      <ArrowUp className="w-3.5 h-3.5 shrink-0" />
                      {adminMode ? (
                        <span>Free</span>
                      ) : (
                        <>
                          <Dna className="w-3.5 h-3.5 shrink-0" />
                          <span>{formatCompactBiomass(nextCost)}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. BLACK MARKET: 100% Biomass Supply Crate, Stash, Relics & Finishes */}
        {subTab === 'crates' && (
          <BlackMarketPanel
            save={save}
            adminMode={adminMode}
            adminCrateTestConfig={adminCrateTestConfig}
            onSetAdminForcedCrateTier={onSetAdminForcedCrateTier}
            onSetAdminCustomCrateWeight={onSetAdminCustomCrateWeight}
            onResetAdminCrateTestConfig={onResetAdminCrateTestConfig}
            onOpenStandardCrate={() => onOpenStandardCrate?.()}
            onOpenStashedCrate={(tierId) => onOpenStashedCrate?.(tierId)}
            onToggleRelic={(relicId) => onToggleRelic?.(relicId)}
            onSalvageDuplicateRelic={(relicId) => onSalvageDuplicateRelic?.(relicId) ?? 0}
            onSetOverwatchTarget={(towerId) => onSetOverwatchTarget?.(towerId)}
            onEquipCrateCosmetic={(cosId) => onEquipCrateCosmetic?.(cosId)}
          />
        )}

        {/* Collapsed Single Compact `Planned` Strip (Commander · Field Ops · Medals) */}
        <div className="rounded-xl border border-dashed border-[var(--sf-border)] bg-[var(--sf-surface-2)] overflow-hidden">
          <button
            type="button"
            data-testid="armory-planned-toggle"
            aria-expanded={plannedOpen}
            onClick={() => {
              const next = !plannedOpen;
              const audio = getSharedAudio();
              audio.unlockFromGesture();
              audio.playMenuToggle(next);
              getSharedHaptics().uiTap();
              setPlannedOpen(next);
            }}
            className="w-full min-h-[48px] px-3.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-[var(--sf-surface-hover)] transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-text-muted)] shrink-0">
                Planned
              </span>
              <span className="text-xs font-semibold text-[var(--sf-text-secondary)] truncate">
                Commander Call-Ins · Field Ops Mutators · Service Medals
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 shrink-0 text-[var(--sf-text-muted)] transition-transform duration-200 ${
                plannedOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {plannedOpen && (
            <div
              data-testid="armory-planned-panel"
              className="px-3 pb-3 pt-2 border-t border-[var(--sf-border)] grid grid-cols-1 md:grid-cols-3 gap-2"
            >
              {PLANNED_SYSTEMS.map((sys) => {
                const isPeeked = peekedPlannedId === sys.id;
                return (
                  <button
                    key={sys.id}
                    type="button"
                    data-testid={`armory-planned-card-${sys.id}`}
                    aria-pressed={isPeeked}
                    onClick={() => {
                      triggerRadarFeedback();
                      setPeekedPlannedId((prev) => (prev === sys.id ? null : sys.id));
                    }}
                    className={`rounded-xl border bg-[var(--sf-surface)] p-2.5 min-h-[48px] text-left flex flex-col gap-2 transition-colors ${
                      isPeeked
                        ? 'border-[var(--sf-accent)]'
                        : 'border-[var(--sf-border)] hover:border-[var(--sf-accent-border)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {sys.icon}
                        <span className="font-display text-sm font-bold text-[var(--sf-text)] truncate">
                          {sys.title}
                        </span>
                      </div>
                    </div>
                    <ClassifiedBeaconBadge active={isPeeked} className="self-start" />
                    {isPeeked ? (
                      <ClassifiedIntelPeek
                        testId={`armory-planned-intel-${sys.id}`}
                        tag="PLANNED SYSTEM"
                        subtitle="In Roadmap"
                        title={sys.title}
                        detail={sys.items}
                        triggerKey={`planned:${sys.id}`}
                      />
                    ) : (
                      <p className="text-[11px] text-[var(--sf-text-muted)] leading-snug">
                        {sys.items}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Sticky Contextual Footer for Post-Defeat / Post-Victory / Mid-Run Pause Flows */}
      {showContextFooter && (
        <div
          data-testid="armory-context-footer"
          style={{
            paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
          }}
          className="px-3 sm:px-5 pt-2.5 bg-[var(--sf-surface-2)] border-t border-[var(--sf-border-strong)] shrink-0 space-y-1.5"
        >
          {!canDeploy && (
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--sf-danger-text)]">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Equip at least 1 turret to deploy</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2.5">
            {onClose && (
              <button
                type="button"
                data-testid="armory-footer-back-btn"
                onClick={onClose}
                className="px-3.5 min-h-[48px] rounded-xl bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-xs sm:text-sm font-bold text-[var(--sf-text)] transition-colors shrink-0"
              >
                {context === 'pause' ? 'Back to Pause' : 'Back'}
              </button>
            )}
            <button
              type="button"
              data-testid="armory-context-primary-btn"
              disabled={!canDeploy}
              aria-disabled={!canDeploy}
              onClick={() => {
                if (!canDeploy) return;
                onContextPrimaryAction?.();
              }}
              className={`flex-1 inline-flex items-center justify-center gap-2 px-4 min-h-[48px] rounded-xl font-display text-sm sm:text-base font-extrabold uppercase tracking-wider transition-colors ${
                canDeploy
                  ? 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] shadow-sm'
                  : 'bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-muted)] opacity-70 cursor-not-allowed'
              }`}
            >
              {context === 'victory' ? (
                <Play className="w-4 h-4 fill-current shrink-0" />
              ) : context === 'defeat' ? (
                <RotateCcw className="w-4 h-4 shrink-0" />
              ) : (
                <ArrowRight className="w-4 h-4 shrink-0" />
              )}
              <span>{resolvedFooterPrimaryLabel}</span>
              {context === 'pause' && currentWave > 1 && (
                <span className="font-mono-num text-[11px] font-bold opacity-90">
                  (Wave 1)
                </span>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) return card;

  return (
    <div
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
      }}
      className="fixed inset-0 z-40 flex items-center justify-center px-2.5 sm:px-6 bg-[var(--sf-backdrop)]"
      role="dialog"
      aria-modal="true"
      aria-label="Armoury"
    >
      {card}
      {showFirstDefeatGuide && (
        <div
          data-testid="first-defeat-armoury-guide"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--sf-backdrop)]"
          role="dialog"
          aria-modal="true"
          aria-label="Spend Biomass in the Armoury"
        >
          <div className="w-full max-w-md rounded-2xl border-2 border-[var(--sf-accent)] bg-[var(--sf-surface)] p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[11px] font-extrabold uppercase tracking-wider text-[var(--sf-accent-text)]">
                  Armoury Briefing
                </div>
                <h3 className="font-display text-2xl font-extrabold text-[var(--sf-text)]">
                  Power Up Your Squad
                </h3>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--sf-success-soft)] border border-[var(--sf-success-border)] shrink-0">
                <Dna className="w-4 h-4 text-[var(--sf-bio-text)]" />
                <span className="font-mono-num text-sm font-bold text-[var(--sf-bio-text)]">
                  {adminMode ? '∞' : formatCompactBiomass(availableBiomass)}
                </span>
              </div>
            </div>

            <div className="space-y-2.5 text-sm text-[var(--sf-text-secondary)] leading-relaxed">
              <p>
                Swap turrets or equip Relics in <strong className="text-[var(--sf-text)]">Loadout</strong>, and spend your harvested Biomass in{' '}
                <strong className="text-[var(--sf-text)]">Towers</strong> or <strong className="text-[var(--sf-text)]">Skills</strong>.
              </p>
              <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] px-3.5 py-2.5 text-xs text-[var(--sf-text)] flex items-center gap-2.5">
                <RotateCcw className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" />
                <span>
                  Changed your mind? Use <strong>Free Respec</strong> at the top anytime to refund 100% of your spent Biomass.
                </span>
              </div>
            </div>

            <button
              type="button"
              data-testid="first-defeat-guide-dismiss-btn"
              onClick={onDismissFirstDefeatGuide}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-base font-extrabold uppercase tracking-wider shadow-sm transition-colors"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
