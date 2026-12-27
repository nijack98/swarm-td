import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  BookOpen,
  Check,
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
} from '../config/types';
import { BlackMarketPanel } from './BlackMarketPanel';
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

export type ArmorySubTab =
  | 'towers'
  | 'skills'
  | 'crates'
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
  onClose?: () => void;
}

const COMMANDER_CALLINS = [
  {
    id: 'recon-flare',
    name: 'Recon Flare',
    cooldown: '35s Cooldown',
    desc: 'Illuminates a target sector and paints all zombies inside for +20% incoming damage across every turret.',
  },
  {
    id: 'razor-wire',
    name: 'Razor Wire Drop',
    cooldown: '45s Cooldown',
    desc: 'Airdrops a temporary barbed-wire choke along any open lane that slows and bleeds sprinters.',
  },
  {
    id: 'precision-airstrike',
    name: 'Precision Airstrike',
    cooldown: '75s Cooldown',
    desc: 'Calls a directional bombing run across a lane corridor to break armored boss pushes.',
  },
];

const FIELD_OPS_MUTATORS = [
  {
    id: 'armored-rush',
    name: 'Armored Rush',
    payout: '+35% Biomass',
    desc: 'Brutes and Riot Shielders deploy earlier with reinforced plating. Demands Railgun shred and Pyro flank coverage.',
  },
  {
    id: 'double-speed',
    name: 'Double Speed',
    payout: '+30% Biomass',
    desc: 'All hostile squads move 25% faster with compressed spawn intervals. Rewards Cryo slow grids and tight mazes.',
  },
  {
    id: 'blackout',
    name: 'Blackout',
    payout: '+40% Biomass',
    desc: 'Reduced visibility and tightened targeting envelopes across the sector. Bonus Stars & Biomass on clean clears.',
  },
];

const MEDAL_RIBBONS = [
  {
    id: 'pyroclast',
    name: 'Pyroclast Ribbon',
    criteria: 'Trigger 25 Thermal Detonations in a single match',
    reward: 'Service Ribbon · +Biomass Milestone',
  },
  {
    id: 'iron-bastion',
    name: 'Iron Bastion',
    criteria: 'Clear Sectors 1–3 on Hardcore with zero base leaks',
    reward: 'Elite Service Ribbon · Prestige Crest',
  },
  {
    id: 'shatter-specialist',
    name: 'Shatter Specialist',
    criteria: 'Eliminate 150 zombies with Cryo Shatter bursts',
    reward: 'Combined-Arms Ribbon',
  },
  {
    id: 'deadeye-sabot',
    name: 'Deadeye Sabot',
    criteria: 'Pierce 5+ targets in a single Railgun discharge',
    reward: 'Marksman Ribbon',
  },
];

/**
 * Expanded Unified Armory Hub (`v0.9.6-alpha`).
 * Houses 6 horizontally scrollable sections:
 *   Towers (Star unlocks + 3 endless Biomass upgrades per turret)
 *   Skills (Non-turret global endless Biomass upgrades with Lv 10 soft-cap diminishing returns)
 *   Themes (Sector 1-3 palette unlocks + future Biomass sprite packs)
 *   Commander (Coming Soon tactical call-ins)
 *   Field Ops (Coming Soon challenge mutators)
 *   Medals (Coming Soon military service ribbons)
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
  onClose,
}) => {
  const notifSource = notificationSave ?? save;
  const unseenCount = getUnseenItemsForBucket(notifSource, 'armory').length;
  const [subTab, setSubTab] = useState<ArmorySubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const availableStars = getAvailableStars(save);
  const availableBiomass = getAvailableBiomass(save);
  const totalSkillRanks = getTotalUpgradeRanks(save);
  const totalTurretRanks = getTotalTurretUpgradeRanks(save);
  const totalSpentBiomass = getTotalBiomassSpent(save);
  const totalStashedCrates = getTotalStashedCrates(save.blackMarket?.crateStash);
  const canRespec =
    totalSpentBiomass > 0 || totalSkillRanks > 0 || totalTurretRanks > 0;

  const subTabs: {
    id: ArmorySubTab;
    label: string;
    badge?: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'towers',
      label: 'Towers',
      badge: `${save.unlockedTowers.length}/${TOWER_DEFS.length}`,
      icon: <Wrench className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'skills',
      label: 'Skills',
      badge: totalSkillRanks > 0 ? `Lv ${totalSkillRanks}` : undefined,
      icon: <Sliders className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'crates',
      label: 'Black Market',
      badge:
        totalStashedCrates > 0
          ? `${totalStashedCrates} Ready`
          : save.blackMarket?.totalOpened
            ? `${save.blackMarket.totalOpened}`
            : undefined,
      icon: <Package className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'commander',
      label: 'Commander',
      icon: <Radio className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'field-ops',
      label: 'Field Ops',
      icon: <Flame className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'medals',
      label: 'Medals',
      icon: <Award className="w-4 h-4 shrink-0" />,
    },
  ];

  const subtitleByTab: Record<ArmorySubTab, string> = {
    towers: adminMode
      ? 'Admin Mode active: all platforms unlocked & per-turret Biomass upgrades are free to test (real save protected).'
      : 'Unlock weapon platforms with Stars and invest permanent Biomass across 3 endless tracks per turret.',
    skills: adminMode
      ? 'Admin Mode active: global non-turret Biomass skills are free to test past Lv 10 soft-cap (real save protected).'
      : 'Global non-turret Biomass upgrades. Full gains Lv 1–10, smooth diminishing returns Lv 11+, 100% Free Respec.',
    crates: adminMode
      ? 'Admin Mode active: preview Black Market Supply Crates without spending real Biomass or mutating your save.'
      : '100% Biomass Supply Crates — zero real money. Roll early Blueprints, Trap Vouchers, bounded Relics, and cosmetics.',
    commander:
      'Active tactical call-ins deployed mid-battle to turn heavy swarm waves. Arriving in an upcoming update.',
    'field-ops':
      'Optional challenge mutators that heighten swarm pressure in exchange for boosted Biomass & Star payouts.',
    medals:
      'Military service ribbons awarded for combined-arms mastery, boss takedowns, and zero-leak sector clears.',
  };

  const showRespecAction = subTab === 'towers' || subTab === 'skills';

  const card = (
    <div
      data-testid={embedded ? 'armory-tab-panel' : 'armory-modal-panel'}
      className={
        embedded
          ? 'w-full flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-xl overflow-hidden'
          : 'w-full max-w-4xl max-h-[88vh] flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] rounded-xl shadow-2xl overflow-hidden'
      }
    >
      {/* Header */}
      <div className="flex flex-col gap-3 px-4 sm:px-6 py-4 bg-[var(--sf-surface-2)] border-b border-[var(--sf-border)] shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
          <div className="min-w-0 sm:flex-1">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-2xl font-bold tracking-wide text-[var(--sf-text)]">
                Armory
              </h2>
              {adminMode && (
                <span className="px-2 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-500/50 text-[var(--sf-admin-text)] font-mono-num text-[11px] font-extrabold uppercase tracking-wider">
                  ADMIN
                </span>
              )}
            </div>
            <p className="text-[13px] text-[var(--sf-text-muted)] leading-snug mt-0.5">
              {subtitleByTab[subTab]}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {/* Stars + Biomass Balance Capsules */}
            <div
              data-testid="armory-stars-balance"
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 border min-h-[40px] ${
                adminMode
                  ? 'bg-fuchsia-500/15 border-fuchsia-500/50'
                  : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)]'
              }`}
            >
              <StarGlyph filled className="w-4 h-4 shrink-0" />
              <span
                className={`font-mono-num text-sm font-bold ${
                  adminMode
                    ? 'text-[var(--sf-admin-text)]'
                    : 'text-[var(--sf-star-text)]'
                }`}
              >
                {adminMode ? '∞' : availableStars}
              </span>
            </div>

            <div
              data-testid="armory-biomass-balance"
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 border min-h-[40px] ${
                adminMode
                  ? 'bg-fuchsia-500/15 border-fuchsia-500/50'
                  : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)]'
              }`}
            >
              <Dna
                className={`w-4 h-4 shrink-0 ${
                  adminMode
                    ? 'text-[var(--sf-admin-text)]'
                    : 'text-[var(--sf-bio-text)]'
                }`}
              />
              <span
                className={`font-mono-num text-sm font-bold ${
                  adminMode
                    ? 'text-[var(--sf-admin-text)]'
                    : 'text-[var(--sf-bio-text)]'
                }`}
              >
                {adminMode ? '∞' : formatCompactBiomass(availableBiomass)}
              </span>
            </div>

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
                    : 'bg-[var(--sf-surface-3)]/50 border-[var(--sf-border)] text-[var(--sf-text-dim)] cursor-not-allowed'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Free Respec</span>
              </button>
            )}

            {onReadAll && (
              <ReadAllNotificationsButton
                unseenCount={unseenCount}
                onReadAll={onReadAll}
                testId="read-all-armory-btn"
              />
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

        {/* Horizontally Scrollable 6-Pill Armory Sub-Nav (48px+ mobile touch height) */}
        <div
          role="tablist"
          aria-label="Armory Sections"
          data-testid="armory-subnav"
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 -mx-1 px-1"
        >
          {subTabs.map((tab) => {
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
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[48px] rounded-xl text-[13px] font-bold transition-colors whitespace-nowrap shrink-0 border ${
                  isActive
                    ? 'bg-[var(--sf-accent)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)] shadow-sm'
                    : 'bg-[var(--sf-surface)] border-[var(--sf-border)] text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] hover:border-[var(--sf-border-strong)]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`font-mono-num text-[11px] font-semibold ${
                      isActive
                        ? 'text-[var(--sf-accent-fg)]/90'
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
          embedded ? 'p-3.5 sm:p-5' : 'flex-1 overflow-y-auto p-3.5 sm:p-5'
        }
      >
        {/* 1. TOWERS: Star Unlocks + 3 Endless Biomass Tracks Per Unlocked Turret */}
        {subTab === 'towers' && (
          <div
            data-testid="armory-towers-grid"
            className="grid grid-cols-1 lg:grid-cols-2 gap-3.5"
          >
            {TOWER_DEFS.map((tower) => {
              const unlocked = save.unlockedTowers.includes(tower.id);
              const affordable = canEffectiveUnlockTower(
                save,
                tower.id,
                adminMode
              );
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
                        onMarkNotificationSeen?.(
                          'armory',
                          `unlock_ready:${tower.id}`
                        );
                      }
                    }}
                    onClick={() => {
                      if (unseenReady) {
                        onMarkNotificationSeen?.(
                          'armory',
                          `unlock_ready:${tower.id}`
                        );
                      }
                    }}
                    className={`flex flex-col justify-between gap-3 p-4 rounded-xl border bg-[var(--sf-surface-2)]/75 transition-colors ${
                      unseenReady
                        ? 'border-[var(--sf-accent)] cursor-pointer'
                        : 'border-[var(--sf-border)]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative w-12 h-12 rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] flex items-center justify-center shrink-0 overflow-hidden">
                            <TowerSpriteCanvas
                              towerId={tower.id}
                              tier={1}
                              size={42}
                              locked
                              className="opacity-25 blur-[1.5px]"
                            />
                            <Lock className="w-4 h-4 text-[var(--sf-text-muted)] absolute" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-mono-num text-sm font-extrabold uppercase tracking-wider text-[var(--sf-text-muted)] leading-tight">
                              [ CLASSIFIED ]
                            </div>
                            <div className="text-xs text-[var(--sf-text-dim)]">
                              Redacted Weapon Platform
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {unseenReady && (
                            <NewItemPill
                              label="Ready"
                              testId={`armory-unlock-ready-${tower.id}`}
                            />
                          )}
                          <span className="flex items-center gap-1 text-xs font-mono-num font-bold text-[var(--sf-star-text)]">
                            <StarGlyph filled className="w-3.5 h-3.5" />
                            {tower.starUnlockCost}
                          </span>
                        </div>
                      </div>

                      <p className="text-[13px] text-[var(--sf-text-muted)] leading-relaxed">
                        Unlock this platform with Stars to reveal its weapon specs, combat doctrine, synergies, and 3 endless Biomass upgrade tracks.
                      </p>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-[var(--sf-border)]">
                      <button
                        type="button"
                        disabled={!affordable}
                        onClick={() => {
                          onMarkNotificationSeen?.('armory', [
                            `unlock_ready:${tower.id}`,
                            `tower:${tower.id}`,
                          ]);
                          onUnlockTower(tower.id);
                        }}
                        aria-label={`Unlock classified platform for ${tower.starUnlockCost} stars`}
                        className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-[13px] font-bold transition-colors min-h-[48px] ${
                          affordable
                            ? 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)]'
                            : 'bg-[var(--sf-surface-3)] text-[var(--sf-text-dim)] border border-[var(--sf-border)] cursor-not-allowed'
                        }`}
                      >
                        {!affordable && <Lock className="w-4 h-4" />}
                        <span>
                          {adminMode
                            ? 'Unlock Platform (Admin Free)'
                            : `Unlock Platform (${tower.starUnlockCost} Stars)`}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              }

              const unseenTower = isMenuNotificationItemUnseen(
                notifSource,
                'armory',
                `tower:${tower.id}`
              );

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
                  className={`flex flex-col justify-between gap-3 p-4 rounded-xl border bg-[var(--sf-surface-2)] transition-colors ${
                    unseenTower
                      ? 'border-[var(--sf-accent)] cursor-pointer'
                      : 'border-[var(--sf-border-strong)]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border-strong)] flex items-center justify-center shrink-0">
                          <TowerSpriteCanvas
                            towerId={tower.id}
                            tier={1}
                            size={42}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <div className="font-display text-lg font-bold text-[var(--sf-text)] leading-tight truncate">
                              {tower.name}
                            </div>
                            {unseenTower && (
                              <NewItemPill testId={`armory-tower-unseen-${tower.id}`} />
                            )}
                          </div>
                          <div className="text-xs text-[var(--sf-text-muted)]">
                            {tower.shortRole} · ${tower.buildCost} build
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {onOpenManualTarget && (
                          <button
                            type="button"
                            data-testid={`armory-open-manual-${tower.id}`}
                            onClick={() => {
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
                            className="inline-flex items-center gap-1 px-2.5 min-h-[48px] rounded-lg bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-xs font-bold text-[var(--sf-secondary-text)] transition-colors"
                          >
                            <BookOpen className="w-3.5 h-3.5 shrink-0" />
                            <span>Manual</span>
                          </button>
                        )}
                        <span className="flex items-center gap-1 text-xs font-semibold text-[var(--sf-bio-text)] shrink-0">
                          <Check className="w-3.5 h-3.5" />
                          Unlocked
                        </span>
                      </div>
                    </div>

                    <p className="text-[13px] text-[var(--sf-text-secondary)] leading-relaxed mb-2.5">
                      {tower.description}
                    </p>

                    {tower.archetype !== 'barricade' ? (
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono-num text-[var(--sf-text-muted)]">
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
                          {tower.placementType === 'water' ? 'WATER' : 'LAND'} r=
                          {tower.footprintRadius}
                        </span>
                        {tower.ignoresLOS && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--sf-bio-text)]">
                              ARC/OVER-WALL
                            </span>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="text-[11px] font-mono-num text-[var(--sf-accent-text)]">
                          Tap any empty Trap Slot on the map · Cost reduction in Armoury → Skills
                        </div>
                        <div
                          data-testid="armory-trap-branches"
                          className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1"
                        >
                          {BARRICADE_BRANCHES.map((branch) => {
                            const unlocked = isTrapBranchUnlocked(
                              branch.id,
                              save.unlockedTrapBranches,
                              adminMode
                            );
                            const canUnlock =
                              !adminMode && canUnlockTrapBranch(save, branch.id);
                            const cost = branch.starUnlockCost ?? 0;
                            return (
                              <div
                                key={branch.id}
                                data-testid={`armory-trap-branch-${branch.id}`}
                                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-2)] px-2.5 py-2 min-h-[48px]"
                              >
                                <div className="min-w-0">
                                  <div className="font-display text-xs font-bold text-[var(--sf-text)] truncate">
                                    {branch.letter} · {branch.name}
                                  </div>
                                  <div className="text-[10px] text-[var(--sf-text-muted)] truncate">
                                    {branch.shortRole}
                                  </div>
                                </div>
                                {unlocked ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--sf-bio-text)] shrink-0">
                                    <Check className="w-3.5 h-3.5" />
                                    Ready
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    data-testid={`armory-unlock-trap-${branch.id}`}
                                    disabled={!canUnlock}
                                    onClick={() => {
                                      if (!canUnlock) return;
                                      getSharedAudio().unlockFromGesture();
                                      getSharedAudio().playDeployConfirm();
                                      getSharedHaptics().upgradeConfirm();
                                      onUnlockTrapBranch?.(branch.id);
                                    }}
                                    className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg border font-mono-num text-[11px] font-extrabold shrink-0 transition-colors ${
                                      canUnlock
                                        ? 'bg-[var(--sf-star-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-star-border)] text-[var(--sf-star-text)]'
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
                      </div>
                    )}
                  </div>

                  {/* Per-Turret 3 Endless Biomass Upgrade Tracks (for Unlocked Combat Turrets) */}
                  {turretTracks.length > 0 && (() => {
                    const towerInvestedBio = getBiomassSpentOnTower(save, tower.id);
                    return (
                      <div
                        data-testid={`armory-turret-upgrades-${tower.id}`}
                        className="pt-2.5 border-t border-[var(--sf-border)] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-mono-num text-[var(--sf-text-muted)] uppercase tracking-wider">
                          <span>Permanent Biomass Upgrades</span>
                          <span
                            data-testid={`armory-tower-invested-${tower.id}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--sf-surface)] border border-[var(--sf-border)] text-[var(--sf-bio-text)] font-bold normal-case tracking-normal"
                          >
                            <Dna className="w-3 h-3 shrink-0" />
                            <span>
                              Invested: {formatCompactBiomass(towerInvestedBio)} Bio
                            </span>
                          </span>
                        </div>

                        {turretTracks.map((track) => {
                          const rank = getTurretUpgradeRank(save, track.key);
                          const cost = getTurretUpgradeCost(track, rank);
                          const prevRefund = getTurretUpgradeRefundForPrevRank(
                            save,
                            track.key
                          );
                          const canDowngrade =
                            rank > 0 && Boolean(onDowngradeTurretUpgrade);
                          const canBuy = canEffectivePurchaseTurretUpgrade(
                            save,
                            track.key,
                            adminMode
                          );
                          const totalLabel = formatTurretUpgradeBonus(track, rank);
                          const nextDelta = formatTurretUpgradeNextIncrement(
                            track,
                            rank
                          );
                          const isSoftCapped = rank >= SOFT_CAP_LEVEL;

                          return (
                            <div
                              key={track.key}
                              data-testid={`turret-upgrade-row-${track.key}`}
                              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-2.5 py-2 rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)]"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-bold text-[var(--sf-text)] truncate">
                                    {track.name}
                                  </span>
                                  <span
                                    data-testid={`turret-upgrade-lv-${track.key}`}
                                    className="px-1.5 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] font-mono-num text-[10px] font-bold text-[var(--sf-text-secondary)]"
                                  >
                                    Lv {rank}
                                  </span>
                                  {isSoftCapped && (
                                    <span className="font-mono-num text-[10px] font-semibold text-[var(--sf-warning-text)]">
                                      Soft-Cap
                                    </span>
                                  )}
                                </div>
                                <div className="font-mono-num text-[11px] text-[var(--sf-text-muted)] mt-0.5">
                                  <span className="text-[var(--sf-text-secondary)] font-semibold">
                                    {totalLabel}
                                  </span>
                                  <span> · Next </span>
                                  <span className="text-[var(--sf-bio-text)] font-bold">
                                    {nextDelta}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0 w-full sm:w-auto">
                                <button
                                  type="button"
                                  data-testid={`downgrade-turret-upgrade-${track.key}`}
                                  disabled={!canDowngrade}
                                  aria-disabled={!canDowngrade}
                                  onClick={() => onDowngradeTurretUpgrade?.(track.key)}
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
                                  className={`flex-1 sm:flex-none shrink-0 inline-flex items-center justify-center gap-1 px-2.5 min-h-[48px] min-w-[78px] rounded-lg font-mono-num text-xs font-extrabold transition-colors ${
                                    canDowngrade
                                      ? adminMode
                                        ? 'bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-500/50 text-[var(--sf-admin-text)]'
                                        : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)]'
                                      : 'bg-[var(--sf-surface-3)]/60 border border-[var(--sf-border)] text-[var(--sf-text-dim)] cursor-not-allowed'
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
                                  onClick={() => onBuyTurretUpgrade(track.key)}
                                  title={
                                    adminMode
                                      ? `Upgrade ${track.name} to Lv ${rank + 1} (Admin Free)`
                                      : `Upgrade ${track.name} to Lv ${rank + 1} (${cost} Bio)`
                                  }
                                  aria-label={`Upgrade ${tower.name} ${track.name} to level ${rank + 1}`}
                                  className={`flex-1 sm:flex-none shrink-0 inline-flex items-center justify-center gap-1 px-2.5 min-h-[48px] min-w-[92px] rounded-lg font-mono-num text-xs font-extrabold transition-colors ${
                                    canBuy
                                      ? adminMode
                                        ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white'
                                        : 'bg-[var(--sf-bio-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-bio-border)] text-[var(--sf-bio-text)]'
                                      : 'bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-dim)] cursor-not-allowed'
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
                    );
                  })()}
                </div>
              );
            })}
          </div>
        )}

        {/* 2. SKILLS: Global Non-Turret Endless Biomass Upgrades (Soft-Capped after Lv 10) */}
        {subTab === 'skills' && (
          <div data-testid="armory-skills-panel" className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap px-3.5 py-2.5 rounded-xl bg-[var(--sf-surface-2)] border border-[var(--sf-border)]">
              <div className="text-xs text-[var(--sf-text-secondary)] leading-snug">
                <span className="font-bold text-[var(--sf-text)]">
                  Endless Soft-Cap Scaling:
                </span>{' '}
                Full gain per level for Lv 1–{SOFT_CAP_LEVEL}, then smooth
                diminishing returns above Lv {SOFT_CAP_LEVEL} while Biomass costs
                escalate.
              </div>
              <span className="font-mono-num text-xs font-bold text-[var(--sf-bio-text)] shrink-0">
                {totalSkillRanks} Total Skill Levels
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {UPGRADE_NODES.map((node) => {
                const rank = getUpgradeRank(save, node.id);
                const nextCost = getUpgradeRankCost(node, rank);
                const canBuy = canEffectivePurchaseUpgrade(
                  save,
                  node.id,
                  adminMode
                );
                const totalBonus = formatUpgradeBonusValue(node, rank);
                const nextDelta = formatUpgradeNextIncrementValue(node, rank);
                const isSoftCapped = rank >= SOFT_CAP_LEVEL;

                const branchLabel =
                  node.branch === 'economy'
                    ? 'Economy'
                    : node.branch === 'defense'
                      ? 'Defense'
                      : 'Logistics';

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
                        onMarkNotificationSeen?.(
                          'armory',
                          'skill_unlock:first_biomass'
                        );
                      }
                    }}
                    onClick={() => {
                      if (skillsUnseen) {
                        onMarkNotificationSeen?.(
                          'armory',
                          'skill_unlock:first_biomass'
                        );
                      }
                    }}
                    className={`flex flex-col justify-between gap-3 p-4 rounded-xl bg-[var(--sf-surface-2)] border transition-colors ${
                      skillsUnseen
                        ? 'border-[var(--sf-accent)] cursor-pointer'
                        : 'border-[var(--sf-border-strong)]'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] font-mono-num text-[10px] font-bold uppercase tracking-wider text-[var(--sf-text-muted)]">
                              {branchLabel}
                            </span>
                            {skillsUnseen && (
                              <NewItemPill label="Biomass Ready" />
                            )}
                            {isSoftCapped && (
                              <span
                                data-testid={`skill-softcap-badge-${node.id}`}
                                className="px-2 py-0.5 rounded bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] font-mono-num text-[10px] font-bold uppercase text-[var(--sf-warning-text)]"
                              >
                                Soft-Cap Lv {SOFT_CAP_LEVEL}+
                              </span>
                            )}
                          </div>
                          <h3 className="font-display text-lg font-bold text-[var(--sf-text)] mt-1 leading-tight">
                            {node.name}
                          </h3>
                        </div>

                        <span
                          data-testid={`skill-rank-badge-${node.id}`}
                          className="px-2.5 py-1 rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] font-mono-num text-xs font-extrabold text-[var(--sf-text)] shrink-0"
                        >
                          Lv {rank}
                        </span>
                      </div>

                      <p className="text-xs text-[var(--sf-text-secondary)] leading-relaxed">
                        {node.summary}
                      </p>

                      {/* Prominent Total + Next Increment Readout */}
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <div className="px-2.5 py-2 rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)]">
                          <div className="text-[10px] font-mono-num uppercase tracking-wider text-[var(--sf-text-muted)]">
                            Current Total
                          </div>
                          <div
                            data-testid={`skill-total-${node.id}`}
                            className="font-mono-num text-sm font-extrabold text-[var(--sf-text)] mt-0.5"
                          >
                            {totalBonus}{' '}
                            <span className="text-[11px] font-semibold text-[var(--sf-text-secondary)]">
                              {node.statLabel}
                            </span>
                          </div>
                        </div>
                        <div className="px-2.5 py-2 rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)]">
                          <div className="text-[10px] font-mono-num uppercase tracking-wider text-[var(--sf-text-muted)]">
                            Next Level (Lv {rank + 1})
                          </div>
                          <div
                            data-testid={`skill-next-${node.id}`}
                            className="font-mono-num text-sm font-extrabold text-[var(--sf-bio-text)] mt-0.5"
                          >
                            {nextDelta}
                          </div>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid={`buy-skill-${node.id}`}
                      disabled={!canBuy}
                      onClick={() => onBuyUpgrade(node.id)}
                      aria-label={`Upgrade ${node.name} to level ${rank + 1}`}
                      className={`w-full flex items-center justify-center gap-2 px-4 min-h-[48px] rounded-xl font-mono-num text-xs font-extrabold transition-colors ${
                        canBuy
                          ? adminMode
                            ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white'
                            : 'bg-[var(--sf-bio-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-bio-border)] text-[var(--sf-bio-text)]'
                          : 'bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-dim)] cursor-not-allowed'
                      }`}
                    >
                      <ArrowUp className="w-4 h-4 shrink-0" />
                      {adminMode ? (
                        <span>Upgrade to Lv {rank + 1} (Admin Free)</span>
                      ) : (
                        <>
                          <span>Upgrade to Lv {rank + 1}</span>
                          <span aria-hidden="true">·</span>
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

        {/* 3. COMMANDER (Coming Soon) */}
        {/* 2b. BLACK MARKET: 100% Biomass 5-Tier Supply Crates, Relics & Cosmetics */}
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

        {subTab === 'commander' && (
          <div data-testid="armory-commander-panel" className="space-y-4">
            <div className="rounded-xl border border-dashed border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Radio className="w-5 h-5 text-[var(--sf-accent-text)] shrink-0" />
                  <h3 className="font-display text-lg font-bold uppercase tracking-wide text-[var(--sf-text)]">
                    Commander Call-Ins
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] font-mono-num text-[11px] font-extrabold uppercase text-[var(--sf-accent-text)]">
                  Coming Soon
                </span>
              </div>

              <p className="text-[13px] text-[var(--sf-text-secondary)] leading-relaxed">
                Equip up to two active field support abilities before deploying.
                Unlock and upgrade call-ins with Biomass to gain tactical
                counter-play against boss abilities and sudden lane collapses.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {COMMANDER_CALLINS.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-display text-base font-bold text-[var(--sf-text)]">
                          {item.name}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--sf-text-secondary)] leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-[var(--sf-border)] flex items-center justify-between text-[11px] font-mono-num text-[var(--sf-text-muted)]">
                      <span>{item.cooldown}</span>
                      <span className="uppercase font-bold">Planned</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 5. FIELD OPS (Coming Soon) */}
        {subTab === 'field-ops' && (
          <div data-testid="armory-field-ops-panel" className="space-y-4">
            <div className="rounded-xl border border-dashed border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Flame className="w-5 h-5 text-[var(--sf-warning-text)] shrink-0" />
                  <h3 className="font-display text-lg font-bold uppercase tracking-wide text-[var(--sf-text)]">
                    Field Ops Mutators
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] font-mono-num text-[11px] font-extrabold uppercase text-[var(--sf-warning-text)]">
                  Coming Soon
                </span>
              </div>

              <p className="text-[13px] text-[var(--sf-text-secondary)] leading-relaxed">
                Toggle optional mission modifiers prior to deployment to push
                your build to the limit in exchange for multiplied Biomass and
                Star rewards.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {FIELD_OPS_MUTATORS.map((mut) => (
                  <div
                    key={mut.id}
                    className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-display text-base font-bold text-[var(--sf-text)]">
                          {mut.name}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-[var(--sf-bio-soft)] border border-[var(--sf-bio-border)] font-mono-num text-[10px] font-bold text-[var(--sf-bio-text)] shrink-0">
                          {mut.payout}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--sf-text-secondary)] leading-relaxed">
                        {mut.desc}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-[var(--sf-border)] flex items-center justify-between text-[11px] font-mono-num text-[var(--sf-text-muted)]">
                      <span>Stackable Mutator</span>
                      <span className="uppercase font-bold">Planned</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 6. MEDALS (Coming Soon) */}
        {subTab === 'medals' && (
          <div data-testid="armory-medals-panel" className="space-y-4">
            <div className="rounded-xl border border-dashed border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-[var(--sf-star-text)] shrink-0" />
                  <h3 className="font-display text-lg font-bold uppercase tracking-wide text-[var(--sf-text)]">
                    Service Medals &amp; Ribbons
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary-border)] font-mono-num text-[11px] font-extrabold uppercase text-[var(--sf-secondary-text)]">
                  Coming Soon
                </span>
              </div>

              <p className="text-[13px] text-[var(--sf-text-secondary)] leading-relaxed">
                Track permanent military commendations earned from combined-arms
                combo streaks, precision clears, and endless survival milestones.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {MEDAL_RIBBONS.map((medal) => (
                  <div
                    key={medal.id}
                    className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-3.5 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-display text-base font-bold text-[var(--sf-text)]">
                          {medal.name}
                        </span>
                        <Lock className="w-3.5 h-3.5 text-[var(--sf-text-dim)] shrink-0" />
                      </div>
                      <p className="text-xs text-[var(--sf-text-secondary)] leading-relaxed">
                        {medal.criteria}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-[var(--sf-border)] text-[11px] font-mono-num text-[var(--sf-star-text)] font-semibold">
                      {medal.reward}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--sf-backdrop)]/80 backdrop-blur-[2px]"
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
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--sf-bio-soft)] border border-[var(--sf-bio-border)] shrink-0">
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
