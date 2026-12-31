import React, { useEffect, useRef } from 'react';
import {
  ArrowUpCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Lock,
  Maximize2,
  Menu,
  Pause,
  Play,
  RotateCw,
  Settings,
  Shield,
  ShieldCheck,
  Stamp,
  Trash2,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import { TOWER_BY_ID, TOWER_DEFS } from '../config/towers';
import {
  HudSnapshot,
  InspectedTowerInfo,
  NEXT_WAVE_COOLDOWN_SECONDS,
  SimSpeed,
  TargetPriority,
} from '../config/types';
import { applyTrayDragThumbOffset } from '../engine/trayGesture';
import { NextWavePreviewData } from '../engine/wavePreview';
import { EnemyGlyph } from './EnemyGlyph';
import { TowerSpriteCanvas } from './TowerSpriteCanvas';

const PRIORITY_LABEL: Record<TargetPriority, string> = {
  first: 'First',
  closest: 'Closest',
  strongest: 'Strongest',
  densest: 'Densest',
  armored: 'Armored',
};

const COMPACT_SPEEDS: readonly SimSpeed[] = [1, 2, 3, 5] as const;

export interface CompactLandscapeLeftRailProps {
  cash: number;
  unlockedTowers: string[];
  equippedLoadoutIds?: string[];
  activeTowerId: string | null;
  multiPlaceActive: boolean;
  cameraZoom: number;
  cameraPanned: boolean;
  getEffectiveCost: (towerId: string) => number;
  onBeginDrag: (towerId: string, clientX: number, clientY: number) => void;
  onUpdateDrag: (clientX: number, clientY: number) => void;
  onEndDrag: (clientX: number, clientY: number, pointerType?: string) => void;
  onCancelDrag?: () => void;
  onQuickSelect: (towerId: string) => void;
  onLockedTap: (towerName: string, starCost: number) => void;
  onToggleMultiPlace: () => void;
  onResetView: () => void;
}

/**
 * Compact mobile landscape left rail (`@media (orientation: landscape) and (max-height: 600px)`).
 * Docks flush along the left edge so the battlefield keeps the full `100dvh` height.
 */
export const CompactLandscapeLeftRail: React.FC<CompactLandscapeLeftRailProps> = ({
  cash,
  unlockedTowers,
  equippedLoadoutIds,
  activeTowerId,
  multiPlaceActive,
  cameraZoom,
  cameraPanned,
  getEffectiveCost,
  onBeginDrag,
  onUpdateDrag,
  onEndDrag,
  onCancelDrag,
  onQuickSelect,
  onLockedTap,
  onToggleMultiPlace,
  onResetView,
}) => {
  const trayTowers = (
    equippedLoadoutIds
      ? equippedLoadoutIds
          .map((id) => TOWER_BY_ID[id])
          .filter((t): t is (typeof TOWER_DEFS)[number] => Boolean(t))
      : TOWER_DEFS
  ).filter((t) => t.placementType !== 'barricade');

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
          // Ignore synthetic events without capture
        }
        captured = false;
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onBlurOrAbort);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('contextmenu', onContextMenu);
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
        if (dx >= 18 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          draggingTower = true;
          try {
            buttonEl.setPointerCapture?.(pointerId);
            captured = true;
          } catch {
            captured = false;
          }
          const ghostY = applyTrayDragThumbOffset(ev.clientY, pointerType);
          onBeginDrag(towerId, ev.clientX, ghostY);
        } else if (Math.abs(dy) >= 12 && Math.abs(dy) > Math.abs(dx)) {
          scrolledTray = true;
          return;
        } else {
          return;
        }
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
        onQuickSelect(towerId);
      }
    };

    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      abortDrag();
    };

    const onBlurOrAbort = () => abortDrag();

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

    activeCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('blur', onBlurOrAbort);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('contextmenu', onContextMenu);
  };

  const viewChanged = cameraZoom > 1.01 || cameraPanned;
  const rosterLabel = equippedLoadoutIds
    ? `LOADOUT · ${trayTowers.length}`
    : `${trayTowers.length}`;

  return (
    <aside
      data-testid="compact-landscape-left-rail"
      aria-label="Turret build rail"
      className="sf-landscape-rail-left relative z-20 w-[144px] shrink-0 h-full flex flex-col bg-[var(--sf-surface)] border-r border-[var(--sf-border)] select-none"
    >
      {/* Header: Single roster label (no duplicate LOADOUT pills) */}
      <div className="shrink-0 flex items-center justify-between gap-1 pb-1.5 mb-1 border-b border-[var(--sf-border)]">
        <span className="font-display text-[11px] font-extrabold tracking-wider uppercase text-[var(--sf-text)]">
          TURRETS
        </span>
        <span
          data-testid="landscape-roster-label"
          className="font-mono-num text-[9px] font-bold tracking-wide uppercase text-[var(--sf-text-muted)] whitespace-nowrap"
        >
          {rosterLabel}
        </span>
      </div>

      {/* Vertically scrollable turret card list */}
      <div
        data-testid="landscape-turret-list"
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden touch-pan-y space-y-1.5 pr-0.5"
      >
        {trayTowers.map((tower) => {
          const unlocked = unlockedTowers.includes(tower.id);
          const cost = getEffectiveCost(tower.id);
          const canAfford = unlocked && cash >= cost;
          const isSelected = activeTowerId === tower.id;
          const isWaterOnly = tower.placementType === 'water';

          return (
            <button
              key={tower.id}
              type="button"
              data-testid={`landscape-tower-card-${tower.id}`}
              onPointerDown={(e) =>
                handleCardPointerDown(
                  e,
                  tower.id,
                  unlocked,
                  tower.name,
                  tower.starUnlockCost ?? 0
                )
              }
              aria-label={
                unlocked
                  ? `${tower.name} turret, cost $${cost}${isWaterOnly ? ', water only' : ''}`
                  : `${tower.name} locked`
              }
              className={`relative w-full min-h-[48px] flex items-center gap-1.5 px-1.5 py-1 rounded-lg border text-left transition-colors ${
                isSelected
                  ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)] ring-1 ring-[var(--sf-accent-border)]'
                  : unlocked
                    ? canAfford
                      ? 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)]'
                      : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)] opacity-65'
                    : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] opacity-60'
              }`}
            >
              <div className="relative shrink-0 w-7 h-7 flex items-center justify-center">
                <TowerSpriteCanvas towerId={tower.id} size={28} />
                {!unlocked && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] flex items-center justify-center text-[var(--sf-text-muted)]">
                    <Lock className="w-2 h-2" aria-hidden="true" />
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1 flex flex-col justify-center leading-tight">
                <div className="flex items-center gap-1 min-w-0">
                  <span className="font-display text-[11px] font-bold text-[var(--sf-text)] truncate">
                    {tower.name}
                  </span>
                  {isWaterOnly && (
                    <span
                      title="Water only"
                      className="shrink-0 inline-flex items-center text-[var(--sf-secondary-text)]"
                    >
                      <Waves className="w-3 h-3" aria-hidden="true" />
                    </span>
                  )}
                </div>
                <span
                  className={`font-mono-num text-[10px] font-bold ${
                    !unlocked
                      ? 'text-[var(--sf-text-muted)]'
                      : canAfford
                        ? 'text-[var(--sf-accent-text)]'
                        : 'text-[var(--sf-danger-text)]'
                  }`}
                >
                  {unlocked ? `$${cost}` : `${tower.starUnlockCost ?? 0}★`}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Pinned footer: STAMP multi-place toggle + zoom reset pill */}
      <div className="shrink-0 pt-1.5 mt-1 border-t border-[var(--sf-border)] flex items-center gap-1">
        <button
          type="button"
          tabIndex={-1}
          data-testid="landscape-stamp-btn"
          aria-pressed={multiPlaceActive}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMultiPlace();
          }}
          title="Toggle Stamp multi-place mode"
          className={`flex-1 min-h-[34px] inline-flex items-center justify-center gap-1 px-1.5 rounded-md border font-mono-num text-[10px] font-extrabold uppercase tracking-wide transition-colors whitespace-nowrap ${
            multiPlaceActive
              ? 'bg-[var(--sf-accent)] border-[var(--sf-accent-border)] text-[var(--sf-accent-fg)]'
              : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
          }`}
        >
          <Stamp className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>STAMP</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="landscape-zoom-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onResetView();
          }}
          title="Reset camera zoom and pan"
          aria-label={`Zoom ${cameraZoom.toFixed(1)}x. Tap to reset view`}
          className={`min-h-[34px] px-1.5 inline-flex items-center justify-center gap-0.5 rounded-md border font-mono-num text-[10px] font-bold transition-colors whitespace-nowrap ${
            viewChanged
              ? 'bg-[var(--sf-secondary-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]'
              : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-muted)]'
          }`}
        >
          <Maximize2 className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
          <span>{cameraZoom.toFixed(1)}x</span>
        </button>
      </div>
    </aside>
  );
};

export interface CompactLandscapeRightRailProps {
  hud: HudSnapshot;
  adminMode: boolean;
  nextWavePreview: NextWavePreviewData | null;
  nextWaveExpanded: boolean;
  onToggleNextWave: () => void;
  onOpenSettings: () => void;
  onOpenFieldManual: () => void;
  onToggleOrientation: () => void;
  onToggleMute: () => void;
  onOpenMenu: () => void;
  onCallWave: () => void;
  onToggleAutoWave: () => void;
  onSetSpeed: (speed: SimSpeed) => void;
  onTogglePause: () => void;
  inspectedTower: InspectedTowerInfo | null;
  onOpenUpgrades: () => void;
  onCyclePriority: () => void;
  onBeginMortarRetarget: () => void;
  onBeginSpotlightReaim: () => void;
  onSellTower: () => void;
  onCloseInspection: () => void;
}

/**
 * Compact mobile landscape right rail (`@media (orientation: landscape) and (max-height: 600px)`).
 * Hosts the single-copy utility icon row, wave controls, stats, speed pills, contextual
 * selected-tower actions, and bottom ADMIN/FPS readout with zero top/bottom bars.
 */
export const CompactLandscapeRightRail: React.FC<CompactLandscapeRightRailProps> = ({
  hud,
  adminMode,
  nextWavePreview,
  nextWaveExpanded,
  onToggleNextWave,
  onOpenSettings,
  onOpenFieldManual,
  onToggleOrientation,
  onToggleMute,
  onOpenMenu,
  onCallWave,
  onToggleAutoWave,
  onSetSpeed,
  onTogglePause,
  inspectedTower,
  onOpenUpgrades,
  onCyclePriority,
  onBeginMortarRetarget,
  onBeginSpotlightReaim,
  onSellTower,
  onCloseInspection,
}) => {
  const hpLow = hud.baseHp <= Math.ceil(hud.maxBaseHp * 0.35);
  const isEndless = hud.mode === 'endless';
  const isPaused = hud.screen === 'paused';
  const callCd = Math.max(0, hud.callWaveCooldown ?? 0);
  const callDisabled = !hud.canCallWave || callCd > 0;
  const cdPct =
    callCd > 0
      ? Math.min(100, Math.round((callCd / NEXT_WAVE_COOLDOWN_SECONDS) * 100))
      : 0;

  const waveBadgeLabel = isEndless
    ? `W${hud.wave} · ∞`
    : `${hud.wave}/${hud.totalWaves}${hud.isPrepPhase ? ' PREP' : ''}`;

  const callLabel = hud.isPrepPhase
    ? 'START WAVE'
    : hud.waitingBetweenWaves
      ? `NEXT W${hud.wave + 1}`
      : `CALL W${hud.wave + 1}`;

  const inspectedDef = inspectedTower ? TOWER_BY_ID[inspectedTower.towerId] : null;
  const canReaimMortar = Boolean(inspectedTower?.towerId === 'mortar');
  const canReaimSpotlight = Boolean(inspectedTower?.barricadeBranch === 'spotlight');
  const isBarricade = Boolean(
    inspectedTower &&
      (inspectedTower.barricadeBranch !== null ||
        inspectedTower.towerId === 'barricade' ||
        inspectedDef?.placementType === 'barricade')
  );
  const showPriorityBtn = Boolean(
    inspectedTower &&
      !canReaimMortar &&
      !isBarricade &&
      inspectedTower.towerId !== 'railgun' &&
      inspectedTower.towerId !== 'radar' &&
      inspectedTower.towerId !== 'cryo'
  );

  return (
    <aside
      data-testid="compact-landscape-right-rail"
      aria-label="Wave and utility rail"
      className="sf-landscape-rail-right relative z-20 w-[176px] shrink-0 h-full flex flex-col bg-[var(--sf-surface)] border-l border-[var(--sf-border)] select-none"
    >
      {/* Top single-copy utility icon row: Settings, Manual, Rotate, Audio Mute, Menu */}
      <div
        data-testid="landscape-utility-row"
        className="shrink-0 grid grid-cols-5 gap-1 pb-1.5 border-b border-[var(--sf-border)]"
      >
        <button
          type="button"
          tabIndex={-1}
          data-testid="landscape-settings-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenSettings();
          }}
          title="Settings"
          aria-label="Open Settings"
          className="h-8 flex items-center justify-center rounded-md bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)] transition-colors"
        >
          <Settings className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="open-field-manual-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenFieldManual();
          }}
          title="Field Manual"
          aria-label="Open Field Manual"
          className="h-8 flex items-center justify-center rounded-md bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-accent-text)] transition-colors"
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-rotate-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleOrientation();
          }}
          title="Rotate orientation"
          aria-label="Switch portrait or landscape orientation"
          className="h-8 flex items-center justify-center rounded-md bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)] transition-colors"
        >
          <RotateCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-mute-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          title={hud.muted ? 'Unmute audio' : 'Mute audio'}
          aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
          className="h-8 flex items-center justify-center rounded-md bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)] transition-colors"
        >
          {hud.muted ? (
            <VolumeX className="w-3.5 h-3.5 shrink-0 text-[var(--sf-danger-text)]" aria-hidden="true" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-menu-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenMenu();
          }}
          title="Sector Menu"
          aria-label="Open Sector Menu"
          className="h-8 flex items-center justify-center rounded-md bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] transition-colors"
        >
          <Menu className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable middle controls */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden py-1.5 space-y-1.5 pr-0.5">
        {/* Collapsible NEXT: W1 preview */}
        {nextWavePreview ? (
          <div className="rounded-md border border-[var(--sf-border)] bg-[var(--sf-surface-2)] overflow-hidden">
            <button
              type="button"
              tabIndex={-1}
              data-testid="next-wave-preview-toggle"
              aria-expanded={nextWaveExpanded}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleNextWave();
              }}
              className="w-full px-2 py-1 flex items-center justify-between gap-1 text-left hover:bg-[var(--sf-surface-hover)] transition-colors"
            >
              <span
                className={`font-mono-num text-[10px] font-bold uppercase tracking-wide whitespace-nowrap ${
                  nextWavePreview.hasBoss
                    ? 'text-[var(--sf-danger-text)]'
                    : 'text-[var(--sf-text)]'
                }`}
              >
                {nextWavePreview.isEndless
                  ? `NEXT: E-W${nextWavePreview.waveNumber}`
                  : `NEXT: W${nextWavePreview.waveNumber}`}
              </span>
              {nextWaveExpanded ? (
                <ChevronUp className="w-3 h-3 text-[var(--sf-text-muted)] shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3 h-3 text-[var(--sf-text-muted)] shrink-0" aria-hidden="true" />
              )}
            </button>
            {nextWaveExpanded && (
              <div className="px-2 pb-1.5 pt-0.5 border-t border-[var(--sf-border)] space-y-1">
                {nextWavePreview.enemies.map((entry) => (
                  <div
                    key={entry.enemyType}
                    className="flex items-center justify-between gap-1 text-[10px]"
                  >
                    <div className="flex items-center gap-1 min-w-0">
                      <EnemyGlyph
                        shape={entry.shape}
                        color={entry.color}
                        enemyId={entry.enemyType}
                        className="w-4 h-4 shrink-0"
                      />
                      <span className="truncate text-[var(--sf-text-secondary)]">
                        {entry.name}
                      </span>
                    </div>
                    <span className="font-mono-num font-bold text-[var(--sf-text)] shrink-0">
                      ×{entry.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="px-2 py-1 rounded-md border border-[var(--sf-success-border)] bg-[var(--sf-success-soft)] text-[var(--sf-success-text)] font-mono-num text-[10px] font-bold uppercase tracking-wide flex items-center justify-center gap-1">
            <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>FINAL WAVE</span>
          </div>
        )}

        {/* Compact Stats: Lives, $Cash, Wave/Prep */}
        <div
          data-testid="landscape-stats"
          className="px-2 py-1.5 rounded-md border border-[var(--sf-border)] bg-[var(--sf-surface-2)] flex flex-col gap-1"
        >
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1" aria-label={`Base HP ${hud.baseHp} of ${hud.maxBaseHp}`}>
              <Shield
                className={`w-3.5 h-3.5 shrink-0 ${
                  hpLow ? 'text-red-500' : 'text-emerald-500'
                }`}
                aria-hidden="true"
              />
              <span
                className={`font-mono-num text-[11px] font-bold whitespace-nowrap ${
                  hpLow ? 'text-red-500' : 'text-emerald-500'
                }`}
              >
                {hud.baseHp}
                <span className="text-[9px] text-[var(--sf-text-muted)] font-normal">
                  /{hud.maxBaseHp}
                </span>
              </span>
            </div>

            <span
              className="font-mono-num text-[11px] font-bold text-[var(--sf-accent-text)] whitespace-nowrap"
              aria-label={`Cash $${hud.cash}`}
            >
              ${hud.cash}
            </span>
          </div>

          <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num">
            <span className="text-[var(--sf-text-muted)] uppercase">WAVE</span>
            <span className="font-bold text-[var(--sf-text)] whitespace-nowrap">
              {waveBadgeLabel}
            </span>
          </div>
        </div>

        {/* Prominent Green START WAVE / CALL WAVE CTA */}
        <button
          type="button"
          tabIndex={-1}
          data-testid="call-wave-btn"
          disabled={callDisabled}
          onClick={(e) => {
            e.currentTarget.blur();
            onCallWave();
          }}
          className={`relative overflow-hidden w-full min-h-[38px] px-2 rounded-lg border font-display text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-1 transition-colors ${
            callDisabled
              ? 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-dim)] cursor-not-allowed'
              : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white shadow-md'
          }`}
        >
          {callCd > 0 && (
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 bg-[var(--sf-backdrop)]"
              style={{ width: `${cdPct}%` }}
            />
          )}
          <Play className="relative z-10 w-3.5 h-3.5 shrink-0 fill-current" aria-hidden="true" />
          <span className="relative z-10 whitespace-nowrap">
            {callCd > 0 ? `WAIT ${callCd.toFixed(1)}s` : callLabel}
          </span>
        </button>

        {/* AUTO: ON/OFF Toggle */}
        <button
          type="button"
          tabIndex={-1}
          data-testid="auto-wave-btn"
          aria-pressed={hud.autoWave}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleAutoWave();
          }}
          className={`w-full min-h-[30px] px-2 rounded-md border font-mono-num text-[10px] font-bold uppercase tracking-wide flex items-center justify-between transition-colors ${
            hud.autoWave
              ? 'bg-[var(--sf-success-soft)] border-[var(--sf-success-border)] text-[var(--sf-success-text)]'
              : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-muted)]'
          }`}
        >
          <span>AUTO</span>
          <span>{hud.autoWave ? 'ON' : 'OFF'}</span>
        </button>

        {/* Speed Pills + Pause */}
        <div className="flex items-center gap-1">
          <div className="flex-1 grid grid-cols-4 gap-0.5">
            {COMPACT_SPEEDS.map((spd) => {
              const active = !isPaused && hud.speed === spd;
              return (
                <button
                  key={spd}
                  type="button"
                  tabIndex={-1}
                  data-testid={`landscape-speed-${spd}`}
                  aria-pressed={active}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSetSpeed(spd);
                  }}
                  className={`h-8 rounded-md border font-mono-num text-[10px] font-bold transition-colors ${
                    active
                      ? 'bg-[var(--sf-accent)] border-[var(--sf-accent-border)] text-[var(--sf-accent-fg)]'
                      : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
                  }`}
                >
                  {spd}x
                </button>
              );
            })}
          </div>
          <button
            type="button"
            tabIndex={-1}
            data-testid="emergency-pause-btn"
            aria-pressed={isPaused}
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            title={isPaused ? 'Resume' : 'Pause'}
            aria-label={isPaused ? 'Resume game' : 'Pause game'}
            className={`w-8 h-8 shrink-0 rounded-md border flex items-center justify-center transition-colors ${
              isPaused
                ? 'bg-[var(--sf-warning-soft)] border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]'
                : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
            }`}
          >
            {isPaused ? (
              <Play className="w-3.5 h-3.5 shrink-0 fill-current" aria-hidden="true" />
            ) : (
              <Pause className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Contextual Selected-Tower Card */}
        {inspectedTower && inspectedDef && (
          <div
            data-testid="landscape-selected-tower"
            className="rounded-lg border border-[var(--sf-accent-border)] bg-[var(--sf-surface-2)] p-1.5 space-y-1.5"
          >
            <div className="flex items-center gap-1.5">
              <div className="shrink-0 w-6 h-6 flex items-center justify-center">
                <TowerSpriteCanvas
                  towerId={inspectedTower.towerId}
                  tier={(inspectedTower.trackRanks?.uniquePerk ?? 0) + 1}
                  pathId={inspectedTower.trackRanks?.perkPath ?? 'none'}
                  size={24}
                />
              </div>
              <span className="flex-1 min-w-0 font-display text-[11px] font-bold text-[var(--sf-text)] truncate">
                {inspectedDef.name}
              </span>
              <button
                type="button"
                tabIndex={-1}
                data-testid="landscape-deselect-tower-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCloseInspection();
                }}
                aria-label="Close selected tower"
                className="w-6 h-6 shrink-0 flex items-center justify-center rounded border border-[var(--sf-border)] bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-text-muted)]"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              tabIndex={-1}
              data-testid="landscape-upgrade-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenUpgrades();
              }}
              className="w-full min-h-[30px] px-2 rounded-md border border-[var(--sf-accent-border)] bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-accent-text)] font-display text-[11px] font-extrabold uppercase tracking-wide flex items-center justify-center gap-1"
            >
              <ArrowUpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Upgrades</span>
            </button>

            <div className="grid grid-cols-2 gap-1">
              {showPriorityBtn && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="landscape-priority-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onCyclePriority();
                  }}
                  className="min-h-[28px] px-1 rounded-md border border-[var(--sf-border)] bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-text-secondary)] font-mono-num text-[9px] font-bold uppercase truncate"
                >
                  {PRIORITY_LABEL[inspectedTower.targetPriority]}
                </button>
              )}

              {(canReaimMortar || canReaimSpotlight) && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="landscape-reaim-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (canReaimMortar) {
                      onBeginMortarRetarget();
                    } else {
                      onBeginSpotlightReaim();
                    }
                  }}
                  className="min-h-[28px] px-1 rounded-md border border-[var(--sf-warning-border)] bg-[var(--sf-warning-soft)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-warning-text)] font-mono-num text-[9px] font-bold uppercase flex items-center justify-center gap-0.5"
                >
                  <Crosshair className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                  <span>Re-Aim</span>
                </button>
              )}

              <button
                type="button"
                tabIndex={-1}
                data-testid="landscape-sell-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSellTower();
                }}
                className={`${
                  !showPriorityBtn && !canReaimMortar && !canReaimSpotlight
                    ? 'col-span-2'
                    : ''
                } min-h-[28px] px-1 rounded-md border border-[var(--sf-danger-border)] bg-[var(--sf-danger-soft)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-danger-text)] font-mono-num text-[9px] font-bold uppercase flex items-center justify-center gap-0.5`}
              >
                <Trash2 className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                <span>+${inspectedTower.sellRefund}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Pinned bottom footer: optional ADMIN badge + compact FPS pill */}
      <div className="shrink-0 pt-1 border-t border-[var(--sf-border)] flex items-center justify-between gap-1">
        {adminMode ? (
          <span
            data-testid="hud-admin-badge"
            title="Admin Mode active"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-500/60 text-[var(--sf-admin-text)] font-mono-num text-[9px] font-extrabold uppercase whitespace-nowrap"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-fuchsia-500 shrink-0" />
            <span>ADMIN</span>
          </span>
        ) : (
          <span className="font-mono-num text-[9px] uppercase text-[var(--sf-text-dim)] truncate">
            {hud.levelName}
          </span>
        )}

        <span
          className="ml-auto font-mono-num text-[9px] font-bold text-[var(--sf-text-secondary)] bg-[var(--sf-surface-2)] border border-[var(--sf-border)] rounded px-1.5 py-0.5 whitespace-nowrap"
          aria-label={`Performance ${hud.fps} FPS and ${hud.activeEnemies} active enemies`}
        >
          <span
            className={
              hud.fps >= 50
                ? 'text-emerald-500'
                : hud.fps >= 30
                  ? 'text-amber-500'
                  : 'text-red-500'
            }
          >
            {hud.fps}
          </span>{' '}
          FPS · {hud.activeEnemies}
        </span>
      </div>
    </aside>
  );
};
