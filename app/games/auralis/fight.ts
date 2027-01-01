import type { Rank } from './content/beasts'
import type { Gift } from './content/items'
import type { Effect, Skill, State, When, Who } from './content/skills'
import { LUCKY, through, type Stats } from './rules'

/**
 * One fight. It knows nothing about heroes or zones: two sides of actors, a clock and dice. The server runs every fight
 * with this, a browser only draws the beats that come out of it, and the tests play thousands.
 */
export const STEP = 250
export type Move = Pick<Skill, 'id' | 'name' | 'cost' | 'cast' | 'cool' | 'does' | 'glow' | 'when'> & { /** How much better than at rank one */ more?: number; /** Slow and hard: everybody sees it coming */ heavy?: boolean }
export interface Basic { name: string; power: number; secs: number; gives: number; glow: string; far: boolean }
/** In order: the first that fits and is ready. `at` is the part that "hurt" means. */
export type Rule = [move: string, when: When, at?: number]
export interface Plan {
  id: string
  name: string
  side: 0 | 1
  kind: 'hero' | 'beast' | 'pet' | 'hired'
  /** Which painting */
  art: string
  level: number
  rank?: Rank
  stats: Stats
  basic: Basic
  moves: Move[]
  rules: Rule[]
  /** Off: it only does what its player says, and strikes in between */
  auto: boolean
  regen: number
  /** A beast and a hired hero belong to somebody */
  owner?: string
  gifts?: Gift[]
  /** Potions on the belt, and when to drink by itself */
  belt?: { health: number; mana: number; at: number }
  /** Parts of their health and mana they come in with */
  from?: { health: number; mana: number }
  /** Twice as angry at half of its health */
  proud?: boolean
}
interface Lasting { state: State; until: number; /** For burning and mending: each second. For a shield: what is left. Otherwise a part. */ n: number; by: string; at: number; glow?: string }
export interface Actor extends Omit<Plan, 'from'> {
  hp: number
  mp: number
  states: Lasting[]
  /** When it can do something again, and when each move is ready */
  free: number
  ready: Record<string, number>
  cast?: { move: string; ends: number; to?: string }
  /** What its player asked for, and who they look at */
  want?: string
  focus?: string
  hate: Record<string, number>
  hits: number
  drank: number
  saved?: boolean
  angry?: boolean
}
/** What happened, for whoever watches. `t` is the clock of the fight in milliseconds. */
export type Beat = { t: number } & (
  | { k: 'cast'; a: string; m: string; to?: string; for: number; heavy?: 1 }
  | { k: 'do'; a: string; m: string; to?: string[]; mp: number }
  | { k: 'hit'; a: string; to: string; n: number; hp: number; luck?: 1; soft?: 1; glow?: string }
  | { k: 'burn'; to: string; n: number; hp: number; glow?: string }
  | { k: 'heal'; to: string; n: number; hp: number; small?: 1 }
  | { k: 'on'; to: string; s: State; for: number }
  | { k: 'off'; to: string; s: State }
  | { k: 'miss' | 'stop' | 'down' | 'up' | 'angry'; to: string }
  | { k: 'sip'; a: string; what: 'health' | 'mana'; hp: number; mp: number }
  | { k: 'join'; actor: Actor }
  | { k: 'end'; won: boolean }
)
type Loose<T> = T extends unknown ? Omit<T, 't'> : never
export interface Fight { t: number; seed: number; actors: Actor[]; beats: Beat[]; over?: 'won' | 'lost'; /** Nobody fights for ever: from here on the other side gets stronger and stronger. */ late: number }

const SIP_COOL = 12000
export const LATE = 5 * 60000

function dice(fight: Fight) {
  let x = fight.seed = (fight.seed + 0x6D2B79F5) | 0
  x = Math.imul(x ^ (x >>> 15), x | 1)
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296
}
function actor({ from, ...plan }: Plan, t: number): Actor {
  // Nobody starts at exactly the same moment.
  return { ...plan, hp: Math.max(1, Math.round(plan.stats.health * (from?.health ?? 1))), mp: plan.stats.mana * (from?.mana ?? 1), states: [], free: t + 400 + (plan.side ? 900 : 0) / (1 + Math.max(0, plan.stats.haste)), ready: Object.fromEntries(plan.moves.filter(move => plan.side && move.cool).map(move => [move.id, t + 2500 + move.cool * 300])), hate: {}, hits: 0, drank: -SIP_COOL }
}
export const begin = (plans: Plan[], seed: number): Fight => ({ t: 0, seed: seed | 0, actors: plans.map(plan => actor(plan, 0)), beats: [], late: LATE })
export const up = (one: Actor) => one.hp > 0
const state = (one: Actor, state: State) => one.states.find(other => other.state === state)
const sum = (one: Actor, state: State) => one.states.reduce((all, other) => other.state === state ? all + other.n : all, 0)
const say = (fight: Fight, beat: Loose<Beat>) => void fight.beats.push({ t: fight.t, ...beat } as Beat)
const allies = (fight: Fight, one: Actor) => fight.actors.filter(other => other.side === one.side && up(other))
const foes = (fight: Fight, one: Actor) => fight.actors.filter(other => other.side !== one.side && up(other))
export const speed = (one: Actor) => Math.max(0.4, 1 + one.stats.haste + sum(one, 'haste') - sum(one, 'slow'))
const part = (one: Actor) => one.hp / one.stats.health

/** Somebody comes to help. The other side doesn't get weaker for it: `harder` says how much more health they have now. */
export function join(fight: Fight, plans: Plan[], harder = 1, fiercer = 1) {
  if (fight.over) return
  for (const one of fight.actors) if (one.side === 1 && up(one)) {
    one.stats = { ...one.stats, health: Math.round(one.stats.health * harder), attack: one.stats.attack * fiercer }
    one.hp = Math.round(one.hp * harder)
  }
  for (const plan of plans) {
    const one = actor(plan, fight.t)
    fight.actors.push(one)
    say(fight, { k: 'join', actor: one })
  }
}
/** What a player asks for: a move by name, `health` or `mana` for a potion. It happens as soon as it can. */
export function ask(fight: Fight, id: string, want: string) {
  const one = fight.actors.find(one => one.id === id)
  if (one && up(one) && (want === 'health' || want === 'mana' || one.moves.some(move => move.id === want))) one.want = want
}
export function aim(fight: Fight, id: string, to: string) {
  const one = fight.actors.find(one => one.id === id)
  if (one && fight.actors.some(other => other.id === to && other.side !== one.side)) one.focus = to
}

function target(fight: Fight, one: Actor): Actor | undefined {
  const others = foes(fight, one)
  const taunted = state(one, 'taunt'), loud = taunted && others.find(other => other.id === taunted.by)
  if (loud) return loud
  const focus = one.focus ?? (one.owner && fight.actors.find(other => other.id === one.owner)?.focus)
  const chosen = focus && others.find(other => other.id === focus)
  if (chosen) return chosen
  if (one.side === 1) return others.reduce<Actor | undefined>((best, other) => !best || (one.hate[other.id] ?? 0) > (one.hate[best.id] ?? 0) ? other : best, undefined)
  return others.reduce<Actor | undefined>((best, other) => !best || other.hp < best.hp ? other : best, undefined)
}
const low = (fight: Fight, one: Actor) => allies(fight, one).reduce((worst, other) => part(other) < part(worst) ? other : worst, one)
function whom(fight: Fight, one: Actor, who: Who, to?: Actor): Actor[] {
  if (who === 'self') return [one]
  if (who === 'foe') return to && up(to) ? [to] : []
  if (who === 'foes') return foes(fight, one)
  if (who === 'low') return [low(fight, one)]
  if (who === 'all') return allies(fight, one)
  return allies(fight, one).filter(other => other.owner === one.id && other.kind === 'pet')
}
function hate(whose: Actor, who: string, n: number) {
  whose.hate[who] = (whose.hate[who] ?? 0) + n
}
function on(fight: Fight, by: Actor, to: Actor, what: State, n: number, secs: number, glow?: string) {
  // A champion shakes off a stun twice as fast; otherwise four friends could hold it for ever.
  const long = what === 'stun' && (to.rank === 'champion' || to.rank === 'world') ? secs * 0.5 : secs
  const old = to.states.find(other => other.state === what && (what === 'burn' ? other.by === by.id && other.glow === glow : true))
  const fresh: Lasting = { state: what, until: fight.t + long * 1000, n: what === 'burn' || what === 'mend' ? n / secs : n, by: by.id, at: fight.t + 1000, glow }
  if (old) {
    // The better of the two stays.
    if (old.n > fresh.n && what !== 'stun' && what !== 'taunt') old.until = Math.max(old.until, fight.t + long * 500)
    else Object.assign(old, fresh, { until: Math.max(old.until, fresh.until) })
  } else to.states.push(fresh)
  if (what === 'stun' && to.cast) {
    delete to.cast
    to.free = fight.t
    say(fight, { k: 'stop', to: to.id })
  }
  say(fight, { k: 'on', to: to.id, s: what, for: long * 1000 })
}
function fall(fight: Fight, one: Actor) {
  if (one.gifts?.includes('lantern') && !one.saved) {
    one.saved = true
    one.hp = Math.round(one.stats.health * 0.2)
    return say(fight, { k: 'up', to: one.id })
  }
  one.hp = 0
  one.states = []
  delete one.cast
  say(fight, { k: 'down', to: one.id })
}
/** Whatever gets through goes off its health. What shields catch is gone. */
function wound(fight: Fight, one: Actor, n: number) {
  let left = n
  for (const shield of one.states) if (shield.state === 'shield' && left > 0) {
    const caught = Math.min(shield.n, left)
    shield.n -= caught
    left -= caught
  }
  if (one.states.some(other => other.state === 'shield' && other.n <= 0)) {
    one.states = one.states.filter(other => other.state !== 'shield' || other.n > 0)
    say(fight, { k: 'off', to: one.id, s: 'shield' })
  }
  one.hp = Math.max(0, one.hp - Math.round(left))
  return Math.round(left)
}
function heal(fight: Fight, by: Actor | undefined, to: Actor, n: number, small = false) {
  const before = to.hp
  to.hp = Math.min(Math.round(to.stats.health), to.hp + Math.round(n))
  if (to.hp === before) return
  say(fight, { k: 'heal', to: to.id, n: to.hp - before, hp: to.hp, ...small && { small: 1 as const } })
  if (by) for (const other of foes(fight, by)) hate(other, by.id, (to.hp - before) * 0.35)
}
function strike(fight: Fight, one: Actor, to: Actor, power: number, { finish = 1, drain = 0, glow }: { finish?: number; drain?: number; glow?: string } = {}) {
  if (!up(to) || !up(one)) return
  if (state(to, 'dodge')) return say(fight, { k: 'miss', to: to.id })
  const gifts = one.gifts ?? [], lucky = dice(fight) < one.stats.luck, weak = part(to)
  let n = one.stats.attack * power * (0.9 + 0.2 * dice(fight)) * through(to.stats.armour, one.level)
  n *= (1 + sum(one, 'might')) * (1 - Math.min(0.6, sum(one, 'weak'))) * (1 + sum(to, 'open'))
  if (lucky) n *= LUCKY
  if (weak < 0.35) n *= finish
  if (gifts.includes('burrow')) n *= 1 + 0.3 * (1 - weak)
  if (fight.t > fight.late && one.side === 1) n *= 1 + (fight.t - fight.late) / 20000
  one.hits++
  const twice = gifts.includes('thunder') && one.hits % 5 === 0
  const shielded = !!state(to, 'shield'), took = wound(fight, to, twice ? n * 1.8 : n)
  say(fight, { k: 'hit', a: one.id, to: to.id, n: took, hp: to.hp, ...lucky && { luck: 1 as const }, ...shielded && took < n * 0.5 && { soft: 1 as const }, ...glow && { glow } })
  hate(to, one.id, n * (one.kind === 'hero' && one.stats.armour > one.stats.health * 0.07 ? 1.6 : one.kind === 'pet' ? 0.7 : 1))
  if (drain) heal(fight, undefined, one, took * drain)
  if (up(to)) {
    if (lucky && gifts.includes('sunfire')) on(fight, one, to, 'burn', one.stats.attack * 0.8, 4, '#ffb03a')
    if (to.gifts?.includes('winter')) on(fight, to, one, 'slow', 0.2, 3)
  } else fall(fight, to)
  const thorns = sum(to, 'thorns')
  if (thorns && up(one)) {
    const back = wound(fight, one, n * thorns)
    say(fight, { k: 'hit', a: to.id, to: one.id, n: back, hp: one.hp, soft: 1, glow: '#9fd45a' })
    if (!up(one)) fall(fight, one)
  }
  if (to.proud && !to.angry && up(to) && part(to) < 0.5) {
    to.angry = true
    to.states.push({ state: 'might', until: Infinity, n: 0.2, by: to.id, at: 0 }, { state: 'haste', until: Infinity, n: 0.12, by: to.id, at: 0 })
    say(fight, { k: 'angry', to: to.id })
  }
}
function effect(fight: Fight, one: Actor, move: Move, what: Effect, to?: Actor) {
  const more = move.more ?? 1, might = one.stats.attack * (1 + sum(one, 'might'))
  for (const other of whom(fight, one, what.who, to)) {
    if (what.do === 'hit') for (let i = 0; i < (what.times ?? 1); i++) strike(fight, one, other, what.power * more, { finish: what.finish, drain: what.drain, glow: move.glow })
    else if (what.do === 'heal') heal(fight, one, other, might * what.power * more)
    else if (what.do === 'rush') strikeWith(fight, other, what.power * more)
    else if (what.do === 'mana') other.mp = Math.min(other.stats.mana, other.mp + what.power)
    else if (what.do === 'clean') {
      for (const bad of ['burn', 'slow', 'weak', 'open', 'stun'] as const) if (state(other, bad)) {
        other.states = other.states.filter(one => one.state !== bad)
        say(fight, { k: 'off', to: other.id, s: bad })
      }
    } else if ('secs' in what && up(other)) {
      if (state(other, 'dodge') && what.who.startsWith('foe')) continue
      const big = what.do === 'burn' || what.do === 'mend' || what.do === 'shield'
      on(fight, one, other, what.do, big ? might * what.power * more * (what.do === 'burn' ? through(other.stats.armour * 0.5, one.level) : 1) : what.power, what.secs, what.do === 'burn' ? move.glow : undefined)
      if (what.do === 'burn') hate(other, one.id, might * what.power * 0.5)
      if (what.do === 'taunt') other.hate[one.id] = Math.max(...Object.values(other.hate), 0) * 1.2 + 1
    }
  }
}
function strikeWith(fight: Fight, one: Actor, power: number) {
  const to = target(fight, one)
  if (!to) return
  say(fight, { k: 'do', a: one.id, m: '', to: [to.id], mp: Math.round(one.mp) })
  strike(fight, one, to, power, { glow: '#ffcf7a' })
}
/** After a move you need a moment. */
const BREATH = 550
function use(fight: Fight, one: Actor, move: Move, to?: Actor) {
  one.mp -= move.cost
  one.ready[move.id] = fight.t + move.cool * 1000 * (one.gifts?.includes('ninth') ? 0.8 : 1)
  one.free = fight.t + BREATH / speed(one)
  say(fight, { k: 'do', a: one.id, m: move.id, to: [...new Set(move.does.flatMap(what => whom(fight, one, what.who, to)).map(other => other.id))], mp: Math.round(one.mp) })
  for (const what of move.does) effect(fight, one, move, what, to)
}
function start(fight: Fight, one: Actor, move: Move) {
  const to = target(fight, one)
  if (!move.cast) return use(fight, one, move, to)
  const long = Math.round(move.cast * 1000 / speed(one))
  one.cast = { move: move.id, ends: fight.t + long, to: to?.id }
  say(fight, { k: 'cast', a: one.id, m: move.id, to: to?.id, for: long, ...move.heavy && { heavy: 1 as const } })
}
export const can = (fight: Pick<Fight, 't'>, one: Actor, move: Move) => one.mp >= move.cost && fight.t >= (one.ready[move.id] ?? 0)
/** Does this rule ask for its move now? */
function fits(fight: Fight, one: Actor, [id, when, at = 0.55]: Rule): Move | undefined {
  const move = one.moves.find(move => move.id === id)
  if (!move || when === 'never' || !can(fight, one, move)) return
  const to = target(fight, one)
  if (when === 'always') return move
  if (when === 'rich') return one.mp > one.stats.mana * 0.7 ? move : undefined
  if (when === 'crowd') return foes(fight, one).length > 1 || one.mp > one.stats.mana * 0.85 ? move : undefined
  if (when === 'foe-low') return to && part(to) < 0.35 ? move : undefined
  if (when === 'foe-high') return to && part(to) > (to.rank === 'champion' || to.rank === 'world' ? 0.1 : 0.45) ? move : undefined
  const who = move.does[0]!.who, hurt = who === 'self' ? one : who === 'beasts' ? whom(fight, one, 'beasts').find(other => part(other) < at) ?? one : low(fight, one)
  return part(hurt) < at || (who !== 'self' && allies(fight, one).filter(other => part(other) < at + 0.15).length > 2) ? move : undefined
}
function sip(fight: Fight, one: Actor, what: 'health' | 'mana') {
  const { belt } = one
  if (!belt?.[what] || fight.t - one.drank < SIP_COOL) return false
  belt[what]--
  one.drank = fight.t
  if (what === 'health') one.hp = Math.min(Math.round(one.stats.health), one.hp + Math.round(one.stats.health * 0.4))
  else one.mp = Math.min(one.stats.mana, one.mp + one.stats.mana * 0.5)
  say(fight, { k: 'sip', a: one.id, what, hp: one.hp, mp: Math.round(one.mp) })
  return true
}
function turn(fight: Fight, one: Actor) {
  const { want } = one
  if (want === 'health' || want === 'mana') {
    delete one.want
    sip(fight, one, want)
  } else if (want) {
    const move = one.moves.find(move => move.id === want)
    if (move && can(fight, one, move)) {
      delete one.want
      return start(fight, one, move)
    }
    // Asked for a little too early: remember it for a moment. Otherwise it's forgotten.
    if (!move || fight.t < (one.ready[move.id] ?? 0) - 1500) delete one.want
  }
  if (one.auto) {
    if (one.belt && part(one) < one.belt.at) sip(fight, one, 'health')
    else if (one.belt && one.mp < 15 && one.belt.at > 0) sip(fight, one, 'mana')
    for (const rule of one.rules) {
      const move = fits(fight, one, rule)
      if (move) return start(fight, one, move)
    }
  }
  const to = target(fight, one)
  if (!to) return
  const { basic } = one
  one.free = fight.t + basic.secs * 1000 / speed(one)
  one.mp = Math.min(one.stats.mana, one.mp + basic.gives)
  say(fight, { k: 'do', a: one.id, m: '', to: [to.id], mp: Math.round(one.mp) })
  strike(fight, one, to, basic.power, { glow: basic.glow })
}
function pass(fight: Fight, one: Actor) {
  one.mp = Math.min(one.stats.mana, one.mp + one.regen * STEP / 1000)
  for (const lasting of [...one.states]) {
    if ((lasting.state === 'burn' || lasting.state === 'mend') && fight.t >= lasting.at && fight.t <= lasting.until + STEP) {
      lasting.at += 1000
      if (lasting.state === 'mend') heal(fight, undefined, one, lasting.n, true)
      else {
        const n = wound(fight, one, lasting.n * (1 + sum(one, 'open')))
        say(fight, { k: 'burn', to: one.id, n, hp: one.hp, ...lasting.glow && { glow: lasting.glow } })
        if (!up(one)) return fall(fight, one)
      }
    }
    if (fight.t >= lasting.until && one.states.includes(lasting)) {
      one.states = one.states.filter(other => other !== lasting)
      say(fight, { k: 'off', to: one.id, s: lasting.state })
    }
  }
  if (one.gifts && fight.t % 1000 === 0) {
    if (one.gifts.includes('regrowth')) heal(fight, undefined, one, one.stats.health * 0.008, true)
    if (one.gifts.includes('tides') && fight.t % 10000 === 0) {
      if (fight.t % 20000) heal(fight, undefined, one, one.stats.health * 0.08)
      else one.mp = Math.min(one.stats.mana, one.mp + 20)
    }
  }
}
/** A quarter of a second. Everything that happened is added to `beats`; whoever sends them empties the list. */
export function step(fight: Fight) {
  if (fight.over) return
  fight.t += STEP
  for (const one of [...fight.actors]) {
    if (!up(one)) continue
    pass(fight, one)
    if (!up(one) || state(one, 'stun')) continue
    if (one.cast) {
      if (fight.t < one.cast.ends) continue
      const move = one.moves.find(move => move.id === one.cast!.move)!, aimed = fight.actors.find(other => other.id === one.cast!.to)
      delete one.cast
      use(fight, one, move, aimed && up(aimed) ? aimed : target(fight, one))
    } else if (fight.t >= one.free) turn(fight, one)
  }
  const won = !fight.actors.some(one => one.side === 1 && up(one))
  // The heroes lose when the last hero is down; a beast alone doesn't carry on.
  if (won || !fight.actors.some(one => one.side === 0 && one.kind === 'hero' && up(one))) {
    fight.over = won ? 'won' : 'lost'
    say(fight, { k: 'end', won })
  }
}
/** The whole fight at once, for the tests and for time away */
export function play(fight: Fight, most = 15 * 60000) {
  while (!fight.over && fight.t < most) {
    step(fight)
    fight.beats.length = 0
  }
  return fight
}
