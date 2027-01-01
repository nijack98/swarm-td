import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lock, RotateCcw, UserCheck } from 'lucide-react';
import { AUTH_PROVIDER_SLOTS } from '../config/authProviders';
import { CURRENT_VERSION } from '../config/changelog';

interface AuthGateScreenProps {
  /** Called when the player taps the active Login as Tester button. */
  onLoginAsTester: () => void;
  /** Called when the player taps Replay Intro to watch /intro.mp4 again. */
  onReplayIntro: () => void;
}

/**
 * Placeholder Login / Register Front Page (`auth` boot phase).
 * Uses strictly `--sf-*` CSS theme variables so Tactical Dark and Daylight stay
 * crisp and readable, with safe-area padding and landscape compact support.
 */
export const AuthGateScreen: React.FC<AuthGateScreenProps> = ({
  onLoginAsTester,
  onReplayIntro,
}) => {
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  const exitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => setVisible(true));
    let mq: MediaQueryList | null = null;
    const sync = () => {
      if (mq) setReducedMotion(mq.matches);
    };
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      sync();
      mq.addEventListener?.('change', sync);
    }
    return () => {
      window.cancelAnimationFrame(raf);
      mq?.removeEventListener?.('change', sync);
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  const handleTesterClick = useCallback(() => {
    if (exiting) return;
    setExiting(true);
    const delay = reducedMotion ? 80 : 220;
    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      onLoginAsTester();
    }, delay);
  }, [exiting, onLoginAsTester, reducedMotion]);

  const testerSlot = AUTH_PROVIDER_SLOTS.find((s) => s.id === 'tester')!;
  const upcomingSlots = AUTH_PROVIDER_SLOTS.filter((s) => s.id !== 'tester');

  return (
    <div
      data-testid="auth-gate-screen"
      style={{
        paddingTop: 'max(12px, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(12px, env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'max(12px, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(12px, env(safe-area-inset-right, 0px))',
        opacity: exiting ? 0 : visible ? 1 : 0,
        transition: `opacity ${reducedMotion ? 80 : 280}ms ease-out`,
      }}
      className="fixed inset-0 z-40 h-[100dvh] w-full overflow-y-auto bg-[var(--sf-bg)] text-[var(--sf-text)] flex flex-col items-center justify-center"
    >
      <div className="w-full max-w-md [@media(orientation:landscape)_and_(max-height:600px)]:max-w-2xl my-auto rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] shadow-2xl p-5 sm:p-6 [@media(orientation:landscape)_and_(max-height:600px)]:p-4 space-y-5 [@media(orientation:landscape)_and_(max-height:600px)]:space-y-3">
        {/* Branding Header + Alpha Version Badge */}
        <header className="text-center space-y-1.5 [@media(orientation:landscape)_and_(max-height:600px)]:space-y-1">
          <div className="inline-flex items-center justify-center gap-2 flex-wrap">
            <h1 className="font-display text-4xl sm:text-5xl [@media(orientation:landscape)_and_(max-height:600px)]:text-3xl font-black tracking-[0.12em] uppercase text-[var(--sf-text)] leading-none">
              SWARMFRONT
            </h1>
            <span
              data-testid="auth-version-badge"
              className="px-2 py-0.5 rounded-md border border-[var(--sf-accent-border)] bg-[var(--sf-accent-soft)] text-[var(--sf-accent-text)] font-mono-num text-[11px] font-bold tracking-wide whitespace-nowrap"
            >
              {CURRENT_VERSION}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[var(--sf-text-secondary)]">
            Tactical Swarm Tower Defense · Early Access Preview
          </p>
        </header>

        {/* Active Primary Action + Disabled Future Providers */}
        <div className="space-y-3.5 [@media(orientation:landscape)_and_(max-height:600px)]:grid [@media(orientation:landscape)_and_(max-height:600px)]:grid-cols-2 [@media(orientation:landscape)_and_(max-height:600px)]:gap-4 [@media(orientation:landscape)_and_(max-height:600px)]:space-y-0 [@media(orientation:landscape)_and_(max-height:600px)]:items-start">
          {/* Primary Active: Login as Tester */}
          <div className="space-y-2">
            <button
              type="button"
              data-testid="auth-login-tester-btn"
              onClick={handleTesterClick}
              disabled={exiting}
              className="w-full min-h-[52px] px-5 py-3 rounded-xl border border-[var(--sf-accent-border)] bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] active:scale-[0.99] text-[var(--sf-accent-fg)] font-display text-lg font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-2.5 shadow-lg transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-accent)] focus-visible:ring-offset-2"
            >
              <UserCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{testerSlot.label}</span>
            </button>
            <p className="text-[11px] sm:text-xs text-center text-[var(--sf-text-muted)] leading-snug px-1">
              {testerSlot.helperText}
            </p>
          </div>

          {/* Divider (portrait / desktop only) */}
          <div className="flex items-center gap-3 [@media(orientation:landscape)_and_(max-height:600px)]:hidden">
            <div className="h-px flex-1 bg-[var(--sf-border)]" />
            <span className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-[var(--sf-text-dim)]">
              Cloud Accounts
            </span>
            <div className="h-px flex-1 bg-[var(--sf-border)]" />
          </div>

          {/* Three Disabled Coming Soon Provider Buttons */}
          <div
            data-testid="auth-upcoming-providers"
            className="space-y-2 [@media(orientation:landscape)_and_(max-height:600px)]:space-y-1.5"
          >
            {upcomingSlots.map((slot) => (
              <button
                key={slot.id}
                type="button"
                data-testid={`auth-provider-${slot.id}`}
                disabled
                aria-disabled="true"
                className="w-full min-h-[48px] px-3.5 py-2 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] text-[var(--sf-text-dim)] opacity-75 cursor-not-allowed flex items-center justify-between gap-2 text-left"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Lock className="w-4 h-4 shrink-0 text-[var(--sf-text-dim)]" aria-hidden="true" />
                  <span className="font-display text-sm font-bold tracking-wide truncate">
                    {slot.label}
                  </span>
                </span>
                {slot.comingSoon && (
                  <span className="shrink-0 px-2 py-0.5 rounded-md border border-[var(--sf-border-strong)] bg-[var(--sf-surface-3)] text-[var(--sf-text-muted)] font-mono-num text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
                    Coming Soon
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Replay Intro Footer */}
        <footer className="pt-2 border-t border-[var(--sf-border)] flex items-center justify-center">
          <button
            type="button"
            data-testid="auth-replay-intro-btn"
            onClick={onReplayIntro}
            className="min-h-[48px] px-4 rounded-lg border border-transparent hover:border-[var(--sf-border)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] font-mono-num text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-accent)]"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Replay Intro</span>
          </button>
        </footer>
      </div>
    </div>
  );
};
