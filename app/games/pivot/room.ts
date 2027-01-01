import {
  apply, canDo, crashRisk, newGame, rival,
  type Action, type Card, type GameEvent, type PlayerId, type State
} from './engine/engine'
import { tidyName } from './ui/names'

export const PIVOT_DARE_MS = 5000
export const PIVOT_CRASH_MS = 6000
export const PIVOT_GRACE_MS = 500
const MAX_PEOPLE = 8
const DECK_ORDER: Card[] = [1, 2, 3, 4, 'viral', 'crash']
const DEFAULT_NAMES: [string, string] = ['RED', 'BLUE']
const ADJECTIVES = ['TURBO', 'MEGA', 'STEALTH', 'GIGA', 'FERAL', 'QUANTUM', 'LAZY', 'SAVAGE', 'TINY', 'ELECTRIC', 'SOGGY', 'GOLDEN']
const NOUNS = ['BANANA', 'GOOSE', 'WAFFLE', 'HAMSTER', 'NOODLE', 'BADGER', 'PICKLE', 'OTTER', 'MUFFIN', 'LLAMA', 'POTATO', 'MOOSE']

export interface PivotPerson {
  id: number
  name: string
  /** 0 = Red startup (left), 1 = Blue startup (right), null = spectator */
  side: PlayerId | null
  online: boolean
}

export interface PivotStep {
  step: number
  before: State
  events: GameEvent[]
}

export interface PivotView {
  code: string
  tv: boolean
  solo: boolean
  phase: 'lobby' | 'play' | 'over'
  serial: number
  /** Server-clock deadline for an active dare or crash fuse, or 0 when waiting on a turn. */
  end: number
  /** Server-clock timestamp when the dare/crash fuse bar begins draining (after TV card-flip suspense). */
  fuseAt: number
  /** Active fuse duration in ms (PIVOT_DARE_MS or PIVOT_CRASH_MS), or 0. */
  fuseMs: number
  paused: number | null
  people: PivotPerson[]
  names: [string, string]
  state?: State
  /** Increments on every applied action within a match (0 right after match start). */
  step: number
  /** Previous state and events from the most recent action, so TVs animate the exact transition. */
  last?: PivotStep
}

/** Hide upcoming deck order and RNG seed while keeping exact remaining card counts for UI & crashRisk(). */
export function sanitizeState(s: State): State {
  const deck = [...s.deck].sort((a, b) => DECK_ORDER.indexOf(a) - DECK_ORDER.indexOf(b))
  return {
    ...structuredClone(s),
    deck,
    seed: 0
  }
}

function parseAction(raw: unknown): Action | null {
  if (!raw || typeof raw !== 'object') return null
  const { type, tile } = raw as Record<string, unknown>
  if (type === 'pick') {
    return typeof tile === 'number' && Number.isInteger(tile) && tile >= 0 && tile < 18
      ? { type: 'pick', tile }
      : null
  }
  if (type === 'undo' || type === 'push' || type === 'ship' || type === 'prove' || type === 'pivot') {
    return { type }
  }
  return null
}

/** Server-run PIVOT! room: TV renders the 3D board + voice mic, phones optionally tap commands from the couch. */
export class PivotRoom {
  view: PivotView
  private state: State | null = null
  private customName: [boolean, boolean] = [false, false]

  constructor(code: string, tv: boolean, solo: boolean, private random: () => number = Math.random) {
    this.view = {
      code,
      tv,
      solo,
      phase: 'lobby',
      serial: 0,
      end: 0,
      fuseAt: 0,
      fuseMs: 0,
      paused: null,
      people: [],
      names: [...DEFAULT_NAMES],
      step: 0
    }
  }

  private person(id: number) {
    return this.view.people.find(person => person.id === id)
  }

  private seated(side: PlayerId) {
    return this.view.people.find(person => person.side === side)
  }

  private syncDefaultNames() {
    for (const side of [0, 1] as const) {
      const holder = this.seated(side)
      if (!holder) {
        this.customName[side] = false
        this.view.names[side] = DEFAULT_NAMES[side]
        continue
      }
      if (!this.customName[side]) {
        this.view.names[side] = tidyName(holder.name) || DEFAULT_NAMES[side]
      }
    }
  }

  mine() {
    return undefined
  }

  add(name: string) {
    const { people } = this.view
    if (people.length >= MAX_PEOPLE) return 'full' as const
    let id = 0
    while (this.person(id)) id++
    let free = name
    for (let n = 2; people.some(person => person.name === free); n++) free = `${name} ${n}`
    const side: PlayerId | null = !this.seated(0) ? 0 : !this.seated(1) ? 1 : null
    people.push({ id, name: free, side, online: true })
    this.syncDefaultNames()
    return id
  }

  remove(id: number) {
    this.view.people = this.view.people.filter(person => person.id !== id)
    if (this.view.phase === 'lobby') this.syncDefaultNames()
  }

  has(id: number) {
    return !!this.person(id)
  }

  online(id: number, on: boolean) {
    const person = this.person(id)
    if (person) person.online = on
  }

  leave(id: number) {
    // `leave` means the player intentionally left for good (table.ts also discards their ticket),
    // so vacate their seat immediately for a rejoining player or spectator.
    this.remove(id)
  }

  pause(now: number, on: boolean) {
    const { view } = this
    if (view.phase !== 'play') return
    if (on) {
      if (view.paused !== null) return
      view.paused = view.end ? Math.max(0, view.end - now) : 0
      view.serial++
      return
    }
    if (view.paused === null) return
    if (view.end) {
      const nextEnd = now + view.paused
      const shift = nextEnd - view.end
      view.end = nextEnd
      if (view.fuseAt) view.fuseAt += shift
    }
    view.paused = null
    view.serial++
  }

  private startMatch(first: PlayerId) {
    const seed = Math.floor(this.random() * 1e9)
    const state = newGame(seed, first)
    this.state = state
    Object.assign(this.view, {
      phase: 'play' as const,
      serial: this.view.serial + 1,
      end: 0,
      fuseAt: 0,
      fuseMs: 0,
      paused: null,
      state: sanitizeState(state),
      step: 0,
      last: undefined
    })
  }

  private applyEngineAction(action: Action, now: number): boolean {
    if (!this.state || this.view.phase !== 'play') return false
    const before = this.state
    if (!canDo(before, action)) return false
    const { state: next, events } = apply(before, action)
    this.state = next
    const step = this.view.step + 1

    let fuseAt = 0
    let fuseMs = 0
    let end = 0
    if (next.phase === 'dare') {
      fuseMs = PIVOT_DARE_MS
      fuseAt = now
      end = fuseAt + PIVOT_DARE_MS + PIVOT_GRACE_MS
    } else if (next.phase === 'crash') {
      const risk = crashRisk(before)
      const suspense = before.phase === 'dare' ? 1900 : risk >= 0.18 ? Math.round(400 + risk * 2200) : 120
      const dareBanner = before.phase === 'dare' ? 1500 : 0
      const delay = this.view.tv ? dareBanner + suspense + 170 + 900 : 400
      fuseMs = PIVOT_CRASH_MS
      fuseAt = now + delay
      end = fuseAt + PIVOT_CRASH_MS + PIVOT_GRACE_MS
    }

    Object.assign(this.view, {
      phase: next.phase === 'over' ? ('over' as const) : ('play' as const),
      serial: this.view.serial + 1,
      end,
      fuseAt,
      fuseMs,
      paused: null,
      state: sanitizeState(next),
      step,
      last: { step, before: sanitizeState(before), events }
    })
    return true
  }

  tick(now: number): boolean {
    const { view } = this
    if (view.phase !== 'play' || !this.state || !view.end || view.paused !== null || now < view.end) return false
    return this.applyEngineAction({ type: 'timeout' }, now)
  }

  command(id: number, leads: boolean, data: Record<string, unknown>, now: number): boolean {
    const { view } = this
    const actor = this.person(id)

    if (view.phase === 'lobby') {
      if (typeof data.startup === 'string') {
        const side = (data.side === 0 || data.side === 1) ? data.side : actor?.side
        if (side !== 0 && side !== 1) return false
        if (id !== -1 && actor?.side !== side) return false
        const cleaned = tidyName(data.startup)
        if (!cleaned) return false
        view.names[side] = cleaned
        this.customName[side] = true
        view.serial++
        return true
      }
      if (data.side === 0 || data.side === 1 || data.side === null) {
        if (!actor) return false
        if (data.side !== null && this.seated(data.side) && this.seated(data.side) !== actor) return false
        actor.side = data.side
        this.syncDefaultNames()
        view.serial++
        return true
      }
      if (data.random === 0 || data.random === 1) {
        const side = data.random
        if (id !== -1 && actor?.side !== side) return false
        const a = ADJECTIVES[Math.floor(this.random() * ADJECTIVES.length)]!
        const b = NOUNS[Math.floor(this.random() * NOUNS.length)]!
        view.names[side] = `${a} ${b}`
        this.customName[side] = true
        view.serial++
        return true
      }
      if (data.start === true) {
        if (!leads) return false
        // A TV can always start (voice/couch play works with 0, 1, or 2 phones). Without a TV, two online founders are needed.
        if (!view.tv && (!this.seated(0)?.online || !this.seated(1)?.online)) return false
        const first: PlayerId = this.random() < 0.5 ? 0 : 1
        this.startMatch(first)
        return true
      }
      return false
    }

    // Allow a spectator to claim an open seat mid-game (e.g. if a founder left)
    if (view.phase === 'play' && (data.side === 0 || data.side === 1)) {
      if (!actor || actor.side !== null || this.seated(data.side)) return false
      actor.side = data.side
      view.serial++
      return true
    }

    if (typeof data.pause === 'boolean') {
      if (!leads || view.phase !== 'play') return false
      this.pause(now, data.pause)
      return true
    }

    if (data.rematch === true) {
      if (!leads) return false
      const first: PlayerId = this.state?.winner !== null && this.state?.winner !== undefined
        ? rival(this.state.winner)
        : (this.random() < 0.5 ? 0 : 1)
      this.startMatch(first)
      return true
    }

    if (data.lobby === true) {
      if (!leads) return false
      this.state = null
      // Keep offline ticketed guests in `people` so they can reconnect cleanly, but vacate their seats.
      for (const person of view.people) if (!person.online) person.side = null
      this.syncDefaultNames()
      Object.assign(view, {
        phase: 'lobby' as const,
        serial: view.serial + 1,
        end: 0,
        fuseAt: 0,
        fuseMs: 0,
        paused: null,
        state: undefined,
        step: 0,
        last: undefined
      })
      return true
    }

    if (view.phase === 'play' && this.state && view.paused === null && data.action) {
      const action = parseAction(data.action)
      if (!action) return false
      // TV (id === -1) acts for both startups (shared couch mic & bubble taps).
      // Phones act only for their own startup when that startup has a decision.
      if (id !== -1) {
        const side = actor?.side
        if (side !== 0 && side !== 1) return false
        const expected = this.state.phase === 'dare' ? rival(this.state.active) : this.state.active
        if (side !== expected) return false
      }
      return this.applyEngineAction(action, now)
    }

    return false
  }
}
