import type { Peer } from 'crossws'
import { PUBLIC, rollCall, WAIT, type BattleGame, type BattleSetup, type Beat, type FromRoom, type NextBattle, type RoundStart } from '../../app/games/battle'
import { asteroids } from '../../app/games/asteroids/room'
import { heavystarch } from '../../app/games/heavystarch/room'
import { liquidwar } from '../../app/games/liquidwar/room'
import { mudcrowns } from '../../app/games/mudcrowns/room'
import { overthetop } from '../../app/games/overthetop/room'
import { snake } from '../../app/games/snake/room'
import { treadlightly } from '../../app/games/treadlightly/room'
import { waterloo } from '../../app/games/waterloo/room'

const GAMES = { liquidwar, snake, waterloo, asteroids, mudcrowns, overthetop, treadlightly, heavystarch } as unknown as Record<string, BattleGame>
/** The public battle takes turns between these. */
const ROTATION = ['liquidwar', 'snake', 'mudcrowns', 'overthetop', 'waterloo']

// The server only deals out what every player wants. Every browser runs the same battle from them.
interface Seat { id: number; name: string; team: number; key: string; away: boolean }
interface Round {
  timer: ReturnType<typeof setTimeout>
  start: Omit<RoundStart, 'team' | 'key'>
  orders: [team: number, order: unknown][]
  hands: [team: number, computer: boolean][]
  beats: number
  /** Every beat that wasn't empty, so a returning player can play what they missed. */
  log: [at: number, beat: Beat][]
  /** Players who lost their connection, by key. */
  lost: Map<string, Seat>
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
  /** A public battle has no host: the clock starts it, once. */
  open?: { name: string; about: string; size: number; at: number; timer?: ReturnType<typeof setTimeout> }
}
const rooms = new Map<string, Room>()
const joined = new Map<Peer, Room>()
const COUNT_IN = 3200
const GRACE = 5 * 60000
/** Two hours of orders at 20 a second. After that a round goes on, but nobody can come back into it. */
const LOG = 144000
/** TVs in one room */
const SCREENS = 4

/** The public battle that still takes players. As soon as it starts, the next one opens. */
let upcoming: Room | undefined
let turn = Math.floor(Math.random() * 1000)

function newRoom(slug: string, setup: BattleSetup, open?: Room['open']) {
  const game = GAMES[slug]!
  const room: Room = { slug, game, code: roomCode(game.prefix, rooms), screens: new Set(), seats: new Map(), setup, next: 1, open }
  rooms.set(room.code, room)
  return room
}

function publicRoom() {
  if (!upcoming) {
    const slug = ROTATION[turn % ROTATION.length]!
    const { setup, ...open } = GAMES[slug]!.open(Math.floor(turn++ / ROTATION.length))
    upcoming = newRoom(slug, setup, { ...open, at: 0 })
  }
  return upcoming
}

export function nextBattle(): NextBattle {
  const { slug, game, seats, open } = publicRoom(), { name, about, at } = open!
  return { game: slug, title: game.title, name, about, people: seats.size, starts: at ? Math.max(0, at - Date.now()) : null }
}

const tell = (peer: Peer, body: FromRoom) => void peer.send(JSON.stringify(body))
const host = (room: Room) => room.seats.keys().next().value
const fighting = (room: Room) => [...room.seats.values()].some(seat => seat.team >= 0)

function show(room: Room) {
  const people = [...room.seats.values()].map(({ id, name }) => ({ id, name }))
  const open = room.open && { name: room.open.name, about: room.open.about, starts: Math.max(0, room.open.at - Date.now()) }
  const state = { code: room.code, host: people[0]?.id ?? 0, people, screens: room.screens.size, running: !!room.round, setup: room.setup, open }
  for (const peer of room.screens) tell(peer, { room: { ...state, you: 0 } })
  for (const [peer, seat] of room.seats) tell(peer, { room: { ...state, you: seat.id } })
}

function finish(room: Room) {
  if (room.round) {
    clearTimeout(room.round.timer)
    clearTimeout(room.round.grace)
    room.round = undefined
    for (const seat of room.seats.values()) seat.team = -1
  }
  if (!room.seats.size && !room.screens.size && room !== upcoming) rooms.delete(room.code)
}

function start(room: Room) {
  const seats = [...room.seats]
  if (!seats.length) return
  const bots = room.open ? Math.max(0, room.open.size - seats.length) : room.setup.bots
  const names = rollCall(seats.map(([, seat]) => seat.name), bots, room.game.computers)
  if (names.length < 2) return
  if (room === upcoming) upcoming = undefined
  const seed = Math.floor(Math.random() * 2147483646) + 1
  const beat = () => {
    const round = room.round
    if (!round) return
    const beat: Beat = { orders: round.orders.splice(0) }
    if (round.hands.length) beat.hands = round.hands.splice(0)
    if ((beat.orders.length || beat.hands) && round.beats < LOG) round.log.push([round.beats, beat])
    round.beats++
    const data = JSON.stringify({ beat } satisfies FromRoom)
    for (const peer of room.screens) peer.send(data)
    for (const [peer, seat] of room.seats) if (seat.team >= 0) peer.send(data)
  }
  const round: Round = room.round = {
    start: { seed, names, people: seats.length, setup: room.setup },
    orders: [],
    hands: [],
    beats: 0,
    log: [],
    lost: new Map(),
    timer: setTimeout(() => {
      round.timer = setInterval(beat, 1000 / room.game.rate)
    }, COUNT_IN)
  }
  seats.forEach(([, seat], team) => {
    Object.assign(seat, { team, key: crypto.randomUUID(), away: false })
  })
  show(room)
  for (const peer of room.screens) tell(peer, { start: { ...round.start, team: 0, key: '' } })
  for (const [peer, { team, key }] of seats) tell(peer, { start: { ...round.start, team, key } })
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
    if (!room.seats.size && !room.screens.size && !room.round) rooms.delete(room.code)
    else show(room)
    return
  }
  const seat = room.seats.get(peer)!, { round } = room
  joined.delete(peer)
  room.seats.delete(peer)
  if (round && seat.team >= 0) {
    hand(round, seat, true)
    round.lost.set(seat.key, seat)
    if (!fighting(room)) round.grace = setTimeout(() => {
      finish(room)
      if (room.screens.size) show(room)
    }, GRACE)
  }
  if (room.seats.size || room.screens.size) return show(room)
  if (room === upcoming) {
    clearTimeout(room.open!.timer)
    room.open!.at = 0
  } else if (!room.round) rooms.delete(room.code)
}

/** Back into a running round, with everything that happened since beat `at`; from the start when `at` is no number. */
function comeBack(peer: Peer, code: unknown, key: unknown, at: unknown) {
  const room = rooms.get(code as string), round = room?.round
  if (!room || !round || round.beats >= LOG) return tell(peer, { error: 'over' })
  // The old connection may not have noticed yet that it is gone.
  const stale = [...room.seats].find(([, seat]) => seat.team >= 0 && seat.key === key)?.[0]
  if (stale) leave(stale)
  const seat = round.lost.get(key as string)
  if (!seat) return tell(peer, { error: 'over' })
  clearTimeout(round.grace)
  round.lost.delete(seat.key)
  room.seats.set(peer, seat)
  joined.set(peer, room)
  hand(round, seat, false)
  show(room)
  replay(peer, round, seat, at)
}
function replay(peer: Peer, round: Round, { team, key }: { team: number; key: string }, at: unknown) {
  const whole = !Number.isInteger(at) || (at as number) < 0 || (at as number) > round.beats, from = whole ? 0 : at as number
  if (whole) tell(peer, { start: { ...round.start, team, key, late: true } })
  tell(peer, { missed: { beats: round.beats - from, log: round.log.filter(([place]) => place >= from).map(([place, beat]) => [place - from, beat]) } })
}

/** A TV joins a room that is already there, also halfway through a round. It has played `at` beats of the round with this seed. */
function watchRoom(peer: Peer, slug: string, code: unknown, seed: unknown, at: unknown) {
  const room = rooms.get(code as string), round = room?.round
  // In public you would be looking over the shoulders of strangers.
  if (!room || room.open || room.slug !== slug) return tell(peer, { error: 'missing' })
  if (room.screens.size >= SCREENS) return tell(peer, { error: 'full' })
  if (round && round.beats >= LOG) return tell(peer, { error: 'over' })
  room.screens.add(peer)
  joined.set(peer, room)
  show(room)
  if (round) replay(peer, round, { team: 0, key: '' }, seed === round.start.seed ? at : undefined)
}

export default defineWebSocketHandler({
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
        room = data.join === PUBLIC ? publicRoom() : rooms.get(data.join)
        // A public battle that has begun takes nobody in, but the next one does.
        if (room?.open) room = publicRoom()
        if (room && room.slug !== slug) return tell(peer, { moved: room.slug })
      }
      if (!room) return tell(peer, { error: 'missing' })
      // Whoever dropped out of a running round can still come back, so their seat isn't free.
      const kept = room.round && fighting(room) ? room.round.lost.size : 0
      if (room.seats.size + kept >= room.game.seats) return tell(peer, { error: 'full' })
      room.seats.set(peer, { id: room.next++, name: guestName(data.name), team: -1, key: '', away: false })
      joined.set(peer, room)
      // Whoever comes in doesn't wait for a round that everyone else dropped out of.
      if (room.round && !fighting(room)) finish(room)
      if (room.open) {
        const { open } = room, begin = () => start(room!)
        if (room.seats.size === 1) {
          open.at = Date.now() + WAIT
          open.timer = setTimeout(begin, WAIT)
        } else if (room.seats.size === room.game.seats) {
          clearTimeout(open.timer)
          begin()
          return
        }
      }
      return show(room)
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
      if (typeof data.away === 'boolean') hand(room.round, seat, data.away)
      else if (room.game.validOrder(data.order)) {
        if (!seat.away) take(room, seat.team, data.order)
      } else if (data.quit === true) retire(room, seat)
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
