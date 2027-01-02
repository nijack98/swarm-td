import React from 'react';
import { Skull } from 'lucide-react';
import { ENEMY_BY_ID } from '../config/enemies';
import { ActiveBossHudInfo } from '../config/types';
import { EnemyGlyph } from './EnemyGlyph';

interface BossHpBarProps {
  boss: ActiveBossHudInfo;
  shiftedDown?: boolean;
}

/**
 * Compact, non-blocking live Boss HP, Bio-Shield & Multi-Phase Bar displayed at the
 * top of the playfield whenever a Sector or Endless Boss is active on the map.
 * Uses strictly `--sf-*` CSS theme tokens with zero hardcoded colours so contrast holds
 * across all light and dark palettes on both 390x844 portrait and 844x390 landscape.
 */
export const BossHpBar: React.FC<BossHpBarProps> = ({
  boss,
  shiftedDown = false,
}) => {
  const def = ENEMY_BY_ID[boss.archetype];
  const hpPct = Math.max(
    0,
    Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100)
  );
  const shieldPct =
    boss.shieldHp > 0 && boss.shieldMaxHp > 0
      ? Math.max(0, Math.min(100, (boss.shieldHp / boss.shieldMaxHp) * 100))
      : 0;

  const showPhaseSegments =
    boss.totalPhases === 3 ||
    ((boss.phase ?? 0) > 0 && (boss.totalPhases ?? 1) > 1);
  const totalPhases = boss.totalPhases ?? 3;
  const activePhase = Math.max(1, Math.min(totalPhases, boss.phase ?? 1));
  const phaseLabel =
    boss.phaseLabel ?? `P${activePhase} / P${totalPhases}`;

  const hasStatusPills = Boolean(
    boss.overloadTransition ||
      boss.armorSurgeActive ||
      boss.vulnerableActive ||
      boss.burning ||
      boss.slowed ||
      boss.shredded ||
      boss.stunned
  );

  return (
    <div
      data-testid="boss-hp-bar"
      aria-live="polite"
      className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 w-[min(92%,390px)] transition-all ${
        shiftedDown ? 'top-12 sm:top-2.5' : 'top-2.5'
      }`}
    >
      <div
        className={`bg-[var(--sf-surface)]/95 border rounded-lg px-2.5 py-1.5 sm:px-3 sm:py-2 shadow-xl ${
          boss.overloadTransition
            ? 'border-[var(--sf-warning-border)]'
            : 'border-[var(--sf-danger-border)]'
        }`}
      >
        {/* Header Row: Glyph, Boss Badge, Truncated Title, Shield & HP Readouts */}
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="w-6 h-6 shrink-0 rounded bg-[var(--sf-surface-2)] border border-[var(--sf-danger-border)] flex items-center justify-center">
              {def ? (
                <EnemyGlyph
                  shape={def.shape}
                  color={def.color}
                  enemyId={def.id}
                  className="w-5 h-5"
                />
              ) : (
                <Skull className="w-3.5 h-3.5 text-[var(--sf-danger-text)]" />
              )}
            </div>
            <div className="min-w-0 flex items-center gap-1.5">
              <span className="text-[10px] font-mono-num font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] shrink-0">
                BOSS
              </span>
              <span className="font-display text-sm font-extrabold text-[var(--sf-text)] tracking-wide truncate">
                {boss.name}
              </span>
              {boss.extraBossCount > 0 && (
                <span className="text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] shrink-0">
                  +{boss.extraBossCount}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 font-mono-num text-[11px]">
            {boss.shieldHp > 0 && (
              <span
                data-testid="boss-shield-readout"
                className="font-bold text-[var(--sf-bio-text)]"
              >
                SHD {boss.shieldHp.toLocaleString()}
              </span>
            )}
            <span
              data-testid="boss-hp-readout"
              className={`font-bold ${
                boss.overloadTransition
                  ? 'text-[var(--sf-warning-text)]'
                  : 'text-[var(--sf-danger-text)]'
              }`}
            >
              {boss.hp.toLocaleString()} / {boss.maxHp.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Multi-Phase 3-Segment Tactical Indicator */}
        {showPhaseSegments && (
          <div
            data-testid="boss-phase-segments"
            className="flex items-center justify-between gap-2 mb-1"
          >
            <div className="flex items-center gap-1 flex-1 max-w-[132px]">
              {Array.from({ length: totalPhases }, (_, idx) => {
                const segPhase = idx + 1;
                const isCleared = segPhase < activePhase;
                const isCurrent = segPhase === activePhase;
                const segClasses = isCurrent
                  ? boss.overloadTransition
                    ? 'bg-[var(--sf-warning-text)] border-[var(--sf-warning-border)]'
                    : 'bg-[var(--sf-danger-text)] border-[var(--sf-danger-border)]'
                  : isCleared
                    ? 'bg-[var(--sf-danger-soft)] border-[var(--sf-danger-border)] opacity-75'
                    : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] opacity-60';
                return (
                  <span
                    key={segPhase}
                    data-phase-segment={segPhase}
                    data-phase-state={
                      isCurrent ? 'active' : isCleared ? 'cleared' : 'upcoming'
                    }
                    className={`h-1.5 flex-1 rounded-sm border transition-colors ${segClasses}`}
                  />
                );
              })}
            </div>
            <span
              className={`font-mono-num text-[9px] font-bold uppercase tracking-wider truncate ${
                boss.overloadTransition
                  ? 'text-[var(--sf-warning-text)]'
                  : 'text-[var(--sf-text-secondary)]'
              }`}
            >
              {phaseLabel}
            </span>
          </div>
        )}

        {/* Primary HP Track */}
        <div className="h-2.5 w-full rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] overflow-hidden">
          <div
            className={`h-full transition-[width] duration-100 ${
              boss.overloadTransition
                ? 'bg-[var(--sf-warning-text)]'
                : 'bg-[var(--sf-danger-text)]'
            }`}
            style={{ width: `${hpPct}%` }}
          />
        </div>

        {/* Dedicated Secondary Bio-Shield Bar (when active) */}
        {shieldPct > 0 && (
          <div className="mt-1 h-1.5 w-full rounded bg-[var(--sf-surface-3)] border border-[var(--sf-success-border)] overflow-hidden">
            <div
              className="h-full bg-[var(--sf-bio-text)] transition-[width] duration-100"
              style={{ width: `${shieldPct}%` }}
            />
          </div>
        )}

        {/* Active Boss Ability & Status Effect Pills */}
        {hasStatusPills && (
          <div className="flex flex-wrap items-center gap-1 mt-1 text-[9px] font-mono-num font-bold uppercase tracking-wider">
            {boss.overloadTransition && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]">
                OVERLOAD
              </span>
            )}
            {boss.armorSurgeActive && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] text-[var(--sf-star-text)]">
                ARMOR SURGE
              </span>
            )}
            {boss.vulnerableActive && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]">
                EXPOSED +DMG
              </span>
            )}
            {boss.burning && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]">
                BURN
              </span>
            )}
            {boss.slowed && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]">
                SLOW
              </span>
            )}
            {boss.shredded && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--sf-surface-2)] border border-[var(--sf-border-strong)] text-[var(--sf-admin-text)]">
                SHRED
              </span>
            )}
            {boss.stunned && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]">
                STUN
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
