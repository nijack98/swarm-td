import React from 'react';
import { CrateBreakApartState, CrateRevealPhase } from '../config/crateAudio';
import { SUPPLY_CRATE_TIER_BY_ID } from '../config/supplyCrates';
import { SupplyCrateTierId } from '../config/types';

interface IndustrialCrate3DProps {
  size?: 'sm' | 'lg';
  phase: CrateRevealPhase | 'idle';
  glowTierId: SupplyCrateTierId;
  armLocked?: boolean;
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

/**
 * Pure CSS 3D Industrial Steel Supply Crate (`v0.16.2-alpha`).
 * Uses strictly `--sf-*` tokens for steel housing and `--sf-rarity-t1..t5`
 * glow variables only for inner-seam colour leak and crack bloom.
 */
export const IndustrialCrate3D: React.FC<IndustrialCrate3DProps> = ({
  size = 'lg',
  phase,
  glowTierId,
  armLocked = false,
  breakStage,
  shakeOffset,
}) => {
  const tierDef = SUPPLY_CRATE_TIER_BY_ID[glowTierId];
  const isSm = size === 'sm';
  const dimClass = isSm ? 'w-[104px] h-[104px]' : 'w-[148px] h-[148px] sm:w-[176px] sm:h-[176px]';
  const halfVar = isSm ? '52px' : 'var(--crate-half, 74px)';

  const isDetonating = phase === 'detonating';
  const isIdle = phase === 'idle';
  const crackGlow = isDetonating
    ? 1
    : breakStage?.crackGlow ?? (phase === 'locked' ? 0.62 : phase === 'roulette' ? 0.56 : 0.38);
  const latchesDetached = isDetonating || Boolean(breakStage?.latchesDetached);
  const detachedPanels = isDetonating ? 6 : breakStage?.detachedPanels ?? 0;

  const baseFaceTransform = (face: FaceId): string => {
    switch (face) {
      case 'front':
        return `translate3d(0, 0, ${halfVar})`;
      case 'back':
        return `rotateY(180deg) translate3d(0, 0, ${halfVar})`;
      case 'right':
        return `rotateY(90deg) translate3d(0, 0, ${halfVar})`;
      case 'left':
        return `rotateY(-90deg) translate3d(0, 0, ${halfVar})`;
      case 'top':
        return `rotateX(90deg) translate3d(0, 0, ${halfVar})`;
      case 'bottom':
        return `rotateX(-90deg) translate3d(0, 0, ${halfVar})`;
    }
  };

  const getFaceStyle = (face: FaceId): React.CSSProperties => {
    if (isDetonating) {
      return {
        transform: `${baseFaceTransform(face)} ${FACE_DETONATE_TRANSFORM[face]}`,
        opacity: 0,
      };
    }
    if (face === 'right' && detachedPanels >= 1) {
      return {
        transform: `${baseFaceTransform(face)} translate3d(18px, -10px, 28px) rotate3d(0, 1, 0.25, 22deg)`,
        opacity: 0.72,
      };
    }
    if (face === 'left' && detachedPanels >= 2) {
      return {
        transform: `${baseFaceTransform(face)} translate3d(-20px, -8px, 28px) rotate3d(0, -1, 0.25, 22deg)`,
        opacity: 0.68,
      };
    }
    if (face === 'top' && detachedPanels >= 3) {
      return {
        transform: `${baseFaceTransform(face)} translate3d(0px, -26px, 22px) rotate3d(1, 0, 0, 34deg)`,
        opacity: 0.85,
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
  const cubeTransform = isIdle
    ? undefined
    : `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) rotateX(${(-17 + sy * 0.45).toFixed(1)}deg) rotateY(${(-22 + srot * 1.4).toFixed(1)}deg) rotateZ(${srot.toFixed(1)}deg) scale(${compressScale})`;

  const renderFaceDetails = (face: FaceId) => {
    const showStencil = face === 'front' || face === 'back' || face === 'top';
    const crackOpacity = Math.min(1, 0.22 + crackGlow * 0.78);
    const crackWidth = (1.6 + crackGlow * 2.8).toFixed(1);
    return (
      <>
        {/* Top & bottom hazard stripe trims */}
        {(face === 'front' || face === 'back' || face === 'left' || face === 'right') && (
          <>
            <div className="sf-crate3d-hazard top-[9px]" />
            <div className="sf-crate3d-hazard bottom-[9px]" />
          </>
        )}

        {/* Glowing inner energy seams */}
        <div
          className="sf-crate3d-seam-glow left-[5%] right-[5%] top-[26%]"
          style={{ height: `${(2 + crackGlow * 3.5).toFixed(1)}px` }}
        />
        <div
          className="sf-crate3d-seam-glow left-[5%] right-[5%] bottom-[26%]"
          style={{ height: `${(1.8 + crackGlow * 2.8).toFixed(1)}px` }}
        />
        <div
          className="sf-crate3d-seam-glow top-0 bottom-0 left-0"
          style={{ width: `${(1.8 + crackGlow * 2.2).toFixed(1)}px` }}
        />
        <div
          className="sf-crate3d-seam-glow top-0 bottom-0 right-0"
          style={{ width: `${(1.8 + crackGlow * 2.2).toFixed(1)}px` }}
        />

        {/* Widening SVG fracture cracks leaking rarity glow */}
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ opacity: crackOpacity }}
        >
          <path
            d={
              face === 'top'
                ? 'M12 18 L34 38 L48 34 L62 54 L88 78 M48 34 L54 12 M62 54 L84 44'
                : 'M18 0 L32 28 L46 42 L38 66 L58 100 M46 42 L76 34 M38 66 L10 80'
            }
            fill="none"
            stroke="var(--crate-glow)"
            strokeWidth={crackWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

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

        {/* Heavy vertical latch straps (snap off first during build-up) */}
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
          : 'w-[228px] h-[228px] sm:w-[276px] sm:h-[276px] [--crate-half:74px] sm:[--crate-half:88px]'
      }`}
    >
      {/* Ambient radial energy bloom leaking outward */}
      <div
        aria-hidden="true"
        className="absolute inset-0 rounded-full pointer-events-none transition-all duration-150"
        style={{
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--crate-glow) 62%, transparent) 0%, color-mix(in srgb, var(--crate-glow) 22%, transparent) 42%, transparent 72%)',
          opacity: isDetonating ? 1 : 0.35 + crackGlow * 0.65,
          transform: `scale(${(0.92 + crackGlow * 0.34).toFixed(2)})`,
        }}
      />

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

      {/* 3D Steel Cube */}
      <div
        className={`sf-crate3d-cube ${dimClass} ${isIdle ? 'sf-crate3d-idle' : ''}`}
        style={cubeTransform ? { transform: cubeTransform } : undefined}
      >
        {(['front', 'back', 'right', 'left', 'top', 'bottom'] as const).map((face) => (
          <div key={face} className="sf-crate3d-face" style={getFaceStyle(face)}>
            {renderFaceDetails(face)}
          </div>
        ))}
      </div>
    </div>
  );
};
