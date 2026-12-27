import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Dna,
  Lock,
  Package,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  BLACK_MARKET_COSMETICS,
  BLACK_MARKET_RELICS,
  MAX_EQUIPPED_RELICS,
  SUPPLY_CRATE_TIERS,
  sanitizeBlackMarketState,
} from '../config/supplyCrates';
import { TOWER_DEFS } from '../config/towers';
import { BlackMarketRelicId, SaveData, SupplyCrateTierId } from '../config/types';
import { formatCompactBiomass } from '../config/upgrades';
import { getAvailableBiomass } from '../engine/progression';

interface BlackMarketPanelProps {
  save: SaveData;
  adminMode?: boolean;
  onOpenSupplyCrate: (tierId: SupplyCrateTierId) => void;
  onToggleRelic: (relicId: BlackMarketRelicId) => void;
  onSetOverwatchTarget: (towerId: string | null) => void;
  onEquipCrateCosmetic: (cosmeticId: string | null) => void;
}

export const BlackMarketPanel: React.FC<BlackMarketPanelProps> = ({
  save,
  adminMode = false,
  onOpenSupplyCrate,
  onToggleRelic,
  onSetOverwatchTarget,
  onEquipCrateCosmetic,
}) => {
  const [expandedOdds, setExpandedOdds] = useState<SupplyCrateTierId | null>(null);
  const bm = sanitizeBlackMarketState(save.blackMarket);
  const availableBiomass = getAvailableBiomass(save);
  const ownsOverwatch = bm.ownedRelics.includes('overwatch_core');
  const combatTowers = TOWER_DEFS.filter((t) => t.placementType !== 'barricade');

  return (
    <div data-testid="black-market-panel" className="space-y-4">
      {/* 100% Biomass / Zero Real Money Banner */}
      <div className="rounded-2xl border border-[var(--sf-success-border)] bg-[var(--sf-success-soft)] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h3 className="font-display text-base sm:text-lg font-extrabold uppercase tracking-wide text-[var(--sf-text)]">
            Black Market Supply Bay
          </h3>
          <p className="text-xs sm:text-sm text-[var(--sf-text-secondary)]">
            100% Biomass · Zero Real Money · Every turret also unlocks with Armoury Stars.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] text-[var(--sf-bio-text)] font-mono-num text-sm font-extrabold self-start sm:self-center">
          <Dna className="w-4 h-4 shrink-0" />
          <span>{adminMode ? '∞' : formatCompactBiomass(availableBiomass)}</span>
          <span className="text-[11px] font-bold text-[var(--sf-text-muted)]">
            ({bm.totalOpened} opened)
          </span>
        </div>
      </div>

      {/* 5-Tier Supply Crate Store */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {SUPPLY_CRATE_TIERS.map((tier) => {
          const affordable = adminMode || availableBiomass >= tier.biomassCost;
          const isOddsOpen = expandedOdds === tier.id;
          return (
            <div
              key={tier.id}
              data-testid={`crate-tier-card-${tier.id}`}
              style={{ borderColor: tier.cssBorderVar }}
              className="rounded-2xl border bg-[var(--sf-surface-2)] p-3.5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      style={{
                        color: tier.cssVar,
                        backgroundColor: tier.cssSoftVar,
                        borderColor: tier.cssBorderVar,
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wider"
                    >
                      {tier.code} · {tier.rarity}
                    </span>
                    <h4 className="mt-1 font-display text-lg font-extrabold text-[var(--sf-text)]">
                      {tier.name} Crate
                    </h4>
                  </div>
                  <div
                    style={{
                      color: tier.cssVar,
                      backgroundColor: tier.cssSoftVar,
                      borderColor: tier.cssBorderVar,
                    }}
                    className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0"
                  >
                    <Package className="w-5 h-5" />
                  </div>
                </div>

                <p className="text-xs text-[var(--sf-text-secondary)] leading-relaxed">
                  {tier.tagline}
                </p>

                <button
                  type="button"
                  data-testid={`crate-odds-toggle-${tier.id}`}
                  onClick={() => setExpandedOdds(isOddsOpen ? null : tier.id)}
                  className="w-full min-h-[40px] px-2.5 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-text-muted)] text-xs font-bold flex items-center justify-between"
                >
                  <span>Drop Odds</span>
                  {isOddsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {isOddsOpen && (
                  <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2.5 space-y-1.5">
                    {tier.odds.map((row) => (
                      <div key={row.label} className="flex items-start justify-between gap-2 text-[11px]">
                        <div className="text-[var(--sf-text-secondary)]">
                          <span className="font-bold text-[var(--sf-text)]">{row.label}</span>{' '}
                          <span className="text-[var(--sf-text-muted)]">({row.detail})</span>
                        </div>
                        <span
                          style={{ color: tier.cssVar }}
                          className="font-mono-num font-extrabold shrink-0"
                        >
                          {row.pct}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                data-testid={`open-crate-btn-${tier.id}`}
                disabled={!affordable}
                onClick={() => onOpenSupplyCrate(tier.id)}
                className={`w-full min-h-[48px] rounded-xl border text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors ${
                  affordable
                    ? 'bg-[var(--sf-accent)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)] hover:bg-[var(--sf-accent-hover)]'
                    : 'bg-[var(--sf-surface)] border-[var(--sf-border)] text-[var(--sf-text-dim)] cursor-not-allowed'
                }`}
              >
                <Dna className="w-4 h-4 shrink-0" />
                <span>
                  {adminMode
                    ? `Test Open ${tier.code}`
                    : `Open · ${tier.biomassCost.toLocaleString()} Bio`}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Relic Loadout (Max 3 Equipped, Bounded within 2.50x Cap) */}
      <section
        data-testid="black-market-relics-section"
        className="rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-3.5 sm:p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--sf-secondary-text)] shrink-0" />
            <h4 className="font-display text-base font-extrabold uppercase tracking-wide text-[var(--sf-text)]">
              Relics ({bm.equippedRelics.length}/{MAX_EQUIPPED_RELICS} Equipped)
            </h4>
          </div>
          <span className="text-[11px] font-bold text-[var(--sf-text-muted)]">
            Bounded inside global 2.50× buff cap (Overwatch Core: +0.15× on 1 turret)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {BLACK_MARKET_RELICS.map((relic) => {
            const owned = bm.ownedRelics.includes(relic.id);
            const equipped = bm.equippedRelics.includes(relic.id);
            return (
              <button
                key={relic.id}
                type="button"
                disabled={!owned}
                data-testid={`relic-card-${relic.id}`}
                onClick={() => onToggleRelic(relic.id)}
                className={`min-h-[68px] p-2.5 rounded-xl border text-left transition-colors flex flex-col justify-between gap-1 ${
                  equipped
                    ? 'bg-[var(--sf-secondary-soft)] border-[var(--sf-secondary-border)]'
                    : owned
                      ? 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)]'
                      : 'bg-[var(--sf-surface)]/60 border-[var(--sf-border)] opacity-75 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="text-xs font-extrabold text-[var(--sf-text)]">
                    {relic.name}
                  </span>
                  {equipped ? (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-[var(--sf-secondary-text)]">
                      <Check className="w-3 h-3" /> ON
                    </span>
                  ) : !owned ? (
                    <Lock className="w-3.5 h-3.5 text-[var(--sf-text-dim)]" />
                  ) : (
                    <span className="text-[10px] font-bold text-[var(--sf-text-muted)]">
                      EQUIP
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-bold text-[var(--sf-accent-text)]">
                  {relic.shortEffect}
                </span>
              </button>
            );
          })}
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
