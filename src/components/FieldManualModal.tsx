import React, { useState } from 'react';
import { BookOpen, Check, Flame, GraduationCap, Lock, ShieldAlert, Snowflake, X, Zap } from 'lucide-react';
import { ENEMY_BY_ID, ENEMY_DEFS } from '../config/enemies';
import {
  EnemyArchetype,
  EnemyDef,
  MenuNotificationBucketId,
  SaveData,
} from '../config/types';
import { isMenuNotificationItemUnseen } from '../engine/seenNotifications';
import {
  COMBINED_ARMS_SYNERGIES,
  getMissingTowerCountForSynergy,
  isSynergyUnlocked,
} from '../engine/synergies';
import { EnemyGlyph } from './EnemyGlyph';
import { NewItemPill } from './NotificationDot';
import {
  ClassifiedBeaconBadge,
  ClassifiedIntelPeek,
  triggerRadarFeedback,
} from './WarRoomRadarKit';

interface EnemyIntelAlertProps {
  enemyId: EnemyArchetype;
  queuedCount: number;
  onAcknowledge: () => void;
}

/**
 * Compact First-Seen Enemy Alert Pop-Up.
 * Auto-pauses simulation on first encounter and resumes at 1x when acknowledged.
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--sf-backdrop)]"
      role="dialog"
      aria-modal="true"
      aria-label={`New Enemy Identified: ${def.name}`}
    >
      <div
        className={`w-full max-w-sm bg-[var(--sf-surface)] border-2 rounded-xl p-4 sm:p-5 shadow-2xl ${
          def.isBoss ? 'border-[var(--sf-danger-border)]' : 'border-[var(--sf-accent)]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div
            className={`flex items-center gap-1.5 ${
              def.isBoss ? 'text-[var(--sf-danger-text)]' : 'text-[var(--sf-accent-text)]'
            }`}
          >
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span className="text-[11px] font-mono-num font-bold uppercase tracking-wider">
              {def.isBoss ? 'Boss Threat Identified' : 'New Hostile Identified'}
            </span>
          </div>
          <span className="text-[10px] font-mono-num uppercase tracking-wider text-[var(--sf-accent-text)] bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] px-2 py-0.5 rounded">
            Paused
          </span>
        </div>

        <div className="flex items-center gap-3.5 mb-3.5 bg-[var(--sf-surface-2)] border border-[var(--sf-border)] rounded-lg p-3">
          <div
            className={`w-14 h-14 shrink-0 rounded-lg border flex items-center justify-center ${
              def.isBoss
                ? 'bg-[var(--sf-danger-soft)] border-[var(--sf-danger-border)]'
                : 'bg-[var(--sf-surface-3)] border-[var(--sf-border-strong)]'
            }`}
          >
            <EnemyGlyph shape={def.shape} color={def.color} enemyId={def.id} className="w-11 h-11" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="font-display text-xl font-extrabold text-[var(--sf-text)] leading-tight truncate">
                {def.name}
              </h3>
              {def.isBoss && (
                <span className="text-[10px] font-mono-num font-bold uppercase px-1.5 py-0.5 rounded bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] shrink-0">
                  BOSS
                </span>
              )}
              {def.bossSectorTag && (
                <span className="text-[10px] font-mono-num font-bold uppercase px-1.5 py-0.5 rounded bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] shrink-0">
                  {def.bossSectorTag}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--sf-text-muted)]">{def.classification}</p>
          </div>
        </div>

        {/* Core Stats */}
        <div className="grid grid-cols-3 gap-2 mb-3 text-center bg-[var(--sf-surface-2)] border border-[var(--sf-border)] rounded-lg p-2.5">
          <div>
            <div className="font-mono-num text-sm font-bold text-[var(--sf-danger-text)]">
              {def.hp.toLocaleString()}
            </div>
            <div className="text-[10px] text-[var(--sf-text-muted)] uppercase">Base HP</div>
          </div>
          <div>
            <div className="font-mono-num text-sm font-bold text-[var(--sf-secondary-text)]">
              {def.speed}
            </div>
            <div className="text-[10px] text-[var(--sf-text-muted)] uppercase">Speed</div>
          </div>
          <div>
            <div className="font-mono-num text-sm font-bold text-[var(--sf-bio-text)]">
              +{def.biomassValue}
            </div>
            <div className="text-[10px] text-[var(--sf-text-muted)] uppercase">Biomass</div>
          </div>
        </div>

        <div className="text-xs text-[var(--sf-text-secondary)] bg-[var(--sf-surface-2)] border border-[var(--sf-border)] rounded-lg px-3 py-2 mb-2.5">
          <span className="text-[10px] uppercase tracking-wider text-[var(--sf-text-muted)] block mb-1">
            Armor &amp; Combat Traits
          </span>
          <span className="font-semibold text-[var(--sf-text)] block mb-1.5">{def.trait}</span>
          {def.traits.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {def.traits.map((tag) => (
                <span
                  key={tag}
                  className="text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)]"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <p className="text-xs text-[var(--sf-text)] leading-relaxed mb-4 bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] rounded-lg px-3 py-2">
          {def.tacticalTip}
        </p>

        <button
          type="button"
          data-testid="acknowledge-intel-btn"
          onClick={onAcknowledge}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] active:scale-[0.99] text-[var(--sf-accent-fg)] font-display text-base font-extrabold uppercase tracking-wider min-h-[48px]"
        >
          <Check className="w-4 h-4 stroke-[2.8]" />
          <span>
            {queuedCount > 1 ? `Acknowledge (${queuedCount - 1} more)` : 'Acknowledge'}
          </span>
        </button>

        <p className="mt-2 text-[11px] text-center text-[var(--sf-text-muted)]">
          Added to Field Manual · Resumes at 1x speed
        </p>
      </div>
    </div>
  );
};

interface FieldManualModalProps {
  seenEnemies: EnemyArchetype[];
  unlockedTowers?: string[];
  notificationSave?: SaveData;
  adminMode?: boolean;
  inMatch: boolean;
  embedded?: boolean;
  isPcHoverClear?: boolean;
  onMarkNotificationSeen?: (
    bucketId: MenuNotificationBucketId,
    itemId: string | readonly string[]
  ) => void;
  onReplayBootcamp?: () => void;
  onClose?: () => void;
}

function getSynergyIcon(id: string) {
  if (id === 'thermal_detonation' || id === 'funnel_inferno' || id === 'caustic_pyre') {
    return <Flame className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" />;
  }
  if (id === 'cryo_shatter' || id === 'frost_broadside') {
    return <Snowflake className="w-4 h-4 text-[var(--sf-secondary-text)] shrink-0" />;
  }
  return <Zap className="w-4 h-4 text-[var(--sf-star-text)] shrink-0" />;
}

/**
 * Data-driven Enemy Encyclopedia, Boss Dossier Archive & Combined Arms Synergies ("Field Manual").
 * Renders either as a standalone modal (in-match / standalone) or embedded inside the Main Menu Manual tab.
 */
export const FieldManualModal: React.FC<FieldManualModalProps> = ({
  seenEnemies,
  unlockedTowers = [],
  notificationSave,
  adminMode = false,
  inMatch,
  embedded = false,
  isPcHoverClear = false,
  onMarkNotificationSeen,
  onReplayBootcamp,
  onClose,
}) => {
  const [peekedSynergyId, setPeekedSynergyId] = useState<string | null>(null);
  const [peekedEnemyId, setPeekedEnemyId] = useState<string | null>(null);
  const [peekedPhaseIntelId, setPeekedPhaseIntelId] = useState<string | null>(null);

  const seenSet = new Set<EnemyArchetype>(seenEnemies);
  const catalogEnemies = ENEMY_DEFS.filter((e) => !e.isSubBoss);
  const standardHostiles = catalogEnemies.filter((e) => !e.isBoss);
  const bossDossiers = catalogEnemies.filter((e) => Boolean(e.isBoss));

  const unlockedCatalogCount = catalogEnemies.filter((e) => seenSet.has(e.id)).length;
  const unlockedStandardCount = standardHostiles.filter((e) => seenSet.has(e.id)).length;
  const unlockedBossCount = bossDossiers.filter((e) => seenSet.has(e.id)).length;

  const phase3Revealed =
    adminMode ||
    seenSet.has('boss_sovereign_vanguard') ||
    seenSet.has('boss_sovereign_disruptor') ||
    seenSet.has('boss_sovereign_herald');

  const unlockedSynCount = COMBINED_ARMS_SYNERGIES.filter((s) =>
    isSynergyUnlocked(s, unlockedTowers, adminMode)
  ).length;

  const renderEnemyCard = (enemy: EnemyDef) => {
    const unlocked = seenSet.has(enemy.id);
    const unseen = Boolean(
      unlocked &&
        notificationSave &&
        isMenuNotificationItemUnseen(
          notificationSave,
          'manual',
          `enemy:${enemy.id}`
        )
    );
    const armorPct = enemy.armor > 0 ? Math.round(enemy.armor * 100) : 0;

    return (
      <div
        key={enemy.id}
        data-testid={`manual-entry-${enemy.id}`}
        data-unlocked={unlocked ? 'true' : 'false'}
        onMouseEnter={() => {
          if (isPcHoverClear && unseen) {
            onMarkNotificationSeen?.('manual', `enemy:${enemy.id}`);
          }
        }}
        onClick={() => {
          if (unseen) {
            onMarkNotificationSeen?.('manual', `enemy:${enemy.id}`);
          }
        }}
        className={`rounded-lg border p-3.5 transition-colors ${
          unlocked
            ? unseen
              ? 'bg-[var(--sf-surface-2)] border-[var(--sf-accent)] cursor-pointer'
              : enemy.isBoss
                ? 'bg-[var(--sf-surface-2)] border-[var(--sf-danger-border)]'
                : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)]'
            : 'bg-[var(--sf-surface-2)]/60 border-[var(--sf-border)] opacity-80'
        }`}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`w-12 h-12 shrink-0 rounded-lg border flex items-center justify-center ${
              unlocked
                ? enemy.isBoss
                  ? 'bg-[var(--sf-danger-soft)] border-[var(--sf-danger-border)]'
                  : 'bg-[var(--sf-surface-3)] border-[var(--sf-border-strong)]'
                : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)]'
            }`}
          >
            <EnemyGlyph
              shape={enemy.shape}
              color={enemy.color}
              enemyId={enemy.id}
              locked={!unlocked}
              className="w-9 h-9"
            />
          </div>

          {unlocked ? (
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="font-display text-base font-bold text-[var(--sf-text)] leading-tight">
                      {enemy.name}
                    </h3>
                    {enemy.isBoss && (
                      <span className="text-[11px] font-mono-num font-bold uppercase px-1.5 py-0.5 rounded bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]">
                        BOSS
                      </span>
                    )}
                    {enemy.bossSectorTag && (
                      <span className="text-[11px] font-mono-num font-bold uppercase px-1.5 py-0.5 rounded bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]">
                        {enemy.bossSectorTag}
                      </span>
                    )}
                    {enemy.bossMusicTier && (
                      <span className="text-[11px] font-mono-num font-bold uppercase px-1.5 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]">
                        OST · {enemy.bossMusicTier}
                      </span>
                    )}
                    {unseen && (
                      <NewItemPill testId={`manual-enemy-unseen-${enemy.id}`} />
                    )}
                  </div>
                  <span className="text-xs text-[var(--sf-text-muted)]">
                    {enemy.classification}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-num">
                  <span className="px-2 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-danger-text)] font-bold">
                    HP {enemy.hp.toLocaleString()}
                  </span>
                  {armorPct > 0 && (
                    <span className="px-2 py-0.5 rounded bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] font-bold">
                      ARMOR {armorPct}%
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-secondary-text)] font-bold">
                    SPD {enemy.speed}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[var(--sf-success-soft)] border border-[var(--sf-success-border)] text-[var(--sf-bio-text)] font-bold">
                    +{enemy.biomassValue} BIO
                  </span>
                </div>
              </div>

              <div className="text-xs text-[var(--sf-text-secondary)] font-medium mb-1.5">
                Trait: <span className="text-[var(--sf-text)]">{enemy.trait}</span>
              </div>
              {enemy.traits.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {enemy.traits.map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] font-mono-num font-semibold px-1.5 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {enemy.bossWeakness && (
                <div className="text-xs text-[var(--sf-text-secondary)] bg-[var(--sf-warning-soft)] border border-[var(--sf-warning-border)] rounded-md px-2.5 py-1.5 mb-2">
                  <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-warning-text)] mr-1.5">
                    Weakness:
                  </span>
                  <span className="text-[var(--sf-text)] font-medium">
                    {enemy.bossWeakness}
                  </span>
                </div>
              )}

              {enemy.bossCounters && enemy.bossCounters.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                  <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-accent-text)]">
                    Counters:
                  </span>
                  {enemy.bossCounters.map((counter) => (
                    <span
                      key={counter}
                      className="text-[11px] font-mono-num font-bold px-2 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]"
                    >
                      {counter}
                    </span>
                  ))}
                </div>
              )}

              {enemy.bossPhases && enemy.bossPhases.length > 0 && (
                <div className="rounded-md border border-[var(--sf-border)] bg-[var(--sf-surface)] px-2.5 py-2 mb-2 space-y-1">
                  <div className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-danger-text)]">
                    Combat Phases
                  </div>
                  <ul className="space-y-1 text-xs text-[var(--sf-text-secondary)]">
                    {enemy.bossPhases.map((phaseLine, idx) => (
                      <li key={`${enemy.id}-phase-${idx}`} className="leading-snug">
                        {phaseLine}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="text-[13px] text-[var(--sf-text-muted)] leading-relaxed">
                {enemy.tacticalTip}
              </p>

              {enemy.classifiedPhaseIntel && (
                phase3Revealed ? (
                  <div
                    data-testid={`manual-phase3-decrypted-${enemy.id}`}
                    className="mt-2.5 rounded-lg border border-[var(--sf-danger-border)] bg-[var(--sf-danger-soft)] px-3 py-2.5 space-y-1"
                  >
                    <div className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-danger-text)]">
                      PHASE 3 · FINAL FRACTURE
                    </div>
                    <p className="text-xs text-[var(--sf-text)] leading-relaxed">
                      {enemy.classifiedPhaseIntel}
                    </p>
                  </div>
                ) : (() => {
                  const isPhasePeeked = peekedPhaseIntelId === enemy.id;
                  return (
                    <div className="mt-2.5 space-y-2">
                      <button
                        type="button"
                        data-testid={`manual-phase3-teaser-btn-${enemy.id}`}
                        aria-pressed={isPhasePeeked}
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerRadarFeedback();
                          setPeekedPhaseIntelId((prev) =>
                            prev === enemy.id ? null : enemy.id
                          );
                        }}
                        className={`w-full min-h-[48px] rounded-lg border px-3 py-2 text-left flex flex-wrap items-center justify-between gap-2 transition-colors ${
                          isPhasePeeked
                            ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)]'
                            : 'bg-[var(--sf-surface)] border-[var(--sf-border)] hover:border-[var(--sf-accent-border)]'
                        }`}
                      >
                        <span className="font-mono-num text-[11px] font-extrabold uppercase tracking-wider text-[var(--sf-warning-text)]">
                          CLASSIFIED PHASE INTEL · TELEMETRY LOCKED
                        </span>
                        <ClassifiedBeaconBadge
                          label="CLASSIFIED PHASE INTEL"
                          active={isPhasePeeked}
                        />
                      </button>
                      {isPhasePeeked && (
                        <ClassifiedIntelPeek
                          testId={`manual-phase3-intel-${enemy.id}`}
                          tag="CLASSIFIED PHASE INTEL"
                          subtitle={enemy.bossSectorTag ?? 'S-10'}
                          title="Phase 3 Anomaly Detected"
                          detail="Crack Black-Site Sovereign's Phase 2 mobile assault chassis in Sector 10 to decrypt final fracture telemetry."
                          triggerKey={`phase3:${enemy.id}`}
                        />
                      )}
                    </div>
                  );
                })()
              )}
            </div>
          ) : (() => {
            const isPeeked = peekedEnemyId === enemy.id;
            const bossSectorLabel = enemy.bossSectorTag ?? 'SECTOR BOSS';
            return (
              <div className="flex-1 min-w-0 py-1 space-y-2">
                <button
                  type="button"
                  aria-pressed={isPeeked}
                  onClick={() => {
                    triggerRadarFeedback();
                    setPeekedEnemyId((prev) => (prev === enemy.id ? null : enemy.id));
                  }}
                  className="w-full min-h-[48px] text-left flex flex-col gap-1.5"
                >
                  <div className="flex items-center gap-1.5 flex-wrap text-[var(--sf-text-dim)]">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono-num text-xs font-extrabold uppercase tracking-wider">
                      {enemy.isBoss
                        ? '[ UNDISCOVERED BOSS CONTACT ]'
                        : '[ UNDISCOVERED THREAT ]'}
                    </span>
                  </div>
                  <p className="text-[13px] text-[var(--sf-text-dim)]">
                    {enemy.isBoss
                      ? 'Reach this sector finale in active combat to unlock full boss dossier, weakpoints, and phase telemetry.'
                      : 'Encounter this hostile in active combat to unlock full anatomical stats and tactical intel.'}
                  </p>
                  <ClassifiedBeaconBadge active={isPeeked} className="self-start" />
                </button>
                {isPeeked && (
                  <ClassifiedIntelPeek
                    testId={`manual-enemy-intel-${enemy.id}`}
                    tag={
                      enemy.isBoss
                        ? `CLASSIFIED · ${bossSectorLabel}`
                        : 'CLASSIFIED · HOSTILE'
                    }
                    subtitle={
                      enemy.isBoss
                        ? `${bossSectorLabel} · Field Scan Pending`
                        : 'Field Scan Pending'
                    }
                    title={
                      enemy.isBoss
                        ? enemy.classification || 'Heavy Command Threat'
                        : enemy.classification
                    }
                    detail={
                      enemy.isBoss
                        ? `Confirmed ${enemy.classification || 'Command Boss'} signature assigned to ${bossSectorLabel}. Engage on the battlefield to decrypt full HP, armor profile, combat phases, and counter-play dossier.`
                        : 'Intercept this hostile in active combat to decrypt its HP, movement speed, Biomass value, and counter-play dossier.'
                    }
                    triggerKey={`enemy:${enemy.id}`}
                  />
                )}
              </div>
            );
          })()}
        </div>
      </div>
    );
  };

  const content = (
    <div
      data-testid={embedded ? 'field-manual-embedded' : 'field-manual-dialog'}
      className={
        embedded
          ? 'w-full flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-xl overflow-hidden'
          : 'w-full max-w-2xl max-h-[88vh] flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] rounded-xl shadow-2xl overflow-hidden'
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 bg-[var(--sf-surface-2)] border-b border-[var(--sf-border)] shrink-0">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-5 h-5 text-[var(--sf-accent-text)] shrink-0" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-xl font-bold tracking-wide text-[var(--sf-text)] leading-tight">
                {embedded ? 'Enemy & Boss Roster' : 'Field Manual'}
              </h2>
              {adminMode && (
                <span className="px-2 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border-strong)] text-[var(--sf-admin-text)] font-mono-num text-[11px] font-extrabold uppercase tracking-wider">
                  ADMIN
                </span>
              )}
            </div>
            <p className="text-[13px] text-[var(--sf-text-muted)]">
              Hostile Specimens Identified:{' '}
              <span className="font-mono-num font-bold text-[var(--sf-accent-text)]">
                {unlockedCatalogCount} / {catalogEnemies.length}
              </span>
            </p>
          </div>
        </div>

        {!embedded && onClose && (
          <button
            type="button"
            data-testid="close-field-manual-btn"
            onClick={onClose}
            aria-label="Close Field Manual"
            className="w-12 h-12 min-h-[48px] flex items-center justify-center rounded-lg bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Scrollable Body */}
      <div
        className={
          embedded
            ? 'p-4 sm:p-5 space-y-5'
            : 'flex-1 overflow-y-auto p-4 sm:p-5 space-y-5'
        }
      >
        {!embedded && onReplayBootcamp && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3.5 rounded-xl border border-[var(--sf-accent-border)] bg-[var(--sf-accent-soft)]">
            <div className="flex items-start gap-2.5 min-w-0">
              <GraduationCap className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="font-display text-sm font-bold uppercase tracking-wide text-[var(--sf-text)]">
                  Guided Bootcamp Tutorial
                </div>
                <div className="text-xs text-[var(--sf-text-secondary)]">
                  Replay the 5-round unlosable training yard anytime.
                </div>
              </div>
            </div>
            <button
              type="button"
              data-testid="manual-modal-replay-bootcamp-btn"
              onClick={onReplayBootcamp}
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[48px] rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] text-xs font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors"
            >
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span>Replay Bootcamp</span>
            </button>
          </div>
        )}

        {/* Combined Arms Synergies (only shown in standalone in-match pause modal; Main Menu has dedicated Synergies tab) */}
        {!embedded && (
          <section
            data-testid="field-manual-synergies"
            aria-label="Combined Arms Synergies"
            className="rounded-xl border border-[var(--sf-accent-border)] bg-[var(--sf-surface-2)] p-3.5 sm:p-4"
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h3 className="font-display text-base sm:text-lg font-extrabold tracking-wide uppercase text-[var(--sf-accent-text)]">
                Combined Arms Synergies
              </h3>
              <span className="text-[11px] font-mono-num font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]">
                {unlockedSynCount} / {COMBINED_ARMS_SYNERGIES.length} Unlocked
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {COMBINED_ARMS_SYNERGIES.map((syn) => {
                const synUnlocked = isSynergyUnlocked(syn, unlockedTowers, adminMode);
                if (!synUnlocked) {
                  const missing = getMissingTowerCountForSynergy(syn, unlockedTowers, adminMode);
                  const isPeeked = peekedSynergyId === syn.id;
                  return (
                    <button
                      key={syn.id}
                      type="button"
                      data-testid={`synergy-card-${syn.id}`}
                      data-unlocked="false"
                      aria-pressed={isPeeked}
                      onClick={() => {
                        triggerRadarFeedback();
                        setPeekedSynergyId((prev) => (prev === syn.id ? null : syn.id));
                      }}
                      className={`rounded-lg border bg-[var(--sf-surface)]/80 p-3 min-h-[48px] text-left flex flex-col gap-2 transition-colors ${
                        isPeeked
                          ? 'border-[var(--sf-accent)]'
                          : 'border-[var(--sf-border)] hover:border-[var(--sf-accent-border)]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Lock className="w-4 h-4 text-[var(--sf-text-dim)] shrink-0" />
                        <div className="min-w-0">
                          <div className="font-mono-num text-xs font-extrabold uppercase tracking-wider text-[var(--sf-text-muted)]">
                            [ CLASSIFIED ]
                          </div>
                          <div className="text-xs text-[var(--sf-text-dim)]">
                            Unlock {missing} more turret{missing === 1 ? '' : 's'} in Armory
                          </div>
                        </div>
                      </div>
                      <ClassifiedBeaconBadge active={isPeeked} className="self-start" />
                      {isPeeked && (
                        <ClassifiedIntelPeek
                          testId={`synergy-intel-${syn.id}`}
                          tag="CLASSIFIED · SYNERGY"
                          subtitle={`${missing} turret${missing === 1 ? '' : 's'} needed`}
                          title="Redacted Combined-Arms Combo"
                          detail={`Unlock ${missing} more required turret${missing === 1 ? '' : 's'} in the Armoury to reveal this synergy formula, bonus tag, and live combat trigger.`}
                          triggerKey={`syn:${syn.id}`}
                        />
                      )}
                    </button>
                  );
                }
                return (
                  <div
                    key={syn.id}
                    data-testid={`synergy-card-${syn.id}`}
                    data-unlocked="true"
                    className="rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] p-3 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {getSynergyIcon(syn.id)}
                        <span className="font-display text-sm font-bold text-[var(--sf-text)] truncate">
                          {syn.name}
                        </span>
                      </div>
                      <span
                        className="font-mono-num text-[11px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0"
                        style={{
                          color: syn.accentHex,
                          backgroundColor: 'var(--sf-surface-3)',
                          border: `1px solid ${syn.accentHex}`,
                        }}
                      >
                        {syn.calloutTag}
                      </span>
                    </div>
                    <div className="text-xs font-mono-num font-semibold text-[var(--sf-secondary-text)]">
                      {syn.formula}
                    </div>
                    <p className="text-[13px] text-[var(--sf-text-muted)] leading-relaxed">
                      {syn.summary}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Section 1: Standard & Specialist Hostiles */}
        <section
          data-testid="field-manual-standard-hostiles"
          aria-label="Standard & Specialist Hostiles"
          className="space-y-3"
        >
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--sf-border)]">
            <h3 className="font-display text-base sm:text-lg font-extrabold tracking-wide uppercase text-[var(--sf-text)]">
              Standard &amp; Specialist Hostiles
            </h3>
            <span className="text-[11px] font-mono-num font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)]">
              {unlockedStandardCount} / {standardHostiles.length} Logged
            </span>
          </div>
          <div className="space-y-3">
            {standardHostiles.map((enemy) => renderEnemyCard(enemy))}
          </div>
        </section>

        {/* Section 2: Sector & Command Boss Dossiers */}
        <section
          data-testid="field-manual-boss-dossiers"
          aria-label="Sector & Command Boss Dossiers"
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[var(--sf-danger-border)]">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[var(--sf-danger-text)] shrink-0" />
              <h3 className="font-display text-base sm:text-lg font-extrabold tracking-wide uppercase text-[var(--sf-danger-text)]">
                Sector &amp; Command Boss Dossiers ({bossDossiers.length} Bosses)
              </h3>
            </div>
            <span
              data-testid="field-manual-boss-count"
              className="text-[11px] font-mono-num font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]"
            >
              {unlockedBossCount} / {bossDossiers.length} Bosses Logged
            </span>
          </div>
          <div className="space-y-3">
            {bossDossiers.map((enemy) => renderEnemyCard(enemy))}
          </div>
        </section>
      </div>

      {/* Footer (standalone modal only) */}
      {!embedded && onClose && (
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[var(--sf-surface-2)] border-t border-[var(--sf-border)] shrink-0">
          <span className="text-xs text-[var(--sf-text-muted)]">
            {inMatch
              ? 'Simulation remains paused when you close this manual.'
              : 'New hostiles are automatically logged on first sight.'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-xs font-bold uppercase tracking-wider min-h-[48px]"
          >
            Close
          </button>
        </div>
      )}
    </div>
  );

  if (embedded) return content;

  return (
    <div
      data-testid="field-manual-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[var(--sf-backdrop)]"
      role="dialog"
      aria-modal="true"
      aria-label="Field Manual Enemy Encyclopedia"
    >
      {content}
    </div>
  );
};
