import { between, choices, INKS, pick, shuffled, upTo, type Mark, type Random, type Shape, type Tile } from './figures'
import type { Draft, Level } from './question'

// ---- Three by three: every feature of the signs follows its own rule.

type Feature = 'shape' | 'ink' | 'count' | 'size' | 'turn' | 'fill'
type Signs = Record<Feature, number>
/** Places for one, two or three signs on a tile */
const PLACES = [[[50, 50]], [[29, 50], [71, 50]], [[50, 28], [27, 70], [73, 70]]] as const
const PLAIN: Shape[] = ['circle', 'square', 'triangle', 'star', 'diamond', 'cross', 'hexagon']
/** Signs that look different after each quarter turn */
const POINTED: Shape[] = ['moon', 'drop', 'heart', 'triangle']
const NAMES: Record<Feature, string> = { shape: 'sign', ink: 'colour', count: 'number', size: 'size', turn: 'direction', fill: 'print' }

const RULES = {
  across: (_r: number, c: number) => c,
  down: (r: number) => r,
  slide: (r: number, c: number) => (r + c) % 3,
  slip: (r: number, c: number) => (r - c + 3) % 3
}
type Rule = keyof typeof RULES
function explain(feature: Feature, rule: Rule) {
  const name = NAMES[feature]
  if (rule === 'across') return `The ${name} stays the same down a column.`
  if (rule === 'down') return `The ${name} stays the same along a row.`
  return `Every row and every column has each ${name} once.`
}

function matrix(random: Random, level: Level): Draft {
  const plans: [Feature[], Rule[]][] = level === 1
    ? [[['shape', 'count'], ['down', 'across']], [['shape', 'ink'], ['across', 'down']], [['ink', 'size'], ['down', 'across']], [['shape', 'turn'], ['down', 'across']]]
    : level === 2
      ? [[['shape', 'ink'], ['slide', 'down']], [['shape', 'count'], ['slide', 'across']], [['ink', 'turn'], ['slide', 'across']], [['fill', 'shape'], ['slide', 'down']], [['ink', 'size'], ['slip', 'across']]]
      : [[['shape', 'ink', 'count'], ['slide', 'slip', 'across']], [['shape', 'fill', 'size'], ['slide', 'slip', 'down']], [['ink', 'turn', 'count'], ['slip', 'across', 'slide']], [['shape', 'ink', 'fill'], ['slip', 'slide', 'down']]]
  const [features, rules] = pick(random, plans)
  const turns = features.includes('turn')
  const shapes = shuffled(random, turns ? POINTED : PLAIN), inks = shuffled(random, features.includes('fill') ? [0, 1, 3] : [0, 1, 2, 3])
  const still: Signs = { shape: 0, ink: 0, count: 0, size: 2, turn: 0, fill: 0 }
  const at = (r: number, c: number) => {
    const signs = { ...still }
    features.forEach((feature, i) => {
      signs[feature] = RULES[rules[i]!](r, c)
    })
    return signs
  }
  const print = ({ shape, ink, count, size, turn, fill }: Signs): Tile => PLACES[count]!.map(([x, y]): Mark => ({
    s: shapes[shape]!, c: inks[ink]!, x, y, r: count ? 19 : [14, 23, 33][size]!,
    ...(turn && { a: turn * 90 }), ...(fill && { f: fill as 1 | 2 })
  }))
  const right = at(2, 2)
  // Wrong answers miss one rule, or two.
  const slips: Signs[] = features.flatMap(feature => [1, 2].map(by => ({ ...right, [feature]: (right[feature] + by) % 3 })))
  const worse = slips.flatMap(slip => features.map(feature => ({ ...slip, [feature]: (slip[feature] + 1 + upTo(random, 2)) % 3 })))
  const tiles = Array.from({ length: 9 }, (_, i) => i === 8 ? null : print(at(Math.floor(i / 3), i % 3)))
  return {
    ask: 'Which tile completes the pattern?',
    figure: { kind: 'tiles', cols: 3, tiles },
    ...choices(random, print(right), [...shuffled(random, slips), ...shuffled(random, worse)].map(print), 6),
    why: features.map((feature, i) => explain(feature, rules[i]!)).join(' ')
  }
}

// ---- Two tiles laid on top of each other

/** Lines on a tile: three across, three down and the two diagonals */
const LINES: Mark[] = [20, 50, 80].flatMap((at): Mark[] => [{ s: 'bar', x: 50, y: at, r: 30, c: 3 }, { s: 'bar', x: at, y: 50, r: 30, c: 3, a: 90 }])
LINES.push({ s: 'bar', x: 50, y: 50, r: 42, c: 3, a: 45 }, { s: 'bar', x: 50, y: 50, r: 42, c: 3, a: -45 })

function overlay(random: Random, level: Level): Draft {
  const vanish = level === 3, ink = upTo(random, 2)
  const print = (lines: number): Tile => LINES.filter((_, i) => lines >> i & 1).map(line => ({ ...line, c: ink }))
  const join = (a: number, b: number) => vanish ? a ^ b : a | b
  const some = (n: number) => shuffled(random, [0, 1, 2, 3, 4, 5, 6, 7]).slice(0, n).reduce((sum, i) => sum | 1 << i, 0)
  const rows: [number, number][] = []
  while (rows.length < 3) {
    const a = some(between(random, 2, 3)), b = some(between(random, 2, 3))
    // Every row shows a line that both tiles have, so the rule is there to see.
    if (vanish ? a & b && (a ^ b) : a !== b && (a | b) !== a && (a | b) !== b) rows.push([a, b])
  }
  const [a, b] = rows[2]!, right = join(a, b)
  const wrong = [vanish ? a | b : a ^ b, a & b, a & ~b, b & ~a, a, b, ...Array.from({ length: 16 }, () => right ^ 1 << upTo(random, 8))].filter(Boolean)
  return {
    ask: 'Which tile completes the pattern?',
    figure: { kind: 'tiles', cols: 3, tiles: rows.flatMap(([a, b], r) => [print(a), print(b), r === 2 ? null : print(join(a, b))]) },
    ...choices(random, print(right), shuffled(random, [...new Set(wrong)]).map(print), 6),
    why: vanish ? 'Lay the first two tiles of a row on top of each other. Lines that appear twice vanish.' : 'The third tile of a row is the first two laid on top of each other.'
  }
}

// ---- Dots that walk around the edge

const RING = [[20, 20], [50, 20], [80, 20], [80, 50], [80, 80], [50, 80], [20, 80], [20, 50]] as const

function walk(random: Random, level: Level): Draft {
  const walkers = level
  for (;;) {
    const inks = shuffled(random, [0, 1, 3]).slice(0, walkers)
    const moves = inks.map(() => ({ from: upTo(random, 8), step: pick(random, level === 1 ? [1, 2, -1] : [1, 2, 3, -1, -2, -3]) }))
    const places = (t: number) => moves.map(({ from, step }) => (from + step * t + 80) % 8)
    const print = (spots: number[]): Tile => [{ s: 'grid', x: 50, y: 50, r: 45, c: 3 }, ...spots.map((spot, i): Mark => ({ s: 'circle', c: inks[i]!, x: RING[spot]![0], y: RING[spot]![1], r: 11 }))]
    const frames = [0, 1, 2, 3, 4].map(places)
    // Two dots never meet, and no two walk the same way.
    if (frames.some(spots => new Set(spots).size < walkers) || new Set(moves.map(({ step }) => step)).size < walkers) continue
    const right = frames[4]!, wrong: number[][] = []
    for (let i = 0; i < 40; i++) {
      const spots = right.map(spot => random() < 0.6 ? (spot + pick(random, [1, -1, 2, -2, 4]) + 8) % 8 : spot)
      if (new Set(spots).size === walkers) wrong.push(spots)
    }
    return {
      ask: 'Which tile comes next?',
      figure: { kind: 'tiles', cols: 5, tiles: [...frames.slice(0, 4).map(print), null] },
      ...choices(random, print(right), wrong.map(print), 6),
      why: moves.map(({ step }, i) => `The ${INKS[inks[i]!]} dot moves ${Math.abs(step)} ${Math.abs(step) === 1 ? 'place' : 'places'} ${step > 0 ? 'clockwise' : 'anticlockwise'}.`).join(' ')
    }
  }
}

export function patterns(random: Random, level: Level): Draft {
  return pick(random, level === 1 ? [matrix, matrix, walk] : level === 2 ? [matrix, matrix, overlay, walk] : [matrix, matrix, overlay, walk])(random, level)
}
