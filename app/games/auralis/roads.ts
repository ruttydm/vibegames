import type { Chart, Spot } from './content/places'

/** Walking on a painted map: its roads as a net of points, and the shortest way over it. */
export type At = [x: number, y: number]
export interface Net { points: At[]; next: [to: number, far: number][][]; /** The point where each place is */ of: Map<string, number> }
export const far = (a: At, b: At) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** The nearest point on a line between two points, as a part of it */
function along(p: At, a: At, b: At) {
  const x = b[0] - a[0], y = b[1] - a[1], long = x * x + y * y
  return long ? Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / long)) : 0
}
const between = (a: At, b: At, t: number): At => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const round = ([x, y]: At): At => [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000]

/** Roads that touch are joined, and every place gets a short path to the road. */
export function netOf({ ways, places }: Chart): Net {
  const points: At[] = [], next: Net['next'] = [], of: Net['of'] = new Map()
  const add = (at: At) => {
    const same = points.findIndex(other => far(other, at) < 0.006)
    if (same >= 0) return same
    next.push([])
    return points.push(at) - 1
  }
  const link = (a: number, b: number) => {
    if (a === b || next[a]!.some(([to]) => to === b)) return
    const long = far(points[a]!, points[b]!)
    next[a]!.push([b, long])
    next[b]!.push([a, long])
  }
  const cut = (a: number, b: number) => {
    next[a] = next[a]!.filter(([to]) => to !== b)
    next[b] = next[b]!.filter(([to]) => to !== a)
  }
  /** Puts a point on the nearest road and cuts that road in two there. `not`: roads of its own. */
  const onto = (at: At, most: number, not?: Set<number>) => {
    let best: [number, number, number] | undefined, least = most
    for (let a = 0; a < points.length; a++) for (const [b] of next[a]!) if (b > a && !(not?.has(a) && not.has(b))) {
      const t = along(at, points[a]!, points[b]!), d = far(at, between(points[a]!, points[b]!, t))
      if (d < least) [least, best] = [d, [a, b, t]]
    }
    if (!best) return
    const [a, b, t] = best, mid = add(between(points[a]!, points[b]!, t))
    if (mid !== a && mid !== b) {
      cut(a, b)
      link(a, mid)
      link(mid, b)
    }
    return mid
  }
  const lines = ways.map(way => way.map(add))
  for (const line of lines) for (let i = 1; i < line.length; i++) link(line[i - 1]!, line[i]!)
  for (const line of lines) for (const end of [line[0]!, line.at(-1)!]) {
    const on = onto(points[end]!, 0.03, new Set(line))
    if (on !== undefined) link(end, on)
  }
  for (const { id, at } of places) {
    const road = onto(at, 1), here = add(at)
    if (road !== undefined) link(road, here)
    of.set(id, here)
  }
  return { points, next, of }
}
/** The nearest point of the net to where somebody tapped or stands */
export function nearest(net: Net, at: At): { at: At; a: number; b: number } {
  let best = { at: net.points[0]!, a: 0, b: 0 }, least = Infinity
  for (let a = 0; a < net.points.length; a++) for (const [b] of net.next[a]!) if (b > a) {
    const spot = between(net.points[a]!, net.points[b]!, along(at, net.points[a]!, net.points[b]!)), d = far(at, spot)
    if (d < least) [least, best] = [d, { at: spot, a, b }]
  }
  return best
}
/** The way from one place to another, over the roads. It begins where you are. */
export function route(net: Net, from: At, to: At | string): At[] {
  const start = nearest(net, from), end = typeof to === 'string' ? undefined : nearest(net, to), goal = typeof to === 'string' ? net.of.get(to) : undefined
  if (!end && goal === undefined) return [from]
  const size = net.points.length, cost = new Array<number>(size).fill(Infinity), back = new Array<number>(size).fill(-1), open = new Set<number>()
  const reach = (i: number, d: number, by: number) => {
    if (d >= cost[i]!) return
    cost[i] = d
    back[i] = by
    open.add(i)
  }
  reach(start.a, far(start.at, net.points[start.a]!), -1)
  reach(start.b, far(start.at, net.points[start.b]!), -1)
  while (open.size) {
    let i = -1
    for (const one of open) if (i < 0 || cost[one]! < cost[i]!) i = one
    open.delete(i)
    for (const [to, d] of net.next[i]!) reach(to, cost[i]! + d, i)
  }
  const path: At[] = []
  let last = goal ?? -1
  if (end) {
    // On the same piece of road you just walk there.
    if ((start.a === end.a && start.b === end.b)) return tidy([from, start.at, end.at])
    path.push(end.at)
    last = cost[end.a]! + far(end.at, net.points[end.a]!) < cost[end.b]! + far(end.at, net.points[end.b]!) ? end.a : end.b
  }
  for (let i = last; i >= 0; i = back[i]!) path.unshift(net.points[i]!)
  return tidy([from, start.at, ...path])
}
const tidy = (path: At[]) => path.map(round).filter((at, i, all) => !i || far(at, all[i - 1]!) > 0.0008)
export const lengthOf = (path: At[]) => path.reduce((all, at, i) => i ? all + far(at, path[i - 1]!) : 0, 0)
/** Where somebody is who walked this far */
export function alongPath(path: At[], gone: number): At {
  for (let i = 1; i < path.length; i++) {
    const long = far(path[i - 1]!, path[i]!)
    if (gone <= long) return between(path[i - 1]!, path[i]!, long ? gone / long : 1)
    gone -= long
  }
  return path.at(-1)!
}
/** What you have seen, as squares of a tenth of the map's width */
export const cellOf = ([x, y]: At) => Math.min(9, Math.max(0, Math.floor(x * 10))) + 10 * Math.min(14, Math.max(0, Math.floor(y * 10)))
/** The squares along a path */
export function cellsAlong(path: At[], from = 0, to = lengthOf(path)) {
  const cells = new Set<number>()
  for (let d = from; d < to; d += 0.03) cells.add(cellOf(alongPath(path, d)))
  cells.add(cellOf(alongPath(path, to)))
  return [...cells]
}
export const placeAt = (chart: Chart, id: string): Spot | undefined => chart.places.find(place => place.id === id)
