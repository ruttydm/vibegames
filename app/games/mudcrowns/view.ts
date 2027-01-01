import { AXE, BARE, COLOURS, drawBuilding, drawUnit, drawWild, HAMMER, HIGH, HOE, INK, MATCH, PAPER, SULPHUR, toolFor } from './art'
import { BUILDING, FIGHTING, gap, GATHERING, line, outside, type Building, type Feud, type News, type Shot, type Unit } from './engine'
import { GRASS, growLand, WATER, type Land } from './land'
import { BUILDINGS, CATAPULT, FARM, KNIGHT, MONK, RAM, UNITS, VILLAGER, WALL, WOOD } from './rules'

const DARK = '#171c30', GROUND = '#9cc763', PATCH = '#92bd59', DAMP = '#5aa9d6', DEEP = '#3f8dbd'
/** Sizes to paint at. What is on screen is scaled down from the next one up. */
const SIZES = [0.5, 0.75, 1, 1.5, 2, 3, 4]
const CHUNK = 8

/** A building about to be placed, or a wall about to be drawn. */
export interface Ghost { kind: number; tile: number; from?: number; fine: boolean }
export type Picked = { unit: Unit } | { building: Building } | { tile: number } | undefined
interface Puff { x: number; y: number; z: number; vx: number; vz: number; born: number; life: number; r: number; ink: string }
interface Word { x: number; y: number; text: string; born: number; ink: string }
interface Sprite { canvas: HTMLCanvasElement; x: number; y: number; w: number; h: number }

export class MudView {
  private readonly ctx: CanvasRenderingContext2D
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private ratio = 1
  wide = 0
  high = 0
  /** The place in the middle of the screen, in tiles */
  x = 0
  y = 0
  zoom = 1
  private sprites = new Map<string, Sprite>()
  private chunks = new Map<number, HTMLCanvasElement>()
  private chunkSize = 0
  private readonly looks: Uint8Array
  readonly seen: Uint8Array
  readonly known: Uint8Array
  /** Buildings of others you have come across */
  private readonly met = new Set<number>()
  private readonly fog = document.createElement('canvas')
  private readonly pixels: ImageData
  private lit = -99
  private readonly rows: (() => void)[][] = []
  private puffs: Puff[] = []
  private words: Word[] = []
  private fallen: { x: number; y: number; ink: string; born: number; big: boolean }[] = []
  private facing = new Map<number, boolean>()
  private since = new Map<number, number>()
  private marks: { x: number; y: number; born: number; ink: string }[] = []
  pings: { x: number; y: number; born: number }[] = []
  private readonly base = document.createElement('canvas')
  private based = -1e9

  /** `me` is your town, or -1 for a screen that shows everything. */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly feud: Feud, private readonly me: number) {
    this.ctx = canvas.getContext('2d')!
    const { size } = feud, count = size * size
    this.looks = Uint8Array.from({ length: count }, (_, t) => (Math.imul(t + 11, 2654435761) >>> 13) & 7)
    this.seen = new Uint8Array(count).fill(me < 0 ? 1 : 0)
    this.known = new Uint8Array(count).fill(me < 0 ? 1 : 0)
    // The fog reaches one tile past the edge, so no grass shows through there.
    this.fog.width = this.fog.height = size + 2
    this.base.width = this.base.height = size
    const veil = this.fog.getContext('2d')!
    veil.fillStyle = DARK
    veil.fillRect(0, 0, size + 2, size + 2)
    this.pixels = new ImageData(size, size)
    const home = feud.buildings.find(b => b.team === Math.max(0, me))
    this.x = me < 0 ? size / 2 : home?.x ?? size / 2
    this.y = me < 0 ? size / 2 : home?.y ?? size / 2
    this.measure()
    this.zoom = me < 0 ? 0.9 : Math.min(1.15, Math.max(0.72, Math.min(this.wide, this.high) / 520))
  }

  private measure() {
    const { canvas } = this
    this.ratio = Math.min(2, devicePixelRatio)
    this.wide = canvas.clientWidth
    this.high = canvas.clientHeight
    const w = Math.round(this.wide * this.ratio), h = Math.round(this.high * this.ratio)
    if (!w || !h) return false
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h })
    return true
  }
  /** From a place on the map to CSS pixels, and back. */
  at(x: number, y: number, z = 0): [number, number] {
    const dx = x - this.x, dy = y - this.y
    return [this.wide / 2 + (dx - dy) * 32 * this.zoom, this.high / 2 + ((dx + dy) * 16 - z) * this.zoom]
  }
  where(px: number, py: number): [number, number] {
    const a = (px - this.wide / 2) / 32 / this.zoom, b = (py - this.high / 2) / 16 / this.zoom
    return [this.x + (a + b) / 2, this.y + (b - a) / 2]
  }
  tile(px: number, py: number) {
    const [x, y] = this.where(px, py)
    return this.feud.tileAt(x, y)
  }
  /** Zoom around a point, and shift, in CSS pixels. */
  look(px: number, py: number, factor: number, dx = 0, dy = 0) {
    const [ax, ay] = this.where(px, py)
    this.zoom = Math.min(2.2, Math.max(0.42, this.zoom * factor))
    const [bx, by] = this.where(px + dx, py + dy)
    this.go(this.x + ax - bx, this.y + ay - by)
  }
  go(x: number, y: number) {
    const { size } = this.feud
    this.x = Math.min(size - 1, Math.max(1, x))
    this.y = Math.min(size - 1, Math.max(1, y))
  }

  // ---------------------------------------------------------------- what you can see

  private lookAround() {
    const { feud, seen, known, me } = this
    if (me < 0 || feud.tick - this.lit < 3) return
    this.lit = feud.tick
    seen.fill(0)
    const side = feud.sideOf(me), { size } = feud
    const light = (x: number, y: number, r: number) => {
      const x1 = Math.max(0, Math.floor(x - r)), x2 = Math.min(size - 1, Math.floor(x + r)), y2 = Math.min(size - 1, Math.floor(y + r))
      for (let ty = Math.max(0, Math.floor(y - r)); ty <= y2; ty++) {
        for (let tx = x1; tx <= x2; tx++) {
          const dx = tx + 0.5 - x, dy = ty + 0.5 - y
          if (dx * dx + dy * dy <= r * r) seen[ty * size + tx] = known[ty * size + tx] = 1
        }
      }
    }
    const beaten = feud.towns[me]!.gone
    if (beaten) {
      seen.fill(1)
      known.fill(1)
    } else {
      for (const u of feud.units) if (feud.sideOf(u.team) === side) light(u.x, u.y, UNITS[u.kind]!.sight)
      for (const b of feud.buildings) if (feud.sideOf(b.team) === side) light(b.x, b.y, b.built < 1 ? 2 : BUILDINGS[b.kind]!.sight)
    }
    for (const b of feud.buildings) if (!this.met.has(b.id) && this.sees(b.x, b.y, b.size)) this.met.add(b.id)
    const { data } = this.pixels
    for (let t = 0; t < seen.length; t++) {
      const i = t * 4
      data[i] = 23
      data[i + 1] = 28
      data[i + 2] = 48
      data[i + 3] = seen[t] ? 0 : known[t] ? 110 : 255
    }
    this.fog.getContext('2d')!.putImageData(this.pixels, 1, 1)
  }
  private sees(x: number, y: number, size = 1) {
    if (size === 1) return !!this.seen[this.feud.tileAt(x, y)]
    const half = size / 2 - 0.5
    for (let dy = -half; dy <= half; dy++) for (let dx = -half; dx <= half; dx++) if (this.seen[this.feud.tileAt(x + dx, y + dy)]) return true
    return false
  }
  private shows(b: Building) {
    return this.me < 0 || this.met.has(b.id) || this.feud.sideOf(b.team) === this.feud.sideOf(this.me)
  }

  // ---------------------------------------------------------------- picking

  /** What is under a finger or the mouse: people first, then buildings, then what grows there. */
  pick(px: number, py: number, reach: number): Picked {
    const { feud, zoom } = this
    let best: Unit | undefined, least = reach
    for (const unit of feud.units) {
      if (!this.sees(unit.x, unit.y)) continue
      const [x, y] = this.at(unit.x, unit.y, unit.kind === KNIGHT || unit.kind === RAM ? 16 : 11), far = Math.hypot(px - x, (py - y) * 0.8) - (unit.team === this.me ? 3 : 0)
      if (far < least) [best, least] = [unit, far]
    }
    if (best) return { unit: best }
    for (let up = 72; up >= 0; up -= 6) {
      const building = feud.building(feud.lot[this.tile(px, py + up * zoom)]!)
      if (building && this.shows(building) && (up <= 2 || up <= HIGH[building.kind]! * 0.8)) return { building }
    }
    for (const up of [30, 16, 0]) {
      const tile = this.tile(px, py + up * zoom), kind = feud.land.kind[tile]!
      if (kind >= 0 && this.known[tile] && (kind === WOOD || up < 20)) return { tile }
    }
  }
  /** Your people in a box on the screen: soldiers when there are any, or else villagers. */
  inBox([ax, ay, bx, by]: [number, number, number, number], team: number) {
    const all = this.feud.units.filter((unit) => {
      if (unit.team !== team) return false
      const [x, y] = this.at(unit.x, unit.y, 10)
      return x > Math.min(ax, bx) - 6 && x < Math.max(ax, bx) + 6 && y > Math.min(ay, by) - 6 && y < Math.max(ay, by) + 6
    })
    const army = all.filter(unit => unit.kind !== VILLAGER)
    return (army.length ? army : all).map(unit => unit.id)
  }
  get box(): [number, number, number, number] {
    return [0, 0, this.wide, this.high]
  }

  // ---------------------------------------------------------------- news

  tell(item: News, now: number) {
    const { x, y } = item, ours = item.team === this.me
    if (item.type === 'raid') {
      if (ours) this.pings.push({ x, y, born: now })
      return
    }
    if (item.type === 'learned') {
      if (ours || this.me < 0) for (let i = 0; i < 16; i++) this.puff(x + (Math.random() - 0.5) * 2, y + (Math.random() - 0.5) * 2, 30, SULPHUR, now, 4, 40)
      return
    }
    if (!this.sees(x, y)) return
    if (item.type === 'hit') {
      if (item.kind === CATAPULT) {
        for (let i = 0; i < 12; i++) this.puff(x + (Math.random() - 0.5), y + (Math.random() - 0.5), 4, i % 2 ? '#8d7a55' : '#c9b388', now, 7, 26)
      } else if (!this.calm) this.puff(x, y, 12, PAPER, now, 3, 8)
    } else if (item.type === 'dead') {
      this.fallen.push({ x, y, ink: COLOURS[item.team]![0], born: now, big: item.kind === RAM || item.kind === CATAPULT || item.kind === KNIGHT })
      if (this.fallen.length > 90) this.fallen.shift()
    } else if (item.type === 'fell') {
      const { size } = BUILDINGS[item.kind]!
      for (let i = 0; i < size * 9; i++) this.puff(x + (Math.random() - 0.5) * size, y + (Math.random() - 0.5) * size, Math.random() * 24, i % 3 ? '#b9a98a' : '#6e6455', now, 9, 18)
    } else if (item.type === 'turned') this.words.push({ x, y, text: 'Amen!', born: now, ink: SULPHUR })
    else if (item.type === 'built' && ours) for (let i = 0; i < 8; i++) this.puff(x + (Math.random() - 0.5) * 2, y + (Math.random() - 0.5) * 2, 6, PAPER, now, 5, 20)
  }
  private puff(x: number, y: number, z: number, ink: string, now: number, r: number, up: number) {
    if (this.puffs.length < 260) this.puffs.push({ x, y, z, vx: (Math.random() - 0.5) * 0.9, vz: up * (0.5 + Math.random()), born: now, life: 500 + Math.random() * 500, r: r * (0.6 + Math.random() * 0.6), ink })
  }

  /** Show where an order went. */
  mark(x: number, y: number, now: number, foe = false) {
    this.marks.push({ x, y, born: now, ink: foe ? '#ff6b5c' : PAPER })
  }

  // ---------------------------------------------------------------- drawing

  /** `part` is how far we are into the next tick, from 0 to 1. */
  draw(now: number, part: number, chosen: ReadonlySet<number>, ghost?: Ghost, box?: [number, number, number, number]) {
    if (!this.measure()) return
    this.lookAround()
    const { ctx, feud, zoom, ratio } = this, { size } = feud, scale = zoom * ratio
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = DARK
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height)
    const [ox, oy] = this.at(0, 0)
    this.ground(scale, ox * ratio, oy * ratio)

    // Everything that stands up is drawn from the back to the front.
    const rows = this.rows
    while (rows.length < size * 4 + 8) rows.push([])
    for (const row of rows) row.length = 0
    const put = (depth: number, paint: () => void) => rows[Math.min(rows.length - 1, Math.max(0, Math.floor(depth * 2)))]!.push(paint)
    const shown = (x: number, y: number, r: number) => {
      const [px, py] = this.at(x, y)
      return px > -r * zoom && px < this.wide + r * zoom && py > -40 * zoom && py < this.high + (r + 20) * zoom
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    for (const f of this.fallen) this.lie(f, now)
    this.fallen = this.fallen.filter(f => now - f.born < 9000)

    const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = [this.where(0, 0), this.where(this.wide, 0), this.where(0, this.high + 60 * zoom), this.where(this.wide, this.high + 60 * zoom)]
    const y1 = Math.max(0, Math.floor(Math.min(ay, by, cy, dy))), y2 = Math.min(size - 1, Math.ceil(Math.max(ay, by, cy, dy)))
    const x1 = Math.max(0, Math.floor(Math.min(ax, bx, cx, dx))), x2 = Math.min(size - 1, Math.ceil(Math.max(ax, bx, cx, dx)))
    for (let ty = y1; ty <= y2; ty++) {
      for (let tx = x1; tx <= x2; tx++) {
        const t = ty * size + tx, kind = feud.land.kind[t]!
        if (kind < 0 || !this.known[t] || !shown(tx + 0.5, ty + 0.5, 40)) continue
        const look = this.looks[t]!, off = kind === WOOD ? ((look >> 1) - 1.5) * 0.12 : 0, poor = feud.land.left[t]! <= 0
        put(tx + ty + 1, () => this.stamp(`w${kind},${look & 3},${poor}`, 34, 62, 14, c => drawWild(c, kind, look & 3, poor), tx + 0.5 + off, ty + 0.5 - off))
      }
    }
    for (const b of feud.buildings) {
      if (!this.shows(b) || !shown(b.x, b.y, 110)) continue
      if (b.kind === FARM) this.house(b, chosen.has(b.id), now)
      else put(b.x + b.y + (b.size > 1 ? 0.2 : 0), () => this.house(b, chosen.has(b.id), now))
    }
    for (const u of feud.units) {
      const x = u.px + (u.x - u.px) * part, y = u.py + (u.y - u.py) * part
      if (!this.sees(x, y) || !shown(x, y, 40)) continue
      put(x + y, () => this.person(u, x, y, chosen.has(u.id), now))
    }
    for (const row of rows) for (const paint of row) paint()

    for (const shot of feud.shots) if (this.sees(shot.x, shot.y) || this.sees(shot.tx, shot.ty)) this.fly(shot, feud.tick - 1 + part)
    this.smoke(now)
    if (this.me >= 0) {
      ctx.setTransform(32 * scale, 16 * scale, -32 * scale, 16 * scale, ox * ratio, oy * ratio)
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(this.fog, -1, -1)
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    for (const id of chosen) this.meeting(id)
    this.marks = this.marks.filter(m => now - m.born < 600)
    for (const m of this.marks) {
      const t = (now - m.born) / 600, [x, y] = this.spot(m.x, m.y)
      ctx.strokeStyle = m.ink
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.ellipse(x, y, 24 * (1 - t) + 3, 12 * (1 - t) + 1.5, 0, 0, 7)
      ctx.stroke()
    }
    if (ghost) this.ghost(ghost)
    this.speak(now)
    if (box) {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.fillStyle = '#fdfaf026'
      ctx.strokeStyle = PAPER
      ctx.lineWidth = 2
      ctx.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1])
      ctx.strokeRect(box[0], box[1], box[2] - box[0], box[3] - box[1])
    }
  }
  /** A place on the map in the units everything is drawn in */
  private spot(x: number, y: number, z = 0): [number, number] {
    const [px, py] = this.at(x, y, z)
    return [px / this.zoom, py / this.zoom]
  }
  private bucket(scale: number) {
    return SIZES.find(s => s >= scale * 0.98) ?? 4
  }
  /** Draw something once at this size, and use the picture from then on. */
  private stamp(key: string, side: number, up: number, down: number, paint: (ctx: CanvasRenderingContext2D) => void, x: number, y: number, flip = false, cut = 0) {
    const k = this.bucket(this.zoom * this.ratio), name = k + key
    let sprite = this.sprites.get(name)
    if (!sprite) {
      if (this.sprites.size > 1200) this.sprites.clear()
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(side * 2 * k)
      canvas.height = Math.ceil((up + down) * k)
      const ctx = canvas.getContext('2d')!
      ctx.setTransform(k, 0, 0, k, side * k, up * k)
      paint(ctx)
      sprite = { canvas, x: side, y: up, w: side * 2, h: up + down }
      this.sprites.set(name, sprite)
    }
    const [px, py] = this.spot(x, y), { ctx } = this, hide = sprite.h * cut
    if (!flip) ctx.drawImage(sprite.canvas, 0, hide * k, sprite.w * k, (sprite.h - hide) * k, px - sprite.x, py - sprite.y + hide, sprite.w, sprite.h - hide)
    else {
      ctx.save()
      ctx.translate(px, 0)
      ctx.scale(-1, 1)
      ctx.drawImage(sprite.canvas, -sprite.x, py - sprite.y, sprite.w, sprite.h)
      ctx.restore()
    }
  }

  private ground(scale: number, ox: number, oy: number) {
    const k = Math.min(2, this.bucket(scale)), { ctx } = this, { size } = this.feud
    if (k !== this.chunkSize || this.chunks.size > 90) {
      this.chunks.clear()
      this.chunkSize = k
    }
    const w = CHUNK * 64, h = CHUNK * 32
    ctx.setTransform(scale, 0, 0, scale, ox, oy)
    for (let cy = 0; cy < size / CHUNK; cy++) {
      for (let cx = 0; cx < size / CHUNK; cx++) {
        const x = (cx - cy) * CHUNK * 32, y = (cx + cy) * CHUNK * 16, left = x * scale + ox, top = y * scale + oy
        if (left - w / 2 * scale > this.canvas.width || left + w / 2 * scale < 0 || top > this.canvas.height || top + h * scale < 0) continue
        const key = cy * 64 + cx
        let chunk = this.chunks.get(key)
        if (!chunk) {
          chunk = document.createElement('canvas')
          chunk.width = Math.ceil((w + 4) * k)
          chunk.height = Math.ceil((h + 4) * k)
          const paint = chunk.getContext('2d')!
          paint.setTransform(k, 0, 0, k, (w / 2 + 2) * k, 2 * k)
          this.pave(paint, cx * CHUNK, cy * CHUNK)
          this.chunks.set(key, chunk)
        }
        ctx.drawImage(chunk, x - w / 2 - 2, y - 2, w + 4, h + 4)
      }
    }
  }
  private pave(ctx: CanvasRenderingContext2D, x0: number, y0: number) {
    const { size, land } = this.feud, last = Math.min(size, x0 + CHUNK), end = Math.min(size, y0 + CHUNK)
    const diamond = (x: number, y: number, grow: number) => {
      const px = (x - x0 - y + y0) * 32, py = (x - x0 + y - y0) * 16
      ctx.beginPath()
      ctx.moveTo(px, py - grow / 2)
      ctx.lineTo(px + 32 + grow, py + 16)
      ctx.lineTo(px, py + 32 + grow / 2)
      ctx.lineTo(px - 32 - grow, py + 16)
      ctx.fill()
    }
    for (let y = y0; y < end; y++) {
      for (let x = x0; x < last; x++) {
        const t = y * size + x, look = this.looks[t]!, px = (x - x0 - y + y0) * 32, py = (x - x0 + y - y0) * 16 + 16
        ctx.fillStyle = (Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? GROUND : PATCH
        diamond(x, y, 1)
        if (land.ground[t] !== GRASS) continue
        ctx.strokeStyle = '#7ca648'
        ctx.lineWidth = 1.6
        ctx.lineCap = 'round'
        if (look < 2) {
          ctx.beginPath()
          ctx.moveTo(px - 4 + look * 9, py + 3)
          ctx.lineTo(px - 6 + look * 9, py - 3)
          ctx.moveTo(px - 2 + look * 9, py + 3)
          ctx.lineTo(px + look * 9, py - 4)
          ctx.stroke()
        } else if (look === 7 && (x * 7 + y * 3) % 5 === 0) {
          for (const [dx, dy, ink] of [[-6, 0, PAPER], [3, 4, SULPHUR], [6, -3, PAPER]] as const) {
            ctx.fillStyle = ink
            ctx.fillRect(px + dx, py + dy, 2.6, 2.6)
          }
        }
      }
    }
    for (let y = y0; y < end; y++) {
      for (let x = x0; x < last; x++) {
        const t = y * size + x, kind = land.ground[t]!, px = (x - x0 - y + y0) * 32, py = (x - x0 + y - y0) * 16 + 16
        if (kind === GRASS) continue
        const same = (dx: number, dy: number) => x + dx < 0 || y + dy < 0 || x + dx >= size || y + dy >= size || land.ground[t + dx + dy * size] === kind
        if (kind === WATER) {
          ctx.fillStyle = DAMP
          diamond(x, y, 0.6)
          ctx.lineWidth = 3
          ctx.strokeStyle = '#e3d6a2'
          const edge = (ax: number, ay: number, bx: number, by: number) => {
            ctx.beginPath()
            ctx.moveTo(px + ax, py + ay)
            ctx.lineTo(px + bx, py + by)
            ctx.stroke()
          }
          if (!same(0, -1)) edge(0, -16, 32, 0)
          if (!same(-1, 0)) edge(-32, 0, 0, -16)
          if (!same(1, 0)) edge(0, 16, 32, 0)
          if (!same(0, 1)) edge(-32, 0, 0, 16)
          if (this.looks[t]! % 3 === 0) {
            ctx.strokeStyle = DEEP
            ctx.lineWidth = 2
            ctx.beginPath()
            ctx.moveTo(px - 10, py)
            ctx.quadraticCurveTo(px - 5, py - 4, px, py)
            ctx.quadraticCurveTo(px + 5, py + 4, px + 10, py)
            ctx.stroke()
          }
        } else {
          ctx.fillStyle = '#7f8599'
          diamond(x, y, 0.6)
          ctx.strokeStyle = INK
          ctx.lineWidth = 1.6
          const high = 16 + this.looks[t]! * 2.4
          for (const [ink, dots] of [['#b9bfce', [[-26, 2], [-12, -high], [4, -high - 5], [8, 10], [-6, 12]]], ['#8790a8', [[4, -high - 5], [20, -high + 8], [28, 2], [8, 10]]]] as const) {
            ctx.fillStyle = ink
            ctx.beginPath()
            for (const [dx, dy] of dots) ctx.lineTo(px + dx, py + dy)
            ctx.closePath()
            ctx.fill()
            ctx.stroke()
          }
        }
      }
    }
  }

  private house(b: Building, chosen: boolean, now: number) {
    const { ctx } = this, { kind, team, size } = b, age = this.feud.towns[team]!.age, most = BUILDINGS[kind]!.hp
    const key = `b${kind},${team},${age}`, side = size * 32 + 14, up = size * 16 + HIGH[kind]! + 20, down = size * 16 + 8
    if (chosen) this.outline(b, team === this.me ? PAPER : MATCH)
    if (b.built < 1) {
      this.plot(b, '#b08a55')
      ctx.globalAlpha = 0.28
      this.stamp(key, side, up, down, c => drawBuilding(c, kind, age, COLOURS[team]!), b.x, b.y)
      ctx.globalAlpha = 1
      this.stamp(key, side, up, down, c => drawBuilding(c, kind, age, COLOURS[team]!), b.x, b.y, false, 0.96 * (1 - b.built))
      if (b.built > 0 || chosen) this.bar(b.x, b.y, HIGH[kind]! + 12, b.built, SULPHUR, size * 22)
      return
    }
    this.stamp(key, side, up, down, c => drawBuilding(c, kind, age, COLOURS[team]!), b.x, b.y)
    const share = b.hp / most
    if (share < 0.55 && kind !== WALL && kind !== FARM) {
      const fires = Math.ceil((0.55 - share) * 2.4 * size)
      for (let i = 0; i < fires; i++) {
        const a = (i * 2.4 + b.id) % 6.3, [px, py] = this.spot(b.x + Math.cos(a) * size * 0.3, b.y + Math.sin(a) * size * 0.3, 14 + (i * 7) % 16)
        const h = 13 + (this.calm ? 0 : Math.sin(now / 90 + i * 2) * 4)
        for (const [ink, s] of [[MATCH, 1], [SULPHUR, 0.55]] as const) {
          ctx.fillStyle = ink
          ctx.beginPath()
          ctx.moveTo(px - 6 * s, py)
          ctx.quadraticCurveTo(px - 7 * s, py - h * 0.5 * s, px + Math.sin(now / 130 + i) * 2, py - h * 1.5 * s)
          ctx.quadraticCurveTo(px + 8 * s, py - h * 0.5 * s, px + 6 * s, py)
          ctx.fill()
        }
      }
    }
    if (chosen || (share < 1 && this.feud.tick - b.burnt < 40)) this.bar(b.x, b.y, HIGH[kind]! + 14, share, this.health(share), size * 22)
  }
  private health(share: number) {
    return share > 0.6 ? '#7ddb5c' : share > 0.3 ? SULPHUR : '#ff6b5c'
  }
  private plot(b: { tx: number; ty: number; size: number }, ink: string, line = INK, grow = 0) {
    const { ctx } = this, { tx, ty, size } = b
    ctx.beginPath()
    for (const [x, y] of [[tx - grow, ty - grow], [tx + size + grow, ty - grow], [tx + size + grow, ty + size + grow], [tx - grow, ty + size + grow]] as const) ctx.lineTo(...this.spot(x, y))
    ctx.closePath()
    ctx.fillStyle = ink
    ctx.fill()
    ctx.strokeStyle = line
    ctx.lineWidth = 2
    ctx.stroke()
  }
  private outline(b: Building, ink: string) {
    this.plot(b, ink + '40', ink, 0.1)
  }
  private bar(x: number, y: number, z: number, share: number, ink: string, wide: number) {
    const { ctx } = this, [px, py] = this.spot(x, y, z)
    ctx.fillStyle = INK
    ctx.fillRect(px - wide / 2 - 1.5, py - 1.5, wide + 3, 7)
    ctx.fillStyle = ink
    ctx.fillRect(px - wide / 2, py, wide * Math.max(0, Math.min(1, share)), 4)
  }

  private person(u: Unit, x: number, y: number, chosen: boolean, now: number) {
    const { ctx } = this, { kind, team } = u
    // To the right on the screen is x up and y down.
    const right = u.fx - u.fy
    if (Math.abs(right) > 0.15 || !this.facing.has(u.id)) this.facing.set(u.id, right < 0)
    const flip = this.facing.get(u.id)!
    let frame = 0
    if (u.pose === 1) frame = Math.floor(now / (kind === KNIGHT ? 90 : 130) + u.id) % 4
    else if (u.pose === 2) {
      if (u.task === FIGHTING && kind !== MONK) {
        // The blow falls when the count starts again.
        const { load } = UNITS[kind]!, t = load - u.cool
        frame = t < load * 0.22 ? 2 : t < load * 0.4 ? 3 : t < load * 0.7 ? 0 : 1
      } else frame = Math.floor(now / 170 + u.id) % 4
    }
    const tool = kind !== VILLAGER ? BARE : u.task === BUILDING ? HAMMER : u.task === GATHERING ? (u.trade === 0 && u.tile >= 0 ? BARE : toolFor(u.trade)) : u.task === FIGHTING ? AXE : BARE
    const cargo = kind === VILLAGER && u.load > 4 ? u.cargo : -1
    if (chosen) {
      const [px, py] = this.spot(x, y), big = kind === RAM || kind === CATAPULT || kind === KNIGHT
      ctx.beginPath()
      ctx.ellipse(px, py, big ? 21 : 12, big ? 10 : 6, 0, 0, 7)
      ctx.fillStyle = '#fdfaf055'
      ctx.fill()
      ctx.strokeStyle = PAPER
      ctx.lineWidth = 2.4
      ctx.stroke()
    }
    this.stamp(`u${kind},${team},${u.pose},${frame},${tool === HOE && u.pose !== 2 ? BARE : tool},${cargo}`, 42, 52, 14, c => drawUnit(c, kind, COLOURS[team]!, u.pose, frame, tool, cargo), x, y, flip)
    if (kind === MONK && u.task === FIGHTING && u.pose === 2 && u.load) {
      const foe = this.feud.unit(u.mark)
      if (foe) this.halo(foe.x, foe.y, now)
    }
    const share = u.hp / UNITS[kind]!.hp
    if (share < 1 && (chosen || this.fresh(u, now))) this.bar(x, y, kind === KNIGHT ? 48 : kind === RAM || kind === CATAPULT ? 42 : 35, share, this.health(share), 20)
  }
  /** Health shows for a while after a blow. */
  private fresh(u: Unit, now: number) {
    const key = u.id * 1000 + Math.ceil(u.hp)
    const before = this.since.get(u.id)
    if (before === undefined || Math.floor(before) !== key) {
      if (this.since.size > 3000) this.since.clear()
      this.since.set(u.id, key)
      this.shown.set(u.id, now)
    }
    return now - (this.shown.get(u.id) ?? 0) < 2500
  }
  private readonly shown = new Map<number, number>()
  private halo(x: number, y: number, now: number) {
    const { ctx } = this, [px, py] = this.spot(x, y, 36)
    ctx.strokeStyle = SULPHUR
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.ellipse(px, py, 8 + (this.calm ? 0 : Math.sin(now / 120) * 2), 3.4, 0, 0, 7)
    ctx.stroke()
  }
  private lie({ x, y, ink, born, big }: { x: number; y: number; ink: string; born: number; big: boolean }, now: number) {
    if (!this.sees(x, y)) return
    const { ctx } = this, [px, py] = this.spot(x, y), s = big ? 1.7 : 1, turn = (born % 7) < 3 ? -1 : 1
    ctx.globalAlpha = Math.min(1, (9000 - now + born) / 2000)
    ctx.fillStyle = INK
    ctx.fillRect(px - 8 * s, py - 3.5 * s, 16 * s, 6.5 * s)
    ctx.fillStyle = ink
    ctx.fillRect(px - 6.5 * s, py - 2.3 * s, 9 * s, 4 * s)
    ctx.fillStyle = '#f2c196'
    ctx.beginPath()
    ctx.arc(px + 6 * s * turn, py - 0.5 * s, 2.6 * s, 0, 7)
    ctx.fill()
    ctx.globalAlpha = 1
  }

  private fly(shot: Shot, tick: number) {
    const { ctx } = this, t = Math.min(1, Math.max(0, (tick - shot.born) / (shot.lands - shot.born))), stone = shot.kind === CATAPULT, far = gap(shot.x, shot.y, shot.tx, shot.ty)
    const rise = (at: number) => 16 + Math.sin(at * Math.PI) * far * (stone ? 15 : 4.5)
    const [x, y] = this.spot(shot.x + (shot.tx - shot.x) * t, shot.y + (shot.ty - shot.y) * t, rise(t))
    if (stone) {
      ctx.fillStyle = INK
      ctx.beginPath()
      ctx.arc(x, y, 6.5, 0, 7)
      ctx.fill()
      ctx.fillStyle = '#a5abbd'
      ctx.beginPath()
      ctx.arc(x - 1, y - 1, 4.4, 0, 7)
      ctx.fill()
      return
    }
    const before = Math.max(0, t - 0.5 / Math.max(1, far)), [ax, ay] = this.spot(shot.x + (shot.tx - shot.x) * before, shot.y + (shot.ty - shot.y) * before, rise(before))
    ctx.strokeStyle = INK
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.lineTo(x, y)
    ctx.stroke()
  }
  private smoke(now: number) {
    const { ctx } = this
    this.puffs = this.puffs.filter(p => now - p.born < p.life)
    for (const p of this.puffs) {
      const t = (now - p.born) / p.life, [x, y] = this.spot(p.x + p.vx * t, p.y - p.vx * t, p.z + p.vz * t)
      ctx.globalAlpha = 1 - t * t
      ctx.fillStyle = p.ink
      ctx.beginPath()
      ctx.arc(x, y, p.r * (0.6 + t), 0, 7)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
  private speak(now: number) {
    const { ctx } = this
    this.words = this.words.filter(w => now - w.born < 1600)
    ctx.font = '700 15px "Sofia Sans", sans-serif'
    ctx.textAlign = 'center'
    for (const w of this.words) {
      const [x, y] = this.spot(w.x, w.y, 44 + (now - w.born) / 80)
      ctx.lineWidth = 4
      ctx.strokeStyle = INK
      ctx.strokeText(w.text, x, y)
      ctx.fillStyle = w.ink
      ctx.fillText(w.text, x, y)
    }
  }
  /** Where new people of this building go. */
  private meeting(id: number) {
    const b = this.feud.building(id)
    if (!b || b.team !== this.me || b.built < 1 || b.mt === -1 || !(BUILDINGS[b.kind]!.beds || b.kind > 3)) return
    if (outside(b, b.mx, b.my) < 0.1) return
    const { ctx } = this, [ax, ay] = this.spot(b.x, b.y), [x, y] = this.spot(b.mx, b.my)
    ctx.strokeStyle = PAPER
    ctx.lineWidth = 2
    ctx.setLineDash([6, 6])
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.lineTo(x, y)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.strokeStyle = INK
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x, y - 26)
    ctx.stroke()
    ctx.fillStyle = COLOURS[b.team]![0]
    ctx.beginPath()
    ctx.moveTo(x, y - 26)
    ctx.lineTo(x + 15, y - 20)
    ctx.lineTo(x, y - 14)
    ctx.fill()
  }
  private ghost({ kind, tile, from, fine }: Ghost) {
    const { size } = this.feud, ink = fine ? '#7ddb5c' : '#ff6b5c', { ctx } = this, { size: wide } = BUILDINGS[kind]!
    const tiles = from === undefined ? [tile] : line(size, from, tile)
    for (const t of tiles) {
      const tx = t % size, ty = Math.floor(t / size), ok = from === undefined ? fine : this.feud.fits(kind, tx, ty)
      this.plot({ tx, ty, size: wide }, (ok ? ink : '#ff6b5c') + '66', ok ? ink : '#ff6b5c')
      ctx.globalAlpha = 0.75
      const team = Math.max(0, this.me), { age } = this.feud.towns[team]!
      this.stamp(`b${kind},${team},${age}`, wide * 32 + 14, wide * 16 + HIGH[kind]! + 20, wide * 16 + 8, c => drawBuilding(c, kind, age, COLOURS[team]!), tx + wide / 2, ty + wide / 2)
      ctx.globalAlpha = 1
    }
  }

  // ---------------------------------------------------------------- the small map

  /** From the small map to the big one, both in CSS pixels of that canvas. */
  fromMini(px: number, py: number, wide: number, high: number): [number, number] {
    const { size } = this.feud, a = (px - wide / 2) / (wide / 2 / size), b = py / (high / 2 / size)
    return [(a + b) / 2, (b - a) / 2]
  }
  mini(canvas: HTMLCanvasElement, now: number) {
    const ratio = Math.min(2, devicePixelRatio), w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio)
    if (!w || !h) return
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h })
    const { feud } = this, { size, land } = feud, ctx = canvas.getContext('2d')!, k = w / 2 / size, j = h / 2 / size
    if (now - this.based > 900) {
      this.based = now
      const image = new ImageData(size, size), { data } = image
      for (let t = 0; t < size * size; t++) {
        const b = feud.building(feud.lot[t]!)
        let ink = tint(land, t)
        if (b && this.shows(b)) ink = [1, 3, 5].map(i => parseInt(COLOURS[b.team]![0].slice(i, i + 2), 16))
        const dim = this.known[t] ? this.seen[t] ? 1 : 0.62 : 0
        for (let i = 0; i < 3; i++) data[t * 4 + i] = ink[i]! * dim + [23, 28, 48][i]! * (1 - dim)
        data[t * 4 + 3] = 255
      }
      this.base.getContext('2d')!.putImageData(image, 0, 0)
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.setTransform(k, j, -k, j, w / 2, 0)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(this.base, 0, 0)
    ctx.strokeStyle = '#5b6484'
    ctx.lineWidth = 1.2 / k
    ctx.strokeRect(0, 0, size, size)
    const dot = Math.max(1, 1.3 / k)
    for (const u of feud.units) {
      if (!this.sees(u.x, u.y)) continue
      ctx.fillStyle = COLOURS[u.team]![0]
      ctx.fillRect(u.x - dot / 2, u.y - dot / 2, dot, dot)
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    const small = (x: number, y: number): [number, number] => [w / 2 + (x - y) * k, (x + y) * j]
    const corners = [[0, 0], [this.wide, 0], [this.wide, this.high], [0, this.high]].map(([px, py]) => small(...this.where(px!, py!)))
    ctx.strokeStyle = PAPER
    ctx.lineWidth = 1.5 * ratio
    ctx.beginPath()
    for (const [x, y] of corners) ctx.lineTo(x, y)
    ctx.closePath()
    ctx.stroke()
    this.pings = this.pings.filter(p => now - p.born < 5000)
    for (const p of this.pings) {
      const [x, y] = small(p.x, p.y)
      ctx.strokeStyle = MATCH
      ctx.lineWidth = 2.5 * ratio
      ctx.beginPath()
      ctx.arc(x, y, (4 + ((now - p.born) / 60) % 12) * ratio, 0, 7)
      ctx.stroke()
    }
  }
}

const TINTS = [[217, 72, 43], [47, 107, 58], [255, 207, 33], [225, 228, 238]]
function tint({ ground, kind }: Land, t: number): readonly number[] {
  return ground[t] === WATER ? [90, 169, 214] : ground[t] ? [127, 133, 153] : kind[t]! >= 0 ? TINTS[kind[t]!]! : [156, 199, 99]
}
/** A map as it looks from above, for choosing one. The towns are dots. */
export function mapPicture(map: string, towns: number, inks: string[]) {
  const land = growLand(map, towns, 11), { size } = land, flat = document.createElement('canvas'), canvas = document.createElement('canvas')
  flat.width = flat.height = size
  const image = new ImageData(size, size)
  for (let t = 0; t < size * size; t++) image.data.set([...tint(land, t), 255], t * 4)
  flat.getContext('2d')!.putImageData(image, 0, 0)
  canvas.width = 440
  canvas.height = 220
  const ctx = canvas.getContext('2d')!, k = 220 / size
  ctx.setTransform(k, k / 2, -k, k / 2, 220, 0)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(flat, 0, 0)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  land.homes.forEach(([x, y], i) => {
    ctx.beginPath()
    ctx.ellipse(220 + (x - y) * k, (x + y) * k / 2, 11, 7, 0, 0, 7)
    ctx.fillStyle = inks[i]!
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = INK
    ctx.stroke()
  })
  return canvas.toDataURL()
}
