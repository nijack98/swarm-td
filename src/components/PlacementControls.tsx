import React from 'react';
import {
  AlertTriangle,
  Check,
  Compass,
  CopyPlus,
  Crosshair,
  Move,
  X,
} from 'lucide-react';
import { TOWER_BY_ID } from '../config/towers';
import { PendingPlacementInfo } from '../config/types';
import { formatDistanceTiles } from '../config/units';
import { TowerSpriteCanvas } from './TowerSpriteCanvas';

interface PlacementControlsProps {
  pending: PendingPlacementInfo;
  warningToast?: string | null;
  pcSingleClick?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onToggleMultiPlace: () => void;
}

/**
 * Non-blocking Drop & Lock + 2-Stage Aim HUD controls shown during
 * PENDING_PLACEMENT (Stage 1 `locked`) and Stage 2 Aim Mode (`aiming` for
 * Railgun cone & Mortar target zone). Warnings render cleanly ABOVE the action
 * bar with `pointer-events-none`. Fully theme-aware across all palettes.
 */
export const PlacementControls: React.FC<PlacementControlsProps> = ({
  pending,
  warningToast,
  pcSingleClick = false,
  onConfirm,
  onCancel,
  onToggleMultiPlace,
}) => {
  const def = TOWER_BY_ID[pending.towerId];
  if (!def || (pending.phase !== 'locked' && pending.phase !== 'aiming')) {
    return null;
  }

  const isAiming = pending.phase === 'aiming';
  const isRailgun = def.archetype === 'railgun';
  const isMortar = def.archetype === 'mortar';
  const isTwoStage = isRailgun || isMortar;

  const canConfirm = pending.valid && pending.affordable;
  const insufficientFunds = !pending.affordable;

  const activeWarning =
    warningToast ??
    (!canConfirm
      ? insufficientFunds
        ? `Insufficient Funds ($${pending.cost})`
        : pending.invalidReason ?? 'Invalid placement'
      : null);

  const stageInstruction = pending.isClone
    ? insufficientFunds
      ? `Need $${pending.cost} to clone (all upgrades included)`
      : 'Release or confirm to place identical clone'
    : isAiming
      ? pcSingleClick
        ? isMortar
          ? 'Click map to set blast zone · Right-Click / Esc cancel'
          : 'Click map to lock firing cone · Right-Click / Esc cancel'
        : isMortar
          ? 'Drag or tap map to set blast zone'
          : 'Drag or tap map to aim firing cone'
      : pending.multiPlace
        ? def.placementType === 'barricade'
          ? pcSingleClick
            ? 'Click open # slots to chain · Esc cancel'
            : 'Stamp mode: confirm to chain #'
          : pcSingleClick
            ? 'Click map to chain · Esc cancel'
            : 'Stamp mode: confirm to chain'
        : def.placementType === 'barricade'
          ? pcSingleClick
            ? 'Click an open # slot to place · Esc cancel'
            : 'Drag or tap any open # slot'
          : isMortar
            ? pcSingleClick
              ? 'Click to place Mortar · Next: click target'
              : 'Step 1/2: Position Mortar · Next: Set Target'
            : isRailgun
              ? pcSingleClick
                ? 'Click to place Railgun · Next: click aim'
                : 'Step 1/2: Position Railgun · Next: Aim Cone'
              : pcSingleClick
                ? 'Click map to place · Right-Click / Esc cancel'
                : 'Drag tower 1:1 · drag outside 0.35x';

  const confirmLabel = insufficientFunds
    ? 'No Funds'
    : pending.isClone
      ? 'Place Clone'
      : isAiming
        ? isMortar
          ? 'Lock Target'
          : 'Lock Aim'
        : isTwoStage
          ? 'Next: Aim'
          : 'Confirm';

  return (
    <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2.5 w-[calc(100%-16px)] max-w-[560px]">
      {/* Placement / Minimum-Range Warning Banner — strictly ABOVE action bar & non-interactive */}
      {activeWarning && (
        <div
          data-testid="placement-warning-banner"
          role="status"
          aria-live="polite"
          className="pointer-events-none flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[var(--sf-surface)] border-2 border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] text-xs sm:text-sm font-bold shadow-2xl max-w-full text-center leading-snug"
        >
          <AlertTriangle className="w-4 h-4 text-[var(--sf-danger-text)] shrink-0" />
          <span className="break-words">{activeWarning}</span>
        </div>
      )}

      {/* Interactive Placement Action Bar */}
      <div
        data-testid="placement-controls"
        role="region"
        aria-label={
          pending.isClone
            ? `Cloning ${def.name}`
            : isAiming
              ? `Aiming ${def.name}`
              : `Pending placement for ${def.name}`
        }
        className={`pointer-events-auto flex items-center justify-between gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-2 rounded-xl bg-[var(--sf-surface)]/95 border shadow-2xl max-w-full ${
          isAiming
            ? 'border-[var(--sf-secondary)]'
            : 'border-[var(--sf-border-strong)]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[var(--sf-surface-2)] border border-[var(--sf-border)] flex items-center justify-center shrink-0">
            <TowerSpriteCanvas towerId={def.id} tier={1} size={26} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-display text-xs sm:text-sm font-bold text-[var(--sf-text)] leading-none truncate">
                {def.name}
              </span>
              {pending.isClone && (
                <span
                  data-testid="placement-clone-badge"
                  className="font-mono-num text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[var(--sf-success-soft)] border border-[var(--sf-success-border)] text-[var(--sf-success-text)] shrink-0"
                >
                  CLONE
                </span>
              )}
              {!pending.isClone && pending.multiPlace && (
                <span
                  data-testid="placement-xmulti-badge"
                  className="font-mono-num text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary)] text-[var(--sf-secondary-text)] shrink-0"
                >
                  xMULTI
                </span>
              )}
              {!pending.isClone && isAiming && (
                <span
                  data-testid="placement-stage-badge"
                  className="font-mono-num text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)] shrink-0"
                >
                  {isMortar ? 'TARGET' : 'AIM 2/2'}
                </span>
              )}
              {isMortar && pending.minRange !== null && (
                <span
                  data-testid="placement-min-range-badge"
                  className="font-mono-num text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] shrink-0"
                >
                  MIN {formatDistanceTiles(pending.minRange)}
                </span>
              )}
              <span
                className={`font-mono-num text-xs font-bold shrink-0 ${
                  insufficientFunds
                    ? 'text-[var(--sf-danger-text)]'
                    : 'text-[var(--sf-accent-text)]'
                }`}
              >
                ${pending.cost}
              </span>
            </div>
            <div className="flex items-center gap-1 mt-0.5 text-[10px] sm:text-[11px] leading-tight">
              <span
                className={`flex items-center gap-1 font-medium truncate ${
                  isAiming
                    ? canConfirm
                      ? 'text-[var(--sf-secondary-text)]'
                      : 'text-[var(--sf-danger-text)]'
                    : canConfirm
                      ? 'text-[var(--sf-success-text)]'
                      : 'text-[var(--sf-text-muted)]'
                }`}
              >
                {isAiming ? (
                  isMortar ? (
                    <Crosshair className="w-3 h-3 shrink-0" />
                  ) : (
                    <Compass className="w-3 h-3 shrink-0" />
                  )
                ) : (
                  <Move className="w-3 h-3 shrink-0" />
                )}
                <span className="truncate">{stageInstruction}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Multi-Place ("Stamp Mode") Toggle — hidden during Stage 2 Aiming and Cloning */}
          {!isAiming && !pending.isClone && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="multi-place-toggle"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMultiPlace();
              }}
              aria-label="Toggle Multi-Place stamp mode"
              aria-pressed={pending.multiPlace}
              title="Multi-Place: stay in placement mode after confirming"
              className={`flex items-center gap-1 px-2 h-9 rounded-lg border text-[11px] font-bold transition-colors whitespace-nowrap ${
                pending.multiPlace
                  ? 'bg-[var(--sf-secondary-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-secondary)] text-[var(--sf-secondary-text)]'
                  : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-muted)]'
              }`}
            >
              <CopyPlus className="w-3.5 h-3.5 shrink-0" />
              <span>Multi</span>
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            data-testid="cancel-placement-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onCancel();
            }}
            aria-label="Cancel placement"
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-[var(--sf-danger-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="confirm-placement-btn"
            disabled={!canConfirm}
            onClick={(e) => {
              e.currentTarget.blur();
              onConfirm();
            }}
            aria-label={
              insufficientFunds ? 'Insufficient funds to place' : confirmLabel
            }
            className={`flex items-center gap-1 px-2.5 sm:px-3 h-9 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              canConfirm
                ? isAiming
                  ? 'bg-sky-500 hover:bg-sky-400 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-dim)] cursor-not-allowed'
            }`}
          >
            <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
            <span className="hidden sm:inline">{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
