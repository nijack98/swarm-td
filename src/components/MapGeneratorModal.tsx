import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  Play,
  Shield,
  Sparkles,
  Waves,
  X,
} from 'lucide-react';
import { getThemePalette } from '../config/themes';
import {
  GameMode,
  GeneratorBlockingPreset,
  LevelDef,
  MapSize,
  ThemeId,
} from '../config/types';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import {
  createRandomMapSeed,
  formatMapSeed,
  generateProceduralMap,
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

const BLOCKING_OPTIONS: {
  id: GeneratorBlockingPreset;
  label: string;
  hint: string;
}[] = [
  {
    id: 'open',
    label: 'Open',
    hint: 'Plenty of barricade slots to funnel and redirect hordes.',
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

const MODE_OPTIONS: { id: GameMode; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'hardcore', label: 'Hardcore' },
  { id: 'endless', label: 'Endless' },
];

export const MapGeneratorModal: React.FC<MapGeneratorModalProps> = ({
  activeTheme,
  initialMode = 'normal',
  onClose,
  onDeploy,
}) => {
  const [size, setSize] = useState<MapSize>('medium');
  const [blockingFreedom, setBlockingFreedom] =
    useState<GeneratorBlockingPreset>('mixed');
  const [includeWater, setIncludeWater] = useState(true);
  const [includeCover, setIncludeCover] = useState(true);
  const [mode, setMode] = useState<GameMode>(initialMode);
  const [seed, setSeed] = useState<number>(() => createRandomMapSeed());

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const previewLevel = useMemo(
    () =>
      generateProceduralMap({
        size,
        blockingFreedom,
        includeWater,
        includeCover,
        seed,
      }),
    [size, blockingFreedom, includeWater, includeCover, seed]
  );

  const activeBlockingHint =
    BLOCKING_OPTIONS.find((opt) => opt.id === blockingFreedom)?.hint ?? '';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = Math.max(240, canvas.clientWidth || 440);
    const cssH = Math.max(150, canvas.clientHeight || 220);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pal = getThemePalette(activeTheme).canvas;
    renderGeneratedMapPreview(ctx, previewLevel, pal, cssW, cssH);
  }, [previewLevel, activeTheme]);

  const handleToggle = () => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuToggle(true);
    getSharedHaptics().uiTap();
  };

  const handleReroll = () => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuToggle(true);
    getSharedHaptics().uiTap();
    setSeed((prev) => {
      const next = createRandomMapSeed();
      return next === prev ? (next + 7919) % 0x7fffffff || 1 : next;
    });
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

  return (
    <div
      data-testid="map-generator-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Generate a Map"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[var(--sf-backdrop)]"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-3 border-b border-[var(--sf-border)]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Sparkles
                className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0"
                aria-hidden="true"
              />
              <h2 className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-[var(--sf-text)] truncate">
                {previewLevel.name}
              </h2>
              <span className="px-2 py-0.5 rounded bg-[var(--sf-surface-2)] border border-[var(--sf-border)] font-mono-num text-[11px] font-bold text-[var(--sf-text-secondary)]">
                {formatMapSeed(previewLevel.generatorSeed ?? seed)}
              </span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap mt-1.5 font-mono-num text-[11px] font-semibold">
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
                {previewLevel.laneCount} Lanes
              </span>
              <span className="px-2 py-0.5 rounded bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[var(--sf-text-muted)]">
                {previewLevel.barricadeSlots.length} Barricade{' '}
                {previewLevel.barricadeSlots.length === 1 ? 'Slot' : 'Slots'}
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

        <div className="p-4 flex flex-col gap-4">
          {/* Live Preview Canvas */}
          <div className="rounded-xl overflow-hidden border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)]">
            <canvas
              ref={canvasRef}
              data-testid="gen-preview-canvas"
              className="block w-full h-[180px] sm:h-[210px]"
              aria-label={`Preview of generated ${previewLevel.mapSizeLabel} map`}
            />
          </div>

          {/* Map Size */}
          <div>
            <div className="text-[11px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-text-muted)] mb-1.5">
              Map Size
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SIZE_OPTIONS.map((opt) => {
                const active = size === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`gen-size-${opt.id}`}
                    aria-pressed={active}
                    onClick={() => {
                      handleToggle();
                      setSize(opt.id);
                    }}
                    className={`min-h-[48px] px-2 py-2 rounded-xl border text-center transition-all flex flex-col items-center justify-center ${
                      active
                        ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] shadow-sm'
                        : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
                    }`}
                  >
                    <span className="font-display text-sm font-extrabold uppercase tracking-wide leading-tight">
                      {opt.label}
                    </span>
                    <span className="font-mono-num text-[10px] opacity-80 leading-tight">
                      {opt.sub}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Blocking Freedom */}
          <div>
            <div className="text-[11px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-text-muted)] mb-1.5">
              Difficulty / Blocking Freedom
            </div>
            <div className="grid grid-cols-3 gap-2">
              {BLOCKING_OPTIONS.map((opt) => {
                const active = blockingFreedom === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`gen-blocking-${opt.id}`}
                    aria-pressed={active}
                    onClick={() => {
                      handleToggle();
                      setBlockingFreedom(opt.id);
                    }}
                    className={`min-h-[48px] px-2 py-2 rounded-xl border text-center transition-all font-display text-sm font-extrabold uppercase tracking-wide ${
                      active
                        ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)] text-[var(--sf-accent-text)] shadow-sm'
                        : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-xs text-[var(--sf-text-muted)]">
              {activeBlockingHint}
            </p>
          </div>

          {/* Terrain Toggles */}
          <div>
            <div className="text-[11px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-text-muted)] mb-1.5">
              Terrain Features
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="gen-toggle-water"
                aria-pressed={includeWater}
                onClick={() => {
                  handleToggle();
                  setIncludeWater((prev) => !prev);
                }}
                className={`min-h-[48px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                  includeWater
                    ? 'bg-[var(--sf-secondary-soft)] border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]'
                    : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-muted)]'
                }`}
              >
                <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
                  <Waves className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Water Canals
                </span>
                <span className="font-mono-num text-[11px] font-extrabold">
                  {includeWater ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                data-testid="gen-toggle-cover"
                aria-pressed={includeCover}
                onClick={() => {
                  handleToggle();
                  setIncludeCover((prev) => !prev);
                }}
                className={`min-h-[48px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                  includeCover
                    ? 'bg-[var(--sf-secondary-soft)] border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]'
                    : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-muted)]'
                }`}
              >
                <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
                  <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Cover Pillars
                </span>
                <span className="font-mono-num text-[11px] font-extrabold">
                  {includeCover ? 'ON' : 'OFF'}
                </span>
              </button>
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

          {/* Footer Actions */}
          <div className="grid grid-cols-[auto_1fr] gap-2.5 pt-1">
            <button
              type="button"
              data-testid="gen-reroll-btn"
              onClick={handleReroll}
              className="min-h-[56px] px-4 rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] flex items-center justify-center gap-2 font-display text-base font-extrabold uppercase tracking-wider active:scale-[0.985] transition-all"
            >
              <Dices className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Re-roll</span>
            </button>

            <button
              type="button"
              data-testid="gen-play-btn"
              onClick={handleDeploy}
              className="min-h-[56px] px-5 rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] flex items-center justify-center gap-2 font-display text-xl font-extrabold uppercase tracking-wider shadow-lg active:scale-[0.985] transition-all"
            >
              <Play className="w-5 h-5 fill-current shrink-0" aria-hidden="true" />
              <span>Generate &amp; Play</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
