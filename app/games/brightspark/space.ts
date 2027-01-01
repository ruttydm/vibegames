import { between, choices, near, pick, shuffled, sign, upTo, type Figure, type Mark, type Random, type Shape, type Tile } from './figures'
import type { Draft, Level } from './question'

// ---- A piece made of squares, turned or flipped

export type Cell = readonly [x: number, y: number]
export const turned = (cells: readonly Cell[], times: number): Cell[] => times % 4 ? turned(cells.map(([x, y]) => [-y, x] as const), times % 4 - 1) : [...cells]
export const flipped = (cells: readonly Cell[]): Cell[] => cells.map(([x, y]) => [-x, y])
function place(cells: readonly Cell[]) {
  const x0 = Math.min(...cells.map(([x]) => x)), y0 = Math.min(...cells.map(([, y]) => y))
  return cells.map(([x, y]): Cell => [x - x0, y - y0]).sort((a, b) => a[1] - b[1] || a[0] - b[0])
}
/** The same text for the same piece, whichever way it is turned */
export const pieceKey = (cells: readonly Cell[]) => [0, 1, 2, 3].map(t => place(turned(cells, t)).join(' ')).sort()[0]!
const wide = (cells: readonly Cell[]) => Math.max(...place(cells).flat()) + 1

/** A piece that is not its own mirror image, and that looks different after every turn */
function piece(random: Random, size: number): Cell[] {
  for (;;) {
    const cells: Cell[] = [[0, 0]]
    while (cells.length < size) {
      const [x, y] = pick(random, cells), [dx, dy] = pick(random, [[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
      if (!cells.some(cell => cell[0] === x + dx && cell[1] === y + dy)) cells.push([x + dx, y + dy])
    }
    const ways = new Set([0, 1, 2, 3].map(t => place(turned(cells, t)).join(' ')))
    if (wide(cells) <= 4 && ways.size === 4 && pieceKey(cells) !== pieceKey(flipped(cells))) return cells
  }
}
/** One square moved somewhere else */
function altered(random: Random, cells: readonly Cell[]) {
  const size = cells.length
  for (;;) {
    const rest = shuffled(random, cells).slice(1), [x, y] = pick(random, rest), [dx, dy] = pick(random, [[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
    const next: Cell[] = [...rest, [x + dx, y + dy]]
    const joined = new Set([next[0]!.join()])
    for (let grew = true; grew;) {
      grew = false
      for (const [a, b] of next) {
        if (!joined.has([a, b].join()) && [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]].some(cell => joined.has(cell.join()))) {
          joined.add([a, b].join())
          grew = true
        }
      }
    }
    if (joined.size === size && wide(next) <= 4 && pieceKey(next) !== pieceKey(cells) && pieceKey(next) !== pieceKey(flipped(cells))) return next
  }
}
function printPiece(cells: readonly Cell[], ink: number): Tile {
  const spots = place(cells), w = Math.max(...spots.map(([x]) => x)), h = Math.max(...spots.map(([, y]) => y))
  return spots.map(([x, y]): Mark => ({ s: 'square', c: ink, x: 50 + (x - w / 2) * 20, y: 50 + (y - h / 2) * 20, r: 10 }))
}

function turn(random: Random, level: Level): Draft {
  const cells = piece(random, level === 3 ? 6 : 5), ink = upTo(random, 3), start = upTo(random, 4)
  const way = (shape: readonly Cell[], t: number) => printPiece(turned(shape, t), ink)
  if (level === 3) {
    // Everything is the same piece except one that lies on its other side.
    return {
      ask: 'These are all the same piece, turned. One is flipped over. Which one?',
      ...choices(random, way(flipped(cells), start), [0, 1, 2, 3].map(t => way(cells, t)), 5),
      why: 'You can turn the other four until they match. This one only fits when you flip it over.'
    }
  }
  const wrong = level === 2 ? [1, 2, 3].map(t => way(flipped(cells), start + t)) : []
  while (wrong.length < 5) wrong.push(way(altered(random, cells), upTo(random, 4)))
  return {
    ask: 'Which one is the same piece, only turned?',
    figure: { kind: 'tiles', cols: 1, tiles: [way(cells, start)] },
    ...choices(random, way(cells, start + between(random, 1, 3)), wrong, 6),
    why: level === 2 ? 'Turn it and it fits. Some of the others are its mirror image, and those never fit.' : 'Turn it and it fits. In the others one square is in another place.'
  }
}

// ---- Stacks of cubes

function cubes(random: Random, level: Level): Draft {
  const size = level === 1 ? 2 : 3, tall = level === 1 ? 3 : level === 2 ? 3 : 5
  for (;;) {
    // No stack is higher than the one behind it, so you can see the top of every stack.
    const stacks: number[][] = []
    for (let y = 0; y < size; y++) {
      stacks.push([])
      for (let x = 0; x < size; x++) stacks[y]!.push(between(random, 0, Math.min(tall, y ? stacks[y - 1]![x]! : tall, x ? stacks[y]![x - 1]! : tall)))
    }
    const total = stacks.flat().reduce((sum, n) => sum + n, 0), tops = stacks.flat().filter(Boolean).length
    if (total < [4, 9, 16][level - 1]! || total > [9, 17, 30][level - 1]! || total === tops || stacks[0]![0]! < 2) continue
    return {
      ask: 'How many cubes are there? Count the hidden ones too.',
      figure: { kind: 'cubes', stacks },
      ...near(random, total, [total - 1, total + 1, tops, total + 2, total - 2]),
      why: `Count stack by stack, from the back: ${stacks.flat().filter(Boolean).join(' + ')} = ${total}.`
    }
  }
}

// ---- A cube, folded open

const row = (y: number, ...xs: number[]) => xs.map((x): Cell => [x, y])
export const NETS: Cell[][] = [
  ...[[0, 0], [0, 1], [0, 2], [0, 3], [1, 1], [1, 2]].map(([a, b]) => [...row(0, a!), ...row(1, 0, 1, 2, 3), ...row(2, b!)]),
  ...[1, 2, 3].map(x => [...row(0, 0, 1), ...row(1, 1, 2, 3), ...row(2, x)]),
  [...row(0, 0, 1), ...row(1, 1, 2), ...row(2, 2, 3)],
  [...row(0, 0, 1, 2), ...row(1, 2, 3, 4)]
]
/** For each square of the net, the square that ends up on the other side of the cube. Found by rolling a cube over the net. */
export function opposites(net: readonly Cell[]) {
  const side = new Map<number, number>(), at = (x: number, y: number) => net.findIndex(cell => cell[0] === x && cell[1] === y)
  // Sides as they lie now: below, above, left, right, back, front
  const roll = (i: number, [d, u, l, r, b, f]: number[]) => {
    if (side.has(i)) return
    side.set(i, d!)
    const [x, y] = net[i]!
    for (const [j, next] of [[at(x + 1, y), [r, l, d, u, b, f]], [at(x - 1, y), [l, r, u, d, b, f]], [at(x, y + 1), [f, b, l, r, d, u]], [at(x, y - 1), [b, f, l, r, u, d]]] as [number, number[]][]) {
      if (j >= 0) roll(j, next)
    }
  }
  roll(0, [0, 1, 2, 3, 4, 5])
  return net.map((_, i) => net.findIndex((_, j) => side.get(j) === (side.get(i)! ^ 1)))
}
function net(random: Random, level: Level): Draft {
  // The easy nets have four squares in a row.
  const cells = pick(random, level === 3 ? NETS.slice(6) : NETS.slice(0, 6))
  const looks = shuffled(random, ['circle', 'square', 'triangle', 'star', 'moon', 'heart', 'cross', 'drop'] as Shape[]).slice(0, 6).map(shape => [sign(shape, upTo(random, 4), 28)])
  const asked = upTo(random, 6), right = opposites(cells)[asked]!
  const name = (i: number) => looks[i]![0]!.s
  return {
    ask: `Fold this into a cube. Which sign is opposite the ${name(asked)}?`,
    figure: { kind: 'net', cells: cells.map(([x, y], i) => ({ x, y, tile: looks[i]! })) },
    ...choices(random, looks[right]!, shuffled(random, looks.filter((_, i) => i !== asked && i !== right)), 5),
    why: level === 3 ? `Fold it step by step: the ${name(right)} closes the side across from the ${name(asked)}.` : `In a row of four, squares with one between them are opposite. The two flaps are opposite too. So it is the ${name(right)}.`
  }
}

// ---- Folded paper with holes in it

const SHEET: Mark = { s: 'rect', x: 50, y: 50, r: 40, h: 40, c: 2 }
const hole = ([x, y]: Cell): Mark => ({ s: 'circle', x: 20 + x * 20, y: 20 + y * 20, r: 6, c: -1 })
const sheet = (holes: readonly Cell[]): Tile => [SHEET, ...[...new Map(holes.map(cell => [cell.join(), cell])).values()].sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(hole)]
const FOLDS = {
  left: { a: 180, keep: ([x]: Cell) => x < 2, words: 'the right half over the left' },
  right: { a: 0, keep: ([x]: Cell) => x > 1, words: 'the left half over the right' },
  up: { a: -90, keep: ([, y]: Cell) => y < 2, words: 'the bottom half over the top' },
  down: { a: 90, keep: ([, y]: Cell) => y > 1, words: 'the top half over the bottom' }
}
type Fold = keyof typeof FOLDS
const across = (fold: Fold) => fold === 'left' || fold === 'right'
const mirror = (fold: Fold, [x, y]: Cell): Cell => across(fold) ? [3 - x, y] : [x, 3 - y]
const slide = (fold: Fold, [x, y]: Cell): Cell => across(fold) ? [(x + 2) % 4, y] : [x, (y + 2) % 4]

function punch(random: Random, level: Level): Draft {
  const first = pick(random, ['left', 'right', 'up', 'down'] as Fold[])
  const folds = level === 3 ? [first, pick(random, (across(first) ? ['up', 'down'] : ['left', 'right']) as Fold[])] : [first]
  const all = Array.from({ length: 16 }, (_, i): Cell => [i % 4, Math.floor(i / 4)])
  const left = all.filter(cell => folds.every(fold => FOLDS[fold].keep(cell)))
  const holes = shuffled(random, left).slice(0, level === 3 ? between(random, 1, 2) : 2)
  const open = (move: (fold: Fold, cell: Cell) => Cell, over = folds) => [...over].reverse().reduce<Cell[]>((cells, fold) => [...cells, ...cells.map(cell => move(fold, cell))], holes)
  const right = open(mirror)
  // What is left of the sheet after some folds
  const part = (n: number): Tile => {
    const kept = all.filter(cell => folds.slice(0, n).every(fold => FOLDS[fold].keep(cell))), xs = kept.map(([x]) => x), ys = kept.map(([, y]) => y)
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    return [
      ...(n ? [{ ...SHEET, c: -1, f: 3 } as Mark] : []),
      { s: 'rect', x: 20 + (x0 + x1) * 10, y: 20 + (y0 + y1) * 10, r: (x1 - x0 + 1) * 10, h: (y1 - y0 + 1) * 10, c: 2 },
      ...(n < folds.length ? [{ s: 'arrow', x: 20 + (x0 + x1) * 10, y: 20 + (y0 + y1) * 10, r: 20, c: 3, a: FOLDS[folds[n]!].a } as Mark] : holes.map(hole))
    ]
  }
  const shift = (cells: Cell[]) => cells.map((cell, i): Cell => i ? cell : pick(random, all))
  const wrong = [open(slide), holes, ...(level === 3 ? [open(mirror, [folds[0]!]), open(mirror, [folds[1]!])] : []), ...Array.from({ length: 12 }, () => shift(right))]
  const key = (cells: Cell[]) => JSON.stringify(sheet(cells))
  const figure: Figure = { kind: 'tiles', cols: folds.length + 1, tiles: [...folds.map((_, i) => part(i)), part(folds.length)] }
  return {
    ask: `Fold the paper${level === 3 ? ' twice' : ''} and punch ${holes.length > 1 ? 'two holes' : 'a hole'}. What do you see when you open it?`,
    figure,
    ...choices(random, sheet(right), wrong.filter(cells => key(cells) !== key(right)).map(sheet), level === 3 ? 6 : 4),
    why: `Open it and every hole gets a mirror image on the other side of the fold${level === 3 ? ', once for each fold' : ''}.`
  }
}

export function space(random: Random, level: Level): Draft {
  return pick(random, level === 1 ? [turn, cubes] : [turn, cubes, net, punch])(random, level)
}
export { cubes, net, punch, turn }
