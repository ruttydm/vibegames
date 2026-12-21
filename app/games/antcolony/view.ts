import { predator, surface, terrain, oval, line, foodArt, insect, type Ctx } from './art'
import {
  type Colony,
  type Point,
  colors,
  goods,
  threats,
  home,
  clamp,
  cell,
  CELL,
  COLS,
  W,
  H,
  chambers,
  yields
} from './engine'
import type { swarm } from './swarm'
export const pigments = ['#ffda79', '#ff987e', '#b7ed71', '#77dcfb', '#dfabff']
function tag(c: Ctx, x: number, y: number, text: string, color = '#fff8e4') {
  c.font = 'bold 13px system-ui'
  c.textAlign = 'center'
  const w = c.measureText(text).width + 18
  c.fillStyle = '#161c19dc'
  c.beginPath()
  c.roundRect(x - w / 2, y - 14, w, 22, 9)
  c.fill()
  c.fillStyle = color
  c.fillText(text, x, y + 1)
}
function trail(c: Ctx, pts: Point[], tool: number, alpha: number, t: number) {
  if (!pts.length) return
  const p = pts[0]!,
    end = pts.at(-1)!
  c.globalAlpha = alpha
  c.beginPath()
  c.moveTo(p.x, p.y)
  for (const v of pts) c.lineTo(v.x, v.y)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.strokeStyle = colors[tool]! + '45'
  c.lineWidth = 16
  c.stroke()
  c.strokeStyle = colors[tool]!
  c.lineWidth = 3
  c.setLineDash([6, 9])
  c.lineDashOffset = -t
  c.stroke()
  c.setLineDash([])
  c.beginPath()
  c.arc(end.x, end.y, 19, 0, Math.PI * 2)
  c.stroke()
  c.globalAlpha = 1
}
function nest(c: Ctx, g: Colony, n: Point) {
  for (let j = 0; j < 4; j++)
    oval(c, n.x, n.y + 4, 55 - 8 * j, 46 - 7 * j, ['#44302188', '#b28a51', '#755132', '#39241e'][j]!)
  for (let i = 0; i < 38; i++)
    oval(
      c,
      n.x + Math.cos(i * 0.9) * (40 + Math.sin(i) * 6),
      n.y + Math.sin(i * 0.9) * 33,
      3 + (i % 4),
      2 + (i % 3),
      i % 2 ? '#966b3c' : '#d7ad68',
      i
    )
  insect(c, n.x, n.y, 2 + Math.min(1, g.ants.length / 170), -0.44, '#ab597d', g.ticks / 12, true)
  tag(c, n.x, n.y - 54, n === g.nests[0]! ? '♛  Queen' : 'Outpost', '#ffdc7e')
}
function underground(c: Ctx, g: Colony, w: number, h: number) {
  c.save()
  c.translate(w / 2, h / 2)
  const z = Math.min(w / 680, h / 450)
  c.scale(z, z)
  for (let i = -5; i < 6; i++) line(c, i % 2 ? '#513125' : '#472a22', 55, -700, i * 53, 700, i * 53 + 25)
  for (let i = 0; i < 650; i++)
    oval(c, Math.sin(i * 78) * 680, Math.cos(i * 31) * 410, 2 + (i % 6), 2, '#24151055')
  chambers.forEach(([name], i) => {
    const x = [-224, 0, 224][i % 3]!,
      y = i < 3 ? -142 : 142,
      done = g.rooms[i]!,
      working = g.construction === i
    if (done || working) {
      for (const [color, width] of [
        ['#875636', 32],
        ['#251813', 21]
      ] as const)
        line(
          c,
          color,
          width,
          0,
          0,
          x * 0.62,
          y * 0.35,
          x * (done ? 1 : g.progress),
          y * (done ? 1 : g.progress)
        )
      for (let j = 0; j < 5; j++) {
        const a = ((g.ticks + 20 * j) % 100) / 100
        const fx = a < 0.5 ? a * 1.24 : 0.62 + (a - 0.5) * 0.76
        const fy = a < 0.5 ? a * 0.7 : 0.35 + (a - 0.5) * 1.3
        insect(c, x * fx, y * fy, 0.8, Math.atan2(y, x), '#c27749', g.ticks, false)
      }
    }
    oval(c, x, y, 75, 48, done ? '#a56d40' : '#795039')
    oval(c, x, y, 68, 42, done ? '#241814' : '#3e2a20')
    if (done) {
      if (i === 2 || i === 5) {
        for (let j = 0; j < 3; j++) insect(c, x + (j - 1) * 31, y - 7, 1.35, 0.6, '#a13e37', g.ticks, i === 5)
      } else if (i === 1 || i === 3) {
        for (let j = -1; j <= 1; j++) foodArt(c, { x: x + j * 30, y: y - 6 }, i === 3 ? 5 : 4, 0.62)
      } else {
        for (let k = 0; k < 16; k++)
          oval(
            c,
            x + Math.sin(k * 43) * 34,
            y - 7 + Math.cos(k * 26) * 12,
            4,
            6,
            i === 4 ? '#dfabff' : '#fff4c9',
            k
          )
      }
    }
    tag(c, x, y + (done ? -36 : 5), name, done ? '#cdf18c' : '#fff3cd')
    tag(c, x, y + 33, done ? 'Active' : working ? Math.floor(g.progress * 100) + '%' : 'Undug')
  })
  oval(c, 0, 0, 90, 54, '#986035')
  oval(c, 0, 0, 82, 47, '#291811')
  insect(c, -10, 0, 3, -0.3, '#c24c76', g.ticks / 8, true)
  for (let i = 0; i < Math.min(16, g.eggs.length); i++)
    oval(c, 34 + (i % 5) * 7, -9 + Math.floor(i / 5) * 7, 3, 5, '#fff2cb', 0.35)
  if (g.event === 1 && !g.levels[5]) {
    c.fillStyle = '#51bcdf66'
    c.fillRect(-700, 130, 1400, 350)
    tag(c, 0, 205, 'Flooding · dig speed halved')
  }
  tag(c, 0, 40, 'Queen · ' + g.eggs.length + ' eggs')
  c.restore()
}
export class View {
  x = home.x
  y = home.y
  zoom = 1
  w = 1
  h = 1
  heat = false
  below = false
  follow = 0
  tool = 0
  draft: Point[] = []
  backdrop?: HTMLCanvasElement
  fog = surface(COLS, H / CELL)
  compact = false
  atlas?: HTMLCanvasElement
  lastFrame = ''
  lastFog = -100
  seed = -1
  last = 0
  pop = 0
  popAt = -100
  batch?: Awaited<ReturnType<typeof swarm>>
  constructor(public c: Ctx) {}
  reset() {
    this.x = home.x
    this.y = home.y
    this.zoom = Math.min(1.2, this.w / 600, this.h / 465)
    this.follow = 0
  }
  point(x: number, y: number) {
    return {
      x: clamp(this.x + (x - this.w / 2) / this.zoom, 0, W - 1),
      y: clamp(this.y + (y - this.h / 2) / this.zoom, 0, H - 1)
    }
  }
  render(g: Colony, canvas: HTMLCanvasElement, blend: number) {
    const c = this.c,
      w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    if (this.w !== w || this.h !== h) {
      const initial = this.w === 1 || (w < 520 && this.w > 640)
      this.w = w
      this.h = h
      const dpr = Math.min(devicePixelRatio, w < 640 ? 1.5 : 2)
      canvas.width = w * dpr
      canvas.height = h * dpr
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (initial) this.reset()
    }
    if (this.seed !== g.seed) {
      this.seed = g.seed
      this.lastFog = -100
      this.pop = 0
      this.backdrop = terrain(g)
      this.reset()
      this.last = g.collected
    }
    // Keep the expensive terrain layer static between simulation updates.
    const state = [
      g.seed,
      g.ticks,
      g.serial,
      g.construction,
      g.event,
      g.nests.length,
      g.routes.length,
      this.below,
      this.x,
      this.y,
      this.zoom,
      w,
      h,
      this.heat,
      this.follow,
      this.draft.length,
      this.compact,
      !!this.batch
    ].join(',')
    if (this.lastFrame === state && !this.draft.length) {
      if (!this.compact && !this.below && g.hp && g.speed && blend < 1)
        this.batch?.draw(g, this.x, this.y, this.zoom, w, h, blend)
      return
    }
    this.lastFrame = state
    c.fillStyle = '#23281f'
    c.fillRect(0, 0, w, h)
    if (this.below) {
      underground(c, g, w, h)
      return
    }
    if (this.follow) {
      const a = g.ants.find((a) => a.id === this.follow)
      if (a) {
        this.x = a.x
        this.y = a.y
      } else this.follow = 0
    }
    const z = (this.zoom = Math.max(this.zoom, Math.min(w / W, h / H)))
    const dx = Math.min(W / 2, w / 2 / z),
      dy = Math.min(H / 2, h / 2 / z)
    this.x = clamp(this.x, dx, W - dx)
    this.y = clamp(this.y, dy, H - dy)
    c.save()
    c.translate(w / 2, h / 2)
    c.scale(z, z)
    c.translate(-this.x, -this.y)
    if (g.enemies.length && g.ticks % 20 < 3 && g.hp < 100) c.translate(Math.sin(g.ticks) * 3, 1)
    c.drawImage(this.backdrop!, 0, 0, W, H)
    for (const p of g.ponds)
      if (p.bridge)
        for (let j = -p.r; j <= p.r; j += 10) line(c, '#b67c4b', 9, p.x + j, p.y - 15, p.x + j, p.y + 15)
    if (g.ticks - this.lastFog >= 5) {
      const fog = this.fog.createImageData(COLS, H / CELL)
      for (let i = 0; i < g.explored.length; i++) {
        const pos = i * 4
        fog.data[pos] = 10
        fog.data[pos + 1] = 28
        fog.data[pos + 2] = 37
        fog.data[pos + 3] = g.explored[i] ? 0 : 194
      }
      this.fog.putImageData(fog, 0, 0)
      this.lastFog = g.ticks
    }
    c.drawImage(this.fog.canvas, 0, 0, W, H)
    for (let i = 0; i < g.trails.length; i++) {
      const strength = g.trails[i]!
      if (strength < 0.05 || !g.explored[i]) continue
      const x = (i % COLS) * CELL,
        y = Math.floor(i / COLS) * CELL
      if (Math.abs(x - this.x) > dx + 20 || Math.abs(y - this.y) > dy + 20) continue
      c.globalAlpha = strength * (this.heat ? 0.86 : 0.36)
      oval(c, x + 10, y + 10, this.heat ? 16 : 4, this.heat ? 16 : 4, this.heat ? '#ffc033' : '#a0f4be')
    }
    c.globalAlpha = 1
    for (const r of g.routes) trail(c, r.points, r.tool, Math.min(1, r.power * 2), g.ticks)
    for (const f of g.food) {
      if (
        Math.abs(f.x - this.x) > dx + 100 ||
        Math.abs(f.y - this.y) > dy + 100 ||
        !f.left ||
        (!f.seen && !g.explored[cell(f)]!)
      )
        continue
      foodArt(c, f, f.kind, 0.5 + 0.6 * Math.sqrt(f.left / f.max))
      if (z > 0.72 || g.ticks < 300)
        tag(c, f.x, f.y - 38, goods[f.kind]! + ' · ' + f.left, pigments[yields[f.kind]!]!)
    }
    for (const n of g.nests) nest(c, g, n)
    if (!g.painted && g.ticks < 300) {
      const f = g.food[0]!
      if (f.left && f.kind === 1) trail(c, [home, f], 0, 0.6, g.ticks)
    }
    // A cached sprite sheet also keeps large colonies playable without hardware WebGL.
    if (this.compact && !this.atlas) {
      const ctx = surface(16 * 32, 12 * 32)
      const palette = ['#47231b', '#ee9f43', '#c83d28', '#703822', '#e6ce93', '#67bead']
      for (let j = 0; j < 12; j++)
        for (let i = 0; i < 16; i++) {
          insect(
            ctx,
            i * 32 + 16,
            j * 32 + 16,
            j % 6 === 3 ? 1.4 : 1,
            (i * Math.PI) / 8,
            palette[j % 6]!,
            j >= 6 ? 1 : -1
          )
        }
      this.atlas = ctx.canvas
    }
    for (const a of g.ants) {
      if (Math.abs(a.x - this.x) > dx + 20 || Math.abs(a.y - this.y) > dy + 20) continue
      if (this.compact) {
        const angle = Math.round((a.angle * 8) / Math.PI) & 15
        const row = a.role + (((g.ticks + a.id) >> 1) & 1) * 6
        c.drawImage(this.atlas!, angle * 32, row * 32, 32, 32, a.x - 16, a.y - 16, 32, 32)
      } else if (!this.batch)
        insect(c, a.x, a.y, a.role === 3 ? 1.45 : 1, a.angle, a.role === 2 ? '#bd3322' : '#512a1b', g.ticks)
      if (a.cargo >= 0)
        oval(c, a.x + 9 * Math.cos(a.angle), a.y + 9 * Math.sin(a.angle), 4, 3, pigments[a.cargo]!)
      if (a.id === this.follow) {
        c.strokeStyle = 'white'
        c.lineWidth = 1
        c.beginPath()
        c.arc(a.x, a.y, 17, 0, 7)
        c.stroke()
      }
    }
    for (const e of g.enemies) {
      predator(c, e, e.kind, g.ticks)
      tag(c, e.x, e.y - 40, threats[e.kind]! + ' · ' + Math.ceil(e.hp), '#ff927a')
    }
    if (this.last !== g.collected && g.ticks - this.popAt > 14) {
      this.pop = g.collected - this.last
      this.last = g.collected
      this.popAt = g.ticks
    }
    if (g.ticks - this.popAt < 14 && this.pop > 0)
      tag(c, home.x + 55, home.y - (g.ticks - this.popAt) * 2, '+' + this.pop, '#ceff6b')
    trail(c, this.draft, this.tool, 1, g.ticks)
    if (g.event === 4 || g.event === 3) {
      c.fillStyle = g.event === 4 ? '#c3eeff44' : '#f9a62133'
      c.fillRect(0, 0, W, H)
    }
    if (g.night) {
      c.fillStyle = '#10205570'
      c.fillRect(0, 0, W, H)
    }
    for (let i = 0; i < 60; i++) {
      const x = (i * 187 + g.ticks * 0.55) % W,
        y = (i * 73 + g.ticks * (g.event === 1 ? 17 : g.event === 4 ? 3 : 0.2)) % H
      if (g.event === 1) line(c, '#bfeaff99', 2, x, y, x - 5, y + 22)
      else oval(c, x, y, 2, 2, g.event === 4 ? '#ffffff' : g.night ? '#ffeb87' : '#fff8c266')
    }
    c.restore()
    if (!this.compact) this.batch?.draw(g, this.x, this.y, z, w, h, blend)
  }
}
