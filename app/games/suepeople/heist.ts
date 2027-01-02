/** One break-in, at the real office of the rival. The server runs it; the burglar's own screen moves the burglar. */
import { at, beside, DEEP, DOOR, pair, planOf, spot, steps, WIDE, type Floor, type Plan } from './floor'
import type { Feature } from './rules'

/** One cell of the floor is so many steps wide. */
export const CELL = 3
export const TIME = 35
export const WALK = 2.9
export const RUN = 4.9
/** Seconds you can run before you are out of breath */
export const BREATH = 3
export const COPY = 3
export const BODY = 0.34
export const SIGHT = 5.4, ANGLE = 0.52
const DOORWAY = 1.5, PATROL = 1.5, CHASE = 3.5, HEAR = 5.5, CAUGHT = 0.85
/** You, when you come to see what the noise is */
export const OWNER = 3.9

export interface Wall { x: number; y: number; to: number; /** Runs down instead of to the right */ down: boolean }
export interface Box { x: number; y: number; size: number }
export interface Office { plan: Plan; walls: Wall[]; desks: Box[]; /** Where the whiteboard of each room hangs */ boards: { x: number; y: number }[] }
export const middle = (cell: number): { x: number; y: number } => {
  const [x, y] = spot(cell)
  return { x: (x + 0.5) * CELL, y: (y + 0.5) * CELL }
}
export const cellOf = (x: number, y: number) => at(Math.min(WIDE - 1, Math.max(0, Math.floor(x / CELL))), Math.min(DEEP - 1, Math.max(0, Math.floor(y / CELL))))

/** The walls, doorways and furniture that belong to a floor */
export function officeOf(floor: Floor): Office {
  const plan = planOf(floor), walls: Wall[] = [], desks: Box[] = []
  const wall = (x: number, y: number, down: boolean, door: boolean) => {
    const from = down ? y : x, side = (CELL - DOORWAY) / 2, put = (start: number, to: number) => walls.push(down ? { x, y: start, to, down } : { x: start, y, to, down })
    if (!door) return put(from, from + CELL)
    put(from, from + side)
    put(from + CELL - side, from + CELL)
  }
  for (let cell = 0; cell < WIDE * DEEP; cell++) {
    const [x, y] = spot(cell)
    if (x < WIDE - 1 && (!plan.open.has(pair(cell, cell + 1)) || plan.doorways.has(pair(cell, cell + 1)))) wall((x + 1) * CELL, y * CELL, true, plan.doorways.has(pair(cell, cell + 1)))
    if (y < DEEP - 1 && (!plan.open.has(pair(cell, cell + WIDE)) || plan.doorways.has(pair(cell, cell + WIDE)))) wall(x * CELL, (y + 1) * CELL, false, plan.doorways.has(pair(cell, cell + WIDE)))
    if (!x) wall(0, y * CELL, true, false)
    if (x === WIDE - 1) wall(WIDE * CELL, y * CELL, true, false)
    if (!y) wall(x * CELL, 0, false, false)
    if (y === DEEP - 1) wall(x * CELL, DEEP * CELL, false, cell === DOOR)
  }
  const boards = floor.rooms.map(({ cells }) => middle([...cells].sort((a, b) => plan.far[b]! - plan.far[a]! || a - b)[0]!))
  for (let cell = 0; cell < WIDE * DEEP; cell++) {
    const roll = (cell * 37 + 11) % 16, { x, y } = middle(cell)
    if (cell === DOOR || cell === DOOR - WIDE || floor.bugs.includes(cell) || boards.some(board => board.x === x && board.y === y)) continue
    if (plan.owner[cell] === -1 ? roll < 13 : roll < 9) desks.push({ x: x + (roll % 2 ? 0.87 : -0.87), y: y + (roll % 4 < 2 ? 0.87 : -0.87), size: 0.52 })
  }
  return { plan, walls, desks, boards }
}

/** Keep somebody out of the walls and the furniture. */
export function push({ walls, desks }: Office, x: number, y: number, body = BODY): [number, number] {
  for (const { x: wx, y: wy, to, down } of walls) {
    const nx = down ? wx : Math.min(to, Math.max(wx, x)), ny = down ? Math.min(to, Math.max(wy, y)) : wy, dx = x - nx, dy = y - ny, far = Math.hypot(dx, dy)
    if (far < body && far > 1e-6) {
      x = nx + dx / far * body
      y = ny + dy / far * body
    }
  }
  for (const box of desks) {
    const nx = Math.min(box.x + box.size, Math.max(box.x - box.size, x)), ny = Math.min(box.y + box.size, Math.max(box.y - box.size, y)), dx = x - nx, dy = y - ny, far = Math.hypot(dx, dy)
    if (far < body && far > 1e-6) {
      x = nx + dx / far * body
      y = ny + dy / far * body
    }
  }
  return [x, y]
}
/** Nothing between these two points. Without `low` only walls count, so you can see over a desk. */
export function clear({ walls, desks }: Office, ax: number, ay: number, bx: number, by: number, low = true) {
  for (const { x, y, to, down } of walls) {
    const a = down ? ax : ay, b = down ? bx : by, line = down ? x : y
    if ((a - line) * (b - line) > 0 || a === b) continue
    const cross = down ? ay + (by - ay) * (line - a) / (b - a) : ax + (bx - ax) * (line - a) / (b - a)
    if (cross >= (down ? y : x) && cross <= to) return false
  }
  if (low) for (const { x, y, size } of desks) {
    let from = 0, until = 1
    for (const [start, end, side] of [[ax, bx, x], [ay, by, y]] as const) {
      const far = end - start
      if (Math.abs(far) < 1e-9) {
        if (Math.abs(start - side) > size) from = 2
        continue
      }
      const one = (side - size - start) / far, two = (side + size - start) / far
      from = Math.max(from, Math.min(one, two))
      until = Math.min(until, Math.max(one, two))
    }
    if (from < until) return false
  }
  return true
}
/** How far you can see in this direction */
export function reach({ walls, desks }: Office, x: number, y: number, look: number, most = SIGHT) {
  const dx = Math.cos(look), dy = Math.sin(look)
  let far = most
  for (const { x: wx, y: wy, to, down } of walls) {
    const go = down ? dx : dy, t = ((down ? wx : wy) - (down ? x : y)) / go, cross = down ? y + dy * t : x + dx * t
    if (t > 0 && t < far && cross >= (down ? wy : wx) && cross <= to) far = t
  }
  for (const box of desks) {
    const a = (box.x - box.size - x) / dx, b = (box.x + box.size - x) / dx, c = (box.y - box.size - y) / dy, d = (box.y + box.size - y) / dy
    const from = Math.max(Math.min(a, b), Math.min(c, d)), until = Math.min(Math.max(a, b), Math.max(c, d))
    if (from < until && from > 0 && from < far) far = from
  }
  return far
}
/** The next cells on the way, without the one you are in */
export function route(open: Set<number>, from: number, to: number) {
  const far = steps(open, to), way: number[] = []
  if (far[from] === Infinity || from === to) return way
  for (let cell = from; cell !== to && way.length < WIDE * DEEP;) {
    cell = beside(cell).filter(next => open.has(pair(cell, next))).sort((a, b) => far[a]! - far[b]!)[0]!
    way.push(cell)
  }
  return way
}

export interface Guard { x: number; y: number; look: number; mood: 'walk' | 'hunt' | 'search'; way: number[]; end: 0 | 1; rest: number; lost: number; goal?: { x: number; y: number } }
export type Ending = 'out' | 'caught' | 'late'
/** What goes over the line ten times a second */
export interface Pulse { t: number; thief: [number, number]; guards: [x: number, y: number, look: number, mood: 0 | 1 | 2][]; seen: number; copying: number; alarm: boolean; owner: boolean }

const between = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

export class Heist {
  readonly office: Office
  t = 0
  thief: { x: number; y: number; run: boolean }
  guards: Guard[]
  /** How sure the guards are that there is somebody, 0 to 1 */
  seen = 0
  alarm = false
  copied: Feature[] = []
  /** The room they are copying, and since how long */
  room = -1
  copying = 0
  prints: [number, number][] = []
  trail: [number, number][] = []
  ending?: Ending
  /** The owner came, and is the first guard now */
  owner = false
  private heading?: [number, number]
  /** How far somebody could be by now, walking and running */
  private could = { walk: 0.5, run: 0.5 }
  private walked = 0
  private print = 0

  constructor(readonly floor: Floor, /** The hole they came in through; without one it was the front door */ readonly hole?: number, readonly few = false) {
    this.office = officeOf(floor)
    const start = hole === undefined ? { x: middle(DOOR).x, y: DEEP * CELL - 0.7 } : middle(hole)
    this.thief = { ...start, run: false }
    this.trail.push([start.x, start.y])
    this.guards = (few ? floor.guards.slice(0, 1) : floor.guards).map(([from, to]) => {
      // Nobody stands right behind the door when a burglar comes in.
      const near = (cell: number) => Math.hypot(middle(cell).x - start.x, middle(cell).y - start.y), end = near(from) >= near(to) ? 0 : 1
      const cell = end ? to : from
      return { ...middle(cell), look: -Math.PI / 2, mood: 'walk', way: route(this.office.plan.open, cell, end ? from : to), end: end ? 0 : 1, rest: 0, lost: 0 }
    })
  }

  /** Where the burglar says to be now. Impossible steps don't count. */
  moved(x: number, y: number, run: boolean, dt: number) {
    const { thief, could } = this, far = Math.hypot(x - thief.x, y - thief.y)
    for (const [how, speed] of [['walk', WALK], ['run', RUN]] as const) could[how] = Math.min(speed + 0.5, could[how] + speed * 1.2 * Math.max(0, dt))
    if (this.ending || ![x, y].every(Number.isFinite) || far > could.run || !clear(this.office, thief.x, thief.y, x, y, false)) return false
    thief.x = x
    thief.y = y
    // Whoever is faster than a walk runs, whatever they say.
    thief.run = (run || far > could.walk) && far > 0.05
    could.run -= far
    could.walk = Math.max(0, could.walk - far)
    if (thief.run && (this.print += far) > 2.6) {
      this.print = 0
      if (this.prints.length < 6) this.prints.push([x, y])
    }
    // Through the front door, or back down the hole
    const hole = this.hole === undefined ? undefined : middle(this.hole)
    if (this.t > 3 && (y > DEEP * CELL - 0.1 || (hole && this.copied.length && Math.hypot(x - hole.x, y - hole.y) < 0.6))) this.ending = 'out'
    return true
  }
  steer(x: number, y: number) {
    const far = Math.hypot(x, y)
    this.heading = far > 0.1 ? [x / far, y / far] : undefined
  }

  private walk(guard: Guard, x: number, y: number, speed: number, dt: number) {
    const dx = x - guard.x, dy = y - guard.y, far = Math.hypot(dx, dy)
    if (far > 0.05) {
      const turn = between(guard.look, Math.atan2(dy, dx))
      guard.look += Math.sign(turn) * Math.min(Math.abs(turn), dt * (guard.mood === 'walk' ? 3.2 : 8))
      // Turn around first, then walk
      if (guard.mood === 'walk' && Math.abs(turn) > 0.9) return false
    }
    const go = Math.min(far, speed * dt)
    if (far > 1e-6) {
      guard.x += dx / far * go
      guard.y += dy / far * go
    }
    return far - go < 0.06
  }
  private follow(guard: Guard, speed: number, dt: number) {
    const next = guard.way[0]
    if (next === undefined) return true
    const { x, y } = middle(next)
    if (this.walk(guard, x, y, speed, dt)) guard.way.shift()
    return !guard.way.length
  }
  private sees({ x, y, look }: Guard) {
    const { thief } = this, dx = thief.x - x, dy = thief.y - y, far = Math.hypot(dx, dy)
    return far < SIGHT && (far < 1.2 || Math.abs(between(look, Math.atan2(dy, dx))) < ANGLE) && clear(this.office, x, y, thief.x, thief.y) ? far : undefined
  }

  /** Let a tenth of a second pass. */
  step(dt: number) {
    if (this.ending) return
    const { thief, office } = this, { open } = office.plan
    this.t += dt
    if ((this.walked += dt) > 0.25) {
      this.walked = 0
      this.trail.push([+thief.x.toFixed(2), +thief.y.toFixed(2)])
    }
    let watched = 0
    this.guards.forEach((guard, i) => {
      const far = this.sees(guard)
      if (far !== undefined) watched = Math.max(watched, 1 + (1 - far / SIGHT) * 4)
      if (i === 0 && this.owner) {
        guard.mood = 'hunt'
        if (this.heading) {
          const [dx, dy] = this.heading, [x, y] = push(office, guard.x + dx * OWNER * dt, guard.y + dy * OWNER * dt)
          const turn = between(guard.look, Math.atan2(dy, dx))
          Object.assign(guard, { x, y, look: guard.look + Math.sign(turn) * Math.min(Math.abs(turn), dt * 9) })
        }
      } else {
        if (far !== undefined && this.alarm) Object.assign(guard, { mood: 'hunt', lost: 0, goal: { x: thief.x, y: thief.y } })
        else if (thief.run && guard.mood === 'walk' && Math.hypot(thief.x - guard.x, thief.y - guard.y) < HEAR) Object.assign(guard, { mood: 'search', lost: 0, goal: { x: thief.x, y: thief.y }, way: route(open, cellOf(guard.x, guard.y), cellOf(thief.x, thief.y)) })
        if (guard.mood === 'hunt' && guard.goal) {
          if (clear(office, guard.x, guard.y, guard.goal.x, guard.goal.y)) this.walk(guard, guard.goal.x, guard.goal.y, CHASE, dt)
          else {
            guard.way = route(open, cellOf(guard.x, guard.y), cellOf(guard.goal.x, guard.goal.y))
            this.follow(guard, CHASE, dt)
          }
          const [x, y] = push(office, guard.x, guard.y)
          Object.assign(guard, { x, y })
          if (far === undefined) guard.lost += dt
          if (guard.lost > 2.5) this.calm(guard)
        } else if (guard.mood === 'search') {
          if (this.follow(guard, 2.4, dt)) {
            guard.look += dt * 2.4
            guard.lost += dt
          }
          if (guard.lost > 2) this.calm(guard)
        } else if ((guard.rest -= dt) <= 0 && this.follow(guard, PATROL, dt)) {
          const ends = this.floor.guards[i]!
          guard.way = route(open, cellOf(guard.x, guard.y), ends[guard.end = guard.end ? 0 : 1])
          guard.rest = 0.7
        }
      }
      if (this.alarm && Math.hypot(thief.x - guard.x, thief.y - guard.y) < CAUGHT && clear(office, guard.x, guard.y, thief.x, thief.y, false)) this.ending = 'caught'
    })
    this.seen = Math.min(1, Math.max(0, this.seen + (watched ? watched * dt : -0.5 * dt)))
    if (this.seen >= 1) this.alarm = true
    if (this.ending) return
    // Near the whiteboard you copy what is on it.
    const room = office.boards.findIndex(({ x, y }, i) => Math.hypot(thief.x - x, thief.y - y) < 1.35 && !this.copied.includes(this.floor.rooms[i]!.feature) && office.plan.owner[cellOf(thief.x, thief.y)] === i)
    if (room !== this.room) this.copying = 0
    this.room = room
    if (room >= 0 && (this.copying += dt) >= COPY) {
      this.copied.push(this.floor.rooms[room]!.feature)
      this.room = -1
      this.copying = 0
    }
    if (this.t >= TIME) this.ending = 'late'
  }
  private calm(guard: Guard) {
    const i = this.guards.indexOf(guard)
    Object.assign(guard, { mood: 'walk', goal: undefined, lost: 0, rest: 0, way: route(this.office.plan.open, cellOf(guard.x, guard.y), this.floor.guards[i]![guard.end]) })
  }
  pulse(): Pulse {
    const round = (n: number) => Math.round(n * 100) / 100
    return { t: round(this.t), thief: [round(this.thief.x), round(this.thief.y)], guards: this.guards.map(({ x, y, look, mood }) => [round(x), round(y), round(look), mood === 'walk' ? 0 : mood === 'hunt' ? 1 : 2]), seen: round(this.seen), copying: round(this.copying), alarm: this.alarm, owner: this.owner }
  }
}

/** A computer burglar. It watches the rounds of the guards and picks its moments, the way a patient person would. `nerve` from 0 to 1 is how much of them it notices. */
export class Burglar {
  private plan: number[] = []
  /** When the plan was made */
  private start = 0
  private breath = BREATH
  private way: number[] = []
  constructor(private heist: Heist, private target: number, private nerve: number, private random: () => number) {
    this.think()
  }
  /** One cell takes this long. */
  private static BEAT = CELL / (WALK * 0.94)
  private think() {
    const { heist, target } = this, { office, floor, hole } = heist, { open } = office.plan, beat = Burglar.BEAT, cells = WIDE * DEEP, layers = Math.floor((TIME - 1 - heist.t) / beat)
    this.start = heist.t
    // Somebody else was in the middle of this, and has what they came for: just go.
    if (heist.copied.length) return
    // Where will the guards be as long as nobody notices anything?
    const quiet = new Heist(floor, hole, heist.guards.length < floor.guards.length), danger: number[][] = []
    Object.assign(quiet.thief, { x: -99, y: -99 })
    while (quiet.t < heist.t) quiet.step(0.1)
    for (let layer = 0; layer <= layers; layer++) {
      const seen = Array<number>(cells).fill(0)
      for (let i = 0; i < 4; i++) {
        for (const { x, y, look } of quiet.guards) for (let cell = 0; cell < cells; cell++) {
          const { x: cx, y: cy } = middle(cell), dx = cx - x, dy = cy - y, far = Math.hypot(dx, dy)
          if (far < 1.6 || (far < SIGHT + 0.8 && Math.abs(between(look, Math.atan2(dy, dx))) < ANGLE + 0.2 && clear(office, x, y, cx, cy))) seen[cell]! += 1 + Math.max(0, 4 - far)
        }
        quiet.step(beat / 4)
      }
      danger.push(seen.map(risk => this.random() < 0.35 + this.nerve * 0.65 ? risk : 0))
    }
    // The cheapest way through time: to the board, copy for three beats, and out. A stage is how far along that is.
    const COPYING = Math.ceil(COPY / beat) + 1, stages = COPYING + 1, board = cellOf(office.boards[target]!.x, office.boards[target]!.y), exit = hole ?? DOOR, size = cells * stages
    let cost = Array<number>(size).fill(Infinity)
    cost[cellOf(heist.thief.x, heist.thief.y)] = 0
    const from: number[][] = []
    let best = { cost: Infinity, layer: 0, state: 0 }
    for (let layer = 1; layer <= layers; layer++) {
      const next = Array<number>(size).fill(Infinity), back = Array<number>(size).fill(-1)
      for (let state = 0; state < size; state++) {
        if (cost[state] === Infinity) continue
        const cell = state % cells, stage = Math.floor(state / cells), try_ = (to: number, stage: number) => {
          const at = stage * cells + to, price = cost[state]! + 0.05 + danger[layer]![to]! + danger[layer - 1]![to]! * 0.3
          if (price < next[at]!) {
            next[at] = price
            back[at] = state
          }
        }
        if (stage > 0 && stage < COPYING) {
          try_(cell, stage + 1)
          continue
        }
        try_(cell, stage)
        if (!stage && cell === board) try_(cell, 1)
        for (const to of beside(cell)) if (open.has(pair(cell, to))) try_(to, stage)
      }
      from.push(back)
      cost = next
      const state = COPYING * cells + exit
      if (next[state]! < best.cost) best = { cost: next[state]!, layer, state }
    }
    this.plan = []
    if (best.cost === Infinity) return
    for (let { layer, state } = best; layer > 0; layer--) {
      this.plan.unshift(state % cells)
      state = from[layer - 1]![state]!
    }
  }
  step(dt: number) {
    const { heist } = this, { office, thief } = heist, here = cellOf(thief.x, thief.y), fled = heist.alarm || !this.plan.length, holed = heist.hole !== undefined && heist.copied.length > 0
    let spot: { x: number; y: number }
    if (fled) {
      // Run for it.
      if (!this.way.length || this.way[0] === here) this.way = route(office.plan.open, here, holed ? heist.hole! : DOOR)
      spot = this.way.length ? middle(this.way[0]!) : holed ? middle(heist.hole!) : { x: middle(DOOR).x, y: DEEP * CELL + 0.5 }
    } else {
      const beat = Math.floor((heist.t - this.start) / Burglar.BEAT)
      spot = beat < this.plan.length ? middle(this.plan[beat]!) : holed ? middle(heist.hole!) : { x: middle(DOOR).x, y: DEEP * CELL + 0.5 }
    }
    const run = heist.alarm && this.breath > 0, dx = spot.x - thief.x, dy = spot.y - thief.y, far = Math.hypot(dx, dy), go = Math.min(far, (run ? RUN : WALK) * dt)
    this.breath = run ? this.breath - dt : Math.min(BREATH, this.breath + dt * 0.5)
    if (far < 1e-6) return
    const [x, y] = push(office, thief.x + dx / far * go, thief.y + dy / far * go)
    heist.moved(x, y, run, dt)
  }
}
