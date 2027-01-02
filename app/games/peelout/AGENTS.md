# peelout

Peel Out (two potatoes, one sticker and a cook, in six 3D rooms): `engine.ts` runs movement, throwing and things at
60 steps a second with its own `maths.ts`, `cook.ts` is the cook, `rooms/` holds a file per act, `bot.ts` the computer friend, which also
writes the hints, `scenes.ts` and `script.ts` every word. `ahead.ts` runs the player's own potato ahead of the server and lets it settle;
measure after a change to it. `view/` only draws: `bernard.ts` the cook, `story.ts` the camera and acting of each shot, `mats.ts` the materials.
What only the TV may show lies on the layer `SECRET`. Look at a room or a shot with `bun scripts/spud-lab/shoot.ts scripts/spud-lab/peelout.ts tv3 ending-5`
