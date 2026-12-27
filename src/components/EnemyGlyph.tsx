import React from 'react';
import { getEnemySpritePack } from '../config/cosmetics';
import { useEquippedCosmetics } from '../config/cosmeticsContext';
import { EnemyArchetype, EnemyShape, EnemySpritePackId } from '../config/types';

interface EnemyGlyphProps {
  shape: EnemyShape;
  color: string;
  enemyId?: EnemyArchetype;
  enemyPackId?: EnemySpritePackId;
  locked?: boolean;
  className?: string;
}

/**
 * Crisp geometric SVG silhouette matching each canvas enemy archetype & boss.
 * Automatically reflects the active Enemy Sprite Pack when `enemyId` is provided.
 */
export const EnemyGlyph: React.FC<EnemyGlyphProps> = ({
  shape,
  color,
  enemyId,
  enemyPackId,
  locked = false,
  className = 'w-10 h-10',
}) => {
  const equipped = useEquippedCosmetics();
  const effectivePack = getEnemySpritePack(enemyPackId ?? equipped.enemyPack);
  const usePack = Boolean(enemyId || enemyPackId);
  const fill = locked
    ? 'var(--sf-surface-3)'
    : enemyId && usePack
      ? effectivePack.colorsById[enemyId] ?? color
      : color;
  const stroke = locked
    ? 'var(--sf-border-strong)'
    : usePack && effectivePack.outlineStroke
      ? effectivePack.outlineStroke
      : 'var(--sf-border-strong)';
  const shieldArcColor = usePack ? effectivePack.shieldArcColor : '#93c5fd';
  const medicCrossColor = usePack ? effectivePack.medicCrossColor : '#f8fafc';
  const hazmatCoreFill = usePack ? effectivePack.hazmatCoreFill : '#18181b';
  const armorRimColor = usePack ? effectivePack.armorRimColor : '#e2e8f0';
  const bossCoreColor = usePack ? effectivePack.bossCoreColor : '#fef08a';
  const visorColor = !locked && usePack ? effectivePack.visorAccent : null;

  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      {shape === 'triangle' && (
        <>
          <polygon
            points="33,20 10,9 14,20 10,31"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {visorColor && <circle cx="24" cy="20" r="2.2" fill={visorColor} />}
        </>
      )}

      {shape === 'chevron' && (
        <>
          <polygon
            points="35,20 11,8 18,20 11,32"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {visorColor && <circle cx="26" cy="20" r="2" fill={visorColor} />}
        </>
      )}

      {shape === 'hazmat' && (
        <>
          <polygon
            points="34,20 22,7 9,12 9,28 22,33"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {!locked && (
            <>
              <circle cx="20" cy="20" r="4.8" fill={hazmatCoreFill} />
              <circle cx="20" cy="20" r="1.8" fill={visorColor ?? '#fef08a'} />
            </>
          )}
        </>
      )}

      {shape === 'hexagon' && (
        <>
          <polygon
            points="29,7 36,20 29,33 11,33 4,20 11,7"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {!locked && (
            <circle
              cx="20"
              cy="20"
              r="7"
              fill="none"
              stroke={armorRimColor}
              strokeWidth="1.8"
              strokeOpacity="0.88"
            />
          )}
          {visorColor && <circle cx="26" cy="20" r="2" fill={visorColor} />}
        </>
      )}

      {shape === 'shield' && (
        <>
          <polygon
            points="28,9 9,11 9,29 28,31"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M 27 8 A 14 14 0 0 1 27 32"
            fill="none"
            stroke={locked ? 'var(--sf-border-strong)' : shieldArcColor}
            strokeWidth="3.6"
            strokeLinecap="round"
          />
        </>
      )}

      {shape === 'medic' && (
        <>
          <circle
            cx="20"
            cy="20"
            r="13.5"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.2"
          />
          {!locked && (
            <path
              d="M 13 20 H 27 M 20 13 V 27"
              stroke={medicCrossColor}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          )}
        </>
      )}

      {shape === 'boss_juggernaut' && (
        <>
          <polygon
            points="14,4 26,4 36,14 36,26 26,36 14,36 4,26 4,14"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {!locked && (
            <>
              <circle
                cx="20"
                cy="20"
                r="9.5"
                fill="none"
                stroke={armorRimColor}
                strokeWidth="1.8"
              />
              <circle
                cx="20"
                cy="20"
                r="4.8"
                fill={bossCoreColor}
                stroke="#7f1d1d"
                strokeWidth="1.6"
              />
            </>
          )}
        </>
      )}

      {shape === 'boss_commander' && (
        <>
          <polygon
            points="36,20 26,15 25,5 17,12 7,9 11,20 7,31 17,28 25,35 26,25"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {!locked && (
            <circle
              cx="20"
              cy="20"
              r="4.8"
              fill={bossCoreColor}
              stroke="#881337"
              strokeWidth="1.6"
            />
          )}
        </>
      )}

      {shape === 'boss_walker' && (
        <>
          <polygon
            points="36,20 28,7 12,7 4,20 12,33 28,33"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {!locked && (
            <>
              <circle
                cx="20"
                cy="20"
                r="10"
                fill="none"
                stroke={armorRimColor}
                strokeWidth="1.8"
                strokeDasharray="4 2"
              />
              <circle
                cx="20"
                cy="20"
                r="4.5"
                fill={bossCoreColor}
                stroke="#14532d"
                strokeWidth="1.5"
              />
            </>
          )}
        </>
      )}

      {shape === 'jammer' && (
        <>
          <polygon
            points="20,5 35,20 20,35 5,20"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {!locked && (
            <>
              <circle cx="20" cy="20" r="8" fill="none" stroke={visorColor ?? '#e9d5ff'} strokeWidth="1.5" strokeDasharray="3 2" />
              <circle cx="20" cy="20" r="2.8" fill={visorColor ?? '#f3e8ff'} />
            </>
          )}
        </>
      )}

      {shape === 'burrower' && (
        <>
          <polygon
            points="35,20 24,10 8,13 8,27 24,30"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {!locked && (
            <path d="M18 12 L22 20 L18 28" fill="none" stroke="#fef3c7" strokeWidth="2" />
          )}
        </>
      )}

      {shape === 'carrier' && (
        <>
          <circle cx="20" cy="20" r="13.5" fill={fill} stroke={stroke} strokeWidth="2.2" />
          {!locked && (
            <>
              <circle cx="15" cy="16" r="3" fill="#fbcfe8" />
              <circle cx="25" cy="17" r="2.6" fill="#fbcfe8" />
              <circle cx="20" cy="25" r="3" fill="#fbcfe8" />
            </>
          )}
        </>
      )}

      {shape === 'leech' && (
        <>
          <path
            d="M35 20 C27 9 11 10 6 20 C11 30 27 31 35 20 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {!locked && (
            <circle cx="21" cy="20" r="4.5" fill="none" stroke="#cffafe" strokeWidth="1.8" />
          )}
        </>
      )}

      {shape === 'breacher' && (
        <>
          <polygon
            points="14,6 26,6 35,14 35,26 26,34 14,34 5,26 5,14"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {!locked && (
            <rect x="13" y="13" width="14" height="14" rx="2" fill="none" stroke="#fecdd3" strokeWidth="2" strokeDasharray="4 2" />
          )}
        </>
      )}

      {shape === 'mite' && (
        <polygon
          points="30,20 12,12 16,20 12,28"
          fill={fill}
          stroke={stroke}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};
