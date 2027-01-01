import { CELLS, HOME, NEIGHBOURS, distance } from './board'
import { MARKETS, type MarketId } from './markets'

export type PlayerId = 0 | 1
export type Card = 1 | 2 | 3 | 4 | 'viral' | 'crash'
export type Perk = 'pivot' | 'prove'

export interface Tile { market: MarketId; owner: PlayerId | null; users: number; perk: Perk | null }
export interface Deal { a: MarketId; b: MarketId; points: number }
export interface Player { pivots: number; proves: number; deals: Deal[] }

/**
 * pick        active founder names a market
 * push        active founder pushes or ships
 * dare        shipping countdown: the rival may say PROVE IT
 * crash       crash countdown: the active founder may say PIVOT
 * repick      pivoted: active founder names a different market
 */
export type Phase = 'pick' | 'push' | 'dare' | 'crash' | 'repick' | 'over'

export interface State {
  tiles: Tile[]
  players: [Player, Player]
  deck: Card[]
  crashCards: number
  /** Three slots on the table. A slot is null while no open deal fits the board. */
  deals: (Deal | null)[]
  phase: Phase
  active: PlayerId
  turn: number
  target: number | null
  pot: number
  drawn: Card[]
  dared: boolean
  /** Bonus waiting in the pot of the next turn (news: "VC FOMO"). */
  headStart: number
  watch: PlayerId | null
  winner: PlayerId | null
  seed: number
}

export type Action =
  | { type: 'pick'; tile: number }
  | { type: 'undo' }
  | { type: 'push' }
  | { type: 'ship' }
  | { type: 'prove' }
  | { type: 'pivot' }
  /** The countdown of the `dare` or `crash` phase ran out. */
  | { type: 'timeout' }

export type NewsId = keyof typeof NEWS
export type Landing = 'launch' | 'grow' | 'hit' | 'capture'

export type GameEvent =
  | { type: 'picked'; tile: number }
  | { type: 'card'; card: Card; pot: number; gain: number }
  | { type: 'shipping' }
  | { type: 'dared'; by: PlayerId }
  | { type: 'proven'; pot: number }
  | { type: 'pivoted'; pot: number }
  | { type: 'busted'; lost: number; by: PlayerId }
  | { type: 'heist'; by: PlayerId; tile: number; users: number }
  | { type: 'landed'; kind: Landing; tile: number; by: PlayerId; pot: number; before: number }
  | { type: 'perk'; tile: number; perk: Perk; by: PlayerId }
  | { type: 'deal'; deal: Deal; by: PlayerId; slot: number }
  | { type: 'reshuffle'; crashCards: number }
  | { type: 'news'; id: NewsId; tiles: number[]; player?: PlayerId }
  | { type: 'watch'; player: PlayerId | null }
  | { type: 'turn'; player: PlayerId; turn: number }
  | { type: 'win'; player: PlayerId }

export const RULES = {
  /** Points are users; one point reads as $10M. */
  goal: 100,
  cap: 9,
  home: [3, 4] as [number, number],
  pivots: 2,
  proves: 3,
  proveBonus: 2,
  minViral: 3,
  dealPoints: [0, 0, 6, 8, 10] as number[],
  openDeals: 3,
  crashCards: [1, 3] as [number, number],
  maxTokens: 4,
  safe: { 1: 3, 2: 5, 3: 4, 4: 2, viral: 2 } as Record<string, number>,
}
export type Rules = typeof RULES

export const rival = (p: PlayerId): PlayerId => (p === 0 ? 1 : 0)

// ---------------------------------------------------------------- random

function rand(s: State): number {
  s.seed = (s.seed + 0x6d2b79f5) | 0
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pickOne = <T>(s: State, list: T[]): T | undefined => list[Math.floor(rand(s) * list.length)]
function shuffle<T>(s: State, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand(s) * (i + 1))
    ;[list[i], list[j]] = [list[j]!, list[i]!]
  }
  return list
}

// ---------------------------------------------------------------- queries

export const owned = (s: State, p: PlayerId) => s.tiles.flatMap((t, i) => (t.owner === p ? [i] : []))

/** Valuation in points: every user you hold plus every deal you banked. */
export const score = (s: State, p: PlayerId) =>
  s.tiles.reduce((n, t) => n + (t.owner === p ? t.users : 0), 0) + s.players[p].deals.reduce((n, d) => n + d.points, 0)

export const crashRisk = (s: State) => s.deck.filter((c) => c === 'crash').length / s.deck.length

/** Markets the active founder can name now. */
export function targets(s: State, p: PlayerId = s.active): number[] {
  const mine = owned(s, p)
  let open: number[]
  if (!mine.length) {
    const empty = s.tiles.flatMap((t, i) => (t.owner === null ? [i] : []))
    open = empty.length ? empty : s.tiles.map((_, i) => i)
  } else {
    const reach = new Set(mine.flatMap((i) => [i, ...NEIGHBOURS[i]!]))
    open = [...reach].filter((i) => !(s.tiles[i]!.owner === p && s.tiles[i]!.users >= RULES.cap))
  }
  return (s.phase === 'repick' ? open.filter((i) => i !== s.target) : open).sort((a, b) => a - b)
}

/** The unbroken chain of p's markets joining both ends of a deal, or null. */
export function chain(s: State, p: PlayerId, deal: Deal): number[] | null {
  const from = tileOf(s, deal.a), to = tileOf(s, deal.b)
  if (s.tiles[from]!.owner !== p || s.tiles[to]!.owner !== p) return null
  const prev = new Map<number, number>([[from, -1]])
  const queue = [from]
  for (const at of queue) {
    if (at === to) {
      const path = []
      for (let i = at; i !== -1; i = prev.get(i)!) path.push(i)
      return path
    }
    for (const n of NEIGHBOURS[at]!) if (!prev.has(n) && s.tiles[n]!.owner === p) { prev.set(n, at); queue.push(n) }
  }
  return null
}

export const tileOf = (s: State, m: MarketId) => s.tiles.findIndex((t) => t.market === m)

// ---------------------------------------------------------------- setup

export function newGame(seed: number, first: PlayerId = 0): State {
  const s: State = {
    tiles: [], deck: [], deals: [],
    players: [
      { pivots: RULES.pivots, proves: RULES.proves, deals: [] },
      { pivots: RULES.pivots, proves: RULES.proves, deals: [] },
    ],
    crashCards: RULES.crashCards[0],
    phase: 'pick', active: first, turn: 1, target: null, pot: 0, drawn: [], dared: false, headStart: 0,
    watch: null, winner: null, seed,
  }
  const names = shuffle(s, [...MARKETS])
  s.tiles = CELLS.map((_, i) => ({ market: names[i]!, owner: null, users: 0, perk: null }))
  HOME.forEach((cell, p) => {
    Object.assign(s.tiles[cell]!, { owner: p, users: RULES.home[p === first ? 0 : 1] })
  })
  // Perks sit in the two middle columns, equally far from both seats.
  const middle = CELLS.flatMap((c, i) => (Math.abs(c.x) < 0.1 ? [i] : []))
  shuffle(s, middle).forEach((i, n) => (s.tiles[i]!.perk = n % 2 ? 'prove' : 'pivot'))
  refillDeck(s)
  while (s.deals.length < RULES.openDeals) s.deals.push(drawDeal(s))
  return s
}

function refillDeck(s: State) {
  const safe = Object.entries(RULES.safe).flatMap(([c, n]) => Array<Card>(n).fill(c === 'viral' ? c : (Number(c) as Card)))
  s.deck = shuffle(s, [...safe, ...Array<Card>(s.crashCards).fill('crash')])
}

/** A deal nobody already satisfies, sharing no market with the others on the table, and fair to both seats. */
function drawDeal(s: State): Deal | null {
  const used = new Set(s.deals.flatMap((d) => (d ? [d.a, d.b] : [])))
  const options: Deal[] = []
  const fallback: Deal[] = []
  for (let i = 0; i < CELLS.length; i++)
    for (let j = i + 1; j < CELLS.length; j++) {
      const d = distance(i, j)
      if (d < 2 || d > 4) continue
      const deal: Deal = { a: s.tiles[i]!.market, b: s.tiles[j]!.market, points: RULES.dealPoints[d]! }
      if (chain(s, 0, deal) || chain(s, 1, deal)) continue
      fallback.push(deal)
      if (used.has(deal.a) || used.has(deal.b)) continue
      // Midpoint near the centre line, so neither side is handed a home-turf deal.
      if (Math.abs(CELLS[i]!.x + CELLS[j]!.x) / 2 < 1) options.push(deal)
    }
  return pickOne(s, options.length ? options : fallback) ?? null
}

// ---------------------------------------------------------------- news

interface News { headline: string; effect: string; run(s: State): { tiles: number[]; player?: PlayerId } | null }

const byUsers = (s: State, filter: (t: Tile) => boolean) =>
  s.tiles.flatMap((t, i) => (t.owner !== null && filter(t) ? [i] : [])).sort((a, b) => s.tiles[b]!.users - s.tiles[a]!.users)
const add = (s: State, i: number, n: number) => (s.tiles[i]!.users = Math.max(1, Math.min(RULES.cap, s.tiles[i]!.users + n)))
const trailing = (s: State): PlayerId | null => {
  const d = score(s, 0) - score(s, 1)
  return d === 0 ? null : d > 0 ? 1 : 0
}

/** Chaos after every crash. Most of it leans on whoever is ahead. `%` in the headline is the market's name. */
export const NEWS = {
  viral: {
    headline: '% GOES VIRAL', effect: '+3 users',
    run(s) { const i = pickOne(s, byUsers(s, (t) => t.users <= 6)); return i === undefined ? null : (add(s, i, 3), { tiles: [i] }) },
  },
  regulators: {
    headline: 'REGULATORS RAID %', effect: 'Biggest market cut in half',
    run(s) {
      const i = byUsers(s, (t) => t.users >= 4)[0]
      if (i === undefined) return null
      s.tiles[i]!.users = Math.ceil(s.tiles[i]!.users / 2)
      return { tiles: [i] }
    },
  },
  recession: {
    headline: 'RECESSION!', effect: 'Every market loses 1 user',
    run(s) { const t = byUsers(s, (x) => x.users > 1); return t.length < 3 ? null : (t.forEach((i) => add(s, i, -1)), { tiles: t }) },
  },
  freeMoney: {
    headline: 'FREE MONEY ERA', effect: 'Every market gains 1 user',
    run(s) { const t = byUsers(s, (x) => x.users < RULES.cap); return t.length ? (t.forEach((i) => add(s, i, 1)), { tiles: t }) : null },
  },
  outage: {
    headline: '% IS DOWN', effect: 'Loses 3 users',
    run(s) {
      const last = trailing(s)
      const list = byUsers(s, (t) => t.users >= 4 && t.owner !== last)
      const i = pickOne(s, list)
      return i === undefined ? null : (add(s, i, -3), { tiles: [i] })
    },
  },
  underdog: {
    headline: 'UNDERDOG OF THE YEAR', effect: 'Trailing startup gets a PIVOT',
    run(s) {
      const p = trailing(s)
      if (p === null || s.players[p].pivots >= RULES.maxTokens) return null
      s.players[p].pivots++
      return { tiles: [], player: p }
    },
  },
  fomo: {
    headline: 'INVESTORS PANIC-BUY', effect: 'Next turn starts with 3 in the pot',
    run(s) { s.headStart = 3; return { tiles: [] } },
  },
  swap: {
    headline: 'MERGER GONE WRONG', effect: 'Both top markets swap users',
    run(s) {
      const [a, b] = ([0, 1] as PlayerId[]).map((p) => byUsers(s, (t) => t.owner === p)[0])
      if (a === undefined || b === undefined || s.tiles[a]!.users === s.tiles[b]!.users) return null
      ;[s.tiles[a]!.users, s.tiles[b]!.users] = [s.tiles[b]!.users, s.tiles[a]!.users]
      return { tiles: [a, b] }
    },
  },
} satisfies Record<string, News>

// ---------------------------------------------------------------- rules

export function canDo(s: State, a: Action): boolean {
  switch (a.type) {
    case 'pick': return (s.phase === 'pick' || s.phase === 'repick') && targets(s).includes(a.tile)
    case 'undo': return s.phase === 'push' && !s.drawn.length
    case 'push': return s.phase === 'push'
    case 'ship': return s.phase === 'push' && s.drawn.length > 0
    case 'prove': return s.phase === 'dare'
    case 'pivot': return s.phase === 'crash'
    case 'timeout': return s.phase === 'dare' || s.phase === 'crash'
  }
}

/** Pure: returns a new state plus what happened, in order, for the director to animate. */
export function apply(prev: State, action: Action): { state: State; events: GameEvent[] } {
  if (!canDo(prev, action)) return { state: prev, events: [] }
  const s = structuredClone(prev)
  const ev: GameEvent[] = []
  const me = s.players[s.active]

  switch (action.type) {
    case 'pick':
      if (s.phase === 'repick') {
        s.target = action.tile
        ev.push({ type: 'picked', tile: action.tile })
        land(s, ev)
      } else {
        s.target = action.tile
        s.phase = 'push'
        ev.push({ type: 'picked', tile: action.tile })
      }
      break
    case 'undo':
      s.target = null
      s.phase = 'pick'
      break
    case 'push':
      flip(s, ev)
      break
    case 'ship':
      ev.push({ type: 'shipping' })
      if (s.players[rival(s.active)].proves > 0) s.phase = 'dare'
      else land(s, ev)
      break
    case 'prove':
      s.players[rival(s.active)].proves--
      s.dared = true
      ev.push({ type: 'dared', by: rival(s.active) })
      flip(s, ev)
      break
    case 'pivot':
      me.pivots--
      // The crash card goes back in: the deck stays hot for whoever is next.
      s.deck = shuffle(s, [...s.deck, 'crash'])
      s.phase = 'repick'
      ev.push({ type: 'pivoted', pot: s.pot })
      if (!targets(s).length) bust(s, ev)
      break
    case 'timeout':
      if (s.phase === 'dare') land(s, ev)
      else bust(s, ev)
      break
  }
  return { state: s, events: ev }
}

function flip(s: State, ev: GameEvent[]) {
  const card = s.deck.pop()!
  s.drawn.push(card)
  if (card === 'crash') {
    ev.push({ type: 'card', card, pot: s.pot, gain: 0 })
    if (s.pot > 0 && s.players[s.active].pivots > 0) s.phase = 'crash'
    else bust(s, ev)
    return
  }
  const gain = card === 'viral' ? Math.max(RULES.minViral, s.pot) : card
  s.pot += gain
  ev.push({ type: 'card', card, pot: s.pot, gain })
  if (s.dared) {
    s.pot += RULES.proveBonus
    ev.push({ type: 'proven', pot: s.pot })
    land(s, ev)
  }
}

/** Put `pot` users from `by` onto a tile. */
function place(s: State, ev: GameEvent[], by: PlayerId, tile: number, pot: number) {
  const t = s.tiles[tile]!
  const before = t.users
  let kind: Landing
  if (t.owner === by) { kind = 'grow'; t.users += pot }
  else if (t.owner === null) { kind = 'launch'; t.owner = by; t.users = pot }
  else if (pot > t.users) { kind = 'capture'; t.owner = by; t.users = pot - t.users }
  else { kind = 'hit'; t.users -= pot; if (t.users === 0) t.owner = null }
  t.users = Math.min(RULES.cap, t.users)
  ev.push({ type: 'landed', kind, tile, by, pot, before })
  if (t.owner === by && t.perk) {
    const key = t.perk === 'pivot' ? 'pivots' : 'proves'
    s.players[by][key] = Math.min(RULES.maxTokens, s.players[by][key] + 1)
    ev.push({ type: 'perk', tile, perk: t.perk, by })
    t.perk = null
  }
}

function claimDeals(s: State, ev: GameEvent[]) {
  for (const p of [s.active, rival(s.active)])
    for (let slot = 0; slot < s.deals.length; slot++) {
      const deal = s.deals[slot]
      if (!deal || !chain(s, p, deal)) continue
      s.players[p].deals.push(deal)
      ev.push({ type: 'deal', deal, by: p, slot })
      s.deals[slot] = null
      s.deals[slot] = drawDeal(s)
    }
}

function land(s: State, ev: GameEvent[]) {
  place(s, ev, s.active, s.target!, s.pot)
  claimDeals(s, ev)
  endTurn(s, ev)
}

function bust(s: State, ev: GameEvent[]) {
  const thief = rival(s.active)
  const pot = s.pot
  ev.push({ type: 'busted', lost: pot, by: s.active })
  if (s.dared && pot > 0) {
    const tile = heistTile(s, thief)
    if (tile !== null) {
      ev.push({ type: 'heist', by: thief, tile, users: pot })
      place(s, ev, thief, tile, pot)
      claimDeals(s, ev)
    }
  }
  const me = s.players[s.active]
  me.proves = Math.min(RULES.maxTokens, me.proves + 1)
  s.crashCards = Math.min(RULES.crashCards[1], s.crashCards + 1)
  refillDeck(s)
  ev.push({ type: 'reshuffle', crashCards: s.crashCards })
  const ids = shuffle(s, Object.keys(NEWS) as NewsId[])
  for (const id of ids) {
    const hit = (NEWS[id] as News).run(s)
    if (hit) { ev.push({ type: 'news', id, ...hit }); break }
  }
  endTurn(s, ev)
}

/** Stolen pots land on the thief's market with the most room, so nobody has to name one mid-gloat. */
function heistTile(s: State, thief: PlayerId): number | null {
  const mine = owned(s, thief).sort((a, b) => s.tiles[a]!.users - s.tiles[b]!.users)
  return mine[0] ?? null
}

function endTurn(s: State, ev: GameEvent[]) {
  // The watch is on whoever leads past the goal; overtaking a unicorn puts it on you. Ties keep it where it was.
  const gap = score(s, 0) - score(s, 1)
  const leader: PlayerId = gap === 0 ? (s.watch ?? s.active) : gap > 0 ? 0 : 1
  const watch = score(s, leader) >= RULES.goal ? leader : null
  if (watch !== s.watch) { s.watch = watch; ev.push({ type: 'watch', player: watch }) }
  s.deals.forEach((d, i) => { if (!d) s.deals[i] = drawDeal(s) })
  s.active = rival(s.active)
  s.turn++
  Object.assign(s, { target: null, pot: s.headStart, headStart: 0, drawn: [], dared: false, phase: 'pick' })
  const next = s.active
  if (score(s, next) >= RULES.goal && score(s, next) > score(s, rival(next)) && s.watch === next) {
    s.winner = next
    s.phase = 'over'
    ev.push({ type: 'win', player: next })
    return
  }
  ev.push({ type: 'turn', player: next, turn: s.turn })
}
