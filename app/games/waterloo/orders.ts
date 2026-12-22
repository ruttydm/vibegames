import { H, MOVE, size, W, type Order, type Regiment } from './engine'

/** A spot for one regiment, and which way to face there. */
export interface Place { id: number; x: number; y: number; fx: number; fy: number }

const keep = (value: number, most: number) => Math.min(most - 24, Math.max(24, value))
export const marchTo = (places: Place[]): Order[] =>
  places.map(({ id, x, y, fx, fy }) => [MOVE, id, Math.round(keep(x, W)), Math.round(keep(y, H)), Math.round(fx * 100), Math.round(fy * 100)])

/** Everyone moves as far, so the group keeps its shape. They face where they go, but never turn their back on the enemy. */
export function together(group: Regiment[], x: number, y: number): Place[] {
  const cx = group.reduce((sum, r) => sum + r.x, 0) / group.length, cy = group.reduce((sum, r) => sum + r.y, 0) / group.length
  const dx = x - cx, dy = y - cy, far = Math.hypot(dx, dy) || 1
  return group.map((r) => {
    const on = r.side ? 1 : -1, ahead = dy / far * on > 0.3
    return { id: r.id, x: r.x + dx, y: r.y + dy, fx: ahead ? dx / far : 0, fy: ahead ? dy / far : on }
  })
}

/** Side by side along a drawn line, in more rows when it is too short. Drawn from left to right they look ahead. */
export function lineUp(group: Regiment[], ax: number, ay: number, bx: number, by: number): Place[] {
  const dx = bx - ax, dy = by - ay, length = Math.hypot(dx, dy) || 1, ux = dx / length, uy = dy / length
  const wide = (r: Regiment) => size({ ...r, shape: 0 })[0] + 10
  const sorted = [...group].sort((a, b) => (a.x * ux + a.y * uy) - (b.x * ux + b.y * uy))
  const rows: Regiment[][] = [[]]
  let room = length + 40
  // Cannon and horse go behind when there is no room for all.
  for (const r of [...sorted].sort((a, b) => a.kind - b.kind)) {
    if (rows.at(-1)!.length && room < wide(r)) {
      rows.push([])
      room = length + 40
    }
    rows.at(-1)!.push(r)
    room -= wide(r)
  }
  return rows.flatMap((row, back) => {
    const inOrder = sorted.filter(r => row.includes(r)), used = inOrder.reduce((sum, r) => sum + wide(r), 0)
    const extra = Math.max(0, length - used) / inOrder.length
    let at = (length - used) / 2 - (extra * inOrder.length) / 2
    return inOrder.map((r) => {
      const middle = at + (wide(r) + extra) / 2
      at += wide(r) + extra
      return { id: r.id, x: ax + ux * middle - uy * back * 46, y: ay + uy * middle + ux * back * 46, fx: uy, fy: -ux }
    })
  })
}
