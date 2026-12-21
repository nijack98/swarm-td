import { ENEMY_DEFS } from '../config/enemies';
import { TOWER_BY_ID, TOWER_DEFS } from '../config/towers';
import { EnemyArchetype, SaveData } from '../config/types';
import { UPGRADE_BY_ID } from '../config/upgrades';
import {
  areUpgradePrereqsMet,
  canPurchaseUpgrade,
  canUnlockTower,
  getUpgradeRank,
  isEndlessUnlocked,
  isHardcoreUnlocked,
  isLevelUnlocked,
} from './progression';

/** Separate localStorage key isolated from player progression SaveData. */
export const ADMIN_MODE_STORAGE_KEY = 'swarmfront_td_admin_mode_v1';

/**
 * Ephemeral in-memory sandbox overrides used while Admin Mode is ON so
 * unlocking towers or buying infinite Skill Tree ranks NEVER mutates or
 * overwrites the player's real SaveData in localStorage.
 */
export interface AdminSandboxOverrides {
  extraUnlockedTowers: string[];
  upgradeRankOverrides: Record<string, number>;
  respecCleared: boolean;
}

export function createEmptyAdminSandbox(): AdminSandboxOverrides {
  return {
    extraUnlockedTowers: [],
    upgradeRankOverrides: {},
    respecCleared: false,
  };
}

export function loadAdminMode(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    return window.localStorage.getItem(ADMIN_MODE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function persistAdminMode(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ADMIN_MODE_STORAGE_KEY, enabled ? 'true' : 'false');
    }
  } catch {
    // Ignore restricted/private-mode storage errors silently
  }
}

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

/**
 * Produces the non-destructive effective SaveData for UI and engine reads.
 * When `adminMode` is true, unlocks every turret and every Field Manual entry
 * non-destructively without mutating `realSave`.
 * When `adminMode` is false, returns `realSave` verbatim so real progression
 * is restored 100% intact.
 */
export function getEffectiveSave(
  realSave: SaveData,
  adminMode: boolean,
  sandbox: AdminSandboxOverrides
): SaveData {
  if (!adminMode) return realSave;

  // Admin Mode unlocks every tower in the build bar and Armory without altering realSave
  const unlockedSet = new Set<string>(realSave.unlockedTowers);
  for (const tower of TOWER_DEFS) {
    unlockedSet.add(tower.id);
  }
  for (const id of sandbox.extraUnlockedTowers) {
    if (hasOwn(TOWER_BY_ID, id)) {
      unlockedSet.add(id);
    }
  }

  // Admin Mode unlocks every enemy and boss entry in the Field Manual without altering realSave
  const seenSet = new Set<EnemyArchetype>(realSave.seenEnemies);
  for (const enemy of ENEMY_DEFS) {
    seenSet.add(enemy.id);
  }

  const mergedRanks: Record<string, number> = sandbox.respecCleared
    ? {}
    : { ...realSave.upgradeRanks };
  for (const [nodeId, rank] of Object.entries(sandbox.upgradeRankOverrides)) {
    if (!hasOwn(UPGRADE_BY_ID, nodeId)) continue;
    const safeRank = Math.max(0, Math.floor(rank));
    if (safeRank > 0) {
      mergedRanks[nodeId] = safeRank;
    } else {
      delete mergedRanks[nodeId];
    }
  }

  return {
    ...realSave,
    unlockedTowers: Array.from(unlockedSet),
    seenEnemies: Array.from(seenSet),
    upgradeRanks: mergedRanks,
  };
}

export function isEffectiveLevelUnlocked(
  save: SaveData,
  levelIndex: number,
  adminMode: boolean
): boolean {
  return adminMode ? true : isLevelUnlocked(save, levelIndex);
}

export function isEffectiveHardcoreUnlocked(
  save: SaveData,
  levelId: string,
  adminMode: boolean
): boolean {
  return adminMode ? true : isHardcoreUnlocked(save, levelId);
}

export function isEffectiveEndlessUnlocked(
  save: SaveData,
  levelId: string,
  adminMode: boolean
): boolean {
  return adminMode ? true : isEndlessUnlocked(save, levelId);
}

export function canEffectiveUnlockTower(
  effectiveSave: SaveData,
  towerId: string,
  adminMode: boolean
): boolean {
  if (!adminMode) return canUnlockTower(effectiveSave, towerId);
  if (!hasOwn(TOWER_BY_ID, towerId)) return false;
  return !effectiveSave.unlockedTowers.includes(towerId);
}

export function canEffectivePurchaseUpgrade(
  effectiveSave: SaveData,
  nodeId: string,
  adminMode: boolean
): boolean {
  if (!adminMode) return canPurchaseUpgrade(effectiveSave, nodeId);
  const node = hasOwn(UPGRADE_BY_ID, nodeId) ? UPGRADE_BY_ID[nodeId] : undefined;
  if (!node) return false;
  const currentRank = getUpgradeRank(effectiveSave, nodeId);
  if (
    typeof node.maxRank === 'number' &&
    Number.isFinite(node.maxRank) &&
    currentRank >= node.maxRank
  ) {
    return false;
  }
  return areUpgradePrereqsMet(effectiveSave, nodeId);
}

/**
 * Unlocks a tower in the ephemeral Admin sandbox without touching real SaveData.
 */
export function unlockTowerInAdminSandbox(
  realSave: SaveData,
  sandbox: AdminSandboxOverrides,
  towerId: string
): AdminSandboxOverrides {
  const effective = getEffectiveSave(realSave, true, sandbox);
  if (!canEffectiveUnlockTower(effective, towerId, true)) return sandbox;
  return {
    ...sandbox,
    extraUnlockedTowers: [...sandbox.extraUnlockedTowers, towerId],
  };
}

/**
 * Increments a Skill Tree node rank in the ephemeral Admin sandbox without
 * deducting real Biomass or modifying real SaveData.
 */
export function buyUpgradeInAdminSandbox(
  realSave: SaveData,
  sandbox: AdminSandboxOverrides,
  nodeId: string
): AdminSandboxOverrides {
  const effective = getEffectiveSave(realSave, true, sandbox);
  if (!canEffectivePurchaseUpgrade(effective, nodeId, true)) return sandbox;
  const nextRank = getUpgradeRank(effective, nodeId) + 1;
  return {
    ...sandbox,
    upgradeRankOverrides: {
      ...sandbox.upgradeRankOverrides,
      [nodeId]: nextRank,
    },
  };
}

/**
 * Resets Skill Tree ranks inside the ephemeral Admin sandbox without altering
 * real SaveData.
 */
export function respecAdminSandbox(
  sandbox: AdminSandboxOverrides
): AdminSandboxOverrides {
  return {
    ...sandbox,
    upgradeRankOverrides: {},
    respecCleared: true,
  };
}
