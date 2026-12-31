import { BarricadeBranchDef, BarricadeBranchId } from './types';
import { formatDistanceTiles } from './units';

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
      'Opens the lane and damages every enemy walking across it with spikes.',
    accentColor: '#f97316',
    opensLane: true,
    unlockedByDefault: true,
    starUnlockCost: 0,
    chooseCost: 55,
    baseTag: 'Opens lane · 16 DPS spikes',
    lureUpgrade: {
      name: 'Acoustic Bait',
      cost: 45,
      shortTag: 'Lures nearby enemies',
      description: 'Emits subtle clicks that pull nearby enemies toward this spike lane.',
    },
    upgrades: [
      {
        tier: 2,
        name: 'Higher Spike Damage',
        shortTag: '30 DPS',
        description: 'Increases lane spike damage to 30 DPS.',
        cost: 90,
      },
      {
        tier: 3,
        name: 'Armor-Piercing Spikes',
        shortTag: '48 DPS · 65% Pierce',
        description: 'Increases damage to 48 DPS and ignores 65% of armor.',
        cost: 185,
      },
      {
        tier: 4,
        name: 'Heavy Stun Spikes',
        shortTag: '68 DPS · 0.45s Stun',
        description: 'Deals 68 DPS (80% pierce) and stuns heavy enemies for 0.45s.',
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
      'Opens the lane and slows enemies walking across it.',
    accentColor: '#84cc16',
    opensLane: true,
    unlockedByDefault: false,
    starUnlockCost: 1,
    chooseCost: 50,
    baseTag: 'Opens lane · 35% slow',
    lureUpgrade: {
      name: 'Scent Lure',
      cost: 40,
      shortTag: 'Lures nearby enemies',
      description: 'Releases bait scent that pulls nearby enemies toward this slime lane.',
    },
    upgrades: [
      {
        tier: 2,
        name: 'Stronger Slow',
        shortTag: '50% Slow',
        description: 'Slows enemies inside the lane by 50%.',
        cost: 85,
      },
      {
        tier: 3,
        name: 'Lingering Slow',
        shortTag: '55% Slow · 2.2s',
        description: 'Slows enemies by 55% and lasts 2.2s after they leave.',
        cost: 175,
      },
      {
        tier: 4,
        name: 'Slow & Bonus Damage',
        shortTag: '60% Slow · +15% Damage',
        description: 'Slows enemies by 60% (2.5s) and makes them take +15% damage.',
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
      'Keeps the lane sealed and lets you build any turret on top with extra range.',
    accentColor: '#38bdf8',
    opensLane: false,
    unlockedByDefault: false,
    starUnlockCost: 2,
    chooseCost: 65,
    baseTag: 'Sealed · Build turret +20% range',
    upgrades: [
      {
        tier: 2,
        name: 'Range Boost',
        shortTag: '+35% Range',
        description: 'Gives the mounted turret +35% attack range.',
        cost: 110,
      },
      {
        tier: 3,
        name: 'Attack Speed Boost',
        shortTag: '+35% Range · +22% Speed',
        description: 'Gives the mounted turret +22% attack speed.',
        cost: 220,
      },
      {
        tier: 4,
        name: 'Damage Boost',
        shortTag: '+35% RNG · +22% SPD · +28% DMG',
        description: 'Gives the mounted turret +28% damage.',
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
      'Keeps the lane sealed and aims a cone that makes enemies take bonus damage.',
    accentColor: '#facc15',
    opensLane: false,
    unlockedByDefault: false,
    starUnlockCost: 2,
    chooseCost: 60,
    baseTag: `Sealed · ${formatDistanceTiles(195)} cone · +18% mark`,
    upgrades: [
      {
        tier: 2,
        name: 'Wider & Longer Cone',
        shortTag: `${formatDistanceTiles(255)} · 68° Cone`,
        description: `Expands the spotlight cone to ${formatDistanceTiles(255)} range and 68° width.`,
        cost: 100,
      },
      {
        tier: 3,
        name: 'Stronger Damage Mark',
        shortTag: '+32% Damage Mark',
        description: `Marked enemies take +32% damage (${formatDistanceTiles(265)} · 72° cone).`,
        cost: 210,
      },
      {
        tier: 4,
        name: 'Armor Shred Mark',
        shortTag: '+38% Mark · 35% Shred',
        description: `Marked enemies take +38% damage and lose 35% armor (${formatDistanceTiles(280)} · 76° cone).`,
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

export const DEFAULT_UNLOCKED_TRAP_BRANCHES: readonly BarricadeBranchId[] =
  BARRICADE_BRANCHES.filter((b) => b.unlockedByDefault !== false).map((b) => b.id);

export function sanitizeUnlockedTrapBranches(raw: unknown): BarricadeBranchId[] {
  const validSet = new Set<string>(BARRICADE_BRANCHES.map((b) => b.id));
  const out = new Set<BarricadeBranchId>(DEFAULT_UNLOCKED_TRAP_BRANCHES);
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && validSet.has(item)) {
        out.add(item as BarricadeBranchId);
      }
    }
  }
  return Array.from(out);
}

export function isTrapBranchUnlocked(
  branchId: BarricadeBranchId,
  unlockedBranches: readonly BarricadeBranchId[] | undefined,
  adminMode = false
): boolean {
  if (adminMode) return true;
  if (DEFAULT_UNLOCKED_TRAP_BRANCHES.includes(branchId)) return true;
  return Array.isArray(unlockedBranches) && unlockedBranches.includes(branchId);
}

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
    `${formatDistanceTiles(s.spotlightRange)} / ${deg}°`,
    `+${Math.round(s.spotlightMarkBonus * 100)}% mark`,
  ];
  if (s.spotlightShredAmount > 0) {
    parts.push(`${Math.round(s.spotlightShredAmount * 100)}% shred`);
  }
  return parts.join(' · ');
}
