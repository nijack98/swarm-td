import React from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  Check,
  Compass,
  Crosshair,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { BARRICADE_BRANCH_BY_ID } from '../config/barricades';
import { TOWER_BY_ID } from '../config/towers';
import { InspectedTowerInfo, TargetPriority } from '../config/types';
import { formatDistanceTiles, formatScatterLabel } from '../config/units';
import { computeRadialWheelCenter } from '../engine/towerAiming';
import { TowerSpriteCanvas } from './TowerSpriteCanvas';

interface TowerRadialWheelProps {
  inspected: InspectedTowerInfo;
  cash: number;
  containerWidth: number;
  containerHeight: number;
  reaimHotkeyLabel?: string;
  onOpenUpgrades: () => void;
  onCyclePriority: () => void;
  onBeginMortarRetarget: () => void;
  onConfirmMortarRetarget: () => void;
  onCancelMortarRetarget: () => void;
  onBeginSpotlightReaim?: () => void;
  onConfirmSpotlightReaim?: () => void;
  onCancelSpotlightReaim?: () => void;
  onSetSpotlightAutoTrack?: () => void;
  onInspectTowerById?: (instanceId: number) => void;
  onSell: () => void;
  onClose: () => void;
}

const PRIORITY_LABEL: Record<TargetPriority, string> = {
  first: 'First',
  closest: 'Closest',
  strongest: 'Strongest',
  densest: 'Densest',
  armored: 'Armored',
};

/**
 * Compact 3-button Radial Wheel anchored around the inspected tower on canvas:
 * - Upgrades / Specialize (opens Paused Upgrade & Info Sheet or Barricade Tree)
 * - Priority / Retarget (Mortar) / Aim Locked (Railgun) / Aura (Radar) / Spotlight / Platform
 * - Sell (~70% refund across all invested tracks)
 *
 * Fully theme-aware across all 5 palettes (including Daylight) and renders the
 * shared TowerSpriteCanvas sprite on its identity chip & retarget bar.
 */
export const TowerRadialWheel: React.FC<TowerRadialWheelProps> = ({
  inspected,
  cash,
  containerWidth,
  containerHeight,
  reaimHotkeyLabel,
  onOpenUpgrades,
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
  const def = TOWER_BY_ID[inspected.towerId];
  if (!def) return null;

  const spriteTier = (inspected.trackRanks?.uniquePerk ?? 0) + 1;
  const spritePathId = inspected.trackRanks?.perkPath ?? 'none';

  // Spotlight Cone Re-Aim Bar (48px+ mobile-first touch targets)
  if (inspected.reaimingSpotlight) {
    return (
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 w-[calc(100%-16px)] max-w-[540px]">
        <div
          data-testid="spotlight-reaim-banner"
          role="region"
          aria-label="Aiming Spotlight cone"
          className="pointer-events-auto flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--sf-surface)] border-2 border-[var(--sf-warning-border)] shadow-2xl max-w-full"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-[var(--sf-text)] leading-none">
                Aim Spotlight Cone
              </div>
              <div className="text-[11px] font-medium text-[var(--sf-text-secondary)] mt-0.5">
                Tap or drag the map to lock cone direction
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="spotlight-auto-btn"
              onClick={(e) => {
                e.stopPropagation();
                onSetSpotlightAutoTrack?.();
              }}
              className="min-h-[48px] px-3 rounded-lg bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-xs font-bold"
            >
              Auto
            </button>
            <button
              type="button"
              data-testid="cancel-spotlight-btn"
              onClick={(e) => {
                e.stopPropagation();
                onCancelSpotlightReaim?.();
              }}
              aria-label="Cancel spotlight aim"
              className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-lg bg-[var(--sf-danger-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]"
            >
              <X className="w-4 h-4" />
            </button>
            <button
              type="button"
              data-testid="confirm-spotlight-btn"
              onClick={(e) => {
                e.stopPropagation();
                onConfirmSpotlightReaim?.();
              }}
              aria-label="Lock spotlight direction"
              className="flex items-center gap-1 min-h-[48px] px-3 rounded-lg bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] text-xs font-extrabold whitespace-nowrap"
            >
              <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
              <span>Lock</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Unified Mortar Retargeting Bar (reuses Stage 2 target-zone Confirm/Cancel UX)
  if (inspected.retargetingMortar) {
    const canConfirm = inspected.retargetValid;
    const activeWarning = !canConfirm
      ? inspected.retargetInvalidReason ?? 'Too close (minimum range)'
      : null;

    return (
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2.5 w-[calc(100%-16px)] max-w-[540px]">
        {activeWarning && (
          <div
            data-testid="retarget-warning-banner"
            role="status"
            aria-live="polite"
            className="pointer-events-none flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[var(--sf-surface)] border-2 border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] text-xs sm:text-sm font-bold shadow-2xl max-w-full text-center leading-snug"
          >
            <AlertTriangle className="w-4 h-4 text-[var(--sf-danger-text)] shrink-0" />
            <span className="break-words">{activeWarning}</span>
          </div>
        )}

        <div
          data-testid="mortar-retarget-banner"
          role="region"
          aria-label="Retargeting Mortar blast zone"
          className="pointer-events-auto flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--sf-surface)]/95 border border-[var(--sf-success-border)] shadow-2xl max-w-full"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--sf-success-soft)] border border-[var(--sf-success-border)] flex items-center justify-center shrink-0">
              <TowerSpriteCanvas
                towerId={def.id}
                tier={spriteTier}
                pathId={spritePathId}
                size={26}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-xs sm:text-sm font-bold text-[var(--sf-text)] leading-none truncate">
                  Retarget Mortar
                </span>
                {inspected.minRange !== null && (
                  <span className="font-mono-num text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] shrink-0">
                    MIN {formatDistanceTiles(inspected.minRange)}
                  </span>
                )}
              </div>
              <div
                className={`flex items-center gap-1 mt-0.5 text-[10px] sm:text-[11px] font-medium truncate ${
                  canConfirm
                    ? 'text-[var(--sf-success-text)]'
                    : 'text-[var(--sf-danger-text)]'
                }`}
              >
                <Crosshair className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  Drag or tap map outside dead-zone, then confirm
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              data-testid="cancel-retarget-btn"
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                onCancelMortarRetarget();
              }}
              aria-label="Cancel Mortar retarget"
              className="w-9 h-9 flex items-center justify-center rounded-lg bg-[var(--sf-danger-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="confirm-retarget-btn"
              disabled={!canConfirm}
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                onConfirmMortarRetarget();
              }}
              aria-label="Confirm Mortar target zone"
              className={`flex items-center gap-1 px-2.5 sm:px-3 h-9 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                canConfirm
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-dim)] cursor-not-allowed'
              }`}
            >
              <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
              <span className="hidden sm:inline">Confirm</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const center = computeRadialWheelCenter(
    inspected.screenX,
    inspected.screenY,
    Math.max(320, containerWidth),
    Math.max(240, containerHeight)
  );

  const isMortar = def.archetype === 'mortar';
  const isRailgun = def.archetype === 'railgun';
  const isRadar = def.archetype === 'radar';
  const bBranchDef =
    inspected.isBarricade && inspected.barricadeBranch
      ? BARRICADE_BRANCH_BY_ID[inspected.barricadeBranch]
      : null;
  const isSpotlight = inspected.isBarricade && inspected.barricadeBranch === 'spotlight';
  const isTurretPlatform =
    inspected.isBarricade && inspected.barricadeBranch === 'turret_platform';

  const canAffordAnyUpgrade =
    inspected.minUpgradeCost !== null && cash >= inspected.minUpgradeCost;

  const upgradeSublabel = inspected.isBarricade
    ? inspected.barricadeBranch === null
      ? `$${inspected.minUpgradeCost ?? 50}+`
      : inspected.minUpgradeCost === null
        ? 'MAXED'
        : `Lv ${inspected.barricadeTier}/${inspected.maxUpgradesPossible} · $${inspected.minUpgradeCost}`
    : inspected.minUpgradeCost === null
      ? 'ALL MAXED'
      : `${inspected.totalUpgradesPurchased}/${inspected.maxUpgradesPossible} · $${inspected.minUpgradeCost}`;

  const identityTitle = bBranchDef ? bBranchDef.name : def.name;

  return (
    <div
      data-testid="tower-radial-wheel"
      role="region"
      aria-label={`Actions for ${identityTitle}`}
      className="pointer-events-none absolute z-30"
      style={{
        left: `${Math.round(center.x)}px`,
        top: `${Math.round(center.y)}px`,
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Subtle connector ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-[116px] h-[116px] rounded-full border border-[var(--sf-border-strong)]/60"
      />

      {/* Compact Tower Identity Tag above center */}
      <div className="pointer-events-auto absolute -translate-x-1/2 -translate-y-[90px] flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--sf-surface)]/95 border border-[var(--sf-border-strong)] shadow-xl whitespace-nowrap">
        <TowerSpriteCanvas
          towerId={def.id}
          tier={spriteTier}
          pathId={spritePathId}
          size={18}
        />
        <span className="font-display text-[11px] font-extrabold text-[var(--sf-text)]">
          {identityTitle}
        </span>
        {inspected.isBarricade && inspected.barricadeBranch !== null && (
          <span className="font-mono-num text-[10px] font-bold text-[var(--sf-secondary-text)]">
            Lv {inspected.barricadeTier}/{inspected.maxUpgradesPossible}
          </span>
        )}
        {!inspected.isBarricade && (
          <span className="font-mono-num text-[10px] font-bold text-[var(--sf-secondary-text)]">
            {inspected.totalUpgradesPurchased}/{inspected.maxUpgradesPossible}
          </span>
        )}
        {!inspected.isBarricade && inspected.mountedOnBarricadeId !== null && (
          <button
            type="button"
            data-testid="radial-switch-platform-btn"
            onClick={(e) => {
              e.stopPropagation();
              onInspectTowerById?.(inspected.mountedOnBarricadeId!);
            }}
            className="ml-0.5 px-1.5 py-0.5 rounded bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)] text-[10px] font-bold"
          >
            Platform
          </button>
        )}
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            onClose();
          }}
          aria-label="Close tower wheel"
          className="ml-0.5 text-[var(--sf-text-muted)] hover:text-[var(--sf-text)]"
        >
          <X className="w-3 h-3" />
        </button>
      </div>

      {/* Button 1 (Left): Upgrades / Specialize */}
      <button
        type="button"
        tabIndex={-1}
        data-testid="radial-upgrades-btn"
        onClick={(e) => {
          e.stopPropagation();
          e.currentTarget.blur();
          onOpenUpgrades();
        }}
        aria-label={`Open ${identityTitle} Upgrade & Info Sheet`}
        className={`pointer-events-auto absolute -translate-x-[112px] -translate-y-1/2 flex flex-col items-center justify-center min-w-[82px] min-h-[48px] px-2.5 py-1.5 rounded-xl border shadow-2xl transition-transform active:scale-95 bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] ${
          inspected.minUpgradeCost === null
            ? 'border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]'
            : canAffordAnyUpgrade
              ? 'border-[var(--sf-success-border)] text-[var(--sf-success-text)]'
              : 'border-[var(--sf-border-strong)] text-[var(--sf-text)]'
        }`}
      >
        <ArrowUpCircle
          className={`w-4 h-4 mb-0.5 ${
            inspected.minUpgradeCost === null
              ? 'text-[var(--sf-warning-text)]'
              : canAffordAnyUpgrade
                ? 'text-[var(--sf-success-text)]'
                : 'text-[var(--sf-secondary-text)]'
          }`}
        />
        <span className="text-[11px] font-bold leading-none">
          {inspected.isBarricade && inspected.barricadeBranch === null
            ? 'Specialize'
            : 'Upgrades'}
        </span>
        <span className="font-mono-num text-[9px] mt-0.5 opacity-90 whitespace-nowrap">
          {upgradeSublabel}
        </span>
      </button>

      {/* Button 2 (Right): Mortar Retarget / Railgun Aim Locked / Radar Aura / Spotlight Priority / Platform / Priority */}
      {isMortar ? (
        <button
          type="button"
          tabIndex={-1}
          data-testid="radial-retarget-btn"
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            onBeginMortarRetarget();
          }}
          aria-label="Re-aim Mortar blast zone for free"
          className="pointer-events-auto absolute translate-x-[30px] -translate-y-1/2 flex flex-col items-center justify-center min-w-[82px] min-h-[48px] px-2.5 py-1.5 rounded-xl bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-success-border)] text-[var(--sf-success-text)] shadow-2xl transition-transform active:scale-95"
        >
          <Crosshair className="w-4 h-4 mb-0.5 text-[var(--sf-success-text)]" />
          <span className="text-[11px] font-bold leading-none">
            Re-Aim{reaimHotkeyLabel ? ` (${reaimHotkeyLabel})` : ''}
          </span>
          <span className="font-mono-num text-[9px] mt-0.5 opacity-90 whitespace-nowrap">
            Free · {formatScatterLabel(inspected.mortarScatterRadius ?? 70, { signed: true })}
          </span>
        </button>
      ) : isRailgun ? (
        <div
          data-testid="radial-aim-locked-btn"
          className="pointer-events-auto absolute translate-x-[30px] -translate-y-1/2 flex flex-col items-center justify-center min-w-[82px] min-h-[48px] px-2.5 py-1.5 rounded-xl bg-[var(--sf-surface)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)] shadow-2xl select-none"
        >
          <Compass className="w-4 h-4 mb-0.5 text-[var(--sf-secondary-text)]" />
          <span className="text-[11px] font-bold leading-none">Cone Aim</span>
          <span className="font-mono-num text-[9px] mt-0.5 opacity-85 whitespace-nowrap">
            Locked
          </span>
        </div>
      ) : isRadar ? (
        <div
          data-testid="radial-radar-aura-btn"
          className="pointer-events-auto absolute translate-x-[30px] -translate-y-1/2 flex flex-col items-center justify-center min-w-[82px] min-h-[48px] px-2.5 py-1.5 rounded-xl bg-[var(--sf-surface)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)] shadow-2xl select-none"
        >
          <Compass className="w-4 h-4 mb-0.5 text-[var(--sf-secondary-text)]" />
          <span className="text-[11px] font-bold leading-none">Support</span>
          <span className="font-mono-num text-[9px] mt-0.5 opacity-85 whitespace-nowrap">
            Aura Active
          </span>
        </div>
      ) : isSpotlight ? (
        <button
          type="button"
          tabIndex={-1}
          data-testid="radial-priority-btn"
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            onCyclePriority();
          }}
          aria-label={`Cycle spotlight priority (currently ${PRIORITY_LABEL[inspected.targetPriority]})`}
          className="pointer-events-auto absolute translate-x-[30px] -translate-y-1/2 flex flex-col items-center justify-center min-w-[82px] min-h-[48px] px-2.5 py-1.5 rounded-xl bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] shadow-2xl transition-transform active:scale-95"
        >
          <Crosshair className="w-4 h-4 mb-0.5 text-[var(--sf-warning-text)]" />
          <span className="text-[11px] font-bold leading-none">Priority</span>
          <span className="font-mono-num text-[9px] mt-0.5 opacity-90 whitespace-nowrap">
            {PRIORITY_LABEL[inspected.targetPriority]}
          </span>
        </button>
      ) : isTurretPlatform && inspected.mountedTowerId !== null ? (
        <button
          type="button"
          tabIndex={-1}
          data-testid="radial-switch-perched-btn"
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            onInspectTowerById?.(inspected.mountedTowerId!);
          }}
          className="pointer-events-auto absolute translate-x-[30px] -translate-y-1/2 flex flex-col items-center justify-center min-w-[82px] min-h-[48px] px-2.5 py-1.5 rounded-xl bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)] shadow-2xl transition-transform active:scale-95"
        >
          <Crosshair className="w-4 h-4 mb-0.5 text-[var(--sf-secondary-text)]" />
          <span className="text-[11px] font-bold leading-none">Perched</span>
          <span className="font-mono-num text-[9px] mt-0.5 opacity-90 whitespace-nowrap">
            Select
          </span>
        </button>
      ) : inspected.isBarricade ? (
        <div
          data-testid="radial-barricade-static-btn"
          className="pointer-events-auto absolute translate-x-[30px] -translate-y-1/2 flex flex-col items-center justify-center min-w-[82px] min-h-[48px] px-2.5 py-1.5 rounded-xl bg-[var(--sf-surface)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] shadow-2xl select-none"
        >
          <Shield className="w-4 h-4 mb-0.5 text-[var(--sf-warning-text)]" />
          <span className="text-[11px] font-bold leading-none">
            {inspected.barricadeBranch === 'spike_strip'
              ? 'Spike Lane'
              : inspected.barricadeBranch === 'slime_strip'
                ? 'Slime Lane'
                : inspected.barricadeBranch === 'turret_platform'
                  ? 'Platform'
                  : inspected.barricadeIsBlueprint
                    ? 'Ghost'
                    : 'Lane Seal'}
          </span>
          <span className="font-mono-num text-[9px] mt-0.5 opacity-85 whitespace-nowrap">
            {inspected.barricadeBranch === 'turret_platform'
              ? 'Open Pad'
              : inspected.barricadeIsBlueprint && !inspected.barricadeBranch
                ? 'Open Path'
                : 'Invincible'}
          </span>
        </div>
      ) : (
        <button
          type="button"
          tabIndex={-1}
          data-testid="radial-priority-btn"
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            onCyclePriority();
          }}
          aria-label={`Cycle target priority (currently ${PRIORITY_LABEL[inspected.targetPriority]})`}
          className="pointer-events-auto absolute translate-x-[30px] -translate-y-1/2 flex flex-col items-center justify-center min-w-[82px] min-h-[48px] px-2.5 py-1.5 rounded-xl bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)] shadow-2xl transition-transform active:scale-95"
        >
          <Crosshair className="w-4 h-4 mb-0.5 text-[var(--sf-secondary-text)]" />
          <span className="text-[11px] font-bold leading-none">Priority</span>
          <span className="font-mono-num text-[9px] mt-0.5 opacity-90 whitespace-nowrap">
            {PRIORITY_LABEL[inspected.targetPriority]}
          </span>
        </button>
      )}

      {/* Spotlight Quick Aim Cone Button + Sell Button */}
      <div className="pointer-events-auto absolute -translate-x-1/2 translate-y-[42px] flex items-center gap-1.5">
        {isSpotlight && (
          <button
            type="button"
            tabIndex={-1}
            data-testid="radial-aim-cone-btn"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              onBeginSpotlightReaim?.();
            }}
            aria-label="Re-aim Spotlight cone for free"
            className="flex items-center gap-1 min-h-[48px] px-3 rounded-xl bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] shadow-2xl transition-transform active:scale-95 whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span className="text-[11px] font-bold">
              Re-Aim · Free
            </span>
            {reaimHotkeyLabel && (
              <span className="font-mono-num text-[10px] font-bold px-1 py-0.5 rounded bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)]">
                {reaimHotkeyLabel}
              </span>
            )}
          </button>
        )}
        <button
          type="button"
          tabIndex={-1}
          data-testid="radial-sell-btn"
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            onSell();
          }}
          aria-label={`Sell ${identityTitle} for +$${inspected.sellRefund}`}
          className="flex items-center gap-1.5 min-h-[48px] px-3 rounded-xl bg-[var(--sf-surface)] hover:bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] shadow-2xl transition-transform active:scale-95 whitespace-nowrap"
        >
          <Trash2 className="w-3.5 h-3.5 text-[var(--sf-danger-text)] shrink-0" />
          <span className="text-[11px] font-bold">Sell</span>
          <span className="font-mono-num text-[11px] font-bold">
            +${inspected.sellRefund}
          </span>
        </button>
      </div>
    </div>
  );
};
