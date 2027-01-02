import { overthetop as meta } from '../../catalog/games/overthetop'
import { catalogRoom, whole, type BattleGame, type BattleSetup } from '../battle'
import { RAZE, TRAIN, type Order } from './engine'
import { GROUNDS, RATE, WIDEST } from './rules'

export interface Setup extends BattleSetup {
  ground: string
  /** How sharp the computer is: 0, 1 or 2 */
  skill: number
  /** Everybody on one side, against the computer */
  together: boolean
}

export const GENERALS_MOST = 6
/** In turns blue and red, because the sides fill up in turns. */
export const GENERALS = ['General Bluster', 'Marshal Moustache', 'Colonel Porridge', 'Baron von Map', 'Major Delay', 'Count Backwards']

/** What to do, and at most two whole numbers. The engine drops what can't be done. */
export const validOrder = (value: unknown): value is Order => Array.isArray(value) && value.length > 0 && value.length <= 3
  && whole(value[0], TRAIN, RAZE) && value.every(n => whole(n, 0, WIDEST - 1))

export function validSetup(value: unknown): Setup | null {
  if (!value || typeof value !== 'object') return null
  const { ground, bots, skill, together } = value as Record<string, unknown>
  if (!GROUNDS.some(({ id }) => id === ground) || !whole(bots, 0, GENERALS_MOST - 1) || !whole(skill, 0, 2) || typeof together !== 'boolean') return null
  return { ground: ground as string, bots, skill, together }
}

const SIZES = [2, 4, 6]
function open(turn: number) {
  const { id, name } = GROUNDS[turn % GROUNDS.length]!, size = SIZES[turn % SIZES.length]!
  return { name, about: `${size / 2} against ${size / 2}`, size, setup: { ground: id, bots: size - 1, skill: 1, together: false } }
}

export const overthetop: BattleGame<Setup, Order> = {
  ...catalogRoom(meta), rate: RATE, every: true, computers: GENERALS, validSetup, validOrder, open
}
