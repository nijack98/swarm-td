import React from 'react';
import { Check, Compass, History, Sparkles, X } from 'lucide-react';
import {
  CHANGELOG,
  CURRENT_VERSION,
  ChangelogType,
  ROADMAP,
  RoadmapMilestone,
} from '../config/changelog';

interface ChangelogModalProps {
  inMatch: boolean;
  onClose: () => void;
}

const TYPE_BADGE_STYLES: Record<ChangelogType, string> = {
  Major: 'bg-amber-500/15 border-amber-500/50 text-amber-500',
  Update: 'bg-[var(--sf-secondary-soft)] border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]',
  Fix: 'bg-emerald-500/15 border-emerald-500/50 text-emerald-500',
};

const RoadmapNodeIcon: React.FC<{ status: RoadmapMilestone['status'] }> = ({
  status,
}) => {
  if (status === 'done') {
    return (
      <span
        className="relative z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 shadow-sm"
        style={{
          backgroundColor: 'var(--sf-roadmap-done)',
          color: 'var(--sf-accent-fg)',
        }}
      >
        <Check className="w-3.5 h-3.5 stroke-[3]" />
      </span>
    );
  }

  if (status === 'current') {
    return (
      <span className="relative z-10 w-7 h-7 flex items-center justify-center shrink-0">
        <span
          aria-hidden="true"
          className="animate-roadmap-pulse absolute inset-0 rounded-full"
          style={{
            backgroundColor: 'var(--sf-accent-soft)',
            border: '2px solid var(--sf-accent)',
          }}
        />
        <span
          className="relative w-7 h-7 rounded-full flex items-center justify-center shadow-md"
          style={{
            backgroundColor: 'var(--sf-accent)',
            color: 'var(--sf-accent-fg)',
          }}
        >
          <Sparkles className="w-3.5 h-3.5" />
        </span>
      </span>
    );
  }

  return (
    <span
      className="relative z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 border-2 bg-[var(--sf-surface)]"
      style={{
        borderColor: 'var(--sf-roadmap-upcoming)',
      }}
    >
      <span
        className="w-2 h-2 rounded-full"
        style={{ backgroundColor: 'var(--sf-roadmap-upcoming)' }}
      />
    </span>
  );
};

/**
 * Responsive 2-column Update Log & Visual Roadmap Journey Panel (`v0.9.2-alpha`).
 * Left column: scrollable release history. Right column (desktop) / stacked section (mobile): 7-milestone roadmap.
 */
export const ChangelogModal: React.FC<ChangelogModalProps> = ({
  inMatch,
  onClose,
}) => {
  return (
    <div
      data-testid="changelog-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[var(--sf-backdrop)]"
      role="dialog"
      aria-modal="true"
      aria-label="Update Log and Roadmap"
    >
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 bg-[var(--sf-surface-2)] border-b border-[var(--sf-border)] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <History className="w-5 h-5 text-[var(--sf-secondary-text)] shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-xl font-bold tracking-wide text-[var(--sf-text)] leading-tight">
                  Update Log &amp; Roadmap
                </h2>
                <span className="font-mono-num text-[11px] font-bold text-[var(--sf-accent-text)] bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] rounded px-2 py-0.5">
                  {CURRENT_VERSION}
                </span>
              </div>
              <p className="text-xs text-[var(--sf-text-muted)]">
                Release history ({CHANGELOG.length} builds) &amp; visual campaign milestone journey
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-changelog-btn"
            onClick={onClose}
            aria-label="Close Update Log"
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Responsive 2-Column Body */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_330px]">
          {/* Left Column: Release History */}
          <div
            data-testid="changelog-scroll-body"
            className="p-4 sm:p-5 space-y-3 lg:overflow-y-auto lg:border-r lg:border-[var(--sf-border)]"
          >
            {CHANGELOG.map((entry, idx) => (
              <section
                key={entry.version}
                data-testid={`changelog-entry-${entry.version}`}
                className={`rounded-lg border p-3.5 sm:p-4 ${
                  idx === 0
                    ? 'bg-[var(--sf-surface-2)] border-[var(--sf-accent-border)]'
                    : 'bg-[var(--sf-surface-2)]/70 border-[var(--sf-border)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono-num text-sm font-bold text-[var(--sf-text)]">
                      {entry.version}
                    </span>
                    <span
                      className={`text-[10px] font-mono-num font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${TYPE_BADGE_STYLES[entry.type]}`}
                    >
                      {entry.type}
                    </span>
                    <span className="text-[10px] font-mono-num uppercase tracking-wider text-[var(--sf-text-muted)] bg-[var(--sf-surface-3)] border border-[var(--sf-border)] px-1.5 py-0.5 rounded">
                      {entry.stage}
                    </span>
                  </div>
                  {idx === 0 && (
                    <span className="text-[10px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-accent-text)]">
                      Current Build
                    </span>
                  )}
                </div>

                <h3 className="font-display text-base sm:text-lg font-bold text-[var(--sf-text)] leading-snug mb-2">
                  {entry.title}
                </h3>

                <ul className="space-y-1.5 text-xs text-[var(--sf-text-secondary)] leading-relaxed pl-4 list-disc marker:text-[var(--sf-text-dim)]">
                  {entry.changes.map((line, lineIdx) => (
                    <li key={lineIdx}>{line}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          {/* Right Column: Visual Roadmap Journey Panel */}
          <aside
            data-testid="roadmap-journey-panel"
            aria-label="Development Roadmap"
            className="p-4 sm:p-5 bg-[var(--sf-surface-2)]/60 border-t lg:border-t-0 border-[var(--sf-border)] lg:overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2 mb-4 pb-2.5 border-b border-[var(--sf-border)]">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" />
                <h3 className="font-display text-base font-extrabold uppercase tracking-wider text-[var(--sf-text)]">
                  Visual Roadmap
                </h3>
              </div>
              <span className="font-mono-num text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-muted)]">
                {ROADMAP.length} Phases
              </span>
            </div>

            <ol className="relative">
              {ROADMAP.map((milestone, idx) => {
                const isLast = idx === ROADMAP.length - 1;
                const isDone = milestone.status === 'done';
                const isCurrent = milestone.status === 'current';

                return (
                  <li
                    key={milestone.id}
                    data-testid={`roadmap-milestone-${milestone.id}`}
                    data-status={milestone.status}
                    className={`relative flex items-start gap-3 ${isLast ? 'pb-0' : 'pb-4'}`}
                  >
                    {/* Seamless full-height vertical connector line directly spanning node-to-node */}
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className="absolute left-[13px] top-7 bottom-0 w-0 pointer-events-none"
                        style={{
                          borderLeftWidth: '2px',
                          borderLeftStyle: isDone ? 'solid' : 'dashed',
                          borderLeftColor: isDone
                            ? 'var(--sf-roadmap-line)'
                            : 'var(--sf-roadmap-upcoming)',
                        }}
                      />
                    )}

                    <RoadmapNodeIcon status={milestone.status} />

                    <div
                      className={`flex-1 min-w-0 rounded-lg border p-2.5 ${
                        isCurrent
                          ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)]'
                          : isDone
                            ? 'bg-[var(--sf-surface)] border-[var(--sf-border)]'
                            : 'bg-[var(--sf-surface)]/55 border-[var(--sf-border)] opacity-85'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 flex-wrap mb-0.5">
                        <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[var(--sf-text-muted)]">
                          Phase 0{idx + 1}
                        </span>
                        {isCurrent ? (
                          <span
                            data-testid="roadmap-you-are-here"
                            className="font-mono-num text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]"
                          >
                            You Are Here
                          </span>
                        ) : isDone ? (
                          <span className="font-mono-num text-[9px] font-bold uppercase tracking-wider text-emerald-500">
                            Completed
                          </span>
                        ) : (
                          <span className="font-mono-num text-[9px] font-bold uppercase tracking-wider text-[var(--sf-text-dim)]">
                            Upcoming
                          </span>
                        )}
                      </div>
                      <h4 className="font-display text-sm font-bold text-[var(--sf-text)] leading-tight mb-0.5">
                        {milestone.title}
                      </h4>
                      <p className="text-[11px] text-[var(--sf-text-muted)] leading-snug">
                        {milestone.description}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </aside>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[var(--sf-surface-2)] border-t border-[var(--sf-border)] shrink-0">
          <span className="text-xs text-[var(--sf-text-muted)]">
            {inMatch
              ? 'Simulation remains paused when you close the Update Log.'
              : 'Swarmfront Alpha · Newest builds shown first.'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-xs font-bold uppercase tracking-wider min-h-[38px]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
