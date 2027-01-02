import { high, latitude, upright, wide, type Shape, type World } from './world'

export type Box = Shape['box']
/** A flag in the ground: whose it is, or a plain star for the right place */
export interface Pin { lon: number; lat: number; ink: string; on?: string; letter?: string; star?: boolean; label?: string }
export interface Label { lon: number; lat: number; text: string; strong?: boolean; /** Of this country, and it must not cover a small one */ of?: number }
/** What the map shows now. Everything else is the map itself. */
export interface Scene {
  /** The country that it is about */
  lit?: number[]
  /** A question mark in place of a country */
  missing?: number
  /** Who owns which country */
  owned?: Record<number, { ink: string; on: string; letter: string }>
  /** What this player points at */
  chosen?: { shape?: number; lon: number; lat: number; ink: string }
  /** Countries of the atlas: 1 in pencil, 2 in ink */
  known?: Record<number, 1 | 2>
  pins?: Pin[]
  labels?: Label[]
  /** A way over the map, drawn in step by step */
  trail?: { ink: string; stops: [number, number][]; fly?: boolean }[]
  /** Only these count; the others step back */
  only?: number[]
  /** Show where the very small countries are */
  rings?: boolean
  /** Whoever moves the map with keys aims with the middle of it. */
  cross?: boolean
}
interface Camera { lon: number; lat: number; /** Pixels per degree at the equator */ k: number }

export const SEA = '#8cc6de', DEEP = '#5fa6c6', INK = '#151a2e', PAPER = '#fdfaf0', MATCH = '#d92b1e'
const TINTS = ['#fbe3a4', '#f6c3a4', '#c9dfb0', '#f3eedb', '#dccbe6'], AWAY = '#dcdccf'
const smooth = (t: number) => t * t * (3 - 2 * t)
const clamp = (x: number, low: number, top: number) => Math.min(top, Math.max(low, x))
const turn = (lon: number) => ((lon + 540) % 360 + 360) % 360 - 180

/** The world on a canvas: it moves, zooms, lights up a country and says what is under a finger. */
export class Atlas {
  w = 0
  h = 0
  /** What the panels cover */
  pad = { top: 0, right: 0, bottom: 0, left: 0 }
  scene: Scene = {}
  still = false
  cam: Camera = { lon: 12, lat: 20, k: 2 }
  private from?: Camera
  private to?: Camera
  private start = 0
  private time = 0
  private lasts = 0
  private now = 0
  private born = 0
  private hatch?: CanvasPattern
  private density = 1

  constructor(private ctx: CanvasRenderingContext2D, readonly world: World) {}

  size(w: number, h: number, density: number, pad: Partial<Atlas['pad']> = {}) {
    Object.assign(this, { w, h, density })
    Object.assign(this.pad, { top: 0, right: 0, bottom: 0, left: 0 }, pad)
    this.hatch = undefined
  }
  show(scene: Scene) {
    this.scene = scene
    this.born = this.now
  }

  // ---- Places
  private get mid() {
    const { top, right, bottom, left } = this.pad
    return { x: left + (this.w - left - right) / 2, y: top + (this.h - top - bottom) / 2 }
  }
  private get room() {
    const { top, right, bottom, left } = this.pad
    return { w: Math.max(80, this.w - left - right), h: Math.max(80, this.h - top - bottom) }
  }
  /** Far out the map is flat; close by the middle stands up as it looks from above. */
  private lift({ lat, k }: Camera) {
    return 1 + (upright(clamp(lat, -75, 75)) - 1) * smooth(clamp((k - 5) / 12, 0, 1))
  }
  project(lon: number, lat: number, cam = this.cam) {
    const { x, y } = this.mid
    return { x: x + turn(lon - cam.lon) * wide(lat) * cam.k, y: y - (high(lat) - high(cam.lat)) * cam.k * this.lift(cam) }
  }
  place(px: number, py: number) {
    const { x, y } = this.mid, lat = latitude((y - py) / this.cam.k / this.lift(this.cam) + high(this.cam.lat))
    return { lon: turn(this.cam.lon + (px - x) / this.cam.k / wide(lat)), lat }
  }
  /** Pixels per degree when the whole world just fits */
  get least() {
    const { w, h } = this.room
    return Math.min(w / 306, h / 128)
  }
  private clip(cam: Camera): Camera {
    const k = clamp(cam.k, this.least, 900)
    return { lon: turn(cam.lon), lat: clamp(cam.lat, -54, 76), k }
  }
  /** The camera that has this box in the middle */
  frame([w, s, e, n]: Box, margin = 0.14): Camera {
    const room = this.room, lat = latitude((high(Math.max(s, -58)) + high(Math.min(n, 82))) / 2), lon = (w + e) / 2
    let k = 8
    for (let i = 0; i < 4; i++) {
      const across = (e - w) * Math.max(wide(s), wide(n), wide(lat)), tall = (high(n) - high(s)) * this.lift({ lon, lat, k })
      k = Math.min(room.w * (1 - margin * 2) / across, room.h * (1 - margin * 2) / tall)
    }
    return this.clip({ lon, lat, k })
  }
  /** All the world. On a screen that stands up, `near` shows half of it, large enough to tap. */
  whole(lon = 12, near = false): Camera {
    return this.clip({ lon, lat: 12, k: near ? Math.max(this.least, Math.min(this.room.h / 135, this.least * 2.1)) : this.least })
  }
  /** The country, and enough around it to see where that is */
  near(shapes: number[], others: [lon: number, lat: number][] = [], air = 1.5): Camera {
    const first = this.world.shapes[shapes[0]!]!, box: Box = [999, 99, -999, -99]
    const reach = (lon: number, lat: number, half: number) => {
      const x = first.lon + turn(lon - first.lon), across = half / Math.max(0.35, Math.cos(lat * Math.PI / 180))
      box[0] = Math.min(box[0], x - across)
      box[1] = Math.min(box[1], lat - half)
      box[2] = Math.max(box[2], x + across)
      box[3] = Math.max(box[3], lat + half)
    }
    for (const i of shapes) reach(this.world.shapes[i]!.lon, this.world.shapes[i]!.lat, Math.max(3, this.world.shapes[i]!.size * air / 2))
    for (const [lon, lat] of others) reach(lon, lat, 2)
    return box[2] - box[0] > 210 ? this.whole(first.lon) : this.frame([box[0], Math.max(-62, box[1]), box[2], Math.min(83, box[3])], others.length ? 0.11 : 0.06)
  }
  /** The middle of what you see */
  get middle() {
    const { x, y } = this.mid
    return { x, y, ...this.place(x, y) }
  }
  /** East, slowly: the world behind a lobby */
  drift(by: number) {
    if (!this.to) this.cam = { ...this.cam, lon: turn(this.cam.lon + by) }
  }

  // ---- Moving
  fly(to: Camera, seconds?: number) {
    const goal = this.clip(to), { cam } = this
    const far = Math.hypot(turn(goal.lon - cam.lon), goal.lat - cam.lat) * Math.min(goal.k, cam.k) / Math.max(200, this.room.w), zoom = Math.abs(Math.log(goal.k / cam.k))
    this.lasts = (seconds ?? clamp(0.55 + far * 0.35 + zoom * 0.22, 0.5, 2.2)) * 1000
    if (this.still || !this.w) {
      this.cam = goal
      return this.to = undefined
    }
    Object.assign(this, { from: { ...cam }, to: goal, start: this.now })
  }
  get flying() {
    return !!this.to
  }
  drag(dx: number, dy: number) {
    this.to = undefined
    const { cam } = this, lat = latitude(high(cam.lat) + dy / cam.k / this.lift(cam))
    this.cam = this.clip({ ...cam, lon: cam.lon - dx / cam.k / wide(cam.lat), lat })
  }
  zoom(factor: number, px = this.mid.x, py = this.mid.y) {
    this.to = undefined
    const before = this.place(px, py)
    this.cam = this.clip({ ...this.cam, k: this.cam.k * factor })
    const after = this.project(before.lon, before.lat)
    this.drag(px - after.x, py - after.y)
  }
  private move(now: number) {
    const { from, to } = this
    if (!from || !to) return
    const t = clamp((now - this.start) / this.lasts, 0, 1), s = smooth(t), way = turn(to.lon - from.lon)
    const k = Math.exp(Math.log(from.k) * (1 - s) + Math.log(to.k) * s), far = Math.hypot(way, to.lat - from.lat) * k / Math.max(200, this.room.w)
    // A long way goes up and comes down again.
    const dip = 1 / (1 + Math.max(0, far - 0.8) * 0.8 * Math.sin(Math.PI * t))
    this.cam = { lon: turn(from.lon + way * s), lat: from.lat + (to.lat - from.lat) * s, k: Math.max(Math.min(this.least, from.k, to.k), k * dip) }
    if (t === 1) {
      this.cam = to
      this.to = undefined
    }
  }

  // ---- What is under a finger
  private small(shape: Shape) {
    return shape.kind === 0 && shape.size * this.cam.k < 15
  }
  pick(px: number, py: number): { shape?: number; lon: number; lat: number } {
    const at = this.place(px, py)
    let best: number | undefined, near = 24
    this.world.shapes.forEach((shape, i) => {
      if (!this.small(shape)) return
      const { x, y } = this.project(shape.lon, shape.lat), d = Math.hypot(x - px, y - py)
      if (d < near) [best, near] = [i, d]
    })
    const under = this.world.shapes.findIndex(shape => this.inside(shape, at.lon, at.lat))
    // A finger in the middle of a big country means that one. Between its middle and a small one the closest counts.
    const home = this.world.shapes[under], middle = home && this.project(home.lon, home.lat)
    if (best !== undefined && (!middle || (near < 13 && near < Math.hypot(middle.x - px, middle.y - py)))) return { shape: best, ...at }
    if (under >= 0) return { shape: under, ...at }
    // Just off the coast still counts.
    let close: number | undefined, least = 14
    this.world.shapes.forEach((shape, i) => {
      if (!this.sees(shape)) return
      for (const [outer] of shape.parts) {
        for (let k = 0; k < outer!.length; k += 2) {
          const x = this.mid.x + turn(outer![k]! - this.cam.lon) * wide(outer![k + 1]!) * this.cam.k - px
          if (Math.abs(x) > least) continue
          const y = this.project(outer![k]!, outer![k + 1]!).y - py, d = Math.hypot(x, y)
          if (d < least) [close, least] = [i, d]
        }
      }
    })
    return { shape: close, ...at }
  }
  private inside(shape: Shape, lon: number, lat: number) {
    const [w, s, e, n] = shape.box
    for (const x of [lon, lon + 360, lon - 360]) {
      if (x < w || x > e || lat < s || lat > n) continue
      for (const part of shape.parts) {
        let hit = false
        for (const ring of part) {
          for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
            const ay = ring[i + 1]!, by = ring[j + 1]!
            if (ay > lat !== by > lat && x < (ring[j]! - ring[i]!) * (lat - ay) / (by - ay) + ring[i]!) hit = !hit
          }
        }
        if (hit) return true
      }
    }
    return false
  }
  private sees(shape: Shape) {
    const [w, s, e, n] = shape.box, { lon, k } = this.cam, half = this.w / k / 2 / Math.min(wide(s), wide(n)) + 2
    return ((turn((w + e) / 2 - lon) - (e - w) / 2 < half && turn((w + e) / 2 - lon) + (e - w) / 2 > -half) || e - w > 300)
      && this.project(lon, n).y < this.h + 20 && this.project(lon, s).y > -20
  }

  // ---- Drawing
  private trace(parts: Float32Array[][], flat: Float32Array[][], box: Box) {
    const { ctx, cam, mid } = this, ky = cam.k * this.lift(cam), base = high(cam.lat), home = turn((box[0] + box[2]) / 2 - cam.lon) - (box[0] + box[2]) / 2
    const least = 0.7, span = (box[2] - box[0]) / 2
    // Whoever crosses the edge of the world shows up on both sides.
    for (const shift of [home, home + 360, home - 360]) {
      const middle = (box[0] + box[2]) / 2 + shift
      if (shift !== home && Math.abs(middle) - span > Math.max(180, this.w / cam.k / 1.4)) continue
      for (const [p, part] of parts.entries()) {
        for (const [r, ring] of part.entries()) {
          const its = flat[p]![r]!
          let lastX = 1e9, lastY = 1e9
          for (let i = 0; i < ring.length; i += 2) {
            const x = mid.x + (ring[i]! + shift) * its[i]! * cam.k, y = mid.y - (its[i + 1]! - base) * ky
            if (i && Math.abs(x - lastX) < least && Math.abs(y - lastY) < least) continue
            if (i) ctx.lineTo(x, y)
            else ctx.moveTo(x, y)
            lastX = x
            lastY = y
          }
          ctx.closePath()
        }
      }
    }
  }
  private outline(shape: Shape) {
    this.trace(shape.parts, shape.flat, shape.box)
  }
  private stripes() {
    if (this.hatch) return this.hatch
    const tile = document.createElement('canvas'), d = Math.round(8 * this.density), g = tile.getContext('2d')!
    tile.width = tile.height = d
    g.fillStyle = AWAY
    g.fillRect(0, 0, d, d)
    g.strokeStyle = '#8b8f92'
    g.lineWidth = d / 6
    g.beginPath()
    for (const o of [-d, 0, d]) {
      g.moveTo(o - 1, d + 1)
      g.lineTo(o + d + 1, -1)
    }
    g.stroke()
    const pattern = this.ctx.createPattern(tile, 'repeat')!
    pattern.setTransform(new DOMMatrix().scale(1 / this.density))
    return this.hatch = pattern
  }

  draw(now: number) {
    this.now = now
    if (!this.born) this.born = now
    this.time = now - this.born
    this.move(now)
    const { ctx, cam, scene, world, w, h } = this, u = clamp(Math.min(w, h) / 420, 0.9, 2.4)
    const seen = world.shapes.map((shape, i) => [shape, i] as const).filter(([shape]) => this.sees(shape))
    ctx.fillStyle = SEA
    ctx.fillRect(0, 0, w, h)
    this.grid(u)
    // The misprint under the land gives it weight.
    ctx.fillStyle = DEEP
    ctx.save()
    ctx.translate(0, 4 * u)
    ctx.beginPath()
    for (const [shape] of seen) this.outline(shape)
    ctx.fill()
    ctx.restore()
    ctx.lineJoin = 'round'
    const thin = clamp(cam.k / 9, 0.5, 1.6) * u, only = scene.only && new Set(scene.only), lit = new Set(scene.lit)
    for (const [shape, i] of seen) {
      const known = scene.known?.[i], owner = scene.owned?.[i], back = (only && !only.has(i)) || (scene.known && !known)
      ctx.beginPath()
      this.outline(shape)
      ctx.fillStyle = shape.kind === 2 ? this.stripes() : lit.has(i) ? MATCH : owner ? owner.ink : back || shape.kind === 1 ? AWAY : known === 1 ? '#fdf2c4' : TINTS[shape.tint]!
      if (scene.missing === i) ctx.fillStyle = INK
      ctx.fill('evenodd')
      ctx.strokeStyle = back ? '#a9aba4' : INK
      ctx.lineWidth = thin
      ctx.stroke()
    }
    ctx.fillStyle = SEA
    ctx.strokeStyle = INK
    ctx.lineWidth = thin * 0.7
    for (const [i, lake] of world.lakes.entries()) {
      ctx.beginPath()
      this.trace([[lake]], [[world.lakesFlat[i]!]], [lake[0]!, lake[1]!, lake[0]!, lake[1]!])
      ctx.fill()
      ctx.stroke()
    }
    for (const i of lit) this.glow(world.shapes[i]!, u)
    if (scene.rings) this.rings(seen, u)
    if (scene.chosen) this.choice(scene.chosen, u)
    for (const trail of scene.trail ?? []) this.trail(trail, u)
    if (scene.missing !== undefined) this.write(world.shapes[scene.missing]!, '?', 44 * u, PAPER)
    for (const [i, { on, letter }] of Object.entries(scene.owned ?? {})) {
      const shape = world.shapes[Number(i)]!
      if (lit.has(Number(i)) || !letter) continue
      // On a road the number stands on a stop.
      if (scene.trail) this.stop(shape, letter, u)
      else if (shape.size * cam.k > 26 * u) this.write(shape, letter, clamp(shape.size * cam.k * 0.3, 11 * u, 30 * u), on)
    }
    this.taken = []
    for (const label of scene.labels ?? []) this.label(label, u)
    for (const [i, pin] of (scene.pins ?? []).entries()) this.pin(pin, i, u)
    if (scene.cross) this.cross(u)
  }
  /** Does it still move by itself? */
  get lively() {
    return !!this.to || this.time < 4000 || (!this.still && !!this.scene.lit?.length)
  }
  private cross(u: number) {
    const { ctx } = this, { x, y } = this.mid
    for (const [width, ink] of [[7, INK], [3, PAPER]] as const) {
      ctx.beginPath()
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        ctx.moveTo(x + dx * 7 * u, y + dy * 7 * u)
        ctx.lineTo(x + dx * 22 * u, y + dy * 22 * u)
      }
      ctx.strokeStyle = ink
      ctx.lineWidth = width * u
      ctx.lineCap = 'butt'
      ctx.stroke()
    }
  }
  private grid(u: number) {
    const { ctx, cam } = this, step = cam.k > 40 ? 5 : cam.k > 12 ? 10 : 30
    ctx.strokeStyle = '#7ab9d3'
    ctx.lineWidth = u
    ctx.beginPath()
    for (let lat = -90 + step; lat < 90; lat += step) {
      const { y } = this.project(cam.lon, lat)
      if (y < 0 || y > this.h) continue
      ctx.moveTo(0, y)
      ctx.lineTo(this.w, y)
    }
    for (let lon = -180; lon < 180; lon += step) {
      const d = turn(lon - cam.lon)
      if (Math.abs(d * cam.k * 0.6) > this.w) continue
      for (let lat = -80; lat <= 84; lat += 4) {
        const x = this.mid.x + d * wide(lat) * cam.k, { y } = this.project(cam.lon, lat)
        if (lat === -80) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
    }
    ctx.stroke()
  }
  /** The country that matters has a thick edge, and when it is small a ring that closes in on it. */
  private glow(shape: Shape, u: number) {
    const { ctx, cam } = this, beat = this.still ? 0.5 : 0.5 + Math.sin(this.time / 260) * 0.5
    ctx.beginPath()
    this.outline(shape)
    ctx.strokeStyle = INK
    ctx.lineWidth = (2.6 + beat * 1.6) * u
    ctx.stroke()
    if (shape.size * cam.k > 34 * u) return
    const { x, y } = this.project(shape.lon, shape.lat), near = this.still ? 0 : Math.max(0, 1 - this.time / 700)
    ctx.beginPath()
    ctx.arc(x, y, (20 + beat * 4 + near * 90) * u, 0, 7)
    ctx.strokeStyle = PAPER
    ctx.lineWidth = 7 * u
    ctx.stroke()
    ctx.strokeStyle = MATCH
    ctx.lineWidth = 4 * u
    ctx.stroke()
  }
  private rings(seen: (readonly [Shape, number])[], u: number) {
    const { ctx, scene, cam } = this, r = clamp(cam.k * 0.55, 3.2, 10) * u
    for (const [shape, i] of seen) {
      if (!this.small(shape) || (scene.only && !scene.only.includes(i)) || (scene.known && !scene.known[i])) continue
      const { x, y } = this.project(shape.lon, shape.lat), owner = scene.owned?.[i], known = scene.known?.[i]
      ctx.beginPath()
      ctx.arc(x, y, r, 0, 7)
      ctx.fillStyle = owner?.ink ?? (scene.known ? known === 2 ? TINTS[shape.tint]! : known ? '#fdf2c4' : AWAY : PAPER)
      ctx.globalAlpha = owner || scene.known ? 1 : 0.75
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.strokeStyle = INK
      ctx.lineWidth = 1.4 * u
      ctx.stroke()
    }
  }
  private choice({ shape, lon, lat, ink }: NonNullable<Scene['chosen']>, u: number) {
    const { ctx } = this
    if (shape !== undefined) {
      const its = this.world.shapes[shape]!
      if (this.small(its)) {
        const { x, y } = this.project(its.lon, its.lat)
        ctx.beginPath()
        ctx.arc(x, y, 13 * u, 0, 7)
      } else {
        ctx.beginPath()
        this.outline(its)
      }
      ctx.strokeStyle = INK
      ctx.lineWidth = 7 * u
      ctx.stroke()
      ctx.strokeStyle = '#ffcf21'
      ctx.lineWidth = 3.4 * u
      ctx.stroke()
    }
    this.pin({ lon, lat, ink }, 0, u)
  }
  private trail({ ink, stops, fly }: NonNullable<Scene['trail']>[number], u: number) {
    const { ctx } = this, points = stops.map(([lon, lat]) => this.project(lon, lat)), go = this.still ? 9 : this.time / 420
    ctx.lineCap = 'round'
    for (const [width, colour] of [[6.5, INK], [3.4, ink]] as const) {
      ctx.beginPath()
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1]!, b = points[i]!, part = clamp(go - i + (fly ? points.length : 1), 0, 1)
        if (!part || Math.abs(a.x - b.x) > this.w * 1.2) continue
        // A hop, not a ruler
        const up = Math.min(Math.hypot(b.x - a.x, b.y - a.y) * 0.16, 70 * u)
        ctx.moveTo(a.x, a.y)
        for (let t = 0.1; t <= part + 0.001; t += 0.1) ctx.lineTo(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * up)
      }
      ctx.strokeStyle = colour
      ctx.lineWidth = width * u
      ctx.stroke()
    }
    for (const { x, y } of points) {
      ctx.beginPath()
      ctx.arc(x, y, 4.4 * u, 0, 7)
      ctx.fillStyle = PAPER
      ctx.fill()
      ctx.lineWidth = 2 * u
      ctx.strokeStyle = INK
      ctx.stroke()
    }
  }
  private write(shape: Shape, text: string, size: number, ink: string) {
    const { ctx } = this, { x, y } = this.project(shape.lon, shape.lat)
    ctx.font = `400 ${size}px "Dela Gothic One", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = ink
    ctx.fillText(text, x, y + size * 0.04)
  }
  private stop(shape: Shape, text: string, u: number) {
    const { ctx } = this, { x, y } = this.project(shape.lon, shape.lat)
    ctx.beginPath()
    ctx.arc(x, y, 11 * u, 0, 7)
    ctx.fillStyle = PAPER
    ctx.fill()
    ctx.lineWidth = 2 * u
    ctx.strokeStyle = INK
    ctx.stroke()
    this.write(shape, text, 12 * u, INK)
  }
  /** Where names stand already in this picture, so the next one keeps clear */
  private taken: [left: number, top: number, right: number, bottom: number][] = []
  private label({ lon, lat, text, strong, of }: Label, u: number) {
    const { ctx } = this, { x: left, y: middle } = this.project(lon, lat), size = (strong ? 24 : 15) * u
    ctx.font = strong ? `400 ${size}px "Dela Gothic One", sans-serif` : `700 ${size}px "Sofia Sans", sans-serif`
    const long = ctx.measureText(text).width, edge = long / 2 + 6 * u, x = left > 0 && left < this.w ? clamp(left, edge, this.w - edge) : left
    const wide = of === undefined ? 0 : this.world.shapes[of]!.size * this.cam.k
    let y = of !== undefined && wide < long ? middle + Math.max(38 * u, wide * 0.42 + size) : middle
    for (let tries = 0; tries < 5; tries++) {
      const other = this.taken.find(([left, top, right, bottom]) => x - long / 2 < right && x + long / 2 > left && y - size * 0.5 < bottom && y + size * 0.5 > top)
      if (!other) break
      y = other[3] + size * 0.56
    }
    this.taken.push([x - long / 2, y - size * 0.5, x + long / 2, y + size * 0.5])
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = PAPER
    ctx.lineWidth = size * 0.3
    ctx.strokeText(text, x, y)
    ctx.fillStyle = INK
    ctx.fillText(text, x, y)
  }
  private pin({ lon, lat, ink, on = PAPER, letter, star, label }: Pin, i: number, u: number) {
    const { ctx } = this, { x, y } = this.project(lon, lat), fall = this.still ? 1 : clamp((this.time - i * 130) / 320, 0, 1), s = u * 1.05
    if (!fall) return
    ctx.save()
    ctx.translate(x, y - (1 - fall * fall) * 120 * u)
    ctx.scale(s, s)
    ctx.lineJoin = 'round'
    ctx.strokeStyle = INK
    ctx.fillStyle = ink
    ctx.lineWidth = 2.2
    ctx.beginPath()
    if (star) {
      for (let k = 0; k < 10; k++) ctx.lineTo(Math.sin(k * Math.PI / 5) * (k % 2 ? 5 : 12), -Math.cos(k * Math.PI / 5) * (k % 2 ? 5 : 12))
      ctx.closePath()
    } else {
      // A matchstick with a flag, and its foot is the place.
      ctx.rect(-1.6, -37, 3.2, 37)
      ctx.moveTo(1.6, -36)
      ctx.lineTo(23, -36)
      ctx.lineTo(23, -18)
      ctx.lineTo(1.6, -18)
      ctx.closePath()
    }
    ctx.stroke()
    ctx.fill()
    if (letter) {
      ctx.font = `400 ${letter.length > 1 ? 10 : 13}px "Dela Gothic One", sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = on
      ctx.fillText(letter, 12.5, -26.5)
    }
    ctx.restore()
    if (label && fall === 1) this.label({ ...this.place(x, y + 25 * u), text: label }, u * 1.2)
  }
}
