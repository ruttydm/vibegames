---
name: create-game
description: Add a new game to VibeGames, from the catalog entry and the engine to the art, rooms, public matches, sound, guides, finds and stars. Use when building a new game in this repository or wiring an existing one into the site.
---

# Create a game

Build a new game in VibeGames and wire it into every site surface so `bun run lint`, `bun run guards`, `bun test`, and `tests/smoke.mjs` pass cleanly.

## Reference Templates

- [references/starter-templates.md](references/starter-templates.md) — catalog entry, engine, view, Vue component, and game page wiring templates.
- [references/audio.md](references/audio.md) — `useAudio()` integration, Tone.js song/SFX registration, and built-in SFX names.

## Architecture & Placement

1. **Catalog metadata:** create `app/catalog/games/<slug>.ts` and export it in `app/catalog/games/index.ts`. Read `app/catalog/types.ts` for every field (`label` <= 14 chars, plain-words `what`, measured `minutes`, `ground` matching art, `on: 'ink' | 'paper'`, `room.prefix` for multiplayer).
2. **Engine & view:** place pure game logic in `app/games/<slug>/engine.ts` (plus `rules.ts`, `view.ts`, `audio.ts`, `room.ts`, and `app/games/<slug>/AGENTS.md` for future-agent invariants). Keep files <= 500 lines and functions <= 20 cyclomatic complexity (`scripts/guards/` enforces this for all new files).
3. **Vue component:** create `app/components/game/<Name>Game.vue` and wire `<Lazy<Name>Game>` into `app/pages/games/[slug].vue`. Draw only the world on canvas; keep HUD, messages, pause (`PlayCard`), and end screens in the DOM.
4. **Browser storage:** use `readStorage`, `writeStorage`, `removeStorage` from `app/games/storage.ts`, or `useBestScore(key)` from `app/composables/useTableShell.ts`.

## Multiplayer Patterns

Choose one of the three existing patterns instead of inventing a new socket protocol:

1. **In-step battles** (Snake, Liquid War, Waterloo): deterministic engine (no `Math.random`, no cross-browser transcendental drift), `app/games/<slug>/room.ts` via `catalogRoom()`, register in `GAMES` (`server/routes/battle.ts`), and build UI with `useBattle()`, `useCountIn()`, `useStepLoop()`, `BattleSetup`, `BattleOver`, `BattleLobby`, `BattleNotes`. Long battles also provide `follow` + `save()`.
2. **Server-run table games** (Matchstick Poker, Escargo!, Gut Feeling): `defineTable(slug, ...)` in a dedicated `server/routes/<route>.ts`, shared helpers from `app/games/table.ts`, and UI via `useTable()`, `useTableShell()`, `TableDoor`, `TableLobby`, `TableTicket`, `TableChoice`, `TableLost`. Put shared state in `view` and secret per-player state in `mine`.
3. **Reported positions** (Lunar): each browser simulates its own entity and reports state. See `server/routes/moonroom.ts`.

For every room game:
- Use `defineRooms()` on the server and `socketUrl()` on the client (enforced by `bun run guards`).
- Support Game Night: `ticket(code)` instead of raw codes, `<NightNext big />` on results, and skip asking names when `usePlayer().known` is true.
- If it has bots and plays well with strangers, add it to `PUBLIC_GAMES` (`server/utils/publicGames.ts`) and render `MatchLobby` / `<NextUp />`.
- Never leak secret hands/plans to a `?tv=1` spectator screen.
- Add rules tests in `tests/` and room coverage in `tests/smoke.mjs`.

## Art, Pictures, Guides, Finds, and Achievements

- **Labels & OG share card:** add art to `scripts/labels.mjs` (`thumbnail.svg` 320x180, `hero.svg`, `card.svg` — flat inks, no text/gradients/filters, background = `ground`), run `bun scripts/labels.mjs`, then run `bun scripts/share.ts <slug>` for `og.png`.
- **Action glimpses & walkthrough screenshots:** add gameplay automation in `scripts/pictures/games.ts`, capture a sheet with `bun scripts/pictures.ts $(dev url) <slug>`, then pick three moments each for cards (`bun scripts/pictures.ts keep <slug> 2 5 9` -> `play-1..3.webp`, <25 KB) and walkthroughs (`bun scripts/pictures.ts guide <slug> 2 5 9` -> `guide-1..3.webp`, 960x540, <140 KB). No menus, room codes, or real names.
- **Guide:** add `app/guides/<slug>.ts` and register it in `app/guides/load.ts` (`tests/guides.test.ts` enforces full coverage across all catalog games).
- **Finds:** every game needs finds (`tests/finds.test.ts`). Join an existing picture's `games` (max 3 games per picture) or add a new 12-find picture in `app/finds/` (see `app/finds/AGENTS.md`), register in `PICTURE_OF` (`app/utils/finds.ts`), and bake non-flat looks with `bun scripts/finds-bake.ts <picture>`.
- **Achievement:** add exactly one achievement in `app/utils/achievements.ts` (`tests/achievements.test.ts` enforces 1 per game).
- **Plays & stars:** track plays (`useBattle()` solo via `alone(...)` + `done(...)`, `useTable()` third arg with `ranked()`, or `usePlays().begin/end/leave`; omit `won` when nobody can win), show `<PlayHaul />` on custom end screens, and show stars (`PlayCard` with `over`, or `<RateGame />`).

## Done Checklist

- [ ] Catalog file in `app/catalog/games/` + exported in `index.ts`
- [ ] Engine, view, audio, and `app/games/<slug>/AGENTS.md` added (files <= 500 lines, CC <= 20)
- [ ] Component wired in `app/pages/games/[slug].vue` with keyboard, touch, pause (P/Escape), `@score`, `@exit`, and clean unmount (`stopSong()`, listeners, RAF)
- [ ] `thumbnail.svg`, `hero.svg`, `card.svg`, `og.png`, `play-1..3.webp`, `guide-1..3.webp` generated and committed
- [ ] Guide in `app/guides/<slug>.ts` registered in `app/guides/load.ts`
- [ ] Achievement (`app/utils/achievements.ts`), finds (`PICTURE_OF`), plays, and stars wired
- [ ] `README.md` updated; rules test added in `tests/`; room added to `tests/smoke.mjs` if multiplayer
- [ ] Verified in a real browser (laptop + phone, upright + sideways, light + dark) and all `verify.sh` checks pass (`bun run lint`, `bun run guards`, `bun run secrets`, `bun run typecheck`, `bun run unused`, `bun run clones`, `bun test`, `bun run build`)
