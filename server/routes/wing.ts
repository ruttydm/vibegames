import type { Peer } from 'crossws'
import { wingit } from '../../app/catalog/games/wingit'
import { isBird } from '../../app/games/wingit/birds'
import { readNest, SEATS, Town } from '../../app/games/wingit/engine'
import { hatch } from '../../app/games/wingit/flight'
import { Locals, wingOf } from '../../app/games/wingit/flock'
import type { FromTown, News, ToTown } from '../../app/games/wingit/room'
import { PUBLIC } from '../../app/utils/matches'
import { accounts } from '../utils/accounts'
import type { Match } from '../utils/matches'
import { guestName, publicName } from '../utils/names'
import { matches } from '../utils/publicGames'
import { defineRooms } from '../utils/rooms'

// Each bird flies on its own screen and says where it is. The town itself is here: who carries what, who got hit, what lies where.
interface Person { id: number; peer?: Peer; /** To come back after a lost connection */ key: string; gone: number }
interface Room { code: string; town: Town; locals: Locals; began: number; /** Everybody who looks: birds, TVs and who still has to choose a bird */ eyes: Set<Peer>; people: Map<number, Person>; next: number; news: News[]; open?: Match; beat: number; asked: number }

const rooms = new Map<string, Room>()
const joined = new Map<Peer, { room: Room; id: number; said: number; count: number }>()
/** The computer birds are there when it is quiet, and make place when it isn't. */
const COMPANY = 6
/** Somebody who lost their connection gets their own place back for this long. */
const WAITS = 90000
const BEAT = 50
/** A town begins in the morning. */
const MORNING = 96

const clock = (room: Room) => (Date.now() - room.began) / 1000 + MORNING
const tell = (peer: Peer, message: FromTown | { moved: string }) => void peer.send(JSON.stringify(message))
const birds = (room: Room) => [...room.people.values()].filter(({ peer }) => peer).length

let timer: ReturnType<typeof setInterval> | undefined
function beat() {
  for (const room of rooms.values()) {
    // Nobody looks: the town stands still, and after a while it is gone.
    if (!room.eyes.size) {
      if (Date.now() - room.asked > WAITS) rooms.delete(room.code)
      continue
    }
    room.asked = Date.now()
    room.beat++
    const t = clock(room)
    room.locals.live(BEAT / 1000, t)
    if (room.beat % 5 === 0) {
      room.town.tick(t, BEAT * 5 / 1000)
      for (const { id, peer, gone } of room.people.values()) if (!peer && Date.now() - gone > WAITS) {
        room.people.delete(id)
        room.town.leave(id, t)
        fill(room)
      }
    }
    flush(room, t)
    if (room.beat % 2) continue
    const wings = room.town.state.seats.filter(seat => !seat.away).map(({ id, wing }) => [id, ...wing]), text = JSON.stringify({ t: Math.round(t * 1000) / 1000, wings })
    for (const peer of room.eyes) peer.send(text)
  }
  if (!rooms.size) {
    clearInterval(timer)
    timer = undefined
  }
}
function flush(room: Room, t: number) {
  if (!room.news.length) return
  const text = JSON.stringify({ news: room.news.splice(0), t })
  for (const peer of room.eyes) peer.send(text)
}
const fill = (room: Room) => room.locals.fill(Math.max(2, COMPANY - birds(room)), clock(room))

function make(open?: Match) {
  const code = roomCode(wingit.room!.prefix!, rooms), news: News[] = [], town = new Town(item => void news.push(item))
  const room: Room = { code, town, locals: new Locals(town), began: Date.now(), eyes: new Set(), people: new Map(), next: 1, news, open, beat: 0, asked: Date.now() }
  rooms.set(code, room)
  fill(room)
  timer ??= setInterval(beat, BEAT)
  if (open) open.room = { code, people: () => birds(room), begin: () => {}, over: () => !rooms.has(code) || (!!open.begun && !birds(room)), spot: () => room.people.size < SEATS }
  return room
}

function leave(peer: Peer, good = false) {
  const link = joined.get(peer)
  if (!link) return
  joined.delete(peer)
  const { room, id } = link, person = room.people.get(id), t = clock(room)
  room.eyes.delete(peer)
  if (person?.peer === peer) {
    person.peer = undefined
    person.gone = Date.now()
    if (good) {
      room.people.delete(id)
      room.town.leave(id, t)
    } else room.town.away(id, true, t)
    fill(room)
    if (room.open) matches.left(room.open)
  }
  if (!room.eyes.size && (good || room.open) && !birds(room)) rooms.delete(room.code)
  else flush(room, t)
}

/** Look at a town, before you have a bird in it */
function look(peer: Peer, data: Record<string, unknown>) {
  let room = data.create === true ? make() : rooms.get(String(data.join))
  if (data.join === PUBLIC || room?.open) {
    const match = room?.open && matches.takes(room.open) ? room.open : matches.seek('wingit', data.fresh === true)
    if (!match) return tell(peer, { moved: matches.board().matches[0]!.game })
    room = match.room ? rooms.get(match.room.code) : make(match)
  }
  if (!room) return tell(peer, { error: 'missing' })
  // Whatever happened before this moment is in the town that they get.
  flush(room, clock(room))
  room.eyes.add(peer)
  const link = { room, id: 0, said: Date.now(), count: 0 }
  joined.set(peer, link)
  if (data.fly !== undefined) return fly(peer, link, data)
  tell(peer, { hello: { code: room.code, you: 0, key: '', t: clock(room), town: room.town.state, open: !!room.open } })
}
/** Take a place in it, or your own one again */
function fly(peer: Peer, link: { room: Room; id: number }, data: Record<string, unknown>) {
  const { room } = link, t = clock(room), old = typeof data.key === 'string' && data.key ? [...room.people.values()].find(({ key }) => key === data.key) : undefined, bird = isBird(data.fly) ? data.fly : 'pigeon'
  if (link.id) return
  if (old) {
    if (old.peer && old.peer !== peer) {
      room.eyes.delete(old.peer)
      joined.delete(old.peer)
      tell(old.peer, { error: 'elsewhere' })
    }
    old.peer = peer
    link.id = old.id
    room.town.away(old.id, false, t)
  } else {
    if (room.people.size >= SEATS) return tell(peer, { error: 'full' })
    const id = room.next++, who = accounts.at(peer), name = who?.name ?? (room.open ? publicName : guestName)(data.name)
    room.people.set(id, { id, peer, key: crypto.randomUUID(), gone: 0 })
    link.id = id
    const seat = { ...hatch(-35, 37.72, -32), mode: 'perch' as const }
    room.town.enter({ id, name, bird, wing: wingOf(seat), at: t, nest: readNest(data.nest) }, t)
    if (who) room.town.seat(id)!.worn = accounts.worn(who)
    if (room.open) matches.arrived(room.open)
  }
  fill(room)
  flush(room, t)
  tell(peer, { hello: { code: room.code, you: link.id, key: room.people.get(link.id)!.key, t, town: room.town.state, open: !!room.open } })
}

export default defineRooms({
  close: peer => leave(peer),
  error: peer => leave(peer),
  message(peer, message) {
    const raw = message.text()
    if (raw.length > 1200) return
    let data
    try {
      data = JSON.parse(raw)
    } catch {
      return
    }
    if (!data || typeof data !== 'object') return
    const link = joined.get(peer)
    if (!link) return look(peer, data)
    // Nobody has more to say than this
    const now = Date.now()
    if (now - link.said > 1000) Object.assign(link, { said: now, count: 0 })
    if (++link.count > 45) return
    if (data.fly !== undefined) return fly(peer, link, data)
    if (data.bye === true) return leave(peer, true)
    if (link.id) link.room.town.hear(link.id, data as ToTown, clock(link.room))
  }
})
