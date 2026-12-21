import React from 'react';
import { BookOpen, Check, Lock, ShieldAlert, X } from 'lucide-react';
import { ENEMY_BY_ID, ENEMY_DEFS } from '../config/enemies';
import { EnemyArchetype } from '../config/types';
import { EnemyGlyph } from './EnemyGlyph';

interface EnemyIntelAlertProps {
  enemyId: EnemyArchetype;
  queuedCount: number;
  onAcknowledge: () => void;
}

/**
 * Compact First-Seen Enemy Alert Pop-Up.
 * Auto-pauses simulation on first encounter and NEVER auto-unpauses when dismissed.
 */
export const EnemyIntelAlert: React.FC<EnemyIntelAlertProps> = ({
  enemyId,
  queuedCount,
  onAcknowledge,
}) => {
  const def = ENEMY_BY_ID[enemyId];
  if (!def) return null;

  return (
    <div
      data-testid="first-seen-intel-alert"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#070b10]/78"
      role="dialog"
      aria-modal="true"
      aria-label={`New Enemy Identified: ${def.name}`}
    >
      <div
        className={`w-full max-w-sm bg-[#111821] border-2 rounded-xl p-4 sm:p-5 shadow-2xl ${
          def.isBoss ? 'border-rose-500/80' : 'border-amber-400/70'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div
            className={`flex items-center gap-1.5 ${
              def.isBoss ? 'text-rose-400' : 'text-amber-400'
            }`}
          >
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span className="text-[11px] font-mono-num font-bold uppercase tracking-wider">
              {def.isBoss ? 'Boss Threat Identified' : 'New Hostile Identified'}
            </span>
          </div>
          <span className="text-[10px] font-mono-num uppercase tracking-wider text-amber-300/90 bg-amber-500/15 border border-amber-400/35 px-2 py-0.5 rounded">
            Paused
          </span>
        </div>

        <div className="flex items-center gap-3.5 mb-3.5 bg-[#0c1219] border border-[#1f2c3b] rounded-lg p-3">
          <div
            className={`w-14 h-14 shrink-0 rounded-lg border flex items-center justify-center ${
              def.isBoss
                ? 'bg-[#211219] border-rose-500/50'
                : 'bg-[#141e2b] border-[#2a394c]'
            }`}
          >
            <EnemyGlyph shape={def.shape} color={def.color} className="w-11 h-11" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="font-display text-xl font-extrabold text-slate-100 leading-tight truncate">
                {def.name}
              </h3>
              {def.isBoss && (
                <span className="text-[10px] font-mono-num font-bold uppercase px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/50 text-rose-300 shrink-0">
                  BOSS
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">{def.classification}</p>
          </div>
        </div>

        {/* Core Stats */}
        <div className="grid grid-cols-3 gap-2 mb-3 text-center bg-[#0c1219] border border-[#1f2c3b] rounded-lg p-2.5">
          <div>
            <div className="font-mono-num text-sm font-bold text-rose-300">
              {def.hp.toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-400 uppercase">Base HP</div>
          </div>
          <div>
            <div className="font-mono-num text-sm font-bold text-sky-300">
              {def.speed}
            </div>
            <div className="text-[10px] text-slate-400 uppercase">Speed</div>
          </div>
          <div>
            <div className="font-mono-num text-sm font-bold text-emerald-300">
              +{def.biomassValue}
            </div>
            <div className="text-[10px] text-slate-400 uppercase">Biomass</div>
          </div>
        </div>

        <div className="text-xs text-slate-300 bg-[#0d141d] border border-[#223042] rounded-lg px-3 py-2 mb-2.5">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">
            Armor &amp; Combat Traits
          </span>
          <span className="font-semibold text-slate-100 block mb-1.5">{def.trait}</span>
          {def.traits.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {def.traits.map((tag) => (
                <span
                  key={tag}
                  className="text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded bg-[#162130] border border-[#2c3f55] text-slate-200"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <p className="text-xs text-amber-100/90 leading-relaxed mb-4 bg-amber-500/[0.08] border border-amber-400/25 rounded-lg px-3 py-2">
          {def.tacticalTip}
        </p>

        <button
          type="button"
          data-testid="acknowledge-intel-btn"
          onClick={onAcknowledge}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-display text-base font-extrabold uppercase tracking-wider min-h-[44px]"
        >
          <Check className="w-4 h-4 stroke-[2.8]" />
          <span>
            {queuedCount > 1 ? `Acknowledge (${queuedCount - 1} more)` : 'Acknowledge'}
          </span>
        </button>

        <p className="mt-2 text-[11px] text-center text-slate-400">
          Added to Field Manual · Resumes at 1x speed
        </p>
      </div>
    </div>
  );
};

interface FieldManualModalProps {
  seenEnemies: EnemyArchetype[];
  adminMode?: boolean;
  inMatch: boolean;
  onClose: () => void;
}

/**
 * Data-driven Enemy Encyclopedia ("Field Manual").
 * Opens anytime from the Top HUD Book button or Title Screen.
 */
export const FieldManualModal: React.FC<FieldManualModalProps> = ({
  seenEnemies,
  adminMode = false,
  inMatch,
  onClose,
}) => {
  const seenSet = new Set<EnemyArchetype>(seenEnemies);
  const unlockedCount = ENEMY_DEFS.filter((e) => seenSet.has(e.id)).length;

  return (
    <div
      data-testid="field-manual-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#070a0f]/86"
      role="dialog"
      aria-modal="true"
      aria-label="Field Manual Enemy Encyclopedia"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-[#111821] border border-[#2a394b] rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 bg-[#0d131b] border-b border-[#223041] shrink-0">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl font-bold tracking-wide text-slate-100 leading-tight">
                  Field Manual
                </h2>
                {adminMode && (
                  <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-400/70 text-amber-200 font-mono-num text-[10px] font-extrabold uppercase tracking-wider">
                    ADMIN
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Hostile Specimens Identified:{' '}
                <span className="font-mono-num font-bold text-amber-300">
                  {unlockedCount} / {ENEMY_DEFS.length}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-field-manual-btn"
            onClick={onClose}
            aria-label="Close Field Manual"
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#192431] hover:bg-[#233244] border border-[#2c3d51] text-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Enemy Cards */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {ENEMY_DEFS.map((enemy) => {
            const unlocked = seenSet.has(enemy.id);
            return (
              <div
                key={enemy.id}
                data-testid={`manual-entry-${enemy.id}`}
                data-unlocked={unlocked ? 'true' : 'false'}
                className={`rounded-lg border p-3.5 transition-colors ${
                  unlocked
                    ? enemy.isBoss
                      ? 'bg-[#14131c] border-rose-500/45'
                      : 'bg-[#0e151f] border-[#263648]'
                    : 'bg-[#0b1017] border-[#1b2430]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-12 h-12 shrink-0 rounded-lg border flex items-center justify-center ${
                      unlocked
                        ? enemy.isBoss
                          ? 'bg-[#22131b] border-rose-500/45'
                          : 'bg-[#15202e] border-[#2d3e52]'
                        : 'bg-[#101620] border-[#1d2734]'
                    }`}
                  >
                    <EnemyGlyph
                      shape={enemy.shape}
                      color={enemy.color}
                      locked={!unlocked}
                      className="w-9 h-9"
                    />
                  </div>

                  {unlocked ? (
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h3 className="font-display text-base font-bold text-slate-100 leading-tight">
                              {enemy.name}
                            </h3>
                            {enemy.isBoss && (
                              <span className="text-[10px] font-mono-num font-bold uppercase px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/50 text-rose-300">
                                BOSS
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {enemy.classification}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] font-mono-num">
                          <span className="px-2 py-0.5 rounded bg-[#16202d] border border-[#29384a] text-rose-300 font-bold">
                            HP {enemy.hp.toLocaleString()}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#16202d] border border-[#29384a] text-sky-300 font-bold">
                            SPD {enemy.speed}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#122422] border border-emerald-500/40 text-emerald-300 font-bold">
                            +{enemy.biomassValue} BIO
                          </span>
                        </div>
                      </div>

                      <div className="text-[11px] text-slate-300 font-medium mb-1.5">
                        Trait: <span className="text-slate-100">{enemy.trait}</span>
                      </div>
                      {enemy.traits.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-1.5">
                          {enemy.traits.map((tag) => (
                            <span
                              key={tag}
                              className="text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded bg-[#162130] border border-[#2a3b4f] text-slate-300"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {enemy.tacticalTip}
                      </p>
                    </div>
                  ) : (
                    <div className="flex-1 min-w-0 py-1">
                      <div className="flex items-center gap-1.5 text-slate-500 mb-1">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-display text-sm font-bold uppercase tracking-wider">
                          {enemy.isBoss ? 'Classified Boss Threat' : 'Unidentified Specimen'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        Encounter this hostile in active combat to unlock full anatomical stats and tactical intel.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[#0d131b] border-t border-[#223041] shrink-0">
          <span className="text-xs text-slate-400">
            {inMatch
              ? 'Simulation remains paused when you close this manual.'
              : 'New hostiles are automatically logged on first sight.'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#1d2a3a] hover:bg-[#27384d] border border-[#32465e] text-slate-100 text-xs font-bold uppercase tracking-wider min-h-[38px]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
