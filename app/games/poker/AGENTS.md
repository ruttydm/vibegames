# poker

Poker, 21 kinds of poker for chips, never money: `variants.ts` describes each game as streets and rules, `hands.ts` values the hands, `engine.ts` runs the table, `bots.ts` the computer players; `PokerTable.vue` is the table and `look.ts` the seats, inks, piles of chips and sample hands; `PokerGame.vue` sets the room's colours (`--room`, `--panel`, `--edge`) for all of it. The server deals: `view` may only hold cards that are open, a player's own go in `mine`. A new variant is usually one entry in `VARIANTS`.
