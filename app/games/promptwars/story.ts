import type { FieldView } from './view'
import { squareOf } from './land'
import { KINDS, LEVELS, RATE, TEAMS } from './rules'
import { CAMP, MELEE, MOVES, RUNS, SQUARE_FLAG, type Frame, type Row } from './room'

/** What the big screen says under the picture */
export interface Caption { title: string; line: string; team: number }
interface Shot { x: number; y: number; wide: number; turn: number; seconds: number; caption: Caption; follow?: number; push: number; key: string }
interface Spot { x: number; y: number; heat: number; guns: number; muskets: number; blades: number }
interface Fight { name: string; x: number; y: number; since: number; quiet: number; fell: number; told: boolean }

const CELL = 320
const pick = <T>(list: readonly T[], n: number) => list[Math.abs(Math.round(n)) % list.length]!
const many = (n: number, one: string, more = one + 's') => `${n} ${n === 1 ? one : more}`

/**
 * The camera of the big screen. It looks for what matters, stays long enough to understand it, and says in one line what
 * you see. First where it is, then close by: the way somebody tells a story.
 */
export class Storyteller {
  caption: Caption = { title: '', line: '', team: -1 }
  /** A big title across the screen, for a few seconds */
  chapter = ''
  private chapterLeft = 0
  private spots = new Map<string, Spot>()
  private events: Frame['n'] = []
  private shot?: Shot
  private left = 0
  private time = 0
  private shown = new Map<string, number>()
  private fights: Fight[] = []
  private men = new Map<number, number>()
  private turns = 0
  private lastChapter = -99

  constructor(private readonly view: FieldView, private readonly calm: boolean) {}

  /** News, smoke and losses of the last moment */
  feed(frame: Frame, full = false) {
    for (const [type, x, y, tx, ty] of frame.f) {
      const mx = type === 'volley' || type === 'clash' ? (x + tx) / 2 : x * 0.35 + tx * 0.65, my = type === 'volley' || type === 'clash' ? (y + ty) / 2 : y * 0.35 + ty * 0.65
      this.warm(mx, my, type === 'clash' ? 3 : type === 'volley' ? 1 : 1.4, type === 'clash' ? 'blades' : type === 'volley' ? 'muskets' : 'guns')
    }
    for (const row of frame.u) {
      const before = this.men.get(row[0])
      this.men.set(row[0], row[6])
      if (full || before === undefined || row[6] >= before) continue
      const fight = this.near(row[3], row[4])
      if (fight) fight.fell += before - row[6]
    }
    if (!full) this.events.push(...frame.n.filter(n => n.drama >= 6 && (n.x || n.y)))
  }
  private warm(x: number, y: number, heat: number, what: 'guns' | 'muskets' | 'blades') {
    const key = `${Math.round(x / CELL)}.${Math.round(y / CELL)}`, s = this.spots.get(key) ?? { x, y, heat: 0, guns: 0, muskets: 0, blades: 0 }
    s.x += (x - s.x) * 0.1
    s.y += (y - s.y) * 0.1
    s.heat += heat
    s[what] += heat
    this.spots.set(key, s)
    const fight = this.near(x, y)
    if (fight) fight.quiet = 0
  }
  private near(x: number, y: number) {
    return this.fights.find(f => Math.hypot(f.x - x, f.y - y) < 950)
  }
  private place(x: number, y: number) {
    const site = [...this.view.land.sites].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]!, far = Math.hypot(site.x - x, site.y - y)
    return far < 380 ? `at ${site.name}` : far < 1100 ? `near ${site.name}` : `at ${squareOf(x, y)}`
  }
  private around(x: number, y: number, r: number) {
    return this.view.list().filter(({ row }) => Math.hypot(row[3] - x, row[4] - y) < r)
  }

  /** Moves the camera. `dt` is in real seconds. */
  step(dt: number, tick: number, still = false) {
    // Nothing to tell before the first picture of the war is in.
    if (!this.view.townRows.length) return
    this.time += dt
    for (const [key, s] of this.spots) {
      const k = Math.exp(-dt / 7)
      s.heat *= k
      s.guns *= k
      s.muskets *= k
      s.blades *= k
      if (s.heat < 0.15) this.spots.delete(key)
    }
    if (this.chapterLeft > 0 && (this.chapterLeft -= dt) <= 0) this.chapter = ''
    this.battles(dt)
    this.events = this.events.filter(e => tick - e.tick < 25 * RATE)
    this.left -= dt
    const big = this.events.some(e => e.drama >= 9) && this.shot && this.shot.seconds - this.left > 3.5 && !this.shot.key.startsWith('event')
    if (!still && (!this.shot || this.left <= 0 || big)) this.next()
    const s = this.shot
    if (!s) return
    // Towns fall while the picture is on, and the line must not say less than the score above it.
    if (s.key === 'all' && this.caption.line !== this.score()) this.caption = { ...this.caption, line: this.score() }
    const unit = s.follow === undefined ? undefined : this.view.info(s.follow)?.row, k = Math.min(1, (s.seconds - this.left) / s.seconds)
    if (unit) {
      s.x += (unit[3] - s.x) * Math.min(1, dt * 1.5)
      s.y += (unit[4] - s.y) * Math.min(1, dt * 1.5)
    }
    this.view.go({ x: s.x, y: s.y, wide: s.wide * (1 - s.push * k), turn: s.turn + (this.calm ? 0 : (k - 0.5) * 0.12) }, false)
  }
  /** Where a fight goes on for a while, it gets a name. */
  private battles(dt: number) {
    for (const s of this.spots.values()) {
      if (s.heat < 7 || this.near(s.x, s.y)) continue
      const site = [...this.view.land.sites].sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0]!
      this.fights.push({ name: site.name, x: s.x, y: s.y, since: this.time, quiet: 0, fell: 0, told: false })
    }
    for (const f of this.fights) {
      f.quiet += dt
      if (!f.told && this.time - f.since > 14 && f.quiet < 4 && this.time - this.lastChapter > 70) {
        f.told = true
        this.title(`The battle of ${f.name}`)
      }
      if (f.quiet > 40 && f.told && f.fell > 400) this.events.push({ n: 0, tick: 0, type: 'after', text: `${f.name} is quiet again. About ${(Math.round(f.fell / 100) * 100).toLocaleString('en')} men fell.`, x: f.x, y: f.y, team: -1, drama: 6, loud: false })
    }
    this.fights = this.fights.filter(f => f.quiet <= 40)
  }
  title(words: string) {
    this.chapter = words
    this.chapterLeft = 5.5
    this.lastChapter = this.time
  }

  private next() {
    const shot = this.event() ?? this.fight() ?? this.close() ?? this.march() ?? this.quiet(), before = this.shot
    this.shot = shot
    this.left = shot.seconds
    this.caption = shot.caption
    this.shown.set(shot.key, this.time)
    // Close by the camera glides; far away it cuts, and starts a little wider.
    const far = !before || Math.hypot(before.x - shot.x, before.y - shot.y) > 900
    this.view.go({ x: shot.x, y: shot.y, wide: shot.wide, turn: shot.turn }, far || this.calm)
  }
  private make(x: number, y: number, wide: number, seconds: number, title: string, line: string, team = -1, more: Partial<Shot> = {}): Shot {
    return { x, y, wide, seconds, caption: { title, line, team }, turn: this.turns, push: 0.14, key: `${Math.round(x / CELL)}.${Math.round(y / CELL)}.${wide > 700 ? 'w' : 'c'}`, ...more }
  }
  private event(): Shot | undefined {
    const e = this.events.sort((a, b) => b.drama - a.drama)[0]
    if (!e) return
    this.events = this.events.filter(o => o !== e && !(o.type === e.type && Math.hypot(o.x - e.x, o.y - e.y) < 500))
    if (e.drama >= 9 && ['town', 'hq', 'out', 'won', 'surrender', 'breach'].includes(e.type) && this.time - this.lastChapter > 12) this.title(e.type === 'won' ? 'The war is over' : e.text)
    const title = { town: 'A town changes hands', breach: 'The walls are open', hq: 'Headquarters overrun', charge: 'Charge!', rout: 'They run', gone: 'Lost', after: 'Afterwards', out: 'The end of an army', won: 'The war is over', surrender: 'White flags' }[e.type] ?? 'News from the front'
    return this.make(e.x, e.y, e.type === 'won' ? this.view.land.w * 0.9 : e.type === 'town' ? 620 : e.type === 'after' ? 900 : 360, e.drama >= 9 ? 11 : 8, title, e.text, e.team, { key: 'event' + e.type, push: e.type === 'after' ? -0.3 : 0.2 })
  }
  private fight(): Shot | undefined {
    const score = (s: Spot) => s.heat - Math.max(0, 9 - (this.time - (this.shown.get(`${Math.round(s.x / CELL)}.${Math.round(s.y / CELL)}.c`) ?? -99)) / 3), s = [...this.spots.values()].filter(o => o.heat > 1.2).sort((a, b) => score(b) - score(a))[0]
    if (!s) return
    const where = this.place(s.x, s.y), wide = this.shot?.key.endsWith('w') || !this.shot || Math.hypot(this.shot.x - s.x, this.shot.y - s.y) < 700, all = this.around(s.x, s.y, 750), armies = [0, 1].map(side => all.filter(({ row }) => this.view.sides[row[1]] === side))
    if (!wide) {
      // First where we are, and who is there
      this.turns += this.view.look.wide * 3 > 2400 ? 0 : 1
      const line = armies.every(a => a.length) ? armies.map(a => `${many(a.length, 'unit')} of ${[...new Set(a.map(({ row }) => TEAMS[row[1]]!.name))].join(' and ')}`).join(' against ') : `${many(all.length, 'unit')} in the field`
      return this.make(s.x, s.y, 1150, 7, where[0]!.toUpperCase() + where.slice(1), line + '.', -1, { push: 0.3, key: `${Math.round(s.x / CELL)}.${Math.round(s.y / CELL)}.w` })
    }
    const close = all.filter(({ row }) => Math.hypot(row[3] - s.x, row[4] - s.y) < 420), kinds = (test: (row: Row) => boolean) => close.find(({ row }) => test(row))?.row
    const square = kinds(r => !!(r[8] & SQUARE_FLAG)), horse = kinds(r => KINDS[r[2]]!.arm === 'horse' && !!(r[8] & (MOVES | MELEE))), guard = kinds(r => r[2] === 2), runs = close.filter(({ row }) => row[8] & RUNS).length, name = (r: Row) => TEAMS[r[1]]!.name
    const [title, line, focus] = s.blades > s.heat * 0.35
      ? [pick(['Bayonets', 'Man against man', 'Cold steel'], this.time), `${horse ? `Horse of ${name(horse)} is in among them` : 'They fight hand to hand'} ${where}.`, horse]
      : square && horse ? ['Squares', `Infantry of ${name(square)} stands in square against the horse of ${name(horse)}.`, square]
        : s.guns > s.heat * 0.6 ? [pick(['The guns speak', 'Iron rain', 'Guns first'], this.time), `The batteries search for their range ${where}.`, kinds(r => KINDS[r[2]]!.arm === 'guns')]
          : guard ? ['The Guard', `The Guard of ${name(guard)} goes in ${where}.`, guard]
            : runs > 2 ? ['It breaks', `${many(runs, 'battalion')} run from the line ${where}.`]
              : [pick(['Volley after volley', 'Shoulder to shoulder', 'Line against line', 'In the smoke'], this.time), `They load and fire ${where}, at ${pick(['a hundred', 'eighty', 'sixty'], this.time)} paces.`]
    return this.make(s.x, s.y, 330, 9, title as string, line as string, -1, { follow: focus ? (focus as Row)[0] : undefined, key: `${Math.round(s.x / CELL)}.${Math.round(s.y / CELL)}.c` })
  }
  /** Two armies that stand close together, also before the first shot falls */
  private close(): Shot | undefined {
    const all = this.view.list().filter(({ row }) => !(row[8] & (RUNS | CAMP))), side = (row: Row) => this.view.sides[row[1]]
    let best: { x: number; y: number; armies: Row[][] } | undefined, most = 1
    for (const { row } of all) {
      if (this.time - (this.shown.get(`close${squareOf(row[3], row[4])}`) ?? -99) < 30) continue
      const near = all.filter(o => Math.hypot(o.row[3] - row[3], o.row[4] - row[4]) < 650).map(o => o.row), armies = [0, 1].map(s => near.filter(o => side(o) === s)), weight = Math.min(armies[0]!.length, armies[1]!.length)
      if (weight > most) [best, most] = [{ x: near.reduce((a, o) => a + o[3], 0) / near.length, y: near.reduce((a, o) => a + o[4], 0) / near.length, armies }, weight]
    }
    if (!best) return
    const men = (rows: Row[]) => `${(Math.round(rows.reduce((a, o) => a + o[6], 0) / 100) * 100).toLocaleString('en')} men of ${[...new Set(rows.map(o => TEAMS[o[1]]!.name))].join(' and ')}`, where = this.place(best.x, best.y)
    for (const o of best.armies.flat()) this.shown.set(`close${squareOf(o[3], o[4])}`, this.time)
    return this.make(best.x, best.y, 760, 9, where[0]!.toUpperCase() + where.slice(1), `${best.armies.map(men).join(' against ')}.`, -1, { key: 'close', push: 0.3 })
  }
  private march(): Shot | undefined {
    const all = this.view.list().filter(({ row }) => row[8] & MOVES && !(row[8] & (RUNS | CAMP)))
    if (all.length < 3) return
    const fresh = all.filter(({ row }) => this.time - (this.shown.get('march' + row[0]) ?? -99) > 60), lead = (fresh.length ? fresh : all).map(u => ({ u, n: all.filter(o => o.row[1] === u.row[1] && Math.hypot(o.row[3] - u.row[3], o.row[4] - u.row[4]) < 500).length })).sort((a, b) => b.n - a.n)[0]!, { row } = lead.u
    const mates = all.filter(o => o.row[1] === row[1] && Math.hypot(o.row[3] - row[3], o.row[4] - row[4]) < 500)
    for (const m of mates) this.shown.set('march' + m.row[0], this.time)
    const men = Math.round(mates.reduce((s, m) => s + m.row[6], 0) / 100) * 100, where = this.place(row[3], row[4]), horse = mates.every(m => KINDS[m.row[2]]!.arm === 'horse')
    return this.make(row[3], row[4], mates.length > 5 ? 620 : 420, 10, horse ? 'Hoofbeats' : pick(['On the march', 'Columns on the road', 'Drums and dust'], this.time), `${men.toLocaleString('en')} ${horse ? 'riders' : 'men'} of ${TEAMS[row[1]]!.name} ${where}.`, row[1], { follow: row[0], key: 'march' })
  }
  private score() {
    const held = [0, 1].map(side => this.view.townRows.filter(t => t.team >= 0 && this.view.sides[t.team] === side).length)
    const free = this.view.townRows.length - held[0]! - held[1]!
    return `France holds ${held[0]} towns, the Coalition ${held[1]}. ${free ? `${free} still belong${free > 1 ? '' : 's'} to nobody.` : 'Every town has a master.'}`
  }
  private quiet(): Shot {
    this.turns++
    const towns = this.view.land.sites.map((s, i) => ({ s, i, row: this.view.townRows[i], at: this.shown.get('town' + i) ?? -999 })).sort((a, b) => a.at - b.at), camp = this.view.list().find(({ row }) => row[8] & CAMP && this.time - (this.shown.get('camp' + row[1]) ?? -999) > 90)
    if (this.time - (this.shown.get('all') ?? -999) > 75) {
      return this.make(this.view.land.w / 2, this.view.land.h / 2, this.view.land.w * 0.8, 9, 'The whole country', this.score(), -1, { key: 'all', turn: Math.round(this.turns / 4) * 4, push: 0.1 })
    }
    if (camp) return this.make(camp.row[3], camp.row[4], 520, 9, 'In camp', `The army of ${TEAMS[camp.row[1]]!.name}, in rows from A to Z. Somebody has to sort that out.`, camp.row[1], { key: 'camp' + camp.row[1] })
    const { s, i, row } = towns[0]!
    return this.make(s.x, s.y, 560, 9, s.name, `A ${LEVELS[row?.level ?? s.level]}${row && row.team >= 0 ? ` in the hands of ${TEAMS[row.team]!.name}` : ' that nobody holds yet'}.`, row?.team ?? -1, { key: 'town' + i, push: -0.15 })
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
    const foe = all.filter(o => sides[o[1]] !== sides[u[1]] && o[6] < (before.get(o[0])?.[6] ?? 0)).map(o => ({ o, d: Math.hypot(o[3] - u[3], o[4] - u[4]) })).sort((a, b) => a.d - b.d)[0]
    if (foe && foe.d < kind.range * 1.1) out.push([u[8] & MELEE ? 'clash' : kind.arm === 'guns' ? 'cannon' : 'volley', u[3], u[4], foe.o[3], foe.o[4], Math.min(260, 20 + u[7] * 0.6), u[5], u[1]])
  }
  return out
}
