import { expect, test } from 'bun:test'
import { RANKS, type Card } from '../app/games/auldlangsea/cards'
import { BUY_IN, HANDS_PER_LEVEL, LEVELS, Poker, SEATS, standings } from '../app/games/poker/engine'
import { bestCards, handName, NOTHING, value, type Rule, type Use } from '../app/games/poker/hands'
import { ALL, MIXES, variant, type GameId } from '../app/games/poker/variants'

function seeded(seed: number) {
  return () => {
    seed = seed + 0x6d2b79f5 | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 2 ** 32
  }
}
/** 'As 10h' as cards */
const cards = (text: string): Card[] => text.split(' ').filter(Boolean).map(word => RANKS.indexOf(word.slice(0, -1)) * 4 + 'shdc'.indexOf(word.at(-1)!))
const beats = (rule: Rule, better: string, worse: string, use: Use = 'any', board = '') => {
  expect(value(rule, use, cards(better), cards(board))).toBeGreaterThan(value(rule, use, cards(worse), cards(board)))
}

/** A table of people, with a way to look behind the screen */
interface Inside {
  secrets: Map<number, { cards: { card: Card; up: boolean }[] }>
  deck: Card[]
}
const inside = (poker: Poker) => poker as unknown as Inside
function table(people: number, game: GameId = 'holdem', seed = 1) {
  const poker = new Poker('CARD-TEST', false, false, seeded(seed))
  for (let i = 0; i < people; i++) poker.add(`P${i}`)
  poker.view.game = game
  return poker
}
/** Let the clock run until somebody has to do something, or the hand is over. */
function run(poker: Poker, stop = ['bet', 'draw', 'toss', 'show', 'final', 'choose']) {
  for (let i = 0; i < 50; i++) {
    if (stop.includes(poker.view.phase)) return poker
    poker.advance(0)
  }
  throw new Error('stuck in ' + poker.view.phase)
}
function begin(people: number, game: GameId = 'holdem', stacks: number[] = [], seed = 1) {
  const poker = table(people, game, seed)
  stacks.forEach((stack, i) => poker.view.players[i]!.stack = stack)
  poker.start(0)
  return run(poker)
}
const act = (poker: Poker, move: string, to?: number) => {
  expect(poker.command(poker.view.turn!, false, { move, to }, 0)).toBe(true)
  return run(poker)
}
/** Everyone checks or calls to the end. */
function checkDown(poker: Poker) {
  while (poker.view.phase === 'bet') act(poker, poker.choice(poker.player(poker.view.turn)!).call ? 'call' : 'check')
  return poker
}
const hold = (poker: Poker, hands: Record<number, string>, board = '') => {
  for (const [id, hand] of Object.entries(hands)) inside(poker).secrets.get(+id)!.cards = cards(hand).map(card => ({ card, up: false }))
  if (board) inside(poker).deck.push(...cards(board).reverse())
}
const all = (poker: Poker) => poker.view.total + poker.view.players.reduce((sum, { stack }) => sum + stack, 0)

test('high hands are in the right order, and short deck turns two of them around', () => {
  const order = ['As Ks Qs Js 10s', '9h 9d 9c 9s 2d', '3s 3h 3d 2c 2d', 'Ah Jh 8h 4h 2h', '5s 4h 3d 2c As', 'Ks Kh Kd 4c 2d', 'As Ah 3d 3c 4s', '2s 2h Ad Kc Qs', 'As Kh Qd Jc 9s']
  for (let i = 1; i < order.length; i++) beats('high', order[i - 1]!, order[i]!)
  beats('short', 'Ah Jh 8h 7h 6h', 'As Ah Ad Kc Ks')
  beats('short', '9s 8h 7d 6c As', 'As Ah Ad Kc Qs')
  // That is no straight with the whole deck.
  beats('high', '2s 2h 3d 4c 5s', '9s 8h 7d 6c As')
  expect(handName('high', 'any', cards('10s 10h 10d 4c 4s'))).toBe('Full house, tens over fours')
})

test('low hands: ace to five, deuce to seven and eight or better', () => {
  beats('ace5', '5s 4s 3s 2s As', '6s 4h 3d 2c Ah')
  beats('ace5', 'Ks Qh Jd 10c 9s', '2s 2h 3d 4c 5s')
  beats('deuce7', '7s 5h 4d 3c 2s', '7s 6h 4d 3c 2s')
  beats('deuce7', 'Ks Qh Jd 10c 8s', '6s 5h 4d 3c 2s')
  beats('deuce7', 'Ks Qh Jd 10c 8s', '9s 7s 4s 3s 2s')
  beats('deuce7', 'Ks Qh Jd 10c 8s', 'As 4h 3d 2c 5s')
  expect(value('eight', 'any', cards('9s 4h 3d 2c As'))).toBe(NOTHING)
  expect(value('eight', 'any', cards('8s 4h 3d 2c As'))).toBeGreaterThan(NOTHING)
})

test('badugi counts suits before ranks', () => {
  beats('badugi', 'Ks Qh Jd 10c', '3s 2h Ad 4d')
  beats('badugi', '4s 3h 2d Ac', '5s 3h 2d Ac')
  beats('badugi', '3s 2h Ad Kd', '4s 2h Ad Kd')
  expect(bestCards('badugi', 'own', cards('As 4h 9h Ks')).sort()).toEqual(cards('As 4h').sort())
})

test('Omaha plays exactly two cards of your own', () => {
  const board = 'As Ks Qs Js 2d'
  expect(handName('high', 'two', cards('10s 9h 9d 8c'), cards(board))).not.toContain('flush')
  expect(handName('high', 'any', cards('10s 9h'), cards(board))).toBe('Royal flush')
  // Four aces in the hand are only a pair.
  expect(handName('high', 'two', cards('As Ah Ad Ac'), cards('Ks 9h 7d 5c 3s'))).toBe('Pair of aces')
  expect(value('eight', 'two', cards('As 2h Kd Kc'), cards('3s 4h 9d 9c Ks'))).toBe(NOTHING)
})

test('every game and mix plays to the end, and no match gets lost', () => {
  for (const game of [...ALL, ...Object.keys(MIXES) as GameId[]]) {
    const poker = new Poker('CARD-TEST', false, false, seeded(7)), random = seeded(99), { view } = poker
    for (let i = 0; i < 5; i++) poker.add(`P${i}`)
    view.game = game
    poker.start(0)
    for (let step = 0; view.hand < 24 && view.phase !== 'final'; step++) {
      expect(all(poker)).toBe(5 * BUY_IN)
      expect(step).toBeLessThan(4000)
      const player = poker.player(view.turn)
      // The view never holds a card that is still a secret.
      if (view.phase !== 'show' && !view.chances) {
        for (const { id, cards } of view.players) {
          const secret = inside(poker).secrets.get(id)!.cards
          expect(cards.every((card, i) => card === null || secret[i]!.up && secret[i]!.card === card)).toBe(true)
        }
      }
      if (view.phase === 'bet') {
        const { call, min, max } = poker.choice(player!), r = random()
        const move = min !== undefined && r > 0.7 ? { move: 'raise', to: r > 0.95 ? max : min } : call ? { move: r < 0.15 ? 'fold' : 'call' } : { move: 'check' }
        expect(poker.command(player!.id, false, move, 0)).toBe(true)
      } else if (view.phase === 'draw') {
        const mine = poker.mine(player!.id)!.cards
        expect(poker.command(player!.id, false, { draw: mine.filter(() => random() < 0.4).map(({ card }) => card) }, 0)).toBe(true)
        expect(poker.mine(player!.id)!.cards.length).toBe(mine.length)
      } else if (view.phase === 'choose') {
        expect(poker.command(player!.id, false, { choose: ALL[Math.floor(random() * ALL.length)] }, 0)).toBe(true)
      } else poker.advance(0)
      const dealt = view.players.flatMap(({ id, state }) => state === 'folded' ? [] : inside(poker).secrets.get(id)!.cards.map(({ card }) => card)).concat(view.board)
      expect(new Set(dealt).size).toBe(dealt.length)
    }
  }
}, 30000)

test('with two players the dealer has the small blind and speaks first', () => {
  const poker = begin(2), { view } = poker, dealer = view.players[view.button]!, other = view.players[1 - view.button]!
  expect([dealer.bet, other.bet]).toEqual([1, 2])
  expect(view.turn).toBe(dealer.id)
  // The big blind may still raise after a call.
  act(poker, 'call')
  expect(view.turn).toBe(other.id)
  expect(poker.choice(other)).toEqual({ call: 0, min: 4, max: 100 })
  act(poker, 'check')
  expect(view.board.length).toBe(3)
  // After the flop the other one starts.
  expect(view.turn).toBe(other.id)
})

test('a raise is at least as big as the last one, and a short all-in does not open the betting again', () => {
  const poker = begin(4, 'holdem', [100, 100, 100, 100]), { view } = poker
  const [first, short] = [0, 1].map(step => view.players[(view.button + 3 + step) % 4]!)
  act(poker, 'raise', 10)
  expect(poker.choice(short!).min).toBe(18)
  short!.stack = 15
  act(poker, 'raise', 18)
  expect(short!.state).toBe('allin')
  expect(view.call).toBe(15)
  act(poker, 'call')
  act(poker, 'call')
  expect(view.turn).toBe(first!.id)
  expect(poker.choice(first!)).toEqual({ call: 5 })
  expect(poker.command(first!.id, false, { move: 'raise', to: 60 }, 0)).toBe(false)
})

test('pot limit: call first, then raise by what is in the pot', () => {
  const poker = begin(3, 'omaha'), player = poker.player(poker.view.turn)!
  expect(poker.choice(player)).toEqual({ call: 2, min: 4, max: 7 })
  act(poker, 'raise', 99)
  expect(player.bet).toBe(7)
})

test('fixed limit: set sizes, twice as big from the turn, and four bets at most', () => {
  const poker = begin(3, 'limit'), { view } = poker
  for (const to of [4, 6, 8]) {
    expect(poker.choice(poker.player(view.turn)!)).toMatchObject({ min: to, max: to })
    act(poker, 'raise', to)
  }
  expect(poker.choice(poker.player(view.turn)!).min).toBeUndefined()
  act(poker, 'call')
  act(poker, 'call')
  while (view.board.length < 4) act(poker, 'check')
  expect(poker.choice(poker.player(view.turn)!).min).toBe(4)
})

test('stud: the lowest open card brings it in, and in razz the highest', () => {
  for (let seed = 1; seed < 30; seed++) {
    for (const game of ['stud', 'razz'] as const) {
      const { view } = begin(6, game, [], seed), starter = view.players.find(({ last }) => last === 'Brings it in')!
      const rank = (card: Card) => game === 'razz' ? -((card >> 2) + 1) % 13 : card >> 2
      const open = (player: typeof starter) => rank(player.cards.find(card => card !== null)!)
      expect(starter.bet).toBe(1)
      expect(Math.min(...view.players.map(open))).toBe(open(starter))
    }
  }
})

test('a full table of stud shares one last card', () => {
  const poker = checkDown(begin(SEATS, 'stud'))
  expect(poker.view.phase).toBe('show')
  expect(poker.view.board.length).toBe(1)
  expect(poker.view.players.every(({ cards }) => cards.length === 6)).toBe(true)
})

test('side pots go to the best hand that paid for them', () => {
  const poker = begin(3, 'holdem', [20, 50, 100]), { view } = poker
  hold(poker, { 0: 'As Ah', 1: 'Ks Kh', 2: 'Qs Qh' }, '2d 7c 9s 4d Jc')
  while (view.phase === 'bet') {
    const { max } = poker.choice(poker.player(view.turn)!)
    act(poker, max === undefined ? 'call' : 'raise', max)
  }
  expect(view.phase).toBe('show')
  expect(view.players.map(({ stack }) => stack)).toEqual([60, 60, 50])
  expect(view.wins!.map(({ size, who }) => [size, who])).toEqual([[60, [0]], [60, [1]]])
})

test('high and low share the pot, and the odd match goes to high', () => {
  const poker = begin(2, 'omaha8'), { view } = poker
  hold(poker, { 0: 'Ks Kh Qd Qc', 1: 'As 2h 10d 9c' }, 'Kd 3s 4h 8c Jd')
  checkDown(poker)
  expect(view.wins!.map(({ half, who }) => [half, who])).toEqual([['high', [0]], ['low', [1]]])
  expect(view.players.map(({ stack }) => stack)).toEqual([100, 100])
  expect(view.hands![1]).toContain('8-4-3-2-A')
  expect(view.hands![0]).not.toContain('No low')
})

test('equal hands share, and a bet nobody matched goes back', () => {
  const poker = begin(2, 'holdem', [100, 40]), { view } = poker
  hold(poker, { 0: 'As Kh', 1: 'Ah Ks' }, '2d 7c 9s 4d Jc')
  while (view.phase === 'bet') {
    const { max } = poker.choice(poker.player(view.turn)!)
    act(poker, max === undefined ? 'call' : 'raise', max)
  }
  expect(view.wins).toHaveLength(1)
  expect(view.wins![0]!.size).toBe(80)
  expect(view.players.map(({ stack }) => stack)).toEqual([100, 40])
})

test('nobody has to call a blind that is all in for less', () => {
  const poker = table(2), { view } = poker
  view.players[0]!.stack = 1
  view.players[1]!.stack = 199
  for (let seed = 0; view.phase === 'lobby' || view.players[view.button]!.id === 0; seed++) {
    view.phase = 'lobby'
    Object.assign(poker, { random: seeded(seed) })
    view.players.forEach((player, i) => player.stack = i ? 199 : 1)
    poker.start(0)
  }
  run(poker)
  expect(view.phase).toBe('show')
  expect(view.players.map(({ stack }) => stack).sort((a, b) => a - b)).toEqual(view.wins![0]!.who.length === 2 ? [1, 199] : view.wins![0]!.who[0] ? [0, 200] : [2, 198])
})

test('you can only change or throw away your own cards', () => {
  const poker = begin(3, 'draw'), { view } = poker
  while (view.phase === 'bet') act(poker, poker.choice(poker.player(view.turn)!).call ? 'call' : 'check')
  expect(view.phase).toBe('draw')
  const id = view.turn!, mine = poker.mine(id)!.cards.map(({ card }) => card), strange = Array.from({ length: 52 }, (_, card) => card).find(card => !mine.includes(card))
  expect(poker.command(id, false, { draw: [strange] }, 0)).toBe(false)
  expect(poker.command(id, false, { draw: [mine[0], mine[0]] }, 0)).toBe(true)
  const now = poker.mine(id)!.cards.map(({ card }) => card)
  expect(now.slice(0, 4)).toEqual(mine.slice(1))
  expect(now).not.toContain(mine[0]!)
  expect(poker.player(id)!.last).toBe('Drew 1')

  const pine = begin(3, 'pineapple'), three = pine.mine(0)!.cards.map(({ card }) => card)
  expect(pine.view.phase).toBe('toss')
  expect(pine.command(0, false, { toss: three.slice(0, 2) }, 0)).toBe(false)
  expect(pine.command(0, false, { toss: [three[1]] }, 0)).toBe(true)
  expect(pine.mine(0)!.cards.map(({ card }) => card)).toEqual([three[0]!, three[2]!])
  expect(pine.view.phase).toBe('toss')
})

test('knockout: an empty box is out, the blinds go up and the door closes', () => {
  const poker = begin(3, 'holdem', [100, 60, 140]), { view } = poker
  hold(poker, { 0: 'As Ah', 1: 'Ks Kh', 2: '7s 2h' }, '2d 7c 9s 4d Jc')
  while (view.phase === 'bet') {
    if (view.turn === 2) act(poker, 'fold')
    else {
      const { max } = poker.choice(poker.player(view.turn)!)
      act(poker, max === undefined ? 'call' : 'raise', max)
    }
  }
  expect(view.players[1]).toMatchObject({ stack: 0, place: 3 })
  expect(typeof poker.add('Late')).toBe('number')
  view.hand = HANDS_PER_LEVEL * 2
  poker.advance(0)
  expect(view.big).toBe(LEVELS[2]!)
  expect(view.players[1]!.cards).toEqual([])
  expect(poker.add('Later')).toBe('late')
  poker.leave(0)
  expect(poker.player(0)!.bot).toBe(true)
})

test('friendly: whoever runs out gets new chips, and the score counts every buy-in', () => {
  const poker = table(2), { view } = poker
  view.format = 'friendly'
  poker.start(0)
  run(poker)
  hold(poker, { 0: 'As Ah', 1: 'Ks Kh' }, '2d 7c 9s 4d Jc')
  while (view.phase === 'bet') {
    const { max } = poker.choice(poker.player(view.turn)!)
    act(poker, max === undefined ? 'call' : 'raise', max)
  }
  expect(view.players.map(({ stack }) => stack)).toEqual([200, 0])
  poker.advance(0)
  expect(view.players[1]!.buyIns).toBe(2)
  expect(view.big).toBe(LEVELS[0]!)
  poker.command(0, true, { last: true }, 0)
  run(poker)
  while (view.phase === 'bet') act(poker, 'fold')
  poker.advance(0)
  expect(view.phase).toBe('final')
  expect(standings(view).map(({ id }) => id)).toEqual([0, 1])
})

test('strange messages change nothing', () => {
  const poker = table(2)
  for (const game of ['constructor', 'toString', '__proto__', 'nothing', 4, null]) expect(poker.command(0, true, { game }, 0)).toBe(false)
  expect(poker.command(0, true, { clock: 1 }, 0)).toBe(false)
  poker.start(0)
  run(poker)
  const id = poker.view.turn!
  for (const data of [{ move: 'check' }, { move: 'raise' }, { move: 'raise', to: 2.5 }, { move: 'raise', to: '9' }, { move: 'dance' }, { draw: [1] }, { toss: 'x' }, {}]) expect(poker.command(id, false, data, 0)).toBe(false)
  expect(poker.command(1 - id, false, { move: 'fold' }, 0)).toBe(false)
})

test('the table does not wait for somebody who is gone', () => {
  const poker = table(3), { view } = poker
  view.clock = 0
  poker.start(0)
  run(poker)
  expect(view.end).toBe(0)
  const id = view.turn!
  poker.online(id, false)
  expect(poker.tick(1000)).toBe(true)
  expect(view.end).toBe(21000)
  poker.online(id, true)
  expect(view.end).toBe(0)
  poker.online(id, false)
  poker.tick(1000)
  poker.tick(30000)
  expect(poker.player(id)).toMatchObject({ state: 'folded', away: true })
})

test('the rules of every game are written down', () => {
  for (const id of ALL) {
    const { name, line, how, streets } = variant(id)
    expect(name.length).toBeGreaterThan(3)
    expect(line.length).toBeLessThan(80)
    expect(how.length).toBeGreaterThan(2)
    expect(streets.length).toBeGreaterThan(1)
  }
})
