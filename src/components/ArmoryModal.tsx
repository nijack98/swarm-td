import React from 'react';
import { Check, Lock, X } from 'lucide-react';
import { TOWER_DEFS } from '../config/towers';
import { SaveData } from '../config/types';
import { canEffectiveUnlockTower } from '../engine/adminMode';
import { getAvailableStars } from '../engine/progression';
import { StarGlyph, TowerGlyph } from './TowerGlyph';

interface ArmoryModalProps {
  save: SaveData;
  adminMode?: boolean;
  onUnlockTower: (towerId: string) => void;
  onClose: () => void;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  save,
  adminMode = false,
  onUnlockTower,
  onClose,
}) => {
  const availableStars = getAvailableStars(save);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-[#070a0f]/88"
      role="dialog"
      aria-modal="true"
      aria-label="Tower Armory"
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-[#111821] border border-[#29384a] rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-[#223041] shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-2xl font-bold tracking-wide text-slate-100">
                Tower Armory
              </h2>
              {adminMode && (
                <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-400/70 text-amber-200 font-mono-num text-[10px] font-extrabold uppercase tracking-wider">
                  ADMIN
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {adminMode
                ? 'Admin Mode active: all weapon platforms are unlocked for testing without touching your real save.'
                : 'Stars are earned from 5-star sector challenges and spent exclusively to unlock weapon platforms.'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div
              data-testid="armory-stars-balance"
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 border ${
                adminMode
                  ? 'bg-fuchsia-950/40 border-fuchsia-400/60'
                  : 'bg-[#17212d] border-[#2a394b]'
              }`}
            >
              <StarGlyph filled className="w-4 h-4" />
              <span className="font-mono-num text-sm font-bold text-amber-400">
                {adminMode ? '∞' : availableStars}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Armory"
              className="w-10 h-10 flex items-center justify-center rounded-lg bg-[#1a2431] hover:bg-[#243345] text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Tower Grid */}
        <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
          {TOWER_DEFS.map((tower) => {
            const unlocked = save.unlockedTowers.includes(tower.id);
            const affordable = canEffectiveUnlockTower(save, tower.id, adminMode);
            const t1 = tower.tiers[0];

            return (
              <div
                key={tower.id}
                className={`flex flex-col justify-between p-4 rounded-xl border ${
                  unlocked
                    ? 'bg-[#151e29] border-[#2b3c50]'
                    : 'bg-[#0e141c] border-[#1f2b3a]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-lg bg-[#0c1219] border border-[#263445] flex items-center justify-center shrink-0">
                        <TowerGlyph archetype={tower.archetype} className="w-7 h-7" />
                      </div>
                      <div>
                        <div className="font-display text-lg font-bold text-slate-100 leading-tight">
                          {tower.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {tower.shortRole} · ${tower.buildCost} build
                        </div>
                      </div>
                    </div>

                    {unlocked ? (
                      <span className="flex items-center gap-1 text-xs font-semibold text-emerald-400 shrink-0">
                        <Check className="w-3.5 h-3.5" />
                        Unlocked
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-xs font-mono-num font-bold text-amber-400 shrink-0">
                        <StarGlyph filled className="w-3.5 h-3.5" />
                        {tower.starUnlockCost}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed mb-3">
                    {tower.description}
                  </p>

                  {tower.archetype !== 'barricade' ? (
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono-num text-slate-400 mb-3">
                      <span>DMG {t1.damage}</span>
                      <span aria-hidden="true">·</span>
                      <span>RNG {t1.range >= 900 ? 'GLOBAL' : t1.range}</span>
                      <span aria-hidden="true">·</span>
                      <span>ROF {t1.fireRate.toFixed(1)}/s</span>
                      <span aria-hidden="true">·</span>
                      <span className={tower.placementType === 'water' ? 'text-cyan-300' : 'text-slate-300'}>
                        {tower.placementType === 'water' ? 'WATER' : 'LAND'} r={tower.footprintRadius}
                      </span>
                      {tower.ignoresLOS && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-300">ARC/OVER-WALL</span>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="text-[11px] font-mono-num text-amber-300/80 mb-3">
                      # Barricade Slot Only · Dynamic BFS Rerouting
                    </div>
                  )}
                </div>

                {!unlocked && (
                  <button
                    type="button"
                    disabled={!affordable}
                    onClick={() => onUnlockTower(tower.id)}
                    aria-label={`Unlock ${tower.name} for ${tower.starUnlockCost} stars`}
                    className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-bold transition-colors min-h-[42px] ${
                      affordable
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        : 'bg-[#17202b] text-slate-500 border border-[#243243] cursor-not-allowed'
                    }`}
                  >
                    {!affordable && <Lock className="w-3.5 h-3.5" />}
                    <span>
                      {adminMode
                        ? `Unlock ${tower.name} (Admin Free)`
                        : `Unlock ${tower.name} (${tower.starUnlockCost} Stars)`}
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
