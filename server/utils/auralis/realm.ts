import { randomUUID } from 'node:crypto'
import { timeAway } from '../../../app/games/auralis/away'
import { WORLD_BOSSES, beastOf, type Beast } from '../../../app/games/auralis/content/beasts'
import { CLASS_NAMES } from '../../../app/games/auralis/content/skills'
import { SHELVES, SLOTS, fits, gearOf, itemOf, piecesOf, type ClassId, type Gear } from '../../../app/games/auralis/content/items'
import { CHARTS, placesToFind, type Chart } from '../../../app/games/auralis/content/places'
import { zoneOf, isZone, type ZoneId } from '../../../app/games/auralis/content/zones'
import { accept, finish, happened } from '../../../app/games/auralis/errands'
import { STEP, aim, ask as want, begin, join, step, type Fight, type Plan } from '../../../app/games/auralis/fight'
import {
  best, born, bond, choose, doff, fall, feed, find, give, hiredPlans, learn, make, petsFor, planFor, pagesOf, powerOf, put, scrap, sell, setBar, statsFor, teach, train, upgrade, wear, wildFor, win, WHENS,
  type Hero, type HiredHero, type Loot
} from '../../../app/games/auralis/hero'
import { REGULARS, diceOf, homeOf, regular } from '../../../app/games/auralis/regulars'
import { alongPath, cellsAlong, far, lengthOf, netOf, placeAt, route, type At, type Net } from '../../../app/games/auralis/roads'
import {
  BOSS, CLAN, DUELS, HIRE, HIRED_COUNTS, LAUREL_SHOP, MARKET, NODE_REST, PAIR, PARTY, REST, TOP, WALK, clanGain, clanLevel, clanNext, crowd, forgetPrice, goldFor, grow, opens, priceOf, rarity, xpFor, type Piece, type Stats
} from '../../../app/games/auralis/rules'
import { MOODS, PHRASES, type Ask, type ClanView, type FightKind, type ForHire, type Mate, type News, type Other, type Rival, type Walk } from '../../../app/games/auralis/talk'
import { publicName } from '../names'
import { seal, unseal } from './seal'
import type { ClanBook, Copy, Kept, Letter, Store } from './store'

/**
 * The world of Auralis, for everybody who is in it. It walks the heroes over the maps, runs every fight, and keeps what they
 * have. A browser only says what somebody wants. Nothing here knows about sockets, so the tests can live in it too.
 */
export interface Line { send: (news: News) => void; close: () => void }
type Then = { do: 'hunt'; beast: string; once?: boolean } | { do: 'gather'; place: string } | { do: 'travel'; to: ZoneId }
interface Player {
  id: string
  line?: Line
  /** Nobody for a guest */
  account?: number
  hero: Hero
  lease: string
  /** What the browser has of the hero, by part */
  sent: Map<string, string>
  dirty: boolean
  urgent?: boolean
  /** Last time they did something, and when the line went */
  heard: number
  left?: number
  walk?: Walk
  lit: number
  then?: Then
  hunt?: string
  gather?: { place: string; until: number }
  next: number
  battle?: Battle
  /** In step with the leader of their party */
  follow: boolean
  party?: Party
  /** The party they came in with from an older version */
  was?: string
  asked: Map<string, { what: 'party' | 'dare'; until: number }>
  said: number
  clan?: { id: number; name: string; level: number; crest: number }
  /** Points for the clan that aren't written down yet */
  work: number
  /** Whatever needs the database goes one by one for each player: how many wait, and the last of them */
  waits: number
  last: Promise<unknown>
  bell?: boolean
  rivals?: Rival[]
}
interface Party { id: string; people: Player[] }
interface Seat { player: Player; side: 0 | 1; /** What hung on their belt when it began */ belt?: { health: number; mana: number } }
interface Battle { id: string; kind: FightKind; zone: ZoneId; beast?: Beast; level: number; pair: boolean; lair: boolean; fight: Fight; clock: number; seats: Map<string, Seat>; heroes: number; rival?: Rival; hired: boolean; over?: number }

const SECOND = 1000, MINUTE = 60 * SECOND
/** A line that broke gets this long to come back before the hero goes home */
const GRACE = 45 * SECOND
/** After the world moved, a party has this long to find each other */
const REUNION = 3 * MINUTE
/** Without a word for this long, somebody is asleep: their hero hunts on as if they were away. */
const ASLEEP = 30 * MINUTE
const AGAIN = 3 * MINUTE
const SHOWN = 60
const PARTS = (hero: Hero) => Object.keys(hero) as (keyof Hero)[]
/** These change all the time; the browser hears them in other ways. */
const QUIET = new Set<keyof Hero>(['hp', 'mp', 'at', 'saved', 'tally', 'waited', 'next', 'hunt', 'mates'])
const nets = new Map<ZoneId, { chart: Chart; net: Net }>()
const mapOf = (zone: ZoneId) => {
  let map = nets.get(zone)
  if (!map) nets.set(zone, map = { chart: CHARTS[zone]!, net: netOf(CHARTS[zone]!) })
  return map
}
const isClass = (who: unknown): who is ClassId => typeof who === 'string' && Object.hasOwn(CLASS_NAMES, who)
export const START: At = [0.47, 0.7]
/** Where people arrive in town: around the well, so nobody stands on somebody else */
const SQUARE: At[] = [START, [0.61, 0.645], [0.4, 0.61], [0.57, 0.48], [0.42, 0.5], [0.63, 0.55], [0.49, 0.46], [0.5, 0.79]]
const campOf = (zone: ZoneId): At => zone === 'town' ? START : placeAt(mapOf(zone).chart, zone + ':camp')!.at
const scaled = (plan: Plan, as: number): Plan => {
  const size = grow(as) / grow(plan.level), stats: Stats = { ...plan.stats, attack: plan.stats.attack * size, health: Math.round(plan.stats.health * size), armour: plan.stats.armour * size }
  return { ...plan, level: as, stats }
}
export const weekOf = (now: number) => {
  const day = new Date(now), monday = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() - (day.getUTCDay() + 6) % 7))
  return monday.toISOString().slice(0, 10)
}
const today = (now: number) => new Date(now).toISOString().slice(0, 10)
/** What a clan does together in a week: so many points, by how many they are */
export const TASK = 1500
/** More than this waiting for the database is only somebody who keeps pressing. */
const WAITS = 4
/** Takes back what somebody was just given. Says false when it isn't all there any more. */
function undone(hero: Hero, gold: number, pieces: Piece[], items: [id: string, n: number][]) {
  const all: Record<string, number> = {}
  for (const [id, n] of items) all[id] = (all[id] ?? 0) + n
  if (hero.gold < gold || pieces.some(piece => !hero.bag.includes(piece)) || Object.entries(all).some(([id, n]) => (hero.stock[id] ?? 0) < n)) return false
  hero.gold -= gold
  hero.bag = hero.bag.filter(piece => !pieces.includes(piece))
  for (const [id, n] of Object.entries(all)) give(hero, id, -n)
  return true
}

export class Realm {
  players = new Map<string, Player>()
  battles = new Map<string, Battle>()
  /** By account and class, or by the tag of a guest's hero */
  private byAccount = new Map<string, Player>()
  /** Who went, and isn't written down yet. While the database is away they wait here. */
  private leaving = new Map<string, Player>()
  /** Work for a clan that isn't written down, from who went or from when the database was away */
  private owed: { account: number; clan: number; n: number }[] = []
  private closing = false
  private changed = new Map<ZoneId, { now: Set<Player>; gone: Set<string> }>()
  private turn = 0
  private copies: Copy[] = []
  private copiesAt = -Infinity
  private bell?: { boss: Beast; zone: ZoneId; starts: number; rang: boolean; battles: Battle[] }
  private rang = 0
  private saved = 0
  private swept = 0
  private minutes = 0
  private now: () => number
  private roll: () => number
  constructor(private store: Store, { now = Date.now, roll = Math.random }: { now?: () => number; roll?: () => number } = {}) {
    this.now = now
    this.roll = roll
  }

  // Coming and going
  /** Somebody at the door: which heroes do they have? */
  async hello(line: Line, account: { id: number; name: string } | undefined, sealed?: string) {
    const own = unseal(sealed), mine = own && { ...this.summary(own), guest: 1 as const }
    if (!account) return line.send({ t: 'heroes', list: mine ? [mine] : [] })
    const list = await this.store.list(account.id)
    if (!list) return line.send({ t: 'heroes', list: [], account: account.name, shut: 1 })
    // Who plays right now is further than what was last written down.
    const heroes = list.map(hero => (this.byAccount.get(`${account.id}:${hero.who}`) ?? this.leaving.get(`${account.id}:${hero.who}`))?.hero ?? hero)
    line.send({ t: 'heroes', account: account.name, list: [...heroes.map(hero => this.summary(hero)), ...mine && !list.some(hero => hero.who === own.who) ? [mine] : []] })
  }
  private summary = (hero: Hero) => ({ who: hero.who, look: hero.look, name: hero.name, level: hero.level, zone: hero.zone, power: powerOf(statsFor(hero)), seconds: hero.tally.seconds })

  /** Opens a hero, or makes a new one. Gives the id of the player, or nothing when the line was told why not. */
  async enter(line: Line, account: { id: number; name: string } | undefined, ask: Extract<Ask, { do: 'enter' }>): Promise<string | undefined> {
    const { who } = ask, now = this.now()
    if (!isClass(who)) return
    if (this.closing) return void line.send({ t: 'gone', why: 'moved' })
    const missing = () => {
      line.send({ t: 'note', text: 'That hero isn’t here.', bad: 1 })
      return this.hello(line, account, ask.sealed).then(() => undefined)
    }
    const own = unseal(ask.sealed), guest = own?.who === who ? own : undefined
    const known = (hero?: Hero) => account ? `${account.id}:${who}` : hero?.tag, here = this.byAccount.get(known(guest) ?? '')
    if (here) return this.back(here, line)
    const look = ask.look === 'f' ? 'f' : 'm'
    let hero: Hero, lease = ''
    if (account) {
      // Their last visit isn't written down yet, and it can't be read as long as it isn't.
      const last = this.leaving.get(`${account.id}:${who}`)
      if (last) await this.write([last])
      if (this.leaving.has(`${account.id}:${who}`)) return void line.send({ t: 'gone', why: 'shut' })
      lease = randomUUID()
      const tag = guest?.tag, fresh = (guest?: Hero) => () => {
        // A guest who made an account takes their hero along. What they found stays theirs, so it can't be sold.
        const hero = guest ?? born(who, look, account.name, now)
        hero.name = account.name
        delete hero.tag
        for (const piece of [...hero.bag, ...Object.values(hero.worn)]) if (piece) piece.b = 1
        return hero
      }
      let got = await this.store.lease(account.id, who, lease, guest || ask.look ? fresh(guest) : undefined, tag)
      if (got === 'used') {
        // It moved into an account before, this one or another. The browser can let go of it.
        line.send({ t: 'sealed', data: '' })
        ask = { ...ask, sealed: undefined }
        got = ask.look ? await this.store.lease(account.id, who, lease, fresh()) : 'none'
      }
      if (!got) return void line.send({ t: 'gone', why: 'shut' })
      if (got === 'none' || got === 'used') return missing()
      hero = got
      // It's in the account now, so the browser lets go of it. Otherwise somebody plays a copy that can never move in.
      if (got === guest) line.send({ t: 'sealed', data: '' })
    } else if (guest) hero = guest
    else if (ask.look) hero = born(who, look, publicName(ask.name), now)
    else return missing()
    if (!account) hero.tag ??= randomUUID()
    const key = known(hero)
    if (this.players.size >= 400) return void line.send({ t: 'gone', why: 'full' })
    const player: Player = { id: 'h' + randomUUID().slice(0, 8), line, account: account?.id, hero, lease, sent: new Map(), dirty: true, urgent: !account && !guest, heard: now, lit: 0, next: 0, follow: true, asked: new Map(), said: 0, work: 0, waits: 0, last: Promise.resolve() }
    // Two tabs at the same moment: the first one in has it, and the second one's lease is the one that counts.
    const other = this.byAccount.get(key ?? '')
    if (other) {
      other.lease = lease
      return this.back(other, line)
    }
    this.players.set(player.id, player)
    if (key) this.byAccount.set(key, player)
    if (!CHARTS[hero.zone]) [hero.zone, hero.at] = ['town', this.arrival()]
    if (!hero.at[0]) hero.at = this.arrival()
    if (hero.zone !== 'town' && !hero.seen[hero.zone]?.length) this.light(player, cellsAlong([hero.at]))
    const { hunt } = hero, report = timeAway(hero, now, this.roll)
    this.reunite(player, now)
    this.welcome(player)
    if (report) player.line?.send({ t: 'away', report })
    // A reload, or a new version of the site: go on where you were.
    else if (hunt && beastOf(hunt.beast)?.zone === hero.zone) this.hunt(player, hunt.beast)
    void this.letters([player])
    void this.clanOf(player)
    this.show(player)
    this.save([player])
    return player.id
  }
  /** Another tab, or a line that came back */
  private back(player: Player, line: Line) {
    if (player.line && player.line !== line) player.line.send({ t: 'gone', why: 'elsewhere' })
    player.line?.close()
    player.line = line
    player.left = undefined
    player.heard = this.now()
    this.welcome(player)
    return player.id
  }
  private welcome(player: Player) {
    const { hero } = player
    player.sent.clear()
    for (const part of PARTS(hero)) player.sent.set(part, JSON.stringify(hero[part]))
    player.line?.send({ t: 'in', you: player.id, now: this.now(), hero, ...!player.account && { guest: 1 as const } })
    player.line?.send({ t: 'around', all: 1, people: this.others(player) })
    if (player.battle) this.tellFight(player.battle, player)
    this.tellParty(player.party)
    this.tellBell(player)
    this.state(player)
  }
  /** The line broke. The hero waits a moment before going home. */
  lost(id: string, line: Line) {
    const player = this.players.get(id)
    if (!player || player.line !== line) return
    player.line = undefined
    player.left = this.now()
    this.tellParty(player.party)
  }
  private out(player: Player) {
    const { hero } = player
    if (player.hunt && !hero.hunt) hero.hunt = { beast: player.hunt, since: player.left ?? this.now() }
    this.settle(player)
    if (player.battle) this.leaveFight(player)
    if (player.work && player.clan && player.account) this.owed.push({ account: player.account, clan: player.clan.id, n: player.work })
    this.part(player)
    this.players.delete(player.id)
    this.byAccount.delete(player.account ? `${player.account}:${hero.who}` : hero.tag ?? '')
    this.changes(hero.zone).now.delete(player)
    this.changes(hero.zone).gone.add(player.id)
  }
  /**
   * Everybody goes, because this server stops or a newer one took over. Says false when they couldn't be written down: then
   * everybody stays, and nobody lost anything. A server that stops anyway (`now`) doesn't wait for that.
   */
  async close({ now = false } = {}) {
    this.closing = true
    try {
      await Promise.all([...this.players.values()].map(player => player.last))
      if (!await this.write([...this.leaving.values(), ...this.players.values()]) && !now) return false
      const all = [...this.players.values()]
      const at = this.now()
      for (const { hero, party, follow } of all) if (party) hero.mates = { party: party.id, at, ...party.people[0]!.hero === hero && { leads: 1 }, ...follow && { follows: 1 } }
      for (const player of all) this.out(player)
      await this.write(all)
      for (const { line } of all) {
        line?.send({ t: 'gone', why: 'moved' })
        line?.close()
      }
      return true
    } finally {
      this.closing = false
    }
  }
  /** Is there anything to do? Otherwise the clock can stop. */
  get awake() {
    return this.players.size + this.leaving.size > 0
  }
  /** Sends somebody out of the world. Their hero goes home at the next beat. */
  dismiss(id: string, why: 'asleep' | 'out', line?: Line) {
    const player = this.players.get(id)
    // Another screen has this hero by now, and nothing is wrong with that one.
    if (!player || line && player.line !== line) return
    player.line?.send({ t: 'gone', why })
    player.line?.close()
    player.line = undefined
    player.left = this.now() - GRACE - 1
  }
  /** What is written down is right, and what we have here isn't. */
  private reset(player: Player) {
    if (this.players.has(player.id)) this.out(player)
    this.leaving.delete(`${player.account}:${player.hero.who}`)
    player.line?.send({ t: 'gone', why: 'shut' })
    player.line?.close()
  }
  async forget(account: number, who: ClassId) {
    if (!isClass(who)) return false
    const key = `${account}:${who}`, here = this.byAccount.get(key)
    if (here) {
      here.line?.send({ t: 'gone', why: 'elsewhere' })
      here.line?.close()
      this.out(here)
      this.leaving.set(key, here)
    }
    const gone = await this.store.drop(account, who)
    if (gone) this.leaving.delete(key)
    return gone
  }

  // What the browser knows
  /** Sends the parts of the hero that changed. */
  private sync(player: Player) {
    const { hero, sent, line } = player, part: Partial<Hero> = {}, gone: (keyof Hero)[] = []
    player.dirty = true
    if (!line) return
    for (const key of PARTS(hero)) {
      if (QUIET.has(key)) continue
      const text = JSON.stringify(hero[key])
      if (sent.get(key) === text) continue
      if (text === undefined) gone.push(key)
      else {
        sent.set(key, text)
        Object.assign(part, { [key]: hero[key] })
      }
    }
    for (const key of sent.keys()) if (!(key in hero) || hero[key as keyof Hero] === undefined) {
      sent.delete(key)
      gone.push(key as keyof Hero)
    }
    if (Object.keys(part).length || gone.length) line.send({ t: 'hero', part, ...gone.length && { gone } })
    if (part.level) this.tellParty(player.party)
  }
  private note(player: Player, text: string, bad = false) {
    player.line?.send({ t: 'note', text, ...bad && { bad: 1 as const } })
  }
  private doing = (player: Player) => player.battle ? 'fight' as const : player.gather ? 'gather' as const : player.walk ? 'walk' as const : player.hunt ? 'rest' as const : 'idle' as const
  private state(player: Player) {
    const { hero } = player, until = player.gather?.until ?? (player.hunt && !player.battle && !player.walk ? Math.max(player.next, this.now() + Math.max(0, 0.75 - hero.hp) / REST * SECOND) : undefined)
    player.line?.send({ t: 'state', doing: this.doing(player), ...player.hunt && { hunt: player.hunt }, ...until && { until }, hp: hero.hp, mp: hero.mp, at: hero.at, now: this.now() })
  }

  // Everybody on the map
  private changes(zone: ZoneId) {
    let change = this.changed.get(zone)
    if (!change) this.changed.set(zone, change = { now: new Set(), gone: new Set() })
    return change
  }
  /** Others see this at the next beat. */
  private show(player: Player) {
    this.changes(player.hero.zone).now.add(player)
  }
  private other = (player: Player): Other => {
    const { hero, walk, battle, clan, party } = player
    return { id: player.id, name: hero.name, who: hero.who, look: hero.look, level: hero.level, at: hero.at, ...walk && { walk }, ...battle && { fight: battle.id }, ...hero.title && { title: hero.title }, ...clan && { clan: clan.name }, ...hero.side[0] && { pet: hero.side[0] }, ...party && { party: party.id } }
  }
  private inZone = (zone: ZoneId) => [...this.players.values()].filter(player => player.hero.zone === zone)
  private others = (player: Player) => this.inZone(player.hero.zone).filter(other => other !== player).slice(0, SHOWN).map(this.other)
  private tellZones() {
    for (const [zone, { now, gone }] of this.changed) {
      this.changed.delete(zone)
      if (!now.size && !gone.size) continue
      const rows = [...now].filter(player => this.players.has(player.id) && player.hero.zone === zone).map(this.other)
      for (const player of this.inZone(zone)) if (player.line) {
        const people = rows.filter(row => row.id !== player.id)
        if (people.length || gone.size) player.line.send({ t: 'around', people: people.slice(0, SHOWN), ...gone.size && { gone: [...gone] } })
      }
    }
  }

  // Walking
  /** Where somebody is now, halfway a walk too */
  private settle(player: Player, now = this.now()) {
    const { walk, hero } = player
    if (!walk) return
    const all = lengthOf(walk.path), gone = Math.min(1, walk.long ? (now - walk.since) / walk.long : 1) * all
    hero.at = alongPath(walk.path, gone).map(n => Math.round(n * 10000) / 10000) as At
    this.light(player, cellsAlong(walk.path, player.lit, gone))
    player.lit = gone
    this.pass(player)
  }
  private light(player: Player, cells: number[]) {
    const { hero } = player
    if (hero.zone === 'town') return
    const seen = hero.seen[hero.zone] ??= [], fresh = cells.filter(cell => !seen.includes(cell))
    if (fresh.length) seen.push(...fresh)
  }
  /** Places you come past are in your book. */
  private pass({ hero }: Player) {
    if (hero.zone === 'town') return
    for (const { id, at, kind } of mapOf(hero.zone).chart.places) if (kind !== 'rare' && kind !== 'road' && kind !== 'sight' && far(at, hero.at) < 0.06 && !hero.places.includes(id)) hero.places.push(id)
  }
  private stand(player: Player) {
    this.settle(player)
    player.walk = undefined
    player.then = undefined
    player.gather = undefined
  }
  private walk(player: Player, to: At | string, then?: Then) {
    const now = this.now(), { hero } = player
    this.stand(player)
    const path = route(mapOf(hero.zone).net, hero.at, to), long = Math.round(lengthOf(path) / WALK * SECOND)
    player.then = then
    player.walk = { path, since: now, long }
    player.lit = 0
    player.line?.send({ t: 'walk', id: player.id, walk: player.walk, now })
    this.show(player)
    if (long < 150) this.arrive(player)
    else this.state(player)
  }
  private arrive(player: Player) {
    const { then, hero } = player, last = player.walk?.path.at(-1)
    this.settle(player, Infinity)
    if (last) hero.at = last
    player.walk = undefined
    player.then = undefined
    this.show(player)
    const sight = mapOf(hero.zone).chart.places.find(place => place.kind === 'sight' && far(place.at, hero.at) < 0.02)
    if (sight && !hero.places.includes(sight.id)) hero.places.push(sight.id)
    if (then?.do === 'travel') return this.move(player, then.to)
    if (then?.do === 'gather') {
      player.gather = { place: then.place, until: this.now() + 2200 }
    } else if (then?.do === 'hunt') {
      if (!then.once) player.hunt = then.beast
      this.sync(player)
      return this.attack(player, then.beast)
    }
    this.sync(player)
    this.state(player)
  }
  /** The freest spot on the town's square, and the usual one when nobody is there */
  private arrival(): At {
    const there = [...this.players.values()].filter(({ hero }) => hero.zone === 'town' && hero.at[0]).map(({ hero }) => hero.at)
    let best = START, room = -1
    for (const spot of SQUARE) {
      const near = Math.min(0.25, ...there.map(at => far(at, spot)))
      if (near > room + 0.001) [best, room] = [spot, near]
    }
    return [...best]
  }
  /** To another zone. Who follows comes along, when the road lets them. */
  private move(player: Player, to: ZoneId, at = to === 'town' ? this.arrival() : placeAt(mapOf(to).chart, to + ':road')!.at) {
    const { hero } = player, from = hero.zone
    this.stand(player)
    player.hunt = undefined
    this.changes(from).now.delete(player)
    this.changes(from).gone.add(player.id)
    hero.zone = to
    hero.at = at
    if (!hero.seen[to]) this.light(player, cellsAlong([at, campOf(to)]))
    this.sync(player)
    player.line?.send({ t: 'around', all: 1, people: this.others(player) })
    this.show(player)
    this.state(player)
    this.tellParty(player.party)
    for (const mate of this.followers(player)) if (mate.hero.zone === from && mate.hero.level >= opens(to) && !mate.battle) this.move(mate, to)
  }
  private leads = ({ party }: Player) => party?.people[0]
  /** Who walks along with this one: the rest of the party, for its leader */
  private followers = (player: Player) => this.leads(player) === player ? player.party!.people.filter(mate => mate !== player && mate.follow && mate.line) : []
  /** Somebody decides for themselves. */
  private own(player: Player) {
    const leader = this.leads(player)
    if (!leader || leader === player || !player.follow) return
    player.follow = false
    this.note(player, `You go your own way now. ${leader.hero.name} walks on.`)
    this.tellParty(player.party)
  }
  private stop(player: Player) {
    player.hunt = undefined
    delete player.hero.hunt
  }

  // Hunting
  private lairOf = (hero: Hero, beast: string) => mapOf(hero.zone).chart.places.find(place => place.who === beast && place.kind !== 'folk')
  /** May somebody fight this now? Says why not. */
  private refuses(hero: Hero, beast: Beast | undefined): string | undefined {
    if (!beast || beast.zone !== hero.zone || beast.rank === 'world') return 'That isn’t around here.'
    if (beast.rank === 'rare' && !(hero.rare?.zone === hero.zone && hero.rare.until > this.now())) return 'It isn’t here any more.'
    if (beast.rank === 'champion' && (hero.back[beast.id] ?? 0) > this.now()) return `${beast.name} is licking its wounds. Come back in a few minutes.`
  }
  private hunt(player: Player, beast: string, once = false) {
    const no = this.refuses(player.hero, beastOf(beast)), lair = this.lairOf(player.hero, beast)
    if (no || !lair) return this.note(player, no ?? 'That isn’t around here.', true)
    this.stop(player)
    this.walk(player, lair.id, { do: 'hunt', beast, once: once || beastOf(beast)!.rank !== 'common' })
    for (const mate of this.followers(player)) if (mate.hero.zone === player.hero.zone && !mate.battle) this.walk(mate, lair.id)
  }
  private attack(player: Player, id: string) {
    const beast = beastOf(id), { hero } = player, no = this.refuses(hero, beast)
    if (no || !beast) {
      this.stop(player)
      this.note(player, no ?? '', true)
      return this.state(player)
    }
    const mates = this.followers(player).filter(mate => mate.hero.zone === hero.zone && !mate.battle && mate.hero.hp > 0.3).slice(0, PARTY - 1)
    const people = [player, ...mates], pair = beast.rank === 'common' && hero.tally.wins > 4 && this.roll() < PAIR, hired = people.flatMap(one => this.ally(one))
    for (const mate of mates) this.stand(mate)
    const count = people.length + HIRED_COUNTS * hired.filter(plan => plan.kind === 'hired').length
    const fight = begin([...people.flatMap(one => this.plansOf(one)), ...hired, ...wildFor(beast, beast.level, { pair, heroes: count })], Math.floor(this.roll() * 2 ** 31))
    this.open({ kind: 'wild', zone: hero.zone, beast, level: beast.level, pair, lair: beast.rank === 'champion', fight, heroes: count, hired: hired.length > 0 }, people.map(one => ({ player: one, side: 0 })))
  }
  private plansOf = (player: Player, options?: Parameters<typeof planFor>[2]): Plan[] => [{ ...planFor(player.hero, player.id, { auto: !player.hero.manual, ...options }) }, ...petsFor(player.hero, player.id)]
  private ally({ hero, id }: Player): Plan[] {
    if (hero.ally && hero.ally.until < this.now()) delete hero.ally
    return hero.ally ? hiredPlans(hero.ally.plan, id + '.ally', { as: hero.level }) : []
  }
  private open(one: Omit<Battle, 'id' | 'clock' | 'seats'>, seats: Seat[]) {
    const battle: Battle = { ...one, id: 'f' + randomUUID().slice(0, 8), clock: this.now(), seats: new Map(seats.map(seat => [seat.player.id, { ...seat, belt: this.beltOf(one.fight, seat.player) }])) }
    this.battles.set(battle.id, battle)
    for (const { player } of seats) {
      player.battle = battle
      player.gather = undefined
      this.tellFight(battle, player)
      this.state(player)
      this.show(player)
    }
    return battle
  }
  private tellFight(battle: Battle, player: Player) {
    const { id, kind, zone, beast, level, fight, lair } = battle
    player.line?.send({ t: 'fight', now: this.now(), fight: { id, kind, zone, ...beast && { beast: beast.id }, level, t: fight.t, actors: fight.actors, you: player.id, ...lair && { lair: 1 as const } } })
  }
  /** Somebody comes running. */
  private help(player: Player, id: string) {
    const battle = this.battles.get(id), { hero } = player
    if (!battle || battle.kind !== 'wild' || battle.fight.over || battle.zone !== hero.zone) return this.note(player, 'That fight is over.', true)
    if (battle.seats.size >= PARTY) return this.note(player, 'There’s no room for one more.', true)
    if (player.battle) return
    this.stop(player)
    this.stand(player)
    this.enlist(battle, player, this.plansOf(player), 1)
  }
  private enlist(battle: Battle, player: Player, plans: Plan[], counts: number) {
    const before = crowd(battle.heroes), after = crowd(battle.heroes + counts)
    battle.heroes += counts
    join(battle.fight, plans, after.health / before.health, after.attack / before.attack)
    battle.seats.set(player.id, { player, side: 0, belt: this.beltOf(battle.fight, player) })
    player.battle = battle
    this.tellBeats(battle, player)
    this.tellFight(battle, player)
    this.state(player)
    this.show(player)
  }
  /** Sends what happened since last time. `but` gets the whole fight instead. */
  private tellBeats({ fight, seats }: Battle, but?: Player) {
    if (!fight.beats.length) return
    const news: News = { t: 'beats', beats: fight.beats, at: fight.t }
    for (const { player } of seats.values()) if (player !== but) player.line?.send(news)
    fight.beats = []
  }
  private beltOf({ actors }: Fight, { id }: Player) {
    const belt = actors.find(one => one.id === id)?.belt
    return belt && { health: belt.health, mana: belt.mana }
  }
  /** What somebody drank comes off what they have. What they bought meanwhile stays. */
  private drank({ player: { id, hero }, belt }: Seat, { actors }: Fight) {
    const left = actors.find(one => one.id === id)?.belt
    if (!belt || !left) return
    for (const [item, what] of [['healthpotion', 'health'], ['manapotion', 'mana']] as const) {
      const n = Math.min(belt[what] - left[what], hero.stock[item] ?? 0)
      if (n > 0) give(hero, item, -n)
    }
  }
  /** Out of a fight before it's over, with the bruises and without the potions */
  private leaveFight(player: Player) {
    const { battle, hero } = player, seat = battle?.seats.get(player.id)
    if (!battle) return
    const { fight } = battle, me = fight.actors.find(one => one.id === player.id)
    if (seat) this.drank(seat, fight)
    if (me && battle.kind === 'wild') [hero.hp, hero.mp] = [Math.max(0.1, me.hp / me.stats.health), me.mp / me.stats.mana]
    battle.seats.delete(player.id)
    player.battle = undefined
    fight.actors = fight.actors.filter(one => one.id !== player.id && one.owner !== player.id && !one.id.startsWith(player.id + '.'))
    if (![...battle.seats.values()].length) this.battles.delete(battle.id)
  }

  /** The dust settles. Everybody who was in it gets their own share. */
  private end(battle: Battle) {
    const { fight, kind, beast, level, pair } = battle, now = this.now()
    this.battles.delete(battle.id)
    for (const seat of battle.seats.values()) {
      const { player, side } = seat, { hero } = player, me = fight.actors.find(one => one.id === player.id), won = (fight.over === 'won') === (side === 0)
      player.battle = undefined
      hero.tally.seconds += Math.round(fight.t / 1000)
      this.drank(seat, fight)
      if (me && kind === 'wild') [hero.hp, hero.mp] = [me.hp > 0 ? me.hp / me.stats.health : 0.4, me.mp / me.stats.mana]
      player.next = now + 2200
      let loot: Loot | undefined, laurels: number | undefined, favour: [number, number] | undefined
      if (kind === 'wild' && beast) {
        if (won) {
          const gain = player.clan ? clanGain(player.clan.level) : 0
          loot = win(hero, beast, level, this.roll, { pair, now })
          if (gain && hero.level < TOP) {
            const more = Math.round(loot.xp * gain)
            loot.xp += more
            loot.levels += learn(hero, more)
          }
          happened(hero, { win: beast.id })
          player.work += beast.rank === 'common' ? 1 : 5
          if (beast.rank === 'champion') hero.back[beast.id] = now + AGAIN
          if (loot.pieces.some(piece => piece.r > 1) || loot.levels || beast.rank !== 'common') player.urgent = true
        } else {
          fall(hero)
          this.stop(player)
          hero.at = campOf(hero.zone)
        }
      } else if (kind === 'boss' && beast && won) {
        loot = this.spoils(hero, beast)
        player.work += 20
        player.urgent = true
      } else if (kind === 'duel' && battle.rival) ({ laurels, favour } = this.judge(hero, battle.rival, won, now))
      player.line?.send({ t: 'over', won, kind, ...beast && { beast: beast.id }, ...loot && { loot }, ...laurels !== undefined && { laurels }, ...favour && { favour }, ...player.hunt && { again: true } })
      this.sync(player)
      this.state(player)
      this.show(player)
    }
  }

  // What people ask for
  async hear(id: string, ask: Ask, line?: Line) {
    const player = this.players.get(id)
    // A line that another tab took over has nothing to say any more.
    if (!player?.line || line && player.line !== line) return
    player.heard = this.now()
    try {
      await this.obey(player, ask)
    } catch (error) {
      console.error('Auralis: ' + (ask as { do: string }).do, error instanceof Error ? error.message : '')
    }
  }
  /** What needs the database, one at a time for each player. */
  private async slow(player: Player, work: () => unknown): Promise<unknown> {
    if (this.closing) return
    if (player.waits >= WAITS) return this.note(player, 'One thing at a time.', true)
    player.waits++
    const one = player.last.then(() => this.players.has(player.id) ? work() : undefined)
    player.last = one.then(() => {}, () => {}).then(() => void player.waits--)
    return one
  }
  /** Something for two people at once, written down together. When it didn't happen, `undo` puts back what was paid. */
  private async deal<T>(player: Player, work: (kept: Kept) => Promise<T | undefined>, undo: () => unknown): Promise<T | undefined> {
    const kept = this.kept(player), got = await work(kept)
    if (got !== undefined) return got
    if (kept.unsure || undo() === false) this.reset(player)
  }
  private async obey(player: Player, ask: Ask): Promise<unknown> {
    const { hero } = player, { roll } = this, done = (no?: string) => {
      if (no) this.note(player, no, true)
      this.sync(player)
    }
    const calm = () => !player.battle || void this.note(player, 'Not in the middle of a fight.', true)
    switch (ask.do) {
      case 'here': return
      case 'go': {
        if (!calm()) return
        this.own(player)
        this.stop(player)
        const place = typeof ask.place === 'string' ? placeAt(mapOf(hero.zone).chart, ask.place) : undefined
        if (place) {
          const gather = (place.kind === 'herb' || place.kind === 'ore') && (hero.back[place.id] ?? 0) <= this.now()
          this.walk(player, place.id, gather ? { do: 'gather', place: place.id } : undefined)
          return this.lead(player, place.id)
        }
        const { at } = ask
        if (!Array.isArray(at) || !at.every(n => Number.isFinite(n)) || at.length !== 2) return
        this.walk(player, at)
        return this.lead(player, at)
      }
      case 'hunt':
        if (!calm()) return
        this.own(player)
        return this.hunt(player, String(ask.beast), !!ask.once)
      case 'stop':
        this.stop(player)
        if (!player.battle) this.stand(player)
        this.show(player)
        return this.state(player)
      case 'travel': {
        if (!calm() || !isZone(ask.to) || ask.to === hero.zone || !CHARTS[ask.to]) return
        if (hero.level < opens(ask.to)) return this.note(player, `The road to ${zoneOf(ask.to).name} opens at level ${opens(ask.to)}.`, true)
        this.own(player)
        this.stop(player)
        const roads = mapOf(hero.zone).chart.places.filter(place => place.kind === 'road').sort((a, b) => far(a.at, hero.at) - far(b.at, hero.at))
        this.walk(player, roads[0]!.id, { do: 'travel', to: ask.to })
        return this.lead(player, roads[0]!.id)
      }
      case 'home':
        if (!calm()) return
        if (hero.zone === 'town') return
        if (!hero.stock.homestone) return this.note(player, 'You have no homestone.', true)
        give(hero, 'homestone', -1)
        return this.move(player, 'town')
      case 'use': return player.battle && want(player.battle.fight, player.id, String(ask.what))
      case 'aim': return player.battle && aim(player.battle.fight, player.id, String(ask.at))
      case 'manual': {
        if (ask.on) hero.manual = 1
        else delete hero.manual
        const me = player.battle?.fight.actors.find(one => one.id === player.id)
        if (me) me.auto = !ask.on
        return done()
      }
      case 'flee': return this.flee(player)

      case 'wear': return done(wear(hero, ask.u))
      case 'doff': return SLOTS.includes(ask.slot) ? done(doff(hero, ask.slot)) : undefined
      case 'best':
        for (const u of best(hero)) wear(hero, u)
        return done()
      case 'sell': {
        if (!Array.isArray(ask.list)) return
        const gold = sell(hero, ask.list.slice(0, 60))
        if (gold) this.note(player, `Sold for ${gold} gold.`)
        return done()
      }
      case 'scrap': {
        if (!Array.isArray(ask.list)) return
        const items = Object.entries(scrap(hero, ask.list.slice(0, 60), roll))
        if (items.length) player.line!.send({ t: 'picked', items })
        return done()
      }
      case 'sellstuff': {
        const item = itemOf(String(ask.id)), n = Math.min(hero.stock[ask.id] ?? 0, Math.max(0, Math.floor(Number(ask.n))))
        if (item?.kind !== 'material' || !n) return
        give(hero, item.id, -n)
        hero.gold += n * Math.max(1, Math.round(priceOf(item, hero.level) * 0.25))
        return done()
      }
      case 'buy': {
        const item = itemOf(String(ask.id)), n = Math.min(50, Math.max(1, Math.floor(Number(ask.n)) || 1))
        if (item?.kind !== 'supply' || !item.price) return
        const price = priceOf(item, hero.level) * n
        if (hero.gold < price) return done(`That’s ${price} gold. You have ${hero.gold}.`)
        hero.gold -= price
        give(hero, item.id, n)
        return done()
      }
      case 'make': {
        const made = make(hero, String(ask.id), roll)
        if (typeof made === 'string') return done(made)
        happened(hero, { make: 'piece' })
        player.urgent = true
        done()
        return player.line!.send({ t: 'forged', what: 'made', u: made.u })
      }
      case 'upgrade': {
        const went = upgrade(hero, ask.u, roll)
        if (went !== 'good' && went !== 'bad') return done(went)
        if (went === 'good') happened(hero, { make: 'plus' })
        player.urgent = true
        done()
        return player.line!.send({ t: 'forged', what: went, u: ask.u })
      }
      case 'apply': {
        const key = ask.id === 'whetstone' ? 'whet' as const : ask.id === 'lure' ? 'lure' as const : undefined
        if (!key || hero[key] || !hero.stock[ask.id]) return
        give(hero, ask.id, -1)
        hero[key] = 1
        this.note(player, key === 'whet' ? 'The next upgrade can’t fail.' : 'Something has noticed the silver. The next hunt will show what.')
        return done()
      }
      case 'train': return done(train(hero, String(ask.id)))
      case 'unlearn': {
        const price = forgetPrice(hero.level)
        if (hero.gold < price) return done(`That’s ${price} gold. You have ${hero.gold}.`)
        hero.gold -= price
        hero.ranks = {}
        return done()
      }
      case 'bar':
        if (ask.auto) {
          delete hero.chosen
          teach(hero)
          return done()
        }
        if (!Array.isArray(ask.list) || !ask.list.length) return
        setBar(hero, ask.list.map(String))
        hero.chosen = 1
        return done()
      case 'rules': {
        if (!Array.isArray(ask.list)) return
        const rules = ask.list.slice(0, 8).filter(rule => Array.isArray(rule) && hero.bar.includes(rule[0]) && typeof rule[1] === 'string' && Object.hasOwn(WHENS, rule[1])).map(([id, when, at]): Hero['rules'][number] => typeof at === 'number' && at > 0 && at < 1 ? [id, when, at] : [id, when])
        if (new Set(rules.map(rule => rule[0])).size === hero.bar.length) hero.rules = rules
        return done()
      }
      case 'sip':
        hero.sip = Math.max(0, Math.min(0.8, Number(ask.at) || 0))
        return done()
      case 'side':
        if (!Array.isArray(ask.list)) return
        choose(hero, ask.list.map(String))
        this.show(player)
        return done()
      case 'feed': return done(feed(hero, String(ask.id), String(ask.food)))

      case 'accept': {
        const quest = accept(hero, String(ask.quest))
        if (quest) player.urgent = true
        return done()
      }
      case 'finish': {
        const thanks = finish(hero, String(ask.quest))
        if (!thanks) return
        player.urgent = true
        player.work += 5
        done()
        return player.line!.send({ t: 'thanks', thanks })
      }
      case 'claim': {
        const zone = String(ask.page).split(':')[0]
        if (!isZone(zone) || zone === 'town' || hero.claimed.includes(ask.page)) return
        const page = pagesOf(hero, zone, placesToFind(zone)).find(page => page.id === ask.page)
        if (!page || page.have < page.of) return
        hero.claimed.push(page.id)
        player.urgent = true
        return done()
      }
      case 'title':
        if (ask.id && hero.titles?.includes(ask.id)) hero.title = ask.id
        else delete hero.title
        this.show(player)
        return done()

      case 'say': case 'mood': {
        const now = this.now()
        if (now - player.said < 1200 || !Number.isInteger(ask.n) || !(ask.do === 'say' ? PHRASES : MOODS)[ask.n]) return
        player.said = now
        for (const other of this.inZone(hero.zone)) other.line?.send({ t: 'say', id: player.id, ...ask.do === 'say' ? { n: ask.n } : { mood: ask.n } })
        for (const mate of player.party?.people ?? []) if (mate.hero.zone !== hero.zone) mate.line?.send({ t: 'say', id: player.id, ...ask.do === 'say' ? { n: ask.n } : { mood: ask.n } })
        return
      }
      case 'help': return this.help(player, String(ask.fight))
      case 'invite': case 'dare': return this.invite(player, String(ask.id), ask.do === 'dare' ? 'dare' : 'party')
      case 'yes': return this.agree(player, String(ask.id))
      case 'no': return void player.asked.delete(String(ask.id))
      case 'part': return this.part(player)
      case 'follow':
        player.follow = !!ask.on
        return this.tellParty(player.party)

      case 'inn': return this.slow(player, () => this.inn(player))
      case 'hire': return this.slow(player, () => this.hire(player, String(ask.id)))
      case 'goodbye':
        delete hero.ally
        return done()
      case 'bell': return this.answer(player)
      case 'games': return this.slow(player, () => this.games(player))
      case 'duel': return this.duel(player, String(ask.id))
      case 'laurels': return done(this.quartermaster(player, String(ask.id)))

      case 'market': return this.slow(player, () => this.market(player, ask))
      case 'offer': return this.slow(player, () => this.offer(player, ask))
      case 'take': case 'back': return this.slow(player, () => this.take(player, Number(ask.id)))
      case 'clans': return this.slow(player, () => this.clans(player))
      case 'clan': return this.slow(player, () => this.clanDeed(player, ask))
    }
  }
  /** Who follows walks along. */
  private lead(player: Player, to: At | string) {
    for (const mate of this.followers(player)) if (mate.hero.zone === player.hero.zone && !mate.battle) {
      this.stop(mate)
      this.walk(mate, to)
    }
  }
  private flee(player: Player) {
    const { battle, hero } = player
    if (!battle || battle.fight.over) return
    if (battle.kind === 'duel' && battle.rival) this.judge(hero, battle.rival, false, this.now())
    this.stop(player)
    // In a dare the other one has won.
    if (battle.kind === 'dare') {
      for (const one of battle.fight.actors) if (one.id === player.id) one.hp = 0
      return
    }
    this.leaveFight(player)
    player.line?.send({ t: 'over', won: false, kind: battle.kind, ...battle.beast && { beast: battle.beast.id } })
    this.sync(player)
    this.state(player)
    this.show(player)
  }

  // Parties
  private tellParty(party: Party | undefined) {
    if (!party) return
    const people = party.people.map(({ id, hero, follow, line }, i): Mate => ({ id, name: hero.name, who: hero.who, look: hero.look, level: hero.level, zone: hero.zone, ...!i && { leads: 1 as const }, ...follow && { follows: 1 as const }, ...!line && { gone: 1 as const } }))
    for (const mate of party.people) mate.line?.send({ t: 'party', people })
  }
  private invite(player: Player, id: string, what: 'party' | 'dare') {
    const other = this.players.get(id)
    if (!other?.line || other === player) return this.note(player, 'They just left.', true)
    if (what === 'party' && (player.party?.people.length ?? 1) >= PARTY) return this.note(player, `A party is ${PARTY} people at most.`, true)
    if (what === 'party' && other.party && other.party === player.party) return
    if (what === 'dare' && (other.battle || player.battle)) return this.note(player, 'After this fight.', true)
    // Once is asking, more is pestering.
    if ((other.asked.get(player.id)?.until ?? 0) > this.now() + 20 * SECOND) return this.note(player, 'You asked already.')
    other.asked.set(player.id, { what, until: this.now() + 40 * SECOND })
    other.line.send({ t: 'asked', id: player.id, name: player.hero.name, what })
    this.note(player, `You asked ${other.hero.name}.`)
  }
  private agree(player: Player, id: string) {
    const asked = player.asked.get(id), other = this.players.get(id)
    player.asked.delete(id)
    if (!asked || asked.until < this.now() || !other) return this.note(player, 'They just left.', true)
    if (asked.what === 'dare') return this.dare(other, player)
    const party = other.party ?? { id: 'p' + randomUUID().slice(0, 6), people: [other] }
    if (party.people.length >= PARTY || party === player.party) return
    this.part(player)
    other.party = player.party = party
    party.people.push(player)
    player.follow = true
    this.tellParty(party)
    this.show(player)
    this.show(other)
    this.note(other, `${player.hero.name} is with you now.`)
  }
  /** The world moved, and a party came along one by one. */
  private reunite(player: Player, now: number) {
    const { mates } = player.hero
    delete player.hero.mates
    if (!mates || now - mates.at > REUNION) return
    player.was = mates.party
    const mate = [...this.players.values()].find(one => one !== player && one.was === mates.party && (!one.party || one.party.id === mates.party))
    if (!mate) return
    const party = player.party = mate.party ??= { id: mates.party, people: [mate] }
    if (mates.leads) party.people.unshift(player)
    else party.people.push(player)
    player.follow = !!mates.follows
    this.show(mate)
  }
  private part(player: Player) {
    const { party } = player
    player.was = undefined
    if (!party) return
    party.people = party.people.filter(mate => mate !== player)
    player.party = undefined
    player.line?.send({ t: 'party', people: [] })
    this.show(player)
    if (party.people.length === 1) {
      const last = party.people[0]!
      last.party = undefined
      last.line?.send({ t: 'party', people: [] })
      return this.show(last)
    }
    this.tellParty(party)
  }

  // The inn
  private async fetchCopies() {
    if (this.now() - this.copiesAt < 10 * MINUTE || !this.store.open) return
    this.copiesAt = this.now()
    this.copies = await this.store.copies() ?? this.copies
  }
  private guests(player: Player): (ForHire & { copy: HiredHero; account?: number })[] {
    const { hero } = player, hour = Math.floor(this.now() / (60 * MINUTE)), price = HIRE.price(hero.level)
    const real = this.copies.filter(one => one.account !== player.account && one.copy.level >= Math.min(3, hero.level) && Math.abs(one.copy.level - hero.level) < 15).slice(0, 4)
    const roll = diceOf(hour * 7919 + hero.level), start = Math.floor(roll() * REGULARS.length)
    return [
      ...real.map(({ account, name, copy }) => ({ id: 'a' + account + copy.who, name, who: copy.who, look: copy.look, level: copy.level, price, pets: copy.pets.map(pet => pet.id), real: 1 as const, copy, account })),
      ...Array.from({ length: Math.max(3, 6 - real.length) }, (_, i) => {
        const level = Math.max(1, Math.min(TOP, hero.level + (i % 3) - 1)), n = (start + i * 5) % REGULARS.length, copy = regular(n, level)
        return { id: `r${n}-${level}`, name: copy.name, who: copy.who, look: copy.look, level, price, pets: copy.pets.map(pet => pet.id), copy }
      })
    ]
  }
  private async inn(player: Player) {
    await this.fetchCopies()
    player.line?.send({ t: 'inn', list: this.guests(player).map(({ copy: _, account: __, ...one }) => one) })
  }
  private async hire(player: Player, id: string) {
    const { hero } = player, one = this.guests(player).find(one => one.id === id)
    if (!one) return this.note(player, 'They just left with somebody else.', true)
    if (hero.gold < one.price) return this.note(player, `That’s ${one.price} gold. You have ${hero.gold}.`, true)
    hero.gold -= one.price
    // Somebody real gets their share, in the same breath as it's paid.
    const { account } = one, left = () => this.note(player, 'They just left with somebody else.', true)
    if (account && player.account && !await this.deal(player, kept => this.store.pay(kept, account, { text: 'hired', gold: Math.round(one.price * HIRE.share) }), () => void (hero.gold += one.price))) return left()
    hero.ally = { name: one.name, plan: one.copy, until: this.now() + HIRE.minutes * MINUTE }
    player.urgent = true
    this.note(player, `${one.name} walks along for ${HIRE.minutes} minutes.`)
    this.sync(player)
  }

  // The bell: something very large was seen
  private tellBell(player: Player) {
    const { bell } = this
    if (bell) player.line?.send({ t: 'bell', boss: bell.boss.id, zone: bell.zone, starts: bell.starts, people: [...this.players.values()].filter(one => one.bell).length, ...player.bell && { in: 1 as const } })
  }
  private ring(now: number) {
    const hour = Math.floor((now + BOSS.ring) / BOSS.every)
    if (!this.bell && hour !== this.rang && (now + BOSS.ring) % BOSS.every < BOSS.ring && this.players.size) {
      this.rang = hour
      const boss = WORLD_BOSSES[hour % WORLD_BOSSES.length]!
      this.bell = { boss, zone: boss.zone, starts: hour * BOSS.every, rang: false, battles: [] }
      for (const player of this.players.values()) {
        player.bell = false
        this.tellBell(player)
      }
    }
    const { bell } = this
    if (!bell) return
    if (!bell.rang && now >= bell.starts) {
      bell.rang = true
      const people = [...this.players.values()].filter(player => player.bell && player.line && !player.battle)
      for (let i = 0; i < people.length; i += BOSS.most) this.boss(people.slice(i, i + BOSS.most))
      if (!people.length && this.players.size) this.boss([])
    }
    if (bell.rang && (now > bell.starts + BOSS.late || !bell.battles.some(battle => this.battles.has(battle.id)))) {
      this.bell = undefined
      for (const player of this.players.values()) {
        player.bell = false
        player.line?.send({ t: 'quiet' })
      }
    }
  }
  private bossPlans = (player: Player) => this.plansOf(player, { from: false }).map(plan => scaled(plan, BOSS.level))
  /** Everybody is as strong as somebody of level 30 here. Regulars of the inn come along when there are few. */
  private boss(people: Player[]) {
    const { boss, zone, battles } = this.bell!, more = Math.max(0, BOSS.least - people.length), hour = Math.floor(this.now() / BOSS.every)
    for (const player of people) {
      this.stop(player)
      this.stand(player)
    }
    const others = Array.from({ length: more }, (_, i) => hiredPlans(regular((hour * 3 + i * 5) % REGULARS.length, BOSS.level), 'r' + i, { kind: 'hero' })).flat()
    const count = people.length + more
    const fight = begin([...people.flatMap(this.bossPlans), ...others, ...wildFor(boss, BOSS.level, { heroes: count })], Math.floor(this.roll() * 2 ** 31))
    battles.push(this.open({ kind: 'boss', zone, beast: boss, level: BOSS.level, pair: false, lair: false, fight, heroes: count, hired: more > 0 }, people.map(player => ({ player, side: 0 }))))
  }
  private answer(player: Player) {
    const { bell } = this
    if (!bell) return this.note(player, 'It’s quiet.', true)
    if (player.hero.back.bell === bell.starts) return this.note(player, 'You were there already. The next one comes within the hour.', true)
    if (!bell.rang) {
      player.bell = !player.bell
      for (const one of this.players.values()) this.tellBell(one)
      return
    }
    if (player.battle) return this.note(player, 'After this fight.', true)
    const open = bell.battles.find(battle => this.battles.has(battle.id) && !battle.fight.over && battle.seats.size < BOSS.most)
    if (!open) return this.note(player, 'It’s gone again.', true)
    player.bell = true
    this.stop(player)
    this.stand(player)
    this.enlist(open, player, this.bossPlans(player), 1)
  }
  /** What a boss leaves, for somebody of this level. Once for each bell. */
  private spoils(hero: Hero, boss: Beast): Loot {
    const { roll } = this, zone = homeOf(hero.level), loot: Loot = { xp: xpFor(boss, hero.level, hero.level), gold: Math.round(goldFor(boss, hero.level)), items: [], pieces: [], sold: 0, levels: 0 }
    hero.tally.bosses++
    hero.won[boss.id] = (hero.won[boss.id] ?? 0) + 1
    hero.back.bell = this.bell?.starts ?? 0
    hero.gold += loot.gold
    for (const [id] of SHELVES[zone]!.materials) {
      give(hero, id, 3)
      loot.items.push([id, 3])
    }
    const mine = piecesOf(zone).filter((item): item is Gear => item.kind === 'gear' && !item.gift && fits(item, hero.who)), { piece, sold } = put(hero, mine[Math.floor(roll() * mine.length)]!.id, rarity(roll(), 'champion'))
    loot.pieces.push(piece)
    loot.sold = sold
    bond(hero, 3)
    loot.levels = learn(hero, loot.xp)
    return loot
  }

  // The games
  private favour = (hero: Hero) => hero.arena?.favour ?? DUELS.start
  private async games(player: Player) {
    const { hero } = player
    await this.fetchCopies()
    const favour = this.favour(hero), hour = Math.floor(this.now() / (20 * MINUTE)), roll = diceOf(hour * 31 + Math.round(favour) + hero.tally.duels)
    const real = this.copies.filter(one => one.account !== player.account).sort((a, b) => Math.abs(a.favour - favour) - Math.abs(b.favour - favour)).slice(0, 8).sort(() => roll() - 0.5).slice(0, 2)
    const more = Array.from({ length: 4 - real.length }, (_, i): Rival => {
      const n = Math.floor(roll() * REGULARS.length), copy = regular(n, hero.level, Math.min(1, Math.max(0, (favour - 900) / 500)))
      return { id: 'r' + n, name: copy.name, who: copy.who, look: copy.look, level: hero.level, favour: Math.round(favour + (i - 1.5) * 50 + roll() * 20), ...copy.pets[0] && { pet: copy.pets[0].id } }
    })
    player.rivals = [...real.map(({ account, name, favour, copy }): Rival => ({ id: 'a' + account + copy.who, name, who: copy.who, look: copy.look, level: copy.level, favour: Math.round(favour), ...copy.pets[0] && { pet: copy.pets[0].id } })), ...more]
      .filter((one, i, all) => all.findIndex(other => other.id === one.id) === i)
    const standing = player.account ? await this.store.standing(favour) : undefined
    player.line?.send({ t: 'games', rivals: player.rivals, top: standing?.top ?? [], ...standing && hero.arena && { place: standing.place, of: standing.of } })
  }
  private duel(player: Player, id: string) {
    const { hero } = player, rival = player.rivals?.find(one => one.id === id)
    if (player.battle || !rival) return
    if (hero.level < DUELS.from) return this.note(player, `The games start at level ${DUELS.from}.`, true)
    const real = this.copies.find(one => 'a' + one.account + one.copy.who === id), copy = real?.copy ?? regular(Number(id.slice(1)), hero.level, Math.min(1, Math.max(0, (rival.favour - 900) / 500)))
    this.stop(player)
    this.stand(player)
    player.rivals = undefined
    const fight = begin([...this.plansOf(player, { belt: false, from: false }), ...hiredPlans(copy, 'x', { side: 1, as: hero.level, kind: 'hero' })], Math.floor(this.roll() * 2 ** 31))
    fight.late = 2 * MINUTE
    this.open({ kind: 'duel', zone: 'arena', level: hero.level, pair: false, lair: false, fight, heroes: 1, rival, hired: false }, [{ player, side: 0 }])
  }
  private judge(hero: Hero, rival: Rival, won: boolean, now: number) {
    const before = this.favour(hero), chance = 1 / (1 + 10 ** ((rival.favour - before) / 400)), after = Math.max(700, Math.round(before + DUELS.swing * ((won ? 1 : 0) - chance)))
    const arena = hero.arena ??= { favour: DUELS.start, day: '', paid: 0 }
    if (arena.day !== today(now)) [arena.day, arena.paid] = [today(now), 0]
    const laurels = arena.paid < DUELS.day ? won ? DUELS.win + Math.max(0, Math.floor((before - 1000) / 60)) : DUELS.lose : 0
    arena.paid++
    arena.favour = after
    hero.tally.duels += won ? 1 : 0
    if (laurels) give(hero, 'laurels', laurels)
    return { laurels, favour: [before, after] as [number, number] }
  }
  /** Two people who both said yes. It's for nothing but the honour. */
  private dare(one: Player, two: Player) {
    if (one.battle || two.battle) return this.note(two, 'After this fight.', true)
    const as = Math.max(one.hero.level, two.hero.level)
    for (const player of [one, two]) {
      this.stop(player)
      this.stand(player)
    }
    const plans = [one, two].flatMap((player, side) => this.plansOf(player, { belt: false, from: false }).map(plan => ({ ...scaled(plan, as), side: side as 0 | 1 })))
    const fight = begin(plans, Math.floor(this.roll() * 2 ** 31))
    fight.late = 2 * MINUTE
    this.open({ kind: 'dare', zone: 'arena', level: as, pair: false, lair: false, fight, heroes: 2, hired: false }, [{ player: one, side: 0 }, { player: two, side: 1 }])
  }
  private quartermaster(player: Player, id: string) {
    const { hero } = player, ware = LAUREL_SHOP.find(one => one.id === id)
    if (!ware) return
    if ((hero.stock.laurels ?? 0) < ware.price) return `That’s ${ware.price} laurels. You have ${hero.stock.laurels ?? 0}.`
    if (ware.title && hero.titles?.includes(ware.title)) return 'You have that one.'
    give(hero, 'laurels', -ware.price)
    player.urgent = true
    if (ware.give) give(hero, ...ware.give)
    if (ware.title) {
      (hero.titles ??= []).push(ware.title)
      hero.title = ware.title
      this.show(player)
    }
    if (ware.box) {
      const mine = piecesOf(homeOf(hero.level)).filter((item): item is Gear => item.kind === 'gear' && !item.gift && fits(item, hero.who)), { piece } = put(hero, mine[Math.floor(this.roll() * mine.length)]!.id, this.roll() < 0.75 ? 2 : 3, true)
      player.line?.send({ t: 'forged', what: 'made', u: piece.u })
    }
  }

  // The market
  private kept = ({ account, hero, lease }: Player): Kept => ({ account: account!, who: hero.who, lease, hero })
  private async market(player: Player, { slot, zone }: Extract<Ask, { do: 'market' }>) {
    if (!player.account) return
    const list = await this.store.offers(typeof slot === 'string' ? slot : undefined, isZone(zone) ? zone : undefined, player.account)
    if (list) player.line?.send({ t: 'market', ...list })
    else this.note(player, 'The market is closed for a moment.', true)
  }
  private async offer(player: Player, { u, id, n = 1, price }: Extract<Ask, { do: 'offer' }>) {
    const { hero } = player, gold = Math.floor(Number(price))
    if (!player.account) return this.note(player, 'You need an account to trade.', true)
    if (hero.level < MARKET.from) return this.note(player, `The market takes you seriously from level ${MARKET.from}.`, true)
    if (!(gold >= MARKET.least && gold <= MARKET.top)) return
    let done: boolean | undefined
    if (u !== undefined) {
      const i = hero.bag.findIndex(piece => piece.u === u), piece = hero.bag[i]
      if (!piece) return
      if (piece.b) return this.note(player, 'This one is yours for good.', true)
      hero.bag.splice(i, 1)
      const gear = gearOf(piece.id)!
      done = await this.deal(player, kept => this.store.offer(kept, { piece }, { slot: gear.slot, zone: gear.zone, price: gold }), () => hero.bag.push(piece))
    } else {
      const item = itemOf(String(id)), count = Math.floor(Number(n))
      if (item?.kind !== 'material' || !(count > 0) || (hero.stock[item.id] ?? 0) < count) return
      give(hero, item.id, -count)
      done = await this.deal(player, kept => this.store.offer(kept, { item: item.id, n: count }, { slot: 'material', zone: item.zone, price: gold }), () => give(hero, item.id, count))
    }
    if (!done) this.note(player, `That didn’t work. You can offer ${MARKET.most} things at a time.`, true)
    this.sync(player)
    return this.market(player, { do: 'market' })
  }
  private async take(player: Player, id: number) {
    if (!player.account || !Number.isSafeInteger(id)) return
    const { hero } = player
    let undo = () => true, why = 'Somebody was faster.'
    const goods = await this.deal(player, kept => this.store.take(kept, id, (goods, price, own) => {
      // They went while we were looking for it.
      if (!this.players.has(player.id)) return false
      if (!own && hero.gold < price) {
        why = `That’s ${price} gold. You have ${hero.gold}.`
        return false
      }
      const paid = own ? 0 : price, piece = 'piece' in goods ? { ...goods.piece, u: hero.next++ } : undefined
      hero.gold -= paid
      if (piece) {
        hero.bag.push(piece)
        find(hero, piece.id)
      } else if ('item' in goods) give(hero, goods.item, goods.n)
      undo = () => undone(hero, -paid, piece ? [piece] : [], 'item' in goods ? [[goods.item, goods.n]] : [])
      return true
    }), () => undo())
    this.note(player, goods ? 'It’s in your bag.' : why, !goods)
    this.sync(player)
    return this.market(player, { do: 'market' })
  }
  /** Gold from the market and from the inn, and what didn't sell */
  private async letters(players: Player[]) {
    const here = players.filter(player => player.account)
    if (!here.length || !this.store.open) return
    for (const account of await this.store.waiting(here.map(player => player.account!))) {
      const player = here.find(one => one.account === account)!
      await this.slow(player, () => this.read(player))
    }
  }
  private async read(player: Player) {
    const { hero } = player, read: Letter[] = []
    let undo = () => true
    const got = await this.deal(player, kept => this.store.collect(kept, (letters) => {
      if (!this.players.has(player.id)) return false
      const pieces: Piece[] = [], things: [id: string, n: number][] = []
      let sum = 0
      for (const letter of letters) {
        const { text, gold = 0, piece, items = [], item, n } = letter as Letter & { item?: string; n?: number }
        sum += gold
        if (text !== 'sold') {
          if (piece && gearOf(piece.id)) pieces.push({ ...piece, u: hero.next++ })
          if (item && n) things.push([item, n])
        }
        things.push(...items)
        read.push(letter)
      }
      hero.gold += sum
      hero.bag.push(...pieces)
      for (const [id, n] of things) give(hero, id, n)
      undo = () => undone(hero, sum, pieces, things)
      return true
    }), () => undo())
    if (got) {
      const sold = read.filter(letter => letter.text === 'sold'), hired = read.filter(letter => letter.text === 'hired'), sum = (list: Letter[]) => list.reduce((all, one) => all + (one.gold ?? 0), 0)
      if (sold.length) this.note(player, `Sold at the market: ${sum(sold)} gold.`)
      if (hired.length) this.note(player, `Somebody hired you: ${sum(hired)} gold.`)
      if (read.some(letter => letter.text === 'unsold')) this.note(player, 'Something came back from the market.')
      if (read.some(letter => letter.text === 'task')) this.note(player, 'Your clan did this week’s task. There was something in it for everybody.')
      this.sync(player)
    }
  }

  // Clans
  private async clanOf(player: Player): Promise<ClanBook | undefined> {
    if (!player.account) return
    const book = await this.store.clanOf(player.account)
    if (!book) return
    player.clan = book === 'none' ? undefined : { id: book.id, name: book.name, crest: book.crest, level: clanLevel(book.points) }
    this.show(player)
    return book === 'none' ? undefined : book
  }
  private async clans(player: Player) {
    if (!player.account) return
    await this.flushWork()
    const [book, list] = [await this.clanOf(player), await this.store.clans()], week = weekOf(this.now())
    if (!list) return this.note(player, 'The clan hall is closed for a moment.', true)
    const here = new Set([...this.players.values()].map(one => one.account))
    const mine: ClanView | undefined = book && {
      id: book.id, name: book.name, crest: book.crest, open: book.open, level: clanLevel(book.points), points: book.points, next: clanNext(clanLevel(book.points)), people: book.people.map(({ account, name, role, points }) => ({ id: account, name, role, points, ...here.has(account) && { here: 1 as const }, ...account === player.account && { me: 1 as const } })),
      task: { text: 'Hunt, help and finish quests', have: book.week === week ? Math.min(TASK, book.done) : 0, of: TASK }
    }
    player.line?.send({ t: 'clans', list: list.map(one => ({ ...one, level: clanLevel(one.level) })), ...mine && { mine } })
  }
  private async clanDeed(player: Player, ask: Extract<Ask, { do: 'clan' }>) {
    const { hero, account } = player
    if (!account) return this.note(player, 'You need an account for a clan.', true)
    if (ask.deed === 'found') {
      const name = typeof ask.name === 'string' ? ask.name.replace(/\s+/g, ' ').trim() : '', crest = Math.max(0, Math.min(11, Math.floor(Number(ask.crest)) || 0))
      if (!/^[A-Za-z][A-Za-z' -]{2,19}$/.test(name) || publicName(name) !== name) return this.note(player, 'Use 3 to 20 letters. Some names are not allowed.', true)
      if (hero.level < CLAN.from) return this.note(player, `From level ${CLAN.from}.`, true)
      if (player.clan) return
      if (hero.gold < CLAN.price) return this.note(player, `A hall costs ${CLAN.price} gold. You have ${hero.gold}.`, true)
      hero.gold -= CLAN.price
      if (!await this.deal(player, kept => this.store.found(kept, name, crest), () => void (hero.gold += CLAN.price))) this.note(player, 'There’s already a clan with that name.', true)
    } else if (ask.deed === 'join') {
      if (player.clan) return
      if (!Number.isSafeInteger(ask.id) || !await this.store.join(account, ask.id!)) this.note(player, 'They’re full, or they closed the door.', true)
    } else if (player.clan) {
      const book = await this.clanOf(player), head = book?.people.some(one => one.account === account && one.role === 'head')
      if (ask.deed === 'leave') await this.store.leave(account, player.clan.id)
      else if (ask.deed === 'open' && head) await this.store.setOpen(player.clan.id, !!ask.on)
      else if (ask.deed === 'out' && head && ask.member !== account && book!.people.some(one => one.account === ask.member)) {
        await this.store.leave(Number(ask.member), player.clan.id)
        for (const other of this.players.values()) if (other.account === ask.member) void this.clanOf(other)
      }
    }
    this.sync(player)
    return this.clans(player)
  }
  private async flushWork() {
    const points = this.owed
    this.owed = []
    for (const player of this.players.values()) {
      if (player.work && player.clan && player.account) points.push({ account: player.account, clan: player.clan.id, n: player.work })
      player.work = 0
    }
    const done = await this.store.add(points, weekOf(this.now()), TASK)
    if (!done) return void this.owed.push(...points.slice(-2000))
    for (const clan of done) {
      const one = points.find(row => row.clan === clan)!, book = await this.store.clanOf(one.account)
      if (book && book !== 'none') await this.store.send(book.people.map(person => person.account), { text: 'task', gold: 1500, items: [['honeycake', 2], ['whetstone', 1]] })
    }
  }

  // Time
  /** One thing that goes wrong is never everybody's problem. */
  private safely(what: string, work: () => void, otherwise: () => void) {
    try {
      work()
    } catch (error) {
      console.error('Auralis: ' + what, error instanceof Error ? error.stack : '')
      otherwise()
    }
  }
  private calm(player: Player) {
    this.stop(player)
    player.walk = player.then = player.gather = undefined
  }
  private scatter(battle: Battle) {
    this.battles.delete(battle.id)
    for (const { player } of battle.seats.values()) if (player.battle === battle) {
      player.battle = undefined
      this.stop(player)
      player.line?.send({ t: 'over', won: false, kind: battle.kind, ...battle.beast && { beast: battle.beast.id } })
      this.state(player)
      this.show(player)
    }
  }
  /** Call this four times a second. */
  tick() {
    const now = this.now()
    this.turn++
    for (const battle of [...this.battles.values()]) this.safely('fight', () => {
      for (let i = 0; i < 4 && !battle.fight.over && battle.clock + STEP <= now; i++) {
        battle.clock += STEP
        step(battle.fight)
      }
      // A server that was asleep doesn't make it up in one go.
      if (battle.clock + 2000 < now) battle.clock = now
      this.tellBeats(battle)
      if (battle.fight.over) this.end(battle)
      else if (battle.kind === 'boss' && !battle.seats.size && this.bell === undefined) this.battles.delete(battle.id)
    }, () => this.scatter(battle))
    for (const player of [...this.players.values()]) this.safely('walk', () => {
      const { walk, gather } = player
      if (walk && now >= walk.since + walk.long) this.arrive(player)
      if (gather && now >= gather.until) this.pick(player, gather.place)
    }, () => this.calm(player))
    if (this.turn % 2 === 0) this.tellZones()
    if (this.turn % 4) return
    for (const player of [...this.players.values()]) this.safely('second', () => this.second(player, now), () => this.calm(player))
    this.ring(now)
    if (now - this.saved > MINUTE) {
      this.saved = now
      void this.minute()
    } else {
      const urgent = [...this.players.values()].filter(player => player.urgent)
      if (urgent.length) this.save(urgent)
    }
  }
  private second(player: Player, now: number) {
    const { hero } = player
    if (player.left && now - player.left > GRACE && !player.battle && !player.waits) {
      this.out(player)
      return this.save([player])
    }
    if (player.line && now - player.heard > ASLEEP && !player.battle) return this.dismiss(player.id, 'asleep')
    if (player.battle) return
    if (player.walk) this.settle(player, now)
    hero.hp = Math.min(1, hero.hp + REST)
    hero.mp = Math.min(1, hero.mp + REST)
    if (hero.rare && hero.rare.until < now) {
      delete hero.rare
      this.sync(player)
    }
    if (player.hunt && !player.walk && !player.gather && now >= player.next && hero.hp >= 0.75) this.attack(player, player.hunt)
  }
  private pick(player: Player, id: string) {
    const { hero } = player, place = placeAt(mapOf(hero.zone).chart, id), shelf = SHELVES[hero.zone]
    player.gather = undefined
    if (!place || !shelf || (hero.back[id] ?? 0) > this.now()) return this.state(player)
    const stuff = shelf.materials.find(([,,, node]) => node === place.kind)!, n = 3 + Math.floor(this.roll() * 3)
    give(hero, stuff[0], n)
    hero.back[id] = this.now() + NODE_REST
    for (const key in hero.back) if (hero.back[key]! < this.now() && key !== 'bell') Reflect.deleteProperty(hero.back, key)
    player.line?.send({ t: 'picked', items: [[stuff[0], n]] })
    this.sync(player)
    this.state(player)
  }
  private async minute() {
    // Now and then everybody, so somebody who only stands there also hears when another server has their hero.
    const all = ++this.minutes % 5 === 0
    await this.write([...this.leaving.values(), ...[...this.players.values()].filter(player => all || player.dirty || player.battle || player.hunt)])
    await this.flushWork()
    await this.letters([...this.players.values()].filter(player => player.line))
    if (this.now() - this.swept > 60 * MINUTE) {
      this.swept = this.now()
      await this.store.sweep()
    }
  }
  private save(players: Player[]) {
    void this.write(players)
  }
  /** Writes them down. A guest gets their hero to keep. Says false when it didn't work; then it happens again within a minute. */
  private async write(players: Player[]) {
    const ours: Player[] = []
    for (const player of players) {
      const { hero } = player, key = `${player.account}:${hero.who}`, here = this.players.has(player.id)
      // Something of theirs is being written down right now, and their hero with it. This one could be half of it.
      if (here && player.waits) {
        player.dirty = true
        continue
      }
      player.dirty = player.urgent = false
      if (here || !this.leaving.has(key)) hero.saved = this.now()
      // If this is the last we hear of them, they were hunting.
      if (player.hunt && here) hero.hunt = { beast: player.hunt, since: this.now() }
      if (player.account) {
        ours.push(player)
        if (!here) this.leaving.set(key, player)
      } else player.line?.send({ t: 'sealed', data: seal(hero) })
    }
    if (!ours.length) return true
    const lost = await this.store.save(ours.map(this.kept))
    for (const player of ours) if (this.players.has(player.id) && !player.hunt) delete player.hero.hunt
    if (!lost) {
      for (const player of ours) player.dirty = true
      return false
    }
    for (const player of ours) if (this.leaving.get(`${player.account}:${player.hero.who}`) === player) this.leaving.delete(`${player.account}:${player.hero.who}`)
    for (const { account, who, lease } of lost) {
      const player = ours.find(one => one.account === account && one.hero.who === who)!
      // A second tab gave them a new lease while this was on its way.
      if (!this.players.has(player.id) || player.lease !== lease) continue
      this.out(player)
      player.line?.send({ t: 'gone', why: 'elsewhere' })
      player.line?.close()
    }
    return true
  }
}
