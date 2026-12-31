import { ENEMY_BY_ID } from '../config/enemies';
import { BarricadeBranchId, TowerArchetype, TowerTrackRanks } from '../config/types';
import { formatBlastLabel } from '../config/units';

/**
 * Pure, decoupled Combined Arms Synergies math & Field Manual registry (`v0.11.0-alpha`).
 *
 * Every turret in the roster participates in at least 2 synergies.
 * Synergies strictly unlock ONLY when ALL required turrets are unlocked (or Admin Mode is ON),
 * preventing any spoiler leaks in the Manual or Armory.
 */

export const ARMOR_SHRED_DAMAGE_AMP = 0.2;
export const ARMOR_SHRED_MIN_DURATION = 4.5;

export const CONDUCTIVE_SURGE_SLOW_AMP = 0.2;

export const THERMAL_BLAST_RADIUS = 56;
export const THERMAL_BLAST_MAX_PER_IMPACT = 6;

export const CRYO_SHATTER_RADIUS = 62;
export const CRYO_SHATTER_MAX_TARGETS = 4;

export type SynergyId =
  | 'funnel_inferno'
  | 'thermal_detonation'
  | 'cryo_shatter'
  | 'frost_broadside'
  | 'armor_shred'
  | 'conductive_surge'
  | 'acidic_shred'
  | 'overclocked_beam'
  | 'marked_barrage'
  | 'high_ground_shredder'
  | 'coastal_arc'
  | 'caustic_pyre'
  | 'overwatch_snipe'
  | 'prism_crossfire'
  | 'solar_meltdown'
  | 'shatter_saw'
  | 'quake_blades'
  | 'seismic_salvo'
  | 'blackout_broadside'
  | 'emp_overcharge';

export interface CombinedArmsSynergyDef {
  id: SynergyId;
  name: string;
  formula: string;
  accentHex: string;
  calloutTag: string;
  mechanicKind: 'active_trigger' | 'tactical_combo';
  /** All turret IDs that must be unlocked before this synergy reveals in the Manual. */
  requiredTowerIds: readonly string[];
  /** Optional Barricade specialization branches highlighted with quick-links. */
  barricadeBranchIds?: readonly BarricadeBranchId[];
  /** Short 1-line summary displayed inside individual Turret dossier cards. */
  shortSummary: string;
  summary: string;
  tacticalNote: string;
}

export const COMBINED_ARMS_SYNERGIES: readonly CombinedArmsSynergyDef[] = [
  {
    id: 'funnel_inferno',
    name: 'Chokepoint Inferno',
    formula: 'Pyro + Barricade (Slime / Spike Strip)',
    accentHex: '#f97316',
    calloutTag: 'FUNNEL',
    mechanicKind: 'tactical_combo',
    requiredTowerIds: ['pyro', 'barricade'],
    barricadeBranchIds: ['slime_strip', 'spike_strip'],
    shortSummary: 'Slime & Spike Strips trap swarms inside the flame cone.',
    summary:
      'Coating a lane in sticky Slime or serrated Spikes compresses and slows enemy waves directly inside Pyro’s wide flame cone, maximizing sustained Burn damage over time.',
    tacticalNote:
      'Use a Slime Strip to slow heavy packs inside the cone mouth, or seal a flank lane to force dense U-turns past twin Pyros.',
  },
  {
    id: 'thermal_detonation',
    name: 'Thermal Detonation',
    formula: 'Pyro Burn + Mortar Shell',
    accentHex: '#fb923c',
    calloutTag: 'DETONATE',
    mechanicKind: 'active_trigger',
    requiredTowerIds: ['pyro', 'mortar'],
    shortSummary: 'Mortar shells hitting burning enemies trigger an AoE blast.',
    summary:
      'Hitting a burning zombie with a Mortar shell triggers a violent fiery shockwave blast around the target, dealing wave-scaled splash damage to nearby enemies.',
    tacticalNote:
      'Prime chokepoint entrances with a Pyro flame cone and lock your Mortar target zone just past the burn line to vaporize dense packs.',
  },
  {
    id: 'cryo_shatter',
    name: 'Cryo Shatter',
    formula: 'Cryo Chill + Vulcan Kill',
    accentHex: '#38bdf8',
    calloutTag: 'SHATTER',
    mechanicKind: 'active_trigger',
    requiredTowerIds: ['cryo', 'vulcan'],
    shortSummary: 'Vulcan finishing chilled enemies bursts icy shrapnel.',
    summary:
      `Killing a chilled or slowed zombie with rapid-fire Vulcan rounds shatters it into icy shrapnel that damages up to 4 nearby zombies in a ${formatBlastLabel(62)} radius.`,
    tacticalNote:
      'Keep Cryo pulses overlapping compact Vulcan kill-boxes to turn fast sprinter rushes into cascading shrapnel bursts.',
  },
  {
    id: 'frost_broadside',
    name: 'Shoreline Shatter',
    formula: 'Cryo Chill + Gunboat Kill',
    accentHex: '#22d3ee',
    calloutTag: 'SHATTER',
    mechanicKind: 'active_trigger',
    requiredTowerIds: ['cryo', 'gunboat'],
    shortSummary: 'Gunboat broadsides shatter chilled canal-side packs.',
    summary:
      'Gunboat twin naval volleys finishing a Cryo-chilled enemy trigger the Cryo Shatter burst, throwing razor ice shards across up to 4 nearby shore targets.',
    tacticalNote:
      'Deploy Cryo near river bends so water-based Gunboats constantly detonate slowed packs without spending land build space.',
  },
  {
    id: 'armor_shred',
    name: 'Armor Shred Barrage',
    formula: 'Railgun Beam -> Vulcan (+20% DMG)',
    accentHex: '#f59e0b',
    calloutTag: 'SHRED',
    mechanicKind: 'active_trigger',
    requiredTowerIds: ['railgun', 'vulcan'],
    shortSummary: 'Railgun strips plating so Vulcan melts heavy packs.',
    summary:
      'Railgun shots fracture enemy plating for 4.5s+, stripping armor and amplifying ALL incoming damage by +20% (even along the 80%–100% taper tail), multiplying Vulcan’s rapid-fire DPS.',
    tacticalNote:
      'Lock a Railgun straight down the main road lined with Vulcans so Brutes, Riot Shielders, and Bosses lose armor before hitting your kill zone.',
  },
  {
    id: 'conductive_surge',
    name: 'Conductive Surge',
    formula: 'Cryo Slow + Tesla Chain (+20% DMG)',
    accentHex: '#60a5fa',
    calloutTag: 'SURGE',
    mechanicKind: 'active_trigger',
    requiredTowerIds: ['tesla', 'cryo'],
    shortSummary: 'Chilled targets take +20% bonus chain lightning damage.',
    summary:
      'Cryo slows tightly cluster swarms within chain-jump reach while conducting high-voltage arcs — every Tesla hit deals +20% bonus damage to chilled or slowed enemies.',
    tacticalNote:
      'Overlap a Cryo emitter with Tesla at sharp lane bends to turn crowded squads into conductive domino chains.',
  },
  {
    id: 'acidic_shred',
    name: 'Acidic Armour Melt',
    formula: 'Acid Spitter + Flak Autocannon',
    accentHex: '#84cc16',
    calloutTag: 'MELT',
    mechanicKind: 'tactical_combo',
    requiredTowerIds: ['acid', 'flak'],
    shortSummary: 'Corrosive armor melt supercharges Flak boss DPS.',
    summary:
      'Acid Spitter softens heavy targets with Armor Shred, corrosive DoT, and up to +15% bonus damage vulnerability while Flak locks on and ramps single-target shredding damage.',
    tacticalNote:
      'Set Flak to Armored or Strongest behind an Acid Spitter covering the choke entrance to erase Juggernauts and Bosses fast.',
  },
  {
    id: 'overclocked_beam',
    name: 'Overclocked Lance',
    formula: 'Radar Aura + Railgun Beam',
    accentHex: '#14b8a6',
    calloutTag: 'OVERCLOCK',
    mechanicKind: 'tactical_combo',
    requiredTowerIds: ['railgun', 'radar'],
    shortSummary: 'Radar boosts Railgun reload, beam reach & pierce.',
    summary:
      'Placing a Railgun inside a Radar relay aura accelerates capacitor recharge, extends the 80% full-power core corridor, and adds bonus damage and armor pierce at higher tiers.',
    tacticalNote:
      'Centralize Radar behind long straight lanes so multiple Railguns share the aura while staying out of choke congestion.',
  },
  {
    id: 'marked_barrage',
    name: 'Marked Barrage',
    formula: 'Spotlight Beacon + Mortar Artillery',
    accentHex: '#facc15',
    calloutTag: 'MARKED',
    mechanicKind: 'tactical_combo',
    requiredTowerIds: ['barricade', 'mortar'],
    barricadeBranchIds: ['spotlight'],
    shortSummary: 'Spotlight marks targets inside Mortar blast zones.',
    summary:
      'Specializing a Barricade into a Spotlight Beacon paints priority threats for up to +38% bonus incoming damage and armor stripping — multiplying Mortar’s global high-explosive shells.',
    tacticalNote:
      'Aim the Spotlight cone directly across your Mortar’s locked target circle and switch priority to Armored or Strongest for boss waves.',
  },
  {
    id: 'high_ground_shredder',
    name: 'Overwatch Kill-Box',
    formula: 'Turret Platform + Radar + Flak',
    accentHex: '#f43f5e',
    calloutTag: 'KILL-BOX',
    mechanicKind: 'tactical_combo',
    requiredTowerIds: ['radar', 'flak', 'barricade'],
    barricadeBranchIds: ['turret_platform'],
    shortSummary: 'Perched Flak + Radar aura stacks massive boss DPS.',
    summary:
      'Mounting Flak on a Turret Platform Barricade grants elevated range, fire rate, and damage bonuses — and linking it to a nearby Radar relay stacks even more range, cadence, and pierce.',
    tacticalNote:
      'Keep your perched Flak locked on Armored/Strongest so it never drops its damage ramp while Radar amplifies the entire lane.',
  },
  {
    id: 'coastal_arc',
    name: 'Wetland Conduit',
    formula: 'Gunboat + Tesla Coil',
    accentHex: '#38bdf8',
    calloutTag: 'CONDUIT',
    mechanicKind: 'tactical_combo',
    requiredTowerIds: ['gunboat', 'tesla'],
    shortSummary: 'Shoreline Gunboats soften packs for Tesla arcs.',
    summary:
      'Gunboats hold deep water lanes with armor-piercing naval cannons and splash damage while nearby shore-mounted Tesla coils chain lightning cleanly across dense waterfront swarms.',
    tacticalNote:
      'Great on Drydock and Archipelago maps — use Gunboat splash to weaken packs entering Tesla’s optimal jump range.',
  },
  {
    id: 'caustic_pyre',
    name: 'Caustic Napalm',
    formula: 'Acid Spitter + Pyro',
    accentHex: '#a3e635',
    calloutTag: 'CAUSTIC',
    mechanicKind: 'tactical_combo',
    requiredTowerIds: ['acid', 'pyro'],
    shortSummary: 'Layered acid melt + flame burn doubles DoT pressure.',
    summary:
      'Acid Spitter dissolves armor and coats enemies in vulnerability while Pyro blankets the exact same lane in piercing flames and Burn DoT — triggering Acid death bursts across charred packs.',
    tacticalNote:
      'Remember Hazmat units resist fire — Acid Spitter covers Pyro’s weakness directly so the choke never leaks CBRN squads.',
  },
  {
    id: 'overwatch_snipe',
    name: 'Overwatch Snipe',
    formula: 'Spotlight Beacon + Marksman',
    accentHex: '#eab308',
    calloutTag: 'MARKED',
    mechanicKind: 'tactical_combo',
    requiredTowerIds: ['marksman', 'barricade'],
    barricadeBranchIds: ['spotlight'],
    shortSummary: 'Spotlight bonus damage amplifies Marksman headshots.',
    summary:
      'Pairing a long-range Marksman with a Spotlight Beacon lets precision crits delete Signal Jammers and Field Medics far before they disrupt your kill zone.',
    tacticalNote:
      'Aim the Spotlight cone across the forward lane entrance while Marksman sits safely on a back-row perch.',
  },
  {
    id: 'prism_crossfire',
    name: 'Prism Crossfire',
    formula: 'Marksman + Acid Spitter',
    accentHex: '#a3e635',
    calloutTag: 'EXECUTE',
    mechanicKind: 'tactical_combo',
    requiredTowerIds: ['marksman', 'acid'],
    shortSummary: 'Acid disables ERA armor so Marksman hits full crits.',
    summary:
      'Acid Spitter melts plating and disables Reactive Breacher ERA caps, allowing Marksman precision rounds and 3rd-shot crits to strike for full un-capped damage.',
    tacticalNote:
      'Cover heavy-lane entrances with Acid Spitter so your sniper never wastes a crit on the 95-damage ERA cap.',
  },
  {
    id: 'solar_meltdown',
    name: 'Solar Meltdown',
    formula: 'Helios Beam + Acid Spitter',
    accentHex: '#fb923c',
    calloutTag: 'MELTDOWN',
    mechanicKind: 'tactical_combo',
    requiredTowerIds: ['helios', 'acid'],
    shortSummary: 'Continuous laser + Acid shreds ERA tanks and Bosses.',
    summary:
      'Helios Beam already bypasses Reactive Breacher ERA caps, and Acid Spitter strips armor and adds damage vulnerability so ramped solar beams obliterate heavy waves.',
    tacticalNote:
      'Lock Helios Beam onto Armored or Strongest inside your Acid splash zone to melt Bosses cleanly.',
  },
  {
    id: 'shatter_saw',
    name: 'Shatter Saw',
    formula: 'Cryo Slow + Ripper Blades',
    accentHex: '#cbd5e1',
    calloutTag: 'RICOCHET',
    mechanicKind: 'tactical_combo',
    requiredTowerIds: ['ripper', 'cryo'],
    shortSummary: 'Cryo clumps packs and grants Ripper +20% blade damage.',
    summary:
      'Slowing dense waves with Cryo pulls squads tightly together for full ricochet chains and triggers Ripper’s +20% bonus damage against slowed enemies.',
    tacticalNote:
      'Overlap Cryo with Ripper on sharp corners to shred rush waves on a tight budget.',
  },
  {
    id: 'quake_blades',
    name: 'Quake & Cleave',
    formula: 'Thumper Slam + Ripper',
    accentHex: '#d97706',
    calloutTag: 'UNBURROW',
    mechanicKind: 'tactical_combo',
    requiredTowerIds: ['thumper', 'ripper'],
    shortSummary: 'Thumper unburrows & stuns packs for Ripper sawblades.',
    summary:
      'Thumper slams Tunnel Burrowers back to the surface stunned in a tight cluster, setting up Ripper ricochet blades to clear the whole pack instantly.',
    tacticalNote:
      'Place Thumper slightly ahead of Ripper so stunned enemies linger right inside ricochet range.',
  },
  {
    id: 'seismic_salvo',
    name: 'Seismic Salvo',
    formula: 'Thumper Stun + Torpedo Barge',
    accentHex: '#0284c7',
    calloutTag: 'SALVO',
    mechanicKind: 'tactical_combo',
    requiredTowerIds: ['thumper', 'torpedo_barge'],
    shortSummary: 'Thumper holds squads inside heavy torpedo blast zones.',
    summary:
      'Seismic stuns freeze ground packs and unburrow infiltrators along canal banks while Torpedo Barge rains heavy AoE salvos onto the stalled cluster.',
    tacticalNote:
      'Ideal for river-crossing sectors where land choke tiles sit within naval barge reach.',
  },
  {
    id: 'blackout_broadside',
    name: 'Blackout Broadside',
    formula: 'EMP Disruptor + Torpedo Barge',
    accentHex: '#a855f7',
    calloutTag: 'BLACKOUT',
    mechanicKind: 'tactical_combo',
    requiredTowerIds: ['emp', 'torpedo_barge'],
    shortSummary: 'EMP strips shields so Torpedo salvos crush Bosses.',
    summary:
      'EMP Disruptor deals 3.5x damage to Bio-Shields and silences Siphon Leeches and Medics so heavy Torpedo Barge explosions deal full un-shielded splash.',
    tacticalNote:
      'Time EMP coverage right ahead of your naval kill zone to neutralize shielded bosses.',
  },
  {
    id: 'emp_overcharge',
    name: 'EMP Overcharge',
    formula: 'EMP Disruptor + Helios Beam',
    accentHex: '#c084fc',
    calloutTag: 'OVERLOAD',
    mechanicKind: 'tactical_combo',
    requiredTowerIds: ['emp', 'helios'],
    shortSummary: 'EMP silence & overload lets Helios melt elites unimpeded.',
    summary:
      'EMP silences Signal Jammers and strips Bio-Shields while Helios Beam maintains uninterrupted ramped thermal damage straight through heavy plating.',
    tacticalNote:
      'Protects Radar-buffed Helios Beams from losing half their bonus output to Signal Jammers.',
  },
] as const;

export const SYNERGY_BY_ID: Record<SynergyId, CombinedArmsSynergyDef> = Object.fromEntries(
  COMBINED_ARMS_SYNERGIES.map((s) => [s.id, s])
) as Record<SynergyId, CombinedArmsSynergyDef>;

/**
 * Returns true ONLY when every turret required by the synergy is unlocked
 * (or Admin Mode is active). Strictly prevents leaking unowned turret names.
 */
export function isSynergyUnlocked(
  synergy: CombinedArmsSynergyDef,
  unlockedTowers: readonly string[],
  adminMode = false
): boolean {
  if (adminMode) return true;
  const set = new Set<string>(unlockedTowers);
  return synergy.requiredTowerIds.every((id) => set.has(id));
}

export function getUnlockedSynergies(
  unlockedTowers: readonly string[],
  adminMode = false
): CombinedArmsSynergyDef[] {
  return COMBINED_ARMS_SYNERGIES.filter((syn) =>
    isSynergyUnlocked(syn, unlockedTowers, adminMode)
  );
}

export function getSynergiesForTower(towerId: string): CombinedArmsSynergyDef[] {
  return COMBINED_ARMS_SYNERGIES.filter((syn) =>
    syn.requiredTowerIds.includes(towerId)
  );
}

export function getUnlockedSynergiesForTower(
  towerId: string,
  unlockedTowers: readonly string[],
  adminMode = false
): CombinedArmsSynergyDef[] {
  return getSynergiesForTower(towerId).filter((syn) =>
    isSynergyUnlocked(syn, unlockedTowers, adminMode)
  );
}

export function getMissingTowerCountForSynergy(
  synergy: CombinedArmsSynergyDef,
  unlockedTowers: readonly string[],
  adminMode = false
): number {
  if (adminMode) return 0;
  const set = new Set<string>(unlockedTowers);
  return synergy.requiredTowerIds.filter((id) => !set.has(id)).length;
}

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
 * Conductive Surge trigger check:
 * Tesla chain lightning deals +20% bonus damage to chilled/slowed enemies.
 */
export function canTriggerConductiveSurge(slowTimer: number): boolean {
  return slowTimer > 0;
}

export function computeConductiveSurgeDamage(
  baseDamage: number,
  slowTimer: number
): number {
  return canTriggerConductiveSurge(slowTimer)
    ? baseDamage * (1 + CONDUCTIVE_SURGE_SLOW_AMP)
    : baseDamage;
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
    enemyCode === ENEMY_BY_ID.field_medic.code ||
    enemyCode === ENEMY_BY_ID.signal_jammer.code ||
    enemyCode === ENEMY_BY_ID.brood_carrier.code ||
    enemyCode === ENEMY_BY_ID.siphon_leech.code ||
    enemyCode === ENEMY_BY_ID.reactive_breacher.code
  );
}
