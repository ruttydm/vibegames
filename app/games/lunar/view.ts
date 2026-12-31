import type { Flight } from './engine'
import { angleOf, clamp, lerp, speeds, toWorld, upAt, wrap, type Pose } from './flight'
import { LANDERS, type Vec } from './model'

export const SAFETY = { soft: '#7fd65a', rough: '#ffcf21', crash: '#ff5a45' }

export interface Neighbour extends Pose {
  name: string
  lander: number
  power: number
}

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Draws a flight in flat inks. The camera keeps the ground below you. */
export class FlightView {
  private ctx: CanvasRenderingContext2D
  private camera = { x: 0, y: 0, zoom: 0.5, turn: 0, level: 0.62 }
  private width = 0
  private height = 0
  private calm = still()

  constructor(private canvas: HTMLCanvasElement, private flight: Flight) {
    this.ctx = canvas.getContext('2d')!
    this.look(0, false, true)
  }

  /** Move the camera; `whole` shows the entire world. */
  look(dt: number, whole: boolean, jump = false) {
    const { flight, camera, canvas } = this
    const { craft, pad, body } = flight
    this.width = canvas.clientWidth || 1
    this.height = canvas.clientHeight || 1
    const up = upAt(craft), altitude = flight.altitude * 4, speed = Math.hypot(craft.vx, craft.vy)
    const gap = Math.hypot(pad.x - craft.x, pad.y - craft.y)
    const near = 1 - clamp(altitude / 520, 0, 1)
    const pull = near * clamp(1 - gap / 900, 0, 0.22)
    const ahead = Math.max(0.25, 1 - clamp(1 - altitude / 280, 0, 1) * 0.68)
    const span = clamp(430 + altitude * 1.45 + speed * 5.2 + gap * pull * 0.7, 440, 2400)
    const goal = whole
      ? { x: 0, y: 0, zoom: Math.min(this.width, this.height) / (body.radius * 2.9), turn: 0, level: 0.5 }
      : {
          x: lerp(craft.x + clamp(craft.vx * 2.2, -180, 180) * ahead + up.x * 70 * near, pad.x, pull),
          y: lerp(craft.y + clamp(craft.vy * 2.2, -180, 180) * ahead + up.y * 70 * near, pad.y, pull),
          zoom: clamp(Math.min(this.width, this.height * 1.1) / span, 0.16, 1.55),
          turn: wrap(Math.PI / 2 - angleOf(craft)),
          level: lerp(0.62, 0.42, clamp(altitude / 600, 0, 1))
        }
    const t = jump || (this.calm && whole) ? 1 : 1 - 0.00035 ** dt
    camera.x = lerp(camera.x, goal.x, t)
    camera.y = lerp(camera.y, goal.y, t)
    camera.zoom = lerp(camera.zoom, goal.zoom, t)
    camera.level = lerp(camera.level, goal.level, t)
    camera.turn = wrap(camera.turn + wrap(goal.turn - camera.turn) * t)
  }

  private at = ({ x, y }: Vec): Vec => {
    const { camera } = this
    const dx = x - camera.x, dy = y - camera.y
    const cos = Math.cos(camera.turn), sin = Math.sin(camera.turn)
    return {
      x: this.width / 2 + (dx * cos - dy * sin) * camera.zoom,
      y: this.height * camera.level - (dx * sin + dy * cos) * camera.zoom
    }
  }

  draw(neighbours: Neighbour[], whole: boolean, spectator = false) {
    const { ctx, canvas, flight } = this
    const sharp = Math.min(devicePixelRatio, 2)
    const w = Math.round(this.width * sharp), h = Math.round(this.height * sharp)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    ctx.setTransform(sharp, 0, 0, sharp, 0, 0)
    this.sky(whole)
    const { path, hit } = flight.forecast(whole ? 420 : 170)
    const safety = SAFETY[flight.verdict()]
    if (!spectator && flight.state === 'flying') {
      const dots = path.filter((_, i) => i % (whole ? 5 : 3) === 2)
      ctx.fillStyle = '#151a2e'
      for (const dot of dots) this.dot(dot, 4.2)
      ctx.fillStyle = hit ? safety : '#fdfaf0'
      for (const dot of dots) this.dot(dot, 2.6)
    }
    this.ground()
    this.decks(whole)
    if (!spectator && flight.state === 'flying' && hit) this.cross(path.at(-1)!, safety)
    for (const shot of flight.shots) {
      ctx.fillStyle = shot.mine ? '#ffcf21' : '#ff5a45'
      this.dot(shot, 4)
    }
    for (const spark of flight.sparks) {
      ctx.fillStyle = spark.ink
      this.dot(spark, Math.max(0.8, spark.size * Math.min(1, this.camera.zoom * 1.4) * Math.min(1, spark.life / spark.full * 2)))
    }
    for (const n of neighbours) {
      this.lander(n, LANDERS[n.lander]!.ink, n.power, whole)
      const p = this.at(n)
      this.label(n.name, p.x, p.y - (whole ? 14 : 52))
    }
    if (!spectator && flight.state !== 'crashed') this.lander(flight.craft, flight.lander.ink, flight.burn, whole, true)
  }

  private dot(point: Vec, r: number) {
    const p = this.at(point)
    this.ctx.beginPath()
    this.ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
    this.ctx.fill()
  }

  private sky(whole: boolean) {
    const { ctx, width, height, camera, flight: { body } } = this
    ctx.fillStyle = body.sky
    ctx.fillRect(0, 0, width, height)
    // Stars, sun and hills drift with the horizon as you travel round.
    const along = -camera.turn * 900
    if (body.stars) {
      ctx.fillStyle = '#fdfaf0'
      for (let i = 0; i < 110; i++) {
        const place = Math.sin(i * 91.7) * 9301, high = Math.sin(i * 47.3) * 7177, round = width + 40
        const x = (((place - Math.floor(place)) * round + along * (0.4 + i % 3 * 0.1)) % round + round) % round - 20
        const size = i % 9 === 0 ? 3 : 1.8
        ctx.fillRect(x, (high - Math.floor(high)) * height * 0.8, size, size)
      }
    }
    ctx.fillStyle = body.stars ? '#ffcf21' : '#fdfaf0'
    ctx.beginPath()
    ctx.arc(width * 0.78 + Math.sin(camera.turn) * width * 0.1, height * 0.2, Math.min(width, height) * 0.055, 0, Math.PI * 2)
    ctx.fill()
    if (whole) return
    ctx.fillStyle = body.far
    ctx.beginPath()
    ctx.moveTo(0, height)
    for (let x = 0; x <= width + 16; x += 16) {
      const s = x + along * 0.8
      ctx.lineTo(x, height * 0.7 - (Math.sin(s * 0.006) * 34 + Math.sin(s * 0.017 + 2.2) * 16) * body.relief)
    }
    ctx.lineTo(width, height)
    ctx.fill()
  }

  private ground() {
    const { ctx, camera, flight: { terrain, body } } = this
    const { heights } = terrain
    ctx.beginPath()
    for (let i = 0; i < heights.length; i++) {
      const a = i / heights.length * Math.PI * 2
      const p = this.at({ x: Math.cos(a) * heights[i]!, y: Math.sin(a) * heights[i]! })
      ctx.lineTo(p.x, p.y)
    }
    ctx.closePath()
    ctx.fillStyle = body.ground
    ctx.fill()
    ctx.lineWidth = 5
    ctx.lineJoin = 'round'
    ctx.strokeStyle = body.line
    ctx.stroke()
    // Craters lie just under the ridge, squashed as if you see them from the side.
    ctx.fillStyle = body.crater
    const count = Math.round(body.radius / 34)
    for (let i = 0; i < count; i++) {
      const seed = Math.sin(i * 12.9898 + body.radius) * 43758.5453, luck = seed - Math.floor(seed)
      if (luck < body.smooth) continue
      const a = i / count * Math.PI * 2, size = (14 + luck * 40) * camera.zoom
      const p = this.at(terrain.surface(a, -34 - luck * 130))
      if (p.x < -80 || p.x > this.width + 80 || p.y < -80 || p.y > this.height + 80) continue
      ctx.beginPath()
      ctx.ellipse(p.x, p.y, size, size * 0.32, Math.PI / 2 - a - camera.turn, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  private decks(whole: boolean) {
    const { ctx, camera, flight } = this
    for (const pad of flight.terrain.pads) {
      const aim = pad === flight.pad && flight.state === 'flying'
      const edge = (side: number, lift: number) => {
        const a = pad.angle + side * pad.half / flight.body.radius
        return this.at({ x: Math.cos(a) * (pad.deck + lift), y: Math.sin(a) * (pad.deck + lift) })
      }
      const thick = Math.max(5, 14 * camera.zoom)
      ctx.lineCap = 'butt'
      for (const [ink, width, dash] of [['#151a2e', thick, []], [aim ? '#ffcf21' : '#fdfaf0', thick - 3, [thick * 1.6, thick]]] as const) {
        ctx.strokeStyle = ink
        ctx.lineWidth = width
        ctx.setLineDash(dash as unknown as number[])
        ctx.beginPath()
        // The curve of the world shows on a deck this wide.
        for (let i = 0; i <= 12; i++) {
          const p = edge(1 - i / 6, -8)
          ctx.lineTo(p.x, p.y)
        }
        ctx.stroke()
      }
      ctx.setLineDash([])
      const foot = edge(0, 0), top = edge(0, whole ? 30 / camera.zoom : 110)
      if (aim) {
        // A flag on the deck you are after
        ctx.strokeStyle = '#fdfaf0'
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(foot.x, foot.y)
        ctx.lineTo(top.x, top.y)
        ctx.stroke()
        const size = whole ? 10 : 22 * Math.max(0.6, Math.min(1, camera.zoom))
        ctx.fillStyle = '#d92b1e'
        ctx.beginPath()
        ctx.moveTo(top.x, top.y)
        ctx.lineTo(top.x + size * 1.6, top.y + size / 2)
        ctx.lineTo(top.x, top.y + size)
        ctx.fill()
      }
      if (whole || aim) this.label(pad.name, top.x, top.y - 10)
    }
  }

  private label(text: string, x: number, y: number) {
    const { ctx } = this
    ctx.font = '700 16px "Sofia Sans", sans-serif'
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 5
    ctx.strokeStyle = '#151a2e'
    ctx.strokeText(text, x, y)
    ctx.fillStyle = '#fdfaf0'
    ctx.fillText(text, x, y)
  }

  private cross(point: Vec, ink: string) {
    const { ctx } = this
    const p = this.at(point)
    ctx.beginPath()
    ctx.arc(p.x, p.y, 11, 0, Math.PI * 2)
    for (const [x, y] of [[-18, 0], [18, 0], [0, -18], [0, 18]] as const) {
      ctx.moveTo(p.x + x * 0.4, p.y + y * 0.4)
      ctx.lineTo(p.x + x, p.y + y)
    }
    for (const [color, width] of [['#151a2e', 7], [ink, 3]] as const) {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.stroke()
    }
  }

  private lander(pose: Pose, ink: string, power: number, whole: boolean, mine = false) {
    const { ctx, camera, flight } = this
    const p = this.at(pose)
    if (p.x < -80 || p.y < -80 || p.x > this.width + 80 || p.y > this.height + 80) {
      if (!mine) this.edgeMark(p, ink)
      return
    }
    const size = whole ? 0.4 : Math.max(0.55, camera.zoom)
    const foot = (x: number) => 30 - clamp(4 - flight.terrain.above(toWorld({ x, y: 30 }, pose)), 0, 9)
    ctx.save()
    ctx.translate(p.x, p.y)
    // The camera turns the world counter-clockwise, and a pose angle counts clockwise.
    ctx.rotate(pose.angle - camera.turn)
    ctx.scale(size, size)
    ctx.lineJoin = ctx.lineCap = 'round'
    if (power > 0.02) {
      const flick = this.calm ? 0.5 : Math.random()
      for (const [color, wide, long] of [['#d92b1e', 9, 34], ['#ffcf21', 5, 20]] as const) {
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.moveTo(-wide, 18)
        ctx.lineTo(0, 24 + long * power * (0.8 + flick * 0.5))
        ctx.lineTo(wide, 18)
        ctx.fill()
      }
    }
    for (const [color, width] of [['#151a2e', 8], ['#c9cede', 3.5]] as const) {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.beginPath()
      for (const side of [-1, 1]) {
        const y = foot(side * 30)
        ctx.moveTo(side * 14, 9)
        ctx.lineTo(side * 28, y)
        ctx.moveTo(side * 22, y)
        ctx.lineTo(side * 36, y)
      }
      ctx.stroke()
    }
    ctx.strokeStyle = '#151a2e'
    ctx.lineWidth = 3
    const shape = (color: string, points: number[][]) => {
      ctx.fillStyle = color
      ctx.beginPath()
      for (const [x, y] of points) ctx.lineTo(x!, y!)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
    shape('#5b6484', [[-7, 12], [7, 12], [11, 22], [-11, 22]])
    shape('#e08a2a', [[-24, -3], [24, -3], [24, 13], [-24, 13]])
    shape(ink, [[-15, -4], [-19, -14], [-10, -30], [10, -30], [19, -14], [15, -4]])
    ctx.beginPath()
    ctx.moveTo(0, -30)
    ctx.lineTo(0, -42)
    ctx.stroke()
    ctx.fillStyle = '#151a2e'
    ctx.beginPath()
    ctx.arc(0, -16, 7.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#8fd8ff'
    ctx.beginPath()
    ctx.arc(0, -16, 4.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  /** Someone just outside the picture */
  private edgeMark(p: Vec, ink: string) {
    const { ctx } = this
    ctx.fillStyle = ink
    ctx.beginPath()
    ctx.arc(clamp(p.x, 12, this.width - 12), clamp(p.y, 12, this.height - 12), 7, 0, Math.PI * 2)
    ctx.fill()
  }

  /** Which way the deck is: -1 left, 1 right, 0 when it is below you. */
  bearing() {
    const { craft, pad, terrain, body } = this.flight
    if (terrain.along(angleOf(craft), pad.angle) < pad.half) return 0
    return wrap(pad.angle - angleOf(craft)) * body.radius > 0 ? -1 : 1
  }

  /** Sideways speed as seen on screen: positive is to the right. */
  sideways() {
    return -speeds(this.flight.craft).drift
  }
}
