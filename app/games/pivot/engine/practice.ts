import { CELLS } from './board'
import { RULES, newGame, type Card, type State } from './engine'
import { MARKETS, type MarketId } from './markets'

/** Cells the practice turn talks about. SPACE - ROBOTS - CATS is the chain shown for deals. */
export const PRACTICE = { space: 4, pizza: 0, robots: 5, cats: 6, crypto: 8 } as const

/**
 * The guided practice turn: a fixed board and a stacked deck on the real rules.
 * Red pushes a 3 and a VIRAL, ships, gets dared into a CRASH, and pivots the 6 users to ROBOTS.
 */
export function practiceGame(): State {
  const s = newGame(1, 0)
  const fixed = new Map<number, MarketId>(Object.entries(PRACTICE).map(([m, cell]) => [cell, m as MarketId]))
  const rest = MARKETS.filter((m) => !(m in PRACTICE))
  s.tiles = CELLS.map((_, i) => ({ market: fixed.get(i) ?? rest.shift()!, owner: null, users: 0, perk: null }))
  Object.assign(s.tiles[PRACTICE.space]!, { owner: 0, users: RULES.home[0] })
  Object.assign(s.tiles[PRACTICE.crypto]!, { owner: 1, users: RULES.home[1] })
  s.deals = [
    { a: 'space', b: 'cats', points: RULES.dealPoints[2]! },
    { a: 'drones', b: 'weddings', points: RULES.dealPoints[3]! },
    { a: 'coffee', b: 'sushi', points: RULES.dealPoints[3]! },
  ]
  for (const next of ['crash', 'viral', 3] as Card[]) {
    s.deck.splice(s.deck.indexOf(next), 1)
    s.deck.push(next)
  }
  return s
}
