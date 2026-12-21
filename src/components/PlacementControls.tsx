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
import { TowerGlyph } from './TowerGlyph';

interface PlacementControlsProps {
  pending: PendingPlacementInfo;
  warningToast?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  onToggleMultiPlace: () => void;
}

/**
 * Non-blocking Drop & Lock + 2-Stage Aim HUD controls shown during
 * PENDING_PLACEMENT (Stage 1 `locked`) and Stage 2 Aim Mode (`aiming` for
 * Railgun cone & Mortar target zone). Warnings render cleanly ABOVE the action
 * bar with `pointer-events-none`.
 */
export const PlacementControls: React.FC<PlacementControlsProps> = ({
  pending,
  warningToast,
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

  const stageInstruction = isAiming
    ? isMortar
      ? 'Drag or tap map to set blast zone'
      : 'Drag or tap map to aim firing cone'
    : pending.multiPlace
      ? def.placementType === 'barricade'
        ? 'Stamp mode: confirm to chain #'
        : 'Stamp mode: confirm to chain'
      : def.placementType === 'barricade'
        ? 'Drag or tap any open # slot'
        : isMortar
          ? 'Step 1/2: Position Mortar · Next: Set Target'
          : isRailgun
            ? 'Step 1/2: Position Railgun · Next: Aim Cone'
            : 'Drag tower 1:1 · drag outside 0.35x';

  const confirmLabel = insufficientFunds
    ? 'No Funds'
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
          className="pointer-events-none flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#2b1015]/95 border border-red-500/85 text-red-100 text-xs sm:text-sm font-bold shadow-2xl max-w-full text-center leading-snug"
        >
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span className="break-words">{activeWarning}</span>
        </div>
      )}

      {/* Interactive Placement Action Bar */}
      <div
        data-testid="placement-controls"
        role="region"
        aria-label={
          isAiming
            ? `Aiming ${def.name}`
            : `Pending placement for ${def.name}`
        }
        className={`pointer-events-auto flex items-center justify-between gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-2 rounded-xl bg-[#0e151f]/95 border shadow-2xl max-w-full ${
          isAiming ? 'border-sky-400/75' : 'border-[#2c3d52]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#15202e] border border-[#2a3b4f] flex items-center justify-center shrink-0">
            <TowerGlyph archetype={def.archetype} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-display text-xs sm:text-sm font-bold text-slate-100 leading-none truncate">
                {def.name}
              </span>
              {isAiming && (
                <span
                  data-testid="placement-stage-badge"
                  className="font-mono-num text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-sky-200 shrink-0"
                >
                  {isMortar ? 'TARGET' : 'AIM 2/2'}
                </span>
              )}
              {isMortar && pending.minRange !== null && (
                <span
                  data-testid="placement-min-range-badge"
                  className="font-mono-num text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-400/45 text-rose-200 shrink-0"
                >
                  MIN {Math.round(pending.minRange)}u
                </span>
              )}
              <span
                className={`font-mono-num text-xs font-bold shrink-0 ${
                  insufficientFunds ? 'text-rose-400' : 'text-amber-400'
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
                      ? 'text-sky-300'
                      : 'text-rose-300'
                    : canConfirm
                      ? 'text-emerald-300'
                      : 'text-slate-400'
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
          {/* Multi-Place ("Stamp Mode") Toggle — hidden during Stage 2 Aiming */}
          {!isAiming && (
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
                  ? 'bg-sky-500/22 hover:bg-sky-500/30 border-sky-400/80 text-sky-200'
                  : 'bg-[#141e2a] hover:bg-[#1c2a3a] border-[#2a3b4f] text-slate-400'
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
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#23151b] hover:bg-[#331c25] border border-red-500/40 text-red-300 transition-colors"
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
                  ? 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                : 'bg-[#17202b] border border-[#253344] text-slate-500 cursor-not-allowed'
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
