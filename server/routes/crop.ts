import { Duel } from '../../app/games/bumpercrop/engine'

/** The server rolls the field and says from where; every screen rolls along. Two people, or one and the computer. */
export default defineTable('bumpercrop', (code, { tv, solo }) => new Duel(code, tv, solo, random))
