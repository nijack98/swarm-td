import { buildTacticalSectorWaves } from '../config/levels';
import type { CanvasThemePalette } from '../config/themes';
import type {
  BarricadeSlotDef,
  BlockingFreedom,
  BlockingPresetLabel,
  ConcreteGeneratorArchetype,
  EnemyArchetype,
  GeneratorArchetype,
  GeneratorBlockingPreset,
  GeneratorCoverDensity,
  GeneratorSpawnCount,
  GeneratorTwistiness,
  GeneratorWaterStyle,
  LaneEdge,
  LaneNode,
  LevelDef,
  MapObstacleDef,
  MapSize,
  MapSizeLabel,
  RectShape,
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
  archetype?: GeneratorArchetype;
  spawnCount?: GeneratorSpawnCount;
  twistiness?: GeneratorTwistiness;
  blockingFreedom: GeneratorBlockingPreset;
  waterStyle?: GeneratorWaterStyle;
  coverDensity?: GeneratorCoverDensity;
  symmetry?: boolean;
  seed?: number;
  /** Legacy v1 boolean fallbacks when waterStyle/coverDensity omitted. */
  includeWater?: boolean;
  includeCover?: boolean;
}

export interface NormalizedMapGeneratorOptions {
  size: MapSize;
  archetype: GeneratorArchetype;
  spawnCount: GeneratorSpawnCount;
  twistiness: GeneratorTwistiness;
  blockingFreedom: GeneratorBlockingPreset;
  waterStyle: GeneratorWaterStyle;
  coverDensity: GeneratorCoverDensity;
  symmetry: boolean;
}

export interface MapValidationResult {
  valid: boolean;
  errors: string[];
}

export type ParsedSeedCode =
  | { kind: 'full'; options: NormalizedMapGeneratorOptions; seed: number; code: string }
  | { kind: 'seed_only'; seed: number };

export const DEFAULT_GENERATOR_OPTIONS: NormalizedMapGeneratorOptions = {
  size: 'medium',
  archetype: 'random',
  spawnCount: 'random',
  twistiness: 'balanced',
  blockingFreedom: 'mixed',
  waterStyle: 'random',
  coverDensity: 'light',
  symmetry: false,
};

export const GENERATOR_ARCHETYPE_LABELS: Record<ConcreteGeneratorArchetype, string> = {
  serpent: 'Serpent / Switchback',
  split_fork: 'Split Fork / Diamond',
  pincer: 'Multi-Spawn Pincer',
  canal_crossing: 'Canal / Bridge Crossing',
  spiral_fortress: 'Spiral / Fortress',
  open_arena: 'Open Arena / Blitz',
};

const ALL_ARCHETYPES: ConcreteGeneratorArchetype[] = [
  'serpent',
  'split_fork',
  'pincer',
  'canal_crossing',
  'spiral_fortress',
  'open_arena',
];

type FlowOrientation = 'w2e' | 'e2w' | 'n2s' | 's2n';

interface SizeSpec {
  width: number;
  height: number;
  label: MapSizeLabel;
  cols: number;
  rows: number;
  marginX: number;
  marginY: number;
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
  small: { width: 840, height: 540, label: 'Small', cols: 9, rows: 6, marginX: 68, marginY: 58 },
  medium: { width: 1040, height: 640, label: 'Medium', cols: 11, rows: 7, marginX: 68, marginY: 58 },
  large: { width: 1360, height: 840, label: 'Large', cols: 13, rows: 9, marginX: 72, marginY: 60 },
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
  'Serpent',
  'Braid',
  'Bastion',
  'Vector',
  'Delta',
  'Relay',
  'Foundry',
  'Conduit',
  'Cross',
  'Citadel',
  'Breaker',
  'Vortex',
  'Spire',
  'Trench',
];

const NAME_SUFFIXES = [
  'Alpha',
  'Zero',
  'Prime',
  'Kilo',
  'Sigma',
  'Nova',
  'Vault',
  'Forge',
  'Reach',
  'Nexus',
  'Line',
  'Gate',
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
const MAX_SEED_24 = 0xffffff;

// ---------------------------------------------------------------------------
// Self-contained seed codes: SF2-<8-CHAR-CONFIG>-<6-HEX-SEED>
// ---------------------------------------------------------------------------

const SIZE_TO_CHAR: Record<MapSize, string> = { small: 'S', medium: 'M', large: 'L' };
const CHAR_TO_SIZE: Record<string, MapSize> = { S: 'small', M: 'medium', L: 'large' };

const ARCH_TO_CHAR: Record<GeneratorArchetype, string> = {
  random: 'R',
  serpent: 'S',
  split_fork: 'F',
  pincer: 'P',
  canal_crossing: 'C',
  spiral_fortress: 'O',
  open_arena: 'A',
};
const CHAR_TO_ARCH: Record<string, GeneratorArchetype> = {
  R: 'random',
  S: 'serpent',
  F: 'split_fork',
  P: 'pincer',
  C: 'canal_crossing',
  O: 'spiral_fortress',
  A: 'open_arena',
};

const SPAWN_TO_CHAR: Record<string, string> = {
  random: 'R',
  '1': '1',
  '2': '2',
  '3': '3',
  '4': '4',
};
const CHAR_TO_SPAWN: Record<string, GeneratorSpawnCount> = {
  R: 'random',
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
};

const TWIST_TO_CHAR: Record<GeneratorTwistiness, string> = {
  short: 'S',
  balanced: 'B',
  winding: 'W',
};
const CHAR_TO_TWIST: Record<string, GeneratorTwistiness> = {
  S: 'short',
  B: 'balanced',
  W: 'winding',
};

const BLOCK_TO_CHAR: Record<GeneratorBlockingPreset, string> = {
  open: 'O',
  mixed: 'M',
  locked: 'L',
};
const CHAR_TO_BLOCK: Record<string, GeneratorBlockingPreset> = {
  O: 'open',
  M: 'mixed',
  L: 'locked',
};

const WATER_TO_CHAR: Record<GeneratorWaterStyle, string> = {
  none: 'N',
  river_bridges: 'B',
  canals: 'C',
  random: 'R',
};
const CHAR_TO_WATER: Record<string, GeneratorWaterStyle> = {
  N: 'none',
  B: 'river_bridges',
  C: 'canals',
  R: 'random',
};

const COVER_TO_CHAR: Record<GeneratorCoverDensity, string> = {
  none: 'N',
  light: 'L',
  heavy: 'H',
};
const CHAR_TO_COVER: Record<string, GeneratorCoverDensity> = {
  N: 'none',
  L: 'light',
  H: 'heavy',
};

export function createRandomMapSeed(): number {
  const mixed = ((Math.floor(Math.random() * MAX_SEED_24) ^ (Date.now() & MAX_SEED_24)) >>> 0) % MAX_SEED_24;
  return mixed > 0 ? mixed : 0x5f3759;
}

export function formatMapSeed(seed: number): string {
  const masked = normalizeSeed24(seed).toString(16).toUpperCase().padStart(6, '0');
  return `#${masked}`;
}

function normalizeSeed24(seed?: number): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    const s = Math.abs(Math.floor(seed)) & MAX_SEED_24;
    return s > 0 ? s : 1;
  }
  return createRandomMapSeed();
}

function hashSeedString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  const masked = h & MAX_SEED_24;
  return masked > 0 ? masked : 1;
}

export function normalizeGeneratorOptions(
  options: MapGeneratorOptions
): NormalizedMapGeneratorOptions {
  const waterStyle: GeneratorWaterStyle =
    options.waterStyle ??
    (options.includeWater === false
      ? 'none'
      : options.includeWater === true
      ? 'canals'
      : DEFAULT_GENERATOR_OPTIONS.waterStyle);
  const coverDensity: GeneratorCoverDensity =
    options.coverDensity ??
    (options.includeCover === false
      ? 'none'
      : options.includeCover === true
      ? 'light'
      : DEFAULT_GENERATOR_OPTIONS.coverDensity);

  return {
    size: options.size,
    archetype: options.archetype ?? DEFAULT_GENERATOR_OPTIONS.archetype,
    spawnCount: options.spawnCount ?? DEFAULT_GENERATOR_OPTIONS.spawnCount,
    twistiness: options.twistiness ?? DEFAULT_GENERATOR_OPTIONS.twistiness,
    blockingFreedom: options.blockingFreedom,
    waterStyle,
    coverDensity,
    symmetry: Boolean(options.symmetry),
  };
}

export function encodeMapSeedCode(options: MapGeneratorOptions, seed?: number): string {
  const norm = normalizeGeneratorOptions(options);
  const s = normalizeSeed24(seed ?? options.seed);
  const cfg =
    SIZE_TO_CHAR[norm.size] +
    ARCH_TO_CHAR[norm.archetype] +
    SPAWN_TO_CHAR[String(norm.spawnCount)] +
    TWIST_TO_CHAR[norm.twistiness] +
    BLOCK_TO_CHAR[norm.blockingFreedom] +
    WATER_TO_CHAR[norm.waterStyle] +
    COVER_TO_CHAR[norm.coverDensity] +
    (norm.symmetry ? '1' : '0');
  const hex = s.toString(16).toUpperCase().padStart(6, '0');
  return `SF2-${cfg}-${hex}`;
}

export function parseMapSeedCode(raw: string): ParsedSeedCode | null {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!cleaned) return null;

  const match = /^SF2-([SML][RSFPCOA][R1-4][SBW][OML][NBCR][NLH][01A-Z])-([0-9A-F]{1,6})$/.exec(cleaned);
  if (match) {
    const cfg = match[1];
    const seedNum = parseInt(match[2], 16) & MAX_SEED_24;
    const seed = seedNum > 0 ? seedNum : 1;
    const options: NormalizedMapGeneratorOptions = {
      size: CHAR_TO_SIZE[cfg[0]],
      archetype: CHAR_TO_ARCH[cfg[1]],
      spawnCount: CHAR_TO_SPAWN[cfg[2]],
      twistiness: CHAR_TO_TWIST[cfg[3]],
      blockingFreedom: CHAR_TO_BLOCK[cfg[4]],
      waterStyle: CHAR_TO_WATER[cfg[5]],
      coverDensity: CHAR_TO_COVER[cfg[6]],
      symmetry: cfg[7] === '1' || cfg[7] === 'M' || cfg[7] === 'Y',
    };
    return { kind: 'full', options, seed, code: encodeMapSeedCode(options, seed) };
  }

  return { kind: 'seed_only', seed: hashSeedString(cleaned) };
}

export function generateMapFromSeedCode(
  code: string,
  fallbackOptions: MapGeneratorOptions = DEFAULT_GENERATOR_OPTIONS
): LevelDef {
  const parsed = parseMapSeedCode(code);
  if (!parsed) {
    return generateProceduralMap(fallbackOptions);
  }
  if (parsed.kind === 'full') {
    return generateProceduralMap({ ...parsed.options, seed: parsed.seed });
  }
  return generateProceduralMap({ ...fallbackOptions, seed: parsed.seed });
}

// ---------------------------------------------------------------------------
// Math & geometry helpers
// ---------------------------------------------------------------------------

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function randInt(rng: () => number, minInclusive: number, maxInclusive: number): number {
  if (maxInclusive <= minInclusive) return minInclusive;
  return minInclusive + Math.floor(rng() * (maxInclusive - minInclusive + 1));
}

function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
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

// ---------------------------------------------------------------------------
// Planar Tactical Grid Builder (4-neighbor cardinal edges => zero crossings!)
// ---------------------------------------------------------------------------

interface Cell {
  c: number;
  r: number;
}

class TacticalGrid {
  readonly cols: number;
  readonly rows: number;
  readonly width: number;
  readonly height: number;
  readonly marginX: number;
  readonly marginY: number;
  readonly dx: number;
  readonly dy: number;
  readonly edgeSet = new Set<string>();
  readonly edgesList: [string, string][] = [];
  readonly spawnKeys = new Set<string>();
  readonly pinnedKeys = new Set<string>();
  readonly noJitterKeys = new Set<string>();
  baseKey: string | null = null;
  readonly flow: FlowOrientation;
  readonly mirrorVertical: boolean;

  constructor(spec: SizeSpec, flow: FlowOrientation, mirrorVertical: boolean) {
    this.cols = spec.cols;
    this.rows = spec.rows;
    this.width = spec.width;
    this.height = spec.height;
    this.marginX = spec.marginX;
    this.marginY = spec.marginY;
    this.dx = (spec.width - spec.marginX * 2) / (spec.cols - 1);
    this.dy = (spec.height - spec.marginY * 2) / (spec.rows - 1);
    this.flow = flow;
    this.mirrorVertical = mirrorVertical;
  }

  /** Logical dimensions along/across flow orientation. */
  get uMax(): number {
    return this.flow === 'w2e' || this.flow === 'e2w' ? this.cols - 1 : this.rows - 1;
  }

  get vMax(): number {
    return this.flow === 'w2e' || this.flow === 'e2w' ? this.rows - 1 : this.cols - 1;
  }

  toPhysical(u: number, v: number): Cell {
    const cu = clamp(Math.round(u), 0, this.uMax);
    const cv = clamp(Math.round(v), 0, this.vMax);
    const mv = this.mirrorVertical ? this.vMax - cv : cv;
    switch (this.flow) {
      case 'w2e':
        return { c: cu, r: mv };
      case 'e2w':
        return { c: this.cols - 1 - cu, r: mv };
      case 'n2s':
        return { c: mv, r: cu };
      case 's2n':
        return { c: mv, r: this.rows - 1 - cu };
    }
  }

  key(c: number, r: number): string {
    return `${c},${r}`;
  }

  parseKey(k: string): Cell {
    const [cs, rs] = k.split(',');
    return { c: Number(cs), r: Number(rs) };
  }

  keyUV(u: number, v: number): string {
    const p = this.toPhysical(u, v);
    return this.key(p.c, p.r);
  }

  worldCenter(c: number, r: number): { x: number; y: number } {
    return {
      x: this.marginX + c * this.dx,
      y: this.marginY + r * this.dy,
    };
  }

  worldCenterUV(u: number, v: number): { x: number; y: number } {
    const p = this.toPhysical(u, v);
    return this.worldCenter(p.c, p.r);
  }

  inBounds(c: number, r: number): boolean {
    return c >= 0 && c < this.cols && r >= 0 && r < this.rows;
  }

  addCellEdge(a: Cell, b: Cell): void {
    if (!this.inBounds(a.c, a.r) || !this.inBounds(b.c, b.r)) return;
    if (a.c === b.c && a.r === b.r) return;
    const dist = Math.abs(a.c - b.c) + Math.abs(a.r - b.r);
    if (dist === 1) {
      this.addRawEdge(this.key(a.c, a.r), this.key(b.c, b.r));
      return;
    }
    // Step cardinally (Manhattan) to guarantee zero crossings
    let cc = a.c;
    let rr = a.r;
    while (cc !== b.c) {
      const nc = cc + Math.sign(b.c - cc);
      this.addRawEdge(this.key(cc, rr), this.key(nc, rr));
      cc = nc;
    }
    while (rr !== b.r) {
      const nr = rr + Math.sign(b.r - rr);
      this.addRawEdge(this.key(cc, rr), this.key(cc, nr));
      rr = nr;
    }
  }

  addRawEdge(ka: string, kb: string): void {
    if (ka === kb) return;
    const id = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    if (this.edgeSet.has(id)) return;
    this.edgeSet.add(id);
    this.edgesList.push(ka < kb ? [ka, kb] : [kb, ka]);
  }

  carvePathUV(points: [number, number][], horizFirst = true): void {
    for (let i = 0; i < points.length - 1; i++) {
      const a = this.toPhysical(points[i][0], points[i][1]);
      const b = this.toPhysical(points[i + 1][0], points[i + 1][1]);
      if (horizFirst) {
        this.addCellEdge(a, { c: b.c, r: a.r });
        this.addCellEdge({ c: b.c, r: a.r }, b);
      } else {
        this.addCellEdge(a, { c: a.c, r: b.r });
        this.addCellEdge({ c: a.c, r: b.r }, b);
      }
    }
  }

  carvePathPhysical(points: Cell[], horizFirst = true): void {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      if (horizFirst) {
        this.addCellEdge(a, { c: b.c, r: a.r });
        this.addCellEdge({ c: b.c, r: a.r }, b);
      } else {
        this.addCellEdge(a, { c: a.c, r: b.r });
        this.addCellEdge({ c: a.c, r: b.r }, b);
      }
    }
  }

  markSpawnUV(u: number, v: number): string {
    const k = this.keyUV(u, v);
    this.spawnKeys.add(k);
    this.pinnedKeys.add(k);
    return k;
  }

  markSpawnPhysical(c: number, r: number): string {
    const k = this.key(clamp(c, 0, this.cols - 1), clamp(r, 0, this.rows - 1));
    this.spawnKeys.add(k);
    this.pinnedKeys.add(k);
    return k;
  }

  markBaseUV(u: number, v: number): string {
    const k = this.keyUV(u, v);
    this.baseKey = k;
    this.pinnedKeys.add(k);
    return k;
  }

  markBasePhysical(c: number, r: number): string {
    const k = this.key(clamp(c, 0, this.cols - 1), clamp(r, 0, this.rows - 1));
    this.baseKey = k;
    this.pinnedKeys.add(k);
    return k;
  }

  usedCells(): Set<string> {
    const used = new Set<string>();
    for (const [a, b] of this.edgesList) {
      used.add(a);
      used.add(b);
    }
    if (this.baseKey) used.add(this.baseKey);
    for (const s of this.spawnKeys) used.add(s);
    return used;
  }

  /**
   * Randomized occupancy-penalized Dijkstra on the physical grid.
   * Great for organic pincer arms that wind around existing paths without crossing.
   */
  carveWeightedPath(
    start: Cell,
    goal: Cell,
    occupancy: Map<string, number>,
    rng: () => number,
    options?: { forbidden?: Set<string>; reusePenalty?: number; turnNoise?: number }
  ): Cell[] | null {
    const forbidden = options?.forbidden;
    const reusePenalty = options?.reusePenalty ?? 4.5;
    const turnNoise = options?.turnNoise ?? 1.8;

    const startKey = this.key(start.c, start.r);
    const goalKey = this.key(goal.c, goal.r);
    const dist = new Map<string, number>();
    const prev = new Map<string, string>();
    const visited = new Set<string>();
    dist.set(startKey, 0);

    const open: { k: string; d: number }[] = [{ k: startKey, d: 0 }];
    const dirs: [number, number][] = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    while (open.length > 0) {
      let bestIdx = 0;
      for (let i = 1; i < open.length; i++) {
        if (open[i].d < open[bestIdx].d) bestIdx = i;
      }
      const cur = open.splice(bestIdx, 1)[0];
      if (visited.has(cur.k)) continue;
      visited.add(cur.k);
      if (cur.k === goalKey) break;

      const cc = this.parseKey(cur.k);
      for (const [dc, dr] of dirs) {
        const nc = cc.c + dc;
        const nr = cc.r + dr;
        if (!this.inBounds(nc, nr)) continue;
        const nk = this.key(nc, nr);
        if (visited.has(nk)) continue;
        if (forbidden?.has(nk) && nk !== startKey && nk !== goalKey) continue;

        const occ = occupancy.get(nk) ?? 0;
        const stepCost = 1 + occ * reusePenalty + rng() * turnNoise;
        const nd = cur.d + stepCost;
        if (nd < (dist.get(nk) ?? Infinity)) {
          dist.set(nk, nd);
          prev.set(nk, cur.k);
          open.push({ k: nk, d: nd });
        }
      }
    }

    if (!prev.has(goalKey) && startKey !== goalKey) return null;
    const rev: string[] = [goalKey];
    let walk = goalKey;
    while (walk !== startKey) {
      const p = prev.get(walk);
      if (!p) break;
      rev.push(p);
      walk = p;
    }
    rev.reverse();
    const cells = rev.map((k) => this.parseKey(k));
    for (let i = 0; i < cells.length - 1; i++) {
      this.addCellEdge(cells[i], cells[i + 1]);
    }
    for (const c of cells) {
      const ck = this.key(c.c, c.r);
      occupancy.set(ck, (occupancy.get(ck) ?? 0) + 1);
    }
    return cells;
  }

  /**
   * Exports nodes and edges with optional organic jitter (mirrored cleanly when symmetry is ON)
   * and optional collinear degree-2 node compression to reduce unnecessary micro-segments.
   */
  exportGraph(
    symmetry: boolean,
    rng: () => number,
    jitterAmplitude: number
  ): { nodes: LaneNode[]; edges: LaneEdge[]; laneCount: number } {
    const used = this.usedCells();
    const coords = new Map<string, { x: number; y: number }>();
    const isHorizFlow = this.flow === 'w2e' || this.flow === 'e2w';

    // Snap every column and row to a shared axis coordinate so all edges are strictly 0/90 degrees
    // (zero slight 2-5 degree slants or misaligned corners).
    const maxOffset = Math.min(10, Math.max(0, jitterAmplitude));
    const pinnedCols = new Set<number>();
    const pinnedRows = new Set<number>();
    for (const k of this.noJitterKeys) {
      const cell = this.parseKey(k);
      pinnedCols.add(cell.c);
      pinnedRows.add(cell.r);
    }

    const colX: number[] = new Array(this.cols);
    const rowY: number[] = new Array(this.rows);

    for (let c = 0; c < this.cols; c++) {
      colX[c] = this.marginX + c * this.dx;
    }
    for (let r = 0; r < this.rows; r++) {
      rowY[r] = this.marginY + r * this.dy;
    }

    if (maxOffset > 0) {
      const minColGap = 74;
      const minRowGap = 70;
      const colOffsets = new Array<number>(this.cols).fill(0);
      const rowOffsets = new Array<number>(this.rows).fill(0);

      for (let c = 1; c < this.cols - 1; c++) {
        if (pinnedCols.has(c)) continue;
        if (symmetry && !isHorizFlow) {
          const mc = this.cols - 1 - c;
          if (c < mc && !pinnedCols.has(mc)) {
            const off = (rng() - 0.5) * 2 * maxOffset * 0.7;
            colOffsets[c] = off;
            colOffsets[mc] = -off;
          }
        } else {
          colOffsets[c] = (rng() - 0.5) * 2 * maxOffset;
        }
      }

      for (let r = 1; r < this.rows - 1; r++) {
        if (pinnedRows.has(r)) continue;
        if (symmetry && isHorizFlow) {
          const mr = this.rows - 1 - r;
          if (r < mr && !pinnedRows.has(mr)) {
            const off = (rng() - 0.5) * 2 * maxOffset * 0.7;
            rowOffsets[r] = off;
            rowOffsets[mr] = -off;
          }
        } else {
          rowOffsets[r] = (rng() - 0.5) * 2 * maxOffset;
        }
      }

      // Apply offsets only when minimum inter-axis clearances remain preserved
      for (let c = 1; c < this.cols - 1; c++) {
        const cand = clamp(colX[c] + colOffsets[c], 44, this.width - 44);
        if (cand - colX[c - 1] >= minColGap && colX[c + 1] - cand >= minColGap) {
          colX[c] = cand;
        }
      }
      for (let r = 1; r < this.rows - 1; r++) {
        const cand = clamp(rowY[r] + rowOffsets[r], 44, this.height - 44);
        if (cand - rowY[r - 1] >= minRowGap && rowY[r + 1] - cand >= minRowGap) {
          rowY[r] = cand;
        }
      }

      // Enforce exact mirror symmetry after clamping
      if (symmetry) {
        if (isHorizFlow) {
          for (let r = 1; r < Math.floor(this.rows / 2); r++) {
            const mr = this.rows - 1 - r;
            if (pinnedRows.has(r) || pinnedRows.has(mr)) continue;
            const dTop = colX.length ? rowY[r] - this.marginY : 0;
            const dBot = this.height - this.marginY - rowY[mr];
            const d = Math.min(dTop, dBot);
            rowY[r] = this.marginY + d;
            rowY[mr] = this.height - this.marginY - d;
          }
        } else {
          for (let c = 1; c < Math.floor(this.cols / 2); c++) {
            const mc = this.cols - 1 - c;
            if (pinnedCols.has(c) || pinnedCols.has(mc)) continue;
            const dLeft = colX[c] - this.marginX;
            const dRight = this.width - this.marginX - colX[mc];
            const d = Math.min(dLeft, dRight);
            colX[c] = this.marginX + d;
            colX[mc] = this.width - this.marginX - d;
          }
        }
      }
    }

    for (const k of used) {
      const cell = this.parseKey(k);
      coords.set(k, {
        x: round1(clamp(colX[cell.c], 44, this.width - 44)),
        y: round1(clamp(rowY[cell.r], 44, this.height - 44)),
      });
    }

    // Build adjacency to perform safe straight-segment compression
    const adj = new Map<string, Set<string>>();
    const ensure = (k: string) => {
      if (!adj.has(k)) adj.set(k, new Set());
      return adj.get(k)!;
    };
    for (const [a, b] of this.edgesList) {
      ensure(a).add(b);
      ensure(b).add(a);
    }

    // Keep track of original grid alignment for collinearity check (never creates bends/crossings)
    let changed = true;
    while (changed) {
      changed = false;
      for (const k of Array.from(adj.keys())) {
        if (this.pinnedKeys.has(k) || this.spawnKeys.has(k) || k === this.baseKey) continue;
        if (this.noJitterKeys.has(k)) continue;
        const nbrs = adj.get(k);
        if (!nbrs || nbrs.size !== 2) continue;
        const [aKey, bKey] = Array.from(nbrs);
        const ca = this.parseKey(aKey);
        const ck = this.parseKey(k);
        const cb = this.parseKey(bKey);
        const sameRow = ca.r === ck.r && ck.r === cb.r;
        const sameCol = ca.c === ck.c && ck.c === cb.c;
        if (!sameRow && !sameCol) continue;

        const pa = coords.get(aKey)!;
        const pb = coords.get(bKey)!;
        const mergedLen = Math.hypot(pb.x - pa.x, pb.y - pa.y);
        if (mergedLen > 270) continue; // Keep periodic waypoints for barricade slot variety
        if (adj.get(aKey)?.has(bKey)) continue;

        // Snap out interior jitter cleanly by removing k and linking a <-> b
        adj.get(aKey)!.delete(k);
        adj.get(bKey)!.delete(k);
        adj.get(aKey)!.add(bKey);
        adj.get(bKey)!.add(aKey);
        adj.delete(k);
        changed = true;
        break;
      }
    }

    const idMap = new Map<string, string>();
    const nodes: LaneNode[] = [];
    let jIdx = 0;
    let sIdx = 0;
    for (const k of Array.from(adj.keys())) {
      const pt = coords.get(k)!;
      if (k === this.baseKey) {
        idMap.set(k, 'base');
        nodes.push({ id: 'base', x: pt.x, y: pt.y, kind: 'base' });
      } else if (this.spawnKeys.has(k)) {
        const id = `s_${sIdx++}`;
        idMap.set(k, id);
        nodes.push({ id, x: pt.x, y: pt.y, kind: 'spawn' });
      } else {
        const id = `j_${jIdx++}`;
        idMap.set(k, id);
        nodes.push({ id, x: pt.x, y: pt.y, kind: 'junction' });
      }
    }

    const emittedEdges = new Set<string>();
    const edges: LaneEdge[] = [];
    let eIdx = 0;
    for (const [ak, nbrs] of adj.entries()) {
      for (const bk of nbrs) {
        const pair = ak < bk ? `${ak}|${bk}` : `${bk}|${ak}`;
        if (emittedEdges.has(pair)) continue;
        emittedEdges.add(pair);
        edges.push({
          id: `e_${eIdx++}`,
          from: idMap.get(ak)!,
          to: idMap.get(bk)!,
        });
      }
    }

    const pruned = pruneDeadEndsAndDanglingBranches(nodes, edges);
    const baseId = 'base';
    const baseDegree = pruned.edges.filter((e) => e.from === baseId || e.to === baseId).length;
    const laneCount = Math.max(this.spawnKeys.size, Math.min(4, baseDegree));

    return { nodes: pruned.nodes, edges: pruned.edges, laneCount };
  }
}

// ---------------------------------------------------------------------------
// 6 Distinct Procedural Archetype Algorithms
// ---------------------------------------------------------------------------

interface ArchetypeBuildResult {
  archetype: ConcreteGeneratorArchetype;
  nodes: LaneNode[];
  edges: LaneEdge[];
  laneCount: number;
  preferredWaterRects: RectShape[];
  extraTallCover: number;
  flow: FlowOrientation;
}

function resolveSpawnCount(
  requested: GeneratorSpawnCount,
  archetype: ConcreteGeneratorArchetype,
  size: MapSize,
  rng: () => number
): number {
  if (requested !== 'random') return requested;
  switch (archetype) {
    case 'serpent':
      return size === 'small' ? randInt(rng, 1, 2) : randInt(rng, 1, 3);
    case 'split_fork':
      return size === 'small' ? randInt(rng, 1, 2) : randInt(rng, 1, 3);
    case 'pincer':
      return size === 'small' ? randInt(rng, 2, 3) : randInt(rng, 2, 4);
    case 'canal_crossing':
      return size === 'small' ? randInt(rng, 2, 3) : randInt(rng, 2, 4);
    case 'spiral_fortress':
      return size === 'small' ? randInt(rng, 2, 3) : randInt(rng, 2, 4);
    case 'open_arena':
      return size === 'small' ? randInt(rng, 2, 3) : randInt(rng, 3, 4);
  }
}

function pickDistinctPositions(count: number, maxCoord: number, symmetry: boolean, rng: () => number): number[] {
  const target = clamp(count, 1, Math.min(4, maxCoord + 1));
  if (target === 1) {
    if (symmetry) return [Math.floor(maxCoord / 2)];
    return [randInt(rng, 1, Math.max(1, maxCoord - 1))];
  }
  if (symmetry) {
    const mid = maxCoord / 2;
    if (target === 2) {
      const spread = randInt(rng, 1, Math.max(1, Math.floor(mid)));
      const a = clamp(Math.round(mid - spread), 0, maxCoord);
      const b = maxCoord - a;
      return a === b ? [0, maxCoord] : [a, b];
    }
    if (target === 3) {
      return [0, Math.round(mid), maxCoord];
    }
    // 4 symmetric
    const inner = clamp(Math.round(mid) - 1, 1, Math.max(1, maxCoord - 1));
    const mirrorInner = maxCoord - inner;
    const set = new Set([0, inner, mirrorInner, maxCoord]);
    let fill = 1;
    while (set.size < 4 && fill < maxCoord) {
      set.add(fill);
      fill++;
    }
    return Array.from(set).sort((a, b) => a - b);
  }

  // Asymmetric: pick spread-out indices with randomness
  const out: number[] = [];
  for (let i = 0; i < target; i++) {
    const ideal = (i * maxCoord) / (target - 1);
    const jitter = randInt(rng, -1, 1);
    let cand = clamp(Math.round(ideal + jitter), 0, maxCoord);
    while (out.includes(cand)) {
      cand = (cand + 1) % (maxCoord + 1);
    }
    out.push(cand);
  }
  return out.sort((a, b) => a - b);
}

/**
 * 1. Serpent / Switchback — sweeping S-curves with randomized bend counts, sweep depth,
 * and feeder/parallel lanes + twin base gates.
 */
function buildSerpent(
  spec: SizeSpec,
  spawnCount: number,
  twistiness: GeneratorTwistiness,
  symmetry: boolean,
  rng: () => number
): ArchetypeBuildResult {
  const flows: FlowOrientation[] = ['w2e', 'e2w', 'n2s', 's2n'];
  const flow = flows[randInt(rng, 0, flows.length - 1)];
  const mirrorV = rng() < 0.5;
  const grid = new TacticalGrid(spec, flow, mirrorV);
  const U = grid.uMax;
  const V = grid.vMax;

  // Choose bend stations across U based on twistiness
  const bendTarget =
    twistiness === 'short'
      ? 2
      : twistiness === 'balanced'
      ? randInt(rng, 3, 4)
      : Math.min(Math.max(4, Math.floor((U - 2) / 1.5)), randInt(rng, 5, 6));

  const bendUs: number[] = [];
  if (U >= 4) {
    const step = (U - 2) / Math.max(1, bendTarget);
    for (let i = 0; i < bendTarget; i++) {
      let u = Math.round(1 + i * step + (i > 0 && rng() < 0.4 ? (rng() < 0.5 ? -0 : 0) : 0));
      u = clamp(u, 1, U - 2);
      if (bendUs.length === 0 || u > bendUs[bendUs.length - 1]) {
        bendUs.push(u);
      }
    }
    // Guarantee at least 2 distinct vertical/horizontal folds
    if (bendUs.length < 2) {
      bendUs.splice(0, bendUs.length, 1, Math.max(2, U - 2));
    }
  }

  const midV = Math.floor(V / 2);
  const highV = randInt(rng, 0, 1);
  const lowV = V - randInt(rng, 0, 1);

  if (symmetry) {
    // Symmetric twin opposing S-curves converging on twin base flanks
    const topPts: [number, number][] = [];
    const botPts: [number, number][] = [];
    let flip = false;
    for (let i = 0; i < bendUs.length; i++) {
      const u = bendUs[i];
      const vTop = flip ? midV - 1 : highV;
      const vBot = V - vTop;
      topPts.push([u, clamp(vTop, 0, midV)]);
      botPts.push([u, clamp(vBot, midV, V)]);
      flip = !flip;
    }

    const startTop: [number, number] = [0, clamp(highV, 0, midV - 1)];
    const startBot: [number, number] = [0, V - startTop[1]];
    const fullTop: [number, number][] = [startTop, ...topPts, [U - 1, clamp(1, 0, midV - 1)], [U, midV]];
    const fullBot: [number, number][] = [startBot, ...botPts, [U - 1, V - clamp(1, 0, midV - 1)], [U, midV]];

    grid.carvePathUV(fullTop, true);
    grid.carvePathUV(fullBot, true);

    // Cross-links between mirrored bends for dynamic rerouting
    for (let i = 0; i < bendUs.length; i += 2) {
      const u = bendUs[i];
      grid.carvePathUV([
        [u, topPts[i][1]],
        [u, botPts[i][1]],
      ], false);
    }

    // Extra bypass gates into base
    grid.carvePathUV([[U - 1, midV], [U, midV]], true);
    grid.carvePathUV([[U - 1, topPts[topPts.length - 1][1]], [U - 1, botPts[botPts.length - 1][1]]], false);

    grid.markBaseUV(U, midV);
    const spVs = pickDistinctPositions(spawnCount, V, true, rng);
    for (const sv of spVs) {
      grid.markSpawnUV(0, sv);
      const nearest = sv <= midV ? startTop : startBot;
      grid.carvePathUV([[0, sv], nearest], false);
    }
  } else {
    // Sweeping single-backbone serpent + flanking secondary lane & cross-links
    const spine: [number, number][] = [];
    let goHigh = rng() < 0.5;
    const startV = goHigh ? highV : lowV;
    spine.push([0, startV]);
    for (let i = 0; i < bendUs.length; i++) {
      const u = bendUs[i];
      const nextV = goHigh ? lowV : highV;
      spine.push([u, goHigh ? highV : lowV]);
      spine.push([u, nextV]);
      goHigh = !goHigh;
    }

    const baseV = clamp(midV + randInt(rng, -1, 1), 1, V - 1);
    const lastU = bendUs[bendUs.length - 1];
    spine.push([U - 1, spine[spine.length - 1][1]]);
    spine.push([U - 1, baseV]);
    spine.push([U, baseV]);
    grid.carvePathUV(spine, true);

    // Secondary counter-loop / bypass so barricade slots have tactical detour freedom
    const altV = baseV <= midV ? lowV : highV;
    grid.carvePathUV([
      [0, altV],
      [lastU, altV],
      [U - 1, altV],
      [U - 1, baseV],
    ], true);
    // Mid-arena vertical connectors across switchbacks
    if (bendUs.length >= 2) {
      grid.carvePathUV([
        [bendUs[0], highV],
        [bendUs[0], lowV],
      ], false);
      grid.carvePathUV([
        [bendUs[bendUs.length - 1], highV],
        [bendUs[bendUs.length - 1], lowV],
      ], false);
    }

    // Extra distinct gate entering base from opposite flank
    const gateV = baseV <= midV ? Math.min(V, baseV + 1) : Math.max(0, baseV - 1);
    grid.carvePathUV([
      [U - 1, gateV],
      [U, gateV],
      [U, baseV],
    ], true);
    if (baseV > 0 && baseV < V) {
      const topGateV = baseV - 1;
      grid.carvePathUV([
        [U - 1, topGateV],
        [U, topGateV],
        [U, baseV],
      ], true);
    }

    grid.markBaseUV(U, baseV);
    const spVs = pickDistinctPositions(spawnCount, V, false, rng);
    for (const sv of spVs) {
      grid.markSpawnUV(0, sv);
      const joinU = sv === startV || sv === altV ? 0 : Math.min(bendUs[0], 1);
      grid.carvePathUV([[0, sv], [joinU, sv]], true);
      if (joinU > 0) {
        grid.carvePathUV([[joinU, sv], [joinU, highV]], false);
      }
    }
  }

  const out = grid.exportGraph(symmetry, rng, 10);
  return {
    archetype: 'serpent',
    ...out,
    preferredWaterRects: [],
    extraTallCover: 0,
    flow,
  };
}

/**
 * 2. Split Fork / Diamond — 1 or 2 chained diamond split/rejoin stages with outer wings
 * and randomized hub positions.
 */
function buildSplitFork(
  spec: SizeSpec,
  spawnCount: number,
  twistiness: GeneratorTwistiness,
  symmetry: boolean,
  rng: () => number
): ArchetypeBuildResult {
  const flows: FlowOrientation[] = ['w2e', 'e2w', 'n2s', 's2n'];
  const flow = flows[randInt(rng, 0, flows.length - 1)];
  const mirrorV = rng() < 0.5;
  const grid = new TacticalGrid(spec, flow, mirrorV);
  const U = grid.uMax;
  const V = grid.vMax;
  const midV = Math.floor(V / 2);

  const stages = twistiness === 'short' ? 1 : twistiness === 'winding' && U >= 8 ? 2 : rng() < 0.45 && U >= 8 ? 2 : 1;
  const baseV = symmetry ? midV : clamp(midV + randInt(rng, -1, 1), 1, V - 1);
  grid.markBaseUV(U, baseV);

  const addDiamond = (uStart: number, uEnd: number, centerV: number, halfSpan: number) => {
    const uMid = Math.round((uStart + uEnd) * 0.5);
    const vTop = clamp(centerV - halfSpan, 0, centerV - 1);
    const vBot = clamp(centerV + halfSpan, centerV + 1, V);
    grid.carvePathUV([[uStart, centerV], [uStart, vTop], [uMid, vTop], [uEnd, vTop], [uEnd, centerV]], true);
    grid.carvePathUV([[uStart, centerV], [uStart, vBot], [uMid, vBot], [uEnd, vBot], [uEnd, centerV]], true);
    // Optional center spine for extra fork choices
    if (halfSpan >= 2 || rng() < 0.5) {
      grid.carvePathUV([[uStart, centerV], [uEnd, centerV]], true);
    }
    return { uMid, vTop, vBot };
  };

  if (stages === 1) {
    const u1 = clamp(randInt(rng, 1, 2), 1, Math.floor(U * 0.35));
    const u2 = clamp(U - randInt(rng, 1, 2), u1 + 3, U - 1);
    const span = clamp(Math.floor(V / 2), 2, Math.floor(V / 2));
    const d = addDiamond(u1, u2, midV, span);

    // Outer wing bypasses on wider maps
    if (twistiness !== 'short' && V >= 6) {
      grid.carvePathUV([[0, d.vTop], [u1, d.vTop]], true);
      grid.carvePathUV([[0, d.vBot], [u1, d.vBot]], true);
    }
    // Feed diamond into base from multiple gates
    grid.carvePathUV([[u2, d.vTop], [U, d.vTop], [U, baseV]], true);
    grid.carvePathUV([[u2, d.vBot], [U, d.vBot], [U, baseV]], true);
    grid.carvePathUV([[u2, midV], [U, baseV]], true);

    const spVs = pickDistinctPositions(spawnCount, V, symmetry, rng);
    for (const sv of spVs) {
      grid.markSpawnUV(0, sv);
      grid.carvePathUV([[0, sv], [u1, sv]], true);
      if (sv < d.vTop || sv > d.vBot) {
        grid.carvePathUV([[u1, sv], [u1, midV]], false);
      } else if (sv !== midV && sv !== d.vTop && sv !== d.vBot) {
        grid.carvePathUV([[u1, sv], [u1, sv < midV ? d.vTop : d.vBot]], false);
      }
    }
  } else {
    const splitU = Math.round(U * 0.48) + (symmetry ? 0 : randInt(rng, -1, 1));
    const uMidSplit = clamp(splitU, 4, U - 4);
    const d1 = addDiamond(1, uMidSplit, midV, clamp(randInt(rng, 2, Math.floor(V / 2)), 2, Math.floor(V / 2)));
    const d2 = addDiamond(uMidSplit, U - 1, midV, clamp(randInt(rng, 2, Math.floor(V / 2)), 2, Math.floor(V / 2)));

    // Cross-bridge connecting outer wings directly
    grid.carvePathUV([[d1.uMid, d1.vTop], [d2.uMid, d2.vTop]], true);
    grid.carvePathUV([[d1.uMid, d1.vBot], [d2.uMid, d2.vBot]], true);

    // Multi-gate base entry
    grid.carvePathUV([[U - 1, d2.vTop], [U, d2.vTop], [U, baseV]], true);
    grid.carvePathUV([[U - 1, d2.vBot], [U, d2.vBot], [U, baseV]], true);
    grid.carvePathUV([[U - 1, midV], [U, baseV]], true);

    const spVs = pickDistinctPositions(spawnCount, V, symmetry, rng);
    for (const sv of spVs) {
      grid.markSpawnUV(0, sv);
      grid.carvePathUV([[0, sv], [1, sv], [1, midV]], true);
    }
  }

  const out = grid.exportGraph(symmetry, rng, 11);
  return {
    archetype: 'split_fork',
    ...out,
    preferredWaterRects: [],
    extraTallCover: 0,
    flow,
  };
}

/**
 * 3. Multi-Spawn Pincer — base at center or random edge, spawns spread around opposite edges/corners,
 * carved with occupancy-penalized randomized Dijkstra so arms genuinely wrap & vary per seed.
 */
function buildPincer(
  spec: SizeSpec,
  spawnCount: number,
  twistiness: GeneratorTwistiness,
  symmetry: boolean,
  rng: () => number
): ArchetypeBuildResult {
  const flows: FlowOrientation[] = ['w2e', 'e2w', 'n2s', 's2n'];
  const flow = flows[randInt(rng, 0, flows.length - 1)];
  const grid = new TacticalGrid(spec, flow, false);
  const C = grid.cols - 1;
  const R = grid.rows - 1;
  const midC = Math.floor(C / 2);
  const midR = Math.floor(R / 2);

  // Place base either centrally (70%) or on a random edge (30%, never when symmetry forces center)
  const centerBase = symmetry || rng() < 0.72;
  let baseCell: Cell;
  if (centerBase) {
    baseCell = symmetry
      ? { c: midC, r: midR }
      : {
          c: clamp(midC + randInt(rng, -1, 1), 2, C - 2),
          r: clamp(midR + randInt(rng, -1, 1), 2, R - 2),
        };
  } else {
    const edge = randInt(rng, 0, 3);
    if (edge === 0) baseCell = { c: C, r: clamp(midR + randInt(rng, -1, 1), 1, R - 1) };
    else if (edge === 1) baseCell = { c: 0, r: clamp(midR + randInt(rng, -1, 1), 1, R - 1) };
    else if (edge === 2) baseCell = { c: clamp(midC + randInt(rng, -2, 2), 2, C - 2), r: R };
    else baseCell = { c: clamp(midC + randInt(rng, -2, 2), 2, C - 2), r: 0 };
  }
  grid.markBasePhysical(baseCell.c, baseCell.r);

  // Pick spawn coordinates around perimeter far from base
  const candidates: Cell[] = [];
  if (centerBase) {
    candidates.push(
      { c: 0, r: 0 },
      { c: C, r: 0 },
      { c: 0, r: R },
      { c: C, r: R },
      { c: midC, r: 0 },
      { c: midC, r: R },
      { c: 0, r: midR },
      { c: C, r: midR }
    );
  } else {
    for (let r = 0; r <= R; r += Math.max(1, Math.floor(R / 2))) {
      for (let c = 0; c <= C; c += Math.max(1, Math.floor(C / 2))) {
        if (Math.abs(c - baseCell.c) + Math.abs(r - baseCell.r) >= 4) {
          candidates.push({ c, r });
        }
      }
    }
  }

  let spawns: Cell[] = [];
  if (symmetry && centerBase) {
    if (spawnCount === 1) spawns = [{ c: 0, r: midR }];
    else if (spawnCount === 2) spawns = rng() < 0.5 ? [{ c: 0, r: midR }, { c: C, r: midR }] : [{ c: midC, r: 0 }, { c: midC, r: R }];
    else if (spawnCount === 3) spawns = [{ c: 0, r: 0 }, { c: 0, r: R }, { c: C, r: midR }];
    else spawns = [{ c: 0, r: 0 }, { c: C, r: 0 }, { c: 0, r: R }, { c: C, r: R }];
  } else {
    const cornerPool = shuffleInPlace(candidates.slice(0, Math.min(4, candidates.length)), rng);
    const extraPool = shuffleInPlace(candidates.slice(Math.min(4, candidates.length)), rng);
    spawns = [...cornerPool, ...extraPool].slice(0, spawnCount);
  }

  const occupancy = new Map<string, number>();
  const reusePenalty = twistiness === 'short' ? 1.5 : twistiness === 'balanced' ? 5.0 : 8.5;
  const turnNoise = twistiness === 'short' ? 0.5 : twistiness === 'balanced' ? 2.2 : 4.2;

  // Inner tactical collar around base so enemies always have >=3 distinct entries & rerouting
  const collarOffsets: [number, number][] = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  const gates: Cell[] = [];
  for (const [dc, dr] of collarOffsets) {
    const g = { c: baseCell.c + dc, r: baseCell.r + dr };
    if (grid.inBounds(g.c, g.r)) {
      gates.push(g);
      grid.addCellEdge(g, baseCell);
    }
  }

  // Connect adjacent gate ring corners so flanking arms can divert between gates
  const corners = [
    { c: baseCell.c - 1, r: baseCell.r - 1 },
    { c: baseCell.c + 1, r: baseCell.r - 1 },
    { c: baseCell.c - 1, r: baseCell.r + 1 },
    { c: baseCell.c + 1, r: baseCell.r + 1 },
  ].filter((pt) => grid.inBounds(pt.c, pt.r));
  for (const corner of corners) {
    for (const g of gates) {
      if (Math.abs(corner.c - g.c) + Math.abs(corner.r - g.r) === 1) {
        grid.addCellEdge(corner, g);
      }
    }
  }

  if (spawnCount === 1) {
    const sp = spawns[0];
    grid.markSpawnPhysical(sp.c, sp.r);
    // Split 1 spawn into two dramatic opposing pincer arms
    const gA = gates[0];
    const gB = gates[gates.length - 1];
    grid.carveWeightedPath(sp, gA, occupancy, rng, { reusePenalty, turnNoise });
    const blockMid = new Set<string>([grid.key(baseCell.c, baseCell.r)]);
    grid.carveWeightedPath(sp, gB, occupancy, rng, { forbidden: blockMid, reusePenalty: reusePenalty + 4, turnNoise });
    if (symmetry) {
      // Mirror across vertical axis for clean twin pincers
      grid.carvePathPhysical([
        { c: sp.c, r: sp.r },
        { c: sp.c, r: 0 },
        { c: baseCell.c, r: 0 },
        { c: baseCell.c, r: baseCell.r - 1 },
      ], false);
      grid.carvePathPhysical([
        { c: sp.c, r: sp.r },
        { c: sp.c, r: R },
        { c: baseCell.c, r: R },
        { c: baseCell.c, r: baseCell.r + 1 },
      ], false);
    }
  } else {
    const baseSet = new Set<string>([grid.key(baseCell.c, baseCell.r)]);
    for (let i = 0; i < spawns.length; i++) {
      const sp = spawns[i];
      grid.markSpawnPhysical(sp.c, sp.r);
      // Aim each spawn at the nearest distinct gate
      const sortedGates = [...gates].sort(
        (a, b) =>
          Math.abs(a.c - sp.c) + Math.abs(a.r - sp.r) - (Math.abs(b.c - sp.c) + Math.abs(b.r - sp.r))
      );
      const targetGate = sortedGates[i % sortedGates.length];

      if (symmetry && centerBase && i < 2 && spawns.length === 2) {
        // Clean symmetric paths
        grid.carvePathPhysical([sp, targetGate], true);
      } else {
        grid.carveWeightedPath(sp, targetGate, occupancy, rng, {
          forbidden: baseSet,
          reusePenalty,
          turnNoise,
        });
      }
    }
  }

  const out = grid.exportGraph(symmetry, rng, symmetry ? 8 : 12);
  return {
    archetype: 'pincer',
    ...out,
    preferredWaterRects: [],
    extraTallCover: 0,
    flow,
  };
}

/**
 * 4. Canal / Bridge Crossing — a full-span water divide separates spawns from the base,
 * crossed strictly via 2–3 narrow, well-spaced bridges leaving wide Gunboat basins between them.
 */
function buildCanalCrossing(
  spec: SizeSpec,
  spawnCount: number,
  twistiness: GeneratorTwistiness,
  symmetry: boolean,
  rng: () => number
): ArchetypeBuildResult {
  const flows: FlowOrientation[] = ['w2e', 'e2w', 'n2s', 's2n'];
  const flow = flows[randInt(rng, 0, flows.length - 1)];
  const mirrorV = rng() < 0.5;
  const grid = new TacticalGrid(spec, flow, mirrorV);
  const U = grid.uMax;
  const V = grid.vMax;
  const midV = Math.floor(V / 2);

  // Pick the divide column/row near middle (never hugging spawn or base banks)
  const uDivide = symmetry
    ? Math.floor(U / 2)
    : clamp(Math.floor(U / 2) + randInt(rng, -1, 1), 3, U - 3);
  const uWest = uDivide - 1;
  const uEast = uDivide + 1;

  // Pick 2 (Small) or 2–3 (Medium/Large) bridge positions spaced >= 2 cells apart so wide water sits between
  let bridgeVs: number[] = [];
  if (spec.rows <= 6 || (rng() < 0.45 && spec.rows <= 7)) {
    const bTop = clamp(randInt(rng, 0, 1), 0, Math.max(0, midV - 1));
    const bBot = symmetry ? V - bTop : clamp(V - randInt(rng, 0, 1), Math.min(V, midV + 1), V);
    bridgeVs = bBot - bTop >= 2 ? [bTop, bBot] : [0, V];
  } else {
    const bTop = clamp(randInt(rng, 0, 1), 0, 1);
    const bBot = symmetry ? V - bTop : clamp(V - randInt(rng, 0, 1), V - 1, V);
    bridgeVs = [bTop, midV, bBot].filter((v, idx, arr) => arr.indexOf(v) === idx);
  }
  bridgeVs.sort((a, b) => a - b);

  // Carve straight bridges across the divide & pin/lock jitter on bridge & bank endpoints
  for (const bv of bridgeVs) {
    grid.carvePathUV([
      [uWest, bv],
      [uDivide, bv],
      [uEast, bv],
    ], true);
    for (const u of [uWest, uDivide, uEast]) {
      const k = grid.keyUV(u, bv);
      grid.pinnedKeys.add(k);
      grid.noJitterKeys.add(k);
    }
  }

  // Bank collectors so enemies can divert between bridges if a gate is barricaded
  const vMinBridge = bridgeVs[0];
  const vMaxBridge = bridgeVs[bridgeVs.length - 1];
  grid.carvePathUV([[uWest, vMinBridge], [uWest, vMaxBridge]], false);
  grid.carvePathUV([[uEast, vMinBridge], [uEast, vMaxBridge]], false);

  // Approach bank (spawn -> west bridge bank)
  const spVs = pickDistinctPositions(spawnCount, V, symmetry, rng);
  for (const sv of spVs) {
    grid.markSpawnUV(0, sv);
    if (twistiness === 'winding' && uWest >= 2) {
      const kinkU = Math.max(1, uWest - 1);
      const kinkV = sv <= midV ? Math.min(V, sv + 1) : Math.max(0, sv - 1);
      grid.carvePathUV([[0, sv], [kinkU, sv], [kinkU, kinkV], [uWest, kinkV]], true);
      if (kinkV < vMinBridge) grid.carvePathUV([[uWest, kinkV], [uWest, vMinBridge]], false);
      if (kinkV > vMaxBridge) grid.carvePathUV([[uWest, kinkV], [uWest, vMaxBridge]], false);
    } else if (twistiness === 'balanced' && uWest >= 2) {
      const stepU = Math.max(1, Math.floor(uWest * 0.5));
      grid.carvePathUV([[0, sv], [stepU, sv], [uWest, sv]], true);
      if (sv < vMinBridge) grid.carvePathUV([[uWest, sv], [uWest, vMinBridge]], false);
      if (sv > vMaxBridge) grid.carvePathUV([[uWest, sv], [uWest, vMaxBridge]], false);
    } else {
      grid.carvePathUV([[0, sv], [uWest, sv]], true);
      if (sv < vMinBridge) grid.carvePathUV([[uWest, sv], [uWest, vMinBridge]], false);
      if (sv > vMaxBridge) grid.carvePathUV([[uWest, sv], [uWest, vMaxBridge]], false);
    }
  }

  // Far bank (east bridge bank -> base) with multiple base gates
  const baseV = symmetry ? midV : clamp(midV + randInt(rng, -1, 1), 1, V - 1);
  grid.markBaseUV(U, baseV);
  for (const bv of bridgeVs) {
    grid.carvePathUV([[uEast, bv], [U, bv], [U, baseV]], true);
  }
  grid.carvePathUV([[uEast, baseV], [U, baseV]], true);

  // Build spanning preferred water rect along the divide axis (centered on uDivide)
  const isHoriz = flow === 'w2e' || flow === 'e2w';
  const divWorld = grid.worldCenterUV(uDivide, midV);
  const preferredWaterRects: RectShape[] = [];
  if (isHoriz) {
    const rw = Math.round(clamp(grid.dx * 1.15, 86, 118));
    preferredWaterRects.push({
      kind: 'rect',
      x: round1(clamp(divWorld.x - rw * 0.5, 16, spec.width - rw - 16)),
      y: 12,
      width: rw,
      height: spec.height - 24,
    });
  } else {
    const rh = Math.round(clamp(grid.dy * 1.12, 82, 112));
    preferredWaterRects.push({
      kind: 'rect',
      x: 12,
      y: round1(clamp(divWorld.y - rh * 0.5, 16, spec.height - rh - 16)),
      width: spec.width - 24,
      height: rh,
    });
  }

  const out = grid.exportGraph(symmetry, rng, 8);
  return {
    archetype: 'canal_crossing',
    ...out,
    preferredWaterRects,
    extraTallCover: 0,
    flow,
  };
}

/**
 * 5. Spiral / Fortress — concentric outer perimeter loop weaving CW/CCW around an inner courtyard
 * and breaching 3–4 fortress gates around the core.
 */
function buildSpiralFortress(
  spec: SizeSpec,
  spawnCount: number,
  twistiness: GeneratorTwistiness,
  symmetry: boolean,
  rng: () => number
): ArchetypeBuildResult {
  const flows: FlowOrientation[] = ['w2e', 'e2w', 'n2s', 's2n'];
  const flow = flows[randInt(rng, 0, flows.length - 1)];
  const grid = new TacticalGrid(spec, flow, false);
  const C = grid.cols - 1;
  const R = grid.rows - 1;
  const midC = Math.floor(C / 2);
  const midR = Math.floor(R / 2);
  const cw = rng() < 0.5;

  const baseC = symmetry || spec.cols <= 9 ? midC : clamp(midC + randInt(rng, -1, 1), 3, C - 3);
  const baseR = symmetry || spec.rows <= 6 ? midR : clamp(midR + randInt(rng, -1, 1), 2, R - 2);
  grid.markBasePhysical(baseC, baseR);

  // Outer perimeter ring
  grid.carvePathPhysical(
    [
      { c: 0, r: 0 },
      { c: C, r: 0 },
      { c: C, r: R },
      { c: 0, r: R },
      { c: 0, r: 0 },
    ],
    true
  );

  // Inner fortress ring around base (offset by 1-2 cells)
  const inL = Math.max(1, baseC - 2);
  const inR = Math.min(C - 1, baseC + 2);
  const inT = Math.max(1, baseR - 1);
  const inB = Math.min(R - 1, baseR + 1);

  if (twistiness === 'short') {
    // Direct outer-to-inner fortress gates
    grid.carvePathPhysical([{ c: 0, r: baseR }, { c: baseC, r: baseR }], true);
    grid.carvePathPhysical([{ c: C, r: baseR }, { c: baseC, r: baseR }], true);
    grid.carvePathPhysical([{ c: baseC, r: 0 }, { c: baseC, r: baseR }], false);
    grid.carvePathPhysical([{ c: baseC, r: R }, { c: baseC, r: baseR }], false);
  } else {
    // Inner citadel ring
    grid.carvePathPhysical(
      [
        { c: inL, r: inT },
        { c: inR, r: inT },
        { c: inR, r: inB },
        { c: inL, r: inB },
        { c: inL, r: inT },
      ],
      true
    );

    // Spiral spoke connectors linking outer perimeter to inner ring (rotated by CW/CCW)
    if (cw) {
      grid.carvePathPhysical([{ c: inL, r: 0 }, { c: inL, r: inT }], false);
      grid.carvePathPhysical([{ c: C, r: inT }, { c: inR, r: inT }], true);
      grid.carvePathPhysical([{ c: inR, r: R }, { c: inR, r: inB }], false);
      if (twistiness === 'balanced') {
        grid.carvePathPhysical([{ c: 0, r: inB }, { c: inL, r: inB }], true);
      }
    } else {
      grid.carvePathPhysical([{ c: inR, r: 0 }, { c: inR, r: inT }], false);
      grid.carvePathPhysical([{ c: 0, r: inT }, { c: inL, r: inT }], true);
      grid.carvePathPhysical([{ c: inL, r: R }, { c: inL, r: inB }], false);
      if (twistiness === 'balanced') {
        grid.carvePathPhysical([{ c: C, r: inB }, { c: inR, r: inB }], true);
      }
    }

    // 4 inner gates breaching base core
    grid.carvePathPhysical([{ c: inL, r: baseR }, { c: baseC, r: baseR }], true);
    grid.carvePathPhysical([{ c: inR, r: baseR }, { c: baseC, r: baseR }], true);
    grid.carvePathPhysical([{ c: baseC, r: inT }, { c: baseC, r: baseR }], false);
    grid.carvePathPhysical([{ c: baseC, r: inB }, { c: baseC, r: baseR }], false);
  }

  // Place spawns on outer corners / edges
  const spawnPool: Cell[] = symmetry
    ? spawnCount === 1
      ? [{ c: 0, r: baseR }]
      : spawnCount === 2
      ? [{ c: 0, r: 0 }, { c: C, r: R }]
      : spawnCount === 3
      ? [{ c: 0, r: 0 }, { c: 0, r: R }, { c: C, r: baseR }]
      : [{ c: 0, r: 0 }, { c: C, r: 0 }, { c: 0, r: R }, { c: C, r: R }]
    : shuffleInPlace(
        [
          { c: 0, r: 0 },
          { c: C, r: 0 },
          { c: 0, r: R },
          { c: C, r: R },
          { c: midC, r: 0 },
          { c: midC, r: R },
        ],
        rng
      ).slice(0, spawnCount);

  for (const sp of spawnPool) {
    grid.markSpawnPhysical(sp.c, sp.r);
  }

  const out = grid.exportGraph(symmetry, rng, 6);
  return {
    archetype: 'spiral_fortress',
    ...out,
    preferredWaterRects: [],
    extraTallCover: 0,
    flow,
  };
}

/**
 * 6. Open Arena / Blitz — aggressive multi-lane blitz corridors with cross-links
 * and bonus tall LOS bunker cover between lanes.
 */
function buildOpenArena(
  spec: SizeSpec,
  spawnCount: number,
  twistiness: GeneratorTwistiness,
  symmetry: boolean,
  rng: () => number
): ArchetypeBuildResult {
  const flows: FlowOrientation[] = ['w2e', 'e2w', 'n2s', 's2n'];
  const flow = flows[randInt(rng, 0, flows.length - 1)];
  const mirrorV = rng() < 0.5;
  const grid = new TacticalGrid(spec, flow, mirrorV);
  const U = grid.uMax;
  const V = grid.vMax;
  const midV = Math.floor(V / 2);

  const laneCount = Math.max(2, Math.min(4, Math.max(spawnCount, spec.rows >= 7 ? 3 : 2)));
  const laneVs = pickDistinctPositions(laneCount, V, true, rng);
  const baseV = symmetry ? midV : clamp(midV + randInt(rng, -1, 1), 1, V - 1);
  grid.markBaseUV(U, baseV);

  for (let i = 0; i < laneVs.length; i++) {
    const v = laneVs[i];
    if (twistiness === 'short') {
      grid.carvePathUV([[0, v], [U - 1, v], [U, v], [U, baseV]], true);
    } else if (twistiness === 'balanced') {
      const kU = clamp(Math.floor(U * 0.45) + (symmetry ? 0 : randInt(rng, -1, 1)), 2, U - 2);
      const offsetV = v <= midV ? Math.min(midV, v + (rng() < 0.5 ? 1 : 0)) : Math.max(midV, v - (rng() < 0.5 ? 1 : 0));
      grid.carvePathUV([[0, v], [kU, v], [kU, offsetV], [U - 1, offsetV], [U - 1, v], [U, v], [U, baseV]], true);
    } else {
      const u1 = clamp(2, 1, U - 3);
      const u2 = clamp(U - 2, u1 + 1, U - 1);
      const bump = v === midV ? (i % 2 === 0 ? 1 : -1) : v < midV ? 1 : -1;
      const mv = clamp(v + bump, 0, V);
      grid.carvePathUV([[0, v], [u1, v], [u1, mv], [u2, mv], [u2, v], [U, v], [U, baseV]], true);
    }
  }

  // Aggressive open-arena cross-links across the middle so swarms split constantly
  const linkCols = twistiness === 'short' ? [Math.floor(U / 2)] : [Math.floor(U / 3), Math.floor((U * 2) / 3)];
  for (const lu of linkCols) {
    grid.carvePathUV([[lu, laneVs[0]], [lu, laneVs[laneVs.length - 1]]], false);
  }
  grid.carvePathUV([[U - 1, laneVs[0]], [U - 1, laneVs[laneVs.length - 1]]], false);

  const spVs = pickDistinctPositions(spawnCount, V, symmetry, rng);
  for (const sv of spVs) {
    grid.markSpawnUV(0, sv);
    grid.carvePathUV([[0, sv], [1, sv]], true);
    if (!laneVs.includes(sv)) {
      const nearest = [...laneVs].sort((a, b) => Math.abs(a - sv) - Math.abs(b - sv))[0];
      grid.carvePathUV([[1, sv], [1, nearest]], false);
    }
  }

  const out = grid.exportGraph(symmetry, rng, 11);
  return {
    archetype: 'open_arena',
    ...out,
    preferredWaterRects: [],
    extraTallCover: 2,
    flow,
  };
}

function buildArchetypeTopology(
  archetype: ConcreteGeneratorArchetype,
  spec: SizeSpec,
  spawnCount: number,
  twistiness: GeneratorTwistiness,
  symmetry: boolean,
  rng: () => number
): ArchetypeBuildResult {
  switch (archetype) {
    case 'serpent':
      return buildSerpent(spec, spawnCount, twistiness, symmetry, rng);
    case 'split_fork':
      return buildSplitFork(spec, spawnCount, twistiness, symmetry, rng);
    case 'pincer':
      return buildPincer(spec, spawnCount, twistiness, symmetry, rng);
    case 'canal_crossing':
      return buildCanalCrossing(spec, spawnCount, twistiness, symmetry, rng);
    case 'spiral_fortress':
      return buildSpiralFortress(spec, spawnCount, twistiness, symmetry, rng);
    case 'open_arena':
      return buildOpenArena(spec, spawnCount, twistiness, symmetry, rng);
  }
}

// ---------------------------------------------------------------------------
// Barricade slot assignment (works across any planar graph topology)
// ---------------------------------------------------------------------------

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

function countOpenBaseEntries(graph: CompiledGraph, blockedEdges: Set<string>): number {
  const baseSet = new Set(graph.baseNodeIndices);
  let open = 0;
  for (const e of graph.edges) {
    if (baseSet.has(e.toIdx) || baseSet.has(e.fromIdx)) {
      if (!blockedEdges.has(e.id)) open++;
    }
  }
  return open;
}

function assignBarricadeSlots(
  levelShell: LevelDef,
  preset: GeneratorBlockingPreset,
  rng: () => number
): BarricadeSlotDef[] {
  const nodeMap = new Map(levelShell.nodes.map((n) => [n.id, n]));
  const graph = compileLevelGraph(levelShell);
  const baseSet = new Set(graph.baseNodeIndices);

  const nonCutBaseEdges: string[] = [];
  const nonCutOtherEdges: string[] = [];
  for (const e of graph.edges) {
    const check = validateBarricadePlacement(graph, new Set(), [e.id]);
    if (!check.valid) continue;
    if (baseSet.has(e.fromIdx) || baseSet.has(e.toIdx)) {
      nonCutBaseEdges.push(e.id);
    } else {
      nonCutOtherEdges.push(e.id);
    }
  }

  shuffleInPlace(nonCutBaseEdges, rng);
  shuffleInPlace(nonCutOtherEdges, rng);

  const toSlots = (ids: string[]): BarricadeSlotDef[] => {
    const out: BarricadeSlotDef[] = [];
    const seen = new Set<string>();
    for (const eid of ids) {
      if (seen.has(eid)) continue;
      seen.add(eid);
      const s = makeSlotForEdge(`slot_${out.length}`, eid, levelShell.edges, nodeMap);
      if (s) out.push(s);
    }
    return out;
  };

  if (preset === 'open') {
    // Use base entries first (forms a guaranteed cut around base on most archetypes)
    const allBaseEntries = graph.edges
      .filter((e) => baseSet.has(e.fromIdx) || baseSet.has(e.toIdx))
      .map((e) => e.id);
    const nonCutAllBase = allBaseEntries.filter((id) => nonCutBaseEdges.includes(id));

    if (
      nonCutAllBase.length >= 2 &&
      nonCutAllBase.length <= 4 &&
      !validateBarricadePlacement(graph, new Set(), nonCutAllBase).valid
    ) {
      return toSlots(nonCutAllBase);
    }

    // Greedily pick up to 4 non-cut edges prioritizing base entries until all-blocked fails BFS
    const chosen: string[] = [];
    for (const eid of [...nonCutAllBase, ...nonCutOtherEdges]) {
      if (chosen.length >= 4) break;
      chosen.push(eid);
      if (
        chosen.length >= 2 &&
        !validateBarricadePlacement(graph, new Set(), chosen).valid
      ) {
        return toSlots(chosen);
      }
    }
    return toSlots(nonCutAllBase.slice(0, 4));
  }

  if (preset === 'mixed') {
    const ordered = [...nonCutBaseEdges, ...nonCutOtherEdges];
    const target = Math.min(3, Math.max(2, ordered.length >= 3 ? (rng() < 0.55 ? 3 : 2) : 2));
    const chosen: string[] = [];
    for (const eid of ordered) {
      if (chosen.length >= target) break;
      const cand = [...chosen, eid];
      if (validateBarricadePlacement(graph, new Set(), cand).valid) {
        chosen.push(eid);
      }
    }
    return toSlots(chosen);
  }

  // locked: 1–2 slots, prioritize non-base-entry edges first so >=2 open base entries stay wide open
  const ordered = [...nonCutOtherEdges, ...nonCutBaseEdges];
  const target = ordered.length >= 2 && rng() < 0.6 ? 2 : 1;
  const chosen: string[] = [];
  for (const eid of ordered) {
    if (chosen.length >= target) break;
    const cand = [...chosen, eid];
    if (!validateBarricadePlacement(graph, new Set(), cand).valid) continue;
    if (countOpenBaseEntries(graph, new Set(cand)) >= 2) {
      chosen.push(eid);
    }
  }
  return toSlots(chosen);
}

// ---------------------------------------------------------------------------
// Water Styles & Cover Density
// ---------------------------------------------------------------------------

function shapeWithinBounds(shape: TerrainShape, width: number, height: number, margin: number): boolean {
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

function shapeIntersectsRoadsOrPads(shape: TerrainShape, level: LevelDef, roadPadding: number): boolean {
  const nodeMap = new Map(level.nodes.map((n) => [n.id, n]));
  for (const e of level.edges) {
    const a = nodeMap.get(e.from);
    const b = nodeMap.get(e.to);
    if (!a || !b) continue;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(2, Math.ceil(len / 10));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = a.x + (b.x - a.x) * t;
      const py = a.y + (b.y - a.y) * t;
      if (circleIntersectsShape(px, py, PATH_HALF_WIDTH + roadPadding, shape)) {
        return true;
      }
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

function generateCanals(
  level: LevelDef,
  symmetry: boolean,
  rng: () => number,
  preferredRects: RectShape[] = []
): WaterZoneDef[] {
  const { mapWidth: W, mapHeight: H } = level;
  const targetCount = level.mapSize === 'small' ? 2 : level.mapSize === 'medium' ? 3 : 4;
  const zones: WaterZoneDef[] = [];

  // 1. Honor archetype-aligned spanning canal rects first (e.g. Canal / Bridge Crossing)
  for (const r of preferredRects) {
    if (zones.length >= targetCount) break;
    const isHoriz = r.width >= r.height;
    const thick = round1(
      clamp(isHoriz ? r.height : r.width, Math.max(GUNBOAT_RADIUS * 2 + 18, 62), 92)
    );
    const shape: RectShape = isHoriz
      ? {
          kind: 'rect',
          x: r.x,
          y: round1(clamp(r.y + (r.height - thick) * 0.5, 12, H - thick - 12)),
          width: r.width,
          height: thick,
        }
      : {
          kind: 'rect',
          x: round1(clamp(r.x + (r.width - thick) * 0.5, 12, W - thick - 12)),
          y: r.y,
          width: thick,
          height: r.height,
        };
    const cand: WaterZoneDef = { id: `gen_w_${zones.length}`, label: 'CANAL', shape };
    if (shapeWithinBounds(shape, W, H, 4) && hasValidGunboatSpotInZone(cand, level)) {
      zones.push(cand);
    }
  }

  // 2. Generate recognizable elongated horizontal & vertical water canal channels (aspect >= 2.2)
  const addChannelCandidate = (shape: RectShape): boolean => {
    if (!shapeWithinBounds(shape, W, H, 8)) return false;
    if (zones.some((z) => shapesTooClose(z.shape, shape, 22))) return false;
    const cand: WaterZoneDef = { id: `gen_w_${zones.length}`, label: 'CANAL', shape };
    if (!hasValidGunboatSpotInZone(cand, level)) return false;
    zones.push(cand);
    return true;
  };

  for (let attempt = 0; attempt < 160 && zones.length < targetCount; attempt++) {
    const horiz = rng() < 0.5;
    const thick = round1(62 + rng() * 20); // Wide enough for Gunboats (r=22) with crisp shorelines
    const minLen = Math.max(Math.round(thick * 2.4), 165);
    const maxLen = horiz
      ? Math.max(minLen + 20, Math.round(W * 0.72))
      : Math.max(minLen + 20, Math.round(H * 0.78));
    const len = round1(Math.min(maxLen, minLen + rng() * (maxLen - minLen)));
    const width = horiz ? len : thick;
    const height = horiz ? thick : len;
    if (width > W - 32 || height > H - 28) continue;

    const x = round1(16 + rng() * Math.max(1, W - width - 32));
    const y = round1(14 + rng() * Math.max(1, H - height - 28));
    const shape: RectShape = { kind: 'rect', x, y, width, height };
    if (!addChannelCandidate(shape)) continue;

    if (symmetry && zones.length < targetCount) {
      const mx = horiz ? x : round1(clamp(W - x - width, 16, W - width - 16));
      const my = horiz ? round1(clamp(H - y - height, 14, H - height - 14)) : y;
      addChannelCandidate({ kind: 'rect', x: mx, y: my, width, height });
    }
  }

  // 3. Deterministic elongated canal sweep fallback (prioritizes true long channels over small ponds)
  if (zones.length < 2) {
    const sweeps: Array<{ horiz: boolean; len: number; thick: number }> = [
      { horiz: true, len: Math.min(Math.round(W * 0.62), 360), thick: 64 },
      { horiz: false, len: Math.min(Math.round(H * 0.68), 320), thick: 64 },
      { horiz: true, len: 184, thick: 62 },
      { horiz: false, len: 184, thick: 62 },
      { horiz: true, len: 140, thick: 60 },
      { horiz: false, len: 140, thick: 60 },
    ];
    for (const sw of sweeps) {
      if (zones.length >= 2) break;
      const width = sw.horiz ? sw.len : sw.thick;
      const height = sw.horiz ? sw.thick : sw.len;
      if (width > W - 24 || height > H - 24) continue;
      for (let gx = 14; gx <= W - width - 14 && zones.length < 2; gx += 32) {
        for (let gy = 14; gy <= H - height - 14 && zones.length < 2; gy += 32) {
          addChannelCandidate({ kind: 'rect', x: gx, y: gy, width, height });
        }
      }
    }
  }

  // 4. Last-resort basin fallback only if the arena layout genuinely leaves zero room for a canal
  if (zones.length < 1) {
    const pw = 64;
    const ph = 58;
    for (let gx = 16; gx <= W - pw - 16 && zones.length < 1; gx += 24) {
      for (let gy = 16; gy <= H - ph - 16 && zones.length < 1; gy += 24) {
        const shape: TerrainShape = { kind: 'rect', x: gx, y: gy, width: pw, height: ph };
        const cand: WaterZoneDef = { id: `gen_w_${zones.length}`, label: 'BASIN', shape };
        if (hasValidGunboatSpotInZone(cand, level)) {
          zones.push(cand);
        }
      }
    }
  }

  if (zones.length === 0) {
    const radius = GUNBOAT_RADIUS + 5;
    for (let gx = radius + 6; gx <= W - radius - 6 && zones.length === 0; gx += 18) {
      for (let gy = radius + 6; gy <= H - radius - 6 && zones.length === 0; gy += 18) {
        const cand: WaterZoneDef = {
          id: 'gen_w_0',
          label: 'BASIN',
          shape: { kind: 'circle', x: gx, y: gy, radius },
        };
        if (hasValidGunboatSpotInZone(cand, level)) {
          zones.push(cand);
        }
      }
    }
  }

  return zones;
}

function generateRiverAndBridges(
  level: LevelDef,
  preferredRects: RectShape[],
  symmetry: boolean,
  rng: () => number
): WaterZoneDef[] {
  const { mapWidth: W, mapHeight: H } = level;
  const zones: WaterZoneDef[] = [];

  // 1. Honor archetype-aligned spanning river rects first
  for (const r of preferredRects) {
    const cand: WaterZoneDef = { id: `gen_r_${zones.length}`, label: 'RIVER', shape: r };
    if (shapeWithinBounds(r, W, H, 4) && hasValidGunboatSpotInZone(cand, level)) {
      zones.push(cand);
    }
  }
  if (zones.length > 0) return zones;

  // 2. Scan candidate vertical or horizontal full-span river strips crossing the arena
  const maxRivers = level.mapSize === 'large' && rng() < 0.45 ? 2 : 1;
  const verticalFirst = rng() < 0.5;
  const tryOrient = (vertical: boolean) => {
    const positions = vertical
      ? [0.5, 0.38, 0.62, 0.3, 0.7].map((f) => Math.round(W * f))
      : [0.5, 0.38, 0.62, 0.3, 0.7].map((f) => Math.round(H * f));
    for (const pos of positions) {
      if (zones.length >= maxRivers) break;
      const thick = randInt(rng, 82, 108);
      const shape: RectShape = vertical
        ? { kind: 'rect', x: round1(clamp(pos - thick * 0.5, 24, W - thick - 24)), y: 12, width: thick, height: H - 24 }
        : { kind: 'rect', x: 12, y: round1(clamp(pos - thick * 0.5, 24, H - thick - 24)), width: W - 24, height: thick };
      if (zones.some((z) => shapesTooClose(z.shape, shape, 80))) continue;
      const cand: WaterZoneDef = { id: `gen_r_${zones.length}`, label: 'RIVER', shape };
      if (hasValidGunboatSpotInZone(cand, level)) {
        zones.push(cand);
      }
    }
  };
  tryOrient(verticalFirst);
  if (zones.length === 0) tryOrient(!verticalFirst);
  if (zones.length > 0) return zones;

  // 3. Fallback to verified canals if geometry left no full-span Gunboat pocket
  return generateCanals(level, symmetry, rng);
}

function generateCoverObstacles(
  level: LevelDef,
  density: GeneratorCoverDensity,
  extraTallCover: number,
  symmetry: boolean,
  rng: () => number
): MapObstacleDef[] {
  if (density === 'none') return [];
  const { mapWidth: W, mapHeight: H } = level;

  const baseTall =
    density === 'light'
      ? level.mapSize === 'small' ? 2 : level.mapSize === 'medium' ? 3 : 4
      : level.mapSize === 'small' ? 3 : level.mapSize === 'medium' ? 5 : 7;
  const baseLow =
    density === 'light'
      ? level.mapSize === 'small' ? 1 : level.mapSize === 'medium' ? 2 : 3
      : level.mapSize === 'small' ? 2 : level.mapSize === 'medium' ? 3 : 5;

  const targetTall = baseTall + (density === 'heavy' ? extraTallCover : Math.min(1, extraTallCover));
  const targetLow = baseLow;
  const obstacles: MapObstacleDef[] = [];

  const tryPlace = (kind: 'tall' | 'low', maxAttempts: number): boolean => {
    for (let i = 0; i < maxAttempts; i++) {
      const useCircle = kind === 'low' ? rng() < 0.55 : rng() < 0.35;
      let shape: MapObstacleDef['shape'];
      if (useCircle) {
        const radius = round1(kind === 'tall' ? 15 + rng() * 9 : 11 + rng() * 7);
        const x = round1(16 + radius + rng() * Math.max(10, W - (16 + radius) * 2));
        const y = round1(16 + radius + rng() * Math.max(10, H - (16 + radius) * 2));
        shape = { kind: 'circle', x, y, radius };
      } else {
        const width = round1(kind === 'tall' ? 28 + rng() * 20 : 22 + rng() * 18);
        const height = round1(kind === 'tall' ? 22 + rng() * 18 : 16 + rng() * 14);
        const x = round1(16 + rng() * Math.max(10, W - width - 32));
        const y = round1(16 + rng() * Math.max(10, H - height - 32));
        shape = { kind: 'rect', x, y, width, height };
      }

      if (shapeIntersectsRoadsOrPads(shape, level, 5)) continue;
      if (level.waterZones.some((z) => shapesTooClose(z.shape, shape, 8))) continue;
      if (obstacles.some((o) => shapesTooClose(o.shape, shape, 12))) continue;

      obstacles.push({
        id: `gen_obs_${obstacles.length}`,
        kind,
        label: kind === 'tall' ? 'BUNKER' : 'COVER',
        blocksPlacement: true,
        blocksLOS: kind === 'tall',
        shape,
      });

      if (symmetry) {
        const mShape: MapObstacleDef['shape'] =
          shape.kind === 'circle'
            ? { kind: 'circle', x: shape.x, y: round1(H - shape.y), radius: shape.radius }
            : { kind: 'rect', x: shape.x, y: round1(H - shape.y - shape.height), width: shape.width, height: shape.height };
        if (
          shapeWithinBounds(mShape, W, H, 12) &&
          !shapeIntersectsRoadsOrPads(mShape, level, 5) &&
          !level.waterZones.some((z) => shapesTooClose(z.shape, mShape, 8)) &&
          !obstacles.some((o) => shapesTooClose(o.shape, mShape, 12))
        ) {
          obstacles.push({
            id: `gen_obs_${obstacles.length}`,
            kind,
            label: kind === 'tall' ? 'BUNKER' : 'COVER',
            blocksPlacement: true,
            blocksLOS: kind === 'tall',
            shape: mShape,
          });
        }
      }
      return true;
    }
    return false;
  };

  for (let i = 0; i < targetTall && obstacles.length < targetTall + targetLow; i++) tryPlace('tall', 50);
  for (let i = 0; i < targetLow && obstacles.length < targetTall + targetLow; i++) tryPlace('low', 45);

  // Fallback ensures at least 1 obstacle when coverDensity !== 'none'
  if (obstacles.length === 0) {
    const radius = 12;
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

// ---------------------------------------------------------------------------
// Strict Reachability & Quality Validator
// ---------------------------------------------------------------------------

export function validateGeneratedLevel(
  level: LevelDef,
  options?: Pick<
    MapGeneratorOptions,
    'blockingFreedom' | 'waterStyle' | 'coverDensity' | 'spawnCount' | 'includeWater' | 'includeCover'
  >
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

  // 2. Non-crossing planar edges + strict 90° orthogonal or 45° diagonal angle check
  for (let i = 0; i < level.edges.length; i++) {
    const e1 = level.edges[i];
    const a = nodeMap.get(e1.from);
    const b = nodeMap.get(e1.to);
    if (!a || !b) {
      errors.push(`Edge ${e1.id} references missing node`);
      continue;
    }
    const adx = Math.abs(b.x - a.x);
    const ady = Math.abs(b.y - a.y);
    if (!(adx < 0.05 || ady < 0.05 || Math.abs(adx - ady) < 0.05)) {
      errors.push(`Edge ${e1.id} has skewed non-orthogonal/45° angle (${adx.toFixed(1)}, ${ady.toFixed(1)})`);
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

  // 3. Explicit spawn count check (when caller requested 1..4)
  const spawnCountActual = level.nodes.filter((n) => n.kind === 'spawn').length;
  if (typeof options?.spawnCount === 'number' && spawnCountActual !== options.spawnCount) {
    errors.push(`Expected ${options.spawnCount} spawns, got ${spawnCountActual}`);
  }
  if (spawnCountActual < 1) {
    errors.push('Map must have at least 1 spawn node');
  }

  // 4. Connectivity & finite acyclic routing from every spawn to base
  const graph = compileLevelGraph(level);
  const baseSet = new Set(graph.baseNodeIndices);
  const route = computeRouteTable(graph, new Set());
  if (!route.allSpawnsConnected) {
    errors.push('Not all spawns connected to base');
  } else {
    const maxSteps = Math.max(24, graph.nodes.length * 3);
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

  // 4b. Zero dead-end stubs or dangling loops
  const deadEndIssues = findDeadEndIssues(level);
  for (const issue of deadEndIssues) {
    errors.push(issue);
  }

  // 5. Hard-capped player Barricade Setup allowance invariants
  const preset: GeneratorBlockingPreset =
    options?.blockingFreedom ??
    (level.blockingFreedom === 'high'
      ? 'open'
      : level.blockingFreedom === 'low'
      ? 'locked'
      : 'mixed');

  const safe = computeSafeBarricadeAllowance(level, preset);
  const allowance = level.barricadeSlotAllowance ?? 0;
  if (allowance < 1) {
    errors.push(`Barricade slot allowance must be >= 1 (got ${allowance})`);
  }
  if (allowance > safe.maxSafeSimultaneous) {
    errors.push(
      `Barricade slot allowance (${allowance}) exceeds max safe simultaneous blocks (${safe.maxSafeSimultaneous})`
    );
  }
  if (allowance > safe.singleSafeEdgeIds.length) {
    errors.push(
      `Barricade slot allowance (${allowance}) exceeds single-safe edges (${safe.singleSafeEdgeIds.length})`
    );
  }
  if ((preset === 'open' || preset === 'mixed') && safe.maxSafeSimultaneous < 2) {
    errors.push(`${preset} preset requires >= 2 safely blockable lane segments (got ${safe.maxSafeSimultaneous})`);
  }
  if (preset === 'locked') {
    const baseIdx = graph.baseNodeIndices[0];
    const baseDegree = baseIdx !== undefined ? graph.nodes[baseIdx].incidentEdges.length : 0;
    if (baseDegree < 2) {
      errors.push(`Locked preset requires >= 2 distinct base entries (got ${baseDegree})`);
    }
  }

  // If any pre-placed barricade slots exist (e.g. legacy callers), verify none soft-lock alone
  for (const slot of level.barricadeSlots) {
    const singleCheck = validateBarricadePlacement(graph, new Set(), slot.blocksEdges);
    if (!singleCheck.valid) {
      errors.push(`Single barricade slot ${slot.id} soft-locks a spawn`);
    }
  }

  // 6. Water rules
  const expectWater =
    options?.waterStyle === 'none'
      ? false
      : options?.waterStyle === 'river_bridges' || options?.waterStyle === 'canals'
      ? true
      : options?.includeWater;

  if (expectWater === true) {
    if (level.waterZones.length < 1) {
      errors.push('Water requested but no water zones generated');
    }
  } else if (expectWater === false && level.waterZones.length > 0) {
    errors.push('Water disabled but water zones present');
  }
  for (const z of level.waterZones) {
    if (!hasValidGunboatSpotInZone(z, level)) {
      errors.push(`Water zone ${z.id} has no valid Gunboat placement pad`);
    }
  }

  // 7. Cover obstacle rules
  const expectCover =
    options?.coverDensity === 'none'
      ? false
      : options?.coverDensity === 'light' || options?.coverDensity === 'heavy'
      ? true
      : options?.includeCover;

  if (expectCover === true && level.mapObstacles.length < 1) {
    errors.push('Cover requested but no obstacles generated');
  } else if (expectCover === false && level.mapObstacles.length > 0) {
    errors.push('Cover disabled but obstacles present');
  }
  for (const obs of level.mapObstacles) {
    if (shapeIntersectsRoadsOrPads(obs.shape, level, 3)) {
      errors.push(`Obstacle ${obs.id} overlaps road or spawn/base pad`);
    }
    if (level.waterZones.some((z) => shapesTooClose(z.shape, obs.shape, 2))) {
      errors.push(`Obstacle ${obs.id} overlaps water zone`);
    }
  }

  // 8. Buildable land spots for Vulcan turrets (r=16) on a 48u grid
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

// ---------------------------------------------------------------------------
// Dead-End Stub Pruner, Dead-End Audit & Safe Barricade Allowance
// ---------------------------------------------------------------------------

function collectForwardRouteSets(
  graph: CompiledGraph,
  route: ReturnType<typeof computeRouteTable>
): { nodeIndices: Set<number>; edgeIds: Set<string> } {
  const nodeIndices = new Set<number>();
  const edgeIds = new Set<string>();
  const queue: number[] = [...graph.spawnNodeIndices];
  for (const sIdx of graph.spawnNodeIndices) {
    if (Number.isFinite(route.distToBase[sIdx])) {
      nodeIndices.add(sIdx);
    }
  }
  while (queue.length > 0) {
    const u = queue.shift()!;
    const opts = route.optionsByNode[u];
    if (!opts) continue;
    for (let i = 0; i < opts.length; i++) {
      const opt = opts[i];
      edgeIds.add(graph.edges[opt.edgeIdx].id);
      if (!nodeIndices.has(opt.targetNodeIdx)) {
        nodeIndices.add(opt.targetNodeIdx);
        queue.push(opt.targetNodeIdx);
      }
    }
  }
  for (const bIdx of graph.baseNodeIndices) {
    nodeIndices.add(bIdx);
  }
  return { nodeIndices, edgeIds };
}

function collectUsefulEdgeIds(
  graph: CompiledGraph,
  route: ReturnType<typeof computeRouteTable>
): Set<string> {
  const fwd = collectForwardRouteSets(graph, route);
  const useful = new Set<string>(fwd.edgeIds);
  // Any multi-edge bypass lane activated when a forward edge is blocked is also a real route.
  for (const blockId of fwd.edgeIds) {
    const check = validateBarricadePlacement(graph, new Set(), [blockId]);
    if (!check.valid || !check.route) continue;
    const alt = collectForwardRouteSets(graph, check.route);
    for (const eid of alt.edgeIds) useful.add(eid);
  }
  return useful;
}

function pruneDanglingComponents(
  nodes: LaneNode[],
  edges: LaneEdge[]
): { nodes: LaneNode[]; edges: LaneEdge[] } {
  let curNodes = nodes.slice();
  let curEdges = edges.slice();
  let changed = true;

  while (changed) {
    changed = false;
    const adj = new Map<string, Set<string>>();
    const nodeById = new Map<string, LaneNode>();
    for (const n of curNodes) {
      nodeById.set(n.id, n);
      adj.set(n.id, new Set());
    }
    for (const e of curEdges) {
      if (!adj.has(e.from) || !adj.has(e.to)) continue;
      adj.get(e.from)!.add(e.to);
      adj.get(e.to)!.add(e.from);
    }

    // Remove degree <= 1 junctions
    const dropIds = new Set<string>();
    for (const n of curNodes) {
      const deg = adj.get(n.id)?.size ?? 0;
      if (n.kind === 'junction' && deg <= 1) {
        dropIds.add(n.id);
      }
    }

    // Remove articulation-disconnected dangling components (stubs or lollipop loops)
    if (dropIds.size === 0) {
      for (const cut of curNodes) {
        if ((adj.get(cut.id)?.size ?? 0) < 2) continue;
        const visited = new Set<string>([cut.id]);
        for (const start of adj.get(cut.id)!) {
          if (visited.has(start)) continue;
          const comp: string[] = [];
          const q: string[] = [start];
          visited.add(start);
          let hasTerminal = false;
          while (q.length > 0) {
            const u = q.shift()!;
            comp.push(u);
            const uNode = nodeById.get(u);
            if (uNode && (uNode.kind === 'spawn' || uNode.kind === 'base')) {
              hasTerminal = true;
            }
            for (const v of adj.get(u)!) {
              if (!visited.has(v)) {
                visited.add(v);
                q.push(v);
              }
            }
          }
          if (!hasTerminal) {
            for (const id of comp) dropIds.add(id);
          }
        }
      }
    }

    if (dropIds.size > 0) {
      curNodes = curNodes.filter((n) => !dropIds.has(n.id));
      curEdges = curEdges.filter((e) => !dropIds.has(e.from) && !dropIds.has(e.to));
      changed = true;
    }
  }

  return { nodes: curNodes, edges: curEdges };
}

function mergeCollinearJunctions(
  nodes: LaneNode[],
  edges: LaneEdge[]
): { nodes: LaneNode[]; edges: LaneEdge[] } {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const adj = new Map<string, Set<string>>();
  for (const n of nodes) adj.set(n.id, new Set());
  for (const e of edges) {
    adj.get(e.from)?.add(e.to);
    adj.get(e.to)?.add(e.from);
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const [id, nbrs] of Array.from(adj.entries())) {
      const n = nodeById.get(id);
      if (!n || n.kind !== 'junction' || nbrs.size !== 2) continue;
      const [aId, bId] = Array.from(nbrs);
      const a = nodeById.get(aId);
      const b = nodeById.get(bId);
      if (!a || !b) continue;
      const sameX = Math.abs(a.x - n.x) < 0.05 && Math.abs(n.x - b.x) < 0.05;
      const sameY = Math.abs(a.y - n.y) < 0.05 && Math.abs(n.y - b.y) < 0.05;
      if (!sameX && !sameY) continue;
      if (Math.hypot(b.x - a.x, b.y - a.y) > 270) continue;
      if (adj.get(aId)?.has(bId)) continue;
      adj.get(aId)!.delete(id);
      adj.get(bId)!.delete(id);
      adj.get(aId)!.add(bId);
      adj.get(bId)!.add(aId);
      adj.delete(id);
      nodeById.delete(id);
      changed = true;
      break;
    }
  }

  const outNodes = nodes.filter((n) => adj.has(n.id));
  const outEdges: LaneEdge[] = [];
  const seen = new Set<string>();
  let eIdx = 0;
  for (const [a, nbrs] of adj.entries()) {
    for (const b of nbrs) {
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (seen.has(key)) continue;
      seen.add(key);
      outEdges.push({ id: `e_${eIdx++}`, from: a, to: b });
    }
  }
  return { nodes: outNodes, edges: outEdges };
}

function pruneDeadEndsAndDanglingBranches(
  nodes: LaneNode[],
  edges: LaneEdge[]
): { nodes: LaneNode[]; edges: LaneEdge[] } {
  // Pass 1: Remove degree-1 stubs and articulation-disconnected dangling loops
  let cur = pruneDanglingComponents(nodes, edges);

  // Pass 2: Drop edges that never sit on any forward spawn->base route or genuine detour
  let removedAny = true;
  let guard = 0;
  while (removedAny && guard < 4) {
    guard++;
    removedAny = false;
    const probeLevel = { nodes: cur.nodes, edges: cur.edges } as LevelDef;
    const graph = compileLevelGraph(probeLevel);
    const route = computeRouteTable(graph, new Set());
    if (!route.allSpawnsConnected) break;

    const usefulEdgeIds = collectUsefulEdgeIds(graph, route);
    const keepEdges: LaneEdge[] = [];
    for (let i = 0; i < cur.edges.length; i++) {
      const e = cur.edges[i];
      if (usefulEdgeIds.has(e.id)) {
        keepEdges.push(e);
      } else {
        removedAny = true;
      }
    }
    if (removedAny) {
      cur = pruneDanglingComponents(cur.nodes, keepEdges);
    }
  }

  return mergeCollinearJunctions(cur.nodes, cur.edges);
}

/**
 * Audits a LevelDef for any dead-end stubs, dangling lollipop loops, or edges that
 * do not belong to any forward spawn->base route or barricade-detour cross-link.
 */
export function findDeadEndIssues(level: LevelDef): string[] {
  const issues: string[] = [];
  const adj = new Map<string, Set<string>>();
  const nodeById = new Map<string, LaneNode>();
  for (const n of level.nodes) {
    nodeById.set(n.id, n);
    adj.set(n.id, new Set());
  }
  for (const e of level.edges) {
    adj.get(e.from)?.add(e.to);
    adj.get(e.to)?.add(e.from);
  }

  for (const n of level.nodes) {
    const deg = adj.get(n.id)?.size ?? 0;
    if (n.kind === 'junction' && deg < 2) {
      issues.push(`Dead-end junction ${n.id} (degree ${deg})`);
    }
  }

  for (const cut of level.nodes) {
    if ((adj.get(cut.id)?.size ?? 0) < 2) continue;
    const visited = new Set<string>([cut.id]);
    for (const start of adj.get(cut.id)!) {
      if (visited.has(start)) continue;
      const comp: string[] = [];
      const q: string[] = [start];
      visited.add(start);
      let hasTerminal = false;
      while (q.length > 0) {
        const u = q.shift()!;
        comp.push(u);
        const uNode = nodeById.get(u);
        if (uNode && (uNode.kind === 'spawn' || uNode.kind === 'base')) {
          hasTerminal = true;
        }
        for (const v of adj.get(u)!) {
          if (!visited.has(v)) {
            visited.add(v);
            q.push(v);
          }
        }
      }
      if (!hasTerminal) {
        issues.push(`Dangling dead-end branch attached to ${cut.id} (${comp.length} nodes)`);
      }
    }
  }

  const graph = compileLevelGraph(level);
  const route = computeRouteTable(graph, new Set());
  if (route.allSpawnsConnected) {
    const usefulEdgeIds = collectUsefulEdgeIds(graph, route);
    for (const e of graph.edges) {
      if (!usefulEdgeIds.has(e.id)) {
        issues.push(`Edge ${e.id} does not lie on any spawn->base route or detour`);
      }
    }
  }

  return issues;
}

/**
 * Computes the hard-capped player barricade slot allowance for a generated map.
 * Never exceeds the number of path segments that can safely be blocked simultaneously
 * without breaking spawn->base reachability.
 */
export function computeSafeBarricadeAllowance(
  level: LevelDef,
  preset: GeneratorBlockingPreset
): { allowance: number; maxSafeSimultaneous: number; singleSafeEdgeIds: string[] } {
  const graph = compileLevelGraph(level);
  const baseSet = new Set(graph.baseNodeIndices);
  const singleSafe = graph.edges.filter(
    (e) => validateBarricadePlacement(graph, new Set(), [e.id]).valid
  );
  const singleSafeEdgeIds = singleSafe.map((e) => e.id);

  const testGreedy = (orderedIds: string[]): number => {
    const chosen = new Set<string>();
    for (const eid of orderedIds) {
      if (validateBarricadePlacement(graph, chosen, [eid]).valid) {
        chosen.add(eid);
      }
    }
    return chosen.size;
  };

  const nonBaseFirst = [...singleSafe]
    .sort((a, b) => {
      const aBase = baseSet.has(a.fromIdx) || baseSet.has(a.toIdx) ? 1 : 0;
      const bBase = baseSet.has(b.fromIdx) || baseSet.has(b.toIdx) ? 1 : 0;
      return aBase - bBase || b.length - a.length;
    })
    .map((e) => e.id);
  const longestFirst = [...singleSafe].sort((a, b) => b.length - a.length).map((e) => e.id);
  const shortestFirst = [...singleSafe].sort((a, b) => a.length - b.length).map((e) => e.id);

  const maxSafeSimultaneous = Math.max(
    testGreedy(nonBaseFirst),
    testGreedy(longestFirst),
    testGreedy(shortestFirst)
  );

  const presetCap = preset === 'open' ? 4 : preset === 'mixed' ? 3 : 2;
  const allowance = Math.min(presetCap, maxSafeSimultaneous, singleSafeEdgeIds.length);
  return { allowance, maxSafeSimultaneous, singleSafeEdgeIds };
}

// ---------------------------------------------------------------------------
// Main Generation Entry Point
// ---------------------------------------------------------------------------

function buildLevelFromSeed(
  norm: NormalizedMapGeneratorOptions,
  effectiveSeed: number,
  displaySeed: number,
  forcedArchetype?: ConcreteGeneratorArchetype
): LevelDef {
  const spec = SIZE_SPECS[norm.size];
  const presetSpec = PRESET_SPECS[norm.blockingFreedom];
  const rng = createDeterministicRng(effectiveSeed);

  const resolvedArchetype: ConcreteGeneratorArchetype =
    forcedArchetype ??
    (norm.archetype === 'random'
      ? ALL_ARCHETYPES[randInt(rng, 0, ALL_ARCHETYPES.length - 1)]
      : norm.archetype);

  const resolvedSpawnCount = resolveSpawnCount(norm.spawnCount, resolvedArchetype, norm.size, rng);
  const topo = buildArchetypeTopology(
    resolvedArchetype,
    spec,
    resolvedSpawnCount,
    norm.twistiness,
    norm.symmetry,
    rng
  );

  // Resolve water style deterministically
  let effectiveWaterStyle: 'none' | 'river_bridges' | 'canals';
  if (norm.waterStyle === 'random') {
    const roll = rng();
    if (resolvedArchetype === 'canal_crossing') {
      effectiveWaterStyle = roll < 0.78 ? 'river_bridges' : 'canals';
    } else {
      effectiveWaterStyle = roll < 0.45 ? 'river_bridges' : roll < 0.88 ? 'canals' : 'none';
    }
  } else {
    effectiveWaterStyle = norm.waterStyle;
  }

  const seedCode = encodeMapSeedCode(norm, displaySeed);
  const hex = displaySeed.toString(16).toUpperCase().padStart(6, '0');
  const prefix = NAME_PREFIXES[randInt(rng, 0, NAME_PREFIXES.length - 1)];
  const suffix = NAME_SUFFIXES[randInt(rng, 0, NAME_SUFFIXES.length - 1)];
  const waves = buildTacticalSectorWaves({
    tier: presetSpec.waveTier,
    finalBoss: presetSpec.finalBoss,
    secondaryBoss: presetSpec.secondaryBoss,
    waveCount: presetSpec.waveCount,
    waveNames: WAVE_NAME_SETS[norm.blockingFreedom],
  });

  const archLabel = GENERATOR_ARCHETYPE_LABELS[resolvedArchetype];

  const level: LevelDef = {
    id: `gen_${hex}_${norm.size[0]}${norm.blockingFreedom[0]}`,
    index: presetSpec.index,
    name: `${prefix} ${suffix}`,
    subtitle: `${archLabel} · ${spec.label} · ${presetSpec.presetLabel} Blocking · ${topo.laneCount} Lanes`,
    plannedTheme: 'Testing Grounds Procedural',
    mapSize: norm.size,
    mapSizeLabel: spec.label,
    mapWidth: spec.width,
    mapHeight: spec.height,
    blockingFreedom: presetSpec.blockingFreedom,
    blockingFreedomLabel: presetSpec.freedomLabel,
    isGenerated: true,
    generatorSeed: displaySeed,
    generatorSeedCode: seedCode,
    generatorArchetypeLabel: archLabel,
    blockingPresetLabel: presetSpec.presetLabel,
    laneCount: topo.laneCount,
    difficultyLabel: `${spec.label} · ${presetSpec.presetLabel}`,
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

  const safeAllowance = computeSafeBarricadeAllowance(level, norm.blockingFreedom);
  level.barricadeSlotAllowance = safeAllowance.allowance;
  level.barricadeSlots = [];

  if (effectiveWaterStyle === 'river_bridges') {
    level.waterZones = generateRiverAndBridges(level, topo.preferredWaterRects, norm.symmetry, rng);
  } else if (effectiveWaterStyle === 'canals') {
    level.waterZones = generateCanals(level, norm.symmetry, rng, topo.preferredWaterRects);
  }

  if (norm.coverDensity !== 'none') {
    level.mapObstacles = generateCoverObstacles(
      level,
      norm.coverDensity,
      topo.extraTallCover,
      norm.symmetry,
      rng
    );
  }

  return level;
}

export function generateProceduralMap(options: MapGeneratorOptions): LevelDef {
  const norm = normalizeGeneratorOptions(options);
  const baseSeed = normalizeSeed24(options.seed);
  const validationOptions = {
    blockingFreedom: norm.blockingFreedom,
    waterStyle: norm.waterStyle,
    coverDensity: norm.coverDensity,
    spawnCount: norm.spawnCount,
  };

  for (let i = 0; i < 12; i++) {
    const candidateSeed = ((baseSeed + i * 7919) & MAX_SEED_24) || 1;
    const candidate = buildLevelFromSeed(norm, candidateSeed, baseSeed);
    if (validateGeneratedLevel(candidate, validationOptions).valid) {
      return candidate;
    }
  }

  // Canonical fallback: try split_fork then open_arena which always satisfy all invariants
  for (const fallbackArch of ['split_fork', 'open_arena', 'pincer'] as ConcreteGeneratorArchetype[]) {
    const fallback = buildLevelFromSeed(norm, baseSeed, baseSeed, fallbackArch);
    if (validateGeneratedLevel(fallback, validationOptions).valid) {
      return fallback;
    }
  }

  return buildLevelFromSeed(norm, baseSeed, baseSeed, 'split_fork');
}

// ---------------------------------------------------------------------------
// Live Preview Canvas Renderer
// ---------------------------------------------------------------------------

export interface PreviewFitTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function computePreviewFitTransform(
  level: LevelDef,
  canvasW: number,
  canvasH: number,
  padPx = 12
): PreviewFitTransform {
  let minX = 0;
  let minY = 0;
  let maxX = level.mapWidth;
  let maxY = level.mapHeight;

  for (const n of level.nodes) {
    const r = n.kind === 'base' ? 44 : n.kind === 'spawn' ? 34 : 22;
    minX = Math.min(minX, n.x - r);
    minY = Math.min(minY, n.y - r);
    maxX = Math.max(maxX, n.x + r);
    maxY = Math.max(maxY, n.y + r);
  }
  for (const z of level.waterZones) {
    const s = z.shape;
    if (s.kind === 'rect') {
      minX = Math.min(minX, s.x - 6);
      minY = Math.min(minY, s.y - 6);
      maxX = Math.max(maxX, s.x + s.width + 6);
      maxY = Math.max(maxY, s.y + s.height + 6);
    } else if (s.kind === 'circle') {
      minX = Math.min(minX, s.x - s.radius - 6);
      minY = Math.min(minY, s.y - s.radius - 6);
      maxX = Math.max(maxX, s.x + s.radius + 6);
      maxY = Math.max(maxY, s.y + s.radius + 6);
    } else {
      for (const p of s.points) {
        minX = Math.min(minX, p.x - 6);
        minY = Math.min(minY, p.y - 6);
        maxX = Math.max(maxX, p.x + 6);
        maxY = Math.max(maxY, p.y + 6);
      }
    }
  }
  for (const o of level.mapObstacles) {
    const s = o.shape;
    if (s.kind === 'rect') {
      minX = Math.min(minX, s.x - 4);
      minY = Math.min(minY, s.y - 4);
      maxX = Math.max(maxX, s.x + s.width + 8);
      maxY = Math.max(maxY, s.y + s.height + 8);
    } else {
      minX = Math.min(minX, s.x - s.radius - 4);
      minY = Math.min(minY, s.y - s.radius - 4);
      maxX = Math.max(maxX, s.x + s.radius + 8);
      maxY = Math.max(maxY, s.y + s.radius + 8);
    }
  }

  const contentW = Math.max(1, maxX - minX);
  const contentH = Math.max(1, maxY - minY);
  const availW = Math.max(1, canvasW - padPx * 2);
  const availH = Math.max(1, canvasH - padPx * 2);
  const scale = Math.min(availW / contentW, availH / contentH);
  const offsetX = (canvasW - contentW * scale) * 0.5 - minX * scale;
  const offsetY = (canvasH - contentH * scale) * 0.5 - minY * scale;

  return { scale, offsetX, offsetY, minX, minY, maxX, maxY };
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
  const fit = computePreviewFitTransform(level, canvasW, canvasH, 12);

  const graph = compileLevelGraph(level);
  const route = computeRouteTable(graph, new Set());

  ctx.translate(fit.offsetX, fit.offsetY);
  ctx.scale(fit.scale, fit.scale);

  ctx.strokeStyle = pal.gridLine;
  ctx.lineWidth = Math.max(1.5, 2 / fit.scale);
  ctx.strokeRect(0, 0, mapW, mapH);

  renderStaticMapTerrain(ctx, level, graph, route, pal, { skipClear: true });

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
    ctx.lineWidth = Math.max(2, 2.2 / fit.scale);
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(-size * 0.5, -size * 0.5, size, size);
    ctx.setLineDash([]);
    ctx.fillStyle = pal.rangeStroke;
    ctx.font = `bold ${Math.round(Math.max(15, 11 / fit.scale))}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('#', 0, 1);
    ctx.restore();
  }

  ctx.restore();
}
