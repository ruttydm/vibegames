import { Poker } from '../../app/games/poker/engine'

/** The server shuffles, deals and pays out. A TV watches; everyone holds their cards on a screen of their own. */
export default defineTable('CARD', (code, { tv, solo }) => new Poker(code, tv, solo, random), (poker, solo) => {
  if (solo) for (let i = 0; i < 4; i++) poker.addBot()
})
