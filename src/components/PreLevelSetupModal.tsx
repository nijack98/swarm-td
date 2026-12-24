import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Dna,
  GripVertical,
  Lock,
  Play,
  Shield,
  Waves,
  X,
} from 'lucide-react';
import {
  DEFAULT_PC_KEYBINDS,
  PC_KEYBIND_SLOT_IDS,
  PcKeybindMap,
  formatKeybindLabel,
} from '../config/hotkeys';
import {
  MAX_LOADOUT_SLOTS,
  assignTowerToLoadoutSlot,
  clearLoadoutSlot,
  getEquippedTowerIds,
  getLoadoutSlotUnlockCost,
  swapLoadoutSlots,
} from '../config/loadout';
import { TOWER_BY_ID, TOWER_DEFS } from '../config/towers';
import { GameMode, LevelDef, SaveData } from '../config/types';
import {
  TURRET_UPGRADES_BY_TOWER,
  formatTurretUpgradeBonus,
  getTurretUpgradeCost,
} from '../config/upgrades';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import {
  canPurchaseTurretUpgrade,
  canUnlockLoadoutSlot,
  canUnlockTower,
  getAvailableBiomass,
  getAvailableStars,
  getEquippedLoadout,
  getTurretUpgradeRank,
  getUnlockedLoadoutSlots,
} from '../engine/progression';
import { StarGlyph } from './TowerGlyph';
import { TowerSpriteCanvas } from './TowerSpriteCanvas';

interface PreLevelSetupModalProps {
  level: LevelDef;
  mode: GameMode;
  save: SaveData;
  adminMode: boolean;
  isPcDesktop: boolean;
  pcKeybinds?: PcKeybindMap;
  onUpdateLoadout: (nextLoadout: (string | null)[]) => void;
  onUnlockLoadoutSlot: (slotIndex: number) => void;
  onUnlockTower: (towerId: string) => void;
  onBuyTurretUpgrade: (upgradeKey: string) => void;
  onDeploy: () => void;
  onCancel: () => void;
}

type DragPayload =
  | { kind: 'slot'; fromSlot: number; towerId: string }
  | { kind: 'armory'; towerId: string };

interface DragState {
  payload: DragPayload;
  clientX: number;
  clientY: number;
  hoverSlot: number | null;
}

const MODE_LABELS: Record<GameMode, string> = {
  normal: 'Normal',
  hardcore: 'Hardcore',
  endless: 'Endless',
};

/**
 * Pre-Level Setup & 8-Slot Loadout Overlay (`v0.12.0-alpha`).
 * - Shown before Wave 1 starts with a clear Deploy / Start Level button (48px+ target).
 * - Slots 1–4 unlocked by default; Slots 5–8 unlockable with Stars (PC single-click, mobile 2-tap confirm).
 * - Compact Mini Armoury supports mouse & touch drag-and-drop swapping, tap-to-swap fallback,
 *   zero duplicate turrets, `[ CLASSIFIED ]` gating, and live in-place Biomass upgrades.
 */
export const PreLevelSetupModal: React.FC<PreLevelSetupModalProps> = ({
  level,
  mode,
  save,
  adminMode,
  isPcDesktop,
  pcKeybinds = DEFAULT_PC_KEYBINDS,
  onUpdateLoadout,
  onUnlockLoadoutSlot,
  onUnlockTower,
  onBuyTurretUpgrade,
  onDeploy,
  onCancel,
}) => {
  const unlockedSlots = adminMode
    ? MAX_LOADOUT_SLOTS
    : getUnlockedLoadoutSlots(save);
  const unlockedTowers = save.unlockedTowers;
  const loadout = getEquippedLoadout(save);
  const equippedIds = getEquippedTowerIds(loadout, unlockedSlots);
  const availableStars = getAvailableStars(save);
  const availableBiomass = getAvailableBiomass(save);

  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [expandedTowerId, setExpandedTowerId] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<string | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.();
    };
  }, []);

  const findSlotAtPoint = (clientX: number, clientY: number): number | null => {
    for (let i = 0; i < unlockedSlots; i++) {
      const el = slotRefs.current[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (
        clientX >= r.left - 6 &&
        clientX <= r.right + 6 &&
        clientY >= r.top - 6 &&
        clientY <= r.bottom + 6
      ) {
        return i;
      }
    }
    return null;
  };

  const applyDrop = (payload: DragPayload, targetSlot: number) => {
    if (targetSlot < 0 || targetSlot >= unlockedSlots) return;
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    if (payload.kind === 'slot') {
      if (payload.fromSlot === targetSlot) return;
      const next = swapLoadoutSlots(
        loadout,
        payload.fromSlot,
        targetSlot,
        unlockedSlots,
        unlockedTowers
      );
      onUpdateLoadout(next);
      audio.playMenuToggle(true);
      getSharedHaptics().uiTap();
    } else {
      const next = assignTowerToLoadoutSlot(
        loadout,
        targetSlot,
        payload.towerId,
        unlockedSlots,
        unlockedTowers
      );
      onUpdateLoadout(next);
      audio.playMenuToggle(true);
      getSharedHaptics().uiTap();
    }
    setSelectedSlot(null);
    setPendingConfirm(null);
  };

  const beginPointerDrag = (
    e: React.PointerEvent,
    payload: DragPayload,
    onTap: () => void
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragCleanupRef.current?.();

    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;

    const cleanup = () => {
      if (dragCleanupRef.current === cleanup) {
        dragCleanupRef.current = null;
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancelDrag);
      window.removeEventListener('blur', onCancelDrag);
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (!dragging && dist >= 10) {
        dragging = true;
      }
      if (dragging) {
        ev.preventDefault();
        const hoverSlot = findSlotAtPoint(ev.clientX, ev.clientY);
        setDragState({
          payload,
          clientX: ev.clientX,
          clientY: ev.clientY,
          hoverSlot,
        });
      }
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanup();
      if (dragging) {
        const dropSlot = findSlotAtPoint(ev.clientX, ev.clientY);
        setDragState(null);
        if (dropSlot !== null) {
          applyDrop(payload, dropSlot);
        }
      } else {
        onTap();
      }
    };

    const onCancelDrag = () => {
      cleanup();
      setDragState(null);
    };

    dragCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancelDrag);
    window.addEventListener('blur', onCancelDrag);
  };

  const handleLoadoutSlotTap = (slotIdx: number) => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    if (slotIdx >= unlockedSlots) {
      const canBuy = canUnlockLoadoutSlot(save, slotIdx);
      const confirmKey = `slot:${slotIdx}`;
      if (adminMode || !canBuy) {
        audio.playError();
        return;
      }
      if (!isPcDesktop && pendingConfirm !== confirmKey) {
        audio.playMenuToggle(true);
        getSharedHaptics().uiTap();
        setPendingConfirm(confirmKey);
        return;
      }
      setPendingConfirm(null);
      onUnlockLoadoutSlot(slotIdx);
      audio.playDeployConfirm();
      getSharedHaptics().upgradeConfirm();
      return;
    }

    setPendingConfirm(null);
    if (selectedSlot === null) {
      audio.playMenuToggle(true);
      getSharedHaptics().uiTap();
      setSelectedSlot(slotIdx);
      return;
    }
    if (selectedSlot === slotIdx) {
      audio.playMenuToggle(false);
      setSelectedSlot(null);
      return;
    }
    // Swap two unlocked slots on second tap
    const next = swapLoadoutSlots(
      loadout,
      selectedSlot,
      slotIdx,
      unlockedSlots,
      unlockedTowers
    );
    onUpdateLoadout(next);
    audio.playMenuToggle(true);
    getSharedHaptics().uiTap();
    setSelectedSlot(null);
  };

  const handleArmoryEquipTap = (towerId: string) => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    if (!unlockedTowers.includes(towerId)) return;

    const existingIdx = loadout.findIndex(
      (id, i) => i < unlockedSlots && id === towerId
    );
    let targetIdx = selectedSlot;
    if (targetIdx === null) {
      if (existingIdx !== -1) {
        setSelectedSlot(existingIdx);
        audio.playMenuToggle(true);
        return;
      }
      const firstEmpty = loadout.findIndex(
        (id, i) => i < unlockedSlots && id === null
      );
      targetIdx = firstEmpty !== -1 ? firstEmpty : unlockedSlots - 1;
    }

    const next = assignTowerToLoadoutSlot(
      loadout,
      targetIdx,
      towerId,
      unlockedSlots,
      unlockedTowers
    );
    onUpdateLoadout(next);
    audio.playMenuToggle(true);
    getSharedHaptics().uiTap();
    setSelectedSlot(null);
    setPendingConfirm(null);
  };

  const handleUnlockTowerClick = (towerId: string) => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    if (!canUnlockTower(save, towerId)) {
      audio.playError();
      return;
    }
    const confirmKey = `tower:${towerId}`;
    if (!isPcDesktop && pendingConfirm !== confirmKey) {
      audio.playMenuToggle(true);
      getSharedHaptics().uiTap();
      setPendingConfirm(confirmKey);
      return;
    }
    setPendingConfirm(null);
    onUnlockTower(towerId);
    audio.playDeployConfirm();
    getSharedHaptics().upgradeConfirm();
  };

  const handleClearSlot = (slotIdx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuToggle(false);
    getSharedHaptics().uiTap();
    const next = clearLoadoutSlot(loadout, slotIdx, unlockedSlots, unlockedTowers);
    onUpdateLoadout(next);
    if (selectedSlot === slotIdx) setSelectedSlot(null);
  };

  const canDeploy = equippedIds.length > 0;
  const draggedTowerDef = dragState ? TOWER_BY_ID[dragState.payload.towerId] : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pre-Level Setup"
      data-testid="pre-level-setup-modal"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[var(--sf-bg)]/82 backdrop-blur-sm p-2 sm:p-4 overflow-hidden select-none"
    >
      {/* Top Header */}
      <div className="shrink-0 w-full max-w-5xl mx-auto rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] px-3.5 py-2.5 sm:px-5 sm:py-3 shadow-xl flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            data-testid="prelevel-back-btn"
            onClick={onCancel}
            aria-label="Back to Menu"
            className="w-12 h-12 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] flex items-center justify-center text-[var(--sf-text)] shrink-0 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-wide text-[var(--sf-text)] truncate">
                Pre-Level Setup
              </h2>
              <span className="px-2 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] font-mono-num text-[11px] font-bold text-[var(--sf-accent-text)] uppercase">
                {MODE_LABELS[mode]}
              </span>
            </div>
            <div className="text-xs text-[var(--sf-text-muted)] truncate">
              {level.name}
              {level.mapSizeLabel ? ` · ${level.mapSizeLabel}` : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            data-testid="prelevel-stars"
            className="inline-flex items-center gap-1.5 px-2.5 h-10 rounded-xl bg-[var(--sf-surface-2)] border border-[var(--sf-border)] font-mono-num text-xs font-extrabold text-[var(--sf-star-text)]"
          >
            <StarGlyph filled className="w-3.5 h-3.5" />
            <span>{adminMode ? '∞' : availableStars}</span>
          </div>
          <div
            data-testid="prelevel-biomass"
            className="inline-flex items-center gap-1.5 px-2.5 h-10 rounded-xl bg-[var(--sf-surface-2)] border border-[var(--sf-border)] font-mono-num text-xs font-extrabold text-[var(--sf-bio-text)]"
          >
            <Dna className="w-3.5 h-3.5" />
            <span>{adminMode ? '∞' : availableBiomass.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Main Scrollable Content: 8-Slot Loadout + Compact Mini Armoury */}
      <div className="flex-1 min-h-0 w-full max-w-5xl mx-auto my-2 sm:my-3 overflow-y-auto overscroll-contain space-y-3 pr-0.5">
        {/* 8-Slot Loadout Strip */}
        <section
          aria-label="8-Slot Loadout"
          data-testid="prelevel-loadout-section"
          className="rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] p-3 sm:p-4 shadow-lg space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wide text-[var(--sf-text)]">
                Your Loadout ({equippedIds.length}/{unlockedSlots} Active · 8 Max)
              </h3>
              <p className="text-[11px] text-[var(--sf-text-muted)]">
                {isPcDesktop
                  ? 'Drag turrets onto any slot to equip or swap. Slots 5–8 unlock with Stars.'
                  : 'Drag or tap a slot then tap a turret to swap. Tap a locked slot twice to unlock with Stars.'}
              </p>
            </div>
            {selectedSlot !== null && (
              <span className="px-2 py-1 rounded-lg bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary-border)] font-mono-num text-[11px] font-bold text-[var(--sf-secondary-text)]">
                Slot {selectedSlot + 1} Selected — pick a turret
              </span>
            )}
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 sm:gap-2">
            {Array.from({ length: MAX_LOADOUT_SLOTS }).map((_, slotIdx) => {
              const isUnlockedSlot = slotIdx < unlockedSlots;
              const isNextLocked = slotIdx === unlockedSlots && !adminMode;
              const starCost = getLoadoutSlotUnlockCost(slotIdx + 1);
              const affordable = canUnlockLoadoutSlot(save, slotIdx);
              const confirmKey = `slot:${slotIdx}`;
              const isArmed = pendingConfirm === confirmKey;
              const towerId = isUnlockedSlot ? loadout[slotIdx] : null;
              const tower = towerId ? TOWER_BY_ID[towerId] : null;
              const isSelected = selectedSlot === slotIdx;
              const isDropTarget = dragState?.hoverSlot === slotIdx;
              const keyLabel = isPcDesktop
                ? formatKeybindLabel(pcKeybinds[PC_KEYBIND_SLOT_IDS[slotIdx]])
                : null;

              return (
                <div
                  key={slotIdx}
                  ref={(el) => {
                    slotRefs.current[slotIdx] = el;
                  }}
                  data-testid={`loadout-slot-${slotIdx + 1}`}
                  data-unlocked={isUnlockedSlot ? 'true' : 'false'}
                  data-tower-id={towerId ?? ''}
                  onClick={() => {
                    if (!isUnlockedSlot || !tower) {
                      handleLoadoutSlotTap(slotIdx);
                    }
                  }}
                  onPointerDown={(e) => {
                    if (!isUnlockedSlot || !tower) return;
                    beginPointerDrag(
                      e,
                      { kind: 'slot', fromSlot: slotIdx, towerId: tower.id },
                      () => handleLoadoutSlotTap(slotIdx)
                    );
                  }}
                  className={`relative flex flex-col items-center justify-center rounded-xl border min-h-[82px] px-1 py-1.5 transition-all touch-none ${
                    !isUnlockedSlot
                      ? isArmed
                        ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] cursor-pointer'
                        : isNextLocked && affordable
                          ? 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-star-border)] cursor-pointer'
                          : 'bg-[var(--sf-surface-2)]/65 border-[var(--sf-border)] opacity-75 cursor-pointer'
                      : isDropTarget
                        ? 'bg-[var(--sf-success-soft)] border-[var(--sf-success-border)] ring-2 ring-[var(--sf-success-border)] scale-[1.03]'
                        : isSelected
                          ? 'bg-[var(--sf-secondary-soft)] border-[var(--sf-secondary)] ring-2 ring-[var(--sf-secondary)]'
                          : tower
                            ? 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] cursor-grab active:cursor-grabbing'
                            : 'bg-[var(--sf-surface-2)]/70 border-dashed border-[var(--sf-border-strong)] cursor-pointer'
                  }`}
                >
                  <span className="absolute top-1 left-1.5 font-mono-num text-[9px] font-bold text-[var(--sf-text-muted)]">
                    {keyLabel ?? `#${slotIdx + 1}`}
                  </span>

                  {isUnlockedSlot && tower ? (
                    <>
                      <button
                        type="button"
                        data-testid={`loadout-clear-slot-${slotIdx + 1}`}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => handleClearSlot(slotIdx, e)}
                        aria-label={`Remove ${tower.name} from slot ${slotIdx + 1}`}
                        className="absolute top-0.5 right-0.5 w-6 h-6 rounded-md bg-[var(--sf-surface)]/90 hover:bg-[var(--sf-danger-soft)] border border-[var(--sf-border)] text-[var(--sf-text-muted)] hover:text-[var(--sf-danger-text)] flex items-center justify-center"
                      >
                        <X className="w-3 h-3" />
                      </button>
                      <TowerSpriteCanvas
                        towerId={tower.id}
                        tier={1}
                        size={30}
                        className="mt-2 mb-0.5 pointer-events-none"
                      />
                      <span className="text-[10px] font-bold text-[var(--sf-text)] truncate max-w-full leading-tight">
                        {tower.name}
                      </span>
                      <span className="font-mono-num text-[10px] font-bold text-[var(--sf-accent-text)] leading-tight">
                        ${tower.buildCost}
                      </span>
                    </>
                  ) : isUnlockedSlot ? (
                    <span className="text-[10px] font-semibold text-[var(--sf-text-dim)] text-center leading-tight px-1">
                      Empty
                    </span>
                  ) : (
                    <div className="flex flex-col items-center gap-0.5 text-center mt-1.5">
                      <Lock className="w-3.5 h-3.5 text-[var(--sf-text-muted)]" />
                      <span className="inline-flex items-center gap-0.5 font-mono-num text-[10px] font-extrabold text-[var(--sf-star-text)]">
                        {isArmed ? 'Confirm?' : `${starCost}★`}
                      </span>
                      {!isNextLocked && (
                        <span className="text-[8px] font-semibold text-[var(--sf-text-dim)] leading-tight">
                          Slot {slotIdx} first
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Compact Mini Armoury */}
        <section
          aria-label="Mini Armoury"
          data-testid="prelevel-mini-armory"
          className="rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] p-3 sm:p-4 shadow-lg space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wide text-[var(--sf-text)]">
                Mini Armoury
              </h3>
              <p className="text-[11px] text-[var(--sf-text-muted)]">
                Drag or tap unlocked turrets to equip. Expand any turret for permanent Biomass upgrades synced with the main Armoury.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {TOWER_DEFS.map((tower) => {
              const isUnlocked = adminMode || unlockedTowers.includes(tower.id);
              const equippedSlotIdx = loadout.findIndex(
                (id, i) => i < unlockedSlots && id === tower.id
              );
              const isEquipped = equippedSlotIdx !== -1;
              const isExpanded = expandedTowerId === tower.id;
              const tracks = TURRET_UPGRADES_BY_TOWER[tower.id] ?? [];
              const canUnlockThisTower = !adminMode && canUnlockTower(save, tower.id);
              const unlockConfirmKey = `tower:${tower.id}`;
              const unlockArmed = pendingConfirm === unlockConfirmKey;

              if (!isUnlocked) {
                return (
                  <div
                    key={tower.id}
                    data-testid={`mini-armory-card-${tower.id}`}
                    data-unlocked="false"
                    className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)]/75 p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative w-11 h-11 rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] flex items-center justify-center shrink-0 overflow-hidden">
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
                        <div className="font-mono-num text-xs font-extrabold uppercase tracking-wider text-[var(--sf-text-muted)]">
                          [ CLASSIFIED ]
                        </div>
                        <div className="text-[11px] text-[var(--sf-text-dim)]">
                          {tower.starUnlockCost}★ to unlock
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canUnlockThisTower}
                      data-testid={`mini-armory-unlock-${tower.id}`}
                      onClick={() => handleUnlockTowerClick(tower.id)}
                      className={`min-h-[48px] px-3 rounded-xl border font-mono-num text-xs font-extrabold transition-colors shrink-0 ${
                        unlockArmed
                          ? 'bg-[var(--sf-accent)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                          : canUnlockThisTower
                            ? 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-star-border)] text-[var(--sf-star-text)]'
                            : 'bg-[var(--sf-surface)] border-[var(--sf-border)] text-[var(--sf-text-dim)] opacity-60 cursor-not-allowed'
                      }`}
                    >
                      {unlockArmed ? 'Confirm' : `${tower.starUnlockCost}★`}
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={tower.id}
                  data-testid={`mini-armory-card-${tower.id}`}
                  data-unlocked="true"
                  className={`rounded-xl border transition-colors ${
                    isEquipped
                      ? 'bg-[var(--sf-accent-soft)]/45 border-[var(--sf-accent-border)]'
                      : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)]'
                  }`}
                >
                  <div className="flex items-center gap-2 p-2">
                    <div
                      onPointerDown={(e) =>
                        beginPointerDrag(
                          e,
                          { kind: 'armory', towerId: tower.id },
                          () => handleArmoryEquipTap(tower.id)
                        )
                      }
                      className="flex-1 flex items-center gap-2 min-w-0 min-h-[48px] cursor-grab active:cursor-grabbing touch-none"
                    >
                      <GripVertical className="w-3.5 h-3.5 text-[var(--sf-text-dim)] shrink-0" />
                      <div className="w-10 h-10 rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] flex items-center justify-center shrink-0">
                        <TowerSpriteCanvas
                          towerId={tower.id}
                          tier={1}
                          size={32}
                          className="pointer-events-none"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-display text-sm font-bold text-[var(--sf-text)] truncate">
                            {tower.name}
                          </span>
                          {tower.placementType === 'water' && (
                            <Waves className="w-3 h-3 text-[var(--sf-secondary-text)] shrink-0" />
                          )}
                          {tower.placementType === 'barricade' && (
                            <Shield className="w-3 h-3 text-[var(--sf-accent-text)] shrink-0" />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] font-mono-num">
                          <span className="font-bold text-[var(--sf-accent-text)]">
                            ${tower.buildCost}
                          </span>
                          {isEquipped && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] font-extrabold">
                              <Check className="w-2.5 h-2.5" />
                              S{equippedSlotIdx + 1}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {tracks.length > 0 && (
                      <button
                        type="button"
                        data-testid={`mini-armory-expand-${tower.id}`}
                        onClick={() =>
                          setExpandedTowerId((prev) =>
                            prev === tower.id ? null : tower.id
                          )
                        }
                        aria-label={`${isExpanded ? 'Hide' : 'Show'} upgrades for ${tower.name}`}
                        className="w-12 h-12 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] flex items-center justify-center text-[var(--sf-bio-text)] shrink-0 transition-colors"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    )}
                  </div>

                  {isExpanded && tracks.length > 0 && (
                    <div className="px-2 pb-2 pt-1.5 border-t border-[var(--sf-border)] space-y-1.5">
                      {tracks.map((track) => {
                        const rank = getTurretUpgradeRank(save, track.key);
                        const cost = getTurretUpgradeCost(track, rank);
                        const canBuy =
                          adminMode || canPurchaseTurretUpgrade(save, track.key);
                        return (
                          <button
                            key={track.key}
                            type="button"
                            disabled={!canBuy}
                            data-testid={`mini-armory-upgrade-${track.key}`}
                            onClick={() => {
                              const audio = getSharedAudio();
                              audio.unlockFromGesture();
                              onBuyTurretUpgrade(track.key);
                              audio.playMenuToggle(true);
                              getSharedHaptics().uiTap();
                            }}
                            className={`w-full min-h-[48px] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-left transition-colors ${
                              canBuy
                                ? 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-bio-border)] text-[var(--sf-text)]'
                                : 'bg-[var(--sf-surface)]/70 border-[var(--sf-border)] text-[var(--sf-text-dim)] cursor-not-allowed'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold truncate">
                                {track.name}{' '}
                                <span className="font-mono-num text-[var(--sf-bio-text)]">
                                  Lv {rank}
                                </span>
                              </div>
                              <div className="text-[10px] text-[var(--sf-text-muted)] truncate">
                                {formatTurretUpgradeBonus(track, rank)}
                              </div>
                            </div>
                            <span className="inline-flex items-center gap-1 font-mono-num text-[11px] font-extrabold text-[var(--sf-bio-text)] shrink-0">
                              <ArrowUpCircle className="w-3.5 h-3.5" />
                              {adminMode ? 'FREE' : cost}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom Deploy Bar */}
      <div
        className="shrink-0 w-full max-w-5xl mx-auto rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] px-3.5 py-2.5 sm:px-5 sm:py-3 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        style={{ paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))' }}
      >
        <div className="text-xs text-[var(--sf-text-muted)]">
          {canDeploy
            ? `Ready with ${equippedIds.length} equipped ${equippedIds.length === 1 ? 'turret' : 'turrets'}. Wave 1 waits until you press Start.`
            : 'Equip at least 1 turret into your loadout before deploying.'}
        </div>
        <button
          type="button"
          data-testid="prelevel-deploy-btn"
          disabled={!canDeploy}
          onClick={onDeploy}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[52px] px-6 rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] disabled:opacity-45 disabled:cursor-not-allowed text-[var(--sf-accent-fg)] font-display text-sm sm:text-base font-extrabold uppercase tracking-wider shadow-lg transition-colors"
        >
          <Play className="w-5 h-5 fill-current shrink-0" />
          <span>Deploy / Start Level</span>
        </button>
      </div>

      {/* Floating Drag Ghost */}
      {dragState && draggedTowerDef && (
        <div
          aria-hidden="true"
          className="fixed z-[70] pointer-events-none -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center rounded-xl border-2 border-[var(--sf-accent)] bg-[var(--sf-surface)]/95 px-2 py-1.5 shadow-2xl"
          style={{ left: dragState.clientX, top: dragState.clientY }}
        >
          <TowerSpriteCanvas towerId={draggedTowerDef.id} tier={1} size={32} />
          <span className="text-[10px] font-bold text-[var(--sf-text)]">
            {draggedTowerDef.name}
          </span>
        </div>
      )}
    </div>
  );
};
