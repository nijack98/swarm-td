import React, { useEffect, useState } from 'react';
import {
  ArrowUp,
  Check,
  Crosshair,
  Eye,
  Flame,
  Gauge,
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
import { TOWER_BY_ID } from '../config/towers';
import {
  BarricadeBranchId,
  InspectedTowerInfo,
  PlayerModifiers,
  TargetPriority,
  ThemeId,
  TowerStatTrackDef,
  TowerTrackId,
} from '../config/types';
import {
  MAX_PERK_TRACK_RANK,
  MAX_STAT_TRACK_RANK,
  formatTrackStatValue,
  getNextTrackUpgradeCost,
  normalizeTrackRanks,
  resolveTowerCombatStats,
} from '../engine/towerTracks';
import {
  MORTAR_DEFAULT_MIN_RANGE,
  computeMortarDistanceScatterRadius,
} from '../engine/towerAiming';
import { computeTrackPreviewDelta } from '../engine/upgradePreview';
import { TowerPreviewCanvas } from './TowerPreviewCanvas';

interface TowerUpgradeSheetModalProps {
  inspected: InspectedTowerInfo;
  cash: number;
  modifiers: PlayerModifiers;
  themeId?: ThemeId;
  docked?: boolean;
  pcSingleClick?: boolean;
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
      pipColor: 'bg-rose-500',
      ghostPipColor: 'bg-rose-500/55 ring-1 ring-rose-400 animate-pulse',
      activeRowBorder:
        'border-[var(--sf-danger-border)] bg-[var(--sf-danger-soft)]',
    };
  }
  if (trackId === 'fireRate') {
    return {
      icon: <Gauge className="w-3.5 h-3.5 text-[var(--sf-success-text)] shrink-0" />,
      pipColor: 'bg-emerald-500',
      ghostPipColor: 'bg-emerald-500/55 ring-1 ring-emerald-400 animate-pulse',
      activeRowBorder:
        'border-[var(--sf-success-border)] bg-[var(--sf-success-soft)]',
    };
  }
  return {
    icon: <Crosshair className="w-3.5 h-3.5 text-[var(--sf-secondary-text)] shrink-0" />,
    pipColor: 'bg-sky-500',
    ghostPipColor: 'bg-sky-500/55 ring-1 ring-sky-400 animate-pulse',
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
  const [selectedBranchPreview, setSelectedBranchPreview] =
    useState<BarricadeBranchId | null>(null);
  const [confirmingBarricadeUpgrade, setConfirmingBarricadeUpgrade] = useState(false);
  const [confirmingActivateBlueprint, setConfirmingActivateBlueprint] = useState(false);
  const [confirmingBuyLure, setConfirmingBuyLure] = useState(false);

  const def = TOWER_BY_ID[inspected.towerId];

  useEffect(() => {
    setPreviewTrack(null);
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
                      className="flex-1 min-h-[48px] px-3 rounded-xl bg-[var(--sf-warning-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] text-xs font-bold"
                    >
                      {inspected.spotlightLockedAngle !== null
                        ? 'Re-Aim Cone'
                        : 'Lock Cone Aim'}
                    </button>
                    {inspected.reaimingSpotlight && (
                      <>
                        <button
                          type="button"
                          data-testid="sheet-spotlight-confirm-aim-btn"
                          onClick={onConfirmSpotlightReaim}
                          className="min-h-[48px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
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
  const perkConfig = def.tracks.uniquePerk;
  const perkRank = ranks.uniquePerk;
  const activePerkTier = perkRank > 0 ? perkConfig.tiers[perkRank - 1] : null;
  const nextPerkTier =
    perkRank < MAX_PERK_TRACK_RANK ? perkConfig.tiers[perkRank] : null;
  const perkCost = getNextTrackUpgradeCost(def, ranks, 'uniquePerk');
  const canAffordPerk = perkCost !== null && cash >= perkCost;
  const isPerkPreviewed = previewTrack === 'uniquePerk';

  const baseRange = resolveTowerCombatStats(def, ranks, modifiers).range;
  const activeDelta = previewTrack
    ? computeTrackPreviewDelta(def, ranks, previewTrack, cash, modifiers)
    : null;

  const isMortar = def.archetype === 'mortar';
  const isRailgun = def.archetype === 'railgun';

  const handleTrackPrimaryAction = (
    trackId: TowerTrackId,
    isMaxed: boolean,
    canAfford: boolean
  ) => {
    if (isMaxed) return;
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

              {/* Active Preview Status Banner (fixed 2-line height on docked PC so hover never shifts rows) */}
              <div
                data-testid="sheet-preview-slot"
                className={`mt-1.5 flex items-center overflow-hidden ${
                  docked ? 'h-[34px] min-h-[34px]' : 'min-h-[20px]'
                }`}
              >
                {activeDelta ? (
                  <div
                    data-testid="sheet-preview-banner"
                    className={`inline-flex items-center gap-1.5 text-[11px] leading-[16px] font-mono-num font-semibold line-clamp-2 ${
                      activeDelta.trackId === 'uniquePerk'
                        ? 'text-[var(--sf-warning-text)]'
                        : 'text-[var(--sf-secondary-text)]'
                    }`}
                  >
                    <Eye className="w-3 h-3 shrink-0" />
                    <span className="line-clamp-2">
                      {activeDelta.trackId === 'uniquePerk'
                        ? `Previewing Perk ${activeDelta.nextRank}/${MAX_PERK_TRACK_RANK}`
                        : `Previewing ${
                            def.tracks[activeDelta.trackId].name
                          } Lv ${activeDelta.nextRank}/${MAX_STAT_TRACK_RANK}`}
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
                      : 'Tap any track once to preview stats & visual evolution.'}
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

          {/* Target Priority & Mortar Retarget Controls (shared for Docked PC Panel & Mobile Sheet) */}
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
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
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
                    <span>Retarget Blast Zone</span>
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

          {/* Tactical Telemetry Chips with Live Current -> Previewed Delta (fixed height on docked PC) */}
          <div
            data-testid="sheet-telemetry-slot"
            className={`flex flex-wrap items-center content-start gap-1.5 text-[11px] font-mono-num ${
              docked ? 'h-[48px] min-h-[48px] overflow-hidden' : 'min-h-[24px]'
            }`}
          >
            {isMortar ? (
              <>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--sf-success-soft)] border border-[var(--sf-success-border)] text-[var(--sf-success-text)]">
                  <Crosshair className="w-3 h-3 shrink-0" />
                  Scatter ±{inspected.mortarScatterRadius ?? 70}u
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
                        → ±{previewDistScatter}u
                      </span>
                    );
                  })()}
                  {' · '}Splash {inspected.mortarSplashRadius ?? 68}u
                  {activeDelta?.splashExpanded && (
                    <span className="font-bold">
                      → {Math.round(activeDelta.previewStats.splashRadius)}u
                    </span>
                  )}
                </span>
                {inspected.minRange !== null && (
                  <span
                    data-testid="sheet-mortar-min-range"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] font-bold"
                  >
                    Min Range: {Math.round(inspected.minRange)}u
                  </span>
                )}
              </>
            ) : isRailgun ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]">
                <Crosshair className="w-3 h-3 shrink-0" />
                Locked Cone · {Math.round(baseRange)}u
                {activeDelta?.rangeExpanded && (
                  <span className="font-bold text-[var(--sf-warning-text)]">
                    → {Math.round(activeDelta.previewStats.range)}u
                  </span>
                )}
              </span>
            ) : def.archetype === 'flamethrower' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]">
                <Flame className="w-3 h-3 shrink-0" />
                Thermal Cone · {Math.round(baseRange)}u
                {activeDelta?.rangeExpanded && (
                  <span className="font-bold text-[var(--sf-success-text)]">
                    → {Math.round(activeDelta.previewStats.range)}u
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
                {Math.round(
                  activeDelta?.rangeExpanded
                    ? activeDelta.currentStats.range
                    : baseRange
                )}
                u
                {activeDelta?.rangeExpanded && (
                  <span className="text-[var(--sf-success-text)]">
                    → {Math.round(activeDelta.previewStats.range)}u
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

          {/* Tracks A, B, C — Independent 5-Tier Stat Rows (2-Stage Preview -> Confirm) */}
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

                    {/* 5-Pip Progress Bar with Glowing Ghost Pip Extension when Previewing */}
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

                    {/* Current -> Next Stat Readout (constant box metrics & reserved 2-line height on docked PC) */}
                    <div
                      data-testid={`track-stat-delta-${track.id}`}
                      className={`font-mono-num text-[11px] leading-[18px] text-[var(--sf-text)] flex items-center content-center gap-1 flex-wrap ${
                        docked ? 'min-h-[42px]' : 'min-h-[24px]'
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
                              ? 'bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white'
                              : 'bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] cursor-not-allowed'
                            : isPreviewed
                              ? canAfford
                                ? 'bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white ring-2 ring-emerald-400/70'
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

            {/* Track D — Unique Perk (3 Capped Tiers + Bold Silhouette Evolution) */}
            <div
              data-testid="track-row-uniquePerk"
              data-previewing={isPerkPreviewed ? 'true' : 'false'}
              onMouseEnter={() => {
                if (pcSingleClick && nextPerkTier) setPreviewTrack('uniquePerk');
              }}
              onMouseLeave={() => {
                if (pcSingleClick && previewTrack === 'uniquePerk') setPreviewTrack(null);
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (!nextPerkTier) return;
                if (pcSingleClick) {
                  if (canAffordPerk) {
                    onUpgradeTrack('uniquePerk');
                    setPreviewTrack(null);
                  }
                  return;
                }
                setPreviewTrack(isPerkPreviewed ? null : 'uniquePerk');
              }}
              className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 px-3 py-3 rounded-xl border transition-colors ${
                isPerkPreviewed
                  ? 'bg-[var(--sf-warning-soft)] border-[var(--sf-accent)]'
                  : 'bg-[var(--sf-surface-2)] border-[var(--sf-warning-border)] hover:border-[var(--sf-accent)]'
              } ${nextPerkTier ? (pcSingleClick && !canAffordPerk ? 'cursor-not-allowed' : 'cursor-pointer') : ''}`}
            >
              <div className="flex-1 min-w-[160px]">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] shrink-0">
                      D
                    </span>
                    <Sparkles className="w-3.5 h-3.5 text-[var(--sf-warning-text)] shrink-0" />
                    <span className="font-display text-xs sm:text-sm font-bold text-[var(--sf-text)] truncate">
                      {perkConfig.name}
                    </span>
                  </div>
                  <span
                    data-testid="track-rank-uniquePerk"
                    className="font-mono-num text-[11px] font-bold text-[var(--sf-warning-text)] whitespace-nowrap shrink-0"
                  >
                    {perkRank}
                    {isPerkPreviewed && nextPerkTier && (
                      <span>→{perkRank + 1}</span>
                    )}
                    /{MAX_PERK_TRACK_RANK}
                  </span>
                </div>

                {/* 3-Pip Perk Bar with Glowing Ghost Pip Extension */}
                <div className="grid grid-cols-3 gap-1.5 mb-2">
                  {Array.from({ length: MAX_PERK_TRACK_RANK }).map((_, idx) => {
                    const isOwned = idx < perkRank;
                    const isGhostNext =
                      isPerkPreviewed && Boolean(nextPerkTier) && idx === perkRank;
                    return (
                      <div
                        key={idx}
                        data-ghost-pip={isGhostNext ? 'true' : undefined}
                        className={`h-1.5 rounded-full transition-all ${
                          isOwned
                            ? 'bg-amber-500'
                            : isGhostNext
                              ? 'bg-amber-500/60 ring-1 ring-amber-400 animate-pulse'
                              : 'bg-[var(--sf-diagram-track)]'
                        }`}
                      />
                    );
                  })}
                </div>

                {activePerkTier && (
                  <div className="text-[11px] text-[var(--sf-text-secondary)] leading-snug mb-1">
                    <span className="text-[var(--sf-text-muted)]">Active: </span>
                    <span className="font-bold text-[var(--sf-text)]">
                      {activePerkTier.name}
                    </span>
                    <span className="text-[var(--sf-warning-text)] font-medium">
                      {' '}
                      · {activePerkTier.shortTag}
                    </span>
                  </div>
                )}

                {nextPerkTier ? (
                  <p
                    className={`text-[11px] text-[var(--sf-text-secondary)] leading-[16px] ${
                      docked ? 'min-h-[48px]' : ''
                    }`}
                  >
                    <span className="font-bold text-[var(--sf-warning-text)]">
                      Next ({nextPerkTier.rank}/{MAX_PERK_TRACK_RANK}):{' '}
                      {nextPerkTier.name}
                    </span>{' '}
                    — {nextPerkTier.description}
                  </p>
                ) : (
                  <p
                    className={`text-[11px] font-semibold text-[var(--sf-warning-text)] flex items-center ${
                      docked ? 'min-h-[48px]' : ''
                    }`}
                  >
                    All Unique Perk evolutions unlocked.
                  </p>
                )}
              </div>

              <div
                className="flex items-center gap-1.5 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                {!pcSingleClick && isPerkPreviewed && nextPerkTier && (
                  <button
                    type="button"
                    data-testid="cancel-preview-uniquePerk-btn"
                    onClick={() => setPreviewTrack(null)}
                    aria-label="Cancel Unique Perk preview"
                    className="w-11 min-h-[48px] rounded-lg bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-warning-border)] text-[var(--sf-text)] flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  data-testid="upgrade-track-uniquePerk-btn"
                  disabled={!nextPerkTier || (pcSingleClick ? !canAffordPerk : isPerkPreviewed && !canAffordPerk)}
                  onClick={() =>
                    handleTrackPrimaryAction(
                      'uniquePerk',
                      !nextPerkTier,
                      canAffordPerk
                    )
                  }
                  aria-label={
                    !nextPerkTier
                      ? `${perkConfig.name} maxed`
                      : pcSingleClick
                        ? canAffordPerk
                          ? `Unlock ${nextPerkTier.name} for $${perkCost}`
                          : `Insufficient cash for ${nextPerkTier.name} ($${perkCost})`
                        : isPerkPreviewed
                          ? canAffordPerk
                            ? `Confirm unlock ${nextPerkTier.name} for $${perkCost}`
                            : `Insufficient cash for ${nextPerkTier.name} ($${perkCost})`
                          : `Preview ${nextPerkTier.name} for $${perkCost}`
                  }
                  className={`min-w-[104px] min-h-[48px] px-3 rounded-lg font-mono-num text-xs font-extrabold flex items-center justify-center gap-1 transition-colors ${
                    !nextPerkTier
                      ? 'bg-[var(--sf-surface-3)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] cursor-default'
                      : pcSingleClick
                        ? canAffordPerk
                          ? 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] active:scale-[0.98] text-[var(--sf-accent-fg)]'
                          : 'bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] cursor-not-allowed'
                        : isPerkPreviewed
                          ? canAffordPerk
                            ? 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] active:scale-[0.98] text-[var(--sf-accent-fg)] ring-2 ring-[var(--sf-accent-border)]'
                            : 'bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] cursor-not-allowed'
                          : canAffordPerk
                            ? 'bg-[var(--sf-warning-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]'
                            : 'bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text-muted)]'
                  }`}
                >
                  {!nextPerkTier ? (
                    <span>MAXED</span>
                  ) : !pcSingleClick && isPerkPreviewed ? (
                    <>
                      {canAffordPerk && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
                      <span>Confirm (${perkCost?.toLocaleString()})</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>${perkCost?.toLocaleString()}</span>
                    </>
                  )}
                </button>
              </div>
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
