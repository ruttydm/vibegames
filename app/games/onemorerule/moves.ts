/** The board and everything that can happen on it. The laws in force decide how a piece moves. */
export type Type = 'pawn' | 'rook' | 'king' | 'knight' | 'bishop' | 'queen' | 'cannon' | 'archer' | 'bomb' | 'cow'
export type Side = 0 | 1
/** Side 2 is nobody's: the cow. */
export interface Piece { id: number; side: 0 | 1 | 2; type: Type }
export interface Move { from: number; to: number }
export interface Position {
  cells: (Piece | null)[]
  turn: Side
  /** Full rounds played: both sides moved */
  round: number
  /** The piece each side moved last */
  last: [number, number]
}
export interface Laws {
  big: boolean
  crown: boolean
  sidestep: boolean
  crooked: boolean
  sprint: boolean
  around: boolean
  encore: boolean
  copy: boolean
  hunger: boolean
  belt: boolean
  water: number[]
  doors: number[]
  /** Whose moves a piece makes */
  like: Record<Type, Type>
  /** The help that is still there */
  dots: boolean
  warn: boolean
  book: boolean
  masked: boolean
  soot: boolean
}

export const SIZE = 8
/** The rows the belt runs through; water and tunnels stay out of them. */
export const BELT = [3, 4] as const
export const at = (x: number, y: number) => y * SIZE + x
export const column = (cell: number) => cell % SIZE
export const row = (cell: number) => cell >> 3
export const edge = (laws: Laws) => laws.big ? [0, 7] as const : [1, 6] as const
export const inside = (cell: number, laws: Laws) => {
  const [low, high] = edge(laws), x = column(cell), y = row(cell)
  return x >= low && x <= high && y >= low && y <= high
}
/** White walks up, black walks down. */
export const ahead = (side: 0 | 1 | 2) => side === 0 ? -1 : 1
export const home = (side: Side, laws: Laws) => edge(laws)[side === 0 ? 1 : 0]

const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const
const DIAGONAL = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const
const ALL = [...STRAIGHT, ...DIAGONAL] as const
const JUMPS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]] as const

/** The square this many steps away, or -1 beyond the edge. */
function beside(cell: number, dx: number, dy: number, laws: Laws) {
  const [low, high] = edge(laws), y = row(cell) + dy
  let x = column(cell) + dx
  if (y < low || y > high) return -1
  if (laws.around) x = low + (x - low + 2 * (high - low + 1)) % (high - low + 1)
  return x < low || x > high ? -1 : at(x, y)
}

/** Where this piece can go by its own moves, whatever the rules about turns say. */
export function reach({ cells }: Position, from: number, laws: Laws): number[] {
  const piece = cells[from], out: number[] = []
  if (!piece || piece.side === 2) return out
  const foe = 1 - piece.side
  const dry = (cell: number) => cell >= 0 && !laws.water.includes(cell)
  const walk = (dx: number, dy: number, takes = true) => {
    const cell = beside(from, dx, dy, laws)
    if (dry(cell) && (!cells[cell] || (takes && cells[cell]!.side === foe))) out.push(cell)
    return dry(cell) && !cells[cell]
  }
  const take = (dx: number, dy: number) => {
    const cell = beside(from, dx, dy, laws)
    if (dry(cell) && cells[cell]?.side === foe) out.push(cell)
  }
  const slide = (directions: readonly (readonly [number, number])[], far: number = SIZE) => {
    for (const [dx, dy] of directions) {
      let cell = from
      for (let step = 0; step < far; step++) {
        cell = beside(cell, dx, dy, laws)
        if (!dry(cell) || cell === from) break
        const there = cells[cell]
        if (!there || there.side === foe) out.push(cell)
        if (there) break
      }
    }
  }
  switch (laws.like[piece.type]) {
    case 'pawn': {
      const f = ahead(piece.side)
      if (laws.crooked) {
        walk(-1, f, false)
        walk(1, f, false)
        take(0, f)
      } else {
        walk(0, f, false)
        take(-1, f)
        take(1, f)
      }
      if (laws.sidestep) {
        walk(-1, 0, false)
        walk(1, 0, false)
      }
      break
    }
    case 'rook': slide(STRAIGHT); break
    case 'bishop': slide(DIAGONAL); break
    case 'queen': slide(ALL); break
    case 'king': slide(ALL, laws.sprint ? 2 : 1); break
    case 'knight': for (const [dx, dy] of JUMPS) walk(dx, dy); break
    case 'bomb': for (const [dx, dy] of ALL) walk(dx, dy, false); break
    case 'archer':
      for (const [dx, dy] of ALL) {
        walk(dx, dy, false)
        take(2 * dx, 2 * dy)
      }
      break
    case 'cannon':
      for (const [dx, dy] of STRAIGHT) {
        let cell = from, over = false
        for (let step = 0; step < SIZE; step++) {
          cell = beside(cell, dx, dy, laws)
          if (!dry(cell) || cell === from) break
          const there = cells[cell]
          if (!over) {
            if (there) over = true
            else out.push(cell)
          } else if (there) {
            if (there.side === foe) out.push(cell)
            break
          }
        }
      }
  }
  // Round the back, two ways can lead to the same square.
  return laws.around ? [...new Set(out)] : out
}

/** Every move the side to play may make. */
export function moves(position: Position, laws: Laws): Move[] {
  const { cells, turn, last } = position, all: Move[] = []
  let takes = false
  for (let from = 0; from < cells.length; from++) {
    const piece = cells[from]
    if (piece?.side !== turn || (laws.encore && piece.id === last[turn])) continue
    for (const to of reach(position, from, laws)) {
      all.push({ from, to })
      if (cells[to]) takes = true
    }
  }
  return laws.hunger && takes ? all.filter(({ to }) => cells[to]) : all
}

const isArcher = (piece: Piece, laws: Laws) => laws.like[piece.type] === 'archer'

/** What the board looks like after the turn: the move, and the belt and the cow once both sides have moved. */
export function play(position: Position, { from, to }: Move, laws: Laws): Position {
  const cells = position.cells.slice(), mover = cells[from]!, victim = cells[to], { turn } = position
  const shot = !!victim && isArcher(mover, laws)
  let piece: Piece | null = mover
  if (victim && laws.copy && mover.type !== 'king' && victim.type !== 'king') piece = { ...mover, type: victim.type }
  cells[from] = shot ? piece : null
  let stands = to
  if (!victim && laws.doors.includes(to)) {
    const other = laws.doors[0] === to ? laws.doors[1]! : laws.doors[0]!
    if (!cells[other]) stands = other
  }
  if (shot) cells[to] = null
  else cells[stands] = piece
  if (victim?.type === 'bomb') {
    cells[to] = null
    for (const [dx, dy] of ALL) {
      const near = beside(to, dx, dy, laws)
      if (near >= 0 && cells[near]?.type !== 'cow') cells[near] = null
    }
  }
  // An archer stays where it stood, also when it just became a pawn.
  const spot = shot ? from : stands, landed = cells[spot]
  if (laws.crown && landed?.type === 'pawn' && row(spot) === home((1 - turn) as Side, laws)) cells[spot] = { ...landed, type: 'queen' }
  return pass({ ...position, cells, last: turn === 0 ? [mover.id, position.last[1]] : [position.last[0], mover.id] }, laws)
}

/** The turn goes to the other side. */
export function pass(position: Position, laws: Laws): Position {
  if (position.turn === 0) return { ...position, turn: 1 }
  const cells = position.cells.slice()
  if (laws.belt) {
    BELT.forEach((y, i) => {
      for (let x = 0; x < SIZE; x++) cells[at((x + (i ? SIZE - 1 : 1)) % SIZE, y)] = position.cells[at(x, y)]!
    })
  }
  const cow = cells.findIndex(piece => piece?.type === 'cow')
  if (cow >= 0) {
    const next = (cow + SIZE) % cells.length
    if (!cells[next] && !laws.water.includes(next)) {
      cells[next] = cells[cow]!
      cells[cow] = null
    }
  }
  return { ...position, cells, turn: 0, round: position.round + 1 }
}

/** A turn without a move. The piece that moved before it may move again, or a lone king would stand still forever under "no encores". */
export const skip = (position: Position, laws: Laws) => pass({ ...position, last: position.turn ? [position.last[0], -1] : [-1, position.last[1]] }, laws)

export const hasKing = (position: Position, side: Side) => position.cells.some(piece => piece?.side === side && piece.type === 'king')
/** Could the other side end it now, if this side did nothing? */
export function inDanger(position: Position, side: Side, laws: Laws) {
  const foe = (1 - side) as Side, seen = { ...position, turn: foe }
  return moves(seen, laws).some(move => !hasKing(play(seen, move, laws), side))
}
