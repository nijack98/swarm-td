import React, { useEffect, useImperativeHandle, useRef } from 'react';
import {
  CrateBreakApartState,
  CrateRevealPhase,
  getTierSpotlightProfile,
  getTierSpotlightSpecs,
  isSpotlightBeamIgnited,
} from '../config/crateAudio';
import { SUPPLY_CRATE_TIER_BY_ID } from '../config/supplyCrates';
import { SupplyCrateTierId } from '../config/types';

export type CrateSlabFaceId = 'front' | 'back' | 'right' | 'left' | 'top' | 'bottom';

export const ALL_CRATE_FACES: readonly CrateSlabFaceId[] = [
  'front',
  'back',
  'right',
  'left',
  'top',
  'bottom',
] as const;

export interface CrateSurfaceLightingFrame {
  rimTop: number;
  rimLeft: number;
  rimRight: number;
  sheenXPercent: number;
  sheenOpacity: number;
  faceCastOpacity: number;
  cavityGlow: number;
}

export interface CrateLiveFramePayload {
  cubeTransform: string;
  slabTransforms?: Partial<Record<CrateSlabFaceId, string>>;
  disableSlabTransition?: boolean;
  coreTransform?: string;
  coreOpacity?: number;
  /** Imperative CSS variable tint update (`--crate-glow`) without React state churn. */
  glowTierColor?: string;
  lighting?: CrateSurfaceLightingFrame;
  beamOpacities?: Readonly<Record<string, number>>;
  beamScaleY?: Readonly<Record<string, number>>;
  beamScaleX?: Readonly<Record<string, number>>;
  beamAnglesDeg?: Readonly<Record<string, number>>;
  sweeperLeftDeg?: number;
  sweeperRightDeg?: number;
  floorPoolOpacity?: number;
  floorPoolScale?: number;
  /** GPU pulsing core glow disc behind crate/reward (`T2–T5`, strongest on `T4/T5`). */
  tierCoreGlowOpacity?: number;
  tierCoreGlowScale?: number;
  /** GPU rotating radial halo burst (`T5` Mythic signature). */
  mythicHaloOpacity?: number;
  mythicHaloAngleDeg?: number;
  mythicHaloScale?: number;
  /** Crisp GPU lock-in flash burst on reel halt (`T2–T5`, strongest on `T5`). */
  lockInFlashOpacity?: number;
  lockInFlashScale?: number;
}

export interface IndustrialCrate3DHandle {
  /** Returns half the rendered pixel width of `.sf-crate3d-cube` for exact responsive ballistic math. */
  getHalfSizePx: () => number;
  /** High-frequency 60fps DOM update path (zero React VDOM re-render cost). */
  updateFrame: (frame: CrateLiveFramePayload) => void;
}

interface IndustrialCrate3DProps {
  size?: 'sm' | 'lg';
  phase: CrateRevealPhase | 'idle';
  glowTierId: SupplyCrateTierId;
  rolledTierId?: SupplyCrateTierId;
  armLocked?: boolean;
  /** Count of front corner status LEDs lit during ARMING (`0..4`). */
  armedLedCount?: number;
  /** Monotonic pulse key triggering the Music-Switch frame-0 rarity impact ring. */
  musicSwitchPulseKey?: number;
  /** Highest bolt-shear burst stage reached (`0..3` at 35%, 60%, 85%, `4` on detonation). */
  shearBurstStage?: number;
  /** Monotonic counter triggering primary & secondary floor bounce dust puffs. */
  bounceDustKey?: number;
  cameraZoom?: number;
  breakStage?: CrateBreakApartState;
  shakeOffset?: { x: number; y: number; rot: number };
}

/**
 * Grounded floor-rubble resting transforms inside `.sf-crate3d-cube`'s isometric 3D frame.
 * Used as the instant settled fallback for `SKIP >>` and `prefers-reduced-motion`.
 */
export const FACE_FLOOR_REST_TRANSFORM: Record<CrateSlabFaceId, string> = {
  front:
    'translate3d(calc(var(--crate-half) * 0.44), calc(var(--crate-half) * 0.95), calc(var(--crate-half) * 1.46)) rotateY(0deg) rotateX(82deg) rotate3d(0, 0, 1, 16deg) scale(0.6)',
  left:
    'translate3d(calc(var(--crate-half) * -1.48), calc(var(--crate-half) * 0.95), calc(var(--crate-half) * 0.24)) rotateY(-90deg) rotateX(82deg) rotate3d(0, 0, 1, -18deg) scale(0.6)',
  right:
    'translate3d(calc(var(--crate-half) * 1.46), calc(var(--crate-half) * 0.93), calc(var(--crate-half) * -0.22)) rotateY(90deg) rotateX(82deg) rotate3d(0, 0, 1, 21deg) scale(0.58)',
  top:
    'translate3d(calc(var(--crate-half) * -0.82), calc(var(--crate-half) * 0.92), calc(var(--crate-half) * -1.24)) rotateY(0deg) rotateX(84deg) rotate3d(0, 0, 1, -24deg) scale(0.6)',
  back:
    'translate3d(calc(var(--crate-half) * 0.72), calc(var(--crate-half) * 0.92), calc(var(--crate-half) * -1.26)) rotateY(180deg) rotateX(84deg) rotate3d(0, 0, 1, 18deg) scale(0.56)',
  bottom:
    'translate3d(calc(var(--crate-half) * -0.44), calc(var(--crate-half) * 0.97), calc(var(--crate-half) * 1.36)) rotateY(0deg) rotateX(-84deg) rotate3d(0, 0, 1, -11deg) scale(0.57)',
};

const RUBBLE_STRAP_TRANSFORMS = [
  'translate3d(calc(var(--crate-half) * -0.64), calc(var(--crate-half) * 0.98), calc(var(--crate-half) * 1.5)) rotateX(82deg) rotate3d(0, 0, 1, -56deg)',
  'translate3d(calc(var(--crate-half) * 0.68), calc(var(--crate-half) * 0.98), calc(var(--crate-half) * 1.46)) rotateX(82deg) rotate3d(0, 0, 1, 48deg)',
] as const;

const CONE_MOTE_SPECS = [
  { left: '42%', top: '26%', dx: '-16px', delay: '0s' },
  { left: '54%', top: '33%', dx: '18px', delay: '1.1s' },
  { left: '47%', top: '44%', dx: '-12px', delay: '2.2s' },
  { left: '58%', top: '51%', dx: '15px', delay: '0.6s' },
  { left: '38%', top: '56%', dx: '-14px', delay: '1.8s' },
  { left: '52%', top: '63%', dx: '11px', delay: '2.9s' },
] as const;

const SHEAR_BOLT_SPECS = [
  { stage: 1, left: '32%', top: '34%', dx: '-76px', dy: '-54px', rot: '-220deg' },
  { stage: 1, left: '66%', top: '64%', dx: '72px', dy: '42px', rot: '195deg' },
  { stage: 2, left: '68%', top: '33%', dx: '84px', dy: '-48px', rot: '240deg' },
  { stage: 2, left: '31%', top: '65%', dx: '-78px', dy: '46px', rot: '-185deg' },
  { stage: 3, left: '48%', top: '27%', dx: '-28px', dy: '-86px', rot: '-260deg' },
  { stage: 3, left: '54%', top: '29%', dx: '46px', dy: '-82px', rot: '255deg' },
] as const;

const VENT_SPARK_ANGLES_BY_STAGE: Readonly<Record<number, readonly number[]>> = {
  1: [-148, 32],
  2: [-36, 148, -95],
  3: [-125, -55, 22, 158],
  4: [-160, -118, -72, -26, 18, 64, 122, 166],
};

const EMBER_SPECS = [
  { left: '28%', dx: '-14px', delay: '0s' },
  { left: '39%', dx: '11px', delay: '0.5s' },
  { left: '49%', dx: '-8px', delay: '1.1s' },
  { left: '58%', dx: '15px', delay: '0.8s' },
  { left: '67%', dx: '-12px', delay: '1.6s' },
  { left: '74%', dx: '10px', delay: '0.25s' },
] as const;

const LED_CORNER_CLASSES = [
  'top-3.5 left-3.5',
  'top-3.5 right-3.5',
  'bottom-3.5 left-3.5',
  'bottom-3.5 right-3.5',
] as const;

function faceOrientationRotation(face: CrateSlabFaceId): string {
  switch (face) {
    case 'front':
      return '';
    case 'back':
      return 'rotateY(180deg) ';
    case 'right':
      return 'rotateY(90deg) ';
    case 'left':
      return 'rotateY(-90deg) ';
    case 'top':
      return 'rotateX(90deg) ';
    case 'bottom':
      return 'rotateX(-90deg) ';
  }
}

function faceShadeClass(face: CrateSlabFaceId): string {
  if (face === 'top') return 'sf-crate3d-face--top';
  if (face === 'left' || face === 'right') return 'sf-crate3d-face--side';
  if (face === 'bottom' || face === 'back') return 'sf-crate3d-face--dark';
  return '';
}

/**
 * Extruded 3D Brushed-Steel Industrial Supply Crate (`v0.17.2-alpha`).
 * - Modal-anchored GPU volumetric spotlight shafts escalating cleanly from `T1` (subtle single dim top wash)
 *   through `T2` (crisp shaft + rim accent), `T3` (2 crossing side beams + top flare), `T4` (4 sweeping
 *   intersecting beams + center shaft + pulsing core glow + pooled motes), to `T5` (7 converging shafts +
 *   rotating radial halo burst + pre-reveal charge glow + lock-in flash).
 * - Strictly GPU-composited `transform` + `opacity` (zero CSS blur filters, zero canvas shadow-blur).
 */
export const IndustrialCrate3D = React.forwardRef<
  IndustrialCrate3DHandle,
  IndustrialCrate3DProps
>(function IndustrialCrate3D(
  {
    size = 'lg',
    phase,
    glowTierId,
    rolledTierId,
    armLocked = false,
    armedLedCount,
    musicSwitchPulseKey = 0,
    shearBurstStage = 0,
    bounceDustKey = 0,
    cameraZoom = 1,
    breakStage,
    shakeOffset,
  },
  ref
) {
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const cubeRef = useRef<HTMLDivElement | null>(null);
  const coreRef = useRef<HTMLDivElement | null>(null);
  const floorPoolRef = useRef<HTMLDivElement | null>(null);
  const tierCoreGlowRef = useRef<HTMLDivElement | null>(null);
  const mythicHaloRef = useRef<HTMLDivElement | null>(null);
  const lockInFlashRef = useRef<HTMLDivElement | null>(null);
  const slabRefs = useRef<Partial<Record<CrateSlabFaceId, HTMLDivElement | null>>>({});
  const backBeamRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const hazeBeamRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const tierDef = SUPPLY_CRATE_TIER_BY_ID[glowTierId];
  const finalTierId = rolledTierId ?? glowTierId;
  const finalTierDef = SUPPLY_CRATE_TIER_BY_ID[finalTierId];
  const tierProfile = getTierSpotlightProfile(finalTierId);
  const isSm = size === 'sm';
  const halfVar = 'var(--crate-half)';

  const isDetonating = phase === 'detonating';
  const isRevealed = phase === 'revealed';
  const isBreached = isDetonating || isRevealed;
  const isIdle = phase === 'idle';
  const isBadgeLocked = phase !== 'idle' && phase !== 'arming' && phase !== 'roulette';

  const effectiveLedCount =
    typeof armedLedCount === 'number'
      ? armedLedCount
      : isIdle
        ? 2
        : armLocked || isBadgeLocked
          ? 4
          : 1;

  const seamGapPx = isIdle
    ? 0.5
    : isBreached
      ? 24
      : breakStage?.seamGapPx ??
        (phase === 'locked' ? 2.4 : phase === 'roulette' ? 1.0 : armLocked ? 0.2 : 0.7);

  const latchesDetached = isBreached || Boolean(breakStage?.latchesDetached);
  const detachedPanels = isBreached ? 6 : breakStage?.detachedPanels ?? 0;
  const buildProgress = breakStage?.progress ?? 0;

  const sx = isBreached ? 0 : shakeOffset?.x ?? 0;
  const sy = isBreached ? 0 : shakeOffset?.y ?? 0;
  const srot = isBreached ? 0 : shakeOffset?.rot ?? 0;
  const compressScale = phase === 'arming' ? (armLocked ? 0.955 : 0.985) : 1;
  const totalScale = (compressScale * (isBreached ? 1 : cameraZoom)).toFixed(3);

  const cubeTransform = isIdle
    ? undefined
    : `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0) scale(${totalScale}) rotateX(${(-22 + sy * 0.35).toFixed(2)}deg) rotateY(${(32 + sx * 0.42).toFixed(2)}deg) rotateZ(${(srot * 0.28).toFixed(2)}deg)`;

  // Mount the rolled tier's complete spotlight rig from frame 0 so beams can ramp in during final reel deceleration without DOM remounts
  const spotlightSpecs = isSm ? [] : getTierSpotlightSpecs(finalTierId);

  const floorPoolOpacity = isIdle
    ? 0
    : phase === 'arming'
      ? armLocked
        ? 0.36
        : 0.24
      : phase === 'roulette'
        ? 0.38
        : tierProfile.floorPoolPeak;

  const halfSizeCacheRef = useRef<number>(68);

  useEffect(() => {
    const syncHalf = () => {
      const w = cubeRef.current?.offsetWidth ?? 136;
      halfSizeCacheRef.current = Math.max(46, w * 0.5);
    };
    syncHalf();
    if (typeof ResizeObserver === 'undefined' || !cubeRef.current) return;
    const ro = new ResizeObserver(syncHalf);
    ro.observe(cubeRef.current);
    return () => ro.disconnect();
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      getHalfSizePx: () => halfSizeCacheRef.current,
      updateFrame: (frame: CrateLiveFramePayload) => {
        const cubeEl = cubeRef.current;
        if (cubeEl) {
          cubeEl.style.webkitTransform = frame.cubeTransform;
          cubeEl.style.transform = frame.cubeTransform;
        }

        if (frame.slabTransforms) {
          for (const face of ALL_CRATE_FACES) {
            const tx = frame.slabTransforms[face];
            const slabEl = slabRefs.current[face];
            if (tx && slabEl) {
              if (frame.disableSlabTransition) {
                slabEl.style.transition = 'none';
              }
              slabEl.style.webkitTransform = tx;
              slabEl.style.transform = tx;
            }
          }
        }

        if (coreRef.current) {
          if (frame.coreTransform) {
            coreRef.current.style.webkitTransform = frame.coreTransform;
            coreRef.current.style.transform = frame.coreTransform;
          }
          if (typeof frame.coreOpacity === 'number') {
            coreRef.current.style.opacity = frame.coreOpacity.toFixed(3);
          }
        }

        const sceneEl = sceneRef.current;
        if (sceneEl) {
          if (frame.glowTierColor) {
            sceneEl.style.setProperty('--crate-glow', frame.glowTierColor);
          }
          if (frame.lighting) {
            const L = frame.lighting;
            sceneEl.style.setProperty('--rim-top', L.rimTop.toFixed(3));
            sceneEl.style.setProperty('--rim-left', L.rimLeft.toFixed(3));
            sceneEl.style.setProperty('--rim-right', L.rimRight.toFixed(3));
            sceneEl.style.setProperty('--sheen-x', `${L.sheenXPercent.toFixed(1)}%`);
            sceneEl.style.setProperty('--sheen-opacity', L.sheenOpacity.toFixed(3));
            sceneEl.style.setProperty('--face-cast-opacity', L.faceCastOpacity.toFixed(3));
            sceneEl.style.setProperty('--cavity-glow', L.cavityGlow.toFixed(3));
          }
        }

        if (frame.beamOpacities) {
          for (const [id, op] of Object.entries(frame.beamOpacities)) {
            const clamped = Math.max(0, Math.min(1, op));
            const backEl = backBeamRefs.current[id];
            const hazeEl = hazeBeamRefs.current[id];
            const syVal = frame.beamScaleY?.[id] ?? 1;
            const sxVal = frame.beamScaleX?.[id] ?? 1;
            const overrideDeg = frame.beamAnglesDeg?.[id];

            if (backEl) {
              backEl.style.opacity = clamped.toFixed(3);
              backEl.dataset.spotlightIgnited = clamped > 0.04 ? 'true' : 'false';
              if (backEl.dataset.beamAngle !== undefined) {
                const deg =
                  typeof overrideDeg === 'number'
                    ? overrideDeg
                    : Number(backEl.dataset.beamAngle) || 0;
                const tx = `rotate(${deg.toFixed(2)}deg) scale3d(${sxVal.toFixed(3)}, ${syVal.toFixed(3)}, 1)`;
                backEl.style.webkitTransform = tx;
                backEl.style.transform = tx;
              }
            }
            if (hazeEl) {
              hazeEl.style.opacity = (clamped * 0.24).toFixed(3);
              if (hazeEl.dataset.beamAngle !== undefined) {
                const deg =
                  typeof overrideDeg === 'number'
                    ? overrideDeg
                    : Number(hazeEl.dataset.beamAngle) || 0;
                const tx = `rotate(${deg.toFixed(2)}deg) scale3d(${sxVal.toFixed(3)}, ${syVal.toFixed(3)}, 1)`;
                hazeEl.style.webkitTransform = tx;
                hazeEl.style.transform = tx;
              }
            }
          }
        }

        if (typeof frame.sweeperLeftDeg === 'number') {
          const tx = `rotate(${frame.sweeperLeftDeg.toFixed(2)}deg)`;
          const bL = backBeamRefs.current['spot-sweep-left'];
          const hL = hazeBeamRefs.current['spot-sweep-left'];
          if (bL) {
            bL.style.webkitTransform = tx;
            bL.style.transform = tx;
          }
          if (hL) {
            hL.style.webkitTransform = tx;
            hL.style.transform = tx;
          }
        }

        if (typeof frame.sweeperRightDeg === 'number') {
          const tx = `rotate(${frame.sweeperRightDeg.toFixed(2)}deg)`;
          const bR = backBeamRefs.current['spot-sweep-right'];
          const hR = hazeBeamRefs.current['spot-sweep-right'];
          if (bR) {
            bR.style.webkitTransform = tx;
            bR.style.transform = tx;
          }
          if (hR) {
            hR.style.webkitTransform = tx;
            hR.style.transform = tx;
          }
        }

        if (floorPoolRef.current) {
          if (typeof frame.floorPoolOpacity === 'number') {
            floorPoolRef.current.style.opacity = Math.max(
              0,
              Math.min(1, frame.floorPoolOpacity)
            ).toFixed(3);
          }
          if (typeof frame.floorPoolScale === 'number') {
            const pTx = `translateX(-50%) scale(${frame.floorPoolScale.toFixed(3)})`;
            floorPoolRef.current.style.webkitTransform = pTx;
            floorPoolRef.current.style.transform = pTx;
          }
        }

        if (tierCoreGlowRef.current) {
          if (typeof frame.tierCoreGlowOpacity === 'number') {
            tierCoreGlowRef.current.style.opacity = Math.max(
              0,
              Math.min(1, frame.tierCoreGlowOpacity)
            ).toFixed(3);
          }
          if (typeof frame.tierCoreGlowScale === 'number') {
            const gTx = `translate3d(-50%, -50%, 0) scale(${frame.tierCoreGlowScale.toFixed(3)})`;
            tierCoreGlowRef.current.style.webkitTransform = gTx;
            tierCoreGlowRef.current.style.transform = gTx;
          }
        }

        if (mythicHaloRef.current) {
          if (typeof frame.mythicHaloOpacity === 'number') {
            mythicHaloRef.current.style.opacity = Math.max(
              0,
              Math.min(1, frame.mythicHaloOpacity)
            ).toFixed(3);
          }
          const deg = frame.mythicHaloAngleDeg ?? 0;
          const sc = frame.mythicHaloScale ?? 1;
          const hTx = `translate3d(-50%, -50%, 0) rotate(${deg.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
          mythicHaloRef.current.style.webkitTransform = hTx;
          mythicHaloRef.current.style.transform = hTx;
        }

        if (lockInFlashRef.current) {
          if (typeof frame.lockInFlashOpacity === 'number') {
            lockInFlashRef.current.style.opacity = Math.max(
              0,
              Math.min(1, frame.lockInFlashOpacity)
            ).toFixed(3);
          }
          if (typeof frame.lockInFlashScale === 'number') {
            const fTx = `translate3d(-50%, -50%, 0) scale(${frame.lockInFlashScale.toFixed(3)})`;
            lockInFlashRef.current.style.webkitTransform = fTx;
            lockInFlashRef.current.style.transform = fTx;
          }
        }
      },
    }),
    []
  );

  const getDeclarativeSlabStyle = (face: CrateSlabFaceId): React.CSSProperties => {
    if (isBreached) {
      const restTx = FACE_FLOOR_REST_TRANSFORM[face];
      return {
        WebkitTransform: restTx,
        transform: restTx,
        opacity: 1,
      };
    }

    let normalGap = seamGapPx;
    let extraTilt = '';

    if (!isIdle) {
      if (face === 'top') {
        normalGap = Math.min(14, seamGapPx * 1.15 + (detachedPanels >= 3 ? 2.2 : 0));
        if (detachedPanels >= 3) {
          extraTilt = ' rotateX(3.5deg)';
        }
      } else if (face === 'left' && detachedPanels >= 1) {
        normalGap = Math.min(14, seamGapPx + 1.6);
        extraTilt = ' rotateY(-2.4deg)';
      } else if (face === 'right' && detachedPanels >= 2) {
        normalGap = Math.min(14, seamGapPx + 1.8);
        extraTilt = ' rotateY(2.4deg)';
      } else if (face === 'bottom') {
        normalGap = seamGapPx * 0.35;
      }
    }

    const baseNormalTransform = `${faceOrientationRotation(face)}translateZ(calc(${halfVar} + ${normalGap.toFixed(1)}px))${extraTilt}`;

    return {
      WebkitTransform: baseNormalTransform,
      transform: baseNormalTransform,
      opacity: 1,
    };
  };

  const strapOutwardZ = latchesDetached ? 18 : Math.max(2, 2 + seamGapPx * 0.35);
  const strapHiddenOpacity = latchesDetached ? 0 : 1;
  const badgeUnlockedOpacity = isBadgeLocked ? 0 : 1;
  const badgeLockedOpacity = isBadgeLocked ? 1 : 0;

  const renderHardwareDetails = (
    face: CrateSlabFaceId,
    hasHazard: boolean,
    showStencil: boolean,
    showStraps: boolean
  ) => {
    const leftStrapTx = latchesDetached
      ? `translate3d(-12px, 18px, ${strapOutwardZ.toFixed(1)}px) rotateZ(-18deg)`
      : `translateZ(${strapOutwardZ.toFixed(1)}px)`;
    const rightStrapTx = latchesDetached
      ? `translate3d(12px, 18px, ${strapOutwardZ.toFixed(1)}px) rotateZ(18deg)`
      : `translateZ(${strapOutwardZ.toFixed(1)}px)`;

    return (
      <>
        <div className="sf-crate3d-recess" />

        {/* Live spotlight colour cast, specular brushed-metal sheen & directional bevel rim highlights */}
        <div className="sf-crate3d-face-cast" />
        <div className="sf-crate3d-face-sheen-clip">
          <div className="sf-crate3d-face-sheen" />
        </div>
        <div className="sf-crate3d-rim-top" />
        <div className="sf-crate3d-rim-left" />
        <div className="sf-crate3d-rim-right" />

        {hasHazard && (
          <>
            <div className="sf-crate3d-hazard top-[7px]" />
            <div className="sf-crate3d-hazard bottom-[7px]" />
          </>
        )}

        <div className="sf-crate3d-bracket top-1 left-1 border-t-[3px] border-l-[3px] rounded-tl-[3px]" />
        <div className="sf-crate3d-bracket top-1 right-1 border-t-[3px] border-r-[3px] rounded-tr-[3px]" />
        <div className="sf-crate3d-bracket bottom-1 left-1 border-b-[3px] border-l-[3px] rounded-bl-[3px]" />
        <div className="sf-crate3d-bracket bottom-1 right-1 border-b-[3px] border-r-[3px] rounded-br-[3px]" />

        <div className="sf-crate3d-rivet top-2 left-2" />
        <div className="sf-crate3d-rivet top-2 right-2" />
        <div className="sf-crate3d-rivet bottom-2 left-2" />
        <div className="sf-crate3d-rivet bottom-2 right-2" />

        {face === 'front' &&
          LED_CORNER_CLASSES.map((posCls, idx) => (
            <div
              key={`led-${idx}`}
              className={`sf-crate3d-led ${posCls} ${
                idx < effectiveLedCount ? 'sf-crate3d-led--on' : ''
              }`}
            />
          ))}

        {showStraps && !isBreached && (
          <>
            <div
              className="sf-crate3d-strap left-[19%]"
              style={{
                WebkitTransform: leftStrapTx,
                transform: leftStrapTx,
                opacity: strapHiddenOpacity,
              }}
            />
            <div
              className="sf-crate3d-strap right-[19%]"
              style={{
                WebkitTransform: rightStrapTx,
                transform: rightStrapTx,
                opacity: strapHiddenOpacity,
              }}
            />
          </>
        )}

        {showStencil && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div
              style={{
                borderColor: isBadgeLocked ? finalTierDef.cssBorderVar : tierDef.cssBorderVar,
                backgroundColor: 'var(--sf-surface)',
                transition:
                  'border-color 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
                transform: isBadgeLocked ? 'scale(1.04)' : 'scale(1)',
              }}
              className={`relative grid place-items-center ${
                isSm ? 'px-1.5 py-0.5 text-[9px]' : 'px-2.5 py-1 text-xs sm:text-sm'
              } rounded border font-display font-extrabold uppercase tracking-widest text-[var(--sf-text)] shadow-sm`}
            >
              <span
                style={{
                  opacity: badgeUnlockedOpacity,
                  transform: isBadgeLocked ? 'scale(0.84)' : 'scale(1)',
                  transition:
                    'opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className="col-start-1 row-start-1 whitespace-nowrap"
              >
                SF-CRATE
              </span>
              <span
                style={{
                  opacity: badgeLockedOpacity,
                  transform: isBadgeLocked ? 'scale(1)' : 'scale(0.84)',
                  color: finalTierDef.cssVar,
                  transition:
                    'opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className="col-start-1 row-start-1 whitespace-nowrap"
              >
                {finalTierDef.code}
              </span>
            </div>
          </div>
        )}
      </>
    );
  };

  const renderSpotlightBeamNodes = (isForegroundHaze: boolean) =>
    spotlightSpecs.map((beam) => {
      const ignited = isSpotlightBeamIgnited(beam, phase, buildProgress);
      const baseOp = !ignited
        ? 0
        : phase === 'arming' || phase === 'roulette'
          ? 0.28
          : isDetonating
            ? tierProfile.peakBeamOpacity
            : isRevealed
              ? tierProfile.peakBeamOpacity * 0.92
              : tierProfile.peakBeamOpacity * 0.95;
      const targetOpacity = isForegroundHaze ? baseOp * 0.24 : baseOp;
      const refMap = isForegroundHaze ? hazeBeamRefs : backBeamRefs;

      if (beam.kind === 'sweeper-left' || beam.kind === 'sweeper-right') {
        return (
          <div
            key={`${isForegroundHaze ? 'haze' : 'back'}-${beam.id}`}
            ref={(el) => {
              refMap.current[beam.id] = el;
            }}
            data-spotlight-id={isForegroundHaze ? undefined : beam.id}
            data-spotlight-ignited={
              isForegroundHaze ? undefined : ignited ? 'true' : 'false'
            }
            className={`sf-crate3d-spotlight-sweeper ${
              beam.kind === 'sweeper-left'
                ? 'sf-spotlight-sweeper-left'
                : 'sf-spotlight-sweeper-right'
            }`}
            style={{ opacity: targetOpacity }}
          />
        );
      }

      const coneTx = `rotate(${beam.angleDeg}deg) scale3d(${tierProfile.coneWidthScale.toFixed(3)}, ${
        ignited ? '1' : '0.88'
      }, 1)`;
      return (
        <div
          key={`${isForegroundHaze ? 'haze' : 'back'}-${beam.id}`}
          ref={(el) => {
            refMap.current[beam.id] = el;
          }}
          data-beam-angle={String(beam.angleDeg)}
          data-spotlight-id={isForegroundHaze ? undefined : beam.id}
          data-spotlight-angle={isForegroundHaze ? undefined : beam.angleDeg}
          data-spotlight-ignited={
            isForegroundHaze ? undefined : ignited ? 'true' : 'false'
          }
          className={`sf-crate3d-spotlight-cone ${
            isForegroundHaze ? 'sf-crate3d-spotlight-cone--haze' : ''
          }`}
          style={{
            opacity: targetOpacity,
            WebkitTransform: coneTx,
            transform: coneTx,
          }}
        />
      );
    });

  const activeSparkAngles = VENT_SPARK_ANGLES_BY_STAGE[shearBurstStage] ?? [];

  return (
    <div
      ref={sceneRef}
      data-testid="industrial-crate-3d"
      data-glow-tier={glowTierId}
      data-spotlight-tier={finalTierId}
      style={
        {
          '--crate-glow': tierDef.cssVar,
          '--crate-glow-soft': tierDef.cssSoftVar,
          '--crate-glow-border': tierDef.cssBorderVar,
        } as React.CSSProperties
      }
      className={`sf-crate3d-scene select-none ${
        isSm ? 'sf-crate3d-scene--sm' : 'sf-crate3d-scene--lg'
      }`}
    >
      {/* SIBLING LAYER 1: Modal-Anchored Volumetric Spotlight Cones, Mythic Halo, Core Glow & Floor Pool */}
      <div aria-hidden="true" className="sf-crate3d-back-fx">
        {isSm && <div className="sf-crate3d-thumb-shadow" />}

        {!isSm && (
          <>
            <div
              data-testid="crate-spotlight-rig"
              data-spotlight-tier={finalTierId}
              data-spotlight-count={spotlightSpecs.length}
              className="sf-crate-viewport-spotlights sf-crate-viewport-spotlights--back sf-crate3d-spotlight-rig"
            >
              {tierProfile.showMythicHalo && (
                <div
                  ref={mythicHaloRef}
                  data-testid="crate-mythic-halo"
                  className="sf-crate3d-mythic-halo"
                  style={{ opacity: isRevealed || isDetonating ? 0.88 : 0 }}
                />
              )}

              <div
                ref={tierCoreGlowRef}
                data-testid="crate-tier-core-glow"
                className="sf-crate3d-tier-core-glow"
                style={{
                  opacity:
                    isRevealed || isDetonating ? tierProfile.coreGlowPeak * 0.85 : 0,
                }}
              />

              {renderSpotlightBeamNodes(false)}
            </div>

            <div className="sf-crate3d-floor-plane" />
            <div
              ref={floorPoolRef}
              className="sf-crate3d-floor-spotlight"
              style={{ opacity: floorPoolOpacity }}
            />
          </>
        )}
      </div>

      {/* SIBLING LAYER 2: Pure Unclipped 3D Isometric Extruded Steel Rig */}
      <div data-testid="crate-3d-viewport" className="sf-crate3d-viewport">
        {isBreached && <span data-testid="crate-rubble-floor" className="sr-only" />}
        <div
          ref={cubeRef}
          className={`sf-crate3d-cube ${isIdle ? 'sf-crate3d-idle' : ''}`}
          style={
            cubeTransform
              ? { WebkitTransform: cubeTransform, transform: cubeTransform }
              : undefined
          }
        >
          {!isSm && (
            <div
              ref={coreRef}
              className="sf-crate3d-payload-core"
              style={{ opacity: isRevealed ? 0.08 : 0.92 }}
            >
              <div className="sf-crate3d-core-vessel" />
            </div>
          )}

          {ALL_CRATE_FACES.map((face) => {
            const hasHazard =
              face === 'front' || face === 'back' || face === 'left' || face === 'right';
            const showStencil = face === 'front';
            const showStraps = face === 'front' || face === 'top';
            return (
              <div
                key={face}
                ref={(el) => {
                  slabRefs.current[face] = el;
                }}
                className="sf-crate3d-slab"
                style={getDeclarativeSlabStyle(face)}
              >
                <div
                  className={`sf-crate3d-face ${faceShadeClass(face)} ${
                    isBreached ? 'sf-crate3d-rubble-plate' : ''
                  }`}
                >
                  {renderHardwareDetails(face, hasHazard, showStencil, showStraps)}
                </div>

                <div className="sf-crate3d-slab-inner">
                  <div className="sf-crate3d-cavity-spill" />
                </div>

                <div className="sf-crate3d-slab-edge sf-crate3d-slab-edge--top" />
                <div className="sf-crate3d-slab-edge sf-crate3d-slab-edge--bottom" />
                <div className="sf-crate3d-slab-edge sf-crate3d-slab-edge--left" />
                <div className="sf-crate3d-slab-edge sf-crate3d-slab-edge--right" />
              </div>
            );
          })}

          {isBreached &&
            RUBBLE_STRAP_TRANSFORMS.map((tx, idx) => (
              <div
                key={`rubble-strap-${idx}`}
                className="sf-crate3d-strap"
                style={{
                  left: '50%',
                  top: '50%',
                  height: '58px',
                  marginLeft: '-6.5px',
                  marginTop: '-29px',
                  WebkitTransform: tx,
                  transform: tx,
                  opacity: 1,
                }}
              />
            ))}
        </div>
      </div>

      {/* SIBLING LAYER 3: Soft Foreground Atmospheric Haze, T4/T5 Dust Motes, Lock-In Flash, Bolts & Shockwave */}
      <div aria-hidden="true" className="sf-crate3d-front-fx">
        {!isSm && (
          <div className="sf-crate-viewport-spotlights sf-crate-viewport-spotlights--haze">
            {renderSpotlightBeamNodes(true)}
            {!isIdle &&
              tierProfile.showDustMotes &&
              CONE_MOTE_SPECS.map((m, idx) => (
                <div
                  key={`mote-${idx}`}
                  data-testid="crate-spotlight-mote"
                  className="sf-crate-cone-mote"
                  style={
                    {
                      left: m.left,
                      top: m.top,
                      '--mote-dx': m.dx,
                      animationDelay: m.delay,
                    } as React.CSSProperties
                  }
                />
              ))}
          </div>
        )}

        {!isSm && (
          <div
            ref={lockInFlashRef}
            data-testid="crate-lockin-flash"
            className="sf-crate-lockin-flash"
            style={{ opacity: 0 }}
          />
        )}

        {!isSm && musicSwitchPulseKey > 0 && (
          <div
            key={`switch-ring-${musicSwitchPulseKey}`}
            className="sf-crate-switch-hit-ring"
          />
        )}

        {!isSm &&
          shearBurstStage > 0 &&
          SHEAR_BOLT_SPECS.filter((b) => b.stage <= Math.min(3, shearBurstStage)).map(
            (bolt, idx) => (
              <div
                key={`bolt-${bolt.stage}-${idx}`}
                className="sf-crate3d-shear-bolt"
                style={
                  {
                    left: bolt.left,
                    top: bolt.top,
                    '--bolt-dx': bolt.dx,
                    '--bolt-dy': bolt.dy,
                    '--bolt-rot': bolt.rot,
                  } as React.CSSProperties
                }
              />
            )
          )}

        {!isSm &&
          shearBurstStage > 0 &&
          activeSparkAngles.map((deg, idx) => (
            <div
              key={`spark-${shearBurstStage}-${idx}`}
              className="sf-crate3d-vent-spark"
              style={
                {
                  left: '50%',
                  top: '48%',
                  '--spark-deg': `${deg}deg`,
                } as React.CSSProperties
              }
            />
          ))}

        {!isSm && (isDetonating || bounceDustKey > 0) && (
          <div
            key={`dust-${bounceDustKey}`}
            className="sf-crate3d-dust-puff"
          />
        )}

        {isDetonating && !isSm && <div className="sf-crate3d-shockwave" />}

        {isRevealed &&
          EMBER_SPECS.map((m, idx) => (
            <div
              key={idx}
              className="sf-crate3d-ember"
              style={
                {
                  left: m.left,
                  bottom: '16%',
                  '--ember-dx': m.dx,
                  animationDelay: m.delay,
                } as React.CSSProperties
              }
            />
          ))}
      </div>
    </div>
  );
});
