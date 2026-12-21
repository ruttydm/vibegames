import {
  type Animal,
  type State,
  center,
  tile,
  W,
  H,
  C,
  S,
  TILES,
  distance,
  type Point,
  habitats
} from './engine'
import { clamp } from './genome'
import { ocean, oval, organism, line, ring, type Context } from './art'
import type { makeSprites } from './sprites'

export class Microscope {
  x = W / 2
  y = H / 2
  z = 1
  w = 1
  h = 1
  bg?: HTMLCanvasElement
  seed = -1
  sprites?: Awaited<ReturnType<typeof makeSprites>>
  cursor?: Point
  previous = new Map<number, Animal>()
  current = new Map<number, Animal>()
  changed = 0
  constructor(
    public c: Context,
    public mini: Context
  ) {}
  reset() {
    this.x = W / 2
    this.y = H / 2
    this.z = clamp(this.w / 940, 0.68, 1.4)
  }
  point(x: number, y: number) {
    return {
      x: clamp((x - this.w / 2) / this.z + this.x, 0, W - 1),
      y: clamp((y - this.h / 2) / this.z + this.y, 0, H - 1)
    }
  }
  zoom(f: number, x = this.w / 2, y = this.h / 2) {
    const before = this.point(x, y)
    this.z = clamp(this.z * f, Math.min(this.w / W, this.h / H), 5)
    this.x = before.x - (x - this.w / 2) / this.z
    this.y = before.y - (y - this.h / 2) / this.z
  }
  nearest(p: Point) {
    let nearest: Animal | undefined,
      best = Math.max(36, 20 / this.z) ** 2
    for (const a of this.current.values()) {
      const d = distance(a, p)
      if (d < best) {
        nearest = a
        best = d
      }
    }
    return nearest
  }
  update(s: State, reset: boolean) {
    if (reset || s.seed !== this.seed) {
      this.previous.clear()
      this.current.clear()
      this.sprites?.clear()
      this.bg = ocean(s)
      this.seed = s.seed
      this.reset()
    }
    this.changed = performance.now()
    this.previous = this.current
    this.current = new Map(s.animals.map((a) => [a.id, a]))
  }
  minimap(s: State) {
    const c = this.mini
    c.drawImage(this.bg!, 0, 0, 192, 128)
    for (const a of s.animals) {
      c.fillStyle = 'hsl(' + s.strains[a.group]!.dna.hue + ' 85% 70%)'
      c.fillRect(a.x / 16, a.y / 16, 2, 2)
    }
    c.strokeStyle = '#e7fffb'
    c.lineWidth = 1.4
    c.strokeRect(
      (this.x - this.w / 2 / this.z) / 16,
      (this.y - this.h / 2 / this.z) / 16,
      this.w / this.z / 16,
      this.h / this.z / 16
    )
  }
  draw(
    s: State,
    selected: number,
    track: boolean,
    map: number,
    radius: number,
    tool: number,
    t: number,
    cinema: boolean
  ) {
    const c = this.c,
      canvas = c.canvas,
      w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h || !this.bg) return
    if (w !== this.w || h !== this.h) {
      const initial = this.w === 1
      this.w = w
      this.h = h
      const scale = Math.min(1.6, window.devicePixelRatio)
      canvas.width = w * scale
      canvas.height = h * scale
      c.setTransform(scale, 0, 0, scale, 0, 0)
      if (initial) this.reset()
    }
    const watched = this.current.get(selected)
    if (track && watched) {
      this.x += (watched.x - this.x) * 0.17
      this.y += (watched.y - this.y) * 0.17
    }
    const z = (this.z = Math.max(this.z, Math.min(w / W, h / H))),
      dx = w / 2 / z,
      dy = h / 2 / z
    this.x = clamp(this.x, Math.min(dx, W / 2), Math.max(W / 2, W - dx))
    this.y = clamp(this.y, Math.min(dy, H / 2), Math.max(H / 2, H - dy))
    c.fillStyle = '#040d18'
    c.fillRect(0, 0, w, h)
    c.save()
    c.translate(w / 2, h / 2)
    c.scale(z, z)
    c.translate(-this.x, -this.y)
    c.drawImage(this.bg, 0, 0)
    if (s.ice) {
      c.fillStyle = '#b8f5ff44'
      c.fillRect(0, 0, W, H)
    }
    const heat = new Float32Array(TILES),
      distinct = new Set<number>()
    if (map)
      for (const a of s.animals) {
        const i = tile(a.x, a.y),
          v = s.strains[a.group]!
        if (map === 1) heat[i]! += 0.24
        if (map === 2 && !distinct.has(i + TILES * a.group)) {
          heat[i]! += 0.32
          distinct.add(i + TILES * a.group)
        }
        if (map === 3 && v.dna.cells.some((p) => p.type === 2)) heat[i]! += 0.55
        if (map === 6) heat[i]! += a.energy / 190
        if (map === 9) heat[i] = v.dna.hue + 1
      }
    for (let i = 0; i < TILES; i++) {
      const p = s.land[i]!,
        x = (i % C) * S,
        y = Math.floor(i / C) * S
      if (Math.abs(x - this.x) > dx + S || Math.abs(y - this.y) > dy + S) continue
      if (p.rock) {
        c.fillStyle = '#101d31'
        c.beginPath()
        c.roundRect(x, y, S, S, 12)
        c.fill()
        for (let j = 0; j < 4; j++)
          oval(
            c,
            x + 30 + Math.cos(i + j * 1.7) * 16,
            y + 29 + Math.sin(i + j * 1.7) * 17,
            14,
            j % 2 ? '#374d62' : '#29394c',
            10,
            j
          )
      } else if (p.plants) {
        const n = Math.min(z < 0.6 ? 2 : 9, p.plants)
        for (let k = 0; k < n; k++) {
          const angle = i * 12 + k * 2.4,
            r = Math.sqrt(k) * 6
          const px = x + 32 + Math.cos(angle) * r,
            py = y + 32 + Math.sin(angle) * r
          oval(c, px, py, 4.4, '#88fda52b')
          oval(c, px, py, 1.8 + p.plants * 0.019, k % 3 ? '#72e5aa' : '#d7f67d', 1.5, angle)
        }
      }
      if (p.safe || p.radiation > 0.06 || Math.abs(p.heat - habitats[p.zone]![3]) > 0.02) {
        c.fillStyle = p.safe
          ? '#4bf9e331'
          : p.radiation > 0.06
            ? '#ba46ff56'
            : p.heat > habitats[p.zone]![3]
              ? '#ff724439'
              : '#4a9eff44'
        c.fillRect(x, y, S, S)
      }
      if (Math.hypot(p.flowX, p.flowY) > 1)
        line(c, '#a8f4ff77', 2, x + 32, y + 32, x + 32 + p.flowX * 14, y + 32 + p.flowY * 14)
      if (map) {
        const v =
          map === 4
            ? p.plants / 16
            : map === 5
              ? p.heat
              : map === 7
                ? p.births / 4
                : map === 8
                  ? p.deaths / 4
                  : map === 10
                    ? p.scent
                    : heat[i]!
        if (v) {
          c.fillStyle =
            'hsla(' +
            (map === 9 ? v - 1 : 200 - 190 * Math.min(1, v)) +
            ' 89% 58% / ' +
            (map === 9 ? 0.55 : Math.min(0.68, v)) +
            ')'
          c.fillRect(x, y, S, S)
        }
      }
    }
    for (let i = 0; i < 110; i++) {
      const x = (i * 173 + t * 0.009) % W,
        y = (i * 367 + H - ((t * 0.004) % H)) % H
      ring(c, x, y, 1 + (i % 4), '#9bfff537', 0.8)
    }
    this.sprites?.begin(w, h)
    const blend = clamp((t - this.changed) / 70, 0, 1)
    for (const a of s.animals) {
      if (Math.abs(a.x - this.x) > dx + 80 || Math.abs(a.y - this.y) > dy + 80) continue
      const v = s.strains[a.group]!,
        old = this.previous.get(a.id) ?? a
      const x = old.x + (a.x - old.x) * blend,
        y = old.y + (a.y - old.y) * blend
      const scale = clamp(a.age / 28, 0.45, 1)
      if (a.linked) {
        const kin = this.current.get(a.linked)
        if (kin) line(c, '#9eacff99', 2, x, y, kin.x, kin.y)
      }
      if (a.sick || a.poison || a.pain > 0.5) ring(c, x, y, 30, a.sick ? '#ffa551' : '#ff5a90', 2)
      if (a.id === selected && !cinema) {
        const target = a.target > 0 ? this.current.get(a.target) : a.target < 0 ? center(-a.target - 1) : null
        if (target) {
          c.setLineDash([5, 6])
          line(c, '#edffff88', 1 / z, x, y, target.x, target.y)
          c.setLineDash([])
        }
        ring(c, x, y, 37 + 3 * Math.sin(t / 370), '#fff7c0', 1.6 / z)
      }
      const opacity = a.behavior === 'Cloaked' ? 0.32 : 1
      if (this.sprites)
        this.sprites.draw(
          v.dna,
          (x - this.x) * z + w / 2,
          (y - this.y) * z + h / 2,
          z * scale,
          a.angle,
          Math.floor(t / 135 + a.id),
          opacity
        )
      else {
        c.save()
        c.translate(x, y)
        c.scale(scale, scale)
        c.rotate(a.angle)
        c.globalAlpha = opacity
        organism(c, v.dna, t / 300 + a.id)
        c.restore()
      }
    }
    this.sprites?.end()
    if (this.cursor && tool && !cinema) ring(c, this.cursor.x, this.cursor.y, radius, '#defdf0c0', 1.4 / z)
    c.restore()
    if (!cinema) this.minimap(s)
  }
}
