import React, { useEffect, useState } from 'react';
import { ArrowRight, GraduationCap, SkipForward } from 'lucide-react';
import { BootcampResolvedStep } from '../config/tutorial';

interface BootcampOverlayProps {
  step: BootcampResolvedStep;
  onAdvanceTour: () => void;
  onSkipTutorial: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * Non-blocking Bootcamp tutorial callout + live DOM spotlight ring.
 * Uses only theme CSS variables so Daylight and all Cosmetic colour themes stay crisp,
 * and keeps the spotlight frame strictly `pointer-events-none` so the player can always
 * interact directly with the target button or tile.
 */
export const BootcampOverlay: React.FC<BootcampOverlayProps> = ({
  step,
  onAdvanceTour,
  onSkipTutorial,
}) => {
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);

  useEffect(() => {
    const testId = step.spotlightTestId;
    if (!testId || typeof document === 'undefined') {
      setSpotlightRect(null);
      return;
    }

    const measure = () => {
      const el = document.querySelector(`[data-testid="${testId}"]`);
      if (!(el instanceof HTMLElement)) {
        setSpotlightRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) {
        setSpotlightRect(null);
        return;
      }
      setSpotlightRect((prev) => {
        if (
          prev &&
          Math.abs(prev.top - r.top) < 1 &&
          Math.abs(prev.left - r.left) < 1 &&
          Math.abs(prev.width - r.width) < 1 &&
          Math.abs(prev.height - r.height) < 1
        ) {
          return prev;
        }
        return {
          top: r.top,
          left: r.left,
          width: r.width,
          height: r.height,
        };
      });
    };

    measure();
    const timerId = window.setInterval(measure, 120);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearInterval(timerId);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [step.spotlightTestId]);

  return (
    <>
      {/* Non-blocking Spotlight Ring around active UI control */}
      {spotlightRect && (
        <div
          aria-hidden="true"
          data-testid="bootcamp-spotlight-ring"
          className="fixed z-40 pointer-events-none rounded-xl border-2 border-[var(--sf-accent)] ring-4 ring-[var(--sf-accent-soft)] animate-pulse transition-all duration-150"
          style={{
            top: `${Math.max(2, spotlightRect.top - 5)}px`,
            left: `${Math.max(2, spotlightRect.left - 5)}px`,
            width: `${spotlightRect.width + 10}px`,
            height: `${spotlightRect.height + 10}px`,
          }}
        />
      )}

      {/* Guided Callout Card + Always-Visible Skip Tutorial Button */}
      <div
        data-testid="bootcamp-overlay"
        data-bootcamp-step={step.id}
        role="region"
        aria-label={`Bootcamp Round ${step.round} of 5: ${step.title}`}
        className="pointer-events-none absolute top-12 left-2.5 right-2.5 sm:top-2.5 sm:left-auto sm:right-2.5 sm:w-[400px] z-30 flex flex-col gap-2"
      >
        <div className="pointer-events-auto rounded-2xl bg-[var(--sf-surface)]/95 border-2 border-[var(--sf-accent-border)] shadow-2xl p-3 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 font-mono-num text-[10px] font-extrabold uppercase tracking-widest text-[var(--sf-accent-text)]">
                <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                <span>Bootcamp · Round {step.round}/5</span>
              </div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--sf-text)] leading-tight mt-0.5">
                {step.title}
              </h2>
            </div>

            <button
              type="button"
              data-testid="bootcamp-skip-btn"
              onClick={onSkipTutorial}
              className="inline-flex items-center gap-1 px-3 min-h-[48px] rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
            >
              <SkipForward className="w-3.5 h-3.5 shrink-0" />
              <span>Skip Tutorial</span>
            </button>
          </div>

          <p className="text-xs sm:text-[13px] text-[var(--sf-text-secondary)] leading-snug">
            {step.body}
          </p>

          {step.showTourNextBtn && (
            <div className="flex justify-end pt-0.5">
              <button
                type="button"
                data-testid="bootcamp-tour-next-btn"
                onClick={onAdvanceTour}
                className="inline-flex items-center gap-1.5 px-4 min-h-[48px] rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] text-xs font-extrabold uppercase tracking-wider transition-colors"
              >
                <span>Next</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
