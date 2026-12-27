import React, { useEffect, useRef, useState } from 'react';
import { Gauge, Pause } from 'lucide-react';
import {
  DEFAULT_PC_KEYBINDS,
  PcKeybindMap,
  formatKeybindLabel,
} from '../config/hotkeys';
import { SimSpeed } from '../config/types';
import {
  DIAL_START_ANGLE_DEG,
  SPEED_NOTCHES,
  getNotchAngleDeg,
  getSpeedNotchIndex,
  snapPointerOffsetToSpeed,
} from '../engine/simClock';

interface SpeedDialProps {
  speed: SimSpeed;
  isPaused: boolean;
  onSelectSpeed: (speed: SimSpeed) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  pcKeybinds?: PcKeybindMap;
}

interface SpeedTheme {
  stroke: string;
  glow: string;
  badgeText: string;
  buttonClasses: string;
  label: string;
}

function getSpeedTheme(speed: SimSpeed): SpeedTheme {
  if (speed === 0) {
    return {
      stroke: '#f59e0b',
      glow: 'rgba(245, 158, 11, 0.35)',
      badgeText: 'text-[var(--sf-warning-text)]',
      buttonClasses:
        'bg-[var(--sf-warning-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]',
      label: 'Paused (0x)',
    };
  }
  if (speed === 0.5) {
    return {
      stroke: '#0ea5e9',
      glow: 'rgba(14, 165, 233, 0.32)',
      badgeText: 'text-[var(--sf-secondary-text)]',
      buttonClasses:
        'bg-[var(--sf-secondary-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]',
      label: '0.5x',
    };
  }
  if (speed === 1) {
    return {
      stroke: '#10b981',
      glow: 'rgba(16, 185, 129, 0.34)',
      badgeText: 'text-[var(--sf-success-text)]',
      buttonClasses:
        'bg-[var(--sf-success-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-success-border)] text-[var(--sf-success-text)]',
      label: '1x',
    };
  }
  if (speed === 2) {
    return {
      stroke: '#06b6d4',
      glow: 'rgba(6, 182, 212, 0.34)',
      badgeText: 'text-[var(--sf-secondary-text)]',
      buttonClasses:
        'bg-[var(--sf-secondary-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]',
      label: '2x',
    };
  }
  if (speed === 3) {
    return {
      stroke: '#f59e0b',
      glow: 'rgba(245, 158, 11, 0.34)',
      badgeText: 'text-[var(--sf-warning-text)]',
      buttonClasses:
        'bg-[var(--sf-warning-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]',
      label: '3x',
    };
  }
  if (speed === 4) {
    return {
      stroke: '#f97316',
      glow: 'rgba(249, 115, 22, 0.36)',
      badgeText: 'text-[var(--sf-accent-text)]',
      buttonClasses:
        'bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]',
      label: '4x',
    };
  }
  return {
    stroke: '#ea580c',
    glow: 'rgba(234, 88, 12, 0.42)',
    badgeText: 'text-[var(--sf-accent-text)]',
    buttonClasses:
      'bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-accent)] text-[var(--sf-accent-text)]',
    label: '5x',
  };
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + Math.cos(rad) * radius,
    y: cy + Math.sin(rad) * radius,
  };
}

function describeClockwiseArc(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number
): string {
  const sweep = endDeg - startDeg;
  if (sweep <= 0.1) return '';
  const start = polarToCartesian(cx, cy, radius, startDeg);
  const end = polarToCartesian(cx, cy, radius, endDeg);
  const largeArcFlag = sweep > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

const DIAL_SIZE = 212;
const DIAL_CX = DIAL_SIZE / 2; // 106
const DIAL_CY = DIAL_SIZE / 2; // 106
const ARC_RADIUS = 62;
const LABEL_RADIUS = 85;
const TICK_INNER = 53;
const TICK_OUTER = 70;

/**
 * Unified Bottom-Left Speed Control Button + Expandable 270° Radial Speedometer Dial.
 * Snapped notches from far-left to far-right: 0x (Pause) -> 0.5x -> 1x -> 2x -> 3x -> 4x -> 5x.
 * Fully theme-aware across all 5 visual palettes (including Daylight).
 */
export const SpeedDial: React.FC<SpeedDialProps> = ({
  speed,
  isPaused,
  onSelectSpeed,
  open: controlledOpen,
  onOpenChange,
  pcKeybinds = DEFAULT_PC_KEYBINDS,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const updateOpen = (next: boolean) => {
    setInternalOpen(next);
    onOpenChange?.(next);
  };
  const dialSurfaceRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const effectiveSpeed: SimSpeed = isPaused ? 0 : speed;
  const activeIdx = getSpeedNotchIndex(effectiveSpeed);
  const activeAngle = getNotchAngleDeg(activeIdx);
  const theme = getSpeedTheme(effectiveSpeed);
  const speedDownKey = formatKeybindLabel(pcKeybinds.speed_down);
  const speedUpKey = formatKeybindLabel(pcKeybinds.speed_up);
  const speedTooltip = `Speed: ${theme.label} (${speedDownKey} slower · ${speedUpKey} faster)`;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        updateOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const applyPointerToDial = (clientX: number, clientY: number) => {
    const el = dialSurfaceRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dx = clientX - cx;
    const dy = clientY - cy;
    // Ignore drags strictly inside center collapse hub radius
    if (Math.hypot(dx, dy) < 24) return;
    const snapped = snapPointerOffsetToSpeed(dx, dy);
    onSelectSpeed(snapped);
  };

  const handleDialPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-testid="speed-dial-center"]')) {
      return;
    }
    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
    applyPointerToDial(e.clientX, e.clientY);
  };

  const handleDialPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    applyPointerToDial(e.clientX, e.clientY);
  };

  const handleDialPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore synthetic events
    }
  };

  const fullTrackPath = describeClockwiseArc(
    DIAL_CX,
    DIAL_CY,
    ARC_RADIUS,
    DIAL_START_ANGLE_DEG,
    DIAL_START_ANGLE_DEG + 270
  );
  const activeArcPath =
    activeIdx > 0
      ? describeClockwiseArc(
          DIAL_CX,
          DIAL_CY,
          ARC_RADIUS,
          DIAL_START_ANGLE_DEG,
          activeAngle
        )
      : '';
  const knobPos = polarToCartesian(DIAL_CX, DIAL_CY, ARC_RADIUS, activeAngle);
  const needleInner = polarToCartesian(DIAL_CX, DIAL_CY, 29, activeAngle);
  const needleOuter = polarToCartesian(DIAL_CX, DIAL_CY, ARC_RADIUS - 7, activeAngle);

  return (
    <div className="relative shrink-0">
      {/* Transparent click-away backdrop to collapse dial when tapping outside */}
      {open && (
        <div
          data-testid="speed-dial-backdrop"
          aria-hidden="true"
          onPointerDown={() => updateOpen(false)}
          className="fixed inset-0 z-30 bg-transparent"
        />
      )}

      {/* Expandable 270° Radial Speedometer Dial anchored above bottom-left */}
      {open && (
        <div
          ref={dialSurfaceRef}
          data-testid="speed-dial-popover"
          role="dialog"
          aria-label="Simulation speed dial"
          onPointerDown={handleDialPointerDown}
          onPointerMove={handleDialPointerMove}
          onPointerUp={handleDialPointerUp}
          onPointerCancel={handleDialPointerUp}
          className="absolute bottom-[calc(100%+10px)] left-0 z-40 w-[212px] h-[212px] rounded-full bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] shadow-2xl select-none touch-none"
          style={{
            boxShadow: `0 16px 34px rgba(15, 23, 42, 0.28), 0 0 0 1px ${theme.glow}`,
          }}
        >
          {/* SVG 270° Arc, Ticks, Needle & Active Knob */}
          <svg
            viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
            className="w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            {/* Base 270° track */}
            <path
              d={fullTrackPath}
              fill="none"
              stroke="var(--sf-dial-track)"
              strokeWidth="12"
              strokeLinecap="round"
            />

            {/* Active filled arc segment */}
            {activeArcPath && (
              <path
                d={activeArcPath}
                fill="none"
                stroke={theme.stroke}
                strokeWidth="12"
                strokeLinecap="round"
              />
            )}

            {/* 7 Snapped Notch Tick Marks */}
            {SPEED_NOTCHES.map((notch, idx) => {
              const ang = getNotchAngleDeg(idx);
              const p1 = polarToCartesian(DIAL_CX, DIAL_CY, TICK_INNER, ang);
              const p2 = polarToCartesian(DIAL_CX, DIAL_CY, TICK_OUTER, ang);
              const isSelected = idx === activeIdx;
              return (
                <line
                  key={notch}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={
                    isSelected
                      ? 'var(--sf-text)'
                      : idx <= activeIdx
                        ? theme.stroke
                        : 'var(--sf-dial-tick)'
                  }
                  strokeWidth={isSelected ? 3 : 1.75}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Crisp Speedometer Needle */}
            <line
              x1={needleInner.x}
              y1={needleInner.y}
              x2={needleOuter.x}
              y2={needleOuter.y}
              stroke={theme.stroke}
              strokeWidth="3"
              strokeLinecap="round"
            />

            {/* Active Snapped Knob */}
            <circle
              cx={knobPos.x}
              cy={knobPos.y}
              r="9"
              fill="var(--sf-surface)"
              stroke={theme.stroke}
              strokeWidth="3"
            />
            <circle cx={knobPos.x} cy={knobPos.y} r="3.5" fill="var(--sf-text)" />
          </svg>

          {/* Accessible & Tappable Notch Labels along the 270° Arc */}
          {SPEED_NOTCHES.map((notch, idx) => {
            const ang = getNotchAngleDeg(idx);
            const pos = polarToCartesian(DIAL_CX, DIAL_CY, LABEL_RADIUS, ang);
            const isSelected = idx === activeIdx;
            const notchLabel = notch === 0 ? '0x' : `${notch}x`;
            return (
              <button
                key={notch}
                type="button"
                tabIndex={-1}
                data-testid={`speed-notch-${notch}`}
                aria-label={
                  notch === 0 ? 'Set speed 0x (Pause)' : `Set speed ${notch}x`
                }
                aria-pressed={isSelected}
                onClick={(e) => {
                  e.stopPropagation();
                  e.currentTarget.blur();
                  onSelectSpeed(notch);
                }}
                style={{
                  left: `${pos.x}px`,
                  top: `${pos.y}px`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-9 h-7 flex items-center justify-center rounded-md font-mono-num text-[10px] font-bold transition-colors ${
                  isSelected
                    ? `${theme.badgeText} bg-[var(--sf-surface-3)] border border-[var(--sf-border-strong)] shadow-sm`
                    : 'text-[var(--sf-text-muted)] hover:text-[var(--sf-text)]'
                }`}
              >
                {notchLabel}
              </button>
            );
          })}

          {/* Center Hub Button (shows active readout; tap to collapse) */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="speed-dial-center"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              updateOpen(false);
            }}
            aria-label={`Collapse speed dial (${theme.label})`}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[56px] h-[56px] rounded-full bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] flex flex-col items-center justify-center shadow-inner transition-colors"
          >
            {effectiveSpeed === 0 ? (
              <>
                <Pause className="w-4 h-4 text-[var(--sf-warning-text)] fill-current" />
                <span className="font-mono-num text-[10px] font-bold text-[var(--sf-warning-text)] leading-none mt-0.5">
                  0x
                </span>
              </>
            ) : (
              <>
                <span
                  className={`font-mono-num text-sm font-extrabold leading-none ${theme.badgeText}`}
                >
                  {effectiveSpeed}x
                </span>
                <span className="text-[8px] uppercase tracking-wider text-[var(--sf-text-muted)] mt-0.5">
                  Speed
                </span>
              </>
            )}
          </button>

          {/* Bottom notch range hint in open 90° bottom gap */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 text-[9px] font-mono-num uppercase tracking-wider text-[var(--sf-text-dim)] whitespace-nowrap"
          >
            {effectiveSpeed === 0 ? 'PAUSED' : 'DRAG ARC'}
          </div>
        </div>
      )}

      {/* Compact Bottom-Left Speed Control Readout Button */}
      <button
        type="button"
        tabIndex={-1}
        data-testid="speed-control-trigger"
        onClick={(e) => {
          e.currentTarget.blur();
          updateOpen(!open);
        }}
        title={speedTooltip}
        aria-label={`Simulation speed control: ${theme.label} (${speedDownKey} slower, ${speedUpKey} faster)`}
        aria-expanded={open}
        className={`relative z-40 flex items-center justify-center gap-1.5 px-3 h-9 min-w-[66px] rounded-lg border font-mono-num text-xs font-bold transition-colors ${theme.buttonClasses}`}
      >
        {effectiveSpeed === 0 ? (
          <>
            <Pause className="w-3.5 h-3.5 fill-current shrink-0" />
            <span>0x</span>
          </>
        ) : (
          <>
            <Gauge className="w-3.5 h-3.5 shrink-0" />
            <span>{effectiveSpeed}x</span>
          </>
        )}
      </button>
    </div>
  );
};
