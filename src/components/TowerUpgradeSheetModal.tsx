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
import { TOWER_BY_ID } from '../config/towers';
import {
  InspectedTowerInfo,
  PlayerModifiers,
  TowerStatTrackDef,
  TowerTrackId,
} from '../config/types';
import {
  MAX_PERK_TRACK_RANK,
  MAX_STAT_TRACK_RANK,
  formatTrackStatValue,
  getNextTrackUpgradeCost,
  normalizeTrackRanks,
} from '../engine/towerTracks';
import { computeTrackPreviewDelta } from '../engine/upgradePreview';
import { TowerPreviewCanvas } from './TowerPreviewCanvas';

interface TowerUpgradeSheetModalProps {
  inspected: InspectedTowerInfo;
  cash: number;
  modifiers: PlayerModifiers;
  onUpgradeTrack: (trackId: TowerTrackId) => void;
  onPreviewTrackChange?: (trackId: TowerTrackId | null) => void;
  onSell: () => void;
  onClose: () => void;
}

function getTrackMeta(trackId: TowerStatTrackDef['id']) {
  if (trackId === 'damage') {
    return {
      icon: <Swords className="w-3.5 h-3.5 text-rose-400 shrink-0" />,
      pipColor: 'bg-rose-400',
      ghostPipColor: 'bg-rose-400/55 ring-1 ring-rose-300 animate-pulse',
      activeRowBorder: 'border-rose-400/75 bg-[#1a1520]',
      previewDeltaColor: 'text-rose-200',
    };
  }
  if (trackId === 'fireRate') {
    return {
      icon: <Gauge className="w-3.5 h-3.5 text-emerald-400 shrink-0" />,
      pipColor: 'bg-emerald-400',
      ghostPipColor: 'bg-emerald-400/55 ring-1 ring-emerald-300 animate-pulse',
      activeRowBorder: 'border-emerald-400/75 bg-[#102022]',
      previewDeltaColor: 'text-emerald-200',
    };
  }
  return {
    icon: <Crosshair className="w-3.5 h-3.5 text-sky-400 shrink-0" />,
    pipColor: 'bg-sky-400',
    ghostPipColor: 'bg-sky-400/55 ring-1 ring-sky-300 animate-pulse',
    activeRowBorder: 'border-sky-400/75 bg-[#101e2e]',
    previewDeltaColor: 'text-sky-200',
  };
}

/**
 * Paused Tower Info & Upgrade Sheet with:
 * - Live DPR-aware mini-canvas turret preview matching current rotation & previewed evolution
 * - 2-stage Tap-to-Preview / Tap-to-Confirm upgrade flow (even insufficient-funds tracks can preview!)
 * - Glowing ghost bar extensions & live main-canvas ghost range/cone/scatter outlines
 * - Solid translucent scrim (no backdrop-blur over live 60 FPS canvas).
 */
export const TowerUpgradeSheetModal: React.FC<TowerUpgradeSheetModalProps> = ({
  inspected,
  cash,
  modifiers,
  onUpgradeTrack,
  onPreviewTrackChange,
  onSell,
  onClose,
}) => {
  const [previewTrack, setPreviewTrack] = useState<TowerTrackId | null>(null);

  const def = TOWER_BY_ID[inspected.towerId];

  // Clear preview if selected tower changes or if the previewed track reaches max rank
  useEffect(() => {
    setPreviewTrack(null);
  }, [inspected.instanceId]);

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

  // Sync active preview track to main canvas ghost overlay
  useEffect(() => {
    onPreviewTrackChange?.(previewTrack);
    return () => {
      onPreviewTrackChange?.(null);
    };
  }, [previewTrack, onPreviewTrackChange]);

  if (!def || !def.tracks || inspected.isBarricade) return null;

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
    if (previewTrack !== trackId) {
      // Tap 1: Enter Preview (allowed even with insufficient funds so players can inspect next tier!)
      setPreviewTrack(trackId);
      return;
    }
    // Tap 2: Confirm purchase (disabled cleanly if insufficient funds)
    if (!canAfford) return;
    onUpgradeTrack(trackId);
    setPreviewTrack(null);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 transition-colors duration-150 ${
        previewTrack ? 'bg-[#070b10]/30' : 'bg-[#070b10]/52'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={`${def.name} Upgrade and Info Sheet`}
      onClick={onClose}
    >
      <div
        data-testid="tower-upgrade-sheet"
        className="w-full max-w-lg max-h-[92vh] flex flex-col bg-[#0f1722] border border-[#2a3b4f] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Live Mini-Canvas Turret Preview */}
        <div className="flex items-start justify-between gap-3 px-4 py-3.5 border-b border-[#1f2d3e] bg-[#121c29]">
          <div className="flex items-center gap-3.5 min-w-0">
            <TowerPreviewCanvas
              towerId={def.id}
              trackRanks={ranks}
              angle={inspected.angle}
              previewTrack={previewTrack}
              size={84}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-lg font-extrabold text-slate-100 leading-none">
                  {def.name}
                </h2>
                <span
                  data-testid="sheet-upgrades-badge"
                  className="font-mono-num text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/45 text-sky-300"
                >
                  {inspected.totalUpgradesPurchased}/{inspected.maxUpgradesPossible} UPGRADES
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-400 flex-wrap">
                <span>{def.shortRole}</span>
                <span>·</span>
                <span className="font-mono-num text-slate-300">
                  {inspected.kills.toLocaleString()} kills
                </span>
                <span>·</span>
                <span
                  data-testid="sheet-cash-readout"
                  className="font-mono-num font-bold text-amber-300"
                >
                  Cash ${cash.toLocaleString()}
                </span>
              </div>

              {/* Active Preview Status Banner */}
              <div className="mt-1.5 min-h-[18px]">
                {activeDelta ? (
                  <div
                    data-testid="sheet-preview-banner"
                    className={`inline-flex items-center gap-1.5 text-[11px] font-mono-num font-semibold ${
                      activeDelta.trackId === 'uniquePerk'
                        ? 'text-amber-300'
                        : 'text-sky-300'
                    }`}
                  >
                    <Eye className="w-3 h-3 shrink-0" />
                    <span>
                      {activeDelta.trackId === 'uniquePerk'
                        ? `Previewing Perk ${activeDelta.nextRank}/${MAX_PERK_TRACK_RANK}`
                        : `Previewing ${
                            def.tracks[activeDelta.trackId].name
                          } Lv ${activeDelta.nextRank}/${MAX_STAT_TRACK_RANK}`}
                      {!activeDelta.canAfford ? ' (Need Cash)' : ' — Tap Confirm'}
                    </span>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400">
                    Tap any track once to preview stats &amp; visual evolution.
                  </p>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            data-testid="sheet-close-x-btn"
            onClick={onClose}
            aria-label="Close upgrade sheet"
            className="w-9 h-9 rounded-lg bg-[#192434] hover:bg-[#233247] border border-[#2d3f54] text-slate-300 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div
          className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3"
          onClick={() => {
            if (previewTrack) setPreviewTrack(null);
          }}
        >
          <p className="text-xs text-slate-300 leading-relaxed">{def.description}</p>

          {/* Tactical Telemetry Chips with Live Current -> Previewed Delta */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-num">
            {isMortar ? (
              <>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/12 border border-emerald-400/40 text-emerald-200">
                  <Crosshair className="w-3 h-3 text-emerald-400" />
                  Scatter ±{inspected.mortarScatterRadius ?? 70}u
                  {activeDelta?.scatterChanged && (
                    <span className="font-bold text-amber-300">
                      → ±{Math.round(activeDelta.previewStats.scatterRadius)}u
                    </span>
                  )}
                  {' · '}Splash {inspected.mortarSplashRadius ?? 68}u
                  {activeDelta?.splashExpanded && (
                    <span className="font-bold text-emerald-300">
                      → {Math.round(activeDelta.previewStats.splashRadius)}u
                    </span>
                  )}
                </span>
                {inspected.minRange !== null && (
                  <span
                    data-testid="sheet-mortar-min-range"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/15 border border-rose-400/45 text-rose-200 font-bold"
                  >
                    Min Range: {Math.round(inspected.minRange)}u
                  </span>
                )}
              </>
            ) : isRailgun ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500/15 border border-indigo-400/45 text-indigo-200">
                <Crosshair className="w-3 h-3 text-indigo-300" />
                Locked Cone · 80/20 Taper
                {activeDelta?.rangeExpanded && (
                  <span className="font-bold text-amber-300">
                    · Range {Math.round(activeDelta.currentStats.range)}u →{' '}
                    {Math.round(activeDelta.previewStats.range)}u
                  </span>
                )}
              </span>
            ) : def.archetype === 'flamethrower' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-orange-500/15 border border-orange-400/45 text-orange-200">
                <Flame className="w-3 h-3 text-orange-400" />
                Thermal Cone · Ignores Shields
                {activeDelta?.rangeExpanded && (
                  <span className="font-bold text-emerald-300">
                    · {Math.round(activeDelta.currentStats.range)}u →{' '}
                    {Math.round(activeDelta.previewStats.range)}u
                  </span>
                )}
              </span>
            ) : activeDelta?.rangeExpanded ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/45 text-sky-200 font-bold">
                <Crosshair className="w-3 h-3 text-sky-300" />
                Range {Math.round(activeDelta.currentStats.range)}u →{' '}
                {Math.round(activeDelta.previewStats.range)}u
              </span>
            ) : null}

            <span
              data-testid="sheet-invested-readout"
              className="px-2 py-0.5 rounded bg-[#15202e] border border-[#2a3b4f] text-slate-300"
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
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isMaxed) {
                      setPreviewTrack(isPreviewed ? null : track.id);
                    }
                  }}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border transition-colors ${
                    isPreviewed
                      ? meta.activeRowBorder
                      : 'bg-[#121c29] border-[#243447] hover:border-[#354b66]'
                  } ${!isMaxed ? 'cursor-pointer' : ''}`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#1b293b] border border-[#30455e] text-slate-300 shrink-0">
                          {track.letter}
                        </span>
                        {meta.icon}
                        <span className="font-display text-xs sm:text-sm font-bold text-slate-100 truncate">
                          {track.name}
                        </span>
                      </div>
                      <span
                        data-testid={`track-rank-${track.id}`}
                        className="font-mono-num text-[11px] font-bold text-slate-300 shrink-0"
                      >
                        Lv {rank}
                        {isPreviewed && !isMaxed && (
                          <span className="text-emerald-300">→{rank + 1}</span>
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
                                  : 'bg-[#1f2c3c]'
                            }`}
                          />
                        );
                      })}
                    </div>

                    {/* Current -> Next Stat Readout */}
                    <div className="font-mono-num text-[11px] text-slate-200 flex items-center gap-1.5 flex-wrap">
                      <span className={isPreviewed ? 'text-slate-400' : 'font-semibold'}>
                        {currentLabel}
                      </span>
                      {nextLabel ? (
                        <>
                          <span className="text-slate-500">→</span>
                          <span
                            className={`font-bold ${
                              isPreviewed
                                ? 'text-emerald-300 bg-emerald-500/15 border border-emerald-400/45 px-1.5 py-0.5 rounded'
                                : 'text-emerald-300/90'
                            }`}
                          >
                            {nextLabel}
                          </span>
                        </>
                      ) : (
                        <span className="text-[10px] font-bold uppercase text-amber-300">
                          MAXED
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 2-Stage Action Controls: Tap 1 Preview -> Tap 2 Confirm ($Cost) */}
                  <div
                    className="flex items-center gap-1.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isPreviewed && !isMaxed && (
                      <button
                        type="button"
                        data-testid={`cancel-preview-${track.id}-btn`}
                        onClick={() => setPreviewTrack(null)}
                        aria-label={`Cancel ${track.name} preview`}
                        className="w-8 h-10 rounded-lg bg-[#192434] hover:bg-[#233247] border border-[#32465e] text-slate-300 flex items-center justify-center"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid={`upgrade-track-${track.id}-btn`}
                      disabled={isMaxed || (isPreviewed && !canAfford)}
                      onClick={() =>
                        handleTrackPrimaryAction(track.id, isMaxed, canAfford)
                      }
                      aria-label={
                        isMaxed
                          ? `${track.name} maxed`
                          : isPreviewed
                            ? canAfford
                              ? `Confirm upgrade ${track.name} for $${nextCost}`
                              : `Insufficient cash for ${track.name} ($${nextCost})`
                            : `Preview ${track.name} level ${rank + 1} for $${nextCost}`
                      }
                      className={`min-w-[104px] h-10 px-2.5 rounded-lg font-mono-num text-xs font-extrabold flex items-center justify-center gap-1 transition-colors ${
                        isMaxed
                          ? 'bg-[#17212e] border border-[#2a3b4f] text-amber-300/80 cursor-default'
                          : isPreviewed
                            ? canAfford
                              ? 'bg-emerald-400 hover:bg-emerald-300 active:scale-[0.98] text-slate-950 ring-2 ring-emerald-200/70'
                              : 'bg-[#1b2431] border border-rose-500/45 text-rose-300/80 cursor-not-allowed'
                            : canAfford
                              ? 'bg-[#1a2b3d] hover:bg-[#233a52] border border-emerald-400/55 text-emerald-200'
                              : 'bg-[#16202c] hover:bg-[#1c2938] border border-[#2d3e53] text-slate-300'
                      }`}
                    >
                      {isMaxed ? (
                        <span>MAX</span>
                      ) : isPreviewed ? (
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
              onClick={(e) => {
                e.stopPropagation();
                if (nextPerkTier) {
                  setPreviewTrack(isPerkPreviewed ? null : 'uniquePerk');
                }
              }}
              className={`flex items-center justify-between gap-2.5 px-3 py-3 rounded-xl border transition-colors ${
                isPerkPreviewed
                  ? 'bg-[#261f11] border-amber-400/90'
                  : 'bg-[#1b1912] border-amber-500/45 hover:border-amber-400/70'
              } ${nextPerkTier ? 'cursor-pointer' : ''}`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 shrink-0">
                      D
                    </span>
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="font-display text-xs sm:text-sm font-bold text-amber-100 truncate">
                      {perkConfig.name}
                    </span>
                  </div>
                  <span
                    data-testid="track-rank-uniquePerk"
                    className="font-mono-num text-[11px] font-bold text-amber-300 shrink-0"
                  >
                    {perkRank}
                    {isPerkPreviewed && nextPerkTier && (
                      <span className="text-amber-200">→{perkRank + 1}</span>
                    )}
                    /{MAX_PERK_TRACK_RANK}
                  </span>
                </div>

                {/* 3-Pip Perk Bar with Glowing Ghost Pip Extension */}
                <div className="grid grid-cols-3 gap-1.5 mb-2">
                  {Array.from({ length: MAX_PERK_TRACK_RANK }).map((_, idx) => {
                    const isOwned = idx < perkRank;
                    const isGhostNext = isPerkPreviewed && Boolean(nextPerkTier) && idx === perkRank;
                    return (
                      <div
                        key={idx}
                        data-ghost-pip={isGhostNext ? 'true' : undefined}
                        className={`h-1.5 rounded-full transition-all ${
                          isOwned
                            ? 'bg-amber-400'
                            : isGhostNext
                              ? 'bg-amber-400/60 ring-1 ring-amber-200 animate-pulse'
                              : 'bg-[#2e291b]'
                        }`}
                      />
                    );
                  })}
                </div>

                {activePerkTier && (
                  <div className="text-[11px] text-amber-200/90 leading-snug mb-1">
                    <span className="text-slate-400">Active: </span>
                    <span className="font-bold text-amber-100">
                      {activePerkTier.name}
                    </span>
                    <span className="text-amber-300/90">
                      {' '}
                      · {activePerkTier.shortTag}
                    </span>
                  </div>
                )}

                {nextPerkTier ? (
                  <p className="text-[11px] text-amber-100/85 leading-snug">
                    <span className="font-bold text-amber-300">
                      {isPerkPreviewed ? 'Previewing' : 'Next'} ({nextPerkTier.rank}/
                      {MAX_PERK_TRACK_RANK}): {nextPerkTier.name}
                    </span>{' '}
                    — {nextPerkTier.description}
                  </p>
                ) : (
                  <p className="text-[11px] font-semibold text-amber-300">
                    All Unique Perk evolutions unlocked.
                  </p>
                )}
              </div>

              <div
                className="flex items-center gap-1.5 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                {isPerkPreviewed && nextPerkTier && (
                  <button
                    type="button"
                    data-testid="cancel-preview-uniquePerk-btn"
                    onClick={() => setPreviewTrack(null)}
                    aria-label="Cancel Unique Perk preview"
                    className="w-8 h-10 rounded-lg bg-[#272114] hover:bg-[#352c1b] border border-amber-500/45 text-amber-200 flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  data-testid="upgrade-track-uniquePerk-btn"
                  disabled={!nextPerkTier || (isPerkPreviewed && !canAffordPerk)}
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
                      : isPerkPreviewed
                        ? canAffordPerk
                          ? `Confirm unlock ${nextPerkTier.name} for $${perkCost}`
                          : `Insufficient cash for ${nextPerkTier.name} ($${perkCost})`
                        : `Preview ${nextPerkTier.name} for $${perkCost}`
                  }
                  className={`min-w-[104px] h-10 px-2.5 rounded-lg font-mono-num text-xs font-extrabold flex items-center justify-center gap-1 transition-colors ${
                    !nextPerkTier
                      ? 'bg-[#242014] border border-amber-500/40 text-amber-300 cursor-default'
                      : isPerkPreviewed
                        ? canAffordPerk
                          ? 'bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 ring-2 ring-amber-200/80'
                          : 'bg-[#221c14] border border-rose-500/45 text-rose-300/80 cursor-not-allowed'
                        : canAffordPerk
                          ? 'bg-[#2a2312] hover:bg-[#3a2f17] border border-amber-400/65 text-amber-200'
                          : 'bg-[#1f1c14] hover:bg-[#2a251a] border border-amber-500/30 text-amber-200/70'
                  }`}
                >
                  {!nextPerkTier ? (
                    <span>MAXED</span>
                  ) : isPerkPreviewed ? (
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
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-[#1f2d3e] bg-[#101824]">
          <button
            type="button"
            data-testid="sheet-sell-btn"
            onClick={onSell}
            aria-label={`Sell ${def.name} for +$${inspected.sellRefund}`}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#27141a] hover:bg-[#381c24] border border-rose-500/50 text-rose-200 text-xs font-bold transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
            <span>Sell (+${inspected.sellRefund.toLocaleString()})</span>
          </button>

          <button
            type="button"
            data-testid="sheet-close-btn"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#1c293a] hover:bg-[#25364c] border border-[#324760] text-slate-100 font-display text-xs font-extrabold uppercase tracking-wider transition-colors"
          >
            Close &amp; Resume
          </button>
        </div>
      </div>
    </div>
  );
};
