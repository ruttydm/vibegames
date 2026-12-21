import type { Peer } from 'crossws'
import { isBody, isReport, isShot, PILOTS, type FromMoon } from '../../app/games/lunar/room'

// Every pilot flies their own lander and tells the others where it is; the server passes it on.
interface Pilot { id: number; name: string; said: number; shot: number }
interface Room { code: string; body: string; pilots: Map<Peer, Pilot>; next: number }

const rooms = new Map<string, Room>()
const joined = new Map<Peer, Room>()

const tell = (peer: Peer, message: FromMoon) => void peer.send(JSON.stringify(message))

function show(room: Room) {
  const people = [...room.pilots.values()].map(({ id, name }) => ({ id, name }))
  for (const [peer, { id }] of room.pilots) {
    tell(peer, { room: { code: room.code, you: id, host: people[0]!.id, body: room.body, people } })
  }
}

function pass(room: Room, from: Peer, message: FromMoon) {
  const text = JSON.stringify(message)
  for (const peer of room.pilots.keys()) if (peer !== from) peer.send(text)
}

function leave(peer: Peer) {
  const room = joined.get(peer)
  if (!room) return
  joined.delete(peer)
  room.pilots.delete(peer)
  if (room.pilots.size) show(room)
  else rooms.delete(room.code)
}

export default defineWebSocketHandler({
  close: leave,
  error: leave,
  message(peer, message) {
    const raw = message.text()
    if (raw.length > 500) return
    let data
    try {
      data = JSON.parse(raw)
    } catch {
      return
    }
    if (!data || typeof data !== 'object') return
    let room = joined.get(peer)
    if (!room) {
      if (data.create === true && isBody(data.body)) {
        room = { code: roomCode('MOON', rooms), body: data.body, pilots: new Map(), next: 1 }
        rooms.set(room.code, room)
      } else room = rooms.get(data.join)
      if (!room) return tell(peer, { error: 'missing' })
      if (room.pilots.size >= PILOTS) return tell(peer, { error: 'full' })
      room.pilots.set(peer, { id: room.next++, name: guestName(data.name), said: 0, shot: 0 })
      joined.set(peer, room)
      return show(room)
    }
    const pilot = room.pilots.get(peer)!, now = Date.now()
    if (isReport(data.at) && now - pilot.said >= 40) {
      pilot.said = now
      pass(room, peer, { at: data.at, by: pilot.id })
    } else if (isShot(data.shot) && now - pilot.shot >= 700) {
      pilot.shot = now
      pass(room, peer, { shot: data.shot })
    } else if (isBody(data.body) && room.pilots.keys().next().value === peer && room.body !== data.body) {
      room.body = data.body
      show(room)
    }
  }
})
