# escargo

Escargo! (Quoridor for snails, as a kart cup): `gardens.ts` draws the five courses as text, `race.ts` holds the rules as plain functions that the server, the bots and the screens share, `engine.ts` runs the cup, `bot.ts` the computer snails; `RaceBoard.vue` is the board and `show.ts` turns what happened (`news`) into movement. A garden must look the same after a quarter turn, or one side wins more. No fence, and no item, may close off a square: `refusal()` checks that. A new item goes in `ITEMS`, `unpack()` and `use()`
