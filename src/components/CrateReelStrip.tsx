import React, { useEffect, useImperativeHandle, useRef } from 'react';
import {
  CrateRouletteStrip,
  computeReelTrackTranslateXPx,
} from '../config/crateReel';
import { SUPPLY_CRATE_TIER_BY_ID } from '../config/supplyCrates';
import { SupplyCrateTierId } from '../config/types';

export interface CrateReelLiveFramePayload {
  /** Floating slot coordinate currently under the center reticle (`x = 0`). */
  slotUnits: number;
  /** `0..1` crossing flash pulse on the center vertical laser reticle. */
  reticlePulse?: number;
  /** Active rarity colour tinting the center laser reticle (updated imperatively, zero React setState). */
  reticleTierId?: SupplyCrateTierId;
  /** True once the winning crate has locked under the reticle. */
  reticleLocked?: boolean;
  /** `0..1` progress of the Reel Clear & Hero Promotion phase. */
  clearProgress?: number;
  /** True once the hero `IndustrialCrate3D` takes over the centered winning crate. */
  hideWinnerSlot?: boolean;
  /** Subtle rail micro-tremor. */
  railShakeY?: number;
}

export interface CrateReelStripHandle {
  /** Returns `{ crateWidthPx, gapPx, stridePx, widthToStrideRatio }` from cached ResizeObserver metrics. */
  getMetrics: () => {
    crateWidthPx: number;
    gapPx: number;
    stridePx: number;
    widthToStrideRatio: number;
  };
  /** High-frequency 60fps imperative track, slot-parting & reticle update (zero VDOM churn, zero layout reads). */
  updateFrame: (frame: CrateReelLiveFramePayload) => void;
}

interface CrateReelStripProps {
  strip: CrateRouletteStrip;
  /** Initial integer slot index around which active crates (`±6.5`) are visible. */
  windowCenterIndex: number;
  /** Initial rarity colour tinting the center laser reticle. */
  reticleTierId: SupplyCrateTierId;
  /** True once the winning crate has halted under the reticle. */
  reticleLocked?: boolean;
  /** Hide the winning slot when the hero `IndustrialCrate3D` takes over during promotion. */
  hideWinnerSlot?: boolean;
}

/** Active display radius (`±6.5` crates = max 13 visible 3D crates painted at once, zero React remounts). */
const ACTIVE_DISPLAY_RADIUS = 6.5;

/**
 * Full-Bleed CS:GO-Style Horizontal 3D Supply Crate Reel (`v0.17.2-alpha`).
 * - Driven purely by a continuous 60fps `requestAnimationFrame` eased curve writing `translate3d(x, 0, 0)`
 *   directly to DOM refs (zero MP3 envelope coupling, zero React re-renders during the spin).
 * - Caches layout metrics via `ResizeObserver` so the 60fps tick loop performs zero layout reads.
 * - Full-bleed edge-to-edge conveyor stage with smooth `--sf-*` surface edge fades flush to modal borders.
 * - Keeps `.sf-reel-viewport` -> `.sf-reel-track` -> `.sf-reel-crate-cube` strictly pure `preserve-3d`.
 */
export const CrateReelStrip = React.forwardRef<
  CrateReelStripHandle,
  CrateReelStripProps
>(function CrateReelStrip(
  {
    strip,
    windowCenterIndex,
    reticleTierId,
    reticleLocked = false,
    hideWinnerSlot = false,
  },
  ref
) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const railFrameRef = useRef<HTMLDivElement | null>(null);
  const edgeVignetteRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const floorTrackRef = useRef<HTMLDivElement | null>(null);
  const reticleRef = useRef<HTMLDivElement | null>(null);
  const reticleLineRef = useRef<HTMLDivElement | null>(null);
  const measureProbeRef = useRef<HTMLDivElement | null>(null);
  const gapProbeRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const floorSlotRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const lastReticleTierRef = useRef<SupplyCrateTierId>(reticleTierId);

  const reticleTierDef = SUPPLY_CRATE_TIER_BY_ID[reticleTierId];

  const computeMetricsFromProbes = () => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
    const fallbackW = Math.max(62, Math.min(92, vw * 0.16));
    const fallbackGap = Math.max(36, Math.min(56, vw * 0.095));
    const probeW = measureProbeRef.current?.offsetWidth || fallbackW;
    const probeGap = gapProbeRef.current?.offsetWidth || fallbackGap;
    const crateWidthPx = Math.max(54, probeW);
    const gapPx = Math.max(30, probeGap);
    const stridePx = crateWidthPx + gapPx;
    return {
      crateWidthPx,
      gapPx,
      stridePx,
      widthToStrideRatio: crateWidthPx / stridePx,
    };
  };

  const metricsCacheRef = useRef(computeMetricsFromProbes());

  useEffect(() => {
    const syncMetrics = () => {
      metricsCacheRef.current = computeMetricsFromProbes();
    };
    syncMetrics();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncMetrics);
    if (stageRef.current) ro.observe(stageRef.current);
    if (measureProbeRef.current) ro.observe(measureProbeRef.current);
    if (gapProbeRef.current) ro.observe(gapProbeRef.current);
    return () => ro.disconnect();
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      getMetrics: () => metricsCacheRef.current,
      updateFrame: (frame: CrateReelLiveFramePayload) => {
        const { stridePx } = metricsCacheRef.current;
        const txPx = computeReelTrackTranslateXPx(frame.slotUnits, stridePx);
        const shakeY = frame.railShakeY ?? 0;
        const trackTx = `translate3d(${txPx.toFixed(2)}px, ${shakeY.toFixed(2)}px, 0)`;

        if (trackRef.current) {
          trackRef.current.style.webkitTransform = trackTx;
          trackRef.current.style.transform = trackTx;
        }
        if (floorTrackRef.current) {
          floorTrackRef.current.style.webkitTransform = trackTx;
          floorTrackRef.current.style.transform = trackTx;
        }

        if (
          frame.reticleTierId &&
          frame.reticleTierId !== lastReticleTierRef.current &&
          stageRef.current
        ) {
          lastReticleTierRef.current = frame.reticleTierId;
          const nextDef = SUPPLY_CRATE_TIER_BY_ID[frame.reticleTierId];
          stageRef.current.style.setProperty('--reticle-color', nextDef.cssVar);
        }

        if (typeof frame.reticleLocked === 'boolean' && reticleRef.current) {
          reticleRef.current.dataset.reticleLocked = frame.reticleLocked
            ? 'true'
            : 'false';
        }

        const clearP = Math.max(0, Math.min(1, frame.clearProgress ?? 0));
        const shouldHideWinner = Boolean(frame.hideWinnerSlot);

        // Imperatively cull off-screen slots & animate visible slots without any React VDOM churn
        const totalSlots = strip.slots.length;
        for (let idx = 0; idx < totalSlots; idx++) {
          const slotEl = slotRefs.current[idx];
          if (!slotEl) continue;
          const flEl = floorSlotRefs.current[idx];
          const distSlots = Math.abs(frame.slotUnits - idx);

          if (distSlots > ACTIVE_DISPLAY_RADIUS) {
            if (slotEl.style.display !== 'none') {
              slotEl.style.display = 'none';
            }
            if (flEl && flEl.style.display !== 'none') {
              flEl.style.display = 'none';
            }
            continue;
          }

          if (slotEl.style.display === 'none') {
            slotEl.style.display = 'block';
          }
          if (flEl && flEl.style.display === 'none') {
            flEl.style.display = 'block';
          }

          const isWinner = idx === strip.winningIndex;
          const baseLocalX = -idx * stridePx;

          if (isWinner && shouldHideWinner) {
            const hideTx = `translate3d(${baseLocalX.toFixed(1)}px, 0px, 0) scale(0.001)`;
            slotEl.style.webkitTransform = hideTx;
            slotEl.style.transform = hideTx;
            if (flEl) flEl.style.opacity = '0';
            continue;
          }

          let partOutwardX = 0;
          let slotScale = 1;
          if (!isWinner && clearP > 0) {
            const dir = idx > strip.winningIndex ? -1 : 1;
            const ease = 1 - Math.pow(1 - clearP, 2.4);
            partOutwardX = dir * ease * stridePx * 1.15;
            slotScale = Math.max(0.001, 1 - ease * 0.42);
          } else {
            const centerBoost = Math.max(0, 1 - distSlots * 1.15);
            slotScale = 1 + centerBoost * 0.055;
          }

          const slotTx = `translate3d(${(baseLocalX + partOutwardX).toFixed(1)}px, 0px, 0) scale(${slotScale.toFixed(3)})`;
          slotEl.style.webkitTransform = slotTx;
          slotEl.style.transform = slotTx;
          slotEl.style.opacity =
            !isWinner && clearP > 0
              ? Math.max(0, 1 - clearP * 1.25).toFixed(3)
              : '1';

          if (flEl) {
            const flTx = `translate3d(${(baseLocalX + partOutwardX).toFixed(1)}px, 0px, 0)`;
            flEl.style.webkitTransform = flTx;
            flEl.style.transform = flTx;
            const prox = Math.max(0.32, 1 - distSlots * 0.28);
            const fadeMult = isWinner ? 1 - clearP : Math.max(0, 1 - clearP * 1.3);
            flEl.style.opacity = (prox * fadeMult).toFixed(3);
          }
        }

        if (railFrameRef.current) {
          railFrameRef.current.style.opacity = Math.max(0, 1 - clearP * 1.35).toFixed(3);
        }
        if (edgeVignetteRef.current) {
          edgeVignetteRef.current.style.opacity = Math.max(0, 1 - clearP * 1.35).toFixed(3);
        }

        if (reticleRef.current) {
          const pulse = Math.max(0, Math.min(1, frame.reticlePulse ?? 0));
          const retractScaleY = 1 + clearP * 0.24;
          const retOp = Math.max(0, 1 - clearP * 1.4);
          const retTx = `translate3d(-50%, -50%, 0) scaleY(${retractScaleY.toFixed(3)})`;
          reticleRef.current.style.webkitTransform = retTx;
          reticleRef.current.style.transform = retTx;
          reticleRef.current.style.opacity = retOp.toFixed(3);

          if (reticleLineRef.current) {
            const lineScaleX = 1 + pulse * 0.95;
            const lineTx = `scaleX(${lineScaleX.toFixed(2)})`;
            reticleLineRef.current.style.webkitTransform = lineTx;
            reticleLineRef.current.style.transform = lineTx;
            reticleLineRef.current.style.opacity = Math.min(1, 0.78 + pulse * 0.22).toFixed(3);
          }
        }
      },
    }),
    [strip.slots.length, strip.winningIndex]
  );

  const initialMetrics = metricsCacheRef.current;
  const initialTrackTx = `translate3d(${computeReelTrackTranslateXPx(
    windowCenterIndex,
    initialMetrics.stridePx
  ).toFixed(1)}px, 0px, 0)`;

  return (
    <div
      ref={stageRef}
      data-testid="crate-roulette-reel"
      data-winning-index={strip.winningIndex}
      data-winning-tier={strip.winningTierId}
      style={
        {
          '--reticle-color': reticleTierDef.cssVar,
        } as React.CSSProperties
      }
      className="sf-reel-stage select-none"
    >
      {/* Hidden responsive width probes matching `--reel-crate-size` and `--reel-gap` */}
      <div
        ref={measureProbeRef}
        aria-hidden="true"
        style={{ width: 'var(--reel-crate-size)', height: 0 }}
        className="absolute opacity-0 pointer-events-none"
      />
      <div
        ref={gapProbeRef}
        aria-hidden="true"
        style={{ width: 'var(--reel-gap)', height: 0 }}
        className="absolute opacity-0 pointer-events-none"
      />

      {/* Full-Bleed Horizontal Supply Conveyor Rail Frame */}
      <div ref={railFrameRef} aria-hidden="true" className="sf-reel-rail-frame" />

      {/* Sibling 2D Static-Rarity Floor Reflection Pools (outside preserve-3d) */}
      <div
        ref={floorTrackRef}
        aria-hidden="true"
        className="sf-reel-floor-track"
        style={{ WebkitTransform: initialTrackTx, transform: initialTrackTx }}
      >
        {strip.slots.map((slot) => {
          const tier = SUPPLY_CRATE_TIER_BY_ID[slot.tierId];
          const localX = -slot.index * initialMetrics.stridePx;
          const flTx = `translate3d(${localX.toFixed(1)}px, 0px, 0)`;
          const initiallyVisible =
            Math.abs(slot.index - windowCenterIndex) <= ACTIVE_DISPLAY_RADIUS;
          return (
            <div
              key={`reel-floor-${slot.index}`}
              ref={(el) => {
                floorSlotRefs.current[slot.index] = el;
              }}
              className="sf-reel-slot-glow"
              style={
                {
                  '--reel-tier-color': tier.cssVar,
                  display: initiallyVisible ? 'block' : 'none',
                  WebkitTransform: flTx,
                  transform: flTx,
                } as React.CSSProperties
              }
            />
          );
        })}
      </div>

      {/* Pure Unclipped 3D Horizontal Isometric Crate Strip (Left -> Right) */}
      <div className="sf-reel-viewport">
        <div
          ref={trackRef}
          data-testid="crate-reel-track"
          className="sf-reel-track"
          style={{ WebkitTransform: initialTrackTx, transform: initialTrackTx }}
        >
          {strip.slots.map((slot) => {
            const tier = SUPPLY_CRATE_TIER_BY_ID[slot.tierId];
            const localX = -slot.index * initialMetrics.stridePx;
            const isHiddenWinner = slot.isWinner && hideWinnerSlot;
            const initiallyVisible =
              Math.abs(slot.index - windowCenterIndex) <= ACTIVE_DISPLAY_RADIUS;
            const slotTx = `translate3d(${localX.toFixed(1)}px, 0px, 0) scale(${
              isHiddenWinner ? '0.001' : '1'
            })`;

            return (
              <div
                key={`reel-crate-${slot.index}`}
                ref={(el) => {
                  slotRefs.current[slot.index] = el;
                }}
                data-reel-slot-index={slot.index}
                data-reel-slot-tier={slot.tierId}
                data-reel-winner={slot.isWinner ? 'true' : undefined}
                className="sf-reel-slot"
                style={
                  {
                    '--reel-tier-color': tier.cssVar,
                    display: initiallyVisible ? 'block' : 'none',
                    WebkitTransform: slotTx,
                    transform: slotTx,
                  } as React.CSSProperties
                }
              >
                <div className="sf-reel-crate-cube">
                  {/* Front Brushed-Steel Faceplate with Static Rarity Hazard Stripes & Badge */}
                  <div className="sf-reel-face sf-reel-face--front">
                    <div className="sf-reel-hazard top-[5px]" />
                    <div className="sf-reel-hazard bottom-[5px]" />

                    <div className="sf-crate3d-bracket top-1 left-1 border-t-[2px] border-l-[2px] rounded-tl-[2px]" />
                    <div className="sf-crate3d-bracket top-1 right-1 border-t-[2px] border-r-[2px] rounded-tr-[2px]" />
                    <div className="sf-crate3d-bracket bottom-1 left-1 border-b-[2px] border-l-[2px] rounded-bl-[2px]" />
                    <div className="sf-crate3d-bracket bottom-1 right-1 border-b-[2px] border-r-[2px] rounded-br-[2px]" />

                    <div className="sf-crate3d-strap left-[18%]" />
                    <div className="sf-crate3d-strap right-[18%]" />

                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div
                        style={{
                          borderColor: tier.cssBorderVar,
                          backgroundColor: 'var(--sf-surface)',
                          color: tier.cssVar,
                        }}
                        className="px-2 py-0.5 rounded border font-display text-[10px] sm:text-xs font-extrabold uppercase tracking-widest shadow-sm flex flex-col items-center leading-none"
                      >
                        <span>{tier.code}</span>
                        <span className="text-[7px] tracking-wider text-[var(--sf-text-muted)] mt-0.5">
                          SF-CRATE
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Top Lid Isometric Plate */}
                  <div className="sf-reel-face sf-reel-face--top">
                    <div className="sf-crate3d-strap left-[18%]" />
                    <div className="sf-crate3d-strap right-[18%]" />
                  </div>

                  {/* Left Side Isometric Wall */}
                  <div className="sf-reel-face sf-reel-face--left">
                    <div className="sf-reel-hazard top-[5px]" />
                    <div className="sf-reel-hazard bottom-[5px]" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sibling 2D Full-Bleed Left/Right Edge Fade (0% -> 100% modal width, active --sf-* surface tokens) */}
      <div
        ref={edgeVignetteRef}
        data-testid="crate-reel-edge-fade"
        aria-hidden="true"
        className="sf-reel-edge-vignette"
      />

      {/* Center Vertical Laser & Tactical Bracket Selector Reticle */}
      <div
        ref={reticleRef}
        data-testid="crate-reel-reticle"
        data-reticle-locked={reticleLocked ? 'true' : 'false'}
        aria-hidden="true"
        className="sf-reel-reticle"
      >
        <div className="sf-reel-reticle-bracket sf-reel-reticle-bracket--top" />
        <div ref={reticleLineRef} className="sf-reel-reticle-line" />
        <div className="sf-reel-reticle-bracket sf-reel-reticle-bracket--bottom" />
      </div>
    </div>
  );
});
