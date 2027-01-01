import { Orrery } from '../../app/games/whatgoesaround/engine'

/** The server flies every ship: what somebody plans is a secret until the engines burn. */
export default defineTable('ORB', (code, { tv, solo }) => new Orrery(code, tv, solo, random))
