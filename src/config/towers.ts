import { TowerDef } from './types';

/**
 * Data-driven Tower Registry.
 * Every combat tower defines 4 independent upgrade tracks:
 * - Track A: Damage (5 tiers, steep exponential cost)
 * - Track B: Fire Rate (5 tiers, steep exponential cost)
 * - Track C: Tower-Specific Core Stat (5 tiers, steep exponential cost)
 * - Track D: Unique Perk (3 capped tiers driving signature mechanics & visual evolution)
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
    tracks: {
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
      uniquePerk: {
        name: 'Special Upgrades',
        tiers: [
          {
            rank: 1,
            name: 'Armor Pierce',
            shortTag: '+20% Armor Pierce',
            description: 'Shots ignore +20% of enemy armor.',
            cost: 120,
          },
          {
            rank: 2,
            name: 'Extra Shot Burst',
            shortTag: '4th-Shot Double',
            description: 'Fires an extra shot on every 4th attack.',
            cost: 340,
          },
          {
            rank: 3,
            name: 'Pierce & Splash',
            shortTag: '+35% Pierce · Splash',
            description: 'Adds +35% armor pierce and splash damage every 3rd shot.',
            cost: 860,
          },
        ],
      },
    },
    manual: {
      placementTip:
        "Pack tightly around inner lane bends where its compact r=16 footprint maximizes time-on-target.",
      strength:
        "High-cadence kinetic DPS that shreds fast Sprinters and finishes weakened packs cheaply.",
      weakness:
        "Reduced output against heavy armor until armor-piercing rounds or shred support are online.",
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
    tracks: {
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
      uniquePerk: {
        name: 'Special Upgrades',
        tiers: [
          {
            rank: 1,
            name: 'Wider Flame Cone',
            shortTag: '+30% Cone Width',
            description: 'Makes the flame cone 30% wider to hit more enemies.',
            cost: 145,
          },
          {
            rank: 2,
            name: 'Stronger Longer Burn',
            shortTag: '+50% Dur · +35% Burn',
            description: 'Increases burn duration by 50% and burn damage by 35%.',
            cost: 410,
          },
          {
            rank: 3,
            name: 'Burn Slow & Death Splash',
            shortTag: '20% Slow · Fire Splash',
            description: 'Slows burning enemies by 20% and splashes fire on kill.',
            cost: 980,
          },
        ],
      },
    },
    manual: {
      placementTip:
        "Anchor directly at lane mouths or sharp U-turns so every zombie walks into the flame cone.",
      strength:
        "Ignites packs in its cone and refreshes lingering Burn DoT; upgrading Track A scales Burn DPS.",
      weakness:
        "Short reach requires forward positioning and clear line-of-sight past tall cover.",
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
    tracks: {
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
      uniquePerk: {
        name: 'Special Upgrades',
        tiers: [
          {
            rank: 1,
            name: 'Armor Pierce',
            shortTag: '+20% Armor Pierce',
            description: 'Every shot ignores +20% of enemy armor.',
            cost: 160,
          },
          {
            rank: 2,
            name: 'Triple Shot',
            shortTag: '3-Barrel Volley',
            description: 'Adds a 3rd barrel to fire 3 shells per volley.',
            cost: 440,
          },
          {
            rank: 3,
            name: 'Splash & Slow',
            shortTag: '+20u Splash · 25% Slow',
            description: 'Adds +20u splash radius and slows hit enemies by 25%.',
            cost: 1050,
          },
        ],
      },
    },
    manual: {
      placementTip:
        "Deploy inside blue Water basins along river crossings to add firepower without using land space.",
      strength:
        "Strong mid-range twin naval cannons with solid armor pierce and upgradeable shockwave splash.",
      weakness:
        "Strictly restricted to Water tiles and blocked by tall cover between shore and road.",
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
        "Tap any empty BP Trap Slot directly on the map to build a solid Barricade Wall or specialize into Spike Strip, Slime Strip, Turret Platform, or Spotlight Beacon—no loadout slot required.",
      strength:
        "100% indestructible! Blueprints never block paths until activated, and Spike/Slime traps stay open with optional Lure upgrades to pull enemies in.",
      weakness:
        "Cannot seal 100% of routes — at least one open path from every spawn to the base must remain when sealing a lane.",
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
    tracks: {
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
      uniquePerk: {
        name: 'Special Upgrades',
        tiers: [
          {
            rank: 1,
            name: 'Armor Shred',
            shortTag: '+15% Armor Shred',
            description: 'Slowed enemies lose 15% of their armor.',
            cost: 135,
          },
          {
            rank: 2,
            name: 'Freeze Stun',
            shortTag: '0.35s Stun',
            description: 'Each pulse stuns non-boss enemies for 0.35s.',
            cost: 375,
          },
          {
            rank: 3,
            name: 'Longer Slow & Shred',
            shortTag: '+28% Shred · +65% Dur',
            description: 'Makes the slow last 65% longer and boosts armor shred to 28%.',
            cost: 920,
          },
        ],
      },
    },
    manual: {
      placementTip:
        "Center near lane junctions so each radial pulse chills multiple intersecting routes at once.",
      strength:
        "Heavy AoE slow clumps runners and brutes tightly together, multiplying every area weapon nearby.",
      weakness:
        "Modest direct pulse damage — needs kinetic or explosive follow-up to secure kills.",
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
    tracks: {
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
      uniquePerk: {
        name: 'Special Upgrades',
        tiers: [
          {
            rank: 1,
            name: 'Range & Wider Cone',
            shortTag: '+18% Range · +20% Cone',
            description: 'Increases range by 18% and widens the aiming cone by 20%.',
            cost: 195,
          },
          {
            rank: 2,
            name: 'Bonus Heavy Damage',
            shortTag: '+30% vs Armored & Boss',
            description: 'Deals +30% extra damage to Armored Brutes and Bosses.',
            cost: 520,
          },
          {
            rank: 3,
            name: 'Max Pierce & Shred',
            shortTag: '+2 Pierce · 100% Ignore',
            description: 'Pierces 2 extra enemies, ignores 100% armor, and applies 60% shred.',
            cost: 1240,
          },
        ],
      },
    },
    manual: {
      placementTip:
        "Lock its firing cone straight down the longest unobstructed road lane for maximum multi-target pierce.",
      strength:
        "Massive single-line armor pierce that cleaves Armored Brutes, Shielders, and Bosses.",
      weakness:
        "Slow capacitor reload and locked cone angle require deliberate Stage-2 aiming with clear LOS.",
    },
  },
  {
    id: 'mortar',
    name: 'Mortar',
    shortRole: 'Targetable Artillery',
    description:
      'Manual-target high-arc artillery that bombards any chosen map zone over Tall Obstacles with distance-scaled scatter (tight up close, wider at long range).',
    archetype: 'mortar',
    placementType: 'land',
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
    tracks: {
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
      uniquePerk: {
        name: 'Special Upgrades',
        tiers: [
          {
            rank: 1,
            name: 'Bigger Splash & Stun',
            shortTag: '+10% Splash · 0.70s Stun',
            description: 'Increases splash radius by 10% and stuns hit enemies for 0.70s.',
            cost: 175,
          },
          {
            rank: 2,
            name: 'Double Shell Volley',
            shortTag: '2 Shells · 0.80s Stun',
            description: 'Fires a 2nd shell at 55% damage and stuns for 0.80s.',
            cost: 465,
          },
          {
            rank: 3,
            name: 'Better Accuracy & 2nd Shell',
            shortTag: '-25% Scatter · 75% 2nd',
            description: 'Reduces scatter by 25%, boosts 2nd shell to 75% damage, and stuns 1.05s.',
            cost: 1120,
          },
        ],
      },
    },
    manual: {
      placementTip:
        "Tuck safely behind tall cover outside the 72u minimum range and lock aim onto key choke intersections.",
      strength:
        "Global map reach that arcs cleanly over tall cover with concussion stun and shrinking scatter.",
      weakness:
        "Slow shell travel time struggles against lone sprinters unless slowed or funneled first.",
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
        damage: 24,
        range: 150,
        fireRate: 1.35,
        upgradeCost: 110,
        armorPierce: 0.25,
        pierceCount: 3,
      },
      {
        damage: 42,
        range: 170,
        fireRate: 1.68,
        upgradeCost: 150,
        armorPierce: 0.35,
        pierceCount: 5,
      },
      {
        damage: 72,
        range: 194,
        fireRate: 2.08,
        upgradeCost: 220,
        armorPierce: 0.45,
        pierceCount: 7,
      },
    ],
    tracks: {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [24, 38, 60, 94, 146],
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
        name: 'Chain Count & Range',
        values: [3, 4, 5, 6, 8],
        secondaryValues: [150, 166, 182, 200, 220],
        upgradeCosts: [80, 205, 510, 1250],
      },
      uniquePerk: {
        name: 'Special Upgrades',
        tiers: [
          {
            rank: 1,
            name: 'Chain Reach & Pierce',
            shortTag: '+25% Jump Reach · +15% Pierce',
            description: 'Chain jumps reach 25% farther and ignore +15% armor.',
            cost: 165,
          },
          {
            rank: 2,
            name: 'Chain Stun',
            shortTag: '0.28s Stun',
            description: 'Stuns the main target and first jump for 0.28s (non-boss).',
            cost: 440,
          },
          {
            rank: 3,
            name: 'Double Chain · Full Damage',
            shortTag: '2 Chains · No Falloff',
            description: 'Fires 2 chains at once with no damage drop per jump.',
            cost: 1060,
          },
        ],
      },
    },
    manual: {
      placementTip:
        "Place beside dense bends or choke hazards so lightning jumps cleanly across tightly packed swarms.",
      strength:
        "High-voltage arcs bounce instantly between clustered enemies with zero travel time and late-tier stun.",
      weakness:
        "Loses efficiency against lone isolated targets without nearby enemies to chain into.",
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
    tracks: {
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
      uniquePerk: {
        name: 'Special Upgrades',
        tiers: [
          {
            rank: 1,
            name: 'Range & Acid Duration',
            shortTag: '+20% Range · +25% Dur',
            description: 'Increases range by 20% and acid damage duration by 25%.',
            cost: 155,
          },
          {
            rank: 2,
            name: 'Bonus Damage Mark',
            shortTag: '+15% Damage Taken',
            description: 'Enemies hit take +15% more damage from all turrets.',
            cost: 420,
          },
          {
            rank: 3,
            name: 'Death Acid Splash',
            shortTag: '45u Splash · Max 3',
            description:
              'Primary acid targets burst once on death in a 45u radius (max 3 enemies, reduced acid & shred).',
            cost: 1020,
          },
        ],
      },
    },
    manual: {
      placementTip:
        "Cover heavy-armor lanes to melt Brutes, Riot Shielders, and Bosses with corrosive splash.",
      strength:
        "Armor-melting splash applies ongoing corrosive damage, Armor Shred, and bonus damage vulnerability.",
      weakness:
        "Moderate projectile speed — performs best against slowed groups and chunky fronts.",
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
    tracks: {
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
      uniquePerk: {
        name: 'Special Upgrades',
        tiers: [
          {
            rank: 1,
            name: 'Buff Damage',
            shortTag: '+10% Allied Damage',
            description: 'Nearby turrets deal +10% more damage.',
            cost: 180,
          },
          {
            rank: 2,
            name: 'Buff Armor Pierce',
            shortTag: '+15% Allied Pierce',
            description: 'Nearby turrets ignore +15% more armor.',
            cost: 470,
          },
          {
            rank: 3,
            name: 'Stronger Buffs',
            shortTag: '+22% Damage · +20% Pierce',
            description: 'Nearby turrets gain +22% damage and +20% armor pierce.',
            cost: 1120,
          },
        ],
      },
    },
    manual: {
      placementTip:
        "Centralize inside your main turret cluster so its aura links to as many damage dealers as possible.",
      strength:
        "Amplifies range, fire rate, and (with upgrades) damage and armor pierce of every nearby turret.",
      weakness:
        "Deals zero damage on its own — only worth building when surrounded by active combat turrets.",
    },
  },
  {
    id: 'flak',
    name: 'Flak',
    shortRole: 'Boss Shredder',
    description:
      'Heavy rapid-fire shredder autocannon that locks onto single targets and ramps up damage against heavy enemies and bosses.',
    archetype: 'flak',
    placementType: 'land',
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
        damage: 40.2,
        range: 175,
        fireRate: 4.2,
        upgradeCost: 135,
        projectileSpeed: 760,
        armorPierce: 0.25,
      },
      {
        damage: 67,
        range: 196,
        fireRate: 5.4,
        upgradeCost: 180,
        projectileSpeed: 820,
        armorPierce: 0.35,
      },
      {
        damage: 107,
        range: 222,
        fireRate: 6.8,
        upgradeCost: 260,
        projectileSpeed: 880,
        armorPierce: 0.45,
      },
    ],
    tracks: {
      damage: {
        id: 'damage',
        letter: 'A',
        name: 'Damage',
        values: [40.2, 62.5, 98, 152, 232],
        upgradeCosts: [90, 235, 580, 1440],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Attack Speed',
        values: [4.2, 5.1, 6.2, 7.5, 9.0],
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
      uniquePerk: {
        name: 'Special Upgrades',
        tiers: [
          {
            rank: 1,
            name: 'Armor Pierce & Faster Ramp',
            shortTag: '+25% Pierce · Faster Ramp',
            description: 'Ignores +25% armor and ramps up damage faster on consecutive hits.',
            cost: 185,
          },
          {
            rank: 2,
            name: 'Bonus Boss Damage',
            shortTag: '+30% vs Armored & Boss',
            description: 'Deals +30% extra damage to armored enemies and bosses.',
            cost: 490,
          },
          {
            rank: 3,
            name: 'Crit & Armor Shred',
            shortTag: '5th-Shot Crit · 25% Shred',
            description: 'At max ramp, every 5th shot deals +50% damage and shreds 25% armor.',
            cost: 1180,
          },
        ],
      },
    },
    manual: {
      placementTip:
        "Set priority to Armored or Strongest and give it long sightlines on boss and Brute lanes.",
      strength:
        "Single-target rapid-fire ramp-up shreds tough enemies and bosses faster the longer it stays locked on.",
      weakness:
        "Resets its damage ramp when switching targets — pair with swarm-clearing weapons for trash waves.",
    },
  },
];

export const TOWER_BY_ID: Record<string, TowerDef> = Object.fromEntries(
  TOWER_DEFS.map((t) => [t.id, t])
);

export const DEFAULT_UNLOCKED_TOWERS = TOWER_DEFS.filter(
  (t) => t.unlockedByDefault
).map((t) => t.id);
