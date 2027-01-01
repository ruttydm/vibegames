/**
 * The field and everything that rolls over it. The server and every screen run this same code from the same start, so it only
 * uses + - * / and square roots: those give the same answer in every browser. No Math.random, no sines, no Math.hypot.
 * The sizes and speeds are measured from recordings of the game this one remakes; see AGENTS.md before you change them.
 */
export const W = 640
export const H = 620
/** Steps in one second */
export const RATE = 120
const DT = 1 / RATE

export const BALL = 33
export const SMALL = 27
export const BIG = 55
export const FRUIT = 13
/** How close an animal's middle has to come to a piece of fruit */
export const BITE = BALL + 8
/** An animal this slow can be aimed again */
export const CALM = 150

/** 3% of the speed is gone after every thirtieth of a second */
const ROLL = 0.992414
/** And a little more, or nothing would ever lie still */
const DRAG = 18 * DT
const WALL = 0.85
/** A bumper gives back part of the speed and adds a kick of its own, also when something only leans on it. */
const SPRING = 0.75
const KICK = 290
const BOUNCE = 0.95
/** Softer than this is a nudge: nobody loses anything */
export const NUDGE = 60

/** The shortest pull still shoots hard; from FULL on, a longer one makes no difference. */
export const SLOWEST = 1235
export const FASTEST = 2530
export const FULL = 450
export const SHORTEST = 20
/** The furthest an aim can point */
export const REACH = 900

/** What lies in a pile: fruit, a bonus point (it comes out as grapes), or a rosette. */
export type Point = 'cherry' | 'banana' | 'grapes' | 'rosette'
export interface Ball { x: number; y: number; vx: number; vy: number; /** The last one lies on top */ pile: Point[] }
export interface Fruit { id: number; kind: Exclude<Point, 'rosette'>; x: number; y: number; vx: number; vy: number; /** Steps it is still in the air, where nobody can eat it */ air: number }
export interface Bumper { id: number; x: number; y: number; big: boolean; /** A prize rosette: one point, and then it is gone */ prize: boolean }
export interface Field { seed: number; ids: number; balls: [Ball, Ball]; fruit: Fruit[]; bumpers: Bumper[]; /** Who took the last piece */ last?: number }

/** What happened in a step, for the sounds and the picture. `who` is the animal. */
export type News =
  | { type: 'eat'; who: number; kind: Fruit['kind']; x: number; y: number }
  | { type: 'bumper'; who: number; id: number; x: number; y: number; big: boolean; prize: boolean; hard: number }
  | { type: 'wall'; who: number; x: number; y: number; hard: number }
  | { type: 'crash'; x: number; y: number; hard: number }
  | { type: 'cough'; who: number; kind: Fruit['kind']; x: number; y: number }
  | { type: 'safe'; who: number; x: number; y: number }

/** The next number from 0 to 1, kept in the field itself */
export function chance(field: { seed: number }) {
  let t = field.seed = (field.seed + 0x6d2b79f5) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
/** Any direction, without a sine */
function direction(field: Field): [number, number] {
  for (;;) {
    const x = chance(field) * 2 - 1, y = chance(field) * 2 - 1, d = x * x + y * y
    if (d < 1 && d > 0.01) return [x / Math.sqrt(d), y / Math.sqrt(d)]
  }
}
const size = (bumper: Bumper) => bumper.big ? BIG : SMALL
const pace = ({ vx, vy }: { vx: number; vy: number }) => Math.sqrt(vx * vx + vy * vy)
export const calm = (ball: Ball) => pace(ball) < CALM
export const still = (field: Field) => field.balls.every(ball => !ball.vx && !ball.vy) && field.fruit.every(fruit => !fruit.vx && !fruit.vy && !fruit.air)
export const copy = (field: Field): Field => ({
  ...field, balls: field.balls.map(ball => ({ ...ball, pile: [...ball.pile] })) as [Ball, Ball], fruit: field.fruit.map(fruit => ({ ...fruit })), bumpers: field.bumpers.slice()
})

/** Off it goes, towards where the arrow points. */
export function launch(ball: Ball, [dx, dy]: readonly [number, number]) {
  const length = Math.sqrt(dx * dx + dy * dy)
  const speed = SLOWEST + (FASTEST - SLOWEST) * Math.min(1, length / FULL)
  ball.vx = dx / length * speed
  ball.vy = dy / length * speed
}

function roll(thing: { x: number; y: number; vx: number; vy: number }) {
  thing.x += thing.vx * DT
  thing.y += thing.vy * DT
  const speed = pace(thing)
  if (!speed) return
  const next = speed * ROLL - DRAG
  thing.vx = next > 2 ? thing.vx * (next / speed) : 0
  thing.vy = next > 2 ? thing.vy * (next / speed) : 0
}
/** Keep it between the walls; says how hard it hit one. */
function fence(thing: { x: number; y: number; vx: number; vy: number }, r: number) {
  let hard = 0
  if (thing.x < r || thing.x > W - r) {
    thing.x = thing.x < r ? r : W - r
    if ((thing.x === r) === (thing.vx < 0)) {
      hard = Math.abs(thing.vx)
      thing.vx *= -WALL
    }
  }
  if (thing.y < r || thing.y > H - r) {
    thing.y = thing.y < r ? r : H - r
    if ((thing.y === r) === (thing.vy < 0)) {
      hard = Math.max(hard, Math.abs(thing.vy))
      thing.vy *= -WALL
    }
  }
  return hard
}

/** Lose the point on top, unless it is a rosette. */
function cough(field: Field, who: number, tell: (news: News) => void) {
  const ball = field.balls[who]!, top = ball.pile.at(-1), { x, y } = ball
  if (!top) return
  if (top === 'rosette') return tell({ type: 'safe', who, x, y })
  ball.pile.pop()
  const [dx, dy] = direction(field), speed = 420 + chance(field) * 330
  field.fruit.push({ id: field.ids++, kind: top, x, y, vx: dx * speed, vy: dy * speed, air: 60 })
  tell({ type: 'cough', who, kind: top, x, y })
}

/** Can an animal get to it at all? It may have rolled behind two bales. */
export function reachable({ bumpers }: Field, x: number, y: number) {
  const near = BITE - 3, slant = near * 0.7
  for (const [dx, dy] of [[0, 0], [near, 0], [-near, 0], [0, near], [0, -near], [slant, slant], [slant, -slant], [-slant, slant], [-slant, -slant]] as const) {
    const cx = x + dx, cy = y + dy
    if (cx < BALL || cx > W - BALL || cy < BALL || cy > H - BALL) continue
    if (bumpers.every(bumper => (bumper.x - cx) * (bumper.x - cx) + (bumper.y - cy) * (bumper.y - cy) >= (size(bumper) + BALL) * (size(bumper) + BALL))) return true
  }
  return false
}

const silent = () => {}
/** One step for everything. The round is over as soon as `last` is set. */
export function step(field: Field, tell: (news: News) => void = silent) {
  if (field.last !== undefined) return
  const { balls, bumpers } = field, [one, two] = balls
  for (const who of [0, 1]) {
    const ball = balls[who]!
    roll(ball)
    const hard = fence(ball, BALL)
    if (hard > 20) tell({ type: 'wall', who, x: ball.x, y: ball.y, hard })
    for (let i = 0; i < bumpers.length; i++) {
      const bumper = bumpers[i]!, dx = ball.x - bumper.x, dy = ball.y - bumper.y, gap = size(bumper) + BALL, d = dx * dx + dy * dy
      if (d >= gap * gap) continue
      const length = Math.sqrt(d) || 1, nx = dx / length, ny = dy / length, into = ball.vx * nx + ball.vy * ny
      ball.x = bumper.x + nx * gap
      ball.y = bumper.y + ny * gap
      if (into >= 0) continue
      const change = -into + -into * SPRING + KICK
      ball.vx += nx * change
      ball.vy += ny * change
      tell({ type: 'bumper', who, id: bumper.id, x: bumper.x, y: bumper.y, big: bumper.big, prize: bumper.prize, hard: -into })
      if (bumper.prize) {
        bumpers.splice(i--, 1)
        ball.pile.push('rosette')
      }
    }
    fence(ball, BALL)
  }

  const dx = two.x - one.x, dy = two.y - one.y, d = dx * dx + dy * dy
  if (d < 4 * BALL * BALL) {
    const length = Math.sqrt(d) || 1, nx = d ? dx / length : 1, ny = dy / length, apart = (2 * BALL - length) / 2
    one.x -= nx * apart
    one.y -= ny * apart
    two.x += nx * apart
    two.y += ny * apart
    const into = (one.vx - two.vx) * nx + (one.vy - two.vy) * ny
    if (into > 0) {
      const push = into * (1 + BOUNCE) / 2
      one.vx -= nx * push
      one.vy -= ny * push
      two.vx += nx * push
      two.vy += ny * push
      if (into > NUDGE) {
        tell({ type: 'crash', x: (one.x + two.x) / 2, y: (one.y + two.y) / 2, hard: into })
        cough(field, 0, tell)
        cough(field, 1, tell)
      }
    }
  }

  for (let i = 0; i < field.fruit.length; i++) {
    const fruit = field.fruit[i]!
    if (fruit.air || fruit.vx || fruit.vy) {
      roll(fruit)
      fence(fruit, FRUIT)
      if (fruit.air) fruit.air--
      else for (const bumper of bumpers) {
        const dx = fruit.x - bumper.x, dy = fruit.y - bumper.y, gap = size(bumper) + FRUIT, d = dx * dx + dy * dy
        if (d >= gap * gap) continue
        const length = Math.sqrt(d) || 1, nx = d ? dx / length : 1, ny = dy / length, into = fruit.vx * nx + fruit.vy * ny
        fruit.x = bumper.x + nx * gap
        fruit.y = bumper.y + ny * gap
        if (into < 0) {
          fruit.vx -= nx * into * 1.6
          fruit.vy -= ny * into * 1.6
        }
      }
      // It came to rest where nobody can get it: one more hop.
      if (!fruit.air && !fruit.vx && !fruit.vy && !reachable(field, fruit.x, fruit.y)) {
        const [dx, dy] = direction(field)
        Object.assign(fruit, { vx: dx * 300, vy: dy * 300, air: 50 })
      }
    }
    if (fruit.air) continue
    // When both are close enough, the closest one has it.
    const first = (one.x - fruit.x) * (one.x - fruit.x) + (one.y - fruit.y) * (one.y - fruit.y)
    const second = (two.x - fruit.x) * (two.x - fruit.x) + (two.y - fruit.y) * (two.y - fruit.y), who = second < first ? 1 : 0
    if (Math.min(first, second) > BITE * BITE) continue
    field.fruit.splice(i--, 1)
    balls[who]!.pile.push(fruit.kind)
    tell({ type: 'eat', who, kind: fruit.kind, x: fruit.x, y: fruit.y })
    if (!field.fruit.length) {
      field.last = who
      balls[who]!.pile.push('grapes')
      return
    }
  }
}

/** The corners where they start: first bottom right, second top left */
export const CORNERS = [[W - 46, H - 46], [46, 46]] as const
/** Bales and rosettes: big or not, and a prize or not */
const LAYOUTS = [
  { bales: [1, 3], prizes: [1, 2] }, { bales: [1, 3], prizes: [1, 3] }, { bales: [2, 2], prizes: [1, 3] },
  { bales: [2, 3], prizes: [0, 3] }, { bales: [1, 4], prizes: [1, 2] }, { bales: [1, 2], prizes: [2, 2] }
]

/** A new field from a seed: bumpers all over, a dozen pieces of fruit in little groups, and an animal in two corners. */
export function sow(seed: number): Field {
  const field: Field = { seed, ids: 1, balls: CORNERS.map(([x, y]) => ({ x, y, vx: 0, vy: 0, pile: [] })) as unknown as [Ball, Ball], fruit: [], bumpers: [] }
  const any = (from: number, to: number) => from + chance(field) * (to - from)
  const free = (x: number, y: number, r: number, room: number) => CORNERS.every(([cx, cy]) => (cx - x) * (cx - x) + (cy - y) * (cy - y) > (r + BALL + 34) * (r + BALL + 34)) &&
    field.bumpers.every((bumper) => {
      const gap = Math.sqrt((bumper.x - x) * (bumper.x - x) + (bumper.y - y) * (bumper.y - y)) - r - size(bumper)
      // Side by side is fine, and so is a way through. Anything between swallows fruit.
      return room ? gap > room : (gap > 1 && gap < 6) || gap > 2 * BALL + 8
    })
  const { bales, prizes } = LAYOUTS[Math.floor(chance(field) * LAYOUTS.length)]!
  const plan = [[bales[0]!, true, false], [prizes[0]!, true, true], [bales[1]!, false, false], [prizes[1]!, false, true]] as const
  for (const [count, big, prize] of plan) {
    for (let n = 0; n < count; n++) {
      const r = big ? BIG : SMALL
      for (let go = 0; go < 200; go++) {
        // Against the fence or well away from it, for the same reason.
        const x = any(r + 4, W - r - 4), y = any(r + 4, H - r - 4), lanes = [x - r, y - r, W - x - r, H - y - r]
        if (lanes.some(lane => lane > 10 && lane < 2 * BALL + 8) || !free(x, y, r, 0)) continue
        field.bumpers.push({ id: field.ids++, x: Math.round(x), y: Math.round(y), big, prize })
        break
      }
    }
  }
  const spot = (x: number, y: number) => x > 24 && x < W - 24 && y > 24 && y < H - 24 && free(x, y, FRUIT, 5) && reachable(field, x, y) &&
    field.fruit.every(fruit => (fruit.x - x) * (fruit.x - x) + (fruit.y - y) * (fruit.y - y) > 28 * 28)
  const total = 11 + Math.floor(chance(field) * 3)
  for (let go = 0; go < 400 && field.fruit.length < total; go++) {
    const kind = chance(field) < 0.6 ? 'cherry' : 'banana', length = Math.min(total - field.fruit.length, 1 + Math.floor(chance(field) * 4))
    const [dx, dy] = direction(field), bend = any(-0.35, 0.35), x = any(30, W - 30), y = any(30, H - 30), pitch = kind === 'cherry' ? 34 : 42
    const row = Array.from({ length }, (_, i) => [Math.round(x + (dx - dy * bend * i) * i * pitch), Math.round(y + (dy + dx * bend * i) * i * pitch)] as const)
    if (!row.every(([x, y]) => spot(x, y))) continue
    for (const [x, y] of row) field.fruit.push({ id: field.ids++, kind, x, y, vx: 0, vy: 0, air: 0 })
  }
  return field
}
