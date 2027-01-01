import { ahead, hasKing, moves, play, row, skip, type Laws, type Move, type Position, type Side, type Type } from './moves'
import { FORGETTABLE, lawsOf, type Played } from './rules'

export const LEVELS = [
  { name: 'Forgetful', depth: 2, slips: 0.55, wild: 0.8 },
  { name: 'Sharp', depth: 2, slips: 0.16, wild: 0.25 },
  { name: 'Elephant', depth: 3, slips: 0.05, wild: 0.05 }
] as const

const WORTH: Record<Type, number> = { pawn: 1, knight: 3, bishop: 3.2, archer: 3, cannon: 4, rook: 5, queen: 9, king: 1000, bomb: 2, cow: 0 }
/** Positions it looks at per move. The server plays for everybody, so a turn must stay short. */
const BUDGET = 6000

/** The rules now, and the ones after the next card */
export interface Outlook { laws: Laws; next?: Laws; change: number; drowning: number[] }

function judge({ cells, turn, round }: Position, { drowning, change }: Outlook) {
  let sum = 0
  for (let cell = 0; cell < cells.length; cell++) {
    const piece = cells[cell]
    if (!piece || piece.side === 2) continue
    const middle = 3.5 - Math.abs(row(cell) - 3.5)
    let worth = WORTH[piece.type]
    if (piece.type === 'pawn') worth += 0.06 * (ahead(piece.side) < 0 ? 7 - row(cell) : row(cell))
    else if (piece.type !== 'king') worth += 0.05 * middle
    if (round < change && drowning.includes(cell)) worth *= 0.4
    sum += piece.side === turn ? worth : -worth
  }
  return sum
}

export function think(position: Position, outlook: Outlook, depth: number, random: () => number, wild = 0) {
  let looked = 0
  const lawsFor = ({ round }: Position) => outlook.next && round >= outlook.change ? outlook.next : outlook.laws
  const order = ({ cells }: Position, list: Move[]) => list
    .map(move => ({ move, key: cells[move.to] ? WORTH[cells[move.to]!.type] * 10 - WORTH[cells[move.from]!.type] : 0 }))
    .sort((a, b) => b.key - a.key).map(({ move }) => move)
  function search(position: Position, depth: number, low: number, high: number): number {
    if (!hasKing(position, position.turn)) return -5000 - depth
    if (!hasKing(position, (1 - position.turn) as Side)) return 5000 + depth
    if (depth <= 0 || looked > BUDGET) return judge(position, outlook)
    const laws = lawsFor(position), all = moves(position, laws)
    if (!all.length) return -search(skip(position, laws), depth - 1, -high, -low)
    for (const move of order(position, all)) {
      looked++
      const score = -search(play(position, move, laws), depth - 1, -high, -low)
      if (score >= high) return high
      if (score > low) low = score
    }
    return low
  }
  const laws = lawsFor(position)
  let best: Move | undefined, top = -Infinity
  for (const move of order(position, moves(position, laws))) {
    looked++
    // A little noise, so that no two games are the same.
    const score = -search(play(position, move, laws), depth - 1, -Infinity, Infinity) + random() * (0.15 + wild * 2)
    if (score > top) {
      top = score
      best = move
    }
  }
  return best
}

/** How likely somebody is to lose track with this many rules on the table */
export const strain = (rules: number) => (rules / 23) ** 2

/** A move somebody would try who has forgotten one rule, or who is who behind the masks. */
export function blunder(position: Position, played: Played[], laws: Laws, random: () => number): Move | undefined {
  const right = new Set(moves(position, laws).map(({ from, to }) => from * 64 + to))
  const known = played.filter(({ id }) => FORGETTABLE.includes(id))
  let seen = position, believed = laws
  if (laws.masked && random() < 0.6) {
    const own = position.cells.flatMap((piece, cell) => piece?.side === position.turn ? [cell] : [])
    const a = own[Math.floor(random() * own.length)], b = own[Math.floor(random() * own.length)]
    if (a === undefined || b === undefined) return
    const cells = position.cells.slice()
    cells[a] = { ...cells[a]!, type: position.cells[b]!.type }
    cells[b] = { ...cells[b]!, type: position.cells[a]!.type }
    seen = { ...position, cells }
  } else {
    const lost = known[Math.floor(random() * known.length)]
    if (!lost) return
    believed = lawsOf(played.filter(card => card !== lost))
  }
  const wrong = moves(seen, believed).filter(({ from, to }) => !right.has(from * 64 + to))
  const greedy = wrong.filter(({ to }) => position.cells[to])
  const pool = greedy.length ? greedy : wrong
  return pool[Math.floor(random() * pool.length)]
}
