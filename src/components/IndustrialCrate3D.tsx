import React from 'react';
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

const FACE_DETONATE_TRANSFORM: Record<FaceId, string> = {
  front: 'translate3d(0px, -24px, 195px) rotate3d(1, 0.3, 0, 32deg) scale(0.86)',
  back: 'translate3d(0px, 18px, -195px) rotate3d(-1, 0.2, 0, 28deg) scale(0.86)',
  right: 'translate3d(185px, -32px, 18px) rotate3d(0.2, 1, 0.3, 52deg) scale(0.82)',
  left: 'translate3d(-185px, -18px, 24px) rotate3d(-0.2, -1, 0.3, 48deg) scale(0.82)',
  top: 'translate3d(0px, -185px, 34px) rotate3d(1, 0.2, 0, 62deg) scale(0.84)',
  bottom: 'translate3d(0px, 150px, -10px) rotate3d(-1, 0, 0, 26deg) scale(0.84)',
};

/** Scattered floor rubble positions after detonation so the blown-apart crate remains in-scene. */
const FACE_RUBBLE_TRANSFORM: Record<FaceId, string> = {
  front: 'translate3d(-44px, 118px, 44px) rotate3d(1, 0.15, 0.2, 74deg) scale(0.68)',
  back: 'translate3d(52px, 114px, -22px) rotate3d(1, -0.2, -0.1, 78deg) scale(0.62)',
  right: 'translate3d(106px, 108px, 18px) rotate3d(0.6, 0.4, 0.5, 68deg) scale(0.64)',
  left: 'translate3d(-108px, 110px, 20px) rotate3d(0.6, -0.4, -0.4, 70deg) scale(0.64)',
  top: 'translate3d(18px, 128px, 56px) rotate3d(1, 0.1, 0.35, 80deg) scale(0.66)',
  bottom: 'translate3d(0px, 122px, -8px) rotate3d(1, 0, 0, 82deg) scale(0.76)',
};

const EMBER_SPECS = [
  { left: '26%', dx: '-18px', delay: '0s' },
  { left: '38%', dx: '14px', delay: '0.5s' },
  { left: '49%', dx: '-10px', delay: '1.1s' },
  { left: '58%', dx: '20px', delay: '0.8s' },
  { left: '68%', dx: '-14px', delay: '1.6s' },
  { left: '76%', dx: '12px', delay: '0.2s' },
] as const;

/**
 * Pure CSS 3D Industrial Steel Supply Crate (`v0.16.3-alpha`).
 * Uses true inner core energy orb + additive volumetric light rays leaking through
 * physically separating steel panel seams, and leaves scattered 3D rubble on reveal.
 * Zero hardcoded hex colours (`--sf-*` and `--sf-rarity-t1..t5` only).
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
  const dimClass = isSm ? 'w-[104px] h-[104px]' : 'w-[148px] h-[148px] sm:w-[176px] sm:h-[176px]';
  const halfVar = isSm ? '52px' : 'var(--crate-half, 74px)';

  const isDetonating = phase === 'detonating';
  const isRevealed = phase === 'revealed';
  const isIdle = phase === 'idle';
  const seamGapPx = isIdle
    ? 1.5
    : isDetonating
      ? 36
      : breakStage?.seamGapPx ?? (phase === 'locked' ? 4.5 : phase === 'roulette' ? 2.5 : 1.5);
  const faceDist = `calc(${halfVar} + ${seamGapPx.toFixed(1)}px)`;

  const crackGlow = isDetonating
    ? 1
    : isRevealed
      ? 0.55
      : breakStage?.crackGlow ??
        (phase === 'locked' ? 0.68 : phase === 'roulette' ? 0.58 : 0.36);
  const latchesDetached = isDetonating || isRevealed || Boolean(breakStage?.latchesDetached);
  const detachedPanels = isDetonating || isRevealed ? 6 : breakStage?.detachedPanels ?? 0;

  const baseFaceTransform = (face: FaceId): string => {
    switch (face) {
      case 'front':
        return `translate3d(0, 0, ${faceDist})`;
      case 'back':
        return `rotateY(180deg) translate3d(0, 0, ${faceDist})`;
      case 'right':
        return `rotateY(90deg) translate3d(0, 0, ${faceDist})`;
      case 'left':
        return `rotateY(-90deg) translate3d(0, 0, ${faceDist})`;
      case 'top':
        return `rotateX(90deg) translate3d(0, 0, ${faceDist})`;
      case 'bottom':
        return `rotateX(-90deg) translate3d(0, 0, ${faceDist})`;
    }
  };

  const getFaceStyle = (face: FaceId): React.CSSProperties => {
    if (isRevealed) {
      return {
        transform: FACE_RUBBLE_TRANSFORM[face],
        opacity: 0.78,
      };
    }
    if (isDetonating) {
      return {
        transform: `${baseFaceTransform(face)} ${FACE_DETONATE_TRANSFORM[face]}`,
        opacity: 0,
      };
    }
    if (face === 'right' && detachedPanels >= 1) {
      return {
        transform: `${baseFaceTransform(face)} translate3d(18px, -10px, 24px) rotate3d(0, 1, 0.25, 24deg)`,
        opacity: 0.84,
      };
    }
    if (face === 'left' && detachedPanels >= 2) {
      return {
        transform: `${baseFaceTransform(face)} translate3d(-20px, -8px, 24px) rotate3d(0, -1, 0.25, 24deg)`,
        opacity: 0.8,
      };
    }
    if (face === 'top' && detachedPanels >= 3) {
      return {
        transform: `${baseFaceTransform(face)} translate3d(0px, -28px, 20px) rotate3d(1, 0, 0, 36deg)`,
        opacity: 0.88,
      };
    }
    return {
      transform: baseFaceTransform(face),
      opacity: 1,
    };
  };

  const sx = shakeOffset?.x ?? 0;
  const sy = shakeOffset?.y ?? 0;
  const srot = shakeOffset?.rot ?? 0;
  const compressScale = phase === 'arming' && armLocked ? 0.91 : isDetonating ? 1.08 : 1;
  const totalScale = (compressScale * cameraZoom).toFixed(3);

  const cubeTransform = isIdle
    ? undefined
    : isRevealed
      ? 'translate3d(0, 0, 0) rotateX(-12deg) rotateY(-10deg) scale(1)'
      : `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) rotateX(${(-17 + sy * 0.45).toFixed(1)}deg) rotateY(${(-22 + srot * 1.4).toFixed(1)}deg) rotateZ(${srot.toFixed(1)}deg) scale(${totalScale})`;

  const renderFaceDetails = (face: FaceId) => {
    const showStencil = face === 'front' || face === 'back' || face === 'top';
    return (
      <>
        {/* Top & bottom hazard stripe trims */}
        {(face === 'front' || face === 'back' || face === 'left' || face === 'right') && (
          <>
            <div className="sf-crate3d-hazard top-[9px]" />
            <div className="sf-crate3d-hazard bottom-[9px]" />
          </>
        )}

        {/* Seam rim glow catching light spilling out of the inner core */}
        <div
          className="sf-crate3d-seam-glow left-[4%] right-[4%] top-[26%]"
          style={{ height: `${(2 + crackGlow * 3.5).toFixed(1)}px` }}
        />
        <div
          className="sf-crate3d-seam-glow left-[4%] right-[4%] bottom-[26%]"
          style={{ height: `${(1.8 + crackGlow * 2.8).toFixed(1)}px` }}
        />
        <div
          className="sf-crate3d-seam-glow top-0 bottom-0 left-0"
          style={{ width: `${(2 + crackGlow * 3).toFixed(1)}px` }}
        />
        <div
          className="sf-crate3d-seam-glow top-0 bottom-0 right-0"
          style={{ width: `${(2 + crackGlow * 3).toFixed(1)}px` }}
        />

        {/* Corner reinforcement brackets */}
        <div className="sf-crate3d-bracket top-1 left-1 border-t-[3px] border-l-[3px] rounded-tl-[4px]" />
        <div className="sf-crate3d-bracket top-1 right-1 border-t-[3px] border-r-[3px] rounded-tr-[4px]" />
        <div className="sf-crate3d-bracket bottom-1 left-1 border-b-[3px] border-l-[3px] rounded-bl-[4px]" />
        <div className="sf-crate3d-bracket bottom-1 right-1 border-b-[3px] border-r-[3px] rounded-br-[4px]" />

        {/* Steel rivets */}
        <div className="sf-crate3d-rivet top-2.5 left-2.5" />
        <div className="sf-crate3d-rivet top-2.5 right-2.5" />
        <div className="sf-crate3d-rivet bottom-2.5 left-2.5" />
        <div className="sf-crate3d-rivet bottom-2.5 right-2.5" />

        {/* Heavy vertical latch straps (snap loose early during build-up) */}
        {(face === 'front' || face === 'back' || face === 'top') && (
          <>
            <div
              className="sf-crate3d-strap left-[18%]"
              style={{
                transform: latchesDetached
                  ? 'translate3d(-18px, -22px, 36px) rotateZ(-26deg)'
                  : 'translate3d(0, 0, 2px)',
                opacity: latchesDetached ? 0 : 0.92,
              }}
            />
            <div
              className="sf-crate3d-strap right-[18%]"
              style={{
                transform: latchesDetached
                  ? 'translate3d(18px, -22px, 36px) rotateZ(26deg)'
                  : 'translate3d(0, 0, 2px)',
                opacity: latchesDetached ? 0 : 0.92,
              }}
            />
          </>
        )}

        {/* Center armored stencil plate */}
        {showStencil && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div
              style={{
                borderColor: tierDef.cssBorderVar,
                backgroundColor: tierDef.cssSoftVar,
              }}
              className={`${
                isSm ? 'px-2 py-1 text-[10px]' : 'px-3 py-1.5 text-xs sm:text-sm'
              } rounded-md border font-display font-extrabold uppercase tracking-widest text-[var(--sf-text)] shadow-inner backdrop-blur-[2px]`}
            >
              {phase === 'roulette' || phase === 'idle' ? 'SF-CRATE' : tierDef.code}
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
          '--crack-glow': String(crackGlow),
        } as React.CSSProperties
      }
      className={`sf-crate3d-scene relative select-none ${
        isSm
          ? 'w-[144px] h-[144px]'
          : 'w-[250px] h-[250px] sm:w-[300px] sm:h-[300px] [--crate-half:74px] sm:[--crate-half:88px]'
      }`}
    >
      {/* Volumetric additive light shafts spilling out through opening seams */}
      {!isRevealed && (
        <div
          aria-hidden="true"
          className="sf-crate3d-rays"
          style={{
            opacity: isIdle
              ? 0.22
              : isDetonating
                ? 0.96
                : Math.min(0.95, 0.2 + crackGlow * 0.72),
            transform: `scale(${(0.85 + crackGlow * 0.45).toFixed(2)})`,
          }}
        />
      )}

      {/* Ambient radial energy bloom behind cube */}
      <div
        aria-hidden="true"
        className="absolute inset-0 rounded-full pointer-events-none transition-all duration-150"
        style={{
          mixBlendMode: 'screen',
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--crate-glow) 68%, transparent) 0%, color-mix(in srgb, var(--crate-glow) 24%, transparent) 44%, transparent 74%)',
          opacity: isDetonating ? 1 : isRevealed ? 0.35 : 0.32 + crackGlow * 0.65,
          transform: `scale(${(0.9 + crackGlow * 0.38).toFixed(2)})`,
        }}
      />

      {/* Floor rarity glow pool & fading embers underneath scattered rubble */}
      {isRevealed && (
        <>
          <div aria-hidden="true" className="sf-crate3d-rubble-pool" />
          {EMBER_SPECS.map((m, idx) => (
            <div
              key={idx}
              aria-hidden="true"
              className="sf-crate3d-ember"
              style={
                {
                  left: m.left,
                  bottom: '18%',
                  '--ember-dx': m.dx,
                  animationDelay: m.delay,
                } as React.CSSProperties
              }
            />
          ))}
        </>
      )}

      {/* Exact drop detonation flash & shockwave */}
      {isDetonating && (
        <>
          <div
            aria-hidden="true"
            className="sf-crate3d-shockwave absolute inset-6 rounded-full border-4 pointer-events-none"
            style={{ borderColor: tierDef.cssVar }}
          />
          <div
            aria-hidden="true"
            className="sf-crate3d-flash absolute inset-8 rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, var(--sf-text) 0%, var(--crate-glow) 45%, transparent 76%)',
            }}
          />
        </>
      )}

      {/* 3D Steel Cube (with glowing inner energy core inside the geometry) */}
      <div
        className={`sf-crate3d-cube ${dimClass} ${isIdle ? 'sf-crate3d-idle' : ''}`}
        style={cubeTransform ? { transform: cubeTransform } : undefined}
      >
        {!isRevealed && (
          <div
            aria-hidden="true"
            className="sf-crate3d-core-orb"
            style={{
              opacity: isDetonating ? 1 : Math.min(1, 0.35 + crackGlow * 0.72),
            }}
          />
        )}

        {(['front', 'back', 'right', 'left', 'top', 'bottom'] as const).map((face) => (
          <div key={face} className="sf-crate3d-face" style={getFaceStyle(face)}>
            {renderFaceDetails(face)}
          </div>
        ))}
      </div>
    </div>
  );
};
