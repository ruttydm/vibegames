---
name: clean-game
description: Split oversized game components or engines (>500 lines), reduce high cyclomatic complexity (>20), adopt shared table/battle/audio shells, and tighten scripts/guards-ratchet.json. Use when refactoring a large game file, fixing a ratchet regression, or simplifying game code.
---

# Clean a game

Execute one focused simplification slice on a game or shared subsystem, keeping behavior identical while permanently lowering `scripts/guards-ratchet.json`.

## Pick a Slice

Inspect `scripts/guards-ratchet.json` (`filesOverLimit`, `testsOverLimit`, `counts`) and pick one cohesive owner to simplify (never mix unrelated games in one PR).

## Extraction Patterns That Fit VibeGames

1. **Thin Vue shell (`app/components/game/<Name>Game.vue`):**
   - Move canvas drawing, input math, or state formatting into `app/games/<slug>/view.ts`, `hands.ts`, `desk.ts`, or focused child components under `app/games/<slug>/`.
   - Adopt shared table shells (`useTableShell`, `TableDoor`, `TableLobby`, `TableTicket`, `TableChoice`, `TableLost`) or battle shells (`useCountIn`, `useStepLoop`, `BattleSetup`, `BattleOver`) instead of bespoke lobby/end-screen boilerplate.
   - Use `readStorage`/`writeStorage` (`app/games/storage.ts`) and `app/audio/kit.ts` / `app/audio/steps.ts`.
2. **Pure engine decomposition (`app/games/<slug>/engine.ts`):**
   - Separate static numbers/tables (`rules.ts`), AI/bots (`bot.ts` / `captains.ts` / `generals.ts`), map/terrain generation (`land.ts` / `terrain.ts`), and rendering (`view.ts`).
   - Replace long `switch` / `if-else` chains (CC > 20) with data tables or focused per-phase helpers.
3. **Preserve hard invariants (read `app/games/<slug>/AGENTS.md` first):**
   - Deterministic lockstep engines must never introduce `Math.random`, cross-browser transcendental math (`Math.sin`/`cos`/etc. in integer/sqrt engines), or `.rnd()` calls inside view/screen code.
   - Server-run games must never leak `mine` secrets into `view`, and client code must never import server-only data (e.g. `whereonearth/countries.ts`, `app/finds/index.ts`).
   - Do not add `eslint-disable`, `@ts-ignore`, section banner comments (`// ===`, `// ---`), or `TODO`/`FIXME` comments.

## Tighten and Verify

After refactoring:

```bash
bun run guards -- --tighten
git diff scripts/guards-ratchet.json
bun run lint && bun run guards && bun run secrets && bun run unused && bun run clones && bun run typecheck
bun test
```

- Confirm `scripts/guards-ratchet.json` strictly decreased (fewer lines, fewer complex functions, or entries removed).
- If the game has a dedicated balance/simulation test or lab script named in `app/games/<slug>/AGENTS.md`, run it too.
- Check the game in a browser (laptop + phone) if any Vue template or canvas view changed.
