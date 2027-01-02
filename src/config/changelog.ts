import { ROADMAP_JOURNEY_NODES } from '../data/roadmap';

export type ChangelogStage = 'Alpha';

export type ChangelogType = 'Major' | 'Update' | 'Fix';

export interface ChangelogEntry {
  version: string;
  stage: ChangelogStage;
  title: string;
  type: ChangelogType;
  /** Tracked user prompts logged for this version (omitted for pre-tracker builds). */
  promptCount?: number;
  changes: string[];
}

export const PRE_TRACKER_COMMIT_BASELINE =
  '96 commits on test ahead of main (be378c8 -> 5202897; exact pre-tracker prompt count archived/untracked)';

export interface TrackedPromptSummary {
  trackedVersions: number;
  totalTrackedPrompts: number;
}

export function getTrackedPromptSummary(
  entries: readonly ChangelogEntry[] = CHANGELOG
): TrackedPromptSummary {
  let trackedVersions = 0;
  let totalTrackedPrompts = 0;
  for (const entry of entries) {
    if (typeof entry.promptCount === 'number' && Number.isFinite(entry.promptCount) && entry.promptCount >= 0) {
      trackedVersions += 1;
      totalTrackedPrompts += entry.promptCount;
    }
  }
  return { trackedVersions, totalTrackedPrompts };
}

export type ChangelogHighlightTone = 'plain' | 'combat' | 'system';

export interface ChangelogTextSegment {
  text: string;
  tone: ChangelogHighlightTone;
}

export type RoadmapStatus = 'done' | 'next' | 'planned' | 'parked';

export interface RoadmapMilestone {
  id: string;
  title: string;
  description: string;
  status: RoadmapStatus;
}

export interface RoadmapStatusGroup {
  status: RoadmapStatus;
  label: string;
  items: RoadmapMilestone[];
}

export const CURRENT_VERSION = 'v0.19.0-alpha';
export const CURRENT_SERIES_NAME = 'Black Market';

export const ROADMAP_STATUS_ORDER: readonly RoadmapStatus[] = [
  'done',
  'next',
  'planned',
  'parked',
] as const;

export const ROADMAP_STATUS_LABELS: Record<RoadmapStatus, string> = {
  done: 'Done',
  next: 'Up Next',
  planned: 'Planned',
  parked: 'Parked',
};

/**
 * Legacy grouped roadmap adapter derived 100% from `src/data/roadmap.ts` (single source of truth).
 */
export const ROADMAP: RoadmapMilestone[] = ROADMAP_JOURNEY_NODES.map((node) => ({
  id: node.id,
  title: node.title,
  description: node.summary,
  status:
    node.status === 'shipped'
      ? 'done'
      : node.status === 'up_next' || node.status === 'in_progress'
        ? 'next'
        : node.status === 'concept'
          ? 'parked'
          : 'planned',
}));

/**
 * Groups roadmap milestones dynamically in display order (Done -> Up Next -> Planned -> Parked).
 */
export function getRoadmapStatusGroups(
  milestones: readonly RoadmapMilestone[] = ROADMAP
): RoadmapStatusGroup[] {
  return ROADMAP_STATUS_ORDER.map((status) => ({
    status,
    label: ROADMAP_STATUS_LABELS[status],
    items: milestones.filter((m) => m.status === status),
  }));
}

/**
 * Keywords highlighted in theme-safe RED (combat & turret changes).
 * Only matched keywords are coloured — never entire sentences.
 */
export const COMBAT_HIGHLIGHT_KEYWORDS: readonly string[] = [
  'Thermal Detonation',
  'Cryo Shatter',
  'Conductive Surge',
  'Spotlight Beacon',
  'Turret Platform',
  'Armor Shred',
  'Armour Shred',
  'Acid Spitter',
  'Bio-Acid Surge',
  'Spike Strip',
  'Slime Strip',
  'Target Priority',
  'Riot Shielder',
  'Armored Brute',
  'Field Medic',
  'Siege-Walker',
  'Breach Commander',
  'Juggernaut',
  'Sector 10',
  'Sector 1',
  'wave density',
  'buff cap',
  'Hardcore',
  'Track C',
  'fire rate',
  'kill-zone',
  'kill-zones',
  'hitboxes',
  'hitbox',
  'Barricades',
  'Barricade',
  'Trap Blueprints',
  'Trap Blueprint',
  'Trap Slots',
  'Trap Slot',
  'Blueprint',
  'Spike',
  'Slime',
  'Lure',
  'Shambler',
  'Sprinter',
  'Hazmat',
  'Vulcan',
  'Pyro',
  'Cryo',
  'Railgun',
  'Mortar',
  'Gunboat',
  'Tesla',
  'Radar',
  'Flak',
  'synergies',
  'synergy',
  'damage',
  'Burn',
  'Bosses',
  'Boss',
  'Range',
  'range',
  'armor',
  'armour',
  'pierce',
  'shred',
  'scatter',
  'cone',
  'splash',
  'stun',
  'slow',
  'muzzle',
  'barrel',
  'Swarm',
  'enemies',
  'enemy',
  'DPS',
  'Signal Jammer',
  'Tunnel Burrower',
  'Brood Carrier',
  'Brood Mites',
  'Siphon Leech',
  'Reactive Breacher',
  'Marksman',
  'Helios Beam',
  'Ripper',
  'Torpedo Barge',
  'Thumper',
  'EMP Disruptor',
  'Bio-Shields',
  'Balance',
  'TP',
];

/**
 * Keywords highlighted in theme-safe BLUE (system & UI fixes/features).
 * Only matched keywords are coloured — never entire sentences.
 */
export const SYSTEM_HIGHLIGHT_KEYWORDS: readonly string[] = [
  'Supply Crates',
  'Upgrades',
  'Relics',
  'Turrets',
  'Economy',
  'Save Data',
  'Biomass',
  'Mobile',
  'UI',
  'Layout',
  'Graphics',
  'Performance',
  'Viewport',
  'Field Manual',
  'Next Wave',
  'Cooldown',
  'Error Boundary',
  'Defeat Summary',
  'Auto-Guide',
  'Skill Tree',
  'Mini Armoury',
  'Upgrade Panel',
  'Armoury',
  'Labels',
  'Map Generator',
  'Map Gen',
  'Canals',
  'Refund',
  'Unlock',
  'Pathing',
  'Cloud Save',
  'localStorage',
  'Side Panel',
  'Main Menu',
  'Pre-Level',
  'Read All',
  'Speed Dial',
  'Speed',
  'Single-Click',
  'Right-Click',
  'Multi-Place',
  'Admin Mode',
  'Admin',
  'Bootcamp.mp3',
  'Notifications',
  'Notification',
  'Soundtrack',
  'Generator',
  'Loadout',
  'Sliders',
  'Slider',
  'Settings',
  'Spotlight',
  'Update Log',
  'Quick Restart',
  'Header',
  'Tutorial',
  'Bootcamp',
  'Changelog',
  'Roadmap',
  'Cosmetics',
  'Account',
  'Armory',
  'Manual',
  'Themes',
  'Theme',
  'Audio',
  'Music',
  'OST',
  'Cleanup',
  'Suno',
  'SFX',
  'Mute',
  'Undo',
  'Ctrl+Z',
  'Seen',
  'Drag',
  'Save',
  'Seed',
  'Camera',
  'Pause',
  'Hotkeys',
  'Hotkey',
  'Keybinds',
  'Keybind',
  'Controls',
  'Escape',
  'Hover',
  'Clone',
  'Copy',
  'Haptics',
  'Reset',
  'Migration',
  'Accessibility',
  'Presets',
  'Crash',
  'FPS',
  'XP',
];

const KEYWORD_TONE_MAP = new Map<string, ChangelogHighlightTone>();
for (const kw of COMBAT_HIGHLIGHT_KEYWORDS) {
  KEYWORD_TONE_MAP.set(kw.toLowerCase(), 'combat');
}
for (const kw of SYSTEM_HIGHLIGHT_KEYWORDS) {
  KEYWORD_TONE_MAP.set(kw.toLowerCase(), 'system');
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const ALL_HIGHLIGHT_KEYWORDS = [
  ...COMBAT_HIGHLIGHT_KEYWORDS,
  ...SYSTEM_HIGHLIGHT_KEYWORDS,
].sort((a, b) => b.length - a.length);

// Match whole tokens/phrases cleanly without splitting words like "range" inside "orange" or "XP" inside "EXP"
const HIGHLIGHT_REGEX = new RegExp(
  `(?<![A-Za-z0-9])(${ALL_HIGHLIGHT_KEYWORDS.map(escapeRegExp).join('|')})(?![A-Za-z0-9])`,
  'gi'
);

/**
 * Splits a changelog bullet sentence into plain text and keyword-only colour segments.
 */
export function parseChangelogHighlightSegments(
  text: string
): ChangelogTextSegment[] {
  if (!text) return [];
  const segments: ChangelogTextSegment[] = [];
  let lastIndex = 0;

  HIGHLIGHT_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = HIGHLIGHT_REGEX.exec(text)) !== null) {
    const start = match.index;
    const matchedText = match[0];
    if (start > lastIndex) {
      segments.push({ text: text.slice(lastIndex, start), tone: 'plain' });
    }
    const tone = KEYWORD_TONE_MAP.get(matchedText.toLowerCase()) ?? 'plain';
    segments.push({ text: matchedText, tone });
    lastIndex = start + matchedText.length;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), tone: 'plain' });
  }

  return segments;
}

/**
 * Data-driven build history, ordered newest first.
 * Each bullet is one short, punchy sentence with colour-coded key words.
 */
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: 'v0.19.0-alpha',
    stage: 'Alpha',
    title: '11-Boss Campaign Roster & 3-Phase Apex Sovereign',
    type: 'Major',
    promptCount: 1,
    changes: [
      'Added 11 unique Bosses across Bootcamp and Sectors 1–10 with distinct 2.5D rigs and roles.',
      'Capped Sector 10 with the 3-phase Black-Site Sovereign finale and 3 fracturing command units.',
      'Added clear ground warning rings, stun arcs, sprint overheat windows, and shield regen cues.',
      'Routed B1, B2, and B3 Boss OST themes across Bootcamp, Sectors 1–10, and Endless Apex waves.',
      'Upgraded the Field Manual with 11 Boss dossiers, weakness tips, and spoiler-safe Phase 3 intel.',
    ],
  },
  {
    version: 'v0.18.12-alpha',
    stage: 'Alpha',
    title: 'War-Room Radar Roadmap, Sector Recon & Portrait Polish',
    type: 'Update',
    promptCount: 1,
    changes: [
      'Upgraded the Roadmap into a War-Room radar map with drag inertia, lock-on brackets, and List View toggle.',
      'Replaced the crowded menu strip with a clean Mini-Radar showing live build linked to Up Next.',
      'Turned Upcoming Biomes into an interactive Sector Recon Radar with classified intel reveals.',
      'Added tap-to-peek classified radar badges across Armoury, Themes, Manual, and Black Market locks.',
      'Fixed portrait SWARMFRONT logo clipping and wrapped the Bootcamp Training card subtitle cleanly.',
    ],
  },
  {
    version: 'v0.18.11-alpha',
    stage: 'Alpha',
    title: 'Skippable Boot Intro Video & Auth Front Page',
    type: 'Update',
    promptCount: 1,
    changes: [
      'Added skippable /intro.mp4 boot video with Tap to Start fallback for unmuted mobile playback.',
      'Skipped or finished intro fades out over 400ms with audio ramp straight into the Login screen.',
      'Added Login as Tester front page with Google, Apple, and Email slots marked Coming Soon.',
      'Held M1–M5 menu music silent during intro and auth screens until entering the Main Menu.',
      'Added once-per-session skip memory and a Replay Intro button on the front page.',
    ],
  },
  {
    version: 'v0.18.10-alpha',
    stage: 'Alpha',
    title: 'Plain-English Turret Stat & Range Clarity Pass',
    type: 'Update',
    promptCount: 1,
    changes: [
      'Added a shared unit-formatting helper anchored to the real tactical tile size and lane width.',
      'Replaced player-facing raw coordinate units with readable tile distances and blast size tiers across all 16 turrets and Trap Blueprint.',
      'Updated live canvas range, blast, scatter, and minimum-range preview labels to use plain-English tile readouts.',
      'Allowed docked side-rail telemetry chips to wrap cleanly without clipping at narrow portrait or landscape widths.',
    ],
  },
  {
    version: 'v0.18.9-alpha',
    stage: 'Alpha',
    title: 'Map Visual Cleanup & Compact Landscape Docked Rails',
    type: 'Update',
    promptCount: 1,
    changes: [
      'Clipped water details inside pool curves and softened submerged footings beneath deep water.',
      'Removed stray radar crosshair and crate stamps from outer portrait and landscape margins.',
      'Fixed the detached dark north flap on boulders by skipping roof eaves on rocks and circles.',
      'Deepened 2.5D south walls and SE shadows, boosted border debris, and smoothed spawn corners.',
      'Added full-height docked side rails for compact landscape phones with zero top/bottom bars.',
    ],
  },
  {
    version: 'v0.18.8-alpha',
    stage: 'Alpha',
    title: 'AI Transparency Panel, Prompt Counter & Rule Hygiene',
    type: 'Update',
    promptCount: 1,
    changes: [
      'Added a compact "How Swarmfront Is Built" AI transparency panel inside the Update Log.',
      'Added optional per-version promptCount tracking (starting at 1 for v0.18.8-alpha; older builds stay unmarked).',
      'Recorded the pre-tracker Git commit baseline separately from exact prompt counts.',
      'Updated project rules for the 25-track OST, future CDN packs, and standalone commit output lines.',
    ],
  },
  {
    version: 'v0.18.7-alpha',
    stage: 'Alpha',
    title: 'Map Visual Punch Pass, Quay Water & Landscape Mobile HUD',
    type: 'Update',
    changes: [
      'Enforced stronger contrast with solid filled tarmac roads, quiet build slots, and recessed borders.',
      'Added procedural surface grit, concrete slab joints, and deterministic wall/border weathering debris.',
      'Added 2.5D south-extruded rocks, containers, and bunkers plus north roof eaves above ground decals.',
      'Rebuilt water basins as recessed concrete quays with caisson footings, broken foam, glints, and bridges.',
      'Added breached blast gates, armored HQ helipads, dressed border aprons, and a 64-crater scar buffer.',
      'Strengthened dark armored outlines on enemies and HP bars across Daylight and Dark themes.',
      'Added responsive portrait and landscape phone HUD layouts with safe-area padding and a Rotate button.',
    ],
  },
  {
    version: 'v0.18.6-alpha',
    stage: 'Alpha',
    title: 'Map Phase 1 Visuals, Strict Combat Layers & Free Re-Aim',
    type: 'Update',
    changes: [
      'Added 15-token OKLCH terrain palettes with darker Daylight roads and lifted dark-theme ground.',
      'Upgraded roads to a smooth 5-pass curved graph with shoulders, curbs, tire ruts, and stop-bars.',
      'Added 3-step contact shadows, unified SE cast shadows, and NW rim bevels to all map obstacles.',
      'Replaced noisy idle grid lines with faint 3px survey ticks and a border vignette (grid fades in when placing).',
      'Capped static map cache DPR at 2.0 with clean ImageBitmap release and strict integer screen blits.',
      'Enforced strict L0-L9 draw order: shots, streams, and flashes render above units; HP bars stay on top.',
      'Added free Re-Aim buttons (hotkey T on PC) for Mortar and Spotlight Beacon with zero credit cost.',
      'Controls in Settings and Manual now clearly show only PC controls on desktop and touch controls on mobile.',
    ],
  },
  {
    version: 'v0.18.5-alpha',
    stage: 'Alpha',
    title: 'Tiered Turret Turn Speeds, Sticky Targeting & Clean Stream Severing',
    type: 'Update',
    changes: [
      'Turrets: Added fixed-step turn speeds & fire-gate cones across all 17 roster entries (zero stat changes).',
      'Targeting: Added sticky target lock with anti-flicker hysteresis and instant re-acquire on kill or exit.',
      'Streams: Small turns sweep smoothly; big target flips cleanly sever ribbons with zero cross-lane bridges.',
      'Controls: Changing target priority manually bypasses lock dwell immediately; previews stay upright.',
    ],
  },
  {
    version: 'v0.18.4-alpha',
    stage: 'Alpha',
    title: 'Snaking Fluid/Spray Streams, Tip-to-Base Barrel Glow & Mobile Admin HUD Fix',
    type: 'Update',
    changes: [
      'Pyro: Snaking fire ribbon, napalm patches & Hazmat deflection cue (Path B rockets preserved).',
      'Acid Spitter: Drooping green jet + short-lived bubbling puddles (Path B sprays caustic mist).',
      'Visuals: Tip-to-base barrel glow & exact muzzle-tip wisps across combat turrets (Radar/Traps clean).',
      'UI: Fixed narrow 390px Admin HUD overlap between 0/8 Prep and ADMIN (zero stat changes).',
    ],
  },
  {
    version: 'v0.18.3-alpha',
    stage: 'Alpha',
    title: 'Shared 4-Tab Armoury Loadout, Quick-Swap Presets, Accessibility & Journey Roadmap',
    type: 'Update',
    changes: [
      'Armoury: Unified post-match, Pause, and menu prep into one 4-tab Armoury with direct sector redeploy buttons.',
      'Loadout: Added turret equipping with zero Vulcan lock, synced Relics, Threat previews, and 3 saved Presets.',
      'Roadmap: Added an interactive horizontal Journey Roadmap synced to live builds, Up Next goals, and 1.0 launch.',
      'Accessibility: Boosted Daylight tab contrast, added keyboard focus traps, and unified UK Armoury copy.',
    ],
  },
  {
    version: 'v0.18.2-alpha',
    stage: 'Alpha',
    title: 'Ripper Sawblade Fix, Full-Roster Ability Scale Audit & Top-Layer Enemy HP Bars',
    type: 'Fix',
    changes: [
      'Ripper: Sized flying saws and Grinder Chakrams to road width with a hollow ring cutout and zero center wedge seams.',
      'Turrets: Right-sized ground puddles, mines, blasts, and Pyro flame cone reach for 1-to-1 hitbox and tooltip parity.',
      'Graphics: Softened overlapping ground decals and moved enemy HP and Bio-Shields bars above all blades and blasts.',
      'Balance: Added shared lane-anchored size clamps so stacked AoE bonuses and DPR scaling never blow past readable bounds.',
    ],
  },
  {
    version: 'v0.18.1-alpha',
    stage: 'Alpha',
    title: '25-Track Original Soundtrack, Layered Stinger Ducking & Dual-Deck Crossfades',
    type: 'Update',
    changes: [
      'OST: Added the 25-track soundtrack across Main Menu, Combat Stages 1–3, Rooms, Bosses, and Stingers.',
      'Audio: Added 3-bus dual-deck crossfades, Pause position memory, and layered ducking with zero hard cuts.',
      'Cleanup: Removed 9 superseded Soundtrack files while keeping all Supply Crates, Turrets, and UI SFX intact.',
      'Performance: Added lazy per-screen streaming with a 4-deck memory cap and graceful missing-file fallback.',
    ],
  },
  {
    version: 'v0.18.0-alpha',
    stage: 'Alpha',
    title: 'Dual 5-Tier Branching Turret Specializations, Combat/Sprite Parity & Upgrade Path Previews',
    type: 'Major',
    changes: [
      'Turrets: Added two mutually exclusive 5-tier weapon specialization paths (Path A vs Path B, T1–T5) for all 16 combat turrets.',
      'Upgrades: Fixed every pre-edit stat, barrel-count, spool, scatter, and death-burst mismatch with single-source tooltips.',
      'Graphics: Built distinct 2.5D weapon rigs, T4–T5 apex armor conduits, exact multi-muzzle spawns, and 14 pooled ground hazard zones.',
      'UI: Added upcoming T1–T5 path previews with Late Wave and Endless/Hardcore badges in the inspector, Armory, and Manual.',
      'Balance: Calibrated T1–T2 early identity, T3 late-wave capstones, and T4–T5 Endless/Hardcore apex costs to live Sector cashflow.',
    ],
  },
  {
    version: 'v0.17.3-alpha',
    stage: 'Alpha',
    title: 'Visual & Effects Overhaul Pass 2 — Articulated 2.5D Enemies, Bosses, Status FX & Crowd LOD',
    type: 'Update',
    changes: [
      'Enemies: Rebuilt all 15 live enemy and Boss archetypes in articulated 2.5D with stride, hover, and walker motion.',
      'Graphics: Added cracked armor collars, frost facets, acid bubbles, burn glints, EMP sparks, and capped death bursts.',
      'Themes: Matched enemy outlines, directional contact shadows, and HP/armor bars across all 12 Light and Dark Themes.',
      'Performance: Cached offscreen 2.5D enemy stamps with automatic crowd/zoom LOD to keep dense swarms at 60 FPS.',
    ],
  },
  {
    version: 'v0.17.2-alpha',
    stage: 'Alpha',
    title: 'Smooth 60 FPS Crate Reel, Tiered T1–T5 Spotlights & Celebratory Victory Panel',
    type: 'Update',
    changes: [
      'Supply Crates: Smooth 60 FPS continuous reel easing with full-bleed fades and T1–T5 spotlight shafts.',
      'Audio: Gentle crate_roulette.mp3 deceleration with smooth start/end fades and click-free skip teardown.',
      'UI: Decluttered Victory panel with flying Stars, Biomass pop-in, High Score crest, and Match Stats drawer.',
      'Performance: Eliminated per-frame React re-renders and layout reads across crate reels and reward arcs.',
    ],
  },
  {
    version: 'v0.17.1-alpha',
    stage: 'Alpha',
    title: 'Visual & Effects Overhaul Pass 1 — 60 FPS Backdrop Cache, 12-Theme Match & 2.5D Turrets',
    type: 'Update',
    changes: [
      'Performance: Cached full-viewport map backdrops and drift-free FPS pacing lock Light Mode at 60 FPS.',
      'Graphics: Rebuilt all 16 live Turrets in 2.5D with cached bases, moving parts, and thermal heat glow.',
      'Themes: Replaced flat dark lane traps and UI scrims with 2.5D housings matched across all 12 Themes.',
      'Cosmetics: Added pluggable SpritePack, ColourSet, and EffectSet registries with 4 starter Colour Sets.',
    ],
  },
  {
    version: 'v0.17.0-alpha',
    stage: 'Alpha',
    title: 'UI Shell Overhaul Phase 1 — Slim Header, Desktop Rail & Pop-Up Crate Reel',
    type: 'Major',
    changes: [
      'Collapsed the Main Menu Header into one slim UI row, moved the series badge to Settings, and hid Read All when read.',
      'Added a desktop sidebar rail, a two-column Armory Layout, high-density Mobile cards, and compact planned drawers.',
      'Framed Supply Crates in a centered pop-up over a dimmed bezel scrim with cached metrics for 60 FPS Performance.',
    ],
  },
  {
    version: 'v0.16.11-alpha',
    stage: 'Alpha',
    title: 'Black Market — Q/E Speed Keybinds, Live Tooltips & Armoury Refund Controls',
    type: 'Update',
    changes: [
      'Switched default Controls for speed down and up to Q and E flanking W, migrating untouched legacy brackets safely.',
      'Added live hover tooltips to the speed and wave UI buttons showing each currently bound key automatically.',
      'Added per-stat downgrade buttons with exact Bio refunds and a live Invested readout inside every Armoury card.',
    ],
  },
  {
    version: 'v0.16.10-alpha',
    stage: 'Alpha',
    title: 'Black Market — Instant Single-Source Crate Reel Audio & Mobile Cleanup',
    type: 'Fix',
    changes: [
      'Started Supply Crates scrolling immediately on tap, removing the opening bass boom and frozen arming wait.',
      'Removed all layered synthetic clicks so the reel plays a single clean Audio track with constant roll timing across every tier.',
      'Cleared Mobile media session cards automatically when crate Audio finishes, skips, closes, or leaves the active UI tab.',
    ],
  },
  {
    version: 'v0.16.9-alpha',
    stage: 'Alpha',
    title: 'Black Market — Tick-Synced Constant Crate Reel & Mobile Spacing',
    type: 'Update',
    changes: [
      'Synced the horizontal 3D Supply Crates reel to extracted Audio beat ticks with a constant roll duration across all rarities.',
      'Widened reel spacing and softened UI edge fades so 3D crates scale cleanly on Mobile and desktop screens without crowding.',
      'Added subtle mud-free Audio deceleration and instant media teardown on skip, close, or background tab switches.',
    ],
  },
  {
    version: 'v0.16.8-alpha',
    stage: 'Alpha',
    title: 'Black Market — Audio-Reactive Spotlights, 3D Steel Slabs & Ballistic Physics',
    type: 'Update',
    changes: [
      'Synced Supply Crates to 25 Hz Audio beat envelopes with an instant music-switch impact and T4/T5 pre-drop silence holds.',
      'Extended the theatre Spotlight rig off-screen across the full viewport with atmospheric haze and live metal UI sheen.',
      'Upgraded crate walls into thick 3D steel slabs that launch outward, bounce once off the floor, and slide cleanly on Mobile and PC.',
    ],
  },
  {
    version: 'v0.16.7-alpha',
    stage: 'Alpha',
    title: 'Black Market — Tier Spotlight Rig & Admin Crate Odds',
    type: 'Update',
    changes: [
      'Replaced Supply Crates seam flashes with a dark theatre vignette and smooth steel panels gliding onto the floor.',
      'Added a rarity-scaled theatre Spotlight rig (1 to 5 overhead beams plus T5 side sweepers) and curved salvage UI flight.',
      'Added Admin crate odds controls with one-tap forced T1–T5 rolls, custom weights, and full player Save isolation.',
    ],
  },
  {
    version: 'v0.16.6-alpha',
    stage: 'Alpha',
    title: 'Black Market — Mobile & Desktop 3D Crate Parity Fix',
    type: 'Fix',
    changes: [
      'Isolated the 3D Supply Crates steel rig from glow and beam layers so Mobile browsers never flatten crate depth.',
      'Added responsive 3D sizing and Camera perspective variables so Mobile and desktop viewports share the same isometric angle.',
      'Added WebKit backface and transform rules on steel faceplates to keep the reveal UI crisp at 60 FPS.',
    ],
  },
  {
    version: 'v0.16.5-alpha',
    stage: 'Alpha',
    title: 'Black Market — Plasma Core Bloom & 3D Seam Light Beams',
    type: 'Update',
    changes: [
      'Replaced the solid inner Supply Crates cube with a soft, borderless plasma bloom that leaves zero sharp corners on breach.',
      'Attached feathered directional 3D light beams directly to the top, side, and front lid seams as panels widen.',
      'Synced seam beam flares to the Audio drop with a smooth fade-out into the rubble UI and gentle reduced-motion dimming.',
    ],
  },
  {
    version: 'v0.16.4-alpha',
    stage: 'Alpha',
    title: 'Black Market — Isometric 3D Crate & Steel Rubble Overhaul',
    type: 'Update',
    changes: [
      'Rebuilt 3D Supply Crates at a true isometric angle with an inner light core bleeding strictly through widening steel seams.',
      'Removed the flat pinwheel burst and grounded solid brushed-steel rubble onto a 3D floor UI with an elliptical Spotlight.',
      'Angled the Armoury crate preview with a slate floor shadow and cleared full-screen blur for smooth 60 FPS mobile UI.',
    ],
  },
  {
    version: 'v0.16.3-alpha',
    stage: 'Alpha',
    title: 'Black Market — Volumetric Reveal, Pity & XP Drops',
    type: 'Update',
    changes: [
      'Extended Supply Crates opening build-up with volumetric core light rays, wider seam leaks, and camera push-in.',
      'Added a persistent 20-roll pity guarantee (85% T4 / 15% T5) tracked on the bay UI and saved inside SF1 codes.',
      'Replaced the flat reveal box with an in-scene 3D rubble showcase, 10 tiered Biomass sprites, and Account XP drops.',
      'Added a laser-reticle dismantle shatter sequence that turns duplicate drops into curved Biomass orb bursts.',
    ],
  },
  {
    version: 'v0.16.2-alpha',
    stage: 'Alpha',
    title: 'Black Market — 3D Crate & Synced Drops',
    type: 'Update',
    changes: [
      'Unified the store into a single 750 Biomass Supply Crates purchase rolling transparently across T1–T5 rarities.',
      'Replaced the flat reveal box with a 3D industrial steel crate UI featuring glowing seam leaks and panel break-aways.',
      'Rescanned T4 and T5 Audio drops and locked detonation directly to live playback timing with smooth track fade-ins.',
      'Preserved stashed Supply Crates, Save Data migration, and reduced-motion comfort across desktop and mobile.',
    ],
  },
  {
    version: 'v0.16.1-alpha',
    stage: 'Alpha',
    title: 'Black Market — Crate Stash & Relic Vault',
    type: 'Update',
    changes: [
      'First-time sector clears and final-wave victories now drop free Supply Crates into your Armoury stash.',
      'Added an unopened Supply Crates stash strip with one-tap opening straight inside the Armoury bay.',
      'Built the Relics Inventory Vault with a 3-slot active bar, tier sorting, and spare Biomass salvage bursts.',
      'Expanded Save Data storage and SF1 codes to persist stashed crates, Relics counts, and active slots safely.',
    ],
  },
  {
    version: 'v0.16.0-alpha',
    stage: 'Alpha',
    title: 'Black Market — 5-Tier Supply Crates & Relics',
    type: 'Major',
    changes: [
      'Added the Black Market tab inside the Armoury with 5-tier 100% Biomass Supply Crates and transparent odds.',
      'Synced crate reveal Audio to waveform peaks, roulette beat cutoffs, and T4/T5 drops with an instant Skip UI.',
      'Added duplicate Biomass salvage bursts with curved orbs and pitch-escalating Web Audio pops.',
      'Stocked crates with Escalation Blueprints, Trap Vouchers, 10 bounded Relics, and 0%-bonus cosmetics.',
    ],
  },
  {
    version: 'v0.15.0-alpha',
    stage: 'Alpha',
    title: 'Escalation — Core Roster & TP Budget',
    type: 'Major',
    changes: [
      'Added 5 new enemies: Signal Jammer, Tunnel Burrower, Brood Carrier, Siphon Leech, and Reactive Breacher.',
      'Unlocked 6 new Turrets in the Armoury: Marksman, Helios Beam, Ripper, Torpedo Barge, Thumper, and EMP Disruptor.',
      'Added Threat Point (TP) wave budgeting so specialists swap cleanly without breaking Iron Curtain Economy.',
      'Expanded Synergies to 20 combos with counters for Burrowers, Bio-Shields, and Reactive Breacher armor caps.',
    ],
  },
  {
    version: 'v0.13.2-alpha',
    stage: 'Alpha',
    title: 'Export & Import Save Code Tool',
    type: 'Update',
    changes: [
      'Added a versioned Save Data export button inside Settings with a one-tap Copy confirmation.',
      'Added strict Save Data import validation with checksum checks and a 1-step confirm before overwriting progress.',
      'Kept Iron Curtain balance, 3s Next Wave Cooldown, and mobile layout unchanged ahead of Cloud Save.',
    ],
  },
  {
    version: 'v0.13.1-alpha',
    stage: 'Alpha',
    title: 'First-Defeat Armoury Guided Tour',
    type: 'Update',
    changes: [
      'Added a one-time Main Menu nudge spotlighting the Armoury after your first non-tutorial defeat with banked Biomass.',
      'Built a non-blocking 3-step Armoury Tutorial covering Biomass buffs, Star unlocks, and Synergies with no forced purchase.',
      'Saved tour progress safely in localStorage with a Replay Tour button inside Settings Alpha / Dev Tools.',
    ],
  },
  {
    version: 'v0.13.0-alpha',
    stage: 'Alpha',
    title: 'Iron Curtain — 2-Run Wall & Series Badge',
    type: 'Major',
    changes: [
      'Locked every Sector 1 to Sector 10 final wave to Heavy Metal Audio cues with synergy-proof Bosses, bonus armor, and denser swarms.',
      'Rebalanced Flak burst, Tesla chain scaling, and continuous Spike Strip / Pyro Burn ticks while smoothing late-sector Economy curves.',
      'Added the Iron Curtain Series Badge to the Main Menu UI with a calm, theme-aware breathing glow and reduced-motion support.',
      'Preserved the 3s Next Wave Cooldown, 1x Bootcamp Speed lock, direct-tap Trap Slots, and 100% / 70% sell Refund rules.',
    ],
  },
  {
    version: 'v0.12.21-alpha',
    stage: 'Alpha',
    title: 'Synergy-Proof Final Waves & DoT Fix',
    type: 'Update',
    changes: [
      'Fixed continuous Spike Strip, Pyro Burn, and Acid ticks so low-DPS hazards no longer floor to 60 DPS per second.',
      'Added 50% slow resistance (35% max slow) on Bosses so stall-and-shred synergy combos stay balanced.',
      'Scaled every final wave from Sector 1 to Sector 10 with bonus armor, denser swarms, and Hazmat/Medic support.',
      'Smoothed late-sector Economy payouts while keeping the 2-run Biomass loop, sell refunds, and cooldowns intact.',
    ],
  },
  {
    version: 'v0.12.20-alpha',
    stage: 'Alpha',
    title: '2-Run Wall Curve, Final-Wave Audio & Balance Pass',
    type: 'Update',
    changes: [
      'Synced the pre-wave warning banner and Heavy Metal Audio cue to trigger on the final wave of every sector.',
      'Tightened Sector 1 cash, Wave 8 HP, and Juggernaut armor for a fair 2-run wall while smoothing the Sector 4 curve.',
      'Trimmed Flak DPS and burst plus capped Tesla chain scaling so Vulcan and Railgun stay competitive.',
      'Plugged Economy bonus stacking by forfeiting overlapping clear cash on early calls while keeping 70% / 100% sell refunds.',
    ],
  },
  {
    version: 'v0.12.19-alpha',
    stage: 'Alpha',
    title: 'Narrow Viewport Battlefield Blackout Fix',
    type: 'Fix',
    changes: [
      'Matched the docked Upgrade Panel breakpoint to the landscape Viewport so narrowed windows never crush the map to zero height.',
      'Capped side drawer width and guarded minimum canvas height across Trap Blueprint and Turret panels on narrow and mobile screens.',
      'Kept the Next Wave Cooldown, Field Manual, Trap Slots, and Bootcamp 1x Speed lock untouched.',
    ],
  },
  {
    version: 'v0.12.18-alpha',
    stage: 'Alpha',
    title: 'Zero-Flash Inspector Drawers & Clear Canvas',
    type: 'Fix',
    changes: [
      'Forced an instant map redraw on resize so opening Trap Blueprint or Upgrade Panel never flashes a blank slate cover.',
      'Locked explicit canvas stacking order and transparent modal overlays across desktop and mobile views.',
      'Kept the Next Wave Cooldown, Field Manual, Trap Slots, and Bootcamp 1x Speed lock untouched.',
    ],
  },
  {
    version: 'v0.12.17-alpha',
    stage: 'Alpha',
    title: 'Clear Upgrade Panel Battlefield View',
    type: 'Fix',
    changes: [
      'Removed the dark backdrop tint behind the Upgrade Panel so the live battlefield stays bright and clear.',
      'Kept the Upgrade Panel crisp and theme-matched over desktop and mobile views with tap-outside close intact.',
      'Preserved the Next Wave Cooldown, Field Manual, Trap Slots, and Bootcamp 1x Speed lock untouched.',
    ],
  },
  {
    version: 'v0.12.16-alpha',
    stage: 'Alpha',
    title: 'Interactive Field Manual & 3s Next Wave Cooldown',
    type: 'Update',
    changes: [
      'Merged the interactive Field Manual with 6 animated Basics demos and an opaque sticky tab header.',
      'Added a 3-second real-time Cooldown after pressing Next Wave or W to prevent spam-calling cash bonuses.',
      'Displayed a clean countdown bar on Next Wave while keeping Auto-Wave, restarts, and Bootcamp prompts smooth.',
    ],
  },
  {
    version: 'v0.12.15-alpha',
    stage: 'Alpha',
    title: 'Bootcamp 1x Speed Lock',
    type: 'Fix',
    changes: [
      'Locked Tutorial Speed back to 1x on wave starts and step transitions so players never get stuck at 0.5x.',
      'Snapped Speed straight back to 1x after the Speed Dial demo finishes and restored full control after Tutorial.',
      'Kept normal levels and restarts defaulting cleanly to 1x Speed while preserving manual changes afterwards.',
    ],
  },
  {
    version: 'v0.12.14-alpha',
    stage: 'Alpha',
    title: 'Direct-Tap Trap Slots & Loadout Cleanup',
    type: 'Update',
    changes: [
      'Removed Trap Blueprint from the Loadout, Mini Armoury, and build hotkeys to free up turret slots.',
      'Turned every empty map Trap Slot into a tappable ghost opening Barricade, Spike, and Slime menus directly.',
      'Added Star-unlock prep for trap branches in the Armoury with Spike unlocked first and Admin Mode override.',
      'Synced the Manual and Bootcamp Tutorial hotkey hints so every prompt matches direct-tap Trap Slots.',
    ],
  },
  {
    version: 'v0.12.13-alpha',
    stage: 'Alpha',
    title: 'Empty Loadout Control & Quick Restart',
    type: 'Update',
    changes: [
      'Removed auto-refill in the Mini Armoury so you can clear your Loadout down to 0 turrets cleanly.',
      'Disabled Deploy until at least 1 turret is equipped with a clear inline prompt to guide setup.',
      'Added a top-bar Quick Restart button with a 2-stage Cancel/Confirm prompt that cleanly resets the run.',
    ],
  },
  {
    version: 'v0.12.12-alpha',
    stage: 'Alpha',
    title: 'Bootcamp Spotlight & Upgrade Panel Flow',
    type: 'Fix',
    changes: [
      'Kept the battlefield fully clear during Bootcamp watch, drag, and clone steps by dimming only HUD bars.',
      'Added smart corner callout placement so Spotlight target rings and drop tiles stay wide open on PC and mobile.',
      'Auto-closed the Upgrade Panel on PC as well as mobile right after the Tutorial upgrade step finishes.',
    ],
  },
  {
    version: 'v0.12.11-alpha',
    stage: 'Alpha',
    title: 'Tutorial Spotlight & UI Polish',
    type: 'Update',
    changes: [
      'Locked scrolling during Bootcamp Tutorial steps and snapped Settings instantly onto the highlighted section.',
      'Added a theme-aware Spotlight pointer line linking each callout box straight to its active target.',
      'Trimmed the Skip Tutorial button down so it stays easy to tap without crowding the Header.',
      'Replaced the Update Log clock icon with a clearer scroll icon and sharpened Header button labels.',
    ],
  },
  {
    version: 'v0.12.10-alpha',
    stage: 'Alpha',
    title: 'Trap Blueprint Overhaul & Zombie Lures',
    type: 'Major',
    changes: [
      'Renamed base slots to Trap Blueprint everywhere with a crisp dashed ghost icon and open-path visuals.',
      'Tightened Pathing checks so Trap Blueprints only block wall upgrades when no alternate route remains.',
      'Added optional Lure upgrades for Spike (Acoustic Bait) and Slime (Scent Lure) strips to draw nearby zombies in.',
      'Synced the Manual and Tutorial wording automatically and added PC Ctrl+Z Undo support for Lure purchases.',
    ],
  },
  {
    version: 'v0.12.9-alpha',
    stage: 'Alpha',
    title: 'Dedicated Map Generator Star Tile',
    type: 'Update',
    changes: [
      'Removed the repeated Generate a Map button from inside Sectors 1–10 so every sector card stays clean.',
      'Added a dedicated Star tile after Sector 10 in the selector strip to launch the Map Generator directly.',
      'Locked the Star tile until Sector 10 is cleared with a clear Unlock prompt and Admin Mode override.',
    ],
  },
  {
    version: 'v0.12.8-alpha',
    stage: 'Alpha',
    title: 'Canals Map Gen Fix & Full Base-Turret Refund',
    type: 'Fix',
    changes: [
      'Fixed Map Gen Canals to build real elongated water channels ready for Gunboat placement with aligned shorelines.',
      'Selling an un-upgraded turret now gives a 100% Refund of its purchase cost, returning to 70% once upgraded.',
      'Kept path reachability checks and PC Ctrl+Z Undo working cleanly across both desktop and mobile.',
    ],
  },
  {
    version: 'v0.12.7-alpha',
    stage: 'Alpha',
    title: 'Plain-English Upgrade Labels & Descriptions',
    type: 'Update',
    changes: [
      'Replaced jargon Labels in the Armoury, Mini Armoury, and Upgrade Panel with clear names like Attack Speed and Range.',
      'Renamed all Barricade branch upgrades and global skills into plain English so every purchase reads clearly at a glance.',
      'Shortened every upgrade description to one punchy sentence with zero stat or cost changes.',
      'Kept the PC Side Panel preview height fixed to prevent hover jitter and auto-synced all updates to the Manual.',
    ],
  },
  {
    version: 'v0.12.6-alpha',
    stage: 'Alpha',
    title: 'Acid Spitter Nerf & Trap Blueprint Setup',
    type: 'Update',
    changes: [
      'Capped Acid Spitter splash to 4 secondary targets with decayed damage, acid, and shred while keeping primary hits lethal.',
      'Reworked Bio-Acid Surge into a single-bounce 45u rupture (max 3 targets, 2s cooldown, decayed DoT) to stop infinite chains.',
      'Turned setup and newly placed Barricades into ghost Trap Blueprints that never block enemy paths during layout testing.',
      'Moved path-blocking checks to Blueprint activation with clear warnings when sealing a lane would cut off all routes.',
    ],
  },
  {
    version: 'v0.12.5-alpha',
    stage: 'Alpha',
    title: 'Sector 1 Upgrade Wall & First-Defeat Armoury Guide',
    type: 'Update',
    changes: [
      'Ramped Sector 1 Normal wave density on Waves 5–8 so clearing the final boss rewards your first Armoury upgrades.',
      'Kept early Sector 1 waves welcoming and left Bootcamp completely untouched and unlosable.',
      'Highlighted Go to Armoury on every Defeat Summary alongside Retry and Menu for quick Biomass spending.',
      'Added a one-time Auto-Guide spotlight into the Skill Tree after your first defeat explaining upgrades and Free Respec.',
    ],
  },
  {
    version: 'v0.12.4-alpha',
    stage: 'Alpha',
    title: 'Balance Model Calibration Pass',
    type: 'Update',
    changes: [
      'Lowered Pyro 5-target base DPS from 330 down to ~153 while keeping Track A Burn scaling proportional.',
      'Buffed Flak single-target base DPS from 75.6 up to ~169 to match its boss-killer role.',
      'Raised the global buff cap from 2.25x to 2.50x so stacked bonuses stay rewarding without wasting value.',
      'Smoothed Hardcore Sector 10 enemy HP scaling (-28% at Wave 10, -12% at Wave 20) to fix clear margins.',
    ],
  },
  {
    version: 'v0.12.3-alpha',
    stage: 'Alpha',
    title: 'Translucent Main Menu Glass Polish',
    type: 'Update',
    changes: [
      'Removed the opaque grid layer behind the Main Menu so the live animated battle shows through clearly.',
      'Added subtle theme-aware glass translucency and light blur to Main Menu cards, biome rows, action buttons, and the Read All control.',
      'Kept the Main Menu header and bottom navigation crisp and readable across all light and dark Themes.',
    ],
  },
  {
    version: 'v0.12.2-alpha',
    stage: 'Alpha',
    title: 'Live-Mission Main Menu Background & Bootcamp Audio',
    type: 'Update',
    changes: [
      'Added a fresh randomized live battle behind the Main Menu scrim with zero Save, XP, or Audio impact.',
      'The Main Menu background pauses automatically when the tab is hidden or when you launch a match.',
      'Wired Bootcamp.mp3 exclusively into the 5-round Bootcamp Tutorial with a smooth fallback to the calm track.',
    ],
  },
  {
    version: 'v0.12.1-alpha',
    stage: 'Alpha',
    title: 'Condensed 3-Column Mini Armoury & Tap-to-Toggle Loadout',
    type: 'Update',
    changes: [
      'Condensed the Mini Armoury into a tight 3-column grid that fits all 10 turrets cleanly on desktop and mobile.',
      'Replaced drag-and-drop with tap-to-toggle Loadout selection into the first open slot, or off to free it.',
      'Added a clear Loadout Full notice when all unlocked slots are filled while keeping synced Biomass upgrades.',
    ],
  },
  {
    version: 'v0.12.0-alpha',
    stage: 'Alpha',
    title: 'Mortar Distance Scatter & Pre-Level Loadout',
    type: 'Major',
    changes: [
      'Mortar scatter now scales by distance, staying tight up close and spreading wider at long range.',
      'Upgrading Mortar Track C shrinks long-range scatter sharply, and the target preview ring matches the live radius.',
      'Added Pre-Level Setup before Wave 1 with an 8-slot Loadout (Slots 1–4 open, Slots 5–8 unlocked with Stars).',
      'Added a compact Mini Armoury with mouse/touch drag-and-drop swapping, zero duplicates, and synced Biomass upgrades.',
    ],
  },
  {
    version: 'v0.11.12-alpha',
    stage: 'Alpha',
    title: 'Device-Specific Controls & Rebindable PC Keybinds',
    type: 'Update',
    changes: [
      'Split Controls in Settings and Manual so PC shows only desktop actions and mobile shows only touch gestures.',
      'Added rebindable PC Keybinds for slots 1–8, Undo, Cancel, Pause, speed, wave, Mute, Manual, and Camera Reset.',
      'Added duplicate Keybind conflict warnings, a Reset to Defaults button, and safe localStorage persistence.',
    ],
  },
  {
    version: 'v0.11.11-alpha',
    stage: 'Alpha',
    title: 'Punchy Changelog & Dynamic Roadmap',
    type: 'Update',
    changes: [
      'Rewrote the Changelog into crisp single-sentence bullets with key words coloured red for combat and blue for system fixes.',
      'Added a compact inline colour legend at the top of the Changelog view.',
      'Synced the dynamic Roadmap directly to our Done, Up Next, Planned, and Parked milestones.',
    ],
  },
  {
    version: 'v0.11.10-alpha',
    stage: 'Alpha',
    title: 'PC Panel Jitter Fix, Bootcamp Tour & Notifications',
    type: 'Update',
    changes: [
      'Locked row heights inside the PC Side Panel so Hover previews never shift buttons vertically.',
      'Expanded Bootcamp to walk through Manual tabs, Settings sections, and the Speed Dial before wave combat.',
      'Bootcamp now waits until every enemy is cleared before prompting Next Wave.',
      'Overhauled Notification dots with launch badges, mobile tab clear, PC Hover clear, and Read All buttons.',
    ],
  },
  {
    version: 'v0.11.9-alpha',
    stage: 'Alpha',
    title: 'Spotlight Bootcamp & Menu Seen Dots',
    type: 'Update',
    changes: [
      'Added a dimmed spotlight Bootcamp Tutorial that locks clicks to the active target while keeping Skip open.',
      'Rewrote Tutorial prompts into short device-specific instructions for PC and mobile.',
      'Added dynamic per-item Seen Notification dots across every Main Menu tab.',
    ],
  },
  {
    version: 'v0.11.8-alpha',
    stage: 'Alpha',
    title: 'Guided 5-Round Bootcamp Tutorial',
    type: 'Major',
    changes: [
      'Added an unlosable 5-round Bootcamp Tutorial as the first playable mission for new saves.',
      'Taught Vulcan placement, upgrades, Clone costs, and Cryo Shatter synergy in sequence.',
      'Added always-available Skip and Replay Bootcamp controls in Menu, Settings, and Manual.',
    ],
  },
  {
    version: 'v0.11.7-alpha',
    stage: 'Alpha',
    title: 'PC-Only Undo Stack',
    type: 'Update',
    changes: [
      'Added a 2-action PC Undo stack triggered by Ctrl+Z or the top-bar button.',
      'Undo restores placements, Clone builds, and upgrades with a 100% cash refund.',
      'Automatically skips sold turrets and clears Undo safely on restart or menu exit.',
    ],
  },
  {
    version: 'v0.11.6-alpha',
    stage: 'Alpha',
    title: 'PC Hover Preview & Single-Click',
    type: 'Update',
    changes: [
      'Replaced two-stage PC clicks with live Hover previews and instant Single-Click actions.',
      'Kept two-tap confirmation intact on mobile while keeping Reset guarded in Settings.',
      'Enabled Single-Click placement, Mortar retargeting, and Spotlight re-aiming on desktop.',
    ],
  },
  {
    version: 'v0.11.5-alpha',
    stage: 'Alpha',
    title: 'PC Side Panel & Turret Copy / Clone',
    type: 'Update',
    changes: [
      'Added a non-pausing docked PC Side Panel for upgrades, Target Priority, and selling.',
      'Kept the compact radial wheel and upgrade sheet unchanged on mobile.',
      'Added Turret Clone via Shift+Drag on PC or short-hold on mobile with total upgraded cost shown.',
    ],
  },
  {
    version: 'v0.11.4-alpha',
    stage: 'Alpha',
    title: 'Music Slider & Quick Mute',
    type: 'Update',
    changes: [
      'Added a saved Music Volume Slider in Settings alongside SFX and UI Audio sliders.',
      'Added a one-tap Mute toggle inside Pause and the HUD bar.',
      'Debounced rapid menu clicks so Soundtrack tracks never overlap during transitions.',
    ],
  },
  {
    version: 'v0.11.3-alpha',
    stage: 'Alpha',
    title: 'Suno Soundtrack & Crossfades',
    type: 'Update',
    changes: [
      'Wired all 7 Suno Soundtrack tracks for menus, early waves, late waves, Bosses, and endings.',
      'Added smooth equal-power crossfades between loops and Victory/Defeat stinger outros.',
      'Bound Music directly to the Volume Slider with automatic pause on hidden tabs.',
    ],
  },
  {
    version: 'v0.11.2-alpha',
    stage: 'Alpha',
    title: 'P0 Combat & Drag Hotfixes',
    type: 'Fix',
    changes: [
      'Fixed Flak, Acid Spitter, and Radar barrel rotation so every muzzle fires straight forward.',
      'Aligned water placement hitboxes with painted shorelines for accurate Gunboat placement.',
      'Hardened Drag cleanup on cancel, blur, Escape, and Right-Click so ghosts never stick.',
      'Displayed post-buff Range rings on turrets boosted by Radar or Turret Platform.',
      'Moved Bosses to the top visual layer with a crisp outline and 2-second warning banner.',
      'Reworked Pyro contact to refresh Burn duration instead of spamming extra shotgun hits.',
    ],
  },
  {
    version: 'v0.11.1-alpha',
    stage: 'Alpha',
    title: 'PC QoL Hotkeys & Hitboxes',
    type: 'Update',
    changes: [
      'Added Shift-Click Multi-Place stamping with an on-ghost counter badge.',
      'Added Right-Click and Escape instant cancel or deselect on desktop.',
      'Mapped 1–8 Hotkeys to build slots while ignoring typing inside Settings or Seed inputs.',
      'Tightened combat hitboxes to 78–80% of sprite cores while keeping mobile tap targets generous.',
    ],
  },
  {
    version: 'v0.11.0-alpha',
    stage: 'Alpha',
    title: 'Dynamic Manual & 12 Synergies',
    type: 'Major',
    changes: [
      'Rebuilt the Manual to pull live turret, Barricade, synergy, and Generator data automatically.',
      'Added a dedicated Synergies tab with 12 combos including live Conductive Surge damage.',
      'Hid locked turrets and synergies as Classified inside both Armory and Manual until unlocked.',
      'Added a pre-wave Barricade setup phase on generated maps with dead-end stub pruning.',
    ],
  },
  {
    version: 'v0.10.0-alpha',
    stage: 'Alpha',
    title: 'Account, Cosmetics & 12 Themes',
    type: 'Major',
    changes: [
      'Added the Account tab with custom usernames, gamer pictures, cosmetic XP, and Cloud Save hooks.',
      'Moved Themes out of Settings into a dedicated Cosmetics tab locked outside active matches.',
      'Expanded to 12 unlockable Themes plus alternate turret, effect, and enemy sprite packs.',
      'Polished Generator geometry with crisp angles, fitted previews, and detailed cover props.',
    ],
  },
  {
    version: 'v0.9.9-alpha',
    stage: 'Alpha',
    title: 'Map Generator V2 & 4 New Turrets',
    type: 'Major',
    changes: [
      'Overhauled the Map Generator with 6 layout archetypes and shareable Seed codes.',
      'Added 4 Barricade branches: Spike Strip, Slime Strip, Turret Platform, and Spotlight Beacon.',
      'Added Tesla, Acid Spitter, Radar, and Flak to the build bar, Armory, and Manual.',
      'Added armored Target Priority across turrets and Spotlight Beacons.',
    ],
  },
  {
    version: 'v0.9.8-alpha',
    stage: 'Alpha',
    title: '10-Sector Overhaul & 3-Stage Play',
    type: 'Major',
    changes: [
      'Rebuilt Play into a 3-stage Biome, Level, and Mode flow covering 10 sectors.',
      'Added Small, Medium, and Large map sizes with adaptive Camera framing.',
      'Rendered crisp cached kerbs, seams, hazard chevrons, and shoreline banks across Themes.',
    ],
  },
  {
    version: 'v0.9.7-alpha',
    stage: 'Alpha',
    title: 'Menu Audio, Split Channels & Haptics',
    type: 'Update',
    changes: [
      'Added crisp tactical UI Audio pops across menus, tabs, Armory, and Settings.',
      'Split Audio routing into separate Gameplay and UI volume Sliders with safe Mute.',
      'Added a persisted Haptics toggle in Settings with throttled mobile pulses.',
    ],
  },
  {
    version: 'v0.9.6-alpha',
    stage: 'Alpha',
    title: 'Tactile Audio & Unified Armory',
    type: 'Major',
    changes: [
      'Added pitch-escalating kill-chain Audio cues and brief Boss hit-flashes.',
      'Separated fast-fading scorch visuals from long-term kill-zone enemy pathing memory.',
      'Merged endless turret and global upgrades into the unified Armory hub.',
    ],
  },
  {
    version: 'v0.9.5-alpha',
    stage: 'Alpha',
    title: 'Full Theme Pass & Shared Sprites',
    type: 'Major',
    changes: [
      'Converted every HUD panel, modal, and diagram to semantic Theme variables.',
      'Unified all turret icons onto the live shared Canvas renderer across menus.',
      'Added Sector 1–3 Theme unlock rewards and discovery-gated Manual entries.',
    ],
  },
  {
    version: 'v0.9.4-alpha',
    stage: 'Alpha',
    title: 'Mobile-First Main Menu',
    type: 'Major',
    changes: [
      'Redesigned the Main Menu for phone viewports with bottom navigation and safe-area padding.',
      'Streamlined Play into a swipeable sector card with quick-jump dots and Deploy button.',
      'Moved Admin Mode and Reset Progress into a collapsible section inside Settings.',
    ],
  },
  {
    version: 'v0.9.3-alpha',
    stage: 'Alpha',
    title: 'Dynamic Horde Pathing',
    type: 'Update',
    changes: [
      'Added trail and kill-zone heat layers so Swarm squads divert around lethal traps.',
      'Enforced forward-only routing so enemies never loop or reverse unexpectedly.',
      'Added multi-lane fork splitting so incoming waves spread across parallel corridors.',
    ],
  },
  {
    version: 'v0.9.2-alpha',
    stage: 'Alpha',
    title: 'Settings, 5 Themes & Roadmap',
    type: 'Update',
    changes: [
      'Added a saved Settings menu with Audio, Screen Shake, and floating label toggles.',
      'Added 5 live-switching Themes and a 30/60/120 FPS battery-saver cap.',
      'Added the first visual Roadmap panel beside the Changelog history.',
    ],
  },
  {
    version: 'v0.9.1-alpha',
    stage: 'Alpha',
    title: 'Menu Declutter & Illustrated Manual',
    type: 'Update',
    changes: [
      'Organized the Main Menu into clean Play, Armory, Skills, Manual, and Leaderboard tabs.',
      'Added illustrated tactical diagrams inside the Manual for placement and Barricade mazing.',
      'Tucked Admin Mode and Reset controls out of the way in the footer.',
    ],
  },
  {
    version: 'v0.9.0-alpha',
    stage: 'Alpha',
    title: 'Combined Arms Synergies',
    type: 'Major',
    changes: [
      'Added Thermal Detonation, Cryo Shatter, and Railgun Armor Shred combos.',
      'Built pooled spark, shard, and ring effects with subtle synergy Audio cues.',
      'Documented all combined-arms synergies inside the Manual.',
    ],
  },
  {
    version: 'v0.8.2-alpha',
    stage: 'Alpha',
    title: 'Visual Evolutions & Upgrade Previews',
    type: 'Major',
    changes: [
      'Upgraded all 6 core turret silhouettes across Perk tiers inside fixed hitboxes.',
      'Added a live mini-canvas preview showing next-tier turret geometry while inspecting.',
      'Added two-stage preview-then-confirm buttons with live Range expansion rings.',
    ],
  },
  {
    version: 'v0.8.1-alpha',
    stage: 'Alpha',
    title: 'Admin Mode & Railgun Falloff',
    type: 'Update',
    changes: [
      'Fixed Admin Mode so it unlocks turrets and Manual entries without touching real Saves.',
      'Added an 80/20 energy taper to the Railgun beam and aim cone preview.',
      'Added stepped pierce damage falloff along the final 20% of the Railgun tail.',
    ],
  },
  {
    version: 'v0.8.0-alpha',
    stage: 'Alpha',
    title: 'Combat Audio & Impact Juice',
    type: 'Major',
    changes: [
      'Added procedural SFX for every core turret, Boss kills, and UI taps.',
      'Saved Mute preference to localStorage while keeping menus silent until play.',
      'Added pooled impact sparks, subtle Mortar shake, and floating cash pop-ups.',
    ],
  },
  {
    version: 'v0.7.3-alpha',
    stage: 'Alpha',
    title: 'Menu Background Sim Disabled',
    type: 'Fix',
    changes: [
      'Removed the hidden background match from the Main Menu to cut idle CPU drain.',
      'Replaced it with a static Theme-aware tactical grid backdrop.',
      'Gated Audio and simulation loops so they start only during real matches.',
    ],
  },
  {
    version: 'v0.7.2-alpha',
    stage: 'Alpha',
    title: 'Mortar 2-Stage Aim & Dead-Zone',
    type: 'Update',
    changes: [
      'Upgraded Mortar placement to lock body position first, then aim the blast zone.',
      'Added a 72u minimum Range dead-zone ring around every Mortar.',
      'Unified Mortar retargeting with the same dead-zone validation rules.',
    ],
  },
  {
    version: 'v0.7.1-alpha',
    stage: 'Alpha',
    title: '4-Track Upgrades & Wave Preview',
    type: 'Major',
    changes: [
      'Split every turret into 4 independent upgrade tracks with unique Perk evolutions.',
      'Updated sell refunds to return 70% of base plus invested upgrade costs.',
      'Added a collapsible Next Wave preview pill showing upcoming enemies and Bosses.',
    ],
  },
  {
    version: 'v0.7.0-alpha',
    stage: 'Alpha',
    title: 'Mortar, Railgun Cone & Radial Wheel',
    type: 'Major',
    changes: [
      'Auto-resumed matches at 1x speed when dismissing first-seen enemy intel alerts.',
      'Upgraded Mortar to manual over-wall targeting and Railgun to locked cone aiming.',
      'Added a canvas-anchored radial wheel for upgrades, priority, and selling.',
    ],
  },
  {
    version: 'v0.6.5-alpha',
    stage: 'Alpha',
    title: 'Admin Mode & Clean HUD',
    type: 'Update',
    changes: [
      'Removed the test cash button from the bottom HUD bar.',
      'Added a non-destructive Admin Mode toggle persisted in localStorage.',
      'Protected real player Saves while testing infinite resources and unlocks.',
    ],
  },
  {
    version: 'v0.6.4-alpha',
    stage: 'Alpha',
    title: 'Hold-to-Reset Progress',
    type: 'Update',
    changes: [
      'Added a confirmed Reset Progress option in the Main Menu.',
      'Built a 5-second press-and-hold trigger with smooth countdown and Haptics.',
      'Preserved basic preferences like Auto-Wave while wiping Save progress cleanly.',
    ],
  },
  {
    version: 'v0.6.3-alpha',
    stage: 'Alpha',
    title: 'Early-Wave Bonus & Auto-Wave',
    type: 'Update',
    changes: [
      'Replaced flat early-call payouts with a live decaying cash bonus.',
      'Blocked single-enemy stalling from farming full wave-call bonuses.',
      'Added a saved Auto-Wave toggle beside the Next Wave button.',
    ],
  },
  {
    version: 'v0.6.2-alpha',
    stage: 'Alpha',
    title: 'Placement UX & Pyro Reach',
    type: 'Fix',
    changes: [
      'Moved Barricade warning banners above action buttons so taps are never blocked.',
      'Restored 1:1 Drag responsiveness on ghosts while keeping fine precision outside them.',
      'Extended Pyro flame cones to match full Range while clipping against tall cover.',
    ],
  },
  {
    version: 'v0.6.1-alpha',
    stage: 'Alpha',
    title: 'Readability & Repeatable Skills',
    type: 'Update',
    changes: [
      'Lightened Pyro flame cones so enemies and cover stay clear underneath.',
      'Refined Burn rim glows so enemy silhouettes stay easy to read.',
      'Converted Biomass upgrades into repeatable ranks with safe Save Migration.',
    ],
  },
  {
    version: 'v0.6.0-alpha',
    stage: 'Alpha',
    title: 'Zombie Roster, Statuses & Bosses',
    type: 'Major',
    changes: [
      'Added Shambler, Sprinter, Hazmat, Armored Brute, Riot Shielder, and Field Medic.',
      'Built pooled status effects for Burn, Slow, Armor Shred, and Stun.',
      'Added Juggernaut, Breach Commander, and Siege-Walker Bosses with a live HP bar.',
    ],
  },
  {
    version: 'v0.5.1-alpha',
    stage: 'Alpha',
    title: 'Crash Fix & Update Log',
    type: 'Fix',
    changes: [
      'Fixed the white-screen startup Crash after the economy refactor.',
      'Added safe localStorage Migration and a root Error Boundary fallback.',
      'Added this data-driven Changelog modal and version badge.',
    ],
  },
  {
    version: 'v0.5.0-alpha',
    stage: 'Alpha',
    title: 'Two-Currency Economy',
    type: 'Major',
    changes: [
      'Split progression into Stars for turret unlocks and Biomass for permanent upgrades.',
      'Banked Biomass on both Victory and Defeat with 100% free respecs.',
      'Switched top-5 leaderboards to rank high-Biomass runs.',
    ],
  },
  {
    version: 'v0.4.0-alpha',
    stage: 'Alpha',
    title: 'Core Loop & Endless Mode',
    type: 'Major',
    changes: [
      'Fixed final wave clears so Victory waits until zero enemies remain.',
      'Added Defeat telemetry, 1-tap Pause, and infinite Endless mode.',
      'Added top-5 leaderboards and first-seen enemy intel pop-ups.',
    ],
  },
  {
    version: 'v0.3.1-alpha',
    stage: 'Alpha',
    title: 'Multi-Place & Speed Dial',
    type: 'Update',
    changes: [
      'Added Multi-Place stamp mode for rapid back-to-back turret placement.',
      'Added two-finger Camera pan and pinch-zoom during placement.',
      'Grouped simulation speeds into the bottom-left 0x–5x Speed Dial.',
    ],
  },
  {
    version: 'v0.3.0-alpha',
    stage: 'Alpha',
    title: 'Free Placement, Cover & Water',
    type: 'Major',
    changes: [
      'Replaced fixed slots with Drag placement and exact per-turret collision hitboxes.',
      'Added tall and low cover obstacles with live line-of-sight shading.',
      'Added water zones for Gunboat and gentle magnetic Barricade snapping.',
    ],
  },
  {
    version: 'v0.2.0-alpha',
    stage: 'Alpha',
    title: 'Camera Controls & Prep Phase',
    type: 'Update',
    changes: [
      'Upgraded to a full-screen responsive canvas for portrait and landscape play.',
      'Added pinch-zoom, Drag panning, accurate hit-testing, and Reset View.',
      'Added a pre-wave prep phase with an explicit Wave 1 launch button.',
    ],
  },
  {
    version: 'v0.1.0-alpha',
    stage: 'Alpha',
    title: 'Core Swarm Vertical Slice',
    type: 'Major',
    changes: [
      'Built a 60 FPS Canvas Swarm engine with pooled units and spatial hashing.',
      'Added maze Barricade pathing that reroutes enemies without sealing lanes.',
      'Added starter turrets, 3 sectors, Star unlocks, and localStorage Saves.',
    ],
  },
];
