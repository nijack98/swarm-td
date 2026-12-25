import { Check, RotateCcw, Shield } from 'lucide-react';

interface BarricadeSetupBarProps {
  placed: number;
  allowance: number;
  onReset: () => void;
  onConfirm: () => void;
}

export function BarricadeSetupBar({
  placed,
  allowance,
  onReset,
  onConfirm,
}: BarricadeSetupBarProps) {
  const remaining = Math.max(0, allowance - placed);

  return (
    <div
      data-testid="barricade-setup-bar"
      className="shrink-0 z-30 w-full border-t border-[var(--sf-border-strong)] bg-[var(--sf-surface)]/98 backdrop-blur-md px-3 py-2.5 sm:px-5 sm:py-3 shadow-[0_-8px_24px_rgba(0,0,0,0.28)]"
      style={{ paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))' }}
    >
      <div className="max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="shrink-0 w-10 h-10 rounded-xl bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] flex items-center justify-center">
            <Shield className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wide text-[var(--sf-text)]">
                Trap Blueprints
              </span>
              <span
                data-testid="barricade-setup-counter"
                className="px-2 py-0.5 rounded-md bg-[var(--sf-surface-2)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] font-mono-num text-xs sm:text-sm font-bold"
              >
                Blueprints: {placed} / {allowance}
              </span>
            </div>
            <p className="text-xs text-[var(--sf-text-secondary)] mt-0.5 leading-snug">
              {remaining > 0
                ? `Tap any lane to drop ghost Trap Blueprints (${remaining} left). Blueprints never block paths until activated.`
                : 'All blueprints placed. Tap any blueprint to move it, or confirm to begin deploying turrets.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            data-testid="barricade-setup-reset-btn"
            onClick={onReset}
            disabled={placed === 0}
            className="min-h-[48px] px-3.5 sm:px-4 rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] disabled:opacity-45 disabled:pointer-events-none border border-[var(--sf-border-strong)] text-[var(--sf-text)] font-display text-sm font-bold uppercase tracking-wide flex items-center justify-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            data-testid="barricade-setup-confirm-btn"
            onClick={onConfirm}
            className="flex-1 sm:flex-initial min-h-[52px] px-4 sm:px-6 rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-sm sm:text-base font-extrabold uppercase tracking-wide shadow-lg flex items-center justify-center gap-2 transition-colors"
          >
            <Check className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Confirm &amp; Start Match</span>
          </button>
        </div>
      </div>
    </div>
  );
}
