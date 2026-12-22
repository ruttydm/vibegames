import type { Peer } from 'crossws'
import { RATE, type Order } from '../../app/games/liquidwar/battle'
import { MAX_TEAMS } from '../../app/games/liquidwar/engine'
import { PUBLIC, publicBattle, WAIT, type NextMatch } from '../../app/games/liquidwar/lobby'
import { rollCall, validOrder, validSetup, type Beat, type FromRoom, type Setup } from '../../app/games/liquidwar/room'

// The server only deals out what every player wants. Every browser runs the same battle from them.
interface Seat { id: number; name: string; team: number }
interface Round {
  timer: ReturnType<typeof setTimeout>
  orders: Map<number, Order>
  gone: number[]
}
interface Room {
  code: string
  seats: Map<Peer, Seat>
  setup: Setup
  round?: Round
  next: number
  /** A public match has no host: the clock starts it, once. */
  open?: { name: string; mode: string; armies: number; at: number; timer?: ReturnType<typeof setTimeout> }
}
const rooms = new Map<string, Room>()
const joined = new Map<Peer, Room>()
const COUNT_IN = 3200

/** The public match that still takes players. As soon as it starts, the next one opens. */
let upcoming: Room | undefined
let turn = Math.floor(Math.random() * 120)

function publicRoom() {
  if (!upcoming) {
    const { setup, ...open } = publicBattle(turn++)
    upcoming = { code: roomCode('LIQ', rooms), seats: new Map(), setup, next: 1, open: { ...open, at: 0 } }
    rooms.set(upcoming.code, upcoming)
  }
  return upcoming
}

export function nextMatch(): NextMatch {
  const { seats, open } = publicRoom(), { name, mode, armies, at } = open!
  return { map: name, mode, armies, people: seats.size, starts: at ? Math.max(0, at - Date.now()) : null }
}

const tell = (peer: Peer, body: FromRoom) => void peer.send(JSON.stringify(body))
const host = (room: Room) => room.seats.keys().next().value

function show(room: Room) {
  const people = [...room.seats.values()].map(({ id, name }) => ({ id, name }))
  const open = room.open && { mode: room.open.mode, armies: room.open.armies, starts: Math.max(0, room.open.at - Date.now()) }
  for (const [peer, seat] of room.seats) {
    tell(peer, { room: { code: room.code, you: seat.id, host: people[0]!.id, people, running: !!room.round, open, ...room.setup } })
  }
}

function finish(room: Room) {
  if (!room.round) return
  clearTimeout(room.round.timer)
  room.round = undefined
  for (const seat of room.seats.values()) seat.team = -1
}

function start(room: Room) {
  const seats = [...room.seats]
  const bots = room.open ? Math.max(0, room.open.armies - seats.length) : room.setup.bots
  const names = rollCall(seats.map(([, seat]) => seat.name), bots)
  if (names.length < 2) return
  if (room === upcoming) upcoming = undefined
  const { map, rules } = room.setup
  const seed = Math.floor(Math.random() * 2147483646) + 1
  seats.forEach(([, seat], team) => {
    seat.team = team
  })
  const beat = () => {
    const round = room.round
    if (!round) return
    const beat: Beat = { orders: [...round.orders] }
    if (round.gone.length) beat.gone = round.gone.splice(0)
    const data = JSON.stringify({ beat } satisfies FromRoom)
    round.orders.clear()
    for (const [peer, seat] of room.seats) if (seat.team >= 0) peer.send(data)
  }
  room.round = {
    orders: new Map(),
    gone: [],
    timer: setTimeout(() => {
      if (room.round) room.round.timer = setInterval(beat, 1000 / RATE)
    }, COUNT_IN)
  }
  show(room)
  for (const [peer, { team }] of seats) tell(peer, { start: { seed, names, people: seats.length, rules, map, team } })
}

/** One player is done with the round. The computer leads their army on for the others. */
function drop(room: Room, team: number) {
  if (!room.round || team < 0) return
  room.round.orders.delete(team)
  room.round.gone.push(team)
  if (![...room.seats.values()].some(seat => seat.team >= 0)) finish(room)
}

function leave(peer: Peer) {
  const room = joined.get(peer)
  if (!room) return
  const team = room.seats.get(peer)!.team
  joined.delete(peer)
  room.seats.delete(peer)
  drop(room, team)
  if (room.seats.size) return show(room)
  if (room === upcoming) {
    clearTimeout(room.open!.timer)
    room.open!.at = 0
  } else rooms.delete(room.code)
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
      if (data.create === true) {
        const setup = validSetup(data.setup)
        if (!setup) return tell(peer, { error: 'setup' })
        room = { code: roomCode('LIQ', rooms), seats: new Map(), setup, next: 1 }
        rooms.set(room.code, room)
      } else {
        room = data.join === PUBLIC ? publicRoom() : rooms.get(data.join)
        // A public match that has begun takes nobody in, but the next one does.
        if (room?.open) room = publicRoom()
      }
      if (!room) return tell(peer, { error: 'missing' })
      if (room.seats.size >= MAX_TEAMS) return tell(peer, { error: 'full' })
      room.seats.set(peer, { id: room.next++, name: guestName(data.name), team: -1 })
      joined.set(peer, room)
      if (room.open) {
        const { open } = room, begin = () => start(room!)
        if (room.seats.size === 1) {
          open.at = Date.now() + WAIT
          open.timer = setTimeout(begin, WAIT)
        } else if (room.seats.size === MAX_TEAMS) {
          clearTimeout(open.timer)
          begin()
          return
        }
      }
      return show(room)
    }
    const team = room.seats.get(peer)?.team ?? -1
    if (room.round) {
      if (team >= 0 && validOrder(data.order)) room.round.orders.set(team, data.order)
      else if (data.done === true && team >= 0) {
        // Strangers can't end each other's battle, so in public everyone is done on their own.
        if (room.open) {
          room.seats.get(peer)!.team = -1
          drop(room, team)
        } else {
          finish(room)
          show(room)
        }
      }
    } else if (!room.open && host(room) === peer) {
      const setup = validSetup(data.setup)
      if (setup) {
        room.setup = setup
        show(room)
      } else if (data.start === true) start(room)
    }
  }
})
