import {
  BossAirborneCanisterItem,
  BossGroundTelegraphItem,
  BossTelegraphRenderSnapshot,
  BossTurretDebuffOverlayItem,
} from '../config/types';

// Pre-allocated static line-dash arrays (zero per-frame heap allocations)
const DASH_EMPTY: number[] = [];
const DASH_TACTICAL: number[] = [6, 4];
const DASH_JAMMER: number[] = [5, 4];
const DASH_TIGHT: number[] = [3.5, 3];
const DASH_ARC_TRAIL: number[] = [4, 3.5];

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return value <= 0 ? 0 : value >= 1 ? 1 : value;
}

function traceHexagon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  phaseOffset: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = phaseOffset + (i * Math.PI) / 3;
    const px = cx + Math.cos(a) * radius;
    const py = cy + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawDropPodTelegraph(
  ctx: CanvasRenderingContext2D,
  item: BossGroundTelegraphItem,
  themeIsLight: boolean,
  p: number
): void {
  const { x, y, radius: r } = item;
  const strokeMain = themeIsLight ? '#b91c1c' : '#fb7185';
  const strokeAccent = themeIsLight ? '#c2410c' : '#fbbf24';

  // Subtle low-alpha touchdown fill
  ctx.fillStyle = strokeMain;
  ctx.globalAlpha = (themeIsLight ? 0.09 : 0.07) + p * 0.06;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Dark contrast under-ring on Daylight so warning never washes out on bright concrete/sand
  if (themeIsLight) {
    ctx.strokeStyle = '#0f172a';
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Outer dashed drop perimeter
  ctx.strokeStyle = strokeMain;
  ctx.globalAlpha = themeIsLight ? 0.86 : 0.78;
  ctx.lineWidth = 1.8;
  ctx.setLineDash(DASH_TACTICAL);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash(DASH_EMPTY);

  // Converging touchdown timing ring
  const innerR = Math.max(2.5, r * (1 - 0.72 * p));
  ctx.strokeStyle = strokeAccent;
  ctx.globalAlpha = (themeIsLight ? 0.78 : 0.72) * (0.45 + 0.55 * p);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, innerR, 0, Math.PI * 2);
  ctx.stroke();

  // 4 compact cardinal crosshair ticks
  const tickIn = Math.max(3, r * 0.52);
  const tickOut = r * 0.92;
  ctx.strokeStyle = strokeMain;
  ctx.globalAlpha = themeIsLight ? 0.82 : 0.74;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - tickOut, y);
  ctx.lineTo(x - tickIn, y);
  ctx.moveTo(x + tickIn, y);
  ctx.lineTo(x + tickOut, y);
  ctx.moveTo(x, y - tickOut);
  ctx.lineTo(x, y - tickIn);
  ctx.moveTo(x, y + tickIn);
  ctx.lineTo(x, y + tickOut);
  ctx.stroke();
}

function drawJammerRingTelegraph(
  ctx: CanvasRenderingContext2D,
  item: BossGroundTelegraphItem,
  themeIsLight: boolean,
  visualTime: number,
  p: number
): void {
  const { x, y, radius: r } = item;
  const violetMain = themeIsLight ? '#7e22ce' : '#c084fc';
  const violetCore = themeIsLight ? '#581c87' : '#e9d5ff';

  ctx.fillStyle = violetMain;
  ctx.globalAlpha = themeIsLight ? 0.07 : 0.06;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Outer dashed EW perimeter
  ctx.strokeStyle = violetMain;
  ctx.globalAlpha = themeIsLight ? 0.82 : 0.72;
  ctx.lineWidth = 1.7;
  ctx.setLineDash(DASH_JAMMER);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash(DASH_EMPTY);

  // Expanding EW wave pulse front
  const waveR = Math.max(4, r * (0.18 + 0.82 * p));
  ctx.strokeStyle = violetCore;
  ctx.globalAlpha = (themeIsLight ? 0.76 : 0.68) * (1 - p * 0.35);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, waveR, 0, Math.PI * 2);
  ctx.stroke();

  // 4 short rotating radar sweep ticks on perimeter
  const baseA = visualTime * 1.9;
  ctx.strokeStyle = violetMain;
  ctx.globalAlpha = themeIsLight ? 0.84 : 0.76;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = baseA + (i * Math.PI) / 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    ctx.moveTo(x + ca * (r - 5), y + sa * (r - 5));
    ctx.lineTo(x + ca * (r + 2), y + sa * (r + 2));
  }
  ctx.stroke();
}

function drawRallyRingTelegraph(
  ctx: CanvasRenderingContext2D,
  item: BossGroundTelegraphItem,
  themeIsLight: boolean,
  p: number
): void {
  const { x, y, radius: r } = item;
  const goldMain = themeIsLight ? '#b45309' : '#fbbf24';
  const goldBright = themeIsLight ? '#c2410c' : '#fde68a';

  ctx.fillStyle = goldMain;
  ctx.globalAlpha = themeIsLight ? 0.08 : 0.06;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = goldMain;
  ctx.globalAlpha = themeIsLight ? 0.84 : 0.76;
  ctx.lineWidth = 1.8;
  ctx.setLineDash(DASH_TACTICAL);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash(DASH_EMPTY);

  // Expanding command wave ring
  const pulseR = Math.max(4, r * (0.24 + 0.76 * p));
  ctx.strokeStyle = goldBright;
  ctx.globalAlpha = themeIsLight ? 0.78 : 0.7;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, pulseR, 0, Math.PI * 2);
  ctx.stroke();

  // 4 compact outward rally chevrons at cardinal points
  const chevR = r * 0.86;
  ctx.strokeStyle = goldMain;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const tipX = x + Math.cos(a) * (chevR + 4.5);
    const tipY = y + Math.sin(a) * (chevR + 4.5);
    const leftX = x + Math.cos(a - 0.14) * (chevR - 1);
    const leftY = y + Math.sin(a - 0.14) * (chevR - 1);
    const rightX = x + Math.cos(a + 0.14) * (chevR - 1);
    const rightY = y + Math.sin(a + 0.14) * (chevR - 1);
    ctx.moveTo(leftX, leftY);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(rightX, rightY);
  }
  ctx.stroke();
}

function drawStunTargetTelegraph(
  ctx: CanvasRenderingContext2D,
  item: BossGroundTelegraphItem,
  themeIsLight: boolean,
  visualTime: number,
  p: number
): void {
  const { x, y, radius: r } = item;
  const empCyan = themeIsLight ? '#0369a1' : '#38bdf8';
  const empAmber = themeIsLight ? '#b45309' : '#facc15';

  // Dark contrast under-stroke for crisp Daylight visibility
  ctx.strokeStyle = '#0f172a';
  ctx.globalAlpha = themeIsLight ? 0.42 : 0.5;
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();

  // Target perimeter ring
  ctx.strokeStyle = empCyan;
  ctx.globalAlpha = themeIsLight ? 0.9 : 0.85;
  ctx.lineWidth = 1.8;
  ctx.setLineDash(DASH_TIGHT);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash(DASH_EMPTY);

  // Rotating 4-arc lock-on brackets tightening onto the targeted turret
  const lockR = r * (1.28 - 0.28 * p);
  const rot = visualTime * 2.4;
  ctx.strokeStyle = empAmber;
  ctx.globalAlpha = themeIsLight ? 0.92 : 0.88;
  ctx.lineWidth = 2.0;
  for (let i = 0; i < 4; i++) {
    const startA = rot + (i * Math.PI) / 2 - 0.28;
    ctx.beginPath();
    ctx.arc(x, y, lockR, startA, startA + 0.56);
    ctx.stroke();
  }
}

function drawOrbitalDropTelegraph(
  ctx: CanvasRenderingContext2D,
  item: BossGroundTelegraphItem,
  themeIsLight: boolean,
  p: number
): void {
  const { x, y, radius: r } = item;
  const crimson = themeIsLight ? '#b91c1c' : '#f43f5e';
  const amber = themeIsLight ? '#c2410c' : '#fbbf24';

  ctx.fillStyle = crimson;
  ctx.globalAlpha = (themeIsLight ? 0.1 : 0.08) + p * 0.08;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  if (themeIsLight) {
    ctx.strokeStyle = '#0f172a';
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Outer warning bullseye ring
  ctx.strokeStyle = crimson;
  ctx.globalAlpha = themeIsLight ? 0.9 : 0.86;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();

  // Contracting inner lock ring
  const lockR = Math.max(3, r * (0.92 - 0.68 * p));
  ctx.strokeStyle = amber;
  ctx.globalAlpha = themeIsLight ? 0.88 : 0.84;
  ctx.lineWidth = 1.7;
  ctx.setLineDash(DASH_TIGHT);
  ctx.beginPath();
  ctx.arc(x, y, lockR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash(DASH_EMPTY);

  // 4 diagonal orbital caliper lines + center bullseye pip
  ctx.strokeStyle = crimson;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * 0.25 + (i * Math.PI) / 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    ctx.moveTo(x + ca * (r * 0.42), y + sa * (r * 0.42));
    ctx.lineTo(x + ca * (r * 0.95), y + sa * (r * 0.95));
  }
  ctx.stroke();

  ctx.fillStyle = amber;
  ctx.globalAlpha = 0.55 + 0.4 * p;
  ctx.beginPath();
  ctx.arc(x, y, 2.4 + p * 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawOverloadBlastTelegraph(
  ctx: CanvasRenderingContext2D,
  item: BossGroundTelegraphItem,
  themeIsLight: boolean,
  visualTime: number,
  p: number
): void {
  const { x, y, radius: r } = item;
  const blastRed = themeIsLight ? '#b91c1c' : '#fb7185';
  const blastGold = themeIsLight ? '#b45309' : '#fef08a';

  ctx.fillStyle = blastRed;
  ctx.globalAlpha = (themeIsLight ? 0.1 : 0.08) + p * 0.07;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Outer dashed shockwave limit
  ctx.strokeStyle = blastRed;
  ctx.globalAlpha = themeIsLight ? 0.9 : 0.85;
  ctx.lineWidth = 2.0;
  ctx.setLineDash(DASH_TACTICAL);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash(DASH_EMPTY);

  // Expanding reactor shockwave front
  const waveR = Math.max(5, r * (0.2 + 0.8 * p));
  ctx.strokeStyle = blastGold;
  ctx.globalAlpha = themeIsLight ? 0.88 : 0.84;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(x, y, waveR, 0, Math.PI * 2);
  ctx.stroke();

  // 8 short radial fracture ticks
  const spin = visualTime * 1.1;
  ctx.strokeStyle = blastRed;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = spin + (i * Math.PI) / 4;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    ctx.moveTo(x + ca * (r - 6), y + sa * (r - 6));
    ctx.lineTo(x + ca * r, y + sa * r);
  }
  ctx.stroke();
}

function drawArmorSurgeTelegraph(
  ctx: CanvasRenderingContext2D,
  item: BossGroundTelegraphItem,
  themeIsLight: boolean,
  visualTime: number,
  p: number
): void {
  const { x, y, radius: r } = item;
  const armorGold = themeIsLight ? '#b45309' : '#fbbf24';
  const armorSteel = themeIsLight ? '#334155' : '#e2e8f0';
  const hexR = r * (0.86 + 0.14 * p);

  if (themeIsLight) {
    ctx.strokeStyle = '#0f172a';
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = 3.0;
    traceHexagon(ctx, x, y, hexR, visualTime * 0.6);
    ctx.stroke();
  }

  ctx.strokeStyle = armorGold;
  ctx.globalAlpha = themeIsLight ? 0.88 : 0.82;
  ctx.lineWidth = 2.0;
  traceHexagon(ctx, x, y, hexR, visualTime * 0.6);
  ctx.stroke();

  ctx.strokeStyle = armorSteel;
  ctx.globalAlpha = themeIsLight ? 0.76 : 0.68;
  ctx.lineWidth = 1.3;
  traceHexagon(ctx, x, y, hexR * 0.82, -visualTime * 0.6);
  ctx.stroke();
}

/**
 * Layer L3 — Ground-projected Boss Telegraphs (drawn strictly beneath enemies & turrets).
 * Zero blur filters, zero per-frame allocations, Daylight & Dark theme contrast adapted.
 */
export function renderBossGroundTelegraphs(
  ctx: CanvasRenderingContext2D,
  snapshot: BossTelegraphRenderSnapshot,
  themeIsLight: boolean,
  visualTime: number
): void {
  const count = Math.min(snapshot.groundCount, snapshot.groundItems.length);
  if (count <= 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < count; i++) {
    const item = snapshot.groundItems[i];
    if (!item || !item.active || item.radius <= 0) continue;
    const p = clamp01(item.progress);

    switch (item.kind) {
      case 'drop_pod':
        drawDropPodTelegraph(ctx, item, themeIsLight, p);
        break;
      case 'jammer_ring':
        drawJammerRingTelegraph(ctx, item, themeIsLight, visualTime, p);
        break;
      case 'rally_ring':
        drawRallyRingTelegraph(ctx, item, themeIsLight, p);
        break;
      case 'stun_target':
        drawStunTargetTelegraph(ctx, item, themeIsLight, visualTime, p);
        break;
      case 'orbital_drop':
        drawOrbitalDropTelegraph(ctx, item, themeIsLight, p);
        break;
      case 'overload_blast':
        drawOverloadBlastTelegraph(ctx, item, themeIsLight, visualTime, p);
        break;
      case 'armor_surge':
        drawArmorSurgeTelegraph(ctx, item, themeIsLight, visualTime, p);
        break;
    }
  }

  ctx.setLineDash(DASH_EMPTY);
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawAirborneCanister(
  ctx: CanvasRenderingContext2D,
  c: BossAirborneCanisterItem,
  themeIsLight: boolean,
  visualTime: number
): void {
  const p = clamp01(c.progress);
  const dx = c.toX - c.fromX;
  const dy = c.toY - c.fromY;
  const dist = Math.hypot(dx, dy);
  const arcHeight = Math.min(68, Math.max(22, dist * 0.34));

  const gx = c.fromX + dx * p;
  const gy = c.fromY + dy * p;
  const lift = 4 * p * (1 - p) * arcHeight;
  const cx = gx;
  const cy = gy - lift;

  // 1. Grounded shadow beneath airborne canister for unmistakable 2.5D depth
  ctx.fillStyle = '#0f172a';
  ctx.globalAlpha = themeIsLight ? 0.34 : 0.48;
  ctx.beginPath();
  ctx.arc(gx, gy, 3.6 + (1 - Math.abs(0.5 - p)) * 1.2, 0, Math.PI * 2);
  ctx.fill();

  // 2. Crisp dashed parabolic lob trail behind the canister (4 inline segments -> zero allocs)
  const tStart = Math.max(0, p - 0.3);
  if (p > tStart + 0.01) {
    ctx.strokeStyle = themeIsLight ? '#0369a1' : '#67e8f9';
    ctx.globalAlpha = themeIsLight ? 0.78 : 0.72;
    ctx.lineWidth = 1.7;
    ctx.setLineDash(DASH_ARC_TRAIL);
    ctx.beginPath();
    const steps = 4;
    for (let s = 0; s <= steps; s++) {
      const t = tStart + ((p - tStart) * s) / steps;
      const sx = c.fromX + dx * t;
      const sy = c.fromY + dy * t - 4 * t * (1 - t) * arcHeight;
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.setLineDash(DASH_EMPTY);
  }

  // 3. Concentric soft EMP halo + tumbling armored stun canister
  const empGlow = themeIsLight ? '#0284c7' : '#22d3ee';
  ctx.fillStyle = empGlow;
  ctx.globalAlpha = themeIsLight ? 0.24 : 0.28;
  ctx.beginPath();
  ctx.arc(cx, cy, 8.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(visualTime * 11 + p * 6.2);

  // Dark armored canister body
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = themeIsLight ? '#0f172a' : '#e2e8f0';
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1.1;
  ctx.fillRect(-4.6, -2.7, 9.2, 5.4);
  ctx.strokeRect(-4.6, -2.7, 9.2, 5.4);

  // Glowing electric cyan-amber EMP core band + hazard end-pips
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(-1.8, -2.2, 3.6, 4.4);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-4.2, -1.6, 1.4, 3.2);
  ctx.fillRect(2.8, -1.6, 1.4, 3.2);

  ctx.restore();
}

function drawTurretStunOverlay(
  ctx: CanvasRenderingContext2D,
  tower: BossTurretDebuffOverlayItem,
  themeIsLight: boolean,
  visualTime: number,
  seedIdx: number
): void {
  const rem = tower.bossStunTimer ?? 0;
  const dur = Math.max(0.1, tower.bossStunDuration ?? 2.5);
  const ratio = clamp01(rem / dur);
  const fp = Math.max(10, tower.footprintRadius || 14);
  const ringR = fp + 4.4;
  const arcColor = themeIsLight ? '#0284c7' : '#38bdf8';
  const boltBorder = themeIsLight ? '#d97706' : '#facc15';

  // 1. High-contrast dark backing ring so countdown arc reads effortlessly on Daylight & Dark
  ctx.strokeStyle = '#0f172a';
  ctx.globalAlpha = themeIsLight ? 0.68 : 0.76;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.arc(tower.x, tower.y, ringR, 0, Math.PI * 2);
  ctx.stroke();

  // 2. Draining circular EMP stun countdown arc
  const startA = -Math.PI * 0.5;
  const endA = startA + Math.PI * 2 * ratio;
  ctx.strokeStyle = arcColor;
  ctx.globalAlpha = 0.96;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(tower.x, tower.y, ringR, startA, endA);
  ctx.stroke();

  // Leading countdown spark pip
  const tipX = tower.x + Math.cos(endA) * ringR;
  const tipY = tower.y + Math.sin(endA) * ringR;
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(tipX, tipY, 2.0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Subtle static electric crackle ticks across the disabled turret chassis
  ctx.strokeStyle = themeIsLight ? '#0369a1' : '#fde047';
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 1.5;
  const phase = visualTime * 24 + seedIdx * 2.3;
  ctx.beginPath();
  for (let s = 0; s < 2; s++) {
    const a = phase + s * Math.PI;
    const r0 = fp * 0.42;
    const r1 = fp * 0.88;
    const mx = tower.x + Math.cos(a + 0.24) * ((r0 + r1) * 0.5);
    const my = tower.y + Math.sin(a + 0.24) * ((r0 + r1) * 0.5);
    ctx.moveTo(tower.x + Math.cos(a) * r0, tower.y + Math.sin(a) * r0);
    ctx.lineTo(mx, my);
    ctx.lineTo(tower.x + Math.cos(a - 0.12) * r1, tower.y + Math.sin(a - 0.12) * r1);
  }
  ctx.stroke();

  // 4. Crisp High-Contrast Lightning / EMP Disable Badge above the turret
  const bx = tower.x;
  const by = tower.y - fp - 8.5;
  ctx.fillStyle = '#0f172a';
  ctx.globalAlpha = 0.94;
  ctx.beginPath();
  ctx.arc(bx, by, 6.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = boltBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Lightning bolt glyph inside badge
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(bx + 1.0, by - 4.2);
  ctx.lineTo(bx - 2.8, by + 0.4);
  ctx.lineTo(bx - 0.2, by + 0.4);
  ctx.lineTo(bx - 1.2, by + 4.2);
  ctx.lineTo(bx + 2.8, by - 0.5);
  ctx.lineTo(bx + 0.2, by - 0.5);
  ctx.closePath();
  ctx.fill();
}

function drawTurretJamOverlay(
  ctx: CanvasRenderingContext2D,
  tower: BossTurretDebuffOverlayItem,
  themeIsLight: boolean,
  visualTime: number
): void {
  const fp = Math.max(10, tower.footprintRadius || 14);
  const ringR = fp + 3.4;
  const jamViolet = themeIsLight ? '#7e22ce' : '#c084fc';

  if (themeIsLight) {
    ctx.strokeStyle = '#0f172a';
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(tower.x, tower.y, ringR, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(tower.x, tower.y);
  ctx.rotate(visualTime * 1.4);
  ctx.strokeStyle = jamViolet;
  ctx.globalAlpha = themeIsLight ? 0.82 : 0.72;
  ctx.lineWidth = 1.6;
  ctx.setLineDash(DASH_JAMMER);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash(DASH_EMPTY);
  ctx.restore();
}

/**
 * Layer L8 — Airborne EMP Stun Canister Lobs & Turret Stun/Jammer Overlays (drawn above turrets).
 * Zero blur filters, zero per-frame allocations, Daylight & Dark theme contrast adapted.
 */
export function renderBossAirborneTelegraphs(
  ctx: CanvasRenderingContext2D,
  snapshot: BossTelegraphRenderSnapshot,
  towers: readonly BossTurretDebuffOverlayItem[],
  themeIsLight: boolean,
  visualTime: number
): void {
  const canisterCount = Math.min(
    snapshot.canisterCount,
    snapshot.canisters.length
  );
  if (canisterCount <= 0 && towers.length === 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Parabolic airborne EMP stun canisters
  for (let i = 0; i < canisterCount; i++) {
    const c = snapshot.canisters[i];
    if (!c || !c.active) continue;
    drawAirborneCanister(ctx, c, themeIsLight, visualTime);
  }

  // 2. Active turret EMP stun countdown arcs + lightning badges & EW jammer rings
  for (let i = 0; i < towers.length; i++) {
    const t = towers[i];
    if (!t) continue;
    const stunRem = t.bossStunTimer ?? 0;
    const jamRem = t.bossJamTimer ?? 0;
    if (stunRem > 0) {
      drawTurretStunOverlay(ctx, t, themeIsLight, visualTime, i);
    } else if (jamRem > 0) {
      drawTurretJamOverlay(ctx, t, themeIsLight, visualTime);
    }
  }

  ctx.setLineDash(DASH_EMPTY);
  ctx.globalAlpha = 1;
  ctx.restore();
}
