import React from 'react';
import { TowerArchetype } from '../config/types';

interface TowerGlyphProps {
  archetype: TowerArchetype;
  className?: string;
}

/**
 * Code-authored SVG turret silhouettes matched 1-to-1 with Canvas2D turret art.
 */
export const TowerGlyph: React.FC<TowerGlyphProps> = ({
  archetype,
  className = 'w-6 h-6',
}) => {
  switch (archetype) {
    case 'kinetic':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="11" y="5" width="11" height="3.5" rx="1" fill="#94a3b8" stroke="#090d12" strokeWidth="1" />
          <rect x="11" y="15.5" width="11" height="3.5" rx="1" fill="#94a3b8" stroke="#090d12" strokeWidth="1" />
          <rect x="3" y="5" width="11" height="14" rx="2.5" fill="#f59e0b" stroke="#090d12" strokeWidth="1.4" />
          <rect x="5" y="7" width="4" height="10" rx="1" fill="#fde68a" opacity="0.65" />
        </svg>
      );
    case 'flamethrower':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="8" cy="7" r="4" fill="#ea580c" stroke="#090d12" strokeWidth="1.2" />
          <circle cx="8" cy="17" r="4" fill="#ea580c" stroke="#090d12" strokeWidth="1.2" />
          <path d="M11 8h9l2 4-2 4h-9z" fill="#fb923c" stroke="#090d12" strokeWidth="1.2" />
          <rect x="6" y="8.5" width="7" height="7" rx="1.5" fill="#fed7aa" />
        </svg>
      );
    case 'cryo':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <polygon
            points="12,2 20,7 20,17 12,22 4,17 4,7"
            fill="#0ea5e9"
            stroke="#090d12"
            strokeWidth="1.5"
          />
          <polygon points="12,6 16.5,9 16.5,15 12,18 7.5,15 7.5,9" fill="#38bdf8" />
          <circle cx="12" cy="12" r="3" fill="#e0f2fe" />
        </svg>
      );
    case 'railgun':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="10" y="6" width="12.5" height="3" rx="0.8" fill="#c7d2fe" stroke="#090d12" strokeWidth="1" />
          <rect x="10" y="15" width="12.5" height="3" rx="0.8" fill="#c7d2fe" stroke="#090d12" strokeWidth="1" />
          <rect x="10" y="10.5" width="10" height="3" fill="#818cf8" />
          <rect x="2.5" y="6" width="10" height="12" rx="2" fill="#4338ca" stroke="#818cf8" strokeWidth="1.4" />
        </svg>
      );
    case 'gunboat':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M21 12L14 5.5L4 6.5L2.5 12L4 17.5L14 18.5Z"
            fill="#0e7490"
            stroke="#67e8f9"
            strokeWidth="1.3"
          />
          <rect x="11" y="7.8" width="10" height="2.6" rx="0.8" fill="#cffafe" stroke="#090d12" strokeWidth="0.8" />
          <rect x="11" y="13.6" width="10" height="2.6" rx="0.8" fill="#cffafe" stroke="#090d12" strokeWidth="0.8" />
          <circle cx="9.5" cy="12" r="3.8" fill="#06b6d4" stroke="#090d12" strokeWidth="1" />
        </svg>
      );
    case 'mortar':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="10" cy="12" r="7.5" fill="#166534" stroke="#4ade80" strokeWidth="1.4" />
          <rect x="10" y="7.5" width="11" height="9" rx="2" fill="#22c55e" stroke="#090d12" strokeWidth="1.2" />
          <circle cx="18.5" cy="12" r="2.6" fill="#052e16" />
        </svg>
      );
    case 'tesla':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="4.5" fill="#2563eb" stroke="#bfdbfe" strokeWidth="1.2" />
          <path d="M13.5 5.5L9.5 12h3.5l-2.5 6.5L15 11.5h-3.5z" fill="#f8fafc" />
        </svg>
      );
    case 'acid':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="9.5" cy="12" r="6.5" fill="#365314" stroke="#84cc16" strokeWidth="1.4" />
          <rect x="10" y="9" width="10.5" height="6" rx="2" fill="#84cc16" stroke="#090d12" strokeWidth="1.2" />
          <circle cx="7.5" cy="9.5" r="2.2" fill="#d9f99d" />
          <circle cx="7.5" cy="14.5" r="2.2" fill="#a3e635" />
        </svg>
      );
    case 'radar':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="#134e4a" stroke="#14b8a6" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="4.8" fill="none" stroke="#5eead4" strokeWidth="1.3" strokeDasharray="3 2" />
          <path d="M12 12l5.5-5.5" stroke="#99f6e4" strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.2" fill="#ccfbf1" />
        </svg>
      );
    case 'flak':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="11" y="5.5" width="11" height="3.2" rx="0.9" fill="#fda4af" stroke="#090d12" strokeWidth="1" />
          <rect x="11" y="10.4" width="12" height="3.2" rx="0.9" fill="#f43f5e" stroke="#090d12" strokeWidth="1" />
          <rect x="11" y="15.3" width="11" height="3.2" rx="0.9" fill="#fda4af" stroke="#090d12" strokeWidth="1" />
          <rect x="3" y="5.5" width="10" height="13" rx="2.5" fill="#be123c" stroke="#090d12" strokeWidth="1.4" />
        </svg>
      );
    case 'marksman':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="10" y="10.2" width="12.5" height="3.6" rx="1" fill="#fde68a" stroke="#090d12" strokeWidth="1" />
          <rect x="2.5" y="7" width="10" height="10" rx="2.5" fill="#a16207" stroke="#eab308" strokeWidth="1.4" />
          <circle cx="8" cy="12" r="2.2" fill="#fef08a" />
        </svg>
      );
    case 'helios':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <polygon points="12,3 20,12 12,21 4,12" fill="#9a3412" stroke="#fb923c" strokeWidth="1.5" />
          <rect x="11" y="9.5" width="10.5" height="5" rx="1.5" fill="#fed7aa" stroke="#090d12" strokeWidth="1" />
          <circle cx="11" cy="12" r="3" fill="#ffedd5" />
        </svg>
      );
    case 'ripper':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8" fill="#334155" stroke="#cbd5e1" strokeWidth="1.6" strokeDasharray="3 2" />
          <circle cx="12" cy="12" r="4" fill="#f8fafc" stroke="#090d12" strokeWidth="1.2" />
        </svg>
      );
    case 'torpedo_barge':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M21 12L15 5H3.5L2 12L3.5 19H15Z" fill="#0369a1" stroke="#7dd3fc" strokeWidth="1.4" />
          <rect x="10" y="7.5" width="10" height="3.2" rx="1" fill="#bae6fd" stroke="#090d12" strokeWidth="0.9" />
          <rect x="10" y="13.3" width="10" height="3.2" rx="1" fill="#bae6fd" stroke="#090d12" strokeWidth="0.9" />
        </svg>
      );
    case 'thumper':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="#78350f" stroke="#d97706" strokeWidth="1.6" />
          <rect x="8.5" y="8.5" width="7" height="7" rx="1.5" fill="#fbbf24" stroke="#090d12" strokeWidth="1.2" />
          <circle cx="12" cy="12" r="2.2" fill="#fef3c7" />
        </svg>
      );
    case 'emp':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="#4c1d95" stroke="#a855f7" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="5" fill="none" stroke="#e9d5ff" strokeWidth="1.4" strokeDasharray="3 2" />
          <circle cx="12" cy="12" r="2.4" fill="#f3e8ff" />
        </svg>
      );
    case 'barricade':
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="2" y="5" width="20" height="14" rx="2.5" fill="#292211" stroke="#eab308" strokeWidth="1.8" />
          <path d="M6 6l4 12M12 6l4 12" stroke="#eab308" strokeWidth="2.5" />
          <rect x="4" y="10.5" width="16" height="3" fill="#ef4444" />
        </svg>
      );
  }
};

export const StarGlyph: React.FC<{
  filled: boolean;
  hardcore?: boolean;
  endless?: boolean;
  className?: string;
}> = ({ filled, hardcore = false, endless = false, className = 'w-4 h-4' }) => {
  const fillColor = filled
    ? endless
      ? '#a855f7'
      : hardcore
        ? '#ef4444'
        : '#f59e0b'
    : 'var(--sf-surface-3)';
  const strokeColor = filled
    ? endless
      ? '#e9d5ff'
      : hardcore
        ? '#fca5a5'
        : '#fde68a'
    : 'var(--sf-border-strong)';
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <polygon
        points="10,1.6 12.6,6.9 18.4,7.7 14.2,11.8 15.2,17.6 10,14.8 4.8,17.6 5.8,11.8 1.6,7.7 7.4,6.9"
        fill={fillColor}
        stroke={strokeColor}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const SwarmfrontEmblem: React.FC<{ className?: string }> = ({
  className = 'w-[210px] sm:w-[270px] h-auto',
}) => (
  <svg
    viewBox="0 0 368 62"
    className={className}
    role="img"
    aria-label="SWARMFRONT"
  >
    {/* Tactical hexagonal crest */}
    <polygon
      points="24,6 44,17 44,41 24,52 4,41 4,17"
      fill="var(--sf-surface-2)"
      stroke="var(--sf-accent)"
      strokeWidth="2.4"
    />
    <polygon points="24,14 36,21 36,37 24,44 12,37 12,21" fill="var(--sf-surface-3)" />
    <polygon points="29,29 18,22 21,29 18,36" fill="var(--sf-danger-text)" />
    <line x1="24" y1="6" x2="24" y2="14" stroke="var(--sf-accent)" strokeWidth="2" />
    <line x1="24" y1="44" x2="24" y2="52" stroke="var(--sf-accent)" strokeWidth="2" />
    {/* Wordmark */}
    <text
      x="58"
      y="39"
      fill="var(--sf-text)"
      fontFamily="Barlow Condensed, sans-serif"
      fontWeight="800"
      fontSize="38"
      letterSpacing="2.5"
    >
      SWARMFRONT
    </text>
    <rect x="58" y="47" width="84" height="3" fill="var(--sf-accent)" />
    <rect x="148" y="47" width="22" height="3" fill="var(--sf-danger-text)" />
  </svg>
);
