/** A card is a number: rank * 4 + suit. Rank 0 is a two, 12 an ace. */
export type Card = number
export const rankOf = (card: Card) => card >> 2
export const suitOf = (card: Card) => card & 3
export const SUITS = ['♠', '♥', '♦', '♣']
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']
const NAMES = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king', 'ace']
const SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs']
export const cardName = (card: Card) => `${NAMES[rankOf(card)]} of ${SUIT_NAMES[suitOf(card)]}`
const many = (rank: number) => NAMES[rank] + (rank === 4 ? 'es' : 's')

export const STRAIGHT = 4
export interface Hand {
  /** Higher wins; equal is a tie */
  score: number
  /** 0 high card, 1 pair, 2 two pair, 3 three, 4 straight, 5 flush, 6 full house, 7 four, 8 straight flush */
  kind: number
  /** The cards that make the hand, best first */
  best: Card[]
}

function straight(cards: Card[]) {
  const at: (Card | undefined)[] = []
  for (const card of cards) at[rankOf(card)] = card
  for (let top = 12; top >= 3; top--) {
    const run = [0, 1, 2, 3, 4].map(down => at[top - down < 0 ? 12 : top - down])
    if (run.every(card => card !== undefined)) return run as Card[]
  }
}

/** The best five cards out of any number. */
export function bestHand(cards: Card[]): Hand {
  const sorted = [...cards].sort((a, b) => b - a)
  const groups: Card[][] = []
  for (const card of sorted) {
    const last = groups.at(-1)
    if (last && rankOf(last[0]!) === rankOf(card)) last.push(card)
    else groups.push([card])
  }
  // Stable: equal sizes stay in rank order
  const bySize = [...groups].sort((a, b) => b.length - a.length)
  const flush = [0, 1, 2, 3].map(suit => sorted.filter(card => suitOf(card) === suit)).find(suited => suited.length > 4)
  const fill = (base: Card[]) => [...base, ...sorted.filter(card => !base.includes(card))].slice(0, 5)
  const [first, second] = bySize as [Card[], Card[] | undefined]

  let kind: number, best: Card[]
  const run = flush && straight(flush)
  if (run) [kind, best] = [8, run]
  else if (first.length === 4) [kind, best] = [7, fill(first)]
  else if (first.length === 3 && second && second.length > 1) [kind, best] = [6, [...first, ...second.slice(0, 2)]]
  else if (flush) [kind, best] = [5, flush.slice(0, 5)]
  else {
    const line = straight(sorted)
    if (line) [kind, best] = [4, line]
    else if (first.length === 3) [kind, best] = [3, fill(first)]
    else if (first.length === 2 && second?.length === 2) [kind, best] = [2, fill([...first, ...second])]
    else if (first.length === 2) [kind, best] = [1, fill(first)]
    else [kind, best] = [0, sorted.slice(0, 5)]
  }
  const score = [0, 1, 2, 3, 4].reduce((sum, i) => sum * 13 + (best[i] === undefined ? 0 : rankOf(best[i]!)), kind)
  return { score, kind, best }
}

export function handName({ kind, best }: Hand) {
  const top = rankOf(best[0]!)
  switch (kind) {
    case 8: return top === 12 ? 'Royal flush' : `Straight flush, ${NAMES[top]} high`
    case 7: return `Four ${many(top)}`
    case 6: return `Full house, ${many(top)} over ${many(rankOf(best[3]!))}`
    case 5: return `Flush, ${NAMES[top]} high`
    case 4: return `Straight, ${NAMES[top]} high`
    case 3: return `Three ${many(top)}`
    case 2: return `Two pair, ${many(top)} and ${many(rankOf(best[2]!))}`
    case 1: return `Pair of ${many(top)}`
    default: return `${NAMES[top]![0]!.toUpperCase()}${NAMES[top]!.slice(1)} high`
  }
}

export function shuffled<T>(items: T[], random: () => number) {
  const list = [...items]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[list[i], list[j]] = [list[j]!, list[i]!]
  }
  return list
}
export const newDeck = (random: () => number) => shuffled(Array.from({ length: 52 }, (_, i) => i), random)
