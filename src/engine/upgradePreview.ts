import {
  PlayerModifiers,
  TowerDef,
  TowerTrackId,
  TowerTrackRanks,
} from '../config/types';
import {
  ResolvedTowerCombatStats,
  applyTrackUpgradeRank,
  getNextTrackUpgradeCost,
  normalizeTrackRanks,
  resolveTowerCombatStats,
} from './towerTracks';

export interface UpgradePreviewDelta {
  trackId: TowerTrackId;
  nextRank: number;
  cost: number | null;
  canAfford: boolean;
  currentRanks: TowerTrackRanks;
  previewRanks: TowerTrackRanks;
  currentStats: ResolvedTowerCombatStats;
  previewStats: ResolvedTowerCombatStats;
  rangeExpanded: boolean;
  coneExpanded: boolean;
  splashExpanded: boolean;
  scatterChanged: boolean;
  damageChanged: boolean;
  fireRateChanged: boolean;
}

/**
 * Returns the hypothetical track ranks if the player upgrades `previewTrack` by +1 tier.
 * Respects mutual exclusion between `'pathA'` and `'pathB'`, clamps at track maximums,
 * and never mutates the original ranks object.
 */
export function getPreviewTrackRanks(
  ranks: TowerTrackRanks,
  previewTrack: TowerTrackId | null
): TowerTrackRanks {
  const norm = normalizeTrackRanks(ranks);
  if (!previewTrack) return norm;
  return applyTrackUpgradeRank(norm, previewTrack);
}

/**
 * Computes exact before/after combat stats and ghost-overlay flags for a previewed track
 * (`'damage' | 'fireRate' | 'coreStat' | 'pathA' | 'pathB' | 'uniquePerk'`).
 * Works cleanly even when cash < cost so players can inspect next-tier previews while
 * the buy button stays disabled, and returns null if maxed or locked out by the opposite path.
 */
export function computeTrackPreviewDelta(
  def: TowerDef,
  ranks: TowerTrackRanks,
  previewTrack: TowerTrackId,
  cash: number,
  mods: PlayerModifiers
): UpgradePreviewDelta | null {
  if (!def.tracks || def.archetype === 'barricade') return null;
  const currentRanks = normalizeTrackRanks(ranks);
  const cost = getNextTrackUpgradeCost(def, currentRanks, previewTrack);
  if (cost === null) return null;

  const previewRanks = getPreviewTrackRanks(currentRanks, previewTrack);
  const currentStats = resolveTowerCombatStats(def, currentRanks, mods);
  const previewStats = resolveTowerCombatStats(def, previewRanks, mods);
  const nextRank =
    previewTrack === 'pathA' ||
    previewTrack === 'pathB' ||
    previewTrack === 'uniquePerk'
      ? previewRanks.uniquePerk
      : previewRanks[previewTrack];

  return {
    trackId: previewTrack,
    nextRank,
    cost,
    canAfford: cash >= cost,
    currentRanks,
    previewRanks,
    currentStats,
    previewStats,
    rangeExpanded:
      def.archetype !== 'mortar' &&
      previewStats.range > currentStats.range + 0.5,
    coneExpanded: previewStats.coneAngleRad > currentStats.coneAngleRad + 0.005,
    splashExpanded: previewStats.splashRadius > currentStats.splashRadius + 0.5,
    scatterChanged:
      Math.abs(previewStats.scatterRadius - currentStats.scatterRadius) >= 0.5,
    damageChanged: Math.abs(previewStats.damage - currentStats.damage) >= 0.05,
    fireRateChanged:
      Math.abs(previewStats.fireRate - currentStats.fireRate) >= 0.01,
  };
}
