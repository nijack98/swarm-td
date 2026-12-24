export type ChangelogStage = 'Alpha';

export type ChangelogType = 'Major' | 'Update' | 'Fix';

export interface ChangelogEntry {
  version: string;
  stage: ChangelogStage;
  title: string;
  type: ChangelogType;
  changes: string[];
}

export type RoadmapStatus = 'done' | 'current' | 'upcoming';

export interface RoadmapMilestone {
  id: string;
  title: string;
  description: string;
  status: RoadmapStatus;
}

export const CURRENT_VERSION = 'v0.11.10-alpha';

/**
 * Data-driven major development milestones rendered in the Visual Roadmap Journey Panel.
 */
export const ROADMAP: RoadmapMilestone[] = [
  {
    id: 'core-swarm-towers',
    title: 'Core Swarm Engine & Towers',
    description:
      '60 FPS engine, 6 tactical towers, Railgun 80/20 falloff & Mortar dead zones.',
    status: 'done',
  },
  {
    id: 'visual-evolutions-previews',
    title: 'Visual Evolutions & Upgrade Previews',
    description:
      'Hitbox-clamped silhouettes, live mini-canvas preview & 2-tap confirm.',
    status: 'done',
  },
  {
    id: 'combined-arms-synergies',
    title: 'Combined-Arms Synergies',
    description:
      'Thermal Detonation, Cryo Shatter & Railgun Armor Shred combos.',
    status: 'done',
  },
  {
    id: 'menu-tutorial-settings',
    title: 'Menu, Tutorial, Settings & Dynamic Horde Flow',
    description:
      'Mobile-first navigation, unified Armory & progressive Manual, full Daylight theme consistency, FPS Battery Saver & multi-lane horde pathing.',
    status: 'current',
  },
  {
    id: 'terrain-tactics-horde',
    title: 'Terrain Tactics & High Ground',
    description:
      'Elevation bonuses, stronger LOS cover & reactive environmental choke points.',
    status: 'upcoming',
  },
  {
    id: 'commander-call-ins',
    title: 'Commander Call-Ins',
    description:
      'Active tactical drops (flares, razor wire & airstrikes).',
    status: 'upcoming',
  },
  {
    id: 'balance-art-audio',
    title: 'Balance, Art & Audio Pass',
    description:
      'Difficulty tuning, custom SFX, polished sprites & animated menu background.',
    status: 'upcoming',
  },
];

/**
 * Data-driven build history, ordered newest first.
 */
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: 'v0.11.10-alpha',
    stage: 'Alpha',
    title: 'PC Panel Jitter Fix, Guided Bootcamp Mini-Tours & Seen Notification Overhaul',
    type: 'Update',
    changes: [
      'Fixed vertical button jitter in the docked PC turret upgrade side panel by reserving fixed heights for the 2-line hover preview, stat-delta preview rows, and permanent telemetry range chip.',
      'Expanded Bootcamp into a complete guided walkthrough: steps through Field Manual tabs (Basics → Turrets → Synergies → Enemies), Settings sections (Audio sliders → Themes → device-specific Controls), and Speed Dial (Speed Up → Speed Down), and waits until every enemy on the current wave is defeated before prompting Next Wave.',
      'Overhauled the Main Menu "Seen" notification system: fresh saves now start with notifications on everything available at launch (including default Cosmetics & Gamer Pictures), Mobile visits clear that tab automatically, PC requires hovering individual options, and every tab now includes a compact theme-aware "Read All" button.',
    ],
  },
  {
    version: 'v0.11.9-alpha',
    stage: 'Alpha',
    title: 'Strict-Rails Spotlight Bootcamp & Dynamic Main Menu Seen Dots',
    type: 'Update',
    changes: [
      'Overhauled the 5-round Bootcamp Tutorial into a strict, action-first spotlight flow: a dimmed screen backdrop elevates only the single active button or build pad and blocks all clicks/taps outside it (while keeping Skip Tutorial open at all times).',
      'Replaced long tutorial text with crisp, one-action prompts that physically guide players to open the Field Manual and Menu → Settings before deploying, upgrading, cloning, and triggering Cryo Shatter — strictly showing only PC controls on desktop and only Mobile controls on touchscreens.',
      'Added a dynamic, theme-aware Main Menu "Seen" notification dot system across Play, Armory, Cosmetics, Manual, Account, and Update Log that tracks individual unlocks, discoveries, rank-ups, and patch updates so a tab dot only clears once every new item inside that tab has been viewed.',
    ],
  },
  {
    version: 'v0.11.8-alpha',
    stage: 'Alpha',
    title: 'Guided 5-Round Bootcamp Tutorial & Device-Aware Spotlights',
    type: 'Major',
    changes: [
      'Added a Guided 5-Round Bootcamp Tutorial as the first playable experience for new players, unlocking all 10 Testing Grounds sectors on completion (existing saves with progress automatically stay unlocked).',
      'Added an always-visible Skip Tutorial button (48px+ touch target) during Bootcamp, on the Main Menu gate, and in Pause so players can jump straight to Testing Grounds anytime, plus Replay Bootcamp buttons inside Play, Settings, and the Field Manual.',
      'Built a compact, unlosable 5-round Bootcamp map (Base HP clamped to at least 1 with training supply drops) teaching: interface tour + starter Vulcan placement (Round 1), turret upgrading (Round 2), Turret Copy/Clone with full upgraded cost preview (Round 3), loaned Cryo + Cryo Shatter synergy (Round 4), and final swarm clear unlocking Testing Grounds (Round 5).',
      'Added strict device-specific spotlights and callouts: PC players see only desktop controls (docked non-pausing side panel, hover preview, single-click, Shift + Click & Drag copy, Ctrl+Z Undo, hotkeys), and mobile players see only touch controls (tap/drag from tray, two-stage tap-to-preview/confirm, compact upgrade sheet, short-hold copy).',
    ],
  },
  {
    version: 'v0.11.7-alpha',
    stage: 'Alpha',
    title: 'PC-Only Undo (Last 2 Actions, 100% Full Refund)',
    type: 'Update',
    changes: [
      'Added a PC-only Undo stack capped strictly at your last 2 reversible single-click actions (turret placement, turret clone, turret upgrade, barricade placement, barricade branch choice, and barricade upgrade).',
      'Press Ctrl+Z (or Cmd+Z) or click the compact Undo button with live count badge (Undo (1) / Undo (2)) in the desktop top bar to roll back the exact state with a 100% full cash refund.',
      'Undo stays completely hidden on mobile viewports and ignores typing inside inputs/modals or irreversible actions (wave starts, Hold-to-Reset).',
      'Automatically skips or clears stale entries if a turret was sold, and clears cleanly on level restart, Victory, Defeat, or returning to Menu.',
    ],
  },
  {
    version: 'v0.11.6-alpha',
    stage: 'Alpha',
    title: 'PC Hover Preview & Single-Click Actions (Mobile Protected)',
    type: 'Update',
    changes: [
      'Removed the two-stage click-to-preview / click-to-confirm gate on desktop (mouse / fine pointer): hovering a turret upgrade, perk, or barricade branch previews it live, and a single click buys or builds immediately.',
      'Enabled live hover placement ghosts and single-click placement on PC (including single-click drag drops from the tray, one-click Mortar blast zone retargeting, and one-click Spotlight cone re-aiming). Railgun and Mortar still preview aim direction live between placing and locking aim.',
      'Kept mobile tap-to-preview and tap-to-confirm completely intact on touchscreens, and kept Hold-to-Reset inside Settings → Alpha/Dev Tools guarded as before.',
      'Builds directly on v0.11.5-alpha (docked non-pausing PC side panel and Turret Copy / Clone mechanic).',
    ],
  },
  {
    version: 'v0.11.5-alpha',
    stage: 'Alpha',
    title: 'Docked PC Side Panel & Turret Copy / Clone Mechanic',
    type: 'Update',
    changes: [
      'Replaced the desktop radial wheel and paused popup with a clean non-pausing docked side panel on PC viewports containing all upgrade tracks, Target Priority, Mortar Retarget, Spotlight Re-Aim, and Sell — combat continues live while you manage turrets.',
      'Preserved the compact mobile radial wheel and upgrade sheet flow unchanged on phone viewports.',
      'Added Turret Copy / Clone: Shift + Click & Drag any placed combat turret on PC (empty hand) or short-hold on mobile to pick up an identical clone ghost displaying the exact total cost (base turret + all purchased upgrades) above its head.',
      'Releasing a clone ghost over a valid spot with enough cash immediately builds the exact upgraded twin; otherwise placement blocks cleanly with an insufficient-funds warning and full drag-reset safety.',
    ],
  },
  {
    version: 'v0.11.4-alpha',
    stage: 'Alpha',
    title: 'Audio & Settings QoL: Music Slider, Quick Mute & Overlap Guard',
    type: 'Update',
    changes: [
      'Enabled the dedicated Music Volume slider (0–100%) in Settings alongside SFX Volume and UI Volume, with live adjustment and full localStorage persistence (0% silences music without muting SFX, and vice versa).',
      'Added a crisp 48px+ one-tap Mute/Unmute speaker toggle inside the Pause menu alongside the existing HUD quick-mute button so players can silence all audio without opening Settings.',
      'Added lightweight rapid-click debouncing on Retry, Next Level, and Next Wave buttons plus single-outgoing-track fade cancellation so soundtrack tracks never overlap, and added a reusable playSfx() helper ready for future Loot Box audio.',
    ],
  },
  {
    version: 'v0.11.3-alpha',
    stage: 'Alpha',
    title: 'Dynamic Soundtrack & Smooth Crossfade Transitions',
    type: 'Update',
    changes: [
      'Wired all 7 Suno soundtrack tracks (/audio/*.mp3) for Command Center menus, Calm Before the Storm (setup & waves 1–3), First Contact (mid-waves), Overrun (late waves, Hardcore & Endless), Heavy Metal (bosses & warnings), plus Victory and Defeat stingers.',
      'Added smooth equal-power crossfades (~1.15s) between looping tracks, clean duck-out/fade-in (~450ms / ~220ms) into non-looping Victory/Defeat stingers, and ~900ms outro crossfades back into the next track with rapid-click overlap protection.',
      'Bound music directly to the Music volume slider (0 silences music without muting SFX), unlocked on first user gesture, paused/resumed cleanly on tab visibility change, and kept all procedural Web Audio SFX intact with graceful load-error fallback.',
    ],
  },
  {
    version: 'v0.11.2-alpha',
    stage: 'Alpha',
    title: 'P0 Hotfixes: Barrel Alignment, Water Hitboxes, Bosses & Pyro Burn',
    type: 'Fix',
    changes: [
      'Fixed Flak, Acid Spitter, and Radar double-rotation so every barrel aims and fires straight forward, with shared muzzle-tip alignment across all 10 turrets.',
      'Unified painted water shorelines and water placement collision into one exact polygon so Gunboat placement matches the visible shoreline edge 1:1 (visible in DEBUG_HITBOXES).',
      'Hardened drag-and-drop placement cleanup across pointer cancel, window blur, tab switch, Escape, and Right-Click so turrets can never get stuck mid-drag.',
      'Buffed turrets boosted by Radar or Turret Platform now display their true post-buff range ring with a dotted base reference, tinted bonus reach, and +XX% badge (including Railgun cones and Cryo pulse radius).',
      'Bosses now always render on the top enemy layer with a dark contrast halo and bright double-framed silhouette outline, plus a ~2s incoming warning banner and two-pulse horn before spawning.',
      'Reworked Pyro contact to prevent repeated direct shotgun hits on already-burning enemies; initial hits ignite and follow-ups refresh Burn duration while Track A now scales Burn DPS.',
      'Nudged the mobile DEBUG_HITBOXES legend pill cleanly below the NEXT wave pill on narrow phone screens.',
    ],
  },
  {
    version: 'v0.11.1-alpha',
    stage: 'Alpha',
    title: 'PC QoL Controls & Tightened Core Hitboxes',
    type: 'Update',
    changes: [
      'Added Shift-Click Multi-Place (xMULTI): hold Shift while placing or clicking on the map to stamp multiple copies rapidly until Shift is released, cash runs out, or cancelled — complete with a minimal xMULTI indicator on both the placement ghost and active build-bar slot.',
      'Added Instant Cancel & Deselect: Right-Click on the battlefield or press Escape to immediately cancel active placement, exit xMULTI stamp mode, or deselect the inspected turret/menu without opening the browser context menu.',
      'Added 1–8 Number Hotkeys to quick-select build-bar slots 1 through 8 (strictly ignored whenever a modal, settings drawer, or text/seed input is open), automatically synced into the Field Manual controls guide.',
      'Tightened combat and physical collision hitboxes across zombies, bosses, turrets, barricades, projectiles, and pickups to 78–80% of the visible sprite core while preserving generous 48px+ mobile touch-tap padding — plus a DEBUG_HITBOXES wireframe toggle inside Settings → Alpha / Dev Tools.',
    ],
  },
  {
    version: 'v0.11.0-alpha',
    stage: 'Alpha',
    title: 'Dynamic Manual, 12 Synergies, Classified Armory & Barricade Setup',
    type: 'Major',
    changes: [
      'Rebuilt the Field Manual to pull directly from central turret, 4-branch Barricade specialization, synergy, Map Generator V2 + SF2 seed sharing, Barricade Setup, and Account/Cosmetics definitions so stats and names stay automatically in sync.',
      'Added a dedicated Synergies tab in the Manual with 12 Combined-Arms Synergies covering every single turret in the roster (including live +20% Conductive Surge chain lightning damage on chilled targets), plus unlocked synergy summaries and 1-tap quick-link buttons inside each turret entry.',
      'Enforced strict unlock-aware CLASSIFIED redaction across the Armory, Manual, and build bar: locked turrets hide their names, silhouettes, stats, and tips until unlocked with Stars, and synergies only reveal once every required turret is unlocked (Admin Mode unlocks full visibility for testing).',
      'Added clickable quick-links for turret names, Barricade branches, and synergies across the Manual and Armory with a 48px+ Back button and crisp contrast across Daylight and all Cosmetic colour themes.',
      'Added a Pre-Wave Barricade Setup phase on generated maps (tap lanes before Wave 1 to place your own # barricade slots up to the map’s safe allowance with live anti-soft-lock checks) alongside a strict dead-end path stub pruner and crisp 90°/45° visual map polish.',
    ],
  },
  {
    version: 'v0.10.0-alpha',
    stage: 'Alpha',
    title: 'Customisation, Account & Cosmetics Overhaul',
    type: 'Major',
    changes: [
      'Added a dedicated Account page in the main menu with a custom username, persistent unique #ID tag, 10 default Gamer Pictures plus 6 unlockable challenge/level avatars, a 100% cosmetic XP bar & rank level system (zero combat bonuses), and a Local-First Cloud Save framework ready for Google and Apple / iCloud sign-in.',
      'Split Themes out of Settings and Armory into a new dedicated Cosmetics tab — removed all "Coming Soon" themes from Settings and prevented mid-session theme or visual pack switching during active matches.',
      'Expanded Colour Themes to 12 total palettes (2 defaults + 1 unique unlock for every Sector from Level 1 to Level 10, including new light themes Sandstorm and Blueprint Light) with crisp readability and 48px+ touch targets.',
      'Added alternate visual packs in Cosmetics: Turret Sprite Pack (Stealth Carbon), 2 Effect Packs (Plasma Surge & Inferno Crimson — visibly changing flames, burn effects, explosions, projectiles, beams & muzzle flashes), and Enemy Sprite Pack (Synth-Infected), plus quick Profile editing.',
      'Polished map visuals & generator geometry: snapped procedural paths to crisp orthogonal and 45° angles, fixed and auto-fitted the Map Generator preview window on phone and desktop, upgraded stylized water rendering with shorelines and gentle ripples, and replaced placeholder "LOS" blocks with illustrated top-down cover obstacles.',
      'Confirmed Acid Spitter (distinct bio-acid turret alongside Cryo / Frost Emitter) is accurately named and described across the build bar, Armory, Field Manual, and update log.',
    ],
  },
  {
    version: 'v0.9.9-alpha',
    stage: 'Alpha',
    title: 'Map Generator V2, Barricade Specialization Tree & 4 New Turrets',
    type: 'Major',
    changes: [
      'Overhauled Generate a Map inside Testing Grounds with 6 distinct layout archetypes (Serpent, Split Fork, Pincer, Canal Crossing, Spiral Fortress, Open Arena — plus Random), self-contained shareable seed codes with copy & paste/input sharing, and expanded customisation controls (Small / Medium / Large size, spawn count, path twistiness, Open / Mixed / Locked blocking freedom, water styles, cover density, and live re-roll preview).',
      'Added a 4-branch Specialization Tree for invincible Barricades: Spike Strip (full-lane damage, armor pierce, heavy stagger), Slime Strip (full-lane slow, lingering coating, damage vulnerability), Turret Platform (build any turret on top with range, fire rate & damage boosts), and Spotlight Beacon (rotatable aimable cone, target priority, bonus damage mark & armor stripping).',
      'Added 4 new combat & support turrets into the build bar, Armory Biomass tracks, Field Manual, and 4-track upgrade sheets: Tesla (chain lightning), Acid Spitter (armor-melting corrosive splash), Radar (range, fire rate, damage & pierce support aura), and Flak (ramping single-target boss shredder), alongside the existing Cryo / Frost Emitter.',
      'Added Armored target priority across turrets and Spotlight Beacons, crisp Daylight contrast, 48px+ phone-friendly controls, the 3-stage Play flow (Biome → Level → Game Mode), and all 10 overhauled Small / Medium / Large sectors with map size badges.',
    ],
  },
  {
    version: 'v0.9.8-alpha',
    stage: 'Alpha',
    title: '10-Sector Overhaul, 3-Stage Play Flow & Detailed Track Pass',
    type: 'Major',
    changes: [
      'Rebuilt the Play menu into a clean 3-stage flow (Biome → Level → Game Mode), grouping all 10 sectors under Testing Grounds alongside 10 locked Coming Soon biome packs, a locked "Generate a Map — Coming Soon" button inside Testing Grounds, and 1–10 quick-jump sector pills (preserving Sector 1–3 theme unlocks and Admin Mode).',
      'Overhauled all 10 sectors with Small, Medium, and Large map sizes, varied camera framing across mobile and desktop screens, and a natural difficulty curve (high barricade blocking freedom early, tighter multi-lane pressure later).',
      'Added a cached procedural track detail pass on the offscreen map canvas (bevelled kerbs, expansion joint seams, deterministic edge grime/cracks, spawn hazard chevrons, directional lane markings, reinforced Core pad, stepped shoreline banks, bevelled 3D LOS cover with rivets, and Proving Ground registration ticks) across all 5 themes including Daylight.',
      'Added Small / Medium / Large map size badges on Level Select and the Details drawer, polished Daylight and theme contrast, bumped menu, turret tray, and upgrade sheet controls to comfortable 48px+ touch targets, and synced the Field Manual tips.',
    ],
  },
  {
    version: 'v0.9.7-alpha',
    stage: 'Alpha',
    title: 'Main Menu Audio, Split Channels & Haptics',
    type: 'Update',
    changes: [
      'Added short, low-fatigue tactical Web Audio pops and clicks across the Main Menu, Sector arrows, Armory tabs/purchases, Manual tabs, Settings controls, and DEPLOY confirm — unlocked cleanly on the first tap or keypress.',
      'Split audio routing into independent Gameplay Volume (default 80%) and UI Volume (default 70%) GainNode buses plus a grayed-out "Music — Coming Soon" slider, while keeping Mute non-destructive so individual slider positions are preserved.',
      'Added a persisted Vibration / Haptics toggle (ON by default) in Settings with safe navigator.vibrate fallbacks and cooldown-throttled tactile pulses for menu taps, DEPLOY, turret placement, 2-stage upgrade confirms, Thermal/Cryo synergies, Boss kills, and Base leaks.',
    ],
  },
  {
    version: 'v0.9.6-alpha',
    stage: 'Alpha',
    title: 'Tactile Audio, Heat Map Polish & Expanded Unified Armory',
    type: 'Major',
    changes: [
      'Upgraded procedural combat & UI audio with pitch-escalating kill chains (+2.5% per consecutive kill/combo hit within 0.45s, capped at +35%), crisp phone-speaker transients layered over low impact thumps, distinct mechanical clicks for placement, 2-stage upgrade preview chirps, and heavier lock-in upgrade clunks, plus zero-GC 2-frame Elite/Boss white hit-flashes and multi-kill micro-rings.',
      'Decoupled Danger Heat visuals from pathing memory: added a fast-fading visualDangerHeat layer (~2–3s fade) capped at subtle ~10%–14% charred tint opacity while preserving the full 8–12s pathing memory that steers hordes around kill-zones.',
      'Merged Skills into the unified Armory hub (3-tab primary Main Menu nav: Play, Armory, Manual) with a horizontally scrollable 6-section Armory sub-nav: Towers (Star unlocks + 3 endless Biomass tracks per unlocked turret), Skills (global non-turret Biomass upgrades with smooth Lv 10 soft-cap diminishing returns and Total / +Next readouts), Themes, plus Commander, Field Ops, and Medals preview sections.',
    ],
  },
  {
    version: 'v0.9.5-alpha',
    stage: 'Alpha',
    title: 'Full Theme Consistency, Unified Turret Sprites & Progressive Manual',
    type: 'Major',
    changes: [
      'Completed a full-game Daylight & 5-theme pass routing every HUD badge, Speed Dial, Placement Bar, Radial Wheel, Upgrade Sheet + live mini-canvas, Boss HP Bar, Next Wave Preview, Pause/Victory/Defeat modal, Toast, and Tutorial SVG diagram through semantic theme variables with zero hardcoded dark backgrounds.',
      'Unified all turret visuals across the Build Tray, Placement Controls, Radial Wheel, Armory, and Field Manual onto a shared TowerSpriteCanvas renderer backed by the live Canvas turret geometry.',
      'Reorganized the Armory into [ Towers ] and [ Themes ] sub-tabs synced live with Settings, added Sector 1–3 theme unlock rewards (Amber CRT, Arctic Slate, Night Ops) with Victory callouts and future Biomass Sprite Theme hooks, and expanded the Field Manual into discovery-gated Basics, Turrets ([ CLASSIFIED — UNLOCK IN ARMORY ]), and Enemies ([ UNDISCOVERED THREAT ]) tabs.',
    ],
  },
  {
    version: 'v0.9.4-alpha',
    stage: 'Alpha',
    title: 'Mobile-First Main Menu Overhaul',
    type: 'Major',
    changes: [
      'Redesigned the Main Menu shell around a viewport-locked mobile-first layout (100dvh with safe-area insets) featuring a compact top bar with quick-access Leaderboards, Update Log, and Settings icons plus a responsive 4-destination primary nav (bottom tab bar on mobile, centered top pill bar on desktop, 48px+ touch targets).',
      'Streamlined the Play screen into a single focused swipeable Sector Card with prev/next arrows, pager dots, 3-segment mode toggle, a collapsed-by-default Details & 5-Star Objectives drawer, and a thumb-reach full-width Deploy Mission button.',
      'Polished Armory, Skill Tree, Tutorial Manual, and Leaderboards for clean single-column scrolling without double scrollbars or clipped SVG diagrams, and tucked Admin Mode and Hold-to-Reset Progress into a collapsible Alpha / Dev Tools section inside Settings.',
    ],
  },
  {
    version: 'v0.9.3-alpha',
    stage: 'Alpha',
    title: 'Dynamic Horde Pathing & Multi-Lane Routing',
    type: 'Update',
    changes: [
      'Added zero-GC flat Float32Array trailHeat and dangerHeat layers to the level pathing graph with smooth decay so hordes follow pack trails (-10% max cost discount) while diverting around heavy kill-zones (+44% max cost penalty, boosted further by Mortar blasts, Thermal Detonations, and Boss kills).',
      'Built a strict forward-only topological anti-oscillation guard alongside throttled 0.45s in-place weight refreshes and instant barricade recalculations, preventing enemy loops or reversals at any heat value.',
      'Added deterministic per-squad multi-lane fork splitting so incoming waves spread across parallel corridors instead of collapsing into a single line, paired with a subtle theme-aware danger-heat scorch overlay across all 5 visual themes.',
    ],
  },
  {
    version: 'v0.9.2-alpha',
    stage: 'Alpha',
    title: 'Settings Menu, 5 Themes, FPS Cap & Visual Roadmap',
    type: 'Update',
    changes: [
      'Added a dedicated persisted Settings menu (accessible from both the Main Menu and in-game Pause screen) with Master Volume, Mute, Screen Shake, and Floating Damage/Combo Label toggles.',
      'Added 5 live-switching color themes (Tactical Dark, Daylight, Amber CRT, Arctic Slate, Night Ops) that restyle both UI panels and the HTML5 Canvas terrain immediately without resetting a match, plus a 3-stage FPS Battery Saver cap (30 / 60 / 120 FPS) decoupled from simulation speed.',
      'Added a data-driven Visual Roadmap journey panel beside the Release History inside the Update Log modal highlighting completed, current ("You Are Here"), and upcoming milestones.',
    ],
  },
  {
    version: 'v0.9.1-alpha',
    stage: 'Alpha',
    title: 'Main Menu Declutter & Illustrated Tutorial Manual',
    type: 'Update',
    changes: [
      'Replaced the cluttered main menu with a clean tabbed interface (Play, Armory, Skills, Tutorial Manual, Leaderboards) featuring a streamlined top bar, compact sector selector cards, and a prominent orange Deploy Mission button.',
      'Added an Illustrated Tutorial Manual tab with custom tactical SVG diagrams for Drag & Place, Barrier Mazing, 2-Stage Upgrades, Combined-Arms Synergies, and Defending the Core alongside an embedded Enemy Roster switcher.',
      'Moved Admin Mode and Reset Progress into a tiny, low-profile settings tray at the bottom-left footer so the menu scales cleanly across desktop and mobile without overlap or clipping.',
    ],
  },
  {
    version: 'v0.9.0-alpha',
    stage: 'Alpha',
    title: 'Combined Arms Synergies',
    type: 'Major',
    changes: [
      'Added 3 core tactical tower combos: Thermal Detonation (Burn + Mortar/Railgun), Cryo Shatter (Chill/Freeze kill via Vulcan/Gunboat), and Railgun Armor Shred (+20% incoming damage debuff from all sources, including along the 80%–100% taper tail).',
      'Built zero-GC pooled combo effects (orange shock-rings + ember sparks, icy blue diamond shards, metallic shred sparks, and cracked-shield orange-white shred outlines) plus heavily throttled procedural Web Audio cues and compact floating callouts.',
      'Added a concise Combined Arms Synergies tactical doctrine panel inside the Field Manual listing all 3 tower combos for immediate discovery.',
    ],
  },
  {
    version: 'v0.8.2-alpha',
    stage: 'Alpha',
    title: 'Visual Evolutions & 2-Stage Upgrade Preview',
    type: 'Major',
    changes: [
      'Overhauled all 6 combat towers with bold, chunky silhouette evolutions across Unique Perk tiers (Vulcan quad-barrel shroud + ammo drums, Pyro quad-tank hazard backpack, Cryo multi-ring frost core, Railgun dual-rail coil ribs, Mortar braced twin-tube battery + jacks, Gunboat armored radar superstructure + aft turret), strictly clamped inside each tower’s fixed placement hitbox so neighboring towers never clip.',
      'Added a live DPR-aware mini-canvas turret preview inside the paused Tower Info & Upgrade Sheet using the shared Canvas renderer, matching turret rotation and immediately displaying the next-tier silhouette when previewing any upgrade.',
      'Upgraded every track button to a 2-stage Tap-to-Preview -> Confirm ($Cost) flow with glowing ghost stat pips, live before -> after stat jumps, instant switching between tracks, insufficient-funds previewing (with Confirm disabled), and translucent dashed ghost expansion rings/cones on the live battleground canvas.',
    ],
  },
  {
    version: 'v0.8.1-alpha',
    stage: 'Alpha',
    title: 'Admin Mode Full Unlocks & Railgun 80/20 Falloff',
    type: 'Update',
    changes: [
      'Fixed Admin Mode so it non-destructively unlocks all turrets in the build bar and Armory plus every enemy and boss entry in the Field Manual while active, restoring your real save intact when toggled OFF.',
      'Added an 80/20 energy taper to the Railgun beam (100% solid width/intensity across the first 80% of range, then tapering in width and fading to transparent over the final 20%) plus a subtle 80% core gradient and tick on the aim cone preview.',
      'Restricted Railgun target acquisition strictly to the first 80% full-damage core and added stepped 5%-increment pierce damage falloff along the tail (100% -> 85% -> 70% -> 55% -> 40%).',
    ],
  },
  {
    version: 'v0.8.0-alpha',
    stage: 'Alpha',
    title: 'Combat Audio & Impact Juice',
    type: 'Major',
    changes: [
      'Added throttled procedural Web Audio API sound effects for all 6 towers (Vulcan rat-tat ticks, Pyro filtered noise hiss, Cryo crystalline chimes, Railgun metallic crack + sub-thump, Mortar launch thud + muffled boom, Gunboat twin-cannon pop), Boss kills, zombie death pops, and UI actions with zero external assets.',
      'Persisted the HUD Mute toggle cleanly in localStorage, capped concurrent voices with soft master compression so 500+ swarms and 5x speed never clip, and kept AudioContext lazily unlocked only on real in-match gestures (strictly silent on Main Menu).',
      'Added zero-GC pooled impact sparks, subtle micro screen shake strictly on Mortar shell impacts, Boss kills, and Base Breach hits, and brief rising floating +$X cash pop-ups for Boss kills and early-wave bonuses.',
    ],
  },
  {
    version: 'v0.7.3-alpha',
    stage: 'Alpha',
    title: 'Disabled Menu Background Simulation',
    type: 'Fix',
    changes: [
      'Removed the hidden live Level 1 background match from the Main Menu to stop unintended turret audio, reduce idle CPU/battery usage on mobile, and prevent state bleed before a proper Attract Mode is built later.',
      'Replaced the menu backdrop with a zero-CPU static dark tactical grid and radial vignette background.',
      'Gated the requestAnimationFrame simulation loop and Web Audio context so neither runs while browsing the Main Menu, Level Select, Armory, Skill Tree, High Scores, or Field Manual—starting only when a real match begins.',
    ],
  },
  {
    version: 'v0.7.2-alpha',
    stage: 'Alpha',
    title: '2-Stage Mortar Aiming & Minimum Range Dead-Zone',
    type: 'Update',
    changes: [
      'Upgraded Mortar placement to a clean 2-stage flow (Stage 1 Drop & Lock body -> Stage 2 manual blast-zone targeting) with no automatic track snapping and $0 spent until Stage 2 Confirm.',
      'Added a 72u minimum range dead-zone around every Mortar with a subtle dashed red/amber ring during placement, inspection, and retargeting; placing a target inside blocks Confirm and displays "Too close (minimum range)" above the action bar.',
      'Unified Mortar Retargeting from the Radial Wheel with the exact same dead-zone validation, target ring tinting, and Confirm/Cancel flow, and surfaced "Min Range: 72u" inside the Mortar Upgrade Sheet.',
    ],
  },
  {
    version: 'v0.7.1-alpha',
    stage: 'Alpha',
    title: 'Independent 4-Track Upgrades & Next Wave Preview',
    type: 'Major',
    changes: [
      'Refactored every combat tower inside the paused Upgrade & Info Sheet to 4 independent upgrade tracks: Track A (Damage, 5 tiers), Track B (Fire Rate, 5 tiers), Track C (Tower-Specific Core Stat, 5 tiers), and Track D (3-tier Unique Perk with geometric canvas visual evolution).',
      'Updated tower sell refunds to calculate an exact 70% return across base build cost plus all invested tracks, with safe defaults for every track rank.',
      'Added a collapsible top-left Next Wave Preview pill (NEXT: W# / E-W# or FINAL WAVE) that expands into a dark translucent roster breakdown with enemy glyphs, scaled counts, short trait hints, and red BOSS tags without interrupting canvas selection.',
    ],
  },
  {
    version: 'v0.7.0-alpha',
    stage: 'Alpha',
    title: 'Mortar Bombardment, Railgun Cone Aim & Radial Wheel',
    type: 'Major',
    changes: [
      'First-seen Enemy Intel pop-ups now auto-resume simulation directly to 1x speed when dismissed while preserving manual pauses when opening the Field Manual or Sector Menu.',
      'Overhauled Mortar into a manual target-zone artillery tower firing over Tall Obstacles with live scatter-radius visualization, and upgraded Railgun to 2-stage locked directional cone aiming clipped against Tall LOS obstacles.',
      'Replaced the legacy top inspector bar with a canvas-anchored 3-button Radial Wheel (Upgrades, Priority / Retarget / Cone Aim, Sell) and a paused Tower Info & Upgrade Sheet.',
    ],
  },
  {
    version: 'v0.6.5-alpha',
    stage: 'Alpha',
    title: 'Admin Mode & Clean HUD',
    type: 'Update',
    changes: [
      'Removed the in-level +500 test button from the bottom control bar, leaving AUTO: ON/OFF and the decaying Next Wave button cleanly aligned.',
      'Added a non-destructive Admin Mode toggle in the Main Menu persisted separately in localStorage (default OFF) with a compact ADMIN corner badge on the Main Menu and in-level HUD.',
      'When Admin Mode is ON, all sectors and modes (Normal, Hardcore, Endless) unlock immediately and Stars & Biomass display as ∞ so towers and Skill Tree ranks can be tested freely without overwriting real player saves.',
    ],
  },
  {
    version: 'v0.6.4-alpha',
    stage: 'Alpha',
    title: 'Hold-to-Reset Progress Flow',
    type: 'Update',
    changes: [
      'Added a restrained Main Menu "Reset Progress" option with an "Are You Sure?" confirmation modal listing every permanently erased progression category.',
      'Built a continuous 5-second press-and-hold reset trigger supporting touch and mouse with smooth 0% to 100% progress sweep, live countdown, escalating shake and colour shift, and progressive mobile haptics.',
      'Added a completion shockwave pop and a ~1.5-second Main Menu stat-drain countdown animation that wipes Stars, Biomass, Skill ranks, Unlocked Towers, Level progress, High Scores, and Field Manual entries to zero while preserving basic settings like Auto-Wave.',
    ],
  },
  {
    version: 'v0.6.3-alpha',
    stage: 'Alpha',
    title: 'Decaying Early-Wave Bonus & Auto-Wave Toggle',
    type: 'Update',
    changes: [
      'Replaced the flat early-wave call payout with a live decaying cash bonus based on remaining wave spawn and clear progress, ticking down cleanly on the Next Wave button and graying out once it hits +$0.',
      'Prevented stalling a single remaining enemy from farming full early-call bonuses, and ensured the Final Wave button never displays an early-call bonus.',
      'Added a persistent AUTO: ON / AUTO: OFF toggle right beside the +500 test button so players can choose between automatic 1.5s post-clear wave starts ($0 early bonus) or manual between-wave pacing.',
    ],
  },
  {
    version: 'v0.6.2-alpha',
    stage: 'Alpha',
    title: 'Placement UX, Pyro Reach & Endless Skills',
    type: 'Fix',
    changes: [
      'Repositioned barricade and placement validation warnings cleanly above the placement action bar with pointer-events-none so they never block Cancel, Multi, or Confirm taps.',
      'Restored 1:1 fast dragging when grabbing a pending ghost tower while preserving 0.35x precision fine-tuning when dragging empty canvas outside it.',
      'Extended Pyro flame jets, streaks, and feathered cone glow to travel the turret’s full range while clipping accurately against Tall LOS obstacles.',
      'Removed the 15-rank cap on the Biomass Skill Tree for truly endless exponential upgrades with clean compact cost formatting.',
    ],
  },
  {
    version: 'v0.6.1-alpha',
    stage: 'Alpha',
    title: 'Visual Readability & Repeatable Skill Tree',
    type: 'Update',
    changes: [
      'Replaced opaque stacking Pyro flame cones with subtle layered gradients, faint edge guides, and lightweight sparks so LOS blocks and enemies always render cleanly above flames.',
      'Reworked enemy hit-flash and Burn visuals to keep archetype shapes and colors clearly readable under rapid fire, replacing the bulky orange circle with a subtle amber rim glow and drifting ember sparks.',
      'Converted the Biomass Skill Tree into repeatable incremental rank upgrades with exponential cost scaling and live next-rank previews to provide a long-term Biomass sink for Endless runs.',
      'Added automatic v3-to-v4 save migration that safely refunds 100% of previously spent Skill Tree Biomass back into your bank.',
    ],
  },
  {
    version: 'v0.6.0-alpha',
    stage: 'Alpha',
    title: 'Military Zombie Roster, Status Effects & Bosses',
    type: 'Major',
    changes: [
      'Added 6 distinct military zombie archetypes (Shambler, Sprinter, Hazmat, Armored Brute, Riot Shielder, Field Medic) wired into the Field Manual and First-Seen Intel pop-ups.',
      'Built zero-GC Status Effect Engine supporting Burn (Pyro), Slow (Cryo), Armor Shred (Railgun), and Stun (Mortar) with crisp visual indicators.',
      'Added 3 unique Level Bosses (The Juggernaut, Breach Commander, Hazmat Siege-Walker) with tactical abilities and a live Boss HP Bar.',
      'Updated Levels 1–3 gradual enemy rollout, Hardcore armor scaling, and Endless Mode boss/roster progression.',
    ],
  },
  {
    version: 'v0.5.1-alpha',
    stage: 'Alpha',
    title: 'Crash Fix & Update Log',
    type: 'Fix',
    changes: [
      'Resolved white-screen startup crash after the economy refactor.',
      'Added safe try/catch localStorage migration to cleanly upgrade or repair legacy save data.',
      'Added a root React Error Boundary with a "Reset Save Data" recovery fallback.',
      'Added this data-driven in-game Update Log modal and tappable version badge.',
    ],
  },
  {
    version: 'v0.5.0-alpha',
    stage: 'Alpha',
    title: 'Two-Currency Economy',
    type: 'Major',
    changes: [
      'Removed Purge Score and split progression into two distinct currencies: Stars and Biomass.',
      'Stars are earned from 5-star sector challenges and spent exclusively on Tower Unlocks.',
      'Biomass is harvested from kills and banked persistently on both Victory and Defeat for Skill Tree upgrades.',
      'Updated Free Respec to refund 100% of spent Biomass while keeping unlocked towers intact.',
      'Updated Top-5 High Score Boards and the Endless 5th star threshold to track Biomass.',
    ],
  },
  {
    version: 'v0.4.0-alpha',
    stage: 'Alpha',
    title: 'Core Loop, Endless Mode & Field Manual',
    type: 'Major',
    changes: [
      'Fixed final wave clear condition so Victory only triggers after all waves finish spawning and zero enemies remain.',
      'Added dedicated Defeat screen (BASE BREACHED) with run telemetry and instant Retry.',
      'Added 1-tap Emergency Pause alongside non-intrusive auto-pause rules.',
      'Added Endless Mode with escalating infinite waves and a 5th star milestone.',
      'Added Top-5 High Score Boards per sector/mode and the Enemy Field Manual with first-seen intel pop-ups.',
    ],
  },
  {
    version: 'v0.3.1-alpha',
    stage: 'Alpha',
    title: 'Multi-Place, Radial Speed Dial & Pacing',
    type: 'Update',
    changes: [
      'Added Multi-Place ("Stamp Mode") toggle to rapidly place multiple towers or barricades without returning to the tray.',
      'Added 2-finger pan and pinch-to-zoom camera control while placing a tower.',
      'Grouped simulation speed controls into a bottom-left Radial Speed Dial (0x–5x).',
      'Slowed 1x baseline pacing with physics sub-stepping stability and rebalanced Level 1 economy.',
    ],
  },
  {
    version: 'v0.3.0-alpha',
    stage: 'Alpha',
    title: 'Free Placement, LOS & Water Zones',
    type: 'Major',
    changes: [
      'Replaced fixed turret slots and radial menu with a scrollable Tower Tray, drag-out placement, and Drop & Lock (0.35x fine-tuning).',
      'Added exact per-tower footprintRadius collision hitboxes with zero hidden padding.',
      'Added Tall and Low map obstacles with real-time Line of Sight dead-zone shading.',
      'Added Water Zones with the naval Gunboat tower and gentle magnetic Barricade slot snapping.',
    ],
  },
  {
    version: 'v0.2.0-alpha',
    stage: 'Alpha',
    title: 'Camera Controls & Prep Phase',
    type: 'Update',
    changes: [
      'Upgraded to a full-bleed responsive canvas supporting both portrait and landscape orientations.',
      'Added 2D camera pinch-to-zoom, drag pan, accurate screen-to-world hit-testing, and Reset View.',
      'Added a Pre-Wave Prep Phase with an explicit START WAVE 1 launch button and fixed road slot overlaps.',
    ],
  },
  {
    version: 'v0.1.0-alpha',
    stage: 'Alpha',
    title: 'Core Swarm Vertical Slice',
    type: 'Major',
    changes: [
      'Built decoupled 60 FPS HTML5 Canvas swarm engine with pre-allocated object pools and a 2D spatial hash grid.',
      'Implemented Hard Maze BFS barricade pathing so swarms dynamically reroute without ever sealing the final path.',
      'Added starter tower roster, 3 multi-lane sectors, unified Star progression, and localStorage persistence.',
    ],
  },
];
