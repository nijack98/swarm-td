import { ENEMY_BY_ID } from '../config/enemies';
import { TowerArchetype, TowerTrackRanks } from '../config/types';

/**
 * Pure, decoupled Combined Arms Synergies math & Field Manual metadata (`v0.9.0-alpha`).
 *
 * Three core tactical tower combos:
 * 1. Thermal Detonation — Burn + Mortar / Railgun hit triggers fiery AoE blast
 * 2. Cryo Shatter — Slowed/Frozen zombie killed by Vulcan / Gunboat bursts icy shrapnel
 * 3. Armor Shred — Railgun hit applies +20% incoming damage debuff from ALL sources (4s+)
 */

export const ARMOR_SHRED_DAMAGE_AMP = 0.2;
export const ARMOR_SHRED_MIN_DURATION = 4.5;

export const THERMAL_BLAST_RADIUS = 56;
export const THERMAL_BLAST_MAX_PER_IMPACT = 6;

export const CRYO_SHATTER_RADIUS = 62;
export const CRYO_SHATTER_MAX_TARGETS = 4;

export interface CombinedArmsSynergyDef {
  id: 'thermal_detonation' | 'cryo_shatter' | 'armor_shred';
  name: string;
  formula: string;
  accentHex: string;
  calloutTag: string;
  summary: string;
  tacticalNote: string;
}

export const COMBINED_ARMS_SYNERGIES: readonly CombinedArmsSynergyDef[] = [
  {
    id: 'thermal_detonation',
    name: 'Thermal Detonation',
    formula: 'Pyro Burn + Mortar / Railgun',
    accentHex: '#fb923c',
    calloutTag: 'DETONATE',
    summary:
      'Hitting a burning zombie with a Mortar shell or Railgun beam triggers a violent fiery shockwave blast around the target.',
    tacticalNote:
      'Pair a Pyro near chokepoints with Mortar artillery or a lane-locked Railgun to vaporize dense packs.',
  },
  {
    id: 'cryo_shatter',
    name: 'Cryo Shatter',
    formula: 'Cryo Chill + Vulcan / Gunboat Kill',
    accentHex: '#38bdf8',
    calloutTag: 'SHATTER',
    summary:
      'Killing a chilled or slowed zombie with Vulcan or Gunboat fire shatters it into icy shrapnel that damages up to 4 nearby zombies.',
    tacticalNote:
      'Keep Cryo towers overlapping rapid-fire Vulcan or Gunboat arcs to turn sprinter packs into chain shrapnel.',
  },
  {
    id: 'armor_shred',
    name: 'Armor Shred',
    formula: 'Railgun Beam -> All Towers +20% DMG',
    accentHex: '#f59e0b',
    calloutTag: 'SHRED',
    summary:
      'Railgun shots fracture enemy plating for 4.5s+, stripping armor and amplifying ALL incoming damage by +20% (even along the 80%–100% taper tail).',
    tacticalNote:
      'Position a Railgun to pierce Armored Brutes, Riot Shielders, and Bosses so every Vulcan, Pyro, and Mortar melts them faster.',
  },
] as const;

export function countTowerUpgradeTierSum(
  ranks: TowerTrackRanks | undefined
): number {
  if (!ranks) return 0;
  return (
    Math.max(0, ranks.damage - 1) +
    Math.max(0, ranks.fireRate - 1) +
    Math.max(0, ranks.coreStat - 1) +
    Math.max(0, ranks.uniquePerk)
  );
}

/**
 * Thermal Detonation trigger check:
 * Requires active Burn timer, Mortar or Railgun trigger source, and primary hit depth (0)
 * so synergy blasts never chain infinitely.
 */
export function canTriggerThermalDetonation(params: {
  burnTimer: number;
  sourceArchetype: TowerArchetype;
  synergyDepth: number;
}): boolean {
  if (params.synergyDepth > 0) return false;
  if (params.burnTimer <= 0) return false;
  return params.sourceArchetype === 'mortar' || params.sourceArchetype === 'railgun';
}

export function computeThermalDetonationDamage(
  triggerHitDamage: number,
  waveNumber: number,
  towerUpgradeTierSum: number
): number {
  const base = Math.max(18, triggerHitDamage * 0.42);
  const waveScale = 1 + Math.max(0, waveNumber - 1) * 0.055;
  const tierScale = 1 + Math.max(0, towerUpgradeTierSum) * 0.045;
  return Math.round(base * waveScale * tierScale);
}

/**
 * Cryo Shatter trigger check:
 * Requires active Slow timer on kill, Vulcan ('kinetic') or Gunboat ('gunboat') finisher,
 * and primary hit depth (0) so shrapnel kills never recurse infinitely.
 */
export function canTriggerCryoShatter(params: {
  slowTimer: number;
  sourceArchetype: TowerArchetype;
  synergyDepth: number;
}): boolean {
  if (params.synergyDepth > 0) return false;
  if (params.slowTimer <= 0) return false;
  return params.sourceArchetype === 'kinetic' || params.sourceArchetype === 'gunboat';
}

export function computeCryoShatterDamage(
  finisherDamage: number,
  killedEnemyMaxHp: number,
  towerUpgradeTierSum: number
): number {
  const raw = Math.max(
    8,
    finisherDamage * 0.65 + Math.min(85, killedEnemyMaxHp * 0.14)
  );
  const tierScale = 1 + Math.max(0, towerUpgradeTierSum) * 0.04;
  return Math.round(raw * tierScale);
}

/**
 * Returns true if the enemy is an Elite (Armored Brute, Riot Shielder, Field Medic)
 * or Boss — used to throttle floating `SHRED` labels to high-value targets only.
 */
export function isEliteOrBossEnemy(enemyCode: number, isBossFlag: number): boolean {
  if (isBossFlag === 1) return true;
  return (
    enemyCode === ENEMY_BY_ID.armored_brute.code ||
    enemyCode === ENEMY_BY_ID.riot_shielder.code ||
    enemyCode === ENEMY_BY_ID.field_medic.code
  );
}
