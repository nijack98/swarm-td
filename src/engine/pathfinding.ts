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
  totalDist: number;
}

export interface RouteTable {
  distToBase: Float32Array;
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
 * Computes shortest weighted paths from every node to the Base using reverse
 * Dijkstra/BFS over all open (non-barricaded) edges.
 */
export function computeRouteTable(
  graph: CompiledGraph,
  blockedEdgeIds: Set<string>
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
  distToBase.fill(Infinity);
  const visited = new Uint8Array(nodeCount);

  for (const baseIdx of graph.baseNodeIndices) {
    distToBase[baseIdx] = 0;
  }

  // Graph has <= 32 nodes, so O(V^2) Dijkstra is ultra-fast and allocation-free.
  for (let iter = 0; iter < nodeCount; iter++) {
    let bestNode = -1;
    let bestDist = Infinity;
    for (let i = 0; i < nodeCount; i++) {
      if (!visited[i] && distToBase[i] < bestDist) {
        bestDist = distToBase[i];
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
      const cand = bestDist + edge.length;
      if (cand < distToBase[neighbor]) {
        distToBase[neighbor] = cand;
      }
    }
  }

  // Build valid outgoing options per node that make progress toward the Base.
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
        if (Number.isFinite(nDist) && nDist < nodeDist - 0.5) {
          opts.push({
            edgeIdx,
            forward,
            targetNodeIdx: neighbor,
            totalDist: edge.length + nDist,
          });
        }
      }
      opts.sort((a, b) => a.totalDist - b.totalDist);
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
    optionsByNode,
    blockedEdgeMask,
    allSpawnsConnected: disconnectedSpawns.length === 0,
    disconnectedSpawns,
  };
}

/**
 * Hard Maze Rule validator: simulates placing a barricade and ensures
 * every spawn node still retains an open path to the Base.
 */
export function validateBarricadePlacement(
  graph: CompiledGraph,
  currentBlockedEdgeIds: Set<string>,
  newBlockedEdges: string[]
): BarricadeValidationResult {
  const simulated = new Set<string>(currentBlockedEdgeIds);
  for (const eid of newBlockedEdges) {
    simulated.add(eid);
  }
  const route = computeRouteTable(graph, simulated);
  if (!route.allSpawnsConnected) {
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
 * Picks an open outgoing edge from a node. When multiple near-optimal open
 * paths exist (within 18% of shortest), enemies fan out naturally across them.
 */
export function pickNextDirectedEdge(
  route: RouteTable,
  nodeIdx: number,
  seed: number
): DirectedEdgeOption | null {
  const opts = route.optionsByNode[nodeIdx];
  if (!opts || opts.length === 0) return null;
  if (opts.length === 1) return opts[0];
  const bestDist = opts[0].totalDist;
  let eligibleCount = 1;
  for (let i = 1; i < opts.length; i++) {
    if (opts[i].totalDist <= bestDist * 1.18) {
      eligibleCount++;
    } else {
      break;
    }
  }
  const pick = Math.abs(seed) % eligibleCount;
  return opts[pick];
}
