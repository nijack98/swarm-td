import React, { useEffect, useRef, useState } from 'react';
import { Gauge, Pause } from 'lucide-react';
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
      glow: 'rgba(245, 158, 11, 0.38)',
      badgeText: 'text-amber-300',
      buttonClasses:
        'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/75 text-amber-300',
      label: 'Paused (0x)',
    };
  }
  if (speed === 0.5) {
    return {
      stroke: '#38bdf8',
      glow: 'rgba(56, 189, 248, 0.34)',
      badgeText: 'text-sky-300',
      buttonClasses:
        'bg-[#132233] hover:bg-[#192d43] border-sky-400/60 text-sky-300',
      label: '0.5x',
    };
  }
  if (speed === 1) {
    return {
      stroke: '#10b981',
      glow: 'rgba(16, 185, 129, 0.36)',
      badgeText: 'text-emerald-300',
      buttonClasses:
        'bg-[#112423] hover:bg-[#16302e] border-emerald-400/65 text-emerald-300',
      label: '1x',
    };
  }
  if (speed === 2) {
    return {
      stroke: '#22d3ee',
      glow: 'rgba(34, 211, 238, 0.36)',
      badgeText: 'text-cyan-300',
      buttonClasses:
        'bg-[#11252e] hover:bg-[#16313d] border-cyan-400/65 text-cyan-300',
      label: '2x',
    };
  }
  if (speed === 3) {
    return {
      stroke: '#fbbf24',
      glow: 'rgba(251, 191, 36, 0.36)',
      badgeText: 'text-amber-300',
      buttonClasses:
        'bg-[#262013] hover:bg-[#332a17] border-amber-400/65 text-amber-300',
      label: '3x',
    };
  }
  if (speed === 4) {
    return {
      stroke: '#fb923c',
      glow: 'rgba(251, 146, 60, 0.38)',
      badgeText: 'text-orange-300',
      buttonClasses:
        'bg-[#2a1c12] hover:bg-[#382416] border-orange-400/70 text-orange-300',
      label: '4x',
    };
  }
  return {
    stroke: '#f97316',
    glow: 'rgba(249, 115, 22, 0.48)',
    badgeText: 'text-orange-400',
    buttonClasses:
      'bg-orange-500/22 hover:bg-orange-500/32 border-orange-400/85 text-orange-300',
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
 */
export const SpeedDial: React.FC<SpeedDialProps> = ({
  speed,
  isPaused,
  onSelectSpeed,
}) => {
  const [open, setOpen] = useState(false);
  const dialSurfaceRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const effectiveSpeed: SimSpeed = isPaused ? 0 : speed;
  const activeIdx = getSpeedNotchIndex(effectiveSpeed);
  const activeAngle = getNotchAngleDeg(activeIdx);
  const theme = getSpeedTheme(effectiveSpeed);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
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
    // Let center hub button handle its own click cleanly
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
          onPointerDown={() => setOpen(false)}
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
          className="absolute bottom-[calc(100%+10px)] left-0 z-40 w-[212px] h-[212px] rounded-full bg-[#0c131d] border border-[#2d4057] shadow-2xl select-none touch-none"
          style={{
            boxShadow: `0 16px 38px rgba(0, 0, 0, 0.65), 0 0 0 1px ${theme.glow}`,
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
              stroke="#1c2a3a"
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
                  stroke={isSelected ? '#f8fafc' : idx <= activeIdx ? theme.stroke : '#475569'}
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
              fill="#0d141e"
              stroke={theme.stroke}
              strokeWidth="3"
            />
            <circle cx={knobPos.x} cy={knobPos.y} r="3.5" fill="#f8fafc" />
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
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-8 h-6 flex items-center justify-center rounded-md font-mono-num text-[10px] font-bold transition-colors ${
                  isSelected
                    ? `${theme.badgeText} bg-[#182536] border border-slate-300/60 shadow`
                    : 'text-slate-400 hover:text-slate-100'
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
              setOpen(false);
            }}
            aria-label={`Collapse speed dial (${theme.label})`}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[56px] h-[56px] rounded-full bg-[#131d2b] hover:bg-[#1a283b] border border-[#31455e] flex flex-col items-center justify-center shadow-inner transition-colors"
          >
            {effectiveSpeed === 0 ? (
              <>
                <Pause className="w-4 h-4 text-amber-300 fill-current" />
                <span className="font-mono-num text-[10px] font-bold text-amber-300 leading-none mt-0.5">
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
                <span className="text-[8px] uppercase tracking-wider text-slate-400 mt-0.5">
                  Speed
                </span>
              </>
            )}
          </button>

          {/* Bottom notch range hint in open 90° bottom gap */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 text-[9px] font-mono-num uppercase tracking-wider text-slate-500 whitespace-nowrap"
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
          setOpen((prev) => !prev);
        }}
        aria-label={`Simulation speed control: ${theme.label}`}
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
