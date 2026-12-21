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
      <div className="bg-[#0e151f]/92 border border-rose-500/65 rounded-lg px-3 py-2 shadow-xl">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 shrink-0 rounded bg-[#182230] border border-rose-500/40 flex items-center justify-center">
              {def ? (
                <EnemyGlyph shape={def.shape} color={def.color} className="w-5 h-5" />
              ) : (
                <Skull className="w-3.5 h-3.5 text-rose-400" />
              )}
            </div>
            <div className="min-w-0 flex items-center gap-1.5">
              <span className="text-[10px] font-mono-num font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/45 text-rose-300 shrink-0">
                BOSS
              </span>
              <span className="font-display text-sm font-extrabold text-slate-100 tracking-wide truncate">
                {boss.name}
              </span>
              {boss.extraBossCount > 0 && (
                <span className="text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/45 text-amber-300 shrink-0">
                  +{boss.extraBossCount}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 font-mono-num text-[11px]">
            {boss.shieldHp > 0 && (
              <span
                data-testid="boss-shield-readout"
                className="font-bold text-lime-300"
              >
                SHD {boss.shieldHp.toLocaleString()}
              </span>
            )}
            <span data-testid="boss-hp-readout" className="font-bold text-rose-200">
              {boss.hp.toLocaleString()} / {boss.maxHp.toLocaleString()}
            </span>
          </div>
        </div>

        {/* HP Track */}
        <div className="h-2.5 w-full rounded bg-[#17212e] border border-[#2a384a] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-[width] duration-100"
            style={{ width: `${hpPct}%` }}
          />
        </div>

        {/* Dedicated Secondary Bio-Shield Bar (when active) */}
        {shieldPct > 0 && (
          <div className="mt-1 h-1.5 w-full rounded bg-[#142019] border border-lime-500/40 overflow-hidden">
            <div
              className="h-full bg-lime-400 transition-[width] duration-100"
              style={{ width: `${shieldPct}%` }}
            />
          </div>
        )}

        {/* Active Status Effect Indicators */}
        {(boss.burning || boss.slowed || boss.shredded || boss.stunned) && (
          <div className="flex items-center gap-1.5 mt-1.5 text-[9px] font-mono-num font-bold uppercase tracking-wider">
            {boss.burning && (
              <span className="px-1.5 py-0.5 rounded bg-orange-500/20 border border-orange-400/45 text-orange-300">
                BURN
              </span>
            )}
            {boss.slowed && (
              <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/45 text-sky-300">
                SLOW
              </span>
            )}
            {boss.shredded && (
              <span className="px-1.5 py-0.5 rounded bg-violet-500/20 border border-violet-400/45 text-violet-300">
                SHRED
              </span>
            )}
            {boss.stunned && (
              <span className="px-1.5 py-0.5 rounded bg-yellow-500/20 border border-yellow-400/45 text-yellow-300">
                STUN
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
