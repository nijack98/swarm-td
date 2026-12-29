import React, { useState } from 'react';
import { ChevronDown, ChevronUp, GitBranch } from 'lucide-react';
import {
  TowerBranchPathDef,
  TowerDef,
  TowerPathTierMilestone,
} from '../config/types';
import { TowerSpriteCanvas } from './TowerSpriteCanvas';

interface TurretPathsPreviewProps {
  tower: TowerDef;
  defaultOpen?: boolean;
  testIdPrefix?: string;
}

function renderTierBadge(milestone: TowerPathTierMilestone) {
  if (milestone === 'late_wave') {
    return (
      <span className="font-mono-num text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] whitespace-nowrap">
        Late Wave
      </span>
    );
  }
  if (milestone === 'endless_apex') {
    return (
      <span className="font-mono-num text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] whitespace-nowrap">
        Endless / HC
      </span>
    );
  }
  return null;
}

/**
 * Reusable theme-aware (`--sf-*`) Dual 5-Tier (`Path A` vs `Path B`) Upgrade Paths preview
 * shared by Armory turret cards and Field Manual turret dossiers.
 * Pulls 100% of role tags, tier names, costs, and generated stat deltas from `TOWER_DEFS`.
 */
export const TurretPathsPreview: React.FC<TurretPathsPreviewProps> = ({
  tower,
  defaultOpen = false,
  testIdPrefix = 'turret-paths',
}) => {
  const [open, setOpen] = useState(defaultOpen);
  if (!tower.tracks || tower.archetype === 'barricade') return null;

  const branches: TowerBranchPathDef[] = [
    tower.tracks.paths.A,
    tower.tracks.paths.B,
  ];
  // Pass pathId via extra spread so it works cleanly both before and after TowerSpriteCanvas prop widening
  const spritePropsForPath = (pathId: 'A' | 'B') =>
    ({
      towerId: tower.id,
      tier: 6,
      size: 38,
      pathId,
    }) as React.ComponentProps<typeof TowerSpriteCanvas> & { pathId: 'A' | 'B' };

  return (
    <div
      data-testid={`${testIdPrefix}-${tower.id}`}
      className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] overflow-hidden"
    >
      <button
        type="button"
        data-testid={`${testIdPrefix}-toggle-${tower.id}`}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="w-full min-h-[48px] px-3 py-2 flex items-center justify-between gap-2 hover:bg-[var(--sf-surface-hover)] transition-colors text-left"
      >
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <GitBranch className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" />
          <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[var(--sf-text)]">
            Upgrade Paths (T1–T5)
          </span>
          <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] truncate max-w-[155px] sm:max-w-none">
            A: {branches[0].name}
          </span>
          <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)] truncate max-w-[155px] sm:max-w-none">
            B: {branches[1].name}
          </span>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-[var(--sf-text-secondary)] shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[var(--sf-text-secondary)] shrink-0" />
        )}
      </button>

      {open && (
        <div
          data-testid={`${testIdPrefix}-panel-${tower.id}`}
          onClick={(e) => e.stopPropagation()}
          className="p-2.5 sm:p-3 border-t border-[var(--sf-border)] bg-[var(--sf-surface)] space-y-2"
        >
          <p className="text-[11px] text-[var(--sf-text-muted)] leading-snug">
            Mutually exclusive in-match specializations — buying{' '}
            <strong className="text-[var(--sf-text)]">T1</strong> commits that
            placed turret to Path A or Path B.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {branches.map((branch) => {
              const isA = branch.id === 'A';
              return (
                <div
                  key={branch.id}
                  data-testid={`${testIdPrefix}-branch-${tower.id}-${branch.id}`}
                  className="rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-2.5 flex flex-col gap-2 min-w-0"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-11 h-11 rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] flex items-center justify-center shrink-0">
                      <TowerSpriteCanvas {...spritePropsForPath(branch.id)} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`font-mono-num text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded border ${
                            isA
                              ? 'bg-[var(--sf-warning-soft)] border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]'
                              : 'bg-[var(--sf-secondary-soft)] border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]'
                          }`}
                        >
                          Path {branch.id}
                        </span>
                        <span className="font-display text-xs sm:text-sm font-extrabold text-[var(--sf-text)] leading-tight">
                          {branch.name}
                        </span>
                      </div>
                      <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[var(--sf-accent-text)] mt-0.5">
                        {branch.roleTag}
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-[var(--sf-text-secondary)] leading-snug">
                    {branch.playstyleLine}
                  </p>

                  <div className="space-y-1.5">
                    {branch.tiers.map((tier) => (
                      <div
                        key={tier.rank}
                        className="rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)] px-2 py-1.5 text-[11px] space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-1.5 flex-wrap">
                          <div className="flex items-center gap-1 flex-wrap min-w-0">
                            <span className="font-mono-num font-extrabold text-[var(--sf-text)]">
                              T{tier.rank} {tier.name}
                            </span>
                            {renderTierBadge(tier.milestone)}
                          </div>
                          <span className="font-mono-num text-[10px] font-bold text-[var(--sf-star-text)] shrink-0">
                            ${tier.cost.toLocaleString()}
                          </span>
                        </div>
                        <div className="font-mono-num text-[10px] font-semibold text-[var(--sf-secondary-text)]">
                          {tier.shortTag}
                        </div>
                        <p className="text-[10.5px] text-[var(--sf-text-secondary)] leading-snug">
                          {tier.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
