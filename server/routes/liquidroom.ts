import type { Peer } from 'crossws'
import { RATE } from '../../app/games/liquidwar/battle'
import { MAX_TEAMS } from '../../app/games/liquidwar/engine'
import { BEAT, rollCall, validSetup, type FromRoom, type Setup } from '../../app/games/liquidwar/room'

// The server only deals out orders and key presses. Every browser runs the same battle from them.
interface Seat { id: number; name: string; team: number }
interface Round {
  timer: ReturnType<typeof setTimeout>
  left: number
  keys: Map<number, number>
  gone: number[]
}
interface Room {
  code: string
  seats: Map<Peer, Seat>
  setup: Setup
  round?: Round
  next: number
}
const rooms = new Map<string, Room>()
const joined = new Map<Peer, Room>()
const COUNT_IN = 3200

const tell = (peer: Peer, body: FromRoom) => void peer.send(JSON.stringify(body))
const host = (room: Room) => room.seats.keys().next().value

function show(room: Room) {
  const people = [...room.seats.values()].map(({ id, name }) => ({ id, name }))
  for (const [peer, seat] of room.seats) {
    tell(peer, { room: { code: room.code, you: seat.id, host: people[0]!.id, people, running: !!room.round, ...room.setup } })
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
  const names = rollCall(seats.map(([, seat]) => seat.name), room.setup.bots, MAX_TEAMS)
  if (names.length < 2) return
  const { map, minutes } = room.setup
  const seed = Math.floor(Math.random() * 2147483646) + 1
  seats.forEach(([, seat], team) => {
    seat.team = team
  })
  const beat = () => {
    const round = room.round
    if (!round) return
    const data = JSON.stringify({ beat: { keys: [...round.keys], gone: round.gone.splice(0) } } satisfies FromRoom)
    round.keys.clear()
    for (const [peer, seat] of room.seats) if (seat.team >= 0) peer.send(data)
    round.left -= BEAT
    if (round.left <= 0) {
      finish(room)
      show(room)
    }
  }
  room.round = {
    left: minutes * 60 * RATE,
    keys: new Map(),
    gone: [],
    timer: setTimeout(() => {
      if (room.round) room.round.timer = setInterval(beat, 1000 * BEAT / RATE)
    }, COUNT_IN)
  }
  show(room)
  for (const [peer, { team }] of seats) tell(peer, { start: { seed, names, people: seats.length, minutes, map, team } })
}

function leave(peer: Peer) {
  const room = joined.get(peer)
  if (!room) return
  const team = room.seats.get(peer)?.team ?? -1
  joined.delete(peer)
  room.seats.delete(peer)
  if (!room.seats.size) {
    finish(room)
    rooms.delete(room.code)
    return
  }
  if (room.round) {
    room.round.keys.delete(team)
    if (team >= 0) room.round.gone.push(team)
    if (![...room.seats.values()].some(seat => seat.team >= 0)) finish(room)
  }
  show(room)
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
      } else room = rooms.get(data.join)
      if (!room) return tell(peer, { error: 'missing' })
      if (room.seats.size >= MAX_TEAMS) return tell(peer, { error: 'full' })
      room.seats.set(peer, { id: room.next++, name: guestName(data.name), team: -1 })
      joined.set(peer, room)
      return show(room)
    }
    const team = room.seats.get(peer)?.team ?? -1
    if (room.round) {
      if (team >= 0 && Number.isInteger(data.keys) && data.keys >= 0 && data.keys < 16) room.round.keys.set(team, data.keys)
      else if (data.done === true && host(room) === peer) {
        finish(room)
        show(room)
      }
    } else if (host(room) === peer) {
      const setup = validSetup(data.setup)
      if (setup) {
        room.setup = setup
        show(room)
      } else if (data.start === true) start(room)
    }
  }
})
