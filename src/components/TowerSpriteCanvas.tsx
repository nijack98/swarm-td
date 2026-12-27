import React, { useEffect, useRef } from 'react';
import { useEquippedCosmetics } from '../config/cosmeticsContext';
import { TOWER_BY_ID } from '../config/towers';
import { ColourSetId, ThemeId, TowerTrackRanks, TurretSpritePackId } from '../config/types';
import { renderTowerSilhouette } from '../engine/towerRenderer';

interface TowerSpriteCanvasProps {
  towerId: string;
  /** Visual evolution tier: 1 = base Level 1 (perk 0), 2..4 = perk 1..3. */
  tier?: number;
  /** Square logical CSS pixel size (default 36). */
  size?: number;
  /** Optional custom facing angle in radians. */
  angle?: number;
  /** Renders a high-contrast classified silhouette when true (e.g., locked Manual card). */
  locked?: boolean;
  /** Optional explicit Turret Sprite Pack override for preview cards. */
  spritePackId?: TurretSpritePackId;
  /** Optional explicit Colour Set override for Cosmetics preview cards. */
  colourSetId?: ColourSetId;
  /** Optional explicit Theme override for preview cards. */
  themeId?: ThemeId;
  className?: string;
}

/**
 * Single Source of Truth turret sprite component (`v0.9.5-alpha` / `v0.17.1-alpha`).
 * Renders any tower at DPR sharpness by invoking the exact `renderTowerSilhouette`
 * Canvas 2D renderer used by SwarmEngine on the live battlefield — zero RAF loop.
 */
export const TowerSpriteCanvas: React.FC<TowerSpriteCanvasProps> = ({
  towerId,
  tier = 1,
  size = 36,
  angle,
  locked = false,
  spritePackId,
  colourSetId,
  themeId,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const equipped = useEquippedCosmetics();
  const effectivePack: TurretSpritePackId = spritePackId ?? equipped.turretPack;
  const effectiveColourSet: ColourSetId = colourSetId ?? equipped.colourSet;
  const effectiveTheme = themeId ?? equipped.activeTheme;
  const ranksMap = equipped.turretUpgradeRanks;
  const masteryLevel = ranksMap
    ? (ranksMap[`${towerId}:damage`] ?? 0) +
      (ranksMap[`${towerId}:fireRate`] ?? 0) +
      (ranksMap[`${towerId}:secondary`] ?? 0)
    : 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const def = TOWER_BY_ID[towerId];
    if (!def) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const px = Math.max(16, Math.round(size));
    const targetW = Math.round(px * dpr);
    const targetH = Math.round(px * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, px, px);

    const perk = Math.max(0, Math.min(3, Math.round(tier) - 1));
    const trackRanks: TowerTrackRanks = {
      damage: 1,
      fireRate: 1,
      coreStat: 1,
      uniquePerk: perk,
    };

    const maxR = def.footprintRadius;
    const scale = (px * 0.415) / Math.max(12, maxR);
    const defaultAngle =
      def.archetype === 'barricade' ||
      def.archetype === 'cryo' ||
      def.archetype === 'tesla' ||
      def.archetype === 'radar' ||
      def.archetype === 'thumper' ||
      def.archetype === 'emp'
        ? 0
        : -Math.PI * 0.18;

    ctx.save();
    ctx.translate(px * 0.5, px * 0.5);
    ctx.scale(scale, scale);

    if (locked) {
      ctx.filter = 'grayscale(1) brightness(0.38) contrast(1.25)';
    }

    renderTowerSilhouette(ctx, {
      x: 0,
      y: 0,
      towerId: def.id,
      trackRanks,
      angle: angle ?? defaultAngle,
      recoil: 0,
      visualTime: 0,
      masteryLevel,
      lod: px >= 40 ? 'high' : 'low',
      dprBucket: dpr,
      isSelected: false,
      isHovered: false,
      alpha: locked ? 0.65 : 1,
      showHitboxRing: false,
      spritePackId: effectivePack,
      colourSetId: effectiveColourSet,
      effectPackId: equipped.effectPack,
      themeId: effectiveTheme,
    });

    ctx.restore();
  }, [
    towerId,
    tier,
    size,
    angle,
    locked,
    effectivePack,
    effectiveColourSet,
    equipped.effectPack,
    effectiveTheme,
    masteryLevel,
  ]);

  return (
    <canvas
      ref={canvasRef}
      data-testid={`tower-sprite-${towerId}`}
      aria-hidden="true"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`block shrink-0 ${className}`}
    />
  );
};
