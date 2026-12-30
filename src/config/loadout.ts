import { TOWER_BY_ID, TOWER_DEFS } from './towers';

/** Maximum number of turret slots on the in-match loadout bar. */
export const MAX_LOADOUT_SLOTS = 8;

/** Slots 1–4 are unlocked by default for every player. */
export const DEFAULT_UNLOCKED_LOADOUT_SLOTS = 4;

/**
 * Star unlock costs for extra loadout slots 5–8 (1-based slot numbers).
 * Total: 14★ across all four extra slots.
 */
export const LOADOUT_SLOT_STAR_COSTS: Readonly<Record<number, number>> = {
  5: 2,
  6: 3,
  7: 4,
  8: 5,
};

/** Deployable turrets eligible for the player's loadout bar & Mini Armoury (excludes map Trap Slots). */
export const LOADOUT_TOWER_DEFS = TOWER_DEFS.filter(
  (t) => t.placementType !== 'barricade'
);

export function isLoadoutTowerId(towerId: string): boolean {
  const def = TOWER_BY_ID[towerId];
  return Boolean(def && def.placementType !== 'barricade');
}

/** Default starter deployable turrets equipped in Slots 1–3 (all unlocked by default, excluding map Trap Slots). */
export const DEFAULT_LOADOUT_TOWER_IDS: readonly string[] = LOADOUT_TOWER_DEFS.filter(
  (t) => t.unlockedByDefault
)
  .slice(0, DEFAULT_UNLOCKED_LOADOUT_SLOTS)
  .map((t) => t.id);

export function getLoadoutSlotUnlockCost(slotNumber1Based: number): number {
  if (slotNumber1Based <= DEFAULT_UNLOCKED_LOADOUT_SLOTS) return 0;
  if (slotNumber1Based > MAX_LOADOUT_SLOTS) return 0;
  return LOADOUT_SLOT_STAR_COSTS[slotNumber1Based] ?? 0;
}

export function sanitizeUnlockedLoadoutSlots(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_UNLOCKED_LOADOUT_SLOTS;
  }
  return Math.max(
    DEFAULT_UNLOCKED_LOADOUT_SLOTS,
    Math.min(MAX_LOADOUT_SLOTS, Math.floor(raw))
  );
}

/**
 * Computes total Stars spent unlocking loadout slots 5..`unlockedSlots`.
 */
export function getStarsSpentOnLoadoutSlotCount(unlockedSlots: number): number {
  const safeCount = sanitizeUnlockedLoadoutSlots(unlockedSlots);
  let total = 0;
  for (let slot = DEFAULT_UNLOCKED_LOADOUT_SLOTS + 1; slot <= safeCount; slot++) {
    total += getLoadoutSlotUnlockCost(slot);
  }
  return total;
}

export function createDefaultEquippedLoadout(
  unlockedTowers: readonly string[] = DEFAULT_LOADOUT_TOWER_IDS,
  unlockedSlots: number = DEFAULT_UNLOCKED_LOADOUT_SLOTS
): (string | null)[] {
  const safeSlots = sanitizeUnlockedLoadoutSlots(unlockedSlots);
  const unlockedSet = new Set<string>(unlockedTowers);
  const slots: (string | null)[] = Array.from(
    { length: MAX_LOADOUT_SLOTS },
    () => null
  );
  const used = new Set<string>();

  const candidates = [
    ...DEFAULT_LOADOUT_TOWER_IDS,
    ...unlockedTowers,
  ];
  let idx = 0;
  for (const id of candidates) {
    if (idx >= safeSlots) break;
    if (!unlockedSet.has(id) || used.has(id) || !isLoadoutTowerId(id)) continue;
    slots[idx] = id;
    used.add(id);
    idx += 1;
  }
  return slots;
}

/**
 * Safely normalizes an equipped loadout array from localStorage/save data:
 * - Always returns exact length `MAX_LOADOUT_SLOTS` (8)
 * - Clears any slot index >= `unlockedSlots`
 * - Removes unknown, locked, or non-loadout (e.g. map Trap Slot / barricade) IDs
 * - Strictly deduplicates (never allows two copies of the same turret)
 * - Falls back to starter unlocked turrets ONLY when `raw` is missing/corrupted (not an array),
 *   so players can intentionally sit at 0 equipped turrets in the Mini Armoury while editing.
 */
export function sanitizeEquippedLoadout(
  raw: unknown,
  unlockedTowers: readonly string[],
  unlockedSlots: number
): (string | null)[] {
  const safeSlots = sanitizeUnlockedLoadoutSlots(unlockedSlots);
  if (!Array.isArray(raw)) {
    return createDefaultEquippedLoadout(unlockedTowers, safeSlots);
  }

  const unlockedSet = new Set<string>(unlockedTowers);
  const used = new Set<string>();
  const result: (string | null)[] = Array.from(
    { length: MAX_LOADOUT_SLOTS },
    () => null
  );

  for (let i = 0; i < safeSlots; i++) {
    const val = raw[i];
    if (typeof val !== 'string') continue;
    if (!Object.prototype.hasOwnProperty.call(TOWER_BY_ID, val)) continue;
    if (!isLoadoutTowerId(val)) continue;
    if (!unlockedSet.has(val)) continue;
    if (used.has(val)) continue;
    result[i] = val;
    used.add(val);
  }

  return result;
}

/**
 * Assigns `towerId` into `targetSlotIndex` with strict zero-duplicate guarantees:
 * - If `towerId` is already equipped in another unlocked slot, the two slots cleanly swap.
 * - Otherwise `towerId` replaces whatever was in `targetSlotIndex`.
 */
export function assignTowerToLoadoutSlot(
  loadout: readonly (string | null)[],
  targetSlotIndex: number,
  towerId: string,
  unlockedSlots: number,
  unlockedTowers: readonly string[]
): (string | null)[] {
  const safeSlots = sanitizeUnlockedLoadoutSlots(unlockedSlots);
  if (targetSlotIndex < 0 || targetSlotIndex >= safeSlots) {
    return [...loadout];
  }
  if (!unlockedTowers.includes(towerId) || !isLoadoutTowerId(towerId)) {
    return [...loadout];
  }
  const next = sanitizeEquippedLoadout(loadout, unlockedTowers, safeSlots);
  const existingIdx = next.findIndex((id, idx) => idx < safeSlots && id === towerId);
  if (existingIdx === targetSlotIndex) {
    return next;
  }
  if (existingIdx !== -1) {
    const displaced = next[targetSlotIndex];
    next[targetSlotIndex] = towerId;
    next[existingIdx] = displaced;
    return next;
  }
  next[targetSlotIndex] = towerId;
  return next;
}

/**
 * Swaps two unlocked loadout slots cleanly (never duplicates or touches locked slots).
 */
export function swapLoadoutSlots(
  loadout: readonly (string | null)[],
  fromIndex: number,
  toIndex: number,
  unlockedSlots: number,
  unlockedTowers: readonly string[]
): (string | null)[] {
  const safeSlots = sanitizeUnlockedLoadoutSlots(unlockedSlots);
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= safeSlots ||
    toIndex >= safeSlots
  ) {
    return [...loadout];
  }
  const next = sanitizeEquippedLoadout(loadout, unlockedTowers, safeSlots);
  const tmp = next[fromIndex];
  next[fromIndex] = next[toIndex];
  next[toIndex] = tmp;
  return next;
}

/**
 * Removes a turret from `slotIndex` (setting it to `null`).
 */
export function clearLoadoutSlot(
  loadout: readonly (string | null)[],
  slotIndex: number,
  unlockedSlots: number,
  unlockedTowers: readonly string[]
): (string | null)[] {
  const safeSlots = sanitizeUnlockedLoadoutSlots(unlockedSlots);
  if (slotIndex < 0 || slotIndex >= safeSlots) return [...loadout];
  const next: (string | null)[] = Array.from(
    { length: MAX_LOADOUT_SLOTS },
    (_, i) => (i < safeSlots ? loadout[i] ?? null : null)
  );
  // Keep valid unique IDs without auto-refilling so user can clear a slot intentionally
  const used = new Set<string>();
  for (let i = 0; i < safeSlots; i++) {
    const id = next[i];
    if (
      typeof id !== 'string' ||
      !unlockedTowers.includes(id) ||
      !isLoadoutTowerId(id) ||
      used.has(id)
    ) {
      next[i] = null;
    } else {
      used.add(id);
    }
  }
  next[slotIndex] = null;
  return next;
}

/**
 * Returns the compact ordered list of non-empty turret IDs currently equipped.
 */
export function getEquippedTowerIds(
  loadout: readonly (string | null)[],
  unlockedSlots: number
): string[] {
  const safeSlots = sanitizeUnlockedLoadoutSlots(unlockedSlots);
  const seen = new Set<string>();
  const out: string[] = [];
  for (let i = 0; i < safeSlots; i++) {
    const id = loadout[i];
    if (typeof id === 'string' && !seen.has(id) && isLoadoutTowerId(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export interface ToggleLoadoutResult {
  nextLoadout: (string | null)[];
  action: 'equipped' | 'removed' | 'full' | 'ignored';
  slotIndex: number;
}

/**
 * Tap/Click-to-toggle helper (`v0.12.1-alpha`):
 * - If `towerId` is already equipped in an unlocked slot, removes it and frees that slot.
 * - Otherwise equips `towerId` into the first open unlocked slot.
 * - If every unlocked slot is already filled, returns `action: 'full'` without mutating.
 * - Strictly prevents duplicate turrets and excludes map Trap Slots.
 */
export function toggleTowerInLoadout(
  loadout: readonly (string | null)[],
  towerId: string,
  unlockedSlots: number,
  unlockedTowers: readonly string[]
): ToggleLoadoutResult {
  const safeSlots = sanitizeUnlockedLoadoutSlots(unlockedSlots);
  const normalized: (string | null)[] = Array.from(
    { length: MAX_LOADOUT_SLOTS },
    (_, i) => (i < safeSlots ? loadout[i] ?? null : null)
  );
  // Deduplicate existing entries defensively without auto-refilling empties
  const used = new Set<string>();
  for (let i = 0; i < safeSlots; i++) {
    const id = normalized[i];
    if (
      typeof id !== 'string' ||
      !unlockedTowers.includes(id) ||
      !isLoadoutTowerId(id) ||
      used.has(id)
    ) {
      normalized[i] = null;
    } else {
      used.add(id);
    }
  }

  if (!unlockedTowers.includes(towerId) || !isLoadoutTowerId(towerId)) {
    return { nextLoadout: normalized, action: 'ignored', slotIndex: -1 };
  }

  const existingIdx = normalized.findIndex(
    (id, i) => i < safeSlots && id === towerId
  );
  if (existingIdx !== -1) {
    normalized[existingIdx] = null;
    return { nextLoadout: normalized, action: 'removed', slotIndex: existingIdx };
  }

  const firstEmptyIdx = normalized.findIndex(
    (id, i) => i < safeSlots && id === null
  );
  if (firstEmptyIdx === -1) {
    return { nextLoadout: normalized, action: 'full', slotIndex: -1 };
  }

  normalized[firstEmptyIdx] = towerId;
  return { nextLoadout: normalized, action: 'equipped', slotIndex: firstEmptyIdx };
}

/**
 * Single deployment validation rule (`v0.18.3-alpha`):
 * Any combination of unlocked combat turrets with >= 1 turret of any kind equipped can deploy.
 * Never requires `vulcan` or slot 0 to be filled; trailing or intermediate empty slots are allowed.
 */
export function canDeployLoadout(
  loadout: readonly (string | null)[] | undefined | null,
  unlockedSlots: number,
  unlockedTowers: readonly string[]
): boolean {
  if (!Array.isArray(loadout)) return false;
  const safeSlots = sanitizeUnlockedLoadoutSlots(unlockedSlots);
  const unlockedSet = new Set<string>(unlockedTowers);
  for (let i = 0; i < safeSlots; i++) {
    const id = loadout[i];
    if (typeof id === 'string' && unlockedSet.has(id) && isLoadoutTowerId(id)) {
      return true;
    }
  }
  return false;
}

/** Number of quick-swap Loadout Presets persisted inside SaveData / SF1: codes. */
export const LOADOUT_PRESET_COUNT = 3;

export function createEmptyLoadoutPresets(): (import('./types').LoadoutPreset | null)[] {
  return Array.from({ length: LOADOUT_PRESET_COUNT }, () => null);
}

/**
 * Safely sanitizes persisted quick-swap Loadout Presets:
 * - Always returns exact length `LOADOUT_PRESET_COUNT` (3)
 * - Sanitizes turret slots via `sanitizeEquippedLoadout` (when array is provided) without forcing default starter fill
 * - Filters `relics` against owned valid Black Market Relics (max 3, deduplicated)
 */
export function sanitizeLoadoutPresets(
  raw: unknown,
  unlockedTowers: readonly string[],
  unlockedSlots: number,
  ownedRelics: readonly import('./types').BlackMarketRelicId[] = []
): (import('./types').LoadoutPreset | null)[] {
  if (!Array.isArray(raw)) {
    return createEmptyLoadoutPresets();
  }
  const safeSlots = sanitizeUnlockedLoadoutSlots(unlockedSlots);
  const ownedRelicSet = new Set<string>(ownedRelics);

  return Array.from({ length: LOADOUT_PRESET_COUNT }, (_, idx) => {
    const entry = raw[idx];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return null;
    }
    const rec = entry as {
      name?: unknown;
      towers?: unknown;
      relics?: unknown;
    };
    if (!Array.isArray(rec.towers)) {
      return null;
    }
    const towers = sanitizeEquippedLoadout(rec.towers, unlockedTowers, safeSlots);
    const seenRelics = new Set<import('./types').BlackMarketRelicId>();
    const relics: import('./types').BlackMarketRelicId[] = [];
    if (Array.isArray(rec.relics)) {
      for (const r of rec.relics) {
        if (
          typeof r === 'string' &&
          ownedRelicSet.has(r) &&
          !seenRelics.has(r as import('./types').BlackMarketRelicId) &&
          relics.length < 3
        ) {
          const typed = r as import('./types').BlackMarketRelicId;
          seenRelics.add(typed);
          relics.push(typed);
        }
      }
    }
    const rawName = typeof rec.name === 'string' ? rec.name.trim() : '';
    const name = rawName.length > 0 ? rawName.slice(0, 20) : `Preset ${idx + 1}`;
    return {
      name,
      towers,
      relics,
    };
  });
}

