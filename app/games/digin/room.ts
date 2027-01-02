import { digin as meta } from '../../catalog/games/digin'
import { catalogRoom, whole, type BattleGame } from '../battle'
import { Dig, type Order, type Setup } from './engine'
import { CREW, MAPS, N, PARTS, RATE, SEATS, THROWS, W } from './rules'

export type { Order, Setup } from './engine'
/** Who helps when there are not enough of you */
export const HELPERS = ['Mr. Mulch', 'Aunt Shovel', 'Little Hob', 'Old Trowel']

const only = (value: object, ...keys: string[]) => Object.keys(value).length === 1 && keys.includes(Object.keys(value)[0]!)
const cells = (list: unknown[]) => list.length > 0 && list.length <= 40 && list.every(n => whole(n, 0, N - 1))
/** The engine drops what can't be done; this only keeps out what makes no sense. */
export function validOrder(value: unknown): value is Order {
  if (!value || typeof value !== 'object' || !only(value, 'm', 'b', 'x', 't', 'c', 'r', 'w', 'h')) return false
  const { m, b, x, t, c, r, w, h } = value as Record<string, unknown>
  if (m !== undefined) return Array.isArray(m) && m.length === 3 && whole(m[0], 0, 64) && whole(m[1], 0, 64) && whole(m[2], 0, 255)
  if (b !== undefined) return Array.isArray(b) && whole(b[0], 1, PARTS.length - 1) && whole(b[1], 0, 63) && cells(b.slice(2))
  if (x !== undefined) return Array.isArray(x) && cells(x)
  if (t !== undefined) return Array.isArray(t) && t.length === 3 && whole(t[0], 0, THROWS.length - 1) && t.slice(1).every(n => typeof n === 'number' && n >= 0 && n < W)
  if (c !== undefined) return whole(c, 0, 2)
  if (r !== undefined) return whole(r, -1, 1)
  if (w !== undefined) return whole(w, 0, CREW.length - 1)
  return typeof h === 'boolean'
}
export function validSetup(value: unknown): Setup | null {
  if (!value || typeof value !== 'object') return null
  const { bots, map, hard } = value as Record<string, unknown>
  return whole(bots, 0, SEATS - 1) && whole(map, 0, MAPS.length - 1) && whole(hard, 0, 2) ? { bots, map, hard } : null
}

export const digin: BattleGame<Setup, Order> = {
  ...catalogRoom(meta), rate: RATE, every: true, computers: HELPERS, validSetup, validOrder,
  follow: ({ setup, seed, people, names }) => new Dig(setup, seed, people, names.length),
  open: turn => ({ name: MAPS[turn % 3]!.name, about: 'Four of you against the night', size: SEATS, setup: { bots: SEATS - 1, map: turn % 3, hard: 1, open: true } })
}
