import { bestHand, newDeck, shuffled, STRAIGHT, type Card, type Hand } from './cards'
import { answerRaid, callDouble, planOrders } from './captains'
import { GROUPS, groupIsles, ISLES, NEAR } from './chart'

export const CREWS = 8
export const LENGTHS = [4, 6, 8]
export const MAX_SAILS = 3
export const GUARDS = 2
export const START_COINS = 10
export const GROUP_PAY = 3
export const CHEST = 3
export const COMPUTERS = ['Captain Fizz', 'Barnacle Bea', 'Salty Pete', 'One-Eyed Olga', 'Rum Tum Tom', 'Peg-Leg Meg', 'Old Corky', 'Madame Bang']

export type Phase = 'lobby' | 'orders' | 'answer' | 'call' | 'battle' | 'toll' | 'final'
/** How long each phase may take, in seconds. A phase ends early when everyone is ready. */
export const SECONDS = { orders: 75, firstOrders: 120, answer: 30, call: 20, showdown: 8, quiet: 4, toll: 8 }

export const TOASTS = {
  champagne: ['Champagne for all', 'Every captain gets 2 extra ships.'],
  song: ['Mermaid song', 'Every captain gets a pearl.'],
  fireworks: ['Fireworks', 'Win with a straight or better and get 5 extra doubloons.'],
  swell: ['Spring tide', 'Every bet counts double.'],
  friends: ['Auld acquaintance', 'The poorest captains get 6 doubloons.'],
  calm: ['Dead calm', 'No extra cards for the bigger fleet.'],
  midnight: ['The last hour', 'Bets count double, and islands pay double at midnight.']
} as const
export type Toast = keyof typeof TOASTS

export interface Sail { from: number; to: number; ships: number; bet: number }
export interface Orders { place: Record<number, number>; sails: Sail[] }
export type Answer = 'flee' | 'fight' | 'double'
export type Call = 'call' | 'back'

export interface Side {
  /** Captain, or -1 for the mermaids */
  who: number
  ships: number
  from: { isle: number; ships: number }[]
  state: 'in' | 'fled' | 'back'
  /** Shown at the showdown only */
  cards?: Card[]
  extra?: Card[]
  hand?: Hand
}
export interface Battle {
  id: number
  isle: number
  bet: number
  doubled: boolean
  /** The holder of the island comes first */
  sides: Side[]
  result?: { winner: number; lost: number; coins: number; bonus: number; taken: boolean; quiet: boolean }
}
export interface Captain {
  id: number
  name: string
  bot: boolean
  online: boolean
  coins: number
  pearls: number
  ready: boolean
  /** What the last bell paid */
  pay: number
}
export interface Water { owner: number; ships: number }
export interface SeaView {
  code: string
  phase: Phase
  serial: number
  round: number
  rounds: number
  toast?: Toast
  board: Card[]
  mermaids: Card[]
  waters: Water[]
  captains: Captain[]
  battles: Battle[]
  /** The battle on show */
  current: number
  end: number
  paused: number | null
  tv: boolean
}
export interface Mine {
  id: number
  hand: Card[]
  fresh: number
  orders: Orders
  answers: Record<number, Answer | Call>
}

interface Secret { hand: Card[]; fresh: number; orders: Orders; answers: Record<number, Answer | Call>; touched: boolean }
const blank = (): Secret => ({ hand: [], fresh: 0, orders: { place: {}, sails: [] }, answers: {}, touched: false })

const whole = (value: unknown, min: number, max: number): value is number => Number.isInteger(value) && (value as number) >= min && (value as number) <= max

/** Orders this captain may give, or nothing. */
export function validOrders(value: unknown, who: number, waters: Water[], fresh: number, coins: number): Orders | undefined {
  if (!value || typeof value !== 'object') return
  const { place, sails } = value as { place?: unknown; sails?: unknown }
  if (!place || typeof place !== 'object' || !Array.isArray(sails) || sails.length > MAX_SAILS) return
  const ships = waters.map(water => water.owner === who ? water.ships : 0)
  const put: Record<number, number> = {}
  let placed = 0
  for (const [key, count] of Object.entries(place)) {
    const isle = Number(key)
    if (!whole(isle, 0, waters.length - 1) || waters[isle]!.owner !== who || !whole(count, 0, fresh)) return
    if (count) put[isle] = count
    ships[isle]! += count
    placed += count
  }
  if (placed > fresh) return
  const out: Sail[] = [], seen = new Set<string>()
  for (const sail of sails as Partial<Sail>[]) {
    if (!sail || !whole(sail.from, 0, waters.length - 1) || !whole(sail.to, 0, waters.length - 1)) return
    const { from, to } = sail
    if (waters[from]!.owner !== who || !NEAR[from]!.includes(to) || seen.has(from + '>' + to)) return
    if (!whole(sail.ships, 1, ships[from]! - 1) || !whole(sail.bet, 0, coins)) return
    seen.add(from + '>' + to)
    ships[from]! -= sail.ships
    const rival = waters[to]!.owner >= 0 && waters[to]!.owner !== who
    out.push({ from, to, ships: sail.ships, bet: rival ? Math.max(sail.bet, Math.min(1, coins)) : 0 })
  }
  return { place: put, sails: out }
}

/** Extra cards for the biggest fleet: one, or two when it is at least twice as big as every other. */
export function extraCards(ships: number, others: number[]) {
  const rival = Math.max(0, ...others)
  return ships >= rival * 2 ? 2 : ships > rival ? 1 : 0
}

/** One evening at sea. The server runs it, because everybody's cards are secret. */
export class Sea {
  view: SeaView
  private secrets = new Map<number, Secret>()
  private deck: Card[] = []
  private river: Card[] = []

  constructor(code: string, tv: boolean, private random: () => number = Math.random) {
    this.view = {
      code, tv, phase: 'lobby', serial: 0, round: 0, rounds: 6, board: [], mermaids: [],
      waters: ISLES.map(() => ({ owner: -1, ships: GUARDS })), captains: [], battles: [], current: -1, end: 0, paused: null
    }
  }

  captain(id: number) {
    return this.view.captains.find(captain => captain.id === id)
  }
  secret(id: number) {
    return this.secrets.get(id)!
  }
  mine(id: number): Mine | undefined {
    const secret = this.secrets.get(id)
    return secret && { id, hand: secret.hand, fresh: secret.fresh, orders: secret.orders, answers: secret.answers }
  }
  isles(id: number) {
    return this.view.waters.flatMap(({ owner }, i) => owner === id ? [i] : [])
  }

  // ---- Around the table

  add(name: string, bot = false) {
    const { captains, phase } = this.view
    const replaced = captains.find(captain => captain.bot)
    // A guest takes the place of a computer captain when the table is full or the game has begun.
    if (!bot && replaced && (phase !== 'lobby' || captains.length >= CREWS)) {
      Object.assign(replaced, { name: this.freeName(name), bot: false, online: true })
      if (phase === 'orders') {
        // The guest gives the orders from here, not the computer.
        replaced.ready = false
        this.secret(replaced.id).orders = { place: {}, sails: [] }
      }
      return replaced.id
    }
    if (phase !== 'lobby' || captains.length >= CREWS) return -1
    let id = 0
    while (this.captain(id)) id++
    captains.push({ id, name: this.freeName(name), bot, online: true, coins: START_COINS, pearls: 1, ready: false, pay: 0 })
    this.secrets.set(id, blank())
    this.view.serial++
    return id
  }
  private freeName(name: string) {
    let free = name
    for (let n = 2; this.view.captains.some(captain => captain.name === free); n++) free = `${name} ${n}`
    return free
  }
  addBot() {
    const name = COMPUTERS.find(name => !this.view.captains.some(captain => captain.name === name))!
    return this.add(name, true)
  }
  remove(id: number) {
    if (this.view.phase !== 'lobby') return
    this.view.captains = this.view.captains.filter(captain => captain.id !== id)
    this.secrets.delete(id)
    this.view.serial++
  }

  start(now: number) {
    const { view } = this
    if (view.phase !== 'lobby' || view.captains.length < 2) return
    const count = view.captains.length
    // The lagoons in the middle always start with the mermaids.
    const free = shuffled(ISLES.flatMap((isle, i) => isle.lagoon ? [] : [i]), this.random)
    view.waters = ISLES.map(() => ({ owner: -1, ships: GUARDS }))
    for (const captain of view.captains) {
      Object.assign(captain, { coins: START_COINS, pearls: 1, pay: 0 })
      for (let i = 0; i < (count > 4 ? 2 : 3); i++) view.waters[free.pop()!] = { owner: captain.id, ships: 3 }
    }
    view.round = 0
    this.nextRound(now)
  }
  /** Back to the harbour for another game. */
  lobby(now: number) {
    this.view.round = 0
    this.view.battles = []
    this.view.board = []
    this.view.mermaids = []
    this.view.waters = ISLES.map(() => ({ owner: -1, ships: GUARDS }))
    this.view.toast = undefined
    this.phase('lobby', 0, now)
  }

  private phase(phase: Phase, seconds: number, now: number) {
    const { view } = this
    view.phase = phase
    view.serial++
    view.end = seconds ? now + seconds * 1000 : 0
    view.paused = null
    for (const captain of view.captains) captain.ready = false
  }
  pause(now: number, on: boolean) {
    const { view } = this
    if (on && view.end && view.paused === null) view.paused = Math.max(1000, view.end - now)
    else if (!on && view.paused !== null) {
      view.end = now + view.paused
      view.paused = null
    }
  }

  // ---- One hour

  private nextRound(now: number) {
    const { view } = this
    view.round++
    view.battles = []
    view.current = -1
    this.deck = newDeck(this.random)
    const deal = (count: number) => this.deck.splice(0, count)
    const usual = (Object.keys(TOASTS) as Toast[]).filter(toast => toast !== 'midnight' && toast !== view.toast)
    view.toast = view.round === view.rounds ? 'midnight' : usual[Math.floor(this.random() * usual.length)]!
    view.mermaids = deal(2)
    const poorest = Math.min(...view.captains.map(captain => captain.coins))
    for (const captain of view.captains) {
      this.rescue(captain.id)
      if (view.toast === 'song') captain.pearls++
      if (view.toast === 'friends' && captain.coins === poorest) captain.coins += 6
      this.secrets.set(captain.id, {
        ...blank(), hand: deal(2),
        fresh: 3 + Math.floor(this.isles(captain.id).length / 3) + (view.toast === 'champagne' ? 2 : 0)
      })
    }
    view.board = deal(3)
    this.river = deal(2)
    this.phase('orders', view.round === 1 ? SECONDS.firstOrders : SECONDS.orders, now)
    for (const { id, bot } of view.captains) if (bot) this.order(id, planOrders(this, id, this.random), true)
  }

  /** A captain without islands is washed ashore, with a pearl for the fright, so nobody sits out the evening. */
  private rescue(id: number) {
    if (this.isles(id).length) return
    const { waters, captains } = this.view
    const wild = waters.flatMap(({ owner }, i) => owner < 0 && !ISLES[i]!.lagoon ? [i] : [])
    let isle = wild[Math.floor(this.random() * wild.length)]
    if (isle === undefined) {
      const leader = [...captains].sort((a, b) => this.isles(b.id).length - this.isles(a.id).length)[0]!
      isle = this.isles(leader.id).sort((a, b) => waters[a]!.ships - waters[b]!.ships)[0]!
    }
    waters[isle] = { owner: id, ships: 4 }
    this.captain(id)!.pearls++
  }

  order(id: number, value: unknown, ready: boolean) {
    const captain = this.captain(id), secret = this.secrets.get(id)
    if (!captain || !secret || this.view.phase !== 'orders') return false
    const orders = validOrders(value, id, this.view.waters, secret.fresh, captain.coins)
    if (!orders) return false
    secret.orders = orders
    secret.touched = true
    captain.ready = ready
    return true
  }

  /** Throw one card back for a new one. */
  pearl(id: number, index: number) {
    const captain = this.captain(id), secret = this.secrets.get(id)
    if (!captain?.pearls || !secret || !['orders', 'answer', 'call'].includes(this.view.phase)) return false
    if ((index !== 0 && index !== 1) || !this.deck.length) return false
    captain.pearls--
    secret.hand = secret.hand.map((card, i) => i === index ? this.deck.shift()! : card)
    return true
  }

  reply(id: number, battle: number, value: unknown) {
    const captain = this.captain(id), secret = this.secrets.get(id), { phase } = this.view
    if (!captain || !secret || !this.asked(id).some(asked => asked.id === battle)) return false
    if (phase === 'answer' ? value !== 'flee' && value !== 'fight' && value !== 'double' : value !== 'call' && value !== 'back') return false
    if (value === 'double' && !this.canDouble(id, battle)) return false
    secret.answers[battle] = value as Answer | Call
    captain.ready = this.asked(id).every(asked => secret.answers[asked.id])
    return true
  }
  canDouble(id: number, battle: number) {
    return this.captain(id)!.coins > this.view.battles[battle]!.bet
  }

  /** The battles this captain has to decide on now. */
  asked(id: number) {
    const { phase, battles } = this.view
    if (phase === 'answer') return battles.filter(({ sides }) => sides[0]!.who === id)
    if (phase === 'call') return battles.filter(({ doubled, sides }) => doubled && sides.slice(1).some(side => side.who === id && side.state === 'in'))
    return []
  }
  private waiting() {
    const { phase, captains } = this.view
    if (phase === 'orders') return captains.some(({ bot, online, ready }) => !bot && online && !ready)
    if (phase === 'answer' || phase === 'call') return captains.some(({ id, bot, online, ready }) => !bot && online && !ready && this.asked(id).length)
    return true
  }

  /** True when something changed. */
  tick(now: number) {
    const { view } = this
    if (!view.end || view.paused !== null || (now < view.end && this.waiting())) return false
    this.advance(now)
    return true
  }

  advance(now: number) {
    switch (this.view.phase) {
      case 'orders': return this.setSail(now)
      case 'answer': return this.answered(now)
      case 'call': return this.called(now)
      case 'battle': return this.nextBattle(now)
      case 'toll': return this.view.round >= this.view.rounds ? this.phase('final', 0, now) : this.nextRound(now)
    }
  }

  private setSail(now: number) {
    const { view } = this, { waters } = view
    for (const captain of view.captains) {
      const secret = this.secret(captain.id)
      if (!captain.online && !secret.touched) secret.orders = validOrders(planOrders(this, captain.id, this.random), captain.id, waters, secret.fresh, captain.coins) ?? secret.orders
      let left = secret.fresh
      for (const [isle, count] of Object.entries(secret.orders.place)) {
        waters[Number(isle)]!.ships += count
        left -= count
      }
      // Ships nobody placed go where the most strangers live next door.
      const strangers = (isle: number) => NEAR[isle]!.filter(near => waters[near]!.owner !== captain.id).length
      const port = this.isles(captain.id).sort((a, b) => strangers(b) - strangers(a))[0]
      if (left && port !== undefined) waters[port]!.ships += left
    }
    const raids = new Map<number, Battle>()
    const sails = view.captains.flatMap(({ id }) => this.secret(id).orders.sails.map(sail => ({ ...sail, who: id })))
    for (const { from, ships } of sails) waters[from]!.ships -= ships
    for (const { who, from, to, ships, bet } of sails) {
      if (waters[to]!.owner === who) {
        waters[to]!.ships += ships
        continue
      }
      const battle = raids.get(to) ?? { id: 0, isle: to, bet: 0, doubled: false, sides: [{ who: waters[to]!.owner, ships: 0, from: [], state: 'in' as const }] }
      raids.set(to, battle)
      battle.bet = Math.max(battle.bet, bet)
      const side = battle.sides.find(side => side.who === who)
      if (side) {
        side.ships += ships
        side.from.push({ isle: from, ships })
      } else battle.sides.push({ who, ships, from: [{ isle: from, ships }], state: 'in' })
    }
    view.battles = [...raids.values()]
    view.battles.forEach((battle, id) => {
      battle.id = id
      battle.sides[0]!.ships = waters[battle.isle]!.ships
    })
    view.board.push(this.river.shift()!)
    if (!view.battles.some(({ sides }) => sides[0]!.who >= 0)) return this.lastCard(now)
    this.phase('answer', SECONDS.answer, now)
    for (const { id, bot } of view.captains) if (bot) for (const battle of this.asked(id)) this.reply(id, battle.id, answerRaid(this, id, battle, this.random))
  }

  private answered(now: number) {
    const { view } = this
    for (const battle of view.battles) {
      const holder = battle.sides[0]!
      if (holder.who < 0) continue
      const answer = this.secret(holder.who).answers[battle.id] ?? (this.captain(holder.who)!.online ? 'fight' : answerRaid(this, holder.who, battle, this.random))
      if (answer === 'double' && this.canDouble(holder.who, battle.id)) {
        battle.doubled = true
      } else if (answer === 'flee') {
        holder.state = 'fled'
        const { waters } = view
        const safe = this.refuge(holder.who, battle.isle)
        if (safe !== undefined) waters[safe]!.ships += waters[battle.isle]!.ships
        waters[battle.isle]!.ships = 0
      }
    }
    // Ships that fled may have strengthened another harbour.
    this.recount()
    for (const { id } of view.captains) this.secret(id).answers = {}
    if (!view.battles.some(battle => battle.doubled)) return this.lastCard(now)
    this.phase('call', SECONDS.call, now)
    for (const { id, bot } of view.captains) if (bot) for (const battle of this.asked(id)) this.reply(id, battle.id, callDouble(this, id, battle, this.random))
  }
  /** Where ships from this island would flee to. */
  refuge(who: number, isle: number) {
    const { waters, battles } = this.view
    const attacked = (near: number) => battles.some(battle => battle.isle === near)
    return NEAR[isle]!.filter(near => waters[near]!.owner === who && !battles.some(battle => battle.isle === near && battle.sides[0]!.state === 'fled'))
      .sort((a, b) => Number(attacked(a)) - Number(attacked(b)))[0]
  }
  private recount() {
    for (const { isle, sides } of this.view.battles) if (sides[0]!.state === 'in') sides[0]!.ships = this.view.waters[isle]!.ships
  }

  private called(now: number) {
    const { view } = this
    for (const battle of view.battles) {
      if (!battle.doubled) continue
      const holder = this.captain(battle.sides[0]!.who)!
      for (const side of battle.sides.slice(1)) {
        const answer = this.secret(side.who).answers[battle.id] ?? (this.captain(side.who)!.online ? 'call' : callDouble(this, side.who, battle, this.random))
        if (answer === 'call') continue
        side.state = 'back'
        this.pay(side.who, holder.id, battle.bet)
        for (const { isle, ships } of side.from) {
          const home = view.waters[isle]!.owner === side.who && view.waters[isle]!.ships ? isle : this.isles(side.who).find(i => view.waters[i]!.ships)
          if (home !== undefined) view.waters[home]!.ships += ships
        }
      }
      battle.bet *= 2
    }
    this.recount()
    this.lastCard(now)
  }

  private pay(from: number, to: number, bet: number) {
    const loser = this.captain(from)!, amount = Math.min(loser.coins, bet * (this.view.toast === 'swell' || this.view.toast === 'midnight' ? 2 : 1))
    loser.coins -= amount
    this.captain(to)!.coins += amount
    return amount
  }

  private lastCard(now: number) {
    const { view } = this
    view.board.push(this.river.shift()!)
    // Settled without cards first, then the showdowns, the biggest bet last.
    const standing = (battle: Battle) => battle.sides.filter(side => side.state === 'in').length
    view.battles.sort((a, b) => Number(standing(a) > 1) - Number(standing(b) > 1) || a.bet - b.bet)
    view.battles.forEach((battle, id) => {
      battle.id = id
    })
    view.current = -1
    this.nextBattle(now)
  }

  private nextBattle(now: number) {
    const { view } = this
    const battle = view.battles[++view.current]
    if (!battle) return this.toll(now)
    this.fight(battle)
    this.phase('battle', battle.result!.quiet ? SECONDS.quiet : SECONDS.showdown, now)
  }

  private fight(battle: Battle) {
    const { view } = this, water = view.waters[battle.isle]!
    const holder = battle.sides[0]!
    if (holder.state === 'in') holder.ships = water.ships
    const inside = battle.sides.filter(side => side.state === 'in')
    const quiet = inside.length === 1
    let winner = inside[0]!
    let lost = 0, coins = 0, bonus = 0
    if (!quiet) {
      for (const side of inside) {
        side.cards = side.who < 0 ? view.mermaids : this.secret(side.who).hand
        const extra = view.toast === 'calm' ? 0 : extraCards(side.ships, inside.filter(other => other !== side).map(other => other.ships))
        side.extra = this.deck.splice(0, extra)
        side.hand = bestHand([...side.cards, ...side.extra, ...view.board])
      }
      // The holder comes first and keeps a tie; between raiders the bigger fleet does.
      winner = inside.reduce((best, side) => {
        const lead = side.hand!.score - best.hand!.score
        return lead > 0 || (lead === 0 && best !== holder && side.ships > best.ships) ? side : best
      })
      const losers = inside.filter(side => side !== winner)
      lost = Math.min(winner.ships - 1, Math.floor(losers.reduce((sum, side) => sum + side.ships, 0) / 2))
      if (winner.who >= 0) {
        for (const loser of losers) if (loser.who >= 0) coins += this.pay(loser.who, winner.who, battle.bet)
        if (holder.who < 0) bonus += CHEST
        if (view.toast === 'fireworks' && winner.hand!.kind >= STRAIGHT) bonus += 5
        this.captain(winner.who)!.coins += bonus
      }
    }
    const taken = winner !== holder
    water.owner = winner.who
    water.ships = winner.ships - lost
    battle.result = { winner: winner.who, lost, coins, bonus, taken, quiet }
  }

  /** The bell rings: every island pays. */
  private toll(now: number) {
    const { view } = this
    for (const captain of view.captains) {
      const isles = this.isles(captain.id)
      const sets = GROUPS.filter((_, group) => groupIsles(group).every(isle => view.waters[isle]!.owner === captain.id)).length
      captain.pay = (isles.length + sets * GROUP_PAY) * (view.toast === 'midnight' ? 2 : 1)
      captain.coins += captain.pay
      captain.pearls += isles.filter(isle => ISLES[isle]!.lagoon).length
    }
    this.phase('toll', SECONDS.toll, now)
  }
}

export const ranking = (view: SeaView) => {
  const isles = (id: number) => view.waters.filter(({ owner }) => owner === id).length
  return [...view.captains].sort((a, b) => b.coins - a.coins || isles(b.id) - isles(a.id) || a.id - b.id)
}
/** Six hours means the first bell rings at six. */
export const hourOf = ({ round, rounds }: Pick<SeaView, 'round' | 'rounds'>) => 12 - rounds + Math.max(1, round) - 1
