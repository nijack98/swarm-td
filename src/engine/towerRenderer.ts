import {
  ColourSetPalette,
  EffectSet,
  TrapRenderState,
  TurretInRunTier,
  TurretLodTier,
  TurretRenderState,
  TurretSpritePack,
  TurretUpgradeVisualSpec,
  getEffectSet,
  markTurretSpritePackIdRegistered,
  resolveColourSetPalette,
} from '../config/cosmetics';
import {
  CanvasThemePalette,
  DEFAULT_THEME_ID,
  ResolvedCanvasThemeTokens,
  getThemePalette,
  resolveLiveCanvasThemePalette,
} from '../config/themes';
import {
  TOWER_BY_ID,
  TOWER_DEFS,
  getTowerActiveBarrelCount,
} from '../config/towers';
import {
  BarricadeBranchId,
  ColourSetId,
  EffectPackId,
  ThemeId,
  TowerActivePathId,
  TowerArchetype,
  TowerDef,
  TowerDeliveryMode,
  TowerTrackId,
  TowerTrackRanks,
  TurretSpritePackId,
} from '../config/types';
import { normalizeTrackRanks } from './towerTracks';

/**
 * Consistent top-left -> bottom-right global directional light vector
 * shared across turrets, placement pads, traps, and static terrain props.
 */
export const LIGHT_SHADOW_DX = 2.4;
export const LIGHT_SHADOW_DY = 3.0;

/**
 * Fixed hard hitbox bounds per tower (matches placement/collision footprintRadius).
 * Every visual evolution scales INWARD via density, layered armor, vents, and glow—
 * never clipping past neighboring placement circles.
 */
export const MAX_TOWER_FOOTPRINT_RADIUS: Readonly<Record<string, number>> = {
  vulcan: 16,
  pyro: 18,
  gunboat: 22,
  barricade: 18,
  cryo: 16,
  railgun: 20,
  mortar: 26,
  tesla: 18,
  acid: 18,
  radar: 18,
  flak: 20,
  marksman: 18,
  helios: 20,
  ripper: 18,
  torpedo_barge: 24,
  thumper: 20,
  emp: 18,
};

export function getMaxFootprintRadius(towerId: string): number {
  return (
    MAX_TOWER_FOOTPRINT_RADIUS[towerId] ??
    TOWER_BY_ID[towerId]?.footprintRadius ??
    18
  );
}

/**
 * Shared forward muzzle-tip distance (in world units from turret center along aim angle)
 * for legacy single-point callers. Returns 0 for base omni-directional / non-barrel towers.
 */
export function getTowerMuzzleTipDist(
  archetype: TowerArchetype,
  footprintRadius: number
): number {
  switch (archetype) {
    case 'kinetic':
      return Math.min(footprintRadius - 1.5, 14.5);
    case 'flamethrower':
      return Math.min(footprintRadius - 2.5, 15.2);
    case 'gunboat':
      return Math.min(footprintRadius - 4.5, 17.2);
    case 'railgun':
      return Math.min(footprintRadius - 2.5, 17.5);
    case 'mortar':
      return Math.min(footprintRadius - 6.0, 19.8);
    case 'acid':
      return Math.min(footprintRadius - 3.0, 14.8);
    case 'flak':
      return Math.min(footprintRadius - 3.0, 17.0);
    case 'marksman':
      return Math.min(footprintRadius - 1.5, 16.5);
    case 'helios':
      return Math.min(footprintRadius - 3.0, 16.2);
    case 'ripper':
      return Math.min(footprintRadius - 3.0, 14.5);
    case 'torpedo_barge':
      return Math.min(footprintRadius - 4.5, 18.8);
    default:
      return 0;
  }
}

// =============================================================================
// SHARED EXACT MULTI-BARREL MUZZLE GEOMETRY (1-TO-1 DRAWN & FIRED PARITY)
// =============================================================================

export interface TurretMuzzleLocalOffset {
  forward: number;
  lateral: number;
  spreadAngle?: number;
}

export interface TurretMuzzlePoint {
  x: number;
  y: number;
  angle: number;
  lateralOffset: number;
  forwardDist: number;
}

const EMPTY_MUZZLE_OFFSETS: readonly TurretMuzzleLocalOffset[] = Object.freeze([]);

function buildEvenLateralOffsets(
  count: number,
  forward: number,
  maxLateral: number,
  maxSpread = 0
): readonly TurretMuzzleLocalOffset[] {
  if (count <= 0) return EMPTY_MUZZLE_OFFSETS;
  if (count === 1) {
    return Object.freeze([{ forward, lateral: 0 }]);
  }
  const list: TurretMuzzleLocalOffset[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1; // -1 .. +1
    const entry: TurretMuzzleLocalOffset = {
      forward: Number(forward.toFixed(2)),
      lateral: Number((t * maxLateral).toFixed(2)),
    };
    if (maxSpread !== 0) {
      entry.spreadAngle = Number((t * maxSpread).toFixed(3));
    }
    list.push(Object.freeze(entry));
  }
  return Object.freeze(list);
}

function computeMuzzleOffsetsForSpec(
  def: TowerDef,
  pathId: TowerActivePathId,
  tier: number
): readonly TurretMuzzleLocalOffset[] {
  const count = getTowerActiveBarrelCount(def, pathId, tier);
  if (count <= 0) return EMPTY_MUZZLE_OFFSETS;

  const effPath: TowerActivePathId = tier <= 0 || pathId === 'none' ? 'none' : pathId;

  switch (def.id) {
    case 'vulcan': {
      if (effPath === 'none') {
        return buildEvenLateralOffsets(count, 13.6, 1.95);
      }
      if (effPath === 'A') {
        // Rotary Gatling drum: 3 -> 3 -> 4 -> 5 -> 6 barrels
        const fwd = 13.7 + tier * 0.11;
        const span = count <= 3 ? 2.8 : count === 4 ? 3.4 : count === 5 ? 3.85 : 4.25;
        return buildEvenLateralOffsets(count, fwd, span, 0.035);
      }
      // Path B: Twin linear piercing flechette rails (2 barrels)
      return buildEvenLateralOffsets(count, 14.1 + tier * 0.16, 2.75);
    }

    case 'pyro': {
      if (effPath === 'none') {
        return Object.freeze([Object.freeze({ forward: 14.6, lateral: 0 })]);
      }
      if (effPath === 'A') {
        // Wide flared fan nozzles: 2 (T1-T3) -> 3 (T4-T5)
        const span = count >= 3 ? 4.9 : 3.5;
        const spread = count >= 3 ? 0.24 : 0.16;
        return buildEvenLateralOffsets(count, 14.8 + tier * 0.05, span, spread);
      }
      // Path B: Enclosed thermobaric flare-rocket tubes (1 -> 1 -> 2 -> 2 -> 3)
      const span = count === 1 ? 0 : count === 2 ? 3.3 : 4.5;
      return buildEvenLateralOffsets(count, 14.7 + tier * 0.1, span);
    }

    case 'gunboat': {
      if (effPath === 'none') {
        return buildEvenLateralOffsets(count, 16.5, 2.75);
      }
      if (effPath === 'A') {
        // Broadside Corvette rapid deck guns: 2 -> 3 -> 4 -> 5 -> 6
        if (count === 2) return buildEvenLateralOffsets(2, 17.0, 2.85);
        if (count === 3) {
          return Object.freeze([
            Object.freeze({ forward: 16.4, lateral: -4.1, spreadAngle: -0.05 }),
            Object.freeze({ forward: 17.4, lateral: 0 }),
            Object.freeze({ forward: 16.4, lateral: 4.1, spreadAngle: 0.05 }),
          ]);
        }
        if (count === 4) {
          return Object.freeze([
            Object.freeze({ forward: 17.4, lateral: -2.2 }),
            Object.freeze({ forward: 17.4, lateral: 2.2 }),
            Object.freeze({ forward: 13.0, lateral: -5.5, spreadAngle: -0.07 }),
            Object.freeze({ forward: 13.0, lateral: 5.5, spreadAngle: 0.07 }),
          ]);
        }
        if (count === 5) {
          return Object.freeze([
            Object.freeze({ forward: 17.2, lateral: -3.4, spreadAngle: -0.04 }),
            Object.freeze({ forward: 17.8, lateral: 0 }),
            Object.freeze({ forward: 17.2, lateral: 3.4, spreadAngle: 0.04 }),
            Object.freeze({ forward: 12.6, lateral: -5.9, spreadAngle: -0.08 }),
            Object.freeze({ forward: 12.6, lateral: 5.9, spreadAngle: 0.08 }),
          ]);
        }
        // 6-gun Typhoon Corvette stepped fore + mid-fore + mid-aft batteries
        return Object.freeze([
          Object.freeze({ forward: 17.8, lateral: -2.1 }),
          Object.freeze({ forward: 17.8, lateral: 2.1 }),
          Object.freeze({ forward: 15.0, lateral: -4.8, spreadAngle: -0.05 }),
          Object.freeze({ forward: 15.0, lateral: 4.8, spreadAngle: 0.05 }),
          Object.freeze({ forward: 12.0, lateral: -6.5, spreadAngle: -0.09 }),
          Object.freeze({ forward: 12.0, lateral: 6.5, spreadAngle: 0.09 }),
        ]);
      }
      // Path B: Siege Destroyer heavy deck howitzer (1 at T1-T3 -> 2 twin dreadnought barrels at T4-T5)
      if (count === 1) {
        return Object.freeze([Object.freeze({ forward: 18.8 + tier * 0.2, lateral: 0 })]);
      }
      return buildEvenLateralOffsets(count, 19.3, 3.35);
    }

    case 'cryo': {
      if (effPath === 'A') {
        // Aimed directional crystal prism lances: 1 -> 1 -> 2 -> 2 -> 3
        if (count === 1) {
          return Object.freeze([Object.freeze({ forward: 13.5 + tier * 0.25, lateral: 0 })]);
        }
        if (count === 2) {
          return buildEvenLateralOffsets(2, 14.1, 2.95);
        }
        return Object.freeze([
          Object.freeze({ forward: 13.7, lateral: -4.0, spreadAngle: -0.08 }),
          Object.freeze({ forward: 14.5, lateral: 0 }),
          Object.freeze({ forward: 13.7, lateral: 4.0, spreadAngle: 0.08 }),
        ]);
      }
      // T0 & Path B Blizzard Spire: radial 360° pulse from center
      return Object.freeze([Object.freeze({ forward: 0, lateral: 0 })]);
    }

    case 'railgun': {
      if (effPath === 'none') {
        return Object.freeze([Object.freeze({ forward: 17.2, lateral: 0 })]);
      }
      if (effPath === 'A') {
        // Ultra-long Hypervelocity Lance
        return Object.freeze([
          Object.freeze({ forward: Number((18.0 + tier * 0.16).toFixed(2)), lateral: 0 }),
        ]);
      }
      // Stubby wide-bore Singularity Cannon
      return Object.freeze([
        Object.freeze({ forward: Number((15.3 + tier * 0.15).toFixed(2)), lateral: 0 }),
      ]);
    }

    case 'mortar': {
      if (effPath === 'none') {
        return Object.freeze([Object.freeze({ forward: 18.2, lateral: 0 })]);
      }
      if (effPath === 'A') {
        // Massive single long fluted bunker-buster howitzer
        return Object.freeze([
          Object.freeze({ forward: Number((21.0 + tier * 0.35).toFixed(2)), lateral: 0 }),
        ]);
      }
      // Path B: Rectangular 2..6 cell MLRS rocket pod box
      const span =
        count === 2 ? 4.2 : count === 3 ? 5.8 : count === 4 ? 6.6 : count === 5 ? 7.6 : 8.2;
      return buildEvenLateralOffsets(count, 15.6 + tier * 0.25, span, 0.04);
    }

    case 'tesla': {
      if (effPath === 'none') {
        return Object.freeze([Object.freeze({ forward: 0, lateral: 0 })]);
      }
      if (effPath === 'A') {
        // Storm Chain Spire lightning-fork emitter prongs: 1 -> 1 -> 2 -> 2 -> 3
        if (count === 1) {
          return Object.freeze([Object.freeze({ forward: 7.4 + tier * 0.5, lateral: 0 })]);
        }
        if (count === 2) {
          return Object.freeze([
            Object.freeze({ forward: 11.2, lateral: -3.8, spreadAngle: -0.18 }),
            Object.freeze({ forward: 11.2, lateral: 3.8, spreadAngle: 0.18 }),
          ]);
        }
        return Object.freeze([
          Object.freeze({ forward: 11.0, lateral: -4.8, spreadAngle: -0.25 }),
          Object.freeze({ forward: 12.4, lateral: 0 }),
          Object.freeze({ forward: 11.0, lateral: 4.8, spreadAngle: 0.25 }),
        ]);
      }
      // Path B: Ball-Lightning magnetic orb launch rails (1 -> 1 -> 2 -> 2 -> 3)
      if (count === 1) {
        return Object.freeze([Object.freeze({ forward: 14.0 + tier * 0.2, lateral: 0 })]);
      }
      if (count === 2) {
        return buildEvenLateralOffsets(2, 14.4, 3.4);
      }
      return Object.freeze([
        Object.freeze({ forward: 13.9, lateral: -4.6, spreadAngle: -0.12 }),
        Object.freeze({ forward: 14.8, lateral: 0 }),
        Object.freeze({ forward: 13.9, lateral: 4.6, spreadAngle: 0.12 }),
      ]);
    }

    case 'acid': {
      if (effPath === 'none') {
        return Object.freeze([Object.freeze({ forward: 14.5, lateral: 0 })]);
      }
      if (effPath === 'A') {
        // Blight Contagion plague mortar tubes: 1 -> 1 -> 2 -> 2 -> 3
        if (count === 1) {
          return Object.freeze([Object.freeze({ forward: 14.4 + tier * 0.2, lateral: 0 })]);
        }
        if (count === 2) {
          return buildEvenLateralOffsets(2, 14.8, 3.2);
        }
        return Object.freeze([
          Object.freeze({ forward: 14.4, lateral: -4.5, spreadAngle: -0.1 }),
          Object.freeze({ forward: 15.2, lateral: 0 }),
          Object.freeze({ forward: 14.4, lateral: 4.5, spreadAngle: 0.1 }),
        ]);
      }
      // Path B: Caustic Mist wide chemical atomizers (1 -> 1 -> 2 -> 2 -> 3)
      if (count === 1) {
        return Object.freeze([Object.freeze({ forward: 14.2 + tier * 0.15, lateral: 0 })]);
      }
      if (count === 2) {
        return buildEvenLateralOffsets(2, 14.4, 3.8, 0.15);
      }
      return Object.freeze([
        Object.freeze({ forward: 13.8, lateral: -5.0, spreadAngle: -0.22 }),
        Object.freeze({ forward: 14.6, lateral: 0 }),
        Object.freeze({ forward: 13.8, lateral: 5.0, spreadAngle: 0.22 }),
      ]);
    }

    case 'flak': {
      if (effPath === 'none') {
        return Object.freeze([
          Object.freeze({ forward: 16.2, lateral: -4.9 }),
          Object.freeze({ forward: 16.6, lateral: 0 }),
          Object.freeze({ forward: 16.2, lateral: 4.9 }),
        ]);
      }
      if (effPath === 'A') {
        // Elongated narrow 3-barrel GAU Rotary Executioner
        return buildEvenLateralOffsets(count, 17.2 + tier * 0.24, 2.5);
      }
      // Path B: Wide 3..6 barrel AA Shrapnel Shotgun Wall
      const span = count === 3 ? 5.2 : count === 4 ? 6.3 : count === 5 ? 7.2 : 7.8;
      return buildEvenLateralOffsets(count, 15.5 + tier * 0.14, span, 0.14);
    }

    case 'marksman': {
      if (effPath === 'none') {
        return Object.freeze([Object.freeze({ forward: 15.9, lateral: 0 })]);
      }
      if (effPath === 'A') {
        // Extended .50-cal Deadeye Anti-Materiel Sniper
        return Object.freeze([
          Object.freeze({ forward: Number((16.2 + tier * 0.2).toFixed(2)), lateral: 0 }),
        ]);
      }
      // Path B: Compact 2-barrel twin Ricochet Bola Carbine
      return buildEvenLateralOffsets(count, 14.4 + tier * 0.18, 2.8);
    }

    case 'helios': {
      if (effPath === 'none') {
        return Object.freeze([Object.freeze({ forward: 15.8, lateral: 0 })]);
      }
      if (effPath === 'A') {
        // Solar Thermal Lance focal lens
        return Object.freeze([
          Object.freeze({ forward: Number((16.2 + tier * 0.24).toFixed(2)), lateral: 0 }),
        ]);
      }
      // Path B: Prismatic Refractor 2..6 crystal facet emitter lenses around forward crown
      const maxArc = Math.min(0.84, 0.22 * (count - 1));
      const lensDist = 13.6 + tier * 0.24;
      const facets: TurretMuzzleLocalOffset[] = [];
      for (let i = 0; i < count; i++) {
        const frac = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
        const theta = frac * maxArc;
        facets.push(
          Object.freeze({
            forward: Number((Math.cos(theta) * lensDist).toFixed(2)),
            lateral: Number((Math.sin(theta) * lensDist).toFixed(2)),
            spreadAngle: Number(theta.toFixed(3)),
          })
        );
      }
      return Object.freeze(facets);
    }

    case 'ripper': {
      if (effPath === 'none') {
        return Object.freeze([Object.freeze({ forward: 13.2, lateral: 0 })]);
      }
      if (effPath === 'A') {
        // Ricochet Buzzsaw: 1 -> 1 -> 2 -> 3 -> 4 parallel spinning saw discs
        const span = count === 1 ? 0 : count === 2 ? 3.4 : count === 3 ? 4.8 : 5.7;
        return buildEvenLateralOffsets(count, 13.6 + tier * 0.12, span, 0.06);
      }
      // Path B: Grinder Chakram winch-arm launcher (1 -> 1 -> 2 -> 2 -> 2 hollow ring chakrams)
      const span = count === 1 ? 0 : 3.6;
      return buildEvenLateralOffsets(count, 13.8 + tier * 0.12, span);
    }

    case 'torpedo_barge': {
      if (effPath === 'none') {
        // Fixed T0: 1 single central heavy torpedo launch tube!
        return Object.freeze([Object.freeze({ forward: 17.8, lateral: 0 })]);
      }
      if (effPath === 'A') {
        // Seeker Missile Cruiser vertical-launch VLS deck cells: 2 -> 2 -> 3 -> 4 -> 6
        if (count === 2) {
          return Object.freeze([
            Object.freeze({ forward: 12.6, lateral: -3.4 }),
            Object.freeze({ forward: 12.6, lateral: 3.4 }),
          ]);
        }
        if (count === 3) {
          return Object.freeze([
            Object.freeze({ forward: 14.4, lateral: 0 }),
            Object.freeze({ forward: 9.8, lateral: -3.8 }),
            Object.freeze({ forward: 9.8, lateral: 3.8 }),
          ]);
        }
        if (count === 4) {
          return Object.freeze([
            Object.freeze({ forward: 14.4, lateral: -3.4 }),
            Object.freeze({ forward: 14.4, lateral: 3.4 }),
            Object.freeze({ forward: 9.4, lateral: -3.4 }),
            Object.freeze({ forward: 9.4, lateral: 3.4 }),
          ]);
        }
        // 6-Cell Aegis Arsenal VLS matrix (3x2 forward deck hatches)
        return Object.freeze([
          Object.freeze({ forward: 15.2, lateral: -3.5 }),
          Object.freeze({ forward: 15.2, lateral: 3.5 }),
          Object.freeze({ forward: 10.6, lateral: -3.5 }),
          Object.freeze({ forward: 10.6, lateral: 3.5 }),
          Object.freeze({ forward: 6.0, lateral: -3.5 }),
          Object.freeze({ forward: 6.0, lateral: 3.5 }),
        ]);
      }
      // Path B: Maelstrom Depth-Charge Whirlpool Mortar (1 at T1-T3 -> 2 at T4-T5)
      if (count === 1) {
        return Object.freeze([Object.freeze({ forward: 15.8 + tier * 0.3, lateral: 0 })]);
      }
      return buildEvenLateralOffsets(count, 16.8 + (tier - 3) * 0.3, 4.8);
    }

    case 'thumper': {
      return Object.freeze([Object.freeze({ forward: 0, lateral: 0 })]);
    }

    case 'emp': {
      if (effPath === 'B') {
        // Aimed Null-Field Projector: 1 (T1-T3) -> 2 (T4-T5) twin-prong disruptor emitters
        if (count === 1) {
          return Object.freeze([
            Object.freeze({ forward: Number((14.0 + tier * 0.25).toFixed(2)), lateral: 0 }),
          ]);
        }
        return buildEvenLateralOffsets(count, 14.8 + (tier - 3) * 0.25, 3.6);
      }
      return Object.freeze([Object.freeze({ forward: 0, lateral: 0 })]);
    }

    default:
      return EMPTY_MUZZLE_OFFSETS;
  }
}

const PREBAKED_MUZZLE_TABLE: Record<string, readonly TurretMuzzleLocalOffset[]> = (() => {
  const table: Record<string, readonly TurretMuzzleLocalOffset[]> = {};
  for (const def of TOWER_DEFS) {
    table[`${def.id}|none|0`] = computeMuzzleOffsetsForSpec(def, 'none', 0);
    for (const p of ['A', 'B'] as const) {
      for (let t = 1; t <= 5; t++) {
        table[`${def.id}|${p}|${t}`] = computeMuzzleOffsetsForSpec(def, p, t);
      }
    }
  }
  return table;
})();

/**
 * Returns zero-allocation immutable local `(forward, lateral, spreadAngle)` muzzle offsets
 * matching `getTowerActiveBarrelCount(def, pathId, pathTier)` 1-to-1 AND matching the
 * exact physical barrel/nozzle/tube/VLS/lens/blade tips drawn in `drawDynamicTurret`.
 */
export function getTowerMuzzleLocalOffsets(
  towerId: string,
  pathId: TowerActivePathId = 'none',
  pathTier = 0
): readonly { forward: number; lateral: number; spreadAngle?: number }[] {
  const clampedTier = Math.max(
    0,
    Math.min(5, Math.floor(Number.isFinite(pathTier) ? pathTier : 0))
  );
  const effPath: TowerActivePathId =
    clampedTier <= 0 || pathId === 'none' ? 'none' : pathId === 'B' ? 'B' : 'A';
  const effTier = effPath === 'none' ? 0 : clampedTier;
  return PREBAKED_MUZZLE_TABLE[`${towerId}|${effPath}|${effTier}`] ?? EMPTY_MUZZLE_OFFSETS;
}

/**
 * Transforms `getTowerMuzzleLocalOffsets` into exact world-space `(x, y, angle)` muzzle points.
 * Pass a reusable `out` array to perform zero heap allocations in 60 FPS combat/VFX loops.
 */
export function getTowerMuzzleWorldPositions(
  towerId: string,
  worldX: number,
  worldY: number,
  aimAngle: number,
  pathId: TowerActivePathId = 'none',
  pathTier = 0,
  out?: TurretMuzzlePoint[]
): TurretMuzzlePoint[] {
  const offsets = getTowerMuzzleLocalOffsets(towerId, pathId, pathTier);
  const result = out ?? [];
  const n = offsets.length;
  const cos = Math.cos(aimAngle);
  const sin = Math.sin(aimAngle);

  for (let i = 0; i < n; i++) {
    const off = offsets[i];
    const wx = worldX + cos * off.forward - sin * off.lateral;
    const wy = worldY + sin * off.forward + cos * off.lateral;
    const wa = aimAngle + (off.spreadAngle ?? 0);
    const existing = result[i];
    if (existing) {
      existing.x = wx;
      existing.y = wy;
      existing.angle = wa;
      existing.lateralOffset = off.lateral;
      existing.forwardDist = off.forward;
    } else {
      result.push({
        x: wx,
        y: wy,
        angle: wa,
        lateralOffset: off.lateral,
        forwardDist: off.forward,
      });
    }
  }
  result.length = n;
  return result;
}

function resolveTowerDeliveryMode(
  def: TowerDef,
  pathId: TowerActivePathId,
  pathTier: number
): TowerDeliveryMode {
  if (!def.tracks || pathTier <= 0 || pathId === 'none') return 'default';
  return def.tracks.paths[pathId]?.deliveryMode ?? 'default';
}

/**
 * Returns the maximum radial extent (in world units from tower center) of any drawn
 * geometry for the given archetype & evolution tier (`0..5`). Strictly `<= maxFootprintRadius - 0.5`
 * across all archetypes, all 6 perk tiers (`0..5`), and maxed stat tiers.
 */
export function getTowerVisualBoundsRadius(
  archetype: TowerArchetype,
  perkRank: number,
  maxStatRank = 1
): number {
  const safeRank = Number.isFinite(perkRank) ? Math.floor(perkRank) : 0;
  const perk = Math.max(0, Math.min(5, safeRank));
  const highStat = maxStatRank >= 4 ? 0.015 : 0;
  const maxR =
    archetype === 'kinetic'
      ? MAX_TOWER_FOOTPRINT_RADIUS.vulcan
      : archetype === 'flamethrower'
        ? MAX_TOWER_FOOTPRINT_RADIUS.pyro
        : archetype === 'gunboat'
          ? MAX_TOWER_FOOTPRINT_RADIUS.gunboat
          : archetype === 'cryo'
            ? MAX_TOWER_FOOTPRINT_RADIUS.cryo
            : archetype === 'railgun'
              ? MAX_TOWER_FOOTPRINT_RADIUS.railgun
              : archetype === 'mortar'
                ? MAX_TOWER_FOOTPRINT_RADIUS.mortar
                : archetype === 'tesla'
                  ? MAX_TOWER_FOOTPRINT_RADIUS.tesla
                  : archetype === 'acid'
                    ? MAX_TOWER_FOOTPRINT_RADIUS.acid
                    : archetype === 'radar'
                      ? MAX_TOWER_FOOTPRINT_RADIUS.radar
                      : archetype === 'flak'
                        ? MAX_TOWER_FOOTPRINT_RADIUS.flak
                        : archetype === 'marksman'
                          ? MAX_TOWER_FOOTPRINT_RADIUS.marksman
                          : archetype === 'helios'
                            ? MAX_TOWER_FOOTPRINT_RADIUS.helios
                            : archetype === 'ripper'
                              ? MAX_TOWER_FOOTPRINT_RADIUS.ripper
                              : archetype === 'torpedo_barge'
                                ? MAX_TOWER_FOOTPRINT_RADIUS.torpedo_barge
                                : archetype === 'thumper'
                                  ? MAX_TOWER_FOOTPRINT_RADIUS.thumper
                                  : archetype === 'emp'
                                    ? MAX_TOWER_FOOTPRINT_RADIUS.emp
                                    : MAX_TOWER_FOOTPRINT_RADIUS.barricade;

  const ratioTable: readonly [number, number, number, number, number, number] =
    archetype === 'railgun' || archetype === 'marksman'
      ? [0.86, 0.88, 0.9, 0.92, 0.935, 0.95]
      : archetype === 'gunboat' || archetype === 'torpedo_barge'
        ? [0.85, 0.875, 0.895, 0.915, 0.935, 0.95]
        : archetype === 'mortar' || archetype === 'thumper'
          ? [0.83, 0.86, 0.885, 0.91, 0.93, 0.95]
          : archetype === 'cryo' ||
              archetype === 'tesla' ||
              archetype === 'radar' ||
              archetype === 'emp'
            ? [0.82, 0.85, 0.88, 0.905, 0.93, 0.95]
            : [0.83, 0.86, 0.885, 0.91, 0.93, 0.95];

  const ratioByPerk = ratioTable[perk];
  return Math.min(
    maxR - 0.5,
    Number((maxR * Math.min(0.965, ratioByPerk + highStat)).toFixed(2))
  );
}

// =============================================================================
// VISUAL-ONLY TURRET RUNTIME STATE (BARREL HEAT, SPIN, CHARGE & VENTING)
// =============================================================================

export type BarrelGlowStyle =
  | 'none'
  | 'thermal_metal'
  | 'ion_cyan'
  | 'solar_thermal'
  | 'emp_violet'
  | 'frost_cyan'
  | 'chemical_lime'
  | 'seismic_amber';

export type MuzzleWispStyle =
  | 'none'
  | 'cordite'
  | 'ember_smoke'
  | 'ion_vapor'
  | 'heat_shimmer'
  | 'frost_vapor'
  | 'chemical_vapor';

export interface TurretBarrelVfxProfile {
  enabled: boolean;
  glowStyle: BarrelGlowStyle;
  wispStyle: MuzzleWispStyle;
  heatImpulse: number;
  continuousRate: number;
  coolDecay: number;
}

/**
 * Single-source visual-only barrel glow & muzzle-wisp archetype mapping across all 17 roster entries.
 * Zero gameplay stat impact. Excludes Radar (0/0 muzzles) and Trap Blueprint strictly.
 */
export function resolveTurretBarrelVfxProfile(
  towerId: string,
  archetype: TowerArchetype,
  pathId: TowerActivePathId = 'none',
  pathTier = 0
): TurretBarrelVfxProfile {
  const isPathB = pathTier > 0 && pathId === 'B';
  if (archetype === 'radar' || archetype === 'barricade' || towerId === 'radar' || towerId === 'barricade') {
    return {
      enabled: false,
      glowStyle: 'none',
      wispStyle: 'none',
      heatImpulse: 0,
      continuousRate: 0,
      coolDecay: 1,
    };
  }
  switch (archetype) {
    case 'kinetic':
    case 'flak':
      return {
        enabled: true,
        glowStyle: 'thermal_metal',
        wispStyle: 'cordite',
        heatImpulse: 0.075,
        continuousRate: 0.52,
        coolDecay: 0.82,
      };
    case 'gunboat':
    case 'marksman':
    case 'mortar':
    case 'torpedo_barge':
      return {
        enabled: true,
        glowStyle: 'thermal_metal',
        wispStyle: 'cordite',
        heatImpulse: archetype === 'gunboat' ? 0.12 : 0.26,
        continuousRate: 0.5,
        coolDecay: 0.82,
      };
    case 'flamethrower':
      return {
        enabled: true,
        glowStyle: 'thermal_metal',
        wispStyle: isPathB ? 'cordite' : 'ember_smoke',
        heatImpulse: isPathB ? 0.22 : 0.12,
        continuousRate: 0.56,
        coolDecay: 0.82,
      };
    case 'railgun':
    case 'tesla':
      return {
        enabled: true,
        glowStyle: 'ion_cyan',
        wispStyle: 'ion_vapor',
        heatImpulse: archetype === 'railgun' ? 0.26 : 0.14,
        continuousRate: 0.48,
        coolDecay: 0.85,
      };
    case 'helios':
      return {
        enabled: true,
        glowStyle: 'solar_thermal',
        wispStyle: 'heat_shimmer',
        heatImpulse: 0.14,
        continuousRate: 0.56,
        coolDecay: 0.8,
      };
    case 'emp':
      return {
        enabled: true,
        glowStyle: 'emp_violet',
        wispStyle: 'ion_vapor',
        heatImpulse: 0.26,
        continuousRate: 0.48,
        coolDecay: 0.86,
      };
    case 'cryo':
      return {
        enabled: true,
        glowStyle: 'frost_cyan',
        wispStyle: 'frost_vapor',
        heatImpulse: 0.26,
        continuousRate: 0.5,
        coolDecay: 0.82,
      };
    case 'acid':
      return {
        enabled: true,
        glowStyle: 'chemical_lime',
        wispStyle: 'chemical_vapor',
        heatImpulse: 0.16,
        continuousRate: 0.5,
        coolDecay: 0.84,
      };
    case 'ripper':
      return {
        enabled: true,
        glowStyle: 'thermal_metal',
        wispStyle: 'none',
        heatImpulse: 0.16,
        continuousRate: 0.45,
        coolDecay: 0.88,
      };
    case 'thumper':
      return {
        enabled: true,
        glowStyle: 'seismic_amber',
        wispStyle: 'none',
        heatImpulse: 0.26,
        continuousRate: 0.45,
        coolDecay: 0.85,
      };
    default:
      return {
        enabled: true,
        glowStyle: 'thermal_metal',
        wispStyle: 'cordite',
        heatImpulse: 0.12,
        continuousRate: 0.5,
        coolDecay: 0.82,
      };
  }
}

/**
 * Maps normalized `barrelHeat` (0..1) to the fraction of barrel length glowing backward
 * from the muzzle tip (`0%` length back -> max `~80%` toward receiver, never 100% instantly).
 */
export function computeBarrelHeatCreepFraction(barrelHeat: number): number {
  const h = Math.max(0, Math.min(1, Number.isFinite(barrelHeat) ? barrelHeat : 0));
  if (h <= 0.01) return 0;
  return Math.min(0.82, 0.8 * Math.pow(h, 0.85));
}

export interface TurretVisualRuntime {
  barrelHeat: number;
  barrelHeats: number[];
  spinPhase: number;
  spinSpeed: number;
  chargeLevel: number;
  ventTimer: number;
  wispCursor: number;
}

export function createDefaultTurretVisualRuntime(): TurretVisualRuntime {
  return {
    barrelHeat: 0,
    barrelHeats: [0, 0, 0, 0, 0, 0],
    spinPhase: 0,
    spinSpeed: 0,
    chargeLevel: 1,
    ventTimer: 0.22,
    wispCursor: 0,
  };
}

export interface StepTurretVisualResult {
  emitVentWisp: boolean;
  isColdFrost: boolean;
  wispStyle: MuzzleWispStyle;
  wispMuzzleMask: number;
}

/**
 * Pure visual state stepper for per-turret barrel heat climb/cooldown (clamped dt so
 * background tabs never spike), per-barrel tracking, rotary spin inertia, capacitor
 * charge pulses, and muzzle-tip wisp triggers. Zero gameplay DPS impact.
 */
export function stepTurretVisualState(
  runtime: TurretVisualRuntime,
  params: {
    archetype: TowerArchetype;
    dt: number;
    firedThisStep: boolean;
    firingContinuous: boolean;
    cooldown: number;
    fireInterval: number;
    activeMuzzleMask?: number;
    towerId?: string;
    pathId?: TowerActivePathId;
    pathTier?: number;
  }
): StepTurretVisualResult {
  const dt = Math.min(0.1, Math.max(0, Number.isFinite(params.dt) ? params.dt : 0));
  const arch = params.archetype;
  const profile = resolveTurretBarrelVfxProfile(
    params.towerId ?? arch,
    arch,
    params.pathId ?? 'none',
    params.pathTier ?? 0
  );
  const isColdFrost = arch === 'cryo';

  // Ensure legacy runtime snapshots gain pre-allocated per-barrel array
  if (!runtime.barrelHeats || runtime.barrelHeats.length < 6) {
    const seed = Math.max(0, Math.min(1, runtime.barrelHeat || 0));
    runtime.barrelHeats = [seed, seed, seed, seed, seed, seed];
  }

  // Strictly exclude Radar (0/0 muzzles) and Trap Blueprint from barrel heat & smoke
  if (!profile.enabled) {
    runtime.barrelHeat = 0;
    for (let i = 0; i < 6; i++) runtime.barrelHeats[i] = 0;
    runtime.chargeLevel = 1;
    runtime.spinSpeed = arch === 'radar' ? 1.9 : 0;
    runtime.spinPhase = (runtime.spinPhase + runtime.spinSpeed * dt) % (Math.PI * 2);
    return {
      emitVentWisp: false,
      isColdFrost: false,
      wispStyle: 'none',
      wispMuzzleMask: 0,
    };
  }

  // 1. Per-barrel thermal climb & smooth exponential cooldown (clamped 0..1)
  const mask =
    params.activeMuzzleMask === undefined || params.activeMuzzleMask === 0
      ? 0xffff
      : params.activeMuzzleMask;
  const coolFactor = dt > 0 ? Math.exp(-dt * profile.coolDecay) : 1;
  let maxHeat = 0;
  for (let b = 0; b < 6; b++) {
    const isActiveBarrel = (mask & (1 << b)) !== 0;
    let bh = runtime.barrelHeats[b];
    if (params.firedThisStep && isActiveBarrel) {
      bh = Math.min(1, Math.max(0, bh + profile.heatImpulse));
    } else if (params.firingContinuous && isActiveBarrel) {
      bh = Math.min(1, Math.max(0, bh + profile.continuousRate * dt));
    } else if (bh > 0 && dt > 0) {
      bh *= coolFactor;
      if (bh < 0.002) bh = 0;
    }
    bh = Math.min(1, Math.max(0, bh));
    runtime.barrelHeats[b] = bh;
    if (bh > maxHeat) maxHeat = bh;
  }
  runtime.barrelHeat = maxHeat;

  // 2. Rotary barrel / sawblade / cryo / coil angular inertia
  const idleSpin =
    arch === 'ripper'
      ? 4.2
      : arch === 'cryo'
        ? 1.35
        : arch === 'tesla' || arch === 'emp'
          ? 1.5
          : arch === 'gunboat'
            ? 2.2
            : arch === 'thumper'
              ? 1.4
              : 0;
  const activeSpin =
    arch === 'kinetic'
      ? 18.5
      : arch === 'flak'
        ? 13.0
        : arch === 'ripper'
          ? 16.0
          : arch === 'cryo'
            ? 4.2
            : arch === 'thumper'
              ? 5.5
              : idleSpin;
  const targetSpin =
    params.firedThisStep || params.firingContinuous || runtime.barrelHeat > 0.22
      ? Math.max(idleSpin, activeSpin * (0.45 + 0.55 * runtime.barrelHeat))
      : idleSpin;
  const accel = targetSpin > runtime.spinSpeed ? 9.5 : 3.2;
  runtime.spinSpeed += (targetSpin - runtime.spinSpeed) * Math.min(1, dt * accel);
  runtime.spinPhase = (runtime.spinPhase + runtime.spinSpeed * dt) % (Math.PI * 2);

  // 3. Capacitor / chamber charge progress (0 -> 1 between shots)
  if (params.firingContinuous) {
    runtime.chargeLevel = Math.min(1, 0.55 + runtime.barrelHeat * 0.45);
  } else if (params.fireInterval > 0.001) {
    const rawCharge = 1 - Math.min(1, Math.max(0, params.cooldown / params.fireInterval));
    runtime.chargeLevel = Math.min(1, Math.max(0, rawCharge));
  } else {
    runtime.chargeLevel = 1;
  }

  // 4. Throttled muzzle-tip wispy vapor/smoke (cooldown wisps OR sparse peak sustained wisps)
  let emitVentWisp = false;
  const canWispCooling =
    !params.firedThisStep && !params.firingContinuous && runtime.barrelHeat >= 0.35;
  const canWispPeak = runtime.barrelHeat >= 0.72;
  if (profile.wispStyle !== 'none' && (canWispCooling || canWispPeak)) {
    runtime.ventTimer -= dt;
    if (runtime.ventTimer <= 0) {
      runtime.ventTimer = canWispCooling ? 0.24 : 0.34;
      runtime.wispCursor = ((runtime.wispCursor ?? 0) + 1) % 6;
      emitVentWisp = true;
    }
  } else {
    runtime.ventTimer = Math.min(runtime.ventTimer, 0.14);
  }

  return {
    emitVentWisp,
    isColdFrost,
    wispStyle: emitVentWisp ? profile.wispStyle : 'none',
    wispMuzzleMask: mask,
  };
}

const WISP_MUZZLE_SCRATCH: TurretMuzzlePoint[] = [];

/**
 * Resolves the exact world-space barrel-tip coordinate for a muzzle wisp emitter.
 * Strictly reuses `getTowerMuzzleWorldPositions`. Returns `null` for Radar / Trap Blueprint
 * or any turret with zero muzzles.
 */
export function computeMuzzleWispOrigin(
  towerId: string,
  worldX: number,
  worldY: number,
  aimAngle: number,
  pathId: TowerActivePathId = 'none',
  pathTier = 0,
  activeMuzzleMask = 0xffff,
  wispIndex = 0,
  outBuf: TurretMuzzlePoint[] = WISP_MUZZLE_SCRATCH
): { x: number; y: number; angle: number } | null {
  if (towerId === 'radar' || towerId === 'barricade') return null;
  const muzzles = getTowerMuzzleWorldPositions(
    towerId,
    worldX,
    worldY,
    aimAngle,
    pathId,
    pathTier,
    outBuf
  );
  if (muzzles.length === 0) return null;
  const mask = activeMuzzleMask === 0 ? 0xffff : activeMuzzleMask;
  const start = Math.abs(Math.floor(wispIndex)) % muzzles.length;
  for (let offset = 0; offset < muzzles.length; offset++) {
    const idx = (start + offset) % muzzles.length;
    if ((mask & (1 << idx)) !== 0) {
      const m = muzzles[idx];
      return { x: m.x, y: m.y, angle: m.angle };
    }
  }
  const fallback = muzzles[start];
  return { x: fallback.x, y: fallback.y, angle: fallback.angle };
}

// =============================================================================
// COLOUR & CACHED OFFSCREEN RADIAL GLOW HELPERS (ZERO SHADOWBLUR!)
// =============================================================================

function parseHexRgb(color: string): [number, number, number] | null {
  const c = color.trim();
  if (!c.startsWith('#')) return null;
  if (c.length === 4) {
    return [
      parseInt(c[1] + c[1], 16),
      parseInt(c[2] + c[2], 16),
      parseInt(c[3] + c[3], 16),
    ];
  }
  if (c.length >= 7) {
    return [
      parseInt(c.slice(1, 3), 16),
      parseInt(c.slice(3, 5), 16),
      parseInt(c.slice(5, 7), 16),
    ];
  }
  return null;
}

export function lerpHexColor(a: string, b: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= 0.001) return a;
  if (clamped >= 0.999) return b;
  const ra = parseHexRgb(a);
  const rb = parseHexRgb(b);
  if (!ra || !rb) return clamped < 0.5 ? a : b;
  const r = Math.round(ra[0] + (rb[0] - ra[0]) * clamped);
  const g = Math.round(ra[1] + (rb[1] - ra[1]) * clamped);
  const bl = Math.round(ra[2] + (rb[2] - ra[2]) * clamped);
  return `rgb(${r}, ${g}, ${bl})`;
}

/**
 * Resolves barrel/emitter thermal tint along `heatCool -> heatMid -> heatHot`,
 * or sub-zero frost/ice shift (`#0284c7 -> #38bdf8 -> #f0f9ff`) for Cryo turrets.
 */
export function resolveBarrelHeatColor(
  archetype: TowerArchetype,
  barrelHeat: number,
  colourSet: ColourSetPalette
): string {
  const h = Math.max(0, Math.min(1, barrelHeat));
  if (archetype === 'cryo') {
    return h < 0.5
      ? lerpHexColor('#0284c7', '#38bdf8', h * 2)
      : lerpHexColor('#38bdf8', '#f0f9ff', (h - 0.5) * 2);
  }
  return h < 0.55
    ? lerpHexColor(colourSet.heatCool, colourSet.heatMid, h / 0.55)
    : lerpHexColor(colourSet.heatMid, colourSet.heatHot, (h - 0.55) / 0.45);
}

const MAX_GLOW_SPRITE_CACHE = 48;
const glowSpriteCache = new Map<string, HTMLCanvasElement>();

/**
 * Pre-baked 64x64 radial glow sprite replacing expensive per-frame canvas blur filters.
 */
export function getCachedRadialGlowSprite(color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = color.trim();
  const hit = glowSpriteCache.get(key);
  if (hit) return hit;

  if (glowSpriteCache.size >= MAX_GLOW_SPRITE_CACHE) {
    const oldest = glowSpriteCache.keys().next().value;
    if (oldest !== undefined) glowSpriteCache.delete(oldest);
  }

  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (!g || typeof g.createRadialGradient !== 'function') return null;

  const rgb = parseHexRgb(key);
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  if (rgb) {
    grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.9)`);
    grad.addColorStop(0.42, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.36)`);
    grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
  } else {
    grad.addColorStop(0, key);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glowSpriteCache.set(key, c);
  return c;
}

export function drawSoftGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number
): void {
  if (alpha <= 0.01 || radius <= 0.5) return;
  const sprite = getCachedRadialGlowSprite(color);
  ctx.save();
  ctx.globalAlpha *= Math.min(1, alpha);
  if (sprite && typeof ctx.drawImage === 'function') {
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
  } else {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

const MAX_THERMAL_STRIP_CACHE = 16;
const barrelThermalStripCache = new Map<BarrelGlowStyle, HTMLCanvasElement>();

/**
 * Pre-caches a 64x16 tip-to-base thermal gradient strip per glow style (left = cool/transparent
 * advancing edge, right = peak yellow-white / ion-white muzzle tip). Zero per-frame gradient
 * allocation and zero `shadowBlur`.
 */
export function getCachedBarrelThermalStrip(
  glowStyle: BarrelGlowStyle
): HTMLCanvasElement | null {
  if (glowStyle === 'none' || typeof document === 'undefined') return null;
  const hit = barrelThermalStripCache.get(glowStyle);
  if (hit) return hit;

  if (barrelThermalStripCache.size >= MAX_THERMAL_STRIP_CACHE) {
    const oldest = barrelThermalStripCache.keys().next().value;
    if (oldest !== undefined) barrelThermalStripCache.delete(oldest);
  }

  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 16;
  const g = c.getContext('2d');
  if (!g || typeof g.createLinearGradient !== 'function') return null;

  const grad = g.createLinearGradient(0, 0, 64, 0);
  switch (glowStyle) {
    case 'thermal_metal':
      grad.addColorStop(0, 'rgba(127, 29, 29, 0)');
      grad.addColorStop(0.22, 'rgba(153, 27, 27, 0.72)');
      grad.addColorStop(0.58, 'rgba(249, 115, 22, 0.88)');
      grad.addColorStop(0.84, 'rgba(253, 224, 71, 0.94)');
      grad.addColorStop(1, 'rgba(254, 252, 232, 0.98)');
      break;
    case 'ion_cyan':
      grad.addColorStop(0, 'rgba(12, 74, 110, 0)');
      grad.addColorStop(0.25, 'rgba(2, 132, 199, 0.68)');
      grad.addColorStop(0.65, 'rgba(56, 189, 248, 0.88)');
      grad.addColorStop(1, 'rgba(240, 249, 255, 0.98)');
      break;
    case 'solar_thermal':
      grad.addColorStop(0, 'rgba(124, 45, 18, 0)');
      grad.addColorStop(0.25, 'rgba(234, 88, 12, 0.75)');
      grad.addColorStop(0.65, 'rgba(251, 191, 36, 0.92)');
      grad.addColorStop(1, 'rgba(255, 251, 235, 0.98)');
      break;
    case 'emp_violet':
      grad.addColorStop(0, 'rgba(88, 28, 135, 0)');
      grad.addColorStop(0.28, 'rgba(147, 51, 234, 0.72)');
      grad.addColorStop(0.68, 'rgba(216, 180, 254, 0.88)');
      grad.addColorStop(1, 'rgba(250, 245, 255, 0.98)');
      break;
    case 'frost_cyan':
      grad.addColorStop(0, 'rgba(3, 105, 161, 0)');
      grad.addColorStop(0.28, 'rgba(14, 165, 233, 0.68)');
      grad.addColorStop(0.68, 'rgba(125, 211, 252, 0.88)');
      grad.addColorStop(1, 'rgba(240, 249, 255, 0.98)');
      break;
    case 'chemical_lime':
      grad.addColorStop(0, 'rgba(54, 83, 20, 0)');
      grad.addColorStop(0.28, 'rgba(101, 163, 13, 0.7)');
      grad.addColorStop(0.68, 'rgba(163, 230, 53, 0.88)');
      grad.addColorStop(1, 'rgba(236, 252, 203, 0.96)');
      break;
    case 'seismic_amber':
      grad.addColorStop(0, 'rgba(120, 53, 15, 0)');
      grad.addColorStop(0.28, 'rgba(217, 119, 6, 0.72)');
      grad.addColorStop(0.68, 'rgba(251, 191, 36, 0.9)');
      grad.addColorStop(1, 'rgba(254, 249, 195, 0.96)');
      break;
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 16);
  barrelThermalStripCache.set(glowStyle, c);
  return c;
}

function getBarrelTipGlintColor(glowStyle: BarrelGlowStyle): string {
  switch (glowStyle) {
    case 'ion_cyan':
    case 'frost_cyan':
      return '#7dd3fc';
    case 'emp_violet':
      return '#d8b4fe';
    case 'chemical_lime':
      return '#bef264';
    case 'seismic_amber':
      return '#fbbf24';
    case 'solar_thermal':
      return '#fde047';
    default:
      return '#fb923c';
  }
}

/**
 * Draws gradual muzzle-tip-to-receiver thermal/energy glow along each firing barrel
 * using pre-cached offscreen gradient strips. Starts strictly at the muzzle tip (`0%`)
 * and creeps backward up to `~80%` of barrel length at sustained peak.
 */
function drawGradualBarrelTipGlow(
  ctx: CanvasRenderingContext2D,
  towerId: string,
  archetype: TowerArchetype,
  pathId: TowerActivePathId,
  perk: number,
  muzzles: readonly TurretMuzzleLocalOffset[],
  barrelHeat: number,
  barrelHeats: readonly number[] | undefined,
  kick: number,
  highDetail: boolean
): void {
  const profile = resolveTurretBarrelVfxProfile(towerId, archetype, pathId, perk);
  if (!profile.enabled || profile.glowStyle === 'none' || barrelHeat <= 0.04) return;
  if (muzzles.length === 0) return;

  const strip = getCachedBarrelThermalStrip(profile.glowStyle);
  const glintColor = getBarrelTipGlintColor(profile.glowStyle);
  const barHalfH =
    archetype === 'mortar' || archetype === 'gunboat' || archetype === 'torpedo_barge'
      ? 2.2
      : archetype === 'railgun' || archetype === 'marksman' || archetype === 'helios'
        ? 1.55
        : muzzles.length >= 5
          ? 0.95
          : 1.45;

  ctx.save();
  for (let i = 0; i < muzzles.length; i++) {
    const m = muzzles[i];
    const h = Math.max(0, Math.min(1, barrelHeats?.[i] ?? barrelHeat));
    if (h <= 0.04) continue;

    // Omni-directional radial emitters (Cryo Base/Path B, Thumper, Tesla Base, EMP Base)
    if (Math.abs(m.forward) < 2.0 && Math.abs(m.lateral) < 0.5) {
      drawSoftGlow(ctx, 0, 0, 4.5 + h * 4.5, glintColor, h * 0.42);
      continue;
    }

    const tipX = m.forward + kick;
    const baseStart = Math.max(1.8, m.forward * 0.2);
    const usableLen = Math.max(3.5, tipX - baseStart);
    const creepFrac = computeBarrelHeatCreepFraction(h);
    const glowLen = Math.max(1.6, usableLen * creepFrac);
    const startX = tipX - glowLen;

    ctx.save();
    if (m.spreadAngle) {
      ctx.translate(tipX, m.lateral);
      ctx.rotate(m.spreadAngle);
      ctx.translate(-tipX, -m.lateral);
    }
    ctx.globalAlpha = Math.min(0.92, 0.28 + h * 0.64);
    if (strip && typeof ctx.drawImage === 'function') {
      ctx.drawImage(
        strip,
        0,
        0,
        64,
        16,
        startX,
        m.lateral - barHalfH,
        glowLen,
        barHalfH * 2
      );
    } else {
      ctx.fillStyle = glintColor;
      ctx.fillRect(startX, m.lateral - barHalfH, glowLen, barHalfH * 2);
    }
    ctx.restore();

    if (highDetail && h > 0.35) {
      drawSoftGlow(
        ctx,
        tipX,
        m.lateral,
        3.2 + h * 3.8,
        glintColor,
        Math.min(0.58, (h - 0.2) * 0.58)
      );
    }
  }
  ctx.restore();
}

// =============================================================================
// OFFSCREEN STATIC 2.5D BASE-STAMP CACHE (BOUNDED 256-ENTRY LRU)
// Keyed by (spritePackId, turretId, pathId, pathTier, masteryTier, colourSetId, themeId, dprBucket)
// =============================================================================

export const MAX_BASE_STAMP_CACHE_ENTRIES = 256;

interface CachedBaseStamp {
  canvas: HTMLCanvasElement;
  halfWorldSpan: number;
  pixelScale: number;
}

const baseStampCache = new Map<string, CachedBaseStamp>();

export function buildTowerBaseStampCacheKey(params: {
  spritePackId: string;
  turretId: string;
  inRunTier?: number;
  pathId?: TowerActivePathId;
  pathTier?: number;
  masteryTier?: number;
  colourSetId: string;
  themeId: string;
  dprBucket: number;
}): string {
  const mTier = params.masteryTier ?? 0;
  const rawTier = params.pathTier ?? params.inRunTier ?? 0;
  const tier = Math.max(0, Math.min(5, Math.floor(rawTier)));
  const effPath: TowerActivePathId =
    tier <= 0 ? 'none' : params.pathId && params.pathId !== 'none' ? params.pathId : 'none';
  return `${params.spritePackId}|${params.turretId}|${effPath}|${tier}|${mTier}|${params.colourSetId}|${params.themeId}|${params.dprBucket}`;
}

export function clearTowerStampCache(): void {
  baseStampCache.clear();
}

export function getTowerStampCacheStats(): {
  size: number;
  maxEntries: number;
  keys: string[];
} {
  return {
    size: baseStampCache.size,
    maxEntries: MAX_BASE_STAMP_CACHE_ENTRIES,
    keys: Array.from(baseStampCache.keys()),
  };
}

export function quantizeDprBucket(pixelScale: number): number {
  if (pixelScale <= 1.15) return 1;
  if (pixelScale <= 1.75) return 1.5;
  if (pixelScale <= 2.4) return 2;
  return 3;
}

export function computeMasteryTrimTier(masteryLevel: number): 0 | 1 | 2 | 3 {
  if (masteryLevel >= 18) return 3;
  if (masteryLevel >= 8) return 2;
  if (masteryLevel >= 2) return 1;
  return 0;
}

function getOrBakeStaticBaseStamp(
  pack: TurretSpritePack,
  params: {
    towerId: string;
    archetype: TowerArchetype;
    maxRadius: number;
    inRunTier: TurretInRunTier;
    pathId: TowerActivePathId;
    pathTier: TurretInRunTier;
    deliveryMode: TowerDeliveryMode;
    masteryLevel: number;
    colourSetId: string;
    themeId: string;
    dprBucket: number;
    colourSet: ColourSetPalette;
    canvasTheme: CanvasThemePalette & ResolvedCanvasThemeTokens;
  }
): CachedBaseStamp | null {
  if (typeof document === 'undefined') return null;

  const masteryTier = computeMasteryTrimTier(params.masteryLevel);
  const key = buildTowerBaseStampCacheKey({
    spritePackId: pack.id,
    turretId: params.towerId,
    inRunTier: params.inRunTier,
    pathId: params.pathId,
    pathTier: params.pathTier,
    masteryTier,
    colourSetId: params.colourSetId,
    themeId: params.themeId,
    dprBucket: params.dprBucket,
  });

  const existing = baseStampCache.get(key);
  if (existing) {
    baseStampCache.delete(key);
    baseStampCache.set(key, existing);
    return existing;
  }

  if (baseStampCache.size >= MAX_BASE_STAMP_CACHE_ENTRIES) {
    const oldestKey = baseStampCache.keys().next().value;
    if (oldestKey !== undefined) {
      baseStampCache.delete(oldestKey);
    }
  }

  const halfWorldSpan = params.maxRadius + 5;
  const pixelScale = Math.max(1, params.dprBucket * 1.5);
  const pxDim = Math.max(32, Math.ceil(halfWorldSpan * 2 * pixelScale));
  const c = document.createElement('canvas');
  c.width = pxDim;
  c.height = pxDim;
  const g = c.getContext('2d');
  if (!g) return null;

  g.save();
  g.translate(pxDim * 0.5, pxDim * 0.5);
  g.scale(pixelScale, pixelScale);
  pack.buildStaticBaseStamp(g, {
    towerId: params.towerId,
    archetype: params.archetype,
    maxRadius: params.maxRadius,
    inRunTier: params.inRunTier,
    pathId: params.pathId,
    pathTier: params.pathTier,
    deliveryMode: params.deliveryMode,
    masteryLevel: params.masteryLevel,
    colourSet: params.colourSet,
    canvasTheme: params.canvasTheme,
  });
  g.restore();

  const stamp: CachedBaseStamp = {
    canvas: c,
    halfWorldSpan: pxDim / (2 * pixelScale),
    pixelScale,
  };
  baseStampCache.set(key, stamp);
  return stamp;
}

// =============================================================================
// SHARED 2.5D MECHANICAL DRAWING PRIMITIVES
// =============================================================================

function traceRegularPolygon(
  ctx: CanvasRenderingContext2D,
  sides: number,
  r: number,
  angleOffset = 0
): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + angleOffset;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function traceOctagon(
  ctx: CanvasRenderingContext2D,
  r: number,
  chamferAngleOffset = Math.PI / 8
): void {
  traceRegularPolygon(ctx, 8, r, chamferAngleOffset);
}

function drawRivet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  cs: ColourSetPalette
): void {
  ctx.fillStyle = cs.baseDark;
  ctx.beginPath();
  ctx.arc(x + 0.35, y + 0.45, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = cs.baseLight;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
}

function drawBeveledBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  fill: string,
  edgeStroke: string,
  highlightStroke: string,
  lineWidth = 1.15
): void {
  const safeR = Math.max(0, Math.min(radius, Math.abs(w) * 0.5, Math.abs(h) * 0.5));
  ctx.fillStyle = fill;
  ctx.strokeStyle = edgeStroke;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, safeR);
  ctx.fill();
  ctx.stroke();

  // Top-left sunlit bevel glint
  ctx.strokeStyle = highlightStroke;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(x + safeR, y + h - safeR);
  ctx.lineTo(x + safeR * 0.5, y + safeR * 0.5);
  ctx.lineTo(x + w - safeR, y + safeR * 0.5);
  ctx.stroke();
}

// =============================================================================
// STATIC 2.5D BASEPLATE BUILDER (CACHED OFFSCREEN, PATH A vs PATH B DIVERGENT)
// =============================================================================

function buildProceduralStaticBaseStamp(
  ctx: CanvasRenderingContext2D,
  state: Pick<
    TurretRenderState,
    | 'towerId'
    | 'archetype'
    | 'maxRadius'
    | 'inRunTier'
    | 'masteryLevel'
    | 'colourSet'
    | 'canvasTheme'
  > &
    Partial<Pick<TurretRenderState, 'pathId' | 'pathTier' | 'deliveryMode'>>,
  isCarbonOps: boolean
): void {
  const { archetype, maxRadius, masteryLevel, colourSet: cs } = state;
  const tier = state.pathTier ?? state.inRunTier;
  const pathId: TowerActivePathId =
    tier <= 0 ? 'none' : state.pathId && state.pathId !== 'none' ? state.pathId : 'A';
  const baseR = Math.max(10, maxRadius - 0.85);
  const masteryTier = computeMasteryTrimTier(masteryLevel);
  const isNaval = archetype === 'gunboat' || archetype === 'torpedo_barge';

  ctx.save();

  // 1. Grounded top-left -> bottom-right soft contact shadow
  ctx.save();
  ctx.translate(LIGHT_SHADOW_DX, LIGHT_SHADOW_DY);
  ctx.fillStyle = cs.shadow;
  ctx.beginPath();
  ctx.arc(0, 0, baseR + 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (isNaval) {
    // Hydrodynamic naval cradle ring / wake collar on water tiles
    ctx.fillStyle = isCarbonOps ? '#0a1929' : cs.baseDark;
    ctx.strokeStyle =
      tier >= 4
        ? cs.emissiveCore
        : tier >= 3
          ? pathId === 'B'
            ? cs.trimPrimary
            : cs.trimSecondary
          : cs.trimSecondary;
    ctx.lineWidth = tier >= 4 ? 1.7 : 1.25;
    if (pathId === 'B' && tier >= 3) {
      // Heavy octagonal siege-barge stabilizer collar
      traceOctagon(ctx, baseR);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, baseR, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    // T3-T5 Path A vs Path B naval cradle trim
    if (tier >= 3) {
      if (pathId === 'A') {
        // Sleek hydro-thruster wake arcs
        ctx.strokeStyle = tier >= 4 ? cs.emissiveCore : cs.trimPrimary;
        ctx.lineWidth = tier >= 5 ? 1.8 : 1.3;
        for (let s = 0; s < 4; s++) {
          const a = (s / 4) * Math.PI * 2 + Math.PI * 0.25;
          ctx.beginPath();
          ctx.arc(0, 0, baseR - 1.9, a - 0.26, a + 0.26);
          ctx.stroke();
        }
      } else {
        // Heavy siege pontoon anchor cleats
        for (let s = 0; s < 4; s++) {
          const a = (s / 4) * Math.PI * 2 + Math.PI * 0.25;
          const cx = Math.cos(a) * (baseR - 2.1);
          const cy = Math.sin(a) * (baseR - 2.1);
          ctx.fillStyle = tier >= 4 ? cs.trimPrimary : cs.plate;
          ctx.beginPath();
          ctx.arc(cx, cy, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.strokeStyle = cs.baseLight;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, baseR - 2.4, Math.PI * 0.8, Math.PI * 1.75);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 2. Outer beveled armored mounting plinth (Path A industrial octagon vs Path B angular hex/capacitor frame at T3+)
  const useHex = pathId === 'B' && tier >= 3;
  const useOctagon =
    !useHex &&
    (archetype === 'railgun' ||
      archetype === 'tesla' ||
      archetype === 'radar' ||
      archetype === 'flak' ||
      archetype === 'thumper' ||
      archetype === 'emp' ||
      tier >= 2);

  ctx.fillStyle = isCarbonOps ? '#111827' : cs.base;
  ctx.strokeStyle = cs.metalEdge;
  ctx.lineWidth = 1.5;
  if (useHex) {
    traceRegularPolygon(ctx, 12, baseR, Math.PI / 12);
  } else if (useOctagon) {
    traceOctagon(ctx, baseR);
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, baseR, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();

  // 3. Directional 2.5D top-left sunlit rim & bottom-right shaded bevel
  ctx.strokeStyle = isCarbonOps ? 'rgba(148, 163, 184, 0.38)' : cs.baseLight;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, baseR - 1.2, Math.PI * 0.82, Math.PI * 1.82);
  ctx.stroke();

  ctx.strokeStyle = cs.baseDark;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, baseR - 1.2, -Math.PI * 0.18, Math.PI * 0.82);
  ctx.stroke();

  if (isCarbonOps) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, baseR - 1.8, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let gx = -baseR * 1.6; gx <= baseR * 1.6; gx += 4.2) {
      ctx.moveTo(gx - baseR, -baseR);
      ctx.lineTo(gx + baseR, baseR);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 4. Path-divergent outer armor skirts (Path A heavy armor spades vs Path B energy capacitor conduits)
  if (tier >= 1) {
    if (pathId === 'B' && tier >= 3) {
      // Path B T3-T5: 4 angular N/S/E/W energy capacitor busbars & glowing conduit nodes
      for (let s = 0; s < 4; s++) {
        const a = (s / 4) * Math.PI * 2;
        ctx.fillStyle = isCarbonOps ? '#0f172a' : cs.baseDark;
        ctx.strokeStyle = tier >= 4 ? cs.emissiveCore : cs.trimSecondary;
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.arc(0, 0, baseR - 0.55, a - 0.24, a + 0.24);
        ctx.arc(0, 0, baseR - 3.3, a + 0.24, a - 0.24, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (tier >= 4) {
          // Apex glowing capacitor node strip
          const nx = Math.cos(a) * (baseR - 1.9);
          const ny = Math.sin(a) * (baseR - 1.9);
          ctx.fillStyle = tier >= 5 ? '#ffffff' : cs.emissiveCore;
          ctx.beginPath();
          ctx.arc(nx, ny, tier >= 5 ? 1.35 : 1.05, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      // Path A (and T1-T2): Heavy industrial diagonal armor skirt flanges + T4-T5 glowing conduit strips
      const skirtCount = tier >= 3 ? 4 : 2;
      ctx.fillStyle = isCarbonOps ? '#1e293b' : cs.plate;
      ctx.strokeStyle = tier >= 3 ? cs.trimPrimary : cs.metalEdge;
      ctx.lineWidth = tier >= 4 ? 1.25 : 1;
      for (let s = 0; s < skirtCount; s++) {
        const a = (s / skirtCount) * Math.PI * 2 + Math.PI * 0.25;
        const span = tier >= 4 ? 0.38 : 0.33;
        ctx.beginPath();
        ctx.arc(0, 0, baseR - 0.55, a - span, a + span);
        ctx.arc(0, 0, baseR - 3.2, a + span, a - span, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (tier >= 4) {
          // T4-T5 Apex glowing conduit strip inset inside each armor skirt
          ctx.strokeStyle = tier >= 5 ? cs.emissiveCore : cs.trimPrimary;
          ctx.lineWidth = tier >= 5 ? 1.55 : 1.15;
          ctx.beginPath();
          ctx.arc(0, 0, baseR - 1.85, a - span * 0.68, a + span * 0.68);
          ctx.stroke();
        }
      }
    }
  }

  // 5. Recessed turret traverse raceway ring (energized double-conduit at T4-T5)
  const ringR = Math.max(5.5, baseR - 3.45);
  ctx.fillStyle = isCarbonOps ? '#090d16' : cs.baseDark;
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle =
    tier >= 5
      ? cs.emissiveCore
      : tier >= 3
        ? pathId === 'B'
          ? cs.trimSecondary
          : cs.trimPrimary
        : tier >= 2
          ? cs.trimSecondary
          : cs.metal;
  ctx.lineWidth = tier >= 4 ? 1.6 : tier >= 2 ? 1.35 : 1.0;
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  if (tier >= 5) {
    ctx.strokeStyle = cs.trimPrimary;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3.8, ringR - 1.4), 0, Math.PI * 2);
    ctx.stroke();
  }

  // 6. Grounded perimeter anchor rivets
  const rivetR = baseR - 2.1;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + (pathId === 'B' && tier >= 3 ? Math.PI * 0.25 : 0);
    drawRivet(ctx, Math.cos(a) * rivetR, Math.sin(a) * rivetR, 1.0, cs);
  }

  // 7. Armoury permanent mastery trim accent along bottom bezel arc
  if (masteryTier > 0) {
    ctx.strokeStyle = isCarbonOps ? '#22d3ee' : '#fbbf24';
    ctx.lineWidth = masteryTier >= 3 ? 1.7 : 1.25;
    const span = 0.22 + masteryTier * 0.14;
    ctx.beginPath();
    ctx.arc(0, 0, baseR - 0.5, Math.PI * 0.5 - span, Math.PI * 0.5 + span);
    ctx.stroke();
  }

  ctx.restore();
}

// =============================================================================
// DYNAMIC ARTICULATED 2.5D TURRET RIGS (ALL 16×2 RADICALLY DIVERGENT PATHS)
// =============================================================================

function computeDefaultUpgradeVisuals(
  _towerId: string,
  inRunTier: TurretInRunTier,
  masteryLevel: number,
  trackRanks?: TowerTrackRanks
): TurretUpgradeVisualSpec {
  const highStats =
    (trackRanks?.damage ?? 1) >= 4 ||
    (trackRanks?.fireRate ?? 1) >= 4 ||
    (trackRanks?.coreStat ?? 1) >= 4;
  return {
    armorPlateCount: inRunTier,
    barrelCountBonus: inRunTier >= 2 ? Math.min(3, inRunTier - 1) : 0,
    hasSidePods: inRunTier >= 1,
    hasHeatSinkFins: inRunTier >= 2 || highStats,
    hasRecoilBraces: inRunTier >= 2,
    emissiveIntensity: Math.min(1.4, 0.28 + inRunTier * 0.18 + (highStats ? 0.08 : 0)),
    masteryTrimTier: computeMasteryTrimTier(masteryLevel),
  };
}

function drawSpinningSawDisc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  discR: number,
  toothCount: number,
  spin: number,
  fill: string,
  edge: string,
  hubColor: string,
  hollowRatio = 0
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (spin !== 0) ctx.rotate(spin);
  ctx.fillStyle = fill;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 0.85;
  const rootR = discR * 0.74;
  const stepA = (Math.PI * 2) / toothCount;
  ctx.beginPath();
  for (let i = 0; i < toothCount; i++) {
    const a0 = i * stepA;
    const aTip = a0 + stepA * 0.42;
    const aBase = a0 + stepA * 0.78;
    const ix = Math.cos(a0) * rootR;
    const iy = Math.sin(a0) * rootR;
    if (i === 0) ctx.moveTo(ix, iy);
    else ctx.lineTo(ix, iy);
    ctx.lineTo(Math.cos(aTip) * discR, Math.sin(aTip) * discR);
    ctx.lineTo(Math.cos(aBase) * rootR, Math.sin(aBase) * rootR);
  }
  ctx.closePath();
  if (hollowRatio > 0) {
    const holeR = discR * hollowRatio;
    ctx.moveTo(holeR, 0);
    ctx.arc(0, 0, holeR, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.stroke();

    // Heated plasma inner bevel rim around genuine hollow opening
    ctx.strokeStyle = hubColor;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(0, 0, holeR + 0.55, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hubColor;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.3, discR * 0.34), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawProceduralDynamicTurret(
  ctx: CanvasRenderingContext2D,
  state: TurretRenderState,
  isCarbonOps: boolean
): void {
  const {
    towerId,
    archetype,
    maxRadius: u,
    angle,
    recoil,
    spinPhase,
    chargeLevel,
    barrelHeat,
    inRunTier: perk,
    pathId,
    trackRanks,
    lod,
    time: t,
    colourSet: cs,
  } = state;
  const highDetail = lod === 'high';
  const highDmg = trackRanks.damage >= 4;
  const highRate = trackRanks.fireRate >= 4;
  const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
  const apexPulse = 0.55 + 0.45 * Math.sin(t * 6.4);
  const heatColor = resolveBarrelHeatColor(archetype, barrelHeat, cs);
  const hullPlate = isCarbonOps ? '#1e293b' : cs.plate;
  const hullDark = isCarbonOps ? '#0f172a' : cs.baseDark;
  const trimA = isCarbonOps ? '#22d3ee' : cs.trimPrimary;
  const trimB = isCarbonOps ? '#a78bfa' : cs.trimSecondary;
  const apexCore = isCarbonOps ? '#67e8f9' : cs.emissiveCore;
  const isPathA = perk > 0 && pathId !== 'B';
  const isPathB = perk > 0 && pathId === 'B';
  const muzzles = getTowerMuzzleLocalOffsets(towerId, pathId, perk);

  // Hard circular clip strictly inside maxFootprintRadius so moving parts NEVER overflow hitbox
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, u - 0.35, 0, Math.PI * 2);
  ctx.clip();

  // Unrotated compact tier pips (up to 5 pips spaced at 3.1u along bottom rim so 5 fit cleanly in r=16!)
  const statUpgrades =
    trackRanks.damage - 1 + (trackRanks.fireRate - 1) + (trackRanks.coreStat - 1);
  if (state.alpha >= 0.92 && (perk > 0 || statUpgrades >= 2)) {
    const pipCount =
      perk > 0 ? Math.min(5, perk) : statUpgrades >= 6 ? 2 : 1;
    const baseR = Math.max(10, u - 0.85);
    for (let i = 0; i < pipCount; i++) {
      const offsetIdx = i - (pipCount - 1) * 0.5;
      const px = offsetIdx * 3.1;
      const py = baseR - 2.55 - Math.abs(offsetIdx) * 0.48;
      ctx.fillStyle = cs.metalEdge;
      ctx.beginPath();
      ctx.arc(px, py, 1.42, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle =
        i < perk
          ? isPathB
            ? isCarbonOps
              ? '#c084fc'
              : apexCore
            : isCarbonOps
              ? '#22d3ee'
              : perk >= 4
                ? '#fef08a'
                : '#fbbf24'
          : trimB;
      ctx.beginPath();
      ctx.arc(px, py, 1.05, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.rotate(angle);
  const kick = -recoil * Math.min(2.6, u * 0.14);

  // Turret head drop shadow onto baseplate (consistent light vector rotated into local turret space)
  if (highDetail) {
    const cosA = Math.cos(-angle);
    const sinA = Math.sin(-angle);
    const lx = LIGHT_SHADOW_DX * 0.55 * cosA - LIGHT_SHADOW_DY * 0.55 * sinA;
    const ly = LIGHT_SHADOW_DX * 0.55 * sinA + LIGHT_SHADOW_DY * 0.55 * cosA;
    ctx.fillStyle = cs.shadow;
    ctx.beginPath();
    ctx.arc(lx, ly, u * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isCarbonOps && highDetail) {
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-u * 0.44, -u * 0.62);
    ctx.lineTo(-u * 0.16, -u * 0.7);
    ctx.moveTo(-u * 0.44, u * 0.62);
    ctx.lineTo(-u * 0.16, u * 0.7);
    ctx.stroke();
  }

  // =========================================================================
  // 1. VULCAN (kinetic, r=16)
  // T0: 2 twin rotary barrels
  // Path A (rotary_volley): 3->3->4->5->6 Gatling barrel drum + dual oversized belt drums + brass clamp
  // Path B (piercing_flechette): Long 2-barrel twin linear sabot autocannon + recoil sleds + laser optic
  // =========================================================================
  if (archetype === 'kinetic') {
    if (isPathB) {
      // PATH B — FLECHETTE REPEATER: Sleek long rectangular 2-barrel twin linear sabot autocannon
      const tipX = (muzzles[0]?.forward ?? 14.4) + kick * 1.25;
      const lat = Math.abs(muzzles[0]?.lateral ?? 2.75);

      // Angular side box sabot magazines (grow T1->T5)
      const magH = 2.6 + perk * 0.35;
      drawBeveledBox(ctx, -6.8, -lat - magH - 1.0, 6.6, magH, 1.0, trimA, cs.metalEdge, cs.baseLight, 1);
      drawBeveledBox(ctx, -6.8, lat + 1.0, 6.6, magH, 1.0, trimA, cs.metalEdge, cs.baseLight, 1);

      // Linear hydraulic recoil sled rails
      ctx.fillStyle = hullDark;
      ctx.fillRect(-2.0, -lat - 1.6, tipX - 1.5, (lat + 1.6) * 2);

      const railFill =
        cs.baseLight;
      for (const m of muzzles) {
        drawBeveledBox(
          ctx,
          0.5 + kick * 1.25,
          m.lateral - 1.2,
          m.forward - 0.5,
          2.4,
          0.6,
          railFill,
          cs.metalEdge,
          '#ffffff',
          0.95
        );
        // Slotted sabot muzzle brake tip
        ctx.fillStyle = perk >= 4 ? apexCore : hullDark;
        ctx.fillRect(m.forward - 1.8 + kick * 1.25, m.lateral - 1.45, 1.8, 2.9);
      }

      // Narrow rectangular linear receiver housing + red/cyan laser optic rail down centerline
      drawBeveledBox(ctx, -8.8, -5.2, 11.4, 10.4, 2.0, hullPlate, cs.metalEdge, cs.baseLight, 1.3);
      drawBeveledBox(ctx, -5.5, -1.35, 13.5, 2.7, 0.9, hullDark, trimB, cs.baseLight, 0.9);
      ctx.fillStyle = perk >= 3 ? '#f43f5e' : apexCore;
      ctx.beginPath();
      ctx.arc(7.6, 0, 1.15, 0, Math.PI * 2);
      ctx.fill();

      if (perk >= 4 && highDetail) {
        // Apex glowing sabot accelerator strips
        ctx.fillStyle = apexCore;
        ctx.globalAlpha *= 0.65 + apexPulse * 0.35;
        ctx.fillRect(-6.8, -3.5, 7.6, 0.95);
        ctx.fillRect(-6.8, 2.55, 7.6, 0.95);
        ctx.globalAlpha /= 0.65 + apexPulse * 0.35;
      }
    } else {
      // T0 (2 twin barrels) & PATH A — ROTARY SHREDDER (3->3->4->5->6 rotating Gatling drum)
      const tipX = (muzzles[0]?.forward ?? 13.6) + kick;
      const bCount = muzzles.length;
      const maxLat = bCount > 1 ? Math.abs(muzzles[bCount - 1].lateral) : 1.95;

      // Dual oversized cylindrical/beveled side ammo-belt drums on Path A
      if (isPathA) {
        const drumW = 6.8 + perk * 0.45;
        const drumH = 3.6 + perk * 0.42;
        const outerY = Math.min(u - 2.1, maxLat + drumH + 1.1);
        drawBeveledBox(ctx, -7.8, outerY - drumH, drumW, drumH, 1.8, trimA, cs.metalEdge, cs.baseLight);
        drawBeveledBox(ctx, -7.8, -outerY, drumW, drumH, 1.8, trimA, cs.metalEdge, cs.baseLight);
        if (highDetail) {
          const beltShift = ((spinPhase / (Math.PI * 2)) * 3) % 1;
          ctx.fillStyle = '#fbbf24';
          for (let b = 0; b < 3; b++) {
            const bx = -5.6 + b * 1.8 + beltShift * 0.9;
            ctx.fillRect(bx, outerY - drumH - 1.1, 1.2, 1.1);
            ctx.fillRect(bx, -outerY + drumH, 1.2, 1.1);
          }
        }
      }

      // Gatling barrel cluster matching exact `bCount` muzzles
      for (let i = 0; i < bCount; i++) {
        const m = muzzles[i];
        const phaseZ = Math.cos(spinPhase + (i / Math.max(1, bCount)) * Math.PI * 2);
        const shade =
          highDetail && phaseZ > 0.2
            ? cs.baseLight
            : highDetail && phaseZ < -0.25
              ? hullDark
              : cs.metal;
        ctx.fillStyle =
          shade;
        const barH = bCount >= 5 ? 1.45 : bCount === 4 ? 1.65 : 1.9;
        ctx.fillRect(1.2 + kick, m.lateral - barH * 0.5, m.forward - 1.2, barH);
      }

      // Vented brass Gatling shroud & front rotary muzzle clamp
      if (perk >= 2) {
        drawBeveledBox(
          ctx,
          2.2 + kick,
          -maxLat - 1.4,
          6.8 + perk * 0.4,
          (maxLat + 1.4) * 2,
          1.8,
          hullPlate,
          perk >= 4 ? '#fbbf24' : cs.metalEdge,
          cs.baseLight
        );
        if (highDetail) {
          ctx.fillStyle = barrelHeat > 0.15 || perk >= 4 ? heatColor : '#fbbf24';
          for (let v = 0; v < 3; v++) {
            const vx = 3.2 + v * 2.1 + kick;
            ctx.fillRect(vx, -maxLat - 0.5, 1.2, 1.8);
            ctx.fillRect(vx, maxLat - 1.3, 1.2, 1.8);
          }
        }
      }
      ctx.fillStyle = perk >= 3 || highDmg ? '#fbbf24' : hullDark;
      ctx.fillRect(tipX - 2.1, -maxLat - 1.15, 1.8, (maxLat + 1.15) * 2);

      // Armored rotary breech carapace
      drawBeveledBox(ctx, -8.2, -6.6, 11.4, 13.2, 3.0, hullPlate, cs.metalEdge, cs.baseLight, 1.3);
      ctx.fillStyle = trimA;
      ctx.fillRect(-6.2, -4.4, 6.4, 8.8);
      ctx.fillStyle = perk >= 4 ? apexCore : highRate ? '#34d399' : trimB;
      ctx.beginPath();
      ctx.arc(-3.0, 0, perk >= 4 ? 2.4 : 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

  // =========================================================================
  // 2. PYRO (flamethrower, r=18)
  // T0: 1 nozzle + 2 rear tanks
  // Path A (flame_cone): Heavy bulldozer blast shield + 2->3 wide fan nozzles + 4-6 crimson napalm drums
  // Path B (thermobaric_rocket): Enclosed 1->2->3 tube flare-rocket pod + top heat shroud + igniter rails
  // =========================================================================
  } else if (archetype === 'flamethrower') {
    if (isPathB) {
      // PATH B — THERMOBARIC LAUNCHER: Enclosed armored rocket flare pod (ZERO external fuel drums!)
      const podHalfH = muzzles.length >= 3 ? 7.4 : muzzles.length === 2 ? 6.2 : 5.0;

      // Side amber/orange igniter guide rails
      drawBeveledBox(ctx, -8.4, -podHalfH - 2.2, 15.6, 2.0, 0.8, trimA, cs.metalEdge, '#fde047', 0.95);
      drawBeveledBox(ctx, -8.4, podHalfH + 0.2, 15.6, 2.0, 0.8, trimA, cs.metalEdge, '#fde047', 0.95);

      // Cylindrical flare-rocket launch tubes extending to exact muzzle tips
      const tubeFill =
        cs.metal;
      for (const m of muzzles) {
        drawBeveledBox(
          ctx,
          1.0 + kick * 1.2,
          m.lateral - 2.1,
          m.forward - 1.0,
          4.2,
          1.3,
          tubeFill,
          cs.metalEdge,
          cs.baseLight,
          1
        );
        // Glowing thermobaric warhead nosecone inside tube mouth
        ctx.fillStyle = lerpHexColor('#f97316', '#fef08a', chargeLevel);
        ctx.beginPath();
        ctx.arc(m.forward - 0.6 + kick * 1.2, m.lateral, 1.45, 0, Math.PI * 2);
        ctx.fill();
      }

      // Enclosed armored rocket pod box & louvered top thermal shroud cowl
      drawBeveledBox(
        ctx,
        -10.2,
        -podHalfH,
        16.2,
        podHalfH * 2,
        2.6,
        hullPlate,
        perk >= 4 ? apexCore : cs.metalEdge,
        cs.baseLight,
        1.35
      );
      // Rear rocket blast exhaust vents
      ctx.fillStyle = hullDark;
      ctx.fillRect(-11.4, -podHalfH + 1.4, 1.6, podHalfH * 2 - 2.8);
      if (highDetail) {
        // Louvered top thermal cowl slots
        ctx.fillStyle = barrelHeat > 0.2 || perk >= 4 ? heatColor : hullDark;
        for (let s = 0; s < 4; s++) {
          ctx.fillRect(-7.4 + s * 2.7, -podHalfH + 2.0, 1.5, podHalfH * 2 - 4.0);
        }
      }
    } else {
      // T0 (1 nozzle + 2 tanks) & PATH A — NAPALM SCORCHER (bulldozer shield + 2->3 fan nozzles + 4-6 crimson tanks)
      const tankCoords: readonly [number, number, number][] =
        perk >= 4
          ? [
              [-10.6, -4.4, 3.1],
              [-10.6, 4.4, 3.1],
              [-6.6, -8.8, 3.1],
              [-6.6, 8.8, 3.1],
              [-1.4, -10.4, 3.0],
              [-1.4, 10.4, 3.0],
            ]
          : isPathA
            ? [
                [-9.6, -5.0, 3.5],
                [-9.6, 5.0, 3.5],
                [-4.0, -8.4, 3.5],
                [-4.0, 8.4, 3.5],
              ]
            : [
                [-5.8, -6.6, 4.2],
                [-5.8, 6.6, 4.2],
              ];

      for (const [tx, ty, tr] of tankCoords) {
        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = cs.metalEdge;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(tx, ty, tr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (highDetail) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(tx - 0.7, ty - 0.7, tr * 0.32, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Flared fan nozzles aligned to exact muzzle points
      const nozFill =
        cs.metal;
      const pilotGlow = Math.max(barrelHeat, perk >= 3 ? 0.65 + pulse * 0.35 : 0.35);
      for (const m of muzzles) {
        ctx.save();
        if (m.spreadAngle) {
          ctx.translate(2.5, m.lateral * 0.35);
          ctx.rotate(m.spreadAngle);
          drawBeveledBox(ctx, kick, -2.3, m.forward - 2.6, 4.6, 1.4, nozFill, cs.metalEdge, cs.baseLight);
          ctx.restore();
        } else {
          const h = isPathA ? 4.8 : 6.4;
          drawBeveledBox(ctx, 2.0 + kick, m.lateral - h * 0.5, m.forward - 2.4, h, 1.8, nozFill, cs.metalEdge, cs.baseLight);
          ctx.restore();
        }
        ctx.fillStyle = lerpHexColor('#fb923c', '#fef9c3', pilotGlow);
        ctx.beginPath();
        ctx.arc(m.forward + kick, m.lateral, 1.8 + pilotGlow * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Heavy curved bulldozer blast shield on Path A
      if (isPathA) {
        ctx.strokeStyle = cs.metalEdge;
        ctx.lineWidth = 4.4;
        ctx.beginPath();
        ctx.arc(-1.0, 0, 10.6, -0.92, 0.92);
        ctx.stroke();

        ctx.strokeStyle = perk >= 4 ? '#fbbf24' : trimA;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(-1.0, 0, 10.6, -0.92, 0.92);
        ctx.stroke();
      }

      // Central armored napalm manifold
      drawBeveledBox(ctx, -6.8, -5.6, 11.4, 11.2, 2.5, hullPlate, cs.metalEdge, cs.baseLight, 1.25);
      ctx.fillStyle = perk >= 4 ? apexCore : trimA;
      ctx.fillRect(-4.8, -4.0, 2.2, 8.0);
      ctx.fillRect(-0.8, -4.0, 2.2, 8.0);
    }

  // =========================================================================
  // 3. GUNBOAT (gunboat, r=22, Water)
  // T0: Corvette + 2 deck barrels
  // Path A (broadside_salvo): Sleek fast-attack wave-cutter corvette with 2->3->4->5->6 rapid deck guns
  // Path B (siege_howitzer): Broad bluff-bowed dreadnought casemate + 1->2 long siege howitzers + stern mine rack
  // =========================================================================
  } else if (archetype === 'gunboat') {
    if (isPathB) {
      // PATH B — SIEGE DESTROYER: Broad angular dreadnought casemate + 1->2 huge siege howitzers + stern mine rack
      ctx.fillStyle = hullPlate;
      ctx.strokeStyle = cs.metalEdge;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(u * 0.72, -u * 0.3);
      ctx.lineTo(u * 0.82, 0);
      ctx.lineTo(u * 0.72, u * 0.3);
      ctx.lineTo(u * 0.18, u * 0.62);
      ctx.lineTo(-u * 0.72, u * 0.58);
      ctx.lineTo(-u * 0.82, 0);
      ctx.lineTo(-u * 0.72, -u * 0.58);
      ctx.lineTo(u * 0.18, -u * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Stern naval contact-mine chute rack
      drawBeveledBox(ctx, -u * 0.78, -5.8, 5.6, 11.6, 1.4, hullDark, trimA, cs.baseLight, 1);
      for (const my of [-3.0, 3.0]) {
        ctx.fillStyle = perk >= 3 ? '#ef4444' : '#f97316';
        ctx.beginPath();
        ctx.arc(-u * 0.66, my, 1.85, 0, Math.PI * 2);
        ctx.fill();
      }

      // Massive cover-arcing dreadnought siege howitzer barrel(s) (1 at T1-T3 -> 2 at T4-T5)
      const howitzerFill =
        cs.baseLight;
      for (const m of muzzles) {
        const bh = muzzles.length === 1 ? 4.8 : 3.4;
        drawBeveledBox(
          ctx,
          -1.0 + kick * 1.35,
          m.lateral - bh * 0.5,
          m.forward + 1.0,
          bh,
          1.1,
          howitzerFill,
          cs.metalEdge,
          '#ffffff',
          1.1
        );
        // Heavy siege muzzle brake collar
        ctx.fillStyle = perk >= 4 ? '#fbbf24' : trimA;
        ctx.fillRect(m.forward - 3.0 + kick * 1.35, m.lateral - bh * 0.68, 2.6, bh * 1.36);
      }

      // Broad octagonal armored dreadnought casemate turret
      drawBeveledBox(ctx, -7.8, -8.4, 12.6, 16.8, 3.2, hullDark, perk >= 4 ? '#fbbf24' : trimA, cs.baseLight, 1.4);
      if (perk >= 4 && highDetail) {
        ctx.fillStyle = apexCore;
        ctx.fillRect(-5.6, -6.2, 8.2, 1.3);
        ctx.fillRect(-5.6, 4.9, 8.2, 1.3);
      }
    } else {
      // T0 & PATH A — BROADSIDE CORVETTE: Sleek sharp-prowed fast corvette evolving 2->3->4->5->6 rapid deck guns
      ctx.fillStyle = hullPlate;
      ctx.strokeStyle = cs.metalEdge;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(u * 0.9, 0);
      ctx.lineTo(u * 0.3, -u * 0.43);
      ctx.lineTo(-u * 0.66, -u * 0.4);
      ctx.lineTo(-u * 0.8, 0);
      ctx.lineTo(-u * 0.66, u * 0.4);
      ctx.lineTo(u * 0.3, u * 0.43);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Path A T1+ immediate armored wave-cutter prow chevron & chill-spray chine rails
      if (isPathA) {
        ctx.fillStyle = perk >= 4 ? apexCore : trimA;
        ctx.beginPath();
        ctx.moveTo(u * 0.9, 0);
        ctx.lineTo(u * 0.46, -u * 0.31);
        ctx.lineTo(u * 0.34, -u * 0.22);
        ctx.lineTo(u * 0.66, 0);
        ctx.lineTo(u * 0.34, u * 0.22);
        ctx.lineTo(u * 0.46, u * 0.31);
        ctx.closePath();
        ctx.fill();

        // Stepped mid-ship gun sponsons for 4..6 gun corvettes
        if (muzzles.length >= 4) {
          drawBeveledBox(ctx, -2.5, -u * 0.54, 10.5, u * 1.08, 2.2, hullPlate, trimA, cs.baseLight, 1.05);
        }
      } else {
        ctx.strokeStyle = trimA;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-u * 0.64, -u * 0.37);
        ctx.lineTo(u * 0.28, -u * 0.4);
        ctx.lineTo(u * 0.84, 0);
        ctx.stroke();
      }

      // Rapid-fire naval deck barrels ending at exact `muzzles`
      ctx.fillStyle = cs.baseLight;
      for (const m of muzzles) {
        const startX = Math.max(0.5, m.forward - 11.5);
        ctx.fillRect(startX + kick, m.lateral - 1.05, m.forward - startX, 2.1);
      }

      // Bridge superstructure + fore/mid gun cupolas + twin radar mast
      drawBeveledBox(ctx, -u * 0.48, -u * 0.27, u * 0.48, u * 0.54, 2.2, hullDark, trimA, cs.baseLight, 1.1);
      ctx.fillStyle = isPathA && perk >= 1 ? trimB : trimA;
      ctx.strokeStyle = cs.metalEdge;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.arc(u * 0.12, 0, isPathA ? 5.3 : 4.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (highDetail) {
        ctx.save();
        ctx.translate(-u * 0.24, 0);
        if (spinPhase !== 0) ctx.rotate(spinPhase);
        ctx.strokeStyle = perk >= 4 ? '#fde047' : '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-4.8, 0);
        ctx.lineTo(4.8, 0);
        if (isPathA && perk >= 2) {
          ctx.moveTo(0, -3.6);
          ctx.lineTo(0, 3.6);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

  // =========================================================================
  // 4. CRYO (cryo, r=16)
  // T0: 6-blade radial frost rotor
  // Path A (ice_lance): Rotating aimed cryo-turret head + 1->2->3 crystal prism lance barrels & dual N2 tanks
  // Path B (blizzard_pulse): Tall 8->10->12 blade counter-rotating blizzard turbine spire + floating frost halo
  // =========================================================================
  } else if (archetype === 'cryo') {
    if (isPathA) {
      // PATH A — BRITTLE LANCER: Aimed directional crystal-prism cryo sniper turret!
      // Dual rear pressurized liquid-N2 canisters
      for (const side of [-1, 1]) {
        const ty = side * 5.6;
        drawBeveledBox(ctx, -10.8, ty - 2.6, 7.6, 5.2, 2.2, '#0284c7', cs.metalEdge, '#bae6fd', 1.05);
        if (highDetail) {
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(-8.8, ty - 0.9, 3.8, 1.8);
        }
      }

      // Angular crystalline prism lance barrels extending to exact `muzzles`
      const lanceFill = lerpHexColor('#38bdf8', '#f0f9ff', Math.max(chargeLevel * 0.5, barrelHeat));
      for (const m of muzzles) {
        ctx.fillStyle = lanceFill;
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(1.5 + kick, m.lateral - 1.7);
        ctx.lineTo(m.forward - 2.4 + kick, m.lateral - 1.3);
        ctx.lineTo(m.forward + kick, m.lateral);
        ctx.lineTo(m.forward - 2.4 + kick, m.lateral + 1.3);
        ctx.lineTo(1.5 + kick, m.lateral + 1.7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Faceted directional cryo-lance turret head & glowing prism chamber
      drawBeveledBox(ctx, -6.2, -5.8, 10.6, 11.6, 2.8, hullPlate, '#38bdf8', '#e0f2fe', 1.3);
      ctx.fillStyle = lerpHexColor('#7dd3fc', '#ffffff', chargeLevel);
      ctx.beginPath();
      ctx.moveTo(3.2, 0);
      ctx.lineTo(-1.2, -3.2);
      ctx.lineTo(-4.0, 0);
      ctx.lineTo(-1.2, 3.2);
      ctx.closePath();
      ctx.fill();
    } else {
      // T0 (6-blade rotor) & PATH B — BLIZZARD SPIRE (8->10->12 blade counter-rotating turbine + frost halo)
      const finCount = isPathB ? (perk >= 5 ? 12 : perk >= 3 ? 10 : 8) : 6;
      if (barrelHeat > 0.1 || perk >= 2) {
        drawSoftGlow(ctx, 0, 0, u * 0.9, '#38bdf8', 0.22 + barrelHeat * 0.44);
      }

      // Floating outer frost halo ring on Path B
      ctx.strokeStyle = isPathB && perk >= 4 ? '#f0f9ff' : heatColor;
      ctx.lineWidth = isPathB ? 1.9 : 1.5;
      if (isPathB && perk >= 2) ctx.setLineDash([4, 2.5]);
      ctx.beginPath();
      ctx.arc(0, 0, u * (isPathB ? 0.78 : 0.7), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Primary rotating cryogenic turbine blades
      ctx.fillStyle = lerpHexColor('#0284c7', '#e0f2fe', 0.25 + barrelHeat * 0.65);
      ctx.strokeStyle = cs.metalEdge;
      ctx.lineWidth = 0.9;
      const tipR = u * (isPathB ? 0.86 + perk * 0.012 : 0.82);
      for (let k = 0; k < finCount; k++) {
        const a = spinPhase + (k / finCount) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nx = -sa;
        const ny = ca;
        ctx.beginPath();
        ctx.moveTo(ca * u * 0.36 + nx * 1.8, sa * u * 0.36 + ny * 1.8);
        ctx.lineTo(ca * tipR, sa * tipR);
        ctx.lineTo(ca * u * 0.36 - nx * 1.8, sa * u * 0.36 - ny * 1.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Counter-rotating inner blizzard spire tier
      traceRegularPolygon(ctx, 6, u * 0.46, -spinPhase * 1.35);
      ctx.fillStyle = hullPlate;
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.3;
      ctx.fill();
      ctx.stroke();

      if (isPathB && perk >= 3) {
        traceRegularPolygon(ctx, 6, u * 0.31, spinPhase * 1.8);
        ctx.fillStyle = '#0ea5e9';
        ctx.strokeStyle = '#f0f9ff';
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = lerpHexColor('#bae6fd', '#ffffff', Math.max(chargeLevel, barrelHeat));
      ctx.beginPath();
      ctx.arc(0, 0, (isPathB ? 3.6 : 3.2) + chargeLevel * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }

  // =========================================================================
  // 5. RAILGUN (railgun, r=20)
  // T0: Twin accelerator rails + 3 coils
  // Path A (hyper_rail): Ultra-long narrow twin rails + 4->5->6 sequential gold/cyan coil ribs + spinal fins
  // Path B (singularity_cannon): Wide-shouldered 4-capacitor Gauss siege breech + stubby wide-bore gravity collar
  // =========================================================================
  } else if (archetype === 'railgun') {
    const tipX = muzzles[0]?.forward ?? 17.2;
    const railSlide = kick * 1.25;

    if (isPathB) {
      // PATH B — SINGULARITY CANNON: Wide-shouldered quad-capacitor Gauss breech + stubby wide gravity bore
      for (const side of [-1, 1]) {
        const py1 = side * 10.6;
        const py2 = side * 6.8;
        drawBeveledBox(ctx, -11.8, py1 - 2.1, 9.6, 4.2, 1.6, trimA, cs.metalEdge, cs.baseLight, 1.05);
        drawBeveledBox(ctx, -4.4, py2 - 2.2, 8.8, 4.4, 1.6, hullPlate, trimB, cs.baseLight, 1.05);
      }

      // Stubby wide-bore gravity containment barrel + heavy magnetic muzzle ring
      drawBeveledBox(
        ctx,
        1.0 + railSlide,
        -6.0,
        tipX - 1.0,
        12.0,
        2.2,
        hullPlate,
        perk >= 4 ? '#c084fc' : cs.metalEdge,
        cs.baseLight,
        1.35
      );
      ctx.fillStyle = hullDark;
      ctx.fillRect(2.5 + railSlide, -3.1, tipX - 2.8, 6.2);

      // Glowing dark-violet/white gravity singularity core inside wide bore
      ctx.fillStyle = perk >= 4 ? '#e879f9' : '#a855f7';
      ctx.globalAlpha *= 0.45 + chargeLevel * 0.5;
      ctx.fillRect(3.0 + railSlide, -2.2, tipX - 3.4, 4.4);
      ctx.globalAlpha /= 0.45 + chargeLevel * 0.5;

      // Heavy front gravity-ring collar right at muzzle tip
      drawBeveledBox(ctx, tipX - 2.8 + railSlide, -6.8, 2.8, 13.6, 1.2, trimB, cs.metalEdge, '#ffffff', 1.1);

      // Massive Gauss siege breech + pulsing event-horizon orb
      drawBeveledBox(ctx, -13.6, -7.8, 14.8, 15.6, 3.2, hullPlate, cs.metalEdge, cs.baseLight, 1.45);
      drawSoftGlow(ctx, -5.8, 0, 7.2, '#a855f7', 0.3 + chargeLevel * 0.5);
      ctx.fillStyle = '#1e1b4b';
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-5.8, 0, 3.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // T0 & PATH A — HYPERVELOCITY LANCE: Elongated narrow twin rails + 4->5->6 sequential gold/cyan coil ribs + spinal fins
      if (isPathA) {
        // Swept rear dorsal radiator fins
        ctx.fillStyle = perk >= 4 ? '#fbbf24' : trimA;
        ctx.strokeStyle = cs.metalEdge;
        ctx.lineWidth = 1;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(-5.0, side * 5.2);
          ctx.lineTo(-14.2, side * (9.8 + perk * 0.4));
          ctx.lineTo(-15.4, side * 6.4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      // Ionized plasma channel along entire elongated rail span
      const plasmaAlpha = 0.3 + chargeLevel * 0.58;
      ctx.fillStyle = isPathA && perk >= 4 ? apexCore : trimA;
      ctx.globalAlpha *= plasmaAlpha;
      ctx.fillRect(0 + railSlide, -1.8, tipX - 0.5, 3.6);
      ctx.globalAlpha /= plasmaAlpha;

      const railFill =
        cs.baseLight;
      const railY = isPathA ? 4.3 : 5.0;
      drawBeveledBox(ctx, -1.0 + railSlide, -railY, tipX + 1.0, 2.2, 0.7, railFill, cs.metalEdge, '#ffffff', 1);
      drawBeveledBox(ctx, -1.0 + railSlide, railY - 2.2, tipX + 1.0, 2.2, 0.7, railFill, cs.metalEdge, '#ffffff', 1);

      // Sequential charging magnetic coil ribs (3 at T0; 4 -> 5 -> 6 on Path A)
      const coilCount = !isPathA ? 3 : perk >= 5 ? 6 : perk >= 3 ? 5 : 4;
      if (highDetail || isPathA) {
        const span = tipX - 3.6;
        for (let c = 0; c < coilCount; c++) {
          const cx = 2.0 + (c / Math.max(1, coilCount - 1)) * span + railSlide;
          const lit = chargeLevel >= (c + 1) / (coilCount + 0.2);
          ctx.fillStyle = lit ? (perk >= 3 ? '#fde047' : trimB) : cs.metal;
          ctx.fillRect(cx - 0.8, -railY - 0.8, 1.65, (railY + 0.8) * 2);
        }
      }

      // Sleek armored accelerator breech
      drawBeveledBox(ctx, -13.6, -6.2, 13.8, 12.4, 2.6, hullPlate, cs.metalEdge, cs.baseLight, 1.35);
      ctx.fillStyle = lerpHexColor(trimA, '#ffffff', chargeLevel * 0.8);
      ctx.beginPath();
      ctx.arc(-6.8, 0, 2.7 + chargeLevel * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

  // =========================================================================
  // 6. MORTAR (mortar, r=26)
  // T0: 1 central howitzer tube
  // Path A (pinpoint_howitzer): 4 hydraulic outrigger spades + massive single long fluted cannon + red laser pod
  // Path B (cluster_mlrs): Armored rectangular 2->3->4->5->6 cell MLRS rocket pod box on swivel mount
  // =========================================================================
  } else if (archetype === 'mortar') {
    // Recessed artillery turntable pit
    ctx.fillStyle = hullDark;
    ctx.strokeStyle = isPathB ? trimB : trimA;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, u * 0.54, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (isPathB) {
      // PATH B — CLUSTER CARPET BATTERY: Armored rectangular 2->3->4->5->6 cell MLRS rocket pod box!
      const cellCount = muzzles.length;
      const boxHalfH = Math.max(7.2, Math.abs(muzzles[cellCount - 1]?.lateral ?? 4.2) + 2.6);
      const frontX = (muzzles[0]?.forward ?? 16.0) + kick * 1.1;

      // Side reload ammo panniers (T2+)
      if (perk >= 2) {
        drawBeveledBox(ctx, -10.5, -boxHalfH - 3.6, 12.0, 3.4, 1.2, trimA, cs.metalEdge, cs.baseLight, 1);
        drawBeveledBox(ctx, -10.5, boxHalfH + 0.2, 12.0, 3.4, 1.2, trimA, cs.metalEdge, cs.baseLight, 1);
      }

      // Main rectangular armored MLRS launcher box
      drawBeveledBox(
        ctx,
        -13.5 + kick * 0.6,
        -boxHalfH,
        frontX + 13.5,
        boxHalfH * 2,
        2.8,
        hullPlate,
        perk >= 4 ? '#fbbf24' : cs.metalEdge,
        cs.baseLight,
        1.45
      );

      // Recessed dark launch bay + 2..6 distinct circular rocket cells & glowing cluster warheads
      ctx.fillStyle = hullDark;
      ctx.fillRect(frontX - 6.4, -boxHalfH + 1.6, 5.8, boxHalfH * 2 - 3.2);
      for (const m of muzzles) {
        const cellR = cellCount >= 5 ? 1.45 : cellCount === 4 ? 1.75 : 2.1;
        ctx.fillStyle = hullDark;
        ctx.strokeStyle = cs.metal;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(frontX - 1.6, m.lateral, cellR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Armed cluster warhead tip visible inside each MLRS cell
        ctx.fillStyle = chargeLevel > 0.3 ? '#f97316' : trimA;
        ctx.beginPath();
        ctx.arc(frontX - 1.3, m.lateral, cellR * 0.56, 0, Math.PI * 2);
        ctx.fill();
      }

      if (highDetail) {
        // Hazard stripes across MLRS roof
        ctx.fillStyle = perk >= 4 ? apexCore : trimA;
        ctx.fillRect(-10.2 + kick * 0.6, -boxHalfH + 2.2, 11.5, 2.0);
        ctx.fillRect(-10.2 + kick * 0.6, boxHalfH - 4.2, 11.5, 2.0);
      }
    } else {
      // T0 & PATH A — BUNKER-BUSTER HOWITZER: 4 hydraulic outrigger siege spades + massive SINGLE fluted cannon + red laser pod
      if (isPathA) {
        const spadeReach = u * (0.76 + perk * 0.025);
        for (let s = 0; s < 4; s++) {
          const ja = (s / 4) * Math.PI * 2 + Math.PI * 0.25;
          const ca = Math.cos(ja);
          const sa = Math.sin(ja);
          ctx.strokeStyle = cs.metal;
          ctx.lineWidth = 3.4;
          ctx.beginPath();
          ctx.moveTo(ca * (u * 0.42), sa * (u * 0.42));
          ctx.lineTo(ca * spadeReach, sa * spadeReach);
          ctx.stroke();

          ctx.fillStyle = perk >= 4 ? '#fbbf24' : trimA;
          ctx.strokeStyle = cs.metalEdge;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(ca * spadeReach, sa * spadeReach, 3.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      const tipX = (muzzles[0]?.forward ?? 18.2) + kick * 1.4;
      const tubeFill =
        trimA;

      // Heavy breech cradle
      drawBeveledBox(ctx, -11.4, -8.8, 13.0, 17.6, 2.8, hullPlate, cs.metalEdge, cs.baseLight, 1.35);

      // Massive SINGLE long fluted artillery cannon barrel
      const tubeH = isPathA ? 7.8 : 10.4;
      drawBeveledBox(
        ctx,
        -1.5 + kick * 1.4,
        -tubeH * 0.5,
        tipX + 1.5 - (isPathA ? 3.0 : 0),
        tubeH,
        2.2,
        tubeFill,
        cs.metalEdge,
        cs.baseLight,
        1.2
      );

      if (isPathA) {
        // Fluted barrel ribs + prominent double-baffle artillery muzzle brake
        if (highDetail) {
          ctx.strokeStyle = hullDark;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(3.0 + kick * 1.4, -1.7);
          ctx.lineTo(tipX - 4.2, -1.7);
          ctx.moveTo(3.0 + kick * 1.4, 1.7);
          ctx.lineTo(tipX - 4.2, 1.7);
          ctx.stroke();
        }
        drawBeveledBox(ctx, tipX - 4.2, -5.8, 2.0, 11.6, 0.8, cs.metal, cs.metalEdge, '#ffffff', 1);
        drawBeveledBox(ctx, tipX - 1.8, -5.0, 1.8, 10.0, 0.8, perk >= 4 ? '#fbbf24' : cs.metal, cs.metalEdge, '#ffffff', 1);

        // Red GPS / Laser Rangefinder designator pod on port cradle
        drawBeveledBox(ctx, -5.2, -11.4, 7.6, 3.6, 1.2, hullDark, '#ef4444', cs.baseLight, 1);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(2.2, -9.6, 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = cs.metal;
        ctx.fillRect(6.5 + kick * 1.4, -6.0, 3.6, 12.0);
        ctx.fillStyle = hullDark;
        ctx.beginPath();
        ctx.arc(tipX - 2.0, 0, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

  // =========================================================================
  // 7. TESLA (tesla, r=18)
  // T0: Stator ring + 2 capacitor nodes + central sphere
  // Path A (storm_chain): Multi-crown storm spire + 1->2->3 lightning-fork prongs + 3->6 capacitor nodes (clear T2 upgrade!)
  // Path B (ball_lightning): Squat magnetic torus ring-accelerator + 1->2->3 forward orb launch rails + plasma sphere
  // =========================================================================
  } else if (archetype === 'tesla') {
    const r = u * 0.85;
    if (isPathB) {
      // PATH B — BALL-LIGHTNING PYLON: Squat heavy magnetic torus ring-accelerator + 1->2->3 forward orb launch rails
      // Forward magnetic orb launch rails extending to exact `muzzles`
      const railFill = lerpHexColor(cs.baseLight, apexCore, chargeLevel * 0.65);
      for (const m of muzzles) {
        drawBeveledBox(ctx, 2.0, m.lateral - 1.9, m.forward - 2.0, 3.8, 1.0, hullDark, trimA, cs.baseLight, 1);
        ctx.fillStyle = railFill;
        ctx.fillRect(2.6, m.lateral - 0.7, m.forward - 2.8, 1.4);
        // Glowing plasma orb forming at rail mouth
        ctx.fillStyle = lerpHexColor(trimB, '#ffffff', chargeLevel);
        ctx.beginPath();
        ctx.arc(m.forward - 0.6, m.lateral, 1.55 + chargeLevel * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }

      // Thick squat magnetic ring-accelerator torus
      ctx.fillStyle = hullPlate;
      ctx.strokeStyle = cs.metalEdge;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-1.8, 0, r * 0.74, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = perk >= 4 ? apexCore : trimA;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(-1.8, 0, r * 0.56, 0, Math.PI * 2);
      ctx.stroke();

      // Open central plasma orb containment well
      ctx.fillStyle = hullDark;
      ctx.beginPath();
      ctx.arc(-1.8, 0, r * 0.41, 0, Math.PI * 2);
      ctx.fill();

      drawSoftGlow(ctx, -1.8, 0, r * 0.62, trimA, 0.35 + chargeLevel * 0.5);
      ctx.fillStyle = lerpHexColor(trimB, '#ffffff', 0.4 + chargeLevel * 0.6);
      ctx.beginPath();
      ctx.arc(-1.8, 0, r * (0.22 + chargeLevel * 0.08), 0, Math.PI * 2);
      ctx.fill();
    } else {
      // T0 & PATH A — STORM CHAIN SPIRE: Multi-crown spire + 3->4->5->5->6 capacitor nodes + 1->2->3 lightning-fork prongs
      // Copper/cobalt outer stator ring
      ctx.strokeStyle = isPathA ? '#f59e0b' : trimA;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();

      // T2+ distinct inner superconductor gold/cyan double-corona halo ring (makes T2 visibly evolve!)
      if (isPathA && perk >= 2) {
        ctx.strokeStyle = perk >= 4 ? '#fde047' : apexCore;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([3.5, 2.5]);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.56, spinPhase, spinPhase + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Rotating commutator spokes
      if (highDetail) {
        const spokeCount = isPathA && perk >= 2 ? 4 : 3;
        ctx.strokeStyle = trimB;
        ctx.lineWidth = 1.4;
        for (let i = 0; i < spokeCount; i++) {
          const a = spinPhase + (i / spokeCount) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74);
          ctx.stroke();
        }
      }

      // Lightning-fork arc emitter prongs on Path A reaching exact `muzzles`
      if (isPathA) {
        for (const m of muzzles) {
          ctx.strokeStyle = cs.metalEdge;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(m.forward, m.lateral);
          ctx.stroke();

          ctx.strokeStyle = perk >= 4 ? '#fde047' : '#e0f2fe';
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(m.forward, m.lateral);
          ctx.stroke();

          // Forked lightning tine tips at exact muzzle point
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(m.forward, m.lateral, 1.7 + chargeLevel * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Peripheral high-voltage capacitor nodes: T0=2, Path A T1=3, T2=4, T3-T4=5, T5=6!
      const capCount = !isPathA ? 2 : perk === 1 ? 3 : perk === 2 ? 4 : perk <= 4 ? 5 : 6;
      for (let i = 0; i < capCount; i++) {
        const a = (i / capCount) * Math.PI * 2 + (isPathA ? Math.PI / capCount : 0);
        const cx = Math.cos(a) * r * 0.78;
        const cy = Math.sin(a) * r * 0.78;
        ctx.fillStyle = lerpHexColor(trimA, '#ffffff', chargeLevel * 0.85);
        ctx.strokeStyle = cs.metalEdge;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Elevated multi-crown storm discharge core
      drawSoftGlow(ctx, 0, 0, r * 0.72, trimA, 0.28 + chargeLevel * 0.48);
      if (isPathA) {
        traceRegularPolygon(ctx, 6, r * 0.38, -spinPhase * 0.7);
        ctx.fillStyle = '#b45309';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.25;
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = trimB;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-0.6, -0.6, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }

  // =========================================================================
  // 8. ACID SPITTER (acid, r=18)
  // T0: Twin bio-vats + 1 sprayer nozzle
  // Path A (blight_vial): Revolving 6-vial glowing glass bio-drum + 1->2->3 elevated plague mortar tubes
  // Path B (caustic_sprayer): Triple green hazard tanks + industrial yellow fume hood + 1->2->3 wide atomizers
  // =========================================================================
  } else if (archetype === 'acid') {
    const r = u * 0.86;
    if (isPathA) {
      // PATH A — BLIGHT CONTAGION: Revolving 6-chamber glowing glass bio-vial drum + 1->2->3 plague mortar tubes
      // Elevated dark-steel plague mortar launcher tubes aligned to exact `muzzles`
      for (const m of muzzles) {
        drawBeveledBox(
          ctx,
          1.5 + kick,
          m.lateral - 2.0,
          m.forward - 1.5,
          4.0,
          1.3,
          hullDark,
          '#a3e635',
          cs.baseLight,
          1.05
        );
        ctx.fillStyle = '#bef264';
        ctx.beginPath();
        ctx.arc(m.forward - 0.7 + kick, m.lateral, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }

      // Revolving central bio-vial cylinder drum (revolver-style 6 glowing glass pathogen vials!)
      ctx.fillStyle = hullPlate;
      ctx.strokeStyle = cs.metalEdge;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-3.2, 0, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const vialSpin = t * 1.4 + recoil * 0.5;
      for (let v = 0; v < 6; v++) {
        const va = vialSpin + (v / 6) * Math.PI * 2;
        const vx = -3.2 + Math.cos(va) * r * 0.34;
        const vy = Math.sin(va) * r * 0.34;
        ctx.fillStyle = hullDark;
        ctx.beginPath();
        ctx.arc(vx, vy, 2.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = v % 2 === 0 ? '#bef264' : '#84cc16';
        ctx.beginPath();
        ctx.arc(vx, vy, 1.55, 0, Math.PI * 2);
        ctx.fill();
      }

      // Central necrotic biohazard cap
      ctx.fillStyle = perk >= 4 ? '#d946ef' : '#4d7c0f';
      ctx.beginPath();
      ctx.arc(-3.2, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (isPathB) {
      // PATH B — CAUSTIC MIST SPRAYER: Triple green pressurized hazard tanks + yellow fume hood + 1->2->3 wide atomizers
      const tankAngles = [Math.PI * 0.68, Math.PI, -Math.PI * 0.68];
      for (const ta of tankAngles) {
        const tx = Math.cos(ta) * r * 0.56 - 1.2;
        const ty = Math.sin(ta) * r * 0.58;
        ctx.fillStyle = '#365314';
        ctx.strokeStyle = cs.metalEdge;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(tx, ty, 4.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#a3e635';
        ctx.beginPath();
        ctx.arc(tx, ty, 2.5 + chargeLevel * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Wide flared chemical mist atomizer cones at exact `muzzles`
      const mistFill =
        '#84cc16';
      for (const m of muzzles) {
        ctx.fillStyle = mistFill;
        ctx.strokeStyle = cs.metalEdge;
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(2.0 + kick, m.lateral * 0.55 - 1.8);
        ctx.lineTo(m.forward + kick, m.lateral - 3.0);
        ctx.lineTo(m.forward + kick, m.lateral + 3.0);
        ctx.lineTo(2.0 + kick, m.lateral * 0.55 + 1.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Industrial hazard-yellow & steel fume hood manifold
      drawBeveledBox(ctx, -4.4, -7.2, 8.6, 14.4, 2.4, '#eab308', cs.metalEdge, '#fef08a', 1.3);
      ctx.fillStyle = hullDark;
      ctx.fillRect(-2.6, -5.2, 2.0, 10.4);
      ctx.fillRect(0.4, -5.2, 2.0, 10.4);
    } else {
      // T0 BASE ACID SPITTER: Twin glass bio-vats + 1 central sprayer nozzle
      for (const side of [-1, 1]) {
        const vx = -r * 0.3;
        const vy = side * r * 0.48;
        const vr = r * 0.31;
        ctx.fillStyle = '#365314';
        ctx.strokeStyle = cs.metalEdge;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(vx, vy, vr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#a3e635';
        ctx.beginPath();
        ctx.arc(vx + 0.4, vy + 0.4, vr * (0.58 + 0.2 * chargeLevel), 0, Math.PI * 2);
        ctx.fill();
      }
      const tipX = muzzles[0]?.forward ?? 14.5;
      drawBeveledBox(
        ctx,
        1.0 + kick,
        -4.1,
        tipX - 1.0,
        8.2,
        2.2,
        '#84cc16',
        cs.metalEdge,
        '#ecfccb'
      );
      ctx.fillStyle = hullPlate;
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(-1.5, 0, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

  // =========================================================================
  // 9. RADAR (radar, r=18, 0 barrels)
  // T0: Single sweeping parabolic dish
  // Path A (targeting_uplink): Twin cross-sweeping dishes + red/cyan laser-designator pod + holo uplink ring (T1 visible!)
  // Path B (overclock_relay): Vertical hex induction coil mast + 2->3->4 spinning copper/teal power rings & busbars
  // =========================================================================
  } else if (archetype === 'radar') {
    const r = u * 0.86;
    if (isPathB) {
      // PATH B — OVERCLOCK & SALVAGE RELAY: Hexagonal induction mast + radial copper busbars + 2->3->4 spinning power rings
      // Radial copper/teal busbars
      const barCount = perk >= 3 ? 6 : 3;
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2.4;
      for (let b = 0; b < barCount; b++) {
        const ba = (b / barCount) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ba) * r * 0.8, Math.sin(ba) * r * 0.8);
        ctx.stroke();
      }

      // 2 (T1-T2) -> 3 (T3-T4) -> 4 (T5) spinning copper & neon-teal induction surge rings
      const ringCount = perk >= 5 ? 4 : perk >= 3 ? 3 : 2;
      for (let k = 0; k < ringCount; k++) {
        const rr = r * (0.82 - k * 0.14);
        const dir = k % 2 === 0 ? 1 : -1.3;
        const phase = spinPhase * dir + k * 0.9;
        ctx.strokeStyle = k % 2 === 0 ? '#f59e0b' : '#2dd4bf';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, rr, phase, phase + Math.PI * 1.45);
        ctx.stroke();
      }

      // Salvage scanner corner capacitor pips (T2+)
      if (perk >= 2) {
        for (let c = 0; c < 4; c++) {
          const ca = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
          ctx.fillStyle = pulse > 0.4 ? '#fde047' : '#14b8a6';
          ctx.beginPath();
          ctx.arc(Math.cos(ca) * r * 0.72, Math.sin(ca) * r * 0.72, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Vertical hexagonal induction reactor mast
      traceRegularPolygon(ctx, 6, r * 0.34, Math.PI / 6);
      ctx.fillStyle = hullPlate;
      ctx.strokeStyle = perk >= 4 ? '#fde047' : '#2dd4bf';
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = lerpHexColor('#2dd4bf', '#ffffff', pulse);
      ctx.beginPath();
      ctx.arc(0, 0, 2.6 + pulse * 0.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // T0 & PATH A — TARGETING UPLINK: Twin cross-sweeping dishes + red/cyan laser-designator pod + holo uplink ring
      ctx.strokeStyle = isPathA && perk >= 3 ? '#f43f5e' : trimA;
      ctx.globalAlpha *= isPathA ? 0.75 : 0.52;
      ctx.lineWidth = isPathA ? 1.45 : 1.15;
      if (isPathA) ctx.setLineDash([4, 2.5]);
      ctx.beginPath();
      ctx.arc(0, 0, r * (isPathA ? 0.76 : 0.64), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha /= isPathA ? 0.75 : 0.52;

      // Primary sweeping parabolic reflector dish
      ctx.save();
      if (spinPhase !== 0) {
        ctx.rotate(spinPhase * 0.65);
      }
      ctx.strokeStyle = cs.metalEdge;
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.arc(-r * 0.14, 0, r * 0.55, -Math.PI * 0.46, Math.PI * 0.46);
      ctx.stroke();

      ctx.strokeStyle = perk >= 4 ? '#fbbf24' : cs.baseLight;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(-r * 0.14, 0, r * 0.55, -Math.PI * 0.46, Math.PI * 0.46);
      ctx.stroke();

      // Path A T1+ immediate side Fire-Control Laser Designator Optics Pod!
      if (isPathA) {
        drawBeveledBox(ctx, -2.5, 4.4, 8.8, 3.8, 1.2, hullDark, '#f43f5e', cs.baseLight, 1);
        ctx.fillStyle = pulse > 0.35 ? '#fb7185' : '#e11d48';
        ctx.beginPath();
        ctx.arc(6.2, 6.3, 1.55, 0, Math.PI * 2);
        ctx.fill();
      }

      // Feedhorn boom & blinking transceiver tip
      ctx.strokeStyle = cs.metal;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, 0);
      ctx.lineTo(r * 0.7, 0);
      ctx.stroke();

      ctx.fillStyle = isPathA && perk >= 2 ? '#f43f5e' : pulse > 0.45 ? '#5eead4' : trimA;
      ctx.beginPath();
      ctx.arc(r * 0.7, 0, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Path A T2+ secondary counter-sweeping upper telemetry dish!
      if (isPathA && perk >= 2) {
        const subA = -spinPhase * 0.95 + Math.PI * 0.65;
        ctx.strokeStyle = perk >= 4 ? apexCore : trimA;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.42, subA - 0.85, subA + 0.85);
        ctx.stroke();
      }

      ctx.fillStyle = hullPlate;
      ctx.strokeStyle = isPathA ? '#f43f5e' : trimA;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

  // =========================================================================
  // 10. FLAK (flak, r=20)
  // T0: 3 alternating barrels + sloped gunshield
  // Path A (rotary_executioner): Elongated narrow heavy 3-barrel GAU carriage + recoil struts + 1->3 glowing barrel braces
  // Path B (shrapnel_barrage): Wide boxy 3->4->4->5->6 shotgun casemate + dual drum hoppers + wide blast shields
  // =========================================================================
  } else if (archetype === 'flak') {
    const r = u * 0.88;
    const bFill =
      cs.baseLight;

    if (isPathA) {
      // PATH A — AUTOCANNON EXECUTIONER: Elongated narrow heavy 3-barrel GAU rotary boss-execution carriage!
      // Diagonal hydraulic recoil stabilization struts
      ctx.strokeStyle = cs.metal;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-6.0, -9.2);
      ctx.lineTo(6.5, -3.8);
      ctx.moveTo(-6.0, 9.2);
      ctx.lineTo(6.5, 3.8);
      ctx.stroke();

      // Rear twin spool turbine drums (T2+)
      if (perk >= 2) {
        drawBeveledBox(ctx, -13.2, -9.4, 7.8, 4.2, 1.6, trimA, cs.metalEdge, cs.baseLight, 1);
        drawBeveledBox(ctx, -13.2, 5.2, 7.8, 4.2, 1.6, trimA, cs.metalEdge, cs.baseLight, 1);
      }

      // Tightly clustered elongated 30mm GAU rotary barrels matching exact `muzzles`
      for (let i = 0; i < muzzles.length; i++) {
        const m = muzzles[i];
        const kBar = kick * (0.65 + 0.35 * Math.sin(spinPhase + i * 2.09));
        drawBeveledBox(
          ctx,
          0.5 + kBar,
          m.lateral - 1.15,
          m.forward - 0.5,
          2.3,
          0.6,
          bFill,
          cs.metalEdge,
          '#ffffff',
          0.9
        );
      }

      // Evolving glowing barrel clamp braces (1 at T1-T2 -> 2 at T3-T4 -> 3 at T5!)
      const braceCount = perk >= 5 ? 3 : perk >= 3 ? 2 : 1;
      for (let b = 0; b < braceCount; b++) {
        const bx = 6.2 + b * 3.8 + kick * 0.8;
        drawBeveledBox(
          ctx,
          bx,
          -4.3,
          2.1,
          8.6,
          0.8,
          b === braceCount - 1 && perk >= 3 ? '#fbbf24' : trimA,
          cs.metalEdge,
          '#ffffff',
          0.95
        );
      }

      // Narrow elongated GAU executioner carriage + high-torque tachometer core
      drawBeveledBox(ctx, -13.8, -6.2, 16.4, 12.4, 3.2, hullPlate, cs.metalEdge, cs.baseLight, 1.4);
      ctx.fillStyle = perk >= 4 ? '#fbbf24' : trimA;
      ctx.beginPath();
      ctx.arc(-5.4, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = lerpHexColor('#fda4af', '#ffffff', Math.max(barrelHeat, perk >= 4 ? apexPulse * 0.7 : 0));
      ctx.beginPath();
      ctx.arc(-5.4, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (isPathB) {
      // PATH B — SHRAPNEL BARRAGE: Wide boxy 3->4->4->5->6 shotgun casemate + dual circular drum hoppers + blast shields!
      const bCount = muzzles.length;
      const wallHalfH = Math.max(7.6, Math.abs(muzzles[bCount - 1]?.lateral ?? 5.2) + 2.2);

      // Dual circular drum ammo hoppers on left/right flanks
      for (const side of [-1, 1]) {
        ctx.fillStyle = trimA;
        ctx.strokeStyle = cs.metalEdge;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(-4.6, side * Math.min(u - 4.4, wallHalfH + 1.2), 3.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Wall of 3..6 wide-bore shotgun barrels matching exact `muzzles`
      const barH = bCount >= 6 ? 2.0 : bCount === 5 ? 2.25 : 2.6;
      for (let i = 0; i < bCount; i++) {
        const m = muzzles[i];
        drawBeveledBox(
          ctx,
          1.2 + kick * 1.15,
          m.lateral - barH * 0.5,
          m.forward - 1.2,
          barH,
          0.7,
          bFill,
          cs.metalEdge,
          '#ffffff',
          0.9
        );
      }

      // Wide angled frontal blast shields + boxy AA flak casemate
      drawBeveledBox(ctx, 2.0, -wallHalfH - 0.8, 3.2, (wallHalfH + 0.8) * 2, 1.0, trimA, cs.metalEdge, '#ffffff', 1.1);
      drawBeveledBox(
        ctx,
        -11.2,
        -wallHalfH + 0.6,
        13.8,
        (wallHalfH - 0.6) * 2,
        3.0,
        hullPlate,
        perk >= 4 ? '#fbbf24' : cs.metalEdge,
        cs.baseLight,
        1.4
      );
      ctx.fillStyle = hullDark;
      ctx.fillRect(-8.4, -wallHalfH + 2.8, 8.2, (wallHalfH - 2.8) * 2);
      ctx.fillStyle = perk >= 4 ? apexCore : trimB;
      ctx.fillRect(-6.8, -2.4, 5.0, 4.8);
    } else {
      // T0 BASE FLAK: 3 alternating barrels + sloped gunshield
      for (let i = 0; i < muzzles.length; i++) {
        const m = muzzles[i];
        const ki = kick * (0.6 + 0.4 * Math.sin(spinPhase + i * 2.09));
        drawBeveledBox(ctx, 1.5 + ki, m.lateral - 1.5, m.forward - 1.5, 3.0, 0.8, bFill, cs.metalEdge, '#ffffff', 0.95);
      }
      drawBeveledBox(ctx, -r * 0.72, -r * 0.64, r * 1.1, r * 1.28, 4.2, hullPlate, cs.metalEdge, cs.baseLight, 1.4);
      ctx.fillStyle = trimA;
      ctx.beginPath();
      ctx.arc(-r * 0.16, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }

  // =========================================================================
  // 11. MARKSMAN (marksman, r=18)
  // T0: Fluted sniper rifle
  // Path A (deadeye_sniper): Extended .50-cal anti-materiel sniper + arrowhead muzzle brake + bipod + long scope
  // Path B (ricochet_bola): Compact 2-barrel twin smart-carbine turret + side smart-link tracker pod + arc nodes
  // =========================================================================
  } else if (archetype === 'marksman') {
    const bFill =
      cs.baseLight;

    if (isPathB) {
      // PATH B — RICOCHET BOLA CARBINE: Compact 2-barrel twin smart-carbine + side tracker pod + electro-bola nodes
      // Asymmetrical side Smart-Link Radar/Tracker Pod
      drawBeveledBox(ctx, -5.6, -10.6, 8.8, 4.2, 1.4, hullDark, '#38bdf8', cs.baseLight, 1.05);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(2.8, -8.5, 1.45, 0, Math.PI * 2);
      ctx.fill();

      // Twin compact smart-carbine barrels aligned to exact `muzzles`
      for (const m of muzzles) {
        drawBeveledBox(
          ctx,
          0.5 + kick * 1.15,
          m.lateral - 1.5,
          m.forward - 0.5,
          3.0,
          0.8,
          bFill,
          cs.metalEdge,
          '#ffffff',
          0.95
        );
        // Gold-cyan electro-bola emitter node at muzzle tip
        ctx.fillStyle = perk >= 3 ? '#38bdf8' : '#facc15';
        ctx.beginPath();
        ctx.arc(m.forward - 1.0 + kick * 1.15, m.lateral, 1.25, 0, Math.PI * 2);
        ctx.fill();
      }

      // Electro-bola arc capacitor bridge between twin barrels
      ctx.strokeStyle = lerpHexColor('#facc15', '#38bdf8', pulse);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(9.5 + kick * 1.15, -2.8);
      ctx.lineTo(9.5 + kick * 1.15, 2.8);
      ctx.stroke();

      // Compact rounded twin-carbine turret receiver
      drawBeveledBox(ctx, -9.6, -6.4, 12.2, 12.8, 3.6, hullPlate, cs.metalEdge, cs.baseLight, 1.3);
      ctx.fillStyle = trimA;
      ctx.fillRect(-6.8, -3.6, 6.4, 7.2);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(-3.6, 0, 2.0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // T0 & PATH A — DEADEYE ASSASSIN: Extended .50-cal anti-materiel fluted barrel + arrowhead brake + bipod + scope
      const tipX = (muzzles[0]?.forward ?? 15.9) + kick * 1.35;

      if (isPathA) {
        // Wide deployed stabilizer V-bipod legs
        ctx.strokeStyle = cs.metal;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(4.2, -2.0);
        ctx.lineTo(8.2, -9.2);
        ctx.moveTo(4.2, 2.0);
        ctx.lineTo(8.2, 9.2);
        ctx.stroke();
      }

      // Long fluted anti-materiel barrel + perforated thermal handguard (T2+)
      drawBeveledBox(ctx, 0 + kick * 1.35, -2.1, tipX - (isPathA ? 3.2 : 0), 4.2, 0.9, bFill, cs.metalEdge, '#ffffff', 1);
      if (isPathA && perk >= 2) {
        drawBeveledBox(ctx, 1.5 + kick * 1.1, -3.2, 7.2, 6.4, 1.0, hullDark, trimA, cs.baseLight, 0.95);
      }

      if (isPathA) {
        // Prominent swept arrowhead multi-chamber .50-cal muzzle brake right at `tipX`
        ctx.fillStyle = perk >= 4 ? '#fbbf24' : hullDark;
        ctx.strokeStyle = cs.metalEdge;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tipX, 0);
        ctx.lineTo(tipX - 3.6, -4.4);
        ctx.lineTo(tipX - 4.4, -2.2);
        ctx.lineTo(tipX - 4.4, 2.2);
        ctx.lineTo(tipX - 3.6, 4.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = hullDark;
        ctx.fillRect(tipX - 2.6, -2.9, 2.6, 5.8);
      }

      // Heavy sniper receiver chassis + reciprocating bolt handle
      drawBeveledBox(ctx, -11.4, -7.2, 13.8, 14.4, 3.2, hullPlate, cs.metalEdge, cs.baseLight, 1.3);
      if (highDetail) {
        ctx.fillStyle = trimA;
        ctx.fillRect(-4.8 + kick * 1.5, 5.2, 4.4, 2.1);
      }

      // Elongated variable-zoom illuminated rangefinder optic scope (+ weakpoint laser pod at T3+)
      const scopeLen = isPathA ? 11.4 + perk * 0.45 : 9.4;
      drawBeveledBox(ctx, -6.8, -4.0, scopeLen, 3.5, 1.4, hullDark, trimA, cs.baseLight, 1.05);
      ctx.fillStyle = lerpHexColor(isPathA && perk >= 3 ? '#f43f5e' : trimA, '#ffffff', chargeLevel * 0.8);
      ctx.beginPath();
      ctx.arc(-6.8 + scopeLen - 1.1, -2.25, 1.45, 0, Math.PI * 2);
      ctx.fill();
    }

  // =========================================================================
  // 12. HELIOS BEAM (helios, r=20)
  // T0: Diamond solar collector wings + central aperture
  // Path A (solar_lance): Wide golden parabolic solar concentrator wings + white-hot focal lens + rear radiator fin stack
  // Path B (prismatic_split): Hexagonal crystal prism turret + 2->3->4->5->6 facet emitter lenses around sun-crystal core
  // =========================================================================
  } else if (archetype === 'helios') {
    const r = u * 0.88;
    if (isPathB) {
      // PATH B — PRISMATIC REFRACTOR: Hexagonal crystal prism array + 2..6 facet emitter lenses!
      // Hexagonal rotating outer prism chassis
      traceRegularPolygon(ctx, 6, r * 0.72, 0);
      ctx.fillStyle = hullPlate;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();

      // Inner rotating crystal refraction lattice
      traceRegularPolygon(ctx, 6, r * 0.5, spinPhase * 0.45);
      ctx.fillStyle = hullDark;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.2;
      ctx.fill();
      ctx.stroke();

      // 2 -> 3 -> 4 -> 5 -> 6 distinct angled crystal facet emitter lenses at exact `muzzles`!
      for (let i = 0; i < muzzles.length; i++) {
        const m = muzzles[i];
        const a = m.spreadAngle ?? 0;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nx = -sa;
        const ny = ca;
        const baseDist = r * 0.54;

        // Faceted crystal prism spire terminating at `(m.forward, m.lateral)`
        ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#fbbf24';
        ctx.strokeStyle = cs.metalEdge;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(ca * baseDist + nx * 2.3, sa * baseDist + ny * 2.3);
        ctx.lineTo(m.forward, m.lateral);
        ctx.lineTo(ca * baseDist - nx * 2.3, sa * baseDist - ny * 2.3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(m.forward - ca * 0.9, m.lateral - sa * 0.9, 1.25, 0, Math.PI * 2);
        ctx.fill();
      }

      // Blazing cyan-gold sun-crystal core
      drawSoftGlow(ctx, 0, 0, r * 0.58, '#38bdf8', 0.3 + barrelHeat * 0.45);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.27, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // T0 & PATH A — SOLAR THERMAL LANCE: Wide golden parabolic solar wings + white-hot focal plasma lens + rear radiator stack
      const tipX = muzzles[0]?.forward ?? 15.8;
      const wingSpan = r * (isPathA ? 0.88 + perk * 0.015 : 0.76) + barrelHeat * 0.8;

      if (isPathA) {
        // Multi-fin rear thermal radiator heat-sink stack (3 -> 5 -> 7 fins)
        const finPairs = perk >= 5 ? 3 : perk >= 3 ? 2 : 1;
        ctx.fillStyle = barrelHeat > 0.2 || perk >= 4 ? heatColor : '#f59e0b';
        for (let f = -finPairs; f <= finPairs; f++) {
          ctx.fillRect(-r * 0.88, f * 2.6 - 0.85, 5.6, 1.7);
        }

        // Wide swept golden parabolic solar concentrator wings
        for (const side of [-1, 1]) {
          ctx.fillStyle = '#f59e0b';
          ctx.strokeStyle = cs.metalEdge;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(4.0, side * 2.8);
          ctx.lineTo(9.4, side * wingSpan);
          ctx.lineTo(-4.2, side * (wingSpan * 0.92));
          ctx.lineTo(-8.8, side * 3.4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Specular golden mirror panel inlay
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.moveTo(3.2, side * 4.4);
          ctx.lineTo(7.4, side * (wingSpan * 0.84));
          ctx.lineTo(-2.8, side * (wingSpan * 0.76));
          ctx.lineTo(-5.8, side * 4.6);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        ctx.fillStyle = hullPlate;
        ctx.strokeStyle = trimA;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(r * 0.82, 0);
        ctx.lineTo(0, wingSpan);
        ctx.lineTo(-r * 0.76, 0);
        ctx.lineTo(0, -wingSpan);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Focusing plasma lance barrel + white-hot focal lens right at `tipX`
      const irisOpen = 2.0 + (chargeLevel * 0.5 + barrelHeat * 0.5) * 2.0;
      drawBeveledBox(ctx, 0.5, -irisOpen - 1.5, tipX - 0.5, (irisOpen + 1.5) * 2, 1.8, trimA, cs.metalEdge, '#ffffff');
      ctx.fillStyle = lerpHexColor('#fb923c', '#ffffff', Math.max(0.35 + perk * 0.1, barrelHeat));
      ctx.beginPath();
      ctx.arc(tipX - 1.4, 0, irisOpen * 0.78, 0, Math.PI * 2);
      ctx.fill();

      // Central solar reactor core
      drawSoftGlow(ctx, -1.5, 0, r * 0.64, '#fb923c', 0.28 + barrelHeat * 0.55);
      ctx.fillStyle = hullPlate;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(-1.5, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-1.5, 0, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }

  // =========================================================================
  // 13. RIPPER (ripper, r=18)
  // T0: 1 magnetic sawblade rail + 1 spinning disc
  // Path A (ricochet_buzzsaw): Multi-spindle parallel magnetic rails displaying 1->1->2->3->4 spinning buzzsaw discs!
  // Path B (grinder_chakram): Heavy industrial winch-arm launcher + rear cable drum + 1->2 hollow plasma ring-chakrams!
  // =========================================================================
  } else if (archetype === 'ripper') {
    const r = u * 0.88;
    if (isPathB) {
      // PATH B — VORTEX GRINDER: Heavy winch-arm launcher + rear cable drum + 1->2 oversized hollow ring-chakrams!
      // Articulated heavy grapple winch arms
      ctx.strokeStyle = trimA;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(-4.0, -7.8);
      ctx.lineTo(7.8, -6.2);
      ctx.moveTo(-4.0, 7.8);
      ctx.lineTo(7.8, 6.2);
      ctx.stroke();

      // Oversized hollow-center plasma-rimmed tungsten ring-chakram(s) (1 at T1-T2 -> 2 at T3-T5)
      const chakramR = muzzles.length === 1 ? 6.6 : 5.0;
      const rimGlow = perk >= 4 ? apexCore : '#f97316';
      for (let i = 0; i < muzzles.length; i++) {
        const m = muzzles[i];
        const cx = m.forward - chakramR * 0.72 + kick * 1.3;
        drawSpinningSawDisc(
          ctx,
          cx,
          m.lateral,
          chakramR,
          10,
          spinPhase * (i % 2 === 0 ? 1 : -1),
          '#94a3b8',
          cs.metalEdge,
          rimGlow,
          0.38
        );
      }

      // Industrial winch housing & ribbed rear steel cable drum
      drawBeveledBox(ctx, -11.6, -7.4, 11.2, 14.8, 3.0, hullPlate, cs.metalEdge, cs.baseLight, 1.35);
      drawBeveledBox(ctx, -13.4, -4.8, 5.2, 9.6, 1.6, '#475569', cs.metalEdge, '#cbd5e1', 1);
      if (highDetail) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.9;
        for (let w = -3; w <= 3; w += 2) {
          ctx.beginPath();
          ctx.moveTo(-13.0, w);
          ctx.lineTo(-8.4, w);
          ctx.stroke();
        }
      }
    } else {
      // T0 & PATH A — RICOCHET BUZZSAW: Multi-spindle parallel magnetic saw rails visibly showing 1->1->2->3->4 spinning buzzsaws!
      const bCount = muzzles.length;
      const carriageHalfH = Math.max(7.2, (bCount > 1 ? Math.abs(muzzles[bCount - 1].lateral) : 0) + 3.2);

      // Parallel magnetic guide rails
      ctx.fillStyle = cs.metal;
      ctx.fillRect(-1.0, -carriageHalfH + 0.6, 12.6, 1.8);
      ctx.fillRect(-1.0, carriageHalfH - 2.4, 12.6, 1.8);

      // Armored multi-spindle launch carriage behind discs
      drawBeveledBox(
        ctx,
        -11.2,
        -carriageHalfH,
        12.4,
        carriageHalfH * 2,
        3.4,
        hullPlate,
        perk >= 4 ? '#fbbf24' : cs.metalEdge,
        cs.baseLight,
        1.3
      );

      // 1 -> 1 -> 2 -> 3 -> 4 gleaming high-RPM spinning serrated buzzsaw discs!
      const discR = bCount === 1 ? 6.4 : bCount === 2 ? 4.6 : bCount === 3 ? 3.8 : 3.25;
      const teeth = isPathA && perk >= 2 ? 10 : 8;
      const bladeFill =
        '#f1f5f9';
      const hubFill = perk >= 4 ? '#fbbf24' : isPathA ? '#ef4444' : trimA;
      for (let i = 0; i < bCount; i++) {
        const m = muzzles[i];
        const cx = m.forward - discR * 0.72 + kick * 1.35;
        drawSpinningSawDisc(
          ctx,
          cx,
          m.lateral,
          discR,
          teeth,
          spinPhase + i * 0.65,
          bladeFill,
          cs.metalEdge,
          hubFill,
          0
        );
      }
    }

  // =========================================================================
  // 14. TORPEDO BARGE (torpedo_barge, r=24, Water)
  // T0: Naval barge + 1 central torpedo tube (fixes old twin-tube T0 mismatch!)
  // Path A (seeker_vls): Modern Aegis missile cruiser hull + 2->2->3->4->6 glowing VLS hatches + aft radar mast
  // Path B (maelstrom_mortar): Wide twin-pontoon armored siege barge + 1->2 massive depth-charge mortars + crane davit
  // =========================================================================
  } else if (archetype === 'torpedo_barge') {
    const r = u * 0.9;
    if (isPathA) {
      // PATH A — SEEKER MISSILE CRUISER: Modern missile cruiser deck + 2->2->3->4->6 glowing VLS hatches + aft radar mast!
      ctx.fillStyle = hullPlate;
      ctx.strokeStyle = cs.metalEdge;
      ctx.lineWidth = 1.55;
      ctx.beginPath();
      ctx.moveTo(r * 0.96, 0);
      ctx.lineTo(r * 0.34, -r * 0.48);
      ctx.lineTo(-r * 0.76, -r * 0.44);
      ctx.lineTo(-r * 0.9, 0);
      ctx.lineTo(-r * 0.76, r * 0.44);
      ctx.lineTo(r * 0.34, r * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Recessed armored forward VLS missile bay
      drawBeveledBox(ctx, 2.8, -6.6, 15.2, 13.2, 2.0, hullDark, trimA, cs.baseLight, 1.1);

      // 2 -> 2 -> 3 -> 4 -> 6 glowing vertical-launch VLS missile hatches at exact `muzzles`!
      const cellSz = muzzles.length >= 6 ? 3.5 : 4.0;
      for (const m of muzzles) {
        drawBeveledBox(
          ctx,
          m.forward - cellSz * 0.5,
          m.lateral - cellSz * 0.5,
          cellSz,
          cellSz,
          0.8,
          hullDark,
          perk >= 4 ? '#fbbf24' : trimB,
          '#ffffff',
          0.95
        );
        // Glowing homing missile warhead tip inside open VLS cell
        ctx.fillStyle = chargeLevel > 0.25 ? '#fb923c' : apexCore;
        ctx.beginPath();
        ctx.arc(m.forward, m.lateral, cellSz * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }

      // Aft Aegis command superstructure & spinning phased-array radar mast
      drawBeveledBox(ctx, -r * 0.72, -5.8, 10.6, 11.6, 2.2, hullPlate, trimA, cs.baseLight, 1.2);
      ctx.fillStyle = perk >= 4 ? '#fbbf24' : trimA;
      ctx.beginPath();
      ctx.arc(-r * 0.46, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
      if (highDetail) {
        const ra = t * 2.1;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-r * 0.46 - Math.cos(ra) * 4.4, -Math.sin(ra) * 4.4);
        ctx.lineTo(-r * 0.46 + Math.cos(ra) * 4.4, Math.sin(ra) * 4.4);
        ctx.stroke();
      }
    } else if (isPathB) {
      // PATH B — MAELSTROM DEPTH-MINER: Wide heavy twin-pontoon barge + 1->2 oversized depth-charge mortars + crane davit!
      // Twin heavy armored catamaran side pontoons + cross-deck
      drawBeveledBox(ctx, -r * 0.84, -r * 0.68, r * 1.62, 6.2, 2.2, hullPlate, cs.metalEdge, cs.baseLight, 1.3);
      drawBeveledBox(ctx, -r * 0.84, r * 0.68 - 6.2, r * 1.62, 6.2, 2.2, hullPlate, cs.metalEdge, cs.baseLight, 1.3);
      drawBeveledBox(ctx, -r * 0.7, -r * 0.42, r * 1.25, r * 0.84, 2.4, hullDark, trimA, cs.baseLight, 1.2);

      // Starboard crane davit arm & stern depth-charge drum rack
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.48, r * 0.52);
      ctx.lineTo(r * 0.12, r * 0.62);
      ctx.stroke();
      for (const dy of [-3.4, 0, 3.4]) {
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.arc(-r * 0.56, dy, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // 1 (T1-T3) -> 2 (T4-T5) massive wide-bore cylindrical depth-charge whirlpool mortars!
      const mortarFill =
        trimA;
      for (const m of muzzles) {
        const mh = muzzles.length === 1 ? 8.8 : 6.2;
        drawBeveledBox(
          ctx,
          -2.0 + kick * 1.3,
          m.lateral - mh * 0.5,
          m.forward + 2.0,
          mh,
          2.2,
          mortarFill,
          cs.metalEdge,
          '#bae6fd',
          1.25
        );
        // Wide dark depth-charge bore mouth
        ctx.fillStyle = hullDark;
        ctx.beginPath();
        ctx.arc(m.forward - 2.2 + kick * 1.3, m.lateral, mh * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // T0 BASE TORPEDO BARGE: Broad armored barge deck + 1 SINGLE central heavy torpedo launch tube!
      ctx.fillStyle = hullPlate;
      ctx.strokeStyle = cs.metalEdge;
      ctx.lineWidth = 1.55;
      ctx.beginPath();
      ctx.moveTo(r * 0.88, 0);
      ctx.lineTo(r * 0.34, r * 0.56);
      ctx.lineTo(-r * 0.78, r * 0.5);
      ctx.lineTo(-r * 0.88, 0);
      ctx.lineTo(-r * 0.78, -r * 0.5);
      ctx.lineTo(r * 0.34, -r * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const tipX = muzzles[0]?.forward ?? 17.8;
      const tubeFill =
        trimB;
      drawBeveledBox(ctx, -2.5 + kick * 1.2, -3.2, tipX + 2.5, 6.4, 1.8, tubeFill, cs.metalEdge, '#ffffff', 1.15);
      if (highDetail && chargeLevel > 0.4) {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(tipX - 0.8 + kick * 1.2, 0, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }

      drawBeveledBox(ctx, -r * 0.68, -5.6, 8.8, 11.2, 2.0, hullDark, trimA, cs.baseLight, 1.1);
      ctx.fillStyle = trimA;
      ctx.beginPath();
      ctx.arc(-r * 0.44, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

  // =========================================================================
  // 15. THUMPER (thumper, r=20)
  // T0: Square seismic hammer block
  // Path A (tectonic_crusher): Heavy quad-hydraulic gantry + massive octagonal tungsten drop-anvil + orange pistons
  // Path B (fissure_resonator): Spinning rotary subterranean sonic drill spire + 3->4->5->6 glowing amber tuning forks
  // =========================================================================
  } else if (archetype === 'thumper') {
    const r = u * 0.86;
    const slamScale = 1 - recoil * 0.18 + chargeLevel * 0.05;

    if (isPathB) {
      // PATH B — FISSURE RESONATOR: Subterranean rotary sonic drill spire + 3->4->5->6 glowing amber harmonic tuning forks!
      const forkCount = perk === 1 ? 3 : perk <= 3 ? 4 : perk === 4 ? 5 : 6;
      const vib = Math.sin(t * 18) * (0.35 + barrelHeat * 0.6);

      // Radially anchored glowing amber harmonic tuning-fork prongs & ground clamps
      for (let i = 0; i < forkCount; i++) {
        const fa = (i / forkCount) * Math.PI * 2;
        const ca = Math.cos(fa);
        const sa = Math.sin(fa);
        const nx = -sa;
        const ny = ca;
        const outerR = r * 0.86 + vib;

        // Ground clamp base
        ctx.fillStyle = hullDark;
        ctx.beginPath();
        ctx.arc(ca * r * 0.64, sa * r * 0.64, 2.6, 0, Math.PI * 2);
        ctx.fill();

        // Twin tuning-fork tines glowing amber-gold
        ctx.strokeStyle = lerpHexColor('#f59e0b', '#fef08a', Math.max(chargeLevel * 0.7, barrelHeat));
        ctx.lineWidth = 1.65;
        ctx.beginPath();
        ctx.moveTo(ca * r * 0.42 + nx * 1.7, sa * r * 0.42 + ny * 1.7);
        ctx.lineTo(ca * outerR + nx * 1.9, sa * outerR + ny * 1.9);
        ctx.moveTo(ca * r * 0.42 - nx * 1.7, sa * r * 0.42 - ny * 1.7);
        ctx.lineTo(ca * outerR - nx * 1.9, sa * outerR - ny * 1.9);
        ctx.stroke();
      }

      // Spinning rotary subterranean sonic drill auger core
      drawSoftGlow(ctx, 0, 0, r * 0.62, '#f59e0b', 0.28 + barrelHeat * 0.45);
      traceRegularPolygon(ctx, 6, r * 0.44, spinPhase * 1.8);
      ctx.fillStyle = cs.metal;
      ctx.strokeStyle = cs.metalEdge;
      ctx.lineWidth = 1.3;
      ctx.fill();
      ctx.stroke();

      traceRegularPolygon(ctx, 3, r * 0.28, -spinPhase * 2.6);
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.1;
      ctx.fill();
      ctx.stroke();
    } else if (isPathA) {
      // PATH A — TECTONIC CRUSHER: Quad-hydraulic gantry + 4 thick orange shock pistons + massive octagonal tungsten drop-anvil!
      for (let i = 0; i < 4; i++) {
        const pa = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        const ca = Math.cos(pa);
        const sa = Math.sin(pa);
        // Thick orange hydraulic shock cylinder
        ctx.strokeStyle = cs.metalEdge;
        ctx.lineWidth = 5.4;
        ctx.beginPath();
        ctx.moveTo(ca * r * 0.34, sa * r * 0.34);
        ctx.lineTo(ca * r * 0.86, sa * r * 0.86);
        ctx.stroke();

        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(ca * r * 0.36, sa * r * 0.36);
        ctx.lineTo(ca * r * 0.84, sa * r * 0.84);
        ctx.stroke();
      }

      // Massive octagonal tungsten drop-anvil scaling with slam recoil
      const anvilR = r * (0.56 + perk * 0.025) * slamScale;
      traceOctagon(ctx, anvilR);
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = perk >= 4 ? '#fbbf24' : cs.metalEdge;
      ctx.lineWidth = 1.7;
      ctx.fill();
      ctx.stroke();

      // Overhead cross-gantry beams & blazing Richter core
      ctx.strokeStyle = trimA;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-anvilR * 0.85, 0);
      ctx.lineTo(anvilR * 0.85, 0);
      ctx.moveTo(0, -anvilR * 0.85);
      ctx.lineTo(0, anvilR * 0.85);
      ctx.stroke();

      ctx.fillStyle = lerpHexColor('#fbbf24', '#ffffff', chargeLevel);
      ctx.beginPath();
      ctx.arc(0, 0, (2.6 + perk * 0.35) * slamScale, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // T0 BASE THUMPER: 4 shock struts + square reciprocating hammer block
      if (highDetail) {
        ctx.strokeStyle = cs.metal;
        ctx.lineWidth = 3.2;
        for (let i = 0; i < 4; i++) {
          const pa = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
          ctx.beginPath();
          ctx.moveTo(Math.cos(pa) * r * 0.32, Math.sin(pa) * r * 0.32);
          ctx.lineTo(Math.cos(pa) * r * 0.8, Math.sin(pa) * r * 0.8);
          ctx.stroke();
        }
      }
      const hw = r * 0.8 * slamScale;
      drawBeveledBox(
        ctx,
        -hw * 0.5,
        -hw * 0.5,
        hw,
        hw,
        3,
        trimA,
        cs.metalEdge,
        '#fef3c7',
        1.4
      );
      ctx.fillStyle = lerpHexColor('#fbbf24', '#ffffff', chargeLevel);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.18 * slamScale, 0, Math.PI * 2);
      ctx.fill();
    }

  // =========================================================================
  // 16. EMP DISRUPTOR (emp, r=18)
  // T0: Faraday core + 3 rotating coil arcs
  // Path A (shield_nova): Hexagonal Faraday cage dome + 3->4->5->6 orbiting violet-cyan superconducting rings & magnetar core
  // Path B (null_projector): Aimed directional 1->2 prong phased-array disruptor cannon + void-crystal focusing dish
  // =========================================================================
  } else if (archetype === 'emp') {
    const r = u * 0.86;
    if (isPathB) {
      // PATH B — NULL-FIELD PROJECTOR: Aimed directional 1->2 prong phased-array disruptor cannon + void-crystal dish!
      // Rear violet flux coil pods
      drawBeveledBox(ctx, -11.4, -7.2, 7.6, 14.4, 2.6, hullPlate, '#a855f7', cs.baseLight, 1.25);

      // Concave void-crystal focusing dish
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(-2.5, 0, 7.6, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();

      if (muzzles.length === 1) {
        // T1-T3: Converging twin phased-array guide prongs focusing onto 1 void-sphere emitter at `muzzles[0]`
        const tipX = muzzles[0].forward + kick;
        ctx.strokeStyle = cs.metalEdge;
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(1.0, -5.2);
        ctx.lineTo(tipX - 1.5, -1.6);
        ctx.moveTo(1.0, 5.2);
        ctx.lineTo(tipX - 1.5, 1.6);
        ctx.stroke();

        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(1.0, -5.2);
        ctx.lineTo(tipX - 1.5, -1.6);
        ctx.moveTo(1.0, 5.2);
        ctx.lineTo(tipX - 1.5, 1.6);
        ctx.stroke();

        drawSoftGlow(ctx, tipX, 0, 5.0, '#a855f7', 0.35 + chargeLevel * 0.5);
        ctx.fillStyle = '#1e1b4b';
        ctx.strokeStyle = '#f0abfc';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(tipX, 0, 2.1 + chargeLevel * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // T4-T5: Twin heavy parallel null-projector disruptor barrels ending at exact `muzzles`!
        for (const m of muzzles) {
          drawBeveledBox(
            ctx,
            1.0 + kick,
            m.lateral - 1.85,
            m.forward - 1.0,
            3.7,
            1.0,
            hullDark,
            '#c084fc',
            '#f5d0fe',
            1.1
          );
          ctx.fillStyle = '#f0abfc';
          ctx.beginPath();
          ctx.arc(m.forward - 0.5 + kick, m.lateral, 1.7 + chargeLevel * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Void-crystal central resonator lens
      ctx.fillStyle = '#e879f9';
      ctx.beginPath();
      ctx.arc(-5.6, 0, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (isPathA) {
      // PATH A — SHIELD-BREAKER NOVA: True hexagonal Faraday cage dome + 3->4->5->6 orbiting violet-cyan superconducting rings!
      const ringSegs = perk === 1 ? 3 : perk <= 3 ? 4 : perk === 4 ? 5 : 6;
      for (let i = 0; i < ringSegs; i++) {
        const a = spinPhase + (i / ringSegs) * Math.PI * 2;
        ctx.strokeStyle = i % 2 === 0 ? '#c084fc' : '#22d3ee';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.82, a - 0.32, a + 0.32);
        ctx.stroke();

        const nx = Math.cos(a) * r * 0.82;
        const ny = Math.sin(a) * r * 0.82;
        ctx.fillStyle = '#f5d0fe';
        ctx.beginPath();
        ctx.arc(nx, ny, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // True hexagonal Faraday cage dome + radial cage ribs
      drawSoftGlow(ctx, 0, 0, r * 0.82, '#a855f7', 0.3 + chargeLevel * 0.5);
      traceRegularPolygon(ctx, 6, r * 0.56, -spinPhase * 0.4);
      ctx.fillStyle = hullDark;
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 1.6;
      ctx.fill();
      ctx.stroke();

      if (highDetail) {
        ctx.strokeStyle = 'rgba(232, 121, 249, 0.55)';
        ctx.lineWidth = 1.0;
        for (let k = 0; k < 3; k++) {
          const ka = -spinPhase * 0.4 + (k / 3) * Math.PI;
          ctx.beginPath();
          ctx.moveTo(-Math.cos(ka) * r * 0.54, -Math.sin(ka) * r * 0.54);
          ctx.lineTo(Math.cos(ka) * r * 0.54, Math.sin(ka) * r * 0.54);
          ctx.stroke();
        }
      }

      // Pulsing Magnetar Super-Nova core
      ctx.fillStyle = lerpHexColor('#c084fc', '#ffffff', chargeLevel);
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.24 + chargeLevel * 0.08), 0, Math.PI * 2);
      ctx.fill();
    } else {
      // T0 BASE EMP: 3 rotating coil arcs + dashed charge ring + Faraday core
      for (let i = 0; i < 3; i++) {
        const a = spinPhase + (i / 3) * Math.PI * 2;
        ctx.strokeStyle = trimB;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.68, a - 0.36, a + 0.36);
        ctx.stroke();
      }
      ctx.strokeStyle = lerpHexColor(trimA, '#ffffff', chargeLevel * 0.75);
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.44 + chargeLevel * 0.16), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      drawSoftGlow(ctx, 0, 0, r * 0.7, '#a855f7', 0.25 + chargeLevel * 0.42);
      ctx.fillStyle = hullPlate;
      ctx.strokeStyle = trimA;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f3e8ff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle T4-T5 Apex high-LOD ambient core/conduit pulse + barrel heat radial glow (cached sprite — zero shadowBlur!)
  if (perk >= 4 && highDetail) {
    drawSoftGlow(ctx, 0, 0, u * 0.52, apexCore, (perk === 5 ? 0.24 : 0.16) * apexPulse);
  }
  // Gradual muzzle-tip-to-receiver thermal/energy glow along firing barrels (cached strip — zero shadowBlur!)
  drawGradualBarrelTipGlow(
    ctx,
    towerId,
    archetype,
    pathId,
    perk,
    muzzles,
    barrelHeat,
    state.barrelHeats,
    kick,
    highDetail
  );

  ctx.restore(); // release circular hitbox clip
}

function drawProceduralTurretOverlay(
  ctx: CanvasRenderingContext2D,
  state: TurretRenderState,
  isCarbonOps: boolean
): void {
  const { maxRadius: u, trackRanks, isSelected, isHovered, canvasTheme: pal } = state;

  if (isCarbonOps) {
    ctx.save();
    ctx.rotate(state.angle);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.58)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, u - 1.3, -0.52, 0.52);
    ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(u * 0.18, 0, 1.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ecfeff';
    ctx.beginPath();
    ctx.arc(u * 0.18, 0, 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (trackRanks.coreStat >= 4 && state.alpha >= 0.95) {
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.arc(0, 0, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isSelected || isHovered) {
    ctx.save();
    ctx.strokeStyle = isSelected ? pal.selectionRing : pal.secondary;
    ctx.lineWidth = isSelected ? 2.1 : 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(10, u - 0.65), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// =============================================================================
// 2.5D THEME-MATCHED TRAPS, BARRICADES & PLACEMENT PADS
// =============================================================================

export function renderEmptyTrapPad25D(
  ctx: CanvasRenderingContext2D,
  opts: {
    isSnapped: boolean;
    isRejected: boolean;
    pulse: number;
    colourSet: ColourSetPalette;
    canvasTheme: CanvasThemePalette & ResolvedCanvasThemeTokens;
  }
): void {
  const { isSnapped, isRejected, pulse, colourSet: cs, canvasTheme: pal } = opts;
  ctx.save();

  ctx.fillStyle = cs.shadow;
  ctx.beginPath();
  ctx.roundRect(-20 + LIGHT_SHADOW_DX * 0.8, -14 + LIGHT_SHADOW_DY * 0.8, 40, 28, 5);
  ctx.fill();

  ctx.globalAlpha = isRejected || isSnapped ? 0.98 : 0.84 + pulse * 0.12;
  ctx.fillStyle = isRejected ? pal.rangeInvalidFill : pal.padHousing;
  ctx.strokeStyle = isRejected
    ? pal.rangeInvalidStroke
    : isSnapped
      ? pal.selectionRing
      : pal.padStroke;
  ctx.lineWidth = isRejected || isSnapped ? 2.4 : 1.65;
  ctx.beginPath();
  ctx.roundRect(-20, -14, 40, 28, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pal.padRecess;
  ctx.beginPath();
  ctx.roundRect(-16, -10, 32, 20, 3.5);
  ctx.fill();

  ctx.strokeStyle = cs.baseLight;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-19, 10);
  ctx.lineTo(-19, -12.5);
  ctx.lineTo(17, -12.5);
  ctx.stroke();

  ctx.strokeStyle = isRejected ? pal.rangeInvalidStroke : pal.padStroke;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-15, -6.5); ctx.lineTo(-15, -9.5); ctx.lineTo(-11.5, -9.5);
  ctx.moveTo(11.5, -9.5); ctx.lineTo(15, -9.5); ctx.lineTo(15, -6.5);
  ctx.moveTo(-15, 6.5); ctx.lineTo(-15, 9.5); ctx.lineTo(-11.5, 9.5);
  ctx.moveTo(11.5, 9.5); ctx.lineTo(15, 9.5); ctx.lineTo(15, 6.5);
  ctx.stroke();

  ctx.fillStyle = isRejected ? pal.rangeInvalidStroke : pal.uiText;
  ctx.font = '900 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BP', 0, 0.5);

  ctx.restore();
}

export function renderLaneSpikeStrip25D(
  ctx: CanvasRenderingContext2D,
  edge: { ax: number; ay: number; bx: number; by: number; length: number; ux: number; uy: number; nx: number; ny: number },
  tier: number,
  triggerPhase: number,
  colourSet: ColourSetPalette,
  pal: CanvasThemePalette & ResolvedCanvasThemeTokens
): void {
  const len = Math.max(16, edge.length);
  const halfW = 14.5;
  const angle = Math.atan2(edge.uy, edge.ux);
  const extend = Math.max(0.25, Math.min(1, triggerPhase));

  ctx.save();
  ctx.translate(edge.ax, edge.ay);
  ctx.rotate(angle);

  ctx.fillStyle = colourSet.shadow;
  ctx.fillRect(4 + LIGHT_SHADOW_DX * 0.6, -halfW + LIGHT_SHADOW_DY * 0.6, Math.max(8, len - 8), halfW * 2);

  drawBeveledBox(
    ctx,
    4,
    -halfW,
    Math.max(8, len - 8),
    halfW * 2,
    3,
    colourSet.trapHousing,
    colourSet.metalEdge,
    colourSet.baseLight,
    1.3
  );

  const accentRail = tier >= 4 ? '#fbbf24' : '#f97316';
  ctx.fillStyle = accentRail;
  ctx.fillRect(6, -halfW + 1.4, Math.max(4, len - 12), 1.8);
  ctx.fillRect(6, halfW - 3.2, Math.max(4, len - 12), 1.8);

  const step = 16;
  const steps = Math.max(2, Math.floor(len / step));
  const rowOffsets = [-7.2, 0, 7.2];
  for (let s = 1; s < steps; s++) {
    const px = (s / steps) * len;
    if (px < 10 || px > len - 10) continue;

    ctx.fillStyle = pal.trapRecess;
    ctx.fillRect(px - 2.3, -10.2, 4.6, 20.4);

    const spikeH = 2.0 + extend * (tier >= 3 ? 4.4 : 3.6);
    for (const ry of rowOffsets) {
      ctx.fillStyle = colourSet.metal;
      ctx.beginPath();
      ctx.moveTo(px - 1.6, ry + 1.6);
      ctx.lineTo(px + spikeH * 0.75, ry - spikeH * 0.45);
      ctx.lineTo(px + 1.6, ry + 1.6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = tier >= 4 ? '#fef08a' : colourSet.trapBlade;
      ctx.beginPath();
      ctx.moveTo(px - 1.5, ry + 1.2);
      ctx.lineTo(px + spikeH * 0.75, ry - spikeH * 0.45);
      ctx.lineTo(px, ry + 0.3);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

export function renderLaneSlimeStrip25D(
  ctx: CanvasRenderingContext2D,
  edge: { ax: number; ay: number; bx: number; by: number; length: number; ux: number; uy: number },
  tier: number,
  time: number,
  colourSet: ColourSetPalette,
  pal: CanvasThemePalette & ResolvedCanvasThemeTokens
): void {
  const len = Math.max(16, edge.length);
  const halfW = 14.5;
  const angle = Math.atan2(edge.uy, edge.ux);
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.8);

  ctx.save();
  ctx.translate(edge.ax, edge.ay);
  ctx.rotate(angle);

  drawBeveledBox(
    ctx,
    4,
    -halfW,
    Math.max(8, len - 8),
    halfW * 2,
    3.5,
    colourSet.trapHousing,
    colourSet.metalEdge,
    colourSet.baseLight,
    1.25
  );

  ctx.fillStyle = pal.trapRecess;
  ctx.fillRect(7, -halfW + 2.8, Math.max(4, len - 14), (halfW - 2.8) * 2);

  ctx.fillStyle =
    tier >= 4
      ? `rgba(132, 204, 22, ${(0.58 + pulse * 0.14).toFixed(3)})`
      : `rgba(101, 163, 13, ${(0.5 + pulse * 0.12).toFixed(3)})`;
  ctx.beginPath();
  ctx.roundRect(7, -halfW + 2.8, Math.max(4, len - 14), (halfW - 2.8) * 2, 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(236, 252, 203, 0.58)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([9, 13]);
  ctx.lineDashOffset = -time * 18;
  ctx.beginPath();
  ctx.moveTo(10, -3.5);
  ctx.lineTo(Math.max(12, len - 10), -3.5);
  ctx.moveTo(10, 3.8);
  ctx.lineTo(Math.max(12, len - 10), 3.8);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

function drawProceduralTrap25D(
  ctx: CanvasRenderingContext2D,
  state: TrapRenderState
): void {
  const {
    branch,
    tier,
    isBlueprint,
    wouldSealAll,
    hasLure,
    hasMountedTower,
    spotlightAngle,
    triggerPhase,
    highlighted,
    lod,
    time,
    colourSet: cs,
    canvasTheme: pal,
  } = state;

  if (isBlueprint && !branch) {
    renderEmptyTrapPad25D(ctx, {
      isSnapped: highlighted,
      isRejected: wouldSealAll,
      pulse: 0.5 + 0.5 * Math.sin(time * 4.5),
      colourSet: cs,
      canvasTheme: pal,
    });
    return;
  }

  ctx.save();

  if (branch === 'turret_platform') {
    ctx.fillStyle = cs.shadow;
    ctx.beginPath();
    ctx.roundRect(-24 + LIGHT_SHADOW_DX * 1.3, -22 + LIGHT_SHADOW_DY * 1.3, 48, 44, 7);
    ctx.fill();

    drawBeveledBox(
      ctx,
      -24,
      -22,
      48,
      44,
      7,
      cs.plate,
      highlighted ? pal.selectionRing : cs.metalEdge,
      cs.baseLight,
      highlighted ? 2.5 : 1.8
    );

    if (lod === 'high') {
      for (const [cx, cy] of [
        [-19, -17],
        [19, -17],
        [-19, 17],
        [19, 17],
      ]) {
        drawRivet(ctx, cx, cy, 1.8, cs);
      }
    }
    ctx.fillStyle = cs.baseDark;
    ctx.strokeStyle = tier >= 4 ? '#facc15' : '#38bdf8';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, 16.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!hasMountedTower) {
      ctx.fillStyle = pal.secondary;
      ctx.globalAlpha *= 0.55;
      ctx.fillRect(-5.5, -1.3, 11, 2.6);
      ctx.fillRect(-1.3, -5.5, 2.6, 11);
      ctx.globalAlpha /= 0.55;
    }
  } else if (branch === 'spotlight') {
    ctx.fillStyle = cs.shadow;
    ctx.beginPath();
    ctx.roundRect(-20 + LIGHT_SHADOW_DX, -14 + LIGHT_SHADOW_DY, 40, 28, 5);
    ctx.fill();

    drawBeveledBox(
      ctx,
      -20,
      -14,
      40,
      28,
      5,
      cs.trapHousing,
      highlighted ? pal.selectionRing : cs.metalEdge,
      cs.baseLight,
      highlighted ? 2.4 : 1.7
    );

    ctx.save();
    ctx.rotate(spotlightAngle);
    ctx.fillStyle = cs.baseDark;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.roundRect(-4, -5.6, 12, 11.2, 2.5);
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.moveTo(6, -5);
    ctx.lineTo(14.5, -7.6);
    ctx.lineTo(14.5, 7.6);
    ctx.lineTo(6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (branch === 'spike_strip') {
    if (hasLure) {
      const p = (time * 0.9) % 1;
      ctx.save();
      ctx.strokeStyle = pal.rangeStroke;
      ctx.globalAlpha = 0.52 * (1 - p);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18 + p * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = cs.shadow;
    ctx.beginPath();
    ctx.roundRect(-20 + LIGHT_SHADOW_DX * 0.8, -12 + LIGHT_SHADOW_DY * 0.8, 40, 24, 4);
    ctx.fill();

    drawBeveledBox(
      ctx,
      -20,
      -12,
      40,
      24,
      4,
      cs.trapHousing,
      highlighted ? pal.selectionRing : '#f97316',
      cs.baseLight,
      highlighted ? 2.4 : 1.8
    );

    ctx.fillStyle = pal.trapRecess;
    ctx.fillRect(-15.5, -7.2, 31, 14.4);
    const lift = 3.5 + Math.max(0.25, triggerPhase) * 3.2;
    for (let sx = -12; sx <= 12; sx += 6) {
      ctx.fillStyle = cs.metal;
      ctx.beginPath();
      ctx.moveTo(sx - 2.4, 5.4);
      ctx.lineTo(sx, 5.4 - lift * 1.6);
      ctx.lineTo(sx + 2.4, 5.4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = tier >= 4 ? '#fef08a' : cs.trapBlade;
      ctx.beginPath();
      ctx.moveTo(sx - 2.2, 5.2);
      ctx.lineTo(sx, 5.4 - lift * 1.6);
      ctx.lineTo(sx, 5.2);
      ctx.closePath();
      ctx.fill();
    }
  } else if (branch === 'slime_strip') {
    if (hasLure) {
      const p = (time * 0.9) % 1;
      ctx.save();
      ctx.strokeStyle = pal.waterHighlightStroke;
      ctx.globalAlpha = 0.52 * (1 - p);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18 + p * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = cs.shadow;
    ctx.beginPath();
    ctx.roundRect(-20 + LIGHT_SHADOW_DX * 0.8, -12 + LIGHT_SHADOW_DY * 0.8, 40, 24, 4);
    ctx.fill();

    drawBeveledBox(
      ctx,
      -20,
      -12,
      40,
      24,
      4,
      cs.trapHousing,
      highlighted ? pal.selectionRing : '#84cc16',
      cs.baseLight,
      highlighted ? 2.4 : 1.8
    );

    ctx.fillStyle = pal.trapRecess;
    ctx.beginPath();
    ctx.roundRect(-15.5, -7.5, 31, 15, 3);
    ctx.fill();

    const bubble = Math.sin(time * 4.2) * 0.7;
    ctx.fillStyle = tier >= 4 ? '#bef264' : '#84cc16';
    ctx.beginPath();
    ctx.arc(-7.5, 0, 4.8 + bubble * 0.4, 0, Math.PI * 2);
    ctx.arc(1.5, -1, 4.0 - bubble * 0.3, 0, Math.PI * 2);
    ctx.arc(8.5, 1, 5.2 + bubble * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = cs.shadow;
    ctx.beginPath();
    ctx.roundRect(-20 + LIGHT_SHADOW_DX * 1.2, -14 + LIGHT_SHADOW_DY * 1.2, 40, 28, 5);
    ctx.fill();

    drawBeveledBox(
      ctx,
      -20,
      -14,
      40,
      28,
      5,
      cs.trapHousing,
      highlighted ? pal.selectionRing : '#eab308',
      cs.baseLight,
      highlighted ? 2.6 : 1.9
    );

    ctx.fillStyle = pal.trapRecess;
    ctx.fillRect(-16, -7.5, 32, 15);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-16, -7.5, 32, 15);
    ctx.clip();
    ctx.fillStyle = '#eab308';
    for (let sx = -24; sx <= 20; sx += 10) {
      ctx.beginPath();
      ctx.moveTo(sx, -8);
      ctx.lineTo(sx + 5, -8);
      ctx.lineTo(sx + 11, 8);
      ctx.lineTo(sx + 6, 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    drawBeveledBox(ctx, -17, -2.4, 34, 4.8, 1.5, '#ef4444', cs.metalEdge, '#fecaca', 0.9);
  }

  if (branch && tier > 0) {
    const pipColor =
      branch === 'spike_strip'
        ? '#f97316'
        : branch === 'slime_strip'
          ? '#84cc16'
          : branch === 'turret_platform'
            ? '#38bdf8'
            : '#facc15';
    for (let p = 0; p < tier; p++) {
      ctx.fillStyle = cs.metalEdge;
      ctx.beginPath();
      ctx.arc(-9 + p * 6, 17, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pipColor;
      ctx.beginPath();
      ctx.arc(-9 + p * 6, 17, 1.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

// =============================================================================
// PLUGGABLE TURRET SPRITE PACK REGISTRY (PROCEDURAL + PATH-AWARE ATLAS ADAPTER)
// =============================================================================

const STANDARD_TURRET_SPRITE_PACK: TurretSpritePack = {
  id: 'default',
  label: 'Standard Issue 2.5D',
  version: '1.1.0',
  renderType: 'procedural',
  getUpgradeVisuals: computeDefaultUpgradeVisuals,
  buildStaticBaseStamp: (ctx, state) =>
    buildProceduralStaticBaseStamp(ctx, state, false),
  drawDynamicTurret: (ctx, state) =>
    drawProceduralDynamicTurret(ctx, state, false),
  drawTurretOverlay: (ctx, state) =>
    drawProceduralTurretOverlay(ctx, state, false),
  drawTrap: drawProceduralTrap25D,
};

const CARBON_OPS_TURRET_SPRITE_PACK: TurretSpritePack = {
  id: 'carbon-ops',
  label: 'Stealth Carbon 2.5D',
  version: '1.1.0',
  renderType: 'procedural',
  getUpgradeVisuals: computeDefaultUpgradeVisuals,
  buildStaticBaseStamp: (ctx, state) =>
    buildProceduralStaticBaseStamp(ctx, state, true),
  drawDynamicTurret: (ctx, state) =>
    drawProceduralDynamicTurret(ctx, state, true),
  drawTurretOverlay: (ctx, state) =>
    drawProceduralTurretOverlay(ctx, state, true),
  drawTrap: drawProceduralTrap25D,
};

const turretSpritePackRegistry = new Map<string, TurretSpritePack>([
  [STANDARD_TURRET_SPRITE_PACK.id, STANDARD_TURRET_SPRITE_PACK],
  [CARBON_OPS_TURRET_SPRITE_PACK.id, CARBON_OPS_TURRET_SPRITE_PACK],
]);

export function registerTurretSpritePack(pack: TurretSpritePack): void {
  if (!pack || typeof pack.id !== 'string' || !pack.id.trim()) return;
  turretSpritePackRegistry.set(pack.id, pack);
  markTurretSpritePackIdRegistered(pack.id);
  clearTowerStampCache();
}

export function getRegisteredTurretSpritePack(id: unknown): TurretSpritePack {
  if (typeof id === 'string' && turretSpritePackRegistry.has(id)) {
    return turretSpritePackRegistry.get(id)!;
  }
  return STANDARD_TURRET_SPRITE_PACK;
}

export function listRegisteredTurretSpritePacks(): TurretSpritePack[] {
  return Array.from(turretSpritePackRegistry.values());
}

/**
 * Convenience adapter for registering a PNG/WebP sprite-atlas `TurretSpritePack`
 * (`renderType: 'atlas'`). Supports dual-path frame keys (`${towerId}_${pathId}_t${pathTier}`,
 * `${towerId}_t${pathTier}`, `${towerId}:head:${inRunTier}`, `${towerId}`) and falls back
 * cleanly to `STANDARD_TURRET_SPRITE_PACK` procedural rendering when a frame is omitted.
 */
export function createAtlasTurretSpritePack(config: {
  id: string;
  label: string;
  version?: string;
  atlasMeta: NonNullable<TurretSpritePack['atlasMeta']>;
}): TurretSpritePack {
  return {
    id: config.id,
    label: config.label,
    version: config.version ?? '1.0.0',
    renderType: 'atlas',
    atlasMeta: config.atlasMeta,
    getUpgradeVisuals: computeDefaultUpgradeVisuals,
    buildStaticBaseStamp: (ctx, state) => {
      const img = config.atlasMeta.image;
      const frames = config.atlasMeta.frames;
      const tier = state.pathTier ?? state.inRunTier;
      const pId = state.pathId ?? 'none';
      const frame =
        frames?.[`${state.towerId}_${pId}_t${tier}:base`] ??
        frames?.[`${state.towerId}_t${tier}:base`] ??
        frames?.[`${state.towerId}:base:${pId}:${tier}`] ??
        frames?.[`${state.towerId}:base:${tier}`] ??
        frames?.[`${state.towerId}:base`];
      if (img && frame && typeof ctx.drawImage === 'function') {
        const r = state.maxRadius;
        ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h, -r, -r, r * 2, r * 2);
        return;
      }
      STANDARD_TURRET_SPRITE_PACK.buildStaticBaseStamp(ctx, state);
    },
    drawDynamicTurret: (ctx, state) => {
      const img = config.atlasMeta.image;
      const frames = config.atlasMeta.frames;
      const tier = state.pathTier;
      const pId = state.pathId;
      const frame =
        frames?.[`${state.towerId}_${pId}_t${tier}`] ??
        frames?.[`${state.towerId}_t${tier}`] ??
        frames?.[`${state.towerId}:head:${pId}:${tier}`] ??
        frames?.[`${state.towerId}:head:${tier}`] ??
        frames?.[`${state.towerId}:head`] ??
        frames?.[state.towerId];
      if (img && frame && typeof ctx.drawImage === 'function') {
        const r = state.maxRadius;
        const kick = -state.recoil * Math.min(2.6, r * 0.14);
        ctx.save();
        ctx.rotate(state.angle);
        ctx.drawImage(
          img,
          frame.x,
          frame.y,
          frame.w,
          frame.h,
          -r + kick,
          -r,
          r * 2,
          r * 2
        );
        ctx.restore();
        return;
      }
      STANDARD_TURRET_SPRITE_PACK.drawDynamicTurret(ctx, state);
    },
    drawTurretOverlay: STANDARD_TURRET_SPRITE_PACK.drawTurretOverlay,
    drawTrap: STANDARD_TURRET_SPRITE_PACK.drawTrap,
  };
}

// =============================================================================
// UNIFIED ENTRYPOINT: renderTowerSilhouette / renderTowerBody
// =============================================================================

export interface RenderTowerBodyOptions {
  x: number;
  y: number;
  towerId: string;
  trackRanks?: Partial<TowerTrackRanks> | null;
  pathId?: TowerActivePathId;
  perkRank?: number;
  totalUpgrades?: number;
  angle: number;
  recoil?: number;
  spinPhase?: number;
  chargeLevel?: number;
  barrelHeat?: number;
  barrelHeats?: readonly number[];
  muzzleFlash?: number;
  firing?: boolean;
  masteryLevel?: number;
  lod?: TurretLodTier;
  dprBucket?: number;
  dt?: number;
  visualTime: number;
  isSelected?: boolean;
  isHovered?: boolean;
  alpha?: number;
  /** When previewing an upgrade inside the Upgrade Sheet, highlights newly added parts. */
  previewHighlightTrack?: TowerTrackId | null;
  /** Show subtle hitbox clamp ring (used inside the Upgrade Sheet mini-canvas preview). */
  showHitboxRing?: boolean;
  /** Optional Turret Sprite Pack ID ('default' | 'carbon-ops' | custom registered ID). */
  spritePackId?: TurretSpritePackId | string;
  /** Optional ColourSet ID ('theme-adaptive' | 'hazard-amber' | 'arctic-spec' | 'crimson-siege'). */
  colourSetId?: ColourSetId | string;
  /** Optional EffectSet / EffectPack ID. */
  effectPackId?: EffectPackId | string;
  /** Optional explicit ThemeId (defaults to live document.documentElement.dataset.theme). */
  themeId?: ThemeId | string;
}

export function renderTowerSilhouette(
  ctx: CanvasRenderingContext2D,
  opts: RenderTowerBodyOptions
): void {
  const def = TOWER_BY_ID[opts.towerId];
  if (!def) return;

  const maxR = getMaxFootprintRadius(opts.towerId);
  const rawPerk =
    opts.perkRank !== undefined
      ? opts.perkRank
      : opts.trackRanks?.uniquePerk ?? 0;
  const perk = Math.max(0, Math.min(5, Math.floor(Number.isFinite(rawPerk) ? rawPerk : 0))) as TurretInRunTier;
  const requestedPath: TowerActivePathId =
    perk <= 0
      ? 'none'
      : opts.pathId && opts.pathId !== 'none'
        ? opts.pathId
        : opts.trackRanks?.perkPath === 'B'
          ? 'B'
          : 'A';

  const normRanks = normalizeTrackRanks({
    damage: opts.trackRanks?.damage ?? 1,
    fireRate: opts.trackRanks?.fireRate ?? 1,
    coreStat: opts.trackRanks?.coreStat ?? 1,
    uniquePerk: perk,
    perkPath: perk <= 0 ? null : requestedPath === 'B' ? 'B' : 'A',
  });
  const activePathId: TowerActivePathId =
    perk <= 0 ? 'none' : normRanks.perkPath === 'B' ? 'B' : 'A';
  const barrelCount = getTowerActiveBarrelCount(def, activePathId, perk);
  const deliveryMode = resolveTowerDeliveryMode(def, activePathId, perk);

  const resolvedThemeId =
    opts.themeId ??
    (typeof document !== 'undefined'
      ? document.documentElement?.dataset?.theme
      : undefined) ??
    DEFAULT_THEME_ID;
  const theme = getThemePalette(resolvedThemeId);
  const canvasTheme = resolveLiveCanvasThemePalette(theme.id);
  const colourSetId = opts.colourSetId ?? 'theme-adaptive';
  const colourSet = resolveColourSetPalette(
    colourSetId,
    theme.id,
    def.accentColor,
    def.secondaryColor
  );
  const effectSet = getEffectSet(opts.effectPackId);
  const pack = getRegisteredTurretSpritePack(opts.spritePackId);

  const alpha = opts.alpha ?? 1.0;
  const recoil = Math.max(0, Math.min(1, opts.recoil ?? 0));
  const t = opts.visualTime;
  const defaultIdleSpin =
    def.archetype === 'ripper'
      ? t * 6.5
      : def.archetype === 'cryo'
        ? t * 1.25
        : def.archetype === 'radar'
          ? t * 1.8
          : def.archetype === 'gunboat'
            ? t * 2.4
            : def.archetype === 'tesla' || def.archetype === 'emp'
              ? t * 1.5
              : def.archetype === 'thumper' && activePathId === 'B'
                ? t * 2.6
                : 0;
  const spinPhase = opts.spinPhase ?? defaultIdleSpin;
  const chargeLevel = Math.max(0, Math.min(1, opts.chargeLevel ?? 0.65));
  const barrelHeat = Math.max(0, Math.min(1, opts.barrelHeat ?? 0));
  const muzzleFlash = Math.max(0, Math.min(1, opts.muzzleFlash ?? 0));
  const masteryLevel = Math.max(0, Math.floor(opts.masteryLevel ?? 0));
  const lod: TurretLodTier = opts.lod ?? 'high';
  const dprBucket = opts.dprBucket ?? 2;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(opts.x, opts.y);

  if (opts.showHitboxRing) {
    ctx.save();
    ctx.strokeStyle = canvasTheme.footprintRing;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, maxR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  if (def.archetype === 'barricade') {
    pack.drawTrap(ctx, {
      branch: null,
      tier: perk,
      isBlueprint: true,
      wouldSealAll: false,
      hasLure: false,
      hasMountedTower: false,
      spotlightAngle: 0,
      triggerPhase: 0.5,
      highlighted: Boolean(opts.isSelected || opts.isHovered),
      lod,
      time: t,
      colourSet,
      canvasTheme,
    });
    ctx.restore();
    return;
  }

  const renderState: TurretRenderState = {
    towerId: opts.towerId,
    archetype: def.archetype,
    maxRadius: maxR,
    angle: opts.angle,
    recoil,
    spinPhase,
    chargeLevel,
    barrelHeat,
    barrelHeats: opts.barrelHeats,
    muzzleFlash,
    firing: Boolean(opts.firing || recoil > 0.25),
    inRunTier: perk,
    pathId: activePathId,
    pathTier: perk,
    barrelCount,
    deliveryMode,
    trackRanks: normRanks,
    masteryLevel,
    lod,
    isSelected: Boolean(opts.isSelected),
    isHovered: Boolean(opts.isHovered),
    alpha,
    time: t,
    dt: opts.dt ?? 0.016,
    colourSet,
    effectSet,
    canvasTheme,
  };

  // Layer 1: Offscreen-cached static 2.5D baseplate + directional contact shadow
  const stamp = getOrBakeStaticBaseStamp(pack, {
    towerId: opts.towerId,
    archetype: def.archetype,
    maxRadius: maxR,
    inRunTier: perk,
    pathId: activePathId,
    pathTier: perk,
    deliveryMode,
    masteryLevel,
    colourSetId: String(colourSetId),
    themeId: theme.id,
    dprBucket,
    colourSet,
    canvasTheme,
  });
  if (stamp && typeof ctx.drawImage === 'function') {
    const span = stamp.halfWorldSpan;
    ctx.drawImage(stamp.canvas, -span, -span, span * 2, span * 2);
  } else {
    pack.buildStaticBaseStamp(ctx, renderState);
  }

  // Layer 2: Dynamic articulated rotating turret head, recoiling barrels & barrel heat glow
  pack.drawDynamicTurret(ctx, renderState);

  // Layer 3: Pack overlay + high-contrast theme-aware selection/hover reticle
  pack.drawTurretOverlay?.(ctx, renderState);

  // Optional Upgrade Sheet preview highlight pulse ring (supports pathA, pathB, uniquePerk & stat tracks)
  const previewTrack = opts.previewHighlightTrack ?? null;
  if (previewTrack) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
    const isSpecPreview =
      previewTrack === 'pathA' ||
      previewTrack === 'pathB' ||
      previewTrack === 'uniquePerk';
    const highlightColor =
      previewTrack === 'pathB'
        ? `rgba(168, 85, 247, ${0.44 + pulse * 0.48})`
        : previewTrack === 'pathA' || previewTrack === 'uniquePerk'
          ? `rgba(251, 191, 36, ${0.44 + pulse * 0.48})`
          : previewTrack === 'damage'
            ? `rgba(251, 113, 133, ${0.38 + pulse * 0.42})`
            : previewTrack === 'fireRate'
              ? `rgba(52, 211, 153, ${0.38 + pulse * 0.42})`
              : `rgba(56, 189, 248, ${0.38 + pulse * 0.42})`;
    ctx.strokeStyle = highlightColor;
    ctx.lineWidth = isSpecPreview ? 2.2 : 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, maxR - 1.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

export const renderTowerBody = renderTowerSilhouette;
