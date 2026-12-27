import React, { useState } from 'react';
import { Award, Dna, Skull, Trophy, X } from 'lucide-react';
import { LEVEL_DEFS } from '../config/levels';
import { GameMode, SaveData } from '../config/types';
import { getHighScoresForLevelMode } from '../engine/scoring';

interface HighScoreModalProps {
  save: SaveData;
  initialLevelId: string;
  initialMode: GameMode;
  embedded?: boolean;
  onClose?: () => void;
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
 * Supports both standalone modal and embedded Main Menu tab layouts.
 */
export const HighScoreModal: React.FC<HighScoreModalProps> = ({
  save,
  initialLevelId,
  initialMode,
  embedded = false,
  onClose,
}) => {
  const [levelId, setLevelId] = useState(initialLevelId);
  const [mode, setMode] = useState<GameMode>(initialMode);

  const selectedLevel =
    LEVEL_DEFS.find((l) => l.id === levelId) ?? LEVEL_DEFS[0];
  const entries = getHighScoresForLevelMode(save, selectedLevel.id, mode);

  const panel = (
    <div
      data-testid={embedded ? 'high-score-tab-panel' : 'high-score-modal-panel'}
      className={
        embedded
          ? 'w-full flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-xl overflow-hidden'
          : 'w-full max-w-2xl max-h-[88vh] flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] rounded-xl shadow-2xl overflow-hidden'
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 bg-[var(--sf-surface-2)] border-b border-[var(--sf-border)] shrink-0">
        <div className="flex items-center gap-2.5">
          <Trophy className="w-5 h-5 text-[var(--sf-accent-text)] shrink-0" />
          <div>
            <h2 className="font-display text-xl font-bold tracking-wide text-[var(--sf-text)] leading-tight">
              Leaderboards
            </h2>
            <p className="text-xs text-[var(--sf-text-muted)]">
              Top 5 runs per sector &amp; mode ranked by Biomass harvested
            </p>
          </div>
        </div>

        {!embedded && onClose && (
          <button
            type="button"
            data-testid="close-high-scores-btn"
            onClick={onClose}
            aria-label="Close Leaderboards"
            className="w-12 h-12 flex items-center justify-center rounded-lg bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Filters: Sector + Mode */}
      <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-[var(--sf-border)] space-y-2.5 shrink-0">
        <div
          className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 max-h-32 sm:max-h-none overflow-y-auto pr-0.5"
          role="group"
          aria-label="Filter Leaderboards by Sector"
        >
          {LEVEL_DEFS.map((lvl) => (
            <button
              key={lvl.id}
              type="button"
              onClick={() => setLevelId(lvl.id)}
              title={`Sector ${lvl.index + 1}: ${lvl.name}`}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold truncate transition-colors min-h-[38px] text-left sm:text-center ${
                lvl.id === selectedLevel.id
                  ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] text-[var(--sf-accent-text)]'
                  : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)] text-[var(--sf-text-secondary)] hover:border-[var(--sf-border-strong)]'
              }`}
            >
              <span className="font-mono-num opacity-75 mr-1">{lvl.index + 1}.</span>
              <span>{lvl.name}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="grid grid-cols-3 sm:flex items-center w-full sm:w-auto bg-[var(--sf-surface-2)] border border-[var(--sf-border)] rounded-xl p-1 gap-1">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`px-3 py-2 rounded-lg text-[13px] font-semibold transition-colors min-h-[44px] ${
                  mode === m.id
                    ? m.id === 'hardcore'
                      ? 'bg-red-600 text-white'
                      : m.id === 'endless'
                        ? 'bg-violet-600 text-white'
                        : 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                    : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {mode === 'endless' && (
            <span className="text-xs font-mono-num text-violet-500 font-semibold">
              Star 5 Target:{' '}
              {selectedLevel.challenges.endlessBiomassThreshold.toLocaleString()}{' '}
              Biomass
            </span>
          )}
        </div>
      </div>

      {/* Leaderboard Rows */}
      <div className={`p-4 sm:p-5 ${embedded ? '' : 'flex-1 overflow-y-auto'}`}>
        {entries.length === 0 ? (
          <div className="py-10 text-center bg-[var(--sf-surface-2)] border border-[var(--sf-border)] rounded-xl px-4">
            <Skull className="w-8 h-8 text-[var(--sf-text-dim)] mx-auto mb-2" />
            <div className="text-sm font-semibold text-[var(--sf-text)] mb-1">
              No Combat Records Yet
            </div>
            <p className="text-[13px] text-[var(--sf-text-muted)]">
              Deploy into {selectedLevel.name} ({mode}) to record your first Biomass harvest.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {entries.map((entry, idx) => (
              <div
                key={`${entry.dateIso}-${idx}`}
                data-testid={`highscore-row-${idx + 1}`}
                className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border ${
                  idx === 0
                    ? 'bg-emerald-500/[0.08] border-emerald-500/55'
                    : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono-num text-xs font-extrabold shrink-0 ${
                      idx === 0
                        ? 'bg-[var(--sf-bio)] text-white'
                        : idx === 1
                          ? 'bg-[var(--sf-surface-3)] border border-[var(--sf-border-strong)] text-[var(--sf-text)]'
                          : idx === 2
                            ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                            : 'bg-[var(--sf-surface-3)] text-[var(--sf-text-muted)]'
                    }`}
                  >
                    #{idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-mono-num text-base font-extrabold text-[var(--sf-bio-text)]">
                        <Dna className="w-3.5 h-3.5 shrink-0" />
                        {(entry.biomass ?? 0).toLocaleString()} Biomass
                      </span>
                      {idx === 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[var(--sf-accent-text)] bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] px-1.5 py-0.5 rounded">
                          <Award className="w-3 h-3" />
                          Best
                        </span>
                      )}
                      {entry.victory && (
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--sf-bio-text)] bg-emerald-500/15 border border-emerald-500/35 px-1.5 py-0.5 rounded">
                          Clear
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[var(--sf-text-muted)] font-mono-num">
                      {(entry.kills ?? 0).toLocaleString()} Kills · Wave{' '}
                      {entry.waveReached ?? 0}
                    </div>
                  </div>
                </div>

                <div className="text-xs font-mono-num text-[var(--sf-text-dim)] shrink-0">
                  {formatShortDate(entry.dateIso)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  if (embedded) return panel;

  return (
    <div
      data-testid="high-score-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[var(--sf-backdrop)]"
      role="dialog"
      aria-modal="true"
      aria-label="High Score Board"
    >
      {panel}
    </div>
  );
};
