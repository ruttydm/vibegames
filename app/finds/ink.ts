/**
 * How every find is drawn: flat inks with an ink outline, one darker tone for the shade (the `2` of each ink) and a glint of paper.
 * A find fills a box from -50 to 50 around (0, 0), stands on about y = 45, and has to be clear at 48 pixels.
 */
export const INK = '#151a2e', PAPER = '#fdfaf0', RED = '#d92b1e', RED2 = '#9c1713', SUN = '#ffcf21', SUN2 = '#d99a00'
export const WOOD = '#a8642f', WOOD2 = '#7a4320', STRAW = '#eec88c', STRAW2 = '#c9985a', GREEN = '#1f9a55', GREEN2 = '#0f6a3a'
export const BLUE = '#2f74b5', BLUE2 = '#14508c', SKY = '#a5cdea', SKY2 = '#6ba3cf', PINK = '#ff8fc0', PINK2 = '#d95a94'
export const STEEL = '#c3cbdc', STEEL2 = '#8a94b4', IRON = '#4b5580', IRON2 = '#323a5e', ORANGE = '#f58220', ORANGE2 = '#c25c0c'
export const VIOLET = '#7b4fd0', VIOLET2 = '#5630a0', MINT = '#7fd8be', MINT2 = '#3fa78a', OLIVE = '#7d8a45', OLIVE2 = '#5a6430'
export const LEAF = '#8ed04b', SKIN = '#f2b58a', LEATHER = '#c97f4a', LEATHER2 = '#562b12'
export const INKS = [INK, PAPER, RED, RED2, SUN, SUN2, WOOD, WOOD2, STRAW, STRAW2, GREEN, GREEN2, BLUE, BLUE2, SKY, SKY2, PINK, PINK2, STEEL, STEEL2, IRON, IRON2, ORANGE, ORANGE2, VIOLET, VIOLET2, MINT, MINT2, OLIVE, OLIVE2, LEAF, SKIN, LEATHER, LEATHER2]

/** A shape with an outline */
export const shape = (d: string, ink: string, w = 3.5) => `<path d="${d}" fill="${ink}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`
/** The same with holes in it */
export const ring = (d: string, ink: string, w = 3.5) => shape(d, ink, w).replace('<path', '<path fill-rule="evenodd"')
/** A shape without an outline: shade, glint, pattern */
export const flat = (d: string, ink: string) => `<path d="${d}" fill="${ink}"/>`
export const line = (d: string, ink = INK, w = 3.5, dash = '') => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"${dash && ` stroke-dasharray="${dash}"`}/>`
/** A thick line with an outline: a tail, an arm, a hose */
export const tube = (d: string, ink: string, w = 8) => line(d, INK, w + 7) + line(d, ink, w)
export const oval = (x: number, y: number, rx: number, ry: number, ink: string, w = 3.5) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${ink}" stroke="${INK}" stroke-width="${w}"/>`
export const dot = (x: number, y: number, rx: number, ry: number, ink: string) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${ink}"/>`
export const box = (x: number, y: number, w: number, h: number, ink: string, round = 0, edge = 3.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${round}" fill="${ink}" stroke="${INK}" stroke-width="${edge}" stroke-linejoin="round"/>`
export const bar = (x: number, y: number, w: number, h: number, ink: string, round = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${round ? ` rx="${round}"` : ''} fill="${ink}"/>`
export const put = (transform: string, ...inside: string[]) => `<g transform="${transform}">${inside.join('')}</g>`
export const eye = (x: number, y: number, size = 4, look = 1) => dot(x, y, size, +(size * 1.15).toFixed(2), PAPER) + dot(x + look, y + 0.4, size / 2, +(size * 0.6).toFixed(2), INK)
export const star = (x: number, y: number, size: number, ink: string, points = 5, inner = 0.45) => flat('M' + Array.from({ length: points * 2 }, (_, i) => {
  const a = i * Math.PI / points - Math.PI / 2, r = i % 2 ? size * inner : size
  return `${(x + Math.cos(a) * r).toFixed(1)} ${(y + Math.sin(a) * r).toFixed(1)}`
}).join('L') + 'Z', ink)
/** As many times as you like */
export const times = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('')
/** Dots spread over a field, the same every time */
export function speckle(n: number, [x0, y0, x1, y1]: [number, number, number, number], ink: string, size = 3, seed = 5) {
  const next = () => (seed = seed * 16807 % 2147483647) / 2147483647
  return times(n, () => {
    const r = +(size * (0.6 + next() * 0.8)).toFixed(1)
    return dot(Math.round(x0 + next() * (x1 - x0)), Math.round(y0 + next() * (y1 - y0)), r, r, ink)
  })
}

/** What moves once a picture is complete. In a find it turns around (x, y); the page does the moving, and not for who asked for less of it. */
export type Move = 'sway' | 'bob' | 'hop' | 'turn' | 'puff' | 'blink' | 'flick'
export const move = (how: Move, x: number, y: number, ...inside: string[]) => `<g class="mv-${how}" style="transform-origin:${x}px ${y}px">${inside.join('')}</g>`

/**
 * What a picture is made of, because finds look like their game: clay for the potatoes, plastic for a board game, pixels, grains that flow,
 * cells that glow, or things that lie on soil. None is flat ink. `scripts/finds-looks.ts` has them, `scripts/finds-bake.ts` applies them.
 * `paint` is a real painting, packed by `scripts/auralis/finds.py`.
 */
export type Look = 'clay' | 'toy' | 'pixel' | 'liquid' | 'glow' | 'soil' | 'paint'

export interface Find {
  /** Kept in the database: never change one */
  id: string
  name: string
  /** One line, dry */
  text: string
  /** Where it goes, for who still misses it: "Rare, on the parapet" */
  place: string
  /** x, y, size and turn in a picture of 960 by 600 */
  at: [number, number, number, number?]
  art: string
  /** The flat shape of its hole, when `art` is baked */
  cut?: string
  /** The whole of it moves in a complete picture */
  move?: Move
}
export interface Picture {
  /** Kept in the database: never change one */
  id: string
  title: string
  /** Games whose boxes go here; none when it belongs to the whole site */
  games: string[]
  /** The page it is shown on */
  ground: string
  /** Not flat ink. Bake it after every change. */
  look?: Look
  on: 'ink' | 'paper'
  /** The ink of a hole, and how strong */
  hole: [string, number]
  back: string
  /** Six common ones, four uncommon, two rare */
  finds: Find[]
}
