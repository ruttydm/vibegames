import { deepfurrow as meta } from '../../catalog/games/deepfurrow'
import { catalogRoom, whole, type BattleGame, type BattleSetup } from '../battle'
import { RATE } from './rules'

export interface Setup extends BattleSetup {
  /** How sharp the computer is: 0, 1 or 2 */
  skill: number
  /** Start here; 0 is the prologue */
  act: number
}
/** Where you point (eighths of a unit), the button, the troop, and how often you pressed Space, Q, W, and P. Counted, so no press gets lost. */
export type Order = [x: number, y: number, hold: number, kind: number, space: number, fake: number, pop: number, pause: number]
/** Presses count up to here and start again */
export const TURN = 64
const MOST = [1400, 400, 1, 3, TURN - 1, TURN - 1, TURN - 1, TURN - 1]
const LEAST = [-200, -100]

export const CLANS = ['#e0452f', '#f2b824']
export const deepfurrow: BattleGame<Setup, Order> = {
  ...catalogRoom(meta), rate: RATE, waits: 90000, computers: ['General Marrow', 'Scout Bramble'],
  validOrder: (value): value is Order => Array.isArray(value) && value.length === MOST.length && value.every((n, i) => whole(n, LEAST[i] ?? 0, MOST[i]!)),
  validSetup(value) {
    if (!value || typeof value !== 'object') return null
    const { bots, skill, act } = value as Record<string, unknown>
    return whole(bots, 0, 1) && whole(skill, 0, 2) && whole(act, 0, 5) ? { bots, skill, act } : null
  },
  open: () => ({ name: 'The Summit Clod', about: 'two clans, one hill', size: 2, setup: { bots: 0, skill: 1, act: 0 } })
}
