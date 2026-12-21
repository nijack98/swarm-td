import React, { useEffect, useRef } from 'react';
import { TowerTrackId, TowerTrackRanks } from '../config/types';
import {
  getMaxFootprintRadius,
  renderTowerSilhouette,
} from '../engine/towerRenderer';
import { getPreviewTrackRanks } from '../engine/upgradePreview';

interface TowerPreviewCanvasProps {
  towerId: string;
  trackRanks: TowerTrackRanks;
  angle: number;
  previewTrack: TowerTrackId | null;
  size?: number;
}

/**
 * Compact DPR-aware live `<canvas>` turret preview inside the paused Info & Upgrade Sheet.
 * Renders the exact selected tower using the shared `renderTowerSilhouette` Canvas renderer
 * at its current rotation and immediately previews the next silhouette + ghost highlight
 * whenever the player taps an upgrade track (Tap 1).
 */
export const TowerPreviewCanvas: React.FC<TowerPreviewCanvasProps> = ({
  towerId,
  trackRanks,
  angle,
  previewTrack,
  size = 84,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const effectiveRanks = getPreviewTrackRanks(trackRanks, previewTrack);
  const maxR = getMaxFootprintRadius(towerId);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    let rafId = 0;
    const startTs = performance.now();

    const drawFrame = (now: number) => {
      const visualTime = (now - startTs) * 0.001;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      // Subtle tactical blueprint backdrop
      ctx.fillStyle = '#0a111a';
      ctx.fillRect(0, 0, size, size);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.09)';
      ctx.lineWidth = 1;
      const step = 14;
      ctx.beginPath();
      for (let gx = step; gx < size; gx += step) {
        ctx.moveTo(gx + 0.5, 0);
        ctx.lineTo(gx + 0.5, size);
      }
      for (let gy = step; gy < size; gy += step) {
        ctx.moveTo(0, gy + 0.5);
        ctx.lineTo(size, gy + 0.5);
      }
      ctx.stroke();

      // Crosshair axes centered on turret
      const cx = size * 0.5;
      const cy = size * 0.5;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.beginPath();
      ctx.moveTo(cx, 6);
      ctx.lineTo(cx, size - 6);
      ctx.moveTo(6, cy);
      ctx.lineTo(size - 6, cy);
      ctx.stroke();

      // Scale turret cleanly to fit with comfortable margin around maxFootprintRadius
      const targetRadiusPx = size * 0.36;
      const scale = targetRadiusPx / Math.max(12, maxR);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      // Subtle expanding ghost range/power aura inside the preview box when previewing
      if (previewTrack) {
        const pulse = 0.5 + 0.5 * Math.sin(visualTime * 5.2);
        ctx.save();
        ctx.strokeStyle =
          previewTrack === 'uniquePerk'
            ? `rgba(251, 191, 36, ${0.35 + pulse * 0.35})`
            : previewTrack === 'damage'
              ? `rgba(251, 113, 133, ${0.32 + pulse * 0.32})`
              : previewTrack === 'fireRate'
                ? `rgba(52, 211, 153, ${0.32 + pulse * 0.32})`
                : `rgba(56, 189, 248, ${0.35 + pulse * 0.35})`;
        ctx.lineWidth = 1.2 / scale;
        ctx.setLineDash([4 / scale, 3 / scale]);
        ctx.beginPath();
        ctx.arc(0, 0, maxR + 3.2 / scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      renderTowerSilhouette(ctx, {
        x: 0,
        y: 0,
        towerId,
        trackRanks: effectiveRanks,
        angle,
        recoil: 0,
        visualTime,
        isSelected: false,
        isHovered: false,
        alpha: 1,
        previewHighlightTrack: previewTrack,
        showHitboxRing: true,
      });
      ctx.restore();

      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [
    towerId,
    angle,
    previewTrack,
    size,
    maxR,
    effectiveRanks.damage,
    effectiveRanks.fireRate,
    effectiveRanks.coreStat,
    effectiveRanks.uniquePerk,
  ]);

  const isPerkPreview = previewTrack === 'uniquePerk';

  return (
    <div
      data-testid="tower-preview-box"
      data-preview-track={previewTrack ?? 'none'}
      className={`relative shrink-0 rounded-xl overflow-hidden border transition-colors ${
        isPerkPreview
          ? 'border-amber-400/80 bg-[#0a111a]'
          : previewTrack
            ? 'border-sky-400/70 bg-[#0a111a]'
            : 'border-[#2d4056] bg-[#0a111a]'
      }`}
      style={{ width: size, height: size }}
    >
      <canvas
        ref={canvasRef}
        data-testid="tower-preview-canvas"
        aria-label={
          previewTrack
            ? `Live turret upgrade preview (${previewTrack})`
            : 'Live turret preview'
        }
        className="block w-full h-full"
      />
      <span
        data-testid="tower-preview-mode-badge"
        className={`pointer-events-none absolute top-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-mono-num font-extrabold uppercase tracking-wider leading-none ${
          isPerkPreview
            ? 'bg-amber-400/90 text-slate-950'
            : previewTrack
              ? 'bg-sky-400/90 text-slate-950'
              : 'bg-[#111c2a]/90 text-slate-300 border border-[#2a3b4f]'
        }`}
      >
        {previewTrack ? 'PREVIEW' : 'LIVE'}
      </span>
      <span className="pointer-events-none absolute bottom-1 right-1 px-1 py-0.5 rounded bg-[#0c141f]/85 text-[9px] font-mono-num text-slate-400 leading-none">
        r={maxR}u
      </span>
    </div>
  );
};
