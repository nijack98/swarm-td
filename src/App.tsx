import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BookOpen, CheckCircle2, Info, RotateCcw, X } from 'lucide-react';
import { DEFAULT_AVATAR_ID, isAvatarUnlocked, sanitizeAccountProfile } from './config/account';
import { CURRENT_VERSION } from './config/changelog';
import { sanitizeEquippedCosmetics } from './config/cosmetics';
import { CosmeticsProvider } from './config/cosmeticsContext';
import {
  PC_KEYBIND_SLOT_IDS,
  PcKeybindMap,
  formatKeybindLabel,
  inspectKeyboardEventTarget,
  loadPcKeybinds,
  matchesKeybind,
  persistPcKeybinds,
  shouldIgnoreGameplayHotkey,
} from './config/hotkeys';
import { LEVEL_BY_ID, LEVEL_DEFS } from './config/levels';
import { DEFAULT_THEME_ID, applyThemeToDocument } from './config/themes';
import { TOWER_BY_ID, TOWER_DEFS } from './config/towers';
import {
  BOOTCAMP_LEVEL_DEF,
  BootcampActiveModal,
  BootcampCanvasSpotlight,
  getMatchUnlockedTowers,
  resolveBootcampTutorialStep,
} from './config/tutorial';
import {
  AvatarId,
  BarricadeBranchId,
  BlackMarketRelicId,
  EnemyArchetype,
  EquippedCosmetics,
  GameMode,
  GameSettings,
  HudSnapshot,
  InspectedTowerInfo,
  LevelDef,
  MenuNotificationBucketId,
  PendingPlacementInfo,
  RunOutcome,
  SaveData,
  SupplyCrateTierId,
  ThemeId,
  TowerTrackId,
} from './config/types';
import {
  SINGLE_SUPPLY_CRATE_COST,
  SupplyCrateRollResult,
  rollSupplyCrate,
} from './config/supplyCrates';
import { SwarmEngine } from './engine/SwarmEngine';
import { getSharedAudio } from './engine/audio';
import { getSharedHaptics } from './engine/haptics';
import { requestOrientationToggle } from './engine/orientation';
import {
  detectFinePointerDesktop,
  shouldUsePcSingleClick,
} from './engine/trayGesture';
import { buildNextWavePreview } from './engine/wavePreview';
import {
  AdminSandboxOverrides,
  areMainSectorsUnlocked,
  buyTurretUpgradeInAdminSandbox,
  buyUpgradeInAdminSandbox,
  createEmptyAdminSandbox,
  downgradeTurretUpgradeInAdminSandbox,
  getEffectiveSave,
  isEffectiveAvatarUnlocked,
  isEffectiveThemeUnlocked,
  loadAdminMode,
  persistAdminMode,
  resetAdminCrateTestConfig,
  respecAdminSandbox,
  rollAdminCrateTier,
  setAdminCustomCrateWeight,
  setAdminForcedCrateTier,
  unlockTowerInAdminSandbox,
} from './engine/adminMode';
import {
  LOADOUT_TOWER_DEFS,
  MAX_LOADOUT_SLOTS,
  canDeployLoadout,
  getEquippedTowerIds,
} from './config/loadout';
import {
  applyLoadoutPresetInSave,
  buyTurretUpgradeInSave,
  buyUpgradeInSave,
  completeTutorialInSave,
  computePlayerModifiers,
  downgradeTurretUpgradeInSave,
  equipCrateCosmeticInSave,
  getAvailableBiomass,
  getEquippedLoadout,
  getLoadoutPresets,
  getUnlockedLoadoutSlots,
  getUnlockedThemes,
  isEndlessUnlocked,
  isHardcoreUnlocked,
  isLevelUnlocked,
  isThemeUnlocked,
  loadSaveData,
  markArmouryTourSeenInSave,
  markFirstDefeatArmouryGuideSeenInSave,
  openStandardSupplyCrateInSave,
  openStashedCrateInSave,
  persistSaveData,
  resetArmouryTourInSave,
  resetProgressAndPersist,
  respecUpgradesInSave,
  salvageDuplicateRelicInSave,
  sanitizeGameSettings,
  saveLoadoutPresetInSave,
  setOverwatchTargetInSave,
  toggleEquipRelicInSave,
  unlockLoadoutSlotInSave,
  unlockTowerInSave,
  unlockTrapBranchInSave,
  updateAccountProfileInSave,
  updateCosmeticsInSave,
  updateEquippedLoadoutInSave,
} from './engine/progression';
import type { ArmouryTourStep } from './components/ArmouryTourOverlay';
import {
  RESET_DRAIN_DURATION_MS,
  ResetDrainSnapshot,
  buildResetDrainSnapshot,
} from './engine/resetProgress';
import {
  MENU_NOTIFICATION_BUCKETS,
  getUnseenCountsByBucket,
  markAllBucketNotificationsSeenInSave,
  markMenuNotificationSeenInSave,
} from './engine/seenNotifications';
import {
  BootPhase,
  clearIntroSeenInSession,
  getInitialBootPhase,
} from './config/authProviders';
import { ArmoryContext, ArmoryLiveSubTab, ArmoryModal } from './components/ArmoryModal';
import { AuthGateScreen } from './components/AuthGateScreen';
import { BarricadeSetupBar } from './components/BarricadeSetupBar';
import { BootcampOverlay } from './components/BootcampOverlay';
import { BootIntroScreen } from './components/BootIntroScreen';
import { BossHpBar } from './components/BossHpBar';
import { ChangelogModal } from './components/ChangelogModal';
import {
  CompactLandscapeLeftRail,
  CompactLandscapeRightRail,
} from './components/CompactLandscapeHud';
import { OutcomeModal, PauseModal } from './components/EndModal';
import { EnemyIntelAlert } from './components/FieldManualModal';
import { BottomHudBar, ResetViewButton, TopHudBar } from './components/GameHud';
import { HighScoreModal } from './components/HighScoreModal';
import { MapGeneratorModal } from './components/MapGeneratorModal';
import { NextWavePreview } from './components/NextWavePreview';
import { PlacementControls } from './components/PlacementControls';
import { PreLevelSetupModal } from './components/PreLevelSetupModal';
import { ResetProgressModal } from './components/ResetProgressModal';
import { SupplyCrateRevealModal } from './components/SupplyCrateRevealModal';
import { SettingsModal } from './components/SettingsModal';
import { MainMenuTab, TitleScreen } from './components/TitleScreen';
import { TowerRadialWheel } from './components/TowerRadialWheel';
import { TowerTray } from './components/TowerTray';
import { TowerUpgradeSheetModal } from './components/TowerUpgradeSheetModal';
import { TutorialManualPanel } from './components/TutorialManualPanel';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'error' | 'info' | 'success';
}

type OverlayKind =
  | 'none'
  | 'armory'
  | 'skills'
  | 'crates'
  | 'menu'
  | 'manual'
  | 'scores'
  | 'changelog'
  | 'settings'
  | 'reset'
  | 'map_generator';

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
  callWaveCooldown: 0,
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
  bossWarning: null,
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
  const [activeCustomLevel, setActiveCustomLevel] = useState<LevelDef | null>(null);
  const [selectedMode, setSelectedMode] = useState<GameMode>('normal');
  const [activeMenuTab, setActiveMenuTab] = useState<MainMenuTab>('play');
  const [armoryLiveSubTab, setArmoryLiveSubTab] =
    useState<ArmoryLiveSubTab>('towers');
  const [activeCrateReveal, setActiveCrateReveal] = useState<{
    result: SupplyCrateRollResult;
    biomassBeforeRoll: number;
    biomassAfterRoll: number;
    openedFromStash: boolean;
  } | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [bootPhase, setBootPhase] = useState<BootPhase>(() => getInitialBootPhase());
  const [bootReplayKey, setBootReplayKey] = useState(0);
  const bootPhaseRef = useRef<BootPhase>(bootPhase);
  bootPhaseRef.current = bootPhase;
  const [inspectedTower, setInspectedTower] = useState<InspectedTowerInfo | null>(null);
  const [upgradeSheetOpen, setUpgradeSheetOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1024px) and (min-aspect-ratio: 115/100)').matches
      : false
  );
  const [isCompactLandscape, setIsCompactLandscape] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(orientation: landscape) and (max-height: 600px)').matches
      : false
  );
  const [isPcSingleClick, setIsPcSingleClick] = useState<boolean>(() =>
    detectFinePointerDesktop()
  );
  const [pcKeybinds, setPcKeybinds] = useState<PcKeybindMap>(() => loadPcKeybinds());
  const handleUpdatePcKeybinds = useCallback((next: PcKeybindMap) => {
    setPcKeybinds(next);
    persistPcKeybinds(next);
  }, []);
  const [nextWaveExpanded, setNextWaveExpanded] = useState(false);
  const [bootcampTourStage, setBootcampTourStage] = useState<number>(0);
  const [bootcampManualTourStage, setBootcampManualTourStage] = useState<number>(0);
  const [bootcampSettingsTourStage, setBootcampSettingsTourStage] =
    useState<number>(0);
  const [bootcampSpeedTourStage, setBootcampSpeedTourStage] = useState<number>(0);
  const [speedDialOpen, setSpeedDialOpen] = useState<boolean>(false);
  const [playfieldSize, setPlayfieldSize] = useState({ width: 960, height: 600 });
  const [pendingPlacement, setPendingPlacement] = useState<PendingPlacementInfo | null>(null);
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const [activeOverlay, setActiveOverlay] = useState<OverlayKind>('none');
  const [armoryModalContext, setArmoryModalContext] =
    useState<ArmoryContext>('menu');
  const [changelogInitialPane, setChangelogInitialPane] = useState<
    'changelog' | 'roadmap'
  >('changelog');
  const [changelogInitialNodeId, setChangelogInitialNodeId] = useState<
    string | null
  >(null);
  const [confirmingQuickRestart, setConfirmingQuickRestart] = useState(false);
  const [firstDefeatGuideActive, setFirstDefeatGuideActive] = useState(false);
  const [armouryTourStep, setArmouryTourStep] = useState<ArmouryTourStep | null>(null);
  const [pendingPreLevelSetup, setPendingPreLevelSetup] = useState<{
    level: LevelDef;
    mode: GameMode;
    isCustom: boolean;
  } | null>(null);
  const [adminLoadoutOverride, setAdminLoadoutOverride] = useState<
    (string | null)[] | null
  >(null);
  const [adminPresetsOverride, setAdminPresetsOverride] = useState<
    ReturnType<typeof getLoadoutPresets> | null
  >(null);
  const [intelQueue, setIntelQueue] = useState<EnemyArchetype[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [resetDrain, setResetDrain] = useState<{
    snapshot: ResetDrainSnapshot;
    progress: number;
  } | null>(null);

  const gameSettings = useMemo(
    () => sanitizeGameSettings(save.settings),
    [save.settings]
  );

  const equippedCosmetics = useMemo(
    () => sanitizeEquippedCosmetics(save.cosmetics),
    [save.cosmetics]
  );

  const hudScreenRef = useRef(hud.screen);
  hudScreenRef.current = hud.screen;

  useEffect(() => {
    if (activeOverlay === 'crates') {
      setArmoryLiveSubTab('crates');
    } else if (activeOverlay === 'skills') {
      setArmoryLiveSubTab('skills');
    } else if (activeOverlay === 'armory') {
      setArmoryLiveSubTab('towers');
    }
  }, [activeOverlay]);

  const activeOstRoom = useMemo<
    'none' | 'armory' | 'black_market' | 'pause_menu'
  >(() => {
    if (activeOverlay === 'crates') return 'black_market';
    if (activeOverlay === 'armory' || activeOverlay === 'skills') {
      return armoryLiveSubTab === 'crates' ? 'black_market' : 'armory';
    }
    if (hud.screen === 'title' && activeMenuTab === 'armory') {
      return armoryLiveSubTab === 'crates' ? 'black_market' : 'armory';
    }
    if (hud.screen === 'playing' && activeOverlay === 'menu') {
      return 'pause_menu';
    }
    return 'none';
  }, [activeOverlay, armoryLiveSubTab, hud.screen, activeMenuTab]);

  useEffect(() => {
    applyThemeToDocument(gameSettings.theme);
    const audio = getSharedAudio();
    audio.setMuted(gameSettings.muted);
    audio.setGameplayVolume(gameSettings.gameplayVolume);
    audio.setUiVolume(gameSettings.uiVolume);
    audio.setMusicVolume(gameSettings.musicVolume);
    getSharedHaptics().setEnabled(gameSettings.hapticsEnabled);
  }, [gameSettings]);

  // Keep 25-track dual-deck OST smoothly crossfaded across Main Menu, Rooms (R1/R2/R3), Combat Stages (C1–C3), Bosses (B1–B3), and Aftermath (M5).
  // Held strictly silent during boot intro (`intro` / `tap_to_start`) and Login/Register (`auth`).
  useEffect(() => {
    if (bootPhase !== 'menu') return;
    getSharedAudio().syncOstState({
      screen: hud.screen,
      mode: hud.mode,
      wave: hud.wave,
      totalWaves: hud.totalWaves,
      isPrepPhase: hud.isPrepPhase,
      isBarricadeSetupPhase: Boolean(hud.isBarricadeSetupPhase),
      hasActiveBoss: Boolean(hud.activeBoss),
      hasBossWarning: Boolean(hud.bossWarning),
      isTutorial: Boolean(hud.isTutorial),
      levelId: hud.levelId,
      bossArchetype: hud.activeBoss?.archetype ?? null,
      bossMusicTier: hud.activeBoss?.bossMusicTier,
      activeRoom: activeOstRoom,
      crateModalOpen: Boolean(activeCrateReveal),
      preLevelSetupOpen: Boolean(pendingPreLevelSetup),
    });
  }, [
    bootPhase,
    hud.screen,
    hud.mode,
    hud.wave,
    hud.totalWaves,
    hud.isPrepPhase,
    hud.isBarricadeSetupPhase,
    hud.activeBoss,
    hud.bossWarning,
    hud.isTutorial,
    hud.levelId,
    activeOstRoom,
    activeCrateReveal,
    pendingPreLevelSetup,
  ]);

  // Unlock/resume Web Audio on the very first pointer, touch, or keyboard gesture once inside Main Menu / Match
  useEffect(() => {
    const unlock = () => {
      if (bootPhaseRef.current !== 'menu') return;
      getSharedAudio().unlockFromGesture();
    };
    window.addEventListener('pointerdown', unlock, { passive: true, capture: true });
    window.addEventListener('touchstart', unlock, { passive: true, capture: true });
    window.addEventListener('keydown', unlock, { passive: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', unlock, { capture: true });
      window.removeEventListener('touchstart', unlock, { capture: true });
      window.removeEventListener('keydown', unlock, { capture: true });
    };
  }, []);

  const handleIntroPhaseChange = useCallback((phase: 'intro' | 'tap_to_start') => {
    setBootPhase((prev) => (prev === 'auth' || prev === 'menu' ? prev : phase));
  }, []);

  const handleIntroComplete = useCallback(() => {
    setBootPhase('auth');
  }, []);

  const handleLoginAsTester = useCallback(() => {
    getSharedAudio().unlockFromGesture();
    setBootPhase('menu');
  }, []);

  const handleReplayIntro = useCallback(() => {
    clearIntroSeenInSession();
    setBootReplayKey((k) => k + 1);
    setBootPhase('intro');
  }, []);

  const effectiveSave = useMemo(
    () => getEffectiveSave(save, adminMode, adminSandbox),
    [save, adminMode, adminSandbox]
  );

  const effectiveUnlockedThemes = useMemo(
    () => getUnlockedThemes(effectiveSave),
    [effectiveSave]
  );

  const playerModifiers = useMemo(
    () => computePlayerModifiers(effectiveSave),
    [effectiveSave]
  );

  const toastTimerRef = useRef<number | null>(null);
  const toastIdRef = useRef(0);
  const drainRafRef = useRef<number | null>(null);
  const wasPausedBeforeSheetRef = useRef(false);
  const lastAudioNavMsRef = useRef(0);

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
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mqDesktop = window.matchMedia('(min-width: 1024px)');
    const mqLandscape = window.matchMedia('(min-aspect-ratio: 115/100)');
    const mqCompactLandscape = window.matchMedia(
      '(orientation: landscape) and (max-height: 600px)'
    );
    const mqFine = window.matchMedia('(pointer: fine)');
    const sync = () => {
      const compactLandscape = mqCompactLandscape.matches;
      const wideDesktop = mqDesktop.matches;
      const dockedDesktop = wideDesktop && mqLandscape.matches;
      const pcSingle = shouldUsePcSingleClick(wideDesktop, mqFine.matches);
      setIsCompactLandscape(compactLandscape);
      setIsDesktop(dockedDesktop);
      setIsPcSingleClick(pcSingle);
      engineRef.current?.setPcSingleClickEnabled(pcSingle);
      if (dockedDesktop && !compactLandscape) {
        setUpgradeSheetOpen(false);
      }
    };
    sync();
    mqDesktop.addEventListener?.('change', sync);
    mqLandscape.addEventListener?.('change', sync);
    mqCompactLandscape.addEventListener?.('change', sync);
    mqFine.addEventListener?.('change', sync);
    return () => {
      mqDesktop.removeEventListener?.('change', sync);
      mqLandscape.removeEventListener?.('change', sync);
      mqCompactLandscape.removeEventListener?.('change', sync);
      mqFine.removeEventListener?.('change', sync);
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setPcSingleClickEnabled(isPcSingleClick);
  }, [isPcSingleClick]);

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

  const handleToggleOrientation = useCallback(async () => {
    const res = await requestOrientationToggle();
    if (!res.ok && res.message) {
      showToastRef.current(res.message, 'info');
    }
  }, []);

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
          if (
            runOutcome.victory &&
            nextSave.tutorialCompleted &&
            !saveRef.current.tutorialCompleted
          ) {
            const patched = completeTutorialInSave(saveRef.current);
            setSave(patched);
            persistSaveData(patched);
          }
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
        } else {
          // Only sync basic UI preferences (autoWave & settings), never overwrite real progression fields
          const patchedReal: SaveData = {
            ...saveRef.current,
            autoWave: Boolean(nextSave.autoWave),
            settings: nextSave.settings
              ? sanitizeGameSettings(nextSave.settings)
              : saveRef.current.settings,
          };
          setSave(patchedReal);
          persistSaveData(patchedReal);
        }
      },
    });

    engineRef.current = engine;
    engine.setPcSingleClickEnabled(detectFinePointerDesktop());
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

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    const safePatch: Partial<GameSettings> = { ...patch };
    if (
      safePatch.theme &&
      (hudScreenRef.current === 'playing' || hudScreenRef.current === 'paused')
    ) {
      showToastRef.current(
        'Themes can only be changed from the Cosmetics tab between matches.',
        'info'
      );
      delete safePatch.theme;
      if (Object.keys(safePatch).length === 0) return;
    }
    if (
      safePatch.theme &&
      !isEffectiveThemeUnlocked(saveRef.current, safePatch.theme, adminModeRef.current)
    ) {
      showToastRef.current('Clear the required sector to unlock this theme.', 'info');
      delete safePatch.theme;
      if (Object.keys(safePatch).length === 0) return;
    }
    const current = sanitizeGameSettings(saveRef.current.settings);
    const merged = sanitizeGameSettings({ ...current, ...safePatch });
    applyThemeToDocument(merged.theme);
    const nextReal: SaveData = {
      ...saveRef.current,
      settings: merged,
    };
    saveRef.current = nextReal;
    setSave(nextReal);
    persistSaveData(nextReal);
    const audio = getSharedAudio();
    audio.setMuted(merged.muted);
    audio.setGameplayVolume(merged.gameplayVolume);
    audio.setUiVolume(merged.uiVolume);
    audio.setMusicVolume(merged.musicVolume);
    getSharedHaptics().setEnabled(merged.hapticsEnabled);
    engineRef.current?.applySettings(merged);
  }, []);

  const handleUpdateCosmetics = useCallback((patch: Partial<EquippedCosmetics>) => {
    if (hudScreenRef.current === 'playing' || hudScreenRef.current === 'paused') {
      showToastRef.current(
        'Visual packs can only be changed from the Cosmetics tab between matches.',
        'info'
      );
      return;
    }
    const nextReal = updateCosmeticsInSave(saveRef.current, patch);
    saveRef.current = nextReal;
    setSave(nextReal);
    persistSaveData(nextReal);
    if (nextReal.cosmetics) {
      engineRef.current?.applyCosmetics(nextReal.cosmetics);
    }
  }, []);

  const handleUpdateAccount = useCallback(
    (patch: { username?: string; avatarId?: AvatarId }) => {
      const safePatch: { username?: string; avatarId?: AvatarId } = { ...patch };
      if (
        safePatch.avatarId &&
        !isEffectiveAvatarUnlocked(
          saveRef.current,
          safePatch.avatarId,
          adminModeRef.current
        )
      ) {
        showToastRef.current('Complete the requirement to unlock this Gamer Picture.', 'info');
        delete safePatch.avatarId;
        if (Object.keys(safePatch).length === 0) return;
      }
      const nextReal = updateAccountProfileInSave(
        saveRef.current,
        safePatch,
        adminModeRef.current
      );
      saveRef.current = nextReal;
      setSave(nextReal);
      persistSaveData(nextReal);
    },
    []
  );

  const handleToggleAdminMode = useCallback(() => {
    const nextAdmin = !adminModeRef.current;
    setAdminMode(nextAdmin);
    persistAdminMode(nextAdmin);

    if (!nextAdmin) {
      // Discard sandbox overrides and restore real level/mode/theme/avatar selection cleanly
      setAdminSandbox(createEmptyAdminSandbox());
      const realSave = saveRef.current;
      const curSettings = sanitizeGameSettings(realSave.settings);
      const curAccount = sanitizeAccountProfile(realSave.account);
      let updatedReal = realSave;
      let changed = false;

      if (!isThemeUnlocked(realSave, curSettings.theme)) {
        const revertedSettings: GameSettings = {
          ...curSettings,
          theme: DEFAULT_THEME_ID,
        };
        updatedReal = {
          ...updatedReal,
          settings: revertedSettings,
        };
        applyThemeToDocument(DEFAULT_THEME_ID);
        engineRef.current?.applySettings(revertedSettings);
        changed = true;
      }
      if (!isAvatarUnlocked(realSave, curAccount.avatarId)) {
        updatedReal = {
          ...updatedReal,
          account: {
            ...curAccount,
            avatarId: DEFAULT_AVATAR_ID,
          },
        };
        changed = true;
      }
      if (changed) {
        saveRef.current = updatedReal;
        setSave(updatedReal);
        persistSaveData(updatedReal);
      }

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
        'Admin Mode ON — all levels, themes, avatars, turrets, Field Manual & infinite resources active (save protected).',
        'info'
      );
    }
  }, [selectedLevelId, selectedMode, showToast]);

  const resetBootcampSubTours = useCallback(() => {
    setBootcampTourStage(0);
    setBootcampManualTourStage(0);
    setBootcampSettingsTourStage(0);
    setBootcampSpeedTourStage(0);
    setSpeedDialOpen(false);
  }, []);

  const handleStartBootcamp = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playDeployConfirm();
    getSharedHaptics().deploy();
    resetBootcampSubTours();
    setActiveCustomLevel(BOOTCAMP_LEVEL_DEF);
    setActiveOverlay('none');
    setUpgradeSheetOpen(false);
    setNextWaveExpanded(false);
    setIntelQueue([]);
    setOutcome(null);
    engineRef.current?.startCustomLevel(BOOTCAMP_LEVEL_DEF, 'normal');
  }, [resetBootcampSubTours]);

  const handleSkipBootcamp = useCallback(() => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuToggle(true);
    getSharedHaptics().uiTap();
    const nextReal = completeTutorialInSave(saveRef.current);
    saveRef.current = nextReal;
    setSave(nextReal);
    persistSaveData(nextReal);
    if (!adminModeRef.current) {
      engineRef.current?.updateSave(nextReal);
    }
    if (hudScreenRef.current !== 'title') {
      setOutcome(null);
      setIntelQueue([]);
      setUpgradeSheetOpen(false);
      setNextWaveExpanded(false);
      setActiveOverlay('none');
      setActiveCustomLevel(null);
      resetBootcampSubTours();
      setActiveMenuTab('play');
      engineRef.current?.startAttractMode();
    }
    showToast('Bootcamp skipped — Testing Grounds unlocked!', 'info');
  }, [resetBootcampSubTours, showToast]);

  const handleStart = useCallback(() => {
    if (!areMainSectorsUnlocked(effectiveSave, adminMode)) {
      handleStartBootcamp();
      return;
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuModal(true);
    getSharedHaptics().uiTap();
    const targetLevel = LEVEL_BY_ID[selectedLevelId] ?? LEVEL_DEFS[0];
    setActiveOverlay('none');
    setPendingPreLevelSetup({
      level: targetLevel,
      mode: selectedMode,
      isCustom: false,
    });
  }, [effectiveSave, adminMode, handleStartBootcamp, selectedLevelId, selectedMode]);

  const handleDeployGeneratedMap = useCallback((level: LevelDef, mode: GameMode) => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuModal(true);
    getSharedHaptics().uiTap();
    setActiveOverlay('none');
    setPendingPreLevelSetup({
      level,
      mode,
      isCustom: true,
    });
  }, []);

  const handleConfirmPreLevelDeploy = useCallback(() => {
    if (!pendingPreLevelSetup) return;
    const effectiveLoadoutSave = adminModeRef.current && adminLoadoutOverride
      ? {
          ...saveRef.current,
          unlockedLoadoutSlots: MAX_LOADOUT_SLOTS,
          equippedLoadout: adminLoadoutOverride,
        }
      : saveRef.current;
    const slots = adminModeRef.current
      ? MAX_LOADOUT_SLOTS
      : getUnlockedLoadoutSlots(effectiveLoadoutSave);
    const equipped = getEquippedTowerIds(
      getEquippedLoadout(effectiveLoadoutSave),
      slots
    );
    if (equipped.length < 1) {
      getSharedAudio().playError();
      showToast('Select at least 1 turret to deploy', 'error');
      return;
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playDeployConfirm();
    getSharedHaptics().deploy();
    const { level, mode, isCustom } = pendingPreLevelSetup;
    setPendingPreLevelSetup(null);
    setConfirmingQuickRestart(false);
    setSpeedDialOpen(false);
    setActiveOverlay('none');
    setUpgradeSheetOpen(false);
    setNextWaveExpanded(false);
    setIntelQueue([]);
    setOutcome(null);
    if (isCustom) {
      setActiveCustomLevel(level);
      engineRef.current?.startCustomLevel(level, mode);
    } else {
      setActiveCustomLevel(null);
      engineRef.current?.startLevel(level.id, mode);
    }
  }, [pendingPreLevelSetup, adminLoadoutOverride, showToast]);

  const handleRestartLevel = useCallback(() => {
    const now = performance.now();
    if (now - lastAudioNavMsRef.current < 250) return;
    lastAudioNavMsRef.current = now;
    setConfirmingQuickRestart(false);
    setActiveOverlay('none');
    setUpgradeSheetOpen(false);
    setSpeedDialOpen(false);
    setNextWaveExpanded(false);
    resetBootcampSubTours();
    setIntelQueue([]);
    setOutcome(null);
    engineRef.current?.restartCurrentLevel();
  }, [resetBootcampSubTours]);

  const handleUpdateLoadout = useCallback((nextLoadout: (string | null)[]) => {
    if (adminModeRef.current) {
      setAdminLoadoutOverride([...nextLoadout]);
      return;
    }
    const nextReal = updateEquippedLoadoutInSave(saveRef.current, nextLoadout);
    saveRef.current = nextReal;
    setSave(nextReal);
    persistSaveData(nextReal);
    engineRef.current?.updateSave(nextReal);
  }, []);

  const handleSaveLoadoutPreset = useCallback(
    (presetIndex: number) => {
      if (adminModeRef.current) {
        const adminDraft = getEffectiveSave(
          saveRef.current,
          true,
          adminSandbox
        );
        const withLoadout: SaveData = {
          ...adminDraft,
          unlockedLoadoutSlots: MAX_LOADOUT_SLOTS,
          equippedLoadout:
            adminLoadoutOverride ?? getEquippedLoadout(adminDraft),
          loadoutPresets:
            adminPresetsOverride ?? getLoadoutPresets(adminDraft),
        };
        const updated = saveLoadoutPresetInSave(withLoadout, presetIndex);
        setAdminPresetsOverride(getLoadoutPresets(updated));
        showToast(`Preset ${presetIndex + 1} saved (Admin Sandbox).`, 'success');
        return;
      }
      const nextReal = saveLoadoutPresetInSave(saveRef.current, presetIndex);
      saveRef.current = nextReal;
      setSave(nextReal);
      persistSaveData(nextReal);
      showToast(`Preset ${presetIndex + 1} saved!`, 'success');
    },
    [adminSandbox, adminLoadoutOverride, adminPresetsOverride, showToast]
  );

  const handleApplyLoadoutPreset = useCallback(
    (presetIndex: number) => {
      if (adminModeRef.current) {
        const adminDraft = getEffectiveSave(
          saveRef.current,
          true,
          adminSandbox
        );
        const withPresets: SaveData = {
          ...adminDraft,
          unlockedLoadoutSlots: MAX_LOADOUT_SLOTS,
          equippedLoadout:
            adminLoadoutOverride ?? getEquippedLoadout(adminDraft),
          loadoutPresets:
            adminPresetsOverride ?? getLoadoutPresets(adminDraft),
        };
        const applied = applyLoadoutPresetInSave(withPresets, presetIndex);
        setAdminLoadoutOverride(getEquippedLoadout(applied));
        showToast(`Preset ${presetIndex + 1} equipped!`, 'success');
        return;
      }
      const nextReal = applyLoadoutPresetInSave(saveRef.current, presetIndex);
      if (nextReal === saveRef.current) return;
      saveRef.current = nextReal;
      setSave(nextReal);
      persistSaveData(nextReal);
      engineRef.current?.updateSave(nextReal);
      showToast(`Preset ${presetIndex + 1} equipped!`, 'success');
    },
    [adminSandbox, adminLoadoutOverride, adminPresetsOverride, showToast]
  );

  const handleUnlockLoadoutSlot = useCallback(
    (slotIndex: number) => {
      if (adminModeRef.current) return;
      const nextReal = unlockLoadoutSlotInSave(saveRef.current, slotIndex);
      if (nextReal === saveRef.current) {
        getSharedAudio().playError();
        showToast('Not enough Stars to unlock this loadout slot.', 'error');
        return;
      }
      saveRef.current = nextReal;
      setSave(nextReal);
      persistSaveData(nextReal);
      engineRef.current?.updateSave(nextReal);
      showToast(`Loadout Slot ${slotIndex + 1} unlocked!`, 'success');
    },
    [showToast]
  );

  const handleDismissFirstDefeatGuide = useCallback(() => {
    setFirstDefeatGuideActive(false);
    if (!saveRef.current.firstDefeatArmouryGuideSeen || !saveRef.current.hasSeenArmouryTour) {
      const nextReal = markFirstDefeatArmouryGuideSeenInSave(saveRef.current);
      saveRef.current = nextReal;
      setSave(nextReal);
      persistSaveData(nextReal);
    }
  }, []);

  const handleSkipArmouryTour = useCallback(() => {
    setArmouryTourStep(null);
    if (!saveRef.current.hasSeenArmouryTour || !saveRef.current.firstDefeatArmouryGuideSeen) {
      const nextReal = markArmouryTourSeenInSave(saveRef.current);
      saveRef.current = nextReal;
      setSave(nextReal);
      persistSaveData(nextReal);
    }
  }, []);

  const handleAdvanceArmouryTour = useCallback(() => {
    setArmouryTourStep((current) => {
      if (current === 'nudge') {
        setActiveMenuTab('armory');
        return 'upgrades';
      }
      if (current === 'upgrades') {
        return 'unlocks';
      }
      if (current === 'unlocks') {
        return 'synergies';
      }
      if (current === 'synergies') {
        if (!saveRef.current.hasSeenArmouryTour || !saveRef.current.firstDefeatArmouryGuideSeen) {
          const nextReal = markArmouryTourSeenInSave(saveRef.current);
          saveRef.current = nextReal;
          setSave(nextReal);
          persistSaveData(nextReal);
        }
        return null;
      }
      return null;
    });
  }, []);

  const handleReplayArmouryTour = useCallback(() => {
    const nextReal = resetArmouryTourInSave(saveRef.current);
    saveRef.current = nextReal;
    setSave(nextReal);
    persistSaveData(nextReal);
    setActiveOverlay('none');
    setActiveMenuTab('play');
    setArmouryTourStep('nudge');
  }, []);

  const handleImportSave = useCallback(
    (importedSave: SaveData) => {
      saveRef.current = importedSave;
      setSave(importedSave);
      persistSaveData(importedSave);
      engineRef.current?.updateSave(importedSave);
      showToast('Save imported successfully!', 'success');
    },
    [showToast]
  );

  const handleOpenSkillTreeFromOutcome = useCallback(() => {
    const isFirstDefeat =
      outcome !== null &&
      !outcome.victory &&
      !outcome.retired &&
      outcome.levelId !== BOOTCAMP_LEVEL_DEF.id &&
      !saveRef.current.firstDefeatArmouryGuideSeen;
    if (isFirstDefeat) {
      setFirstDefeatGuideActive(true);
    }
    setArmoryModalContext(outcome?.victory ? 'victory' : 'defeat');
    setActiveOverlay('armory');
  }, [outcome]);

  const handleOpenBlackMarketFromOutcome = useCallback(() => {
    setArmoryModalContext(outcome?.victory ? 'victory' : 'defeat');
    setActiveOverlay('crates');
  }, [outcome]);

  const handleOpenArmouryFromPause = useCallback(() => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuModal(true);
    getSharedHaptics().uiTap();
    setArmoryModalContext('pause');
    setActiveOverlay('armory');
  }, []);

  const handleQuitToTitle = useCallback(() => {
    const hasBankedBiomass =
      saveRef.current.biomassBank > 0 || (outcome?.biomassEarned ?? 0) > 0;
    const shouldStartArmouryTourNudge =
      outcome !== null &&
      !outcome.victory &&
      !outcome.retired &&
      outcome.levelId !== BOOTCAMP_LEVEL_DEF.id &&
      !saveRef.current.hasSeenArmouryTour &&
      hasBankedBiomass;
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuModal(false);
    getSharedHaptics().uiTap();
    setOutcome(null);
    setIntelQueue([]);
    setUpgradeSheetOpen(false);
    setNextWaveExpanded(false);
    setActiveCustomLevel(null);
    resetBootcampSubTours();
    engineRef.current?.startAttractMode();
    setActiveOverlay('none');
    if (shouldStartArmouryTourNudge) {
      setActiveMenuTab('play');
      setArmouryTourStep('nudge');
    }
  }, [outcome, resetBootcampSubTours]);

  const handleOpenUpgradeSheet = useCallback(() => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuModal(true);
    getSharedHaptics().uiTap();
    wasPausedBeforeSheetRef.current = hud.screen === 'paused';
    engineRef.current?.setPaused(true);
    setUpgradeSheetOpen(true);
  }, [hud.screen]);

  const handleCloseUpgradeSheet = useCallback(() => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuModal(false);
    getSharedHaptics().uiTap();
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

  const handleMarkNotificationSeen = useCallback(
    (
      bucketId: MenuNotificationBucketId,
      itemIds: string | readonly string[]
    ) => {
      const nextReal = markMenuNotificationSeenInSave(
        saveRef.current,
        bucketId,
        itemIds
      );
      if (nextReal !== saveRef.current) {
        saveRef.current = nextReal;
        setSave(nextReal);
        persistSaveData(nextReal);
        if (!adminModeRef.current) {
          engineRef.current?.updateSave(nextReal);
        }
      }
    },
    []
  );

  const handleReadAllNotifications = useCallback(
    (bucketId: MenuNotificationBucketId) => {
      const audio = getSharedAudio();
      audio.unlockFromGesture();
      audio.playMenuToggle(true);
      getSharedHaptics().uiTap();
      const nextReal = markAllBucketNotificationsSeenInSave(
        saveRef.current,
        bucketId,
        CURRENT_VERSION
      );
      if (nextReal !== saveRef.current) {
        saveRef.current = nextReal;
        setSave(nextReal);
        persistSaveData(nextReal);
        if (!adminModeRef.current) {
          engineRef.current?.updateSave(nextReal);
        }
      }
    },
    []
  );

  const handleOpenFieldManualInMatch = useCallback(() => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuModal(true);
    getSharedHaptics().uiTap();
    engineRef.current?.setPaused(true);
    setActiveOverlay('manual');
  }, []);

  const handleOpenChangelogInMatch = useCallback(() => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuModal(true);
    getSharedHaptics().uiTap();
    handleMarkNotificationSeen('changelog', `version:${CURRENT_VERSION}`);
    engineRef.current?.setPaused(true);
    setActiveOverlay('changelog');
  }, [handleMarkNotificationSeen]);

  const handleOpenMenu = useCallback(() => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuModal(true);
    getSharedHaptics().uiTap();
    engineRef.current?.setPaused(true);
    setActiveOverlay('menu');
  }, []);

  const handleOpenSettingsInMatch = useCallback(() => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuModal(true);
    getSharedHaptics().uiTap();
    engineRef.current?.setPaused(true);
    setActiveOverlay('settings');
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
          const audio = getSharedAudio();
          audio.unlockFromGesture();
          audio.playMenuPurchase();
          getSharedHaptics().uiTap();
          setAdminSandbox(nextSandbox);
          showToast('Tower unlocked in Admin sandbox (real save untouched).', 'success');
        }
        return;
      }
      const next = unlockTowerInSave(save, towerId);
      if (next !== save) {
        const audio = getSharedAudio();
        audio.unlockFromGesture();
        audio.playMenuPurchase();
        getSharedHaptics().uiTap();
        commitSave(next);
        showToast('Tower unlocked in Armory!', 'success');
      }
    },
    [adminMode, adminSandbox, save, commitSave, showToast]
  );

  const handleUnlockTrapBranch = useCallback(
    (branchId: BarricadeBranchId) => {
      if (adminMode) return;
      const next = unlockTrapBranchInSave(save, branchId);
      if (next !== save) {
        const audio = getSharedAudio();
        audio.unlockFromGesture();
        audio.playMenuPurchase();
        getSharedHaptics().uiTap();
        commitSave(next);
        showToast('Trap branch unlocked in Armory!', 'success');
      }
    },
    [adminMode, save, commitSave, showToast]
  );

  const handleBuyTurretUpgrade = useCallback(
    (upgradeKey: string) => {
      if (adminMode) {
        const nextSandbox = buyTurretUpgradeInAdminSandbox(
          save,
          adminSandbox,
          upgradeKey
        );
        if (nextSandbox !== adminSandbox) {
          const audio = getSharedAudio();
          audio.unlockFromGesture();
          audio.playMenuPurchase();
          getSharedHaptics().uiTap();
          setAdminSandbox(nextSandbox);
        }
        return;
      }
      const next = buyTurretUpgradeInSave(save, upgradeKey);
      if (next !== save) {
        const audio = getSharedAudio();
        audio.unlockFromGesture();
        audio.playMenuPurchase();
        getSharedHaptics().uiTap();
        commitSave(next);
      }
    },
    [adminMode, adminSandbox, save, commitSave]
  );

  const handleDowngradeTurretUpgrade = useCallback(
    (upgradeKey: string) => {
      if (adminMode) {
        const nextSandbox = downgradeTurretUpgradeInAdminSandbox(
          save,
          adminSandbox,
          upgradeKey
        );
        if (nextSandbox !== adminSandbox) {
          const audio = getSharedAudio();
          audio.unlockFromGesture();
          audio.playMenuToggle(false);
          getSharedHaptics().uiTap();
          setAdminSandbox(nextSandbox);
        }
        return;
      }
      const next = downgradeTurretUpgradeInSave(save, upgradeKey);
      if (next !== save) {
        const audio = getSharedAudio();
        audio.unlockFromGesture();
        audio.playMenuToggle(false);
        getSharedHaptics().uiTap();
        commitSave(next);
      }
    },
    [adminMode, adminSandbox, save, commitSave]
  );

  const handleBuyUpgrade = useCallback(
    (nodeId: string) => {
      if (adminMode) {
        const nextSandbox = buyUpgradeInAdminSandbox(save, adminSandbox, nodeId);
        if (nextSandbox !== adminSandbox) {
          const audio = getSharedAudio();
          audio.unlockFromGesture();
          audio.playMenuPurchase();
          getSharedHaptics().uiTap();
          setAdminSandbox(nextSandbox);
        }
        return;
      }
      const next = buyUpgradeInSave(save, nodeId);
      if (next !== save) {
        const audio = getSharedAudio();
        audio.unlockFromGesture();
        audio.playMenuPurchase();
        getSharedHaptics().uiTap();
        commitSave(next);
      }
    },
    [adminMode, adminSandbox, save, commitSave]
  );

  const handleRespec = useCallback(() => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    if (adminMode) {
      audio.playMenuToggle(false);
      getSharedHaptics().uiTap();
      setAdminSandbox((prev) => respecAdminSandbox(prev));
      showToast(
        'Admin sandbox Biomass upgrades cleared (real save untouched).',
        'info'
      );
      return;
    }
    const next = respecUpgradesInSave(save);
    if (next !== save) {
      audio.playMenuToggle(false);
      getSharedHaptics().uiTap();
      commitSave(next);
      showToast('All spent Biomass refunded (100% free respec)', 'success');
    }
  }, [adminMode, save, commitSave, showToast]);

  const handleSetAdminForcedCrateTier = useCallback((tierId: SupplyCrateTierId | null) => {
    getSharedAudio().playSelect();
    getSharedHaptics().uiTap();
    setAdminSandbox((prev) => setAdminForcedCrateTier(prev, tierId));
  }, []);

  const handleSetAdminCustomCrateWeight = useCallback(
    (tierId: SupplyCrateTierId, weight: number) => {
      setAdminSandbox((prev) => setAdminCustomCrateWeight(prev, tierId, weight));
    },
    []
  );

  const handleResetAdminCrateTestConfig = useCallback(() => {
    getSharedAudio().playSelect();
    getSharedHaptics().uiTap();
    setAdminSandbox((prev) => resetAdminCrateTestConfig(prev));
  }, []);

  const handleOpenStandardCrate = useCallback(() => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    if (adminMode) {
      const tierId = rollAdminCrateTier(adminSandbox.crateTestConfig);
      const previewResult = rollSupplyCrate(effectiveSave, tierId);
      const curBio = getAvailableBiomass(save);
      setActiveCrateReveal({
        result: previewResult,
        biomassBeforeRoll: curBio,
        biomassAfterRoll: curBio + previewResult.totalBiomassAwarded,
        openedFromStash: false,
      });
      return;
    }
    const beforeBio = getAvailableBiomass(save);
    const outcome = openStandardSupplyCrateInSave(save);
    if (!outcome) {
      audio.playError();
      showToast(
        `Need ${SINGLE_SUPPLY_CRATE_COST.toLocaleString()} Biomass to open a Supply Crate.`,
        'error'
      );
      return;
    }
    commitSave(outcome.nextSave);
    setActiveCrateReveal({
      result: outcome.result,
      biomassBeforeRoll: beforeBio,
      biomassAfterRoll: getAvailableBiomass(outcome.nextSave),
      openedFromStash: false,
    });
  }, [adminMode, adminSandbox.crateTestConfig, effectiveSave, save, commitSave, showToast]);

  const handleOpenStashedCrate = useCallback(
    (tierId: SupplyCrateTierId) => {
      const audio = getSharedAudio();
      audio.unlockFromGesture();
      if (adminMode) {
        showToast('Stashed crates open from your real save (turn off Admin Mode).', 'info');
        return;
      }
      const beforeBio = getAvailableBiomass(save);
      const outcome = openStashedCrateInSave(save, tierId);
      if (!outcome) {
        audio.playError();
        showToast('No stashed crates of this tier left.', 'error');
        return;
      }
      commitSave(outcome.nextSave);
      setActiveCrateReveal({
        result: outcome.result,
        biomassBeforeRoll: beforeBio,
        biomassAfterRoll: getAvailableBiomass(outcome.nextSave),
        openedFromStash: true,
      });
    },
    [adminMode, save, commitSave, showToast]
  );

  const handleOpenAnotherCrate = useCallback(
    (tierId: SupplyCrateTierId) => {
      if (
        activeCrateReveal?.openedFromStash &&
        !adminMode &&
        (save.blackMarket?.crateStash?.[tierId] ?? 0) > 0
      ) {
        handleOpenStashedCrate(tierId);
        return;
      }
      handleOpenStandardCrate();
    },
    [
      activeCrateReveal?.openedFromStash,
      adminMode,
      save.blackMarket?.crateStash,
      handleOpenStashedCrate,
      handleOpenStandardCrate,
    ]
  );

  const handleSalvageDuplicateRelic = useCallback(
    (relicId: BlackMarketRelicId): number => {
      const audio = getSharedAudio();
      audio.unlockFromGesture();
      if (adminMode) {
        showToast('Relic salvaging modifies real save (turn off Admin Mode).', 'info');
        return 0;
      }
      const res = salvageDuplicateRelicInSave(save, relicId);
      if (!res) return 0;
      getSharedHaptics().uiTap();
      commitSave(res.nextSave);
      return res.biomassAwarded;
    },
    [adminMode, save, commitSave, showToast]
  );

  const handleToggleRelic = useCallback(
    (relicId: BlackMarketRelicId) => {
      const audio = getSharedAudio();
      audio.unlockFromGesture();
      if (adminMode) {
        showToast('Relic equipping modifies real save (turn off Admin Mode to equip).', 'info');
        return;
      }
      const next = toggleEquipRelicInSave(save, relicId);
      if (next !== save) {
        audio.playMenuToggle(true);
        getSharedHaptics().uiTap();
        commitSave(next);
      }
    },
    [adminMode, save, commitSave, showToast]
  );

  const handleSetOverwatchTarget = useCallback(
    (towerId: string | null) => {
      if (adminMode) return;
      const next = setOverwatchTargetInSave(save, towerId);
      if (next !== save) {
        getSharedAudio().playMenuToggle(true);
        commitSave(next);
      }
    },
    [adminMode, save, commitSave]
  );

  const handleEquipCrateCosmetic = useCallback(
    (cosmeticId: string | null) => {
      if (adminMode) return;
      const next = equipCrateCosmeticInSave(save, cosmeticId);
      if (next !== save) {
        getSharedAudio().playMenuToggle(true);
        commitSave(next);
      }
    },
    [adminMode, save, commitSave]
  );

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
        saveRef.current = cleanSave;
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

  // Advance Bootcamp Speed Dial walkthrough when player speeds up (>= 2x) and back down (1x / 0.5x)
  useEffect(() => {
    if (!hud.isTutorial || hud.wave < 1) return;
    if (bootcampSpeedTourStage === 0 && hud.speed >= 2) {
      setBootcampSpeedTourStage(1);
    } else if (
      bootcampSpeedTourStage === 1 &&
      hud.speed > 0 &&
      hud.speed <= 1 &&
      hud.screen === 'playing'
    ) {
      setBootcampSpeedTourStage(2);
      setSpeedDialOpen(false);
      if (hud.speed !== 1) {
        engineRef.current?.setSpeed(1);
      }
    }
  }, [hud.isTutorial, hud.wave, hud.speed, hud.screen, bootcampSpeedTourStage]);

  const activeIntelEnemy = intelQueue[0] ?? null;
  const showGameplayHud = hud.screen === 'playing' || hud.screen === 'paused';
  const isBootcampActive = Boolean(
    showGameplayHud && (hud.isTutorial || activeCustomLevel?.isTutorial)
  );
  const matchUnlockedTowers = useMemo(
    () => getMatchUnlockedTowers(effectiveSave.unlockedTowers, isBootcampActive),
    [effectiveSave.unlockedTowers, isBootcampActive]
  );

  const effectiveLoadoutSave = useMemo<SaveData>(() => {
    if (adminMode && (adminLoadoutOverride || adminPresetsOverride)) {
      return {
        ...effectiveSave,
        unlockedLoadoutSlots: MAX_LOADOUT_SLOTS,
        ...(adminLoadoutOverride ? { equippedLoadout: adminLoadoutOverride } : {}),
        ...(adminPresetsOverride ? { loadoutPresets: adminPresetsOverride } : {}),
      };
    }
    return effectiveSave;
  }, [adminMode, adminLoadoutOverride, adminPresetsOverride, effectiveSave]);

  const equippedLoadoutIds = useMemo(() => {
    const slots = adminMode
      ? MAX_LOADOUT_SLOTS
      : getUnlockedLoadoutSlots(effectiveLoadoutSave);
    return getEquippedTowerIds(getEquippedLoadout(effectiveLoadoutSave), slots);
  }, [adminMode, effectiveLoadoutSave]);

  const canCurrentLoadoutDeploy = useMemo(() => {
    const slots = adminMode
      ? MAX_LOADOUT_SLOTS
      : getUnlockedLoadoutSlots(effectiveLoadoutSave);
    return canDeployLoadout(
      getEquippedLoadout(effectiveLoadoutSave),
      slots,
      effectiveLoadoutSave.unlockedTowers
    );
  }, [adminMode, effectiveLoadoutSave]);

  const armoryContextMeta = useMemo(() => {
    if (armoryModalContext === 'victory' && outcome) {
      const isGenerated = Boolean(
        activeCustomLevel &&
          activeCustomLevel.id === outcome.levelId &&
          activeCustomLevel.isGenerated
      );
      const isTutorial = Boolean(
        activeCustomLevel &&
          activeCustomLevel.id === outcome.levelId &&
          activeCustomLevel.isTutorial
      );
      const curIdx =
        !isGenerated && !isTutorial
          ? LEVEL_DEFS.findIndex((l) => l.id === outcome.levelId)
          : -1;
      const nextLevel =
        curIdx >= 0 && curIdx + 1 < LEVEL_DEFS.length
          ? LEVEL_DEFS[curIdx + 1]
          : null;
      return {
        targetLevel:
          nextLevel ??
          activeCustomLevel ??
          LEVEL_BY_ID[outcome.levelId] ??
          LEVEL_DEFS[0],
        targetMode: nextLevel ? ('normal' as GameMode) : outcome.mode,
        nextCampaignLevelId: nextLevel?.id ?? null,
        isGenerated,
        primaryLabel: nextLevel
          ? 'DEPLOY NEXT SECTOR'
          : isGenerated
            ? 'NEW MAP'
            : 'RETRY SECTOR',
      };
    }
    if (armoryModalContext === 'defeat' && outcome) {
      return {
        targetLevel:
          activeCustomLevel ??
          LEVEL_BY_ID[outcome.levelId] ??
          LEVEL_DEFS[0],
        targetMode: outcome.mode,
        nextCampaignLevelId: null,
        isGenerated: Boolean(activeCustomLevel?.isGenerated),
        primaryLabel: 'RETRY SECTOR',
      };
    }
    if (armoryModalContext === 'pause') {
      return {
        targetLevel:
          activeCustomLevel ?? LEVEL_BY_ID[hud.levelId] ?? LEVEL_DEFS[0],
        targetMode: hud.mode,
        nextCampaignLevelId: null,
        isGenerated: Boolean(activeCustomLevel?.isGenerated),
        primaryLabel: 'APPLY & RESTART',
      };
    }
    return {
      targetLevel: LEVEL_BY_ID[selectedLevelId] ?? LEVEL_DEFS[0],
      targetMode: selectedMode,
      nextCampaignLevelId: null,
      isGenerated: false,
      primaryLabel: undefined,
    };
  }, [
    armoryModalContext,
    outcome,
    activeCustomLevel,
    hud.levelId,
    hud.mode,
    selectedLevelId,
    selectedMode,
  ]);

  const bootcampActiveModal: BootcampActiveModal =
    activeOverlay === 'manual'
      ? 'manual'
      : activeOverlay === 'menu'
        ? 'menu'
        : activeOverlay === 'settings'
          ? 'settings'
          : 'none';

  const activeBootcampStep = useMemo(() => {
    if (!showGameplayHud || !hud.isTutorial) return null;
    return resolveBootcampTutorialStep({
      wave: hud.wave,
      isPrepPhase: hud.isPrepPhase,
      waitingBetweenWaves: hud.waitingBetweenWaves,
      activeEnemies: hud.activeEnemies,
      wavesInProgress: hud.wavesInProgress,
      tourStage: bootcampTourStage,
      manualTourStage: bootcampManualTourStage,
      settingsTourStage: bootcampSettingsTourStage,
      speedTourStage: bootcampSpeedTourStage,
      speedDialOpen,
      activeModal: bootcampActiveModal,
      deviceMode: isPcSingleClick ? 'pc' : 'mobile',
      summary: hud.tutorialSummary,
      hasPendingPlacement: Boolean(pendingPlacement),
      pendingTowerId: pendingPlacement?.towerId ?? null,
      pendingPhase: pendingPlacement?.phase ?? null,
      hasInspectedTower: Boolean(inspectedTower),
      upgradeSheetOpen,
    });
  }, [
    showGameplayHud,
    hud.isTutorial,
    hud.wave,
    hud.isPrepPhase,
    hud.waitingBetweenWaves,
    hud.activeEnemies,
    hud.wavesInProgress,
    hud.tutorialSummary,
    bootcampTourStage,
    bootcampManualTourStage,
    bootcampSettingsTourStage,
    bootcampSpeedTourStage,
    speedDialOpen,
    bootcampActiveModal,
    isPcSingleClick,
    pendingPlacement,
    inspectedTower,
    upgradeSheetOpen,
  ]);

  // Auto-close mobile upgrade sheet AND PC docked side panel once Round 2 Damage upgrade completes so Call Wave & the map stay clear
  useEffect(() => {
    if (
      hud.isTutorial &&
      hud.wave === 1 &&
      hud.waitingBetweenWaves &&
      hud.activeEnemies === 0 &&
      hud.wavesInProgress === 0 &&
      hud.tutorialSummary?.hasUpgradedTurret &&
      (upgradeSheetOpen || Boolean(inspectedTower))
    ) {
      engineRef.current?.setUpgradePreviewTrack(null);
      setUpgradeSheetOpen(false);
      engineRef.current?.clearInspection();
      engineRef.current?.setPaused(false);
    }
  }, [
    hud.isTutorial,
    hud.wave,
    hud.waitingBetweenWaves,
    hud.activeEnemies,
    hud.wavesInProgress,
    hud.tutorialSummary?.hasUpgradedTurret,
    upgradeSheetOpen,
    inspectedTower,
  ]);

  useEffect(() => {
    engineRef.current?.setTutorialHighlightState(
      activeBootcampStep?.highlightPadId ?? null,
      activeBootcampStep?.highlightTurretMode ?? 'none',
      Boolean(activeBootcampStep?.showCloneArrow),
      activeBootcampStep?.id ?? null
    );
  }, [
    activeBootcampStep?.id,
    activeBootcampStep?.highlightPadId,
    activeBootcampStep?.highlightTurretMode,
    activeBootcampStep?.showCloneArrow,
  ]);

  const getBootcampCanvasSpotlightRect = useCallback(
    (spec: BootcampCanvasSpotlight) =>
      engineRef.current?.getTutorialSpotlightScreenRect(spec) ?? null,
    []
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        if (activeBootcampStep && activeBootcampStep.id !== 'r3_clone_turret') {
          return;
        }
        if (
          !shouldIgnoreGameplayHotkey({
            screen: hud.screen,
            activeOverlay,
            upgradeSheetOpen,
            hasActiveIntelAlert: Boolean(activeIntelEnemy),
            isBarricadeSetupPhase: Boolean(hud.isBarricadeSetupPhase),
            isResetDraining: Boolean(resetDrain),
            ...inspectKeyboardEventTarget(e.target),
          })
        ) {
          engineRef.current?.setShiftMultiPlaceActive(true);
        }
        return;
      }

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

      // Strict Bootcamp Tutorial Rails: only permit the exact hotkey matching the active step
      if (activeBootcampStep) {
        const stepId = activeBootcampStep.id;
        if (stepId === 'r1_open_manual' && matchesKeybind(e, pcKeybinds.manual)) {
          e.preventDefault();
          handleOpenFieldManualInMatch();
          return;
        }
        if (stepId === 'r1_close_manual' && (e.key === 'Escape' || matchesKeybind(e, pcKeybinds.cancel))) {
          e.preventDefault();
          getSharedAudio().playMenuModal(false);
          getSharedHaptics().uiTap();
          setActiveOverlay('none');
          setBootcampTourStage((prev) => Math.max(prev, 1));
          engineRef.current?.setPaused(false);
          return;
        }
        if (stepId === 'r1_open_menu' && (e.key === 'Escape' || matchesKeybind(e, pcKeybinds.cancel))) {
          e.preventDefault();
          handleOpenMenu();
          return;
        }
        if (stepId === 'r1_close_settings' && (e.key === 'Escape' || matchesKeybind(e, pcKeybinds.cancel))) {
          e.preventDefault();
          setActiveOverlay('none');
          setBootcampTourStage((prev) => Math.max(prev, 2));
          engineRef.current?.setPaused(false);
          return;
        }
        if (stepId === 'r1_select_vulcan') {
          const slotIdx = PC_KEYBIND_SLOT_IDS.findIndex((id) =>
            matchesKeybind(e, pcKeybinds[id], { allowShiftCombo: true })
          );
          const vulcanIdx = TOWER_DEFS.findIndex((t) => t.id === 'vulcan');
          if (slotIdx === vulcanIdx && slotIdx >= 0) {
            e.preventDefault();
            engineRef.current?.startPendingPlacement('vulcan');
          }
          return;
        }
        if (
          (stepId === 'r1_open_speed_dial' || stepId === 'r1_speed_up') &&
          matchesKeybind(e, pcKeybinds.speed_up)
        ) {
          e.preventDefault();
          engineRef.current?.cycleSpeed();
          return;
        }
        if (stepId === 'r1_speed_down') {
          if (matchesKeybind(e, pcKeybinds.speed_down)) {
            e.preventDefault();
            engineRef.current?.setSpeed(1);
          } else if (matchesKeybind(e, pcKeybinds.speed_half)) {
            e.preventDefault();
            engineRef.current?.setSpeed(0.5);
          }
          return;
        }
        if (stepId === 'r4_select_cryo') {
          const slotIdx = PC_KEYBIND_SLOT_IDS.findIndex((id) =>
            matchesKeybind(e, pcKeybinds[id], { allowShiftCombo: true })
          );
          const cryoIdx = LOADOUT_TOWER_DEFS.findIndex((t) => t.id === 'cryo');
          if (slotIdx === cryoIdx && slotIdx >= 0) {
            e.preventDefault();
            engineRef.current?.startPendingPlacement('cryo');
          }
          return;
        }
        if (
          (stepId === 'r1_confirm_vulcan' || stepId === 'r4_confirm_cryo') &&
          e.key === 'Enter'
        ) {
          e.preventDefault();
          engineRef.current?.confirmPendingPlacement();
          return;
        }
        if (
          (stepId === 'r1_start_wave' ||
            stepId === 'r2_start_wave' ||
            stepId === 'r3_start_wave' ||
            stepId === 'r4_start_wave' ||
            stepId === 'r5_start_final') &&
          matchesKeybind(e, pcKeybinds.call_wave)
        ) {
          e.preventDefault();
          engineRef.current?.callNextWaveEarly();
          return;
        }
        return;
      }

      if (confirmingQuickRestart) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setConfirmingQuickRestart(false);
        }
        return;
      }

      if (pendingPreLevelSetup) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setPendingPreLevelSetup(null);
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

      if (upgradeSheetOpen) {
        if (e.key === 'Escape' || matchesKeybind(e, pcKeybinds.cancel)) {
          e.preventDefault();
          handleCloseUpgradeSheet();
        }
        return;
      }

      const targetMeta = inspectKeyboardEventTarget(e.target);

      if (hud.screen === 'title') {
        if (
          !targetMeta.isTargetContentEditable &&
          targetMeta.targetTagName !== 'INPUT' &&
          targetMeta.targetTagName !== 'TEXTAREA' &&
          targetMeta.targetTagName !== 'SELECT' &&
          !targetMeta.isInsideModalDialog &&
          activeMenuTab === 'play' &&
          (e.key === 'Enter' || e.key === ' ')
        ) {
          e.preventDefault();
          handleStart();
        }
        return;
      }

      if (hud.screen === 'playing' || hud.screen === 'paused') {
        if (matchesKeybind(e, pcKeybinds.cancel) || e.key === 'Escape') {
          e.preventDefault();
          const cancelled = engineRef.current?.cancelOrDeselectActiveAction() ?? false;
          if (!cancelled) {
            handleOpenMenu();
          }
          return;
        }

        // PC-only Undo shortcut (default Ctrl+Z / Cmd+Z) reverts last reversible action with 100% refund
        const isUndoMatch =
          matchesKeybind(e, pcKeybinds.undo) &&
          !shouldIgnoreGameplayHotkey({
            screen: hud.screen,
            activeOverlay,
            upgradeSheetOpen,
            hasActiveIntelAlert: Boolean(activeIntelEnemy),
            isBarricadeSetupPhase: Boolean(hud.isBarricadeSetupPhase),
            isResetDraining: Boolean(resetDrain),
            ...targetMeta,
          });
        if (isPcSingleClick && isUndoMatch) {
          e.preventDefault();
          engineRef.current?.undoLastAction();
          return;
        }

        // Free Re-Aim hotkey (T by default) works on inspected Mortar or Spotlight Beacon
        // whether the radial wheel, docked desktop panel, or mobile sheet is open.
        if (
          inspectedTower &&
          matchesKeybind(e, pcKeybinds.reaim_tower) &&
          !shouldIgnoreGameplayHotkey({
            screen: hud.screen,
            activeOverlay,
            upgradeSheetOpen: false,
            hasActiveIntelAlert: Boolean(activeIntelEnemy),
            isBarricadeSetupPhase: Boolean(hud.isBarricadeSetupPhase),
            isResetDraining: Boolean(resetDrain),
            ctrlKey: e.ctrlKey,
            metaKey: e.metaKey,
            altKey: e.altKey,
            ...targetMeta,
            isInsideModalDialog: false,
          })
        ) {
          const isMortarTower =
            TOWER_BY_ID[inspectedTower.towerId]?.archetype === 'mortar';
          const isSpotlightTower =
            inspectedTower.isBarricade &&
            inspectedTower.barricadeBranch === 'spotlight';
          if (isMortarTower && !inspectedTower.retargetingMortar) {
            e.preventDefault();
            if (upgradeSheetOpen) setUpgradeSheetOpen(false);
            engineRef.current?.beginMortarRetarget();
            return;
          }
          if (isSpotlightTower && !inspectedTower.reaimingSpotlight) {
            e.preventDefault();
            if (upgradeSheetOpen) setUpgradeSheetOpen(false);
            engineRef.current?.beginSpotlightReaim();
            return;
          }
        }

        // Strict guardrail: ignore all gameplay hotkeys whenever any text input, seed field, slider, dialog, or setup bar is active
        if (
          shouldIgnoreGameplayHotkey({
            screen: hud.screen,
            activeOverlay,
            upgradeSheetOpen,
            hasActiveIntelAlert: Boolean(activeIntelEnemy),
            isBarricadeSetupPhase: Boolean(hud.isBarricadeSetupPhase),
            isResetDraining: Boolean(resetDrain),
            ctrlKey: e.ctrlKey,
            metaKey: e.metaKey,
            altKey: e.altKey,
            ...targetMeta,
          })
        ) {
          return;
        }

        // 1–8 (or rebound) Loadout Slot Hotkeys -> Quick-Select corresponding equipped slot
        const slotIdx = PC_KEYBIND_SLOT_IDS.findIndex((id) =>
          matchesKeybind(e, pcKeybinds[id], { allowShiftCombo: true })
        );
        const slotList = isBootcampActive
          ? LOADOUT_TOWER_DEFS.map((t) => t.id)
          : equippedLoadoutIds;
        if (slotIdx >= 0 && slotIdx < slotList.length) {
          e.preventDefault();
          const slotTowerId = slotList[slotIdx];
          const slotTower = TOWER_DEFS.find((t) => t.id === slotTowerId);
          if (!slotTower) return;
          if (!matchUnlockedTowers.includes(slotTower.id)) {
            getSharedAudio().playError();
            showToast(
              `Classified turret — unlock in Armory for ${slotTower.starUnlockCost}★`,
              'info'
            );
          } else {
            if (e.shiftKey) {
              engineRef.current?.setShiftMultiPlaceActive(true);
            }
            engineRef.current?.startPendingPlacement(slotTower.id);
          }
          return;
        }

        if (
          e.key === 'Enter' &&
          (pendingPlacement?.phase === 'locked' ||
            pendingPlacement?.phase === 'aiming')
        ) {
          e.preventDefault();
          engineRef.current?.confirmPendingPlacement();
        } else if (e.key === 'Enter' && inspectedTower?.retargetingMortar) {
          e.preventDefault();
          engineRef.current?.confirmMortarRetarget();
        } else if (e.key === 'Enter' && inspectedTower?.reaimingSpotlight) {
          e.preventDefault();
          engineRef.current?.confirmSpotlightReaim();
        } else if (matchesKeybind(e, pcKeybinds.pause)) {
          e.preventDefault();
          engineRef.current?.togglePause();
        } else if (matchesKeybind(e, pcKeybinds.manual)) {
          handleOpenFieldManualInMatch();
        } else if (matchesKeybind(e, pcKeybinds.mute)) {
          engineRef.current?.toggleMute();
        } else if (matchesKeybind(e, pcKeybinds.speed_half)) {
          engineRef.current?.setSpeed(0.5);
        } else if (matchesKeybind(e, pcKeybinds.speed_down)) {
          engineRef.current?.setSpeed(1);
        } else if (matchesKeybind(e, pcKeybinds.speed_up)) {
          engineRef.current?.cycleSpeed();
        } else if (matchesKeybind(e, pcKeybinds.call_wave)) {
          engineRef.current?.callNextWaveEarly();
        } else if (matchesKeybind(e, pcKeybinds.reset_view)) {
          engineRef.current?.resetCameraView();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        engineRef.current?.setShiftMultiPlaceActive(false);
      }
    };

    const onWindowBlur = () => {
      engineRef.current?.resetTransientPointerAndDragState();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [
    hud.screen,
    hud.isBarricadeSetupPhase,
    activeMenuTab,
    activeOverlay,
    confirmingQuickRestart,
    activeIntelEnemy,
    activeBootcampStep,
    pendingPlacement,
    inspectedTower,
    upgradeSheetOpen,
    isPcSingleClick,
    pcKeybinds,
    resetDrain,
    matchUnlockedTowers,
    showToast,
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

  const showPlacementBar =
    pendingPlacement?.phase === 'locked' || pendingPlacement?.phase === 'aiming';

  const nextWavePreview = useMemo(() => {
    const lvl =
      activeCustomLevel && activeCustomLevel.id === hud.levelId
        ? activeCustomLevel
        : LEVEL_BY_ID[hud.levelId] ?? LEVEL_DEFS[0];
    return buildNextWavePreview(lvl, hud.wave, hud.mode);
  }, [activeCustomLevel, hud.levelId, hud.wave, hud.mode]);

  const cosmeticsContextValue = useMemo(
    () => ({
      ...equippedCosmetics,
      activeTheme: gameSettings.theme,
      turretUpgradeRanks: effectiveSave.turretUpgradeRanks,
    }),
    [equippedCosmetics, gameSettings.theme, effectiveSave.turretUpgradeRanks]
  );

  const useCompactLandscapeHud =
    showGameplayHud && isCompactLandscape && !hud.isBarricadeSetupPhase;

  return (
    <CosmeticsProvider value={cosmeticsContextValue}>
      <main className="relative flex flex-col w-full h-full overflow-hidden bg-[var(--sf-canvas-bg)]">
      {/* Compact Top HUD Bar (hidden in compact landscape docked-rail mode) */}
      {showGameplayHud && !useCompactLandscapeHud && (
        <TopHudBar
          hud={hud}
          adminMode={adminMode}
          showUndo={isPcSingleClick}
          onUndo={() => engineRef.current?.undoLastAction()}
          onRequestRestart={() => {
            getSharedAudio().playMenuToggle(true);
            getSharedHaptics().uiTap();
            setConfirmingQuickRestart(true);
          }}
          onToggleOrientation={handleToggleOrientation}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onOpenFieldManual={handleOpenFieldManualInMatch}
          onOpenMenu={handleOpenMenu}
        />
      )}

      {/* Middle Playfield + Responsive Tower Tray / Compact Landscape Docked Rails */}
      <div
        className={`relative flex-1 min-h-0 w-full flex overflow-hidden ${
          useCompactLandscapeHud
            ? 'flex-row h-full'
            : 'flex-col [@media(min-aspect-ratio:115/100)]:flex-row'
        }`}
      >
        {useCompactLandscapeHud && (
          <CompactLandscapeLeftRail
            cash={hud.cash}
            unlockedTowers={matchUnlockedTowers}
            equippedLoadoutIds={isBootcampActive ? undefined : equippedLoadoutIds}
            activeTowerId={pendingPlacement?.towerId ?? null}
            multiPlaceActive={Boolean(hud.multiPlaceEnabled || pendingPlacement?.multiPlace)}
            cameraZoom={hud.cameraZoom}
            cameraPanned={hud.cameraPanned}
            getEffectiveCost={getEffectiveCost}
            onBeginDrag={(id, x, y) => engineRef.current?.beginTrayDrag(id, x, y)}
            onUpdateDrag={(x, y) => engineRef.current?.updateTrayDrag(x, y)}
            onEndDrag={(x, y, pt) => engineRef.current?.endTrayDrag(x, y, pt)}
            onCancelDrag={() => engineRef.current?.cancelOrDeselectActiveAction()}
            onQuickSelect={(id) => engineRef.current?.startPendingPlacement(id)}
            onLockedTap={(_name, stars) =>
              showToast(`Classified turret — unlock in Armoury for ${stars}★`, 'info')
            }
            onToggleMultiPlace={() => engineRef.current?.toggleMultiPlace()}
            onResetView={() => engineRef.current?.resetCameraView()}
          />
        )}

        <div
          ref={playfieldRef}
          onContextMenu={(e) => {
            if (!showGameplayHud) return;
            e.preventDefault();
            if (activeBootcampStep) {
              return;
            }
            if (upgradeSheetOpen) {
              handleCloseUpgradeSheet();
            } else {
              engineRef.current?.cancelOrDeselectActiveAction();
            }
          }}
          className="relative z-0 flex-1 min-h-[160px] min-w-0 overflow-hidden bg-transparent"
        >
          <canvas
            ref={canvasRef}
            data-testid="swarm-canvas"
            className={`relative z-0 block w-full h-full touch-none ${
              showGameplayHud ? '' : 'pointer-events-none'
            }`}
          />

          {/* Non-blocking Tactical Pause visual frame */}
          {hud.screen === 'paused' &&
            activeOverlay === 'none' &&
            !activeIntelEnemy &&
            !upgradeSheetOpen && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 ring-2 ring-inset ring-[var(--sf-warning-border)] bg-[var(--sf-warning-soft)]/35"
              />
            )}

          {/* Top-Left Playfield Stack: Collapsible Next Wave Preview + Tactical PAUSED badge */}
          {showGameplayHud && (
            <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 flex flex-col items-start gap-1.5">
              {hud.isPrepPhase && hud.isGeneratedMap && (
                <div
                  data-testid="generated-prematch-header"
                  className="pointer-events-auto flex items-center gap-2 flex-wrap px-2.5 py-1 rounded-md bg-[var(--sf-surface)]/95 border border-[var(--sf-accent-border)] text-[var(--sf-text)] text-[11px] font-mono-num font-bold tracking-wide shadow-md"
                >
                  <span>
                    {hud.levelName}
                    {hud.generatorArchetypeLabel ? ` · ${hud.generatorArchetypeLabel}` : ''}
                    {hud.mapSizeLabel ? ` · ${hud.mapSizeLabel}` : ''}
                    {hud.blockingPresetLabel ? ` · ${hud.blockingPresetLabel} Blocking` : ''}
                  </span>
                  {hud.generatorSeedCode && (
                    <button
                      type="button"
                      data-testid="prematch-copy-seed-btn"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        const code = hud.generatorSeedCode!;
                        if (navigator.clipboard?.writeText) {
                          navigator.clipboard.writeText(code).catch(() => {});
                        }
                        showToast(`Seed copied: ${code}`, 'success');
                      }}
                      className="px-1.5 py-0.5 rounded bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] text-[10px] font-mono-num font-bold"
                      title="Copy map seed code"
                    >
                      {hud.generatorSeedCode}
                    </button>
                  )}
                </div>
              )}

              {!hud.isBarricadeSetupPhase && !useCompactLandscapeHud && (
                <NextWavePreview
                  preview={nextWavePreview}
                  expanded={nextWaveExpanded}
                  onToggle={() => setNextWaveExpanded((prev) => !prev)}
                />
              )}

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
                    className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--sf-surface)]/95 hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-warning-border)] text-[var(--sf-warning-text)] text-[11px] font-mono-num font-bold tracking-wider uppercase shadow-lg transition-all"
                  >
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    <span>PAUSED</span>
                  </button>
                )}
            </div>
          )}

          {/* Live Boss Spawn Warning (~2s before Boss enters the field) */}
          {showGameplayHud && hud.bossWarning && (
            <div
              role="alert"
              data-testid="boss-spawn-warning"
              className="pointer-events-none absolute top-14 sm:top-16 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3.5 py-1.5 rounded-lg border bg-[var(--sf-surface)] border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] shadow-xl font-mono-num text-[11px] sm:text-xs font-extrabold uppercase tracking-widest animate-pulse whitespace-nowrap"
            >
              <span className="w-2 h-2 rounded-full bg-[var(--sf-danger-text)]" />
              <span>BOSS INCOMING · {hud.bossWarning.name}</span>
            </div>
          )}

          {/* Live Boss HP Bar (shifts below top-left Next Wave pill on narrow viewports) */}
          {showGameplayHud && hud.activeBoss && (
            <BossHpBar boss={hud.activeBoss} shiftedDown={true} />
          )}

          {/* Corner Reset View Button (hidden in compact landscape where zoom reset sits in left rail) */}
          {showGameplayHud && !useCompactLandscapeHud && (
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
              pcSingleClick={isPcSingleClick}
              onConfirm={() => engineRef.current?.confirmPendingPlacement()}
              onCancel={() => engineRef.current?.cancelPendingPlacement()}
              onToggleMultiPlace={() => engineRef.current?.toggleMultiPlace()}
            />
          )}

          {/* 3-Button Canvas-Anchored Radial Wheel & Unified Mortar Retarget Bar (Mobile / Compact; in compact landscape only shown while re-aiming Mortar/Spotlight) */}
          {showGameplayHud &&
            !isDesktop &&
            !pendingPlacement &&
            inspectedTower &&
            !upgradeSheetOpen &&
            (!useCompactLandscapeHud ||
              inspectedTower.retargetingMortar ||
              inspectedTower.reaimingSpotlight) && (
              <TowerRadialWheel
                inspected={inspectedTower}
                cash={hud.cash}
                containerWidth={playfieldSize.width}
                containerHeight={playfieldSize.height}
                reaimHotkeyLabel={
                  isPcSingleClick
                    ? formatKeybindLabel(pcKeybinds.reaim_tower)
                    : undefined
                }
                onOpenUpgrades={handleOpenUpgradeSheet}
                onCyclePriority={() => engineRef.current?.cycleInspectedPriority()}
                onBeginMortarRetarget={() => engineRef.current?.beginMortarRetarget()}
                onConfirmMortarRetarget={() =>
                  engineRef.current?.confirmMortarRetarget()
                }
                onCancelMortarRetarget={() =>
                  engineRef.current?.cancelMortarRetarget()
                }
                onBeginSpotlightReaim={() =>
                  engineRef.current?.beginSpotlightReaim()
                }
                onConfirmSpotlightReaim={() =>
                  engineRef.current?.confirmSpotlightReaim()
                }
                onCancelSpotlightReaim={() =>
                  engineRef.current?.cancelSpotlightReaim()
                }
                onSetSpotlightAutoTrack={() =>
                  engineRef.current?.setSpotlightAutoTrack()
                }
                onInspectTowerById={(id) =>
                  engineRef.current?.inspectTowerById(id)
                }
                onSell={() => engineRef.current?.sellInspectedTower()}
                onClose={() => engineRef.current?.clearInspection()}
              />
            )}
        </div>

        {/* Non-Pausing Docked Desktop Side Panel (PC >= 1024px) */}
        {showGameplayHud &&
          isDesktop &&
          !useCompactLandscapeHud &&
          inspectedTower &&
          !pendingPlacement &&
          !hud.isBarricadeSetupPhase && (
            <TowerUpgradeSheetModal
              docked
              pcSingleClick={isPcSingleClick}
              reaimHotkeyLabel={
                isPcSingleClick
                  ? formatKeybindLabel(pcKeybinds.reaim_tower)
                  : undefined
              }
              inspected={inspectedTower}
              cash={hud.cash}
              modifiers={playerModifiers}
              themeId={gameSettings.theme}
              unlockedTrapBranches={effectiveSave.unlockedTrapBranches}
              adminMode={adminMode}
              onPreviewTrackChange={handlePreviewTrackChange}
              onUpgradeTrack={handleUpgradeTowerTrack}
              onActivateBarricadeBlueprint={() => {
                engineRef.current?.activateInspectedBarricadeBlueprint();
              }}
              onSpecializeBarricade={(branch) => {
                engineRef.current?.specializeInspectedBarricade(branch);
              }}
              onUpgradeBarricade={() => {
                engineRef.current?.upgradeInspectedBarricade();
              }}
              onBuyBarricadeLure={() => {
                engineRef.current?.buyInspectedBarricadeLure();
              }}
              onCyclePriority={() => {
                engineRef.current?.cycleInspectedPriority();
              }}
              onBeginMortarRetarget={() => {
                engineRef.current?.beginMortarRetarget();
              }}
              onConfirmMortarRetarget={() => {
                engineRef.current?.confirmMortarRetarget();
              }}
              onCancelMortarRetarget={() => {
                engineRef.current?.cancelMortarRetarget();
              }}
              onBeginSpotlightReaim={() => {
                engineRef.current?.beginSpotlightReaim();
              }}
              onConfirmSpotlightReaim={() => {
                engineRef.current?.confirmSpotlightReaim();
              }}
              onCancelSpotlightReaim={() => {
                engineRef.current?.cancelSpotlightReaim();
              }}
              onSetSpotlightAutoTrack={() => {
                engineRef.current?.setSpotlightAutoTrack();
              }}
              onInspectTowerById={(id) => {
                engineRef.current?.inspectTowerById(id);
              }}
              onSell={() => {
                engineRef.current?.setUpgradePreviewTrack(null);
                engineRef.current?.sellInspectedTower();
              }}
              onClose={() => {
                engineRef.current?.setUpgradePreviewTrack(null);
                engineRef.current?.clearInspection();
              }}
            />
          )}

        {/* Scrollable Bloons-style Tower Tray (hidden in compact landscape docked-rail mode) */}
        {showGameplayHud && !hud.isBarricadeSetupPhase && !useCompactLandscapeHud && (
          <TowerTray
            cash={hud.cash}
            unlockedTowers={matchUnlockedTowers}
            equippedLoadoutIds={isBootcampActive ? undefined : equippedLoadoutIds}
            activeTowerId={pendingPlacement?.towerId ?? null}
            multiPlaceActive={Boolean(pendingPlacement?.multiPlace)}
            getEffectiveCost={getEffectiveCost}
            onBeginDrag={(id, x, y) => engineRef.current?.beginTrayDrag(id, x, y)}
            onUpdateDrag={(x, y) => engineRef.current?.updateTrayDrag(x, y)}
            onEndDrag={(x, y, pt) => engineRef.current?.endTrayDrag(x, y, pt)}
            onCancelDrag={() => engineRef.current?.cancelOrDeselectActiveAction()}
            onQuickSelect={(id) => engineRef.current?.startPendingPlacement(id)}
            onLockedTap={(_name, stars) =>
              showToast(`Classified turret — unlock in Armoury for ${stars}★`, 'info')
            }
          />
        )}

        {/* Compact Mobile Landscape Right Rail (zero top/bottom bars) */}
        {useCompactLandscapeHud && (
          <CompactLandscapeRightRail
            hud={hud}
            adminMode={adminMode}
            nextWavePreview={nextWavePreview}
            nextWaveExpanded={nextWaveExpanded}
            onToggleNextWave={() => setNextWaveExpanded((prev) => !prev)}
            onOpenSettings={handleOpenSettingsInMatch}
            onOpenFieldManual={handleOpenFieldManualInMatch}
            onToggleOrientation={handleToggleOrientation}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onOpenMenu={handleOpenMenu}
            onCallWave={() => {
              const now = performance.now();
              if (now - lastAudioNavMsRef.current < 200) return;
              lastAudioNavMsRef.current = now;
              engineRef.current?.callNextWaveEarly();
            }}
            onToggleAutoWave={() => {
              getSharedAudio().playMenuToggle(!hud.autoWave);
              getSharedHaptics().uiTap();
              engineRef.current?.toggleAutoWave();
            }}
            onSetSpeed={(spd) => {
              getSharedAudio().playMenuToggle(true);
              getSharedHaptics().uiTap();
              engineRef.current?.setSpeed(spd);
            }}
            onTogglePause={() => {
              getSharedAudio().playMenuModal(hud.screen !== 'paused');
              getSharedHaptics().uiTap();
              engineRef.current?.togglePause();
            }}
            inspectedTower={inspectedTower}
            onOpenUpgrades={handleOpenUpgradeSheet}
            onCyclePriority={() => engineRef.current?.cycleInspectedPriority()}
            onBeginMortarRetarget={() => engineRef.current?.beginMortarRetarget()}
            onBeginSpotlightReaim={() => engineRef.current?.beginSpotlightReaim()}
            onSellTower={() => engineRef.current?.sellInspectedTower()}
            onCloseInspection={() => engineRef.current?.clearInspection()}
          />
        )}
      </div>

      {/* Player-Chosen Barricade Setup Bar (Generated Maps, before Wave 1) */}
      {showGameplayHud && hud.isBarricadeSetupPhase && (
        <BarricadeSetupBar
          placed={hud.barricadeSetupPlaced ?? 0}
          allowance={hud.barricadeSetupAllowance ?? 0}
          onReset={() => engineRef.current?.resetBarricadeSetup()}
          onConfirm={() => engineRef.current?.confirmBarricadeSetup()}
        />
      )}

      {/* Compact Bottom HUD Bar (hidden in compact landscape docked-rail mode) */}
      {showGameplayHud && !hud.isBarricadeSetupPhase && !useCompactLandscapeHud && (
        <BottomHudBar
          hud={hud}
          speedDialOpen={speedDialOpen}
          onSpeedDialOpenChange={setSpeedDialOpen}
          pcKeybinds={pcKeybinds}
          onSetSpeed={(spd) => {
            getSharedAudio().playMenuToggle(true);
            getSharedHaptics().uiTap();
            engineRef.current?.setSpeed(spd);
          }}
          onToggleEmergencyPause={() => {
            getSharedAudio().playMenuModal(hud.screen !== 'paused');
            getSharedHaptics().uiTap();
            engineRef.current?.togglePause();
          }}
          onToggleAutoWave={() => {
            getSharedAudio().playMenuToggle(!hud.autoWave);
            getSharedHaptics().uiTap();
            engineRef.current?.toggleAutoWave();
          }}
          onCallWave={() => {
            const now = performance.now();
            if (now - lastAudioNavMsRef.current < 200) return;
            lastAudioNavMsRef.current = now;
            engineRef.current?.callNextWaveEarly();
          }}
        />
      )}

      {/* Mobile-First Tabbed Main Menu (Zero background sim / Menu UI audio active once in menu) */}
      {bootPhase === 'menu' && hud.screen === 'title' && (
        <TitleScreen
          save={effectiveLoadoutSave}
          notificationSave={save}
          activeTheme={gameSettings.theme}
          unlockedThemes={effectiveUnlockedThemes}
          adminMode={adminMode}
          isPcHoverClear={isPcSingleClick}
          pcKeybinds={pcKeybinds}
          activeTab={activeMenuTab}
          selectedLevelId={selectedLevelId}
          selectedMode={selectedMode}
          resetDrain={resetDrain}
          onChangeTab={(nextTab) => {
            if (nextTab === 'armory' && activeMenuTab !== 'armory') {
              setArmoryLiveSubTab('loadout');
            }
            setActiveMenuTab(nextTab);
            if (armouryTourStep === 'nudge' && nextTab === 'armory') {
              setArmouryTourStep('upgrades');
            }
          }}
          onArmorySubTabChange={setArmoryLiveSubTab}
          armouryTourStep={activeOverlay === 'none' ? armouryTourStep : null}
          onAdvanceArmouryTour={handleAdvanceArmouryTour}
          onSkipArmouryTour={handleSkipArmouryTour}
          onSelectLevel={setSelectedLevelId}
          onSelectMode={setSelectedMode}
          onStart={handleStart}
          onStartBootcamp={handleStartBootcamp}
          onSkipBootcamp={handleSkipBootcamp}
          onUpdateLoadout={handleUpdateLoadout}
          onUnlockLoadoutSlot={handleUnlockLoadoutSlot}
          onSaveLoadoutPreset={handleSaveLoadoutPreset}
          onApplyLoadoutPreset={handleApplyLoadoutPreset}
          onUnlockTower={handleUnlockTower}
          onUnlockTrapBranch={handleUnlockTrapBranch}
          onBuyTurretUpgrade={handleBuyTurretUpgrade}
          onDowngradeTurretUpgrade={handleDowngradeTurretUpgrade}
          onSelectTheme={(theme: ThemeId) => handleUpdateSettings({ theme })}
          onUpdateCosmetics={handleUpdateCosmetics}
          onUpdateAccount={handleUpdateAccount}
          onMarkNotificationSeen={handleMarkNotificationSeen}
          onReadAllNotifications={handleReadAllNotifications}
          onNotify={showToast}
          onBuyUpgrade={handleBuyUpgrade}
          onRespec={handleRespec}
          onOpenStandardCrate={handleOpenStandardCrate}
          onOpenStashedCrate={handleOpenStashedCrate}
          onToggleRelic={handleToggleRelic}
          onSalvageDuplicateRelic={handleSalvageDuplicateRelic}
          onSetOverwatchTarget={handleSetOverwatchTarget}
          onEquipCrateCosmetic={handleEquipCrateCosmetic}
          adminCrateTestConfig={adminSandbox.crateTestConfig}
          onSetAdminForcedCrateTier={handleSetAdminForcedCrateTier}
          onSetAdminCustomCrateWeight={handleSetAdminCustomCrateWeight}
          onResetAdminCrateTestConfig={handleResetAdminCrateTestConfig}
          onOpenLeaderboards={() => {
            const audio = getSharedAudio();
            audio.unlockFromGesture();
            audio.playMenuModal(true);
            getSharedHaptics().uiTap();
            setActiveOverlay('scores');
          }}
          onOpenSettings={() => {
            const audio = getSharedAudio();
            audio.unlockFromGesture();
            audio.playMenuModal(true);
            getSharedHaptics().uiTap();
            setActiveOverlay('settings');
          }}
          onOpenChangelog={() => {
            const audio = getSharedAudio();
            audio.unlockFromGesture();
            audio.playMenuModal(true);
            getSharedHaptics().uiTap();
            handleMarkNotificationSeen('changelog', `version:${CURRENT_VERSION}`);
            setActiveOverlay('changelog');
          }}
          onOpenMapGenerator={() => setActiveOverlay('map_generator')}
        />
      )}

      {/* Explicit Sector Menu Modal (auto-pauses on open) */}
      {showGameplayHud && activeOverlay === 'menu' && (
        <PauseModal
          hud={hud}
          onResume={() => {
            getSharedAudio().playMenuModal(false);
            getSharedHaptics().uiTap();
            setActiveOverlay('none');
            engineRef.current?.setPaused(false);
          }}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onOpenArmoury={handleOpenArmouryFromPause}
          onOpenSettings={() => {
            getSharedAudio().playMenuModal(true);
            getSharedHaptics().uiTap();
            setActiveOverlay('settings');
          }}
          onOpenFieldManual={() => {
            getSharedAudio().playMenuModal(true);
            getSharedHaptics().uiTap();
            setActiveOverlay('manual');
          }}
          onOpenChangelog={handleOpenChangelogInMatch}
          onRetireEndless={() => {
            setActiveOverlay('none');
            engineRef.current?.retireEndlessRun();
          }}
          onSkipTutorial={handleSkipBootcamp}
          onRestart={handleRestartLevel}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {/* 2-Stage Quick Restart Confirmation Modal */}
      {showGameplayHud && confirmingQuickRestart && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Restart level confirmation"
          data-testid="quick-restart-confirm-modal"
          onClick={() => setConfirmingQuickRestart(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--sf-backdrop)]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] flex items-center justify-center text-[var(--sf-danger-text)] shrink-0">
                <RotateCcw className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-extrabold text-[var(--sf-text)] leading-tight">
                  Restart level? Are you sure?
                </h2>
                <p className="text-xs text-[var(--sf-text-secondary)] mt-1 leading-snug">
                  This resets the current wave, cash, placed turrets, blueprints, speed, and undo history.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                data-testid="quick-restart-cancel-btn"
                onClick={() => {
                  getSharedAudio().playMenuToggle(false);
                  getSharedHaptics().uiTap();
                  setConfirmingQuickRestart(false);
                }}
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] font-display text-sm font-bold uppercase tracking-wide transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="quick-restart-confirm-btn"
                onClick={() => {
                  getSharedAudio().playDeployConfirm();
                  getSharedHaptics().place();
                  handleRestartLevel();
                }}
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-[var(--sf-danger-soft)] hover:bg-[var(--sf-danger-border)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] font-display text-sm font-extrabold uppercase tracking-wide transition-colors"
              >
                Confirm Restart
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Paused Tower Info & Independent 4-Track Upgrade Sheet Modal (Mobile / Compact only) */}
      {showGameplayHud && (!isDesktop || useCompactLandscapeHud) && inspectedTower && upgradeSheetOpen && (
        <TowerUpgradeSheetModal
          inspected={inspectedTower}
          cash={hud.cash}
          modifiers={playerModifiers}
          themeId={gameSettings.theme}
          unlockedTrapBranches={effectiveSave.unlockedTrapBranches}
          adminMode={adminMode}
          onPreviewTrackChange={handlePreviewTrackChange}
          onUpgradeTrack={handleUpgradeTowerTrack}
          onActivateBarricadeBlueprint={() => {
            engineRef.current?.activateInspectedBarricadeBlueprint();
          }}
          onSpecializeBarricade={(branch) => {
            engineRef.current?.specializeInspectedBarricade(branch);
          }}
          onUpgradeBarricade={() => {
            engineRef.current?.upgradeInspectedBarricade();
          }}
          onBuyBarricadeLure={() => {
            engineRef.current?.buyInspectedBarricadeLure();
          }}
          onCyclePriority={() => {
            engineRef.current?.cycleInspectedPriority();
          }}
          onBeginMortarRetarget={() => {
            setUpgradeSheetOpen(false);
            engineRef.current?.beginMortarRetarget();
          }}
          onBeginSpotlightReaim={() => {
            setUpgradeSheetOpen(false);
            engineRef.current?.beginSpotlightReaim();
          }}
          onSetSpotlightAutoTrack={() => {
            engineRef.current?.setSpotlightAutoTrack();
          }}
          onInspectTowerById={(id) => {
            engineRef.current?.inspectTowerById(id);
          }}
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
          activeLevel={activeCustomLevel}
          onReplay={() => {
            if (!canCurrentLoadoutDeploy) {
              getSharedAudio().playError();
              showToast('Equip at least 1 turret to deploy', 'error');
              setArmoryModalContext(outcome.victory ? 'victory' : 'defeat');
              setActiveOverlay('armory');
              return;
            }
            const now = performance.now();
            if (now - lastAudioNavMsRef.current < 250) return;
            lastAudioNavMsRef.current = now;
            setOutcome(null);
            setUpgradeSheetOpen(false);
            setNextWaveExpanded(false);
            resetBootcampSubTours();
            setIntelQueue([]);
            engineRef.current?.restartCurrentLevel();
          }}
          onNextLevel={(nextLevelId) => {
            if (!canCurrentLoadoutDeploy) {
              getSharedAudio().playError();
              showToast('Equip at least 1 turret to deploy', 'error');
              setArmoryModalContext('victory');
              setActiveOverlay('armory');
              return;
            }
            const now = performance.now();
            if (now - lastAudioNavMsRef.current < 250) return;
            lastAudioNavMsRef.current = now;
            setActiveCustomLevel(null);
            setSelectedLevelId(nextLevelId);
            setSelectedMode('normal');
            setOutcome(null);
            setUpgradeSheetOpen(false);
            setNextWaveExpanded(false);
            setIntelQueue([]);
            engineRef.current?.startLevel(nextLevelId, 'normal');
          }}
          onOpenSkillTree={handleOpenSkillTreeFromOutcome}
          onOpenBlackMarket={handleOpenBlackMarketFromOutcome}
          onOpenMapGenerator={() => {
            setOutcome(null);
            setActiveOverlay('map_generator');
          }}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {/* Procedural Map Generator Setup Modal */}
      {activeOverlay === 'map_generator' && (
        <MapGeneratorModal
          activeTheme={gameSettings.theme}
          initialMode={selectedMode}
          onClose={() => setActiveOverlay('none')}
          onDeploy={handleDeployGeneratedMap}
        />
      )}

      {/* Shared 4-Tab Unified Armoury Modal (`Loadout`, `Towers 17/17`, `Skills`, `Black Market`) */}
      {(activeOverlay === 'armory' || activeOverlay === 'skills' || activeOverlay === 'crates') && (
        <ArmoryModal
          save={effectiveLoadoutSave}
          adminMode={adminMode}
          context={armoryModalContext}
          activeLevel={armoryContextMeta.targetLevel}
          activeMode={armoryContextMeta.targetMode}
          currentWave={hud.wave}
          pcKeybinds={pcKeybinds}
          isPcHoverClear={isPcSingleClick}
          initialSubTab={
            activeOverlay === 'skills'
              ? 'skills'
              : activeOverlay === 'crates'
                ? 'crates'
                : 'loadout'
          }
          showFirstDefeatGuide={
            firstDefeatGuideActive &&
            (activeOverlay === 'armory' || activeOverlay === 'skills')
          }
          onDismissFirstDefeatGuide={handleDismissFirstDefeatGuide}
          onUpdateLoadout={handleUpdateLoadout}
          onUnlockLoadoutSlot={handleUnlockLoadoutSlot}
          onSaveLoadoutPreset={handleSaveLoadoutPreset}
          onApplyLoadoutPreset={handleApplyLoadoutPreset}
          onUnlockTower={handleUnlockTower}
          onUnlockTrapBranch={handleUnlockTrapBranch}
          onBuyTurretUpgrade={handleBuyTurretUpgrade}
          onDowngradeTurretUpgrade={handleDowngradeTurretUpgrade}
          onBuyUpgrade={handleBuyUpgrade}
          onRespec={handleRespec}
          onOpenStandardCrate={handleOpenStandardCrate}
          onOpenStashedCrate={handleOpenStashedCrate}
          onToggleRelic={handleToggleRelic}
          onSalvageDuplicateRelic={handleSalvageDuplicateRelic}
          onSetOverwatchTarget={handleSetOverwatchTarget}
          onEquipCrateCosmetic={handleEquipCrateCosmetic}
          adminCrateTestConfig={adminSandbox.crateTestConfig}
          onSetAdminForcedCrateTier={handleSetAdminForcedCrateTier}
          onSetAdminCustomCrateWeight={handleSetAdminCustomCrateWeight}
          onResetAdminCrateTestConfig={handleResetAdminCrateTestConfig}
          notificationSave={save}
          onMarkNotificationSeen={handleMarkNotificationSeen}
          onReadAll={() => handleReadAllNotifications('armory')}
          onSubTabChange={setArmoryLiveSubTab}
          contextPrimaryLabel={armoryContextMeta.primaryLabel}
          onContextPrimaryAction={
            armoryModalContext === 'menu'
              ? undefined
              : () => {
                  if (!canCurrentLoadoutDeploy) {
                    getSharedAudio().playError();
                    showToast('Equip at least 1 turret to deploy', 'error');
                    return;
                  }
                  if (firstDefeatGuideActive) {
                    handleDismissFirstDefeatGuide();
                  }
                  const audio = getSharedAudio();
                  audio.unlockFromGesture();
                  audio.playDeployConfirm();
                  getSharedHaptics().deploy();

                  if (armoryModalContext === 'pause') {
                    handleRestartLevel();
                    return;
                  }

                  if (
                    armoryModalContext === 'victory' &&
                    armoryContextMeta.nextCampaignLevelId
                  ) {
                    const nextId = armoryContextMeta.nextCampaignLevelId;
                    setActiveOverlay('none');
                    setActiveCustomLevel(null);
                    setSelectedLevelId(nextId);
                    setSelectedMode('normal');
                    setOutcome(null);
                    setUpgradeSheetOpen(false);
                    setNextWaveExpanded(false);
                    setIntelQueue([]);
                    engineRef.current?.startLevel(nextId, 'normal');
                    return;
                  }

                  if (
                    armoryModalContext === 'victory' &&
                    armoryContextMeta.isGenerated
                  ) {
                    setOutcome(null);
                    setActiveOverlay('map_generator');
                    return;
                  }

                  // Defeat retry or final campaign sector retry
                  setActiveOverlay('none');
                  setOutcome(null);
                  setUpgradeSheetOpen(false);
                  setNextWaveExpanded(false);
                  resetBootcampSubTours();
                  setIntelQueue([]);
                  engineRef.current?.restartCurrentLevel();
                }
          }
          onClose={() => {
            getSharedAudio().playMenuModal(false);
            getSharedHaptics().uiTap();
            if (firstDefeatGuideActive) {
              handleDismissFirstDefeatGuide();
            }
            if (armoryModalContext === 'pause') {
              setActiveOverlay('menu');
            } else {
              setActiveOverlay('none');
            }
          }}
        />
      )}

      {/* Tactile Black Market Supply Crate Reveal Modal */}
      {activeCrateReveal && (
        <SupplyCrateRevealModal
          result={activeCrateReveal.result}
          adminMode={adminMode}
          adminCrateTestConfig={adminMode ? adminSandbox.crateTestConfig : undefined}
          biomassBeforeRoll={activeCrateReveal.biomassBeforeRoll}
          biomassAfterRoll={activeCrateReveal.biomassAfterRoll}
          openedFromStash={activeCrateReveal.openedFromStash}
          stashedCount={
            adminMode
              ? 0
              : (save.blackMarket?.crateStash?.[activeCrateReveal.result.tierId] ?? 0)
          }
          canOpenAnother={
            adminMode ||
            (activeCrateReveal.openedFromStash &&
              (save.blackMarket?.crateStash?.[activeCrateReveal.result.tierId] ?? 0) > 0) ||
            getAvailableBiomass(save) >= SINGLE_SUPPLY_CRATE_COST
          }
          isRelicEquipped={Boolean(
            activeCrateReveal.result.unlockedRelicId &&
              save.blackMarket?.equippedRelics.includes(
                activeCrateReveal.result.unlockedRelicId
              )
          )}
          onEquipRelic={handleToggleRelic}
          onSalvageDuplicateRelic={handleSalvageDuplicateRelic}
          onOpenAnother={handleOpenAnotherCrate}
          onClose={() => setActiveCrateReveal(null)}
        />
      )}

      {/* High Score Board Modal */}
      {activeOverlay === 'scores' && (
        <HighScoreModal
          save={save}
          initialLevelId={selectedLevelId}
          initialMode={selectedMode}
          onClose={() => {
            getSharedAudio().playMenuModal(false);
            getSharedHaptics().uiTap();
            setActiveOverlay('none');
          }}
        />
      )}

      {/* Full 4-Tab Field Manual Modal (Basics, Turrets, Synergies, Enemies; closing never auto-unpauses outside Bootcamp tour) */}
      {activeOverlay === 'manual' && (
        <div
          data-testid="field-manual-modal"
          className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[var(--sf-backdrop)]"
          role="dialog"
          aria-modal="true"
          aria-label="Field Manual"
        >
          <div
            data-testid="field-manual-dialog"
            className="w-full max-w-4xl max-h-[90dvh] flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[var(--sf-surface-2)] border-b border-[var(--sf-border)] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <BookOpen className="w-5 h-5 text-[var(--sf-accent-text)] shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-display text-xl font-bold tracking-wide text-[var(--sf-text)] leading-tight">
                    Field Manual
                  </h2>
                  <p className="text-xs text-[var(--sf-text-muted)] truncate">
                    Basics, turrets, combined-arms synergies &amp; enemy intel
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="close-field-manual-btn"
                onClick={() => {
                  getSharedAudio().playMenuModal(false);
                  getSharedHaptics().uiTap();
                  setActiveOverlay('none');
                  if (hud.isTutorial && bootcampTourStage < 1) {
                    setBootcampTourStage(1);
                    engineRef.current?.setPaused(false);
                  }
                }}
                aria-label="Close Field Manual"
                className="w-12 h-12 flex items-center justify-center rounded-xl bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div
              data-testid="field-manual-scroll-body"
              className="flex-1 overflow-y-auto overscroll-contain px-3.5 sm:px-5 pt-0 pb-3.5 sm:pb-5"
            >
              <TutorialManualPanel
                unlockedTowers={effectiveSave.unlockedTowers}
                seenEnemies={effectiveSave.seenEnemies}
                adminMode={adminMode}
                isPcHoverClear={isPcSingleClick}
                pcKeybinds={pcKeybinds}
                notificationSave={save}
                onMarkNotificationSeen={handleMarkNotificationSeen}
                onReadAll={() => handleReadAllNotifications('manual')}
                onReplayBootcamp={hud.isTutorial ? undefined : handleStartBootcamp}
                onSubTabChange={(tab) => {
                  if (!hud.isTutorial) return;
                  if (tab === 'turrets') {
                    setBootcampManualTourStage((prev) => Math.max(prev, 1));
                  } else if (tab === 'synergies') {
                    setBootcampManualTourStage((prev) => Math.max(prev, 2));
                  } else if (tab === 'roster') {
                    setBootcampManualTourStage((prev) => Math.max(prev, 3));
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Version, Update Log & Visual Roadmap Modal (auto-pauses when opened in-match, never auto-unpauses) */}
      {activeOverlay === 'changelog' && (() => {
        const counts = getUnseenCountsByBucket(save, CURRENT_VERSION);
        const totalUnread = MENU_NOTIFICATION_BUCKETS.reduce(
          (sum, b) => sum + (counts[b] ?? 0),
          0
        );
        return (
          <ChangelogModal
            inMatch={showGameplayHud}
            initialPane={changelogInitialPane}
            initialRoadmapNodeId={changelogInitialNodeId}
            totalUnreadCount={totalUnread}
            onMarkAllRead={() => {
              const audio = getSharedAudio();
              audio.unlockFromGesture();
              audio.playMenuToggle(true);
              getSharedHaptics().uiTap();
              let nextReal = saveRef.current;
              for (const b of MENU_NOTIFICATION_BUCKETS) {
                nextReal = markAllBucketNotificationsSeenInSave(
                  nextReal,
                  b,
                  CURRENT_VERSION
                );
              }
              if (nextReal !== saveRef.current) {
                saveRef.current = nextReal;
                setSave(nextReal);
                persistSaveData(nextReal);
                if (!adminModeRef.current) {
                  engineRef.current?.updateSave(nextReal);
                }
              }
            }}
            onClose={() => {
              getSharedAudio().playMenuModal(false);
              getSharedHaptics().uiTap();
              setChangelogInitialNodeId(null);
              setChangelogInitialPane('changelog');
              setActiveOverlay('none');
            }}
          />
        );
      })()}

      {/* Dedicated Persisted Settings Modal (accessible from Main Menu and in-match Pause) */}
      {activeOverlay === 'settings' && (
        <SettingsModal
          settings={gameSettings}
          currentSave={save}
          onImportSave={handleImportSave}
          inMatch={showGameplayHud}
          liveFps={hud.fps}
          adminMode={adminMode}
          isPcDesktop={isPcSingleClick}
          pcKeybinds={pcKeybinds}
          onUpdatePcKeybinds={handleUpdatePcKeybinds}
          bootcampTourStep={
            hud.isTutorial && bootcampTourStage < 2
              ? (['audio', 'theme', 'controls', 'close'] as const)[
                  Math.min(3, bootcampSettingsTourStage)
                ]
              : null
          }
          onAdvanceBootcampSettingsTour={() => {
            setBootcampSettingsTourStage((prev) => Math.min(3, prev + 1));
          }}
          onUpdateSettings={handleUpdateSettings}
          onToggleOrientation={handleToggleOrientation}
          onToggleAdminMode={handleToggleAdminMode}
          onOpenResetProgress={() => setActiveOverlay('reset')}
          onReplayBootcamp={hud.isTutorial ? undefined : handleStartBootcamp}
          onReplayArmouryTour={hud.screen === 'title' ? handleReplayArmouryTour : undefined}
          onClose={() => {
            setActiveOverlay('none');
            if (hud.isTutorial && bootcampTourStage < 2) {
              setBootcampTourStage(2);
              engineRef.current?.setPaused(false);
            }
          }}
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

      {/* Pre-Level Setup & 8-Slot Loadout Overlay (before Wave 1 on regular/generated maps) */}
      {pendingPreLevelSetup && (
        <PreLevelSetupModal
          level={pendingPreLevelSetup.level}
          mode={pendingPreLevelSetup.mode}
          save={effectiveLoadoutSave}
          adminMode={adminMode}
          isPcDesktop={isPcSingleClick}
          pcKeybinds={pcKeybinds}
          onUpdateLoadout={handleUpdateLoadout}
          onUnlockLoadoutSlot={handleUnlockLoadoutSlot}
          onUnlockTower={handleUnlockTower}
          onBuyTurretUpgrade={handleBuyTurretUpgrade}
          onDeploy={handleConfirmPreLevelDeploy}
          onCancel={() => {
            getSharedAudio().playMenuModal(false);
            getSharedHaptics().uiTap();
            setPendingPreLevelSetup(null);
          }}
        />
      )}

      {/* Strict-Rails Dimmed Spotlight Bootcamp Overlay (renders above HUD & active tour modals) */}
      {activeBootcampStep && !outcome && !activeIntelEnemy && (
        <BootcampOverlay
          step={activeBootcampStep}
          getCanvasSpotlightRect={getBootcampCanvasSpotlightRect}
          onSkipTutorial={handleSkipBootcamp}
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
            className={`pointer-events-none fixed top-12 sm:top-14 left-1/2 z-50 animate-toast flex items-center gap-2 px-3.5 py-2 rounded-lg border bg-[var(--sf-surface)] shadow-2xl text-xs sm:text-sm font-bold max-w-[calc(100vw-24px)] text-center leading-snug ${
              toast.tone === 'error'
                ? 'border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]'
                : toast.tone === 'success'
                  ? 'border-[var(--sf-success-border)] text-[var(--sf-success-text)]'
                  : 'border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]'
            }`}
          >
            {toast.tone === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-[var(--sf-danger-text)] shrink-0" />
            ) : toast.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[var(--sf-success-text)] shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-[var(--sf-secondary-text)] shrink-0" />
            )}
            <span className="break-words">{toast.text}</span>
          </div>
        )}
      {/* Boot Login / Register Front Page */}
      {bootPhase === 'auth' && (
        <AuthGateScreen
          onLoginAsTester={handleLoginAsTester}
          onReplayIntro={handleReplayIntro}
        />
      )}

      {/* Skippable Boot Intro Video (/intro.mp4 -> auth) */}
      {(bootPhase === 'intro' || bootPhase === 'tap_to_start') && (
        <BootIntroScreen
          key={bootReplayKey}
          onPhaseChange={handleIntroPhaseChange}
          onComplete={handleIntroComplete}
        />
      )}
      </main>
    </CosmeticsProvider>
  );
}
