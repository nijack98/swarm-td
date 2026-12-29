import { TurretLodTier } from '../config/cosmetics';
import { HazardZoneKind, TowerActivePathId } from '../config/types';
import {
  LIGHT_SHADOW_DX,
  LIGHT_SHADOW_DY,
  TurretMuzzlePoint,
  drawSoftGlow,
  getTowerMuzzleWorldPositions,
} from './towerRenderer';

export interface HazardZoneRenderSnapshot {
  kind: HazardZoneKind;
  x: number;
  y: number;
  radius: number;
  remaining: number;
  duration: number;
  spinPhase?: number;
}

const SCRATCH_MUZZLE_POINTS: TurretMuzzlePoint[] = [];

function traceHexPath(
  ctx: CanvasRenderingContext2D,
  r: number,
  angleOffset = 0
): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + angleOffset;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Pure, zero-allocation, theme-aware & LOD-aware 2.5D ground VFX renderer for all 14
 * specialization `HazardZoneKind` values. Uses cached radial glow stamps and layered
 * fills/strokes (zero per-frame canvas blur filters).
 */
export function drawHazardZone(
  ctx: CanvasRenderingContext2D,
  zone: {
    kind: HazardZoneKind;
    x: number;
    y: number;
    radius: number;
    remaining: number;
    duration: number;
    spinPhase?: number;
  },
  time: number,
  isLightTheme = false,
  lod: TurretLodTier = 'high'
): void {
  const r = zone.radius;
  if (r <= 1 || zone.remaining <= 0) return;

  const dur = Math.max(0.1, zone.duration);
  const elapsed = Math.max(0, dur - zone.remaining);
  const popIn = Math.min(1, elapsed / 0.14);
  const fadeOut = Math.min(1, zone.remaining / 0.42);
  const env = Math.max(0, Math.min(1, popIn * fadeOut));
  if (env <= 0.01) return;

  const highDetail = lod === 'high';
  const spin = zone.spinPhase ?? time * 2.1;
  const pulse = 0.5 + 0.5 * Math.sin(time * 5.4 + zone.x * 0.03);
  const contrastBoost = isLightTheme ? 1.22 : 1.0;

  ctx.save();
  ctx.translate(zone.x, zone.y);
  ctx.globalAlpha *= env;

  switch (zone.kind) {
    // 1. NAPALM (Pyro Path A): Charred tar pool + glowing molten orange core + bubbling ember blisters
    case 'napalm': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(41, 24, 18, 0.52)'
        : 'rgba(24, 13, 10, 0.58)';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(249, 115, 22, ${(0.28 * contrastBoost + pulse * 0.12).toFixed(3)})`;
      ctx.strokeStyle = isLightTheme ? '#c2410c' : '#fb923c';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (highDetail) {
        drawSoftGlow(ctx, 0, 0, r * 0.78, '#f97316', 0.34);
      }

      // Inner molten tar core & 4 bubbling white-hot ember blisters
      ctx.fillStyle = 'rgba(251, 191, 36, 0.36)';
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.48 + pulse * 0.06), 0, Math.PI * 2);
      ctx.fill();

      const blisterCount = highDetail ? 5 : 3;
      for (let i = 0; i < blisterCount; i++) {
        const a = spin * 0.45 + i * 1.256;
        const dist = r * (0.28 + ((i * 0.19) % 0.42));
        const br = 2.0 + Math.sin(time * 7.2 + i * 1.7) * 1.05;
        ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#fb923c';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, Math.max(0.8, br), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    // 2. CAUSTIC MIST (Acid Path B): Multi-lobed billowing lime chemical cloud + dissolution ring
    case 'caustic_mist': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(101, 163, 13, 0.28)'
        : 'rgba(132, 204, 22, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      const puffCount = highDetail ? 5 : 3;
      for (let i = 0; i < puffCount; i++) {
        const a = spin * 0.38 + (i / puffCount) * Math.PI * 2;
        const px = Math.cos(a) * r * 0.34;
        const py = Math.sin(a) * r * 0.34;
        const pr = r * (0.5 + 0.06 * Math.sin(time * 3.6 + i * 1.4));
        ctx.fillStyle = isLightTheme
          ? 'rgba(132, 204, 22, 0.24)'
          : 'rgba(163, 230, 53, 0.19)';
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = isLightTheme ? '#4d7c0f' : '#bef264';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, spin * 0.2, spin * 0.2 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }

    // 3. BLIZZARD (Cryo Path B): Frost vortex ring + counter-rotating 6-blade wind spokes + ice hex
    case 'blizzard': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(14, 165, 233, 0.24)'
        : 'rgba(56, 189, 248, 0.19)';
      ctx.strokeStyle = isLightTheme ? '#0284c7' : '#7dd3fc';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Swirling frost wind vortex blades
      const spokes = highDetail ? 6 : 4;
      ctx.strokeStyle = isLightTheme ? '#0369a1' : '#e0f2fe';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < spokes; i++) {
        const a = spin * 1.35 + (i / spokes) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, a, a + 0.58);
        ctx.stroke();
      }

      // Inner crystalline ice hexagon
      traceHexPath(ctx, r * 0.42, -spin * 0.7);
      ctx.strokeStyle = isLightTheme ? '#0284c7' : '#bae6fd';
      ctx.lineWidth = 1.35;
      ctx.stroke();
      break;
    }

    // 4. ION WAKE (Railgun Path A): Electric cobalt-cyan plasma scar + crackling arc filaments
    case 'ion_wake': {
      if (highDetail) {
        drawSoftGlow(ctx, 0, 0, r * 0.92, '#38bdf8', 0.32);
      }
      ctx.fillStyle = isLightTheme
        ? 'rgba(59, 130, 246, 0.24)'
        : 'rgba(99, 102, 241, 0.22)';
      ctx.strokeStyle = isLightTheme ? '#2563eb' : '#818cf8';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crackling electric zig-zag filaments across plasma scar
      ctx.strokeStyle = isLightTheme ? '#0284c7' : '#e0f2fe';
      ctx.lineWidth = 1.45;
      const bolts = highDetail ? 3 : 2;
      for (let b = 0; b < bolts; b++) {
        const a = spin * 0.8 + (b / bolts) * Math.PI;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nx = -sa;
        const ny = ca;
        const jag = Math.sin(time * 19 + b * 2.3) * 4.2;
        ctx.beginPath();
        ctx.moveTo(-ca * r * 0.74, -sa * r * 0.74);
        ctx.lineTo(-ca * r * 0.24 + nx * jag, -sa * r * 0.24 + ny * jag);
        ctx.lineTo(ca * r * 0.24 - nx * jag, sa * r * 0.24 - ny * jag);
        ctx.lineTo(ca * r * 0.74, sa * r * 0.74);
        ctx.stroke();
      }
      break;
    }

    // 5. GRAVITY WELL (Railgun Path B): Inward-collapsing dark-violet singularity rings + event horizon
    case 'gravity_well': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(59, 7, 100, 0.36)'
        : 'rgba(30, 10, 60, 0.52)';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // 3 inward-pulling concentric implosion rings
      const waveCount = highDetail ? 3 : 2;
      for (let w = 0; w < waveCount; w++) {
        const frac = 1 - ((time * 1.45 + w / waveCount) % 1);
        const wr = Math.max(4, r * frac);
        ctx.strokeStyle = isLightTheme
          ? `rgba(126, 34, 206, ${(0.3 + (1 - frac) * 0.55).toFixed(3)})`
          : `rgba(216, 180, 254, ${(0.24 + (1 - frac) * 0.6).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, wr, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Event-horizon Schwarzschild singularity core
      ctx.fillStyle = '#1e1b4b';
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(12, r * 0.22), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    // 6. MOLTEN SLAG (Mortar Path A): Scorched basalt impact crater + radial magma cracks + thermite core
    case 'molten_slag': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(41, 37, 36, 0.48)'
        : 'rgba(28, 25, 23, 0.58)';
      ctx.strokeStyle = isLightTheme ? '#b45309' : '#f59e0b';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Radial glowing magma fracture seams
      const crackCount = highDetail ? 6 : 4;
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.75;
      for (let c = 0; c < crackCount; c++) {
        const a = (c / crackCount) * Math.PI * 2 + 0.35;
        const midA = a + 0.14 * (c % 2 === 0 ? 1 : -1);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(midA) * r * 0.52, Math.sin(midA) * r * 0.52);
        ctx.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86);
        ctx.stroke();
      }

      if (highDetail) {
        drawSoftGlow(ctx, 0, 0, r * 0.55, '#fbbf24', 0.38);
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(3.5, r * (0.22 + pulse * 0.04)), 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    // 7. SHRAPNEL MINE (Mortar Path B): Tactical dashed perimeter + blinking armed cluster mine pucks
    case 'shrapnel_mine': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(22, 163, 74, 0.14)'
        : 'rgba(34, 197, 94, 0.12)';
      ctx.strokeStyle = isLightTheme ? '#15803d' : '#4ade80';
      ctx.lineWidth = 1.45;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // 5 armed cluster bomblet pucks with rhythmically blinking red/amber LED pips
      const mineCount = highDetail ? 5 : 3;
      const blinkOn = Math.sin(time * 9.5) > -0.15;
      for (let m = 0; m < mineCount; m++) {
        const a = (m / mineCount) * Math.PI * 2 + 0.4;
        const dist = m === 0 ? 0 : r * 0.54;
        const mx = m === 0 ? 0 : Math.cos(a) * dist;
        const my = m === 0 ? 0 : Math.sin(a) * dist;
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(mx, my, 3.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = blinkOn ? '#ef4444' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(mx, my, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    // 8. STATIC FIELD (Tesla Path B): Crackling electric blue Faraday lattice grid + perimeter arc nodes
    case 'static_field': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(37, 99, 235, 0.18)'
        : 'rgba(59, 130, 246, 0.16)';
      ctx.strokeStyle = isLightTheme ? '#1d4ed8' : '#60a5fa';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crossed electrostatic Faraday grid chords inside zone
      ctx.strokeStyle = isLightTheme
        ? 'rgba(2, 132, 199, 0.45)'
        : 'rgba(147, 197, 253, 0.38)';
      ctx.lineWidth = 1.1;
      for (const frac of [-0.45, 0, 0.45]) {
        const off = r * frac;
        const span = Math.sqrt(Math.max(0, r * r * 0.86 - off * off));
        ctx.beginPath();
        ctx.moveTo(-span, off);
        ctx.lineTo(span, off);
        ctx.moveTo(off, -span);
        ctx.lineTo(off, span);
        ctx.stroke();
      }

      if (highDetail) {
        // Snapping perimeter spark nodes
        for (let s = 0; s < 4; s++) {
          const sa = spin * 1.5 + (s / 4) * Math.PI * 2;
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath();
          ctx.arc(Math.cos(sa) * r * 0.92, Math.sin(sa) * r * 0.92, 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    // 9. BLIGHT POOL (Acid Path A): Necrotic bio-spore puddle + toxic contagion rings
    case 'blight_pool': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(54, 83, 20, 0.42)'
        : 'rgba(26, 46, 5, 0.52)';
      ctx.strokeStyle = isLightTheme ? '#65a30d' : '#a3e635';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Expanding bio-contagion spore ring
      const sporeWave = (time * 0.95) % 1;
      ctx.strokeStyle = isLightTheme
        ? `rgba(126, 34, 206, ${(0.55 * (1 - sporeWave)).toFixed(3)})`
        : `rgba(217, 70, 239, ${(0.55 * (1 - sporeWave)).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.25 + sporeWave * 0.68), 0, Math.PI * 2);
      ctx.stroke();

      const spores = highDetail ? 5 : 3;
      for (let i = 0; i < spores; i++) {
        const a = -spin * 0.5 + (i / spores) * Math.PI * 2;
        ctx.fillStyle = i % 2 === 0 ? '#bef264' : '#e879f9';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    // 10. GRINDER CHAKRAM (Ripper Path B): High-RPM spinning toothed tungsten saw-ring!
    case 'grinder_chakram': {
      // Grounded drop shadow under hovering chakram ring
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.arc(LIGHT_SHADOW_DX, LIGHT_SHADOW_DY, r * 0.92, 0, Math.PI * 2);
      ctx.fill();

      const bladeSpin = spin * 4.2 + time * 8.5;
      const toothCount = highDetail ? 12 : 8;
      const outerR = r * 0.96;
      const rootR = r * 0.78;

      // Toothed outer tungsten saw-ring
      ctx.fillStyle = isLightTheme ? '#cbd5e1' : '#e2e8f0';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (let i = 0; i < toothCount; i++) {
        const a0 = bladeSpin + (i / toothCount) * Math.PI * 2;
        const a1 = a0 + (Math.PI * 2) / (toothCount * 1.7);
        const ix = Math.cos(a0) * rootR;
        const iy = Math.sin(a0) * rootR;
        const ox = Math.cos(a1) * outerR;
        const oy = Math.sin(a1) * outerR;
        if (i === 0) ctx.moveTo(ix, iy);
        else ctx.lineTo(ix, iy);
        ctx.lineTo(ox, oy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing plasma friction rim & open vortex center
      ctx.fillStyle = isLightTheme
        ? 'rgba(249, 115, 22, 0.22)'
        : 'rgba(251, 146, 60, 0.18)';
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Central magnetic tether anchor hub + 3 spinning rotor spokes
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.8;
      for (let k = 0; k < 3; k++) {
        const ka = -bladeSpin * 0.6 + (k / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ka) * r * 0.6, Math.sin(ka) * r * 0.6);
        ctx.stroke();
      }
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    // 11. MAELSTROM (Torpedo Barge Path B): Swirling ocean cobalt/seafoam whirlpool vortex
    case 'maelstrom': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(2, 132, 199, 0.28)'
        : 'rgba(3, 105, 161, 0.34)';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // 4 curved rotating seafoam current spiral arms converging inward
      const armCount = highDetail ? 4 : 3;
      ctx.strokeStyle = isLightTheme ? '#0369a1' : '#7dd3fc';
      ctx.lineWidth = 1.9;
      for (let a = 0; a < armCount; a++) {
        const baseA = -spin * 1.6 + (a / armCount) * Math.PI * 2;
        ctx.beginPath();
        for (let step = 0; step <= 6; step++) {
          const frac = step / 6;
          const sr = r * (0.18 + frac * 0.76);
          const sa = baseA + frac * 1.65;
          const sx = Math.cos(sa) * sr;
          const sy = Math.sin(sa) * sr;
          if (step === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }

      // Dark abyssal whirlpool eye
      ctx.fillStyle = 'rgba(12, 74, 110, 0.72)';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, r * 0.18), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    // 12. FISSURE (Thumper Path B): Cracked tectonic fault-line scar + glowing amber magma fractures
    case 'fissure': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(120, 53, 15, 0.26)'
        : 'rgba(69, 26, 3, 0.38)';
      ctx.strokeStyle = isLightTheme ? '#b45309' : '#d97706';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Main jagged continental fault crack + side fracture branches
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, -r * 0.22);
      ctx.lineTo(-r * 0.28, r * 0.14);
      ctx.lineTo(r * 0.26, -r * 0.16);
      ctx.lineTo(r * 0.82, r * 0.2);
      ctx.stroke();

      ctx.strokeStyle = pulse > 0.45 ? '#fef08a' : '#f59e0b';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, -r * 0.22);
      ctx.lineTo(-r * 0.28, r * 0.14);
      ctx.lineTo(r * 0.26, -r * 0.16);
      ctx.lineTo(r * 0.8, r * 0.2);
      if (highDetail) {
        ctx.moveTo(-r * 0.28, r * 0.14);
        ctx.lineTo(-r * 0.48, r * 0.68);
        ctx.moveTo(r * 0.26, -r * 0.16);
        ctx.lineTo(r * 0.48, -r * 0.68);
      }
      ctx.stroke();
      break;
    }

    // 13. NULL DOME (EMP Path B): Translucent hexagonal violet stasis forcefield dome
    case 'null_dome': {
      if (highDetail) {
        drawSoftGlow(ctx, 0, 0, r * 0.96, '#a855f7', 0.28);
      }
      traceHexPath(ctx, r * 0.96, spin * 0.25);
      ctx.fillStyle = isLightTheme
        ? 'rgba(147, 51, 234, 0.22)'
        : 'rgba(168, 85, 247, 0.18)';
      ctx.strokeStyle = isLightTheme ? '#7e22ce' : '#e879f9';
      ctx.lineWidth = 2.0;
      ctx.fill();
      ctx.stroke();

      // Inner hexagonal stasis lattice & top-left 2.5D dome specular highlight arc
      traceHexPath(ctx, r * 0.56, -spin * 0.4);
      ctx.strokeStyle = isLightTheme
        ? 'rgba(126, 34, 206, 0.5)'
        : 'rgba(240, 171, 252, 0.48)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, Math.PI * 0.95, Math.PI * 1.48);
      ctx.stroke();
      break;
    }

    // 14. SHORE MINE (Gunboat Path B): Armed naval contact mine casing + 6 red detonation horns + sonar ring
    case 'shore_mine': {
      // Proximity trigger sonar ring
      ctx.fillStyle = isLightTheme
        ? 'rgba(239, 68, 68, 0.14)'
        : 'rgba(248, 113, 113, 0.12)';
      ctx.strokeStyle = isLightTheme ? '#dc2626' : '#fb7185';
      ctx.lineWidth = 1.45;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // 6 protruding naval contact detonation horns around heavy spherical iron mine
      const mineR = Math.min(9.5, Math.max(5.5, r * 0.22));
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      for (let h = 0; h < 6; h++) {
        const ha = spin * 0.35 + (h / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ha) * (mineR + 3.4), Math.sin(ha) * (mineR + 3.4));
        ctx.stroke();

        ctx.fillStyle = pulse > 0.35 ? '#ef4444' : '#f97316';
        ctx.beginPath();
        ctx.arc(
          Math.cos(ha) * (mineR + 3.4),
          Math.sin(ha) * (mineR + 3.4),
          1.3,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, mineR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Blinking central armed beacon
      ctx.fillStyle = Math.sin(time * 8.5) > 0 ? '#fef08a' : '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 2.0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

/**
 * Draws crisp, zero-allocation directional 2.5D muzzle flashes at the EXACT physical
 * `getTowerMuzzleWorldPositions` barrel/nozzle/tube/VLS/lens tips instead of 1 central point.
 */
export function drawMultiBarrelMuzzleFlashes(
  ctx: CanvasRenderingContext2D,
  towerId: string,
  worldX: number,
  worldY: number,
  aimAngle: number,
  pathId: TowerActivePathId,
  pathTier: number,
  flashIntensity: number,
  activeBarrelMask = 0xffff,
  primaryColor = '#fef08a',
  coreColor = '#ffffff'
): void {
  const intensity = Math.max(0, Math.min(1, flashIntensity));
  if (intensity <= 0.02) return;

  const muzzles = getTowerMuzzleWorldPositions(
    towerId,
    worldX,
    worldY,
    aimAngle,
    pathId,
    pathTier,
    SCRATCH_MUZZLE_POINTS
  );
  if (muzzles.length === 0) return;

  const mask = activeBarrelMask === 0 ? 0xffff : activeBarrelMask;
  const scaleFactor = muzzles.length >= 4 ? 0.82 : muzzles.length >= 2 ? 0.9 : 1.0;

  ctx.save();
  for (let i = 0; i < muzzles.length; i++) {
    if ((mask & (1 << i)) === 0) continue;
    const m = muzzles[i];

    // Omni-directional radial emitters (forwardDist === 0 && lateralOffset === 0)
    if (Math.abs(m.forwardDist) < 0.1 && Math.abs(m.lateralOffset) < 0.1) {
      drawSoftGlow(ctx, m.x, m.y, 10 * intensity, primaryColor, 0.55 * intensity);
      ctx.fillStyle = coreColor;
      ctx.globalAlpha = 0.75 * intensity;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 3.2 * intensity, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    const len = (5.2 + 5.8 * intensity) * scaleFactor;
    const halfW = (2.0 + 2.2 * intensity) * scaleFactor;

    drawSoftGlow(ctx, m.x, m.y, len * 0.95, primaryColor, 0.5 * intensity);

    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.angle);
    ctx.globalAlpha = Math.min(1, 0.72 + 0.28 * intensity);

    // Outer 3-spoke directional flash star
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.moveTo(-0.8, -halfW * 0.65);
    ctx.lineTo(len * 0.42, -halfW * 1.25);
    ctx.lineTo(len * 0.36, -halfW * 0.45);
    ctx.lineTo(len, 0);
    ctx.lineTo(len * 0.36, halfW * 0.45);
    ctx.lineTo(len * 0.42, halfW * 1.25);
    ctx.lineTo(-0.8, halfW * 0.65);
    ctx.closePath();
    ctx.fill();

    // White-hot inner plasma core spear
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.moveTo(-0.4, -halfW * 0.38);
    ctx.lineTo(len * 0.62, 0);
    ctx.lineTo(-0.4, halfW * 0.38);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
  ctx.restore();
}
