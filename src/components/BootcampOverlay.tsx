import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, GraduationCap, SkipForward } from 'lucide-react';
import {
  BootcampCanvasSpotlight,
  BootcampResolvedStep,
} from '../config/tutorial';

export interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface BootcampOverlayProps {
  step: BootcampResolvedStep;
  onSkipTutorial: () => void;
  getCanvasSpotlightRect?: (
    spec: BootcampCanvasSpotlight
  ) => SpotlightRect | null;
}

interface CutoutBounds {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

/**
 * Strict-Rails Bootcamp Tutorial Scrim + Spotlight Cutout (`v0.11.9-alpha`).
 * - Covers the entire screen outside the single active target with a 4-pane
 *   semi-transparent theme-aware backdrop (`--sf-backdrop`) that blocks all
 *   stray clicks, taps, right-clicks, and wheel events.
 * - Leaves ONLY the active target cutout interactive (plus the elevated 48px+
 *   `Skip Tutorial` button, which stays accessible at all times).
 */
export const BootcampOverlay: React.FC<BootcampOverlayProps> = ({
  step,
  onSkipTutorial,
  getCanvasSpotlightRect,
}) => {
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const [rawRect, setRawRect] = useState<SpotlightRect | null>(null);
  const scrolledForStepRef = useRef<string>('');
  const canvasProjectorRef = useRef(getCanvasSpotlightRect);
  canvasProjectorRef.current = getCanvasSpotlightRect;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const stepKey = `${step.id}:${step.spotlightTestId ?? 'canvas'}`;

    const measure = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport((prev) =>
        prev.w === vw && prev.h === vh ? prev : { w: vw, h: vh }
      );

      if (step.spotlightTestId) {
        const el = document.querySelector(
          `[data-testid="${step.spotlightTestId}"]`
        );
        if (el instanceof HTMLElement) {
          if (scrolledForStepRef.current !== stepKey) {
            scrolledForStepRef.current = stepKey;
            el.scrollIntoView?.({
              block: 'nearest',
              inline: 'center',
            });
          }
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            setRawRect((prev) => {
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
            return;
          }
        }
        setRawRect(null);
        return;
      }

      if (step.canvasSpotlight && canvasProjectorRef.current) {
        const projected = canvasProjectorRef.current(step.canvasSpotlight);
        if (projected && projected.width > 0 && projected.height > 0) {
          setRawRect((prev) => {
            if (
              prev &&
              Math.abs(prev.top - projected.top) < 1 &&
              Math.abs(prev.left - projected.left) < 1 &&
              Math.abs(prev.width - projected.width) < 1 &&
              Math.abs(prev.height - projected.height) < 1
            ) {
              return prev;
            }
            return projected;
          });
          return;
        }
      }

      setRawRect(null);
    };

    measure();
    const timerId = window.setInterval(measure, 80);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearInterval(timerId);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [step.id, step.spotlightTestId, step.canvasSpotlight]);

  const isPlayfieldWindow = step.canvasSpotlight?.kind === 'playfield';

  const cutout = useMemo<CutoutBounds | null>(() => {
    if (!rawRect) return null;
    const pad = isPlayfieldWindow ? 0 : step.spotlightTestId ? 6 : 2;
    const top = Math.max(0, Math.round(rawRect.top - pad));
    const left = Math.max(0, Math.round(rawRect.left - pad));
    const right = Math.min(
      viewport.w,
      Math.round(rawRect.left + rawRect.width + pad)
    );
    const bottom = Math.min(
      viewport.h,
      Math.round(rawRect.top + rawRect.height + pad)
    );
    if (right <= left || bottom <= top) return null;
    return {
      top,
      left,
      right,
      bottom,
      width: right - left,
      height: bottom - top,
    };
  }, [rawRect, viewport.w, viewport.h, isPlayfieldWindow, step.spotlightTestId]);

  const blockOutsideInteraction = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  // Position action prompt card away from the active spotlight cutout so it never covers the target
  const cardPlacementClass = useMemo(() => {
    if (isPlayfieldWindow || !cutout) {
      return 'top-12 left-2.5 right-2.5 sm:top-12 sm:left-auto sm:right-3 sm:w-[372px]';
    }
    const centerY = cutout.top + cutout.height * 0.5;
    const centerX = cutout.left + cutout.width * 0.5;
    const isTargetUpper = centerY < viewport.h * 0.44;
    const isTargetFarRight = centerX > viewport.w * 0.62 && viewport.w >= 768;

    if (isTargetUpper) {
      return isTargetFarRight
        ? 'bottom-16 left-2.5 right-2.5 sm:bottom-16 sm:left-4 sm:right-auto sm:w-[372px]'
        : 'bottom-16 left-2.5 right-2.5 sm:bottom-16 sm:left-1/2 sm:-translate-x-1/2 sm:w-[388px]';
    }
    if (isTargetFarRight) {
      return 'top-12 left-2.5 right-2.5 sm:top-14 sm:left-4 sm:right-auto sm:w-[372px]';
    }
    // Keep top-anchored card clear of modals/sheets near the top edge on mobile
    if (cutout.top < 116) {
      return 'bottom-16 left-2.5 right-2.5 sm:bottom-16 sm:left-1/2 sm:-translate-x-1/2 sm:w-[388px]';
    }
    return 'top-3 left-2.5 right-2.5 sm:top-12 sm:left-1/2 sm:-translate-x-1/2 sm:w-[388px]';
  }, [cutout, isPlayfieldWindow, viewport.w, viewport.h]);

  return (
    <div
      data-testid="bootcamp-overlay"
      data-bootcamp-step={step.id}
      className="pointer-events-none fixed inset-0 z-[60]"
      role="region"
      aria-label={`Bootcamp Round ${step.round} of 5: ${step.title}`}
    >
      {/* 4-Pane Dimmed Scrim Blocking All Clicks/Taps Outside the Single Active Target */}
      {cutout ? (
        <>
          <div
            aria-hidden="true"
            data-testid="bootcamp-scrim-top"
            onPointerDown={blockOutsideInteraction}
            onMouseDown={blockOutsideInteraction}
            onClick={blockOutsideInteraction}
            onContextMenu={blockOutsideInteraction}
            onWheel={blockOutsideInteraction}
            className="pointer-events-auto fixed left-0 right-0 top-0 bg-[var(--sf-backdrop)] select-none"
            style={{ height: `${cutout.top}px` }}
          />
          <div
            aria-hidden="true"
            data-testid="bootcamp-scrim-bottom"
            onPointerDown={blockOutsideInteraction}
            onMouseDown={blockOutsideInteraction}
            onClick={blockOutsideInteraction}
            onContextMenu={blockOutsideInteraction}
            onWheel={blockOutsideInteraction}
            className="pointer-events-auto fixed left-0 right-0 bottom-0 bg-[var(--sf-backdrop)] select-none"
            style={{ top: `${cutout.bottom}px` }}
          />
          <div
            aria-hidden="true"
            data-testid="bootcamp-scrim-left"
            onPointerDown={blockOutsideInteraction}
            onMouseDown={blockOutsideInteraction}
            onClick={blockOutsideInteraction}
            onContextMenu={blockOutsideInteraction}
            onWheel={blockOutsideInteraction}
            className="pointer-events-auto fixed left-0 bg-[var(--sf-backdrop)] select-none"
            style={{
              top: `${cutout.top}px`,
              width: `${cutout.left}px`,
              height: `${cutout.height}px`,
            }}
          />
          <div
            aria-hidden="true"
            data-testid="bootcamp-scrim-right"
            onPointerDown={blockOutsideInteraction}
            onMouseDown={blockOutsideInteraction}
            onClick={blockOutsideInteraction}
            onContextMenu={blockOutsideInteraction}
            onWheel={blockOutsideInteraction}
            className="pointer-events-auto fixed right-0 bg-[var(--sf-backdrop)] select-none"
            style={{
              top: `${cutout.top}px`,
              left: `${cutout.right}px`,
              height: `${cutout.height}px`,
            }}
          />

          {/* High-Contrast Spotlight Frame Elevating the Single Active Target */}
          <div
            aria-hidden="true"
            data-testid="bootcamp-spotlight-ring"
            className={`pointer-events-none fixed transition-all duration-100 ${
              isPlayfieldWindow
                ? 'border-2 border-[var(--sf-accent-border)]'
                : 'rounded-xl border-2 border-[var(--sf-accent)] ring-4 ring-[var(--sf-accent-soft)] animate-pulse'
            }`}
            style={{
              top: `${cutout.top}px`,
              left: `${cutout.left}px`,
              width: `${cutout.width}px`,
              height: `${cutout.height}px`,
            }}
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          data-testid="bootcamp-scrim-full"
          onPointerDown={blockOutsideInteraction}
          onMouseDown={blockOutsideInteraction}
          onClick={blockOutsideInteraction}
          onContextMenu={blockOutsideInteraction}
          onWheel={blockOutsideInteraction}
          className="pointer-events-auto fixed inset-0 bg-[var(--sf-backdrop)] select-none"
        />
      )}

      {/* High-Contrast Action-First Callout + Always-Accessible Skip Tutorial Button */}
      <div
        className={`pointer-events-none fixed z-[70] ${cardPlacementClass}`}
      >
        <div className="pointer-events-auto rounded-2xl bg-[var(--sf-surface)] border-2 border-[var(--sf-accent)] shadow-2xl px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 font-mono-num text-[10px] font-extrabold uppercase tracking-widest text-[var(--sf-accent-text)]">
              <GraduationCap className="w-3.5 h-3.5 shrink-0" />
              <span>Round {step.round}/5</span>
              <span aria-hidden="true">·</span>
              <Crosshair className="w-3 h-3 shrink-0" />
              <span>Action</span>
            </div>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--sf-text)] leading-tight mt-0.5">
              {step.title}
            </h2>
            <p className="text-xs sm:text-[13px] font-semibold text-[var(--sf-text-secondary)] leading-snug mt-0.5">
              {step.body}
            </p>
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
      </div>
    </div>
  );
};
