import React from 'react';
import {
  ArrowUp,
  Crosshair,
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
import { TowerGlyph } from './TowerGlyph';

interface TowerUpgradeSheetModalProps {
  inspected: InspectedTowerInfo;
  cash: number;
  onUpgradeTrack: (trackId: TowerTrackId) => void;
  onSell: () => void;
  onClose: () => void;
}

function getTrackMeta(trackId: TowerStatTrackDef['id']) {
  if (trackId === 'damage') {
    return {
      icon: <Swords className="w-3.5 h-3.5 text-rose-400 shrink-0" />,
      pipColor: 'bg-rose-400',
    };
  }
  if (trackId === 'fireRate') {
    return {
      icon: <Gauge className="w-3.5 h-3.5 text-emerald-400 shrink-0" />,
      pipColor: 'bg-emerald-400',
    };
  }
  return {
    icon: <Crosshair className="w-3.5 h-3.5 text-sky-400 shrink-0" />,
    pipColor: 'bg-sky-400',
  };
}

/**
 * Paused Tower Info & Upgrade Sheet refactored to 4 independent upgrade tracks:
 * - Track A: Damage (5 tiers)
 * - Track B: Fire Rate (5 tiers)
 * - Track C: Tower-Specific Core Stat (5 tiers)
 * - Track D: Unique Perk & Visual Evolution (3 capped tiers)
 *
 * Uses solid translucent scrim (no backdrop-blur over live 60 FPS canvas).
 */
export const TowerUpgradeSheetModal: React.FC<TowerUpgradeSheetModalProps> = ({
  inspected,
  cash,
  onUpgradeTrack,
  onSell,
  onClose,
}) => {
  const def = TOWER_BY_ID[inspected.towerId];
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

  const isMortar = def.archetype === 'mortar';
  const isRailgun = def.archetype === 'railgun';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#070b10]/82"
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
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-[#1f2d3e] bg-[#121c29]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#182534] border border-[#2d4056] flex items-center justify-center shrink-0">
              <TowerGlyph archetype={def.archetype} className="w-6 h-6" />
            </div>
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
              <div className="flex items-center gap-2 mt-1 text-xs text-slate-400">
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
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3">
          <p className="text-xs text-slate-300 leading-relaxed">{def.description}</p>

          {/* Tactical Telemetry Chips */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-num">
            {isMortar ? (
              <>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/12 border border-emerald-400/40 text-emerald-200">
                  <Crosshair className="w-3 h-3 text-emerald-400" />
                  Range: Global · Scatter ±{inspected.mortarScatterRadius ?? 70}u · Splash{' '}
                  {inspected.mortarSplashRadius ?? 68}u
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
                Locked Cone · LOS Clipped
              </span>
            ) : def.archetype === 'flamethrower' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-orange-500/15 border border-orange-400/45 text-orange-200">
                <Flame className="w-3 h-3 text-orange-400" />
                Thermal Cone · Ignores Frontal Shields
              </span>
            ) : null}

            <span
              data-testid="sheet-invested-readout"
              className="px-2 py-0.5 rounded bg-[#15202e] border border-[#2a3b4f] text-slate-300"
            >
              Invested: ${inspected.totalInvested.toLocaleString()}
            </span>
          </div>

          {/* Tracks A, B, C — Independent 5-Tier Stat Rows */}
          <div className="space-y-2">
            {statTracks.map((track) => {
              const rank = ranks[track.id];
              const isMaxed = rank >= MAX_STAT_TRACK_RANK;
              const nextCost = getNextTrackUpgradeCost(def, ranks, track.id);
              const canAfford = nextCost !== null && cash >= nextCost;
              const currentLabel = formatTrackStatValue(def, track.id, rank);
              const nextLabel = !isMaxed
                ? formatTrackStatValue(def, track.id, rank + 1)
                : null;
              const meta = getTrackMeta(track.id);

              return (
                <div
                  key={track.id}
                  data-testid={`track-row-${track.id}`}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-[#121c29] border border-[#243447]"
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
                        Lv {rank}/{MAX_STAT_TRACK_RANK}
                      </span>
                    </div>

                    {/* 5-Pip Progress Bar */}
                    <div className="grid grid-cols-5 gap-1 mb-1.5">
                      {Array.from({ length: MAX_STAT_TRACK_RANK }).map((_, idx) => (
                        <div
                          key={idx}
                          className={`h-1.5 rounded-full ${
                            idx < rank ? meta.pipColor : 'bg-[#1f2c3c]'
                          }`}
                        />
                      ))}
                    </div>

                    {/* Current -> Next Stat Readout */}
                    <div className="font-mono-num text-[11px] text-slate-200 flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold">{currentLabel}</span>
                      {nextLabel ? (
                        <>
                          <span className="text-slate-500">→</span>
                          <span className="font-bold text-emerald-300">{nextLabel}</span>
                        </>
                      ) : (
                        <span className="text-[10px] font-bold uppercase text-amber-300">
                          MAXED
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Independent Track Upgrade Button */}
                  <button
                    type="button"
                    data-testid={`upgrade-track-${track.id}-btn`}
                    disabled={isMaxed || !canAfford}
                    onClick={() => onUpgradeTrack(track.id)}
                    aria-label={
                      isMaxed
                        ? `${track.name} maxed`
                        : `Upgrade ${track.name} to level ${rank + 1} for $${nextCost}`
                    }
                    className={`shrink-0 min-w-[104px] h-10 px-3 rounded-lg font-mono-num text-xs font-extrabold flex items-center justify-center gap-1 transition-colors ${
                      isMaxed
                        ? 'bg-[#17212e] border border-[#2a3b4f] text-amber-300/80 cursor-default'
                        : canAfford
                          ? 'bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950'
                          : 'bg-[#16202c] border border-[#263547] text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {isMaxed ? (
                      <span>MAX</span>
                    ) : (
                      <>
                        <ArrowUp className="w-3.5 h-3.5 stroke-[2.6]" />
                        <span>${nextCost?.toLocaleString()}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}

            {/* Track D — Unique Perk (3 Capped Tiers + Geometric Visual Evolution) */}
            <div
              data-testid="track-row-uniquePerk"
              className="flex items-center justify-between gap-3 px-3 py-3 rounded-xl bg-[#1b1912] border border-amber-500/45"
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
                    {perkRank}/{MAX_PERK_TRACK_RANK}
                  </span>
                </div>

                {/* 3-Pip Perk Bar */}
                <div className="grid grid-cols-3 gap-1.5 mb-2">
                  {Array.from({ length: MAX_PERK_TRACK_RANK }).map((_, idx) => (
                    <div
                      key={idx}
                      className={`h-1.5 rounded-full ${
                        idx < perkRank ? 'bg-amber-400' : 'bg-[#2e291b]'
                      }`}
                    />
                  ))}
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
                      Next ({nextPerkTier.rank}/{MAX_PERK_TRACK_RANK}): {nextPerkTier.name}
                    </span>{' '}
                    — {nextPerkTier.description}
                  </p>
                ) : (
                  <p className="text-[11px] font-semibold text-amber-300">
                    All Unique Perk evolutions unlocked.
                  </p>
                )}
              </div>

              <button
                type="button"
                data-testid="upgrade-track-uniquePerk-btn"
                disabled={!nextPerkTier || !canAffordPerk}
                onClick={() => onUpgradeTrack('uniquePerk')}
                aria-label={
                  nextPerkTier
                    ? `Unlock ${nextPerkTier.name} for $${perkCost}`
                    : `${perkConfig.name} maxed`
                }
                className={`shrink-0 min-w-[104px] h-10 px-3 rounded-lg font-mono-num text-xs font-extrabold flex items-center justify-center gap-1 transition-colors ${
                  !nextPerkTier
                    ? 'bg-[#242014] border border-amber-500/40 text-amber-300 cursor-default'
                    : canAffordPerk
                      ? 'bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950'
                      : 'bg-[#1f1c14] border border-amber-500/25 text-slate-500 cursor-not-allowed'
                }`}
              >
                {!nextPerkTier ? (
                  <span>MAXED</span>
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
