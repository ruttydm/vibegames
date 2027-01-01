import { seen } from './arms'
import type { Crew, Dig } from './engine'
import { flow, inside, NOWHERE } from './flow'
import { MIDDLE } from './land'
import { apart, COS, facing, far, floor, SIN, TURNS } from './math'
import { BOARDS, CONCRETE, FULL, G, isBoss, N, P, PARTS, PLANK, RATE, ROCK, SCRAP, SEA, STONE, THING_WANT, TRAPDOOR, W, WATER, WOOD, Z } from './rules'

/**
 * The computer's people. They do what anybody would do without being told: work on your plans, bury, gather, stand on the side
 * where it hurts and pull you up. They only make plans of their own when `architect` is called: in a public match, or when
 * nobody else is there.
 */

const field = new Uint16Array(N), cost = new Uint16Array(N), AROUND = [1, -1, W, -W]
/** The cells from here to there, for somebody who uses gates and keeps out of ditches. */
function path(g: Dig, from: number, to: number) {
  for (let i = 0; i < N; i++) {
    const hole = g.hole[i]!
    cost[i] = !g.free(i) ? 0 : 10 + (hole && hole !== BOARDS && hole !== PLANK && hole !== TRAPDOOR && g.bodies[i]! < FULL ? g.live[i] ? 400 : 22 : 0) + (g.ground[i] === SEA ? 14 : 0) + (g.fire[i]! > 0 ? 300 : 0) + (g.kind[i] === P.wire || g.kind[i] === P.bank ? 12 : 0)
  }
  cost[from] = 10
  flow(field, cost, [[to, 0]])
  const way: number[] = []
  let i = from
  for (let n = 0; n < 160 && field[i]! > 0; n++) {
    let best = i
    for (const d of AROUND) if (i + d >= 0 && i + d < N && field[i + d]! < field[best]!) best = i + d
    if (best === i) break
    way.push(i = best)
  }
  return field[i] === NOWHERE ? [] : way
}
export function go(g: Dig, c: Crew, to: number, near: number) {
  const here = g.at(c.x, c.y), d = far(to % W - here % W, floor(to / W) - floor(here / W))
  const aside = (i: number) => far(i % W + 0.5 - c.x, floor(i / W) + 0.5 - c.y)
  if (g.plan[to] && (!d || (PARTS[g.plan[to]!]!.solid && aside(to) < 1))) {
    // Not on top of what they want to build, nor half over it
    const out = [1, -1, W, -W].filter(d => g.free(to + d) && !g.plan[to + d]).sort((a, b) => aside(to + a) - aside(to + b) || a - b)[0]
    c.way = out === undefined ? [] : g.free(to + out * 2) ? [to + out, to + out * 2] : [to + out]
    return
  }
  if (d <= near || (g.plan[to] && near > 1 && aside(to) < 1.75)) {
    c.way = []
    c.walk = 0
    return
  }
  c.way = path(g, here, to)
}
/** Towards the middle of the next cell */
export function follow(g: Dig, c: Crew) {
  const i = c.way[0]
  if (i === undefined) return void (c.walk = 0)
  const dx = i % W + 0.5 - c.x, dy = floor(i / W) + 0.5 - c.y
  if (far(dx, dy) < 0.34) {
    c.way.shift()
    return follow(g, c)
  }
  c.walk = facing(dx, dy) + 1
}

export function helper(g: Dig, c: Crew, me: number) {
  c.aim = 0
  if (c.cards.length && (g.tick + me * 11) % 20 === 0) g.choose(c, best(g, c))
  if (c.under >= 0) return
  const close = g.dead.reduce<{ d: number; x: number; y: number }>((near, z) => {
    const d = far(z.x - c.x, z.y - c.y)
    return d < near.d && seen(g, z) && z.stuck < 3 && z.stun < 3 ? { d, x: z.x, y: z.y } : near
  }, { d: 99, x: 0, y: 0 })
  if (c.down) {
    // Crawl to the light
    c.walk = facing(MIDDLE - c.x, MIDDLE - c.y) + 1
    return
  }
  const burning = g.fire[g.at(c.x, c.y)]! > 0 || g.live[g.at(c.x, c.y)]
  if (close.d < 2.1 || burning) {
    // Away from it, and a bit sideways, so nobody ends up in a corner
    const away = burning && close.d > 3 ? facing(MIDDLE - c.x, MIDDLE - c.y) : facing(c.x - close.x, c.y - close.y)
    let most = -99, turn = away
    for (let n = 0; n < TURNS; n += 4) {
      const x = c.x + COS[n]! * 1.1, y = c.y + SIN[n]! * 1.1, i = g.at(x, y)
      if (!g.free(i) || !inside(floor(x), floor(y))) continue
      let v = COS[(n - away + TURNS) % TURNS]! - far(x - MIDDLE, y - MIDDLE) * 0.07 - (g.hole[i] ? 0.5 : 0) - (g.fire[i]! > 0 || g.live[i] ? 3 : 0)
      for (const z of g.dead) if (far(z.x - x, z.y - y) < 1.5) v -= 0.5
      if (v > most) [most, turn] = [v, n]
    }
    c.walk = turn + 1
    c.way = []
    c.think = 4
    return
  }
  if (--c.think > 0) return follow(g, c)
  c.think = g.phase === 'night' ? 8 : 12
  const here = (i: number) => far(i % W + 0.5 - c.x, floor(i / W) + 0.5 - c.y)

  const fallen = g.crew.filter(o => o.down && o.under < 0).sort((a, b) => far(a.x - c.x, a.y - c.y) - far(b.x - c.x, b.y - c.y))[0]
  if (fallen && g.dead.filter(z => far(z.x - fallen.x, z.y - fallen.y) < 2).length < 4) return void (go(g, c, g.at(fallen.x, fallen.y), 1), follow(g, c))
  const fuse = g.graves.find(({ charge }) => charge > 0)
  if (fuse) return void (go(g, c, (fuse.y + [3, -3, 3, -3][me % 4]!) * W + fuse.x + [3, 3, -3, -3][me % 4]!, 2), follow(g, c))

  const day = g.phase === 'day', others = g.crew.filter(o => o !== c && !o.down)
  let goal = -1, least = 999, near = 1.6
  for (let i = W; i < N - W; i++) if (g.plan[i]) {
    const d = here(i) + others.filter(o => o.bot && far(o.x - i % W, o.y - floor(i / W)) < 2).length * 4
    if (d < least && (day || ((g.lit[i] || g.plan[i] === P.lamp) && d < 9))) [least, goal] = [d, i]
  }
  if (goal < 0) for (const t of g.things) {
    const k = g.kind[t]!, d = here(t)
    if ((g.hp[t]! < PARTS[k]!.hp * (day ? 1 : 0.7) || (k === P.lamp && g.load[t]! < 0)) && d < least && (day || d < 8)) [least, goal] = [d, t]
  }
  if (!day) {
    if (goal < 0) {
      // To the side where they come from, but behind whatever stands there
      let sx = 0, sy = 0, n = 0
      for (const z of g.dead) if (seen(g, z) && far(z.x - MIDDLE, z.y - MIDDLE) < 20) {
        const w = 20 - far(z.x - MIDDLE, z.y - MIDDLE)
        sx += (z.x - MIDDLE) * w
        sy += (z.y - MIDDLE) * w
        n += w
      }
      const d = far(sx, sy), turn = n && d > 0.1 ? facing(sx, sy) + (me % 3 - 1) * 5 : me * 16, r = n ? 2.8 : 2
      goal = g.at(MIDDLE + COS[(turn + TURNS) % TURNS]! * r, MIDDLE + SIN[(turn + TURNS) % TURNS]! * r)
      const crank = g.things.find(t => g.kind[t] === P.crank && !others.some(o => far(o.x - t % W - 0.5, o.y - floor(t / W) - 0.5) < 1.7) && far(t % W - MIDDLE, floor(t / W) - MIDDLE) < 9)
      if (crank !== undefined && n) goal = crank
      near = 0.9
      // The Organist never comes closer, so somebody has to go out there once it gets quiet.
      const player = g.queue.length || c.hp < c.max * 0.6 ? undefined : g.dead.find(z => z.k === Z.organist)
      if (player && g.dead.filter(z => !isBoss(z.k) && far(z.x - c.x, z.y - c.y) < 6).length < 4) [goal, near] = [g.at(player.x, player.y), 6]
    }
    go(g, c, goal, near)
    return follow(g, c)
  }
  if (goal < 0) {
    // Full ditches first, then what lies around
    for (let y = -15; y <= 15; y++) for (let x = -15; x <= 15; x++) {
      const i = (MIDDLE + y) * W + MIDDLE + x
      if (!g.bodies[i]) continue
      const d = here(i) - (g.hole[i] ? 6 : 0) + others.filter(o => o.bot && far(o.x - i % W, o.y - floor(i / W)) < 2).length * 4
      if (d < least) [least, goal] = [d, i]
    }
  }
  if (goal < 0) {
    for (const crate of g.crates) {
      const i = g.at(crate.x, crate.y)
      if (here(i) < 45 && !others.some(o => far(o.x - crate.x, o.y - crate.y) < here(i))) [least, goal, near] = [0, i, 0]
    }
  }
  if (goal < 0) {
    const want = g.stock[WOOD]! <= g.stock[SCRAP]! * 1.4 ? 0 : 1
    for (let i = W; i < N - W; i++) {
      const thing = g.thing[i]!
      if (!thing || thing === ROCK || THING_WANT[thing] === undefined) continue
      const d = here(i) + far(i % W - MIDDLE, floor(i / W) - MIDDLE) * 0.6 + (THING_WANT[thing] === want || THING_WANT[thing] === 2 ? 0 : 22) + others.filter(o => o.bot && far(o.x - i % W, o.y - floor(i / W)) < 2.5).length * 6
      if (d < least) [least, goal] = [d, i]
    }
    if (least > 70) goal = MIDDLE * W + MIDDLE + W * 2
    // Somebody has to be next to it, and stand still.
    near = 1.5
  }
  go(g, c, goal, near)
  follow(g, c)
}
function best(g: Dig, c: Crew) {
  const worth = c.cards[0]!.map(([what, which, extra]) => {
    const gun = c.guns.find(({ k }) => k === which)
    if (what === 4) return 99
    if (what === 5) return 50 + (gun?.rank ?? 0) * 5
    if (what === 1) return c.guns.length < 4 ? 40 : 18
    if (what === 2) return 22 + (gun?.rank ?? 0) * 3 - (which! < 2 ? 9 : 0) + (which === G.hose ? -8 : 0) - (extra === 2 ? 1 : 0)
    return what === 3 ? 20 : 5
  })
  return worth.indexOf(Math.max(...worth))
}

type Want = [part: string, x: number, y: number, dir?: number]
/** A good plain base around the first lamp: a ditch with one way in, a fence behind it, and guns that cover both. */
export function blueprint(g: Dig): Want[] {
  const soft = g.ground[MIDDLE * W + MIDDLE] !== STONE && g.ground[MIDDLE * W + MIDDLE] !== CONCRETE, list: Want[] = []
  // From the side where most of them come from, and then both ways around: half a ring there is worth more than holes everywhere.
  const grave = g.graves[g.route.indexOf(Math.max(...g.route))], front = grave ? facing(grave.x - MIDDLE, grave.y - MIDDLE) : 0
  const ring = (r: number, part: string, skip: (x: number, y: number) => boolean) => {
    const cells: [number, number][] = []
    for (let n = -r; n < r; n++) cells.push([n, r], [r, -n], [-n, -r], [-r, n])
    const turn = cells.map(([x, y]) => apart(facing(x, y), front))
    for (const i of cells.map((_, i) => i).sort((a, b) => turn[a]! - turn[b]! || a - b)) if (!skip(...cells[i]!)) list.push([part, ...cells[i]!])
  }
  const south = (x: number, y: number) => y > 0 && x >= -1 && x <= 1, corner = (x: number, y: number) => Math.abs(x) === Math.abs(y)
  list.push(['rake', 0, 6], ['rake', -1, 6], ['rake', 1, 6], ['nest', -2, 3, 16], ['nest', 2, 3, 16])
  if (soft) ring(6, 'ditch', south)
  list.push(['nest', 3, -3, 56], ['nest', -3, -3, 40], ['bench', -3, 0], ['kitchen', 0, -2])
  ring(4, 'fence', (x, y) => x === 0 || y === 0 || corner(x, y))
  list.push(['gate', 0, 4], ['gate', 0, -4], ['gate', 4, 0], ['gate', -4, 0], ['bags', 4, 4], ['bags', -4, 4], ['bags', 4, -4], ['bags', -4, -4])
  list.push(['crank', 0, 2], ['sawmill', -1, 1], ['nest', 3, 1, 0], ['nest', -3, 2, 32])
  for (let n = -5; n <= 5; n += 1) for (const [x, y] of [[n, 6], [n, -6], [6, n], [-6, n]] as const) if (soft && !south(x, y)) list.push(['stakes', x, y])
  list.push(['wire', 0, 7], ['wire', -1, 7], ['wire', 1, 7], ['still', 2, -1])
  if (soft) ring(7, 'ditch', (x, y) => y > 0 && x >= -2 && x <= 2)
  list.push(['power', -2, -2], ['coil', 1, 3], ['coil', -1, -3], ['flame', -1, 3], ['mortar', 1, -3], ['catapult', 2, 1], ['ear', -2, 1], ['net', 0, -3], ['search', 3, -1], ['gram', 0, 5])
  return list
}
/** Without any light nobody can build, so a helper sees to that first, by day and by night: in the old place, or else right beside somebody. */
export function relight(g: Dig, team: number) {
  if (g.plan.includes(P.lamp!)) return
  const spots = [MIDDLE * W + MIDDLE, ...g.crew.filter(c => !c.down).flatMap(c => [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([x, y]) => g.at(c.x + x!, c.y + y!)))]
  const spot = spots.find(i => !g.refusal(i, P.lamp!))
  if (spot !== undefined) g.want(spot, P.lamp!, 0, team)
}
/** Plans whatever comes next and can be paid. */
export function architect(g: Dig, team: number, list = blueprint(g)) {
  let plans = 0
  for (let i = 0; i < N; i++) if (g.plan[i]) plans++
  if (g.darkness()) return
  for (const [id, x, y, dir] of list) {
    if (plans > 14) return
    const i = (MIDDLE + y) * W + MIDDLE + x, part = P[id]!
    if (g.kind[i] === part || g.plan[i] || (id === 'ditch' && g.hole[i]) || (id === 'stakes' && (!g.hole[i] || g.hole[i] === WATER)) || g.refusal(i, part)) continue
    if (!g.afford(g.price(part))) {
      // Wait for it, unless it is a small thing.
      if (PARTS[part]!.cost[WOOD] + PARTS[part]!.cost[SCRAP] > 3) return
      continue
    }
    g.want(i, part, dir ?? (facing(x, y) + TURNS) % TURNS, team)
    plans++
  }
}
export const idle = (g: Dig) => !g.plan.some(Boolean) && g.since > RATE * 12
