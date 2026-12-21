import type { Peer } from 'crossws'
import { reactions, type Command, type Update } from '../../app/games/party/protocol'
import { Party } from '../utils/partyManager'

interface Seat {
  id: string
  ticket: string
  peer?: Peer
  lastReaction?: number
}
interface Room {
  game: Party
  seats: Seat[]
  timer?: ReturnType<typeof setTimeout>
  idle?: ReturnType<typeof setTimeout>
}
const rooms = new Map<string, Room>()
const connections = new Map<string, { room: Room; seat: Seat }>()
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function code() {
  let value: string
  do {
    value = Array.from(crypto.getRandomValues(new Uint8Array(4)), (x) => alphabet[x % alphabet.length]).join(
      '',
    )
  } while (rooms.has(value))
  return value
}
function send(peer: Peer, update: Update) {
  peer.send(JSON.stringify(update))
}
function publish(room: Room) {
  const game = room.game
  const show = game.view
  const now = Date.now()
  game.tick(now)
  for (const seat of room.seats) {
    if (seat.peer) send(seat.peer, { show, id: seat.id, mine: game.mine(seat.id), now })
  }
  clearTimeout(room.timer)
  const next = show.celebrating
    ? show.midnight + 15000
    : Math.min(
        show.midnight - 10000 > now ? show.midnight - 10000 : Infinity,
        show.end && show.paused === null ? show.end : Infinity,
      )
  if (Number.isFinite(next))
    room.timer = setTimeout(() => publish(room), Math.min(86400000, Math.max(1, next - now)))
}
function remove(room: Room, seat: Seat) {
  if (seat.peer) {
    connections.delete(seat.peer.id)
    send(seat.peer, { left: true })
  }
  room.seats = room.seats.filter((s) => s !== seat)
  room.game.view.guests = room.game.view.guests.filter((g) => g.id !== seat.id)
}
function attach(peer: Peer, msg: Command) {
  const now = Date.now()
  let room: Room | undefined
  let seat: Seat
  if (msg.type === 'create') {
    const midnight = Number(msg.midnight)
    if (!Number.isSafeInteger(midnight) || midnight < now - 30000 || midnight > now + 367 * 86400000)
      throw Error('Check your clock')
    const key = code()
    room = { game: new Party(key, midnight), seats: [] }
    rooms.set(key, room)
    seat = { id: 'tv', ticket: crypto.randomUUID() }
    room.seats.push(seat)
  } else {
    room = rooms.get(String(msg.code))
    if (!room) throw Error('Room not found. Check the code on the TV.')
    if (msg.type === 'resume') {
      const existing = room.seats.find((s) => s.ticket === msg.ticket)
      if (!existing) throw Error('That seat is no longer available')
      seat = existing
      if (seat.peer) {
        connections.delete(seat.peer.id)
        send(seat.peer, { left: true })
      }
    } else {
      const id = room.game.add(String(msg.name || '').trim(), String(msg.face))
      seat = { id, ticket: crypto.randomUUID() }
      room.seats.push(seat)
    }
  }
  clearTimeout(room.idle)
  seat.peer = peer
  connections.set(peer.id, { room, seat })
  const guest = room.game.view.guests.find((g) => g.id === seat.id)
  if (guest) guest.online = true
  send(peer, { ticket: seat.ticket, id: seat.id })
  publish(room)
}

export default defineWebSocketHandler({
  message(peer, message) {
    try {
      const raw = message.text()
      if (raw.length > 171000) return
      const msg: Command = JSON.parse(raw)
      const connection = connections.get(peer.id)
      if (!connection) {
        if (['create', 'join', 'resume'].includes(msg.type)) attach(peer, msg)
        return
      }
      const { room, seat } = connection
      const game = room.game
      const s = game.view
      const now = Date.now()
      if (game.tick(now) || msg.serial !== s.serial || s.celebrating) return publish(room)
      if (msg.type === 'react') {
        if (seat.id !== 'tv' && reactions.includes(msg.value || '') && now - (seat.lastReaction || 0) > 650) {
          seat.lastReaction = now
          const screen = room.seats.find((p) => p.id === 'tv')?.peer
          if (screen) send(screen, { reaction: msg.value })
        }
        return
      }
      if (seat.id === 'tv') {
        switch (msg.type) {
          case 'start':
            game.start(now)
            break
          case 'back':
            game.lobby(now)
            break
          case 'pause':
            game.pause(now)
            break
          case 'next':
            game.advance(now)
            break
          case 'remove': {
            const target = room.seats.find((p) => p.id === msg.value && p.id !== 'tv')
            if (target && s.phase === 'lobby') remove(room, target)
            break
          }
          default:
            return
        }
      } else if (msg.type === 'leave' && s.phase === 'lobby') remove(room, seat)
      else if (msg.type === 'submit' && typeof msg.value === 'string')
        game.submit(seat.id, msg.value.trim(), now)
      else return
      publish(room)
    } catch (error) {
      send(peer, { error: error instanceof Error ? error.message : 'Try again' })
    }
  },
  close(peer) {
    const link = connections.get(peer.id)
    if (!link) return
    connections.delete(peer.id)
    const { room, seat } = link
    seat.peer = undefined
    const guest = room.game.view.guests.find((g) => g.id === seat.id)
    if (guest) guest.online = false
    publish(room)
    if (!room.seats.some((s) => s.peer)) {
      room.idle = setTimeout(() => {
        clearTimeout(room.timer)
        rooms.delete(room.game.view.code)
      }, 15 * 60000)
    }
  },
})
