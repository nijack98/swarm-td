export type RoadmapPhase =
  | 'history'
  | 'now'
  | 'next'
  | 'planned'
  | 'concept'
  | 'launch';

export type RoadmapCategory =
  | 'Core'
  | 'Turrets'
  | 'Bosses'
  | 'Economy'
  | 'Visuals'
  | 'Audio'
  | 'Maps'
  | 'Meta'
  | 'Platform';

export type RoadmapNodeStatus =
  | 'shipped'
  | 'in_progress'
  | 'up_next'
  | 'planned'
  | 'concept';

export interface RoadmapJourneyNode {
  id: string;
  phase: RoadmapPhase;
  versionOrEra: string;
  title: string;
  shortTag: string;
  category: RoadmapCategory;
  status: RoadmapNodeStatus;
  summary: string;
  bullets: string[];
  linkedVersion?: string;
  progressNote?: string;
}

export type RoadmapFilterId =
  | 'all'
  | 'shipped'
  | 'up_next'
  | 'planned'
  | 'concept';

export const VALID_ROADMAP_PHASES: readonly RoadmapPhase[] = [
  'history',
  'now',
  'next',
  'planned',
  'concept',
  'launch',
] as const;

export const VALID_ROADMAP_CATEGORIES: readonly RoadmapCategory[] = [
  'Core',
  'Turrets',
  'Bosses',
  'Economy',
  'Visuals',
  'Audio',
  'Maps',
  'Meta',
  'Platform',
] as const;

export const VALID_ROADMAP_STATUSES: readonly RoadmapNodeStatus[] = [
  'shipped',
  'in_progress',
  'up_next',
  'planned',
  'concept',
] as const;

export const ROADMAP_PHASE_META: Record<
  RoadmapPhase,
  {
    label: string;
    shortLabel: string;
    glyph: string;
    badgeLabel: string;
  }
> = {
  history: {
    label: 'History',
    shortLabel: 'History',
    glyph: '✓',
    badgeLabel: '✓ Shipped',
  },
  now: {
    label: 'You Are Here',
    shortLabel: 'Live Now',
    glyph: '◉',
    badgeLabel: '◉ Current',
  },
  next: {
    label: 'Up Next',
    shortLabel: 'Up Next',
    glyph: '▸',
    badgeLabel: '▸ Up Next',
  },
  planned: {
    label: 'Planned',
    shortLabel: 'Planned',
    glyph: '◇',
    badgeLabel: '◇ Planned',
  },
  concept: {
    label: 'Future Concepts',
    shortLabel: 'Future',
    glyph: '✦',
    badgeLabel: '✦ Concept',
  },
  launch: {
    label: 'Road to 1.0',
    shortLabel: '1.0',
    glyph: '★',
    badgeLabel: '★ 1.0 Launch',
  },
};

/**
 * Single Source of Truth for the Swarmfront Interactive Journey Roadmap.
 * Reconciled directly from shipped `changelog.ts` history and verified live code on `test`.
 */
export const ROADMAP_JOURNEY_NODES: readonly RoadmapJourneyNode[] = [
  // =========================================================================
  // HISTORY (Shipped Eras)
  // =========================================================================
  {
    id: 'history-v01-v04-core-engine',
    phase: 'history',
    versionOrEra: 'v0.1–v0.4-alpha',
    title: 'Core 60 FPS Engine & 10 Campaign Sectors',
    shortTag: 'Core Engine',
    category: 'Core',
    status: 'shipped',
    linkedVersion: 'v0.4.0-alpha',
    summary:
      'Built the zero-asset 60 FPS HTML5 Canvas simulation, mobile-first HUD, pathfinding grid, and 10 playable Testing Grounds sectors.',
    bullets: [
      'Deterministic 60 FPS Canvas battlefield with smooth pan/zoom camera and 48px+ mobile touch controls.',
      'Foundational kinetic, thermal, cryo, shock, artillery, and naval Gunboat turret roster.',
      '10 Testing Grounds campaign sectors with Normal, Hardcore, and Endless clear stars.',
    ],
  },
  {
    id: 'history-v05-v06-enemies-skills',
    phase: 'history',
    versionOrEra: 'v0.5–v0.6-alpha',
    title: 'Swarm Archetypes, Status Combos & Biomass Skills',
    shortTag: 'Swarm & Skills',
    category: 'Meta',
    status: 'shipped',
    linkedVersion: 'v0.6.0-alpha',
    summary:
      'Expanded enemy counter-play with armoured, shielded, healer, and Hazmat units alongside soft-capped permanent Biomass upgrades.',
    bullets: [
      'Armoured Brutes, Riot Shielders, Field Medics, Hazmat Troopers, and opening Boss encounters.',
      'Burn, Cryo Slow, Armour Shred, Acid Melt, and EMP Stun status interactions.',
      'Soft-capped Lv 10+ repeatable Biomass Skills and per-turret permanent upgrade tracks with Free Respec.',
    ],
  },
  {
    id: 'history-v07-v09-synergies-mapgen',
    phase: 'history',
    versionOrEra: 'v0.7–v0.9-alpha',
    title: '12 Combined-Arms Synergies, 12 Themes & Map Generator v2',
    shortTag: 'Synergies & Maps',
    category: 'Maps',
    status: 'shipped',
    linkedVersion: 'v0.9.9-alpha',
    summary:
      'Added cross-turret elemental synergies, full semantic UI/Canvas themes, and seed-shareable procedural Skirmish maps.',
    bullets: [
      '12 live Combined-Arms Synergies documented automatically inside the 4-tab Field Manual.',
      '12 unlockable semantic themes (Tactical Dark, Daylight, Amber CRT, Night Ops, Solar Paper, and more).',
      'Procedural Map Generator v2 with multi-entrance layouts, water channels, and road Trap Slots.',
    ],
  },
  {
    id: 'history-v10-v12-pc-ux-bootcamp',
    phase: 'history',
    versionOrEra: 'v0.10–v0.12-alpha',
    title: 'Bootcamp, Traps, Docked PC Panel, Cloning & Mortar Scatter',
    shortTag: 'Tactical UX',
    category: 'Core',
    status: 'shipped',
    linkedVersion: 'v0.12.4-alpha',
    summary:
      'Delivered local Commander profiles, 4 specialized road Trap branches, guided Bootcamp, and desktop/mobile quality-of-life controls.',
    bullets: [
      'Guided 5-round Bootcamp tutorial, Pre-Level 8-Slot Loadout prep, and animated Live-Mission Menu background.',
      'Non-pausing Docked PC Side Panel, Shift+Drag / short-hold Turret Copy & Clone, and 2-step Undo.',
      'Mortar distance-based shell scatter and Device-Specific Controls reference with rebindable PC hotkeys.',
    ],
  },
  {
    id: 'supply-crates-relics',
    phase: 'history',
    versionOrEra: 'v0.15–v0.16-alpha',
    title: 'Escalation Roster (17 Turrets) & Black Market Crates',
    shortTag: 'Black Market',
    category: 'Economy',
    status: 'shipped',
    linkedVersion: 'v0.16.11-alpha',
    summary:
      'Expanded the arsenal to 17 turret/trap entries and 15 enemy types, plus 5-tier Black Market Supply Crates and passive Relics.',
    bullets: [
      'Added Ripper Saw, Microwave, Gauss, Flak, Recon, and new Escalation swarm specialists (Jammer, Burrower, Carrier, Leech, Breacher).',
      '5-tier Supply Crates (T1–T5) with 20-roll high-tier pity, Blueprints, Trap Vouchers, and 3 active Relic slots.',
      'Exact Armoury downgrade refunds, Invested Biomass readouts, and SF1: portable save codes.',
    ],
  },
  {
    id: 'history-v017-ui-shell-25d',
    phase: 'history',
    versionOrEra: 'v0.17.0–v0.17.3-alpha',
    title: 'UI Shell Overhaul, 2.5D Turrets/Enemies & 60 FPS Crate Reel',
    shortTag: '2.5D Visuals',
    category: 'Visuals',
    status: 'shipped',
    linkedVersion: 'v0.17.3-alpha',
    summary:
      'Rebuilt responsive desktop/mobile navigation, cached static terrain for 60 FPS Light Mode, and rigged articulated 2.5D turrets, traps, and enemies.',
    bullets: [
      'Slim single-row header, desktop left sidebar rail, mobile bottom nav, and pluggable SpritePack / ColourSet / EffectSet architecture.',
      'Articulated 2.5D turrets with dynamic barrel heat glow, recessed 2.5D road traps, and directional 2.5D enemy/boss silhouettes.',
      'GPU-smooth pop-up Crate Reel with tiered T1–T5 spotlights and choreographed Victory celebration panel.',
    ],
  },
  {
    id: 'history-v0180-v0182-paths-ost',
    phase: 'history',
    versionOrEra: 'v0.18.0–v0.18.2-alpha',
    title: 'Dual 5-Tier Branching Paths, 25-Track OST & Scale Audit',
    shortTag: 'Paths & OST',
    category: 'Audio',
    status: 'shipped',
    linkedVersion: 'v0.18.2-alpha',
    summary:
      'Gave every combat turret two radically divergent 5-tier specialization paths, wired the 25-track Suno soundtrack with layered ducking, and calibrated world-space VFX scales.',
    bullets: [
      'Mutually exclusive Path A vs Path B (T1–T5) upgrades with distinct weapon mechanics, 2.5D silhouettes, and upcoming-tier previews.',
      '25-track Swarmfront OST (M1–M5, C1–C3, R1–R3, B1–B3, S1–S5) on a 3-bus equal-power crossfade & ducking engine.',
      'Full-roster projectile, blade, zone, and DPR stamp scale clamps keeping late-game swarms crisp at 60 FPS.',
    ],
  },

  {
    id: 'now-v0183-armoury-loadout-roadmap',
    phase: 'history',
    versionOrEra: 'v0.18.3-alpha',
    title: 'Shared 4-Tab Armoury Loadout, Presets & Dynamic Roadmap',
    shortTag: 'Armoury & Roadmap',
    category: 'Core',
    status: 'shipped',
    linkedVersion: 'v0.18.3-alpha',
    summary:
      'Unifies post-match, pause, and menu preparation into one 4-tab Armoury with Vulcan-free Loadout editing, 3 Quick-Swap Presets, WCAG AA theme contrast, and this interactive Journey Roadmap.',
    bullets: [
      'Shared 4-tab Armoury (Loadout, Towers 17/17, Skills, Black Market) with direct RETRY SECTOR, DEPLOY NEXT SECTOR, and APPLY & RESTART actions.',
      'Vulcan-free deployment with any >= 1 unlocked turret, 3 saved Turret + Relic Presets, Sector Threat Preview, and Pause Edit Loadout & Restart.',
      'WCAG AA >= 4.5:1 contrast across all 12 themes, keyboard focus management, UK Armoury copy, and live-synced Journey Roadmap.',
    ],
  },

  {
    id: 'now-v0184-snaking-streams-barrel-vfx',
    phase: 'history',
    versionOrEra: 'v0.18.4-alpha',
    title: 'Snaking Fluid/Spray Streams, Tip-to-Base Barrel Glow & HUD Fix',
    shortTag: 'Stream & Barrel VFX',
    category: 'Visuals',
    status: 'shipped',
    linkedVersion: 'v0.18.4-alpha',
    summary:
      'Introduces a shared pooled snaking fluid/spray stream engine for Pyro and Acid Spitter, gradual tip-to-base barrel thermal glow with exact muzzle-tip wisps, and a narrow mobile Admin HUD fix.',
    bullets: [
      'Pooled ring-buffer snaking streams retaining launch velocity so swivelling turrets organically bend fire ribbons, acid jets, and caustic mist.',
      'Short-lived ground puddles/patches strictly below enemies & HP bars, with zero turret stat changes ahead of v0.19.0-alpha Bosses.',
      'Gradual muzzle-tip-to-receiver thermal/energy glow strips and delicate muzzle-tip wisps across combat turrets (Radar & Trap Blueprint excluded).',
    ],
  },

  {
    id: 'now-v0185-turret-turn-sticky-targeting',
    phase: 'history',
    versionOrEra: 'v0.18.5-alpha',
    title: 'Tiered Turret Turn Speeds, Sticky Targeting & Stream Severing',
    shortTag: 'Turn & Sticky Aim',
    category: 'Turrets',
    status: 'shipped',
    linkedVersion: 'v0.18.5-alpha',
    summary:
      'Adds fixed-step, shortest-arc turret rotation speeds across all 17 roster entries, anti-flicker sticky targeting with zero post-kill pause, and clean ribbon severing on big stream flips.',
    bullets: [
      'Data-driven turnSpeedDeg, aimToleranceDeg, and sticky hysteresis tiers keeping turning identical across 1x/3x/5x speeds and 30/60/120 FPS caps.',
      'Immediate target re-acquire on kill/exit, anti-flicker lock dwell on overlapping crowds, and instant bypass on manual priority changes.',
      'Stream-ribbon Option 1: organic sweep-spray on small turns (<= 40–42°), clean segment sever on large flips with zero cross-lane bridges.',
    ],
  },

  {
    id: 'now-v0186-map-phase1-layers-reaim',
    phase: 'history',
    versionOrEra: 'v0.18.6-alpha',
    title: 'Map Phase 1 Visuals, Strict L0–L9 Layers & Free Re-Aim',
    shortTag: 'Map & Layer Pass',
    category: 'Maps',
    status: 'shipped',
    linkedVersion: 'v0.18.6-alpha',
    summary:
      'Upgrades battlefield visuals with calibrated OKLCH terrain palettes, smooth 5-pass curved roads, grounded obstacle shadows, bitmap-backed caching, strict L0–L9 draw ordering, free Mortar/Spotlight re-aim, and device-specific Controls.',
    bullets: [
      '15-token OKLCH terrain palette across 5 core themes (Daylight roads darker than sunlit ground, dark themes lifted out of black crush).',
      '5-pass curved road network, 3-step contact AO + SE cast shadows + NW rim bevels, quiet 3px survey ticks, and DPR <= 2.0 ImageBitmap caching.',
      'Strict L0–L9 combat layer order (shots/streams/flashes above turrets & enemies, decals below, HP bars crisp on top) plus free Re-Aim (T) & device-specific Controls.',
    ],
  },

  {
    id: 'now-v0187-map-phase2-punch-landscape',
    phase: 'history',
    versionOrEra: 'v0.18.7-alpha',
    title: 'Map Visual Punch Pass, Quay Water & Landscape Mobile HUD',
    shortTag: 'Visual Punch & Landscape',
    category: 'Maps',
    status: 'shipped',
    linkedVersion: 'v0.18.7-alpha',
    summary:
      'Enforces solid tarmac contrast, procedural ground grit and debris, 2.5D south-extruded obstacles, recessed concrete quay water with guardrail bridges, visual-only blast gates/HQ helipads, dressed border aprons, dark actor outlines, a 64-crater scar buffer, and responsive portrait/landscape phone HUDs.',
    bullets: [
      'Enforced OKLCH contrast separation with textured asphalt roads, quiet build slots, fBm ground grit, slab expansion joints, and Bridson wall/border weathering.',
      '2.5D south-extruded rocks, bunkers, and containers with north roof overhangs, recessed concrete quay basins with submerged caissons/glints, and shadowed guardrail bridges.',
      'Visual-only 3x2 breached blast gates, armored HQ helipad, dressed perimeter apron, dual-contrast dark actor/HP outlines, 64-crater combat scar buffer, and responsive landscape mobile HUD with Rotate button.',
    ],
  },

  {
    id: 'history-v0188-ai-transparency-rules',
    phase: 'history',
    versionOrEra: 'v0.18.8-alpha',
    title: 'AI Transparency Panel, Prompt Counter & Rule Hygiene',
    shortTag: 'Credits & Prompt Log',
    category: 'Meta',
    status: 'shipped',
    linkedVersion: 'v0.18.8-alpha',
    summary:
      'Adds a theme-aware "How Swarmfront Is Built" AI transparency and tracked prompt-count panel inside the Update Log, plus refreshed project rule guidelines.',
    bullets: [
      'Added AI-assisted vs. human-led breakdown inside the Update Log with the verified pre-tracker commit baseline kept separate from exact prompt counts.',
      'Added optional per-version promptCount tracking in the changelog (starting at 1 for v0.18.8-alpha; earlier builds remain unmarked).',
      'Updated project rules to reflect approved public/audio/ MP3 soundtrack files, planned future CDN packs, and mandatory standalone commit output lines.',
    ],
  },

  {
    id: 'now-v0189-map-cleanup-landscape-rails',
    phase: 'history',
    versionOrEra: 'v0.18.9-alpha',
    title: 'Map Visual Cleanup & Compact Landscape Docked Rails',
    shortTag: 'Map Polish & Side Rails',
    category: 'Visuals',
    status: 'shipped',
    linkedVersion: 'v0.18.9-alpha',
    progressNote: 'Shipped on test branch',
    summary:
      'Clips and softens submerged water footings, removes stray outer-margin ghost stamps, fixes rock roof-flap artifacts, deepens 2.5D south walls and shadows, smooths spawn-link corners, and introduces full-height docked side-rail HUDs for compact landscape phones.',
    bullets: [
      'Clipped all interior water details to exact curved shorelines and replaced bright caisson squares with subtle dark submerged footings beneath the depth veil.',
      'Removed stray outer-margin radar crosshair and crate stamps, fixed the north-flap overhang bug on boulders, deepened 2.5D south walls and SE cast shadows, fixed debris alpha washout, and visually filleted spawn-link Y/T corners.',
      'Added docked Left/Right side-rail HUDs for compact horizontal phones (max-height 600px) with zero top/bottom bars, full 100dvh canvas height, scrollable turrets, STAMP/zoom footer, single-copy utility icons, and contextual selected-tower controls.',
    ],
  },

  {
    id: 'history-v01810-plain-english-units',
    phase: 'history',
    versionOrEra: 'v0.18.10-alpha',
    title: 'Plain-English Turret Stat & Range Clarity Pass',
    shortTag: 'Readable Units',
    category: 'Turrets',
    status: 'shipped',
    linkedVersion: 'v0.18.10-alpha',
    summary:
      'Replaces every player-facing raw coordinate unit across all 16 combat turrets and the Trap Blueprint with dynamic tactical-tile readouts and consistent blast/splash size tiers, keeping all combat math untouched.',
    bullets: [
      'Added one shared formatting helper (`src/config/units.ts`) anchored to the real 50-unit tactical tile size and 42-unit lane width.',
      'Swept Armoury, Upgrade Sheet, Radial Wheel, Placement badges, Manual, Synergies, and live canvas preview ring labels to remove all raw `u` distances.',
      'Ensured docked side-rail telemetry chips wrap cleanly without clipping across portrait and compact landscape screens.',
    ],
  },

  {
    id: 'history-v01811-boot-intro-auth-gate',
    phase: 'history',
    versionOrEra: 'v0.18.11-alpha',
    title: 'Skippable Boot Intro Video & Auth Front Page',
    shortTag: 'Boot Intro & Auth',
    category: 'Meta',
    status: 'shipped',
    linkedVersion: 'v0.18.11-alpha',
    summary:
      'Adds a skippable /intro.mp4 boot intro video with unmuted playback fallback and a theme-aware Login / Register front page featuring active Login as Tester and three Coming Soon account slots.',
    bullets: [
      'Plays /intro.mp4 unmuted with Tap to Start fallback, Skip pill, Escape/Space skip, 400ms audio fade-out, error/stall guard, and once-per-session flag.',
      'Holds all M1–M5 menu music silent throughout both intro and auth screens, unlocking playback only after entering the Main Menu.',
      'Adds typed auth provider slots (Login as Tester active; Google, Apple, Email marked Coming Soon) plus Replay Intro and full portrait/landscape safe-area fit.',
    ],
  },

  {
    id: 'now-v01812-dual-intro-warroom-radar',
    phase: 'history',
    versionOrEra: 'v0.18.12-alpha',
    title: 'War-Room Radar Roadmap, Sector Recon & Portrait Polish',
    shortTag: 'War-Room Radar',
    category: 'Visuals',
    status: 'shipped',
    linkedVersion: 'v0.18.12-alpha',
    progressNote: 'Shipped on test branch',
    summary:
      'Replaces the cramped roadmap strip and static locked cards with an interactive War-Room tactical radar map, Upcoming Biomes Sector Recon Radar, classified tap-to-peek intel reveals across every locked section, and portrait header/Bootcamp layout fixes.',
    bullets: [
      'Pannable War-Room Radar Roadmap with drag inertia, glowing dashed supply lines, crosshair lock-on, decrypting intel title reveals, and an accessible List View toggle.',
      'Interactive Upcoming Biomes Sector Recon Radar on the Play screen plus a clean unclipped Mini-Radar Strip linking current build to Up Next.',
      'Consistent classified radar-beacon tap-to-peek intel across Armoury locked turrets/planned systems, locked Themes, Field Manual synergies/hostiles, and Undiscovered Relics, plus portrait SWARMFRONT logo and Bootcamp card fixes.',
    ],
  },

  // =========================================================================
  // NOW — YOU ARE HERE (`v0.19.0-alpha`)
  // =========================================================================
  {
    id: 'next-v0190-boss-roster-expansion',
    phase: 'now',
    versionOrEra: 'v0.19.0-alpha',
    title: '11-Boss Campaign Roster & 3-Phase Apex Sovereign',
    shortTag: '11 Bosses',
    category: 'Bosses',
    status: 'shipped',
    linkedVersion: 'v0.19.0-alpha',
    progressNote: 'Live on test branch',
    summary:
      'Delivers all 11 unique bosses (Bootcamp Test-Rig MK-I plus Sectors 1–10), a modular boss-ability & telegraph framework, articulated 2.5D boss silhouettes, B1–B3 boss OST routing, auto-synced Field Manual dossiers, and the 3-phase Black-Site Sovereign finale.',
    bullets: [
      '11 bespoke bosses spanning Bootcamp Test-Rig MK-I and Sectors 1–10 (Ironclad Ram, Hive-Carrier Truck, EW Jammer Rig, Plague-Vat Hauler, Kraken-Hull, Sapper King, Blitz-Train, Iron Wall, Split-Core Hydra, and Black-Site Sovereign).',
      'Modular boss abilities with readable ground telegraphs, EMP stun arcs, sprint overheat windows, threshold splits, articulated 2.5D silhouettes, and the 3-phase Black-Site Sovereign fracture finale.',
      'Tiered B1 (Bootcamp + S-01–S-03), B2 (S-04–S-09), and B3 (S-10 + Endless Apex) boss OST routing plus Field Manual Boss Dossiers with spoiler-safe Phase 3 classified intel.',
    ],
  },

  // =========================================================================
  // UP NEXT (`v0.20.0-alpha`)
  // =========================================================================
  {
    id: 'next-v0200-economy-quests-talents',
    phase: 'next',
    versionOrEra: 'v0.20.0-alpha',
    title: 'Economy Overhaul, Quests & Level 1–100 Talent Tree',
    shortTag: 'Quests & Talents',
    category: 'Economy',
    status: 'up_next',
    linkedVersion: 'v0.20.0-alpha',
    progressNote: 'Next milestone up on test',
    summary:
      'Splits crate and upgrade currencies cleanly with Supply Tokens, daily/kill quests, boss crate drops, and a full Level 1–100 Commander Talent & Prestige progression tree.',
    bullets: [
      'Supply Tokens, rotating daily & enemy-kill quests, and guaranteed milestone/boss Supply Crate drops.',
      'Smooth transition off the temporary 750 Biomass crate roll cost so Biomass focuses cleanly on turret & skill growth.',
      'Account Level 1–100 Talent/Prestige Tree and reworked Star unlock economy.',
    ],
  },

  // =========================================================================
  // PLANNED (Verified Unbuilt Project Bible Milestones)
  // =========================================================================
  {
    id: 'planned-8-unique-biome-themes',
    phase: 'planned',
    versionOrEra: 'Planned · Biomes',
    title: '8+ Unique Campaign Biomes & Black Site Zero',
    shortTag: '8+ Biomes',
    category: 'Maps',
    status: 'planned',
    summary:
      'Expands beyond Testing Grounds into 8 distinct multi-sector regional biomes with bespoke terrain palettes, hazards, and layouts.',
    bullets: [
      'Flooded Dockyards, Overgrown Depot, Ashfall Quarries, and Coastal Drydock.',
      'Ruined Suburbs, Abandoned Rail Yard, Quarantine Wall, Submerged Causeway, and endgame Black Site Zero.',
      'Biome-specific environmental props, water/elevation layouts, and regional threat mixes.',
    ],
  },
  {
    id: 'planned-commander-ops-medals',
    phase: 'planned',
    versionOrEra: 'Planned · Tactical Meta',
    title: 'Commander Call-Ins, Field Ops Mutators & Service Medals',
    shortTag: 'Call-Ins & Medals',
    category: 'Meta',
    status: 'planned',
    summary:
      'Activates the three planned Armoury expansion systems: active cooldown call-ins, opt-in risk/reward sector mutators, and permanent achievement medals.',
    bullets: [
      'Commander Call-Ins: Recon Flare target marking, Razor Wire road drops, and Precision Airstrike.',
      'Field Ops Mutators: Armored Rush, Double Speed, and Blackout modifiers boosting Biomass payouts.',
      'Service Medals: permanent commendations for elemental mastery, perfect holds, and specialist clears.',
    ],
  },
  {
    id: 'odst-drop-pod-deploy',
    phase: 'planned',
    versionOrEra: 'Planned · Deployment VFX',
    title: 'ODST-Style Turret Drop-Pod Deployment',
    shortTag: 'Drop-Pod VFX',
    category: 'Visuals',
    status: 'planned',
    summary:
      'Replaces instant turret pop-in with a snappy orbital drop-pod descent, impact dust ring, and unfolding weapon mount.',
    bullets: [
      'Fast orbital streak and crater dust puff synced with tactile deployment audio and haptics.',
      'Zero combat delay penalty — turrets begin acquiring targets as soon as the pod locks onto the pad.',
      'Respects Reduced Motion and pooled 60 FPS particle caps.',
    ],
  },
  {
    id: 'planned-radar-console-frame',
    phase: 'planned',
    versionOrEra: 'Planned · Diegetic UI',
    title: "Commander's Radar Console Frame",
    shortTag: 'Console Bezel',
    category: 'Visuals',
    status: 'planned',
    summary:
      'Wraps desktop tactical gameplay in an optional diegetic steel command console bezel while keeping portrait mobile ultra-slim and toggleable.',
    bullets: [
      'Theme-adaptive brushed steel/composite bezel framing the battlefield viewport on desktop monitors.',
      'Ultra-slim or one-tap toggleable mode on 390×844 portrait phones so map space always comes first.',
      'Subtle telemetry status LEDs driven purely by GPU-safe CSS variables.',
    ],
  },
  {
    id: 'planned-relics-avatars-atlas-packs',
    phase: 'planned',
    versionOrEra: 'Planned · Cosmetics & Vault',
    title: 'Expanded Relics (15+), 25-Avatar Library & Atlas Sprite Packs',
    shortTag: 'Relics & Atlases',
    category: 'Economy',
    status: 'planned',
    summary:
      'Grows the Black Market Vault and Cosmetics bay with new build-defining Relics, challenge avatars, and pluggable external sprite/effect packs.',
    bullets: [
      '15+ passive Relics creating deeper turret-path and trap combinations.',
      '25-Avatar Library: 10 Default + 10 Sector Challenge unlocks + 5 Rare Supply Crate drops.',
      'CDN-ready tintable PNG/WebP SpritePack and EffectSet support plugging straight into the v0.17.1 registry.',
    ],
  },
  {
    id: 'planned-turret-registry-balance',
    phase: 'planned',
    versionOrEra: 'Planned · Arsenal',
    title: 'Turret Registry Expansion (18+) & Continuous Balance Sync',
    shortTag: 'New Turrets',
    category: 'Turrets',
    status: 'planned',
    summary:
      'Adds new specialized weapon platforms beyond the current 17 entries alongside automated Threat Point and cashflow curve tuning.',
    bullets: [
      'New archetype mounts with dual mutually exclusive T1–T5 branching paths from day one.',
      'Cross-sector wave income, boss TTK, and Endless scaling calibration.',
      'Automatic Field Manual and single-source tooltip parity.',
    ],
  },

  // =========================================================================
  // FUTURE CONCEPTS (Exploratory Post-Alpha Ideas)
  // =========================================================================
  {
    id: 'concept-daily-weekly-mutated-ops',
    phase: 'concept',
    versionOrEra: 'Future Concept',
    title: 'Daily & Weekly Mutated Operations',
    shortTag: 'Daily Ops',
    category: 'Meta',
    status: 'concept',
    summary:
      'Rotating seeded operations with fixed or drafted turret loadouts and rule-bending environmental hazards.',
    bullets: [
      '24-hour and 7-day rotating tactical challenges on curated or generated maps.',
      'Bonus Supply Token and cosmetic rewards for first-try clears.',
    ],
  },
  {
    id: 'concept-tactical-sandbox-range',
    phase: 'concept',
    versionOrEra: 'Future Concept',
    title: 'Tactical Sandbox & Firing Range',
    shortTag: 'Firing Range',
    category: 'Core',
    status: 'concept',
    summary:
      'Zero-stakes testing lab with infinite cash, instant T1–T5 path toggling, custom enemy spawners, and a live per-turret DPS readout.',
    bullets: [
      'Spawn any enemy or boss on demand to test armor shred, shatter, and contagion breakpoints.',
      'Live damage-per-second and status uptime breakdown per turret.',
    ],
  },
  {
    id: 'concept-synergy-codex-mastery',
    phase: 'concept',
    versionOrEra: 'Future Concept',
    title: 'Synergy Codex, Combo Tracker & Turret Mastery Badges',
    shortTag: 'Codex & Mastery',
    category: 'Turrets',
    status: 'concept',
    summary:
      'Tracks every combined-arms combo triggered in live combat and awards per-turret mastery tiers and cosmetic trims.',
    bullets: [
      'Interactive Synergy Codex highlighting discovered and undiscovered turret pairings.',
      'Long-term per-turret kill, damage, and boss-clear mastery crests.',
    ],
  },
  {
    id: 'concept-boss-rush-run-codes',
    phase: 'concept',
    versionOrEra: 'Future Concept',
    title: 'Boss Rush, Endless Leaderboards & Shareable Run Codes',
    shortTag: 'Boss Rush',
    category: 'Meta',
    status: 'concept',
    summary:
      'Back-to-back boss gauntlet mode, compact challenge codes that share map seed + mutators + loadout rules, and async squad challenges.',
    bullets: [
      'Boss Rush arena testing burst + sustain builds against escalating boss waves.',
      'Copy-paste challenge codes so friends can race the exact same tactical setup.',
    ],
  },
  {
    id: 'concept-colorblind-high-contrast',
    phase: 'concept',
    versionOrEra: 'Future Concept',
    title: 'Colorblind & Ultra-High-Contrast Tactical Palettes',
    shortTag: 'Accessibility+',
    category: 'Visuals',
    status: 'concept',
    summary:
      'Dedicated accessibility visual presets pairing distinct shape/pattern cues with Deuteranopia, Protanopia, Tritanopia, and high-contrast palettes.',
    bullets: [
      'Independent battlefield hazard & status symbol boosters for crowded late-game waves.',
      'One-tap high-contrast HUD & range-ring presets.',
    ],
  },

  // =========================================================================
  // ROAD TO 1.0 (Commercial Launch Milestones)
  // =========================================================================
  {
    id: 'firebase-cloud-save',
    phase: 'launch',
    versionOrEra: 'Road to 1.0',
    title: 'Firebase Cloud Save & Playtester Auto-Changelogs',
    shortTag: 'Cloud Save',
    category: 'Platform',
    status: 'planned',
    summary:
      'Optional Google Sign-In cloud backup that merges cleanly with local-first saves, paired with automated Discord playtester build notes.',
    bullets: [
      'Offline-first save architecture with conflict-safe cloud sync across phone and desktop.',
      'GitHub Actions webhook posting concise release notes automatically for playtesters.',
    ],
  },
  {
    id: 'play-store-closed-testing',
    phase: 'launch',
    versionOrEra: 'Road to 1.0',
    title: 'Beta Feature Freeze, Android Build & Google Play Closed Testing',
    shortTag: 'Android Beta',
    category: 'Platform',
    status: 'planned',
    summary:
      'Full beta balance pass, native Capacitor Android packaging, and Google Play Closed Testing certification.',
    bullets: [
      'Feature freeze, 60 FPS mobile thermal/battery soak testing, and full campaign balance pass.',
      '20+ playtesters across 14 continuous days for Google Play production readiness.',
    ],
  },
  {
    id: 'launch-v100-commercial-release',
    phase: 'launch',
    versionOrEra: 'v1.0 Launch',
    title: 'UK IPO Trademark & Swarmfront v1.0 Commercial Launch',
    shortTag: 'v1.0 Launch',
    category: 'Platform',
    status: 'planned',
    summary:
      'Official trademark protection and public v1.0 release as a fair £1–£2 one-time tactical game with zero ads or predatory microtransactions.',
    bullets: [
      'UK IPO trademark completion and store listing assets.',
      '£1–£2 one-time purchase — zero forced ads, zero energy timers, 100% earnable progression.',
    ],
  },
];

export interface CompactRoadmapSummary {
  historyCount: number;
  currentNode: RoadmapJourneyNode;
  nextNode: RoadmapJourneyNode | null;
  upNextCount: number;
  plannedCount: number;
  conceptCount: number;
  launchNode: RoadmapJourneyNode | null;
  firstHistoryNode: RoadmapJourneyNode | null;
  firstPlannedNode: RoadmapJourneyNode | null;
  firstConceptNode: RoadmapJourneyNode | null;
}

export function getCurrentRoadmapNode(
  nodes: readonly RoadmapJourneyNode[] = ROADMAP_JOURNEY_NODES,
  currentVersion?: string
): RoadmapJourneyNode {
  if (currentVersion) {
    const exactNow = nodes.find(
      (n) => n.phase === 'now' && n.linkedVersion === currentVersion
    );
    if (exactNow) return exactNow;
    const exactAny = nodes.find((n) => n.linkedVersion === currentVersion);
    if (exactAny) return exactAny;
  }
  return (
    nodes.find((n) => n.phase === 'now') ??
    nodes.filter((n) => n.status === 'shipped').slice(-1)[0] ??
    nodes[0]
  );
}

export function getUpNextRoadmapNodes(
  nodes: readonly RoadmapJourneyNode[] = ROADMAP_JOURNEY_NODES
): RoadmapJourneyNode[] {
  return nodes.filter((n) => n.status === 'up_next' || n.phase === 'next');
}

export function filterRoadmapNodes(
  filter: RoadmapFilterId,
  nodes: readonly RoadmapJourneyNode[] = ROADMAP_JOURNEY_NODES
): RoadmapJourneyNode[] {
  switch (filter) {
    case 'shipped':
      return nodes.filter((n) => n.status === 'shipped');
    case 'up_next':
      return nodes.filter(
        (n) => n.status === 'up_next' || n.status === 'in_progress'
      );
    case 'planned':
      return nodes.filter((n) => n.status === 'planned');
    case 'concept':
      return nodes.filter((n) => n.status === 'concept');
    case 'all':
    default:
      return [...nodes];
  }
}

export function getCompactRoadmapSummary(
  nodes: readonly RoadmapJourneyNode[] = ROADMAP_JOURNEY_NODES,
  currentVersion?: string
): CompactRoadmapSummary {
  const currentNode = getCurrentRoadmapNode(nodes, currentVersion);
  const upNext = getUpNextRoadmapNodes(nodes);
  const historyNodes = nodes.filter(
    (n) => n.status === 'shipped' && n.id !== currentNode.id
  );
  const plannedNodes = nodes.filter(
    (n) => n.phase === 'planned' || (n.status === 'planned' && n.phase !== 'launch')
  );
  const conceptNodes = nodes.filter((n) => n.status === 'concept');
  const launchNodes = nodes.filter((n) => n.phase === 'launch');

  return {
    historyCount: historyNodes.length,
    currentNode,
    nextNode: upNext[0] ?? null,
    upNextCount: upNext.length,
    plannedCount: plannedNodes.length,
    conceptCount: conceptNodes.length,
    launchNode: launchNodes[launchNodes.length - 1] ?? launchNodes[0] ?? null,
    firstHistoryNode: historyNodes[historyNodes.length - 1] ?? historyNodes[0] ?? null,
    firstPlannedNode: plannedNodes[0] ?? null,
    firstConceptNode: conceptNodes[0] ?? null,
  };
}

export interface RoadmapValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Automated integrity & version-sync validator enforced by unit tests on every build:
 * 1. `currentVersion` must appear on at least one `shipped` or `now`/`in_progress` node.
 * 2. At least 1 `up_next` entry must exist while `currentVersion` contains `alpha` or `beta`.
 * 3. Zero duplicate node IDs, valid phase/category/status enums, and no `up_next` node sharing
 *    a `linkedVersion` already marked `shipped`.
 */
export function validateRoadmapIntegrity(
  nodes: readonly RoadmapJourneyNode[] = ROADMAP_JOURNEY_NODES,
  currentVersion: string
): RoadmapValidationResult {
  const errors: string[] = [];
  if (nodes.length === 0) {
    return { valid: false, errors: ['Roadmap cannot be empty.'] };
  }

  const seenIds = new Set<string>();
  const shippedVersions = new Set<string>();

  for (const node of nodes) {
    if (!node.id || seenIds.has(node.id)) {
      errors.push(`Duplicate or empty roadmap node id: "${node.id}"`);
    }
    seenIds.add(node.id);

    if (!VALID_ROADMAP_PHASES.includes(node.phase)) {
      errors.push(`Invalid phase "${node.phase}" on node "${node.id}"`);
    }
    if (!VALID_ROADMAP_CATEGORIES.includes(node.category)) {
      errors.push(`Invalid category "${node.category}" on node "${node.id}"`);
    }
    if (!VALID_ROADMAP_STATUSES.includes(node.status)) {
      errors.push(`Invalid status "${node.status}" on node "${node.id}"`);
    }
    if (node.status === 'shipped' && node.linkedVersion) {
      shippedVersions.add(node.linkedVersion);
    }
  }

  for (const node of nodes) {
    if (
      node.status === 'up_next' &&
      node.linkedVersion &&
      shippedVersions.has(node.linkedVersion)
    ) {
      errors.push(
        `up_next node "${node.id}" shares linkedVersion "${node.linkedVersion}" with an already-shipped node.`
      );
    }
  }

  const hasCurrentVersionNode = nodes.some(
    (n) =>
      n.linkedVersion === currentVersion &&
      (n.status === 'shipped' || n.phase === 'now' || n.status === 'in_progress')
  );
  if (!hasCurrentVersionNode) {
    errors.push(
      `CURRENT_VERSION "${currentVersion}" is missing from shipped/current roadmap nodes in src/data/roadmap.ts.`
    );
  }

  const isAlphaOrBeta = /alpha|beta/i.test(currentVersion);
  if (isAlphaOrBeta) {
    const upNextCount = nodes.filter((n) => n.status === 'up_next').length;
    if (upNextCount < 1) {
      errors.push(
        `At least 1 "up_next" roadmap milestone must exist while CURRENT_VERSION ("${currentVersion}") is in alpha/beta.`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
