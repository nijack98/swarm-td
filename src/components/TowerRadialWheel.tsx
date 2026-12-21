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
import { TOWER_BY_ID } from '../config/towers';
import { InspectedTowerInfo, TargetPriority } from '../config/types';
import { computeRadialWheelCenter } from '../engine/towerAiming';
import { TowerGlyph } from './TowerGlyph';

interface TowerRadialWheelProps {
  inspected: InspectedTowerInfo;
  cash: number;
  containerWidth: number;
  containerHeight: number;
  onOpenUpgrades: () => void;
  onCyclePriority: () => void;
  onBeginMortarRetarget: () => void;
  onConfirmMortarRetarget: () => void;
  onCancelMortarRetarget: () => void;
  onSell: () => void;
  onClose: () => void;
}

const PRIORITY_LABEL: Record<TargetPriority, string> = {
  first: 'First',
  closest: 'Closest',
  strongest: 'Strongest',
  densest: 'Densest',
};

/**
 * Compact 3-button Radial Wheel anchored around the inspected tower on canvas:
 * - Upgrades (opens Paused Upgrade & Info Sheet with 4 independent tracks)
 * - Priority / Retarget (Mortar) / Aim Locked (Railgun) / Static (Barricade)
 * - Sell (~70% refund across all invested tracks)
 *
 * Also hosts the unified Mortar Retarget action bar with `minRange` dead-zone
 * validation and above-bar warning banner (`pointer-events-none`).
 */
export const TowerRadialWheel: React.FC<TowerRadialWheelProps> = ({
  inspected,
  cash,
  containerWidth,
  containerHeight,
  onOpenUpgrades,
  onCyclePriority,
  onBeginMortarRetarget,
  onConfirmMortarRetarget,
  onCancelMortarRetarget,
  onSell,
  onClose,
}) => {
  const def = TOWER_BY_ID[inspected.towerId];
  if (!def) return null;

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
            className="pointer-events-none flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#2b1015]/95 border border-red-500/85 text-red-100 text-xs sm:text-sm font-bold shadow-2xl max-w-full text-center leading-snug"
          >
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span className="break-words">{activeWarning}</span>
          </div>
        )}

        <div
          data-testid="mortar-retarget-banner"
          role="region"
          aria-label="Retargeting Mortar blast zone"
          className="pointer-events-auto flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0e151f]/95 border border-emerald-400/75 shadow-2xl max-w-full"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#152420] border border-emerald-500/45 flex items-center justify-center shrink-0">
              <TowerGlyph archetype={def.archetype} className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-xs sm:text-sm font-bold text-slate-100 leading-none truncate">
                  Retarget Mortar
                </span>
                {inspected.minRange !== null && (
                  <span className="font-mono-num text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-400/45 text-rose-200 shrink-0">
                    MIN {Math.round(inspected.minRange)}u
                  </span>
                )}
              </div>
              <div
                className={`flex items-center gap-1 mt-0.5 text-[10px] sm:text-[11px] font-medium truncate ${
                  canConfirm ? 'text-emerald-300' : 'text-rose-300'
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
              className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#23151b] hover:bg-[#331c25] border border-red-500/40 text-red-300 transition-colors"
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
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'bg-[#17202b] border border-[#253344] text-slate-500 cursor-not-allowed'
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
  const canAffordAnyUpgrade =
    !inspected.isBarricade &&
    inspected.minUpgradeCost !== null &&
    cash >= inspected.minUpgradeCost;

  const upgradeSublabel = inspected.isBarricade
    ? 'Static'
    : inspected.minUpgradeCost === null
      ? 'ALL MAXED'
      : `${inspected.totalUpgradesPurchased}/${inspected.maxUpgradesPossible} · $${inspected.minUpgradeCost}`;

  return (
    <div
      data-testid="tower-radial-wheel"
      role="region"
      aria-label={`Actions for ${def.name}`}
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
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-[116px] h-[116px] rounded-full border border-slate-400/25"
      />

      {/* Compact Tower Identity Tag above center */}
      <div className="pointer-events-auto absolute -translate-x-1/2 -translate-y-[88px] flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0c131d]/95 border border-[#2c3d52] shadow-xl whitespace-nowrap">
        <TowerGlyph archetype={def.archetype} className="w-3.5 h-3.5 shrink-0" />
        <span className="font-display text-[11px] font-extrabold text-slate-100">
          {def.name}
        </span>
        {!inspected.isBarricade && (
          <span className="font-mono-num text-[10px] font-bold text-sky-300">
            {inspected.totalUpgradesPurchased}/{inspected.maxUpgradesPossible}
          </span>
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
          className="ml-0.5 text-slate-400 hover:text-slate-100"
        >
          <X className="w-3 h-3" />
        </button>
      </div>

      {/* Button 1 (Left): Upgrades / Info Sheet */}
      {!inspected.isBarricade && (
        <button
          type="button"
          tabIndex={-1}
          data-testid="radial-upgrades-btn"
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            onOpenUpgrades();
          }}
          aria-label={`Open ${def.name} Upgrade & Info Sheet`}
          className={`pointer-events-auto absolute -translate-x-[108px] -translate-y-1/2 flex flex-col items-center justify-center min-w-[78px] px-2.5 py-1.5 rounded-xl border shadow-2xl transition-transform active:scale-95 ${
            inspected.minUpgradeCost === null
              ? 'bg-[#101c24]/96 border-amber-400/60 text-amber-200 hover:bg-[#172834]'
              : canAffordAnyUpgrade
                ? 'bg-[#0d241c]/96 border-emerald-400/80 text-emerald-200 hover:bg-[#123328]'
                : 'bg-[#0e1621]/96 border-[#2c3d52] text-slate-200 hover:bg-[#172334]'
          }`}
        >
          <ArrowUpCircle
            className={`w-4 h-4 mb-0.5 ${
              inspected.minUpgradeCost === null
                ? 'text-amber-300'
                : canAffordAnyUpgrade
                  ? 'text-emerald-400'
                  : 'text-sky-300'
            }`}
          />
          <span className="text-[11px] font-bold leading-none">Upgrades</span>
          <span className="font-mono-num text-[9px] mt-0.5 opacity-90 whitespace-nowrap">
            {upgradeSublabel}
          </span>
        </button>
      )}

      {/* Button 2 (Right): Mortar Retarget / Railgun Aim Locked / Priority / Barricade Static */}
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
          aria-label="Retarget Mortar blast zone"
          className="pointer-events-auto absolute translate-x-[30px] -translate-y-1/2 flex flex-col items-center justify-center min-w-[78px] px-2.5 py-1.5 rounded-xl bg-[#0f221b]/96 hover:bg-[#163127] border border-emerald-400/75 text-emerald-200 shadow-2xl transition-transform active:scale-95"
        >
          <Crosshair className="w-4 h-4 mb-0.5 text-emerald-400" />
          <span className="text-[11px] font-bold leading-none">Retarget</span>
          <span className="font-mono-num text-[9px] mt-0.5 text-emerald-300/90 whitespace-nowrap">
            ±{inspected.mortarScatterRadius ?? 70}u
          </span>
        </button>
      ) : isRailgun ? (
        <div
          data-testid="radial-aim-locked-btn"
          className="pointer-events-auto absolute translate-x-[30px] -translate-y-1/2 flex flex-col items-center justify-center min-w-[78px] px-2.5 py-1.5 rounded-xl bg-[#13192b]/96 border border-indigo-400/55 text-indigo-200 shadow-2xl select-none"
        >
          <Compass className="w-4 h-4 mb-0.5 text-indigo-300" />
          <span className="text-[11px] font-bold leading-none">Cone Aim</span>
          <span className="font-mono-num text-[9px] mt-0.5 text-indigo-300/85 whitespace-nowrap">
            Locked
          </span>
        </div>
      ) : inspected.isBarricade ? (
        <div
          data-testid="radial-barricade-static-btn"
          className="pointer-events-auto absolute -translate-x-[108px] -translate-y-1/2 flex flex-col items-center justify-center min-w-[78px] px-2.5 py-1.5 rounded-xl bg-[#1d1911]/96 border border-amber-400/45 text-amber-200 shadow-2xl select-none"
        >
          <Shield className="w-4 h-4 mb-0.5 text-amber-400" />
          <span className="text-[11px] font-bold leading-none">Lane Seal</span>
          <span className="font-mono-num text-[9px] mt-0.5 text-amber-300/80 whitespace-nowrap">
            Active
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
          className="pointer-events-auto absolute translate-x-[30px] -translate-y-1/2 flex flex-col items-center justify-center min-w-[78px] px-2.5 py-1.5 rounded-xl bg-[#111c2b]/96 hover:bg-[#19293e] border border-sky-400/60 text-sky-200 shadow-2xl transition-transform active:scale-95"
        >
          <Crosshair className="w-4 h-4 mb-0.5 text-sky-300" />
          <span className="text-[11px] font-bold leading-none">Priority</span>
          <span className="font-mono-num text-[9px] mt-0.5 text-sky-300/90 whitespace-nowrap">
            {PRIORITY_LABEL[inspected.targetPriority]}
          </span>
        </button>
      )}

      {/* Button 3 (Bottom): Sell (~70% refund across all invested tracks) */}
      <button
        type="button"
        tabIndex={-1}
        data-testid="radial-sell-btn"
        onClick={(e) => {
          e.stopPropagation();
          e.currentTarget.blur();
          onSell();
        }}
        aria-label={`Sell ${def.name} for +$${inspected.sellRefund}`}
        className="pointer-events-auto absolute -translate-x-1/2 translate-y-[42px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#271319]/96 hover:bg-[#381b23] border border-rose-500/65 text-rose-100 shadow-2xl transition-transform active:scale-95 whitespace-nowrap"
      >
        <Trash2 className="w-3.5 h-3.5 text-rose-400 shrink-0" />
        <span className="text-[11px] font-bold">Sell</span>
        <span className="font-mono-num text-[11px] font-bold text-rose-300">
          +${inspected.sellRefund}
        </span>
      </button>
    </div>
  );
};
