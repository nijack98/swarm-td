import { HazardZoneKind } from '../config/types';
import { PATH_VISUAL_WIDTH } from './mapGeometry';
import {
  PROJ_ACID,
  PROJ_BULLET,
  PROJ_FLAK,
  PROJ_FLECHETTE,
  PROJ_HELIOS_BEAM,
  PROJ_ICE_LANCE,
  PROJ_MORTAR,
  PROJ_NAVAL_BULLET,
  PROJ_NULL_SPHERE,
  PROJ_PLASMA_ORB,
  PROJ_RAIL,
  PROJ_RIPPER,
  PROJ_SNIPER,
  PROJ_THERMOBARIC,
  PROJ_TORPEDO,
} from './pools';

/**
 * World-Space Proportionality Budgets (`v0.18.2-alpha`)
 * Anchored directly to road lane width (`L = 42u`) and tactical grid step (`T = 50u`)
 * so projectiles, spinning blades, mines, hazard puddles, and explosions stay legible
 * and never swallow lanes or enemy HP bars even under stacked upgrades/relics.
 */
export const LANE_VISUAL_WIDTH = PATH_VISUAL_WIDTH; // 42u
export const TACTICAL_TILE_SIZE = 50; // 50u

/** Hard cap on stacked multiplicative AoE radius modifiers (skills + relics + mastery). */
export const MAX_STACKED_AOE_RADIUS_MULT = 1.22;

/** Spinning saw/chakram ground zones capped at 1.00x lane width diameter (21u radius). */
export const MAX_SPINNING_BLADE_DIAMETER = LANE_VISUAL_WIDTH; // 42u
export const MAX_BLADE_ZONE_RADIUS = MAX_SPINNING_BLADE_DIAMETER * 0.5; // 21u

/** Flying saw/disc projectiles capped at 0.50x lane width diameter (10.5u radius). */
export const MAX_FLYING_BLADE_RADIUS = LANE_VISUAL_WIDTH * 0.25; // 10.5u

/** Contact/shrapnel mines capped at ~1.62x lane width diameter (34u radius). */
export const MAX_MINE_ZONE_RADIUS = 34;

/** Persistent ground hazard puddles/fields/domes capped at ~2.48x lane width diameter (52u radius). */
export const MAX_GROUND_HAZARD_ZONE_RADIUS = 52;

/** Non-pulse projectile impact blasts capped at ~3.05x lane width radius (128u). */
export const MAX_IMPACT_EXPLOSION_RADIUS = 128;

/** On-death bursts and periodic melee/beam novas capped at 58u radius. */
export const MAX_DEATH_NOVA_BURST_RADIUS = 58;

/** Lane-clamped gravity/vortex pull capture radius capped at 72u. */
export const MAX_LANE_PULL_RADIUS = 72;

export function clampStackedAoeMult(mult: number): number {
  if (!Number.isFinite(mult)) return 1;
  return Math.max(0.5, Math.min(MAX_STACKED_AOE_RADIUS_MULT, mult));
}

export function clampSpinningBladeVisualRadius(rawRadius: number): number {
  if (!Number.isFinite(rawRadius) || rawRadius <= 0) return 3;
  return Math.max(3, Math.min(MAX_FLYING_BLADE_RADIUS, rawRadius));
}

export function clampHazardZoneRadius(
  kind: HazardZoneKind,
  rawRadius: number,
  aoeMult = 1
): number {
  if (!Number.isFinite(rawRadius) || rawRadius <= 0) return 0;
  const scaled = rawRadius * clampStackedAoeMult(aoeMult);
  const cap =
    kind === 'grinder_chakram'
      ? MAX_BLADE_ZONE_RADIUS
      : kind === 'shore_mine' || kind === 'shrapnel_mine'
        ? MAX_MINE_ZONE_RADIUS
        : MAX_GROUND_HAZARD_ZONE_RADIUS;
  return Math.max(8, Math.min(cap, Math.round(scaled)));
}

export function clampImpactSplashRadius(rawRadius: number, aoeMult = 1): number {
  if (!Number.isFinite(rawRadius) || rawRadius <= 0) return 0;
  return Math.min(
    MAX_IMPACT_EXPLOSION_RADIUS,
    Number((rawRadius * clampStackedAoeMult(aoeMult)).toFixed(2))
  );
}

export function clampBurstNovaRadius(rawRadius: number, aoeMult = 1): number {
  if (!Number.isFinite(rawRadius) || rawRadius <= 0) return 0;
  return Math.min(
    MAX_DEATH_NOVA_BURST_RADIUS,
    Math.round(rawRadius * clampStackedAoeMult(aoeMult))
  );
}

export function clampLanePullRadius(rawRadius: number, aoeMult = 1): number {
  if (!Number.isFinite(rawRadius) || rawRadius <= 0) return 0;
  return Math.min(
    MAX_LANE_PULL_RADIUS,
    Math.round(rawRadius * clampStackedAoeMult(aoeMult))
  );
}

/**
 * Tightened Combat & Physical Collision Hitbox Ratios (`v0.11.1-alpha`).
 *
 * Every combat/collision hitbox is tightened to ~76–80% (within the 70–85% target band)
 * of the entity's visible sprite core so projectile hits, lane hazards, and turret
 * footprints match what players actually see on screen—while mobile touch-tap targets
 * stay generous (>= 48px screen-space diameter) so phone ergonomics never shrink.
 */

/** Zombies & Bosses: 78% of visible sprite radius. */
export const ENEMY_COMBAT_HITBOX_SCALE = 0.78;

/** Turrets: 80% of visible chassis footprint radius for live physical collision/packing. */
export const TOWER_COLLISION_HITBOX_SCALE = 0.8;

/** Barricades: 78% of visible barricade hull & Spike/Slime hazard strip width. */
export const BARRICADE_COLLISION_HITBOX_SCALE = 0.78;

/** Projectiles & Beams: 78% of visible tracer / glob / beam core radius. */
export const PROJECTILE_HITBOX_CORE_SCALE = 0.78;

/** Pickups / Field Drops: 78% of visible pickup core radius (touch magnet remains 48px+). */
export const PICKUP_HITBOX_CORE_SCALE = 0.78;

/** Minimum mobile touch-tap target radius in CSS pixels (24px radius = 48px touch diameter). */
export const MIN_MOBILE_TOUCH_TARGET_RADIUS_PX = 24;

export interface BarricadeVisualAndCoreBox {
  visualHalfW: number;
  visualHalfH: number;
  coreHalfW: number;
  coreHalfH: number;
}

export function getEnemyCombatHitboxRadius(visualSpriteRadius: number): number {
  return Math.max(2.2, visualSpriteRadius * ENEMY_COMBAT_HITBOX_SCALE);
}

export function getTowerCollisionHitboxRadius(visualFootprintRadius: number): number {
  return Math.max(8, Number((visualFootprintRadius * TOWER_COLLISION_HITBOX_SCALE).toFixed(2)));
}

export function getBarricadeHitboxBounds(
  branch: string | null | undefined
): BarricadeVisualAndCoreBox {
  const isPlatform = branch === 'turret_platform';
  const isStrip = branch === 'spike_strip' || branch === 'slime_strip';
  const visualHalfW = isPlatform ? 24 : 20;
  const visualHalfH = isPlatform ? 22 : isStrip ? 12 : 14;
  return {
    visualHalfW,
    visualHalfH,
    coreHalfW: Number((visualHalfW * BARRICADE_COLLISION_HITBOX_SCALE).toFixed(2)),
    coreHalfH: Number((visualHalfH * BARRICADE_COLLISION_HITBOX_SCALE).toFixed(2)),
  };
}

/**
 * Visible full-lane Spike/Slime strip half-width is ~15–17u (30–34u stroke);
 * tightened active hazard core half-width is 78% (~12.5u).
 */
export const LANE_HAZARD_VISUAL_HALF_WIDTH = 16;
export const LANE_HAZARD_CORE_HALF_WIDTH = Number(
  (LANE_HAZARD_VISUAL_HALF_WIDTH * BARRICADE_COLLISION_HITBOX_SCALE).toFixed(2)
); // 12.48u

export function getProjectileVisualRadius(kind: number): number {
  switch (kind) {
    case PROJ_BULLET:
      return 2.0;
    case PROJ_NAVAL_BULLET:
      return 2.4;
    case PROJ_FLAK:
      return 2.7;
    case PROJ_ACID:
      return 5.2;
    case PROJ_MORTAR:
      return 5.5;
    case PROJ_RAIL:
      return 3.0; // beam outer half-width
    case PROJ_SNIPER:
      return 2.1;
    case PROJ_HELIOS_BEAM:
      return 2.8;
    case PROJ_RIPPER:
      return 7.5; // 15.0u spinning saw diameter = 0.36x lane width (1-to-1 with drawn blade)
    case PROJ_TORPEDO:
      return 4.5;
    case PROJ_FLECHETTE:
      return 3.0;
    case PROJ_ICE_LANCE:
      return 3.6;
    case PROJ_THERMOBARIC:
      return 4.8;
    case PROJ_PLASMA_ORB:
      return 6.4; // 12.8u ball-lightning orb diameter = 0.30x lane width
    case PROJ_NULL_SPHERE:
      return 5.2; // 10.4u null sphere diameter = 0.25x lane width
    default:
      return 2.2;
  }
}

export function getProjectileCollisionRadius(kind: number): number {
  return Number((getProjectileVisualRadius(kind) * PROJECTILE_HITBOX_CORE_SCALE).toFixed(2));
}

export function getPickupCollisionHitboxRadius(visualPickupRadius = 10): number {
  return Number((visualPickupRadius * PICKUP_HITBOX_CORE_SCALE).toFixed(2));
}

/**
 * Generous interactive touch/click selection radius in world coordinates.
 * Guarantees at least a 48px screen-space diameter (`24px / zoom`) regardless of tightened
 * combat hitboxes, so mobile touch-tap ergonomics stay 100% generous.
 */
export function getInteractiveTapRadiusWorld(
  visualFootprintRadius: number,
  cameraZoom: number
): number {
  const safeZoom = Math.max(0.25, cameraZoom);
  const minTouchWorldR = MIN_MOBILE_TOUCH_TARGET_RADIUS_PX / safeZoom;
  return Math.max(visualFootprintRadius + 6, minTouchWorldR);
}
