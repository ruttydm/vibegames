import { Evening } from '../../app/games/mindthestep/engine'

/** The server keeps both plans, and sends nobody the other one until the raid begins. */
export default defineTable('mindthestep', (code, { tv, solo }) => new Evening(code, tv, solo, random))
