import { cannon, COATS, disc, gun, horse, house, INK, MATCH, PAPER, plane, shape, soldier, stroke, SULPHUR, tank, whippet, type Look, type Pose } from './art'
import { CHARGING, HOLDING, type News, type Squad, type War } from './engine'
import { FIELDGUN, GAP, GUNNERS, HELMETS, HORSE, KINDS, LONG, MASKS, MINE_TIME, MONTH, MUD, RATE, SLOTS, spot, TANK, TRUCE, VILLAGE, WATER, WOOD } from './rules'

const SOIL = '#6b4a31', SOIL_DARK = '#4a3222', SOIL_DEEP = '#33231b', CHURNED = '#8a6443', PLANK = '#9c7145', PLANK_DARK = '#70502f', BAG = '#cdb484', BAG_DARK = '#a38a5c', LEAF = '#4f7a38', BARK = '#4a3a30'
/** Sky, far hills and grass in winter, spring, summer and autumn */
const SEASONS = [['#cfdbe3', '#a9b9c4', '#dfe6ea'], ['#dcebd2', '#a5bd94', '#7fa04a'], ['#f4e3b2', '#c9b87c', '#93a04b'], ['#ecd3a4', '#c29f6d', '#a08a45']] as const
/** The strip at the bottom with the whole front on it */
export const STRIP = 34

interface Bit { x: number; y: number; vx: number; vy: number; r: number; born: number; life: number; ink: string; fall: number }
interface Word { x: number; text: string; born: number; ink: string }
interface Body { x: number; y: number; side: number; kind: number; born: number; way: number }

/** The same small number for the same place, every time. */
const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return v - Math.floor(v)
}

/** The picture of the war. Whoever plays is always on the left. */
export class TrenchView {
  /** The middle of the picture, in paces, and pixels for every pace */
  x: number
  zoom = 1
  private readonly ctx: CanvasRenderingContext2D
  private wide = 0
  private high = 0
  private ratio = 1
  private readonly flip: boolean
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private bits: Bit[] = []
  private words: Word[] = []
  private bodies: Body[] = []
  private shake = 0
  private to?: number
  /** When somebody last moved the picture by hand. */
  private held = -Infinity
  private readonly ground: number[] = []
  private readonly rows = new Map<number, number>()
  /** Between the lines the ground gets worse every month, only to look at: the rules count shells. */
  private readonly worn = new Array<number>(SLOTS).fill(0)
  private seen = 0

  constructor(private readonly canvas: HTMLCanvasElement, private readonly war: War, private readonly me: number, side: number) {
    this.ctx = canvas.getContext('2d')!
    this.flip = me >= 0 && side === 1
    for (let x = 0; x <= LONG; x += 10) this.ground.push(this.land(x))
    this.measure()
    this.x = me < 0 ? LONG / 2 : 420
    this.zoom = me < 0 ? this.wide / LONG : Math.min(1.7, Math.max(0.78, Math.min(Math.max(this.wide / 950, Math.min(1.08, this.wide / 360)), (this.high - STRIP) / 300)))
    this.keep()
  }

  /** On a TV nobody steers, so the picture keeps both front trenches in it, as close as it can. */
  private follow() {
    const a = spot(this.war.front(0)), b = spot(this.war.front(1)), near = Math.min(2.2, this.wide / (Math.abs(b - a) + 3.4 * GAP)), step = this.calm ? 1 : 0.02
    this.zoom += (near - this.zoom) * step
    this.x += ((a + b) / 2 - this.x) * step
    this.keep()
  }

  private measure() {
    const { canvas } = this
    this.ratio = Math.min(2, devicePixelRatio)
    this.wide = canvas.clientWidth
    this.high = canvas.clientHeight
    const w = Math.round(this.wide * this.ratio), h = Math.round(this.high * this.ratio)
    if (!w || !h) return false
    if (canvas.width !== w || canvas.height !== h) {
      Object.assign(canvas, { width: w, height: h })
      this.keep()
    }
    return true
  }
  /** Where something is in the picture of this player: mirrored for the army on the right. */
  private px = (x: number) => this.flip ? LONG - x : x
  private way = (side: number) => (side ? -1 : 1) * (this.flip ? -1 : 1)
  private base = () => (this.high - STRIP) * 0.68
  private keep() {
    const least = Math.max(0.35, this.wide / LONG), half = this.wide / 2
    this.zoom = Math.min(2.4, Math.max(least, this.zoom))
    this.x = Math.min(Math.max(half / this.zoom, LONG - half / this.zoom), Math.max(half / this.zoom, this.x))
  }
  look(dx: number, factor = 1, at = this.wide / 2) {
    this.to = undefined
    this.held = performance.now()
    const held = this.x + (at - this.wide / 2) / this.zoom
    this.zoom *= factor
    this.keep()
    this.x = held - (at - this.wide / 2) / this.zoom - dx / this.zoom
    this.keep()
  }
  /** Glide to a place. */
  go(slot: number) {
    this.to = this.px(spot(slot))
  }
  /** Is this spot on the strip at the bottom? */
  onStrip = (y: number) => y > this.high - STRIP
  strip(x: number) {
    this.to = undefined
    this.held = performance.now()
    this.x = x / this.wide * LONG
    this.keep()
  }
  slotAt(x: number) {
    const place = this.px(this.x + (x - this.wide / 2) / this.zoom)
    return Math.min(SLOTS - 1, Math.max(0, Math.floor(place / GAP)))
  }
  /** Where a place is, in CSS pixels from the left. */
  screen = (slot: number) => (this.px(spot(slot)) - this.x) * this.zoom + this.wide / 2

  private torn = (slot: number) => Math.max(this.war.churn[slot]!, this.worn[slot]!)
  private wear() {
    const { war, worn } = this, months = (war.tick - this.seen) / MONTH
    this.seen = war.tick
    for (let slot = war.front(0) + 1; slot < war.front(1); slot++) worn[slot] = Math.min(58, worn[slot]! + months * 2.2)
  }

  private land(x: number) {
    const at = Math.min(SLOTS - 1.001, Math.max(0, x / GAP - 0.5)), slot = Math.floor(at), part = at - slot, soft = part * part * (3 - 2 * part), { high, kind } = this.war
    const level = (i: number) => high[i]! * 15 - (kind[i] === WATER ? 13 : kind[i] === MUD ? 4 : 0)
    return level(slot) + (level(slot + 1) - level(slot)) * soft + Math.sin(x / 37) * 1.5 + Math.sin(x / 91) * 2
  }
  /** The height of the ground, with the holes the shells made. */
  private height(x: number) {
    const i = Math.min(this.ground.length - 1, Math.max(0, x / 10)), a = Math.floor(i), b = Math.min(this.ground.length - 1, a + 1)
    const level = this.ground[a]! + (this.ground[b]! - this.ground[a]!) * (i - a), slot = this.war.slotAt(x), churn = this.torn(slot)
    if (churn < 4) return level
    // Round craters, the same ones every time.
    const pit = Math.floor(x / 26), middle = pit * 26 + 13, d = Math.abs(x - middle) / 13
    return level - Math.min(1, churn / 60) * (hash(pit) * 8 * (1 - d * d)) + Math.min(1, churn / 60) * 1.5
  }

  tell(news: News, now: number) {
    const { war } = this, puff = (x: number, y: number, n: number, ink: string, power: number, life = 700) => {
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.7, v = power * (0.4 + Math.random())
        this.bits.push({ x: x + (Math.random() - 0.5) * 10, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.5 + Math.random() * 4, born: now, life: life * (0.6 + Math.random() * 0.8), ink, fall: 190 })
      }
    }
    if (this.bits.length > 900) this.bits.splice(0, 300)
    if (news.type === 'shell') {
      const x = this.px(news.x), y = -this.height(news.x), n = this.calm ? 3 : news.big ? 13 : 9
      puff(x, y, n, SOIL_DARK, news.big ? 120 : 95)
      puff(x, y, Math.ceil(n / 2), CHURNED, news.big ? 90 : 70)
      this.bits.push({ x, y: y - 6, vx: 0, vy: -16, r: news.big ? 19 : 14, born: now, life: 420, ink: PAPER, fall: 0 }, { x, y: y - 4, vx: 0, vy: 0, r: news.big ? 13 : 9, born: now, life: 130, ink: SULPHUR, fall: 0 })
      if (!this.calm) this.shake = Math.max(this.shake, news.big ? 3 : 1.6)
    } else if (news.type === 'mine') {
      const x = this.px(spot(news.slot)), y = -this.height(spot(news.slot))
      puff(x, y, this.calm ? 12 : 90, SOIL_DARK, 260, 1700)
      puff(x, y, this.calm ? 6 : 50, CHURNED, 200, 1500)
      for (let i = 0; i < 9; i++) this.bits.push({ x: x + (i - 4) * 11, y: y - 20 - hash(i) * 60, vx: (i - 4) * 5, vy: -28, r: 20 + hash(i + 3) * 20, born: now, life: 1500, ink: i % 2 ? PAPER : BAG, fall: 0 })
      if (!this.calm) this.shake = 12
      this.words.push({ x, text: 'BOOM', born: now, ink: MATCH })
    } else if (news.type === 'fell') {
      for (let i = 0; i < Math.min(6, news.men); i++) this.bodies.push({ x: this.px(news.x) + (Math.random() - 0.5) * 26, y: -this.height(news.x), side: news.side, kind: 0, born: now, way: Math.random() < 0.5 ? -1 : 1 })
      if (this.bodies.length > 160) this.bodies.splice(0, 60)
    } else if (news.type === 'took') this.words.push({ x: this.px(spot(news.slot)), text: 'Trench taken', born: now, ink: COATS[news.side]![0] })
    else if (news.type === 'whistle') this.words.push({ x: this.px(spot(war.front(news.side))), text: 'Over the top!', born: now, ink: COATS[news.side]![0] })
    else if (news.type === 'gaveup') this.words.push({ x: this.px(news.x), text: 'Don’t shoot!', born: now, ink: INK })
    else if (news.type === 'stuck') this.words.push({ x: this.px(news.x), text: 'Stuck', born: now, ink: INK })
    else if (news.type === 'found') this.words.push({ x: this.px(spot(news.slot)), text: 'Tunnel found', born: now, ink: COATS[news.side]![0] })
    else if (news.type === 'wreck') {
      const x = this.px(news.x), y = -this.height(news.x) - 14
      puff(x, y, this.calm ? 4 : 16, INK, 110, 900)
      this.bits.push({ x, y, vx: 0, vy: -20, r: 20, born: now, life: 700, ink: SULPHUR, fall: 0 }, { x, y: y - 10, vx: 4, vy: -26, r: 17, born: now, life: 1600, ink: STACK, fall: 0 })
    }
  }

  /** `part` is how far we are into the next tick. `chosen` is the place the player picked, `hint` where a spade would do good. */
  draw(now: number, part: number, chosen: number, hint: number, aim: number) {
    if (!this.measure()) return
    const { ctx: c, war, wide, high, ratio } = this
    if (this.to !== undefined) {
      this.x += (this.to - this.x) * 0.14
      if (Math.abs(this.to - this.x) < 1) this.to = undefined
      this.keep()
    }
    if (this.me < 0 && performance.now() - this.held > 10000) this.follow()
    this.shake *= 0.86
    this.wear()
    const year = war.tick / MONTH + 7, month = year % 12, season = Math.floor(((month + 1) % 12) / 3), [sky, far, grass] = SEASONS[season]!
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.lineCap = c.lineJoin = 'round'
    c.fillStyle = sky
    c.fillRect(0, 0, wide, high)
    this.distance(c, far, season)
    const jolt = this.shake > 0.4 ? Math.sin(now / 17) * this.shake : 0
    c.save()
    c.beginPath()
    c.rect(0, 0, wide, high - STRIP)
    c.clip()
    c.translate(wide / 2, this.base() + jolt)
    c.scale(this.zoom, this.zoom)
    c.translate(-this.x, 0)
    const half = wide / 2 / this.zoom, from = Math.max(0, this.x - half - 60), to = Math.min(LONG, this.x + half + 60)
    this.scenery(c, now, from, to, season)
    this.trenchBacks(c, from, to)
    this.armies(c, now, part, from, to, true)
    this.soil(c, from, to, grass, season)
    this.works(c, now, from, to, chosen, hint, aim)
    this.armies(c, now, part, from, to, false)
    this.truce(c, now)
    this.sky(c, now, part)
    c.restore()
    if (season === 0 && !this.calm) this.snow(c, now)
    this.wordsUp(c, now)
    this.bar(c)
  }

  private distance(c: CanvasRenderingContext2D, far: string, season: number) {
    const { wide } = this, base = this.base(), drift = this.x * this.zoom * 0.22
    c.fillStyle = far
    c.beginPath()
    c.moveTo(0, this.high)
    for (let x = 0; x <= wide + 20; x += 20) c.lineTo(x, base - 26 - 16 * Math.sin((x + drift) / 190) - 9 * Math.sin((x + drift) / 71))
    c.lineTo(wide + 20, this.high)
    c.fill()
    // Trees and a church on the horizon; the longer the war, the barer.
    const bare = season === 0 || this.war.tick > 20 * MONTH
    for (let i = Math.floor(drift / 54) - 1; i < (drift + wide) / 54 + 1; i++) {
      const x = i * 54 + hash(i) * 40 - drift, y = base - 28 - 16 * Math.sin((x + drift) / 190) - 9 * Math.sin((x + drift) / 71)
      if (i % 17 === 5) {
        shape(c, [x - 7, y + 12, x - 7, y - 24, x, y - 48, x + 7, y - 24, x + 7, y + 12], far)
        shape(c, [x + 7, y + 12, x + 7, y - 6, x + 32, y - 6, x + 32, y + 12], far)
      } else if (hash(i + 50) < 0.6) {
        stroke(c, [x, y + 8, x, y - 10], far, 3)
        if (bare) stroke(c, [x - 5, y - 13, x, y - 5, x + 6, y - 15], far, 2)
        else disc(c, x, y - 13, 8, 10, far)
      }
    }
  }

  /** Trees, houses and water, more and more broken. */
  private scenery(c: CanvasRenderingContext2D, now: number, from: number, to: number, season: number) {
    const { war } = this
    for (const side of [0, 1]) {
      const x = this.px(spot(war.home(side))), y = -this.height(spot(war.home(side)))
      if (x < from - 60 || x > to + 60) continue
      c.save()
      c.translate(x - this.way(side) * 6, y + 2)
      house(c, war.trenches[war.home(side)]!.side, this.calm ? 0 : Math.sin(now / 420) * 2)
      c.restore()
    }
    for (let slot = 1; slot < SLOTS - 1; slot++) {
      const middle = this.px(spot(slot))
      if (middle < from - 60 || middle > to + 60) continue
      const kind = war.kind[slot]!, churn = this.torn(slot)
      const put = (dx: number, draw: () => void) => {
        c.save()
        c.translate(middle + dx, -this.height(this.px(middle + dx)) + 2)
        draw()
        c.restore()
      }
      if (kind === VILLAGE) for (const i of [0, 1, 2]) put(-36 + i * 36, () => {
        const h = 24 + hash(slot * 9 + i) * 14, hurt = churn > 12 + i * 14
        shape(c, hurt ? [-14, 0, -14, -h, -6, -h * 0.7, 0, -h * 0.9, 5, -h * 0.35, 14, -h * 0.5, 14, 0] : [-14, 0, -14, -h, 14, -h, 14, 0], i % 2 ? '#e8d6b4' : '#d9bd94', 1.4)
        if (!hurt) shape(c, [-18, -h, 0, -h - 16, 18, -h], '#a4503a', 1.4)
        shape(c, [-8, -h * 0.55, -2, -h * 0.55, -2, -h * 0.25, -8, -h * 0.25], INK)
      })
      const trees = kind === WOOD ? 8 : hash(slot * 31) < 0.35 ? 1 : 0
      for (let i = 0; i < trees; i++) put(-44 + i * 12 + hash(slot * 7 + i) * 6, () => {
        const h = 34 + hash(slot * 5 + i) * 22, at = churn + hash(i + slot) * 20
        if (at > 62) shape(c, [-3, 0, -2, -9 - h * 0.12, 1, -6, 3, -12, 3.5, 0], BARK)
        else {
          stroke(c, [0, 0, 1, -h], BARK, 3.6)
          stroke(c, [1, -h * 0.6, 8, -h * 0.85], BARK, 2.4)
          stroke(c, [0, -h * 0.5, -7, -h * 0.72], BARK, 2.4)
          if (at < 26 && season) {
            disc(c, 1, -h - 2, 12, 13, season === 3 ? '#b9752e' : LEAF)
            disc(c, 7, -h * 0.8, 9, 8, season === 3 ? '#cf8f35' : '#65914a')
          }
        }
      })
    }
  }

  private trenchBacks(c: CanvasRenderingContext2D, from: number, to: number) {
    this.war.trenches.forEach((trench, slot) => {
      const x = this.px(spot(slot))
      if (!trench || x < from - 70 || x > to + 70) return
      const top = -this.height(spot(slot)), deep = this.depth(slot)
      if (deep < 2) return
      shape(c, [x - 48, top - 2, x + 48, top - 2, x + 46, top + deep, x - 46, top + deep], trench.level > 1 ? PLANK_DARK : SOIL_DEEP)
      if (trench.level > 1) for (let i = -3; i <= 3; i++) stroke(c, [x + i * 13, top, x + i * 13, top + deep], PLANK, 2)
    })
  }
  private depth(slot: number) {
    const trench = this.war.trenches[slot]
    if (!trench) return 0
    const done = [0, 11, 17, 20][trench.level]!, next = [11, 17, 20][trench.level] ?? done, time = [70, 90, 130][trench.level] ?? 1
    return trench.work ? done + (next - done) * (1 - Math.min(1, trench.work / time)) : done
  }

  /** The ground itself, cut open at the front so you can see into the trenches. */
  private soil(c: CanvasRenderingContext2D, from: number, to: number, grass: string, season: number) {
    const { war } = this, edge: [number, number][] = [], low = (this.high - this.base()) / this.zoom + 20
    const cuts = war.trenches.flatMap((t, slot) => t && this.depth(slot) >= 2 ? [[this.px(spot(slot)), -this.height(spot(slot)), this.depth(slot)] as const] : [])
    for (let x = from; x <= to; x += 4) {
      const cut = cuts.find(([at]) => Math.abs(x - at) < 47)
      edge.push([x, cut ? cut[1] + cut[2] : -this.height(this.px(x))])
    }
    const fill = (down: number, ink: string) => {
      c.beginPath()
      c.moveTo(from, low)
      for (const [x, y] of edge) c.lineTo(x, y + down)
      c.lineTo(to, low)
      c.closePath()
      c.fillStyle = ink
      c.fill()
    }
    fill(0, SOIL)
    fill(26, SOIL_DARK)
    fill(62, SOIL_DEEP)
    // Stones and worms.
    for (let i = Math.floor(from / 23); i < to / 23; i++) disc(c, i * 23 + hash(i) * 20, -this.ground[Math.min(this.ground.length - 1, Math.floor(this.px(i * 23 + 10) / 10))]! + 36 + hash(i + 9) * 60, 2 + hash(i + 4) * 4, 1.5 + hash(i + 5) * 2, i % 3 ? SOIL : '#8d7660')
    // Grass where there is any left, snow in winter, and water where it is wet.
    c.lineWidth = 5
    for (let i = 0; i < edge.length - 1; i++) {
      const [x, y] = edge[i]!, [x2, y2] = edge[i + 1]!, slot = war.slotAt(this.px(x)), churn = this.torn(slot)
      if (cuts.some(([at]) => Math.abs(x + 2 - at) < 49)) continue
      const kind = war.kind[slot]
      c.beginPath()
      c.moveTo(x, y + 1.5)
      c.lineTo(x2, y2 + 1.5)
      c.strokeStyle = kind === WATER ? SOIL_DARK : hash(Math.floor(x / 9)) * 70 < churn || (kind === MUD && season) ? CHURNED : grass
      c.stroke()
    }
    for (let slot = 0; slot < SLOTS; slot++) {
      const middle = this.px(spot(slot)), wet = war.kind[slot] === WATER
      if (middle < from - 60 || middle > to + 60) continue
      if (wet || war.kind[slot] === MUD) {
        const y = -this.height(spot(slot))
        for (const dx of wet ? [0] : [-34, 4, 36]) disc(c, middle + dx, y + (wet ? -1 : 1 + this.height(spot(slot)) - this.height(this.px(middle + dx))), wet ? 42 : 12, wet ? 5 : 2.4, season ? '#7fa9bd' : '#e3eef2')
        if (wet) for (let i = -3; i < 4; i++) shape(c, [middle + i * 13 - 5, y - 7, middle + i * 13 + 6, y - 7, middle + i * 13 + 6, y - 4, middle + i * 13 - 5, y - 4], PLANK)
      }
      // A poppy for every few men who stayed there.
      const poppies = Math.min(26, Math.floor(war.graves[slot]! / 2.5))
      for (let i = 0; i < poppies; i++) {
        const dx = (hash(slot * 53 + i * 3.1) - 0.5) * 96, x = middle + dx
        if (cuts.some(([at]) => Math.abs(x - at) < 50)) continue
        const y = -this.height(this.px(x)), h = 5 + hash(i + slot) * 5
        stroke(c, [x, y + 1, x + 0.8, y - h], '#4d6b35', 1.1)
        disc(c, x + 0.8, y - h, 2.5, 2.1, MATCH)
        disc(c, x + 0.8, y - h, 0.8, 0.8, INK)
      }
    }
  }

  /** Sandbags, wire, dugouts, tunnels, and the marks for the player. */
  private works(c: CanvasRenderingContext2D, now: number, from: number, to: number, chosen: number, hint: number, aim: number) {
    const { war } = this, mine = this.me < 0 ? -1 : war.players[this.me]!.side
    war.trenches.forEach((trench, slot) => {
      const x = this.px(spot(slot))
      if (!trench || x < from - 90 || x > to + 90) return
      const way = this.way(trench.side), top = -this.height(spot(slot)), deep = this.depth(slot)
      if (!trench.level) {
        // Being dug: a heap of earth and a spade.
        shape(c, [x + way * 48, top + 1, x + way * 56, top - 7, x + way * 66, top + 1], CHURNED)
        stroke(c, [x - way * 30, top + 2, x - way * 22, top - 16], PLANK, 2)
        return
      }
      // The bags are on the side of the enemy, or still on the wrong side.
      const front = trench.turned > 50 ? way : -way, bags = 1 + Math.round(trench.whole / 50)
      for (let row = 0; row < bags; row++) for (let i = 0; i < 2 - (row === 2 ? 1 : 0); i++) disc(c, x + front * (52 + i * 9 + row * 2), top - 2 - row * 4.6, 5.6, 3, row % 2 ? BAG : BAG_DARK, 0.8)
      if (trench.level > 2) {
        const y = top + deep + 7
        shape(c, [x - 30, y, x + 30, y, x + 30, y + 17, x - 30, y + 17], INK)
        stroke(c, [x - 31, y - 1, x + 31, y - 1], PLANK, 3)
        stroke(c, [x - 24, y + 11, x - 6, y + 11], PLANK, 2)
        stroke(c, [x, y, x, y + 5], BAG, 1)
        disc(c, x, y + 7, 2.6, 3, SULPHUR)
        stroke(c, [x + 10, y + 17, x + 10, y + 9, x + 22, y + 9, x + 22, y + 17], PLANK, 2)
      }
      if (trench.wire > 8) {
        const y = top, count = Math.ceil(trench.wire / 25)
        for (let i = 0; i < count; i++) {
          const wx = x + way * (62 + i * 9), h = -this.height(this.px(wx))
          stroke(c, [wx - 4, h + 1, wx + 4, h - 11], INK, 1.5)
          stroke(c, [wx + 4, h + 1, wx - 4, h - 11], INK, 1.5)
        }
        c.beginPath()
        for (let i = 0; i <= count * 6; i++) c.lineTo(x + way * (58 + i * 1.5), y - 5 + Math.sin(i * 1.9) * 5)
        c.strokeStyle = '#39414f'
        c.lineWidth = 0.9
        c.stroke()
      }
    })
    // Whoever digs a tunnel sees it, and so does whoever has heard it. A TV keeps the secret until then.
    for (const t of war.tunnels) {
      if (mine !== t.side && !t.heard) continue
      const a = this.px(spot(war.front(t.side))), b = this.px(spot(t.slot)), done = 1 - t.left / MINE_TIME, x = a + (b - a) * Math.min(1, done * 1.15), y = 44 - this.height(spot(t.slot))
      stroke(c, [a, y, x, y], INK, 11)
      stroke(c, [a, y + 4, x, y + 4], PLANK, 1.4)
      if (done < 0.87) {
        c.save()
        c.translate(x - Math.sign(b - a) * 6, y + 5)
        c.scale(0.42 * Math.sign(b - a), 0.42)
        soldier(c, { side: t.side, kind: 3, steel: true, mask: false }, 'stab', 0)
        c.restore()
      } else {
        for (const dx of [-7, 0, 7]) shape(c, [x + dx - 3, y + 5, x + dx - 3, y - 3, x + dx + 3, y - 3, x + dx + 3, y + 5], MATCH, 1)
        if (Math.sin(now / 90) > 0) disc(c, x + 12, y - 6, 2.5, 2.5, SULPHUR)
      }
    }
    if (mine < 0) return
    const mark = (slot: number, ink: string, dashed: boolean) => {
      const x = this.px(spot(slot)), y = -this.height(spot(slot))
      c.save()
      if (dashed) c.setLineDash([5, 5])
      c.strokeStyle = ink
      c.lineWidth = 2.6
      c.beginPath()
      c.moveTo(x - 49, y + 12)
      c.lineTo(x - 49, y + 27)
      c.lineTo(x + 49, y + 27)
      c.lineTo(x + 49, y + 12)
      c.stroke()
      c.restore()
    }
    if (hint >= 0) mark(hint, PAPER, true)
    if (aim >= 0) {
      const x = this.px(spot(aim)), y = -this.height(spot(aim)) - 54 + (this.calm ? 0 : Math.sin(now / 300) * 2)
      shape(c, [x - 7, y - 10, x + 7, y - 10, x, y], MATCH, 1.6)
    }
    if (chosen >= 0) mark(chosen, SULPHUR, false)
  }

  private armies(c: CanvasRenderingContext2D, now: number, part: number, from: number, to: number, low: boolean) {
    const { war } = this, crowded = war.crew(0) > 1 || war.crew(1) > 1
    if (!low) this.fallen(c, now)
    for (const s of war.squads) {
      const inside = war.inTrench(s), x = this.px(s.was + (s.x - s.was) * part)
      if (inside !== low || x < from - 50 || x > to + 50) continue
      this.squad(c, s, x, now, inside)
      if (crowded && s.owner === this.me) {
        const y = -this.height(s.x) - (KINDS[s.kind]!.machine ? 46 : 36)
        shape(c, [x - 4, y - 5, x + 4, y - 5, x, y], SULPHUR, 1)
      }
    }
  }
  private squad(c: CanvasRenderingContext2D, s: Squad, x: number, now: number, inside: boolean) {
    const { war } = this, kind = KINDS[s.kind]!, way = this.way(s.side), moving = Math.abs(s.x - s.was) > 0.4, fired = war.tick - s.shot < 3
    const army = war.armies[s.side]!, gassed = war.clouds.some(cloud => Math.abs(cloud.x - s.x) < 90)
    const look: Look = { side: s.side, kind: s.kind, steel: army.ideas[HELMETS]!, mask: gassed && army.ideas[MASKS]! }
    const pose: Pose = s.pin && s.task !== CHARGING ? 'duck' : s.caught ? 'crawl' : s.melee ? 'stab' : s.task === CHARGING ? 'run' : moving ? 'walk' : inside && !war.truce ? 'aim' : 'stand'
    const beat = this.calm ? 0 : now / (pose === 'run' ? 75 : 130)
    const put = (dx: number, dy: number, draw: () => void) => {
      const at = x + dx * way, ground = inside ? -this.height(spot(s.post)) + this.depth(s.post) : -this.height(this.px(at))
      c.save()
      c.translate(at, ground + dy)
      c.scale(way, 1)
      draw()
      c.restore()
    }
    if (kind.machine) {
      const turn = s.x * 1.4 * (s.side ? -1 : 1), kick = fired && war.tick % 6 < 2 ? 1.6 : 0
      put(0, s.stuck ? 4 : 0, () => {
        if (s.stuck) c.rotate(-0.13)
        if (s.kind === TANK) tank(c, s.side, turn, kick)
        else whippet(c, s.side, turn, kick)
        if (kick) disc(c, s.kind === TANK ? 32 : 24, s.kind === TANK ? -13 : -26, 4, 3, SULPHUR)
        if (s.stuck) for (let i = 0; i < 3; i++) disc(c, -24 - i * 5, -18 - i * 9 - (this.calm ? 0 : now / 60 % 9), 4 + i * 2, 4 + i * 2, STACK)
        const hurt = s.men / kind.men
        if (hurt < 0.98) {
          shape(c, [-18, -46, 18, -46, 18, -42, -18, -42], INK)
          shape(c, [-17, -45, -17 + 34 * hurt, -45, -17 + 34 * hurt, -43, -17, -43], hurt > 0.4 ? SULPHUR : MATCH)
        }
      })
      return
    }
    const count = Math.ceil(s.men), flash = fired && !s.pin && Math.floor(now / 60 + s.id * 3) % 3 === 0
    if (s.kind === HORSE) {
      for (let i = 0; i < count; i++) put((i - (count - 1) / 2) * 15, i % 2 * 4, () => horse(c, look, pose === 'aim' ? 'stand' : pose, beat * 1.3 + i * 1.7))
      return
    }
    if (s.kind === GUNNERS || s.kind === FIELDGUN) {
      const set = s.task === HOLDING
      for (let i = 0; i < Math.min(3, count); i++) put(-10 - i * 8, i % 2 * 2, () => soldier(c, look, set ? i || s.pin ? 'duck' : 'stand' : pose, beat + i))
      put(2, inside ? -5 : 0, () => s.kind === GUNNERS ? gun(c, flash) : cannon(c, s.side, fired && war.tick % 5 < 2 ? 2 : 0))
      if (flash && s.kind === GUNNERS) this.tracer(c, s, x + way * 20, -this.height(s.x) - (inside ? -2 : 11))
      return
    }
    // In a trench they stand close, in the open they spread out.
    const room = inside ? 3.4 : pose === 'run' || pose === 'crawl' ? 10 : 7
    for (let i = 0; i < count; i++) {
      const own = hash(s.id * 7 + i) * 4
      put(-(i - (count - 1) / 2) * room + own - 2, inside ? 0 : (i % 3) * 2.4 - 1, () => {
        soldier(c, look, pose === 'aim' && i % 2 ? 'stand' : pose, beat + i * 1.9 + own)
        if (flash && i === (s.id + Math.floor(now / 180)) % Math.max(1, count) && pose !== 'duck') disc(c, 19, -15.5, 2.8, 2, SULPHUR)
      })
    }
  }
  private tracer(c: CanvasRenderingContext2D, s: Squad, x: number, y: number) {
    const foe = this.war.squads.find(other => other.id === s.foe)
    if (!foe) return
    const fx = this.px(foe.x), fy = -this.height(foe.x) - 10, a = 0.15 + Math.random() * 0.6
    stroke(c, [x + (fx - x) * a, y + (fy - y) * a, x + (fx - x) * (a + 0.16), y + (fy - y) * (a + 0.16)], SULPHUR, 1.4)
  }
  private fallen(c: CanvasRenderingContext2D, now: number) {
    this.bodies = this.bodies.filter(({ born }) => now - born < 2600)
    for (const { x, y, side, born, way } of this.bodies) {
      const age = (now - born) / 2600
      c.save()
      c.translate(x, y + 2 + age * 5)
      c.rotate(way * Math.min(1, age * 9) * 1.45)
      c.globalAlpha = Math.min(1, (1 - age) * 2)
      soldier(c, { side, kind: 0, steel: this.war.armies[side]!.ideas[HELMETS]!, mask: false }, 'stand', 0)
      c.restore()
    }
  }

  /** Christmas 1914: a few men from both sides, a ball, and a tree. */
  private truce(c: CanvasRenderingContext2D, now: number) {
    const { war } = this
    if (!war.truce) return
    const middle = (spot(war.front(0)) + spot(war.front(1))) / 2, t = 1 - war.truce / TRUCE, out = Math.min(1, t * 4, (1 - t) * 5), ground = (x: number) => -this.height(this.px(x)), centre = this.px(middle)
    shape(c, [centre - 11, ground(centre) + 1, centre, ground(centre) - 44, centre + 11, ground(centre) + 1], LEAF, 1.2)
    for (const [dx, dy] of [[0, -32], [-4, -20], [5, -14], [-6, -7]] as const) disc(c, centre + dx, ground(centre) + dy, 2, 2, SULPHUR)
    for (const side of [0, 1]) for (let i = 0; i < 5; i++) {
      const way = this.way(side), x = centre - way * (20 + i * 15 + (1 - out) * 130), hop = this.calm ? 0 : Math.abs(Math.sin(now / 170 + i * 1.3 + side)) * 3
      c.save()
      c.translate(x, ground(x) - hop)
      c.scale(way, 1)
      soldier(c, { side, kind: 0, steel: false, mask: false }, out < 1 ? 'walk' : 'stand', now / 120 + i)
      c.restore()
    }
    const x = centre + Math.sin(now / 430) * 46, y = ground(x) - 5 - Math.abs(Math.sin(now / 215)) * 26
    disc(c, x, y, 4, 4, PAPER, 1.3)
  }

  /** What is in the air: dirt, gas and planes. */
  private sky(c: CanvasRenderingContext2D, now: number, part: number) {
    const { war } = this
    for (const cloud of war.clouds) {
      const x = this.px(cloud.x + war.wind * 11 / RATE * part), thin = Math.min(1, cloud.left / 80)
      c.globalAlpha = 0.5 * thin
      for (let i = 0; i < 9; i++) {
        const dx = (i - 4) * 16 + Math.sin(now / 700 + i * 2) * 6, y = -this.height(this.px(x + dx)) - 8 - hash(i) * 16
        disc(c, x + dx, y, 20 + hash(i + 7) * 9, 13 + hash(i + 2) * 8, i % 2 ? '#c6cc3a' : '#a9b52f')
      }
      c.globalAlpha = 1
    }
    this.bits = this.bits.filter(({ born, life }) => now - born < life)
    for (const { x, y, vx, vy, r, born, life, ink, fall } of this.bits) {
      const t = (now - born) / 1000, age = (now - born) / life
      disc(c, x + vx * t, y + vy * t + fall * t * t, r * (fall ? 1 - age * 0.5 : 0.6 + age * 0.6), r * (fall ? 1 - age * 0.5 : 0.6 + age * 0.5), ink)
    }
    for (const p of war.planes) {
      const x = this.px(p.was + (p.x - p.was) * part), way = this.way(p.side)
      c.save()
      c.translate(x, -118 - Math.sin(now / 300) * 4)
      c.scale(way, 1)
      plane(c, p.side, now / 20)
      if (war.tick % 2) stroke(c, [8, 14, 26, 44, 24, 42, 34, 64], SULPHUR, 1.3)
      c.restore()
    }
  }
  private snow(c: CanvasRenderingContext2D, now: number) {
    c.fillStyle = PAPER
    for (let i = 0; i < 46; i++) {
      const y = (hash(i) * this.high + now * (0.02 + hash(i + 3) * 0.03)) % (this.high - STRIP), x = (hash(i + 60) * this.wide + Math.sin(now / 900 + i) * 14 + this.war.wind * now * 0.008 * (this.flip ? -1 : 1)) % this.wide
      c.fillRect((x + this.wide) % this.wide, y, 2.5, 2.5)
    }
  }
  private wordsUp(c: CanvasRenderingContext2D, now: number) {
    this.words = this.words.filter(({ born }) => now - born < 1900)
    c.textAlign = 'center'
    c.font = '400 19px "Dela Gothic One", sans-serif'
    c.lineWidth = 5
    for (const { x, text, born, ink } of this.words) {
      const t = (now - born) / 1900, sx = (x - this.x) * this.zoom + this.wide / 2, sy = this.base() - 74 * this.zoom - (this.calm ? 0 : t * 22)
      c.globalAlpha = Math.min(1, (1 - t) * 3)
      c.strokeStyle = PAPER
      c.strokeText(text, sx, sy)
      c.fillStyle = ink
      c.fillText(text, sx, sy)
    }
    c.globalAlpha = 1
  }

  /** The whole front in a strip: trenches, who is in them, and the part you are looking at. */
  private bar(c: CanvasRenderingContext2D) {
    const { war, wide, high } = this, top = high - STRIP, each = wide / SLOTS
    c.fillStyle = '#10131f'
    c.fillRect(0, top, wide, STRIP)
    const fronts = [war.front(0), war.front(1)] as const
    for (const side of [0, 1]) {
      const a = this.px(spot(war.home(side)) - (side ? -50 : 50)) / LONG * wide, b = this.px(spot(fronts[side]!)) / LONG * wide
      c.fillStyle = COATS[side]![2]
      c.fillRect(Math.min(a, b), top + 8, Math.abs(b - a), STRIP - 14)
    }
    war.trenches.forEach((trench, slot) => {
      if (!trench) return
      const x = this.px(spot(slot)) / LONG * wide, men = war.squads.reduce((sum, s) => sum + Number(s.side === trench.side && s.post === slot && s.task !== CHARGING), 0), h = trench.level ? 6 + Math.min(8, men) * 1.7 : 4
      c.fillStyle = trench.level ? COATS[trench.side]![0] : CHURNED
      c.fillRect(x - each * 0.28, top + STRIP - 6 - h, each * 0.56, h)
      if (trench.wire > 8) {
        c.fillStyle = PAPER
        c.fillRect(x + this.way(trench.side) * each * 0.4 - 1, top + 12, 2, STRIP - 18)
      }
    })
    for (const s of war.squads) if (s.task === CHARGING) {
      c.fillStyle = SULPHUR
      c.fillRect(this.px(s.x) / LONG * wide - 1.5, top + 10, 3, 5)
    }
    c.strokeStyle = PAPER
    c.lineWidth = 2
    const half = wide / 2 / this.zoom
    if (half * 2 < LONG - 1) c.strokeRect((this.x - half) / LONG * wide + 1, top + 3, half * 2 / LONG * wide - 2, STRIP - 5)
  }
}
const STACK = '#6e6a70'
