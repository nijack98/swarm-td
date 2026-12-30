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
  const fadeOut = Math.min(1, zone.remaining / 0.55);
  const env = Math.max(0, Math.min(1, popIn * fadeOut));
  if (env <= 0.01) return;

  const highDetail = lod === 'high';
  const spin = zone.spinPhase ?? time * 2.1;
  const pulse = 0.5 + 0.5 * Math.sin(time * 5.4 + zone.x * 0.03);
  const contrastBoost = isLightTheme ? 1.18 : 1.0;

  ctx.save();
  ctx.translate(zone.x, zone.y);
  ctx.globalAlpha *= env;

  switch (zone.kind) {
    // 1. NAPALM (Pyro Path A): Charred tar pool + glowing molten orange core + bubbling ember blisters
    case 'napalm': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(41, 24, 18, 0.24)'
        : 'rgba(24, 13, 10, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(249, 115, 22, ${(0.2 * contrastBoost + pulse * 0.08).toFixed(3)})`;
      ctx.strokeStyle = isLightTheme ? '#c2410c' : '#fb923c';
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (highDetail) {
        drawSoftGlow(ctx, 0, 0, r * 0.72, '#f97316', 0.22);
      }

      // Inner molten tar core & bubbling white-hot ember blisters
      ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.46 + pulse * 0.05), 0, Math.PI * 2);
      ctx.fill();

      const blisterCount = highDetail ? 4 : 3;
      for (let i = 0; i < blisterCount; i++) {
        const a = spin * 0.45 + i * 1.57;
        const dist = r * (0.28 + ((i * 0.19) % 0.4));
        const br = 1.5 + Math.sin(time * 7.2 + i * 1.7) * 0.75;
        ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#fb923c';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, Math.max(0.8, br), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    // 2. CAUSTIC MIST (Acid Path B): Soft multi-lobed billowing lime chemical cloud + dissolution ring
    case 'caustic_mist': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(101, 163, 13, 0.18)'
        : 'rgba(132, 204, 22, 0.14)';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      const puffCount = highDetail ? 5 : 3;
      for (let i = 0; i < puffCount; i++) {
        const a = spin * 0.34 + (i / puffCount) * Math.PI * 2;
        const px = Math.cos(a) * r * 0.34;
        const py = Math.sin(a) * r * 0.34;
        const pr = r * (0.48 + 0.05 * Math.sin(time * 3.4 + i * 1.4));
        ctx.fillStyle = isLightTheme
          ? 'rgba(132, 204, 22, 0.16)'
          : 'rgba(163, 230, 53, 0.13)';
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = isLightTheme ? '#4d7c0f' : '#bef264';
      ctx.lineWidth = 1.3;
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
        ? 'rgba(14, 165, 233, 0.21)'
        : 'rgba(56, 189, 248, 0.17)';
      ctx.strokeStyle = isLightTheme ? '#0284c7' : '#7dd3fc';
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Swirling frost wind vortex blades
      const spokes = highDetail ? 6 : 4;
      ctx.strokeStyle = isLightTheme ? '#0369a1' : '#e0f2fe';
      ctx.lineWidth = 1.45;
      for (let i = 0; i < spokes; i++) {
        const a = spin * 1.35 + (i / spokes) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, a, a + 0.58);
        ctx.stroke();
      }

      // Inner crystalline ice hexagon
      traceHexPath(ctx, r * 0.42, -spin * 0.7);
      ctx.strokeStyle = isLightTheme ? '#0284c7' : '#bae6fd';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      break;
    }

    // 4. ION WAKE (Railgun Path A): Electric cobalt-cyan plasma scar + crackling arc filaments
    case 'ion_wake': {
      if (highDetail) {
        drawSoftGlow(ctx, 0, 0, r * 0.92, '#38bdf8', 0.26);
      }
      ctx.fillStyle = isLightTheme
        ? 'rgba(59, 130, 246, 0.21)'
        : 'rgba(99, 102, 241, 0.19)';
      ctx.strokeStyle = isLightTheme ? '#2563eb' : '#818cf8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crackling electric zig-zag filaments across plasma scar
      ctx.strokeStyle = isLightTheme ? '#0284c7' : '#e0f2fe';
      ctx.lineWidth = 1.35;
      const bolts = highDetail ? 3 : 2;
      for (let b = 0; b < bolts; b++) {
        const a = spin * 0.8 + (b / bolts) * Math.PI;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nx = -sa;
        const ny = ca;
        const jag = Math.sin(time * 19 + b * 2.3) * 3.4;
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
        ? 'rgba(59, 7, 100, 0.22)'
        : 'rgba(30, 10, 60, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // 3 inward-pulling concentric implosion rings
      const waveCount = highDetail ? 3 : 2;
      for (let w = 0; w < waveCount; w++) {
        const frac = 1 - ((time * 1.45 + w / waveCount) % 1);
        const wr = Math.max(4, r * frac);
        ctx.strokeStyle = isLightTheme
          ? `rgba(126, 34, 206, ${(0.28 + (1 - frac) * 0.5).toFixed(3)})`
          : `rgba(216, 180, 254, ${(0.22 + (1 - frac) * 0.52).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, wr, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Event-horizon Schwarzschild singularity core
      ctx.fillStyle = 'rgba(30, 27, 75, 0.78)';
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(9, r * 0.22), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    // 6. MOLTEN SLAG (Mortar Path A): Scorched basalt impact crater + radial magma cracks + thermite core
    case 'molten_slag': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(41, 37, 36, 0.26)'
        : 'rgba(28, 25, 23, 0.32)';
      ctx.strokeStyle = isLightTheme ? '#b45309' : '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Radial glowing magma fracture seams
      const crackCount = highDetail ? 6 : 4;
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.55;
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
        drawSoftGlow(ctx, 0, 0, r * 0.52, '#fbbf24', 0.3);
      }
      ctx.fillStyle = 'rgba(254, 240, 138, 0.88)';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(3.0, r * (0.2 + pulse * 0.04)), 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    // 7. SHRAPNEL MINE (Mortar Path B): Tactical dashed perimeter + blinking armed cluster mine pucks
    case 'shrapnel_mine': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(22, 163, 74, 0.14)'
        : 'rgba(34, 197, 94, 0.12)';
      ctx.strokeStyle = isLightTheme ? '#15803d' : '#4ade80';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Armed cluster bomblet pucks with rhythmically blinking red/amber LED pips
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
        ctx.arc(mx, my, 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = blinkOn ? '#ef4444' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(mx, my, 1.25, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    // 8. STATIC FIELD (Tesla Path B): Crackling electric blue Faraday lattice grid + perimeter arc nodes
    case 'static_field': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(37, 99, 235, 0.16)'
        : 'rgba(59, 130, 246, 0.14)';
      ctx.strokeStyle = isLightTheme ? '#1d4ed8' : '#60a5fa';
      ctx.lineWidth = 1.55;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crossed electrostatic Faraday grid chords inside zone
      ctx.strokeStyle = isLightTheme
        ? 'rgba(2, 132, 199, 0.42)'
        : 'rgba(147, 197, 253, 0.35)';
      ctx.lineWidth = 1.05;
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
          ctx.arc(Math.cos(sa) * r * 0.92, Math.sin(sa) * r * 0.92, 1.75, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    // 9. BLIGHT POOL (Acid Path A): Glossy toxic-green puddle + popping bubble rings + contagion pulse
    case 'blight_pool': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(54, 83, 20, 0.24)'
        : 'rgba(26, 46, 5, 0.28)';
      ctx.strokeStyle = isLightTheme ? '#65a30d' : '#a3e635';
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glossy liquid rim highlight
      ctx.strokeStyle = isLightTheme ? 'rgba(190, 242, 100, 0.65)' : 'rgba(217, 249, 157, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, Math.PI * 1.05, Math.PI * 1.62);
      ctx.stroke();

      // Subtle popping bubble rings
      const bubbleCount = highDetail ? 3 : 2;
      for (let b = 0; b < bubbleCount; b++) {
        const cycle = (time * (1.2 + b * 0.25) + b * 0.37) % 1;
        const ba = -spin * 0.4 + (b / bubbleCount) * Math.PI * 2;
        const bx = Math.cos(ba) * r * (0.28 + (b % 2) * 0.22);
        const by = Math.sin(ba) * r * (0.28 + (b % 2) * 0.22);
        ctx.strokeStyle = isLightTheme
          ? `rgba(101, 163, 13, ${(0.62 * (1 - cycle)).toFixed(3)})`
          : `rgba(217, 249, 157, ${(0.62 * (1 - cycle)).toFixed(3)})`;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(bx, by, 1.5 + cycle * Math.min(7, r * 0.22), 0, Math.PI * 2);
        ctx.stroke();
      }

      // Contagion spore accent ring
      const sporeWave = (time * 0.95) % 1;
      ctx.strokeStyle = isLightTheme
        ? `rgba(126, 34, 206, ${(0.4 * (1 - sporeWave)).toFixed(3)})`
        : `rgba(217, 70, 239, ${(0.4 * (1 - sporeWave)).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.25 + sporeWave * 0.65), 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    // 10. GRINDER CHAKRAM (Ripper Path B): Hollow-center spinning toothed tungsten saw-ring (zero solid plate / zero pie-wedge spokes!)
    case 'grinder_chakram': {
      const bladeSpin = spin * 4.2 + time * 8.5;
      const toothCount = highDetail ? 12 : 10;
      const outerR = r * 0.97;
      const rootR = r * 0.78;
      const holeR = r * 0.55;
      const stepA = (Math.PI * 2) / toothCount;

      // Grounded hollow ring contact shadow (preserves open road center)
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.lineWidth = Math.max(2, rootR - holeR);
      ctx.beginPath();
      ctx.arc(
        LIGHT_SHADOW_DX,
        LIGHT_SHADOW_DY,
        (rootR + holeR) * 0.5,
        0,
        Math.PI * 2
      );
      ctx.stroke();

      // Subtle translucent open vortex wash inside the hollow chakram eye
      ctx.fillStyle = isLightTheme
        ? 'rgba(249, 115, 22, 0.12)'
        : 'rgba(251, 146, 60, 0.14)';
      ctx.beginPath();
      ctx.arc(0, 0, holeR, 0, Math.PI * 2);
      ctx.fill();

      // True hollow evenodd toothed tungsten saw-ring (3-vertex gullet teeth, open center)
      ctx.fillStyle = isLightTheme
        ? 'rgba(203, 213, 225, 0.88)'
        : 'rgba(226, 232, 240, 0.86)';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      for (let i = 0; i < toothCount; i++) {
        const a0 = bladeSpin + i * stepA;
        const aTip = a0 + stepA * 0.42;
        const aBase = a0 + stepA * 0.78;
        const x0 = Math.cos(a0) * rootR;
        const y0 = Math.sin(a0) * rootR;
        if (i === 0) ctx.moveTo(x0, y0);
        else ctx.lineTo(x0, y0);
        ctx.lineTo(Math.cos(aTip) * outerR, Math.sin(aTip) * outerR);
        ctx.lineTo(Math.cos(aBase) * rootR, Math.sin(aBase) * rootR);
      }
      ctx.closePath();
      ctx.moveTo(holeR, 0);
      ctx.arc(0, 0, holeR, 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.stroke();

      // Heated plasma inner bevel rim + dual counter-spinning spark arcs (no radial spokes)
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.arc(0, 0, holeR + 0.9, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.25;
      for (let k = 0; k < 2; k++) {
        const sa = -bladeSpin * 0.8 + k * Math.PI;
        ctx.beginPath();
        ctx.arc(0, 0, holeR * 0.68, sa, sa + 0.9);
        ctx.stroke();
      }
      break;
    }

    // 11. MAELSTROM (Torpedo Barge Path B): Swirling ocean cobalt/seafoam whirlpool vortex
    case 'maelstrom': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(2, 132, 199, 0.20)'
        : 'rgba(3, 105, 161, 0.24)';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // 4 curved rotating seafoam current spiral arms converging inward
      const armCount = highDetail ? 4 : 3;
      ctx.strokeStyle = isLightTheme ? '#0369a1' : '#7dd3fc';
      ctx.lineWidth = 1.75;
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
      ctx.fillStyle = 'rgba(12, 74, 110, 0.58)';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(3.5, r * 0.18), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    // 12. FISSURE (Thumper Path B): Cracked tectonic fault-line scar + glowing amber magma fractures
    case 'fissure': {
      ctx.fillStyle = isLightTheme
        ? 'rgba(120, 53, 15, 0.20)'
        : 'rgba(69, 26, 3, 0.26)';
      ctx.strokeStyle = isLightTheme ? '#b45309' : '#d97706';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Main jagged continental fault crack + side fracture branches
      ctx.strokeStyle = 'rgba(28, 25, 23, 0.78)';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, -r * 0.22);
      ctx.lineTo(-r * 0.28, r * 0.14);
      ctx.lineTo(r * 0.26, -r * 0.16);
      ctx.lineTo(r * 0.82, r * 0.2);
      ctx.stroke();

      ctx.strokeStyle = pulse > 0.45 ? '#fef08a' : '#f59e0b';
      ctx.lineWidth = 1.9;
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
