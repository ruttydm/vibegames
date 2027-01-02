import { RANKS, type Card } from '../auldlangsea/cards'
import { BUY_IN, type Player, type PokerView } from './engine'
import { isMix, variant, type GameId } from './variants'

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

/** What a jack, a queen and a king wear, by rank */
export const COURT: Record<number, string> = {
  9: 'M3.500 17.500C3 11 6 7.500 11 7.500C12 4 16 1.500 21.500 2C21 6 18 8.500 15.500 9C19 10.500 20.500 13.500 20.500 17.500Z',
  10: 'M3.500 17.500L1.500 8.500C5 8.500 6.500 10 7.500 11.500C8 8 9.500 5.500 12 3.500C14.500 5.500 16 8 16.500 11.500C17.500 10 19 8.500 22.500 8.500L20.500 17.500Z',
  11: 'M3.500 17.500L1.500 5.500L7.500 10L12 2.500L16.500 10L22.500 5.500L20.500 17.500Z'
}

/** What chips are worth, and their two inks */
const CHIPS = [[500, '#4a1c9c', '#ffcf21'], [100, '#151a2e', '#fdfaf0'], [25, '#14508c', '#fdfaf0'], [5, '#d92b1e', '#fdfaf0'], [1, '#fdfaf0', '#98a0bb']] as const
/** An amount as piles of chips, the dearest first */
export function piles(amount: number) {
  let rest = amount
  return CHIPS.flatMap(([worth, ink, edge]) => {
    const count = Math.floor(rest / worth)
    rest -= count * worth
    return count ? [{ count, ink, edge }] : []
  })
}

/** Cards written down: "Ah 10s" */
export const cards = (text: string): Card[] => text.split(' ').map(card => RANKS.indexOf(card.slice(0, -1)) * 4 + 'shdc'.indexOf(card.at(-1)!))
const SAMPLES = { high: 'As Ah Ks Kh Qs Qh Jd', short: 'As Ah', eight: 'As 2h 3d 5c 8s', ace5: 'As 2h 3d 4c 5s 9h Kd', deuce7: '7d 5s 4h 3c 2s', badugi: 'As 2h 3d 4c 7s' }
/** A hand that shows how many cards you get in a game, and which ones are open. Null is face down. */
export function sample(id: GameId): (Card | null)[] {
  if (isMix(id)) return cards('As Ah Ad Ac')
  const { streets, rules, family } = variant(id), hand = cards(SAMPLES[rules[0]])
  const closed = streets.flatMap(({ down = 0, up = 0 }) => [...Array.from({ length: down }, () => true), ...Array.from({ length: up }, () => false)])
  return closed.map((down, i) => family === 'stud' && down ? null : hand[i]!)
}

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
export function places(count: number, shape: 'tall' | 'wide' | 'low' | 'round'): Spot[] {
  if (shape === 'tall') return (TALL[Math.min(count, 7)] ?? []).map(([x, y]) => ({ x, y }))
  const at = (degrees: number, rx: number, ry: number, y: number, wide = 0.8): Spot => {
    const a = degrees * Math.PI / 180, soft = (v: number, power = 0.8) => Math.sign(v) * Math.abs(v) ** power
    return { x: 50 + rx * soft(Math.cos(a), wide), y: y - ry * soft(Math.sin(a)) }
  }
  if (shape === 'round') return Array.from({ length: count }, (_, i) => at(270 - (i + (count === 2 ? 0.5 : 0)) * 360 / count, count === 2 ? 36 : 42, 37, 48))
  const full = count > 5, span = count < 3 ? 110 : count < 5 ? 170 : full ? 228 : 212
  // With a full table the corners move in, or a neighbour's plate lies over somebody's cards.
  return Array.from({ length: count }, (_, i) => at(count === 1 ? 90 : 90 + span / 2 - i * span / (count - 1), 40, full ? 36 : 33, shape === 'low' ? 56 : full ? 54 : 50, full ? 1 : 0.8))
}
/** Who sits where, seen from one chair */
export function around(players: Player[], you: number) {
  const me = players.findIndex(({ id }) => id === you)
  return me < 0 ? players : [...players.slice(me + 1), ...players.slice(0, me)]
}
export const net = (player: Player, view: Pick<PokerView, 'format'>) => view.format === 'friendly' ? player.stack - player.buyIns * BUY_IN : player.stack
