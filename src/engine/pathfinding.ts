import { LevelDef } from '../config/types';

export interface CompiledEdge {
  index: number;
  id: string;
  fromIdx: number;
  toIdx: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  length: number;
  ux: number;
  uy: number;
  nx: number; // unit perpendicular normal for lane width jitter
  ny: number;
}

export interface CompiledNode {
  index: number;
  id: string;
  x: number;
  y: number;
  kind: 'spawn' | 'junction' | 'base';
  incidentEdges: number[];
}

export interface CompiledGraph {
  nodes: CompiledNode[];
  edges: CompiledEdge[];
  nodeIndexById: Record<string, number>;
  edgeIndexById: Record<string, number>;
  spawnNodeIndices: number[];
  baseNodeIndices: number[];
}

export interface DirectedEdgeOption {
  edgeIdx: number;
  forward: boolean; // true: fromIdx -> toIdx, false: toIdx -> fromIdx
  targetNodeIdx: number;
  /** Pure unweighted topological distance to base via this edge. */
  totalDist: number;
  /** Heat-weighted distance to base via this edge (used for dynamic routing). */
  weightedDist: number;
  /** Optional active Lure/Bait attraction (0..1) on this immediate outgoing edge. */
  lureWeight?: number;
}

export interface RouteTable {
  /** Pure unweighted shortest distance from each node to Base (anti-oscillation anchor). */
  distToBase: Float32Array;
  /** Heat-weighted shortest distance from each node to Base. */
  weightedDistToBase: Float32Array;
  optionsByNode: DirectedEdgeOption[][];
  blockedEdgeMask: Uint8Array;
  allSpawnsConnected: boolean;
  disconnectedSpawns: string[];
}

export interface BarricadeValidationResult {
  valid: boolean;
  reason: string | null;
  route: RouteTable | null;
}

/**
 * Zero-GC Dynamic Horde Pathing Heat Field (`v0.9.3-alpha`).
 * Stores flat Float32Arrays per graph edge for Horde Trail (slight attraction)
 * and Danger Heat (temporary kill-zone avoidance), plus reusable Dijkstra scratch buffers.
 */
export interface HordeHeatField {
  readonly edgeCount: number;
  readonly nodeCount: number;
  readonly trailHeat: Float32Array;
  /** Subtle bait/lure pull emitted by upgraded Spike & Slime traps (0..1). */
  readonly lureHeat: Float32Array;
  /** Persistent kill-zone avoidance heat used by pathing (decays over 8–12s). */
  readonly dangerHeat: Float32Array;
  /** Fast-fading visual ground-scorch heat rendered on Canvas (clears in ~2–3s). */
  readonly visualDangerHeat: Float32Array;
  // Reusable scratch buffers for zero-GC weighted route refreshes
  readonly visitedScratch: Uint8Array;
}

export type DangerHeatKillKind = 'normal' | 'mortar' | 'thermal_detonation' | 'boss';

/** Maximum trail-heat cost discount (10%): subtle pack-following mentality without collapsing lanes. */
export const MAX_TRAIL_COST_DISCOUNT = 0.1;
/** Maximum lure-heat cost discount (16%): gently biases zombies toward baited Spike/Slime trap lanes. */
export const MAX_LURE_COST_DISCOUNT = 0.16;
/** Maximum danger-heat cost penalty (44%): pushes incoming swarms onto open alternate lanes without loops. */
export const MAX_DANGER_COST_PENALTY = 0.44;
/** Minimum allowed edge cost multiplier so weighted edges always stay strictly positive. */
export const MIN_EDGE_COST_MULT = 0.75;
/** Periodic throttled refresh cadence for weighted routing (seconds). */
export const ROUTE_HEAT_REFRESH_INTERVAL = 0.45;

export const TRAIL_HEAT_STEP_RATE = 0.024;
export const DANGER_HEAT_KILL_BUMP: Record<DangerHeatKillKind, number> = {
  normal: 0.085,
  mortar: 0.17,
  thermal_detonation: 0.22,
  boss: 0.28,
};

/**
 * Pre-allocates a flat typed-array HordeHeatField for a compiled graph (zero per-frame allocations).
 */
export function createHordeHeatField(graph: CompiledGraph): HordeHeatField {
  return {
    edgeCount: graph.edges.length,
    nodeCount: graph.nodes.length,
    trailHeat: new Float32Array(graph.edges.length),
    lureHeat: new Float32Array(graph.edges.length),
    dangerHeat: new Float32Array(graph.edges.length),
    visualDangerHeat: new Float32Array(graph.edges.length),
    visitedScratch: new Uint8Array(graph.nodes.length),
  };
}

export function resetHordeHeatField(field: HordeHeatField): void {
  field.trailHeat.fill(0);
  field.lureHeat.fill(0);
  field.dangerHeat.fill(0);
  field.visualDangerHeat.fill(0);
}

/**
 * Slightly boosts Horde Trail heat as zombies traverse an edge.
 */
export function boostTrailHeat(
  field: HordeHeatField,
  edgeIdx: number,
  amount: number
): void {
  if (edgeIdx < 0 || edgeIdx >= field.edgeCount || amount <= 0) return;
  const next = field.trailHeat[edgeIdx] + amount;
  field.trailHeat[edgeIdx] = next > 1 ? 1 : next;
}

/**
 * Refreshes Lure/Bait attraction heat on a baited Spike Strip or Slime Strip edge.
 * Kept strictly in [0, 1] and clamped in cost computation so it never causes loops.
 */
export function setLureHeat(
  field: HordeHeatField,
  edgeIdx: number,
  level: number
): void {
  if (edgeIdx < 0 || edgeIdx >= field.edgeCount) return;
  const clamped = level < 0 ? 0 : level > 1 ? 1 : level;
  if (clamped > field.lureHeat[edgeIdx]) {
    field.lureHeat[edgeIdx] = clamped;
  }
}

/**
 * Boosts Danger Heat when a zombie dies on an edge (extra weight for Mortar & Thermal Detonation),
 * updating both the 8–12s pathing heat and the faster 2–3s visual ground-scorch heat.
 */
export function boostDangerHeat(
  field: HordeHeatField,
  edgeIdx: number,
  kind: DangerHeatKillKind = 'normal'
): void {
  if (edgeIdx < 0 || edgeIdx >= field.edgeCount) return;
  const bump = DANGER_HEAT_KILL_BUMP[kind] ?? DANGER_HEAT_KILL_BUMP.normal;
  const next = field.dangerHeat[edgeIdx] + bump;
  field.dangerHeat[edgeIdx] = next > 1 ? 1 : next;
  const nextVis = field.visualDangerHeat[edgeIdx] + bump * 1.1;
  field.visualDangerHeat[edgeIdx] = nextVis > 1 ? 1 : nextVis;
}

/**
 * Gently decays all heat layers every simulation tick (zero GC).
 * - trailHeat fades from 1.0 -> 0 in ~6 seconds.
 * - lureHeat fades quickly (~2.5s) once a baited trap is sold or undone.
 * - dangerHeat (pathing) fades from 1.0 -> <0.08 around 9s and clears to 0 around 10.5s (8-12s window).
 * - visualDangerHeat (Canvas scorch tint) fades smoothly from 1.0 -> 0 in ~2.4 seconds (2-3s window).
 */
export function decayHordeHeatField(field: HordeHeatField, dt: number): void {
  if (dt <= 0) return;
  const trailFactor = Math.exp(-0.32 * dt);
  const trailFloor = 0.018 * dt;
  const lureFactor = Math.exp(-0.9 * dt);
  const lureFloor = 0.14 * dt;
  const dangerFactor = Math.exp(-0.18 * dt);
  const dangerFloor = 0.026 * dt;
  const visualDangerFactor = Math.exp(-0.92 * dt);
  const visualDangerFloor = 0.12 * dt;

  const trail = field.trailHeat;
  const lure = field.lureHeat;
  const danger = field.dangerHeat;
  const visDanger = field.visualDangerHeat;
  const len = field.edgeCount;
  for (let i = 0; i < len; i++) {
    const t = trail[i];
    if (t > 0) {
      const nt = t * trailFactor - trailFloor;
      trail[i] = nt > 0 ? nt : 0;
    }
    const l = lure[i];
    if (l > 0) {
      const nl = l * lureFactor - lureFloor;
      lure[i] = nl > 0 ? nl : 0;
    }
    const d = danger[i];
    if (d > 0) {
      const nd = d * dangerFactor - dangerFloor;
      danger[i] = nd > 0 ? nd : 0;
    }
    const vd = visDanger[i];
    if (vd > 0) {
      const nvd = vd * visualDangerFactor - visualDangerFloor;
      visDanger[i] = nvd > 0 ? nvd : 0;
    }
  }
}

/**
 * Computes the bounded effective traversal cost of an edge given current heat values.
 * Strictly clamped to [edge.length * MIN_EDGE_COST_MULT, edge.length * (1 + MAX_DANGER_COST_PENALTY)]
 * so edge weights remain strictly positive and bounded.
 */
export function computeEffectiveEdgeCost(
  baseLength: number,
  trailHeat: number,
  dangerHeat: number,
  lureHeat = 0
): number {
  const clampedTrail = trailHeat < 0 ? 0 : trailHeat > 1 ? 1 : trailHeat;
  const clampedDanger = dangerHeat < 0 ? 0 : dangerHeat > 1 ? 1 : dangerHeat;
  const clampedLure = lureHeat < 0 ? 0 : lureHeat > 1 ? 1 : lureHeat;
  const rawMult =
    1 +
    clampedDanger * MAX_DANGER_COST_PENALTY -
    clampedTrail * MAX_TRAIL_COST_DISCOUNT -
    clampedLure * MAX_LURE_COST_DISCOUNT;
  const mult = rawMult < MIN_EDGE_COST_MULT ? MIN_EDGE_COST_MULT : rawMult;
  return baseLength * mult;
}

export function compileLevelGraph(level: LevelDef): CompiledGraph {
  const nodeIndexById: Record<string, number> = {};
  const spawnNodeIndices: number[] = [];
  const baseNodeIndices: number[] = [];

  const nodes: CompiledNode[] = level.nodes.map((n, idx) => {
    nodeIndexById[n.id] = idx;
    if (n.kind === 'spawn') spawnNodeIndices.push(idx);
    if (n.kind === 'base') baseNodeIndices.push(idx);
    return {
      index: idx,
      id: n.id,
      x: n.x,
      y: n.y,
      kind: n.kind,
      incidentEdges: [],
    };
  });

  const edgeIndexById: Record<string, number> = {};
  const edges: CompiledEdge[] = level.edges.map((e, idx) => {
    edgeIndexById[e.id] = idx;
    const fromIdx = nodeIndexById[e.from];
    const toIdx = nodeIndexById[e.to];
    const a = nodes[fromIdx];
    const b = nodes[toIdx];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    a.incidentEdges.push(idx);
    b.incidentEdges.push(idx);
    return {
      index: idx,
      id: e.id,
      fromIdx,
      toIdx,
      ax: a.x,
      ay: a.y,
      bx: b.x,
      by: b.y,
      length,
      ux,
      uy,
      nx: -uy,
      ny: ux,
    };
  });

  return {
    nodes,
    edges,
    nodeIndexById,
    edgeIndexById,
    spawnNodeIndices,
    baseNodeIndices,
  };
}

/**
 * Runs O(V^2) reverse Dijkstra into `outDist` using optional heat weights.
 */
function runReverseDijkstra(
  graph: CompiledGraph,
  blockedEdgeMask: Uint8Array,
  outDist: Float32Array,
  visited: Uint8Array,
  heatField?: HordeHeatField | null
): void {
  const nodeCount = graph.nodes.length;
  outDist.fill(Infinity);
  visited.fill(0);

  for (let i = 0; i < graph.baseNodeIndices.length; i++) {
    outDist[graph.baseNodeIndices[i]] = 0;
  }

  for (let iter = 0; iter < nodeCount; iter++) {
    let bestNode = -1;
    let bestDist = Infinity;
    for (let i = 0; i < nodeCount; i++) {
      if (!visited[i] && outDist[i] < bestDist) {
        bestDist = outDist[i];
        bestNode = i;
      }
    }
    if (bestNode === -1 || !Number.isFinite(bestDist)) break;
    visited[bestNode] = 1;

    const incident = graph.nodes[bestNode].incidentEdges;
    for (let k = 0; k < incident.length; k++) {
      const edgeIdx = incident[k];
      if (blockedEdgeMask[edgeIdx]) continue;
      const edge = graph.edges[edgeIdx];
      const neighbor = edge.fromIdx === bestNode ? edge.toIdx : edge.fromIdx;
      const edgeCost = heatField
        ? computeEffectiveEdgeCost(
            edge.length,
            heatField.trailHeat[edgeIdx],
            heatField.dangerHeat[edgeIdx],
            heatField.lureHeat[edgeIdx]
          )
        : edge.length;
      const cand = bestDist + edgeCost;
      if (cand < outDist[neighbor]) {
        outDist[neighbor] = cand;
      }
    }
  }
}

/**
 * Computes shortest paths from every node to the Base using reverse Dijkstra
 * over open (non-barricaded) edges, optionally incorporating Horde Trail & Danger Heat.
 *
 * Anti-Oscillation Guard:
 * Every outgoing option MUST strictly decrease unweighted topological `distToBase`
 * (`distToBase[neighbor] < distToBase[node] - 0.5`), guaranteeing a strict forward DAG
 * where no amount of trail, lure, or danger heat can ever induce backward movement or loops.
 */
export function computeRouteTable(
  graph: CompiledGraph,
  blockedEdgeIds: Set<string>,
  heatField?: HordeHeatField | null
): RouteTable {
  const nodeCount = graph.nodes.length;
  const edgeCount = graph.edges.length;
  const blockedEdgeMask = new Uint8Array(edgeCount);

  for (let i = 0; i < edgeCount; i++) {
    if (blockedEdgeIds.has(graph.edges[i].id)) {
      blockedEdgeMask[i] = 1;
    }
  }

  const distToBase = new Float32Array(nodeCount);
  const weightedDistToBase = new Float32Array(nodeCount);
  const visited = heatField ? heatField.visitedScratch : new Uint8Array(nodeCount);

  // Pass 1: Pure topological unweighted shortest path (anti-oscillation anchor)
  runReverseDijkstra(graph, blockedEdgeMask, distToBase, visited, null);

  // Pass 2: Heat-weighted shortest path (or direct copy if no heat field)
  if (heatField) {
    runReverseDijkstra(graph, blockedEdgeMask, weightedDistToBase, visited, heatField);
  } else {
    weightedDistToBase.set(distToBase);
  }

  // Build valid outgoing options per node that strictly make forward topological progress.
  const optionsByNode: DirectedEdgeOption[][] = new Array(nodeCount);
  for (let i = 0; i < nodeCount; i++) {
    const opts: DirectedEdgeOption[] = [];
    const nodeDist = distToBase[i];
    if (Number.isFinite(nodeDist) && nodeDist > 0) {
      const incident = graph.nodes[i].incidentEdges;
      for (let k = 0; k < incident.length; k++) {
        const edgeIdx = incident[k];
        if (blockedEdgeMask[edgeIdx]) continue;
        const edge = graph.edges[edgeIdx];
        const forward = edge.fromIdx === i;
        const neighbor = forward ? edge.toIdx : edge.fromIdx;
        const nDist = distToBase[neighbor];
        // Strict Anti-Oscillation Guard: target node MUST be strictly closer to Base topologically
        if (Number.isFinite(nDist) && nDist < nodeDist - 0.5) {
          const edgeCost = heatField
            ? computeEffectiveEdgeCost(
                edge.length,
                heatField.trailHeat[edgeIdx],
                heatField.dangerHeat[edgeIdx],
                heatField.lureHeat[edgeIdx]
              )
            : edge.length;
          const nWeighted = weightedDistToBase[neighbor];
          opts.push({
            edgeIdx,
            forward,
            targetNodeIdx: neighbor,
            totalDist: edge.length + nDist,
            weightedDist: edgeCost + nWeighted,
            lureWeight: heatField ? heatField.lureHeat[edgeIdx] : 0,
          });
        }
      }
      opts.sort((a, b) => a.weightedDist - b.weightedDist || a.totalDist - b.totalDist);
    }
    optionsByNode[i] = opts;
  }

  const disconnectedSpawns: string[] = [];
  for (const spawnIdx of graph.spawnNodeIndices) {
    if (!Number.isFinite(distToBase[spawnIdx])) {
      disconnectedSpawns.push(graph.nodes[spawnIdx].id);
    }
  }

  return {
    distToBase,
    weightedDistToBase,
    optionsByNode,
    blockedEdgeMask,
    allSpawnsConnected: disconnectedSpawns.length === 0,
    disconnectedSpawns,
  };
}

/**
 * In-place zero-GC refresh of an existing RouteTable's heat-weighted distances
 * and option ordering (called on a throttled interval while barricades are unchanged).
 */
export function refreshRouteTableWeightsInPlace(
  graph: CompiledGraph,
  route: RouteTable,
  heatField: HordeHeatField
): void {
  runReverseDijkstra(
    graph,
    route.blockedEdgeMask,
    route.weightedDistToBase,
    heatField.visitedScratch,
    heatField
  );

  const nodeCount = graph.nodes.length;
  for (let i = 0; i < nodeCount; i++) {
    const opts = route.optionsByNode[i];
    const len = opts.length;
    if (len === 0) continue;
    for (let k = 0; k < len; k++) {
      const opt = opts[k];
      const edge = graph.edges[opt.edgeIdx];
      const edgeCost = computeEffectiveEdgeCost(
        edge.length,
        heatField.trailHeat[opt.edgeIdx],
        heatField.dangerHeat[opt.edgeIdx],
        heatField.lureHeat[opt.edgeIdx]
      );
      opt.weightedDist = edgeCost + route.weightedDistToBase[opt.targetNodeIdx];
      opt.lureWeight = heatField.lureHeat[opt.edgeIdx];
    }
    // Insertion sort on <= 4 outgoing edges (zero-GC, faster than Array.prototype.sort)
    for (let a = 1; a < len; a++) {
      const cur = opts[a];
      let b = a - 1;
      while (
        b >= 0 &&
        (opts[b].weightedDist > cur.weightedDist ||
          (opts[b].weightedDist === cur.weightedDist && opts[b].totalDist > cur.totalDist))
      ) {
        opts[b + 1] = opts[b];
        b--;
      }
      opts[b + 1] = cur;
    }
  }
}

/**
 * Explicit unweighted BFS reachability check from every Base node across open edges.
 * Guarantees we never falsely block a valid Trap Blueprint activation when any clear detour remains.
 */
export function areAllSpawnsReachableBfs(
  graph: CompiledGraph,
  blockedEdgeMask: Uint8Array
): boolean {
  const nodeCount = graph.nodes.length;
  if (nodeCount === 0) return true;
  const visited = new Uint8Array(nodeCount);
  const queue = new Int32Array(nodeCount);
  let head = 0;
  let tail = 0;

  for (const baseIdx of graph.baseNodeIndices) {
    if (baseIdx >= 0 && baseIdx < nodeCount && !visited[baseIdx]) {
      visited[baseIdx] = 1;
      queue[tail++] = baseIdx;
    }
  }

  while (head < tail) {
    const u = queue[head++];
    const inc = graph.nodes[u].incidentEdges;
    for (let i = 0; i < inc.length; i++) {
      const edgeIdx = inc[i];
      if (blockedEdgeMask[edgeIdx] === 1) continue;
      const edge = graph.edges[edgeIdx];
      const v = edge.fromIdx === u ? edge.toIdx : edge.fromIdx;
      if (!visited[v]) {
        visited[v] = 1;
        queue[tail++] = v;
      }
    }
  }

  for (const spawnIdx of graph.spawnNodeIndices) {
    if (!visited[spawnIdx]) return false;
  }
  return true;
}

/**
 * Hard Maze Rule validator: simulates activating a Trap Blueprint into a blocking
 * structure and ensures every spawn node still retains at least one open path to the Base.
 * Ignores unknown/stale edge IDs and never falsely rejects edges that are already blocked.
 */
export function validateBarricadePlacement(
  graph: CompiledGraph,
  currentBlockedEdgeIds: Set<string>,
  newBlockedEdges: string[],
  heatField?: HordeHeatField | null
): BarricadeValidationResult {
  const validNewEdges = newBlockedEdges.filter(
    (eid) => graph.edgeIndexById[eid] !== undefined
  );
  const simulated = new Set<string>();
  for (const eid of currentBlockedEdgeIds) {
    if (graph.edgeIndexById[eid] !== undefined) {
      simulated.add(eid);
    }
  }

  // Already blocked in the current valid layout -> activating/keeping it cannot break reachability
  const addsNewBlock = validNewEdges.some((eid) => !simulated.has(eid));
  for (const eid of validNewEdges) {
    simulated.add(eid);
  }

  const route = computeRouteTable(graph, simulated, heatField);
  const bfsOpen = areAllSpawnsReachableBfs(graph, route.blockedEdgeMask);
  if (addsNewBlock && (!route.allSpawnsConnected || !bfsOpen)) {
    return {
      valid: false,
      reason: 'Cannot block all paths!',
      route: null,
    };
  }
  if (!route.allSpawnsConnected || !bfsOpen) {
    return {
      valid: false,
      reason: 'Cannot block all paths!',
      route: null,
    };
  }
  return {
    valid: true,
    reason: null,
    route,
  };
}

/**
 * Picks an open forward outgoing edge from a node with Multi-Lane Fork Splitting.
 *
 * - `squadBias`: deterministic lane-preference index assigned per spawning sub-group
 *   so fresh waves naturally split into readable parallel streams across 2-4 lanes
 *   instead of collapsing into a single line.
 * - `seed`: per-enemy deterministic tie-break / slight jitter.
 * - Respects heat-weighted distances: when a lane's Danger Heat builds up significantly,
 *   its weighted cost exceeds the squad affinity band and incoming squads divert to
 *   safer alternate lanes automatically.
 */
export function pickNextDirectedEdge(
  route: RouteTable,
  nodeIdx: number,
  seed: number,
  squadBias?: number
): DirectedEdgeOption | null {
  const opts = route.optionsByNode[nodeIdx];
  if (!opts || opts.length === 0) return null;
  if (opts.length === 1) return opts[0];

  const bestWeighted = opts[0].weightedDist;
  // Branches within 22% of the lowest weighted cost are viable fork candidates
  const maxViable = bestWeighted * 1.22;

  let eligibleCount = 1;
  for (let i = 1; i < opts.length; i++) {
    if (opts[i].weightedDist <= maxViable) {
      eligibleCount++;
    } else {
      break;
    }
  }

  if (eligibleCount === 1) {
    return opts[0];
  }

  // Deterministic squad preference + subtle individual jitter among viable branches:
  // A squad's preferred branch gets a ~9% affinity discount (enough to split evenly
  // across parallel corridors of similar length, but cleanly overridden once Danger Heat
  // raises a kill-zone corridor's cost by >12-15%).
  const biasSlot =
    squadBias !== undefined
      ? Math.abs(squadBias) % eligibleCount
      : Math.abs(seed) % eligibleCount;

  // Map preferred slot stably by edgeIdx order so heat sorting doesn't flip squad identity randomly
  let bestChoice = opts[0];
  let bestScore = Infinity;

  for (let i = 0; i < eligibleCount; i++) {
    const opt = opts[i];
    // Collision-free ordinal rank by edgeIdx (0..eligibleCount-1) so every viable branch maps to a unique squadBias slot
    let ordinalSlot = 0;
    for (let j = 0; j < eligibleCount; j++) {
      if (opts[j].edgeIdx < opt.edgeIdx) ordinalSlot++;
    }
    const isPreferred = ordinalSlot === biasSlot;
    const squadFactor = isPreferred ? 0.905 : 1.0;
    // Active trap lure (Acoustic Bait / Scent Lure) gently overrides fork splitting to draw nearby squads in
    const lureW = opt.lureWeight ?? 0;
    const clampedLure = lureW < 0 ? 0 : lureW > 1 ? 1 : lureW;
    const lureFactor = 1 - clampedLure * 0.14;
    // Tiny deterministic individual jitter (±1.8%) prevents robotic lockstep
    const jitterHash = ((seed * 31 + opt.edgeIdx * 17) & 255) / 255;
    const jitterFactor = 0.982 + jitterHash * 0.036;
    const score = opt.weightedDist * squadFactor * lureFactor * jitterFactor;
    if (score < bestScore) {
      bestScore = score;
      bestChoice = opt;
    }
  }

  return bestChoice;
}
