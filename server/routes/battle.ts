import type { Peer } from 'crossws'
import { rollCall, type BattleGame, type BattleSetup, type Beat, type Follower, type FromRoom, type RoundStart } from '../../app/games/battle'
import { asteroids } from '../../app/games/asteroids/room'
import { heavystarch } from '../../app/games/heavystarch/room'
import { liquidwar } from '../../app/games/liquidwar/room'
import { deepfurrow } from '../../app/games/deepfurrow/room'
import { digin } from '../../app/games/digin/room'
import { mudcrowns } from '../../app/games/mudcrowns/room'
import { overthetop } from '../../app/games/overthetop/room'
import { peelout } from '../../app/games/peelout/room'
import { snake } from '../../app/games/snake/room'
import { treadlightly } from '../../app/games/treadlightly/room'
import { waterloo } from '../../app/games/waterloo/room'
import { PUBLIC } from '../../app/utils/matches'
import { accounts, type Account } from '../utils/accounts'
import type { Match } from '../utils/matches'
import { guestName, publicName } from '../utils/names'
import { matches } from '../utils/publicGames'
import { roomCode } from '../utils/roomCode'
import { defineRooms } from '../utils/rooms'

export const GAMES = { liquidwar, snake, waterloo, asteroids, mudcrowns, overthetop, treadlightly, heavystarch, deepfurrow, digin, peelout } as unknown as Record<string, BattleGame>

// The server only deals out what every player wants. Every browser runs the same battle from them. Of a long game it runs one too.
interface Seat { id: number; name: string; team: number; key: string; away: boolean; /** Beaten, and watching */ out?: boolean; /** Their account, for a name that is theirs and their level */ who?: Account }
interface Round {
  timer: ReturnType<typeof setTimeout>
  start: Omit<RoundStart, 'team' | 'key'>
  orders: [team: number, order: unknown][]
  hands: [team: number, computer: boolean][]
  beats: number
  /** Every beat that wasn't empty, so a returning player can play what they missed. */
  log: [at: number, beat: Beat][]
  /** The log begins at this beat. Only a battle that the server follows forgets what came before. */
  from: number
  /** The same battle on the server, for a game that can last for hours */
  follower?: Follower
  /** Players who lost their connection, by key. */
  lost: Map<string, Seat>
  /** In a public match: teams of the computer that are still in it, the best one first. The browsers know; they tell. */
  free: number[]
  /** Screens that have their picture ready */
  ready: Set<Peer>
  /** Starts the beats. Only there while the round waits for a screen. */
  roll?: () => void
  /** Ends a round that nobody comes back to. */
  grace?: ReturnType<typeof setTimeout>
}
interface Room {
  slug: string
  game: BattleGame
  code: string
  /** TVs that show the battle. They take no seat. */
  screens: Set<Peer>
  seats: Map<Peer, Seat>
  setup: BattleSetup
  round?: Round
  next: number
  /** A public match has no host: the clock starts it, once. */
  open?: Match
}
const rooms = new Map<string, Room>()
const joined = new Map<Peer, Room>()
const COUNT_IN = 3200
const GRACE = 5 * 60000
/** Two hours of orders at 20 a second. After that a round goes on, but nobody can come back into it. */
const LOG = 144000
/** A newcomer can take over a computer's side this long, in seconds. After that there is too much to catch up with. */
const DROP_IN = 240
/** Of a battle that the server follows it remembers this many seconds, for whoever drops out for a moment. Others get the battle as it is. */
const RECENT = 60
/**
 * So many battles the server follows at once. The ones after that get a log, like every other game. Twenty late nights of Dig In, the only
 * game that is followed so far, take 12 to 24% of one core (0.35 to 0.8 ms a tick, 1.2 when 300 of them walk around) and 9 MB; letting somebody in takes 10 ms.
 */
export const FOLLOWED = 20
/** TVs in one room */
const SCREENS = 4

function newRoom(slug: string, setup: BattleSetup, open?: Match) {
  const game = GAMES[slug]!
  const room: Room = { slug, game, code: roomCode(game.prefix, rooms), screens: new Set(), seats: new Map(), setup, next: 1, open }
  rooms.set(room.code, room)
  return room
}

/** The room behind a public match; the first one in opens it. */
function publicRoom(match: Match) {
  if (match.room) return rooms.get(match.room.code)!
  const room = newRoom(match.slug, match.offer.setup as BattleSetup, match)
  match.room = {
    code: room.code,
    people: () => room.round ? [...room.seats.values()].filter(({ team, out }) => team >= 0 && !out).length : room.seats.size,
    begin: () => start(room),
    over: () => !room.round,
    spot: () => (!!room.round!.follower || (!room.round!.from && room.round!.beats < room.game.rate * DROP_IN)) && vacant(room.round!, room) !== undefined
  }
  return room
}
/** The computer's best team that nobody is coming back to */
const vacant = ({ free, lost }: Round, { seats }: Room) => {
  const taken = [...seats.values(), ...lost.values()].map(({ team }) => team)
  return free.find(team => !taken.includes(team))
}

const tell = (peer: Peer, body: FromRoom) => void peer.send(JSON.stringify(body))
const host = (room: Room) => room.seats.keys().next().value
const fighting = (room: Room) => [...room.seats.values()].some(seat => seat.team >= 0)

function show(room: Room) {
  const people = [...room.seats.values()].map(({ id, name, who }) => ({ id, name, worn: who && accounts.worn(who) }))
  const open = room.open && { name: room.open.offer.name, about: room.open.offer.about, size: room.open.offer.size, starts: Math.max(0, room.open.at - matches.clock.now()) }
  const state = { code: room.code, host: people[0]?.id ?? 0, people, screens: room.screens.size, running: !!room.round, setup: room.setup, open }
  for (const peer of room.screens) tell(peer, { room: { ...state, you: 0 } })
  for (const [peer, seat] of room.seats) tell(peer, { room: { ...state, you: seat.id } })
}

/** The server's own battle broke. The browsers play on, with the log for whoever comes back. */
function lost({ slug, round }: Room, error: unknown) {
  console.error(`[battle] lost track of a round of ${slug}`, error)
  if (round) round.follower = undefined
}

function finish(room: Room) {
  if (room.round) {
    clearTimeout(room.round.timer)
    clearTimeout(room.round.grace)
    room.round = undefined
    for (const seat of room.seats.values()) seat.team = -1
  }
  if (!room.seats.size && !room.screens.size) rooms.delete(room.code)
}

function start(room: Room) {
  const seats = [...room.seats]
  if (!seats.length) return
  const bots = room.open ? Math.max(0, room.open.offer.size - seats.length) : room.setup.bots
  const names = rollCall(seats.map(([, seat]) => seat.name), bots, room.game.computers)
  if (names.length < 2) return
  const seed = Math.floor(Math.random() * 2147483646) + 1
  const beat = () => {
    const round = room.round
    if (!round) return
    const beat: Beat = { orders: round.orders.splice(0) }
    if (round.hands.length) beat.hands = round.hands.splice(0)
    if ((beat.orders.length || beat.hands) && (round.follower || round.beats < LOG)) round.log.push([round.beats, beat])
    round.beats++
    if (round.follower) {
      try {
        round.follower.play(beat)
        round.from = Math.max(0, round.beats - RECENT * room.game.rate)
        while (round.log.length && round.log[0]![0] < round.from) round.log.shift()
      } catch (error) {
        lost(room, error)
      }
    }
    const data = JSON.stringify({ beat } satisfies FromRoom)
    for (const peer of room.screens) peer.send(data)
    for (const [peer, seat] of room.seats) if (seat.team >= 0) peer.send(data)
  }
  const opening = { seed, names, people: seats.length, setup: room.setup }
  const follows = room.game.follow && [...rooms.values()].filter(({ round }) => round?.follower).length < FOLLOWED
  const round: Round = room.round = {
    start: opening,
    orders: [],
    hands: [],
    beats: 0,
    log: [],
    from: 0,
    lost: new Map(),
    free: room.open ? names.map((_, team) => team).slice(seats.length) : [],
    ready: new Set(),
    timer: setTimeout(() => {
      round.roll = () => {
        clearTimeout(round.timer)
        round.roll = undefined
        round.timer = setInterval(beat, 1000 / room.game.rate)
      }
      if (!room.game.waits) return round.roll()
      round.timer = setTimeout(round.roll, room.game.waits)
      look(room)
    }, COUNT_IN)
  }
  if (follows) try {
    round.follower = room.game.follow!(opening)
  } catch (error) {
    lost(room, error)
  }
  seats.forEach(([, seat], team) => {
    Object.assign(seat, { team, key: crypto.randomUUID(), away: false })
  })
  show(room)
  for (const peer of room.screens) tell(peer, { start: { ...round.start, team: 0, key: '' } })
  for (const [peer, { team, key }] of seats) tell(peer, { start: { ...round.start, team, key } })
}

/** Does the round still wait for somebody's picture? Whoever looks away or dropped out doesn't count. */
function look({ round, screens, seats }: Room) {
  if (!round?.roll) return
  const players = [...seats].filter(([, seat]) => seat.team >= 0 && !seat.away).map(([peer]) => peer)
  if ([...screens, ...players].every(peer => round.ready.has(peer))) round.roll()
}

/** At most this many orders from one player in a tick */
const HASTE = 4
function take({ game, round }: Room, team: number, order: unknown) {
  const { orders } = round!, own = orders.filter(([who]) => who === team)
  // Past the limit the newest takes the place of the last one: letting go of a key must never get lost.
  if (own.length < (game.every ? HASTE : 1)) orders.push([team, order])
  else own.at(-1)![1] = order
}

/** The computer leads an army while its player is away. */
function hand(round: Round, seat: Seat, away: boolean) {
  if (seat.away === away) return
  seat.away = away
  round.orders = round.orders.filter(([team]) => team !== seat.team)
  round.hands.push([seat.team, away])
}

/** One player is done with the round for good. */
function retire(room: Room, seat: Seat) {
  const { round } = room
  if (!round || seat.team < 0) return
  hand(round, seat, true)
  seat.team = -1
  if (!fighting(room) && !round.lost.size) finish(room)
}

function leave(peer: Peer) {
  const room = joined.get(peer)
  if (!room) return
  if (room.screens.delete(peer)) {
    joined.delete(peer)
    look(room)
    if (!room.seats.size && !room.screens.size && !room.round) rooms.delete(room.code)
    else show(room)
    return
  }
  const seat = room.seats.get(peer)!, { round } = room
  joined.delete(peer)
  room.seats.delete(peer)
  if (room.open) matches.left(room.open)
  if (round && seat.team >= 0) {
    hand(round, seat, true)
    round.lost.set(seat.key, seat)
    if (!fighting(room)) round.grace = setTimeout(() => {
      finish(room)
      if (room.screens.size) show(room)
    }, GRACE)
    look(room)
  }
  if (room.seats.size || room.screens.size) return show(room)
  if (!room.round) rooms.delete(room.code)
}

/**
 * How somebody gets into a round that is on: with what they missed since beat `at`, with the battle as it is when the server follows
 * it, or from the start. Nothing when none of those can be done anymore. Ask before you give a seat.
 */
function wayIn(room: Room, at: unknown): { from: number; state?: unknown; fresh: boolean } | undefined {
  const round = room.round!
  if (Number.isInteger(at) && (at as number) >= round.from && (at as number) <= round.beats && (round.follower || round.beats < LOG)) return { from: at as number, fresh: false }
  if (round.follower) try {
    return { from: round.beats, state: round.follower.save(), fresh: true }
  } catch (error) {
    lost(room, error)
  }
  return round.from || round.beats >= LOG ? undefined : { from: 0, fresh: true }
}
function replay(peer: Peer, round: Round, { team, key }: { team: number; key: string }, { from, state, fresh }: NonNullable<ReturnType<typeof wayIn>>) {
  if (fresh) tell(peer, { start: { ...round.start, team, key, late: true, state } })
  tell(peer, { missed: { beats: round.beats - from, log: round.log.filter(([place]) => place >= from).map(([place, beat]) => [place - from, beat]) } })
}

/** Take over a team of the computer in a public match that is on. */
function dropIn(peer: Peer, room: Room, data: { name?: unknown }) {
  const round = room.round!, way = wayIn(room, undefined)
  if (!way) return tell(peer, { error: 'over' })
  const who = accounts.at(peer), name = who?.name ?? publicName(data.name)
  const seat: Seat = { id: room.next++, name, who, team: vacant(round, room)!, key: crypto.randomUUID(), away: true }
  clearTimeout(round.grace)
  round.start.names[seat.team] = name
  room.seats.set(peer, seat)
  joined.set(peer, room)
  hand(round, seat, false)
  show(room)
  for (const other of room.seats.keys()) if (other !== peer) tell(other, { named: [seat.team, name] })
  replay(peer, round, seat, way)
}

/** Back into a running round. You have played `at` beats of it, when that is a number. */
function comeBack(peer: Peer, code: unknown, key: unknown, at: unknown) {
  const room = rooms.get(code as string), round = room?.round
  // The old connection may not have noticed yet that it is gone.
  const stale = room && [...room.seats].find(([, seat]) => seat.team >= 0 && seat.key === key)?.[0]
  const way = round && (stale || round.lost.has(key as string)) ? wayIn(room!, at) : undefined
  if (!room || !round || !way) return tell(peer, { error: 'over' })
  if (stale) leave(stale)
  const seat = round.lost.get(key as string)!
  clearTimeout(round.grace)
  round.lost.delete(seat.key)
  room.seats.set(peer, seat)
  joined.set(peer, room)
  hand(round, seat, false)
  show(room)
  replay(peer, round, seat, way)
}

/** A TV joins a room that is already there, also halfway through a round. It has played `at` beats of the round with this seed. */
function watchRoom(peer: Peer, slug: string, code: unknown, seed: unknown, at: unknown) {
  const room = rooms.get(code as string), round = room?.round
  // In public you would be looking over the shoulders of strangers.
  if (!room || room.open || room.slug !== slug) return tell(peer, { error: 'missing' })
  if (room.screens.size >= SCREENS) return tell(peer, { error: 'full' })
  const way = round && wayIn(room, seed === round.start.seed ? at : undefined)
  if (round && !way) return tell(peer, { error: 'over' })
  room.screens.add(peer)
  joined.set(peer, room)
  show(room)
  if (round && way) replay(peer, round, { team: 0, key: '' }, way)
}

export default defineRooms({
  close: leave,
  error: leave,
  message(peer, message) {
    const raw = message.text()
    if (raw.length > 1000) return
    let data
    try {
      data = JSON.parse(raw)
    } catch {
      return
    }
    if (!data || typeof data !== 'object') return
    let room = joined.get(peer)
    if (!room) {
      const slug = String(data.game)
      if (typeof data.back === 'string') return comeBack(peer, data.join, data.back, data.at)
      if (data.create === true) {
        const setup = Object.hasOwn(GAMES, slug) && GAMES[slug]!.validSetup(data.setup)
        if (!setup) return tell(peer, { error: 'setup' })
        room = newRoom(slug, setup)
        if (data.tv === true) {
          room.screens.add(peer)
          joined.set(peer, room)
          return show(room)
        }
      } else if (data.tv === true) return watchRoom(peer, slug, data.join, data.seed, data.at)
      else {
        room = rooms.get(data.join)
        if (data.join === PUBLIC || room?.open) {
          // A link to a match that is over leads to the next one.
          const match = room?.open && matches.takes(room.open) ? room.open : Object.hasOwn(GAMES, slug) ? matches.seek(slug, data.fresh === true) : undefined
          if (!match) return tell(peer, { moved: matches.board().matches[0]!.game })
          room = publicRoom(match)
          if (match.begun && room.slug === slug) return dropIn(peer, room, data)
        }
        if (room && room.slug !== slug) return tell(peer, { moved: room.slug })
      }
      if (!room) return tell(peer, { error: 'missing' })
      // Whoever dropped out of a running round can still come back, so their seat isn't free.
      const kept = room.round && fighting(room) ? room.round.lost.size : 0
      if (room.seats.size + kept >= room.game.seats) return tell(peer, { error: 'full' })
      const who = accounts.at(peer)
      room.seats.set(peer, { id: room.next++, name: who?.name ?? (room.open ? publicName : guestName)(data.name), who, team: -1, key: '', away: false })
      joined.set(peer, room)
      // Whoever comes in doesn't wait for a round that everyone else dropped out of.
      if (room.round && !fighting(room)) finish(room)
      if (room.open) {
        matches.arrived(room.open)
        // The last free place starts the match.
        if (room.round) return
      }
      return show(room)
    }
    if (data.ready === true) {
      room.round?.ready.add(peer)
      return look(room)
    }
    // A screen that runs behind may still report the end of an earlier round.
    const done = data.done === true && (data.seed === undefined || data.seed === room.round?.start.seed)
    if (room.screens.has(peer)) {
      if (!room.round && data.start === true) start(room)
      else if (room.round && done) {
        finish(room)
        show(room)
      }
      return
    }
    const seat = room.seats.get(peer)!
    if (room.round) {
      if (seat.team < 0) return
      if (typeof data.away === 'boolean') {
        hand(room.round, seat, data.away)
        look(room)
      }
      else if (room.game.validOrder(data.order)) {
        if (!seat.away) take(room, seat.team, data.order)
      } else if (data.quit === true) retire(room, seat)
      else if (room.open && Array.isArray(data.free)) {
        const { names } = room.round.start
        seat.out = data.out === true
        room.round.free = data.free.filter((team: unknown) => Number.isInteger(team) && names[team as number] !== undefined)
      }
      else if (done) {
        // Strangers can't end each other's battle, so in public everyone is done on their own.
        if (room.open) retire(room, seat)
        else {
          finish(room)
          show(room)
        }
      }
    } else if (!room.open && host(room) === peer) {
      const setup = room.game.validSetup(data.setup)
      if (setup) {
        room.setup = setup
        show(room)
      } else if (data.start === true) start(room)
    }
  }
})
