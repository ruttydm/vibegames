import { snake as meta } from '../../catalog/games/snake'
import { catalogRoom, whole, type BattleGame, type BattleSetup } from '../battle'
import { FIELDS, MAX_SNAKES, RATE, SPRINT_OFF } from './engine'

export interface Setup extends BattleSetup {
  field: string
}

export const RIVALS = [
  'Slinky', 'Noodle', 'Ziggy', 'Pretzel', 'Fang', 'Hiss', 'Wiggles', 'Mamba', 'Python', 'Boa', 'Cobra', 'Adder', 'Twist', 'Ribbon', 'Scales', 'Viper'
]

/** The garden only seats four; with more people the round moves to the meadow. */
const SMALL = 4
export const mostBots = (field: string) => (field === 'garden' ? SMALL : MAX_SNAKES) - 1
export const place = (field: string, snakes: number) => FIELDS.find(({ id }) => id === field && (id !== 'garden' || snakes <= SMALL)) ?? FIELDS[1]!

export const validOrder = (value: unknown): value is number => whole(value, 0, SPRINT_OFF)

export function validSetup(value: unknown): Setup | null {
  if (!value || typeof value !== 'object') return null
  const { field, bots } = value as Record<string, unknown>
  return FIELDS.some(({ id }) => id === field) && whole(bots, 0, mostBots(field as string)) ? { field: field as string, bots } : null
}

/** Public battles leave out the small garden. */
const PLACES = FIELDS.slice(1), SIZES = [12, 8, 16]
function open(turn: number) {
  const { id, name } = PLACES[turn % PLACES.length]!, size = SIZES[turn % SIZES.length]!
  return { name, about: `${size} snakes`, size, setup: { field: id, bots: size - 1 } }
}

export const snake: BattleGame<Setup, number> = {
  ...catalogRoom(meta), rate: RATE, every: true, computers: RIVALS, validSetup, validOrder, open
}
