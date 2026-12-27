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
import { CRATE_AUDIO_CUES } from '../config/crateAudio';
import {
  BLACK_MARKET_RELIC_BY_ID,
  SUPPLY_CRATE_TIERS,
  SUPPLY_CRATE_TIER_BY_ID,
  SupplyCrateRollResult,
} from '../config/supplyCrates';
import { BlackMarketRelicId, SupplyCrateTierId } from '../config/types';
import { formatCompactBiomass } from '../config/upgrades';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import { TowerSpriteCanvas } from './TowerSpriteCanvas';

type RevealPhase = 'arming' | 'roulette' | 'stinger_build' | 'revealed';

interface SalvageOrb {
  id: number;
  x: number;
  y: number;
  scale: number;
  opacity: number;
}

interface SupplyCrateRevealModalProps {
  result: SupplyCrateRollResult;
  biomassBeforeRoll: number;
  biomassAfterRoll: number;
  canOpenAnother: boolean;
  stashedCount?: number;
  isRelicEquipped?: boolean;
  onEquipRelic?: (relicId: BlackMarketRelicId) => void;
  onOpenAnother?: (tierId: SupplyCrateTierId) => void;
  onClose: () => void;
}

export const SupplyCrateRevealModal: React.FC<SupplyCrateRevealModalProps> = ({
  result,
  biomassBeforeRoll,
  biomassAfterRoll,
  canOpenAnother,
  stashedCount = 0,
  isRelicEquipped = false,
  onEquipRelic,
  onOpenAnother,
  onClose,
}) => {
  const tierDef = SUPPLY_CRATE_TIER_BY_ID[result.tierId];
  const [phase, setPhase] = useState<RevealPhase>('arming');
  const [armLocked, setArmLocked] = useState(false);
  const [rouletteIdx, setRouletteIdx] = useState(0);
  const [buildBanner, setBuildBanner] = useState<string>('');
  const [displayedBiomass, setDisplayedBiomass] = useState<number>(
    Math.max(0, biomassAfterRoll - result.totalBiomassAwarded)
  );
  const [pillPop, setPillPop] = useState(false);
  const [orbs, setOrbs] = useState<SalvageOrb[]>([]);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const intervalsRef = useRef<Array<ReturnType<typeof setInterval>>>([]);
  const rafRef = useRef<number | null>(null);
  const burstStartedRef = useRef(false);
  const skippedRef = useRef(false);

  const clearScheduled = useCallback(() => {
    for (const id of timersRef.current) clearTimeout(id);
    timersRef.current = [];
    for (const id of intervalsRef.current) clearInterval(id);
    intervalsRef.current = [];
  }, []);

  const stopBurst = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setOrbs([]);
  }, []);

  const finishAndClose = useCallback(() => {
    clearScheduled();
    stopBurst();
    const audio = getSharedAudio();
    audio.stopAllCrateAudio(80);
    audio.setCrateAudioDucking(false);
    audio.playMenuModal(false);
    onClose();
  }, [clearScheduled, stopBurst, onClose]);

  const startSalvageBurst = useCallback(() => {
    if (burstStartedRef.current) return;
    burstStartedRef.current = true;
    const award = result.totalBiomassAwarded;
    if (award <= 0) {
      setDisplayedBiomass(biomassAfterRoll);
      return;
    }
    const baseBiomass = Math.max(0, biomassAfterRoll - award);
    const orbCount = Math.min(12, Math.max(8, Math.round(award / 180) + 6));
    const cardEl = cardRef.current;
    const pillEl = pillRef.current;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 844;
    const startRect = cardEl?.getBoundingClientRect();
    const endRect = pillEl?.getBoundingClientRect();
    const sx = startRect ? startRect.left + startRect.width * 0.5 : vw * 0.5;
    const sy = startRect ? startRect.top + startRect.height * 0.48 : vh * 0.52;
    const ex = endRect ? endRect.left + endRect.width * 0.5 : vw * 0.5;
    const ey = endRect ? endRect.top + endRect.height * 0.5 : 44;

    const specs = Array.from({ length: orbCount }, (_, i) => {
      const spread = (i / Math.max(1, orbCount - 1) - 0.5) * 2;
      const ctrlX = (sx + ex) * 0.5 + spread * 120 + (i % 2 === 0 ? -36 : 36);
      const ctrlY = Math.min(sy, ey) - 65 - (i % 3) * 34;
      const delayMs = i * 68;
      const durMs = 520 + (i % 3) * 55;
      return {
        id: i,
        ctrlX,
        ctrlY,
        delayMs,
        durMs,
        landed: false,
      };
    });

    const tStart = performance.now();
    let landedCount = 0;
    const audio = getSharedAudio();

    const tick = (now: number) => {
      const elapsed = now - tStart;
      const nextOrbs: SalvageOrb[] = [];
      let allDone = true;
      for (const s of specs) {
        const local = elapsed - s.delayMs;
        if (local < 0) {
          allDone = false;
          continue;
        }
        const rawT = local / s.durMs;
        if (rawT >= 1) {
          if (!s.landed) {
            s.landed = true;
            landedCount++;
            const nextVal =
              landedCount >= orbCount
                ? biomassAfterRoll
                : Math.round(baseBiomass + (award * landedCount) / orbCount);
            setDisplayedBiomass(nextVal);
            setPillPop(false);
            requestAnimationFrame(() => setPillPop(true));
            audio.playSalvageOrbPop(landedCount - 1, orbCount);
          }
          continue;
        }
        allDone = false;
        const t = 1 - Math.pow(1 - rawT, 2.2);
        const omt = 1 - t;
        const x = omt * omt * sx + 2 * omt * t * s.ctrlX + t * t * ex;
        const y = omt * omt * sy + 2 * omt * t * s.ctrlY + t * t * ey;
        nextOrbs.push({
          id: s.id,
          x,
          y,
          scale: 0.72 + Math.sin(rawT * Math.PI) * 0.52,
          opacity: rawT > 0.88 ? (1 - rawT) / 0.12 : 1,
        });
      }
      setOrbs(nextOrbs);
      if (!allDone) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setDisplayedBiomass(biomassAfterRoll);
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [biomassAfterRoll, result.totalBiomassAwarded]);

  const handleSkip = useCallback(() => {
    if (phase === 'revealed') return;
    skippedRef.current = true;
    clearScheduled();
    const audio = getSharedAudio();
    audio.stopAllCrateAudio(80);
    audio.playSelect();
    getSharedHaptics().uiTap();
    setArmLocked(true);
    setPhase('revealed');
  }, [clearScheduled, phase]);

  // Trigger salvage orb burst when card flips to revealed
  useEffect(() => {
    if (phase === 'revealed') {
      const id = setTimeout(() => {
        startSalvageBurst();
      }, skippedRef.current ? 40 : 180);
      timersRef.current.push(id);
    }
  }, [phase, startSalvageBurst]);

  // Waveform-synced audio & animation sequencer: Arm -> Roulette -> Stinger -> Drop Reveal
  useEffect(() => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.stopAllCrateAudio(0);
    audio.setCrateAudioDucking(true);
    skippedRef.current = false;
    burstStartedRef.current = false;
    setDisplayedBiomass(Math.max(0, biomassAfterRoll - result.totalBiomassAwarded));
    setPhase('arming');
    setArmLocked(false);
    setBuildBanner('Arming Supply Seal…');

    const schedule = (fn: () => void, ms: number) => {
      const id = setTimeout(fn, ms);
      timersRef.current.push(id);
    };

    // PHASE 1: ARM (Peak 1 starts immediately on tap, Peak 2 locks in at exact measured ms)
    audio.playCrateClip(CRATE_AUDIO_CUES.arm.src, { volumeScale: 0.92 });
    const armPeak2 = CRATE_AUDIO_CUES.arm.peak2LockInMs;

    schedule(() => {
      setArmLocked(true);
      getSharedHaptics().place();
    }, armPeak2);

    // PHASE 2: ROULETTE (beat-aligned cutoff with 120ms fade-out)
    const rouletteStart = armPeak2 + 240;
    const rouletteDur = CRATE_AUDIO_CUES.roulette.cutoffMsByTier[result.tierId];
    schedule(() => {
      setPhase('roulette');
      setBuildBanner('Decrypting Manifest…');
      audio.playCrateClip(CRATE_AUDIO_CUES.roulette.src, {
        loop: true,
        volumeScale: 0.86,
        fadeOutAfterMs: rouletteDur,
        fadeOutMs: CRATE_AUDIO_CUES.roulette.fadeOutMs,
      });
      const iv = setInterval(() => {
        setRouletteIdx((prev) => (prev + 1) % SUPPLY_CRATE_TIERS.length);
      }, CRATE_AUDIO_CUES.roulette.beatStepMs);
      intervalsRef.current.push(iv);

      // Stop roulette colour cycling & launch tier reveal stinger
      schedule(() => {
        clearInterval(iv);
        const revealCue = CRATE_AUDIO_CUES.reveals[result.tierId];
        setPhase('stinger_build');
        setBuildBanner(
          result.tierId === 't5'
            ? 'Mythic Signal Detected…'
            : result.tierId === 't4'
              ? 'Black-Site Override…'
              : 'Unlocking Container…'
        );
        audio.playCrateClip(revealCue.src, { volumeScale: 0.95 });

        if (revealCue.fakeoutPeakMs) {
          schedule(() => {
            setBuildBanner('Re-Calibrating… HOLD!');
          }, revealCue.fakeoutPeakMs);
        }

        // Exact drop-locked card flip (tail continues playing underneath inspect screen!)
        schedule(() => {
          getSharedHaptics().synergyBurst();
          setPhase('revealed');
        }, revealCue.dropRevealMs);
      }, rouletteDur);
    }, rouletteStart);

    return () => {
      clearScheduled();
      stopBurst();
      audio.stopAllCrateAudio(60);
      audio.setCrateAudioDucking(false);
    };
  }, [result, biomassAfterRoll, clearScheduled, stopBurst]);

  const activeTierDisplay = useMemo(() => {
    if (phase === 'roulette') return SUPPLY_CRATE_TIERS[rouletteIdx];
    return tierDef;
  }, [phase, rouletteIdx, tierDef]);

  const relicDef = result.unlockedRelicId
    ? BLACK_MARKET_RELIC_BY_ID[result.unlockedRelicId]
    : null;

  return (
    <div
      data-testid="crate-reveal-modal"
      data-phase={phase}
      role="dialog"
      aria-modal="true"
      aria-label={`${tierDef.name} Supply Crate Reveal`}
      className="fixed inset-0 z-50 flex flex-col justify-between p-3 sm:p-5 bg-[var(--sf-backdrop)] backdrop-blur-md"
    >
      {/* Curved Bézier Biomass Salvage Orbs */}
      {orbs.length > 0 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-[60]"
        >
          {orbs.map((orb) => (
            <div
              key={orb.id}
              style={{
                transform: `translate(${orb.x - 11}px, ${orb.y - 11}px) scale(${orb.scale})`,
                opacity: orb.opacity,
              }}
              className="absolute top-0 left-0 w-[22px] h-[22px] rounded-full flex items-center justify-center border border-[var(--sf-bio-text)] bg-[var(--sf-success-soft)] text-[var(--sf-bio-text)] shadow-md"
            >
              <Dna className="w-3.5 h-3.5" />
            </div>
          ))}
        </div>
      )}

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
            {tierDef.code} · {tierDef.name}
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
            <div
              style={{
                borderColor: activeTierDisplay.cssBorderVar,
                backgroundColor: activeTierDisplay.cssSoftVar,
              }}
              className={`w-44 h-44 sm:w-52 sm:h-52 rounded-3xl border-2 flex flex-col items-center justify-center gap-2 shadow-2xl transition-colors duration-150 ${
                armLocked ? 'sf-crate-lock-snap' : ''
              }`}
            >
              <Package
                style={{ color: activeTierDisplay.cssVar }}
                className="w-16 h-16 sm:w-20 sm:h-20"
              />
              <span
                style={{ color: activeTierDisplay.cssVar }}
                className="font-display text-lg font-extrabold uppercase tracking-widest"
              >
                {activeTierDisplay.rarity}
              </span>
            </div>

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
            disabled={!canOpenAnother && stashedCount <= 0}
            onClick={() => onOpenAnother(result.tierId)}
            className={`px-4 min-h-[48px] rounded-xl border text-xs sm:text-sm font-extrabold transition-colors ${
              canOpenAnother || stashedCount > 0
                ? 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-text)]'
                : 'bg-[var(--sf-surface-2)]/50 border-[var(--sf-border)] text-[var(--sf-text-dim)] cursor-not-allowed'
            }`}
          >
            {stashedCount > 0
              ? `Open Stashed (${stashedCount} left)`
              : `Open Another (${formatCompactBiomass(tierDef.biomassCost)} Bio)`}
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
