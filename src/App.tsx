import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { LEVEL_BY_ID, LEVEL_DEFS } from './config/levels';
import {
  EnemyArchetype,
  GameMode,
  HudSnapshot,
  InspectedTowerInfo,
  PendingPlacementInfo,
  RunOutcome,
  SaveData,
  TowerTrackId,
} from './config/types';
import { SwarmEngine } from './engine/SwarmEngine';
import { buildNextWavePreview } from './engine/wavePreview';
import {
  AdminSandboxOverrides,
  buyUpgradeInAdminSandbox,
  createEmptyAdminSandbox,
  getEffectiveSave,
  loadAdminMode,
  persistAdminMode,
  respecAdminSandbox,
  unlockTowerInAdminSandbox,
} from './engine/adminMode';
import {
  buyUpgradeInSave,
  computePlayerModifiers,
  isEndlessUnlocked,
  isHardcoreUnlocked,
  isLevelUnlocked,
  loadSaveData,
  persistSaveData,
  resetProgressAndPersist,
  respecUpgradesInSave,
  unlockTowerInSave,
} from './engine/progression';
import {
  RESET_DRAIN_DURATION_MS,
  ResetDrainSnapshot,
  buildResetDrainSnapshot,
} from './engine/resetProgress';
import { ArmoryModal } from './components/ArmoryModal';
import { BossHpBar } from './components/BossHpBar';
import { ChangelogModal } from './components/ChangelogModal';
import { OutcomeModal, PauseModal } from './components/EndModal';
import { EnemyIntelAlert, FieldManualModal } from './components/FieldManualModal';
import { BottomHudBar, ResetViewButton, TopHudBar } from './components/GameHud';
import { HighScoreModal } from './components/HighScoreModal';
import { NextWavePreview } from './components/NextWavePreview';
import { PlacementControls } from './components/PlacementControls';
import { ResetProgressModal } from './components/ResetProgressModal';
import { SkillTreeModal } from './components/SkillTreeModal';
import { TitleScreen } from './components/TitleScreen';
import { TowerRadialWheel } from './components/TowerRadialWheel';
import { TowerTray } from './components/TowerTray';
import { TowerUpgradeSheetModal } from './components/TowerUpgradeSheetModal';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'error' | 'info' | 'success';
}

type OverlayKind =
  | 'none'
  | 'armory'
  | 'skills'
  | 'menu'
  | 'manual'
  | 'scores'
  | 'changelog'
  | 'reset';

const INITIAL_HUD: HudSnapshot = {
  screen: 'title',
  levelId: LEVEL_DEFS[0].id,
  levelName: LEVEL_DEFS[0].name,
  mode: 'normal',
  cash: LEVEL_DEFS[0].startingCash,
  baseHp: LEVEL_DEFS[0].baseHp,
  maxBaseHp: LEVEL_DEFS[0].baseHp,
  wave: 0,
  totalWaves: LEVEL_DEFS[0].waves.length,
  isPrepPhase: true,
  activeEnemies: 0,
  peakSwarm: 0,
  totalKills: 0,
  biomassEarned: 0,
  endlessBiomassThreshold: LEVEL_DEFS[0].challenges.endlessBiomassThreshold,
  endlessStarEarned: false,
  fps: 60,
  speed: 1,
  elapsedSeconds: 0,
  nextWaveCountdown: 0,
  canCallWave: true,
  earlyCallBonus: 0,
  maxEarlyCallBonus: 0,
  waveProgress: 0,
  autoWave: false,
  waitingBetweenWaves: false,
  wavesInProgress: 0,
  muted: false,
  cameraZoom: 1,
  cameraPanned: false,
  activeBoss: null,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playfieldRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SwarmEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [adminMode, setAdminMode] = useState<boolean>(() => loadAdminMode());
  const [adminSandbox, setAdminSandbox] = useState<AdminSandboxOverrides>(() =>
    createEmptyAdminSandbox()
  );
  const [selectedLevelId, setSelectedLevelId] = useState<string>(LEVEL_DEFS[0].id);
  const [selectedMode, setSelectedMode] = useState<GameMode>('normal');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [inspectedTower, setInspectedTower] = useState<InspectedTowerInfo | null>(null);
  const [upgradeSheetOpen, setUpgradeSheetOpen] = useState(false);
  const [nextWaveExpanded, setNextWaveExpanded] = useState(false);
  const [playfieldSize, setPlayfieldSize] = useState({ width: 960, height: 600 });
  const [pendingPlacement, setPendingPlacement] = useState<PendingPlacementInfo | null>(null);
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const [activeOverlay, setActiveOverlay] = useState<OverlayKind>('none');
  const [intelQueue, setIntelQueue] = useState<EnemyArchetype[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [resetDrain, setResetDrain] = useState<{
    snapshot: ResetDrainSnapshot;
    progress: number;
  } | null>(null);

  const effectiveSave = useMemo(
    () => getEffectiveSave(save, adminMode, adminSandbox),
    [save, adminMode, adminSandbox]
  );

  const playerModifiers = useMemo(
    () => computePlayerModifiers(effectiveSave),
    [effectiveSave]
  );

  const toastTimerRef = useRef<number | null>(null);
  const toastIdRef = useRef(0);
  const drainRafRef = useRef<number | null>(null);
  const wasPausedBeforeSheetRef = useRef(false);

  useEffect(() => {
    const el = playfieldRef.current;
    if (!el) return;
    const syncSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setPlayfieldSize({ width: rect.width, height: rect.height });
      }
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!inspectedTower && upgradeSheetOpen) {
      setUpgradeSheetOpen(false);
    }
  }, [inspectedTower, upgradeSheetOpen]);

  const showToast = useCallback((text: string, tone: 'error' | 'info' | 'success') => {
    toastIdRef.current += 1;
    setToast({ id: toastIdRef.current, text, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, tone === 'error' ? 2400 : 2000);
  }, []);

  useEffect(() => {
    const mapped =
      hud.screen === 'victory' || hud.screen === 'defeat' ? 'gameover' : hud.screen;
    document.body.dataset.state = mapped;
  }, [hud.screen]);

  const saveRef = useRef(save);
  saveRef.current = save;

  const effectiveSaveRef = useRef(effectiveSave);
  effectiveSaveRef.current = effectiveSave;

  const adminModeRef = useRef(adminMode);
  adminModeRef.current = adminMode;

  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new SwarmEngine(canvas, effectiveSaveRef.current, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onInspectorChange: (inspected) => {
        setInspectedTower(inspected);
      },
      onPendingPlacementChange: (pending) => {
        setPendingPlacement(pending);
      },
      onToast: (msg, tone) => {
        showToastRef.current(msg, tone);
      },
      onRunComplete: (runOutcome, nextSave) => {
        // Non-destructive safeguard: never overwrite real progression while Admin Mode is ON
        if (!adminModeRef.current) {
          setSave(nextSave);
          persistSaveData(nextSave);
        } else {
          engineRef.current?.updateSave(effectiveSaveRef.current);
        }
        setIntelQueue([]);
        setActiveOverlay('none');
        setUpgradeSheetOpen(false);
        setOutcome(runOutcome);
      },
      onFirstSeenEnemy: (enemyType, nextSave) => {
        if (!adminModeRef.current) {
          setSave(nextSave);
          persistSaveData(nextSave);
        }
        setIntelQueue((prev) =>
          prev.includes(enemyType) ? prev : [...prev, enemyType]
        );
      },
      onSaveUpdated: (nextSave) => {
        if (!adminModeRef.current) {
          setSave(nextSave);
          persistSaveData(nextSave);
        } else if (Boolean(nextSave.autoWave) !== Boolean(saveRef.current.autoWave)) {
          // Only sync basic UI preference (autoWave), never overwrite real progression fields
          const patchedReal: SaveData = {
            ...saveRef.current,
            autoWave: Boolean(nextSave.autoWave),
          };
          setSave(patchedReal);
          persistSaveData(patchedReal);
        }
      },
    });

    engineRef.current = engine;
    (window as unknown as { __SWARM_ENGINE__?: SwarmEngine }).__SWARM_ENGINE__ = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const requestedLevel = params.get('level') || LEVEL_DEFS[0].id;
      const requestedMode = (params.get('mode') as GameMode) || 'normal';
      engine.startLevel(
        requestedLevel,
        requestedMode === 'hardcore' || requestedMode === 'endless'
          ? requestedMode
          : 'normal'
      );
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
      delete (window as unknown as { __SWARM_ENGINE__?: SwarmEngine }).__SWARM_ENGINE__;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.updateSave(effectiveSave);
  }, [effectiveSave]);

  const commitSave = useCallback((next: SaveData) => {
    setSave(next);
    persistSaveData(next);
  }, []);

  const handleToggleAdminMode = useCallback(() => {
    const nextAdmin = !adminModeRef.current;
    setAdminMode(nextAdmin);
    persistAdminMode(nextAdmin);

    if (!nextAdmin) {
      // Discard sandbox overrides and restore real level/mode selection cleanly
      setAdminSandbox(createEmptyAdminSandbox());
      const realSave = saveRef.current;
      const curLvl = LEVEL_DEFS.find((l) => l.id === selectedLevelId) ?? LEVEL_DEFS[0];
      const safeLvl = isLevelUnlocked(realSave, curLvl.index) ? curLvl : LEVEL_DEFS[0];
      if (safeLvl.id !== selectedLevelId) {
        setSelectedLevelId(safeLvl.id);
      }
      if (selectedMode === 'endless' && !isEndlessUnlocked(realSave, safeLvl.id)) {
        setSelectedMode(isHardcoreUnlocked(realSave, safeLvl.id) ? 'hardcore' : 'normal');
      } else if (selectedMode === 'hardcore' && !isHardcoreUnlocked(realSave, safeLvl.id)) {
        setSelectedMode('normal');
      }
      showToast('Admin Mode OFF — real progress restored.', 'info');
    } else {
      showToast(
        'Admin Mode ON — all levels, turrets, Field Manual & infinite resources active (save protected).',
        'info'
      );
    }
  }, [selectedLevelId, selectedMode, showToast]);

  const handleStart = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActiveOverlay('none');
    setUpgradeSheetOpen(false);
    setNextWaveExpanded(false);
    setIntelQueue([]);
    setOutcome(null);
    engineRef.current?.startLevel(selectedLevelId, selectedMode);
  }, [selectedLevelId, selectedMode]);

  const handleQuitToTitle = useCallback(() => {
    setOutcome(null);
    setIntelQueue([]);
    setUpgradeSheetOpen(false);
    setNextWaveExpanded(false);
    setActiveOverlay('none');
    engineRef.current?.startAttractMode();
  }, []);

  const handleOpenUpgradeSheet = useCallback(() => {
    wasPausedBeforeSheetRef.current = hud.screen === 'paused';
    engineRef.current?.setPaused(true);
    setUpgradeSheetOpen(true);
  }, [hud.screen]);

  const handleCloseUpgradeSheet = useCallback(() => {
    engineRef.current?.setUpgradePreviewTrack(null);
    setUpgradeSheetOpen(false);
    if (!wasPausedBeforeSheetRef.current) {
      engineRef.current?.setPaused(false);
    }
  }, []);

  const handlePreviewTrackChange = useCallback((trackId: TowerTrackId | null) => {
    engineRef.current?.setUpgradePreviewTrack(trackId);
  }, []);

  const handleUpgradeTowerTrack = useCallback((trackId: TowerTrackId) => {
    engineRef.current?.upgradeInspectedTowerTrack(trackId);
  }, []);

  const handleOpenFieldManualInMatch = useCallback(() => {
    engineRef.current?.setPaused(true);
    setActiveOverlay('manual');
  }, []);

  const handleOpenChangelogInMatch = useCallback(() => {
    engineRef.current?.setPaused(true);
    setActiveOverlay('changelog');
  }, []);

  const handleOpenMenu = useCallback(() => {
    engineRef.current?.setPaused(true);
    setActiveOverlay('menu');
  }, []);

  const handleAcknowledgeIntel = useCallback(() => {
    // Auto-resume simulation at 1x speed when dismissing the last First-Seen Intel Card
    setIntelQueue((prev) => {
      const remaining = prev.slice(1);
      if (remaining.length === 0) {
        engineRef.current?.setSpeed(1);
        engineRef.current?.setPaused(false);
      }
      return remaining;
    });
  }, []);

  const handleUnlockTower = useCallback(
    (towerId: string) => {
      if (adminMode) {
        const nextSandbox = unlockTowerInAdminSandbox(save, adminSandbox, towerId);
        if (nextSandbox !== adminSandbox) {
          setAdminSandbox(nextSandbox);
          showToast('Tower unlocked in Admin sandbox (real save untouched).', 'success');
        }
        return;
      }
      const next = unlockTowerInSave(save, towerId);
      if (next !== save) {
        commitSave(next);
        showToast('Tower unlocked in Armory!', 'success');
      }
    },
    [adminMode, adminSandbox, save, commitSave, showToast]
  );

  const handleBuyUpgrade = useCallback(
    (nodeId: string) => {
      if (adminMode) {
        const nextSandbox = buyUpgradeInAdminSandbox(save, adminSandbox, nodeId);
        if (nextSandbox !== adminSandbox) {
          setAdminSandbox(nextSandbox);
        }
        return;
      }
      const next = buyUpgradeInSave(save, nodeId);
      if (next !== save) {
        commitSave(next);
      }
    },
    [adminMode, adminSandbox, save, commitSave]
  );

  const handleRespec = useCallback(() => {
    if (adminMode) {
      setAdminSandbox((prev) => respecAdminSandbox(prev));
      showToast('Admin sandbox skill ranks cleared (real save untouched).', 'info');
      return;
    }
    const next = respecUpgradesInSave(save);
    if (next !== save) {
      commitSave(next);
      showToast('All spent Biomass refunded (100% free respec)', 'success');
    }
  }, [adminMode, save, commitSave, showToast]);

  const handleConfirmResetProgress = useCallback(() => {
    setActiveOverlay('none');
    const snapshot = buildResetDrainSnapshot(saveRef.current);
    const startTime = performance.now();
    setResetDrain({ snapshot, progress: 0 });

    if (drainRafRef.current !== null) {
      window.cancelAnimationFrame(drainRafRef.current);
      drainRafRef.current = null;
    }

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const p = Math.max(0, Math.min(1, elapsed / RESET_DRAIN_DURATION_MS));
      if (p >= 1) {
        drainRafRef.current = null;
        const cleanSave = resetProgressAndPersist(saveRef.current);
        setSave(cleanSave);
        setAdminSandbox(createEmptyAdminSandbox());
        engineRef.current?.updateSave(cleanSave);
        setSelectedLevelId(LEVEL_DEFS[0].id);
        setSelectedMode('normal');
        setResetDrain(null);
        showToastRef.current('All progress reset to zero.', 'info');
        return;
      }
      setResetDrain({ snapshot, progress: p });
      drainRafRef.current = window.requestAnimationFrame(tick);
    };

    drainRafRef.current = window.requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    return () => {
      if (drainRafRef.current !== null) {
        window.cancelAnimationFrame(drainRafRef.current);
        drainRafRef.current = null;
      }
    };
  }, []);

  const activeIntelEnemy = intelQueue[0] ?? null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      // Keep inputs locked during the post-reset stat-drain animation
      if (resetDrain) return;

      if (activeIntelEnemy) {
        if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleAcknowledgeIntel();
        }
        return;
      }

      if (activeOverlay !== 'none') {
        if (e.key === 'Escape') {
          // Never auto-unpause abruptly when dismissing Menu or Field Manual
          setActiveOverlay('none');
        }
        return;
      }

      if (hud.screen === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStart();
        }
        return;
      }

      if (upgradeSheetOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          handleCloseUpgradeSheet();
        }
        return;
      }

      if (hud.screen === 'playing' || hud.screen === 'paused') {
        if (e.key === 'Escape') {
          if (inspectedTower?.retargetingMortar) {
            engineRef.current?.cancelMortarRetarget();
          } else if (pendingPlacement) {
            engineRef.current?.cancelPendingPlacement();
          } else if (inspectedTower) {
            engineRef.current?.clearInspection();
          } else {
            handleOpenMenu();
          }
        } else if (
          e.key === 'Enter' &&
          (pendingPlacement?.phase === 'locked' ||
            pendingPlacement?.phase === 'aiming')
        ) {
          e.preventDefault();
          engineRef.current?.confirmPendingPlacement();
        } else if (e.key === 'Enter' && inspectedTower?.retargetingMortar) {
          e.preventDefault();
          engineRef.current?.confirmMortarRetarget();
        } else if (e.key === 'p' || e.key === 'P' || e.key === ' ') {
          e.preventDefault();
          engineRef.current?.togglePause();
        } else if (e.key === 'b' || e.key === 'B') {
          handleOpenFieldManualInMatch();
        } else if (e.key === 'm' || e.key === 'M') {
          engineRef.current?.toggleMute();
        } else if (e.key === '`' || e.key === 'h' || e.key === 'H') {
          engineRef.current?.setSpeed(0.5);
        } else if (e.key === '1') {
          engineRef.current?.setSpeed(1);
        } else if (e.key === '2') {
          engineRef.current?.setSpeed(2);
        } else if (e.key === '3') {
          engineRef.current?.setSpeed(3);
        } else if (e.key === '4') {
          engineRef.current?.setSpeed(4);
        } else if (e.key === '5') {
          engineRef.current?.setSpeed(5);
        } else if (e.key === 'w' || e.key === 'W') {
          engineRef.current?.callNextWaveEarly();
        } else if (e.key === '0' || e.key === 'r' || e.key === 'R') {
          engineRef.current?.resetCameraView();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    hud.screen,
    activeOverlay,
    activeIntelEnemy,
    pendingPlacement,
    inspectedTower,
    upgradeSheetOpen,
    resetDrain,
    handleStart,
    handleAcknowledgeIntel,
    handleOpenMenu,
    handleOpenFieldManualInMatch,
    handleCloseUpgradeSheet,
  ]);

  const getEffectiveCost = useCallback(
    (towerId: string) => engineRef.current?.getEffectiveBuildCost(towerId) ?? 60,
    []
  );

  const showGameplayHud = hud.screen === 'playing' || hud.screen === 'paused';
  const showPlacementBar =
    pendingPlacement?.phase === 'locked' || pendingPlacement?.phase === 'aiming';

  const nextWavePreview = useMemo(() => {
    const lvl = LEVEL_BY_ID[hud.levelId] ?? LEVEL_DEFS[0];
    return buildNextWavePreview(lvl, hud.wave, hud.mode);
  }, [hud.levelId, hud.wave, hud.mode]);

  return (
    <main className="relative flex flex-col w-full h-full overflow-hidden bg-[#0e151d]">
      {/* Compact Top HUD Bar */}
      {showGameplayHud && (
        <TopHudBar
          hud={hud}
          adminMode={adminMode}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onOpenFieldManual={handleOpenFieldManualInMatch}
          onOpenMenu={handleOpenMenu}
        />
      )}

      {/* Middle Playfield + Responsive Tower Tray (Bottom strip in Portrait, Right sidebar in Landscape) */}
      <div className="relative flex-1 min-h-0 w-full flex flex-col [@media(min-aspect-ratio:115/100)]:flex-row overflow-hidden">
        <div
          ref={playfieldRef}
          className="relative flex-1 min-h-0 min-w-0 overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            data-testid="swarm-canvas"
            className="block w-full h-full touch-none"
          />

          {/* Non-blocking Tactical Pause visual frame */}
          {hud.screen === 'paused' &&
            activeOverlay === 'none' &&
            !activeIntelEnemy &&
            !upgradeSheetOpen && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 ring-2 ring-inset ring-amber-400/55 bg-amber-950/[0.06]"
              />
            )}

          {/* Top-Left Playfield Stack: Collapsible Next Wave Preview + Tactical PAUSED badge */}
          {showGameplayHud && (
            <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 flex flex-col items-start gap-1.5">
              <NextWavePreview
                preview={nextWavePreview}
                expanded={nextWaveExpanded}
                onToggle={() => setNextWaveExpanded((prev) => !prev)}
              />

              {hud.screen === 'paused' &&
                activeOverlay === 'none' &&
                !activeIntelEnemy &&
                !upgradeSheetOpen && (
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="tactical-pause-badge"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.currentTarget.blur();
                      engineRef.current?.setPaused(false);
                    }}
                    aria-label="Simulation paused. Click to resume"
                    className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#121923]/92 hover:bg-[#1a2433] border border-amber-400/60 text-amber-300 text-[11px] font-mono-num font-bold tracking-wider uppercase shadow-lg transition-all"
                  >
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    <span>PAUSED</span>
                  </button>
                )}
            </div>
          )}

          {/* Live Boss HP Bar (shifts below top-left Next Wave pill on narrow viewports) */}
          {showGameplayHud && hud.activeBoss && (
            <BossHpBar boss={hud.activeBoss} shiftedDown={true} />
          )}

          {/* Corner Reset View Button (active during both Playing and Tactical Pause) */}
          {showGameplayHud && (
            <ResetViewButton
              cameraZoom={hud.cameraZoom}
              cameraPanned={hud.cameraPanned}
              lifted={
                showPlacementBar || Boolean(inspectedTower?.retargetingMortar)
              }
              onResetView={() => engineRef.current?.resetCameraView()}
            />
          )}

          {/* Drop & Lock + Stage 2 Aim Controls (Railgun cone & Mortar target zone) */}
          {showGameplayHud && showPlacementBar && pendingPlacement && (
            <PlacementControls
              pending={pendingPlacement}
              warningToast={toast?.tone === 'error' ? toast.text : null}
              onConfirm={() => engineRef.current?.confirmPendingPlacement()}
              onCancel={() => engineRef.current?.cancelPendingPlacement()}
              onToggleMultiPlace={() => engineRef.current?.toggleMultiPlace()}
            />
          )}

          {/* 3-Button Canvas-Anchored Radial Wheel & Unified Mortar Retarget Bar */}
          {showGameplayHud &&
            !pendingPlacement &&
            inspectedTower &&
            !upgradeSheetOpen && (
              <TowerRadialWheel
                inspected={inspectedTower}
                cash={hud.cash}
                containerWidth={playfieldSize.width}
                containerHeight={playfieldSize.height}
                onOpenUpgrades={handleOpenUpgradeSheet}
                onCyclePriority={() => engineRef.current?.cycleInspectedPriority()}
                onBeginMortarRetarget={() => engineRef.current?.beginMortarRetarget()}
                onConfirmMortarRetarget={() =>
                  engineRef.current?.confirmMortarRetarget()
                }
                onCancelMortarRetarget={() =>
                  engineRef.current?.cancelMortarRetarget()
                }
                onSell={() => engineRef.current?.sellInspectedTower()}
                onClose={() => engineRef.current?.clearInspection()}
              />
            )}
        </div>

        {/* Scrollable Bloons-style Tower Tray */}
        {showGameplayHud && (
          <TowerTray
            cash={hud.cash}
            unlockedTowers={effectiveSave.unlockedTowers}
            activeTowerId={pendingPlacement?.towerId ?? null}
            getEffectiveCost={getEffectiveCost}
            onBeginDrag={(id, x, y) => engineRef.current?.beginTrayDrag(id, x, y)}
            onUpdateDrag={(x, y) => engineRef.current?.updateTrayDrag(x, y)}
            onEndDrag={(x, y) => engineRef.current?.endTrayDrag(x, y)}
            onQuickSelect={(id) => engineRef.current?.startPendingPlacement(id)}
            onLockedTap={(name, stars) =>
              showToast(`${name} is locked — unlock in Armory for ${stars}★`, 'info')
            }
          />
        )}
      </div>

      {/* Compact Bottom HUD Bar (Speed Dial, 1-Tap Emergency Pause, Auto-Wave, Call Wave) */}
      {showGameplayHud && (
        <BottomHudBar
          hud={hud}
          onSetSpeed={(spd) => engineRef.current?.setSpeed(spd)}
          onToggleEmergencyPause={() => engineRef.current?.togglePause()}
          onToggleAutoWave={() => engineRef.current?.toggleAutoWave()}
          onCallWave={() => engineRef.current?.callNextWaveEarly()}
        />
      )}

      {/* Title Screen over Live Canvas Attract-Mode */}
      {hud.screen === 'title' && (
        <TitleScreen
          save={effectiveSave}
          adminMode={adminMode}
          selectedLevelId={selectedLevelId}
          selectedMode={selectedMode}
          resetDrain={resetDrain}
          onSelectLevel={setSelectedLevelId}
          onSelectMode={setSelectedMode}
          onStart={handleStart}
          onOpenArmory={() => setActiveOverlay('armory')}
          onOpenSkillTree={() => setActiveOverlay('skills')}
          onOpenHighScores={() => setActiveOverlay('scores')}
          onOpenFieldManual={() => setActiveOverlay('manual')}
          onOpenChangelog={() => setActiveOverlay('changelog')}
          onOpenResetProgress={() => setActiveOverlay('reset')}
          onToggleAdminMode={handleToggleAdminMode}
        />
      )}

      {/* Explicit Sector Menu Modal (auto-pauses on open) */}
      {showGameplayHud && activeOverlay === 'menu' && (
        <PauseModal
          hud={hud}
          onResume={() => {
            setActiveOverlay('none');
            engineRef.current?.setPaused(false);
          }}
          onOpenFieldManual={() => {
            setActiveOverlay('manual');
          }}
          onOpenChangelog={handleOpenChangelogInMatch}
          onRetireEndless={() => {
            setActiveOverlay('none');
            engineRef.current?.retireEndlessRun();
          }}
          onRestart={() => {
            setActiveOverlay('none');
            setUpgradeSheetOpen(false);
            setNextWaveExpanded(false);
            setIntelQueue([]);
            setOutcome(null);
            engineRef.current?.restartCurrentLevel();
          }}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {/* Paused Tower Info & Independent 4-Track Upgrade Sheet Modal */}
      {showGameplayHud && inspectedTower && upgradeSheetOpen && (
        <TowerUpgradeSheetModal
          inspected={inspectedTower}
          cash={hud.cash}
          modifiers={playerModifiers}
          onPreviewTrackChange={handlePreviewTrackChange}
          onUpgradeTrack={handleUpgradeTowerTrack}
          onSell={() => {
            engineRef.current?.setUpgradePreviewTrack(null);
            setUpgradeSheetOpen(false);
            engineRef.current?.sellInspectedTower();
            if (!wasPausedBeforeSheetRef.current) {
              engineRef.current?.setPaused(false);
            }
          }}
          onClose={handleCloseUpgradeSheet}
        />
      )}

      {/* Victory / Defeat Outcome Modal */}
      {(hud.screen === 'victory' || hud.screen === 'defeat') && outcome && (
        <OutcomeModal
          outcome={outcome}
          onReplay={() => {
            setOutcome(null);
            setUpgradeSheetOpen(false);
            setNextWaveExpanded(false);
            setIntelQueue([]);
            engineRef.current?.restartCurrentLevel();
          }}
          onNextLevel={(nextLevelId) => {
            setSelectedLevelId(nextLevelId);
            setSelectedMode('normal');
            setOutcome(null);
            setUpgradeSheetOpen(false);
            setNextWaveExpanded(false);
            setIntelQueue([]);
            engineRef.current?.startLevel(nextLevelId, 'normal');
          }}
          onOpenSkillTree={() => setActiveOverlay('skills')}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {/* Armory Modal */}
      {activeOverlay === 'armory' && (
        <ArmoryModal
          save={effectiveSave}
          adminMode={adminMode}
          onUnlockTower={handleUnlockTower}
          onClose={() => setActiveOverlay('none')}
        />
      )}

      {/* Skill Tree Modal */}
      {activeOverlay === 'skills' && (
        <SkillTreeModal
          save={effectiveSave}
          adminMode={adminMode}
          onBuyUpgrade={handleBuyUpgrade}
          onRespec={handleRespec}
          onClose={() => setActiveOverlay('none')}
        />
      )}

      {/* High Score Board Modal */}
      {activeOverlay === 'scores' && (
        <HighScoreModal
          save={save}
          initialLevelId={selectedLevelId}
          initialMode={selectedMode}
          onClose={() => setActiveOverlay('none')}
        />
      )}

      {/* Field Manual / Enemy Encyclopedia Modal (closing never auto-unpauses) */}
      {activeOverlay === 'manual' && (
        <FieldManualModal
          seenEnemies={effectiveSave.seenEnemies}
          adminMode={adminMode}
          inMatch={showGameplayHud}
          onClose={() => setActiveOverlay('none')}
        />
      )}

      {/* Version & Update Log Modal (auto-pauses when opened in-match, never auto-unpauses) */}
      {activeOverlay === 'changelog' && (
        <ChangelogModal
          inMatch={showGameplayHud}
          onClose={() => setActiveOverlay('none')}
        />
      )}

      {/* Main Menu Hold-to-Reset Confirmation Modal */}
      {hud.screen === 'title' && activeOverlay === 'reset' && (
        <ResetProgressModal
          onCancel={() => setActiveOverlay('none')}
          onConfirmComplete={handleConfirmResetProgress}
        />
      )}

      {/* First-Seen Enemy Intel Card Pop-Up (auto-pauses on spawn, auto-resumes to 1x on dismiss) */}
      {showGameplayHud && activeIntelEnemy && (
        <EnemyIntelAlert
          enemyId={activeIntelEnemy}
          queuedCount={intelQueue.length}
          onAcknowledge={handleAcknowledgeIntel}
        />
      )}

      {/* Crisp Tactical Toast (non-blocking & strictly inside safe screen bounds) */}
      {toast &&
        !(showGameplayHud && showPlacementBar && toast.tone === 'error') && (
          <div
            key={toast.id}
            data-testid="global-toast"
            role="alert"
            aria-live="assertive"
            className={`pointer-events-none fixed top-12 sm:top-14 left-1/2 z-50 animate-toast flex items-center gap-2 px-3.5 py-2 rounded-lg border shadow-2xl text-xs sm:text-sm font-bold max-w-[calc(100vw-24px)] text-center leading-snug ${
              toast.tone === 'error'
                ? 'bg-[#2b1015] border-red-500 text-red-100'
                : toast.tone === 'success'
                  ? 'bg-[#0e241d] border-emerald-500 text-emerald-100'
                  : 'bg-[#121c29] border-sky-400/60 text-sky-100'
            }`}
          >
            {toast.tone === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            ) : toast.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-sky-400 shrink-0" />
            )}
            <span className="break-words">{toast.text}</span>
          </div>
        )}
    </main>
  );
}
