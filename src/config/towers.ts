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
        name: 'Caliber Damage',
        values: [14, 21, 32, 50, 78],
        upgradeCosts: [65, 165, 420, 1050],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Rotary Cadence',
        values: [5.2, 6.4, 7.9, 9.8, 12.2],
        upgradeCosts: [60, 155, 395, 980],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Barrel Range',
        values: [145, 165, 188, 214, 242],
        upgradeCosts: [50, 130, 330, 820],
      },
      uniquePerk: {
        name: 'DU Rotary Rounds',
        tiers: [
          {
            rank: 1,
            name: 'Armored Shroud',
            shortTag: '+20% Armor Pierce',
            description:
              'Reinforced barrel shroud fires tungsten-core rounds (+20% armor pierce).',
            cost: 120,
          },
          {
            rank: 2,
            name: 'Twin Tracer Burst',
            shortTag: '4th-Shot Twin Burst',
            description:
              'Quad-barrel upgrade fires an extra synchronized tracer every 4th shot.',
            cost: 340,
          },
          {
            rank: 3,
            name: 'Shrapnel Overdrive',
            shortTag: '+35% Pierce · Shrapnel',
            description:
              'Heavy DU turret housing adds +35% armor pierce and explosive shrapnel splash every 3rd shot.',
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
        name: 'Thermal Impact',
        values: [5.1, 7.9, 12.5, 19.5, 30.6],
        upgradeCosts: [75, 195, 490, 1220],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Fuel Pressure',
        values: [6.0, 7.0, 8.2, 9.6, 11.4],
        upgradeCosts: [70, 180, 450, 1120],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Burn DPS & Cone',
        values: [12, 19, 28, 40, 56],
        secondaryValues: [115, 128, 142, 156, 172],
        upgradeCosts: [65, 170, 430, 1080],
      },
      uniquePerk: {
        name: 'Napalm Pressurizer',
        tiers: [
          {
            rank: 1,
            name: 'Wide Thermal Fan',
            shortTag: '+30% Cone Arc',
            description:
              'Dual side igniters widen the flame cone by +30% to sweep wide choke mouths.',
            cost: 145,
          },
          {
            rank: 2,
            name: 'Sticky Gel Tanks',
            shortTag: '+50% Burn Dur · +35% Burn',
            description:
              'Pressurized twin fuel canisters boost Burn duration by +50% and Burn DPS by +35%.',
            cost: 410,
          },
          {
            rank: 3,
            name: 'White Phosphorus',
            shortTag: '20% Burn Slow · Fire Nova',
            description:
              'Incendiary manifold slows burning enemies by 20% and spreads splash flames on kills.',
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
        name: 'Deck Shell DMG',
        values: [19, 30, 46, 72, 112],
        upgradeCosts: [85, 220, 560, 1380],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Autoloader Rate',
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
        name: 'Destroyer Retrofit',
        tiers: [
          {
            rank: 1,
            name: 'AP Naval Breech',
            shortTag: '+20% Armor Pierce',
            description:
              'Reinforced armored bow turret adds +20% armor pierce on every naval shell.',
            cost: 160,
          },
          {
            rank: 2,
            name: 'Triple Broadside',
            shortTag: '3-Barrel Salvo',
            description:
              'Cruiser turret upgrade adds a 3rd center barrel for heavy triple-shell volleys.',
            cost: 440,
          },
          {
            rank: 3,
            name: 'Concussive Depth Shells',
            shortTag: '25% Impact Slow · Splash',
            description:
              'Destroyer radar bridge adds +20u shockwave splash and briefly slows hit targets by 25%.',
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
    name: 'Barricade',
    shortRole: 'Lane Blocker',
    description:
      'Reinforced blast gate snapped to # Barricade Slots to seal lanes and funnel swarms.',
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
        "Place Trap Blueprints freely on # slots without blocking paths, then activate as a sealed Wall or specialize into Spike Strip, Slime Strip, Turret Platform, or Spotlight Beacon.",
      strength:
        "100% indestructible! Blueprints let you test layouts safely; lane-sealing checks run only when you commit a blocking branch.",
      weakness:
        "Cannot seal 100% of routes — later sectors limit slots, so combine specializations with multi-lane coverage.",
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
        name: 'Frostbite Pulse',
        values: [10, 18, 30, 48, 76],
        upgradeCosts: [65, 165, 420, 1050],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Cycle Tempo',
        values: [1.05, 1.25, 1.48, 1.75, 2.1],
        upgradeCosts: [65, 170, 430, 1060],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Chill & Radius',
        values: [42, 50, 58, 66, 74],
        secondaryValues: [132, 146, 162, 178, 196],
        upgradeCosts: [70, 185, 465, 1150],
      },
      uniquePerk: {
        name: 'Sub-Zero Shatter',
        tiers: [
          {
            rank: 1,
            name: 'Brittle Frost',
            shortTag: '+15% Armor Shred',
            description:
              'Crystalline emitter cracks frozen plating, applying 15% Armor Shred during chill.',
            cost: 135,
          },
          {
            rank: 2,
            name: 'Flash Freeze',
            shortTag: '0.35s Flash Stun',
            description:
              'Twin cryo spires briefly lock non-boss enemies in solid ice for 0.35s on each pulse.',
            cost: 375,
          },
          {
            rank: 3,
            name: 'Permafrost Core',
            shortTag: '+28% Shred · Extended Chill',
            description:
              'Hexagonal cryo crown extends slow duration by +65% and boosts frost shred to 28%.',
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
        name: 'Kinetic Lance',
        values: [115, 185, 295, 470, 740],
        upgradeCosts: [105, 275, 690, 1720],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Capacitor Charge',
        values: [0.62, 0.74, 0.88, 1.06, 1.28],
        upgradeCosts: [95, 250, 630, 1560],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Pierce & Shred',
        values: [2, 3, 4, 5, 6],
        secondaryValues: [4.5, 5.4, 6.4, 7.6, 8.8],
        upgradeCosts: [90, 235, 590, 1460],
      },
      uniquePerk: {
        name: 'Overclocked Capacitor',
        tiers: [
          {
            rank: 1,
            name: 'Extended Rails',
            shortTag: '+18% Range · Wider Cone',
            description:
              'Reinforced twin accelerator rails add +18% lance reach and +20% cone tracking width.',
            cost: 195,
          },
          {
            rank: 2,
            name: 'Anti-Materiel Coil',
            shortTag: '+30% Boss & Heavy DMG',
            description:
              'Capacitor fins supercharge slugs for +30% bonus damage vs Armored Brutes and Bosses.',
            cost: 520,
          },
          {
            rank: 3,
            name: 'Hyper-Lance Array',
            shortTag: '+2 Pierce · 100% Armor Pierce',
            description:
              'Triple-rail magnetic array pierces +2 extra targets with full 100% armor bypass and 60% Shred.',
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
        name: 'Shell Damage',
        values: [68, 108, 170, 300, 490],
        upgradeCosts: [90, 235, 580, 1450],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Reload Rate',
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
        name: 'Siege Battery',
        tiers: [
          {
            rank: 1,
            name: 'Concussion Warhead',
            shortTag: '+0.25s Stun · +10% Splash',
            description:
              'Heavy HE warheads widen blast radius by +10% and extend concussion stun to 0.70s.',
            cost: 175,
          },
          {
            rank: 2,
            name: 'Twin-Tube Siege Battery',
            shortTag: '2-Shell Salvo · 0.8s Stun',
            description:
              'Dual mortar tubes launch a synchronized 2nd shell at 55% DMG with 0.80s concussion stun.',
            cost: 465,
          },
          {
            rank: 3,
            name: 'Pinpoint Cluster Battery',
            shortTag: '-25% Scatter · 75% 2nd Shell',
            description:
              'Laser rangefinder housing tightens scatter by an extra 25%, boosts 2nd shell to 75% DMG & 1.05s stun.',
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
        name: 'Arc Voltage',
        values: [24, 38, 60, 94, 146],
        upgradeCosts: [80, 210, 520, 1280],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Discharge Rate',
        values: [1.35, 1.62, 1.94, 2.32, 2.78],
        upgradeCosts: [75, 195, 490, 1210],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Chain & Range',
        values: [3, 4, 5, 6, 8],
        secondaryValues: [150, 166, 182, 200, 220],
        upgradeCosts: [80, 205, 510, 1250],
      },
      uniquePerk: {
        name: 'High-Voltage Coil',
        tiers: [
          {
            rank: 1,
            name: 'Capacitor Jump',
            shortTag: '+25% Jump Reach · +15% Pierce',
            description:
              'Twin side capacitors extend arc jump reach by +25% and add +15% armor pierce.',
            cost: 165,
          },
          {
            rank: 2,
            name: 'Overcharge Stun',
            shortTag: '0.28s Chain Stun',
            description:
              'Surging arcs briefly stun the primary target and first jump for 0.28s (non-boss).',
            cost: 440,
          },
          {
            rank: 3,
            name: 'Storm Conduit',
            shortTag: 'Dual Forks · No Falloff',
            description:
              'Triple-ring storm crown fires 2 simultaneous forked chains with zero jump damage falloff.',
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
        name: 'Acid Impact',
        values: [16, 26, 42, 66, 102],
        upgradeCosts: [75, 195, 490, 1200],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Pump Rate',
        values: [1.6, 1.92, 2.3, 2.76, 3.3],
        upgradeCosts: [70, 185, 465, 1150],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Melt & Splash',
        values: [20, 26, 32, 38, 46],
        secondaryValues: [44, 52, 60, 70, 80],
        upgradeCosts: [75, 195, 485, 1190],
      },
      uniquePerk: {
        name: 'Caustic Vat',
        tiers: [
          {
            rank: 1,
            name: 'Pressurized Nozzles',
            shortTag: '+20% Range · +25% Acid Dur',
            description:
              'High-pressure dual nozzles extend spray reach by +20% and lengthen acid DoT by +25%.',
            cost: 155,
          },
          {
            rank: 2,
            name: 'Dissolving Mist',
            shortTag: '+15% Damage Vuln',
            description:
              'Corrosive vapor coats hit enemies so they take +15% bonus damage from all turrets.',
            cost: 420,
          },
          {
            rank: 3,
            name: 'Bio-Acid Surge',
            shortTag: '45u Rupture · Max 3',
            description:
              'Primary corroded targets rupture once on death across a 45u zone (max 3 targets, decayed acid & shred, no chain bounces).',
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
        name: 'Range Boost',
        values: [12, 16, 21, 27, 34],
        upgradeCosts: [85, 215, 540, 1320],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Fire Rate Boost',
        values: [10, 15, 21, 28, 36],
        upgradeCosts: [90, 230, 575, 1410],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Relay Radius',
        values: [140, 168, 198, 232, 270],
        upgradeCosts: [75, 195, 485, 1180],
      },
      uniquePerk: {
        name: 'Tactical Uplink',
        tiers: [
          {
            rank: 1,
            name: 'Targeting Sync',
            shortTag: '+10% Allied DMG',
            description:
              'Shared firing solutions boost damage of every turret inside the relay aura by +10%.',
            cost: 180,
          },
          {
            rank: 2,
            name: 'Pierce Telemetry',
            shortTag: '+15% Allied Pierce',
            description:
              'Dual dish sweep feeds weakpoint data, granting +15% armor pierce to linked turrets.',
            cost: 470,
          },
          {
            rank: 3,
            name: 'Command Overclock',
            shortTag: '+22% DMG · +20% Pierce',
            description:
              'Full command uplink raises allied bonuses to +22% damage and +20% armor pierce.',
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
        name: 'Shell Damage',
        values: [40.2, 62.5, 98, 152, 232],
        upgradeCosts: [90, 235, 580, 1440],
      },
      fireRate: {
        id: 'fireRate',
        letter: 'B',
        name: 'Shredder RPM',
        values: [4.2, 5.1, 6.2, 7.5, 9.0],
        upgradeCosts: [85, 220, 550, 1360],
      },
      coreStat: {
        id: 'coreStat',
        letter: 'C',
        name: 'Ramp & Range',
        values: [80, 110, 145, 185, 230],
        secondaryValues: [175, 192, 210, 230, 252],
        upgradeCosts: [85, 220, 545, 1350],
      },
      uniquePerk: {
        name: 'Spin-Up Feed',
        tiers: [
          {
            rank: 1,
            name: 'AP Flak Cores',
            shortTag: '+25% Pierce · Faster Ramp',
            description:
              'Reinforced breeches add +25% armor pierce and accelerate damage spool-up per hit.',
            cost: 185,
          },
          {
            rank: 2,
            name: 'Boss Killer Lock',
            shortTag: '+30% vs Armored & Boss',
            description:
              'Heavy target locks grant +30% bonus damage against armored elites and bosses.',
            cost: 490,
          },
          {
            rank: 3,
            name: 'Overheated Barrels',
            shortTag: '5th-Shot Crit · 25% Shred',
            description:
              'At full spool, every 5th shot bursts for +50% crit damage and applies 25% Armor Shred.',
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
