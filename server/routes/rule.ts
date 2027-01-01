import { Match } from '../../app/games/onemorerule/engine'

/** The server plays by the rules, all of them. A TV watches; everyone moves on a screen of their own. */
export default defineTable('RULE', (code, { tv, solo }) => new Match(code, tv, solo, random))
