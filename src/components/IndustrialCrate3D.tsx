import React, { useRef } from 'react';
import { CrateBreakApartState, CrateRevealPhase } from '../config/crateAudio';
import { SUPPLY_CRATE_TIER_BY_ID } from '../config/supplyCrates';
import { SupplyCrateTierId } from '../config/types';

interface IndustrialCrate3DProps {
  size?: 'sm' | 'lg';
  phase: CrateRevealPhase | 'idle';
  glowTierId: SupplyCrateTierId;
  armLocked?: boolean;
  cameraZoom?: number;
  breakStage?: CrateBreakApartState;
  shakeOffset?: { x: number; y: number; rot: number };
}

type FaceId = 'front' | 'back' | 'right' | 'left' | 'top' | 'bottom';

const ALL_FACES: readonly FaceId[] = ['front', 'back', 'right', 'left', 'top', 'bottom'] as const;

const FACE_DETONATE_TRANSFORM: Record<FaceId, string> = {
  front: 'translate3d(38px, 34px, 190px) rotate3d(1, 0.3, 0.2, 46deg) scale(0.84)',
  back: 'translate3d(-32px, 28px, -185px) rotate3d(-1, 0.2, -0.2, 42deg) scale(0.82)',
  right: 'translate3d(190px, 24px, 26px) rotate3d(0.3, 1, 0.35, 58deg) scale(0.82)',
  left: 'translate3d(-190px, 28px, 32px) rotate3d(-0.3, -1, 0.35, 54deg) scale(0.82)',
  top: 'translate3d(16px, -180px, 42px) rotate3d(1, 0.2, 0.25, 68deg) scale(0.84)',
  bottom: 'translate3d(0px, 130px, -12px) rotate3d(1, 0, 0, 74deg) scale(0.86)',
};

/**
 * Opaque brushed-steel rubble slabs resting on the 3D perspective floor plane (`rotateX(72deg)`).
 * Positioned around the perimeter so the center elliptical spotlight stays clean for the reward.
 */
const RUBBLE_SLAB_SPECS: readonly {
  id: string;
  widthPx: number;
  heightPx: number;
  transform: string;
  hasHazard: boolean;
  showStencil: boolean;
}[] = [
  {
    id: 'slab-left-front',
    widthPx: 92,
    heightPx: 86,
    transform: 'translate3d(-96px, 76px, 26px) rotateX(68deg) rotateY(8deg) rotateZ(-26deg)',
    hasHazard: true,
    showStencil: false,
  },
  {
    id: 'slab-right-front',
    widthPx: 94,
    heightPx: 88,
    transform: 'translate3d(94px, 78px, 28px) rotateX(67deg) rotateY(-10deg) rotateZ(24deg)',
    hasHazard: true,
    showStencil: true,
  },
  {
    id: 'slab-back-left',
    widthPx: 84,
    heightPx: 78,
    transform: 'translate3d(-66px, 44px, -30px) rotateX(73deg) rotateY(6deg) rotateZ(18deg)',
    hasHazard: false,
    showStencil: false,
  },
  {
    id: 'slab-back-right',
    widthPx: 84,
    heightPx: 78,
    transform: 'translate3d(68px, 42px, -28px) rotateX(74deg) rotateY(-6deg) rotateZ(-21deg)',
    hasHazard: true,
    showStencil: false,
  },
  {
    id: 'slab-front-lid',
    widthPx: 88,
    heightPx: 82,
    transform: 'translate3d(-8px, 98px, 48px) rotateX(71deg) rotateY(3deg) rotateZ(11deg)',
    hasHazard: false,
    showStencil: false,
  },
];

const RUBBLE_STRAP_TRANSFORMS = [
  'translate3d(-48px, 94px, 52px) rotateX(72deg) rotateZ(-58deg)',
  'translate3d(52px, 92px, 50px) rotateX(72deg) rotateZ(48deg)',
] as const;

const EMBER_SPECS = [
  { left: '28%', dx: '-14px', delay: '0s' },
  { left: '39%', dx: '11px', delay: '0.5s' },
  { left: '49%', dx: '-8px', delay: '1.1s' },
  { left: '58%', dx: '15px', delay: '0.8s' },
  { left: '67%', dx: '-12px', delay: '1.6s' },
  { left: '74%', dx: '10px', delay: '0.25s' },
] as const;

/**
 * Directional feathered light-shaft leaf planes positioned in a sibling 2D FX layer outside `.sf-crate3d-viewport`
 * so `mix-blend-mode: screen` and `clip-path` NEVER flatten `.sf-crate3d-cube` (`preserve-3d`) on mobile browsers.
 * Coordinates (`xProj`, `yProj`) are the exact 2D isometric projections (`rotateX(-22deg) rotateY(32deg)`)
 * of the crate's top, side, and front lid seams in units of `var(--crate-half)`.
 */
const SEAM_BEAM_SPECS: readonly {
  id: string;
  xProj: number;
  yProj: number;
  nx: number;
  ny: number;
  angleDeg: number;
  lenMul: number;
  widMul: number;
  igniteAt: number;
}[] = [
  {
    id: 'front-top-lid',
    xProj: 0.62,
    yProj: -0.63,
    nx: 0.56,
    ny: -0.83,
    angleDeg: -146,
    lenMul: 1.12,
    widMul: 1.12,
    igniteAt: 0.0,
  },
  {
    id: 'top-left-lid',
    xProj: -0.82,
    yProj: -0.71,
    nx: -0.67,
    ny: -0.74,
    angleDeg: 138,
    lenMul: 1.1,
    widMul: 1.05,
    igniteAt: 0.0,
  },
  {
    id: 'top-apex-lid',
    xProj: -0.15,
    yProj: -1.05,
    nx: -0.07,
    ny: -1.0,
    angleDeg: 176,
    lenMul: 1.06,
    widMul: 0.98,
    igniteAt: 0.06,
  },
  {
    id: 'side-front-left',
    xProj: -0.68,
    yProj: 0.34,
    nx: -0.99,
    ny: 0.14,
    angleDeg: 82,
    lenMul: 0.98,
    widMul: 0.95,
    igniteAt: 0.14,
  },
  {
    id: 'side-front-right',
    xProj: 1.14,
    yProj: 0.05,
    nx: 0.99,
    ny: 0.07,
    angleDeg: -86,
    lenMul: 1.02,
    widMul: 0.96,
    igniteAt: 0.18,
  },
  {
    id: 'front-lower-lid',
    xProj: -0.22,
    yProj: -0.28,
    nx: -0.34,
    ny: -0.94,
    angleDeg: 160,
    lenMul: 0.92,
    widMul: 0.94,
    igniteAt: 0.1,
  },
] as const;

function faceOrientationRotation(face: FaceId): string {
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

function faceShadeClass(face: FaceId): string {
  if (face === 'top') return 'sf-crate3d-face--top';
  if (face === 'left' || face === 'right') return 'sf-crate3d-face--side';
  if (face === 'bottom' || face === 'back') return 'sf-crate3d-face--dark';
  return '';
}

/**
 * Pure CSS 3D Industrial Steel Supply Crate (`v0.16.6-alpha`).
 * - Strictly pure 3D steel rig (`.sf-crate3d-viewport` -> `.sf-crate3d-cube` -> 6 solid `.sf-crate3d-face` plates)
 *   with zero `filter`, `mix-blend-mode`, `clip-path`, `overflow: hidden`, or `opacity < 1` flattening on mobile.
 * - Soft radial plasma bloom and tapered seam light-shaft leaf planes live in sibling 2D FX layers synced 1:1
 *   with crate shake, zoom, and responsive `--crate-size` / `--crate-half` custom properties.
 */
export const IndustrialCrate3D: React.FC<IndustrialCrate3DProps> = ({
  size = 'lg',
  phase,
  glowTierId,
  armLocked = false,
  cameraZoom = 1,
  breakStage,
  shakeOffset,
}) => {
  const tierDef = SUPPLY_CRATE_TIER_BY_ID[glowTierId];
  const isSm = size === 'sm';
  const halfVar = 'var(--crate-half)';

  const isDetonating = phase === 'detonating';
  const isRevealed = phase === 'revealed';
  const isIdle = phase === 'idle';
  const hadActiveBeamsRef = useRef(false);
  if (phase === 'idle' || phase === 'arming') {
    hadActiveBeamsRef.current = false;
  } else if (phase === 'locked' || phase === 'building' || phase === 'detonating') {
    hadActiveBeamsRef.current = true;
  }

  const seamGapPx = isIdle
    ? 0.8
    : isDetonating
      ? 36
      : breakStage?.seamGapPx ??
        (phase === 'locked' ? 4.2 : phase === 'roulette' ? 2.2 : armLocked ? 0.4 : 1.2);

  const crackGlow = isDetonating
    ? 1
    : isRevealed
      ? 0.55
      : breakStage?.crackGlow ??
        (phase === 'locked' ? 0.72 : phase === 'roulette' ? 0.56 : 0.32);

  const latchesDetached = isDetonating || isRevealed || Boolean(breakStage?.latchesDetached);
  const detachedPanels = isDetonating || isRevealed ? 6 : breakStage?.detachedPanels ?? 0;
  const buildProgress = breakStage?.progress ?? 0;

  const sx = shakeOffset?.x ?? 0;
  const sy = shakeOffset?.y ?? 0;
  const srot = shakeOffset?.rot ?? 0;
  const compressScale = phase === 'arming' && armLocked ? 0.93 : isDetonating ? 1.06 : 1;
  const totalScale = (compressScale * cameraZoom).toFixed(3);

  // Maintain crisp isometric 3/4 3D angle (-22deg X, +32deg Y) across Arm, Roulette, Lock-In & Build-Up
  const cubeTransform = isIdle
    ? undefined
    : `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) scale(${totalScale}) rotateX(${(-22 + sy * 0.42).toFixed(1)}deg) rotateY(${(32 + sx * 0.52).toFixed(1)}deg) rotateZ(${(srot * 0.35).toFixed(1)}deg)`;

  // Pure 2D sibling tracker transform matching crate position & zoom without touching preserve-3d
  const fxTrackerTransform = isIdle
    ? 'translate3d(0, -5px, 0)'
    : `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) scale(${totalScale})`;

  // Soft borderless radial plasma bloom behind the 3D steel rig (shines through real separating 3D plate gaps)
  const coreBloomOpacity = isIdle
    ? 0.26
    : phase === 'arming'
      ? 0.22
      : phase === 'roulette'
        ? 0.38
        : phase === 'locked'
          ? 0.58
          : phase === 'building'
            ? 0.58 + buildProgress * 0.38
            : isDetonating
              ? 0.96
              : 0;
  const coreBloomScale = isIdle
    ? 0.72
    : phase === 'arming'
      ? 0.7
      : phase === 'roulette'
        ? 0.8
        : phase === 'locked'
          ? 0.92
          : phase === 'building'
            ? 0.92 + buildProgress * 0.42
            : isDetonating
              ? 1.58
              : 1.24;
  const coreBloomTransition = isRevealed
    ? 'transform 520ms cubic-bezier(0.16, 1, 0.3, 1), opacity 480ms ease-out'
    : isDetonating
      ? 'transform 180ms cubic-bezier(0.12, 0.9, 0.25, 1), opacity 140ms ease-out'
      : 'transform 95ms linear, opacity 95ms linear';

  const getSeamBeamStyle = (beam: (typeof SEAM_BEAM_SPECS)[number]): React.CSSProperties => {
    const seamOut = Math.min(seamGapPx, 28) * 0.55;
    const dxPx = (beam.nx * seamOut).toFixed(1);
    const dyPx = (beam.ny * seamOut).toFixed(1);
    const pxExpr = `calc(${halfVar} * ${beam.xProj} + ${dxPx}px)`;
    const pyExpr = `calc(${halfVar} * ${beam.yProj} + ${dyPx}px)`;

    let beamOpacity = 0;
    let scaleX = 0.34 * beam.widMul;
    let scaleY = 0;
    let transition = 'transform 90ms linear, opacity 90ms linear';

    if (phase === 'idle' || phase === 'arming' || phase === 'roulette') {
      beamOpacity = 0;
      scaleX = 0.34 * beam.widMul;
      scaleY = 0;
    } else if (phase === 'locked') {
      beamOpacity = beam.igniteAt === 0 ? 0.16 : 0.05;
      scaleX = 0.42 * beam.widMul;
      scaleY = 0.18 * beam.lenMul;
      transition = 'transform 220ms ease-out, opacity 220ms ease-out';
    } else if (phase === 'building') {
      const localP = Math.max(
        0,
        Math.min(1, (buildProgress - beam.igniteAt) / Math.max(0.01, 1 - beam.igniteAt))
      );
      beamOpacity = 0.16 + localP * 0.78;
      scaleX = (0.44 + localP * 0.84) * beam.widMul;
      scaleY = (0.2 + Math.pow(localP, 1.08) * 1.02) * beam.lenMul;
      transition = 'transform 85ms linear, opacity 85ms linear';
    } else if (isDetonating) {
      beamOpacity = 1;
      scaleX = 1.92 * beam.widMul;
      scaleY = 1.48 * beam.lenMul;
      transition = 'transform 190ms cubic-bezier(0.12, 0.9, 0.25, 1), opacity 140ms ease-out';
    } else if (isRevealed) {
      beamOpacity = 0;
      if (hadActiveBeamsRef.current) {
        scaleX = 2.12 * beam.widMul;
        scaleY = 1.62 * beam.lenMul;
        transition = 'transform 560ms cubic-bezier(0.16, 1, 0.3, 1), opacity 540ms ease-out';
      } else {
        scaleX = 0.34 * beam.widMul;
        scaleY = 0;
        transition = 'none';
      }
    }

    const beamTransform = `translate3d(${pxExpr}, ${pyExpr}, 0) rotateZ(${beam.angleDeg}deg) scale3d(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)}, 1)`;
    return {
      '--beam-opacity': beamOpacity.toFixed(3),
      WebkitTransform: beamTransform,
      transform: beamTransform,
      transition,
    } as React.CSSProperties;
  };

  const getOuterFaceStyle = (face: FaceId): React.CSSProperties => {
    let normalGap = seamGapPx;
    let extraTilt = '';

    if (!isIdle && !isDetonating) {
      if (face === 'top') {
        normalGap = seamGapPx * 1.35 + (detachedPanels >= 3 ? 15 : 0);
        if (detachedPanels >= 3) {
          extraTilt = ' rotateX(15deg)';
        }
      } else if (face === 'left' && detachedPanels >= 1) {
        normalGap = seamGapPx + 11;
        extraTilt = ' rotateY(-10deg)';
      } else if (face === 'right' && detachedPanels >= 2) {
        normalGap = seamGapPx + 12;
        extraTilt = ' rotateY(10deg)';
      } else if (face === 'bottom') {
        normalGap = seamGapPx * 0.45;
      }
    }

    const baseNormalTransform = `${faceOrientationRotation(face)}translateZ(calc(${halfVar} + ${normalGap.toFixed(1)}px))${extraTilt}`;

    if (isDetonating) {
      const detonateTx = `${baseNormalTransform} ${FACE_DETONATE_TRANSFORM[face]}`;
      return {
        WebkitTransform: detonateTx,
        transform: detonateTx,
        opacity: 0,
      };
    }

    return {
      WebkitTransform: baseNormalTransform,
      transform: baseNormalTransform,
      opacity: 1,
    };
  };

  const strapOutwardZ = latchesDetached ? 34 : Math.max(2, 2 + seamGapPx * 0.55);

  const renderHardwareDetails = (
    hasHazard: boolean,
    showStencil: boolean,
    showStraps: boolean,
    stencilLabel: string
  ) => {
    const leftStrapTx = latchesDetached
      ? `translate3d(-16px, -18px, ${strapOutwardZ.toFixed(1)}px) rotateZ(-24deg)`
      : `translateZ(${strapOutwardZ.toFixed(1)}px)`;
    const rightStrapTx = latchesDetached
      ? `translate3d(16px, -18px, ${strapOutwardZ.toFixed(1)}px) rotateZ(24deg)`
      : `translateZ(${strapOutwardZ.toFixed(1)}px)`;

    return (
      <>
        <div className="sf-crate3d-recess" />

        {hasHazard && (
          <>
            <div className="sf-crate3d-hazard top-[7px]" />
            <div className="sf-crate3d-hazard bottom-[7px]" />
          </>
        )}

        {/* Heavy corner L-brackets */}
        <div className="sf-crate3d-bracket top-1 left-1 border-t-[3px] border-l-[3px] rounded-tl-[3px]" />
        <div className="sf-crate3d-bracket top-1 right-1 border-t-[3px] border-r-[3px] rounded-tr-[3px]" />
        <div className="sf-crate3d-bracket bottom-1 left-1 border-b-[3px] border-l-[3px] rounded-bl-[3px]" />
        <div className="sf-crate3d-bracket bottom-1 right-1 border-b-[3px] border-r-[3px] rounded-br-[3px]" />

        {/* Brushed-steel corner rivets */}
        <div className="sf-crate3d-rivet top-2 left-2" />
        <div className="sf-crate3d-rivet top-2 right-2" />
        <div className="sf-crate3d-rivet bottom-2 left-2" />
        <div className="sf-crate3d-rivet bottom-2 right-2" />

        {/* Heavy latch straps drifting outward along the face normal before snapping free */}
        {showStraps && (
          <>
            <div
              className="sf-crate3d-strap left-[19%]"
              style={{
                WebkitTransform: leftStrapTx,
                transform: leftStrapTx,
                opacity: latchesDetached ? 0 : 1,
              }}
            />
            <div
              className="sf-crate3d-strap right-[19%]"
              style={{
                WebkitTransform: rightStrapTx,
                transform: rightStrapTx,
                opacity: latchesDetached ? 0 : 1,
              }}
            />
          </>
        )}

        {/* Opaque stamped steel stencil badge (zero backdrop-filter so 3D tree never flattens) */}
        {showStencil && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div
              style={{
                borderColor: tierDef.cssBorderVar,
                backgroundColor: 'var(--sf-surface)',
              }}
              className={`${
                isSm ? 'px-1.5 py-0.5 text-[9px]' : 'px-2.5 py-1 text-xs sm:text-sm'
              } rounded border font-display font-extrabold uppercase tracking-widest text-[var(--sf-text)] shadow-sm`}
            >
              {stencilLabel}
            </div>
          </div>
        )}
      </>
    );
  };

  const activeStencilLabel =
    phase === 'roulette' || phase === 'idle' || phase === 'arming' ? 'SF-CRATE' : tierDef.code;

  return (
    <div
      data-testid="industrial-crate-3d"
      data-glow-tier={glowTierId}
      style={
        {
          '--crate-glow': tierDef.cssVar,
          '--crate-glow-soft': tierDef.cssSoftVar,
          '--crate-glow-border': tierDef.cssBorderVar,
          '--crack-glow': String(crackGlow),
        } as React.CSSProperties
      }
      className={`sf-crate3d-scene select-none ${
        isSm ? 'sf-crate3d-scene--sm' : 'sf-crate3d-scene--lg'
      }`}
    >
      {/* SIBLING LAYER 1 (Back 2D Ambient & Plasma Core Bloom — strictly outside the 3D preserve-3d rig) */}
      <div aria-hidden="true" className="sf-crate3d-back-fx">
        {isSm && <div className="sf-crate3d-thumb-shadow" />}

        {!isSm && (
          <>
            <div className="sf-crate3d-floor-plane" />
            <div
              className="sf-crate3d-floor-spotlight"
              style={{
                opacity: isDetonating ? 1 : isRevealed ? 0.92 : 0.25 + crackGlow * 0.55,
              }}
            />
          </>
        )}

        <div
          className="sf-crate3d-fx-tracker"
          style={{
            WebkitTransform: fxTrackerTransform,
            transform: fxTrackerTransform,
          }}
        >
          <div
            data-testid="crate-core-bloom"
            className="sf-crate3d-core-bloom"
            style={{
              opacity: coreBloomOpacity,
              WebkitTransform: `scale(${coreBloomScale.toFixed(3)})`,
              transform: `scale(${coreBloomScale.toFixed(3)})`,
              transition: coreBloomTransition,
            }}
          />
        </div>
      </div>

      {/* SIBLING LAYER 2 (Strictly Pure Unclipped 3D Camera & Isometric Steel Rig) */}
      <div data-testid="crate-3d-viewport" className="sf-crate3d-viewport">
        {!isRevealed && (
          <div
            className={`sf-crate3d-cube ${isIdle ? 'sf-crate3d-idle' : ''}`}
            style={
              cubeTransform
                ? { WebkitTransform: cubeTransform, transform: cubeTransform }
                : undefined
            }
          >
            {ALL_FACES.map((face) => {
              const hasHazard =
                face === 'front' || face === 'back' || face === 'left' || face === 'right';
              const showStencil = face === 'front';
              const showStraps = face === 'front' || face === 'top';
              return (
                <div
                  key={face}
                  className={`sf-crate3d-face ${faceShadeClass(face)}`}
                  style={getOuterFaceStyle(face)}
                >
                  {renderHardwareDetails(hasHazard, showStencil, showStraps, activeStencilLabel)}
                </div>
              );
            })}
          </div>
        )}

        {/* Post-Detonation Scattered Opaque Brushed-Steel Rubble Resting on 3D Perspective Floor */}
        {isRevealed && (
          <div
            data-testid="crate-rubble-floor"
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center pointer-events-none"
            style={{
              WebkitTransformStyle: 'preserve-3d',
              transformStyle: 'preserve-3d',
            }}
          >
            {RUBBLE_SLAB_SPECS.map((slab) => (
              <div
                key={slab.id}
                className="sf-crate3d-rubble-plate"
                style={{
                  width: `${slab.widthPx}px`,
                  height: `${slab.heightPx}px`,
                  WebkitTransform: slab.transform,
                  transform: slab.transform,
                }}
              >
                {renderHardwareDetails(slab.hasHazard, slab.showStencil, false, tierDef.code)}
              </div>
            ))}
            {RUBBLE_STRAP_TRANSFORMS.map((tx, idx) => (
              <div
                key={`rubble-strap-${idx}`}
                className="sf-crate3d-strap"
                style={{
                  height: '66px',
                  top: 'auto',
                  bottom: 'auto',
                  WebkitTransform: tx,
                  transform: tx,
                  opacity: 1,
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* SIBLING LAYER 3 (Front 2D Seam Light-Shafts & Detonation FX — leaf divs only, outside preserve-3d) */}
      <div aria-hidden="true" className="sf-crate3d-front-fx">
        {!isSm && (
          <div
            className="sf-crate3d-fx-tracker"
            style={{
              WebkitTransform: fxTrackerTransform,
              transform: fxTrackerTransform,
            }}
          >
            {SEAM_BEAM_SPECS.map((beam) => (
              <div
                key={beam.id}
                data-seam-id={beam.id}
                className="sf-crate3d-seam-beam"
                style={getSeamBeamStyle(beam)}
              />
            ))}
          </div>
        )}

        {isDetonating && (
          <>
            <div
              className="sf-crate3d-shockwave absolute inset-8 rounded-full border-4 pointer-events-none"
              style={{ borderColor: tierDef.cssVar }}
            />
            <div
              className="sf-crate3d-flash absolute inset-10 rounded-full pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle, var(--sf-text) 0%, var(--crate-glow) 42%, transparent 74%)',
              }}
            />
          </>
        )}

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
};
