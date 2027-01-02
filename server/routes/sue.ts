import { Startups } from '../../app/games/suepeople/engine'

/** Two companies and one city. The server runs it, because both sides have things to hide. */
export default defineTable('suepeople', (code, { tv, solo }) => new Startups(code, tv, solo, random))
