import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  Dna,
  Eye,
  EyeOff,
  Lock,
  Radio,
  Shield,
  Sparkles,
  Star,
  Waves,
} from 'lucide-react';
import { LEVEL_DEFS } from '../config/levels';
import { THEME_LIST } from '../config/themes';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import { TowerSpriteCanvas } from './TowerSpriteCanvas';

function pingUi(active = true) {
  const audio = getSharedAudio();
  audio.unlockFromGesture();
  audio.playMenuToggle(active);
  getSharedHaptics().uiTap();
}

/* ============================================================================
   01 · Deployment & Controls (Interactive Ghost / Multi-Place / 2-Stage Aim)
   ============================================================================ */

type DeployDemoMode = 'place' | 'multi' | 'aim';

interface DeploymentDemoProps {
  deviceMode: 'pc' | 'mobile';
  highlights?: { title: string; detail: string }[];
}

export const DeploymentDemo: React.FC<DeploymentDemoProps> = ({
  deviceMode,
  highlights = [],
}) => {
  const isMobile = deviceMode === 'mobile';
  const [mode, setMode] = useState<DeployDemoMode>('place');
  const [showControls, setShowControls] = useState(true);

  const cycleMode = () => {
    pingUi(true);
    setMode((prev) =>
      prev === 'place' ? 'multi' : prev === 'multi' ? 'aim' : 'place'
    );
  };

  const modes: { id: DeployDemoMode; label: string }[] = [
    { id: 'place', label: isMobile ? 'Tap Place' : 'Click Place' },
    { id: 'multi', label: isMobile ? 'Multi-Place' : 'Shift Multi' },
    { id: 'aim', label: '2-Stage Aim' },
  ];

  const caption =
    mode === 'place'
      ? isMobile
        ? 'Tap tray → drop on pad → tap Confirm.'
        : 'Hover pad to preview → click to lock in.'
      : mode === 'multi'
        ? isMobile
          ? 'Keep placing copies while xMULTI glows.'
          : 'Hold Shift to drop rapid back-to-back copies.'
        : isMobile
          ? 'Tap again to sweep & lock fire direction.'
          : 'Sweep pointer to lock cone or mortar zone.';

  return (
    <div data-testid="demo-deployment" className="space-y-2.5">
      <button
        type="button"
        onClick={cycleMode}
        aria-label={`Cycle deployment demo mode (current: ${mode})`}
        className="group relative w-full rounded-xl bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] hover:border-[var(--sf-accent-border)] overflow-hidden text-left transition-colors focus-visible:outline-2 focus-visible:outline-[var(--sf-accent)]"
      >
        <div className="relative h-[126px] w-full">
          <svg
            viewBox="0 0 320 120"
            className="w-full h-full block"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <defs>
              <pattern
                id="demoDeployGrid"
                width="20"
                height="20"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 20 0 L 0 0 0 20"
                  fill="none"
                  stroke="var(--sf-grid-line)"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="320" height="120" fill="url(#demoDeployGrid)" />

            {/* Subtle tactical lane across bottom */}
            <path
              d="M 0 100 H 320"
              stroke="var(--sf-diagram-road)"
              strokeWidth="16"
            />
            <path
              d="M 0 100 H 320"
              stroke="var(--sf-border)"
              strokeWidth="1.5"
              strokeDasharray="6 6"
              className="manual-dash-flow"
            />

            {/* Mode-specific range rings & live sweeping aim cone */}
            {mode === 'place' && (
              <>
                <path
                  d="M 60 56 Q 108 16 156 52"
                  fill="none"
                  stroke="var(--sf-secondary)"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                  className="manual-dash-flow"
                />
                <circle
                  cx="158"
                  cy="56"
                  r="34"
                  fill="var(--sf-success-soft)"
                  stroke="var(--sf-success-border)"
                  strokeWidth="1.75"
                  strokeDasharray="5 3"
                />
              </>
            )}

            {mode === 'multi' && (
              <>
                <circle
                  cx="116"
                  cy="56"
                  r="30"
                  fill="var(--sf-secondary-soft)"
                  stroke="var(--sf-secondary-border)"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
                <circle
                  cx="204"
                  cy="56"
                  r="30"
                  fill="var(--sf-accent-soft)"
                  stroke="var(--sf-accent-border)"
                  strokeWidth="1.75"
                  strokeDasharray="4 3"
                />
                <path
                  d="M 140 56 H 178"
                  stroke="var(--sf-secondary)"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                  className="manual-dash-flow"
                />
              </>
            )}

            {mode === 'aim' && (
              <g className="manual-aim-sweep">
                <path
                  d="M 158 56 L 266 12 A 116 116 0 0 1 266 100 Z"
                  fill="var(--sf-accent-soft)"
                  stroke="var(--sf-accent)"
                  strokeWidth="1.75"
                />
                <line
                  x1="158"
                  y1="56"
                  x2="266"
                  y2="56"
                  stroke="var(--sf-accent-text)"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                />
              </g>
            )}

            {/* Mini tray slot visual on left */}
            <rect
              x="16"
              y="32"
              width="48"
              height="48"
              rx="8"
              fill="var(--sf-diagram-card)"
              stroke={mode === 'multi' ? 'var(--sf-secondary)' : 'var(--sf-border-strong)'}
              strokeWidth="1.5"
            />
            <text
              x="40"
              y="74"
              textAnchor="middle"
              fill="var(--sf-text-muted)"
              fontSize="7.5"
              fontWeight="800"
            >
              {mode === 'multi' ? 'xMULTI' : 'TRAY'}
            </text>
          </svg>

          {/* Real Level-1 turret sprites positioned over SVG pads */}
          <div className="pointer-events-none absolute inset-0 flex items-center">
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: '12.5%', top: '42%' }}
            >
              <TowerSpriteCanvas towerId="vulcan" tier={1} size={26} />
            </div>

            {mode === 'multi' ? (
              <>
                <div
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: '36.25%', top: '46.5%' }}
                >
                  <TowerSpriteCanvas towerId="vulcan" tier={1} size={32} />
                </div>
                <div
                  className="absolute -translate-x-1/2 -translate-y-1/2 opacity-80"
                  style={{ left: '63.75%', top: '46.5%' }}
                >
                  <TowerSpriteCanvas towerId="vulcan" tier={1} size={32} />
                </div>
              </>
            ) : (
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: '49.375%', top: '46.5%' }}
              >
                <TowerSpriteCanvas
                  towerId={mode === 'aim' ? 'railgun' : 'vulcan'}
                  tier={1}
                  size={34}
                  locked={mode === 'aim'}
                />
              </div>
            )}

            <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] font-mono-num text-[10px] font-bold uppercase text-[var(--sf-accent-text)]">
              {mode === 'place'
                ? isMobile
                  ? 'Tap · Confirm'
                  : 'Hover · Click'
                : mode === 'multi'
                  ? 'xMULTI'
                  : 'Aim Sweep'}
            </span>
          </div>
        </div>
      </button>

      {/* Interactive 48px+ mode switcher */}
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Deployment demo mode">
        {modes.map((item) => {
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`demo-deploy-${item.id}`}
              aria-pressed={active}
              onClick={() => {
                pingUi(true);
                setMode(item.id);
              }}
              className={`min-h-[48px] px-2 rounded-xl border text-[11px] font-bold leading-tight transition-colors ${
                active
                  ? 'bg-[var(--sf-accent)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                  : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 text-xs text-[var(--sf-text-secondary)]">
        <span className="font-medium leading-snug">{caption}</span>
        {highlights.length > 0 && (
          <button
            type="button"
            data-testid="demo-deploy-keys-toggle"
            aria-expanded={showControls}
            onClick={() => {
              pingUi(!showControls);
              setShowControls((prev) => !prev);
            }}
            className="inline-flex items-center gap-1 px-2.5 min-h-[48px] rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[11px] font-bold text-[var(--sf-accent-text)] whitespace-nowrap shrink-0 transition-colors"
          >
            <span>{isMobile ? 'Gestures' : 'Keybinds'}</span>
            {showControls ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            )}
          </button>
        )}
      </div>

      {showControls && highlights.length > 0 && (
        <div
          data-testid="manual-controls-section"
          aria-label={isMobile ? 'Mobile Touch Controls' : 'PC Controls'}
          className="space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-text-muted)]">
              {isMobile ? 'Mobile Touch Controls' : 'PC Controls'}
            </span>
          </div>
          <div
            data-testid="demo-deploy-keys-list"
            className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]"
          >
            {highlights.map((hl) => (
              <div
                key={hl.title}
                className="rounded-lg bg-[var(--sf-surface-2)] border border-[var(--sf-border)] px-2.5 py-2"
              >
                <div className="font-mono-num font-bold text-[var(--sf-text)]">
                  {hl.title}
                </div>
                <div className="text-[var(--sf-text-muted)] leading-snug mt-0.5">
                  {hl.detail}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   02 · Progression (Animated CORE -> Stars / Biomass Flow Diagram)
   ============================================================================ */

export const ProgressionDemo: React.FC = () => {
  const [selected, setSelected] = useState<'stars' | 'biomass'>('stars');

  const select = (next: 'stars' | 'biomass') => {
    pingUi(true);
    setSelected(next);
  };

  return (
    <div data-testid="demo-progression" className="space-y-2.5">
      <div className="rounded-xl bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] overflow-hidden">
        <svg
          viewBox="0 0 320 112"
          className="w-full h-auto aspect-[320/112] block"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label="Animated flow from Core Defense into Stars and Biomass"
        >
          {/* CORE Hex */}
          <polygon
            points="54,22 82,38 82,70 54,86 26,70 26,38"
            fill="var(--sf-success-soft)"
            stroke="var(--sf-success-border)"
            strokeWidth="2.2"
          />
          <text
            x="54"
            y="58"
            textAnchor="middle"
            fill="var(--sf-success-text)"
            fontSize="10"
            fontWeight="900"
          >
            CORE
          </text>
          <text
            x="54"
            y="102"
            textAnchor="middle"
            fill="var(--sf-text-muted)"
            fontSize="8"
            fontWeight="700"
          >
            PLAY RUNS
          </text>

          {/* Animated flow connectors */}
          <path
            d="M 88 44 H 146"
            stroke="var(--sf-star-text)"
            strokeWidth={selected === 'stars' ? 3 : 1.75}
            strokeOpacity={selected === 'stars' ? 1 : 0.4}
            strokeDasharray="6 5"
            className="manual-dash-flow"
          />
          <polygon
            points="152,44 142,38 142,50"
            fill="var(--sf-star-text)"
            fillOpacity={selected === 'stars' ? 1 : 0.4}
          />

          <path
            d="M 88 70 H 146"
            stroke="var(--sf-bio-text)"
            strokeWidth={selected === 'biomass' ? 3 : 1.75}
            strokeOpacity={selected === 'biomass' ? 1 : 0.4}
            strokeDasharray="6 5"
            className="manual-dash-flow"
          />
          <polygon
            points="152,70 142,64 142,76"
            fill="var(--sf-bio-text)"
            fillOpacity={selected === 'biomass' ? 1 : 0.4}
          />

          {/* Stars Node */}
          <g
            onClick={() => select('stars')}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x="156"
              y="26"
              width="148"
              height="34"
              rx="8"
              fill={
                selected === 'stars'
                  ? 'var(--sf-warning-soft)'
                  : 'var(--sf-diagram-card)'
              }
              stroke="var(--sf-star-text)"
              strokeWidth={selected === 'stars' ? 2.2 : 1.2}
            />
            <text
              x="230"
              y="47"
              textAnchor="middle"
              fill="var(--sf-star-text)"
              fontSize="10.5"
              fontWeight="900"
            >
              ★ STARS → ARMOURY
            </text>
          </g>

          {/* Biomass Node */}
          <g
            onClick={() => select('biomass')}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x="156"
              y="66"
              width="148"
              height="34"
              rx="8"
              fill={
                selected === 'biomass'
                  ? 'var(--sf-success-soft)'
                  : 'var(--sf-diagram-card)'
              }
              stroke="var(--sf-bio-text)"
              strokeWidth={selected === 'biomass' ? 2.2 : 1.2}
            />
            <text
              x="230"
              y="87"
              textAnchor="middle"
              fill="var(--sf-bio-text)"
              fontSize="10.5"
              fontWeight="900"
            >
              BIOMASS → UPGRADES
            </text>
          </g>
        </svg>
      </div>

      <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Currency unlock preview">
        <button
          type="button"
          data-testid="demo-prog-stars"
          aria-pressed={selected === 'stars'}
          onClick={() => select('stars')}
          className={`min-h-[48px] px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
            selected === 'stars'
              ? 'bg-[var(--sf-warning-soft)] border-[var(--sf-star-text)] text-[var(--sf-star-text)]'
              : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)] text-[var(--sf-text-secondary)] hover:bg-[var(--sf-surface-hover)]'
          }`}
        >
          <Star className="w-4 h-4 fill-current shrink-0" />
          <span>Stars</span>
        </button>
        <button
          type="button"
          data-testid="demo-prog-biomass"
          aria-pressed={selected === 'biomass'}
          onClick={() => select('biomass')}
          className={`min-h-[48px] px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
            selected === 'biomass'
              ? 'bg-[var(--sf-success-soft)] border-[var(--sf-bio-text)] text-[var(--sf-bio-text)]'
              : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)] text-[var(--sf-text-secondary)] hover:bg-[var(--sf-surface-hover)]'
          }`}
        >
          <Dna className="w-4 h-4 shrink-0" />
          <span>Biomass</span>
        </button>
      </div>

      <div
        data-testid="demo-prog-badge"
        className="rounded-lg bg-[var(--sf-surface-2)] border border-[var(--sf-border)] px-3 py-2 text-xs font-semibold text-[var(--sf-text)]"
      >
        {selected === 'stars'
          ? 'Unlocks new turrets, trap branches & Loadout slots 5–8.'
          : 'Permanent Skills & turret tracks — banked even on defeats.'}
      </div>
    </div>
  );
};

/* ============================================================================
   03 · Terrain, Water & LOS (Live Toggleable Cover + Rippling Water Basin)
   ============================================================================ */

interface TerrainLosDemoProps {
  unlockedTowers: readonly string[];
  adminMode: boolean;
}

export const TerrainLosDemo: React.FC<TerrainLosDemoProps> = ({
  unlockedTowers,
  adminMode,
}) => {
  const [coverOn, setCoverOn] = useState(true);
  const gunboatUnlocked = adminMode || unlockedTowers.includes('gunboat');

  return (
    <div data-testid="demo-terrain" className="space-y-2.5">
      <div className="relative rounded-xl bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] overflow-hidden">
        <svg
          viewBox="0 0 320 120"
          className="w-full h-auto aspect-[320/120] block"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label="Interactive diagram showing cover blocking line of sight and water hosting naval units"
        >
          {/* Animated Water Basin */}
          <rect
            x="14"
            y="22"
            width="112"
            height="76"
            rx="16"
            fill="var(--sf-secondary-soft)"
            stroke="var(--sf-secondary-border)"
            strokeWidth="2"
          />
          <circle
            cx="70"
            cy="60"
            r="22"
            fill="none"
            stroke="var(--sf-secondary)"
            strokeWidth="1.5"
            className="manual-water-ripple"
          />
          <circle
            cx="70"
            cy="60"
            r="22"
            fill="none"
            stroke="var(--sf-secondary)"
            strokeWidth="1.2"
            className="manual-water-ripple"
            style={{ animationDelay: '1.2s' }}
          />
          <text
            x="70"
            y="90"
            textAnchor="middle"
            fill="var(--sf-secondary-text)"
            fontSize="7.5"
            fontWeight="800"
          >
            {gunboatUnlocked ? 'NAVAL BASIN' : 'WATER ONLY'}
          </text>

          {/* Direct fire LOS source on middle-right */}
          <circle
            cx="154"
            cy="60"
            r="8"
            fill="var(--sf-surface-2)"
            stroke="var(--sf-accent)"
            strokeWidth="2"
          />

          {/* Dynamic Blind Cone behind tall Cover obstacle */}
          {coverOn ? (
            <>
              <polygon
                points="218,38 314,14 314,106 218,82"
                fill="var(--sf-backdrop)"
              />
              <line
                x1="162"
                y1="60"
                x2="188"
                y2="60"
                stroke="var(--sf-danger-text)"
                strokeWidth="2.5"
                strokeDasharray="5 3"
                className="manual-dash-flow"
              />
              <rect
                x="188"
                y="38"
                width="30"
                height="44"
                rx="6"
                fill="var(--sf-diagram-card)"
                stroke="var(--sf-border-strong)"
                strokeWidth="2.2"
              />
              <text
                x="203"
                y="63"
                textAnchor="middle"
                fill="var(--sf-text-secondary)"
                fontSize="6.8"
                fontWeight="800"
              >
                WALL
              </text>
              <text
                x="269"
                y="63"
                textAnchor="middle"
                fill="var(--sf-text-muted)"
                fontSize="8"
                fontWeight="800"
              >
                BLIND CONE
              </text>
              {/* Indirect mortar arc clears over cover */}
              <path
                d="M 154 52 Q 214 6 286 52"
                fill="none"
                stroke="var(--sf-accent)"
                strokeWidth="2"
                strokeDasharray="5 4"
                className="manual-dash-flow"
              />
              <text
                x="220"
                y="19"
                textAnchor="middle"
                fill="var(--sf-accent-text)"
                fontSize="7"
                fontWeight="800"
              >
                ARC OVER
              </text>
            </>
          ) : (
            <>
              <line
                x1="162"
                y1="60"
                x2="306"
                y2="60"
                stroke="var(--sf-success-text)"
                strokeWidth="2.75"
                strokeDasharray="6 4"
                className="manual-dash-flow"
              />
              <polygon points="310,60 299,54 299,66" fill="var(--sf-success-text)" />
              <text
                x="240"
                y="49"
                textAnchor="middle"
                fill="var(--sf-success-text)"
                fontSize="8.5"
                fontWeight="800"
              >
                CLEAR SIGHTLINE
              </text>
            </>
          )}
        </svg>

        {/* Naval sprite inside the animated basin (strictly unlock-aware) */}
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: '21.9%', top: '47%' }}
        >
          <TowerSpriteCanvas
            towerId="gunboat"
            tier={1}
            size={30}
            locked={!gunboatUnlocked}
            className={gunboatUnlocked ? '' : 'opacity-45'}
          />
        </div>
      </div>

      <button
        type="button"
        data-testid="demo-terrain-cover-toggle"
        aria-pressed={coverOn}
        onClick={() => {
          pingUi(!coverOn);
          setCoverOn((prev) => !prev);
        }}
        className={`w-full min-h-[48px] px-3.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
          coverOn
            ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]'
            : 'bg-[var(--sf-success-soft)] border-[var(--sf-success-border)] text-[var(--sf-success-text)]'
        }`}
      >
        {coverOn ? (
          <>
            <EyeOff className="w-4 h-4 shrink-0" />
            <span>Cover Pillar: ON — Blind Cone Active</span>
          </>
        ) : (
          <>
            <Eye className="w-4 h-4 shrink-0" />
            <span>Cover Pillar: OFF — Sightline Clear</span>
          </>
        )}
      </button>
    </div>
  );
};

/* ============================================================================
   04 · Direct-Tap Trap Slots (Interactive BP Slot + 5 Animated Behaviors)
   ============================================================================ */

type TrapDemoMode = 'barricade' | 'spike' | 'slime' | 'platform' | 'spotlight';

export const TrapSlotsDemo: React.FC = () => {
  const [mode, setMode] = useState<TrapDemoMode>('spike');
  const [lureOn, setLureOn] = useState(true);

  const hasLureOption = mode === 'spike' || mode === 'slime';
  const sealsLane =
    mode === 'barricade' || mode === 'platform' || mode === 'spotlight';

  const tabs: { id: TrapDemoMode; label: string }[] = [
    { id: 'barricade', label: 'Barricade' },
    { id: 'spike', label: 'Spike' },
    { id: 'slime', label: 'Slime' },
    { id: 'platform', label: 'Platform' },
    { id: 'spotlight', label: 'Spotlight' },
  ];

  // Upper lane path (through BP slot) vs Lower lane bypass
  const upperPath = 'M 14 30 H 306';
  const bypassPath = 'M 14 30 H 78 V 86 H 242 V 30 H 306';
  const luredToUpper = 'M 14 86 H 78 V 30 H 242 V 86 H 306';

  const activeDotPath = sealsLane
    ? bypassPath
    : hasLureOption && lureOn
      ? luredToUpper
      : upperPath;

  const summary =
    mode === 'barricade'
      ? 'Seals lane — enemies divert around the longer route.'
      : mode === 'spike'
        ? lureOn
          ? 'Opens lane + Acoustic Bait pulls extra enemies onto spikes.'
          : 'Opens lane — spikes shred every enemy passing over.'
        : mode === 'slime'
          ? lureOn
            ? 'Opens lane + Scent Lure pulls enemies into heavy slow.'
            : 'Opens lane — sticky gel heavily slows passing swarms.'
          : mode === 'platform'
            ? 'Seals lane — mounts any turret above with bonus range.'
            : 'Seals lane — sweeping cone marks enemies for bonus damage.';

  return (
    <div data-testid="demo-traps" className="space-y-2.5">
      <div className="relative rounded-xl bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] overflow-hidden">
        <svg
          data-trap-mode={mode}
          viewBox="0 0 320 116"
          className="w-full h-auto aspect-[320/116] block"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={`Interactive Trap Blueprint demo showing ${mode} behavior`}
        >
          {/* Two-lane road */}
          <path
            d="M 14 30 H 306 M 14 86 H 306"
            stroke="var(--sf-diagram-road)"
            strokeWidth="16"
            strokeLinecap="round"
          />
          <path
            d="M 78 30 V 86 M 242 30 V 86"
            stroke="var(--sf-diagram-road)"
            strokeWidth="14"
          />

          {/* Spotlight sweeping damage-mark cone */}
          {mode === 'spotlight' && (
            <g className="manual-spotlight-sweep">
              <path
                d="M 160 30 L 122 104 H 198 Z"
                fill="var(--sf-warning-soft)"
                stroke="var(--sf-star-text)"
                strokeWidth="1.5"
              />
            </g>
          )}

          {/* Acoustic Bait / Scent Lure pulsing rings */}
          {hasLureOption && lureOn && (
            <>
              <circle
                cx="160"
                cy="30"
                r="26"
                fill="none"
                stroke={mode === 'spike' ? 'var(--sf-accent)' : 'var(--sf-bio-text)'}
                strokeWidth="1.6"
                className="manual-lure-pulse"
              />
              <circle
                cx="160"
                cy="30"
                r="26"
                fill="none"
                stroke={mode === 'spike' ? 'var(--sf-accent)' : 'var(--sf-bio-text)'}
                strokeWidth="1.2"
                className="manual-lure-pulse"
                style={{ animationDelay: '0.8s' }}
              />
            </>
          )}

          {/* Active route indicator */}
          <path
            d={activeDotPath}
            fill="none"
            stroke={
              sealsLane
                ? 'var(--sf-secondary)'
                : mode === 'slime'
                  ? 'var(--sf-bio-text)'
                  : 'var(--sf-accent)'
            }
            strokeWidth="2"
            strokeDasharray="6 5"
            className="manual-dash-flow"
          />

          {/* Trap Slot Visual */}
          <rect
            x="138"
            y="18"
            width="44"
            height="24"
            rx="5"
            fill={
              mode === 'spike'
                ? 'var(--sf-accent-soft)'
                : mode === 'slime'
                  ? 'var(--sf-success-soft)'
                  : mode === 'platform'
                    ? 'var(--sf-secondary-soft)'
                    : mode === 'spotlight'
                      ? 'var(--sf-warning-soft)'
                      : 'var(--sf-surface-3)'
            }
            stroke={
              mode === 'spike'
                ? 'var(--sf-accent)'
                : mode === 'slime'
                  ? 'var(--sf-bio-text)'
                  : mode === 'platform'
                    ? 'var(--sf-secondary)'
                    : mode === 'spotlight'
                      ? 'var(--sf-star-text)'
                      : 'var(--sf-border-strong)'
            }
            strokeWidth="2"
            strokeDasharray={mode === 'barricade' ? undefined : '4 2.5'}
          />
          <text
            x="160"
            y="12"
            textAnchor="middle"
            fill="var(--sf-text)"
            fontSize="7.5"
            fontWeight="900"
          >
            {mode === 'barricade'
              ? 'WALL'
              : mode === 'spike'
                ? 'SPIKES'
                : mode === 'slime'
                  ? 'SLIME'
                  : mode === 'platform'
                    ? 'PAD +'
                    : 'CONE'}
          </text>

          {/* Animated enemy dots reacting to the chosen trap */}
          {[0, 0.33, 0.66].map((offset, idx) => (
            <circle
              key={`${mode}-${lureOn}-${idx}`}
              r="5"
              fill={
                mode === 'spotlight'
                  ? 'var(--sf-star-text)'
                  : mode === 'slime'
                    ? 'var(--sf-bio-text)'
                    : mode === 'spike'
                      ? 'var(--sf-danger-text)'
                      : 'var(--sf-accent-text)'
              }
              stroke="var(--sf-surface)"
              strokeWidth="1.5"
              className={mode === 'slime' ? 'manual-dot-slow' : 'manual-dot-fast'}
              style={{
                offsetPath: `path('${activeDotPath}')`,
                animationDelay: `${-offset * (mode === 'slime' ? 5.6 : 3.2)}s`,
              }}
            />
          ))}

          {/* Second lower-lane dot for Spotlight cone marking */}
          {mode === 'spotlight' && (
            <circle
              r="5"
              fill="var(--sf-danger-text)"
              stroke="var(--sf-surface)"
              strokeWidth="1.5"
              className="manual-dot-fast"
              style={{
                offsetPath: "path('M 14 86 H 306')",
                animationDelay: '-1.4s',
              }}
            />
          )}

          {/* Tiny lane status labels */}
          <text
            x="28"
            y="14"
            fill="var(--sf-text-muted)"
            fontSize="7"
            fontWeight="800"
          >
            {sealsLane ? 'LANE SEALED' : 'LANE OPEN'}
          </text>
          {mode === 'spotlight' && (
            <text
              x="160"
              y="108"
              textAnchor="middle"
              fill="var(--sf-star-text)"
              fontSize="7.5"
              fontWeight="800"
            >
              +DMG MARKED
            </text>
          )}
        </svg>
      </div>

      {/* 5 tappable 48px+ branch selector pills */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5" role="group" aria-label="Trap blueprint preview">
        {tabs.map((tab) => {
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`demo-trap-${tab.id}`}
              aria-pressed={active}
              onClick={() => {
                pingUi(true);
                setMode(tab.id);
              }}
              className={`min-h-[48px] px-1.5 rounded-xl border text-[11px] font-bold leading-tight transition-colors ${
                active
                  ? 'bg-[var(--sf-accent)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                  : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--sf-text-secondary)]">
        <span className="font-medium leading-snug">{summary}</span>
        {hasLureOption && (
          <button
            type="button"
            data-testid="demo-trap-lure-toggle"
            aria-pressed={lureOn}
            onClick={() => {
              pingUi(!lureOn);
              setLureOn((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[48px] rounded-xl border text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors ${
              lureOn
                ? mode === 'spike'
                  ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]'
                  : 'bg-[var(--sf-success-soft)] border-[var(--sf-success-border)] text-[var(--sf-bio-text)]'
                : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)] text-[var(--sf-text-muted)]'
            }`}
          >
            <Radio className="w-3.5 h-3.5 shrink-0" />
            <span>
              {mode === 'spike' ? 'Acoustic Bait' : 'Scent Lure'}:{' '}
              {lureOn ? 'ON' : 'OFF'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   05 · Missions, Maps & Generator (1-10 Strip + ★ Node + 6 Archetype Previews)
   ============================================================================ */

interface ArchetypePreview {
  id: string;
  label: string;
  desc: string;
  paths: string[];
  water?: boolean;
}

const ARCHETYPE_PREVIEWS: readonly ArchetypePreview[] = [
  {
    id: 'serpent',
    label: 'Serpent',
    desc: 'Long S-curve switchbacks with wide turret pockets.',
    paths: ['M 12 20 H 92 V 44 H 28 V 68 H 108'],
  },
  {
    id: 'split_fork',
    label: 'Split Fork',
    desc: 'Main lane forks into twin paths then rejoins.',
    paths: ['M 12 44 H 34 V 20 H 86 V 44 H 108', 'M 34 44 V 68 H 86 V 44'],
  },
  {
    id: 'pincer',
    label: 'Pincer',
    desc: 'Multiple outer spawns squeeze onto the Core.',
    paths: ['M 12 16 H 58 V 44 H 108', 'M 12 72 H 58 V 44', 'M 58 10 V 44'],
  },
  {
    id: 'canal',
    label: 'Canal',
    desc: 'Water channel divides arena with narrow bridges.',
    paths: ['M 12 24 H 108', 'M 12 64 H 108'],
    water: true,
  },
  {
    id: 'spiral',
    label: 'Spiral',
    desc: 'Outer perimeter loop spiraling into the center.',
    paths: ['M 14 74 V 16 H 106 V 72 H 36 V 34 H 82 V 50 H 60'],
  },
  {
    id: 'blitz',
    label: 'Open Arena',
    desc: 'Short direct lanes with heavy cover pillars.',
    paths: ['M 12 26 H 108', 'M 12 44 H 108', 'M 12 62 H 108'],
  },
];

export const MissionsGeneratorDemo: React.FC = () => {
  const [archId, setArchId] = useState<string>(ARCHETYPE_PREVIEWS[0].id);
  const activeArch =
    ARCHETYPE_PREVIEWS.find((a) => a.id === archId) ?? ARCHETYPE_PREVIEWS[0];

  return (
    <div data-testid="demo-missions" className="space-y-3">
      {/* 1-10 Sector progression strip + ★ Map Generator tile */}
      <div className="rounded-xl bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num">
          <span className="font-bold uppercase tracking-wider text-[var(--sf-text-secondary)]">
            Sectors 1 → 10
          </span>
          <span className="inline-flex items-center gap-1 text-[var(--sf-star-text)] font-bold">
            <Lock className="w-3 h-3 shrink-0" />
            <span>★ Unlocks Map Gen</span>
          </span>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {LEVEL_DEFS.map((lvl) => (
            <div
              key={lvl.id}
              title={`Sector ${lvl.index + 1}: ${lvl.name} (${lvl.mapSizeLabel})`}
              className="shrink-0 flex flex-col items-center justify-center w-8 h-9 rounded-lg bg-[var(--sf-surface-2)] border border-[var(--sf-border)] font-mono-num text-[11px] font-bold text-[var(--sf-text)]"
            >
              <span>{lvl.index + 1}</span>
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                  lvl.mapSize === 'large'
                    ? 'bg-[var(--sf-accent)]'
                    : lvl.mapSize === 'medium'
                      ? 'bg-[var(--sf-secondary)]'
                      : 'bg-[var(--sf-bio-text)]'
                }`}
              />
            </div>
          ))}
          <span className="px-1 text-[var(--sf-text-muted)] text-xs font-bold shrink-0">
            →
          </span>
          <div
            data-testid="demo-map-gen-star-node"
            className="shrink-0 flex flex-col items-center justify-center w-10 h-9 rounded-lg bg-[var(--sf-warning-soft)] border border-[var(--sf-star-text)] text-[var(--sf-star-text)] font-mono-num text-xs font-black"
          >
            <Star className="w-3.5 h-3.5 fill-current" />
            <span className="text-[8px] leading-none mt-0.5">SF2</span>
          </div>
        </div>

        {/* Mini archetype path preview canvas */}
        <div className="grid grid-cols-1 sm:grid-cols-[140px_minmax(0,1fr)] gap-3 items-center pt-2 border-t border-[var(--sf-border)]">
          <svg
            viewBox="0 0 120 88"
            className="w-full h-[88px] rounded-lg bg-[var(--sf-surface)] border border-[var(--sf-border)] block"
            role="img"
            aria-label={`${activeArch.label} layout archetype preview`}
          >
            {activeArch.water && (
              <rect
                x="50"
                y="4"
                width="20"
                height="80"
                rx="6"
                fill="var(--sf-secondary-soft)"
                stroke="var(--sf-secondary-border)"
                strokeWidth="1.5"
              />
            )}
            {activeArch.paths.map((d, idx) => (
              <path
                key={`${activeArch.id}-${idx}`}
                d={d}
                fill="none"
                stroke="var(--sf-accent)"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity={0.85}
              />
            ))}
            {activeArch.id === 'blitz' && (
              <>
                <rect x="42" y="34" width="12" height="12" rx="2" fill="var(--sf-border-strong)" />
                <rect x="72" y="50" width="12" height="12" rx="2" fill="var(--sf-border-strong)" />
              </>
            )}
          </svg>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display text-base font-extrabold text-[var(--sf-text)]">
                {activeArch.label}
              </span>
              <span className="font-mono-num text-[10px] font-bold px-2 py-0.5 rounded bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]">
                90° / 45° · 0 Dead-Ends
              </span>
            </div>
            <p className="text-xs text-[var(--sf-text-secondary)] leading-snug">
              {activeArch.desc}
            </p>
            <div className="flex items-center gap-1.5 text-[10px] font-mono-num text-[var(--sf-text-muted)]">
              <Waves className="w-3 h-3 shrink-0" />
              <span>Small · Medium · Large</span>
              <span>·</span>
              <Shield className="w-3 h-3 shrink-0" />
              <span>Trap Blueprint Setup</span>
            </div>
          </div>
        </div>
      </div>

      {/* 6 interactive archetype chips */}
      <div
        className="grid grid-cols-3 sm:grid-cols-6 gap-1.5"
        role="group"
        aria-label="Map Generator archetypes"
      >
        {ARCHETYPE_PREVIEWS.map((arch) => {
          const active = arch.id === activeArch.id;
          return (
            <button
              key={arch.id}
              type="button"
              data-testid={`demo-arch-${arch.id}`}
              aria-pressed={active}
              onClick={() => {
                pingUi(true);
                setArchId(arch.id);
              }}
              className={`min-h-[48px] px-1.5 rounded-xl border text-[11px] font-bold leading-tight transition-colors ${
                active
                  ? 'bg-[var(--sf-accent)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                  : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)] text-[var(--sf-text-secondary)]'
              }`}
            >
              {arch.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* ============================================================================
   06 · Account & Cosmetics (Interactive Theme Swatch Preview Strip)
   ============================================================================ */

const SAMPLE_THEME_IDS = [
  'tactical-dark',
  'daylight',
  'amber-crt',
  'arctic-slate',
  'night-ops',
  'cobalt-fleet',
] as const;

export const AccountCosmeticsDemo: React.FC = () => {
  const sampleThemes = SAMPLE_THEME_IDS.map((id) =>
    THEME_LIST.find((t) => t.id === id)
  ).filter((t): t is (typeof THEME_LIST)[number] => Boolean(t));

  const [selectedIdx, setSelectedIdx] = useState(0);
  const current = sampleThemes[selectedIdx] ?? THEME_LIST[0];
  const [canvasBg, uiPanel, accent, secondary] = current.swatches;

  return (
    <div data-testid="demo-account" className="space-y-2.5">
      {/* Live isolated swatch preview card (does not change player's live match theme) */}
      <div
        data-testid="demo-account-preview"
        className="rounded-xl p-3 flex items-center justify-between gap-3 border transition-colors"
        style={{
          backgroundColor: canvasBg,
          borderColor: accent,
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: uiPanel,
              borderColor: secondary,
            }}
          >
            <TowerSpriteCanvas towerId="vulcan" tier={1} size={32} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className="font-display text-sm font-extrabold uppercase tracking-wide"
                style={{ color: accent }}
              >
                {current.name}
              </span>
              <span
                className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded"
                style={{
                  backgroundColor: uiPanel,
                  color: secondary,
                }}
              >
                {current.isLight ? 'LIGHT' : 'DARK'}
              </span>
            </div>
            <div
              className="text-[11px] font-mono-num mt-0.5"
              style={{ color: secondary }}
            >
              PLAYER#0421 · LV 1 · 0 COMBAT BONUS
            </div>
          </div>
        </div>

        <span
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg font-mono-num text-[10px] font-bold shrink-0"
          style={{
            backgroundColor: accent,
            color: uiPanel,
          }}
        >
          <Sparkles className="w-3 h-3 shrink-0" />
          <span>Preview</span>
        </span>
      </div>

      {/* Interactive 48px+ swatch chips */}
      <div
        className="grid grid-cols-3 sm:grid-cols-6 gap-1.5"
        role="group"
        aria-label="Preview sample colour themes"
      >
        {sampleThemes.map((theme, idx) => {
          const active = idx === selectedIdx;
          return (
            <button
              key={theme.id}
              type="button"
              data-testid={`demo-theme-swatch-${theme.id}`}
              aria-pressed={active}
              onClick={() => {
                pingUi(true);
                setSelectedIdx(idx);
              }}
              className={`min-h-[48px] px-2 rounded-xl border flex flex-col items-center justify-center gap-1 transition-colors ${
                active
                  ? 'bg-[var(--sf-surface-2)] border-[var(--sf-accent)] ring-1 ring-[var(--sf-accent)]'
                  : 'bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border)]'
              }`}
            >
              <span className="flex items-center gap-0.5">
                {theme.swatches.slice(2).map((sw, sIdx) => (
                  <span
                    key={`${theme.id}-${sIdx}`}
                    aria-hidden="true"
                    className="w-3 h-3 rounded-full border border-[var(--sf-border-strong)]"
                    style={{ backgroundColor: sw }}
                  />
                ))}
              </span>
              <span className="text-[10px] font-bold text-[var(--sf-text)] truncate max-w-full leading-none">
                {theme.name.split(' ')[0]}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sf-text-muted)]">
        <Crosshair className="w-3.5 h-3.5 text-[var(--sf-accent-text)] shrink-0" />
        <span>Cosmetics swap between matches inside the Cosmetics tab.</span>
      </div>
    </div>
  );
};
