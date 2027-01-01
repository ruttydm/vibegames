import { PivotRoom } from '../../app/games/pivot/room'

/** PIVOT! on a TV with one mic, optional phone controllers, or two phones head-to-head. */
export default defineTable('PIV', (code, { tv, solo }) => new PivotRoom(code, tv, solo, random))
