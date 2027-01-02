import { ENEMY_BY_ID } from '../config/enemies';
import { computeWaveBalance, getWaveDefForRun } from '../config/levels';
import {
  EnemyArchetype,
  EnemyDef,
  GameMode,
  LevelDef,
} from '../config/types';

export interface NextWavePreviewEnemy {
  enemyType: EnemyArchetype;
  name: string;
  count: number;
  color: string;
  shape: EnemyDef['shape'];
  shortTrait: string;
  isBoss: boolean;
}

export interface NextWavePreviewData {
  waveNumber: number;
  totalWaves: number;
  isEndless: boolean;
  label: string;
  totalHostiles: number;
  hasBoss: boolean;
  enemies: NextWavePreviewEnemy[];
}

/**
 * Returns a crisp 2-3 word tactical trait summary for the Next Wave Preview list.
 */
export function getEnemyShortTraitHint(def: EnemyDef): string {
  switch (def.id) {
    case 'shambler':
      return 'Swarm Unit';
    case 'sprinter':
      return 'Fast Runner';
    case 'hazmat':
      return 'Burn Immune';
    case 'armored_brute':
      return 'Heavy Armor';
    case 'riot_shielder':
      return 'Front Shield';
    case 'field_medic':
      return 'AoE Healer';
    case 'boss_test_rig_mk1':
      return 'Armor Surge';
    case 'boss_ironclad_ram':
      return 'Ram & Front Plate';
    case 'boss_hive_truck':
      return 'Drop-Pod Carrier';
    case 'boss_signal_jammer':
      return 'EW Jammer Pulse';
    case 'boss_plague_vat':
      return 'Caustic Mist · CBRN';
    case 'boss_kraken_hull':
      return 'Bio-Shield & Plating';
    case 'boss_sapper_king':
      return 'Turret Stun Lob';
    case 'boss_blitz_train':
      return 'Overdrive Sprint';
    case 'boss_iron_wall':
      return 'Bulwark & Rally';
    case 'boss_split_hydra':
      return '50% Twin Split';
    case 'boss_blacksite_sovereign':
      return '3-Phase Apex Boss';
    case 'boss_split_hydra_twin':
      return 'Split Hydra Core';
    case 'boss_sovereign_vanguard':
      return 'Phase-3 Spearhead';
    case 'boss_sovereign_disruptor':
      return 'Phase-3 EW Matrix';
    case 'boss_sovereign_herald':
      return 'Phase-3 War Herald';
    case 'signal_jammer':
      return 'Jammer Aura';
    case 'tunnel_burrower':
      return 'Burrower Stealth';
    case 'brood_carrier':
      return 'Spawns Mites';
    case 'siphon_leech':
      return 'Shield & Siphon';
    case 'reactive_breacher':
      return 'ERA 95 Cap';
    case 'brood_mite':
      return 'Fast Larva';
    default:
      return def.classification;
  }
}

/**
 * Pure decoupled builder for the collapsible Next Wave Preview HUD widget.
 * Returns `null` when no next wave remains (Final Wave active in Normal/Hardcore).
 */
export function buildNextWavePreview(
  level: LevelDef,
  currentWaveIdx: number,
  mode: GameMode
): NextWavePreviewData | null {
  const waveDef = getWaveDefForRun(level, currentWaveIdx, mode);
  if (!waveDef) return null;

  const bal = computeWaveBalance(level, currentWaveIdx, mode);
  const counts = new Map<EnemyArchetype, number>();
  const order: EnemyArchetype[] = [];
  let totalHostiles = 0;

  for (const g of waveDef.groups) {
    const def = ENEMY_BY_ID[g.enemyType];
    const count = def?.isBoss
      ? Math.max(1, Math.round(g.count))
      : Math.max(1, Math.round(g.count * bal.countMult));
    if (count <= 0) continue;
    totalHostiles += count;
    if (!counts.has(g.enemyType)) {
      order.push(g.enemyType);
      counts.set(g.enemyType, count);
    } else {
      counts.set(g.enemyType, (counts.get(g.enemyType) ?? 0) + count);
    }
  }

  const enemies: NextWavePreviewEnemy[] = [];
  let hasBoss = false;

  for (const enemyType of order) {
    const def = ENEMY_BY_ID[enemyType];
    if (!def) continue;
    const isBoss = Boolean(def.isBoss);
    if (isBoss) hasBoss = true;
    enemies.push({
      enemyType,
      name: def.name,
      count: counts.get(enemyType) ?? 0,
      color: def.color,
      shape: def.shape,
      shortTrait: getEnemyShortTraitHint(def),
      isBoss,
    });
  }

  // Sort bosses to top of the preview list for instant threat spotting
  enemies.sort((a, b) => Number(b.isBoss) - Number(a.isBoss));

  return {
    waveNumber: waveDef.waveNumber,
    totalWaves: level.waves.length,
    isEndless: mode === 'endless',
    label: waveDef.label,
    totalHostiles,
    hasBoss,
    enemies,
  };
}
