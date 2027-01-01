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
  List,
  Lock,
  Radar,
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
import { buildRoadmapRadarGraph } from '../data/radarGraph';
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
import {
  RadarCrosshairBrackets,
  prefersReducedMotion,
  triggerRadarFeedback,
  useDecryptReveal,
} from './WarRoomRadarKit';

export interface CompactRoadmapStripProps {
  onSelectNode: (nodeId: string) => void;
  onExploreRoadmap: () => void;
  className?: string;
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
 * Clean unclipped Deployment Zones Mini-Radar Strip:
 * Live pulsing `YOU ARE HERE` beacon tethered via glowing dashed SVG supply line
 * to the immediate `Up Next` beacon, plus `Explore Roadmap` CTA.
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

  return (
    <div
      data-testid="roadmap-compact-strip"
      className={`relative rounded-xl border border-[var(--sf-border-strong)] sf-radar-grid px-2.5 sm:px-3.5 py-2 flex items-center justify-between gap-2 overflow-hidden ${className}`}
    >
      {/* Subtle sweeping radar band */}
      <div
        aria-hidden="true"
        className="sf-radar-sweep absolute inset-y-0 left-0 w-1/3 pointer-events-none"
      />

      <div
        role="list"
        aria-label="Swarmfront Tactical Roadmap Radar"
        className="relative z-[1] flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 overflow-x-auto no-scrollbar"
      >
        {/* Current live beacon */}
        <button
          type="button"
          role="listitem"
          data-testid="roadmap-strip-stop-now"
          aria-current="step"
          onClick={() => {
            triggerRadarFeedback();
            onSelectNode(summary.currentNode.id);
          }}
          className="group relative inline-flex items-center gap-2 px-2.5 min-h-[48px] rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] border border-[var(--sf-accent)] text-[var(--sf-accent-fg)] shadow-sm transition-colors shrink-0"
        >
          <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
            <span className="sf-radar-ping absolute inline-flex h-full w-full rounded-full bg-[var(--sf-accent-fg)] opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-[var(--sf-accent-fg)]" />
          </span>
          <span className="flex flex-col items-start leading-tight text-left">
            <span className="font-mono-num text-[9.5px] font-extrabold uppercase tracking-wider opacity-90">
              YOU ARE HERE
            </span>
            <span className="font-mono-num text-[11px] font-extrabold whitespace-nowrap">
              {CURRENT_VERSION}
            </span>
          </span>
        </button>

        {/* Glowing dashed SVG supply-line tether */}
        {summary.nextNode && (
          <svg
            aria-hidden="true"
            viewBox="0 0 36 12"
            className="w-6 sm:w-9 h-3 shrink-0 overflow-visible"
          >
            <line
              x1="0"
              y1="6"
              x2="36"
              y2="6"
              stroke="var(--sf-accent)"
              strokeWidth="2"
              strokeDasharray="5 4"
              strokeLinecap="round"
              className="sf-radar-dash-flow"
            />
            <polygon points="36,6 30,2.5 30,9.5" fill="var(--sf-accent)" />
          </svg>
        )}

        {/* Immediate Up Next beacon */}
        {summary.nextNode && (
          <button
            type="button"
            role="listitem"
            data-testid="roadmap-strip-stop-next"
            onClick={() => {
              triggerRadarFeedback();
              onSelectNode(summary.nextNode!.id);
            }}
            className="inline-flex items-center gap-2 px-2.5 min-h-[48px] rounded-xl bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-accent-border)] text-[var(--sf-text)] transition-colors shrink-0 min-w-0"
          >
            <Lock
              className="w-3.5 h-3.5 text-[var(--sf-accent-text)] shrink-0"
              aria-hidden="true"
            />
            <span className="flex flex-col items-start leading-tight text-left">
              <span className="font-mono-num text-[9.5px] font-extrabold uppercase tracking-wider text-[var(--sf-accent-text)]">
                Up Next · {summary.nextNode.versionOrEra}
              </span>
              <span className="font-display text-xs sm:text-sm font-bold whitespace-nowrap">
                {summary.nextNode.shortTag}
              </span>
            </span>
          </button>
        )}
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
        className="relative z-[1] inline-flex items-center gap-1.5 px-3 min-h-[48px] rounded-xl bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-xs font-extrabold text-[var(--sf-text)] whitespace-nowrap shrink-0 transition-colors"
      >
        <Radar className="w-4 h-4 text-[var(--sf-accent-text)] shrink-0" aria-hidden="true" />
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
 * Interactive Update Log & War-Room Tactical Radar Roadmap Modal (`v0.18.12-alpha`).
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
  const [viewMode, setViewMode] = useState<'radar' | 'list'>('radar');
  const [aiInfoExpanded, setAiInfoExpanded] = useState(true);
  const [activeFilter, setActiveFilter] = useState<RoadmapFilterId>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    () => initialRoadmapNodeId ?? currentNode.id
  );
  const [detailDismissed, setDetailDismissed] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const radarViewportRef = useRef<HTMLDivElement | null>(null);
  const nodeButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Pointer drag + inertial momentum state (cleaned up on unmount)
  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startScrollLeft: number;
    lastX: number;
    lastTime: number;
    velocity: number;
    rafId: number | null;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startScrollLeft: 0,
    lastX: 0,
    lastTime: 0,
    velocity: 0,
    rafId: null,
  });

  useEffect(() => {
    setActivePane(initialRoadmapNodeId ? 'roadmap' : initialPane);
    if (initialRoadmapNodeId) {
      setActiveFilter('all');
      setSelectedNodeId(initialRoadmapNodeId);
      setDetailDismissed(false);
    }
  }, [initialPane, initialRoadmapNodeId]);

  useEffect(() => {
    const state = dragStateRef.current;
    return () => {
      if (state.rafId !== null) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
    };
  }, []);

  const visibleNodes = useMemo(
    () => filterRoadmapNodes(activeFilter, ROADMAP_JOURNEY_NODES),
    [activeFilter]
  );

  const radarGraph = useMemo(
    () => buildRoadmapRadarGraph(visibleNodes, CURRENT_VERSION),
    [visibleNodes]
  );

  const selectedIndex = useMemo(() => {
    const idx = visibleNodes.findIndex((n) => n.id === selectedNodeId);
    return idx >= 0 ? idx : 0;
  }, [visibleNodes, selectedNodeId]);

  const selectedNode = visibleNodes[selectedIndex] ?? currentNode;
  const selectedRadarNode = radarGraph.nodes[selectedIndex] ?? radarGraph.nodes[0] ?? null;

  const decryptedTitle = useDecryptReveal(selectedNode.title, selectedNode.id);

  const stopInertia = useCallback(() => {
    if (dragStateRef.current.rafId !== null) {
      window.cancelAnimationFrame(dragStateRef.current.rafId);
      dragStateRef.current.rafId = null;
    }
  }, []);

  const centerNodeInViewport = useCallback(
    (nodeId: string, focusButton = false) => {
      if (viewMode === 'radar') {
        const vp = radarViewportRef.current;
        const target = radarGraph.nodes.find((n) => n.id === nodeId);
        if (vp && target) {
          const nextLeft = Math.max(0, target.x - vp.clientWidth * 0.5);
          if (typeof vp.scrollTo === 'function') {
            vp.scrollTo({
              left: nextLeft,
              behavior: prefersReducedMotion() ? 'auto' : 'smooth',
            });
          } else {
            vp.scrollLeft = nextLeft;
          }
        }
        if (focusButton) {
          nodeButtonRefs.current[nodeId]?.focus();
        }
        return;
      }

      const btn = nodeButtonRefs.current[nodeId];
      if (!btn) return;
      if (typeof btn.scrollIntoView === 'function') {
        btn.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'nearest',
        });
      }
      if (focusButton) {
        btn.focus();
      }
    },
    [viewMode, radarGraph.nodes]
  );

  // Auto-center selected beacon whenever Roadmap opens or switches view mode
  useEffect(() => {
    if (activePane !== 'roadmap') return;
    const timer = window.setTimeout(() => {
      centerNodeInViewport(selectedNode.id, false);
    }, 35);
    return () => window.clearTimeout(timer);
  }, [activePane, viewMode, selectedNode.id, centerNodeInViewport]);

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

  const handleRadarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const vp = radarViewportRef.current;
    if (!vp) return;
    stopInertia();
    dragStateRef.current.active = true;
    dragStateRef.current.moved = false;
    dragStateRef.current.startX = e.clientX;
    dragStateRef.current.startScrollLeft = vp.scrollLeft;
    dragStateRef.current.lastX = e.clientX;
    dragStateRef.current.lastTime = performance.now();
    dragStateRef.current.velocity = 0;
  };

  const handleRadarPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds.active) return;
    const vp = radarViewportRef.current;
    if (!vp) return;
    const dx = e.clientX - ds.startX;
    if (Math.abs(dx) > 6) {
      ds.moved = true;
    }
    vp.scrollLeft = ds.startScrollLeft - dx;
    const now = performance.now();
    const dt = Math.max(1, now - ds.lastTime);
    const instantVel = (ds.lastX - e.clientX) / dt;
    ds.velocity = ds.velocity * 0.4 + instantVel * 0.6;
    ds.lastX = e.clientX;
    ds.lastTime = now;
  };

  const handleRadarPointerUp = () => {
    const ds = dragStateRef.current;
    if (!ds.active) return;
    ds.active = false;

    const vp = radarViewportRef.current;
    if (!vp || prefersReducedMotion() || Math.abs(ds.velocity) < 0.08) {
      return;
    }

    let velocity = ds.velocity * 16; // px per ~16ms frame
    const step = () => {
      if (!radarViewportRef.current || Math.abs(velocity) < 0.35) {
        dragStateRef.current.rafId = null;
        return;
      }
      radarViewportRef.current.scrollLeft += velocity;
      velocity *= 0.92;
      dragStateRef.current.rafId = window.requestAnimationFrame(step);
    };
    ds.rafId = window.requestAnimationFrame(step);
  };

  const handleRadarWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const vp = radarViewportRef.current;
    if (!vp) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      stopInertia();
      vp.scrollLeft += e.deltaY;
    }
  };

  const selectRoadmapNode = (nodeId: string, moveFocus = false) => {
    setDetailDismissed(false);
    if (nodeId !== selectedNode.id) {
      triggerRadarFeedback();
      setSelectedNodeId(nodeId);
    }
    centerNodeInViewport(nodeId, moveFocus);
  };

  const handleStep = (delta: -1 | 1, moveFocus = false) => {
    if (visibleNodes.length === 0) return;
    const nextIdx = Math.max(
      0,
      Math.min(visibleNodes.length - 1, selectedIndex + delta)
    );
    const nextNode = visibleNodes[nextIdx];
    if (!nextNode) return;
    selectRoadmapNode(nextNode.id, moveFocus);
  };

  const handleTrackKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (idx + 1 < visibleNodes.length) {
        const next = visibleNodes[idx + 1];
        selectRoadmapNode(next.id, true);
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (idx - 1 >= 0) {
        const prev = visibleNodes[idx - 1];
        selectRoadmapNode(prev.id, true);
      }
    }
  };

  const openRoadmapAtNode = (nodeId: string) => {
    setActiveFilter('all');
    setSelectedNodeId(nodeId);
    setDetailDismissed(false);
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

        {/* Unified View Switcher */}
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
            <Radar className="w-4 h-4 shrink-0" />
            <span>Journey Roadmap ({ROADMAP_JOURNEY_NODES.length})</span>
          </button>
        </div>

        {/* Body */}
        {activePane === 'changelog' ? (
          <div
            data-testid="changelog-scroll-body"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-5 space-y-3"
          >
            {/* War-Room Mini-Radar Strip right at the top of Updates */}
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

            {/* Compact AI Transparency & Prompt-Count Panel */}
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
            {/* Top Controls: View Mode Toggle (Radar Map / List View) + Jump to YOU ARE HERE */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Roadmap view mode"
                className="inline-flex items-center gap-1 p-1 rounded-xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)]"
              >
                <button
                  type="button"
                  data-testid="roadmap-view-radar-btn"
                  aria-pressed={viewMode === 'radar'}
                  onClick={() => {
                    triggerRadarFeedback();
                    setViewMode('radar');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 min-h-[48px] rounded-lg text-xs font-extrabold uppercase tracking-wider transition-colors ${
                    viewMode === 'radar'
                      ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                      : 'text-[var(--sf-text-secondary)] hover:bg-[var(--sf-surface-hover)]'
                  }`}
                >
                  <Radar className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Radar Map</span>
                </button>
                <button
                  type="button"
                  data-testid="roadmap-view-list-btn"
                  aria-pressed={viewMode === 'list'}
                  onClick={() => {
                    triggerRadarFeedback();
                    setViewMode('list');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 min-h-[48px] rounded-lg text-xs font-extrabold uppercase tracking-wider transition-colors ${
                    viewMode === 'list'
                      ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                      : 'text-[var(--sf-text-secondary)] hover:bg-[var(--sf-surface-hover)]'
                  }`}
                >
                  <List className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>List View</span>
                </button>
              </div>

              <button
                type="button"
                data-testid="roadmap-jump-here-btn"
                onClick={() => {
                  triggerRadarFeedback();
                  setActiveFilter('all');
                  setSelectedNodeId(currentNode.id);
                  setDetailDismissed(false);
                  window.setTimeout(() => {
                    centerNodeInViewport(currentNode.id, true);
                  }, 30);
                }}
                className="inline-flex items-center gap-1.5 px-3 min-h-[48px] rounded-xl bg-[var(--sf-accent-soft)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-accent-border)] text-xs font-mono-num font-extrabold text-[var(--sf-accent-text)] transition-colors"
              >
                <span aria-hidden="true">◉</span>
                <span>YOU ARE HERE ({CURRENT_VERSION})</span>
              </button>
            </div>

            {/* Filter Chips */}
            <div
              data-testid="roadmap-filter-bar"
              className="flex items-center gap-1.5 flex-wrap"
            >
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
                      triggerRadarFeedback();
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
                        setDetailDismissed(false);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 min-h-[48px] rounded-xl border text-xs font-extrabold transition-colors ${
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

            {/* Radar Map View OR Accessible List View */}
            {viewMode === 'radar' ? (
              <div className="relative rounded-2xl border border-[var(--sf-border-strong)] sf-radar-grid overflow-hidden">
                <div
                  aria-hidden="true"
                  className="sf-radar-sweep absolute inset-y-0 left-0 w-1/4 pointer-events-none z-[1]"
                />
                <div
                  ref={radarViewportRef}
                  data-testid="roadmap-timeline-track"
                  role="list"
                  aria-label="Tactical Radar Roadmap Map (Drag to pan, or use Left and Right Arrow keys)"
                  onPointerDown={handleRadarPointerDown}
                  onPointerMove={handleRadarPointerMove}
                  onPointerUp={handleRadarPointerUp}
                  onPointerCancel={handleRadarPointerUp}
                  onPointerLeave={handleRadarPointerUp}
                  onWheel={handleRadarWheel}
                  className="relative z-[2] overflow-x-auto overflow-y-hidden cursor-grab active:cursor-grabbing select-none touch-pan-x"
                >
                  <div
                    className="relative"
                    style={{ width: radarGraph.width, height: radarGraph.height }}
                  >
                    {/* Glowing dashed SVG supply lines */}
                    <svg
                      aria-hidden="true"
                      width={radarGraph.width}
                      height={radarGraph.height}
                      className="absolute inset-0 pointer-events-none"
                    >
                      {radarGraph.edges.map((edge) => (
                        <line
                          key={`${edge.fromId}-${edge.toId}`}
                          x1={edge.x1}
                          y1={edge.y1}
                          x2={edge.x2}
                          y2={edge.y2}
                          stroke={
                            edge.completed
                              ? 'var(--sf-roadmap-line)'
                              : 'var(--sf-border-strong)'
                          }
                          strokeWidth={edge.completed ? 2.6 : 1.8}
                          strokeDasharray={edge.completed ? 'none' : '6 6'}
                          strokeLinecap="round"
                          opacity={edge.completed ? 0.9 : 0.72}
                          className={edge.completed ? '' : 'sf-radar-dash-flow'}
                        />
                      ))}
                    </svg>

                    {/* Animated crosshair lock-on bracket snapping to selected beacon */}
                    {selectedRadarNode && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 left-0 z-[4] transition-transform duration-200 ease-out"
                        style={{
                          width: 76,
                          height: 76,
                          transform: `translate3d(${selectedRadarNode.x - 38}px, ${selectedRadarNode.y - 38}px, 0)`,
                        }}
                      >
                        <RadarCrosshairBrackets sizeClass="w-3.5 h-3.5" />
                      </div>
                    )}

                    {/* Staggered 48px+ Radar Beacons */}
                    {radarGraph.nodes.map((gNode, idx) => {
                      const node = gNode.milestone;
                      const isSelected = node.id === selectedNode.id;
                      const isCurrentHere = gNode.isCurrent;
                      const isShipped = gNode.state === 'shipped';
                      const isUpNext = gNode.state === 'up_next';

                      return (
                        <div
                          key={node.id}
                          style={{
                            position: 'absolute',
                            left: gNode.x,
                            top: gNode.y,
                            transform: 'translate(-50%, -50%)',
                          }}
                          className="z-[3] flex flex-col items-center"
                        >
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
                              if (dragStateRef.current.moved) {
                                dragStateRef.current.moved = false;
                                return;
                              }
                              selectRoadmapNode(node.id, false);
                            }}
                            className={`relative w-12 h-12 min-w-[48px] min-h-[48px] rounded-full flex items-center justify-center border-2 transition-colors shadow-md ${
                              isCurrentHere
                                ? 'bg-[var(--sf-accent)] border-[var(--sf-accent-fg)] text-[var(--sf-accent-fg)] ring-2 ring-[var(--sf-accent)]'
                                : isShipped
                                  ? 'bg-[var(--sf-success-soft)] border-[var(--sf-success-border)] text-[var(--sf-bio-text)] hover:bg-[var(--sf-surface-hover)]'
                                  : isUpNext
                                    ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] text-[var(--sf-accent-text)] hover:bg-[var(--sf-surface-hover)]'
                                    : 'bg-[var(--sf-surface)] border-[var(--sf-border-strong)] text-[var(--sf-text-secondary)] hover:border-[var(--sf-accent-border)]'
                            }`}
                          >
                            {isCurrentHere && (
                              <span
                                aria-hidden="true"
                                className="sf-radar-ping pointer-events-none absolute inset-0 rounded-full border-2 border-[var(--sf-accent)]"
                              />
                            )}
                            {isCurrentHere ? (
                              <Disc className="w-5 h-5" aria-hidden="true" />
                            ) : isShipped ? (
                              <Check className="w-5 h-5 stroke-[2.8]" aria-hidden="true" />
                            ) : isUpNext ? (
                              <ChevronRight className="w-5 h-5 stroke-[2.8]" aria-hidden="true" />
                            ) : (
                              <Lock className="w-4 h-4" aria-hidden="true" />
                            )}
                          </button>

                          {/* Beacon label */}
                          <div className="mt-1.5 px-1.5 py-0.5 rounded bg-[var(--sf-surface)]/95 border border-[var(--sf-border)] text-center max-w-[138px] pointer-events-none shadow-sm">
                            {isCurrentHere && (
                              <div className="font-mono-num text-[8.5px] font-extrabold uppercase tracking-wider text-[var(--sf-accent-text)] leading-none mb-0.5">
                                YOU ARE HERE
                              </div>
                            )}
                            {!isShipped && !isCurrentHere && (
                              <div className="font-mono-num text-[8.5px] font-extrabold uppercase tracking-wider text-[var(--sf-text-muted)] leading-none mb-0.5">
                                {isUpNext ? 'NEXT' : 'CLASSIFIED'}
                              </div>
                            )}
                            <div className="font-display text-[11px] font-bold text-[var(--sf-text)] leading-tight truncate">
                              {node.shortTag}
                            </div>
                            <div className="font-mono-num text-[9px] font-semibold text-[var(--sf-text-muted)] truncate">
                              {node.versionOrEra}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="relative z-[2] px-3 py-1.5 border-t border-[var(--sf-border)] bg-[var(--sf-surface)]/90 flex items-center justify-between gap-2 text-[10px] font-mono-num text-[var(--sf-text-muted)]">
                  <span>Drag map or scroll horizontally · Arrow keys step stops</span>
                  <span>
                    {selectedIndex + 1}/{visibleNodes.length}
                  </span>
                </div>
              </div>
            ) : (
              /* Accessible Linear List View */
              <div
                data-testid="roadmap-timeline-track"
                role="list"
                aria-label="Roadmap Stops List View"
                className="rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-2 space-y-1.5 max-h-[296px] overflow-y-auto"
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
                          className="px-2 pt-2 pb-0.5 font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-text-muted)]"
                        >
                          {ROADMAP_PHASE_META[node.phase].glyph}{' '}
                          {ROADMAP_PHASE_META[node.phase].label}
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
                        onClick={() => selectRoadmapNode(node.id, false)}
                        className={`w-full min-h-[52px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                          isSelected
                            ? 'bg-[var(--sf-surface)] border-2 border-[var(--sf-accent)] shadow-sm'
                            : isCurrentHere
                              ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)] hover:bg-[var(--sf-surface-hover)]'
                              : 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 border font-mono-num text-[9.5px] font-extrabold ${badge.shapeClass} ${badge.toneClass}`}
                            >
                              {badge.icon}
                              <span>{badge.label}</span>
                            </span>
                            <span className="font-mono-num text-[10px] font-semibold text-[var(--sf-text-muted)]">
                              {node.versionOrEra}
                            </span>
                          </div>
                          <div className="font-display text-sm font-bold text-[var(--sf-text)] truncate mt-0.5">
                            {node.title}
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[var(--sf-text-muted)] shrink-0" aria-hidden="true" />
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
            )}

            {/* Selected Stop Intel Detail Card + Prev / Next Steppers */}
            {!detailDismissed && (
              <article
                data-testid="roadmap-detail-card"
                aria-live="polite"
                className="relative rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface-2)] p-3.5 sm:p-5 space-y-3 overflow-hidden"
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-1.5 min-w-0 flex-1">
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
                      {decryptedTitle.decrypting && (
                        <span
                          data-testid="roadmap-decrypt-pill"
                          className="px-2 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-accent-text)]"
                        >
                          DECRYPTING INTEL…
                        </span>
                      )}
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
                      {decryptedTitle.text}
                    </h3>
                  </div>

                  {/* Prev / Next Steppers + Optional Close */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid="roadmap-prev-btn"
                      disabled={selectedIndex <= 0}
                      aria-label="Previous roadmap stop"
                      onClick={() => handleStep(-1, false)}
                      className={`inline-flex items-center gap-1 px-3 min-h-[48px] rounded-xl border font-display text-xs sm:text-sm font-bold uppercase tracking-wide transition-colors ${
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
                      className={`inline-flex items-center gap-1 px-3 min-h-[48px] rounded-xl border font-display text-xs sm:text-sm font-bold uppercase tracking-wide transition-colors ${
                        selectedIndex < visibleNodes.length - 1
                          ? 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-text)]'
                          : 'bg-[var(--sf-surface-3)] border-[var(--sf-border)] text-[var(--sf-text-muted)] opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <span>Next</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                    <button
                      type="button"
                      aria-label="Hide intel card"
                      onClick={() => setDetailDismissed(true)}
                      className="w-12 h-12 flex items-center justify-center rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] text-[var(--sf-text-muted)] hover:text-[var(--sf-text)] transition-colors"
                    >
                      <X className="w-4 h-4" />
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
            )}
          </div>
        )}
      </div>
    </div>
  );
};
