import { EnemyArchetype, EnemyDef } from './types';

/**
 * Data-driven Gritty Military Zombie Roster & Unique Level Boss Registry.
 * Single source of truth for simulation stats (pools.ts), Status Effect resistances,
 * Boss ability scheduling, First-Seen Intel Alerts, and the Field Manual.
 */
export const ENEMY_DEFS: EnemyDef[] = [
  // -------------------------------------------------------------------------
  // 6 STANDARD GRITTY MILITARY ZOMBIE ARCHETYPES
  // -------------------------------------------------------------------------
  {
    id: 'shambler',
    code: 0,
    name: 'Shambler',
    classification: 'Basic Infantry Infected',
    hp: 32,
    speed: 64,
    armor: 0,
    flatArmor: 0,
    burnResistance: 0,
    frontalReduction: 0,
    bounty: 2,
    baseDamage: 1,
    radius: 5.2,
    biomassValue: 10,
    trait: '0% Armor · Dense Pack Swarm',
    traits: ['Swarm Infantry', 'Vulnerable to AoE & Burn'],
    tacticalTip:
      'Slow and fragile alone, overwhelming in packs—funnel lanes with barricades and sweep with Vulcan or Pyro.',
    color: '#ef4444',
    shape: 'triangle',
  },
  {
    id: 'sprinter',
    code: 1,
    name: 'Sprinter',
    classification: 'Fast Recon Scout',
    hp: 28,
    speed: 116,
    armor: 0,
    flatArmor: 0,
    burnResistance: 0,
    frontalReduction: 0,
    bounty: 3,
    baseDamage: 1,
    radius: 5.0,
    biomassValue: 16,
    trait: 'High Sprint Velocity · Low HP',
    traits: ['High Speed', 'Flanks Loose Sightlines'],
    tacticalTip:
      'Sprints past slow artillery and gaps in coverage—anchor choke points with Cryo slows and rapid-fire Vulcan guns.',
    color: '#fb7185',
    shape: 'chevron',
  },
  {
    id: 'hazmat',
    code: 2,
    name: 'Hazmat',
    classification: 'CBRN Containment Unit',
    hp: 94,
    speed: 62,
    armor: 0.08,
    flatArmor: 0,
    burnResistance: 0.92,
    frontalReduction: 0,
    bounty: 5,
    baseDamage: 1,
    radius: 6.8,
    biomassValue: 32,
    trait: 'CBRN Suit · 92% Burn Resistant',
    traits: ['Burn Immune / Flame Resistant', 'Medium HP'],
    tacticalTip:
      'Sealed thermal suit shrugs off Pyro flame and Burn DoT—mix kinetic Vulcans, Gunboats, or Mortars into your choke.',
    color: '#a3e635',
    shape: 'hazmat',
  },
  {
    id: 'armored_brute',
    code: 3,
    name: 'Armored Brute',
    classification: 'Heavy Ballistic Juggernaut',
    hp: 295,
    speed: 42,
    armor: 0.42,
    flatArmor: 8,
    burnResistance: 0,
    frontalReduction: 0,
    bounty: 12,
    baseDamage: 2,
    radius: 9.2,
    biomassValue: 95,
    trait: '42% Armor · -8 Flat Kinetic Reduction',
    traits: ['Heavy Armor', 'Flat Light-Fire Reduction', '2 Core Damage'],
    tacticalTip:
      'Flat ballistic plating blunts rapid-fire Vulcan rounds—crack its shell with Railgun Armor Shred or Mortar splash.',
    color: '#94a3b8',
    shape: 'hexagon',
  },
  {
    id: 'riot_shielder',
    code: 4,
    name: 'Riot Shielder',
    classification: 'Tactical Vanguard Breacher',
    hp: 205,
    speed: 50,
    armor: 0.18,
    flatArmor: 2,
    burnResistance: 0,
    frontalReduction: 0.65,
    bounty: 9,
    baseDamage: 2,
    radius: 8.2,
    biomassValue: 75,
    trait: '65% Frontal Shield Block · Weak to Flank & AoE',
    traits: ['Frontal Shield', 'Vulnerable to Flanking, Mortar & Shred'],
    tacticalTip:
      'Deflects 65% of direct fire from ahead—position turrets behind/beside bends, drop Mortar shells, or shred with Railgun.',
    color: '#38bdf8',
    shape: 'shield',
  },
  {
    id: 'field_medic',
    code: 5,
    name: 'Field Medic',
    classification: 'Infected Triage Corpsman',
    hp: 96,
    speed: 58,
    armor: 0.05,
    flatArmor: 0,
    burnResistance: 0,
    frontalReduction: 0,
    bounty: 8,
    baseDamage: 1,
    radius: 7.0,
    biomassValue: 65,
    trait: 'Periodic AoE Heal Ring (+36 HP)',
    traits: ['Triage Heal Pulse', 'High-Priority Support'],
    tacticalTip:
      'Pulses a green triage ring that sustains Brutes and Shielders—snipe early with Railguns or Gunboats on Strongest/Closest.',
    color: '#34d399',
    shape: 'medic',
    healInterval: 3.4,
    healRadius: 96,
    healAmount: 36,
  },

  // -------------------------------------------------------------------------
  // 3 UNIQUE LEVEL BOSSES (isBoss: true)
  // -------------------------------------------------------------------------
  {
    id: 'boss_juggernaut',
    code: 6,
    name: 'The Juggernaut',
    classification: 'Level 1 Boss · Siege Dreadnought',
    hp: 1950,
    speed: 28,
    armor: 0.28,
    flatArmor: 6,
    burnResistance: 0,
    frontalReduction: 0,
    bounty: 85,
    baseDamage: 6,
    radius: 15.5,
    biomassValue: 550,
    trait: 'Massive HP Tank · 28% Light Plating · 6 Core Damage',
    traits: ['Boss', 'Massive HP Pool', 'Light Armor Plating'],
    tacticalTip:
      'Pure armored siege tank with no tricks—keep it chilled with Cryo, apply Railgun Armor Shred, and focus-fire.',
    color: '#f97316',
    shape: 'boss_juggernaut',
    isBoss: true,
    bossAbility: 'none',
  },
  {
    id: 'boss_breach_commander',
    code: 7,
    name: 'Breach Commander',
    classification: 'Level 2 Boss · Assault Officer',
    hp: 2850,
    speed: 32,
    armor: 0.34,
    flatArmor: 6,
    burnResistance: 0,
    frontalReduction: 0,
    bounty: 115,
    baseDamage: 8,
    radius: 15.5,
    biomassValue: 820,
    trait: 'Rally Speed Pulse + Spawns Sprinter Squads',
    traits: ['Boss', 'Tactical Rally Pulse', 'Summons Sprinters'],
    tacticalTip:
      'Periodically boosts nearby zombies and deploys Sprinters behind it—cover its rear flank with Cryo and rapid kinetic fire.',
    color: '#e11d48',
    shape: 'boss_commander',
    isBoss: true,
    bossAbility: 'rally_spawn',
    abilityInterval: 6.5,
    rallyRadius: 150,
    rallySpeedMult: 1.45,
    rallyDuration: 3.0,
    spawnMinionType: 'sprinter',
    spawnMinionCount: 4,
  },
  {
    id: 'boss_siege_walker',
    code: 8,
    name: 'Hazmat Siege-Walker',
    classification: 'Level 3 Boss · CBRN Exo-Walker',
    hp: 4200,
    speed: 25,
    armor: 0.48,
    flatArmor: 10,
    burnResistance: 1.0,
    frontalReduction: 0,
    bounty: 160,
    baseDamage: 10,
    radius: 17.0,
    biomassValue: 1250,
    trait: 'Burn Immune · Periodic Bio-Shield · <50% HP Hazmat Burst',
    traits: ['Boss', '100% Burn Immune', 'Bio-Shield', '50% HP Hazmat Burst'],
    tacticalTip:
      'Immune to Pyro burn and shields itself periodically—shred its 48% armor with Railguns and brace for a Hazmat swarm at 50% HP.',
    color: '#84cc16',
    shape: 'boss_walker',
    isBoss: true,
    bossAbility: 'bioshield_burst',
    abilityInterval: 8.0,
    bioShieldDuration: 2.6,
    bioShieldAmount: 650,
    halfHpBurstType: 'hazmat',
    halfHpBurstCount: 6,
  },
];

export const ENEMY_BY_ID: Record<EnemyArchetype, EnemyDef> = Object.fromEntries(
  ENEMY_DEFS.map((e) => [e.id, e])
) as Record<EnemyArchetype, EnemyDef>;

export const ENEMY_BY_CODE: EnemyDef[] = [...ENEMY_DEFS].sort(
  (a, b) => a.code - b.code
);

export const BOSS_ARCHETYPES: EnemyArchetype[] = ENEMY_DEFS.filter(
  (e) => e.isBoss
).map((e) => e.id);

/**
 * Maps legacy v0.5 enemy IDs to the v0.6 military zombie roster during save migration.
 */
export const LEGACY_ENEMY_ID_MAP: Record<string, EnemyArchetype> = {
  swarmer: 'shambler',
  runner: 'sprinter',
  brute: 'armored_brute',
  armored: 'armored_brute',
  boss: 'boss_juggernaut',
};
