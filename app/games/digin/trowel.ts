import type { Dig } from './engine'
import { facing, far, floor } from './math'
import { P, PARTS, STUFF, W } from './rules'
import type { Draft } from './view'

/** Take something down, instead of building it */
export const RAZE = -1
const LINES = new Set(['rake', 'cans', 'jaws', 'mine', 'hot', 'trapdoor'])
/** You draw these as a line; of the others you put down one at a time. */
export const isLine = (part: number) => part === RAZE || (PARTS[part]!.tab === 'dig' || (PARTS[part]!.tab === 'wall' && part !== P.hatch) || LINES.has(PARTS[part]!.id))
/** These look somewhere: press where they go, and pull. */
export const aims = (part: number) => part === P.nest || part === P.log || part === P.spring

/** A line or a place that somebody is drawing on the ground. */
export class Trowel {
  cells: number[] = []
  private dir = -1
  constructor(private readonly game: Dig, readonly part: number, x: number, y: number) {
    this.cells = [game.at(x, y)]
  }
  /** The finger or the mouse is here now. */
  to(x: number, y: number) {
    const { game, part } = this, last = this.cells.at(-1)!, next = game.at(x, y)
    if (aims(part)) {
      const dx = x - last % W - 0.5, dy = y - floor(last / W) - 0.5
      if (far(dx, dy) > 0.8) this.dir = facing(dx, dy)
      return
    }
    if (!isLine(part)) {
      this.cells = [next]
      return
    }
    // One step at a time, never across a corner, so there is no gap to walk through.
    let [cx, cy] = [last % W, floor(last / W)]
    const tx = next % W, ty = floor(next / W)
    for (let n = 0; n < 200 && (cx !== tx || cy !== ty); n++) {
      if (Math.abs(tx - cx) >= Math.abs(ty - cy)) cx += Math.sign(tx - cx)
      else cy += Math.sign(ty - cy)
      const i = cy * W + cx, back = this.cells.lastIndexOf(i)
      // Going back a little takes the end away again.
      if (back >= 0 && back >= this.cells.length - 3) this.cells.length = back + 1
      else if (back < 0 && this.cells.length < 120) this.cells.push(i)
    }
  }
  draft(): Draft {
    return draft(this.game, this.part, this.cells, this.dir)
  }
}

/** Away from the closest lamp: that is where they come from. */
const outwards = (game: Dig, i: number) => {
  let best = 0, close = Infinity
  for (const t of game.things) if (game.kind[t] === P.lamp && t !== i) {
    const dx = i % W - t % W, dy = floor(i / W) - floor(t / W), d = far(dx, dy)
    if (d < close) [close, best] = [d, facing(dx, dy)]
  }
  return best
}
export function draft(game: Dig, part: number, cells: number[], dir = -1): Draft {
  if (part === RAZE) return { part, dir: 0, cells, ok: cells.map(i => !!game.plan[i] || (!!game.kind[i] && !!game.lit[i])), raze: true }
  const left = [...game.stock], cost = game.price(part)
  const ok = cells.map((i) => {
    if (game.refusal(i, part) || cost.some((n, s) => left[s]! < n)) return false
    cost.forEach((n, s) => void (left[s]! -= n))
    return true
  })
  return { part, dir: aims(part) ? dir < 0 ? outwards(game, cells[0]!) : dir : 0, cells, ok }
}
/** Why it can't be there, or what there isn't enough of. Nothing when all is well. */
export function complaint(game: Dig, { part, cells, ok, raze }: Draft): string {
  if (ok.every(Boolean)) return ''
  if (raze) return ok.some(Boolean) ? '' : 'Nothing of yours stands here.'
  const why = cells.map((i, n) => ok[n] ? undefined : game.refusal(i, part)), short = game.price(part).findIndex((n, s) => game.stock[s]! < n * ok.filter(Boolean).length + n)
  if (why.every((one, n) => ok[n] || !one)) return short < 0 ? '' : ok.some(Boolean) ? `There is only ${STUFF[short]} for ${ok.filter(Boolean).length}.` : `Not enough ${STUFF[short]}.`
  return ok.some(Boolean) ? '' : why.find(Boolean) ?? ''
}
