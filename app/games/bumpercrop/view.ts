import { animal, bale, FRUITS, INK, PAPER, rosette, SUN, type Shape } from './art'
import { BALL, BIG, copy, H, RATE, SMALL, step, W, type Field, type Fruit, type News } from './field'

/** Where somebody points: from the animal's middle. */
export interface Arrow { who: number; dx: number; dy: number; set: boolean }
/** Around the field, in its own measure */
export const EDGE = 14

const paths = new Map<string, Path2D>()
function path(d: string) {
  let found = paths.get(d)
  if (!found) paths.set(d, found = new Path2D(d))
  return found
}
function print(ctx: CanvasRenderingContext2D, shapes: readonly Shape[]) {
  for (const [ink, d] of shapes) {
    ctx.fillStyle = ink
    ctx.fill(path(d))
  }
}
/** With an ink line around it */
function outlined(ctx: CanvasRenderingContext2D, shapes: readonly Shape[], width: number, ink = INK) {
  ctx.strokeStyle = ink
  ctx.lineWidth = width
  ctx.lineJoin = 'round'
  for (const [, d] of shapes) ctx.stroke(path(d))
}

interface Puff { x: number; y: number; vx: number; vy: number; r: number; age: number; life: number; star?: boolean; ink: string }
interface Ghost { x: number; y: number; age: number; shapes: Shape[]; grow: number; life: number }

const BALES = { small: bale(SMALL), big: bale(BIG) }, PRIZES = { small: rosette(SMALL), big: rosette(BIG) }

/** Draws the field and rolls it along with the server's: same start, same steps, same end. */
export class FieldView {
  field?: Field
  /** When the field began to roll, by the server's clock. A pause moves it. */
  start = 0
  private steps = 0
  private turn = [0, 0]
  private spin = [0, 0]
  private squash = [0, 0]
  private flash = new Map<number, number>()
  private puffs: Puff[] = []
  private ghosts: Ghost[] = []
  private back?: HTMLCanvasElement
  private born = 0
  private last = 0
  private shake = 0
  /** Turned around, so that whoever looks starts at the bottom right */
  flip = false
  looks: [string, string] = ['pig', 'cow']
  /** What just happened, for the sounds */
  tell: (news: News) => void = () => {}

  constructor(private canvas: HTMLCanvasElement, private gentle = false) {}

  /** A new start from the server. `fresh` grows everything out of the ground. */
  load(field: Field, start: number, fresh: boolean) {
    this.field = copy(field)
    this.start = start
    this.steps = 0
    if (fresh) {
      this.born = performance.now()
      this.turn = [0, 0]
      this.spin = [0, 0]
      this.puffs = []
      this.ghosts = []
      this.flash.clear()
    }
  }

  /** Roll on to this moment of the server's clock. */
  advance(time: number) {
    const { field } = this
    if (!field) return
    const goal = Math.floor((time - this.start) * RATE / 1000)
    // Somebody who comes in halfway doesn't get the whole shot's noise at once.
    const quiet = goal - this.steps > RATE
    for (; this.steps < goal && field.last === undefined; this.steps++) step(field, quiet ? undefined : news => this.happen(news))
  }

  /** A bonus point for somebody: grapes out of thin air */
  bonus(who: number) {
    const { x, y } = this.field!.balls[who]!
    this.ghosts.push({ x, y, age: 0, life: 0.9, grow: 2.4, shapes: FRUITS.grapes })
  }

  private happen(news: News) {
    this.tell(news)
    if (news.type === 'bumper') {
      const { who, id, x, y, big, prize, hard } = news, ball = this.field!.balls[who]!
      this.flash.set(id, 1)
      this.squash[who] = Math.min(1, 0.4 + hard / 1500)
      this.spin[who] = ((ball.x - x) * ball.vy - (ball.y - y) * ball.vx) / 9000
      if (prize) this.ghosts.push({ x, y, age: 0, life: 0.5, grow: 0.5, shapes: big ? PRIZES.big : PRIZES.small })
      else this.scatter(x + (ball.x - x) * 0.6, y + (ball.y - y) * 0.6, big ? 7 : 4, '#ffdf85', 130)
      if (big && hard > 900) this.shake = Math.max(this.shake, 0.5)
    } else if (news.type === 'wall') {
      this.squash[news.who] = Math.min(1, news.hard / 1400)
      this.spin[news.who]! *= -0.6
      this.spin[news.who]! += (news.x + news.y) % 2 > 1 ? 2.5 : -2.5
    } else if (news.type === 'crash') {
      for (let i = 0; i < 9; i++) this.puffs.push({ ...this.aim(news.x, news.y, 60 + Math.random() * 130), r: 9 + Math.random() * 15, age: 0, life: 0.5 + Math.random() * 0.4, ink: PAPER })
      for (let i = 0; i < 5; i++) this.puffs.push({ ...this.aim(news.x, news.y, 200 + Math.random() * 180), r: 7 + Math.random() * 5, age: 0, life: 0.7, ink: SUN, star: true })
      this.squash = [1, 1]
      this.spin = [7, -7]
      this.shake = Math.max(this.shake, Math.min(1, news.hard / 1400))
    } else if (news.type === 'eat') {
      this.ghosts.push({ x: news.x, y: news.y, age: 0, life: 0.3, grow: 0.9, shapes: FRUITS[news.kind] })
      this.scatter(news.x, news.y, 4, news.kind === 'banana' ? SUN : news.kind === 'cherry' ? '#ff8a7a' : '#8fd6ff', 110)
    }
  }
  private aim(x: number, y: number, speed: number) {
    const angle = Math.random() * 7
    return { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed }
  }
  private scatter(x: number, y: number, count: number, ink: string, speed: number) {
    for (let i = 0; i < count; i++) this.puffs.push({ ...this.aim(x, y, speed * (0.5 + Math.random())), r: 2.5 + Math.random() * 2.5, age: 0, life: 0.45, ink })
  }

  /** From the page to the field, as the field itself counts */
  point(clientX: number, clientY: number): [number, number] {
    const box = this.canvas.getBoundingClientRect(), scale = (W + 2 * EDGE) / box.width
    const x = (clientX - box.left) * scale - EDGE, y = (clientY - box.top) * scale - EDGE
    return this.flip ? [W - x, H - y] : [x, y]
  }

  private ground(width: number, height: number) {
    if (this.back?.width === width && this.back.height === height) return this.back
    const back = this.back = document.createElement('canvas'), ctx = back.getContext('2d')!, scale = width / (W + 2 * EDGE)
    back.width = width
    back.height = height
    ctx.scale(scale, scale)
    ctx.fillStyle = INK
    ctx.fillRect(0, 0, W + 2 * EDGE, H + 2 * EDGE)
    ctx.fillStyle = PAPER
    ctx.fillRect(3, 3, W + 2 * EDGE - 6, H + 2 * EDGE - 6)
    // The fence: red and cream, like an awning
    ctx.fillStyle = '#d92b1e'
    for (let x = 3; x < W + 2 * EDGE - 6; x += 46) ctx.fillRect(x, 3, 23, EDGE - 4)
    for (let x = 3; x < W + 2 * EDGE - 6; x += 46) ctx.fillRect(x, H + EDGE + 1, 23, EDGE - 4)
    for (let y = 3; y < H + 2 * EDGE - 6; y += 46) ctx.fillRect(3, y, EDGE - 4, 23)
    for (let y = 3; y < H + 2 * EDGE - 6; y += 46) ctx.fillRect(W + EDGE + 1, y, EDGE - 4, 23)
    ctx.fillStyle = INK
    ctx.fillRect(EDGE - 3, EDGE - 3, W + 6, H + 6)
    ctx.translate(EDGE, EDGE)
    ctx.beginPath()
    ctx.rect(0, 0, W, H)
    ctx.clip()
    ctx.fillStyle = '#26864a'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#34984f'
    for (let row = 0; row < 8; row++) {
      for (let column = 0; column < 9; column++) {
        const x = column * 80, y = row * 88.57
        ctx.beginPath()
        ctx.moveTo(x, y - 44.3)
        ctx.lineTo(x + 40, y)
        ctx.lineTo(x, y + 44.3)
        ctx.lineTo(x - 40, y)
        ctx.fill()
      }
    }
    // A little grass, the same on every screen
    ctx.strokeStyle = '#1f7340'
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    for (let i = 0; i < 26; i++) {
      const x = 20 + i * 373 % (W - 40), y = 24 + i * 239 % (H - 44)
      ctx.beginPath()
      for (const lean of [-5, 0, 5]) {
        ctx.moveTo(x + lean * 0.5, y)
        ctx.lineTo(x + lean, y - 8 + Math.abs(lean) * 0.5)
      }
      ctx.stroke()
    }
    return back
  }

  draw(arrows: readonly Arrow[], glow: readonly [boolean, boolean]) {
    const { canvas, field } = this, ctx = canvas.getContext('2d')!, now = performance.now(), dt = Math.min(0.05, (now - this.last) / 1000 || 0)
    this.last = now
    const box = canvas.getBoundingClientRect(), density = Math.min(2, devicePixelRatio || 1), width = Math.round(box.width * density), height = Math.round(box.height * density)
    if (!width || !height) return
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    const scale = width / (W + 2 * EDGE)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(this.ground(width, height), 0, 0)
    if (!field) return
    this.shake = Math.max(0, this.shake - dt * 4)
    const jolt = this.gentle ? 0 : this.shake * 5
    ctx.setTransform(scale, 0, 0, scale, (EDGE + jolt * Math.sin(now / 17)) * scale, (EDGE + jolt * Math.cos(now / 13)) * scale)
    const at = (x: number, y: number) => this.flip ? [W - x, H - y] as const : [x, y] as const
    const place = (x: number, y: number, grow: number, draw: () => void, turn = 0) => {
      const [px, py] = at(x, y)
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(turn)
      ctx.scale(grow, grow)
      draw()
      ctx.restore()
    }
    /** Things pop up one after another when a round begins. */
    const age = this.gentle ? 9 : (now - this.born) / 1000
    const pop = (order: number) => {
      const t = Math.min(1, Math.max(0, (age - order * 0.025) / 0.28))
      return t === 1 ? 1 : Math.sin(t * 1.9) / Math.sin(1.9) * (1 + 0.18 * Math.sin(t * Math.PI))
    }

    for (const { id, x, y, big, prize } of field.bumpers) {
      const lit = this.flash.get(id) ?? 0
      if (lit) this.flash.set(id, Math.max(0, lit - dt * 3))
      place(x, y, pop(id) * (1 + lit * 0.14), () => {
        ctx.fillStyle = '#1b5c31'
        ctx.fill(path(`M${-(big ? BIG : SMALL)} 5a${big ? BIG : SMALL} ${big ? BIG : SMALL} 0 1 0 ${2 * (big ? BIG : SMALL)} 0a${big ? BIG : SMALL} ${big ? BIG : SMALL} 0 1 0 ${-2 * (big ? BIG : SMALL)} 0Z`))
        print(ctx, (prize ? PRIZES : BALES)[big ? 'big' : 'small'])
        if (lit > 0.3) {
          ctx.globalAlpha = lit * 0.75
          ctx.fillStyle = '#fff3b0'
          ctx.fill(path(bale(big ? BIG : SMALL)[1]![1]))
        }
      })
    }
    const low = field.fruit.filter(({ air }) => !air), high = field.fruit.filter(({ air }) => air)
    for (const fruit of low) place(fruit.x, fruit.y, pop(fruit.id) * 1.05, () => print(ctx, FRUITS[fruit.kind]))

    for (const arrow of arrows) this.arrow(ctx, field, arrow, at)

    for (const who of [1, 0]) {
      const ball = field.balls[who]!, speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy)
      this.spin[who]! *= 1 - dt * (speed < 60 ? 5 : 0.9)
      this.turn[who]! += this.spin[who]! * dt
      // Almost still: back on its back, so that it looks at you.
      if (speed < 60) this.turn[who]! -= Math.sin(this.turn[who]!) * Math.min(1, dt * 3)
      this.squash[who] = Math.max(0, this.squash[who]! - dt * 6)
      const look = animal(this.looks[who]!), { shapes } = look, angle = (this.flip ? Math.PI : 0) + Math.atan2(ball.vy, ball.vx), squash = this.squash[who]! * 0.22
      place(ball.x, ball.y, pop(6 + who * 2) * BALL / 32, () => {
        ctx.fillStyle = '#1b5c31'
        ctx.fill(path('M-33 5a33 33 0 1 0 66 0a33 33 0 1 0 -66 0Z'))
        ctx.rotate(angle)
        ctx.scale(1 - squash + Math.min(0.12, speed / 20000), 1 + squash * 0.6 - Math.min(0.08, speed / 30000))
        ctx.rotate(this.turn[who]! - angle)
        if (glow[who]) outlined(ctx, shapes, 11 + Math.sin(now / 220) * 2, SUN)
        outlined(ctx, shapes, 5)
        print(ctx, shapes)
      })
    }

    // What flies through the air goes over everything.
    for (const fruit of high) this.flying(ctx, fruit, place)
    this.ghosts = this.ghosts.filter(ghost => (ghost.age += dt) < ghost.life)
    for (const { x, y, age, life, grow, shapes } of this.ghosts) place(x, y, 1 + grow * age / life, () => {
      ctx.globalAlpha = 1 - age / life
      print(ctx, shapes)
    })
    this.puffs = this.puffs.filter(puff => (puff.age += dt) < puff.life)
    for (const puff of this.puffs) {
      puff.x += puff.vx * dt
      puff.y += puff.vy * dt
      puff.vx *= 1 - dt * 3
      puff.vy *= 1 - dt * 3
      const left = 1 - puff.age / puff.life
      place(puff.x, puff.y, puff.star ? puff.r / 10 : puff.r * (puff.ink === PAPER ? 1.5 - left * 0.7 : left), () => {
        ctx.globalAlpha = Math.min(1, left * 2)
        ctx.fillStyle = puff.ink
        ctx.fill(path(puff.star ? 'M0 -10L3 -3L10 0L3 3L0 10L-3 3L-10 0L-3 -3Z' : 'M-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0Z'))
      }, puff.star ? puff.age * 4 : 0)
    }
  }

  private flying(ctx: CanvasRenderingContext2D, { x, y, kind, air, id }: Fruit, place: (x: number, y: number, grow: number, draw: () => void, turn?: number) => void) {
    const height = Math.sin(Math.min(60, air) / 60 * Math.PI)
    place(x, y + (this.flip ? -1 : 1) * (8 + height * 26), 1 - height * 0.25, () => {
      ctx.fillStyle = '#1b5c31'
      ctx.fill(path('M-12 0a12 7 0 1 0 24 0a12 7 0 1 0 -24 0Z'))
    })
    place(x, y, 1.05 + height * 1.1, () => print(ctx, FRUITS[kind]), air / 60 * (id % 2 ? 7 : -7))
  }

  private arrow(ctx: CanvasRenderingContext2D, field: Field, { who, dx, dy, set }: Arrow, at: (x: number, y: number) => readonly [number, number]) {
    const length = Math.sqrt(dx * dx + dy * dy)
    if (length < BALL + 6) return
    const { x, y } = field.balls[who]!
    // The arrow stops at the fence. The pull behind it counts on.
    let part = 1
    for (const [from, way, side] of [[x, dx, W], [y, dy, H]] as const) {
      if (way > 0) part = Math.min(part, (side - from) / way)
      if (way < 0) part = Math.min(part, -from / way)
    }
    const [sx, sy] = at(x, y), [ex, ey] = at(x + dx * part, y + dy * part), angle = Math.atan2(ey - sy, ex - sx), shown = length * part
    const thick = Math.max(3.5, 9 - shown / 70)
    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(angle)
    for (const [ink, extra] of [[INK, 4], [set ? SUN : '#fff3b0', 0]] as const) {
      ctx.fillStyle = ink
      ctx.fillRect(BALL, -(thick + extra) / 2, Math.max(0, shown - BALL - 16), thick + extra)
      ctx.beginPath()
      ctx.moveTo(shown + extra, 0)
      ctx.lineTo(shown - 20 - extra * 0.6, -11 - extra)
      ctx.lineTo(shown - 20 - extra * 0.6, 11 + extra)
      ctx.fill()
    }
    ctx.restore()
  }
}
