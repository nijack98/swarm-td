import {
  HazardZoneKind,
  TowerActivePathId,
  TowerBranchPathDef,
  TowerBranchPathId,
  TowerDef,
  TowerDeliveryMode,
  TowerPathTierEffects,
  TowerPathTierMilestone,
  TowerPathTierRank,
  TowerPerkTierDef,
} from './types';
import { formatBlastLabel, formatDeltaTiles, formatDistanceRangeTiles, formatDistanceTiles } from './units';

const ZONE_LABELS: Record<HazardZoneKind, string> = {
  napalm: 'Napalm Pool',
  caustic_mist: 'Caustic Cloud',
  blizzard: 'Frost Field',
  ion_wake: 'Ion Wake',
  gravity_well: 'Gravity Well',
  molten_slag: 'Slag Crater',
  shrapnel_mine: 'Mine Zone',
  static_field: 'Static Field',
  blight_pool: 'Blight Pool',
  grinder_chakram: 'Grinder Zone',
  maelstrom: 'Whirlpool',
  fissure: 'Fault Zone',
  null_dome: 'Stasis Dome',
  shore_mine: 'Shore Mine',
};

function barrelNoun(mode: TowerDeliveryMode, count: number): string {
  const s = count === 1 ? '' : 's';
  switch (mode) {
    case 'flame_cone':
    case 'caustic_sprayer':
      return `${count} Nozzle${s}`;
    case 'thermobaric_rocket':
    case 'cluster_mlrs':
    case 'blight_vial':
    case 'maelstrom_mortar':
      return `${count} Tube${s}`;
    case 'seeker_vls':
      return `${count} VLS Cell${s}`;
    case 'ice_lance':
      return `${count} Lance${s}`;
    case 'prismatic_split':
      return `${count} Beam${s}`;
    case 'ricochet_buzzsaw':
      return `${count} Blade${s}`;
    case 'grinder_chakram':
      return `${count} Chakram${s}`;
    case 'ball_lightning':
      return `${count} Orb${s}`;
    case 'storm_chain':
      return `${count} Chain${s}`;
    case 'null_projector':
      return `${count} Emitter${s}`;
    default:
      return `${count} Barrel${s}`;
  }
}

function roundTo(n: number, step: number): number {
  return Math.round(n / step) * step;
}

/**
 * Calibrated wave-income cost curve grounded in simulated Sector cashflow:
 * - T1 & T2: Early-to-mid normal run identity split
 * - T3: Late-wave normal campaign capstone
 * - T4 & T5: Hardcore & Endless W12-W25+ apex tiers
 */
export function computePathStepCosts(
  buildCost: number,
  bias = 1.0
): [number, number, number, number, number] {
  const anchor = (38 + 0.72 * buildCost) * bias;
  const t1 = roundTo(anchor * 1.46, 5);
  const t2 = Math.max(t1 + 60, roundTo(anchor * 3.88, 5));
  const t3 = Math.max(t2 + 180, roundTo(anchor * 9.35, 10));
  const t4 = Math.max(t3 + 450, roundTo(anchor * 19.5, 10));
  const t5 = Math.max(t4 + 900, roundTo(anchor * 39.2, 10));
  return [t1, t2, t3, t4, t5];
}

function changed(curr: number | undefined, prev: number | undefined, eps = 1e-4): boolean {
  if (curr === undefined) return false;
  if (prev === undefined) return Math.abs(curr) > eps;
  return Math.abs(curr - prev) > eps;
}

/**
 * Extracts ordered plain-English stat clauses directly from `effects` (delta-prioritized against `prevEffects`)
 * so `shortTag` and `description` are 100% single-sourced from runtime combat parameters.
 */
export function extractTierEffectClauses(
  deliveryMode: TowerDeliveryMode,
  effects: TowerPathTierEffects,
  prevEffects: TowerPathTierEffects | null,
  baseBarrelCount: number
): { tagParts: string[]; descParts: string[] } {
  const tags: string[] = [];
  const descs: string[] = [];
  const prevBarrels = prevEffects ? prevEffects.barrelCount : baseBarrelCount;

  // 1. Forked chains / Prismatic beams / Multi-barrel / Multi-shot geometry
  if (
    effects.forkCount !== undefined &&
    effects.forkCount > 1 &&
    changed(effects.forkCount, prevEffects?.forkCount ?? 1)
  ) {
    if (deliveryMode === 'prismatic_split') {
      const pct = Math.round((effects.damageMult ?? 1) * 100);
      tags.push(`${effects.forkCount} Beams (${pct}%)`);
      descs.push(`splits into ${effects.forkCount} beams (${pct}% DMG each)`);
    } else {
      tags.push(`${effects.forkCount} Chains`);
      descs.push(`fires ${effects.forkCount} simultaneous lightning chains`);
    }
  } else if (
    effects.barrelCount > 0 &&
    (effects.barrelCount !== prevBarrels || (!prevEffects && deliveryMode !== 'default'))
  ) {
    const noun = barrelNoun(deliveryMode, effects.barrelCount);
    if (
      effects.shotsPerCycle !== undefined &&
      effects.shotsPerCycle > 1 &&
      effects.damageMult !== undefined &&
      effects.damageMult < 0.99
    ) {
      const pct = Math.round(effects.damageMult * 100);
      tags.push(`${effects.shotsPerCycle} Shots (${pct}%)`);
      descs.push(`${noun.toLowerCase()} firing ${effects.shotsPerCycle} shots (${pct}% DMG each)`);
    } else if (
      effects.barrelCount !== prevBarrels ||
      deliveryMode === 'thermobaric_rocket' ||
      deliveryMode === 'ice_lance' ||
      deliveryMode === 'ball_lightning' ||
      deliveryMode === 'null_projector' ||
      deliveryMode === 'siege_howitzer'
    ) {
      tags.push(noun);
      descs.push(`equips ${noun.toLowerCase()}`);
    }
  } else if (
    effects.shotsPerCycle !== undefined &&
    effects.shotsPerCycle > 1 &&
    changed(effects.shotsPerCycle, prevEffects?.shotsPerCycle ?? 1)
  ) {
    const pct = Math.round((effects.damageMult ?? 1) * 100);
    tags.push(`${effects.shotsPerCycle} Shots (${pct}%)`);
    descs.push(`fires ${effects.shotsPerCycle} shots/cycle (${pct}% DMG each)`);
  }

  // 2. Pinpoint scatter / Line pierce / Chain & Ricochet targets
  if (effects.scatterMult !== undefined && changed(effects.scatterMult, prevEffects?.scatterMult ?? 1)) {
    if (effects.scatterMult <= 0.01) {
      tags.push('Pinpoint');
      descs.push('locks pinpoint accuracy');
    } else {
      const cut = Math.round((1 - effects.scatterMult) * 100);
      tags.push(`-${cut}% Scatter`);
      descs.push(`cuts scatter by ${cut}%`);
    }
  }

  if (effects.pierceOverride !== undefined && changed(effects.pierceOverride, prevEffects?.pierceOverride)) {
    tags.push(`${effects.pierceOverride} Pierce`);
    descs.push(`pierces ${effects.pierceOverride} foes`);
  } else if (effects.pierceBonus !== undefined && changed(effects.pierceBonus, prevEffects?.pierceBonus)) {
    tags.push(`+${effects.pierceBonus} Pierce`);
    descs.push(`pierces +${effects.pierceBonus} foes`);
  }

  if (effects.chainBonus !== undefined && changed(effects.chainBonus, prevEffects?.chainBonus)) {
    const label =
      deliveryMode === 'ricochet_buzzsaw' || deliveryMode === 'ricochet_bola'
        ? 'Bounces'
        : 'Jumps';
    tags.push(`+${effects.chainBonus} ${label}`);
    descs.push(`adds +${effects.chainBonus} ${label.toLowerCase()}`);
  }

  if (
    effects.bounceRetention !== undefined &&
    changed(effects.bounceRetention, prevEffects?.bounceRetention)
  ) {
    if (effects.bounceRetention > 1.005) {
      const gain = Math.round((effects.bounceRetention - 1) * 100);
      tags.push(`+${gain}%/Bounce`);
      descs.push(`gains +${gain}% DMG per bounce`);
    } else if (Math.abs(effects.bounceRetention - 1.0) <= 0.005) {
      tags.push('No Falloff');
      descs.push('keeps 100% damage per jump');
    }
  }

  // 3. Persistent Hazard Zones
  if (effects.hazardZone) {
    const hz = effects.hazardZone;
    const prevHz = prevEffects?.hazardZone;
    if (!prevHz || hz.radius !== prevHz.radius || hz.kind !== prevHz.kind) {
      const zName = ZONE_LABELS[hz.kind];
      const dur = hz.duration.toFixed(1).replace(/\.0$/, '');
      const radLabel = formatBlastLabel(hz.radius);
      tags.push(`${radLabel} ${zName}`);
      descs.push(`spawns ${radLabel} ${zName} (${dur}s)`);
    }
  }

  // 4. Real Delayed Aftershocks, Echo Beams, Periodic Novas, Death Bursts & Displacement
  if (
    effects.aftershockCount !== undefined &&
    (changed(effects.aftershockCount, prevEffects?.aftershockCount) ||
      changed(effects.aftershockDamageMult, prevEffects?.aftershockDamageMult))
  ) {
    const pct = Math.round((effects.aftershockDamageMult ?? 0.6) * 100);
    tags.push(`${effects.aftershockCount}x Aftershock (${pct}%)`);
    descs.push(`triggers ${effects.aftershockCount}x delayed aftershock (${pct}% DMG)`);
  }

  if (effects.echoBeamMult !== undefined && changed(effects.echoBeamMult, prevEffects?.echoBeamMult)) {
    const pct = Math.round(effects.echoBeamMult * 100);
    tags.push(`+${pct}% Echo Beam`);
    descs.push(`fires a ${pct}% DMG twin echo beam`);
  }

  if (
    effects.periodicNovaEveryN !== undefined &&
    (changed(effects.periodicNovaEveryN, prevEffects?.periodicNovaEveryN) ||
      changed(effects.periodicNovaMult, prevEffects?.periodicNovaMult))
  ) {
    const mult = (effects.periodicNovaMult ?? 1.6).toFixed(1).replace(/\.0$/, '');
    const r = effects.periodicNovaRadius ?? 58;
    const rLabel = formatBlastLabel(r);
    tags.push(`${rLabel} Burst (${mult}x)`);
    descs.push(`erupts in a ${rLabel} burst (${mult}x DMG) every ${effects.periodicNovaEveryN} hits`);
  }

  if (
    effects.deathBurstRadius !== undefined &&
    (changed(effects.deathBurstRadius, prevEffects?.deathBurstRadius) ||
      changed(effects.deathBurstMult, prevEffects?.deathBurstMult))
  ) {
    const maxT = effects.deathBurstMaxTargets ?? 5;
    const rLabel = formatBlastLabel(effects.deathBurstRadius);
    tags.push(`${rLabel} Death Burst`);
    descs.push(`infected kills burst in ${rLabel} (max ${maxT} foes)`);
  }

  if (effects.lanePushUnits !== undefined && changed(effects.lanePushUnits, prevEffects?.lanePushUnits)) {
    const pushLabel = formatDistanceTiles(effects.lanePushUnits);
    tags.push(`${pushLabel} Knockback`);
    descs.push(`pushes foes back ${pushLabel} along lane`);
  }

  if (effects.lanePullUnits !== undefined && changed(effects.lanePullUnits, prevEffects?.lanePullUnits)) {
    const r = effects.lanePullRadius ?? 68;
    const pullLabel = formatDistanceTiles(effects.lanePullUnits);
    const rLabel = formatBlastLabel(r);
    tags.push(`${pullLabel} Pull (${rLabel})`);
    descs.push(`pulls foes ${pullLabel} inward (${rLabel})`);
  }

  // 5. Armor Pierce, Shred, Slow, Stun, Bleed, Burn, Acid, Vulnerability, Mark, Shield, Silence
  if (
    effects.armorPierceBonus !== undefined &&
    changed(effects.armorPierceBonus, prevEffects?.armorPierceBonus)
  ) {
    if (effects.armorPierceBonus >= 0.99) {
      tags.push('100% Armor Ignore');
      descs.push('ignores 100% armor');
    } else {
      const pct = Math.round(effects.armorPierceBonus * 100);
      tags.push(`+${pct}% Pierce`);
      descs.push(`+${pct}% armor pierce`);
    }
  }

  if (effects.shredAmount !== undefined && changed(effects.shredAmount, prevEffects?.shredAmount)) {
    const pct = Math.round(effects.shredAmount * 100);
    tags.push(`${pct}% Shred`);
    descs.push(`shreds ${pct}% armor`);
  }

  if (effects.stunDuration !== undefined && changed(effects.stunDuration, prevEffects?.stunDuration)) {
    const s = effects.stunDuration.toFixed(2).replace(/0$/, '').replace(/\.$/, '.0');
    tags.push(`${s}s Stun`);
    descs.push(`stuns for ${s}s`);
  }

  if (effects.slowFactor !== undefined && changed(effects.slowFactor, prevEffects?.slowFactor)) {
    const pct = Math.round(effects.slowFactor * 100);
    tags.push(`${pct}% Slow`);
    descs.push(`slows by ${pct}%`);
  } else if (
    effects.slowDurationMult !== undefined &&
    changed(effects.slowDurationMult, prevEffects?.slowDurationMult ?? 1)
  ) {
    const pct = Math.round((effects.slowDurationMult - 1) * 100);
    tags.push(`+${pct}% Slow Dur`);
    descs.push(`+${pct}% slow duration`);
  }

  if (effects.bleedDps !== undefined && changed(effects.bleedDps, prevEffects?.bleedDps)) {
    const dps = Math.round(effects.bleedDps);
    tags.push(`${dps}/s Bleed`);
    descs.push(`inflicts ${dps}/s Bleed`);
  }

  if (effects.flatBurnDps !== undefined && changed(effects.flatBurnDps, prevEffects?.flatBurnDps)) {
    const dps = Math.round(effects.flatBurnDps);
    tags.push(`${dps}/s Burn`);
    descs.push(`ignites for ${dps}/s Burn`);
  } else if (
    effects.burnDpsMult !== undefined &&
    effects.burnDpsMult > 1 &&
    changed(effects.burnDpsMult, prevEffects?.burnDpsMult ?? 1)
  ) {
    const pct = Math.round((effects.burnDpsMult - 1) * 100);
    tags.push(`+${pct}% Burn`);
    descs.push(`+${pct}% Burn DPS`);
  }

  if (
    effects.fireResistBypass !== undefined &&
    changed(effects.fireResistBypass, prevEffects?.fireResistBypass)
  ) {
    const pct = Math.round(effects.fireResistBypass * 100);
    tags.push(`${pct}% Resist Bypass`);
    descs.push(`bypasses ${pct}% fire resist`);
  }

  if (
    effects.acidDpsMult !== undefined &&
    effects.acidDpsMult > 1 &&
    changed(effects.acidDpsMult, prevEffects?.acidDpsMult ?? 1)
  ) {
    const pct = Math.round((effects.acidDpsMult - 1) * 100);
    tags.push(`+${pct}% Acid DPS`);
    descs.push(`+${pct}% Acid DPS`);
  }

  if (effects.blocksEnemyHealing && !prevEffects?.blocksEnemyHealing) {
    tags.push('Anti-Heal');
    descs.push('blocks enemy healing');
  }

  if (
    effects.killCooldownRefund !== undefined &&
    changed(effects.killCooldownRefund, prevEffects?.killCooldownRefund)
  ) {
    const pct = Math.round(effects.killCooldownRefund * 100);
    tags.push(`${pct}% Kill Reset`);
    descs.push(`refunds ${pct}% reload on kill`);
  }

  if (
    effects.acidSplashCap !== undefined &&
    changed(effects.acidSplashCap, prevEffects?.acidSplashCap)
  ) {
    tags.push(`Splashes ${effects.acidSplashCap} Foes`);
    descs.push(`splashes up to ${effects.acidSplashCap} nearby foes`);
  }

  if (effects.markBonus !== undefined && changed(effects.markBonus, prevEffects?.markBonus)) {
    const pct = Math.round(effects.markBonus * 100);
    tags.push(`+${pct}% Mark`);
    descs.push(`marks foes for +${pct}% ally DMG`);
  }

  if (effects.vulnBonus !== undefined && changed(effects.vulnBonus, prevEffects?.vulnBonus)) {
    const pct = Math.round(effects.vulnBonus * 100);
    tags.push(`+${pct}% Vuln`);
    descs.push(`+${pct}% damage taken`);
  }

  if (
    effects.bioShieldMult !== undefined &&
    effects.bioShieldMult > 1 &&
    changed(effects.bioShieldMult, prevEffects?.bioShieldMult ?? 1)
  ) {
    const m = effects.bioShieldMult.toFixed(1).replace(/\.0$/, '');
    tags.push(`${m}x vs Shields`);
    descs.push(`${m}x Bio-Shield DMG`);
  }

  if (
    effects.silenceDuration !== undefined &&
    changed(effects.silenceDuration, prevEffects?.silenceDuration)
  ) {
    const s = effects.silenceDuration.toFixed(1).replace(/\.0$/, '');
    tags.push(`${s}s Silence`);
    descs.push(`silences abilities for ${s}s`);
  }

  if (effects.stripsRallyBuff && !prevEffects?.stripsRallyBuff) {
    tags.push('Strips Rally');
    descs.push('strips Rally speed buffs');
  }

  // 6. Crits, Executes, Heavy/Conditional Multipliers, Ramp, Core Stat Mults
  if (
    effects.critEveryN !== undefined &&
    (changed(effects.critEveryN, prevEffects?.critEveryN) ||
      changed(effects.critMult, prevEffects?.critMult))
  ) {
    const cm = (effects.critMult ?? 1.65).toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
    const isMaxSpoolCrit = deliveryMode === 'rotary_executioner';
    if (effects.critEveryN <= 1) {
      tags.push(isMaxSpoolCrit ? `Max-Spool ${cm}x Crit` : `100% Crit (${cm}x)`);
      descs.push(
        isMaxSpoolCrit
          ? `at max spool, every shot crits (${cm}x)`
          : `every shot crits (${cm}x DMG)`
      );
    } else {
      const ord =
        effects.critEveryN === 2
          ? '2nd'
          : effects.critEveryN === 3
            ? '3rd'
            : `${effects.critEveryN}th`;
      tags.push(isMaxSpoolCrit ? `Max-Spool ${ord} ${cm}x Crit` : `${ord}-Shot ${cm}x Crit`);
      descs.push(
        isMaxSpoolCrit
          ? `at max spool, every ${ord} shot crits (${cm}x)`
          : `every ${ord} shot crits (${cm}x DMG)`
      );
    }
  }

  if (
    effects.executeMult !== undefined &&
    effects.executeMult > 1 &&
    changed(effects.executeMult, prevEffects?.executeMult ?? 1)
  ) {
    const pct = Math.round((effects.executeMult - 1) * 100);
    const hp = Math.round((effects.executeHpThreshold ?? 0.35) * 100);
    tags.push(`+${pct}% Execute (<${hp}%)`);
    descs.push(`+${pct}% vs Supports & <${hp}% HP`);
  }

  if (
    effects.heavyBossMult !== undefined &&
    effects.heavyBossMult > 1 &&
    changed(effects.heavyBossMult, prevEffects?.heavyBossMult ?? 1)
  ) {
    const pct = Math.round((effects.heavyBossMult - 1) * 100);
    tags.push(`+${pct}% vs Heavy/Boss`);
    descs.push(`+${pct}% vs Armored & Bosses`);
  }

  if (
    effects.condTargetMult !== undefined &&
    effects.condTargetMult > 1 &&
    changed(effects.condTargetMult, prevEffects?.condTargetMult ?? 1)
  ) {
    const pct = Math.round((effects.condTargetMult - 1) * 100);
    tags.push(`+${pct}% Combo DMG`);
    descs.push(`+${pct}% DMG vs slowed/burning/marked foes`);
  }

  if (
    effects.rampSpeedMult !== undefined &&
    effects.rampSpeedMult > 1 &&
    changed(effects.rampSpeedMult, prevEffects?.rampSpeedMult ?? 1)
  ) {
    const m = effects.rampSpeedMult.toFixed(1).replace(/\.0$/, '');
    tags.push(`${m}x Ramp Speed`);
    descs.push(`${m}x ramp speed`);
  }

  if (
    effects.maxRampMult !== undefined &&
    effects.maxRampMult > 1 &&
    changed(effects.maxRampMult, prevEffects?.maxRampMult ?? 1)
  ) {
    const pct = Math.round((effects.maxRampMult - 1) * 100);
    tags.push(`+${pct}% Max Ramp`);
    descs.push(`+${pct}% max ramp ceiling`);
  }

  if (
    effects.damageMult !== undefined &&
    effects.damageMult > 1.01 &&
    (effects.shotsPerCycle ?? 1) <= 1 &&
    (effects.forkCount ?? 1) <= 1 &&
    changed(effects.damageMult, prevEffects?.damageMult ?? 1)
  ) {
    const pct = Math.round((effects.damageMult - 1) * 100);
    tags.push(`+${pct}% DMG`);
    descs.push(`+${pct}% shot damage`);
  }

  if (
    effects.fireRateMult !== undefined &&
    effects.fireRateMult > 1.01 &&
    changed(effects.fireRateMult, prevEffects?.fireRateMult ?? 1)
  ) {
    const pct = Math.round((effects.fireRateMult - 1) * 100);
    tags.push(`+${pct}% ROF`);
    descs.push(`+${pct}% attack speed`);
  }

  if (
    effects.rangeMult !== undefined &&
    effects.rangeMult > 1.01 &&
    changed(effects.rangeMult, prevEffects?.rangeMult ?? 1)
  ) {
    const pct = Math.round((effects.rangeMult - 1) * 100);
    tags.push(`+${pct}% Range`);
    descs.push(`+${pct}% range`);
  }

  if (
    effects.coneMult !== undefined &&
    effects.coneMult > 1.01 &&
    changed(effects.coneMult, prevEffects?.coneMult ?? 1)
  ) {
    const pct = Math.round((effects.coneMult - 1) * 100);
    tags.push(`+${pct}% Cone`);
    descs.push(`+${pct}% cone width`);
  }

  if (
    effects.splashBonusUnits !== undefined &&
    changed(effects.splashBonusUnits, prevEffects?.splashBonusUnits)
  ) {
    const deltaLabel = formatDeltaTiles(effects.splashBonusUnits);
    tags.push(`${deltaLabel} AoE`);
    descs.push(`${deltaLabel} blast radius`);
  } else if (
    effects.splashMult !== undefined &&
    effects.splashMult > 1.01 &&
    changed(effects.splashMult, prevEffects?.splashMult ?? 1)
  ) {
    const pct = Math.round((effects.splashMult - 1) * 100);
    tags.push(`+${pct}% AoE`);
    descs.push(`+${pct}% blast radius`);
  }

  if (
    effects.bounceRangeMult !== undefined &&
    effects.bounceRangeMult > 1.01 &&
    changed(effects.bounceRangeMult, prevEffects?.bounceRangeMult ?? 1)
  ) {
    const pct = Math.round((effects.bounceRangeMult - 1) * 100);
    tags.push(`+${pct}% Jump Reach`);
    descs.push(`+${pct}% jump reach`);
  }

  if (
    effects.burnDurationMult !== undefined &&
    effects.burnDurationMult > 1.01 &&
    changed(effects.burnDurationMult, prevEffects?.burnDurationMult ?? 1)
  ) {
    const pct = Math.round((effects.burnDurationMult - 1) * 100);
    tags.push(`+${pct}% Burn Dur`);
    descs.push(`+${pct}% burn duration`);
  }

  if (
    effects.acidDurationMult !== undefined &&
    effects.acidDurationMult > 1.01 &&
    changed(effects.acidDurationMult, prevEffects?.acidDurationMult ?? 1)
  ) {
    const pct = Math.round((effects.acidDurationMult - 1) * 100);
    tags.push(`+${pct}% Acid Dur`);
    descs.push(`+${pct}% acid duration`);
  }

  if (effects.ignoresLOS && !prevEffects?.ignoresLOS) {
    tags.push('Arcs Cover');
    descs.push('arcs over cover');
  }

  if (effects.ignoresFrontalShield && !prevEffects?.ignoresFrontalShield) {
    tags.push('Shield Bypass');
    descs.push('bypasses Riot Shields');
  }

  // 7. Radar Support Relay clauses
  if (
    effects.radarDamageBonusPct !== undefined &&
    changed(effects.radarDamageBonusPct, prevEffects?.radarDamageBonusPct)
  ) {
    tags.push(`+${effects.radarDamageBonusPct}% Ally DMG`);
    descs.push(`+${effects.radarDamageBonusPct}% allied damage`);
  }
  if (
    effects.radarPierceBonus !== undefined &&
    changed(effects.radarPierceBonus, prevEffects?.radarPierceBonus)
  ) {
    const pct = Math.round(effects.radarPierceBonus * 100);
    tags.push(`+${pct}% Ally Pierce`);
    descs.push(`+${pct}% allied pierce`);
  }
  if (
    effects.radarPaintTargets !== undefined &&
    (changed(effects.radarPaintTargets, prevEffects?.radarPaintTargets) ||
      changed(effects.radarPaintMarkBonus, prevEffects?.radarPaintMarkBonus))
  ) {
    const pct = Math.round((effects.radarPaintMarkBonus ?? 0.18) * 100);
    tags.push(`Paint ${effects.radarPaintTargets} (+${pct}%)`);
    descs.push(`paints ${effects.radarPaintTargets} foes for +${pct}% DMG`);
  }
  if (
    effects.radarUnburrowRadius !== undefined &&
    changed(effects.radarUnburrowRadius, prevEffects?.radarUnburrowRadius)
  ) {
    const rLabel = formatBlastLabel(effects.radarUnburrowRadius);
    tags.push(`${rLabel} Unburrow`);
    descs.push(`reveals burrowers in ${rLabel}`);
  }
  if (
    effects.radarFireRateExtraPct !== undefined &&
    changed(effects.radarFireRateExtraPct, prevEffects?.radarFireRateExtraPct)
  ) {
    tags.push(`+${effects.radarFireRateExtraPct}% Ally ROF`);
    descs.push(`+${effects.radarFireRateExtraPct}% extra allied ROF`);
  }
  if (
    effects.radarRangeExtraPct !== undefined &&
    changed(effects.radarRangeExtraPct, prevEffects?.radarRangeExtraPct)
  ) {
    tags.push(`+${effects.radarRangeExtraPct}% Aura RNG`);
    descs.push(`+${effects.radarRangeExtraPct}% aura range`);
  }
  if (
    effects.radarBountyBonusPct !== undefined &&
    changed(effects.radarBountyBonusPct, prevEffects?.radarBountyBonusPct)
  ) {
    const cap = effects.radarBountyWaveCap ?? 200;
    tags.push(`+${effects.radarBountyBonusPct}% Cash ($${cap}/w)`);
    descs.push(`+${effects.radarBountyBonusPct}% kill cash (cap $${cap}/wave)`);
  }
  if (
    effects.radarSurgeRofBonusPct !== undefined &&
    changed(effects.radarSurgeRofBonusPct, prevEffects?.radarSurgeRofBonusPct)
  ) {
    const every = effects.radarSurgeEverySec ?? 6;
    tags.push(`+${effects.radarSurgeRofBonusPct}% Surge/${every}s`);
    descs.push(`pulses +${effects.radarSurgeRofBonusPct}% burst ROF every ${every}s`);
  }
  if (
    effects.radarJammerShieldFrac !== undefined &&
    changed(effects.radarJammerShieldFrac, prevEffects?.radarJammerShieldFrac)
  ) {
    const pct = Math.round(effects.radarJammerShieldFrac * 100);
    tags.push(`${pct}% Jammer Resist`);
    descs.push(`blocks ${pct}% of Jammer penalty`);
  }

  return { tagParts: tags, descParts: descs };
}

export function generatePathTierShortTag(
  deliveryMode: TowerDeliveryMode,
  effects: TowerPathTierEffects,
  prevEffects: TowerPathTierEffects | null,
  baseBarrelCount: number
): string {
  const { tagParts } = extractTierEffectClauses(
    deliveryMode,
    effects,
    prevEffects,
    baseBarrelCount
  );
  return tagParts.slice(0, 2).join(' · ') || `${effects.barrelCount} Barrels`;
}

export function generatePathTierDescription(
  deliveryMode: TowerDeliveryMode,
  effects: TowerPathTierEffects,
  prevEffects: TowerPathTierEffects | null,
  baseBarrelCount: number
): string {
  const { descParts } = extractTierEffectClauses(
    deliveryMode,
    effects,
    prevEffects,
    baseBarrelCount
  );
  if (descParts.length === 0) {
    return `Upgrades weapon rig to ${barrelNoun(deliveryMode, effects.barrelCount).toLowerCase()}.`;
  }
  // Select up to 3 clauses while keeping description concise (<= 104 chars) for mobile clarity.
  const chosen: string[] = [];
  for (const part of descParts) {
    if (chosen.length >= 3) break;
    const candidate = formatClauseList([...chosen, part]);
    if (candidate.length <= 104 || chosen.length === 0) {
      chosen.push(part);
    }
  }
  const sentence = formatClauseList(chosen);
  return sentence.length <= 104 ? sentence : `${sentence.slice(0, 101).trimEnd()}...`;
}

function formatClauseList(parts: string[]): string {
  if (parts.length === 0) return '';
  const capFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  if (parts.length === 1) return `${capFirst(parts[0])}.`;
  if (parts.length === 2) return `${capFirst(parts[0])} and ${parts[1]}.`;
  return `${capFirst(parts[0])}, ${parts[1]}, and ${parts[2]}.`;
}

interface RawTierInput {
  name: string;
  effects: TowerPathTierEffects;
}

interface BuildPathInput {
  id: TowerBranchPathId;
  name: string;
  roleTag: string;
  playstyleLine: string;
  deliveryMode: TowerDeliveryMode;
  baseBarrelCount: number;
  costs: [number, number, number, number, number];
  divergenceAxes: {
    delivery: string;
    role: string;
    synergy: string;
    silhouette: string;
  };
  tiers: [RawTierInput, RawTierInput, RawTierInput, RawTierInput, RawTierInput];
}

function buildBranchPath(input: BuildPathInput): TowerBranchPathDef {
  const milestones: [
    TowerPathTierMilestone,
    TowerPathTierMilestone,
    TowerPathTierMilestone,
    TowerPathTierMilestone,
    TowerPathTierMilestone,
  ] = ['core', 'core', 'late_wave', 'endless_apex', 'endless_apex'];

  const built = input.tiers.map((raw, idx): TowerPerkTierDef => {
    const rank = (idx + 1) as TowerPathTierRank;
    const prev = idx > 0 ? input.tiers[idx - 1].effects : null;
    return {
      rank,
      name: raw.name,
      shortTag: generatePathTierShortTag(
        input.deliveryMode,
        raw.effects,
        prev,
        input.baseBarrelCount
      ),
      description: generatePathTierDescription(
        input.deliveryMode,
        raw.effects,
        prev,
        input.baseBarrelCount
      ),
      cost: input.costs[idx],
      milestone: milestones[idx],
      effects: raw.effects,
    };
  }) as [
    TowerPerkTierDef,
    TowerPerkTierDef,
    TowerPerkTierDef,
    TowerPerkTierDef,
    TowerPerkTierDef,
  ];

  return {
    id: input.id,
    name: input.name,
    roleTag: input.roleTag,
    playstyleLine: input.playstyleLine,
    deliveryMode: input.deliveryMode,
    divergenceAxes: input.divergenceAxes,
    tiers: built,
  };
}

/**
 * Single source of truth for drawn AND fired barrel/nozzle/tube/beam/cell count
 * across every turret, path ('none' | 'A' | 'B'), and tier (0..5).
 */
export function getTowerActiveBarrelCount(
  def: TowerDef,
  pathId: TowerActivePathId = 'none',
  pathTier = 0
): number {
  if (def.archetype === 'barricade' || def.archetype === 'radar') return 0;
  const base = def.baseBarrelCount ?? 1;
  if (!def.tracks || pathTier <= 0 || pathId === 'none') return base;
  const branch = def.tracks.paths[pathId];
  const clamped = Math.max(1, Math.min(5, Math.floor(pathTier)));
  return branch.tiers[clamped - 1]?.effects.barrelCount ?? base;
}

export const TOWER_BASE_BARREL_COUNTS: Record<string, number> = {
  vulcan: 2,
  pyro: 1,
  gunboat: 2,
  cryo: 1,
  railgun: 1,
  mortar: 1,
  tesla: 1,
  acid: 1,
  radar: 0,
  flak: 3,
  marksman: 1,
  helios: 1,
  ripper: 1,
  torpedo_barge: 1,
  thumper: 1,
  emp: 1,
  barricade: 0,
};

/**
 * Complete Dual Mutually Exclusive 5-Tier (`T1->T5`) Specialization Paths for all 16 live combat turrets.
 * Every pair diverges radically across all 4 axes: Delivery Mechanic, Combat Role, Synergy Loop, and 2.5D Silhouette.
 */
export const TOWER_DUAL_PATHS: Record<
  string,
  { A: TowerBranchPathDef; B: TowerBranchPathDef }
> = {
  // 1. VULCAN ($60) — Rotary Gatling Hose vs. Piercing Flechette Cannon
  vulcan: {
    A: buildBranchPath({
      id: 'A',
      name: 'Rotary Shredder',
      roleTag: 'BULLET HOSE · SHRED',
      playstyleLine: '6-barrel Gatling hose with pinning slow and armor shred.',
      deliveryMode: 'rotary_volley',
      baseBarrelCount: 2,
      costs: computePathStepCosts(60, 1.0),
      divergenceAxes: {
        delivery: 'Rapid multi-barrel Gatling volley stream + micro-flak splash',
        role: 'Close-to-mid crowd suppression & frontline armor stripper',
        synergy: 'Shreds armor (+20% global ally DMG) and pins runners in killzones',
        silhouette: '3-to-6 rotating Gatling barrels, dual side belt drums & brass shroud',
      },
      tiers: [
        {
          name: 'Tri-Barrel Belt',
          effects: { barrelCount: 3, armorPierceBonus: 0.2, fireRateMult: 1.15 },
        },
        {
          name: 'Pinning Twin-Stream',
          effects: {
            barrelCount: 3,
            shotsPerCycle: 2,
            damageMult: 0.62,
            armorPierceBonus: 0.2,
            fireRateMult: 1.15,
            slowFactor: 0.18,
            slowDuration: 1.3,
          },
        },
        {
          name: 'Depleted-Uranium Hose',
          effects: {
            barrelCount: 4,
            shotsPerCycle: 2,
            damageMult: 0.68,
            armorPierceBonus: 0.35,
            fireRateMult: 1.2,
            slowFactor: 0.22,
            slowDuration: 1.5,
            shredAmount: 0.2,
            shredDuration: 3.0,
          },
        },
        {
          name: '5-Barrel Hurricane',
          effects: {
            barrelCount: 5,
            shotsPerCycle: 3,
            damageMult: 0.56,
            armorPierceBonus: 0.45,
            fireRateMult: 1.28,
            slowFactor: 0.28,
            slowDuration: 1.8,
            shredAmount: 0.28,
            shredDuration: 3.5,
          },
        },
        {
          name: '6-Barrel Vulcan Typhoon',
          effects: {
            barrelCount: 6,
            shotsPerCycle: 4,
            damageMult: 0.54,
            armorPierceBonus: 0.6,
            fireRateMult: 1.35,
            splashBonusUnits: 28,
            slowFactor: 0.32,
            slowDuration: 2.0,
            shredAmount: 0.36,
            shredDuration: 4.0,
          },
        },
      ],
    }),
    B: buildBranchPath({
      id: 'B',
      name: 'Flechette Repeater',
      roleTag: 'LINE PIERCE · BLEED',
      playstyleLine: 'Long-rail twin autocannon firing piercing darts that bleed.',
      deliveryMode: 'piercing_flechette',
      baseBarrelCount: 2,
      costs: computePathStepCosts(60, 1.04),
      divergenceAxes: {
        delivery: 'Deliberate high-velocity straight-line piercing flechette sabots',
        role: 'Corridor line-cleaver & bleeding weakpoint marksman',
        synergy: 'Rending Bleed DoT + Exposed Mark (+16%..+28% ally DMG) & shield bypass',
        silhouette: 'Extended twin rectangular linear gun rails, sabot magazines & laser optic',
      },
      tiers: [
        {
          name: 'Sabot Rifling',
          effects: {
            barrelCount: 2,
            pierceOverride: 2,
            damageMult: 1.35,
            fireRateMult: 0.84,
            rangeMult: 1.22,
          },
        },
        {
          name: 'Serrated Darts',
          effects: {
            barrelCount: 2,
            pierceOverride: 3,
            damageMult: 1.45,
            fireRateMult: 0.84,
            rangeMult: 1.25,
            bleedDps: 24,
            bleedDuration: 3.0,
          },
        },
        {
          name: 'Twin Sabot Volley',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            pierceOverride: 4,
            damageMult: 0.92,
            fireRateMult: 0.86,
            rangeMult: 1.3,
            armorPierceBonus: 0.45,
            bleedDps: 38,
            bleedDuration: 3.2,
            markBonus: 0.16,
            markDuration: 3.2,
          },
        },
        {
          name: 'Tungsten Skewer Array',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            pierceOverride: 6,
            damageMult: 1.15,
            fireRateMult: 0.9,
            rangeMult: 1.36,
            armorPierceBonus: 0.65,
            ignoresFrontalShield: true,
            bleedDps: 62,
            bleedDuration: 3.6,
            markBonus: 0.22,
            markDuration: 3.6,
          },
        },
        {
          name: 'Hyper-Sabot Rail Repeater',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            pierceOverride: 8,
            damageMult: 1.4,
            fireRateMult: 0.95,
            rangeMult: 1.42,
            armorPierceBonus: 1.0,
            ignoresFrontalShield: true,
            bleedDps: 98,
            bleedDuration: 4.0,
            markBonus: 0.28,
            markDuration: 4.0,
            critEveryN: 3,
            critMult: 1.8,
          },
        },
      ],
    }),
  },

  // 2. PYRO ($85) — Napalm Ground-Pool Scorcher vs. Thermobaric Flare Rocket Launcher
  pyro: {
    A: buildBranchPath({
      id: 'A',
      name: 'Napalm Scorcher',
      roleTag: 'NAPALM POOLS · MELT',
      playstyleLine: 'Wide multi-nozzle flame sweep coating lanes in burning tar pools.',
      deliveryMode: 'flame_cone',
      baseBarrelCount: 1,
      costs: computePathStepCosts(85, 1.0),
      divergenceAxes: {
        delivery: 'Wide multi-nozzle continuous cone + persistent burning Napalm ground pools',
        role: 'Choke-point area denial & tar-slow armor melter',
        synergy: 'Napalm pools slow packs, melt 20%..36% armor & erupt on burning kills',
        silhouette: 'Armored bulldozer heat shield, 2-to-3 fan nozzles & 6 red fuel drums',
      },
      tiers: [
        {
          name: 'Twin Fan Nozzles',
          effects: { barrelCount: 2, coneMult: 1.35, burnDurationMult: 1.3 },
        },
        {
          name: 'Sticky Napalm Puddles',
          effects: {
            barrelCount: 2,
            coneMult: 1.35,
            burnDurationMult: 1.4,
            hazardZone: {
              kind: 'napalm',
              radius: 24,
              duration: 3.2,
              dpsFactor: 0.65,
              slowFactor: 0.22,
              spawnEveryNShots: 4,
            },
          },
        },
        {
          name: 'Slag-Melt Tar',
          effects: {
            barrelCount: 2,
            coneMult: 1.45,
            burnDpsMult: 1.35,
            burnDurationMult: 1.5,
            shredAmount: 0.2,
            shredDuration: 3.2,
            hazardZone: {
              kind: 'napalm',
              radius: 27,
              duration: 4.0,
              dpsFactor: 0.85,
              slowFactor: 0.26,
              shredAmount: 0.2,
              spawnEveryNShots: 4,
            },
          },
        },
        {
          name: 'Tri-Nozzle Inferno',
          effects: {
            barrelCount: 3,
            coneMult: 1.6,
            burnDpsMult: 1.6,
            burnDurationMult: 1.65,
            fireResistBypass: 0.4,
            shredAmount: 0.28,
            shredDuration: 3.8,
            hazardZone: {
              kind: 'napalm',
              radius: 30,
              duration: 4.8,
              dpsFactor: 1.05,
              slowFactor: 0.32,
              shredAmount: 0.28,
              spawnEveryNShots: 3,
            },
          },
        },
        {
          name: 'Hellfire Sea',
          effects: {
            barrelCount: 3,
            coneMult: 1.75,
            burnDpsMult: 1.95,
            burnDurationMult: 1.85,
            fireResistBypass: 0.75,
            shredAmount: 0.36,
            shredDuration: 4.5,
            deathBurstRadius: 46,
            deathBurstMult: 1.8,
            deathBurstMaxTargets: 6,
            hazardZone: {
              kind: 'napalm',
              radius: 34,
              duration: 5.5,
              dpsFactor: 1.3,
              slowFactor: 0.38,
              shredAmount: 0.36,
              spawnEveryNShots: 3,
            },
          },
        },
      ],
    }),
    B: buildBranchPath({
      id: 'B',
      name: 'Thermobaric Launcher',
      roleTag: 'FLARE ROCKETS · BLAST',
      playstyleLine: 'Fires long-range flare rockets that detonate active Burn stacks.',
      deliveryMode: 'thermobaric_rocket',
      baseBarrelCount: 1,
      costs: computePathStepCosts(85, 1.03),
      divergenceAxes: {
        delivery: 'Long-range lobbed thermobaric canister rockets with impact shockwaves',
        role: 'Mid-to-long range burst artillery & Burn-stack detonator',
        synergy: 'Detonates Burn from any Pyro/Helios into stunning Flashover shockwaves',
        silhouette: 'Enclosed multi-cell rocket flare pod, top thermal cowl & igniter rails',
      },
      tiers: [
        {
          name: 'Flare Rocket Pod',
          effects: {
            barrelCount: 1,
            rangeMult: 1.55,
            fireRateMult: 0.42,
            damageMult: 3.2,
            splashBonusUnits: 30,
          },
        },
        {
          name: 'Flashover Detonator',
          effects: {
            barrelCount: 1,
            rangeMult: 1.65,
            fireRateMult: 0.44,
            damageMult: 3.5,
            splashBonusUnits: 34,
            condTargetMult: 1.6,
          },
        },
        {
          name: 'Twin Canister Salvo',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            rangeMult: 1.8,
            fireRateMult: 0.45,
            damageMult: 2.35,
            splashBonusUnits: 38,
            condTargetMult: 1.75,
            stunDuration: 0.35,
          },
        },
        {
          name: 'Fuel-Air Breacher',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            rangeMult: 1.95,
            fireRateMult: 0.48,
            damageMult: 2.85,
            splashBonusUnits: 42,
            condTargetMult: 2.15,
            stunDuration: 0.42,
            shredAmount: 0.25,
            shredDuration: 3.5,
            lanePushUnits: 18,
          },
        },
        {
          name: 'Tri-Tube Supernova Pod',
          effects: {
            barrelCount: 3,
            shotsPerCycle: 3,
            rangeMult: 2.1,
            fireRateMult: 0.5,
            damageMult: 2.45,
            splashBonusUnits: 46,
            condTargetMult: 2.6,
            stunDuration: 0.55,
            shredAmount: 0.35,
            shredDuration: 4.2,
            lanePushUnits: 24,
            deathBurstRadius: 44,
            deathBurstMult: 2.2,
            deathBurstMaxTargets: 6,
          },
        },
      ],
    }),
  },

  // 3. GUNBOAT ($95, Water) — Rapid Flak/Chill Corvette vs. Cover-Arcing Siege Destroyer + Mines
  gunboat: {
    A: buildBranchPath({
      id: 'A',
      name: 'Broadside Corvette',
      roleTag: 'RAPID SALVO · CHILL',
      playstyleLine: '6-gun fast corvette drenching shore packs in slowing sea-spray.',
      deliveryMode: 'broadside_salvo',
      baseBarrelCount: 2,
      costs: computePathStepCosts(95, 1.0),
      divergenceAxes: {
        delivery: 'High-volume 3-to-6 barrel rapid naval airburst broadside volleys',
        role: 'Shoreline crowd suppression & chill-slow setup boat',
        synergy: 'Applies Sea-Spray Slow (25%..38%) + Vulnerability feeding Cryo/Ripper combos',
        silhouette: 'Sleek twin-mast corvette with fore-and-aft multi-gun turrets & wave-cutter',
      },
      tiers: [
        {
          name: 'Rapid Autoloaders',
          effects: { barrelCount: 2, armorPierceBonus: 0.2, fireRateMult: 1.2 },
        },
        {
          name: 'Triple Deck Turret',
          effects: {
            barrelCount: 3,
            shotsPerCycle: 3,
            damageMult: 0.52,
            armorPierceBonus: 0.2,
            fireRateMult: 1.22,
            splashBonusUnits: 4,
          },
        },
        {
          name: 'Cryo-Spray Broadside',
          effects: {
            barrelCount: 4,
            shotsPerCycle: 4,
            damageMult: 0.46,
            armorPierceBonus: 0.3,
            fireRateMult: 1.26,
            splashBonusUnits: 8,
            slowFactor: 0.25,
            slowDuration: 2.0,
          },
        },
        {
          name: '5-Gun Flotilla Flagship',
          effects: {
            barrelCount: 5,
            shotsPerCycle: 5,
            damageMult: 0.44,
            armorPierceBonus: 0.4,
            fireRateMult: 1.35,
            splashBonusUnits: 12,
            slowFactor: 0.32,
            slowDuration: 2.4,
            vulnBonus: 0.16,
          },
        },
        {
          name: '6-Gun Typhoon Corvette',
          effects: {
            barrelCount: 6,
            shotsPerCycle: 6,
            damageMult: 0.44,
            armorPierceBonus: 0.55,
            fireRateMult: 1.48,
            splashBonusUnits: 16,
            slowFactor: 0.38,
            slowDuration: 2.8,
            vulnBonus: 0.24,
            periodicNovaEveryN: 4,
            periodicNovaRadius: 48,
            periodicNovaMult: 1.8,
          },
        },
      ],
    }),
    B: buildBranchPath({
      id: 'B',
      name: 'Siege Destroyer',
      roleTag: 'DECK HOWITZER · MINES',
      playstyleLine: 'Arcs heavy armor-cracking shells over cover and plants shore mines.',
      deliveryMode: 'siege_howitzer',
      baseBarrelCount: 2,
      costs: computePathStepCosts(95, 1.04),
      divergenceAxes: {
        delivery: 'Slow cover-ignoring heavy dreadnought howitzer shells + contact Shore Mines',
        role: 'Long-range armor/boss breaker & road mine-layer from water',
        synergy: 'Bypasses tall cover LOS, strips 25%..45% armor & plants stunning lane mines',
        silhouette: 'Broad armored dreadnought casemate, huge long siege cannon(s) & stern mine rack',
      },
      tiers: [
        {
          name: 'Deck Howitzer Refit',
          effects: {
            barrelCount: 1,
            ignoresLOS: true,
            damageMult: 2.4,
            fireRateMult: 0.62,
            rangeMult: 1.25,
            armorPierceBonus: 0.35,
          },
        },
        {
          name: 'Armor-Cracking APHE',
          effects: {
            barrelCount: 1,
            ignoresLOS: true,
            damageMult: 2.7,
            fireRateMult: 0.64,
            rangeMult: 1.3,
            armorPierceBonus: 0.45,
            splashBonusUnits: 10,
            shredAmount: 0.25,
            shredDuration: 3.5,
            heavyBossMult: 1.3,
          },
        },
        {
          name: 'Shoreline Mine-Layer',
          effects: {
            barrelCount: 1,
            ignoresLOS: true,
            damageMult: 3.0,
            fireRateMult: 0.66,
            rangeMult: 1.36,
            armorPierceBonus: 0.55,
            splashBonusUnits: 14,
            shredAmount: 0.3,
            shredDuration: 3.8,
            heavyBossMult: 1.35,
            hazardZone: {
              kind: 'shore_mine',
              radius: 20,
              duration: 6.0,
              dpsFactor: 1.5,
              detonateOnContact: true,
              spawnEveryNShots: 2,
            },
          },
        },
        {
          name: 'Twin Dreadnought Turret',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            ignoresLOS: true,
            damageMult: 2.05,
            fireRateMult: 0.68,
            rangeMult: 1.45,
            armorPierceBonus: 0.7,
            splashBonusUnits: 18,
            shredAmount: 0.36,
            shredDuration: 4.2,
            heavyBossMult: 1.42,
            stunDuration: 0.45,
            hazardZone: {
              kind: 'shore_mine',
              radius: 23,
              duration: 6.5,
              dpsFactor: 1.75,
              detonateOnContact: true,
              spawnEveryNShots: 2,
            },
          },
        },
        {
          name: 'Leviathan Rail-Dreadnought',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            ignoresLOS: true,
            damageMult: 2.65,
            fireRateMult: 0.72,
            rangeMult: 1.55,
            armorPierceBonus: 1.0,
            splashBonusUnits: 22,
            shredAmount: 0.45,
            shredDuration: 4.8,
            heavyBossMult: 1.55,
            stunDuration: 0.7,
            hazardZone: {
              kind: 'shore_mine',
              radius: 26,
              duration: 7.0,
              dpsFactor: 2.1,
              detonateOnContact: true,
              spawnEveryNShots: 1,
            },
          },
        },
      ],
    }),
  },

  // 4. CRYO ($80) — Aimed Piercing Brittle Ice-Lancer vs. 360° Blizzard Zone & Gale Pushback
  cryo: {
    A: buildBranchPath({
      id: 'A',
      name: 'Brittle Lancer',
      roleTag: 'ICE LANCES · SHATTER',
      playstyleLine: 'Aimed crystal turret firing piercing ice lances that shatter foes.',
      deliveryMode: 'ice_lance',
      baseBarrelCount: 1,
      costs: computePathStepCosts(80, 1.02),
      divergenceAxes: {
        delivery: 'Aimed long-range directional piercing Ice-Lance projectiles',
        role: 'Corridor freeze-sniper & Brittle Shatter damage amplifier',
        synergy: `Brittle Mark (+20%..+42% ally DMG), freeze stun & ${formatBlastLabel(48)} icy death shatters`,
        silhouette: 'Rotating crystal-rail lance head, twin cryo tanks & prism emitter barrels',
      },
      tiers: [
        {
          name: 'Cryo-Lance Emitter',
          effects: {
            barrelCount: 1,
            rangeMult: 1.45,
            pierceOverride: 3,
            damageMult: 1.9,
          },
        },
        {
          name: 'Brittle Crystallization',
          effects: {
            barrelCount: 1,
            rangeMult: 1.55,
            pierceOverride: 4,
            damageMult: 2.1,
            markBonus: 0.2,
            markDuration: 3.2,
          },
        },
        {
          name: 'Snap-Freeze Twin Lances',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            rangeMult: 1.65,
            pierceOverride: 5,
            damageMult: 1.55,
            markBonus: 0.26,
            markDuration: 3.5,
            stunDuration: 0.45,
            deathBurstRadius: 36,
            deathBurstMult: 1.5,
            deathBurstMaxTargets: 5,
          },
        },
        {
          name: 'Sub-Zero Impale',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            rangeMult: 1.75,
            pierceOverride: 7,
            damageMult: 1.95,
            markBonus: 0.32,
            markDuration: 4.0,
            stunDuration: 0.55,
            shredAmount: 0.25,
            shredDuration: 3.8,
            deathBurstRadius: 42,
            deathBurstMult: 1.85,
            deathBurstMaxTargets: 6,
          },
        },
        {
          name: 'Tri-Crystal Absolute Zero',
          effects: {
            barrelCount: 3,
            shotsPerCycle: 3,
            rangeMult: 1.85,
            pierceOverride: 9,
            damageMult: 1.8,
            markBonus: 0.42,
            markDuration: 4.5,
            stunDuration: 0.7,
            shredAmount: 0.35,
            shredDuration: 4.5,
            condTargetMult: 2.0,
            deathBurstRadius: 48,
            deathBurstMult: 2.2,
            deathBurstMaxTargets: 8,
          },
        },
      ],
    }),
    B: buildBranchPath({
      id: 'B',
      name: 'Blizzard Spire',
      roleTag: 'FROST ZONE · PUSHBACK',
      playstyleLine: '360° blizzard generator laying frost fields and gale pushback gusts.',
      deliveryMode: 'blizzard_pulse',
      baseBarrelCount: 1,
      costs: computePathStepCosts(80, 1.0),
      divergenceAxes: {
        delivery: '360° radial cryogenic storm + persistent Frost Fields & Gale pushback',
        role: 'Junction crowd-staller & lane-pushback anchor',
        synergy: `Pushes non-bosses ${formatDistanceRangeTiles(22, 38)} backward into allied AoE & strips 15%..35% armor`,
        silhouette: 'Tall 12-blade counter-rotating cryo turbine spire & floating frost halo',
      },
      tiers: [
        {
          name: 'Expanded Permafrost',
          effects: {
            barrelCount: 1,
            rangeMult: 1.2,
            slowDurationMult: 1.4,
            shredAmount: 0.15,
            shredDuration: 3.0,
          },
        },
        {
          name: 'Lingering Whiteout Zone',
          effects: {
            barrelCount: 1,
            rangeMult: 1.24,
            slowDurationMult: 1.5,
            shredAmount: 0.18,
            shredDuration: 3.2,
            hazardZone: {
              kind: 'blizzard',
              radius: 30,
              duration: 3.5,
              dpsFactor: 0.55,
              slowFactor: 0.55,
              spawnEveryNShots: 2,
            },
          },
        },
        {
          name: 'Arctic Gale Pushback',
          effects: {
            barrelCount: 1,
            rangeMult: 1.3,
            slowDurationMult: 1.65,
            shredAmount: 0.24,
            shredDuration: 3.6,
            lanePushUnits: 22,
            hazardZone: {
              kind: 'blizzard',
              radius: 34,
              duration: 4.0,
              dpsFactor: 0.7,
              slowFactor: 0.62,
              spawnEveryNShots: 2,
            },
          },
        },
        {
          name: 'Polar Vortex Spire',
          effects: {
            barrelCount: 1,
            rangeMult: 1.38,
            slowDurationMult: 1.8,
            shredAmount: 0.3,
            shredDuration: 4.2,
            lanePushUnits: 30,
            stunDuration: 0.35,
            hazardZone: {
              kind: 'blizzard',
              radius: 38,
              duration: 4.6,
              dpsFactor: 0.9,
              slowFactor: 0.7,
              shredAmount: 0.25,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Glacial Cataclysm',
          effects: {
            barrelCount: 1,
            rangeMult: 1.48,
            slowDurationMult: 2.0,
            shredAmount: 0.36,
            shredDuration: 5.0,
            lanePushUnits: 38,
            stunDuration: 0.55,
            hazardZone: {
              kind: 'blizzard',
              radius: 44,
              duration: 5.4,
              dpsFactor: 1.2,
              slowFactor: 0.78,
              shredAmount: 0.36,
              spawnEveryNShots: 1,
            },
          },
        },
      ],
    }),
  },

  // 5. RAILGUN ($125) — 20-Pierce Ion-Wake Hyper-Lance vs. Gravity-Implosion Singularity Cannon
  railgun: {
    A: buildBranchPath({
      id: 'A',
      name: 'Hypervelocity Lance',
      roleTag: 'COLUMN PIERCE · WAKE',
      playstyleLine: 'Cleaves 20-enemy columns, ignores 100% armor, and leaves an Ion Wake.',
      deliveryMode: 'hyper_rail',
      baseBarrelCount: 1,
      costs: computePathStepCosts(125, 1.0),
      divergenceAxes: {
        delivery: 'Hitscan multi-column rail beam + twin echo pulse & lingering Ion Wake line',
        role: 'Straight-road column eraser & deep 65% armor-shred cutter',
        synergy: 'Ion Wake burns/slows along the entire lane while 65% Shred amps all allies',
        silhouette: 'Ultra-long twin accelerator rails, 6 gold sequential coil ribs & dorsal fins',
      },
      tiers: [
        {
          name: 'Extended Accelerator',
          effects: { barrelCount: 1, rangeMult: 1.2, coneMult: 1.25, pierceBonus: 2 },
        },
        {
          name: 'Ionized Plasma Wake',
          effects: {
            barrelCount: 1,
            rangeMult: 1.24,
            coneMult: 1.25,
            pierceBonus: 3,
            hazardZone: {
              kind: 'ion_wake',
              radius: 22,
              duration: 2.8,
              dpsFactor: 0.35,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: '100% Armor Cleave',
          effects: {
            barrelCount: 1,
            rangeMult: 1.28,
            coneMult: 1.3,
            pierceBonus: 5,
            armorPierceBonus: 1.0,
            shredAmount: 0.6,
            hazardZone: {
              kind: 'ion_wake',
              radius: 25,
              duration: 3.2,
              dpsFactor: 0.45,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Twin-Pulse Overcharge',
          effects: {
            barrelCount: 1,
            rangeMult: 1.34,
            coneMult: 1.35,
            pierceBonus: 8,
            armorPierceBonus: 1.0,
            shredAmount: 0.64,
            echoBeamMult: 0.55,
            hazardZone: {
              kind: 'ion_wake',
              radius: 28,
              duration: 3.6,
              dpsFactor: 0.55,
              slowFactor: 0.22,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Orbital Rail Lance',
          effects: {
            barrelCount: 1,
            rangeMult: 1.4,
            coneMult: 1.4,
            pierceBonus: 14,
            armorPierceBonus: 1.0,
            shredAmount: 0.7,
            echoBeamMult: 0.85,
            hazardZone: {
              kind: 'ion_wake',
              radius: 32,
              duration: 4.2,
              dpsFactor: 0.7,
              slowFactor: 0.32,
              spawnEveryNShots: 1,
            },
          },
        },
      ],
    }),
    B: buildBranchPath({
      id: 'B',
      name: 'Singularity Cannon',
      roleTag: 'GRAVITY PULL · BOSS',
      playstyleLine: 'Heavy singularity slug detonates on elites and pulls packs inward.',
      deliveryMode: 'singularity_cannon',
      baseBarrelCount: 1,
      costs: computePathStepCosts(125, 1.04),
      divergenceAxes: {
        delivery: 'Single-impact overcharged gravity slug triggering AoE implosion & Gravity Well',
        role: 'Boss/Shield executioner & magnetic clump-maker for splash turrets',
        synergy: `Pulls enemies ${formatDistanceRangeTiles(20, 36)} inward along lane, crushes Bio-Shields (4x) & stuns`,
        silhouette: 'Wide-shouldered quad-capacitor Gauss breech & stubby heavy singularity bore',
      },
      tiers: [
        {
          name: 'Heavy Gauss Breech',
          effects: {
            barrelCount: 1,
            pierceOverride: 1,
            damageMult: 1.4,
            fireRateMult: 0.86,
            heavyBossMult: 1.35,
          },
        },
        {
          name: 'Magnetic Implosion Slug',
          effects: {
            barrelCount: 1,
            pierceOverride: 1,
            damageMult: 1.5,
            fireRateMult: 0.86,
            heavyBossMult: 1.35,
            splashBonusUnits: 36,
            lanePullRadius: 46,
            lanePullUnits: 20,
          },
        },
        {
          name: 'Shield-Cracker Core',
          effects: {
            barrelCount: 1,
            pierceOverride: 1,
            damageMult: 1.65,
            fireRateMult: 0.88,
            heavyBossMult: 1.45,
            splashBonusUnits: 42,
            lanePullRadius: 52,
            lanePullUnits: 26,
            bioShieldMult: 3.0,
            stunDuration: 0.65,
          },
        },
        {
          name: 'Event Horizon Charge',
          effects: {
            barrelCount: 1,
            pierceOverride: 1,
            damageMult: 1.95,
            fireRateMult: 0.9,
            heavyBossMult: 1.6,
            splashBonusUnits: 48,
            lanePullRadius: 58,
            lanePullUnits: 32,
            bioShieldMult: 3.5,
            stunDuration: 0.8,
            hazardZone: {
              kind: 'gravity_well',
              radius: 34,
              duration: 3.0,
              dpsFactor: 0.35,
              slowFactor: 0.35,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Singularity Annihilator',
          effects: {
            barrelCount: 1,
            pierceOverride: 1,
            damageMult: 2.45,
            fireRateMult: 0.92,
            heavyBossMult: 1.8,
            armorPierceBonus: 1.0,
            splashBonusUnits: 54,
            lanePullRadius: 64,
            lanePullUnits: 38,
            bioShieldMult: 4.2,
            stunDuration: 1.05,
            hazardZone: {
              kind: 'gravity_well',
              radius: 40,
              duration: 4.0,
              dpsFactor: 0.5,
              slowFactor: 0.45,
              vulnBonus: 0.25,
              spawnEveryNShots: 1,
            },
          },
        },
      ],
    }),
  },

  // 6. MORTAR ($115) — Pinpoint Thermite Bunker-Buster vs. 6-Cell Cluster MLRS Carpet Battery
  mortar: {
    A: buildBranchPath({
      id: 'A',
      name: 'Bunker-Buster Howitzer',
      roleTag: 'PINPOINT · SLAG',
      playstyleLine: 'Laser-guided 0-scatter siege cannon leaving armor-melting slag craters.',
      deliveryMode: 'pinpoint_howitzer',
      baseBarrelCount: 1,
      costs: computePathStepCosts(115, 1.0),
      divergenceAxes: {
        delivery: 'Single massive GPS-guided 0-scatter siege shell + molten slag crater',
        role: 'Global pinpoint heavy/boss stunner & armor-slag breaker',
        synergy: '1.45s heavy stun holds bosses inside 45%-shred Molten Thermite Craters',
        silhouette: 'Hydraulic outrigger spades, long fluted single howitzer & red laser pod',
      },
      tiers: [
        {
          name: 'Laser Rangefinder',
          effects: {
            barrelCount: 1,
            scatterMult: 0.55,
            damageMult: 1.3,
            stunDuration: 0.75,
          },
        },
        {
          name: 'Thermite Slag Crater',
          effects: {
            barrelCount: 1,
            scatterMult: 0.25,
            damageMult: 1.4,
            stunDuration: 0.85,
            hazardZone: {
              kind: 'molten_slag',
              radius: 28,
              duration: 3.5,
              dpsFactor: 0.45,
              shredAmount: 0.22,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'GPS Pinpoint Siege',
          effects: {
            barrelCount: 1,
            scatterMult: 0,
            damageMult: 1.65,
            stunDuration: 1.05,
            heavyBossMult: 1.3,
            hazardZone: {
              kind: 'molten_slag',
              radius: 32,
              duration: 4.0,
              dpsFactor: 0.55,
              shredAmount: 0.28,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Seismic Bunker-Buster',
          effects: {
            barrelCount: 1,
            scatterMult: 0,
            damageMult: 2.15,
            stunDuration: 1.25,
            bossStunMult: 0.45,
            heavyBossMult: 1.42,
            hazardZone: {
              kind: 'molten_slag',
              radius: 36,
              duration: 4.6,
              dpsFactor: 0.7,
              shredAmount: 0.36,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Earthshaker Doomsday Gun',
          effects: {
            barrelCount: 1,
            scatterMult: 0,
            damageMult: 2.85,
            stunDuration: 1.45,
            bossStunMult: 0.55,
            heavyBossMult: 1.55,
            aftershockCount: 1,
            aftershockDamageMult: 0.6,
            hazardZone: {
              kind: 'molten_slag',
              radius: 42,
              duration: 5.2,
              dpsFactor: 0.9,
              shredAmount: 0.45,
              spawnEveryNShots: 1,
            },
          },
        },
      ],
    }),
    B: buildBranchPath({
      id: 'B',
      name: 'Cluster Carpet Battery',
      roleTag: '6-ROCKET MLRS · MINES',
      playstyleLine: 'Multi-tube rocket pod blanketing zones in cluster bombs and mines.',
      deliveryMode: 'cluster_mlrs',
      baseBarrelCount: 1,
      costs: computePathStepCosts(115, 1.03),
      divergenceAxes: {
        delivery: '2-to-6 tube staggered MLRS cluster rocket barrage + Shrapnel Minefields',
        role: 'Wide-intersection saturation carpet bomber & persistent minefield layer',
        synergy: 'Blankets crossroads in slowing, armor-chipping shrapnel mine craters',
        silhouette: 'Armored rectangular 6-cell MLRS rocket pod box on swivel turntable',
      },
      tiers: [
        {
          name: 'Twin Mortar Pod',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            damageMult: 0.68,
            splashMult: 0.62,
          },
        },
        {
          name: 'Tri-Tube Cluster Barrage',
          effects: {
            barrelCount: 3,
            shotsPerCycle: 3,
            damageMult: 0.56,
            splashMult: 0.65,
          },
        },
        {
          name: 'Bomblet Minefield',
          effects: {
            barrelCount: 4,
            shotsPerCycle: 4,
            damageMult: 0.52,
            splashMult: 0.68,
            hazardZone: {
              kind: 'shrapnel_mine',
              radius: 24,
              duration: 3.6,
              dpsFactor: 0.45,
              slowFactor: 0.25,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: '5-Cell Saturation MLRS',
          effects: {
            barrelCount: 5,
            shotsPerCycle: 5,
            damageMult: 0.5,
            splashMult: 0.72,
            hazardZone: {
              kind: 'shrapnel_mine',
              radius: 28,
              duration: 4.2,
              dpsFactor: 0.6,
              slowFactor: 0.3,
              shredAmount: 0.2,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: '6-Cell Carpet Apocalypse',
          effects: {
            barrelCount: 6,
            shotsPerCycle: 6,
            damageMult: 0.5,
            splashMult: 0.75,
            hazardZone: {
              kind: 'shrapnel_mine',
              radius: 32,
              duration: 5.0,
              dpsFactor: 0.8,
              slowFactor: 0.35,
              shredAmount: 0.3,
              spawnEveryNShots: 1,
            },
          },
        },
      ],
    }),
  },

  // 7. TESLA ($110) — 3-Fork Storm Chain Spire vs. Drifting Ball-Lightning Orb Pylon
  tesla: {
    A: buildBranchPath({
      id: 'A',
      name: 'Storm Chain Spire',
      roleTag: 'FORKED ARCS · STUN',
      playstyleLine: 'Fires 3 zero-falloff forked lightning chains with arc stuns.',
      deliveryMode: 'storm_chain',
      baseBarrelCount: 1,
      costs: computePathStepCosts(110, 1.0),
      divergenceAxes: {
        delivery: 'Instantaneous 1-to-3 forked hitscan chain lightning + Overload Novas',
        role: 'Multi-pack instant arc sweeper & micro-stun interrupter',
        synergy: 'Deals +35% Conductive DMG vs slowed/marked foes with zero hop falloff',
        silhouette: 'Tall multi-crown copper/cobalt Tesla tower with 6 glowing capacitor nodes',
      },
      tiers: [
        {
          name: 'High-Tension Conductors',
          effects: {
            barrelCount: 1,
            bounceRangeMult: 1.3,
            armorPierceBonus: 0.18,
            chainBonus: 1,
          },
        },
        {
          name: 'Superconductor Arc',
          effects: {
            barrelCount: 1,
            bounceRangeMult: 1.3,
            armorPierceBonus: 0.18,
            chainBonus: 1,
            bounceRetention: 1.0,
            stunDuration: 0.25,
          },
        },
        {
          name: 'Forked Twin Lightning',
          effects: {
            barrelCount: 2,
            forkCount: 2,
            bounceRangeMult: 1.35,
            armorPierceBonus: 0.25,
            chainBonus: 2,
            bounceRetention: 1.0,
            stunDuration: 0.28,
          },
        },
        {
          name: 'Conductive Storm',
          effects: {
            barrelCount: 2,
            forkCount: 2,
            bounceRangeMult: 1.45,
            armorPierceBonus: 0.35,
            chainBonus: 3,
            bounceRetention: 1.0,
            stunDuration: 0.34,
            condTargetMult: 1.35,
          },
        },
        {
          name: 'Tri-Fork Tempest Spire',
          effects: {
            barrelCount: 3,
            forkCount: 3,
            bounceRangeMult: 1.55,
            armorPierceBonus: 0.5,
            chainBonus: 4,
            bounceRetention: 1.0,
            stunDuration: 0.42,
            condTargetMult: 1.45,
            periodicNovaEveryN: 3,
            periodicNovaRadius: 46,
            periodicNovaMult: 1.8,
          },
        },
      ],
    }),
    B: buildBranchPath({
      id: 'B',
      name: 'Ball-Lightning Pylon',
      roleTag: 'PLASMA ORBS · STATIC',
      playstyleLine: 'Launches piercing plasma orbs down lanes that burst into static fields.',
      deliveryMode: 'ball_lightning',
      baseBarrelCount: 1,
      costs: computePathStepCosts(110, 1.03),
      divergenceAxes: {
        delivery: 'Slow-drifting piercing Ball-Lightning orbs + lingering Static Hazard Zones',
        role: 'Corridor plasma cleaver, shield stripper & static zone controller',
        synergy: 'Applies +16%..+28% Electro-Vulnerability, 3x Shield DMG & ability silence',
        silhouette: 'Squat magnetic torus ring accelerator, twin launch rails & glowing orb core',
      },
      tiers: [
        {
          name: 'Plasma Orb Projector',
          effects: {
            barrelCount: 1,
            pierceOverride: 5,
            damageMult: 1.6,
            bioShieldMult: 2.0,
          },
        },
        {
          name: 'Static Discharge Field',
          effects: {
            barrelCount: 1,
            pierceOverride: 6,
            damageMult: 1.7,
            bioShieldMult: 2.2,
            hazardZone: {
              kind: 'static_field',
              radius: 26,
              duration: 3.0,
              dpsFactor: 0.55,
              slowFactor: 0.25,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Twin-Rail Orb Salvo',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            pierceOverride: 7,
            damageMult: 1.25,
            bioShieldMult: 2.5,
            vulnBonus: 0.16,
            hazardZone: {
              kind: 'static_field',
              radius: 30,
              duration: 3.5,
              dpsFactor: 0.7,
              slowFactor: 0.3,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Magnetized Singularity Orbs',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            pierceOverride: 10,
            damageMult: 1.55,
            bioShieldMult: 2.8,
            vulnBonus: 0.22,
            shredAmount: 0.25,
            shredDuration: 3.5,
            silenceDuration: 3.0,
            hazardZone: {
              kind: 'static_field',
              radius: 34,
              duration: 4.2,
              dpsFactor: 0.9,
              slowFactor: 0.35,
              silence: true,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Tri-Orb Maelstrom Pylon',
          effects: {
            barrelCount: 3,
            shotsPerCycle: 3,
            pierceOverride: 14,
            damageMult: 1.45,
            bioShieldMult: 3.2,
            vulnBonus: 0.28,
            shredAmount: 0.35,
            shredDuration: 4.2,
            silenceDuration: 4.0,
            stunDuration: 0.45,
            hazardZone: {
              kind: 'static_field',
              radius: 40,
              duration: 5.0,
              dpsFactor: 1.15,
              slowFactor: 0.42,
              silence: true,
              spawnEveryNShots: 1,
            },
          },
        },
      ],
    }),
  },

  // 8. ACID ($105) — Virulent Blight Death-Rupture Launcher vs. Caustic Mist Cloud Sprayer
  acid: {
    A: buildBranchPath({
      id: 'A',
      name: 'Blight Contagion',
      roleTag: 'DEATH RUPTURE · PLAGUE',
      playstyleLine: 'Bio-vials block healing and make infected enemies explode on death.',
      deliveryMode: 'blight_vial',
      baseBarrelCount: 1,
      costs: computePathStepCosts(105, 1.0),
      divergenceAxes: {
        delivery: 'Long-range bio-vial mortar pods triggering depth-capped chain death ruptures',
        role: 'Swarm chain-reaction plague bomber & anti-medic healer blocker',
        synergy: 'Blocks Field Medic heals, amps ally DMG (+15%..+25%) & explodes on ally kills',
        silhouette: 'Revolving glowing glass bio-vial drum, elevated plague mortar tubes & vents',
      },
      tiers: [
        {
          name: 'Concentrated Pathogen',
          effects: {
            barrelCount: 1,
            rangeMult: 1.25,
            acidDpsMult: 1.35,
            blocksEnemyHealing: true,
          },
        },
        {
          name: 'Volatile Vulnerability',
          effects: {
            barrelCount: 1,
            rangeMult: 1.25,
            acidDpsMult: 1.45,
            blocksEnemyHealing: true,
            vulnBonus: 0.15,
          },
        },
        {
          name: 'Twin-Vial Death Rupture',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            damageMult: 0.72,
            rangeMult: 1.35,
            acidDpsMult: 1.6,
            blocksEnemyHealing: true,
            vulnBonus: 0.18,
            deathBurstRadius: 36,
            deathBurstMult: 1.5,
            deathBurstMaxTargets: 5,
            deathBurstMaxDepth: 1,
          },
        },
        {
          name: 'Necrotic Catalyst',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            damageMult: 0.88,
            rangeMult: 1.48,
            acidDpsMult: 1.95,
            blocksEnemyHealing: true,
            vulnBonus: 0.22,
            executeHpThreshold: 0.45,
            executeMult: 1.5,
            deathBurstRadius: 42,
            deathBurstMult: 1.9,
            deathBurstMaxTargets: 7,
            deathBurstMaxDepth: 2,
          },
        },
        {
          name: 'Tri-Vial Plaguebringer',
          effects: {
            barrelCount: 3,
            shotsPerCycle: 3,
            damageMult: 0.82,
            rangeMult: 1.62,
            acidDpsMult: 2.4,
            blocksEnemyHealing: true,
            vulnBonus: 0.28,
            executeHpThreshold: 0.5,
            executeMult: 1.75,
            deathBurstRadius: 48,
            deathBurstMult: 2.5,
            deathBurstMaxTargets: 9,
            deathBurstMaxDepth: 2,
            hazardZone: {
              kind: 'blight_pool',
              radius: 32,
              duration: 4.0,
              dpsFactor: 0.85,
              vulnBonus: 0.25,
              spawnEveryNShots: 2,
            },
          },
        },
      ],
    }),
    B: buildBranchPath({
      id: 'B',
      name: 'Caustic Mist Sprayer',
      roleTag: 'ACID CLOUDS · DISSOLVE',
      playstyleLine: 'Coats choke lanes in lingering acid mist that dissolves all armor.',
      deliveryMode: 'caustic_sprayer',
      baseBarrelCount: 1,
      costs: computePathStepCosts(105, 1.02),
      divergenceAxes: {
        delivery: 'Multi-nozzle chemical atomizer blanketing roads in uncapped Caustic Clouds',
        role: 'Total armor/ERA/Riot-Shield dissolver & persistent choke debuffer',
        synergy: 'Uncapped mist strips up to 65% armor, disables ERA & pierces Riot Shields',
        silhouette: 'Triple green pressurized hazard vats, industrial fume hood & wide atomizers',
      },
      tiers: [
        {
          name: 'Atomizer Nozzles',
          effects: {
            barrelCount: 1,
            rangeMult: 1.2,
            acidDurationMult: 1.3,
            acidSplashCap: 8,
          },
        },
        {
          name: 'Lingering Caustic Cloud',
          effects: {
            barrelCount: 1,
            rangeMult: 1.22,
            acidDurationMult: 1.35,
            acidSplashCap: 10,
            hazardZone: {
              kind: 'caustic_mist',
              radius: 28,
              duration: 3.5,
              dpsFactor: 0.6,
              shredAmount: 0.28,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Twin-Nozzle Dissolver',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            damageMult: 0.72,
            rangeMult: 1.26,
            acidDurationMult: 1.45,
            acidSplashCap: 12,
            shredAmount: 0.45,
            vulnBonus: 0.16,
            hazardZone: {
              kind: 'caustic_mist',
              radius: 32,
              duration: 4.2,
              dpsFactor: 0.75,
              shredAmount: 0.45,
              vulnBonus: 0.16,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Hydrofluoric Melt',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            damageMult: 0.88,
            rangeMult: 1.32,
            acidDurationMult: 1.6,
            acidSplashCap: 14,
            shredAmount: 0.55,
            vulnBonus: 0.22,
            ignoresFrontalShield: true,
            hazardZone: {
              kind: 'caustic_mist',
              radius: 36,
              duration: 5.0,
              dpsFactor: 0.95,
              shredAmount: 0.55,
              vulnBonus: 0.22,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Tri-Vent Dissolve Chamber',
          effects: {
            barrelCount: 3,
            shotsPerCycle: 3,
            damageMult: 0.8,
            rangeMult: 1.4,
            acidDurationMult: 1.8,
            acidSplashCap: 18,
            armorPierceBonus: 1.0,
            shredAmount: 0.68,
            vulnBonus: 0.3,
            ignoresFrontalShield: true,
            hazardZone: {
              kind: 'caustic_mist',
              radius: 42,
              duration: 6.0,
              dpsFactor: 1.2,
              shredAmount: 0.68,
              vulnBonus: 0.3,
              spawnEveryNShots: 1,
            },
          },
        },
      ],
    }),
  },

  // 9. RADAR ($120, Support) — Active Laser Target-Painter Uplink vs. ROF Overclock & Salvage Relay
  radar: {
    A: buildBranchPath({
      id: 'A',
      name: 'Targeting Uplink',
      roleTag: 'TARGET PAINTER · PIERCE',
      playstyleLine: 'Paints enemies for +40% ally damage, reveals burrowers, and boosts pierce.',
      deliveryMode: 'targeting_uplink',
      baseBarrelCount: 0,
      costs: computePathStepCosts(120, 1.0),
      divergenceAxes: {
        delivery: 'Active enemy-scanning laser designator + offensive damage/pierce aura',
        role: 'Priority weakpoint painter, stealth unburrower & armor-pierce coordinator',
        synergy: 'Paints 3..16 priority enemies for +18%..+40% stacked mark DMG & unburrows',
        silhouette: 'Twin cross-sweeping parabolic dishes, red laser optics pod & holo uplink ring',
      },
      tiers: [
        {
          name: 'Fire-Control Uplink',
          effects: {
            barrelCount: 0,
            radarDamageBonusPct: 12,
            radarPierceBonus: 0.1,
          },
        },
        {
          name: 'Laser Target Painter',
          effects: {
            barrelCount: 0,
            radarDamageBonusPct: 14,
            radarPierceBonus: 0.15,
            radarPaintTargets: 3,
            radarPaintMarkBonus: 0.18,
          },
        },
        {
          name: 'Multi-Lock Telemetry',
          effects: {
            barrelCount: 0,
            radarDamageBonusPct: 22,
            radarPierceBonus: 0.2,
            radarPaintTargets: 6,
            radarPaintMarkBonus: 0.25,
            radarUnburrowRadius: 150,
          },
        },
        {
          name: 'Satellite Kill-Link',
          effects: {
            barrelCount: 0,
            radarDamageBonusPct: 30,
            radarPierceBonus: 0.28,
            radarRangeExtraPct: 15,
            radarPaintTargets: 10,
            radarPaintMarkBonus: 0.32,
            radarUnburrowRadius: 200,
          },
        },
        {
          name: 'Orbital Command Nexus',
          effects: {
            barrelCount: 0,
            radarDamageBonusPct: 40,
            radarPierceBonus: 0.35,
            radarRangeExtraPct: 25,
            radarPaintTargets: 16,
            radarPaintMarkBonus: 0.4,
            radarUnburrowRadius: 260,
            radarJammerShieldFrac: 0.5,
          },
        },
      ],
    }),
    B: buildBranchPath({
      id: 'B',
      name: 'Overclock & Salvage',
      roleTag: 'ROF SURGE · KILL BOUNTY',
      playstyleLine: 'Supercharges attack speed in periodic surges and harvests bonus kill cash.',
      deliveryMode: 'overclock_relay',
      baseBarrelCount: 0,
      costs: computePathStepCosts(120, 1.03),
      divergenceAxes: {
        delivery: 'Rhythmic high-frequency power-surge pulses + bounded kill-bounty scanner',
        role: 'Attack-speed supercharger, Signal-Jammer blocker & mid/late salvage engine',
        synergy: 'Periodic +25%..+38% ROF surges + Jammer immunity + capped wave kill cash',
        silhouette: 'Vertical hex induction mast, 4 spinning copper power rings & teal surge coils',
      },
      tiers: [
        {
          name: 'Capacitor Bus',
          effects: {
            barrelCount: 0,
            radarFireRateExtraPct: 12,
            radarRangeExtraPct: 12,
          },
        },
        {
          name: 'Salvage Scanner',
          effects: {
            barrelCount: 0,
            radarFireRateExtraPct: 15,
            radarRangeExtraPct: 15,
            radarBountyBonusPct: 10,
            radarBountyWaveCap: 180,
          },
        },
        {
          name: 'Overclock Surge',
          effects: {
            barrelCount: 0,
            radarFireRateExtraPct: 22,
            radarRangeExtraPct: 18,
            radarBountyBonusPct: 12,
            radarBountyWaveCap: 240,
            radarSurgeEverySec: 6,
            radarSurgeDuration: 2.2,
            radarSurgeRofBonusPct: 25,
          },
        },
        {
          name: 'Jammer-Proof Grid',
          effects: {
            barrelCount: 0,
            radarFireRateExtraPct: 32,
            radarRangeExtraPct: 22,
            radarBountyBonusPct: 16,
            radarBountyWaveCap: 360,
            radarSurgeEverySec: 5.5,
            radarSurgeDuration: 2.6,
            radarSurgeRofBonusPct: 30,
            radarJammerShieldFrac: 0.75,
          },
        },
        {
          name: 'Hyper-Cycle Reactor',
          effects: {
            barrelCount: 0,
            radarFireRateExtraPct: 45,
            radarRangeExtraPct: 30,
            radarBountyBonusPct: 22,
            radarBountyWaveCap: 600,
            radarSurgeEverySec: 5,
            radarSurgeDuration: 3.0,
            radarSurgeRofBonusPct: 38,
            radarJammerShieldFrac: 1.0,
          },
        },
      ],
    }),
  },

  // 10. FLAK ($135) — Boss-Execution Rotary GAU vs. 6-Barrel Swarmer-Knockback Flak Wall
  flak: {
    A: buildBranchPath({
      id: 'A',
      name: 'Autocannon Executioner',
      roleTag: 'BOSS SPOOL · CRITS',
      playstyleLine: 'Spins up to extreme single-target DPS with armor-shredding execution crits.',
      deliveryMode: 'rotary_executioner',
      baseBarrelCount: 3,
      costs: computePathStepCosts(135, 1.0),
      divergenceAxes: {
        delivery: 'Focused high-velocity 30mm rotary AP bolts with ferocious spool-up crits',
        role: 'Dedicated single-target Boss & heavy-armor executioner',
        synergy: 'Max-spool crits every 4th->2nd shot strip 28%..45% armor for the whole team',
        silhouette: 'Elongated heavy tri-barrel GAU carriage, recoil struts & glowing barrel brace',
      },
      tiers: [
        {
          name: 'High-Torque Spool',
          effects: { barrelCount: 3, rampSpeedMult: 1.8, armorPierceBonus: 0.25 },
        },
        {
          name: 'Sabot Boss-Killer',
          effects: {
            barrelCount: 3,
            rampSpeedMult: 2.0,
            armorPierceBonus: 0.25,
            heavyBossMult: 1.35,
            maxRampMult: 1.35,
          },
        },
        {
          name: 'Executioner Crits',
          effects: {
            barrelCount: 3,
            rampSpeedMult: 2.2,
            armorPierceBonus: 0.35,
            heavyBossMult: 1.4,
            maxRampMult: 1.45,
            critEveryN: 4,
            critMult: 1.65,
            shredAmount: 0.28,
            shredDuration: 4.0,
          },
        },
        {
          name: 'Overdriven Twin-Bolt',
          effects: {
            barrelCount: 3,
            shotsPerCycle: 2,
            damageMult: 0.68,
            rampSpeedMult: 2.5,
            armorPierceBonus: 0.5,
            heavyBossMult: 1.5,
            maxRampMult: 1.75,
            critEveryN: 3,
            critMult: 1.85,
            shredAmount: 0.35,
            shredDuration: 4.2,
          },
        },
        {
          name: 'Avenger Siege Gatling',
          effects: {
            barrelCount: 3,
            shotsPerCycle: 3,
            damageMult: 0.58,
            rampSpeedMult: 3.0,
            armorPierceBonus: 1.0,
            heavyBossMult: 1.65,
            maxRampMult: 2.1,
            critEveryN: 2,
            critMult: 2.2,
            shredAmount: 0.45,
            shredDuration: 4.8,
          },
        },
      ],
    }),
    B: buildBranchPath({
      id: 'B',
      name: 'Shrapnel Barrage',
      roleTag: '6-PELLET WALL · PUSH',
      playstyleLine: 'Wide 6-barrel flak shotgun blasting airburst clouds that push packs back.',
      deliveryMode: 'shrapnel_barrage',
      baseBarrelCount: 3,
      costs: computePathStepCosts(135, 1.02),
      divergenceAxes: {
        delivery: 'Wide multi-pellet airburst shotgun salvos (3-to-6 explosive flak shells)',
        role: 'Crowd-clearing shotgun wall & swarmer pushback screen',
        synergy: `Knocks rushing swarmers back ${formatDistanceRangeTiles(14, 26)} so snipers/rails never get swamped`,
        silhouette: 'Wide boxy 6-barrel AA flak casemate, dual drum hoppers & blast shields',
      },
      tiers: [
        {
          name: 'Tri-Pellet Airburst',
          effects: {
            barrelCount: 3,
            shotsPerCycle: 3,
            damageMult: 0.48,
            splashBonusUnits: 20,
          },
        },
        {
          name: 'Quad Flak Casemate',
          effects: {
            barrelCount: 4,
            shotsPerCycle: 4,
            damageMult: 0.44,
            splashBonusUnits: 24,
          },
        },
        {
          name: 'Concussion Shrapnel Wall',
          effects: {
            barrelCount: 4,
            shotsPerCycle: 4,
            damageMult: 0.48,
            splashBonusUnits: 28,
            lanePushUnits: 14,
          },
        },
        {
          name: '5-Shell Saturation Salvo',
          effects: {
            barrelCount: 5,
            shotsPerCycle: 5,
            damageMult: 0.44,
            splashBonusUnits: 32,
            lanePushUnits: 20,
            slowFactor: 0.22,
            slowDuration: 1.5,
          },
        },
        {
          name: '6-Barrel Skyhammer',
          effects: {
            barrelCount: 6,
            shotsPerCycle: 6,
            damageMult: 0.44,
            splashBonusUnits: 36,
            lanePushUnits: 26,
            slowFactor: 0.3,
            slowDuration: 1.8,
            shredAmount: 0.25,
            shredDuration: 3.5,
          },
        },
      ],
    }),
  },

  // 11. MARKSMAN ($110) — Deadeye Anti-Materiel Assassin vs. 8-Bounce Ricochet Bola Carbine
  marksman: {
    A: buildBranchPath({
      id: 'A',
      name: 'Deadeye Assassin',
      roleTag: 'HEADSHOT · KILL RESET',
      playstyleLine: 'Anti-materiel sniper executing low-HP/supports and resetting reload on kill.',
      deliveryMode: 'deadeye_sniper',
      baseBarrelCount: 1,
      costs: computePathStepCosts(110, 1.0),
      divergenceAxes: {
        delivery: 'Extreme-range instant hitscan .50-caliber headshot rounds with kill resets',
        role: 'Backline support assassin, boss weakpoint marker & low-HP finisher',
        synergy: 'Marks targets (+22%..+40% ally DMG) & refunds 40%..65% reload on every kill',
        silhouette: 'Long fluted anti-materiel barrel, multi-baffle brake, bipod & illuminated scope',
      },
      tiers: [
        {
          name: 'Match-Grade AP',
          effects: { barrelCount: 1, armorPierceBonus: 0.3, rangeMult: 1.15 },
        },
        {
          name: 'Priority Execute',
          effects: {
            barrelCount: 1,
            armorPierceBonus: 0.3,
            rangeMult: 1.18,
            executeHpThreshold: 0.35,
            executeMult: 1.45,
          },
        },
        {
          name: 'Headshot Mark & Reset',
          effects: {
            barrelCount: 1,
            armorPierceBonus: 1.0,
            rangeMult: 1.24,
            executeHpThreshold: 0.38,
            executeMult: 1.5,
            markBonus: 0.22,
            markDuration: 4.0,
            killCooldownRefund: 0.4,
          },
        },
        {
          name: 'Guaranteed Weakpoint',
          effects: {
            barrelCount: 1,
            armorPierceBonus: 1.0,
            rangeMult: 1.32,
            executeHpThreshold: 0.42,
            executeMult: 1.75,
            markBonus: 0.3,
            markDuration: 4.5,
            killCooldownRefund: 0.5,
            critEveryN: 2,
            critMult: 1.85,
          },
        },
        {
          name: 'Omega Rail-Sniper',
          effects: {
            barrelCount: 1,
            armorPierceBonus: 1.0,
            rangeMult: 1.42,
            executeHpThreshold: 0.45,
            executeMult: 2.0,
            markBonus: 0.4,
            markDuration: 5.0,
            killCooldownRefund: 0.65,
            critEveryN: 1,
            critMult: 2.1,
          },
        },
      ],
    }),
    B: buildBranchPath({
      id: 'B',
      name: 'Ricochet Bola Carbine',
      roleTag: '8-BOUNCE · SILENCE',
      playstyleLine: 'Twin smart-carbine bouncing bola shots across packs to cripple and silence.',
      deliveryMode: 'ricochet_bola',
      baseBarrelCount: 1,
      costs: computePathStepCosts(110, 1.03),
      divergenceAxes: {
        delivery: 'Fast twin-carbine smart-ricochet bola rounds bouncing across up to 8 foes',
        role: 'Multi-target runner crippler & scattered support ability silencer',
        synergy: 'Pins entire squads (32%..48% Slow) and silences Jammers/Medics from afar',
        silhouette: 'Compact twin-rail smart carbine turret, side tracker pod & gold-cyan arcs',
      },
      tiers: [
        {
          name: 'Smart-Bounce Carbine',
          effects: {
            barrelCount: 2,
            fireRateMult: 1.2,
            chainBonus: 1,
            bounceRetention: 0.85,
          },
        },
        {
          name: 'Electro-Bola Pin',
          effects: {
            barrelCount: 2,
            fireRateMult: 1.24,
            chainBonus: 2,
            bounceRetention: 0.9,
            slowFactor: 0.32,
            slowDuration: 2.2,
          },
        },
        {
          name: 'Disruptor Ricochet',
          effects: {
            barrelCount: 2,
            fireRateMult: 1.28,
            chainBonus: 4,
            bounceRetention: 1.0,
            slowFactor: 0.36,
            slowDuration: 2.5,
            silenceDuration: 2.8,
          },
        },
        {
          name: '7-Target Chain Bola',
          effects: {
            barrelCount: 2,
            fireRateMult: 1.35,
            chainBonus: 6,
            bounceRetention: 1.0,
            slowFactor: 0.42,
            slowDuration: 2.8,
            silenceDuration: 3.5,
            stunDuration: 0.25,
          },
        },
        {
          name: 'Phantom Twin-Bola Volley',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            damageMult: 0.78,
            fireRateMult: 1.42,
            chainBonus: 7,
            bounceRetention: 1.0,
            slowFactor: 0.48,
            slowDuration: 3.2,
            silenceDuration: 4.5,
            stunDuration: 0.32,
            vulnBonus: 0.2,
          },
        },
      ],
    }),
  },

  // 12. HELIOS ($130) — Hyper-Ramp Solar Lance + Flare Bursts vs. 6-Beam Prismatic Refractor
  helios: {
    A: buildBranchPath({
      id: 'A',
      name: 'Solar Thermal Lance',
      roleTag: 'HYPER RAMP · FLARE',
      playstyleLine: 'Single-target plasma core ramping fast, melting armor, and bursting flares.',
      deliveryMode: 'solar_lance',
      baseBarrelCount: 1,
      costs: computePathStepCosts(130, 1.0),
      divergenceAxes: {
        delivery: 'Focused single-target thermal plasma beam + periodic max-heat Solar Flares',
        role: 'Supreme single-target Boss, Siege-Walker & ERA-cap melter',
        synergy: `Bypasses 100% ERA & Fire Resist, shreds 50% armor & erupts in ${formatBlastLabel(50)} flares`,
        silhouette: 'Wide golden parabolic solar wings, white-hot central lens & rear radiator stack',
      },
      tiers: [
        {
          name: 'Focused Collector',
          effects: {
            barrelCount: 1,
            rampSpeedMult: 1.8,
            armorPierceBonus: 0.25,
            flatBurnDps: 26,
          },
        },
        {
          name: 'Plasma Penetration',
          effects: {
            barrelCount: 1,
            rampSpeedMult: 2.0,
            armorPierceBonus: 0.35,
            maxRampMult: 1.45,
            flatBurnDps: 36,
            shredAmount: 0.22,
            shredDuration: 3.0,
            fireResistBypass: 0.5,
          },
        },
        {
          name: 'Corona Flare Burst',
          effects: {
            barrelCount: 1,
            rampSpeedMult: 2.4,
            armorPierceBonus: 0.5,
            maxRampMult: 1.6,
            flatBurnDps: 48,
            shredAmount: 0.3,
            shredDuration: 3.5,
            fireResistBypass: 0.65,
            periodicNovaEveryN: 6,
            periodicNovaRadius: 38,
            periodicNovaMult: 1.8,
          },
        },
        {
          name: 'Core Meltdown',
          effects: {
            barrelCount: 1,
            rampSpeedMult: 2.8,
            armorPierceBonus: 1.0,
            maxRampMult: 2.0,
            flatBurnDps: 72,
            shredAmount: 0.38,
            shredDuration: 4.0,
            fireResistBypass: 1.0,
            periodicNovaEveryN: 5,
            periodicNovaRadius: 44,
            periodicNovaMult: 2.2,
          },
        },
        {
          name: 'Hyperion Sun-Lance',
          effects: {
            barrelCount: 1,
            rampSpeedMult: 3.2,
            armorPierceBonus: 1.0,
            maxRampMult: 2.5,
            flatBurnDps: 115,
            shredAmount: 0.5,
            shredDuration: 4.5,
            fireResistBypass: 1.0,
            periodicNovaEveryN: 4,
            periodicNovaRadius: 50,
            periodicNovaMult: 2.8,
            stunDuration: 0.28,
          },
        },
      ],
    }),
    B: buildBranchPath({
      id: 'B',
      name: 'Prismatic Refractor',
      roleTag: '6-BEAM PRISM · DAZZLE',
      playstyleLine: 'Splits light through crystal facets into 6 simultaneous slowing beams.',
      deliveryMode: 'prismatic_split',
      baseBarrelCount: 1,
      costs: computePathStepCosts(130, 1.03),
      divergenceAxes: {
        delivery: '2-to-6 simultaneous refracted multi-target crystal laser beams',
        role: 'Crowd laser matrix, multi-target dazzle slower & shield stripper',
        synergy: 'Illuminates up to 6 foes at once with 22%..40% Dazzle Slow & +26% Expose',
        silhouette: 'Hexagonal rotating crystal prism turret with 6 facet lenses & cyan-gold core',
      },
      tiers: [
        {
          name: 'Dual-Facet Prism',
          effects: {
            barrelCount: 2,
            forkCount: 2,
            damageMult: 0.76,
            rangeMult: 1.15,
          },
        },
        {
          name: 'Tri-Beam Dazzle',
          effects: {
            barrelCount: 3,
            forkCount: 3,
            damageMult: 0.72,
            rangeMult: 1.18,
            slowFactor: 0.22,
            slowDuration: 1.5,
          },
        },
        {
          name: 'Quad-Prism Matrix',
          effects: {
            barrelCount: 4,
            forkCount: 4,
            damageMult: 0.74,
            rangeMult: 1.22,
            slowFactor: 0.28,
            slowDuration: 1.8,
            flatBurnDps: 28,
            vulnBonus: 0.15,
          },
        },
        {
          name: '5-Beam Spectrum Array',
          effects: {
            barrelCount: 5,
            forkCount: 5,
            damageMult: 0.8,
            rangeMult: 1.28,
            slowFactor: 0.34,
            slowDuration: 2.0,
            flatBurnDps: 42,
            vulnBonus: 0.2,
          },
        },
        {
          name: '6-Beam Refracting Star',
          effects: {
            barrelCount: 6,
            forkCount: 6,
            damageMult: 0.9,
            rangeMult: 1.35,
            slowFactor: 0.4,
            slowDuration: 2.4,
            flatBurnDps: 65,
            vulnBonus: 0.26,
            bioShieldMult: 2.5,
          },
        },
      ],
    }),
  },

  // 13. RIPPER ($95) — 4-Blade Zero-Loss Ricochet Buzzsaw vs. Hovering Lane-Grinder Chakram
  ripper: {
    A: buildBranchPath({
      id: 'A',
      name: 'Ricochet Buzzsaw',
      roleTag: '4-BLADE PINBALL · BLEED',
      playstyleLine: 'Launches up to 4 fast buzzsaws that gain damage per bounce and bleed.',
      deliveryMode: 'ricochet_buzzsaw',
      baseBarrelCount: 1,
      costs: computePathStepCosts(95, 1.0),
      divergenceAxes: {
        delivery: '1-to-4 high-speed pinball sawblades bouncing 10+ times with ramp-per-bounce',
        role: 'Dense-pack pinball shredder & mass Bleed/Vulnerability applier',
        synergy: 'True Bleed DoT + +40% Shatter-Saw bonus vs slowed/frozen enemies',
        silhouette: 'Multi-spindle parallel magnetic saw rails displaying 2-to-4 spinning discs',
      },
      tiers: [
        {
          name: 'Razor Teeth & Bleed',
          effects: {
            barrelCount: 1,
            armorPierceBonus: 0.2,
            bleedDps: 22,
            bleedDuration: 3.0,
            vulnBonus: 0.1,
          },
        },
        {
          name: 'Zero-Loss Ricochet',
          effects: {
            barrelCount: 1,
            armorPierceBonus: 0.2,
            bounceRangeMult: 1.35,
            bounceRetention: 1.0,
            chainBonus: 2,
            bleedDps: 28,
            bleedDuration: 3.2,
            vulnBonus: 0.12,
          },
        },
        {
          name: 'Twin-Rail Sawblades',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            damageMult: 0.78,
            armorPierceBonus: 0.28,
            bounceRangeMult: 1.35,
            bounceRetention: 1.0,
            chainBonus: 2,
            bleedDps: 38,
            bleedDuration: 3.4,
            vulnBonus: 0.15,
          },
        },
        {
          name: 'Tri-Spindle Shredder',
          effects: {
            barrelCount: 3,
            shotsPerCycle: 3,
            damageMult: 0.72,
            armorPierceBonus: 0.38,
            bounceRangeMult: 1.45,
            bounceRetention: 1.0,
            chainBonus: 3,
            bleedDps: 60,
            bleedDuration: 3.8,
            vulnBonus: 0.2,
            condTargetMult: 1.4,
          },
        },
        {
          name: 'Quad-Blade Pinball Storm',
          effects: {
            barrelCount: 4,
            shotsPerCycle: 4,
            damageMult: 0.7,
            armorPierceBonus: 0.5,
            bounceRangeMult: 1.55,
            bounceRetention: 1.06,
            chainBonus: 5,
            bleedDps: 95,
            bleedDuration: 4.2,
            vulnBonus: 0.25,
            condTargetMult: 1.6,
          },
        },
      ],
    }),
    B: buildBranchPath({
      id: 'B',
      name: 'Vortex Grinder',
      roleTag: 'HOVER SAW · ARMOR GRIND',
      playstyleLine: 'Deploys hovering ring-chakrams that spin in place to grind lanes.',
      deliveryMode: 'grinder_chakram',
      baseBarrelCount: 1,
      costs: computePathStepCosts(95, 1.03),
      divergenceAxes: {
        delivery: 'Heavy tethered Grinder Chakrams lodging on roads as spinning blade zones',
        role: 'Persistent choke-point meatgrinder & continuous armor-shaving trap',
        synergy: 'Snags/pulls enemies into 45%-shred blade vortexes, bypassing ERA hit caps',
        silhouette: 'Heavy industrial winch-arm launcher, cable drum & hollow plasma-rimmed chakram',
      },
      tiers: [
        {
          name: 'Weighted Grinder Disc',
          effects: {
            barrelCount: 1,
            fireRateMult: 0.65,
            hazardZone: {
              kind: 'grinder_chakram',
              radius: 14,
              duration: 2.6,
              dpsFactor: 1.35,
              slowFactor: 0.2,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Carbide Armor-Shaver',
          effects: {
            barrelCount: 1,
            fireRateMult: 0.68,
            armorPierceBonus: 0.3,
            shredAmount: 0.22,
            shredDuration: 3.2,
            hazardZone: {
              kind: 'grinder_chakram',
              radius: 15,
              duration: 3.2,
              dpsFactor: 1.55,
              slowFactor: 0.25,
              shredAmount: 0.22,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Twin Hover-Grinders',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            damageMult: 0.72,
            fireRateMult: 0.7,
            armorPierceBonus: 0.4,
            shredAmount: 0.3,
            shredDuration: 3.6,
            hazardZone: {
              kind: 'grinder_chakram',
              radius: 16,
              duration: 3.6,
              dpsFactor: 1.7,
              slowFactor: 0.3,
              shredAmount: 0.3,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Magnetic Vortex Saw',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            damageMult: 0.88,
            fireRateMult: 0.74,
            armorPierceBonus: 0.55,
            shredAmount: 0.38,
            shredDuration: 4.2,
            lanePullRadius: 46,
            lanePullUnits: 16,
            hazardZone: {
              kind: 'grinder_chakram',
              radius: 18,
              duration: 4.2,
              dpsFactor: 2.0,
              slowFactor: 0.38,
              shredAmount: 0.38,
              pullUnitsOnSpawn: 16,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Cyclone Guillotine Ring',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            damageMult: 1.1,
            fireRateMult: 0.78,
            armorPierceBonus: 0.75,
            shredAmount: 0.45,
            shredDuration: 4.8,
            lanePullRadius: 54,
            lanePullUnits: 24,
            hazardZone: {
              kind: 'grinder_chakram',
              radius: 20,
              duration: 5.0,
              dpsFactor: 2.45,
              slowFactor: 0.45,
              shredAmount: 0.45,
              pullUnitsOnSpawn: 24,
              spawnEveryNShots: 1,
            },
          },
        },
      ],
    }),
  },

  // 14. TORPEDO BARGE ($120, Water) — 6-Cell Seeker VLS Cruiser vs. Whirlpool Depth-Charge Mortar
  torpedo_barge: {
    A: buildBranchPath({
      id: 'A',
      name: 'Seeker Missile Cruiser',
      roleTag: '6-CELL VLS · HOMING',
      playstyleLine: 'Vertical-launch missile cells locking multi-target homing salvos.',
      deliveryMode: 'seeker_vls',
      baseBarrelCount: 1,
      costs: computePathStepCosts(120, 1.0),
      divergenceAxes: {
        delivery: '2-to-6 vertical-launch smart-homing missiles (zero V-spread lone-boss whiffs)',
        role: 'Long-range naval strike cruiser & converged Boss burst killer',
        synergy: 'Spreads 22%..42% Armor Shred across squads or focus-stacks all missiles on Boss',
        silhouette: 'Modern missile cruiser deck with 2-to-6 glowing VLS hatches & aft radar mast',
      },
      tiers: [
        {
          name: 'Twin Seeker Cells',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            damageMult: 0.72,
            shredAmount: 0.22,
            shredDuration: 4.0,
          },
        },
        {
          name: 'Cruise Boosters',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            damageMult: 0.76,
            rangeMult: 1.22,
            shredAmount: 0.24,
            shredDuration: 4.0,
            heavyBossMult: 1.25,
          },
        },
        {
          name: 'Tri-Cell VLS Salvo',
          effects: {
            barrelCount: 3,
            shotsPerCycle: 3,
            damageMult: 0.66,
            rangeMult: 1.28,
            shredAmount: 0.3,
            shredDuration: 4.2,
            heavyBossMult: 1.3,
          },
        },
        {
          name: 'Quad-Cell Strike Cruiser',
          effects: {
            barrelCount: 4,
            shotsPerCycle: 4,
            damageMult: 0.62,
            rangeMult: 1.38,
            shredAmount: 0.36,
            shredDuration: 4.5,
            heavyBossMult: 1.4,
            stunDuration: 0.35,
          },
        },
        {
          name: '6-Cell Aegis Arsenal Ship',
          effects: {
            barrelCount: 6,
            shotsPerCycle: 6,
            damageMult: 0.58,
            rangeMult: 1.48,
            shredAmount: 0.42,
            shredDuration: 5.0,
            heavyBossMult: 1.6,
            stunDuration: 0.55,
          },
        },
      ],
    }),
    B: buildBranchPath({
      id: 'B',
      name: 'Maelstrom Depth-Miner',
      roleTag: 'WHIRLPOOLS · TIDAL PULL',
      playstyleLine: 'Lobs heavy depth-charges creating swirling whirlpools that drag foes back.',
      deliveryMode: 'maelstrom_mortar',
      baseBarrelCount: 1,
      costs: computePathStepCosts(120, 1.03),
      divergenceAxes: {
        delivery: 'Heavy high-blast depth-charge shells spawning persistent Whirlpool Zones',
        role: 'Shoreline vortex trapper, heavy stunner & conductive drencher',
        synergy: `Tidal pull drags foes backward ${formatDistanceRangeTiles(20, 32)} & drenches for +18%..+28% ally DMG`,
        silhouette: 'Armored pontoon siege barge, oversized depth-charge mortar(s) & crane davit',
      },
      tiers: [
        {
          name: 'Concussion Depth-Charge',
          effects: {
            barrelCount: 1,
            splashMult: 1.04,
            damageMult: 1.3,
            stunDuration: 0.55,
          },
        },
        {
          name: 'Undertow Whirlpool',
          effects: {
            barrelCount: 1,
            splashMult: 1.06,
            damageMult: 1.35,
            stunDuration: 0.6,
            hazardZone: {
              kind: 'maelstrom',
              radius: 30,
              duration: 3.5,
              dpsFactor: 0.45,
              slowFactor: 0.3,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Tidal Pull & Drench',
          effects: {
            barrelCount: 1,
            splashMult: 1.1,
            damageMult: 1.45,
            stunDuration: 0.7,
            lanePushUnits: 20,
            vulnBonus: 0.18,
            hazardZone: {
              kind: 'maelstrom',
              radius: 34,
              duration: 4.2,
              dpsFactor: 0.6,
              slowFactor: 0.35,
              vulnBonus: 0.18,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Twin Depth-Charge Salvo',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            splashMult: 1.14,
            damageMult: 1.15,
            stunDuration: 0.85,
            lanePushUnits: 26,
            vulnBonus: 0.22,
            shredAmount: 0.3,
            shredDuration: 4.2,
            hazardZone: {
              kind: 'maelstrom',
              radius: 38,
              duration: 4.6,
              dpsFactor: 0.75,
              slowFactor: 0.4,
              shredAmount: 0.3,
              vulnBonus: 0.22,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Kraken Abyssal Mortar',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            splashMult: 1.18,
            damageMult: 1.45,
            stunDuration: 1.15,
            bossStunMult: 0.45,
            lanePushUnits: 32,
            vulnBonus: 0.28,
            shredAmount: 0.4,
            shredDuration: 5.0,
            hazardZone: {
              kind: 'maelstrom',
              radius: 44,
              duration: 5.2,
              dpsFactor: 0.95,
              slowFactor: 0.45,
              shredAmount: 0.4,
              vulnBonus: 0.28,
              spawnEveryNShots: 1,
            },
          },
        },
      ],
    }),
  },

  // 15. THUMPER ($105) — Real Delayed Multi-Aftershock Pile-Driver vs. Harmonic Magma-Fissure Drill
  thumper: {
    A: buildBranchPath({
      id: 'A',
      name: 'Tectonic Crusher',
      roleTag: 'AFTERSHOCKS · KNOCKBACK',
      playstyleLine: 'Heavy pile-driver triggering real delayed aftershocks and lane knockback.',
      deliveryMode: 'tectonic_crusher',
      baseBarrelCount: 1,
      costs: computePathStepCosts(105, 1.0),
      divergenceAxes: {
        delivery: 'Heavy anvil slam + 1-to-2 genuine time-delayed echoing Aftershock rings',
        role: 'Frontline stun-lock crusher, burrow-hunter & crowd knockback wall',
        synergy: `Staggered aftershocks chain stun/slow while pushing packs ${formatDistanceRangeTiles(20, 34)} backward`,
        silhouette: 'Quad hydraulic gantry frame, massive octagonal drop-anvil & hazard pistons',
      },
      tiers: [
        {
          name: 'Heavy Drop-Anvil',
          effects: {
            barrelCount: 1,
            damageMult: 1.3,
            slowFactor: 0.28,
            slowDuration: 2.4,
          },
        },
        {
          name: 'Echoing Aftershock',
          effects: {
            barrelCount: 1,
            damageMult: 1.35,
            slowFactor: 0.3,
            slowDuration: 2.5,
            aftershockCount: 1,
            aftershockDamageMult: 0.6,
          },
        },
        {
          name: 'Tectonic Knockback',
          effects: {
            barrelCount: 1,
            damageMult: 1.45,
            slowFactor: 0.34,
            slowDuration: 2.8,
            aftershockCount: 1,
            aftershockDamageMult: 0.8,
            lanePushUnits: 20,
          },
        },
        {
          name: 'Triple-Tremor Pile-Driver',
          effects: {
            barrelCount: 1,
            damageMult: 1.65,
            slowFactor: 0.38,
            slowDuration: 3.2,
            aftershockCount: 2,
            aftershockDamageMult: 0.75,
            lanePushUnits: 26,
            shredAmount: 0.28,
            shredDuration: 4.0,
          },
        },
        {
          name: 'Richter-10 Cataclysm',
          effects: {
            barrelCount: 1,
            damageMult: 1.95,
            slowFactor: 0.44,
            slowDuration: 3.6,
            aftershockCount: 2,
            aftershockDamageMult: 0.95,
            lanePushUnits: 34,
            shredAmount: 0.4,
            shredDuration: 4.8,
            stunDuration: 1.15,
            bossStunMult: 0.45,
          },
        },
      ],
    }),
    B: buildBranchPath({
      id: 'B',
      name: 'Fissure Resonator',
      roleTag: 'FAULT ZONES · FRACTURE',
      playstyleLine: 'Rapid harmonic drill cracking roads into armor-shredding magma fissures.',
      deliveryMode: 'fissure_resonator',
      baseBarrelCount: 1,
      costs: computePathStepCosts(105, 1.02),
      divergenceAxes: {
        delivery: 'High-cadence sonic drill core creating persistent Magma-Fault Road Zones',
        role: 'Continuous corridor DoT, permanent armor-fracture field & anti-burrow lock',
        synergy: 'Fault zones keep foes shredded (22%..45%), unburrowed & +28% vulnerable',
        silhouette: 'Rotary subterranean sonic drill spire, 6 amber tuning forks & ground clamps',
      },
      tiers: [
        {
          name: 'Harmonic Drill',
          effects: {
            barrelCount: 1,
            fireRateMult: 1.3,
            slowFactor: 0.28,
            slowDuration: 2.5,
          },
        },
        {
          name: 'Fault-Line Fissures',
          effects: {
            barrelCount: 1,
            fireRateMult: 1.38,
            slowFactor: 0.3,
            slowDuration: 2.6,
            shredAmount: 0.22,
            shredDuration: 3.6,
            hazardZone: {
              kind: 'fissure',
              radius: 28,
              duration: 3.5,
              dpsFactor: 0.65,
              slowFactor: 0.28,
              shredAmount: 0.22,
              spawnEveryNShots: 2,
            },
          },
        },
        {
          name: 'Resonance Vulnerability',
          effects: {
            barrelCount: 1,
            fireRateMult: 1.5,
            slowFactor: 0.34,
            slowDuration: 2.8,
            shredAmount: 0.3,
            shredDuration: 4.0,
            vulnBonus: 0.16,
            hazardZone: {
              kind: 'fissure',
              radius: 32,
              duration: 4.2,
              dpsFactor: 0.85,
              slowFactor: 0.32,
              shredAmount: 0.3,
              vulnBonus: 0.16,
              spawnEveryNShots: 2,
            },
          },
        },
        {
          name: 'Magma Upwelling',
          effects: {
            barrelCount: 1,
            fireRateMult: 1.7,
            slowFactor: 0.38,
            slowDuration: 3.2,
            shredAmount: 0.38,
            shredDuration: 4.5,
            vulnBonus: 0.22,
            flatBurnDps: 45,
            hazardZone: {
              kind: 'fissure',
              radius: 36,
              duration: 5.0,
              dpsFactor: 1.1,
              slowFactor: 0.38,
              shredAmount: 0.38,
              vulnBonus: 0.22,
              burnDps: 45,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Continental Rift Core',
          effects: {
            barrelCount: 1,
            fireRateMult: 1.9,
            slowFactor: 0.45,
            slowDuration: 3.8,
            shredAmount: 0.45,
            shredDuration: 5.2,
            vulnBonus: 0.28,
            flatBurnDps: 85,
            hazardZone: {
              kind: 'fissure',
              radius: 42,
              duration: 6.0,
              dpsFactor: 1.45,
              slowFactor: 0.45,
              shredAmount: 0.45,
              vulnBonus: 0.28,
              burnDps: 85,
              spawnEveryNShots: 1,
            },
          },
        },
      ],
    }),
  },

  // 16. EMP ($125) — Wide Shield-Breaker Electro-Stun Nova vs. Directed Stasis Null-Dome Projector
  emp: {
    A: buildBranchPath({
      id: 'A',
      name: 'Shield-Breaker Nova',
      roleTag: 'WIDE NOVA · ARC STUN',
      playstyleLine: 'Huge radial EMP nova vaporizing shields and chain-stunning all enemies.',
      deliveryMode: 'shield_nova',
      baseBarrelCount: 1,
      costs: computePathStepCosts(125, 1.0),
      divergenceAxes: {
        delivery: 'Wide 360° cover-ignoring EMP shockwave + multi-target Overload Chain Arcs',
        role: 'Screen-wide ability/rally stripper, 8.5x Bio-Shield crusher & pack stunner',
        synergy: 'Stuns & shocks ALL foes even without shields while stripping Boss abilities',
        silhouette: 'Hexagonal Faraday cage dome, 6 orbiting violet flux rings & central plasma core',
      },
      tiers: [
        {
          name: 'High-Flux Capacitor',
          effects: {
            barrelCount: 1,
            rangeMult: 1.18,
            bioShieldMult: 5.0,
            stripsRallyBuff: true,
          },
        },
        {
          name: 'Systemic Overload',
          effects: {
            barrelCount: 1,
            rangeMult: 1.22,
            bioShieldMult: 5.5,
            stripsRallyBuff: true,
            vulnBonus: 0.18,
            stunDuration: 0.28,
          },
        },
        {
          name: 'Chain-Arc Nova',
          effects: {
            barrelCount: 1,
            rangeMult: 1.3,
            bioShieldMult: 6.5,
            stripsRallyBuff: true,
            vulnBonus: 0.22,
            stunDuration: 0.36,
            chainBonus: 6,
          },
        },
        {
          name: 'Blackout Surge',
          effects: {
            barrelCount: 1,
            rangeMult: 1.4,
            bioShieldMult: 7.5,
            stripsRallyBuff: true,
            vulnBonus: 0.26,
            stunDuration: 0.45,
            chainBonus: 10,
          },
        },
        {
          name: 'Magnetar Super-Nova',
          effects: {
            barrelCount: 1,
            rangeMult: 1.52,
            bioShieldMult: 8.5,
            stripsRallyBuff: true,
            vulnBonus: 0.32,
            stunDuration: 0.6,
            bossStunMult: 0.5,
            chainBonus: 16,
          },
        },
      ],
    }),
    B: buildBranchPath({
      id: 'B',
      name: 'Null-Field Projector',
      roleTag: 'STASIS DOMES · JAM-KILL',
      playstyleLine: 'Launches long-range Stasis Domes that disable Jammers and amplify allies.',
      deliveryMode: 'null_projector',
      baseBarrelCount: 1,
      costs: computePathStepCosts(125, 1.03),
      divergenceAxes: {
        delivery: 'Aimed long-range Null-Spheres deploying persistent Stasis Domes on lanes',
        role: 'Remote choke stasis bubble, Signal-Jammer shutdown & +45% damage amplifier',
        synergy: 'Traps enemies in slowing/silencing domes & disables Signal Jammers inside',
        silhouette: 'Twin-prong phased-array disruptor cannon, void-crystal dish & rear flux coils',
      },
      tiers: [
        {
          name: 'Directed Null-Emitter',
          effects: {
            barrelCount: 1,
            rangeMult: 1.42,
            hazardZone: {
              kind: 'null_dome',
              radius: 24,
              duration: 3.2,
              dpsFactor: 0.55,
              slowFactor: 0.32,
              silence: true,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Feedback Jam-Reversal',
          effects: {
            barrelCount: 1,
            rangeMult: 1.5,
            vulnBonus: 0.2,
            hazardZone: {
              kind: 'null_dome',
              radius: 28,
              duration: 3.8,
              dpsFactor: 0.7,
              slowFactor: 0.38,
              vulnBonus: 0.2,
              silence: true,
              disablesJammers: true,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Gravity-Stasis Collapse',
          effects: {
            barrelCount: 1,
            rangeMult: 1.6,
            vulnBonus: 0.26,
            stunDuration: 0.4,
            hazardZone: {
              kind: 'null_dome',
              radius: 32,
              duration: 4.2,
              dpsFactor: 0.9,
              slowFactor: 0.42,
              vulnBonus: 0.26,
              silence: true,
              disablesJammers: true,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Twin Null-Projectors',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            damageMult: 0.78,
            rangeMult: 1.7,
            vulnBonus: 0.34,
            stunDuration: 0.5,
            shredAmount: 0.3,
            shredDuration: 4.2,
            hazardZone: {
              kind: 'null_dome',
              radius: 36,
              duration: 4.8,
              dpsFactor: 1.1,
              slowFactor: 0.48,
              shredAmount: 0.3,
              vulnBonus: 0.34,
              silence: true,
              disablesJammers: true,
              spawnEveryNShots: 1,
            },
          },
        },
        {
          name: 'Void-Lock Singularity',
          effects: {
            barrelCount: 2,
            shotsPerCycle: 2,
            damageMult: 1.0,
            rangeMult: 1.82,
            vulnBonus: 0.45,
            stunDuration: 0.65,
            shredAmount: 0.42,
            shredDuration: 5.0,
            bioShieldMult: 6.0,
            hazardZone: {
              kind: 'null_dome',
              radius: 42,
              duration: 5.5,
              dpsFactor: 1.4,
              slowFactor: 0.55,
              shredAmount: 0.42,
              vulnBonus: 0.45,
              silence: true,
              disablesJammers: true,
              spawnEveryNShots: 1,
            },
          },
        },
      ],
    }),
  },
};
