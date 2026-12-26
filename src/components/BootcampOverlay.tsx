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

export interface CutoutBounds {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface BootcampTetherGeometry {
  startX: number;
  startY: number;
  elbowX: number;
  elbowY: number;
  endX: number;
  endY: number;
  pathD: string;
  targetIsCompact: boolean;
}

/**
 * Pure geometry helper computing a crisp chamfered/elbow leader line from the
 * Bootcamp callout card edge to the active spotlight cutout perimeter.
 * Returns `null` when the card overlaps or sits almost flush with the target.
 */
export function computeBootcampTetherGeometry(
  callout: SpotlightRect,
  cutout: CutoutBounds
): BootcampTetherGeometry | null {
  const cLeft = callout.left;
  const cTop = callout.top;
  const cRight = callout.left + callout.width;
  const cBottom = callout.top + callout.height;

  const overlaps =
    cLeft < cutout.right &&
    cRight > cutout.left &&
    cTop < cutout.bottom &&
    cBottom > cutout.top;
  if (overlaps) return null;

  const calloutCx = cLeft + callout.width * 0.5;
  const calloutCy = cTop + callout.height * 0.5;
  const targetCx = cutout.left + cutout.width * 0.5;
  const targetCy = cutout.top + cutout.height * 0.5;

  const cornerInsetX = Math.min(20, Math.max(0, callout.width * 0.25));
  const cornerInsetY = Math.min(18, Math.max(0, callout.height * 0.25));
  const targetInsetX = Math.min(8, cutout.width * 0.25);
  const targetInsetY = Math.min(8, cutout.height * 0.25);

  const clamp = (v: number, lo: number, hi: number) =>
    Math.max(lo, Math.min(hi, v));

  // Decide which side of the callout exits toward the target based on non-overlapping gap
  const gapTop = cTop - cutout.bottom;
  const gapBottom = cutout.top - cBottom;
  const gapLeft = cLeft - cutout.right;
  const gapRight = cutout.left - cRight;
  const maxVerticalGap = Math.max(gapTop, gapBottom);
  const maxHorizontalGap = Math.max(gapLeft, gapRight);

  let startX = calloutCx;
  let startY = calloutCy;
  let endX = targetCx;
  let endY = targetCy;
  let elbowX = targetCx;
  let elbowY = targetCy;

  if (maxVerticalGap >= maxHorizontalGap) {
    if (gapTop >= gapBottom) {
      // Target is ABOVE callout
      startX = clamp(targetCx, cLeft + cornerInsetX, cRight - cornerInsetX);
      startY = cTop;
      endX = clamp(startX, cutout.left + targetInsetX, cutout.right - targetInsetX);
      endY = cutout.bottom;
      const stub = Math.min(22, Math.max(8, (startY - endY) * 0.28));
      elbowX = startX;
      elbowY = startY - stub;
    } else {
      // Target is BELOW callout
      startX = clamp(targetCx, cLeft + cornerInsetX, cRight - cornerInsetX);
      startY = cBottom;
      endX = clamp(startX, cutout.left + targetInsetX, cutout.right - targetInsetX);
      endY = cutout.top;
      const stub = Math.min(22, Math.max(8, (endY - startY) * 0.28));
      elbowX = startX;
      elbowY = startY + stub;
    }
  } else if (gapLeft >= gapRight) {
    // Target is LEFT of callout
    startX = cLeft;
    startY = clamp(targetCy, cTop + cornerInsetY, cBottom - cornerInsetY);
    endX = cutout.right;
    endY = clamp(startY, cutout.top + targetInsetY, cutout.bottom - targetInsetY);
    const stub = Math.min(24, Math.max(8, (startX - endX) * 0.28));
    elbowX = startX - stub;
    elbowY = startY;
  } else {
    // Target is RIGHT of callout
    startX = cRight;
    startY = clamp(targetCy, cTop + cornerInsetY, cBottom - cornerInsetY);
    endX = cutout.left;
    endY = clamp(startY, cutout.top + targetInsetY, cutout.bottom - targetInsetY);
    const stub = Math.min(24, Math.max(8, (endX - startX) * 0.28));
    elbowX = startX + stub;
    elbowY = startY;
  }

  const dist = Math.hypot(endX - startX, endY - startY);
  if (dist < 16) return null;

  const targetIsCompact =
    Math.max(cutout.width, cutout.height) <= 120 ||
    cutout.width * cutout.height <= 12000;

  // Snap coordinates to crisp pixels so 2px strokes render razor-sharp
  const sx = Math.round(startX * 10) / 10;
  const sy = Math.round(startY * 10) / 10;
  const ex = Math.round(endX * 10) / 10;
  const ey = Math.round(endY * 10) / 10;
  const lx = Math.round(elbowX * 10) / 10;
  const ly = Math.round(elbowY * 10) / 10;

  const pathD =
    Math.abs(sx - ex) < 2 || Math.abs(sy - ey) < 2
      ? `M ${sx} ${sy} L ${ex} ${ey}`
      : `M ${sx} ${sy} L ${lx} ${ly} L ${ex} ${ey}`;

  return {
    startX: sx,
    startY: sy,
    elbowX: lx,
    elbowY: ly,
    endX: ex,
    endY: ey,
    pathD,
    targetIsCompact,
  };
}

/**
 * Returns true for Bootcamp steps where the player watches combat, clicks a turret,
 * drags/places a tower, or Shift+Drags/Short-holds to clone — keeping the entire
 * battlefield canvas crisp and unobstructed while masking only HUD/tray/panels outside it.
 */
export function isBattlefieldClearStep(step: BootcampResolvedStep): boolean {
  return step.spotlightTestId === null && step.canvasSpotlight !== null;
}

/**
 * Strict-Rails Bootcamp Tutorial Scrim + Spotlight Cutout (`v0.12.12-alpha`).
 * - Locks page and inner scroll containers while active so scrolling cannot desync the spotlight.
 * - During UI steps, masks everything outside the single active DOM control (`--sf-backdrop`).
 * - During play, drag, place, and clone steps, inverts the dimming to mask ONLY the top HUD bar,
 *   bottom build bar, and unneeded panels so the active battlefield stays 100% crisp and clear.
 * - Draws a crisp theme-aware (`--sf-*`) digital tether leader line from the callout
 *   card to spotlighted targets so small HUD icons and pads pop immediately.
 * - Keeps a subtle, low-distraction Skip control (48px+ hit area) tucked into the card header.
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
  const [playfieldRect, setPlayfieldRect] = useState<SpotlightRect | null>(null);
  const [calloutRect, setCalloutRect] = useState<SpotlightRect | null>(null);
  const calloutRef = useRef<HTMLDivElement | null>(null);
  const scrolledForStepRef = useRef<string>('');
  const canvasProjectorRef = useRef(getCanvasSpotlightRect);
  canvasProjectorRef.current = getCanvasSpotlightRect;

  const isBattlefieldClear = isBattlefieldClearStep(step);

  // Hard-lock page and inner container scrolling while Bootcamp overlay is mounted
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const html = document.documentElement;
    const body = document.body;
    html.setAttribute('data-bootcamp-scroll-lock', 'true');
    body.setAttribute('data-bootcamp-scroll-lock', 'true');

    const blockWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };

    const blockTouchScroll = (e: TouchEvent) => {
      // Allow dragging audio range sliders on mobile during the Settings Audio step
      if (e.target instanceof HTMLInputElement && e.target.type === 'range') {
        return;
      }
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    window.addEventListener('wheel', blockWheel, {
      passive: false,
      capture: true,
    });
    window.addEventListener('touchmove', blockTouchScroll, {
      passive: false,
      capture: true,
    });

    return () => {
      html.removeAttribute('data-bootcamp-scroll-lock');
      body.removeAttribute('data-bootcamp-scroll-lock');
      window.removeEventListener('wheel', blockWheel, true);
      window.removeEventListener('touchmove', blockTouchScroll, true);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const stepKey = `${step.id}:${step.spotlightTestId ?? 'canvas'}`;
    let observedTarget: HTMLElement | null = null;
    let observer: ResizeObserver | null = null;

    const rectsMatch = (a: SpotlightRect | null, b: SpotlightRect): boolean =>
      Boolean(
        a &&
          Math.abs(a.top - b.top) < 1 &&
          Math.abs(a.left - b.left) < 1 &&
          Math.abs(a.width - b.width) < 1 &&
          Math.abs(a.height - b.height) < 1
      );

    const measureCallout = () => {
      const card = calloutRef.current;
      if (!card) return;
      const cr = card.getBoundingClientRect();
      if (cr.width > 0 && cr.height > 0) {
        const next: SpotlightRect = {
          top: cr.top,
          left: cr.left,
          width: cr.width,
          height: cr.height,
        };
        setCalloutRect((prev) => (rectsMatch(prev, next) ? prev : next));
      }
    };

    const measure = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport((prev) =>
        prev.w === vw && prev.h === vh ? prev : { w: vw, h: vh }
      );

      measureCallout();

      if (step.spotlightTestId) {
        setPlayfieldRect(null);
        const el = document.querySelector(
          `[data-testid="${step.spotlightTestId}"]`
        );
        if (el instanceof HTMLElement) {
          if (scrolledForStepRef.current !== stepKey) {
            scrolledForStepRef.current = stepKey;
            el.scrollIntoView?.({
              behavior: 'auto',
              block: 'center',
              inline: 'center',
            });
          }
          if (observer && observedTarget !== el) {
            if (observedTarget) observer.unobserve(observedTarget);
            observedTarget = el;
            observer.observe(el);
          }
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            const next: SpotlightRect = {
              top: r.top,
              left: r.left,
              width: r.width,
              height: r.height,
            };
            setRawRect((prev) => (rectsMatch(prev, next) ? prev : next));
            return;
          }
        }
        setRawRect(null);
        return;
      }

      if (step.canvasSpotlight && canvasProjectorRef.current) {
        // Always keep the full active battlefield clear during play/drag/clone steps
        const pf = canvasProjectorRef.current({ kind: 'playfield' });
        if (pf && pf.width > 0 && pf.height > 0) {
          setPlayfieldRect((prev) => (rectsMatch(prev, pf) ? prev : pf));
        } else {
          setPlayfieldRect(null);
        }

        const projected = canvasProjectorRef.current(step.canvasSpotlight);
        if (projected && projected.width > 0 && projected.height > 0) {
          setRawRect((prev) => (rectsMatch(prev, projected) ? prev : projected));
          return;
        }
      }

      setPlayfieldRect(null);
      setRawRect(null);
    };

    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure);
      if (calloutRef.current) observer.observe(calloutRef.current);
    }

    measure();
    const rafId = window.requestAnimationFrame(measure);
    const timerId = window.setInterval(measure, 60);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(timerId);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      observer?.disconnect();
    };
  }, [step.id, step.spotlightTestId, step.canvasSpotlight]);

  const isPlayfieldWindow = step.canvasSpotlight?.kind === 'playfield';

  const toBounds = (
    rect: SpotlightRect | null,
    pad: number
  ): CutoutBounds | null => {
    if (!rect) return null;
    const top = Math.max(0, Math.round(rect.top - pad));
    const left = Math.max(0, Math.round(rect.left - pad));
    const right = Math.min(viewport.w, Math.round(rect.left + rect.width + pad));
    const bottom = Math.min(viewport.h, Math.round(rect.top + rect.height + pad));
    if (right <= left || bottom <= top) return null;
    return {
      top,
      left,
      right,
      bottom,
      width: right - left,
      height: bottom - top,
    };
  };

  // Ring & leader-tether cutout targeting the specific DOM button or canvas pad/turret/clone corridor
  const targetCutout = useMemo<CutoutBounds | null>(() => {
    const pad = isPlayfieldWindow ? 0 : step.spotlightTestId ? 6 : 2;
    return toBounds(rawRect, pad);
  }, [rawRect, viewport.w, viewport.h, isPlayfieldWindow, step.spotlightTestId]);

  // Outer 4-pane scrim cutout: on battlefield-clear steps, invert dimming so ONLY HUD/tray/panels are masked
  const scrimCutout = useMemo<CutoutBounds | null>(() => {
    if (isBattlefieldClear) {
      return toBounds(playfieldRect, 0) ?? targetCutout;
    }
    return targetCutout;
  }, [isBattlefieldClear, playfieldRect, targetCutout, viewport.w, viewport.h]);

  const cutout = targetCutout;

  const blockOutsideInteraction = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  // Position action prompt card away from the active spotlight cutout so it never covers the target
  const cardPlacementClass = useMemo(() => {
    if (isPlayfieldWindow || !cutout) {
      return 'top-12 left-2.5 right-2.5 sm:top-12 sm:left-auto sm:right-3 sm:w-[372px]';
    }
    // Keep drag/clone target pads wide open by docking the callout cleanly in a corner away from the target
    if (isBattlefieldClear) {
      const targetCx = cutout.left + cutout.width * 0.5;
      const targetCy = cutout.top + cutout.height * 0.5;
      const isRight = targetCx > viewport.w * 0.52;
      const isUpper = targetCy < viewport.h * 0.42;
      if (isUpper) {
        return isRight
          ? 'bottom-16 left-2.5 right-2.5 sm:bottom-16 sm:left-4 sm:right-auto sm:w-[360px]'
          : 'bottom-16 left-2.5 right-2.5 sm:bottom-16 sm:right-4 sm:left-auto sm:w-[360px]';
      }
      return isRight
        ? 'top-12 left-2.5 right-2.5 sm:top-12 sm:left-4 sm:right-auto sm:w-[360px]'
        : 'top-12 left-2.5 right-2.5 sm:top-12 sm:right-4 sm:left-auto sm:w-[360px]';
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
  }, [cutout, isBattlefieldClear, isPlayfieldWindow, viewport.w, viewport.h]);

  const tether = useMemo<BootcampTetherGeometry | null>(() => {
    if (isPlayfieldWindow || !cutout || !calloutRect) return null;
    return computeBootcampTetherGeometry(calloutRect, cutout);
  }, [isPlayfieldWindow, cutout, calloutRect]);

  return (
    <div
      data-testid="bootcamp-overlay"
      data-bootcamp-step={step.id}
      data-battlefield-clear={isBattlefieldClear ? 'true' : 'false'}
      className="pointer-events-none fixed inset-0 z-[60]"
      role="region"
      aria-label={`Bootcamp Round ${step.round} of 5: ${step.title}`}
    >
      {/* 4-Pane Dimmed Scrim: masks outside DOM target, or ONLY HUD/tray/panels on battlefield-clear steps */}
      {scrimCutout ? (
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
            style={{ height: `${scrimCutout.top}px` }}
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
            style={{ top: `${scrimCutout.bottom}px` }}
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
              top: `${scrimCutout.top}px`,
              width: `${scrimCutout.left}px`,
              height: `${scrimCutout.height}px`,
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
              top: `${scrimCutout.top}px`,
              left: `${scrimCutout.right}px`,
              height: `${scrimCutout.height}px`,
            }}
          />

          {/* High-Contrast Spotlight Frame Elevating the Single Active Target */}
          {targetCutout && (
            <div
              aria-hidden="true"
              data-testid="bootcamp-spotlight-ring"
              className={`pointer-events-none fixed transition-all duration-100 ${
                isPlayfieldWindow
                  ? 'border-2 border-[var(--sf-accent-border)]'
                  : 'rounded-xl border-2 border-[var(--sf-accent)] ring-4 ring-[var(--sf-accent-soft)] animate-pulse'
              }`}
              style={{
                top: `${targetCutout.top}px`,
                left: `${targetCutout.left}px`,
                width: `${targetCutout.width}px`,
                height: `${targetCutout.height}px`,
              }}
            />
          )}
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

      {/* Theme-Aware Digital Tether / Leader Line Connecting Callout to Spotlight Target */}
      {tether && (
        <svg
          data-testid="bootcamp-tether-svg"
          data-compact-target={tether.targetIsCompact ? 'true' : 'false'}
          aria-hidden="true"
          width={viewport.w}
          height={viewport.h}
          viewBox={`0 0 ${viewport.w} ${viewport.h}`}
          className="pointer-events-none fixed inset-0 z-[65] overflow-visible"
        >
          {/* Contrast halo under-stroke so tether pops on both dark themes and Daylight */}
          <path
            d={tether.pathD}
            fill="none"
            stroke="var(--sf-surface)"
            strokeOpacity={0.78}
            strokeWidth={tether.targetIsCompact ? 5.5 : 4.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Crisp base accent hairline */}
          <path
            d={tether.pathD}
            fill="none"
            stroke="var(--sf-accent)"
            strokeOpacity={0.48}
            strokeWidth={tether.targetIsCompact ? 2.5 : 2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Animated dashed digital signal flowing from callout to target */}
          <path
            d={tether.pathD}
            fill="none"
            stroke="var(--sf-accent)"
            strokeWidth={tether.targetIsCompact ? 2.5 : 2}
            strokeDasharray="6 6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-bootcamp-tether"
          />
          {/* Callout origin anchor dot */}
          <circle
            cx={tether.startX}
            cy={tether.startY}
            r={3.75}
            fill="var(--sf-surface)"
            stroke="var(--sf-accent)"
            strokeWidth={2}
          />
          {/* Pulsing beacon ring on compact / tiny spotlight targets */}
          {tether.targetIsCompact && (
            <circle
              cx={tether.endX}
              cy={tether.endY}
              r={6}
              fill="none"
              stroke="var(--sf-accent)"
              strokeWidth={1.75}
              className="animate-bootcamp-ping"
            />
          )}
          {/* Target terminus node */}
          <circle
            cx={tether.endX}
            cy={tether.endY}
            r={tether.targetIsCompact ? 4.5 : 3.5}
            fill="var(--sf-accent)"
            stroke="var(--sf-surface)"
            strokeWidth={1.75}
          />
        </svg>
      )}

      {/* High-Contrast Action-First Callout + Low-Distraction Skip Control (48px+ hit area) */}
      <div
        className={`pointer-events-none fixed z-[70] ${cardPlacementClass}`}
      >
        <div
          ref={calloutRef}
          data-testid="bootcamp-callout-card"
          className="pointer-events-auto rounded-2xl bg-[var(--sf-surface)] border-2 border-[var(--sf-accent)] shadow-2xl px-3.5 py-2.5"
        >
          <div className="flex items-center justify-between gap-2 min-h-[24px]">
            <div className="inline-flex items-center gap-1.5 font-mono-num text-[10px] font-extrabold uppercase tracking-widest text-[var(--sf-accent-text)] min-w-0">
              <GraduationCap className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Round {step.round}/5</span>
              <span aria-hidden="true">·</span>
              <Crosshair className="w-3 h-3 shrink-0" />
              <span>Action</span>
            </div>

            <button
              type="button"
              data-testid="bootcamp-skip-btn"
              onClick={onSkipTutorial}
              aria-label="Skip Tutorial"
              title="Skip Tutorial"
              className="inline-flex items-center justify-center gap-1 min-h-[48px] min-w-[48px] -my-3 -mr-2 px-2 rounded-xl text-[11px] font-medium text-[var(--sf-text-dim)] hover:text-[var(--sf-text-secondary)] hover:bg-[var(--sf-surface-2)]/75 opacity-80 hover:opacity-100 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)]"
            >
              <SkipForward className="w-3 h-3 shrink-0 opacity-75" />
              <span>Skip</span>
            </button>
          </div>

          <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--sf-text)] leading-tight mt-1">
            {step.title}
          </h2>
          <p className="text-xs sm:text-[13px] font-semibold text-[var(--sf-text-secondary)] leading-snug mt-0.5">
            {step.body}
          </p>
        </div>
      </div>
    </div>
  );
};
