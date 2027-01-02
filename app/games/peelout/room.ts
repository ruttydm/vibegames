import { peelout as meta } from '../../catalog/games/peelout'
import { catalogRoom, whole, type BattleGame, type BattleSetup } from '../battle'
import { RATE, TURNS, type Order } from './keys'

/** Who plays whom: the first player is Violetta, unless they swap. */
export interface PeelSetup extends BattleSetup {
  swap: boolean
}
export const peelout: BattleGame<PeelSetup, Order> = {
  ...catalogRoom(meta), rate: RATE, every: true, computers: ['Violetta', 'Lump'],
  // The computer takes the seat of a friend who isn't there.
  validSetup: value => value && typeof value === 'object' && 'swap' in value && typeof value.swap === 'boolean' ? { bots: 1, swap: value.swap } : null,
  validOrder: (value): value is Order => Array.isArray(value) && value.length === 2 && whole(value[0], 0, 1e7) && whole(value[1], 0, 2047) && (value[1] & 127) <= TURNS,
  open: () => ({ name: 'Peel Out', about: 'Two potatoes, one sticker', size: 2, setup: { bots: 1, swap: false } })
}
