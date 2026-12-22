import { BREAKING, COLUMN, GUARD, GUNS, H, HORSE, KINDS, LINE, size, SQUARE, W, type Field, type News, type Regiment, type WaterlooBattle } from './engine'
import type { Place } from './orders'

export const COATS = ['#2747a8', '#c9251b']
const INK = '#151a2e', PAPER = '#fdfaf0', SULPHUR = '#ffcf21', MATCH = '#d92b1e'
const GRASS = '#a9c971', GRASS_ALT = '#9fc067', WHEAT = '#dcc873', LEAF = '#2f6b3a', LEAF_LIGHT = '#4f9455', LEAF_DARK = '#1d4a2a', ROAD = '#d9bd8b', WATER = '#5aa9d6'

interface Soldier { x: number; y: number; seed: number }
interface Puff { x: number; y: number; vx: number; vy: number; born: number; life: number; r: number }
interface Ball { x: number; y: number; tx: number; ty: number; born: number; life: number }
interface Word { x: number; y: number; text: string; born: number; ink: string }
export interface Preview { places?: Place[]; foe?: number; charge?: boolean; from?: [number, number]; to?: [number, number]; box?: [number, number, number, number] }

/** Where man number `i` of `count` stands: along the front, and ahead. */
function slot(r: Regiment, i: number, count: number): [number, number] {
  if (r.kind === HORSE) {
    const files = Math.ceil(count / 2)
    return [(Math.floor(i / 2) - (files - 1) / 2) * 10, i % 2 ? -7 : 6]
  }
  if (r.kind === GUNS) {
    const guns = Math.ceil(count / 4), gun = Math.floor(i / 4), [a, b] = [[-10, -4], [10, -5], [-8, -13], [6, -14]][i % 4]!
    return [(gun - (guns - 1) / 2) * 28 + a!, b!]
  }
  if (r.shape === SQUARE) {
    const half = size(r)[0] / 2 - 3, t = i / count * 4, along = (t % 1) * 2 - 1
    return ([[along, 1], [1, -along], [-along, -1], [-1, along]][Math.floor(t)]!).map(v => v * half) as [number, number]
  }
  const files = r.shape === COLUMN ? 4 : Math.ceil(count / 3), rows = Math.ceil(count / files), rank = Math.floor(i / files)
  const inRank = Math.min(files, count - rank * files)
  return [(i % files - (inRank - 1) / 2) * 7.5, ((rows - 1) / 2 - rank) * (r.shape === COLUMN ? 7 : 6.5)]
}

export class WaterlooView {
  private readonly ctx: CanvasRenderingContext2D
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private readonly men: Soldier[][]
  private readonly fallen: { x: number; y: number; side: number; turn: number; horse: boolean }[] = []
  private readonly holes: [number, number][] = []
  private puffs: Puff[] = []
  private balls: Ball[] = []
  private words: Word[] = []
  private ground?: HTMLCanvasElement
  private drawn = ''
  private sprites = new Map<string, HTMLCanvasElement>()
  private spriteScale = 0
  private last = 0
  private ratio = 1
  private wide = 0
  private high = 0
  private fit = 1
  private tall = false
  zoom = 1
  private panX = 0
  private panY = 0

  constructor(private readonly canvas: HTMLCanvasElement, private readonly battle: WaterlooBattle, private readonly me: number, private readonly mine: number) {
    this.ctx = canvas.getContext('2d')!
    this.men = battle.regiments.map(r => Array.from({ length: Math.ceil(r.men) }, (_, i) => {
      const [x, y] = this.stand(r, i, Math.ceil(r.men), 0)
      return { x, y, seed: Math.random() }
    }))
  }

  // From the field to the screen and back. Your own army is always at the bottom, or on the left when the screen is upright.
  private spin(x: number, y: number): [number, number] {
    if (this.mine) [x, y] = [W - x, H - y]
    return this.tall ? [H - y, x] : [x, y]
  }
  private get scale() {
    return this.fit * this.zoom
  }
  private at(x: number, y: number): [number, number] {
    const [u, v] = this.spin(x, y)
    return [u * this.scale + this.panX, v * this.scale + this.panY]
  }
  /** From CSS pixels on the canvas to the field. */
  where(px: number, py: number): [number, number] {
    const u = (px * this.ratio - this.panX) / this.scale, v = (py * this.ratio - this.panY) / this.scale
    const [x, y] = this.tall ? [v, H - u] : [u, v]
    return this.mine ? [W - x, H - y] : [x, y]
  }
  private measure() {
    const { canvas } = this
    this.ratio = Math.min(2, devicePixelRatio)
    const wide = Math.round(canvas.clientWidth * this.ratio), high = Math.round(canvas.clientHeight * this.ratio)
    if (!wide || !high) return false
    if (canvas.width !== wide || canvas.height !== high) Object.assign(canvas, { width: wide, height: high })
    const tall = high > wide, [fw, fh] = tall ? [H, W] : [W, H]
    if (wide !== this.wide || high !== this.high) {
      Object.assign(this, { wide, high, tall, fit: Math.min(wide / fw, high / fh) })
      this.look(0, 0, 1)
    }
    return true
  }
  /** Zoom in or out around a point, and shift, in CSS pixels. */
  look(px: number, py: number, factor: number, dx = 0, dy = 0) {
    const zoom = Math.min(3, Math.max(1, this.zoom * factor)), change = zoom / this.zoom
    this.zoom = zoom
    const [fw, fh] = this.tall ? [H, W] : [W, H]
    const hold = (pan: number, p: number, d: number, room: number, field: number) => {
      const next = p * this.ratio - (p * this.ratio - pan) * change + d * this.ratio, spare = room - field * this.scale
      return spare > 0 ? spare / 2 : Math.min(0, Math.max(spare, next))
    }
    this.panX = hold(this.panX, px, dx, this.wide, fw)
    this.panY = hold(this.panY, py, dy, this.high, fh)
  }

  /** The regiment under a finger or the mouse. */
  pick(px: number, py: number, side: number, owner = -1, reach = 30): Regiment | undefined {
    const [x, y] = this.where(px, py), near = reach * this.ratio / this.scale
    let best: Regiment | undefined, least = near
    for (const r of this.battle.regiments) {
      if (r.gone || r.routing || r.side !== side || (owner >= 0 && r.owner !== owner)) continue
      const [front, depth] = size(r), dx = x - r.x, dy = y - r.y
      const a = Math.max(0, Math.abs(dy * r.fx - dx * r.fy) - front / 2), b = Math.max(0, Math.abs(dx * r.fx + dy * r.fy) - depth / 2)
      const far = Math.hypot(a, b) + Math.hypot(dx, dy) * 0.05
      if (far < least) [best, least] = [r, far]
    }
    return best
  }
  inBox([ax, ay, bx, by]: [number, number, number, number], owner: number) {
    const [x1, y1] = this.where(ax, ay), [x2, y2] = this.where(bx, by)
    return this.battle.regiments.filter(r => !r.gone && !r.routing && r.owner === owner
      && r.x > Math.min(x1, x2) - 14 && r.x < Math.max(x1, x2) + 14 && r.y > Math.min(y1, y2) - 14 && r.y < Math.max(y1, y2) + 14).map(r => r.id)
  }

  private stand(r: Regiment, i: number, count: number, now: number): [number, number] {
    let [a, b] = slot(r, i, count)
    if (r.routing) {
      a = a * 1.3 + Math.sin(i * 7.3) * 14
      b = b * 2 + Math.cos(i * 4.1) * 18
    } else if (r.melee && r.kind !== GUNS) b += 5 + Math.sin(now / 90 + i * 2.1) * 4
    return [r.x - r.fy * a + r.fx * b, r.y + r.fx * a + r.fy * b]
  }

  /** What just happened, as smoke, holes and words. */
  tell(item: News, now: number) {
    const r = this.battle.regiments[item.id]!
    const say = (text: string, ink: string) => this.words.push({ x: r.x, y: r.y, text, born: now, ink })
    if (item.type === 'volley') {
      const foe = this.battle.regiments[item.at]!, guns = r.kind === GUNS, crew = this.men[r.id]!
      const count = guns ? Math.ceil(r.men / 4) : Math.min(14, Math.ceil(r.men / 2.4))
      for (let i = 0; i < count; i++) {
        const [a] = guns ? [(i - (count - 1) / 2) * 28] : [0], from = guns ? { x: r.x - r.fy * a, y: r.y + r.fx * a } : crew[Math.floor(Math.random() * crew.length)]
        if (!from) continue
        const ahead = guns ? 20 : 12, slow = 0.5 + Math.random()
        if (!this.calm || i % 3 === 0) {
          for (let k = 0; k < (guns ? 3 : 1); k++) {
            this.puffs.push({ x: from.x + r.fx * (ahead + k * 7), y: from.y + r.fy * (ahead + k * 7), vx: r.fx * 9 * slow + 5, vy: r.fy * 9 * slow - 3, born: now + Math.random() * (guns ? 40 : 160), life: 1700 + Math.random() * 1400, r: guns ? 10 - k * 1.5 : 6 })
          }
        }
        if (guns) {
          const tx = foe.x + (Math.random() - 0.5) * 60, ty = foe.y + (Math.random() - 0.5) * 40
          this.balls.push({ x: from.x + r.fx * 18, y: from.y + r.fy * 18, tx, ty, born: now, life: Math.hypot(tx - r.x, ty - r.y) * 1.6 })
        }
      }
    } else if (item.type === 'broke') say(r.owner === this.me ? 'They run!' : 'Broken', r.side === this.mine ? '#ff8a7d' : PAPER)
    else if (item.type === 'rallied' && r.side === this.mine) say('Rallied', SULPHUR)
    else if (item.type === 'square' && r.owner === this.me) say('Form square', PAPER)
  }

  draw(now: number, chosen: number[], preview: Preview) {
    if (!this.measure()) return
    const { ctx, battle, scale } = this, dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#93b45e'
    ctx.fillRect(0, 0, this.wide, this.high)
    this.muster(dt, now)
    const ground = this.paint(), [fw, fh] = this.tall ? [H, W] : [W, H]
    ctx.drawImage(ground, this.panX, this.panY, fw * scale, fh * scale)

    for (const r of battle.regiments) if (r.owner === this.me && !r.gone && !r.routing && chosen.includes(r.id)) this.plan(r)
    if (preview.places) for (const place of preview.places) this.ghost(battle.regiments[place.id]!, place, SULPHUR)
    if (preview.from && preview.to) this.arrow(preview.from, preview.to, preview.foe === undefined ? INK : MATCH, 4)
    if (preview.foe !== undefined) this.ring(battle.regiments[preview.foe]!, MATCH)
    for (const id of chosen) if (!battle.regiments[id]!.gone) this.ring(battle.regiments[id]!, SULPHUR)

    this.troops(now)
    this.smoke(now)
    for (const r of battle.regiments) if (!r.gone) this.badge(r, chosen.includes(r.id), now)
    this.speak(now)
    if (preview.box) {
      const [ax, ay, bx, by] = preview.box.map(v => v * this.ratio) as [number, number, number, number]
      ctx.strokeStyle = PAPER
      ctx.fillStyle = '#fdfaf022'
      ctx.lineWidth = 2 * this.ratio
      ctx.fillRect(ax, ay, bx - ax, by - ay)
      ctx.strokeRect(ax, ay, bx - ax, by - ay)
    }
  }

  /** Every man walks to his own place in the ranks. */
  private muster(dt: number, now: number) {
    for (const r of this.battle.regiments) {
      const crew = this.men[r.id]!, count = r.gone ? 0 : Math.ceil(r.men)
      while (crew.length > count) {
        const [lost] = crew.splice(Math.floor(Math.random() * crew.length), 1)
        // Those who ran off the field are not dead.
        if (lost && (!r.gone || r.men < 1.5)) this.drop(lost, r)
      }
      const most = (r.kind === HORSE ? 170 : 75) * dt, ease = 1 - Math.exp(-dt * 7)
      crew.forEach((man, i) => {
        const [x, y] = this.stand(r, i, count, now), dx = (x - man.x) * ease, dy = (y - man.y) * ease, far = Math.hypot(dx, dy)
        const share = far > most ? most / far : 1
        man.x += dx * share
        man.y += dy * share
      })
    }
  }
  private drop({ x, y }: Soldier, r: Regiment) {
    const body = { x, y, side: r.side, turn: Math.random() * 6.3, horse: r.kind === HORSE }
    this.fallen.push(body)
    if (this.ground) this.lay(this.ground.getContext('2d')!, body)
  }

  /** The field itself, painted once, with the fallen on top. */
  private paint() {
    const step = this.zoom > 1.3 ? 2 : 1, k = this.fit * step, key = [k, this.tall].join()
    if (this.ground && this.drawn === key) return this.ground
    this.drawn = key
    const ground = this.ground = document.createElement('canvas'), ctx = ground.getContext('2d')!, [fw, fh] = this.tall ? [H, W] : [W, H]
    ground.width = Math.round(fw * k)
    ground.height = Math.round(fh * k)
    // Everything below is drawn in field units.
    const m = this.mine ? -1 : 1, ox = this.mine ? W : 0, oy = this.mine ? H : 0
    if (this.tall) ctx.setTransform(0, m * k, -m * k, 0, (H - oy) * k, ox * k)
    else ctx.setTransform(m * k, 0, 0, m * k, ox * k, oy * k)
    this.scenery(ctx, this.battle.field)
    for (const [x, y] of this.holes) this.hole(ctx, x, y)
    for (const body of this.fallen) this.lay(ctx, body)
    return ground
  }

  private scenery(ctx: CanvasRenderingContext2D, { hills = [], woods = [], farms = [], bridges }: Field) {
    let s = 7
    const random = () => {
      s = (s + 0x6D2B79F5) | 0
      let t = Math.imul(s ^ (s >>> 15), 1 | s)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const blob = (x: number, y: number, rx: number, ry: number, ink: string) => {
      ctx.fillStyle = ink
      ctx.beginPath()
      ctx.ellipse(x, y, rx, ry, 0, 0, 7)
      ctx.fill()
    }
    ctx.fillStyle = GRASS
    ctx.fillRect(0, 0, W, H)
    for (let i = 0; i < 9; i++) {
      const x = random() * W, y = random() * H, w = 110 + random() * 150, h = 60 + random() * 70
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate((random() - 0.5) * 0.7)
      ctx.fillStyle = i % 3 ? GRASS_ALT : WHEAT
      ctx.fillRect(-w / 2, -h / 2, w, h)
      ctx.strokeStyle = i % 3 ? '#8fb158' : '#c9b45c'
      ctx.lineWidth = 2
      for (let r = -h / 2 + 9; r < h / 2; r += 11) {
        ctx.beginPath()
        ctx.moveTo(-w / 2 + 6, r)
        ctx.lineTo(w / 2 - 6, r)
        ctx.stroke()
      }
      ctx.restore()
    }
    // The road to Brussels.
    const road = (width: number, ink: string) => {
      ctx.strokeStyle = ink
      ctx.lineWidth = width
      for (const x of bridges ?? [600]) {
        ctx.beginPath()
        ctx.moveTo(x - 60, -10)
        ctx.bezierCurveTo(x + 50, 200, x, 330, x, 400)
        ctx.bezierCurveTo(x, 470, x - 50, 600, x + 60, 810)
        ctx.stroke()
      }
    }
    road(20, '#c4a673')
    road(15, ROAD)
    for (const [x, y, rx, ry] of hills) {
      // Hachures, like on an old map: they run downhill.
      blob(x, y, rx, ry, '#c3d889')
      blob(x, y - ry * 0.06, rx * 0.72, ry * 0.68, '#d3e49e')
      ctx.strokeStyle = '#7f9c4e'
      ctx.lineWidth = 2
      ctx.lineCap = 'round'
      const count = Math.round((rx + ry) / 6)
      for (let i = 0; i < count; i++) {
        const a = i / count * Math.PI * 2, long = 0.8 + random() * 0.06
        ctx.beginPath()
        ctx.moveTo(x + Math.cos(a) * rx * long, y + Math.sin(a) * ry * long)
        ctx.lineTo(x + Math.cos(a) * rx * 0.97, y + Math.sin(a) * ry * 0.97)
        ctx.stroke()
      }
    }
    if (bridges) {
      const wave = (width: number, ink: string) => {
        ctx.strokeStyle = ink
        ctx.lineWidth = width
        ctx.beginPath()
        for (let x = -10; x <= W + 10; x += 10) ctx.lineTo(x, H / 2 + Math.sin(x / 46) * 4)
        ctx.stroke()
      }
      wave(34, '#3f87b3')
      wave(26, WATER)
      for (const x of bridges) {
        ctx.fillStyle = INK
        ctx.fillRect(x - 32, H / 2 - 25, 64, 50)
        ctx.fillStyle = '#c99a5b'
        ctx.fillRect(x - 28, H / 2 - 25, 56, 50)
        ctx.strokeStyle = '#8c6433'
        ctx.lineWidth = 2
        for (let y = -20; y < 25; y += 8) {
          ctx.beginPath()
          ctx.moveTo(x - 28, H / 2 + y)
          ctx.lineTo(x + 28, H / 2 + y)
          ctx.stroke()
        }
      }
    }
    for (const [x, y, rx, ry] of woods) {
      blob(x, y, rx, ry, '#7fa352')
      const trees = Array.from({ length: Math.round(rx * ry / 190) }, () => {
        const a = random() * 6.28, far = Math.sqrt(random()) * 0.93
        return [x + Math.cos(a) * rx * far, y + Math.sin(a) * ry * far, 9 + random() * 6] as const
      }).sort((a, b) => a[1] - b[1])
      for (const [tx, ty, r] of trees) {
        blob(tx + 2, ty + 3, r, r, LEAF_DARK)
        blob(tx, ty, r, r, LEAF)
        blob(tx - r * 0.25, ty - r * 0.3, r * 0.45, r * 0.4, LEAF_LIGHT)
      }
    }
    for (const [x, y] of farms) {
      ctx.strokeStyle = INK
      ctx.lineWidth = 9
      ctx.strokeRect(x - 33, y - 29, 66, 58)
      ctx.strokeStyle = PAPER
      ctx.lineWidth = 5
      ctx.strokeRect(x - 33, y - 29, 66, 58)
      ctx.fillStyle = ROAD
      ctx.fillRect(x - 30, y - 26, 60, 52)
      for (const [hx, hy, w, h] of [[-30, -26, 40, 17], [14, -10, 17, 34], [-30, 9, 26, 16]] as const) {
        ctx.fillStyle = INK
        ctx.fillRect(x + hx - 2, y + hy - 2, w + 4, h + 6)
        ctx.fillStyle = '#e4573d'
        ctx.fillRect(x + hx, y + hy, w, h)
        ctx.fillStyle = '#b83a24'
        if (w > h) ctx.fillRect(x + hx, y + hy + h / 2, w, h / 2)
        else ctx.fillRect(x + hx + w / 2, y + hy, w / 2, h)
      }
    }
  }
  private lay(ctx: CanvasRenderingContext2D, { x, y, side, turn, horse }: { x: number; y: number; side: number; turn: number; horse: boolean }) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(turn)
    ctx.globalAlpha = 0.8
    ctx.fillStyle = horse ? '#6d4426' : COATS[side]!
    ctx.fillRect(-4, -1.8, horse ? 11 : 6, horse ? 5 : 3.4)
    ctx.fillStyle = side ? '#8b8fa0' : PAPER
    ctx.fillRect(2, -1.4, 4, 2.6)
    ctx.fillStyle = INK
    ctx.fillRect(-6.5, -1.4, 2.8, 2.8)
    ctx.restore()
  }
  private hole(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.fillStyle = '#7d6a3f'
    ctx.beginPath()
    ctx.ellipse(x, y, 5, 3.4, 0, 0, 7)
    ctx.fill()
    ctx.fillStyle = '#54492d'
    ctx.beginPath()
    ctx.ellipse(x, y + 0.6, 3.2, 2, 0, 0, 7)
    ctx.fill()
  }

  /** One tin soldier, painted once for each size. */
  private sprite(kind: number, side: number, flip: boolean, frame: number) {
    const k = this.scale * 1.08
    if (this.spriteScale !== k) {
      this.sprites.clear()
      this.spriteScale = k
    }
    const key = [kind, side, flip, frame].join()
    const made = this.sprites.get(key)
    if (made) return made
    const horse = kind === HORSE, w = horse ? 24 : 13, h = horse ? 25 : 21
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!
    canvas.width = Math.ceil(w * k)
    canvas.height = Math.ceil(h * k)
    ctx.scale(flip ? -k : k, k)
    if (flip) ctx.translate(-w, 0)
    const coat = COATS[side]!, box = (x: number, y: number, bw: number, bh: number, ink: string) => {
      ctx.fillStyle = ink
      ctx.fillRect(x, y, bw, bh)
    }
    ctx.fillStyle = '#151a2e33'
    ctx.beginPath()
    ctx.ellipse(w / 2, h - 2, horse ? 9 : 4.4, 1.8, 0, 0, 7)
    ctx.fill()
    if (horse) {
      const hide = side ? '#5c5f6b' : '#7d4a25', leg = frame ? 2 : 0
      box(5 - leg, 16, 2.4, 7, INK)
      box(9 + leg, 16, 2.4, 7, INK)
      box(14 - leg, 16, 2.4, 7, INK)
      box(17 + leg, 16, 2.4, 7, INK)
      box(3, 10.4, 16.5, 7.6, INK)
      box(16, 5, 6.4, 8, INK)
      box(4, 11.4, 14.6, 5.4, hide)
      box(17, 6, 4.4, 6, hide)
      box(1.6, 11, 2.4, 6, INK)
      // The rider
      box(8, 3.4, 6.4, 9.4, INK)
      box(9, 6.6, 4.4, 5.4, coat)
      box(9, 4.2, 4.4, 2.6, '#f0b98c')
      box(8, 1, 6.4, 3.4, INK)
      box(9, 1.6, 4.4, 1, side ? SULPHUR : MATCH)
      box(9.4, 11, 3.4, 3.4, PAPER)
    } else {
      const guard = kind === GUARD, step = frame ? 1 : 0
      box(3, 7, 7, 9, INK)
      box(3.6, 15 - step, 2.7, 4.4, INK)
      box(6.8, 14 + step, 2.7, 4.4, INK)
      box(4.2, 14.6 - step, 1.6, 3, side ? '#8b8fa0' : PAPER)
      box(7.3, 13.6 + step, 1.6, 3, side ? '#8b8fa0' : PAPER)
      box(4, 8, 5, 6.6, kind === GUNS ? (side ? '#33406e' : '#1c2c66') : coat)
      ctx.strokeStyle = PAPER
      ctx.lineWidth = 1.1
      ctx.beginPath()
      ctx.moveTo(4.2, 8.2)
      ctx.lineTo(8.8, 13)
      ctx.moveTo(8.8, 8.2)
      ctx.lineTo(4.2, 13)
      ctx.stroke()
      box(4, 5, 5, 3, '#f0b98c')
      box(guard ? 3 : 3.6, guard ? 0 : 1.6, guard ? 7 : 5.8, guard ? 5.6 : 3.8, INK)
      if (!guard) box(3.6, 4, 5.8, 0.9, side ? PAPER : MATCH)
      else box(8.4, 0.6, 1.6, 2.6, side ? PAPER : MATCH)
    }
    this.sprites.set(key, canvas)
    return canvas
  }

  private troops(now: number) {
    const { ctx, battle, scale } = this
    const list: { x: number; y: number; img: HTMLCanvasElement }[] = []
    const barrels: { x: number; y: number; r: Regiment }[] = []
    for (const r of battle.regiments) {
      if (r.gone) continue
      const moving = r.speed > 2 || r.routing || r.melee > 0
      const [ux] = this.spin(r.fx, r.fy), [zx] = this.spin(0, 0), flip = (ux - zx) < -0.05
      // Muskets and sabres point the way the regiment looks: one path for all of them.
      if (r.kind !== GUNS && !r.routing) {
        const reach = r.kind === HORSE ? 11 : r.shape === SQUARE || r.charge || r.still > 12 ? 9.5 : 0
        if (reach) {
          ctx.beginPath()
          this.men[r.id]!.forEach((man) => {
            let { fx, fy } = r
            if (r.shape === SQUARE) {
              const far = Math.hypot(man.x - r.x, man.y - r.y) || 1
              fx = (man.x - r.x) / far
              fy = (man.y - r.y) / far
            }
            const [x, y] = this.at(man.x, man.y), [tx, ty] = this.at(man.x + fx * reach, man.y + fy * reach)
            ctx.moveTo(x, y - 7 * scale)
            ctx.lineTo(tx, ty - 7 * scale)
          })
          ctx.strokeStyle = r.kind === HORSE ? '#dfe6ee' : '#3a3f55'
          ctx.lineWidth = 1.3 * scale
          ctx.stroke()
        }
      }
      for (const man of this.men[r.id]!) {
        const [x, y] = this.at(man.x, man.y)
        const frame = moving ? Math.floor(now / (r.speed > 60 ? 90 : 170) + man.seed * 2) % 2 : 0
        list.push({ x, y, img: this.sprite(r.kind, r.side, flip, frame) })
      }
      if (r.kind === GUNS && !r.routing) {
        const guns = Math.ceil(r.men / 4)
        for (let g = 0; g < guns; g++) {
          const a = (g - (guns - 1) / 2) * 28
          barrels.push({ x: r.x - r.fy * a, y: r.y + r.fx * a, r })
        }
      }
    }
    for (const { x, y, r } of barrels) this.gun(x, y, r)
    list.sort((a, b) => a.y - b.y)
    for (const { x, y, img } of list) ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height + 3 * scale))
  }
  private gun(x: number, y: number, r: Regiment) {
    const { ctx, scale } = this, back = r.shot < 6 ? 5 - r.shot * 0.8 : 0
    const [ax, ay] = this.at(x - r.fx * (6 + back), y - r.fy * (6 + back)), [bx, by] = this.at(x + r.fx * (14 - back), y + r.fy * (14 - back))
    const [lx, ly] = this.at(x - r.fy * 6 - r.fx * back, y + r.fx * 6 - r.fy * back), [rx, ry] = this.at(x + r.fy * 6 - r.fx * back, y - r.fx * 6 - r.fy * back)
    ctx.lineCap = 'round'
    const line = (width: number, ink: string, ...p: number[]) => {
      ctx.strokeStyle = ink
      ctx.lineWidth = width * scale
      ctx.beginPath()
      ctx.moveTo(p[0]!, p[1]!)
      ctx.lineTo(p[2]!, p[3]!)
      ctx.stroke()
    }
    line(2.4, '#6b4a2b', lx, ly, rx, ry)
    line(6.4, INK, ax, ay, bx, by)
    line(4, r.side ? '#59606f' : '#c08f3a', ax, ay, bx, by)
    for (const [wx, wy] of [[lx, ly], [rx, ry]]) {
      ctx.fillStyle = INK
      ctx.beginPath()
      ctx.arc(wx!, wy!, 4.6 * scale, 0, 7)
      ctx.fill()
      ctx.fillStyle = '#a5763f'
      ctx.beginPath()
      ctx.arc(wx!, wy!, 2.8 * scale, 0, 7)
      ctx.fill()
    }
  }

  private smoke(now: number) {
    const { ctx, scale } = this
    this.balls = this.balls.filter((ball) => {
      const t = (now - ball.born) / ball.life
      if (t >= 1) {
        this.holes.push([ball.tx, ball.ty])
        if (this.ground) this.hole(this.ground.getContext('2d')!, ball.tx, ball.ty)
        for (let i = 0; i < (this.calm ? 0 : 3); i++) this.puffs.push({ x: ball.tx, y: ball.ty, vx: (i - 1) * 16, vy: -14, born: now, life: 500, r: 4 })
        return false
      }
      const [x, y] = this.at(ball.x + (ball.tx - ball.x) * t, ball.y + (ball.ty - ball.y) * t)
      ctx.fillStyle = INK
      ctx.beginPath()
      ctx.arc(x, y - Math.sin(t * Math.PI) * 26 * scale, 2.6 * scale, 0, 7)
      ctx.fill()
      return true
    })
    this.puffs = this.puffs.filter(puff => now < puff.born + puff.life)
    for (const puff of this.puffs) {
      if (now < puff.born) continue
      const age = (now - puff.born) / 1000, t = (now - puff.born) / puff.life, [x, y] = this.at(puff.x + puff.vx * age, puff.y + puff.vy * age)
      const flash = age < 0.09 && puff.r >= 5
      ctx.fillStyle = flash ? SULPHUR : PAPER
      ctx.globalAlpha = 0.95 * (1 - t * t)
      ctx.beginPath()
      ctx.arc(x, y - 7 * scale, puff.r * (0.7 + t * 1.3) * scale, 0, 7)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  private corners(r: Pick<Regiment, 'x' | 'y' | 'fx' | 'fy'>, front: number, depth: number) {
    const a = front / 2, b = depth / 2
    return [[-a, b], [a, b], [a, -b], [-a, -b]].map(([p, q]) => this.at(r.x - r.fy * p! + r.fx * q!, r.y + r.fx * p! + r.fy * q!))
  }
  private outline(points: [number, number][], ink: string, width: number) {
    const { ctx } = this
    ctx.beginPath()
    for (const [x, y] of points) ctx.lineTo(x, y)
    ctx.closePath()
    ctx.lineJoin = 'round'
    ctx.strokeStyle = ink
    ctx.lineWidth = width * this.ratio
    ctx.stroke()
  }
  private ring(r: Regiment, ink: string) {
    const [front, depth] = size(r), points = this.corners(r, front + 14, depth + 14)
    this.outline(points, INK, 5)
    this.outline(points, ink, 2.5)
  }
  private ghost(r: Regiment, place: Place, ink: string) {
    const [front, depth] = size({ ...r, shape: LINE }), points = this.corners(place, front, depth)
    this.ctx.fillStyle = '#151a2e55'
    this.ctx.beginPath()
    for (const [x, y] of points) this.ctx.lineTo(x, y)
    this.ctx.fill()
    this.outline(points, ink, 2)
    this.arrow([place.x, place.y], [place.x + place.fx * 26, place.y + place.fy * 26], ink, 2)
  }
  private plan(r: Regiment) {
    if (r.goal) {
      if (Math.hypot(r.goal.x - r.x, r.goal.y - r.y) > 20) this.arrow([r.x, r.y], [r.goal.x, r.goal.y], '#151a2ecc', 2.5)
      this.outline(this.corners(r.goal, ...size({ ...r, shape: LINE })), '#151a2e99', 1.5)
    } else if (r.foe >= 0) {
      const foe = this.battle.regiments[r.foe]!
      this.arrow([r.x, r.y], [foe.x, foe.y], '#d92b1ecc', r.charge ? 5 : 2.5)
    }
  }
  private arrow(from: [number, number], to: [number, number], ink: string, width: number) {
    const { ctx, ratio } = this, [ax, ay] = this.at(...from), [bx, by] = this.at(...to), far = Math.hypot(bx - ax, by - ay) || 1
    const ux = (bx - ax) / far, uy = (by - ay) / far, head = Math.min(far, (6 + width * 2) * ratio)
    ctx.strokeStyle = ctx.fillStyle = ink
    ctx.lineWidth = width * ratio
    ctx.lineCap = 'butt'
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.lineTo(bx - ux * head, by - uy * head)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(bx, by)
    ctx.lineTo(bx - ux * head - uy * head * 0.6, by - uy * head + ux * head * 0.6)
    ctx.lineTo(bx - ux * head + uy * head * 0.6, by - uy * head - ux * head * 0.6)
    ctx.fill()
  }

  /** Map signs from the days of Napoleon: a cross for foot, a stroke for horse and a ball for cannon. */
  private badge(r: Regiment, chosen: boolean, now: number) {
    const { ctx, ratio } = this, own = r.owner === this.me, k = ratio * (own ? 1 : 0.86) * Math.min(1.25, Math.max(0.82, this.scale / ratio))
    const [cx, cy] = this.at(r.x, r.y), top = Math.min(...this.corners(r, ...size(r)).map(([, y]) => y))
    const w = 25 * k, h = 16 * k, x = Math.round(cx - w / 2), y = Math.round(Math.max(2 * ratio, Math.min(top, cy) - 20 * this.scale - h - 5 * k))
    const danger = own && r.kind <= GUARD && r.shape !== SQUARE && !r.routing && this.battle.regiments.some(foe => foe.kind === HORSE && !foe.gone && !foe.routing && foe.side !== r.side && foe.foe === r.id && Math.hypot(foe.x - r.x, foe.y - r.y) < 260)
    ctx.fillStyle = danger && Math.floor(now / 200) % 2 ? SULPHUR : chosen ? SULPHUR : own ? PAPER : INK
    ctx.fillRect(x - 2 * k, y - 2 * k, w + 4 * k, h + 8 * k)
    ctx.fillStyle = r.routing ? PAPER : COATS[r.side]!
    ctx.fillRect(x, y, w, h)
    ctx.strokeStyle = ctx.fillStyle = r.routing ? INK : PAPER
    ctx.lineWidth = 2 * k
    ctx.lineCap = 'butt'
    ctx.beginPath()
    if (r.routing) {
      ctx.moveTo(x + w * 0.25, y + h / 2)
      ctx.lineTo(x + w * 0.75, y + h / 2)
    } else if (r.kind === GUNS) ctx.arc(x + w / 2, y + h / 2, 3.6 * k, 0, 7)
    else {
      ctx.moveTo(x, y + h)
      ctx.lineTo(x + w, y)
      if (r.kind <= GUARD) {
        ctx.moveTo(x, y)
        ctx.lineTo(x + w, y + h)
      }
    }
    if (r.kind === GUNS && !r.routing) ctx.fill()
    else ctx.stroke()
    if (r.kind === GUARD && !r.routing) {
      ctx.fillStyle = SULPHUR
      ctx.beginPath()
      ctx.arc(x + w / 2, y + h / 2, 3.4 * k, 0, 7)
      ctx.fill()
    }
    // Length is men, colour is nerve.
    const kind = KINDS[r.kind]!, nerve = r.nerve / kind.nerve
    ctx.fillStyle = INK
    ctx.fillRect(x, y + h + 1.5 * k, w, 4 * k)
    ctx.fillStyle = nerve > 0.6 ? '#8ed04b' : nerve > 0.3 ? SULPHUR : '#ff6b5e'
    ctx.fillRect(x, y + h + 1.5 * k, w * r.men / kind.men, 4 * k)
  }

  private speak(now: number) {
    const { ctx, ratio } = this
    this.words = this.words.filter(word => now - word.born < 1600)
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    ctx.font = `700 ${17 * ratio}px "Sofia Sans Condensed", sans-serif`
    for (const { x, y, text, born, ink } of this.words) {
      const [px, py] = this.at(x, y), up = this.calm ? 0 : (now - born) / 60 * ratio
      ctx.lineWidth = 4 * ratio
      ctx.strokeStyle = INK
      ctx.fillStyle = ink
      ctx.strokeText(text, px, py + 14 * ratio - up)
      ctx.fillText(text, px, py + 14 * ratio - up)
    }
  }
}

/** How close an army is to giving up: 1 is fresh, 0 is beaten. */
export const heart = (strength: number) => Math.max(0, (strength - BREAKING) / (1 - BREAKING))
