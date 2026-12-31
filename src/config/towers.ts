import {
  TOWER_BASE_BARREL_COUNTS,
  TOWER_DUAL_PATHS,
  computePathStepCosts,
  extractTierEffectClauses,
  generatePathTierDescription,
  generatePathTierShortTag,
  getTowerActiveBarrelCount,
} from './towerPaths';
import { TowerDef, TowerTracksConfig } from './types';
import { formatDistanceTiles } from './units';

export {
  TOWER_BASE_BARREL_COUNTS,
  TOWER_DUAL_PATHS,
  computePathStepCosts,
  extractTierEffectClauses,
  generatePathTierDescription,
  generatePathTierShortTag,
  getTowerActiveBarrelCount,
};

function withDualPaths(
  towerId: string,
  statTracks: Pick<TowerTracksConfig, 'damage' | 'fireRate' | 'coreStat'>
): TowerTracksConfig {
  const paths = TOWER_DUAL_PATHS[towerId];
  return {
    ...statTracks,
    paths,
    uniquePerk: {
      name: 'Special Upgrades',
      tiers: paths.A.tiers,
    },
  };
}

/**
 * Data-driven Tower Registry (`v0.18.0-alpha`).
 * Every combat tower defines:
 * - Tracks A, B, C: 5-rank core stat upgrades (Damage, Attack Speed, Core Stat)
 * - Dual Mutually Exclusive 5-Tier (`T1->T5`) Specialization Paths (`paths.A` vs `paths.B`),
 *   diverging across Delivery Mechanic, Combat Role, Synergy Loop, and 2.5D Silhouette.
 */
export const TOWER_DEFS: TowerDef[] = [
  {
    id: 'vulcan',
    name: 'Vulcan',
    shortRole: 'Rapid Kinetic',
    description:
      'High-cadence twin rotary autocannon. Compact footprint packs tightly along bends.',
    archetype: 'kinetic',
    placementType: 'land',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.vulcan,
    footprintRadius: 16,
    ignoresLOS: false,
    unlockedByDefault: true,
    starUnlockCost: 0,
    buildCost: 60,
    accentColor: '#f59e0b',
    secondaryColor: '#fde68a',
    hotkey: '1',
    tiers: [
      {
        damage: 14,
        range: 145,
        fireRate: 5.2,
        upgradeCost: 60,
        projectileSpeed: 680,
        armorPierce: 0.1,
      },
      {
        damage: 22,
        range: 165,
        fireRate: 6.8,
        upgradeCost: 90,
        projectileSpeed: 740,
        armorPierce: 0.15,
      },
      {
        damage: 34,
        range: 188,
        fireRate: 8.8,
        upgradeCost: 145,
        projectileSpeed: 820,
        armorPierce: 0.22,
      },
    ],
    tracks: withDualPaths('vulcan', {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [14, 21, 32, 50, 78],
        upgradeCosts: [65, 165, 420, 1050],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Attack Speed',
        values: [5.2, 6.4, 7.9, 9.8, 12.2],
        upgradeCosts: [60, 155, 395, 980],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Range',
        values: [145, 165, 188, 214, 242],
        upgradeCosts: [50, 130, 330, 820],
      },
    }),
    manual: {
      placementTip:
        'Pack tightly around inner lane bends where its compact r=16 footprint maximizes time-on-target.',
      strength:
        'High-cadence kinetic DPS that branches into a 6-barrel armor-shredding hose or piercing bleed cannon.',
      weakness:
        'Reduced base output against heavy armor until specialized into shredder rounds or sabot darts.',
    },
  },
  {
    id: 'pyro',
    name: 'Pyro',
    shortRole: 'Cone AoE',
    description:
      'Short-range thermal projector that incinerates dense packs inside chokepoints.',
    archetype: 'flamethrower',
    placementType: 'land',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.pyro,
    footprintRadius: 18,
    ignoresLOS: false,
    unlockedByDefault: true,
    starUnlockCost: 0,
    buildCost: 85,
    accentColor: '#f97316',
    secondaryColor: '#fed7aa',
    hotkey: '2',
    tiers: [
      {
        damage: 5.1,
        range: 115,
        fireRate: 6.0,
        upgradeCost: 85,
        coneAngleRad: 0.72,
        armorPierce: 0.2,
      },
      {
        damage: 8.4,
        range: 130,
        fireRate: 7.2,
        upgradeCost: 115,
        coneAngleRad: 0.82,
        armorPierce: 0.25,
      },
      {
        damage: 13.5,
        range: 146,
        fireRate: 8.6,
        upgradeCost: 175,
        coneAngleRad: 0.92,
        armorPierce: 0.35,
      },
    ],
    tracks: withDualPaths('pyro', {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [5.1, 7.9, 12.5, 19.5, 30.6],
        upgradeCosts: [75, 195, 490, 1220],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Attack Speed',
        values: [6.0, 7.0, 8.2, 9.6, 11.4],
        upgradeCosts: [70, 180, 450, 1120],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Burn Damage & Range',
        values: [12, 19, 28, 40, 56],
        secondaryValues: [115, 128, 142, 156, 172],
        upgradeCosts: [65, 170, 430, 1080],
      },
    }),
    manual: {
      placementTip:
        'Anchor directly at lane mouths or sharp U-turns so every enemy walks into the thermal cone or flare zone.',
      strength:
        'Ignites packs with scaling Burn DoT; branches into lingering Napalm tar pools or long-range Burn-detonating rockets.',
      weakness:
        'Base cone reach requires forward positioning and clear line-of-sight past tall cover.',
    },
  },
  {
    id: 'gunboat',
    name: 'Gunboat',
    shortRole: 'Naval Twin',
    description:
      'Water-only patrol corvette with medium-range twin rapid-fire naval cannons.',
    archetype: 'gunboat',
    placementType: 'water',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.gunboat,
    footprintRadius: 22,
    ignoresLOS: false,
    unlockedByDefault: true,
    starUnlockCost: 0,
    buildCost: 95,
    accentColor: '#06b6d4',
    secondaryColor: '#a5f3fc',
    hotkey: '3',
    tiers: [
      {
        damage: 19,
        range: 180,
        fireRate: 4.4,
        upgradeCost: 95,
        projectileSpeed: 740,
        armorPierce: 0.2,
      },
      {
        damage: 30,
        range: 205,
        fireRate: 5.8,
        upgradeCost: 130,
        projectileSpeed: 800,
        armorPierce: 0.28,
      },
      {
        damage: 46,
        range: 230,
        fireRate: 7.4,
        upgradeCost: 190,
        projectileSpeed: 880,
        armorPierce: 0.38,
      },
    ],
    tracks: withDualPaths('gunboat', {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [19, 30, 46, 72, 112],
        upgradeCosts: [85, 220, 560, 1380],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Attack Speed',
        values: [4.4, 5.4, 6.6, 8.1, 10.0],
        upgradeCosts: [80, 205, 520, 1290],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Range & Splash',
        values: [180, 204, 228, 254, 282],
        secondaryValues: [0, 18, 28, 38, 48],
        upgradeCosts: [75, 195, 490, 1200],
      },
    }),
    manual: {
      placementTip:
        'Deploy inside Water basins along river crossings to project naval firepower without using land tiles.',
      strength:
        'Branches into a 6-gun chill-spray corvette or a cover-arcing dreadnought siege howitzer that plants shore mines.',
      weakness:
        'Restricted to Water tiles (base twin guns require clear LOS unless upgraded into Siege Destroyer).',
    },
  },
  {
    id: 'barricade',
    name: 'Trap Blueprint',
    shortRole: 'Ghost Trap',
    description:
      'Built directly from empty BP Trap Slots on the map—no loadout slot needed. Tap a slot to build a Barricade Wall or trap branch.',
    archetype: 'barricade',
    placementType: 'barricade',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.barricade,
    footprintRadius: 18,
    ignoresLOS: true,
    unlockedByDefault: true,
    starUnlockCost: 0,
    buildCost: 35,
    accentColor: '#eab308',
    secondaryColor: '#fef08a',
    hotkey: '7',
    tiers: [
      { damage: 0, range: 0, fireRate: 0, upgradeCost: 35 },
      { damage: 0, range: 0, fireRate: 0, upgradeCost: 0 },
      { damage: 0, range: 0, fireRate: 0, upgradeCost: 0 },
    ],
    manual: {
      placementTip:
        'Tap any empty BP Trap Slot directly on the map to build a solid Barricade Wall or specialize into Spike Strip, Slime Strip, Turret Platform, or Spotlight Beacon—no loadout slot required.',
      strength:
        '100% indestructible! Blueprints never block paths until activated, and Spike/Slime traps stay open with optional Lure upgrades to pull enemies in.',
      weakness:
        'Cannot seal 100% of routes — at least one open path from every spawn to the base must remain when sealing a lane.',
    },
  },
  {
    id: 'cryo',
    name: 'Cryo',
    shortRole: 'Slow Pulse',
    description:
      'Emits radial cryogenic shockwaves that chill and clump enemies together for AoE kills.',
    archetype: 'cryo',
    placementType: 'land',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.cryo,
    footprintRadius: 16,
    ignoresLOS: false,
    unlockedByDefault: false,
    starUnlockCost: 2,
    buildCost: 80,
    accentColor: '#38bdf8',
    secondaryColor: '#bae6fd',
    hotkey: '4',
    tiers: [
      {
        damage: 10,
        range: 132,
        fireRate: 1.05,
        upgradeCost: 80,
        splashRadius: 132,
        slowFactor: 0.42,
        slowDuration: 2.2,
      },
      {
        damage: 18,
        range: 148,
        fireRate: 1.25,
        upgradeCost: 110,
        splashRadius: 148,
        slowFactor: 0.54,
        slowDuration: 2.8,
      },
      {
        damage: 28,
        range: 168,
        fireRate: 1.45,
        upgradeCost: 165,
        splashRadius: 168,
        slowFactor: 0.65,
        slowDuration: 3.4,
      },
    ],
    tracks: withDualPaths('cryo', {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [10, 18, 30, 48, 76],
        upgradeCosts: [65, 165, 420, 1050],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Attack Speed',
        values: [1.05, 1.25, 1.48, 1.75, 2.1],
        upgradeCosts: [65, 170, 430, 1060],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Slow Strength & Radius',
        values: [42, 50, 58, 66, 74],
        secondaryValues: [132, 146, 162, 178, 196],
        upgradeCosts: [70, 185, 465, 1150],
      },
    }),
    manual: {
      placementTip:
        'Center near lane junctions for Blizzard storm fields or align down long straightaways for piercing Brittle Lances.',
      strength:
        'Branches into piercing Ice Lances that mark foes Brittle (+42% ally DMG) or a 360° Blizzard Spire with Gale pushback.',
      weakness:
        'Modest base pulse damage — shines brightest when paired with kinetic, saw, or artillery finishers.',
    },
  },
  {
    id: 'railgun',
    name: 'Railgun',
    shortRole: 'Locked Cone',
    description:
      'Long-range electromagnetic lance aimed along a locked firing cone. Pierces armor & shreds plating (needs clear LOS).',
    archetype: 'railgun',
    placementType: 'land',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.railgun,
    footprintRadius: 20,
    ignoresLOS: false,
    railgunConeAngleRad: 0.54,
    unlockedByDefault: false,
    starUnlockCost: 3,
    buildCost: 125,
    accentColor: '#818cf8',
    secondaryColor: '#e0e7ff',
    hotkey: '5',
    tiers: [
      {
        damage: 115,
        range: 285,
        fireRate: 0.62,
        upgradeCost: 125,
        armorPierce: 0.9,
        pierceCount: 2,
      },
      {
        damage: 195,
        range: 315,
        fireRate: 0.74,
        upgradeCost: 165,
        armorPierce: 0.95,
        pierceCount: 4,
      },
      {
        damage: 320,
        range: 350,
        fireRate: 0.88,
        upgradeCost: 230,
        armorPierce: 1.0,
        pierceCount: 6,
      },
    ],
    tracks: withDualPaths('railgun', {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [115, 185, 295, 470, 740],
        upgradeCosts: [105, 275, 690, 1720],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Attack Speed',
        values: [0.62, 0.74, 0.88, 1.06, 1.28],
        upgradeCosts: [95, 250, 630, 1560],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Pierce & Armor Shred',
        values: [2, 3, 4, 5, 6],
        secondaryValues: [4.5, 5.4, 6.4, 7.6, 8.8],
        upgradeCosts: [90, 235, 590, 1460],
      },
    }),
    manual: {
      placementTip:
        'Lock its firing cone straight down the longest unobstructed road lane for column pierce or boss implosions.',
      strength:
        'Branches into a 20-pierce Ion-Wake column cutter or a Gravity-Implosion siege cannon that pulls packs inward.',
      weakness:
        'Deliberate capacitor reload and locked cone angle require smart Stage-2 aiming with clear LOS.',
    },
  },
  {
    id: 'mortar',
    name: 'Mortar',
    shortRole: 'Targetable Artillery',
    description:
      'Manual-target high-arc artillery that bombards any chosen map zone over Tall Obstacles with distance-scaled scatter.',
    archetype: 'mortar',
    placementType: 'land',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.mortar,
    footprintRadius: 26,
    ignoresLOS: true,
    minRange: 72,
    baseScatterRadius: 70,
    unlockedByDefault: false,
    starUnlockCost: 3,
    buildCost: 115,
    accentColor: '#22c55e',
    secondaryColor: '#bbf7d0',
    hotkey: '6',
    tiers: [
      {
        damage: 68,
        range: 9999,
        fireRate: 0.56,
        upgradeCost: 115,
        splashRadius: 68,
        projectileSpeed: 315,
        armorPierce: 0.35,
      },
      {
        damage: 112,
        range: 9999,
        fireRate: 0.68,
        upgradeCost: 155,
        splashRadius: 82,
        projectileSpeed: 345,
        armorPierce: 0.45,
      },
      {
        damage: 185,
        range: 9999,
        fireRate: 0.82,
        upgradeCost: 220,
        splashRadius: 98,
        projectileSpeed: 380,
        armorPierce: 0.55,
      },
    ],
    tracks: withDualPaths('mortar', {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [68, 108, 170, 300, 490],
        upgradeCosts: [90, 235, 580, 1450],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Attack Speed',
        values: [0.56, 0.66, 0.78, 0.94, 1.14],
        upgradeCosts: [80, 210, 525, 1320],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Accuracy & Splash',
        values: [70, 54, 38, 24, 12],
        secondaryValues: [68, 76, 86, 98, 114],
        upgradeCosts: [85, 215, 540, 1340],
      },
    }),
    manual: {
      placementTip:
        `Tuck safely behind tall cover outside the ${formatDistanceTiles(72)} minimum range and lock aim onto key choke intersections.`,
      strength:
        'Global cover-ignoring reach; branches into a 0-scatter Thermite Bunker-Buster or a 6-cell MLRS Minefield pod.',
      weakness:
        'Shell flight time benefits greatly from Cryo, Blizzard, or Singularity clumps inside the target zone.',
    },
  },
  {
    id: 'tesla',
    name: 'Tesla',
    shortRole: 'Chain Arc',
    description:
      'High-voltage arc coil that chains lightning across tightly packed swarm enemies.',
    archetype: 'tesla',
    placementType: 'land',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.tesla,
    footprintRadius: 18,
    ignoresLOS: false,
    unlockedByDefault: false,
    starUnlockCost: 4,
    buildCost: 110,
    accentColor: '#2563eb',
    secondaryColor: '#93c5fd',
    hotkey: '8',
    tiers: [
      {
        damage: 22,
        range: 150,
        fireRate: 1.35,
        upgradeCost: 110,
        armorPierce: 0.25,
        pierceCount: 2,
      },
      {
        damage: 36,
        range: 170,
        fireRate: 1.65,
        upgradeCost: 150,
        armorPierce: 0.35,
        pierceCount: 4,
      },
      {
        damage: 60,
        range: 194,
        fireRate: 2.0,
        upgradeCost: 220,
        armorPierce: 0.45,
        pierceCount: 6,
      },
    ],
    tracks: withDualPaths('tesla', {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [22, 34, 52, 78, 118],
        upgradeCosts: [80, 210, 520, 1280],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Attack Speed',
        values: [1.35, 1.62, 1.94, 2.32, 2.78],
        upgradeCosts: [75, 195, 490, 1210],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Chain Jumps & Range',
        values: [2, 3, 4, 5, 6],
        secondaryValues: [150, 166, 182, 200, 220],
        upgradeCosts: [80, 205, 510, 1250],
      },
    }),
    manual: {
      placementTip:
        'Place beside dense bends for multi-fork lightning chains or straight down roads for drifting Ball-Lightning orbs.',
      strength:
        'Branches into a 3-fork zero-falloff Storm Chain Spire or a Ball-Lightning Pylon spawning Static Fields.',
      weakness:
        'Chain-lightning branch prefers grouped squads, whereas Ball-Lightning prefers straight corridors.',
    },
  },
  {
    id: 'acid',
    name: 'Acid Spitter',
    shortRole: 'Armor Melt',
    description:
      'Pressurized bio-acid launcher that spits corrosive globs to melt heavy armor and damage clusters over time.',
    archetype: 'acid',
    placementType: 'land',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.acid,
    footprintRadius: 18,
    ignoresLOS: false,
    unlockedByDefault: false,
    starUnlockCost: 4,
    buildCost: 105,
    accentColor: '#84cc16',
    secondaryColor: '#d9f99d',
    hotkey: '9',
    tiers: [
      {
        damage: 16,
        range: 145,
        fireRate: 1.6,
        upgradeCost: 105,
        splashRadius: 44,
        projectileSpeed: 460,
        armorPierce: 0.4,
      },
      {
        damage: 28,
        range: 162,
        fireRate: 1.98,
        upgradeCost: 145,
        splashRadius: 56,
        projectileSpeed: 500,
        armorPierce: 0.5,
      },
      {
        damage: 46,
        range: 182,
        fireRate: 2.42,
        upgradeCost: 210,
        splashRadius: 70,
        projectileSpeed: 540,
        armorPierce: 0.6,
      },
    ],
    tracks: withDualPaths('acid', {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [16, 26, 42, 66, 102],
        upgradeCosts: [75, 195, 490, 1200],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Attack Speed',
        values: [1.6, 1.92, 2.3, 2.76, 3.3],
        upgradeCosts: [70, 185, 465, 1150],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Armor Shred & Splash',
        values: [20, 26, 32, 38, 46],
        secondaryValues: [44, 52, 60, 70, 80],
        upgradeCosts: [75, 195, 485, 1190],
      },
    }),
    manual: {
      placementTip:
        'Position near the front of heavy-armor lanes so every enemy gets shredded before hitting kinetic killzones.',
      strength:
        'Disables ERA caps; branches into healing-blocking Blight Death Ruptures or uncapped 68%-shred Caustic Mist Clouds.',
      weakness:
        'Moderate glob flight speed — pairs best with slowing zones and direct-damage finishers.',
    },
  },
  {
    id: 'radar',
    name: 'Radar',
    shortRole: 'Buff Relay',
    description:
      'Non-damaging tactical relay that amplifies range and fire rate of every nearby allied turret.',
    archetype: 'radar',
    placementType: 'land',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.radar,
    footprintRadius: 18,
    ignoresLOS: true,
    unlockedByDefault: false,
    starUnlockCost: 5,
    buildCost: 120,
    accentColor: '#14b8a6',
    secondaryColor: '#99f6e4',
    hotkey: '0',
    tiers: [
      { damage: 0, range: 140, fireRate: 0, upgradeCost: 120 },
      { damage: 0, range: 175, fireRate: 0, upgradeCost: 165 },
      { damage: 0, range: 215, fireRate: 0, upgradeCost: 240 },
    ],
    tracks: withDualPaths('radar', {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Buff Range',
        values: [12, 16, 21, 27, 34],
        upgradeCosts: [85, 215, 540, 1320],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Buff Attack Speed',
        values: [10, 15, 21, 28, 36],
        upgradeCosts: [90, 230, 575, 1410],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Buff Radius',
        values: [140, 168, 198, 232, 270],
        upgradeCosts: [75, 195, 485, 1180],
      },
    }),
    manual: {
      placementTip:
        'Centralize inside your main turret cluster so its non-stacking aura links to as many turrets as possible.',
      strength:
        'Branches into a Laser Target-Painter (+40% mark DMG & unburrow) or an Overclock & Salvage Relay (+ROF surges & kill cash).',
      weakness:
        'Deals zero direct damage — always surround with active combat turrets.',
    },
  },
  {
    id: 'flak',
    name: 'Flak',
    shortRole: 'Boss Shredder',
    description:
      'Heavy rapid-fire shredder autocannon that locks onto targets and ramps up ferocious sustained firepower.',
    archetype: 'flak',
    placementType: 'land',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.flak,
    footprintRadius: 20,
    ignoresLOS: false,
    unlockedByDefault: false,
    starUnlockCost: 5,
    buildCost: 135,
    accentColor: '#e11d48',
    secondaryColor: '#fda4af',
    hotkey: '-',
    tiers: [
      {
        damage: 31.5,
        range: 175,
        fireRate: 3.8,
        upgradeCost: 135,
        projectileSpeed: 760,
        armorPierce: 0.25,
      },
      {
        damage: 50,
        range: 196,
        fireRate: 4.6,
        upgradeCost: 180,
        projectileSpeed: 820,
        armorPierce: 0.35,
      },
      {
        damage: 78,
        range: 222,
        fireRate: 5.5,
        upgradeCost: 260,
        projectileSpeed: 880,
        armorPierce: 0.45,
      },
    ],
    tracks: withDualPaths('flak', {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [31.5, 48, 72, 108, 160],
        upgradeCosts: [90, 235, 580, 1440],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Attack Speed',
        values: [3.8, 4.5, 5.3, 6.2, 7.2],
        upgradeCosts: [85, 220, 550, 1360],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Damage Ramp & Range',
        values: [80, 110, 145, 185, 230],
        secondaryValues: [175, 192, 210, 230, 252],
        upgradeCosts: [85, 220, 545, 1350],
      },
    }),
    manual: {
      placementTip:
        'Set priority to Armored/Strongest for Autocannon Executioner, or First/Densest for Shrapnel Barrage.',
      strength:
        'Branches into a hyper-spooling Boss Executioner Gatling or a 6-barrel Shrapnel Shotgun wall that knocks packs back.',
      weakness:
        'Executioner branch resets ramp when switching targets; Shrapnel branch trades boss crits for wide crowd pushback.',
    },
  },
  // -------------------------------------------------------------------------
  // 6 ESCALATION TURRETS
  // -------------------------------------------------------------------------
  {
    id: 'marksman',
    name: 'Marksman',
    shortRole: 'Precision Sniper',
    description:
      'Long-range designated marksman rifle built to pick off Signal Jammers, Field Medics, and weakened elites.',
    archetype: 'marksman',
    placementType: 'land',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.marksman,
    footprintRadius: 18,
    ignoresLOS: false,
    unlockedByDefault: false,
    starUnlockCost: 4,
    buildCost: 110,
    accentColor: '#eab308',
    secondaryColor: '#fef08a',
    hotkey: '=',
    tiers: [
      { damage: 92, range: 290, fireRate: 0.72, upgradeCost: 110, projectileSpeed: 980, armorPierce: 0.45 },
      { damage: 146, range: 318, fireRate: 0.85, upgradeCost: 150, projectileSpeed: 1060, armorPierce: 0.55 },
      { damage: 232, range: 348, fireRate: 1.0, upgradeCost: 220, projectileSpeed: 1140, armorPierce: 0.65 },
    ],
    tracks: withDualPaths('marksman', {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [92, 146, 232, 365, 575],
        upgradeCosts: [85, 220, 550, 1360],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Attack Speed',
        values: [0.72, 0.85, 1.0, 1.18, 1.4],
        upgradeCosts: [80, 210, 520, 1290],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Range & 3rd-Shot Crit',
        values: [290, 318, 348, 378, 410],
        secondaryValues: [25, 35, 45, 55, 70],
        upgradeCosts: [75, 195, 490, 1200],
      },
    }),
    manual: {
      placementTip:
        'Anchor on elevated back-row tiles with long sightlines to snipe or silence enemy supports early.',
      strength:
        'Branches into a Deadeye Assassin with kill-reload resets or an 8-bounce Ricochet Bola Carbine that cripples & silences.',
      weakness:
        'Needs clear line-of-sight and benefits from Armor Shred or Acid against Reactive Breacher ERA plating.',
    },
  },
  {
    id: 'helios',
    name: 'Helios Beam',
    shortRole: 'Thermal Laser',
    description:
      'Continuous solar-thermal laser that ramps damage over time and bypasses Reactive Breacher ERA hit caps.',
    archetype: 'helios',
    placementType: 'land',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.helios,
    footprintRadius: 20,
    ignoresLOS: false,
    unlockedByDefault: false,
    starUnlockCost: 5,
    buildCost: 130,
    accentColor: '#fb923c',
    secondaryColor: '#ffedd5',
    hotkey: 'H',
    tiers: [
      { damage: 13.5, range: 185, fireRate: 6.0, upgradeCost: 130, armorPierce: 0.35 },
      { damage: 21, range: 204, fireRate: 6.8, upgradeCost: 175, armorPierce: 0.45 },
      { damage: 33, range: 224, fireRate: 7.7, upgradeCost: 255, armorPierce: 0.55 },
    ],
    tracks: withDualPaths('helios', {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [13.5, 21, 33, 52, 82],
        upgradeCosts: [95, 245, 610, 1500],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Attack Speed',
        values: [6.0, 6.8, 7.7, 8.8, 10.0],
        upgradeCosts: [85, 220, 555, 1380],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Heat Ramp & Range',
        values: [120, 155, 195, 240, 290],
        secondaryValues: [185, 204, 224, 246, 270],
        upgradeCosts: [90, 230, 575, 1420],
      },
    }),
    manual: {
      placementTip:
        'Place beside slow zones or straight kill corridors so its continuous solar laser stays locked onto targets.',
      strength:
        'Bypasses ERA caps; branches into a fire-resist-piercing Solar Flare Lance or a 6-beam Dazzle Prismatic Refractor.',
      weakness:
        'Solar Lance resets heat ramp when switching targets — pair with Cryo or Thumper to hold bosses in view.',
    },
  },
  {
    id: 'ripper',
    name: 'Ripper',
    shortRole: 'Ricochet Saw',
    description:
      'Industrial sawblade launcher whose spinning discs ricochet across tightly packed swarm enemies (+20% DMG vs slowed).',
    archetype: 'ripper',
    placementType: 'land',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.ripper,
    footprintRadius: 18,
    ignoresLOS: false,
    unlockedByDefault: false,
    starUnlockCost: 3,
    buildCost: 95,
    accentColor: '#cbd5e1',
    secondaryColor: '#f8fafc',
    hotkey: 'R',
    tiers: [
      { damage: 28, range: 155, fireRate: 1.45, upgradeCost: 95, projectileSpeed: 540, armorPierce: 0.15, pierceCount: 3 },
      { damage: 44, range: 172, fireRate: 1.75, upgradeCost: 130, projectileSpeed: 580, armorPierce: 0.25, pierceCount: 4 },
      { damage: 68, range: 190, fireRate: 2.1, upgradeCost: 195, projectileSpeed: 620, armorPierce: 0.35, pierceCount: 5 },
    ],
    tracks: withDualPaths('ripper', {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [28, 44, 68, 106, 162],
        upgradeCosts: [75, 195, 490, 1210],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Attack Speed',
        values: [1.45, 1.75, 2.1, 2.52, 3.05],
        upgradeCosts: [70, 185, 465, 1150],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Bounces & Range',
        values: [3, 4, 5, 6, 7],
        secondaryValues: [155, 172, 190, 210, 232],
        upgradeCosts: [75, 190, 480, 1180],
      },
    }),
    manual: {
      placementTip:
        'Position at tight bends and behind Slime Strips or Cryo zones to trigger its bonus damage against slowed enemies.',
      strength:
        'Branches into a 4-blade bleeding Pinball Buzzsaw or hovering Vortex Grinder Chakrams that shred choke-point armor.',
      weakness:
        'Pinball branch thrives on multi-target packs, while Vortex Grinder excels at stationary choke points.',
    },
  },
  {
    id: 'torpedo_barge',
    name: 'Torpedo Barge',
    shortRole: 'Heavy Naval AoE',
    description:
      'Water-only heavy artillery barge that fires high-explosive naval warheads with armor-cracking splash.',
    archetype: 'torpedo_barge',
    placementType: 'water',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.torpedo_barge,
    footprintRadius: 24,
    ignoresLOS: false,
    unlockedByDefault: false,
    starUnlockCost: 4,
    buildCost: 120,
    accentColor: '#0284c7',
    secondaryColor: '#bae6fd',
    hotkey: 'B',
    tiers: [
      { damage: 78, range: 225, fireRate: 0.85, upgradeCost: 120, splashRadius: 56, projectileSpeed: 390, armorPierce: 0.35 },
      { damage: 124, range: 250, fireRate: 1.02, upgradeCost: 165, splashRadius: 66, projectileSpeed: 420, armorPierce: 0.45 },
      { damage: 196, range: 276, fireRate: 1.22, upgradeCost: 235, splashRadius: 76, projectileSpeed: 455, armorPierce: 0.55 },
    ],
    tracks: withDualPaths('torpedo_barge', {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [78, 124, 196, 310, 485],
        upgradeCosts: [90, 235, 585, 1450],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Attack Speed',
        values: [0.85, 1.02, 1.22, 1.46, 1.76],
        upgradeCosts: [85, 220, 550, 1360],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Range & Splash',
        values: [225, 250, 276, 304, 335],
        secondaryValues: [56, 66, 76, 88, 102],
        upgradeCosts: [80, 210, 525, 1300],
      },
    }),
    manual: {
      placementTip:
        'Deploy inside canals and coastal basins to rain homing VLS missiles or Whirlpool depth-charges onto shore lanes.',
      strength:
        'Branches into a 6-cell Seeker Missile Cruiser or a Maelstrom Depth-Miner creating whirlpools with tidal pull-back.',
      weakness:
        'Restricted strictly to Water tiles and requires clear line-of-sight past tall shore cover.',
    },
  },
  {
    id: 'thumper',
    name: 'Thumper',
    shortRole: 'Seismic Slam',
    description:
      'Seismic pile-driver emitting radial ground tremors that unburrow Tunnel Burrowers and stun nearby squads.',
    archetype: 'thumper',
    placementType: 'land',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.thumper,
    footprintRadius: 20,
    ignoresLOS: true,
    unlockedByDefault: false,
    starUnlockCost: 3,
    buildCost: 105,
    accentColor: '#d97706',
    secondaryColor: '#fde68a',
    hotkey: 'T',
    tiers: [
      { damage: 34, range: 145, fireRate: 0.78, upgradeCost: 105, splashRadius: 145, armorPierce: 0.2 },
      { damage: 54, range: 162, fireRate: 0.92, upgradeCost: 145, splashRadius: 162, armorPierce: 0.28 },
      { damage: 86, range: 180, fireRate: 1.08, upgradeCost: 210, splashRadius: 180, armorPierce: 0.36 },
    ],
    tracks: withDualPaths('thumper', {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [34, 54, 86, 134, 210],
        upgradeCosts: [75, 195, 490, 1210],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Attack Speed',
        values: [0.78, 0.92, 1.08, 1.28, 1.52],
        upgradeCosts: [75, 190, 480, 1180],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Radius & Stun',
        values: [145, 162, 180, 200, 222],
        secondaryValues: [0.35, 0.45, 0.55, 0.68, 0.82],
        upgradeCosts: [80, 205, 510, 1260],
      },
    }),
    manual: {
      placementTip:
        'Center near lane junctions where Tunnel Burrowers dive underground so tremors yank them straight back up.',
      strength:
        'Ignores cover LOS; branches into delayed Tectonic Aftershocks with knockback or persistent Magma-Fissure road zones.',
      weakness:
        'Radial range requires forward placement close to active road bends.',
    },
  },
  {
    id: 'emp',
    name: 'EMP Disruptor',
    shortRole: 'Shield & Silence',
    description:
      'Pulse emitter dealing 3.5x damage to Bio-Shields while silencing Signal Jammers, Medics, Leeches, and Boss abilities.',
    archetype: 'emp',
    placementType: 'land',
    baseBarrelCount: TOWER_BASE_BARREL_COUNTS.emp,
    footprintRadius: 18,
    ignoresLOS: true,
    unlockedByDefault: false,
    starUnlockCost: 5,
    buildCost: 125,
    accentColor: '#a855f7',
    secondaryColor: '#e9d5ff',
    hotkey: 'E',
    tiers: [
      { damage: 26, range: 165, fireRate: 0.85, upgradeCost: 125, splashRadius: 165, armorPierce: 0.35 },
      { damage: 42, range: 182, fireRate: 1.0, upgradeCost: 170, splashRadius: 182, armorPierce: 0.45 },
      { damage: 66, range: 200, fireRate: 1.18, upgradeCost: 245, splashRadius: 200, armorPierce: 0.55 },
    ],
    tracks: withDualPaths('emp', {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [26, 42, 66, 102, 158],
        upgradeCosts: [85, 220, 550, 1360],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Attack Speed',
        values: [0.85, 1.0, 1.18, 1.38, 1.62],
        upgradeCosts: [85, 220, 555, 1370],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Silence & Radius',
        values: [3.5, 4.1, 4.7, 5.4, 6.2],
        secondaryValues: [165, 182, 200, 220, 242],
        upgradeCosts: [85, 225, 560, 1380],
      },
    }),
    manual: {
      placementTip:
        'Cover your main turret cluster and boss lane to silence enemy abilities and shatter Bio-Shields instantly.',
      strength:
        'Branches into an 8.5x Shield-Breaker Stun Nova with 16 chain arcs or long-range Stasis Domes that disable Jammers.',
      weakness:
        'Focused on control, shield break, and vulnerability — pair with high-DPS turrets to capitalize on silenced packs.',
    },
  },
];

export const TOWER_BY_ID: Record<string, TowerDef> = Object.fromEntries(
  TOWER_DEFS.map((t) => [t.id, t])
);

export const DEFAULT_UNLOCKED_TOWERS = TOWER_DEFS.filter(
  (t) => t.unlockedByDefault
).map((t) => t.id);
