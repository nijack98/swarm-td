import React, { useEffect, useState } from 'react';
import { Lock, Radio } from 'lucide-react';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';

const SCRAMBLE_GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789/#*';
const DECRYPT_DURATION_MS = 280;
const DECRYPT_STEP_MS = 40;

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Safe shared radar tactile + audio feedback.
 * Never throws if Web Audio is locked/muted.
 */
export function triggerRadarFeedback(): void {
  try {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playSelect();
  } catch {
    // Audio locked or unavailable in headless environments
  }
  try {
    getSharedHaptics().uiTap();
  } catch {
    // Haptics unavailable
  }
}

/**
 * Briefly scrambles `targetText` over ~280ms whenever `triggerKey` changes,
 * resolving cleanly to the exact readable string. Respects reduced motion.
 */
export function useDecryptReveal(
  targetText: string,
  triggerKey: string
): { text: string; decrypting: boolean } {
  const [state, setState] = useState<{ text: string; decrypting: boolean }>(() => ({
    text: targetText,
    decrypting: false,
  }));

  useEffect(() => {
    if (prefersReducedMotion() || !targetText) {
      setState({ text: targetText, decrypting: false });
      return;
    }

    const startTime = Date.now();
    let frame = 0;

    const buildScrambled = (progress: number): string => {
      const revealCount = Math.floor(targetText.length * progress);
      let out = '';
      for (let i = 0; i < targetText.length; i++) {
        const ch = targetText[i];
        if (ch === ' ' || ch === '·' || ch === '-' || ch === ':' || i < revealCount) {
          out += ch;
        } else {
          const gIdx = (frame * 7 + i * 13) % SCRAMBLE_GLYPHS.length;
          out += SCRAMBLE_GLYPHS[gIdx];
        }
      }
      return out;
    };

    setState({ text: buildScrambled(0.15), decrypting: true });

    const intervalId = window.setInterval(() => {
      frame += 1;
      const elapsed = Date.now() - startTime;
      const progress = Math.min(1, elapsed / DECRYPT_DURATION_MS);
      if (progress >= 1) {
        window.clearInterval(intervalId);
        setState({ text: targetText, decrypting: false });
      } else {
        setState({ text: buildScrambled(progress), decrypting: true });
      }
    }, DECRYPT_STEP_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [targetText, triggerKey]);

  return state;
}

/**
 * Pure decorative 4-corner tactical L-bracket crosshair lock-on frame.
 */
export const RadarCrosshairBrackets: React.FC<{
  className?: string;
  sizeClass?: string;
  colorClass?: string;
}> = ({
  className = '',
  sizeClass = 'w-2.5 h-2.5',
  colorClass = 'border-[var(--sf-accent)]',
}) => (
  <span
    aria-hidden="true"
    className={`pointer-events-none absolute inset-0 ${className}`}
  >
    <span className={`absolute top-0 left-0 border-t-2 border-l-2 rounded-tl-xs ${sizeClass} ${colorClass}`} />
    <span className={`absolute top-0 right-0 border-t-2 border-r-2 rounded-tr-xs ${sizeClass} ${colorClass}`} />
    <span className={`absolute bottom-0 left-0 border-b-2 border-l-2 rounded-bl-xs ${sizeClass} ${colorClass}`} />
    <span className={`absolute bottom-0 right-0 border-b-2 border-r-2 rounded-br-xs ${sizeClass} ${colorClass}`} />
  </span>
);

export const ClassifiedBeaconBadge: React.FC<{
  label?: string;
  active?: boolean;
  className?: string;
}> = ({ label = 'CLASSIFIED — TAP FOR INTEL', active = false, className = '' }) => (
  <span
    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border font-mono-num text-[9.5px] font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors ${
      active
        ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] text-[var(--sf-accent-text)]'
        : 'bg-[var(--sf-surface-3)] border-[var(--sf-border-strong)] text-[var(--sf-text-secondary)]'
    } ${className}`}
  >
    <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
      <span className="sf-radar-ping absolute inline-flex h-full w-full rounded-full bg-[var(--sf-accent)] opacity-75" />
      <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--sf-accent)]" />
    </span>
    <Lock className="w-2.5 h-2.5 shrink-0 opacity-85" aria-hidden="true" />
    <span>{label}</span>
  </span>
);

export interface ClassifiedIntelPeekProps {
  title: string;
  subtitle?: string;
  detail: string;
  tag?: string;
  triggerKey: string;
  className?: string;
  testId?: string;
}

/**
 * Compact crosshair-bracketed intel reveal card shown when tapping any
 * locked / upcoming / classified beacon across the UI.
 */
export const ClassifiedIntelPeek: React.FC<ClassifiedIntelPeekProps> = ({
  title,
  subtitle,
  detail,
  tag = 'CLASSIFIED INTEL',
  triggerKey,
  className = '',
  testId,
}) => {
  const revealedTitle = useDecryptReveal(title, triggerKey);

  return (
    <div
      data-testid={testId}
      className={`relative rounded-xl border border-[var(--sf-accent-border)] sf-radar-grid p-2.5 sm:p-3 overflow-hidden ${className}`}
    >
      <RadarCrosshairBrackets sizeClass="w-2.5 h-2.5" />
      <div className="relative z-[1] space-y-1">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1 font-mono-num text-[9.5px] font-extrabold uppercase tracking-wider text-[var(--sf-accent-text)]">
            <Radio className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>{revealedTitle.decrypting ? 'DECRYPTING INTEL…' : tag}</span>
          </span>
          {subtitle && (
            <span className="font-mono-num text-[10px] font-bold text-[var(--sf-text-muted)]">
              {subtitle}
            </span>
          )}
        </div>
        <div className="font-display text-sm font-extrabold text-[var(--sf-text)] leading-tight">
          {revealedTitle.text}
        </div>
        <p className="text-[11px] sm:text-xs text-[var(--sf-text-secondary)] leading-snug">
          {detail}
        </p>
      </div>
    </div>
  );
};
