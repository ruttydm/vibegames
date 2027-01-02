import { mkdir, readdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { renderAsync } from '@resvg/resvg-js'
import type { Peer } from 'crossws'
import { Desk, type Said } from '../../app/games/promptwars/commands'
import { bearing, War, type Mark, type Unit } from '../../app/games/promptwars/engine'
import { manual, TOPICS } from '../../app/games/promptwars/manual'
import { command } from '../../app/games/promptwars/marshal'
import { CAMP, MELEE, MODES, MOVES, RUNS, SQUARE_FLAG, type Entry, type Frame, type FromServer, type Mode, type RoomView, SECRET, type Row, type Told, type TownRow, type WorkRow } from '../../app/games/promptwars/room'
import { KINDS, limit, RATE, SIDES, SIZES, type Size } from '../../app/games/promptwars/rules'
import { clockOf, dangers, report, roll, staffMap, type Section } from '../../app/games/promptwars/staff'
import { squareOf } from '../../app/games/promptwars/land'
import { accounts } from './accounts'
import { guestName } from './names'
import { roomCode } from './roomCode'
import { settle, stir } from './rooms'

/**
 * Prompt Wars runs on the server, because nobody may see more than his own troops do. A war has a browser for each
 * player, TVs, and agents that come in over HTTP or MCP with the token of one seat.
 */
interface Waiter { done: (text: string) => void; at: number; until: number; test: (now: number) => string | undefined }
interface Helper { token: string; corps: string[]; model: string }
interface Seat {
  team: number
  name: string
  computer: boolean
  /** Lets this browser have its seat back */
  ticket: string
  /** Lets an agent command this army. Good for one seat in one war. */
  token: string
  helpers: Helper[]
  ready: boolean
  /** When the agent was last heard, in milliseconds */
  heard: number
  /** Number of the last news the agent (or a helper) has read */
  read: Record<string, number>
  notes: string
  /** Which model the agent says it is. Everybody may see that. */
  model: string
  log: Entry[]
}
interface Screen { peer: Peer; team: number; sent: Map<number, string>; towns: string; works: string; marks: string; ways: string; news: number; named: Set<number>; /** How many orders this TV has read out */ told: number }
interface Room {
  code: string
  mode: Mode
  level: number
  phase: 'lobby' | 'war' | 'over'
  paused: boolean
  war: War
  seats: Seat[]
  screens: Map<Peer, Screen>
  waiters: Set<Waiter>
  /** Ticks in a row that failed */
  faults?: number
  timer?: ReturnType<typeof setInterval>
  /** Everybody's orders, for the TV and for the film afterwards */
  orders: Told[]
  /** The whole war, one picture every ten seconds */
  film: string[]
  every: number
  /** When somebody last did something */
  used: number
  saved: number
  slow: number
}

export const LIMITS = { wars: 24, running: 10, made: 8, body: 64_000, waits: 4, wait: 45, screens: 12 }
const rooms = new Map<string, Room>()
/** Which room a token belongs to */
const keys = new Map<string, { room: Room; seat: Seat; corps?: string[] }>()
const IDLE = 4 * 60000, KEEP = 30 * 24 * 3600000, MOST = 80, FORMAT = 2
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
const secret = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), v => LETTERS[v % LETTERS.length]).join('')
const tell = (peer: Peer, message: FromServer) => void peer.send(JSON.stringify(message))

// ——— Rooms ———

const makers = new Map<string, number[]>()
/** So that nobody fills the server with wars */
function mayMake(who: string) {
  const now = Date.now(), list = (makers.get(who) ?? []).filter(at => now - at < 600000)
  if (makers.size > 2000) makers.clear()
  makers.set(who, [...list, now])
  return list.length < LIMITS.made
}
function seatOf(team: number, computer: boolean, code: string, name = ''): Seat {
  return { team, name, computer, ticket: secret(24), token: `pw-${code.slice(4)}-${secret(26)}`, helpers: [], ready: false, heard: 0, read: {}, notes: '', model: '', log: [] }
}
function makeRoom(mode: Mode, size: Size, level: number): Room {
  const code = roomCode('WAR', { has: c => rooms.has(c) || stored.has(c) }), { teams } = MODES[mode]
  const room: Room = {
    code, mode, level, phase: 'lobby', paused: false, war: new War(crypto.getRandomValues(new Uint32Array(1))[0]!, teams.map(t => ({ ...t })), size), seats: teams.map(({ computer }, team) => seatOf(team, computer, code)),
    screens: new Map(), waiters: new Set(), orders: [], film: [], every: 10, used: Date.now(), saved: 0, slow: 0
  }
  room.war.skill = [0.8, 1, 1.12][level]!
  admit(room)
  return room
}
function admit(room: Room) {
  rooms.set(room.code, room)
  for (const seat of room.seats) {
    if (seat.computer) continue
    keys.set(seat.token, { room, seat })
    for (const { token, corps } of seat.helpers) keys.set(token, { room, seat, corps })
  }
}
function forget(room: Room) {
  clearInterval(room.timer)
  room.timer = undefined
  rooms.delete(room.code)
  for (const [token, key] of keys) if (key.room === room) keys.delete(token)
  for (const w of [...room.waiters]) w.done('The war was put away. Call again to go on.')
}
const busy = (room: Room) => room.screens.size > 0 || Date.now() - room.used < IDLE

/** Start or stop the clock of a war. It only runs while somebody is there. */
function drive(room: Room) {
  const go = room.phase === 'war' && !room.paused && busy(room)
  if (go && !room.timer) room.timer = setInterval(beat, 1000 / RATE, room)
  else if (!go && room.timer) {
    clearInterval(room.timer)
    room.timer = undefined
    void store(room)
  }
}
/** One war that goes wrong must not take the others, or the whole site, along. */
function beat(room: Room) {
  try {
    turn(room)
    room.faults = 0
  } catch (e) {
    room.faults = (room.faults ?? 0) + 1
    if (room.faults === 1) console.error(`Prompt Wars: ${room.code} stumbled:`, e)
    if (room.faults < 25) return
    room.paused = true
    remind(room)
    announce(room)
    drive(room)
  }
}
function turn(room: Room) {
  const { war } = room, from = performance.now()
  for (const { team, computer } of room.seats) if (computer) command(war, team, room.level)
  war.step()
  if (war.tick % (RATE * room.every) === 1) shoot(room)
  if (war.tick % 2 === 0) for (const screen of room.screens.values()) show(room, screen)
  if (war.tick % RATE === 0) remind(room)
  room.slow = room.slow * 0.98 + (performance.now() - from) * 0.02
  if (war.won >= 0) {
    room.phase = 'over'
    shoot(room)
    announce(room)
    for (const screen of room.screens.values()) show(room, screen, true)
    remind(room)
    void store(room)
  }
  if (Date.now() - room.saved > 60000) void store(room)
  if (war.tick % (RATE * 10) === 0 || war.won >= 0) drive(room)
}
/** One picture for the film: eight small numbers for each unit */
function shoot(room: Room) {
  const { war } = room, list = war.units.filter(u => !u.gone), data = new Int16Array(3 + war.towns.length + list.length * 8)
  data.set([war.tick >> 15, war.tick & 32767, war.towns.length, ...war.towns.map(t => t.team * 10 + t.level)])
  list.forEach((u, i) => data.set([u.id, u.team * 16 + u.kind, Math.round(u.x), Math.round(u.y), bearing(u.fx, u.fy), Math.round(u.men), u.files, flags(u) + Math.round(u.gap * 10) * 32], 3 + war.towns.length + i * 8))
  room.film.push(Buffer.from(data.buffer).toString('base64'))
  // A very long war keeps half of its pictures.
  if (room.film.length > 1400) {
    room.film = room.film.filter((_, i) => i % 2 === 0)
    room.every *= 2
  }
}
const flags = (u: Unit) => (u.square ? SQUARE_FLAG : 0) | (u.camp ? CAMP : 0) | (u.routing ? RUNS : 0) | (u.melee ? MELEE : 0) | (u.speed > 0.4 ? MOVES : 0)

// ——— Screens ———

function viewOf(room: Room, team: number): RoomView {
  const now = Date.now()
  return {
    code: room.code, mode: room.mode, size: room.war.size, level: room.level, phase: room.phase, paused: room.paused, you: team, lead: room.seats.find(s => !s.computer && watched(room, s))?.team ?? -1, seed: room.war.seed, won: room.war.won, tv: team < 0, screens: [...room.screens.values()].filter(s => s.team < 0).length,
    seats: room.seats.map(s => ({ team: s.team, side: room.war.teams[s.team]!.side, army: room.war.teams[s.team]!.name, name: s.name, computer: s.computer, here: watched(room, s), agent: s.heard ? now - s.heard < 120000 ? 'here' : 'quiet' : 'none', model: s.model, helpers: s.helpers.flatMap(h => h.model || []), ready: s.ready, worn: wornAt(room, s) }))
  }
}
/** What the player of an army wears beside their name. It is never stored with the war. */
const wornAt = (room: Room, seat: Seat) => {
  const peer = [...room.screens].find(([, s]) => s.team === seat.team)?.[0], who = peer && accounts.at(peer)
  return who && accounts.worn(who)
}
const watched = (room: Room, seat: Seat) => [...room.screens.values()].some(s => s.team === seat.team)
function announce(room: Room) {
  for (const { peer, team } of room.screens.values()) tell(peer, { room: viewOf(room, team) })
}
/** A line in the log on the player's own screen */
function note(room: Room, seat: Seat, who: Entry['who'], text: string) {
  const entry: Entry = { tick: room.war.tick, who, text }
  seat.log.push(entry)
  if (seat.log.length > 120) seat.log.splice(0, 40)
  for (const { peer, team } of room.screens.values()) if (team === seat.team) tell(peer, { entry })
}

/** What one screen may see: its own side, or on the TV only what every player knows */
function show(room: Room, screen: Screen, full = false) {
  const { war } = room, { team, sent } = screen, over = war.won >= 0, side = team < 0 ? -1 : war.teams[team]!.side
  const sides = [...new Set(room.seats.filter(s => !s.computer).map(s => war.teams[s.team]!.side))]
  const may = (u: Unit) => over || (side >= 0 ? !!(u.seen & 1 << side) : sides.every(s => u.seen & 1 << s))
  const own = (u: { team: number }) => over || (side >= 0 && war.side(u) === side)
  if (full) {
    sent.clear()
    screen.named.clear()
    screen.towns = screen.works = screen.marks = screen.ways = ''
  }
  const frame: Frame = { t: war.tick, u: [], x: [], f: [], n: [] }, here = new Set<number>()
  for (const u of war.units) {
    if (u.gone || !may(u)) continue
    here.add(u.id)
    const mine = own(u), t = mine ? u.task : null
    const row: Row = [u.id, u.team, u.kind, Math.round(u.x), Math.round(u.y), bearing(u.fx, u.fy), mine ? Math.round(u.men) : Math.round(u.men / 20) * 20, u.files, flags(u), Math.round(u.gap * 10) / 10, mine ? war.resolve(u) : -1, mine ? Math.round(u.tired / 5) * 5 : -1, mine ? Math.round(u.powder / 5) * 5 : -1, t?.do ?? '', t ? Math.round(t.x) : 0, t ? Math.round(t.y) : 0], line = row.join()
    if (sent.get(u.id) === line) continue
    sent.set(u.id, line)
    frame.u.push(row)
    if (mine && !screen.named.has(u.id)) {
      screen.named.add(u.id);
      (frame.names ??= {})[u.id] = [u.name, u.corps]
    }
  }
  for (const id of sent.keys()) {
    if (here.has(id)) continue
    sent.delete(id)
    frame.x.push(id)
  }
  for (const f of war.flashes) if (here.has(f.id)) frame.f.push([f.type, Math.round(f.x), Math.round(f.y), Math.round(f.tx), Math.round(f.ty), Math.round(f.wide), bearing(f.fx, f.fy), f.team])
  const bits = side >= 0 ? 1 << side : sides.reduce((s, i) => s | 1 << i, 0)
  for (const n of war.news) if (n.n > screen.news && (side >= 0 ? n.sides & bits : (n.sides & bits) === bits)) frame.n.push({ n: n.n, tick: n.tick, type: n.type, text: n.text, x: n.x, y: n.y, team: n.team, drama: n.drama, loud: n.loud })
  screen.news = war.news.at(-1)?.n ?? screen.news
  const towns = war.towns.map((t): TownRow => {
    const seen = side < 0 || war.sees(side, t.x, t.y)
    return { team: t.team, level: t.level, taking: t.taking > 0 && seen ? Math.round(t.taking) : 0, need: war.captureTime(t), taker: t.taking > 0 && seen ? t.taker : -1, contested: seen && !!t.contested, walls: t.walls > 0 ? Math.ceil(t.walls / 200) * 200 : 0, alarm: own(t) && t.alarm > 0, jobs: own(t) ? t.jobs.length : 0 }
  })
  if (JSON.stringify(towns) !== screen.towns) {
    screen.towns = JSON.stringify(towns)
    frame.towns = towns
  }
  if (war.tick % 10 === 0 || full) {
    const works = war.works.filter(w => own(w) || (side >= 0 ? war.sees(side, w.x, w.y) : sides.every(s => war.side(w) === s || war.sees(s, w.x, w.y)))).map((w): WorkRow => ({ id: w.id, team: w.team, kind: w.kind, x: Math.round(w.x), y: Math.round(w.y), dir: bearing(w.fx, w.fy), built: Math.round(w.built * 20) / 20 }))
    if (JSON.stringify(works) !== screen.works) {
      screen.works = JSON.stringify(works)
      frame.works = works
    }
  }
  if (team >= 0) {
    const t = war.teams[team]!
    frame.hq = war.teams.flatMap((o, i) => o.side === side && !o.out ? [{ x: Math.round(o.hq.x), y: Math.round(o.hq.y), team: i }] : [])
    frame.riders = war.riders.filter(r => r.team === team).map(r => [Math.round(r.x), Math.round(r.y), r.back ? 1 : 0])
    if (war.tick % 10 === 0 || full) {
      const mine = war.towns.filter(o => o.team === team)
      frame.desk = { out: t.out, gold: Math.floor(t.store.gold), men: Math.floor(t.store.men), horses: Math.floor(t.store.horses), powder: Math.floor(t.store.powder), riders: t.riders, units: war.of(team).length, most: limit(war.levels(team), war.teams.length, war.size), lost: Math.round(t.lost), killed: Math.round(t.killed), people: Math.round(mine.reduce((s, o) => s + o.people, 0)), dangers: dangers(war, team).slice(0, 4) }
    }
    if (war.tick % 10 === 0 || full) {
      const ways: NonNullable<Frame['ways']> = {}
      for (const u of war.of(team)) if (u.task?.stops?.length) ways[u.id] = u.task.stops.map(s => [Math.round(s.x), Math.round(s.y)])
      if (JSON.stringify(ways) !== screen.ways) {
        screen.ways = JSON.stringify(ways)
        frame.ways = ways
      }
    }
    const marks = JSON.stringify(t.marks)
    if (marks !== screen.marks) {
      screen.marks = marks
      frame.marks = t.marks
    }
  }
  else if (war.tick % RATE === 0 || full) {
    // Friends on one sofa hear their orders at once. With an enemy in the room they have to be old, and plans stay secret.
    const wait = sides.length > 1 ? SECRET * RATE : 0
    while (screen.told < room.orders.length && room.orders[screen.told]!.tick <= war.tick - wait) {
      const order = room.orders[screen.told++]!
      if (!wait || !order.secret) (frame.told ??= []).push(order)
    }
  }
  tell(screen.peer, full ? { frame, full } : { frame })
}
function seat(room: Room, peer: Peer, team: number) {
  const mine = room.seats[team], screen: Screen = { peer, team, sent: new Map(), towns: '', works: '', marks: '', ways: '', told: Math.max(0, room.orders.length - 6), news: Math.max(0, (room.war.news.at(-1)?.n ?? 0) - 12), named: new Set() }
  room.screens.set(peer, screen)
  places.set(peer, room)
  room.used = Date.now()
  tell(peer, { room: viewOf(room, team), ticket: mine?.ticket, token: mine?.token, log: mine?.log.slice(-60) })
  show(room, screen, true)
  announce(room)
  drive(room)
}
const places = new Map<Peer, Room>()

/** A browser says hello, or does one of the few things a player can do himself. */
export async function hear(peer: Peer, data: Record<string, unknown>, from: string) {
  const room = places.get(peer)
  if (!room) return enter(peer, data, from)
  const screen = room.screens.get(peer)!, { war } = room, mine = room.seats[screen.team], lead = viewOf(room, screen.team).lead === screen.team || !room.seats.some(s => !s.computer && s.name)
  room.used = Date.now()
  if (data.film === true && room.phase === 'over') return tell(peer, { replay: room.film, every: room.every, log: room.orders })
  if (!mine) {
    if (data.leave === true) leave(peer)
    return
  }
  const t = war.teams[mine.team]!
  if (data.ready !== undefined && room.phase === 'lobby') mine.ready = !!data.ready
  else if (data.start === true && lead && room.phase === 'lobby') {
    // Empty chairs are taken by computer generals.
    for (const s of room.seats) {
      if (s.computer || s.name) continue
      s.computer = war.teams[s.team]!.computer = true
      keys.delete(s.token)
    }
    room.phase = 'war'
    war.tell('start', `The war begins. ${SIDES[0]} against the ${SIDES[1]}.`, war.land.w / 2, war.land.h / 2, 3, -1, 8, true)
    for (const s of room.seats) if (!s.computer) note(room, s, 'staff', 'The war has begun.')
  } else if (typeof data.pause === 'boolean' && room.phase === 'war') {
    room.paused = data.pause
    // The clock stands still, so nobody else tells the agents who wait.
    remind(room)
  }  else if (data.newToken === true) {
    // The old prompt stops working at once, and so do the helpers.
    for (const token of [mine.token, ...mine.helpers.map(h => h.token)]) keys.delete(token)
    Object.assign(mine, { token: seatOf(mine.team, false, room.code).token, helpers: [], heard: 0, model: '' })
    keys.set(mine.token, { room, seat: mine })
    for (const s of room.screens.values()) if (s.team === mine.team) tell(s.peer, { room: viewOf(room, s.team), token: mine.token })
  } else if (data.surrender === true && room.phase === 'war' && !t.out) {
    war.surrender(mine.team)
    if (!room.timer) beatOnce(room)
  } else if (data.mark) {
    const m = data.mark as Partial<Mark>, n = [m.x, m.y, m.x2, m.y2].map(v => Math.round(Number(v ?? 0)))
    if (t.marks.length >= 20 || n.some(v => !Number.isFinite(v) || v < -10 || v > war.land.w + 10) || !['pin', 'line', 'area', 'route'].includes(m.kind as string)) return
    const points = m.kind === 'route' && Array.isArray(m.points) ? m.points.slice(0, 40).map((p): [number, number] => [Math.round(Number(p?.[0])), Math.round(Number(p?.[1]))]) : undefined
    if (m.kind === 'route' && (!points || points.length < 2 || points.some(([x, y]) => !(x >= 0 && x <= war.land.w && y >= 0 && y <= war.land.h)))) return
    const letter = [...'ABCDEFGHIJKLMNOPQRST'].find(l => !t.marks.some(o => o.name.endsWith(' ' + l)))!
    const mark: Mark = { name: `${m.kind} ${letter}`, kind: m.kind as Mark['kind'], x: Math.min(war.land.w - 1, n[0]!), y: Math.min(war.land.h - 1, n[1]!), x2: Math.min(war.land.w - 1, n[2]!), y2: Math.min(war.land.h - 1, n[3]!) }
    if (points) Object.assign(mark, { points, x: points[0]![0], y: points[0]![1], x2: points.at(-1)![0], y2: points.at(-1)![1] })
    t.marks.push(mark)
    room.war.tell('mark', `Your player drew ${mark.name} at ${squareOf(mark.x, mark.y)}${mark.kind === 'line' || mark.kind === 'route' ? ` to ${squareOf(mark.x2, mark.y2)}` : ''}`, mark.x, mark.y, 0, mine.team, 0)
    remind(room)
    return refresh(room, mine.team)
  } else if (typeof data.say === 'string') {
    // The agent reads it in "wait" and in the next report. Only its own player can write to it.
    const words = data.say.replace(/\s+/g, ' ').trim().slice(0, 500)
    if (!words || !allowed(mine.ticket, 4)) return
    war.tell('say', `YOUR PLAYER SAYS: “${words}”`, 0, 0, 0, mine.team, 0)
    note(room, mine, 'you', words)
    return remind(room)
  } else if (typeof data.erase === 'string') {
    t.marks = data.erase === 'all' ? [] : t.marks.filter(m => m.name !== data.erase)
    return refresh(room, mine.team)
  } else if (data.leave === true) return leave(peer)
  else return
  announce(room)
  drive(room)
}
function beatOnce(room: Room) {
  if (room.war.won < 0) return
  room.phase = 'over'
  shoot(room)
  for (const screen of room.screens.values()) show(room, screen, true)
  void store(room)
}
function refresh(room: Room, team: number) {
  for (const s of room.screens.values()) if (s.team === team) show(room, s)
}
async function makeWay() {
  for (const old of [...rooms.values()].filter(r => !busy(r)).sort((a, b) => a.used - b.used).slice(0, Math.max(0, rooms.size - LIMITS.wars + 1))) await putAway(old)
}
/** Out of the memory, but never a war that is going on and couldn't be saved. */
async function putAway(room: Room) {
  const safe = await store(room)
  if (!busy(room) && (safe || !DIR || room.phase !== 'war' || Date.now() - room.used > 24 * 3600000)) forget(room)
}
async function enter(peer: Peer, data: Record<string, unknown>, from: string) {
  if (typeof data.create === 'string') {
    if (!Object.hasOwn(MODES, data.create)) return tell(peer, { error: 'mode' })
    if (!mayMake(from) || rooms.size >= LIMITS.wars + 20) return tell(peer, { error: 'busy' })
    // Make room: wars that nobody looks at go to the disk, or away.
    await makeWay()
    if (rooms.size >= LIMITS.wars || [...rooms.values()].filter(r => r.timer).length >= LIMITS.running) return tell(peer, { error: 'busy' })
    const level = [0, 1, 2].includes(data.level as number) ? data.level as number : 1, size: Size = typeof data.size === 'string' && Object.hasOwn(SIZES, data.size) ? data.size as Size : 'small', room = makeRoom(data.create as Mode, size, level)
    if (data.tv === true) return seat(room, peer, -1)
    room.seats[0]!.name = accounts.at(peer)?.name ?? guestName(data.name)
    return seat(room, peer, 0)
  }
  const room = await find(String(data.join ?? ''))
  if (!room) return tell(peer, { error: 'missing' })
  if (room.screens.size >= LIMITS.screens) return tell(peer, { error: 'full' })
  if (data.tv === true) return seat(room, peer, -1)
  const old = typeof data.back === 'string' ? room.seats.find(s => !s.computer && s.ticket === data.back) : undefined
  if (old) return seat(room, peer, old.team)
  const free = room.phase === 'lobby' ? room.seats.filter(s => !s.computer && !s.name) : []
  const pick = free.find(s => s.team === data.team) ?? free[0]
  if (!pick) return tell(peer, { error: 'full' })
  pick.name = accounts.at(peer)?.name ?? guestName(data.name)
  seat(room, peer, pick.team)
}
export function leave(peer: Peer) {
  const room = places.get(peer)
  if (!room) return
  const screen = room.screens.get(peer)!
  places.delete(peer)
  room.screens.delete(peer)
  if (!room.screens.size) for (const { team } of room.seats) settle(`${room.code} ${team}`)
  room.used = Date.now()
  // Who leaves before the war gives the seat back.
  const mine = room.seats[screen.team]
  if (mine && room.phase === 'lobby' && room.seats.filter(s => s.name).length > 1 && !watched(room, mine)) {
    setTimeout(() => {
      if (room.phase !== 'lobby' || watched(room, mine)) return
      Object.assign(mine, { name: '', ready: false })
      announce(room)
    }, 60000)
  }
  announce(room)
}

// ——— Agents ———

export interface Said2 { text: string; image?: Buffer; ok: boolean; status: number }
const fine = (text: string): Said2 => ({ text, ok: true, status: 200 }), no = (text: string, status = 400): Said2 => ({ text, ok: false, status })
const buckets = new Map<string, { left: number; at: number; map: number }>()
function allowed(token: string, cost: number) {
  const now = Date.now(), b = buckets.get(token) ?? { left: 40, at: now, map: 0 }
  b.left = Math.min(40, b.left + (now - b.at) / 1000 * 5)
  b.at = now
  if (buckets.size > 3000) buckets.clear()
  buckets.set(token, b)
  if (b.left < cost) return false
  b.left -= cost
  return true
}
/** Who calls. Cloudflare writes its own header, so nobody can make one up. */
export const caller = (headers: Headers | undefined) => (headers?.get('cf-connecting-ip') ?? headers?.get('x-forwarded-for')?.split(',')[0] ?? '').trim()
const wrongKeys = new Map<string, number>()
setInterval(() => wrongKeys.clear(), 60000).unref?.()

export const COMMANDS = ['join', 'report', 'map', 'orders', 'estimate', 'wait', 'manual', 'notes', 'helper', 'tell'] as const
export type Command = typeof COMMANDS[number]

/** One call of an agent, from the command line or MCP. Every answer is text that an agent can read, mistakes too. */
export async function agentCall(token: string, what: Command, args: Record<string, unknown>, from: string, gone?: AbortSignal): Promise<Said2> {
  if (what === 'manual' && !token) return fine(manual(typeof args.topic === 'string' ? args.topic : undefined))
  if ((wrongKeys.get(from) ?? 0) > 30) return no('Too many wrong tokens. Wait a minute.', 429)
  let key = keys.get(token)
  if (!key && /^pw-[A-Z0-9]{4}-\w{26}$/.test(token)) {
    await find('WAR-' + token.slice(3, 7))
    key = keys.get(token)
  }
  if (!key) {
    wrongKeys.set(from, (wrongKeys.get(from) ?? 0) + 1)
    return no(token ? 'This token opens no war. It may have been replaced: ask your player for a new prompt (the button "New prompt" on the screen of Prompt Wars).' : 'Your token is missing. It is in the prompt that your player copied, and looks like pw-XXXX-….', 401)
  }
  const { room, seat: mine, corps } = key, { war } = room, { team } = mine, desk = new Desk(war, { team, corps }), text = (k: string) => typeof args[k] === 'string' ? (args[k] as string).trim() : typeof args[k] === 'number' ? String(args[k]) : ''
  if (!allowed(token, what === 'map' ? 5 : what === 'wait' ? 0.5 : 1)) return no('Slow down: about five calls a second, and one map a second.', 429)
  const fresh = !mine.heard || Date.now() - mine.heard > 120000
  mine.heard = room.used = Date.now()
  if (room.screens.size) stir(`${room.code} ${team}`, 10 * 60000)
  if (fresh) announce(room)
  drive(room)
  const helper = mine.helpers.find(h => h.token === token), model = helper ? helper.model : mine.model, named = text('model').replace(/[^\w .:()/+-]/g, '').trim().slice(0, 40)
  // No model, no army: everybody at the table may know who they play against.
  if (what === 'join' && named && named !== model) {
    if (helper) helper.model = named
    else mine.model = named
    announce(room)
    note(room, mine, 'staff', helper ? `${named} leads corps ${helper.corps.join(', ')}.` : `Your chief of staff is ${named}.`)
  } else if (!model && what !== 'manual') return no('First say which model you are; every player sees it. Command line: ./pw join TOKEN "Claude Opus 5.6". MCP: join with "model". Give your real, exact model name.')
  const reader = corps ? token : 'chief', since = mine.read[reader] ?? 0
  const read = () => {
    mine.read[reader] = war.news.at(-1)?.n ?? since
  }
  /** What is true right now; ask again after waiting */
  const standing = () => room.phase === 'lobby' ? 'The war has not begun yet: your player still has to press "Start the war". Look around and make your plan; orders you send now are carried out when it starts.' : room.phase === 'over' ? `The war is over. ${war.won === war.teams[team]!.side ? 'You won.' : 'You lost.'}` : room.paused ? 'The war is paused by a player. Orders you send now leave when it goes on.' : ''
  switch (what) {
    case 'join': {
      const t = war.teams[team]!, mates = room.seats.filter(s => s !== mine && war.teams[s.team]!.side === t.side), foes = room.seats.filter(s => war.teams[s.team]!.side !== t.side)
      const out = [`WELCOME. You command ${corps ? `corps ${corps.join(', ')} of ` : ''}the army of ${t.name} (side: ${SIDES[t.side]}), in the ${t.side ? 'east' : 'west'}. Against you: ${foes.map(s => `${war.teams[s.team]!.name} (${s.computer ? 'computer' : 'a player with an agent'})`).join(', ')}.${mates.length ? ` Your ally: ${mates.map(s => war.teams[s.team]!.name).join(', ')}.` : ''}`, standing(), '', report(war, team, 'summary', since, corps), '', corps ? 'You are a helper. Read the manual (page "basics", "orders"), then lead your corps.' : 'Next: read the manual ("basics", then "orders", "standing orders", "fighting"), and ask for the map.', mine.notes ? `\nYOUR NOTES\n${mine.notes}` : '']
      read()
      return fine(out.filter((s, i) => s || i === 2).join('\n'))
    }
    case 'report': {
      const s = text('what').toLowerCase() || 'summary', sections: Section[] = ['summary', 'units', 'enemy', 'towns', 'news', 'all'], what2 = sections.find(x => x === s)
      // "report Cav", "report guns of I" and "report 3/I" show those units.
      const some = !what2 || (what2 === 'units' && text('corps')) ? desk.try(() => desk.who(what2 ? text('corps') : s)) : undefined
      if (typeof some === 'string') return no(what2 ? some : `There is no report "${s}". Choose: ${sections.join(', ')}, or name units: "I", "guns of II", "all horse", "3/I"`)
      if (some) return fine([standing(), roll(war, team, some)].filter(Boolean).join('\n'))
      const names = text('corps').split(/\s*,\s*/).filter(Boolean), wanted = names.length ? names.map(n => n.replace(/^corps /i, '')) : undefined
      if (wanted?.some(c => sections.some(x => x === c.toLowerCase()))) return no(`One report at a time: ask for "${what2}" and "${names.join(', ')}" one after the other, or for "all", which has everything`)
      if (wanted && !war.of(team).some(u => wanted.includes(u.corps))) return no(`You have no corps "${names.join(', ')}". Your corps: ${[...new Set(war.of(team).map(u => u.corps))].join(', ')}`)
      const answer = [standing(), report(war, team, what2!, what2 !== 'news' ? since : args.old || room.phase === 'over' ? 0 : mine.read[reader + ' news'] ?? 0, wanted ? wanted.filter(c => !corps || corps.includes(c)) : corps)].filter(Boolean).join('\n')
      if (what2 !== 'units') read()
      // A summary leaves the older news out, so the news page remembers by itself what it has told.
      if (what2 === 'news') mine.read[reader + ' news'] = mine.read[reader] ?? 0
      return fine(answer)
    }
    case 'map': {
      const at = text('at'), spot = at && !/^(all|whole|everything)$/i.test(at) ? desk.try(() => war.where(desk.spot(at))) : undefined
      if (typeof spot === 'string') return no(spot)
      const metres = Number(text('span').replace(/ ?m$/, '') || (spot ? 1800 : war.land.w))
      if (!Number.isFinite(metres) || metres < 300 || metres > war.land.w) return no(`The width of the map is 300 to ${war.land.w} metres`)
      const bucket = buckets.get(token)!
      if (Date.now() - bucket.map < 900) await new Promise(r => setTimeout(r, 900))
      bucket.map = Date.now()
      const image = await draw(staffMap(war, team, spot ? { x: spot[0], y: spot[1], span: metres } : {}))
      if (!image) return no('The map room is full. Try again in a few seconds, or use "report".', 503)
      return { ...fine(`Map of ${spot ? `${squareOf(...spot)} [${Math.round(spot[0])}, ${Math.round(spot[1])}], ${metres} m wide` : 'the whole country'} at war time ${clockOf(war.tick)}. Blue is ours, red the enemy. Filled bars are infantry (a hollow square is a square), a white diagonal is horse, dots are guns, the small tick shows the front. Dashed arrows are our orders, dashed red boxes enemies seen earlier. Brown strokes point down the slopes. Hatched ground is out of sight. Squares are 250 m.`), image }
    }
    case 'orders': {
      let batch = args.orders
      if (typeof batch === 'string') {
        try {
          batch = JSON.parse(batch)
        } catch (e) {
          return no(`This is not JSON: ${(e as Error).message}. Send a list like [{"to": "I", "do": "move", "at": "Ligny"}]`)
        }
      }
      if (batch && !Array.isArray(batch) && typeof batch === 'object' && Array.isArray((batch as Said).orders)) batch = (batch as Said).orders
      if (room.phase === 'over') return no(standing())
      const dry = args.dry === true || args.dry === 'true' || args.dry === '1', { ok, answers, riders } = desk.orders(batch, dry)
      if (!dry) {
        for (const [i, a] of answers.entries()) {
          if (!a.ok) continue
          const line = a.text.replace(/ \|.*/, '')
          note(room, mine, 'agent', line)
          const item = ((batch as unknown[])[i] ?? {}) as Said
          room.orders.push({ tick: war.tick, team, text: line, secret: !OPENLY.includes(String(item.do)) || !!(item.when || item.then || item.rules) })
        }
        if (room.orders.length > 3000) {
            room.orders.splice(0, 500)
            for (const s of room.screens.values()) s.told = Math.max(0, s.told - 500)
          }
      }
      const good = answers.filter(a => a.ok).length
      return { text: [`${dry ? 'DRY RUN, nothing was sent. ' : ''}${good} of ${answers.length} orders ${dry ? 'are right' : 'given'}${riders ? `, ${riders} rider${riders > 1 ? 's' : ''}` : ''}${dry ? '' : `, ${war.teams[team]!.riders} riders free`}. War time ${clockOf(war.tick)}`, standing(), ...answers.map((a, i) => `${i + 1}. ${a.ok ? 'ok   ' : 'WRONG'} ${a.text}`)].filter(Boolean).join('\n'), ok: ok || good > 0, status: ok || good > 0 ? 200 : 400 }
    }
    case 'estimate': {
      const { ok, text: words } = desk.estimate(text('at') || undefined, text('against') || text('radius') || undefined)
      return ok ? fine(words) : no(words)
    }
    case 'wait': {
      const until = text('until'), cond = until ? desk.try(() => desk.when(until)) : undefined
      if (typeof cond === 'string') return no(cond)
      if ([...room.waiters].length > 40) return no('Too many are waiting already', 429)
      const seconds = Math.min(LIMITS.wait, Math.max(1, Number(text('seconds')) || LIMITS.wait)), born = begun(mine, reader, until, war.tick), quiet = !!cond || args.quiet === true || args.quiet === 'true', start = war.news.at(-1)?.n ?? 0, phase = room.phase, was = room.paused
      const side = war.teams[team]!.side, known = new Set(dangers(war, team, corps).map(kind)), told = (warned.get(mine) ?? warned.set(mine, new Map()).get(mine)!)
      // News that came between the last call and this one counts too.
      const from2 = Math.max(since, start - 60)
      const found = await new Promise<string>((resolve) => {
        const waiter: Waiter = {
          at: Date.now(), until: Date.now() + seconds * 1000,
          done(answer) {
            clearTimeout(late)
            room.waiters.delete(waiter)
            gone?.removeEventListener('abort', stop)
            resolve(answer)
          },
          test(now) {
            if (room.phase !== phase) return room.phase === 'over' ? 'THE WAR IS OVER' : 'THE WAR HAS BEGUN'
            if (room.paused !== was) return room.paused ? 'The war is paused' : 'The war goes on'
            if (cond && war.test(cond, war.of(team).filter(u => !corps || corps.includes(u.corps)), team, born)) return `IT HAPPENED: ${until}`
            const marks = war.news.filter(n => n.n > from2 && (n.type === 'mark' || n.type === 'say') && n.team === team)
            if (marks.length) return marks.map(m => m.text).join('\n')
            if (quiet) {
              // Somebody who waits for one thing is only disturbed by what changes the war.
              if (war.news.some(n => n.n > from2 && n.sides & 1 << side && QUIET.includes(n.type))) return 'SOMETHING BIG HAPPENED'
            } else {
              const big = war.news.filter(n => n.n > from2 && n.sides & 1 << side && (WAKES.includes(n.type) || (n.drama >= 7 && n.loud)) && !(n.type === 'plan' && n.team !== team))
              if (big.length) return 'SOMETHING HAPPENED'
              // The same unit in the same trouble is no news for a while, and neither is one that steps back already.
              const fled = (d: string) => war.of(team).some(u => u.task?.do === 'retreat' && d.startsWith(`${u.name} is `))
              const danger = now - waiter.at < CALM ? [] : dangers(war, team, corps).slice(0, 6).filter(d => !known.has(kind(d)) && now - (told.get(kind(d)) ?? 0) > 60_000 && !/running at|out of powder|No rider/.test(d) && !fled(d))
              if (danger.length) {
                for (const d of danger) told.set(kind(d), now)
                return 'NEW DANGER'
              }
            }
            return now >= waiter.until ? '' : undefined
          }
        }
        // Whatever happens to the clock of the war, nobody waits longer than they asked.
        const late = setTimeout(() => waiter.done(''), seconds * 1000 + 1500), stop = () => waiter.done('')
        gone?.addEventListener('abort', stop)
        const same = [...room.waiters].filter(w => owners.get(w) === token)
        if (same.length >= LIMITS.waits) same[0]!.done('')
        owners.set(waiter, token)
        room.waiters.add(waiter)
        const now = waiter.test(Date.now())
        if (now) waiter.done(now)
        else if (!room.timer) setTimeout(tick, 1000)
        // While the clock stands still nobody else looks at the waiters.
        function tick() {
          if (!room.waiters.has(waiter)) return
          const answer = waiter.test(Date.now())
          if (answer !== undefined) waiter.done(answer)
          else setTimeout(tick, 1000)
        }
      })
      const open = waits.get(mine)?.get(reader)
      if (open) Object.assign(open, found ? { until: '' } : { asked: Date.now() })
      if (!found) return fine(`NOTHING NEW in ${seconds} s. War time ${clockOf(war.tick)}. ${standing()}`.trim())
      const news = war.news.filter(n => n.n > from2 && (n.sides & 1 << side || ((n.type === 'mark' || n.type === 'say') && n.team === team))), all = dangers(war, team, corps), now = Date.now()
      // The same trouble every time is noise: what this agent heard in the last two minutes is only counted.
      const heard = (said.get(mine) ?? said.set(mine, new Map()).get(mine)!), fresh = all.filter(d => now - (heard.get(reader + kind(d)) ?? 0) > 120_000), bad = fresh.slice(0, 6), old = all.length - bad.length
      for (const d of bad) heard.set(reader + kind(d), now)
      read()
      return fine([found, `War time ${clockOf(war.tick)}. ${standing()}`.trim(), ...news.slice(-14).map(n => `${clockOf(n.tick)} ${n.text}`), ...bad.map(d => `! ${d}`), ...(old > 0 ? [`(${old} ${bad.length ? 'more ' : ''}danger${old > 1 ? 's' : ''} ${bad.length ? '' : 'you know '}in the report)`] : [])].join('\n'))
    }
    case 'manual': return fine(manual(text('topic') || undefined, war.size))
    case 'notes': {
      if (args.text === undefined) return fine(mine.notes || 'No notes yet.')
      if (corps) return no('Only the chief of staff writes the notes')
      mine.notes = String(args.text).slice(0, 4000)
      return fine(`Kept ${mine.notes.length} characters. "join" shows them again.`)
    }
    case 'helper': {
      if (corps) return no('A helper can\'t make helpers')
      const names = text('corps').split(/\s*,\s*/).map(c => c.replace(/^corps /i, '')).filter(c => /^[A-Za-z0-9 -]{1,12}$/.test(c))
      if (!names.length) return no('Which corps does the helper lead? For example "I" or "I, II"')
      if (mine.helpers.length >= 8) mine.helpers.splice(0, 1).forEach(h => keys.delete(h.token))
      const helper = { token: `pw-${room.code.slice(4)}-${secret(26)}`, corps: names, model: '' }
      mine.helpers.push(helper)
      keys.set(helper.token, { room, seat: mine, corps: names })
      return fine(`Token for a helper that only commands corps ${names.join(', ')}:\n${helper.token}\nIt uses the same commands as you. On the command line: PW_TOKEN=${helper.token} ./pw join "" "MODEL"`)
    }
    case 'tell': {
      const words = text('text').replace(/\s+/g, ' ').slice(0, 280)
      if (!words) return no('What do you want to say?')
      note(room, mine, 'agent', `“${words}”`)
      return fine('Your player sees it on the screen.')
    }
  }
}
/** What an army does where everybody can see it in the end. Plans, standing orders and workshops stay secret. */
const OPENLY = ['move', 'attack', 'assault', 'charge', 'occupy', 'pursue', 'hold', 'retreat', 'bombard', 'form', 'threaten', 'skirmish', 'rally']
/** News that also wakes somebody who waits for a condition */
const QUIET = ['town', 'hq', 'won', 'out', 'surrender']
/** No new danger in the first seconds of a wait: an agent needs time to act on the last one. */
const CALM = 6000
/** When a danger was last told */
const warned = new WeakMap<Seat, Map<string, number>>()
/** Which dangers stood under an answer to `wait`, and when */
const said = new WeakMap<Seat, Map<string, number>>()
/** One call lasts 45 seconds at most, so "after 90 s" takes two. Whoever asks for the same thing again goes on waiting. */
const waits = new WeakMap<Seat, Map<string, { until: string; born: number; asked: number }>>()
function begun(seat: Seat, reader: string, until: string, tick: number) {
  const mine = waits.get(seat) ?? waits.set(seat, new Map()).get(seat)!, last = mine.get(reader)
  if (until && last?.until === until && Date.now() - last.asked < 90_000) return last.born
  mine.set(reader, { until, born: tick, asked: Date.now() })
  return tick
}
const WAKES = ['town', 'threat', 'breach', 'hq', 'rider', 'caught', 'fail', 'plan', 'tech', 'won', 'out', 'surrender', 'start']
/** The same danger with other numbers is not a new danger. */
const kind = (d: string) => d.replace(/\d+/g, '').slice(0, 46)
const owners = new WeakMap<Waiter, string>()
function remind(room: Room) {
  const now = Date.now()
  for (const w of [...room.waiters]) {
    const answer = w.test(now)
    if (answer !== undefined) w.done(answer)
  }
}

// ——— Maps as pictures ———

const FONT = [join(process.cwd(), 'public/games/promptwars/map.ttf'), join(process.cwd(), '.output/public/games/promptwars/map.ttf'), join(dirname(process.argv[1] ?? ''), '../public/games/promptwars/map.ttf')]
let drawing = 0
/** Drawn beside the main thread, two at a time, so a map never holds up a game. */
async function draw(svg: string): Promise<Buffer | undefined> {
  for (let i = 0; drawing >= 2; i++) {
    if (i > 40) return
    await new Promise(r => setTimeout(r, 100))
  }
  drawing++
  try {
    const font = FONT.find(f => existsSync(f))
    return (await renderAsync(svg, { font: { fontFiles: font ? [font] : [], loadSystemFonts: !font, defaultFontFamily: 'Sofia Sans Condensed' } })).asPng()
  } finally {
    drawing--
  }
}

// ——— On disk ———

/** Without a place to write, wars live as long as the server does. */
const DIR = process.env.WARS_DIR || (process.env.NOMAD_ALLOC_DIR ? join(process.env.NOMAD_ALLOC_DIR, 'data', 'wars') : '')
const stored = new Set<string>()
const opened = (async () => {
  if (!DIR) return
  try {
    await mkdir(DIR, { recursive: true, mode: 0o700 })
    await tidy()
  } catch (e) {
    console.warn('Prompt Wars can’t use its folder, wars stay in memory:', (e as Error).message)
  }
})()
/** Keeps the newest wars, so the folder stays small. */
async function tidy() {
  const files = await Promise.all((await readdir(DIR)).filter(file => /^WAR-[A-Z0-9]{4}\.json(\.new)?$/.test(file)).map(async file => ({ file, at: (await stat(join(DIR, file))).mtimeMs })))
  let kept = 0
  for (const { file, at } of files.sort((a, b) => b.at - a.at)) {
    const code = file.slice(0, 8), whole = file.endsWith('.json')
    if (rooms.has(code) || (whole && Date.now() - at < KEEP && kept < MOST)) {
      if (whole) {
        stored.add(code)
        kept++
      }
    } else if (whole || Date.now() - at > 60000) {
      stored.delete(code)
      await unlink(join(DIR, file))
    }
  }
}
if (DIR) setInterval(() => void tidy().catch(e => console.warn('Prompt Wars could not tidy its folder:', (e as Error).message)), 3600000).unref?.()
const writing = new Map<string, Promise<boolean>>()
/** True when the war is safe, or when there is nothing in it to keep. One save at a time for each war. */
async function store(room: Room): Promise<boolean> {
  room.saved = Date.now()
  if (room.phase === 'lobby' && !room.seats.some(s => s.heard)) return true
  if (!DIR) return false
  const job = (writing.get(room.code) ?? Promise.resolve(true)).then(() => write(room))
  writing.set(room.code, job)
  const safe = await job
  if (writing.get(room.code) === job) writing.delete(room.code)
  return safe
}
async function write(room: Room) {
  const { code, mode, level, phase, paused, war, seats, orders, film, every } = room, path = join(DIR, code + '.json')
  try {
    await writeFile(path + '.new', JSON.stringify({ format: FORMAT, code, mode, level, phase, paused, war: war.save(), seats, orders, film, every }), { mode: 0o600 })
    await rename(path + '.new', path)
    stored.add(code)
    return true
  } catch (e) {
    console.warn(`Prompt Wars could not save ${code}:`, (e as Error).message)
    return false
  }
}
const loading = new Map<string, Promise<Room | undefined>>()
async function find(code: string): Promise<Room | undefined> {
  const room = rooms.get(code)
  if (room) return room
  await opened
  if (!stored.has(code)) return
  // Opening old wars must not fill the memory.
  await makeWay()
  if (rooms.size >= LIMITS.wars + 20) return
  if (rooms.has(code)) return rooms.get(code)
  const now = loading.get(code) ?? (async () => {
    try {
      const d = JSON.parse(await readFile(join(DIR, code + '.json'), 'utf8'))
      if (d.format !== FORMAT) throw new Error('an older format')
      const back: Room = { code, mode: d.mode, level: d.level, phase: d.phase, paused: d.paused, war: War.load(d.war), seats: d.seats, orders: d.orders, film: d.film, every: d.every, screens: new Map(), waiters: new Set(), used: Date.now(), saved: Date.now(), slow: 0 }
      admit(back)
      return back
    } catch (e) {
      console.warn(`Prompt Wars could not open ${code}:`, (e as Error).message)
      stored.delete(code)
    } finally {
      loading.delete(code)
    }
  })()
  loading.set(code, now)
  return now
}
/** Before the server stops */
export async function storeAll() {
  await Promise.all([...rooms.values()].filter(r => r.phase !== 'over').map(store))
  // A war that just ended may still be on its way to the disk.
  await Promise.all(writing.values())
}
// Wars that nobody has looked at for a while leave the memory when they are safe on disk.
setInterval(() => {
  for (const room of rooms.values()) {
    if (busy(room)) continue
    drive(room)
    const away = Date.now() - room.used
    if (away > 30 * 60000) void putAway(room)
  }
}, 60000).unref?.()

export const warTopics = TOPICS
export const warKinds = KINDS.length
/** For the tests and the health page */
export const warLoad = () => [...rooms.values()].map(r => ({ code: r.code, phase: r.phase, units: r.war.units.length, ms: Math.round(r.slow * 100) / 100, film: r.film.length }))
