import type { Peer } from 'crossws'
import { valid, type Command } from '../../app/games/antcolony/engine'
import { freeCode } from '../utils/roomCode'
import { defineRooms } from '../utils/rooms'

// A room has one ordered stream of commands and simulation ticks. Clients
// need neither a per-ant stream nor a connection to a particular host player.
interface Room {
  screen?: Peer
  code: string
  players: Set<Peer>
  timer?: ReturnType<typeof setInterval>
  commands: Command[]
}
const rooms = new Map<string, Room>()
const joined = new Map<Peer, Room>()
function send(room: Room, payload: object) {
  const data = JSON.stringify(payload)
  room.screen?.send(data)
  for (const p of room.players) p.send(data)
}
function leave(peer: Peer) {
  const room = joined.get(peer)
  if (!room) return
  joined.delete(peer)
  if (room.screen === peer) room.screen = undefined
  room.players.delete(peer)
  if (!room.players.size) {
    clearInterval(room.timer)
    room.timer = undefined
    room.commands = []
    if (room.screen) room.screen.send(JSON.stringify({ count: 0 }))
    else rooms.delete(room.code)
  } else send(room, { count: room.players.size })
}
export default defineRooms({
  close: leave,
  error: leave,
  message(peer, msg) {
    const raw = msg.text()
    if (raw.length > 8192) return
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
        const code = freeCode(() => crypto.randomUUID().slice(0, 6).toUpperCase(), rooms)
        room = { code, players: new Set(), commands: [] }
        rooms.set(code, room)
      } else room = rooms.get(data.join)
      if (!room || room.timer || room.players.size >= 4) {
        peer.send(JSON.stringify({ error: 'Room unavailable, full or already running' }))
        return
      }
      if (data.create === true && data.tv === true) room.screen = peer
      else room.players.add(peer)
      joined.set(peer, room)
      send(room, { code: room.code, count: room.players.size })
      return
    }
    if (data.start === true && !room.timer && room.players.size) {
      const active = room
      send(active, { seed: Math.floor(Math.random() * 2147483646) + 1 })
      active.timer = setInterval(() => send(active, { steps: 2, commands: active.commands.splice(0) }), 100)
    } else if (peer !== room.screen && room.timer && room.commands.length < 32 && valid(data.command)) {
      const { op, i, value, points } = data.command as Command
      if (op === 'outpost' && (!Array.isArray(points) || points.length !== 1)) return
      room.commands.push({ op, i, value, points })
    }
  }
})
