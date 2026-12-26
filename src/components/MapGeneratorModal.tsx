import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Dices,
  FlipHorizontal2,
  KeyRound,
  Play,
  Shield,
  Sparkles,
  Waves,
  X,
} from 'lucide-react';
import { getThemePalette } from '../config/themes';
import {
  GameMode,
  GeneratorArchetype,
  GeneratorBlockingPreset,
  GeneratorCoverDensity,
  GeneratorSpawnCount,
  GeneratorTwistiness,
  GeneratorWaterStyle,
  LevelDef,
  MapSize,
  ThemeId,
} from '../config/types';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import {
  DEFAULT_GENERATOR_OPTIONS,
  createRandomMapSeed,
  encodeMapSeedCode,
  generateProceduralMap,
  parseMapSeedCode,
  renderGeneratedMapPreview,
} from '../engine/mapGenerator';

interface MapGeneratorModalProps {
  activeTheme: ThemeId;
  initialMode?: GameMode;
  onClose: () => void;
  onDeploy: (level: LevelDef, mode: GameMode) => void;
}

const SIZE_OPTIONS: { id: MapSize; label: string; sub: string }[] = [
  { id: 'small', label: 'Small', sub: '840×540' },
  { id: 'medium', label: 'Medium', sub: '1040×640' },
  { id: 'large', label: 'Large', sub: '1360×840' },
];

const ARCHETYPE_OPTIONS: { id: GeneratorArchetype; label: string }[] = [
  { id: 'random', label: 'Random' },
  { id: 'serpent', label: 'Serpent' },
  { id: 'split_fork', label: 'Split Fork' },
  { id: 'pincer', label: 'Pincer' },
  { id: 'canal_crossing', label: 'Canal Bridge' },
  { id: 'spiral_fortress', label: 'Spiral Fort' },
  { id: 'open_arena', label: 'Open Arena' },
];

const SPAWN_OPTIONS: { id: GeneratorSpawnCount; label: string }[] = [
  { id: 'random', label: 'Auto' },
  { id: 1, label: '1' },
  { id: 2, label: '2' },
  { id: 3, label: '3' },
  { id: 4, label: '4' },
];

const TWIST_OPTIONS: { id: GeneratorTwistiness; label: string }[] = [
  { id: 'short', label: 'Short' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'winding', label: 'Winding' },
];

const BLOCKING_OPTIONS: {
  id: GeneratorBlockingPreset;
  label: string;
  hint: string;
}[] = [
  {
    id: 'open',
    label: 'Open',
    hint: 'Plenty of trap blueprint slots to funnel and redirect hordes.',
  },
  {
    id: 'mixed',
    label: 'Mixed',
    hint: 'Partial blocking — at least one approach stays open.',
  },
  {
    id: 'locked',
    label: 'Locked',
    hint: 'Minimal blocking with multi-lane pressure on the core.',
  },
];

const WATER_OPTIONS: { id: GeneratorWaterStyle; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'river_bridges', label: 'River & Bridges' },
  { id: 'canals', label: 'Canals' },
  { id: 'random', label: 'Random' },
];

const COVER_OPTIONS: { id: GeneratorCoverDensity; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'light', label: 'Light' },
  { id: 'heavy', label: 'Heavy' },
];

const MODE_OPTIONS: { id: GameMode; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'hardcore', label: 'Hardcore' },
  { id: 'endless', label: 'Endless' },
];

function copyTextFallback(text: string): void {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
  } catch {
    // ignore clipboard fallback failures
  }
  document.body.removeChild(ta);
}

export const MapGeneratorModal: React.FC<MapGeneratorModalProps> = ({
  activeTheme,
  initialMode = 'normal',
  onClose,
  onDeploy,
}) => {
  const [size, setSize] = useState<MapSize>(DEFAULT_GENERATOR_OPTIONS.size);
  const [archetype, setArchetype] = useState<GeneratorArchetype>(
    DEFAULT_GENERATOR_OPTIONS.archetype
  );
  const [spawnCount, setSpawnCount] = useState<GeneratorSpawnCount>(
    DEFAULT_GENERATOR_OPTIONS.spawnCount
  );
  const [twistiness, setTwistiness] = useState<GeneratorTwistiness>(
    DEFAULT_GENERATOR_OPTIONS.twistiness
  );
  const [blockingFreedom, setBlockingFreedom] =
    useState<GeneratorBlockingPreset>(DEFAULT_GENERATOR_OPTIONS.blockingFreedom);
  const [waterStyle, setWaterStyle] = useState<GeneratorWaterStyle>(
    DEFAULT_GENERATOR_OPTIONS.waterStyle
  );
  const [coverDensity, setCoverDensity] = useState<GeneratorCoverDensity>(
    DEFAULT_GENERATOR_OPTIONS.coverDensity
  );
  const [symmetry, setSymmetry] = useState<boolean>(
    DEFAULT_GENERATOR_OPTIONS.symmetry
  );
  const [mode, setMode] = useState<GameMode>(initialMode);
  const [seed, setSeed] = useState<number>(() => createRandomMapSeed());

  const currentSeedCode = useMemo(
    () =>
      encodeMapSeedCode(
        {
          size,
          archetype,
          spawnCount,
          twistiness,
          blockingFreedom,
          waterStyle,
          coverDensity,
          symmetry,
        },
        seed
      ),
    [
      size,
      archetype,
      spawnCount,
      twistiness,
      blockingFreedom,
      waterStyle,
      coverDensity,
      symmetry,
      seed,
    ]
  );

  const [seedInput, setSeedInput] = useState<string>(currentSeedCode);
  const [seedInputDirty, setSeedInputDirty] = useState<boolean>(false);
  const [seedFeedback, setSeedFeedback] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const feedbackTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!seedInputDirty) {
      setSeedInput(currentSeedCode);
    }
  }, [currentSeedCode, seedInputDirty]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const [previewSize, setPreviewSize] = useState<{ width: number; height: number }>({
    width: 440,
    height: 275,
  });

  const previewLevel = useMemo(
    () =>
      generateProceduralMap({
        size,
        archetype,
        spawnCount,
        twistiness,
        blockingFreedom,
        waterStyle,
        coverDensity,
        symmetry,
        seed,
      }),
    [
      size,
      archetype,
      spawnCount,
      twistiness,
      blockingFreedom,
      waterStyle,
      coverDensity,
      symmetry,
      seed,
    ]
  );

  const spawnNodeCount = useMemo(
    () => previewLevel.nodes.filter((n) => n.kind === 'spawn').length,
    [previewLevel]
  );

  const activeBlockingHint =
    BLOCKING_OPTIONS.find((opt) => opt.id === blockingFreedom)?.hint ?? '';

  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return;
    const sync = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(200, Math.round(rect.width));
      const h = Math.max(140, Math.round(rect.height));
      setPreviewSize((prev) =>
        prev.width === w && prev.height === h ? prev : { width: w, height: h }
      );
    };
    sync();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(sync);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = Math.max(200, previewSize.width);
    const cssH = Math.max(140, previewSize.height);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pal = getThemePalette(activeTheme).canvas;
    renderGeneratedMapPreview(ctx, previewLevel, pal, cssW, cssH);
  }, [previewLevel, activeTheme, previewSize]);

  const flashFeedback = (msg: string) => {
    setSeedFeedback(msg);
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setSeedFeedback(null), 2200);
  };

  const handleToggle = () => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuToggle(true);
    getSharedHaptics().uiTap();
    setSeedInputDirty(false);
  };

  const handleReroll = () => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuToggle(true);
    getSharedHaptics().uiTap();
    setSeedInputDirty(false);
    setSeed((prev) => {
      const next = createRandomMapSeed();
      return next === prev ? ((next + 7919) & 0xffffff) || 1 : next;
    });
  };

  const handleApplySeed = () => {
    const parsed = parseMapSeedCode(seedInput);
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    if (!parsed) {
      flashFeedback('Enter a seed code first');
      return;
    }
    audio.playMenuToggle(true);
    getSharedHaptics().uiTap();
    if (parsed.kind === 'full') {
      setSize(parsed.options.size);
      setArchetype(parsed.options.archetype);
      setSpawnCount(parsed.options.spawnCount);
      setTwistiness(parsed.options.twistiness);
      setBlockingFreedom(parsed.options.blockingFreedom);
      setWaterStyle(parsed.options.waterStyle);
      setCoverDensity(parsed.options.coverDensity);
      setSymmetry(parsed.options.symmetry);
      setSeed(parsed.seed);
      setSeedInput(parsed.code);
      setSeedInputDirty(false);
      flashFeedback('Seed & settings loaded!');
    } else {
      setSeed(parsed.seed);
      setSeedInputDirty(false);
      flashFeedback('Custom seed applied!');
    }
  };

  const handleCopySeed = () => {
    const code = previewLevel.generatorSeedCode ?? currentSeedCode;
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuToggle(true);
    getSharedHaptics().uiTap();

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => copyTextFallback(code));
    } else {
      copyTextFallback(code);
    }
    setCopied(true);
    flashFeedback(`Copied ${code}`);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
  };

  const handleClose = () => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuModal(false);
    getSharedHaptics().uiTap();
    onClose();
  };

  const handleDeploy = () => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playDeployConfirm();
    getSharedHaptics().deploy();
    onDeploy(previewLevel, mode);
  };

  const optionBtnClass = (active: boolean) =>
    `min-h-[48px] px-2 py-2 rounded-xl border text-center transition-all flex flex-col items-center justify-center ${
      active
        ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] shadow-sm'
        : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
    }`;

  return (
    <div
      data-testid="map-generator-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Generate a Map"
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[var(--sf-backdrop)]"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="w-full max-w-xl max-h-[94dvh] rounded-2xl bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] shadow-2xl flex flex-col overflow-hidden">
        {/* Sticky Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 px-4 pt-3.5 pb-3 border-b border-[var(--sf-border)] bg-[var(--sf-surface)]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Sparkles
                className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0"
                aria-hidden="true"
              />
              <h2 className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-[var(--sf-text)] truncate">
                {previewLevel.name}
              </h2>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap mt-1.5 font-mono-num text-[11px] font-semibold">
              <span
                data-testid="gen-preview-archetype"
                className="px-2 py-0.5 rounded bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]"
              >
                {previewLevel.generatorArchetypeLabel}
              </span>
              <span
                data-testid="gen-preview-size"
                className="px-2 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]"
              >
                {previewLevel.mapSizeLabel}
              </span>
              <span
                data-testid="gen-preview-freedom"
                className="px-2 py-0.5 rounded bg-[var(--sf-surface-2)] border border-[var(--sf-border-strong)] text-[var(--sf-text)]"
              >
                {previewLevel.blockingPresetLabel} Blocking
              </span>
              <span className="px-2 py-0.5 rounded bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[var(--sf-text-muted)]">
                {spawnNodeCount} {spawnNodeCount === 1 ? 'Spawn' : 'Spawns'} ·{' '}
                {previewLevel.barricadeSlotAllowance ?? previewLevel.barricadeSlots.length}{' '}
                {(previewLevel.barricadeSlotAllowance ?? previewLevel.barricadeSlots.length) === 1
                  ? 'Trap Blueprint Slot'
                  : 'Trap Blueprint Slots'}
              </span>
            </div>
          </div>

          <button
            type="button"
            data-testid="gen-close-btn"
            onClick={handleClose}
            aria-label="Close map generator"
            className="shrink-0 min-w-[48px] min-h-[48px] rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          {/* Live Preview Canvas */}
          <div
            ref={previewContainerRef}
            className="shrink-0 relative w-full h-[210px] sm:h-[260px] rounded-xl overflow-hidden border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)]"
          >
            <canvas
              ref={canvasRef}
              data-testid="gen-preview-canvas"
              className="absolute inset-0 block w-full h-full"
              aria-label={`Preview of generated ${previewLevel.generatorArchetypeLabel} ${previewLevel.mapSizeLabel} map`}
            />
          </div>

          {/* Seed Sharing Bar */}
          <div className="rounded-xl p-3 bg-[var(--sf-surface-2)] border border-[var(--sf-border)] flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="gen-seed-input"
                className="flex items-center gap-1.5 text-[11px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-text-muted)]"
              >
                <KeyRound className="w-3.5 h-3.5 text-[var(--sf-accent-text)]" />
                Enter / Share Seed Code
              </label>
              {seedFeedback && (
                <span
                  data-testid="gen-seed-feedback"
                  className="text-[11px] font-mono-num font-bold text-[var(--sf-accent-text)]"
                >
                  {seedFeedback}
                </span>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="gen-seed-input"
                type="text"
                data-testid="gen-seed-input"
                value={seedInput}
                onChange={(e) => {
                  setSeedInput(e.target.value);
                  setSeedInputDirty(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplySeed();
                  }
                }}
                placeholder="Paste seed (e.g. SF2-MSRBMBN0-1A2B3C)"
                autoCapitalize="characters"
                spellCheck={false}
                className="flex-1 min-w-0 min-h-[48px] px-3 rounded-xl bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] font-mono-num text-xs sm:text-[13px] font-bold tracking-wider placeholder:text-[var(--sf-text-dim)] focus:outline-2 focus:outline-offset-0 focus:outline-[var(--sf-accent)]"
              />
              <div className="grid grid-cols-2 sm:flex gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="gen-seed-apply-btn"
                  onClick={handleApplySeed}
                  className="min-h-[48px] px-3.5 rounded-xl bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-xs font-extrabold uppercase tracking-wider transition-all active:scale-[0.98]"
                >
                  Load
                </button>
                <button
                  type="button"
                  data-testid="gen-copy-seed-btn"
                  onClick={handleCopySeed}
                  className="min-h-[48px] px-3.5 rounded-xl bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] flex items-center justify-center gap-1.5 text-xs font-extrabold uppercase tracking-wider transition-all active:scale-[0.98]"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 shrink-0" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 shrink-0" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Map Size */}
          <div>
            <div className="text-[11px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-text-muted)] mb-1.5">
              Map Size
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SIZE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`gen-size-${opt.id}`}
                  aria-pressed={size === opt.id}
                  onClick={() => {
                    handleToggle();
                    setSize(opt.id);
                  }}
                  className={optionBtnClass(size === opt.id)}
                >
                  <span className="font-display text-sm font-extrabold uppercase tracking-wide leading-tight">
                    {opt.label}
                  </span>
                  <span className="font-mono-num text-[10px] opacity-80 leading-tight">
                    {opt.sub}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Layout Archetype */}
          <div>
            <div className="text-[11px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-text-muted)] mb-1.5">
              Layout Archetype
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ARCHETYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`gen-archetype-${opt.id}`}
                  aria-pressed={archetype === opt.id}
                  onClick={() => {
                    handleToggle();
                    setArchetype(opt.id);
                  }}
                  className={optionBtnClass(archetype === opt.id)}
                >
                  <span className="font-display text-xs sm:text-[13px] font-extrabold uppercase tracking-wide leading-tight">
                    {opt.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Spawn Count & Twistiness */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <div className="text-[11px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-text-muted)] mb-1.5">
                Spawn Count
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {SPAWN_OPTIONS.map((opt) => (
                  <button
                    key={String(opt.id)}
                    type="button"
                    data-testid={`gen-spawns-${opt.id}`}
                    aria-pressed={spawnCount === opt.id}
                    onClick={() => {
                      handleToggle();
                      setSpawnCount(opt.id);
                    }}
                    className={optionBtnClass(spawnCount === opt.id)}
                  >
                    <span className="font-mono-num text-xs font-extrabold uppercase">
                      {opt.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-text-muted)] mb-1.5">
                Path Length / Twist
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {TWIST_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`gen-twist-${opt.id}`}
                    aria-pressed={twistiness === opt.id}
                    onClick={() => {
                      handleToggle();
                      setTwistiness(opt.id);
                    }}
                    className={optionBtnClass(twistiness === opt.id)}
                  >
                    <span className="font-display text-xs font-extrabold uppercase tracking-wide">
                      {opt.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Blocking Freedom */}
          <div>
            <div className="text-[11px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-text-muted)] mb-1.5">
              Blocking Freedom
            </div>
            <div className="grid grid-cols-3 gap-2">
              {BLOCKING_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`gen-blocking-${opt.id}`}
                  aria-pressed={blockingFreedom === opt.id}
                  onClick={() => {
                    handleToggle();
                    setBlockingFreedom(opt.id);
                  }}
                  className={optionBtnClass(blockingFreedom === opt.id)}
                >
                  <span className="font-display text-sm font-extrabold uppercase tracking-wide">
                    {opt.label}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-[var(--sf-text-muted)]">
              {activeBlockingHint}
            </p>
          </div>

          {/* Water Style */}
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-text-muted)] mb-1.5">
              <Waves className="w-3.5 h-3.5" aria-hidden="true" />
              Water Style
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {WATER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`gen-water-${opt.id}`}
                  aria-pressed={waterStyle === opt.id}
                  onClick={() => {
                    handleToggle();
                    setWaterStyle(opt.id);
                  }}
                  className={optionBtnClass(waterStyle === opt.id)}
                >
                  <span className="font-display text-xs font-extrabold uppercase tracking-wide leading-tight">
                    {opt.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Cover Density & Symmetry */}
          <div className="grid grid-cols-1 sm:grid-cols-[1.3fr_0.9fr] gap-3.5">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-text-muted)] mb-1.5">
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                Cover / Pillar Density
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {COVER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`gen-cover-${opt.id}`}
                    aria-pressed={coverDensity === opt.id}
                    onClick={() => {
                      handleToggle();
                      setCoverDensity(opt.id);
                    }}
                    className={optionBtnClass(coverDensity === opt.id)}
                  >
                    <span className="font-display text-xs font-extrabold uppercase tracking-wide">
                      {opt.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-text-muted)] mb-1.5">
                <FlipHorizontal2 className="w-3.5 h-3.5" aria-hidden="true" />
                Symmetry
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {[false, true].map((val) => (
                  <button
                    key={String(val)}
                    type="button"
                    data-testid={`gen-symmetry-${val ? 'on' : 'off'}`}
                    aria-pressed={symmetry === val}
                    onClick={() => {
                      handleToggle();
                      setSymmetry(val);
                    }}
                    className={optionBtnClass(symmetry === val)}
                  >
                    <span className="font-display text-xs font-extrabold uppercase tracking-wide">
                      {val ? 'Mirrored' : 'Off'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Game Mode */}
          <div>
            <div className="text-[11px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-text-muted)] mb-1.5">
              Game Mode
            </div>
            <div className="grid grid-cols-3 gap-2">
              {MODE_OPTIONS.map((opt) => {
                const active = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`gen-mode-${opt.id}`}
                    aria-pressed={active}
                    onClick={() => {
                      handleToggle();
                      setMode(opt.id);
                    }}
                    className={`min-h-[48px] px-2 py-2 rounded-xl border text-center transition-all text-xs font-extrabold uppercase tracking-wider ${
                      active
                        ? 'bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-text)]'
                        : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-muted)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <div className="shrink-0 grid grid-cols-[auto_1fr] gap-2.5 px-4 py-3 border-t border-[var(--sf-border)] bg-[var(--sf-surface)]">
          <button
            type="button"
            data-testid="gen-reroll-btn"
            onClick={handleReroll}
            className="min-h-[54px] px-4 rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] flex items-center justify-center gap-2 font-display text-base font-extrabold uppercase tracking-wider active:scale-[0.985] transition-all"
          >
            <Dices className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Re-roll</span>
          </button>

          <button
            type="button"
            data-testid="gen-play-btn"
            onClick={handleDeploy}
            className="min-h-[54px] px-5 rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] flex items-center justify-center gap-2 font-display text-xl font-extrabold uppercase tracking-wider shadow-lg active:scale-[0.985] transition-all"
          >
            <Play className="w-5 h-5 fill-current shrink-0" aria-hidden="true" />
            <span>Generate &amp; Play</span>
          </button>
        </div>
      </div>
    </div>
  );
};
