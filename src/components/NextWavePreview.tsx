import React from 'react';
import { ChevronDown, ChevronUp, ShieldCheck, Skull } from 'lucide-react';
import { NextWavePreviewData } from '../engine/wavePreview';
import { EnemyGlyph } from './EnemyGlyph';

interface NextWavePreviewProps {
  preview: NextWavePreviewData | null;
  expanded: boolean;
  onToggle: () => void;
}

/**
 * Collapsible Top-Left Next Wave Preview Widget.
 * Fully theme-aware across all 5 palettes (including Daylight).
 */
export const NextWavePreview: React.FC<NextWavePreviewProps> = ({
  preview,
  expanded,
  onToggle,
}) => {
  const stopCanvasPropagation = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  if (!preview) {
    return (
      <div
        data-testid="final-wave-badge"
        onPointerDown={stopCanvasPropagation}
        onClick={stopCanvasPropagation}
        className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--sf-surface)]/95 border border-[var(--sf-success-border)] text-[var(--sf-success-text)] text-[11px] font-mono-num font-bold uppercase tracking-wider shadow-lg select-none"
      >
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
        <span>FINAL WAVE</span>
      </div>
    );
  }

  const waveTag = preview.isEndless
    ? `NEXT: E-W${preview.waveNumber}`
    : `NEXT: W${preview.waveNumber}`;

  return (
    <div
      data-testid="next-wave-preview"
      onPointerDown={stopCanvasPropagation}
      onMouseDown={stopCanvasPropagation}
      onClick={stopCanvasPropagation}
      className="pointer-events-auto flex flex-col items-start max-w-[260px] sm:max-w-[290px]"
    >
      {/* Collapsed / Header Toggle Pill */}
      <button
        type="button"
        tabIndex={-1}
        data-testid="next-wave-preview-toggle"
        aria-expanded={expanded}
        aria-label={`${expanded ? 'Collapse' : 'Expand'} next wave intel (${waveTag})`}
        onClick={(e) => {
          e.stopPropagation();
          e.currentTarget.blur();
          onToggle();
        }}
        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--sf-surface)]/95 hover:bg-[var(--sf-surface-hover)] border text-left shadow-lg transition-colors ${
          preview.hasBoss
            ? 'border-[var(--sf-danger-border)] text-[var(--sf-danger-text)]'
            : 'border-[var(--sf-border-strong)] text-[var(--sf-text)]'
        }`}
      >
        <span className="font-mono-num text-[11px] font-extrabold tracking-wider whitespace-nowrap">
          {waveTag}
        </span>

        {/* Mini enemy archetype color dots */}
        <span className="flex items-center gap-1" aria-hidden="true">
          {preview.enemies.slice(0, 5).map((enemy) => (
            <span
              key={enemy.enemyType}
              className="w-2 h-2 rounded-full border border-[var(--sf-border-strong)] shrink-0"
              style={{ backgroundColor: enemy.color }}
            />
          ))}
        </span>

        {preview.hasBoss && (
          <Skull
            data-testid="next-wave-boss-icon"
            className="w-3.5 h-3.5 text-[var(--sf-danger-text)] shrink-0"
            aria-label="Boss queued in next wave"
          />
        )}

        {expanded ? (
          <ChevronUp className="w-3.5 h-3.5 text-[var(--sf-text-muted)] shrink-0" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-[var(--sf-text-muted)] shrink-0" />
        )}
      </button>

      {/* Expanded Wave Intel Card */}
      {expanded && (
        <div
          data-testid="next-wave-preview-body"
          className="mt-1.5 w-[248px] sm:w-[276px] rounded-xl bg-[var(--sf-surface)]/96 border border-[var(--sf-border-strong)] shadow-2xl overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[var(--sf-border)] bg-[var(--sf-surface-2)]">
            <span className="font-display text-xs font-extrabold text-[var(--sf-text)] truncate">
              {preview.label}
            </span>
            <span className="font-mono-num text-[10px] font-bold text-[var(--sf-text-muted)] shrink-0">
              {preview.totalHostiles} hostiles
            </span>
          </div>

          <div className="divide-y divide-[var(--sf-border)] max-h-[240px] overflow-y-auto">
            {preview.enemies.map((enemy) => (
              <div
                key={enemy.enemyType}
                data-testid={`next-wave-enemy-${enemy.enemyType}`}
                className="flex items-center justify-between gap-2 px-3 py-1.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-6 h-6 rounded flex items-center justify-center shrink-0 border ${
                      enemy.isBoss
                        ? 'bg-[var(--sf-danger-soft)] border-[var(--sf-danger-border)]'
                        : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)]'
                    }`}
                  >
                    <EnemyGlyph
                      shape={enemy.shape}
                      color={enemy.color}
                      enemyId={enemy.enemyType}
                      className="w-4 h-4"
                    />
                  </div>
                  <div className="min-w-0 leading-tight">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[var(--sf-text)] truncate">
                        {enemy.name}
                      </span>
                      {enemy.isBoss && (
                        <span
                          data-testid="next-wave-boss-tag"
                          className="font-mono-num text-[9px] font-extrabold uppercase px-1 py-0.2 rounded bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] text-[var(--sf-danger-text)] shrink-0"
                        >
                          BOSS
                        </span>
                      )}
                    </div>
                    <span className="block text-[10px] text-[var(--sf-text-muted)] truncate">
                      {enemy.shortTrait}
                    </span>
                  </div>
                </div>

                <span className="font-mono-num text-xs font-extrabold text-[var(--sf-star-text)] shrink-0">
                  ×{enemy.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
