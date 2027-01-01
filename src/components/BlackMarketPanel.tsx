import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Anchor,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Cpu,
  Crosshair,
  Dna,
  Eye,
  Flame,
  Hammer,
  Lock,
  Package,
  Radar,
  Recycle,
  Shield,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  BLACK_MARKET_COSMETICS,
  BLACK_MARKET_RELICS,
  BLACK_MARKET_RELIC_BY_ID,
  CRATE_PITY_THRESHOLD,
  MAX_EQUIPPED_RELICS,
  SINGLE_CRATE_TIER_ODDS,
  SINGLE_SUPPLY_CRATE_COST,
  SUPPLY_CRATE_TIERS,
  SUPPLY_CRATE_TIER_BY_ID,
  SUPPLY_CRATE_TIER_ORDER,
  getRelicSalvageValue,
  getTotalStashedCrates,
  sanitizeBlackMarketState,
} from '../config/supplyCrates';
import { TOWER_BY_ID, TOWER_DEFS } from '../config/towers';
import { BlackMarketRelicId, SaveData, SupplyCrateTierId } from '../config/types';
import { formatCompactBiomass } from '../config/upgrades';
import {
  AdminCrateTestConfig,
  getAdminCrateOverrideStatus,
} from '../engine/adminMode';
import { getSharedAudio } from '../engine/audio';
import { getAvailableBiomass } from '../engine/progression';
import { BiomassOrbBurst, BiomassOrbBurstRequest } from './BiomassOrbBurst';
import { IndustrialCrate3D } from './IndustrialCrate3D';
import {
  ClassifiedBeaconBadge,
  ClassifiedIntelPeek,
  triggerRadarFeedback,
} from './WarRoomRadarKit';

interface BlackMarketPanelProps {
  save: SaveData;
  adminMode?: boolean;
  adminCrateTestConfig?: AdminCrateTestConfig;
  onSetAdminForcedCrateTier?: (tierId: SupplyCrateTierId | null) => void;
  onSetAdminCustomCrateWeight?: (tierId: SupplyCrateTierId, weight: number) => void;
  onResetAdminCrateTestConfig?: () => void;
  onOpenStandardCrate: () => void;
  onOpenStashedCrate: (tierId: SupplyCrateTierId) => void;
  onToggleRelic: (relicId: BlackMarketRelicId) => void;
  onSalvageDuplicateRelic: (relicId: BlackMarketRelicId) => number;
  onSetOverwatchTarget: (towerId: string | null) => void;
  onEquipCrateCosmetic: (cosmeticId: string | null) => void;
}

const RELIC_ICON_MAP: Record<BlackMarketRelicId, React.ReactNode> = {
  field_calipers: <Crosshair className="w-4 h-4 shrink-0" />,
  insulated_coils: <Zap className="w-4 h-4 shrink-0" />,
  seismic_sensor: <Radar className="w-4 h-4 shrink-0" />,
  drydock_charter: <Anchor className="w-4 h-4 shrink-0" />,
  spotter_optics: <Eye className="w-4 h-4 shrink-0" />,
  thermite_primer: <Flame className="w-4 h-4 shrink-0" />,
  faraday_cage: <Shield className="w-4 h-4 shrink-0" />,
  era_breaker: <Hammer className="w-4 h-4 shrink-0" />,
  overwatch_core: <Cpu className="w-4 h-4 shrink-0" />,
  black_market_charter: <Coins className="w-4 h-4 shrink-0" />,
};

function formatOddsPct(pct: number): string {
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
}

export const BlackMarketPanel: React.FC<BlackMarketPanelProps> = ({
  save,
  adminMode = false,
  adminCrateTestConfig,
  onSetAdminForcedCrateTier,
  onSetAdminCustomCrateWeight,
  onResetAdminCrateTestConfig,
  onOpenStandardCrate,
  onOpenStashedCrate,
  onToggleRelic,
  onSalvageDuplicateRelic,
  onSetOverwatchTarget,
  onEquipCrateCosmetic,
}) => {
  const [showOddsDetails, setShowOddsDetails] = useState(false);
  const [peekedRelicId, setPeekedRelicId] = useState<BlackMarketRelicId | null>(null);
  const [pillPop, setPillPop] = useState(false);
  const [burst, setBurst] = useState<BiomassOrbBurstRequest | null>(null);
  const [displayedBiomassOverride, setDisplayedBiomassOverride] = useState<number | null>(null);
  const burstIdRef = useRef(0);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const burstBaseRef = useRef(0);
  const burstTargetRef = useRef(0);

  useEffect(() => {
    getSharedAudio().preloadRouletteReelBuffer();
  }, []);

  const bm = sanitizeBlackMarketState(save.blackMarket);
  const availableBiomass = getAvailableBiomass(save);
  const displayedBiomass = displayedBiomassOverride ?? availableBiomass;
  const totalStashed = getTotalStashedCrates(bm.crateStash);
  const ownsOverwatch = (bm.relicsOwned.overwatch_core ?? 0) > 0;
  const overwatchEquipped = bm.equippedRelics.includes('overwatch_core');
  const overwatchTargetName = bm.overwatchTargetTowerId
    ? TOWER_BY_ID[bm.overwatchTargetTowerId]?.name ?? null
    : null;
  const combatTowers = TOWER_DEFS.filter((t) => t.placementType !== 'barricade');

  const tierRank = (tier: SupplyCrateTierId) => SUPPLY_CRATE_TIER_ORDER.indexOf(tier);
  const ownedRelicsSorted = BLACK_MARKET_RELICS.filter(
    (r) => (bm.relicsOwned[r.id] ?? 0) > 0
  ).sort((a, b) => tierRank(a.tier) - tierRank(b.tier));
  const lockedRelicsSorted = BLACK_MARKET_RELICS.filter(
    (r) => (bm.relicsOwned[r.id] ?? 0) <= 0
  ).sort((a, b) => tierRank(a.tier) - tierRank(b.tier));

  const handleOrbLand = useCallback((landed: number, total: number) => {
    const base = burstBaseRef.current;
    const target = burstTargetRef.current;
    setDisplayedBiomassOverride(
      landed >= total ? target : Math.round(base + ((target - base) * landed) / total)
    );
    setPillPop(false);
    requestAnimationFrame(() => setPillPop(true));
  }, []);

  const handleBurstComplete = useCallback(() => {
    setDisplayedBiomassOverride(null);
    setBurst(null);
  }, []);

  const handleSalvageClick = useCallback(
    (relicId: BlackMarketRelicId, ev: React.MouseEvent<HTMLButtonElement>) => {
      const before = getAvailableBiomass(save);
      const rect = ev.currentTarget.getBoundingClientRect();
      const awarded = onSalvageDuplicateRelic(relicId);
      if (awarded <= 0) return;
      burstBaseRef.current = before;
      burstTargetRef.current = before + awarded;
      setDisplayedBiomassOverride(before);
      burstIdRef.current += 1;
      setBurst({
        id: burstIdRef.current,
        startX: rect.left + rect.width * 0.5,
        startY: rect.top + rect.height * 0.5,
        awardBiomass: awarded,
      });
    },
    [save, onSalvageDuplicateRelic]
  );

  return (
    <div data-testid="black-market-panel" className="space-y-3">
      <BiomassOrbBurst
        burst={burst}
        targetRef={pillRef}
        onOrbLand={handleOrbLand}
        onComplete={handleBurstComplete}
      />

      {/* Above-the-Fold Single Purchasable Supply Crate (100% Biomass, Zero Duplicate Balance Pill) */}
      <section
        data-testid="single-supply-crate-card"
        className="rounded-2xl border-2 border-[var(--sf-accent-border)] bg-[var(--sf-surface-2)] p-3 sm:p-4 space-y-2.5"
      >
        {/* Top Meta Strip: 100% Biomass Guarantee + Total Opened (No duplicate Biomass counter) */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[var(--sf-success-border)] bg-[var(--sf-success-soft)] text-[var(--sf-bio-text)] text-[10px] font-extrabold uppercase tracking-wider">
              100% Biomass · Zero Real Money
            </span>
            {adminMode && (() => {
              const status = getAdminCrateOverrideStatus(adminCrateTestConfig);
              if (!status.active || !status.badgeLabel) return null;
              return (
                <span
                  data-testid="crate-card-admin-override-pill"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[var(--sf-warning-border)] bg-[var(--sf-warning-soft)] text-[var(--sf-warning-text)] font-mono-num text-[10px] font-extrabold uppercase tracking-wider"
                >
                  {status.badgeLabel}
                </span>
              );
            })()}
          </div>
          <span className="font-mono-num text-[11px] font-bold text-[var(--sf-text-muted)]">
            {bm.totalOpened} Opened
          </span>
        </div>

        {/* Compact Horizontal Hero Row: 3D Crate Thumbnail + Title & T1–T5 Odds Strip */}
        <div className="flex items-center gap-3 sm:gap-5">
          <div className="shrink-0 flex items-center justify-center">
            <IndustrialCrate3D
              size="sm"
              phase="idle"
              glowTierId={
                adminMode && adminCrateTestConfig?.forcedTier
                  ? adminCrateTestConfig.forcedTier
                  : 't3'
              }
            />
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <div>
              <h3 className="font-display text-lg sm:text-2xl font-extrabold text-[var(--sf-text)] leading-tight">
                Black Market Supply Crate
              </h3>
              <p className="text-[11px] sm:text-xs text-[var(--sf-text-secondary)] leading-snug mt-0.5">
                Rolls T1–T5 Blueprints, Trap Vouchers, bounded Relics, XP &amp; cosmetics.
              </p>
            </div>

            {/* Transparent T1–T5 Odds Strip */}
            <div className="grid grid-cols-5 gap-1">
              {SINGLE_CRATE_TIER_ODDS.map((row) => {
                const tier = SUPPLY_CRATE_TIER_BY_ID[row.tierId];
                const adminStatus = adminMode
                  ? getAdminCrateOverrideStatus(adminCrateTestConfig)
                  : null;
                const shownPct =
                  adminStatus && adminStatus.active
                    ? formatOddsPct(adminStatus.normalizedPct[row.tierId])
                    : `${row.pct}%`;
                return (
                  <div
                    key={row.tierId}
                    style={{
                      borderColor: tier.cssBorderVar,
                      backgroundColor: tier.cssSoftVar,
                    }}
                    className="rounded-lg border px-1 py-1 text-center"
                  >
                    <div
                      style={{ color: tier.cssVar }}
                      className="text-[9px] sm:text-[10px] font-extrabold uppercase leading-none"
                    >
                      {tier.code}
                    </div>
                    <div className="mt-0.5 font-mono-num text-[10px] sm:text-[11px] font-extrabold text-[var(--sf-text)] leading-none">
                      {shownPct}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 20-Roll High-Tier Pity Guarantee Bar */}
        <div
          data-testid="crate-pity-indicator"
          className="rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] px-2.5 py-1.5 space-y-1"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
            <span className="text-[var(--sf-text-secondary)] truncate">
              {bm.crateRollsSinceHighTier + 1 >= CRATE_PITY_THRESHOLD
                ? 'Next Roll: Guaranteed T4+ (85% T4 / 15% T5)'
                : `${bm.crateRollsSinceHighTier} / ${CRATE_PITY_THRESHOLD} Pity to Guaranteed T4+`}
            </span>
            <span className="font-mono-num text-[10px] font-extrabold uppercase text-[var(--sf-rarity-t4)] shrink-0">
              85% T4 · 15% T5
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[var(--sf-surface-3)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(
                  100,
                  Math.round((bm.crateRollsSinceHighTier / CRATE_PITY_THRESHOLD) * 100)
                )}%`,
                background:
                  bm.crateRollsSinceHighTier + 1 >= CRATE_PITY_THRESHOLD
                    ? 'var(--sf-rarity-t5)'
                    : 'var(--sf-rarity-t4)',
              }}
            />
          </div>
        </div>

        {/* Primary Action Row: OPEN / 750 Bio + Tier Rewards Toggle (Side-by-Side 48px+ on 390px Mobile) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="buy-supply-crate-btn"
            disabled={!adminMode && availableBiomass < SINGLE_SUPPLY_CRATE_COST}
            onClick={onOpenStandardCrate}
            className={`flex-1 min-h-[48px] px-3 sm:px-4 rounded-xl border text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors ${
              adminMode || availableBiomass >= SINGLE_SUPPLY_CRATE_COST
                ? 'bg-[var(--sf-accent)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)] hover:bg-[var(--sf-accent-hover)]'
                : 'bg-[var(--sf-surface)] border-[var(--sf-border)] text-[var(--sf-text-dim)] cursor-not-allowed'
            }`}
          >
            <Dna className="w-4 h-4 shrink-0" />
            <span>
              {adminMode
                ? (() => {
                    const status = getAdminCrateOverrideStatus(adminCrateTestConfig);
                    return status.active && status.badgeLabel
                      ? `Test Open (${status.badgeLabel})`
                      : 'Test Open Crate';
                  })()
                : `Open · ${SINGLE_SUPPLY_CRATE_COST.toLocaleString()} Bio`}
            </span>
          </button>

          <button
            type="button"
            data-testid="crate-odds-toggle"
            onClick={() => setShowOddsDetails((prev) => !prev)}
            className="min-h-[48px] px-3 rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-text-secondary)] text-xs font-bold inline-flex items-center justify-center gap-1 shrink-0"
          >
            <span>Tiers</span>
            {showOddsDetails ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>

        {showOddsDetails && (
          <div className="pt-2 border-t border-[var(--sf-border)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {SUPPLY_CRATE_TIERS.map((tier) => {
              const tierOdd =
                SINGLE_CRATE_TIER_ODDS.find((o) => o.tierId === tier.id)?.pct ?? 0;
              return (
                <div
                  key={tier.id}
                  style={{ borderColor: tier.cssBorderVar }}
                  className="rounded-xl border bg-[var(--sf-surface)] p-2 space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      style={{ color: tier.cssVar }}
                      className="text-[11px] font-extrabold uppercase"
                    >
                      {tier.code} · {tier.rarity}
                    </span>
                    <span className="font-mono-num text-[11px] font-extrabold text-[var(--sf-text)]">
                      {tierOdd}%
                    </span>
                  </div>
                  <p className="text-[10px] text-[var(--sf-text-muted)] leading-snug">
                    {tier.tagline}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Slim Unopened Crate Stash Strip */}
      <section
        data-testid="crate-stash-strip"
        className="rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] px-3 py-2.5 space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Package className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" />
            <h4 className="font-display text-sm font-extrabold uppercase tracking-wide text-[var(--sf-text)] truncate">
              Crate Stash
            </h4>
            {totalStashed === 0 && (
              <span className="text-[11px] text-[var(--sf-text-muted)] truncate hidden sm:inline">
                · Earned from first clears &amp; boss kills
              </span>
            )}
          </div>
          <span className="px-2 py-0.5 rounded-full border border-[var(--sf-border)] bg-[var(--sf-surface)] font-mono-num text-[11px] font-bold text-[var(--sf-text-secondary)] shrink-0">
            {totalStashed} Ready
          </span>
        </div>

        {totalStashed > 0 && (
          <div className="flex flex-wrap gap-2">
            {SUPPLY_CRATE_TIER_ORDER.map((tierId) => {
              const count = bm.crateStash[tierId] ?? 0;
              if (count <= 0) return null;
              const tier = SUPPLY_CRATE_TIER_BY_ID[tierId];
              return (
                <div
                  key={tierId}
                  style={{
                    borderColor: tier.cssBorderVar,
                    backgroundColor: tier.cssSoftVar,
                  }}
                  className="flex-1 min-w-[180px] sm:flex-initial rounded-xl border p-2 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div
                      style={{ color: tier.cssVar }}
                      className="text-[11px] font-extrabold uppercase tracking-wider"
                    >
                      {tier.code} · {tier.name}
                    </div>
                    <div className="font-mono-num text-xs font-extrabold text-[var(--sf-text)]">
                      ×{count} Stashed (Free)
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`open-stashed-crate-btn-${tierId}`}
                    onClick={() => onOpenStashedCrate(tierId)}
                    className="min-h-[48px] px-3.5 rounded-xl border border-[var(--sf-accent)] bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] text-xs font-extrabold uppercase tracking-wide shrink-0 transition-colors"
                  >
                    Open
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Admin Mode Only: Supply Crate Test Controls (isolated from player saves & SF1 exports) */}
      {adminMode && (() => {
        const overrideStatus = getAdminCrateOverrideStatus(adminCrateTestConfig);
        const forcedTier = adminCrateTestConfig?.forcedTier ?? null;
        const rawWeights = adminCrateTestConfig?.customWeights;
        return (
          <section
            data-testid="admin-crate-test-controls"
            className="rounded-2xl border-2 border-[var(--sf-accent-border)] bg-[var(--sf-surface-2)] p-3 sm:p-4 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded border border-[var(--sf-accent-border)] bg-[var(--sf-accent-soft)] font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-admin-text)]">
                  ADMIN
                </span>
                <h4 className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wide text-[var(--sf-text)]">
                  Supply Crate Test Controls
                </h4>
                <span
                  data-testid="admin-crate-override-badge"
                  className={`px-2.5 py-0.5 rounded-full border font-mono-num text-[11px] font-extrabold uppercase tracking-wide ${
                    overrideStatus.active
                      ? 'border-[var(--sf-warning-border)] bg-[var(--sf-warning-soft)] text-[var(--sf-warning-text)]'
                      : 'border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text-muted)]'
                  }`}
                >
                  {overrideStatus.badgeLabel ?? 'Normal Odds'}
                </span>
              </div>

              <button
                type="button"
                data-testid="admin-crate-reset-odds-btn"
                onClick={() => onResetAdminCrateTestConfig?.()}
                className="min-h-[48px] px-3.5 rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-text-secondary)] text-xs font-extrabold uppercase tracking-wide shrink-0 transition-colors"
              >
                Reset to Default Odds
              </button>
            </div>

            {/* Force Next Roll Tier One-Tap Chips */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--sf-text-secondary)]">
                Force Next Roll Tier
              </div>
              <div
                data-testid="admin-force-tier-group"
                className="grid grid-cols-3 sm:grid-cols-6 gap-1.5"
              >
                <button
                  type="button"
                  data-testid="admin-force-tier-normal"
                  onClick={() => onSetAdminForcedCrateTier?.(null)}
                  className={`min-h-[48px] px-2 rounded-xl border text-xs font-extrabold uppercase tracking-wide transition-colors ${
                    forcedTier === null
                      ? 'border-[var(--sf-accent)] bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                      : 'border-[var(--sf-border-strong)] bg-[var(--sf-surface)] text-[var(--sf-text-secondary)] hover:bg-[var(--sf-surface-hover)]'
                  }`}
                >
                  Normal Odds
                </button>
                {SUPPLY_CRATE_TIER_ORDER.map((tierId) => {
                  const tier = SUPPLY_CRATE_TIER_BY_ID[tierId];
                  const selected = forcedTier === tierId;
                  return (
                    <button
                      key={tierId}
                      type="button"
                      data-testid={`admin-force-tier-${tierId}`}
                      onClick={() => onSetAdminForcedCrateTier?.(tierId)}
                      style={
                        selected
                          ? {
                              borderColor: tier.cssVar,
                              backgroundColor: tier.cssSoftVar,
                              color: tier.cssVar,
                            }
                          : { borderColor: tier.cssBorderVar }
                      }
                      className={`min-h-[48px] px-2 rounded-xl border text-xs font-extrabold uppercase tracking-wide transition-colors ${
                        selected
                          ? 'shadow-sm'
                          : 'bg-[var(--sf-surface)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-hover)]'
                      }`}
                    >
                      Force {tier.code}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Drop Chance Weights (T1–T5, live-normalized to 100%) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--sf-text-secondary)]">
                  Custom Drop Chance Weights (T1–T5)
                </span>
                <span
                  data-testid="admin-weights-total-label"
                  className="font-mono-num text-[11px] font-extrabold text-[var(--sf-accent-text)]"
                >
                  Normalized Total: 100%
                </span>
              </div>
              <div
                data-testid="admin-custom-weights-grid"
                className="grid grid-cols-2 sm:grid-cols-5 gap-2"
              >
                {SUPPLY_CRATE_TIER_ORDER.map((tierId) => {
                  const tier = SUPPLY_CRATE_TIER_BY_ID[tierId];
                  const defaultPct =
                    SINGLE_CRATE_TIER_ODDS.find((r) => r.tierId === tierId)?.pct ?? 0;
                  const weightVal = rawWeights ? rawWeights[tierId] : defaultPct;
                  const effectivePct = overrideStatus.normalizedPct[tierId];
                  return (
                    <label
                      key={tierId}
                      style={{ borderColor: tier.cssBorderVar }}
                      className="rounded-xl border bg-[var(--sf-surface)] p-2 space-y-1.5 block"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          style={{ color: tier.cssVar }}
                          className="text-[11px] font-extrabold uppercase"
                        >
                          {tier.code}
                        </span>
                        <span className="font-mono-num text-[11px] font-extrabold text-[var(--sf-text)]">
                          {formatOddsPct(effectivePct)}
                        </span>
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        step={1}
                        aria-label={`${tier.code} drop weight`}
                        data-testid={`admin-weight-input-${tierId}`}
                        value={weightVal}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          onSetAdminCustomCrateWeight?.(
                            tierId,
                            Number.isFinite(parsed) ? Math.max(0, parsed) : 0
                          );
                        }}
                        className="w-full min-h-[40px] px-2 rounded-lg border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] font-mono-num text-xs font-bold text-[var(--sf-text)]"
                      />
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        aria-label={`${tier.code} drop weight slider`}
                        value={Math.min(100, Math.round(weightVal))}
                        onChange={(e) =>
                          onSetAdminCustomCrateWeight?.(tierId, Number(e.target.value))
                        }
                        className="w-full accent-[var(--sf-accent)]"
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })()}

      {/* Relic Inventory Vault & 3-Slot Active Loadout */}
      <section
        data-testid="black-market-relics-section"
        className="rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-3.5 sm:p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--sf-secondary-text)] shrink-0" />
            <h4 className="font-display text-base font-extrabold uppercase tracking-wide text-[var(--sf-text)]">
              Relic Inventory Vault ({ownedRelicsSorted.length}/{BLACK_MARKET_RELICS.length})
            </h4>
          </div>
          <div
            data-testid="relic-buff-cap-indicator"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[var(--sf-warning-border)] bg-[var(--sf-warning-soft)] text-[var(--sf-warning-text)] font-mono-num text-[11px] font-extrabold self-start sm:self-center"
          >
            <span>
              {overwatchEquipped && overwatchTargetName
                ? `2.50× Cap (2.65× on ${overwatchTargetName})`
                : '2.50× Global Buff Cap'}
            </span>
          </div>
        </div>

        {/* 3-Slot Active Loadout Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--sf-text-muted)] font-semibold">
            <span>Active Loadout ({bm.equippedRelics.length}/{MAX_EQUIPPED_RELICS} Equipped)</span>
            <span>Only equipped Relics apply in combat</span>
          </div>
          <div
            data-testid="relic-active-loadout-bar"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2"
          >
            {Array.from({ length: MAX_EQUIPPED_RELICS }, (_, slotIdx) => {
              const relicId = bm.equippedRelics[slotIdx];
              const relic = relicId ? BLACK_MARKET_RELIC_BY_ID[relicId] : null;
              const tier = relic ? SUPPLY_CRATE_TIER_BY_ID[relic.tier] : null;
              if (!relic || !tier) {
                return (
                  <div
                    key={slotIdx}
                    className="min-h-[60px] rounded-xl border border-dashed border-[var(--sf-border-strong)] bg-[var(--sf-surface)]/60 px-3 py-2 flex items-center justify-center text-xs font-bold text-[var(--sf-text-dim)]"
                  >
                    Slot {slotIdx + 1} · Empty
                  </div>
                );
              }
              return (
                <div
                  key={relic.id}
                  style={{
                    borderColor: tier.cssBorderVar,
                    backgroundColor: tier.cssSoftVar,
                  }}
                  className="min-h-[60px] rounded-xl border px-2.5 py-2 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span style={{ color: tier.cssVar }} className="shrink-0">
                      {RELIC_ICON_MAP[relic.id]}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[var(--sf-text)] truncate">
                        {relic.name}
                      </div>
                      <div className="text-[10px] font-bold text-[var(--sf-text-secondary)] truncate">
                        {relic.shortEffect}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`relic-slot-unequip-${slotIdx}`}
                    onClick={() => onToggleRelic(relic.id)}
                    className="min-h-[48px] px-2.5 rounded-lg border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-text)] text-[11px] font-bold shrink-0"
                  >
                    Unequip
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Owned Relics List (Sorted T1 -> T5) */}
        <div data-testid="relic-vault-owned-list" className="space-y-2">
          {ownedRelicsSorted.length === 0 ? (
            <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-3 text-xs text-[var(--sf-text-muted)]">
              No Relics owned yet. Open Supply Crates to collect bounded combat Relics and spare duplicates you can salvage for Biomass.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {ownedRelicsSorted.map((relic) => {
                const count = bm.relicsOwned[relic.id] ?? 1;
                const spares = Math.max(0, count - 1);
                const equipped = bm.equippedRelics.includes(relic.id);
                const tier = SUPPLY_CRATE_TIER_BY_ID[relic.tier];
                const salvageVal = getRelicSalvageValue(relic.id);

                return (
                  <div
                    key={relic.id}
                    style={{
                      borderColor: equipped ? tier.cssBorderVar : 'var(--sf-border-strong)',
                    }}
                    className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 ${
                      equipped ? 'bg-[var(--sf-secondary-soft)]' : 'bg-[var(--sf-surface)]'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            style={{
                              color: tier.cssVar,
                              backgroundColor: tier.cssSoftVar,
                              borderColor: tier.cssBorderVar,
                            }}
                            className="w-9 h-9 rounded-lg border flex items-center justify-center shrink-0"
                          >
                            {RELIC_ICON_MAP[relic.id]}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs sm:text-sm font-extrabold text-[var(--sf-text)] truncate">
                                {relic.name}
                              </span>
                              <span
                                style={{
                                  color: tier.cssVar,
                                  borderColor: tier.cssBorderVar,
                                  backgroundColor: tier.cssSoftVar,
                                }}
                                className="px-1.5 py-0.5 rounded border text-[9px] font-extrabold uppercase tracking-wider"
                              >
                                {tier.code}
                              </span>
                            </div>
                            <div className="text-[11px] font-bold text-[var(--sf-accent-text)]">
                              {relic.shortEffect}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span
                            data-testid={`relic-count-${relic.id}`}
                            className="px-2 py-0.5 rounded-full border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] font-mono-num text-[11px] font-extrabold text-[var(--sf-text)]"
                          >
                            ×{count}
                          </span>
                          {relic.hitsGlobalBuffCap && (
                            <span
                              data-testid={`relic-cap-badge-${relic.id}`}
                              className="px-1.5 py-0.5 rounded border border-[var(--sf-warning-border)] bg-[var(--sf-warning-soft)] text-[var(--sf-warning-text)] font-mono-num text-[9px] font-extrabold uppercase"
                            >
                              {relic.id === 'overwatch_core' ? '2.65× Cap' : '2.50× Cap'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-testid={`relic-card-${relic.id}`}
                        onClick={() => onToggleRelic(relic.id)}
                        className={`flex-1 min-h-[48px] px-3 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors ${
                          equipped
                            ? 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]'
                            : 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                        }`}
                      >
                        {equipped ? (
                          <>
                            <Check className="w-4 h-4 shrink-0" />
                            <span>Equipped · Unequip</span>
                          </>
                        ) : (
                          <span>Equip</span>
                        )}
                      </button>

                      {spares > 0 && (
                        <button
                          type="button"
                          data-testid={`relic-salvage-btn-${relic.id}`}
                          onClick={(ev) => handleSalvageClick(relic.id, ev)}
                          className="min-h-[48px] px-3 rounded-xl border border-[var(--sf-success-border)] bg-[var(--sf-success-soft)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-bio-text)] font-mono-num text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shrink-0 transition-colors"
                        >
                          <Recycle className="w-3.5 h-3.5 shrink-0" />
                          <span>Salvage (+{formatCompactBiomass(salvageVal)})</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {ownsOverwatch && (
          <div className="rounded-xl border border-[var(--sf-warning-border)] bg-[var(--sf-warning-soft)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-[var(--sf-warning-text)]">
                Overwatch Core Target (+0.15× Cap Headroom)
              </div>
              <div className="text-[11px] text-[var(--sf-text-secondary)]">
                Choose the one turret allowed to stack up to 2.65× external buffs.
              </div>
            </div>
            <select
              data-testid="overwatch-target-select"
              value={bm.overwatchTargetTowerId ?? ''}
              onChange={(e) => onSetOverwatchTarget(e.target.value || null)}
              className="min-h-[48px] px-3 rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] text-[var(--sf-text)] text-xs font-bold"
            >
              <option value="">None Selected</option>
              {combatTowers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Unowned / Locked Relic Catalog */}
        {lockedRelicsSorted.length > 0 && (
          <div className="pt-2 border-t border-[var(--sf-border)] space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--sf-text-muted)]">
              Undiscovered Relics ({lockedRelicsSorted.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {lockedRelicsSorted.map((relic) => {
                const tier = SUPPLY_CRATE_TIER_BY_ID[relic.tier];
                const tierOdd =
                  SINGLE_CRATE_TIER_ODDS.find((o) => o.tierId === relic.tier)?.pct ?? 0;
                const isPeeked = peekedRelicId === relic.id;
                return (
                  <button
                    key={relic.id}
                    type="button"
                    data-testid={`relic-locked-${relic.id}`}
                    aria-pressed={isPeeked}
                    onClick={() => {
                      triggerRadarFeedback();
                      setPeekedRelicId((prev) => (prev === relic.id ? null : relic.id));
                    }}
                    className={`min-h-[56px] p-2.5 rounded-xl border bg-[var(--sf-surface)]/75 text-left flex flex-col justify-between gap-1.5 transition-colors ${
                      isPeeked
                        ? 'border-[var(--sf-accent)]'
                        : 'border-[var(--sf-border)] hover:border-[var(--sf-accent-border)]'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--sf-text)] truncate">
                        {relic.name}
                      </span>
                      <div className="inline-flex items-center gap-1 shrink-0">
                        <span
                          style={{ color: tier.cssVar }}
                          className="text-[9px] font-extrabold uppercase"
                        >
                          {tier.code}
                        </span>
                        <Lock className="w-3 h-3 text-[var(--sf-text-dim)]" />
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold text-[var(--sf-text-muted)] truncate">
                      {relic.shortEffect}
                    </span>
                    <ClassifiedBeaconBadge active={isPeeked} className="self-start" />
                    {isPeeked && (
                      <ClassifiedIntelPeek
                        testId={`relic-locked-intel-${relic.id}`}
                        tag="CLASSIFIED · SUPPLY DROP"
                        subtitle={`${tier.code} · ${tier.rarity} (${tierOdd}%)`}
                        title={relic.name}
                        detail={`Drops from ${tier.code} ${tier.name} Supply Crates (${tierOdd}% tier roll chance; 20-roll pity boosts T4/T5). Effect: ${relic.shortEffect}.`}
                        triggerKey={`relic:${relic.id}`}
                        className="w-full"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Black Market Cosmetics (0% Combat Bonus) */}
      <section
        data-testid="black-market-cosmetics-section"
        className="rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-3.5 sm:p-4 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--sf-star-text)] shrink-0" />
            <h4 className="font-display text-base font-extrabold uppercase tracking-wide text-[var(--sf-text)]">
              Crate Finishes &amp; FX
            </h4>
          </div>
          <span className="text-[11px] font-bold text-[var(--sf-text-muted)]">
            0% Combat Bonus
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {BLACK_MARKET_COSMETICS.map((cos) => {
            const owned = bm.ownedCosmetics.includes(cos.id);
            const equipped = bm.equippedCrateCosmeticId === cos.id;
            return (
              <button
                key={cos.id}
                type="button"
                disabled={!owned}
                onClick={() => onEquipCrateCosmetic(equipped ? null : cos.id)}
                className={`min-h-[56px] p-2 rounded-xl border text-left flex flex-col justify-between gap-1 ${
                  equipped
                    ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)]'
                    : owned
                      ? 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)]'
                      : 'bg-[var(--sf-surface)]/55 border-[var(--sf-border)] opacity-65 cursor-not-allowed'
                }`}
              >
                <span className="text-[11px] font-bold text-[var(--sf-text)] leading-tight">
                  {cos.name}
                </span>
                <span className="text-[10px] font-bold text-[var(--sf-text-muted)]">
                  {equipped ? 'Equipped' : owned ? 'Equip' : 'Locked'}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
