import { waterloo as meta } from '../../catalog/games/waterloo'
import { catalogRoom, whole, type BattleGame, type BattleSetup } from '../battle'
import { FIELDS, H, HALT, MOVE, RATE, W, type Order } from './engine'

export interface Setup extends BattleSetup {
  field: string
  /** How sharp the computer is: 0, 1 or 2 */
  skill: number
  /** Everybody on one side, against the computer */
  together: boolean
}

export const GENERALS_MOST = 8
/** In turns French and Allied, because the sides fill up in turns. */
export const GENERALS = ['Napoleon', 'Wellington', 'Ney', 'Blücher', 'Soult', 'Uxbridge', 'Grouchy', 'Picton']

/** A few orders at once, each a handful of whole numbers. The engine drops the ones that aren't yours. */
export const validOrder = (value: unknown): value is Order[] => Array.isArray(value) && value.length > 0 && value.length <= 16
  && value.every(order => Array.isArray(order) && order.length >= 2 && order.length <= 6 && order.every(n => whole(n, -100, Math.max(W, H))) && whole(order[0], MOVE, HALT) && order.length >= (order[0] === HALT ? 2 : 3)
    && order.slice(1, 3).every(n => n >= 0))

export function validSetup(value: unknown): Setup | null {
  if (!value || typeof value !== 'object') return null
  const { field, bots, skill, together } = value as Record<string, unknown>
  if (!FIELDS.some(({ id }) => id === field) || !whole(bots, 0, GENERALS_MOST - 1) || !whole(skill, 0, 2) || typeof together !== 'boolean') return null
  return { field: field as string, bots, skill, together }
}

const SIZES = [6, 4, 8, 2]
function open(turn: number) {
  const { id, name } = FIELDS[turn % FIELDS.length]!, size = SIZES[turn % SIZES.length]!
  return { name, about: `${size / 2} against ${size / 2}`, size, setup: { field: id, bots: size - 1, skill: 1, together: false } }
}

export const waterloo: BattleGame<Setup, Order[]> = {
  ...catalogRoom(meta, meta.label), rate: RATE, every: true, computers: GENERALS, validSetup, validOrder, open
}
