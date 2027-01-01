import type { Peer } from 'crossws'

/** A game the server runs itself, because the players have secrets. */
export interface TableGame {
  view: { code: string; phase: string; serial: number; end: number; paused: number | null }
  /** Move on when the clock has run out; true when something changed. */
  tick: (now: number) => boolean
  /** When something happens before `end`. Such a game also takes a message that arrives in the same moment. */
  wake?: () => number
  /** What only this player may see */
  mine: (id: number) => unknown
  /** A new player's number, or why there is no place */
  add: (name: string) => number | 'full' | 'sailing' | 'late'
  remove: (id: number) => void
  /** Is this player still in the game? A lobby may let people go who lost their connection. */
  has: (id: number) => boolean
  /** This player left for good. */
  leave: (id: number) => void
  online: (id: number, on: boolean) => void
  pause: (now: number, on: boolean) => void
  /** Carry out a message; true when everyone should hear about it. */
  command: (id: number, leads: boolean, data: Record<string, unknown>, now: number) => boolean
}
interface Seat { id: number; ticket: string; peer?: Peer }
interface Room<G> { game: G; tv?: Seat; seats: Seat[]; timer?: ReturnType<typeof setTimeout>; idle?: ReturnType<typeof setTimeout>; held?: boolean }

const IDLE = 15 * 60000
export const TV = -1
const tell = (peer: Peer, message: object) => void peer.send(JSON.stringify(message))
export const random = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32

/** Rooms with a TV that watches, a seat per player, and a ticket to get your seat back. */
export function defineTable<G extends TableGame>(prefix: string, make: (code: string, hello: { tv: boolean; solo: boolean }) => G, opened?: (game: G, solo: boolean) => void) {
  const rooms = new Map<string, Room<G>>()
  const joined = new Map<Peer, { room: Room<G>; seat: Seat }>()
  const everyone = (room: Room<G>) => room.tv ? [room.tv, ...room.seats] : room.seats
  const watched = (room: Room<G>) => everyone(room).some(({ peer }) => peer)
  /** The TV leads, and so does the first player at the table. */
  const leader = (room: Room<G>) => (room.seats.find(seat => seat.peer) ?? room.seats[0])?.id ?? TV

  function publish(room: Room<G>) {
    clearTimeout(room.timer)
    // An empty room has no clock, or it would tick on forever.
    if (!watched(room)) return
    const { game } = room, now = Date.now()
    game.tick(now)
    const lead = leader(room)
    for (const { id, peer, ticket } of everyone(room)) {
      if (peer) tell(peer, { view: game.view, mine: game.mine(id), you: id, lead, ticket, now })
    }
    const { end, paused } = game.view
    if (end && paused === null) room.timer = setTimeout(publish, Math.max(20, (game.wake?.() ?? end) - now + 5), room)
  }

  /** Nobody is looking: hold the game, and clear the table later. */
  function hold(room: Room<G>) {
    // A pause somebody chose stays when they come back.
    room.held = room.game.view.paused === null
    room.game.pause(Date.now(), true)
    clearTimeout(room.timer)
    clearTimeout(room.idle)
    room.idle = setTimeout(() => rooms.delete(room.game.view.code), IDLE)
  }

  function drop(peer: Peer) {
    const link = joined.get(peer)
    if (!link) return
    joined.delete(peer)
    const { room, seat } = link
    seat.peer = undefined
    room.game.online(seat.id, false)
    if (watched(room)) publish(room)
    else hold(room)
  }

  function sit(peer: Peer, room: Room<G>, seat: Seat) {
    if (seat.peer && seat.peer !== peer) {
      joined.delete(seat.peer)
      tell(seat.peer, { error: 'elsewhere' })
    }
    const empty = !watched(room)
    clearTimeout(room.idle)
    seat.peer = peer
    joined.set(peer, { room, seat })
    room.game.online(seat.id, true)
    if (empty && room.held) room.game.pause(Date.now(), false)
    room.held = false
    publish(room)
  }

  function enter(peer: Peer, data: Record<string, unknown>) {
    if (data.create === true) {
      const code = roomCode(prefix, rooms), tv = data.tv === true, solo = data.solo === true
      const room: Room<G> = { game: make(code, { tv, solo }), seats: [] }
      rooms.set(code, room)
      const seat = { id: tv ? TV : room.game.add(guestName(data.name)) as number, ticket: crypto.randomUUID() }
      if (tv) room.tv = seat
      else room.seats.push(seat)
      opened?.(room.game, solo)
      return sit(peer, room, seat)
    }
    const room = rooms.get(String(data.join))
    if (!room) return tell(peer, { error: 'missing' })
    if (typeof data.back === 'string') {
      const seat = everyone(room).find(({ ticket }) => ticket === data.back)
      if (seat && (seat.id === TV || room.game.has(seat.id))) return sit(peer, room, seat)
      // Their place is gone, and somebody else may have the number by now: come in as a new player.
      room.seats = room.seats.filter(other => other !== seat)
    }
    const id = room.game.add(guestName(data.name))
    if (typeof id === 'string') return tell(peer, { error: id })
    const seat = { id, ticket: crypto.randomUUID() }
    room.seats = [...room.seats.filter(other => other.id !== id), seat]
    sit(peer, room, seat)
  }

  return defineWebSocketHandler({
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
      const { room, seat } = link, { game } = room, { view } = game, now = Date.now()
      if (game.tick(now)) {
        publish(room)
        if (!game.wake) return
      }
      // A tap that belongs to a moment that has passed
      if (data.serial !== view.serial) return
      if (data.leave === true && seat.id !== TV) {
        joined.delete(peer)
        room.seats = room.seats.filter(other => other !== seat)
        game.leave(seat.id)
        publish(room)
        // Only a screen that lost its connection can still come back.
        if (!everyone(room).length) rooms.delete(view.code)
        else if (!watched(room)) hold(room)
        return
      }
      const leads = seat.id === TV || seat.id === leader(room)
      if (Number.isInteger(data.remove)) {
        if (!leads || view.phase !== 'lobby' || data.remove === seat.id) return
        const other = room.seats.find(({ id }) => id === data.remove)
        room.seats = room.seats.filter(seat => seat !== other)
        if (other?.peer) {
          joined.delete(other.peer)
          tell(other.peer, { error: 'removed' })
        }
        game.remove(data.remove)
        return publish(room)
      }
      if (game.command(seat.id, leads, data, now)) publish(room)
    }
  })
}
