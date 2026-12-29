import { ENEMY_BY_CODE, ENEMY_DEFS } from '../config/enemies';
import { EnemyArchetype } from '../config/types';

export const ENEMY_POOL_CAPACITY = 2600;
export const PROJECTILE_POOL_CAPACITY = 1400;
export const PARTICLE_POOL_CAPACITY = 1800;

export const ENEMY_TYPE_CODE: Record<EnemyArchetype, number> = Object.fromEntries(
  ENEMY_DEFS.map((d) => [d.id, d.code])
) as Record<EnemyArchetype, number>;

export interface EnemyArchetypeStats {
  code: number;
  hp: number;
  speed: number;
  armor: number;
  flatArmor: number;
  burnResistance: number;
  frontalReduction: number;
  bounty: number;
  baseDamage: number;
  radius: number;
  biomassValue: number;
  isBoss: boolean;
  reactiveHitCap: number;
  isMinion: boolean;
}

export const ENEMY_STATS: EnemyArchetypeStats[] = ENEMY_BY_CODE.map((def) => ({
  code: def.code,
  hp: def.hp,
  speed: def.speed,
  armor: def.armor,
  flatArmor: def.flatArmor,
  burnResistance: def.burnResistance,
  frontalReduction: def.frontalReduction,
  bounty: def.bounty,
  baseDamage: def.baseDamage,
  radius: def.radius,
  biomassValue: def.biomassValue,
  isBoss: Boolean(def.isBoss),
  reactiveHitCap: def.reactiveHitCap ?? 0,
  isMinion: Boolean(def.isMinion),
}));

/**
 * Pre-allocated Structure-of-Arrays (SoA) Enemy Pool with Zero-GC Status Effects
 * and Boss Ability / Bio-Shield state.
 * Zero garbage collection during gameplay even at 2,000+ active enemies.
 */
export class EnemyPool {
  readonly capacity: number;
  readonly active: Uint8Array;
  readonly type: Uint8Array;
  readonly isBoss: Uint8Array;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly angle: Float32Array;
  readonly hp: Float32Array;
  readonly maxHp: Float32Array;
  readonly armor: Float32Array;
  readonly flatArmor: Float32Array;
  readonly burnResistance: Float32Array;
  readonly frontalReduction: Float32Array;
  readonly baseSpeed: Float32Array;

  // Zero-GC Status Effects
  readonly burnTimer: Float32Array;
  readonly burnDps: Float32Array;
  readonly slowTimer: Float32Array;
  readonly slowFactor: Float32Array;
  readonly shredTimer: Float32Array;
  readonly shredAmount: Float32Array;
  readonly stunTimer: Float32Array;
  readonly rallyTimer: Float32Array;
  readonly rallyMult: Float32Array;
  readonly markTimer: Float32Array;
  readonly markBonus: Float32Array;
  readonly vulnTimer: Float32Array;
  readonly vulnBonus: Float32Array;
  readonly acidTimer: Float32Array;
  readonly acidDps: Float32Array;
  readonly acidChainDepth: Uint8Array;
  readonly acidBurstCooldown: Float32Array;
  readonly spikeStaggerCd: Float32Array;

  // Boss Bio-Shield, Escalation Mechanics & Unit Ability Scheduler
  readonly bioShieldHp: Float32Array;
  readonly bioShieldMaxHp: Float32Array;
  readonly bioShieldTimer: Float32Array;
  readonly abilityTimer: Float32Array;
  readonly phaseFlags: Uint8Array;
  readonly burrowed: Uint8Array;
  readonly burrowTimer: Float32Array;
  readonly empSilenceTimer: Float32Array;
  readonly reactiveHitCap: Float32Array;

  readonly hitFlash: Float32Array;
  /** Crisp 2-frame (~34ms) high-contrast white impact flash for Elites/Bosses on Railgun/Synergy hits. */
  readonly heavyFlash: Float32Array;
  readonly koTimer: Float32Array;
  readonly edgeIdx: Int16Array;
  readonly edgeForward: Uint8Array;
  readonly edgeProgress: Float32Array; // 0..edge.length in world px
  readonly laneOffset: Float32Array; // perpendicular scatter across road width
  readonly distToBase: Float32Array;
  readonly bounty: Float32Array;
  readonly baseDamage: Uint8Array;
  readonly radius: Float32Array;
  readonly seed: Uint16Array;
  readonly squadBias: Uint8Array;
  /** Visual-only travel-locked stride/tread phase (zero combat impact). */
  readonly stridePhase: Float32Array;

  readonly activeList: Int32Array;
  private readonly posInActive: Int32Array;
  private readonly freeStack: Int32Array;
  private freeTop: number;
  activeCount = 0;
  aliveCount = 0; // excludes enemies currently playing KO pop

  constructor(capacity = ENEMY_POOL_CAPACITY) {
    this.capacity = capacity;
    this.active = new Uint8Array(capacity);
    this.type = new Uint8Array(capacity);
    this.isBoss = new Uint8Array(capacity);
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.angle = new Float32Array(capacity);
    this.hp = new Float32Array(capacity);
    this.maxHp = new Float32Array(capacity);
    this.armor = new Float32Array(capacity);
    this.flatArmor = new Float32Array(capacity);
    this.burnResistance = new Float32Array(capacity);
    this.frontalReduction = new Float32Array(capacity);
    this.baseSpeed = new Float32Array(capacity);

    this.burnTimer = new Float32Array(capacity);
    this.burnDps = new Float32Array(capacity);
    this.slowTimer = new Float32Array(capacity);
    this.slowFactor = new Float32Array(capacity);
    this.shredTimer = new Float32Array(capacity);
    this.shredAmount = new Float32Array(capacity);
    this.stunTimer = new Float32Array(capacity);
    this.rallyTimer = new Float32Array(capacity);
    this.rallyMult = new Float32Array(capacity);
    this.markTimer = new Float32Array(capacity);
    this.markBonus = new Float32Array(capacity);
    this.vulnTimer = new Float32Array(capacity);
    this.vulnBonus = new Float32Array(capacity);
    this.acidTimer = new Float32Array(capacity);
    this.acidDps = new Float32Array(capacity);
    this.acidChainDepth = new Uint8Array(capacity);
    this.acidBurstCooldown = new Float32Array(capacity);
    this.spikeStaggerCd = new Float32Array(capacity);

    this.bioShieldHp = new Float32Array(capacity);
    this.bioShieldMaxHp = new Float32Array(capacity);
    this.bioShieldTimer = new Float32Array(capacity);
    this.abilityTimer = new Float32Array(capacity);
    this.phaseFlags = new Uint8Array(capacity);
    this.burrowed = new Uint8Array(capacity);
    this.burrowTimer = new Float32Array(capacity);
    this.empSilenceTimer = new Float32Array(capacity);
    this.reactiveHitCap = new Float32Array(capacity);

    this.hitFlash = new Float32Array(capacity);
    this.heavyFlash = new Float32Array(capacity);
    this.koTimer = new Float32Array(capacity);
    this.edgeIdx = new Int16Array(capacity);
    this.edgeForward = new Uint8Array(capacity);
    this.edgeProgress = new Float32Array(capacity);
    this.laneOffset = new Float32Array(capacity);
    this.distToBase = new Float32Array(capacity);
    this.bounty = new Float32Array(capacity);
    this.baseDamage = new Uint8Array(capacity);
    this.radius = new Float32Array(capacity);
    this.seed = new Uint16Array(capacity);
    this.squadBias = new Uint8Array(capacity);
    this.stridePhase = new Float32Array(capacity);

    this.activeList = new Int32Array(capacity);
    this.posInActive = new Int32Array(capacity);
    this.freeStack = new Int32Array(capacity);
    this.freeTop = capacity;
    this.reset();
  }

  reset(): void {
    this.active.fill(0);
    this.activeCount = 0;
    this.aliveCount = 0;
    this.freeTop = this.capacity;
    for (let i = 0; i < this.capacity; i++) {
      this.freeStack[i] = this.capacity - 1 - i;
    }
  }

  allocate(): number {
    if (this.freeTop <= 0) return -1;
    const idx = this.freeStack[--this.freeTop];
    this.active[idx] = 1;
    this.isBoss[idx] = 0;
    this.koTimer[idx] = 0;
    this.hitFlash[idx] = 0;
    this.heavyFlash[idx] = 0;
    this.burnTimer[idx] = 0;
    this.burnDps[idx] = 0;
    this.slowTimer[idx] = 0;
    this.slowFactor[idx] = 0;
    this.shredTimer[idx] = 0;
    this.shredAmount[idx] = 0;
    this.stunTimer[idx] = 0;
    this.rallyTimer[idx] = 0;
    this.rallyMult[idx] = 1;
    this.markTimer[idx] = 0;
    this.markBonus[idx] = 0;
    this.vulnTimer[idx] = 0;
    this.vulnBonus[idx] = 0;
    this.acidTimer[idx] = 0;
    this.acidDps[idx] = 0;
    this.acidChainDepth[idx] = 0;
    this.acidBurstCooldown[idx] = 0;
    this.spikeStaggerCd[idx] = 0;
    this.bioShieldHp[idx] = 0;
    this.bioShieldMaxHp[idx] = 0;
    this.bioShieldTimer[idx] = 0;
    this.abilityTimer[idx] = 0;
    this.phaseFlags[idx] = 0;
    this.burrowed[idx] = 0;
    this.burrowTimer[idx] = 0;
    this.empSilenceTimer[idx] = 0;
    this.reactiveHitCap[idx] = 0;
    this.squadBias[idx] = 0;
    this.stridePhase[idx] = 0;
    this.posInActive[idx] = this.activeCount;
    this.activeList[this.activeCount++] = idx;
    this.aliveCount++;
    return idx;
  }

  markKo(idx: number, duration = 0.22): void {
    if (this.active[idx] === 1 && this.koTimer[idx] <= 0) {
      this.koTimer[idx] = duration;
      this.aliveCount = Math.max(0, this.aliveCount - 1);
    }
  }

  release(idx: number): void {
    if (this.active[idx] === 0) return;
    if (this.koTimer[idx] <= 0) {
      this.aliveCount = Math.max(0, this.aliveCount - 1);
    }
    this.active[idx] = 0;
    const pos = this.posInActive[idx];
    const lastIdx = this.activeList[--this.activeCount];
    if (pos !== this.activeCount) {
      this.activeList[pos] = lastIdx;
      this.posInActive[lastIdx] = pos;
    }
    this.freeStack[this.freeTop++] = idx;
  }
}

export const PROJ_BULLET = 0;
export const PROJ_MORTAR = 1;
export const PROJ_RAIL = 2;
export const PROJ_CRYO_RING = 3;
export const PROJ_NAVAL_BULLET = 4;
export const PROJ_LIGHTNING = 5;
export const PROJ_ACID = 6;
export const PROJ_FLAK = 7;
export const PROJ_SNIPER = 8;
export const PROJ_HELIOS_BEAM = 9;
export const PROJ_RIPPER = 10;
export const PROJ_TORPEDO = 11;
export const PROJ_THUMPER_RING = 12;
export const PROJ_EMP_RING = 13;

export class ProjectilePool {
  readonly capacity: number;
  readonly active: Uint8Array;
  readonly kind: Uint8Array;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly startX: Float32Array;
  readonly startY: Float32Array;
  readonly targetX: Float32Array;
  readonly targetY: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly damage: Float32Array;
  readonly armorPierce: Float32Array;
  readonly splashRadius: Float32Array;
  readonly stunDuration: Float32Array;
  readonly elapsed: Float32Array;
  readonly duration: Float32Array;
  readonly targetEnemyIdx: Int32Array;
  readonly sourceSlotIdx: Int16Array;
  readonly bouncesLeft: Uint8Array;
  readonly lastHitEnemyIdx: Int32Array;

  readonly activeList: Int32Array;
  private readonly posInActive: Int32Array;
  private readonly freeStack: Int32Array;
  private freeTop: number;
  activeCount = 0;

  constructor(capacity = PROJECTILE_POOL_CAPACITY) {
    this.capacity = capacity;
    this.active = new Uint8Array(capacity);
    this.kind = new Uint8Array(capacity);
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.startX = new Float32Array(capacity);
    this.startY = new Float32Array(capacity);
    this.targetX = new Float32Array(capacity);
    this.targetY = new Float32Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.damage = new Float32Array(capacity);
    this.armorPierce = new Float32Array(capacity);
    this.splashRadius = new Float32Array(capacity);
    this.stunDuration = new Float32Array(capacity);
    this.elapsed = new Float32Array(capacity);
    this.duration = new Float32Array(capacity);
    this.targetEnemyIdx = new Int32Array(capacity);
    this.sourceSlotIdx = new Int16Array(capacity);
    this.bouncesLeft = new Uint8Array(capacity);
    this.lastHitEnemyIdx = new Int32Array(capacity);

    this.activeList = new Int32Array(capacity);
    this.posInActive = new Int32Array(capacity);
    this.freeStack = new Int32Array(capacity);
    this.freeTop = capacity;
    this.reset();
  }

  reset(): void {
    this.active.fill(0);
    this.activeCount = 0;
    this.freeTop = this.capacity;
    for (let i = 0; i < this.capacity; i++) {
      this.freeStack[i] = this.capacity - 1 - i;
    }
  }

  allocate(): number {
    if (this.freeTop <= 0) return -1;
    const idx = this.freeStack[--this.freeTop];
    this.active[idx] = 1;
    this.elapsed[idx] = 0;
    this.stunDuration[idx] = 0;
    this.bouncesLeft[idx] = 0;
    this.lastHitEnemyIdx[idx] = -1;
    this.posInActive[idx] = this.activeCount;
    this.activeList[this.activeCount++] = idx;
    return idx;
  }

  release(idx: number): void {
    if (this.active[idx] === 0) return;
    this.active[idx] = 0;
    const pos = this.posInActive[idx];
    const lastIdx = this.activeList[--this.activeCount];
    if (pos !== this.activeCount) {
      this.activeList[pos] = lastIdx;
      this.posInActive[lastIdx] = pos;
    }
    this.freeStack[this.freeTop++] = idx;
  }
}

export const PARTICLE_SPARK = 0;
export const PARTICLE_FLAME = 1;
export const PARTICLE_RING = 2;
export const PARTICLE_ICE = 3;
export const PARTICLE_CASING = 4;
export const PARTICLE_STEAM = 5;
export const PARTICLE_CHIP = 6;

export const PARTICLE_CASING_CAP = 96;
export const PARTICLE_STEAM_CAP = 80;
export const PARTICLE_CHIP_CAP = 160;

/** Strict per-kind active caps so late-game 2,000-swarm firefights never drop frames. */
export const PARTICLE_KIND_CAPS: Readonly<Record<number, number>> = {
  [PARTICLE_SPARK]: 640,
  [PARTICLE_FLAME]: 420,
  [PARTICLE_RING]: 220,
  [PARTICLE_ICE]: 220,
  [PARTICLE_CASING]: PARTICLE_CASING_CAP,
  [PARTICLE_STEAM]: PARTICLE_STEAM_CAP,
  [PARTICLE_CHIP]: PARTICLE_CHIP_CAP,
};

export const PARTICLE_PALETTE = [
  '#fbbf24', // 0: vulcan amber spark
  '#f97316', // 1: pyro flame orange
  '#ef4444', // 2: crimson blast / enemy pop
  '#38bdf8', // 3: cryo cyan / riot shield spark
  '#818cf8', // 4: railgun indigo / armor shred
  '#22c55e', // 5: mortar emerald/lime blast
  '#f8fafc', // 6: white flash spark
  '#34d399', // 7: field medic triage heal ring
  '#f43f5e', // 8: breach commander rally pulse
  '#a3e635', // 9: siege-walker bio-shield / hazmat burst
  '#facc15', // 10: stun yellow spark
  '#60a5fa', // 11: tesla electric blue
  '#84cc16', // 12: acid lime
  '#14b8a6', // 13: radar teal
  '#f43f5e', // 14: flak rose
  '#eab308', // 15: marksman gold
  '#fb923c', // 16: helios solar beam
  '#cbd5e1', // 17: ripper steel spark
  '#0284c7', // 18: torpedo deep ocean
  '#d97706', // 19: thumper seismic amber
  '#a855f7', // 20: emp / signal jammer violet
];

/**
 * Zero-GC fixed ring-buffer particle pool with O(1) activeCount & strict per-kind caps.
 */
export class ParticlePool {
  readonly capacity: number;
  readonly active: Uint8Array;
  readonly kind: Uint8Array;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly life: Float32Array;
  readonly maxLife: Float32Array;
  readonly size: Float32Array;
  readonly colorIdx: Uint8Array;
  readonly rot: Float32Array;
  readonly vRot: Float32Array;
  readonly activeByKind: Int32Array;
  activeCount = 0;
  private cursor = 0;

  constructor(capacity = PARTICLE_POOL_CAPACITY) {
    this.capacity = capacity;
    this.active = new Uint8Array(capacity);
    this.kind = new Uint8Array(capacity);
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.size = new Float32Array(capacity);
    this.colorIdx = new Uint8Array(capacity);
    this.rot = new Float32Array(capacity);
    this.vRot = new Float32Array(capacity);
    this.activeByKind = new Int32Array(16);
  }

  reset(): void {
    this.active.fill(0);
    this.activeByKind.fill(0);
    this.activeCount = 0;
    this.cursor = 0;
  }

  countActiveByKind(kind: number): number {
    return kind >= 0 && kind < this.activeByKind.length
      ? this.activeByKind[kind]
      : 0;
  }

  spawn(
    kind: number,
    x: number,
    y: number,
    vx: number,
    vy: number,
    maxLife: number,
    size: number,
    colorIdx: number,
    rot = 0,
    vRot = 0
  ): boolean {
    const kindCap = PARTICLE_KIND_CAPS[kind] ?? this.capacity;
    if (
      kind >= 0 &&
      kind < this.activeByKind.length &&
      this.activeByKind[kind] >= kindCap
    ) {
      return false;
    }

    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % this.capacity;

    if (this.active[idx] === 1) {
      const prevKind = this.kind[idx];
      if (prevKind >= 0 && prevKind < this.activeByKind.length) {
        this.activeByKind[prevKind] = Math.max(0, this.activeByKind[prevKind] - 1);
      }
      this.activeCount = Math.max(0, this.activeCount - 1);
    }

    this.active[idx] = 1;
    this.kind[idx] = kind;
    this.x[idx] = x;
    this.y[idx] = y;
    this.vx[idx] = vx;
    this.vy[idx] = vy;
    this.life[idx] = maxLife;
    this.maxLife[idx] = maxLife;
    this.size[idx] = size;
    this.colorIdx[idx] = colorIdx;
    this.rot[idx] = rot;
    this.vRot[idx] = vRot;
    if (kind >= 0 && kind < this.activeByKind.length) {
      this.activeByKind[kind]++;
    }
    this.activeCount++;
    return true;
  }

  step(dt: number): void {
    if (this.activeCount <= 0) return;
    const cap = this.capacity;
    for (let i = 0; i < cap; i++) {
      if (this.active[i] === 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.active[i] = 0;
        const k = this.kind[i];
        if (k >= 0 && k < this.activeByKind.length) {
          this.activeByKind[k] = Math.max(0, this.activeByKind[k] - 1);
        }
        this.activeCount = Math.max(0, this.activeCount - 1);
        continue;
      }
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.rot[i] += this.vRot[i] * dt;
      const k = this.kind[i];
      if (k === PARTICLE_CASING) {
        // Slight ballistic drop + ground bounce drag on ejected brass casings
        this.vy[i] += 65 * dt;
        this.vx[i] *= 0.91;
        this.vy[i] *= 0.91;
        this.vRot[i] *= 0.94;
      } else if (k === PARTICLE_STEAM) {
        // Gentle buoyant thermal rise + drift expansion
        this.vy[i] -= 18 * dt;
        this.vx[i] *= 0.96;
      } else if (k !== PARTICLE_FLAME) {
        this.vx[i] *= 0.94;
        this.vy[i] *= 0.94;
      }
    }
  }
}

export const FLOATING_TEXT_POOL_CAPACITY = 24;

export const FLOATING_TEXT_COLORS = [
  '#fbbf24', // 0: boss cash bounty gold
  '#34d399', // 1: early-wave bonus emerald
  '#fb923c', // 2: Thermal Detonation fiery orange
  '#38bdf8', // 3: Cryo Shatter icy cyan
  '#f59e0b', // 4: Armor Shred amber-gold
];

/**
 * Zero-GC fixed ring-buffer pool for subtle rising floating pop-ups
 * (Boss bounties, Early-Wave bonuses, and throttled Combined Arms combo callouts).
 */
export class FloatingTextPool {
  readonly capacity: number;
  readonly active: Uint8Array;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly vy: Float32Array;
  readonly life: Float32Array;
  readonly maxLife: Float32Array;
  readonly colorIdx: Uint8Array;
  readonly compact: Uint8Array;
  readonly texts: string[];
  private cursor = 0;

  constructor(capacity = FLOATING_TEXT_POOL_CAPACITY) {
    this.capacity = capacity;
    this.active = new Uint8Array(capacity);
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.colorIdx = new Uint8Array(capacity);
    this.compact = new Uint8Array(capacity);
    this.texts = new Array<string>(capacity).fill('');
  }

  reset(): void {
    this.active.fill(0);
    this.cursor = 0;
  }

  spawn(
    x: number,
    y: number,
    text: string,
    colorIdx = 0,
    maxLife = 1.15,
    vy = -34,
    isCompact = false
  ): void {
    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % this.capacity;
    this.active[idx] = 1;
    this.x[idx] = x;
    this.y[idx] = y;
    this.vy[idx] = vy;
    this.life[idx] = maxLife;
    this.maxLife[idx] = maxLife;
    this.colorIdx[idx] = colorIdx;
    this.compact[idx] = isCompact ? 1 : 0;
    this.texts[idx] = text;
  }

  step(dt: number): void {
    for (let i = 0; i < this.capacity; i++) {
      if (this.active[i] === 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.active[i] = 0;
        continue;
      }
      this.y[i] += this.vy[i] * dt;
    }
  }

  countActive(): number {
    let n = 0;
    for (let i = 0; i < this.capacity; i++) {
      if (this.active[i] === 1) n++;
    }
    return n;
  }
}

