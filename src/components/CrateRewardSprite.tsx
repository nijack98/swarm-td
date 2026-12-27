import React from 'react';
import { ShieldCheck, Sparkles, Star, Wrench } from 'lucide-react';
import {
  SUPPLY_CRATE_TIER_BY_ID,
  SupplyCrateRollResult,
  getBiomassSpriteTier,
} from '../config/supplyCrates';
import { TowerSpriteCanvas } from './TowerSpriteCanvas';

type BiomassTierNum = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/**
 * 10 distinct, cleanly layered SVG sprites escalating from a tiny micro-vial (T1)
 * to a massive glowing Bio-Reactor Core (T10). Strictly uses --sf-* theme variables.
 */
export const BiomassTierSprite: React.FC<{ tier: BiomassTierNum; size?: number }> = ({
  tier,
  size = 112,
}) => {
  const glow = 'var(--sf-bio-text)';
  const fillSoft = 'var(--sf-success-soft)';
  const border = 'var(--sf-success-border)';
  const shell = 'var(--sf-surface-3)';
  const shellDark = 'var(--sf-surface-2)';

  return (
    <svg
      data-testid={`biomass-sprite-tier-${tier}`}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={`Biomass Tier ${tier} Container`}
      className="drop-shadow-lg"
    >
      {/* Ambient base halo grows with tier */}
      <circle
        cx="50"
        cy="52"
        r={20 + tier * 2.2}
        fill={glow}
        opacity={0.08 + tier * 0.025}
      />

      {tier === 1 && (
        /* T1: Tiny micro-vial sample */
        <g>
          <rect x="44" y="24" width="12" height="8" rx="2" fill={shell} stroke={border} strokeWidth="2" />
          <rect x="42" y="32" width="16" height="38" rx="7" fill={shellDark} stroke={glow} strokeWidth="2" />
          <rect x="45" y="48" width="10" height="19" rx="4" fill={glow} opacity="0.88" />
          <circle cx="48" cy="43" r="2" fill={glow} opacity="0.7" />
        </g>
      )}

      {tier === 2 && (
        /* T2: Twin lab ampoules */
        <g>
          <rect x="30" y="34" width="15" height="38" rx="6" fill={shellDark} stroke={glow} strokeWidth="2" />
          <rect x="33" y="47" width="9" height="22" rx="3" fill={glow} opacity="0.86" />
          <rect x="33" y="26" width="9" height="8" rx="2" fill={shell} stroke={border} strokeWidth="2" />
          <rect x="55" y="30" width="15" height="42" rx="6" fill={shellDark} stroke={glow} strokeWidth="2" />
          <rect x="58" y="43" width="9" height="26" rx="3" fill={glow} opacity="0.92" />
          <rect x="58" y="22" width="9" height="8" rx="2" fill={shell} stroke={border} strokeWidth="2" />
          <rect x="26" y="70" width="48" height="7" rx="3" fill={shell} stroke={border} strokeWidth="2" />
        </g>
      )}

      {tier === 3 && (
        /* T3: Single field canister */
        <g>
          <rect x="32" y="20" width="36" height="10" rx="3" fill={shell} stroke={border} strokeWidth="2" />
          <rect x="34" y="30" width="32" height="46" rx="8" fill={shellDark} stroke={glow} strokeWidth="2.5" />
          <rect x="39" y="42" width="22" height="28" rx="4" fill={glow} opacity="0.85" />
          <line x1="34" y1="54" x2="66" y2="54" stroke={shell} strokeWidth="3" />
          <rect x="30" y="74" width="40" height="8" rx="3" fill={shell} stroke={border} strokeWidth="2" />
        </g>
      )}

      {tier === 4 && (
        /* T4: Pressurized twin-cell flask */
        <g>
          <path d="M36 22 H64 V30 L74 52 V74 A8 8 0 0 1 66 82 H34 A8 8 0 0 1 26 74 V52 L36 30 Z" fill={shellDark} stroke={glow} strokeWidth="2.5" />
          <rect x="31" y="54" width="16" height="22" rx="4" fill={glow} opacity="0.85" />
          <rect x="53" y="49" width="16" height="27" rx="4" fill={glow} opacity="0.92" />
          <rect x="42" y="16" width="16" height="8" rx="2" fill={shell} stroke={border} strokeWidth="2" />
          <circle cx="50" cy="40" r="4" fill={glow} opacity="0.7" />
        </g>
      )}

      {tier === 5 && (
        /* T5: Armored bio-pod */
        <g>
          <rect x="24" y="24" width="52" height="54" rx="12" fill={shell} stroke={border} strokeWidth="2.5" />
          <rect x="31" y="31" width="38" height="40" rx="8" fill={fillSoft} stroke={glow} strokeWidth="2" />
          <rect x="35" y="40" width="30" height="27" rx="5" fill={glow} opacity="0.88" />
          <path d="M24 44 H32 M68 44 H76 M24 58 H32 M68 58 H76" stroke={border} strokeWidth="3.5" strokeLinecap="round" />
          <rect x="40" y="16" width="20" height="8" rx="3" fill={shellDark} stroke={glow} strokeWidth="2" />
        </g>
      )}

      {tier === 6 && (
        /* T6: Tri-chamber bio-cluster */
        <g>
          <rect x="20" y="36" width="18" height="40" rx="7" fill={shellDark} stroke={glow} strokeWidth="2" />
          <rect x="24" y="46" width="10" height="25" rx="3" fill={glow} opacity="0.86" />
          <rect x="62" y="36" width="18" height="40" rx="7" fill={shellDark} stroke={glow} strokeWidth="2" />
          <rect x="66" y="46" width="10" height="25" rx="3" fill={glow} opacity="0.86" />
          <rect x="38" y="22" width="24" height="56" rx="9" fill={shell} stroke={glow} strokeWidth="2.5" />
          <rect x="43" y="34" width="14" height="38" rx="5" fill={glow} opacity="0.94" />
          <rect x="16" y="74" width="68" height="8" rx="3" fill={shell} stroke={border} strokeWidth="2" />
        </g>
      )}

      {tier === 7 && (
        /* T7: Cryo-jacketed bio-drum */
        <g>
          <ellipse cx="50" cy="24" rx="28" ry="9" fill={shell} stroke={glow} strokeWidth="2.5" />
          <rect x="22" y="24" width="56" height="52" fill={shellDark} stroke={border} strokeWidth="2.5" />
          <ellipse cx="50" cy="76" rx="28" ry="9" fill={shell} stroke={border} strokeWidth="2.5" />
          <rect x="28" y="35" width="44" height="30" rx="6" fill={fillSoft} stroke={glow} strokeWidth="2" />
          <rect x="32" y="40" width="36" height="21" rx="4" fill={glow} opacity="0.92" />
          <path d="M50 35 V65" stroke={shell} strokeWidth="3" />
          <circle cx="50" cy="50" r="6" fill="var(--sf-text)" opacity="0.7" />
        </g>
      )}

      {tier === 8 && (
        /* T8: Heavy octagonal bio-vault */
        <g>
          <polygon points="34,14 66,14 84,32 84,68 66,86 34,86 16,68 16,32" fill={shell} stroke={border} strokeWidth="3" />
          <polygon points="38,22 62,22 76,36 76,64 62,78 38,78 24,64 24,36" fill={fillSoft} stroke={glow} strokeWidth="2.5" />
          <circle cx="50" cy="50" r="18" fill={glow} opacity="0.88" />
          <circle cx="50" cy="50" r="8" fill="var(--sf-text)" opacity="0.78" />
          <line x1="50" y1="14" x2="50" y2="30" stroke={glow} strokeWidth="3" />
          <line x1="50" y1="70" x2="50" y2="86" stroke={glow} strokeWidth="3" />
        </g>
      )}

      {tier === 9 && (
        /* T9: Overcharged bio-conduit cell */
        <g>
          <polygon points="50,10 82,28 82,72 50,90 18,72 18,28" fill={shell} stroke={glow} strokeWidth="3" />
          <polygon points="50,20 73,33 73,67 50,80 27,67 27,33" fill={shellDark} stroke={border} strokeWidth="2" />
          <circle cx="50" cy="50" r="22" fill="none" stroke={glow} strokeWidth="3" strokeDasharray="8 5" />
          <circle cx="50" cy="50" r="15" fill={glow} opacity="0.92" />
          <circle cx="50" cy="50" r="6" fill="var(--sf-text)" />
          <circle cx="50" cy="18" r="4" fill={glow} />
          <circle cx="50" cy="82" r="4" fill={glow} />
        </g>
      )}

      {tier === 10 && (
        /* T10: Massive glowing Bio-Reactor Core */
        <g>
          <circle cx="50" cy="50" r="42" fill="none" stroke={glow} strokeWidth="2" strokeDasharray="6 6" opacity="0.75" />
          <circle cx="50" cy="50" r="34" fill={shell} stroke={glow} strokeWidth="3.5" />
          <circle cx="50" cy="50" r="26" fill={fillSoft} stroke={border} strokeWidth="2" />
          <path d="M50 14 L56 30 L44 30 Z M50 86 L56 70 L44 70 Z M14 50 L30 44 L30 56 Z M86 50 L70 44 L70 56 Z" fill={glow} />
          <circle cx="50" cy="50" r="18" fill={glow} opacity="0.96" />
          <circle cx="50" cy="50" r="9" fill="var(--sf-text)" />
        </g>
      )}
    </svg>
  );
};

/** Distinct tactical XP badge sprite representing Account Level XP Drops. */
export const XpDropSprite: React.FC<{ tierCssVar: string; size?: number }> = ({
  tierCssVar,
  size = 112,
}) => (
  <svg
    data-testid="xp-drop-sprite"
    width={size}
    height={size}
    viewBox="0 0 100 100"
    role="img"
    aria-label="Account XP Drop Badge"
    className="drop-shadow-lg"
  >
    <circle cx="50" cy="50" r="40" fill={tierCssVar} opacity="0.16" />
    <polygon
      points="50,10 86,28 80,72 50,92 20,72 14,28"
      fill="var(--sf-surface-2)"
      stroke={tierCssVar}
      strokeWidth="3.5"
    />
    <polygon
      points="50,19 76,33 72,66 50,82 28,66 24,33"
      fill="var(--sf-accent-soft)"
      stroke="var(--sf-accent-border)"
      strokeWidth="2"
    />
    <path
      d="M34 45 L50 32 L66 45 M36 58 L50 47 L64 58"
      fill="none"
      stroke="var(--sf-accent-text)"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <text
      x="50"
      y="74"
      textAnchor="middle"
      fill="var(--sf-text)"
      fontSize="13"
      fontWeight="900"
      letterSpacing="1.5"
    >
      XP
    </text>
  </svg>
);

interface CrateRewardSpriteProps {
  result: SupplyCrateRollResult;
  showAsBiomassSalvage?: boolean;
  size?: number;
}

export const CrateRewardSprite: React.FC<CrateRewardSpriteProps> = ({
  result,
  showAsBiomassSalvage = false,
  size = 116,
}) => {
  const tierDef = SUPPLY_CRATE_TIER_BY_ID[result.tierId];

  if (showAsBiomassSalvage || result.rewardKind === 'biomass') {
    const bioTier = getBiomassSpriteTier(result.totalBiomassAwarded);
    return <BiomassTierSprite tier={bioTier} size={size} />;
  }

  if (result.rewardKind === 'blueprint') {
    const towerId = result.unlockedTowerId ?? result.rewardId;
    return (
      <div
        data-testid="blueprint-turret-sprite"
        style={{
          borderColor: tierDef.cssBorderVar,
          backgroundColor: tierDef.cssSoftVar,
          boxShadow: `0 0 28px color-mix(in srgb, ${tierDef.cssVar} 55%, transparent)`,
        }}
        className="w-[126px] h-[126px] rounded-full border-2 flex items-center justify-center backdrop-blur-[2px]"
      >
        <TowerSpriteCanvas towerId={towerId} tier={1} size={94} />
      </div>
    );
  }

  if (result.rewardKind === 'xp') {
    return <XpDropSprite tierCssVar={tierDef.cssVar} size={size} />;
  }

  if (result.rewardKind === 'relic') {
    return (
      <div
        data-testid="relic-medallion-sprite"
        style={{
          borderColor: tierDef.cssBorderVar,
          backgroundColor: tierDef.cssSoftVar,
          color: tierDef.cssVar,
          boxShadow: `0 0 28px color-mix(in srgb, ${tierDef.cssVar} 55%, transparent)`,
        }}
        className="w-[116px] h-[116px] rounded-3xl border-2 rotate-3 flex items-center justify-center"
      >
        <ShieldCheck className="w-16 h-16 drop-shadow-md" />
      </div>
    );
  }

  if (result.rewardKind === 'trap_voucher') {
    return (
      <div
        style={{
          borderColor: tierDef.cssBorderVar,
          backgroundColor: tierDef.cssSoftVar,
          color: tierDef.cssVar,
          boxShadow: `0 0 28px color-mix(in srgb, ${tierDef.cssVar} 55%, transparent)`,
        }}
        className="w-[112px] h-[112px] rounded-2xl border-2 flex items-center justify-center"
      >
        <Wrench className="w-14 h-14 drop-shadow-md" />
      </div>
    );
  }

  return (
    <div
      style={{
        borderColor: tierDef.cssBorderVar,
        backgroundColor: tierDef.cssSoftVar,
        color: tierDef.cssVar,
        boxShadow: `0 0 28px color-mix(in srgb, ${tierDef.cssVar} 55%, transparent)`,
      }}
      className="w-[112px] h-[112px] rounded-full border-2 flex items-center justify-center"
    >
      {result.tierId === 't5' ? (
        <Star className="w-14 h-14 drop-shadow-md" />
      ) : (
        <Sparkles className="w-14 h-14 drop-shadow-md" />
      )}
    </div>
  );
};
