import type { FieldView } from './view'
import { squareOf } from './land'
import { KINDS, LEVELS, RATE, SIDES, TEAMS } from './rules'
import { CAMP, MELEE, MOVES, RUNS, SQUARE_FLAG, type Frame, type Row } from './room'

/** What the big screen says under the picture */
export interface Caption {
  title: string
  line: string
  team: number
  kicker?: string
  meta?: string
  tone?: 'hot' | 'calm' | 'turn' | 'end'
  stats?: { left: number; right: number; label: string }
}
interface Shot { x: number; y: number; wide: number; turn: number; seconds: number; caption: Caption; follow?: number; push: number; sweep: number; key: string; live?: 'all' | 'town' }
interface Spot { x: number; y: number; heat: number; guns: number; muskets: number; blades: number }
interface Fight { name: string; x: number; y: number; since: number; quiet: number; fell: number; peak: number; told: boolean }
interface TownWatch { walls: number; wallDrop: number; team: number; taking: number; alarm: boolean }

const CELL = 320
const fmt = (n: number) => Math.max(0, Math.round(n)).toLocaleString('en')
const approx = (n: number) => {
  if (n < 60) return fmt(n)
  if (n < 500) return String(Math.round(n / 10) * 10)
  return fmt(Math.round(n / 50) * 50)
}
const many = (n: number, one: string, more = one + 's') => `${n} ${n === 1 ? one : more}`
const nearestTurn = (target: number, from: number) => {
  let d = target - from
  while (d > 2) d -= 4
  while (d < -2) d += 4
  return from + d
}
const sideName = (side: number) => SIDES[side] ?? (side === 0 ? 'France' : 'Coalition')
const teamName = (team: number) => TEAMS[team]?.name ?? 'an army'

/**
 * The camera and narrator of the big screen. It follows the war like a documentary director: opening moves out of camp,
 * establishing wide shots of clashes, broadside close-ups where you watch lines trade volleys and close ranks over fallen
 * men, sieges as walls crumble, artillery duels, coalesced rout bursts, and live overviews when the dust settles.
 */
export class Storyteller {
  caption: Caption = { title: '', line: '', team: -1 }
  /** A big title across the screen, for a few seconds */
  chapter = ''
  chapterSub = ''
  private chapterLeft = 0
  private spots = new Map<string, Spot>()
  private events: Frame['n'] = []
  private shot?: Shot
  private left = 0
  private time = 0
  private warTime = 0
  private shown = new Map<string, number>()
  private fights: Fight[] = []
  private men = new Map<number, number>()
  private lost = [0, 0]
  private townWatch: TownWatch[] = []
  private turns = 0
  private lastChapter = -99
  private lastOverview = -99
  private recentLines: string[] = []
  private lastTownSide = -1
  private lastStandTold = new Set<number>()
  private opened = false

  constructor(private readonly view: FieldView, private readonly calm: boolean) {}

  /** Live scoreboard summary for the TV balance bar */
  get balance() {
    const towns: [number, number] = [0, 0], men: [number, number] = [0, 0]
    for (const t of this.view.townRows) {
      if (t.team >= 0) {
        const s = this.view.sides[t.team]
        if (s === 0 || s === 1) towns[s]++
      }
    }
    for (const { row } of this.view.list()) {
      const s = this.view.sides[row[1]]
      if (s === 0 || s === 1) men[s] += row[6]
    }
    return { towns, men, lost: [Math.round(this.lost[0]!), Math.round(this.lost[1]!)] as [number, number] }
  }

  /** News, smoke and losses of the last moment */
  feed(frame: Frame, full = false) {
    if (full) {
      this.spots.clear()
      this.events = []
      this.fights = []
      this.men.clear()
      this.townWatch = []
      this.shot = undefined
      this.left = 0
      this.lost = [0, 0]
    }
    this.warTime = frame.t / RATE
    for (const [type, x, y, tx, ty] of frame.f) {
      const mx = type === 'volley' || type === 'clash' ? (x + tx) / 2 : x * 0.35 + tx * 0.65, my = type === 'volley' || type === 'clash' ? (y + ty) / 2 : y * 0.35 + ty * 0.65
      this.warm(mx, my, type === 'clash' ? 3 : type === 'volley' ? 1.1 : 1.5, type === 'clash' ? 'blades' : type === 'volley' ? 'muskets' : 'guns')
    }
    for (const row of frame.u) {
      const before = this.men.get(row[0])
      this.men.set(row[0], row[6])
      if (full || before === undefined || row[6] >= before) continue
      const fell = before - row[6], side = this.view.sides[row[1]]
      if (side === 0 || side === 1) this.lost[side] = this.lost[side]! + fell
      const fight = this.near(row[3], row[4])
      if (fight) {
        fight.fell += fell
        fight.quiet = 0
      }
    }
    if (frame.towns) {
      frame.towns.forEach((t, i) => {
        const prev = this.townWatch[i]
        const drop = !full && prev && prev.walls > t.walls ? prev.walls - t.walls : 0
        this.townWatch[i] = {
          walls: t.walls,
          wallDrop: drop > 0 ? (prev?.wallDrop ?? 0) + drop : (prev?.wallDrop ?? 0) * 0.94,
          team: t.team,
          taking: t.taking,
          alarm: t.alarm
        }
      })
    }
    if (!full) this.events.push(...frame.n.filter(n => n.drama >= 5 && (n.x || n.y)))
  }

  private warm(x: number, y: number, heat: number, what: 'guns' | 'muskets' | 'blades') {
    const key = `${Math.round(x / CELL)}.${Math.round(y / CELL)}`, s = this.spots.get(key) ?? { x, y, heat: 0, guns: 0, muskets: 0, blades: 0 }
    s.x += (x - s.x) * 0.12
    s.y += (y - s.y) * 0.12
    s.heat += heat
    s[what] += heat
    this.spots.set(key, s)
    const fight = this.near(x, y)
    if (fight) {
      fight.quiet = 0
      fight.peak = Math.max(fight.peak, s.heat)
    }
  }
  private near(x: number, y: number) {
    return this.fights.find(f => Math.hypot(f.x - x, f.y - y) < 950)
  }
  private siteNear(x: number, y: number) {
    return [...this.view.land.sites].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]!
  }
  private place(x: number, y: number) {
    const site = this.siteNear(x, y), far = Math.hypot(site.x - x, site.y - y)
    return far < 360 ? `at ${site.name}` : far < 1050 ? `near ${site.name}` : `at ${squareOf(x, y)}`
  }
  private around(x: number, y: number, r: number) {
    return this.view.list().filter(({ row }) => Math.hypot(row[3] - x, row[4] - y) < r)
  }
  /** Picks a line that was not used recently so commentary feels alive. */
  private pickFresh(options: readonly string[]): string {
    const fresh = options.filter(o => !this.recentLines.includes(o))
    const pool = fresh.length ? fresh : options
    const chosen = pool[Math.abs(Math.floor(this.time * 7) + this.turns) % pool.length]!
    this.recentLines.push(chosen)
    if (this.recentLines.length > 8) this.recentLines.shift()
    return chosen
  }
  /** Broadside 3/4 camera angle so opposing lines face each other across the smoke. */
  private broadside(x: number, y: number, fallback: number): number {
    const local = this.around(x, y, 850)
    const a = local.filter(({ row }) => this.view.sides[row[1]] === 0)
    const b = local.filter(({ row }) => this.view.sides[row[1]] === 1)
    if (!a.length || !b.length) return fallback
    const cx0 = a.reduce((s, o) => s + o.row[3], 0) / a.length, cy0 = a.reduce((s, o) => s + o.row[4], 0) / a.length
    const cx1 = b.reduce((s, o) => s + o.row[3], 0) / b.length, cy1 = b.reduce((s, o) => s + o.row[4], 0) / b.length
    const dx = cx1 - cx0, dy = cy1 - cy0
    if (Math.hypot(dx, dy) < 40) return fallback
    // Camera sits along (sin(PI/4 + turn * PI/2), cos(PI/4 + turn * PI/2)); offset perpendicular to the battle vector.
    const lineAngle = Math.atan2(dy, dx)
    const sideAngle = lineAngle + Math.PI / 2 - Math.PI / 4
    return nearestTurn(sideAngle / (Math.PI / 2) + 0.18, this.shot?.turn ?? fallback)
  }
  private odds(left: number, right: number, label: string) {
    return left + right > 0 ? { left: Math.round(left), right: Math.round(right), label } : undefined
  }
  private sizeWide(base: number, min: number, max: number) {
    return Math.min(max, Math.max(min, base * (this.view.land.w / 6000)))
  }

  /** Moves the camera. `dt` is in real seconds. */
  step(dt: number, tick: number, still = false) {
    if (!this.view.townRows.length) return
    this.time += dt
    this.warTime = Math.max(this.warTime, tick / RATE)
    for (const [key, s] of this.spots) {
      const k = Math.exp(-dt / 7)
      s.heat *= k
      s.guns *= k
      s.muskets *= k
      s.blades *= k
      if (s.heat < 0.15) this.spots.delete(key)
    }
    for (const w of this.townWatch) w.wallDrop *= Math.exp(-dt / 8)
    if (this.chapterLeft > 0 && (this.chapterLeft -= dt) <= 0) {
      this.chapter = ''
      this.chapterSub = ''
    }
    this.battles(dt)
    this.events = this.events.filter(e => tick - e.tick < 28 * RATE)
    this.left -= dt
    const urgent = this.events.some(e => e.drama >= 9) && this.shot && this.shot.seconds - this.left > 3 && !this.shot.key.startsWith('event')
    if (!still && (!this.shot || this.left <= 0 || urgent)) this.next()
    const s = this.shot
    if (!s) return
    // Keep live overview numbers fresh while on screen.
    if (s.live === 'all') {
      const next = this.overviewCaption()
      if (next.line !== this.caption.line || next.meta !== this.caption.meta) this.caption = next
    }
    const unit = s.follow === undefined ? undefined : this.view.info(s.follow)?.row
    const k = Math.min(1, (s.seconds - this.left) / Math.max(0.1, s.seconds))
    if (unit) {
      s.x += (unit[3] - s.x) * Math.min(1, dt * 1.8)
      s.y += (unit[4] - s.y) * Math.min(1, dt * 1.8)
    }
    const wide = s.wide * (1 - s.push * k)
    const turn = this.calm ? s.turn : s.turn + (k - 0.5) * s.sweep
    this.view.go({ x: s.x, y: s.y, wide, turn }, false)
  }

  /** Where a fight goes on for a while, it gets a name and live casualty tally. */
  private battles(dt: number) {
    for (const s of this.spots.values()) {
      if (s.heat < 6.5 || this.near(s.x, s.y)) continue
      const site = this.siteNear(s.x, s.y)
      this.fights.push({ name: site.name, x: s.x, y: s.y, since: this.time, quiet: 0, fell: 0, peak: s.heat, told: false })
    }
    for (const f of this.fights) {
      f.quiet += dt
      if (!f.told && this.time - f.since > 12 && f.quiet < 4 && this.time - this.lastChapter > 65) {
        f.told = true
        const sub = f.fell >= 80 ? `~${approx(f.fell)} men already down` : 'Lines locked in close range'
        this.title(`The battle of ${f.name}`, sub)
      }
      if (f.quiet > 38 && f.told && f.fell > 320) {
        this.events.push({ n: 0, tick: Math.round(this.warTime * RATE), type: 'after', text: `${f.name} falls quiet. About ${approx(f.fell)} men fell in the fighting there.`, x: f.x, y: f.y, team: -1, drama: 6, loud: false })
      }
    }
    this.fights = this.fights.filter(f => f.quiet <= 38)
  }

  title(words: string, sub = '') {
    this.chapter = words
    this.chapterSub = sub
    this.chapterLeft = sub ? 5.8 : 5.2
    this.lastChapter = this.time
  }

  private next() {
    const shot = this.event() ?? this.lastStand() ?? this.siege() ?? this.contested() ?? this.fight() ?? this.opening() ?? this.overviewDue() ?? this.close() ?? this.march() ?? this.quiet()
    const before = this.shot
    this.shot = shot
    this.left = shot.seconds
    this.caption = shot.caption
    this.shown.set(shot.key, this.time)
    if (shot.key === 'all' || shot.key === 'opening') this.lastOverview = this.time
    // Nearby shots glide smoothly; distant locations cut cleanly.
    const far = !before || Math.hypot(before.x - shot.x, before.y - shot.y) > Math.max(750, this.view.land.w * 0.2)
    this.view.go({ x: shot.x, y: shot.y, wide: shot.wide, turn: shot.turn }, far || this.calm)
  }

  private make(x: number, y: number, wide: number, seconds: number, caption: Caption, more: Partial<Shot> = {}): Shot {
    return {
      x, y, wide, seconds, caption,
      turn: more.turn ?? this.turns,
      push: more.push ?? 0.14,
      sweep: more.sweep ?? 0.14,
      key: more.key ?? `${Math.round(x / CELL)}.${Math.round(y / CELL)}.${wide > 620 ? 'w' : 'c'}`,
      ...more
    }
  }

  private event(): Shot | undefined {
    const e = [...this.events].sort((a, b) => b.drama - a.drama)[0]
    if (!e) return
    // Coalesce simultaneous bursts of the same type near each other into one dramatic line.
    const cluster = e.drama < 9 ? this.events.filter(o => o === e || (o.type === e.type && Math.hypot(o.x - e.x, o.y - e.y) < 750)) : [e]
    this.events = this.events.filter(o => !cluster.includes(o))
    const { towns } = this.balance
    let line = e.text, kicker = 'BREAKING', meta: string | undefined, tone: Caption['tone'] = e.drama >= 9 ? 'turn' : 'hot'
    if (cluster.length > 1 && ['rout', 'gone', 'charge'].includes(e.type)) {
      const where = this.place(e.x, e.y)
      line = e.type === 'rout'
        ? `${many(cluster.length, 'battalion')} break and run ${where}!`
        : e.type === 'gone'
          ? `${many(cluster.length, 'unit')} wiped out ${where}.`
          : `${many(cluster.length, 'squadron')} charge ${where}!`
      meta = `${cluster.length} units involved`
    }
    if (e.type === 'town') {
      const side = e.team >= 0 ? this.view.sides[e.team] ?? -1 : -1
      const lead = towns[0] === towns[1] ? `All square, ${towns[0]}–${towns[1]}` : `${sideName(0)} ${towns[0]}–${towns[1]} ${sideName(1)}`
      if (side >= 0 && towns[1 - side] === 1) meta = `${sideName(1 - side)} down to its last town · ${lead}`
      else if (side >= 0 && this.lastTownSide !== -1 && this.lastTownSide !== side && towns[side]! > towns[1 - side]!) meta = `Momentum shifts · ${lead}`
      else meta = lead
      if (side >= 0) this.lastTownSide = side
      if (this.time - this.lastChapter > 14) this.title(e.text, meta)
    } else if (e.drama >= 9 && ['hq', 'out', 'won', 'surrender', 'breach'].includes(e.type) && this.time - this.lastChapter > 12) {
      this.title(e.type === 'won' ? 'The war is over' : e.text, e.type === 'won' ? `${sideName(0)} ${towns[0]}–${towns[1]} ${sideName(1)}` : undefined)
    }
    if (e.type === 'after') { kicker = 'AFTERMATH'; tone = 'calm' }
    else if (e.type === 'won') { kicker = 'VICTORY'; tone = 'end' }
    else if (e.type === 'charge') kicker = 'CAVALRY CHARGE'
    else if (e.type === 'breach') kicker = 'WALLS BREACHED'
    else if (e.type === 'hq') kicker = 'HQ OVERRUN'
    else if (e.type === 'rout') kicker = 'LINE BREAKING'
    const title = {
      town: 'A town changes hands',
      breach: 'The walls are open',
      hq: 'Headquarters overrun',
      charge: 'Charge!',
      rout: cluster.length > 1 ? 'The line gives way' : 'They run',
      gone: cluster.length > 1 ? 'Destroyed' : 'Lost',
      after: 'Afterwards',
      out: 'The end of an army',
      won: 'The war is over',
      surrender: 'White flags'
    }[e.type] ?? 'Dispatch from the front'
    const wide = e.type === 'won' ? this.view.land.w * 0.88 : e.type === 'town' ? this.sizeWide(560, 420, 620) : e.type === 'after' ? this.sizeWide(760, 520, 860) : this.sizeWide(285, 220, 320)
    return this.make(e.x, e.y, wide, e.drama >= 9 ? 11 : 8, { title, line, team: e.team, kicker, meta, tone }, {
      key: `event:${e.type}:${squareOf(e.x, e.y)}`,
      turn: this.broadside(e.x, e.y, this.turns),
      push: e.type === 'after' ? -0.26 : e.type === 'town' ? 0.16 : 0.22,
      sweep: e.type === 'won' ? 0.35 : 0.16
    })
  }

  /** Dramatizes a side pushed to the brink (1 town left or heavily outnumbered after fighting begins). */
  private lastStand(): Shot | undefined {
    if (this.warTime < 90 || this.lost[0]! + this.lost[1]! < 600) return
    const { towns, men } = this.balance
    for (const side of [0, 1]) {
      const other = 1 - side
      const desperate = towns[side] === 1 && towns[other]! >= 3
      const key = `laststand:${side}`
      if (!desperate || this.time - (this.shown.get(key) ?? -999) < 85) continue
      const last = this.view.land.sites.find((_, i) => {
        const t = this.view.townRows[i]
        return t && t.team >= 0 && this.view.sides[t.team] === side
      })
      if (!last) continue
      const team = this.view.townRows.find(t => t.team >= 0 && this.view.sides[t.team] === side)?.team ?? -1
      if (!this.lastStandTold.has(side)) {
        this.lastStandTold.add(side)
        this.title(`Last stand at ${last.name}`, `${sideName(side)} fights for its final town`)
      }
      const line = `${sideName(side)} clings to ${last.name} with ${approx(men[side]!)} men left against ${approx(men[other]!)} of ${sideName(other)}.`
      return this.make(last.x, last.y, this.sizeWide(540, 380, 620), 10, {
        title: `Last stand at ${last.name}`,
        line,
        team,
        kicker: 'LAST STAND',
        meta: `${towns[side]} town left · ${approx(men[side]!)} vs ${approx(men[other]!)} men`,
        tone: 'turn',
        stats: this.odds(men[0], men[1], 'Army strength')
      }, { key, push: 0.2, sweep: 0.22, turn: this.broadside(last.x, last.y, this.turns) })
    }
  }

  /** Highlights an active siege while walls are actively dropping. */
  private siege(): Shot | undefined {
    const idx = this.townWatch.findIndex((w, i) => w.walls > 0 && w.wallDrop > 15 && this.time - (this.shown.get(`siege:${i}`) ?? -999) > 38)
    if (idx < 0) return
    const site = this.view.land.sites[idx]!, row = this.view.townRows[idx]!, w = this.townWatch[idx]!
    const attackers = this.around(site.x, site.y, 1100).filter(({ row: u }) => row.team < 0 || this.view.sides[u[1]] !== this.view.sides[row.team])
    const guns = attackers.filter(({ row: u }) => KINDS[u[2]]!.arm === 'guns').length
    const maxWalls = row.level ? 700 * Math.min(3, row.level) : 2100
    const pct = Math.max(1, Math.min(100, Math.round(w.walls / Math.max(700, maxWalls) * 100)))
    return this.make(site.x, site.y, this.sizeWide(480, 360, 560), 9, {
      title: `Siege of ${site.name}`,
      line: guns ? `${many(guns, 'battery', 'batteries')} hammer the defences of ${site.name}. The stonework is giving way.` : `Attackers work at the walls of ${site.name}.`,
      team: row.team,
      kicker: 'SIEGE',
      meta: `Walls ~${pct}% remaining`,
      tone: 'hot'
    }, { key: `siege:${idx}`, turn: this.broadside(site.x, site.y, this.turns), push: 0.22, sweep: 0.16 })
  }

  /** Highlights a town being actively contested / captured right now. */
  private contested(): Shot | undefined {
    const idx = this.view.townRows.findIndex((t, i) => (t.taking > 0 || t.contested || t.alarm) && this.time - (this.shown.get(`contested:${i}`) ?? -999) > 32 && this.around(this.view.land.sites[i]!.x, this.view.land.sites[i]!.y, 420).some(({ row: u }) => t.team < 0 || this.view.sides[u[1]] !== this.view.sides[t.team]))
    if (idx < 0) return
    const site = this.view.land.sites[idx]!, t = this.view.townRows[idx]!
    const local = this.around(site.x, site.y, 480)
    const men0 = local.filter(({ row }) => this.view.sides[row[1]] === 0).reduce((s, o) => s + o.row[6], 0)
    const men1 = local.filter(({ row }) => this.view.sides[row[1]] === 1).reduce((s, o) => s + o.row[6], 0)
    const need = t.need ?? (12 + t.level * 6), pct = t.taking > 0 ? Math.min(99, Math.round(t.taking / need * 100)) : 0
    const status = t.contested ? (pct ? `Contested · ${pct}% captured` : 'Contested inside the town') : pct >= 50 ? `Flag coming down · ${pct}% captured` : pct > 0 ? `${pct}% captured` : undefined
    return this.make(site.x, site.y, this.sizeWide(460, 340, 540), 8.5, {
      title: t.contested ? `${site.name} contested` : `${site.name} under attack`,
      line: t.team >= 0
        ? (pct >= 50 ? `The colours of ${teamName(t.team)} slide down the mast in ${site.name}!` : `Fighting surges into ${site.name}; ${teamName(t.team)} fights to hold the town.`)
        : `Both armies race to raise their flag over ${site.name}.`,
      team: pct >= 50 && (t.taker ?? -1) >= 0 ? t.taker! : t.team,
      kicker: 'CONTESTED TOWN',
      meta: [status, `${approx(men0)} ${sideName(0)} vs ${approx(men1)} ${sideName(1)}`].filter(Boolean).join(' · '),
      tone: 'turn',
      stats: this.odds(men0, men1, 'Inside the town')
    }, { key: `contested:${idx}`, turn: this.broadside(site.x, site.y, this.turns), push: 0.2, sweep: 0.16 })
  }

  private fight(): Shot | undefined {
    const score = (s: Spot) => s.heat - Math.max(0, 10 - (this.time - (this.shown.get(`${Math.round(s.x / CELL)}.${Math.round(s.y / CELL)}.c`) ?? -99)) / 2.8)
    const s = [...this.spots.values()].filter(o => o.heat > 1.2).sort((a, b) => score(b) - score(a))[0]
    if (!s) return
    const where = this.place(s.x, s.y), cell = `${Math.round(s.x / CELL)}.${Math.round(s.y / CELL)}`
    const all = this.around(s.x, s.y, 780)
    const armies = [0, 1].map(side => all.filter(({ row }) => this.view.sides[row[1]] === side))
    const men = armies.map(a => a.reduce((sum, o) => sum + o.row[6], 0)) as [number, number]
    const active = this.near(s.x, s.y)
    const fallenNote = active && active.fell >= 80 ? ` · ~${approx(active.fell)} fallen` : ''
    const oddsBar = this.odds(men[0], men[1], 'Local strength')
    const turn = this.broadside(s.x, s.y, this.turns)
    const needsWide = !this.shot || (!this.shot.key.endsWith('.w') && Math.hypot(this.shot.x - s.x, this.shot.y - s.y) > 650)

    if (needsWide) {
      this.turns += this.view.look.wide * 3 > 2400 ? 0 : 1
      const line = armies.every(a => a.length)
        ? `${approx(men[0])} ${sideName(0)} (${many(armies[0]!.length, 'unit')}) face ${approx(men[1])} ${sideName(1)} (${many(armies[1]!.length, 'unit')}) ${where}.`
        : `${many(all.length, 'unit')} locked in fire ${where}.`
      return this.make(s.x, s.y, this.sizeWide(920, 620, 1080), 7, {
        title: (active ? `Battle of ${active.name}` : where[0]!.toUpperCase() + where.slice(1)),
        line,
        team: -1,
        kicker: active ? 'BATTLE' : 'ENGAGEMENT',
        meta: `${approx(men[0])} vs ${approx(men[1])} men${fallenNote}`,
        tone: 'hot',
        stats: oddsBar
      }, { key: `${cell}.w`, turn, push: 0.28, sweep: 0.14 })
    }

    const close = all.filter(({ row }) => Math.hypot(row[3] - s.x, row[4] - s.y) < 460)
    const find = (test: (row: Row) => boolean) => close.find(({ row }) => test(row))?.row
    const square = find(r => !!(r[8] & SQUARE_FLAG))
    const horse = find(r => KINDS[r[2]]!.arm === 'horse' && !!(r[8] & (MOVES | MELEE)))
    const guard = find(r => r[2] === 2)
    const guns = close.filter(({ row }) => KINDS[row[2]]!.arm === 'guns')
    const runs = close.filter(({ row }) => row[8] & RUNS).length
    const flanked = this.isFlanked(armies[0]!) || this.isFlanked(armies[1]!)
    const melee = s.blades > s.heat * 0.34
    const gunFight = s.guns > s.heat * 0.56

    let kicker = 'LINE BATTLE', title: string, line: string, focus: Row | undefined, wide: number
    if (melee) {
      kicker = 'COLD STEEL'
      title = this.pickFresh(['Bayonets', 'Man against man', 'Close quarters'])
      line = horse ? `${teamName(horse[1])} cavalry plunge into the fighting ${where}.` : this.pickFresh([`Lines collide hand to hand ${where}.`, `Smoke clears to steel and shouting ${where}.`])
      focus = horse
      wide = 215
    } else if (square && horse) {
      kicker = 'SQUARE'
      title = 'Holding the square'
      line = `${teamName(square[1])} infantry close into square as ${teamName(horse[1])} horse circle the bayonets.`
      focus = square
      wide = 235
    } else if (gunFight) {
      kicker = 'ARTILLERY'
      title = this.pickFresh(['The guns speak', 'Iron rain', 'Batteries unlimbered'])
      line = guns.length > 1
        ? `${many(guns.length, 'battery', 'batteries')} tear across the field ${where}, pounding the opposing ranks.`
        : this.pickFresh([`Roundshot arcs across the ridge ${where}.`, `Artillery searches the range through thick smoke ${where}.`])
      focus = guns[0]?.row
      wide = 310
    } else if (guard) {
      kicker = 'ELITE'
      title = 'The Guard advances'
      line = `The Guard of ${teamName(guard[1])} marches into the thick of the fire ${where}.`
      focus = guard
      wide = 235
    } else if (runs > 2) {
      kicker = 'ROUT'
      title = 'The line breaks'
      line = `${many(runs, 'battalion')} break rank and fall back ${where} under relentless volleys.`
      wide = 320
    } else if (flanked) {
      kicker = 'FLANK ATTACK'
      title = 'Caught on two sides'
      line = `Crossfire pours in ${where} as opposing columns close from different angles.`
      wide = 310
    } else {
      title = this.pickFresh(['Volley after volley', 'Shoulder to shoulder', 'Ranks closing', 'Through the smoke'])
      line = this.pickFresh([
        `Soldiers drop in the ranks ${where}; neighbours step forward to close the gap.`,
        `Steady musketry rolls down the line ${where} as the ranks dress tight.`,
        `Blue and red lines trade crashing volleys ${where}, point-blank through the haze.`,
        `Another volley tears into the line ${where}, leaving fresh gaps for the rear rank to fill.`
      ])
      wide = 230
    }

    return this.make(s.x, s.y, wide, 9.5, {
      title, line, team: focus ? focus[1] : -1, kicker,
      meta: `${approx(men[0])} vs ${approx(men[1])} men${fallenNote}`,
      tone: 'hot',
      stats: oddsBar
    }, { follow: focus?.[0], key: `${cell}.c`, turn, push: 0.16, sweep: 0.22 })
  }

  /** Checks whether one army's local units surround the other across a wide angle (>95°). */
  private isFlanked(group: { row: Row }[]): boolean {
    if (group.length < 3) return false
    const cx = group.reduce((s, o) => s + o.row[3], 0) / group.length
    const cy = group.reduce((s, o) => s + o.row[4], 0) / group.length
    const angles = group.map(o => Math.atan2(o.row[4] - cy, o.row[3] - cx)).sort((a, b) => a - b)
    let biggestGap = angles[0]! + Math.PI * 2 - angles.at(-1)!
    for (let i = 1; i < angles.length; i++) biggestGap = Math.max(biggestGap, angles[i]! - angles[i - 1]!)
    return biggestGap < Math.PI * 1.4
  }

  private overviewCaption(): Caption {
    const { towns, men, lost } = this.balance
    const free = this.view.townRows.length - towns[0] - towns[1]
    const totalLost = lost[0] + lost[1]
    const edge = towns[0] === towns[1]
      ? (men[0] > men[1] * 1.15 ? `${sideName(0)} holds the edge in manpower.` : men[1] > men[0] * 1.15 ? `${sideName(1)} holds the edge in manpower.` : 'Neither side has broken the deadlock yet.')
      : `${sideName(towns[0] > towns[1] ? 0 : 1)} leads in towns held.`
    return {
      title: 'The whole field',
      line: `${sideName(0)} holds ${towns[0]} towns, ${sideName(1)} ${towns[1]}.${free ? ` ${free} still open.` : ''} ${edge}`,
      team: -1,
      kicker: 'OVERVIEW',
      meta: `${approx(men[0])} vs ${approx(men[1])} men alive${totalLost >= 100 ? ` · ~${approx(totalLost)} fallen` : ''}`,
      tone: 'calm',
      stats: this.odds(men[0], men[1], 'Army strength')
    }
  }

  private overviewDue(): Shot | undefined {
    if (this.time - this.lastOverview < 65) return
    return this.make(this.view.land.w / 2, this.view.land.h / 2, this.view.land.w * 0.8, 9, this.overviewCaption(), {
      key: 'all',
      live: 'all',
      turn: Math.round(this.turns / 4) * 4,
      push: 0.1,
      sweep: 0.16
    })
  }

  /** First 80 seconds: spotlight the race out of camp toward the free river towns. */
  private opening(): Shot | undefined {
    if (this.warTime > 90 || this.opened) return
    const freeIdx = this.view.townRows.findIndex(t => t.team < 0)
    const site = freeIdx >= 0 ? this.view.land.sites[freeIdx]! : { x: this.view.land.w / 2, y: this.view.land.h / 2, name: 'the river' }
    this.opened = true
    return this.make(site.x, site.y, this.sizeWide(780, 520, 920), 9.5, {
      title: 'The opening moves',
      line: freeIdx >= 0 ? `Both armies prepare to march for ${site.name} and the river crossings.` : 'Both armies form up across the field as the first orders ride out.',
      team: -1,
      kicker: 'OPENING',
      meta: 'Watch the first columns move out',
      tone: 'calm'
    }, { key: 'opening', push: 0.18, sweep: 0.18 })
  }

  /** Two armies that stand close together, also before the first shot falls. */
  private close(): Shot | undefined {
    const all = this.view.list().filter(({ row }) => !(row[8] & (RUNS | CAMP))), side = (row: Row) => this.view.sides[row[1]]
    let best: { x: number; y: number; armies: Row[][] } | undefined, most = 1
    for (const { row } of all) {
      if (this.time - (this.shown.get(`close${squareOf(row[3], row[4])}`) ?? -99) < 28) continue
      const near = all.filter(o => Math.hypot(o.row[3] - row[3], o.row[4] - row[4]) < 650).map(o => o.row), armies = [0, 1].map(s => near.filter(o => side(o) === s)), weight = Math.min(armies[0]!.length, armies[1]!.length)
      if (weight > most) [best, most] = [{ x: near.reduce((a, o) => a + o[3], 0) / near.length, y: near.reduce((a, o) => a + o[4], 0) / near.length, armies }, weight]
    }
    if (!best) return
    const men = best.armies.map(rows => rows.reduce((a, o) => a + o[6], 0)) as [number, number]
    const where = this.place(best.x, best.y)
    for (const o of best.armies.flat()) this.shown.set(`close${squareOf(o[3], o[4])}`, this.time)
    return this.make(best.x, best.y, this.sizeWide(680, 440, 780), 8.5, {
      title: where[0]!.toUpperCase() + where.slice(1),
      line: `${approx(men[0])} of ${sideName(0)} face ${approx(men[1])} of ${sideName(1)} — moments before contact.`,
      team: -1,
      kicker: 'STANDOFF',
      meta: `${many(best.armies[0]!.length, 'unit')} vs ${many(best.armies[1]!.length, 'unit')}`,
      tone: 'calm',
      stats: this.odds(men[0], men[1], 'Facing each other')
    }, { key: 'close', turn: this.broadside(best.x, best.y, this.turns), push: 0.25, sweep: 0.14 })
  }

  private march(): Shot | undefined {
    const all = this.view.list().filter(({ row }) => row[8] & MOVES && !(row[8] & (RUNS | CAMP)))
    if (all.length < 3) return
    const fresh = all.filter(({ row }) => this.time - (this.shown.get('march' + row[0]) ?? -99) > 55)
    const lead = (fresh.length ? fresh : all).map(u => ({ u, n: all.filter(o => o.row[1] === u.row[1] && Math.hypot(o.row[3] - u.row[3], o.row[4] - u.row[4]) < 520).length })).sort((a, b) => b.n - a.n)[0]!
    const { row } = lead.u
    const mates = all.filter(o => o.row[1] === row[1] && Math.hypot(o.row[3] - row[3], o.row[4] - row[4]) < 520)
    for (const m of mates) this.shown.set('march' + m.row[0], this.time)
    const men = mates.reduce((s, m) => s + m.row[6], 0), where = this.place(row[3], row[4]), horse = mates.every(m => KINDS[m.row[2]]!.arm === 'horse')
    return this.make(row[3], row[4], mates.length > 5 ? 580 : 390, 9.5, {
      title: horse ? 'Hoofbeats' : this.pickFresh(['On the march', 'Columns on the road', 'Drums and dust']),
      line: `${approx(men)} ${horse ? 'riders' : 'men'} of ${teamName(row[1])} push forward ${where}.`,
      team: row[1],
      kicker: horse ? 'CAVALRY' : 'ADVANCE',
      meta: `${many(mates.length, horse ? 'squadron' : 'battalion')} moving`,
      tone: 'calm'
    }, { follow: row[0], key: 'march', push: 0.12, sweep: 0.18 })
  }

  private quiet(): Shot {
    this.turns++
    const towns = this.view.land.sites.map((s, i) => ({ s, i, row: this.view.townRows[i], at: this.shown.get('town' + i) ?? -999 })).sort((a, b) => a.at - b.at)
    const camp = this.view.list().find(({ row }) => row[8] & CAMP && this.time - (this.shown.get('camp' + row[1]) ?? -999) > 95)
    if (this.time - this.lastOverview > 55) {
      return this.make(this.view.land.w / 2, this.view.land.h / 2, this.view.land.w * 0.8, 9, this.overviewCaption(), { key: 'all', live: 'all', turn: Math.round(this.turns / 4) * 4, push: 0.1, sweep: 0.16 })
    }
    if (camp) {
      return this.make(camp.row[3], camp.row[4], 490, 8.5, {
        title: 'In camp',
        line: this.pickFresh([
          `${teamName(camp.row[1])} warms up beside the campfires while officers wait on orders.`,
          `Rows of tents and parked guns — ${teamName(camp.row[1])} prepares to break camp.`
        ]),
        team: camp.row[1],
        kicker: 'CAMP',
        tone: 'calm'
      }, { key: 'camp' + camp.row[1] })
    }
    const { s, i, row } = towns[0]!
    return this.make(s.x, s.y, this.sizeWide(520, 380, 580), 8.5, {
      title: s.name,
      line: `A ${LEVELS[row?.level ?? s.level]}${row && row.team >= 0 ? ` held by ${teamName(row.team)}` : ' open to whoever reaches it first'}.`,
      team: row?.team ?? -1,
      kicker: 'LANDMARK',
      meta: row && row.walls > 0 ? 'Fortified with walls' : undefined,
      tone: 'calm'
    }, { key: 'town' + i, push: -0.14, sweep: 0.16 })
  }
}

// ——— The film ———

/** One picture of the film, as a frame that shows everything. Smoke is added where men stand within range of each other. */
export function picture(data: string, before?: Map<number, Row>): { frame: Frame; rows: Map<number, Row> } {
  const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0)), n = new Int16Array(bytes.buffer), towns = n[2]!, rows = new Map<number, Row>()
  const frame: Frame = { t: n[0]! * 32768 + n[1]!, u: [], x: [], f: [], n: [], towns: [] }
  for (let i = 0; i < towns; i++) {
    const v = n[3 + i]!, level = ((v % 10) + 10) % 10
    frame.towns!.push({ team: (v - level) / 10, level, taking: 0, walls: 0, alarm: false, jobs: 0 })
  }
  for (let i = 3 + towns; i < n.length; i += 8) {
    const [id, who, x, y, dir, men, files, bits] = n.subarray(i, i + 8) as unknown as [number, number, number, number, number, number, number, number]
    const row: Row = [id, who >> 4, who & 15, x, y, dir, men, files, bits & 31, (bits >> 5) / 10, -1, -1, -1, '', 0, 0]
    rows.set(id, row)
    frame.u.push(row)
  }
  if (before) for (const id of before.keys()) if (!rows.has(id)) frame.x.push(id)
  return { frame, rows }
}
/** What was heard and seen between two pictures: who lost men had somebody shooting at them. */
export function smoke(rows: Map<number, Row>, before: Map<number, Row>, sides: number[]): Frame['f'] {
  const out: Frame['f'] = [], all = [...rows.values()]
  for (const u of all) {
    const kind = KINDS[u[2]]!, was = before.get(u[0])
    if (!kind.range || !was || u[8] & RUNS || Math.hypot(was[3] - u[3], was[4] - u[4]) > 25) continue
    const hit = all.filter(o => sides[o[1]] !== sides[u[1]] && o[6] < (before.get(o[0])?.[6] ?? 0)).map(o => ({ o, d: Math.hypot(o[3] - u[3], o[4] - u[4]) })).sort((a, b) => a.d - b.d)[0]
    if (hit && hit.d < kind.range * 1.1) out.push([u[8] & MELEE ? 'clash' : kind.arm === 'guns' ? 'cannon' : 'volley', u[3], u[4], hit.o[3], hit.o[4], Math.min(260, 20 + u[7] * 0.6), u[5], u[1]])
  }
  return out
}
