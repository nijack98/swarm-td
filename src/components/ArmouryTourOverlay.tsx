import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import { computeBootcampTetherGeometry } from './BootcampOverlay';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';

export type ArmouryTourStep = 'nudge' | 'upgrades' | 'unlocks' | 'synergies';

export interface ArmouryTourStepConfig {
  id: ArmouryTourStep;
  selector: string;
  badge: string;
  message: string;
  ctaLabel: string;
}

export const ARMOURY_TOUR_STEPS: readonly ArmouryTourStepConfig[] = [
  {
    id: 'nudge',
    selector: '[data-testid="menu-tab-armory"]',
    badge: 'Armoury Unlocked',
    message: 'You banked Biomass! Spend it on permanent buffs in the Armoury.',
    ctaLabel: 'Open Armoury',
  },
  {
    id: 'upgrades',
    selector: '[data-testid="armory-biomass-balance"]',
    badge: '1 / 3 · Upgrades',
    message: 'Turret Upgrades (Biomass): Permanent stat buffs that carry into every run.',
    ctaLabel: 'Next',
  },
  {
    id: 'unlocks',
    selector: '[data-testid="armory-stars-balance"]',
    badge: '2 / 3 · Unlocks',
    message: 'Unlocks & Stars: Spend Stars to unlock new turrets and trap branches.',
    ctaLabel: 'Next',
  },
  {
    id: 'synergies',
    selector: '[data-testid="menu-tab-manual"]',
    badge: '3 / 3 · Synergies',
    message: 'Synergies & Loadout: Check combos in the Manual, then prep before deploying.',
    ctaLabel: 'Got It',
  },
] as const;

interface TargetRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface ArmouryTourOverlayProps {
  step: ArmouryTourStep;
  onAdvance: () => void;
  onSkip: () => void;
}

function getViewportSize(): { width: number; height: number } {
  if (typeof window === 'undefined') return { width: 1280, height: 720 };
  return {
    width: window.innerWidth,
    height: window.innerHeight,
  };
}

/**
 * Lightweight, non-blocking First-Defeat Armoury Guided Tour.
 * - Reuses `computeBootcampTetherGeometry` for a crisp `--sf-*` leader tether.
 * - Zero hardcoded dark-mode hex colours; 48px+ touch targets on mobile.
 * - Never forces the player to purchase an upgrade.
 */
export const ArmouryTourOverlay: React.FC<ArmouryTourOverlayProps> = ({
  step,
  onAdvance,
  onSkip,
}) => {
  const stepConfig = useMemo(
    () => ARMOURY_TOUR_STEPS.find((s) => s.id === step) ?? ARMOURY_TOUR_STEPS[0],
    [step]
  );

  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [calloutRect, setCalloutRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState(getViewportSize);
  const calloutRef = useRef<HTMLDivElement | null>(null);

  const measure = useCallback(() => {
    setViewport(getViewportSize());
    const el = document.querySelector(stepConfig.selector) as HTMLElement | null;
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setTargetRect({
          left: r.left,
          top: r.top,
          width: r.width,
          height: r.height,
        });
      } else {
        setTargetRect(null);
      }
    } else {
      setTargetRect(null);
    }
    const cEl = calloutRef.current;
    if (cEl) {
      const cr = cEl.getBoundingClientRect();
      setCalloutRect({
        left: cr.left,
        top: cr.top,
        width: cr.width,
        height: cr.height,
      });
    }
  }, [stepConfig.selector]);

  useLayoutEffect(() => {
    measure();
    const raf = window.requestAnimationFrame(measure);
    return () => window.cancelAnimationFrame(raf);
  }, [measure, step]);

  useEffect(() => {
    const onResizeOrScroll = () => measure();
    window.addEventListener('resize', onResizeOrScroll, { passive: true });
    window.addEventListener('scroll', onResizeOrScroll, { passive: true, capture: true });
    const timer = window.setInterval(measure, 250);
    return () => {
      window.removeEventListener('resize', onResizeOrScroll);
      window.removeEventListener('scroll', onResizeOrScroll, { capture: true });
      window.clearInterval(timer);
    };
  }, [measure]);

  const pad = 4;
  const cutout = targetRect
    ? (() => {
        const left = Math.max(2, targetRect.left - pad);
        const top = Math.max(2, targetRect.top - pad);
        const right = Math.min(viewport.width - 2, targetRect.left + targetRect.width + pad);
        const bottom = Math.min(viewport.height - 2, targetRect.top + targetRect.height + pad);
        return {
          left,
          top,
          right,
          bottom,
          width: Math.max(0, right - left),
          height: Math.max(0, bottom - top),
        };
      })()
    : null;

  // Position the compact callout cleanly opposite the target so it never covers it
  const isTargetInBottomHalf = targetRect
    ? targetRect.top + targetRect.height * 0.5 > viewport.height * 0.5
    : false;
  const isMobile = viewport.width < 640;

  const calloutPositionStyle: React.CSSProperties = useMemo(() => {
    const margin = 12;
    const maxCardWidth = Math.min(360, viewport.width - margin * 2);
    const estCardHeight = 132;

    if (!targetRect) {
      return {
        left: `${Math.round((viewport.width - maxCardWidth) * 0.5)}px`,
        bottom: isMobile ? '76px' : '24px',
        width: `${maxCardWidth}px`,
      };
    }

    const targetCx = targetRect.left + targetRect.width * 0.5;
    const left = Math.max(
      margin,
      Math.min(viewport.width - maxCardWidth - margin, targetCx - maxCardWidth * 0.5)
    );

    if (isTargetInBottomHalf) {
      const top = Math.max(
        72,
        Math.min(viewport.height - estCardHeight - 88, targetRect.top - estCardHeight - 28)
      );
      return {
        left: `${Math.round(left)}px`,
        top: `${Math.round(top)}px`,
        width: `${maxCardWidth}px`,
      };
    }

    const top = Math.max(
      72,
      Math.min(viewport.height - estCardHeight - 76, targetRect.top + targetRect.height + 28)
    );
    return {
      left: `${Math.round(left)}px`,
      top: `${Math.round(top)}px`,
      width: `${maxCardWidth}px`,
    };
  }, [isMobile, isTargetInBottomHalf, targetRect, viewport.height, viewport.width]);

  const tether = useMemo(() => {
    if (!calloutRect || !cutout) return null;
    return computeBootcampTetherGeometry(calloutRect, cutout);
  }, [calloutRect, cutout]);

  const handleAdvanceClick = () => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuTab();
    getSharedHaptics().uiTap();
    onAdvance();
  };

  const handleSkipClick = () => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuToggle(false);
    getSharedHaptics().uiTap();
    onSkip();
  };

  return (
    <div
      data-testid="armoury-tour-overlay"
      data-tour-step={step}
      className="fixed inset-0 z-50 pointer-events-none"
      aria-live="polite"
    >
      {/* Crisp spotlight ring around the active target (never blocks interaction) */}
      {cutout && (
        <div
          aria-hidden="true"
          data-testid="armoury-tour-spotlight"
          style={{
            left: `${Math.round(cutout.left)}px`,
            top: `${Math.round(cutout.top)}px`,
            width: `${Math.round(cutout.right - cutout.left)}px`,
            height: `${Math.round(cutout.bottom - cutout.top)}px`,
          }}
          className="fixed rounded-xl border-2 border-[var(--sf-accent)] shadow-[0_0_0_3px_var(--sf-accent-soft),0_0_16px_var(--sf-accent-border)] transition-all duration-200 pointer-events-none"
        />
      )}

      {/* Theme-aware `--sf-*` leader tether connecting callout to target */}
      {tether && (
        <svg
          aria-hidden="true"
          data-testid="armoury-tour-tether"
          width={viewport.width}
          height={viewport.height}
          className="fixed inset-0 pointer-events-none"
        >
          <path
            d={tether.pathD}
            fill="none"
            stroke="var(--sf-accent-border)"
            strokeWidth={5}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.45}
          />
          <path
            d={tether.pathD}
            fill="none"
            stroke="var(--sf-accent)"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="6 4"
            className="animate-bootcamp-tether"
          />
          <circle
            cx={tether.startX}
            cy={tether.startY}
            r={3.5}
            fill="var(--sf-accent)"
          />
          <circle
            cx={tether.endX}
            cy={tether.endY}
            r={5}
            fill="var(--sf-accent)"
          />
          <circle
            cx={tether.endX}
            cy={tether.endY}
            r={5}
            fill="none"
            stroke="var(--sf-accent)"
            strokeWidth={2}
            className="animate-bootcamp-ping"
          />
        </svg>
      )}

      {/* Compact, non-blocking 1-line callout card with 48px+ mobile touch targets */}
      <div
        ref={calloutRef}
        role="region"
        aria-label="Armoury Guided Tour"
        data-testid="armoury-tour-callout"
        style={calloutPositionStyle}
        className="fixed pointer-events-auto rounded-2xl border-2 border-[var(--sf-accent-border)] bg-[var(--sf-surface)] p-3 shadow-2xl space-y-2.5"
      >
        <div className="flex items-start gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] flex items-center justify-center shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4 text-[var(--sf-accent-text)]" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-accent-text)]">
              {stepConfig.badge}
            </div>
            <p className="text-[13px] font-semibold text-[var(--sf-text)] leading-snug">
              {stepConfig.message}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="armoury-tour-skip-btn"
            onClick={handleSkipClick}
            aria-label="Skip Armoury Tour"
            className="inline-flex items-center justify-center gap-1 px-3 min-h-[48px] rounded-xl bg-transparent hover:bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[var(--sf-text-muted)] hover:text-[var(--sf-text)] text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Skip</span>
          </button>

          <button
            type="button"
            data-testid="armoury-tour-next-btn"
            onClick={handleAdvanceClick}
            className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[48px] rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-sm font-extrabold uppercase tracking-wide shadow-sm transition-colors whitespace-nowrap"
          >
            <span>{stepConfig.ctaLabel}</span>
            {step !== 'synergies' && (
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
