# sleeponit

Sleep on It, a co-op puzzle of stacked dreams, still a first version: one screen, only at `/lab/sleeponit`, in no list. `engine.ts` holds the rules (shoving a bed tilts the room below; a deeper room has more steps in a round), `heists.ts` the levels as text maps, `solver.ts` finds the fewest rounds, `view.ts` draws and turns a round into film. A new or changed heist gets its `target` from `bun scripts/sleep-lab/check.ts <number>`; `scripts/sleep-lab/find.ts` looks for variations. The solver relies on `stuck()`, so a new way to wake up must go in there too
