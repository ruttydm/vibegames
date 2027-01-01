import type { Peer } from 'crossws'
import { validBrush, type Brush } from '../../app/games/evosim/engine'
import { validDNA, type DNA } from '../../app/games/evosim/genome'
import { freeCode } from '../utils/roomCode'
import { defineRooms } from '../utils/rooms'

interface Room {
  screen?: Peer
  code: string
  mode: 'Arena' | 'Sandbox'
  peers: Map<Peer, DNA>
  timer?: ReturnType<typeof setInterval>
  brushes: Brush[]
}
const rooms = new Map<string, Room>()
const joined = new Map<Peer, Room>()
function tell(room: Room, body: object) {
  const data = JSON.stringify(body)
  room.screen?.send(data)
  for (const p of room.peers.keys()) p.send(data)
}
function roster(room: Room) {
  room.screen?.send(JSON.stringify({ code: room.code, mode: room.mode, seat: -1, count: room.peers.size }))
  let seat = 0
  for (const p of room.peers.keys())
    p.send(JSON.stringify({ code: room.code, mode: room.mode, seat: seat++, count: room.peers.size }))
}
function leave(peer: Peer) {
  const room = joined.get(peer)
  if (!room) return
  room.peers.delete(peer)
  joined.delete(peer)
  if (room.screen === peer) room.screen = undefined
  if (!room.peers.size) {
    clearInterval(room.timer)
    room.timer = undefined
    room.brushes = []
    if (room.screen) room.screen.send(JSON.stringify({ count: 0 }))
    else rooms.delete(room.code)
  } else if (!room.timer) roster(room)
  else tell(room, { count: room.peers.size })
}
export default defineRooms({
  close: leave,
  error: leave,
  message(peer, msg) {
    const raw = msg.text()
    if (raw.length > 12000) return
    let m
    try {
      m = JSON.parse(raw)
    } catch {
      return
    }
    if (!m || typeof m !== 'object') return
    let room = joined.get(peer)
    if (!room) {
      if (!validDNA(m.dna)) return void peer.send(JSON.stringify({ error: 'Invalid genome' }))
      if (m.create === 'Arena' || m.create === 'Sandbox') {
        const code = freeCode(() => 'EVO-' + crypto.randomUUID().slice(0, 5).toUpperCase(), rooms)
        room = { code, mode: m.create, peers: new Map(), brushes: [] }
        rooms.set(code, room)
      } else room = rooms.get(m.join)
      if (!room || room.timer || room.peers.size >= (room.mode === 'Arena' ? 2 : 4)) {
        peer.send(JSON.stringify({ error: 'Room unavailable, full or already started' }))
        return
      }
      if ((m.create === 'Arena' || m.create === 'Sandbox') && m.tv === true) room.screen = peer
      else room.peers.set(peer, m.dna)
      joined.set(peer, room)
      roster(room)
      return
    }
    if (m.start && !room.timer && (peer === room.screen || room.peers.keys().next().value === peer) && room.peers.size >= 2) {
      const active = room
      const [dna, ...guests] = active.peers.values()
      tell(active, {
        start: {
          mode: active.mode,
          seed: Math.floor(Math.random() * 2147483647),
          dna,
          ...(active.mode === 'Arena' ? { rival: guests[0] } : { guests })
        }
      })
      let ticks = 0
      active.timer = setInterval(() => {
        tell(active, { steps: 3, brushes: active.brushes.splice(0) })
        ticks += 3
        if (active.mode === 'Arena' && ticks >= 1800) clearInterval(active.timer)
      }, 200)
    } else if (peer !== room.screen && room.timer && room.mode === 'Sandbox' && room.brushes.length < 24 && validBrush(m.brush)) {
      room.brushes.push(m.brush)
    }
  }
})
