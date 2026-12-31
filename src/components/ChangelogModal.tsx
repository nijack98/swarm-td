import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Disc,
  Info,
  ScrollText,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import {
  CHANGELOG,
  CURRENT_SERIES_NAME,
  CURRENT_VERSION,
  ChangelogType,
  PRE_TRACKER_COMMIT_BASELINE,
  getTrackedPromptSummary,
  parseChangelogHighlightSegments,
} from '../config/changelog';
import {
  ROADMAP_JOURNEY_NODES,
  ROADMAP_PHASE_META,
  RoadmapFilterId,
  RoadmapJourneyNode,
  RoadmapPhase,
  filterRoadmapNodes,
  getCompactRoadmapSummary,
  getCurrentRoadmapNode,
} from '../data/roadmap';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import { ReadAllNotificationsButton } from './NotificationDot';

export interface CompactRoadmapStripProps {
  onSelectNode: (nodeId: string) => void;
  onExploreRoadmap: () => void;
  className?: string;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getPhaseStatusBadge(node: RoadmapJourneyNode): {
  label: string;
  shapeClass: string;
  toneClass: string;
  icon: React.ReactNode;
} {
  if (node.phase === 'now') {
    return {
      label: '◉ Current',
      shapeClass: 'rounded-full ring-2 ring-[var(--sf-accent)]',
      toneClass:
        'bg-[var(--sf-accent)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)]',
      icon: <Disc className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    };
  }
  if (node.phase === 'launch') {
    return {
      label: '★ 1.0 Launch',
      shapeClass: 'rounded-lg border-2',
      toneClass:
        'bg-[var(--sf-warning-soft)] border-[var(--sf-warning-border)] text-[var(--sf-star-text)]',
      icon: <Star className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    };
  }
  if (node.status === 'shipped') {
    return {
      label: '✓ Shipped',
      shapeClass: 'rounded-full',
      toneClass:
        'bg-[var(--sf-success-soft)] border-[var(--sf-success-border)] text-[var(--sf-bio-text)]',
      icon: <Check className="w-3.5 h-3.5 stroke-[2.6] shrink-0" aria-hidden="true" />,
    };
  }
  if (node.status === 'up_next' || node.status === 'in_progress') {
    return {
      label: '▸ Up Next',
      shapeClass: 'rounded-md border-2',
      toneClass:
        'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] text-[var(--sf-accent-text)]',
      icon: <ChevronRight className="w-3.5 h-3.5 stroke-[2.6] shrink-0" aria-hidden="true" />,
    };
  }
  if (node.status === 'concept') {
    return {
      label: '✦ Concept',
      shapeClass: 'rounded-lg border-dashed',
      toneClass:
        'bg-[var(--sf-surface-3)] border-[var(--sf-border-strong)] text-[var(--sf-secondary-text)]',
      icon: <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    };
  }
  return {
    label: '◇ Planned',
    shapeClass: 'rounded-md',
    toneClass:
      'bg-[var(--sf-secondary-soft)] border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]',
    icon: <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
  };
}

/**
 * Slim single-row interactive horizontal journey line:
 * `History` -> glowing `YOU ARE HERE (v0.18.3-alpha)` -> live `Up Next` stop -> `Planned` -> `Future` -> `1.0` + `Explore Roadmap`.
 */
export const CompactRoadmapStrip: React.FC<CompactRoadmapStripProps> = ({
  onSelectNode,
  onExploreRoadmap,
  className = '',
}) => {
  const summary = useMemo(
    () => getCompactRoadmapSummary(ROADMAP_JOURNEY_NODES, CURRENT_VERSION),
    []
  );

  const stops: {
    id: string;
    targetNodeId: string;
    label: string;
    sublabel?: string;
    glyph: string;
    isCurrent?: boolean;
    isNext?: boolean;
  }[] = [
    {
      id: 'history',
      targetNodeId: summary.firstHistoryNode?.id ?? summary.currentNode.id,
      label: 'History',
      sublabel: `${summary.historyCount} Eras`,
      glyph: '✓',
    },
    {
      id: 'now',
      targetNodeId: summary.currentNode.id,
      label: 'YOU ARE HERE',
      sublabel: CURRENT_VERSION,
      glyph: '◉',
      isCurrent: true,
    },
    ...(summary.nextNode
      ? [
          {
            id: 'next',
            targetNodeId: summary.nextNode.id,
            label: `Up Next: ${summary.nextNode.shortTag}`,
            sublabel: summary.nextNode.versionOrEra,
            glyph: '▸',
            isNext: true,
          },
        ]
      : []),
    {
      id: 'planned',
      targetNodeId: summary.firstPlannedNode?.id ?? summary.currentNode.id,
      label: 'Planned',
      sublabel: `${summary.plannedCount}`,
      glyph: '◇',
    },
    {
      id: 'concept',
      targetNodeId: summary.firstConceptNode?.id ?? summary.currentNode.id,
      label: 'Future',
      sublabel: `${summary.conceptCount}`,
      glyph: '✦',
    },
    {
      id: 'launch',
      targetNodeId: summary.launchNode?.id ?? summary.currentNode.id,
      label: '1.0',
      glyph: '★',
    },
  ];

  return (
    <div
      data-testid="roadmap-compact-strip"
      className={`rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] px-2.5 sm:px-3.5 py-2 flex items-center justify-between gap-2 overflow-hidden ${className}`}
    >
      <div
        role="list"
        aria-label="Swarmfront Development Journey"
        className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1 py-0.5"
      >
        {stops.map((stop, idx) => (
          <React.Fragment key={stop.id}>
            {idx > 0 && (
              <span
                aria-hidden="true"
                className="text-[var(--sf-text-muted)] text-xs font-mono-num select-none shrink-0"
              >
                →
              </span>
            )}
            <button
              type="button"
              role="listitem"
              data-testid={`roadmap-strip-stop-${stop.id}`}
              aria-current={stop.isCurrent ? 'step' : undefined}
              onClick={() => {
                getSharedAudio().unlockFromGesture();
                getSharedAudio().playSelect();
                getSharedHaptics().uiTap();
                onSelectNode(stop.targetNodeId);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 min-h-[44px] rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                stop.isCurrent
                  ? 'bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)] shadow-sm'
                  : stop.isNext
                    ? 'bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]'
                    : 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
              }`}
            >
              <span aria-hidden="true" className="font-mono-num font-extrabold">
                {stop.glyph}
              </span>
              <span>{stop.label}</span>
              {stop.sublabel && (
                <span
                  className={`font-mono-num text-[10px] font-extrabold ${
                    stop.isCurrent
                      ? 'text-[var(--sf-accent-fg)]'
                      : 'text-[var(--sf-text-muted)]'
                  }`}
                >
                  ({stop.sublabel})
                </span>
              )}
            </button>
          </React.Fragment>
        ))}
      </div>

      <button
        type="button"
        data-testid="explore-roadmap-btn"
        onClick={() => {
          getSharedAudio().unlockFromGesture();
          getSharedAudio().playMenuTab();
          getSharedHaptics().uiTap();
          onExploreRoadmap();
        }}
        className="inline-flex items-center gap-1 px-3 min-h-[44px] rounded-xl bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-xs font-extrabold text-[var(--sf-text)] whitespace-nowrap shrink-0 transition-colors"
      >
        <Compass className="w-3.5 h-3.5 text-[var(--sf-accent-text)] shrink-0" />
        <span className="hidden sm:inline">Explore Roadmap</span>
        <span className="sm:hidden">Explore</span>
      </button>
    </div>
  );
};

interface ChangelogModalProps {
  inMatch: boolean;
  initialPane?: 'changelog' | 'roadmap';
  initialRoadmapNodeId?: string | null;
  totalUnreadCount?: number;
  onMarkAllRead?: () => void;
  onClose: () => void;
}

const TYPE_BADGE_STYLES: Record<ChangelogType, string> = {
  Major:
    'bg-[var(--sf-warning-soft)] border-[var(--sf-warning-border)] text-[var(--sf-warning-text)]',
  Update:
    'bg-[var(--sf-log-system-soft)] border-[var(--sf-log-system-border)] text-[var(--sf-log-system)]',
  Fix:
    'bg-[var(--sf-success-soft)] border-[var(--sf-success-border)] text-[var(--sf-success-text)]',
};

const FILTER_OPTIONS: { id: RoadmapFilterId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'shipped', label: 'Shipped' },
  { id: 'up_next', label: 'Up Next' },
  { id: 'planned', label: 'Planned' },
  { id: 'concept', label: 'Concepts' },
];

const HighlightedBullet: React.FC<{ text: string }> = ({ text }) => {
  const segments = parseChangelogHighlightSegments(text);
  return (
    <li>
      {segments.map((seg, i) => {
        if (seg.tone === 'combat') {
          return (
            <strong
              key={i}
              data-highlight="combat"
              className="font-bold text-[var(--sf-log-combat)]"
            >
              {seg.text}
            </strong>
          );
        }
        if (seg.tone === 'system') {
          return (
            <strong
              key={i}
              data-highlight="system"
              className="font-bold text-[var(--sf-log-system)]"
            >
              {seg.text}
            </strong>
          );
        }
        return <React.Fragment key={i}>{seg.text}</React.Fragment>;
      })}
    </li>
  );
};

/**
 * Interactive Update Log & Dynamic Journey Roadmap Modal (`v0.18.3-alpha`).
 * - Slim Compact Journey Strip (`History -> YOU ARE HERE -> Up Next -> Planned -> Future -> 1.0`).
 * - Horizontally scrollable timeline track with phase dividers, non-color shapes + icons + labels,
 *   auto-scroll to `YOU ARE HERE`, filter chips, detail card, `<- Prev` / `Next ->` steppers,
 *   and full keyboard navigation (`ArrowLeft`/`ArrowRight`, `Enter`/`Space`, `Escape`, focus trap/restore).
 */
export const ChangelogModal: React.FC<ChangelogModalProps> = ({
  initialPane = 'changelog',
  initialRoadmapNodeId = null,
  totalUnreadCount = 0,
  onMarkAllRead,
  onClose,
}) => {
  const currentNode = useMemo(
    () => getCurrentRoadmapNode(ROADMAP_JOURNEY_NODES, CURRENT_VERSION),
    []
  );
  const trackedPromptSummary = useMemo(
    () => getTrackedPromptSummary(CHANGELOG),
    []
  );

  const [activePane, setActivePane] = useState<'changelog' | 'roadmap'>(() =>
    initialRoadmapNodeId ? 'roadmap' : initialPane
  );
  const [aiInfoExpanded, setAiInfoExpanded] = useState(true);
  const [activeFilter, setActiveFilter] = useState<RoadmapFilterId>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    () => initialRoadmapNodeId ?? currentNode.id
  );

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const nodeButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    setActivePane(initialRoadmapNodeId ? 'roadmap' : initialPane);
    if (initialRoadmapNodeId) {
      setActiveFilter('all');
      setSelectedNodeId(initialRoadmapNodeId);
    }
  }, [initialPane, initialRoadmapNodeId]);

  const visibleNodes = useMemo(
    () => filterRoadmapNodes(activeFilter, ROADMAP_JOURNEY_NODES),
    [activeFilter]
  );

  const selectedIndex = useMemo(() => {
    const idx = visibleNodes.findIndex((n) => n.id === selectedNodeId);
    return idx >= 0 ? idx : 0;
  }, [visibleNodes, selectedNodeId]);

  const selectedNode = visibleNodes[selectedIndex] ?? currentNode;

  const scrollNodeIntoTrackView = useCallback((nodeId: string, focusButton = false) => {
    const btn = nodeButtonRefs.current[nodeId];
    if (!btn) return;
    if (typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
    if (focusButton) {
      btn.focus();
    }
  }, []);

  // Auto-scroll `YOU ARE HERE` (or selected stop) into view whenever Roadmap pane opens
  useEffect(() => {
    if (activePane !== 'roadmap') return;
    const timer = window.setTimeout(() => {
      scrollNodeIntoTrackView(selectedNode.id, false);
    }, 30);
    return () => window.clearTimeout(timer);
  }, [activePane, selectedNode.id, scrollNodeIntoTrackView]);

  // Modal Escape key, focus trap, and focus restoration
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const prevFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (prevFocus && typeof prevFocus.focus === 'function') {
        prevFocus.focus();
      }
    };
  }, [onClose]);

  const handleStep = (delta: -1 | 1, moveFocus = false) => {
    if (visibleNodes.length === 0) return;
    const nextIdx = Math.max(
      0,
      Math.min(visibleNodes.length - 1, selectedIndex + delta)
    );
    const nextNode = visibleNodes[nextIdx];
    if (!nextNode || nextNode.id === selectedNode.id) return;
    getSharedAudio().unlockFromGesture();
    getSharedAudio().playSelect();
    getSharedHaptics().uiTap();
    setSelectedNodeId(nextNode.id);
    scrollNodeIntoTrackView(nextNode.id, moveFocus);
  };

  const handleTrackKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (idx + 1 < visibleNodes.length) {
        const next = visibleNodes[idx + 1];
        setSelectedNodeId(next.id);
        scrollNodeIntoTrackView(next.id, true);
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (idx - 1 >= 0) {
        const prev = visibleNodes[idx - 1];
        setSelectedNodeId(prev.id);
        scrollNodeIntoTrackView(prev.id, true);
      }
    }
  };

  const openRoadmapAtNode = (nodeId: string) => {
    setActiveFilter('all');
    setSelectedNodeId(nodeId);
    setActivePane('roadmap');
  };

  const selectedBadge = getPhaseStatusBadge(selectedNode);

  return (
    <div
      data-testid="changelog-modal"
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
      }}
      className="fixed inset-0 z-50 flex items-center justify-center px-2.5 sm:px-5 bg-[var(--sf-backdrop)]"
      role="dialog"
      aria-modal="true"
      aria-label="Update Log and Roadmap"
    >
      <div
        ref={dialogRef}
        className="w-full max-w-5xl max-h-[92dvh] flex flex-col bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] rounded-2xl shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-3.5 sm:px-5 py-3 bg-[var(--sf-surface-2)] border-b border-[var(--sf-border)] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <ScrollText className="w-5 h-5 text-[var(--sf-log-system)] shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-[var(--sf-text)] leading-tight">
                  Update Log &amp; Journey Roadmap
                </h2>
                <span
                  data-testid="changelog-version-pill"
                  data-series={CURRENT_SERIES_NAME}
                  className="sf-series-badge font-mono-num text-[11px] font-bold text-[var(--sf-accent-text)] border rounded-full px-2.5 py-0.5"
                >
                  {CURRENT_VERSION} · {CURRENT_SERIES_NAME}
                </span>
              </div>
              <p className="text-xs text-[var(--sf-text-muted)]">
                {CHANGELOG.length} builds · {ROADMAP_JOURNEY_NODES.length} journey stops
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onMarkAllRead && totalUnreadCount > 0 && (
              <ReadAllNotificationsButton
                unseenCount={totalUnreadCount}
                onReadAll={onMarkAllRead}
                testId="read-all-updates-btn"
              />
            )}
            <button
              type="button"
              data-testid="close-changelog-btn"
              onClick={onClose}
              aria-label="Close Update Log"
              className="w-12 h-12 flex items-center justify-center rounded-xl bg-[var(--sf-surface-3)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text)] transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Unified View Switcher (`Updates` | `Interactive Roadmap` — 48px+ touch targets on both mobile & desktop) */}
        <div
          role="tablist"
          aria-label="Changelog and Roadmap View"
          className="grid grid-cols-2 gap-1.5 p-2 bg-[var(--sf-surface-2)] border-b border-[var(--sf-border)] shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activePane === 'changelog'}
            data-testid="mobile-tab-changelog"
            onClick={() => {
              getSharedAudio().unlockFromGesture();
              getSharedAudio().playMenuTab();
              getSharedHaptics().uiTap();
              setActivePane('changelog');
            }}
            className={`min-h-[48px] rounded-xl font-display text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 border transition-colors ${
              activePane === 'changelog'
                ? 'bg-[var(--sf-accent)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                : 'bg-[var(--sf-surface)] border-[var(--sf-border)] text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
            }`}
          >
            <ScrollText className="w-4 h-4 shrink-0" />
            <span>Updates ({CHANGELOG.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activePane === 'roadmap'}
            data-testid="mobile-tab-roadmap"
            onClick={() => {
              getSharedAudio().unlockFromGesture();
              getSharedAudio().playMenuTab();
              getSharedHaptics().uiTap();
              setActivePane('roadmap');
            }}
            className={`min-h-[48px] rounded-xl font-display text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 border transition-colors ${
              activePane === 'roadmap'
                ? 'bg-[var(--sf-accent)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                : 'bg-[var(--sf-surface)] border-[var(--sf-border)] text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
            }`}
          >
            <Compass className="w-4 h-4 shrink-0" />
            <span>Journey Roadmap ({ROADMAP_JOURNEY_NODES.length})</span>
          </button>
        </div>

        {/* Body */}
        {activePane === 'changelog' ? (
          <div
            data-testid="changelog-scroll-body"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-5 space-y-3"
          >
            {/* Slim Horizontal Journey Line right at the top of Updates */}
            <CompactRoadmapStrip
              onSelectNode={openRoadmapAtNode}
              onExploreRoadmap={() => openRoadmapAtNode(currentNode.id)}
            />

            {/* Compact Inline Colour Legend */}
            <div
              data-testid="changelog-color-legend"
              className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-3 py-2 rounded-lg bg-[var(--sf-surface-2)] border border-[var(--sf-border)] text-[11px] font-mono-num text-[var(--sf-text-muted)]"
            >
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full bg-[var(--sf-log-combat)] shrink-0"
                />
                <span className="font-bold text-[var(--sf-log-combat)]">Red</span>
                <span>= Combat/Turret</span>
              </span>
              <span aria-hidden="true" className="text-[var(--sf-text-muted)]">
                ·
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full bg-[var(--sf-log-system)] shrink-0"
                />
                <span className="font-bold text-[var(--sf-log-system)]">Blue</span>
                <span>= System Fix</span>
              </span>
            </div>

            {/* Compact AI Transparency & Prompt-Count Panel (How Swarmfront Is Built) */}
            <section
              data-testid="ai-transparency-panel"
              aria-label="How Swarmfront Is Built"
              className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-2)] overflow-hidden"
            >
              <button
                type="button"
                data-testid="ai-transparency-toggle"
                aria-expanded={aiInfoExpanded}
                onClick={() => {
                  getSharedAudio().unlockFromGesture();
                  getSharedAudio().playMenuToggle(!aiInfoExpanded);
                  getSharedHaptics().uiTap();
                  setAiInfoExpanded((prev) => !prev);
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--sf-surface-hover)] transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Info className="w-4 h-4 text-[var(--sf-secondary-text)] shrink-0" aria-hidden="true" />
                  <span className="font-display text-sm sm:text-base font-bold uppercase tracking-wide text-[var(--sf-text)] truncate">
                    How Swarmfront Is Built
                  </span>
                  <span
                    data-testid="ai-tracked-prompt-pill"
                    className="font-mono-num text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border border-[var(--sf-secondary-border)] bg-[var(--sf-secondary-soft)] text-[var(--sf-secondary-text)] shrink-0 whitespace-nowrap"
                  >
                    {trackedPromptSummary.totalTrackedPrompts} tracked prompt{trackedPromptSummary.totalTrackedPrompts === 1 ? '' : 's'}
                  </span>
                </div>
                {aiInfoExpanded ? (
                  <ChevronDown className="w-4 h-4 text-[var(--sf-text-muted)] shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-[var(--sf-text-muted)] shrink-0" aria-hidden="true" />
                )}
              </button>

              {aiInfoExpanded && (
                <div className="px-3.5 pb-3.5 pt-1 border-t border-[var(--sf-border)] space-y-2 text-xs text-[var(--sf-text-secondary)] leading-relaxed">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2.5">
                      <div className="text-[10px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-secondary-text)] mb-0.5">
                        AI-Assisted
                      </div>
                      <p className="text-[11px] sm:text-xs text-[var(--sf-text-secondary)] leading-snug">
                        Coding/iteration assistants, the 25-track Suno MP3 soundtrack, and drafting/research.
                      </p>
                    </div>
                    <div className="rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2.5">
                      <div className="text-[10px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-accent-text)] mb-0.5">
                        Human-Led
                      </div>
                      <p className="text-[11px] sm:text-xs text-[var(--sf-text-secondary)] leading-snug">
                        Game direction, design decisions, balance rules, playtesting, and QA.
                      </p>
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] px-2.5 py-2 text-[11px] text-[var(--sf-text-muted)] space-y-1">
                    <div>
                      <span className="font-mono-num font-bold text-[var(--sf-text)]">
                        Tracked prompts since tracking began:
                      </span>{' '}
                      <span className="font-mono-num text-[var(--sf-secondary-text)] font-bold">
                        {trackedPromptSummary.totalTrackedPrompts}
                      </span>{' '}
                      logged across{' '}
                      <span className="font-mono-num text-[var(--sf-text)]">
                        {trackedPromptSummary.trackedVersions}
                      </span>{' '}
                      {trackedPromptSummary.trackedVersions === 1 ? 'version' : 'versions'}.
                    </div>
                    <div>
                      <span className="font-mono-num font-bold text-[var(--sf-text)]">
                        Verified pre-tracker baseline:
                      </span>{' '}
                      <span className="font-mono-num">{PRE_TRACKER_COMMIT_BASELINE}</span> — Git commits are tracked separately from exact prompt counts.
                    </div>
                  </div>
                </div>
              )}
            </section>

            {CHANGELOG.map((entry, idx) => (
              <section
                key={entry.version}
                data-testid={`changelog-entry-${entry.version}`}
                className={`rounded-xl border p-3.5 sm:p-4 ${
                  idx === 0
                    ? 'bg-[var(--sf-surface-2)] border-[var(--sf-accent-border)]'
                    : 'bg-[var(--sf-surface-2)]/70 border-[var(--sf-border)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono-num text-sm font-bold text-[var(--sf-text)]">
                      {entry.version}
                    </span>
                    <span
                      className={`text-[10px] font-mono-num font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${TYPE_BADGE_STYLES[entry.type]}`}
                    >
                      {entry.type}
                    </span>
                    <span className="text-[10px] font-mono-num uppercase tracking-wider text-[var(--sf-text-muted)] bg-[var(--sf-surface-3)] border border-[var(--sf-border)] px-1.5 py-0.5 rounded">
                      {entry.stage}
                    </span>
                    {typeof entry.promptCount === 'number' && (
                      <span
                        data-testid={`changelog-prompts-${entry.version}`}
                        className="text-[10px] font-mono-num font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border border-[var(--sf-secondary-border)] bg-[var(--sf-secondary-soft)] text-[var(--sf-secondary-text)]"
                      >
                        {entry.promptCount} prompt{entry.promptCount === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>
                  {idx === 0 && (
                    <span className="text-[10px] font-mono-num font-bold uppercase tracking-wider text-[var(--sf-accent-text)]">
                      Current Build
                    </span>
                  )}
                </div>

                <h3 className="font-display text-base sm:text-lg font-bold text-[var(--sf-text)] leading-snug mb-2">
                  {entry.title}
                </h3>

                <ul className="space-y-1.5 text-xs sm:text-[13px] text-[var(--sf-text-secondary)] leading-relaxed pl-4 list-disc marker:text-[var(--sf-text-muted)]">
                  {entry.changes.map((line, lineIdx) => (
                    <HighlightedBullet key={lineIdx} text={line} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <div
            data-testid="roadmap-journey-panel"
            aria-label="Interactive Development Roadmap"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-5 space-y-3.5"
          >
            {/* Filter Chips + Jump to `YOU ARE HERE` */}
            <div
              data-testid="roadmap-filter-bar"
              className="flex items-center justify-between gap-2 flex-wrap"
            >
              <div className="flex items-center gap-1.5 flex-wrap">
                {FILTER_OPTIONS.map((opt) => {
                  const isSelected = activeFilter === opt.id;
                  const count = filterRoadmapNodes(opt.id, ROADMAP_JOURNEY_NODES).length;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`roadmap-filter-${opt.id}`}
                      aria-pressed={isSelected}
                      onClick={() => {
                        getSharedAudio().unlockFromGesture();
                        getSharedAudio().playSelect();
                        getSharedHaptics().uiTap();
                        setActiveFilter(opt.id);
                        const nextList = filterRoadmapNodes(
                          opt.id,
                          ROADMAP_JOURNEY_NODES
                        );
                        if (
                          nextList.length > 0 &&
                          !nextList.some((n) => n.id === selectedNodeId)
                        ) {
                          const preferNow = nextList.find((n) => n.id === currentNode.id);
                          setSelectedNodeId((preferNow ?? nextList[0]).id);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-xl border text-xs font-extrabold transition-colors ${
                        isSelected
                          ? 'bg-[var(--sf-accent)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                          : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span
                        className={`font-mono-num text-[10px] ${
                          isSelected
                            ? 'text-[var(--sf-accent-fg)]'
                            : 'text-[var(--sf-text-muted)]'
                        }`}
                      >
                        ({count})
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                data-testid="roadmap-jump-here-btn"
                onClick={() => {
                  getSharedAudio().unlockFromGesture();
                  getSharedAudio().playSelect();
                  getSharedHaptics().uiTap();
                  setActiveFilter('all');
                  setSelectedNodeId(currentNode.id);
                  window.setTimeout(() => {
                    scrollNodeIntoTrackView(currentNode.id, true);
                  }, 20);
                }}
                className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-xl bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-accent-border)] text-xs font-mono-num font-extrabold text-[var(--sf-accent-text)] transition-colors"
              >
                <span aria-hidden="true">◉</span>
                <span>YOU ARE HERE ({CURRENT_VERSION})</span>
              </button>
            </div>

            {/* Horizontally Scrollable Timeline Track with Phase Dividers & Non-Color Shapes/Icons */}
            <div className="rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-2.5 sm:p-3">
              <div
                data-testid="roadmap-timeline-track"
                role="list"
                aria-label="Roadmap Timeline Stops (Use Left and Right Arrow keys to move along the track)"
                className="flex items-stretch gap-2 overflow-x-auto pb-1.5 pt-0.5"
              >
                {visibleNodes.map((node, idx) => {
                  const prevPhase: RoadmapPhase | null =
                    idx > 0 ? visibleNodes[idx - 1].phase : null;
                  const showPhaseDivider = node.phase !== prevPhase;
                  const isSelected = node.id === selectedNode.id;
                  const isCurrentHere = node.id === currentNode.id;
                  const badge = getPhaseStatusBadge(node);

                  return (
                    <React.Fragment key={node.id}>
                      {showPhaseDivider && (
                        <div
                          aria-hidden="true"
                          className="flex flex-col justify-center px-2 border-l-2 border-[var(--sf-border-strong)] shrink-0 select-none"
                        >
                          <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-text-muted)]">
                            {ROADMAP_PHASE_META[node.phase].glyph}{' '}
                            {ROADMAP_PHASE_META[node.phase].label}
                          </span>
                        </div>
                      )}
                      <button
                        ref={(el) => {
                          nodeButtonRefs.current[node.id] = el;
                        }}
                        type="button"
                        role="listitem"
                        data-testid={`roadmap-node-${node.id}`}
                        data-phase={node.phase}
                        data-status={node.status}
                        aria-current={isCurrentHere ? 'step' : undefined}
                        aria-pressed={isSelected}
                        onKeyDown={(e) => handleTrackKeyDown(e, idx)}
                        onClick={() => {
                          getSharedAudio().unlockFromGesture();
                          getSharedAudio().playSelect();
                          getSharedHaptics().uiTap();
                          setSelectedNodeId(node.id);
                          scrollNodeIntoTrackView(node.id, false);
                        }}
                        className={`relative flex flex-col justify-between gap-1.5 p-2.5 min-w-[164px] max-w-[196px] min-h-[82px] rounded-xl border text-left shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[var(--sf-surface)] border-2 border-[var(--sf-accent)] shadow-md'
                            : isCurrentHere
                              ? 'bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] hover:bg-[var(--sf-surface-hover)]'
                              : 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 border font-mono-num text-[9.5px] font-extrabold ${badge.shapeClass} ${badge.toneClass}`}
                          >
                            {badge.icon}
                            <span>{badge.label}</span>
                          </span>
                          {isCurrentHere && (
                            <span className="px-1.5 py-0.5 rounded bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] font-mono-num text-[9px] font-extrabold uppercase">
                              HERE
                            </span>
                          )}
                        </div>
                        <div>
                          <div className="font-display text-sm font-bold text-[var(--sf-text)] leading-tight truncate">
                            {node.shortTag}
                          </div>
                          <div className="font-mono-num text-[10px] font-semibold text-[var(--sf-text-muted)] truncate mt-0.5">
                            {node.versionOrEra}
                          </div>
                        </div>
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            {/* Selected Stop Detail Card + Prev / Next Steppers */}
            <article
              data-testid="roadmap-detail-card"
              aria-live="polite"
              className="rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-3.5 sm:p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 border font-mono-num text-xs font-extrabold ${selectedBadge.shapeClass} ${selectedBadge.toneClass}`}
                    >
                      {selectedBadge.icon}
                      <span>{selectedBadge.label}</span>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] font-mono-num text-xs font-bold text-[var(--sf-text)]">
                      {selectedNode.versionOrEra}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-[var(--sf-surface-3)] border border-[var(--sf-border)] font-mono-num text-[11px] font-bold uppercase tracking-wider text-[var(--sf-text-secondary)]">
                      {selectedNode.category}
                    </span>
                    {selectedNode.id === currentNode.id && (
                      <span
                        data-testid="roadmap-detail-you-are-here"
                        className="px-2.5 py-0.5 rounded-full bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] font-mono-num text-[11px] font-extrabold uppercase tracking-wider"
                      >
                        ◉ YOU ARE HERE
                      </span>
                    )}
                    {selectedNode.progressNote && (
                      <span className="text-xs font-semibold text-[var(--sf-bio-text)]">
                        · {selectedNode.progressNote}
                      </span>
                    )}
                  </div>

                  <h3
                    data-testid="roadmap-detail-title"
                    className="font-display text-xl sm:text-2xl font-extrabold text-[var(--sf-text)] leading-tight"
                  >
                    {selectedNode.title}
                  </h3>
                </div>

                {/* Prev / Next Steppers */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="roadmap-prev-btn"
                    disabled={selectedIndex <= 0}
                    aria-label="Previous roadmap stop"
                    onClick={() => handleStep(-1, false)}
                    className={`inline-flex items-center gap-1 px-3 min-h-[44px] rounded-xl border font-display text-xs sm:text-sm font-bold uppercase tracking-wide transition-colors ${
                      selectedIndex > 0
                        ? 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-text)]'
                        : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-muted)] opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                    <span>Prev</span>
                  </button>
                  <span className="font-mono-num text-xs font-bold text-[var(--sf-text-muted)] px-1">
                    {selectedIndex + 1}/{visibleNodes.length}
                  </span>
                  <button
                    type="button"
                    data-testid="roadmap-next-btn"
                    disabled={selectedIndex >= visibleNodes.length - 1}
                    aria-label="Next roadmap stop"
                    onClick={() => handleStep(1, false)}
                    className={`inline-flex items-center gap-1 px-3 min-h-[44px] rounded-xl border font-display text-xs sm:text-sm font-bold uppercase tracking-wide transition-colors ${
                      selectedIndex < visibleNodes.length - 1
                        ? 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-text)]'
                        : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-muted)] opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <span>Next</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
              </div>

              <p className="text-sm text-[var(--sf-text-secondary)] leading-relaxed">
                {selectedNode.summary}
              </p>

              <ul className="space-y-1.5 text-xs sm:text-sm text-[var(--sf-text)] leading-relaxed pl-4 list-disc marker:text-[var(--sf-accent-text)]">
                {selectedNode.bullets.map((bullet, bIdx) => (
                  <li key={bIdx}>{bullet}</li>
                ))}
              </ul>
            </article>
          </div>
        )}
      </div>
    </div>
  );
};
