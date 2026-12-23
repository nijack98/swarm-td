import React, { useState } from 'react';
import { BookOpen, Compass, Crosshair, Lock, ShieldAlert } from 'lucide-react';
import { ENEMY_DEFS } from '../config/enemies';
import { TOWER_DEFS } from '../config/towers';
import { EnemyArchetype } from '../config/types';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import { FieldManualModal } from './FieldManualModal';
import { StarGlyph } from './TowerGlyph';
import { TowerSpriteCanvas } from './TowerSpriteCanvas';

interface TutorialManualPanelProps {
  unlockedTowers: string[];
  seenEnemies: EnemyArchetype[];
  adminMode?: boolean;
}

type ManualSubTab = 'guide' | 'turrets' | 'roster';

interface TurretManualDossier {
  placementTip: string;
  strength: string;
  weakness: string;
  synergyCombo: string;
}

const TURRET_MANUAL_DOSSIERS: Record<string, TurretManualDossier> = {
  vulcan: {
    placementTip:
      'Pack tightly around inner lane bends where its compact r=16 footprint maximizes time-on-target.',
    strength:
      'High-cadence kinetic DPS that shreds fast Runners and finishes weakened packs cheaply.',
    weakness:
      'Reduced output against heavy armor until DU Rotary Rounds or Armor Shred support is online.',
    synergyCombo:
      'Cryo Shatter — finishing Cryo-chilled zombies pops freezing shrapnel across adjacent swarms.',
  },
  pyro: {
    placementTip:
      'Anchor directly at lane mouths or barricade-forced U-turns so every zombie walks into the flame cone.',
    strength:
      'Pierces unlimited packed targets in its cone and applies lingering Burn damage over time.',
    weakness:
      'Short reach requires forward positioning and clear line-of-sight past Tall Obstacles.',
    synergyCombo:
      'Thermal Detonation — Pyro Burn primes targets for Mortar shells and Railgun lances to detonate.',
  },
  gunboat: {
    placementTip:
      'Deploy inside blue Water basins along river crossings to add firepower without using land build space.',
    strength:
      'Strong mid-range twin naval cannons with solid armor pierce and upgradeable shockwave splash.',
    weakness:
      'Strictly restricted to Water tiles and blocked by Tall Obstacles between shore and road.',
    synergyCombo:
      'Cryo Shatter — rapid twin kinetic volleys rapidly trigger shatter bursts on chilled shoreline packs.',
  },
  barricade: {
    placementTip:
      'Snap onto yellow # Barricade Slots, then tap it to choose 1 of 4 invincible branches: Spike Strip, Slime Strip, Turret Platform, or Spotlight Beacon.',
    strength:
      'Stays 100% indestructible! Spike/Slime open their lane into a full-lane hazard; Platform hosts a boosted turret; Spotlight marks targets in an aimable cone.',
    weakness:
      'Cannot seal 100% of paths—later sectors limit barricade slots, so combine specializations with multi-lane coverage.',
    synergyCombo:
      'High Ground & Spotlight — mount Flak or Railgun on a Turret Platform and mark bosses with a Spotlight Beacon.',
  },
  cryo: {
    placementTip:
      'Center near lane junctions so each radial pulse chills multiple intersecting routes at once.',
    strength:
      'Heavy AoE slow clumps runners and brutes tightly together, multiplying every AoE turret nearby.',
    weakness:
      'Modest direct pulse damage—needs kinetic or explosive follow-up to secure kills.',
    synergyCombo:
      'Cryo Shatter — chilled enemies killed by Vulcan or Gunboats burst into icy shrapnel.',
  },
  railgun: {
    placementTip:
      'Lock its firing cone straight down the longest unobstructed road lane for maximum multi-target pierce.',
    strength:
      'Massive single-line armor pierce that cleaves armored Brutes, Juggernauts, and Bosses.',
    weakness:
      'Slow capacitor reload and locked cone angle require deliberate Stage-2 aiming with clear LOS.',
    synergyCombo:
      'Armor Shred (+20% DMG) & Thermal Detonation — shreds bosses while detonating burning lines.',
  },
  mortar: {
    placementTip:
      'Tuck safely behind Tall Obstacles outside the 72u minimum range and lock aim onto key choke intersections.',
    strength:
      'Global map reach that arcs cleanly over Tall Obstacles with concussion stun and shrinking scatter.',
    weakness:
      'Slow shell travel time struggles against lone sprinters unless slowed or funneled first.',
    synergyCombo:
      'Thermal Detonation — landing HE shells on Pyro-burning hordes triggers fiery blast shockwaves.',
  },
  tesla: {
    placementTip:
      'Place beside dense bends or Slime Strips so lightning jumps cleanly across tightly packed swarms.',
    strength:
      'High-voltage arcs bounce between clustered enemies instantly with zero travel time and late-tier stun.',
    weakness:
      'Loses efficiency against lone isolated targets without nearby enemies to chain into.',
    synergyCombo:
      'Crowd Control — Slime Strips and Cryo keep packs bunched inside Tesla jump reach.',
  },
  acid: {
    placementTip:
      'Cover heavy-armor lanes to melt Brutes, Riot Shielders, and Bosses with corrosive splash.',
    strength:
      'Armor-melting splash applies ongoing corrosive damage, Armor Shred, and bonus damage vulnerability.',
    weakness:
      'Moderate projectile speed—performs best against slowed groups and chunky fronts.',
    synergyCombo:
      'Melt & Shred — pairs with Vulcan, Gunboat, and Flak to chew through stripped bosses.',
  },
  radar: {
    placementTip:
      'Centralize inside your main turret cluster so its aura links to as many damage dealers as possible.',
    strength:
      'Amplifies range, fire rate, and (with upgrades) damage and armor pierce of every nearby turret.',
    weakness:
      'Deals zero damage on its own—only worth building when surrounded by active combat turrets.',
    synergyCombo:
      'Kill-Box Multiplier — supercharges perched Turret Platform weapons, Railguns, and Flak cannons.',
  },
  flak: {
    placementTip:
      'Set priority to Armored or Strongest and give it long sightlines on boss and Brute lanes.',
    strength:
      'Single-target rapid-fire ramp-up shreds tough enemies and bosses faster the longer it stays locked on.',
    weakness:
      'Resets its damage ramp when switching targets—pair with swarm-clearing turrets for trash waves.',
    synergyCombo:
      'Boss Melt — Radar + Spotlight Beacon + Acid Spitter pushes Flak into massive boss DPS.',
  },
};

/**
 * Progressive Illustrated Field Manual (`v0.9.5-alpha`):
 * - Basics: 5 fully theme-aware tactical SVG diagrams (crisp in Daylight & all 5 themes)
 * - Turrets: Live Level-1 Canvas sprites + discovery-gated `[ CLASSIFIED — UNLOCK IN ARMORY ]` cards
 * - Enemies: Embedded Enemy & Boss Roster with `[ UNDISCOVERED THREAT ]` gating
 */
export const TutorialManualPanel: React.FC<TutorialManualPanelProps> = ({
  unlockedTowers,
  seenEnemies,
  adminMode = false,
}) => {
  const [subTab, setSubTab] = useState<ManualSubTab>('guide');
  const unlockedTowerSet = new Set<string>(unlockedTowers);
  const unlockedTurretCount = TOWER_DEFS.filter((t) =>
    unlockedTowerSet.has(t.id)
  ).length;

  return (
    <div data-testid="tutorial-manual-panel" className="w-full space-y-4">
      {/* Sub-tab Switcher */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-xl p-3.5 sm:px-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xl font-bold tracking-wide text-[var(--sf-text)] leading-tight">
              Field Manual
            </h2>
            {adminMode && (
              <span className="px-2 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-500/50 text-[var(--sf-admin-text)] font-mono-num text-[11px] font-extrabold uppercase tracking-wider">
                ADMIN
              </span>
            )}
          </div>
          <p className="text-[13px] text-[var(--sf-text-muted)] mt-0.5">
            Combat doctrine, unlocked turret dossiers, and identified hostile specimens.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Manual Sections"
          className="grid grid-cols-3 sm:flex items-center bg-[var(--sf-surface-2)] border border-[var(--sf-border)] rounded-xl p-1 shrink-0 gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'guide'}
            data-testid="manual-subtab-guide"
            onClick={() => {
              const audio = getSharedAudio();
              audio.unlockFromGesture();
              audio.playMenuTab();
              getSharedHaptics().uiTap();
              setSubTab('guide');
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-[13px] font-bold transition-colors min-h-[48px] ${
              subTab === 'guide'
                ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
            }`}
          >
            <Compass className="w-4 h-4 shrink-0" />
            <span>Basics</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'turrets'}
            data-testid="manual-subtab-turrets"
            onClick={() => {
              const audio = getSharedAudio();
              audio.unlockFromGesture();
              audio.playMenuTab();
              getSharedHaptics().uiTap();
              setSubTab('turrets');
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-[13px] font-bold transition-colors min-h-[48px] ${
              subTab === 'turrets'
                ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
            }`}
          >
            <Crosshair className="w-4 h-4 shrink-0" />
            <span>
              Turrets ({unlockedTurretCount}/{TOWER_DEFS.length})
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'roster'}
            data-testid="manual-subtab-roster"
            onClick={() => {
              const audio = getSharedAudio();
              audio.unlockFromGesture();
              audio.playMenuTab();
              getSharedHaptics().uiTap();
              setSubTab('roster');
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-[13px] font-bold transition-colors min-h-[48px] ${
              subTab === 'roster'
                ? 'bg-[var(--sf-accent)] text-[var(--sf-accent-fg)]'
                : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
            }`}
          >
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              Enemies ({seenEnemies.length}/{ENEMY_DEFS.length})
            </span>
          </button>
        </div>
      </div>

      {subTab === 'guide' ? (
        <div
          data-testid="illustrated-tactical-guide"
          className="grid grid-cols-1 md:grid-cols-2 gap-3.5"
        >
          {/* 1. Drag & Place + 2-Stage Aiming */}
          <article
            data-testid="tutorial-card-placement"
            className="bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-xl p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]">
                01 · Deployment
              </span>
              <span className="text-[11px] font-mono-num text-[var(--sf-text-muted)]">
                Drop &amp; Lock
              </span>
            </div>

            <div className="rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] overflow-hidden">
              <svg
                viewBox="0 0 320 120"
                className="w-full h-auto aspect-[320/120] block"
                preserveAspectRatio="xMidYMid meet"
                role="img"
                aria-label="Diagram of dragging a turret from the tray onto a valid tactical pad and locking aim"
              >
                <defs>
                  <pattern id="tutGrid1" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path
                      d="M 20 0 L 0 0 0 20"
                      fill="none"
                      stroke="var(--sf-border)"
                      strokeWidth="1"
                    />
                  </pattern>
                </defs>
                <rect width="320" height="120" fill="url(#tutGrid1)" />
                {/* Tray card */}
                <rect
                  x="14"
                  y="34"
                  width="52"
                  height="54"
                  rx="7"
                  fill="var(--sf-diagram-card)"
                  stroke="var(--sf-secondary)"
                  strokeWidth="1.5"
                />
                <circle cx="40" cy="56" r="10" fill="#f59e0b" stroke="var(--sf-text)" strokeWidth="1.4" />
                <rect x="46" y="53" width="10" height="6" rx="1.5" fill="var(--sf-text-secondary)" />
                <text x="40" y="79" textAnchor="middle" fill="var(--sf-text)" fontSize="9" fontWeight="700">
                  $60
                </text>
                {/* Curved drag arc */}
                <path
                  d="M 72 58 Q 116 20 156 54"
                  fill="none"
                  stroke="var(--sf-secondary)"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                />
                <polygon points="158,56 148,50 152,43" fill="var(--sf-secondary)" />
                {/* Valid placement pad */}
                <circle
                  cx="174"
                  cy="60"
                  r="34"
                  fill="var(--sf-success-soft)"
                  stroke="var(--sf-success-border)"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
                <circle cx="174" cy="60" r="12" fill="#f59e0b" stroke="var(--sf-success-text)" strokeWidth="2" />
                <rect x="180" y="57" width="12" height="6" rx="1.5" fill="var(--sf-text)" />
                {/* Confirm badge */}
                <rect x="228" y="32" width="76" height="24" rx="6" fill="#059669" />
                <text x="266" y="47" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800">
                  CONFIRM ✓
                </text>
                <rect
                  x="228"
                  y="64"
                  width="76"
                  height="22"
                  rx="6"
                  fill="var(--sf-diagram-card)"
                  stroke="var(--sf-border-strong)"
                  strokeWidth="1.2"
                />
                <text x="266" y="78" textAnchor="middle" fill="var(--sf-text-secondary)" fontSize="9" fontWeight="700">
                  MULTI-PLACE
                </text>
              </svg>
            </div>

            <div>
              <h3 className="font-display text-lg font-bold text-[var(--sf-text)] mb-1">
                Drag, Lock &amp; 2-Stage Aim
              </h3>
              <p className="text-[13px] text-[var(--sf-text-secondary)] leading-relaxed">
                Pull any turret out of the tray onto open terrain to enter{' '}
                <strong className="text-[var(--sf-text)]">Drop &amp; Lock</strong>. Reposition freely, toggle{' '}
                <strong className="text-[var(--sf-text)]">Multi-Place</strong> for rapid lines, then confirm. Railguns and Mortars add a quick Stage-2 aim lock for beam angles or target zones.
              </p>
            </div>
          </article>

          {/* 2. Hard Maze Barricading */}
          <article
            data-testid="tutorial-card-mazing"
            className="bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-xl p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]">
                02 · Path Control
              </span>
              <span className="text-[11px] font-mono-num text-[var(--sf-text-muted)]">
                Dynamic Routing
              </span>
            </div>

            <div className="rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] overflow-hidden">
              <svg
                viewBox="0 0 320 120"
                className="w-full h-auto aspect-[320/120] block"
                preserveAspectRatio="xMidYMid meet"
                role="img"
                aria-label="Diagram showing a barricade blocking a short lane and rerouting zombies through a kill-box"
              >
                {/* Lanes */}
                <path d="M 18 32 H 302" stroke="var(--sf-diagram-road)" strokeWidth="18" strokeLinecap="round" />
                <path d="M 18 88 H 302" stroke="var(--sf-diagram-road)" strokeWidth="18" strokeLinecap="round" />
                <path d="M 94 32 V 88 M 228 32 V 88" stroke="var(--sf-diagram-road)" strokeWidth="16" />
                {/* Blocked direct route */}
                <line
                  x1="112"
                  y1="32"
                  x2="210"
                  y2="32"
                  stroke="var(--sf-danger-text)"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                  opacity="0.75"
                />
                {/* Barricade block */}
                <rect x="148" y="21" width="26" height="22" rx="4" fill="#3a3319" stroke="#eab308" strokeWidth="2" />
                <line x1="154" y1="23" x2="160" y2="41" stroke="#eab308" strokeWidth="2" />
                <line x1="162" y1="23" x2="168" y2="41" stroke="#eab308" strokeWidth="2" />
                {/* Rerouted killbox path */}
                <path
                  d="M 24 32 H 94 V 88 H 228 V 32 H 294"
                  fill="none"
                  stroke="var(--sf-secondary)"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <polygon points="298,32 288,26 288,38" fill="var(--sf-secondary)" />
                {/* Killbox turret */}
                <circle cx="161" cy="60" r="11" fill="#ea580c" stroke="var(--sf-surface)" strokeWidth="1.8" />
                <circle
                  cx="161"
                  cy="60"
                  r="24"
                  fill="var(--sf-accent-soft)"
                  stroke="var(--sf-accent)"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
                {/* Spawn & Core tags */}
                <text x="20" y="16" fill="var(--sf-danger-text)" fontSize="9" fontWeight="800">
                  SPAWN
                </text>
                <text x="272" y="16" fill="var(--sf-success-text)" fontSize="9" fontWeight="800">
                  CORE
                </text>
              </svg>
            </div>

            <div>
              <h3 className="font-display text-lg font-bold text-[var(--sf-text)] mb-1">
                Barrier Mazing &amp; Choke Points
              </h3>
              <p className="text-[13px] text-[var(--sf-text-secondary)] leading-relaxed">
                Drop <strong className="text-[var(--sf-text)]">Barricades</strong> on yellow <code className="font-mono-num text-[var(--sf-accent-text)]">#</code> slots to seal direct shortcuts. Swarms split across lanes and adapt around kill-zones in real time—later sectors limit blocking freedom, so prepare overlapping multi-lane coverage.
              </p>
            </div>
          </article>

          {/* 3. Independent 4-Track Upgrades & Visual Evolutions */}
          <article
            data-testid="tutorial-card-upgrades"
            className="bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-xl p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--sf-success-soft)] border border-[var(--sf-success-border)] text-[var(--sf-success-text)]">
                03 · Weapon Evolution
              </span>
              <span className="text-[11px] font-mono-num text-[var(--sf-text-muted)]">
                4 Independent Tracks
              </span>
            </div>

            <div className="rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] overflow-hidden">
              <svg
                viewBox="0 0 320 120"
                className="w-full h-auto aspect-[320/120] block"
                preserveAspectRatio="xMidYMid meet"
                role="img"
                aria-label="Diagram showing a turret evolving across Damage, Fire Rate, Range, and Unique Perk upgrade tracks"
              >
                {/* Base turret */}
                <circle
                  cx="52"
                  cy="60"
                  r="24"
                  fill="var(--sf-diagram-card)"
                  stroke="var(--sf-border-strong)"
                  strokeWidth="1.5"
                />
                <rect x="44" y="52" width="14" height="16" rx="3" fill="#f59e0b" />
                <rect x="57" y="57" width="13" height="6" rx="1.5" fill="var(--sf-text-muted)" />
                <text x="52" y="100" textAnchor="middle" fill="var(--sf-text-muted)" fontSize="9" fontWeight="700">
                  MK I
                </text>
                {/* Evolution arrow */}
                <path d="M 84 60 H 116" stroke="var(--sf-accent)" strokeWidth="2.4" />
                <polygon points="122,60 112,54 112,66" fill="var(--sf-accent)" />
                {/* Evolved quad turret */}
                <circle
                  cx="158"
                  cy="60"
                  r="27"
                  fill="var(--sf-accent-soft)"
                  stroke="var(--sf-accent)"
                  strokeWidth="1.8"
                />
                <rect x="145" y="48" width="20" height="24" rx="4" fill="#d97706" stroke="#fde68a" strokeWidth="1.4" />
                <rect x="164" y="49" width="16" height="4" rx="1" fill="var(--sf-text)" />
                <rect x="164" y="55" width="18" height="4" rx="1" fill="var(--sf-text)" />
                <rect x="164" y="61" width="18" height="4" rx="1" fill="var(--sf-text)" />
                <rect x="164" y="67" width="16" height="4" rx="1" fill="var(--sf-text)" />
                <text x="158" y="102" textAnchor="middle" fill="var(--sf-accent-text)" fontSize="9" fontWeight="800">
                  EVOLVED
                </text>
                {/* Track bars */}
                <g transform="translate(202, 22)">
                  <text x="0" y="9" fill="var(--sf-danger-text)" fontSize="9" fontWeight="700">
                    DMG
                  </text>
                  <rect x="30" y="2" width="76" height="8" rx="3" fill="var(--sf-diagram-track)" />
                  <rect x="30" y="2" width="58" height="8" rx="3" fill="#ef4444" />
                  <text x="0" y="31" fill="var(--sf-secondary-text)" fontSize="9" fontWeight="700">
                    ROF
                  </text>
                  <rect x="30" y="24" width="76" height="8" rx="3" fill="var(--sf-diagram-track)" />
                  <rect x="30" y="24" width="64" height="8" rx="3" fill="var(--sf-secondary)" />
                  <text x="0" y="53" fill="var(--sf-success-text)" fontSize="9" fontWeight="700">
                    RNG
                  </text>
                  <rect x="30" y="46" width="76" height="8" rx="3" fill="var(--sf-diagram-track)" />
                  <rect x="30" y="46" width="44" height="8" rx="3" fill="#10b981" />
                  <text x="0" y="75" fill="var(--sf-star-text)" fontSize="9" fontWeight="700">
                    PERK
                  </text>
                  <rect x="30" y="68" width="76" height="8" rx="3" fill="var(--sf-diagram-track)" />
                  <rect x="30" y="68" width="76" height="8" rx="3" fill="#f59e0b" />
                </g>
              </svg>
            </div>

            <div>
              <h3 className="font-display text-lg font-bold text-[var(--sf-text)] mb-1">
                2-Stage Upgrade Preview &amp; Evolutions
              </h3>
              <p className="text-[13px] text-[var(--sf-text-secondary)] leading-relaxed">
                Tap any placed tower to open its 3-button radial wheel, then open the{' '}
                <strong className="text-[var(--sf-text)]">Upgrade Sheet</strong>. Tap a track once to preview its next silhouette and ghost range ring; tap again to confirm and evolve the chassis.
              </p>
            </div>
          </article>

          {/* 4. Combined-Arms Synergies */}
          <article
            data-testid="tutorial-card-synergies"
            className="bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-xl p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]">
                04 · Combined Arms
              </span>
              <span className="text-[11px] font-mono-num text-[var(--sf-text-muted)]">
                3 Status Combos
              </span>
            </div>

            <div className="rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] overflow-hidden">
              <svg
                viewBox="0 0 320 120"
                className="w-full h-auto aspect-[320/120] block"
                preserveAspectRatio="xMidYMid meet"
                role="img"
                aria-label="Diagram of the three Combined Arms Synergies: Thermal Detonation, Cryo Shatter, and Railgun Armor Shred"
              >
                {/* Combo 1: Thermal Detonation */}
                <rect
                  x="10"
                  y="14"
                  width="94"
                  height="92"
                  rx="8"
                  fill="var(--sf-diagram-card)"
                  stroke="#f97316"
                  strokeWidth="1.4"
                />
                <circle cx="57" cy="46" r="18" fill="rgba(249,115,22,0.18)" stroke="#f97316" strokeWidth="1.6" strokeDasharray="3 2" />
                <circle cx="57" cy="46" r="8" fill="#ea580c" />
                <text x="57" y="80" textAnchor="middle" fill="var(--sf-accent-text)" fontSize="9" fontWeight="800">
                  DETONATE
                </text>
                <text x="57" y="95" textAnchor="middle" fill="var(--sf-text-muted)" fontSize="8">
                  Burn + Mortar
                </text>

                {/* Combo 2: Cryo Shatter */}
                <rect
                  x="113"
                  y="14"
                  width="94"
                  height="92"
                  rx="8"
                  fill="var(--sf-diagram-card)"
                  stroke="var(--sf-secondary)"
                  strokeWidth="1.4"
                />
                <polygon points="160,30 171,46 160,62 149,46" fill="var(--sf-secondary)" stroke="var(--sf-surface)" strokeWidth="1.2" />
                <line x1="160" y1="46" x2="184" y2="34" stroke="var(--sf-secondary)" strokeWidth="1.6" />
                <line x1="160" y1="46" x2="184" y2="58" stroke="var(--sf-secondary)" strokeWidth="1.6" />
                <line x1="160" y1="46" x2="136" y2="34" stroke="var(--sf-secondary)" strokeWidth="1.6" />
                <text x="160" y="80" textAnchor="middle" fill="var(--sf-secondary-text)" fontSize="9" fontWeight="800">
                  SHATTER
                </text>
                <text x="160" y="95" textAnchor="middle" fill="var(--sf-text-muted)" fontSize="8">
                  Chill + Kinetic
                </text>

                {/* Combo 3: Armor Shred */}
                <rect
                  x="216"
                  y="14"
                  width="94"
                  height="92"
                  rx="8"
                  fill="var(--sf-diagram-card)"
                  stroke="#d97706"
                  strokeWidth="1.4"
                />
                <line x1="224" y1="46" x2="302" y2="46" stroke="#6366f1" strokeWidth="4" />
                <circle cx="263" cy="46" r="12" fill="none" stroke="#ea580c" strokeWidth="2" strokeDasharray="4 3" />
                <text x="263" y="80" textAnchor="middle" fill="var(--sf-star-text)" fontSize="9" fontWeight="800">
                  SHRED +20%
                </text>
                <text x="263" y="95" textAnchor="middle" fill="var(--sf-text-muted)" fontSize="8">
                  Railgun Beam
                </text>
              </svg>
            </div>

            <div>
              <h3 className="font-display text-lg font-bold text-[var(--sf-text)] mb-1">
                Stack Elements to Multiply DPS
              </h3>
              <p className="text-[13px] text-[var(--sf-text-secondary)] leading-relaxed">
                Pair <strong className="text-[var(--sf-accent-text)]">Pyro + Mortar/Railgun</strong> for fiery Thermal Detonations, finish <strong className="text-[var(--sf-secondary-text)]">Cryo-chilled</strong> swarms with Vulcan/Gunboats to trigger Cryo Shatter shrapnel, and pierce Bosses with <strong className="text-[var(--sf-star-text)]">Railguns</strong> to amplify all incoming damage by +20%.
              </p>
            </div>
          </article>

          {/* 5. Economy, Biomass & Defending the Core (Full Width on md+) */}
          <article
            data-testid="tutorial-card-core"
            className="md:col-span-2 bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-xl p-4 flex flex-col sm:flex-row gap-4 items-center"
          >
            <div className="w-full sm:w-[270px] shrink-0 rounded-lg bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] overflow-hidden">
              <svg
                viewBox="0 0 280 108"
                className="w-full h-auto aspect-[280/108] block"
                preserveAspectRatio="xMidYMid meet"
                role="img"
                aria-label="Diagram of Core Defense, Stars unlocking Armory towers, and Biomass upgrading the endless Skill Tree"
              >
                {/* Core Hexagon */}
                <polygon points="48,20 74,35 74,65 48,80 22,65 22,35" fill="#047857" stroke="#34d399" strokeWidth="2.2" />
                <text x="48" y="54" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800">
                  CORE
                </text>
                <text x="48" y="96" textAnchor="middle" fill="var(--sf-success-text)" fontSize="8" fontWeight="700">
                  HOLD 100% HP
                </text>
                {/* Arrows */}
                <path d="M 86 40 H 126" stroke="#f59e0b" strokeWidth="2" />
                <polygon points="130,40 122,35 122,45" fill="#f59e0b" />
                <path d="M 86 68 H 126" stroke="#10b981" strokeWidth="2" />
                <polygon points="130,68 122,63 122,73" fill="#10b981" />
                {/* Two currencies */}
                <rect
                  x="136"
                  y="24"
                  width="132"
                  height="28"
                  rx="6"
                  fill="var(--sf-diagram-card)"
                  stroke="#f59e0b"
                  strokeWidth="1.4"
                />
                <text x="202" y="42" textAnchor="middle" fill="var(--sf-star-text)" fontSize="10" fontWeight="800">
                  ★ STARS → ARMORY
                </text>
                <rect
                  x="136"
                  y="58"
                  width="132"
                  height="28"
                  rx="6"
                  fill="var(--sf-diagram-card)"
                  stroke="#10b981"
                  strokeWidth="1.4"
                />
                <text x="202" y="76" textAnchor="middle" fill="var(--sf-bio-text)" fontSize="10" fontWeight="800">
                  DNA BIOMASS → SKILLS
                </text>
              </svg>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="font-mono-num text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--sf-success-soft)] border border-[var(--sf-success-border)] text-[var(--sf-success-text)]">
                  05 · Command Economy
                </span>
                <span className="text-[11px] font-mono-num text-[var(--sf-text-muted)]">
                  Emergency Pause: Space / P
                </span>
              </div>
              <h3 className="font-display text-lg font-bold text-[var(--sf-text)] mb-1">
                Defend the Core, Bank Biomass &amp; Earn Stars
              </h3>
              <p className="text-[13px] text-[var(--sf-text-secondary)] leading-relaxed">
                Call waves early while the cash bonus is high, or tap <strong className="text-[var(--sf-text)]">Emergency Pause (Space/P)</strong> to plan maze adjustments at <code className="font-mono-num">0x</code>. Every kill banks permanent <strong className="text-[var(--sf-bio-text)]">Biomass</strong> for the endless Skill Tree—even on defeat—while 5-star sector challenges award <strong className="text-[var(--sf-star-text)]">Stars</strong> to unlock new platforms in the Armory.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1">
                <button
                  type="button"
                  onClick={() => {
                    const audio = getSharedAudio();
                    audio.unlockFromGesture();
                    audio.playMenuTab();
                    getSharedHaptics().uiTap();
                    setSubTab('turrets');
                  }}
                  className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[var(--sf-accent-text)] hover:underline min-h-[48px]"
                >
                  <Crosshair className="w-4 h-4" />
                  <span>Browse Turret Dossiers →</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const audio = getSharedAudio();
                    audio.unlockFromGesture();
                    audio.playMenuTab();
                    getSharedHaptics().uiTap();
                    setSubTab('roster');
                  }}
                  className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[var(--sf-secondary-text)] hover:underline min-h-[48px]"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Inspect Enemy Roster →</span>
                </button>
              </div>
            </div>
          </article>

          {/* 6. Mission Flow, Arena Sizes & Multi-Lane Barricade Limits (Full Width on md+) */}
          <article
            data-testid="tutorial-card-arenas"
            className="md:col-span-2 bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-num text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--sf-secondary-soft)] border border-[var(--sf-secondary-border)] text-[var(--sf-secondary-text)]">
                06 · Mission Flow &amp; Arenas
              </span>
              <span className="text-[11px] font-mono-num text-[var(--sf-text-muted)]">
                Biome → Level → Mode
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[13px]">
              <div className="rounded-lg bg-[var(--sf-surface-2)] border border-[var(--sf-border)] p-3 space-y-1">
                <div className="font-display text-base font-bold text-[var(--sf-text)]">
                  3-Stage Deployment
                </div>
                <p className="text-[var(--sf-text-secondary)] leading-relaxed">
                  Pick a <strong className="text-[var(--sf-text)]">Biome</strong> pack (starting with{' '}
                  <strong className="text-[var(--sf-text)]">Testing Grounds</strong>), choose a{' '}
                  <strong className="text-[var(--sf-text)]">Sector</strong>, then select{' '}
                  <strong className="text-[var(--sf-text)]">Normal</strong>,{' '}
                  <strong className="text-[var(--sf-text)]">Hardcore</strong>, or{' '}
                  <strong className="text-[var(--sf-text)]">Endless</strong> before deploying.
                </p>
              </div>

              <div className="rounded-lg bg-[var(--sf-surface-2)] border border-[var(--sf-border)] p-3 space-y-1">
                <div className="font-display text-base font-bold text-[var(--sf-text)]">
                  Small · Medium · Large
                </div>
                <p className="text-[var(--sf-text-secondary)] leading-relaxed">
                  Every sector card displays an arena size badge — compact{' '}
                  <strong className="text-[var(--sf-text)]">Small</strong> close-quarters maps, balanced{' '}
                  <strong className="text-[var(--sf-text)]">Medium</strong> layouts, and sprawling{' '}
                  <strong className="text-[var(--sf-text)]">Large</strong> multi-front arenas.
                </p>
              </div>

              <div className="rounded-lg bg-[var(--sf-surface-2)] border border-[var(--sf-border)] p-3 space-y-1">
                <div className="font-display text-base font-bold text-[var(--sf-text)]">
                  Multi-Lane Defense
                </div>
                <p className="text-[var(--sf-text-secondary)] leading-relaxed">
                  Later sectors limit how tightly you can block lanes with{' '}
                  <strong className="text-[var(--sf-text)]">Barricades</strong>, so plan overlapping crossfire across multiple routes instead of relying on one choke point.
                </p>
              </div>
            </div>
          </article>
        </div>
      ) : subTab === 'turrets' ? (
        <div
          data-testid="manual-turrets-panel"
          className="grid grid-cols-1 md:grid-cols-2 gap-3.5"
        >
          {TOWER_DEFS.map((tower) => {
            const unlocked = unlockedTowerSet.has(tower.id);
            const dossier = TURRET_MANUAL_DOSSIERS[tower.id];
            const t1 = tower.tiers[0];

            if (!unlocked) {
              return (
                <article
                  key={tower.id}
                  data-testid={`manual-turret-${tower.id}`}
                  data-unlocked="false"
                  className="bg-[var(--sf-surface)] border border-[var(--sf-border)] rounded-xl p-4 flex items-center gap-3.5 opacity-80"
                >
                  <div className="w-14 h-14 rounded-xl bg-[var(--sf-diagram-bg)] border border-[var(--sf-border)] flex items-center justify-center shrink-0">
                    <TowerSpriteCanvas towerId={tower.id} tier={1} size={46} locked />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-[var(--sf-text-dim)] mb-1">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-mono-num text-xs font-extrabold uppercase tracking-wider">
                        [ CLASSIFIED — UNLOCK IN ARMORY ]
                      </span>
                    </div>
                    <p className="text-xs text-[var(--sf-text-muted)] leading-relaxed">
                      Unlock this platform in the Armory for{' '}
                      <span className="inline-flex items-center gap-0.5 font-mono-num font-bold text-[var(--sf-star-text)]">
                        <StarGlyph filled className="w-3 h-3 inline" />
                        {tower.starUnlockCost}
                      </span>{' '}
                      to reveal full firing doctrine, placement tips, and synergy combos.
                    </p>
                  </div>
                </article>
              );
            }

            return (
              <article
                key={tower.id}
                data-testid={`manual-turret-${tower.id}`}
                data-unlocked="true"
                className="bg-[var(--sf-surface)] border border-[var(--sf-border-strong)] rounded-xl p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-14 h-14 rounded-xl bg-[var(--sf-diagram-bg)] border border-[var(--sf-border-strong)] flex items-center justify-center shrink-0">
                      <TowerSpriteCanvas towerId={tower.id} tier={1} size={48} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display text-lg font-extrabold text-[var(--sf-text)] leading-tight">
                          {tower.name}
                        </h3>
                        <span className="font-mono-num text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] text-[var(--sf-accent-text)]">
                          {tower.shortRole}
                        </span>
                      </div>
                      <div className="text-xs font-mono-num text-[var(--sf-text-muted)] mt-0.5">
                        ${tower.buildCost} ·{' '}
                        {tower.placementType === 'water'
                          ? 'WATER'
                          : tower.placementType === 'barricade'
                            ? '# SLOT'
                            : 'LAND'}{' '}
                        {tower.archetype !== 'barricade'
                          ? `· DMG ${t1.damage} · RNG ${t1.range >= 900 ? 'GLOBAL' : t1.range}`
                          : '· Dynamic BFS Reroute'}
                      </div>
                    </div>
                  </div>
                </div>

                {dossier && (
                  <div className="space-y-2 text-xs leading-relaxed">
                    <div className="rounded-lg bg-[var(--sf-surface-2)] border border-[var(--sf-border)] px-3 py-2">
                      <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-secondary-text)] block mb-0.5">
                        Placement Tip
                      </span>
                      <span className="text-[var(--sf-text-secondary)]">
                        {dossier.placementTip}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="rounded-lg bg-[var(--sf-success-soft)] border border-[var(--sf-success-border)] px-2.5 py-2">
                        <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-success-text)] block mb-0.5">
                          Strength
                        </span>
                        <span className="text-[var(--sf-text)]">
                          {dossier.strength}
                        </span>
                      </div>
                      <div className="rounded-lg bg-[var(--sf-danger-soft)] border border-[var(--sf-danger-border)] px-2.5 py-2">
                        <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-danger-text)] block mb-0.5">
                          Weakness
                        </span>
                        <span className="text-[var(--sf-text)]">
                          {dossier.weakness}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-lg bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] px-3 py-2">
                      <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--sf-accent-text)] block mb-0.5">
                        Synergy Combo
                      </span>
                      <span className="text-[var(--sf-text)]">
                        {dossier.synergyCombo}
                      </span>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <FieldManualModal
          seenEnemies={seenEnemies}
          adminMode={adminMode}
          inMatch={false}
          embedded
        />
      )}
    </div>
  );
};
