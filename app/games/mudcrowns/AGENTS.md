# mudcrowns

Mud & Crowns, a medieval town war: `rules.ts` holds every cost and strength, `land.ts` grows the maps, `engine.ts` runs the towns, `lords.ts` the computer players, `art.ts` draws everything in flat inks, `sight.ts` what each screen may see, `view.ts` the camera, fog and small map. Call `feud.rnd()` only inside a tick: the screen must never use it, or the browsers drift apart
