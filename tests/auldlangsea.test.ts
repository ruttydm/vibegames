import { expect, test } from 'bun:test'
import { bestHand, handName, type Card } from '../app/games/auldlangsea/cards'
import { chance } from '../app/games/auldlangsea/captains'
import { ISLES, LANES, NEAR } from '../app/games/auldlangsea/chart'
import { extraCards, GUARDS, hourOf, ranking, Sea, SECONDS, validOrders, type Orders } from '../app/games/auldlangsea/engine'

const cards = (text: string): Card[] => text.split(' ').map((card) => {
  const rank = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'].indexOf(card[0]!)
  return rank * 4 + 'shdc'.indexOf(card[1]!)
})
const named = (text: string) => handName(bestHand(cards(text)))
function dice(seed: number) {
  return () => {
    seed = (seed * 48271) % 2147483647
    return seed / 2147483647
  }
}
const nothing = (): Orders => ({ place: {}, sails: [] })

test('every kind of hand is recognised', () => {
  expect(named('As Ks Qs Js Ts 2h 2d')).toBe('Royal flush')
  expect(named('5s 4s 3s 2s As Kh Kd')).toBe('Straight flush, five high')
  expect(named('9s 9h 9d 9c 2s 3h Kd')).toBe('Four nines')
  expect(named('6s 6h 6d Kc Ks 3h 3d')).toBe('Full house, sixes over kings')
  expect(named('6s 6h 6d Kc Ks Kh 3d')).toBe('Full house, kings over sixes')
  expect(named('As 9s 7s 4s 2s Ah Ad')).toBe('Flush, ace high')
  expect(named('9s 8h 7d 6c 5s 9h 9d')).toBe('Straight, nine high')
  expect(named('Ah 2s 3d 4c 5s Kh Kd')).toBe('Straight, five high')
  expect(named('Qs Qh Qd 7c 5s 3h 2d')).toBe('Three queens')
  expect(named('Qs Qh 7d 7c 5s 5h 2d')).toBe('Two pair, queens and sevens')
  expect(named('Js Jh 9d 7c 5s 3h 2d')).toBe('Pair of jacks')
  expect(named('Ks Jh 9d 7c 5s 3h 2d')).toBe('King high')
})

test('hands rank in poker order and kickers decide', () => {
  const order = ['Ks Jh 9d 7c 5s', '2s 2h 9d 7c 5s', '2s 2h 3d 3c 5s', '2s 2h 2d 3c 5s', '5s 4h 3d 2c As', '6s 5h 4d 3c 2s', '2s 4s 6s 8s Ts', '2s 2h 2d 3c 3s', '2s 2h 2d 2c 3s', '5s 4s 3s 2s As']
  const scores = order.map(text => bestHand(cards(text)).score)
  expect(scores).toEqual([...scores].sort((a, b) => a - b))
  expect(new Set(scores).size).toBe(order.length)
  expect(bestHand(cards('As Ah Kd 7c 5s')).score).toBeGreaterThan(bestHand(cards('Ad Ac Qd 7h 5h')).score)
  expect(bestHand(cards('As Ah Kd Qc Js 3d')).score).toBe(bestHand(cards('Ad Ac Kh Qs Jd 2c')).score)
})

test('the chart hangs together', () => {
  expect(ISLES).toHaveLength(20)
  const reached = new Set([0])
  for (const isle of reached) for (const near of NEAR[isle]!) reached.add(near)
  expect(reached.size).toBe(20)
  expect(new Set(LANES.map(lane => [...lane].sort().join())).size).toBe(LANES.length)
  for (const [a, b] of LANES) expect(NEAR[a]).toContain(b)
})

test('a bigger fleet draws one card more, twice the size two', () => {
  expect(extraCards(4, [4])).toBe(0)
  expect(extraCards(5, [4])).toBe(1)
  expect(extraCards(8, [4])).toBe(2)
  expect(extraCards(8, [4, 5])).toBe(1)
  const random = dice(5), hand = cards('Kh 9c'), board = cards('2s 7d Jc')
  const odds = [0, 1, 2].map(more => chance(hand, board, random, { more, samples: 1500 }))
  expect(odds[1]! - odds[0]!).toBeGreaterThan(0.03)
  expect(odds[2]!).toBeGreaterThan(odds[1]!)
})

test('impossible orders are refused', () => {
  const waters = ISLES.map(() => ({ owner: -1, ships: GUARDS }))
  waters[0] = { owner: 0, ships: 3 }
  waters[1] = { owner: 1, ships: 3 }
  const check = (orders: unknown) => validOrders(orders, 0, waters, 3, 10)
  expect(check({ place: { 0: 3 }, sails: [{ from: 0, to: 1, ships: 5, bet: 4 }] })).toBeTruthy()
  expect(check({ place: { 0: 3 }, sails: [{ from: 0, to: 1, ships: 6, bet: 4 }] })).toBeUndefined()
  expect(check({ place: { 0: 4 }, sails: [] })).toBeUndefined()
  expect(check({ place: { 1: 1 }, sails: [] })).toBeUndefined()
  expect(check({ place: { 0: -1 }, sails: [] })).toBeUndefined()
  expect(check({ place: {}, sails: [{ from: 0, to: 5, ships: 1, bet: 1 }] })).toBeUndefined()
  expect(check({ place: {}, sails: [{ from: 1, to: 0, ships: 1, bet: 1 }] })).toBeUndefined()
  expect(check({ place: {}, sails: [{ from: 0, to: 1, ships: 1, bet: 11 }] })).toBeUndefined()
  expect(check({ place: {}, sails: [{ from: 0, to: 1, ships: 1, bet: 0.5 }] })).toBeUndefined()
  expect(check({ place: {}, sails: [{ from: 0, to: 1, ships: 1, bet: 1 }, { from: 0, to: 1, ships: 1, bet: 1 }] })).toBeUndefined()
  expect(check(null)).toBeUndefined()
  expect(check({ place: { __proto__: 1 }, sails: 'x' })).toBeUndefined()
  // A raid on a rival costs at least one coin, a raid on the mermaids nothing.
  expect(check({ place: {}, sails: [{ from: 0, to: 1, ships: 1, bet: 0 }] })!.sails[0]!.bet).toBe(1)
  expect(check({ place: {}, sails: [{ from: 0, to: 2, ships: 1, bet: 5 }] })!.sails[0]!.bet).toBe(0)
})

/** Ann holds Cork, Bo holds Fizz next door; the toast changes nothing. */
function duel(ann: string, bo: string, board: string, { ships = [6, 4], coins = [10, 10] } = {}) {
  const sea = new Sea('SEA-TEST', true, dice(3))
  sea.add('Ann')
  sea.add('Bo')
  sea.start(0)
  const { view } = sea
  view.toast = 'song'
  view.waters = ISLES.map(() => ({ owner: -1, ships: GUARDS }))
  view.waters[0] = { owner: 0, ships: ships[0]! }
  view.waters[1] = { owner: 1, ships: ships[1]! }
  view.waters[3] = { owner: 1, ships: 1 }
  view.captains[0]!.coins = coins[0]!
  view.captains[1]!.coins = coins[1]!
  sea.secret(0).hand = cards(ann)
  sea.secret(1).hand = cards(bo)
  for (const id of [0, 1]) sea.secret(id).fresh = 0
  const five = cards(board)
  view.board = five.slice(0, 3)
  Object.assign(sea, { river: five.slice(3), deck: cards('2c 2d 3c 3d') })
  return sea
}

test('the best hand takes the island and the bet', () => {
  const sea = duel('As Ah', '7s 8h', 'Ac Kd 9h 4s 5c')
  expect(sea.order(0, { place: {}, sails: [{ from: 0, to: 1, ships: 4, bet: 3 }] }, true)).toBeTrue()
  expect(sea.tick(1)).toBeFalse()
  sea.order(1, nothing(), true)
  expect(sea.tick(2)).toBeTrue()
  expect(sea.view.phase).toBe('answer')
  expect(sea.view.board).toHaveLength(4)
  expect(sea.view.battles[0]!.sides.every(side => !side.cards)).toBeTrue()
  expect(sea.reply(0, 0, 'fight')).toBeFalse()
  expect(sea.reply(1, 0, 'fight')).toBeTrue()
  sea.tick(3)
  expect(sea.view.phase).toBe('battle')
  const { result, sides } = sea.view.battles[0]!
  expect(result).toMatchObject({ winner: 0, taken: true, coins: 3, lost: 2, quiet: false })
  expect(sides[0]!.cards).toEqual(cards('7s 8h'))
  expect(sea.view.waters[1]).toEqual({ owner: 0, ships: 2 })
  expect(sea.view.waters[0]).toEqual({ owner: 0, ships: 2 })
  expect(sea.view.captains.map(({ coins }) => coins)).toEqual([13, 7])
})

test('a captain who flees keeps the ships and the coins', () => {
  const sea = duel('2s 7h', 'As Ah', 'Ac Kd 9h 4s 5c')
  sea.order(0, { place: {}, sails: [{ from: 0, to: 1, ships: 5, bet: 9 }] }, true)
  sea.order(1, nothing(), true)
  sea.tick(1)
  sea.reply(1, 0, 'flee')
  sea.tick(2)
  expect(sea.view.battles[0]!.result).toMatchObject({ winner: 0, quiet: true, coins: 0 })
  expect(sea.view.battles[0]!.sides.every(side => !side.cards)).toBeTrue()
  expect(sea.view.waters[1]).toEqual({ owner: 0, ships: 5 })
  expect(sea.view.waters[3]).toEqual({ owner: 1, ships: 5 })
  expect(sea.view.captains.map(({ coins }) => coins)).toEqual([10, 10])
})

test('a double is called or costs the first bet', () => {
  for (const [answer, coins, owner] of [['back', [7, 13], 1], ['call', [4, 16], 1]] as const) {
    const sea = duel('2s 7h', 'As Ah', 'Ac Kd 9h 4s 5c')
    sea.order(0, { place: {}, sails: [{ from: 0, to: 1, ships: 5, bet: 3 }] }, true)
    sea.order(1, nothing(), true)
    sea.tick(1)
    expect(sea.reply(1, 0, 'double')).toBeTrue()
    sea.tick(2)
    expect(sea.view.phase).toBe('call')
    sea.reply(0, 0, answer)
    sea.tick(3)
    expect(sea.view.captains.map(captain => captain.coins)).toEqual([...coins])
    expect(sea.view.waters[1]!.owner).toBe(owner)
    expect(sea.view.waters[0]!.ships).toBe(answer === 'back' ? 6 : 1)
  }
})

test('nobody pays more than they have, and nobody doubles without the coins', () => {
  const sea = duel('As Ah', '7s 8h', 'Ac Kd 9h 4s 5c', { coins: [10, 2] })
  sea.order(0, { place: {}, sails: [{ from: 0, to: 1, ships: 5, bet: 10 }] }, true)
  sea.order(1, nothing(), true)
  sea.tick(1)
  expect(sea.reply(1, 0, 'double')).toBeFalse()
  sea.reply(1, 0, 'fight')
  sea.tick(2)
  expect(sea.view.captains.map(({ coins }) => coins)).toEqual([12, 0])
})

test('the holder keeps a tie', () => {
  const sea = duel('2s 3h', '2h 3s', 'As Ks Qh Jd Td', { ships: [5, 4] })
  sea.order(0, { place: {}, sails: [{ from: 0, to: 1, ships: 4, bet: 1 }] }, true)
  sea.order(1, nothing(), true)
  sea.tick(1)
  sea.reply(1, 0, 'fight')
  sea.tick(2)
  expect(sea.view.battles[0]!.result).toMatchObject({ winner: 1, taken: false, lost: 2 })
})

test('a pearl swaps one card, only while you have one', () => {
  const sea = duel('As Ah', '7s 8h', 'Ac Kd 9h 4s 5c')
  sea.view.captains[0]!.pearls = 1
  expect(sea.pearl(0, 2)).toBeFalse()
  expect(sea.pearl(0, 1)).toBeTrue()
  expect(sea.secret(0).hand).toEqual(cards('As 2c'))
  expect(sea.pearl(0, 0)).toBeFalse()
})

test('what goes to a phone never holds another captain’s cards', () => {
  const sea = duel('As Ah', '7s 8h', 'Ac Kd 9h 4s 5c')
  expect(JSON.stringify(sea.view)).not.toContain('hand')
  expect(sea.mine(0)!.hand).toEqual(cards('As Ah'))
  expect(Object.keys(sea.mine(0)!)).toEqual(['id', 'hand', 'fresh', 'orders', 'answers'])
})

test('a guest takes over a computer captain once the game has begun', () => {
  const sea = new Sea('SEA-TEST', true, dice(8))
  sea.add('Ann')
  sea.addBot()
  sea.start(0)
  expect(sea.add('Bo')).toBe(1)
  expect(sea.captain(1)).toMatchObject({ name: 'Bo', bot: false, ready: false })
  expect(sea.mine(1)!.orders).toEqual(nothing())
  expect(sea.add('Cy')).toBe(-1)
})

test('whole evenings of computer captains end at midnight and nothing gets lost', () => {
  const wins: number[] = []
  for (let seed = 1; seed <= 40; seed++) {
    const sea = new Sea('SEA-TEST', true, dice(seed * 7919))
    for (let i = 0; i < 2 + seed % 7; i++) sea.addBot()
    sea.start(0)
    let steps = 0
    for (let now = 0; sea.view.phase !== 'final'; now += 200000) {
      sea.tick(now + 1)
      expect(++steps).toBeLessThan(400)
      for (const { owner, ships } of sea.view.waters) {
        expect(ships).toBeGreaterThanOrEqual(0)
        // Only an island whose captain just fled lies empty.
        if (sea.view.phase === 'orders') expect(ships).toBeGreaterThan(0)
        expect(owner).toBeLessThan(8)
      }
      for (const { coins, pearls } of sea.view.captains) expect(Math.min(coins, pearls)).toBeGreaterThanOrEqual(0)
    }
    expect(sea.view.round).toBe(6)
    expect(hourOf(sea.view)).toBe(11)
    wins.push(ranking(sea.view)[0]!.id)
  }
  expect(new Set(wins).size).toBeGreaterThan(3)
  expect(SECONDS.orders).toBeGreaterThan(30)
}, 20000)
