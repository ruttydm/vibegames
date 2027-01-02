import { mudcrowns as meta } from '../../catalog/games/mudcrowns'
import { catalogRoom, whole, type BattleGame, type BattleSetup } from '../battle'
import { HOME, MARCH, type Order } from './engine'
import { MAPS } from './land'
import { RATE } from './rules'

export interface Setup extends BattleSetup {
  map: string
  /** How sharp the computer is: 0, 1 or 2 */
  skill: number
  /** Everybody for themselves, people against the computer, or two sides */
  pact: number
}

export const LORDS_MOST = 8
export const LORDS = ['Baron Turnip', 'Lady Marrow', 'King Crumb', 'Abbess Grudge', 'Duke Custard', 'Queen Mildew', 'Sir Loin', 'Countess Gravel']
/** An order names at most this many people. */
export const BAND = 80

/** A kind, a place and some people, all whole numbers. The engine drops what isn't yours or can't be done. */
export const validOrder = (value: unknown): value is Order => Array.isArray(value) && value.length > 1 && value.length <= BAND + 3
  && whole(value[0], MARCH, HOME) && value.every(n => whole(n, 0, 10 ** 7))

export function validSetup(value: unknown): Setup | null {
  if (!value || typeof value !== 'object') return null
  const { map, bots, skill, pact } = value as Record<string, unknown>
  if (!MAPS.some(({ id }) => id === map) || !whole(bots, 0, LORDS_MOST - 1) || !whole(skill, 0, 2) || !whole(pact, 0, 2)) return null
  return { map: map as string, bots, skill, pact }
}

const SIZES = [4, 3, 6]
function open(turn: number) {
  const { id, name, about } = MAPS[turn % MAPS.length]!, size = SIZES[turn % SIZES.length]!
  return { name, about: `${size} towns or more, ${about}`, size, setup: { map: id, bots: size - 1, skill: 1, pact: 0 } }
}

export const mudcrowns: BattleGame<Setup, Order> = {
  ...catalogRoom(meta), rate: RATE, every: true, computers: LORDS, validSetup, validOrder, open
}
