/** Snake, for one to sixteen. Whole numbers only, so the same seed and orders give the same battle in every browser. */

/** Ticks per second */
export const RATE = 20
export const MAX_SNAKES = 16
/** A snake moves one cell each time its steps add up to this. */
export const CELL = 120
const PACE = 40, SPRINT = 76, FASTEST = 100
/** Shortest snake that can still sprint */
export const SPRINT_LENGTH = 5
/** The hedge starts to close in after this, and then again and again. */
export const CLOSE_AFTER = 90 * RATE, CLOSE_EVERY = 7 * RATE, CLOSE_WARNING = 3 * RATE
const GHOST_TIME = 6 * RATE

export const UP = 0, RIGHT = 1, DOWN = 2, LEFT = 3
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]
/** Orders besides the four directions */
export const SPRINT_ON = 4, SPRINT_OFF = 5

export const APPLE = 1, GOLD = 2, GHOST = 3, SHEARS = 4, CRUMB = 5
export const HEDGE = 1

export interface Field {
  id: string
  name: string
  w: number
  h: number
  hedge?: (x: number, y: number, w: number, h: number) => boolean
}

const gap = (at: number, size: number) => Math.abs(at - Math.floor(size / 4)) < 3 || Math.abs(at - Math.floor(size * 3 / 4)) < 3
export const FIELDS: Field[] = [
  { id: 'garden', name: 'Garden', w: 30, h: 20 },
  { id: 'meadow', name: 'Meadow', w: 60, h: 40 },
  { id: 'gardens', name: 'Four gardens', w: 60, h: 40, hedge: (x, y, w, h) => (x === w / 2 && !gap(y, h)) || (y === h / 2 && !gap(x, w)) },
  { id: 'orchard', name: 'Orchard', w: 60, h: 40, hedge: (x, y) => x % 8 === 5 && y % 8 === 5 },
  {
    id: 'courtyard', name: 'Courtyard', w: 60, h: 40,
    hedge: (x, y, w, h) => {
      const near = Math.max(Math.abs(x - w / 2) - 5, Math.abs(y - h / 2))
      return near === 10 && Math.abs(x - w / 2) > 2 && Math.abs(y - h / 2) > 2
    }
  },
  { id: 'lanes', name: 'Lanes', w: 60, h: 40, hedge: (x, y, w) => y % 10 === 5 && x > 7 && x < w - 8 && Math.abs(x - w / 2) > 3 }
]

export interface Snake {
  /** Cells, head first, as y * w + x */
  body: number[]
  /** The cell the tail just left, for drawing the glide */
  trail: number
  dir: number
  /** Turns still to make, at most two */
  turns: number[]
  sprint: boolean
  steps: number
  grow: number
  /** Ticks left as a ghost */
  ghost: number
  burnt: number
  alive: boolean
  computer: boolean
  score: number
  /** Tick of death, and who or what did it: a team, or -1 for a hedge */
  died: number
  by: number
}

export type News =
  | { type: 'ate'; team: number; food: number; at: number }
  | { type: 'died'; team: number; by: number; at: number }
  | { type: 'closed' }

export class SnakeBattle {
  readonly w: number
  readonly h: number
  tick = 0
  /** The last snake alive once there is one, -2 when a lone snake is done */
  won = -1
  /** How many rings of hedge have closed in */
  closed = 0
  readonly walls: Uint8Array
  readonly food: Uint8Array
  /** How many snakes lie on each cell */
  readonly over: Uint8Array
  readonly snakes: Snake[] = []
  /** What happened, for sounds and sparks; whoever draws empties it. */
  news: News[] = []
  private seed: number
  private readonly battle: boolean
  private apples = 0

  constructor(readonly field: Field, teams: number, people: number, seed: number) {
    const { w, h, hedge } = field
    this.w = w
    this.h = h
    this.seed = seed >>> 0 || 1
    this.battle = teams > 1
    this.walls = new Uint8Array(w * h)
    this.food = new Uint8Array(w * h)
    this.over = new Uint8Array(w * h)
    if (hedge) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (hedge(x, y, w, h)) this.walls[y * w + x] = HEDGE
    for (let team = 0; team < teams; team++) this.hatch(team, teams, team >= people)
    for (let i = 0; i < this.plenty(); i++) this.sow(APPLE)
  }

  private random(below: number) {
    let s = this.seed
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    this.seed = s >>> 0
    return this.seed % below
  }

  private plenty() {
    return this.battle ? 8 + this.snakes.length * 2 : 3
  }

  /** Start on a grid across the field, each heading for the nearest long stretch. */
  private hatch(team: number, teams: number, computer: boolean) {
    const { w, h } = this
    const cols = teams === 1 ? 1 : Math.ceil(Math.sqrt(teams * w / h)), rows = Math.ceil(teams / cols)
    const spot = teams === 1 ? 0 : (team * 7 + 3) % teams
    let x = Math.floor((spot % cols + 0.5) * w / cols), y = Math.floor((Math.floor(spot / cols) + 0.5) * h / rows)
    const dir = x < w / 2 ? RIGHT : LEFT, back = dir === RIGHT ? -1 : 1
    // Room for the body and a few cells to breathe.
    const clear = (cx: number, cy: number) => {
      for (let i = -3; i < 7; i++) {
        const at = cx - back * i
        if (at < 0 || at >= w || this.walls[cy * w + at] || this.over[cy * w + at]) return false
      }
      return true
    }
    for (let i = 1; !clear(x, y) && i < 40; i++) y = Math.max(1, Math.min(h - 2, y + (i % 2 ? i : -i)))
    x = Math.max(4, Math.min(w - 5, x))
    const body = [0, 1, 2].map(i => y * w + x + back * i)
    for (const cell of body) this.over[cell]!++
    this.snakes.push({
      body, trail: body[2]!, dir, turns: [], sprint: false, steps: 0, grow: this.battle ? 3 : 0, ghost: 0, burnt: 0,
      alive: true, computer, score: 0, died: 0, by: -1
    })
  }

  private sow(food: number) {
    for (let i = 0; i < 60; i++) {
      const cell = this.random(this.w * this.h), rim = this.closed + 1
      const x = cell % this.w, y = Math.floor(cell / this.w)
      if (this.walls[cell] || this.food[cell] || this.over[cell]) continue
      if (this.battle && (x < rim || y < rim || x >= this.w - rim || y >= this.h - rim)) continue
      this.food[cell] = food
      if (food === APPLE) this.apples++
      return
    }
  }

  /** A direction to turn to, or sprinting on or off. */
  lead(team: number, order: number) {
    const snake = this.snakes[team]!
    if (order >= SPRINT_ON) {
      snake.sprint = order === SPRINT_ON
      return
    }
    // Turning back on yourself is never possible.
    if ((order - (snake.turns.at(-1) ?? snake.dir)) % 2 && snake.turns.length < 2) snake.turns.push(order)
  }

  hand(team: number, computer: boolean) {
    const snake = this.snakes[team]!
    snake.computer = computer
    snake.sprint = false
    snake.turns.length = 0
  }

  pace(snake: Snake) {
    if (this.battle) return snake.sprint && snake.body.length >= SPRINT_LENGTH ? SPRINT : PACE
    return Math.min(FASTEST, PACE + Math.floor(snake.score / 10)) + (snake.sprint ? 20 : 0)
  }

  step() {
    if (this.won !== -1) return
    this.tick++
    if (this.battle) this.close()
    const movers: number[] = []
    this.snakes.forEach((snake, team) => {
      if (!snake.alive) return
      if (snake.ghost) snake.ghost--
      snake.steps += this.pace(snake)
      if (snake.steps < CELL) return
      snake.steps -= CELL
      movers.push(team)
    })
    for (const team of movers) if (this.snakes[team]!.computer) this.think(team)
    const heads = new Map<number, number>()
    // Everyone pulls in their tail first, so following a tail closely is safe.
    for (const team of movers) {
      const snake = this.snakes[team]!
      snake.dir = snake.turns.shift() ?? snake.dir
      if (this.battle && snake.sprint && snake.body.length >= SPRINT_LENGTH && ++snake.burnt % 4 === 0) {
        const dropped = snake.body.pop()!
        this.over[dropped]!--
        if (!this.food[dropped] && !this.over[dropped]) this.food[dropped] = CRUMB
      }
      snake.trail = snake.body.at(-1)!
      if (snake.grow) snake.grow--
      else {
        snake.body.pop()
        this.over[snake.trail]!--
      }
    }
    const fallen: [team: number, by: number][] = []
    for (const team of movers) {
      const snake = this.snakes[team]!, to = this.ahead(snake.body[0] ?? snake.trail, snake.dir)
      if (to < 0 || this.walls[to]) fallen.push([team, -1])
      else if (this.over[to] && !snake.ghost) fallen.push([team, this.owner(to)])
      else {
        // Head to head: the longer snake lives.
        const other = heads.get(to)
        if (other !== undefined && !snake.ghost && !this.snakes[other]!.ghost) {
          const rival = this.snakes[other]!.body.length
          if (rival >= snake.body.length) fallen.push([team, other])
          if (rival <= snake.body.length) fallen.push([other, team])
          if (rival < snake.body.length) heads.set(to, team)
        } else heads.set(to, team)
      }
    }
    const dead = new Set(fallen.map(([team]) => team))
    for (const team of movers) {
      const snake = this.snakes[team]!
      if (dead.has(team)) continue
      const to = this.ahead(snake.body[0] ?? snake.trail, snake.dir)
      snake.body.unshift(to)
      this.over[to]!++
      this.eat(team, to)
    }
    for (const [team, by] of fallen) this.fall(team, by)
    if (this.apples < this.plenty() && (!this.battle || this.tick % 10 === 0)) this.sow(this.random(9) ? APPLE : GOLD)
    if (this.battle && this.tick % (RATE * 8) === 0) this.sow(this.random(2) ? GHOST : SHEARS)
    this.judge()
  }

  /** The next cell in a direction, or -1 outside the field. */
  ahead(cell: number, dir: number) {
    const x = cell % this.w + DX[dir]!, y = Math.floor(cell / this.w) + DY[dir]!
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : y * this.w + x
  }

  private owner(cell: number) {
    return this.snakes.findIndex(snake => snake.alive && snake.body.includes(cell))
  }

  private eat(team: number, cell: number) {
    const food = this.food[cell]!, snake = this.snakes[team]!
    if (!food) return
    this.food[cell] = 0
    if (food === APPLE) this.apples--
    snake.score += food === GOLD ? 30 : food === CRUMB ? 5 : 10
    if (food === APPLE || food === CRUMB) snake.grow++
    else if (food === GOLD) snake.grow += 3
    else if (food === GHOST) snake.ghost = GHOST_TIME
    else {
      // Shears: everyone else loses half their tail, and it lies there for the taking.
      this.snakes.forEach((other, i) => {
        if (i !== team && other.alive && other.body.length > 5) this.cut(other, Math.ceil(other.body.length / 2))
      })
    }
    this.news.push({ type: 'ate', team, food, at: cell })
  }

  /** Cut a snake down to a length. What falls off can be eaten. */
  private cut(snake: Snake, length: number) {
    snake.body.splice(length).forEach((cell, i) => {
      this.over[cell]!--
      if (i % 2 === 0 && !this.food[cell] && !this.walls[cell] && !this.over[cell]) this.food[cell] = CRUMB
    })
    snake.trail = snake.body.at(-1) ?? snake.trail
    snake.grow = 0
  }

  private fall(team: number, by: number) {
    const snake = this.snakes[team]!
    if (!snake.alive) return
    snake.alive = false
    snake.died = this.tick
    snake.by = by
    this.news.push({ type: 'died', team, by, at: snake.body[0] ?? snake.trail })
    if (this.battle) this.cut(snake, 0)
  }

  /** Grow the hedge inwards, one ring at a time. */
  private close() {
    const since = this.tick - CLOSE_AFTER
    if (since < 0 || since % CLOSE_EVERY || this.closed * 2 + 4 >= this.h) return
    const { w, h } = this, ring = this.closed++
    for (let y = ring; y < h - ring; y++) {
      for (let x = ring; x < w - ring; x++) {
        if (x > ring && y > ring && x < w - ring - 1 && y < h - ring - 1) continue
        const cell = y * w + x
        if (this.food[cell] === APPLE) this.apples--
        this.food[cell] = 0
        this.walls[cell] = HEDGE
      }
    }
    this.snakes.forEach((snake, team) => {
      if (!snake.alive) return
      const caught = snake.body.findIndex(cell => this.walls[cell])
      if (caught === 0) this.fall(team, -1)
      else if (caught > 0) this.cut(snake, caught)
    })
    this.news.push({ type: 'closed' })
  }

  /** Ticks until the next ring closes, or -1 when none will. */
  closing() {
    if (!this.battle || this.closed * 2 + 4 >= this.h) return -1
    return this.tick < CLOSE_AFTER ? CLOSE_AFTER - this.tick : CLOSE_EVERY - (this.tick - CLOSE_AFTER) % CLOSE_EVERY
  }

  private judge() {
    const alive = this.snakes.flatMap((snake, team) => snake.alive ? [team] : [])
    if (!this.battle) {
      if (!alive.length) this.won = -2
    } else if (alive.length === 1) this.won = alive[0]!
    else if (!alive.length) {
      // They all fell in the same tick: the one with the most points takes it.
      const last = this.snakes.map((snake, team) => ({ snake, team })).filter(({ snake }) => snake.died === this.tick)
      this.won = last.reduce((a, b) => b.snake.score > a.snake.score ? b : a).team
    }
  }

  /** Cells a snake could still reach from here, counted no further than `enough`. */
  private space(from: number, enough: number, taken: number[]) {
    const seen = new Set([from, ...taken]), queue = [from]
    for (let i = 0; i < queue.length && queue.length < enough; i++) {
      for (let dir = 0; dir < 4; dir++) {
        const to = this.ahead(queue[i]!, dir)
        if (to < 0 || seen.has(to) || this.walls[to] || this.over[to]) continue
        seen.add(to)
        queue.push(to)
      }
    }
    return Math.min(queue.length, enough)
  }

  /** Computer snakes: stay out of dead ends, go for food nearby, and cut off a snake that comes close. */
  private think(team: number) {
    const snake = this.snakes[team]!, head = snake.body[0]!, { w, h } = this
    const x = head % w, y = Math.floor(head / w)
    // Some look further ahead than others, which is what makes them beatable.
    const enough = 24 + team % 5 * 14 + Math.min(40, snake.body.length)
    // Where the others are about to be is as good as taken.
    const taken = this.snakes.flatMap((other, i) => {
      if (i === team || !other.alive || !other.body.length) return []
      const next = this.ahead(other.body[0]!, other.dir), after = next < 0 ? -1 : this.ahead(next, other.dir)
      return [next, after]
    })
    let goal = -1, best = 1e9, hunting = false
    for (let dy = -9; dy <= 9; dy++) {
      for (let dx = -9; dx <= 9; dx++) {
        const cx = x + dx, cy = y + dy
        if (cx < 0 || cy < 0 || cx >= w || cy >= h) continue
        const food = this.food[cy * w + cx]!
        if (!food) continue
        const far = Math.abs(dx) + Math.abs(dy) - (food === APPLE || food === CRUMB ? 0 : 4)
        if (far < best) [best, goal] = [far, cy * w + cx]
      }
    }
    if (team % 3 === 0 && snake.body.length > 7) {
      this.snakes.forEach((other, i) => {
        if (i === team || !other.alive || !other.body.length) return
        const ox = other.body[0]! % w + DX[other.dir]! * 4, oy = Math.floor(other.body[0]! / w) + DY[other.dir]! * 4
        const far = Math.abs(ox - x) + Math.abs(oy - y)
        if (far > 10 || far >= best || ox < 0 || oy < 0 || ox >= w || oy >= h) return
        ;[best, goal, hunting] = [far, oy * w + ox, true]
      })
    }
    const mx = Math.floor(w / 2), my = Math.floor(h / 2)
    if (goal < 0) goal = my * w + mx
    const gx = goal % w, gy = Math.floor(goal / w), rim = this.closed + (this.closing() >= 0 && this.closing() < CLOSE_WARNING * 2 ? 1 : 0)
    let choice = snake.dir, most = -1e9
    for (const turn of [0, 1, 3]) {
      const dir = (snake.dir + turn) % 4, to = this.ahead(head, dir)
      if (to < 0 || this.walls[to] || (this.over[to] && !snake.ghost)) continue
      const tx = to % w, ty = Math.floor(to / w)
      let worth = this.space(to, enough, taken) * 20 - (Math.abs(tx - gx) + Math.abs(ty - gy)) * 3 + (turn ? 0 : 2) + this.random(4)
      if (this.battle && (tx < rim || ty < rim || tx >= w - rim || ty >= h - rim)) worth -= 400
      // A longer head right next to that cell could take it first.
      for (let d = 0; d < 4; d++) {
        const beside = this.ahead(to, d)
        if (beside < 0 || beside === head) continue
        if (this.snakes.some((other, i) => i !== team && other.alive && other.body[0] === beside && other.body.length >= snake.body.length)) worth -= 900
      }
      if (worth > most) [most, choice] = [worth, dir]
    }
    snake.turns = choice === snake.dir ? [] : [choice]
    snake.sprint = hunting && best < 8 && snake.body.length > 9
  }

  /** A number that differs as soon as two battles differ. */
  checksum() {
    let sum = this.seed
    for (const snake of this.snakes) for (const n of [snake.alive ? 1 : 0, snake.steps, snake.score, ...snake.body]) sum = (Math.imul(sum, 31) + n) >>> 0
    return sum
  }
}
