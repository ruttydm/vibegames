/** Pointy-top hexes in rows of 4-5-4-5... mirrored left to right so neither seat has better ground. */
export const ROWS = [4, 5, 4, 5] as const
export const CELLS = ROWS.flatMap((n, row) =>
  Array.from({ length: n }, (_, col) => ({ row, col, x: (col - (n - 1) / 2) * Math.sqrt(3), y: (row - 1.5) * 1.5 })),
)
export const NEIGHBOURS: number[][] = CELLS.map((a) =>
  CELLS.flatMap((b, j) => {
    const d = Math.hypot(a.x - b.x, a.y - b.y)
    return d > 0.1 && d < 1.8 ? [j] : []
  }),
)
/** Starting cells: left and right end of the second row. */
export const HOME: [number, number] = [ROWS[0], ROWS[0] + ROWS[1] - 1]

export function distance(from: number, to: number): number {
  const seen = new Map([[from, 0]])
  const queue = [from]
  for (const at of queue) {
    if (at === to) return seen.get(at)!
    for (const n of NEIGHBOURS[at]!) if (!seen.has(n)) { seen.set(n, seen.get(at)! + 1); queue.push(n) }
  }
  return Infinity
}
