import React, { useEffect, useRef } from 'react';
import { useEquippedCosmetics } from '../config/cosmeticsContext';
import { ENEMY_BY_ID, ENEMY_DEFS } from '../config/enemies';
import { EnemyArchetype, EnemyShape, EnemySpritePackId } from '../config/types';
import { renderEnemyUnit } from '../engine/enemyRenderer';

interface EnemyGlyphProps {
  shape: EnemyShape;
  color: string;
  enemyId?: EnemyArchetype;
  enemyPackId?: EnemySpritePackId;
  locked?: boolean;
  className?: string;
}

const SHAPE_TO_ENEMY_ID: Record<EnemyShape, EnemyArchetype> = Object.fromEntries(
  ENEMY_DEFS.map((d) => [d.shape, d.id])
) as Record<EnemyShape, EnemyArchetype>;

/**
 * Shared 2.5D Enemy & Boss Sprite Preview (`v0.17.3-alpha`).
 * Reuses the exact `renderEnemyUnit` Canvas 2D layered rig, directional SE contact shadow,
 * active `EnemySpritePack`, `ColourSet`, and live `--sf-*` theme contrast across the
 * Field Manual, Next Wave Preview, Boss HP Bar, Intel Alerts, and Cosmetics Panel.
 */
export const EnemyGlyph: React.FC<EnemyGlyphProps> = ({
  shape,
  enemyId,
  enemyPackId,
  locked = false,
  className = 'w-10 h-10',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const equipped = useEquippedCosmetics();
  const resolvedId = enemyId ?? SHAPE_TO_ENEMY_ID[shape] ?? 'shambler';
  const effectivePack = enemyPackId ?? equipped.enemyPack;
  const effectiveColourSet = equipped.colourSet;
  const effectiveEffectPack = equipped.effectPack;
  const effectiveTheme = equipped.activeTheme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const def = ENEMY_BY_ID[resolvedId];
    if (!def) return;

    const rect = canvas.getBoundingClientRect();
    const cssSize = Math.max(20, Math.round(rect.width || 40));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetPx = Math.round(cssSize * dpr);
    if (canvas.width !== targetPx || canvas.height !== targetPx) {
      canvas.width = targetPx;
      canvas.height = targetPx;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssSize, cssSize);

    const maxVisualR = def.isBoss ? def.radius * 1.42 : def.radius * 1.48;
    const scale = (cssSize * 0.42) / Math.max(5.5, maxVisualR);

    ctx.save();
    ctx.translate(cssSize * 0.5, cssSize * 0.5);
    ctx.scale(scale, scale);

    if (locked) {
      ctx.globalAlpha = 0.48;
    }

    renderEnemyUnit(ctx, {
      x: 0,
      y: 0,
      enemyId: def.id,
      radius: def.radius,
      heading: -Math.PI * 0.14,
      stridePhase: 0.65,
      hpRatio: 1,
      baseArmor: def.armor,
      armorRatio: 1,
      lod: 'high',
      dprBucket: dpr,
      visualTime: 0.4,
      enemyPackId: effectivePack,
      colourSetId: effectiveColourSet,
      effectPackId: effectiveEffectPack,
      themeId: effectiveTheme,
      statuses:
        def.id === 'siphon_leech' || def.id === 'boss_siege_walker'
          ? { shieldRatio: locked ? 0 : 0.75 }
          : undefined,
    });

    ctx.restore();
  }, [
    resolvedId,
    locked,
    effectivePack,
    effectiveColourSet,
    effectiveEffectPack,
    effectiveTheme,
  ]);

  return (
    <canvas
      ref={canvasRef}
      data-testid={`enemy-glyph-${resolvedId}`}
      aria-hidden="true"
      width={40}
      height={40}
      className={`block shrink-0 ${locked ? 'grayscale opacity-70' : ''} ${className}`}
    />
  );
};
