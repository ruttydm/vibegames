import type { Peer } from 'crossws'
import { TV_SEAT, type NightNews } from '../../app/utils/night'
import { Night } from '../utils/night'
import { defineRooms } from '../utils/rooms'

interface Seat { id: number; ticket: string; peer?: Peer }
interface Room { night: Night; seats: Seat[]; timer?: ReturnType<typeof setTimeout>; idle?: ReturnType<typeof setTimeout> }
const rooms = new Map<string, Room>()
const joined = new Map<Peer, { room: Room; seat: Seat }>()
/** Everybody's phone may sleep for a while. */
const IDLE = 60 * 60000
/** A TV alone in a lobby loses its connection for a moment too. */
const ALONE = 5 * 60000
const tell = (peer: Peer, message: NightNews | { error: string }) => void peer.send(JSON.stringify(message))

function publish(room: Room) {
  clearTimeout(room.timer)
  const { night, seats } = room, now = Date.now()
  night.tick(now)
  for (const { id, ticket, peer } of seats) if (peer) tell(peer, { night: night.view, you: id, ticket, now })
  if (night.view.end) room.timer = setTimeout(publish, Math.max(20, night.view.end - now + 5), room)
}
function empty(room: Room, good: boolean) {
  clearTimeout(room.timer)
  clearTimeout(room.idle)
  const close = () => void rooms.delete(room.night.view.code)
  const { length } = room.night.view.guests
  // A TV that goes away on purpose and that nobody joined leaves nothing behind.
  if (good && !length) close()
  else room.idle = setTimeout(close, length ? IDLE : ALONE)
}
function drop(peer: Peer, good = false) {
  const link = joined.get(peer)
  if (!link) return
  joined.delete(peer)
  const { room, seat } = link, now = Date.now()
  seat.peer = undefined
  room.night.online(seat.id, false, now)
  if (good) {
    room.seats = room.seats.filter(other => other !== seat)
    room.night.remove(seat.id, now)
  }
  if (room.seats.some(({ peer }) => peer)) publish(room)
  else empty(room, good)
}
function sit(peer: Peer, room: Room, seat: Seat) {
  if (seat.peer && seat.peer !== peer) {
    joined.delete(seat.peer)
    tell(seat.peer, { error: 'elsewhere' })
  }
  clearTimeout(room.idle)
  seat.peer = peer
  joined.set(peer, { room, seat })
  room.night.online(seat.id, true, Date.now())
}
function enter(peer: Peer, data: Record<string, unknown>) {
  const tv = data.tv === true, now = Date.now()
  let room = rooms.get(String(data.join ?? ''))
  if (data.create === true) {
    // After a restart of the server the same night goes on under the same code.
    const old = typeof data.code === 'string' && /^PLAY-[A-Z0-9]{4}$/.test(data.code) ? data.code : undefined
    room = old ? rooms.get(old) : undefined
    if (!room) {
      const code = old ?? roomCode('PLAY', rooms)
      room = { night: new Night(code), seats: [] }
      rooms.set(code, room)
    }
  }
  if (!room) return tell(peer, { error: 'missing' })
  let seat = room.seats.find(({ ticket }) => ticket === data.back)
  if (!seat && tv) {
    // One TV a night: the newest wins.
    seat = room.seats.find(({ id }) => id === TV_SEAT)
    if (!seat) room.seats.push(seat = { id: TV_SEAT, ticket: '' })
    seat.ticket = crypto.randomUUID()
  }
  if (!seat) {
    const id = room.night.add(guestName(data.name), now)
    if (!id) return tell(peer, { error: 'full' })
    room.seats.push(seat = { id, ticket: crypto.randomUUID() })
  } else if (typeof data.name === 'string') room.night.rename(seat.id, guestName(data.name))
  sit(peer, room, seat)
  if (data.create === true && data.game) room.night.adopt(data.game, data.room, now)
  publish(room)
}

export default defineRooms({
  close: peer => drop(peer),
  error: peer => drop(peer),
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
    const link = joined.get(peer)
    if (!link) return enter(peer, data)
    const { room, seat: { id } } = link, { night } = room, now = Date.now()
    if (data.leave === true) return drop(peer, true)
    if (typeof data.name === 'string') night.rename(id, guestName(data.name))
    // A tap that belongs to a moment that has passed
    else if (!night.tick(now) && data.serial === night.view.serial) {
      if ('vote' in data) night.choose(id, data.vote, now)
      else if ('pick' in data) night.pick(id, data.pick, now)
      else if (data.done === true) night.done(id, now)
      else if ('adopt' in data) night.take(id, data.adopt, data.room, now)
      else if ('room' in data) night.opened(id, data.room)
    }
    publish(room)
  }
})
