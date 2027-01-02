import {
  BARRICADE_BRANCH_BY_ID,
  DEFAULT_UNLOCKED_TRAP_BRANCHES,
  sanitizeUnlockedTrapBranches,
} from '../config/barricades';
import { ENEMY_BY_ID, LEGACY_ENEMY_ID_MAP } from '../config/enemies';
import { LEVEL_DEFS } from '../config/levels';
import {
  DEFAULT_UNLOCKED_LOADOUT_SLOTS,
  LOADOUT_PRESET_COUNT,
  MAX_LOADOUT_SLOTS,
  createDefaultEquippedLoadout,
  createEmptyLoadoutPresets,
  getLoadoutSlotUnlockCost,
  getStarsSpentOnLoadoutSlotCount,
  isLoadoutTowerId,
  sanitizeEquippedLoadout,
  sanitizeLoadoutPresets,
  sanitizeUnlockedLoadoutSlots,
} from '../config/loadout';
import { DEFAULT_UNLOCKED_TOWERS, TOWER_BY_ID } from '../config/towers';
import {
  computeSoftCappedEffectiveLevels,
  getCumulativeExponentialSpent,
  getTotalTurretUpgradeSpentForRank,
  getTotalUpgradeSpentForRank,
  getTurretUpgradeCost,
  getUpgradeRankCost,
  LEGACY_V3_UPGRADE_COSTS,
  LEGACY_V4_RETIRED_NODES,
  TURRET_UPGRADE_BY_KEY,
  UPGRADE_BY_ID,
} from '../config/upgrades';
import {
  DEFAULT_AVATAR_ID,
  computeRunXpReward,
  getAccountLevelInfo,
  getUnlockedAvatars,
  isAvatarUnlocked,
  sanitizeAccountProfile,
} from '../config/account';
import {
  DEFAULT_EQUIPPED_COSMETICS,
  sanitizeEquippedCosmetics,
} from '../config/cosmetics';
import {
  BLACK_MARKET_COSMETIC_BY_ID,
  BLACK_MARKET_RELIC_BY_ID,
  MAX_EQUIPPED_RELICS,
  OVERWATCH_CORE_HEADROOM_BONUS,
  SINGLE_SUPPLY_CRATE_COST,
  SupplyCrateRollResult,
  createDefaultBlackMarketState,
  getRelicSalvageValue,
  getSectorCrateTier,
  rollSingleCrateTierWithPity,
  rollSupplyCrate,
  sanitizeBlackMarketState,
} from '../config/supplyCrates';
import {
  AccountProfile,
  AvatarId,
  BarricadeBranchId,
  BlackMarketRelicId,
  EarnedCrateDrop,
  EnemyArchetype,
  EquippedCosmetics,
  FpsCap,
  GameMode,
  GameSettings,
  HighScoreEntry,
  LevelDef,
  LevelStarRecord,
  PlayerModifiers,
  SaveData,
  SupplyCrateTierId,
  ThemeId,
  TurretPermanentBonus,
} from '../config/types';
import {
  DEFAULT_THEME_ID,
  DEFAULT_UNLOCKED_THEMES,
  SECTOR_THEME_REWARDS,
  getSectorThemeReward,
  isThemeId,
} from '../config/themes';
import {
  DEFAULT_GAMEPLAY_VOLUME,
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_UI_VOLUME,
  loadMutedPreference,
} from './audio';
import { MAX_HIGH_SCORE_ENTRIES, recordHighScoreInSave } from './scoring';
import {
  createBaselineSeenNotifications,
  markMenuNotificationSeenInSave,
  sanitizeSeenMenuNotifications,
} from './seenNotifications';

export const SAVE_STORAGE_KEY = 'swarmfront_td_save_v1';
export const SAVE_SCHEMA_VERSION = 4;
export const STARS_PER_LEVEL = 5;

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  muted: false,
  masterVolume: DEFAULT_GAMEPLAY_VOLUME,
  gameplayVolume: DEFAULT_GAMEPLAY_VOLUME,
  uiVolume: DEFAULT_UI_VOLUME,
  musicVolume: DEFAULT_MUSIC_VOLUME,
  hapticsEnabled: true,
  screenShake: true,
  floatingLabels: true,
  theme: DEFAULT_THEME_ID,
  fpsCap: 60,
  debugHitboxes: false,
};

export function isValidFpsCap(val: unknown): val is FpsCap {
  return val === 30 || val === 60 || val === 120;
}

function clampSafeVolume(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val)
    ? Math.round(Math.max(0, Math.min(1, val)) * 100) / 100
    : fallback;
}

export function sanitizeGameSettings(
  raw: unknown,
  fallbackMuted = DEFAULT_GAME_SETTINGS.muted
): GameSettings {
  if (!isPlainObject(raw)) {
    return {
      ...DEFAULT_GAME_SETTINGS,
      muted: Boolean(fallbackMuted),
    };
  }
  // Safe migration: if a pre-v0.9.7 save only stored `masterVolume`, carry it into `gameplayVolume`
  const legacyMaster = clampSafeVolume(
    raw.masterVolume,
    DEFAULT_GAME_SETTINGS.gameplayVolume
  );
  const gameplayVolume =
    typeof raw.gameplayVolume === 'number' && Number.isFinite(raw.gameplayVolume)
      ? clampSafeVolume(raw.gameplayVolume, legacyMaster)
      : legacyMaster;
  const uiVolume = clampSafeVolume(raw.uiVolume, DEFAULT_GAME_SETTINGS.uiVolume);
  const musicVolume = clampSafeVolume(
    raw.musicVolume,
    DEFAULT_GAME_SETTINGS.musicVolume
  );

  return {
    muted:
      typeof raw.muted === 'boolean' ? raw.muted : Boolean(fallbackMuted),
    masterVolume: gameplayVolume,
    gameplayVolume,
    uiVolume,
    musicVolume,
    hapticsEnabled:
      typeof raw.hapticsEnabled === 'boolean'
        ? raw.hapticsEnabled
        : DEFAULT_GAME_SETTINGS.hapticsEnabled,
    screenShake:
      typeof raw.screenShake === 'boolean'
        ? raw.screenShake
        : DEFAULT_GAME_SETTINGS.screenShake,
    floatingLabels:
      typeof raw.floatingLabels === 'boolean'
        ? raw.floatingLabels
        : DEFAULT_GAME_SETTINGS.floatingLabels,
    theme: isThemeId(raw.theme) ? raw.theme : DEFAULT_THEME_ID,
    fpsCap: isValidFpsCap(raw.fpsCap)
      ? raw.fpsCap
      : DEFAULT_GAME_SETTINGS.fpsCap,
    debugHitboxes:
      typeof raw.debugHitboxes === 'boolean' ? raw.debugHitboxes : false,
  };
}

function toSafeNonNegInt(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val)
    ? Math.max(0, Math.floor(val))
    : 0;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

export function createDefaultSave(): SaveData {
  return {
    version: SAVE_SCHEMA_VERSION,
    unlockedTowers: [...DEFAULT_UNLOCKED_TOWERS],
    upgradeRanks: {},
    turretUpgradeRanks: {},
    biomassBank: 0,
    levelStars: {},
    highScores: {},
    seenEnemies: [],
    unlockedThemes: [...DEFAULT_UNLOCKED_THEMES],
    autoWave: false,
    settings: { ...DEFAULT_GAME_SETTINGS },
    account: sanitizeAccountProfile(undefined),
    cosmetics: { ...DEFAULT_EQUIPPED_COSMETICS },
    tutorialCompleted: false,
    firstDefeatArmouryGuideSeen: false,
    hasSeenArmouryTour: false,
    seenMenuNotifications: createBaselineSeenNotifications(),
    unlockedLoadoutSlots: DEFAULT_UNLOCKED_LOADOUT_SLOTS,
    equippedLoadout: createDefaultEquippedLoadout(
      DEFAULT_UNLOCKED_TOWERS,
      DEFAULT_UNLOCKED_LOADOUT_SLOTS
    ),
    loadoutPresets: createEmptyLoadoutPresets(),
    unlockedTrapBranches: [...DEFAULT_UNLOCKED_TRAP_BRANCHES],
    blackMarket: createDefaultBlackMarketState(),
  };
}

function normalizeLevelRecord(
  raw: Partial<LevelStarRecord> | undefined | null
): LevelStarRecord {
  const rec = isPlainObject(raw) ? (raw as Partial<LevelStarRecord>) : undefined;
  return {
    normalClear: Boolean(rec?.normalClear),
    perfectHp: Boolean(rec?.perfectHp),
    speedClear: Boolean(rec?.speedClear),
    hardcoreClear: Boolean(rec?.hardcoreClear),
    endlessStar: Boolean(rec?.endlessStar),
    bestClearSeconds:
      typeof rec?.bestClearSeconds === 'number' &&
      Number.isFinite(rec.bestClearSeconds)
        ? Math.max(0, Math.round(rec.bestClearSeconds))
        : null,
    bestPeakSwarm: toSafeNonNegInt(rec?.bestPeakSwarm),
    bestBiomass: toSafeNonNegInt(rec?.bestBiomass),
  };
}

/**
 * Loads and safely migrates SaveData:
 * - v1/v2 -> v4: Clears old Star-purchased upgrades so Stars return to Tower Unlocks,
 *   and initializes Biomass cleanly.
 * - v3 -> v4: Automatically refunds 100% of Biomass spent on legacy one-time
 *   `purchasedUpgrades` directly into `biomassBank` and starts repeatable `upgradeRanks` clean.
 * - v4: Sanitizes `upgradeRanks` keys & bounds (`0..node.maxRank`).
 * Any malformed, missing, or corrupted fields fall back safely to clean defaults.
 */
export function migrateSaveData(rawParsed: unknown): SaveData {
  try {
    if (!isPlainObject(rawParsed)) {
      return createDefaultSave();
    }
    const parsed = rawParsed as Partial<SaveData> & {
      version?: unknown;
      purchasedUpgrades?: unknown;
    };
    const version =
      typeof parsed.version === 'number' && Number.isFinite(parsed.version)
        ? parsed.version
        : 0;
    const isCurrentSchema = version === SAVE_SCHEMA_VERSION;
    const isLegacyV3 = version === 3;

    const unlockedSet = new Set<string>([
      ...DEFAULT_UNLOCKED_TOWERS,
      ...(Array.isArray(parsed.unlockedTowers)
        ? parsed.unlockedTowers.filter(
            (id): id is string => typeof id === 'string' && hasOwn(TOWER_BY_ID, id)
          )
        : []),
    ]);

    const upgradeRanks: Record<string, number> = {};
    const turretUpgradeRanks: Record<string, number> = {};
    let biomassBank = 0;

    if (isCurrentSchema) {
      biomassBank = toSafeNonNegInt(parsed.biomassBank);
      if (isPlainObject(parsed.upgradeRanks)) {
        for (const [nodeId, rawRank] of Object.entries(parsed.upgradeRanks)) {
          if (hasOwn(UPGRADE_BY_ID, nodeId)) {
            const node = UPGRADE_BY_ID[nodeId];
            const maxSanitized =
              typeof node.maxRank === 'number' && Number.isFinite(node.maxRank)
                ? Math.floor(node.maxRank)
                : 500;
            const clampedRank = Math.min(maxSanitized, toSafeNonNegInt(rawRank));
            if (clampedRank > 0) {
              upgradeRanks[nodeId] = clampedRank;
            }
          } else if (hasOwn(LEGACY_V4_RETIRED_NODES, nodeId)) {
            // Seamlessly refund 100% of Biomass spent on retired pre-v0.9.6 global turret nodes
            const legacyNode = LEGACY_V4_RETIRED_NODES[nodeId];
            const clampedRank = Math.min(500, toSafeNonNegInt(rawRank));
            if (clampedRank > 0) {
              biomassBank += getCumulativeExponentialSpent(
                legacyNode.baseCost,
                legacyNode.costGrowth,
                clampedRank,
                500
              );
            }
          }
        }
      }
      if (isPlainObject(parsed.turretUpgradeRanks)) {
        for (const [key, rawRank] of Object.entries(parsed.turretUpgradeRanks)) {
          if (!hasOwn(TURRET_UPGRADE_BY_KEY, key)) continue;
          const clampedRank = Math.min(500, toSafeNonNegInt(rawRank));
          if (clampedRank > 0) {
            turretUpgradeRanks[key] = clampedRank;
          }
        }
      }
    } else if (isLegacyV3) {
      // Preserve banked Biomass AND refund 100% of Biomass spent on legacy v3 upgrades
      let legacyRefund = 0;
      if (Array.isArray(parsed.purchasedUpgrades)) {
        const seenLegacy = new Set<string>();
        for (const rawId of parsed.purchasedUpgrades) {
          if (
            typeof rawId === 'string' &&
            !seenLegacy.has(rawId) &&
            hasOwn(LEGACY_V3_UPGRADE_COSTS, rawId)
          ) {
            seenLegacy.add(rawId);
            legacyRefund += LEGACY_V3_UPGRADE_COSTS[rawId];
          }
        }
      }
      biomassBank = toSafeNonNegInt(parsed.biomassBank) + legacyRefund;
    }

    const levelStars: Record<string, LevelStarRecord> = {};
    if (isPlainObject(parsed.levelStars)) {
      for (const [lvlId, rec] of Object.entries(parsed.levelStars)) {
        if (typeof lvlId !== 'string' || lvlId.length === 0) continue;
        levelStars[lvlId] = normalizeLevelRecord(rec as Partial<LevelStarRecord>);
      }
    }

    const highScores: Record<string, HighScoreEntry[]> = {};
    if (isPlainObject(parsed.highScores)) {
      for (const [key, entries] of Object.entries(parsed.highScores)) {
        if (!Array.isArray(entries)) continue;
        const migrated: HighScoreEntry[] = [];
        for (const rawEntry of entries) {
          if (!isPlainObject(rawEntry)) continue;
          const legacy = rawEntry as Partial<HighScoreEntry> & {
            biomassCleared?: unknown;
          };
          const biomass = toSafeNonNegInt(
            typeof legacy.biomass === 'number'
              ? legacy.biomass
              : legacy.biomassCleared
          );
          const kills = toSafeNonNegInt(legacy.kills);
          if (biomass <= 0 && kills <= 0) continue;
          migrated.push({
            biomass,
            kills,
            waveReached: toSafeNonNegInt(legacy.waveReached),
            dateIso:
              typeof legacy.dateIso === 'string' && legacy.dateIso.length > 0
                ? legacy.dateIso
                : new Date().toISOString(),
            victory: Boolean(legacy.victory),
          });
        }
        migrated.sort((a, b) => {
          if (b.biomass !== a.biomass) return b.biomass - a.biomass;
          if (b.kills !== a.kills) return b.kills - a.kills;
          return b.waveReached - a.waveReached;
        });
        if (migrated.length > 0) {
          highScores[key] = migrated.slice(0, MAX_HIGH_SCORE_ENTRIES);
        }
      }
    }

    const seenEnemies: EnemyArchetype[] = Array.isArray(parsed.seenEnemies)
      ? Array.from(
          new Set(
            parsed.seenEnemies
              .map((rawId) => {
                if (typeof rawId !== 'string') return null;
                if (hasOwn(ENEMY_BY_ID, rawId)) return rawId as EnemyArchetype;
                if (hasOwn(LEGACY_ENEMY_ID_MAP, rawId)) {
                  return LEGACY_ENEMY_ID_MAP[rawId];
                }
                return null;
              })
              .filter((id): id is EnemyArchetype => id !== null)
          )
        )
      : [];

    const unlockedThemesSet = new Set<ThemeId>(DEFAULT_UNLOCKED_THEMES);
    if (Array.isArray(parsed.unlockedThemes)) {
      for (const rawTheme of parsed.unlockedThemes) {
        if (isThemeId(rawTheme)) {
          unlockedThemesSet.add(rawTheme);
        }
      }
    }
    // Retroactively grant sector-clear theme rewards for already cleared sectors
    for (const [sectorId, rewardTheme] of Object.entries(SECTOR_THEME_REWARDS)) {
      if (levelStars[sectorId]?.normalClear) {
        unlockedThemesSet.add(rewardTheme);
      }
    }
    const unlockedThemes = Array.from(unlockedThemesSet);

    const fallbackMuted =
      parsed.settings === undefined ? loadMutedPreference() : false;
    const sanitizedSettings = sanitizeGameSettings(parsed.settings, fallbackMuted);
    if (!unlockedThemesSet.has(sanitizedSettings.theme)) {
      sanitizedSettings.theme = DEFAULT_THEME_ID;
    }

    const sanitizedCosmetics = sanitizeEquippedCosmetics(parsed.cosmetics);
    const sanitizedAccount = sanitizeAccountProfile(parsed.account);
    const hasExistingProgress =
      Object.keys(levelStars).length > 0 ||
      biomassBank > 0 ||
      unlockedSet.size > DEFAULT_UNLOCKED_TOWERS.length ||
      Object.keys(upgradeRanks).length > 0 ||
      Object.keys(turretUpgradeRanks).length > 0 ||
      seenEnemies.length > 0 ||
      sanitizedAccount.xp > 0;
    const tutorialCompleted =
      typeof parsed.tutorialCompleted === 'boolean'
        ? parsed.tutorialCompleted
        : hasExistingProgress;
    const seenMenuNotifications = sanitizeSeenMenuNotifications(
      parsed.seenMenuNotifications
    );
    const sanitizedBlackMarket = sanitizeBlackMarketState(
      isPlainObject(parsed.blackMarket)
        ? {
            ...(hasOwn(parsed, 'crateStash') && !hasOwn(parsed.blackMarket, 'crateStash')
              ? { crateStash: (parsed as Record<string, unknown>).crateStash }
              : {}),
            ...(hasOwn(parsed, 'relicsOwned') && !hasOwn(parsed.blackMarket, 'relicsOwned')
              ? { relicsOwned: (parsed as Record<string, unknown>).relicsOwned }
              : {}),
            ...(hasOwn(parsed, 'equippedRelics') && !hasOwn(parsed.blackMarket, 'equippedRelics')
              ? { equippedRelics: (parsed as Record<string, unknown>).equippedRelics }
              : {}),
            ...(hasOwn(parsed, 'crateRollsSinceHighTier') && !hasOwn(parsed.blackMarket, 'crateRollsSinceHighTier')
              ? { crateRollsSinceHighTier: (parsed as Record<string, unknown>).crateRollsSinceHighTier }
              : {}),
            ...parsed.blackMarket,
          }
        : {
            ...(hasOwn(parsed, 'crateStash')
              ? { crateStash: (parsed as Record<string, unknown>).crateStash }
              : {}),
            ...(hasOwn(parsed, 'relicsOwned')
              ? { relicsOwned: (parsed as Record<string, unknown>).relicsOwned }
              : {}),
            ...(hasOwn(parsed, 'equippedRelics')
              ? { equippedRelics: (parsed as Record<string, unknown>).equippedRelics }
              : {}),
            ...(hasOwn(parsed, 'crateRollsSinceHighTier')
              ? { crateRollsSinceHighTier: (parsed as Record<string, unknown>).crateRollsSinceHighTier }
              : {}),
          }
    );
    for (const bpTowerId of sanitizedBlackMarket.blueprintUnlockedTowers) {
      if (hasOwn(TOWER_BY_ID, bpTowerId)) {
        unlockedSet.add(bpTowerId);
      }
    }
    const unlockedTowersList = Array.from(unlockedSet);
    const unlockedLoadoutSlots = sanitizeUnlockedLoadoutSlots(
      parsed.unlockedLoadoutSlots
    );
    const equippedLoadout = sanitizeEquippedLoadout(
      parsed.equippedLoadout,
      unlockedTowersList,
      unlockedLoadoutSlots
    );
    const loadoutPresets = sanitizeLoadoutPresets(
      parsed.loadoutPresets,
      unlockedTowersList,
      unlockedLoadoutSlots,
      sanitizedBlackMarket.ownedRelics
    );

    const draftSave: SaveData = {
      version: SAVE_SCHEMA_VERSION,
      unlockedTowers: unlockedTowersList,
      upgradeRanks,
      turretUpgradeRanks,
      biomassBank,
      levelStars,
      highScores,
      seenEnemies,
      unlockedThemes,
      autoWave: Boolean(parsed.autoWave),
      settings: sanitizedSettings,
      account: sanitizedAccount,
      cosmetics: sanitizedCosmetics,
      tutorialCompleted,
      seenMenuNotifications,
      unlockedLoadoutSlots,
      equippedLoadout,
      loadoutPresets,
      firstDefeatArmouryGuideSeen: Boolean(parsed.firstDefeatArmouryGuideSeen),
      hasSeenArmouryTour: Boolean(parsed.hasSeenArmouryTour),
      unlockedTrapBranches: sanitizeUnlockedTrapBranches(parsed.unlockedTrapBranches),
      blackMarket: sanitizedBlackMarket,
    };

    if (!isAvatarUnlocked(draftSave, sanitizedAccount.avatarId)) {
      draftSave.account = {
        ...sanitizedAccount,
        avatarId: DEFAULT_AVATAR_ID,
      };
    }

    return draftSave;
  } catch {
    return createDefaultSave();
  }
}

export function loadSaveData(): SaveData {
  try {
    if (typeof window === 'undefined') {
      return createDefaultSave();
    }
    const storage = window.localStorage;
    if (!storage) {
      return createDefaultSave();
    }
    const raw = storage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed: unknown = JSON.parse(raw);
    const migrated = migrateSaveData(parsed);
    // Persist immediately if upgraded from an older schema version or repaired from malformed shape
    if (
      !isPlainObject(parsed) ||
      parsed.version !== SAVE_SCHEMA_VERSION ||
      typeof parsed.biomassBank !== 'number' ||
      !Number.isFinite(parsed.biomassBank) ||
      !Array.isArray(parsed.unlockedTowers) ||
      !isPlainObject(parsed.upgradeRanks) ||
      !isPlainObject(parsed.levelStars) ||
      !isPlainObject(parsed.highScores) ||
      !Array.isArray(parsed.seenEnemies)
    ) {
      persistSaveData(migrated);
    }
    return migrated;
  } catch {
    return resetSaveData();
  }
}

export function persistSaveData(save: SaveData): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
    }
  } catch {
    // Ignore quota/private-mode storage errors silently
  }
}

export const SAVE_CODE_PREFIX = 'SF1:';

function computeSaveCodeChecksum(payload: string): string {
  // Deterministic 32-bit FNV-1a checksum for fast corruption / typo detection
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function encodeUtf8ToBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64UrlToUtf8(b64url: string): string {
  if (!/^[A-Za-z0-9\-_]+$/.test(b64url)) {
    throw new Error('Invalid characters in save code.');
  }
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Serializes a SaveData snapshot into a compact versioned Base64URL string
 * guarded by an FNV-1a checksum (`SF1:<checksum8>.<payload>`).
 */
export function exportSaveCode(save: SaveData): string {
  const envelope = {
    fmt: 'swarmfront-save',
    schema: SAVE_SCHEMA_VERSION,
    data: save,
  };
  const payload = encodeUtf8ToBase64Url(JSON.stringify(envelope));
  const checksum = computeSaveCodeChecksum(payload);
  return `${SAVE_CODE_PREFIX}${checksum}.${payload}`;
}

export type ImportSaveCodeResult =
  | { ok: true; save: SaveData }
  | { ok: false; error: string };

/**
 * Strictly validates, checksum-verifies, decodes, and safely migrates a save code.
 * Never mutates or wipes existing localStorage on error.
 */
export function importSaveCode(rawInput: string): ImportSaveCodeResult {
  if (typeof rawInput !== 'string') {
    return { ok: false, error: 'Please paste a valid save code.' };
  }
  const trimmed = rawInput.trim().replace(/\s+/g, '');
  if (!trimmed) {
    return { ok: false, error: 'Save code is empty. Paste a code starting with SF1:.' };
  }
  if (!trimmed.startsWith(SAVE_CODE_PREFIX)) {
    return { ok: false, error: 'Unrecognized format. Save codes must start with SF1:.' };
  }

  const body = trimmed.slice(SAVE_CODE_PREFIX.length);
  const dotIdx = body.indexOf('.');
  if (dotIdx <= 0 || dotIdx === body.length - 1) {
    return { ok: false, error: 'Save code is incomplete or missing its checksum.' };
  }

  const providedChecksum = body.slice(0, dotIdx).toLowerCase();
  const payload = body.slice(dotIdx + 1);
  if (!/^[0-9a-f]{8}$/.test(providedChecksum)) {
    return { ok: false, error: 'Save code checksum is invalid.' };
  }

  const expectedChecksum = computeSaveCodeChecksum(payload);
  if (providedChecksum !== expectedChecksum) {
    return {
      ok: false,
      error: 'Save code failed integrity check. Make sure the entire code was copied.',
    };
  }

  let parsedEnvelope: unknown;
  try {
    const jsonText = decodeBase64UrlToUtf8(payload);
    parsedEnvelope = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'Save code could not be decoded.' };
  }

  if (!parsedEnvelope || typeof parsedEnvelope !== 'object') {
    return { ok: false, error: 'Save data payload is corrupted.' };
  }

  const env = parsedEnvelope as Record<string, unknown>;
  if (env.fmt !== 'swarmfront-save') {
    return { ok: false, error: 'This code does not belong to Swarmfront.' };
  }
  const schema = typeof env.schema === 'number' ? env.schema : NaN;
  if (!Number.isInteger(schema) || schema < 1) {
    return { ok: false, error: 'Save code version is missing or invalid.' };
  }
  if (schema > SAVE_SCHEMA_VERSION) {
    return {
      ok: false,
      error: 'This save code was created by a newer version of Swarmfront.',
    };
  }
  if (!env.data || typeof env.data !== 'object' || Array.isArray(env.data)) {
    return { ok: false, error: 'Save data payload is invalid.' };
  }

  const migrated = migrateSaveData(env.data);
  return { ok: true, save: migrated };
}

export function resetSaveData(): SaveData {
  const clean = createDefaultSave();
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(SAVE_STORAGE_KEY);
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore restricted/private-mode storage errors silently
  }
  return clean;
}

/**
 * Produces a clean default SaveData wipe (0 Stars, 0 Biomass, starter towers only,
 * empty Skill Tree, empty High Scores, empty Field Manual) while preserving basic UI
 * preferences such as `autoWave`.
 */
export function resetProgressPreservingSettings(currentSave?: SaveData | null): SaveData {
  const clean = createDefaultSave();
  const preservedSettings = sanitizeGameSettings(currentSave?.settings);
  const defaultUnlocked = new Set<ThemeId>(DEFAULT_UNLOCKED_THEMES);
  if (!defaultUnlocked.has(preservedSettings.theme)) {
    preservedSettings.theme = DEFAULT_THEME_ID;
  }
  const prevAccount = sanitizeAccountProfile(currentSave?.account);
  const preservedCosmetics = sanitizeEquippedCosmetics(currentSave?.cosmetics);
  const candidateSave: SaveData = {
    ...clean,
    autoWave: Boolean(currentSave?.autoWave),
    settings: preservedSettings,
    cosmetics: preservedCosmetics,
    account: {
      ...prevAccount,
      xp: 0,
      avatarId: prevAccount.avatarId,
    },
  };
  if (!isAvatarUnlocked(candidateSave, prevAccount.avatarId)) {
    candidateSave.account = {
      ...candidateSave.account!,
      avatarId: DEFAULT_AVATAR_ID,
    };
  }
  return candidateSave;
}

/**
 * Performs a clean localStorage wipe and reinitializes defaults while preserving UI
 * preferences like `autoWave`.
 */
export function resetProgressAndPersist(currentSave?: SaveData | null): SaveData {
  const clean = resetProgressPreservingSettings(currentSave);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(SAVE_STORAGE_KEY);
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore restricted/private-mode storage errors silently
  }
  return clean;
}

export function getLevelRecord(save: SaveData, levelId: string): LevelStarRecord {
  const record = isPlainObject(save?.levelStars)
    ? save.levelStars[levelId]
    : undefined;
  return normalizeLevelRecord(record);
}

export function countLevelStars(record: LevelStarRecord): number {
  return (
    (record.normalClear ? 1 : 0) +
    (record.perfectHp ? 1 : 0) +
    (record.speedClear ? 1 : 0) +
    (record.hardcoreClear ? 1 : 0) +
    (record.endlessStar ? 1 : 0)
  );
}

export function getTotalEarnedStars(save: SaveData): number {
  let total = 0;
  for (const level of LEVEL_DEFS) {
    total += countLevelStars(getLevelRecord(save, level.id));
  }
  return total;
}

export function getMaxPossibleStars(): number {
  return LEVEL_DEFS.length * STARS_PER_LEVEL;
}

export function getStarsSpentOnTowers(save: SaveData): number {
  let spent = 0;
  const unlocked = Array.isArray(save?.unlockedTowers) ? save.unlockedTowers : [];
  const blueprintSet = new Set(save?.blackMarket?.blueprintUnlockedTowers ?? []);
  for (const towerId of unlocked) {
    if (blueprintSet.has(towerId)) continue;
    const def = hasOwn(TOWER_BY_ID, towerId) ? TOWER_BY_ID[towerId] : undefined;
    if (def && !def.unlockedByDefault) {
      spent += def.starUnlockCost;
    }
  }
  return spent;
}

export function getStarsSpentOnLoadoutSlots(save: SaveData): number {
  return getStarsSpentOnLoadoutSlotCount(
    sanitizeUnlockedLoadoutSlots(save?.unlockedLoadoutSlots)
  );
}

export function getUnlockedTrapBranches(save: SaveData): BarricadeBranchId[] {
  return sanitizeUnlockedTrapBranches(save?.unlockedTrapBranches);
}

export function getStarsSpentOnTrapBranches(save: SaveData): number {
  let spent = 0;
  const unlocked = getUnlockedTrapBranches(save);
  const voucherSet = new Set(save?.blackMarket?.voucherUnlockedTrapBranches ?? []);
  for (const branchId of unlocked) {
    if (voucherSet.has(branchId)) continue;
    const def = hasOwn(BARRICADE_BRANCH_BY_ID, branchId)
      ? BARRICADE_BRANCH_BY_ID[branchId]
      : undefined;
    if (def && def.unlockedByDefault === false && (def.starUnlockCost ?? 0) > 0) {
      spent += def.starUnlockCost ?? 0;
    }
  }
  return spent;
}

export function canUnlockTrapBranch(
  save: SaveData,
  branchId: BarricadeBranchId
): boolean {
  const def = hasOwn(BARRICADE_BRANCH_BY_ID, branchId)
    ? BARRICADE_BRANCH_BY_ID[branchId]
    : undefined;
  if (!def || def.unlockedByDefault !== false) return false;
  const unlocked = getUnlockedTrapBranches(save);
  if (unlocked.includes(branchId)) return false;
  return getAvailableStars(save) >= (def.starUnlockCost ?? 0);
}

export function unlockTrapBranchInSave(
  save: SaveData,
  branchId: BarricadeBranchId
): SaveData {
  if (!canUnlockTrapBranch(save, branchId)) return save;
  const next = sanitizeUnlockedTrapBranches([
    ...getUnlockedTrapBranches(save),
    branchId,
  ]);
  return {
    ...save,
    unlockedTrapBranches: next,
  };
}

/**
 * Stars are spent on Tower Unlocks, extra Loadout Slots (5–8), and Trap Branches.
 */
export function getAvailableStars(save: SaveData): number {
  return Math.max(
    0,
    getTotalEarnedStars(save) -
      getStarsSpentOnTowers(save) -
      getStarsSpentOnLoadoutSlots(save) -
      getStarsSpentOnTrapBranches(save)
  );
}

/**
 * Biomass balance available to spend on Skill Tree upgrades.
 */
export function getAvailableBiomass(save: SaveData): number {
  return toSafeNonNegInt(save?.biomassBank);
}

export function getUpgradeRank(save: SaveData, nodeId: string): number {
  const node = hasOwn(UPGRADE_BY_ID, nodeId) ? UPGRADE_BY_ID[nodeId] : undefined;
  if (!node) return 0;
  const ranks = isPlainObject(save?.upgradeRanks) ? save.upgradeRanks : undefined;
  if (!ranks || !hasOwn(ranks, nodeId)) return 0;
  const raw = toSafeNonNegInt(ranks[nodeId]);
  if (typeof node.maxRank === 'number' && Number.isFinite(node.maxRank)) {
    return Math.min(Math.floor(node.maxRank), raw);
  }
  return raw;
}

export function getNextUpgradeCost(
  save: SaveData,
  nodeId: string
): number | null {
  const node = hasOwn(UPGRADE_BY_ID, nodeId) ? UPGRADE_BY_ID[nodeId] : undefined;
  if (!node) return null;
  const rank = getUpgradeRank(save, nodeId);
  if (
    typeof node.maxRank === 'number' &&
    Number.isFinite(node.maxRank) &&
    rank >= node.maxRank
  ) {
    return null;
  }
  return getUpgradeRankCost(node, rank);
}

export function getTotalUpgradeRanks(save: SaveData): number {
  const ranks = isPlainObject(save?.upgradeRanks) ? save.upgradeRanks : undefined;
  if (!ranks) return 0;
  let total = 0;
  for (const nodeId of Object.keys(ranks)) {
    total += getUpgradeRank(save, nodeId);
  }
  return total;
}

export function getBiomassSpentOnUpgrades(save: SaveData): number {
  const ranks = isPlainObject(save?.upgradeRanks) ? save.upgradeRanks : undefined;
  if (!ranks) return 0;
  let spent = 0;
  for (const nodeId of Object.keys(ranks)) {
    const node = hasOwn(UPGRADE_BY_ID, nodeId) ? UPGRADE_BY_ID[nodeId] : undefined;
    if (!node) continue;
    const rank = getUpgradeRank(save, nodeId);
    if (rank > 0) {
      spent += getTotalUpgradeSpentForRank(node, rank);
    }
  }
  return spent;
}

export function getTurretUpgradeRank(save: SaveData, upgradeKey: string): number {
  if (!hasOwn(TURRET_UPGRADE_BY_KEY, upgradeKey)) return 0;
  const ranks = isPlainObject(save?.turretUpgradeRanks)
    ? save.turretUpgradeRanks
    : undefined;
  if (!ranks || !hasOwn(ranks, upgradeKey)) return 0;
  return Math.min(500, toSafeNonNegInt(ranks[upgradeKey]));
}

export function getNextTurretUpgradeCost(
  save: SaveData,
  upgradeKey: string
): number | null {
  const def = hasOwn(TURRET_UPGRADE_BY_KEY, upgradeKey)
    ? TURRET_UPGRADE_BY_KEY[upgradeKey]
    : undefined;
  if (!def) return null;
  const rank = getTurretUpgradeRank(save, upgradeKey);
  return getTurretUpgradeCost(def, rank);
}

export function getTotalTurretUpgradeRanks(save: SaveData): number {
  const ranks = isPlainObject(save?.turretUpgradeRanks)
    ? save.turretUpgradeRanks
    : undefined;
  if (!ranks) return 0;
  let total = 0;
  for (const key of Object.keys(ranks)) {
    total += getTurretUpgradeRank(save, key);
  }
  return total;
}

export function getBiomassSpentOnTurretUpgrades(save: SaveData): number {
  const ranks = isPlainObject(save?.turretUpgradeRanks)
    ? save.turretUpgradeRanks
    : undefined;
  if (!ranks) return 0;
  let spent = 0;
  for (const key of Object.keys(ranks)) {
    const def = hasOwn(TURRET_UPGRADE_BY_KEY, key)
      ? TURRET_UPGRADE_BY_KEY[key]
      : undefined;
    if (!def) continue;
    const rank = getTurretUpgradeRank(save, key);
    if (rank > 0) {
      spent += getTotalTurretUpgradeSpentForRank(def, rank);
    }
  }
  return spent;
}

export function getTotalBiomassSpent(save: SaveData): number {
  return getBiomassSpentOnUpgrades(save) + getBiomassSpentOnTurretUpgrades(save);
}

export function canPurchaseTurretUpgrade(
  save: SaveData,
  upgradeKey: string
): boolean {
  const def = hasOwn(TURRET_UPGRADE_BY_KEY, upgradeKey)
    ? TURRET_UPGRADE_BY_KEY[upgradeKey]
    : undefined;
  if (!def) return false;
  const unlocked = Array.isArray(save?.unlockedTowers) ? save.unlockedTowers : [];
  if (!unlocked.includes(def.towerId)) return false;
  const rank = getTurretUpgradeRank(save, upgradeKey);
  const nextCost = getTurretUpgradeCost(def, rank);
  return getAvailableBiomass(save) >= nextCost;
}

export function getBiomassSpentOnTower(
  save: SaveData,
  towerId: string
): number {
  const ranks = isPlainObject(save?.turretUpgradeRanks)
    ? save.turretUpgradeRanks
    : undefined;
  if (!ranks) return 0;
  let spent = 0;
  for (const key of Object.keys(ranks)) {
    const def = hasOwn(TURRET_UPGRADE_BY_KEY, key)
      ? TURRET_UPGRADE_BY_KEY[key]
      : undefined;
    if (!def || def.towerId !== towerId) continue;
    const rank = getTurretUpgradeRank(save, key);
    if (rank > 0) {
      spent += getTotalTurretUpgradeSpentForRank(def, rank);
    }
  }
  return spent;
}

export function getTurretUpgradeRefundForPrevRank(
  save: SaveData,
  upgradeKey: string
): number {
  const def = hasOwn(TURRET_UPGRADE_BY_KEY, upgradeKey)
    ? TURRET_UPGRADE_BY_KEY[upgradeKey]
    : undefined;
  if (!def) return 0;
  const currentRank = getTurretUpgradeRank(save, upgradeKey);
  if (currentRank <= 0) return 0;
  return getTurretUpgradeCost(def, currentRank - 1);
}

export function canDowngradeTurretUpgrade(
  save: SaveData,
  upgradeKey: string
): boolean {
  const def = hasOwn(TURRET_UPGRADE_BY_KEY, upgradeKey)
    ? TURRET_UPGRADE_BY_KEY[upgradeKey]
    : undefined;
  if (!def) return false;
  return getTurretUpgradeRank(save, upgradeKey) > 0;
}

export function buyTurretUpgradeInSave(
  save: SaveData,
  upgradeKey: string
): SaveData {
  if (!canPurchaseTurretUpgrade(save, upgradeKey)) return save;
  const def = TURRET_UPGRADE_BY_KEY[upgradeKey];
  const currentRank = getTurretUpgradeRank(save, upgradeKey);
  const nextCost = getTurretUpgradeCost(def, currentRank);
  const prevRanks = isPlainObject(save?.turretUpgradeRanks)
    ? save.turretUpgradeRanks
    : {};
  return {
    ...save,
    biomassBank: Math.max(0, getAvailableBiomass(save) - nextCost),
    turretUpgradeRanks: {
      ...prevRanks,
      [upgradeKey]: currentRank + 1,
    },
  };
}

/**
 * Refunds 1 level of a permanent Armoury turret upgrade using the exact cost
 * paid for `currentLevel - 1 -> currentLevel`, so `↑` then `↓` always nets 0 Biomass.
 * Does NOT affect in-run placed turret sell refunds.
 */
export function downgradeTurretUpgradeInSave(
  save: SaveData,
  upgradeKey: string
): SaveData {
  if (!canDowngradeTurretUpgrade(save, upgradeKey)) return save;
  const def = TURRET_UPGRADE_BY_KEY[upgradeKey];
  const currentRank = getTurretUpgradeRank(save, upgradeKey);
  const refund = getTurretUpgradeCost(def, currentRank - 1);
  const prevRanks = isPlainObject(save?.turretUpgradeRanks)
    ? save.turretUpgradeRanks
    : {};
  const nextRank = currentRank - 1;
  const nextRanks: Record<string, number> = { ...prevRanks };
  if (nextRank <= 0) {
    delete nextRanks[upgradeKey];
  } else {
    nextRanks[upgradeKey] = nextRank;
  }
  return {
    ...save,
    biomassBank: getAvailableBiomass(save) + refund,
    turretUpgradeRanks: nextRanks,
  };
}

export function bankBiomassInSave(save: SaveData, amount: number): SaveData {
  const safeAdd = toSafeNonNegInt(amount);
  if (safeAdd <= 0) return save;
  return {
    ...save,
    biomassBank: getAvailableBiomass(save) + safeAdd,
  };
}

export function isTutorialCompleted(save: SaveData): boolean {
  return Boolean(save?.tutorialCompleted);
}

export function completeTutorialInSave(save: SaveData): SaveData {
  if (save?.tutorialCompleted) return save;
  return {
    ...save,
    tutorialCompleted: true,
  };
}

export function markFirstDefeatArmouryGuideSeenInSave(save: SaveData): SaveData {
  if (save?.firstDefeatArmouryGuideSeen) return save;
  return {
    ...save,
    firstDefeatArmouryGuideSeen: true,
  };
}

export function markArmouryTourSeenInSave(save: SaveData): SaveData {
  if (save?.hasSeenArmouryTour && save?.firstDefeatArmouryGuideSeen) return save;
  return {
    ...save,
    hasSeenArmouryTour: true,
    firstDefeatArmouryGuideSeen: true,
  };
}

export function resetArmouryTourInSave(save: SaveData): SaveData {
  if (!save?.hasSeenArmouryTour && !save?.firstDefeatArmouryGuideSeen) return save;
  return {
    ...save,
    hasSeenArmouryTour: false,
    firstDefeatArmouryGuideSeen: false,
  };
}

export function isLevelUnlocked(save: SaveData, levelIndex: number): boolean {
  if (levelIndex <= 0) return true;
  const prevLevel = LEVEL_DEFS[levelIndex - 1];
  if (!prevLevel) return false;
  return countLevelStars(getLevelRecord(save, prevLevel.id)) >= 1;
}

export function isHardcoreUnlocked(save: SaveData, levelId: string): boolean {
  return getLevelRecord(save, levelId).normalClear;
}

export function isEndlessUnlocked(save: SaveData, levelId: string): boolean {
  return getLevelRecord(save, levelId).hardcoreClear;
}

export function getUnlockedThemes(save: SaveData): ThemeId[] {
  const set = new Set<ThemeId>(DEFAULT_UNLOCKED_THEMES);
  if (Array.isArray(save?.unlockedThemes)) {
    for (const id of save.unlockedThemes) {
      if (isThemeId(id)) {
        set.add(id);
      }
    }
  }
  for (const [sectorId, rewardTheme] of Object.entries(SECTOR_THEME_REWARDS)) {
    if (getLevelRecord(save, sectorId).normalClear) {
      set.add(rewardTheme);
    }
  }
  return Array.from(set);
}

export function isThemeUnlocked(save: SaveData, themeId: ThemeId): boolean {
  return getUnlockedThemes(save).includes(themeId);
}

export function markEnemySeenInSave(
  save: SaveData,
  enemyId: EnemyArchetype | string
): SaveData {
  if (typeof enemyId !== 'string') return save;
  const resolved: EnemyArchetype | null = hasOwn(ENEMY_BY_ID, enemyId)
    ? (enemyId as EnemyArchetype)
    : hasOwn(LEGACY_ENEMY_ID_MAP, enemyId)
      ? LEGACY_ENEMY_ID_MAP[enemyId]
      : null;
  if (!resolved) return save;
  const seen = Array.isArray(save?.seenEnemies) ? save.seenEnemies : [];
  if (seen.includes(resolved)) return save;
  return {
    ...save,
    seenEnemies: [...seen, resolved],
  };
}

export function awardEndlessStarInSave(
  save: SaveData,
  levelId: string,
  biomassEarned: number
): { nextSave: SaveData; newlyAwarded: boolean } {
  const prev = getLevelRecord(save, levelId);
  const safeBio = toSafeNonNegInt(biomassEarned);
  if (prev.endlessStar && prev.bestBiomass >= safeBio) {
    return { nextSave: save, newlyAwarded: false };
  }
  const merged: LevelStarRecord = {
    ...prev,
    endlessStar: true,
    bestBiomass: Math.max(prev.bestBiomass, safeBio),
  };
  return {
    nextSave: {
      ...save,
      levelStars: {
        ...save.levelStars,
        [levelId]: merged,
      },
    },
    newlyAwarded: !prev.endlessStar,
  };
}

export function canUnlockTower(save: SaveData, towerId: string): boolean {
  const def = hasOwn(TOWER_BY_ID, towerId) ? TOWER_BY_ID[towerId] : undefined;
  if (!def) return false;
  const unlocked = Array.isArray(save?.unlockedTowers) ? save.unlockedTowers : [];
  if (unlocked.includes(towerId)) return false;
  return getAvailableStars(save) >= def.starUnlockCost;
}

export function unlockTowerInSave(save: SaveData, towerId: string): SaveData {
  if (!canUnlockTower(save, towerId)) return save;
  const unlocked = Array.isArray(save?.unlockedTowers) ? save.unlockedTowers : [];
  const withTower: SaveData = {
    ...save,
    unlockedTowers: [...unlocked, towerId],
  };
  return markMenuNotificationSeenInSave(withTower, 'armory', [
    `unlock_ready:${towerId}`,
    `tower:${towerId}`,
  ]);
}

export function getUnlockedLoadoutSlots(save: SaveData): number {
  return sanitizeUnlockedLoadoutSlots(save?.unlockedLoadoutSlots);
}

export function getEquippedLoadout(save: SaveData): (string | null)[] {
  const unlockedSlots = getUnlockedLoadoutSlots(save);
  const unlockedTowers = Array.isArray(save?.unlockedTowers)
    ? save.unlockedTowers
    : [];
  return sanitizeEquippedLoadout(
    save?.equippedLoadout,
    unlockedTowers,
    unlockedSlots
  );
}

/**
 * Checks whether the player can unlock 0-based loadout `slotIndex` (sequential: 5 -> 6 -> 7 -> 8).
 */
export function canUnlockLoadoutSlot(save: SaveData, slotIndex: number): boolean {
  const currentUnlocked = getUnlockedLoadoutSlots(save);
  if (slotIndex < DEFAULT_UNLOCKED_LOADOUT_SLOTS || slotIndex >= MAX_LOADOUT_SLOTS) {
    return false;
  }
  if (slotIndex !== currentUnlocked) {
    return false;
  }
  const cost = getLoadoutSlotUnlockCost(slotIndex + 1);
  return getAvailableStars(save) >= cost;
}

export function unlockLoadoutSlotInSave(
  save: SaveData,
  slotIndex: number
): SaveData {
  if (!canUnlockLoadoutSlot(save, slotIndex)) return save;
  const nextSlots = slotIndex + 1;
  const unlockedTowers = Array.isArray(save?.unlockedTowers)
    ? save.unlockedTowers
    : [];
  const nextLoadout = sanitizeEquippedLoadout(
    save?.equippedLoadout,
    unlockedTowers,
    nextSlots
  );
  return {
    ...save,
    unlockedLoadoutSlots: nextSlots,
    equippedLoadout: nextLoadout,
  };
}

export function updateEquippedLoadoutInSave(
  save: SaveData,
  nextLoadout: readonly (string | null)[]
): SaveData {
  const unlockedSlots = getUnlockedLoadoutSlots(save);
  const unlockedSet = new Set<string>([
    ...(Array.isArray(save?.unlockedTowers) ? save.unlockedTowers : []),
    ...(Array.isArray(save?.blackMarket?.blueprintUnlockedTowers)
      ? save.blackMarket.blueprintUnlockedTowers
      : []),
  ]);
  // Preserve intentional empty slots when editing inside Loadout, while strictly deduplicating
  const used = new Set<string>();
  const normalized: (string | null)[] = Array.from(
    { length: MAX_LOADOUT_SLOTS },
    (_, i) => {
      if (i >= unlockedSlots) return null;
      const id = nextLoadout[i];
      if (
        typeof id !== 'string' ||
        !hasOwn(TOWER_BY_ID, id) ||
        !isLoadoutTowerId(id) ||
        !unlockedSet.has(id) ||
        used.has(id)
      ) {
        return null;
      }
      used.add(id);
      return id;
    }
  );
  return {
    ...save,
    unlockedLoadoutSlots: unlockedSlots,
    equippedLoadout: normalized,
  };
}

export function areUpgradePrereqsMet(save: SaveData, nodeId: string): boolean {
  const node = hasOwn(UPGRADE_BY_ID, nodeId) ? UPGRADE_BY_ID[nodeId] : undefined;
  if (!node) return false;
  if (!node.requires || node.requires.length === 0) return true;
  for (const req of node.requires) {
    if (getUpgradeRank(save, req) < 1) return false;
  }
  return true;
}

export function canPurchaseUpgrade(save: SaveData, nodeId: string): boolean {
  const node = hasOwn(UPGRADE_BY_ID, nodeId) ? UPGRADE_BY_ID[nodeId] : undefined;
  if (!node) return false;
  const currentRank = getUpgradeRank(save, nodeId);
  if (
    typeof node.maxRank === 'number' &&
    Number.isFinite(node.maxRank) &&
    currentRank >= node.maxRank
  ) {
    return false;
  }
  if (!areUpgradePrereqsMet(save, nodeId)) return false;
  const nextCost = getUpgradeRankCost(node, currentRank);
  return getAvailableBiomass(save) >= nextCost;
}

export function buyUpgradeInSave(save: SaveData, nodeId: string): SaveData {
  if (!canPurchaseUpgrade(save, nodeId)) return save;
  const node = UPGRADE_BY_ID[nodeId];
  const currentRank = getUpgradeRank(save, nodeId);
  const nextCost = getUpgradeRankCost(node, currentRank);
  const prevRanks = isPlainObject(save?.upgradeRanks) ? save.upgradeRanks : {};
  return {
    ...save,
    biomassBank: Math.max(0, getAvailableBiomass(save) - nextCost),
    upgradeRanks: {
      ...prevRanks,
      [nodeId]: currentRank + 1,
    },
  };
}

/**
 * 1-tap Free Respec: refunds 100% of Biomass spent across ALL global Skills and
 * per-turret Biomass upgrades back into biomassBank while preserving all unlocked
 * towers, unlocked themes, and earned level stars.
 */
export function respecUpgradesInSave(save: SaveData): SaveData {
  const refund = getTotalBiomassSpent(save);
  const totalRanks =
    getTotalUpgradeRanks(save) + getTotalTurretUpgradeRanks(save);
  if (refund <= 0 && totalRanks === 0) return save;
  return {
    ...save,
    biomassBank: getAvailableBiomass(save) + refund,
    upgradeRanks: {},
    turretUpgradeRanks: {},
  };
}

function createEmptyTurretBonus(): TurretPermanentBonus {
  return {
    damageMult: 1,
    fireRateMult: 1,
    rangeMult: 1,
    splashRadiusMult: 1,
    burnDurationMult: 1,
    cryoPowerMult: 1,
    shredDurationMult: 1,
    shredAmountBonus: 0,
    bonusPierce: 0,
  };
}

export function computePlayerModifiers(save: SaveData): PlayerModifiers {
  let fireRatePct = 0;
  let damagePct = 0;
  let aoeRadiusPct = 0;
  let rangePct = 0;
  let startingCashPct = 0;
  let barricadeDiscountPct = 0;
  let slowDurationPct = 0;
  let statusMasteryPct = 0;
  let bountyPct = 0;
  let bonusBaseHpRaw = 0;
  let armorPierceBonus = 0;
  let biomassYieldPct = 0;
  let earlyWaveBonusPct = 0;

  const ranks = isPlainObject(save?.upgradeRanks) ? save.upgradeRanks : undefined;
  if (ranks) {
    for (const nodeId of Object.keys(ranks)) {
      const node = hasOwn(UPGRADE_BY_ID, nodeId)
        ? UPGRADE_BY_ID[nodeId]
        : undefined;
      if (!node) continue;
      const rank = getUpgradeRank(save, nodeId);
      if (rank <= 0) continue;
      const eff = computeSoftCappedEffectiveLevels(rank);
      const e = node.effect;
      fireRatePct += (e.fireRatePct ?? 0) * eff;
      damagePct += (e.damagePct ?? 0) * eff;
      aoeRadiusPct += (e.aoeRadiusPct ?? 0) * eff;
      rangePct += (e.rangePct ?? 0) * eff;
      startingCashPct += (e.startingCashPct ?? 0) * eff;
      barricadeDiscountPct += (e.barricadeDiscountPct ?? 0) * eff;
      slowDurationPct += (e.slowDurationPct ?? 0) * eff;
      statusMasteryPct += (e.statusMasteryPct ?? 0) * eff;
      bountyPct += (e.bountyPct ?? 0) * eff;
      bonusBaseHpRaw += (e.bonusBaseHp ?? 0) * eff;
      armorPierceBonus += (e.armorPierceBonus ?? 0) * eff;
      biomassYieldPct += (e.biomassYieldPct ?? 0) * eff;
      earlyWaveBonusPct += (e.earlyWaveBonusPct ?? 0) * eff;
    }
  }

  const turretBonuses: Record<string, TurretPermanentBonus> = {};
  const tRanks = isPlainObject(save?.turretUpgradeRanks)
    ? save.turretUpgradeRanks
    : undefined;
  if (tRanks) {
    for (const key of Object.keys(tRanks)) {
      const def = hasOwn(TURRET_UPGRADE_BY_KEY, key)
        ? TURRET_UPGRADE_BY_KEY[key]
        : undefined;
      if (!def) continue;
      const rank = getTurretUpgradeRank(save, key);
      if (rank <= 0) continue;
      const eff = computeSoftCappedEffectiveLevels(rank);
      const pct = (eff * def.perLevelPct) / 100;

      let bonus = turretBonuses[def.towerId];
      if (!bonus) {
        bonus = createEmptyTurretBonus();
        turretBonuses[def.towerId] = bonus;
      }

      if (def.trackId === 'damage') {
        bonus.damageMult += pct;
      } else if (def.trackId === 'fireRate') {
        bonus.fireRateMult += pct;
      } else if (def.trackId === 'special') {
        switch (def.specialKind) {
          case 'range':
            bonus.rangeMult += pct;
            break;
          case 'burnDuration':
            bonus.burnDurationMult += pct;
            break;
          case 'rangeAndSplash':
            bonus.rangeMult += pct;
            bonus.splashRadiusMult += pct;
            break;
          case 'cryoPower':
            bonus.cryoPowerMult += pct;
            break;
          case 'railSpecial':
            bonus.shredDurationMult += pct;
            bonus.shredAmountBonus = Math.min(0.25, bonus.shredAmountBonus + eff * 0.015);
            bonus.bonusPierce += Math.floor(eff / 4);
            break;
          case 'splashRadius':
            bonus.splashRadiusMult += pct;
            break;
          case 'teslaChain':
            bonus.rangeMult += pct;
            break;
          case 'acidMelt':
            bonus.splashRadiusMult += pct;
            bonus.shredDurationMult += pct;
            break;
          default:
            break;
        }
      }
    }
  }

  // Bounded Black Market Relics (max 3 equipped)
  const bm = sanitizeBlackMarketState(save?.blackMarket);
  let relicWaterDmgMult = 1;
  let relicWaterRangeMult = 1;
  let relicLongRangeMult = 1;
  let relicBurnAcidDotMult = 1;
  let relicMarkBonus = 0;
  let relicJammerPenalty: number | undefined;
  let relicEraCapBonus = 0;
  let relicThumperUnburrowStunBonus = 0;
  let relicOverwatchTowerId: string | null = null;
  let relicOverwatchCapBonus = 0;

  for (const relicId of bm.equippedRelics) {
    switch (relicId) {
      case 'field_calipers':
        rangePct += 0.05;
        break;
      case 'insulated_coils':
        statusMasteryPct += 0.06;
        slowDurationPct += 0.06;
        break;
      case 'seismic_sensor':
        aoeRadiusPct += 0.12;
        relicThumperUnburrowStunBonus = 0.25;
        break;
      case 'drydock_charter':
        relicWaterDmgMult = 1.1;
        relicWaterRangeMult = 1.1;
        break;
      case 'spotter_optics':
        relicMarkBonus = 0.08;
        relicLongRangeMult = 1.06;
        break;
      case 'thermite_primer':
        relicBurnAcidDotMult = 1.1;
        break;
      case 'faraday_cage':
        relicJammerPenalty = 0.25;
        break;
      case 'era_breaker':
        armorPierceBonus += 0.1;
        relicEraCapBonus = 25;
        break;
      case 'overwatch_core':
        relicOverwatchTowerId = bm.overwatchTargetTowerId;
        relicOverwatchCapBonus = OVERWATCH_CORE_HEADROOM_BONUS;
        break;
      case 'black_market_charter':
        biomassYieldPct += 0.12;
        startingCashPct += 0.08;
        break;
    }
  }

  return {
    fireRateMult: 1 + fireRatePct,
    damageMult: 1 + damagePct,
    aoeRadiusMult: 1 + aoeRadiusPct,
    rangeMult: 1 + rangePct,
    startingCashMult: 1 + startingCashPct,
    barricadeCostMult: Math.max(0.25, 1 - barricadeDiscountPct),
    slowDurationMult: 1 + slowDurationPct,
    statusMasteryMult: 1 + statusMasteryPct,
    bountyMult: 1 + bountyPct,
    bonusBaseHp: Math.round(bonusBaseHpRaw),
    armorPierceBonus: Math.min(0.85, armorPierceBonus),
    biomassYieldMult: 1 + biomassYieldPct,
    earlyWaveBonusMult: 1 + earlyWaveBonusPct,
    turretBonuses,
    relicWaterDmgMult,
    relicWaterRangeMult,
    relicLongRangeMult,
    relicBurnAcidDotMult,
    relicMarkBonus,
    relicJammerPenalty,
    relicEraCapBonus,
    relicThumperUnburrowStunBonus,
    relicOverwatchTowerId,
    relicOverwatchCapBonus,
  };
}

export function recordLevelVictory(
  save: SaveData,
  level: LevelDef,
  mode: GameMode,
  baseHp: number,
  maxBaseHp: number,
  elapsedSeconds: number,
  peakSwarm: number,
  biomassEarned = 0
): {
  nextSave: SaveData;
  starsEarnedThisRun: {
    normalClear: boolean;
    perfectHp: boolean;
    speedClear: boolean;
    hardcoreClear: boolean;
    endlessStar: boolean;
  };
  newStarsCount: number;
  newlyUnlockedThemes: ThemeId[];
} {
  const prev = getLevelRecord(save, level.id);
  const safeBio = toSafeNonNegInt(biomassEarned);
  const starsEarnedThisRun = {
    normalClear: true,
    perfectHp: baseHp >= maxBaseHp,
    speedClear: elapsedSeconds <= level.challenges.speedParSeconds,
    hardcoreClear: mode === 'hardcore',
    endlessStar:
      mode === 'endless' &&
      safeBio >= level.challenges.endlessBiomassThreshold,
  };

  const merged: LevelStarRecord = {
    normalClear: prev.normalClear || starsEarnedThisRun.normalClear,
    perfectHp: prev.perfectHp || starsEarnedThisRun.perfectHp,
    speedClear: prev.speedClear || starsEarnedThisRun.speedClear,
    hardcoreClear: prev.hardcoreClear || starsEarnedThisRun.hardcoreClear,
    endlessStar: prev.endlessStar || starsEarnedThisRun.endlessStar,
    bestClearSeconds:
      prev.bestClearSeconds === null
        ? Math.round(elapsedSeconds)
        : Math.min(prev.bestClearSeconds, Math.round(elapsedSeconds)),
    bestPeakSwarm: Math.max(prev.bestPeakSwarm, toSafeNonNegInt(peakSwarm)),
    bestBiomass: Math.max(prev.bestBiomass, safeBio),
  };

  const prevUnlockedThemes = getUnlockedThemes(save);
  const rewardTheme = getSectorThemeReward(level.id);
  const newlyUnlockedThemes: ThemeId[] = [];
  const nextUnlockedThemes = [...prevUnlockedThemes];
  if (rewardTheme && !prevUnlockedThemes.includes(rewardTheme)) {
    newlyUnlockedThemes.push(rewardTheme);
    nextUnlockedThemes.push(rewardTheme);
  }

  const newStarsCount = countLevelStars(merged) - countLevelStars(prev);
  const nextSave: SaveData = {
    ...save,
    unlockedThemes: nextUnlockedThemes,
    levelStars: {
      ...save.levelStars,
      [level.id]: merged,
    },
  };

  return { nextSave, starsEarnedThisRun, newStarsCount, newlyUnlockedThemes };
}

/**
 * Records a completed run (Victory, Defeat, or Retired Endless run):
 * - Banks 100% of harvested Biomass into persistent `biomassBank` (even on Defeat!)
 * - Updates 5-star progression (including Star 5 in Endless once biomass threshold is met)
 * - Records the run into the Top-5 Biomass High Score Board.
 */
export function updateAccountProfileInSave(
  save: SaveData,
  patch: { username?: string; avatarId?: AvatarId },
  adminMode = false
): SaveData {
  const current = sanitizeAccountProfile(save?.account);
  const nextAvatar =
    patch.avatarId &&
    (adminMode || isAvatarUnlocked(save, patch.avatarId))
      ? patch.avatarId
      : current.avatarId;
  const nextProfile: AccountProfile = sanitizeAccountProfile(
    {
      ...current,
      username: patch.username !== undefined ? patch.username : current.username,
      avatarId: nextAvatar,
      lastLocalSaveIso: new Date().toISOString(),
    },
    current.discriminator
  );
  return {
    ...save,
    account: nextProfile,
  };
}

export function updateCosmeticsInSave(
  save: SaveData,
  patch: Partial<EquippedCosmetics>
): SaveData {
  const current = sanitizeEquippedCosmetics(save?.cosmetics);
  return {
    ...save,
    cosmetics: sanitizeEquippedCosmetics({ ...current, ...patch }),
  };
}

export function recordRunCompletion(
  save: SaveData,
  params: {
    level: LevelDef;
    mode: GameMode;
    victory: boolean;
    baseHp: number;
    maxBaseHp: number;
    elapsedSeconds: number;
    waveReached: number;
    kills: number;
    biomassEarned: number;
    peakSwarm: number;
    bossKills?: number;
    rng?: () => number;
    dateIso?: string;
  }
): {
  nextSave: SaveData;
  starsEarnedThisRun: {
    normalClear: boolean;
    perfectHp: boolean;
    speedClear: boolean;
    hardcoreClear: boolean;
    endlessStar: boolean;
  };
  newStarsCount: number;
  newlyUnlockedThemes: ThemeId[];
  xpEarned: number;
  accountLevelBefore: number;
  accountLevelAfter: number;
  leveledUp: boolean;
  newlyUnlockedAvatars: AvatarId[];
  isPersonalBest: boolean;
  highScoreRank: number | null;
  earnedCrates: EarnedCrateDrop[];
} {
  const safeBiomass = toSafeNonNegInt(params.biomassEarned);
  const safeKills = toSafeNonNegInt(params.kills);
  const dateIso = params.dateIso ?? new Date().toISOString();
  const prevAccount = sanitizeAccountProfile(save?.account);
  const avatarsBefore = new Set<AvatarId>(getUnlockedAvatars(save));
  const accountLevelBefore = getAccountLevelInfo(prevAccount.xp).level;

  // Always bank harvested Biomass (Victory, Defeat, or Endless retire)
  let workingSave = bankBiomassInSave(save, safeBiomass);
  let starsEarnedThisRun = {
    normalClear: false,
    perfectHp: false,
    speedClear: false,
    hardcoreClear: false,
    endlessStar: false,
  };
  let newStarsCount = 0;
  let newlyUnlockedThemes: ThemeId[] = [];
  const earnedCrates: EarnedCrateDrop[] = [];

  if (params.level.isGenerated || params.level.isTutorial) {
    if (params.level.isTutorial && params.victory) {
      workingSave = completeTutorialInSave(workingSave);
    }
    const xpEarned = computeRunXpReward({
      victory: params.victory,
      mode: params.mode,
      waveReached: params.waveReached,
      kills: safeKills,
      newStarsCount: 0,
      perfectHp: params.victory && params.baseHp >= params.maxBaseHp,
      speedClear: false,
    });
    const nextXp = prevAccount.xp + xpEarned;
    const accountLevelAfter = getAccountLevelInfo(nextXp).level;
    workingSave = {
      ...workingSave,
      account: {
        ...prevAccount,
        xp: nextXp,
        lastLocalSaveIso: dateIso,
      },
    };
    const newlyUnlockedAvatars = getUnlockedAvatars(workingSave).filter(
      (id) => !avatarsBefore.has(id)
    );
    return {
      nextSave: workingSave,
      starsEarnedThisRun,
      newStarsCount: 0,
      newlyUnlockedThemes: [],
      xpEarned,
      accountLevelBefore,
      accountLevelAfter,
      leveledUp: accountLevelAfter > accountLevelBefore,
      newlyUnlockedAvatars,
      isPersonalBest: false,
      highScoreRank: null,
      earnedCrates,
    };
  }

  if (params.victory && params.mode !== 'endless') {
    const res = recordLevelVictory(
      workingSave,
      params.level,
      params.mode,
      params.baseHp,
      params.maxBaseHp,
      params.elapsedSeconds,
      params.peakSwarm,
      safeBiomass
    );
    workingSave = res.nextSave;
    starsEarnedThisRun = res.starsEarnedThisRun;
    newStarsCount = res.newStarsCount;
    newlyUnlockedThemes = res.newlyUnlockedThemes;

    // Earned Supply Crate Drops (Victory only — zero crates on Defeat to protect 2-run wall)
    const bm = sanitizeBlackMarketState(workingSave.blackMarket);
    const nextStash = { ...bm.crateStash };
    const nextClaimedSectors = [...bm.claimedSectorCrateIds];
    const nextClaimedBosses = [...bm.claimedBossCrateIds];
    const sectorTier = getSectorCrateTier(params.level.index);

    const hasBossInLevel = params.level.waves.some((w) =>
      w.groups.some((g) => Boolean(ENEMY_BY_ID[g.enemyType]?.isBoss))
    );
    const bossDefeated =
      params.bossKills !== undefined ? params.bossKills > 0 : hasBossInLevel;

    if (!nextClaimedSectors.includes(params.level.id)) {
      nextClaimedSectors.push(params.level.id);
      nextStash[sectorTier] += 1;
      earnedCrates.push({ tierId: sectorTier, reason: 'First Sector Clear' });
    }
    if (bossDefeated && !nextClaimedBosses.includes(params.level.id)) {
      nextClaimedBosses.push(params.level.id);
      nextStash[sectorTier] += 1;
      earnedCrates.push({ tierId: sectorTier, reason: 'First Heavy Metal Boss Kill' });
    }

    // Anti-exploit repeat clear roll: capped strictly at T1 (S1-4) or T2 (S5-10), never T3+
    if (earnedCrates.length === 0) {
      const r = (params.rng ?? Math.random)();
      if (params.level.index <= 3 && r < 0.18) {
        nextStash.t1 += 1;
        earnedCrates.push({ tierId: 't1', reason: 'Repeat Clear Bonus' });
      } else if (params.level.index >= 4 && r < 0.12) {
        nextStash.t2 += 1;
        earnedCrates.push({ tierId: 't2', reason: 'Repeat Clear Bonus' });
      }
    }

    if (earnedCrates.length > 0) {
      workingSave = {
        ...workingSave,
        blackMarket: {
          ...bm,
          crateStash: nextStash,
          claimedSectorCrateIds: nextClaimedSectors,
          claimedBossCrateIds: nextClaimedBosses,
        },
      };
    }
  } else {
    const prev = getLevelRecord(workingSave, params.level.id);
    const earnedEndless =
      params.mode === 'endless' &&
      safeBiomass >= params.level.challenges.endlessBiomassThreshold;
    starsEarnedThisRun.endlessStar = earnedEndless;

    const merged: LevelStarRecord = {
      ...prev,
      endlessStar: prev.endlessStar || earnedEndless,
      bestPeakSwarm: Math.max(prev.bestPeakSwarm, toSafeNonNegInt(params.peakSwarm)),
      bestBiomass: Math.max(prev.bestBiomass, safeBiomass),
    };
    newStarsCount = countLevelStars(merged) - countLevelStars(prev);
    workingSave = {
      ...workingSave,
      levelStars: {
        ...workingSave.levelStars,
        [params.level.id]: merged,
      },
    };
  }

  const xpEarned = computeRunXpReward({
    victory: params.victory,
    mode: params.mode,
    waveReached: params.waveReached,
    kills: safeKills,
    newStarsCount,
    perfectHp: starsEarnedThisRun.perfectHp,
    speedClear: starsEarnedThisRun.speedClear,
  });
  const nextXp = prevAccount.xp + xpEarned;
  const accountLevelAfter = getAccountLevelInfo(nextXp).level;
  workingSave = {
    ...workingSave,
    account: {
      ...prevAccount,
      xp: nextXp,
      lastLocalSaveIso: dateIso,
    },
  };
  const newlyUnlockedAvatars = getUnlockedAvatars(workingSave).filter(
    (id) => !avatarsBefore.has(id)
  );

  const scoreRes = recordHighScoreInSave(
    workingSave,
    params.level.id,
    params.mode,
    {
      biomass: safeBiomass,
      kills: safeKills,
      waveReached: toSafeNonNegInt(params.waveReached),
      dateIso,
      victory: params.victory,
    }
  );

  return {
    nextSave: scoreRes.nextSave,
    starsEarnedThisRun,
    newStarsCount,
    newlyUnlockedThemes,
    xpEarned,
    accountLevelBefore,
    accountLevelAfter,
    leveledUp: accountLevelAfter > accountLevelBefore,
    newlyUnlockedAvatars,
    isPersonalBest: scoreRes.isPersonalBest,
    highScoreRank: scoreRes.rank,
    earnedCrates,
  };
}

// =============================================================================
// BLACK MARKET 5-TIER SUPPLY CRATE MUTATORS (100% Biomass, Zero Real Money)
// =============================================================================

export interface OpenSupplyCrateOutcome {
  nextSave: SaveData;
  result: SupplyCrateRollResult;
}

function applySupplyCrateRoll(
  save: SaveData,
  tierId: SupplyCrateTierId,
  costBiomass: number,
  consumeStash: boolean,
  rng: () => number,
  triggeredPity = false
): OpenSupplyCrateOutcome {
  const available = getAvailableBiomass(save);
  const bm = sanitizeBlackMarketState(save.blackMarket);
  const result = rollSupplyCrate({ ...save, blackMarket: bm }, tierId, rng);

  const nextUnlockedTowers = Array.isArray(save.unlockedTowers) ? [...save.unlockedTowers] : [];
  const nextBlueprints = [...bm.blueprintUnlockedTowers];
  if (result.unlockedTowerId && TOWER_BY_ID[result.unlockedTowerId]) {
    if (!nextUnlockedTowers.includes(result.unlockedTowerId)) {
      nextUnlockedTowers.push(result.unlockedTowerId);
    }
    if (!nextBlueprints.includes(result.unlockedTowerId)) {
      nextBlueprints.push(result.unlockedTowerId);
    }
  }

  let nextUnlockedTraps = getUnlockedTrapBranches(save);
  const nextVouchers = [...bm.voucherUnlockedTrapBranches];
  if (result.unlockedTrapBranchId) {
    if (!nextUnlockedTraps.includes(result.unlockedTrapBranchId)) {
      nextUnlockedTraps = sanitizeUnlockedTrapBranches([
        ...nextUnlockedTraps,
        result.unlockedTrapBranchId,
      ]);
    }
    if (!nextVouchers.includes(result.unlockedTrapBranchId)) {
      nextVouchers.push(result.unlockedTrapBranchId);
    }
  }

  const nextRelicsOwned: Record<string, number> = { ...bm.relicsOwned };
  const nextEquippedRelics = [...bm.equippedRelics];
  if (result.unlockedRelicId && BLACK_MARKET_RELIC_BY_ID[result.unlockedRelicId]) {
    const prevCount = nextRelicsOwned[result.unlockedRelicId] ?? 0;
    nextRelicsOwned[result.unlockedRelicId] = prevCount + 1;
    if (prevCount === 0 && nextEquippedRelics.length < MAX_EQUIPPED_RELICS) {
      nextEquippedRelics.push(result.unlockedRelicId);
    }
  }
  const nextOwnedRelics = Object.keys(nextRelicsOwned) as BlackMarketRelicId[];

  const nextOwnedCosmetics = [...bm.ownedCosmetics];
  if (
    result.unlockedCosmeticId &&
    BLACK_MARKET_COSMETIC_BY_ID[result.unlockedCosmeticId] &&
    !nextOwnedCosmetics.includes(result.unlockedCosmeticId)
  ) {
    nextOwnedCosmetics.push(result.unlockedCosmeticId);
  }

  const nextStash = { ...bm.crateStash };
  if (consumeStash) {
    nextStash[tierId] = Math.max(0, nextStash[tierId] - 1);
  }

  // Persistent 20-roll pity counter: resets on ANY T4/T5 pull (natural or pity)
  const isHighTier = tierId === 't4' || tierId === 't5';
  const nextCrateRollsSinceHighTier = isHighTier
    ? 0
    : bm.crateRollsSinceHighTier + 1;

  // Apply Account XP drop directly to profile if rolled
  const prevAccount = sanitizeAccountProfile(save.account);
  let nextAccount = prevAccount;
  const accountLevelBefore = getAccountLevelInfo(prevAccount.xp).level;
  let accountLevelAfter = accountLevelBefore;
  if ((result.xpAwarded ?? 0) > 0) {
    const nextXp = prevAccount.xp + (result.xpAwarded ?? 0);
    accountLevelAfter = getAccountLevelInfo(nextXp).level;
    nextAccount = {
      ...prevAccount,
      xp: nextXp,
      lastLocalSaveIso: new Date().toISOString(),
    };
  }

  const nextBiomass = Math.max(0, available - costBiomass + result.totalBiomassAwarded);
  const nextOpenedByTier = {
    ...bm.openedByTier,
    [tierId]: bm.openedByTier[tierId] + 1,
  };

  const finalResult: SupplyCrateRollResult = {
    ...result,
    pityTriggered: triggeredPity,
    ...(result.xpAwarded
      ? {
          accountLevelBefore,
          accountLevelAfter,
          leveledUp: accountLevelAfter > accountLevelBefore,
        }
      : {}),
  };

  const nextSave: SaveData = {
    ...save,
    account: nextAccount,
    biomassBank: nextBiomass,
    unlockedTowers: nextUnlockedTowers,
    unlockedTrapBranches: nextUnlockedTraps,
    blackMarket: {
      ...bm,
      blueprintUnlockedTowers: nextBlueprints,
      voucherUnlockedTrapBranches: nextVouchers,
      ownedRelics: nextOwnedRelics,
      relicsOwned: nextRelicsOwned,
      equippedRelics: nextEquippedRelics,
      ownedCosmetics: nextOwnedCosmetics,
      crateStash: nextStash,
      crateRollsSinceHighTier: nextCrateRollsSinceHighTier,
      totalOpened: bm.totalOpened + 1,
      openedByTier: nextOpenedByTier,
    },
  };

  return { nextSave, result: finalResult };
}

export function openSupplyCrateInSave(
  save: SaveData,
  tierId: SupplyCrateTierId,
  rng: () => number = Math.random
): OpenSupplyCrateOutcome | null {
  const tierCosts: Record<SupplyCrateTierId, number> = {
    t1: 250,
    t2: 650,
    t3: 1500,
    t4: 3200,
    t5: 6500,
  };
  const cost = tierCosts[tierId];
  if (getAvailableBiomass(save) < cost) return null;
  return applySupplyCrateRoll(save, tierId, cost, false, rng, false);
}

/** Buys and rolls the single unified Black Market Supply Crate (750 Biomass across T1–T5 + 20-roll pity). */
export function openStandardSupplyCrateInSave(
  save: SaveData,
  rng: () => number = Math.random
): OpenSupplyCrateOutcome | null {
  if (getAvailableBiomass(save) < SINGLE_SUPPLY_CRATE_COST) return null;
  const bm = sanitizeBlackMarketState(save.blackMarket);
  const { tierId, triggeredPity } = rollSingleCrateTierWithPity(
    bm.crateRollsSinceHighTier,
    rng
  );
  return applySupplyCrateRoll(save, tierId, SINGLE_SUPPLY_CRATE_COST, false, rng, triggeredPity);
}

export function openStashedCrateInSave(
  save: SaveData,
  tierId: SupplyCrateTierId,
  rng: () => number = Math.random
): OpenSupplyCrateOutcome | null {
  const bm = sanitizeBlackMarketState(save.blackMarket);
  if (bm.crateStash[tierId] <= 0) return null;
  return applySupplyCrateRoll(save, tierId, 0, true, rng);
}

export function salvageDuplicateRelicInSave(
  save: SaveData,
  relicId: BlackMarketRelicId
): { nextSave: SaveData; biomassAwarded: number } | null {
  if (!BLACK_MARKET_RELIC_BY_ID[relicId]) return null;
  const bm = sanitizeBlackMarketState(save.blackMarket);
  const currentCount = bm.relicsOwned[relicId] ?? 0;
  // Never salvage the player's last remaining copy
  if (currentCount <= 1) return null;

  const biomassAwarded = getRelicSalvageValue(relicId);
  const nextRelicsOwned = {
    ...bm.relicsOwned,
    [relicId]: currentCount - 1,
  };
  const nextSave: SaveData = {
    ...save,
    biomassBank: getAvailableBiomass(save) + biomassAwarded,
    blackMarket: {
      ...bm,
      relicsOwned: nextRelicsOwned,
      ownedRelics: Object.keys(nextRelicsOwned) as BlackMarketRelicId[],
    },
  };
  return { nextSave, biomassAwarded };
}

export function toggleEquipRelicInSave(
  save: SaveData,
  relicId: BlackMarketRelicId
): SaveData {
  const bm = sanitizeBlackMarketState(save.blackMarket);
  if (!bm.ownedRelics.includes(relicId)) return save;
  const exists = bm.equippedRelics.includes(relicId);
  let nextEquipped: BlackMarketRelicId[];
  if (exists) {
    nextEquipped = bm.equippedRelics.filter((id) => id !== relicId);
  } else {
    if (bm.equippedRelics.length >= MAX_EQUIPPED_RELICS) {
      nextEquipped = [...bm.equippedRelics.slice(1), relicId];
    } else {
      nextEquipped = [...bm.equippedRelics, relicId];
    }
  }
  return {
    ...save,
    blackMarket: {
      ...bm,
      equippedRelics: nextEquipped,
    },
  };
}

export function setOverwatchTargetInSave(
  save: SaveData,
  towerId: string | null
): SaveData {
  const bm = sanitizeBlackMarketState(save.blackMarket);
  const validTarget =
    towerId && TOWER_BY_ID[towerId] && TOWER_BY_ID[towerId].placementType !== 'barricade'
      ? towerId
      : null;
  return {
    ...save,
    blackMarket: {
      ...bm,
      overwatchTargetTowerId: validTarget,
    },
  };
}

export function equipCrateCosmeticInSave(
  save: SaveData,
  cosmeticId: string | null
): SaveData {
  const bm = sanitizeBlackMarketState(save.blackMarket);
  const validId =
    cosmeticId && bm.ownedCosmetics.includes(cosmeticId) ? cosmeticId : null;
  return {
    ...save,
    blackMarket: {
      ...bm,
      equippedCrateCosmeticId: validId,
    },
  };
}

export function getLoadoutPresets(save: SaveData): (import('../config/types').LoadoutPreset | null)[] {
  const unlockedSlots = getUnlockedLoadoutSlots(save);
  const bm = sanitizeBlackMarketState(save?.blackMarket);
  const unlockedTowers = Array.from(
    new Set([
      ...(Array.isArray(save?.unlockedTowers) ? save.unlockedTowers : []),
      ...bm.blueprintUnlockedTowers,
    ])
  );
  return sanitizeLoadoutPresets(
    save?.loadoutPresets,
    unlockedTowers,
    unlockedSlots,
    bm.ownedRelics
  );
}

export function saveLoadoutPresetInSave(
  save: SaveData,
  presetIndex: number,
  customName?: string
): SaveData {
  if (presetIndex < 0 || presetIndex >= LOADOUT_PRESET_COUNT) return save;
  const unlockedSlots = getUnlockedLoadoutSlots(save);
  const bm = sanitizeBlackMarketState(save?.blackMarket);
  const unlockedTowers = Array.from(
    new Set([
      ...(Array.isArray(save?.unlockedTowers) ? save.unlockedTowers : []),
      ...bm.blueprintUnlockedTowers,
    ])
  );
  const currentTowers = sanitizeEquippedLoadout(
    save?.equippedLoadout ?? [],
    unlockedTowers,
    unlockedSlots
  );
  const currentPresets = getLoadoutPresets(save);
  const existingName = currentPresets[presetIndex]?.name;
  const rawName =
    typeof customName === 'string' && customName.trim().length > 0
      ? customName.trim().slice(0, 20)
      : existingName && existingName.trim().length > 0
      ? existingName
      : `Preset ${presetIndex + 1}`;

  const nextPresets = [...currentPresets];
  nextPresets[presetIndex] = {
    name: rawName,
    towers: currentTowers,
    relics: [...bm.equippedRelics],
  };

  return {
    ...save,
    loadoutPresets: nextPresets,
  };
}

export function applyLoadoutPresetInSave(
  save: SaveData,
  presetIndex: number
): SaveData {
  if (presetIndex < 0 || presetIndex >= LOADOUT_PRESET_COUNT) return save;
  const presets = getLoadoutPresets(save);
  const preset = presets[presetIndex];
  if (!preset) return save;

  const bm = sanitizeBlackMarketState(save?.blackMarket);
  const nextSaveWithTowers = updateEquippedLoadoutInSave(save, preset.towers);
  const validRelics = preset.relics
    .filter((id) => bm.ownedRelics.includes(id))
    .slice(0, MAX_EQUIPPED_RELICS);

  return {
    ...nextSaveWithTowers,
    blackMarket: {
      ...bm,
      equippedRelics: validRelics,
    },
  };
}

export function clearLoadoutPresetInSave(
  save: SaveData,
  presetIndex: number
): SaveData {
  if (presetIndex < 0 || presetIndex >= LOADOUT_PRESET_COUNT) return save;
  const nextPresets = [...getLoadoutPresets(save)];
  nextPresets[presetIndex] = null;
  return {
    ...save,
    loadoutPresets: nextPresets,
  };
}


