import React from 'react';
import { Lock } from 'lucide-react';
import { getAvatarDef } from '../config/account';
import { AvatarId } from '../config/types';

interface AvatarBadgeProps {
  avatarId: AvatarId;
  size?: number;
  locked?: boolean;
  className?: string;
}

/**
 * Pure SVG vector gamer picture emblem (zero external assets).
 * Renders cleanly at any size from compact header chips (28px) to Account hero cards (80px).
 */
export const AvatarBadge: React.FC<AvatarBadgeProps> = ({
  avatarId,
  size = 48,
  locked = false,
  className = '',
}) => {
  const def = getAvatarDef(avatarId);

  const renderGlyph = () => {
    const a = locked ? 'var(--sf-text-muted)' : def.accent;
    const s = locked ? 'var(--sf-text-dim)' : def.secondary;
    switch (avatarId) {
      case 'avatar_vanguard':
        return (
          <>
            <polygon points="32,12 46,24 41,48 23,48 18,24" fill={a} opacity="0.92" />
            <polygon points="32,20 39,28 32,42 25,28" fill={s} />
          </>
        );
      case 'avatar_shield':
      case 'avatar_hardcore':
        return (
          <>
            <path d="M32 12 L48 18 V32 C48 42 40 49 32 52 C24 49 16 42 16 32 V18 Z" fill={a} />
            <path d="M32 18 L42 22 V31 C42 38 37 43 32 45 C27 43 22 38 22 31 V22 Z" fill={def.bg} />
            <polygon points="32,24 35,31 41,31 36,35 38,41 32,37 26,41 28,35 23,31 29,31" fill={s} />
          </>
        );
      case 'avatar_crosshair':
        return (
          <>
            <circle cx="32" cy="32" r="15" fill="none" stroke={a} strokeWidth="4" />
            <line x1="32" y1="11" x2="32" y2="23" stroke={s} strokeWidth="3.5" strokeLinecap="round" />
            <line x1="32" y1="41" x2="32" y2="53" stroke={s} strokeWidth="3.5" strokeLinecap="round" />
            <line x1="11" y1="32" x2="23" y2="32" stroke={s} strokeWidth="3.5" strokeLinecap="round" />
            <line x1="41" y1="32" x2="53" y2="32" stroke={s} strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="32" cy="32" r="4" fill={a} />
          </>
        );
      case 'avatar_flame':
        return (
          <>
            <path d="M32 12 C42 22 48 31 44 43 C41 49 37 52 32 52 C27 52 23 49 20 43 C16 31 24 22 32 12 Z" fill={a} />
            <path d="M32 25 C37 31 40 36 38 43 C36 47 34 49 32 49 C30 49 28 47 26 43 C24 36 27 31 32 25 Z" fill={s} />
          </>
        );
      case 'avatar_bolt':
        return (
          <polygon points="36,11 19,35 31,35 28,53 45,29 33,29" fill={a} stroke={s} strokeWidth="2" strokeLinejoin="round" />
        );
      case 'avatar_anchor':
      case 'avatar_sector5':
        return (
          <>
            <circle cx="32" cy="18" r="5" fill="none" stroke={s} strokeWidth="3.5" />
            <line x1="32" y1="23" x2="32" y2="48" stroke={a} strokeWidth="4" strokeLinecap="round" />
            <line x1="21" y1="30" x2="43" y2="30" stroke={s} strokeWidth="3.5" strokeLinecap="round" />
            <path d="M16 38 C17 48 25 51 32 51 C39 51 47 48 48 38" fill="none" stroke={a} strokeWidth="4" strokeLinecap="round" />
          </>
        );
      case 'avatar_bio':
        return (
          <>
            <circle cx="32" cy="23" r="8" fill={a} />
            <circle cx="23" cy="39" r="8" fill={a} />
            <circle cx="41" cy="39" r="8" fill={a} />
            <circle cx="32" cy="33" r="6" fill={def.bg} />
            <circle cx="32" cy="33" r="2.8" fill={s} />
          </>
        );
      case 'avatar_radar':
        return (
          <>
            <circle cx="32" cy="32" r="18" fill="none" stroke={a} strokeWidth="2.8" opacity="0.5" />
            <circle cx="32" cy="32" r="11" fill="none" stroke={a} strokeWidth="2.8" opacity="0.8" />
            <path d="M32 32 L46 20" stroke={s} strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="32" cy="32" r="4" fill={s} />
            <circle cx="42" cy="24" r="3" fill={a} />
          </>
        );
      case 'avatar_mortar':
        return (
          <>
            <rect x="26" y="13" width="12" height="24" rx="6" fill={a} transform="rotate(-30 32 30)" />
            <ellipse cx="32" cy="46" rx="16" ry="5" fill={s} opacity="0.8" />
            <circle cx="22" cy="18" r="3" fill={s} />
          </>
        );
      case 'avatar_skull':
        return (
          <>
            <path d="M18 32 C18 20 24 14 32 14 C40 14 46 20 46 32 C46 39 42 42 39 44 V50 H25 V44 C22 42 18 39 18 32 Z" fill={a} />
            <circle cx="26" cy="31" r="4.5" fill={def.bg} />
            <circle cx="38" cy="31" r="4.5" fill={def.bg} />
            <polygon points="32,35 35,41 29,41" fill={def.bg} />
            <line x1="29" y1="46" x2="29" y2="50" stroke={def.bg} strokeWidth="2" />
            <line x1="35" y1="46" x2="35" y2="50" stroke={def.bg} strokeWidth="2" />
          </>
        );
      case 'avatar_sector1':
      case 'avatar_sector10':
        return (
          <>
            <polygon points="32,10 38,24 53,24 41,33 45,48 32,39 19,48 23,33 11,24 26,24" fill={a} />
            <polygon points="32,20 35,28 43,28 36,33 39,40 32,35 25,40 28,33 21,28 29,28" fill={s} />
          </>
        );
      case 'avatar_perfect':
        return (
          <>
            <circle cx="32" cy="32" r="17" fill="none" stroke={a} strokeWidth="3.5" />
            <polygon points="32,15 37,27 49,27 39,35 43,47 32,39 21,47 25,35 15,27 27,27" fill={s} />
          </>
        );
      case 'avatar_rank5':
      default:
        return (
          <>
            <polygon points="14,34 32,18 50,34 46,40 32,28 18,40" fill={a} />
            <polygon points="14,44 32,28 50,44 46,50 32,38 18,50" fill={s} />
          </>
        );
    }
  };

  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundColor: locked ? 'var(--sf-surface-3)' : def.bg,
        borderColor: locked ? 'var(--sf-border)' : def.accent,
      }}
      className={`relative rounded-xl border-2 flex items-center justify-center overflow-hidden shrink-0 ${className}`}
    >
      <svg
        viewBox="0 0 64 64"
        className={`w-full h-full ${locked ? 'opacity-35 grayscale' : ''}`}
        aria-hidden="true"
      >
        {renderGlyph()}
      </svg>
      {locked && (
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--sf-surface-2)]/70">
          <Lock className="w-4 h-4 text-[var(--sf-text-muted)]" />
        </div>
      )}
    </div>
  );
};
