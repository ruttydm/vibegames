/** The house: ten tiles wide, eight deep. The three rows at the back are a storey higher than the rest. */
export const W = 10
export const H = 8
/** Rows of the upper floor */
export const UP = 3

/** Which way somebody goes: right, down, left and up on the plan */
export type Dir = 0 | 1 | 2 | 3
export const STEPS: readonly (readonly [number, number])[] = [[1, 0], [0, 1], [-1, 0], [0, -1]]
export const DIRS = [0, 1, 2, 3] as const
export const back = (dir: Dir) => (dir + 2) % 4 as Dir

/** `#` is furniture, `S` the stairs and `c` the laundry chute: a hole that ends in the basket `B`. */
const PLAN = [
  '#...' + '..' + '.##.',
  '....' + '..' + '....',
  '..#.' + '..' + '..c.',
  '#...' + 'S.' + '##B#',
  '....' + 'S.' + '....',
  '.##.' + '..' + '.##.',
  '....' + '..' + '....',
  '#...' + '..' + '..#.'
].join('')
export const tile = (x: number, y: number) => y * W + x
export const column = (at: number) => at % W
export const row = (at: number) => Math.floor(at / W)
export const TILES = Array.from({ length: W * H }, (_, at) => at)
export const CHUTE = PLAN.indexOf('c')
export const BASKET = PLAN.indexOf('B')
export const blocked = (at: number) => PLAN[at] === '#' || at === CHUTE
export const stairs = (at: number) => PLAN[at] === 'S'

export const ROOMS = [
  { name: 'Kid’s room', from: [0, 0], to: [3, 2] },
  { name: 'Landing', from: [4, 0], to: [5, 2] },
  { name: 'Bedroom', from: [6, 0], to: [9, 2] },
  { name: 'Living room', from: [0, 3], to: [3, 7] },
  { name: 'Hall', from: [4, 3], to: [5, 7] },
  { name: 'Kitchen', from: [6, 3], to: [9, 7] }
] as const
/** The room of a tile; -1 is outside. */
export const roomOf = (at: number) => at < 0 || at >= W * H ? -1 : ROOMS.findIndex(({ from, to }) => column(at) >= from[0] && column(at) <= to[0] && row(at) >= from[1] && row(at) <= to[1])

/** Ways in and out. Outside each of them is a doorstep with a number of its own. The ladder leads to a window, which has no knob. */
export const WAYS = [
  { name: 'Front door', step: 80, inside: tile(5, 7), dir: 3, x: 5, y: 8 },
  { name: 'Garden door', step: 81, inside: tile(1, 7), dir: 3, x: 1, y: 8 },
  { name: 'Kitchen door', step: 82, inside: tile(9, 4), dir: 2, x: 10, y: 4 },
  { name: 'Ladder', step: 83, inside: tile(9, 1), dir: 2, x: 10, y: 1, ladder: true }
] as const satisfies readonly { name: string; step: number; inside: number; dir: Dir; x: number; y: number; ladder?: boolean }[]
export const outside = (at: number) => at >= W * H
/** Where something is on the plan, doorsteps included */
export const spot = (at: number): [number, number] => {
  const way = WAYS.find(({ step }) => step === at)
  return way ? [way.x, way.y] : [column(at), row(at)]
}

/** Doors with a knob: which tile on which side. They are numbered from 100, so a trap knows its place by one number. */
export const DOORS = [
  ...WAYS.filter(way => !('ladder' in way)).map(({ name, step, inside }) => ({ name, a: step as number, b: inside })),
  { name: 'Kid’s room', a: tile(3, 1), b: tile(4, 1) },
  { name: 'Bedroom', a: tile(5, 1), b: tile(6, 1) },
  { name: 'Living room', a: tile(3, 6), b: tile(4, 6) },
  { name: 'Kitchen', a: tile(5, 4), b: tile(6, 4) },
  { name: 'Kitchen', a: tile(5, 6), b: tile(6, 6) }
]
export const DOOR = 100
export const doorBetween = (from: number, to: number) => {
  const i = DOORS.findIndex(({ a, b }) => a === from && b === to || a === to && b === from)
  return i < 0 ? undefined : DOOR + i
}

/** 0 is downstairs, 1 is upstairs, and the stairs are in between. */
export const height = (at: number) => outside(at) ? at === 83 ? 1 : 0 : stairs(at) ? (UP + 2 - row(at)) / 3 : row(at) < UP ? 1 : 0

export interface Link { to: number; /** Through the laundry chute, so there is no way back */ chute?: boolean }
function link(from: number, dir: Dir): Link | undefined {
  const way = WAYS.find(({ step, inside, dir: into }) => from === step && dir === into || from === inside && dir === back(into))
  if (way) return { to: from === way.step ? way.inside : way.step }
  if (outside(from) || blocked(from)) return
  const x = column(from) + STEPS[dir]![0], y = row(from) + STEPS[dir]![1], to = tile(x, y)
  if (x < 0 || y < 0 || x >= W || y >= H) return
  if (to === CHUTE) return from === BASKET ? undefined : { to: BASKET, chute: true }
  if (blocked(to)) return
  // Stairs have a banister on both sides, and the landing has one all along its edge.
  if (stairs(from) !== stairs(to)) return dir % 2 && column(from) === column(to) ? { to } : undefined
  if (height(from) !== height(to) && !stairs(from)) return
  if (roomOf(from) !== roomOf(to) && !doorBetween(from, to)) return
  return { to }
}
export const LINKS = Array.from({ length: 84 }, (_, from) => DIRS.map(dir => link(from, dir)))
export const dirTo = (from: number, to: number) => LINKS[from]!.findIndex(link => link?.to === to) as Dir | -1

/** The shortest way, without the tile it starts on. It is always the same one: the first of equals in the order of DIRS. */
export function walk(from: number, goal: (at: number) => boolean): number[] | undefined {
  if (goal(from)) return []
  const before = new Map([[from, -1]]), line = [from]
  for (const at of line) {
    for (const link of LINKS[at]!) {
      if (!link || before.has(link.to)) continue
      before.set(link.to, at)
      if (goal(link.to)) {
        const path = [link.to]
        for (let one = at; one !== from; one = before.get(one)!) path.unshift(one)
        return path
      }
      // Nobody walks out of one door and in through the other.
      if (!outside(link.to)) line.push(link.to)
    }
  }
}
export const wayTo = (from: number, to: number) => walk(from, at => at === to)
export const wayOut = (from: number) => walk(from, outside) ?? []

/** What there is to steal, and where it can stand. Each evening has one of each, in the same places in both houses. */
export const LOOT = [
  { id: 'piggy', name: 'piggy bank', worth: 3, spots: [tile(1, 0), tile(0, 2), tile(3, 0)] },
  { id: 'crown', name: 'party crown', worth: 3, spots: [tile(9, 0), tile(6, 2), tile(9, 2)] },
  { id: 'horn', name: 'gramophone', worth: 2, spots: [tile(1, 3), tile(0, 5), tile(3, 3), tile(0, 4)] },
  { id: 'tea', name: 'teapot', worth: 2, spots: [tile(9, 7), tile(9, 5), tile(7, 7), tile(6, 5)] },
  { id: 'duck', name: 'golden duck', worth: 2, spots: [tile(5, 3), tile(4, 7), tile(3, 7)] }
] as const
export const ALL = LOOT.reduce((sum, { worth }) => sum + worth, 0)
/** One place for each piece of loot */
export const scatter = (random: () => number) => LOOT.map(({ spots }) => spots[Math.floor(random() * spots.length)]!)
