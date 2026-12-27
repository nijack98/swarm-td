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
  CrateBreakApartState,
  CrateRevealPhase,
  computeCrateBreakApartStage,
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
import { IndustrialCrate3D } from './IndustrialCrate3D';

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
  const [glowTierId, setGlowTierId] = useState<SupplyCrateTierId>('t1');
  const [cameraZoom, setCameraZoom] = useState(1);
  const [buildBanner, setBuildBanner] = useState<string>('Arming Supply Seal…');
  const [breakStage, setBreakStage] = useState<CrateBreakApartState>(() =>
    computeCrateBreakApartStage(result.tierId, 0, false)
  );
  const [shakeOffset, setShakeOffset] = useState<{ x: number; y: number; rot: number }>({
    x: 0,
    y: 0,
    rot: 0,
  });
  const [dismantleStage, setDismantleStage] = useState<DismantleStage>('none');
  const [manualRelicSalvagedBio, setManualRelicSalvagedBio] = useState(0);
  const [displayedBiomass, setDisplayedBiomass] = useState<number>(
    Math.max(0, biomassAfterRoll - result.totalBiomassAwarded)
  );
  const [pillPop, setPillPop] = useState(false);
  const [burst, setBurst] = useState<BiomassOrbBurstRequest | null>(null);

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
      landedCount >= orbCount ? target : Math.round(base + ((target - base) * landedCount) / orbCount)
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
    setGlowTierId(result.tierId);
    setCameraZoom(1);
    setShakeOffset({ x: 0, y: 0, rot: 0 });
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
      const id = setTimeout(() => {
        fireBiomassBurst(baseBio, award);
      }, skippedRef.current ? 40 : 200);
      timersRef.current.push(id);
    } else {
      setDisplayedBiomass(biomassAfterRoll);
    }
  }, [phase, biomassAfterRoll, result, fireBiomassBurst]);

  // Extended 5-stage audio-synced reveal state machine
  useEffect(() => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.stopAllCrateAudio(0);
    audio.setCrateAudioDucking(true);
    const reducedMotion = readReducedMotion();

    skippedRef.current = false;
    burstStartedRef.current = false;
    setBurst(null);
    setDismantleStage('none');
    setManualRelicSalvagedBio(0);
    setDisplayedBiomass(Math.max(0, biomassAfterRoll - result.totalBiomassAwarded));
    setPhase('arming');
    setArmLocked(false);
    setGlowTierId('t1');
    setCameraZoom(1);
    setBuildBanner('Arming Supply Seal…');
    setShakeOffset({ x: 0, y: 0, rot: 0 });
    setBreakStage(computeCrateBreakApartStage(result.tierId, 0, reducedMotion));

    let disposed = false;
    let stage: CrateRevealPhase = 'arming';
    let armHandle: CrateAudioHandle | null = null;
    let revealHandle: CrateAudioHandle | null = null;
    let armStartMs = performance.now();
    let armLockTriggered = false;
    let armLockAtMs = 0;
    let rouletteStartMs = 0;
    let rouletteNextStepMs = 0;
    let rouletteColorIdx = 0;
    let lockedStartMs = 0;
    let buildStartMs = 0;
    let fakeoutShown = false;

    const rouletteDur = CRATE_AUDIO_CUES.roulette.cutoffMsByTier[result.tierId];
    const rouletteFadeOutStart = Math.max(0, rouletteDur - CRATE_AUDIO_CUES.roulette.fadeOutMs);
    const revealCue = CRATE_AUDIO_CUES.reveals[result.tierId];

    // Stage 1: Extended ARM sequence (Peak 1 on tap, Peak 2 latch clamp at 1570ms + 420ms breath)
    armHandle = audio.playCrateClip(CRATE_AUDIO_CUES.arm.src, { volumeScale: 0.92 });
    armStartMs = performance.now();

    const tick = (now: number) => {
      if (disposed || skippedRef.current) return;

      if (stage === 'arming') {
        const elapsed = armHandle?.isPlaying()
          ? armHandle.getCurrentTimeMs()
          : now - armStartMs;
        const pArm = Math.min(1, elapsed / CRATE_AUDIO_CUES.arm.peak2LockInMs);
        setCameraZoom(reducedMotion ? 1 : 1 + pArm * 0.024);
        const microAmp = reducedMotion ? 0 : pArm * 0.65;
        if (!armLockTriggered) {
          setShakeOffset({
            x: Math.sin(now * 0.032) * microAmp,
            y: Math.cos(now * 0.04) * microAmp * 0.55,
            rot: 0,
          });
        }
        if (!armLockTriggered && elapsed >= CRATE_AUDIO_CUES.arm.peak2LockInMs) {
          armLockTriggered = true;
          armLockAtMs = now;
          setArmLocked(true);
          setShakeOffset({ x: 0, y: 0, rot: 0 });
          setBuildBanner('Hydraulic Latches Engaged…');
          getSharedHaptics().place();
        }
        if (armLockTriggered && now - armLockAtMs >= CRATE_AUDIO_CUES.arm.armPostLockMs) {
          stage = 'roulette';
          rouletteStartMs = now;
          rouletteNextStepMs = now;
          setPhase('roulette');
          setBuildBanner('Decrypting Manifest…');
          audio.playCrateClip(CRATE_AUDIO_CUES.roulette.src, {
            loop: true,
            volumeScale: 0.86,
            fadeOutAfterMs: rouletteDur,
            fadeOutMs: CRATE_AUDIO_CUES.roulette.fadeOutMs,
          });
        }
      } else if (stage === 'roulette') {
        const elapsed = now - rouletteStartMs;
        const p = Math.min(1, elapsed / Math.max(1, rouletteFadeOutStart));
        setCameraZoom(reducedMotion ? 1 : 1.024 + p * 0.03);
        const tremor = reducedMotion ? 0 : 0.45 + p * 1.05;
        setShakeOffset({
          x: Math.sin(now * 0.042) * tremor,
          y: Math.cos(now * 0.054) * tremor * 0.6,
          rot: Math.sin(now * 0.03) * tremor * 0.2,
        });

        if (elapsed >= rouletteFadeOutStart) {
          // Stage 3: Extended Rarity Lock-In (720ms) as roulette tick fades out
          stage = 'locked';
          lockedStartMs = now;
          setGlowTierId(result.tierId);
          setPhase('locked');
          setCameraZoom(reducedMotion ? 1 : 1.06);
          setBuildBanner(`${tierDef.rarity} Signal Locked`);
          getSharedHaptics().uiTap();
        } else if (now >= rouletteNextStepMs) {
          rouletteColorIdx = (rouletteColorIdx + 1) % SUPPLY_CRATE_TIERS.length;
          setGlowTierId(SUPPLY_CRATE_TIERS[rouletteColorIdx].id);
          // Smooth cubic deceleration: 70ms cycle easing smoothly to 330ms right before lock-in
          const stepMs = 70 + Math.pow(p, 2.35) * 260;
          rouletteNextStepMs = now + stepMs;
          if (p > 0.72) {
            audio.playSelect();
          }
        }
      } else if (stage === 'locked') {
        const lp = Math.min(1, (now - lockedStartMs) / CRATE_AUDIO_CUES.lockInHoldMs);
        const lockTremor = reducedMotion ? 0 : 0.75 + lp * 0.95;
        setShakeOffset({
          x: Math.sin(now * 0.048) * lockTremor,
          y: Math.cos(now * 0.062) * lockTremor * 0.65,
          rot: Math.sin(now * 0.036) * lockTremor * 0.22,
        });
        if (now - lockedStartMs >= CRATE_AUDIO_CUES.lockInHoldMs) {
          // Stage 4: Rarity Music Fade-In (160ms) + Escalating Spotlight Ignition
          stage = 'building';
          buildStartMs = now;
          setPhase('building');
          setBuildBanner(
            result.tierId === 't5'
              ? 'Mythic Surge Building…'
              : result.tierId === 't4'
                ? 'Black-Site Override…'
                : 'Breaching Containment…'
          );
          revealHandle = audio.playCrateClip(revealCue.src, {
            volumeScale: 0.95,
            fadeInMs: CRATE_AUDIO_CUES.rarityFadeInMs,
          });
        }
      } else if (stage === 'building') {
        const elapsedMs = revealHandle?.isPlaying()
          ? revealHandle.getCurrentTimeMs()
          : now - buildStartMs;

        if (revealCue.fakeoutPeakMs && !fakeoutShown && elapsedMs >= revealCue.fakeoutPeakMs) {
          fakeoutShown = true;
          setBuildBanner('Re-Calibrating… HOLD!');
          getSharedHaptics().place();
        }

        const nextStage = computeCrateBreakApartStage(result.tierId, elapsedMs, reducedMotion);
        setBreakStage(nextStage);
        setCameraZoom(reducedMotion ? 1 : 1.06 + nextStage.progress * 0.035);

        if (shouldTriggerCrateDrop(result.tierId, elapsedMs)) {
          // Stage 5: Exact Audio-Synced Drop -> steel panels glide smoothly onto the floor plane
          stage = 'detonating';
          setPhase('detonating');
          setCameraZoom(1);
          setShakeOffset({ x: 0, y: 0, rot: 0 });
          setBuildBanner(`${tierDef.rarity} Breach!`);
          getSharedHaptics().synergyBurst();
          const id = setTimeout(() => {
            if (!disposed && !skippedRef.current) {
              setPhase('revealed');
            }
          }, 280);
          timersRef.current.push(id);
          return;
        }

        const amp = nextStage.shakeAmpPx;
        setShakeOffset({
          x: Math.sin(now * 0.055) * amp,
          y: Math.cos(now * 0.071) * amp * 0.72,
          rot: Math.sin(now * 0.043) * amp * 0.35,
        });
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
  }, [result, tierDef.rarity, biomassAfterRoll, clearTimers, cancelRaf]);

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

      {/* Persistent In-Scene 3D Stage (crate stays as scattered floor rubble on reveal!) */}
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
            size="lg"
            phase={phase}
            glowTierId={glowTierId}
            rolledTierId={result.tierId}
            armLocked={armLocked}
            cameraZoom={cameraZoom}
            breakStage={breakStage}
            shakeOffset={shakeOffset}
          />

          {/* In-Scene Rising 3D Reward Showcase (Zero Flat Pop-Up Card!) */}
          {phase === 'revealed' && (
            <div
              data-testid="crate-revealed-stage"
              data-dismantle-stage={dismantleStage}
              className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none"
            >
              <div className="sf-reward-stage-rise -translate-y-6">
                <div className="relative sf-reward-hover-3d flex items-center justify-center">
                  {/* Targeting Reticle Corners during Duplicate Dismantle */}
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

                  {/* Active Laser Sweep Bar */}
                  {dismantleStage === 'scanning' && (
                    <div aria-hidden="true" className="sf-dismantle-laser" />
                  )}

                  {/* Shattering Fragment Shards */}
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
          <div className="mt-3 text-center space-y-1 z-10">
            <p className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-[var(--sf-text)]">
              {buildBanner}
            </p>
            <p className="text-xs text-[var(--sf-text-muted)]">
              Tap anywhere or press SKIP &gt;&gt; to reveal immediately
            </p>
          </div>
        ) : (
          <div className="mt-2 w-full text-center space-y-2 z-10 px-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold uppercase tracking-wider"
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

      {/* Bottom Floating Action Strip (48px+ targets, zero heavy panel wrapper) */}
      <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 max-w-xl w-full mx-auto z-10 pt-2">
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
