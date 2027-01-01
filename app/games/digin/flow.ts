import { H, N, W } from './rules'

/** Farther than this is nowhere. Fits in sixteen bits, so a field is small to send. */
export const NOWHERE = 65535
const SPAN = 1024
const head = new Int32Array(SPAN), next = new Int32Array(N), last = new Int32Array(N), done = new Uint8Array(N)

/**
 * From every cell the ticks it takes to the nearest goal. `cost` is for stepping into a cell, always from 1 to 1000; 0 is never.
 * Buckets instead of a sorted heap: whole numbers, and the same order in every browser.
 */
export function flow(field: Uint16Array, cost: Uint16Array, goals: readonly (readonly [cell: number, start: number])[]) {
  field.fill(NOWHERE)
  head.fill(-1)
  done.fill(0)
  let left = 0, at = 0
  const push = (i: number, d: number) => {
    const b = d & SPAN - 1, first = head[b]!
    field[i] = d
    next[i] = first
    last[i] = -1
    if (first >= 0) last[first] = i
    head[b] = i
    left++
  }
  const pull = (i: number) => {
    const before = last[i]!, after = next[i]!
    if (before >= 0) next[before] = after
    else head[field[i]! & SPAN - 1] = after
    if (after >= 0) last[after] = before
    left--
  }
  for (const [cell, start] of goals) {
    if (start >= field[cell]!) continue
    if (field[cell] !== NOWHERE) pull(cell)
    push(cell, start)
  }
  while (left > 0) {
    const i = head[at & SPAN - 1]!
    if (i < 0) {
      at++
      continue
    }
    const d = field[i]!
    pull(i)
    done[i] = 1
    const x = i % W
    for (let q = 0; q < 4; q++) {
      if (q === 0 ? x === W - 1 : q === 1 ? x === 0 : q === 2 ? i >= N - W : i < W) continue
      const j = q === 0 ? i + 1 : q === 1 ? i - 1 : q === 2 ? i + W : i - W, price = cost[j]!
      if (!price || done[j]) continue
      const e = d + price
      if (e >= field[j]!) continue
      if (field[j] !== NOWHERE) pull(j)
      push(j, e)
    }
  }
}
export const inside = (x: number, y: number) => x >= 1 && y >= 1 && x < W - 1 && y < H - 1
