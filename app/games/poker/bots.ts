import { rankOf, suitOf, type Card } from '../auldlangsea/cards'
import { bestCards, combos, NOTHING, value } from './hands'
import type { Street, Variant } from './variants'

export type Random = () => number
/** Ranks with the ace at the bottom */
const low = (card: Card) => (rankOf(card) + 1) % 13
export const fullDeck = (short?: boolean): Card[] => Array.from({ length: short ? 36 : 52 }, (_, i) => i + (short ? 16 : 0))

/** The cards to hold before a draw. `left` counts the draws that are still to come, this one included. */
export function keep({ rules }: Variant, cards: Card[], left: number): Card[] {
  const rule = rules[0]
  if (rule === 'badugi') {
    const best = bestCards('badugi', 'own', cards)
    if (rules.length === 2) {
      // Badeucy: low cards for both halves, first of all from different suits
      const fine = cards.filter(card => rankOf(card) < 7)
      const good = bestCards('badugi', 'own', fine.length ? fine : cards)
      const more = fine.filter(card => !good.includes(card) && good.every(other => rankOf(other) !== rankOf(card)))
      return left > 1 ? good : [...good, ...more].slice(0, 5)
    }
    const top = left > 2 ? 7 : left > 1 ? 8 : 10
    return best.length === 4 && low(best.reduce((a, b) => low(a) > low(b) ? a : b)) <= top + 1 ? best : best.filter(card => low(card) <= (left > 1 ? 7 : 9))
  }
  if (rule === 'high') {
    const made = value('high', 'own', cards)
    if (made >= 4 * 13 ** 5) return cards
    const same = cards.filter(card => cards.some(other => other !== card && rankOf(other) === rankOf(card)))
    if (same.length) return same
    for (const suit of [0, 1, 2, 3]) {
      const suited = cards.filter(card => suitOf(card) === suit)
      if (suited.length === 4) return suited
    }
    const line = combos(cards, 4).find((four) => {
      const ranks = four.map(rankOf).sort((a, b) => a - b)
      return ranks[3]! - ranks[0]! === 3 && ranks[3]! < 12
    })
    return line ?? [...cards].sort((a, b) => rankOf(b) - rankOf(a)).slice(0, rankOf([...cards].sort((a, b) => rankOf(b) - rankOf(a))[1]!) > 8 ? 2 : 1)
  }
  // The lowball games: different low ranks, and a finished hand that is good enough stays.
  const at = rule === 'deuce7' ? rankOf : low, top = (left > 2 ? 7 : left > 1 ? 8 : 9) - (rule === 'deuce7' ? 1 : 0)
  const different = [...new Map([...cards].sort((a, b) => at(a) - at(b)).map(card => [rankOf(card), card])).values()]
  const pat = different.length === 5 && at(different[4]!) <= top && (rule !== 'deuce7' || value('deuce7', 'own', different) > -(13 ** 5))
  if (pat) return different
  const held = different.filter(card => at(card) <= (rule === 'deuce7' ? 6 : 7))
  // Five low cards in a row are a straight: break it at the top.
  return held.length === 5 ? held.slice(0, 4) : held
}

/** The cards to throw away when everyone must. */
export function toss(game: Variant, cards: Card[], count: number, board: Card[], random: Random): Card[] {
  const ranked = combos(cards, cards.length - count).map(held => ({ held, worth: strength(game, held, board, random) })).sort((a, b) => b.worth - a.worth)
  return cards.filter(card => !ranked[0]!.held.includes(card))
}
function strength(game: Variant, held: Card[], board: Card[], random: Random) {
  return odds(game, [{ cards: held }, { cards: [] }], { board, streets: game.streets.slice(board.length ? 2 : 1).map(street => ({ ...street, toss: 0 })), dead: [], random, samples: 50, own: held.length })[0]!
}

export interface Known { cards: Card[] }
/**
 * Everyone's share of the pot on average, by playing the rest of the hand many times.
 * Cards that aren't known are dealt from what is left.
 */
export function odds(game: Variant, hands: Known[], { board, streets, dead, random, samples, own }: {
  board: Card[]
  /** Streets that are still to be dealt */
  streets: Street[]
  dead: Card[]
  random: Random
  samples: number
  /** Own cards per player right now */
  own: number
}) {
  const known = new Set([...board, ...dead, ...hands.flatMap(({ cards }) => cards)])
  const rest = fullDeck(game.short).filter(card => !known.has(card)), shares = hands.map(() => 0)
  const table = streets.reduce((sum, street) => sum + (street.board ?? 0), 0), more = streets.reduce((sum, { down = 0, up = 0 }) => sum + down + up, 0)
  const draws = streets.filter(({ draw }) => draw).length, tossed = streets.reduce((sum, street) => sum + (street.toss ?? 0), 0)
  for (let n = 0; n < samples; n++) {
    let dealt = 0
    const next = () => {
      // Shuffle only as far as needed. An empty deck starts again, which hardly ever happens.
      if (dealt >= rest.length) dealt = 0
      const j = dealt + Math.floor(random() * (rest.length - dealt)), card = rest[j]!
      rest[j] = rest[dealt]!
      rest[dealt++] = card
      return card
    }
    const open = [...board]
    for (let i = 0; i < table; i++) open.push(next())
    const full = hands.map(({ cards }) => {
      let mine = [...cards]
      while (mine.length < own + more) mine.push(next())
      for (let left = draws; left > 0; left--) {
        mine = [...keep(game, mine, left)]
        while (mine.length < own) mine.push(next())
      }
      // Whoever still has to throw cards away keeps the best ones, more or less.
      if (tossed && game.use === 'any') mine = bestOf(game, mine, own - tossed, open)
      return mine
    })
    const values = game.rules.map(rule => full.map(cards => value(rule, game.use, cards, open)))
    const halves = values.filter(all => all.some(one => one !== NOTHING))
    for (const all of halves) {
      const best = Math.max(...all), winners = all.filter(one => one === best).length
      all.forEach((one, i) => {
        if (one === best) shares[i]! += 1 / winners / halves.length
      })
    }
  }
  return shares.map(share => share / samples)
}
function bestOf(game: Variant, cards: Card[], size: number, board: Card[]) {
  let best = cards.slice(0, size), worth = NOTHING
  for (const held of combos(cards, size)) {
    const now = value(game.rules[0], game.use, held, board)
    if (now > worth) [best, worth] = [held, now]
  }
  return best
}

// ---- Betting

export interface Nature { tight: number; bold: number; bluff: number }
/** Everybody plays a little differently. */
export const nature = (random: Random): Nature => ({ tight: random(), bold: random(), bluff: random() * 0.16 })

export interface Spot {
  /** Share of the pot this hand wins on average against the others */
  share: number
  rivals: number
  pot: number
  call: number
  stack: number
  /** Raise to at least and at most; no raise when they are missing */
  min?: number
  max?: number
  bet: number
  /** Bets and raises on this street so far */
  heat: number
  big: number
  fixed: boolean
}
export type Move = { do: 'fold' | 'check' | 'call' } | { do: 'raise'; to: number }

/** What a computer player does with a hand of this strength. */
export function decide({ share, rivals, pot, call, stack, min, max, bet, heat, big, fixed }: Spot, { tight, bold, bluff }: Nature, random: Random): Move {
  // Someone who bets and raises has more than a random hand.
  const real = share ** (1 + Math.min(heat, 4) * 0.16), fair = 1 / (rivals + 1), edge = real / fair
  const price = call / (pot + call), mood = (random() - 0.5) * 0.16
  const raise = (fraction: number): Move => {
    if (min === undefined || max === undefined) return { do: call ? 'call' : 'check' }
    let to = fixed ? min : Math.round(bet + (pot + call) * fraction)
    to = Math.min(max, Math.max(min, to))
    // With most of the matches in, the rest may go too.
    if (!fixed && to > max * 0.65 && real > 0.6) to = max
    return { do: 'raise', to }
  }
  const size = 0.4 + random() * 0.35 + (edge > 1.6 ? 0.25 : 0)
  if (!call) {
    if (edge + mood > 1.34 - bold * 0.2 && random() > 0.22) return raise(size)
    return random() < bluff * (rivals < 3 ? 1.2 : 0.5) ? raise(size) : { do: 'check' }
  }
  const need = price * (1 + tight * 0.22) + (call > stack * 0.5 ? 0.05 + tight * 0.05 : 0)
  if (real + mood * 0.5 < need && !(call <= big / 2 && real > need * 0.75)) return random() < bluff * 0.35 && heat < 3 && call < stack * 0.25 ? raise(0.8) : { do: 'fold' }
  if (edge + mood > 1.55 + heat * 0.14 - bold * 0.2 && random() > 0.25) return raise(size + 0.15)
  return { do: 'call' }
}
