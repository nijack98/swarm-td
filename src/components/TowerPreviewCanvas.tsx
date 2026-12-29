import React, { useEffect, useRef } from 'react';
import { useEquippedCosmetics } from '../config/cosmeticsContext';
import { getThemePalette } from '../config/themes';
import { TOWER_BY_ID } from '../config/towers';
import { ThemeId, TowerTrackId, TowerTrackRanks, TurretSpritePackId } from '../config/types';
import { renderTowerSilhouette } from '../engine/towerRenderer';
import { applyTrackUpgradeRank } from '../engine/towerTracks';

interface TowerPreviewCanvasProps {
  towerId: string;
  trackRanks: TowerTrackRanks;
  previewTrack: TowerTrackId | null;
  angle: number;
  size?: number;
  themeId?: ThemeId;
  spritePackId?: TurretSpritePackId;
}

/**
 * Live HTML5 Canvas miniature inside the Upgrade & Info Sheet.
 * Renders the EXACT same `renderTowerSilhouette` canvas drawing function used on
 * the live battlefield, adapting its blueprint backdrop to the active theme.
 */
export const TowerPreviewCanvas: React.FC<TowerPreviewCanvasProps> = ({
  towerId,
  trackRanks,
  previewTrack,
  angle,
  size = 96,
  themeId,
  spritePackId,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const def = TOWER_BY_ID[towerId];
  const equipped = useEquippedCosmetics();
  const effectivePack: TurretSpritePackId = spritePackId ?? equipped.turretPack;
  const effectiveTheme = themeId ?? equipped.activeTheme;
  const ranksMap = equipped.turretUpgradeRanks;
  const masteryLevel = ranksMap
    ? (ranksMap[`${towerId}:damage`] ?? 0) +
      (ranksMap[`${towerId}:fireRate`] ?? 0) +
      (ranksMap[`${towerId}:special`] ?? ranksMap[`${towerId}:secondary`] ?? 0)
    : 0;
  const dmgRank = trackRanks.damage;
  const rofRank = trackRanks.fireRate;
  const coreRank = trackRanks.coreStat;
  const perkRank = trackRanks.uniquePerk;
  const perkPath = trackRanks.perkPath ?? null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !def) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const startTs = performance.now();
    const stableRanks: TowerTrackRanks = {
      damage: dmgRank,
      fireRate: rofRank,
      coreStat: coreRank,
      uniquePerk: perkRank,
      perkPath,
    };
    const displayRanks: TowerTrackRanks = previewTrack
      ? applyTrackUpgradeRank(stableRanks, previewTrack)
      : stableRanks;

    const draw = (now: number) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = size;
      const cssH = size;
      if (
        canvas.width !== Math.round(cssW * dpr) ||
        canvas.height !== Math.round(cssH * dpr)
      ) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      const activeThemeAttr =
        effectiveTheme ??
        (typeof document !== 'undefined'
          ? (document.documentElement.dataset.theme as ThemeId | undefined)
          : undefined);
      const palette = getThemePalette(activeThemeAttr);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      // Theme-aware blueprint backdrop
      ctx.fillStyle = palette.canvas.menuBackdrop;
      ctx.fillRect(0, 0, cssW, cssH);

      // Subtle tactical grid
      ctx.strokeStyle = palette.canvas.gridLine;
      ctx.lineWidth = 1;
      for (let g = 16; g < cssW; g += 16) {
        ctx.beginPath();
        ctx.moveTo(g, 0);
        ctx.lineTo(g, cssH);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, g);
        ctx.lineTo(cssW, g);
        ctx.stroke();
      }

      // Crosshair axis lines from theme palette
      ctx.strokeStyle = palette.canvas.provingTick;
      ctx.beginPath();
      ctx.moveTo(cssW / 2, 6);
      ctx.lineTo(cssW / 2, cssH - 6);
      ctx.moveTo(6, cssH / 2);
      ctx.lineTo(cssW - 6, cssH / 2);
      ctx.stroke();

      const elapsed = (now - startTs) / 1000;
      const maxR = def.footprintRadius;
      const scale = Math.min(1.85, (size * 0.355) / maxR);

      ctx.save();
      ctx.translate(cssW / 2, cssH / 2);
      ctx.scale(scale, scale);

      // Subtle animated sweep when previewing an upgrade so players can inspect all turret angles
      const isAimedSpecialPath =
        displayRanks.uniquePerk > 0 &&
        ((def.archetype === 'cryo' && displayRanks.perkPath === 'A') ||
          ((def.archetype === 'emp' || def.archetype === 'tesla') &&
            displayRanks.perkPath === 'B'));
      const baseAngle =
        angle === 0 && isAimedSpecialPath ? -Math.PI * 0.18 : angle;
      const displayAngle = previewTrack
        ? baseAngle + Math.sin(elapsed * 1.45) * 0.42
        : baseAngle;

      renderTowerSilhouette(ctx, {
        x: 0,
        y: 0,
        towerId,
        trackRanks: displayRanks,
        pathId:
          displayRanks.uniquePerk > 0 && displayRanks.perkPath
            ? displayRanks.perkPath
            : 'none',
        perkRank: displayRanks.uniquePerk,
        angle: displayAngle,
        recoil: 0,
        visualTime: elapsed,
        masteryLevel,
        lod: 'high',
        dprBucket: dpr,
        isSelected: false,
        isHovered: false,
        alpha: 1,
        previewHighlightTrack: previewTrack,
        showHitboxRing: true,
        spritePackId: effectivePack,
        colourSetId: equipped.colourSet,
        effectPackId: equipped.effectPack,
        themeId: palette.id,
      });
      ctx.restore();

      // Subtle corner frame border matching active theme
      ctx.strokeStyle = previewTrack
        ? palette.canvas.rangeStroke
        : palette.canvas.perimeterStroke;
      ctx.lineWidth = previewTrack ? 2 : 1.25;
      ctx.strokeRect(0.75, 0.75, cssW - 1.5, cssH - 1.5);

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    towerId,
    def,
    dmgRank,
    rofRank,
    coreRank,
    perkRank,
    perkPath,
    previewTrack,
    angle,
    size,
    effectiveTheme,
    effectivePack,
    equipped.colourSet,
    equipped.effectPack,
    masteryLevel,
  ]);

  if (!def) return null;

  return (
    <div
      data-testid="upgrade-preview-canvas-wrap"
      style={{ width: size, height: size }}
      className={`relative rounded-lg overflow-hidden shrink-0 border transition-colors ${
        previewTrack
          ? 'border-[var(--sf-accent)] ring-1 ring-[var(--sf-accent-border)]'
          : 'border-[var(--sf-border-strong)]'
      }`}
    >
      <canvas
        ref={canvasRef}
        data-testid="upgrade-preview-canvas"
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="block"
      />
      <div
        className={`pointer-events-none absolute top-1 left-1 px-1.5 py-0.5 rounded font-mono-num text-[9px] font-extrabold uppercase tracking-wider border ${
          previewTrack
            ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] border-[var(--sf-accent)]'
            : 'bg-[var(--sf-surface)]/92 text-[var(--sf-text-secondary)] border-[var(--sf-border)]'
        }`}
      >
        {previewTrack ? 'PREVIEW' : 'LIVE'}
      </div>
      <div className="pointer-events-none absolute bottom-1 right-1 px-1 py-0.2 rounded bg-[var(--sf-surface)]/92 border border-[var(--sf-border)] font-mono-num text-[8px] font-bold text-[var(--sf-text-muted)]">
        r={def.footprintRadius}
      </div>
    </div>
  );
};
