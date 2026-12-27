import { AVATAR_DEFS, getUnlockedAvatars, isAvatarUnlocked } from '../config/account';
import { BARRICADE_BRANCHES } from '../config/barricades';
import { ENEMY_DEFS } from '../config/enemies';
import { MAX_LOADOUT_SLOTS, sanitizeEquippedLoadout } from '../config/loadout';
import {
  SINGLE_CRATE_TIER_ODDS,
  SUPPLY_CRATE_TIER_BY_ID,
  SUPPLY_CRATE_TIER_ORDER,
} from '../config/supplyCrates';
import { THEME_LIST } from '../config/themes';
import { TOWER_BY_ID, TOWER_DEFS } from '../config/towers';
import {
  AvatarId,
  EnemyArchetype,
  SaveData,
  SupplyCrateTierId,
  ThemeId,
} from '../config/types';
import { TURRET_UPGRADE_BY_KEY, UPGRADE_BY_ID } from '../config/upgrades';
import {
  areUpgradePrereqsMet,
  canPurchaseTurretUpgrade,
  canPurchaseUpgrade,
  canUnlockTower,
  getTurretUpgradeRank,
  getUpgradeRank,
  isEndlessUnlocked,
  isHardcoreUnlocked,
  isLevelUnlocked,
  isThemeUnlocked,
  isTutorialCompleted,
} from './progression';

/** Separate localStorage key isolated from player progression SaveData. */
export const ADMIN_MODE_STORAGE_KEY = 'swarmfront_td_admin_mode_v1';

export type AdminCrateOddsWeights = Record<SupplyCrateTierId, number>;

export interface AdminCrateTestConfig {
  forcedTier: SupplyCrateTierId | null;
  customWeights: AdminCrateOddsWeights;
}

export function createDefaultAdminCrateWeights(): AdminCrateOddsWeights {
  const weights = { t1: 52, t2: 27, t3: 13, t4: 6, t5: 2 };
  for (const row of SINGLE_CRATE_TIER_ODDS) {
    weights[row.tierId] = row.pct;
  }
  return weights;
}

export function createDefaultAdminCrateTestConfig(): AdminCrateTestConfig {
  return {
    forcedTier: null,
    customWeights: createDefaultAdminCrateWeights(),
  };
}

/**
 * Ephemeral in-memory sandbox overrides used while Admin Mode is ON so
 * unlocking towers, testing custom Supply Crate odds, or buying infinite Skill
 * Tree ranks NEVER mutates or overwrites the player's real SaveData or SF1 exports.
 */
export interface AdminSandboxOverrides {
  extraUnlockedTowers: string[];
  upgradeRankOverrides: Record<string, number>;
  turretUpgradeRankOverrides: Record<string, number>;
  respecCleared: boolean;
  crateTestConfig: AdminCrateTestConfig;
}

export function createEmptyAdminSandbox(): AdminSandboxOverrides {
  return {
    extraUnlockedTowers: [],
    upgradeRankOverrides: {},
    turretUpgradeRankOverrides: {},
    respecCleared: false,
    crateTestConfig: createDefaultAdminCrateTestConfig(),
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

  const mergedTurretRanks: Record<string, number> = sandbox.respecCleared
    ? {}
    : { ...(realSave.turretUpgradeRanks ?? {}) };
  for (const [key, rank] of Object.entries(sandbox.turretUpgradeRankOverrides)) {
    if (!hasOwn(TURRET_UPGRADE_BY_KEY, key)) continue;
    const safeRank = Math.max(0, Math.floor(rank));
    if (safeRank > 0) {
      mergedTurretRanks[key] = safeRank;
    } else {
      delete mergedTurretRanks[key];
    }
  }

  return {
    ...realSave,
    unlockedTowers: Array.from(unlockedSet),
    seenEnemies: Array.from(seenSet),
    unlockedThemes: THEME_LIST.map((t) => t.id),
    upgradeRanks: mergedRanks,
    turretUpgradeRanks: mergedTurretRanks,
    unlockedLoadoutSlots: MAX_LOADOUT_SLOTS,
    unlockedTrapBranches: BARRICADE_BRANCHES.map((b) => b.id),
    equippedLoadout: sanitizeEquippedLoadout(
      realSave.equippedLoadout,
      Array.from(unlockedSet),
      MAX_LOADOUT_SLOTS
    ),
  };
}

export function isEffectiveLevelUnlocked(
  save: SaveData,
  levelIndex: number,
  adminMode: boolean
): boolean {
  return adminMode ? true : isLevelUnlocked(save, levelIndex);
}

export function areMainSectorsUnlocked(
  save: SaveData,
  adminMode: boolean
): boolean {
  return adminMode ? true : isTutorialCompleted(save);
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

export function isEffectiveThemeUnlocked(
  save: SaveData,
  themeId: ThemeId,
  adminMode: boolean
): boolean {
  return adminMode ? true : isThemeUnlocked(save, themeId);
}

export function isEffectiveAvatarUnlocked(
  save: SaveData,
  avatarId: AvatarId,
  adminMode: boolean
): boolean {
  return adminMode ? true : isAvatarUnlocked(save, avatarId);
}

export function getEffectiveUnlockedAvatars(
  save: SaveData,
  adminMode: boolean
): AvatarId[] {
  return adminMode ? AVATAR_DEFS.map((a) => a.id) : getUnlockedAvatars(save);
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

export function canEffectivePurchaseTurretUpgrade(
  effectiveSave: SaveData,
  upgradeKey: string,
  adminMode: boolean
): boolean {
  if (!adminMode) return canPurchaseTurretUpgrade(effectiveSave, upgradeKey);
  const def = hasOwn(TURRET_UPGRADE_BY_KEY, upgradeKey)
    ? TURRET_UPGRADE_BY_KEY[upgradeKey]
    : undefined;
  if (!def) return false;
  return effectiveSave.unlockedTowers.includes(def.towerId);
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
 * Increments a global Skill node rank in the ephemeral Admin sandbox without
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
 * Increments a per-turret Biomass upgrade track in the ephemeral Admin sandbox
 * without deducting real Biomass or modifying real SaveData.
 */
export function buyTurretUpgradeInAdminSandbox(
  realSave: SaveData,
  sandbox: AdminSandboxOverrides,
  upgradeKey: string
): AdminSandboxOverrides {
  const effective = getEffectiveSave(realSave, true, sandbox);
  if (!canEffectivePurchaseTurretUpgrade(effective, upgradeKey, true)) {
    return sandbox;
  }
  const nextRank = getTurretUpgradeRank(effective, upgradeKey) + 1;
  return {
    ...sandbox,
    turretUpgradeRankOverrides: {
      ...sandbox.turretUpgradeRankOverrides,
      [upgradeKey]: nextRank,
    },
  };
}

/**
 * Decrements a per-turret Biomass upgrade track by 1 level inside the ephemeral
 * Admin sandbox without touching real SaveData.
 */
export function downgradeTurretUpgradeInAdminSandbox(
  realSave: SaveData,
  sandbox: AdminSandboxOverrides,
  upgradeKey: string
): AdminSandboxOverrides {
  const effective = getEffectiveSave(realSave, true, sandbox);
  const currentRank = getTurretUpgradeRank(effective, upgradeKey);
  if (currentRank <= 0) return sandbox;
  return {
    ...sandbox,
    turretUpgradeRankOverrides: {
      ...sandbox.turretUpgradeRankOverrides,
      [upgradeKey]: currentRank - 1,
    },
  };
}

/**
 * Resets global Skill and per-turret Biomass ranks inside the ephemeral Admin
 * sandbox without altering real SaveData.
 */
export function respecAdminSandbox(
  sandbox: AdminSandboxOverrides
): AdminSandboxOverrides {
  return {
    ...sandbox,
    upgradeRankOverrides: {},
    turretUpgradeRankOverrides: {},
    respecCleared: true,
  };
}

/**
 * Live-normalizes custom Admin T1–T5 crate weights into clean percentages (1 decimal precision)
 * guaranteed to sum to exact `100%`. Falls back to default odds if all weights are `<= 0`.
 */
export function normalizeAdminCrateWeights(
  raw?: Partial<Record<SupplyCrateTierId, number>> | null
): AdminCrateOddsWeights {
  const defaults = createDefaultAdminCrateWeights();
  if (!raw) return defaults;

  const clean: Record<SupplyCrateTierId, number> = { t1: 0, t2: 0, t3: 0, t4: 0, t5: 0 };
  let total = 0;
  for (const tierId of SUPPLY_CRATE_TIER_ORDER) {
    const v = raw[tierId];
    const safe = typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0;
    clean[tierId] = safe;
    total += safe;
  }

  if (total <= 0) return defaults;

  // Largest-remainder normalization in tenths of a percent (1000 tenths = 100.0%)
  const exactTenths = SUPPLY_CRATE_TIER_ORDER.map((tierId) => ({
    tierId,
    rawTenths: (clean[tierId] / total) * 1000,
  }));
  const floored = exactTenths.map((item) => ({
    tierId: item.tierId,
    tenths: Math.floor(item.rawTenths),
    rem: item.rawTenths - Math.floor(item.rawTenths),
  }));
  let remainderTenths = 1000 - floored.reduce((acc, item) => acc + item.tenths, 0);
  const byRemainder = [...floored].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < byRemainder.length && remainderTenths > 0; i++) {
    byRemainder[i].tenths += 1;
    remainderTenths -= 1;
  }

  const normalized: AdminCrateOddsWeights = { t1: 0, t2: 0, t3: 0, t4: 0, t5: 0 };
  for (const item of floored) {
    normalized[item.tierId] = item.tenths / 10;
  }
  return normalized;
}

export function isCustomAdminCrateWeights(
  weights?: Partial<Record<SupplyCrateTierId, number>> | null
): boolean {
  if (!weights) return false;
  const norm = normalizeAdminCrateWeights(weights);
  const defaults = createDefaultAdminCrateWeights();
  return SUPPLY_CRATE_TIER_ORDER.some((tierId) => Math.abs(norm[tierId] - defaults[tierId]) >= 0.05);
}

export interface AdminCrateOverrideStatus {
  active: boolean;
  mode: 'default' | 'forced' | 'custom';
  badgeLabel: string | null;
  normalizedPct: AdminCrateOddsWeights;
}

export function getAdminCrateOverrideStatus(
  config?: AdminCrateTestConfig | null
): AdminCrateOverrideStatus {
  const normalizedPct = normalizeAdminCrateWeights(config?.customWeights);
  if (config?.forcedTier && SUPPLY_CRATE_TIER_BY_ID[config.forcedTier]) {
    const forced = config.forcedTier;
    const forcedPct: AdminCrateOddsWeights = { t1: 0, t2: 0, t3: 0, t4: 0, t5: 0 };
    forcedPct[forced] = 100;
    return {
      active: true,
      mode: 'forced',
      badgeLabel: `Forced: ${SUPPLY_CRATE_TIER_BY_ID[forced].code}`,
      normalizedPct: forcedPct,
    };
  }
  if (isCustomAdminCrateWeights(config?.customWeights)) {
    return {
      active: true,
      mode: 'custom',
      badgeLabel: 'Custom Odds',
      normalizedPct,
    };
  }
  return {
    active: false,
    mode: 'default',
    badgeLabel: null,
    normalizedPct,
  };
}

/**
 * Rolls a Supply Crate tier using Admin Mode test overrides (Force Tier or Custom Weights).
 * Never mutates player SaveData or pity counters.
 */
export function rollAdminCrateTier(
  config?: AdminCrateTestConfig | null,
  rng: () => number = Math.random
): SupplyCrateTierId {
  if (config?.forcedTier && SUPPLY_CRATE_TIER_BY_ID[config.forcedTier]) {
    return config.forcedTier;
  }
  const pctMap = normalizeAdminCrateWeights(config?.customWeights);
  const roll = Math.max(0, Math.min(99.9999, rng() * 100));
  let acc = 0;
  for (const tierId of SUPPLY_CRATE_TIER_ORDER) {
    acc += pctMap[tierId];
    if (roll < acc) return tierId;
  }
  return 't5';
}

export function setAdminForcedCrateTier(
  sandbox: AdminSandboxOverrides,
  forcedTier: SupplyCrateTierId | null
): AdminSandboxOverrides {
  return {
    ...sandbox,
    crateTestConfig: {
      ...(sandbox.crateTestConfig ?? createDefaultAdminCrateTestConfig()),
      forcedTier,
    },
  };
}

export function setAdminCustomCrateWeight(
  sandbox: AdminSandboxOverrides,
  tierId: SupplyCrateTierId,
  weight: number
): AdminSandboxOverrides {
  const prev = sandbox.crateTestConfig ?? createDefaultAdminCrateTestConfig();
  const safeWeight = Number.isFinite(weight) ? Math.max(0, Math.min(1000, weight)) : 0;
  return {
    ...sandbox,
    crateTestConfig: {
      ...prev,
      customWeights: {
        ...prev.customWeights,
        [tierId]: safeWeight,
      },
    },
  };
}

export function resetAdminCrateTestConfig(
  sandbox: AdminSandboxOverrides
): AdminSandboxOverrides {
  return {
    ...sandbox,
    crateTestConfig: createDefaultAdminCrateTestConfig(),
  };
}

