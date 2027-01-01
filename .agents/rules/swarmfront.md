---
trigger: always_on
---
# Swarmfront Rules

- Engine: 60 FPS Canvas, TypeScript, approved `public/audio/` MP3 tracks (25-track OST) and approved `public/intro.mp4` and `public/intro_h.mp4` boot videos plus planned future CDN Sprite/Effect Packs, mobile-first (48px min touch targets).
- Themes: All UI colours, borders, overlays, and diagrams must use theme CSS variables or THEME_PALETTES. Never hardcode dark-mode hex colours.
- Turrets: All turret icons and previews (Build Panel, Armory, Manual, Upgrade Sheet) must reuse `<TowerSpriteCanvas />` / the shared Level 1 Canvas renderer.
- Persistence: Any new `localStorage` field must include a safe migration fallback so existing saves never crash.
- Builds: Always run `npm run build` and fix any TypeScript/Vite errors before finishing.
- Git: Never push directly to `main`.
- Versioning: Every time finished changes are uploaded to the `test` branch, bump the version number (e.g., `v0.9.8-alpha` → `v0.9.9-alpha`) and add a matching changelog entry so the user can tell immediately which build they're playing.
- Roadmap Sync: Every `CURRENT_VERSION` bump or major feature push MUST inspect and update `src/data/roadmap.ts` — move newly completed work to `shipped` (with `phase: 'now'` / `linkedVersion: CURRENT_VERSION` on the active release stop and prior `now` stops moved to `history`), advance the next milestone to `up_next`, and never leave `up_next` empty while in `alpha` or `beta`.
- Manual Sync: Whenever a turret, synergy, barricade branch, or core feature is added or changed, update the central data definitions so the in-game Manual updates automatically.
- Communication: The user is a game designer, not a coder. Explain every change, check, and error in plain English with zero coding jargon.
- Self-Check: Before finishing any task, confirm all tests pass, the game builds cleanly, and no unrelated files or settings were accidentally changed. Report the result as a short pass/fail checklist.
- Testing Flow: Always upload finished updates to the `test` branch first so I can playtest them on my permanent test link. Only update `main` when I explicitly say "push to live".
- Scope: Swarmfront is a browser tower-defense game using purely fictional in-game credits and resources, with zero real-money checkout, billing, or payment flows.
- Commit Output: End every push/commit summary with a single standalone line: `Commit: <7-char lowercase SHA on test>` (from `git rev-parse --short HEAD`).
