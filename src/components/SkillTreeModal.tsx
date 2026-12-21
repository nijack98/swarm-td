import React from 'react';
import { ArrowRight, Dna, Lock, RotateCcw, X } from 'lucide-react';
import { SaveData, UpgradeBranch } from '../config/types';
import {
  formatCompactBiomass,
  formatUpgradeBonus,
  formatUpgradeBonusValue,
  UPGRADE_BY_ID,
  UPGRADE_NODES,
} from '../config/upgrades';
import { canEffectivePurchaseUpgrade } from '../engine/adminMode';
import {
  areUpgradePrereqsMet,
  getAvailableBiomass,
  getBiomassSpentOnUpgrades,
  getNextUpgradeCost,
  getTotalUpgradeRanks,
  getUpgradeRank,
} from '../engine/progression';

interface SkillTreeModalProps {
  save: SaveData;
  adminMode?: boolean;
  onBuyUpgrade: (nodeId: string) => void;
  onRespec: () => void;
  onClose: () => void;
}

const BRANCHES: { id: UpgradeBranch; title: string; accent: string; desc: string }[] = [
  {
    id: 'firepower',
    title: 'Firepower',
    accent: 'text-amber-400',
    desc: 'Rate of fire, base damage, and armor penetration.',
  },
  {
    id: 'tactics',
    title: 'Tactics',
    accent: 'text-sky-400',
    desc: 'AoE blast cones, range optics, and Cryo/Burn mastery.',
  },
  {
    id: 'logistics',
    title: 'Logistics',
    accent: 'text-emerald-400',
    desc: 'Starting cash, cheaper barricades, bounties, and core HP.',
  },
];

export const SkillTreeModal: React.FC<SkillTreeModalProps> = ({
  save,
  adminMode = false,
  onBuyUpgrade,
  onRespec,
  onClose,
}) => {
  const availableBiomass = getAvailableBiomass(save);
  const spentOnUpgrades = getBiomassSpentOnUpgrades(save);
  const totalRanks = getTotalUpgradeRanks(save);
  const canRespec = adminMode ? totalRanks > 0 : spentOnUpgrades > 0;

  return (
    <div
      data-testid="skill-tree-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-[#070a0f]/88"
      role="dialog"
      aria-modal="true"
      aria-label="Tactical Skill Tree"
    >
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-[#111821] border border-[#29384a] rounded-xl shadow-2xl overflow-hidden">
        {/* Header with Biomass Balance & 1-Tap Free Respec */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-[#223041] shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-2xl font-bold tracking-wide text-slate-100">
                Skill Tree
              </h2>
              {adminMode && (
                <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-400/70 text-amber-200 font-mono-num text-[10px] font-extrabold uppercase tracking-wider">
                  ADMIN
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {adminMode
                ? 'Admin Mode active: test unlimited Skill Tree ranks freely without touching your real Biomass or save.'
                : 'Invest Biomass into endless repeatable ranks with exponential scaling. Free respec refunds 100% Biomass (towers stay unlocked).'}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              data-testid="skill-tree-biomass-balance"
              title={adminMode ? 'Unlimited Biomass (Admin Mode)' : `${availableBiomass.toLocaleString()} Biomass`}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 border ${
                adminMode
                  ? 'bg-fuchsia-950/40 border-fuchsia-400/60'
                  : 'bg-[#122220] border-emerald-500/45'
              }`}
            >
              <Dna
                className={`w-4 h-4 shrink-0 ${
                  adminMode ? 'text-fuchsia-300' : 'text-emerald-400'
                }`}
              />
              <span
                className={`font-mono-num text-sm font-bold ${
                  adminMode ? 'text-amber-200' : 'text-emerald-300'
                }`}
              >
                {adminMode ? '∞' : formatCompactBiomass(availableBiomass)}
              </span>
              <span
                className={`text-[10px] uppercase tracking-wider font-semibold ${
                  adminMode ? 'text-fuchsia-300/90' : 'text-emerald-400/80'
                }`}
              >
                Biomass
              </span>
            </div>

            <button
              type="button"
              data-testid="skill-tree-respec-btn"
              disabled={!canRespec}
              onClick={onRespec}
              title={
                canRespec
                  ? adminMode
                    ? 'Clear Admin sandbox skill ranks'
                    : `Refund ${spentOnUpgrades.toLocaleString()} Biomass`
                  : 'No upgrades purchased'
              }
              aria-label="Reset Upgrades for free 100 percent Biomass refund"
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors min-h-[40px] whitespace-nowrap ${
                canRespec
                  ? 'bg-[#1f161b] hover:bg-[#2d1d24] border-rose-500/50 text-rose-200'
                  : 'bg-[#141c26] border-[#222f3f] text-slate-500 cursor-not-allowed'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>
                Reset Upgrades
                {!adminMode && spentOnUpgrades > 0
                  ? ` (+${formatCompactBiomass(spentOnUpgrades)} Bio)`
                  : ''}
              </span>
            </button>

            <button
              type="button"
              data-testid="close-skill-tree-btn"
              onClick={onClose}
              aria-label="Close Skill Tree"
              className="w-10 h-10 flex items-center justify-center rounded-lg bg-[#1a2431] hover:bg-[#243345] text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable 3-Branch Endless Repeatable Skill Tree */}
        <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-3 gap-5">
          {BRANCHES.map((branch) => {
            const nodes = UPGRADE_NODES.filter((n) => n.branch === branch.id);
            return (
              <div key={branch.id} className="flex flex-col gap-3">
                <div className="pb-2 border-b border-[#223041]">
                  <h3 className={`font-display text-lg font-bold ${branch.accent}`}>
                    {branch.title}
                  </h3>
                  <p className="text-xs text-slate-400">{branch.desc}</p>
                </div>

                <div className="flex flex-col gap-3">
                  {nodes.map((node) => {
                    const rank = getUpgradeRank(save, node.id);
                    const nextCost = getNextUpgradeCost(save, node.id);
                    const prereqsMet = areUpgradePrereqsMet(save, node.id);
                    const canBuy = canEffectivePurchaseUpgrade(save, node.id, adminMode);
                    const currentBonus = formatUpgradeBonus(node, rank);
                    const nextBonusVal = formatUpgradeBonusValue(node, rank + 1);
                    const missingPrereqNames =
                      node.requires
                        ?.filter((reqId) => getUpgradeRank(save, reqId) < 1)
                        .map((reqId) => UPGRADE_BY_ID[reqId]?.name ?? reqId) ?? [];
                    const compactNextCost =
                      nextCost !== null ? formatCompactBiomass(nextCost) : null;

                    return (
                      <div
                        key={node.id}
                        data-testid={`upgrade-node-${node.id}`}
                        className={`p-3.5 rounded-xl border transition-colors ${
                          rank > 0
                            ? 'bg-[#132226] border-emerald-500/50'
                            : canBuy
                              ? 'bg-[#16212c] border-emerald-400/50'
                              : 'bg-[#0e141c] border-[#1f2b3a]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <div className="font-display text-base font-bold text-slate-100 leading-tight">
                            {node.name}
                          </div>
                          <span
                            data-testid={`upgrade-rank-${node.id}`}
                            className={`font-mono-num text-xs font-bold shrink-0 ${
                              rank > 0 ? 'text-emerald-400' : 'text-slate-400'
                            }`}
                          >
                            Rank {rank}
                          </span>
                        </div>

                        {/* Current total bonus & next rank preview */}
                        <div
                          data-testid={`upgrade-bonus-${node.id}`}
                          className="flex flex-wrap items-center gap-1.5 text-xs font-mono-num mb-1.5"
                        >
                          <span
                            className={
                              rank > 0
                                ? 'font-bold text-emerald-300'
                                : 'font-semibold text-slate-400'
                            }
                          >
                            {currentBonus}
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <ArrowRight className="w-3 h-3 text-slate-500" />
                            <span className="font-semibold text-sky-300">
                              {nextBonusVal}
                            </span>
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-400 leading-relaxed mb-3">
                          {node.summary}
                        </p>

                        <button
                          type="button"
                          data-testid={`buy-upgrade-${node.id}`}
                          disabled={!canBuy}
                          onClick={() => onBuyUpgrade(node.id)}
                          title={
                            nextCost !== null
                              ? `${nextCost.toLocaleString()} Biomass`
                              : undefined
                          }
                          aria-label={`Upgrade ${node.name} to Rank ${rank + 1} for ${nextCost?.toLocaleString() ?? 0} Biomass`}
                          className={`w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-colors min-h-[40px] overflow-hidden ${
                            canBuy
                              ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                              : 'bg-[#151e29] text-slate-500 border border-[#233041] cursor-not-allowed'
                          }`}
                        >
                          {!prereqsMet ? (
                            <>
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">
                                Needs {missingPrereqNames[0] ?? 'Prior Tier'} R1
                              </span>
                            </>
                          ) : !adminMode && nextCost !== null && availableBiomass < nextCost ? (
                            <>
                              <Dna className="w-3.5 h-3.5 shrink-0 opacity-70" />
                              <span className="truncate font-mono-num">
                                Need {compactNextCost} Bio
                              </span>
                            </>
                          ) : (
                            <>
                              <Dna className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate font-mono-num">
                                {adminMode
                                  ? 'Upgrade (Admin Free)'
                                  : `Upgrade (${compactNextCost} Bio)`}
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
