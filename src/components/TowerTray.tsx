import React, { useRef } from 'react';
import { Lock, Waves } from 'lucide-react';
import { TOWER_DEFS } from '../config/towers';
import {
  applyTrayDragThumbOffset,
  classifyTrayGesture,
} from '../engine/trayGesture';
import { TowerSpriteCanvas } from './TowerSpriteCanvas';

interface TowerTrayProps {
  cash: number;
  unlockedTowers: string[];
  activeTowerId: string | null;
  getEffectiveCost: (towerId: string) => number;
  onBeginDrag: (towerId: string, clientX: number, clientY: number) => void;
  onUpdateDrag: (clientX: number, clientY: number) => void;
  onEndDrag: (clientX: number, clientY: number) => void;
  onQuickSelect: (towerId: string) => void;
  onLockedTap: (towerName: string, starCost: number) => void;
}

/**
 * Bloons-style scrollable Tower Tray.
 * - Portrait: horizontally scrollable strip (`touch-action: pan-x`) along the bottom;
 *   dragging upward (`dy <= -18px`) pulls the ghost tower straight onto the canvas
 *   with a ~45px upward thumb offset before dropping into PENDING_PLACEMENT.
 * - Landscape: vertically scrollable right sidebar (`touch-action: pan-y`);
 *   dragging leftward (`dx <= -18px`) pulls the ghost tower onto the canvas.
 * - Tapping a card cleanly stays supported as an instant tap-to-spawn fallback.
 */
export const TowerTray: React.FC<TowerTrayProps> = ({
  cash,
  unlockedTowers,
  activeTowerId,
  getEffectiveCost,
  onBeginDrag,
  onUpdateDrag,
  onEndDrag,
  onQuickSelect,
  onLockedTap,
}) => {
  const trayRef = useRef<HTMLDivElement | null>(null);

  const handleCardPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    towerId: string,
    unlocked: boolean,
    towerName: string,
    starCost: number
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    if (!unlocked) {
      onLockedTap(towerName, starCost);
      return;
    }

    const buttonEl = e.currentTarget;
    const pointerId = e.pointerId;
    const pointerType = e.pointerType;
    const startX = e.clientX;
    const startY = e.clientY;
    const trayRect = trayRef.current?.getBoundingClientRect();
    const isLandscapeSidebar =
      trayRect !== undefined && trayRect.height > trayRect.width;

    let draggingTower = false;
    let scrolledTray = false;
    let captured = false;

    const cleanup = () => {
      if (captured) {
        try {
          if (buttonEl.hasPointerCapture?.(pointerId)) {
            buttonEl.releasePointerCapture(pointerId);
          }
        } catch {
          // Ignore synthetic pointer events without active capture
        }
        captured = false;
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      if (!draggingTower && !scrolledTray) {
        const decision = classifyTrayGesture({
          dx,
          dy,
          clientX: ev.clientX,
          clientY: ev.clientY,
          isLandscapeSidebar,
          trayRect,
        });

        if (decision === 'undecided') return;

        if (decision === 'scroll') {
          scrolledTray = true;
          return;
        }

        // Pull-out gesture confirmed: spawn ghost onto canvas immediately under finger (with 45px upward thumb offset)
        draggingTower = true;
        try {
          buttonEl.setPointerCapture?.(pointerId);
          captured = true;
        } catch {
          captured = false;
        }
        const ghostY = applyTrayDragThumbOffset(ev.clientY, pointerType);
        onBeginDrag(towerId, ev.clientX, ghostY);
      }

      if (draggingTower) {
        ev.preventDefault();
        const ghostY = applyTrayDragThumbOffset(ev.clientY, pointerType);
        onUpdateDrag(ev.clientX, ghostY);
      }
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanup();
      if (draggingTower) {
        const ghostY = applyTrayDragThumbOffset(ev.clientY, pointerType);
        onEndDrag(ev.clientX, ghostY);
      } else if (!scrolledTray) {
        // Clean tap fallback enters PENDING_PLACEMENT Drop & Lock directly
        onQuickSelect(towerId);
      }
    };

    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanup();
      if (draggingTower) {
        onEndDrag(-1, -1);
      }
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };

  return (
    <aside
      ref={trayRef}
      aria-label="Tower Tray"
      data-testid="tower-tray"
      className="relative z-20 shrink-0 bg-[var(--sf-surface)] border-t border-[var(--sf-border)] [@media(min-aspect-ratio:115/100)]:border-t-0 [@media(min-aspect-ratio:115/100)]:border-l [@media(min-aspect-ratio:115/100)]:w-[92px] sm:[@media(min-aspect-ratio:115/100)]:w-[104px] overflow-x-auto [@media(min-aspect-ratio:115/100)]:overflow-x-hidden [@media(min-aspect-ratio:115/100)]:overflow-y-auto touch-pan-x [@media(min-aspect-ratio:115/100)]:touch-pan-y overscroll-contain select-none"
    >
      <div className="flex flex-row [@media(min-aspect-ratio:115/100)]:flex-col gap-1.5 p-1.5 sm:p-2 w-max [@media(min-aspect-ratio:115/100)]:w-full touch-pan-x [@media(min-aspect-ratio:115/100)]:touch-pan-y">
        {TOWER_DEFS.map((tower) => {
          const unlocked = unlockedTowers.includes(tower.id);
          const cost = getEffectiveCost(tower.id);
          const affordable = cash >= cost;
          const isActive = activeTowerId === tower.id;

          return (
            <button
              key={tower.id}
              type="button"
              tabIndex={-1}
              data-testid={`tray-tower-${tower.id}`}
              onPointerDown={(e) =>
                handleCardPointerDown(
                  e,
                  tower.id,
                  unlocked,
                  unlocked ? tower.name : 'Classified turret',
                  tower.starUnlockCost
                )
              }
              aria-label={
                unlocked
                  ? `Place ${tower.name} ($${cost}${tower.placementType === 'water' ? ', Water only' : tower.placementType === 'barricade' ? ', Barricade slot' : ''})`
                  : `Classified turret locked (${tower.starUnlockCost} Stars in Armory)`
              }
              className={`relative flex flex-col items-center justify-center rounded-lg border px-1.5 py-1.5 w-[68px] [@media(min-aspect-ratio:115/100)]:w-full min-h-[64px] transition-colors shrink-0 touch-pan-x [@media(min-aspect-ratio:115/100)]:touch-pan-y ${
                !unlocked
                  ? 'bg-[var(--sf-surface-2)] border-[var(--sf-border)] opacity-75 cursor-not-allowed'
                  : isActive
                    ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-success-border)] ring-2 ring-[var(--sf-success-border)]'
                    : affordable
                      ? 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] cursor-grab active:cursor-grabbing'
                      : 'bg-[var(--sf-surface-2)] border-[var(--sf-border-strong)] opacity-85 cursor-grab'
              }`}
            >
              {/* Terrain indicator dot */}
              {unlocked && tower.placementType === 'water' && (
                <span
                  title="Water only"
                  className="absolute top-1 right-1 text-[var(--sf-secondary-text)]"
                >
                  <Waves className="w-3 h-3" />
                </span>
              )}
              {unlocked && tower.placementType === 'barricade' && (
                <span
                  title="Barricade slot"
                  className="absolute top-0.5 right-1.5 font-mono-num text-[10px] font-bold text-[var(--sf-accent-text)]"
                >
                  #
                </span>
              )}
              {!unlocked && (
                <span className="absolute top-1 right-1 text-[var(--sf-text-muted)]">
                  <Lock className="w-3 h-3" />
                </span>
              )}

              <TowerSpriteCanvas
                towerId={tower.id}
                tier={1}
                size={30}
                locked={!unlocked}
                className={`mb-0.5 ${!unlocked ? 'opacity-25 blur-[1px]' : ''}`}
              />
              <span className="text-[10px] font-semibold text-[var(--sf-text)] leading-tight truncate max-w-full">
                {unlocked ? tower.name : 'CLASSIFIED'}
              </span>
              <span
                className={`font-mono-num text-[11px] font-bold leading-tight ${
                  !unlocked
                    ? 'text-[var(--sf-text-muted)]'
                    : affordable
                      ? 'text-[var(--sf-accent-text)]'
                      : 'text-[var(--sf-danger-text)]'
                }`}
              >
                {unlocked ? `$${cost}` : `${tower.starUnlockCost}★`}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
};
