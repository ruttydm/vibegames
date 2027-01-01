import { blunder, LEVELS, strain, think } from './bot'
import { at, BELT, edge, hasKing, home, inDanger, inside, moves, play, reach, row, skip, type Laws, type Move, type Piece, type Position, type Side, type Type } from './moves'
import { ARRIVES, CARDS, deal, lawsOf, type CardId, type Played } from './rules'

export const PLAYERS = 8
export const MATCHES = 3
export const COMPUTER = -2
/** Rounds between two rules: for the first four, and for the rest */
export const PACES = [
  { name: 'Slow', gaps: [4, 3], seconds: 60 },
  { name: 'Steady', gaps: [3, 2], seconds: 40 },
  { name: 'Wild', gaps: [1, 1], seconds: 30 }
] as const
/** How long a new rule stays in front of you when others are waiting, in seconds */
const READ = 14
/** The clock drops to this quickly, and then crawls on towards one second. Two bare kings must end too. */
const SHORT = 5

export interface Person { id: number; name: string; side: Side; online: boolean; ready: boolean }
/** A piece as the players see it: with a mask on, or too sooty to tell whose it is */
export interface Seen { id: number; side: 0 | 1 | 2 | 3; type: Type | 'mask' }
export interface Slip { side: Side; who: string; text: string; from?: number; to?: number; n: number }
export interface Happened { from: number; to: number; side: Side; took?: Type; bang?: boolean; n: number }
export interface RuleView {
  code: string
  tv: boolean
  solo: boolean
  phase: 'lobby' | 'card' | 'move' | 'final'
  serial: number
  end: number
  duration: number
  paused: number | null
  pace: number
  level: number
  people: Person[]
  cells: (Seen | null)[]
  turn: Side
  round: number
  /** The piece each side moved last, for "no encores" */
  moved: [number, number]
  /** Whose turn it is: a player, or COMPUTER */
  mover: number
  matches: [number, number]
  cards: Played[]
  /** The rule that is about to come, and the round it starts in */
  next?: Played
  /** Rules still in the box */
  left: number
  happened?: Happened
  slip?: Slip
  /** Something that needs a word, such as a turn that was skipped */
  note?: string
  result?: { winner: Side; why: string }
}

const STARTS: [Type, number][] = [['rook', 2], ['king', 4]]

/** One game. The server runs it, so that a mask is a mask. */
export class Match {
  view: RuleView
  position: Position = { cells: Array.from({ length: 64 }, () => null), turn: 0, round: 0, last: [-1, -1] }
  laws: Laws = lawsOf([])
  deck: CardId[] = []
  private ids = 0
  private turns: [number, number] = [0, 0]
  private slips = 0
  private plays = 0
  /** The side that the note about a skipped turn is about */
  private stuck?: Side
  /** The computer has already tried something silly this turn. */
  private fumbled = false

  constructor(code: string, tv: boolean, solo: boolean, private random: () => number = Math.random) {
    this.view = {
      code, tv, solo, phase: 'lobby', serial: 0, end: 0, duration: 0, paused: null, pace: 1, level: solo ? 0 : 1, people: [],
      cells: [], turn: 0, round: 0, moved: [-1, -1], mover: COMPUTER, matches: [MATCHES, MATCHES], cards: [], left: 0
    }
  }

  // ---- The table
  person(id: number) {
    return this.view.people.find(person => person.id === id)
  }
  has(id: number) {
    return !!this.person(id)
  }
  team(side: Side) {
    return this.view.people.filter(person => person.side === side)
  }
  mine() {
    return undefined
  }
  add(name: string) {
    const { people } = this.view
    if (people.length >= PLAYERS) return 'full' as const
    let id = 0
    while (this.person(id)) id++
    let free = name
    for (let n = 2; people.some(person => person.name === free); n++) free = `${name} ${n}`
    people.push({ id, name: free, side: this.team(1).length < this.team(0).length ? 1 : 0, online: true, ready: false })
    return id
  }
  remove(id: number) {
    const { view } = this
    view.people = view.people.filter(person => person.id !== id)
    if (view.phase !== 'move' || view.mover !== id) return
    const now = Date.now(), held = view.paused !== null
    this.hand(now)
    if (held) this.pause(now, true)
  }
  online(id: number, on: boolean) {
    const person = this.person(id)
    if (person) person.online = on
  }
  leave(id: number) {
    if (this.view.phase === 'final') this.online(id, false)
    else this.remove(id)
  }

  // ---- The game
  private phase(phase: RuleView['phase'], milliseconds: number, now: number) {
    const { view } = this
    Object.assign(view, { phase, serial: view.serial + 1, duration: milliseconds, end: milliseconds ? now + milliseconds : 0, paused: null })
  }
  /** What everyone may see */
  private show() {
    const { view, position, laws } = this, open = view.phase === 'final' || !!view.result
    Object.assign(view, { turn: position.turn, round: position.round, moved: position.last })
    view.cells = position.cells.map(piece => piece && {
      id: piece.id,
      side: laws.soot && !open && piece.side !== 2 ? 3 : piece.side,
      type: laws.masked && !open && piece.side !== 2 ? 'mask' : piece.type
    })
  }
  lobby(now: number) {
    const { view } = this
    view.people = view.people.filter(({ online }) => online)
    Object.assign(view, { cells: [], cards: [], next: undefined, happened: undefined, slip: undefined, note: undefined, result: undefined, round: 0, left: 0 })
    this.phase('lobby', 0, now)
  }
  start(now: number) {
    const { view } = this
    if (view.phase !== 'lobby' || !view.people.length) return
    this.laws = lawsOf([])
    this.deck = deal(this.random)
    this.turns = [0, 0]
    this.position = { cells: Array.from({ length: 64 }, () => null), turn: 0, round: 0, last: [-1, -1] }
    for (const side of [0, 1] as const) {
      const back = home(side, this.laws)
      for (const [type, x] of STARTS) this.put(at(x, back), side, type)
      for (let x = 1; x <= 6; x++) this.put(at(x, side === 0 ? back - 1 : back + 1), side, 'pawn')
    }
    Object.assign(view, { matches: [MATCHES, MATCHES], cards: [], next: undefined, left: this.deck.length, happened: undefined, slip: undefined, note: undefined, result: undefined })
    this.show()
    this.announce(now)
  }
  private put(cell: number, side: 0 | 1 | 2, type: Type) {
    this.position.cells[cell] = { id: this.ids++, side, type }
  }

  /** The round in which the rule with this number starts */
  private due(number: number) {
    const [early, later] = PACES[this.view.pace]!.gaps
    return Math.min(number + 1, 4) * early + Math.max(0, number - 3) * later
  }
  /** Turn over the next rule one round before it starts, or go on with the game. */
  private announce(now: number) {
    const { view, position } = this, id = this.deck[view.cards.length]
    if (!id || view.next || position.turn !== 0 || position.round < this.due(view.cards.length) - 1) return this.begin(now)
    view.next = { id, round: position.round + 1, cells: this.choose(id) }
    view.left = this.deck.length - view.cards.length - 1
    for (const person of view.people) person.ready = false
    // Alone you read as long as you like.
    this.phase('card', view.solo ? 0 : READ * 1000, now)
  }
  /** The squares a rule will touch, marked before it starts */
  private choose(id: CardId): number[] | undefined {
    const { cells } = this.position, { water, doors } = this.laws
    const free = (cell: number) => !cells[cell] && !water.includes(cell) && !doors.includes(cell)
    const columns = [...Array(8).keys()].map(x => ({ x, key: this.random() })).sort((a, b) => a.key - b.key).map(({ x }) => x)
    /** Empty columns first: a square under a piece is a nasty surprise. */
    const best = (squares: (x: number) => number[]) => columns.map(x => squares(x)).sort((a, b) => b.filter(free).length - a.filter(free).length)
      .filter(list => list.every(cell => !water.includes(cell) && !doors.includes(cell)))
    if (id === 'water') return best(x => [at(x, 2), at(x, 5)]).slice(0, 2).flat()
    if (id === 'doors') return best(x => [at(x, 2), at(7 - x, 5)])[0]
    if (id === 'cow') return [best(x => [at(x, BELT[0])])[0]![0]!]
  }
  private arrive(type: Type) {
    const { position, laws } = this, [low, high] = edge(laws), danger = inDanger(position, 1, laws)
    const columns = [3, 4, 2, 5, 1, 6, 0, 7].filter(x => x >= low && x <= high)
    for (const careful of [true, false]) {
      for (let deep = 0; deep < 4; deep++) {
        for (const x of columns) {
          const spots = [at(x, high - deep), at(x, low + deep)] as const
          if (spots.some(cell => position.cells[cell] || laws.water.includes(cell))) continue
          spots.forEach((cell, side) => this.put(cell, side as Side, type))
          // White moves next, and mustn't win by a present.
          if (!careful || danger || !inDanger(position, 1, laws)) return
          for (const cell of spots) position.cells[cell] = null
        }
      }
    }
  }
  private enact(card: Played) {
    const { view, position } = this, { cells } = position
    view.cards.push(card)
    view.next = undefined
    this.laws = lawsOf(view.cards)
    const arrives = ARRIVES[card.id]
    if (arrives) this.arrive(arrives)
    if (card.id === 'water') for (const cell of card.cells!) cells[cell] = null
    if (card.id === 'last') view.matches = [1, 1]
    if (card.id === 'cow') {
      const spot = card.cells![0]!, free = [...Array(8).keys()].map(i => at((spot + i) % 8, row(spot))).find(cell => !cells[cell])
      if (free !== undefined) this.put(free, 2, 'cow')
    }
    if (this.laws.crown) {
      cells.forEach((piece, cell) => {
        if (piece?.type === 'pawn' && row(cell) === home((1 - piece.side) as Side, this.laws)) cells[cell] = { ...piece, type: 'queen' }
      })
    }
  }

  /** Rounds since the last rule in the box */
  private get overtime() {
    const { view, position, deck } = this
    return view.cards.length === deck.length ? Math.max(0, position.round - this.due(deck.length - 1)) : 0
  }
  get seconds() {
    const { view } = this, base = PACES[view.pace]!.seconds / (view.cards.some(({ id }) => id === 'hurry') ? 2 : 1)
    const fast = Math.ceil((base - SHORT) / 2), { overtime } = this
    return overtime <= fast ? Math.max(SHORT, base - 2 * overtime) : Math.max(1, SHORT - (overtime - fast) / 4)
  }
  private begin(now: number) {
    const { view } = this
    this.fumbled = false
    if (!moves(this.position, this.laws).length) {
      // When nobody can move for two rounds, the clock has to end it.
      let later = this.position
      for (let i = 0; i < 4 && !moves(later, this.laws).length; i++) later = skip(later, this.laws)
      if (moves(later, this.laws).length) {
        this.stuck = this.position.turn
        view.note = `${this.stuck ? 'Black' : 'White'} had no move, so the turn went on.`
        return this.settle(skip(this.position, this.laws), now)
      }
    }
    this.show()
    this.hand(now)
    this.turns[this.position.turn]++
  }
  /** Give the turn to somebody. Teammates take turns. */
  private hand(now: number) {
    const { view, position } = this, team = this.team(position.turn), here = team.filter(({ online }) => online)
    const ready = here.length ? here : team
    view.mover = ready[this.turns[position.turn] % ready.length]?.id ?? COMPUTER
    this.phase('move', view.mover === COMPUTER ? 900 + this.random() * 1400 : this.seconds * 1000, now)
  }

  private finish(winner: Side, why: string, now: number) {
    this.view.result = { winner, why }
    this.view.next = undefined
    this.show()
    this.phase('final', 0, now)
  }
  /** Is somebody without a king? */
  private fallen(now: number, mover: Side) {
    const down = ([0, 1] as const).filter(side => !hasKing(this.position, side))
    if (!down.length) return false
    // Whoever blows up both kings has nobody else to thank.
    const loser = down.length > 1 ? mover : down[0]!
    this.finish((1 - loser) as Side, `${loser ? 'Black' : 'White'} lost the king`, now)
    return true
  }
  /** After a turn: kings, the new round and its rule. */
  private settle(next: Position, now: number) {
    const { view } = this, mover = this.position.turn
    this.position = next
    if (this.fallen(now, mover)) return
    if (view.next && next.turn === 0 && next.round >= view.next.round) {
      this.enact(view.next)
      if (this.fallen(now, mover)) return
    }
    this.show()
    this.announce(now)
  }
  private burn(text: string, now: number, move?: Move) {
    const { view } = this, side = this.position.turn
    view.matches[side]--
    view.slip = { side, who: this.person(view.mover)?.name ?? 'The computer', text, ...move, n: ++this.slips }
    view.note = undefined
    if (view.matches[side] > 0) return false
    this.finish((1 - side) as Side, `${side ? 'Black' : 'White'} lost track`, now)
    return true
  }
  /** Try a move. It is played, or it burns a match. */
  attempt(move: Move, now: number) {
    const { view, position, laws } = this
    if (!moves(position, laws).some(({ from, to }) => from === move.from && to === move.to)) {
      // As long as the dots are there, a wrong tap costs nothing.
      if (laws.dots) return false
      if (!this.burn(this.why(move), now, move)) view.serial++
      return true
    }
    const next = play(position, move, laws), victim = position.cells[move.to]
    view.happened = { ...move, side: position.turn, took: victim?.type, bang: victim?.type === 'bomb', n: ++this.plays }
    view.slip = undefined
    // Whoever was skipped has to read it too.
    if (this.stuck === position.turn) view.note = undefined
    this.settle(next, now)
    return true
  }
  /** Why a move isn't allowed, in words that help next time */
  why({ from, to }: Move) {
    const { position, laws } = this, { cells, turn, last } = position, piece = cells[from], victim = cells[to]
    if (!piece) return 'There is no piece on that square.'
    if (piece.side === 2) return 'That’s the cow. She goes where she likes.'
    if (piece.side !== turn) return 'That piece belongs to the other side.'
    const name = piece.type, like = laws.like[name]
    if (laws.encore && piece.id === last[turn]) return `That ${name} moved in the last turn. No encores.`
    if (laws.hunger && !victim && reach(position, from, laws).includes(to)) return 'There is something to take, so you must take.'
    if (laws.water.includes(to)) return 'There’s water there.'
    if (victim?.side === turn) return `One of your own stands there: a ${victim.type}.`
    if (victim?.type === 'cow') return 'Nobody takes the cow.'
    if (like !== name) return `That’s a ${name}, and it moves like a ${like} now.`
    if (name === 'pawn' && laws.crooked) return 'That’s a pawn. Pawns step diagonally and take straight ahead.'
    return `That’s a ${name}. It can’t go there.`
  }

  private computer(now: number) {
    const { view, position, laws } = this, level = LEVELS[view.level]!
    if (!this.fumbled && this.random() < level.slips * strain(view.cards.length) + this.overtime * 0.02) {
      this.fumbled = true
      const move = blunder(position, view.cards, laws, this.random)
      if (move && !laws.dots) {
        this.attempt(move, now)
        if (view.phase === 'move') this.hand(now)
        return
      }
      if (this.overtime) return this.late(now)
    }
    const next = view.next && lawsOf([...view.cards, view.next])
    const move = think(position, { laws, next: view.level ? next : undefined, change: view.next?.round ?? 0, drowning: view.next?.id === 'water' ? view.next.cells! : [] }, level.depth, this.random, level.wild)
    if (move) this.attempt(move, now)
    else this.settle(skip(position, laws), now)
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
  /** True when something changed. */
  tick(now: number) {
    const { view } = this
    if (!view.end || view.paused !== null || now < view.end) return false
    if (view.phase === 'card') this.begin(now)
    else if (view.mover === COMPUTER) this.computer(now)
    else this.late(now)
    return true
  }
  private late(now: number) {
    const { view } = this
    if (this.burn('The clock ran out, and the turn went to the other side.', now)) return
    view.happened = undefined
    this.settle(skip(this.position, this.laws), now)
  }

  command(id: number, leads: boolean, data: Record<string, unknown>, now: number) {
    const { view } = this, person = this.person(id)
    if (view.phase === 'lobby') {
      if (person && (data.side === 0 || data.side === 1)) {
        person.side = data.side
        return true
      }
      if (!leads) return false
      if (data.start === true) return this.start(now), true
      if (typeof data.pace === 'number' && PACES[data.pace]) return view.pace = data.pace, true
      if (typeof data.level === 'number' && LEVELS[data.level]) return view.level = data.level, true
      return false
    }
    if (leads && data.again === true && view.phase === 'final') return this.lobby(now), true
    if (leads && typeof data.pause === 'boolean') return this.pause(now, data.pause), true
    if (view.paused !== null) return false
    if (view.phase === 'card' && data.ready === true) {
      if (person) person.ready = true
      // The TV can hurry everyone along.
      if (!person || view.people.every(({ online, ready }) => ready || !online)) this.begin(now)
      return true
    }
    const { from, to } = data
    if (view.phase !== 'move' || view.mover !== id || !Number.isInteger(from) || !Number.isInteger(to)) return false
    if (!inside(from as number, this.laws) || !inside(to as number, this.laws) || from === to) return false
    return this.attempt({ from: from as number, to: to as number }, now)
  }
}

/** What a screen knows, as a position: enough for the dots while nobody wears a mask. */
export const seenPosition = ({ cells, turn, round, moved }: RuleView): Position => ({ cells: cells as (Piece | null)[], turn, round, last: moved })
export { CARDS }
