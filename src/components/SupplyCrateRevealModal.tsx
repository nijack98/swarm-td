import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Dna,
  FastForward,
  Package,
  Recycle,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CRATE_AUDIO_CUES,
  CrateRevealPhase,
  ROULETTE_BEAT_TICKS_MS,
  TierSpotlightBeamSpec,
  computeCrateBreakApartStage,
  getTierSpotlightSpecs,
  isSpotlightBeamIgnited,
  sampleCrateAudioEnvelope,
  shouldTriggerCrateDrop,
} from '../config/crateAudio';
import {
  BLACK_MARKET_RELIC_BY_ID,
  SINGLE_SUPPLY_CRATE_COST,
  SUPPLY_CRATE_TIERS,
  SUPPLY_CRATE_TIER_BY_ID,
  SupplyCrateRollResult,
  getRelicSalvageValue,
} from '../config/supplyCrates';
import { BlackMarketRelicId, SupplyCrateTierId } from '../config/types';
import { formatCompactBiomass } from '../config/upgrades';
import { CrateAudioHandle, getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import { BiomassOrbBurst, BiomassOrbBurstRequest } from './BiomassOrbBurst';
import { CrateRewardSprite } from './CrateRewardSprite';
import {
  ALL_CRATE_FACES,
  CrateSlabFaceId,
  CrateSurfaceLightingFrame,
  FACE_FLOOR_REST_TRANSFORM,
  IndustrialCrate3D,
  IndustrialCrate3DHandle,
} from './IndustrialCrate3D';

type DismantleStage = 'none' | 'showcase' | 'scanning' | 'shattering' | 'salvaged';

interface SupplyCrateRevealModalProps {
  result: SupplyCrateRollResult;
  biomassBeforeRoll: number;
  biomassAfterRoll: number;
  canOpenAnother: boolean;
  openedFromStash?: boolean;
  stashedCount?: number;
  isRelicEquipped?: boolean;
  onEquipRelic?: (relicId: BlackMarketRelicId) => void;
  onSalvageDuplicateRelic?: (relicId: BlackMarketRelicId) => number;
  onOpenAnother?: (tierId: SupplyCrateTierId) => void;
  onClose: () => void;
}

interface SlabBallisticBody {
  face: CrateSlabFaceId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  wrx: number;
  wry: number;
  wrz: number;
  targetFloorRx: number;
  targetScale: number;
  scale: number;
  bounced: boolean;
  landed: boolean;
}

const TIER_BLAST_SCALE: Readonly<Record<SupplyCrateTierId, number>> = {
  t1: 0.84,
  t2: 0.93,
  t3: 1.05,
  t4: 1.2,
  t5: 1.36,
};

const HIT_STOP_DURATION_MS = 48;
const REVEAL_STAGE_DELAY_MS = 155;
const SLAB_BOUNCE_RESTITUTION = 0.34;

function readReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const SHARD_TRANSFORMS = [
  'translate3d(-54px, -42px, 0) rotate3d(0, 0, 1, -48deg)',
  'translate3d(56px, -38px, 0) rotate3d(0, 0, 1, 52deg)',
  'translate3d(-48px, 44px, 0) rotate3d(0, 0, 1, -64deg)',
  'translate3d(52px, 40px, 0) rotate3d(0, 0, 1, 58deg)',
] as const;

function buildClampedSlabTransforms(
  halfPx: number,
  seamGapPx: number,
  shearedStage: number
): Record<CrateSlabFaceId, string> {
  const clampGap = (g: number) => Math.min(14, Math.max(0.2, g));
  const topGap = clampGap(seamGapPx * 1.15 + (shearedStage >= 3 ? 2.1 : 0));
  const leftGap = clampGap(seamGapPx + (shearedStage >= 1 ? 1.5 : 0));
  const rightGap = clampGap(seamGapPx + (shearedStage >= 2 ? 1.7 : 0));
  const frontGap = clampGap(seamGapPx);
  const backGap = clampGap(seamGapPx);
  const bottomGap = clampGap(seamGapPx * 0.35);

  const topTilt = shearedStage >= 3 ? 3.4 : seamGapPx * 0.14;
  const leftTilt = shearedStage >= 1 ? -2.3 : -seamGapPx * 0.08;
  const rightTilt = shearedStage >= 2 ? 2.3 : seamGapPx * 0.08;

  return {
    front: `translate3d(0px, 0px, ${(halfPx + frontGap).toFixed(1)}px) rotateY(0deg) rotateX(0deg) rotate3d(0, 0, 1, 0deg) scale(1)`,
    back: `translate3d(0px, 0px, ${-(halfPx + backGap).toFixed(1)}px) rotateY(180deg) rotateX(0deg) rotate3d(0, 0, 1, 0deg) scale(1)`,
    right: `translate3d(${(halfPx + rightGap).toFixed(1)}px, 0px, 0px) rotateY(90deg) rotateX(0deg) rotate3d(0, 1, 0, ${rightTilt.toFixed(2)}deg) scale(1)`,
    left: `translate3d(${-(halfPx + leftGap).toFixed(1)}px, 0px, 0px) rotateY(-90deg) rotateX(0deg) rotate3d(0, 1, 0, ${leftTilt.toFixed(2)}deg) scale(1)`,
    top: `translate3d(0px, ${-(halfPx + topGap).toFixed(1)}px, 0px) rotateY(0deg) rotateX(${(90 + topTilt).toFixed(2)}deg) rotate3d(0, 0, 1, 0deg) scale(1)`,
    bottom: `translate3d(0px, ${(halfPx + bottomGap).toFixed(1)}px, 0px) rotateY(0deg) rotateX(-90deg) rotate3d(0, 0, 1, 0deg) scale(1)`,
  };
}

function createInitialBallisticSlabs(
  halfPx: number,
  seamGapPx: number,
  tierId: SupplyCrateTierId
): SlabBallisticBody[] {
  const s = halfPx / 84;
  const blast = TIER_BLAST_SCALE[tierId];
  const gap = Math.min(14, Math.max(2, seamGapPx));

  return [
    {
      face: 'top',
      x: 0,
      y: -(halfPx + gap * 1.15),
      z: 0,
      vx: -148 * s * blast,
      vy: -430 * s * blast,
      vz: -182 * s * blast,
      rx: 93,
      ry: 0,
      rz: 0,
      wrx: -165,
      wry: 18,
      wrz: -78,
      targetFloorRx: 84,
      targetScale: 0.6,
      scale: 1,
      bounced: false,
      landed: false,
    },
    {
      face: 'front',
      x: 0,
      y: 0,
      z: halfPx + gap,
      vx: 88 * s * blast,
      vy: -245 * s * blast,
      vz: 224 * s * blast,
      rx: 0,
      ry: 0,
      rz: 0,
      wrx: 205,
      wry: -12,
      wrz: 38,
      targetFloorRx: 82,
      targetScale: 0.6,
      scale: 1,
      bounced: false,
      landed: false,
    },
    {
      face: 'left',
      x: -(halfPx + gap),
      y: 0,
      z: 0,
      vx: -248 * s * blast,
      vy: -272 * s * blast,
      vz: 48 * s * blast,
      rx: 0,
      ry: -90,
      rz: 0,
      wrx: 196,
      wry: 14,
      wrz: -44,
      targetFloorRx: 82,
      targetScale: 0.6,
      scale: 1,
      bounced: false,
      landed: false,
    },
    {
      face: 'right',
      x: halfPx + gap,
      y: 0,
      z: 0,
      vx: 244 * s * blast,
      vy: -282 * s * blast,
      vz: -46 * s * blast,
      rx: 0,
      ry: 90,
      rz: 0,
      wrx: 198,
      wry: -15,
      wrz: 48,
      targetFloorRx: 82,
      targetScale: 0.58,
      scale: 1,
      bounced: false,
      landed: false,
    },
    {
      face: 'back',
      x: 0,
      y: 0,
      z: -(halfPx + gap),
      vx: 136 * s * blast,
      vy: -258 * s * blast,
      vz: -210 * s * blast,
      rx: 0,
      ry: 180,
      rz: 0,
      wrx: 192,
      wry: 10,
      wrz: 42,
      targetFloorRx: 84,
      targetScale: 0.56,
      scale: 1,
      bounced: false,
      landed: false,
    },
    {
      face: 'bottom',
      x: 0,
      y: halfPx + gap * 0.35,
      z: 0,
      vx: -86 * s * blast,
      vy: -135 * s * blast,
      vz: 186 * s * blast,
      rx: -90,
      ry: 0,
      rz: 0,
      wrx: 28,
      wry: 0,
      wrz: -32,
      targetFloorRx: -84,
      targetScale: 0.57,
      scale: 1,
      bounced: false,
      landed: false,
    },
  ];
}

function formatBallisticSlabTransform(b: SlabBallisticBody): string {
  return `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, ${b.z.toFixed(1)}px) rotateY(${b.ry.toFixed(1)}deg) rotateX(${b.rx.toFixed(1)}deg) rotate3d(0, 0, 1, ${b.rz.toFixed(1)}deg) scale(${b.scale.toFixed(3)})`;
}

function computeLiveSurfaceLighting(
  specs: readonly TierSpotlightBeamSpec[],
  beamOpacities: Readonly<Record<string, number>>,
  sweeperLeftDeg: number,
  sweeperRightDeg: number,
  rms: number,
  low: number,
  high: number,
  bassPunch: number,
  cavityGlow: number,
  sheenSweepX: number,
  dipMultiplier: number
): CrateSurfaceLightingFrame {
  let topLight = 0.1;
  let leftLight = 0.08;
  let rightLight = 0.08;
  let totalLitBeams = 0;

  for (const beam of specs) {
    const op = beamOpacities[beam.id] ?? 0;
    if (op <= 0.01) continue;
    totalLitBeams += op;
    if (beam.kind === 'fixed') {
      if (beam.angleDeg === 0) {
        topLight += op * 0.44;
        leftLight += op * 0.12;
        rightLight += op * 0.12;
      } else if (beam.angleDeg < 0) {
        const weight = Math.abs(beam.angleDeg) >= 55 ? 0.24 : 0.34;
        leftLight += op * weight;
        topLight += op * 0.12;
      } else {
        const weight = Math.abs(beam.angleDeg) >= 55 ? 0.24 : 0.34;
        rightLight += op * weight;
        topLight += op * 0.12;
      }
    } else if (beam.kind === 'sweeper-left') {
      const hit = Math.exp(-Math.pow((sweeperLeftDeg - -45) / 11.5, 2));
      leftLight += op * (0.14 + hit * 0.56);
      topLight += op * hit * 0.22;
    } else if (beam.kind === 'sweeper-right') {
      const hit = Math.exp(-Math.pow((sweeperRightDeg - 45) / 11.5, 2));
      rightLight += op * (0.14 + hit * 0.56);
      topLight += op * hit * 0.22;
    }
  }

  const sweeperCrossGlint =
    (beamOpacities['spot-sweep-left'] ?? 0) *
      Math.exp(-Math.pow((sweeperLeftDeg - -45) / 10, 2)) +
    (beamOpacities['spot-sweep-right'] ?? 0) *
      Math.exp(-Math.pow((sweeperRightDeg - 45) / 10, 2));

  const rimTop = Math.min(
    1,
    (topLight + rms * 0.28 + bassPunch * 0.26) * dipMultiplier
  );
  const rimLeft = Math.min(
    1,
    (leftLight + low * 0.22 + high * 0.1) * dipMultiplier
  );
  const rimRight = Math.min(
    1,
    (rightLight + low * 0.22 + high * 0.1) * dipMultiplier
  );
  const sheenOpacity = Math.min(
    0.92,
    (0.14 + rms * 0.28 + high * 0.16 + sweeperCrossGlint * 0.36 + bassPunch * 0.18) *
      dipMultiplier
  );
  const faceCastOpacity = Math.min(
    0.48,
    (0.07 + totalLitBeams * 0.036 + rms * 0.13) * dipMultiplier
  );

  return {
    rimTop,
    rimLeft,
    rimRight,
    sheenXPercent: sheenSweepX,
    sheenOpacity,
    faceCastOpacity,
    cavityGlow: Math.min(1, cavityGlow),
  };
}

export const SupplyCrateRevealModal: React.FC<SupplyCrateRevealModalProps> = ({
  result,
  biomassBeforeRoll,
  biomassAfterRoll,
  canOpenAnother,
  openedFromStash = false,
  stashedCount = 0,
  isRelicEquipped = false,
  onEquipRelic,
  onSalvageDuplicateRelic,
  onOpenAnother,
  onClose,
}) => {
  const tierDef = SUPPLY_CRATE_TIER_BY_ID[result.tierId];
  const [phase, setPhase] = useState<CrateRevealPhase>('arming');
  const [armLocked, setArmLocked] = useState(false);
  const [armedLedCount, setArmedLedCount] = useState(0);
  const [musicSwitchPulseKey, setMusicSwitchPulseKey] = useState(0);
  const [shearBurstStage, setShearBurstStage] = useState(0);
  const [bounceDustKey, setBounceDustKey] = useState(0);
  const [glowTierId, setGlowTierId] = useState<SupplyCrateTierId>('t1');
  const [buildBanner, setBuildBanner] = useState<string>('Arming Supply Seal…');
  const [dismantleStage, setDismantleStage] = useState<DismantleStage>('none');
  const [manualRelicSalvagedBio, setManualRelicSalvagedBio] = useState(0);
  const [displayedBiomass, setDisplayedBiomass] = useState<number>(
    Math.max(0, biomassAfterRoll - result.totalBiomassAwarded)
  );
  const [pillPop, setPillPop] = useState(false);
  const [burst, setBurst] = useState<BiomassOrbBurstRequest | null>(null);

  const crate3dRef = useRef<IndustrialCrate3DHandle | null>(null);
  const stageCenterRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const rafRef = useRef<number | null>(null);
  const burstIdRef = useRef(0);
  const burstBaseRef = useRef(0);
  const burstTargetRef = useRef(0);
  const burstStartedRef = useRef(false);
  const skippedRef = useRef(false);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) clearTimeout(id);
    timersRef.current = [];
  }, []);

  const cancelRaf = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const fireBiomassBurst = useCallback((baseVal: number, award: number) => {
    if (award <= 0) {
      setDisplayedBiomass(baseVal);
      return;
    }
    const rect = stageCenterRef.current?.getBoundingClientRect();
    const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 844;
    burstBaseRef.current = baseVal;
    burstTargetRef.current = baseVal + award;
    burstIdRef.current += 1;
    setBurst({
      id: burstIdRef.current,
      startX: rect ? rect.left + rect.width * 0.5 : vw * 0.5,
      startY: rect ? rect.top + rect.height * 0.45 : vh * 0.44,
      awardBiomass: award,
    });
  }, []);

  const finishAndClose = useCallback(() => {
    clearTimers();
    cancelRaf();
    setBurst(null);
    const audio = getSharedAudio();
    audio.stopAllCrateAudio(80);
    audio.setCrateAudioDucking(false);
    audio.playMenuModal(false);
    onClose();
  }, [clearTimers, cancelRaf, onClose]);

  const handleOrbLand = useCallback((landedCount: number, orbCount: number) => {
    const base = burstBaseRef.current;
    const target = burstTargetRef.current;
    setDisplayedBiomass(
      landedCount >= orbCount
        ? target
        : Math.round(base + ((target - base) * landedCount) / orbCount)
    );
    setPillPop(false);
    requestAnimationFrame(() => setPillPop(true));
  }, []);

  const handleBurstComplete = useCallback(() => {
    setDisplayedBiomass(burstTargetRef.current);
    setBurst(null);
  }, []);

  const handleSkip = useCallback(() => {
    if (phase === 'revealed') return;
    skippedRef.current = true;
    clearTimers();
    cancelRaf();
    const audio = getSharedAudio();
    audio.stopAllCrateAudio(80);
    audio.playSelect();
    getSharedHaptics().uiTap();
    setArmLocked(true);
    setArmedLedCount(4);
    setGlowTierId(result.tierId);
    setShearBurstStage(0);

    const specs = getTierSpotlightSpecs(result.tierId);
    const settledBeams: Record<string, number> = {};
    const settledScaleY: Record<string, number> = {};
    for (const b of specs) {
      settledBeams[b.id] = 0.88;
      settledScaleY[b.id] = 1;
    }
    const settledSlabs: Partial<Record<CrateSlabFaceId, string>> = {};
    for (const face of ALL_CRATE_FACES) {
      settledSlabs[face] = FACE_FLOOR_REST_TRANSFORM[face];
    }
    crate3dRef.current?.updateFrame({
      cubeTransform:
        'translate3d(0px, 0px, 0) scale(1.000) rotateX(-22.00deg) rotateY(32.00deg) rotateZ(0.00deg)',
      slabTransforms: settledSlabs,
      disableSlabTransition: true,
      coreOpacity: 0,
      beamOpacities: settledBeams,
      beamScaleY: settledScaleY,
      sweeperLeftDeg: -45,
      sweeperRightDeg: 45,
      floorPoolOpacity: 0.9,
      floorPoolScale: 1.04,
      lighting: computeLiveSurfaceLighting(
        specs,
        settledBeams,
        -45,
        45,
        0.55,
        0.4,
        0.35,
        0,
        0.45,
        12,
        1
      ),
    });

    setPhase('revealed');
  }, [clearTimers, cancelRaf, phase, result.tierId]);

  const handleDismantleSpareRelic = useCallback(() => {
    if (!result.unlockedRelicId || !onSalvageDuplicateRelic || dismantleStage !== 'none') {
      return;
    }
    const baseBio = biomassAfterRoll + manualRelicSalvagedBio;
    const awarded = onSalvageDuplicateRelic(result.unlockedRelicId);
    if (awarded <= 0) return;
    getSharedAudio().playSelect();
    getSharedHaptics().uiTap();
    setDismantleStage('scanning');
    const t1 = setTimeout(() => {
      setDismantleStage('shattering');
      getSharedHaptics().place();
    }, 460);
    const t2 = setTimeout(() => {
      setManualRelicSalvagedBio((prev) => prev + awarded);
      setDismantleStage('salvaged');
      fireBiomassBurst(baseBio, awarded);
    }, 760);
    timersRef.current.push(t1, t2);
  }, [
    result.unlockedRelicId,
    onSalvageDuplicateRelic,
    dismantleStage,
    biomassAfterRoll,
    manualRelicSalvagedBio,
    fireBiomassBurst,
  ]);

  // Trigger post-reveal Biomass burst OR unique duplicate dismantle sequence
  useEffect(() => {
    if (phase !== 'revealed' || burstStartedRef.current) return;
    burstStartedRef.current = true;
    const award = result.totalBiomassAwarded;
    const baseBio = Math.max(0, biomassAfterRoll - award);

    const shouldAutoDismantle =
      result.isDuplicate &&
      award > 0 &&
      result.rewardKind !== 'biomass' &&
      !skippedRef.current;

    if (shouldAutoDismantle) {
      setDismantleStage('showcase');
      const tScan = setTimeout(() => {
        setDismantleStage('scanning');
        getSharedAudio().playSelect();
      }, 520);
      const tShatter = setTimeout(() => {
        setDismantleStage('shattering');
        getSharedHaptics().place();
      }, 980);
      const tBurst = setTimeout(() => {
        setDismantleStage('salvaged');
        fireBiomassBurst(baseBio, award);
      }, 1280);
      timersRef.current.push(tScan, tShatter, tBurst);
      return;
    }

    if (result.isDuplicate && award > 0 && result.rewardKind !== 'biomass') {
      setDismantleStage('salvaged');
    }
    if (award > 0) {
      const id = setTimeout(
        () => {
          fireBiomassBurst(baseBio, award);
        },
        skippedRef.current ? 40 : 220
      );
      timersRef.current.push(id);
    } else {
      setDisplayedBiomass(biomassAfterRoll);
    }
  }, [phase, biomassAfterRoll, result, fireBiomassBurst]);

  // Unified 60fps Audio-Clock-Driven Reveal & Ballistic Physics Controller
  useEffect(() => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.stopAllCrateAudio(0);
    audio.setCrateAudioDucking(true);
    const reducedMotion = readReducedMotion();
    const revealCue = CRATE_AUDIO_CUES.reveals[result.tierId];
    const rouletteDur = CRATE_AUDIO_CUES.roulette.cutoffMsByTier[result.tierId];

    // Pre-buffer roulette & rolled rarity reveal clip immediately so beat-tick handoff has zero decode gap
    audio.preloadCrateClip(CRATE_AUDIO_CUES.roulette.src);
    audio.preloadCrateClip(revealCue.src);

    skippedRef.current = false;
    burstStartedRef.current = false;
    setBurst(null);
    setDismantleStage('none');
    setManualRelicSalvagedBio(0);
    setDisplayedBiomass(Math.max(0, biomassAfterRoll - result.totalBiomassAwarded));
    setPhase('arming');
    setArmLocked(false);
    setArmedLedCount(0);
    setMusicSwitchPulseKey(0);
    setShearBurstStage(0);
    setBounceDustKey(0);
    setGlowTierId('t1');
    setBuildBanner('Arming Supply Seal…');

    let disposed = false;
    let stage: CrateRevealPhase = 'arming';
    let armHandle: CrateAudioHandle | null = null;
    let rouletteHandle: CrateAudioHandle | null = null;
    let revealHandle: CrateAudioHandle | null = null;

    const armStartWallMs = performance.now();
    let lastFrameWallMs = armStartWallMs;
    let armLockTriggered = false;
    let armLockWallMs = 0;
    let lastLedCount = 0;

    let rouletteStartWallMs = 0;
    let rouletteNextColorWallMs = 0;
    let rouletteColorIdx = 0;
    let rouletteTickCursor = 0;
    let rouletteTickFlash = 0;

    let revealStartWallMs = 0;
    let switchImpulse = 0;
    let lastShearedStage = 0;
    let fakeoutPeakAnnounced = false;
    let fakeoutDipAnnounced = false;

    let detonationStartWallMs = 0;
    let revealStageDispatched = false;
    let bounceDustDispatched = false;
    let slabBodies: SlabBallisticBody[] = [];

    armHandle = audio.playCrateClip(CRATE_AUDIO_CUES.arm.src, { volumeScale: 0.92 });

    const tick = (now: number) => {
      if (disposed || skippedRef.current) return;
      const dt = Math.min(0.033, Math.max(0.001, (now - lastFrameWallMs) / 1000));
      lastFrameWallMs = now;
      const halfPx = crate3dRef.current?.getHalfSizePx() ?? 84;

      if (stage === 'arming') {
        const elapsed = armHandle?.isPlaying()
          ? armHandle.getCurrentTimeMs()
          : now - armStartWallMs;
        const env = sampleCrateAudioEnvelope('arm', elapsed);
        const pArm = Math.min(1, elapsed / CRATE_AUDIO_CUES.arm.peak2LockInMs);

        const targetLeds =
          elapsed >= 1340 ? 4 : elapsed >= 940 ? 3 : elapsed >= 520 ? 2 : elapsed >= 140 ? 1 : 0;
        if (targetLeds > lastLedCount) {
          lastLedCount = targetLeds;
          setArmedLedCount(targetLeds);
        }

        if (!armLockTriggered && elapsed >= CRATE_AUDIO_CUES.arm.peak2LockInMs) {
          armLockTriggered = true;
          armLockWallMs = now;
          lastLedCount = 4;
          setArmedLedCount(4);
          setArmLocked(true);
          setBuildBanner('Hydraulic Latches Engaged…');
          getSharedHaptics().place();
        }

        const lockAge = armLockTriggered ? now - armLockWallMs : -1;
        const clampRecoilY =
          lockAge >= 0 && !reducedMotion
            ? Math.exp(-lockAge / 110) * Math.cos(lockAge * 0.045) * 5.2
            : 0;
        const microAmp = armLockTriggered || reducedMotion ? 0 : (0.25 + env.low * 0.65) * pArm;
        const sx = Math.sin(now * 0.032) * microAmp;
        const sy = Math.cos(now * 0.04) * microAmp * 0.55 + clampRecoilY;
        const zoom = reducedMotion ? 1 : (armLockTriggered ? 0.962 : 0.988) + pArm * 0.024;
        const gap = armLockTriggered ? 0.25 : 0.65 + env.low * 0.45;

        const specs = getTierSpotlightSpecs('t1');
        const spotOp = armLockTriggered ? 0.54 + env.rms * 0.14 : 0.34 + env.rms * 0.18;
        const beamOps = { 'spot-0': spotOp };

        crate3dRef.current?.updateFrame({
          cubeTransform: `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0) scale(${zoom.toFixed(3)}) rotateX(${(-22 + sy * 0.35).toFixed(2)}deg) rotateY(${(32 + sx * 0.42).toFixed(2)}deg) rotateZ(0.00deg)`,
          slabTransforms: buildClampedSlabTransforms(halfPx, gap, 0),
          disableSlabTransition: true,
          coreOpacity: 0.72,
          beamOpacities: beamOps,
          beamScaleY: { 'spot-0': 1 },
          floorPoolOpacity: spotOp * 0.88,
          floorPoolScale: 0.96 + env.low * 0.08,
          lighting: computeLiveSurfaceLighting(
            specs,
            beamOps,
            -45,
            45,
            env.rms,
            env.low,
            env.high,
            env.bassPunch,
            0.2 + env.rms * 0.15,
            -38 + pArm * 26,
            1
          ),
        });

        if (armLockTriggered && now - armLockWallMs >= CRATE_AUDIO_CUES.arm.armPostLockMs) {
          stage = 'roulette';
          rouletteStartWallMs = now;
          rouletteNextColorWallMs = now;
          rouletteTickCursor = 0;
          setPhase('roulette');
          setBuildBanner('Decrypting Manifest…');
          rouletteHandle = audio.playCrateClip(CRATE_AUDIO_CUES.roulette.src, {
            loop: true,
            volumeScale: 0.88,
          });
        }
      } else if (stage === 'roulette') {
        const elapsed = rouletteHandle?.isPlaying()
          ? rouletteHandle.getCurrentTimeMs()
          : now - rouletteStartWallMs;
        const env = sampleCrateAudioEnvelope('roulette', elapsed);
        const p = Math.min(1, elapsed / Math.max(1, rouletteDur));

        while (
          rouletteTickCursor < ROULETTE_BEAT_TICKS_MS.length &&
          elapsed >= ROULETTE_BEAT_TICKS_MS[rouletteTickCursor]
        ) {
          rouletteTickCursor++;
          rouletteTickFlash = 1;
        }
        rouletteTickFlash = Math.max(0, rouletteTickFlash - dt * 6.5);

        if (elapsed >= rouletteDur) {
          // Tight beat-tick crossfade (80ms) -> Frame-0 Music Switch Impact!
          rouletteHandle?.stop(CRATE_AUDIO_CUES.handoffCrossfadeMs);
          revealHandle = audio.playCrateClip(revealCue.src, {
            volumeScale: 0.95,
            fadeInMs: CRATE_AUDIO_CUES.handoffCrossfadeMs,
          });
          audio.playCrateSealSnap(Number(result.tierId.slice(1)) || 1);
          getSharedHaptics().place();

          stage = 'locked';
          revealStartWallMs = now;
          switchImpulse = 1;
          setGlowTierId(result.tierId);
          setPhase('locked');
          setMusicSwitchPulseKey((k) => k + 1);
          setBuildBanner(`${tierDef.rarity} Signal Locked`);
        } else {
          if (now >= rouletteNextColorWallMs) {
            rouletteColorIdx = (rouletteColorIdx + 1) % SUPPLY_CRATE_TIERS.length;
            setGlowTierId(SUPPLY_CRATE_TIERS[rouletteColorIdx].id);
            const stepMs = 70 + Math.pow(p, 2.35) * 250;
            rouletteNextColorWallMs = now + stepMs;
            if (p > 0.72) {
              audio.playSelect();
            }
          }

          const tremor = reducedMotion ? 0 : 0.45 + p * 1.1 + rouletteTickFlash * 0.55;
          const sx = Math.sin(now * 0.044) * tremor;
          const sy = Math.cos(now * 0.056) * tremor * 0.6 - rouletteTickFlash * (reducedMotion ? 0 : 1.8);
          const srot = Math.sin(now * 0.032) * tremor * 0.22;
          const zoom = reducedMotion ? 1 : 1.012 + p * 0.034 + rouletteTickFlash * 0.014;
          const gap = 0.8 + env.low * 1.3 + rouletteTickFlash * 0.7;

          const specs = getTierSpotlightSpecs('t1');
          const spotOp = Math.min(0.92, 0.58 + env.rms * 0.24 + rouletteTickFlash * 0.14);
          const beamOps = { 'spot-0': spotOp };
          const sheenX = -46 + ((rouletteTickCursor % 5) / 4) * 92;

          crate3dRef.current?.updateFrame({
            cubeTransform: `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0) scale(${zoom.toFixed(3)}) rotateX(${(-22 + sy * 0.35).toFixed(2)}deg) rotateY(${(32 + sx * 0.42).toFixed(2)}deg) rotateZ(${(srot * 0.28).toFixed(2)}deg)`,
            slabTransforms: buildClampedSlabTransforms(halfPx, gap, 0),
            disableSlabTransition: true,
            coreOpacity: 0.78,
            beamOpacities: beamOps,
            beamScaleY: { 'spot-0': 1 },
            floorPoolOpacity: spotOp * 0.92,
            floorPoolScale: 0.98 + rouletteTickFlash * 0.09 + env.low * 0.06,
            lighting: computeLiveSurfaceLighting(
              specs,
              beamOps,
              -45,
              45,
              env.rms,
              env.low,
              env.high,
              Math.max(env.bassPunch, rouletteTickFlash * 0.6),
              0.24 + p * 0.16,
              sheenX,
              1
            ),
          });
        }
      }

      if (stage === 'locked' || stage === 'building') {
        const elapsedMs = revealHandle?.isPlaying()
          ? revealHandle.getCurrentTimeMs()
          : now - revealStartWallMs;
        switchImpulse = Math.max(0, switchImpulse - dt * 3.1);

        if (stage === 'locked' && elapsedMs >= Math.min(360, revealCue.dropRevealMs * 0.45)) {
          stage = 'building';
          setPhase('building');
          setBuildBanner(
            result.tierId === 't5'
              ? 'Mythic Surge Building…'
              : result.tierId === 't4'
                ? 'Black-Site Override…'
                : 'Breaching Containment…'
          );
        }

        if (
          revealCue.fakeoutPeakMs &&
          !fakeoutPeakAnnounced &&
          elapsedMs >= revealCue.fakeoutPeakMs
        ) {
          fakeoutPeakAnnounced = true;
          setBuildBanner('Re-Calibrating… HOLD!');
          getSharedHaptics().place();
        } else if (
          !revealCue.fakeoutPeakMs &&
          revealCue.fakeoutDipStartMs &&
          !fakeoutDipAnnounced &&
          elapsedMs >= revealCue.fakeoutDipStartMs
        ) {
          fakeoutDipAnnounced = true;
          setBuildBanner('Containment Critical… HOLD!');
          getSharedHaptics().uiTap();
        }

        const bStage = computeCrateBreakApartStage(result.tierId, elapsedMs, reducedMotion);

        if (
          !bStage.isDropFrame &&
          bStage.detachedPanels > lastShearedStage &&
          bStage.detachedPanels <= 3
        ) {
          lastShearedStage = bStage.detachedPanels;
          setShearBurstStage(bStage.detachedPanels);
          audio.playCrateBoltShear(bStage.detachedPanels);
          getSharedHaptics().uiTap();
        }

        if (shouldTriggerCrateDrop(result.tierId, elapsedMs)) {
          // Exact Audio-Synced Drop -> 48ms Hit-Stop + 60fps Ballistic 3D Slab Launch!
          stage = 'detonating';
          detonationStartWallMs = now;
          revealStageDispatched = false;
          bounceDustDispatched = false;
          slabBodies = createInitialBallisticSlabs(halfPx, bStage.seamGapPx, result.tierId);
          setShearBurstStage(4);
          setBounceDustKey((k) => k + 1);
          setPhase('detonating');
          setBuildBanner(`${tierDef.rarity} Breach!`);
          getSharedHaptics().synergyBurst();
        } else {
          const dipLightMult = bStage.inFakeoutDip
            ? Math.max(0.14, 1 - bStage.fakeoutDipDepth * 0.84)
            : 1;

          const specs = getTierSpotlightSpecs(result.tierId);
          const beamOps: Record<string, number> = {};
          const beamScales: Record<string, number> = {};
          for (const beam of specs) {
            const ignited = isSpotlightBeamIgnited(beam, stage, bStage.progress);
            const rawOp = !ignited
              ? 0
              : Math.min(
                  1,
                  (0.68 +
                    bStage.rms * 0.24 +
                    bStage.low * 0.14 +
                    switchImpulse * 0.24) *
                    dipLightMult
                );
            beamOps[beam.id] = rawOp;
            beamScales[beam.id] = ignited ? 1 : 0.88;
          }

          // T5 wide-sweeping off-screen side beams cross directly through crate center (-28°..-62° & +28°..+62°)
          const sweepPhase = elapsedMs * 0.0024;
          const sweepAmp = reducedMotion ? 0 : bStage.inFakeoutDip ? 3.5 : 17;
          const sweeperLeftDeg = -45 + Math.sin(sweepPhase) * sweepAmp;
          const sweeperRightDeg = 45 + Math.sin(sweepPhase + 1.15) * sweepAmp;

          // Frame-0 Music Switch damped spring recoil + bass-kick envelope tremor
          const recoilDropY = reducedMotion
            ? 0
            : switchImpulse * Math.cos((1 - switchImpulse) * 9.5) * 7.5;
          const amp = bStage.shakeAmpPx;
          const sx = Math.sin(now * 0.056) * amp;
          const sy = Math.cos(now * 0.072) * amp * 0.72 + recoilDropY;
          const srot = Math.sin(now * 0.044) * amp * 0.34;
          const zoom = reducedMotion
            ? 1
            : 1.035 +
              bStage.progress * 0.042 +
              bStage.bassPunch * 0.022 +
              switchImpulse * 0.045;

          const sheenX =
            switchImpulse > 0.05
              ? -60 + (1 - switchImpulse) * 120
              : Math.sin(sweepPhase * 1.35) * 48 + bStage.high * 12;

          const corePulse = 1 + bStage.low * 0.06 + bStage.bassPunch * 0.08;

          crate3dRef.current?.updateFrame({
            cubeTransform: `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0) scale(${zoom.toFixed(3)}) rotateX(${(-22 + sy * 0.35).toFixed(2)}deg) rotateY(${(32 + sx * 0.42).toFixed(2)}deg) rotateZ(${(srot * 0.28).toFixed(2)}deg)`,
            slabTransforms: buildClampedSlabTransforms(
              halfPx,
              bStage.seamGapPx,
              bStage.detachedPanels
            ),
            disableSlabTransition: true,
            coreTransform: `scale3d(${corePulse.toFixed(3)}, ${corePulse.toFixed(3)}, ${corePulse.toFixed(3)})`,
            coreOpacity: Math.min(1, 0.74 + bStage.crackGlow * 0.26),
            beamOpacities: beamOps,
            beamScaleY: beamScales,
            sweeperLeftDeg,
            sweeperRightDeg,
            floorPoolOpacity: Math.min(
              1,
              (0.76 + bStage.rms * 0.2 + switchImpulse * 0.16) * dipLightMult
            ),
            floorPoolScale: 1 + bStage.low * 0.12 + bStage.bassPunch * 0.08,
            lighting: computeLiveSurfaceLighting(
              specs,
              beamOps,
              sweeperLeftDeg,
              sweeperRightDeg,
              bStage.rms,
              bStage.low,
              bStage.high,
              Math.max(bStage.bassPunch, switchImpulse * 0.8),
              bStage.crackGlow,
              sheenX,
              dipLightMult
            ),
          });
        }
      }

      if (stage === 'detonating' || stage === 'revealed') {
        const detAgeMs = now - detonationStartWallMs;
        const hitStopMs = reducedMotion ? 0 : HIT_STOP_DURATION_MS;
        const specs = getTierSpotlightSpecs(result.tierId);
        const postDropElapsed = revealHandle?.isPlaying()
          ? revealHandle.getCurrentTimeMs()
          : revealCue.dropRevealMs + detAgeMs;
        const env = sampleCrateAudioEnvelope(result.tierId, postDropElapsed);

        const beamOps: Record<string, number> = {};
        const beamScales: Record<string, number> = {};
        const settleFade = Math.max(0.84, 1 - Math.min(1, detAgeMs / 900) * 0.14);
        for (const beam of specs) {
          beamOps[beam.id] = Math.min(1, settleFade + env.rms * 0.12);
          beamScales[beam.id] = 1;
        }
        const sweeperLeftDeg = reducedMotion ? -45 : -45 + Math.sin(now * 0.0018) * 11;
        const sweeperRightDeg = reducedMotion ? 45 : 45 + Math.sin(now * 0.0018 + 1.1) * 11;

        if (reducedMotion) {
          const settledSlabs: Partial<Record<CrateSlabFaceId, string>> = {};
          for (const face of ALL_CRATE_FACES) {
            settledSlabs[face] = FACE_FLOOR_REST_TRANSFORM[face];
          }
          crate3dRef.current?.updateFrame({
            cubeTransform:
              'translate3d(0px, 0px, 0) scale(1.000) rotateX(-22.00deg) rotateY(32.00deg) rotateZ(0.00deg)',
            slabTransforms: settledSlabs,
            disableSlabTransition: true,
            coreOpacity: 0,
            beamOpacities: beamOps,
            beamScaleY: beamScales,
            sweeperLeftDeg,
            sweeperRightDeg,
            floorPoolOpacity: 0.9,
            floorPoolScale: 1.04,
            lighting: computeLiveSurfaceLighting(
              specs,
              beamOps,
              sweeperLeftDeg,
              sweeperRightDeg,
              env.rms,
              env.low,
              env.high,
              env.bassPunch,
              0.42,
              10,
              1
            ),
          });
          stage = 'revealed';
          setPhase('revealed');
          return;
        }

        const slabTransforms: Partial<Record<CrateSlabFaceId, string>> = {};
        let allResting = detAgeMs > hitStopMs;

        if (detAgeMs <= hitStopMs) {
          // 48ms tactile hit-stop: hold strained slabs taut at peak tension right before outward blast
          for (const b of slabBodies) {
            slabTransforms[b.face] = formatBallisticSlabTransform(b);
          }
          allResting = false;
        } else {
          const s = halfPx / 84;
          const gravity = 1480 * s;
          const floorY = halfPx * 0.95;

          for (const b of slabBodies) {
            if (!b.landed) {
              b.vy += gravity * dt;
              b.x += b.vx * dt;
              b.y += b.vy * dt;
              b.z += b.vz * dt;
              b.rx += b.wrx * dt;
              b.ry += b.wry * dt;
              b.rz += b.wrz * dt;
              b.scale += (b.targetScale - b.scale) * Math.min(1, dt * 4.2);

              if (b.y >= floorY && b.vy > 0) {
                b.y = floorY;
                if (!b.bounced) {
                  // First floor collision: damped physical bounce + metallic floor thud + secondary dust puff!
                  b.bounced = true;
                  b.vy = -b.vy * SLAB_BOUNCE_RESTITUTION;
                  b.vx *= 0.54;
                  b.vz *= 0.54;
                  b.rx = b.targetFloorRx - (b.targetFloorRx >= 0 ? 14 : -14);
                  b.wrx = b.targetFloorRx >= 0 ? 64 : -64;
                  b.wry *= 0.25;
                  b.wrz *= 0.48;
                  audio.playCrateFloorBounce(TIER_BLAST_SCALE[result.tierId] * 0.85);
                  if (!bounceDustDispatched) {
                    bounceDustDispatched = true;
                    setBounceDustKey((k) => k + 1);
                  }
                } else {
                  b.vy = 0;
                  b.landed = true;
                  b.rx = b.targetFloorRx;
                  b.wrx = 0;
                  b.wry = 0;
                }
              }
              allResting = false;
            } else {
              // Post-bounce floor friction slide to rest around the perimeter
              const friction = Math.exp(-9.5 * dt);
              b.vx *= friction;
              b.vz *= friction;
              b.wrz *= Math.exp(-10.5 * dt);
              b.x += b.vx * dt;
              b.z += b.vz * dt;
              b.rz += b.wrz * dt;
              b.rx += (b.targetFloorRx - b.rx) * Math.min(1, dt * 14);
              b.scale += (b.targetScale - b.scale) * Math.min(1, dt * 9);
              if (Math.hypot(b.vx, b.vz) > 1.2 || Math.abs(b.wrz) > 0.8) {
                allResting = false;
              }
            }
            slabTransforms[b.face] = formatBallisticSlabTransform(b);
          }
        }

        if (!revealStageDispatched && detAgeMs >= hitStopMs + REVEAL_STAGE_DELAY_MS) {
          revealStageDispatched = true;
          stage = 'revealed';
          setPhase('revealed');
        }

        const flightAge = Math.max(0, detAgeMs - hitStopMs);
        const coreOpacity = Math.max(0, 1 - flightAge / 170);
        const blastCameraKick =
          detAgeMs <= hitStopMs
            ? 1.07
            : 1 + Math.exp(-flightAge / 180) * 0.055;

        crate3dRef.current?.updateFrame({
          cubeTransform: `translate3d(0px, 0px, 0) scale(${blastCameraKick.toFixed(3)}) rotateX(-22.00deg) rotateY(32.00deg) rotateZ(0.00deg)`,
          slabTransforms,
          disableSlabTransition: true,
          coreOpacity,
          beamOpacities: beamOps,
          beamScaleY: beamScales,
          sweeperLeftDeg,
          sweeperRightDeg,
          floorPoolOpacity: Math.min(1, 0.88 + env.rms * 0.12),
          floorPoolScale: 1.04 + env.low * 0.08,
          lighting: computeLiveSurfaceLighting(
            specs,
            beamOps,
            sweeperLeftDeg,
            sweeperRightDeg,
            env.rms,
            env.low,
            env.high,
            env.bassPunch,
            0.48,
            Math.sin(now * 0.002) * 32,
            1
          ),
        });

        if (allResting && revealStageDispatched) {
          return;
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      clearTimers();
      cancelRaf();
      audio.stopAllCrateAudio(60);
      audio.setCrateAudioDucking(false);
    };
  }, [
    result,
    tierDef.rarity,
    biomassAfterRoll,
    clearTimers,
    cancelRaf,
  ]);

  const activeTierDisplay = useMemo(
    () => SUPPLY_CRATE_TIER_BY_ID[glowTierId],
    [glowTierId]
  );

  const relicDef = result.unlockedRelicId
    ? BLACK_MARKET_RELIC_BY_ID[result.unlockedRelicId]
    : null;
  const isDuplicateRelicWaiting =
    result.rewardKind === 'relic' &&
    result.isDuplicate &&
    result.salvageBiomass === 0 &&
    manualRelicSalvagedBio === 0;
  const relicSalvageVal = relicDef ? getRelicSalvageValue(relicDef.id) : 0;
  const canUseStashNext = openedFromStash && stashedCount > 0;
  const showAsSalvagedBiomass =
    dismantleStage === 'salvaged' &&
    (result.totalBiomassAwarded > 0 || manualRelicSalvagedBio > 0);
  const effectiveBiomassSpriteResult: SupplyCrateRollResult =
    manualRelicSalvagedBio > 0
      ? { ...result, totalBiomassAwarded: manualRelicSalvagedBio }
      : result;

  return (
    <div
      data-testid="crate-reveal-modal"
      data-phase={phase}
      style={{ '--crate-glow': tierDef.cssVar } as React.CSSProperties}
      role="dialog"
      aria-modal="true"
      aria-label={`${tierDef.name} Supply Crate Reveal`}
      className="fixed inset-0 z-50 overflow-hidden flex flex-col justify-between p-3 sm:p-5 sf-crate-reveal-backdrop"
    >
      {/* Shared Curved Bezier Biomass Salvage Orbs */}
      <BiomassOrbBurst
        burst={burst}
        targetRef={pillRef}
        onOrbLand={handleOrbLand}
        onComplete={handleBurstComplete}
      />

      {/* Top Bar: Tier Pill + Live Biomass Counter + SKIP >> */}
      <div className="flex items-center justify-between gap-2 max-w-xl w-full mx-auto z-20">
        <div
          style={{
            borderColor: activeTierDisplay.cssBorderVar,
            backgroundColor: activeTierDisplay.cssSoftVar,
            color: activeTierDisplay.cssVar,
          }}
          className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border text-xs font-extrabold uppercase tracking-wider shadow-sm transition-colors duration-200"
        >
          <Package className="w-4 h-4 shrink-0" />
          <span>
            {phase === 'arming' || phase === 'roulette'
              ? 'Supply Crate'
              : `${tierDef.code} · ${tierDef.name}`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div
            ref={pillRef}
            data-testid="crate-reveal-biomass-pill"
            className={`inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-[var(--sf-success-border)] bg-[var(--sf-surface-2)] text-[var(--sf-bio-text)] font-mono-num text-sm font-extrabold shadow-sm ${
              pillPop ? 'sf-biomass-pill-pop' : ''
            }`}
            title={`Before: ${biomassBeforeRoll.toLocaleString()} Biomass`}
          >
            <Dna className="w-4 h-4 shrink-0" />
            <span>{formatCompactBiomass(displayedBiomass)}</span>
          </div>

          {phase !== 'revealed' && (
            <button
              type="button"
              data-testid="crate-skip-btn"
              onClick={handleSkip}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[48px] rounded-xl border border-[var(--sf-accent-border)] bg-[var(--sf-surface-2)] hover:bg-[var(--sf-accent)] hover:text-[var(--sf-accent-fg)] text-[var(--sf-accent-text)] text-xs font-extrabold uppercase tracking-wider shadow-sm transition-colors"
            >
              <span>SKIP &gt;&gt;</span>
              <FastForward className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* Persistent In-Scene 3D Stage (6 extruded slabs blast outward, bounce off floor & slide to rest!) */}
      <div
        onClick={phase !== 'revealed' ? handleSkip : undefined}
        className={`flex-1 flex flex-col items-center justify-center w-full max-w-xl mx-auto py-2 relative ${
          phase !== 'revealed' ? 'cursor-pointer select-none' : ''
        }`}
      >
        <div
          ref={stageCenterRef}
          className="relative flex items-center justify-center"
        >
          <IndustrialCrate3D
            ref={crate3dRef}
            size="lg"
            phase={phase}
            glowTierId={glowTierId}
            rolledTierId={result.tierId}
            armLocked={armLocked}
            armedLedCount={armedLedCount}
            musicSwitchPulseKey={musicSwitchPulseKey}
            shearBurstStage={shearBurstStage}
            bounceDustKey={bounceDustKey}
          />

          {/* In-Scene Rising 3D Reward Showcase */}
          {phase === 'revealed' && (
            <div
              data-testid="crate-revealed-stage"
              data-dismantle-stage={dismantleStage}
              className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none"
            >
              <div className="sf-reward-stage-rise -translate-y-6">
                <div className="relative sf-reward-hover-3d flex items-center justify-center">
                  {(dismantleStage === 'showcase' || dismantleStage === 'scanning') && (
                    <>
                      <div className="absolute -inset-3 pointer-events-none">
                        <span className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-[var(--sf-danger-text)]" />
                        <span className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-[var(--sf-danger-text)]" />
                        <span className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-[var(--sf-danger-text)]" />
                        <span className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-[var(--sf-danger-text)]" />
                      </div>
                      <span className="absolute -top-9 whitespace-nowrap px-2 py-0.5 rounded-full border border-[var(--sf-danger-border)] bg-[var(--sf-danger-soft)] text-[var(--sf-danger-text)] text-[10px] font-extrabold uppercase tracking-wider">
                        {dismantleStage === 'scanning' ? 'Dismantling…' : 'Duplicate Detected'}
                      </span>
                    </>
                  )}

                  {dismantleStage === 'scanning' && (
                    <div aria-hidden="true" className="sf-dismantle-laser" />
                  )}

                  {dismantleStage === 'shattering' &&
                    SHARD_TRANSFORMS.map((tx, idx) => (
                      <div
                        key={idx}
                        aria-hidden="true"
                        className="sf-dismantle-shard"
                        style={{ transform: tx, opacity: 0.25 }}
                      />
                    ))}

                  {dismantleStage !== 'shattering' && (
                    <div className={dismantleStage === 'scanning' ? 'sf-dismantle-glitch' : ''}>
                      <CrateRewardSprite
                        result={effectiveBiomassSpriteResult}
                        showAsBiomassSalvage={showAsSalvagedBiomass}
                        size={118}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Floating Minimal Readout Strip Directly Below Rubble */}
        {phase !== 'revealed' ? (
          <div className="mt-3 text-center space-y-1 z-20">
            <p className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-[var(--sf-text)]">
              {buildBanner}
            </p>
            <p className="text-xs text-[var(--sf-text-muted)]">
              Tap anywhere or press SKIP &gt;&gt; to reveal immediately
            </p>
          </div>
        ) : (
          <div className="mt-2 w-full text-center space-y-2 z-20 px-2">
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold uppercase tracking-wider"
              style={{
                backgroundColor: tierDef.cssSoftVar,
                borderColor: tierDef.cssBorderVar,
                color: tierDef.cssVar,
              }}
            >
              <Sparkles className="w-3 h-3" />
              <span>
                {result.pityTriggered ? 'Pity Guarantee · ' : ''}
                {tierDef.rarity} · {tierDef.name}
              </span>
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--sf-text)] leading-tight">
              {manualRelicSalvagedBio > 0
                ? `+${manualRelicSalvagedBio.toLocaleString()} Salvaged Biomass`
                : result.title}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--sf-text-secondary)] max-w-md mx-auto">
              {manualRelicSalvagedBio > 0
                ? `Spare ${result.title} dismantled · 1 copy kept safely in Relic Vault.`
                : result.subtitle}
            </p>

            {/* Compact Inline Reward Pills */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
              {(result.xpAwarded ?? 0) > 0 && (
                <span
                  data-testid="crate-xp-reward-pill"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--sf-accent-border)] bg-[var(--sf-accent-soft)] text-[var(--sf-accent-text)] font-mono-num text-xs font-extrabold"
                >
                  +{result.xpAwarded!.toLocaleString()} XP
                  {result.leveledUp
                    ? ` · Lv ${result.accountLevelBefore} → ${result.accountLevelAfter} LEVEL UP!`
                    : result.accountLevelAfter
                      ? ` · Lv ${result.accountLevelAfter}`
                      : ''}
                </span>
              )}

              {(result.totalBiomassAwarded > 0 || manualRelicSalvagedBio > 0) && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--sf-success-border)] bg-[var(--sf-success-soft)] text-[var(--sf-bio-text)] font-mono-num text-xs font-extrabold">
                  <Dna className="w-3.5 h-3.5" />
                  +{(result.totalBiomassAwarded + manualRelicSalvagedBio).toLocaleString()} Biomass
                </span>
              )}

              {result.secondaryReward && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--sf-warning-border)] bg-[var(--sf-warning-soft)] text-[var(--sf-warning-text)] text-xs font-bold">
                  Bonus: {result.secondaryReward.title}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Floating Action Strip (48px+ targets, above foreground spotlight haze) */}
      <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 max-w-xl w-full mx-auto z-20 pt-2">
        {phase === 'revealed' && isDuplicateRelicWaiting && onSalvageDuplicateRelic && relicDef && (
          <button
            type="button"
            data-testid="crate-dismantle-relic-btn"
            disabled={dismantleStage !== 'none'}
            onClick={handleDismantleSpareRelic}
            className="px-4 min-h-[48px] rounded-xl border border-[var(--sf-success-border)] bg-[var(--sf-success-soft)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-bio-text)] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5"
          >
            <Recycle className="w-4 h-4 shrink-0" />
            <span>Dismantle Spare (+{formatCompactBiomass(relicSalvageVal)})</span>
          </button>
        )}

        {phase === 'revealed' && relicDef && onEquipRelic && (
          <button
            type="button"
            data-testid="crate-equip-relic-btn"
            onClick={() => onEquipRelic(relicDef.id)}
            className="px-4 min-h-[48px] rounded-xl border border-[var(--sf-secondary-border)] bg-[var(--sf-secondary-soft)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-secondary-text)] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5"
          >
            {isRelicEquipped ? <Check className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
            <span>{isRelicEquipped ? 'Equipped' : 'Equip Relic'}</span>
          </button>
        )}

        {phase === 'revealed' && onOpenAnother && (
          <button
            type="button"
            disabled={!canOpenAnother && !canUseStashNext}
            onClick={() => onOpenAnother(result.tierId)}
            className={`px-4 min-h-[48px] rounded-xl border text-xs sm:text-sm font-extrabold transition-colors ${
              canOpenAnother || canUseStashNext
                ? 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-text)]'
                : 'bg-[var(--sf-surface-2)]/50 border-[var(--sf-border)] text-[var(--sf-text-dim)] cursor-not-allowed'
            }`}
          >
            {canUseStashNext
              ? `Open Stashed (${stashedCount} left)`
              : `Open Another (${formatCompactBiomass(SINGLE_SUPPLY_CRATE_COST)} Bio)`}
          </button>
        )}

        <button
          type="button"
          data-testid="crate-done-btn"
          onClick={finishAndClose}
          className="px-5 min-h-[48px] rounded-xl border border-[var(--sf-accent)] bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] text-sm font-extrabold inline-flex items-center justify-center gap-1.5"
        >
          {phase === 'revealed' ? (
            <>
              <Check className="w-4 h-4" />
              <span>Done</span>
            </>
          ) : (
            <>
              <X className="w-4 h-4" />
              <span>Close</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
