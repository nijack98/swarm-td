import { AVATAR_DEFS } from './account';
import { BARRICADE_BRANCHES } from './barricades';
import { EFFECT_PACKS, ENEMY_SPRITE_PACKS, TURRET_SPRITE_PACKS } from './cosmetics';
import {
  DEFAULT_PC_KEYBINDS,
  MOBILE_CONTROL_BINDINGS,
  PcKeybindMap,
  buildPcControlBindings,
} from './hotkeys';
import { BIOME_PACKS, LEVEL_DEFS } from './levels';
import { THEME_LIST } from './themes';
import { TOWER_BY_ID } from './towers';
import { BarricadeBranchId } from './types';

export type ManualSubTab = 'guide' | 'turrets' | 'synergies' | 'roster';

export interface ManualJumpTarget {
  tab: ManualSubTab;
  itemId?: string;
  branchId?: BarricadeBranchId;
  returnToArmory?: boolean;
}

export interface ManualQuickLink {
  label: string;
  target: ManualJumpTarget;
}

export interface ManualGuideCardMeta {
  id: 'placement' | 'economy' | 'terrain' | 'barricades' | 'missions' | 'account';
  badge: string;
  tag: string;
  title: string;
  body: string;
  highlights?: { title: string; detail: string }[];
  quickLinks: ManualQuickLink[];
}

/**
 * Dynamic, data-driven Basics guide builder (`v0.11.12-alpha`).
 * Pulls counts, device-specific controls, feature names, barricade branch details, themes, packs,
 * and unlocked turret quick-links straight from central config files so the Manual never goes stale.
 *
 * Strictly unlock-aware: locked turret names never appear in quick-links or copy.
 * Strictly device-aware: PC mode shows only PC controls, Mobile mode shows only touch controls.
 */
export function buildDynamicManualGuideSections(
  unlockedTowers: readonly string[],
  adminMode = false,
  deviceMode: 'pc' | 'mobile' = 'pc',
  pcKeybinds: PcKeybindMap = DEFAULT_PC_KEYBINDS
): ManualGuideCardMeta[] {
  const unlockedSet = new Set<string>(unlockedTowers);
  const canLinkTower = (towerId: string) =>
    Boolean(TOWER_BY_ID[towerId] && (adminMode || unlockedSet.has(towerId)));

  const linkIfUnlocked = (towerId: string, label?: string): ManualQuickLink[] => {
    if (!canLinkTower(towerId)) return [];
    const def = TOWER_BY_ID[towerId];
    return [
      {
        label: label ?? def.name,
        target: { tab: 'turrets', itemId: towerId },
      },
    ];
  };

  const playableBiomes = BIOME_PACKS.filter((b) => b.playable).length;
  const lightThemes = THEME_LIST.filter((t) => t.isLight).length;
  const defaultAvatars = AVATAR_DEFS.filter((a) => a.unlockType === 'default').length;
  const unlockableAvatars = AVATAR_DEFS.length - defaultAvatars;

  const barricadeBranchLinks: ManualQuickLink[] = BARRICADE_BRANCHES.map((branch) => ({
    label: `${branch.letter}: ${branch.name}`,
    target: { tab: 'turrets', itemId: 'barricade', branchId: branch.id },
  }));

  const isMobile = deviceMode === 'mobile';
  const controlHighlights = isMobile
    ? MOBILE_CONTROL_BINDINGS.map((binding) => ({
        title: `[${binding.gestureLabel}] · ${binding.actionTitle}`,
        detail: binding.description,
      }))
    : buildPcControlBindings(pcKeybinds).map((binding) => ({
        title: `[${binding.keysLabel}] · ${binding.actionTitle}`,
        detail: binding.description,
      }));

  return [
    {
      id: 'placement',
      badge: '01 · Deployment & Controls',
      tag: isMobile ? 'Touch Controls' : 'PC Controls',
      title: isMobile
        ? 'Tap to Place, Confirm & Clone'
        : 'Click to Place, Multi-Place & Aim',
      body: isMobile
        ? 'Tap any turret in the tray, place on open ground, and confirm.'
        : 'Preview on hover, click to deploy, or hold Shift for rapid clones.',
      highlights: controlHighlights,
      quickLinks: [
        ...linkIfUnlocked('vulcan'),
        ...linkIfUnlocked('railgun'),
        ...linkIfUnlocked('mortar'),
      ],
    },
    {
      id: 'economy',
      badge: '02 · Progression',
      tag: 'Stars & Biomass',
      title: 'Two Currencies, Zero Paywalls',
      body: 'Stars unlock gear; Biomass funds Skills, turret upgrades, and 5-tier Black Market Supply Crates.',
      quickLinks: [
        { label: 'View Synergies', target: { tab: 'synergies' } },
        ...linkIfUnlocked('radar'),
      ],
    },
    {
      id: 'terrain',
      badge: '03 · Terrain & LOS',
      tag: 'Water & Cover',
      title: 'Cover Blocks Sight, Water Hosts Fleet',
      body: 'Tall cover casts blind zones behind walls; mortar arcs clear right over.',
      quickLinks: [
        ...linkIfUnlocked('gunboat'),
        ...linkIfUnlocked('mortar'),
      ],
    },
    {
      id: 'barricades',
      badge: '04 · Trap Slots',
      tag: `${BARRICADE_BRANCHES.length} Invincible Branches`,
      title: 'Direct-Tap Trap Slots',
      body: 'Tap any empty BP lane slot directly—no loadout slot needed.',
      highlights: BARRICADE_BRANCHES.map((branch) => ({
        title: `${branch.letter} · ${branch.name} (${branch.shortRole})`,
        detail: `${branch.opensLane ? 'Opens lane' : 'Seals lane'} · $${branch.chooseCost} — ${branch.baseTag}${branch.lureUpgrade ? ` · ${branch.lureUpgrade.name} ($${branch.lureUpgrade.cost})` : ''}`,
      })),
      quickLinks: barricadeBranchLinks,
    },
    {
      id: 'missions',
      badge: '05 · Missions & Maps',
      tag: `${LEVEL_DEFS.length} Sectors · Map Gen V2`,
      title: '10 Sectors & Seeded Map Generator',
      body: `Clear ${LEVEL_DEFS.length} ${BIOME_PACKS[0]?.name ?? 'Testing Grounds'} sectors (${playableBiomes} active biome) to unlock custom SF2 maps.`,
      highlights: [
        {
          title: 'Bootcamp (5 Guided Rounds)',
          detail: 'Unlosable training yard — skip or replay anytime.',
        },
        {
          title: '8-Slot Loadout',
          detail: 'Slots 1–4 free; 5–8 unlock with Stars before Wave 1.',
        },
        {
          title: '3-Stage Play Flow',
          detail: 'Biome → Sector (1–10) → Normal, Hardcore, or Endless.',
        },
        {
          title: 'Map Generator V2',
          detail: '6 archetypes, zero dead-ends, SF2 seed codes & Trap Blueprint Setup.',
        },
      ],
      quickLinks: [{ label: 'Synergies Guide', target: { tab: 'synergies' } }],
    },
    {
      id: 'account',
      badge: '06 · Account & Cosmetics',
      tag: `${THEME_LIST.length} Themes · ${AVATAR_DEFS.length} Avatars`,
      title: 'Looks & Profile (Zero Combat Bonus)',
      body: `${THEME_LIST.length} themes (${lightThemes} light), ${TURRET_SPRITE_PACKS.length} turret / ${EFFECT_PACKS.length} FX / ${ENEMY_SPRITE_PACKS.length} enemy packs & ${defaultAvatars}+${unlockableAvatars} avatars.`,
      quickLinks: [],
    },
  ];
}
