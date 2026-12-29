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
 * Compact, non-blocking live Boss HP Bar displayed at the top of the playfield
 * whenever a Level or Endless Boss is active on the map.
 * Fully theme-aware across all 5 palettes (including Daylight).
 */
export const BossHpBar: React.FC<BossHpBarProps> = ({
  boss,
  shiftedDown = false,
}) => {
  const def = ENEMY_BY_ID[boss.archetype];
  const hpPct = Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100));
  const shieldPct =
    boss.shieldHp > 0 && boss.shieldMaxHp > 0
      ? Math.max(0, Math.min(100, (boss.shieldHp / boss.shieldMaxHp) * 100))
      : 0;

  return (
    <div
      data-testid="boss-hp-bar"
      aria-live="polite"
      className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 w-[min(92%,390px)] transition-all ${
        shiftedDown ? 'top-12 sm:top-2.5' : 'top-2.5'
      }`}
    >
      <div className="bg-[var(--sf-surface)]/95 border border-[var(--sf-danger-border)] rounded-lg px-3 py-2 shadow-xl">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 shrink-0 rounded bg-[var(--sf-surface-2)] border border-[var(--sf-danger-border)] flex items-center justify-center">
              {def ? (
                <EnemyGlyph shape={def.shape} color={def.color} enemyId={def.id} className="w-5 h-5" />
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

          <div className="flex items-center gap-2 shrink-0 font-mono-num text-[11px]">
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
              className="font-bold text-[var(--sf-danger-text)]"
            >
              {boss.hp.toLocaleString()} / {boss.maxHp.toLocaleString()}
            </span>
          </div>
        </div>

        {/* HP Track */}
        <div className="h-2.5 w-full rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] overflow-hidden">
          <div
            className="h-full bg-[var(--sf-danger-text)] transition-[width] duration-100"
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

        {/* Active Status Effect Indicators */}
        {(boss.burning || boss.slowed || boss.shredded || boss.stunned) && (
          <div className="flex items-center gap-1.5 mt-1.5 text-[9px] font-mono-num font-bold uppercase tracking-wider">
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
