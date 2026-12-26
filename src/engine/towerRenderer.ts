import { getTowerSkinPalette } from '../config/cosmetics';
import { TOWER_BY_ID } from '../config/towers';
import {
  TowerArchetype,
  TowerTrackId,
  TowerTrackRanks,
  TurretSpritePackId,
} from '../config/types';
import { normalizeTrackRanks } from './towerTracks';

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
  return MAX_TOWER_FOOTPRINT_RADIUS[towerId] ?? TOWER_BY_ID[towerId]?.footprintRadius ?? 18;
}

/**
 * Shared forward muzzle-tip distance (in world units from turret center along aim angle)
 * so projectile spawn points, Pyro flame cones, and muzzle flashes stay locked onto every
 * rendered barrel tip across all turrets. Returns 0 for omni-directional / non-barrel towers.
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

/**
 * Returns the maximum radial extent (in world units from tower center) of any drawn
 * geometry for the given archetype & evolution tier. Strictly <= maxFootprintRadius
 * across all archetypes, all 4 perk tiers (0..3), and maxed stat tiers.
 */
export function getTowerVisualBoundsRadius(
  archetype: TowerArchetype,
  perkRank: number,
  maxStatRank = 1
): number {
  const perk = Math.max(0, Math.min(3, Math.floor(perkRank)));
  const highStat = maxStatRank >= 4 ? 0.02 : 0;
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

  // All normalized silhouette coordinates stay strictly within [0.82..0.95] * maxR
  const ratioByPerk =
    archetype === 'railgun' || archetype === 'marksman'
      ? [0.88, 0.91, 0.93, 0.95][perk]
      : archetype === 'gunboat' || archetype === 'torpedo_barge'
        ? [0.86, 0.89, 0.92, 0.94][perk]
        : archetype === 'mortar' || archetype === 'thumper'
          ? [0.84, 0.88, 0.91, 0.94][perk]
          : archetype === 'cryo' || archetype === 'tesla' || archetype === 'radar' || archetype === 'emp'
            ? [0.82, 0.87, 0.91, 0.94][perk]
            : [0.84, 0.88, 0.91, 0.94][perk];

  return Math.min(maxR - 0.5, Number((maxR * Math.min(0.96, ratioByPerk + highStat)).toFixed(2)));
}

export interface RenderTowerBodyOptions {
  x: number;
  y: number;
  towerId: string;
  trackRanks?: Partial<TowerTrackRanks> | null;
  perkRank?: number;
  totalUpgrades?: number;
  angle: number;
  recoil?: number;
  visualTime: number;
  isSelected?: boolean;
  isHovered?: boolean;
  alpha?: number;
  /** When previewing an upgrade inside the Upgrade Sheet, highlights newly added parts. */
  previewHighlightTrack?: TowerTrackId | null;
  /** Show subtle hitbox clamp ring (used inside the Upgrade Sheet mini-canvas preview). */
  showHitboxRing?: boolean;
  /** Optional Turret Sprite Pack ID ('default' | 'carbon-ops'). */
  spritePackId?: TurretSpritePackId;
}

/**
 * Shared Canvas 2D turret renderer used identically by the 60 FPS main battleground
 * AND the live mini-canvas preview inside the paused Upgrade & Info Sheet.
 *
 * Every coordinate is parameterized by `maxR = getMaxFootprintRadius(towerId)` and
 * hard-clipped inside the tower's placement circle so silhouettes remain chunky and
 * readable on small mobile screens without ever clipping into adjacent towers.
 */
export function renderTowerSilhouette(
  ctx: CanvasRenderingContext2D,
  opts: RenderTowerBodyOptions
): void {
  const def = TOWER_BY_ID[opts.towerId];
  if (!def) return;

  const maxR = getMaxFootprintRadius(opts.towerId);
  const normRanks = opts.trackRanks
    ? normalizeTrackRanks(opts.trackRanks)
    : {
        damage: 1,
        fireRate: 1,
        coreStat: 1,
        uniquePerk: Math.max(0, Math.min(3, opts.perkRank ?? 0)),
      };
  const perk =
    opts.perkRank !== undefined
      ? Math.max(0, Math.min(3, Math.floor(opts.perkRank)))
      : normRanks.uniquePerk;
  const highDmg = normRanks.damage >= 4;
  const highRate = normRanks.fireRate >= 4;
  const highCore = normRanks.coreStat >= 4;
  const totalUpgrades =
    opts.totalUpgrades ??
    normRanks.damage - 1 + (normRanks.fireRate - 1) + (normRanks.coreStat - 1) + perk;

  const alpha = opts.alpha ?? 1.0;
  const recoil = opts.recoil ?? 0;
  const isSelected = Boolean(opts.isSelected);
  const isHovered = Boolean(opts.isHovered);
  const previewTrack = opts.previewHighlightTrack ?? null;
  const t = opts.visualTime;
  const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
  const skin = getTowerSkinPalette(
    opts.spritePackId,
    def.accentColor,
    isSelected,
    isHovered,
    perk
  );

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(opts.x, opts.y);

  // Optional hitbox reference circle (mini-canvas preview clarity)
  if (opts.showHitboxRing) {
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, maxR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Base turret pad strictly sized inside maxFootprintRadius
  const baseR = Math.max(10, maxR - 0.8);

  if (def.archetype === 'barricade') {
    const bw = maxR * 1.92;
    const bh = maxR * 1.38;
    ctx.save();
    ctx.globalAlpha = alpha * (isSelected ? 0.96 : 0.88);

    // Translucent blueprint fill
    ctx.fillStyle = skin.barricadeStroke;
    ctx.globalAlpha = alpha * 0.16;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 4);
    ctx.fill();

    // Dashed wireframe outline
    ctx.globalAlpha = alpha * (isSelected ? 1 : 0.92);
    ctx.strokeStyle = skin.barricadeStroke;
    ctx.lineWidth = isSelected ? 2.4 : 1.9;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 4);
    ctx.stroke();
    ctx.setLineDash([]);

    // Inner blueprint crosshair ticks
    ctx.globalAlpha = alpha * 0.45;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-bw * 0.34, 0);
    ctx.lineTo(bw * 0.34, 0);
    ctx.moveTo(0, -bh * 0.36);
    ctx.lineTo(0, bh * 0.36);
    ctx.stroke();

    // Corner blueprint brackets
    ctx.globalAlpha = alpha * 0.95;
    ctx.lineWidth = 1.6;
    const ix = bw * 0.46;
    const iy = bh * 0.46;
    const leg = 4.2;
    ctx.beginPath();
    ctx.moveTo(-ix, -iy + leg); ctx.lineTo(-ix, -iy); ctx.lineTo(-ix + leg, -iy);
    ctx.moveTo(ix - leg, -iy); ctx.lineTo(ix, -iy); ctx.lineTo(ix, -iy + leg);
    ctx.moveTo(-ix, iy - leg); ctx.lineTo(-ix, iy); ctx.lineTo(-ix + leg, iy);
    ctx.moveTo(ix - leg, iy); ctx.lineTo(ix, iy); ctx.lineTo(ix, iy - leg);
    ctx.stroke();

    // Crisp BP ghost label centered inside the wireframe
    ctx.fillStyle = skin.barricadeStroke;
    ctx.font = '900 8.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BP', 0, 0.5);
    ctx.restore();

    ctx.restore();
    return;
  }

  ctx.fillStyle = def.archetype === 'gunboat' ? skin.gunboatBaseFill : skin.baseFill;
  ctx.strokeStyle = skin.trimStroke;
  ctx.lineWidth = isSelected ? 2.2 : perk >= 2 ? 2.0 : 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, baseR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Carbon-weave texture hatch lines clipped inside base pad for Stealth Carbon pack
  if (skin.weaveLine) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, baseR - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = skin.weaveLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = -baseR * 1.6; gx <= baseR * 1.6; gx += 4.5) {
      ctx.moveTo(gx - baseR, -baseR);
      ctx.lineTo(gx + baseR, baseR);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Inner armored ring for upgraded towers (inward density evolution)
  if ((perk >= 1 || opts.spritePackId === 'carbon-ops') && alpha >= 0.95) {
    ctx.strokeStyle =
      opts.spritePackId === 'carbon-ops'
        ? perk >= 3
          ? 'rgba(56, 189, 248, 0.72)'
          : 'rgba(167, 139, 250, 0.5)'
        : perk >= 3
          ? 'rgba(251, 191, 36, 0.65)'
          : perk >= 2
            ? 'rgba(245, 158, 11, 0.42)'
            : 'rgba(148, 163, 184, 0.36)';
    ctx.lineWidth = perk >= 3 ? 1.5 : 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(6, baseR - 2.8), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Hard circular clip strictly inside maxFootprintRadius so rotating barrels/fins NEVER overflow hitbox
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, maxR - 0.35, 0, Math.PI * 2);
  ctx.clip();

  // Unrotated subtle bottom rim upgrade pips (stays readable regardless of turret aim)
  if (alpha >= 0.95 && (perk > 0 || totalUpgrades > 0)) {
    const pipCount = Math.min(
      3,
      Math.max(perk, totalUpgrades >= 6 ? 2 : totalUpgrades >= 2 ? 1 : 0)
    );
    for (let i = 0; i < pipCount; i++) {
      const px = (i - (pipCount - 1) * 0.5) * 4.8;
      ctx.fillStyle =
        i < perk
          ? opts.spritePackId === 'carbon-ops'
            ? '#22d3ee'
            : '#fbbf24'
          : def.secondaryColor;
      ctx.beginPath();
      ctx.arc(px, baseR - 2.9, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.rotate(opts.angle);
  const kick = -recoil * Math.min(2.6, maxR * 0.14);

  // Stealth Carbon pack: subtle twin angular shoulder ticks on rotated hull
  if (skin.sensorPip) {
    ctx.save();
    ctx.strokeStyle = skin.sensorPip;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-maxR * 0.45, -maxR * 0.64);
    ctx.lineTo(-maxR * 0.18, -maxR * 0.72);
    ctx.moveTo(-maxR * 0.45, maxR * 0.64);
    ctx.lineTo(-maxR * 0.18, maxR * 0.72);
    ctx.stroke();
    ctx.restore();
  }

  // =========================================================================
  // 1. VULCAN (kinetic, maxR = 16)
  // Perk 0: Single rotary barrel
  // Perk 1: Reinforced dual-feed housing + twin barrels
  // Perk 2: Heavy quad-barrel shroud + twin ammo drums
  // Perk 3: Quad-barrel shroud w/ glowing cooling vents + reinforced drums
  // =========================================================================
  if (def.archetype === 'kinetic') {
    const u = maxR; // 16
    if (perk === 0) {
      // Single rotary barrel (strictly within x <= 0.90*u = 14.4)
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(2 + kick, -2.5, u * 0.76, 5);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(3 + kick, -1.1, u * 0.7, 2.2);
      // Muzzle collar
      ctx.fillStyle = highDmg ? '#fbbf24' : '#475569';
      ctx.fillRect(u * 0.72 + kick, -3.1, 2.6, 6.2);
      // Compact turret breech
      ctx.fillStyle = def.accentColor;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-u * 0.44, -u * 0.44, u * 0.88, u * 0.88, 3);
      ctx.fill();
      ctx.stroke();
      // Single side ammo box
      ctx.fillStyle = '#64748b';
      ctx.fillRect(-u * 0.36, u * 0.36, u * 0.46, 3.2);
    } else if (perk === 1) {
      // Reinforced dual-feed housing + twin heavy barrels
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(2 + kick, -5.0, u * 0.78, 3.4);
      ctx.fillRect(2 + kick, 1.6, u * 0.78, 3.4);
      // Barrel clamp collar
      ctx.fillStyle = '#475569';
      ctx.fillRect(u * 0.46 + kick, -5.8, 3.2, 11.6);
      // Dual side ammo feed chutes
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-u * 0.46, -u * 0.66, u * 0.54, 3.6);
      ctx.fillRect(-u * 0.46, u * 0.66 - 3.6, u * 0.54, 3.6);
      // Reinforced rectangular turret body
      ctx.fillStyle = def.accentColor;
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(-u * 0.52, -u * 0.46, u * 0.96, u * 0.92, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.fillRect(-u * 0.3, -2.5, u * 0.46, 5);
    } else {
      // Perk 2 & 3: Heavy quad-barrel shroud with cooling vents & dual ammo drums
      const shroudLen = u * 0.82;
      // 4 protruding rotary barrels inside clamp (max x = 0.94*u = 15.0)
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(2 + kick, -6.2, shroudLen, 2.2);
      ctx.fillRect(2 + kick, -2.7, shroudLen + 1.0, 2.1);
      ctx.fillRect(2 + kick, 0.6, shroudLen + 1.0, 2.1);
      ctx.fillRect(2 + kick, 4.0, shroudLen, 2.2);

      // Chunky armored barrel shroud
      ctx.fillStyle = perk >= 3 ? '#334155' : '#475569';
      ctx.strokeStyle = perk >= 3 ? '#fbbf24' : '#94a3b8';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(u * 0.14 + kick, -6.6, u * 0.62, 13.2, 2);
      ctx.fill();
      ctx.stroke();

      // Cooling vent slots along the heavy shroud
      ctx.fillStyle = perk >= 3 ? `rgba(251, 146, 60, ${0.65 + pulse * 0.35})` : '#0f172a';
      for (let v = 0; v < 3; v++) {
        const vx = u * 0.24 + v * 2.7 + kick;
        ctx.fillRect(vx, -4.4, 1.5, 3.0);
        ctx.fillRect(vx, 1.4, 1.5, 3.0);
      }

      // Twin chunky side ammo drums
      ctx.fillStyle = perk >= 3 ? '#b45309' : '#64748b';
      ctx.strokeStyle = perk >= 3 ? '#fde68a' : '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-u * 0.56, -u * 0.72, u * 0.56, 4.4, 2);
      ctx.roundRect(-u * 0.56, u * 0.72 - 4.4, u * 0.56, 4.4, 2);
      ctx.fill();
      ctx.stroke();

      // Heavy armored turret carapace
      ctx.fillStyle = perk >= 3 ? '#f59e0b' : def.accentColor;
      ctx.strokeStyle = perk >= 3 ? '#fef3c7' : '#1e293b';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-u * 0.58, -u * 0.48, u * 0.92, u * 0.96, 3);
      ctx.fill();
      ctx.stroke();

      // Top armored hatch / brass core plate
      ctx.fillStyle = perk >= 3 ? '#78350f' : '#1e293b';
      ctx.fillRect(-u * 0.38, -3.5, u * 0.44, 7);
      if (perk >= 3) {
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(-u * 0.24, -1.8, u * 0.2, 3.6);
      }
    }

    if (highRate) {
      ctx.fillStyle = '#34d399';
      ctx.fillRect(-u * 0.52, -1.3, 2.2, 2.6);
    }

  // =========================================================================
  // 2. PYRO (flamethrower, maxR = 18)
  // Perk 0: Single nozzle + rear canister
  // Perk 1: Twin side fuel tanks + hazard stripes
  // Perk 2: Reinforced twin/triple pressurized tanks + wide nozzle
  // Perk 3: Pressurized quad-tank backpack + glowing pilot flame collar
  // =========================================================================
  } else if (def.archetype === 'flamethrower') {
    const u = maxR; // 18
    if (perk === 0) {
      // Single nozzle
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(2 + kick, -3.2, u * 0.74, 6.4);
      ctx.fillStyle = '#431407';
      ctx.fillRect(u * 0.68 + kick, -2.2, 2.4, 4.4);
      // Single rear fuel cylinder
      ctx.fillStyle = '#ea580c';
      ctx.strokeStyle = '#fdba74';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(-u * 0.62, -4.5, 6.5, 9, 3);
      ctx.fill();
      ctx.stroke();
      // Main chassis
      ctx.fillStyle = '#c2410c';
      ctx.fillRect(-u * 0.28, -5.2, 10, 10.4);
      ctx.fillStyle = '#fed7aa';
      ctx.fillRect(-u * 0.14, -2.6, 5.5, 5.2);
    } else if (perk === 1) {
      // Wide nozzle + side igniter vents
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(2 + kick, -4.2, u * 0.78, 8.4);
      ctx.fillStyle = '#fdba74';
      ctx.fillRect(u * 0.36 + kick, -6.2, 5.5, 2.2);
      ctx.fillRect(u * 0.36 + kick, 4.0, 5.5, 2.2);

      // Twin side pressurized fuel tanks
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(-3.2, -7.2, 4.8, 0, Math.PI * 2);
      ctx.arc(-3.2, 7.2, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Chassis with yellow/black hazard stripes
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-7.5, -5.6, 13.5, 11.2);
      ctx.fillStyle = '#facc15';
      for (let s = 0; s < 3; s++) {
        ctx.fillRect(-6.2 + s * 4.2, -5.2, 2.1, 2.2);
        ctx.fillRect(-6.2 + s * 4.2, 3.0, 2.1, 2.2);
      }
      ctx.fillStyle = '#fed7aa';
      ctx.fillRect(-4, -2.6, 7.5, 5.2);
    } else {
      // Perk 2 & 3: Heavy thermal projector + pressurized quad-tank backpack + glowing pilot collar
      // Heavy wide shroud nozzle
      ctx.fillStyle = perk >= 3 ? '#f59e0b' : '#fb923c';
      ctx.fillRect(2 + kick, -5.2, u * 0.74, 10.4);
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(5 + kick, -3.4, u * 0.56, 6.8);

      // Glowing pilot flame collar at the muzzle (Perk 3 pulses hot gold/white)
      if (perk >= 3) {
        ctx.fillStyle = `rgba(253, 224, 71, ${0.72 + pulse * 0.28})`;
        ctx.beginPath();
        ctx.roundRect(u * 0.56 + kick, -6.8, 4.6, 13.6, 2);
        ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(u * 0.83 + kick, 0, 2.4 + pulse * 0.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(u * 0.58 + kick, -5.8, 3.2, 11.6);
      }

      // Pressurized quad-tank backpack (4 chunky cylinders inside rear arc)
      const tankColor = perk >= 3 ? '#b91c1c' : '#dc2626';
      const tankRim = perk >= 3 ? '#fde047' : '#fca5a5';
      const tanks =
        perk >= 3
          ? [
              [-9.8, -5.2],
              [-9.8, 5.2],
              [-4.2, -8.2],
              [-4.2, 8.2],
            ]
          : [
              [-8.5, -5.5],
              [-8.5, 5.5],
              [-3.2, -7.8],
              [-3.2, 7.8],
            ];
      ctx.fillStyle = tankColor;
      ctx.strokeStyle = tankRim;
      ctx.lineWidth = 1.1;
      for (const [tx, ty] of tanks) {
        ctx.beginPath();
        ctx.arc(tx, ty, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Armored central manifold with hazard stripes
      ctx.fillStyle = '#1f2937';
      ctx.strokeStyle = perk >= 3 ? '#fbbf24' : '#fb923c';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-6.5, -5.8, 12.5, 11.6, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-5.0, -4.6, 2.2, 9.2);
      ctx.fillRect(-0.8, -4.6, 2.2, 9.2);
      ctx.fillStyle = perk >= 3 ? '#fef08a' : '#fed7aa';
      ctx.beginPath();
      ctx.arc(1.5, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

  // =========================================================================
  // 3. CRYO (cryo, maxR = 16)
  // Perk 0: Basic hexagonal frost emitter
  // Perk 1: Rotating cryo-fin ring
  // Perk 2: Dual frost rings + crystalline spokes
  // Perk 3: Multi-ring frost core with crystalline pulse glow
  // =========================================================================
  } else if (def.archetype === 'cryo') {
    const u = maxR; // 16
    if (perk === 0) {
      // Basic hexagonal emitter
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const r = u * 0.56;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (perk === 1) {
      // Rotating 6-fin cryo ring
      const spin = t * 1.1;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, u * 0.68, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#0ea5e9';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.1;
      for (let k = 0; k < 6; k++) {
        const a = spin + (k / 6) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(u * 0.42, -2.2);
        ctx.lineTo(u * 0.85, 0);
        ctx.lineTo(u * 0.42, 2.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Perk 2 & 3: Multi-ring frost core with counter-rotating crystal fins & crystalline pulse glow
      const spinOuter = t * (perk >= 3 ? 1.35 : 1.05);
      const spinInner = -t * 1.85;

      // Crystalline pulse halo inside clamp
      if (perk >= 3) {
        ctx.fillStyle = `rgba(56, 189, 248, ${0.14 + pulse * 0.2})`;
        ctx.beginPath();
        ctx.arc(0, 0, u * (0.84 + pulse * 0.06), 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer crystal ring with 8 radial frost blades
      const finCount = perk >= 3 ? 8 : 6;
      ctx.strokeStyle = perk >= 3 ? '#7dd3fc' : '#38bdf8';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(0, 0, u * 0.74, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = perk >= 3 ? '#38bdf8' : '#0284c7';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.0;
      for (let k = 0; k < finCount; k++) {
        const a = spinOuter + (k / finCount) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(u * 0.5, -2.1);
        ctx.lineTo(u * 0.91, 0);
        ctx.lineTo(u * 0.5, 2.1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Inner counter-rotating cryo prism ring
      ctx.fillStyle = '#0c4a6e';
      ctx.strokeStyle = perk >= 3 ? '#fef08a' : '#bae6fd';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = spinInner + (k / 4) * Math.PI * 2;
        const r = u * 0.46;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Radiant frost core
      ctx.fillStyle = perk >= 3 ? '#fef9c3' : '#e0f2fe';
      ctx.beginPath();
      ctx.arc(0, 0, 3.6 + (perk >= 3 ? pulse * 0.8 : 0), 0, Math.PI * 2);
      ctx.fill();
    }

  // =========================================================================
  // 4. RAILGUN (railgun, maxR = 20)
  // Perk 0: Slim rail + compact breech
  // Perk 1: Extended magnetic coil ribs along barrel
  // Perk 2: Reinforced dual rails + side heat-sink wings
  // Perk 3: Glowing reinforced dual-rail accelerator + pulsing capacitor core
  // =========================================================================
  } else if (def.archetype === 'railgun') {
    const u = maxR; // 20 (all x strictly in [-17.5 .. +18.6])
    if (perk === 0) {
      // Slim rail inside clamp (ends at x = 16.5 <= 20)
      ctx.fillStyle = '#c7d2fe';
      ctx.fillRect(0 + kick, -3.0, u * 0.82, 1.8);
      ctx.fillRect(0 + kick, 1.2, u * 0.82, 1.8);
      ctx.fillStyle = '#6366f1';
      ctx.fillRect(0 + kick, -1.1, u * 0.72, 2.2);
      // Compact breech
      ctx.fillStyle = '#312e81';
      ctx.strokeStyle = '#818cf8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-u * 0.54, -5.8, u * 0.68, 11.6, 2.5);
      ctx.fill();
      ctx.stroke();
    } else if (perk === 1) {
      // Extended magnetic coil ribs along rail (ends at x = 17.8 <= 20)
      const railLen = u * 0.88;
      ctx.fillStyle = '#c7d2fe';
      ctx.fillRect(0 + kick, -4.0, railLen, 2.2);
      ctx.fillRect(0 + kick, 1.8, railLen, 2.2);
      ctx.fillStyle = '#6366f1';
      ctx.fillRect(0 + kick, -1.6, railLen - 2, 3.2);

      // 3 chunky transverse magnetic coil ribs
      ctx.fillStyle = '#a5b4fc';
      for (let c = 0; c < 3; c++) {
        ctx.fillRect(3.2 + c * 4.4 + kick, -5.6, 2.1, 11.2);
      }

      // Widened breech housing
      ctx.fillStyle = '#312e81';
      ctx.strokeStyle = '#a5b4fc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-u * 0.64, -6.8, u * 0.78, 13.6, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#818cf8';
      ctx.fillRect(-u * 0.44, -2.4, 5.5, 4.8);
    } else {
      // Perk 2 & 3: Heavy reinforced dual-rail accelerator + pulsing capacitor core
      const railLen = u * 0.91; // reaches ~18.2 <= 20
      // Side armored capacitor wings
      ctx.fillStyle = perk >= 3 ? '#4338ca' : '#3730a3';
      ctx.strokeStyle = perk >= 3 ? '#fbbf24' : '#a5b4fc';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-u * 0.56, -u * 0.64, u * 0.62, 4.2, 2);
      ctx.roundRect(-u * 0.56, u * 0.64 - 4.2, u * 0.62, 4.2, 2);
      ctx.fill();
      ctx.stroke();

      // Reinforced outer dual rails
      ctx.fillStyle = '#e0e7ff';
      ctx.fillRect(-1 + kick, -5.6, railLen, 2.7);
      ctx.fillRect(-1 + kick, 2.9, railLen, 2.7);

      // Magnetic accelerator ribs bridging rails
      ctx.fillStyle = perk >= 3 ? '#fbbf24' : '#818cf8';
      for (let c = 0; c < 4; c++) {
        ctx.fillRect(2.2 + c * 3.8 + kick, -6.2, 1.8, 12.4);
      }

      // Glowing electromagnetic plasma channel between rails
      ctx.fillStyle =
        perk >= 3
          ? `rgba(251, 191, 36, ${0.7 + pulse * 0.3})`
          : `rgba(129, 140, 248, ${0.65 + pulse * 0.3})`;
      ctx.fillRect(0 + kick, -2.2, railLen - 1, 4.4);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(1 + kick, -0.9, railLen - 2.5, 1.8);

      // Heavy armored breech housing
      ctx.fillStyle = '#1e1b4b';
      ctx.strokeStyle = perk >= 3 ? '#fbbf24' : '#a5b4fc';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-u * 0.72, -7.2, u * 0.78, 14.4, 3);
      ctx.fill();
      ctx.stroke();

      // Pulsing rear capacitor core
      ctx.fillStyle =
        perk >= 3
          ? `rgba(253, 224, 71, ${0.65 + pulse * 0.35})`
          : `rgba(129, 140, 248, ${0.6 + pulse * 0.35})`;
      ctx.beginPath();
      ctx.arc(-u * 0.36, 0, perk >= 3 ? 3.8 + pulse * 0.6 : 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(-u * 0.36, 0, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

  // =========================================================================
  // 5. MORTAR (mortar, maxR = 26)
  // Perk 0: Single tube on circular pit
  // Perk 1: Braced heavy breech + sandbag/plate collar
  // Perk 2: Reinforced twin-tube battery
  // Perk 3: Reinforced twin-tube battery + 4 stabilizer jacks + laser rangefinder
  // =========================================================================
  } else if (def.archetype === 'mortar') {
    const u = maxR; // 26
    // Stabilizer jacks (Perk 3 — 4 chunky radial outrigger jacks strictly inside u * 0.92)
    if (perk >= 3) {
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.2;
      const jackAngles = [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.75, -Math.PI * 0.25];
      for (const ja of jackAngles) {
        ctx.save();
        ctx.rotate(ja);
        ctx.fillRect(u * 0.45, -2.4, u * 0.42, 4.8);
        ctx.beginPath();
        ctx.roundRect(u * 0.76, -3.6, 3.8, 7.2, 1.2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Sandbag / armor plate collar around rear arc (Perk 1+)
    if (perk >= 1) {
      ctx.fillStyle = perk >= 3 ? '#78716c' : '#57534e';
      ctx.strokeStyle = perk >= 3 ? '#d6d3d1' : '#a8a29e';
      ctx.lineWidth = 1.1;
      for (let b = -2; b <= 2; b++) {
        const ba = Math.PI + b * 0.42;
        const bx = Math.cos(ba) * (u * 0.68);
        const by = Math.sin(ba) * (u * 0.68);
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(ba + Math.PI * 0.5);
        ctx.beginPath();
        ctx.roundRect(-4.6, -2.6, 9.2, 5.2, 2.2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Circular armored pit base
    ctx.fillStyle = '#14532d';
    ctx.strokeStyle = perk >= 3 ? '#fbbf24' : '#4ade80';
    ctx.lineWidth = perk >= 2 ? 2.1 : 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, u * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (perk === 0) {
      // Single mortar tube
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(0 + kick, -5.2, u * 0.72, 10.4);
      ctx.fillStyle = '#052e16';
      ctx.beginPath();
      ctx.arc(u * 0.64 + kick, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (perk === 1) {
      // Braced heavy breech + banded heavy tube
      ctx.fillStyle = '#166534';
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-u * 0.36, -8.5, 11, 17, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#22c55e';
      ctx.fillRect(0 + kick, -6.2, u * 0.76, 12.4);
      // Heavy reinforcement collar band
      ctx.fillStyle = '#334155';
      ctx.fillRect(u * 0.28 + kick, -7.2, 4.2, 14.4);
      ctx.fillStyle = '#052e16';
      ctx.beginPath();
      ctx.arc(u * 0.68 + kick, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Perk 2 & 3: Reinforced twin-tube siege battery
      ctx.fillStyle = '#166534';
      ctx.strokeStyle = perk >= 3 ? '#fbbf24' : '#86efac';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-u * 0.42, -9.8, 12, 19.6, 3);
      ctx.fill();
      ctx.stroke();

      // Twin heavy mortar tubes inside clamp (max x = 0.80 * 26 = 20.8 <= 26)
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(0 + kick, -8.4, u * 0.78, 6.8);
      ctx.fillRect(0 + kick, 1.6, u * 0.78, 6.8);
      // Twin recoil collar yoke
      ctx.fillStyle = '#334155';
      ctx.fillRect(u * 0.32 + kick, -9.2, 4.0, 18.4);
      // Twin dark bores
      ctx.fillStyle = '#052e16';
      ctx.beginPath();
      ctx.arc(u * 0.71 + kick, -5.0, 2.9, 0, Math.PI * 2);
      ctx.arc(u * 0.71 + kick, 5.0, 2.9, 0, Math.PI * 2);
      ctx.fill();

      if (perk >= 3) {
        // Pinpoint gold-trimmed laser rangefinder housing
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-u * 0.32, -4.2, 7.2, 8.4);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(-u * 0.08, 0, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

  // =========================================================================
  // 6. GUNBOAT (gunboat, maxR = 22)
  // Perk 0: Basic hull turret
  // Perk 1: Armored superstructure + spinning radar mast
  // Perk 2: Heavy cruiser prow + twin main cannon + radar mast
  // Perk 3: Secondary aft deck turret + reinforced chevron prow plating + radar mast
  // =========================================================================
  } else if (def.archetype === 'gunboat') {
    const u = maxR; // 22 (hull strictly inside [-18.5 .. +19.5])
    // Hull silhouette
    ctx.fillStyle = perk >= 2 ? '#155e75' : '#0e7490';
    ctx.strokeStyle = perk >= 3 ? '#fbbf24' : '#67e8f9';
    ctx.lineWidth = perk >= 2 ? 1.8 : 1.4;
    ctx.beginPath();
    ctx.moveTo(u * 0.86, 0);
    ctx.lineTo(u * 0.28, -u * 0.48);
    ctx.lineTo(-u * 0.66, -u * 0.44);
    ctx.lineTo(-u * 0.78, 0);
    ctx.lineTo(-u * 0.66, u * 0.44);
    ctx.lineTo(u * 0.28, u * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Reinforced chevron prow plating (Perk 2 & 3)
    if (perk >= 2) {
      ctx.fillStyle = perk >= 3 ? '#fbbf24' : '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(u * 0.88, 0);
      ctx.lineTo(u * 0.44, -u * 0.36);
      ctx.lineTo(u * 0.32, -u * 0.28);
      ctx.lineTo(u * 0.64, 0);
      ctx.lineTo(u * 0.32, u * 0.28);
      ctx.lineTo(u * 0.44, u * 0.36);
      ctx.closePath();
      ctx.fill();
    }

    // Main forward cannon barrels (clamped <= 0.90*u = 19.8)
    ctx.fillStyle = '#cffafe';
    if (perk === 0) {
      ctx.fillRect(2 + kick, -3.8, u * 0.64, 2.6);
      ctx.fillRect(2 + kick, 1.2, u * 0.64, 2.6);
    } else if (perk === 1) {
      ctx.fillRect(2 + kick, -4.4, u * 0.68, 3.0);
      ctx.fillRect(2 + kick, 1.4, u * 0.68, 3.0);
    } else {
      // Heavy triple/broadside naval battery
      ctx.fillRect(1 + kick, -5.6, u * 0.72, 2.4);
      ctx.fillRect(2 + kick, -1.3, u * 0.76, 2.6);
      ctx.fillRect(1 + kick, 3.2, u * 0.72, 2.4);
    }

    // Armored superstructure bridge (Perk 1+)
    if (perk >= 1) {
      ctx.fillStyle = '#0c4a6e';
      ctx.strokeStyle = perk >= 3 ? '#fde68a' : '#7dd3fc';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-u * 0.38, -u * 0.32, u * 0.52, u * 0.64, 2.5);
      ctx.fill();
      ctx.stroke();
    }

    // Main gun cupola
    ctx.fillStyle = perk >= 1 ? '#22d3ee' : '#06b6d4';
    ctx.beginPath();
    ctx.arc(u * 0.06, 0, perk >= 2 ? 5.6 : 5.0, 0, Math.PI * 2);
    ctx.fill();

    // Spinning radar mast atop superstructure (Perk 1+)
    if (perk >= 1) {
      ctx.save();
      ctx.translate(-u * 0.14, 0);
      ctx.rotate(t * 2.6);
      ctx.strokeStyle = perk >= 3 ? '#fde047' : '#e0f2fe';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-4.6, 0);
      ctx.lineTo(4.6, 0);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Secondary aft deck turret (Perk 3)
    if (perk >= 3) {
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(-u * 0.72, -2.8, 6.2, 1.8);
      ctx.fillRect(-u * 0.72, 1.0, 6.2, 1.8);
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(-u * 0.46, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (def.archetype === 'tesla') {
    const r = maxR * 0.88;
    // Heavy steel octagonal base
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = isSelected ? '#f8fafc' : isHovered ? '#60a5fa' : '#2563eb';
    ctx.lineWidth = isSelected ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Copper / electric induction rings (evolve with perk)
    ctx.strokeStyle = perk >= 3 ? '#e0f2fe' : '#60a5fa';
    ctx.lineWidth = perk >= 2 ? 2.2 : 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    if (perk >= 1) {
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Side capacitor nodes (Perk 1+)
    if (perk >= 1) {
      const capCount = perk >= 3 ? 4 : 2;
      for (let i = 0; i < capCount; i++) {
        const a = (i / capCount) * Math.PI * 2 + (perk >= 3 ? Math.PI / 4 : 0);
        ctx.fillStyle = perk >= 2 ? '#fef08a' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.76, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Glowing plasma orb core
    ctx.fillStyle = highDmg ? '#e0f2fe' : '#93c5fd';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.archetype === 'acid') {
    const r = maxR * 0.88;
    const kick = recoil * 2.2;

    // Base chassis
    ctx.fillStyle = '#1a2e05';
    ctx.strokeStyle = isSelected ? '#f8fafc' : isHovered ? '#a3e635' : '#84cc16';
    ctx.lineWidth = isSelected ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Twin pressurized bio-vats on rear flanks
    ctx.fillStyle = '#4d7c0f';
    ctx.strokeStyle = '#bef264';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(-r * 0.32, -r * 0.44, r * 0.3, 0, Math.PI * 2);
    ctx.arc(-r * 0.32, r * 0.44, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Wide caustic nozzle
    ctx.fillStyle = perk >= 2 ? '#a3e635' : '#84cc16';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(0 - kick, -4.5, r * 0.94, 9, 2.5);
    ctx.fill();
    ctx.stroke();

    if (perk >= 1) {
      ctx.fillStyle = '#ecfccb';
      ctx.fillRect(r * 0.56 - kick, -6, 3.2, 12);
    }
    // Glowing top dome
    ctx.fillStyle = perk >= 3 ? '#d9f99d' : '#a3e635';
    ctx.beginPath();
    ctx.arc(-1, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.archetype === 'radar') {
    const r = maxR * 0.88;
    // Octagonal relay pad
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = isSelected ? '#f8fafc' : isHovered ? '#5eead4' : '#14b8a6';
    ctx.lineWidth = isSelected ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Concentric range rings
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating dish array (inherits outer ctx.rotate(opts.angle))
    ctx.strokeStyle = perk >= 3 ? '#fbbf24' : '#99f6e4';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-r * 0.14, 0, r * 0.52, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    if (perk >= 2) {
      ctx.strokeStyle = '#5eead4';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(r * 0.14, 0, r * 0.4, Math.PI * 0.62, Math.PI * 1.38);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ccfbf1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r * 0.68, 0);
    ctx.stroke();

    ctx.fillStyle = perk >= 1 ? '#5eead4' : '#14b8a6';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.archetype === 'flak') {
    const r = maxR * 0.9;
    const kick = recoil * 2.8;

    // Heavy gunshield chassis
    ctx.fillStyle = '#3f0c1b';
    ctx.strokeStyle = isSelected ? '#f8fafc' : isHovered ? '#fb7185' : '#e11d48';
    ctx.lineWidth = isSelected ? 2.4 : 1.9;
    ctx.beginPath();
    ctx.roundRect(-r * 0.72, -r * 0.68, r * 1.24, r * 1.36, 5);
    ctx.fill();
    ctx.stroke();

    // Triple rapid-fire shredder barrels
    const barColor = perk >= 3 ? '#fef08a' : perk >= 1 ? '#fda4af' : '#e2e8f0';
    ctx.fillStyle = barColor;
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 0.9;
    ctx.fillRect(r * 0.1 - kick, -6.2, r * 0.84, 3.0);
    ctx.strokeRect(r * 0.1 - kick, -6.2, r * 0.84, 3.0);
    ctx.fillRect(r * 0.18 - kick, -1.5, r * 0.78, 3.0);
    ctx.strokeRect(r * 0.18 - kick, -1.5, r * 0.78, 3.0);
    ctx.fillRect(r * 0.1 - kick, 3.2, r * 0.84, 3.0);
    ctx.strokeRect(r * 0.1 - kick, 3.2, r * 0.84, 3.0);

    // Armored breach & spin-up indicator
    ctx.fillStyle = highRate || perk >= 2 ? '#fb7185' : '#be123c';
    ctx.beginPath();
    ctx.arc(-r * 0.14, 0, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = perk >= 3 ? '#fef08a' : '#fecdd3';
    ctx.beginPath();
    ctx.arc(-r * 0.14, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.archetype === 'marksman') {
    const r = maxR * 0.92;
    const kick = recoil * 3.0;
    // Compact sniper turret base
    ctx.fillStyle = '#422006';
    ctx.strokeStyle = isSelected ? '#f8fafc' : isHovered ? '#fde047' : '#eab308';
    ctx.lineWidth = isSelected ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.roundRect(-r * 0.62, -r * 0.56, r * 1.12, r * 1.12, 4);
    ctx.fill();
    ctx.stroke();
    // Long precision barrel
    ctx.fillStyle = perk >= 3 ? '#fef08a' : '#e2e8f0';
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 1.0;
    ctx.fillRect(r * 0.05 - kick, -2.1, r * 0.92, 4.2);
    ctx.strokeRect(r * 0.05 - kick, -2.1, r * 0.92, 4.2);
    // Scope housing
    ctx.fillStyle = perk >= 2 ? '#facc15' : '#ca8a04';
    ctx.beginPath();
    ctx.arc(-r * 0.08, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.archetype === 'helios') {
    const r = maxR * 0.9;
    // Solar mirror diamond chassis
    ctx.fillStyle = '#431407';
    ctx.strokeStyle = isSelected ? '#f8fafc' : isHovered ? '#fdba74' : '#fb923c';
    ctx.lineWidth = isSelected ? 2.4 : 1.9;
    ctx.beginPath();
    ctx.moveTo(r * 0.85, 0);
    ctx.lineTo(0, r * 0.78);
    ctx.lineTo(-r * 0.78, 0);
    ctx.lineTo(0, -r * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Focusing emitter lens
    ctx.fillStyle = perk >= 3 ? '#fef08a' : '#fb923c';
    ctx.fillRect(r * 0.08, -3.2, r * 0.72, 6.4);
    ctx.fillStyle = '#ffedd5';
    ctx.beginPath();
    ctx.arc(-r * 0.06, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.archetype === 'ripper') {
    const r = maxR * 0.88;
    const spin = t * 7.5;
    // Sawblade chassis
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = isSelected ? '#f8fafc' : isHovered ? '#f1f5f9' : '#94a3b8';
    ctx.lineWidth = isSelected ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Spinning toothed disc
    ctx.save();
    ctx.rotate(spin);
    ctx.fillStyle = perk >= 1 ? '#e2e8f0' : '#cbd5e1';
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(r * 0.25, -2.6);
      ctx.lineTo(r * 0.78, 0);
      ctx.lineTo(r * 0.25, 2.6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = perk >= 3 ? '#fbbf24' : '#475569';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.archetype === 'torpedo_barge') {
    const r = maxR * 0.92;
    const kick = recoil * 2.5;
    // Heavy steel naval barge hull
    ctx.fillStyle = '#082f49';
    ctx.strokeStyle = isSelected ? '#f8fafc' : isHovered ? '#7dd3fc' : '#0284c7';
    ctx.lineWidth = isSelected ? 2.4 : 1.9;
    ctx.beginPath();
    ctx.moveTo(r * 0.92, 0);
    ctx.lineTo(r * 0.35, r * 0.62);
    ctx.lineTo(-r * 0.82, r * 0.56);
    ctx.lineTo(-r * 0.92, 0);
    ctx.lineTo(-r * 0.82, -r * 0.56);
    ctx.lineTo(r * 0.35, -r * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Twin torpedo tubes
    ctx.fillStyle = perk >= 2 ? '#7dd3fc' : '#bae6fd';
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 0.9;
    ctx.fillRect(-r * 0.08 - kick, -r * 0.38, r * 0.85, 4.4);
    ctx.strokeRect(-r * 0.08 - kick, -r * 0.38, r * 0.85, 4.4);
    ctx.fillRect(-r * 0.08 - kick, r * 0.38 - 4.4, r * 0.85, 4.4);
    ctx.strokeRect(-r * 0.08 - kick, r * 0.38 - 4.4, r * 0.85, 4.4);
  } else if (def.archetype === 'thumper') {
    const r = maxR * 0.88;
    const slamScale = 1 - recoil * 0.14;
    // Heavy circular shock-pad
    ctx.fillStyle = '#451a03';
    ctx.strokeStyle = isSelected ? '#f8fafc' : isHovered ? '#fcd34d' : '#d97706';
    ctx.lineWidth = isSelected ? 2.4 : 1.9;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Seismic piston hammer
    ctx.fillStyle = perk >= 3 ? '#fef08a' : '#f59e0b';
    const hw = r * 0.85 * slamScale;
    ctx.fillRect(-hw * 0.5, -hw * 0.5, hw, hw);
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22 * slamScale, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.archetype === 'emp') {
    const r = maxR * 0.88;
    // Violet disruptor base
    ctx.fillStyle = '#2e1065';
    ctx.strokeStyle = isSelected ? '#f8fafc' : isHovered ? '#d8b4fe' : '#a855f7';
    ctx.lineWidth = isSelected ? 2.4 : 1.9;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Pulsing coil ring
    ctx.strokeStyle = perk >= 1 ? '#f3e8ff' : '#c084fc';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.5 + pulse * 0.12), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#e9d5ff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stealth Carbon turret pack overlay: dark carbon-tinted hull sheen & neon cyan optic pip
  if (opts.spritePackId === 'carbon-ops') {
    ctx.fillStyle = 'rgba(8, 14, 28, 0.24)';
    ctx.beginPath();
    ctx.arc(0, 0, maxR - 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(34, 211, 238, 0.52)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, maxR - 1.2, -0.55, 0.55);
    ctx.stroke();

    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(maxR * 0.2, 0, 1.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ecfeff';
    ctx.beginPath();
    ctx.arc(maxR * 0.2, 0, 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle high-stat-tier tactical optic pip (Track C >= 4)
  if (highCore && alpha >= 0.95) {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, 0, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ghost highlight overlay when previewing an upgrade inside the mini-canvas!
  if (previewTrack) {
    const highlightColor =
      previewTrack === 'uniquePerk'
        ? `rgba(251, 191, 36, ${0.42 + pulse * 0.48})`
        : previewTrack === 'damage'
          ? `rgba(251, 113, 133, ${0.38 + pulse * 0.42})`
          : previewTrack === 'fireRate'
            ? `rgba(52, 211, 153, ${0.38 + pulse * 0.42})`
            : `rgba(56, 189, 248, ${0.38 + pulse * 0.42})`;
    ctx.strokeStyle = highlightColor;
    ctx.lineWidth = previewTrack === 'uniquePerk' ? 2.2 : 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, maxR - 1.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore(); // release hard circular hitbox clip
  ctx.restore();
}
