import type { Player, PokerView } from './engine'

/** One ink per chair */
const CHAIRS = [
  ['#d92b1e', 'paper'], ['#ffcf21', 'ink'], ['#14508c', 'paper'], ['#ff9ccb', 'ink'], ['#f58220', 'ink'], ['#63d3f0', 'ink'], ['#4a1c9c', 'paper'], ['#a9d13c', 'ink']
] as const
export const chair = (id: number) => ({ ink: CHAIRS[id % CHAIRS.length]![0], on: CHAIRS[id % CHAIRS.length]![1] })

/** Suits in a box of 24 by 24: spades, hearts, diamonds, clubs */
export const PIPS = [
  'M12 1.500C8 8 2.500 10.500 2.500 15.500A4.700 4.700 0 0 0 11 18L9 22.500h6L13 18A4.700 4.700 0 0 0 21.500 15.500C21.500 10.500 16 8 12 1.500Z',
  'M12 21.500C5 15.500 1.500 12 1.500 7.500A5.400 5.400 0 0 1 12 5.500A5.400 5.400 0 0 1 22.500 7.500C22.500 12 19 15.500 12 21.500Z',
  'M12 1L20.500 12L12 23L3.500 12Z',
  'M12 1.500A4.900 4.900 0 0 1 16.300 8.800A4.900 4.900 0 1 1 13 16.800L15 22.500H9L11 16.800A4.900 4.900 0 1 1 7.700 8.800A4.900 4.900 0 0 1 12 1.500Z'
]

export interface Spot { x: number; y: number }
const TALL: Record<number, [number, number][]> = {
  1: [[50, 15]],
  2: [[26, 15], [74, 15]],
  3: [[17, 15], [50, 15], [83, 15]],
  4: [[17, 42], [32, 14], [68, 14], [83, 42]],
  5: [[17, 42], [17, 14], [50, 14], [83, 14], [83, 42]],
  6: [[17, 62], [17, 37], [32, 12], [68, 12], [83, 37], [83, 62]],
  7: [[17, 62], [17, 37], [17, 12], [50, 12], [83, 12], [83, 37], [83, 62]]
}
/** Places around the table in percent, clockwise. Your own chair is below the table, so it has no place here. */
export function places(count: number, shape: 'tall' | 'wide' | 'round'): Spot[] {
  if (shape === 'tall') return (TALL[Math.min(count, 7)] ?? []).map(([x, y]) => ({ x, y }))
  const at = (degrees: number, rx: number, ry: number, y: number): Spot => {
    const a = degrees * Math.PI / 180, soft = (v: number) => Math.sign(v) * Math.abs(v) ** 0.8
    return { x: 50 + rx * soft(Math.cos(a)), y: y - ry * soft(Math.sin(a)) }
  }
  if (shape === 'round') return Array.from({ length: count }, (_, i) => at(270 - (i + (count === 2 ? 0.5 : 0)) * 360 / count, count === 2 ? 36 : 42, 37, 48))
  const full = count > 5, span = count < 3 ? 110 : count < 5 ? 170 : full ? 228 : 212
  return Array.from({ length: count }, (_, i) => at(count === 1 ? 90 : 90 + span / 2 - i * span / (count - 1), 42, full ? 36 : 33, full ? 54 : 52))
}
/** Whose matches are where, seen from one chair */
export function around(players: Player[], you: number) {
  const me = players.findIndex(({ id }) => id === you)
  return me < 0 ? players : [...players.slice(me + 1), ...players.slice(0, me)]
}
export const net = (player: Player, view: Pick<PokerView, 'format'>) => view.format === 'friendly' ? player.stack - player.boxes * 100 : player.stack
