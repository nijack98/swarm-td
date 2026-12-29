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
      return 4.0;
    case PROJ_TORPEDO:
      return 4.2;
    case PROJ_FLECHETTE:
      return 3.0;
    case PROJ_ICE_LANCE:
      return 3.6;
    case PROJ_THERMOBARIC:
      return 4.8;
    case PROJ_PLASMA_ORB:
      return 8.5;
    case PROJ_NULL_SPHERE:
      return 5.4;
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
