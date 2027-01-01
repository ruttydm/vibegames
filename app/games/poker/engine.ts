import { rankOf, shuffled, suitOf, type Card } from '../auldlangsea/cards'
import { decide, fullDeck, keep, nature, odds, toss, type Nature, type Random } from './bots'
import { bestCards, core, handName, NOTHING, value, type Rule } from './hands'
import { ALL, isMix, MIXES, variant, type Bet, type GameId, type VariantId } from './variants'

export const SEATS = 8
/** A full box */
export const BOX = 100
export const CLOCKS = [20, 45, 0]
export const FORMATS = ['knockout', 'friendly'] as const
/** The big blind of each level. The small one is half of it. */
export const LEVELS = [2, 4, 6, 10, 16, 24, 40, 60, 100, 160, 240, 400]
export const HANDS_PER_LEVEL = 8
/** You can still sit down in a knockout during these levels. */
const LATE = 2
/** In a fixed-limit game: one bet and three raises */
const CAP = 4
const PAUSES = { deal: 900, settle: 1100, runout: 1900, bot: 900, away: 1200, choose: 20000, name: 2600, tossing: 30000 }
const NAMES = ['Ember', 'Smokey', 'Wick', 'Cinder', 'Flint', 'Tinder', 'Blaze', 'Sooty', 'Ash', 'Torch']

export type Phase = 'lobby' | 'choose' | 'deal' | 'bet' | 'draw' | 'toss' | 'settle' | 'show' | 'final'
export interface Player {
  id: number
  name: string
  bot: boolean
  online: boolean
  /** Missed a turn; the table doesn't wait long until they are back. */
  away: boolean
  stack: number
  /** Boxes of matches they took, the first one included */
  boxes: number
  /** In this betting round */
  bet: number
  state: 'in' | 'folded' | 'allin' | 'out'
  /** Their cards as everyone sees them; null is face down */
  cards: (Card | null)[]
  /** The last thing they did this round */
  last?: string
  /** How many cards they changed in the last draw */
  drew?: number
  won: number
  /** Where they finished in a knockout */
  place?: number
  ready: boolean
}
export interface Pot { size: number; who: number[] }
export interface Win {
  pot: number
  size: number
  /** With two halves: which one */
  half?: 'high' | 'low' | 'badugi'
  who: number[]
  /** The winning hand, or nothing when everyone else folded */
  hand?: string
  cards?: Card[]
}
export interface PokerView {
  code: string
  tv: boolean
  solo: boolean
  phase: Phase
  serial: number
  end: number
  duration: number
  paused: number | null
  game: GameId
  format: typeof FORMATS[number]
  /** Seconds for a turn; 0 is no clock */
  clock: number
  players: Player[]
  hand: number
  /** What is being played right now */
  variant: VariantId
  bet: Bet
  level: number
  big: number
  ante: number
  button: number
  street: number
  board: Card[]
  pots: Pot[]
  /** All matches on the table, this round's bets included */
  total: number
  /** Whose turn it is */
  turn: number | null
  /** The bet to match */
  call: number
  /** During an all-in: everyone's chance, in percent */
  chances?: Record<number, number>
  wins?: Win[]
  /** What everybody had at the showdown */
  hands?: Record<number, string>
  /** A game that wasn't played in the last hand: say its name */
  fresh: boolean
  /** The evening ends after this hand. */
  last: boolean
}
export interface Choice { call: number; min?: number; max?: number }
export interface PokerMine {
  cards: { card: Card; up: boolean }[]
  /** What you have so far */
  hand: string[]
  best: Card[]
  choice?: Choice
}
interface Secret { cards: { card: Card; up: boolean }[]; nature: Nature }

/** One evening of poker. The server runs it, because every hand is a secret. */
export class Poker {
  view: PokerView
  private secrets = new Map<number, Secret>()
  private deck: Card[] = []
  /** Thrown away this hand; shuffled again when the deck runs out */
  private muck: Card[] = []
  /** Matches put in by each player over the whole hand */
  private put = new Map<number, number>()
  /** Who has spoken since the last full raise */
  private spoke = new Set<number>()
  private raise = 0
  /** The bet at the last full raise */
  private full = 0
  private heat = 0
  private order: number[] = []
  private before = new Map<number, number>()
  /** Hands left before a mix moves on */
  private rest = 0
  private spot = -1

  constructor(code: string, tv: boolean, solo: boolean, private random: Random = Math.random) {
    this.view = {
      code, tv, solo, phase: 'lobby', serial: 0, end: 0, duration: 0, paused: null, game: 'holdem', format: 'knockout', clock: solo ? 0 : 45,
      players: [], hand: 0, variant: 'holdem', bet: 'no', level: 0, big: LEVELS[0]!, ante: 0, button: -1, street: 0, board: [], pots: [], total: 0, turn: null, call: 0, fresh: false, last: false
    }
  }

  // ---- People

  player(id: number | null) {
    return this.view.players.find(player => player.id === id)
  }
  has(id: number) {
    return this.player(id)?.bot === false
  }
  private get game() {
    return variant(this.view.variant)
  }
  private get street() {
    return this.game.streets[this.view.street]!
  }
  /** Everyone who still has cards */
  private get live() {
    return this.view.players.filter(({ state }) => state === 'in' || state === 'allin')
  }
  /** Everyone who can still bet */
  private get able() {
    return this.view.players.filter(({ state }) => state === 'in')
  }
  /** Too far into a knockout for a newcomer with one box */
  get late() {
    return this.view.format === 'knockout' && this.view.level >= LATE
  }
  add(name: string, bot = false) {
    const { view } = this, { players, phase } = view
    const playing = phase !== 'lobby' && phase !== 'final'
    // In a running game a newcomer takes an empty chair.
    if (players.length >= SEATS) return 'full' as const
    if (playing && this.late) return 'late' as const
    let id = 0
    while (this.player(id) || this.secrets.has(id)) id++
    let free = name
    for (let n = 2; players.some(player => player.name === free); n++) free = `${name} ${n}`
    players.push({ id, name: free, bot, online: true, away: false, stack: BOX, boxes: 1, bet: 0, state: 'out', cards: [], won: 0, ready: false })
    this.secrets.set(id, { cards: [], nature: nature(this.random) })
    return id
  }
  addBot() {
    if (this.view.phase !== 'lobby') return
    const taken = this.view.players.map(({ name }) => name)
    return this.add(shuffled(NAMES.filter(name => !taken.includes(name)), this.random)[0]!, true)
  }
  remove(id: number) {
    this.view.players = this.view.players.filter(player => player.id !== id)
    this.secrets.delete(id)
  }
  online(id: number, on: boolean) {
    const player = this.player(id), { view } = this
    if (!player || player.bot) return
    player.online = on
    // Without a clock there is only one while somebody is gone.
    if (on && !view.clock && view.turn === id && ['bet', 'draw', 'choose'].includes(view.phase)) Object.assign(view, { end: 0, duration: 0 })
  }
  leave(id: number) {
    const player = this.player(id), { phase } = this.view
    if (!player) return
    if (phase === 'lobby') return this.remove(id)
    if (phase === 'final' || !player.stack && player.state === 'out') player.online = false
    // The computer takes over the chair, so the matches stay in the game.
    else Object.assign(player, { bot: true, away: false, online: true })
  }

  /** What only this player may know */
  mine(id: number): PokerMine | undefined {
    const secret = this.secrets.get(id), player = this.player(id), { view, game } = this
    if (!secret || !player) return
    const cards = secret.cards.map(({ card }) => card), playing = cards.length > 0 && player.state !== 'folded'
    const rules = game.rules.filter(() => playing)
    // A low needs five cards before it means something.
    const known = rules.filter(rule => rule !== 'eight' || value(rule, game.use, cards, view.board) !== NOTHING)
    return {
      cards: secret.cards,
      hand: known.map(rule => handName(rule, game.use, cards, view.board)),
      best: known.length ? core(known[0]!, game.use, cards, view.board) : [],
      ...(view.phase === 'bet' && view.turn === id && { choice: this.choice(player) })
    }
  }

  // ---- Time

  private go(phase: Phase, ms: number, now: number) {
    const { view } = this
    Object.assign(view, { phase, serial: view.serial + 1, duration: ms, end: ms ? now + ms : 0, paused: null })
  }
  pause(now: number, on: boolean) {
    const { view } = this
    if (!view.end || on === (view.paused !== null)) return
    if (on) view.paused = Math.max(0, view.end - now)
    else {
      view.end = now + view.paused!
      view.paused = null
    }
  }
  tick(now: number) {
    const { view } = this
    if (view.paused !== null) return false
    const limit = this.hurry()
    if (limit && (!view.end || view.end > now + limit)) {
      Object.assign(view, { duration: limit, end: now + limit })
      return true
    }
    if (!view.end || now < view.end) return false
    this.advance(now)
    return true
  }
  /** The table waits for someone who is gone, or who gave their chair to the computer. */
  private hurry() {
    const { view } = this
    if (!['bet', 'draw', 'toss', 'choose'].includes(view.phase)) return 0
    const slow = view.phase === 'toss' ? this.live.filter(({ ready }) => !ready) : [this.player(view.turn)!]
    if (slow.every(({ bot }) => bot)) return 3000
    return slow.every(({ bot, online }) => bot || !online) ? 20000 : 0
  }
  advance(now: number) {
    switch (this.view.phase) {
      case 'choose': return this.choose(MIXES.choice.games[Math.floor(this.random() * ALL.length)]!, now)
      case 'deal': return this.open(now)
      case 'bet': return this.timeout(now)
      case 'draw': return this.timeout(now)
      case 'toss': return this.timeout(now)
      case 'settle': return this.onward(now)
      case 'show': return this.next(now)
    }
  }
  private timeout(now: number) {
    const { view } = this
    if (view.phase === 'toss') {
      for (const player of this.live) {
        if (player.ready) continue
        this.throwAway(player, toss(this.game, this.hole(player.id), this.street.toss!, view.board, this.random))
      }
      return this.deal(now, true)
    }
    const player = this.player(view.turn)!
    if (player.bot) return view.phase === 'bet' ? this.botBets(player, now) : this.draw(player, this.discards(player), now)
    player.away = true
    if (view.phase === 'draw') return this.draw(player, [], now)
    this.act(player, player.bet < view.call ? { do: 'fold' } : { do: 'check' }, now)
  }

  // ---- The evening

  lobby(now: number) {
    const { view } = this
    for (const { id, online } of view.players) if (!online) this.remove(id)
    for (const player of view.players) Object.assign(player, { stack: BOX, boxes: 1, state: 'out', place: undefined })
    this.clear()
    Object.assign(view, { hand: 0, level: 0, big: LEVELS[0], button: -1, last: false })
    this.go('lobby', 0, now)
  }
  start(now: number) {
    const { view } = this
    if (view.phase !== 'lobby' || view.players.length < 2) return
    view.button = Math.floor(this.random() * view.players.length)
    this.rest = 0
    this.spot = -1
    this.next(now)
  }
  /** Everything from the last hand goes off the table. */
  private clear() {
    const { view } = this
    for (const player of view.players) {
      Object.assign(player, { bet: 0, cards: [], last: undefined, drew: undefined, won: 0, ready: false, state: 'out' })
      this.secrets.get(player.id)!.cards = []
    }
    this.put.clear()
    Object.assign(view, { board: [], pots: [], total: 0, turn: null, call: 0, chances: undefined, wins: undefined, hands: undefined, street: 0 })
  }
  private next(now: number) {
    const { view } = this, { players } = view
    this.clear()
    if (view.format === 'friendly') {
      for (const player of players) {
        if (player.stack) continue
        player.stack = BOX
        player.boxes++
      }
    }
    const alive = players.filter(({ stack }) => stack)
    // When the last person is out, the computers need not play on.
    if (view.last || alive.length < 2 || !alive.some(({ bot }) => !bot)) return this.finish(now)
    view.hand++
    if (view.format === 'knockout') view.level = Math.min(LEVELS.length - 1, Math.floor((view.hand - 1) / HANDS_PER_LEVEL))
    view.big = LEVELS[view.level]!
    view.button = this.after(view.button, ({ stack }) => stack > 0)
    if (view.game === 'choice') {
      const dealer = players[view.button]!
      view.turn = dealer.id
      return this.go('choose', dealer.bot || !dealer.online || dealer.away ? 1500 : view.clock ? PAUSES.choose : 0, now)
    }
    if (isMix(view.game)) {
      const { games } = MIXES[view.game]
      if (--this.rest < 0) {
        this.rest = alive.length - 1
        if (view.game === 'surprise') this.spot = (this.spot + 1 + Math.floor(this.random() * (games.length - 1)) + games.length) % games.length
        else this.spot = (this.spot + 1) % games.length
      }
      return this.choose(games[this.spot]!, now)
    }
    this.choose(view.game, now)
  }
  /** The next seat around the table that fits, as a place in the list */
  private after(from: number, fits: (player: Player) => boolean) {
    const { players } = this.view
    for (let step = 1; step <= players.length; step++) {
      const at = (from + step) % players.length
      if (fits(players[at]!)) return at
    }
    return from
  }
  private choose(id: VariantId, now: number) {
    const { view } = this, fresh = view.hand === 1 || id !== view.variant
    view.variant = id
    view.fresh = fresh
    view.bet = this.game.bet
    view.turn = null
    this.shuffle()
    const { players } = view, ante = this.game.family === 'stud'
    for (const player of players) if (player.stack) player.state = 'in'
    view.ante = ante ? Math.max(1, Math.round(view.big / 5)) : 0
    this.before = new Map(players.map(({ id, stack }) => [id, stack]))
    for (const player of this.able) {
      this.put.set(player.id, 0)
      if (ante) this.pay(player, view.ante, true)
    }
    // The big blind counts as the first bet.
    Object.assign(this, { raise: view.big, full: 0, heat: ante ? 0 : 1 })
    if (!ante) {
      // With two players the dealer has the small blind.
      const two = this.live.length === 2, small = two ? view.button : this.after(view.button, ({ state }) => state === 'in'), big = this.after(small, ({ state }) => state === 'in')
      this.pay(players[small]!, view.big / 2)
      this.pay(players[big]!, view.big)
      players[small]!.last = 'Small blind'
      players[big]!.last = 'Big blind'
      view.call = this.full = view.big
      this.opener = big
    }
    this.deal(now, false, fresh ? PAUSES.name : PAUSES.deal)
  }
  /** Who posted the big blind: the next one speaks first. */
  private opener = 0

  private finish(now: number) {
    const { view } = this
    const rank = (player: Player) => view.format === 'friendly' ? player.stack - player.boxes * BOX : player.stack
    const left = view.players.filter(({ place }) => place === undefined)
    for (const player of left) player.place = 1 + left.filter(other => rank(other) > rank(player)).length
    view.turn = null
    this.go('final', 0, now)
  }

  // ---- Cards

  private shuffle() {
    this.deck = shuffled(fullDeck(this.game.short), this.random)
    this.muck = []
  }
  private card() {
    if (!this.deck.length) {
      this.deck = shuffled(this.muck, this.random)
      this.muck = []
    }
    return this.deck.pop()!
  }
  private hole(id: number) {
    return this.secrets.get(id)!.cards.map(({ card }) => card)
  }
  private give(player: Player, up: boolean) {
    const card = this.card()
    this.secrets.get(player.id)!.cards.push({ card, up })
    player.cards.push(up ? card : null)
  }
  /** Deal this street. After throwing cards away, the rest of it follows. */
  private deal(now: number, tossed = false, ms = PAUSES.deal) {
    const { view, street } = this, { players } = view
    if (!tossed) {
      const { down = 0, up = 0 } = street, seats = players.map((_, i) => players[(view.button + 1 + i) % players.length]!).filter(player => this.live.includes(player))
      if (down + up && (down + up) * seats.length > this.deck.length + this.muck.length) {
        // A full table of stud runs out of cards: one card on the table for all.
        view.board.push(this.card())
      } else {
        for (let i = 0; i < down; i++) for (const player of seats) this.give(player, false)
        for (let i = 0; i < up; i++) for (const player of seats) this.give(player, true)
      }
      if (street.toss) {
        for (const player of players) player.ready = false
        for (const player of this.live) if (player.bot) this.throwAway(player, toss(this.game, this.hole(player.id), street.toss, view.board, this.random))
        if (this.live.some(({ ready }) => !ready)) {
          const slow = this.live.some(({ ready, online, away }) => !ready && online && !away)
          return this.go('toss', slow ? view.clock ? Math.max(view.clock * 1000, PAUSES.tossing) : 0 : PAUSES.away, now)
        }
      }
    }
    for (let i = 0; i < (street.board ?? 0); i++) view.board.push(this.card())
    this.go('deal', ms, now)
  }
  private throwAway(player: Player, cards: Card[]) {
    const secret = this.secrets.get(player.id)!
    secret.cards = secret.cards.filter(({ card }) => !cards.includes(card))
    player.cards = secret.cards.map(() => null)
    this.muck.push(...cards)
    player.ready = true
  }
  private discards(player: Player) {
    const cards = this.hole(player.id), left = this.game.streets.slice(this.view.street).filter(({ draw }) => draw).length
    const held = keep(this.game, cards, left)
    return cards.filter(card => !held.includes(card))
  }

  /** The cards of this street are out: draw, or bet. */
  private open(now: number) {
    const { view, street } = this
    if (street.draw && this.order.length === 0 && view.turn === null) {
      const { players } = view
      for (const player of players) player.drew = undefined
      this.order = players.map((_, i) => players[(view.button + 1 + i) % players.length]!).filter(player => this.live.includes(player)).map(({ id }) => id)
      return this.drawer(now)
    }
    this.round(now)
  }
  private drawer(now: number) {
    const { view } = this, id = this.order.shift()
    if (id === undefined) {
      view.turn = null
      return this.round(now)
    }
    view.turn = id
    this.go('draw', this.patience(this.player(id)!), now)
  }
  /** How long to wait for someone */
  private patience({ bot, online, away }: Player) {
    // With only computers left in the hand, nobody wants to wait for them.
    if (bot) return this.live.some(({ bot }) => !bot) ? PAUSES.bot + Math.floor(this.random() * 900) : 350
    if (away) return online ? 3000 : PAUSES.away
    return this.view.clock ? this.view.clock * 1000 : online ? 0 : 20000
  }
  private draw(player: Player, cards: Card[], now: number) {
    const secret = this.secrets.get(player.id)!
    secret.cards = secret.cards.filter(({ card }) => !cards.includes(card))
    for (let i = 0; i < cards.length; i++) secret.cards.push({ card: this.card(), up: false })
    // Only now: nobody gets their own cards back.
    this.muck.push(...cards)
    player.cards = secret.cards.map(() => null)
    player.drew = cards.length
    player.last = cards.length ? `Drew ${cards.length}` : 'Stood pat'
    this.drawer(now)
  }

  // ---- Betting

  private pay(player: Player, amount: number, ante = false) {
    const { view } = this, paid = Math.min(amount, player.stack)
    player.stack -= paid
    if (!ante) player.bet += paid
    this.put.set(player.id, (this.put.get(player.id) ?? 0) + paid)
    view.total += paid
    if (!player.stack) player.state = 'allin'
    return paid
  }
  /** The open cards of a stud hand, as a number: higher is the one that speaks */
  private showing(player: Player, rule: Rule) {
    return value(rule, 'own', player.cards.filter(card => card !== null))
  }
  /** Start a betting round, unless there is nobody left to bet. */
  private round(now: number) {
    const { view, game } = this, { players } = view, first = view.street === 0, stud = game.family === 'stud'
    this.spoke.clear()
    if (!first) {
      Object.assign(this, { raise: view.big, full: 0, heat: 0 })
      view.call = 0
    }
    if (first && stud) {
      // The worst open card has to start: the lowest, or the highest when low wins. Suits break a tie.
      const suit = (card: Card) => [3, 1, 2, 0][suitOf(card)]!, low = game.rules[0] === 'ace5'
      const key = ({ cards }: Player) => {
        const card = cards.find(card => card !== null)!
        return low ? -((rankOf(card) + 1) % 13 * 4 + suit(card)) : rankOf(card) * 4 + suit(card)
      }
      const starter = this.able.length ? this.able.reduce((a, b) => key(a) < key(b) ? a : b) : undefined
      if (starter) {
        this.pay(starter, view.big / 2)
        starter.last = 'Brings it in'
        view.call = starter.bet
        this.spoke.add(starter.id)
        view.turn = starter.id
      }
      return this.turn(now, starter ? players.indexOf(starter) : view.button)
    }
    if (stud) {
      const rule = game.rules[0] === 'ace5' ? 'ace5' : 'high'
      const seats = players.map((_, i) => players[(view.button + 1 + i) % players.length]!).filter(({ state }) => state === 'in')
      const best = Math.max(...seats.map(player => this.showing(player, rule)))
      const starter = seats.find(player => this.showing(player, rule) === best)
      return this.turn(now, starter ? players.indexOf(starter) - 1 : view.button)
    }
    this.turn(now, first ? this.opener : view.button)
  }
  /** The next one to speak after this seat, or the end of the round */
  private turn(now: number, from: number) {
    const { view, able } = this
    if (this.live.length < 2) return this.settle(now)
    // Against a blind that is all in for less, there is nothing left to call.
    const covers = ({ id }: Player) => this.live.every(other => other.id === id || this.put.get(other.id)! <= this.put.get(id)!)
    const waiting = (player: Player) => player.state === 'in' && (able.length > 1 ? player.bet < view.call || !this.spoke.has(player.id) : !covers(player))
    const at = this.after((from + view.players.length) % view.players.length, waiting), player = view.players[at]!
    if (!waiting(player)) return this.settle(now)
    view.turn = player.id
    this.go('bet', this.patience(player), now)
  }
  /** What somebody may do on their turn */
  choice(player: Player): Choice {
    const { view, street } = this, call = Math.min(player.stack, view.call - player.bet), all = player.bet + player.stack
    const rivals = this.able.some(({ id }) => id !== player.id)
    if (!rivals || all <= view.call || this.spoke.has(player.id)) return { call }
    if (view.bet === 'fixed') {
      if (this.heat >= CAP) return { call }
      const unit = street.big ? view.big * 2 : view.big, to = view.call < unit ? unit : view.call + unit
      return { call, min: Math.min(to, all), max: Math.min(to, all) }
    }
    const most = view.bet === 'pot' ? Math.min(all, view.call + view.total + view.call - player.bet) : all
    return { call, min: Math.min(view.call + Math.max(this.raise, view.big), most), max: most }
  }
  private act(player: Player, move: { do: 'fold' | 'check' | 'call' } | { do: 'raise'; to: number }, now: number) {
    const { view } = this, { call, min, max } = this.choice(player)
    if (move.do === 'raise' && min !== undefined && max !== undefined) {
      const to = Math.min(max, Math.max(min, Math.round(move.to))), fresh = view.call === 0, before = view.call
      this.pay(player, to - player.bet)
      view.call = to
      // A small all-in doesn't give the others a new chance to raise, but small ones add up.
      if (to - this.full >= (view.bet === 'fixed' ? (this.street.big ? view.big * 2 : view.big) / 2 : this.raise)) {
        this.raise = Math.max(this.raise, to - before)
        this.full = to
        this.spoke.clear()
        this.heat++
      }
      player.last = player.state === 'allin' ? 'All in' : `${fresh ? 'Bets' : 'Raises to'} ${to}`
    } else if (move.do === 'fold' && call) {
      player.state = 'folded'
      player.last = 'Folds'
      player.cards = []
      this.muck.push(...this.hole(player.id))
    } else {
      this.pay(player, call)
      player.last = player.state === 'allin' ? 'All in' : call ? `Calls ${call}` : 'Checks'
    }
    this.spoke.add(player.id)
    this.turn(now, view.players.indexOf(player))
  }
  /** A computer player looks at its own cards and the table, like everyone else. */
  private botBets(player: Player, now: number) {
    const { view, game } = this, { call, min, max } = this.choice(player), rivals = this.live.filter(({ id }) => id !== player.id)
    const cards = this.hole(player.id)
    const share = odds(game, [{ cards }, ...rivals.map(({ cards }) => ({ cards: cards.filter(card => card !== null) }))], {
      board: view.board, streets: game.streets.slice(view.street + 1), dead: [], random: this.random, own: cards.length,
      samples: game.use === 'two' ? 70 : 130
    })[0]!
    this.act(player, decide({
      share, rivals: rivals.length, pot: view.total, call, stack: player.stack, min, max, bet: view.call, heat: this.heat - (view.street || view.ante ? 0 : 1), big: view.big, fixed: view.bet === 'fixed'
    }, this.secrets.get(player.id)!.nature, this.random), now)
  }

  /** The round is over: bets go to the middle. */
  private settle(now: number) {
    const { view } = this
    // Nobody matched the last part of this bet, so it goes back.
    const puts = view.players.map(({ id }) => this.put.get(id) ?? 0).sort((a, b) => b - a), over = puts[0]! - (puts[1] ?? 0)
    const top = view.players.find(({ id }) => (this.put.get(id) ?? 0) === puts[0])!
    if (over > 0 && top.bet >= over) {
      top.stack += over
      top.bet -= over
      this.put.set(top.id, puts[0]! - over)
      view.total -= over
      if (top.state === 'allin') top.state = 'in'
    }
    view.turn = null
    this.order = []
    view.pots = this.split()
    const alone = this.live.length < 2, done = alone || view.street === this.game.streets.length - 1
    if (!done && this.able.length < 2) this.reveal()
    this.go('settle', alone ? 500 : view.chances ? PAUSES.runout : PAUSES.settle, now)
  }
  /** Main pot first, then the side pots */
  private split(): Pot[] {
    const pots: Pot[] = [], live = this.live, levels = [...new Set(live.map(({ id }) => this.put.get(id)!))].sort((a, b) => a - b)
    let below = 0
    for (const level of levels) {
      const size = [...this.put.values()].reduce((sum, put) => sum + Math.max(0, Math.min(put, level) - below), 0)
      const who = live.filter(({ id }) => this.put.get(id)! >= level).map(({ id }) => id)
      if (size) pots.push({ size, who })
      below = level
    }
    // What folded players put in above everyone else
    const rest = [...this.put.values()].reduce((sum, put) => sum + Math.max(0, put - below), 0)
    if (rest && pots.length) pots.at(-1)!.size += rest
    return pots
  }
  /** Nobody can bet any more: turn the cards over, when nobody has to choose either. */
  private reveal() {
    const { view, game } = this, left = game.streets.slice(view.street + 1)
    if (left.some(({ draw, toss }) => draw || toss)) return
    const live = this.live
    for (const player of live) player.cards = this.hole(player.id)
    const shares = odds(game, live.map(({ id }) => ({ cards: this.hole(id) })), {
      board: view.board, streets: left, dead: [], random: this.random, own: this.hole(live[0]!.id).length, samples: game.use === 'two' ? 300 : 600
    })
    view.chances = Object.fromEntries(live.map(({ id }, i) => [id, Math.round(shares[i]! * 100)]))
  }
  private onward(now: number) {
    const { view } = this
    for (const player of view.players) {
      player.bet = 0
      if (player.state === 'in') player.last = undefined
    }
    if (this.live.length < 2 || view.street === this.game.streets.length - 1) return this.showdown(now)
    view.street++
    view.call = 0
    this.deal(now, false, view.chances ? 700 : PAUSES.deal)
  }

  // ---- Who wins

  private showdown(now: number) {
    const { view, game } = this, { players } = view, wins: Win[] = [], alone = this.live.length < 2
    if (!alone) {
      view.hands = {}
      for (const player of this.live) {
        player.cards = this.hole(player.id)
        view.hands[player.id] = game.rules.map(rule => handName(rule, game.use, player.cards as Card[], view.board)).filter((name, i) => !i || name !== 'No low').join(' · ')
      }
    }
    view.pots.forEach(({ size, who }, pot) => {
      const pay = (rule: Rule | undefined, amount: number, half?: Win['half']) => {
        const values = who.map(id => rule ? value(rule, game.use, this.hole(id), view.board) : 0), best = Math.max(...values)
        // From the dealer's left; the first ones get the matches that can't be split.
        const winners = who.filter((_, i) => values[i] === best).sort((a, b) => this.seat(a) - this.seat(b))
        winners.forEach((id, i) => {
          const share = Math.floor(amount / winners.length) + (i < amount % winners.length ? 1 : 0), player = this.player(id)!
          player.stack += share
          player.won += share
        })
        const cards = rule && this.hole(winners[0]!)
        wins.push({ pot, size: amount, half, who: winners, ...(cards && { hand: handName(rule, game.use, cards, view.board), cards: winners.flatMap(id => bestCards(rule, game.use, this.hole(id), view.board)) }) })
      }
      if (who.length === 1) return pay(undefined, size)
      const [first, second] = game.rules
      const low = second && who.some(id => value(second, game.use, this.hole(id), view.board) !== NOTHING)
      if (!second || !low) return pay(first, size)
      pay(first, Math.ceil(size / 2), first === 'badugi' ? 'badugi' : 'high')
      pay(second, Math.floor(size / 2), 'low')
    })
    view.wins = wins.filter(({ size }) => size)
    view.pots = []
    view.total = 0
    view.chances = undefined
    for (const player of players) if (player.state !== 'out' && player.stack && player.state !== 'folded') player.state = 'in'
    if (view.format === 'knockout') {
      // Two go out in one hand: the one who started it with more ends higher.
      const out = players.filter(({ stack, place }) => !stack && place === undefined), left = players.filter(({ stack }) => stack).length
      for (const player of out) player.place = left + 1 + out.filter(other => this.before.get(other.id)! > this.before.get(player.id)!).length
    }
    this.go('show', alone ? 2600 : 6500 + (view.wins.length - 1) * 1300, now)
  }
  private seat(id: number) {
    const { players, button } = this.view
    return (players.findIndex(player => player.id === id) - button - 1 + players.length * 2) % players.length
  }

  // ---- Messages

  command(id: number, leads: boolean, data: Record<string, unknown>, now: number) {
    const { view } = this, player = this.player(id), lobby = view.phase === 'lobby'
    if (leads) {
      if (data.start === true && lobby) return this.start(now), view.players.length > 1
      if (data.again === true && view.phase === 'final') return this.lobby(now), true
      if (typeof data.pause === 'boolean') return this.pause(now, data.pause), true
      if (data.skip === true && view.phase === 'show' && view.paused === null) return this.next(now), true
      if (typeof data.last === 'boolean' && !lobby && view.format === 'friendly') return view.last = data.last, true
      if (lobby) {
        if (data.bot === true) return this.addBot() !== undefined
        if (typeof data.game === 'string' && (Object.hasOwn(MIXES, data.game) || ALL.includes(data.game as VariantId))) return view.game = data.game as GameId, true
        if (CLOCKS.includes(data.clock as number)) return view.clock = data.clock as number, true
        if (FORMATS.includes(data.format as never)) return view.format = data.format as PokerView['format'], true
      }
    }
    if (!player || player.bot || view.paused !== null) return false
    if (data.back === true && player.away) return player.away = false, true
    const done = this.play(player, data, now)
    if (done) player.away = false
    return done
  }
  private play(player: Player, data: Record<string, unknown>, now: number) {
    const { view } = this
    if (view.phase === 'toss') {
      const cards = this.chosen(player, data.toss)
      if (player.ready || !this.live.includes(player) || cards?.length !== this.street.toss) return false
      this.throwAway(player, cards!)
      if (this.live.every(({ ready }) => ready)) this.deal(now, true)
      return true
    }
    if (view.turn !== player.id) return false
    if (view.phase === 'choose' && ALL.includes(data.choose as VariantId)) return this.choose(data.choose as VariantId, now), true
    if (view.phase === 'draw') {
      const cards = this.chosen(player, data.draw)
      if (!cards) return false
      this.draw(player, cards, now)
      return true
    }
    if (view.phase !== 'bet') return false
    const { call, min } = this.choice(player)
    if (data.move === 'fold' || (data.move === 'check' && !call) || (data.move === 'call' && call)) this.act(player, { do: data.move }, now)
    else if (data.move === 'raise' && min !== undefined && Number.isSafeInteger(data.to)) this.act(player, { do: 'raise', to: data.to as number }, now)
    else return false
    return true
  }
  /** Cards somebody picked, if they are really theirs */
  private chosen(player: Player, list: unknown) {
    if (!Array.isArray(list)) return
    const cards = this.hole(player.id), picked = [...new Set(list)] as Card[]
    return picked.every(card => cards.includes(card)) ? picked : undefined
  }
}

/** Best first */
export const standings = (view: Pick<PokerView, 'players' | 'format'>) => [...view.players].sort((a, b) =>
  (a.place ?? 0) - (b.place ?? 0) || (view.format === 'friendly' ? b.stack - b.boxes * BOX - a.stack + a.boxes * BOX : b.stack - a.stack) || a.id - b.id)
