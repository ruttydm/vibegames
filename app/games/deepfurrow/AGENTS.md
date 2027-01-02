# deepfurrow

Deep Furrow, two potato clans on two laptops and a TV, in 3D on the spud kit: `rules.ts` holds every
cost and time, `ground.ts` the soil (a grid that tunnels carve), `engine.ts` the five acts, `bot.ts` the computer clan, `script.ts` the
story and every line on screen, `words.ts` what the screens say, `under.ts` a laptop's cut through the soil, `hill.ts` the TV's hill,
`harvester.ts` the machine, `theatre.ts` the TV's camera and the story's shots. `field.ts` decides what one screen may know of the
soil; draw and play nothing about a tunnel without asking it, and a fake sprout must look and sound like a real one. Both clans share
one x axis on every screen, so a place underground is right below the same place on the hill. Everybody speaks: after any change in
`script.ts` run `bun scripts/voices/deepfurrow.ts` on a Mac with the voice model. It clones each line from the takes in
`scripts/voices/deepfurrow/cast/` and writes `voices.ts`, whose lengths time the story and the results, so they are the same on every screen.
Write whole sentences that somebody would really say: labels of two words ("Sprout crushed!") sound like a robot, in any voice
