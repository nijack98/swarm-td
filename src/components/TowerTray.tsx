import React, { useEffect, useRef } from 'react';
import { Lock, Waves } from 'lucide-react';
import { MAX_NUMBER_HOTKEY_SLOTS } from '../config/hotkeys';
import { TOWER_BY_ID, TOWER_DEFS } from '../config/towers';
import {
  applyTrayDragThumbOffset,
  classifyTrayGesture,
} from '../engine/trayGesture';
import { TowerSpriteCanvas } from './TowerSpriteCanvas';

interface TowerTrayProps {
  cash: number;
  unlockedTowers: string[];
  /** Optional ordered turret IDs from the player's 8-slot loadout (omitted during Bootcamp). */
  equippedLoadoutIds?: string[];
  activeTowerId: string | null;
  multiPlaceActive?: boolean;
  getEffectiveCost: (towerId: string) => number;
  onBeginDrag: (towerId: string, clientX: number, clientY: number) => void;
  onUpdateDrag: (clientX: number, clientY: number) => void;
  onEndDrag: (clientX: number, clientY: number, pointerType?: string) => void;
  onCancelDrag?: () => void;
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
  equippedLoadoutIds,
  activeTowerId,
  multiPlaceActive = false,
  getEffectiveCost,
  onBeginDrag,
  onUpdateDrag,
  onEndDrag,
  onCancelDrag,
  onQuickSelect,
  onLockedTap,
}) => {
  const trayTowers = (
    equippedLoadoutIds
      ? equippedLoadoutIds
          .map((id) => TOWER_BY_ID[id])
          .filter((t): t is (typeof TOWER_DEFS)[number] => Boolean(t))
      : TOWER_DEFS
  ).filter((t) => t.placementType !== 'barricade');
  const trayRef = useRef<HTMLDivElement | null>(null);
  const activeCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      activeCleanupRef.current?.();
    };
  }, []);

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

    activeCleanupRef.current?.();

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
      if (activeCleanupRef.current === cleanup) {
        activeCleanupRef.current = null;
      }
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
      window.removeEventListener('blur', onBlurOrAbort);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('pointerdown', onSecondaryPointerDown);
    };

    const abortDrag = () => {
      const wasDragging = draggingTower;
      draggingTower = false;
      cleanup();
      if (wasDragging) {
        if (onCancelDrag) {
          onCancelDrag();
        } else {
          onEndDrag(-1, -1);
        }
      }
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
      const wasDragging = draggingTower;
      const wasScrolling = scrolledTray;
      draggingTower = false;
      cleanup();
      if (wasDragging) {
        const ghostY = applyTrayDragThumbOffset(ev.clientY, pointerType);
        onEndDrag(ev.clientX, ghostY, pointerType);
      } else if (!wasScrolling) {
        // Clean tap fallback enters PENDING_PLACEMENT Drop & Lock directly
        onQuickSelect(towerId);
      }
    };

    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      abortDrag();
    };

    const onBlurOrAbort = () => {
      abortDrag();
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (draggingTower) ev.preventDefault();
        abortDrag();
      }
    };

    const onContextMenu = (ev: MouseEvent) => {
      if (draggingTower) {
        ev.preventDefault();
        abortDrag();
      }
    };

    const onSecondaryPointerDown = (ev: PointerEvent) => {
      if (ev.button === 2 && draggingTower) {
        ev.preventDefault();
        abortDrag();
      }
    };

    activeCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('blur', onBlurOrAbort);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('pointerdown', onSecondaryPointerDown);
  };

  return (
    <aside
      ref={trayRef}
      aria-label="Tower Tray"
      data-testid="tower-tray"
      className="relative z-20 shrink-0 bg-[var(--sf-surface)] border-t border-[var(--sf-border)] [@media(min-aspect-ratio:115/100)]:border-t-0 [@media(min-aspect-ratio:115/100)]:border-l [@media(min-aspect-ratio:115/100)]:w-[92px] sm:[@media(min-aspect-ratio:115/100)]:w-[104px] [@media(min-aspect-ratio:115/100)_and_(max-height:500px)]:w-[76px] [@media(min-aspect-ratio:115/100)]:sf-safe-right-rail overflow-x-auto [@media(min-aspect-ratio:115/100)]:overflow-x-hidden [@media(min-aspect-ratio:115/100)]:overflow-y-auto touch-pan-x [@media(min-aspect-ratio:115/100)]:touch-pan-y overscroll-contain select-none"
    >
      <div className="flex flex-row [@media(min-aspect-ratio:115/100)]:flex-col gap-1.5 [@media(min-aspect-ratio:115/100)_and_(max-height:500px)]:gap-1 p-1.5 sm:p-2 [@media(min-aspect-ratio:115/100)_and_(max-height:500px)]:p-1 w-max [@media(min-aspect-ratio:115/100)]:w-full touch-pan-x [@media(min-aspect-ratio:115/100)]:touch-pan-y">
        {trayTowers.map((tower, idx) => {
          const unlocked = unlockedTowers.includes(tower.id);
          const cost = getEffectiveCost(tower.id);
          const affordable = cash >= cost;
          const isActive = activeTowerId === tower.id;
          const hotkeyNum = idx < MAX_NUMBER_HOTKEY_SLOTS ? idx + 1 : null;

          return (
            <button
              key={tower.id}
              type="button"
              tabIndex={-1}
              data-testid={`tray-tower-${tower.id}`}
              data-hotkey={hotkeyNum ?? undefined}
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
                  ? `Place ${tower.name} ($${cost}${hotkeyNum ? `, Hotkey ${hotkeyNum}` : ''}${tower.placementType === 'water' ? ', Water only' : tower.placementType === 'barricade' ? ', Trap Blueprint slot' : ''})`
                  : `Classified turret locked (${tower.starUnlockCost} Stars in Armoury)`
              }
              className={`relative flex flex-col items-center justify-center rounded-lg border px-1.5 py-1.5 [@media(min-aspect-ratio:115/100)_and_(max-height:500px)]:px-1 [@media(min-aspect-ratio:115/100)_and_(max-height:500px)]:py-1 w-[68px] [@media(min-aspect-ratio:115/100)]:w-full min-h-[64px] [@media(min-aspect-ratio:115/100)_and_(max-height:500px)]:min-h-[52px] transition-colors shrink-0 touch-pan-x [@media(min-aspect-ratio:115/100)]:touch-pan-y ${
                !unlocked
                  ? 'bg-[var(--sf-surface-3)]/80 border-[var(--sf-border)] opacity-65 cursor-not-allowed'
                  : isActive
                    ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-success-border)] ring-2 ring-[var(--sf-success-border)]'
                    : affordable
                      ? 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] cursor-grab active:cursor-grabbing'
                      : 'bg-[var(--sf-surface-3)]/75 border-[var(--sf-border)] opacity-60 cursor-grab'
              }`}
            >
              {/* PC Hotkey 1-8 indicator (desktop only so mobile cards stay uncluttered) */}
              {hotkeyNum !== null && !(isActive && multiPlaceActive) && (
                <span
                  aria-hidden="true"
                  className="hidden sm:inline-flex items-center justify-center absolute top-0.5 left-1 px-1 min-w-[14px] h-[14px] rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] font-mono-num text-[9px] font-bold text-[var(--sf-text-muted)] leading-none"
                >
                  {hotkeyNum}
                </span>
              )}

              {/* Minimal xMULTI indicator on active slot when Shift / Multi-Place is active */}
              {isActive && multiPlaceActive && (
                <span
                  data-testid="tray-xmulti-badge"
                  className="absolute top-0.5 left-1 px-1 py-0.5 rounded bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary)] font-mono-num text-[8px] font-extrabold tracking-tight text-[var(--sf-secondary-text)] leading-none"
                >
                  xMULTI
                </span>
              )}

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
                  title="Trap Blueprint slot"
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
