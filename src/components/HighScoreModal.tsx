import React, { useState } from 'react';
import { Award, Dna, Skull, Trophy, X } from 'lucide-react';
import { LEVEL_DEFS } from '../config/levels';
import { GameMode, SaveData } from '../config/types';
import { getHighScoresForLevelMode } from '../engine/scoring';

interface HighScoreModalProps {
  save: SaveData;
  initialLevelId: string;
  initialMode: GameMode;
  onClose: () => void;
}

const MODES: { id: GameMode; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'hardcore', label: 'Hardcore' },
  { id: 'endless', label: 'Endless' },
];

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '—';
  }
}

/**
 * Per-Level & Per-Mode Top-5 High Score Board ranked by Biomass harvested.
 */
export const HighScoreModal: React.FC<HighScoreModalProps> = ({
  save,
  initialLevelId,
  initialMode,
  onClose,
}) => {
  const [levelId, setLevelId] = useState(initialLevelId);
  const [mode, setMode] = useState<GameMode>(initialMode);

  const selectedLevel =
    LEVEL_DEFS.find((l) => l.id === levelId) ?? LEVEL_DEFS[0];
  const entries = getHighScoresForLevelMode(save, selectedLevel.id, mode);

  return (
    <div
      data-testid="high-score-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#070a0f]/86"
      role="dialog"
      aria-modal="true"
      aria-label="High Score Board"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-[#111821] border border-[#2a394b] rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 bg-[#0d131b] border-b border-[#223041] shrink-0">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-display text-xl font-bold tracking-wide text-slate-100 leading-tight">
                High Score Board
              </h2>
              <p className="text-xs text-slate-400">
                Top 5 runs per sector &amp; mode ranked by Biomass harvested
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-high-scores-btn"
            onClick={onClose}
            aria-label="Close High Score Board"
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#192431] hover:bg-[#233244] border border-[#2c3d51] text-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filters: Sector + Mode */}
        <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-[#1d2836] space-y-2.5 shrink-0">
          <div className="grid grid-cols-3 gap-2">
            {LEVEL_DEFS.map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => setLevelId(lvl.id)}
                className={`px-2.5 py-2 rounded-lg border text-xs font-bold truncate transition-colors min-h-[38px] ${
                  lvl.id === selectedLevel.id
                    ? 'bg-[#1c2938] border-amber-400 text-amber-300'
                    : 'bg-[#0e151e] border-[#223041] text-slate-300 hover:border-slate-500'
                }`}
              >
                {lvl.index + 1}. {lvl.name}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center bg-[#0c1219] border border-[#223041] rounded-lg p-0.5">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors min-h-[32px] ${
                    mode === m.id
                      ? m.id === 'hardcore'
                        ? 'bg-red-600 text-white'
                        : m.id === 'endless'
                          ? 'bg-violet-600 text-white'
                          : 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {mode === 'endless' && (
              <span className="text-[11px] font-mono-num text-violet-300">
                Star 5 Target:{' '}
                {selectedLevel.challenges.endlessBiomassThreshold.toLocaleString()}{' '}
                Biomass
              </span>
            )}
          </div>
        </div>

        {/* Leaderboard Rows */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {entries.length === 0 ? (
            <div className="py-10 text-center bg-[#0c1219] border border-[#1d2836] rounded-lg">
              <Skull className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <div className="text-sm font-semibold text-slate-300 mb-1">
                No Combat Records Yet
              </div>
              <p className="text-xs text-slate-500">
                Deploy into {selectedLevel.name} ({mode}) to record your first Biomass harvest.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {entries.map((entry, idx) => (
                <div
                  key={`${entry.dateIso}-${idx}`}
                  data-testid={`highscore-row-${idx + 1}`}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border ${
                    idx === 0
                      ? 'bg-[#132222] border-emerald-400/55'
                      : 'bg-[#0e151f] border-[#212f40]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-md flex items-center justify-center font-mono-num text-xs font-extrabold shrink-0 ${
                        idx === 0
                          ? 'bg-emerald-400 text-slate-950'
                          : idx === 1
                            ? 'bg-slate-300 text-slate-950'
                            : idx === 2
                              ? 'bg-amber-700/80 text-amber-100'
                              : 'bg-[#182230] text-slate-400'
                      }`}
                    >
                      #{idx + 1}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 font-mono-num text-base font-extrabold text-emerald-300">
                          <Dna className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          {(entry.biomass ?? 0).toLocaleString()} Biomass
                        </span>
                        {idx === 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-300 bg-amber-500/15 border border-amber-400/35 px-1.5 py-0.5 rounded">
                            <Award className="w-3 h-3" />
                            Best
                          </span>
                        )}
                        {entry.victory && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 px-1.5 py-0.5 rounded">
                            Clear
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono-num">
                        {(entry.kills ?? 0).toLocaleString()} Kills · Wave{' '}
                        {entry.waveReached ?? 0}
                      </div>
                    </div>
                  </div>

                  <div className="text-[11px] font-mono-num text-slate-500 shrink-0">
                    {formatShortDate(entry.dateIso)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
