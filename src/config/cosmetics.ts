import {
  EffectPackId,
  EnemyArchetype,
  EnemySpritePackId,
  EquippedCosmetics,
  TurretSpritePackId,
} from './types';
import { ENEMY_BY_ID } from './enemies';
import { PARTICLE_PALETTE } from '../engine/pools';

export const DEFAULT_EQUIPPED_COSMETICS: EquippedCosmetics = {
  turretPack: 'default',
  effectPack: 'default',
  enemyPack: 'default',
};

// =============================================================================
// TURRET SPRITE PACKS
// =============================================================================

export interface TurretSpritePackDef {
  id: TurretSpritePackId;
  name: string;
  shortDesc: string;
  swatches: [string, string, string, string];
}

export const TURRET_SPRITE_PACKS: readonly TurretSpritePackDef[] = [
  {
    id: 'default',
    name: 'Standard Issue',
    shortDesc: 'Classic military slate chassis with role-coded accents',
    swatches: ['#141d28', '#475569', '#f59e0b', '#38bdf8'],
  },
  {
    id: 'carbon-ops',
    name: 'Stealth Carbon',
    shortDesc: 'Carbon-weave matte hulls, cyan optics & titanium trim',
    swatches: ['#090d16', '#1e293b', '#22d3ee', '#a78bfa'],
  },
] as const;

export const TURRET_SPRITE_PACK_BY_ID: Record<TurretSpritePackId, TurretSpritePackDef> = {
  default: TURRET_SPRITE_PACKS[0],
  'carbon-ops': TURRET_SPRITE_PACKS[1],
};

export function isTurretSpritePackId(value: unknown): value is TurretSpritePackId {
  return value === 'default' || value === 'carbon-ops';
}

export function getTurretSpritePack(value: unknown): TurretSpritePackDef {
  return isTurretSpritePackId(value)
    ? TURRET_SPRITE_PACK_BY_ID[value]
    : TURRET_SPRITE_PACK_BY_ID.default;
}

export interface TowerSkinPalette {
  baseFill: string;
  gunboatBaseFill: string;
  barricadeFill: string;
  barricadeStroke: string;
  barricadeStripe: string;
  barricadeRivet: string;
  trimStroke: string;
  weaveLine: string | null;
  sensorPip: string | null;
  accentOverride: string | null;
}

export function getTowerSkinPalette(
  packId: TurretSpritePackId | undefined,
  defaultAccent: string,
  isSelected: boolean,
  isHovered: boolean,
  perk: number
): TowerSkinPalette {
  if (packId === 'carbon-ops') {
    return {
      baseFill: '#090d16',
      gunboatBaseFill: '#071626',
      barricadeFill: '#0b101b',
      barricadeStroke: isSelected ? '#f8fafc' : isHovered ? '#a78bfa' : '#22d3ee',
      barricadeStripe: '#22d3ee',
      barricadeRivet: '#a78bfa',
      trimStroke: isSelected
        ? '#f8fafc'
        : isHovered
          ? '#c4b5fd'
          : perk >= 3
            ? '#38bdf8'
            : perk >= 2
              ? '#a78bfa'
              : '#22d3ee',
      weaveLine: 'rgba(148, 163, 184, 0.14)',
      sensorPip: '#22d3ee',
      accentOverride: '#38bdf8',
    };
  }
  return {
    baseFill: '#141d28',
    gunboatBaseFill: '#0b2536',
    barricadeFill: '#292211',
    barricadeStroke: isSelected ? '#f8fafc' : isHovered ? '#38bdf8' : '#eab308',
    barricadeStripe: '#eab308',
    barricadeRivet: '#fef08a',
    trimStroke: isSelected
      ? '#f8fafc'
      : isHovered
        ? '#38bdf8'
        : perk >= 3
          ? '#fbbf24'
          : perk >= 2
            ? '#f59e0b'
            : defaultAccent,
    weaveLine: null,
    sensorPip: null,
    accentOverride: null,
  };
}

// =============================================================================
// EFFECT PACKS (Flames, Burn, Explosions, Projectiles, Beams, Muzzle Flash)
// =============================================================================

export interface EffectPackPalette {
  id: EffectPackId;
  name: string;
  shortDesc: string;
  swatches: [string, string, string, string];
  /** 15 colour slots mirroring pools.ts PARTICLE_PALETTE indices 0..14. */
  particlePalette: readonly string[];
  vulcanTracer: string;
  navalTracer: string;
  flakTracer: string;
  tracerGlow: string | null;
  muzzleFlashColor: string;
  lightningOuter: string;
  lightningCore: string;
  acidOuter: string;
  acidCore: string;
  railOuter: string;
  railOuterRgb: string;
  railCore: string;
  railCoreRgb: string;
  cryoRing: string;
  mortarRingRgba: string;
  mortarShell: string;
  mortarCore: string;
  /** RGB triplets for flame cone gradient & tongues: [innerHot, midBody, outerTip]. */
  flameConeStops: [string, string, string];
  flameConeEdgeRgb: string;
  burnRimRgba: string;
  burnEmberColor: string;
  slowRingColor: string;
  shredRingColor: string;
  explosionRingStyle: 'solid' | 'double' | 'spiky';
}

export const EFFECT_PACK_PALETTES: Record<EffectPackId, EffectPackPalette> = {
  default: {
    id: 'default',
    name: 'Standard Ballistics',
    shortDesc: 'Classic amber brass tracers, orange fire & clean explosions',
    swatches: ['#fbbf24', '#f97316', '#ef4444', '#818cf8'],
    particlePalette: [...PARTICLE_PALETTE],
    vulcanTracer: '#fde68a',
    navalTracer: '#67e8f9',
    flakTracer: '#fda4af',
    tracerGlow: null,
    muzzleFlashColor: '#fef08a',
    lightningOuter: '#60a5fa',
    lightningCore: '#e0f2fe',
    acidOuter: '#84cc16',
    acidCore: '#ecfccb',
    railOuter: '#818cf8',
    railOuterRgb: '129, 140, 248',
    railCore: '#f8fafc',
    railCoreRgb: '248, 250, 252',
    cryoRing: '#38bdf8',
    mortarRingRgba: 'rgba(34, 197, 94, 0.35)',
    mortarShell: '#4ade80',
    mortarCore: '#f8fafc',
    flameConeStops: ['251, 191, 36', '249, 115, 22', '234, 88, 12'],
    flameConeEdgeRgb: '251, 146, 60',
    burnRimRgba: 'rgba(249, 115, 22, 0.85)',
    burnEmberColor: '#fdba74',
    slowRingColor: '#38bdf8',
    shredRingColor: '#fb923c',
    explosionRingStyle: 'solid',
  },
  'plasma-cyan': {
    id: 'plasma-cyan',
    name: 'Plasma Surge',
    shortDesc: 'Electric cyan fire, neon-teal burn, glowing arcs & double blast rings',
    swatches: ['#67e8f9', '#06b6d4', '#3b82f6', '#e0f2fe'],
    particlePalette: [
      '#67e8f9', // 0: vulcan plasma spark
      '#06b6d4', // 1: pyro cyan flame
      '#38bdf8', // 2: blue-cyan blast
      '#a5f3fc', // 3: ice frost cyan
      '#2dd4bf', // 4: railgun teal
      '#0ea5e9', // 5: mortar plasma burst
      '#ecfeff', // 6: white-cyan flash
      '#34d399', // 7: medic ring
      '#818cf8', // 8: rally ring
      '#5eead4', // 9: bio-shield
      '#bae6fd', // 10: stun spark
      '#e0f2fe', // 11: tesla arc
      '#2dd4bf', // 12: acid plasma
      '#38bdf8', // 13: radar teal
      '#60a5fa', // 14: flak cobalt
      '#fde047', // 15: marksman gold
      '#67e8f9', // 16: helios cyan
      '#e2e8f0', // 17: ripper steel
      '#0284c7', // 18: torpedo cobalt
      '#38bdf8', // 19: thumper cyan
      '#a855f7', // 20: emp violet
    ],
    vulcanTracer: '#67e8f9',
    navalTracer: '#a5f3fc',
    flakTracer: '#93c5fd',
    tracerGlow: 'rgba(34, 211, 238, 0.34)',
    muzzleFlashColor: '#a5f3fc',
    lightningOuter: '#22d3ee',
    lightningCore: '#ffffff',
    acidOuter: '#2dd4bf',
    acidCore: '#ccfbf1',
    railOuter: '#22d3ee',
    railOuterRgb: '34, 211, 238',
    railCore: '#ecfeff',
    railCoreRgb: '236, 254, 255',
    cryoRing: '#a5f3fc',
    mortarRingRgba: 'rgba(34, 211, 238, 0.42)',
    mortarShell: '#22d3ee',
    mortarCore: '#ecfeff',
    flameConeStops: ['207, 250, 254', '34, 211, 238', '14, 165, 233'],
    flameConeEdgeRgb: '103, 232, 249',
    burnRimRgba: 'rgba(34, 211, 238, 0.9)',
    burnEmberColor: '#a5f3fc',
    slowRingColor: '#c4b5fd',
    shredRingColor: '#67e8f9',
    explosionRingStyle: 'double',
  },
  'crimson-overload': {
    id: 'crimson-overload',
    name: 'Inferno Crimson',
    shortDesc: 'Scarlet magma flames, ruby explosions, rose beams & spiky shockwaves',
    swatches: ['#fecdd3', '#f43f5e', '#be123c', '#fb7185'],
    particlePalette: [
      '#fda4af', // 0: vulcan rose spark
      '#f43f5e', // 1: pyro crimson flame
      '#e11d48', // 2: deep scarlet blast
      '#fbcfe8', // 3: pink-ice contrast
      '#fb7185', // 4: railgun magenta-red
      '#f97316', // 5: mortar magma burst
      '#fff1f2', // 6: white-rose flash
      '#34d399', // 7: medic ring
      '#facc15', // 8: rally ring
      '#fb923c', // 9: bio-shield
      '#fde047', // 10: stun spark
      '#fb7185', // 11: tesla crimson arc
      '#f59e0b', // 12: acid amber-magma
      '#fb7185', // 13: radar rose
      '#e11d48', // 14: flak crimson
      '#fcd34d', // 15: marksman gold
      '#fb923c', // 16: helios solar
      '#fecdd3', // 17: ripper rose-steel
      '#e11d48', // 18: torpedo crimson
      '#f59e0b', // 19: thumper magma
      '#c084fc', // 20: emp violet
    ],
    vulcanTracer: '#fda4af',
    navalTracer: '#fb7185',
    flakTracer: '#fecdd3',
    tracerGlow: 'rgba(244, 63, 94, 0.36)',
    muzzleFlashColor: '#fecdd3',
    lightningOuter: '#f43f5e',
    lightningCore: '#ffe4e6',
    acidOuter: '#f59e0b',
    acidCore: '#fef3c7',
    railOuter: '#f43f5e',
    railOuterRgb: '244, 63, 94',
    railCore: '#fff1f2',
    railCoreRgb: '255, 241, 242',
    cryoRing: '#f9a8d4',
    mortarRingRgba: 'rgba(244, 63, 94, 0.44)',
    mortarShell: '#fb7185',
    mortarCore: '#fff1f2',
    flameConeStops: ['254, 205, 211', '244, 63, 94', '159, 18, 57'],
    flameConeEdgeRgb: '251, 113, 133',
    burnRimRgba: 'rgba(244, 63, 94, 0.92)',
    burnEmberColor: '#fda4af',
    slowRingColor: '#f9a8d4',
    shredRingColor: '#fecdd3',
    explosionRingStyle: 'spiky',
  },
};

export const EFFECT_PACKS: readonly EffectPackPalette[] = [
  EFFECT_PACK_PALETTES.default,
  EFFECT_PACK_PALETTES['plasma-cyan'],
  EFFECT_PACK_PALETTES['crimson-overload'],
] as const;

export function isEffectPackId(value: unknown): value is EffectPackId {
  return (
    value === 'default' ||
    value === 'plasma-cyan' ||
    value === 'crimson-overload'
  );
}

export function getEffectPackPalette(value: unknown): EffectPackPalette {
  return isEffectPackId(value)
    ? EFFECT_PACK_PALETTES[value]
    : EFFECT_PACK_PALETTES.default;
}

// =============================================================================
// ENEMY SPRITE PACKS
// =============================================================================

export interface EnemySpritePackDef {
  id: EnemySpritePackId;
  name: string;
  shortDesc: string;
  swatches: [string, string, string, string];
  /** Indexed by ENEMY_BY_CODE (0..8). */
  colorsByCode: readonly string[];
  colorsById: Record<EnemyArchetype, string>;
  outlineStroke: string | null;
  visorAccent: string | null;
  shieldArcColor: string;
  medicCrossColor: string;
  hazmatCoreFill: string;
  armorRimColor: string;
  bossCoreColor: string;
}

const DEFAULT_ENEMY_COLORS_BY_ID: Record<EnemyArchetype, string> = {
  shambler: ENEMY_BY_ID.shambler.color,
  sprinter: ENEMY_BY_ID.sprinter.color,
  hazmat: ENEMY_BY_ID.hazmat.color,
  armored_brute: ENEMY_BY_ID.armored_brute.color,
  riot_shielder: ENEMY_BY_ID.riot_shielder.color,
  field_medic: ENEMY_BY_ID.field_medic.color,
  boss_juggernaut: ENEMY_BY_ID.boss_juggernaut.color,
  boss_breach_commander: ENEMY_BY_ID.boss_breach_commander.color,
  boss_siege_walker: ENEMY_BY_ID.boss_siege_walker.color,
  signal_jammer: ENEMY_BY_ID.signal_jammer.color,
  tunnel_burrower: ENEMY_BY_ID.tunnel_burrower.color,
  brood_carrier: ENEMY_BY_ID.brood_carrier.color,
  siphon_leech: ENEMY_BY_ID.siphon_leech.color,
  reactive_breacher: ENEMY_BY_ID.reactive_breacher.color,
  brood_mite: ENEMY_BY_ID.brood_mite.color,
};

const CYBER_ENEMY_COLORS_BY_ID: Record<EnemyArchetype, string> = {
  shambler: '#a855f7', // neon violet drone-shambler
  sprinter: '#ec4899', // hot magenta dart
  hazmat: '#22d3ee', // synth cyan containment unit
  armored_brute: '#475569', // dark titanium chrome hull
  riot_shielder: '#6366f1', // indigo barrier frame
  field_medic: '#2dd4bf', // synth teal repair bot
  boss_juggernaut: '#c026d3', // cyber magenta dreadnought
  boss_breach_commander: '#f43f5e', // laser crimson officer
  boss_siege_walker: '#06b6d4', // electric cyan exo-walker
  signal_jammer: '#c084fc', // synth violet ECM node
  tunnel_burrower: '#f59e0b', // amber plasma borer
  brood_carrier: '#f472b6', // neon pink bio-pod
  siphon_leech: '#38bdf8', // cyber cyan siphon
  reactive_breacher: '#fb7185', // crimson reactive hull
  brood_mite: '#e879f9', // magenta swarm mite
};

export const ENEMY_SPRITE_PACK_BY_ID: Record<EnemySpritePackId, EnemySpritePackDef> = {
  default: {
    id: 'default',
    name: 'Gritty Military',
    shortDesc: 'Classic battlefield reds, hazmat lime & ballistic steel',
    swatches: ['#ef4444', '#a3e635', '#94a3b8', '#f97316'],
    colorsByCode: [
      DEFAULT_ENEMY_COLORS_BY_ID.shambler,
      DEFAULT_ENEMY_COLORS_BY_ID.sprinter,
      DEFAULT_ENEMY_COLORS_BY_ID.hazmat,
      DEFAULT_ENEMY_COLORS_BY_ID.armored_brute,
      DEFAULT_ENEMY_COLORS_BY_ID.riot_shielder,
      DEFAULT_ENEMY_COLORS_BY_ID.field_medic,
      DEFAULT_ENEMY_COLORS_BY_ID.boss_juggernaut,
      DEFAULT_ENEMY_COLORS_BY_ID.boss_breach_commander,
      DEFAULT_ENEMY_COLORS_BY_ID.boss_siege_walker,
      DEFAULT_ENEMY_COLORS_BY_ID.signal_jammer,
      DEFAULT_ENEMY_COLORS_BY_ID.tunnel_burrower,
      DEFAULT_ENEMY_COLORS_BY_ID.brood_carrier,
      DEFAULT_ENEMY_COLORS_BY_ID.siphon_leech,
      DEFAULT_ENEMY_COLORS_BY_ID.reactive_breacher,
      DEFAULT_ENEMY_COLORS_BY_ID.brood_mite,
    ],
    colorsById: DEFAULT_ENEMY_COLORS_BY_ID,
    outlineStroke: null,
    visorAccent: null,
    shieldArcColor: '#93c5fd',
    medicCrossColor: '#f8fafc',
    hazmatCoreFill: '#18181b',
    armorRimColor: '#e2e8f0',
    bossCoreColor: '#fef08a',
  },
  'cyber-swarm': {
    id: 'cyber-swarm',
    name: 'Synth-Infected',
    shortDesc: 'Violet/magenta cyber hulls with glowing cyan optics & dark plating rims',
    swatches: ['#a855f7', '#ec4899', '#22d3ee', '#c026d3'],
    colorsByCode: [
      CYBER_ENEMY_COLORS_BY_ID.shambler,
      CYBER_ENEMY_COLORS_BY_ID.sprinter,
      CYBER_ENEMY_COLORS_BY_ID.hazmat,
      CYBER_ENEMY_COLORS_BY_ID.armored_brute,
      CYBER_ENEMY_COLORS_BY_ID.riot_shielder,
      CYBER_ENEMY_COLORS_BY_ID.field_medic,
      CYBER_ENEMY_COLORS_BY_ID.boss_juggernaut,
      CYBER_ENEMY_COLORS_BY_ID.boss_breach_commander,
      CYBER_ENEMY_COLORS_BY_ID.boss_siege_walker,
      CYBER_ENEMY_COLORS_BY_ID.signal_jammer,
      CYBER_ENEMY_COLORS_BY_ID.tunnel_burrower,
      CYBER_ENEMY_COLORS_BY_ID.brood_carrier,
      CYBER_ENEMY_COLORS_BY_ID.siphon_leech,
      CYBER_ENEMY_COLORS_BY_ID.reactive_breacher,
      CYBER_ENEMY_COLORS_BY_ID.brood_mite,
    ],
    colorsById: CYBER_ENEMY_COLORS_BY_ID,
    outlineStroke: '#0b0416',
    visorAccent: '#22d3ee',
    shieldArcColor: '#67e8f9',
    medicCrossColor: '#ecfeff',
    hazmatCoreFill: '#0f172a',
    armorRimColor: '#c084fc',
    bossCoreColor: '#22d3ee',
  },
};

export const ENEMY_SPRITE_PACKS: readonly EnemySpritePackDef[] = [
  ENEMY_SPRITE_PACK_BY_ID.default,
  ENEMY_SPRITE_PACK_BY_ID['cyber-swarm'],
] as const;

export function isEnemySpritePackId(value: unknown): value is EnemySpritePackId {
  return value === 'default' || value === 'cyber-swarm';
}

export function getEnemySpritePack(value: unknown): EnemySpritePackDef {
  return isEnemySpritePackId(value)
    ? ENEMY_SPRITE_PACK_BY_ID[value]
    : ENEMY_SPRITE_PACK_BY_ID.default;
}

export function sanitizeEquippedCosmetics(raw: unknown): EquippedCosmetics {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_EQUIPPED_COSMETICS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    turretPack: isTurretSpritePackId(obj.turretPack) ? obj.turretPack : 'default',
    effectPack: isEffectPackId(obj.effectPack) ? obj.effectPack : 'default',
    enemyPack: isEnemySpritePackId(obj.enemyPack) ? obj.enemyPack : 'default',
  };
}
