# bumpercrop

Bumper Crop, a remake of a duel from the chat windows of 2009, for two: `field.ts` is the physics and the
layouts, `engine.ts` the rounds, `bot.ts` the computer, `view.ts` draws, `art.ts` holds every drawing. The server and every screen roll the same field on from
`view.field` at `view.start`, 120 steps a second, so `step()` may only use + - * / and square roots and never `Math.random`. Sizes, speeds and rules are measured from
recordings of the original: both shoot in the same moment, the first to aim and the last bite get a point, a crash costs both their top point
unless that is a rosette, and there is no clock. Change them only for a good reason, and `tests/bumpercrop.test.ts` checks the speeds. Its name, animals, art and sounds
are ours; never copy any of the original's. Everybody sees themselves start bottom right (`flip`) with
their own score on the left, as in the original. On a TV and on one shared screen nobody is "you": there each score stands on the side of its animal (`sided`)
