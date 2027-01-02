/**
 * Sleep on It: rooms stacked as dreams in dreams. Shoving the bed in one room tilts the room below it.
 * Everything here is whole numbers on a grid, so the screen, the preview and the solver all get the same answer.
 */

export const SIZE = 5
/** North, east, south, west */
export const DX = [0, 1, 0, -1]
export const DY = [-1, 0, 1, 0]

export const WAIT = 0
/** 1 to 4: a step north, east, south or west */
export const MOVE = 1
export const SLEEP = 5
export const HOLD = 6
/** From here on: set the clock, by direction and number of rounds */
export const CLOCK = 7
export const LONGEST = 5
export const ACTIONS = CLOCK + 4 * LONGEST
export const clockAction = (dir: number, rounds: number) => CLOCK + dir * LONGEST + rounds - 1

export interface Room {
  /** Pillars: nothing gets through */
  fixed: number[]
  crates: number[]
  /** Every room but the deepest has one */
  bed: number
  /** Openings in the outer wall, each a cell and the side it is on */
  windows: [cell: number, dir: number][]
  /** Where you arrive when you fall asleep above */
  rug: number
}

export interface Level {
  rooms: Room[]
  start: [number, number]
  /** In the top room */
  door: number
  /** In the deepest room */
  secret: number
  /** The secret only comes loose while something presses this, in the same room */
  plate?: number
  clock: boolean
}

export const IN_POCKET = -1
export const RUNG = -2

export interface State {
  beat: number
  /** Per player */
  room: [number, number]
  cell: [number, number]
  grip: [boolean, boolean]
  /** Who carries the secret, or -1 */
  has: number
  beds: number[]
  crates: number[][]
  /** The bed it stands by, IN_POCKET or RUNG */
  clock: number
  clockDir: number
  /** Round ends until it goes off, with the one of this round */
  clockLeft: number
}

export type Event =
  | { kind: 'walk' | 'push' | 'nope' | 'hold' | 'down' | 'set' | 'secret'; who: number }
  /** A person went out of the window and woke up one room higher. `from` is the cell by the window. */
  | { kind: 'wake'; who: number; from: number; dir: number }
  /** A room tips over, and later is level again */
  | { kind: 'tilt' | 'still'; room: number; dir: number }
  | { kind: 'ring'; bed: number; moved: boolean }
/** What happened, with how everything stood at that moment */
export type News = Event & { now: State }

export const opening = (level: Level): State => ({
  beat: 0, room: [0, 0], cell: [...level.start], grip: [false, false], has: -1,
  beds: level.rooms.slice(0, -1).map(room => room.bed), crates: level.rooms.map(room => [...room.crates]),
  clock: level.clock ? IN_POCKET : RUNG, clockDir: 0, clockLeft: 0
})

export const copy = (s: State): State => ({
  ...s, room: [...s.room], cell: [...s.cell], grip: [...s.grip], beds: [...s.beds], crates: s.crates.map(row => [...row])
})

const tell = (news: News[] | undefined, s: State, event: Event) => void news?.push({ ...event, now: copy(s) })

export const beatsOf = (level: Level) => 2 ** (level.rooms.length - 1)
/** A room acts on every so many beats: the deeper, the more often. */
const every = (level: Level, room: number) => 2 ** (level.rooms.length - 1 - room)
export const acts = (level: Level, s: State, who: number) => (s.beat + 1) % every(level, s.room[who]!) === 0
export const stepsIn = (room: number) => 2 ** room

/** The cell next to this one, or -1 for the outer wall */
export function beside(cell: number, dir: number) {
  const x = cell % SIZE + DX[dir]!, y = Math.floor(cell / SIZE) + DY[dir]!
  return x < 0 || y < 0 || x >= SIZE || y >= SIZE ? -1 : y * SIZE + x
}

const personAt = (s: State, room: number, cell: number) => s.room[0] === room && s.cell[0] === cell ? 0 : s.room[1] === room && s.cell[1] === cell ? 1 : -1
const free = (level: Level, s: State, room: number, cell: number) =>
  cell >= 0 && !level.rooms[room]!.fixed.includes(cell) && s.beds[room] !== cell && !s.crates[room]!.includes(cell) && personAt(s, room, cell) < 0

/** The bed this person could lie down on or set the clock by, or -1 */
export function bedBeside(s: State, who: number) {
  const room = s.room[who]!, bed = s.beds[room]
  if (bed === undefined) return -1
  for (let dir = 0; dir < 4; dir++) if (beside(s.cell[who]!, dir) === bed) return room
  return -1
}

export const pressed = (level: Level, s: State) => {
  const deep = level.rooms.length - 1
  return level.plate === undefined || s.crates[deep]!.includes(level.plate) || personAt(s, deep, level.plate) >= 0
}

function grab(level: Level, s: State, news?: News[]) {
  if (s.has >= 0) return
  const who = personAt(s, level.rooms.length - 1, level.secret)
  if (who < 0 || !pressed(level, s)) return
  s.has = who
  tell(news, s, { kind: 'secret', who })
}

/** Out of the window and awake: on the side of the bed you fell towards, or the next free side clockwise. */
function wake(level: Level, s: State, who: number, dir: number, news?: News[]) {
  const up = s.room[who]! - 1, from = s.cell[who]!
  for (let turn = 0; turn < 4; turn++) {
    const cell = beside(s.beds[up]!, (dir + turn) % 4)
    if (!free(level, s, up, cell)) continue
    s.room[who] = up
    s.cell[who] = cell
    s.grip[who] = false
    tell(news, s, { kind: 'wake', who, from, dir })
    return true
  }
  return false
}

function tilt(level: Level, s: State, room: number, dir: number, news?: News[]) {
  tell(news, s, { kind: 'tilt', room, dir })
  const plan = level.rooms[room]!
  // Whoever is furthest along slides first, so a row closes up like beads on a string
  for (let n = 0; n < SIZE * SIZE; n++) {
    const far = Math.floor(n / SIZE), along = n % SIZE
    const x = dir === 1 ? SIZE - 1 - far : dir === 3 ? far : along, y = dir === 2 ? SIZE - 1 - far : dir === 0 ? far : along
    const start = y * SIZE + x, who = personAt(s, room, start) as 0 | 1 | -1, crate = s.crates[room]!.indexOf(start), bed = s.beds[room] === start
    if (who === -1 ? crate < 0 && !bed : s.grip[who]) continue
    let cell = start
    for (;;) {
      const next = beside(cell, dir)
      if (!free(level, s, room, next)) break
      cell = next
      if (who !== -1) {
        s.cell[who] = cell
        grab(level, s, news)
      } else if (crate >= 0) s.crates[room]![crate] = cell
      else s.beds[room] = cell
    }
    if (who !== -1 && plan.windows.some(([at, side]) => at === cell && side === dir)) wake(level, s, who, dir, news)
    if (bed && cell !== start) tilt(level, s, room + 1, dir, news)
  }
  grab(level, s, news)
  tell(news, s, { kind: 'still', room, dir })
}

/** Shoves the bed of a room one cell, which tilts the room below it. */
function shove(level: Level, s: State, room: number, dir: number, news?: News[]) {
  const next = beside(s.beds[room]!, dir)
  if (!free(level, s, room, next)) return false
  s.beds[room] = next
  tilt(level, s, room + 1, dir, news)
  return true
}

function act(level: Level, s: State, who: number, action: number, news?: News[]) {
  s.grip[who] = false
  if (action === WAIT) return
  const room = s.room[who]!, nope = () => tell(news, s, { kind: 'nope', who })
  if (action === HOLD) {
    s.grip[who] = true
    tell(news, s, { kind: 'hold', who })
  } else if (action === SLEEP) {
    const rug = level.rooms[room + 1]?.rug ?? -1
    if (bedBeside(s, who) < 0 || !free(level, s, room + 1, rug)) return nope()
    s.room[who] = room + 1
    s.cell[who] = rug
    tell(news, s, { kind: 'down', who })
    grab(level, s, news)
  } else if (action >= CLOCK) {
    if (s.clock !== IN_POCKET || bedBeside(s, who) < 0) return nope()
    s.clock = room
    s.clockDir = Math.floor((action - CLOCK) / LONGEST)
    s.clockLeft = (action - CLOCK) % LONGEST + 2
    tell(news, s, { kind: 'set', who })
  } else {
    const dir = action - MOVE, next = beside(s.cell[who]!, dir)
    if (next < 0 || level.rooms[room]!.fixed.includes(next) || personAt(s, room, next) >= 0) return nope()
    const crate = s.crates[room]!.indexOf(next), bed = s.beds[room] === next
    if (crate >= 0) {
      const beyond = beside(next, dir)
      if (!free(level, s, room, beyond)) return nope()
      s.crates[room]![crate] = beyond
    } else if (bed && !free(level, s, room, beside(next, dir))) return nope()
    s.cell[who] = next
    tell(news, s, { kind: bed || crate >= 0 ? 'push' : 'walk', who })
    // The pusher has already stepped in, so the bed's own cell is no longer empty: it moves on first
    if (bed) shove(level, s, room, dir, news)
    grab(level, s, news)
  }
}

/** One beat: the deepest room first, so a shove from upstairs lands after your step. Changes `s`. */
export function step(level: Level, s: State, actions: readonly [number, number], news?: News[]) {
  const turn = [0, 1].filter(who => acts(level, s, who)).sort((a, b) => s.room[b]! - s.room[a]! || a - b)
  for (const who of turn) act(level, s, who, actions[who]!, news)
  s.beat++
  if (s.beat < beatsOf(level)) return
  s.beat = 0
  if (s.clock < 0 || --s.clockLeft > 0) return
  const bed = s.clock, dir = s.clockDir
  s.clock = RUNG
  s.clockLeft = s.clockDir = 0
  tell(news, s, { kind: 'ring', bed, moved: free(level, s, bed, beside(s.beds[bed]!, dir)) })
  shove(level, s, bed, dir, news)
}

/** The secret is at the front door, and nobody is left asleep. */
export const won = (level: Level, s: State) => s.has >= 0 && s.room[0] === 0 && s.room[1] === 0 && s.cell[s.has] === level.door

/** With nobody in the top room, only a clock by its bed can still wake anybody. From two rooms down even that isn't enough. */
export const stuck = (s: State) => s.room[0] > 0 && s.room[1] > 0 && (s.clock !== 0 || s.room[0] > 1 && s.room[1] > 1)

export interface Beat { state: State; news: News[] }

/** Plays a whole round. `turns` has the beats on which each player had a step. Each player's steps are taken in order, whenever the room they are in gives them one. */
export function play(level: Level, from: State, plans: readonly [readonly number[], readonly number[]]) {
  const beats: Beat[] = [], turns: [number[], number[]] = [[], []]
  let s = from
  do {
    s = copy(s)
    const news: News[] = [], now: [number, number] = [WAIT, WAIT]
    for (const who of [0, 1] as const) if (acts(level, s, who)) {
      now[who] = plans[who][turns[who].length] ?? WAIT
      turns[who].push(beats.length)
    }
    step(level, s, now, news)
    beats.push({ state: s, news })
  } while (s.beat && !won(level, s))
  return { beats, end: s, turns }
}
