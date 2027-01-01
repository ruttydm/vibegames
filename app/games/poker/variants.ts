import type { Rule, Use } from './hands'

export type Bet = 'no' | 'pot' | 'fixed'
/** One betting round and what happens before it, in this order: own cards, throwing away, table cards, drawing. */
export interface Street {
  name: string
  /** Own cards: face down and face up */
  down?: number
  up?: number
  /** Everyone throws this many cards away at the same time. */
  toss?: number
  /** Cards on the table */
  board?: number
  /** In turn, everyone may change their cards. */
  draw?: boolean
  /** The double bet of a fixed-limit game */
  big?: boolean
}
export type Family = 'holdem' | 'omaha' | 'stud' | 'draw'
export interface Variant {
  name: string
  family: Family
  bet: Bet
  /** One rule, or two that share the pot */
  rules: [Rule] | [Rule, Rule]
  use: Use
  streets: Street[]
  /** Six to ace only */
  short?: boolean
  /** In one line, for the label */
  line: string
  /** How it goes, in a few steps */
  how: string[]
}

const FLOP: Street = { name: 'Flop', board: 3 }, TURN: Street = { name: 'Turn', board: 1, big: true }, RIVER: Street = { name: 'River', board: 1, big: true }
const SEVEN: Street[] = [{ name: 'Third street', down: 2, up: 1 }, { name: 'Fourth street', up: 1 }, { name: 'Fifth street', up: 1, big: true }, { name: 'Sixth street', up: 1, big: true }, { name: 'River', down: 1, big: true }]
const triple = (cards: number): Street[] => [{ name: 'Before the draw', down: cards }, { name: 'First draw', draw: true }, { name: 'Second draw', draw: true, big: true }, { name: 'Last draw', draw: true, big: true }]
const holdem = (cards: number, toss?: 'first' | 'flop'): Street[] => [
  { name: 'Pre-flop', down: cards, ...(toss === 'first' && { toss: cards - 2 }) }, FLOP, toss === 'flop' ? { ...TURN, toss: cards - 2 } : TURN, RIVER
]
const BOARD = 'Five cards come on the table: three, then one, then one more. There is a round of betting before each, and one at the end.'
const OMAHA = 'Use exactly two of your own cards and three from the table. Not one, not three.'
const LOW = 'The low hand needs five different cards of eight or lower. The ace counts as one. Without a low hand, the high hand takes everything.'
const STUD = 'There are no shared cards. You see part of everyone’s hand, and the best hand on show speaks first.'

export const VARIANTS = {
  holdem: {
    name: 'Texas hold’em', family: 'holdem', bet: 'no', rules: ['high'], use: 'any', streets: holdem(2),
    line: 'Two cards each, five on the table. The one everybody knows.',
    how: ['You get two cards of your own.', BOARD, 'The best five of those seven cards win.']
  },
  limit: {
    name: 'Limit hold’em', family: 'holdem', bet: 'fixed', rules: ['high'], use: 'any', streets: holdem(2),
    line: 'Hold’em with bets of a fixed size. Calmer, and nobody gets pushed around.',
    how: ['You get two cards of your own.', BOARD, 'Every bet and raise has a set size, and it doubles from the turn.']
  },
  short: {
    name: 'Short deck', family: 'holdem', bet: 'no', rules: ['short'], use: 'any', streets: holdem(2), short: true,
    line: 'Hold’em without the twos to fives. Big hands come often.',
    how: ['The twos, threes, fours and fives are out of the deck.', BOARD, 'A flush beats a full house, because it is rarer. The ace also counts as five: A-6-7-8-9 is a straight.']
  },
  pineapple: {
    name: 'Pineapple', family: 'holdem', bet: 'no', rules: ['high'], use: 'any', streets: holdem(3, 'first'),
    line: 'Hold’em with three cards. Throw one away before you bet.',
    how: ['You get three cards and throw one away at once.', BOARD, 'The best five cards win.']
  },
  crazy: {
    name: 'Crazy pineapple', family: 'holdem', bet: 'no', rules: ['high'], use: 'any', streets: holdem(3, 'flop'),
    line: 'Three cards, and you keep them all until you have seen the flop.',
    how: ['You get three cards of your own.', 'After the betting on the flop you throw one away.', BOARD, 'The best five cards win.']
  },
  irish: {
    name: 'Irish', family: 'holdem', bet: 'pot', rules: ['high'], use: 'any', streets: holdem(4, 'flop'),
    line: 'Starts like Omaha, ends like hold’em.',
    how: ['You get four cards of your own.', 'After the betting on the flop you throw two away.', BOARD, 'The best five cards win.']
  },
  omaha: {
    name: 'Omaha', family: 'omaha', bet: 'pot', rules: ['high'], use: 'two', streets: holdem(4),
    line: 'Four cards each, and you must play exactly two of them.',
    how: ['You get four cards of your own.', BOARD, OMAHA]
  },
  omaha8: {
    name: 'Omaha hi-lo', family: 'omaha', bet: 'pot', rules: ['high', 'eight'], use: 'two', streets: holdem(4),
    line: 'The best hand and the lowest hand share the pot.',
    how: ['You get four cards of your own.', OMAHA + ' You may pick a different two for high and for low.', LOW]
  },
  omaha5: {
    name: 'Five-card Omaha', family: 'omaha', bet: 'pot', rules: ['high'], use: 'two', streets: holdem(5),
    line: 'Omaha with one more card, so everyone has something.',
    how: ['You get five cards of your own.', BOARD, OMAHA]
  },
  bigo: {
    name: 'Big O', family: 'omaha', bet: 'pot', rules: ['high', 'eight'], use: 'two', streets: holdem(5),
    line: 'Five-card Omaha where high and low share the pot.',
    how: ['You get five cards of your own.', OMAHA + ' You may pick a different two for high and for low.', LOW]
  },
  courchevel: {
    name: 'Courchevel', family: 'omaha', bet: 'pot', rules: ['high'], use: 'two',
    streets: [{ name: 'Pre-flop', down: 5, board: 1 }, { name: 'Flop', board: 2 }, TURN, RIVER],
    line: 'Five-card Omaha with the first table card already open.',
    how: ['You get five cards, and the first card on the table is open before anyone bets.', 'Then two cards, one, and one more.', OMAHA]
  },
  stud: {
    name: 'Seven-card stud', family: 'stud', bet: 'fixed', rules: ['high'], use: 'any', streets: SEVEN,
    line: 'The old classic: four of your seven cards are open for all to see.',
    how: ['You get two cards face down and one open. The lowest open card has to start.', 'Then three more open cards and a last one face down, with betting after each.', STUD, 'The best five of your seven cards win.']
  },
  stud8: {
    name: 'Stud hi-lo', family: 'stud', bet: 'fixed', rules: ['high', 'eight'], use: 'any', streets: SEVEN,
    line: 'Seven-card stud where high and low share the pot.',
    how: ['You get seven cards, four of them open. The lowest open card has to start.', STUD, LOW]
  },
  razz: {
    name: 'Razz', family: 'stud', bet: 'fixed', rules: ['ace5'], use: 'any', streets: SEVEN,
    line: 'Seven-card stud upside down: the worst hand wins.',
    how: ['You get seven cards, four of them open. The highest open card has to start.', 'The lowest five cards win, and pairs hurt. Straights and flushes don’t matter, and the ace is low.', 'A-2-3-4-5 is the best hand there is.']
  },
  stud5: {
    name: 'Five-card stud', family: 'stud', bet: 'fixed', rules: ['high'], use: 'any',
    streets: [{ name: 'Second street', down: 1, up: 1 }, { name: 'Third street', up: 1 }, { name: 'Fourth street', up: 1, big: true }, { name: 'River', up: 1, big: true }],
    line: 'One secret card, four open ones. The game from the western films.',
    how: ['You get one card face down and one open. The lowest open card has to start.', 'Then three more open cards, with betting after each.', STUD]
  },
  draw: {
    name: 'Five-card draw', family: 'draw', bet: 'no', rules: ['high'], use: 'own',
    streets: [{ name: 'Before the draw', down: 5 }, { name: 'The draw', draw: true, big: true }],
    line: 'Five cards, change what you don’t like. Kitchen-table poker.',
    how: ['You get five cards that nobody else sees.', 'After a round of betting you may change as many as you like.', 'Then you bet once more, and the best hand wins.']
  },
  single: {
    name: '2-7 single draw', family: 'draw', bet: 'no', rules: ['deuce7'], use: 'own',
    streets: [{ name: 'Before the draw', down: 5 }, { name: 'The draw', draw: true, big: true }],
    line: 'Five-card draw where the worst hand wins.',
    how: ['You get five cards and may change them once.', 'The lowest hand wins. The ace is high, and straights and flushes count against you.', '7-5-4-3-2 is the best hand there is.']
  },
  deuce: {
    name: '2-7 triple draw', family: 'draw', bet: 'fixed', rules: ['deuce7'], use: 'own', streets: triple(5),
    line: 'Three chances to build the worst hand at the table.',
    how: ['You get five cards and may change them three times, with betting in between.', 'The lowest hand wins. The ace is high, and straights and flushes count against you.', '7-5-4-3-2 is the best hand there is.']
  },
  ace: {
    name: 'A-5 triple draw', family: 'draw', bet: 'fixed', rules: ['ace5'], use: 'own', streets: triple(5),
    line: 'Three draws to the lowest hand, and the ace is your friend.',
    how: ['You get five cards and may change them three times, with betting in between.', 'The lowest hand wins. The ace is low, and straights and flushes don’t matter.', 'A-2-3-4-5 is the best hand there is.']
  },
  badugi: {
    name: 'Badugi', family: 'draw', bet: 'fixed', rules: ['badugi'], use: 'own', streets: triple(4),
    line: 'Four low cards, all of a different suit. From Korea.',
    how: ['You get four cards and may change them three times, with betting in between.', 'You want four low cards without a pair and without two of the same suit. Cards that clash don’t count.', 'A hand of four beats a hand of three, whatever the cards. Then the lowest wins.']
  },
  badeucy: {
    name: 'Badeucy', family: 'draw', bet: 'fixed', rules: ['badugi', 'deuce7'], use: 'own', streets: triple(5),
    line: 'Badugi and 2-7 in one hand. Each takes half the pot.',
    how: ['You get five cards and may change them three times, with betting in between.', 'Half the pot goes to the best badugi: four low cards of four different suits.', 'The other half goes to the lowest 2-7 hand, where straights, flushes and aces are bad.']
  }
} satisfies Record<string, Variant>
export type VariantId = keyof typeof VARIANTS
export const variant = (id: VariantId): Variant => VARIANTS[id]
export const ALL = Object.keys(VARIANTS) as VariantId[]
export const FAMILIES: Record<Family, string> = { holdem: 'Hold’em', omaha: 'Omaha', stud: 'Stud', draw: 'Draw' }

/** Several games in one evening */
export const MIXES = {
  choice: { name: 'Dealer’s choice', line: 'Whoever deals picks the game. A new one every hand.', games: ALL },
  surprise: { name: 'Lucky dip', line: 'A new game after every round of the table, and nobody knows which.', games: ALL },
  horse: { name: 'H.O.R.S.E.', line: 'Hold’em, Omaha hi-lo, Razz, Stud and Stud hi-lo. Each for one round of the table.', games: ['limit', 'omaha8', 'razz', 'stud', 'stud8'] },
  eight: { name: 'Eight-game mix', line: 'The test for all-round players. Eight games, each for one round of the table.', games: ['deuce', 'limit', 'omaha8', 'razz', 'stud', 'stud8', 'holdem', 'omaha'] }
} satisfies Record<string, { name: string; line: string; games: VariantId[] }>
export type MixId = keyof typeof MIXES
export type GameId = VariantId | MixId
export const isMix = (id: GameId): id is MixId => id in MIXES
export const gameName = (id: GameId) => isMix(id) ? MIXES[id].name : VARIANTS[id].name
export const BETS: Record<Bet, string> = { no: 'No limit', pot: 'Pot limit', fixed: 'Fixed limit' }
