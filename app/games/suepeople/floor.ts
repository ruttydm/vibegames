/** A company's product is the floor it works on: every feature is a room. Rooms that touch get a doorway, and a burglar uses it too. */
import { FEATURES, type Feature } from './rules'

export const WIDE = 7
export const DEEP = 5
/** Nobody builds in front of the front door. */
export const DOOR = 31
export type Spot = readonly [x: number, y: number]
export interface Room { feature: Feature; cells: number[]; /** Two rooms more, and a better product */ version: 1 | 2; /** Taken from the rival */ copied?: boolean }
export interface Floor { rooms: Room[]; /** Holes. They take up space, and a burglar climbs in through them. */ bugs: number[]; /** Each guard walks between two places. */ guards: [[number, number], [number, number]] }

const SHAPES: Record<Feature, readonly Spot[]> = {
  chat: [[0, 0], [1, 0], [0, 1], [1, 1]],
  viral: [[0, 0], [1, 0], [2, 0], [3, 0]],
  video: [[0, 0], [0, 1], [0, 2], [1, 2]],
  pay: [[0, 0], [1, 0], [2, 0], [1, 1]],
  login: [[1, 0], [2, 0], [0, 1], [1, 1]],
  ai: [[0, 0], [0, 1], [1, 1], [2, 1]]
}
/** What a second version adds to a room */
const MORE: readonly Spot[] = [[0, 0], [1, 0]]

export const at = (x: number, y: number) => y * WIDE + x
export const spot = (cell: number): Spot => [cell % WIDE, Math.floor(cell / WIDE)]
export const beside = (cell: number) => {
  const [x, y] = spot(cell), all: number[] = []
  if (x > 0) all.push(cell - 1)
  if (x < WIDE - 1) all.push(cell + 1)
  if (y > 0) all.push(cell - WIDE)
  if (y < DEEP - 1) all.push(cell + WIDE)
  return all
}
export function turned(shape: readonly Spot[], turns: number): Spot[] {
  let now = shape
  for (let i = 0; i < (turns % 4 + 4) % 4; i++) now = now.map(([x, y]) => [-y, x])
  const left = Math.min(...now.map(([x]) => x)), top = Math.min(...now.map(([, y]) => y))
  return now.map(([x, y]) => [x - left, y - top])
}
/** The cells of a shape with its left top corner here, or nothing when it sticks out */
export function cellsAt(shape: readonly Spot[], x: number, y: number) {
  const cells = shape.map(([a, b]) => [x + a, y + b] as const)
  return cells.every(([a, b]) => a >= 0 && b >= 0 && a < WIDE && b < DEEP) ? cells.map(([a, b]) => at(a, b)).sort((a, b) => a - b) : undefined
}
export const roomOf = (floor: Floor, feature: Feature) => floor.rooms.find(room => room.feature === feature)
export const versionOf = (floor: Floor, feature: Feature) => roomOf(floor, feature)?.version ?? 0
/** The shape you get for this feature now: a room, or an extension to it */
export const pieceFor = (floor: Floor, feature: Feature): readonly Spot[] => versionOf(floor, feature) ? MORE : SHAPES[feature]

export interface Plan {
  /** Which room a cell belongs to, or -1 */
  owner: number[]
  /** Pairs of cells that you can walk between, as `low * 100 + high` */
  open: Set<number>
  /** Of those, the ones with a doorway */
  doorways: Set<number>
  /** Steps from the front door, or Infinity */
  far: number[]
}
export const pair = (a: number, b: number) => Math.min(a, b) * 100 + Math.max(a, b)

/** Steps from one cell to all others, over what is open */
export function steps(open: Set<number>, from: number) {
  const far = Array<number>(WIDE * DEEP).fill(Infinity), queue = [from]
  far[from] = 0
  for (const cell of queue) for (const next of beside(cell)) {
    if (far[next] === Infinity && open.has(pair(cell, next))) {
      far[next] = far[cell]! + 1
      queue.push(next)
    }
  }
  return far
}
/** Where the walls and doorways are. The same floor always gives the same plan. */
export function planOf(floor: Floor): Plan {
  const owner = Array<number>(WIDE * DEEP).fill(-1), open = new Set<number>(), doorways = new Set<number>()
  floor.rooms.forEach(({ cells }, i) => cells.forEach((cell) => {
    owner[cell] = i
  }))
  const edges: [number, number][] = []
  for (let cell = 0; cell < WIDE * DEEP; cell++) for (const next of beside(cell)) if (next > cell) edges.push([cell, next])
  for (const [a, b] of edges) if (owner[a] === owner[b]) open.add(pair(a, b))
  const hall = steps(open, DOOR), doorway = (edge: number) => {
    open.add(edge)
    doorways.add(edge)
  }
  const touching = new Map<number, [number, number][]>()
  for (const [a, b] of edges) if (owner[a] !== owner[b]) {
    const key = pair(owner[a]! + 1, owner[b]! + 1)
    touching.set(key, [...touching.get(key) ?? [], [a, b]])
  }
  for (const [key, walls] of touching) {
    if (key >= 100) {
      const [a, b] = walls[Math.floor(walls.length / 2)]!
      doorway(pair(a, b))
      continue
    }
    // One door to the hallway, as near to the front door as it gets
    const near = walls.map(([a, b]) => ({ edge: pair(a, b), steps: hall[owner[a] === -1 ? a : b]! })).filter(({ steps }) => steps < Infinity).sort((a, b) => a.steps - b.steps || a.edge - b.edge)[0]
    if (near) doorway(near.edge)
  }
  return { owner, open, doorways, far: steps(open, DOOR) }
}
export const sound = (floor: Floor, plan = planOf(floor)) => floor.rooms.every(({ cells }) => plan.far[cells[0]!]! < Infinity)
export function touches(floor: Floor, one: Feature, two: Feature) {
  const a = roomOf(floor, one), b = roomOf(floor, two)
  return !!a && !!b && a.cells.some(cell => beside(cell).some(next => b.cells.includes(next)))
}

/** What is wrong with putting a piece here, or the cells it takes */
export function fits(floor: Floor, feature: Feature, x: number, y: number, turns: number, shape = pieceFor(floor, feature), extend = versionOf(floor, feature) === 1): number[] | string {
  const cells = cellsAt(turned(shape, turns), x, y)
  if (!cells) return 'That sticks out of the building'
  if (cells.includes(DOOR)) return 'That blocks the front door'
  if (floor.bugs.some(bug => cells.includes(bug))) return 'There’s a bug in the way'
  if (floor.rooms.some(room => room.cells.some(cell => cells.includes(cell)))) return 'There’s already a room there'
  const own = roomOf(floor, feature)
  if (extend && !cells.some(cell => beside(cell).some(next => own!.cells.includes(next)))) return 'It has to touch the room it belongs to'
  const next = { ...floor, rooms: extend ? floor.rooms.map(room => room === own ? { ...room, cells: [...room.cells, ...cells] } : room) : [...floor.rooms, { feature, cells, version: 1 as const }] }
  return sound(next) ? cells : 'Nobody could get in there, not even your staff'
}
export function put(floor: Floor, feature: Feature, cells: number[], copied?: boolean): Floor {
  const own = roomOf(floor, feature)
  return settled({ ...floor, rooms: own ? floor.rooms.map(room => room === own ? { ...room, cells: [...room.cells, ...cells].sort((a, b) => a - b), version: 2, copied: room.copied || copied } : room) : [...floor.rooms, { feature, cells, version: 1, copied }] })
}
/** The shape of a room as it is, to pick it up and put it somewhere else */
export function shapeOf(room: Room): Spot[] {
  return turned(room.cells.map(spot), 0)
}
export const without = (floor: Floor, feature: Feature): Floor => ({ ...floor, rooms: floor.rooms.filter(room => room.feature !== feature) })

/** Guards keep their places where that still makes sense, and find new ones where it doesn't. */
export function settled(floor: Floor): Floor {
  const { far } = planOf(floor), reachable = far.flatMap((steps, cell) => steps < Infinity ? [cell] : []), deepest = [...reachable].sort((a, b) => far[b]! - far[a]!)
  const fallback = [[deepest[0]!, deepest[Math.floor(deepest.length / 2)]!], [deepest[Math.floor(deepest.length / 4)]!, 24]] as const
  return { ...floor, guards: floor.guards.map((ends, i) => ends.map((cell, j) => far[cell]! < Infinity ? cell : far[fallback[i]![j]!]! < Infinity ? fallback[i]![j]! : DOOR)) as Floor['guards'] }
}
/** A room that others are reached through has to stay. */
export function canScrap(floor: Floor, feature: Feature) {
  const next = without(floor, feature)
  return next.rooms.length < floor.rooms.length && sound(next)
}
export const bare = (): Floor => ({ rooms: [], bugs: [], guards: [[1, 5], [22, 26]] })

/** Every way to put this piece down, best first for somebody who likes neighbours and tidy corners */
export function places(floor: Floor, feature: Feature, pairs: readonly (readonly [Feature, Feature])[], random: () => number) {
  const found: { cells: number[]; x: number; y: number; turns: number; good: number }[] = [], full = new Set([...floor.bugs, ...floor.rooms.flatMap(({ cells }) => cells)])
  for (let turns = 0; turns < 4; turns++) for (let x = 0; x < WIDE; x++) for (let y = 0; y < DEEP; y++) {
    const cells = fits(floor, feature, x, y, turns)
    if (typeof cells === 'string') continue
    const mine = roomOf(floor, feature)?.cells, friends = pairs.filter(([a, b]) => {
      const friend = a === feature ? b : b === feature ? a : undefined, room = friend && roomOf(floor, friend)
      return room && [...cells, ...mine ?? []].some(cell => beside(cell).some(next => room.cells.includes(next)))
    }).length
    const snug = cells.reduce((sum, cell) => sum + 4 - beside(cell).filter(side => !full.has(side) && !cells.includes(side)).length, 0)
    found.push({ cells, x, y, turns, good: friends * 20 + snug + random() })
  }
  return found.sort((a, b) => b.good - a.good)
}
/** Is there any place left for this? */
export function hasPlace(floor: Floor, feature: Feature) {
  for (let turns = 0; turns < 4; turns++) for (let x = 0; x < WIDE; x++) for (let y = 0; y < DEEP; y++) if (typeof fits(floor, feature, x, y, turns) === 'object') return true
  return false
}
/** A free place for a bug, where it does no more harm than a bug should */
export function crawlIn(floor: Floor, random: () => number) {
  const taken = new Set([DOOR, 24, ...floor.bugs, ...floor.rooms.flatMap(({ cells }) => cells)]), { far } = planOf(floor)
  const free = Array.from({ length: WIDE * DEEP }, (_, cell) => cell).filter(cell => !taken.has(cell) && far[cell]! < Infinity)
  return free.length ? free[Math.floor(random() * free.length)] : undefined
}
export const freshFeatures = (floor: Floor) => FEATURES.filter(feature => versionOf(floor, feature) < 2)
