import { buildTacticalSectorWaves } from '../config/levels';
import type { CanvasThemePalette } from '../config/themes';
import type {
  BarricadeSlotDef,
  BlockingFreedom,
  BlockingPresetLabel,
  EnemyArchetype,
  GeneratorBlockingPreset,
  LaneEdge,
  LaneNode,
  LevelDef,
  MapObstacleDef,
  MapSize,
  MapSizeLabel,
  TerrainShape,
  WaterZoneDef,
} from '../config/types';
import {
  BASE_NODE_RADIUS,
  PATH_HALF_WIDTH,
  SPAWN_NODE_RADIUS,
  circleInsideShape,
  circleIntersectsShape,
  validateTowerPlacement,
} from './mapGeometry';
import {
  createDeterministicRng,
  getTerrainShapeCenter,
  renderStaticMapTerrain,
} from './mapRenderer';
import {
  CompiledGraph,
  compileLevelGraph,
  computeRouteTable,
  pickNextDirectedEdge,
  validateBarricadePlacement,
} from './pathfinding';

export interface MapGeneratorOptions {
  size: MapSize;
  blockingFreedom: GeneratorBlockingPreset;
  includeWater: boolean;
  includeCover: boolean;
  seed?: number;
}

export interface MapValidationResult {
  valid: boolean;
  errors: string[];
}

type LayoutArchetype =
  | 'corridor_braid'
  | 'diamond_plaza'
  | 'switchback_channels'
  | 'central_bastion';

interface SizeSpec {
  width: number;
  height: number;
  label: MapSizeLabel;
}

interface PresetSpec {
  blockingFreedom: BlockingFreedom;
  presetLabel: BlockingPresetLabel;
  freedomLabel: string;
  waveTier: number;
  startingCash: number;
  enemyHpMultiplier: number;
  enemySpeedMultiplier: number;
  killRewardMultiplier: number;
  waveClearBonus: number;
  waveHpScalePerWave: number;
  waveSpeedScalePerWave: number;
  baseHp: number;
  index: number;
  finalBoss: EnemyArchetype;
  secondaryBoss?: EnemyArchetype;
  waveCount: number;
  speedParSeconds: number;
  endlessBiomassThreshold: number;
}

const SIZE_SPECS: Record<MapSize, SizeSpec> = {
  small: { width: 840, height: 540, label: 'Small' },
  medium: { width: 1040, height: 640, label: 'Medium' },
  large: { width: 1360, height: 840, label: 'Large' },
};

const PRESET_SPECS: Record<GeneratorBlockingPreset, PresetSpec> = {
  open: {
    blockingFreedom: 'high',
    presetLabel: 'Open',
    freedomLabel: 'Open (High blocking freedom)',
    waveTier: 1,
    startingCash: 330,
    enemyHpMultiplier: 0.95,
    enemySpeedMultiplier: 0.96,
    killRewardMultiplier: 1.15,
    waveClearBonus: 42,
    waveHpScalePerWave: 0.14,
    waveSpeedScalePerWave: 0.014,
    baseHp: 20,
    index: 0,
    finalBoss: 'boss_juggernaut',
    waveCount: 8,
    speedParSeconds: 185,
    endlessBiomassThreshold: 220,
  },
  mixed: {
    blockingFreedom: 'mixed',
    presetLabel: 'Mixed',
    freedomLabel: 'Mixed (Partial lane blocking)',
    waveTier: 3,
    startingCash: 350,
    enemyHpMultiplier: 1.25,
    enemySpeedMultiplier: 1.08,
    killRewardMultiplier: 1.0,
    waveClearBonus: 50,
    waveHpScalePerWave: 0.16,
    waveSpeedScalePerWave: 0.017,
    baseHp: 16,
    index: 4,
    finalBoss: 'boss_breach_commander',
    waveCount: 8,
    speedParSeconds: 210,
    endlessBiomassThreshold: 320,
  },
  locked: {
    blockingFreedom: 'low',
    presetLabel: 'Locked',
    freedomLabel: 'Locked (Minimal blocking)',
    waveTier: 5,
    startingCash: 380,
    enemyHpMultiplier: 1.55,
    enemySpeedMultiplier: 1.15,
    killRewardMultiplier: 0.94,
    waveClearBonus: 58,
    waveHpScalePerWave: 0.18,
    waveSpeedScalePerWave: 0.019,
    baseHp: 15,
    index: 8,
    finalBoss: 'boss_siege_walker',
    secondaryBoss: 'boss_breach_commander',
    waveCount: 8,
    speedParSeconds: 235,
    endlessBiomassThreshold: 420,
  },
};

const NAME_PREFIXES = [
  'Braid',
  'Sector',
  'Bastion',
  'Grid',
  'Vault',
  'Relay',
  'Foundry',
  'Conduit',
  'Switchback',
  'Outpost',
];

const NAME_SUFFIXES = [
  'Alpha',
  'Vector',
  'Delta',
  'Sigma',
  'Cross',
  'Kilo',
  'Prime',
  'Nova',
  'Trench',
  'Spire',
];

const WAVE_NAME_SETS: Record<GeneratorBlockingPreset, string[]> = {
  open: [
    'Opening Probe',
    'Dual Push',
    'Flank Pressure',
    'Armored Column',
    'Hazmat Screen',
    'Shield Advance',
    'Heavy Surge',
    'Breach Boss',
  ],
  mixed: [
    'Initial Sweep',
    'Split Advance',
    'Rapid Runners',
    'Iron Wedge',
    'Toxic Wave',
    'Phalanx Push',
    'Siege Screen',
    'Command Surge',
  ],
  locked: [
    'Multi-Front Test',
    'Blitz Line',
    'Crossfire Rush',
    'Bunker Breakers',
    'Bio-Hazard Surge',
    'Shield Wall',
    'Overdrive Wave',
    'Final Gauntlet',
  ],
};

const GUNBOAT_RADIUS = 22;
const VULCAN_RADIUS = 16;

export function createRandomMapSeed(): number {
  return (
    (((Math.floor(Math.random() * 0x7fffffff) ^ (Date.now() & 0x7fffffff)) >>> 0) % 0x7fffffff) ||
    1337
  );
}

export function formatMapSeed(seed: number): string {
  const masked = (Math.abs(Math.floor(seed)) & 0xffff).toString(16).toUpperCase().padStart(4, '0');
  return `#${masked}`;
}

function normalizeSeed(seed?: number): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    const s = Math.abs(Math.floor(seed)) % 0x7fffffff;
    return s > 0 ? s : 1;
  }
  return createRandomMapSeed();
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function orientation(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number
): number {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

/** True if two open segments properly cross in their interiors. */
function segmentsProperlyCross(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): boolean {
  const eps = 1e-4;
  const o1 = orientation(ax, ay, bx, by, cx, cy);
  const o2 = orientation(ax, ay, bx, by, dx, dy);
  const o3 = orientation(cx, cy, dx, dy, ax, ay);
  const o4 = orientation(cx, cy, dx, dy, bx, by);
  return (
    ((o1 > eps && o2 < -eps) || (o1 < -eps && o2 > eps)) &&
    ((o3 > eps && o4 < -eps) || (o3 < -eps && o4 > eps))
  );
}

interface TopologyBuild {
  archetype: LayoutArchetype;
  nodes: LaneNode[];
  edges: LaneEdge[];
  laneCount: number;
  slotCandidateEdgeIds: string[];
  fullCutEdgeIds: string[];
  baseEntryEdgeIds: string[];
}

function buildCorridorBraid(
  width: number,
  height: number,
  size: MapSize,
  rng: () => number
): TopologyBuild {
  const lanes =
    size === 'small' ? (rng() < 0.45 ? 2 : 3) : size === 'medium' ? 3 : rng() < 0.5 ? 3 : 4;
  const padX = Math.round(width * 0.085);
  const padY = Math.round(height * 0.17);
  const cols = size === 'small' ? 3 : 4;
  const xStart = padX;
  const xBase = width - padX;
  const spanX = xBase - xStart;

  const colXs: number[] = [];
  for (let c = 1; c < cols; c++) {
    const jitter = (rng() - 0.5) * Math.min(24, spanX * 0.035);
    colXs.push(round1(xStart + (spanX * c) / cols + jitter));
  }

  const laneYs: number[] = [];
  const usableH = height - padY * 2;
  for (let l = 0; l < lanes; l++) {
    laneYs.push(round1(padY + (usableH * l) / (lanes - 1)));
  }

  const nodes: LaneNode[] = [];
  const edges: LaneEdge[] = [];
  const grid: string[][] = [];
  let edgeIdx = 0;
  const addEdge = (from: string, to: string): string => {
    const id = `e_${edgeIdx++}`;
    edges.push({ id, from, to });
    return id;
  };

  for (let l = 0; l < lanes; l++) {
    const row: string[] = [];
    const spawnId = `s_${l}`;
    const sy = round1(clamp(laneYs[l] + (rng() - 0.5) * 16, 64, height - 64));
    nodes.push({ id: spawnId, x: xStart, y: sy, kind: 'spawn' });
    row.push(spawnId);

    for (let c = 0; c < colXs.length; c++) {
      const id = `j_${l}_${c}`;
      const jy = round1(clamp(laneYs[l] + (rng() - 0.5) * 22, 62, height - 62));
      nodes.push({ id, x: colXs[c], y: jy, kind: 'junction' });
      row.push(id);
    }
    grid.push(row);
  }

  const baseId = 'base';
  nodes.push({
    id: baseId,
    x: xBase,
    y: round1(clamp(height * 0.5 + (rng() - 0.5) * 22, 90, height - 90)),
    kind: 'base',
  });

  const lastColEdges: string[] = [];
  const midColEdges: string[] = [];
  for (let l = 0; l < lanes; l++) {
    for (let c = 0; c < grid[l].length - 1; c++) {
      const eid = addEdge(grid[l][c], grid[l][c + 1]);
      if (c === grid[l].length - 2) midColEdges.push(eid);
    }
    lastColEdges.push(addEdge(grid[l][grid[l].length - 1], baseId));
  }

  // Non-crossing vertical cross-links between adjacent lanes (ensures single slots never soft-lock)
  for (let l = 0; l < lanes - 1; l++) {
    addEdge(grid[l][1], grid[l + 1][1]);
    if (grid[l].length >= 4 && (l % 2 === 0 || rng() < 0.75)) {
      addEdge(grid[l][2], grid[l + 1][2]);
    }
  }

  return {
    archetype: 'corridor_braid',
    nodes,
    edges,
    laneCount: lanes,
    slotCandidateEdgeIds: [...lastColEdges, ...midColEdges],
    fullCutEdgeIds: lastColEdges,
    baseEntryEdgeIds: lastColEdges,
  };
}

function buildDiamondPlaza(
  width: number,
  height: number,
  size: MapSize,
  rng: () => number
): TopologyBuild {
  const padX = Math.round(width * 0.085);
  const cy = height * 0.5;
  const dyOuter = Math.round(height * 0.31);
  const dyDiamond = Math.round(height * (size === 'small' ? 0.18 : 0.2));
  const dxDiamond = Math.round(width * 0.13);
  const hubX = round1(width * 0.49 + (rng() - 0.5) * 24);
  const jitter = (amp: number) => (rng() - 0.5) * amp;

  const nodes: LaneNode[] = [
    { id: 's_n', x: padX, y: round1(cy - dyOuter + jitter(14)), kind: 'spawn' },
    { id: 's_m', x: padX, y: round1(cy + jitter(14)), kind: 'spawn' },
    { id: 's_s', x: padX, y: round1(cy + dyOuter + jitter(14)), kind: 'spawn' },
    { id: 'bn_w', x: round1(width * 0.25), y: round1(cy - dyOuter * 0.92), kind: 'junction' },
    { id: 'bs_w', x: round1(width * 0.25), y: round1(cy + dyOuter * 0.92), kind: 'junction' },
    { id: 'p_w', x: round1(hubX - dxDiamond), y: round1(cy + jitter(12)), kind: 'junction' },
    { id: 'p_n', x: hubX, y: round1(cy - dyDiamond), kind: 'junction' },
    { id: 'p_s', x: hubX, y: round1(cy + dyDiamond), kind: 'junction' },
    { id: 'p_e', x: round1(hubX + dxDiamond), y: round1(cy + jitter(12)), kind: 'junction' },
    { id: 'bn_e', x: round1(width * 0.74), y: round1(cy - dyOuter * 0.88), kind: 'junction' },
    { id: 'bs_e', x: round1(width * 0.74), y: round1(cy + dyOuter * 0.88), kind: 'junction' },
    { id: 'base', x: width - padX, y: round1(cy), kind: 'base' },
  ];

  const edges: LaneEdge[] = [
    { id: 'e_sn_bnw', from: 's_n', to: 'bn_w' },
    { id: 'e_sn_pw', from: 'bn_w', to: 'p_w' },
    { id: 'e_bn_bypass', from: 'bn_w', to: 'bn_e' },
    { id: 'e_bne_base', from: 'bn_e', to: 'base' },

    { id: 'e_sm_pw', from: 's_m', to: 'p_w' },
    { id: 'e_pw_pn', from: 'p_w', to: 'p_n' },
    { id: 'e_pw_ps', from: 'p_w', to: 'p_s' },
    { id: 'e_pn_bne', from: 'p_n', to: 'bn_e' },
    { id: 'e_ps_bse', from: 'p_s', to: 'bs_e' },
    { id: 'e_pn_pe', from: 'p_n', to: 'p_e' },
    { id: 'e_ps_pe', from: 'p_s', to: 'p_e' },
    { id: 'e_pe_base', from: 'p_e', to: 'base' },

    { id: 'e_ss_bsw', from: 's_s', to: 'bs_w' },
    { id: 'e_ss_pw', from: 'bs_w', to: 'p_w' },
    { id: 'e_bs_bypass', from: 'bs_w', to: 'bs_e' },
    { id: 'e_bse_base', from: 'bs_e', to: 'base' },
  ];

  return {
    archetype: 'diamond_plaza',
    nodes,
    edges,
    laneCount: 3,
    slotCandidateEdgeIds: ['e_bne_base', 'e_pe_base', 'e_bse_base', 'e_bn_bypass', 'e_bs_bypass'],
    fullCutEdgeIds: ['e_bne_base', 'e_pe_base', 'e_bse_base'],
    baseEntryEdgeIds: ['e_bne_base', 'e_pe_base', 'e_bse_base'],
  };
}

function buildSwitchbackChannels(
  width: number,
  height: number,
  size: MapSize,
  rng: () => number
): TopologyBuild {
  const padX = Math.round(width * 0.085);
  const topY = Math.round(height * 0.17);
  const upperMidY = Math.round(height * 0.37);
  const lowerMidY = Math.round(height * 0.63);
  const botY = Math.round(height * 0.83);
  const cy = round1(height * 0.5);
  const j = (amp: number) => (rng() - 0.5) * amp;

  const x1 = round1(width * 0.24 + j(14));
  const x2 = round1(width * 0.44 + j(16));
  const x3 = round1(width * 0.65 + j(16));
  const x4 = round1(width * 0.8 + j(12));

  const nodes: LaneNode[] = [
    { id: 's_n', x: padX, y: round1(topY + j(10)), kind: 'spawn' },
    { id: 's_s', x: padX, y: round1(botY + j(10)), kind: 'spawn' },
    { id: 'n1', x: x1, y: topY, kind: 'junction' },
    { id: 'n2', x: x1, y: upperMidY, kind: 'junction' },
    { id: 'n3', x: x2, y: upperMidY, kind: 'junction' },
    { id: 'n4', x: x2, y: topY, kind: 'junction' },
    { id: 'n5', x: x3, y: topY, kind: 'junction' },
    { id: 'n6', x: x4, y: upperMidY, kind: 'junction' },

    { id: 's1', x: x1, y: botY, kind: 'junction' },
    { id: 's2', x: x1, y: lowerMidY, kind: 'junction' },
    { id: 's3', x: x2, y: lowerMidY, kind: 'junction' },
    { id: 's4', x: x2, y: botY, kind: 'junction' },
    { id: 's5', x: x3, y: botY, kind: 'junction' },
    { id: 's6', x: x4, y: lowerMidY, kind: 'junction' },

    { id: 'base', x: width - padX, y: cy, kind: 'base' },
  ];

  const edges: LaneEdge[] = [
    { id: 'e_sn_n1', from: 's_n', to: 'n1' },
    { id: 'e_n1_n2', from: 'n1', to: 'n2' },
    { id: 'e_n2_n3', from: 'n2', to: 'n3' },
    { id: 'e_n3_n4', from: 'n3', to: 'n4' },
    { id: 'e_n4_n5', from: 'n4', to: 'n5' },
    { id: 'e_n5_n6', from: 'n5', to: 'n6' },
    { id: 'e_n6_base', from: 'n6', to: 'base' },

    { id: 'e_ss_s1', from: 's_s', to: 's1' },
    { id: 'e_s1_s2', from: 's1', to: 's2' },
    { id: 'e_s2_s3', from: 's2', to: 's3' },
    { id: 'e_s3_s4', from: 's3', to: 's4' },
    { id: 'e_s4_s5', from: 's4', to: 's5' },
    { id: 'e_s5_s6', from: 's5', to: 's6' },
    { id: 'e_s6_base', from: 's6', to: 'base' },

    { id: 'e_x_1', from: 'n2', to: 's2' },
    { id: 'e_x_2', from: 'n3', to: 's3' },
    { id: 'e_x_3', from: 'n6', to: 's6' },
  ];

  if (size !== 'small') {
    nodes.push({ id: 'm1', x: x3, y: cy, kind: 'junction' });
    edges.push(
      { id: 'e_n3_m1', from: 'n3', to: 'm1' },
      { id: 'e_s3_m1', from: 's3', to: 'm1' },
      { id: 'e_m1_base', from: 'm1', to: 'base' }
    );
    return {
      archetype: 'switchback_channels',
      nodes,
      edges,
      laneCount: 3,
      slotCandidateEdgeIds: ['e_n6_base', 'e_m1_base', 'e_s6_base', 'e_n4_n5', 'e_s4_s5'],
      fullCutEdgeIds: ['e_n6_base', 'e_m1_base', 'e_s6_base'],
      baseEntryEdgeIds: ['e_n6_base', 'e_m1_base', 'e_s6_base'],
    };
  }

  return {
    archetype: 'switchback_channels',
    nodes,
    edges,
    laneCount: 2,
    slotCandidateEdgeIds: ['e_n6_base', 'e_s6_base', 'e_n2_n3', 'e_s2_s3'],
    fullCutEdgeIds: ['e_n6_base', 'e_s6_base'],
    baseEntryEdgeIds: ['e_n6_base', 'e_s6_base'],
  };
}

function buildCentralBastion(width: number, height: number, rng: () => number): TopologyBuild {
  const cx = round1(width * 0.5 + (rng() - 0.5) * 16);
  const cy = round1(height * 0.5 + (rng() - 0.5) * 12);
  const padX = Math.round(width * 0.08);
  const padY = Math.round(height * 0.12);
  const ringX = Math.round(width * 0.25);
  const ringY = Math.round(height * 0.27);
  const gateX = Math.round(width * 0.16);
  const gateY = Math.round(height * 0.19);

  const nodes: LaneNode[] = [
    { id: 's_nw', x: padX, y: padY, kind: 'spawn' },
    { id: 's_ne', x: width - padX, y: padY, kind: 'spawn' },
    { id: 's_sw', x: padX, y: height - padY, kind: 'spawn' },
    { id: 's_se', x: width - padX, y: height - padY, kind: 'spawn' },

    { id: 'r_nw', x: cx - ringX, y: cy - ringY, kind: 'junction' },
    { id: 'r_ne', x: cx + ringX, y: cy - ringY, kind: 'junction' },
    { id: 'r_sw', x: cx - ringX, y: cy + ringY, kind: 'junction' },
    { id: 'r_se', x: cx + ringX, y: cy + ringY, kind: 'junction' },

    { id: 'g_n', x: cx, y: cy - gateY, kind: 'junction' },
    { id: 'g_s', x: cx, y: cy + gateY, kind: 'junction' },
    { id: 'g_w', x: cx - gateX, y: cy, kind: 'junction' },
    { id: 'g_e', x: cx + gateX, y: cy, kind: 'junction' },

    { id: 'base', x: cx, y: cy, kind: 'base' },
  ];

  const edges: LaneEdge[] = [
    { id: 'e_snw_rnw', from: 's_nw', to: 'r_nw' },
    { id: 'e_sne_rne', from: 's_ne', to: 'r_ne' },
    { id: 'e_ssw_rsw', from: 's_sw', to: 'r_sw' },
    { id: 'e_sse_rse', from: 's_se', to: 'r_se' },

    { id: 'e_r_n_l', from: 'r_nw', to: 'g_n' },
    { id: 'e_r_n_r', from: 'g_n', to: 'r_ne' },
    { id: 'e_r_s_l', from: 'r_sw', to: 'g_s' },
    { id: 'e_r_s_r', from: 'g_s', to: 'r_se' },
    { id: 'e_r_w_t', from: 'r_nw', to: 'g_w' },
    { id: 'e_r_w_b', from: 'g_w', to: 'r_sw' },
    { id: 'e_r_e_t', from: 'r_ne', to: 'g_e' },
    { id: 'e_r_e_b', from: 'g_e', to: 'r_se' },

    { id: 'e_gn_base', from: 'g_n', to: 'base' },
    { id: 'e_gs_base', from: 'g_s', to: 'base' },
    { id: 'e_gw_base', from: 'g_w', to: 'base' },
    { id: 'e_ge_base', from: 'g_e', to: 'base' },
  ];

  return {
    archetype: 'central_bastion',
    nodes,
    edges,
    laneCount: 4,
    slotCandidateEdgeIds: ['e_gn_base', 'e_gs_base', 'e_gw_base', 'e_ge_base'],
    fullCutEdgeIds: ['e_gn_base', 'e_gs_base', 'e_gw_base', 'e_ge_base'],
    baseEntryEdgeIds: ['e_gn_base', 'e_gs_base', 'e_gw_base', 'e_ge_base'],
  };
}

function buildTopology(
  width: number,
  height: number,
  size: MapSize,
  rng: () => number,
  forcedArchetype?: LayoutArchetype
): TopologyBuild {
  const pool: LayoutArchetype[] =
    size === 'small'
      ? ['corridor_braid', 'diamond_plaza', 'switchback_channels']
      : ['corridor_braid', 'diamond_plaza', 'switchback_channels', 'central_bastion'];
  const pick = forcedArchetype ?? pool[Math.floor(rng() * pool.length)];
  const topo =
    pick === 'corridor_braid'
      ? buildCorridorBraid(width, height, size, rng)
      : pick === 'diamond_plaza'
      ? buildDiamondPlaza(width, height, size, rng)
      : pick === 'switchback_channels'
      ? buildSwitchbackChannels(width, height, size, rng)
      : buildCentralBastion(width, height, rng);

  if (rng() < 0.5) {
    for (const n of topo.nodes) {
      n.y = round1(height - n.y);
    }
  }
  return topo;
}

function makeSlotForEdge(
  id: string,
  edgeId: string,
  edges: LaneEdge[],
  nodeMap: Map<string, LaneNode>
): BarricadeSlotDef | null {
  const edge = edges.find((e) => e.id === edgeId);
  if (!edge) return null;
  const a = nodeMap.get(edge.from);
  const b = nodeMap.get(edge.to);
  if (!a || !b) return null;
  return {
    id,
    x: round1((a.x + b.x) * 0.5),
    y: round1((a.y + b.y) * 0.5),
    blocksEdges: [edge.id],
  };
}

function countOpenBaseEntries(
  graph: CompiledGraph,
  baseEntryEdgeIds: string[],
  blockedEdges: Set<string>
): number {
  const baseSet = new Set(graph.baseNodeIndices);
  let open = 0;
  const seen = new Set<string>();
  const candidates =
    baseEntryEdgeIds.length > 0
      ? baseEntryEdgeIds
      : graph.edges
          .filter((e) => baseSet.has(e.toIdx) || baseSet.has(e.fromIdx))
          .map((e) => e.id);
  for (const eid of candidates) {
    if (seen.has(eid)) continue;
    seen.add(eid);
    if (!blockedEdges.has(eid)) open++;
  }
  return open;
}

function assignBarricadeSlots(
  topo: TopologyBuild,
  preset: GeneratorBlockingPreset,
  rng: () => number,
  levelShell: LevelDef
): BarricadeSlotDef[] {
  const nodeMap = new Map(topo.nodes.map((n) => [n.id, n]));
  const graph = compileLevelGraph(levelShell);

  const buildFromEdgeIds = (ids: string[]): BarricadeSlotDef[] => {
    const out: BarricadeSlotDef[] = [];
    const seen = new Set<string>();
    for (const eid of ids) {
      if (seen.has(eid)) continue;
      seen.add(eid);
      const slot = makeSlotForEdge(`slot_${out.length}`, eid, topo.edges, nodeMap);
      if (slot) out.push(slot);
    }
    return out;
  };

  if (preset === 'open') {
    return buildFromEdgeIds(topo.fullCutEdgeIds.slice(0, 4));
  }

  const baseEntries = [...topo.baseEntryEdgeIds];
  const extras = topo.slotCandidateEdgeIds.filter((id) => !baseEntries.includes(id));
  for (let i = baseEntries.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [baseEntries[i], baseEntries[j]] = [baseEntries[j], baseEntries[i]];
  }
  const ordered = [...baseEntries, ...extras];

  if (preset === 'mixed') {
    // 2–3 slots; filling ALL slots simultaneously must leave all spawns connected
    const targetCount = Math.min(3, Math.max(2, baseEntries.length));
    const chosen: string[] = [];
    for (const eid of ordered) {
      if (chosen.length >= targetCount) break;
      const candidate = [...chosen, eid];
      if (validateBarricadePlacement(graph, new Set(), candidate).valid) {
        chosen.push(eid);
      }
    }
    return buildFromEdgeIds(chosen);
  }

  // locked: 1–2 slots; filling ALL slots keeps all spawns connected AND >=2 open base entries
  const desired = baseEntries.length >= 4 ? 2 : baseEntries.length >= 3 ? (rng() < 0.45 ? 2 : 1) : 1;
  const maxAllowed = Math.min(2, desired);
  const chosen: string[] = [];
  for (const eid of ordered) {
    if (chosen.length >= maxAllowed) break;
    const candidate = [...chosen, eid];
    if (!validateBarricadePlacement(graph, new Set(), candidate).valid) continue;
    if (countOpenBaseEntries(graph, topo.baseEntryEdgeIds, new Set(candidate)) >= 2) {
      chosen.push(eid);
    }
  }
  return buildFromEdgeIds(chosen);
}

function shapeWithinBounds(
  shape: TerrainShape,
  width: number,
  height: number,
  margin: number
): boolean {
  if (shape.kind === 'rect') {
    return (
      shape.x >= margin &&
      shape.y >= margin &&
      shape.x + shape.width <= width - margin &&
      shape.y + shape.height <= height - margin
    );
  }
  if (shape.kind === 'circle') {
    return (
      shape.x - shape.radius >= margin &&
      shape.y - shape.radius >= margin &&
      shape.x + shape.radius <= width - margin &&
      shape.y + shape.radius <= height - margin
    );
  }
  return shape.points.every(
    (p) => p.x >= margin && p.y >= margin && p.x <= width - margin && p.y <= height - margin
  );
}

function shapesTooClose(a: TerrainShape, b: TerrainShape, minGap: number): boolean {
  const ca = getTerrainShapeCenter(a);
  const cb = getTerrainShapeCenter(b);
  const approxR = (s: TerrainShape): number => {
    if (s.kind === 'circle') return s.radius;
    if (s.kind === 'rect') return Math.hypot(s.width, s.height) * 0.5;
    if (s.points.length === 0) return 0;
    return Math.max(...s.points.map((p) => Math.hypot(p.x - ca.x, p.y - ca.y)));
  };
  const d = Math.hypot(cb.x - ca.x, cb.y - ca.y);
  if (d > approxR(a) + approxR(b) + minGap) return false;
  if (a.kind === 'rect' && b.kind === 'rect') {
    return !(
      a.x + a.width + minGap <= b.x ||
      b.x + b.width + minGap <= a.x ||
      a.y + a.height + minGap <= b.y ||
      b.y + b.height + minGap <= a.y
    );
  }
  if (a.kind === 'circle' && b.kind === 'circle') {
    return d < a.radius + b.radius + minGap;
  }
  if (b.kind === 'circle') {
    return circleIntersectsShape(b.x, b.y, b.radius + minGap, a);
  }
  if (a.kind === 'circle') {
    return circleIntersectsShape(a.x, a.y, a.radius + minGap, b);
  }
  return d < approxR(a) + approxR(b) * 0.65 + minGap;
}

function shapeIntersectsRoadsOrPads(
  shape: TerrainShape,
  level: LevelDef,
  roadPadding: number
): boolean {
  const nodeMap = new Map(level.nodes.map((n) => [n.id, n]));
  const samplePts: { x: number; y: number }[] = [];

  for (const e of level.edges) {
    const a = nodeMap.get(e.from);
    const b = nodeMap.get(e.to);
    if (!a || !b) continue;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(2, Math.ceil(len / 10));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      samplePts.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }

  for (const pt of samplePts) {
    if (circleIntersectsShape(pt.x, pt.y, PATH_HALF_WIDTH + roadPadding, shape)) {
      return true;
    }
  }

  for (const n of level.nodes) {
    if (n.kind === 'junction') continue;
    const padR = n.kind === 'base' ? BASE_NODE_RADIUS : SPAWN_NODE_RADIUS;
    if (circleIntersectsShape(n.x, n.y, padR + roadPadding, shape)) {
      return true;
    }
  }

  return false;
}

function hasValidGunboatSpotInZone(zone: WaterZoneDef, level: LevelDef): boolean {
  const shape = zone.shape;
  const center = getTerrainShapeCenter(shape);
  let minX = center.x - 40;
  let maxX = center.x + 40;
  let minY = center.y - 40;
  let maxY = center.y + 40;

  if (shape.kind === 'rect') {
    minX = shape.x + GUNBOAT_RADIUS;
    maxX = shape.x + shape.width - GUNBOAT_RADIUS;
    minY = shape.y + GUNBOAT_RADIUS;
    maxY = shape.y + shape.height - GUNBOAT_RADIUS;
  } else if (shape.kind === 'circle') {
    const span = Math.max(0, shape.radius - GUNBOAT_RADIUS);
    minX = shape.x - span;
    maxX = shape.x + span;
    minY = shape.y - span;
    maxY = shape.y + span;
  } else if (shape.points.length > 0) {
    minX = Math.min(...shape.points.map((p) => p.x)) + GUNBOAT_RADIUS;
    maxX = Math.max(...shape.points.map((p) => p.x)) - GUNBOAT_RADIUS;
    minY = Math.min(...shape.points.map((p) => p.y)) + GUNBOAT_RADIUS;
    maxY = Math.max(...shape.points.map((p) => p.y)) - GUNBOAT_RADIUS;
  }

  const probeLevel: LevelDef = { ...level, waterZones: [zone], mapObstacles: [] };
  const step = 10;
  for (let x = minX; x <= maxX + 0.01; x += step) {
    for (let y = minY; y <= maxY + 0.01; y += step) {
      if (
        circleInsideShape(x, y, GUNBOAT_RADIUS, shape) &&
        validateTowerPlacement(x, y, GUNBOAT_RADIUS, 'water', probeLevel, []).valid
      ) {
        return true;
      }
    }
  }
  return validateTowerPlacement(center.x, center.y, GUNBOAT_RADIUS, 'water', probeLevel, []).valid;
}

function generateWaterZones(level: LevelDef, rng: () => number): WaterZoneDef[] {
  const { mapWidth: W, mapHeight: H } = level;
  const targetCount = level.mapSize === 'small' ? 2 : level.mapSize === 'medium' ? 3 : 4;
  const zones: WaterZoneDef[] = [];

  for (let attempt = 0; attempt < 95 && zones.length < targetCount; attempt++) {
    const isCanal = rng() < 0.45;
    const width = round1(isCanal ? 92 + rng() * 64 : 64 + rng() * 34);
    const height = round1(isCanal ? 56 + rng() * 20 : 60 + rng() * 28);
    const x = round1(20 + rng() * Math.max(10, W - width - 40));
    const y = round1(18 + rng() * Math.max(10, H - height - 36));
    const shape: TerrainShape = { kind: 'rect', x, y, width, height };

    if (zones.some((z) => shapesTooClose(z.shape, shape, 20))) continue;
    const candidate: WaterZoneDef = { id: `gen_w_${zones.length}`, label: 'CANAL', shape };
    if (!hasValidGunboatSpotInZone(candidate, level)) continue;
    zones.push(candidate);
  }

  // Deterministic fallback grid sweep for at least 2 valid Gunboat basins
  if (zones.length < 2) {
    const probeW = 60;
    const probeH = 54;
    for (let gx = 16; gx <= W - probeW - 16 && zones.length < 2; gx += 26) {
      for (let gy = 16; gy <= H - probeH - 16 && zones.length < 2; gy += 26) {
        const shape: TerrainShape = { kind: 'rect', x: gx, y: gy, width: probeW, height: probeH };
        if (zones.some((z) => shapesTooClose(z.shape, shape, 16))) continue;
        const candidate: WaterZoneDef = { id: `gen_w_${zones.length}`, label: 'BASIN', shape };
        if (hasValidGunboatSpotInZone(candidate, level)) {
          zones.push(candidate);
        }
      }
    }
  }

  if (zones.length === 0) {
    const radius = GUNBOAT_RADIUS + 5;
    for (let gx = radius + 6; gx <= W - radius - 6 && zones.length === 0; gx += 18) {
      for (let gy = radius + 6; gy <= H - radius - 6 && zones.length === 0; gy += 18) {
        const candidate: WaterZoneDef = {
          id: 'gen_w_0',
          label: 'BASIN',
          shape: { kind: 'circle', x: gx, y: gy, radius },
        };
        if (hasValidGunboatSpotInZone(candidate, level)) {
          zones.push(candidate);
        }
      }
    }
  }

  return zones;
}

function generateCoverObstacles(level: LevelDef, rng: () => number): MapObstacleDef[] {
  const { mapWidth: W, mapHeight: H } = level;
  const targetTall = level.mapSize === 'small' ? 2 : level.mapSize === 'medium' ? 3 : 5;
  const targetLow = level.mapSize === 'small' ? 2 : level.mapSize === 'medium' ? 3 : 4;
  const obstacles: MapObstacleDef[] = [];

  const tryPlace = (kind: 'tall' | 'low', maxAttempts: number): boolean => {
    for (let i = 0; i < maxAttempts; i++) {
      const useCircle = kind === 'low' ? rng() < 0.55 : rng() < 0.35;
      let shape: MapObstacleDef['shape'];
      if (useCircle) {
        const radius = round1(kind === 'tall' ? 16 + rng() * 10 : 12 + rng() * 8);
        const x = round1(16 + radius + rng() * Math.max(10, W - (16 + radius) * 2));
        const y = round1(16 + radius + rng() * Math.max(10, H - (16 + radius) * 2));
        shape = { kind: 'circle', x, y, radius };
      } else {
        const width = round1(kind === 'tall' ? 30 + rng() * 22 : 24 + rng() * 18);
        const height = round1(kind === 'tall' ? 24 + rng() * 18 : 18 + rng() * 14);
        const x = round1(16 + rng() * Math.max(10, W - width - 32));
        const y = round1(16 + rng() * Math.max(10, H - height - 32));
        shape = { kind: 'rect', x, y, width, height };
      }

      if (shapeIntersectsRoadsOrPads(shape, level, 5)) continue;
      if (level.waterZones.some((z) => shapesTooClose(z.shape, shape, 8))) continue;
      if (obstacles.some((o) => shapesTooClose(o.shape, shape, 14))) continue;

      obstacles.push({
        id: `gen_obs_${obstacles.length}`,
        kind,
        label: kind === 'tall' ? 'BUNKER' : 'COVER',
        blocksPlacement: true,
        blocksLOS: kind === 'tall',
        shape,
      });
      return true;
    }
    return false;
  };

  for (let i = 0; i < targetTall; i++) tryPlace('tall', 45);
  for (let i = 0; i < targetLow; i++) tryPlace('low', 40);

  if (obstacles.length === 0) {
    const radius = 13;
    for (let x = 20 + radius; x <= W - 20 - radius && obstacles.length === 0; x += 26) {
      for (let y = 20 + radius; y <= H - 20 - radius && obstacles.length === 0; y += 26) {
        const shape: MapObstacleDef['shape'] = { kind: 'circle', x, y, radius };
        if (shapeIntersectsRoadsOrPads(shape, level, 5)) continue;
        if (level.waterZones.some((z) => shapesTooClose(z.shape, shape, 8))) continue;
        obstacles.push({
          id: 'gen_obs_0',
          kind: 'tall',
          label: 'BUNKER',
          blocksPlacement: true,
          blocksLOS: true,
          shape,
        });
      }
    }
  }

  return obstacles;
}

export function validateGeneratedLevel(
  level: LevelDef,
  options?: Pick<MapGeneratorOptions, 'blockingFreedom' | 'includeWater' | 'includeCover'>
): MapValidationResult {
  const errors: string[] = [];
  const W = level.mapWidth;
  const H = level.mapHeight;
  const nodeMap = new Map(level.nodes.map((n) => [n.id, n]));

  // 1. Bounds
  for (const n of level.nodes) {
    if (n.x < 24 || n.x > W - 24 || n.y < 24 || n.y > H - 24) {
      errors.push(`Node ${n.id} out of bounds (${n.x}, ${n.y})`);
    }
  }
  for (const s of level.barricadeSlots) {
    if (s.x < 16 || s.x > W - 16 || s.y < 16 || s.y > H - 16) {
      errors.push(`Barricade slot ${s.id} out of bounds`);
    }
  }
  for (const z of level.waterZones) {
    if (!shapeWithinBounds(z.shape, W, H, 0)) {
      errors.push(`Water zone ${z.id} out of bounds`);
    }
  }
  for (const o of level.mapObstacles) {
    if (!shapeWithinBounds(o.shape, W, H, 0)) {
      errors.push(`Obstacle ${o.id} out of bounds`);
    }
  }

  // 2. Non-crossing planar edges
  for (let i = 0; i < level.edges.length; i++) {
    const e1 = level.edges[i];
    const a = nodeMap.get(e1.from);
    const b = nodeMap.get(e1.to);
    if (!a || !b) {
      errors.push(`Edge ${e1.id} references missing node`);
      continue;
    }
    for (let j = i + 1; j < level.edges.length; j++) {
      const e2 = level.edges[j];
      if (e1.from === e2.from || e1.from === e2.to || e1.to === e2.from || e1.to === e2.to) {
        continue;
      }
      const c = nodeMap.get(e2.from);
      const d = nodeMap.get(e2.to);
      if (!c || !d) continue;
      if (segmentsProperlyCross(a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y)) {
        errors.push(`Edges ${e1.id} and ${e2.id} cross`);
      }
    }
  }

  // 3. Connectivity & finite acyclic routing from every spawn to base
  const graph = compileLevelGraph(level);
  const baseSet = new Set(graph.baseNodeIndices);
  const route = computeRouteTable(graph, new Set());
  if (!route.allSpawnsConnected) {
    errors.push('Not all spawns connected to base');
  } else {
    const maxSteps = Math.max(20, graph.nodes.length * 3);
    for (const sIdx of graph.spawnNodeIndices) {
      let cur = sIdx;
      let steps = 0;
      const visited = new Set<number>();
      while (!baseSet.has(cur) && steps < maxSteps) {
        visited.add(cur);
        const opt = pickNextDirectedEdge(route, cur, 12345 + sIdx, 0);
        if (!opt) {
          errors.push(`Spawn ${graph.nodes[sIdx].id} stalled at ${graph.nodes[cur].id}`);
          break;
        }
        if (visited.has(opt.targetNodeIdx)) {
          errors.push(`Cycle detected from spawn ${graph.nodes[sIdx].id}`);
          break;
        }
        cur = opt.targetNodeIdx;
        steps++;
      }
      if (!baseSet.has(cur)) {
        errors.push(`Spawn ${graph.nodes[sIdx].id} did not reach base within ${maxSteps} steps`);
      }
    }
  }

  // 4. Barricade slot invariants
  for (const slot of level.barricadeSlots) {
    const singleCheck = validateBarricadePlacement(graph, new Set(), slot.blocksEdges);
    if (!singleCheck.valid) {
      errors.push(`Single barricade slot ${slot.id} soft-locks a spawn`);
    }
  }

  const allSlotEdges = new Set<string>();
  for (const slot of level.barricadeSlots) {
    for (const eid of slot.blocksEdges) allSlotEdges.add(eid);
  }
  const preset: GeneratorBlockingPreset =
    options?.blockingFreedom ??
    (level.blockingFreedom === 'high'
      ? 'open'
      : level.blockingFreedom === 'low'
      ? 'locked'
      : 'mixed');

  const allBlockedCheck = validateBarricadePlacement(graph, new Set(), Array.from(allSlotEdges));
  if (preset === 'open') {
    if (level.barricadeSlots.length < 2) {
      errors.push('Open preset requires at least 2 barricade slots');
    }
    if (allBlockedCheck.valid) {
      errors.push('Open preset should reject sealing all primary lanes simultaneously');
    }
  } else if (preset === 'mixed') {
    if (level.barricadeSlots.length < 2 || level.barricadeSlots.length > 3) {
      errors.push(`Mixed preset requires 2–3 barricade slots (got ${level.barricadeSlots.length})`);
    }
    if (!allBlockedCheck.valid) {
      errors.push('Mixed preset must leave at least one open lane with all slots blocked');
    }
  } else {
    if (level.barricadeSlots.length < 1 || level.barricadeSlots.length > 2) {
      errors.push(`Locked preset requires 1–2 barricade slots (got ${level.barricadeSlots.length})`);
    }
    if (!allBlockedCheck.valid) {
      errors.push('Locked preset must keep all spawns connected with all slots blocked');
    }
    const openBaseEntries = countOpenBaseEntries(graph, [], allSlotEdges);
    if (openBaseEntries < 2) {
      errors.push(`Locked preset must keep >=2 open base entries (got ${openBaseEntries})`);
    }
  }

  // 5. Water rules
  if (options?.includeWater === true) {
    if (level.waterZones.length < 1) {
      errors.push('Water requested but no water zones generated');
    }
    for (const z of level.waterZones) {
      if (!hasValidGunboatSpotInZone(z, level)) {
        errors.push(`Water zone ${z.id} has no valid Gunboat placement pad`);
      }
    }
  } else if (options?.includeWater === false && level.waterZones.length > 0) {
    errors.push('Water disabled but water zones present');
  }

  // 6. Cover obstacle rules
  if (options?.includeCover === true) {
    if (level.mapObstacles.length < 1) {
      errors.push('Cover requested but no obstacles generated');
    }
    for (const obs of level.mapObstacles) {
      if (shapeIntersectsRoadsOrPads(obs.shape, level, 3)) {
        errors.push(`Obstacle ${obs.id} overlaps road or spawn/base pad`);
      }
      if (level.waterZones.some((z) => shapesTooClose(z.shape, obs.shape, 2))) {
        errors.push(`Obstacle ${obs.id} overlaps water zone`);
      }
    }
  } else if (options?.includeCover === false && level.mapObstacles.length > 0) {
    errors.push('Cover disabled but obstacles present');
  }

  // 7. Buildable land spots for Vulcan turrets (r=16) on a 48u grid
  let buildableSpots = 0;
  for (let x = 24; x <= W - 24; x += 48) {
    for (let y = 24; y <= H - 24; y += 48) {
      if (validateTowerPlacement(x, y, VULCAN_RADIUS, 'land', level, []).valid) {
        buildableSpots++;
      }
    }
  }
  if (buildableSpots < 18) {
    errors.push(`Insufficient buildable land spots (${buildableSpots} < 18)`);
  }

  return { valid: errors.length === 0, errors };
}

function buildLevelFromSeed(
  options: MapGeneratorOptions,
  effectiveSeed: number,
  forcedArchetype?: LayoutArchetype
): LevelDef {
  const sizeSpec = SIZE_SPECS[options.size];
  const presetSpec = PRESET_SPECS[options.blockingFreedom];
  const rng = createDeterministicRng(effectiveSeed);
  const topo = buildTopology(sizeSpec.width, sizeSpec.height, options.size, rng, forcedArchetype);

  const hex = (Math.abs(effectiveSeed) & 0xffff).toString(16).toUpperCase().padStart(4, '0');
  const prefix = NAME_PREFIXES[Math.floor(rng() * NAME_PREFIXES.length)];
  const suffix = NAME_SUFFIXES[Math.floor(rng() * NAME_SUFFIXES.length)];
  const waves = buildTacticalSectorWaves({
    tier: presetSpec.waveTier,
    finalBoss: presetSpec.finalBoss,
    secondaryBoss: presetSpec.secondaryBoss,
    waveCount: presetSpec.waveCount,
    waveNames: WAVE_NAME_SETS[options.blockingFreedom],
  });

  const level: LevelDef = {
    id: `gen_${hex}_${options.size[0]}${options.blockingFreedom[0]}${options.includeWater ? 'w' : ''}${options.includeCover ? 'c' : ''}`,
    index: presetSpec.index,
    name: `${prefix} ${suffix}`,
    subtitle: `${sizeSpec.label} · ${presetSpec.presetLabel} Blocking · ${topo.laneCount} Lanes`,
    plannedTheme: 'Testing Grounds Procedural',
    mapSize: options.size,
    mapSizeLabel: sizeSpec.label,
    mapWidth: sizeSpec.width,
    mapHeight: sizeSpec.height,
    blockingFreedom: presetSpec.blockingFreedom,
    blockingFreedomLabel: presetSpec.freedomLabel,
    isGenerated: true,
    generatorSeed: effectiveSeed,
    blockingPresetLabel: presetSpec.presetLabel,
    laneCount: topo.laneCount,
    difficultyLabel: `${sizeSpec.label} · ${presetSpec.presetLabel}`,
    startingCash: presetSpec.startingCash,
    enemyHpMultiplier: presetSpec.enemyHpMultiplier,
    enemySpeedMultiplier: presetSpec.enemySpeedMultiplier,
    killRewardMultiplier: presetSpec.killRewardMultiplier,
    waveClearBonus: presetSpec.waveClearBonus,
    waveHpScalePerWave: presetSpec.waveHpScalePerWave,
    waveSpeedScalePerWave: presetSpec.waveSpeedScalePerWave,
    baseHp: presetSpec.baseHp,
    nodes: topo.nodes,
    edges: topo.edges,
    barricadeSlots: [],
    waterZones: [],
    mapObstacles: [],
    waves,
    challenges: {
      normalClearLabel: 'Clear generated sector',
      perfectHpLabel: 'Hold full base integrity',
      speedParSeconds: presetSpec.speedParSeconds,
      speedClearLabel: `Clear under ${presetSpec.speedParSeconds}s`,
      hardcoreLabel: 'Clear on Hardcore',
      endlessBiomassThreshold: presetSpec.endlessBiomassThreshold,
      endlessLabel: `Bank ${presetSpec.endlessBiomassThreshold} Biomass`,
    },
  };

  level.barricadeSlots = assignBarricadeSlots(topo, options.blockingFreedom, rng, level);
  if (options.includeWater) {
    level.waterZones = generateWaterZones(level, rng);
  }
  if (options.includeCover) {
    level.mapObstacles = generateCoverObstacles(level, rng);
  }

  return level;
}

export function generateProceduralMap(options: MapGeneratorOptions): LevelDef {
  const baseSeed = normalizeSeed(options.seed);
  for (let i = 0; i < 12; i++) {
    const candidateSeed = (baseSeed + i * 7919) % 0x7fffffff || 1;
    const candidate = buildLevelFromSeed(options, candidateSeed);
    if (validateGeneratedLevel(candidate, options).valid) {
      candidate.generatorSeed = baseSeed;
      return candidate;
    }
  }

  const fallback = buildLevelFromSeed(options, baseSeed, 'corridor_braid');
  fallback.generatorSeed = baseSeed;
  return fallback;
}

export function renderGeneratedMapPreview(
  ctx: CanvasRenderingContext2D,
  level: LevelDef,
  pal: CanvasThemePalette,
  canvasW: number,
  canvasH: number
): void {
  ctx.save();
  ctx.fillStyle = pal.background;
  ctx.fillRect(0, 0, canvasW, canvasH);

  const mapW = level.mapWidth;
  const mapH = level.mapHeight;
  const pad = 10;
  const availW = Math.max(1, canvasW - pad * 2);
  const availH = Math.max(1, canvasH - pad * 2);
  const scale = Math.min(availW / mapW, availH / mapH);
  const offsetX = (canvasW - mapW * scale) * 0.5;
  const offsetY = (canvasH - mapH * scale) * 0.5;

  const graph = compileLevelGraph(level);
  const route = computeRouteTable(graph, new Set());

  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  ctx.strokeStyle = pal.gridLine;
  ctx.lineWidth = Math.max(1.5, 2 / scale);
  ctx.strokeRect(0, 0, mapW, mapH);

  renderStaticMapTerrain(ctx, level, graph, route, pal);

  // Dashed `#` barricade slot indicators so players see blocking freedom prior to deploy
  for (const slot of level.barricadeSlots) {
    const size = 28;
    ctx.save();
    ctx.translate(slot.x, slot.y);
    ctx.fillStyle = pal.rangeFill;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-size * 0.5, -size * 0.5, size, size);
    ctx.globalAlpha = 0.96;
    ctx.strokeStyle = pal.rangeStroke;
    ctx.lineWidth = Math.max(2, 2.2 / scale);
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(-size * 0.5, -size * 0.5, size, size);
    ctx.setLineDash([]);
    ctx.fillStyle = pal.rangeStroke;
    ctx.font = `bold ${Math.round(Math.max(15, 11 / scale))}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('#', 0, 1);
    ctx.restore();
  }

  ctx.restore();
}
