import type { Peer } from 'crossws'
import { LENGTHS, Sea } from '../../app/games/auldlangsea/engine'
import type { FromSea } from '../../app/games/auldlangsea/room'

// The server deals the cards and runs the evening. A TV watches; every captain has a phone, a tablet or a computer.
interface Seat { id: number; ticket: string; peer?: Peer }
interface Room { sea: Sea; tv?: Seat; seats: Seat[]; timer?: ReturnType<typeof setTimeout>; idle?: ReturnType<typeof setTimeout> }

const IDLE = 15 * 60000
const TV = -1
const rooms = new Map<string, Room>()
const joined = new Map<Peer, { room: Room; seat: Seat }>()

const tell = (peer: Peer, message: FromSea) => void peer.send(JSON.stringify(message))
const random = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32
const everyone = (room: Room) => room.tv ? [room.tv, ...room.seats] : room.seats

/** The TV leads, and so does the first captain at the table. */
const leader = (room: Room) => (room.seats.find(seat => seat.peer) ?? room.seats[0])?.id ?? TV

function publish(room: Room) {
  clearTimeout(room.timer)
  // An empty room has no clock, or it would tick on forever.
  if (!everyone(room).some(seat => seat.peer)) return
  const { sea } = room, now = Date.now()
  sea.tick(now)
  const lead = leader(room)
  for (const { id, peer, ticket } of everyone(room)) {
    if (peer) tell(peer, { sea: sea.view, mine: sea.mine(id), you: id, lead, ticket, now })
  }
  const { end, paused } = sea.view
  if (end && paused === null) room.timer = setTimeout(publish, Math.max(20, end - now + 5), room)
}

function drop(peer: Peer) {
  const link = joined.get(peer)
  if (!link) return
  joined.delete(peer)
  const { room, seat } = link
  seat.peer = undefined
  const captain = room.sea.captain(seat.id)
  if (captain) captain.online = false
  if (everyone(room).some(({ peer }) => peer)) return publish(room)
  hold(room)
}

/** Nobody is looking: hold the evening, and clear the table later. */
function hold(room: Room) {
  room.sea.pause(Date.now(), true)
  clearTimeout(room.timer)
  clearTimeout(room.idle)
  room.idle = setTimeout(() => rooms.delete(room.sea.view.code), IDLE)
}

function sit(peer: Peer, room: Room, seat: Seat) {
  if (seat.peer && seat.peer !== peer) {
    joined.delete(seat.peer)
    tell(seat.peer, { error: 'elsewhere' })
  }
  const empty = !everyone(room).some(({ peer }) => peer)
  clearTimeout(room.idle)
  seat.peer = peer
  joined.set(peer, { room, seat })
  const captain = room.sea.captain(seat.id)
  if (captain) captain.online = true
  if (empty) room.sea.pause(Date.now(), false)
  publish(room)
}

function enter(peer: Peer, data: Record<string, unknown>) {
  if (data.create === true) {
    const code = roomCode('SEA', rooms), tv = data.tv === true
    const room: Room = { sea: new Sea(code, tv, random), seats: [] }
    rooms.set(code, room)
    const seat = { id: tv ? TV : room.sea.add(guestName(data.name)), ticket: crypto.randomUUID() }
    if (tv) room.tv = seat
    else room.seats.push(seat)
    if (data.solo === true) for (let i = 0; i < 3; i++) room.sea.addBot()
    return sit(peer, room, seat)
  }
  const room = rooms.get(String(data.join))
  if (!room) return tell(peer, { error: 'missing' })
  if (typeof data.back === 'string') {
    const seat = everyone(room).find(({ ticket }) => ticket === data.back)
    if (seat) return sit(peer, room, seat)
  }
  const id = room.sea.add(guestName(data.name))
  if (id < 0) return tell(peer, { error: room.sea.view.phase === 'lobby' ? 'full' : 'sailing' })
  const seat = { id, ticket: crypto.randomUUID() }
  room.seats.push(seat)
  sit(peer, room, seat)
}

export default defineWebSocketHandler({
  close: drop,
  error: drop,
  message(peer, message) {
    const raw = message.text()
    if (raw.length > 2000) return
    let data
    try {
      data = JSON.parse(raw)
    } catch {
      return
    }
    if (!data || typeof data !== 'object') return
    const link = joined.get(peer)
    if (!link) return enter(peer, data)
    const { room, seat } = link, { sea } = room, { view } = sea, now = Date.now()
    if (sea.tick(now)) return publish(room)
    // A tap that belongs to a moment that has passed
    if (data.serial !== view.serial) return
    const lobby = view.phase === 'lobby'
    if (data.leave === true && seat.id !== TV) {
      joined.delete(peer)
      room.seats = room.seats.filter(other => other !== seat)
      if (lobby) sea.remove(seat.id)
      else Object.assign(sea.captain(seat.id)!, { bot: true, online: true })
      publish(room)
      // Only a screen that lost its connection can still come back.
      if (!everyone(room).length) rooms.delete(view.code)
      else if (!everyone(room).some(({ peer }) => peer)) hold(room)
      return
    }
    const act = () => {
      if (view.paused !== null) return
      if (data.orders) {
        if (!sea.order(seat.id, data.orders, data.ready === true)) return
        // A draft stays between the server and this phone.
        if (data.ready !== true && data.reopen !== true) return
      } else if (Number.isInteger(data.battle)) {
        if (!sea.reply(seat.id, data.battle, data.answer)) return
      } else if (Number.isInteger(data.pearl)) {
        if (!sea.pearl(seat.id, data.pearl)) return
      } else return
      publish(room)
    }
    if (seat.id === TV || seat.id === leader(room)) {
      if (data.start === true && lobby) sea.start(now)
      else if (data.again === true && view.phase === 'final') sea.lobby(now)
      else if (LENGTHS.includes(data.rounds) && lobby) view.rounds = data.rounds
      else if (data.bot === true && lobby) sea.addBot()
      else if (Number.isInteger(data.remove) && lobby) {
        const other = room.seats.find(({ id }) => id === data.remove)
        if (other === seat) return
        if (other) {
          room.seats = room.seats.filter(seat => seat !== other)
          if (other.peer) {
            joined.delete(other.peer)
            tell(other.peer, { error: 'removed' })
          }
        }
        sea.remove(data.remove)
      } else if (typeof data.pause === 'boolean') sea.pause(now, data.pause)
      else if (data.skip === true && view.end && view.paused === null && ['battle', 'toll'].includes(view.phase)) sea.advance(now)
      else if (seat.id === TV) return
      else return act()
      return publish(room)
    }
    act()
  }
})
