import {
  AccountProfile,
  AvatarId,
  CloudAuthProviderId,
  GameMode,
  SaveData,
} from './types';

export type AvatarUnlockType = 'default' | 'sector' | 'hardcore' | 'perfect' | 'level';

export interface AvatarDef {
  id: AvatarId;
  name: string;
  unlockType: AvatarUnlockType;
  unlockSectorId?: string;
  unlockLevel?: number;
  unlockLabel: string;
  bg: string;
  accent: string;
  secondary: string;
}

export const DEFAULT_AVATAR_ID: AvatarId = 'avatar_vanguard';
export const DEFAULT_USERNAME = 'Commander';
export const MAX_USERNAME_LENGTH = 18;

/**
 * 16 crisp built-in vector avatars (10 immediately selectable defaults + 6 unlockable rewards).
 * Zero external image assets.
 */
export const AVATAR_DEFS: readonly AvatarDef[] = [
  // 10 Default Avatars
  {
    id: 'avatar_vanguard',
    name: 'Vanguard',
    unlockType: 'default',
    unlockLabel: 'Default',
    bg: '#1e293b',
    accent: '#f97316',
    secondary: '#fde68a',
  },
  {
    id: 'avatar_shield',
    name: 'Bulwark',
    unlockType: 'default',
    unlockLabel: 'Default',
    bg: '#0f2940',
    accent: '#38bdf8',
    secondary: '#e0f2fe',
  },
  {
    id: 'avatar_crosshair',
    name: 'Marksman',
    unlockType: 'default',
    unlockLabel: 'Default',
    bg: '#18241d',
    accent: '#4ade80',
    secondary: '#bbf7d0',
  },
  {
    id: 'avatar_flame',
    name: 'Pyro',
    unlockType: 'default',
    unlockLabel: 'Default',
    bg: '#2c120d',
    accent: '#fb923c',
    secondary: '#fef08a',
  },
  {
    id: 'avatar_bolt',
    name: 'Arc Coil',
    unlockType: 'default',
    unlockLabel: 'Default',
    bg: '#131d36',
    accent: '#60a5fa',
    secondary: '#e0f2fe',
  },
  {
    id: 'avatar_anchor',
    name: 'Gunboat',
    unlockType: 'default',
    unlockLabel: 'Default',
    bg: '#0b2530',
    accent: '#22d3ee',
    secondary: '#a5f3fc',
  },
  {
    id: 'avatar_bio',
    name: 'Bio-Tech',
    unlockType: 'default',
    unlockLabel: 'Default',
    bg: '#142611',
    accent: '#84cc16',
    secondary: '#ecfccb',
  },
  {
    id: 'avatar_radar',
    name: 'Relay',
    unlockType: 'default',
    unlockLabel: 'Default',
    bg: '#0c2424',
    accent: '#14b8a6',
    secondary: '#99f6e4',
  },
  {
    id: 'avatar_mortar',
    name: 'Artillery',
    unlockType: 'default',
    unlockLabel: 'Default',
    bg: '#262013',
    accent: '#f59e0b',
    secondary: '#fde68a',
  },
  {
    id: 'avatar_skull',
    name: 'Reaper',
    unlockType: 'default',
    unlockLabel: 'Default',
    bg: '#27111a',
    accent: '#fb7185',
    secondary: '#ffe4e6',
  },

  // 6 Unlockable Challenge / Level Avatars
  {
    id: 'avatar_sector1',
    name: 'Bridgehead Crest',
    unlockType: 'sector',
    unlockSectorId: 'lvl_1',
    unlockLabel: 'Clear Sector 1',
    bg: '#241a0d',
    accent: '#fbbf24',
    secondary: '#fef3c7',
  },
  {
    id: 'avatar_sector5',
    name: 'Drydock Admiral',
    unlockType: 'sector',
    unlockSectorId: 'lvl_5',
    unlockLabel: 'Clear Sector 5',
    bg: '#0f1e3a',
    accent: '#38bdf8',
    secondary: '#7dd3fc',
  },
  {
    id: 'avatar_sector10',
    name: 'Black Site Zero',
    unlockType: 'sector',
    unlockSectorId: 'lvl_10',
    unlockLabel: 'Clear Sector 10',
    bg: '#171207',
    accent: '#eab308',
    secondary: '#fef08a',
  },
  {
    id: 'avatar_hardcore',
    name: 'Iron Vanguard',
    unlockType: 'hardcore',
    unlockLabel: 'Clear any Sector on Hardcore',
    bg: '#2b0d14',
    accent: '#f43f5e',
    secondary: '#fecdd3',
  },
  {
    id: 'avatar_perfect',
    name: 'Zero-Leak Star',
    unlockType: 'perfect',
    unlockLabel: 'Earn Perfect HP on any Sector',
    bg: '#0c2419',
    accent: '#10b981',
    secondary: '#a7f3d0',
  },
  {
    id: 'avatar_rank5',
    name: 'Veteran Badge',
    unlockType: 'level',
    unlockLevel: 5,
    unlockLabel: 'Reach Account Level 5',
    bg: '#1e1033',
    accent: '#a855f7',
    secondary: '#f5d0fe',
  },
] as const;

export const AVATAR_BY_ID: Record<AvatarId, AvatarDef> = Object.fromEntries(
  AVATAR_DEFS.map((a) => [a.id, a])
) as Record<AvatarId, AvatarDef>;

export const DEFAULT_AVATAR_IDS: readonly AvatarId[] = AVATAR_DEFS.filter(
  (a) => a.unlockType === 'default'
).map((a) => a.id);

export function isAvatarId(value: unknown): value is AvatarId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(AVATAR_BY_ID, value)
  );
}

export function getAvatarDef(value: unknown): AvatarDef {
  return isAvatarId(value) ? AVATAR_BY_ID[value] : AVATAR_BY_ID[DEFAULT_AVATAR_ID];
}

export function sanitizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_USERNAME;
  const cleaned = raw.replace(/[^\w\s\-'.]/g, '').replace(/\s+/g, ' ').trim();
  if (cleaned.length === 0) return DEFAULT_USERNAME;
  return cleaned.slice(0, MAX_USERNAME_LENGTH);
}

export function generateDiscriminator(seed?: number): string {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    const num = 1000 + (Math.abs(Math.floor(seed)) % 9000);
    return String(num);
  }
  return String(1000 + Math.floor(Math.random() * 9000));
}

function sanitizeDiscriminator(raw: unknown, fallback?: string): string {
  if (typeof raw === 'string' && /^\d{4}$/.test(raw)) {
    return raw;
  }
  if (typeof fallback === 'string' && /^\d{4}$/.test(fallback)) {
    return fallback;
  }
  return generateDiscriminator();
}

export function formatPlayerTag(
  account: Pick<AccountProfile, 'username' | 'discriminator'>
): string {
  const safeName = sanitizeUsername(account?.username);
  const safeDisc = sanitizeDiscriminator(account?.discriminator, '1000');
  return `${safeName}#${safeDisc}`;
}

// =============================================================================
// COSMETIC XP & LEVEL CURVE (ZERO GAMEPLAY STAT BONUSES)
// =============================================================================

export interface AccountLevelInfo {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
  totalXp: number;
  title: string;
}

export function computeXpForNextLevel(level: number): number {
  const safeLvl = Math.max(1, Math.floor(level));
  return Math.round(200 + (safeLvl - 1) * 120 + Math.pow(safeLvl - 1, 1.35) * 25);
}

export function getAccountRankTitle(level: number): string {
  if (level >= 30) return 'Supreme Marshal';
  if (level >= 20) return 'High Commander';
  if (level >= 15) return 'Sector General';
  if (level >= 10) return 'Strike Colonel';
  if (level >= 7) return 'Field Major';
  if (level >= 5) return 'Veteran Captain';
  if (level >= 3) return 'Tactical Sergeant';
  return 'Field Recruit';
}

export function getAccountLevelInfo(totalXp: number): AccountLevelInfo {
  const safeTotal =
    typeof totalXp === 'number' && Number.isFinite(totalXp)
      ? Math.max(0, Math.floor(totalXp))
      : 0;
  let level = 1;
  let remaining = safeTotal;
  let needed = computeXpForNextLevel(level);
  while (remaining >= needed && level < 999) {
    remaining -= needed;
    level += 1;
    needed = computeXpForNextLevel(level);
  }
  const progressPct =
    needed > 0 ? Math.max(0, Math.min(100, Math.round((remaining / needed) * 100))) : 100;
  return {
    level,
    currentLevelXp: remaining,
    nextLevelXp: needed,
    progressPct,
    totalXp: safeTotal,
    title: getAccountRankTitle(level),
  };
}

export function computeRunXpReward(params: {
  victory: boolean;
  mode: GameMode;
  waveReached: number;
  kills: number;
  newStarsCount: number;
  perfectHp: boolean;
  speedClear: boolean;
}): number {
  const waves = Math.max(0, Math.floor(params.waveReached));
  const kills = Math.max(0, Math.floor(params.kills));
  const newStars = Math.max(0, Math.floor(params.newStarsCount));
  let xp = waves * 18 + Math.round(kills * 0.65);
  if (params.victory) xp += 140;
  if (params.mode === 'hardcore') xp = Math.round(xp * 1.25);
  else if (params.mode === 'endless') xp = Math.round(xp * 1.15);
  xp += newStars * 60;
  if (params.perfectHp) xp += 75;
  if (params.speedClear) xp += 50;
  return Math.max(0, Math.round(xp));
}

export function getUnlockedAvatars(save: SaveData): AvatarId[] {
  const unlocked = new Set<AvatarId>(DEFAULT_AVATAR_IDS);
  const stars = save?.levelStars ?? {};
  const records = Object.values(stars);
  const hasAnyHardcore = records.some((r) => Boolean(r?.hardcoreClear));
  const hasAnyPerfect = records.some((r) => Boolean(r?.perfectHp));
  const levelInfo = getAccountLevelInfo(save?.account?.xp ?? 0);

  for (const avatar of AVATAR_DEFS) {
    if (avatar.unlockType === 'default') continue;
    if (avatar.unlockType === 'sector' && avatar.unlockSectorId) {
      if (stars[avatar.unlockSectorId]?.normalClear) {
        unlocked.add(avatar.id);
      }
    } else if (avatar.unlockType === 'hardcore' && hasAnyHardcore) {
      unlocked.add(avatar.id);
    } else if (avatar.unlockType === 'perfect' && hasAnyPerfect) {
      unlocked.add(avatar.id);
    } else if (
      avatar.unlockType === 'level' &&
      typeof avatar.unlockLevel === 'number' &&
      levelInfo.level >= avatar.unlockLevel
    ) {
      unlocked.add(avatar.id);
    }
  }
  return Array.from(unlocked);
}

export function isAvatarUnlocked(save: SaveData, avatarId: AvatarId): boolean {
  return getUnlockedAvatars(save).includes(avatarId);
}

function isValidCloudProvider(val: unknown): val is CloudAuthProviderId {
  return val === 'local' || val === 'google' || val === 'apple';
}

export function sanitizeAccountProfile(
  raw: unknown,
  fallbackDiscriminator?: string
): AccountProfile {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      username: DEFAULT_USERNAME,
      discriminator: sanitizeDiscriminator(undefined, fallbackDiscriminator),
      avatarId: DEFAULT_AVATAR_ID,
      xp: 0,
      cloudProvider: 'local',
      lastLocalSaveIso: null,
    };
  }
  const obj = raw as Record<string, unknown>;
  return {
    username: sanitizeUsername(obj.username),
    discriminator: sanitizeDiscriminator(obj.discriminator, fallbackDiscriminator),
    avatarId: isAvatarId(obj.avatarId) ? obj.avatarId : DEFAULT_AVATAR_ID,
    xp:
      typeof obj.xp === 'number' && Number.isFinite(obj.xp)
        ? Math.max(0, Math.floor(obj.xp))
        : 0,
    cloudProvider: isValidCloudProvider(obj.cloudProvider) ? obj.cloudProvider : 'local',
    lastLocalSaveIso:
      typeof obj.lastLocalSaveIso === 'string' && obj.lastLocalSaveIso.length > 0
        ? obj.lastLocalSaveIso
        : null,
  };
}
