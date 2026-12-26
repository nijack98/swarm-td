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
      tag: isMobile ? 'Mobile Touch Controls' : 'PC Controls & Keybinds',
      title: isMobile
        ? 'Touch Placement, 2-Tap Confirm & Clone'
        : 'Single-Click Deploy, Multi-Place & Rebindable Keys',
      body: isMobile
        ? 'Tap or drag any unlocked turret from the tray onto open terrain to preview and confirm placement. Use these touch gestures during battle:'
        : 'Hover to preview and click once to place or upgrade instantly. Customize any shortcut anytime inside Settings → Controls:',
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
      title: '2-Currency Economy & Upgrades',
      body: 'Earn Stars by clearing sector challenges to unlock new weapon platforms in the Armory. Harvest Biomass on every run (even defeats and generated maps) to invest in permanent global Skills and per-turret Biomass tracks with smooth Lv 10 soft-cap scaling.',
      quickLinks: [
        { label: 'View Synergies', target: { tab: 'synergies' } },
        ...linkIfUnlocked('radar'),
      ],
    },
    {
      id: 'terrain',
      badge: '03 · Terrain & LOS',
      tag: 'Water & Cover',
      title: 'Water Zones & Top-Down Cover',
      body: 'Tall cover blocks direct line-of-sight and creates dark blind zones behind walls — while indirect artillery arcs right over them. Blue water canals host amphibious and naval platforms without consuming precious land build space.',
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
      body: 'Every empty BP Trap Slot on the map is already a free ghost blueprint—no loadout slot needed. Tap any empty slot directly to build a solid Barricade Wall or specialize into an unlocked trap branch (unlock extra branches with Stars in the Armoury). Spike & Slime traps stay open and offer optional Lure upgrades:',
      highlights: BARRICADE_BRANCHES.map((branch) => ({
        title: `${branch.letter} · ${branch.name} (${branch.shortRole})`,
        detail: `${branch.opensLane ? 'Opens lane' : 'Keeps lane sealed'} · $${branch.chooseCost} — ${branch.baseTag}${branch.lureUpgrade ? ` · Optional ${branch.lureUpgrade.name} ($${branch.lureUpgrade.cost})` : ''}.`,
      })),
      quickLinks: barricadeBranchLinks,
    },
    {
      id: 'missions',
      badge: '05 · Missions & Maps',
      tag: `${LEVEL_DEFS.length} Sectors · Map Gen V2`,
      title: 'Biome → Level → Mode & Map Generator V2',
      body: `Deploy across ${LEVEL_DEFS.length} sectors inside ${playableBiomes} active biome (${BIOME_PACKS[0]?.name ?? 'Testing Grounds'}) with Small, Medium, and Large arenas. Later sectors tighten Trap Blueprint slot freedom to reward multi-lane crossfire.`,
      highlights: [
        {
          title: 'Bootcamp Tutorial (5 Guided Rounds)',
          detail: 'First-time unlosable training yard covering interface basics, turret placement, upgrades, cloning, and synergy combos. Can be skipped immediately or replayed anytime from Settings or the Manual.',
        },
        {
          title: 'Pre-Level Setup & 8-Slot Loadout',
          detail: 'Before Wave 1 starts, tap or click turrets in the compact 3-column Mini Armoury to toggle them into open slots (zero duplicates). Slots 1–4 start unlocked and Slots 5–8 unlock with Stars, with permanent Biomass upgrades synced straight from the Armoury.',
        },
        {
          title: '3-Stage Play Flow',
          detail: 'Pick a Biome pack, choose a Sector (with 1–10 quick-jump pills & size badges), then select Normal, Hardcore, or Endless.',
        },
        {
          title: 'Map Generator V2, Seed Sharing & Trap Blueprint Setup',
          detail: 'Build custom skirmish maps with 6 layout archetypes (Serpent, Split Fork, Pincer, Canal Crossing, Spiral Fortress, Open Arena), crisp 90°/45° paths with zero dead-end stubs, SF2 share codes, and a pre-Wave-1 Trap Blueprint Setup phase where you place ghost blueprints on any lane before activating.',
        },
      ],
      quickLinks: [{ label: 'Synergies Guide', target: { tab: 'synergies' } }],
    },
    {
      id: 'account',
      badge: '06 · Account & Cosmetics',
      tag: `${THEME_LIST.length} Themes · ${AVATAR_DEFS.length} Avatars`,
      title: 'Account Profile, XP & Visual Packs',
      body: 'Customize your look and identity outside active matches with zero gameplay stat bonuses. Themes and visual packs live inside the dedicated Cosmetics tab and cannot be switched mid-match.',
      highlights: [
        {
          title: `${THEME_LIST.length} Colour Themes (${lightThemes} Light)`,
          detail: '2 starter themes plus 1 unique colour theme unlocked by clearing each Sector (1–10).',
        },
        {
          title: 'Visual Packs',
          detail: `${TURRET_SPRITE_PACKS.length} Turret Sprite Packs, ${EFFECT_PACKS.length} Effect Packs (fire, burn, explosions, beams & muzzle flashes), and ${ENEMY_SPRITE_PACKS.length} Enemy Sprite Packs.`,
        },
        {
          title: 'Account, XP & Local-First Sync',
          detail: `Custom username + permanent #ID tag, ${defaultAvatars} default + ${unlockableAvatars} unlockable Gamer Pictures, 100% cosmetic XP bar & levels, and Local Profile Mode ready for Google & Apple / iCloud.`,
        },
      ],
      quickLinks: [],
    },
  ];
}
