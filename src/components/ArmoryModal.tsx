import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  BookOpen,
  Check,
  ChevronDown,
  Dna,
  Flame,
  Lock,
  Package,
  Radio,
  RotateCcw,
  Sliders,
  Wrench,
  X,
} from 'lucide-react';
import { BARRICADE_BRANCHES, isTrapBranchUnlocked } from '../config/barricades';
import { ManualJumpTarget } from '../config/manualData';
import { getTotalStashedCrates } from '../config/supplyCrates';
import { TOWER_DEFS } from '../config/towers';
import {
  BarricadeBranchId,
  BlackMarketRelicId,
  MenuNotificationBucketId,
  SaveData,
  SupplyCrateTierId,
  TowerDef,
} from '../config/types';
import { BlackMarketPanel } from './BlackMarketPanel';
import { TurretPathsPreview } from './TurretPathsPreview';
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
  canUnlockTrapBranch,
  getAvailableBiomass,
  getAvailableStars,
  getBiomassSpentOnTower,
  getTotalBiomassSpent,
  getTotalTurretUpgradeRanks,
  getTotalUpgradeRanks,
  getTurretUpgradeRank,
  getTurretUpgradeRefundForPrevRank,
  getUpgradeRank,
} from '../engine/progression';
import {
  getUnseenItemsForBucket,
  hasUnseenInSubGroup,
  isMenuNotificationItemUnseen,
} from '../engine/seenNotifications';
import {
  NewItemPill,
  NotificationDot,
  ReadAllNotificationsButton,
} from './NotificationDot';
import { StarGlyph } from './TowerGlyph';
import { TowerSpriteCanvas } from './TowerSpriteCanvas';

export type ArmoryLiveSubTab = 'towers' | 'skills' | 'crates';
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
  isPcHoverClear?: boolean;
  initialSubTab?: ArmorySubTab;
  showFirstDefeatGuide?: boolean;
  onDismissFirstDefeatGuide?: () => void;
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

function normalizeLiveSubTab(tab: ArmorySubTab): ArmoryLiveSubTab {
  if (tab === 'skills' || tab === 'crates') return tab;
  return 'towers';
}

/**
 * High-Density Unified Armory Hub (`v0.17.0-alpha`):
 * - Live Tabs Only (`Towers`, `Skills`, `Black Market`) — zero horizontal clipping on 390px mobile.
 * - Desktop (`>=1024px`): 2-column split in `Towers` (compact turret selector left, active upgrade panel right)
 *   and multi-column grid in `Skills`.
 * - Mobile (`<1024px`): High-density single-header Turret Cards with 3 compact horizontal track rows
 *   and side-by-side 48px+ `↓` / `↑` pills so all 3 tracks fit cleanly above the fold.
 * - Collapses `Commander`, `Field Ops`, and `Medals` into a single compact `Planned` toggle strip.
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
  isPcHoverClear = false,
  initialSubTab = 'towers',
  showFirstDefeatGuide = false,
  onDismissFirstDefeatGuide,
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
  onClose,
}) => {
  const notifSource = notificationSave ?? save;
  const unseenCount = getUnseenItemsForBucket(notifSource, 'armory').length;

  const [subTab, setSubTab] = useState<ArmoryLiveSubTab>(() =>
    normalizeLiveSubTab(initialSubTab)
  );
  const [plannedOpen, setPlannedOpen] = useState<boolean>(
    initialSubTab === 'commander' ||
      initialSubTab === 'field-ops' ||
      initialSubTab === 'medals'
  );
  const [selectedTowerId, setSelectedTowerId] = useState<string>(
    () => save.unlockedTowers[0] ?? TOWER_DEFS[0].id
  );
  const [isDesktopSplit, setIsDesktopSplit] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1024px)').matches
      : false
  );

  useEffect(() => {
    setSubTab(normalizeLiveSubTab(initialSubTab));
    if (
      initialSubTab === 'commander' ||
      initialSubTab === 'field-ops' ||
      initialSubTab === 'medals'
    ) {
      setPlannedOpen(true);
    }
  }, [initialSubTab]);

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

  const availableStars = getAvailableStars(save);
  const availableBiomass = getAvailableBiomass(save);
  const totalSkillRanks = getTotalUpgradeRanks(save);
  const totalTurretRanks = getTotalTurretUpgradeRanks(save);
  const totalSpentBiomass = getTotalBiomassSpent(save);
  const totalStashedCrates = getTotalStashedCrates(save.blackMarket?.crateStash);
  const canRespec =
    totalSpentBiomass > 0 || totalSkillRanks > 0 || totalTurretRanks > 0;

  const liveSubTabs: {
    id: ArmoryLiveSubTab;
    label: string;
    shortLabel?: string;
    badge?: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'towers',
      label: 'Towers',
      badge: `${save.unlockedTowers.length}/${TOWER_DEFS.length}`,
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
      badge:
        totalStashedCrates > 0
          ? `${totalStashedCrates}`
          : undefined,
      icon: <Package className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />,
    },
  ];

  const showRespecAction = subTab === 'towers' || subTab === 'skills';

  const activeDesktopTower =
    TOWER_DEFS.find((t) => t.id === selectedTowerId) ?? TOWER_DEFS[0];

  const renderTurretCard = (tower: TowerDef, showDesktopSpecs = false) => {
    const unlocked = save.unlockedTowers.includes(tower.id);
    const affordable = canEffectiveUnlockTower(save, tower.id, adminMode);
    const t1 = tower.tiers[0];
    const turretTracks = TURRET_UPGRADES_BY_TOWER[tower.id] ?? [];

    if (!unlocked) {
      const unseenReady = isMenuNotificationItemUnseen(
        notifSource,
        'armory',
        `unlock_ready:${tower.id}`
      );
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
            if (unseenReady) {
              onMarkNotificationSeen?.('armory', `unlock_ready:${tower.id}`);
            }
          }}
          className={`flex flex-col gap-2.5 p-2.5 sm:p-3.5 rounded-xl border bg-[var(--sf-surface-2)] transition-colors ${
            unseenReady
              ? 'border-[var(--sf-accent)] cursor-pointer'
              : 'border-[var(--sf-border)]'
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
                  : 'bg-[var(--sf-surface-3)] text-[var(--sf-text-dim)] border border-[var(--sf-border)] cursor-not-allowed'
              }`}
            >
              {!affordable && <Lock className="w-3.5 h-3.5 shrink-0" />}
              <span>
                {adminMode ? 'Unlock (Free)' : `Unlock · ${tower.starUnlockCost}★`}
              </span>
            </button>
          </div>

          {showDesktopSpecs && (
            <p className="text-xs text-[var(--sf-text-muted)] leading-relaxed pt-1.5 border-t border-[var(--sf-border)]">
              Unlock this redacted weapon platform with Campaign Stars to reveal its combat specs, synergies, and 3 permanent Biomass tracks.
            </p>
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
        {/* Single Crisp Header: Sprite · Name · Status · Invested: X Bio (+ Manual) */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border-strong)] flex items-center justify-center shrink-0">
              <TowerSpriteCanvas towerId={tower.id} tier={1} size={34} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-display text-base sm:text-lg font-bold text-[var(--sf-text)] leading-tight truncate">
                  {tower.name}
                </span>
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--sf-success-soft)] border border-[var(--sf-success-border)] text-[10px] font-bold text-[var(--sf-bio-text)] shrink-0">
                  <Check className="w-2.5 h-2.5" />
                  <span>Unlocked</span>
                </span>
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
                          : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-dim)] cursor-not-allowed'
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
                          : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-dim)] opacity-65 cursor-not-allowed'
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
                          : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-dim)] opacity-70 cursor-not-allowed'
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
      data-testid={embedded ? 'armory-tab-panel' : 'armory-modal-panel'}
      className={
        embedded
          ? 'w-full flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-2xl overflow-hidden'
          : 'w-full max-w-5xl max-h-[90dvh] flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] rounded-2xl shadow-2xl overflow-hidden'
      }
    >
      {/* Compact Header: Title + Live 3-Tab Sub-Nav + Respec (NO duplicate Stars/Biomass bars when embedded, NO floating All Read) */}
      <div className="flex flex-col gap-2.5 px-3 sm:px-5 py-2.5 sm:py-3.5 bg-[var(--sf-surface-2)] border-b border-[var(--sf-border)] shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-[var(--sf-text)] leading-none">
              Armory
            </h2>
            {adminMode && (
              <span className="px-2 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border-strong)] text-[var(--sf-admin-text)] font-mono-num text-[10px] font-extrabold uppercase tracking-wider">
                ADMIN
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Only render inline balance when ArmoryModal is opened standalone over post-match outcome */}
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
                className={`inline-flex items-center gap-1.5 px-3 min-h-[48px] rounded-xl text-xs font-bold border transition-colors ${
                  canRespec
                    ? 'bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-text)]'
                    : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-dim)] opacity-60 cursor-not-allowed'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Free Respec</span>
              </button>
            )}

            {!embedded && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Armory"
                className="w-12 h-12 flex items-center justify-center rounded-xl bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)]"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Non-Clipping 3-Tab Live Armory Sub-Nav (`Towers`, `Skills`, `Black Market`) */}
        <div
          role="tablist"
          aria-label="Armory Live Sections"
          data-testid="armory-subnav"
          className="flex items-center gap-1.5"
        >
          {liveSubTabs.map((tab) => {
            const isActive = subTab === tab.id;
            const hasUnseen = hasUnseenInSubGroup(notifSource, 'armory', tab.id);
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
                  setSubTab(tab.id);
                }}
                className={`relative flex-1 inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 min-h-[48px] rounded-xl text-[11px] sm:text-[13px] font-bold transition-colors whitespace-nowrap border ${
                  isActive
                    ? 'bg-[var(--sf-accent)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)] shadow-sm'
                    : 'bg-[var(--sf-surface)] border-[var(--sf-border)] text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] hover:border-[var(--sf-border-strong)]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`hidden sm:inline font-mono-num text-[11px] font-semibold ${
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
                    className="absolute top-1.5 right-1.5 sm:static"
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
        {/* Conditional Unread Strip (ONLY shown when unread Armory items exist) */}
        {unseenCount > 0 && onReadAll && (
          <div
            data-testid="armory-unread-strip"
            className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)]"
          >
            <span className="text-xs font-semibold text-[var(--sf-text)]">
              {unseenCount} unread Armory notification{unseenCount === 1 ? '' : 's'}
            </span>
            <ReadAllNotificationsButton
              unseenCount={unseenCount}
              onReadAll={onReadAll}
              testId="read-all-armory-btn"
            />
          </div>
        )}

        {/* 1. TOWERS: Desktop 2-Column Split (`>=1024px`) vs Mobile High-Density Cards (`<1024px`) */}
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
                  const unlocked = save.unlockedTowers.includes(tower.id);
                  const isSelected = activeDesktopTower.id === tower.id;
                  const invested = unlocked ? getBiomassSpentOnTower(save, tower.id) : 0;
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
                        <div className="font-mono-num text-[10px] font-bold truncate mt-0.5">
                          {!unlocked ? (
                            <span className="text-[var(--sf-star-text)]">
                              {tower.starUnlockCost}★ Unlock
                            </span>
                          ) : tower.archetype === 'barricade' ? (
                            <span className="text-[var(--sf-secondary-text)]">Traps</span>
                          ) : invested > 0 ? (
                            <span className="text-[var(--sf-bio-text)]">
                              {formatCompactBiomass(invested)} Bio
                            </span>
                          ) : (
                            <span className="text-[var(--sf-text-muted)]">Ready</span>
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

        {/* 2. SKILLS: Compact 1–2 Line Readout + Right-Aligned 48px+ Upgrade Button (4+ fit on 390x844, Multi-Column on Desktop) */}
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
                          : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-dim)] opacity-70 cursor-not-allowed'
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

        {/* 3. BLACK MARKET: 100% Biomass Supply Crate (Above the Fold on 390x844), Stash, Relics & Finishes */}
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
              {PLANNED_SYSTEMS.map((sys) => (
                <div
                  key={sys.id}
                  className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2.5 space-y-1"
                >
                  <div className="flex items-center gap-1.5">
                    {sys.icon}
                    <span className="font-display text-sm font-bold text-[var(--sf-text)]">
                      {sys.title}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--sf-text-muted)] leading-snug">
                    {sys.items}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (embedded) return card;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-[var(--sf-backdrop)]"
      role="dialog"
      aria-modal="true"
      aria-label="Armory"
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
                Later waves in <strong className="text-[var(--sf-text)]">Sector 1</strong> are tuned to reward your first upgrades.{' '}
                {isPcHoverClear
                  ? 'Click any upgrade in the Skills or Towers tab to spend your banked Biomass right away.'
                  : 'Tap any upgrade in the Skills or Towers tab to spend your banked Biomass.'}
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
