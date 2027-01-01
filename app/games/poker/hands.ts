import { rankOf, RANKS, suitOf, type Card } from '../auldlangsea/cards'

/** How a hand is judged. Every rule gives a number, and the higher number always wins. */
export type Rule =
  | 'high'
  /** Without twos to fives: a flush beats a full house, and A-6-7-8-9 is a straight */
  | 'short'
  /** Lowest wins, ace is low, straights and flushes don't count */
  | 'ace5'
  /** The same, but only an eight or lower takes part */
  | 'eight'
  /** Lowest wins, ace is high, straights and flushes do count */
  | 'deuce7'
  /** Four cards that all differ in rank and suit, as low as they go */
  | 'badugi'
/** Which cards make the hand: the best five of everything, exactly two of your own with three from the table, or just your own */
export type Use = 'any' | 'two' | 'own'

const BASE = 13 ** 5
/** Flush and full house swap places without the low cards. */
const ORDER = { high: [0, 1, 2, 3, 4, 5, 6, 7, 8], short: [0, 1, 2, 3, 4, 6, 5, 7, 8] }
export const NOTHING = -Infinity

const counts = new Uint8Array(13), suits = new Int32Array(4)
/** The top rank of the best straight in a set of ranks, or -1. */
function run(mask: number, wheel: number) {
  for (let top = 12; top >= 4; top--) if ((mask >> top - 4 & 31) === 31) return top
  // The ace also goes under the lowest card of the deck.
  return wheel >= 0 && mask >> 12 & 1 && (mask >> wheel & 15) === 15 ? wheel + 3 : -1
}
/** The best high hand in up to seven cards: 0 high card, 1 pair, 2 two pair, 3 three, 4 straight, 5 flush, 6 full house, 7 four, 8 straight flush. */
function high(cards: readonly Card[], order: number[], wheel: number) {
  counts.fill(0)
  suits.fill(0)
  let mask = 0, flush = -1
  for (const card of cards) {
    const rank = card >> 2
    counts[rank]!++
    mask |= 1 << rank
    suits[card & 3]! |= 1 << rank
  }
  for (let suit = 0; suit < 4; suit++) {
    let bits = 0
    for (let left = suits[suit]!; left; left &= left - 1) bits++
    if (bits > 4) flush = suit
  }
  const pack = (kind: number, lead: number[], from: number, take: number) => {
    let value = order[kind]!, digits = 0
    for (const rank of lead) {
      value = value * 13 + rank
      digits++
    }
    for (let rank = 12; rank >= 0 && take > 0; rank--) {
      if (!(from >> rank & 1)) continue
      value = value * 13 + rank
      digits++
      take--
    }
    return value * 13 ** (5 - digits)
  }
  if (flush >= 0) {
    const top = run(suits[flush]!, wheel)
    if (top >= 0) return pack(8, [top], 0, 0)
  }
  let four = -1, three = -1, two = -1, second = -1
  for (let rank = 12; rank >= 0; rank--) {
    const n = counts[rank]!
    if (n === 4 && four < 0) four = rank
    else if (n === 3 && three < 0) three = rank
    else if (n > 1) {
      if (two < 0) two = rank
      else if (second < 0) second = rank
    }
  }
  const but = (...ranks: number[]) => ranks.reduce((left, rank) => left & ~(1 << rank), mask)
  if (four >= 0) return pack(7, [four], but(four), 1)
  const full = three >= 0 && two >= 0, line = run(mask, wheel)
  if (full && order[6]! > order[5]!) return pack(6, [three, two], 0, 0)
  if (flush >= 0) return pack(5, [], suits[flush]!, 5)
  if (full) return pack(6, [three, two], 0, 0)
  if (line >= 0) return pack(4, [line], 0, 0)
  if (three >= 0) return pack(3, [three], but(three), 2)
  if (second >= 0) return pack(2, [two, second], but(two, second), 1)
  if (two >= 0) return pack(1, [two], but(two), 3)
  return pack(0, [], mask, 5)
}

/** Ace to five: the five lowest different ranks, or the smallest pairs when there are not enough of them. */
function ace5(cards: readonly Card[]): number {
  counts.fill(0)
  let different = 0
  for (const card of cards) if (!counts[((card >> 2) + 1) % 13]!++) different++
  const want = Math.min(5, cards.length)
  if (different >= want) {
    let value = 0, left = want
    const low: number[] = []
    for (let rank = 0; left; rank++) {
      if (!counts[rank]) continue
      low.push(rank)
      left--
    }
    for (let i = low.length - 1; i >= 0; i--) value = value * 13 + low[i]!
    return -value
  }
  if (cards.length > 5) return Math.max(...combos(cards, 5).map(ace5))
  // Pairs: the ace is the lowest, so one rank down all around and read it as a high hand.
  return -high(cards.map(card => (rankOf(card) + 1) % 13 * 4 + suitOf(card)), ORDER.high, -1)
}
/** Two to seven reads a high hand upside down, and the ace is never low. */
const deuce7 = (cards: readonly Card[]): number => cards.length > 5 ? Math.max(...combos(cards, 5).map(deuce7)) : -high(cards, ORDER.high, -1)

function badugi(cards: readonly Card[]) {
  let best = NOTHING
  for (let set = 1; set < 1 << cards.length; set++) {
    let suited = 0, ranked = 0, size = 0
    for (let i = 0; i < cards.length; i++) {
      if (!(set >> i & 1)) continue
      const rank = 1 << ((cards[i]! >> 2) + 1) % 13, suit = 1 << (cards[i]! & 3)
      if (suited & suit || ranked & rank) {
        size = 0
        break
      }
      suited |= suit
      ranked |= rank
      size++
    }
    if (!size) continue
    let value = 0
    for (let rank = 12; rank >= 0; rank--) if (ranked >> rank & 1) value = value * 13 + rank
    value = size * BASE - value
    if (value > best) best = value
  }
  return best
}

export function combos<T>(list: readonly T[], size: number): T[][] {
  if (!size) return [[]]
  return list.flatMap((item, i) => list.length - i < size ? [] : combos(list.slice(i + 1), size - 1).map(rest => [item, ...rest]))
}
const judge = (rule: Rule, cards: readonly Card[]) => {
  switch (rule) {
    case 'high': return high(cards, ORDER.high, 0)
    case 'short': return high(cards, ORDER.short, 4)
    case 'ace5': return ace5(cards)
    case 'deuce7': return deuce7(cards)
    case 'badugi': return badugi(cards)
    case 'eight': {
      const value = cards.length < 5 ? NOTHING : ace5(cards)
      return value >= EIGHT ? value : NOTHING
    }
  }
}
/** 8-7-6-5-4, the worst low that still takes part; the ace counts as 0 here. */
const EIGHT = -[7, 6, 5, 4, 3].reduce((sum, rank) => sum * 13 + rank, 0)

/** Every hand that the rules let you make. */
function hands(use: Use, own: readonly Card[], board: readonly Card[]): Card[][] {
  if (use !== 'two') return [[...own, ...board]]
  const table = combos(board, Math.min(3, board.length))
  return combos(own, 2).flatMap(pair => table.map(three => [...pair, ...three]))
}
/** How good a hand is. Only compare values of the same rule. */
export function value(rule: Rule, use: Use, own: readonly Card[], board: readonly Card[] = []) {
  if (use !== 'two') return judge(rule, board.length ? [...own, ...board] : own)
  let best = NOTHING
  for (const cards of hands(use, own, board)) best = Math.max(best, judge(rule, cards))
  return best
}
/** The cards that make the hand, to lift them from the rest */
export function bestCards(rule: Rule, use: Use, own: readonly Card[], board: readonly Card[] = []): Card[] {
  const goal = value(rule, use, own, board)
  if (goal === NOTHING) return []
  for (const all of hands(use, own, board)) {
    for (const size of rule === 'badugi' ? [1, 2, 3, 4] : [Math.min(5, all.length)]) {
      const found = combos(all, size).find(cards => judge(rule, cards) === goal)
      if (found) return found
    }
  }
  return []
}

/** The cards that count without the ones that only fill up the hand: the pair, the two pairs, or a whole straight */
export function core(rule: Rule, use: Use, own: readonly Card[], board: readonly Card[] = []): Card[] {
  const cards = bestCards(rule, use, own, board)
  if (rule === 'badugi') return cards
  if (rule !== 'high' && rule !== 'short') return cards.length === 5 ? cards : []
  const same = cards.filter(card => cards.some(other => other !== card && rankOf(other) === rankOf(card)))
  return same.length || value(rule, use, own, board) >= BASE ? same.length ? same : cards : []
}

// ---- Names

const NAMES = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king', 'ace']
const many = (rank: number) => NAMES[rank] + (rank === 4 ? 'es' : 's')
const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1)
const digits = (value: number) => [4, 3, 2, 1, 0].map(at => Math.floor(value / 13 ** at) % 13)

function highName(value: number, order: number[], cards: number) {
  const kind = order.indexOf(Math.floor(value / BASE)), [top, next] = digits(value) as [number, number]
  switch (kind) {
    case 8: return top === 12 ? 'Royal flush' : `Straight flush, ${NAMES[top]} high`
    case 7: return `Four ${many(top)}`
    case 6: return `Full house, ${many(top)} over ${many(next)}`
    case 5: return `Flush, ${NAMES[top]} high`
    case 4: return `Straight, ${NAMES[top]} high`
    case 3: return `Three ${many(top)}`
    case 2: return `Two pair, ${many(top)} and ${many(next)}`
    case 1: return `Pair of ${many(top)}`
    default: return cards === 2 ? `${capital(NAMES[top]!)} and ${NAMES[next]}` : `${capital(NAMES[top]!)} high`
  }
}
/** What to call a hand, such as "Two pair, kings and fives" or "8-6-4-2-A" */
export function handName(rule: Rule, use: Use, own: readonly Card[], board: readonly Card[] = []) {
  const goal = value(rule, use, own, board), cards = bestCards(rule, use, own, board)
  if (!cards.length) return 'No low'
  if (rule === 'high' || rule === 'short') return highName(goal, ORDER[rule], cards.length)
  const low = rule !== 'deuce7', at = (card: Card) => low ? (rankOf(card) + 1) % 13 : rankOf(card)
  const line = [...cards].sort((a, b) => at(b) - at(a)).map(card => RANKS[rankOf(card)]).join('-')
  if (rule === 'badugi') return cards.length === 4 ? `Badugi, ${line}` : `${['One card', 'Two cards', 'Three cards'][cards.length - 1]}, ${line}`
  // A low hand with a pair, or a straight or flush where they count
  if (Math.floor(-goal / BASE)) return highName(-goal, ORDER.high, cards.length).replace(/\w+/g, name => low ? lowered(name) : name)
  return cards.length < 5 ? line : `${line} low`
}
/** Names of ace-to-five pairs were read one rank too high. */
function lowered(name: string) {
  const i = NAMES.findIndex((_, rank) => many(rank) === name)
  return i < 0 ? name : many((i + 12) % 13)
}
