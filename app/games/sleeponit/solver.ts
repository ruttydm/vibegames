import { ACTIONS, acts, bedBeside, beside, beatsOf, clockAction, copy, HOLD, IN_POCKET, LONGEST, MOVE, opening, RUNG, SIZE, SLEEP, step, stuck, WAIT, won, type Level, type State } from './engine'

/** Searches every way to play a heist, a beat at a time, so the first answer also takes the fewest rounds. */

export interface Answer {
  rounds: number
  beats: number
  /** What each player does on each beat; WAIT when it isn't their turn */
  moves: [number, number][]
  looked: number
}

const AREA = SIZE * SIZE, CLOCKS = 2 + 2 * 4 * (LONGEST + 2)

/** A state as one whole number. `solve` checks that the level fits. */
function pack(level: Level, s: State) {
  let n = s.beat
  for (const who of [0, 1] as const) n = ((n * 3 + s.room[who]) * AREA + s.cell[who]) * 2 + Number(s.grip[who])
  n = n * 3 + s.has + 1
  n = n * CLOCKS + (s.clock < 0 ? s.clock + 2 : 2 + (s.clock * 4 + s.clockDir) * (LONGEST + 2) + s.clockLeft)
  for (const bed of s.beds) n = n * AREA + bed
  // Which crate is which makes no difference
  for (const row of s.crates) for (const crate of row.length > 1 ? [...row].sort((a, b) => a - b) : row) n = n * AREA + crate
  return n
}

function unpack(level: Level, n: number): State {
  const take = (size: number) => {
    const rest = n % size
    n = (n - rest) / size
    return rest
  }
  const crates = level.rooms.map(room => room.crates.map(() => 0))
  for (let r = crates.length - 1; r >= 0; r--) for (let i = crates[r]!.length - 1; i >= 0; i--) crates[r]![i] = take(AREA)
  const beds = level.rooms.slice(0, -1).map(() => 0)
  for (let i = beds.length - 1; i >= 0; i--) beds[i] = take(AREA)
  const c = take(CLOCKS), has = take(3) - 1
  const room: [number, number] = [0, 0], cell: [number, number] = [0, 0], grip: [boolean, boolean] = [false, false]
  for (const who of [1, 0] as const) {
    grip[who] = take(2) === 1
    cell[who] = take(AREA)
    room[who] = take(3)
  }
  const set = c - 2, turn = Math.floor(set / (LONGEST + 2))
  return {
    beat: n, room, cell, grip, has, beds, crates,
    clock: c === 0 ? RUNG : c === 1 ? IN_POCKET : Math.floor(turn / 4),
    clockDir: c < 2 ? 0 : turn % 4, clockLeft: c < 2 ? 0 : set % (LONGEST + 2)
  }
}

/** What is worth trying for a player now. One setting stands for every clock: see `solve`. */
function choices(level: Level, s: State, who: number, banned: readonly number[]) {
  if (!acts(level, s, who)) return [WAIT]
  const list = [WAIT], bed = bedBeside(s, who) >= 0, { fixed } = level.rooms[s.room[who]!]!
  for (let dir = 0; dir < 4; dir++) {
    const next = beside(s.cell[who]!, dir)
    if (next >= 0 && !fixed.includes(next)) list.push(MOVE + dir)
  }
  if (s.room[who]! > 0) list.push(HOLD)
  // Player 1 goes first in a room they share, and may shove the bed towards player 2 just in time. Trying too much only costs time.
  const near = bed || who === 1 && s.room[0] === s.room[1] && s.beds[s.room[1]] !== undefined
  if (near) list.push(SLEEP)
  if (near && s.clock === IN_POCKET) list.push(ANY)
  return banned.length ? list.filter(a => !banned.includes(a)) : list
}
/** A clock that may still turn out to be any clock */
export const ANY = clockAction(0, LONGEST)

/** Whole numbers in one flat table, which is several times faster than a Set */
class Seen {
  private slots = new Float64Array(1 << 16).fill(-1)
  private used = 0
  add(key: number) {
    if (this.used * 2 > this.slots.length) {
      const old = this.slots
      this.slots = new Float64Array(old.length * 4).fill(-1)
      for (const was of old) if (was >= 0) this.slots[this.find(was)] = was
    }
    const at = this.find(key)
    if (this.slots[at] === key) return false
    this.slots[at] = key
    this.used++
    return true
  }
  private find(key: number) {
    const mask = this.slots.length - 1
    let at = (Math.imul(key | 0, 0x9e3779b1) ^ Math.imul(key / 0x100000000 | 0, 0x85ebca6b))
    at = (at ^ at >>> 15) & mask
    while (this.slots[at] !== -1 && this.slots[at] !== key) at = at + 1 & mask
    return at
  }
}

/**
 * The shortest answer from here, null when there is none, or undefined when it gave up after `limit` states.
 * Which way a clock shoves, and when, is only chosen at the moment it goes off, and filled in afterwards. That is the same as trying every clock.
 */
export function solve(level: Level, from: State = opening(level), { banned = [] as readonly number[], limit = 4e6 } = {}): Answer | null | undefined {
  const loose = level.rooms.length - 1 + level.rooms.reduce((sum, room) => sum + room.crates.length, 0)
  if (level.rooms.length > 3 || beatsOf(level) * (3 * AREA * 2) ** 2 * 3 * CLOCKS * AREA ** loose > Number.MAX_SAFE_INTEGER) throw new Error('Too many rooms, beds and boxes for the solver')
  if (won(level, from)) return { rounds: 0, beats: 0, moves: [], looked: 0 }
  const keys = [pack(level, from)], parent = [-1], did = [0], seen = new Seen(), last = beatsOf(level) - 1
  // A clock that is already ticking when we start is what it is
  const ticking = from.clock >= 0
  seen.add(keys[0]!)
  for (let at = 0; at < keys.length; at++) {
    if (keys.length > limit) return undefined
    const s = unpack(level, keys[at]!)
    const ones = choices(level, s, 0, banned), twos = choices(level, s, 1, banned)
    const open = !ticking && s.clock >= 0 && s.beat === last
    for (let ring = -1; ring < (open && s.clockLeft <= LONGEST ? 4 : 0); ring++) {
      if (open && ring < 0 && s.clockLeft === 1) continue
      for (const a of ones) for (const b of twos) {
        if (a === ANY && b === ANY) continue
        const next = copy(s)
        if (ring >= 0) {
          next.clockDir = ring
          next.clockLeft = 1
        }
        step(level, next, [a, b])
        if (stuck(next)) continue
        const key = pack(level, next)
        if (!seen.add(key)) continue
        keys.push(key)
        parent.push(at)
        did.push((ring + 1) * ACTIONS * ACTIONS + a * ACTIONS + b)
        if (won(level, next)) return answer(level, from, keys.length - 1, parent, did, keys.length)
      }
    }
  }
  return null
}

function answer(level: Level, from: State, end: number, parent: number[], did: number[], looked: number): Answer {
  const path: number[] = [], each = ACTIONS * ACTIONS
  for (let i = end; parent[i]! >= 0; i = parent[i]!) path.unshift(did[i]!)
  const moves = path.map(code => [Math.floor(code % each / ACTIONS), code % ACTIONS] as [number, number])
  const rang = path.findIndex(code => code >= each), round = (i: number) => Math.floor((from.beat + i) / beatsOf(level))
  const set = moves.findIndex(pair => pair.includes(ANY))
  if (set >= 0) {
    // One that never went off in time may as well be the longest
    const wanted = rang < 0 ? ANY : clockAction(Math.floor(path[rang]! / each) - 1, round(rang) - round(set))
    moves[set] = moves[set]!.map(a => a === ANY ? wanted : a) as [number, number]
  }
  return { rounds: Math.ceil((from.beat + moves.length) / beatsOf(level)), beats: moves.length, moves, looked }
}
