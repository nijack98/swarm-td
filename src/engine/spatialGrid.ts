import { MapObstacleDef, TargetPriority, WORLD_HEIGHT, WORLD_WIDTH } from '../config/types';
import { hasLineOfSight } from './mapGeometry';
import { EnemyPool } from './pools';

/**
 * Zero-GC 2D Spatial Hash Grid using fixed Int32Array intrusive linked lists.
 * Eliminates O(N*M) distance loops for turret targeting and AoE splash damage.
 */
export class SpatialHashGrid {
  readonly cellSize: number;
  cols: number;
  rows: number;
  private cellHead: Int32Array;
  private readonly next: Int32Array;
  private readonly invCellSize: number;

  constructor(
    maxEntities: number,
    cellSize = 50,
    worldWidth = WORLD_WIDTH,
    worldHeight = WORLD_HEIGHT
  ) {
    this.cellSize = cellSize;
    this.invCellSize = 1 / cellSize;
    this.cols = Math.ceil(worldWidth / cellSize) + 2;
    this.rows = Math.ceil(worldHeight / cellSize) + 2;
    this.cellHead = new Int32Array(this.cols * this.rows);
    this.next = new Int32Array(maxEntities);
    this.cellHead.fill(-1);
  }

  /**
   * Resizes the grid buckets once on level load to match variable map dimensions.
   */
  resize(worldWidth: number, worldHeight: number): void {
    const nextCols = Math.ceil(worldWidth / this.cellSize) + 2;
    const nextRows = Math.ceil(worldHeight / this.cellSize) + 2;
    if (nextCols !== this.cols || nextRows !== this.rows) {
      this.cols = nextCols;
      this.rows = nextRows;
      this.cellHead = new Int32Array(this.cols * this.rows);
    }
    this.cellHead.fill(-1);
  }

  clear(): void {
    this.cellHead.fill(-1);
  }

  private getCellIndex(x: number, y: number): number {
    let cx = Math.floor(x * this.invCellSize) + 1;
    let cy = Math.floor(y * this.invCellSize) + 1;
    if (cx < 0) cx = 0;
    else if (cx >= this.cols) cx = this.cols - 1;
    if (cy < 0) cy = 0;
    else if (cy >= this.rows) cy = this.rows - 1;
    return cy * this.cols + cx;
  }

  insert(entityIdx: number, x: number, y: number): void {
    const cell = this.getCellIndex(x, y);
    this.next[entityIdx] = this.cellHead[cell];
    this.cellHead[cell] = entityIdx;
  }

  /**
   * Populates `outBuffer` with all enemy indices inside `radius` of (cx, cy).
   * Returns the count written. Zero heap allocations.
   */
  queryRadius(
    cx: number,
    cy: number,
    radius: number,
    pool: EnemyPool,
    outBuffer: Int32Array,
    includeBurrowed = false
  ): number {
    const minCol = Math.max(0, Math.floor((cx - radius) * this.invCellSize) + 1);
    const maxCol = Math.min(this.cols - 1, Math.floor((cx + radius) * this.invCellSize) + 1);
    const minRow = Math.max(0, Math.floor((cy - radius) * this.invCellSize) + 1);
    const maxRow = Math.min(this.rows - 1, Math.floor((cy + radius) * this.invCellSize) + 1);
    const rSq = radius * radius;
    const maxOut = outBuffer.length;
    let count = 0;

    const ex = pool.x;
    const ey = pool.y;
    const active = pool.active;
    const ko = pool.koTimer;
    const burrowed = pool.burrowed;

    for (let row = minRow; row <= maxRow; row++) {
      const rowOffset = row * this.cols;
      for (let col = minCol; col <= maxCol; col++) {
        let idx = this.cellHead[rowOffset + col];
        while (idx !== -1) {
          if (active[idx] === 1 && ko[idx] <= 0 && (includeBurrowed || burrowed[idx] === 0)) {
            const dx = ex[idx] - cx;
            const dy = ey[idx] - cy;
            if (dx * dx + dy * dy <= rSq) {
              if (count < maxOut) {
                outBuffer[count++] = idx;
              } else {
                return count;
              }
            }
          }
          idx = this.next[idx];
        }
      }
    }
    return count;
  }

  /**
   * Counts alive enemies within `radius` of (cx, cy). Used by `densest` targeting.
   */
  countInRadius(cx: number, cy: number, radius: number, pool: EnemyPool): number {
    const minCol = Math.max(0, Math.floor((cx - radius) * this.invCellSize) + 1);
    const maxCol = Math.min(this.cols - 1, Math.floor((cx + radius) * this.invCellSize) + 1);
    const minRow = Math.max(0, Math.floor((cy - radius) * this.invCellSize) + 1);
    const maxRow = Math.min(this.rows - 1, Math.floor((cy + radius) * this.invCellSize) + 1);
    const rSq = radius * radius;
    let count = 0;

    const ex = pool.x;
    const ey = pool.y;
    const active = pool.active;
    const ko = pool.koTimer;

    for (let row = minRow; row <= maxRow; row++) {
      const rowOffset = row * this.cols;
      for (let col = minCol; col <= maxCol; col++) {
        let idx = this.cellHead[rowOffset + col];
        while (idx !== -1) {
          if (active[idx] === 1 && ko[idx] <= 0) {
            const dx = ex[idx] - cx;
            const dy = ey[idx] - cy;
            if (dx * dx + dy * dy <= rSq) {
              count++;
            }
          }
          idx = this.next[idx];
        }
      }
    }
    return count;
  }

  /**
   * Finds the optimal target for a turret based on its TargetPriority.
   * When `tallObstacles` is passed (for turrets where `!ignoresLOS`), runs a fast
   * zero-GC 2D LOS check ONLY on candidates that beat the current best score.
   * Returns enemy pool index or -1 if none visible in range.
   */
  findBestTarget(
    tx: number,
    ty: number,
    range: number,
    priority: TargetPriority,
    pool: EnemyPool,
    clusterRadius = 56,
    tallObstacles?: readonly MapObstacleDef[]
  ): number {
    const minCol = Math.max(0, Math.floor((tx - range) * this.invCellSize) + 1);
    const maxCol = Math.min(this.cols - 1, Math.floor((tx + range) * this.invCellSize) + 1);
    const minRow = Math.max(0, Math.floor((ty - range) * this.invCellSize) + 1);
    const maxRow = Math.min(this.rows - 1, Math.floor((ty + range) * this.invCellSize) + 1);
    const rSq = range * range;
    const checkLos = Boolean(tallObstacles && tallObstacles.length > 0);

    const ex = pool.x;
    const ey = pool.y;
    const active = pool.active;
    const ko = pool.koTimer;
    const burrowed = pool.burrowed;
    const distToBase = pool.distToBase;
    const hp = pool.hp;

    let bestIdx = -1;

    if (priority === 'first') {
      let bestDist = Infinity;
      for (let row = minRow; row <= maxRow; row++) {
        const rowOffset = row * this.cols;
        for (let col = minCol; col <= maxCol; col++) {
          let idx = this.cellHead[rowOffset + col];
          while (idx !== -1) {
            if (active[idx] === 1 && ko[idx] <= 0 && burrowed[idx] === 0) {
              const dx = ex[idx] - tx;
              const dy = ey[idx] - ty;
              if (dx * dx + dy * dy <= rSq) {
                const d = distToBase[idx];
                if (
                  d < bestDist &&
                  (!checkLos || hasLineOfSight(tx, ty, ex[idx], ey[idx], tallObstacles!))
                ) {
                  bestDist = d;
                  bestIdx = idx;
                }
              }
            }
            idx = this.next[idx];
          }
        }
      }
      return bestIdx;
    }

    if (priority === 'closest') {
      let bestSq = Infinity;
      for (let row = minRow; row <= maxRow; row++) {
        const rowOffset = row * this.cols;
        for (let col = minCol; col <= maxCol; col++) {
          let idx = this.cellHead[rowOffset + col];
          while (idx !== -1) {
            if (active[idx] === 1 && ko[idx] <= 0) {
              const dx = ex[idx] - tx;
              const dy = ey[idx] - ty;
              const dSq = dx * dx + dy * dy;
              if (
                dSq <= rSq &&
                dSq < bestSq &&
                (!checkLos || hasLineOfSight(tx, ty, ex[idx], ey[idx], tallObstacles!))
              ) {
                bestSq = dSq;
                bestIdx = idx;
              }
            }
            idx = this.next[idx];
          }
        }
      }
      return bestIdx;
    }

    if (priority === 'strongest') {
      let bestHp = -1;
      let bestDist = Infinity;
      for (let row = minRow; row <= maxRow; row++) {
        const rowOffset = row * this.cols;
        for (let col = minCol; col <= maxCol; col++) {
          let idx = this.cellHead[rowOffset + col];
          while (idx !== -1) {
            if (active[idx] === 1 && ko[idx] <= 0) {
              const dx = ex[idx] - tx;
              const dy = ey[idx] - ty;
              if (dx * dx + dy * dy <= rSq) {
                const eHp = hp[idx];
                const d = distToBase[idx];
                if (
                  (eHp > bestHp || (eHp === bestHp && d < bestDist)) &&
                  (!checkLos || hasLineOfSight(tx, ty, ex[idx], ey[idx], tallObstacles!))
                ) {
                  bestHp = eHp;
                  bestDist = d;
                  bestIdx = idx;
                }
              }
            }
            idx = this.next[idx];
          }
        }
      }
      return bestIdx;
    }

    if (priority === 'armored') {
      const armor = pool.armor;
      const isBoss = pool.isBoss;
      let bestScore = -1;
      let bestHp = -1;
      let bestDist = Infinity;
      for (let row = minRow; row <= maxRow; row++) {
        const rowOffset = row * this.cols;
        for (let col = minCol; col <= maxCol; col++) {
          let idx = this.cellHead[rowOffset + col];
          while (idx !== -1) {
            if (active[idx] === 1 && ko[idx] <= 0) {
              const dx = ex[idx] - tx;
              const dy = ey[idx] - ty;
              if (dx * dx + dy * dy <= rSq) {
                const score = armor[idx] + (isBoss[idx] === 1 ? 0.5 : 0);
                const eHp = hp[idx];
                const d = distToBase[idx];
                if (
                  (score > bestScore + 1e-4 ||
                    (Math.abs(score - bestScore) <= 1e-4 &&
                      (eHp > bestHp || (eHp === bestHp && d < bestDist)))) &&
                  (!checkLos || hasLineOfSight(tx, ty, ex[idx], ey[idx], tallObstacles!))
                ) {
                  bestScore = score;
                  bestHp = eHp;
                  bestDist = d;
                  bestIdx = idx;
                }
              }
            }
            idx = this.next[idx];
          }
        }
      }
      return bestIdx;
    }

    // 'densest': choose cell with highest crowd density, checking LOS on first visible enemy per cell
    let bestDensity = -1;
    let bestDist = Infinity;
    let samplesChecked = 0;

    for (let row = minRow; row <= maxRow; row++) {
      const rowOffset = row * this.cols;
      for (let col = minCol; col <= maxCol; col++) {
        let idx = this.cellHead[rowOffset + col];
        if (idx === -1) continue;
        while (idx !== -1) {
          if (active[idx] === 1 && ko[idx] <= 0) {
            const dx = ex[idx] - tx;
            const dy = ey[idx] - ty;
            if (
              dx * dx + dy * dy <= rSq &&
              (!checkLos || hasLineOfSight(tx, ty, ex[idx], ey[idx], tallObstacles!))
            ) {
              const density = this.countInRadius(ex[idx], ey[idx], clusterRadius, pool);
              const d = distToBase[idx];
              if (density > bestDensity || (density === bestDensity && d < bestDist)) {
                bestDensity = density;
                bestDist = d;
                bestIdx = idx;
              }
              samplesChecked++;
              break;
            }
          }
          idx = this.next[idx];
        }
        if (samplesChecked > 42) break;
      }
    }

    return bestIdx;
  }
}
