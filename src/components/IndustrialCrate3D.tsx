import React from 'react';
import {
  CrateBreakApartState,
  CrateRevealPhase,
  getTierSpotlightSpecs,
  isSpotlightBeamIgnited,
} from '../config/crateAudio';
import { SUPPLY_CRATE_TIER_BY_ID } from '../config/supplyCrates';
import { SupplyCrateTierId } from '../config/types';

interface IndustrialCrate3DProps {
  size?: 'sm' | 'lg';
  phase: CrateRevealPhase | 'idle';
  glowTierId: SupplyCrateTierId;
  rolledTierId?: SupplyCrateTierId;
  armLocked?: boolean;
  cameraZoom?: number;
  breakStage?: CrateBreakApartState;
  shakeOffset?: { x: number; y: number; rot: number };
}

type FaceId = 'front' | 'back' | 'right' | 'left' | 'top' | 'bottom';

const ALL_FACES: readonly FaceId[] = ['front', 'back', 'right', 'left', 'top', 'bottom'] as const;

/**
 * Grounded floor-rubble resting transforms inside `.sf-crate3d-cube`'s isometric 3D frame.
 * Every panel stays `opacity: 1` and front-facing (`backface-visibility: hidden` safe) throughout
 * the entire arc from closed crate wall onto the horizontal floor plane (`y = +var(--crate-half)`),
 * eliminating hard unmount cuts and blinding white starburst flashes.
 */
const FACE_FLOOR_REST_TRANSFORM: Record<FaceId, string> = {
  front:
    'translate3d(calc(var(--crate-half) * 0.42), calc(var(--crate-half) * 0.94), calc(var(--crate-half) * 1.44)) rotateX(80deg) rotate3d(0, 0, 1, 16deg) scale(0.58)',
  left:
    'translate3d(calc(var(--crate-half) * -1.46), calc(var(--crate-half) * 0.94), calc(var(--crate-half) * 0.24)) rotateY(-90deg) rotateX(80deg) rotate3d(0, 0, 1, -18deg) scale(0.58)',
  right:
    'translate3d(calc(var(--crate-half) * 1.42), calc(var(--crate-half) * 0.90), calc(var(--crate-half) * -0.22)) rotateY(90deg) rotateX(82deg) rotate3d(0, 0, 1, 21deg) scale(0.56)',
  top:
    'translate3d(calc(var(--crate-half) * -0.78), calc(var(--crate-half) * 0.88), calc(var(--crate-half) * -1.18)) rotateX(84deg) rotate3d(0, 0, 1, -24deg) scale(0.58)',
  back:
    'translate3d(calc(var(--crate-half) * 0.68), calc(var(--crate-half) * 0.88), calc(var(--crate-half) * -1.22)) rotateY(180deg) rotateX(84deg) rotate3d(0, 0, 1, 18deg) scale(0.54)',
  bottom:
    'translate3d(calc(var(--crate-half) * -0.42), calc(var(--crate-half) * 0.96), calc(var(--crate-half) * 1.34)) rotateX(84deg) rotate3d(0, 0, 1, -11deg) scale(0.55)',
};

const RUBBLE_STRAP_TRANSFORMS = [
  'translate3d(calc(var(--crate-half) * -0.62), calc(var(--crate-half) * 0.98), calc(var(--crate-half) * 1.48)) rotateX(82deg) rotate3d(0, 0, 1, -56deg)',
  'translate3d(calc(var(--crate-half) * 0.66), calc(var(--crate-half) * 0.98), calc(var(--crate-half) * 1.44)) rotateX(82deg) rotate3d(0, 0, 1, 48deg)',
] as const;

const EMBER_SPECS = [
  { left: '28%', dx: '-14px', delay: '0s' },
  { left: '39%', dx: '11px', delay: '0.5s' },
  { left: '49%', dx: '-8px', delay: '1.1s' },
  { left: '58%', dx: '15px', delay: '0.8s' },
  { left: '67%', dx: '-12px', delay: '1.6s' },
  { left: '74%', dx: '10px', delay: '0.25s' },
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
      return 'rotateX(90deg) ';
  }
}

function faceShadeClass(face: FaceId): string {
  if (face === 'top') return 'sf-crate3d-face--top';
  if (face === 'left' || face === 'right') return 'sf-crate3d-face--side';
  if (face === 'bottom' || face === 'back') return 'sf-crate3d-face--dark';
  return '';
}

/**
 * Pure CSS 3D Industrial Steel Supply Crate (`v0.16.7-alpha`).
 * - Strictly pure 3D steel rig (`.sf-crate3d-viewport` -> `.sf-crate3d-cube` -> 6 solid `.sf-crate3d-face` plates)
 *   with zero `filter: blur()`, `clip-path`, or `mix-blend-mode` nested inside `preserve-3d`.
 * - Seam light-leak and blinding white starburst flash completely removed.
 * - Tier Spotlight Rig rendered in a sibling theatre layer behind the crate:
 *   - T1 & T2: 1 spotlight (`0°`)
 *   - T3: 3 spotlights (`0°`, `-45°`, `+45°`)
 *   - T4: 5 spotlights (`-60°`, `-30°`, `0°`, `+30°`, `+60°`)
 *   - T5: 5 spotlights (`-60°`, `-30°`, `0°`, `+30°`, `+60°`) + 2 sweeping side spotlights
 * - Continuous 6-panel glide onto the 3D floor plane on the exact audio drop (zero hard unmount cuts).
 */
export const IndustrialCrate3D: React.FC<IndustrialCrate3DProps> = ({
  size = 'lg',
  phase,
  glowTierId,
  rolledTierId,
  armLocked = false,
  cameraZoom = 1,
  breakStage,
  shakeOffset,
}) => {
  const tierDef = SUPPLY_CRATE_TIER_BY_ID[glowTierId];
  const finalTierId = rolledTierId ?? glowTierId;
  const finalTierDef = SUPPLY_CRATE_TIER_BY_ID[finalTierId];
  const isSm = size === 'sm';
  const halfVar = 'var(--crate-half)';

  const isDetonating = phase === 'detonating';
  const isRevealed = phase === 'revealed';
  const isBreached = isDetonating || isRevealed;
  const isIdle = phase === 'idle';
  const isBadgeLocked = phase !== 'idle' && phase !== 'arming' && phase !== 'roulette';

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
  const compressScale =
    phase === 'arming'
      ? armLocked
        ? 0.955
        : 0.985
      : isBreached
        ? 1
        : 1;
  const totalScale = (compressScale * (isBreached ? 1 : cameraZoom)).toFixed(3);

  // Maintain crisp isometric 3/4 3D angle (-22deg X, +32deg Y) across all phases with damped easing
  const cubeTransform = isIdle
    ? undefined
    : `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0) scale(${totalScale}) rotateX(${(-22 + sy * 0.35).toFixed(2)}deg) rotateY(${(32 + sx * 0.42).toFixed(2)}deg) rotateZ(${(srot * 0.28).toFixed(2)}deg)`;

  // Active Spotlight Rig specs (during arming/roulette only staggerGroup 0 overhead 0° beam is lit)
  const spotlightTierForSpecs: SupplyCrateTierId =
    phase === 'arming' || phase === 'roulette' ? 't1' : finalTierId;
  const spotlightSpecs = isSm ? [] : getTierSpotlightSpecs(spotlightTierForSpecs);

  const floorPoolOpacity = isIdle
    ? 0
    : phase === 'arming'
      ? armLocked
        ? 0.46
        : 0.32
      : phase === 'roulette'
        ? 0.62
        : phase === 'locked'
          ? 0.76
          : phase === 'building'
            ? 0.78 + buildProgress * 0.18
            : isDetonating
              ? 1
              : 0.88;

  const getOuterFaceStyle = (face: FaceId): React.CSSProperties => {
    if (isBreached) {
      const restTx = FACE_FLOOR_REST_TRANSFORM[face];
      return {
        WebkitTransform: restTx,
        transform: restTx,
        opacity: 1,
        transition: 'transform 560ms cubic-bezier(0.18, 0.88, 0.26, 1)',
      };
    }

    let normalGap = seamGapPx;
    let extraTilt = '';

    if (!isIdle) {
      if (face === 'top') {
        normalGap = seamGapPx * 1.3 + (detachedPanels >= 3 ? 11 : 0);
        if (detachedPanels >= 3) {
          extraTilt = ' rotateX(12deg)';
        }
      } else if (face === 'left' && detachedPanels >= 1) {
        normalGap = seamGapPx + 8;
        extraTilt = ' rotateY(-8deg)';
      } else if (face === 'right' && detachedPanels >= 2) {
        normalGap = seamGapPx + 9;
        extraTilt = ' rotateY(8deg)';
      }
    }

    const baseNormalTransform =
      face === 'bottom'
        ? `rotateX(90deg) translateZ(calc(${halfVar} * -1 - ${(normalGap * 0.4).toFixed(1)}px))`
        : `${faceOrientationRotation(face)}translateZ(calc(${halfVar} + ${normalGap.toFixed(1)}px))${extraTilt}`;

    return {
      WebkitTransform: baseNormalTransform,
      transform: baseNormalTransform,
      opacity: 1,
      transition:
        phase === 'building'
          ? 'transform 110ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
    };
  };

  const strapOutwardZ = latchesDetached ? 22 : Math.max(2, 2 + seamGapPx * 0.5);

  const renderHardwareDetails = (
    hasHazard: boolean,
    showStencil: boolean,
    showStraps: boolean
  ) => {
    const leftStrapTx = latchesDetached
      ? `translate3d(-14px, 24px, ${strapOutwardZ.toFixed(1)}px) rotateZ(-22deg)`
      : `translateZ(${strapOutwardZ.toFixed(1)}px)`;
    const rightStrapTx = latchesDetached
      ? `translate3d(14px, 24px, ${strapOutwardZ.toFixed(1)}px) rotateZ(22deg)`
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

        {/* Heavy latch straps unclamping smoothly */}
        {showStraps && !isBreached && (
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

        {/* Smooth crossfading stamped steel stencil badge (`SF-CRATE` -> `T1..T5`, zero abrupt swap) */}
        {showStencil && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div
              style={{
                borderColor: isBadgeLocked ? finalTierDef.cssBorderVar : tierDef.cssBorderVar,
                backgroundColor: 'var(--sf-surface)',
                transition: 'border-color 280ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className={`relative grid place-items-center ${
                isSm ? 'px-1.5 py-0.5 text-[9px]' : 'px-2.5 py-1 text-xs sm:text-sm'
              } rounded border font-display font-extrabold uppercase tracking-widest text-[var(--sf-text)] shadow-sm`}
            >
              <span
                style={{
                  opacity: isBadgeLocked ? 0 : 1,
                  transform: isBadgeLocked ? 'scale(0.86)' : 'scale(1)',
                  transition:
                    'opacity 280ms cubic-bezier(0.22, 1, 0.36, 1), transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className="col-start-1 row-start-1 whitespace-nowrap"
              >
                SF-CRATE
              </span>
              <span
                style={{
                  opacity: isBadgeLocked ? 1 : 0,
                  transform: isBadgeLocked ? 'scale(1)' : 'scale(0.86)',
                  color: finalTierDef.cssVar,
                  transition:
                    'opacity 280ms cubic-bezier(0.22, 1, 0.36, 1), transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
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

  return (
    <div
      data-testid="industrial-crate-3d"
      data-glow-tier={glowTierId}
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
      {/* SIBLING LAYER 1 (Theatre Tier Spotlight Rig & Floor Pool — strictly outside preserve-3d) */}
      <div aria-hidden="true" className="sf-crate3d-back-fx">
        {isSm && <div className="sf-crate3d-thumb-shadow" />}

        {!isSm && (
          <>
            <div className="sf-crate3d-floor-plane" />
            <div
              className="sf-crate3d-floor-spotlight"
              style={{ opacity: floorPoolOpacity }}
            />
            <div
              data-testid="crate-spotlight-rig"
              data-spotlight-count={spotlightSpecs.length}
              className="sf-crate3d-spotlight-rig"
            >
              {spotlightSpecs.map((beam) => {
                const ignited = isSpotlightBeamIgnited(beam, phase, buildProgress);
                const targetOpacity = !ignited
                  ? 0
                  : phase === 'arming'
                    ? armLocked
                      ? 0.5
                      : 0.36
                    : phase === 'roulette'
                      ? 0.68
                      : isDetonating
                        ? 0.98
                        : isRevealed
                          ? 0.86
                          : 0.9;

                if (beam.kind === 'sweeper-left' || beam.kind === 'sweeper-right') {
                  return (
                    <div
                      key={beam.id}
                      data-spotlight-id={beam.id}
                      data-spotlight-ignited={ignited ? 'true' : 'false'}
                      className={`sf-crate3d-spotlight-sweeper ${
                        beam.kind === 'sweeper-left'
                          ? 'sf-spotlight-sweeper-left'
                          : 'sf-spotlight-sweeper-right'
                      }`}
                      style={{ opacity: targetOpacity }}
                    />
                  );
                }

                const coneTx = `rotate(${beam.angleDeg}deg) scaleY(${ignited ? 1 : 0.86})`;
                return (
                  <div
                    key={beam.id}
                    data-spotlight-id={beam.id}
                    data-spotlight-angle={beam.angleDeg}
                    data-spotlight-ignited={ignited ? 'true' : 'false'}
                    className="sf-crate3d-spotlight-cone"
                    style={{
                      opacity: targetOpacity,
                      WebkitTransform: coneTx,
                      transform: coneTx,
                    }}
                  />
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* SIBLING LAYER 2 (Strictly Pure Unclipped 3D Camera & Continuous 6-Panel Isometric Steel Rig) */}
      <div data-testid="crate-3d-viewport" className="sf-crate3d-viewport">
        {isBreached && <span data-testid="crate-rubble-floor" className="sr-only" />}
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
                className={`sf-crate3d-face ${faceShadeClass(face)} ${
                  isBreached ? 'sf-crate3d-rubble-plate' : ''
                }`}
                style={getOuterFaceStyle(face)}
              >
                {renderHardwareDetails(hasHazard, showStencil, showStraps)}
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

      {/* SIBLING LAYER 3 (Subtle Floor Shockwave Ring, Dust Puff & Rising Embers — outside preserve-3d) */}
      <div aria-hidden="true" className="sf-crate3d-front-fx">
        {isDetonating && !isSm && (
          <>
            <div className="sf-crate3d-dust-puff" />
            <div className="sf-crate3d-shockwave" />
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
