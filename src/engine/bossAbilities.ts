import { ENEMY_BY_CODE, ENEMY_BY_ID } from '../config/enemies';
import {
  BOSS_FLAG_ARMOR_SURGE,
  BOSS_FLAG_OVERHEAT_VULN,
  BOSS_FLAG_OVERLOAD_INVULN,
  BOSS_FLAG_PHASE_2,
  BOSS_FLAG_SPRINT_ACTIVE,
  BOSS_FLAG_STATIC_ANCHOR,
  BOSS_FLAG_TELEGRAPHING,
  BOSS_FLAG_THRESHOLD_FIRED,
  BossAbilityModuleConfig,
  BossAirborneCanisterItem,
  BossGroundTelegraphItem,
  BossGroundTelegraphKind,
  BossTelegraphRenderSnapshot,
  EnemyArchetype,
  EnemyDef,
} from '../config/types';
import { CompiledGraph, RouteTable, pickNextDirectedEdge } from './pathfinding';
import {
  ENEMY_POOL_CAPACITY,
  ENEMY_STATS,
  ENEMY_TYPE_CODE,
  EnemyPool,
  PARTICLE_RING,
  PARTICLE_SPARK,
  PARTICLE_STEAM,
  ParticlePool,
} from './pools';
import { SpatialHashGrid } from './spatialGrid';
import { StreamGroundDecalPool } from './streamVfx';

export const BOSS_GROUND_TELEGRAPH_CAPACITY = 32;
export const BOSS_AIRBORNE_CANISTER_CAPACITY = 8;
export const GLOBAL_BOSS_MINION_CAP = 32;

const STAGE_COOLDOWN = 0;
const STAGE_TELEGRAPH = 1;
const STAGE_ACTIVE = 2;
const STAGE_OVERHEAT = 3;

const SOV_WALK_IN = 0;
const SOV_P1_ANCHORED = 1;
const SOV_P1_TO_P2_OVERLOAD = 2;
const SOV_P2_ASSAULT = 3;
const SOV_P2_TO_P3_FRACTURE = 4;

const SOVEREIGN_P1_ESCORT_CYCLE: readonly EnemyArchetype[] = [
  'armored_brute',
  'sprinter',
  'siphon_leech',
] as const;

export interface BossTowerTarget {
  instanceId: number;
  x: number;
  y: number;
  footprintRadius: number;
  towerId: string;
  barricadeSlotId: string | null;
  bossStunTimer?: number;
  bossStunDuration?: number;
  bossJamTimer?: number;
  bossJamFireRateMult?: number;
}

export interface BossAbilityStepContext {
  pool: EnemyPool;
  graph: CompiledGraph;
  routeTable: RouteTable;
  spatialGrid: SpatialHashGrid;
  queryBuf: Int32Array;
  towers: BossTowerTarget[];
  streamDecals: StreamGroundDecalPool | null;
  particles: ParticlePool | null;
  waveHpMult: number;
  waveSpeedMult: number;
  waveArmorBonus: number;
  waveKillRewardMult: number;
  attractMode: boolean;
  nextSeed: () => number;
  isCombatTower: (tower: BossTowerTarget) => boolean;
  onScreenJolt?: (trauma: number) => void;
  onToast?: (message: string, tone: 'error' | 'info' | 'success') => void;
  onSilentUnlockEnemy?: (archetype: EnemyArchetype) => void;
}

/**
 * Modular Zero-GC Boss Ability Runner (`v0.19.0-alpha`).
 *
 * Drives all 11 composable boss ability modules, ground telegraph rings (`L3`),
 * airborne stun canisters (`L8`), strict per-boss & global active-minion caps,
 * `Split-Hydra` twin-core fission, and `Black-Site Sovereign`'s 3-phase finale
 * with zero per-frame heap allocations.
 */
export class BossAbilitySystem {
  private readonly groundPool: BossGroundTelegraphItem[];
  private readonly groundElapsed: Float32Array;
  private readonly groundDuration: Float32Array;
  private readonly groundOwnerIdx: Int32Array;
  private readonly groundOwnerGen: Uint32Array;
  private readonly groundFollowOwner: Uint8Array;
  private groundCount = 0;

  private readonly canisterPool: BossAirborneCanisterItem[];
  private readonly canisterElapsed: Float32Array;
  private readonly canisterDuration: Float32Array;
  private readonly canisterTargetTowerId: Int32Array;
  private readonly canisterStunDuration: Float32Array;
  private canisterCount = 0;

  // Per-enemy-slot zero-GC module state buffers
  private readonly mod0Stage: Uint8Array;
  private readonly mod1Stage: Uint8Array;
  private readonly mod1StateTimer: Float32Array;
  private readonly sovSubState: Uint8Array;
  private readonly sovCycleStep: Uint8Array;
  private readonly sovSpawnCursor: Uint16Array;
  private readonly sovInitialEdge: Int16Array;

  private readonly snapshot: {
    groundItems: readonly BossGroundTelegraphItem[];
    groundCount: number;
    canisters: readonly BossAirborneCanisterItem[];
    canisterCount: number;
  };

  constructor(enemyCapacity = ENEMY_POOL_CAPACITY) {
    this.groundPool = Array.from({ length: BOSS_GROUND_TELEGRAPH_CAPACITY }, () => ({
      active: false,
      kind: 'armor_surge' as BossGroundTelegraphKind,
      x: 0,
      y: 0,
      radius: 30,
      progress: 0,
    }));
    this.groundElapsed = new Float32Array(BOSS_GROUND_TELEGRAPH_CAPACITY);
    this.groundDuration = new Float32Array(BOSS_GROUND_TELEGRAPH_CAPACITY);
    this.groundOwnerIdx = new Int32Array(BOSS_GROUND_TELEGRAPH_CAPACITY);
    this.groundOwnerGen = new Uint32Array(BOSS_GROUND_TELEGRAPH_CAPACITY);
    this.groundFollowOwner = new Uint8Array(BOSS_GROUND_TELEGRAPH_CAPACITY);

    this.canisterPool = Array.from({ length: BOSS_AIRBORNE_CANISTER_CAPACITY }, () => ({
      active: false,
      fromX: 0,
      fromY: 0,
      toX: 0,
      toY: 0,
      targetRadius: 24,
      progress: 0,
    }));
    this.canisterElapsed = new Float32Array(BOSS_AIRBORNE_CANISTER_CAPACITY);
    this.canisterDuration = new Float32Array(BOSS_AIRBORNE_CANISTER_CAPACITY);
    this.canisterTargetTowerId = new Int32Array(BOSS_AIRBORNE_CANISTER_CAPACITY);
    this.canisterStunDuration = new Float32Array(BOSS_AIRBORNE_CANISTER_CAPACITY);

    this.mod0Stage = new Uint8Array(enemyCapacity);
    this.mod1Stage = new Uint8Array(enemyCapacity);
    this.mod1StateTimer = new Float32Array(enemyCapacity);
    this.sovSubState = new Uint8Array(enemyCapacity);
    this.sovCycleStep = new Uint8Array(enemyCapacity);
    this.sovSpawnCursor = new Uint16Array(enemyCapacity);
    this.sovInitialEdge = new Int16Array(enemyCapacity);

    this.snapshot = {
      groundItems: this.groundPool,
      groundCount: 0,
      canisters: this.canisterPool,
      canisterCount: 0,
    };
  }

  reset(): void {
    for (let i = 0; i < BOSS_GROUND_TELEGRAPH_CAPACITY; i++) {
      this.groundPool[i].active = false;
      this.groundPool[i].progress = 0;
    }
    this.groundCount = 0;

    for (let i = 0; i < BOSS_AIRBORNE_CANISTER_CAPACITY; i++) {
      this.canisterPool[i].active = false;
      this.canisterPool[i].progress = 0;
    }
    this.canisterCount = 0;

    this.mod0Stage.fill(0);
    this.mod1Stage.fill(0);
    this.mod1StateTimer.fill(0);
    this.sovSubState.fill(0);
    this.sovCycleStep.fill(0);
    this.sovSpawnCursor.fill(0);
    this.sovInitialEdge.fill(-1);

    this.snapshot.groundCount = 0;
    this.snapshot.canisterCount = 0;
  }

  getRenderSnapshot(): BossTelegraphRenderSnapshot {
    this.snapshot.groundCount = this.groundCount;
    this.snapshot.canisterCount = this.canisterCount;
    return this.snapshot;
  }

  onBossSpawned(pool: EnemyPool, idx: number, def: EnemyDef): void {
    if (idx < 0 || idx >= this.mod0Stage.length) return;
    this.mod0Stage[idx] = STAGE_COOLDOWN;
    this.mod1Stage[idx] = STAGE_COOLDOWN;
    this.mod1StateTimer[idx] = 0;
    this.sovSubState[idx] = SOV_WALK_IN;
    this.sovCycleStep[idx] = STAGE_COOLDOWN;
    this.sovSpawnCursor[idx] = 0;
    this.sovInitialEdge[idx] = pool.edgeIdx[idx];

    pool.bossArmorBonus[idx] = 0;
    pool.bossFrontalBonus[idx] = 0;
    pool.bossSpeedMult[idx] = 1;
    pool.bossStateTimer[idx] = 0;
    pool.bossTimerB[idx] = 0;
    pool.bossTimerC[idx] = 0;

    if (pool.bossPhase[idx] === 0) {
      pool.bossPhase[idx] = def.id.startsWith('boss_sovereign_') ? 3 : 1;
    }

    const mods = def.bossModules;
    if (!mods || mods.length === 0) return;

    const m0 = mods[0];
    if (m0.kind === 'multi_phase_controller') {
      pool.bossPhase[idx] = 1;
      pool.abilityTimer[idx] = (m0.intervalSec ?? 6.2) * 0.45;
      pool.bossTimerC[idx] = 0; // cumulative walk-in distance tracker
      return;
    }

    pool.abilityTimer[idx] = Math.max(0.8, (m0.intervalSec ?? 6.0) * 0.5);
    if (m0.kind === 'caustic_trail') {
      pool.bossTimerC[idx] = 0.6;
    }

    if (mods.length > 1) {
      const m1 = mods[1];
      pool.bossTimerB[idx] = Math.max(1.0, (m1.intervalSec ?? 7.0) * 0.62);
      if (m1.kind === 'caustic_trail') {
        pool.bossTimerC[idx] = 0.6;
      }
    }
  }

  /**
   * Intercepts lethal hits (`pool.hp[idx] <= 0`) before `applyDamageToEnemy` marks KO.
   * Returns `true` when a multi-phase transition or threshold split consumed the lethal hit
   * so premature death, bounty, or Victory never triggers.
   */
  onBossLethalHit(
    idx: number,
    def: EnemyDef,
    ctx: BossAbilityStepContext
  ): boolean {
    const mods = def.bossModules;
    if (!mods || mods.length === 0) return false;
    const pool = ctx.pool;

    for (let i = 0; i < mods.length; i++) {
      const mod = mods[i];
      if (mod.kind === 'multi_phase_controller') {
        if (pool.bossPhase[idx] <= 1) {
          pool.hp[idx] = 1;
          if (this.sovSubState[idx] !== SOV_P1_TO_P2_OVERLOAD) {
            this.beginSovereignPhase1To2Overload(idx, ctx);
          }
          return true;
        }
        if (pool.bossPhase[idx] === 2) {
          pool.hp[idx] = 1;
          this.beginSovereignPhase2To3Fracture(idx, ctx);
          return true;
        }
        if (pool.bossPhase[idx] === 3 && this.sovSubState[idx] === SOV_P2_TO_P3_FRACTURE) {
          pool.hp[idx] = 1;
          return true;
        }
      } else if (
        mod.kind === 'split_on_threshold' &&
        (pool.phaseFlags[idx] & BOSS_FLAG_THRESHOLD_FIRED) === 0
      ) {
        this.executeThresholdSplit(idx, def, mod, ctx);
        return true;
      }
    }

    return false;
  }

  step(dt: number, ctx: BossAbilityStepContext): void {
    if (dt <= 0) return;

    this.stepGroundTelegraphs(dt, ctx.pool);
    this.stepAirborneCanisters(dt, ctx);

    const pool = ctx.pool;
    if (pool.activeCount <= 0) return;

    // Guard against stepping newly fractured sub-boss children twice on their spawn tick
    let maxGenAtStart = 0;
    for (let k = 0; k < pool.activeCount; k++) {
      const g = pool.generation[pool.activeList[k]];
      if (g > maxGenAtStart) maxGenAtStart = g;
    }

    for (let k = pool.activeCount - 1; k >= 0; k--) {
      if (k >= pool.activeCount) continue;
      const idx = pool.activeList[k];
      if (
        pool.active[idx] === 0 ||
        pool.isBoss[idx] !== 1 ||
        pool.koTimer[idx] > 0 ||
        pool.generation[idx] > maxGenAtStart
      ) {
        continue;
      }

      const def = ENEMY_BY_CODE[pool.type[idx]];
      if (!def || !def.bossModules || def.bossModules.length === 0) continue;

      const isDisabled = pool.stunTimer[idx] > 0 || pool.empSilenceTimer[idx] > 0;
      const m0 = def.bossModules[0];

      if (m0.kind === 'multi_phase_controller') {
        this.stepSovereignController(idx, def, m0, dt, isDisabled, ctx);
        continue;
      }

      if (m0.kind === 'split_on_threshold') {
        // Threshold split NEVER skips when stunned or silenced!
        this.stepSplitOnThreshold(idx, def, m0, ctx);
        continue;
      }

      this.stepComposableModule(idx, def, m0, 0, dt, isDisabled, ctx);
      if (pool.active[idx] === 0) continue;

      if (def.bossModules.length > 1) {
        const m1 = def.bossModules[1];
        if (m1.kind === 'split_on_threshold') {
          this.stepSplitOnThreshold(idx, def, m1, ctx);
        } else {
          this.stepComposableModule(idx, def, m1, 1, dt, isDisabled, ctx);
        }
      }

      this.syncTelegraphFlag(pool, idx);
    }
  }

  // ---------------------------------------------------------------------------
  // Ground Telegraph & Airborne Canister Pools (Compacted Zero-GC Arrays)
  // ---------------------------------------------------------------------------

  private spawnGroundTelegraph(
    kind: BossGroundTelegraphKind,
    x: number,
    y: number,
    radius: number,
    duration: number,
    ownerIdx = -1,
    ownerGen = 0,
    followOwner = false
  ): void {
    let slot = this.groundCount;
    if (slot >= BOSS_GROUND_TELEGRAPH_CAPACITY) {
      // Evict oldest slot (index 0) by compacting down in-place
      this.removeGroundTelegraphAt(0);
      slot = this.groundCount;
    }
    const item = this.groundPool[slot];
    item.active = true;
    item.kind = kind;
    item.x = x;
    item.y = y;
    item.radius = radius;
    item.progress = 0;
    this.groundElapsed[slot] = 0;
    this.groundDuration[slot] = Math.max(0.1, duration);
    this.groundOwnerIdx[slot] = ownerIdx;
    this.groundOwnerGen[slot] = ownerGen;
    this.groundFollowOwner[slot] = followOwner ? 1 : 0;
    this.groundCount++;
  }

  private removeGroundTelegraphAt(slot: number): void {
    if (slot < 0 || slot >= this.groundCount) return;
    const last = --this.groundCount;
    if (slot !== last) {
      const dst = this.groundPool[slot];
      const src = this.groundPool[last];
      dst.active = true;
      dst.kind = src.kind;
      dst.x = src.x;
      dst.y = src.y;
      dst.radius = src.radius;
      dst.progress = src.progress;
      this.groundElapsed[slot] = this.groundElapsed[last];
      this.groundDuration[slot] = this.groundDuration[last];
      this.groundOwnerIdx[slot] = this.groundOwnerIdx[last];
      this.groundOwnerGen[slot] = this.groundOwnerGen[last];
      this.groundFollowOwner[slot] = this.groundFollowOwner[last];
    }
    this.groundPool[last].active = false;
    this.groundPool[last].progress = 0;
  }

  private stepGroundTelegraphs(dt: number, pool: EnemyPool): void {
    for (let i = this.groundCount - 1; i >= 0; i--) {
      this.groundElapsed[i] += dt;
      const dur = this.groundDuration[i];
      if (this.groundElapsed[i] >= dur) {
        this.removeGroundTelegraphAt(i);
        continue;
      }
      const item = this.groundPool[i];
      item.progress = Math.min(1, this.groundElapsed[i] / dur);
      if (this.groundFollowOwner[i] === 1) {
        const oIdx = this.groundOwnerIdx[i];
        if (
          oIdx >= 0 &&
          pool.active[oIdx] === 1 &&
          pool.generation[oIdx] === this.groundOwnerGen[i] &&
          pool.koTimer[oIdx] <= 0
        ) {
          item.x = pool.x[oIdx];
          item.y = pool.y[oIdx];
        }
      }
    }
  }

  private spawnAirborneCanister(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    targetRadius: number,
    flightDuration: number,
    targetTowerId: number,
    stunDurationSec: number
  ): void {
    let slot = this.canisterCount;
    if (slot >= BOSS_AIRBORNE_CANISTER_CAPACITY) {
      this.removeCanisterAt(0);
      slot = this.canisterCount;
    }
    const item = this.canisterPool[slot];
    item.active = true;
    item.fromX = fromX;
    item.fromY = fromY;
    item.toX = toX;
    item.toY = toY;
    item.targetRadius = targetRadius;
    item.progress = 0;
    this.canisterElapsed[slot] = 0;
    this.canisterDuration[slot] = Math.max(0.15, flightDuration);
    this.canisterTargetTowerId[slot] = targetTowerId;
    this.canisterStunDuration[slot] = stunDurationSec;
    this.canisterCount++;
  }

  private removeCanisterAt(slot: number): void {
    if (slot < 0 || slot >= this.canisterCount) return;
    const last = --this.canisterCount;
    if (slot !== last) {
      const dst = this.canisterPool[slot];
      const src = this.canisterPool[last];
      dst.active = true;
      dst.fromX = src.fromX;
      dst.fromY = src.fromY;
      dst.toX = src.toX;
      dst.toY = src.toY;
      dst.targetRadius = src.targetRadius;
      dst.progress = src.progress;
      this.canisterElapsed[slot] = this.canisterElapsed[last];
      this.canisterDuration[slot] = this.canisterDuration[last];
      this.canisterTargetTowerId[slot] = this.canisterTargetTowerId[last];
      this.canisterStunDuration[slot] = this.canisterStunDuration[last];
    }
    this.canisterPool[last].active = false;
    this.canisterPool[last].progress = 0;
  }

  private stepAirborneCanisters(dt: number, ctx: BossAbilityStepContext): void {
    for (let i = this.canisterCount - 1; i >= 0; i--) {
      this.canisterElapsed[i] += dt;
      const dur = this.canisterDuration[i];
      if (this.canisterElapsed[i] >= dur) {
        const targetId = this.canisterTargetTowerId[i];
        const stunSec = this.canisterStunDuration[i];
        const hitX = this.canisterPool[i].toX;
        const hitY = this.canisterPool[i].toY;
        this.removeCanisterAt(i);

        for (let t = 0; t < ctx.towers.length; t++) {
          const tower = ctx.towers[t];
          if (tower.instanceId === targetId && ctx.isCombatTower(tower)) {
            tower.bossStunTimer = Math.max(tower.bossStunTimer ?? 0, stunSec);
            tower.bossStunDuration = Math.max(tower.bossStunDuration ?? 0, stunSec);
            break;
          }
        }
        if (ctx.particles) {
          ctx.particles.spawn(PARTICLE_RING, hitX, hitY, 0, 0, 0.34, 32, 10);
          ctx.particles.spawn(PARTICLE_SPARK, hitX, hitY, -28, -32, 0.22, 2.6, 10);
          ctx.particles.spawn(PARTICLE_SPARK, hitX, hitY, 28, -30, 0.22, 2.6, 10);
        }
        continue;
      }
      this.canisterPool[i].progress = Math.min(1, this.canisterElapsed[i] / dur);
    }
  }

  private syncTelegraphFlag(pool: EnemyPool, idx: number): void {
    if (
      this.mod0Stage[idx] === STAGE_TELEGRAPH ||
      this.mod1Stage[idx] === STAGE_TELEGRAPH
    ) {
      pool.phaseFlags[idx] |= BOSS_FLAG_TELEGRAPHING;
    } else {
      pool.phaseFlags[idx] &= ~BOSS_FLAG_TELEGRAPHING;
    }
  }

  // ---------------------------------------------------------------------------
  // Composable Modules 1–9
  // ---------------------------------------------------------------------------

  private stepComposableModule(
    idx: number,
    def: EnemyDef,
    mod: BossAbilityModuleConfig,
    slotIndex: 0 | 1,
    dt: number,
    isDisabled: boolean,
    ctx: BossAbilityStepContext
  ): void {
    const pool = ctx.pool;
    const timerArr = slotIndex === 0 ? pool.abilityTimer : pool.bossTimerB;
    const stageArr = slotIndex === 0 ? this.mod0Stage : this.mod1Stage;
    const stateTimerArr = slotIndex === 0 ? pool.bossStateTimer : this.mod1StateTimer;

    // Continuous caustic puddle stamping on L3 while moving (Plague Vat)
    if (mod.kind === 'caustic_trail' && !isDisabled) {
      pool.bossTimerC[idx] -= dt;
      if (pool.bossTimerC[idx] <= 0) {
        pool.bossTimerC[idx] = Math.max(0.9, (mod.intervalSec ?? 3.2) * 0.45);
        if (ctx.streamDecals) {
          ctx.streamDecals.spawn({
            kind: 'blight_pool',
            x: pool.x[idx],
            y: pool.y[idx],
            radius: 26,
            lifetime: 2.6,
            sourceTowerInstanceId: -900 - (idx & 31),
          });
        }
      }
    }

    const stage = stageArr[idx];

    if (stage === STAGE_COOLDOWN) {
      // Stunned / EMP-silenced bosses pause new ability cooldowns & casts
      if (isDisabled) return;

      timerArr[idx] -= dt;
      if (timerArr[idx] > 0) return;

      const teleSec = mod.telegraphSec ?? 0;
      if (teleSec > 0 && mod.kind !== 'turret_stun_lob') {
        stageArr[idx] = STAGE_TELEGRAPH;
        timerArr[idx] = teleSec;
        const teleKind = this.resolveTelegraphKind(mod.kind);
        const teleRadius = this.resolveTelegraphRadius(mod, pool.radius[idx]);
        const follow = mod.kind !== 'drop_pod_spawn';
        let tx = pool.x[idx];
        let ty = pool.y[idx];
        if (mod.kind === 'drop_pod_spawn') {
          tx -= Math.cos(pool.angle[idx]) * 18;
          ty -= Math.sin(pool.angle[idx]) * 18;
        }
        this.spawnGroundTelegraph(
          teleKind,
          tx,
          ty,
          teleRadius,
          teleSec,
          idx,
          pool.generation[idx],
          follow
        );
        return;
      }

      this.activateModuleEffect(idx, def, mod, slotIndex, stageArr, timerArr, stateTimerArr, ctx);
      return;
    }

    if (stage === STAGE_TELEGRAPH) {
      if (isDisabled) {
        // EMP silence / stun interrupts an in-progress telegraph cleanly
        stageArr[idx] = STAGE_COOLDOWN;
        timerArr[idx] = Math.max(1.2, (mod.intervalSec ?? 6.0) * 0.45);
        return;
      }
      timerArr[idx] -= dt;
      if (timerArr[idx] <= 0) {
        this.activateModuleEffect(idx, def, mod, slotIndex, stageArr, timerArr, stateTimerArr, ctx);
      }
      return;
    }

    if (stage === STAGE_ACTIVE) {
      // Active duration timers always tick down so temporary armor/sprint buffs never stick
      stateTimerArr[idx] -= dt;
      if (stateTimerArr[idx] > 0) return;

      if (mod.kind === 'armor_surge') {
        pool.bossArmorBonus[idx] = 0;
        if (!this.hasOtherActiveArmorFlag(idx, def, slotIndex)) {
          pool.phaseFlags[idx] &= ~BOSS_FLAG_ARMOR_SURGE;
        }
        stageArr[idx] = STAGE_COOLDOWN;
        timerArr[idx] = this.computePostEffectCooldown(mod);
      } else if (mod.kind === 'frontal_shield') {
        pool.bossFrontalBonus[idx] = 0;
        pool.bossSpeedMult[idx] = 1;
        pool.phaseFlags[idx] &= ~BOSS_FLAG_SPRINT_ACTIVE;
        if (!this.hasOtherActiveArmorFlag(idx, def, slotIndex)) {
          pool.phaseFlags[idx] &= ~BOSS_FLAG_ARMOR_SURGE;
        }
        stageArr[idx] = STAGE_COOLDOWN;
        timerArr[idx] = this.computePostEffectCooldown(mod);
      } else if (mod.kind === 'sprint_overheat') {
        pool.phaseFlags[idx] &= ~BOSS_FLAG_SPRINT_ACTIVE;
        const overheatSec = mod.overheatDurationSec ?? 2.0;
        if (overheatSec > 0) {
          stageArr[idx] = STAGE_OVERHEAT;
          stateTimerArr[idx] = overheatSec;
          pool.bossSpeedMult[idx] = 0.08;
          pool.phaseFlags[idx] |= BOSS_FLAG_OVERHEAT_VULN;
          pool.vulnTimer[idx] = Math.max(pool.vulnTimer[idx], overheatSec);
          pool.vulnBonus[idx] = Math.max(pool.vulnBonus[idx], mod.vulnBonus ?? 0.35);
          if (ctx.particles) {
            ctx.particles.spawn(PARTICLE_STEAM, pool.x[idx], pool.y[idx], -14, -22, 0.45, 5.5, 6);
            ctx.particles.spawn(PARTICLE_STEAM, pool.x[idx], pool.y[idx], 14, -22, 0.45, 5.5, 6);
          }
        } else {
          pool.bossSpeedMult[idx] = 1;
          stageArr[idx] = STAGE_COOLDOWN;
          timerArr[idx] = this.computePostEffectCooldown(mod);
        }
      } else {
        stageArr[idx] = STAGE_COOLDOWN;
        timerArr[idx] = this.computePostEffectCooldown(mod);
      }
      return;
    }

    if (stage === STAGE_OVERHEAT) {
      stateTimerArr[idx] -= dt;
      if (stateTimerArr[idx] <= 0) {
        pool.phaseFlags[idx] &= ~BOSS_FLAG_OVERHEAT_VULN;
        pool.bossSpeedMult[idx] = 1;
        stageArr[idx] = STAGE_COOLDOWN;
        const totalUsed =
          (mod.telegraphSec ?? 0) +
          (mod.durationSec ?? 0) +
          (mod.overheatDurationSec ?? 0);
        timerArr[idx] = Math.max(1.0, (mod.intervalSec ?? 6.4) - totalUsed);
      }
    }
  }

  private hasOtherActiveArmorFlag(
    idx: number,
    def: EnemyDef,
    currentSlot: 0 | 1
  ): boolean {
    const mods = def.bossModules;
    if (!mods || mods.length < 2) return false;
    const otherSlot = currentSlot === 0 ? 1 : 0;
    const otherMod = mods[otherSlot];
    const otherStage = otherSlot === 0 ? this.mod0Stage[idx] : this.mod1Stage[idx];
    return (
      otherStage === STAGE_ACTIVE &&
      (otherMod.kind === 'armor_surge' || otherMod.kind === 'frontal_shield')
    );
  }

  private computePostEffectCooldown(mod: BossAbilityModuleConfig): number {
    const interval = mod.intervalSec ?? 6.5;
    const used = (mod.telegraphSec ?? 0) + (mod.durationSec ?? 0);
    return Math.max(1.0, interval - used);
  }

  private resolveTelegraphKind(kind: BossAbilityModuleConfig['kind']): BossGroundTelegraphKind {
    switch (kind) {
      case 'drop_pod_spawn':
        return 'drop_pod';
      case 'jammer_pulse':
        return 'jammer_ring';
      case 'rally_aura':
      case 'caustic_trail':
        return 'rally_ring';
      case 'turret_stun_lob':
        return 'stun_target';
      default:
        return 'armor_surge';
    }
  }

  private resolveTelegraphRadius(
    mod: BossAbilityModuleConfig,
    bossRadius: number
  ): number {
    if (mod.kind === 'jammer_pulse' || mod.kind === 'rally_aura') {
      return mod.radius ?? 165;
    }
    if (mod.kind === 'drop_pod_spawn') {
      return 38;
    }
    return Math.max(28, bossRadius * 2.1);
  }

  private activateModuleEffect(
    idx: number,
    def: EnemyDef,
    mod: BossAbilityModuleConfig,
    _slotIndex: 0 | 1,
    stageArr: Uint8Array,
    timerArr: Float32Array,
    stateTimerArr: Float32Array,
    ctx: BossAbilityStepContext
  ): void {
    const pool = ctx.pool;
    const wx = pool.x[idx];
    const wy = pool.y[idx];
    const scaleRatio = Math.max(0.1, pool.maxHp[idx] / Math.max(1, def.hp));

    switch (mod.kind) {
      case 'armor_surge': {
        const dur = mod.durationSec ?? 2.2;
        pool.phaseFlags[idx] |= BOSS_FLAG_ARMOR_SURGE;
        pool.bossArmorBonus[idx] = Math.max(
          pool.bossArmorBonus[idx],
          mod.armorBonus ?? 0.22
        );
        stageArr[idx] = STAGE_ACTIVE;
        stateTimerArr[idx] = dur;
        if (ctx.particles) {
          ctx.particles.spawn(PARTICLE_RING, wx, wy, 0, 0, 0.36, pool.radius[idx] * 2.4, 0);
        }
        break;
      }

      case 'frontal_shield': {
        const dur = mod.durationSec ?? 2.6;
        pool.phaseFlags[idx] |= BOSS_FLAG_ARMOR_SURGE;
        pool.bossFrontalBonus[idx] = Math.max(
          pool.bossFrontalBonus[idx],
          mod.frontalBonus ?? 0.3
        );
        if ((mod.speedMult ?? 1) > 1) {
          pool.phaseFlags[idx] |= BOSS_FLAG_SPRINT_ACTIVE;
          pool.bossSpeedMult[idx] = mod.speedMult ?? 1.48;
        }
        stageArr[idx] = STAGE_ACTIVE;
        stateTimerArr[idx] = dur;
        if (ctx.particles) {
          ctx.particles.spawn(PARTICLE_RING, wx, wy, 0, 0, 0.36, pool.radius[idx] * 2.5, 1);
        }
        break;
      }

      case 'drop_pod_spawn': {
        const ownerUid = pool.generation[idx];
        const maxOwned = mod.maxActiveMinions ?? 10;
        const counts = this.countActiveBossMinions(pool, ownerUid);
        const roomOwned = Math.max(0, maxOwned - counts.owned);
        const roomGlobal = Math.max(0, GLOBAL_BOSS_MINION_CAP - counts.global);
        const toSpawn = Math.min(mod.spawnCount ?? 4, roomOwned, roomGlobal);
        const primaryType = mod.spawnArchetype ?? 'sprinter';
        const secondaryType = mod.secondarySpawnArchetype ?? primaryType;

        for (let m = 0; m < toSpawn; m++) {
          const arch = m % 2 === 0 ? primaryType : secondaryType;
          this.spawnEscortNearBoss(idx, arch, 14 + m * 10, ownerUid, false, ctx);
        }
        if (toSpawn > 0 && ctx.particles) {
          ctx.particles.spawn(PARTICLE_RING, wx, wy, 0, 0, 0.4, 48, 8);
        }
        stageArr[idx] = STAGE_COOLDOWN;
        timerArr[idx] = Math.max(
          1.2,
          (mod.intervalSec ?? 6.6) - (mod.telegraphSec ?? 0)
        );
        break;
      }

      case 'jammer_pulse': {
        const pulseR = mod.radius ?? 175;
        const pulseRSq = pulseR * pulseR;
        const jamDur = mod.durationSec ?? 2.8;
        const rofMult = mod.turretFireRateMult ?? 0.68;

        for (let t = 0; t < ctx.towers.length; t++) {
          const tower = ctx.towers[t];
          if (!ctx.isCombatTower(tower)) continue;
          const dx = tower.x - wx;
          const dy = tower.y - wy;
          if (dx * dx + dy * dy <= pulseRSq) {
            tower.bossJamTimer = Math.max(tower.bossJamTimer ?? 0, jamDur);
            tower.bossJamFireRateMult = Math.min(
              tower.bossJamFireRateMult ?? 1,
              rofMult
            );
          }
        }
        if (ctx.particles) {
          ctx.particles.spawn(PARTICLE_RING, wx, wy, 0, 0, 0.44, pulseR, 20);
        }
        stageArr[idx] = STAGE_COOLDOWN;
        timerArr[idx] = Math.max(
          1.2,
          (mod.intervalSec ?? 6.0) - (mod.telegraphSec ?? 0)
        );
        break;
      }

      case 'turret_stun_lob': {
        const searchR = mod.radius ?? 240;
        const searchRSq = searchR * searchR;
        const maxTargets = Math.min(2, Math.max(1, mod.stunTargetCount ?? 2));
        const flightSec = Math.max(0.45, mod.telegraphSec ?? 1.1);
        const stunSec = mod.stunDurationSec ?? 2.5;

        // Zero-GC 2-slot selection preferring non-stunned combat towers within radius
        let best0: BossTowerTarget | null = null;
        let best0Score = Infinity;
        let best1: BossTowerTarget | null = null;
        let best1Score = Infinity;

        for (let t = 0; t < ctx.towers.length; t++) {
          const tower = ctx.towers[t];
          if (!ctx.isCombatTower(tower)) continue;
          const dx = tower.x - wx;
          const dy = tower.y - wy;
          const dSq = dx * dx + dy * dy;
          if (dSq > searchRSq) continue;
          // Penalize already-stunned towers heavily so unstunned towers are prioritized
          const score = dSq + ((tower.bossStunTimer ?? 0) > 0.2 ? 1e8 : 0);
          if (score < best0Score) {
            best1 = best0;
            best1Score = best0Score;
            best0 = tower;
            best0Score = score;
          } else if (score < best1Score) {
            best1 = tower;
            best1Score = score;
          }
        }

        if (!best0) {
          // No combat towers in range yet — poll again shortly
          stageArr[idx] = STAGE_COOLDOWN;
          timerArr[idx] = 1.1;
          break;
        }

        const launchAt = (target: BossTowerTarget) => {
          const ringR = Math.max(24, target.footprintRadius + 10);
          this.spawnGroundTelegraph(
            'stun_target',
            target.x,
            target.y,
            ringR,
            flightSec
          );
          this.spawnAirborneCanister(
            wx,
            wy,
            target.x,
            target.y,
            ringR,
            flightSec,
            target.instanceId,
            stunSec
          );
        };

        launchAt(best0);
        if (maxTargets >= 2 && best1) {
          launchAt(best1);
        }

        stageArr[idx] = STAGE_COOLDOWN;
        timerArr[idx] = Math.max(1.5, mod.intervalSec ?? 7.0);
        break;
      }

      case 'caustic_trail': {
        const mistR = mod.radius ?? 95;
        const healAmt = (mod.allyHealAmount ?? 42) * Math.max(1, ctx.waveHpMult * 0.55);
        const speedMult = mod.speedMult ?? 1.18;
        const dur = mod.durationSec ?? 2.8;

        if (ctx.streamDecals) {
          ctx.streamDecals.spawn({
            kind: 'blight_pool',
            x: wx,
            y: wy,
            radius: 28,
            lifetime: 2.6,
            sourceTowerInstanceId: -900 - (idx & 31),
          });
        }

        const nearbyCount = ctx.spatialGrid.queryRadius(
          wx,
          wy,
          mistR,
          pool,
          ctx.queryBuf
        );
        for (let i = 0; i < nearbyCount; i++) {
          const ally = ctx.queryBuf[i];
          if (ally === idx || pool.isBoss[ally] === 1 || pool.koTimer[ally] > 0) {
            continue;
          }
          if (pool.healBlockTimer[ally] <= 0 && pool.hp[ally] < pool.maxHp[ally]) {
            pool.hp[ally] = Math.min(pool.maxHp[ally], pool.hp[ally] + healAmt);
          }
          pool.rallyTimer[ally] = Math.max(pool.rallyTimer[ally], dur);
          pool.rallyMult[ally] = Math.max(pool.rallyMult[ally], speedMult);
        }

        this.spawnGroundTelegraph(
          'rally_ring',
          wx,
          wy,
          mistR,
          0.48,
          idx,
          pool.generation[idx],
          true
        );
        if (ctx.particles) {
          ctx.particles.spawn(PARTICLE_RING, wx, wy, 0, 0, 0.38, mistR, 12);
        }
        stageArr[idx] = STAGE_COOLDOWN;
        timerArr[idx] = Math.max(1.0, mod.intervalSec ?? 3.2);
        break;
      }

      case 'rally_aura': {
        const auraR = mod.radius ?? 160;
        const dur = mod.durationSec ?? 3.2;
        const speedMult = mod.speedMult ?? 1.32;
        const armBonus = mod.armorBonus ?? 0.14;

        const nearbyCount = ctx.spatialGrid.queryRadius(
          wx,
          wy,
          auraR,
          pool,
          ctx.queryBuf
        );
        for (let i = 0; i < nearbyCount; i++) {
          const ally = ctx.queryBuf[i];
          if (ally === idx || pool.isBoss[ally] === 1 || pool.koTimer[ally] > 0) {
            continue;
          }
          pool.rallyTimer[ally] = Math.max(pool.rallyTimer[ally], dur);
          pool.rallyMult[ally] = Math.max(pool.rallyMult[ally], speedMult);
          if (armBonus > 0) {
            pool.bossArmorBonus[ally] = Math.max(
              pool.bossArmorBonus[ally],
              armBonus
            );
          }
        }

        this.spawnGroundTelegraph(
          'rally_ring',
          wx,
          wy,
          auraR,
          0.55,
          idx,
          pool.generation[idx],
          true
        );
        if (ctx.particles) {
          ctx.particles.spawn(PARTICLE_RING, wx, wy, 0, 0, 0.42, auraR, 8);
        }
        stageArr[idx] = STAGE_COOLDOWN;
        timerArr[idx] = Math.max(1.0, mod.intervalSec ?? 5.0);
        break;
      }

      case 'bio_shield_regen': {
        const shieldAmt = Math.round((mod.shieldAmount ?? 600) * scaleRatio);
        const dur = mod.durationSec ?? 4.2;
        pool.bioShieldHp[idx] = shieldAmt;
        pool.bioShieldMaxHp[idx] = shieldAmt;
        pool.bioShieldTimer[idx] = dur;
        if (ctx.particles) {
          ctx.particles.spawn(PARTICLE_RING, wx, wy, 0, 0, 0.42, 54, 3);
        }
        stageArr[idx] = STAGE_COOLDOWN;
        timerArr[idx] = Math.max(
          1.2,
          (mod.intervalSec ?? 7.4) - (mod.telegraphSec ?? 0)
        );
        break;
      }

      case 'sprint_overheat': {
        const dur = mod.durationSec ?? 2.0;
        pool.phaseFlags[idx] |= BOSS_FLAG_SPRINT_ACTIVE;
        pool.bossSpeedMult[idx] = mod.speedMult ?? 1.72;
        stageArr[idx] = STAGE_ACTIVE;
        stateTimerArr[idx] = dur;
        if (ctx.particles) {
          ctx.particles.spawn(PARTICLE_RING, wx, wy, 0, 0, 0.3, 42, 2);
        }
        break;
      }

      default: {
        stageArr[idx] = STAGE_COOLDOWN;
        timerArr[idx] = Math.max(1.5, mod.intervalSec ?? 6.0);
        break;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Module 10: Split-Hydra Threshold Fission (`split_on_threshold`)
  // ---------------------------------------------------------------------------

  private stepSplitOnThreshold(
    idx: number,
    def: EnemyDef,
    mod: BossAbilityModuleConfig,
    ctx: BossAbilityStepContext
  ): void {
    const pool = ctx.pool;
    if ((pool.phaseFlags[idx] & BOSS_FLAG_THRESHOLD_FIRED) !== 0) return;
    const threshold = mod.hpThreshold ?? 0.5;
    if (pool.hp[idx] <= pool.maxHp[idx] * threshold) {
      this.executeThresholdSplit(idx, def, mod, ctx);
    }
  }

  private executeThresholdSplit(
    idx: number,
    def: EnemyDef,
    mod: BossAbilityModuleConfig,
    ctx: BossAbilityStepContext
  ): void {
    const pool = ctx.pool;
    if ((pool.phaseFlags[idx] & BOSS_FLAG_THRESHOLD_FIRED) !== 0) return;
    pool.phaseFlags[idx] |= BOSS_FLAG_THRESHOLD_FIRED;

    const wx = pool.x[idx];
    const wy = pool.y[idx];
    const pEdgeIdx = pool.edgeIdx[idx];
    const pForward = pool.edgeForward[idx] === 1;
    const pProg = pool.edgeProgress[idx];
    const scaleRatio = Math.max(0.1, pool.maxHp[idx] / Math.max(1, def.hp));
    const armorDelta = Math.max(0, pool.armor[idx] - def.armor);
    const archetypes = mod.splitArchetypes ?? [
      'boss_split_hydra_twin',
      'boss_split_hydra_twin',
    ];

    // Allocate both twin cores BEFORE releasing parent so aliveCount (1 -> 3 -> 2) NEVER touches 0!
    let spawned = 0;
    for (let i = 0; i < archetypes.length; i++) {
      const childId = archetypes[i];
      const bias = i === 0 ? 0 : 2;
      const laneOff = i === 0 ? -7 : 7;
      const cIdx = this.spawnSubBossOnEdge(
        childId,
        pEdgeIdx,
        pForward,
        pProg,
        laneOff,
        bias,
        scaleRatio,
        armorDelta,
        1,
        ctx
      );
      if (cIdx !== -1) spawned++;
    }

    this.spawnGroundTelegraph('overload_blast', wx, wy, 76, 0.65);
    if (ctx.particles) {
      ctx.particles.spawn(PARTICLE_RING, wx, wy, 0, 0, 0.45, 72, 13);
    }
    if (!ctx.attractMode && ctx.onToast) {
      ctx.onToast('SPLIT-HYDRA FRACTURED: 2 Hydra Cores loose!', 'error');
    }

    if (spawned > 0) {
      pool.release(idx);
    }
  }

  // ---------------------------------------------------------------------------
  // Module 11: Black-Site Sovereign 3-Phase Controller (`multi_phase_controller`)
  // ---------------------------------------------------------------------------

  private beginSovereignPhase1To2Overload(
    idx: number,
    ctx: BossAbilityStepContext
  ): void {
    const pool = ctx.pool;
    this.sovSubState[idx] = SOV_P1_TO_P2_OVERLOAD;
    pool.hp[idx] = 1;
    pool.bioShieldHp[idx] = 0;
    pool.bioShieldTimer[idx] = 0;
    pool.bossArmorBonus[idx] = 0;
    pool.bossFrontalBonus[idx] = 0;
    pool.bossSpeedMult[idx] = 0;
    pool.phaseFlags[idx] =
      (pool.phaseFlags[idx] &
        ~(BOSS_FLAG_STATIC_ANCHOR | BOSS_FLAG_TELEGRAPHING | BOSS_FLAG_ARMOR_SURGE)) |
      BOSS_FLAG_OVERLOAD_INVULN;
    pool.bossStateTimer[idx] = 1.2;

    this.spawnGroundTelegraph(
      'overload_blast',
      pool.x[idx],
      pool.y[idx],
      110,
      1.2,
      idx,
      pool.generation[idx],
      true
    );
    ctx.onScreenJolt?.(0.26);
    if (!ctx.attractMode && ctx.onToast) {
      ctx.onToast('SOVEREIGN PHASE 2: Mobile Breach Assault!', 'error');
    }
  }

  private beginSovereignPhase2To3Fracture(
    idx: number,
    ctx: BossAbilityStepContext
  ): void {
    const pool = ctx.pool;
    pool.bossPhase[idx] = 3;
    this.sovSubState[idx] = SOV_P2_TO_P3_FRACTURE;
    pool.hp[idx] = 1;
    pool.bioShieldHp[idx] = 0;
    pool.bioShieldTimer[idx] = 0;
    pool.bossArmorBonus[idx] = 0;
    pool.bossFrontalBonus[idx] = 0;
    pool.bossSpeedMult[idx] = 0;
    pool.vulnTimer[idx] = 0;
    pool.vulnBonus[idx] = 0;
    pool.phaseFlags[idx] =
      (pool.phaseFlags[idx] &
        ~(
          BOSS_FLAG_OVERHEAT_VULN |
          BOSS_FLAG_TELEGRAPHING |
          BOSS_FLAG_SPRINT_ACTIVE |
          BOSS_FLAG_ARMOR_SURGE
        )) |
      BOSS_FLAG_OVERLOAD_INVULN |
      BOSS_FLAG_STATIC_ANCHOR;
    pool.bossStateTimer[idx] = 1.6;

    this.spawnGroundTelegraph(
      'overload_blast',
      pool.x[idx],
      pool.y[idx],
      135,
      1.6,
      idx,
      pool.generation[idx],
      true
    );
    ctx.onScreenJolt?.(0.32);
    if (!ctx.attractMode && ctx.onToast) {
      ctx.onToast('FINAL FRACTURE: Sovereign splitting into 3 Apex Cores!', 'error');
    }
  }

  private stepSovereignController(
    idx: number,
    def: EnemyDef,
    mod: BossAbilityModuleConfig,
    dt: number,
    isDisabled: boolean,
    ctx: BossAbilityStepContext
  ): void {
    const pool = ctx.pool;
    const sub = this.sovSubState[idx];
    const scaleRatio = Math.max(0.1, pool.maxHp[idx] / Math.max(1, def.hp));

    // Phase 1 Walk-In -> Anchor squarely inside playable breach plaza
    if (sub === SOV_WALK_IN) {
      const curEdge = ctx.graph.edges[pool.edgeIdx[idx]];
      const edgeLen = curEdge ? curEdge.length : 180;
      const targetDist = Math.min(95, edgeLen * 0.45);
      const hoppedEdge =
        this.sovInitialEdge[idx] >= 0 && pool.edgeIdx[idx] !== this.sovInitialEdge[idx];

      if (pool.edgeProgress[idx] >= targetDist || hoppedEdge) {
        this.sovSubState[idx] = SOV_P1_ANCHORED;
        this.sovCycleStep[idx] = STAGE_COOLDOWN;
        pool.phaseFlags[idx] |= BOSS_FLAG_STATIC_ANCHOR | BOSS_FLAG_ARMOR_SURGE;
        pool.bossSpeedMult[idx] = 0;
        pool.bossArmorBonus[idx] = 0.12;

        const shieldAmt = Math.round((mod.shieldAmount ?? 680) * scaleRatio);
        pool.bioShieldHp[idx] = shieldAmt;
        pool.bioShieldMaxHp[idx] = shieldAmt;
        pool.bioShieldTimer[idx] = 6.0;
        pool.abilityTimer[idx] = 1.1;

        this.spawnGroundTelegraph(
          'orbital_drop',
          pool.x[idx],
          pool.y[idx],
          96,
          0.85,
          idx,
          pool.generation[idx],
          true
        );
        if (ctx.particles) {
          ctx.particles.spawn(PARTICLE_RING, pool.x[idx], pool.y[idx], 0, 0, 0.48, 92, 2);
        }
        ctx.onScreenJolt?.(0.22);
      }
      return;
    }

    // Phase 1 Static Orbital Bastion: capped buffed escorts across active spawn nodes
    if (sub === SOV_P1_ANCHORED) {
      pool.phaseFlags[idx] |= BOSS_FLAG_STATIC_ANCHOR | BOSS_FLAG_ARMOR_SURGE;
      pool.bossSpeedMult[idx] = 0;
      pool.bossArmorBonus[idx] = 0.12;
      if (isDisabled) return;

      const stepStage = this.sovCycleStep[idx];
      if (stepStage === STAGE_COOLDOWN) {
        pool.abilityTimer[idx] -= dt;
        if (pool.abilityTimer[idx] <= 0) {
          const teleSec = mod.telegraphSec ?? 1.0;
          this.sovCycleStep[idx] = STAGE_TELEGRAPH;
          pool.abilityTimer[idx] = teleSec;
          pool.phaseFlags[idx] |= BOSS_FLAG_TELEGRAPHING;
          this.spawnGroundTelegraph(
            'orbital_drop',
            pool.x[idx],
            pool.y[idx],
            88,
            teleSec,
            idx,
            pool.generation[idx],
            true
          );
        }
      } else if (stepStage === STAGE_TELEGRAPH) {
        pool.abilityTimer[idx] -= dt;
        if (pool.abilityTimer[idx] <= 0) {
          pool.phaseFlags[idx] &= ~BOSS_FLAG_TELEGRAPHING;
          this.sovCycleStep[idx] = STAGE_COOLDOWN;
          pool.abilityTimer[idx] = Math.max(
            1.4,
            (mod.intervalSec ?? 6.2) - (mod.telegraphSec ?? 1.0)
          );

          const ownerUid = pool.generation[idx];
          const maxCap = mod.maxActiveMinions ?? 12;
          const counts = this.countActiveBossMinions(pool, ownerUid);
          const allowed = Math.min(
            mod.spawnCount ?? 3,
            Math.max(0, maxCap - counts.owned),
            Math.max(0, GLOBAL_BOSS_MINION_CAP - counts.global)
          );
          const spawnNodes = ctx.graph.spawnNodeIndices;

          for (let m = 0; m < allowed; m++) {
            const cursor = this.sovSpawnCursor[idx]++;
            const escortArch =
              SOVEREIGN_P1_ESCORT_CYCLE[cursor % SOVEREIGN_P1_ESCORT_CYCLE.length];
            if (spawnNodes.length > 0) {
              const sNodeIdx = spawnNodes[cursor % spawnNodes.length];
              this.spawnEscortAtSpawnNode(
                sNodeIdx,
                escortArch,
                ownerUid,
                cursor & 3,
                Boolean(mod.buffSpawnedMinions),
                ctx
              );
            } else {
              this.spawnEscortNearBoss(
                idx,
                escortArch,
                16 + m * 12,
                ownerUid,
                Boolean(mod.buffSpawnedMinions),
                ctx
              );
            }
          }

          if (pool.bioShieldHp[idx] <= 0) {
            const bastionShield = Math.round((mod.shieldAmount ?? 680) * 0.55 * scaleRatio);
            pool.bioShieldHp[idx] = bastionShield;
            pool.bioShieldMaxHp[idx] = bastionShield;
            pool.bioShieldTimer[idx] = 3.4;
          }
        }
      }
      return;
    }

    // Phase 1 -> Phase 2 Overload Transition (NEVER skipped by stun/silence!)
    if (sub === SOV_P1_TO_P2_OVERLOAD) {
      pool.hp[idx] = Math.max(1, pool.hp[idx]);
      pool.bossStateTimer[idx] -= dt;
      if (pool.bossStateTimer[idx] <= 0) {
        pool.bossPhase[idx] = 2;
        this.sovSubState[idx] = SOV_P2_ASSAULT;
        this.sovCycleStep[idx] = STAGE_COOLDOWN;
        pool.phaseFlags[idx] =
          (pool.phaseFlags[idx] | BOSS_FLAG_PHASE_2) &
          ~(
            BOSS_FLAG_OVERLOAD_INVULN |
            BOSS_FLAG_STATIC_ANCHOR |
            BOSS_FLAG_TELEGRAPHING |
            BOSS_FLAG_ARMOR_SURGE
          );
        pool.hp[idx] = Math.max(1, Math.round(pool.maxHp[idx] * 0.85));
        pool.bossArmorBonus[idx] = 0;
        pool.bossSpeedMult[idx] = 1.16;
        pool.abilityTimer[idx] = 2.2;
        if (ctx.particles) {
          ctx.particles.spawn(PARTICLE_RING, pool.x[idx], pool.y[idx], 0, 0, 0.45, 96, 2);
        }
      }
      return;
    }

    // Phase 2 Mobile Breach Assault: Bio-Shield + Jammer Shockwave -> 2.0s Overheat Vulnerability
    if (sub === SOV_P2_ASSAULT) {
      const stepStage = this.sovCycleStep[idx];
      if (stepStage === STAGE_COOLDOWN) {
        pool.bossSpeedMult[idx] = 1.16;
        if (isDisabled) return;
        pool.abilityTimer[idx] -= dt;
        if (pool.abilityTimer[idx] <= 0) {
          const teleSec = mod.telegraphSec ?? 1.0;
          this.sovCycleStep[idx] = STAGE_TELEGRAPH;
          pool.abilityTimer[idx] = teleSec;
          pool.phaseFlags[idx] |= BOSS_FLAG_TELEGRAPHING;
          this.spawnGroundTelegraph(
            'jammer_ring',
            pool.x[idx],
            pool.y[idx],
            mod.radius ?? 190,
            teleSec,
            idx,
            pool.generation[idx],
            true
          );
        }
      } else if (stepStage === STAGE_TELEGRAPH) {
        if (isDisabled) {
          pool.phaseFlags[idx] &= ~BOSS_FLAG_TELEGRAPHING;
          this.sovCycleStep[idx] = STAGE_COOLDOWN;
          pool.abilityTimer[idx] = 1.6;
          return;
        }
        pool.abilityTimer[idx] -= dt;
        if (pool.abilityTimer[idx] <= 0) {
          pool.phaseFlags[idx] &= ~BOSS_FLAG_TELEGRAPHING;
          const activeDur = mod.durationSec ?? 2.6;
          const shieldAmt = Math.round((mod.shieldAmount ?? 680) * scaleRatio);
          pool.bioShieldHp[idx] = shieldAmt;
          pool.bioShieldMaxHp[idx] = shieldAmt;
          pool.bioShieldTimer[idx] = activeDur;

          const jamR = mod.radius ?? 190;
          const jamRSq = jamR * jamR;
          const rofMult = mod.turretFireRateMult ?? 0.66;
          for (let t = 0; t < ctx.towers.length; t++) {
            const tower = ctx.towers[t];
            if (!ctx.isCombatTower(tower)) continue;
            const dx = tower.x - pool.x[idx];
            const dy = tower.y - pool.y[idx];
            if (dx * dx + dy * dy <= jamRSq) {
              tower.bossJamTimer = Math.max(tower.bossJamTimer ?? 0, activeDur);
              tower.bossJamFireRateMult = Math.min(
                tower.bossJamFireRateMult ?? 1,
                rofMult
              );
            }
          }
          if (ctx.particles) {
            ctx.particles.spawn(PARTICLE_RING, pool.x[idx], pool.y[idx], 0, 0, 0.45, jamR, 20);
          }
          this.sovCycleStep[idx] = STAGE_ACTIVE;
          pool.bossStateTimer[idx] = activeDur;
        }
      } else if (stepStage === STAGE_ACTIVE) {
        pool.bossStateTimer[idx] -= dt;
        if (pool.bossStateTimer[idx] <= 0) {
          const ventDur = mod.overheatDurationSec ?? 2.0;
          this.sovCycleStep[idx] = STAGE_OVERHEAT;
          pool.bossStateTimer[idx] = ventDur;
          pool.phaseFlags[idx] |= BOSS_FLAG_OVERHEAT_VULN;
          pool.bossSpeedMult[idx] = 0.52;
          pool.vulnTimer[idx] = Math.max(pool.vulnTimer[idx], ventDur);
          pool.vulnBonus[idx] = Math.max(pool.vulnBonus[idx], mod.vulnBonus ?? 0.3);
          if (ctx.particles) {
            ctx.particles.spawn(PARTICLE_STEAM, pool.x[idx], pool.y[idx], -16, -24, 0.48, 6.0, 6);
            ctx.particles.spawn(PARTICLE_STEAM, pool.x[idx], pool.y[idx], 16, -24, 0.48, 6.0, 6);
          }
        }
      } else if (stepStage === STAGE_OVERHEAT) {
        pool.bossStateTimer[idx] -= dt;
        if (pool.bossStateTimer[idx] <= 0) {
          pool.phaseFlags[idx] &= ~BOSS_FLAG_OVERHEAT_VULN;
          pool.bossSpeedMult[idx] = 1.16;
          this.sovCycleStep[idx] = STAGE_COOLDOWN;
          const used =
            (mod.telegraphSec ?? 1.0) +
            (mod.durationSec ?? 2.6) +
            (mod.overheatDurationSec ?? 2.0);
          pool.abilityTimer[idx] = Math.max(1.2, (mod.intervalSec ?? 6.2) - used);
        }
      }
      return;
    }

    // Phase 2 -> Phase 3 Final Fracture Transition (NEVER skipped by stun/silence!)
    if (sub === SOV_P2_TO_P3_FRACTURE) {
      pool.hp[idx] = Math.max(1, pool.hp[idx]);
      pool.bossStateTimer[idx] -= dt;
      if (pool.bossStateTimer[idx] <= 0) {
        this.completeSovereignFinalFracture(idx, def, mod, ctx);
      }
    }
  }

  private completeSovereignFinalFracture(
    idx: number,
    def: EnemyDef,
    mod: BossAbilityModuleConfig,
    ctx: BossAbilityStepContext
  ): void {
    const pool = ctx.pool;
    const wx = pool.x[idx];
    const wy = pool.y[idx];
    const pEdgeIdx = pool.edgeIdx[idx];
    const pForward = pool.edgeForward[idx] === 1;
    const pProg = pool.edgeProgress[idx];
    const pEdge = ctx.graph.edges[pEdgeIdx];
    const scaleRatio = Math.max(0.1, pool.maxHp[idx] / Math.max(1, def.hp));
    const armorDelta = Math.max(0, pool.armor[idx] - def.armor);

    const subBossIds = mod.splitArchetypes ?? [
      'boss_sovereign_vanguard',
      'boss_sovereign_disruptor',
      'boss_sovereign_herald',
    ];

    const targetNodeIdx = pEdge ? (pForward ? pEdge.toIdx : pEdge.fromIdx) : -1;
    const nearJunction =
      pEdge !== undefined &&
      targetNodeIdx >= 0 &&
      ctx.graph.nodes[targetNodeIdx]?.kind !== 'base' &&
      pEdge.length - pProg <= 52;

    // Spawn all 3 Phase-3 sub-bosses FIRST so aliveCount increases (1 -> 4 -> 3) and NEVER touches 0!
    let spawned = 0;
    for (let m = 0; m < subBossIds.length; m++) {
      const childId = subBossIds[m];
      let cEdgeIdx = pEdgeIdx;
      let cForward = pForward;
      let cProg = Math.max(0, pProg - m * 18);
      const laneOff = (m - 1) * 7.5;

      if (nearJunction) {
        const nextOpt = pickNextDirectedEdge(
          ctx.routeTable,
          targetNodeIdx,
          ctx.nextSeed() + m * 17,
          m
        );
        if (nextOpt) {
          cEdgeIdx = nextOpt.edgeIdx;
          cForward = nextOpt.forward;
          const nEdge = ctx.graph.edges[cEdgeIdx];
          cProg = Math.min(12 + m * 6, (nEdge?.length ?? 40) * 0.35);
        }
      }

      const cIdx = this.spawnSubBossOnEdge(
        childId,
        cEdgeIdx,
        cForward,
        cProg,
        laneOff,
        m,
        scaleRatio,
        armorDelta,
        3,
        ctx
      );
      if (cIdx !== -1) spawned++;
    }

    // Silently decrypt Phase 3 dossier intel in SaveData without auto-pausing combat
    ctx.onSilentUnlockEnemy?.('boss_sovereign_vanguard');

    if (ctx.particles) {
      ctx.particles.spawn(PARTICLE_RING, wx, wy, 0, 0, 0.52, 110, 2);
    }
    ctx.onScreenJolt?.(0.35);

    if (spawned > 0) {
      pool.release(idx);
    }
  }

  // ---------------------------------------------------------------------------
  // Zero-GC Escort & Sub-Boss Spawning Helpers
  // ---------------------------------------------------------------------------

  countActiveBossMinions(
    pool: EnemyPool,
    ownerUid: number
  ): { owned: number; global: number } {
    let owned = 0;
    let global = 0;
    for (let k = 0; k < pool.activeCount; k++) {
      const i = pool.activeList[k];
      if (pool.koTimer[i] > 0) continue;
      const uid = pool.bossOwnerUid[i];
      if (uid > 0) {
        global++;
        if (uid === ownerUid) owned++;
      }
    }
    return { owned, global };
  }

  private spawnEscortNearBoss(
    parentIdx: number,
    archetype: EnemyArchetype,
    offsetBack: number,
    ownerUid: number,
    applyBastionBuff: boolean,
    ctx: BossAbilityStepContext
  ): number {
    const pool = ctx.pool;
    const idx = pool.allocate();
    if (idx === -1) return -1;

    const code = ENEMY_TYPE_CODE[archetype];
    const baseStats = ENEMY_STATS[code];
    const seed = ctx.nextSeed();

    const eIdx = pool.edgeIdx[parentIdx];
    const edge = ctx.graph.edges[eIdx];
    if (!edge) {
      pool.release(idx);
      return -1;
    }
    const forward = pool.edgeForward[parentIdx] === 1;
    const prog = Math.max(0, pool.edgeProgress[parentIdx] - offsetBack);
    const laneJitter = ((seed % 21) - 10) * 1.05;
    const t = edge.length > 0 ? prog / edge.length : 0;
    const baseX = forward
      ? edge.ax + (edge.bx - edge.ax) * t
      : edge.bx + (edge.ax - edge.bx) * t;
    const baseY = forward
      ? edge.ay + (edge.by - edge.ay) * t
      : edge.by + (edge.ay - edge.by) * t;
    const wx = baseX + edge.nx * laneJitter;
    const wy = baseY + edge.ny * laneJitter;
    const targetNodeIdx = forward ? edge.toIdx : edge.fromIdx;

    this.populateEscortStats(
      pool,
      idx,
      archetype,
      code,
      baseStats,
      seed,
      pool.squadBias[parentIdx],
      ownerUid,
      applyBastionBuff,
      ctx
    );

    pool.edgeIdx[idx] = eIdx;
    pool.edgeForward[idx] = forward ? 1 : 0;
    pool.edgeProgress[idx] = prog;
    pool.laneOffset[idx] = laneJitter;
    pool.x[idx] = wx;
    pool.y[idx] = wy;
    pool.angle[idx] = pool.angle[parentIdx];
    pool.distToBase[idx] =
      ctx.routeTable.distToBase[targetNodeIdx] + Math.max(0, edge.length - prog);

    ctx.spatialGrid.insert(idx, wx, wy);
    return idx;
  }

  private spawnEscortAtSpawnNode(
    spawnNodeIdx: number,
    archetype: EnemyArchetype,
    ownerUid: number,
    squadBias: number,
    applyBastionBuff: boolean,
    ctx: BossAbilityStepContext
  ): number {
    const pool = ctx.pool;
    const idx = pool.allocate();
    if (idx === -1) return -1;

    const seed = ctx.nextSeed();
    const edgeOpt = pickNextDirectedEdge(
      ctx.routeTable,
      spawnNodeIdx,
      seed,
      squadBias
    );
    if (!edgeOpt) {
      pool.release(idx);
      return -1;
    }

    const code = ENEMY_TYPE_CODE[archetype];
    const baseStats = ENEMY_STATS[code];
    const edge = ctx.graph.edges[edgeOpt.edgeIdx];
    const laneJitter = ((seed % 21) - 10) * 1.1;
    const sx = edgeOpt.forward ? edge.ax : edge.bx;
    const sy = edgeOpt.forward ? edge.ay : edge.by;
    const wx = sx + edge.nx * laneJitter;
    const wy = sy + edge.ny * laneJitter;

    this.populateEscortStats(
      pool,
      idx,
      archetype,
      code,
      baseStats,
      seed,
      squadBias,
      ownerUid,
      applyBastionBuff,
      ctx
    );

    pool.edgeIdx[idx] = edgeOpt.edgeIdx;
    pool.edgeForward[idx] = edgeOpt.forward ? 1 : 0;
    pool.edgeProgress[idx] = 0;
    pool.laneOffset[idx] = laneJitter;
    pool.x[idx] = wx;
    pool.y[idx] = wy;
    pool.angle[idx] = Math.atan2(
      edgeOpt.forward ? edge.uy : -edge.uy,
      edgeOpt.forward ? edge.ux : -edge.ux
    );
    pool.distToBase[idx] =
      ctx.routeTable.distToBase[edgeOpt.targetNodeIdx] + edge.length;

    ctx.spatialGrid.insert(idx, wx, wy);
    return idx;
  }

  private populateEscortStats(
    pool: EnemyPool,
    idx: number,
    archetype: EnemyArchetype,
    code: number,
    baseStats: (typeof ENEMY_STATS)[number],
    seed: number,
    squadBias: number,
    ownerUid: number,
    applyBastionBuff: boolean,
    ctx: BossAbilityStepContext
  ): void {
    const def = ENEMY_BY_ID[archetype];
    pool.type[idx] = code;
    pool.isBoss[idx] = 0;
    pool.bossOwnerUid[idx] = ownerUid;
    pool.hp[idx] = baseStats.hp * ctx.waveHpMult;
    pool.maxHp[idx] = baseStats.hp * ctx.waveHpMult;
    pool.armor[idx] = Math.min(0.78, baseStats.armor + ctx.waveArmorBonus);
    pool.flatArmor[idx] = baseStats.flatArmor;
    pool.burnResistance[idx] = baseStats.burnResistance;
    pool.frontalReduction[idx] = baseStats.frontalReduction;
    pool.baseSpeed[idx] =
      baseStats.speed * ctx.waveSpeedMult * (0.95 + (seed % 11) / 100);
    pool.bounty[idx] = Math.max(0.5, baseStats.bounty * 0.5 * ctx.waveKillRewardMult);
    pool.baseDamage[idx] = baseStats.baseDamage;
    pool.radius[idx] = baseStats.radius * (0.94 + (seed % 7) * 0.02);
    pool.seed[idx] = seed;
    pool.squadBias[idx] = squadBias & 3;
    pool.stridePhase[idx] = (seed & 255) * 0.0246;
    pool.reactiveHitCap[idx] = baseStats.reactiveHitCap;

    if (archetype === 'siphon_leech') {
      const sAmt = (def?.siphonShieldAmount ?? 85) * ctx.waveHpMult;
      pool.bioShieldHp[idx] = sAmt;
      pool.bioShieldMaxHp[idx] = sAmt;
      pool.bioShieldTimer[idx] = 8.0;
      pool.abilityTimer[idx] = (def?.siphonInterval ?? 4.0) * 0.6;
    }

    if (applyBastionBuff) {
      pool.rallyTimer[idx] = 4.5;
      pool.rallyMult[idx] = 1.25;
      const escortShield = Math.round(65 * ctx.waveHpMult);
      if (escortShield > pool.bioShieldHp[idx]) {
        pool.bioShieldHp[idx] = escortShield;
        pool.bioShieldMaxHp[idx] = escortShield;
        pool.bioShieldTimer[idx] = 6.0;
      }
    }
  }

  private spawnSubBossOnEdge(
    archetype: EnemyArchetype,
    edgeIdx: number,
    forward: boolean,
    progress: number,
    laneOffset: number,
    squadBias: number,
    scaleRatio: number,
    armorDelta: number,
    phaseNumber: 1 | 2 | 3,
    ctx: BossAbilityStepContext
  ): number {
    const pool = ctx.pool;
    const edge = ctx.graph.edges[edgeIdx];
    const def = ENEMY_BY_ID[archetype];
    if (!edge || !def) return -1;

    const idx = pool.allocate();
    if (idx === -1) return -1;

    const code = ENEMY_TYPE_CODE[archetype];
    const baseStats = ENEMY_STATS[code];
    const seed = ctx.nextSeed();
    const clampedProg = Math.max(0, Math.min(edge.length, progress));
    const t = edge.length > 0 ? clampedProg / edge.length : 0;
    const baseX = forward
      ? edge.ax + (edge.bx - edge.ax) * t
      : edge.bx + (edge.ax - edge.bx) * t;
    const baseY = forward
      ? edge.ay + (edge.by - edge.ay) * t
      : edge.by + (edge.ay - edge.by) * t;
    const wx = baseX + edge.nx * laneOffset;
    const wy = baseY + edge.ny * laneOffset;
    const targetNodeIdx = forward ? edge.toIdx : edge.fromIdx;

    pool.type[idx] = code;
    pool.isBoss[idx] = 1;
    pool.bossPhase[idx] = phaseNumber;
    pool.hp[idx] = baseStats.hp * scaleRatio;
    pool.maxHp[idx] = baseStats.hp * scaleRatio;
    pool.armor[idx] = Math.min(0.78, baseStats.armor + armorDelta);
    pool.flatArmor[idx] = baseStats.flatArmor;
    pool.burnResistance[idx] = baseStats.burnResistance;
    pool.frontalReduction[idx] = baseStats.frontalReduction;
    pool.baseSpeed[idx] = baseStats.speed * ctx.waveSpeedMult;
    pool.bounty[idx] = baseStats.bounty * ctx.waveKillRewardMult;
    pool.baseDamage[idx] = baseStats.baseDamage;
    pool.radius[idx] = baseStats.radius;
    pool.seed[idx] = seed;
    pool.squadBias[idx] = squadBias & 3;
    pool.stridePhase[idx] = (seed & 255) * 0.0246;
    pool.reactiveHitCap[idx] = baseStats.reactiveHitCap;

    pool.edgeIdx[idx] = edgeIdx;
    pool.edgeForward[idx] = forward ? 1 : 0;
    pool.edgeProgress[idx] = clampedProg;
    pool.laneOffset[idx] = laneOffset;
    pool.x[idx] = wx;
    pool.y[idx] = wy;
    pool.angle[idx] = Math.atan2(
      forward ? edge.uy : -edge.uy,
      forward ? edge.ux : -edge.ux
    );
    pool.distToBase[idx] =
      ctx.routeTable.distToBase[targetNodeIdx] +
      Math.max(0, edge.length - clampedProg);

    this.onBossSpawned(pool, idx, def);
    pool.bossPhase[idx] = phaseNumber;
    ctx.spatialGrid.insert(idx, wx, wy);
    return idx;
  }
}
