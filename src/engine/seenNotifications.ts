import {
  AVATAR_DEFS,
  getAccountLevelInfo,
  getUnlockedAvatars,
} from '../config/account';
import { CURRENT_VERSION } from '../config/changelog';
import {
  EFFECT_PACKS,
  ENEMY_SPRITE_PACKS,
  TURRET_SPRITE_PACKS,
} from '../config/cosmetics';
import { ENEMY_BY_ID } from '../config/enemies';
import { LEVEL_DEFS } from '../config/levels';
import { buildDynamicManualGuideSections } from '../config/manualData';
import { DEFAULT_UNLOCKED_THEMES } from '../config/themes';
import { DEFAULT_UNLOCKED_TOWERS, TOWER_DEFS } from '../config/towers';
import {
  MenuNotificationBucketId,
  MenuNotificationTabId,
  SaveData,
  SeenMenuNotifications,
} from '../config/types';
import {
  getAvailableBiomass,
  getAvailableStars,
  getTotalBiomassSpent,
  getUnlockedThemes,
  isEndlessUnlocked,
  isHardcoreUnlocked,
  isLevelUnlocked,
  isTutorialCompleted,
} from './progression';
import { getUnlockedSynergies } from './synergies';

export const MENU_NOTIFICATION_TABS: readonly MenuNotificationTabId[] = [
  'play',
  'armory',
  'cosmetics',
  'manual',
  'account',
] as const;

export const MENU_NOTIFICATION_BUCKETS: readonly MenuNotificationBucketId[] = [
  'play',
  'armory',
  'cosmetics',
  'manual',
  'account',
  'changelog',
] as const;

export interface MenuNotificationItem {
  bucketId: MenuNotificationBucketId;
  itemId: string;
  /** Optional sub-tab / section group inside the parent tab (e.g. 'towers', 'themes', 'synergies'). */
  subGroup?: string;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/**
 * Baseline starter items pre-seeded as seen on a brand-new save so new players
 * start with zero false-positive notification dots until they actually unlock
 * new sectors/modes/turrets/themes/synergies/avatars, discover enemies, level up,
 * or load a newer game version/patch.
 */
export function createBaselineSeenNotifications(
  currentVersion: string = CURRENT_VERSION
): Record<MenuNotificationBucketId, string[]> {
  const starterGuideIds = buildDynamicManualGuideSections(
    DEFAULT_UNLOCKED_TOWERS,
    false
  ).map((g) => `guide:${g.id}`);

  const starterSynergies = getUnlockedSynergies(
    [...DEFAULT_UNLOCKED_TOWERS],
    false
  ).map((syn) => `synergy:${syn.id}`);

  const defaultAvatars = AVATAR_DEFS.filter(
    (a) => a.unlockType === 'default'
  ).map((a) => `avatar:${a.id}`);

  return {
    play: ['sector:lvl_1', 'mode:lvl_1:normal'],
    armory: DEFAULT_UNLOCKED_TOWERS.map((id) => `tower:${id}`),
    cosmetics: [
      ...DEFAULT_UNLOCKED_THEMES.map((id) => `theme:${id}`),
      ...TURRET_SPRITE_PACKS.map((p) => `turret_pack:${p.id}`),
      ...EFFECT_PACKS.map((p) => `effect_pack:${p.id}`),
      ...ENEMY_SPRITE_PACKS.map((p) => `enemy_pack:${p.id}`),
      ...defaultAvatars,
    ],
    manual: [
      ...starterGuideIds,
      ...DEFAULT_UNLOCKED_TOWERS.map((id) => `turret:${id}`),
      ...starterSynergies,
    ],
    account: [...defaultAvatars],
    changelog: [`version:${currentVersion}`],
  };
}

/**
 * Safe migration sanitizer for `SaveData.seenMenuNotifications`.
 * - If missing or malformed on legacy saves, seeds baseline starter items (leaving
 *   any earned unlocks, discovered enemies, and current patch notes unseen so dots
 *   surface naturally without crashing).
 * - Preserves all valid string item IDs per bucket.
 */
export function sanitizeSeenMenuNotifications(
  raw: unknown,
  seedVersionForNewField?: string
): SeenMenuNotifications {
  if (!isPlainObject(raw)) {
    const baseline = createBaselineSeenNotifications(
      seedVersionForNewField ?? CURRENT_VERSION
    );
    // For legacy pre-v0.11.9 saves without a seen map, leave changelog empty if no seedVersion passed
    if (seedVersionForNewField === undefined) {
      baseline.changelog = [];
    }
    return baseline;
  }

  const out: SeenMenuNotifications = {};
  for (const bucket of MENU_NOTIFICATION_BUCKETS) {
    const arr = raw[bucket];
    if (Array.isArray(arr)) {
      const unique: string[] = [];
      const seen = new Set<string>();
      for (const entry of arr) {
        if (typeof entry === 'string' && entry.length > 0 && !seen.has(entry)) {
          seen.add(entry);
          unique.push(entry);
        }
      }
      out[bucket] = unique;
    } else {
      out[bucket] = [];
    }
  }
  return out;
}

/**
 * Dynamically collects every currently-active notification-worthy item across all
 * Main Menu tabs and the Update Log header from the central data definitions + save state.
 * Any future turret, sector, mode, theme, cosmetic pack, guide card, synergy, enemy,
 * avatar, rank, or version bump automatically surfaces here with zero manual UI lists.
 */
export function collectActiveMenuNotifications(
  save: SaveData,
  currentVersion: string = CURRENT_VERSION
): Record<MenuNotificationBucketId, MenuNotificationItem[]> {
  const play: MenuNotificationItem[] = [];
  if (isTutorialCompleted(save)) {
    play.push({
      bucketId: 'play',
      itemId: 'biome:testing_grounds',
      subGroup: 'biome',
    });
  }
  for (const lvl of LEVEL_DEFS) {
    if (isLevelUnlocked(save, lvl.index)) {
      play.push({
        bucketId: 'play',
        itemId: `sector:${lvl.id}`,
        subGroup: 'level',
      });
      play.push({
        bucketId: 'play',
        itemId: `mode:${lvl.id}:normal`,
        subGroup: 'mode',
      });
      if (isHardcoreUnlocked(save, lvl.id)) {
        play.push({
          bucketId: 'play',
          itemId: `mode:${lvl.id}:hardcore`,
          subGroup: 'mode',
        });
      }
      if (isEndlessUnlocked(save, lvl.id)) {
        play.push({
          bucketId: 'play',
          itemId: `mode:${lvl.id}:endless`,
          subGroup: 'mode',
        });
      }
    }
  }

  const armory: MenuNotificationItem[] = [];
  const availableStars = getAvailableStars(save);
  const unlockedTowerSet = new Set(save.unlockedTowers);
  for (const tower of TOWER_DEFS) {
    if (unlockedTowerSet.has(tower.id)) {
      armory.push({
        bucketId: 'armory',
        itemId: `tower:${tower.id}`,
        subGroup: 'towers',
      });
    } else if (availableStars >= tower.starUnlockCost) {
      armory.push({
        bucketId: 'armory',
        itemId: `unlock_ready:${tower.id}`,
        subGroup: 'towers',
      });
    }
  }
  if (getAvailableBiomass(save) > 0 || getTotalBiomassSpent(save) > 0) {
    armory.push({
      bucketId: 'armory',
      itemId: 'skill_unlock:first_biomass',
      subGroup: 'skills',
    });
  }

  const cosmetics: MenuNotificationItem[] = [];
  for (const themeId of getUnlockedThemes(save)) {
    cosmetics.push({
      bucketId: 'cosmetics',
      itemId: `theme:${themeId}`,
      subGroup: 'themes',
    });
  }
  for (const pack of TURRET_SPRITE_PACKS) {
    cosmetics.push({
      bucketId: 'cosmetics',
      itemId: `turret_pack:${pack.id}`,
      subGroup: 'turrets',
    });
  }
  for (const pack of EFFECT_PACKS) {
    cosmetics.push({
      bucketId: 'cosmetics',
      itemId: `effect_pack:${pack.id}`,
      subGroup: 'effects',
    });
  }
  for (const pack of ENEMY_SPRITE_PACKS) {
    cosmetics.push({
      bucketId: 'cosmetics',
      itemId: `enemy_pack:${pack.id}`,
      subGroup: 'enemies',
    });
  }
  const unlockedAvatars = getUnlockedAvatars(save);
  for (const avatarId of unlockedAvatars) {
    const meta = AVATAR_DEFS.find((a) => a.id === avatarId);
    if (meta && meta.unlockType !== 'default') {
      cosmetics.push({
        bucketId: 'cosmetics',
        itemId: `avatar:${avatarId}`,
        subGroup: 'profile',
      });
    }
  }

  const manual: MenuNotificationItem[] = [];
  const guideSections = buildDynamicManualGuideSections(
    save.unlockedTowers,
    false
  );
  for (const card of guideSections) {
    manual.push({
      bucketId: 'manual',
      itemId: `guide:${card.id}`,
      subGroup: 'guide',
    });
  }
  for (const tower of TOWER_DEFS) {
    if (unlockedTowerSet.has(tower.id)) {
      manual.push({
        bucketId: 'manual',
        itemId: `turret:${tower.id}`,
        subGroup: 'turrets',
      });
    }
  }
  for (const syn of getUnlockedSynergies(save.unlockedTowers, false)) {
    manual.push({
      bucketId: 'manual',
      itemId: `synergy:${syn.id}`,
      subGroup: 'synergies',
    });
  }
  for (const enemyId of save.seenEnemies) {
    if (ENEMY_BY_ID[enemyId]) {
      manual.push({
        bucketId: 'manual',
        itemId: `enemy:${enemyId}`,
        subGroup: 'roster',
      });
    }
  }

  const account: MenuNotificationItem[] = [];
  const levelInfo = getAccountLevelInfo(save.account?.xp ?? 0);
  if (levelInfo.level >= 2) {
    account.push({
      bucketId: 'account',
      itemId: `rank:lv_${levelInfo.level}`,
      subGroup: 'rank',
    });
  }
  for (const avatarId of unlockedAvatars) {
    const meta = AVATAR_DEFS.find((a) => a.id === avatarId);
    if (meta && meta.unlockType !== 'default') {
      account.push({
        bucketId: 'account',
        itemId: `avatar:${avatarId}`,
        subGroup: 'avatars',
      });
    }
  }

  const changelog: MenuNotificationItem[] = [
    {
      bucketId: 'changelog',
      itemId: `version:${currentVersion}`,
    },
  ];

  return {
    play,
    armory,
    cosmetics,
    manual,
    account,
    changelog,
  };
}

function getSeenSetForBucket(
  save: SaveData,
  bucketId: MenuNotificationBucketId
): Set<string> {
  const list = save.seenMenuNotifications?.[bucketId];
  return new Set(Array.isArray(list) ? list : []);
}

export function getUnseenItemsForBucket(
  save: SaveData,
  bucketId: MenuNotificationBucketId,
  currentVersion: string = CURRENT_VERSION
): MenuNotificationItem[] {
  const active = collectActiveMenuNotifications(save, currentVersion)[bucketId];
  const seen = getSeenSetForBucket(save, bucketId);
  return active.filter((item) => !seen.has(item.itemId));
}

export function isMenuNotificationItemUnseen(
  save: SaveData,
  bucketId: MenuNotificationBucketId,
  itemId: string,
  currentVersion: string = CURRENT_VERSION
): boolean {
  const active = collectActiveMenuNotifications(save, currentVersion)[bucketId];
  if (!active.some((item) => item.itemId === itemId)) return false;
  const seen = getSeenSetForBucket(save, bucketId);
  return !seen.has(itemId);
}

export function hasUnseenInBucket(
  save: SaveData,
  bucketId: MenuNotificationBucketId,
  currentVersion: string = CURRENT_VERSION
): boolean {
  return getUnseenItemsForBucket(save, bucketId, currentVersion).length > 0;
}

export function hasUnseenInSubGroup(
  save: SaveData,
  bucketId: MenuNotificationBucketId,
  subGroup: string,
  currentVersion: string = CURRENT_VERSION
): boolean {
  return getUnseenItemsForBucket(save, bucketId, currentVersion).some(
    (item) => item.subGroup === subGroup
  );
}

export function getUnseenCountsByBucket(
  save: SaveData,
  currentVersion: string = CURRENT_VERSION
): Record<MenuNotificationBucketId, number> {
  const activeMap = collectActiveMenuNotifications(save, currentVersion);
  const out = {} as Record<MenuNotificationBucketId, number>;
  for (const bucket of MENU_NOTIFICATION_BUCKETS) {
    const seen = getSeenSetForBucket(save, bucket);
    out[bucket] = activeMap[bucket].filter(
      (item) => !seen.has(item.itemId)
    ).length;
  }
  return out;
}

/**
 * Marks one or more specific item IDs inside `bucketId` as seen.
 * Never clears other items in the same tab, and returns `save` untouched
 * if all requested IDs were already marked seen.
 */
export function markMenuNotificationSeenInSave(
  save: SaveData,
  bucketId: MenuNotificationBucketId,
  itemIds: string | readonly string[]
): SaveData {
  const ids = typeof itemIds === 'string' ? [itemIds] : itemIds;
  const cleaned = ids.filter((id) => typeof id === 'string' && id.length > 0);
  if (cleaned.length === 0) return save;

  const currentMap = save.seenMenuNotifications ?? {};
  const existingList = Array.isArray(currentMap[bucketId])
    ? currentMap[bucketId]!
    : [];
  const seen = new Set(existingList);
  const additions: string[] = [];

  for (const id of cleaned) {
    if (!seen.has(id)) {
      seen.add(id);
      additions.push(id);
    }
  }

  if (additions.length === 0) {
    return save;
  }

  return {
    ...save,
    seenMenuNotifications: {
      ...currentMap,
      [bucketId]: [...existingList, ...additions],
    },
  };
}
