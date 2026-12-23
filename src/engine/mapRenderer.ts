import { CanvasThemePalette } from '../config/themes';
import {
  LevelDef,
  MapObstacleDef,
  TerrainShape,
  WaterZoneDef,
  getLevelDimensions,
} from '../config/types';
import { CompiledGraph, RouteTable } from './pathfinding';

/**
 * Deterministic 32-bit FNV-1a string hash for per-map procedural detail seeding
 * so concrete seams, edge grime, and hairline cracks never flicker across frames.
 */
export function hashMapSeed(levelId: string, salt = 0): number {
  let h = (2166136261 ^ (salt >>> 0)) >>> 0;
  for (let i = 0; i < levelId.length; i++) {
    h ^= levelId.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Fast, deterministic Mulberry32 PRNG returning floats in [0, 1).
 */
export function createDeterministicRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function traceTerrainShape(
  ctx: CanvasRenderingContext2D,
  shape: TerrainShape
): void {
  ctx.beginPath();
  if (shape.kind === 'rect') {
    ctx.rect(shape.x, shape.y, shape.width, shape.height);
  } else if (shape.kind === 'circle') {
    ctx.arc(shape.x, shape.y, shape.radius, 0, Math.PI * 2);
  } else if (shape.points.length > 0) {
    ctx.moveTo(shape.points[0].x, shape.points[0].y);
    for (let i = 1; i < shape.points.length; i++) {
      ctx.lineTo(shape.points[i].x, shape.points[i].y);
    }
    ctx.closePath();
  }
}

export function getTerrainShapeCenter(shape: TerrainShape): { x: number; y: number } {
  if (shape.kind === 'rect') {
    return { x: shape.x + shape.width * 0.5, y: shape.y + shape.height * 0.5 };
  }
  if (shape.kind === 'circle') {
    return { x: shape.x, y: shape.y };
  }
  let sx = 0;
  let sy = 0;
  for (const p of shape.points) {
    sx += p.x;
    sy += p.y;
  }
  const n = Math.max(1, shape.points.length);
  return { x: sx / n, y: sy / n };
}

/**
 * Renders the Proving Ground / Test Room blueprint ticks, subtle perimeter ruler marks,
 * and corner registration brackets onto the cached static terrain canvas.
 */
function renderProvingGroundFloor(
  g: CanvasRenderingContext2D,
  level: LevelDef,
  pal: CanvasThemePalette,
  mapW: number,
  mapH: number
): void {
  g.save();

  // Outer perimeter tactical border + subtle inset blueprint hairline
  g.strokeStyle = pal.perimeterStroke;
  g.lineWidth = 1.5;
  g.strokeRect(4, 4, mapW - 8, mapH - 8);

  g.strokeStyle = pal.provingTick;
  g.lineWidth = 1;
  g.setLineDash([4, 8]);
  g.strokeRect(12, 12, mapW - 24, mapH - 24);
  g.setLineDash([]);

  // Faint blueprint '+' registration ticks at 100u buildable-floor intersections
  g.strokeStyle = pal.provingTick;
  g.lineWidth = 1;
  g.beginPath();
  for (let gx = 100; gx <= mapW - 100; gx += 100) {
    for (let gy = 100; gy <= mapH - 100; gy += 100) {
      g.moveTo(gx - 3.5, gy);
      g.lineTo(gx + 3.5, gy);
      g.moveTo(gx, gy - 3.5);
      g.lineTo(gx, gy + 3.5);
    }
  }
  // Tiny perimeter ruler ticks every 50u along all 4 edges
  for (let rx = 50; rx < mapW; rx += 50) {
    const len = rx % 100 === 0 ? 5.5 : 3;
    g.moveTo(rx, 4);
    g.lineTo(rx, 4 + len);
    g.moveTo(rx, mapH - 4);
    g.lineTo(rx, mapH - 4 - len);
  }
  for (let ry = 50; ry < mapH; ry += 50) {
    const len = ry % 100 === 0 ? 5.5 : 3;
    g.moveTo(4, ry);
    g.lineTo(4 + len, ry);
    g.moveTo(mapW - 4, ry);
    g.lineTo(mapW - 4 - len, ry);
  }
  g.stroke();

  // Crisp subtle corner registration brackets (L-marks + tiny fiducial dots)
  const pad = 16;
  const arm = 14;
  const corners: [number, number, number, number][] = [
    [pad, pad, 1, 1],
    [mapW - pad, pad, -1, 1],
    [pad, mapH - pad, 1, -1],
    [mapW - pad, mapH - pad, -1, -1],
  ];
  g.strokeStyle = pal.provingCornerMark;
  g.fillStyle = pal.provingCornerMark;
  g.lineWidth = 1.6;
  g.beginPath();
  for (const [cx, cy, dx, dy] of corners) {
    g.moveTo(cx, cy + dy * arm);
    g.lineTo(cx, cy);
    g.lineTo(cx + dx * arm, cy);
  }
  g.stroke();
  for (const [cx, cy, dx, dy] of corners) {
    g.beginPath();
    g.arc(cx + dx * 5.5, cy + dy * 5.5, 1.35, 0, Math.PI * 2);
    g.fill();
  }

  // Faint blueprint sector stencil in top-left margin with size grade
  const sizeTag = level.mapSizeLabel ? ` · ${level.mapSizeLabel.toUpperCase()}` : '';
  const presetTag = level.blockingPresetLabel ? ` · ${level.blockingPresetLabel.toUpperCase()}` : '';
  const seedTag = level.generatorSeedCode ? ` · ${level.generatorSeedCode}` : '';
  const sectorTag = level.isGenerated
    ? `PG // GEN${sizeTag}${presetTag}${seedTag}`
    : `PG // S-${String(level.index + 1).padStart(2, '0')}${sizeTag}`;
  g.font = 'bold 9px "JetBrains Mono", ui-monospace, monospace';
  g.fillStyle = pal.provingCornerMark;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.fillText(sectorTag, 24, 21);

  g.restore();
}

/**
 * Renders Water Zones with a stepped shoreline bank rim, inner depth shelf,
 * and subtle theme-aware concentric ripple / hatch linework.
 */
function renderWaterZones(
  g: CanvasRenderingContext2D,
  waterZones: readonly WaterZoneDef[],
  pal: CanvasThemePalette,
  mapW: number,
  mapH: number
): void {
  for (const wz of waterZones) {
    g.save();

    // Outer recessed shoreline bank lip (stepped concrete/earth rim)
    traceTerrainShape(g, wz.shape);
    g.lineJoin = 'round';
    g.strokeStyle = pal.waterBankOuter;
    g.lineWidth = 8;
    g.stroke();

    // Mid stepped bank ledge
    g.strokeStyle = pal.waterStroke;
    g.lineWidth = 3.2;
    g.stroke();

    // Water body fill
    g.fillStyle = pal.waterFill;
    g.fill();

    // Clipped interior: stepped inner shoreline contour + concentric ripples / hatch
    g.clip();

    // Inner stepped shoreline rim highlight
    traceTerrainShape(g, wz.shape);
    g.strokeStyle = pal.waterBankInner;
    g.lineWidth = 6;
    g.stroke();

    g.strokeStyle = pal.waterRipple;
    g.lineWidth = 1.25;

    if (wz.shape.kind === 'circle') {
      const { x, y, radius } = wz.shape;
      // Subtle concentric ripple rings stepping inward from the bank
      for (let r = radius - 10; r >= 12; r -= 14) {
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.stroke();
      }
      // Delicate diagonal wave hatch ticks inside the basin
      g.beginPath();
      for (let wy = y - radius + 12; wy < y + radius - 8; wy += 16) {
        for (let wx = x - radius + 8; wx < x + radius - 14; wx += 34) {
          g.moveTo(wx, wy);
          g.quadraticCurveTo(wx + 8, wy - 2.6, wx + 16, wy);
        }
      }
      g.stroke();
    } else if (wz.shape.kind === 'rect') {
      const { x, y, width, height } = wz.shape;
      // Stepped inset depth rectangles
      for (let inset = 8; inset <= 22; inset += 11) {
        if (width - inset * 2 > 14 && height - inset * 2 > 14) {
          g.strokeRect(
            x + inset,
            y + inset,
            width - inset * 2,
            height - inset * 2
          );
        }
      }
      // Subtle horizontal wave hatch strokes inside the canal/basin
      g.beginPath();
      for (let wy = y + 14; wy < y + height - 8; wy += 16) {
        const stagger = ((Math.round(wy) / 16) % 2) * 18;
        for (let wx = x + 10 + stagger; wx < x + width - 18; wx += 42) {
          g.moveTo(wx, wy);
          g.quadraticCurveTo(wx + 9, wy - 2.8, wx + 18, wy);
        }
      }
      g.stroke();
    } else {
      // Polygon water zone: wave hatch linework
      g.beginPath();
      for (let wy = 14; wy < mapH; wy += 17) {
        for (let wx = 8; wx < mapW; wx += 40) {
          g.moveTo(wx, wy);
          g.quadraticCurveTo(wx + 9, wy - 3, wx + 18, wy);
        }
      }
      g.stroke();
    }

    g.restore();
  }
}

/**
 * Renders bevelled concrete/asphalt track lanes with outer/inner kerb trim,
 * expansion joint seams, deterministic edge grime/cracks, light dashed center markings,
 * reinforced junction plates, and faint spawn-opening directional flow arrows.
 */
function renderDetailedTracks(
  g: CanvasRenderingContext2D,
  level: LevelDef,
  graph: CompiledGraph,
  routeTable: RouteTable,
  pal: CanvasThemePalette
): void {
  const edges = graph.edges;
  const blockedMask = routeTable.blockedEdgeMask;

  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // Pass 1: Recessed outer ground shadow lip under kerbs
  g.strokeStyle = pal.roadRecess;
  g.lineWidth = 46;
  g.beginPath();
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    g.moveTo(e.ax, e.ay);
    g.lineTo(e.bx, e.by);
  }
  g.stroke();

  // Pass 2: Outer concrete kerb / shoulder body
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    const blocked = blockedMask[i] === 1;
    g.strokeStyle = blocked ? pal.roadOuterBlocked : pal.roadOuter;
    g.lineWidth = 42;
    g.beginPath();
    g.moveTo(e.ax, e.ay);
    g.lineTo(e.bx, e.by);
    g.stroke();
  }

  // Pass 3: Subtle outer kerb bevel trim highlight
  g.strokeStyle = pal.roadKerbTrim;
  g.lineWidth = 36.5;
  g.beginPath();
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    g.moveTo(e.ax, e.ay);
    g.lineTo(e.bx, e.by);
  }
  g.stroke();

  // Pass 4: Inner asphalt/concrete lane surface
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    const blocked = blockedMask[i] === 1;
    g.strokeStyle = blocked ? pal.roadInnerBlocked : pal.roadInner;
    g.lineWidth = 34;
    g.beginPath();
    g.moveTo(e.ax, e.ay);
    g.lineTo(e.bx, e.by);
    g.stroke();
  }

  // Pass 5: Crisp parallel inner kerb edge trim lines + perpendicular expansion joint seams
  // + deterministic seeded edge grime & hairline cracks
  g.lineCap = 'butt';
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    const rng = createDeterministicRng(hashMapSeed(level.id, i * 131 + 17));
    const trimStart = Math.min(18, e.length * 0.12);
    const trimEnd = Math.max(trimStart, e.length - Math.min(18, e.length * 0.12));

    if (trimEnd > trimStart + 6) {
      // Subtle parallel shoulder trim lines (±14.5u from centerline)
      g.strokeStyle = pal.roadKerbTrim;
      g.lineWidth = 1;
      g.beginPath();
      for (const side of [-14.5, 14.5]) {
        const ox = e.nx * side;
        const oy = e.ny * side;
        g.moveTo(e.ax + e.ux * trimStart + ox, e.ay + e.uy * trimStart + oy);
        g.lineTo(e.ax + e.ux * trimEnd + ox, e.ay + e.uy * trimEnd + oy);
      }
      g.stroke();
    }

    // Subtle transverse expansion joint seams every ~48u along the slab
    g.strokeStyle = pal.roadSeam;
    g.lineWidth = 1.1;
    g.beginPath();
    const seamSpacing = 46 + Math.round(rng() * 8);
    for (let d = 28; d < e.length - 26; d += seamSpacing) {
      const px = e.ax + e.ux * d;
      const py = e.ay + e.uy * d;
      g.moveTo(px - e.nx * 16, py - e.ny * 16);
      g.lineTo(px + e.nx * 16, py + e.ny * 16);
    }
    g.stroke();

    // Deterministic faint edge grime & hairline surface cracks (never flickers)
    const detailCount = Math.max(1, Math.min(6, Math.floor(e.length / 68)));
    g.strokeStyle = pal.roadGrime;
    g.fillStyle = pal.roadGrime;
    g.lineWidth = 1;
    for (let k = 0; k < detailCount; k++) {
      const d = 24 + rng() * Math.max(4, e.length - 48);
      const side = rng() < 0.5 ? -1 : 1;
      const lateral = side * (11.5 + rng() * 4.2);
      const gx = e.ax + e.ux * d + e.nx * lateral;
      const gy = e.ay + e.uy * d + e.ny * lateral;

      // Subtle elongated shoulder scuff / grime patch
      g.save();
      g.translate(gx, gy);
      g.rotate(Math.atan2(e.uy, e.ux));
      g.beginPath();
      g.ellipse(0, 0, 5 + rng() * 5, 1.4 + rng() * 1.1, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // Occasional delicate hairline concrete crack branching inward from the kerb
      if (rng() < 0.55) {
        const cd = 26 + rng() * Math.max(4, e.length - 52);
        const cSide = rng() < 0.5 ? -1 : 1;
        const sx = e.ax + e.ux * cd + e.nx * (cSide * 15.5);
        const sy = e.ay + e.uy * cd + e.ny * (cSide * 15.5);
        const midX = sx + e.ux * (rng() * 8 - 4) - e.nx * (cSide * (4 + rng() * 3.5));
        const midY = sy + e.uy * (rng() * 8 - 4) - e.ny * (cSide * (4 + rng() * 3.5));
        const endX = midX + e.ux * (rng() * 7 - 3.5) - e.nx * (cSide * (2.5 + rng() * 3));
        const endY = midY + e.uy * (rng() * 7 - 3.5) - e.ny * (cSide * (2.5 + rng() * 3));
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(midX, midY);
        g.lineTo(endX, endY);
        g.stroke();
      }
    }
  }

  // Pass 6: Light dashed center markings
  g.lineCap = 'round';
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    const blocked = blockedMask[i] === 1;
    g.save();
    g.setLineDash([9, 13]);
    g.strokeStyle = blocked ? pal.roadDashBlocked : pal.roadDash;
    g.lineWidth = 1.9;
    g.beginPath();
    g.moveTo(e.ax, e.ay);
    g.lineTo(e.bx, e.by);
    g.stroke();
    g.restore();
  }

  // Pass 7: Reinforced junction pads (smoothly caps multi-lane seams & dashes)
  for (const node of graph.nodes) {
    if (node.kind !== 'junction') continue;
    g.save();
    g.fillStyle = pal.junctionFill;
    g.beginPath();
    g.arc(node.x, node.y, 17.5, 0, Math.PI * 2);
    g.fill();

    // Crisp outer kerb ring + faint inner expansion ring
    g.strokeStyle = pal.junctionStroke;
    g.lineWidth = 1.6;
    g.stroke();

    g.strokeStyle = pal.roadSeam;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(node.x, node.y, 12.2, 0, Math.PI * 2);
    g.stroke();

    // Subtle cross-seam ticks
    g.beginPath();
    g.moveTo(node.x - 4.5, node.y);
    g.lineTo(node.x + 4.5, node.y);
    g.moveTo(node.x, node.y - 4.5);
    g.lineTo(node.x, node.y + 4.5);
    g.stroke();
    g.restore();
  }

  // Pass 8: Faint painted directional flow arrows along lane openings leaving each Spawn Gate
  g.strokeStyle = pal.roadDash;
  g.lineWidth = 1.8;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  for (const spawnIdx of graph.spawnNodeIndices) {
    const sNode = graph.nodes[spawnIdx];
    for (const edgeIdx of sNode.incidentEdges) {
      const e = edges[edgeIdx];
      const forward = e.fromIdx === spawnIdx;
      const ux = forward ? e.ux : -e.ux;
      const uy = forward ? e.uy : -e.uy;
      const nx = -uy;
      const ny = ux;
      for (const dist of [42, 62]) {
        if (dist > e.length - 18) continue;
        const cx = sNode.x + ux * dist;
        const cy = sNode.y + uy * dist;
        g.moveTo(cx - ux * 5 - nx * 5.5, cy - uy * 5 - ny * 5.5);
        g.lineTo(cx + ux * 4.5, cy + uy * 4.5);
        g.lineTo(cx - ux * 5 + nx * 5.5, cy - uy * 5 + ny * 5.5);
      }
    }
  }
  g.stroke();

  g.restore();
}

/**
 * Renders low obstacles (shoot-over cover: supply crates, blast craters, rubble)
 * with subtle ground shadow and bevel detail.
 */
function renderLowObstacle(
  g: CanvasRenderingContext2D,
  obs: MapObstacleDef,
  pal: CanvasThemePalette
): void {
  g.save();

  // Subtle low ground shadow
  g.save();
  g.translate(2.5, 3);
  traceTerrainShape(g, obs.shape);
  g.fillStyle = pal.roadRecess;
  g.fill();
  g.restore();

  traceTerrainShape(g, obs.shape);
  g.fillStyle = pal.lowObsFill;
  g.fill();
  g.strokeStyle = pal.lowObsStroke;
  g.lineWidth = 1.6;
  g.setLineDash([4, 3]);
  g.stroke();
  g.setLineDash([]);

  if (obs.shape.kind === 'rect') {
    const { x, y, width, height } = obs.shape;
    // Directional top-left catchlight
    g.strokeStyle = pal.coverHighlight;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x + 1.5, y + height - 2);
    g.lineTo(x + 1.5, y + 1.5);
    g.lineTo(x + width - 2, y + 1.5);
    g.stroke();

    // Crate bracing lines
    g.strokeStyle = pal.lowObsDetail;
    g.lineWidth = 1.2;
    g.strokeRect(x + 4.5, y + 4.5, width - 9, height - 9);
    g.beginPath();
    g.moveTo(x + 4.5, y + 4.5);
    g.lineTo(x + width - 4.5, y + height - 4.5);
    g.moveTo(x + width - 4.5, y + 4.5);
    g.lineTo(x + 4.5, y + height - 4.5);
    g.stroke();
  } else {
    const { x, y, radius } = obs.shape;
    g.strokeStyle = pal.lowObsDetail;
    g.lineWidth = 1.25;
    g.beginPath();
    g.arc(x, y, radius * 0.62, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(x, y, radius * 0.3, 0, Math.PI * 2);
    g.stroke();
  }

  g.restore();
}

/**
 * Renders Tall LOS Cover / Bunkers as solid bevelled 3D concrete/steel terrain
 * with directional edge highlight, recessed shadow rim, diagonal warning hatch,
 * corner rivet/bolt dots, and crisp LOS badge.
 * Shared between the offscreen terrain cache and live foreground pass above Pyro cones.
 */
export function renderTallCoverObstacle(
  g: CanvasRenderingContext2D,
  obs: MapObstacleDef,
  pal: CanvasThemePalette
): void {
  g.save();

  // 1. Directional elevated drop shadow
  g.save();
  g.translate(5, 6);
  traceTerrainShape(g, obs.shape);
  g.fillStyle = pal.tallObsShadow;
  g.fill();
  g.restore();

  // 2. Main armored wall slab fill + crisp outer border
  traceTerrainShape(g, obs.shape);
  g.fillStyle = pal.tallObsFill;
  g.fill();
  g.strokeStyle = pal.tallObsStroke;
  g.lineWidth = 2.2;
  g.stroke();

  // 3. Bevelled 3D edge highlights & recessed inner armor plate
  if (obs.shape.kind === 'rect') {
    const { x, y, width, height } = obs.shape;
    // Top-left directional catchlight
    g.strokeStyle = pal.coverHighlight;
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(x + 1.5, y + height - 1.5);
    g.lineTo(x + 1.5, y + 1.5);
    g.lineTo(x + width - 1.5, y + 1.5);
    g.stroke();

    // Bottom-right bevel shade
    g.strokeStyle = pal.coverShadowRim;
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(x + width - 1.5, y + 2);
    g.lineTo(x + width - 1.5, y + height - 1.5);
    g.lineTo(x + 2, y + height - 1.5);
    g.stroke();

    // Inset top armor plate
    if (width > 16 && height > 16) {
      g.strokeStyle = pal.coverShadowRim;
      g.lineWidth = 1;
      g.strokeRect(x + 5, y + 5, width - 10, height - 10);
    }
  } else {
    const { x, y, radius } = obs.shape;
    // Top-left directional rim highlight arc
    g.strokeStyle = pal.coverHighlight;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y, Math.max(2, radius - 1.6), Math.PI * 0.85, Math.PI * 1.85);
    g.stroke();

    // Bottom-right bevel shade arc
    g.strokeStyle = pal.coverShadowRim;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y, Math.max(2, radius - 1.6), -Math.PI * 0.15, Math.PI * 0.85);
    g.stroke();

    // Inner recessed bunker cap ring
    if (radius > 12) {
      g.strokeStyle = pal.coverShadowRim;
      g.lineWidth = 1.1;
      g.beginPath();
      g.arc(x, y, radius - 5.5, 0, Math.PI * 2);
      g.stroke();
    }
  }

  // 4. Clipped high-wall diagonal hatch inside the bevelled cover plate
  g.save();
  traceTerrainShape(g, obs.shape);
  g.clip();
  g.strokeStyle = pal.tallObsHatch;
  g.lineWidth = 1.8;
  g.beginPath();
  const bounds =
    obs.shape.kind === 'rect'
      ? {
          minX: obs.shape.x,
          minY: obs.shape.y,
          maxX: obs.shape.x + obs.shape.width,
          maxY: obs.shape.y + obs.shape.height,
        }
      : {
          minX: obs.shape.x - obs.shape.radius,
          minY: obs.shape.y - obs.shape.radius,
          maxX: obs.shape.x + obs.shape.radius,
          maxY: obs.shape.y + obs.shape.radius,
        };
  for (
    let d = bounds.minX - (bounds.maxY - bounds.minY);
    d <= bounds.maxX;
    d += 12
  ) {
    g.moveTo(d, bounds.maxY);
    g.lineTo(d + (bounds.maxY - bounds.minY), bounds.minY);
  }
  g.stroke();
  g.restore();

  // 5. Crisp corner rivet / anchor bolt dots
  const drawRivet = (rx: number, ry: number) => {
    g.fillStyle = pal.coverShadowRim;
    g.beginPath();
    g.arc(rx + 0.6, ry + 0.7, 1.75, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = pal.coverRivet;
    g.beginPath();
    g.arc(rx, ry, 1.5, 0, Math.PI * 2);
    g.fill();
  };

  if (obs.shape.kind === 'rect') {
    const { x, y, width, height } = obs.shape;
    const inset = 5.5;
    if (width >= 20 && height >= 20) {
      drawRivet(x + inset, y + inset);
      drawRivet(x + width - inset, y + inset);
      drawRivet(x + inset, y + height - inset);
      drawRivet(x + width - inset, y + height - inset);
    }
  } else {
    const { x, y, radius } = obs.shape;
    const boltR = Math.max(8, radius - 4.8);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      drawRivet(x + Math.cos(a) * boltR, y + Math.sin(a) * boltR);
    }
  }

  // 6. Crisp high-contrast "LOS" badge
  const c = getTerrainShapeCenter(obs.shape);
  g.fillStyle = pal.tallObsBadgeBg;
  g.fillRect(c.x - 16, c.y - 6, 32, 12);
  g.strokeStyle = pal.tallObsStroke;
  g.lineWidth = 0.8;
  g.strokeRect(c.x - 16, c.y - 6, 32, 12);
  g.fillStyle = pal.tallObsBadgeText;
  g.font = 'bold 8px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('LOS', c.x, c.y + 0.5);

  g.restore();
}

/**
 * Renders Spawn Gates with crisp painted hazard chevron striping around each entry collar
 * and an entry chevron oriented along the spawn's actual outgoing lane vector.
 */
function renderSpawnGates(
  g: CanvasRenderingContext2D,
  graph: CompiledGraph,
  pal: CanvasThemePalette
): void {
  for (const spawnIdx of graph.spawnNodeIndices) {
    const n = graph.nodes[spawnIdx];

    // Determine outgoing lane direction so spawn arrows always point into the lane
    let dirX = 1;
    let dirY = 0;
    if (n.incidentEdges.length > 0) {
      const e = graph.edges[n.incidentEdges[0]];
      const forward = e.fromIdx === spawnIdx;
      dirX = forward ? e.ux : -e.ux;
      dirY = forward ? e.uy : -e.uy;
    }
    const angle = Math.atan2(dirY, dirX);

    g.save();
    g.translate(n.x, n.y);

    // Outer recessed collar shadow
    g.fillStyle = pal.roadRecess;
    g.beginPath();
    g.arc(0, 0, 30.5, 0, Math.PI * 2);
    g.fill();

    // Painted hazard chevron ring (annulus r=22.5..29)
    g.save();
    g.beginPath();
    g.arc(0, 0, 29, 0, Math.PI * 2);
    g.arc(0, 0, 22.5, 0, Math.PI * 2, true);
    g.clip('evenodd');

    g.fillStyle = pal.spawnHazardDark;
    g.fillRect(-32, -32, 64, 64);

    g.rotate(angle - Math.PI * 0.25);
    g.fillStyle = pal.spawnHazardLight;
    for (let sx = -44; sx <= 44; sx += 11) {
      g.fillRect(sx, -36, 5.2, 72);
    }
    g.restore();

    // Crisp outer rim stroke around hazard ring
    g.strokeStyle = pal.coverShadowRim;
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(0, 0, 29, 0, Math.PI * 2);
    g.stroke();

    // Recessed spawn portal interior
    g.fillStyle = pal.spawnFill;
    g.beginPath();
    g.arc(0, 0, 22.5, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#ef4444';
    g.lineWidth = 2.4;
    g.stroke();

    // Directional spawn chevron oriented along the lane
    g.rotate(angle);
    g.fillStyle = '#ef4444';
    g.beginPath();
    g.moveTo(9.5, 0);
    g.lineTo(-5.5, -8.2);
    g.lineTo(-2.5, 0);
    g.lineTo(-5.5, 8.2);
    g.closePath();
    g.fill();

    g.restore();
  }
}

/**
 * Renders the Core / Base Bastion with a reinforced recessed pad, anchor bolts,
 * double concentric armor ring, and faceted hexagonal core emblem.
 */
function renderCoreBastion(
  g: CanvasRenderingContext2D,
  graph: CompiledGraph,
  pal: CanvasThemePalette
): void {
  for (const baseIdx of graph.baseNodeIndices) {
    const n = graph.nodes[baseIdx];
    g.save();
    g.translate(n.x, n.y);

    // 1. Outer recessed concrete foundation shadow
    g.fillStyle = pal.roadRecess;
    g.beginPath();
    g.arc(0, 0, 41, 0, Math.PI * 2);
    g.fill();

    // 2. Reinforced octagonal apron framing the Core
    g.fillStyle = pal.corePadOuter;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * 39;
      const py = Math.sin(a) * 39;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    g.strokeStyle = pal.coverHighlight;
    g.lineWidth = 1.4;
    g.stroke();

    // 3. Recessed luminous containment groove ring
    g.strokeStyle = pal.corePadRecess;
    g.lineWidth = 3.5;
    g.beginPath();
    g.arc(0, 0, 33.5, 0, Math.PI * 2);
    g.stroke();

    // 4. 8 perimeter anchor bolts on the reinforced apron
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const bx = Math.cos(a) * 35.2;
      const by = Math.sin(a) * 35.2;
      g.fillStyle = pal.coverShadowRim;
      g.beginPath();
      g.arc(bx + 0.5, by + 0.6, 1.7, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = pal.coverRivet;
      g.beginPath();
      g.arc(bx, by, 1.4, 0, Math.PI * 2);
      g.fill();
    }

    // 5. Core inner bastion plate
    g.fillStyle = pal.baseFill;
    g.beginPath();
    g.arc(0, 0, 30, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#10b981';
    g.lineWidth = 2.8;
    g.stroke();

    // Subtle inner reticle ticks
    g.strokeStyle = pal.corePadRecess;
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(0, 0, 22, 0, Math.PI * 2);
    g.stroke();

    // 6. Central emerald hexagonal core emblem with crisp highlight bevel
    g.fillStyle = '#10b981';
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 14;
      const py = Math.sin(a) * 14;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();

    g.fillStyle = 'rgba(236, 253, 245, 0.42)';
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 7.2;
      const py = Math.sin(a) * 7.2;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();

    g.restore();
  }
}

/**
 * Renders the full static tactical map terrain onto an offscreen canvas context.
 * Called ONLY when a map loads, barricades change, or the active theme switches,
 * keeping steady-state 60 FPS rendering at a single drawImage blit.
 */
export function renderStaticMapTerrain(
  g: CanvasRenderingContext2D,
  level: LevelDef,
  graph: CompiledGraph,
  routeTable: RouteTable,
  pal: CanvasThemePalette
): void {
  const { width: mapW, height: mapH } = getLevelDimensions(level);
  g.clearRect(0, 0, mapW, mapH);

  // 0. Proving Ground / Test Room floor blueprint ticks & corner registration marks
  renderProvingGroundFloor(g, level, pal, mapW, mapH);

  // 1. Water Zones (under roads so bridges cleanly span rivers/canals)
  renderWaterZones(g, level.waterZones, pal, mapW, mapH);

  // 2. Layered procedural track lanes (kerbs, seams, deterministic grime, dashes, junctions, flow arrows)
  renderDetailedTracks(g, level, graph, routeTable, pal);

  // 3. Map Obstacles (low cover + bevelled 3D tall LOS bunkers)
  for (const obs of level.mapObstacles) {
    if (obs.kind === 'tall') {
      renderTallCoverObstacle(g, obs, pal);
    } else {
      renderLowObstacle(g, obs, pal);
    }
  }

  // 4. Spawn Gates (painted hazard chevron collar + lane-oriented entry chevron)
  renderSpawnGates(g, graph, pal);

  // 5. Core / Base Bastion (reinforced octagonal recessed pad + anchor bolts + core hex)
  renderCoreBastion(g, graph, pal);
}
