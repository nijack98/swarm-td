import React from 'react';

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
