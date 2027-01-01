import { Cup } from '../../app/games/escargo/engine'

/** The server keeps the clock and fills the matchboxes. A TV shows the garden; everyone steers on a screen of their own. */
export default defineTable('SLOW', (code, { tv, solo }) => new Cup(code, tv, solo, random))
