# onemorerule

One More Rule (chess that keeps adding rules): `rules.ts` holds the cards and the order they come in, `moves.ts` the board under any set of laws, `engine.ts` the match, `bot.ts` the computer, which forgets rules too. A new rule needs a card, a law in `lawsOf()` and a sentence in `why()`. Every rule is shown one round before it starts, so nobody loses a king to a surprise
