import React, { useEffect, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  Flame,
  Gauge,
  GitBranch,
  Lock,
  Sparkles,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import {
  BARRICADE_BRANCHES,
  BARRICADE_BRANCH_BY_ID,
  MAX_BARRICADE_TIER,
  formatBarricadeSummaryLine,
  getNextBarricadeUpgradeCost,
  isTrapBranchUnlocked,
} from '../config/barricades';
import {
  formatBlastLabel,
  formatDistanceTiles,
  formatScatterLabel,
} from '../config/units';
import { TOWER_BY_ID } from '../config/towers';
import {
  BarricadeBranchId,
  InspectedTowerInfo,
  PlayerModifiers,
  TargetPriority,
  ThemeId,
  TowerBranchPathDef,
  TowerBranchPathId,
  TowerPathTierMilestone,
  TowerStatTrackDef,
  TowerTrackId,
} from '../config/types';
import {
  MAX_PERK_TRACK_RANK,
  MAX_STAT_TRACK_RANK,
  formatTrackStatValue,
  getActivePathId,
  getNextTrackUpgradeCost,
  isBranchPathLockedOut,
  normalizeTrackRanks,
  resolveTowerCombatStats,
} from '../engine/towerTracks';
import {
  MORTAR_DEFAULT_MIN_RANGE,
  computeMortarDistanceScatterRadius,
} from '../engine/towerAiming';
import { computeTrackPreviewDelta } from '../engine/upgradePreview';
import { TowerPreviewCanvas } from './TowerPreviewCanvas';

function renderMilestoneBadge(milestone: TowerPathTierMilestone) {
  if (milestone === 'late_wave') {
    return (
      <span className="font-mono-num text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] whitespace-nowrap">
        Late Wave
      </span>
    );
  }
  if (milestone === 'endless_apex') {
    return (
      <span className="font-mono-num text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] whitespace-nowrap">
        Endless / Hardcore
      </span>
    );
  }
  return null;
}

interface TowerUpgradeSheetModalProps {
  inspected: InspectedTowerInfo;
  cash: number;
  modifiers: PlayerModifiers;
  themeId?: ThemeId;
  docked?: boolean;
  pcSingleClick?: boolean;
  reaimHotkeyLabel?: string;
  unlockedTrapBranches?: readonly BarricadeBranchId[];
  adminMode?: boolean;
  onUpgradeTrack: (trackId: TowerTrackId) => void;
  onPreviewTrackChange?: (trackId: TowerTrackId | null) => void;
  onActivateBarricadeBlueprint?: () => void;
  onSpecializeBarricade?: (branch: BarricadeBranchId) => void;
  onUpgradeBarricade?: () => void;
  onBuyBarricadeLure?: () => void;
  onCyclePriority?: () => void;
  onBeginMortarRetarget?: () => void;
  onConfirmMortarRetarget?: () => void;
  onCancelMortarRetarget?: () => void;
  onBeginSpotlightReaim?: () => void;
  onConfirmSpotlightReaim?: () => void;
  onCancelSpotlightReaim?: () => void;
  onSetSpotlightAutoTrack?: () => void;
  onInspectTowerById?: (instanceId: number) => void;
  onSell: () => void;
  onClose: () => void;
}

const PRIORITY_TEXT: Record<TargetPriority, string> = {
  first: 'First',
  closest: 'Closest',
  strongest: 'Strongest',
  densest: 'Densest',
  armored: 'Armored',
};

function getTrackMeta(trackId: TowerStatTrackDef['id']) {
  if (trackId === 'damage') {
    return {
      icon: <Swords className="w-3.5 h-3.5 text-[var(--sf-danger-text)] shrink-0" />,
      pipColor: 'bg-[var(--sf-danger-text)]',
      ghostPipColor:
        'bg-[var(--sf-danger-soft)] ring-1 ring-[var(--sf-danger-border)] animate-pulse',
      activeRowBorder:
        'border-[var(--sf-danger-border)] bg-[var(--sf-danger-soft)]',
    };
  }
  if (trackId === 'fireRate') {
    return {
      icon: <Gauge className="w-3.5 h-3.5 text-[var(--sf-success-text)] shrink-0" />,
      pipColor: 'bg-[var(--sf-success-text)]',
      ghostPipColor:
        'bg-[var(--sf-success-soft)] ring-1 ring-[var(--sf-success-border)] animate-pulse',
      activeRowBorder:
        'border-[var(--sf-success-border)] bg-[var(--sf-success-soft)]',
    };
  }
  return {
    icon: <Crosshair className="w-3.5 h-3.5 text-[var(--sf-secondary-text)] shrink-0" />,
    pipColor: 'bg-[var(--sf-secondary-text)]',
    ghostPipColor:
      'bg-[var(--sf-secondary-soft)] ring-1 ring-[var(--sf-secondary-border)] animate-pulse',
    activeRowBorder:
      'border-[var(--sf-secondary-border)] bg-[var(--sf-secondary-soft)]',
  };
}

/**
 * Tower Info & Upgrade Sheet — renders either as:
 * - Paused modal dialog on mobile/compact viewports
 * - Non-pausing docked side panel (`docked`) on desktop viewports
 * Features live DPR-aware mini-canvas turret preview, 2-stage preview->confirm upgrades
 * on mobile (hover preview + single-click instant upgrade on PC), Target Priority /
 * Mortar Retarget / Spotlight Re-aim controls, and 4-branch Trap Blueprints.
 */
export const TowerUpgradeSheetModal: React.FC<TowerUpgradeSheetModalProps> = ({
  inspected,
  cash,
  modifiers,
  themeId,
  docked = false,
  pcSingleClick = false,
  reaimHotkeyLabel,
  unlockedTrapBranches,
  adminMode = false,
  onUpgradeTrack,
  onPreviewTrackChange,
  onActivateBarricadeBlueprint,
  onSpecializeBarricade,
  onUpgradeBarricade,
  onBuyBarricadeLure,
  onCyclePriority,
  onBeginMortarRetarget,
  onConfirmMortarRetarget,
  onCancelMortarRetarget,
  onBeginSpotlightReaim,
  onConfirmSpotlightReaim,
  onCancelSpotlightReaim,
  onSetSpotlightAutoTrack,
  onInspectTowerById,
  onSell,
  onClose,
}) => {
  const [previewTrack, setPreviewTrack] = useState<TowerTrackId | null>(null);
  const [expandedPaths, setExpandedPaths] = useState<{ A: boolean; B: boolean }>({
    A: false,
    B: false,
  });
  const [selectedBranchPreview, setSelectedBranchPreview] =
    useState<BarricadeBranchId | null>(null);
  const [confirmingBarricadeUpgrade, setConfirmingBarricadeUpgrade] = useState(false);
  const [confirmingActivateBlueprint, setConfirmingActivateBlueprint] = useState(false);
  const [confirmingBuyLure, setConfirmingBuyLure] = useState(false);

  const def = TOWER_BY_ID[inspected.towerId];

  useEffect(() => {
    setPreviewTrack(null);
    setExpandedPaths({ A: false, B: false });
    setSelectedBranchPreview(null);
    setConfirmingBarricadeUpgrade(false);
    setConfirmingActivateBlueprint(false);
    setConfirmingBuyLure(false);
  }, [
    inspected.instanceId,
    inspected.barricadeBranch,
    inspected.barricadeTier,
    inspected.barricadeIsBlueprint,
    inspected.barricadeHasLure,
  ]);

  useEffect(() => {
    if (!def || !previewTrack) return;
    const cost = getNextTrackUpgradeCost(
      def,
      normalizeTrackRanks(inspected.trackRanks),
      previewTrack
    );
    if (cost === null) {
      setPreviewTrack(null);
    }
  }, [def, inspected.trackRanks, previewTrack]);

  useEffect(() => {
    onPreviewTrackChange?.(previewTrack);
    return () => {
      onPreviewTrackChange?.(null);
    };
  }, [previewTrack, onPreviewTrackChange]);

  if (!def) return null;

  // Dedicated Invincible Barricade Specialization & Upgrade Sheet
  if (inspected.isBarricade) {
    const activeBranch = inspected.barricadeBranch
      ? BARRICADE_BRANCH_BY_ID[inspected.barricadeBranch]
      : null;
    const nextUpgradeCost = activeBranch
      ? getNextBarricadeUpgradeCost(activeBranch.id, inspected.barricadeTier)
      : null;

    const barricadeInner = (
      <div
        data-testid={docked ? 'docked-barricade-panel' : 'barricade-upgrade-sheet'}
        className={
          docked
            ? 'w-full h-full flex flex-col bg-[var(--sf-surface)] overflow-hidden'
            : 'w-full max-w-lg max-h-[92vh] flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] rounded-2xl shadow-2xl overflow-hidden'
        }
        onClick={(e) => e.stopPropagation()}
      >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 px-4 py-3.5 border-b border-[var(--sf-border)] bg-[var(--sf-surface-2)]">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-lg font-extrabold text-[var(--sf-text)] leading-none">
                  {activeBranch
                    ? activeBranch.name
                    : inspected.barricadeIsBlueprint
                      ? 'Trap Blueprint'
                      : 'Barricade Wall'}
                </h2>
                <span
                  className={`font-mono-num text-[11px] font-bold uppercase px-2 py-0.5 rounded border ${
                    !activeBranch && inspected.barricadeIsBlueprint
                      ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]'
                      : 'bg-[var(--sf-warning-soft)] border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]'
                  }`}
                >
                  {activeBranch
                    ? `Lv ${inspected.barricadeTier}/${MAX_BARRICADE_TIER}`
                    : inspected.barricadeIsBlueprint
                      ? 'Ghost · Open'
                      : 'Invincible'}
                </span>
              </div>
              <p className="text-xs text-[var(--sf-text-secondary)] mt-1.5 leading-snug">
                {formatBarricadeSummaryLine(
                  inspected.barricadeBranch,
                  inspected.barricadeTier,
                  Boolean(inspected.barricadeIsBlueprint)
                )}
              </p>
              <div className="font-mono-num text-xs font-bold text-[var(--sf-star-text)] mt-1">
                Cash ${cash.toLocaleString()}
              </div>
            </div>
            <button
              type="button"
              data-testid="sheet-close-x-btn"
              onClick={onClose}
              aria-label="Close trap blueprint sheet"
              className="w-12 h-12 rounded-lg bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3">
            {!activeBranch ? (
              <>
                {inspected.barricadeIsBlueprint && (() => {
                  const wallCost =
                    inspected.totalInvested > 0
                      ? 0
                      : Math.max(
                          1,
                          Math.round(def.buildCost * (modifiers.barricadeCostMult ?? 1))
                        );
                  const canAffordWall = cash >= wallCost;
                  const wallPriceLabel = wallCost > 0 ? `$${wallCost}` : 'Free';
                  return (
                  <div className="rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-3 space-y-2.5">
                    <div className="text-xs text-[var(--sf-text-secondary)] leading-snug">
                      {inspected.barricadeWouldBlockAllPaths ? (
                        <span className="text-[var(--sf-danger-text)] font-semibold">
                          Sealing this lane would block all routes! Pick Spike/Slime Strip or keep another lane open.
                        </span>
                      ) : (
                        `Build a solid Barricade Wall (${wallPriceLabel}) to seal this lane, or pick a trap branch below.`
                      )}
                    </div>
                    <button
                      type="button"
                      data-testid="barricade-blueprint-activate-btn"
                      disabled={
                        !inspected.barricadeWouldBlockAllPaths &&
                        pcSingleClick &&
                        !canAffordWall
                      }
                      onClick={() => {
                        if (!inspected.barricadeWouldBlockAllPaths && !canAffordWall) return;
                        if (pcSingleClick) {
                          setConfirmingActivateBlueprint(false);
                          onActivateBarricadeBlueprint?.();
                          return;
                        }
                        if (!confirmingActivateBlueprint) {
                          setConfirmingActivateBlueprint(true);
                          return;
                        }
                        setConfirmingActivateBlueprint(false);
                        onActivateBarricadeBlueprint?.();
                      }}
                      className={`w-full min-h-[48px] px-3 py-2 rounded-xl font-display text-sm font-extrabold uppercase tracking-wide border transition-colors ${
                        inspected.barricadeWouldBlockAllPaths
                          ? 'bg-[var(--sf-danger-soft)] border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]'
                          : !canAffordWall
                            ? 'bg-[var(--sf-danger-soft)] border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] opacity-75 cursor-not-allowed'
                            : confirmingActivateBlueprint
                              ? 'bg-[var(--sf-accent)] border-[var(--sf-accent-border)] text-[var(--sf-accent-fg)]'
                              : 'bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]'
                      }`}
                    >
                      {inspected.barricadeWouldBlockAllPaths
                        ? 'Seal Blocked — All Paths Closed'
                        : !canAffordWall
                          ? `Need $${wallCost} for Barricade Wall`
                          : pcSingleClick
                            ? `Build Barricade Wall (Seal Lane) · ${wallPriceLabel}`
                            : confirmingActivateBlueprint
                              ? `Tap Again to Seal Lane · ${wallPriceLabel}`
                              : `Build Barricade Wall (Seal Lane) · ${wallPriceLabel}`}
                    </button>
                  </div>
                  );
                })()}

                <div className="text-xs text-[var(--sf-text-secondary)] leading-relaxed">
                  Choose <strong className="text-[var(--sf-text)]">1 permanent branch</strong> for this Trap Slot.{' '}
                  {pcSingleClick
                    ? 'Hover to preview, click to build immediately.'
                    : 'Tap once to preview, tap again to confirm.'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {BARRICADE_BRANCHES.map((branch) => {
                    const isPreview = selectedBranchPreview === branch.id;
                    const branchUnlocked = isTrapBranchUnlocked(
                      branch.id,
                      unlockedTrapBranches,
                      adminMode
                    );
                    const canAfford = cash >= branch.chooseCost;
                    const blockedBySeal =
                      Boolean(inspected.barricadeIsBlueprint) &&
                      !branch.opensLane &&
                      Boolean(inspected.barricadeWouldBlockAllPaths);
                    return (
                      <button
                        key={branch.id}
                        type="button"
                        data-testid={`barricade-branch-${branch.id}`}
                        disabled={!branchUnlocked || (pcSingleClick && !canAfford && !blockedBySeal)}
                        onMouseEnter={() => {
                          if (pcSingleClick && branchUnlocked) setSelectedBranchPreview(branch.id);
                        }}
                        onMouseLeave={() => {
                          if (pcSingleClick && selectedBranchPreview === branch.id) {
                            setSelectedBranchPreview(null);
                          }
                        }}
                        onClick={() => {
                          if (!branchUnlocked) return;
                          if (pcSingleClick) {
                            if (!canAfford && !blockedBySeal) return;
                            setSelectedBranchPreview(null);
                            onSpecializeBarricade?.(branch.id);
                            return;
                          }
                          if (!isPreview) {
                            setSelectedBranchPreview(branch.id);
                            return;
                          }
                          if (!canAfford && !blockedBySeal) return;
                          onSpecializeBarricade?.(branch.id);
                        }}
                        className={`text-left p-3 rounded-xl border transition-all min-h-[112px] flex flex-col justify-between gap-2 ${
                          !branchUnlocked
                            ? 'bg-[var(--sf-surface-2)]/70 border-[var(--sf-border)] opacity-75 cursor-not-allowed'
                            : blockedBySeal
                              ? 'bg-[var(--sf-danger-soft)] border-[var(--sf-danger-border)]'
                              : isPreview
                                ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)] ring-2 ring-[var(--sf-accent-border)]'
                                : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)]'
                        } ${branchUnlocked && pcSingleClick && !canAfford && !blockedBySeal ? 'opacity-65 cursor-not-allowed' : ''}`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-extrabold text-[var(--sf-text)]">
                              {branch.letter} · {branch.name}
                            </span>
                            <span
                              className={`font-mono-num text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border ${
                                !branchUnlocked
                                  ? 'bg-[var(--sf-surface-3)] border-[var(--sf-star-border)] text-[var(--sf-star-text)]'
                                  : blockedBySeal
                                    ? 'bg-[var(--sf-danger-soft)] border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]'
                                    : branch.opensLane
                                      ? 'bg-[var(--sf-warning-soft)] border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]'
                                      : 'bg-[var(--sf-secondary-soft)] border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]'
                              }`}
                            >
                              {!branchUnlocked
                                ? `${branch.starUnlockCost ?? 0}★ Locked`
                                : blockedBySeal
                                  ? 'Seals All'
                                  : branch.opensLane
                                    ? 'Opens Lane'
                                    : 'Seals Lane'}
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-[var(--sf-text-secondary)]">
                            {branch.baseTag}
                          </div>
                          <p className="text-[11px] text-[var(--sf-text-muted)] leading-snug">
                            {branch.description}
                          </p>
                        </div>
                        <div
                          className={`min-h-[36px] px-2.5 py-1.5 rounded-lg font-mono-num text-xs font-extrabold flex items-center justify-center ${
                            !branchUnlocked
                              ? 'bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-star-text)]'
                              : blockedBySeal
                                ? 'bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]'
                                : pcSingleClick
                                  ? canAfford
                                    ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                                    : 'bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]'
                                  : isPreview
                                    ? canAfford
                                      ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                                      : 'bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]'
                                    : canAfford
                                      ? 'bg-[var(--sf-surface-3)] text-[var(--sf-text)] border border-[var(--sf-border-strong)]'
                                      : 'bg-[var(--sf-surface-3)] text-[var(--sf-text-muted)] border border-[var(--sf-border)]'
                          }`}
                        >
                          {!branchUnlocked
                            ? `Unlock in Armoury (${branch.starUnlockCost ?? 0}★)`
                            : blockedBySeal
                              ? 'Blocked · Seals All Paths'
                              : pcSingleClick
                                ? canAfford
                                  ? `Build · $${branch.chooseCost}`
                                  : `Need $${branch.chooseCost}`
                                : isPreview
                                  ? canAfford
                                    ? `Confirm ($${branch.chooseCost})`
                                    : `Need $${branch.chooseCost}`
                                  : `Select · $${branch.chooseCost}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="text-xs text-[var(--sf-text-secondary)] leading-relaxed p-3 rounded-xl bg-[var(--sf-surface-2)] border border-[var(--sf-border)]">
                  {activeBranch.description}
                </div>

                {/* Spotlight controls */}
                {activeBranch.id === 'spotlight' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="sheet-spotlight-priority-btn"
                      onClick={onCyclePriority}
                      className="flex-1 min-h-[48px] px-3 rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] text-xs font-bold"
                    >
                      Priority: {PRIORITY_TEXT[inspected.targetPriority]}
                    </button>
                    <button
                      type="button"
                      data-testid="sheet-spotlight-aim-btn"
                      onClick={onBeginSpotlightReaim}
                      className="inline-flex items-center justify-center gap-1.5 flex-1 min-h-[48px] px-3 rounded-xl bg-[var(--sf-warning-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] text-xs font-bold"
                    >
                      <span>Re-Aim Cone · Free</span>
                      {reaimHotkeyLabel && (
                        <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--sf-surface)] border border-[var(--sf-warning-border)] text-[var(--sf-text)]">
                          {reaimHotkeyLabel}
                        </span>
                      )}
                    </button>
                    {inspected.reaimingSpotlight && (
                      <>
                        <button
                          type="button"
                          data-testid="sheet-spotlight-confirm-aim-btn"
                          onClick={onConfirmSpotlightReaim}
                          className="min-h-[48px] px-3 rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] text-xs font-bold"
                        >
                          Save Aim
                        </button>
                        <button
                          type="button"
                          data-testid="sheet-spotlight-cancel-aim-btn"
                          onClick={onCancelSpotlightReaim}
                          className="min-h-[48px] px-3 rounded-xl bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-xs font-bold"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {!inspected.reaimingSpotlight && inspected.spotlightLockedAngle !== null && (
                      <button
                        type="button"
                        data-testid="sheet-spotlight-auto-btn"
                        onClick={onSetSpotlightAutoTrack}
                        className="min-h-[48px] px-3 rounded-xl bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-xs font-bold"
                      >
                        Auto-Track
                      </button>
                    )}
                  </div>
                )}

                {/* Turret Platform mounted switch */}
                {activeBranch.id === 'turret_platform' && (
                  <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary-border)] text-xs">
                    <span className="text-[var(--sf-text)] font-medium">
                      {inspected.mountedTowerId !== null
                        ? 'A combat turret is perched on this High Ground pad.'
                        : 'Empty High Ground pad — drag any combat turret onto it!'}
                    </span>
                    {inspected.mountedTowerId !== null && (
                      <button
                        type="button"
                        onClick={() => onInspectTowerById?.(inspected.mountedTowerId!)}
                        className="min-h-[48px] px-3 rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)] font-bold shrink-0"
                      >
                        Inspect Turret
                      </button>
                    )}
                  </div>
                )}

                {/* 3 Unique Upgrade Tiers (Lv 2 -> Lv 3 -> Lv 4) */}
                <div className="space-y-2">
                  {activeBranch.upgrades.map((upg) => {
                    const unlocked = inspected.barricadeTier >= upg.tier;
                    const isNext = inspected.barricadeTier + 1 === upg.tier;
                    const canAfford = cash >= upg.cost;
                    return (
                      <div
                        key={upg.tier}
                        className={`p-3 rounded-xl border flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 ${
                          unlocked
                            ? 'bg-[var(--sf-success-soft)] border-[var(--sf-success-border)]'
                            : isNext
                              ? 'bg-[var(--sf-surface-2)] border-[var(--sf-border-strong)]'
                              : 'bg-[var(--sf-surface-2)]/60 border-[var(--sf-border)] opacity-75'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono-num text-[11px] font-bold text-[var(--sf-text-muted)]">
                              LV {upg.tier}
                            </span>
                            <span className="font-display text-sm font-extrabold text-[var(--sf-text)]">
                              {upg.name}
                            </span>
                            <span className="font-mono-num text-[11px] font-bold text-[var(--sf-secondary-text)]">
                              {upg.shortTag}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--sf-text-secondary)] mt-1 leading-snug">
                            {upg.description}
                          </p>
                        </div>
                        {unlocked ? (
                          <span className="min-h-[40px] px-3 rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-success-border)] text-[var(--sf-success-text)] font-mono-num text-xs font-extrabold flex items-center gap-1 shrink-0">
                            <Check className="w-3.5 h-3.5" /> Owned
                          </span>
                        ) : isNext ? (
                          <button
                            type="button"
                            data-testid="barricade-upgrade-next-btn"
                            disabled={pcSingleClick && !canAfford}
                            onClick={() => {
                              if (pcSingleClick) {
                                if (!canAfford) return;
                                setConfirmingBarricadeUpgrade(false);
                                onUpgradeBarricade?.();
                                return;
                              }
                              if (!confirmingBarricadeUpgrade) {
                                setConfirmingBarricadeUpgrade(true);
                                return;
                              }
                              if (!canAfford) return;
                              onUpgradeBarricade?.();
                              setConfirmingBarricadeUpgrade(false);
                            }}
                            className={`min-w-[112px] min-h-[48px] px-3 rounded-lg font-mono-num text-xs font-extrabold flex items-center justify-center gap-1 shrink-0 ${
                              pcSingleClick
                                ? canAfford
                                  ? 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)]'
                                  : 'bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] cursor-not-allowed'
                                : confirmingBarricadeUpgrade
                                  ? canAfford
                                    ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] ring-2 ring-[var(--sf-accent-border)]'
                                    : 'bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] cursor-not-allowed'
                                  : canAfford
                                    ? 'bg-[var(--sf-warning-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]'
                                    : 'bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-muted)]'
                            }`}
                          >
                            {pcSingleClick
                              ? canAfford
                                ? `Upgrade · $${upg.cost}`
                                : `Need $${upg.cost}`
                              : confirmingBarricadeUpgrade
                                ? canAfford
                                  ? `Confirm ($${upg.cost})`
                                  : `Need $${upg.cost}`
                                : `$${upg.cost}`}
                          </button>
                        ) : (
                          <span className="font-mono-num text-xs font-bold text-[var(--sf-text-muted)] px-2.5 shrink-0">
                            ${upg.cost}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
                {nextUpgradeCost === null && (
                  <div className="text-center font-mono-num text-xs font-bold text-[var(--sf-success-text)] pt-1">
                    Specialization Maxed Out (Lv {MAX_BARRICADE_TIER}/{MAX_BARRICADE_TIER})
                  </div>
                )}

                {/* Optional Lure / Bait Upgrade (Spike Strip & Slime Strip) */}
                {activeBranch.lureUpgrade && (() => {
                  const lure = activeBranch.lureUpgrade;
                  const hasLure = Boolean(inspected.barricadeHasLure);
                  const canAffordLure = cash >= lure.cost;
                  return (
                    <div
                      data-testid="barricade-lure-card"
                      className={`p-3 rounded-xl border flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 ${
                        hasLure
                          ? 'bg-[var(--sf-success-soft)] border-[var(--sf-success-border)]'
                          : 'bg-[var(--sf-secondary-soft)] border-[var(--sf-secondary-border)]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono-num text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[var(--sf-surface)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]">
                            Lure
                          </span>
                          <span className="font-display text-sm font-extrabold text-[var(--sf-text)]">
                            {lure.name}
                          </span>
                          <span className="font-mono-num text-[11px] font-bold text-[var(--sf-secondary-text)]">
                            {lure.shortTag}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--sf-text-secondary)] mt-1 leading-snug">
                          {lure.description}
                        </p>
                      </div>
                      {hasLure ? (
                        <span
                          data-testid="barricade-lure-active-badge"
                          className="min-h-[40px] px-3 rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-success-border)] text-[var(--sf-success-text)] font-mono-num text-xs font-extrabold flex items-center gap-1 shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" /> Active
                        </span>
                      ) : (
                        <button
                          type="button"
                          data-testid="barricade-lure-buy-btn"
                          disabled={pcSingleClick && !canAffordLure}
                          onClick={() => {
                            if (pcSingleClick) {
                              if (!canAffordLure) return;
                              setConfirmingBuyLure(false);
                              onBuyBarricadeLure?.();
                              return;
                            }
                            if (!confirmingBuyLure) {
                              setConfirmingBuyLure(true);
                              return;
                            }
                            if (!canAffordLure) return;
                            onBuyBarricadeLure?.();
                            setConfirmingBuyLure(false);
                          }}
                          className={`min-w-[112px] min-h-[48px] px-3 rounded-lg font-mono-num text-xs font-extrabold flex items-center justify-center gap-1 shrink-0 ${
                            pcSingleClick
                              ? canAffordLure
                                ? 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)]'
                                : 'bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] cursor-not-allowed'
                              : confirmingBuyLure
                                ? canAffordLure
                                  ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] ring-2 ring-[var(--sf-accent-border)]'
                                  : 'bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] cursor-not-allowed'
                                : canAffordLure
                                  ? 'bg-[var(--sf-warning-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]'
                                  : 'bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-muted)]'
                          }`}
                        >
                          {pcSingleClick
                            ? canAffordLure
                              ? `Add Lure · $${lure.cost}`
                              : `Need $${lure.cost}`
                            : confirmingBuyLure
                              ? canAffordLure
                                ? `Confirm ($${lure.cost})`
                                : `Need $${lure.cost}`
                              : `$${lure.cost}`}
                        </button>
                      )}
                    </div>
                  );
                })()}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-[var(--sf-border)] bg-[var(--sf-surface-2)]">
            <button
              type="button"
              data-testid="sheet-sell-btn"
              onClick={onSell}
              className="flex items-center gap-1.5 min-h-[48px] px-3.5 py-2 rounded-lg bg-[var(--sf-danger-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] text-xs font-bold"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Sell (+${inspected.sellRefund.toLocaleString()})</span>
            </button>
            <button
              type="button"
              data-testid="sheet-close-btn"
              onClick={onClose}
              className="min-h-[48px] px-4 py-2 rounded-lg bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] font-display text-xs font-extrabold uppercase tracking-wider"
            >
              {docked ? 'Done' : 'Close & Resume'}
            </button>
          </div>
        </div>
    );

    if (docked) {
      return (
        <aside
          data-testid="docked-turret-panel"
          aria-label="Trap Blueprint Inspector Panel"
          className="w-[336px] xl:w-[356px] max-w-[42vw] shrink-0 h-full border-l border-[var(--sf-border-strong)] shadow-xl z-20 overflow-hidden"
        >
          {barricadeInner}
        </aside>
      );
    }

    return (
      <div
        data-testid="upgrade-panel-overlay"
        data-backdrop="none"
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-transparent"
        role="dialog"
        aria-modal="true"
        aria-label="Trap Blueprint Specialization and Upgrade Sheet"
        onClick={onClose}
      >
        {barricadeInner}
      </div>
    );
  }

  if (!def.tracks) return null;

  const ranks = normalizeTrackRanks(inspected.trackRanks);
  const statTracks: TowerStatTrackDef[] = [
    def.tracks.damage,
    def.tracks.fireRate,
    def.tracks.coreStat,
  ];
  const activePathId = getActivePathId(ranks);
  const perkRank = ranks.uniquePerk;
  const branchEntries: Array<{
    pathId: TowerBranchPathId;
    trackId: 'pathA' | 'pathB';
    branch: TowerBranchPathDef;
  }> = [
    { pathId: 'A', trackId: 'pathA', branch: def.tracks.paths.A },
    { pathId: 'B', trackId: 'pathB', branch: def.tracks.paths.B },
  ];

  const baseRange = resolveTowerCombatStats(def, ranks, modifiers).range;
  const activeDelta = previewTrack
    ? computeTrackPreviewDelta(def, ranks, previewTrack, cash, modifiers)
    : null;

  const isMortar = def.archetype === 'mortar';
  const isRailgun = def.archetype === 'railgun';

  const handleTrackPrimaryAction = (
    trackId: TowerTrackId,
    isBlockedOrMaxed: boolean,
    canAfford: boolean
  ) => {
    if (isBlockedOrMaxed) return;
    if (pcSingleClick) {
      if (!canAfford) return;
      onUpgradeTrack(trackId);
      setPreviewTrack(null);
      return;
    }
    if (previewTrack !== trackId) {
      setPreviewTrack(trackId);
      return;
    }
    if (!canAfford) return;
    onUpgradeTrack(trackId);
    setPreviewTrack(null);
  };

  const previewLabel = (() => {
    if (!activeDelta) return null;
    if (
      activeDelta.trackId === 'pathA' ||
      activeDelta.trackId === 'pathB' ||
      activeDelta.trackId === 'uniquePerk'
    ) {
      const pid: TowerBranchPathId =
        activeDelta.trackId === 'pathB'
          ? 'B'
          : activeDelta.trackId === 'pathA'
            ? 'A'
            : activePathId === 'B'
              ? 'B'
              : 'A';
      const bName = def.tracks.paths[pid].name;
      return `Previewing Path ${pid} · ${bName} T${activeDelta.nextRank}/${MAX_PERK_TRACK_RANK}`;
    }
    return `Previewing ${def.tracks[activeDelta.trackId].name} Lv ${activeDelta.nextRank}/${MAX_STAT_TRACK_RANK}`;
  })();

  const combatInner = (
    <div
      data-testid={docked ? 'docked-turret-inner' : 'tower-upgrade-sheet'}
      className={
        docked
          ? 'w-full h-full flex flex-col bg-[var(--sf-surface)] overflow-hidden'
          : 'w-full max-w-lg max-h-[92vh] flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] rounded-2xl shadow-2xl overflow-hidden'
      }
      onClick={(e) => e.stopPropagation()}
    >
        {/* Header with Live Mini-Canvas Turret Preview */}
        <div className="flex items-start justify-between gap-3 px-4 py-3.5 border-b border-[var(--sf-border)] bg-[var(--sf-surface-2)]">
          <div className="flex items-center gap-3.5 min-w-0">
            <TowerPreviewCanvas
              towerId={def.id}
              trackRanks={ranks}
              angle={inspected.angle}
              previewTrack={previewTrack}
              size={docked ? 72 : 84}
              themeId={themeId}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-lg font-extrabold text-[var(--sf-text)] leading-none">
                  {def.name}
                </h2>
                <span
                  data-testid="sheet-upgrades-badge"
                  className="font-mono-num text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]"
                >
                  {inspected.totalUpgradesPurchased}/{inspected.maxUpgradesPossible} UPGRADES
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1.5 text-xs text-[var(--sf-text-muted)] flex-wrap">
                <span>{def.shortRole}</span>
                <span>·</span>
                <span className="font-mono-num text-[var(--sf-text-secondary)]">
                  {def.archetype === 'radar'
                    ? 'Support Aura'
                    : `${inspected.kills.toLocaleString()} kills`}
                </span>
                <span>·</span>
                <span
                  data-testid="sheet-cash-readout"
                  className="font-mono-num font-bold text-[var(--sf-star-text)]"
                >
                  Cash ${cash.toLocaleString()}
                </span>
              </div>

              {/* Active Preview Status Banner */}
              <div
                data-testid="sheet-preview-slot"
                className={`mt-1.5 flex items-center overflow-hidden ${
                  docked ? 'h-[34px] min-h-[34px]' : 'min-h-[20px]'
                }`}
              >
                {activeDelta && previewLabel ? (
                  <div
                    data-testid="sheet-preview-banner"
                    className={`inline-flex items-center gap-1.5 text-[11px] leading-[16px] font-mono-num font-semibold line-clamp-2 ${
                      activeDelta.trackId === 'pathA' ||
                      activeDelta.trackId === 'pathB' ||
                      activeDelta.trackId === 'uniquePerk'
                        ? 'text-[var(--sf-warning-text)]'
                        : 'text-[var(--sf-secondary-text)]'
                    }`}
                  >
                    <Eye className="w-3 h-3 shrink-0" />
                    <span className="line-clamp-2">
                      {previewLabel}
                      {!activeDelta.canAfford
                        ? ' (Need Cash)'
                        : pcSingleClick
                          ? ' — Click to Buy'
                          : ' — Tap Confirm'}
                    </span>
                  </div>
                ) : (
                  <p className="text-[11px] leading-[16px] text-[var(--sf-text-muted)] line-clamp-2">
                    {docked
                      ? pcSingleClick
                        ? 'Hover to preview, click to buy · Shift+Drag to clone.'
                        : 'Live panel · Shift+Drag turret to clone.'
                      : 'Tap any track or specialization path to preview stats & evolution.'}
                  </p>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            data-testid="sheet-close-x-btn"
            onClick={onClose}
            aria-label={docked ? 'Close turret panel' : 'Close upgrade sheet'}
            className="w-12 h-12 rounded-lg bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div
          className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3"
          onClick={() => {
            if (previewTrack) setPreviewTrack(null);
          }}
        >
          <p className="text-xs text-[var(--sf-text-secondary)] leading-relaxed">
            {def.description}
          </p>

          {/* Target Priority & Mortar Retarget Controls */}
          {def.archetype !== 'radar' && (
            <div
              className="flex flex-wrap items-center gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              {isMortar ? (
                inspected.retargetingMortar ? (
                  <div className="w-full space-y-1.5">
                    {!inspected.retargetValid && inspected.retargetInvalidReason && (
                      <div className="text-[11px] font-bold text-[var(--sf-danger-text)] bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] rounded-lg px-2.5 py-1.5">
                        {inspected.retargetInvalidReason}
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-testid="sheet-mortar-confirm-retarget-btn"
                        disabled={!inspected.retargetValid}
                        onClick={onConfirmMortarRetarget}
                        className={`flex-1 min-h-[48px] px-3 rounded-xl text-xs font-bold ${
                          inspected.retargetValid
                            ? 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)]'
                            : 'bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-dim)] cursor-not-allowed'
                        }`}
                      >
                        Confirm Zone
                      </button>
                      <button
                        type="button"
                        data-testid="sheet-mortar-cancel-retarget-btn"
                        onClick={onCancelMortarRetarget}
                        className="min-h-[48px] px-3 rounded-xl bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-xs font-bold"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="sheet-mortar-retarget-btn"
                    onClick={onBeginMortarRetarget}
                    className="flex items-center justify-center gap-1.5 flex-1 min-h-[48px] px-3 rounded-xl bg-[var(--sf-secondary-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)] text-xs font-bold transition-colors"
                  >
                    <Crosshair className="w-4 h-4 shrink-0" />
                    <span>Re-Aim Target Zone · Free</span>
                    {reaimHotkeyLabel && (
                      <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--sf-surface)] border border-[var(--sf-secondary-border)] text-[var(--sf-text)]">
                        {reaimHotkeyLabel}
                      </span>
                    )}
                  </button>
                )
              ) : (
                onCyclePriority && (
                  <button
                    type="button"
                    data-testid="sheet-priority-btn"
                    onClick={onCyclePriority}
                    aria-label={`Target priority: ${PRIORITY_TEXT[inspected.targetPriority]}. Click to cycle.`}
                    className="flex items-center justify-center gap-1.5 flex-1 min-h-[48px] px-3 rounded-xl bg-[var(--sf-secondary-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)] text-xs font-bold transition-colors"
                  >
                    <Crosshair className="w-4 h-4 shrink-0" />
                    <span>Target Priority: {PRIORITY_TEXT[inspected.targetPriority]}</span>
                  </button>
                )
              )}
            </div>
          )}

          {/* Tactical Telemetry Chips */}
          <div
            data-testid="sheet-telemetry-slot"
            className={`flex flex-wrap items-center content-start gap-1.5 text-[11px] font-mono-num ${
              docked ? 'min-h-[48px]' : 'min-h-[24px]'
            }`}
          >
            {isMortar ? (
              <>
                <span className="inline-flex flex-wrap items-center gap-1 px-2 py-0.5 rounded bg-[var(--sf-success-soft)] border border-[var(--sf-success-border)] text-[var(--sf-success-text)]">
                  <Crosshair className="w-3 h-3 shrink-0" />
                  <span>
                    Scatter {formatScatterLabel(inspected.mortarScatterRadius ?? 70, { signed: true })}
                  </span>
                  {activeDelta?.scatterChanged && (() => {
                    const tx = inspected.retargetingMortar
                      ? inspected.retargetDraftX ?? inspected.mortarTargetX
                      : inspected.mortarTargetX;
                    const ty = inspected.retargetingMortar
                      ? inspected.retargetDraftY ?? inspected.mortarTargetY
                      : inspected.mortarTargetY;
                    const previewDistScatter =
                      tx !== null && ty !== null
                        ? computeMortarDistanceScatterRadius(
                            activeDelta.previewStats.scatterRadius,
                            inspected.worldX,
                            inspected.worldY,
                            tx,
                            ty,
                            inspected.minRange ?? MORTAR_DEFAULT_MIN_RANGE
                          )
                        : Math.round(activeDelta.previewStats.scatterRadius);
                    return (
                      <span className="font-bold text-[var(--sf-warning-text)]">
                        → {formatScatterLabel(previewDistScatter, { signed: true })}
                      </span>
                    );
                  })()}
                  <span>
                    · Splash {formatBlastLabel(inspected.mortarSplashRadius ?? 68)}
                  </span>
                  {activeDelta?.splashExpanded && (
                    <span className="font-bold">
                      → {formatBlastLabel(activeDelta.previewStats.splashRadius)}
                    </span>
                  )}
                </span>
                {inspected.minRange !== null && (
                  <span
                    data-testid="sheet-mortar-min-range"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] font-bold"
                  >
                    Min Range: {formatDistanceTiles(inspected.minRange)}
                  </span>
                )}
              </>
            ) : isRailgun ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]">
                <Crosshair className="w-3 h-3 shrink-0" />
                Locked Cone · {formatDistanceTiles(baseRange)}
                {activeDelta?.rangeExpanded && (
                  <span className="font-bold text-[var(--sf-warning-text)]">
                    → {formatDistanceTiles(activeDelta.previewStats.range)}
                  </span>
                )}
              </span>
            ) : def.archetype === 'flamethrower' && activePathId !== 'B' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]">
                <Flame className="w-3 h-3 shrink-0" />
                Thermal Cone · {formatDistanceTiles(baseRange)}
                {activeDelta?.rangeExpanded && (
                  <span className="font-bold text-[var(--sf-success-text)]">
                    → {formatDistanceTiles(activeDelta.previewStats.range)}
                  </span>
                )}
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${
                  activeDelta?.rangeExpanded
                    ? 'bg-[var(--sf-secondary-soft)] border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)] font-bold'
                    : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
                }`}
              >
                <Crosshair className="w-3 h-3 shrink-0" />
                Range{' '}
                {formatDistanceTiles(
                  activeDelta?.rangeExpanded
                    ? activeDelta.currentStats.range
                    : baseRange
                )}
                {activeDelta?.rangeExpanded && (
                  <span className="text-[var(--sf-success-text)]">
                    → {formatDistanceTiles(activeDelta.previewStats.range)}
                  </span>
                )}
              </span>
            )}

            <span
              data-testid="sheet-invested-readout"
              className="px-2 py-0.5 rounded bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)]"
            >
              Invested: ${inspected.totalInvested.toLocaleString()}
            </span>
          </div>

          {/* Tracks A, B, C — Base Non-Branching 5-Rank Core Stat Rows */}
          <div className="space-y-2">
            {statTracks.map((track) => {
              const rank = ranks[track.id];
              const isMaxed = rank >= MAX_STAT_TRACK_RANK;
              const nextCost = getNextTrackUpgradeCost(def, ranks, track.id);
              const canAfford = nextCost !== null && cash >= nextCost;
              const isPreviewed = previewTrack === track.id;
              const currentLabel = formatTrackStatValue(def, track.id, rank);
              const nextLabel = !isMaxed
                ? formatTrackStatValue(def, track.id, rank + 1)
                : null;
              const meta = getTrackMeta(track.id);

              return (
                <div
                  key={track.id}
                  data-testid={`track-row-${track.id}`}
                  data-previewing={isPreviewed ? 'true' : 'false'}
                  onMouseEnter={() => {
                    if (pcSingleClick && !isMaxed) setPreviewTrack(track.id);
                  }}
                  onMouseLeave={() => {
                    if (pcSingleClick && previewTrack === track.id) setPreviewTrack(null);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isMaxed) return;
                    if (pcSingleClick) {
                      if (canAfford) {
                        onUpgradeTrack(track.id);
                        setPreviewTrack(null);
                      }
                      return;
                    }
                    setPreviewTrack(isPreviewed ? null : track.id);
                  }}
                  className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border transition-colors ${
                    isPreviewed
                      ? meta.activeRowBorder
                      : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)] hover:border-[var(--sf-border-strong)]'
                  } ${!isMaxed ? (pcSingleClick && !canAfford ? 'cursor-not-allowed' : 'cursor-pointer') : ''}`}
                >
                  <div className="flex-1 min-w-[160px]">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)] shrink-0">
                          {track.letter}
                        </span>
                        {meta.icon}
                        <span className="font-display text-xs sm:text-sm font-bold text-[var(--sf-text)] truncate">
                          {track.name}
                        </span>
                      </div>
                      <span
                        data-testid={`track-rank-${track.id}`}
                        className="font-mono-num text-[11px] font-bold text-[var(--sf-text-secondary)] whitespace-nowrap shrink-0"
                      >
                        Lv {rank}
                        {isPreviewed && !isMaxed && (
                          <span className="text-[var(--sf-success-text)]">
                            →{rank + 1}
                          </span>
                        )}
                        /{MAX_STAT_TRACK_RANK}
                      </span>
                    </div>

                    {/* 5-Pip Progress Bar */}
                    <div className="grid grid-cols-5 gap-1 mb-1.5">
                      {Array.from({ length: MAX_STAT_TRACK_RANK }).map((_, idx) => {
                        const isOwned = idx < rank;
                        const isGhostNext = isPreviewed && !isMaxed && idx === rank;
                        return (
                          <div
                            key={idx}
                            data-ghost-pip={isGhostNext ? 'true' : undefined}
                            className={`h-1.5 rounded-full transition-all ${
                              isOwned
                                ? meta.pipColor
                                : isGhostNext
                                  ? meta.ghostPipColor
                                  : 'bg-[var(--sf-diagram-track)]'
                            }`}
                          />
                        );
                      })}
                    </div>

                    {/* Current -> Next Stat Readout */}
                    <div
                      data-testid={`track-stat-delta-${track.id}`}
                      className={`font-mono-num text-[11px] leading-[18px] text-[var(--sf-text)] flex items-center content-center gap-1 flex-wrap ${
                        docked ? 'min-h-[34px]' : 'min-h-[22px]'
                      }`}
                    >
                      <span
                        className={`font-semibold transition-colors ${
                          isPreviewed ? 'text-[var(--sf-text-muted)]' : ''
                        }`}
                      >
                        {currentLabel}
                      </span>
                      {nextLabel ? (
                        <>
                          <span className="text-[var(--sf-text-dim)]">→</span>
                          <span
                            className={`font-bold px-1.5 py-0.5 rounded border transition-colors ${
                              isPreviewed
                                ? 'text-[var(--sf-success-text)] bg-[var(--sf-success-soft)] border-[var(--sf-success-border)]'
                                : 'text-[var(--sf-success-text)] border-transparent'
                            }`}
                          >
                            {nextLabel}
                          </span>
                        </>
                      ) : (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border border-transparent text-[var(--sf-warning-text)]">
                          MAXED
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Mobile 2-Stage (Preview -> Confirm) / PC Single-Click Action Controls */}
                  <div
                    className="flex items-center gap-1.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!pcSingleClick && isPreviewed && !isMaxed && (
                      <button
                        type="button"
                        data-testid={`cancel-preview-${track.id}-btn`}
                        onClick={() => setPreviewTrack(null)}
                        aria-label={`Cancel ${track.name} preview`}
                        className="w-11 min-h-[48px] rounded-lg bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] flex items-center justify-center"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid={`upgrade-track-${track.id}-btn`}
                      disabled={isMaxed || (pcSingleClick ? !canAfford : isPreviewed && !canAfford)}
                      onClick={() =>
                        handleTrackPrimaryAction(track.id, isMaxed, canAfford)
                      }
                      aria-label={
                        isMaxed
                          ? `${track.name} maxed`
                          : pcSingleClick
                            ? canAfford
                              ? `Upgrade ${track.name} for $${nextCost}`
                              : `Insufficient cash for ${track.name} ($${nextCost})`
                            : isPreviewed
                              ? canAfford
                                ? `Confirm upgrade ${track.name} for $${nextCost}`
                                : `Insufficient cash for ${track.name} ($${nextCost})`
                              : `Preview ${track.name} level ${rank + 1} for $${nextCost}`
                      }
                      className={`min-w-[104px] min-h-[48px] px-3 rounded-lg font-mono-num text-xs font-extrabold flex items-center justify-center gap-1 transition-colors ${
                        isMaxed
                          ? 'bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-warning-text)] cursor-default'
                          : pcSingleClick
                            ? canAfford
                              ? 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] active:scale-[0.98] text-[var(--sf-accent-fg)]'
                              : 'bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] cursor-not-allowed'
                            : isPreviewed
                              ? canAfford
                                ? 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] active:scale-[0.98] text-[var(--sf-accent-fg)] ring-2 ring-[var(--sf-accent-border)]'
                                : 'bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] cursor-not-allowed'
                              : canAfford
                                ? 'bg-[var(--sf-success-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-success-border)] text-[var(--sf-success-text)]'
                                : 'bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text-muted)]'
                      }`}
                    >
                      {isMaxed ? (
                        <span>MAX</span>
                      ) : !pcSingleClick && isPreviewed ? (
                        <>
                          {canAfford && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
                          <span>Confirm (${nextCost?.toLocaleString()})</span>
                        </>
                      ) : (
                        <>
                          <ArrowUp className="w-3.5 h-3.5 stroke-[2.4]" />
                          <span>${nextCost?.toLocaleString()}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Dual Mutually Exclusive 5-Tier Specialization Paths (Path A vs Path B) */}
          <div
            data-testid="specialization-paths-section"
            className="pt-1 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap px-0.5">
              <div className="flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5 text-[var(--sf-accent-text)] shrink-0" />
                <span className="font-display text-xs font-extrabold uppercase tracking-wider text-[var(--sf-text)]">
                  Weapon Specialization
                </span>
              </div>
              <span className="font-mono-num text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[var(--sf-text-muted)]">
                {activePathId === 'none'
                  ? 'Choose Path A or B · T1 Locks Other'
                  : `Path ${activePathId} Active · T${perkRank}/${MAX_PERK_TRACK_RANK}`}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {branchEntries.map(({ pathId, trackId, branch }) => {
                const isCommittedHere = activePathId === pathId;
                const isLockedOut = isBranchPathLockedOut(ranks, pathId);
                const pathRank = isCommittedHere ? perkRank : 0;
                const isPathMaxed = isCommittedHere && pathRank >= MAX_PERK_TRACK_RANK;
                const activeTier =
                  isCommittedHere && pathRank > 0
                    ? branch.tiers[pathRank - 1]
                    : null;
                const nextTier =
                  !isLockedOut && pathRank < MAX_PERK_TRACK_RANK
                    ? branch.tiers[pathRank]
                    : null;
                const nextCost = getNextTrackUpgradeCost(def, ranks, trackId);
                const canAfford = nextCost !== null && cash >= nextCost;
                const isPreviewed = previewTrack === trackId;
                const isExpanded = expandedPaths[pathId];
                const otherPathLabel = pathId === 'A' ? 'Path B' : 'Path A';

                return (
                  <div
                    key={pathId}
                    data-testid={`track-row-${trackId}`}
                    data-locked={isLockedOut ? 'true' : 'false'}
                    data-active-path={isCommittedHere ? 'true' : 'false'}
                    data-previewing={isPreviewed ? 'true' : 'false'}
                    onMouseEnter={() => {
                      if (pcSingleClick && !isLockedOut && nextTier) {
                        setPreviewTrack(trackId);
                      }
                    }}
                    onMouseLeave={() => {
                      if (pcSingleClick && previewTrack === trackId) {
                        setPreviewTrack(null);
                      }
                    }}
                    className={`rounded-xl border p-3 transition-colors ${
                      isLockedOut
                        ? 'bg-[var(--sf-surface-2)] border-[var(--sf-border)] opacity-75'
                        : isPreviewed
                          ? 'bg-[var(--sf-warning-soft)] border-[var(--sf-accent)]'
                          : isCommittedHere
                            ? 'bg-[var(--sf-surface-2)] border-[var(--sf-accent-border)]'
                            : 'bg-[var(--sf-surface-2)] border-[var(--sf-border-strong)] hover:border-[var(--sf-accent-border)]'
                    }`}
                  >
                    {/* Path Header: Badge + Name + Role Tag + Tier Count */}
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`font-mono-num text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded border shrink-0 ${
                              isLockedOut
                                ? 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-muted)]'
                                : pathId === 'A'
                                  ? 'bg-[var(--sf-warning-soft)] border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]'
                                  : 'bg-[var(--sf-secondary-soft)] border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]'
                            }`}
                          >
                            Path {pathId}
                          </span>
                          <span className="font-display text-sm font-extrabold text-[var(--sf-text)] leading-tight">
                            {branch.name}
                          </span>
                          <span className="font-mono-num text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-accent-text)]">
                            {branch.roleTag}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--sf-text-secondary)] leading-snug mt-1">
                          {branch.playstyleLine}
                        </p>
                      </div>

                      <span
                        data-testid={`track-rank-${trackId}`}
                        className={`font-mono-num text-[11px] font-bold whitespace-nowrap shrink-0 ${
                          isLockedOut
                            ? 'text-[var(--sf-text-muted)]'
                            : 'text-[var(--sf-warning-text)]'
                        }`}
                      >
                        {isLockedOut ? (
                          <span className="inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            LOCKED
                          </span>
                        ) : (
                          <>
                            T{pathRank}
                            {isPreviewed && nextTier && <span>→T{pathRank + 1}</span>}
                            /{MAX_PERK_TRACK_RANK}
                          </>
                        )}
                      </span>
                    </div>

                    {/* 5-Pip Path Progress Bar */}
                    <div className="grid grid-cols-5 gap-1 my-2">
                      {branch.tiers.map((t, idx) => {
                        const isOwned = isCommittedHere && idx < pathRank;
                        const isGhostNext =
                          !isLockedOut && isPreviewed && Boolean(nextTier) && idx === pathRank;
                        return (
                          <div
                            key={t.rank}
                            data-ghost-pip={isGhostNext ? 'true' : undefined}
                            className={`h-1.5 rounded-full transition-all ${
                              isOwned
                                ? pathId === 'A'
                                  ? 'bg-[var(--sf-warning-text)]'
                                  : 'bg-[var(--sf-secondary-text)]'
                                : isGhostNext
                                  ? 'bg-[var(--sf-accent)] ring-1 ring-[var(--sf-accent-border)] animate-pulse'
                                  : 'bg-[var(--sf-diagram-track)]'
                            }`}
                          />
                        );
                      })}
                    </div>

                    {/* Active Tier + Next Tier or Lock-Out Readout + Buy Action */}
                    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
                      <div className="flex-1 min-w-[155px] space-y-1">
                        {isLockedOut ? (
                          <div
                            data-testid={`path-locked-notice-${pathId}`}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sf-text-muted)]"
                          >
                            <Lock className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              LOCKED — {otherPathLabel} active (sell to rebuild on Path {pathId}).
                            </span>
                          </div>
                        ) : (
                          <>
                            {activeTier && (
                              <div className="text-[11px] text-[var(--sf-text-secondary)] leading-snug">
                                <span className="text-[var(--sf-text-muted)]">Active: </span>
                                <span className="font-bold text-[var(--sf-text)]">
                                  T{activeTier.rank} {activeTier.name}
                                </span>
                                <span className="text-[var(--sf-warning-text)] font-medium">
                                  {' '}
                                  · {activeTier.shortTag}
                                </span>
                              </div>
                            )}

                            {nextTier ? (
                              <div className="text-[11px] text-[var(--sf-text-secondary)] leading-snug">
                                <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                                  <span className="font-bold text-[var(--sf-warning-text)]">
                                    Next T{nextTier.rank}: {nextTier.name}
                                  </span>
                                  <span className="font-mono-num text-[10px] font-semibold text-[var(--sf-accent-text)]">
                                    ({nextTier.shortTag})
                                  </span>
                                  {renderMilestoneBadge(nextTier.milestone)}
                                </div>
                                <p className="text-[11px] text-[var(--sf-text-secondary)]">
                                  {nextTier.description}
                                </p>
                              </div>
                            ) : (
                              <p className="text-[11px] font-semibold text-[var(--sf-warning-text)]">
                                Apex T5 unlocked — full Path {pathId} rig online.
                              </p>
                            )}
                          </>
                        )}
                      </div>

                      {!isLockedOut && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {!pcSingleClick && isPreviewed && nextTier && (
                            <button
                              type="button"
                              data-testid={`cancel-preview-${trackId}-btn`}
                              onClick={() => setPreviewTrack(null)}
                              aria-label={`Cancel Path ${pathId} preview`}
                              className="w-11 min-h-[48px] rounded-lg bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-warning-border)] text-[var(--sf-text)] flex items-center justify-center"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            data-testid={`upgrade-track-${trackId}-btn`}
                            disabled={
                              isPathMaxed ||
                              !nextTier ||
                              (pcSingleClick ? !canAfford : isPreviewed && !canAfford)
                            }
                            onClick={() =>
                              handleTrackPrimaryAction(
                                trackId,
                                isPathMaxed || !nextTier,
                                canAfford
                              )
                            }
                            aria-label={
                              isPathMaxed
                                ? `Path ${pathId} maxed`
                                : pcSingleClick
                                  ? canAfford
                                    ? `Buy Path ${pathId} ${nextTier?.name} for $${nextCost}`
                                    : `Insufficient cash for Path ${pathId} ($${nextCost})`
                                  : isPreviewed
                                    ? canAfford
                                      ? `Confirm Path ${pathId} ${nextTier?.name} for $${nextCost}`
                                      : `Insufficient cash for Path ${pathId} ($${nextCost})`
                                    : `Preview Path ${pathId} ${nextTier?.name} for $${nextCost}`
                            }
                            className={`min-w-[108px] min-h-[48px] px-3 rounded-lg font-mono-num text-xs font-extrabold flex items-center justify-center gap-1 transition-colors ${
                              isPathMaxed
                                ? 'bg-[var(--sf-surface-3)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] cursor-default'
                                : pcSingleClick
                                  ? canAfford
                                    ? 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] active:scale-[0.98] text-[var(--sf-accent-fg)]'
                                    : 'bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] cursor-not-allowed'
                                  : isPreviewed
                                    ? canAfford
                                      ? 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] active:scale-[0.98] text-[var(--sf-accent-fg)] ring-2 ring-[var(--sf-accent-border)]'
                                      : 'bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] cursor-not-allowed'
                                    : canAfford
                                      ? 'bg-[var(--sf-warning-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]'
                                      : 'bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text-muted)]'
                            }`}
                          >
                            {isPathMaxed ? (
                              <span>MAX T5</span>
                            ) : !pcSingleClick && isPreviewed ? (
                              <>
                                {canAfford && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
                                <span>Confirm (${nextCost?.toLocaleString()})</span>
                              </>
                            ) : (
                              <>
                                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                                <span>${nextCost?.toLocaleString()}</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Tappable T1-T5 Upcoming Tiers Preview Drawer (always accessible even when locked!) */}
                    <div className="mt-2 pt-2 border-t border-[var(--sf-border)]">
                      <button
                        type="button"
                        data-testid={`toggle-path-${pathId}-tiers-btn`}
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedPaths((prev) => ({
                            ...prev,
                            [pathId]: !prev[pathId],
                          }))
                        }
                        className="w-full min-h-[48px] px-2.5 rounded-lg bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] flex items-center justify-between gap-2 text-[11px] font-bold text-[var(--sf-text-secondary)] transition-colors"
                      >
                        <span>
                          {isExpanded
                            ? `Hide Path ${pathId} Tiers (T1–T5)`
                            : `Preview All Path ${pathId} Tiers (T1–T5)`}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 shrink-0" />
                        )}
                      </button>

                      {isExpanded && (
                        <div
                          data-testid={`path-${pathId}-tiers-list`}
                          className="mt-2 space-y-1.5"
                        >
                          {branch.tiers.map((tier) => {
                            const owned = isCommittedHere && tier.rank <= pathRank;
                            const isNext =
                              !isLockedOut && tier.rank === pathRank + 1;
                            return (
                              <div
                                key={tier.rank}
                                className={`rounded-lg px-2.5 py-2 border text-[11px] space-y-0.5 ${
                                  owned
                                    ? 'bg-[var(--sf-success-soft)] border-[var(--sf-success-border)]'
                                    : isNext
                                      ? 'bg-[var(--sf-warning-soft)] border-[var(--sf-warning-border)]'
                                      : 'bg-[var(--sf-surface)] border-[var(--sf-border)]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1.5 flex-wrap">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-mono-num font-extrabold text-[var(--sf-text)]">
                                      T{tier.rank} · {tier.name}
                                    </span>
                                    {renderMilestoneBadge(tier.milestone)}
                                  </div>
                                  <span className="font-mono-num font-bold text-[var(--sf-accent-text)]">
                                    {owned ? 'OWNED' : `$${tier.cost.toLocaleString()}`}
                                  </span>
                                </div>
                                <div className="font-mono-num text-[10px] font-semibold text-[var(--sf-secondary-text)]">
                                  {tier.shortTag}
                                </div>
                                <p className="text-[11px] text-[var(--sf-text-secondary)] leading-snug">
                                  {tier.description}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer: ~70% Sell Refund & Close/Resume */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-[var(--sf-border)] bg-[var(--sf-surface-2)]">
          <button
            type="button"
            data-testid="sheet-sell-btn"
            onClick={onSell}
            aria-label={`Sell ${def.name} for +$${inspected.sellRefund}`}
            className="flex items-center gap-1.5 min-h-[48px] px-3.5 py-2 rounded-lg bg-[var(--sf-danger-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] text-xs font-bold transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span>Sell (+${inspected.sellRefund.toLocaleString()})</span>
          </button>

          <button
            type="button"
            data-testid="sheet-close-btn"
            onClick={onClose}
            className="min-h-[48px] px-4 py-2 rounded-lg bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] font-display text-xs font-extrabold uppercase tracking-wider transition-colors"
          >
            {docked ? 'Done' : 'Close & Resume'}
          </button>
        </div>
      </div>
  );

  if (docked) {
    return (
      <aside
        data-testid="docked-turret-panel"
        aria-label={`${def.name} Inspector Panel`}
        className="w-[336px] xl:w-[356px] max-w-[42vw] shrink-0 h-full border-l border-[var(--sf-border-strong)] shadow-xl z-20 overflow-hidden"
      >
        {combatInner}
      </aside>
    );
  }

  return (
    <div
      data-testid="upgrade-panel-overlay"
      data-backdrop="none"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-transparent"
      role="dialog"
      aria-modal="true"
      aria-label={`${def.name} Upgrade and Info Sheet`}
      onClick={onClose}
    >
      {combatInner}
    </div>
  );
};
