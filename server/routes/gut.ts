import { Guts } from '../../app/games/gutfeeling/engine'

/** The server draws the pictures and keeps the answers. A TV watches; everyone guesses on a screen of their own. */
export default defineTable('gutfeeling', (code, { tv, solo }) => new Guts(code, tv, solo, random))
