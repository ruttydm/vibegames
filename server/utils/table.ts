import type { Peer } from 'crossws'
import { gameBySlug } from '../../app/catalog'
import { PUBLIC } from '../../app/utils/matches'
import { accounts, type Account } from './accounts'
import type { Match, Offer } from './matches'
import { guestName, publicName } from './names'
import { matches } from './publicGames'
import { roomCode } from './roomCode'
import { defineRooms } from './rooms'

/** A game the server runs itself, because the players have secrets. */
export interface TableGame {
  view: { code: string; phase: string; serial: number; end: number; paused: number | null }
  /** Move on when the clock has run out; true when something changed. */
  tick: (now: number) => boolean
  /** When something happens before `end`. Such a game also takes a message that arrives in the same moment. */
  wake?: () => number
  /** For a game where somebody moves all the time: true when nothing else changed since the last time, and then only `motion` goes out. */
  small?: () => boolean
  /** The little that moves, for this player; nothing when it is none of their business */
  motion?: (id: number) => unknown
  /** What only this player may see */
  mine: (id: number) => unknown
  /** A new player's number, or why there is no place */
  add: (name: string) => number | 'full' | 'sailing' | 'late'
  remove: (id: number) => void
  /** Is this player still in the game? A lobby may let people go who lost their connection. */
  has: (id: number) => boolean
  /** This player left for good. */
  leave: (id: number) => void
  online: (id: number, on: boolean, now: number) => void
  pause: (now: number, on: boolean) => void
  /** Carry out a message; true when everyone should hear about it. */
  command: (id: number, leads: boolean, data: Record<string, unknown>, now: number) => boolean
}
/** What a game needs for public matches, next to its line in publicGames.ts. Nobody leads there, so the game must move on by its own clock. */
export interface PublicTable<G> {
  /** Give the empty places to computer players, and begin. */
  begin: (game: G, offer: Offer, now: number) => void
  /** The result is on the table. Without this, that's the phase `final`. */
  over?: (game: G) => boolean
  /** A newcomer can sit down while the game is on. */
  spot: (game: G) => boolean
  /** Sit down in a computer's place, when `add` doesn't do that itself */
  take?: (game: G, name: string) => number | 'full'
  /** Still in the game, not beaten */
  playing?: (game: G, id: number) => boolean
}
interface Seat { id: number; ticket: string; peer?: Peer; /** Their account, for a name that is theirs and their level */ who?: Account }
interface Room<G> { game: G; tv?: Seat; seats: Seat[]; timer?: ReturnType<typeof setTimeout>; idle?: ReturnType<typeof setTimeout>; held?: boolean; open?: Match }

const IDLE = 15 * 60000
export const TV = -1
const tell = (peer: Peer, message: object) => void peer.send(JSON.stringify(message))
export const random = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32

/** Rooms with a TV that watches, a seat per player, and a ticket to get your seat back. */
export function defineTable<G extends TableGame>(slug: string, make: (code: string, hello: { tv: boolean; solo: boolean }) => G, opened?: (game: G, solo: boolean) => void, stage?: PublicTable<G>) {
  const prefix = gameBySlug(slug)!.room!.prefix!
  const rooms = new Map<string, Room<G>>()
  const joined = new Map<Peer, { room: Room<G>; seat: Seat }>()
  const everyone = (room: Room<G>) => room.tv ? [room.tv, ...room.seats] : room.seats
  const watched = (room: Room<G>) => everyone(room).some(({ peer }) => peer)
  /** The TV leads, and so does the first player at the table. In public nobody does. */
  const leader = (room: Room<G>) => room.open ? TV : (room.seats.find(seat => seat.peer) ?? room.seats[0])?.id ?? TV

  function publish(room: Room<G>) {
    clearTimeout(room.timer)
    // An empty room has no clock, or it would tick on forever.
    if (!watched(room)) return
    const { game } = room, now = Date.now()
    game.tick(now)
    const lead = leader(room), { end, paused } = game.view
    if (end && paused === null) room.timer = setTimeout(publish, Math.max(20, (game.wake?.() ?? end) - now + 5), room)
    if (game.small?.()) {
      for (const { id, peer } of everyone(room)) {
        const pulse = peer && game.motion?.(id)
        if (pulse) tell(peer, { pulse, now })
      }
      return
    }
    const open = room.open && { name: room.open.offer.name, about: room.open.offer.about, size: room.open.offer.size, starts: Math.max(0, room.open.at - matches.clock.now()) }
    const worn = Object.fromEntries(room.seats.flatMap(({ id, who }) => who ? [[id, accounts.worn(who)]] : []))
    for (const { id, peer, ticket } of everyone(room)) {
      if (peer) tell(peer, { view: game.view, mine: game.mine(id), you: id, lead, ticket, now, open, worn, people: room.seats.filter(({ peer }) => peer).length })
    }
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
    // A public match doesn't keep a place for somebody who left before it began.
    if (room.open && !room.open.begun) return stand(room, seat)
    room.game.online(seat.id, false, Date.now())
    if (watched(room)) publish(room)
    else hold(room)
  }

  /** Give a place up for good. */
  function stand(room: Room<G>, seat: Seat) {
    room.seats = room.seats.filter(other => other !== seat)
    room.game.leave(seat.id)
    if (room.open) matches.left(room.open)
    publish(room)
    // Only a screen that lost its connection can still come back.
    if (!everyone(room).length) rooms.delete(room.game.view.code)
    else if (!watched(room)) hold(room)
  }

  /** The room behind a public match; the first one in opens it. */
  function publicRoom(match: Match) {
    if (match.room) return rooms.get(match.room.code)!
    const code = roomCode(prefix, rooms), room: Room<G> = { game: make(code, { tv: false, solo: false }), seats: [], open: match }, { game } = room
    rooms.set(code, room)
    match.room = {
      code,
      people: () => room.seats.filter(({ id, peer }) => peer && (!match.begun || !stage!.playing || stage!.playing(game, id))).length,
      begin() {
        stage!.begin(game, match.offer, Date.now())
        publish(room)
      },
      over: () => (stage!.over ? stage!.over(game) : game.view.phase === 'final') || !rooms.has(code),
      spot: () => stage!.spot(game)
    }
    return room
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
    room.game.online(seat.id, true, Date.now())
    if (empty && room.held) room.game.pause(Date.now(), false)
    room.held = false
    publish(room)
  }

  function enter(peer: Peer, data: Record<string, unknown>) {
    if (data.create === true) {
      const code = roomCode(prefix, rooms), tv = data.tv === true, solo = data.solo === true
      const room: Room<G> = { game: make(code, { tv, solo }), seats: [] }
      rooms.set(code, room)
      const who = tv ? undefined : accounts.at(peer)
      const seat = { id: tv ? TV : room.game.add(who?.name ?? guestName(data.name)) as number, ticket: crypto.randomUUID(), who }
      if (tv) room.tv = seat
      else room.seats.push(seat)
      opened?.(room.game, solo)
      return sit(peer, room, seat)
    }
    let room = rooms.get(String(data.join))
    if (room && typeof data.back === 'string') {
      const seat = everyone(room).find(({ ticket }) => ticket === data.back)
      if (seat && (seat.id === TV || room.game.has(seat.id))) return sit(peer, room, seat)
      // Their place is gone, and somebody else may have the number by now: come in as a new player.
      room.seats = room.seats.filter(other => other !== seat)
    }
    if (stage && (data.join === PUBLIC || room?.open)) {
      // A link to a match that is over leads to the next one.
      const match = room?.open && matches.takes(room.open) ? room.open : matches.seek(slug, data.fresh === true)
      if (!match) return tell(peer, { moved: matches.board().matches[0]!.game })
      room = publicRoom(match)
    }
    if (!room) return tell(peer, { error: 'missing' })
    const { game, open } = room, who = accounts.at(peer), name = who?.name ?? (open ? publicName : guestName)(data.name)
    const id = open?.begun && stage!.take ? stage!.take(game, name) : game.add(name)
    if (typeof id === 'string') return tell(peer, { error: id })
    const seat = { id, ticket: crypto.randomUUID(), who }
    room.seats = [...room.seats.filter(other => other.id !== id), seat]
    sit(peer, room, seat)
    if (open) {
      matches.arrived(open)
      publish(room)
    }
  }

  return defineRooms({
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
        return stand(room, seat)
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
