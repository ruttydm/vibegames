import type { Peer } from 'crossws'
import { lunar } from '../../app/catalog/games/lunar'
import { isBody, isReport, isShot, PILOTS, type FromMoon } from '../../app/games/lunar/room'
import { defineRooms } from '../utils/rooms'

// Every pilot flies their own lander and tells the others where it is; the server passes it on.
interface Pilot { id: number; name: string; said: number; shot: number }
interface Room { screen?: Peer; code: string; body: string; pilots: Map<Peer, Pilot>; next: number }

const rooms = new Map<string, Room>()
const joined = new Map<Peer, Room>()

const tell = (peer: Peer, message: FromMoon) => void peer.send(JSON.stringify(message))

function show(room: Room) {
  const people = [...room.pilots.values()].map(({ id, name }) => ({ id, name }))
  if (room.screen) tell(room.screen, { room: { code: room.code, you: 0, host: people[0]?.id ?? 0, body: room.body, people } })
  for (const [peer, { id }] of room.pilots) {
    tell(peer, { room: { code: room.code, you: id, host: people[0]!.id, body: room.body, people } })
  }
}

function pass(room: Room, from: Peer, message: FromMoon) {
  const text = JSON.stringify(message)
  room.screen?.send(text)
  for (const peer of room.pilots.keys()) if (peer !== from) peer.send(text)
}

function leave(peer: Peer) {
  const room = joined.get(peer)
  if (!room) return
  joined.delete(peer)
  if (room.screen === peer) room.screen = undefined
  room.pilots.delete(peer)
  if (room.screen || room.pilots.size) show(room)
  else rooms.delete(room.code)
}

export default defineRooms({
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
        room = { code: roomCode(lunar.room!.prefix!, rooms), body: data.body, pilots: new Map(), next: 1 }
        rooms.set(room.code, room)
      } else room = rooms.get(data.join)
      if (!room) return tell(peer, { error: 'missing' })
      if (room.pilots.size >= PILOTS) return tell(peer, { error: 'full' })
      if (data.create === true && data.tv === true && isBody(data.body)) room.screen = peer
      else room.pilots.set(peer, { id: room.next++, name: guestName(data.name), said: 0, shot: 0 })
      joined.set(peer, room)
      return show(room)
    }
    if (peer === room.screen) return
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
