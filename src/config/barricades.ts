import { BarricadeBranchDef, BarricadeBranchId } from './types';

export const MAX_BARRICADE_TIER = 4;

/**
 * Invincible Barricade Specialization Tree (v0.9.9-alpha).
 * Tapping any placed barricade lets the player choose ONE permanent branch
 * (Lv 1) and progress through 3 unique upgrades (Lv 2 -> Lv 3 -> Lv 4).
 *
 * - Branch A (Spike Strip) & Branch B (Slime Strip) open their lane so enemies
 *   march across the full-lane hazard strip.
 * - Branch C (Turret Platform) & Branch D (Spotlight Beacon) keep their lane
 *   sealed and invincible.
 */
export const BARRICADE_BRANCHES: readonly BarricadeBranchDef[] = [
  {
    id: 'spike_strip',
    letter: 'A',
    name: 'Spike Strip',
    shortRole: 'Lane Damage',
    description:
      'Opens the lane and lines the entire road segment with retractable steel spikes that chip every enemy walking across.',
    accentColor: '#f97316',
    opensLane: true,
    chooseCost: 55,
    baseTag: 'Opens lane · 16 DPS spikes',
    upgrades: [
      {
        tier: 2,
        name: 'Serrated Plates',
        shortTag: '30 DPS spikes',
        description:
          'Hardened double-row blades increase lane hazard damage to 30 DPS.',
        cost: 90,
      },
      {
        tier: 3,
        name: 'Tungsten Spikes',
        shortTag: '48 DPS · 65% Pierce',
        description:
          'Armor-piercing tungsten tips punch through plating (48 DPS, 65% armor pierce).',
        cost: 185,
      },
      {
        tier: 4,
        name: 'Shock Caltraps',
        shortTag: '68 DPS · Heavy Stagger',
        description:
          'Electrified spikes deal 68 DPS (80% pierce) and briefly stagger heavy/armored enemies (0.45s stun).',
        cost: 340,
      },
    ],
  },
  {
    id: 'slime_strip',
    letter: 'B',
    name: 'Slime Strip',
    shortRole: 'Lane Slow',
    description:
      'Opens the lane and coats the entire road segment in sticky industrial sludge that slows enemies passing through.',
    accentColor: '#84cc16',
    opensLane: true,
    chooseCost: 50,
    baseTag: 'Opens lane · 35% slow',
    upgrades: [
      {
        tier: 2,
        name: 'Thickened Tar',
        shortTag: '50% slow',
        description:
          'High-viscosity sludge drags enemies down by 50% while inside the lane.',
        cost: 85,
      },
      {
        tier: 3,
        name: 'Clinging Residue',
        shortTag: '55% slow · 2.2s linger',
        description:
          'Adhesive coating clings to boots, keeping a 55% slow for 2.2s after leaving the lane.',
        cost: 175,
      },
      {
        tier: 4,
        name: 'Corrosive Muck',
        shortTag: '60% slow · +15% Vuln',
        description:
          'Active bio-sludge slows by 60% (2.5s linger) and makes enemies take +15% damage from all turrets.',
        cost: 320,
      },
    ],
  },
  {
    id: 'turret_platform',
    letter: 'C',
    name: 'Turret Platform',
    shortRole: 'High Ground',
    description:
      'Stays sealed and invincible while elevating a reinforced pad so any combat turret can be built directly on top with bonus range.',
    accentColor: '#38bdf8',
    opensLane: false,
    chooseCost: 65,
    baseTag: 'Sealed · Build turret +20% range',
    upgrades: [
      {
        tier: 2,
        name: 'Elevated Optics',
        shortTag: '+35% range',
        description:
          'Hydraulic lift raises the mounted turret higher for +35% attack/view range.',
        cost: 110,
      },
      {
        tier: 3,
        name: 'Powered Ammo Feed',
        shortTag: '+35% range · +22% ROF',
        description:
          'Dedicated loader rails grant the perched turret +22% fire rate on top of its range boost.',
        cost: 220,
      },
      {
        tier: 4,
        name: 'Command Overdrive',
        shortTag: '+35% RNG · +22% ROF · +28% DMG',
        description:
          'Overclocked platform bus boosts perched turret damage by +28% alongside range and fire rate.',
        cost: 410,
      },
    ],
  },
  {
    id: 'spotlight',
    letter: 'D',
    name: 'Spotlight Beacon',
    shortRole: 'Vision Cone',
    description:
      'Stays sealed and projects a rotatable spotlight cone with target priority. Enemies caught in the beam take bonus damage from all turrets.',
    accentColor: '#facc15',
    opensLane: false,
    chooseCost: 60,
    baseTag: 'Sealed · 195u cone · +18% mark',
    upgrades: [
      {
        tier: 2,
        name: 'Wide-Beam Floodlight',
        shortTag: '255u · 68° wide cone',
        description:
          'Upgraded reflector lens widens and extends the spotlight cone to 255u range and 68° arc.',
        cost: 100,
      },
      {
        tier: 3,
        name: 'Target Designation',
        shortTag: '+32% bonus DMG mark',
        description:
          'Laser-linked optics boost the vulnerability mark to +32% damage from all turrets (265u · 72° cone).',
        cost: 210,
      },
      {
        tier: 4,
        name: 'Weakpoint Lock',
        shortTag: '+38% mark · 35% Shred',
        description:
          'Thermal paint reveals joints: +38% marked damage and 35% armor stripping on heavy targets (280u · 76° cone).',
        cost: 380,
      },
    ],
  },
];

export const BARRICADE_BRANCH_BY_ID: Record<BarricadeBranchId, BarricadeBranchDef> =
  Object.fromEntries(BARRICADE_BRANCHES.map((b) => [b.id, b])) as Record<
    BarricadeBranchId,
    BarricadeBranchDef
  >;

export interface ResolvedBarricadeStats {
  branch: BarricadeBranchId | null;
  tier: number;
  opensLane: boolean;
  // Branch A — Spike Strip
  spikeDps: number;
  spikeArmorPierce: number;
  spikeStaggerDuration: number;
  spikeStaggerCooldown: number;
  // Branch B — Slime Strip
  slimeSlowFactor: number;
  slimeSlowDuration: number;
  slimeVulnBonus: number;
  // Branch C — Turret Platform
  platformRangeBonusPct: number;
  platformFireRateBonusPct: number;
  platformDamageBonusPct: number;
  // Branch D — Spotlight Beacon
  spotlightRange: number;
  spotlightConeAngleRad: number;
  spotlightMarkBonus: number;
  spotlightShredAmount: number;
}

export function resolveBarricadeBranchStats(
  branch: BarricadeBranchId | null,
  rawTier: number
): ResolvedBarricadeStats {
  const tier = branch ? Math.max(1, Math.min(MAX_BARRICADE_TIER, Math.floor(rawTier))) : 0;
  const base: ResolvedBarricadeStats = {
    branch,
    tier,
    opensLane: false,
    spikeDps: 0,
    spikeArmorPierce: 0,
    spikeStaggerDuration: 0,
    spikeStaggerCooldown: 2.6,
    slimeSlowFactor: 0,
    slimeSlowDuration: 0,
    slimeVulnBonus: 0,
    platformRangeBonusPct: 0,
    platformFireRateBonusPct: 0,
    platformDamageBonusPct: 0,
    spotlightRange: 0,
    spotlightConeAngleRad: 0,
    spotlightMarkBonus: 0,
    spotlightShredAmount: 0,
  };

  if (!branch || tier <= 0) return base;

  if (branch === 'spike_strip') {
    base.opensLane = true;
    base.spikeDps = tier === 1 ? 16 : tier === 2 ? 30 : tier === 3 ? 48 : 68;
    base.spikeArmorPierce = tier <= 2 ? 0.15 : tier === 3 ? 0.65 : 0.8;
    base.spikeStaggerDuration = tier >= 4 ? 0.45 : 0;
    base.spikeStaggerCooldown = 2.6;
  } else if (branch === 'slime_strip') {
    base.opensLane = true;
    base.slimeSlowFactor = tier === 1 ? 0.35 : tier === 2 ? 0.5 : tier === 3 ? 0.55 : 0.6;
    base.slimeSlowDuration = tier <= 2 ? 0.4 : tier === 3 ? 2.2 : 2.5;
    base.slimeVulnBonus = tier >= 4 ? 0.15 : 0;
  } else if (branch === 'turret_platform') {
    base.opensLane = false;
    base.platformRangeBonusPct = tier === 1 ? 20 : 35;
    base.platformFireRateBonusPct = tier >= 3 ? 22 : 0;
    base.platformDamageBonusPct = tier >= 4 ? 28 : 0;
  } else if (branch === 'spotlight') {
    base.opensLane = false;
    base.spotlightRange = tier === 1 ? 195 : tier === 2 ? 255 : tier === 3 ? 265 : 280;
    base.spotlightConeAngleRad =
      tier === 1 ? 0.8 : tier === 2 ? 1.18 : tier === 3 ? 1.26 : 1.33;
    base.spotlightMarkBonus = tier <= 2 ? 0.18 : tier === 3 ? 0.32 : 0.38;
    base.spotlightShredAmount = tier >= 4 ? 0.35 : 0;
  }

  return base;
}

export function getNextBarricadeUpgradeCost(
  branch: BarricadeBranchId | null,
  rawTier: number
): number | null {
  if (!branch) return null;
  const def = BARRICADE_BRANCH_BY_ID[branch];
  if (!def) return null;
  const tier = Math.max(1, Math.min(MAX_BARRICADE_TIER, Math.floor(rawTier)));
  if (tier >= MAX_BARRICADE_TIER) return null;
  return def.upgrades[tier - 1]?.cost ?? null;
}

export function formatBarricadeSummaryLine(
  branch: BarricadeBranchId | null,
  tier: number,
  isBlueprint = false
): string {
  const s = resolveBarricadeBranchStats(branch, tier);
  if (!branch) {
    return isBlueprint
      ? 'Trap Blueprint (Ghost) · Enemies pass through until activated'
      : 'Invincible lane blocker · Pick 1 permanent branch';
  }
  if (branch === 'spike_strip') {
    const parts = [`${s.spikeDps} DPS`, `${Math.round(s.spikeArmorPierce * 100)}% pierce`];
    if (s.spikeStaggerDuration > 0) parts.push(`${s.spikeStaggerDuration}s stagger`);
    return parts.join(' · ');
  }
  if (branch === 'slime_strip') {
    const parts = [`${Math.round(s.slimeSlowFactor * 100)}% slow`];
    if (s.slimeSlowDuration >= 1) parts.push(`${s.slimeSlowDuration}s linger`);
    if (s.slimeVulnBonus > 0) parts.push(`+${Math.round(s.slimeVulnBonus * 100)}% vuln`);
    return parts.join(' · ');
  }
  if (branch === 'turret_platform') {
    const parts = [`+${s.platformRangeBonusPct}% range`];
    if (s.platformFireRateBonusPct > 0) parts.push(`+${s.platformFireRateBonusPct}% ROF`);
    if (s.platformDamageBonusPct > 0) parts.push(`+${s.platformDamageBonusPct}% DMG`);
    return `Perched turret: ${parts.join(' · ')}`;
  }
  const deg = Math.round((s.spotlightConeAngleRad * 180) / Math.PI);
  const parts = [
    `${s.spotlightRange}u / ${deg}°`,
    `+${Math.round(s.spotlightMarkBonus * 100)}% mark`,
  ];
  if (s.spotlightShredAmount > 0) {
    parts.push(`${Math.round(s.spotlightShredAmount * 100)}% shred`);
  }
  return parts.join(' · ');
}
