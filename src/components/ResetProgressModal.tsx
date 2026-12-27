import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, ShieldAlert, Trash2, X } from 'lucide-react';
import {
  HoldDangerStage,
  RESET_HOLD_DURATION_MS,
  RESET_POP_DURATION_MS,
  computeHoldIntensity,
  computeHoldProgress,
  triggerSafeVibrate,
} from '../engine/resetProgress';

interface ResetProgressModalProps {
  onCancel: () => void;
  onConfirmComplete: () => void;
}

const ERASED_ITEMS = [
  'Stars earned across all sectors',
  'Biomass Bank balance',
  'Skill Tree ranks & investments',
  'Unlocked Armory towers',
  'Level & mode unlock progress',
  'Top-5 High Score Boards',
  'Field Manual enemy discoveries',
];

function getModalBorderClass(stage: HoldDangerStage, popTriggered: boolean): string {
  if (popTriggered) {
    return 'border-red-400 shadow-[0_0_55px_rgba(239,68,68,0.65)]';
  }
  switch (stage) {
    case 'critical':
      return 'border-red-400 shadow-[0_0_45px_rgba(239,68,68,0.5)]';
    case 'crimson':
      return 'border-red-500/90 shadow-[0_0_32px_rgba(220,38,38,0.38)]';
    case 'orange':
      return 'border-orange-500/80 shadow-[0_0_24px_rgba(234,88,12,0.28)]';
    case 'amber':
      return 'border-amber-500/70 shadow-[0_0_18px_rgba(245,158,11,0.22)]';
    default:
      return 'border-red-900/60 shadow-2xl';
  }
}

function getButtonBorderClass(stage: HoldDangerStage, popTriggered: boolean): string {
  if (popTriggered) {
    return 'border-red-300 bg-red-600 text-white';
  }
  switch (stage) {
    case 'critical':
      return 'border-red-300 bg-red-700 text-white';
    case 'crimson':
      return 'border-red-400 bg-red-600 text-white';
    case 'orange':
      return 'border-orange-400 bg-orange-600 text-white';
    case 'amber':
      return 'border-[var(--sf-warning-border)] bg-[var(--sf-warning-soft)] text-[var(--sf-warning-text)]';
    default:
      return 'border-[var(--sf-danger-border)] hover:border-red-500 bg-[var(--sf-danger-soft)] hover:bg-red-500/20 text-[var(--sf-danger-text)]';
  }
}

function getFillBarClass(stage: HoldDangerStage, popTriggered: boolean): string {
  if (popTriggered || stage === 'critical') {
    return 'bg-gradient-to-r from-red-600 via-red-500 to-rose-400';
  }
  if (stage === 'crimson') {
    return 'bg-gradient-to-r from-orange-600 via-red-600 to-red-500';
  }
  if (stage === 'orange') {
    return 'bg-gradient-to-r from-amber-600 via-orange-600 to-red-500';
  }
  return 'bg-gradient-to-r from-amber-700/90 via-amber-500/90 to-orange-500/90';
}

export const ResetProgressModal: React.FC<ResetProgressModalProps> = ({
  onCancel,
  onConfirmComplete,
}) => {
  const [isHolding, setIsHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [popTriggered, setPopTriggered] = useState(false);
  const [buttonJitter, setButtonJitter] = useState({ x: 0, y: 0, rot: 0 });
  const [modalJitter, setModalJitter] = useState({ x: 0, y: 0 });

  const holdBtnRef = useRef<HTMLButtonElement | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastHapticRef = useRef<number>(0);
  const popTimeoutRef = useRef<number | null>(null);
  const onConfirmCompleteRef = useRef(onConfirmComplete);
  onConfirmCompleteRef.current = onConfirmComplete;

  const stopRaf = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const cancelHold = useCallback(() => {
    stopRaf();
    holdStartRef.current = null;
    activePointerIdRef.current = null;
    setIsHolding(false);
    setProgress(0);
    setButtonJitter({ x: 0, y: 0, rot: 0 });
    setModalJitter({ x: 0, y: 0 });
  }, [stopRaf]);

  useEffect(() => {
    return () => {
      stopRaf();
      if (popTimeoutRef.current !== null) {
        window.clearTimeout(popTimeoutRef.current);
        popTimeoutRef.current = null;
      }
    };
  }, [stopRaf]);

  const beginHold = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (popTriggered) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable in headless/synthetic environments
      }

      stopRaf();
      const now = performance.now();
      activePointerIdRef.current = e.pointerId;
      holdStartRef.current = now;
      lastHapticRef.current = now;
      setIsHolding(true);
      setProgress(0.001);
      triggerSafeVibrate(14);

      const tick = (frameNow: number) => {
        if (holdStartRef.current === null) return;
        const elapsed = frameNow - holdStartRef.current;
        const nextProgress = computeHoldProgress(elapsed, RESET_HOLD_DURATION_MS);
        const intensity = computeHoldIntensity(nextProgress, RESET_HOLD_DURATION_MS);

        if (nextProgress >= 1) {
          stopRaf();
          holdStartRef.current = null;
          activePointerIdRef.current = null;
          setIsHolding(false);
          setProgress(1);
          setButtonJitter({ x: 0, y: 0, rot: 0 });
          setModalJitter({ x: 0, y: 0 });
          setPopTriggered(true);
          triggerSafeVibrate([70, 35, 110]);

          popTimeoutRef.current = window.setTimeout(() => {
            popTimeoutRef.current = null;
            onConfirmCompleteRef.current();
          }, RESET_POP_DURATION_MS);
          return;
        }

        setProgress(nextProgress);

        // Escalating visual jitter (subtle tremor at 1s -> frantic heavy shake near 4.5s)
        if (intensity.shakeAmplitudePx > 0) {
          const phase = frameNow * 0.001 * intensity.shakeFreqHz * Math.PI * 2;
          const dx =
            Math.sin(phase) * intensity.shakeAmplitudePx +
            Math.cos(phase * 1.73) * intensity.shakeAmplitudePx * 0.35;
          const dy =
            Math.cos(phase * 1.29) * intensity.shakeAmplitudePx * 0.7;
          const rot = Math.sin(phase * 0.87) * intensity.shakeAmplitudePx * 0.24;
          setButtonJitter({ x: dx, y: dy, rot });

          if (nextProgress > 0.22) {
            const modalFactor = Math.min(0.45, (nextProgress - 0.22) * 0.6);
            setModalJitter({ x: dx * modalFactor, y: dy * modalFactor });
          } else {
            setModalJitter({ x: 0, y: 0 });
          }
        } else {
          setButtonJitter({ x: 0, y: 0, rot: 0 });
          setModalJitter({ x: 0, y: 0 });
        }

        // Escalating progressive haptics
        if (frameNow - lastHapticRef.current >= intensity.hapticIntervalMs) {
          lastHapticRef.current = frameNow;
          triggerSafeVibrate(intensity.hapticDurationMs);
        }

        rafRef.current = window.requestAnimationFrame(tick);
      };

      rafRef.current = window.requestAnimationFrame(tick);
    },
    [popTriggered, stopRaf]
  );

  useEffect(() => {
    if (!isHolding) return;
    const onGlobalCancel = () => {
      if (holdStartRef.current !== null) {
        cancelHold();
      }
    };
    window.addEventListener('blur', onGlobalCancel);
    window.addEventListener('pointercancel', onGlobalCancel);
    return () => {
      window.removeEventListener('blur', onGlobalCancel);
      window.removeEventListener('pointercancel', onGlobalCancel);
    };
  }, [isHolding, cancelHold]);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (holdStartRef.current === null || popTriggered) return;
      if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) {
        return;
      }
      const rect = holdBtnRef.current?.getBoundingClientRect();
      if (!rect) return;
      const margin = 12;
      if (
        e.clientX < rect.left - margin ||
        e.clientX > rect.right + margin ||
        e.clientY < rect.top - margin ||
        e.clientY > rect.bottom + margin
      ) {
        cancelHold();
      }
    },
    [popTriggered, cancelHold]
  );

  const handlePointerRelease = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (popTriggered) return;
      if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) {
        return;
      }
      if (holdStartRef.current !== null) {
        cancelHold();
      }
    },
    [popTriggered, cancelHold]
  );

  const intensity = computeHoldIntensity(progress, RESET_HOLD_DURATION_MS);
  const pct = Math.round(progress * 100);
  const remainingLabel = intensity.remainingSeconds.toFixed(1);

  return (
    <div
      data-testid="reset-progress-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--sf-backdrop)] select-none"
    >
      {/* Brief crimson/white completion flash */}
      {popTriggered && (
        <div
          aria-hidden="true"
          data-testid="reset-completion-flash"
          className="pointer-events-none fixed inset-0 z-50 bg-radial from-red-400/75 via-red-600/35 to-transparent animate-reset-flash"
        />
      )}

      <div
        data-testid="reset-modal-card"
        className={`relative w-full max-w-md bg-[var(--sf-surface)] border-2 rounded-xl p-5 transition-colors duration-150 ${getModalBorderClass(
          intensity.dangerStage,
          popTriggered
        )} ${popTriggered ? 'animate-reset-pop' : ''}`}
        style={
          !popTriggered && (modalJitter.x !== 0 || modalJitter.y !== 0)
            ? {
                transform: `translate3d(${modalJitter.x.toFixed(2)}px, ${modalJitter.y.toFixed(2)}px, 0)`,
              }
            : undefined
        }
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                intensity.dangerStage === 'crimson' ||
                intensity.dangerStage === 'critical' ||
                popTriggered
                  ? 'bg-[var(--sf-danger-soft)] border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]'
                  : 'bg-[var(--sf-warning-soft)] border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="reset-modal-title"
                className="font-display text-2xl font-extrabold tracking-wide text-[var(--sf-text)] uppercase leading-none"
              >
                Are You Sure?
              </h2>
              <p className="text-xs text-[var(--sf-danger-text)] font-semibold mt-1">
                Permanent Command Archive Wipe
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={popTriggered}
            onClick={onCancel}
            aria-label="Close Reset Progress modal"
            className="w-8 h-8 rounded-lg bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] flex items-center justify-center transition-colors disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Warning Box */}
        <div className="bg-[var(--sf-surface-2)] border border-[var(--sf-danger-border)] rounded-lg p-3.5 mb-4">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--sf-danger-text)] mb-2">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>The following will be permanently erased:</span>
          </div>
          <ul className="grid grid-cols-1 gap-1.5 text-xs text-[var(--sf-text-secondary)]">
            {ERASED_ITEMS.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500/80 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 pt-2.5 border-t border-[var(--sf-border)] text-[11px] text-[var(--sf-text-muted)]">
            Basic UI preferences (such as Auto-Wave) will remain intact.
          </p>
        </div>

        {/* Actions: Cancel + 5-Second Hold-to-Reset */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            data-testid="reset-cancel-btn"
            disabled={popTriggered}
            onClick={onCancel}
            className="sm:w-28 px-4 py-3 rounded-lg bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-sm font-semibold transition-colors min-h-[48px] disabled:opacity-40"
          >
            Cancel
          </button>

          <div className="relative flex-1">
            {/* Expanding completion shockwave ring */}
            {popTriggered && (
              <div
                aria-hidden="true"
                data-testid="reset-shockwave-ring"
                className="pointer-events-none absolute left-1/2 top-1/2 w-24 h-24 rounded-full border-4 border-red-400 shadow-[0_0_28px_rgba(248,113,113,0.9)] animate-reset-shockwave z-20"
              />
            )}

            <button
              ref={holdBtnRef}
              type="button"
              data-testid="reset-hold-btn"
              data-holding={isHolding ? 'true' : 'false'}
              data-stage={intensity.dangerStage}
              data-progress={progress.toFixed(3)}
              disabled={popTriggered}
              onPointerDown={beginHold}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerRelease}
              onPointerLeave={handlePointerRelease}
              onPointerCancel={handlePointerRelease}
              onContextMenu={(e) => e.preventDefault()}
              aria-label="Hold 5 seconds to permanently reset all progress"
              className={`relative w-full overflow-hidden rounded-lg border-2 px-4 py-3 min-h-[48px] font-display text-base font-extrabold tracking-wider uppercase select-none touch-none transition-colors ${getButtonBorderClass(
                intensity.dangerStage,
                popTriggered
              )}`}
              style={
                !popTriggered &&
                (buttonJitter.x !== 0 || buttonJitter.y !== 0 || buttonJitter.rot !== 0)
                  ? {
                      transform: `translate3d(${buttonJitter.x.toFixed(2)}px, ${buttonJitter.y.toFixed(2)}px, 0) rotate(${buttonJitter.rot.toFixed(2)}deg)`,
                    }
                  : undefined
              }
            >
              {/* Smooth 0% -> 100% progress sweep bar */}
              <div
                data-testid="reset-hold-fill"
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-0 left-0 ${getFillBarClass(
                  intensity.dangerStage,
                  popTriggered
                )} ${isHolding || popTriggered ? 'transition-none' : 'transition-[width] duration-200 ease-out'}`}
                style={{ width: `${(progress * 100).toFixed(2)}%` }}
              />

              {/* Subtle sheen highlight on the leading edge while holding */}
              {isHolding && progress > 0.02 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 w-1.5 bg-white/60 blur-[1px]"
                  style={{ left: `calc(${(progress * 100).toFixed(2)}% - 3px)` }}
                />
              )}

              {/* Foreground label */}
              <span className="relative z-10 flex items-center justify-center gap-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                <Trash2 className="w-4 h-4 shrink-0" />
                {popTriggered ? (
                  <span>WIPING ARCHIVES…</span>
                ) : isHolding ? (
                  <span className="font-mono-num">
                    Hold… {remainingLabel}s
                  </span>
                ) : (
                  <span>Hold 5s to Reset</span>
                )}
              </span>
            </button>
          </div>
        </div>

        {/* Live progress hint footer */}
        <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono-num text-[var(--sf-text-muted)]">
          <span>
            {popTriggered
              ? 'Confirmed — purging save data'
              : isHolding
                ? 'Keep holding — release to abort'
                : 'Press and hold continuously for 5.0 seconds'}
          </span>
          <span
            className={
              isHolding || popTriggered
                ? intensity.dangerStage === 'crimson' ||
                  intensity.dangerStage === 'critical' ||
                  popTriggered
                  ? 'text-[var(--sf-danger-text)] font-bold'
                  : 'text-[var(--sf-warning-text)] font-bold'
                : 'text-[var(--sf-text-dim)]'
            }
          >
            {pct}%
          </span>
        </div>
      </div>
    </div>
  );
};
