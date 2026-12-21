import React from 'react';
import {
  BookOpen,
  Dna,
  History,
  Infinity as InfinityIcon,
  Lock,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  Trophy,
  Wrench,
} from 'lucide-react';
import { CURRENT_VERSION } from '../config/changelog';
import { ENEMY_DEFS } from '../config/enemies';
import { LEVEL_DEFS } from '../config/levels';
import { TOWER_DEFS } from '../config/towers';
import { GameMode, SaveData } from '../config/types';
import {
  isEffectiveEndlessUnlocked,
  isEffectiveHardcoreUnlocked,
  isEffectiveLevelUnlocked,
} from '../engine/adminMode';
import {
  countLevelStars,
  getAvailableBiomass,
  getAvailableStars,
  getLevelRecord,
  getMaxPossibleStars,
  getTotalEarnedStars,
  getTotalUpgradeRanks,
} from '../engine/progression';
import {
  ResetDrainSnapshot,
  computeDrainedValue,
} from '../engine/resetProgress';
import { getHighScoreBoardKey, getHighScoresForLevelMode } from '../engine/scoring';
import { StarGlyph, SwarmfrontEmblem } from './TowerGlyph';

interface TitleScreenProps {
  save: SaveData;
  adminMode: boolean;
  selectedLevelId: string;
  selectedMode: GameMode;
  resetDrain?: { snapshot: ResetDrainSnapshot; progress: number } | null;
  onSelectLevel: (levelId: string) => void;
  onSelectMode: (mode: GameMode) => void;
  onStart: () => void;
  onOpenArmory: () => void;
  onOpenSkillTree: () => void;
  onOpenHighScores: () => void;
  onOpenFieldManual: () => void;
  onOpenChangelog: () => void;
  onOpenResetProgress: () => void;
  onToggleAdminMode: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  adminMode,
  selectedLevelId,
  selectedMode,
  resetDrain = null,
  onSelectLevel,
  onSelectMode,
  onStart,
  onOpenArmory,
  onOpenSkillTree,
  onOpenHighScores,
  onOpenFieldManual,
  onOpenChangelog,
  onOpenResetProgress,
  onToggleAdminMode,
}) => {
  const isDraining = Boolean(resetDrain);
  const drainP = resetDrain?.progress ?? 0;
  const snap = resetDrain?.snapshot ?? null;

  const rawAvailableStars = getAvailableStars(save);
  const rawAvailableBiomass = getAvailableBiomass(save);
  const rawTotalStars = getTotalEarnedStars(save);
  const rawUnlockedTowers = save.unlockedTowers.length;
  const rawSkillRanks = getTotalUpgradeRanks(save);
  const rawSeenEnemies = save.seenEnemies.length;

  const availableStars = snap
    ? computeDrainedValue(snap.availableStars, drainP, 0)
    : rawAvailableStars;
  const totalStars = snap
    ? computeDrainedValue(snap.totalStars, drainP, 0)
    : rawTotalStars;
  const availableBiomass = snap
    ? computeDrainedValue(snap.availableBiomass, drainP, 0)
    : rawAvailableBiomass;
  const unlockedTowersDisplay = snap
    ? computeDrainedValue(
        snap.defaultTowersCount + snap.unlockedExtraTowers,
        drainP,
        snap.defaultTowersCount
      )
    : rawUnlockedTowers;
  const skillRanksDisplay = snap
    ? computeDrainedValue(snap.totalSkillRanks, drainP, 0)
    : rawSkillRanks;
  const seenEnemiesDisplay = snap
    ? computeDrainedValue(snap.seenEnemiesCount, drainP, 0)
    : rawSeenEnemies;

  const maxStars = getMaxPossibleStars();
  const currentLevel =
    LEVEL_DEFS.find((l) => l.id === selectedLevelId) ?? LEVEL_DEFS[0];
  const currentRecord = getLevelRecord(save, currentLevel.id);
  const hardcoreReady = isEffectiveHardcoreUnlocked(save, currentLevel.id, adminMode);
  const endlessReady = isEffectiveEndlessUnlocked(save, currentLevel.id, adminMode);
  const modeTopEntry =
    getHighScoresForLevelMode(save, currentLevel.id, selectedMode)[0] ?? null;
  const modeBoardKey = getHighScoreBoardKey(currentLevel.id, selectedMode);
  const displayedBestBiomass = snap
    ? computeDrainedValue(snap.bestBiomassByKey[modeBoardKey] ?? 0, drainP, 0)
    : modeTopEntry?.biomass ?? 0;
  const showBestBadge = Boolean(
    modeTopEntry || (snap && (snap.bestBiomassByKey[modeBoardKey] ?? 0) > 0)
  );
  const showAdminInfinity = adminMode && !isDraining;

  return (
    <div
      data-testid="title-screen"
      data-draining={isDraining ? 'true' : 'false'}
      className={`fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-7 overflow-y-auto bg-[#090e14] [background-image:radial-gradient(ellipse_at_top_left,rgba(56,189,248,0.11),transparent_52%),radial-gradient(ellipse_at_bottom_right,rgba(245,158,11,0.08),transparent_48%),linear-gradient(to_right,rgba(148,163,184,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.045)_1px,transparent_1px)] [background-size:100%_100%,100%_100%,36px_36px,36px_36px] ${
        isDraining ? 'select-none' : ''
      }`}
    >
      {/* Subtle crimson vignette & lock indicator while draining stats down to zero */}
      {isDraining && (
        <div
          aria-hidden="true"
          data-testid="reset-drain-overlay"
          className="pointer-events-none fixed inset-0 z-30 ring-2 ring-inset ring-red-500/45 bg-red-950/[0.08]"
        />
      )}

      {/* Top Row: Emblem + Dual Currency Counters (Stars & Biomass) */}
      <div className="flex flex-wrap items-start justify-between gap-3 max-w-5xl w-full mx-auto">
        <div className="flex flex-col gap-1">
          <SwarmfrontEmblem />
          <p className="text-xs sm:text-sm text-slate-300 max-w-md pl-1">
            Funnel multi-lane swarms with Hard Maze barricades and defend the core at 60 FPS.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isDraining && (
            <div
              data-testid="reset-drain-banner"
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-red-950/85 border border-red-500/60 text-red-200 font-mono-num text-[11px] font-bold uppercase tracking-wider animate-pulse"
            >
              <span className="w-2 h-2 rounded-full bg-red-400" />
              <span>Wiping Progress…</span>
            </div>
          )}

          {showAdminInfinity && (
            <div
              data-testid="title-admin-badge"
              title="Admin Mode active — all levels unlocked & infinite Stars/Biomass (real save untouched)"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-500/20 to-fuchsia-500/25 border border-fuchsia-400/75 text-amber-200 font-mono-num text-[11px] font-extrabold uppercase tracking-wider shadow-[0_0_12px_rgba(217,70,239,0.2)]"
            >
              <span className="w-2 h-2 rounded-full bg-fuchsia-400" />
              <span>ADMIN</span>
            </div>
          )}

          <div
            data-testid="title-stars-counter"
            className={`flex items-center gap-2 rounded-lg px-3 py-2 border transition-colors ${
              isDraining
                ? 'bg-[#251215] border-red-500/70 animate-pulse'
                : showAdminInfinity
                  ? 'bg-fuchsia-950/35 border-fuchsia-400/60'
                  : 'bg-[#121922] border-[#2a3849]'
            }`}
          >
            <StarGlyph filled={!isDraining || totalStars > 0} className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <div className="leading-tight">
              <div
                className={`font-mono-num text-sm sm:text-base font-bold transition-colors ${
                  isDraining ? 'text-red-300' : 'text-amber-400'
                }`}
              >
                {showAdminInfinity ? (
                  '∞'
                ) : (
                  <>
                    {availableStars}
                    <span className="text-[11px] text-slate-400 font-normal">
                      {' '}
                      / {totalStars} ({maxStars})
                    </span>
                  </>
                )}
              </div>
              <div className={`text-[10px] ${isDraining ? 'text-red-300/80' : 'text-slate-400'}`}>
                Stars · Towers
              </div>
            </div>
          </div>

          <div
            data-testid="title-biomass-counter"
            className={`flex items-center gap-2 rounded-lg px-3 py-2 border transition-colors ${
              isDraining
                ? 'bg-[#251215] border-orange-500/70 animate-pulse'
                : showAdminInfinity
                  ? 'bg-fuchsia-950/35 border-fuchsia-400/60'
                  : 'bg-[#101e1e] border-emerald-500/40'
            }`}
          >
            <Dna
              className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 ${
                isDraining
                  ? 'text-orange-400'
                  : showAdminInfinity
                    ? 'text-fuchsia-300'
                    : 'text-emerald-400'
              }`}
            />
            <div className="leading-tight">
              <div
                className={`font-mono-num text-sm sm:text-base font-bold transition-colors ${
                  isDraining
                    ? 'text-orange-300'
                    : showAdminInfinity
                      ? 'text-amber-200'
                      : 'text-emerald-300'
                }`}
              >
                {showAdminInfinity ? '∞' : availableBiomass.toLocaleString()}
              </div>
              <div
                className={`text-[10px] ${
                  isDraining
                    ? 'text-orange-300/80'
                    : showAdminInfinity
                      ? 'text-fuchsia-300/90'
                      : 'text-emerald-400/80'
                }`}
              >
                Biomass · Skills
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Command Panel (Asymmetric Left-Weighted over Live Canvas) */}
      <div className="my-auto py-3 max-w-5xl w-full mx-auto">
        <div className="max-w-[45rem] bg-[#111821]/95 border border-[#263445] rounded-xl p-4 sm:p-5 shadow-2xl">
          {/* Sector Cards */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-slate-100">
              Select Sector
            </h2>
            <span className="text-xs text-slate-400">
              {adminMode
                ? 'Admin Mode: All Sectors & Modes Unlocked'
                : '5 Stars per sector · Beat Hardcore to unlock Endless'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-4">
            {LEVEL_DEFS.map((lvl) => {
              const unlocked = isEffectiveLevelUnlocked(save, lvl.index, adminMode);
              const rec = getLevelRecord(save, lvl.id);
              const rawStars = countLevelStars(rec);
              const stars = snap
                ? computeDrainedValue(snap.levelStarCounts[lvl.id] ?? rawStars, drainP, 0)
                : rawStars;
              const isSelected = lvl.id === selectedLevelId;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  disabled={!unlocked || isDraining}
                  onClick={() => {
                    onSelectLevel(lvl.id);
                    if (
                      selectedMode === 'endless' &&
                      !isEffectiveEndlessUnlocked(save, lvl.id, adminMode)
                    ) {
                      onSelectMode(
                        isEffectiveHardcoreUnlocked(save, lvl.id, adminMode)
                          ? 'hardcore'
                          : 'normal'
                      );
                    } else if (
                      selectedMode === 'hardcore' &&
                      !isEffectiveHardcoreUnlocked(save, lvl.id, adminMode)
                    ) {
                      onSelectMode('normal');
                    }
                  }}
                  aria-label={`Select Sector ${lvl.index + 1}: ${lvl.name}`}
                  className={`text-left p-3 rounded-lg border transition-colors min-h-[44px] ${
                    !unlocked
                      ? 'bg-[#0c1118] border-[#1d2734] text-slate-500 cursor-not-allowed'
                      : isDraining
                        ? 'bg-[#1a1317] border-red-500/40 text-slate-200 cursor-wait'
                        : isSelected
                          ? 'bg-[#1a2533] border-amber-400 text-slate-100'
                          : 'bg-[#131c26] border-[#263445] text-slate-200 hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <span className="font-display text-[15px] font-bold tracking-wide whitespace-nowrap">
                      {lvl.index + 1}. {lvl.name}
                    </span>
                    {!unlocked && <Lock className="w-3.5 h-3.5 shrink-0 text-slate-500" />}
                  </div>
                  <div className="text-[11px] text-slate-400 mb-2">
                    {lvl.laneCount} Lanes · {lvl.difficultyLabel}
                  </div>
                  <div className="flex items-center gap-1" aria-label={`${stars} of 5 stars`}>
                    <StarGlyph filled={snap ? stars >= 1 : rec.normalClear} className="w-3.5 h-3.5" />
                    <StarGlyph filled={snap ? stars >= 2 : rec.perfectHp} className="w-3.5 h-3.5" />
                    <StarGlyph filled={snap ? stars >= 3 : rec.speedClear} className="w-3.5 h-3.5" />
                    <StarGlyph filled={snap ? stars >= 4 : rec.hardcoreClear} hardcore className="w-3.5 h-3.5" />
                    <StarGlyph filled={snap ? stars >= 5 : rec.endlessStar} endless className="w-3.5 h-3.5" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Sector Briefing & 5-Star Checklist */}
          <div className="bg-[#0d131b] border border-[#1f2b3a] rounded-lg p-3 mb-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-bold text-slate-100">
                    {currentLevel.name}
                  </span>
                  {showBestBadge && (
                    <span
                      data-testid="title-best-biomass"
                      className={`text-[11px] font-mono-num px-1.5 py-0.5 rounded border transition-colors ${
                        isDraining
                          ? 'text-red-300 bg-red-500/15 border-red-400/45 animate-pulse'
                          : 'text-emerald-300 bg-emerald-500/10 border-emerald-400/30'
                      }`}
                    >
                      Best: {displayedBestBiomass.toLocaleString()} Bio
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400">{currentLevel.subtitle}</div>
              </div>

              {/* Normal / Hardcore / Endless Mode Toggle */}
              <div className="flex items-center bg-[#151e29] border border-[#273547] rounded-lg p-0.5 shrink-0">
                <button
                  type="button"
                  data-testid="mode-normal-btn"
                  disabled={isDraining}
                  onClick={() => onSelectMode('normal')}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap min-h-[34px] disabled:opacity-60 ${
                    selectedMode === 'normal'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Normal
                </button>
                <button
                  type="button"
                  data-testid="mode-hardcore-btn"
                  disabled={!hardcoreReady || isDraining}
                  onClick={() => onSelectMode('hardcore')}
                  title={
                    hardcoreReady
                      ? 'Hardcore: +65% HP, +24% Speed, +65% Swarm Density'
                      : 'Clear Normal mode first to unlock Hardcore'
                  }
                  className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap min-h-[34px] ${
                    !hardcoreReady
                      ? 'text-slate-600 cursor-not-allowed'
                      : selectedMode === 'hardcore'
                        ? 'bg-red-600 text-white'
                        : 'text-red-300 hover:text-white'
                  }`}
                >
                  {!hardcoreReady ? (
                    <Lock className="w-3 h-3" />
                  ) : (
                    <ShieldAlert className="w-3 h-3" />
                  )}
                  Hardcore
                </button>
                <button
                  type="button"
                  data-testid="mode-endless-btn"
                  disabled={!endlessReady || isDraining}
                  onClick={() => onSelectMode('endless')}
                  title={
                    endlessReady
                      ? `Endless: Infinite escalating waves — harvest ${currentLevel.challenges.endlessBiomassThreshold.toLocaleString()} Biomass for Star 5`
                      : 'Beat Hardcore mode on this sector to unlock Endless'
                  }
                  className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap min-h-[34px] ${
                    !endlessReady
                      ? 'text-slate-600 cursor-not-allowed'
                      : selectedMode === 'endless'
                        ? 'bg-violet-600 text-white'
                        : 'text-violet-300 hover:text-white'
                  }`}
                >
                  {!endlessReady ? (
                    <Lock className="w-3 h-3" />
                  ) : (
                    <InfinityIcon className="w-3.5 h-3.5" />
                  )}
                  Endless
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-slate-300 pt-2 border-t border-[#1d2836]">
              <div className="flex items-center gap-2">
                <StarGlyph filled={currentRecord.normalClear} className="w-3.5 h-3.5 shrink-0" />
                <span className="leading-snug">{currentLevel.challenges.normalClearLabel}</span>
              </div>
              <div className="flex items-center gap-2">
                <StarGlyph filled={currentRecord.perfectHp} className="w-3.5 h-3.5 shrink-0" />
                <span className="leading-snug">{currentLevel.challenges.perfectHpLabel}</span>
              </div>
              <div className="flex items-center gap-2">
                <StarGlyph filled={currentRecord.speedClear} className="w-3.5 h-3.5 shrink-0" />
                <span className="leading-snug">{currentLevel.challenges.speedClearLabel}</span>
              </div>
              <div className="flex items-center gap-2">
                <StarGlyph filled={currentRecord.hardcoreClear} hardcore className="w-3.5 h-3.5 shrink-0" />
                <span className="leading-snug">{currentLevel.challenges.hardcoreLabel}</span>
              </div>
              <div className="flex items-center gap-2 sm:col-span-2">
                <StarGlyph filled={currentRecord.endlessStar} endless className="w-3.5 h-3.5 shrink-0" />
                <span className="leading-snug text-violet-200/95">
                  {currentLevel.challenges.endlessLabel}
                </span>
              </div>
            </div>
          </div>

          {/* Primary Action + Armory / Skill Tree / High Scores / Field Manual */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-start="true"
              disabled={isDraining}
              onClick={onStart}
              className={`flex-1 min-w-[160px] flex items-center justify-center gap-2 px-5 py-3 rounded-lg active:scale-[0.98] font-display text-lg font-extrabold tracking-wider uppercase transition-all min-h-[48px] whitespace-nowrap disabled:opacity-50 disabled:cursor-wait ${
                selectedMode === 'endless'
                  ? 'bg-violet-500 hover:bg-violet-400 text-slate-950'
                  : selectedMode === 'hardcore'
                    ? 'bg-red-500 hover:bg-red-400 text-slate-950'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              <Play className="w-5 h-5 fill-current" />
              Deploy{' '}
              {selectedMode === 'hardcore'
                ? 'Hardcore'
                : selectedMode === 'endless'
                  ? 'Endless'
                  : ''}
            </button>

            <button
              type="button"
              disabled={isDraining}
              onClick={onOpenArmory}
              className={`flex items-center justify-center gap-1.5 px-3 py-3 rounded-lg border text-sm font-semibold transition-colors min-h-[48px] whitespace-nowrap disabled:cursor-wait ${
                isDraining
                  ? 'bg-[#211417] border-red-500/45 text-red-200 animate-pulse'
                  : 'bg-[#192431] hover:bg-[#223041] border-[#2f4156] text-slate-100'
              }`}
            >
              <Wrench className={`w-4 h-4 ${isDraining ? 'text-red-400' : 'text-amber-400'}`} />
              <span>Armory</span>
              <span
                data-testid="title-armory-count"
                className={`font-mono-num text-[11px] ${
                  isDraining ? 'text-red-300 font-bold' : 'text-slate-400'
                }`}
              >
                {unlockedTowersDisplay}/{TOWER_DEFS.length}
              </span>
            </button>

            <button
              type="button"
              disabled={isDraining}
              onClick={onOpenSkillTree}
              className={`flex items-center justify-center gap-1.5 px-3 py-3 rounded-lg border text-sm font-semibold transition-colors min-h-[48px] whitespace-nowrap disabled:cursor-wait ${
                isDraining
                  ? 'bg-[#211417] border-orange-500/45 text-orange-200 animate-pulse'
                  : 'bg-[#192431] hover:bg-[#223041] border-[#2f4156] text-slate-100'
              }`}
            >
              <Sliders className={`w-4 h-4 ${isDraining ? 'text-orange-400' : 'text-sky-400'}`} />
              <span>Skills</span>
              {(skillRanksDisplay > 0 || isDraining) && (
                <span
                  data-testid="title-skills-count"
                  className={`font-mono-num text-[11px] ${
                    isDraining ? 'text-orange-300 font-bold' : 'text-sky-300'
                  }`}
                >
                  Rk {skillRanksDisplay}
                </span>
              )}
            </button>

            <button
              type="button"
              data-testid="open-high-scores-btn"
              disabled={isDraining}
              onClick={onOpenHighScores}
              className="flex items-center justify-center gap-1.5 px-3 py-3 rounded-lg bg-[#192431] hover:bg-[#223041] border border-[#2f4156] text-slate-100 text-sm font-semibold transition-colors min-h-[48px] whitespace-nowrap disabled:opacity-50 disabled:cursor-wait"
            >
              <Trophy className="w-4 h-4 text-amber-400" />
              Scores
            </button>

            <button
              type="button"
              data-testid="title-field-manual-btn"
              disabled={isDraining}
              onClick={onOpenFieldManual}
              className={`flex items-center justify-center gap-1.5 px-3 py-3 rounded-lg border text-sm font-semibold transition-colors min-h-[48px] whitespace-nowrap disabled:cursor-wait ${
                isDraining
                  ? 'bg-[#211417] border-red-500/45 text-red-200 animate-pulse'
                  : 'bg-[#192431] hover:bg-[#223041] border-[#2f4156] text-slate-100'
              }`}
            >
              <BookOpen className={`w-4 h-4 ${isDraining ? 'text-red-400' : 'text-emerald-400'}`} />
              <span>Manual</span>
              {(seenEnemiesDisplay > 0 || isDraining) && (
                <span
                  data-testid="title-manual-count"
                  className={`font-mono-num text-[11px] ${
                    isDraining ? 'text-red-300 font-bold' : 'text-emerald-300/90'
                  }`}
                >
                  {seenEnemiesDisplay}/{ENEMY_DEFS.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Footer Control Hint + Admin Mode Toggle + Restrained Reset Progress + Version Badge */}
      <div className="max-w-5xl w-full mx-auto text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2 pt-2">
        <span>Drag Towers to Place · Block Lanes with Barricades · Space/P Emergency Pause</span>
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <button
            type="button"
            data-testid="admin-mode-toggle"
            aria-pressed={adminMode}
            disabled={isDraining}
            onClick={onToggleAdminMode}
            aria-label={`Admin Mode ${adminMode ? 'ON' : 'OFF'}`}
            title={
              adminMode
                ? 'Admin Mode ON: all levels unlocked & infinite Stars/Biomass (real progress preserved)'
                : 'Enable Admin Mode to unlock all levels/modes & test with infinite Stars/Biomass without overwriting your save'
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono-num text-[11px] font-bold transition-all min-h-[32px] disabled:opacity-40 disabled:cursor-wait ${
              adminMode
                ? 'bg-gradient-to-r from-amber-500/20 to-fuchsia-500/25 hover:from-amber-500/30 hover:to-fuchsia-500/35 border-fuchsia-400/75 text-amber-200 shadow-[0_0_12px_rgba(217,70,239,0.22)]'
                : 'bg-[#121924]/90 hover:bg-[#1a2434] border-[#28384c] hover:border-fuchsia-400/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck
              className={`w-3.5 h-3.5 shrink-0 ${
                adminMode ? 'text-fuchsia-300' : 'text-slate-500'
              }`}
            />
            <span>Admin Mode</span>
            <span
              className={`px-1 py-0.5 rounded text-[9px] uppercase leading-none ${
                adminMode
                  ? 'bg-fuchsia-500/35 text-amber-200'
                  : 'bg-[#1b2534] text-slate-500'
              }`}
            >
              {adminMode ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            data-testid="open-reset-progress-btn"
            disabled={isDraining}
            onClick={onOpenResetProgress}
            aria-label="Reset All Progress"
            title="Permanently wipe all saved progression"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1a1115]/90 hover:bg-[#2a141b] border border-red-900/55 hover:border-red-500/75 font-semibold text-[11px] text-red-300/85 hover:text-red-200 transition-colors min-h-[32px] disabled:opacity-40 disabled:cursor-wait"
          >
            <Trash2 className="w-3.5 h-3.5 text-red-400/90 shrink-0" />
            <span>Reset Progress</span>
          </button>

          <button
            type="button"
            data-testid="title-version-badge"
            disabled={isDraining}
            onClick={onOpenChangelog}
            aria-label={`Version ${CURRENT_VERSION} — Open Update Log`}
            title="View Update Log & Build History"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#111924]/90 hover:bg-[#192535] border border-[#28384c] hover:border-sky-400/60 font-mono-num text-[11px] font-semibold text-slate-300 hover:text-sky-200 transition-colors min-h-[32px] disabled:opacity-40"
          >
            <History className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>{CURRENT_VERSION}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
