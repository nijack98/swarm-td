import React, { useEffect, useState } from 'react';
import { Dna } from 'lucide-react';
import { getSharedAudio } from '../engine/audio';

interface ActiveOrb {
  id: number;
  x: number;
  y: number;
  scale: number;
  opacity: number;
}

export interface BiomassOrbBurstRequest {
  id: number;
  startX: number;
  startY: number;
  awardBiomass: number;
}

interface BiomassOrbBurstProps {
  burst: BiomassOrbBurstRequest | null;
  targetRef: React.RefObject<HTMLElement | null>;
  onOrbLand?: (landedIndex: number, totalOrbs: number) => void;
  onComplete: () => void;
}

/**
 * Reusable curved quadratic Bezier Biomass orb burst with pitch-escalating Web Audio pops.
 * Styled strictly with --sf-* theme CSS variables (zero hardcoded hex colours).
 */
export const BiomassOrbBurst: React.FC<BiomassOrbBurstProps> = ({
  burst,
  targetRef,
  onOrbLand,
  onComplete,
}) => {
  const [orbs, setOrbs] = useState<ActiveOrb[]>([]);

  useEffect(() => {
    if (!burst) {
      setOrbs([]);
      return;
    }

    const orbCount = Math.min(12, Math.max(8, Math.round(burst.awardBiomass / 180) + 6));
    const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
    const fallbackEl =
      typeof document !== 'undefined'
        ? (document.querySelector(
            '[data-testid="title-biomass-counter"], [data-testid="armory-biomass-balance"]'
          ) as HTMLElement | null)
        : null;
    const endRect = (targetRef.current ?? fallbackEl)?.getBoundingClientRect();
    const sx = burst.startX;
    const sy = burst.startY;
    const ex = endRect ? endRect.left + endRect.width * 0.5 : vw * 0.5;
    const ey = endRect ? endRect.top + endRect.height * 0.5 : 32;

    // Route along a smooth outer curved arc toward the top-right counter (never straight up through center UI text)
    const arcSide = ex >= sx - 24 ? 1 : -1;
    const lateralEdge = arcSide > 0 ? Math.max(sx, ex) : Math.min(sx, ex);

    const specs = Array.from({ length: orbCount }, (_, i) => {
      const band = i / Math.max(1, orbCount - 1);
      const rawCtrlX = lateralEdge + arcSide * (68 + band * 54);
      const ctrlX = Math.max(22, Math.min(vw - 22, rawCtrlX));
      const ctrlY = sy - (sy - ey) * (0.24 + band * 0.16);
      return {
        id: i,
        ctrlX,
        ctrlY,
        delayMs: i * 56,
        durMs: 520 + (i % 3) * 45,
        landed: false,
      };
    });

    const tStart = performance.now();
    let landedCount = 0;
    let rafId: number | null = null;
    const audio = getSharedAudio();

    const tick = (now: number) => {
      const elapsed = now - tStart;
      const nextOrbs: ActiveOrb[] = [];
      let allDone = true;

      for (const s of specs) {
        const local = elapsed - s.delayMs;
        if (local < 0) {
          allDone = false;
          continue;
        }
        const rawT = local / s.durMs;
        if (rawT >= 1) {
          if (!s.landed) {
            s.landed = true;
            landedCount++;
            onOrbLand?.(landedCount, orbCount);
            audio.playSalvageOrbPop(landedCount - 1, orbCount);
          }
          continue;
        }
        allDone = false;
        const t = 1 - Math.pow(1 - rawT, 2.2);
        const omt = 1 - t;
        const x = omt * omt * sx + 2 * omt * t * s.ctrlX + t * t * ex;
        const y = omt * omt * sy + 2 * omt * t * s.ctrlY + t * t * ey;
        nextOrbs.push({
          id: s.id,
          x,
          y,
          scale: 0.72 + Math.sin(rawT * Math.PI) * 0.52,
          opacity: rawT > 0.88 ? (1 - rawT) / 0.12 : 1,
        });
      }

      setOrbs(nextOrbs);
      if (!allDone) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
        setOrbs([]);
        onComplete();
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      setOrbs([]);
    };
  }, [burst, targetRef, onOrbLand, onComplete]);

  if (orbs.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[70]"
    >
      {orbs.map((orb) => (
        <div
          key={orb.id}
          style={{
            transform: `translate(${orb.x - 11}px, ${orb.y - 11}px) scale(${orb.scale})`,
            opacity: orb.opacity,
          }}
          className="absolute top-0 left-0 w-[22px] h-[22px] rounded-full flex items-center justify-center border border-[var(--sf-bio-text)] bg-[var(--sf-success-soft)] text-[var(--sf-bio-text)] shadow-md"
        >
          <Dna className="w-3.5 h-3.5" />
        </div>
      ))}
    </div>
  );
};
