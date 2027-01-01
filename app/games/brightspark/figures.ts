/** The printed signs that the puzzles are made of. Places run from 0 to 100 on a square tile. */
export const SHAPES = ['circle', 'square', 'triangle', 'star', 'diamond', 'cross', 'moon', 'drop', 'hexagon', 'heart'] as const
export type Shape = typeof SHAPES[number]
/** Red, blue, yellow and black stay apart for colour-blind eyes too. */
export const INKS = ['red', 'blue', 'yellow', 'black'] as const

export interface Mark {
  s: Shape | 'bar' | 'rect' | 'grid' | 'arrow'
  x: number
  y: number
  /** Half the size of a sign, or half the length of a bar */
  r: number
  /** An ink; -1 is the paper itself */
  c: number
  /** Turned, in degrees */
  a?: number
  /** 1: only the outline, 2: striped, 3: a dashed outline */
  f?: 1 | 2 | 3
  /** Half the height of a rect */
  h?: number
}
export type Tile = Mark[]
export type Option = string | Tile

export type Figure =
  /** Tiles in rows; null is the question mark, an empty tile a blank. */
  | { kind: 'tiles'; cols: number; tiles: (Tile | null)[] }
  /** Numbers in a row */
  | { kind: 'series'; terms: (string | null)[] }
  /** Sums with signs for numbers */
  | { kind: 'sums'; rows: Option[][] }
  /** Bricks, top row first; null is the question mark, '' a brick without a number. */
  | { kind: 'bricks'; rows: (string | null)[][] }
  /** Stacks of cubes, the back corner first */
  | { kind: 'cubes'; stacks: number[][] }
  | { kind: 'net'; cells: { x: number; y: number; tile: Tile }[] }
  | { kind: 'word'; text: string }

export type Random = () => number
export const upTo = (random: Random, n: number) => Math.floor(random() * n)
/** A whole number from min to max, both included */
export const between = (random: Random, min: number, max: number) => min + upTo(random, max - min + 1)
export const pick = <T>(random: Random, list: readonly T[]) => list[upTo(random, list.length)]!
export function shuffled<T>(random: Random, list: readonly T[]) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = upTo(random, i + 1)
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}
export const draw = <T>(random: Random, list: readonly T[], n: number) => shuffled(random, list).slice(0, n)

export const sign = (s: Shape, c: number, r = 30, more: Partial<Mark> = {}): Mark => ({ s, c, x: 50, y: 50, r, ...more })
const label = (option: Option) => JSON.stringify(option)

/** The right answer among wrong ones, in a random order. Wrong ones that look the same count once. */
export function choices(random: Random, right: Option, wrong: Option[], count: number) {
  const seen = new Set([label(right)]), others: Option[] = []
  for (const option of wrong) {
    if (others.length === count - 1) break
    if (seen.has(label(option))) continue
    seen.add(label(option))
    others.push(option)
  }
  const options = shuffled(random, [right, ...others])
  return { options, answer: options.indexOf(right) }
}
/** Numbers close to the right one, for the other answers */
export function near(random: Random, right: number, tempting: number[], count = 6) {
  const wrong = [...shuffled(random, tempting)], step = right > 60 ? 10 : right > 20 ? 5 : 3
  wrong.push(...shuffled(random, [right + 1, right - 1, right + 2, right - 2, right + step, right - step, right + 4, right - 4, right + 6, right + 7]))
  return choices(random, String(right), wrong.filter(n => Number.isInteger(n) && n >= 0).map(String), count)
}

const names = { f1: 'outlined ', f2: 'striped ', f3: '' } as Record<string, string>
/** What a tile shows, for a screen reader */
export function describe(tile: Tile) {
  const parts = new Map<string, number>()
  for (const { s, c, f } of tile) {
    if (s === 'grid' || s === 'rect' || c < 0) continue
    const name = `${names['f' + f] ?? ''}${INKS[c]} ${s}`
    parts.set(name, (parts.get(name) ?? 0) + 1)
  }
  return [...parts].map(([name, n]) => n > 1 ? `${n} × ${name}` : name).join(', ') || 'empty'
}
