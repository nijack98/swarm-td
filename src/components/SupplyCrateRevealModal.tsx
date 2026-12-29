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
  TierSpotlightBeamSpec,
  computeCrateBreakApartStage,
  getTierSpotlightProfile,
  getTierSpotlightSpecs,
  isSpotlightBeamIgnited,
  sampleCrateAudioEnvelope,
  shouldTriggerCrateDrop,
} from '../config/crateAudio';
import {
  CRATE_REEL_AUDIO_FADE_IN_MS,
  CRATE_REEL_AUDIO_SKIP_FADE_MS,
  CRATE_REEL_LOCK_HOLD_MS,
  CRATE_REEL_PLAYBACK_RATE_MAX,
  CRATE_REEL_PROMOTE_MS,
  CrateRouletteStrip,
  computeReelAudioGainEnvelope,
  computeReelCrossingIndex,
  computeReelPlaybackRate,
  computeReelSlotUnitsAtTime,
  computeReelVelocityNorm,
  generateCrateRouletteStrip,
} from '../config/crateReel';
import {
  BLACK_MARKET_RELIC_BY_ID,
  SINGLE_SUPPLY_CRATE_COST,
  SUPPLY_CRATE_TIER_BY_ID,
  SupplyCrateRollResult,
  getRelicSalvageValue,
} from '../config/supplyCrates';
import { BlackMarketRelicId, SupplyCrateTierId } from '../config/types';
import { formatCompactBiomass } from '../config/upgrades';
import { AdminCrateTestConfig } from '../engine/adminMode';
import {
  CrateAudioHandle,
  RouletteReelAudioHandle,
  getSharedAudio,
} from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import { BiomassOrbBurst, BiomassOrbBurstRequest } from './BiomassOrbBurst';
import { CrateReelStrip, CrateReelStripHandle } from './CrateReelStrip';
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

type TimelineStage =
  | 'roulette'
  | 'reel-lock'
  | 'reel-promote'
  | 'locked'
  | 'building'
  | 'detonating'
  | 'revealed';

interface SupplyCrateRevealModalProps {
  result: SupplyCrateRollResult;
  adminMode?: boolean;
  adminCrateTestConfig?: AdminCrateTestConfig;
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

function tierIdToRank(tierId: SupplyCrateTierId): number {
  return Math.max(1, Math.min(5, Number(tierId.slice(1)) || 1));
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
  dipMultiplier: number,
  rimAccentBoost = 0
): CrateSurfaceLightingFrame {
  let topLight = 0.08 + rimAccentBoost * 0.32;
  let leftLight = 0.06 + rimAccentBoost * 0.24;
  let rightLight = 0.06 + rimAccentBoost * 0.24;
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
    (0.12 +
      rimAccentBoost * 0.18 +
      rms * 0.28 +
      high * 0.16 +
      sweeperCrossGlint * 0.36 +
      bassPunch * 0.18) *
      dipMultiplier
  );
  const faceCastOpacity = Math.min(
    0.48,
    (0.06 + totalLitBeams * 0.036 + rms * 0.13) * dipMultiplier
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
  adminMode = false,
  adminCrateTestConfig,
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
  const tierProfile = getTierSpotlightProfile(result.tierId);
  const [phase, setPhase] = useState<CrateRevealPhase>('roulette');
  const [armLocked, setArmLocked] = useState(true);
  const [armedLedCount, setArmedLedCount] = useState(4);
  const [musicSwitchPulseKey, setMusicSwitchPulseKey] = useState(0);
  const [shearBurstStage, setShearBurstStage] = useState(0);
  const [bounceDustKey, setBounceDustKey] = useState(0);
  const [glowTierId, setGlowTierId] = useState<SupplyCrateTierId>('t1');
  const [buildBanner, setBuildBanner] = useState<string>('Decrypting Supply Reel…');

  // Horizontal CS:GO Crate Reel state (`v0.17.2-alpha`)
  const [reelStrip, setReelStrip] = useState<CrateRouletteStrip>(() =>
    generateCrateRouletteStrip({
      winningTierId: result.tierId,
      adminMode,
      adminCrateTestConfig,
      reducedMotion: readReducedMotion(),
    })
  );
  const [reelVisible, setReelVisible] = useState(true);
  const [reelWindowIndex, setReelWindowIndex] = useState(reelStrip.startIndex);
  const [reelReticleTierId, setReelReticleTierId] = useState<SupplyCrateTierId>(
    reelStrip.slots[reelStrip.startIndex]?.tierId ?? 't1'
  );
  const [reelReticleLocked, setReelReticleLocked] = useState(false);
  const [reelHideWinnerSlot, setReelHideWinnerSlot] = useState(false);

  const [dismantleStage, setDismantleStage] = useState<DismantleStage>('none');
  const [manualRelicSalvagedBio, setManualRelicSalvagedBio] = useState(0);
  const [displayedBiomass, setDisplayedBiomass] = useState<number>(
    Math.max(0, biomassAfterRoll - result.totalBiomassAwarded)
  );
  const [pillPop, setPillPop] = useState(false);
  const [burst, setBurst] = useState<BiomassOrbBurstRequest | null>(null);

  const modalRootRef = useRef<HTMLDivElement | null>(null);
  const popupFrameRef = useRef<HTMLDivElement | null>(null);
  const topTierPillRef = useRef<HTMLDivElement | null>(null);
  const crate3dRef = useRef<IndustrialCrate3DHandle | null>(null);
  const crateReelRef = useRef<CrateReelStripHandle | null>(null);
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
    audio.stopAllCrateAudio(60);
    audio.clearMediaSessionState();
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
    if (phase === 'revealed') {
      const audio = getSharedAudio();
      audio.stopAllCrateAudio(CRATE_REEL_AUDIO_SKIP_FADE_MS);
      audio.clearMediaSessionState();
      return;
    }
    skippedRef.current = true;
    clearTimers();
    cancelRaf();
    const audio = getSharedAudio();
    // Fast ~80ms smooth ramp to 0 before stopping so SKIP >> never clicks or pops
    audio.stopAllCrateAudio(CRATE_REEL_AUDIO_SKIP_FADE_MS);
    audio.clearMediaSessionState();
    audio.setCrateAudioDucking(false);
    audio.playSelect();
    getSharedHaptics().uiTap();
    setReelVisible(false);
    setReelHideWinnerSlot(true);
    setArmLocked(true);
    setArmedLedCount(4);
    setGlowTierId(result.tierId);
    setShearBurstStage(0);

    if (popupFrameRef.current) {
      popupFrameRef.current.style.borderColor = tierDef.cssBorderVar;
    }
    if (topTierPillRef.current) {
      topTierPillRef.current.style.borderColor = tierDef.cssBorderVar;
      topTierPillRef.current.style.backgroundColor = tierDef.cssSoftVar;
      topTierPillRef.current.style.color = tierDef.cssVar;
    }

    const specs = getTierSpotlightSpecs(result.tierId);
    const settledBeams: Record<string, number> = {};
    const settledScaleY: Record<string, number> = {};
    const settledScaleX: Record<string, number> = {};
    for (const b of specs) {
      settledBeams[b.id] = tierProfile.peakBeamOpacity * 0.92;
      settledScaleY[b.id] = 1;
      settledScaleX[b.id] = tierProfile.coneWidthScale;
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
      glowTierColor: tierDef.cssVar,
      beamOpacities: settledBeams,
      beamScaleY: settledScaleY,
      beamScaleX: settledScaleX,
      sweeperLeftDeg: -42,
      sweeperRightDeg: 42,
      floorPoolOpacity: tierProfile.floorPoolPeak,
      floorPoolScale: 1.04,
      tierCoreGlowOpacity: tierProfile.coreGlowPeak * 0.86,
      tierCoreGlowScale: 1.04,
      mythicHaloOpacity: tierProfile.showMythicHalo ? 0.88 : 0,
      mythicHaloAngleDeg: 18,
      mythicHaloScale: 1.02,
      lockInFlashOpacity: 0,
      lighting: computeLiveSurfaceLighting(
        specs,
        settledBeams,
        -42,
        42,
        0.5,
        0.38,
        0.32,
        0,
        0.45,
        12,
        1,
        tierProfile.rimAccentBoost
      ),
    });

    setPhase('revealed');
  }, [clearTimers, cancelRaf, phase, result.tierId, tierDef, tierProfile]);

  // Strict background / visibilitychange / pagehide crate audio & MediaSession teardown
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onHiddenOrUnload = () => {
      if (typeof document !== 'undefined' && !document.hidden) return;
      const audio = getSharedAudio();
      audio.stopAllCrateAudio(0);
      audio.clearMediaSessionState();
      if (phase !== 'revealed') {
        handleSkip();
      }
    };
    const onPageHide = () => {
      const audio = getSharedAudio();
      audio.stopAllCrateAudio(0);
      audio.clearMediaSessionState();
    };
    document.addEventListener('visibilitychange', onHiddenOrUnload);
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', onPageHide);
    }
    return () => {
      document.removeEventListener('visibilitychange', onHiddenOrUnload);
      if (typeof window !== 'undefined') {
        window.removeEventListener('pagehide', onPageHide);
      }
    };
  }, [phase, handleSkip]);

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

  // Unified 60fps Continuous Eased Reel -> Tiered Volumetric Spotlights -> Ballistic Physics Controller
  useEffect(() => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.stopAllCrateAudio(0);
    audio.setCrateAudioDucking(true);
    const reducedMotion = readReducedMotion();
    const revealCue = CRATE_AUDIO_CUES.reveals[result.tierId];
    const winningTierRank = tierIdToRank(result.tierId);
    const profile = getTierSpotlightProfile(result.tierId);

    const nextStrip = generateCrateRouletteStrip({
      winningTierId: result.tierId,
      adminMode,
      adminCrateTestConfig,
      reducedMotion,
    });
    const startSlotTier = nextStrip.slots[nextStrip.startIndex]?.tierId ?? 't1';

    // Pre-decode Web Audio roulette buffer + pre-buffer rolled rarity reveal track
    audio.preloadRouletteReelBuffer(CRATE_AUDIO_CUES.roulette.src);
    audio.preloadCrateClip(revealCue.src);

    skippedRef.current = false;
    burstStartedRef.current = false;
    setBurst(null);
    setDismantleStage('none');
    setManualRelicSalvagedBio(0);
    setDisplayedBiomass(Math.max(0, biomassAfterRoll - result.totalBiomassAwarded));
    setReelStrip(nextStrip);
    setReelVisible(true);
    setReelWindowIndex(nextStrip.startIndex);
    setReelReticleTierId(startSlotTier);
    setReelReticleLocked(false);
    setReelHideWinnerSlot(false);

    // Start directly in horizontal scrolling reel (0ms dead wait)
    setPhase('roulette');
    setArmLocked(true);
    setArmedLedCount(4);
    setMusicSwitchPulseKey(0);
    setShearBurstStage(0);
    setBounceDustKey(0);
    setGlowTierId(startSlotTier);
    setBuildBanner('Decrypting Supply Reel…');

    let disposed = false;
    let stage: TimelineStage = 'roulette';
    let rouletteBedHandle: RouletteReelAudioHandle | null = null;
    let revealHandle: CrateAudioHandle | null = null;

    const rouletteStartWallMs = performance.now();
    let lastFrameWallMs = rouletteStartWallMs;
    let lastCrossedSlotIdx = nextStrip.startIndex;
    let currentCrossedTierId: SupplyCrateTierId = startSlotTier;
    let reticlePulse = 0;
    let lockInFlashPulse = 0;
    let landedSlotUnits = nextStrip.winningIndex;

    let reelLockStartWallMs = 0;
    let reelPromoteStartWallMs = 0;
    const lockHoldDurMs = reducedMotion ? 160 : CRATE_REEL_LOCK_HOLD_MS;
    const promoteDurMs = reducedMotion ? 180 : CRATE_REEL_PROMOTE_MS;

    let revealStartWallMs = 0;
    let switchImpulse = 0;
    let lastShearedStage = 0;
    let fakeoutPeakAnnounced = false;
    let fakeoutDipAnnounced = false;

    let detonationStartWallMs = 0;
    let revealStageDispatched = false;
    let bounceDustDispatched = false;
    let slabBodies: SlabBallisticBody[] = [];

    // Single roll audio voice (`crate_roulette.mp3`) with 90ms fade-in, 1.0x -> 0.66x deceleration, and 520ms tail fade-out
    rouletteBedHandle = audio.startDeceleratingRouletteBed(
      CRATE_AUDIO_CUES.roulette.src,
      CRATE_REEL_PLAYBACK_RATE_MAX,
      0.78,
      CRATE_REEL_AUDIO_FADE_IN_MS
    );

    const specs = getTierSpotlightSpecs(result.tierId);

    const tick = (now: number) => {
      if (disposed || skippedRef.current) return;
      const dt = Math.min(0.033, Math.max(0.001, (now - lastFrameWallMs) / 1000));
      lastFrameWallMs = now;
      const halfPx = crate3dRef.current?.getHalfSizePx() ?? 84;
      const reelMetrics = crateReelRef.current?.getMetrics() ?? {
        crateWidthPx: 78,
        gapPx: 49,
        stridePx: 127,
        widthToStrideRatio: 0.614,
      };

      if (stage === 'roulette') {
        const elapsed = now - rouletteStartWallMs;
        const tNorm = Math.min(1, elapsed / Math.max(1, nextStrip.durationMs));
        const velNorm = computeReelVelocityNorm(tNorm);

        // Smoothly decelerate `crate_roulette.mp3` (`1.00x -> 0.66x`) & apply 90ms fade-in / 520ms tail fade-out
        const playbackRate = computeReelPlaybackRate(tNorm);
        const gainEnv = computeReelAudioGainEnvelope(elapsed, nextStrip.durationMs);
        rouletteBedHandle?.setPlaybackRate(playbackRate);
        rouletteBedHandle?.setGainEnvelope(gainEnv);

        // Pure continuous rAF-eased position (zero MP3 envelope or beat-tick coupling!)
        const slotUnits = computeReelSlotUnitsAtTime(
          nextStrip,
          elapsed,
          reelMetrics.widthToStrideRatio
        );

        const crossingIdx = Math.min(
          nextStrip.slots.length - 1,
          computeReelCrossingIndex(slotUnits)
        );
        if (crossingIdx !== lastCrossedSlotIdx) {
          lastCrossedSlotIdx = crossingIdx;
          reticlePulse = 1;
          const crossedSlot = nextStrip.slots[crossingIdx];
          currentCrossedTierId = crossedSlot?.tierId ?? 't1';
          const crossedDef = SUPPLY_CRATE_TIER_BY_ID[currentCrossedTierId];

          // Imperatively tint modal border & top pill via DOM refs — ZERO React re-renders during the 60fps spin!
          if (popupFrameRef.current) {
            popupFrameRef.current.style.borderColor = crossedDef.cssBorderVar;
          }
          if (topTierPillRef.current) {
            topTierPillRef.current.style.borderColor = crossedDef.cssBorderVar;
            topTierPillRef.current.style.backgroundColor = crossedDef.cssSoftVar;
            topTierPillRef.current.style.color = crossedDef.cssVar;
          }

          if (velNorm < 0.24) {
            getSharedHaptics().uiTap();
          }
        } else {
          reticlePulse = Math.max(0, reticlePulse - dt * 7.5);
        }

        crateReelRef.current?.updateFrame({
          slotUnits,
          reticlePulse,
          reticleTierId: currentCrossedTierId,
        });

        // Ramp volumetric spotlights gently during final deceleration (`tNorm: 0.70 -> 1.0`)
        const finalTailRamp = Math.max(0, Math.min(1, (tNorm - 0.7) / 0.3));
        const activeTintVar =
          finalTailRamp > 0.35
            ? tierDef.cssVar
            : SUPPLY_CRATE_TIER_BY_ID[currentCrossedTierId].cssVar;
        const beamOps: Record<string, number> = {};
        const beamScaleX: Record<string, number> = {};
        const beamScaleY: Record<string, number> = {};
        for (const b of specs) {
          if (b.staggerGroup === 0) {
            beamOps[b.id] =
              0.24 + finalTailRamp * (profile.peakBeamOpacity * 0.85 - 0.24);
            beamScaleY[b.id] = 1;
          } else {
            beamOps[b.id] =
              finalTailRamp * profile.peakBeamOpacity * (b.staggerGroup === 1 ? 0.55 : 0.34);
            beamScaleY[b.id] = 0.9 + finalTailRamp * 0.1;
          }
          beamScaleX[b.id] = profile.coneWidthScale;
        }

        crate3dRef.current?.updateFrame({
          cubeTransform:
            'translate3d(0px, 0px, 0) scale(0.001) rotateX(-22.00deg) rotateY(32.00deg) rotateZ(0.00deg)',
          slabTransforms: buildClampedSlabTransforms(halfPx, 0.4, 0),
          disableSlabTransition: true,
          coreOpacity: 0,
          glowTierColor: activeTintVar,
          beamOpacities: beamOps,
          beamScaleX,
          beamScaleY,
          sweeperLeftDeg: -42,
          sweeperRightDeg: 42,
          floorPoolOpacity: 0.24 + finalTailRamp * (profile.floorPoolPeak * 0.8 - 0.24),
          floorPoolScale: 0.96 + reticlePulse * 0.06,
          tierCoreGlowOpacity: finalTailRamp * profile.coreGlowPeak * 0.45,
          tierCoreGlowScale: 0.9 + finalTailRamp * 0.12,
          mythicHaloOpacity: profile.showMythicHalo ? finalTailRamp * 0.42 : 0,
          mythicHaloAngleDeg: elapsed * 0.014,
          mythicHaloScale: 0.88 + finalTailRamp * 0.1,
          lockInFlashOpacity: 0,
        });

        if (tNorm >= 1) {
          // Lock-In Beat (~240ms) — gainEnv is already at 0.0, cleanly release audio node & fire lock-in flash
          landedSlotUnits = slotUnits;
          rouletteBedHandle?.stop(40);
          rouletteBedHandle = null;
          getSharedHaptics().place();

          stage = 'reel-lock';
          reelLockStartWallMs = now;
          reticlePulse = 1;
          lockInFlashPulse = profile.lockInFlashPeak;

          if (popupFrameRef.current) {
            popupFrameRef.current.style.borderColor = tierDef.cssBorderVar;
          }
          if (topTierPillRef.current) {
            topTierPillRef.current.style.borderColor = tierDef.cssBorderVar;
            topTierPillRef.current.style.backgroundColor = tierDef.cssSoftVar;
            topTierPillRef.current.style.color = tierDef.cssVar;
          }

          setReelWindowIndex(nextStrip.winningIndex);
          setReelReticleTierId(result.tierId);
          setReelReticleLocked(true);
          setGlowTierId(result.tierId);
          setPhase('locked');
          setBuildBanner(`${tierDef.rarity} Crate Locked`);
        }
      } else if (stage === 'reel-lock') {
        const lockElapsed = now - reelLockStartWallMs;
        const pLock = Math.min(1, lockElapsed / Math.max(1, lockHoldDurMs));
        const easeLock = 1 - Math.pow(1 - pLock, 3);
        const centeredUnits =
          landedSlotUnits + (nextStrip.winningIndex - landedSlotUnits) * easeLock;
        reticlePulse = Math.max(0.35, 1 - pLock * 0.65);
        lockInFlashPulse = Math.max(0, lockInFlashPulse - dt * 2.8);

        crateReelRef.current?.updateFrame({
          slotUnits: centeredUnits,
          reticlePulse,
          reticleTierId: result.tierId,
          reticleLocked: true,
        });

        const beamOps: Record<string, number> = {};
        const beamScaleX: Record<string, number> = {};
        const beamScaleY: Record<string, number> = {};
        for (const b of specs) {
          const groupFactor =
            b.staggerGroup === 0
              ? 0.92
              : b.staggerGroup === 1
                ? 0.58 + easeLock * 0.24
                : 0.36 + easeLock * 0.34;
          beamOps[b.id] = profile.peakBeamOpacity * groupFactor;
          beamScaleX[b.id] = profile.coneWidthScale;
          beamScaleY[b.id] = 1;
        }

        crate3dRef.current?.updateFrame({
          cubeTransform:
            'translate3d(0px, 0px, 0) scale(0.001) rotateX(-22.00deg) rotateY(32.00deg) rotateZ(0.00deg)',
          slabTransforms: buildClampedSlabTransforms(halfPx, 0.9, 0),
          disableSlabTransition: true,
          coreOpacity: 0.72,
          glowTierColor: tierDef.cssVar,
          beamOpacities: beamOps,
          beamScaleX,
          beamScaleY,
          sweeperLeftDeg: -42,
          sweeperRightDeg: 42,
          floorPoolOpacity: profile.floorPoolPeak * 0.9,
          floorPoolScale: 1.02,
          tierCoreGlowOpacity: profile.coreGlowPeak * (0.55 + easeLock * 0.25),
          tierCoreGlowScale: 0.98 + easeLock * 0.08,
          mythicHaloOpacity: profile.showMythicHalo ? 0.55 + easeLock * 0.25 : 0,
          mythicHaloAngleDeg: (now - rouletteStartWallMs) * 0.016,
          mythicHaloScale: 0.96 + easeLock * 0.06,
          lockInFlashOpacity: lockInFlashPulse,
          lockInFlashScale: 0.85 + (1 - pLock) * 0.1 + pLock * 0.55,
        });

        if (pLock >= 1) {
          stage = 'reel-promote';
          reelPromoteStartWallMs = now;
          setReelHideWinnerSlot(true);
        }
      } else if (stage === 'reel-promote') {
        const promElapsed = now - reelPromoteStartWallMs;
        const pProm = Math.min(1, promElapsed / Math.max(1, promoteDurMs));
        const easeProm = 1 - Math.pow(1 - pProm, 2.8);
        lockInFlashPulse = Math.max(0, lockInFlashPulse - dt * 3.0);

        crateReelRef.current?.updateFrame({
          slotUnits: nextStrip.winningIndex,
          clearProgress: pProm,
          hideWinnerSlot: true,
          reticlePulse: 0,
        });

        const liveStartScale = Math.max(
          0.45,
          Math.min(0.85, reelMetrics.crateWidthPx / Math.max(1, halfPx * 2))
        );
        const targetEndScale = reducedMotion ? 1 : 1.035;
        const heroScale =
          liveStartScale + (targetEndScale - liveStartScale) * easeProm;
        const gap = 0.8 + easeProm * 1.2;

        const beamOps: Record<string, number> = {};
        const beamScaleX: Record<string, number> = {};
        const beamScaleY: Record<string, number> = {};
        for (const b of specs) {
          const factor = b.staggerGroup === 0 ? 0.95 : 0.72 + easeProm * 0.22;
          beamOps[b.id] = profile.peakBeamOpacity * factor;
          beamScaleX[b.id] = profile.coneWidthScale;
          beamScaleY[b.id] = 1;
        }

        crate3dRef.current?.updateFrame({
          cubeTransform: `translate3d(0px, 0px, 0) scale(${heroScale.toFixed(3)}) rotateX(-22.00deg) rotateY(32.00deg) rotateZ(0.00deg)`,
          slabTransforms: buildClampedSlabTransforms(halfPx, gap, 0),
          disableSlabTransition: true,
          coreOpacity: 0.74,
          glowTierColor: tierDef.cssVar,
          beamOpacities: beamOps,
          beamScaleX,
          beamScaleY,
          sweeperLeftDeg: -42,
          sweeperRightDeg: 42,
          floorPoolOpacity: profile.floorPoolPeak * (0.9 + easeProm * 0.1),
          floorPoolScale: 0.96 + easeProm * 0.06,
          tierCoreGlowOpacity: profile.coreGlowPeak * (0.75 + easeProm * 0.15),
          tierCoreGlowScale: 1.0 + easeProm * 0.06,
          mythicHaloOpacity: profile.showMythicHalo ? 0.76 + easeProm * 0.16 : 0,
          mythicHaloAngleDeg: (now - rouletteStartWallMs) * 0.018,
          mythicHaloScale: 1.0 + easeProm * 0.05,
          lockInFlashOpacity: lockInFlashPulse,
          lighting: computeLiveSurfaceLighting(
            specs,
            beamOps,
            -42,
            42,
            0.35,
            0.25,
            0.2,
            0,
            0.26,
            -40 + easeProm * 36,
            1,
            profile.rimAccentBoost
          ),
        });

        if (pProm >= 1) {
          setReelVisible(false);
          revealHandle = audio.playCrateClip(revealCue.src, {
            volumeScale: 0.95,
            fadeInMs:
              result.tierId === 't1' || result.tierId === 't2'
                ? 0
                : CRATE_AUDIO_CUES.handoffCrossfadeMs,
            startOffsetMs: revealCue.startOffsetMs ?? 0,
          });
          audio.playCrateSealSnap(winningTierRank);
          getSharedHaptics().place();

          stage = 'locked';
          revealStartWallMs = now;
          switchImpulse = 1;
          setMusicSwitchPulseKey((k) => k + 1);
          setBuildBanner(`${tierDef.rarity} Signal Locked`);
        }
      } else if (stage === 'locked' || stage === 'building') {
        const elapsedMs = revealHandle?.isPlaying()
          ? revealHandle.getCurrentTimeMs()
          : (revealCue.startOffsetMs ?? 0) + (now - revealStartWallMs);
        switchImpulse = Math.max(0, switchImpulse - dt * 3.1);

        if (stage === 'locked' && elapsedMs >= Math.min(240, revealCue.dropRevealMs * 0.4)) {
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
          stage = 'detonating';
          detonationStartWallMs = now;
          revealStageDispatched = false;
          bounceDustDispatched = false;
          slabBodies = createInitialBallisticSlabs(halfPx, bStage.seamGapPx, result.tierId);
          lockInFlashPulse = profile.lockInFlashPeak * 0.85;
          setShearBurstStage(4);
          setBounceDustKey((k) => k + 1);
          setPhase('detonating');
          setBuildBanner(`${tierDef.rarity} Breach!`);
          getSharedHaptics().synergyBurst();
        } else {
          const dipLightMult = bStage.inFakeoutDip
            ? Math.max(0.14, 1 - bStage.fakeoutDipDepth * 0.84)
            : 1;

          const beamOps: Record<string, number> = {};
          const beamScaleX: Record<string, number> = {};
          const beamScaleY: Record<string, number> = {};
          const beamAngles: Record<string, number> = {};
          const spotlightPhase: CrateRevealPhase = stage === 'locked' ? 'locked' : 'building';
          const sweepPhase = elapsedMs * 0.0024;
          const oscAmp = reducedMotion
            ? 0
            : bStage.inFakeoutDip
              ? profile.angleOscillationDeg * 0.25
              : profile.angleOscillationDeg;

          for (let i = 0; i < specs.length; i++) {
            const beam = specs[i];
            const ignited = isSpotlightBeamIgnited(beam, spotlightPhase, bStage.progress);
            const rawOp = !ignited
              ? 0.22 * profile.peakBeamOpacity * dipLightMult
              : Math.min(
                  1,
                  profile.peakBeamOpacity *
                    (0.76 +
                      bStage.rms * 0.2 +
                      bStage.low * 0.12 +
                      switchImpulse * 0.2) *
                    dipLightMult
                );
            beamOps[beam.id] = rawOp;
            beamScaleX[beam.id] = profile.coneWidthScale;
            beamScaleY[beam.id] = ignited ? 1 : 0.92;
            if (beam.kind === 'fixed' && beam.angleDeg !== 0 && oscAmp > 0) {
              beamAngles[beam.id] =
                beam.angleDeg + Math.sin(sweepPhase + i * 0.9) * oscAmp;
            }
          }

          const sweepAmp = reducedMotion ? 0 : bStage.inFakeoutDip ? 3.5 : 15;
          const sweeperLeftDeg = -42 + Math.sin(sweepPhase) * sweepAmp;
          const sweeperRightDeg = 42 + Math.sin(sweepPhase + 1.15) * sweepAmp;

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
          const chargeBoost = 0.72 + bStage.progress * 0.38;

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
            glowTierColor: tierDef.cssVar,
            beamOpacities: beamOps,
            beamScaleX,
            beamScaleY,
            beamAnglesDeg: beamAngles,
            sweeperLeftDeg,
            sweeperRightDeg,
            floorPoolOpacity: Math.min(
              1,
              profile.floorPoolPeak *
                (0.84 + bStage.rms * 0.16 + switchImpulse * 0.14) *
                dipLightMult
            ),
            floorPoolScale: 1 + bStage.low * 0.12 + bStage.bassPunch * 0.08,
            tierCoreGlowOpacity: Math.min(
              1,
              profile.coreGlowPeak * chargeBoost * dipLightMult
            ),
            tierCoreGlowScale:
              0.98 + bStage.progress * 0.18 + bStage.bassPunch * 0.1,
            mythicHaloOpacity: profile.showMythicHalo
              ? Math.min(1, (0.78 + bStage.progress * 0.22) * dipLightMult)
              : 0,
            mythicHaloAngleDeg: (now - rouletteStartWallMs) * 0.026,
            mythicHaloScale: 1.0 + bStage.progress * 0.14,
            lockInFlashOpacity: 0,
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
              dipLightMult,
              profile.rimAccentBoost
            ),
          });
        }
      }

      if (stage === 'detonating' || stage === 'revealed') {
        const detAgeMs = now - detonationStartWallMs;
        const hitStopMs = reducedMotion ? 0 : HIT_STOP_DURATION_MS;
        const postDropElapsed = revealHandle?.isPlaying()
          ? revealHandle.getCurrentTimeMs()
          : revealCue.dropRevealMs + detAgeMs;
        const env = sampleCrateAudioEnvelope(result.tierId, postDropElapsed);
        lockInFlashPulse = Math.max(0, lockInFlashPulse - dt * 2.6);

        const beamOps: Record<string, number> = {};
        const beamScaleX: Record<string, number> = {};
        const beamScaleY: Record<string, number> = {};
        const beamAngles: Record<string, number> = {};
        const settleFade = Math.max(0.88, 1 - Math.min(1, detAgeMs / 900) * 0.1);
        const oscAmp = reducedMotion ? 0 : profile.angleOscillationDeg * 0.72;
        const oscPhase = now * 0.0017;

        for (let i = 0; i < specs.length; i++) {
          const beam = specs[i];
          beamOps[beam.id] = Math.min(
            1,
            profile.peakBeamOpacity * (settleFade + env.rms * 0.1)
          );
          beamScaleX[beam.id] = profile.coneWidthScale;
          beamScaleY[beam.id] = 1;
          if (beam.kind === 'fixed' && beam.angleDeg !== 0 && oscAmp > 0) {
            beamAngles[beam.id] =
              beam.angleDeg + Math.sin(oscPhase + i * 0.95) * oscAmp;
          }
        }
        const sweeperLeftDeg = reducedMotion
          ? -42
          : -42 + Math.sin(now * 0.0018) * 10;
        const sweeperRightDeg = reducedMotion
          ? 42
          : 42 + Math.sin(now * 0.0018 + 1.1) * 10;
        const corePulse = 0.5 + 0.5 * Math.sin(now * 0.0032);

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
            glowTierColor: tierDef.cssVar,
            beamOpacities: beamOps,
            beamScaleX,
            beamScaleY,
            sweeperLeftDeg,
            sweeperRightDeg,
            floorPoolOpacity: profile.floorPoolPeak,
            floorPoolScale: 1.04,
            tierCoreGlowOpacity: profile.coreGlowPeak * 0.85,
            tierCoreGlowScale: 1.02,
            mythicHaloOpacity: profile.showMythicHalo ? 0.88 : 0,
            mythicHaloAngleDeg: 0,
            mythicHaloScale: 1.02,
            lockInFlashOpacity: 0,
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
              1,
              profile.rimAccentBoost
            ),
          });
          stage = 'revealed';
          audio.setCrateAudioDucking(false);
          setPhase('revealed');
          return;
        }

        const slabTransforms: Partial<Record<CrateSlabFaceId, string>> = {};
        let allResting = detAgeMs > hitStopMs;

        if (detAgeMs <= hitStopMs) {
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
          audio.setCrateAudioDucking(false);
          setPhase('revealed');
        }

        const flightAge = Math.max(0, detAgeMs - hitStopMs);
        const coreOpacity = Math.max(0, 1 - flightAge / 170);
        const blastCameraKick =
          detAgeMs <= hitStopMs
            ? 1.07
            : 1 + Math.exp(-flightAge / 180) * 0.055;

        const keepPedestalAnimating =
          !allResting ||
          !revealStageDispatched ||
          lockInFlashPulse > 0.01 ||
          profile.angleOscillationDeg > 0 ||
          profile.showMythicHalo ||
          profile.coreGlowPeak >= 0.5;

        crate3dRef.current?.updateFrame({
          cubeTransform: `translate3d(0px, 0px, 0) scale(${blastCameraKick.toFixed(3)}) rotateX(-22.00deg) rotateY(32.00deg) rotateZ(0.00deg)`,
          slabTransforms: !allResting ? slabTransforms : undefined,
          disableSlabTransition: true,
          coreOpacity,
          glowTierColor: tierDef.cssVar,
          beamOpacities: beamOps,
          beamScaleX,
          beamScaleY,
          beamAnglesDeg: beamAngles,
          sweeperLeftDeg,
          sweeperRightDeg,
          floorPoolOpacity: Math.min(1, profile.floorPoolPeak * (0.92 + env.rms * 0.08)),
          floorPoolScale: 1.02 + corePulse * 0.04 + env.low * 0.05,
          tierCoreGlowOpacity: profile.coreGlowPeak * (0.78 + corePulse * 0.18),
          tierCoreGlowScale: 1.0 + corePulse * 0.08,
          mythicHaloOpacity: profile.showMythicHalo ? 0.84 + corePulse * 0.12 : 0,
          mythicHaloAngleDeg: (now - rouletteStartWallMs) * 0.02,
          mythicHaloScale: 1.02 + corePulse * 0.04,
          lockInFlashOpacity: lockInFlashPulse,
          lockInFlashScale: 1.0 + (1 - lockInFlashPulse) * 0.45,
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
            1,
            profile.rimAccentBoost
          ),
        });

        if (!keepPedestalAnimating) {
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
      rouletteBedHandle?.stop(0);
      audio.stopAllCrateAudio(0);
      audio.clearMediaSessionState();
      audio.setCrateAudioDucking(false);
    };
  }, [
    result,
    adminMode,
    adminCrateTestConfig,
    tierDef,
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
      ref={modalRootRef}
      data-testid="crate-reveal-modal"
      data-phase={phase}
      style={{ '--crate-glow': tierDef.cssVar } as React.CSSProperties}
      role="dialog"
      aria-modal="true"
      aria-label={`${tierDef.name} Supply Crate Reveal`}
      onClick={phase !== 'revealed' ? handleSkip : finishAndClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 sf-crate-bezel-scrim"
    >
      {/* Shared Curved Bezier Biomass Salvage Orbs (viewport-fixed sibling outside transformed popup) */}
      <BiomassOrbBurst
        burst={burst}
        targetRef={pillRef}
        onOrbLand={handleOrbLand}
        onComplete={handleBurstComplete}
      />

      {/* Centered Pop-Up Modal Window — zero horizontal padding on outer frame so reel & edge fades run 100% full-bleed! */}
      <div
        ref={popupFrameRef}
        data-testid="crate-reveal-popup"
        onClick={(e) => e.stopPropagation()}
        style={{ borderColor: activeTierDisplay.cssBorderVar }}
        className="sf-crate-popup-frame sf-crate-reveal-backdrop w-full max-w-[366px] sm:max-w-[580px] rounded-2xl border-2 shadow-2xl flex flex-col justify-between py-3 sm:py-4 px-0 gap-2"
      >
        {/* Pop-Up Top Bar: Tier Pill + Live Biomass Counter + SKIP >> / Close */}
        <div className="flex items-center justify-between gap-2 w-full z-20 shrink-0 px-3 sm:px-4">
          <div
            ref={topTierPillRef}
            style={{
              borderColor: activeTierDisplay.cssBorderVar,
              backgroundColor: activeTierDisplay.cssSoftVar,
              color: activeTierDisplay.cssVar,
            }}
            className="inline-flex items-center gap-1.5 px-2.5 min-h-[38px] rounded-xl border text-[11px] sm:text-xs font-extrabold uppercase tracking-wider shadow-sm transition-colors duration-150 truncate"
          >
            <Package className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {phase === 'arming' || phase === 'roulette'
                ? 'Supply Crate'
                : `${tierDef.code} · ${tierDef.name}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div
              ref={pillRef}
              data-testid="crate-reveal-biomass-pill"
              className={`inline-flex items-center gap-1 px-2.5 min-h-[38px] rounded-xl border border-[var(--sf-success-border)] bg-[var(--sf-surface-2)] text-[var(--sf-bio-text)] font-mono-num text-xs sm:text-sm font-extrabold shadow-sm ${
                pillPop ? 'sf-biomass-pill-pop' : ''
              }`}
              title={`Before: ${biomassBeforeRoll.toLocaleString()} Biomass`}
            >
              <Dna className="w-3.5 h-3.5 shrink-0" />
              <span>{formatCompactBiomass(displayedBiomass)}</span>
            </div>

            {phase !== 'revealed' ? (
              <button
                type="button"
                data-testid="crate-skip-btn"
                onClick={handleSkip}
                className="inline-flex items-center gap-1 px-3 min-h-[48px] rounded-xl border border-[var(--sf-accent-border)] bg-[var(--sf-surface-2)] hover:bg-[var(--sf-accent)] hover:text-[var(--sf-accent-fg)] text-[var(--sf-accent-text)] text-xs font-extrabold uppercase tracking-wider shadow-sm transition-colors"
              >
                <span>SKIP &gt;&gt;</span>
                <FastForward className="w-3.5 h-3.5 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                data-testid="crate-close-x-btn"
                onClick={finishAndClose}
                aria-label="Close Supply Crate Reveal"
                className="w-12 h-12 flex items-center justify-center rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-text)] transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Full-Bleed Pop-Up In-Scene 3D Stage (0% -> 100% flush to modal inner rounded border) */}
        <div
          onClick={phase !== 'revealed' ? handleSkip : undefined}
          className={`flex-1 flex flex-col items-center justify-center w-full py-1 relative z-10 ${
            phase !== 'revealed' ? 'cursor-pointer select-none' : ''
          }`}
        >
          <div
            ref={stageCenterRef}
            data-testid="crate-fullbleed-stage"
            className="sf-crate-popup-stage relative w-full flex items-center justify-center"
          >
            {/* Full-Bleed Horizontal 3D Crate Strip (Left -> Right, unmounts cleanly after Hero Promotion) */}
            {reelVisible && (
              <CrateReelStrip
                ref={crateReelRef}
                strip={reelStrip}
                windowCenterIndex={reelWindowIndex}
                reticleTierId={reelReticleTierId}
                reticleLocked={reelReticleLocked}
                hideWinnerSlot={reelHideWinnerSlot}
              />
            )}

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
              cameraZoom={reelVisible && !reelHideWinnerSlot ? 0.001 : 1}
            />

            {/* In-Scene Rising 3D Reward Showcase */}
            {phase === 'revealed' && (
              <div
                data-testid="crate-revealed-stage"
                data-dismantle-stage={dismantleStage}
                className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none"
              >
                <div className="sf-reward-stage-rise -translate-y-4">
                  <div className="relative sf-reward-hover-3d flex items-center justify-center">
                    {(dismantleStage === 'showcase' || dismantleStage === 'scanning') && (
                      <>
                        <div className="absolute -inset-2.5 pointer-events-none">
                          <span className="absolute top-0 left-0 w-3.5 h-3.5 border-t-2 border-l-2 border-[var(--sf-danger-text)]" />
                          <span className="absolute top-0 right-0 w-3.5 h-3.5 border-t-2 border-r-2 border-[var(--sf-danger-text)]" />
                          <span className="absolute bottom-0 left-0 w-3.5 h-3.5 border-b-2 border-l-2 border-[var(--sf-danger-text)]" />
                          <span className="absolute bottom-0 right-0 w-3.5 h-3.5 border-b-2 border-r-2 border-[var(--sf-danger-text)]" />
                        </div>
                        <span className="absolute -top-8 whitespace-nowrap px-2 py-0.5 rounded-full border border-[var(--sf-danger-border)] bg-[var(--sf-danger-soft)] text-[var(--sf-danger-text)] text-[10px] font-extrabold uppercase tracking-wider">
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
                          size={104}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Readout Strip Below Rubble */}
          {phase !== 'revealed' ? (
            <div className="mt-1.5 text-center space-y-0.5 z-20 px-3 sm:px-4">
              <p className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-wide text-[var(--sf-text)] leading-tight">
                {buildBanner}
              </p>
              <p className="text-[11px] text-[var(--sf-text-muted)]">
                Tap stage or press SKIP &gt;&gt; to reveal immediately
              </p>
            </div>
          ) : (
            <div className="mt-1 w-full text-center space-y-1.5 z-20 px-3 sm:px-4">
              <div
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider"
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

              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[var(--sf-text)] leading-tight">
                {manualRelicSalvagedBio > 0
                  ? `+${manualRelicSalvagedBio.toLocaleString()} Salvaged Biomass`
                  : result.title}
              </h2>
              <p className="text-xs text-[var(--sf-text-secondary)] max-w-md mx-auto leading-snug">
                {manualRelicSalvagedBio > 0
                  ? `Spare ${result.title} dismantled · 1 copy kept safely in Relic Vault.`
                  : result.subtitle}
              </p>

              {/* Compact Inline Reward Pills */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
                {(result.xpAwarded ?? 0) > 0 && (
                  <span
                    data-testid="crate-xp-reward-pill"
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-[var(--sf-accent-border)] bg-[var(--sf-accent-soft)] text-[var(--sf-accent-text)] font-mono-num text-[11px] font-extrabold"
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
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-[var(--sf-success-border)] bg-[var(--sf-success-soft)] text-[var(--sf-bio-text)] font-mono-num text-[11px] font-extrabold">
                    <Dna className="w-3 h-3" />
                    +{(result.totalBiomassAwarded + manualRelicSalvagedBio).toLocaleString()} Biomass
                  </span>
                )}

                {result.secondaryReward && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-[var(--sf-warning-border)] bg-[var(--sf-warning-soft)] text-[var(--sf-warning-text)] text-[11px] font-bold">
                    Bonus: {result.secondaryReward.title}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Pop-Up Bottom Action Strip (48px+ touch targets) */}
        {phase === 'revealed' && (
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-1.5 w-full z-20 pt-1 shrink-0 px-3 sm:px-4">
            {isDuplicateRelicWaiting && onSalvageDuplicateRelic && relicDef && (
              <button
                type="button"
                data-testid="crate-dismantle-relic-btn"
                disabled={dismantleStage !== 'none'}
                onClick={handleDismantleSpareRelic}
                className="px-3.5 min-h-[48px] rounded-xl border border-[var(--sf-success-border)] bg-[var(--sf-success-soft)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-bio-text)] text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
              >
                <Recycle className="w-3.5 h-3.5 shrink-0" />
                <span>Dismantle (+{formatCompactBiomass(relicSalvageVal)})</span>
              </button>
            )}

            {relicDef && onEquipRelic && (
              <button
                type="button"
                data-testid="crate-equip-relic-btn"
                onClick={() => onEquipRelic(relicDef.id)}
                className="px-3.5 min-h-[48px] rounded-xl border border-[var(--sf-secondary-border)] bg-[var(--sf-secondary-soft)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-secondary-text)] text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
              >
                {isRelicEquipped ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5" />
                )}
                <span>{isRelicEquipped ? 'Equipped' : 'Equip Relic'}</span>
              </button>
            )}

            {onOpenAnother && (
              <button
                type="button"
                disabled={!canOpenAnother && !canUseStashNext}
                onClick={() => onOpenAnother(result.tierId)}
                className={`flex-1 sm:flex-initial px-3.5 min-h-[48px] rounded-xl border text-xs font-extrabold transition-colors ${
                  canOpenAnother || canUseStashNext
                    ? 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-text)]'
                    : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)] text-[var(--sf-text-dim)] opacity-60 cursor-not-allowed'
                }`}
              >
                {canUseStashNext
                  ? `Open Stashed (${stashedCount})`
                  : `Open Another (${formatCompactBiomass(SINGLE_SUPPLY_CRATE_COST)} Bio)`}
              </button>
            )}

            <button
              type="button"
              data-testid="crate-done-btn"
              onClick={finishAndClose}
              className="px-4 min-h-[48px] rounded-xl border border-[var(--sf-accent)] bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>Done</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
