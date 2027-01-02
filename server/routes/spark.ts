import { Exam } from '../../app/games/brightspark/engine'

/** The server writes the test and keeps the answers. A TV watches; everyone answers on a screen of their own. */
export default defineTable('brightspark', (code, { tv, solo }) => new Exam(code, tv, solo, random))
