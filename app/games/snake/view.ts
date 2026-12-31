import { APPLE, CELL, CLOSE_WARNING, CRUMB, GHOST, GOLD, SHEARS, UP, type Snake, type SnakeBattle } from './engine'

/** One ink per snake; they all read on sand. */
export const INKS = [
  '#0f7a46', '#d92b1e', '#1f6fd1', '#8a3ffc', '#e0559b', '#0b8f9c', '#b5550a', '#4a4fbf',
  '#7a9a00', '#a11d5c', '#3a7d6b', '#c98a00', '#5b2f8f', '#2f4a7a', '#7d3b1f', '#4d5a66'
]
const SAND = '#f3e3b8', SAND_ALT = '#eedaa5', LEAF = '#2f6b3a', LEAF_DARK = '#1d4a2a', LEAF_LIGHT = '#4f9455', INK = '#151a2e', PAPER = '#fdfaf0'
/** Smaller than this and you can't see where you are going, so the view follows your snake instead. */
const LEAST = 20

interface Spark { x: number; y: number; vx: number; vy: number; born: number; ink: string }

export class SnakeView {
  private readonly ctx: CanvasRenderingContext2D
  private ground?: HTMLCanvasElement
  private drawn = ''
  private cell = 0
  private camX = NaN
  private camY = NaN
  private sparks: Spark[] = []
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(private readonly canvas: HTMLCanvasElement, private readonly battle: SnakeBattle, private readonly names: string[], private readonly me: number) {
    this.ctx = canvas.getContext('2d')!
  }

  burst(at: number, ink: string, count: number, now: number) {
    if (this.calm) return
    const { w } = this.battle
    for (let i = 0; i < count; i++) {
      const angle = i / count * Math.PI * 2, speed = 3 + i % 3 * 2
      this.sparks.push({ x: at % w + 0.5, y: Math.floor(at / w) + 0.5, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, born: now, ink })
    }
  }

  /** `part` runs from 0 to 1 until the next tick; `watch` is the snake to follow. */
  draw(now: number, part: number, watch: number) {
    const { canvas, ctx, battle } = this, { w, h } = battle
    const ratio = Math.min(2, devicePixelRatio), wide = Math.round(canvas.clientWidth * ratio), high = Math.round(canvas.clientHeight * ratio)
    if (!wide || !high) return
    if (canvas.width !== wide || canvas.height !== high) Object.assign(canvas, { width: wide, height: high })
    const cell = this.cell = Math.max(this.me < 0 ? 1 : LEAST * ratio, Math.floor(Math.min(wide / w, high / h)))
    const [fx, fy] = this.head(battle.snakes[watch]!, part)
    const place = (focus: number, size: number, room: number) => {
      const spare = room - size * cell, edge = cell * 1.5
      // Everything fits: centre it. Otherwise follow, and stop a little past the edge.
      return spare >= 0 ? spare / 2 : Math.min(edge, Math.max(spare - edge, room / 2 - focus * cell))
    }
    const x = place(fx, w, wide), y = place(fy, h, high)
    const jump = Number.isNaN(this.camX) || Math.abs(x - this.camX) + Math.abs(y - this.camY) > cell * 14
    this.camX = jump ? x : this.camX + (x - this.camX) * 0.18
    this.camY = jump ? y : this.camY + (y - this.camY) * 0.18

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = LEAF_DARK
    ctx.fillRect(0, 0, wide, high)
    ctx.translate(Math.round(this.camX), Math.round(this.camY))
    ctx.drawImage(this.paint(), 0, 0)
    this.warn(now)
    for (let at = 0; at < battle.food.length; at++) if (battle.food[at]) this.fruit(battle.food[at]!, at % w, Math.floor(at / w), now)
    battle.snakes.forEach((snake, team) => {
      if (team !== this.me) this.snake(snake, team, part, now)
    })
    if (this.me >= 0) this.snake(battle.snakes[this.me]!, this.me, part, now)
    this.sparks = this.sparks.filter(spark => now - spark.born < 500)
    for (const { x, y, vx, vy, born, ink } of this.sparks) {
      const age = (now - born) / 1000
      ctx.fillStyle = ink
      this.dot(x + vx * age, y + vy * age, 0.22 * (1 - age * 2))
    }
    if (cell * w > wide * 1.2 || cell * h > high * 1.2) this.chart(wide, high, ratio)
  }

  private dot(x: number, y: number, r: number) {
    const { ctx, cell } = this
    ctx.beginPath()
    ctx.arc(x * cell, y * cell, Math.max(0, r) * cell, 0, Math.PI * 2)
    ctx.fill()
  }

  /** Sand and hedges, painted again only when a ring closes or the size changes. */
  private paint() {
    const { battle, cell } = this, { w, h, walls } = battle, key = cell + '/' + battle.closed
    if (this.ground && this.drawn === key) return this.ground
    this.drawn = key
    const ground = this.ground ??= document.createElement('canvas'), ctx = ground.getContext('2d')!
    ground.width = w * cell
    ground.height = h * cell
    ctx.fillStyle = SAND
    ctx.fillRect(0, 0, ground.width, ground.height)
    ctx.fillStyle = SAND_ALT
    for (let y = 0; y < h; y++) for (let x = y % 2; x < w; x += 2) ctx.fillRect(x * cell, y * cell, cell, cell)
    const each = (draw: (x: number, y: number) => void) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (walls[y * w + x]) draw(x * cell, y * cell)
    }
    ctx.fillStyle = '#151a2e26'
    each((x, y) => ctx.fillRect(x, y + cell * 0.22, cell, cell))
    ctx.fillStyle = LEAF
    each((x, y) => ctx.fillRect(x, y, cell, cell))
    each((x, y) => {
      const odd = (x / cell * 7 + y / cell * 3) % 4
      ctx.fillStyle = LEAF_LIGHT
      ctx.beginPath()
      ctx.ellipse(x + cell * (0.3 + odd * 0.08), y + cell * 0.32, cell * 0.2, cell * 0.1, odd, 0, 7)
      ctx.fill()
      ctx.fillStyle = LEAF_DARK
      ctx.beginPath()
      ctx.ellipse(x + cell * 0.7, y + cell * (0.55 + odd * 0.07), cell * 0.18, cell * 0.09, odd + 1.6, 0, 7)
      ctx.fill()
    })
    return ground
  }

  /** The ring that closes next flashes first. */
  private warn(now: number) {
    const { battle, ctx, cell } = this, soon = battle.closing()
    if (soon < 0 || soon > CLOSE_WARNING || (!this.calm && Math.floor(now / 250) % 2)) return
    const ring = battle.closed, { w, h } = battle
    ctx.strokeStyle = '#d92b1e99'
    ctx.lineWidth = cell
    ctx.strokeRect((ring + 0.5) * cell, (ring + 0.5) * cell, (w - ring * 2 - 1) * cell, (h - ring * 2 - 1) * cell)
  }

  /** Where a head is between two cells. */
  private head(snake: Snake, part: number): [number, number] {
    const { w } = this.battle, to = snake.body[0] ?? snake.trail, from = snake.body[1] ?? snake.trail
    const glide = this.glide(snake, part), mix = (a: number, b: number) => a + (b - a) * glide + 0.5
    return [mix(from % w, to % w), mix(Math.floor(from / w), Math.floor(to / w))]
  }
  private glide(snake: Snake, part: number) {
    return snake.alive ? Math.min(1, (snake.steps + this.battle.pace(snake) * part) / CELL) : 1
  }

  private snake(snake: Snake, team: number, part: number, now: number) {
    if (!snake.body.length) return
    const { ctx, cell, battle: { w } } = this, ink = INKS[team]!
    const glide = this.glide(snake, part), [hx, hy] = this.head(snake, part)
    const last = snake.body.at(-1)!, mix = (a: number, b: number) => a + (b - a) * glide + 0.5
    const path = new Path2D()
    path.moveTo(hx * cell, hy * cell)
    for (const at of snake.body.slice(1)) path.lineTo((at % w + 0.5) * cell, (Math.floor(at / w) + 0.5) * cell)
    // The tail slides out of the cell it just left.
    const tail = snake.body.at(-2) ?? last
    if (snake.trail !== last && snake.body.length > 1) path.lineTo(mix(snake.trail % w, last % w) * cell, mix(Math.floor(snake.trail / w), Math.floor(last / w)) * cell)
    else if (tail === last) path.lineTo(hx * cell + 0.01, hy * cell)
    ctx.save()
    ctx.globalAlpha = snake.alive ? snake.ghost && (snake.ghost > 40 || Math.floor(now / 120) % 2) ? 0.45 : 1 : 0.35
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.strokeStyle = team === this.me ? INK : '#151a2ecc'
    ctx.lineWidth = cell * (team === this.me ? 1.02 : 0.94)
    ctx.stroke(path)
    ctx.strokeStyle = ink
    ctx.lineWidth = cell * 0.76
    ctx.stroke(path)
    ctx.strokeStyle = '#fdfaf088'
    ctx.lineWidth = cell * 0.22
    ctx.setLineDash([0.1, cell])
    ctx.lineDashOffset = -cell * 0.5
    ctx.stroke(path)
    ctx.setLineDash([])

    ctx.translate(hx * cell, hy * cell)
    ctx.rotate((snake.dir - 1) * Math.PI / 2)
    const at = (x: number, y: number, r: number, fill: string) => {
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.arc(x * cell, y * cell, r * cell, 0, Math.PI * 2)
      ctx.fill()
    }
    if (snake.alive && Math.floor(now / 160 + team * 3) % 9 === 0) {
      ctx.strokeStyle = '#d92b1e'
      ctx.lineWidth = cell * 0.12
      ctx.beginPath()
      ctx.moveTo(cell * 0.5, 0)
      ctx.lineTo(cell * 0.86, 0)
      ctx.stroke()
    }
    at(0, 0, 0.62, INK)
    at(0, 0, 0.52, ink)
    for (const side of [-1, 1]) {
      at(0.12, side * 0.27, 0.22, PAPER)
      at(0.2, side * 0.27, 0.11, INK)
    }
    ctx.restore()
    // Your own name goes away once you have found yourself.
    if (this.names.length > 1 && snake.alive && (team !== this.me || this.battle.tick < 40)) {
      const name = team === this.me ? 'You' : this.names[team]!
      ctx.font = `700 ${Math.max(12 * Math.min(2, devicePixelRatio), cell * 0.62)}px "Sofia Sans Condensed", sans-serif`
      ctx.textAlign = 'center'
      ctx.lineJoin = 'round'
      ctx.lineWidth = cell * 0.18
      ctx.strokeStyle = SAND
      ctx.fillStyle = INK
      const under = snake.dir === UP ? 1.5 : -0.95
      ctx.strokeText(name, hx * cell, (hy + under) * cell)
      ctx.fillText(name, hx * cell, (hy + under) * cell)
    }
  }

  private fruit(food: number, x: number, y: number, now: number) {
    const { ctx, cell } = this, bob = this.calm ? 0 : Math.sin(now / 260 + x + y) * 0.04
    const dot = (dx: number, dy: number, r: number, ink: string) => {
      ctx.fillStyle = ink
      this.dot(x + 0.5 + dx, y + 0.5 + dy + bob, r)
    }
    const line = (points: number[], ink: string, width: number) => {
      ctx.strokeStyle = ink
      ctx.lineWidth = cell * width
      ctx.lineCap = 'round'
      ctx.beginPath()
      for (let i = 0; i < points.length; i += 2) ctx[i ? 'lineTo' : 'moveTo']((x + 0.5 + points[i]!) * cell, (y + 0.5 + bob + points[i + 1]!) * cell)
      ctx.stroke()
    }
    if (food === CRUMB) {
      dot(0, 0, 0.2, INK)
      dot(0, 0, 0.14, '#e08a2a')
    } else if (food === APPLE || food === GOLD) {
      const big = food === GOLD ? 0.46 : 0.37
      dot(0, 0.04, big, INK)
      dot(0, 0.04, big - 0.07, food === GOLD ? '#ffcf21' : '#d92b1e')
      dot(-0.12, -0.06, 0.07, PAPER)
      line([0, -big + 0.08, 0.14, -big - 0.08], LEAF, 0.13)
    } else {
      // Power-ups sit on a disc, so they stand out from the fruit.
      dot(0, 0, 0.72, INK)
      dot(0, 0, 0.62, food === GHOST ? '#8fd8ff' : '#ff8fc0')
      if (food === GHOST) {
        dot(0, -0.08, 0.32, PAPER)
        ctx.fillStyle = PAPER
        ctx.fillRect((x + 0.18) * cell, (y + 0.42 + bob) * cell, cell * 0.64, cell * 0.4)
        dot(-0.12, -0.08, 0.07, INK)
        dot(0.12, -0.08, 0.07, INK)
      } else if (food === SHEARS) {
        line([-0.2, -0.36, 0.14, 0.2], INK, 0.12)
        line([0.2, -0.36, -0.14, 0.2], INK, 0.12)
        dot(-0.19, 0.29, 0.14, INK)
        dot(0.19, 0.29, 0.14, INK)
        dot(-0.19, 0.29, 0.06, '#ff8fc0')
        dot(0.19, 0.29, 0.06, '#ff8fc0')
      }
    }
  }

  /** The whole field in a corner, when the view shows only part of it. */
  private chart(wide: number, high: number, ratio: number) {
    const { ctx, battle } = this, { w, h, closed } = battle, scale = 1.7 * ratio, left = 12 * ratio, top = high - h * scale - 16 * ratio
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#151a2ecc'
    ctx.fillRect(left - 3 * ratio, top - 3 * ratio, w * scale + 6 * ratio, h * scale + 6 * ratio)
    ctx.fillStyle = SAND
    ctx.fillRect(left + closed * scale, top + closed * scale, (w - closed * 2) * scale, (h - closed * 2) * scale)
    battle.snakes.forEach((snake, team) => {
      ctx.fillStyle = INKS[team]!
      for (const at of snake.body) ctx.fillRect(left + at % w * scale, top + Math.floor(at / w) * scale, scale, scale)
    })
    ctx.strokeStyle = INK
    ctx.lineWidth = ratio
    const { cell } = this
    ctx.strokeRect(left + Math.max(0, -this.camX / cell) * scale, top + Math.max(0, -this.camY / cell) * scale, Math.min(w, wide / cell) * scale, Math.min(h, high / cell) * scale)
  }
}
