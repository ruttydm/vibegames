import { bestHand, shuffled, type Card } from './cards'
import { groupIsles, ISLES, NEAR } from './chart'
import { extraCards, type Answer, type Battle, type Call, type Orders, type Sea } from './engine'

/** The chance that these cards beat one rival, by playing out a few dozen hands. */
export function chance(hand: Card[], board: Card[], random: () => number, { rival, more = 0, theirs = 0, samples = 60 }: { rival?: Card[]; more?: number; theirs?: number; samples?: number } = {}) {
  const known = new Set([...hand, ...board, ...rival ?? []])
  const rest = Array.from({ length: 52 }, (_, i) => i).filter(card => !known.has(card))
  let won = 0
  for (let i = 0; i < samples; i++) {
    const deck = shuffled(rest, random)
    const full = [...board, ...deck.splice(0, 5 - board.length)]
    const me = bestHand([...hand, ...full, ...deck.splice(0, more)]).score
    const them = bestHand([...rival ?? deck.splice(0, 2), ...full, ...deck.splice(0, theirs)]).score
    won += me > them ? 1 : me === them ? 0.5 : 0
  }
  return won / samples
}

/** A computer captain sees what a player sees: its own cards, the table and the chart. */
export function planOrders(sea: Sea, id: number, random: () => number): Orders {
  const { waters, board, mermaids } = sea.view
  const { hand, fresh } = sea.secret(id), { coins } = sea.captain(id)!
  const own = sea.isles(id)
  const luck = chance(hand, board, random), bluff = random() < 0.12
  const worth = (isle: number) => {
    const group = groupIsles(ISLES[isle]!.group)
    const held = group.filter(i => waters[i]!.owner === id).length
    return 3 + held * 0.8 + (held === 3 ? 3 : 0) + (ISLES[isle]!.lagoon ? 1.5 : 0)
  }
  const plans = own.flatMap(from => NEAR[from]!.filter(to => waters[to]!.owner !== id).map((to) => {
    const { owner, ships } = waters[to]!
    const fleet = waters[from]!.ships + fresh - 1
    const more = extraCards(fleet, [ships]), theirs = extraCards(ships, [fleet])
    const odds = owner < 0
      ? chance(hand, board, random, { rival: mermaids, more, theirs, samples: 40 })
      : Math.min(0.95, luck + (more - theirs) * 0.14 + 0.08) // Some rivals flee
    return { from, to, owner, odds, gain: odds * worth(to) - (1 - odds) * Math.min(fleet, 6) * 0.75 + random() * 0.6 }
  })).sort((a, b) => b.gain - a.gain)

  const orders: Orders = { place: {}, sails: [] }
  const best = plans[0]
  const weakest = [...own].sort((a, b) => waters[a]!.ships - waters[b]!.ships)
  const port = best && (best.gain > 0 || bluff) ? best.from : weakest.find(isle => NEAR[isle]!.some(near => waters[near]!.owner !== id)) ?? own[0]
  if (port === undefined) return orders
  orders.place[port] = fresh
  const left = waters.map(({ ships }, i) => ships + (orders.place[i] ?? 0) - 1)
  for (const { from, to, owner, odds, gain } of plans) {
    if (orders.sails.length >= 2 || (gain <= 0.2 && !(bluff && !orders.sails.length))) break
    if (orders.sails.some(sail => sail.to === to)) continue
    // Keep a few ships at home, more so with poor cards.
    const ships = Math.min(left[from]!, Math.max(waters[to]!.ships + 1, Math.ceil(left[from]! * (0.5 + odds * 0.4))))
    if (ships < 1 || (ships < waters[to]!.ships && odds < 0.7)) continue
    left[from]! -= ships
    const bet = owner < 0 ? 0 : Math.min(coins, bluff ? 4 : odds > 0.75 ? 3 + Math.floor(random() * 4) : 1 + Math.floor(random() * 2))
    orders.sails.push({ from, to, ships, bet })
  }
  // Ships behind the lines sail towards the front.
  for (const from of own) {
    if (orders.sails.length >= 3) break
    if (left[from]! < 2 || NEAR[from]!.some(near => waters[near]!.owner !== id)) continue
    orders.sails.push({ from, to: NEAR[from]![Math.floor(random() * NEAR[from]!.length)]!, ships: left[from]!, bet: 0 })
  }
  return orders
}

function outlook(sea: Sea, id: number, battle: Battle, random: () => number) {
  const inside = battle.sides.filter(side => side.state === 'in')
  const me = inside.find(side => side.who === id)!, others = inside.filter(side => side !== me)
  const rival = others.reduce((a, b) => a.ships > b.ships ? a : b)
  const odds = chance(sea.secret(id).hand, sea.view.board, random, {
    more: extraCards(me.ships, others.map(side => side.ships)), theirs: extraCards(rival.ships, [me.ships])
  })
  return odds ** others.length
}

export function answerRaid(sea: Sea, id: number, battle: Battle, random: () => number): Answer {
  const odds = outlook(sea, id, battle, random)
  if ((odds > 0.72 && random() < 0.75) || random() < 0.04) if (sea.canDouble(id, battle.id)) return 'double'
  // Running costs the island; staying costs the ships and the bet.
  const ruin = Math.min(0.12, battle.bet * 0.015) + (sea.refuge(id, battle.isle) === undefined ? -0.15 : 0)
  return odds > 0.34 + ruin ? 'fight' : 'flee'
}

export const callDouble = (sea: Sea, id: number, battle: Battle, random: () => number): Call =>
  outlook(sea, id, battle, random) > 0.42 ? 'call' : 'back'
