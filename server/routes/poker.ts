import { Poker, SEATS } from '../../app/games/poker/engine'
import type { GameId } from '../../app/games/poker/variants'

/** The server shuffles, deals and pays out. A TV watches; everyone holds their cards on a screen of their own. */
export default defineTable('CARD', (code, { tv, solo }) => new Poker(code, tv, solo, random), (poker, solo) => {
  if (solo) for (let i = 0; i < 4; i++) poker.addBot()
}, {
  slug: 'poker',
  begin(poker, { size, setup }, now) {
    Object.assign(poker.view, { game: setup as GameId, format: 'knockout', clock: 30 })
    while (poker.view.players.length < size) poker.addBot()
    poker.start(now)
  },
  spot: ({ view, late }) => view.players.length < SEATS && !late,
  playing: (poker, id) => poker.player(id)?.place === undefined
})
