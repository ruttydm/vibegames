import { treadlightly as meta } from '../../catalog/games/treadlightly'
import { catalogRoom, whole, type BattleGame, type BattleSetup } from '../battle'
import { RATE, THROW } from './engine'

export interface Setup extends BattleSetup {
  /** How clever the computer is: 0 or 1 */
  skill: number
}

/** One per seat, so a full room has no place for the computer. */
export const TINKERS = ['Clatter', 'Tiptoe']

export const validOrder = (value: unknown): value is number => whole(value, 0, THROW)

export function validSetup(value: unknown): Setup | null {
  if (!value || typeof value !== 'object') return null
  const { bots, skill } = value as Record<string, unknown>
  return whole(bots, 0, 1) && whole(skill, 0, 1) ? { bots, skill } : null
}

/** Two seats are too few for a public battle, so this one has none. */
const open = () => ({ name: 'The sand', about: 'one against one', size: 2, setup: { bots: 1, skill: 1 } })

export const treadlightly: BattleGame<Setup, number> = {
  ...catalogRoom(meta), rate: RATE, every: true, computers: TINKERS, validSetup, validOrder, open
}
