import { airship, bags, balloon, building, cannon, castle, COATS, cottage, crow, engine, fir, GOLD, grave, gun, horse, pennant, plane, present, rat, RED, reindeer, remains, saucer, sleigh, SMOKE, soldier, spark, tank, tree, wagon, wreck, type Look, type Pose } from './art'
import { CHARGING, HOLDING, MARCHING, type News, type Squad, type War } from './engine'
import { blob, dot, figures, flash, hash, INK, line, PAPER, picture, poly, put, rect, sheet, snowy, weave, woven, type Ctx, type Picture } from './pixels'
import { dark, DIG_TIME, FIELDGUN, GAP, GUNNERS, HELMETS, HORSE, KINDS, LANDSHIP, MASKS, MINE_TIME, MONTH, MUD, RATE, spot, STEP_TIME, TANK, TRUCE, VILLAGE, WATER, WOOD } from './rules'

/** A place is this many pixels wide, so a pace is a bit more than half a pixel. */
const TILE = 64, PX = TILE / GAP
/** The strip at the bottom with the whole front on it, in CSS pixels */
export const STRIP = 40
/** How deep the floor of a trench is at every level */
const FLOOR = [0, 7, 11, 13, 14, 15], HALF = 30
const SOIL = ['#80573a', '#64412f', '#4b2f2b', '#362127', '#261823'], MUDDY = ['#6e4c3a', '#8d654a'], CONCRETE = ['#8d93a0', '#656b7d', '#b9bfca'], BOARD = ['#8f5f38', '#64402c', '#b98350'], SMOKY = ['#58495c', '#7d6d7e', '#a497a3']
/** Winter, spring, summer and autumn by day, then night, dusk and dawn */
const SKIES = [
  ['#54688f', '#7d93b3', '#a9bccf', '#d3dfe4', '#f0eee4'],
  ['#3f7f93', '#64a6a4', '#9cc9a8', '#d2e0a9', '#f6efbd'],
  ['#3d7cbf', '#63a1d6', '#95c6e3', '#cfe4dc', '#fdeebb'],
  ['#4d7f9c', '#7fa3a5', '#b9bd9c', '#e8cf95', '#fbe3a6'],
  ['#0d1130', '#151c48', '#20306a', '#344a86', '#5d76a4'],
  ['#4b3264', '#87406d', '#c65a59', '#ec8b52', '#fbd07a'],
  ['#34436f', '#6a5f8c', '#b57a92', '#eda38a', '#fbd9a2']
] as const
const HILLS = [['#8ea3b8', '#71869f', '#56697f', '#dfe9ef'], ['#7fb09a', '#5c9377', '#42735a', '#a5cf8f'], ['#86ab9b', '#6a9168', '#4c7248', '#a9bf68'], ['#b39a72', '#937654', '#6d5440', '#dcb66a'], ['#2a3b6e', '#1f2c56', '#161f40', '#4b639a'], ['#a05a68', '#7f4357', '#5b2f47', '#d07a50'], ['#a2798f', '#7c5d7c', '#584663', '#e0a08e']] as const
const GRASS = [['#eef6fa', '#b7cddd', '#ffffff'], ['#86b54a', '#557f38', '#b4d865'], ['#9db04a', '#67823a', '#cad06a'], ['#b98c3b', '#835c2f', '#dcb257']] as const

/** `pull` is how fast it falls; below zero it rises. Something that glows cools down on its way. */
interface Bit { x: number; y: number; vx: number; vy: number; size: number; born: number; life: number; ink: string; pull: number; glows?: boolean }
interface Boom { x: number; y: number; born: number; size: number }
interface Ring { x: number; y: number; born: number; far: number; ink: string; life: number }
interface Beam { x: number; y: number; born: number; ink: string }
const COOLING = ['#ffffff', '#ffe27a', '#ffb02e', '#ff6a2b', '#c23a2c', '#5a2b35']
interface Word { x: number; text: string; born: number; ink: string }
interface Tally { x: number; y: number; value: number; born: number; ours: boolean }
interface Body { x: number; side: number; steel: boolean; face: number; born: number; way: number; tick: number }
interface Wreck { x: number; kind: number; seed: number }
interface Gift { x: number; born: number; seed: number }
/** What a storyteller wants to see: a spot, and how close. */
export interface Shot { x: number; wide: number }

/** The picture of the war, in pixels. Whoever plays is always on the left. */
export class TrenchView {
  /** The middle of the picture in its own pixels, and how many pixels of the screen one of those gets */
  private x: number
  private zoom = 3
  /** The camera of the storyteller, on a screen where nobody steers */
  shot?: Shot
  private readonly main: Ctx
  private small = sheet(1, 1)
  /** Ground, people and buildings, apart from the sky behind them */
  private fore = sheet(1, 1)
  private map = sheet(1, 1)
  private wide = 0
  private high = 0
  private ratio = 1
  private readonly long: number
  private readonly flip: boolean
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private bits: Bit[] = []
  private booms: Boom[] = []
  private rings: Ring[] = []
  private beams: Beam[] = []
  /** Somebody who came to watch */
  /** Somebody from far away comes to have a look */
  visit?: () => void
  private guest?: { born: number; x: number; way: number }
  private bangs: number[] = []
  private visited = -Infinity
  private birds: { x: number; born: number; way: number; high: number }[] = []
  private glare = -Infinity
  private words: Word[] = []
  private tallies: Tally[] = []
  private bodies: Body[] = []
  private wrecks: Wreck[] = []
  private gifts: Gift[] = []
  private burning: { x: number; side: number; born: number; way: number }[] = []
  /** Men in every squad when we last looked, and when it was last hit */
  private readonly health = new Map<number, { men: number; lost: number; hit: number; said: number }>()
  private counted = -1
  private shake = 0
  private to?: number
  private wipe = -Infinity
  /** When somebody last moved the picture by hand. */
  private held = -Infinity
  /** Between the lines the ground gets worse every month, only to look at: the rules count shells. */
  private readonly worn: number[]
  private seen = 0
  /** The height of the ground under every pixel, and the drawings of every place */
  private readonly rises: Float32Array
  private readonly dented: number[]
  private readonly chunks: { key: string; back?: HTMLCanvasElement; front: HTMLCanvasElement }[] = []
  private readonly backdrops = new Map<number, { key: string; sky: HTMLCanvasElement; hills: HTMLCanvasElement[] }>()
  /** What shines in this picture, for when it is dark */
  private lights: { x: number; y: number; r: number; ink: string }[] = []

  constructor(private readonly canvas: HTMLCanvasElement, private readonly war: War, private readonly me: number, side: number) {
    this.main = canvas.getContext('2d')!
    this.flip = me >= 0 && side === 1
    this.long = war.slots * TILE
    this.worn = new Array<number>(war.slots).fill(0)
    this.dented = new Array<number>(war.slots).fill(-1)
    this.rises = new Float32Array(this.long + 1)
    this.measure()
    this.x = me < 0 ? this.long / 2 : this.long * 0.2
    const w = this.wide, h = this.high - STRIP * this.ratio
    this.zoom = Math.max(1, Math.min(Math.round(w / Math.min(440, 170 + w / this.ratio * 0.17)), Math.floor(h / 120)))
    this.keep()
  }

  private measure() {
    const { canvas } = this
    this.ratio = Math.min(3, devicePixelRatio || 1)
    const w = Math.round(canvas.clientWidth * this.ratio), h = Math.round(canvas.clientHeight * this.ratio)
    if (!w || !h) return false
    this.wide = w
    this.high = h
    if (canvas.width !== w || canvas.height !== h) {
      Object.assign(canvas, { width: w, height: h })
      if (this.x !== undefined) this.keep()
    }
    return true
  }
  /** One pixel of the drawing in pixels of the screen: always a whole number, so they all stay square. */
  private get size() {
    return Math.round(this.zoom)
  }
  /** Where something is in the picture of this player: mirrored for the army on the right. */
  private px = (x: number) => (this.flip ? this.war.long - x : x) * PX
  private middle = (slot: number) => this.px(spot(slot))
  private place = (at: number) => Math.min(this.war.slots - 1, Math.max(0, Math.floor((this.flip ? this.long - at : at) / TILE)))
  private way = (side: number) => (side ? -1 : 1) * (this.flip ? -1 : 1)
  private keep() {
    const least = Math.max(Math.ceil(this.wide / this.long), Math.round(this.ratio * 0.9))
    this.zoom = Math.min(Math.max(least, this.ratio * 7), Math.max(least, this.zoom))
    const half = this.wide / 2 / this.size
    this.x = half * 2 > this.long ? this.long / 2 : Math.min(this.long - half, Math.max(half, this.x))
  }
  look(dx: number, factor = 1, at = this.wide / 2 / this.ratio) {
    this.to = undefined
    this.held = performance.now()
    const off = at * this.ratio - this.wide / 2, held = this.x + off / this.size
    this.zoom *= factor
    this.keep()
    this.x = held - off / this.size - dx * this.ratio / this.size
    this.keep()
  }
  /** Glide to a place. `aside` is how much of the left of the picture something else covers, in CSS pixels. */
  go(slot: number, aside = 0) {
    this.to = this.middle(slot) - aside * this.ratio / 2 / this.size
  }
  /** Is this spot on the strip at the bottom? */
  onStrip = (y: number) => y > this.canvas.clientHeight - STRIP
  strip(x: number) {
    this.to = undefined
    this.held = performance.now()
    this.x = x / this.canvas.clientWidth * this.long
    this.keep()
  }
  slotAt = (x: number) => this.place(this.x + (x * this.ratio - this.wide / 2) / this.size)

  /** The storyteller's camera glides when it is close, and cuts when it is far. */
  private film(now: number) {
    const { shot } = this
    if (!shot) return
    const x = this.px(shot.x), wide = Math.min(this.long, shot.wide * PX), near = Math.max(2, Math.min(this.ratio * 7, this.wide / wide))
    if (Math.abs(x - this.x) > this.wide / this.size * 1.3 && !this.calm) {
      this.x = x
      this.zoom = near
      this.wipe = now
    } else {
      const step = this.calm ? 1 : 0.035
      this.x += (x - this.x) * step
      this.zoom += (near - this.zoom) * step
    }
    this.keep()
  }

  private torn = (slot: number) => Math.max(this.war.churn[slot]!, this.worn[slot]!)
  private wear() {
    const { war, worn } = this, months = (war.tick - this.seen) / MONTH
    this.seen = war.tick
    for (let slot = war.front(0) + 1; slot < war.front(1); slot++) worn[slot] = Math.min(58, worn[slot]! + months * 2.2)
  }
  /** The ground as it was made, before anybody shot at it */
  private land(at: number) {
    const { war } = this, x = (this.flip ? this.long - at : at) / TILE - 0.5, slot = Math.floor(Math.min(war.slots - 1.001, Math.max(0, x))), part = Math.min(1, Math.max(0, x - slot)), soft = part * part * (3 - 2 * part)
    const level = (i: number) => war.high[i]! * 10 - (war.kind[i] === WATER ? 9 : war.kind[i] === MUD ? 3 : 0)
    return level(slot) + (level(slot + 1) - level(slot)) * soft + Math.sin(at / 24) * 1.1 + Math.sin(at / 59) * 1.5
  }
  /** Makes the holes of the last shells. Returns whether anything changed here. */
  private dent(slot: number) {
    const churn = Math.floor(this.torn(slot) / 7), cut = Boolean(this.war.trenches[slot] ?? this.war.sites[slot]), state = churn * 2 + Number(cut)
    if (this.dented[slot] === state) return
    this.dented[slot] = state
    const from = Math.round(this.middle(slot) - TILE / 2), deep = Math.min(1, churn * 7 / 62)
    for (let at = from; at <= from + TILE && at <= this.long; at++) {
      const pit = Math.floor(at / 15), d = (at - pit * 15 - 7.5) / 7.5, edge = Math.min(1, Math.min(at - from, from + TILE - at) / 5)
      const raw = this.land(at), level = cut ? Math.min(1, edge * 1.4) : 0, calm = cut ? 0.35 : 1
      // A trench needs flat ground to stand on.
      this.rises[at] = raw + (this.edge(slot) - raw) * level + edge * deep * calm * (1.5 - hash(pit) * 7.5 * (1 - d * d))
    }
  }
  private rise = (at: number) => this.rises[Math.min(this.long, Math.max(0, Math.round(at)))]!
  /** The height of a trench edge: flat all over the place */
  private edge = (slot: number) => Math.round(this.land(this.middle(slot)))
  private depth(slot: number) {
    const trench = this.war.trenches[slot]
    if (!trench) return 0
    const done = FLOOR[trench.level]!, next = FLOOR[trench.level + 1] ?? done
    return Math.round(trench.work ? done + (next - done) * (1 - Math.min(1, trench.work / DIG_TIME[trench.level]!)) : done)
  }
  /** Where feet go at this spot: on the ground, or down in the trench that is there. */
  private feet(at: number, big = false) {
    const slot = this.place(at), deep = big ? 0 : this.depth(slot), off = Math.abs(at - this.middle(slot))
    if (!deep || off > HALF) return { y: -this.rise(at), low: false }
    return { y: -this.edge(slot) + Math.round(deep * Math.min(1, (HALF - off) / 5)), low: true }
  }

  private bit(x: number, y: number, vx: number, vy: number, ink: string, life: number, size = 1, pull = 130, glows = false, born = this.now) {
    if (this.bits.length > 1500) this.bits.splice(0, 300)
    this.bits.push({ x, y, vx, vy, size, born, life, ink, pull, glows })
  }
  private spray(x: number, y: number, count: number, inks: readonly string[], power: number, life = 750, wide = 2.2) {
    for (let i = 0; i < count; i++) {
      const a = (Math.random() - 0.5) * wide, v = power * (0.3 + Math.random())
      this.bit(x + (Math.random() - 0.5) * 8, y, Math.sin(a) * v, -Math.cos(a) * v, inks[i % inks.length]!, life * (0.6 + Math.random() * 0.8), 1 + Math.floor(Math.random() * 2.7))
    }
  }
  /** Hot pieces that fly everywhere and cool down */
  private sparks(x: number, y: number, count: number, power: number, life = 600) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.3, v = power * (0.3 + Math.random())
      this.bit(x, y, Math.cos(a) * v, Math.sin(a) * v - power * 0.3, GOLD, life * (0.5 + Math.random()), Math.random() < 0.25 ? 2 : 1, 90, true)
    }
  }
  private embers(x: number, y: number, count: number, wide: number) {
    for (let i = 0; i < count; i++) this.bit(x + (Math.random() - 0.5) * wide, y - Math.random() * 6, (Math.random() - 0.5) * 16 + this.breeze() * 6, -12 - Math.random() * 30, GOLD, 900 + Math.random() * 1400, 1, -6, true)
  }
  /** When there is a lot to see, word gets around. */
  private gossip() {
    const { now } = this
    this.bangs = this.bangs.filter(at => now - at < 5000)
    this.bangs.push(now)
    if (this.calm || this.bangs.length < 16 || now - this.visited < 100000) return
    this.visited = now
    // Not every time.
    if (Math.random() > 0.45) return
    this.guest = { born: now, x: 0, way: Math.random() < 0.5 ? -1 : 1 }
    this.visit?.()
  }
  private ring(x: number, y: number, far: number, ink: string, life = 380, later = 0) {
    this.rings.push({ x, y, born: this.now + later, far, ink, life })
  }
  private boom(x: number, y: number, size: number, later = 0) {
    this.booms.push({ x, y, born: this.now + later, size })
  }
  private breeze = () => this.war.wind * (this.flip ? -1 : 1)
  private now = 0

  tell(news: News, now: number) {
    this.now = now
    const { war } = this, few = this.calm
    const say = (at: number, text: string, ink: string) => this.words.push({ x: at, text, born: now, ink })
    if (news.type === 'shell') {
      const x = this.px(news.x), { y } = this.feet(x), big = news.big
      this.gossip()
      this.boom(x, y - 3, big ? 12 : 8, 70)
      this.spray(x, y, few ? 4 : big ? 26 : 15, [SOIL[0]!, SOIL[1]!, MUDDY[1]!, SOIL[2]!], big ? 105 : 78, 900)
      if (few) return
      this.sparks(x, y - 4, big ? 20 : 11, big ? 120 : 90)
      this.embers(x, y - 6, big ? 9 : 5, 16)
      this.ring(x, y - 2, big ? 34 : 22, PAPER, 300, 70)
      this.shake = Math.max(this.shake, big ? 2.6 : 1.3)
      this.scare(x)
    } else if (news.type === 'mine') {
      const x = this.middle(news.slot), y = -this.edge(news.slot)
      this.spray(x, y, few ? 20 : 260, [SOIL[0]!, SOIL[1]!, SOIL[2]!, MUDDY[1]!, BOARD[0]!], 215, 2300, 1.7)
      for (let i = 0; i < 14; i++) this.boom(x + (hash(i) - 0.5) * 66, y - hash(i + 9) * 58, 14 + hash(i + 4) * 11, i * 45)
      if (!few) {
        this.sparks(x, y - 10, 90, 210, 1100)
        this.embers(x, y - 10, 60, 90)
        for (let i = 0; i < 3; i++) this.ring(x, y - 4, 70 + i * 38, i ? GOLD : PAPER, 620, i * 110)
        this.shake = 9
        this.glare = now
        this.scare(x)
      }
      say(x, 'BOOM!', GOLD)
    } else if (news.type === 'fell') {
      for (let i = 0; i < Math.min(6, news.men); i++) {
        const x = this.px(news.x) + (Math.random() - 0.5) * 22
        this.bodies.push({ x, side: news.side, steel: war.armies[news.side]!.ideas[HELMETS]!, face: Math.floor(Math.random() * 4), born: now, way: this.way(news.side), tick: war.tick })
        if (!few) this.spray(x, this.feet(x).y - 9, 5, [COATS[news.side]![0], '#b3202b', COATS[news.side]![1]], 55, 600)
      }
      if (this.bodies.length > 320) this.bodies.splice(0, 60)
    } else if (news.type === 'took') {
      const x = this.middle(news.slot), y = -this.edge(news.slot), [coat, light] = COATS[news.side]!
      say(x, 'Trench taken!', light)
      this.beams.push({ x, y, born: now, ink: light })
      if (!few) for (let i = 0; i < 3; i++) this.spray(x + (i - 1) * 16, y - 8, 22, [coat, light, GOLD, PAPER], 110, 1700)
      this.ring(x, y - 4, 60, light, 520)
    } else if (news.type === 'whistle') {
      const x = this.middle(war.front(news.side)), y = -this.edge(war.front(news.side)) - 12
      say(x, 'Over the top!', COATS[news.side]![1])
      for (let i = 0; i < 3; i++) this.ring(x, y, 26 + i * 16, i % 2 ? PAPER : GOLD, 480, i * 130)
    } else if (news.type === 'gaveup') say(this.px(news.x), 'Don’t shoot!', PAPER)
    else if (news.type === 'stuck') {
      say(this.px(news.x), 'Stuck', PAPER)
      this.spray(this.px(news.x), this.feet(this.px(news.x), true).y, 14, MUDDY, 60)
    } else if (news.type === 'found') say(this.middle(news.slot), 'Tunnel found!', COATS[news.side]![1])
    else if (news.type === 'built') {
      const x = this.middle(news.slot), y = -this.rise(x)
      this.beams.push({ x, y, born: now, ink: GOLD })
      this.spray(x, y - 14, few ? 5 : 34, [GOLD, PAPER, GOLD, '#ff9a3c'], 80, 1100)
      this.ring(x, y - 12, 40, GOLD, 480)
      if (news.side === this.mine() || this.me < 0) say(x, `Level ${war.sites[news.slot]?.level ?? 1}`, GOLD)
    } else if (news.type === 'idea') {
      const x = this.middle(war.home(news.side))
      this.beams.push({ x, y: -this.rise(x), born: now, ink: COATS[news.side]![1] })
      if (!few) this.spray(x, -this.rise(x) - 50, 40, [GOLD, PAPER, COATS[news.side]![1]], 75, 1400, 6)
    } else if (news.type === 'wrecked' || news.type === 'razed') {
      const x = this.middle(news.slot), y = -this.rise(x)
      this.spray(x, y - 8, few ? 8 : 80, ['#a8503c', '#8a3c33', '#a4937c', INK, '#c96b4c'], 120, 1500)
      for (let i = 0; i < 8; i++) this.boom(x + (hash(i) - 0.5) * 52, y - 6 - hash(i + 5) * 26, 10, i * 80)
      if (!few) {
        this.sparks(x, y - 12, 40, 130, 900)
        this.embers(x, y - 10, 40, 50)
        this.ring(x, y - 8, 62, GOLD, 560)
      }
    } else if (news.type === 'wreck') {
      const x = this.px(news.x), y = -this.rise(x), lost = [...war.squads].reverse().find(s => s.gone && s.side === news.side && Math.abs(s.x - news.x) < 2 && KINDS[s.kind]!.machine), big = this.size && lost?.kind === LANDSHIP
      this.spray(x, y - 8, few ? 6 : 44, [INK, '#58495c', '#8d93a0', '#5d6880'], 120, 1300)
      for (let i = 0; i < (big ? 14 : 5); i++) this.boom(x + (hash(i) - 0.5) * (big ? 80 : 30), y - 8 - hash(i + 3) * (big ? 40 : 12), 10, i * 60)
      if (!few) {
        this.sparks(x, y - 10, big ? 80 : 36, 150, 900)
        this.embers(x, y - 10, 34, 34)
        this.ring(x, y - 8, big ? 90 : 48, GOLD, 460)
        this.shake = Math.max(this.shake, big ? 7 : 3)
      }
      this.wrecks.push({ x, kind: lost?.kind ?? TANK, seed: Math.floor(news.x) })
      if (this.wrecks.length > 14) this.wrecks.shift()
    } else if (news.type === 'burning') {
      this.burning.push({ x: this.px(news.x), side: news.side, born: now, way: this.way(news.side) })
      say(this.px(news.x), 'Oh, the airship!', GOLD)
    } else if (news.type === 'biggun') {
      const x = this.middle(war.home(news.side)) + this.way(news.side) * 30, y = -this.rise(x) - 20
      this.boom(x, y, 16)
      this.sparks(x, y, few ? 0 : 50, 170)
      this.ring(x, y, 70, PAPER, 420)
      say(x, 'FIRE!', GOLD)
    } else if (news.type === 'presents') {
      const x = this.middle(war.front(news.side))
      for (let i = 0; i < 5; i++) this.gifts.push({ x: x + (i - 2) * 17 + hash(i + news.side) * 6, born: now + i * 160, seed: i + news.side * 2 })
    } else if (news.type === 'truce') {
      this.bits = []
      this.booms = []
      this.rings = []
    }
  }
  /** Birds do not wait for the next shell. */
  private scare(x: number) {
    if (this.birds.length < 14 && Math.random() < 0.35) for (let i = 0; i < 3; i++) this.birds.push({ x: x + (i - 1) * 9, born: this.now + i * 90, way: Math.random() < 0.5 ? -1 : 1, high: 30 + Math.random() * 50 })
  }
  private mine = () => this.me < 0 ? -1 : this.war.players[this.me]!.side

  /** Everybody who got hit gets a number over his head. */
  private count(now: number) {
    const { war, health, tallies } = this, first = this.counted < 0
    if (this.counted === war.tick) return
    this.counted = war.tick
    const mine = this.mine()
    for (const s of war.squads) {
      const known = health.get(s.id)
      if (!known) {
        health.set(s.id, { men: s.men, lost: 0, hit: -1e9, said: first ? 0 : now })
        continue
      }
      const lost = known.men - s.men, x = this.px(s.x)
      known.men = s.men
      if (!this.calm) this.fuss(s, x, lost)
      if (lost <= 0) continue
      known.lost += lost
      if (lost > 0.04) known.hit = now
      if (known.lost < 0.25 || now - known.said < 260) continue
      tallies.push({ x: x + (Math.random() - 0.5) * 14, y: this.feet(x).y - (KINDS[s.kind]!.machine ? 30 : 22), value: Math.round(known.lost * 10), born: now, ours: s.side === mine })
      known.lost = 0
      known.said = now
    }
    if (health.size > war.squads.length * 2 + 40) {
      const alive = new Set(war.squads.map(s => s.id))
      for (const id of health.keys()) if (!alive.has(id)) health.delete(id)
    }
    if (tallies.length > 90) tallies.splice(0, 30)
  }

  /** The small stuff: casings, dust, splinters. Once for every tick. */
  private fuss(s: Squad, x: number, lost: number) {
    const { war } = this, way = this.way(s.side), { machine } = KINDS[s.kind]!, { y } = this.feet(x, machine)
    if (s.shot === war.tick && !war.truce && !s.pin) {
      const up = s.kind === LANDSHIP ? 36 : s.kind === TANK ? 11 : 9
      if (s.kind === GUNNERS || machine) this.bit(x + way * 4, y - up, -way * (14 + Math.random() * 22), -38 - Math.random() * 26, GOLD, 700)
      if (Math.random() < 0.4) this.bit(x + way * 17, y - up - 1, way * 10, -9, SMOKY[2]!, 500, 2, -8)
      // Most bullets hit the mud.
      const foe = war.squads.find(other => other.id === s.foe)
      if (foe && Math.random() < 0.6) {
        const fx = this.px(foe.x) + (Math.random() - 0.5) * 44, fy = this.feet(fx).y, hard = KINDS[foe.kind]!.machine
        if (hard) for (let i = 0; i < 3; i++) this.bit(fx * 0.5 + this.px(foe.x) * 0.5, fy - 8 - Math.random() * 10, (Math.random() - 0.5) * 90, -Math.random() * 70, GOLD, 380, 1, 130, true)
        else for (let i = 0; i < 2; i++) this.bit(fx, fy, (Math.random() - 0.5) * 24, -34 - Math.random() * 34, MUDDY[1]!, 420)
      }
    }
    if (lost > 0.05 && !machine) this.spray(x + (Math.random() - 0.5) * 16, y - 8, 2, ['#b3202b', COATS[s.side]![0]], 42, 420)
    if (Math.abs(s.x - s.was) > 1 && (s.task === CHARGING || machine || s.kind === HORSE)) {
      for (let i = 0; i < (machine ? 3 : 2); i++) this.bit(x - way * (machine ? 14 : 4) + (Math.random() - 0.5) * 26, this.feet(x, true).y, -way * (8 + Math.random() * 16), -14 - Math.random() * 22, Math.random() < 0.5 ? MUDDY[1]! : '#a5846a', 520, 1 + Math.floor(Math.random() * 2), 60)
    }
  }

  /** `part` is how far we are into the next tick. `chosen` is the place the player picked, `hint` where a spade would do good. */
  draw(now: number, part: number, chosen: number, hint: number, aim: number) {
    if (!this.measure()) return
    this.now = now
    const { war, main, wide } = this
    if (this.to !== undefined) {
      this.x += (this.to - this.x) * (this.calm ? 1 : 0.14)
      if (Math.abs(this.to - this.x) < 0.5) this.to = undefined
      this.keep()
    }
    if (this.me < 0 && now - this.held > 10000) this.film(now)
    this.shake *= 0.86
    this.wear()
    this.count(now)
    for (let slot = 0; slot < war.slots; slot++) this.dent(slot)
    const { size } = this, tall = this.high - Math.round(STRIP * this.ratio), bw = Math.ceil(wide / size) + 2, bh = Math.ceil(tall / size)
    if (this.small.canvas.width !== bw || this.small.canvas.height !== bh) [this.small, this.fore] = [sheet(bw, bh), sheet(bw, bh)]
    const { c: whole } = this.small, { c } = this.fore, left = this.x - wide / 2 / size, from = Math.floor(left), ground = Math.round(bh * 0.7)
    const month = (war.tick / MONTH + 7) % 12, season = Math.floor(((month + 1) % 12) / 3), eve = war.truce > 0, { much, falls } = eve ? { much: 1, falls: true } : dark(war.tick)
    this.lights = []
    const jolt = this.shake > 0.4 ? Math.round(Math.sin(now / 17) * this.shake) : 0
    for (const layer of [c, whole]) layer.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, bw, bh)
    this.background(whole, now, left, bw, bh, ground, season, much, falls)
    for (const layer of [c, whole]) layer.translate(-from, ground + jolt)
    const to = from + bw
    this.scenery(c, now, from, to, season)
    const places = []
    for (let d = Math.max(0, Math.floor(from / TILE)); d * TILE < to && d < war.slots; d++) places.push(this.flip ? war.slots - 1 - d : d)
    // When a season turns, the land changes place by place, so that no frame has to paint all of it.
    let fresh = 2
    for (const slot of places) if (this.chunk(slot, season, bh - ground, fresh > 0)) fresh--
    for (const slot of places) {
      const { back } = this.chunks[slot]!
      if (back) c.drawImage(back, Math.round(this.middle(slot)) - TILE / 2, -this.edge(slot) - 2)
    }
    this.armies(c, now, part, from, to, true)
    for (const slot of places) c.drawImage(this.chunks[slot]!.front, Math.round(this.middle(slot)) - TILE / 2, -60)
    this.works(c, now, places)
    this.leftovers(c, now, from, to)
    this.armies(c, now, part, from, to, false)
    this.party(c, now)
    this.vermin(c, now, from, to)
    if (much) {
      c.globalCompositeOperation = 'source-atop'
      c.globalAlpha = Math.round(much * 12) / 12 * 0.56
      rect(c, from, -ground - 12, bw, bh + 24, '#161a4c')
      c.globalAlpha = 1
      c.globalCompositeOperation = 'source-over'
    }
    whole.drawImage(this.fore.canvas, from, -ground - jolt)
    this.night(whole, now, from, bw, ground, much)
    this.air(whole, now, part, from, bw, ground)
    this.marks(whole, now, chosen, hint, aim)
    this.numbers(whole, now)
    whole.setTransform(1, 0, 0, 1, 0, 0)
    this.weather(whole, now, bw, bh, season, month)
    this.drift(whole, now, bw, bh, season)
    main.imageSmoothingEnabled = false
    main.setTransform(1, 0, 0, 1, 0, 0)
    main.drawImage(this.small.canvas, Math.round((from - left) * size), 0, bw * size, bh * size)
    this.wordsUp(now, left, ground)
    this.dissolve(now, tall)
    this.bar(tall)
  }

  /** Sky, clouds and three rows of hills that move slower the further away they are. Made once for every season. */
  private background(c: Ctx, now: number, left: number, bw: number, bh: number, ground: number, season: number, much: number, falls: boolean) {
    const burnt = this.war.tick > 20 * MONTH, between = falls ? 5 : 6
    // From day to dusk to night, or from night to dawn to day, one over the other.
    const [first, second, mix] = !much ? [season, season, 0] : much < 0.5 ? [season, between, much * 2] : [between, 4, much * 2 - 1], step = Math.round(mix * 12) / 12, look = step > 0.5 ? second : first
    const get = (look: number) => {
      const key = [burnt, bw, bh].join(), made = this.backdrops.get(look)
      if (made?.key === key) return made
      const next = { key, sky: this.makeSky(look, bw, bh, ground).canvas, hills: [0, 1, 2].map(row => makeHills(row, look, burnt)) }
      this.backdrops.set(look, next)
      return next
    }
    const a = get(first), over = step ? get(second) : undefined, both = (x: number, y: number, pick: (from: typeof a) => HTMLCanvasElement) => {
      c.drawImage(pick(a), x, y)
      if (!over) return
      c.globalAlpha = step
      c.drawImage(pick(over), x, y)
      c.globalAlpha = 1
    }
    both(0, 0, from => from.sky)
    // Clouds go with the wind.
    const push = (this.war.wind || 0.4) * (this.flip ? -1 : 1)
    for (let i = 0; i < 6; i++) {
      const wide = bw + 140, x = ((hash(i) * wide + (this.calm ? 0 : now * 0.0018 * push * (0.6 + hash(i + 5))) - left * 0.06) % wide + wide) % wide - 70
      put(c, cloud(i, look), x, 14 + hash(i + 20) * ground * 0.42)
    }
    a.hills.forEach((hill, row) => {
      const speed = [0.12, 0.28, 0.5][row]!, start = -(((left * speed) % hill.width) + hill.width) % hill.width, y = ground - hill.height + [16, 20, 24][row]!
      for (let x = Math.round(start); x < bw; x += hill.width) both(x, y, from => from.hills[row]!)
      // Guns far away, all day and all night.
      if (!row && burnt && !this.calm && !this.war.truce) for (let i = 0; i < 3; i++) {
        const beat = Math.floor(now / 190 + i * 31)
        if (hash(beat + i) > 0.9) blob(c, hash(beat * 3 + i) * bw, y + 24, 5, 3, i % 2 ? GOLD : PAPER)
      }
      if (row === 1 && burnt) for (let i = 0; i < 4; i++) {
        const x = ((i * 190 + hash(i) * 80 - left * speed) % 760 + 760) % 760 - 60
        for (let k = 0; k < 7; k++) {
          const t = ((this.calm ? 0.4 : now / 9000) + k / 7 + hash(i)) % 1
          blob(c, x + t * 26 * push + Math.sin(k * 3) * 2, y + 26 - t * 46, 2 + t * 6, 2 + t * 4, k % 2 ? HILLS[look]![2] : HILLS[look]![1])
        }
      }
    })
  }
  private makeSky(look: number, bw: number, bh: number, ground: number) {
    const made = sheet(bw, bh), { c } = made, inks = SKIES[look]!, each = Math.ceil((ground + 6) / inks.length)
    inks.forEach((ink, i) => {
      rect(c, 0, i * each, bw, bh, ink)
      if (i) for (const [row, part] of [0.15, 0.35, 0.6, 0.82].entries()) weave(c, 0, i * each - 12 + row * 3, bw, 3, ink, part)
    })
    if (look === 4) for (let i = 0; i < 70; i++) dot(c, hash(i) * bw, hash(i + 90) * ground * 0.8, i % 4 ? '#8fa4d8' : PAPER)
    // The sun comes up on one side and goes down on the other; the moon keeps out of its way.
    const x = Math.round(bw * (look === 4 ? 0.42 : look === 5 ? 0.86 : look === 6 ? 0.15 : 0.72)), y = Math.round(ground * (look === 4 ? 0.24 : look > 4 ? 0.62 : 0.3)), pale = look === 4
    blob(c, x, y, 17, 17, pale ? inks[3] : inks[4])
    blob(c, x, y, 13, 13, look > 4 ? '#ffe9a0' : PAPER)
    if (pale) for (const [dx, dy, r] of [[-4, -3, 3], [4, 2, 2], [-1, 6, 2]] as const) blob(c, x + dx, y + dy, r, r, '#cfd8e4')
    return made
  }

  /** Buildings, villages and trees, more and more broken. */
  private scenery(c: Ctx, now: number, from: number, to: number, season: number) {
    const { war } = this, white = (made: Picture) => season ? made : snowy(made), beat = this.calm ? 0 : Math.floor(now / 190)
    const off = (x: number) => x < from - 60 || x > to + 60
    for (const side of [0, 1]) this.railway(c, now, side, from, to)
    for (let slot = 0; slot < war.slots; slot++) {
      const middle = Math.round(this.middle(slot))
      if (off(middle)) continue
      const kind = war.kind[slot]!, churn = this.torn(slot), site = war.sites[slot], home = slot === war.home(0) ? 0 : slot === war.home(1) ? 1 : -1, y = -this.edge(slot) + 1
      if (home >= 0) {
        const owner = war.trenches[slot]!.side
        put(c, white(castle(owner, beat % 4)), middle - this.way(home) * 2, y)
        continue
      }
      if (site) {
        const live = site.level || !site.work
        put(c, white(building(site.kind, site.side, site.level, site.kind === 6 || site.kind === 2 ? beat % 4 : 0, site.whole < 55)), middle, y)
        if (live && site.whole > 25) for (const [i, [dx, dy]] of (SMOKE[site.kind]?.(site.level) ?? []).entries()) this.puffs(c, middle + dx + 2, y + dy, now, i + slot)
        if (site.work) {
          const done = 1 - site.work / STEP_TIME[site.level]!
          if (site.level) for (const dx of [-30, 28]) {
            rect(c, middle + dx, y - 30, 1, 30, BOARD[2]!)
            for (let i = 0; i < 4; i++) rect(c, middle + dx - 2, y - 7 - i * 7, 5, 1, BOARD[0]!)
          }
          // Somebody with a hammer
          if (this.me < 0 || site.side === this.mine() || done > 0) {
            rect(c, middle - 15, y - 7, 30, 4, INK)
            rect(c, middle - 14, y - 6, Math.round(28 * done), 2, GOLD)
          }
        } else if (site.whole < 97) {
          rect(c, middle - 15, y - 7, 30, 4, INK)
          rect(c, middle - 14, y - 6, Math.round(28 * site.whole / 100), 2, site.whole > 40 ? '#7fc25a' : RED)
        }
        continue
      }
      if (kind === VILLAGE) for (const i of [0, 1, 2]) {
        const x = middle - 22 + i * 21
        put(c, white(cottage(slot * 3 + i, churn > 46 + i * 9 ? 2 : churn > 14 + i * 12 ? 1 : 0)), x, -this.rise(x) + 1)
      }
      const trees = kind === WOOD ? 6 : hash(slot * 31) < 0.45 ? 1 : 0
      for (let i = 0; i < trees; i++) {
        const x = middle - 27 + i * 10 + hash(slot * 7 + i) * 5, hurt = churn + hash(i + slot) * 20
        put(c, white(tree(slot * 5 + i, hurt > 62 ? 5 : hurt > 30 ? 4 : season)), x, -this.rise(x) + 1)
      }
    }
    for (const side of [0, 1]) {
      // A balloon to look from, as long as nobody is near.
      const slot = war.front(side) - war.way(side) * 2, x = this.middle(slot)
      if (Math.abs(slot - war.home(side)) < 2 || war.tick < 3 * MONTH || off(x)) continue
      const y = -this.edge(slot) - 58 + (this.calm ? 0 : Math.round(Math.sin(now / 1100 + side) * 2)), high = y
      line(c, x, -this.edge(slot), x, high, '#6d6478')
      put(c, balloon(side), x, high, this.way(side))
    }
  }
  private puffs(c: Ctx, x: number, y: number, now: number, seed: number) {
    const push = this.war.wind * (this.flip ? -1 : 1) + 0.5
    for (let i = 4; i >= 0; i--) {
      const t = ((this.calm ? 0.2 : now / 3200) + i / 5 + hash(seed)) % 1
      blob(c, x + t * 14 * push + Math.sin(t * 7 + seed) * 2, y - 2 - t * 26, 2 + t * 5, 2 + t * 4, t < 0.35 ? SMOKY[0]! : t < 0.7 ? SMOKY[1]! : SMOKY[2]!)
    }
  }
  /** Rails from headquarters to the station, with the train that brings the men. */
  private railway(c: Ctx, now: number, side: number, from: number, to: number) {
    const { war } = this, gate = war.gate(side)
    if (gate === war.home(side)) return
    const a = this.middle(war.home(side)), b = this.middle(gate), way = this.way(side), start = Math.min(a, b), end = Math.max(a, b)
    for (let x = Math.max(from, Math.round(start)); x < Math.min(to, end); x++) {
      const y = -Math.round(this.land(x))
      if (!(x % 4)) rect(c, x, y, 2, 2, BOARD[1]!)
      dot(c, x, y - 1, '#a3afbf')
    }
    const far = Math.abs(b - a), t = this.calm ? 0.7 : (now / (2600 + far * 14)) % 1.35
    if (t > 1) return
    const head = a + (b - a) * (t < 0.85 ? t / 0.85 : 1), turn = t < 0.85 ? Math.floor(now / 90) : 0
    for (let i = 3; i >= 0; i--) {
      const x = head - way * i * 27
      if ((x - a) * way < 0 || x < from - 30 || x > to + 30) continue
      put(c, i ? wagon(side, turn, i === 3 ? 2 : Number(war.armies[side]!.ideas[HELMETS])) : engine(side, turn), x, -this.land(x) - 1, way)
    }
    if (t < 0.85) this.puffs(c, head + way * 10, -this.land(head) - 22, now * 3, side)
  }

  /** One place of the front, cut open so you can see into the trench and under it. Drawn again only when something changed. */
  private chunk(slot: number, season: number, low: number, may: boolean) {
    const { war } = this, trench = war.trenches[slot], site = war.sites[slot], deep = this.depth(slot), level = trench?.level ?? 0
    const key = [this.dented[slot], this.dented[slot - 1], this.dented[slot + 1], season, deep, level, low, trench?.side, Math.round((trench?.whole ?? 0) / 20), Boolean(site)].join()
    if (this.chunks[slot] && (this.chunks[slot]!.key === key || !may)) return false
    const up = 60, { canvas, c } = sheet(TILE, up + low), start = Math.round(this.middle(slot)) - TILE / 2, edge = this.edge(slot), churn = this.torn(slot), kind = war.kind[slot]!, [grass, shade, tip] = GRASS[season]!
    const tops: number[] = []
    for (let x = 0; x < TILE; x++) {
      const inside = deep && Math.abs(x - TILE / 2 + 0.5) < HALF
      tops.push(inside ? up - edge + deep : up - Math.round(this.rises[Math.min(this.long, Math.max(0, start + x))]!))
    }
    tops.forEach((top, x) => {
      const at = start + x, flat = up - Math.round(this.land(at)), bands = [0, 12, 26, 44, 66]
      for (let y = top; y < up + low; y++) {
        // Layers of soil, woven into each other
        const under = y - flat + Math.round(Math.sin(at / 17) * 2)
        let band = 0
        for (let i = 1; i < bands.length; i++) if (under > bands[i]! || (under > bands[i]! - 6 && woven(at, y, (under - bands[i]! + 6) / 6))) band = i
        dot(c, x, y, SOIL[band]!)
      }
      if (deep && Math.abs(x - TILE / 2 + 0.5) < HALF) return
      // Grass where there is any left, snow in winter, mud where the shells fell.
      const bare = hash(Math.floor(at / 3)) * 62 < churn || (kind === MUD && season)
      if (kind === WATER) return
      dot(c, x, top, bare ? MUDDY[1]! : grass)
      dot(c, x, top + 1, bare ? MUDDY[0]! : woven(at, top, 0.6) ? grass : shade)
      if (!bare) {
        dot(c, x, top + 2, woven(at, top, 0.5) ? shade : SOIL[0]!)
        if (hash(at * 3.7) < 0.3) dot(c, x, top - 1, tip)
        if (hash(at * 5.1) < 0.08) rect(c, x, top - 2, 1, 2, tip)
        // Blossom in spring, poppies in summer, leaves on the ground in autumn, and in winter it lies thick.
        const what = hash(at * 2.3)
        if (!season) {
          dot(c, x, top - 1, '#ffffff')
          if (what < 0.4) dot(c, x, top + 2, '#dbe8f2')
        } else if (what < [0, 0.1, 0.09, 0.14][season]!) dot(c, x, top - (season === 3 ? 0 : 2), [['#ff9fc0', '#ffffff', GOLD], [RED, RED, '#ffe27a'], ['#e0782b', '#b8452b', '#f0b03c']][season - 1]![Math.floor(at) % 3]!)
      }
    })
    // What people and time left in the ground
    for (let i = 0; i < 9; i++) {
      const x = 4 + Math.floor(hash(slot * 13 + i) * (TILE - 10)), y = up - edge + 24 + Math.floor(hash(slot * 17 + i * 3) * Math.max(10, low + edge - 34)), what = hash(slot * 19 + i * 7)
      if (what < 0.5) {
        rect(c, x, y, 3 + what * 4, 2, '#8a7466')
        rect(c, x, y, 2, 1, '#b09a86')
      } else if (what < 0.62) {
        rect(c, x, y, 5, 1, PAPER)
        for (const dx of [0, 4]) rect(c, x + dx, y - 1, 1, 3, PAPER)
      } else if (what < 0.68) {
        rect(c, x, y, 5, 4, '#e8dcc0')
        rect(c, x + 1, y + 1, 1, 1, INK)
        rect(c, x + 3, y + 1, 1, 1, INK)
        rect(c, x + 1, y + 4, 3, 1, '#e8dcc0')
      } else if (what < 0.72) rect(c, x, y, 2, 4, '#5fa07a')
    }
    if (!site && hash(slot * 41) < 0.4) for (let i = 0; i < 3; i++) line(c, 12 + i * 3, up - edge + deep + 3, 8 + i * 6, up - edge + deep + 10 + i * 3, SOIL[1]!)
    if (level > 2) this.rooms(c, level, up - edge + deep, slot, up + low)
    else if (level) {
      // Duckboards
      for (let x = 4; x < TILE - 4; x += 4) rect(c, x, up - edge + deep, 3, 1, BOARD[2]!)
      rect(c, 4, up - edge + deep + 1, TILE - 8, 1, BOARD[1]!)
    }
    if (kind === WATER || kind === MUD) {
      const wet = season ? ['#4f86a6', '#86bdd0'] : ['#b9d4e2', '#eef7fb']
      for (const [x, wide] of kind === WATER ? [[4, 56]] as const : [[6, 13], [27, 9], [43, 15]] as const) {
        if (deep) continue
        const y = tops[x + (wide >> 1)]!
        rect(c, x, y - (kind === WATER ? 3 : 0), wide, kind === WATER ? 6 : 2, wet[0]!)
        for (let i = 0; i < wide - 3; i += 7) rect(c, x + i + 1, y - (kind === WATER ? 3 : 0), 4, 1, wet[1]!)
      }
    }
    let back: HTMLCanvasElement | undefined
    if (deep > 1) {
      const wall = sheet(TILE, deep + 4)
      back = wall.canvas
      const b = wall.c
      rect(b, 2, 1, TILE - 4, deep + 3, SOIL[3]!)
      if (level < 2) weave(b, 2, 1, TILE - 4, deep + 2, SOIL[2]!, 0.4)
      else if (level < 4) for (let x = 2; x < TILE - 2; x += 5) {
        rect(b, x, 2, 4, deep + 2, x % 10 < 5 ? BOARD[1]! : '#56372a')
        rect(b, x, 2, 1, deep + 2, BOARD[0]!)
      }
      else {
        rect(b, 2, 1, TILE - 4, deep + 3, CONCRETE[1]!)
        rect(b, 2, 1, TILE - 4, 1, CONCRETE[2]!)
        for (let x = 6; x < TILE - 6; x += 12) rect(b, x, 4, 1, deep, '#4d5266')
        for (let x = 11; x < TILE - 6; x += 24) rect(b, x, 4, 3, 2, '#ffe27a')
      }
      // Ladders to go up
      for (const x of [14, 46]) if (level > 1) {
        rect(b, x, 0, 1, deep + 3, BOARD[2]!)
        rect(b, x + 4, 0, 1, deep + 3, BOARD[2]!)
        for (let y = 3; y < deep + 2; y += 3) rect(b, x, y, 5, 1, BOARD[2]!)
      }
    }
    this.chunks[slot] = { key, back, front: canvas }
    return true
  }
  /** Rooms under the trench: beds, a kitchen, shells. */
  private rooms(c: Ctx, level: number, floor: number, seed: number, low: number) {
    const hard = level > 3, frame = hard ? CONCRETE[0]! : BOARD[0]!
    rect(c, 2, floor, TILE - 4, hard ? 3 : 2, hard ? CONCRETE[2]! : BOARD[2]!)
    for (let row = 0; row < level - 2; row++) {
      const y = floor + 4 + row * 15, x = 7 + row * 2, wide = TILE - 14 - row * 4
      if (y + 14 > low) return
      rect(c, x - 2, y - 2, wide + 4, 16, frame)
      if (hard) rect(c, x - 2, y - 2, wide + 4, 1, CONCRETE[2]!)
      rect(c, x, y, wide, 12, '#2b2036')
      weave(c, x + 2, y + 1, wide - 4, 8, '#5b3f3c', 0.45)
      const half = x + (wide >> 1)
      rect(c, half - 1, y, 1, 3, INK)
      rect(c, half - 2, y + 3, 3, 3, '#ffe27a')
      weave(c, half - 7, y + 1, 13, 10, '#c98a4a', 0.3)
      rect(c, x, y + 11, wide, 1, BOARD[1]!)
      if ((row + seed) % 2) {
        for (const dy of [3, 8]) {
          rect(c, x + 2, y + dy, 13, 1, BOARD[2]!)
          rect(c, x + 3, y + dy - 2, 9, 2, '#8a9b6a')
          rect(c, x + 3, y + dy - 2, 2, 2, '#f4c59a')
        }
        rect(c, x + wide - 15, y + 7, 11, 1, BOARD[2]!)
        rect(c, x + wide - 14, y + 8, 1, 3, BOARD[2]!)
        rect(c, x + wide - 6, y + 8, 1, 3, BOARD[2]!)
        rect(c, x + wide - 11, y + 5, 2, 2, PAPER)
      } else {
        for (let i = 0; i < 4; i++) {
          rect(c, x + 2 + i * 4, y + 5, 3, 6, '#b98f3f')
          rect(c, x + 2 + i * 4, y + 4, 3, 1, GOLD)
        }
        rect(c, x + wide - 14, y + 5, 10, 6, '#4d5266')
        rect(c, x + wide - 12, y + 7, 4, 3, '#ff9a3c')
        rect(c, x + wide - 6, y, 2, 5, '#4d5266')
      }
    }
  }

  /** Sandbags, bunkers, wire and tunnels */
  private works(c: Ctx, now: number, places: number[]) {
    const { war } = this, mine = this.mine()
    for (const slot of places) {
      const trench = war.trenches[slot]
      if (!trench) continue
      const x = Math.round(this.middle(slot)), way = this.way(trench.side), top = -this.edge(slot)
      if (!trench.level) {
        poly(c, [x + way * 30, top + 1, x + way * 36, top - 6, x + way * 44, top + 1], MUDDY[1]!)
        line(c, x - way * 18, top + 2, x - way * 13, top - 10, BOARD[2]!)
        rect(c, x - way * 13 - 1, top - 13, 3, 4, '#a3afbf')
        continue
      }
      if (slot === war.front(trench.side) && slot !== war.home(trench.side)) put(c, pennant(trench.side, this.calm ? 0 : Math.floor(now / 190) % 4), x - way * 27, top, way)
      // The bags are on the side of the enemy, or still on the wrong side.
      const front = trench.turned > 50 ? way : -way, rows = 1 + Math.round(trench.whole / 34)
      if (trench.level < 4 || trench.turned < 50) put(c, war.season() ? bags(rows, slot) : snowy(bags(rows, slot)), x + front * 37, top + 1)
      else {
        const wide = trench.level > 4 ? 26 : 18, high = trench.level > 4 ? 15 : 10, left = x + (front > 0 ? 29 : -29 - wide)
        rect(c, left - 1, top - high - 1, wide + 2, high + 4, INK)
        rect(c, left, top - high, wide, high + 2, CONCRETE[0]!)
        rect(c, left, top - high, wide, 2, CONCRETE[2]!)
        rect(c, front > 0 ? left : left + wide - 3, top - high + 2, 3, high, CONCRETE[1]!)
        rect(c, left + 3, top - high + 4, wide - 6, 3, INK)
        rect(c, left + 4, top - high + 5, wide - 8, 1, '#ffb347')
        if (trench.level > 4) {
          blob(c, left + wide / 2, top - high, 8, 6, INK)
          blob(c, left + wide / 2, top - high, 7, 5, '#5d6880')
          rect(c, left + 2, top - high, wide - 4, 2, CONCRETE[2]!)
          line(c, left + wide / 2, top - high - 3, left + wide / 2 + front * 13, top - high - 4, '#a3afbf', 2)
        }
        if (trench.whole < 60) for (let i = 0; i < 5; i++) rect(c, left + hash(i + slot) * wide, top - hash(i * 3) * high, 2, 2, INK)
      }
      if (trench.wire > 8) for (let i = 0; i < Math.ceil(trench.wire / 25); i++) {
        const wx = x + way * (trench.level > 4 ? 64 : 54) + way * i * 8
        put(c, tangle(i), wx, -this.rise(wx) + 1)
      }
    }
    // Whoever digs a tunnel sees it, and so does whoever has heard it. A TV keeps the secret until then.
    for (const t of war.tunnels) {
      if (mine !== t.side && !t.heard) continue
      const a = this.middle(war.front(t.side)), b = this.middle(t.slot), done = 1 - t.left / MINE_TIME, x = a + (b - a) * Math.min(1, done * 1.15), y = 40 - this.edge(t.slot), left = Math.min(a, x), wide = Math.abs(x - a)
      rect(c, left, y - 5, wide, 11, INK)
      rect(c, left, y - 4, wide, 9, '#2b2036')
      for (let i = 0; i < wide; i += 9) {
        rect(c, left + i, y - 4, 2, 9, BOARD[0]!)
        rect(c, left + i, y - 4, 7, 1, BOARD[0]!)
      }
      if (done < 0.87) put(c, soldier({ side: t.side, kind: 3, steel: true, mask: false }, 'duck', 0, 1), x - Math.sign(b - a) * 6, y + 5, Math.sign(b - a))
      else {
        for (const dx of [-8, -3, 2]) {
          rect(c, x + dx, y - 2, 4, 7, RED)
          rect(c, x + dx, y, 4, 1, PAPER)
        }
        if (Math.sin(now / 90) > 0) put(c, spark(1), x + 8, y - 3)
      }
    }
  }

  /** Poppies, graves, burnt-out tanks and the men who just fell */
  private leftovers(c: Ctx, now: number, from: number, to: number) {
    const { war } = this
    for (let slot = 0; slot < war.slots; slot++) {
      const middle = this.middle(slot), count = Math.min(16, Math.floor(war.graves[slot]! / 3)), deep = this.depth(slot)
      if (middle < from - 40 || middle > to + 40 || war.kind[slot] === WATER) continue
      for (let i = 0; i < count; i++) {
        const dx = (hash(slot * 53 + i * 3.1) - 0.5) * 62, x = Math.round(middle + dx)
        if (deep && Math.abs(dx) < HALF + 14) continue
        const y = -Math.round(this.rise(x))
        if (i % 6 === 5) {
          put(c, grave(i % 2, i), x, y + 1)
          continue
        }
        rect(c, x, y - 3, 1, 4, '#4f7d3a')
        rect(c, x - 1, y - 5, 3, 2, RED)
        dot(c, x, y - 4, INK)
      }
    }
    for (const { x, kind, seed } of this.wrecks) if (x > from - 50 && x < to + 50) {
      const y = -this.rise(x) + 2
      put(c, wreck(kind, seed), x, y)
      if (!this.calm) this.puffs(c, x, y - 8, now, seed)
    }
    // Nobody can fetch them from between the lines. In a trench they are buried sooner.
    this.bodies = this.bodies.filter(({ tick, x }) => war.tick - tick < (this.feet(x).low ? 260 : 1500))
    for (const body of this.bodies) {
      const { x, side, steel, face, born, way, tick } = body, t = Math.min(1, (now - born) / 320), at = x - way * t * 10, old = war.tick - tick
      if (at < from - 20 || at > to + 20) continue
      const { y } = this.feet(at)
      if (t < 1 && !this.calm) {
        put(c, soldier({ side, kind: 0, steel, mask: false }, 'duck', 0, face), at, y - Math.sin(t * Math.PI) * 11, way)
        continue
      }
      const stage = old < 130 ? 0 : old < 420 ? 1 : old < 900 ? 2 : 3
      put(c, remains(side, steel, stage, face), at, y + 1 + Math.max(0, (old - 1380) / 40), way)
      // Flies
      if (stage === 1 && !this.calm) for (let i = 0; i < 3; i++) dot(c, at + Math.sin(now / 130 + i * 2 + x) * 6, y - 6 + Math.cos(now / 90 + i * 3) * 3, INK)
    }
  }
  /** Rats in every trench, more of them where there is something to eat, and crows. */
  private vermin(c: Ctx, now: number, from: number, to: number) {
    const { war } = this, months = war.tick / MONTH, time = this.calm ? 4000 : now
    if (months > 5) for (let slot = 1; slot < war.slots - 1; slot++) {
      const trench = war.trenches[slot], middle = this.middle(slot)
      if (!trench?.level || middle < from - 40 || middle > to + 40) continue
      for (let i = 0; i < Math.min(3, 1 + Math.floor(months / 30)); i++) this.scurry(c, middle, 26, time, slot * 7 + i)
    }
    for (const [i, body] of this.bodies.entries()) {
      const old = war.tick - body.tick
      if (old < 90 || old > 900 || body.x < from - 20 || body.x > to + 20) continue
      if (i % 4 === 0) this.scurry(c, body.x - body.way * 10, 9, time, i)
      else if (i % 9 === 1) put(c, crow(Math.floor(time / 420 + i), true), body.x - body.way * 8, this.feet(body.x - body.way * 8).y - 3, i % 2 ? 1 : -1)
    }
    this.birds = this.birds.filter(({ born }) => now - born < 5200)
    for (const { x, born, way, high } of this.birds) {
      const t = (now - born) / 5200
      if (t > 0) put(c, crow(Math.floor(now / 90), false), x + way * t * 190, -this.rise(x) - Math.sin(Math.min(1, t * 1.6) * 1.57) * high, way)
    }
  }
  /** Runs, stops, sniffs, and runs back. */
  private scurry(c: Ctx, x: number, far: number, time: number, seed: number) {
    const long = 2600 + hash(seed) * 2400, beat = time / long + hash(seed + 3), turn = Math.floor(beat), t = Math.min(1, (beat - turn) * 2.6), a = hash(turn * 3 + seed) * 2 - 1, b = hash(turn * 3 + 3 + seed) * 2 - 1, at = x + (a + (b - a) * t) * far
    put(c, rat(Math.floor(time / 70), t >= 1), at, this.feet(at).y + 1, b > a ? 1 : -1)
  }

  private armies(c: Ctx, now: number, part: number, from: number, to: number, low: boolean) {
    const { war } = this, crowded = war.crew(0) > 1 || war.crew(1) > 1, beat = this.calm ? 0 : now
    for (const s of war.squads) {
      const x = this.px(s.was + (s.x - s.was) * part)
      if (x < from - 70 || x > to + 70) continue
      this.squad(c, s, x, beat, now, low)
      if (crowded && !low && s.owner === this.me) {
        const y = this.feet(x, true).y - (KINDS[s.kind]!.machine ? 32 : 26)
        rect(c, x - 3, y, 7, 2, INK)
        rect(c, x - 2, y, 5, 1, GOLD)
        rect(c, x - 1, y + 1, 3, 1, GOLD)
        rect(c, x, y + 2, 1, 1, GOLD)
      }
    }
  }
  private squad(c: Ctx, s: Squad, x: number, beat: number, now: number, low: boolean) {
    const { war } = this, kind = KINDS[s.kind]!, way = this.way(s.side), moving = Math.abs(s.x - s.was) > 0.4, fired = war.tick - s.shot < 3 && !war.truce
    const army = war.armies[s.side]!, gassed = war.clouds.some(cloud => Math.abs(cloud.x - s.x) < 90), hit = now - (this.health.get(s.id)?.hit ?? -1e9) < 80 && !this.calm
    const show = (made: Picture, at: number, y: number) => put(c, hit && (kind.machine || hash(at) < 0.35) ? flash(made) : made, at, y, way)
    if (kind.machine) {
      if (low) return
      const turn = Math.floor(s.x * 0.5 * (s.side ? -1 : 1)), kick = fired && war.tick % 6 < 2 ? 1 : 0, big = s.kind === LANDSHIP, { y } = this.feet(x, true)
      show(tank(s.kind, s.side, turn, kick, s.stuck > 0), x, y + (s.stuck ? 3 : 1) - (moving && !this.calm ? Math.floor(beat / 120) % 2 : 0))
      if (s.stuck || (moving && big)) this.puffs(c, x - way * (big ? 28 : 14), y - (big ? 52 : 18), now * 1.6, s.id)
      const hurt = s.men / war.strength(s.side, s.kind), wide = big ? 50 : 22
      if (hurt < 0.98) {
        const top = y - (big ? 66 : 29)
        rect(c, x - wide / 2 - 1, top - 1, wide + 2, 4, INK)
        rect(c, x - wide / 2, top, Math.round(wide * hurt), 2, hurt > 0.4 ? '#7fc25a' : RED)
      }
      return
    }
    const inside = war.inTrench(s), look: Look = { side: s.side, kind: s.kind, steel: army.ideas[HELMETS]!, mask: gassed && army.ideas[MASKS]! }
    const pose: Pose = war.truce && inside ? (s.id % 3 ? 'stand' : 'cheer') : s.pin && s.task !== CHARGING ? 'duck' : s.caught ? 'crawl' : s.melee ? 'stab' : s.task === CHARGING ? 'run' : moving ? 'walk' : inside ? 'aim' : 'stand'
    const step = Math.floor(beat / (pose === 'run' ? 85 : 140)), count = Math.ceil(s.men)
    /** One of them, if he is in this layer. */
    const one = (made: Picture, dx: number, dy: number) => {
      const at = x + dx * way, feet = this.feet(at)
      if (feet.low !== low) return
      show(made, at, feet.y + dy)
      return { at, y: feet.y + dy }
    }
    const shooting = fired && !s.pin && Math.floor(now / 60 + s.id * 3) % 3 === 0
    if (s.kind === HORSE) {
      for (let i = 0; i < count; i++) {
        const at = x + (i - (count - 1) / 2) * 13 * way, feet = this.feet(at, true), jump = this.feet(at).low && !this.calm ? 7 : 0
        if (!low) show(horse(s.side, step * 1.4 + i, i, pose === 'aim' || pose === 'stand' || pose === 'cheer'), at, feet.y + i % 2 * 2 - jump)
      }
      return
    }
    if (s.kind === GUNNERS || s.kind === FIELDGUN) {
      const set = s.task === HOLDING
      for (let i = Math.min(3, count) - 1; i >= 0; i--) one(soldier(look, war.truce ? pose : set ? i || s.pin ? 'duck' : 'stand' : pose, step + i, s.id + i), -7 - i * 6, 0)
      if (!set) return void one(s.kind === GUNNERS ? gun(0) : cannon(s.side, 0), 6, 0)
      // The gun itself stands on the edge.
      const made = s.kind === GUNNERS ? gun(shooting ? 1 + war.tick % 2 : 0) : cannon(s.side, fired && war.tick % 5 < 2 ? 1 : 0), spot = one(made, 4, inside ? -3 : 0)
      if (spot && shooting && s.kind === GUNNERS) {
        this.tracer(c, s, spot.at + way * 14, spot.y - 8)
        this.lights.push({ x: spot.at + way * 16, y: spot.y - 8, r: 20, ink: GOLD })
      }
      return
    }
    // In a trench they stand close, in the open they spread out, in two rows.
    const room = inside ? 4.2 : pose === 'run' || pose === 'crawl' ? 8 : 6
    for (const row of [1, 0]) for (let i = row; i < count; i += 2) {
      const own = hash(s.id * 7 + i) * 3, aims = pose === 'aim' && (i + s.id) % 3 === 0 ? 'stand' : pose
      const spot = one(soldier(look, aims, step + i + s.id, s.id + i), -(i - (count - 1) / 2) * room + own - 1.5, row * -1)
      if (spot && shooting && aims === 'aim' && i === (s.id + Math.floor(now / 180)) % Math.max(1, count)) {
        put(c, spark(0), spot.at + way * 13, spot.y - 10, way)
        this.lights.push({ x: spot.at + way * 14, y: spot.y - 10, r: 15, ink: GOLD })
      }
    }
  }
  private tracer(c: Ctx, s: Squad, x: number, y: number) {
    const foe = this.war.squads.find(other => other.id === s.foe)
    if (!foe) return
    const fx = this.px(foe.x), fy = this.feet(fx).y - 8
    for (let i = 0; i < 3; i++) {
      const a = (i + Math.random()) / 3.2
      line(c, x + (fx - x) * a, y + (fy - y) * a, x + (fx - x) * (a + 0.06), y + (fy - y) * (a + 0.06), GOLD)
    }
  }

  /** Christmas: a tree, a ball, men from both sides, and him. */
  private party(c: Ctx, now: number) {
    const { war } = this
    if (!war.truce) return
    const t = 1 - war.truce / TRUCE, out = Math.min(1, t * 5, (1 - t) * 6), middle = (this.middle(war.front(0)) + this.middle(war.front(1))) / 2, beat = this.calm ? 0 : now
    put(c, fir(Math.floor(beat / 300) % 3), middle, -this.rise(middle) + 1)
    for (const side of [0, 1]) for (let i = 0; i < 6; i++) {
      const way = this.way(side), x = middle - way * (17 + i * 11 + (1 - out) * 90), hop = Math.abs(Math.sin(beat / 170 + i * 1.3 + side)) * 2
      put(c, soldier({ side, kind: 0, steel: war.armies[side]!.ideas[HELMETS]!, mask: false }, out < 1 ? 'walk' : i % 2 ? 'cheer' : 'stand', Math.floor(beat / 130) + i, i), x, -this.rise(x) - hop, way)
    }
    const x = middle + Math.sin(beat / 430) * 34, y = -this.rise(x) - 3 - Math.abs(Math.sin(beat / 215)) * 18
    blob(c, x, y, 3, 3, INK)
    blob(c, x, y, 2, 2, PAPER)
  }
  private santa(c: Ctx, now: number, from: number, bw: number, ground: number) {
    const { war } = this, gone = (at: Gift) => now - at.born > 9000
    this.gifts = this.gifts.filter(g => !gone(g))
    for (const { x, born, seed } of this.gifts) {
      const t = Math.min(1, Math.max(0, (now - born) / 2200)), { y } = this.feet(x)
      if (now >= born) put(c, present(seed, t < 1), x + (this.calm ? 0 : Math.sin(now / 400 + seed) * 3 * (1 - t)), y - (1 - t) * 92)
    }
    if (!war.truce) return
    const t = 1 - war.truce / TRUCE, x = from - 120 + t * (bw + 250), y = -Math.min(104, ground - 30) + (this.calm ? 0 : Math.round(Math.sin(now / 500) * 4)), step = this.calm ? 0 : Math.floor(now / 140)
    for (let i = 0; i < 4; i++) {
      const dx = 42 + i * 24, dy = -i * 2 + (this.calm ? 0 : Math.round(Math.sin(now / 240 + i)))
      line(c, x + dx - 22, y + dy - 7, x + dx - 9, y + dy - 8, GOLD)
      put(c, reindeer(step + i, i === 3), x + dx, y + dy)
    }
    put(c, sleigh(), x, y)
    for (let i = 0; i < 16; i++) {
      const age = (now / 900 + i / 16) % 1
      dot(c, x - 22 - age * 60, y - 4 + Math.sin(i * 4) * 6 + age * 10, i % 2 ? GOLD : PAPER)
    }
  }

  /** What burns, shines or has its light on when it is dark */
  private night(c: Ctx, now: number, from: number, bw: number, ground: number, much: number) {
    const { war } = this, beat = this.calm ? 0 : Math.floor(now / 120)
    if (much < 0.4) return
    for (let slot = 0; slot < war.slots; slot++) {
      const x = this.middle(slot), y = -this.edge(slot), site = war.sites[slot], level = war.trenches[slot]?.level ?? 0
      if (x < from - 50 || x > from + bw + 50) continue
      if (site?.level || slot === war.home(0) || slot === war.home(1)) this.lights.push({ x, y: y - 10, r: 24 + (site?.level ?? 5) * 2, ink: '#ffc35a' })
      if (level > 2) for (let row = 0; row < level - 2; row++) this.lights.push({ x, y: y + this.depth(slot) + 9 + row * 15, r: 13, ink: '#ffb04a' })
      else if (level) this.lights.push({ x: x + (slot % 2 ? 9 : -9), y: y + 3, r: 11 + (beat + slot) % 2, ink: '#ff9a3c' })
    }
    for (const { x } of this.wrecks) if (!this.calm) this.lights.push({ x, y: -this.rise(x) - 6, r: 12 + beat % 3, ink: '#ff7a2b' })
    // Star shells hang over no man's land, so nobody can sneak up.
    if (!war.truce && war.tick > 4 * MONTH) for (let i = 0; i < 2; i++) {
      const turn = now / 7000 + i * 0.5, t = this.calm ? 0.4 : turn % 1, a = this.middle(war.front(0)), b = this.middle(war.front(1)), x = a + (b - a) * (0.15 + hash(Math.floor(turn) + i * 9) * 0.7) + this.breeze() * t * 12, y = -Math.min(120, ground - 12) + t * 74
      if (t > 0.9) continue
      this.lights.push({ x, y, r: 66, ink: '#c3d2ff' })
      rect(c, x - 3, y - 7, 7, 2, PAPER)
      line(c, x - 3, y - 5, x, y, '#a3afbf')
      line(c, x + 3, y - 5, x, y, '#a3afbf')
      rect(c, x - 1, y, 3, 3, '#ffffff')
      if (!this.calm && Math.random() < 0.3) this.bit(x, y + 2, (Math.random() - 0.5) * 8, 4, PAPER, 700, 1, 12, true)
    }
    // Searchlights look for the airship.
    for (const ship of war.ships) {
      const foe = 1 - ship.side, sx = this.middle(war.front(foe)) - this.way(foe) * 40, sy = -this.rise(sx) - 6, x = this.px(ship.x), y = -Math.min(112, ground - 26)
      if (Math.abs(x - sx) < 260) fan(c, sx, sy, x + Math.sin(now / 800) * 20, y, '#e8f0ff', 0.28)
    }
    c.globalCompositeOperation = 'lighter'
    for (const { x, y, r, ink } of this.lights) {
      c.globalAlpha = 0.5 * much
      glow(c, x, y, r, ink)
    }
    c.globalAlpha = 1
    c.globalCompositeOperation = 'source-over'
  }
  /** What is in the air: dirt, fire, gas, planes and airships */
  private air(c: Ctx, now: number, part: number, from: number, bw: number, ground: number) {
    const { war } = this
    for (const cloud of war.clouds) {
      const x = this.px(cloud.x + war.wind * 11 / RATE * part), full = Math.min(1, cloud.left / 80)
      for (let i = 0; i < 11; i++) {
        const dx = (i - 5) * 9 + Math.sin(now / 700 + i * 2) * 4, at = x + dx, r = (7 + hash(i) * 6) * full
        fog(c, at, -this.rise(at) - 4 - hash(i + 3) * 12, r, i % 2 ? '#cdd63c' : '#9fb02c')
      }
    }
    this.beams = this.beams.filter(({ born }) => now - born < 900)
    for (const { x, y, born, ink } of this.beams) {
      const t = (now - born) / 900, wide = Math.round(26 * (1 - t))
      for (const [half, part] of [[wide, 0.25], [wide * 0.6, 0.5], [wide * 0.25, 0.9]] as const) weave(c, x - half, y - 130, half * 2, 130, half < 8 ? PAPER : ink, part * (1 - t * 0.5))
    }
    this.booms = this.booms.filter(({ born }) => now - born < 1250)
    for (const { x, y, born, size } of this.booms) {
      const t = (now - born) / 1250
      if (t < 0) {
        // The shell on its way down
        if (t > -0.07 && !this.calm) line(c, x + t * 420, y + t * 1500, x + t * 420 - 3, y + t * 1500 - 12, PAPER)
        continue
      }
      // It lights up everything around it.
      if (t < 0.16 && !this.calm) glow(c, x, y, size * (4.2 - t * 9), '#ffb84a')
      if (t < 0.05) {
        blob(c, x, y, size * 1.15, size * 1.15, '#ffffff')
        for (let i = 0; i < 7; i++) line(c, x, y, x + Math.cos(i * 0.9 + size) * size * 2.1, y - Math.abs(Math.sin(i * 0.9 + size)) * size * 2.1, PAPER)
      } else if (t < 0.17) {
        const grow = 1.1 + t
        blob(c, x, y, size * 1.3 * grow, size * 1.3 * grow, '#e5532b')
        blob(c, x, y - 1, size * 1.1 * grow, size * 1.1 * grow, '#ff9a2b')
        blob(c, x, y - 1, size * 0.85, size * 0.85, GOLD)
        blob(c, x, y, size * 0.5, size * 0.5, PAPER)
      } else for (let i = 0; i < 8; i++) {
        const age = (t - 0.17) / 0.83, out = (hash(i * 3 + size) - 0.5) * size * 2.4, r = size * (0.7 + hash(i) * 0.35) * (1 - age * 0.9), sx = x + out * (0.6 + age * 0.7) + this.breeze() * age * 7, sy = y - hash(i + 2) * size - age * size * 2.4
        blob(c, sx, sy, r, r, age < 0.1 ? '#e5532b' : age < 0.24 ? '#7a3c3a' : SMOKY[i % 2]!)
        if (age > 0.1) blob(c, sx + r * 0.2, sy - r * 0.35, r * 0.6, r * 0.5, age < 0.2 ? '#ff9a2b' : SMOKY[1 + i % 2]!)
      }
    }
    this.rings = this.rings.filter(({ born, life }) => now - born < life)
    for (const { x, y, born, far, ink, life } of this.rings) {
      const t = (now - born) / life
      if (t < 0) continue
      const r = far * Math.sqrt(t), count = Math.ceil(r * 5), part = 1 - t
      for (let i = 0; i < count; i++) {
        const a = i / count * 6.283, px = Math.round(x + Math.cos(a) * r), py = Math.round(y + Math.sin(a) * r * 0.62)
        if (woven(px, py, part + 0.15)) rect(c, px, py, t < 0.45 ? 2 : 1, t < 0.45 ? 2 : 1, ink)
      }
    }
    this.bits = this.bits.filter(({ born, life }) => now - born < life)
    for (const { x, y, vx, vy, size, born, life, ink, pull, glows } of this.bits) {
      const t = (now - born) / 1000, age = (now - born) / life, at = x + vx * t, fall = vy * t + pull * t * t
      if (age < 0) continue
      const down = y + fall, floor = -this.rise(at)
      // What came down stays down for a moment.
      const lies = down > floor + 1 && vy + 2 * pull * t > 0 && pull > 0
      if (lies && (glows || down > floor + 26)) continue
      const left = age > 0.7 ? Math.max(1, size - 1) : size
      rect(c, at, lies && !this.feet(at).low ? floor : down, left, left, glows ? COOLING[Math.min(5, Math.floor(age * 6))]! : ink)
    }
    const top = Math.min(78, ground - 24)
    for (const p of war.planes) {
      const x = this.px(p.was + (p.x - p.was) * part), way = this.way(p.side), y = -top - (this.calm ? 0 : Math.round(Math.sin(now / 300) * 2))
      put(c, plane(p.side, Math.floor(now / 40)), x, y, way)
      if (war.tick % 2) for (let i = 0; i < 4; i++) rect(c, x + way * (8 + i * 6), y + 10 + i * 13, 1, 5, GOLD)
    }
    for (const s of war.ships) {
      const x = this.px(s.was + (s.x - s.was) * part), y = -Math.min(112, ground - 26) + (this.calm ? 0 : Math.round(Math.sin(now / 900) * 2))
      put(c, airship(s.side, 0), x, y, this.way(s.side))
      if (s.bombs < 7 && s.bombs > 0) for (let i = 0; i < 2; i++) {
        const fall = (now / 700 + i / 2) % 1
        rect(c, x, y + 22 + fall * fall * (-y - 24), 2, 4, INK)
      }
    }
    this.burning = this.burning.filter(({ born }) => now - born < 4200)
    for (const { x, side, born, way } of this.burning) {
      const t = (now - born) / 4200, at = x + way * t * 46, high = -Math.min(112, ground - 26), y = high + t * t * (-this.rise(at) - 8 - high)
      put(c, airship(side, 1 + Math.floor(now / 110) % 3), at, y, way)
      if (!this.calm && Math.random() < 0.5) this.bit(at + (Math.random() - 0.5) * 80, y, 0, -20 - Math.random() * 30, GOLD, 1100, 2, -6, true)
      if (t > 0.97 && this.booms.length < 30) this.booms.push({ x: at + (Math.random() - 0.5) * 70, y: y + 8, born: now, size: 13 })
    }
    this.santa(c, now, from, bw, ground)
    this.visitor(c, now, from, bw, ground)
  }
  /** Flies in, watches with popcorn, takes a rat along as a souvenir, and leaves. */
  private visitor(c: Ctx, now: number, from: number, bw: number, ground: number) {
    const { guest } = this
    if (!guest) return
    const t = (now - guest.born) / 1000, { way } = guest, beat = Math.floor(now / 160)
    if (t > 13) return void (this.guest = undefined)
    const ease = (v: number) => 1 - (1 - Math.min(1, v)) ** 3, start = way > 0 ? -60 : bw + 60, stop = bw * 0.5 + Math.sin(t * 0.7) * 26, leaves = Math.max(0, t - 11.4)
    const x = from + start + (stop - start) * ease(t / 1.6) + way * leaves ** 3 * 260, y = -Math.min(98, ground - 30) + Math.sin(t * 2.4) * 4 - leaves ** 3 * 60, lift = (t - 9) / 2.2
    if (lift > 0 && lift < 1) {
      const floor = -this.rise(x)
      fan(c, x, y + 5, x, floor, '#b9ffb0', 0.4)
      put(c, rat(beat, false), x + Math.sin(t * 9) * 2, floor - (floor - y - 10) * Math.max(0, lift - 0.2) / 0.8)
    }
    glow(c, x, y + 6, 26, '#9dff8a')
    put(c, saucer(leaves ? 0 : beat, [-1, 0, 1, 0][Math.floor(t * 1.3) % 4]!), x, y)
  }

  private marks(c: Ctx, now: number, chosen: number, hint: number, aim: number) {
    if (this.me < 0) return
    const corners = (slot: number, ink: string, wide: number) => {
      const x = Math.round(this.middle(slot)), y = -this.edge(slot), top = y - 12, low = y + 20
      for (const [cx, sx] of [[x - wide, 1], [x + wide - 1, -1]] as const) for (const [cy, sy] of [[top, 1], [low, -1]] as const) {
        for (const [grow, paint] of [[1, INK], [0, ink]] as const) {
          rect(c, Math.min(cx, cx + sx * 6) - grow, cy - grow, 7 + grow * 2, 1 + grow * 2, paint)
          rect(c, cx - grow, Math.min(cy, cy + sy * 6) - grow, 1 + grow * 2, 7 + grow * 2, paint)
        }
      }
    }
    if (hint >= 0) corners(hint, PAPER, 30 - (this.calm ? 0 : Math.floor(now / 400) % 2))
    if (aim >= 0) {
      const x = Math.round(this.middle(aim)), y = -this.edge(aim) - 36 + (this.calm ? 0 : Math.round(Math.sin(now / 260) * 2))
      for (let i = 0; i < 6; i++) rect(c, x - 6 + i, y + i, 13 - i * 2, 1, INK)
      for (let i = 0; i < 5; i++) rect(c, x - 4 + i, y + 1 + i, 9 - i * 2, 1, i < 1 ? '#ff8a7a' : RED)
      rect(c, x - 2, y - 5, 5, 6, INK)
      rect(c, x - 1, y - 4, 3, 5, RED)
    }
    if (chosen >= 0) corners(chosen, GOLD, 32)
  }
  private numbers(c: Ctx, now: number) {
    this.tallies = this.tallies.filter(({ born }) => now - born < 750)
    for (const { x, y, value, born, ours } of this.tallies) {
      const t = (now - born) / 750, made = figures(value, ours ? '#ff9b8a' : value > 40 ? GOLD : '#ffffff')
      put(c, made, x - made.canvas.width / 2, y - (this.calm ? 0 : Math.round(Math.sin(Math.min(1, t * 2.2) * Math.PI / 2) * 9)))
    }
  }
  private weather(c: Ctx, now: number, bw: number, bh: number, season: number, month: number) {
    if (this.calm) return
    const push = this.war.wind * (this.flip ? -1 : 1)
    if (!season) for (let i = 0; i < 90; i++) {
      const speed = 0.008 + hash(i + 3) * 0.016, x = hash(i + 60) * bw + Math.sin(now / 900 + i) * 6 + push * now * speed * 0.4
      rect(c, (x % bw + bw) % bw, (hash(i) * bh + now * speed) % bh, i % 5 ? 1 : 2, i % 5 ? 1 : 2, PAPER)
    } else if (season === 3 && hash(Math.floor(month) + Math.floor(this.war.tick / MONTH / 12) * 12) < 0.55) for (let i = 0; i < 80; i++) {
      const speed = 0.16 + hash(i + 3) * 0.06, y = (hash(i) * bh + now * speed) % bh, x = hash(i + 60) * bw + push * y * 0.2
      rect(c, (x % bw + bw) % bw, y, 1, 4, '#b6c3dc')
      // Now and then it is not the guns.
      const storm = Math.floor(now / 2600), flash = now - storm * 2600
      if (!i && hash(storm) < 0.16 && flash < 240) {
        if (flash < 60) weave(c, 0, 0, bw, bh, '#dfe9ff', 0.4)
        let lx = hash(storm + 7) * bw
        for (let ly = 0; ly < bh * 0.55; ly += 5) {
          const nx = lx + (hash(storm + ly) - 0.5) * 12
          line(c, lx, ly, nx, ly + 5, '#ffffff', flash < 120 ? 2 : 1)
          lx = nx
        }
      }
    }
  }

  /** What the wind carries: petals, seeds, leaves, and ash once everything burns */
  private drift(c: Ctx, now: number, bw: number, bh: number, season: number) {
    if (this.calm || !season) return
    const burnt = this.war.tick > 20 * MONTH, inks = [[], ['#ffd3de', '#ffffff'], ['#fff2b0', '#ffffff'], ['#e0782b', '#b8452b', '#f0b03c']][season]!
    for (let i = 0; i < 34; i++) {
      const speed = 0.006 + hash(i + 3) * 0.012, x = hash(i + 60) * bw + this.breeze() * now * speed * 1.2 + Math.sin(now / 700 + i) * 9 + now * speed * 0.3, y = (hash(i) * bh + now * speed * (season === 2 ? -0.3 : 0.7)) % bh
      rect(c, (x % bw + bw) % bw, (y + bh) % bh, season === 3 && i % 2 ? 2 : 1, 1, burnt && i % 3 === 0 ? i % 2 ? '#ff8a3c' : '#8a7d8c' : inks[i % inks.length]!)
    }
    if (now - this.glare < 90) weave(c, 0, 0, bw, bh, '#fff2c0', 0.5)
  }

  private wordsUp(now: number, left: number, ground: number) {
    const { main: c, size } = this, tall = Math.max(Math.round(17 * this.ratio), size * 8)
    this.words = this.words.filter(({ born }) => now - born < 1900)
    c.textAlign = 'center'
    c.font = `700 ${tall}px "Pixelify Sans", "Dela Gothic One", monospace`
    for (const [i, { x, text, born, ink }] of this.words.entries()) {
      const t = (now - born) / 1900, sx = Math.round((x - left) * size), sy = Math.round((ground - 52) * size - (this.calm ? 0 : Math.min(1, t * 4) * 12 * this.ratio) - i % 3 * tall)
      c.globalAlpha = Math.min(1, (1 - t) * 4)
      c.fillStyle = INK
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 2], [-1, 1]] as const) c.fillText(text, sx + dx * size, sy + dy * size)
      c.fillStyle = ink
      c.fillText(text, sx, sy)
    }
    c.globalAlpha = 1
  }
  /** Between two scenes of the storyteller the picture falls apart in squares and comes back. */
  private dissolve(now: number, tall: number) {
    const t = (now - this.wipe) / 420
    if (t > 1 || t < 0) return
    const { main: c } = this, block = this.size * 8
    c.fillStyle = INK
    for (let y = 0; y * block < tall; y++) for (let x = 0; x * block < this.wide; x++) if (woven(x, y, 1 - t)) c.fillRect(x * block, y * block, block, block)
  }

  /** The whole front in a strip: trenches, who is in them, what is built, and the part you are looking at. */
  private bar(top: number) {
    const { war, main } = this, unit = Math.max(1, Math.round(this.ratio * 2)), bw = Math.ceil(this.wide / unit), bh = Math.ceil((this.high - top) / unit)
    if (this.map.canvas.width !== bw || this.map.canvas.height !== bh) this.map = sheet(bw, bh)
    const { c } = this.map, each = bw / war.slots, at = (x: number) => x / this.long * bw
    rect(c, 0, 0, bw, bh, '#1f1831')
    rect(c, 0, 0, bw, 1, '#4a3f6b')
    for (const side of [0, 1]) {
      const a = this.px(spot(war.home(side)) - (side ? -GAP / 2 : GAP / 2)), b = this.px(spot(war.front(side)) + (side ? -GAP / 2 : GAP / 2))
      if (war.trenches[war.home(side)]!.side !== side) continue
      rect(c, at(Math.min(a, b)), bh - 5, at(Math.abs(b - a)), 4, COATS[side]![2])
      weave(c, at(Math.min(a, b)), bh - 5, at(Math.abs(b - a)), 1, COATS[side]![0], 0.5)
    }
    for (let slot = 0; slot < war.slots; slot++) {
      const x = Math.round(at(this.middle(slot))), trench = war.trenches[slot], site = war.sites[slot]
      if (slot === war.home(0) || slot === war.home(1)) {
        const [coat] = COATS[trench!.side]!
        rect(c, x - 3, bh - 11, 7, 7, '#cdbf9f')
        rect(c, x, bh - 15, 1, 5, PAPER)
        rect(c, x + 1, bh - 15, 3, 2, coat)
        continue
      }
      if (site) {
        const high = 2 + site.level * 2
        rect(c, x - 2, bh - 5 - high, 4, high, site.work && !site.level ? '#7c4f30' : '#d9c79d')
        rect(c, x - 2, bh - 5 - high, 4, 1, GOLD)
      }
      if (!trench) continue
      const men = war.squads.reduce((sum, s) => sum + Number(s.side === trench.side && s.post === slot && s.task !== CHARGING), 0)
      rect(c, x - each * 0.3, bh - 5, each * 0.6, 3, trench.level ? COATS[trench.side]![0] : '#7c4f30')
      if (trench.level) for (let i = 0; i < Math.min(5, Math.ceil(men / 2)); i++) rect(c, x - each * 0.3 + i * 2, bh - 7, 1, 2, COATS[trench.side]![1])
      if (trench.wire > 8) weave(c, x + this.way(trench.side) * each * 0.42 - 1, bh - 9, 2, 5, PAPER, 0.5)
    }
    for (const s of war.squads) if (s.task === CHARGING) rect(c, at(this.px(s.x)), bh - 9, 1, 3, GOLD)
    else if (s.task === MARCHING && s.side === this.mine()) dot(c, at(this.px(s.x)), bh - 6, PAPER)
    const half = this.wide / 2 / this.size, a = Math.max(0, at(this.x - half)), b = Math.min(bw, at(this.x + half))
    if (b - a < bw - 1) for (const [x, y, w, h] of [[a, 1, b - a, 1], [a, bh - 1, b - a, 1], [a, 1, 1, bh - 1], [b - 1, 1, 1, bh - 1]] as const) rect(c, x, y, w, h, GOLD)
    main.drawImage(this.map.canvas, 0, top, bw * unit, bh * unit)
  }
}

const tangle = (i: number) => picture(`wire${i % 3}`, [6, 12, 6, 1], (c) => {
  line(c, -3, 0, 2, -8, '#6b4a34')
  line(c, 2, 0, -3, -8, '#6b4a34')
  for (let x = -5; x < 6; x++) {
    dot(c, x, -4 + Math.round(Math.sin(x * 1.5 + i) * 3), '#a3afbf')
    if (x % 3 === 0) dot(c, x, -6 + Math.round(Math.cos(x + i) * 2), '#d9e2ea')
  }
}, true)
/** See-through, the pixel way: every other one. */
const fog = (c: Ctx, x: number, y: number, r: number, ink: string) => {
  const size = Math.round(r)
  if (size > 0) put(c, picture(`fog${size}${ink}`, [size * 2, size + 1, size * 2, size + 1], (c) => {
    for (let dy = -size; dy < size; dy++) for (let dx = -size * 2; dx < size * 2; dx++) if (dx * dx / 2 + dy * dy < size * size && woven(dx + 64, dy + 64, 0.62)) rect(c, dx, dy, 1, 1, ink)
  }, true), x, y)
}
/** Light: dense in the middle, a few pixels at the edge */
function glow(c: Ctx, x: number, y: number, r: number, ink: string) {
  const size = Math.round(r / 2) * 2
  if (size > 1) put(c, picture(`glow${size}${ink}`, [size, size, size, size], (c) => {
    for (let dy = -size; dy < size; dy++) for (let dx = -size; dx < size; dx++) {
      const far = Math.sqrt(dx * dx + dy * dy) / size
      if (far < 1 && woven(dx + 128, dy + 128, (1 - far) * (1 - far) * 1.15)) rect(c, dx, dy, 1, 1, ink)
    }
  }, true), x, y)
}
const cloud = (i: number, look: number) => picture(`cloud${i}${look}`, [34, 16, 34, 6], (c) => {
  const [light, mid, dark] = look === 4 ? ['#4b62a0', '#3a4f8b', '#2b3c72'] : look > 4 ? ['#ffc98a', '#e88a68', '#a84e63'] : look ? ['#ffffff', '#e5f0ea', '#a9cbd0'] : ['#f6f7f4', '#d3dde4', '#93a7bd']
  const parts = [[-18, 0, 11, 5], [-6, -4, 12, 8], [8, -2, 13, 7], [20, 1, 10, 4]].map(([x, y, w, h], k) => [x!, y!, w! * (0.7 + hash(i * 5 + k) * 0.5), h! * (0.7 + hash(i * 7 + k) * 0.5)] as const)
  for (const [x, y, w, h] of parts) blob(c, x, y + 2, w, h, dark!)
  for (const [x, y, w, h] of parts) blob(c, x, y, w, h, mid!)
  for (const [x, y, w, h] of parts) blob(c, x + 1, y - 2, w - 2, h - 2, light!)
  c.clearRect(-36, 4, 72, 4)
}, true)
/** A row of hills that fits onto itself, with what stands on it: 0 is the furthest. */
function makeHills(row: number, look: number, burnt: boolean) {
  const wide = 512, high = [70, 62, 52][row]!, { canvas, c } = sheet(wide, high), inks = HILLS[look]!, main = inks[row]!, light = row ? inks[row - 1]! : inks[3]
  const turn = Math.PI * 2 / wide, top = (x: number) => Math.round([26, 30, 30][row]! - Math.sin(x * turn * [2, 3, 5][row]! + row) * [11, 7, 3][row]! - Math.sin(x * turn * [5, 7, 11][row]! + row * 2) * [5, 3, 2][row]!)
  for (let i = 0; i < [9, 15, 26][row]!; i++) {
    const x = Math.round(hash(i + row * 40) * wide), y = top(x) + 2, what = hash(i * 3 + row * 11)
    if (row === 1 && what < 0.16) {
      // A church, and after a few years what is left of it
      rect(c, x - 3, y - 15, 6, 16, main)
      if (!burnt) poly(c, [x - 4, y - 15, x, y - 25, x + 4, y - 15], main)
      else rect(c, x - 3, y - 18, 2, 4, main)
      rect(c, x + 3, y - 7, 13, 8, main)
      rect(c, x - 1, y - 12, 2, 3, light)
    } else if (row === 1 && what < 0.34) for (let k = 0; k < 3; k++) {
      rect(c, x + k * 8, y - 6 - k % 2 * 2, 7, 9, main)
      if (!burnt) poly(c, [x + k * 8 - 1, y - 5 - k % 2 * 2, x + k * 8 + 3, y - 10 - k % 2 * 2, x + k * 8 + 8, y - 5 - k % 2 * 2], main)
      rect(c, x + k * 8 + 2, y - 4, 2, 2, light)
    } else if (row === 1 && what < 0.42) {
      poly(c, [x - 4, y, x - 2, y - 13, x + 2, y - 13, x + 4, y], main)
      for (const [dx, dy] of [[7, 5], [-7, -5], [5, -7], [-5, 7]] as const) line(c, x, y - 12, x + dx, y - 12 + dy, main)
    } else if (burnt || !look) {
      const t = 5 + Math.round(what * 9)
      rect(c, x, y - t, row ? 2 : 1, t + 2, main)
      line(c, x, y - t + 3, x + 3, y - t, main)
      line(c, x, y - t + 5, x - 3, y - t + 2, main)
    } else if (what < 0.75) blob(c, x, y - 5, 4 + row * 1.5, 5 + row * 1.5, main)
    else poly(c, [x - 4, y + 1, x, y - 12 - row * 2, x + 4, y + 1], main)
  }
  for (let x = 0; x < wide; x++) {
    const y = top(x)
    rect(c, x, y, 1, high - y, main)
    dot(c, x, y, light)
    if (woven(x, y, 0.5)) dot(c, x, y + 1, light)
    for (let d = 3; d < high - y; d++) if (woven(x, y + d, Math.max(0, 0.34 - d / 60))) dot(c, x, y + d, light)
  }
  return canvas
}
/** A beam of light, woven */
function fan(c: Ctx, x1: number, y1: number, x2: number, y2: number, ink: string, part: number) {
  c.fillStyle = ink
  const long = Math.max(1, Math.abs(y2 - y1))
  for (let i = 0; i < long; i++) {
    const t = i / long, x = Math.round(x1 + (x2 - x1) * t), y = Math.round(y1 + (y2 - y1) * t), half = Math.round(1 + t * 17)
    for (let dx = -half; dx < half; dx++) if (woven(x + dx, y, part)) c.fillRect(x + dx, y, 1, 1)
  }
}
