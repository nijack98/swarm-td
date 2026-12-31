/**
 * Single Source of Truth for player-facing distance/radius display formatting.
 *
 * Strictly display-only — never modifies underlying world-space simulation values.
 * Anchored to the real tactical grid cell size (`TACTICAL_TILE_SIZE = ROAD_TILE_SIZE = 50`)
 * and road lane width (`PATH_VISUAL_WIDTH = LANE_VISUAL_WIDTH = 42`).
 */

export const WORLD_TILE_SIZE = 50;
export const WORLD_LANE_WIDTH = 42;

export type RadiusSizeTier =
  | 'Pinpoint'
  | 'Tight'
  | 'Small'
  | 'Medium'
  | 'Wide'
  | 'Massive'
  | 'Full-Lane';

/** Convert raw internal world units into tactical grid tiles (unrounded). */
export function unitsToTiles(units: number): number {
  if (!Number.isFinite(units)) return 0;
  return units / WORLD_TILE_SIZE;
}

/** Format a tile count cleanly (nearest 0.1, trimming trailing `.0`). */
function formatRoundedTileValue(tiles: number): string {
  const rounded = Math.round(tiles * 10) / 10;
  if (Math.abs(rounded - Math.round(rounded)) < 0.001) {
    return `${Math.round(rounded)}`;
  }
  return rounded.toFixed(1);
}

/**
 * Format a raw world-space distance/radius into player-readable tactical tiles.
 * Examples:
 * - `0` -> `'0 tiles'`
 * - `50` -> `'1 tile'`
 * - `68` -> `'~1.4 tiles'`
 * - `120` -> `'~2.4 tiles'`
 */
export function formatDistanceTiles(
  units: number,
  opts?: { approx?: boolean }
): string {
  if (!Number.isFinite(units) || units <= 0) {
    return '0 tiles';
  }
  const raw = unitsToTiles(units);
  const rounded = Math.round(raw * 10) / 10;
  const approxPrefix =
    opts?.approx === false
      ? ''
      : Math.abs(rounded - raw) > 0.001 || opts?.approx === true
        ? '~'
        : '';
  const numStr = formatRoundedTileValue(raw);
  const unitWord = Math.abs(rounded - 1) < 0.001 ? 'tile' : 'tiles';
  return `${approxPrefix}${numStr} ${unitWord}`;
}

/**
 * Format a range of raw world-space distances into player-readable tactical tiles.
 * Example: `(22, 38)` -> `'~0.4–0.8 tiles'`
 */
export function formatDistanceRangeTiles(
  minUnits: number,
  maxUnits: number
): string {
  const minRaw = unitsToTiles(Math.max(0, minUnits));
  const maxRaw = unitsToTiles(Math.max(0, maxUnits));
  const minStr = formatRoundedTileValue(minRaw);
  const maxStr = formatRoundedTileValue(maxRaw);
  if (minStr === maxStr) {
    return formatDistanceTiles(maxUnits);
  }
  const hasRounding =
    Math.abs(Math.round(minRaw * 10) / 10 - minRaw) > 0.001 ||
    Math.abs(Math.round(maxRaw * 10) / 10 - maxRaw) > 0.001;
  return `${hasRounding ? '~' : ''}${minStr}–${maxStr} tiles`;
}

/**
 * Consistent plain-English size tier tag for blast, splash, nova, scatter,
 * shockwave, blizzard, and zone radii.
 */
export function getRadiusSizeTier(units: number): RadiusSizeTier {
  if (!Number.isFinite(units) || units <= 0.5) return 'Pinpoint';
  if (units < 22) return 'Tight';
  if (units < 40) return 'Small';
  if (units < 68) return 'Medium';
  if (units < 110) return 'Wide';
  if (units < 180) return 'Massive';
  return 'Full-Lane';
}

/**
 * Format a blast/splash/nova/zone radius with tactical tiles and optional size tier.
 * Examples:
 * - `0` -> `'Pinpoint'`
 * - `68` -> `'~1.4 tiles (Wide)'`
 * - `68, { includeTier: false }` -> `'~1.4 tiles'`
 */
export function formatBlastLabel(
  units: number,
  opts?: { includeTier?: boolean; noun?: string }
): string {
  if (!Number.isFinite(units) || units <= 0.5) {
    return 'Pinpoint';
  }
  const tiles = formatDistanceTiles(units);
  const includeTier = opts?.includeTier !== false;
  const tier = includeTier ? ` (${getRadiusSizeTier(units)})` : '';
  const noun = opts?.noun ? ` ${opts.noun}` : '';
  return `${tiles}${noun}${tier}`;
}

/**
 * Format a Mortar scatter radius into plain English.
 * Returns `'Pinpoint'` when scatter is `0` (e.g. GPS Bunker-Buster lock).
 */
export function formatScatterLabel(
  units: number,
  opts?: { signed?: boolean; includeTier?: boolean }
): string {
  if (!Number.isFinite(units) || units <= 0.5) {
    return 'Pinpoint';
  }
  const prefix = opts?.signed ? '±' : '';
  const tiles = formatDistanceTiles(units);
  const tier = opts?.includeTier ? ` (${getRadiusSizeTier(units)})` : '';
  return `${prefix}${tiles}${tier}`;
}

/**
 * Format a positive or negative range/radius delta in tactical tiles.
 * Example: `40` -> `'+0.8 tiles'`
 */
export function formatDeltaTiles(deltaUnits: number): string {
  if (!Number.isFinite(deltaUnits) || Math.abs(deltaUnits) < 0.5) {
    return '0 tiles';
  }
  const sign = deltaUnits > 0 ? '+' : '-';
  return `${sign}${formatDistanceTiles(Math.abs(deltaUnits), { approx: false })}`;
}
