import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Dna,
  FastForward,
  Package,
  ShieldCheck,
  Sparkles,
  Wrench,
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
} from '../config/supplyCrates';
import { BlackMarketRelicId, SupplyCrateTierId } from '../config/types';
import { formatCompactBiomass } from '../config/upgrades';
import { CrateAudioHandle, getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import { BiomassOrbBurst, BiomassOrbBurstRequest } from './BiomassOrbBurst';
import { IndustrialCrate3D } from './IndustrialCrate3D';
import { TowerSpriteCanvas } from './TowerSpriteCanvas';

interface SupplyCrateRevealModalProps {
  result: SupplyCrateRollResult;
  biomassBeforeRoll: number;
  biomassAfterRoll: number;
  canOpenAnother: boolean;
  openedFromStash?: boolean;
  stashedCount?: number;
  isRelicEquipped?: boolean;
  onEquipRelic?: (relicId: BlackMarketRelicId) => void;
  onOpenAnother?: (tierId: SupplyCrateTierId) => void;
  onClose: () => void;
}

function readReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  onOpenAnother,
  onClose,
}) => {
  const tierDef = SUPPLY_CRATE_TIER_BY_ID[result.tierId];
  const [phase, setPhase] = useState<CrateRevealPhase>('arming');
  const [armLocked, setArmLocked] = useState(false);
  const [glowTierId, setGlowTierId] = useState<SupplyCrateTierId>('t1');
  const [buildBanner, setBuildBanner] = useState<string>('Arming Supply Seal…');
  const [breakStage, setBreakStage] = useState<CrateBreakApartState>(() =>
    computeCrateBreakApartStage(result.tierId, 0, false)
  );
  const [shakeOffset, setShakeOffset] = useState<{ x: number; y: number; rot: number }>({
    x: 0,
    y: 0,
    rot: 0,
  });
  const [displayedBiomass, setDisplayedBiomass] = useState<number>(
    Math.max(0, biomassAfterRoll - result.totalBiomassAwarded)
  );
  const [pillPop, setPillPop] = useState(false);
  const [burst, setBurst] = useState<BiomassOrbBurstRequest | null>(null);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const rafRef = useRef<number | null>(null);
  const burstIdRef = useRef(0);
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

  const handleOrbLand = useCallback(
    (landedCount: number, orbCount: number) => {
      const award = result.totalBiomassAwarded;
      const baseBiomass = Math.max(0, biomassAfterRoll - award);
      setDisplayedBiomass(
        landedCount >= orbCount
          ? biomassAfterRoll
          : Math.round(baseBiomass + (award * landedCount) / orbCount)
      );
      setPillPop(false);
      requestAnimationFrame(() => setPillPop(true));
    },
    [biomassAfterRoll, result.totalBiomassAwarded]
  );

  const handleBurstComplete = useCallback(() => {
    setDisplayedBiomass(biomassAfterRoll);
    setBurst(null);
  }, [biomassAfterRoll]);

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
    setShakeOffset({ x: 0, y: 0, rot: 0 });
    setPhase('revealed');
  }, [clearTimers, cancelRaf, phase, result.tierId]);

  // Trigger curved Biomass salvage orb burst when reward card flips in
  useEffect(() => {
    if (phase !== 'revealed' || burstStartedRef.current) return;
    burstStartedRef.current = true;
    const award = result.totalBiomassAwarded;
    if (award <= 0) {
      setDisplayedBiomass(biomassAfterRoll);
      return;
    }
    const id = setTimeout(() => {
      const rect = cardRef.current?.getBoundingClientRect();
      const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 844;
      burstIdRef.current += 1;
      setBurst({
        id: burstIdRef.current,
        startX: rect ? rect.left + rect.width * 0.5 : vw * 0.5,
        startY: rect ? rect.top + rect.height * 0.48 : vh * 0.52,
        awardBiomass: award,
      });
    }, skippedRef.current ? 40 : 180);
    timersRef.current.push(id);
  }, [phase, biomassAfterRoll, result.totalBiomassAwarded]);

  // Exact 5-stage audio-synced reveal state machine:
  // 1. Arm -> 2. Roulette Tick & Decelerating Colour Cycle -> 3. Rarity Lock-In
  // -> 4. Rarity Fade-In + Shake & Panel Break-Away -> 5. Exact Audio-Synced Drop Detonation -> Card Reveal
  useEffect(() => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.stopAllCrateAudio(0);
    audio.setCrateAudioDucking(true);
    const reducedMotion = readReducedMotion();

    skippedRef.current = false;
    burstStartedRef.current = false;
    setBurst(null);
    setDisplayedBiomass(Math.max(0, biomassAfterRoll - result.totalBiomassAwarded));
    setPhase('arming');
    setArmLocked(false);
    setGlowTierId('t1');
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

    // Stage 1: ARM immediately on tap (Peak 1 = 80ms, Peak 2 latch snap = 1570ms)
    armHandle = audio.playCrateClip(CRATE_AUDIO_CUES.arm.src, { volumeScale: 0.92 });
    armStartMs = performance.now();

    const tick = (now: number) => {
      if (disposed || skippedRef.current) return;

      if (stage === 'arming') {
        const elapsed = armHandle?.isPlaying()
          ? armHandle.getCurrentTimeMs()
          : now - armStartMs;
        if (!armLockTriggered && elapsed >= CRATE_AUDIO_CUES.arm.peak2LockInMs) {
          armLockTriggered = true;
          armLockAtMs = now;
          setArmLocked(true);
          getSharedHaptics().place();
        }
        if (armLockTriggered && now - armLockAtMs >= 220) {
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
        if (elapsed >= rouletteFadeOutStart) {
          // Stage 3: Rarity Lock-In — settle seam glow strictly on rolled rarity as tick fades out
          stage = 'locked';
          lockedStartMs = now;
          setGlowTierId(result.tierId);
          setPhase('locked');
          setBuildBanner(`${tierDef.rarity} Signal Locked`);
          getSharedHaptics().uiTap();
        } else if (now >= rouletteNextStepMs) {
          const p = Math.min(1, elapsed / Math.max(1, rouletteFadeOutStart));
          rouletteColorIdx = (rouletteColorIdx + 1) % SUPPLY_CRATE_TIERS.length;
          setGlowTierId(SUPPLY_CRATE_TIERS[rouletteColorIdx].id);
          // Smooth deceleration: 70ms rapid cycle easing to 230ms right before lock-in
          const stepMs = 70 + p * p * 160;
          rouletteNextStepMs = now + stepMs;
        }
      } else if (stage === 'locked') {
        if (now - lockedStartMs >= CRATE_AUDIO_CUES.lockInHoldMs) {
          // Stage 4: Rarity Music Fade-In (160ms) + Progressive Shake & Break-Away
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
        // Drive shake, crack glow, panel break-away, and drop directly from live audio.currentTime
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

        if (shouldTriggerCrateDrop(result.tierId, elapsedMs)) {
          // Stage 5: Exact Drop Detonation — flash/shockwave + blow 3D panels outward
          stage = 'detonating';
          setPhase('detonating');
          setShakeOffset({ x: 0, y: 0, rot: 0 });
          setBuildBanner(`${tierDef.rarity} Breach!`);
          getSharedHaptics().synergyBurst();
          const id = setTimeout(() => {
            if (!disposed && !skippedRef.current) {
              setPhase('revealed');
            }
          }, 240);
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

  const canUseStashNext = openedFromStash && stashedCount > 0;

  return (
    <div
      data-testid="crate-reveal-modal"
      data-phase={phase}
      role="dialog"
      aria-modal="true"
      aria-label={`${tierDef.name} Supply Crate Reveal`}
      className="fixed inset-0 z-50 overflow-hidden flex flex-col justify-between p-3 sm:p-5 bg-[var(--sf-backdrop)] backdrop-blur-md"
    >
      {/* Shared Curved Bezier Biomass Salvage Orbs */}
      <BiomassOrbBurst
        burst={burst}
        targetRef={pillRef}
        onOrbLand={handleOrbLand}
        onComplete={handleBurstComplete}
      />

      {/* Top Bar: Tier Pill + Live Biomass Counter + SKIP >> */}
      <div className="flex items-center justify-between gap-2 max-w-xl w-full mx-auto">
        <div
          style={{
            borderColor: activeTierDisplay.cssBorderVar,
            backgroundColor: activeTierDisplay.cssSoftVar,
            color: activeTierDisplay.cssVar,
          }}
          className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border text-xs font-extrabold uppercase tracking-wider"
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
            className={`inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-[var(--sf-success-border)] bg-[var(--sf-surface)] text-[var(--sf-bio-text)] font-mono-num text-sm font-extrabold ${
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
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[48px] rounded-xl border border-[var(--sf-accent-border)] bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-accent)] hover:text-[var(--sf-accent-fg)] text-[var(--sf-accent-text)] text-xs font-extrabold uppercase tracking-wider transition-colors"
            >
              <span>SKIP &gt;&gt;</span>
              <FastForward className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* Interactive Center Stage (tap anywhere before reveal to fast-forward) */}
      <div
        onClick={phase !== 'revealed' ? handleSkip : undefined}
        className={`flex-1 flex flex-col items-center justify-center w-full max-w-xl mx-auto py-4 ${
          phase !== 'revealed' ? 'cursor-pointer select-none' : ''
        }`}
      >
        {phase !== 'revealed' ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <IndustrialCrate3D
              size="lg"
              phase={phase}
              glowTierId={glowTierId}
              armLocked={armLocked}
              breakStage={breakStage}
              shakeOffset={shakeOffset}
            />

            <div className="space-y-1">
              <p className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-[var(--sf-text)]">
                {buildBanner}
              </p>
              <p className="text-xs text-[var(--sf-text-muted)]">
                Tap anywhere or press SKIP &gt;&gt; to reveal immediately
              </p>
            </div>
          </div>
        ) : (
          <div
            ref={cardRef}
            data-testid="crate-revealed-card"
            style={{
              borderColor: tierDef.cssBorderVar,
            }}
            className="sf-crate-card-flip w-full rounded-3xl border-2 bg-[var(--sf-surface)] p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div
                  style={{
                    backgroundColor: tierDef.cssSoftVar,
                    borderColor: tierDef.cssBorderVar,
                    color: tierDef.cssVar,
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold uppercase tracking-wider"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>
                    {tierDef.rarity} · {tierDef.name}
                  </span>
                </div>
                <h2 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-[var(--sf-text)] leading-tight">
                  {result.title}
                </h2>
                <p className="mt-1 text-sm text-[var(--sf-text-secondary)]">
                  {result.subtitle}
                </p>
              </div>

              {result.unlockedTowerId ? (
                <div className="w-16 h-16 shrink-0 rounded-2xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] flex items-center justify-center">
                  <TowerSpriteCanvas towerId={result.unlockedTowerId} tier={1} size={50} />
                </div>
              ) : (
                <div
                  style={{
                    backgroundColor: tierDef.cssSoftVar,
                    borderColor: tierDef.cssBorderVar,
                    color: tierDef.cssVar,
                  }}
                  className="w-14 h-14 shrink-0 rounded-2xl border flex items-center justify-center"
                >
                  {result.rewardKind === 'biomass' ? (
                    <Dna className="w-7 h-7" />
                  ) : result.rewardKind === 'relic' ? (
                    <ShieldCheck className="w-7 h-7" />
                  ) : result.rewardKind === 'blueprint' || result.rewardKind === 'trap_voucher' ? (
                    <Wrench className="w-7 h-7" />
                  ) : (
                    <Sparkles className="w-7 h-7" />
                  )}
                </div>
              )}
            </div>

            {result.secondaryReward && (
              <div className="rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-3 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-star-text)]">
                    Prototype Bonus Drop
                  </span>
                  <div className="text-sm font-bold text-[var(--sf-text)]">
                    {result.secondaryReward.title}
                  </div>
                  <div className="text-xs text-[var(--sf-text-muted)]">
                    {result.secondaryReward.subtitle}
                  </div>
                </div>
                {result.secondaryReward.salvageBiomass > 0 && (
                  <span className="font-mono-num text-xs font-extrabold text-[var(--sf-bio-text)] shrink-0">
                    +{result.secondaryReward.salvageBiomass.toLocaleString()} Bio
                  </span>
                )}
              </div>
            )}

            {result.totalBiomassAwarded > 0 && (
              <div className="rounded-2xl border border-[var(--sf-success-border)] bg-[var(--sf-success-soft)] px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--sf-text)]">
                  {result.isDuplicate ? 'Salvaged to Biomass' : 'Biomass Deposited'}
                </span>
                <span className="font-mono-num text-sm font-extrabold text-[var(--sf-bio-text)] inline-flex items-center gap-1">
                  <Dna className="w-4 h-4" />
                  +{result.totalBiomassAwarded.toLocaleString()}
                </span>
              </div>
            )}

            {result.rewardKind === 'relic' &&
              result.isDuplicate &&
              result.salvageBiomass === 0 && (
                <div className="rounded-2xl border border-[var(--sf-secondary-border)] bg-[var(--sf-secondary-soft)] px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--sf-text)]">
                    Spare Relic Stored in Vault
                  </span>
                  <span className="text-[11px] font-bold text-[var(--sf-secondary-text)]">
                    Salvage anytime for Biomass
                  </span>
                </div>
              )}

            {relicDef && onEquipRelic && (
              <button
                type="button"
                data-testid="crate-equip-relic-btn"
                onClick={() => onEquipRelic(relicDef.id)}
                className="w-full min-h-[48px] rounded-xl border border-[var(--sf-secondary-border)] bg-[var(--sf-secondary-soft)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-secondary-text)] text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
              >
                {isRelicEquipped ? <Check className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                <span>
                  {isRelicEquipped ? `${relicDef.name} Equipped` : `Equip ${relicDef.name}`}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bottom Action Bar */}
      <div className="flex items-center justify-end gap-2 max-w-xl w-full mx-auto">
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
