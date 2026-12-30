import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  Check,
  Dna,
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
  LOADOUT_TOWER_DEFS,
  MAX_LOADOUT_SLOTS,
  canDeployLoadout,
  clearLoadoutSlot,
  getEquippedTowerIds,
  getLoadoutSlotUnlockCost,
  toggleTowerInLoadout,
} from '../config/loadout';
import { TOWER_BY_ID } from '../config/towers';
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

const MODE_LABELS: Record<GameMode, string> = {
  normal: 'Normal',
  hardcore: 'Hardcore',
  endless: 'Endless',
};

/**
 * Pre-Level Setup & 8-Slot Loadout Overlay (`v0.12.1-alpha`).
 * - Condensed 3-column Mini Armoury fitting all 10 turrets cleanly on desktop & 390x844 mobile.
 * - Pure tap/click-to-toggle loadout assignment (zero drag-and-drop, zero duplicates).
 * - Slots 1–4 open by default; Slots 5–8 unlock sequentially with Stars
 *   (single-click on PC, two-stage confirm on mobile).
 * - Compact inline Biomass upgrade panel synced directly with the main Armoury.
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

  const [pendingConfirm, setPendingConfirm] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState<string | null>(null);
  const [upgradeTowerId, setUpgradeTowerId] = useState<string | null>(null);

  const handleLoadoutSlotTap = (slotIdx: number) => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    setNoticeText(null);

    if (slotIdx >= unlockedSlots) {
      const canBuy = canUnlockLoadoutSlot(save, slotIdx);
      const confirmKey = `slot:${slotIdx}`;
      if (adminMode || !canBuy) {
        audio.playError();
        if (!adminMode && slotIdx === unlockedSlots) {
          const cost = getLoadoutSlotUnlockCost(slotIdx + 1);
          setNoticeText(`Need ${cost}★ to unlock Slot ${slotIdx + 1}.`);
        }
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

    // Tapping an equipped unlocked slot toggles it off
    if (loadout[slotIdx]) {
      setPendingConfirm(null);
      const next = clearLoadoutSlot(loadout, slotIdx, unlockedSlots, unlockedTowers);
      onUpdateLoadout(next);
      audio.playMenuToggle(false);
      getSharedHaptics().uiTap();
    }
  };

  const handleToggleTower = (towerId: string) => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    setPendingConfirm(null);

    const result = toggleTowerInLoadout(
      loadout,
      towerId,
      unlockedSlots,
      unlockedTowers
    );

    if (result.action === 'full') {
      audio.playError();
      getSharedHaptics().uiTap();
      setNoticeText('Loadout Full — tap an equipped turret to free a slot.');
      return;
    }

    if (result.action === 'equipped' || result.action === 'removed') {
      setNoticeText(null);
      onUpdateLoadout(result.nextLoadout);
      audio.playMenuToggle(result.action === 'equipped');
      getSharedHaptics().uiTap();
    }
  };

  const handleUnlockTowerClick = (towerId: string) => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    setNoticeText(null);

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

  const canDeploy = canDeployLoadout(loadout, unlockedSlots, unlockedTowers);
  const upgradeTowerDef = upgradeTowerId ? TOWER_BY_ID[upgradeTowerId] : null;
  const upgradeTracks = upgradeTowerId
    ? TURRET_UPGRADES_BY_TOWER[upgradeTowerId] ?? []
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pre-Level Setup"
      data-testid="pre-level-setup-modal"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[var(--sf-backdrop)] p-2 sm:p-4 overflow-hidden select-none"
    >
      {/* Top Header */}
      <div className="shrink-0 w-full max-w-4xl mx-auto rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] px-3 py-2 sm:px-4 sm:py-2.5 shadow-xl flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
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
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="font-display text-base sm:text-xl font-extrabold uppercase tracking-wide text-[var(--sf-text)] truncate">
                Pre-Level Setup
              </h2>
              <span className="px-1.5 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] font-mono-num text-[10px] font-bold text-[var(--sf-accent-text)] uppercase">
                {MODE_LABELS[mode]}
              </span>
            </div>
            <div className="text-[11px] text-[var(--sf-text-muted)] truncate">
              {level.name}
              {level.mapSizeLabel ? ` · ${level.mapSizeLabel}` : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            data-testid="prelevel-stars"
            className="inline-flex items-center gap-1 px-2 h-9 rounded-lg bg-[var(--sf-surface-2)] border border-[var(--sf-border)] font-mono-num text-xs font-extrabold text-[var(--sf-star-text)]"
          >
            <StarGlyph filled className="w-3.5 h-3.5" />
            <span>{adminMode ? '∞' : availableStars}</span>
          </div>
          <div
            data-testid="prelevel-biomass"
            className="inline-flex items-center gap-1 px-2 h-9 rounded-lg bg-[var(--sf-surface-2)] border border-[var(--sf-border)] font-mono-num text-xs font-extrabold text-[var(--sf-bio-text)]"
          >
            <Dna className="w-3.5 h-3.5" />
            <span>{adminMode ? '∞' : availableBiomass.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Main Scrollable Content: 8-Slot Loadout + Condensed 3-Column Mini Armoury */}
      <div className="flex-1 min-h-0 w-full max-w-4xl mx-auto my-2 overflow-y-auto overscroll-contain space-y-2.5 pr-0.5">
        {/* 8-Slot Loadout Strip */}
        <section
          aria-label="8-Slot Loadout"
          data-testid="prelevel-loadout-section"
          className="rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] p-2.5 sm:p-3.5 shadow-lg space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h3 className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wide text-[var(--sf-text)]">
              Loadout ({equippedIds.length}/{unlockedSlots} Active · 8 Max)
            </h3>
            <span className="text-[11px] text-[var(--sf-text-muted)]">
              {isPcDesktop
                ? 'Click a turret below to toggle. Click locked slots to buy.'
                : 'Tap a turret to toggle. Tap locked slots twice to buy.'}
            </span>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
            {Array.from({ length: MAX_LOADOUT_SLOTS }).map((_, slotIdx) => {
              const isUnlockedSlot = slotIdx < unlockedSlots;
              const isNextLocked = slotIdx === unlockedSlots && !adminMode;
              const starCost = getLoadoutSlotUnlockCost(slotIdx + 1);
              const affordable = canUnlockLoadoutSlot(save, slotIdx);
              const confirmKey = `slot:${slotIdx}`;
              const isArmed = pendingConfirm === confirmKey;
              const towerId = isUnlockedSlot ? loadout[slotIdx] : null;
              const tower = towerId ? TOWER_BY_ID[towerId] : null;
              const keyLabel = isPcDesktop
                ? formatKeybindLabel(pcKeybinds[PC_KEYBIND_SLOT_IDS[slotIdx]])
                : `#${slotIdx + 1}`;

              return (
                <button
                  key={slotIdx}
                  type="button"
                  data-testid={`loadout-slot-${slotIdx + 1}`}
                  data-unlocked={isUnlockedSlot ? 'true' : 'false'}
                  data-tower-id={towerId ?? ''}
                  onClick={() => handleLoadoutSlotTap(slotIdx)}
                  className={`relative flex flex-col items-center justify-center rounded-xl border min-h-[62px] px-1 py-1 transition-colors ${
                    !isUnlockedSlot
                      ? isArmed
                        ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)]'
                        : isNextLocked && affordable
                          ? 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-star-border)]'
                          : 'bg-[var(--sf-surface-2)]/65 border-[var(--sf-border)] opacity-75'
                      : tower
                        ? 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-danger-soft)] border-[var(--sf-accent-border)]'
                        : 'bg-[var(--sf-surface-2)]/60 border-dashed border-[var(--sf-border-strong)]'
                  }`}
                >
                  <span className="absolute top-0.5 left-1 font-mono-num text-[9px] font-bold text-[var(--sf-text-muted)]">
                    {keyLabel}
                  </span>

                  {isUnlockedSlot && tower ? (
                    <>
                      <X
                        aria-hidden="true"
                        className="absolute top-1 right-1 w-3 h-3 text-[var(--sf-text-dim)]"
                      />
                      <TowerSpriteCanvas
                        towerId={tower.id}
                        tier={1}
                        size={26}
                        className="mt-1.5 pointer-events-none"
                      />
                      <span className="text-[10px] font-bold text-[var(--sf-text)] truncate max-w-full leading-tight">
                        {tower.name}
                      </span>
                    </>
                  ) : isUnlockedSlot ? (
                    <span className="text-[10px] font-semibold text-[var(--sf-text-dim)]">
                      Empty
                    </span>
                  ) : (
                    <div className="flex flex-col items-center gap-0.5 mt-1">
                      <Lock className="w-3 h-3 text-[var(--sf-text-muted)]" />
                      <span className="font-mono-num text-[10px] font-extrabold text-[var(--sf-star-text)]">
                        {isArmed ? 'Confirm?' : `${starCost}★`}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {noticeText && (
            <div
              role="alert"
              data-testid="prelevel-loadout-notice"
              className="rounded-lg border border-[var(--sf-warning-border)] bg-[var(--sf-warning-soft)] px-2.5 py-1.5 text-xs font-bold text-[var(--sf-warning-text)] text-center"
            >
              {noticeText}
            </div>
          )}
        </section>

        {/* Condensed 3-Column Mini Armoury (fits all 10 turrets cleanly on desktop & mobile) */}
        <section
          aria-label="Mini Armoury"
          data-testid="prelevel-mini-armory"
          className="rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] p-2.5 sm:p-3.5 shadow-lg space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wide text-[var(--sf-text)]">
              Mini Armoury
            </h3>
            <span className="text-[11px] text-[var(--sf-text-muted)]">
              Tap to equip / remove
            </span>
          </div>

          <div
            data-testid="mini-armory-grid"
            className="grid grid-cols-3 gap-1.5 sm:gap-2"
          >
            {LOADOUT_TOWER_DEFS.map((tower) => {
              const isUnlocked = adminMode || unlockedTowers.includes(tower.id);
              const equippedSlotIdx = loadout.findIndex(
                (id, i) => i < unlockedSlots && id === tower.id
              );
              const isEquipped = equippedSlotIdx !== -1;
              const canUnlockThisTower = !adminMode && canUnlockTower(save, tower.id);
              const unlockConfirmKey = `tower:${tower.id}`;
              const unlockArmed = pendingConfirm === unlockConfirmKey;
              const hasBioTracks = (TURRET_UPGRADES_BY_TOWER[tower.id]?.length ?? 0) > 0;
              const isUpgradingThis = upgradeTowerId === tower.id;

              if (!isUnlocked) {
                return (
                  <button
                    key={tower.id}
                    type="button"
                    disabled={!canUnlockThisTower}
                    data-testid={`mini-armory-card-${tower.id}`}
                    data-unlocked="false"
                    onClick={() => handleUnlockTowerClick(tower.id)}
                    className={`relative flex flex-col items-center justify-center rounded-xl border min-h-[76px] px-1.5 py-2 transition-colors ${
                      unlockArmed
                        ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)]'
                        : canUnlockThisTower
                          ? 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-star-border)]'
                          : 'bg-[var(--sf-surface-2)]/70 border-[var(--sf-border)] opacity-75 cursor-not-allowed'
                    }`}
                  >
                    <Lock className="w-3 h-3 text-[var(--sf-text-muted)] absolute top-1.5 right-1.5" />
                    <TowerSpriteCanvas
                      towerId={tower.id}
                      tier={1}
                      size={28}
                      locked
                      className="opacity-25 blur-[1.5px] pointer-events-none"
                    />
                    <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-tight text-[var(--sf-text-muted)] truncate max-w-full mt-0.5">
                      CLASSIFIED
                    </span>
                    <span className="font-mono-num text-[10px] font-extrabold text-[var(--sf-star-text)]">
                      {unlockArmed ? 'Confirm?' : `${tower.starUnlockCost}★`}
                    </span>
                  </button>
                );
              }

              return (
                <div
                  key={tower.id}
                  data-testid={`mini-armory-card-${tower.id}`}
                  data-unlocked="true"
                  data-equipped={isEquipped ? 'true' : 'false'}
                  className={`relative flex flex-col rounded-xl border overflow-hidden transition-colors ${
                    isEquipped
                      ? 'bg-[var(--sf-accent-soft)]/55 border-[var(--sf-accent)]'
                      : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)]'
                  }`}
                >
                  <button
                    type="button"
                    data-testid={`mini-armory-toggle-${tower.id}`}
                    onClick={() => handleToggleTower(tower.id)}
                    aria-pressed={isEquipped}
                    aria-label={`${isEquipped ? 'Remove' : 'Equip'} ${tower.name}`}
                    className="flex flex-col items-center justify-center w-full min-h-[76px] px-1.5 py-2 text-center"
                  >
                    {isEquipped ? (
                      <span
                        data-testid={`mini-armory-badge-${tower.id}`}
                        className="absolute top-1 right-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] font-mono-num text-[9px] font-extrabold leading-none"
                      >
                        <Check className="w-2.5 h-2.5" />
                        S{equippedSlotIdx + 1}
                      </span>
                    ) : (
                      <span className="absolute top-1 right-1 text-[var(--sf-text-dim)]">
                        {tower.placementType === 'water' && (
                          <Waves className="w-3 h-3 text-[var(--sf-secondary-text)]" />
                        )}
                        {tower.placementType === 'barricade' && (
                          <Shield className="w-3 h-3 text-[var(--sf-accent-text)]" />
                        )}
                      </span>
                    )}

                    <TowerSpriteCanvas
                      towerId={tower.id}
                      tier={1}
                      size={30}
                      className="pointer-events-none"
                    />
                    <span className="font-display text-[11px] sm:text-xs font-bold text-[var(--sf-text)] truncate max-w-full leading-tight mt-0.5">
                      {tower.name}
                    </span>
                    <span className="font-mono-num text-[10px] font-bold text-[var(--sf-accent-text)] leading-tight">
                      ${tower.buildCost}
                    </span>
                  </button>

                  {hasBioTracks && (
                    <button
                      type="button"
                      data-testid={`mini-armory-upgrade-toggle-${tower.id}`}
                      onClick={() =>
                        setUpgradeTowerId((prev) =>
                          prev === tower.id ? null : tower.id
                        )
                      }
                      aria-label={`Permanent upgrades for ${tower.name}`}
                      className={`w-full min-h-[28px] border-t flex items-center justify-center gap-1 text-[10px] font-mono-num font-bold transition-colors ${
                        isUpgradingThis
                          ? 'bg-[var(--sf-bio-soft)] border-[var(--sf-bio-border)] text-[var(--sf-bio-text)]'
                          : 'bg-[var(--sf-surface)]/80 border-[var(--sf-border)] text-[var(--sf-bio-text)] hover:bg-[var(--sf-surface-hover)]'
                      }`}
                    >
                      <Dna className="w-3 h-3 shrink-0" />
                      <span>{isUpgradingThis ? 'Hide' : 'Upgrades'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Compact Inline Upgrade Panel (synced directly with main Armoury) */}
          {upgradeTowerDef && upgradeTracks.length > 0 && (
            <div
              data-testid="mini-armory-upgrade-drawer"
              className="rounded-xl border border-[var(--sf-bio-border)] bg-[var(--sf-surface-2)] p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <TowerSpriteCanvas towerId={upgradeTowerDef.id} tier={1} size={24} />
                  <span className="font-display text-xs sm:text-sm font-extrabold uppercase text-[var(--sf-text)] truncate">
                    {upgradeTowerDef.name} · Permanent Upgrades
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setUpgradeTowerId(null)}
                  aria-label="Close upgrades panel"
                  className="w-9 h-9 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] flex items-center justify-center text-[var(--sf-text-muted)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                {upgradeTracks.map((track) => {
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
                      className={`min-h-[48px] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-left transition-colors ${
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
            </div>
          )}
        </section>
      </div>

      {/* Bottom Deploy Bar */}
      <div
        className="shrink-0 w-full max-w-4xl mx-auto rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] px-3 py-2 sm:px-4 sm:py-2.5 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        <div
          data-testid="prelevel-deploy-status"
          className={`text-xs font-semibold ${
            canDeploy
              ? 'text-[var(--sf-text-muted)]'
              : 'text-[var(--sf-warning-text)]'
          }`}
        >
          {canDeploy
            ? `Ready with ${equippedIds.length} equipped ${equippedIds.length === 1 ? 'turret' : 'turrets'}.`
            : 'Select at least 1 turret to deploy'}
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
    </div>
  );
};
