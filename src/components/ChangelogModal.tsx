import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Compass,
  PauseCircle,
  ScrollText,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CHANGELOG,
  CURRENT_SERIES_NAME,
  CURRENT_VERSION,
  ChangelogType,
  ROADMAP,
  RoadmapMilestone,
  RoadmapStatus,
  getRoadmapStatusGroups,
  parseChangelogHighlightSegments,
} from '../config/changelog';
import { ReadAllNotificationsButton } from './NotificationDot';

interface ChangelogModalProps {
  inMatch: boolean;
  totalUnreadCount?: number;
  onMarkAllRead?: () => void;
  onClose: () => void;
}

const TYPE_BADGE_STYLES: Record<ChangelogType, string> = {
  Major:
    'bg-[var(--sf-warning-soft)] border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]',
  Update:
    'bg-[var(--sf-log-system-soft)] border-[var(--sf-log-system-border)] text-[var(--sf-log-system)]',
  Fix:
    'bg-[var(--sf-success-soft)] border-[var(--sf-success-border)] text-[var(--sf-success-text)]',
};

const ROADMAP_BADGE_STYLES: Record<RoadmapStatus, string> = {
  done:
    'bg-[var(--sf-success-soft)] border-[var(--sf-success-border)] text-[var(--sf-success-text)]',
  next:
    'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]',
  planned:
    'bg-[var(--sf-log-system-soft)] border-[var(--sf-log-system-border)] text-[var(--sf-log-system)]',
  parked:
    'bg-[var(--sf-surface-3)] border-[var(--sf-border-strong)] text-[var(--sf-text-muted)]',
};

const ROADMAP_CARD_STYLES: Record<RoadmapStatus, string> = {
  done: 'bg-[var(--sf-surface)] border-[var(--sf-border)]',
  next: 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)]',
  planned: 'bg-[var(--sf-surface)]/80 border-[var(--sf-border)]',
  parked: 'bg-[var(--sf-surface-2)]/70 border-[var(--sf-border)] opacity-85',
};

const RoadmapNodeIcon: React.FC<{ status: RoadmapMilestone['status'] }> = ({
  status,
}) => {
  if (status === 'done') {
    return (
      <span className="relative z-10 w-6 h-6 rounded-full flex items-center justify-center shrink-0 bg-[var(--sf-success-soft)] border border-[var(--sf-success-border)] text-[var(--sf-success-text)]">
        <Check className="w-3.5 h-3.5 stroke-[2.8]" />
      </span>
    );
  }
  if (status === 'next') {
    return (
      <span className="relative z-10 w-6 h-6 rounded-full flex items-center justify-center shrink-0 bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] shadow-sm">
        <Sparkles className="w-3.5 h-3.5" />
      </span>
    );
  }
  if (status === 'planned') {
    return (
      <span className="relative z-10 w-6 h-6 rounded-full flex items-center justify-center shrink-0 bg-[var(--sf-log-system-soft)] border border-[var(--sf-log-system-border)] text-[var(--sf-log-system)]">
        <Clock className="w-3.5 h-3.5" />
      </span>
    );
  }
  return (
    <span className="relative z-10 w-6 h-6 rounded-full flex items-center justify-center shrink-0 bg-[var(--sf-surface-3)] border border-[var(--sf-border-strong)] text-[var(--sf-text-muted)]">
      <PauseCircle className="w-3.5 h-3.5" />
    </span>
  );
};

const HighlightedBullet: React.FC<{ text: string }> = ({ text }) => {
  const segments = parseChangelogHighlightSegments(text);
  return (
    <li>
      {segments.map((seg, i) => {
        if (seg.tone === 'combat') {
          return (
            <strong
              key={i}
              data-highlight="combat"
              className="font-bold text-[var(--sf-log-combat)]"
            >
              {seg.text}
            </strong>
          );
        }
        if (seg.tone === 'system') {
          return (
            <strong
              key={i}
              data-highlight="system"
              className="font-bold text-[var(--sf-log-system)]"
            >
              {seg.text}
            </strong>
          );
        }
        return <React.Fragment key={i}>{seg.text}</React.Fragment>;
      })}
    </li>
  );
};

/**
 * Responsive 2-column Update Log & Dynamic Roadmap Panel (`v0.11.11-alpha`).
 * - Desktop: Changelog left, Dynamic Roadmap right.
 * - Mobile (390x844): 48px+ tab switcher so players can jump straight to Updates or Roadmap.
 */
export const ChangelogModal: React.FC<ChangelogModalProps> = ({
  inMatch,
  totalUnreadCount = 0,
  onMarkAllRead,
  onClose,
}) => {
  const [mobilePane, setMobilePane] = useState<'changelog' | 'roadmap'>('changelog');
  const roadmapGroups = useMemo(() => getRoadmapStatusGroups(ROADMAP), []);

  return (
    <div
      data-testid="changelog-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-[var(--sf-backdrop)]"
      role="dialog"
      aria-modal="true"
      aria-label="Update Log and Roadmap"
    >
      <div className="w-full max-w-5xl max-h-[92dvh] flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[var(--sf-surface-2)] border-b border-[var(--sf-border)] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <ScrollText className="w-5 h-5 text-[var(--sf-log-system)] shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-xl font-bold tracking-wide text-[var(--sf-text)] leading-tight">
                  Update Log &amp; Roadmap
                </h2>
                <span
                  data-testid="changelog-version-pill"
                  data-series={CURRENT_SERIES_NAME}
                  className="sf-series-badge font-mono-num text-[11px] font-bold text-[var(--sf-accent-text)] border rounded-full px-2.5 py-0.5"
                >
                  {CURRENT_VERSION} · {CURRENT_SERIES_NAME}
                </span>
              </div>
              <p className="text-xs text-[var(--sf-text-muted)]">
                {CHANGELOG.length} builds · {ROADMAP.length} roadmap items
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onMarkAllRead && totalUnreadCount > 0 && (
              <ReadAllNotificationsButton
                unseenCount={totalUnreadCount}
                onReadAll={onMarkAllRead}
                testId="read-all-updates-btn"
              />
            )}
            <button
              type="button"
              data-testid="close-changelog-btn"
              onClick={onClose}
              aria-label="Close Update Log"
              className="w-12 h-12 flex items-center justify-center rounded-xl bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mobile-Only View Switcher (48px+ touch targets) */}
        <div
          role="tablist"
          aria-label="Changelog and Roadmap View"
          className="lg:hidden grid grid-cols-2 gap-1.5 p-2 bg-[var(--sf-surface-2)] border-b border-[var(--sf-border)] shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'changelog'}
            data-testid="mobile-tab-changelog"
            onClick={() => setMobilePane('changelog')}
            className={`min-h-[48px] rounded-xl font-display text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 border transition-colors ${
              mobilePane === 'changelog'
                ? 'bg-[var(--sf-accent)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                : 'bg-[var(--sf-surface)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
            }`}
          >
            <ScrollText className="w-4 h-4 shrink-0" />
            <span>Updates ({CHANGELOG.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'roadmap'}
            data-testid="mobile-tab-roadmap"
            onClick={() => setMobilePane('roadmap')}
            className={`min-h-[48px] rounded-xl font-display text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 border transition-colors ${
              mobilePane === 'roadmap'
                ? 'bg-[var(--sf-accent)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                : 'bg-[var(--sf-surface)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
            }`}
          >
            <Compass className="w-4 h-4 shrink-0" />
            <span>Roadmap ({ROADMAP.length})</span>
          </button>
        </div>

        {/* Responsive 2-Column Body */}
        <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* Left Column: Punchy Colour-Coded Release History */}
          <div
            data-testid="changelog-scroll-body"
            className={`${
              mobilePane === 'changelog' ? 'block' : 'hidden lg:block'
            } h-full overflow-y-auto overscroll-contain p-3.5 sm:p-5 space-y-3 lg:border-r lg:border-[var(--sf-border)]`}
          >
            {/* Compact Inline Colour Legend */}
            <div
              data-testid="changelog-color-legend"
              className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-3 py-2 rounded-lg bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[11px] font-mono-num text-[var(--sf-text-muted)]"
            >
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full bg-[var(--sf-log-combat)] shrink-0"
                />
                <span className="font-bold text-[var(--sf-log-combat)]">Red</span>
                <span>= Combat/Turret</span>
              </span>
              <span aria-hidden="true" className="text-[var(--sf-text-dim)]">
                ·
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full bg-[var(--sf-log-system)] shrink-0"
                />
                <span className="font-bold text-[var(--sf-log-system)]">Blue</span>
                <span>= System Fix</span>
              </span>
            </div>

            {CHANGELOG.map((entry, idx) => (
              <section
                key={entry.version}
                data-testid={`changelog-entry-${entry.version}`}
                className={`rounded-xl border p-3.5 sm:p-4 ${
                  idx === 0
                    ? 'bg-[var(--sf-surface-2)] border-[var(--sf-accent-border)]'
                    : 'bg-[var(--sf-surface-2)]/70 border-[var(--sf-border)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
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

                <ul className="space-y-1.5 text-xs sm:text-[13px] text-[var(--sf-text-secondary)] leading-relaxed pl-4 list-disc marker:text-[var(--sf-text-dim)]">
                  {entry.changes.map((line, lineIdx) => (
                    <HighlightedBullet key={lineIdx} text={line} />
                  ))}
                </ul>
              </section>
            ))}
          </div>

          {/* Right Column: Dynamic Grouped Roadmap */}
          <aside
            data-testid="roadmap-journey-panel"
            aria-label="Development Roadmap"
            className={`${
              mobilePane === 'roadmap' ? 'block' : 'hidden lg:block'
            } h-full overflow-y-auto overscroll-contain p-3.5 sm:p-5 bg-[var(--sf-surface-2)]/60 space-y-4`}
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--sf-border)]">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" />
                <h3 className="font-display text-base font-extrabold uppercase tracking-wider text-[var(--sf-text)]">
                  Dynamic Roadmap
                </h3>
              </div>
              <span className="font-mono-num text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-muted)]">
                Live Sync
              </span>
            </div>

            {roadmapGroups.map((group) => (
              <section
                key={group.status}
                data-testid={`roadmap-group-${group.status}`}
                className="space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border font-mono-num text-[10px] font-extrabold uppercase tracking-wider ${ROADMAP_BADGE_STYLES[group.status]}`}
                  >
                    {group.label}
                  </span>
                  <span className="font-mono-num text-[11px] font-semibold text-[var(--sf-text-muted)]">
                    {group.items.length}
                  </span>
                </div>

                <ul className="space-y-2">
                  {group.items.map((item) => (
                    <li
                      key={item.id}
                      data-testid={`roadmap-milestone-${item.id}`}
                      data-status={item.status}
                      className={`rounded-xl border p-2.5 flex items-start gap-2.5 ${ROADMAP_CARD_STYLES[item.status]}`}
                    >
                      <RoadmapNodeIcon status={item.status} />
                      <div className="min-w-0 flex-1">
                        <h4 className="font-display text-sm font-bold text-[var(--sf-text)] leading-tight">
                          {item.title}
                        </h4>
                        <p className="text-[11px] text-[var(--sf-text-muted)] leading-snug mt-0.5">
                          {item.description}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </aside>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-2.5 bg-[var(--sf-surface-2)] border-t border-[var(--sf-border)] shrink-0">
          <span className="text-xs text-[var(--sf-text-muted)] truncate">
            {inMatch
              ? 'Game stays paused when you close this window.'
              : 'Swarmfront Alpha · Newest builds shown first.'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 rounded-xl bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-xs font-bold uppercase tracking-wider min-h-[48px] shrink-0"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
