import React from 'react';
import { CheckCheck } from 'lucide-react';

interface NotificationDotProps {
  /** True when rendered on top of a filled `--sf-accent` active button so contrast stays sharp across all 12 themes. */
  onAccentFill?: boolean;
  testId?: string;
  className?: string;
}

/**
 * Subtle, theme-aware notification dot using only CSS theme variables.
 */
export const NotificationDot: React.FC<NotificationDotProps> = ({
  onAccentFill = false,
  testId,
  className = '',
}) => (
  <span
    aria-hidden="true"
    data-testid={testId}
    className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 transition-transform ${
      onAccentFill
        ? 'bg-[var(--sf-surface)] ring-2 ring-[var(--sf-accent-fg)]/40'
        : 'bg-[var(--sf-accent)] ring-2 ring-[var(--sf-surface)]'
    } ${className}`}
  />
);

interface NewItemPillProps {
  label?: string;
  testId?: string;
  className?: string;
}

/**
 * Compact per-card unseen indicator inside Main Menu tabs so players can see
 * and clear individual notifications without guessing.
 */
export const NewItemPill: React.FC<NewItemPillProps> = ({
  label = 'New',
  testId,
  className = '',
}) => (
  <span
    data-testid={testId}
    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] font-mono-num text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${className}`}
  >
    <span
      aria-hidden="true"
      className="w-1.5 h-1.5 rounded-full bg-[var(--sf-accent)] shrink-0"
    />
    <span>{label}</span>
  </span>
);

interface ReadAllNotificationsButtonProps {
  unseenCount: number;
  onReadAll: () => void;
  testId?: string;
  className?: string;
}

/**
 * Compact, theme-aware 48px+ "Read All" action button placed at the top of each
 * Main Menu tab section on both PC and Mobile.
 */
export const ReadAllNotificationsButton: React.FC<ReadAllNotificationsButtonProps> = ({
  unseenCount,
  onReadAll,
  testId = 'read-all-notifications-btn',
  className = '',
}) => {
  const hasUnseen = unseenCount > 0;
  return (
    <button
      type="button"
      onClick={() => {
        if (hasUnseen) {
          onReadAll();
        }
      }}
      disabled={!hasUnseen}
      data-testid={testId}
      aria-label={
        hasUnseen
          ? `Mark all ${unseenCount} notifications in this tab as read`
          : 'All notifications in this tab are read'
      }
      className={`min-h-[48px] px-3.5 rounded-xl border inline-flex items-center justify-center gap-2 text-xs font-extrabold uppercase tracking-wider transition shrink-0 ${
        hasUnseen
          ? 'bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] backdrop-blur-sm active:scale-[0.98] cursor-pointer'
          : 'sf-glass-subtle border-[var(--sf-border)] text-[var(--sf-text-secondary)] opacity-90 cursor-default'
      } ${className}`}
    >
      {hasUnseen ? (
        <NotificationDot className="w-2 h-2" />
      ) : (
        <CheckCheck className="w-3.5 h-3.5 shrink-0" />
      )}
      <span>{hasUnseen ? `Read All (${unseenCount})` : 'All Read'}</span>
    </button>
  );
};
