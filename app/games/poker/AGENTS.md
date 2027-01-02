# poker

Matchstick Poker, 21 kinds of poker for matches, never money: `variants.ts` describes each game as streets and rules, `hands.ts` values the hands, `engine.ts` runs the table, `bots.ts` the computer players; `PokerTable.vue` is the table. The server deals: `view` may only hold cards that are open, a player's own go in `mine`. A new variant is usually one entry in `VARIANTS`
