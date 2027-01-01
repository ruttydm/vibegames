import './style.css'
import {
  NEWS, RULES, chain, crashRisk, rival, score, targets, tileOf,
  type Card, type Deal, type GameEvent, type NewsId, type PlayerId, type State
} from '../engine/engine'
import { marketName, mashup, type MarketId } from '../engine/markets'
import type { CommandSpec, VoiceStatus } from '../voice/types'
import type { Scene } from '../scene/scene'

export const money = (points: number) => (points >= 100 ? `$${points / 100}B` : `$${points * 10}M`)
const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const CRACK = '<svg width="92" height="92" viewBox="0 0 92 92" aria-hidden="true"><path d="M6 20 30 34 44 22 56 52 70 46 86 80" fill="none" stroke="currentColor" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"/><path d="M88 56v26H62" fill="none" stroke="currentColor" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"/></svg>'
const cardFace = (c: Card) => (c === 'crash' ? `<div class="face crash">${CRACK}CRASH</div>` : c === 'viral' ? '<div class="face viral">×2<small>VIRAL</small></div>' : `<div class="face">${c}</div>`)

export type Panel = 'labels' | 'race' | 'tokens0' | 'tokens1' | 'deals' | 'deck' | 'bar'
const PANELS: Record<Panel, string> = {
  labels: '.p-labels',
  race: '.p-race, .p-coin',
  tokens0: '.tokens.p0',
  tokens1: '.tokens.p1',
  deals: '.p-deals',
  deck: '.p-deck',
  bar: '.p-bar'
}

/** Where the board sits: title = below the logo, coach = below a teaching card. */
type View = 'title' | 'table' | 'coach'
interface SlabExtra { sub?: string; foot?: string; corner?: CommandSpec }

export class Hud {
  names: [string, string] = ['RED', 'BLUE']
  /** Any yellow bubble or glowing market was clicked. */
  onCommand: (id: string) => void = () => {}
  private labels: HTMLElement[] = []
  private s = 1
  private at: View = 'table'
  private ro: ResizeObserver
  private onClick: (e: MouseEvent) => void

  constructor(private scene: Scene, private root: HTMLElement, private host: HTMLElement) {
    this.root.innerHTML = `
      <div class="p-labels"></div>
      <div class="p-race"><div class="lane p0"><i></i><b></b><span></span></div><div class="lane p1"><i></i><b></b><span></span></div></div>
      <div class="p-coin">$1B</div>
      <div class="tokens p0"></div><div class="tokens p1"></div>
      <div class="p-deals"></div>
      <div class="p-deck"><div class="cap">CRASH RISK</div><div class="pct"></div><div class="minis"></div></div>
      <div class="p-stage hidden"><div style="display:flex;align-items:center"><div class="p-cards"></div><div class="p-pot"><span>POT</span><b>0</b></div></div><div class="p-effect"></div></div>
      <div class="p-bar"><div></div><div class="p-prompt"></div><div class="p-also"></div></div>
      <div class="p-mic deaf"><i></i><span></span></div>`
    this.onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-cmd]')
      if (el) this.onCommand(el.dataset.cmd!)
    }
    this.root.addEventListener('click', this.onClick)
    this.ro = new ResizeObserver(() => this.fit())
    this.ro.observe(host)
    this.fit()
    scene.onFrame = () => this.pin()
  }

  dispose() {
    this.ro.disconnect()
    this.root.removeEventListener('click', this.onClick)
    this.root.innerHTML = ''
  }

  private $ = <T extends HTMLElement = HTMLElement>(q: string) => this.root.querySelector<T>(q)!

  view(v: View) {
    this.at = v
    this.fit()
  }

  private fit() {
    const w = Math.max(1, this.host.clientWidth)
    const h = Math.max(1, this.host.clientHeight)
    const s = (this.s = Math.min(w / 1920, h / 1080))
    this.host.style.setProperty('--s', String(s))
    const bottom = this.root.querySelector('[data-layer="hint"]') ? 236 : 170
    const [side, top, low] = { title: [300, 500, 190], coach: [300, 400, 170], table: [0, 190, bottom] }[this.at] as [number, number, number]
    this.scene.setRegion({ left: (side || 425) * s, right: (side || 395) * s, top: top * s, bottom: low * s })
  }

  /** HUD px to CSS px. */
  px(n: number) {
    return n * this.s
  }

  /** Show these table panels and hide the rest. Panels that appear fade in. */
  show(panels: Panel[] | 'all' | 'none') {
    for (const [name, q] of Object.entries(PANELS)) {
      for (const el of this.root.querySelectorAll(q)) {
        el.classList.toggle('hidden', panels === 'none' || (panels !== 'all' && !panels.includes(name as Panel)))
      }
    }
  }

  /** Ring one panel in cream while it is being explained. */
  spotlight(panel: 'deck' | 'deals' | null) {
    for (const p of ['deck', 'deals']) this.$(`.p-${p}`).classList.toggle('spot', p === panel)
  }

  // ---------------------------------------------------------- table

  /** Everything that follows directly from the state. Animations may override bits until the next sync. */
  sync(s: State) {
    this.race(s)
    this.tokens(s)
    this.deals(s)
    this.deck(s)
    this.setLabels(s)
  }

  race(s: State) {
    for (const p of [0, 1] as PlayerId[]) {
      const lane = this.$(`.lane.p${p}`)
      const v = score(s, p)
      lane.style.setProperty('--v', String(Math.min(100, (v / RULES.goal) * 100)))
      lane.querySelector('b')!.textContent = money(v)
      lane.querySelector('span')!.textContent = this.names[p]
    }
    const coin = this.$('.p-coin')
    coin.className = s.watch === null ? 'p-coin' : `p-coin hot p${s.watch}`
  }

  tokens(s: State) {
    for (const p of [0, 1] as PlayerId[]) {
      const dots = (n: number) => Array.from({ length: RULES.maxTokens }, (_, i) => `<u class="${i < n ? '' : 'off'}"></u>`).join('')
      this.$(`.tokens.p${p}`).innerHTML = `<div>${dots(s.players[p].pivots)} PIVOT</div><div>${dots(s.players[p].proves)} PROVE IT</div>`
    }
  }

  private dealHtml(s: State, d: Deal) {
    const owner = (m: MarketId) => {
      const o = s.tiles[tileOf(s, m)]!.owner
      return o === null ? '' : `p${o}`
    }
    return `<em><span>${esc(mashup(d.a, d.b))}</span><b>${money(d.points)}</b></em><p><q class="${owner(d.a)}">${marketName(d.a)}</q><q class="${owner(d.b)}">${marketName(d.b)}</q></p>`
  }

  deals(s: State) {
    const box = this.$('.p-deals')
    const before = [...box.querySelectorAll<HTMLElement>('.deal')].map(e => e.dataset.key)
    box.innerHTML = '<div class="cap">DEALS</div>' + s.deals.map((d, i) => {
      if (!d) return ''
      const key = `${d.a}-${d.b}`
      return `<div class="deal ${before.length && !before.includes(key) ? 'new' : ''}" data-key="${key}" data-slot="${i}">${this.dealHtml(s, d)}</div>`
    }).join('')
  }

  dealWon(slot: number) {
    this.root.querySelector(`.deal[data-slot="${slot}"]`)?.classList.add('won')
  }

  /** The whole deck face up: what is left, and the chance the next card is a CRASH. */
  deck(s: State) {
    const order: Card[] = [1, 2, 3, 4, 'viral', 'crash']
    const full = (c: Card) => (c === 'crash' ? s.crashCards : RULES.safe[String(c)]!)
    this.$('.minis').innerHTML = order.flatMap((c) => {
      const left = s.deck.filter(x => x === c).length
      const total = Math.max(left, full(c))
      return Array.from({ length: total }, (_, i) => `<div class="mini ${c} ${i < left ? '' : 'gone'}">${c === 'viral' ? '×2' : c === 'crash' ? '!' : c}</div>`)
    }).join('')
    if (s.phase === 'crash') return
    const risk = Math.round(crashRisk(s) * 100)
    const pct = this.$('.pct')
    pct.textContent = `${risk}%`
    pct.className = `pct ${risk >= 35 ? 'hot' : risk >= 18 ? 'warm' : ''}`
  }

  private setLabels(s: State) {
    const box = this.$('.p-labels')
    if (this.labels.length !== s.tiles.length) {
      box.innerHTML = s.tiles.map(() => '<div class="label"><b></b><span></span><small></small></div>').join('')
      this.labels = [...box.querySelectorAll<HTMLElement>('.label')]
    }
    s.tiles.forEach((t, i) => {
      this.count(i, t.users)
      this.labels[i]!.querySelector('b')!.className = t.owner === null ? '' : `p${t.owner}`
      this.labels[i]!.querySelector('span')!.textContent = marketName(t.market)
      this.labels[i]!.querySelector('small')!.textContent = t.perk === 'pivot' ? '+1 PIVOT' : t.perk === 'prove' ? '+1 PROVE IT' : ''
    })
  }

  count(i: number, users: number, owner?: PlayerId | null) {
    const b = this.labels[i]!.querySelector('b')!
    b.textContent = users ? String(users) : ''
    if (owner !== undefined && owner !== null) b.className = `p${owner}`
  }

  /** The bottom bar wears the colour of whoever is up. */
  turnOf(p: PlayerId | null) {
    this.$('.p-bar').className = p === null ? 'p-bar' : `p-bar p${p}`
  }

  /** Turn nameable markets into yellow bubbles. null = plain labels. */
  setNameable(s: State, list: number[] | null, only: number | null = null) {
    this.labels.forEach((el, i) => {
      const can = !!list?.includes(i)
      el.className = `label ${can ? 'can' : (list && !can) || (only !== null && only !== i) ? 'off' : ''}`
      if (can) el.dataset.cmd = `market:${s.tiles[i]!.market}`
      else delete el.dataset.cmd
    })
  }

  /** Name only these markets; on the smaller teaching board all 18 names would collide. */
  onlyLabels(list: number[]) {
    this.labels.forEach((el, i) => el.classList.toggle('mute', !list.includes(i)))
  }

  private pin() {
    if (!this.labels.length || this.$('.p-labels').classList.contains('hidden')) return
    this.labels.forEach((el, i) => {
      const a = this.scene.anchor(i)
      el.style.transform = `translate(${(a.x / this.s).toFixed(1)}px, ${(a.y / this.s).toFixed(1)}px) translate(-50%, -50%)`
    })
  }

  // ---------------------------------------------------------- prompt bar

  prompt(lead: string, commands: CommandSpec[], also: CommandSpec[] = []) {
    const bubble = (c: CommandSpec, cls = '') => `<div class="say ${cls}" data-cmd="${c.id}">${c.say}</div>`
    this.$('.p-prompt').innerHTML = (lead ? `<em>${esc(lead)}</em>` : '') + commands.map(c => bubble(c)).join('')
    this.$('.p-also').innerHTML = also.map(c => bubble(c, 'small')).join('')
  }

  /** Marks the bottom bar while nothing counts yet. */
  practiceBadge() {
    this.$('.p-also').insertAdjacentHTML('afterbegin', '<div class="badge">PRACTICE</div>')
  }

  /** Pulse everything that can be said, for players who went quiet or were not understood. */
  nudge() {
    for (const el of this.root.querySelectorAll<HTMLElement>('[data-cmd]')) {
      el.classList.remove('nudge')
      void el.offsetWidth
      el.classList.add('nudge')
    }
  }

  said(id: string) {
    for (const el of this.root.querySelectorAll<HTMLElement>(`[data-cmd="${id}"]`)) el.classList.add('said')
  }

  // ---------------------------------------------------------- mic

  level(v: number) {
    this.$('.p-mic').style.setProperty('--level', v.toFixed(2))
  }

  hearing(text: string) {
    this.$('.p-mic span').textContent = text
    const box = this.root.querySelector('.heard')
    if (box && text) box.textContent = text.toUpperCase().slice(0, 24)
  }

  unmatched() {
    const m = this.$('.p-mic')
    m.classList.remove('huh')
    void m.offsetWidth
    m.classList.add('huh')
  }

  micStatus(status: VoiceStatus, detail?: string) {
    const m = this.$('.p-mic')
    const on = status === 'listening' || status === 'reconnecting'
    m.classList.toggle('deaf', !on)
    const text: Partial<Record<VoiceStatus, string>> = {
      denied: 'Mic blocked. Allow it in the address bar, then click anywhere.',
      unsupported: 'No voice here. Use Chrome, or click.',
      starting: 'Warming up mic...',
      error: detail ? `Mic trouble: ${detail}` : 'Mic trouble. Click to play.'
    }
    this.$('.p-mic span').textContent = status === 'starting' ? text.starting! : ''
    this.drop('micwarn')
    if (!on && status !== 'starting' && text[status]) this.mount('micwarn', 'p-micwarn', esc(text[status]))
  }

  // ---------------------------------------------------------- the push

  stage(s: State | null) {
    this.$('.p-stage').classList.toggle('hidden', !s)
    if (!s) {
      this.$('.p-cards').innerHTML = ''
      return
    }
    this.$('.p-cards').innerHTML = s.drawn.map(c => `<div class="card up"><div>${cardFace(c)}<div class="face back">P!</div></div></div>`).join('')
    this.pot(s.pot)
    this.effect(s)
  }

  pot(n: number, pop = false) {
    const b = this.$('.p-pot b')
    b.textContent = String(n)
    if (pop) {
      b.classList.remove('pop')
      void b.offsetWidth
      b.classList.add('pop')
    }
  }

  clearEffect() {
    this.$('.p-effect').textContent = ''
  }

  /** What SHIP IT would do right now, in words. */
  effect(s: State) {
    const el = this.$('.p-effect')
    if (s.target === null) {
      el.textContent = ''
      return
    }
    const t = s.tiles[s.target]!
    const name = marketName(t.market)
    const pot = s.pot
    let text: string
    if (t.owner === s.active) text = pot ? `${name} grows ${t.users} → ${Math.min(RULES.cap, t.users + pot)}` : `Growing ${name}, now ${t.users}`
    else if (t.owner === null) text = pot ? `Launches ${name} with ${Math.min(RULES.cap, pot)}` : `Launching ${name}`
    else if (pot > t.users) text = `Captures ${name} with ${Math.min(RULES.cap, pot - t.users)} left`
    else if (pot === t.users && pot) text = `Wipes out ${name}, 1 more to capture`
    else text = `${t.users - pot + 1} ${pot ? 'more ' : ''}to capture ${name}`
    if (pot && (t.owner === null || (t.owner !== s.active && pot > t.users))) {
      const after = structuredClone(s)
      Object.assign(after.tiles[s.target]!, { owner: s.active, users: 1 })
      const deal = s.deals.find(d => d && chain(after, s.active, d))
      if (deal) text += ` + ${money(deal.points)} deal`
    }
    el.textContent = text
  }

  /** Slide in a face-down card; the returned function turns it over. */
  dealCard(card: Card, tense: boolean): () => void {
    const el = document.createElement('div')
    el.className = `card ${tense ? 'tense' : ''}`
    el.innerHTML = `<div>${cardFace(card)}<div class="face back">P!</div></div>`
    this.$('.p-cards').append(el)
    return () => {
      el.classList.remove('tense')
      void el.offsetWidth
      el.classList.add('up')
    }
  }

  // ---------------------------------------------------------- takeovers

  private mount(layer: string, cls: string, html: string) {
    this.drop(layer)
    const el = document.createElement('div')
    el.dataset.layer = layer
    el.className = cls
    el.innerHTML = html
    this.root.append(el)
    return el
  }

  drop(layer: string) {
    this.root.querySelector(`[data-layer="${layer}"]`)?.remove()
  }

  /** Countdown slab. Returns a setter for the fuse, 1 (full) to 0. */
  slab(kind: 'dare' | 'crash', who: PlayerId, title: string, cmd: CommandSpec, { sub, foot, corner }: SlabExtra = {}) {
    const el = this.mount(
      'slab',
      `p-slab ${kind} p${who} ${sub || foot ? 'tall' : ''}`,
      `<div class="fuse"><i></i></div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}
      <div class="say big" data-cmd="${cmd.id}">${cmd.say}</div>${foot ? `<small>${foot}</small>` : ''}${corner ? `<div class="say small corner" data-cmd="${corner.id}">${corner.say}</div>` : ''}`
    )
    const fuse = el.querySelector<HTMLElement>('.fuse i')!
    return (k: number) => {
      fuse.style.transform = `scaleX(${k})`
    }
  }

  banner(who: PlayerId, title: string, sub: string, stay = false) {
    this.mount('banner', `p-banner p${who} ${stay ? 'stay' : ''}`, `<h1>${esc(title)}</h1><p>${esc(sub)}</p>`)
  }

  /** Teaching card. Placed so it never covers what it talks about. */
  coach(place: 'top' | 'top wide' | 'left' | 'center' | 'low', title: string, body: string, note = '') {
    this.mount('coach', `p-coach ${place}`, `<h2>${esc(title)}</h2><p>${esc(body)}</p>${note ? `<small>${esc(note)}</small>` : ''}`)
  }

  /** One-line tip above the bottom bar; the board slides up to make room. */
  hint(text: string | null) {
    if (text) this.mount('hint', 'p-hint', `<b>TIP</b><span>${esc(text)}</span>`)
    else this.drop('hint')
    this.fit()
  }

  news(s: State, e: Extract<GameEvent, { type: 'news' }>, foot = '') {
    const n = NEWS[e.id as NewsId]
    const name = e.tiles.length ? marketName(s.tiles[e.tiles[0]!]!.market) : ''
    const sub = e.player === undefined ? n.effect : `${this.names[e.player]} gets a PIVOT`
    this.mount('news', 'p-news', `<header>THE BURN RATE: BREAKING NEWS</header><h1>${n.headline.replace('%', name)}</h1><p>${esc(sub)}</p>${foot ? `<small>${esc(foot)}</small>` : ''}`)
  }

  screen(cls: string, html: string) {
    return this.mount('screen', `screen ${cls}`, html)
  }

  nameable(s: State) {
    return targets(s).map(i => s.tiles[i]!.market)
  }

  rivalName(s: State) {
    return this.names[rival(s.active)]
  }

  static face = cardFace
  static esc = esc
}
