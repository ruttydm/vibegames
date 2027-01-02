# heavystarch

Heavy Starch (two laptops and a TV, 1v1 and co-op on the spud kit): `plan.ts` holds the decks, stations, shells and
how a potato moves, `engine.ts` the rules from practice to boss, `bot.ts` the computer, `script.ts` every word, `ahead.ts` draws your own potato before
the server answers, `inside.ts` the laptop's cutaway, `outside.ts` the TV's world and its cameras, `announcer.ts` turns what happens into words and
sounds per screen. Everybody speaks: after any change in `script.ts` run `bun scripts/voices/say.ts` on a Mac with the voice model (it clones each
line from the takes in `scripts/voices/cast/` and writes `voices.ts`, whose lengths time the scenes). An order is the keys you hold plus a count. Whoever presses nothing for a minute gets the computer's help
(`awake()`), and when nobody plays the story pauses. With a TV, the laptop's own small picture of the outside
closes when the first fight starts (Tab brings it back): from there on you look up. Look at any moment with `bun scripts/spud-lab/shoot.ts scripts/spud-lab/heavystarch.ts duel kip`
