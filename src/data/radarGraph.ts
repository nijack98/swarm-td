import { BiomePackDef } from '../config/types';
import { RoadmapJourneyNode, getCurrentRoadmapNode } from './roadmap';

export type RadarNodeState = 'shipped' | 'current' | 'up_next' | 'locked';

export interface RadarGraphNode {
  id: string;
  index: number;
  x: number;
  y: number;
  state: RadarNodeState;
  isCurrent: boolean;
  milestone: RoadmapJourneyNode;
}

export interface RadarGraphEdge {
  fromId: string;
  toId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  completed: boolean;
}

export interface RoadmapRadarGraph {
  width: number;
  height: number;
  nodes: RadarGraphNode[];
  edges: RadarGraphEdge[];
  currentNodeId: string;
}

const ROADMAP_LANES = [76, 196, 108, 220] as const;
const ROADMAP_START_X = 96;
const ROADMAP_END_X = 96;
const ROADMAP_STEP_X = 160;
const ROADMAP_HEIGHT = 296;

/**
 * Pure graph adapter transforming ordered Roadmap milestones into a staggered
 * spatial radar map. Zero DOM dependencies so tests can run directly in Node.
 */
export function buildRoadmapRadarGraph(
  nodes: readonly RoadmapJourneyNode[],
  currentVersion: string
): RoadmapRadarGraph {
  if (nodes.length === 0) {
    return {
      width: ROADMAP_START_X + ROADMAP_END_X,
      height: ROADMAP_HEIGHT,
      nodes: [],
      edges: [],
      currentNodeId: '',
    };
  }

  const currentMilestone = getCurrentRoadmapNode(nodes, currentVersion);
  const currentNodeId = currentMilestone?.id ?? nodes[0].id;

  const graphNodes: RadarGraphNode[] = nodes.map((milestone, index) => {
    const isCurrent = milestone.id === currentNodeId;
    let state: RadarNodeState;
    if (isCurrent) {
      state = 'current';
    } else if (milestone.status === 'shipped') {
      state = 'shipped';
    } else if (milestone.status === 'up_next' || milestone.status === 'in_progress') {
      state = 'up_next';
    } else {
      state = 'locked';
    }

    return {
      id: milestone.id,
      index,
      x: ROADMAP_START_X + index * ROADMAP_STEP_X,
      y: ROADMAP_LANES[index % ROADMAP_LANES.length],
      state,
      isCurrent,
      milestone,
    };
  });

  const edges: RadarGraphEdge[] = [];
  for (let i = 0; i < graphNodes.length - 1; i++) {
    const from = graphNodes[i];
    const to = graphNodes[i + 1];
    edges.push({
      fromId: from.id,
      toId: to.id,
      x1: from.x,
      y1: from.y,
      x2: to.x,
      y2: to.y,
      completed:
        from.state === 'shipped' && (to.state === 'shipped' || to.state === 'current'),
    });
  }

  const width =
    ROADMAP_START_X + Math.max(0, graphNodes.length - 1) * ROADMAP_STEP_X + ROADMAP_END_X;

  return {
    width,
    height: ROADMAP_HEIGHT,
    nodes: graphNodes,
    edges,
    currentNodeId,
  };
}

export interface BiomeReconNode {
  id: string;
  index: number;
  x: number;
  y: number;
  pack: BiomePackDef;
}

export interface BiomeReconEdge {
  fromId: string;
  toId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface BiomeReconGraph {
  width: number;
  height: number;
  nodes: BiomeReconNode[];
  edges: BiomeReconEdge[];
}

const BIOME_LANES = [66, 152, 86, 168] as const;
const BIOME_START_X = 88;
const BIOME_END_X = 88;
const BIOME_STEP_X = 136;
const BIOME_HEIGHT = 232;

/**
 * Pure graph adapter turning every planned (`!playable`) biome pack from
 * `BIOME_PACKS` verbatim into a staggered Sector Recon Radar topology.
 */
export function buildBiomeReconGraph(
  biomes: readonly BiomePackDef[]
): BiomeReconGraph {
  const planned = biomes.filter((b) => !b.playable);
  if (planned.length === 0) {
    return {
      width: BIOME_START_X + BIOME_END_X,
      height: BIOME_HEIGHT,
      nodes: [],
      edges: [],
    };
  }

  const nodes: BiomeReconNode[] = planned.map((pack, index) => ({
    id: pack.id,
    index,
    x: BIOME_START_X + index * BIOME_STEP_X,
    y: BIOME_LANES[index % BIOME_LANES.length],
    pack,
  }));

  const edges: BiomeReconEdge[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const from = nodes[i];
    const to = nodes[i + 1];
    edges.push({
      fromId: from.id,
      toId: to.id,
      x1: from.x,
      y1: from.y,
      x2: to.x,
      y2: to.y,
    });
  }

  const width =
    BIOME_START_X + Math.max(0, nodes.length - 1) * BIOME_STEP_X + BIOME_END_X;

  return {
    width,
    height: BIOME_HEIGHT,
    nodes,
    edges,
  };
}
