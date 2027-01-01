/** Nine squares by nine, counted from the top left. */
export const SIZE = 9
export const CELLS = SIZE * SIZE
export const at = (x: number, y: number) => y * SIZE + x
export const column = (cell: number) => cell % SIZE
export const row = (cell: number) => Math.floor(cell / SIZE)

/** Up, right, down, left */
export type Way = 0 | 1 | 2 | 3
export const WAYS = [0, 1, 2, 3] as const
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]
/** The square next door, or -1 over the edge */
export function beside(cell: number, way: Way) {
  const x = column(cell) + DX[way]!, y = row(cell) + DY[way]!
  return x < 0 || y < 0 || x >= SIZE || y >= SIZE ? -1 : at(x, y)
}

/** Where a snail starts: bottom, left, top or right. It races to the other side. */
export type Side = 0 | 1 | 2 | 3
export const STARTS = [at(4, 8), at(0, 4), at(4, 0), at(8, 4)] as const
export const home = (side: Side, cell: number) => [row(cell) === 0, column(cell) === 8, row(cell) === 8, column(cell) === 0][side]!

export interface Garden {
  name: string
  about: string
  cabbages: number[]
  water: number[]
  boxes: number[]
  /** Ant roads: whoever lands there is carried one square on. */
  ants: Record<number, Way>
  /** Drainpipes: in at one end, out at the other */
  pipes: Record<number, number>
}

/** # cabbage, ~ water, ? matchbox, ^ > v < ants, a to z the two ends of a pipe. A quarter turn gives the same garden, so every side is fair. */
function plant(name: string, about: string, drawing: string): Garden {
  const garden: Garden = { name, about, cabbages: [], water: [], boxes: [], ants: {}, pipes: {} }, ends: Record<string, number> = {}
  const signs = drawing.replace(/\s/g, '')
  if (signs.length !== CELLS) throw new Error(`${name} has ${signs.length} squares`)
  ;[...signs].forEach((sign, cell) => {
    if (sign === '#') garden.cabbages.push(cell)
    else if (sign === '~') garden.water.push(cell)
    else if (sign === '?') garden.boxes.push(cell)
    else if ('^>v<'.includes(sign)) garden.ants[cell] = '^>v<'.indexOf(sign) as Way
    else if (sign !== '.') {
      const other = ends[sign]
      if (other === undefined) ends[sign] = cell
      else {
        garden.pipes[cell] = other
        garden.pipes[other] = cell
      }
    }
  })
  return garden
}

export const GARDENS: Garden[] = [
  plant('The front lawn', 'Freshly mown. Nothing in your way but each other.', `
    . . . . . . . . .
    . . . . . . . . .
    . . ? . . . ? . .
    . . . . . . . . .
    . . . . ? . . . .
    . . . . . . . . .
    . . ? . . . ? . .
    . . . . . . . . .
    . . . . . . . . .`),
  plant('The cabbage patch', 'Nobody crawls through a cabbage. Shells bounce off them.', `
    . . . . . . . . .
    . . . . . . . . .
    . . ? . . # ? . .
    . . # . . . . . .
    . . . . # . . . .
    . . . . . . # . .
    . . ? # . . ? . .
    . . . . . . . . .
    . . . . . . . . .`),
  plant('The pond', 'Snails can’t swim. Runaway shells sink.', `
    . . . . . . . . .
    . . . . . . . . .
    . . . . ? . . . .
    . . . . ~ . . . .
    . . ? ~ ~ ~ ? . .
    . . . . ~ . . . .
    . . . . ? . . . .
    . . . . . . . . .
    . . . . . . . . .`),
  plant('The drainpipes', 'Crawl in at one end and you come out at the other, across the garden.', `
    . . . . . . . . .
    . . . . . . . . .
    . . a . . . b . .
    . . . ? . ? . . .
    . . . . # . . . .
    . . . ? . ? . . .
    . . b . . . a . .
    . . . . . . . . .
    . . . . . . . . .`),
  plant('The ant roundabout', 'Rush hour. Land on an ant road and the ants carry you one square further.', `
    . . . . . . . . .
    . . . . . . . . .
    . . > > > > v . .
    . . ^ ? . ? v . .
    . . ^ . # . v . .
    . . ^ ? . ? v . .
    . . ^ < < < < . .
    . . . . . . . . .
    . . . . . . . . .`)
]
