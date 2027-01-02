import { crow, spark, bags  } from '../overthetop/art'
import { blob, dot, flash, hash, INK, line, PAPER, picture, poly, put, rect, sheet, weave, type Ctx, type Picture } from '../overthetop/pixels'
import { seen } from './arms'
import { Dark, glow } from './dark'
import type { Body, Dig, News } from './engine'
import { boss, COAT, companion, dog, FIRE, GLOW, GOLD, hero, LIVE, RED, zed, type Pose } from './figures'
import { Ground } from './ground'
import { bank, boom, brick, built, car, CELL, crate, door, fence, fire, grave, hand, hedge, hill, hotwire, lamp, oak, own, ride, rock, roof, shed, turret, wire, roots } from './kit'
import { COS, far, SIN } from './math'
import { C, DEAD, EARTHEN, flies, G, GRASS, H, HEDGE, isBoss, M, P, PARTS, RIDE, ROCK, SAND, SEA, SHED, TREE, W, WATER, WRECK, Z } from './rules'

/** What somebody is about to build, and where */
export interface Draft { part: number; dir: number; cells: number[]; ok: boolean[]; raze?: boolean }
/** What the picture has to know about this screen */
export interface Sight {
  /** Your own place, a bit ahead of the server */
  me?: { x: number; y: number }
  draft?: Draft
  /** Show how far the light reaches, for building */
  ring?: boolean
  /** Where you are about to throw */
  throws?: { x: number; y: number; reach: number }
  names: string[]
  /** Pixels of the screen that a panel covers */
  cover?: { left: number; right: number; bottom: number }
}

interface Trace { x: number; y: number; px: number; py: number; walked: number; hit: number; pile: number; said: number; tick: number }
interface Bit { x: number; y: number; high: number; vx: number; vy: number; up: number; pull: number; born: number; life: number; size: number; ink: string }
/** Something short on top of the world. `t` runs from 0 to 1. */
interface Show { born: number; life: number; x: number; y: number; over: boolean; draw: (c: Ctx, t: number) => void; light?: number }
interface Word { x: number; y: number; text: string; born: number; ink: string; big?: boolean }
interface Num { x: number; y: number; value: number; born: number; ink: string }

const AIMS = [0, 2, 1, 1, 1, 1, 0, 2, 2, 2, 2, 2, 1, 1, 2, 2]
const TURRETS: Record<number, string> = { [P.nest!]: 'nest', [P.crank!]: 'crank', [P.hosegun!]: 'hose', [P.coil!]: 'coil', [P.flame!]: 'flame', [P.mortar!]: 'mortar', [P.search!]: 'search', [P.net!]: 'net', [P.catapult!]: 'catapult', [P.gram!]: 'gram' }
const FLAT = new Set([P.rake, P.cans, P.jaws, P.spring, P.mine, P.hatch].map(Number))
const NIGHT = '#090b20', FOG = '#a9b4c4'
const HURT: Record<number, string> = { 1: PAPER, 2: PAPER, 3: '#ff9a3c', 4: LIVE, 5: GOLD, 6: '#dffbff', 7: '#ffe27a' }

/** The same picture with a wash of ink over it: wet, frozen, or only a plan. */
const washes = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>()
function wash(made: Picture, ink: string): Picture {
  let all = washes.get(made.canvas)
  if (!all) washes.set(made.canvas, all = new Map())
  let canvas = all.get(ink)
  if (!canvas) {
    const copy = sheet(made.canvas.width, made.canvas.height)
    copy.c.drawImage(made.canvas, 0, 0)
    copy.c.globalCompositeOperation = 'source-atop'
    copy.c.fillStyle = ink
    copy.c.fillRect(0, 0, copy.canvas.width, copy.canvas.height)
    all.set(ink, canvas = copy.canvas)
  }
  return { canvas, x: made.x, y: made.y }
}
/** Puts somebody down who stands `deep` pixels below the edge of a ditch: you don't see the legs. */
function sunk(c: Ctx, made: Picture, x: number, y: number, way: number, deep: number) {
  const { canvas, x: ox, y: oy } = made, high = Math.min(canvas.height, oy + 1) - deep
  if (high < 2) return
  c.save()
  c.translate(Math.round(x), Math.round(y) + deep)
  if (way < 0) c.scale(-1, 1)
  c.drawImage(canvas, 0, 0, canvas.width, high, -ox, -oy, canvas.width, high)
  c.restore()
}
const digit = (n: number, ink: string) => picture(`digin${n}${ink}`, [0, 0, 3, 5], (c) => {
  const shapes = [[7, 5, 5, 5, 7], [2, 6, 2, 2, 7], [7, 1, 7, 4, 7], [7, 1, 3, 1, 7], [5, 5, 7, 1, 1], [7, 4, 7, 1, 7], [7, 4, 7, 5, 7], [7, 1, 2, 2, 2], [7, 5, 7, 5, 7], [7, 5, 7, 1, 7]]
  shapes[n]!.forEach((row, y) => {
    for (let x = 0; x < 3; x++) if (row & 4 >> x) dot(c, x, y, ink)
  })
})

/** What a building looks like. `i` is its cell, and `way` which side it looks. */
export function look(part: number, i: number, hurt = 0, open = false): Picture {
  const { id, icon } = PARTS[part]!
  if (TURRETS[part]) return turret(part === P.nest && open ? 'mount' : TURRETS[part]!)
  switch (id) {
    case 'bank': return bank(i)
    case 'fence': return fence(hurt)
    case 'gate': return door(open, hurt)
    case 'bags': return bags(3, i)
    case 'brick': return brick(true, hurt)
    case 'wire': return wire(i)
    case 'hot': return hotwire(open ? i : 0)
    case 'lamp': return lamp()
    case 'sawmill': return built('sawmill')
    case 'roof': return roof()
    default: return icon.startsWith('built:') ? built(icon.slice(6)) : own(id)
  }
}

/** The picture of the night, in pixels. */
export class NightView {
  private readonly main: Ctx
  private small = sheet(1, 1)
  private readonly dark = new Dark()
  private readonly fog = new Dark()
  private readonly ground: Ground
  private wide = 0
  private high = 0
  private ratio = 1
  /** The middle of the picture in pixels of the drawing */
  private x = 48 * CELL
  private y = 48 * CELL
  private zoom = 3
  /** What the player changed about it */
  private closer = 0
  private ox = 0
  private oy = 0
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private readonly traces = new Map<number, Trace>()
  private readonly people: Trace[] = []
  private pet?: Trace
  private bits: Bit[] = []
  private shows: Show[] = []
  private words: Word[] = []
  private nums: Num[] = []
  private readonly arms: { arm: number; fired: number; swung: number; work: number }[] = []
  /** Which side a turret looks, by cell, and when it last shot */
  private readonly turned = new Map<number, { way: number; at: number }>()
  private readonly struck = new Map<number, number>()
  private shake = 0
  private flash = -1e6
  private now = 0
  private shade = 0
  private paths: { cells: number[]; part: number; x: number; y: number }[] = []
  private pathAt = -1e6
  private pathKey = ''
  private stale = true

  constructor(private readonly canvas: HTMLCanvasElement, private readonly game: Dig, private readonly me: number) {
    this.main = canvas.getContext('2d')!
    this.ground = new Ground(game)
    game.fresh.clear()
    this.measure()
    this.zoom = this.fit()
    for (const c of game.crew) {
      this.people.push(this.trace(c))
      this.arms.push({ arm: 0, fired: -1e6, swung: -1e6, work: 0 })
    }
    const c = game.crew[Math.max(0, me)]
    if (c) [this.x, this.y] = [c.x * CELL, c.y * CELL - 8]
    this.shade = this.darkness()
    this.tick()
  }
  private trace = ({ x, y }: { x: number; y: number }): Trace => ({ x, y, px: x, py: y, walked: 0, hit: -1e6, pile: 0, said: -1e6, tick: this.game.tick })

  // ---- The camera

  private measure() {
    const { canvas } = this
    this.ratio = Math.min(3, devicePixelRatio || 1)
    const w = Math.round(canvas.clientWidth * this.ratio), h = Math.round(canvas.clientHeight * this.ratio)
    if (!w || !h) return false
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h })
    this.wide = w
    this.high = h
    return true
  }
  /** One pixel of the drawing in pixels of the screen: enough to see about nine cells to every side on the short one. */
  private fit() {
    const short = Math.min(this.wide, this.high * 1.15), best = Math.round(short / (18.5 * CELL))
    return Math.max(1, Math.min(Math.round(5 * this.ratio), best + this.closer))
  }
  nearer(step: number) {
    const before = this.fit()
    this.closer += step
    if (this.fit() === before) this.closer -= step
    this.zoom = this.fit()
  }
  /** Where a spot of the screen is in the world, in cells */
  spot(x: number, y: number) {
    return { x: (this.x + (x * this.ratio - this.wide / 2) / this.zoom) / CELL, y: (this.y + (y * this.ratio - this.high / 2) / this.zoom) / CELL }
  }
  /** Where you stand on the screen, for a mouse that aims */
  place(x: number, y: number) {
    return { x: ((x * CELL - this.x) * this.zoom + this.wide / 2) / this.ratio, y: ((y * CELL - this.y) * this.zoom + this.high / 2) / this.ratio }
  }
  private follow(sight: Sight, part: number, ms: number) {
    const { game } = this, ease = 1 - Math.exp(-ms / (this.me < 0 ? 900 : 110))
    if (this.me >= 0) {
      this.zoom = this.fit()
      const c = game.crew[this.me]!, at = sight.me ?? this.between(this.people[this.me]!, part), { left = 0, right = 0, bottom = 0 } = sight.cover ?? {}
      let x = at.x * CELL - (left - right) * this.ratio / 2 / this.zoom, y = at.y * CELL - 8 + bottom * this.ratio / 2 / this.zoom
      if (c.aim && !sight.cover) {
        x += COS[c.aim - 1]! * CELL * 1.2
        y += SIN[c.aim - 1]! * CELL * 1.2
      }
      const jump = far(x - this.x, y - this.y) > CELL * 22
      this.x += (x - this.x) * (jump ? 1 : ease)
      this.y += (y - this.y) * (jump ? 1 : ease)
      return
    }
    // A TV shows the base, and everybody who is out there.
    let [left, top, right, low] = [99, 99, 0, 0]
    const add = (x: number, y: number, room: number) => [left, top, right, low] = [Math.min(left, x - room), Math.min(top, y - room), Math.max(right, x + room), Math.max(low, y + room)]
    for (const c of game.crew) add(c.x, c.y, 7)
    for (const i of game.things) if (game.kind[i] === P.lamp) add(i % W, Math.floor(i / W), 9)
    for (const z of game.dead) if (isBoss(z.k)) add(z.x, z.y, 3)
    for (const g of game.graves) if (g.charge) add(g.x, g.y, 5)
    const want = Math.max(2, Math.floor(Math.min(this.wide / (right - left) / CELL, this.high / (low - top) / CELL)))
    if (want < this.zoom || want > this.zoom + 1 || this.stale) this.zoom = Math.min(want, Math.round(6 * this.ratio))
    this.x += ((left + right) / 2 * CELL - this.x) * ease
    this.y += ((top + low) / 2 * CELL - this.y) * ease
  }

  // ---- What happens

  /** After every tick of the game: remembers where everybody was, so they glide. */
  tick() {
    const { game, traces } = this
    for (const z of game.dead) {
      const t = traces.get(z.id)
      if (!t) traces.set(z.id, this.trace(z))
      else this.step(t, z)
    }
    game.crew.forEach((c, i) => this.step(this.people[i]!, c))
    if (game.dogAt.length) {
      const at = { x: game.dogAt[0]!, y: game.dogAt[1]! }
      if (this.pet) this.step(this.pet, at)
      else this.pet = this.trace(at)
    }
    if (game.tick % 90 === 0) for (const [id, t] of traces) if (t.tick < game.tick - 1) traces.delete(id)
  }
  private step(t: Trace, { x, y }: { x: number; y: number }) {
    const d = far(x - t.x, y - t.y)
    t.px = d > 2.5 ? x : t.x
    t.py = d > 2.5 ? y : t.y
    t.x = x
    t.y = y
    t.walked += d
    t.tick = this.game.tick
  }
  private between = (t: Trace, part: number) => ({ x: t.px + (t.x - t.px) * part, y: t.py + (t.y - t.py) * part })

  private show(x: number, y: number, life: number, draw: (c: Ctx, t: number) => void, over = true, light = 0) {
    if (this.shows.length < 260) this.shows.push({ born: this.now, life, x: x * CELL, y: y * CELL, over, draw, light })
  }
  private burst(x: number, y: number, count: number, inks: readonly string[], power: number, life = 600, high = 6, pull = 190) {
    if (this.calm) count = Math.ceil(count / 4)
    for (let n = 0; n < count && this.bits.length < 900; n++) {
      const a = Math.random() * 6.3, v = power * (0.3 + Math.random() * 0.9)
      this.bits.push({ x: x * CELL, y: y * CELL, high, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, up: power * (0.5 + Math.random()), pull, born: this.now, life: life * (0.6 + Math.random() * 0.8), size: Math.random() < 0.3 ? 2 : 1, ink: inks[n % inks.length]! })
    }
  }
  private puff(x: number, y: number, count: number, ink: string, wide = 8, life = 900) {
    for (let n = 0; n < (this.calm ? 2 : count); n++) this.bits.push({ x: x * CELL + (Math.random() - 0.5) * wide, y: y * CELL + (Math.random() - 0.5) * wide * 0.6, high: 2 + Math.random() * 6, vx: (Math.random() - 0.5) * 12, vy: 0, up: 14 + Math.random() * 16, pull: -4, born: this.now, life: life * (0.6 + Math.random() * 0.7), size: 2 + Math.floor(Math.random() * 2), ink })
  }
  say(x: number, y: number, text: string, ink = PAPER, big = false) {
    this.words = this.words.filter(w => w.text !== text || this.now - w.born > 1200)
    this.words.push({ x: x * CELL, y: y * CELL, text, born: this.now, ink, big })
    if (this.words.length > 14) this.words.shift()
  }
  /** Current or a stroke of lightning between two spots */
  private bolt(c: Ctx, x1: number, y1: number, x2: number, y2: number, seed: number) {
    let [x, y] = [x1, y1]
    const n = Math.max(2, Math.round(far(x2 - x1, y2 - y1) / 9))
    for (let i = 1; i <= n; i++) {
      const last = i === n, a = x1 + (x2 - x1) * i / n + (last ? 0 : (hash(seed + i) - 0.5) * 10), b = y1 + (y2 - y1) * i / n + (last ? 0 : (hash(seed * 3 + i) - 0.5) * 10)
      line(c, x, y, a, b, LIVE, 2)
      line(c, x, y, a, b, PAPER)
      ;[x, y] = [a, b]
    }
  }

  tell(news: News, now: number) {
    this.now = now
    const [what, x = 0, y = 0, a = 0, b = 0, e = 0] = news, { game } = this, seed = Math.random() * 999
    switch (what) {
      case 'shot': {
        const [, k, x1, y1, x2, y2, who] = news as [string, number, number, number, number, number, number], d = far(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / d, uy = (y2 - y1) / d, high = 9 / CELL
        const thick = k === G.elephant ? 3 : k === G.rifle ? 2 : 1, ink = k === G.nails ? '#d9e2ea' : k === G.shotgun ? '#ffb56a' : GLOW
        if (who >= 0) this.held(who, k)
        const sx = (x1 + ux * 0.9) * CELL, sy = (y1 - high + uy * 0.6) * CELL, ex = x2 * CELL, ey = (y2 - high) * CELL
        this.show(x1, y1, k === G.elephant ? 200 : 80, (c, t) => {
          const from = Math.min(0.8, t * 0.9), long = far(ex - sx, ey - sy), n = Math.max(1, Math.floor(long / 8))
          for (let i = Math.floor(n * from); i < n; i++) if ((i + Math.floor(seed)) % 3 < 2 || thick > 1) line(c, sx + (ex - sx) * i / n, sy + (ey - sy) * i / n, sx + (ex - sx) * (i + 0.9) / n, sy + (ey - sy) * (i + 0.9) / n, ink, thick)
        })
        if (k !== G.nails) this.show(x1 + ux * 0.85, y1 - high + uy * 0.5, 60, c => this.muzzle(c, sx, sy, ux, uy, k === G.elephant ? 3 : k === G.shotgun || k === G.rifle ? 2 : 1), true, 46)
        if (k === G.elephant) this.jolt(5)
        else if (k === G.shotgun && who === this.me) this.jolt(1.2)
        if (who >= 0 && k !== G.nails && Math.random() < 0.6) this.bits.push({ x: x1 * CELL, y: y1 * CELL, high: 9, vx: -ux * 20 + (Math.random() - 0.5) * 20, vy: -uy * 12 + 8, up: 42, pull: 210, born: now, life: 520, size: 1, ink: GOLD })
        break
      }
      case 'sent': this.held(b, a); break
      case 'swing': {
        const all = b > 0, who = e
        this.held(who, G.spade!)
        this.arms[who]!.swung = now
        this.show(x, y, 130, (c, t) => {
          const span = all ? 64 : 22, r = CELL * 1.6
          for (let i = 0; i < span; i++) {
            const at = (a - span / 2 + i + 128) % 64
            if (i / span > t * 1.5 || i / span < t * 1.5 - 0.7) continue
            for (const q of [r, r - 2]) rect(c, x * CELL + COS[Math.floor(at)]! * q - 1, y * CELL - 7 + SIN[Math.floor(at)]! * q * 0.8 - 1, 2, 2, q === r ? PAPER : '#a3afbf')
          }
        })
        break
      }
      case 'flames': {
        const wide = e
        if (!this.calm || Math.random() < 0.5) for (let n = 0; n < 5; n++) {
          const at = COS.length && Math.floor(a + (Math.random() - 0.5) * wide * 1.6 + 128) % 64, v = b * CELL * (1.6 + Math.random() * 1.4)
          this.bits.push({ x: (x + COS[at]! * 0.6) * CELL, y: (y + SIN[at]! * 0.6) * CELL, high: 8, vx: COS[at]! * v, vy: SIN[at]! * v, up: 4 + Math.random() * 10, pull: -20, born: now, life: 330 + Math.random() * 120, size: 2 + Math.floor(Math.random() * 3), ink: [GOLD, FIRE, RED, PAPER][n % 4]! })
        }
        this.show(x + COS[a]! * b * 0.5, y + SIN[a]! * b * 0.5, 150, () => {}, true, b * CELL * 0.9)
        break
      }
      case 'spray':
        for (let n = 0; n < (this.calm ? 2 : 6); n++) {
          const at = Math.floor((e ? Math.random() * 64 : a + (Math.random() - 0.5) * 4) + 128) % 64, v = (e ? 4 : b) * CELL * (1.9 + Math.random() * 0.6)
          this.bits.push({ x: (x + COS[at]! * 0.6) * CELL, y: (y + SIN[at]! * 0.6) * CELL, high: 9, vx: COS[at]! * v, vy: SIN[at]! * v, up: 22 + Math.random() * 20, pull: 130, born: now, life: 430, size: 1 + Math.floor(Math.random() * 2), ink: ['#5b93cc', '#dff0f6', '#3f78d6'][n % 3]! })
        }
        break
      case 'zap':
        this.show((x + a) / 2, (y + b) / 2, 140, (c, t) => this.bolt(c, x * CELL, y * CELL - 9, a * CELL, b * CELL - 9, seed + Math.floor(t * 3) * 7), true, 52)
        this.burst(a, b, 3, [LIVE, PAPER], 50, 260, 9)
        break
      case 'spark': this.show(x, y, 120, c => this.bolt(c, x * CELL, y * CELL - 9, a * CELL, b * CELL - 9, seed), true, 30); break
      case 'hook': case 'wire': case 'beam': case 'net': case 'charge':
        this.show(x, y, what === 'hook' ? 230 : what === 'wire' ? 700 : 200, (c, t) => {
          const ink = what === 'beam' ? '#fff3a8' : what === 'charge' ? LIVE : '#d9c9a2', stop = what === 'net' ? Math.min(1, t * 2) : 1
          line(c, x * CELL, y * CELL - 9, (x + (a - x) * stop) * CELL, (y + (b - y) * stop) * CELL - 9, ink, what === 'hook' ? 2 : 1)
          if (what === 'net') {
            const nx = (x + (a - x) * stop) * CELL, ny = (y + (b - y) * stop) * CELL - 9
            for (let i = -6; i <= 6; i += 3) {
              line(c, nx - 6, ny + i, nx + 6, ny + i, ink)
              line(c, nx + i, ny - 6, nx + i, ny + 6, ink)
            }
          }
        })
        break
      case 'turret': {
        const [, k, x1, y1, x2, y2] = news as [string, number, number, number, number, number], i = game.at(x1, y1)
        this.turned.set(i, { way: x2 < x1 ? -1 : 1, at: now })
        if (k === P.hosegun) {
          this.show(x1, y1, 130, (c) => {
            for (let n = 0; n < 2; n++) line(c, x1 * CELL, y1 * CELL - 15 + n, x2 * CELL, y2 * CELL - 7 + n * 2, n ? '#dff0f6' : '#5b93cc', 2)
          })
          this.burst(x2, y2, 3, ['#5b93cc', '#dff0f6'], 46, 300, 8)
          break
        }
        const up = k === P.nest ? 17 : 14, d = far(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / d, uy = (y2 - y1) / d, sx = x1 * CELL + ux * 13, sy = y1 * CELL - up + uy * 8
        this.show(x1, y1, 70, (c) => {
          const n = Math.max(1, Math.floor(d * 2))
          for (let m = 0; m < n; m += 2) line(c, sx + (x2 * CELL - sx) * m / n, sy + (y2 * CELL - 9 - sy) * m / n, sx + (x2 * CELL - sx) * (m + 1) / n, sy + (y2 * CELL - 9 - sy) * (m + 1) / n, GLOW)
          this.muzzle(c, sx, sy, ux, uy, 1)
        }, true, 44)
        break
      }
      case 'hit': {
        const t = this.traces.get(b), how = e
        if (!t) break
        t.hit = now
        t.pile += a
        if (now - t.said > 240 || t.pile > 60) {
          if (this.nums.length < 60) this.nums.push({ x: x * CELL + (Math.random() - 0.5) * 8, y: y * CELL - 24, value: t.pile, born: now, ink: HURT[how] ?? PAPER })
          t.pile = 0
          t.said = now
        }
        if (how < 3 && Math.random() < 0.5) this.burst(x, y, 2, ['#8fbf5a', '#5f7a45'], 34, 380, 10)
        break
      }
      case 'die': {
        const z = DEAD[a]!
        this.burst(x, y, z.heavy ? 18 : flies(a) ? 5 : 8, flies(a) ? ['#4a3f78', '#a79dc4'] : ['#8fbf5a', '#587f41', '#c9b894', '#3d3350'], z.heavy ? 80 : 56, 560, 9)
        if (!flies(a) && !isBoss(a)) {
          const made = this.figure(a, 0, Math.floor(x * 7)), way = b < 0 ? -1 : 1
          this.show(x, y, 240, (c, t) => {
            if (t < 0.25) return put(c, flash(made), x * CELL, y * CELL, way)
            c.save()
            c.translate(Math.round(x * CELL), Math.round(y * CELL))
            c.rotate(-way * Math.floor(t * 5) / 5 * 1.5)
            put(c, made, 0, 0, way)
            c.restore()
          }, false)
        }
        break
      }
      case 'fall':
        if (a !== this.me) this.say(x, y - 1, 'Help!', '#ff8160', true)
        this.burst(x, y, 14, [COAT[a & 3]![0], COAT[a & 3]![1], PAPER], 70)
        if (a === this.me) this.jolt(4)
        break
      case 'up': this.ring(x, y, 26, '#a6ee86'); this.burst(x, y, 12, ['#a6ee86', PAPER], 60); break
      case 'heal': if (Math.random() < 0.5) this.say(x + Math.random() - 0.5, y - 1, '+', '#a6ee86'); break
      case 'bite':
        this.burst(x, y, 5, [RED, '#ff8160'], 50, 380, 9)
        if (b === this.me) this.jolt(a >= 0 && isBoss(a) ? 5 : 1.4)
        break
      case 'tooth': this.burst(x, y, 3, [PAPER, GOLD], 34, 300, 6); break
      case 'goods': this.burst(x, y, 3, [GOODS[a]![1], GOODS[a]![2]], 40, 320, 8); break
      case 'crow': this.show(x, y, 900, (c, t) => put(c, crow(Math.floor(t * 12), false), x * CELL + t * 90, y * CELL - 4 - t * 70)); break
      case 'boom': {
        const r = a || 2
        this.show(x, y, 330, (c, t) => {
          const size = r / 2 * (t < 0.3 ? 0.7 + t : 1), made = boom()
          if (t < 0.55) {
            c.save()
            c.translate(Math.round(x * CELL), Math.round(y * CELL))
            c.scale(size, size)
            put(c, made, 0, 4)
            c.restore()
          } else for (let i = 0; i < 9; i++) blob(c, x * CELL + COS[i * 7]! * r * CELL * t, y * CELL - 8 + SIN[i * 7]! * r * CELL * 0.7 * t, 5 * (1.2 - t) * size, 4 * (1.2 - t) * size, '#5a4b55')
        }, true, r * 62)
        this.burst(x, y, 22, [GOLD, FIRE, '#80573a', INK, '#a8713f'], 62 * r, 800, 6)
        this.ring(x, y, r * CELL * 1.5, PAPER)
        this.jolt(Math.min(7, r * 2.2) * this.close(x, y))
        break
      }
      case 'smash': this.burst(x, y, 14, ['#a6ee86', GOLD, FIRE], 80); this.show(x, y, 250, () => {}, true, 90); break
      case 'splat': this.burst(x, y, 12, [PAPER, '#dfe7ef', '#c9c2b0'], 60); break
      case 'steam': this.puff(x, y, 4, '#c7d2dc'); break
      case 'puff': this.puff(x, y, 16, '#8f99a8', 60, 1400); break
      case 'freeze': this.ring(x, y, 40, '#dffbff'); this.burst(x, y, 20, ['#dffbff', '#9fe8f0', PAPER], 90); break
      case 'light': this.show(x, y, 420, () => {}, true, 150); this.ring(x, y, 50, GLOW); break
      case 'splash': this.burst(x, y, 14, ['#5b93cc', '#dff0f6'], 80); break
      case 'rise': if (!flies(a)) this.burst(x, y, 6, ['#80573a', '#64412f', '#a8713f'], 44, 480, 2); break
      case 'mound': this.show(x, y, 2600, c => put(c, hill(Math.floor(x * 3)), x * CELL, y * CELL), false); break
      case 'burrow': this.burst(x, y, 24, ['#80573a', '#64412f', '#a8713f', '#c99255'], 90, 800, 2); this.say(x, y - 1, 'From below!', GOLD); break
      case 'lampout': this.puff(x, y - 1.6, 6, '#8f99a8'); this.say(x, y - 2, 'Lights out', '#a79dc4'); break
      case 'nurse': this.ring(x, y, 18, '#a6ee86'); break
      case 'scream': this.say(x, y - 1.4, 'EEEK!', '#ff9ac2', true); for (const r of [40, 70, 100]) this.ring(x, y, r, '#ff9ac2', 500 + r * 3); break
      case 'speech': this.say(x, y - 2, 'Citizens!', GOLD, true); this.ring(x, y, 90, GOLD, 600); break
      case 'organ': for (const r of [30, 60, 110]) this.ring(x, y, r, '#c7a2ff', 500 + r * 4); break
      case 'tax': this.say(x, y - 1.4, 'Much obliged', GOLD); break
      case 'taxed': this.say(x, y - 1, 'Home with the loot', '#ff8160'); break
      case 'hand': this.show(x, y, 900, (c, t) => sunk(c, hand(Math.floor(t * 8)), x * CELL, y * CELL + 4, 1, t < 0.15 ? 12 : t > 0.85 ? 10 : 0), false); this.burst(x, y, 10, ['#80573a', '#64412f'], 70, 500, 2); break
      case 'boss': case 'landlord': this.jolt(6); break
      case 'bossdown': for (let n = 0; n < 5; n++) this.later(n * 130, () => this.tell(['boom', x + Math.random() * 2 - 1, y - Math.random() * 1.6, 1.6], this.now)); this.burst(x, y, 60, [GOLD, PAPER, '#8fbf5a', RED], 150, 1300, 14); break
      case 'work': this.held(b, -1); this.burst(x, y, 4, a === P.ditch || a === P.fill ? ['#80573a', '#64412f', '#a8713f'] : ['#c99255', '#ecc98a'], 46, 420, 3); break
      case 'built': this.show(x, y, 260, (c, t) => { c.globalAlpha = 1 - t; weave(c, (x - 0.5) * CELL, (y - 0.5) * CELL, CELL, CELL, PAPER, 0.7); c.globalAlpha = 1 }); this.burst(x, y, 8, a === P.ditch ? ['#80573a', '#a8713f', '#64412f'] : [PAPER, GOLD, '#c99255'], 60, 460, 4); break
      case 'down': case 'broke': this.burst(x, y, 20, PARTS[a]?.id === 'brick' ? ['#a8503c', '#d68a68', '#6f3034'] : ['#8a5631', '#c99255', '#5b3523', '#a3afbf'], 84, 720, 8); if (what === 'broke') this.say(x, y - 1, `${PARTS[a]!.name} lost`, '#ff8160'); break
      case 'bury': this.burst(x, y, 5, ['#80573a', '#64412f'], 36, 380, 2); break
      case 'chop': this.struck.set(game.at(x, y), now); this.burst(x, y, 7, a === WRECK || a === RIDE ? ['#a3afbf', '#d9e2ea', GOLD] : a === EARTHEN ? ['#80573a', '#64412f'] : ['#c99255', '#84b651', '#8a5631'], 58, 520, 10); break
      case 'chew': this.struck.set(game.at(x, y), now); this.burst(x, y, 3, ['#c99255', '#8a5631'], 42, 340, 9); break
      case 'plank': this.say(x, y - 1, 'A bridge!', '#ff8160'); break
      case 'tumble': this.burst(x, y, 4, a === WATER ? ['#5b93cc', '#dff0f6'] : ['#80573a', '#64412f'], 40, 380, 2); break
      case 'full': this.say(x, y - 0.5, 'This ditch is full', GOLD); break
      case 'trapdoor': this.burst(x, y, 10, ['#94623a', '#c99255'], 66); break
      case 'rake': this.say(x, y - 1.3, 'Bonk', GOLD); break
      case 'jaws': this.say(x, y - 1, 'Snap', GOLD); break
      case 'spring': this.say(x, y - 1, 'Boing', GOLD); this.struck.set(game.at(x, y), now); break
      case 'cans': for (const r of [14, 26]) this.ring(x, y, r, '#d9e2ea', 300 + r * 6); break
      case 'mend': if (Math.random() < 0.4) this.burst(x, y, 3, ['#a6ee86', PAPER], 30, 340, 9); break
      case 'sting': this.burst(x, y, 2, [GOLD, INK], 30, 260, 10); break
      case 'thud': this.burst(x, y, 14, ['#8fbf5a', '#3f78d6', '#80573a'], 74); this.jolt(1.5 * this.close(x, y)); break
      case 'lob': this.turned.set(game.at(x, y), { way: 1, at: now }); this.puff(x, y - 1, 4, '#8f99a8'); break
      case 'fuse': this.say(x + 0.5, y - 1, 'Twenty seconds. Stay close!', GOLD, true); break
      case 'pinched': this.say(x + 0.5, y - 1, 'They put out the fuse', '#ff8160', true); break
      case 'closed': this.flash = now; this.jolt(8); this.say(x + 0.5, y - 1, 'Grave closed!', '#a6ee86', true); for (const r of [60, 110, 170]) this.ring(x + 0.5, y, r, GOLD, 500 + r * 3); break
      case 'crate': this.burst(x, y, 20, [GOLD, '#c99255', PAPER], 90); break
      case 'word': this.ring(x, y, 90, GOLD, 420); this.say(x, y - 1.2, 'Last Word', GOLD, true); this.jolt(5); break
      case 'bark': this.say(this.pet?.x ?? x, (this.pet?.y ?? y) - 1, 'Woof! Get up!', GOLD, true); break
      case 'hatch': this.burst(x, y, 6, ['#80573a', '#5d6880'], 40, 400, 2); break
      case 'level': for (const c of game.crew) if (!c.down) this.ring(c.x, c.y, 30, GOLD, 480); break
      case 'chose': this.burst(x, y, 14, [GOLD, PAPER], 70, 620, 12); break
      case 'won': this.flash = now; break
    }
  }
  private waiting: { at: number; run: () => void }[] = []
  private later(ms: number, run: () => void) {
    this.waiting.push({ at: this.now + ms, run })
  }
  private held(who: number, k: number) {
    const arm = this.arms[who]
    if (!arm) return
    if (k < 0) return void arm.work++
    arm.fired = this.now
    if (k > 1) arm.arm = AIMS[k] ?? 0
    else if (k === 0 && (this.game.crew[who]?.guns.length ?? 0) < 3) arm.arm = 0
  }
  private ring(x: number, y: number, r: number, ink: string, life = 360) {
    this.show(x, y, life, (c, t) => {
      const at = r * Math.sqrt(t)
      for (let i = 0; i < 64; i += r > 60 ? 1 : 2) if ((i + Math.floor(t * 9)) % 4) rect(c, x * CELL + COS[i]! * at, y * CELL + SIN[i]! * at * 0.8, t > 0.6 ? 1 : 2, t > 0.6 ? 1 : 2, ink)
    })
  }
  private muzzle(c: Ctx, x: number, y: number, ux: number, uy: number, big: number) {
    if (Math.abs(ux) > 0.75) return put(c, spark(big), x, y, ux < 0 ? -1 : 1)
    blob(c, x, y, 2 + big, 2 + big, GOLD)
    blob(c, x + ux * 2, y + uy * 2, 1 + big, 1 + big, PAPER)
    line(c, x, y, x + ux * (4 + big * 3), y + uy * (4 + big * 3), GOLD, 2)
  }
  private jolt(much: number) {
    if (!this.calm) this.shake = Math.max(this.shake, much)
  }
  /** 1 for what happens here, less for what is far off the picture */
  private close = (x: number, y: number) => Math.max(0, Math.min(1, 1.6 - far(x * CELL - this.x, y * CELL - this.y) / (16 * CELL)))

  // ---- The night

  private darkness() {
    const { game } = this, base = game.setup.map === M.downstairs ? 0.9 : 0.82
    if (game.phase === 'day') return game.setup.map === M.downstairs ? 0.42 : 0
    return game.card === C.moon ? 0.5 : game.card === C.dark ? 0.965 : base
  }
  private figure(k: number, step: number, seed: number): Picture {
    const { id } = DEAD[k]!
    return isBoss(k) ? boss(id, step) : id === 'dog' ? dog(step) : id === 'bird' ? crow(step, false) : zed(id, step, seed)
  }

  /** Where tonight's dead will walk, worked out again when something was built. */
  private footprints(now: number) {
    const { game } = this, key = `${game.night}|${game.things.length}|${game.counts.dug ?? 0}|${game.counts.built ?? 0}|${game.counts.water ?? 0}|${game.route}`
    if (key === this.pathKey || now - this.pathAt < 700) return
    this.pathKey = key
    this.pathAt = now
    this.paths = game.graves.flatMap((g, i) => game.route[i] ? [{ cells: game.trail(g), part: game.route[i]!, x: g.x, y: g.y }] : [])
  }

  draw(now: number, part: number, ms: number, sight: Sight) {
    if (!this.measure()) return
    this.now = now
    for (const { run } of this.waiting.filter(({ at }) => at <= now)) run()
    this.waiting = this.waiting.filter(({ at }) => at > now)
    this.follow(sight, part, this.stale ? 1e6 : ms)
    this.stale = false
    this.ground.refresh()
    const { game, zoom } = this, w = Math.ceil(this.wide / zoom) + 2, h = Math.ceil(this.high / zoom) + 2
    if (this.small.canvas.width !== w || this.small.canvas.height !== h) {
      Object.assign(this.small.canvas, { width: w, height: h })
      this.small.c.imageSmoothingEnabled = false
    }
    this.shake *= Math.exp(-ms / 130)
    const jx = this.shake > 0.3 ? (Math.random() - 0.5) * this.shake : 0, jy = this.shake > 0.3 ? (Math.random() - 0.5) * this.shake : 0
    const left = this.x + jx - this.wide / 2 / zoom, top = this.y + jy - this.high / 2 / zoom, ox = this.ox = Math.floor(left), oy = this.oy = Math.floor(top), { c } = this.small
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillStyle = '#0d0c1a'
    c.fillRect(0, 0, w, h)
    c.translate(-ox, -oy)
    // Only the part of the land that there is
    const sx = Math.max(0, ox), sy = Math.max(0, oy), ex = Math.min(W * CELL, ox + w), ey = Math.min(H * CELL, oy + h)
    if (ex > sx && ey > sy) c.drawImage(this.ground.canvas, sx, sy, ex - sx, ey - sy, sx, sy, ex - sx, ey - sy)

    const x0 = Math.max(0, Math.floor(ox / CELL) - 1), x1 = Math.min(W - 1, Math.floor((ox + w) / CELL) + 1), y0 = Math.max(0, Math.floor(oy / CELL) - 1), y1 = Math.min(H - 1, Math.floor((oy + h) / CELL) + 3)
    const day = game.phase === 'day', want = this.darkness(), ticks = Math.floor(now / 130)
    this.shade += Math.max(-ms / 1800, Math.min(ms / 1800, want - this.shade))
    const lights: [number, number, number][] = [], stage: { y: number; draw: () => void }[] = []
    const stand = (made: Picture, x: number, y: number, way = 1, shadow = true, faint = false) => stage.push({
      y, draw: () => {
        if (shadow) weave(c, x - 6, y - 1, 12, 3, INK, 0.45)
        if (faint) c.globalAlpha = 0.5
        put(c, made, x, y, way)
        c.globalAlpha = 1
      }
    })

    // The ground that moves, and everything that stands
    let fires = 0
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const i = cy * W + cx, x = cx * CELL, y = cy * CELL, kind = game.kind[i]!, thing = game.thing[i]!, mx = x + 8, my = y + 13
      if (game.flooded(i) && !game.hole[i]) {
        rect(c, x, y, CELL, CELL, '#3a6fae')
        rect(c, x + hash(i) * 8, y + (ticks + i) % 14, 6, 1, '#8fc0e8')
      } else if (game.hole[i] === WATER && !game.ice[i] && game.bodies[i]! < 7) {
        const at = (ticks + i * 5) % 22
        if (at < 9) rect(c, x + 2 + at, y + 8 + i % 5, 4, 1, '#8fc0e8')
        if (game.live[i] && hash(i + ticks) < 0.35) this.bolt(c, x + 1, y + 6 + hash(i * ticks) * 8, x + 15, y + 6 + hash(i + ticks * 3) * 8, ticks + i)
      } else if (game.wet[i]! > 0 && !game.hole[i]) weave(c, x, y, CELL, CELL, '#3f5f86', Math.min(0.32, game.wet[i]! / 260))
      if (game.trip[i]! > 0) line(c, x, y + 10, x + 15, y + 6, '#d9c9a2')
      if (game.fear[i]! > 0) weave(c, x, y, CELL, CELL, '#ffcf21', 0.12)
      if (game.fire[i]! > 0) {
        stand(fire(ticks + i), mx, my + 1, hash(i) < 0.5 ? 1 : -1, false)
        if (hash(i * 7) < 0.5) stand(fire(ticks + i + 2, 0.7), x + 3, y + 7, 1, false)
        if (((cx + cy) & 1) === 0 && fires++ < 40) lights.push([mx, y + 4, 58])
      }
      if (game.plan[i]) this.site(c, stage, i, x, y)
      if (thing && thing !== EARTHEN) {
        const shaken = now - (this.struck.get(i) ?? -1e6) < 120 ? 1 : 0
        const made = thing === TREE ? game.setup.map === M.downstairs ? roots(i) : oak(i, Math.min(5, game.left[i]!)) : thing === WRECK ? car(Math.floor(hash(i) * 4)) : thing === HEDGE ? hedge(i) : thing === ROCK ? rock(i) : thing === SHED ? shed(i) : ride(i)
        // Whatever makes room for something you drew is half gone already.
        stand(made, mx + shaken, my + 1, thing === WRECK && hash(i * 3) < 0.5 ? -1 : 1, true, game.plan[i]! > 0)
      }
      if (kind) this.thing(c, stage, i, x, y, lights, now)
      if (game.roof[i]) {
        const near = game.crew.some(o => Math.abs(o.x - cx - 0.5) < 1.4 && o.y > cy - 0.6 && o.y < cy + 1.9)
        stage.push({ y: y + 17, draw: () => {
          c.globalAlpha = near ? 0.4 : 1
          put(c, roof(), mx, my + 2)
          c.globalAlpha = 1
        } })
      }
    }
    if (day) {
      this.footprints(now)
      this.trails(c, now)
    }
    if (sight.ring) this.edge(c, x0, x1, y0, y1, now)

    for (const g of game.graves) {
      const x = (g.x + 0.5) * CELL, y = (g.y + 0.5) * CELL
      if (!this.inside(x, y, 40)) continue
      stand(grave(g.open), x, y + 4, 1, false)
      if (g.open && !day) lights.push([x, y - 4, 34])
      if (g.charge) {
        stand(own('dynamite'), x + 7, y + 6, 1, false)
        lights.push([x + 12, y, 60 + (ticks & 1) * 8])
        if (ticks & 1) this.burst(x / CELL + 0.9, y / CELL - 0.2, 1, [GOLD, PAPER], 30, 260, 6)
      }
    }
    for (const box of game.crates) {
      const x = box.x * CELL, y = box.y * CELL
      if (!this.inside(x, y, 30)) continue
      stand(crate(box.what), x, y + 4 - (Math.floor(now / 300) & 1))
      if (!day) lights.push([x, y, 40])
    }

    // Who walks around
    const eyes: [number, number, number][] = [], marks: [number, number][] = []
    let chief: Body | undefined
    for (const z of game.dead) {
      if (isBoss(z.k)) chief = z
      if (z.hp <= 0 || z.under) continue
      const t = this.traces.get(z.id) ?? this.trace(z), at = this.between(t, part), x = at.x * CELL, y = at.y * CELL + 3
      if (!this.inside(x, y, isBoss(z.k) ? 70 : 24)) continue
      if (!seen(game, z) && !z.asleep && z.k === Z.librarian) continue
      const fly = flies(z.k), cell = game.at(z.x, z.y), deep = !fly && game.hole[cell]! > 0 && game.bodies[cell]! < 7 && !game.ice[cell] && !game.bridge[cell] ? 6 - Math.min(5, game.bodies[cell]!) : 0
      const still = z.stun > 0 || z.cold > 0 && z.stun > 0 || z.asleep, step = still ? 0 : Math.floor(t.walked * (isBoss(z.k) ? 2 : 3.2) + z.id) & 3
      let made = this.figure(z.k, fly ? Math.floor(now / 90 + z.id) & 3 : step, z.id)
      if (now - t.hit < 70) made = flash(made)
      else if (z.cold > 0) made = wash(made, '#9fe8f099')
      else if (z.wet > 0) made = wash(made, '#3f78d64d')
      else if (z.rage > 0) made = wash(made, '#e0372b40')
      stage.push({ y: fly ? y + 30 : y, draw: () => {
        if (fly) weave(c, x - 4, y - 1, 8, 2, INK, 0.5)
        else if (!deep) weave(c, x - (isBoss(z.k) ? 20 : 6), y - 1, isBoss(z.k) ? 40 : 12, 3, INK, 0.45)
        const high = fly && z.k === Z.bird ? 16 + Math.sin(now / 200 + z.id) * 3 : 0, shaky = z.stuck > 0 || z.shock > 0 ? (ticks + z.id) % 2 : 0
        if (deep) sunk(c, made, x + shaky, y, z.way || 1, deep)
        else put(c, made, x + shaky, y - high, z.way || 1)
        if (z.burn > 0) put(c, fire(ticks + z.id, 0.7), x, y - 4)
        if (z.stun > 8 && !z.asleep && !isBoss(z.k)) for (let n = 0; n < 2; n++) dot(c, x + Math.cos(now / 120 + n * 3.1) * 6, y - 23 + Math.sin(now / 120 + n * 3.1) * 2, GOLD)
        if (z.max > 75 && z.hp < z.max && !isBoss(z.k)) this.bar(c, x, y - 27, 14, z.hp / z.max, '#a6ee86')
      } })
      if (!fly && !isBoss(z.k) && z.k !== Z.scarecrow && !z.asleep) eyes.push([x, y - 15 + deep, z.way || 1])
      if (z.mark > 0) marks.push([x, y - 30])
      if (z.burn > 0 && fires++ < 50) lights.push([x, y - 8, 34])
      if (isBoss(z.k)) lights.push([x, y - 16, 62])
    }
    game.crew.forEach((_, n) => this.person(c, stage, n, n === this.me && sight.me ? sight.me : this.between(this.people[n]!, part), now, lights))
    if (this.pet && game.crew.length === 1) {
      const at = this.between(this.pet, part), moved = far(this.pet.x - this.pet.px, this.pet.y - this.pet.py) > 0.02
      stand(companion(moved ? Math.floor(this.pet.walked * 3) : 0), at.x * CELL, at.y * CELL + 3, this.pet.x < this.pet.px - 0.01 ? -1 : 1)
    }
    for (const s of this.shows) if (!s.over) stage.push({ y: s.y - 1, draw: () => s.draw(c, this.age(s, now)) })
    for (const zone of game.zones) this.zone(c, stage, zone, lights, now)
    stage.sort((a, b) => a.y - b.y)
    for (const { draw } of stage) draw()
    if (sight.draft) this.draft(c, sight.draft)

    // What flies
    for (const s of game.shots) this.shot(c, s, part, now, lights)

    for (const s of this.shows) if (s.light && now - s.born < s.life) lights.push([s.x, s.y - 6, s.light * (1 - (now - s.born) / s.life * 0.6)])
    if (this.shade > 0.02) {
      this.dark.begin(w, h, ox, oy, NIGHT, Math.min(0.97, this.shade))
      for (const [x, y, r] of lights) this.dark.light(x, y, r, 0.8)
      this.dark.draw(c)
      for (const [x, y, r] of lights) if (r > 50) glow(c, x, y, r * 0.8, [255, 150, 60], 0.07 * this.shade)
    }
    if (game.card === C.fog && !day || game.setup.map === M.bog && !day && game.night % 2 === 0) {
      this.fog.begin(w, h, ox, oy, FOG, 0.93)
      for (const o of game.crew) this.fog.light(o.x * CELL, o.y * CELL - 8, 8.4 * CELL, 1, 0.4)
      for (const i of game.things) if (game.kind[i] === P.lamp) this.fog.light((i % W + 0.5) * CELL, (Math.floor(i / W) + 0.5) * CELL, 3.4 * CELL, 0.8, 0.6)
      this.fog.draw(c)
    }
    // Eyes shine in the dark.
    if (this.shade > 0.3) for (const [x, y, way] of eyes) {
      const cell = game.at(x / CELL, y / CELL + 0.8)
      if (game.card !== C.fog || game.crew.some(o => far(o.x - x / CELL, o.y - y / CELL) < 7)) if (!game.lit[cell] || game.card === C.dark) rect(c, x + (way > 0 ? 3 : -4), y, 1, 2, '#fff36b')
    }
    for (const [x, y] of marks) {
      const up = Math.floor(now / 160) & 1
      poly(c, [x - 3, y - 3 - up, x + 3, y - 3 - up, x, y - up], GOLD)
    }
    for (const [gx, gy, much, age, , what] of game.goods as [number, number, number, number, number, number][]) {
      // It pops out of a pocket, and lies there until it comes to you.
      const x = Math.round(gx * CELL), y = Math.round(gy * CELL - (age < 8 ? Math.sin(age / 8 * Math.PI) * 9 : 0))
      if (this.inside(x, y, 8)) load(c, x, y, what, much > 2)
    }
    for (const [tx, ty, worth] of game.teeth as [number, number, number][]) {
      const x = tx * CELL, y = ty * CELL
      if (!this.inside(x, y, 6)) continue
      const big = worth > 2 ? 1 : 0
      rect(c, x - 2 - big, y - 2 - big, 4 + big * 2, 5 + big * 2, INK)
      rect(c, x - 1 - big, y - 1 - big, 2 + big * 2, 2 + big * 2, PAPER)
      rect(c, x - 1 - big, y + 1 + big, 1, 1, PAPER)
      rect(c, x + big, y + 1 + big, 1, 1, GOLD)
      if ((Math.floor(now / 110) + Math.floor(tx * 31)) % 19 === 0) {
        rect(c, x - 3, y - 1, 7, 1, '#ffffff')
        rect(c, x, y - 4, 1, 7, '#ffffff')
      }
    }
    this.flying(c, ms, now)
    for (const s of this.shows) if (s.over) s.draw(c, this.age(s, now))
    this.shows = this.shows.filter(s => now - s.born < s.life)
    for (const n of this.nums) {
      const t = (now - n.born) / 650, text = String(n.value), up = Math.round(12 * Math.sqrt(t))
      for (let i = 0; i < text.length; i++) put(c, digit(Number(text[i]), n.ink), n.x + i * 4 - text.length * 2, n.y - up)
    }
    this.nums = this.nums.filter(n => now - n.born < 650)
    if (game.card === C.rain && !day && !this.calm) for (let n = 0; n < w * h / 900; n++) {
      const x = ox + hash(n + ticks) * w, y = oy + hash(n * 3 + ticks) * h
      line(c, x, y, x - 2, y + 6, '#8fb4dc')
    }
    if (game.card === C.wind && !day && !this.calm) for (let n = 0; n < 12; n++) {
      const x = ox + (hash(n) * w + now * (0.12 + hash(n + 9) * 0.08)) % w, y = oy + hash(n * 5) * h + Math.sin(now / 300 + n) * 4
      rect(c, x, y, 3, 1, n & 1 ? '#a6c25c' : '#c8692b')
    }
    if (sight.throws) this.target(c, sight.throws, part, now, sight)
    if (now - this.flash < 260) {
      c.globalAlpha = this.calm ? 0.2 : 0.75 * (1 - (now - this.flash) / 260)
      rect(c, ox, oy, w, h, PAPER)
      c.globalAlpha = 1
    }

    const { main } = this
    main.imageSmoothingEnabled = false
    main.drawImage(this.small.canvas, 0, 0, w, h, Math.round((ox - left) * zoom), Math.round((oy - top) * zoom), w * zoom, h * zoom)
    this.letters(main, left, top, part, sight, now, chief)
  }
  /** From 0 to 1. What a message told between two pictures can be younger than this one. */
  private age = (s: { born: number; life: number }, now: number) => Math.max(0, Math.min(1, (now - s.born) / s.life))
  private inside = (x: number, y: number, room: number) => x > this.ox - room && y > this.oy - room && x < this.ox + this.small.canvas.width + room && y < this.oy + this.small.canvas.height + room + 20
  private bar(c: Ctx, x: number, y: number, wide: number, part: number, ink: string) {
    rect(c, x - wide / 2 - 1, y - 1, wide + 2, 4, INK)
    rect(c, x - wide / 2, y, Math.max(1, Math.round(wide * Math.max(0, part))), 2, ink)
  }

  private thing(c: Ctx, stage: { y: number; draw: () => void }[], i: number, x: number, y: number, lights: [number, number, number][], now: number) {
    const { game } = this, k = game.kind[i]!, part = PARTS[k]!, mx = x + 8, my = y + 14, hp = part.hp ? game.hp[i]! / part.hp : 1, hit = now - (this.struck.get(i) ?? -1e6) < 90, ticks = Math.floor(now / 130)
    if (FLAT.has(k)) {
      const used = game.load[i]! > 0
      stage.push({ y: y + 1, draw: () => {
        const made = own(part.id)
        put(c, used && k !== P.cans ? wash(made, '#1a132680') : made, x, y + 2)
        if (k === P.spring) this.arrow(c, mx, y + 8, game.dir[i]!, 6)
      } })
      return
    }
    if (k === P.log) {
      const used = game.load[i]! > 0
      stage.push({ y: my, draw: () => {
        if (used) return void weave(c, x, y + 6, CELL, 6, '#5b3523', 0.4)
        put(c, own('log'), x - 1, y + 2)
        this.arrow(c, mx, y + 10, game.dir[i]!, 9, GOLD)
      } })
      return
    }
    const out = k === P.lamp && game.load[i]! < 0, open = k === P.gate && game.crew.some(o => !o.down && far(o.x - i % W - 0.5, o.y - Math.floor(i / W) - 0.5) < 1.25), turn = this.turned.get(i)
    const way = k === P.nest ? COS[game.dir[i]!]! < -0.1 ? -1 : 1 : turn?.way ?? 1, made = look(k, k === P.hot ? ticks : i, hp < 0.55 ? 1 : 0, open || k === P.nest || (k === P.hot && game.powered(i)))
    stage.push({ y: k === P.wire || k === P.hot || k === P.bank ? y + 11 : my, draw: () => {
      if (part.solid && !['fence', 'bags', 'brick', 'gate'].includes(part.id)) weave(c, mx - 9, my - 1, 18, 3, INK, 0.45)
      const kick = turn && now - turn.at < 60 ? -way : 0
      const aim = game.dir[i]!, behind = k === P.nest && SIN[aim]! < -0.3
      if (behind) this.barrel(c, mx, my - 16, aim)
      put(c, out ? wash(made, '#1a1326a0') : hit ? flash(made) : made, mx + kick, my, way)
      if (k === P.nest && !behind) this.barrel(c, mx, my - 16, aim)
      if (hp < 0.92 && part.hp) this.bar(c, mx, y + 15, 12, hp, hp < 0.35 ? RED : hp < 0.65 ? GOLD : '#a6ee86')
      if (k === P.power && game.power && game.phase === 'night' && ticks % 4 === 0) this.puff(i % W + 0.3, y / CELL - 0.5, 1, '#8f99a8', 3)
      if (part.power && !game.powered(i) && Math.floor(now / 500) & 1) {
        poly(c, [mx + 1, y - 22, mx - 3, y - 15, mx, y - 15, mx - 1, y - 9, mx + 4, y - 17, mx + 1, y - 17], GOLD)
        line(c, mx - 5, y - 21, mx + 5, y - 10, RED)
      }
      if (k === P.gram && ticks % 6 === 0 && game.phase === 'night') this.say(i % W + 0.5 + Math.random(), y / CELL - 1, '♪', '#c7a2ff')
    } })
    if (k === P.lamp && !out) {
      const more = game.crew.some(o => game.is(o, 'watchman')) ? 2 : 0
      lights.push([mx, y + 6, (part.reach! + more) * CELL * 1.32 + (ticks % 7 === 0 ? 2 : 0)])
    } else if (k === P.kitchen || k === P.still || k === P.kiln) lights.push([mx, y + 4, 44])
    else if (k === P.power && game.power) lights.push([mx, y + 4, 40])
    else if (k === P.search && game.powered(i)) {
      const d = game.dir[i]!
      for (let n = 2; n < 10; n += 2) lights.push([mx + COS[d]! * n * CELL, y + SIN[d]! * n * CELL, 24 + n * 4])
    } else if (k === P.coil && game.powered(i)) lights.push([mx, y - 12, 40])
  }
  /** Something that still has to be built */
  private site(c: Ctx, stage: { y: number; draw: () => void }[], i: number, x: number, y: number) {
    const { game } = this, k = game.plan[i]!, part = PARTS[k]!, done = game.done[i]! / 100
    if (k === P.ditch || part.hole || k === P.floor) {
      weave(c, x + 1, y + 1, 14, 14, k === P.ditch ? '#4b2f2b' : '#ecc98a', 0.25 + done * 0.6)
      for (let n = 0; n < 16; n += 4) for (const [a, b] of [[n, 0], [n + 2, 15], [0, n + 2], [15, n]] as const) rect(c, x + a, y + b, 2, 1, PAPER)
      if (k !== P.ditch) stage.push({ y: y + 2, draw: () => {
        c.globalAlpha = 0.6
        put(c, own(part.id === 'boards' || part.id === 'oil' || part.id === 'stakes' ? part.id : part.id === 'plank' || part.id === 'trapdoor' ? part.id : 'earth'), x - 1, y + 2)
        c.globalAlpha = 1
      } })
    } else stage.push({ y: y + 13, draw: () => {
      c.globalAlpha = 0.35 + done * 0.5
      const flat = FLAT.has(k) || k === P.log
      put(c, wash(flat ? own(part.id) : look(k, i), '#fff6e04d'), flat ? x : x + 8, flat ? y + 2 : y + 14, COS[game.pdir[i]!]! < -0.1 && k === P.nest ? -1 : 1)
      c.globalAlpha = 1
    } })
    if (done) stage.push({ y: y + 40, draw: () => this.bar(c, x + 8, y + 12, 12, done, PAPER) })
  }
  /** The gun in a nest, pointing where it shoots */
  private barrel(c: Ctx, x: number, y: number, dir: number) {
    const dx = COS[dir]!, dy = SIN[dir]! * 0.8
    line(c, x - dx * 3, y - dy * 3, x + dx * 14, y + dy * 14, INK, 4)
    line(c, x - dx * 2, y - dy * 2, x + dx * 13, y + dy * 13, '#5d6880', 2)
    rect(c, x + dx * 13 - 1, y + dy * 13 - 1, 3, 3, GOLD)
  }
  private arrow(c: Ctx, x: number, y: number, dir: number, long: number, ink = PAPER) {
    const dx = COS[dir]!, dy = SIN[dir]!
    line(c, x - dx * long / 2, y - dy * long / 2, x + dx * long, y + dy * long, ink)
    for (const turn of [26, 38]) line(c, x + dx * long, y + dy * long, x + dx * long + COS[(dir + turn) % 64]! * 4, y + dy * long + SIN[(dir + turn) % 64]! * 4, ink)
  }

  private person(c: Ctx, stage: { y: number; draw: () => void }[], n: number, at: { x: number; y: number }, now: number, lights: [number, number, number][]) {
    const { game } = this, o = game.crew[n]!, arm = this.arms[n]!, t = this.people[n]!, x = at.x * CELL, y = at.y * CELL + 3, owl = game.habit(o, 'owl')
    if (o.under >= 0) {
      if (Math.floor(now / 90) % 3 === 0) this.show(at.x, at.y, 900, c => put(c, hill(Math.floor(at.x * 2)), at.x * CELL, at.y * CELL), false)
      lights.push([x, y, 30])
      return
    }
    lights.push([x, y - 8, (3.6 + owl * 0.8) * CELL])
    const moving = far(t.x - t.px, t.y - t.py) > 0.02 || o.walk > 0, cell = game.at(at.x, at.y), deep = game.hole[cell]! > 0 && game.bodies[cell]! < 7 && !game.ice[cell] && ![6, 7].includes(game.hole[cell]!) ? 6 : 0
    const busy = o.doing > 0 && o.doing !== 5 && now - arm.fired > 260, pose: Pose = o.down ? 'down' : busy ? 'dig' : moving ? 'run' : 'aim', step = busy ? Math.floor(now / 170) : moving ? Math.floor(t.walked * 2.6 + n) : 0
    const swung = now - arm.swung < 130, way = COS[o.look]! < -0.08 ? -1 : 1
    let made = hero(o.who, n, swung && !o.down ? 'dig' : pose, swung ? 1 : step, arm.arm)
    if (o.bitten > 5) made = flash(made)
    stage.push({ y, draw: () => {
      if (n === this.me) {
        // A ring around your feet, so you find yourself
        for (let i = 0; i < 64; i += 4) rect(c, x + COS[i]! * 9, y - 1 + SIN[i]! * 5, 2, 1, COAT[n & 3]![1])
      }
      if (!deep) weave(c, x - 6, y - 1, 12, 3, INK, 0.45)
      if (game.is(o, 'twins') && !o.down) put(c, hero(o.who, n, pose, step + 2, 0), x - way * 8, y + 2, way)
      if (deep && !o.down) sunk(c, made, x, y, way, deep)
      else put(c, made, x, y, way)
      if (o.down) {
        this.bar(c, x, y - 16, 20, Math.max(o.lift / 45, game.crew.length === 1 ? (game.dogAt[2] ?? 0) / 38 : 0), '#a6ee86')
        if (Math.floor(now / 250) & 1) for (const [up, high] of [[27, 6], [20, 2]] as const) rect(c, x - 1, y - up, 3, high, RED)
      } else if (o.hp < o.max - 1) this.bar(c, x, y + 4, 16, o.hp / o.max, o.hp < o.max * 0.34 ? RED : '#a6ee86')
    } })
  }

  private zone(c: Ctx, stage: { y: number; draw: () => void }[], z: { k: string; x: number; y: number; r: number; left: number; a: number; by: number }, lights: [number, number, number][], now: number) {
    const x = z.x * CELL, y = z.y * CELL, ticks = Math.floor(now / 130)
    if (!this.inside(x, y, 90)) return
    if (z.k === 'alarm') {
      stage.push({ y, draw: () => put(c, own('alarm'), x - 7 + (ticks & 1) * 2, y - 8 - (ticks % 3)) })
      if (ticks % 4 === 0) this.ring(z.x, z.y, 34, GOLD, 500)
    } else if (z.k === 'smoke') {
      stage.push({ y: y + 40, draw: () => {
        for (let n = 0; n < 15; n++) {
          const a = n * 2.4 + now / 2600, r = (0.25 + hash(n) * 0.75) * z.r * CELL
          blob(c, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.75 - 6, 12 + hash(n + 4) * 6, 9 + hash(n + 7) * 4, n % 3 ? '#8f99a8' : '#b6bdc8')
        }
      } })
    } else if (z.k === 'glue') {
      weave(c, x - 26, y - 18, 52, 38, '#f2ead0', 0.35)
      for (let n = 0; n < 7; n++) blob(c, x + COS[n * 9]! * hash(n) * 26, y + SIN[n * 9]! * hash(n) * 18, 5, 3, '#f2ead0')
    } else if (z.k === 'flare' || z.k === 'noon') {
      const noon = z.k === 'noon'
      lights.push([x, y - 8, z.r * CELL * 1.7], [x, y - 8, z.r * CELL])
      stage.push({ y: y + 60, draw: () => {
        const up = 30 + Math.sin(now / 300) * 2
        blob(c, x, y - up, noon ? 7 : 4, noon ? 7 : 4, noon ? GOLD : '#ff6a4a')
        blob(c, x, y - up, noon ? 4 : 2, noon ? 4 : 2, PAPER)
      } })
    } else if (z.k === 'queen') stage.push({ y: y + 9, draw: () => {
      for (let n = 0; n < 9; n++) rect(c, x + Math.cos(now / 160 + n * 2.1) * (6 + n * 2), y - 8 + Math.sin(now / 130 + n * 1.7) * (5 + n), 2, 1, n & 1 ? GOLD : INK)
    } })
    else if (z.k === 'buried') {
      rect(c, x - 4, y - 2, 8, 4, '#64412f')
      rect(c, x - 1, y - 1, 2, 1, Math.floor(now / 400) & 1 ? RED : INK)
    }
    else if (z.k === 'log') {
      stage.push({ y: y + 4, draw: () => {
        rect(c, x - 9, y - 16, 18, 18, '#5b3523')
        for (let n = 0; n < 4; n++) rect(c, x - 9, y - 16 + (n * 5 + ticks * 3) % 18, 18, 2, n & 1 ? '#8a5631' : '#c99255')
        for (const d of [-10, 8]) blob(c, x + d, y - 7, 3, 9, '#ecc98a')
      } })
      if (ticks & 1) this.puff(z.x, z.y, 1, '#a8713f', 14, 500)
    }
  }
  private shot(c: Ctx, s: { k: string; x: number; y: number; dx: number; dy: number; left: number; a: number }, part: number, now: number, lights: [number, number, number][]) {
    const x = (s.x + s.dx * (part - 1)) * CELL, y = (s.y + s.dy * (part - 1)) * CELL, spin = Math.floor(now / 60)
    if (!this.inside(x, y, 20)) return
    if (s.k === 'bolt' || s.k === 'nail') return line(c, x - s.dx * 9, y - 9 - s.dy * 9, x + s.dx * 3, y - 9 + s.dy * 3, '#ecc98a', 1)
    if (s.k === 'bee') return void (rect(c, x - 1, y - 11 + spin % 2, 3, 2, GOLD), dot(c, x, y - 11 + spin % 2, INK), dot(c, x, y - 13 + spin % 2, PAPER))
    if (s.k === 'record') {
      const flat = spin & 1
      blob(c, x, y - 7, 5, flat ? 4 : 3, INK)
      blob(c, x, y - 7, 2, flat ? 2 : 1, RED)
      return
    }
    // Everything else goes up and comes down.
    const all = Math.max(1, s.a || 10), t = 1 - (s.left - part + 1) / all, high = Math.max(0, Math.sin(Math.max(0, Math.min(1, t)) * Math.PI)) * Math.min(56, all * 3.4) + 6
    weave(c, x - 3, y - 1, 6, 3, INK, 0.5)
    const Y = y - high
    if (s.k === 'flare') {
      blob(c, x, Y, 3, 3, '#ff6a4a')
      dot(c, x, Y, PAPER)
      lights.push([x, Y, 60])
    } else if (s.k === 'grenade' || s.k === 'shell') {
      blob(c, x, Y, 3, 3, INK)
      rect(c, x - 1, Y - 2, 2, 1, '#8ba765')
    }
    else if (s.k === 'milk') {
      rect(c, x - 2, Y - 3, 4, 6, PAPER)
      rect(c, x - 1, Y - 5, 2, 2, '#dfe7ef')
    }
    else if (s.k === 'ball') {
      blob(c, x, Y, 5, 4, '#587f41')
      rect(c, x - 4, Y - 1, 8, 2, '#3f78d6')
    }
    else if (s.k === 'dropped') {
      blob(c, x, Y, 2, 2, '#6fd05a')
      lights.push([x, Y, 30])
    }
    else {
      put(c, own(s.k), x - 7, Y - 7)
      if (s.k === 'petrol' || s.k === 'dynamite') lights.push([x, Y, 42])
    }
  }
  private flying(c: Ctx, ms: number, now: number) {
    const s = Math.min(0.05, ms / 1000)
    for (const b of this.bits) {
      b.x += b.vx * s
      b.y += b.vy * s
      b.high += b.up * s
      b.up -= b.pull * s
      if (b.high < 0) {
        b.high = 0
        b.up *= -0.3
        b.vx *= 0.6
        b.vy *= 0.6
      }
      rect(c, b.x, b.y - b.high, b.size, b.size, b.ink)
    }
    this.bits = this.bits.filter(b => now - b.born < b.life)
  }

  /** Feet on the ground: who comes from where tonight. Red for where most of them walk. */
  private trails(c: Ctx, now: number) {
    for (const { cells, part } of this.paths) {
      const many = part >= 40, ink = many ? '#ff5a2b' : '#ffcf21', lanes = many ? 2 : 1
      let [px, py] = [0, 0]
      cells.forEach((i, n) => {
        const x = (i % W + 0.5) * CELL, y = (Math.floor(i / W) + 0.5) * CELL
        if (n && this.inside(x, y, 20)) {
          const dx = x - px, dy = y - py, d = far(dx, dy) || 1, ux = -dy / d, uy = dx / d, fresh = Math.floor(now / 140) % Math.max(1, cells.length) === n
          for (let lane = 0; lane < lanes; lane++) for (const side of [0, 1]) {
            const off = (side ? 3 : -3) + (lanes > 1 ? lane * 11 - 5.5 : 0), a = x - dx * (side ? 0.5 : 0) + ux * off, b = y - dy * (side ? 0.5 : 0) + uy * off
            rect(c, a - 1, b - 1, 4, 4, INK)
            rect(c, a, b, 2, 2, fresh ? PAPER : ink)
          }
        }
        ;[px, py] = [x, y]
      })
    }
  }
  /** The edge of the light: that far you can build. */
  private edge(c: Ctx, x0: number, x1: number, y0: number, y1: number, now: number) {
    const { lit } = this.game, run = Math.floor(now / 120) % 6
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * W + x
      if (!lit[i]) continue
      for (const [d, a, b, along] of [[-W, 0, 0, 1], [W, 0, 15, 1], [-1, 0, 0, 0], [1, 15, 0, 0]] as const) if (!lit[i + d]) for (let n = 0; n < CELL; n++) if ((n + x * 4 + y * 4 + run) % 6 < 3) rect(c, x * CELL + a + (along ? n : 0), y * CELL + b + (along ? 0 : n), 1, 1, GLOW)
    }
  }
  private draft(c: Ctx, { part, dir, cells, ok, raze }: Draft) {
    const it = PARTS[part]
    cells.forEach((i, n) => {
      const x = i % W * CELL, y = Math.floor(i / W) * CELL, good = ok[n], ink = raze ? '#ff8160' : good ? '#a6ee86' : '#ff5a4a'
      weave(c, x, y, CELL, CELL, ink, good || raze ? 0.4 : 0.55)
      for (const [a, b, w, h] of [[0, 0, 16, 1], [0, 15, 16, 1], [0, 0, 1, 16], [15, 0, 1, 16]] as const) rect(c, x + a, y + b, w, h, ink)
      if (raze) return void (line(c, x + 3, y + 3, x + 12, y + 12, RED, 2), line(c, x + 12, y + 3, x + 3, y + 12, RED, 2))
      if (!it || part === P.ditch || part === P.fill || part === P.floor || (it.hole && it.id !== 'trapdoor')) return
      c.globalAlpha = good ? 0.8 : 0.35
      if (FLAT.has(part) || part === P.log || it.hole) put(c, own(it.id), x, y + 2)
      else put(c, look(part, i), x + 8, y + 14, COS[dir]! < -0.1 && part === P.nest ? -1 : 1)
      c.globalAlpha = 1
    })
    const i = cells[cells.length - 1]
    if (!it || i === undefined || raze) return
    const x = (i % W + 0.5) * CELL, y = (Math.floor(i / W) + 0.5) * CELL
    if (it.reach) {
      // How far it works, and which way
      const r = it.reach * CELL, cone = part === P.nest ? 9 : 32
      for (let n = -cone; n < cone; n++) if ((n & 1) === 0) for (const s of [0, 0.5]) {
        const a = (dir + n + 128) % 64, bx = COS[a]! * (1 - s) + COS[(a + 1) % 64]! * s, by = SIN[a]! * (1 - s) + SIN[(a + 1) % 64]! * s
        rect(c, x + bx * r, y + by * r, 2, 2, PAPER)
      }
      if (cone < 32) for (const n of [-cone, cone]) for (let q = 10; q < r; q += 6) rect(c, x + COS[(dir + n + 64) % 64]! * q, y + SIN[(dir + n + 64) % 64]! * q, 2, 2, PAPER)
    }
    if (part === P.log) for (let q = 12; q < 11 * CELL; q += 5) for (const s of [-1.2, 1.2]) rect(c, x + COS[dir]! * q - SIN[dir]! * s * CELL, y + SIN[dir]! * q + COS[dir]! * s * CELL, 2, 2, PAPER)
    if (part === P.log || part === P.spring || part === P.nest) this.arrow(c, x, y, dir, 14, GOLD)
  }
  private target(c: Ctx, { x, y, reach }: { x: number; y: number; reach: number }, part: number, now: number, sight: Sight) {
    const me = sight.me ?? this.between(this.people[Math.max(0, this.me)]!, part), dx = x - me.x, dy = y - me.y, d = far(dx, dy) || 1, k = Math.min(1, reach / d), tx = (me.x + dx * k) * CELL, ty = (me.y + dy * k) * CELL
    for (let i = 0; i < 64; i += 2) rect(c, me.x * CELL + COS[i]! * reach * CELL, me.y * CELL + SIN[i]! * reach * CELL, 1, 1, PAPER)
    for (let n = 1; n < 12; n++) rect(c, me.x * CELL + (tx - me.x * CELL) * n / 12, me.y * CELL + (ty - me.y * CELL) * n / 12 - Math.sin(n / 12 * Math.PI) * 26, 2, 2, GOLD)
    for (let i = Math.floor(now / 90) % 4; i < 64; i += 4) rect(c, tx + COS[i]! * 14, ty + SIN[i]! * 10, 2, 2, GOLD)
  }

  // ---- Letters, and arrows to what is off the picture. On the big canvas, so they stay sharp.

  private letters(m: Ctx, left: number, top: number, part: number, sight: Sight, now: number, chief?: Body) {
    const { game, zoom, ratio } = this, css = (n: number) => Math.round(n * ratio * (this.me < 0 ? Math.max(1, this.wide / this.ratio / 1100) : 1)), at = (x: number, y: number) => [Math.round((x - left) * zoom), Math.round((y - top) * zoom)] as const
    // Nothing behind the title: a name that walks there makes both unreadable.
    const thin = this.wide / this.ratio < 760, title = (x: number, y: number) => y < css(thin ? 84 : 66) && (thin || Math.abs(x - this.wide / 2) < css(170))
    const write = (text: string, x: number, y: number, ink: string, size: number) => {
      if (title(x, y)) return
      m.font = `${css(size)}px 'Jersey 20', monospace`
      m.textAlign = 'center'
      m.textBaseline = 'middle'
      m.fillStyle = INK
      const o = Math.max(2, css(2))
      for (const [a, b] of [[-o, 0], [o, 0], [0, -o], [0, o], [0, o * 1.6]] as const) m.fillText(text, x + a, y + b)
      m.fillStyle = ink
      m.fillText(text, x, y)
    }
    for (const w of this.words) {
      const t = (now - w.born) / (w.big ? 1900 : 1100), [x, y] = at(w.x, w.y - 12 * Math.sqrt(Math.min(1, t * 1.5)))
      m.globalAlpha = t > 0.75 ? Math.max(0, (1 - t) * 4) : 1
      write(w.text, x, y, w.ink, w.big ? 25 : 19)
      m.globalAlpha = 1
    }
    this.words = this.words.filter(w => now - w.born < (w.big ? 1900 : 1100))
    const plates: [number, number][] = []
    if (game.crew.length > 1) game.crew.forEach((c, n) => {
      if (n === this.me || c.under >= 0) return
      const p = this.between(this.people[n]!, part), high = this.me < 0 ? 22 : 17, [x, low] = at(p.x * CELL, p.y * CELL - 29)
      let y = low
      // Two who stand together get their names above each other.
      while (plates.some(([a, b]) => Math.abs(a - x) < css(high * 6) && Math.abs(b - y) < css(high))) y -= css(high)
      plates.push([x, y])
      write(sight.names[n] ?? '', x, y, COAT[n & 3]![1], high)
    })
    if (game.phase === 'day') for (const path of this.paths) {
      const [x, y] = at((path.x + 0.5) * CELL, path.y * CELL - 32)
      write(path.part >= 99 ? 'All of them' : path.part >= 40 ? 'Half of them' : 'Some', x, y, path.part >= 40 ? '#ff8160' : GOLD, 19)
    }
    for (const g of game.graves) if (g.charge) {
      const [x, y] = at((g.x + 0.5) * CELL, g.y * CELL - 36)
      write(String(Math.ceil(g.charge / 15)), x, y, GOLD, 40)
    }
    if (this.me < 0) return
    // Pointers at the edge
    const room = css(30), { bottom = 0 } = sight.cover ?? {}, edge = (x: number, y: number, ink: string, made?: Picture, blink = false) => {
      const [sx, sy] = at(x * CELL, y * CELL), cx = this.wide / 2, cy = this.high / 2, low = this.high - bottom * ratio
      if (sx > 0 && sy > css(50) && sx < this.wide && sy < low - css(10)) return
      if (blink && Math.floor(now / 260) & 1) return
      const dx = sx - cx, dy = sy - cy, k = Math.min((cx - room) / (Math.abs(dx) || 1), (dy < 0 ? cy - css(thin ? 150 : 86) : low - cy - css(thin ? 168 : 118)) / (Math.abs(dy) || 1)), px = cx + dx * k, py = cy + dy * k, d = far(dx, dy) || 1, ux = dx / d, uy = dy / d, s = css(11)
      m.fillStyle = INK
      m.beginPath()
      m.moveTo(px + ux * s * 1.9, py + uy * s * 1.9)
      m.lineTo(px - uy * s * 1.3 - ux * s * 0.4, py + ux * s * 1.3 - uy * s * 0.4)
      m.lineTo(px + uy * s * 1.3 - ux * s * 0.4, py - ux * s * 1.3 - uy * s * 0.4)
      m.fill()
      m.fillStyle = ink
      m.beginPath()
      m.moveTo(px + ux * s * 1.4, py + uy * s * 1.4)
      m.lineTo(px - uy * s * 0.85, py + ux * s * 0.85)
      m.lineTo(px + uy * s * 0.85, py - ux * s * 0.85)
      m.fill()
      if (made) m.drawImage(made.canvas, Math.round(px - ux * s * 2 - made.canvas.width * zoom / 4), Math.round(py - uy * s * 2 - made.canvas.height * zoom / 4), made.canvas.width * zoom / 2, made.canvas.height * zoom / 2)
    }
    game.crew.forEach((c, n) => {
      if (n !== this.me) edge(c.x, c.y, c.down ? RED : COAT[n & 3]![1], c.down ? hero(c.who, n, 'stand') : undefined, c.down)
    })
    for (const box of game.crates) edge(box.x, box.y, GOLD, crate(box.what))
    for (const g of game.graves) if (g.charge) edge(g.x, g.y, RED, grave(true), true)
    if (chief && !chief.under) edge(chief.x, chief.y, '#c7a2ff')
    if (game.phase === 'day') for (const path of this.paths) edge(path.x, path.y, path.part >= 40 ? '#ff5a2b' : GOLD)
    else for (const z of game.dead) if (z.k === Z.taxman && z.a) edge(z.x, z.y, GOLD, own('scrap'), true)
  }
}
/** Earth, wood, scrap and fuel: the dark of each, its own ink and its light */
const GOODS = [['#64412f', '#80573a', '#a9794c'], ['#8a5631', '#c99255', '#ecc98a'], ['#5d6880', '#a3afbf', '#d9e2ea'], ['#8e2f35', '#e0523f', '#ffb25e']] as const
/** A handful of one of them on the ground */
function load(c: Ctx, x: number, y: number, what: number, big: boolean) {
  const [dark, ink, light] = GOODS[what]!, r = big ? 1 : 0
  if (what === 1) {
    // Two boards
    for (const [a, b] of big ? [[-5, -4], [-4, 0]] as const : [[-4, -1]] as const) {
      rect(c, x + a - 1, y + b - 1, 11, 5, INK)
      rect(c, x + a, y + b, 9, 3, ink)
      rect(c, x + a, y + b, 9, 1, light)
      rect(c, x + a + 7, y + b + 1, 2, 2, dark)
    }
  } else if (what === 3) {
    // A can
    rect(c, x - 3 - r, y - 4 - r, 7 + r * 2, 9 + r * 2, INK)
    rect(c, x - 2 - r, y - 2 - r, 5 + r * 2, 6 + r * 2, ink)
    rect(c, x - 2 - r, y - 2 - r, 1, 6 + r * 2, light)
    rect(c, x - 2, y, 5, 1, dark)
    rect(c, x + 1, y - 5 - r, 2, 3, light)
  } else {
    // A lump of earth, or a plate with a bolt through it
    rect(c, x - 4 - r, y - 2 - r, 9 + r * 2, 6 + r * 2, INK)
    rect(c, x - 2 - r, y - 3 - r, 5 + r * 2, 8 + r * 2, INK)
    rect(c, x - 3 - r, y - 1 - r, 7 + r * 2, 4 + r * 2, ink)
    rect(c, x - 1 - r, y - 2 - r, 3 + r * 2, 1, light)
    rect(c, x - 3 - r, y + 2 + r, 7 + r * 2, 1, dark)
    if (what === 2) rect(c, x - 1, y - 1, 2, 2, INK)
  }
}
const DOTS = { lamp: [255, 226, 122], turret: [159, 240, 255], built: [201, 146, 85], water: [63, 120, 214], ditch: [38, 24, 35], rock: [52, 40, 50], tree: [47, 82, 48], sea: [47, 93, 152], lit: [141, 171, 78], grass: [84, 108, 56], sand: [170, 146, 92], stone: [112, 110, 112], open: [224, 55, 43], shut: [140, 147, 161], dead: [166, 238, 134], crate: [255, 207, 33], me: [255, 255, 255], down: [255, 90, 74], friend: [121, 174, 245] }
/** The whole place on a few pixels, for the corner of the screen */
export function map(c: Ctx, game: Dig, me: number) {
  const img = c.createImageData(W, H), { data } = img
  const put = (i: number, what: keyof typeof DOTS) => {
    data.set(DOTS[what], i * 4)
    data[i * 4 + 3] = 255
  }
  for (let i = 0; i < W * H; i++) {
    const g = game.ground[i]!, t = game.thing[i]!, k = game.kind[i]!
    put(i, k ? k === P.lamp ? 'lamp' : PARTS[k]!.tab === 'turret' ? 'turret' : 'built' : game.hole[i] ? game.hole[i] === WATER ? 'water' : 'ditch' : t === EARTHEN || t === ROCK ? 'rock' : t ? 'tree' : g === SEA ? 'sea' : game.lit[i] ? 'lit' : g === GRASS ? 'grass' : g === SAND ? 'sand' : 'stone')
  }
  for (const g of game.graves) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) put((g.y + y) * W + g.x + x, g.open ? 'open' : 'shut')
  for (const z of game.dead) if (!z.under && !z.asleep && game.lit[game.at(z.x, z.y)]) put(game.at(z.x, z.y), 'dead')
  for (const box of game.crates) for (const d of [0, 1, W, W + 1]) put(game.at(box.x, box.y) + d, 'crate')
  game.crew.forEach((o, n) => {
    for (const d of [0, 1, W, W + 1]) put(game.at(o.x, o.y) + d, n === me ? 'me' : o.down ? 'down' : 'friend')
  })
  c.putImageData(img, 0, 0)
}
