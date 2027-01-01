import { createVoice } from '../app/games/pivot/voice/index'
import { PIVOT_CRASH_MS, PIVOT_DARE_MS, PIVOT_GRACE_MS, PivotRoom } from '../app/games/pivot/room'
import { describe, expect, it, jest, mock } from 'bun:test'
import { HOME, NEIGHBOURS } from '../app/games/pivot/engine/board'
import { RULES, apply, canDo, chain, crashRisk, newGame, targets, type Action, type Card, type State } from '../app/games/pivot/engine/engine'
import { MARKETS, mashup } from '../app/games/pivot/engine/markets'
import { PRACTICE, practiceGame } from '../app/games/pivot/engine/practice'
import { commandExpander } from '../app/games/pivot/voice/level'
import { vocabulary } from '../app/games/pivot/voice/local'
import { matcher } from '../app/games/pivot/voice/match'
import { resultStream } from '../app/games/pivot/voice/results'
import type { Grammar } from '../app/games/pivot/voice/types'

/** Runs actions with a stacked deck (first card listed is flipped first). */
function run(s: State, deck: Card[], ...actions: Action[]) {
  s = structuredClone(s)
  s.deck = [...deck].reverse()
  const events = []
  for (const a of actions) {
    expect(canDo(s, a)).toBe(true)
    const r = apply(s, a)
    s = r.state
    events.push(...r.events)
  }
  return { s, types: events.map(e => e.type), events }
}

const home = HOME[0]
const next = NEIGHBOURS[home]![0]!
const pick = (tile: number): Action => ({ type: 'pick', tile })
const PUSH: Action = { type: 'push' }
const SHIP: Action = { type: 'ship' }
const TIMEOUT: Action = { type: 'timeout' }
const PROVE: Action = { type: 'prove' }
const PIVOT: Action = { type: 'pivot' }

describe('PIVOT! rules', () => {
  it('excludes the crashed market even after losing every market', () => {
    const game = newGame(7)
    Object.assign(game.tiles[home]!, { owner: null, users: 0 })
    const { s } = run(game, [3, 'crash', 1], pick(home), PUSH, PUSH, PIVOT)
    expect(s.phase).toBe('repick')
    expect(targets(s)).not.toContain(home)
    expect(canDo(s, pick(next))).toBe(true)
  })

  it('launches the pot on an empty market and passes the turn', () => {
    const { s } = run(newGame(1), [3, 2, 1, 1], pick(next), PUSH, PUSH, SHIP, TIMEOUT)
    expect(s.tiles[next]).toMatchObject({ owner: 0, users: 5 })
    expect(s).toMatchObject({ active: 1, phase: 'pick', pot: 0 })
    expect(s.deck).toHaveLength(2)
  })

  it('needs at least one push before shipping, and undo only before pushing', () => {
    const { s } = run(newGame(1), [3, 1], pick(next))
    expect(canDo(s, SHIP)).toBe(false)
    expect(canDo(s, { type: 'undo' })).toBe(true)
    expect(canDo(apply(s, PUSH).state, { type: 'undo' })).toBe(false)
  })

  it('only reaches neighbours', () => {
    expect(targets(newGame(1))).toEqual([home, ...NEIGHBOURS[home]!].sort((a, b) => a - b))
  })

  it('viral doubles', () => {
    expect(run(newGame(1), [4, 'viral', 1], pick(next), PUSH, PUSH).s.pot).toBe(8)
  })

  it('does not mutate the previous state', () => {
    const s = newGame(1)
    const copy = structuredClone(s)
    apply(s, pick(next))
    expect(s).toEqual(copy)
  })

  it('handles attacking, prove it, crash and pivot', () => {
    const setup = (users: number) => {
      const s = newGame(1)
      Object.assign(s.tiles[next]!, { owner: 1, users, perk: null })
      return s
    }
    expect(run(setup(3), [4, 1, 1], pick(next), PUSH, PUSH, SHIP, TIMEOUT).s.tiles[next]).toMatchObject({ owner: 0, users: 2 })
    expect(run(setup(6), [4, 1], pick(next), PUSH, SHIP, TIMEOUT).s.tiles[next]).toMatchObject({ owner: 1, users: 2 })
    expect(run(setup(4), [4, 1], pick(next), PUSH, SHIP, TIMEOUT).s.tiles[next]).toMatchObject({ owner: null, users: 0 })

    const proven = run(newGame(1), [3, 2, 1], pick(next), PUSH, SHIP, PROVE)
    expect(proven.s.tiles[next]!.users).toBe(5 + RULES.proveBonus)
    expect(proven.types).toContain('proven')

    const heist = run(newGame(1), [4, 'crash', 1], pick(next), PUSH, SHIP, PROVE, TIMEOUT)
    expect(heist.types).toContain('heist')

    const pivoted = run(newGame(1), [4, 'crash', 1], pick(next), PUSH, PUSH, PIVOT).s
    expect(pivoted.phase).toBe('repick')
    expect(targets(pivoted)).not.toContain(next)
    const landed = run(pivoted, pivoted.deck, pick(home)).s
    expect(landed.tiles[home]!.users).toBe(RULES.home[0] + 4)

    const busted = run(newGame(1), [4, 'crash', 1], pick(next), PUSH, PUSH, TIMEOUT)
    expect(busted.s.tiles[next]!.owner).toBe(null)
    expect(busted.types).toContain('news')
    expect(busted.s.deck.filter(c => c === 'crash')).toHaveLength(2)
  })

  it('banks finished deals and tracks unicorn watch through overtakes', () => {
    const s = newGame(1)
    for (const t of s.tiles) Object.assign(t, { owner: null, users: 0 })
    Object.assign(s.tiles[home]!, { owner: 0, users: 1 })
    const far = NEIGHBOURS[next]!.find(i => i !== home && !NEIGHBOURS[home]!.includes(i))!
    Object.assign(s.tiles[far]!, { owner: 0, users: 1 })
    const deal = { a: s.tiles[home]!.market, b: s.tiles[far]!.market, points: 6 }
    s.deals[0] = deal
    expect(chain(s, 0, deal)).toBe(null)
    const r = run(s, [1, 1], pick(next), PUSH, SHIP, TIMEOUT)
    expect(r.s.players[0].deals).toContainEqual(deal)

    const race = newGame(1)
    race.players[0].deals = [{ a: 'pizza', b: 'cats', points: RULES.goal }]
    race.players[1].deals = [{ a: 'pizza', b: 'cats', points: RULES.goal + 20 }]
    race.watch = 0
    race.active = 1
    const a = run(race, [1, 1, 1], pick(HOME[1]), PUSH, SHIP, TIMEOUT)
    expect(a.s).toMatchObject({ watch: 1, winner: null, active: 0 })
    const b = run(a.s, [1, 1], pick(home), PUSH, SHIP, TIMEOUT)
    expect(b.s).toMatchObject({ winner: 1, phase: 'over' })
  })

  it('plays the guided practice turn cleanly', () => {
    let s = practiceGame()
    const act = (a: Action) => {
      expect(canDo(s, a)).toBe(true)
      s = apply(s, a).state
    }
    act(pick(PRACTICE.pizza))
    act(PUSH)
    expect(s.pot).toBe(3)
    act(PUSH)
    expect(s.pot).toBe(6)
    act(SHIP)
    expect(s.phase).toBe('dare')
    act(PROVE)
    expect(s.phase).toBe('crash')
    act(PIVOT)
    act(pick(PRACTICE.robots))
    expect(s.tiles[PRACTICE.robots]).toMatchObject({ market: 'robots', owner: 0, users: 6 })
    expect(new Set(s.tiles.map(t => t.market)).size).toBe(18)
  })

  it.each([0, 50, 100, 150, 200, 250])('holds invariants over 50 games starting at seed %i', (start) => {
    const broken = (s: State): string | null => {
      for (const t of s.tiles) {
        if (t.users < 0 || t.users > RULES.cap) return `users ${t.users}`
        if ((t.owner === null) !== (t.users === 0)) return `owner ${t.owner} with ${t.users} users`
      }
      if (s.players.some(p => p.pivots < 0 || p.proves < 0)) return 'negative tokens'
      if (s.phase !== 'crash' && !(crashRisk(s) > 0)) return `risk ${crashRisk(s)}`
      return null
    }
    for (let seed = start; seed < start + 50; seed++) {
      let s = newGame(seed)
      let r = seed
      let problem: string | null = null
      const rnd = (n: number) => (r = (r * 48271 + 11) % 2147483647) % n
      for (let i = 0; i < 400 && s.phase !== 'over' && !problem; i++) {
        const all: Action[] = [...targets(s).map(pick), PUSH, SHIP, PROVE, PIVOT, TIMEOUT].filter(a => canDo(s, a))
        problem = all.length ? null : `no moves in ${s.phase}`
        if (problem) break
        s = apply(s, all[rnd(all.length)]!).state
        problem = broken(s)
      }
      expect(problem).toBe(null)
    }
  }, 30000)

  it('names every market pair', () => {
    const names = MARKETS.flatMap((a, i) => MARKETS.slice(i + 1).map(b => mashup(b, a)))
    expect(names).toHaveLength(153)
    expect(new Set(names).size).toBe(153)
  })
})

describe('PIVOT! voice matching', () => {
  const play: Grammar = {
    mode: 'command',
    commands: [
      { id: 'push', say: 'PUSH', aliases: ['again', 'more', 'hit me'] },
      { id: 'ship', say: 'SHIP IT', aliases: ['ship', 'stop', 'bank'] },
      { id: 'market:grandmas', say: 'GRANDMAS' },
      { id: 'market:pizza', say: 'PIZZA' },
      { id: 'market:icecream', say: 'ICE CREAM' }
    ]
  }
  const urgent: Grammar = {
    mode: 'command',
    urgent: true,
    commands: [{ id: 'pivot', say: 'PIVOT' }, { id: 'help', say: 'HELP' }]
  }

  it('matches spoken commands and ignores table chatter', () => {
    const match = matcher(play)
    for (const [words, id] of [
      ['Let’s attack Grandma’s!', 'market:grandmas'],
      ['uh, pizza', 'market:pizza'],
      ['I want to take ice cream', 'market:icecream'],
      ['PUSH!', 'push'],
      ['hit me', 'push'],
      ['s***', 'ship'],
      ['sh** it', 'ship'],
      ['ship it', 'ship'],
      ['stop', 'ship']
    ] as const) {
      expect(match(words, true)?.id).toBe(id)
    }
    for (const chatter of ['do you want pizza', 'don\'t push', 'more coffee', 'should I ship it', 'pizza or grandmas', 'cats', 'pushy']) {
      expect(match(chatter, true)).toBeUndefined()
    }
    expect(matcher(urgent)('quick pivot now', false)?.id).toBe('pivot')
    expect(matcher(urgent)('piv', false)?.delay).toBe(0)
    expect(matcher(urgent)('please help me', true)).toBeUndefined()
  })

  it('keeps attack in market selection and out of the card vocabulary', () => {
    const cards: Grammar = { mode: 'command', commands: play.commands.slice(0, 2) }
    const phrases = JSON.parse(vocabulary(cards)!) as string[]
    expect(phrases).toContain('[unk]')
    expect(phrases).toContain('push it')
    expect(phrases.some(p => p.includes('attack'))).toBe(false)
    expect(vocabulary(play)).toContain('attack')
    expect(vocabulary({ ...cards, mode: 'dictation' })).toBeUndefined()
    expect(matcher(cards)('attack it', true)).toBeUndefined()
  })

  it('spots moves in chatter without acting on a question, veto or choice', () => {
    const match = matcher(play)
    expect(match('[unk] push it [unk]', false)?.id).toBe('push')
    expect(match('okay here we go ship it now', false)?.id).toBe('ship')
    expect(match('[unk] attack pizza [unk]', false)?.id).toBe('market:pizza')
    expect(match('something [unk] ice cream [unk]', true)?.id).toBe('market:icecream')
    for (const text of [
      'do not push it', 'should we [unk] ship it', 'push it or ship it', 'do you think we push it',
      'pizza or', 'pizza [unk] grandmas', 'do you want pizza', 'more please [unk]',
      'pushy', 'spaceship it', 'please stop talking'
    ]) {
      expect(match(text, false)).toBeUndefined()
      expect(match(text, true)).toBeUndefined()
    }
    expect(matcher(urgent)("don't pivot", false)).toBeUndefined()
  })

  it('keeps a stable move through revisions, once, and cancels stale guesses', () => {
    jest.useFakeTimers()
    try {
      const emit = mock(() => {})
      const stream = resultStream(play, emit)
      stream.update('[unk] push', false)
      jest.advanceTimersByTime(200)
      stream.update('[unk] push it now', false)
      jest.advanceTimersByTime(350)
      expect(emit.mock.calls.at(-1)).toEqual(['command', { id: 'push', transcript: '[unk] push it now' }])
      stream.update('push it', true)
      stream.update('pizza', false)
      jest.advanceTimersByTime(400)
      stream.update('pizza or grandmas', false)
      jest.advanceTimersByTime(800)
      stream.update('ship it', false)
      stream.update('', false)
      jest.advanceTimersByTime(800)
      stream.update('push', false)
      stream.close()
      jest.advanceTimersByTime(800)
      expect(emit.mock.calls.filter(([key]) => key === 'command')).toHaveLength(1)
    } finally {
      jest.useRealTimers()
    }
  })

  it('attenuates continuous chatter and opens for a louder command', () => {
    const expand = commandExpander()
    const block = (level: number) => {
      const samples = new Float32Array(512).fill(level)
      const foreground = expand(samples, level)
      return { output: samples[511]!, foreground }
    }
    expect(block(0.03).foreground).toBe(true)
    for (let i = 0; i < 60; i++) block(0.03)
    const chatter = block(0.03)
    expect(chatter.output).toBeLessThan(0.015)
    expect(chatter.foreground).toBe(false)
    const louder = block(0.15)
    expect(louder.output).toBeCloseTo(0.15)
    expect(louder.foreground).toBe(true)
    expect(block(0).output).toBe(0)
  })

  it('ignores background guesses and fleeting challenges during a countdown', () => {
    const emit = mock(() => {})
    const stream = resultStream({ mode: 'command', urgent: true, commands: [{ id: 'prove', say: 'PROVE IT!' }] }, emit)
    stream.update('[unk] prove it', false, false)
    stream.update('[unk] prove it', true, false)
    stream.update('prove', false)
    stream.update('[unk]', false)
    expect(emit.mock.calls.filter(([key]) => key === 'command')).toHaveLength(0)
    stream.update('prove it', false)
    expect(emit.mock.calls.at(-1)).toEqual(['command', { id: 'prove', transcript: 'prove it' }])
    stream.close()
  })

  it('dictates finals while keeping command priority', () => {
    const emit = mock(() => {})
    const stream = resultStream({ ...play, mode: 'dictation' }, emit)
    stream.update('Push', false)
    stream.update('Push Inc.', true)
    stream.update('bank', true)
    expect(emit.mock.calls.filter(([key]) => key !== 'hearing')).toEqual([
      ['dictation', { text: 'Push Inc.' }],
      ['command', { id: 'ship', transcript: 'bank' }]
    ])
    stream.close()
  })
})

it('stops failed model workers and falls back to taps after three retries', async () => {
  let stopped = 0
  let terminated = 0
  const stream = { getTracks: () => [{ stop() { stopped++ } }] }
  const globals = {
    location: { href: 'https://example.test/' },
    navigator: { mediaDevices: { getUserMedia: async () => stream } },
    AudioContext: class {
      audioWorklet = { addModule() {} }
      createMediaStreamSource() { return { mediaStream: stream } }
      resume() {}
      close() {}
    },
    AudioWorkletNode: mock(() => { throw new Error('Model never loaded') }),
    Worker: class extends EventTarget {
      postMessage({ action }: { action: string }) {
        if (action === 'load') queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', {
          data: { event: 'error', error: 'model unavailable' }
        })))
      }

      terminate() { terminated++ }
    }
  }
  const previous = Object.getOwnPropertyDescriptors(globalThis)
  const voice = createVoice()
  try {
    for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, value })
    const fallback = new Promise<void>((resolve) => {
      voice.on('status', ({ status }) => {
        if (status === 'error') resolve()
      })
    })
    await voice.start()
    expect(voice.status).toBe('reconnecting')
    await fallback
    expect(voice.status).toBe('error')
    expect(terminated).toBe(4)
    expect(stopped).toBe(4)
  } finally {
    voice.stop()
    for (const key of Object.keys(globals)) {
      const descriptor = Reflect.get(previous, key)
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  }
})

describe('PIVOT! room', () => {
  it('allows a TV room to start with 0 phones and accepts voice/TV actions for both sides', () => {
    const room = new PivotRoom('PIV-TEST', true, false, () => 0.1)
    expect(room.command(-1, true, { start: true }, 1000)).toBe(true)
    expect(room.view.phase).toBe('play')
    expect(room.view.state?.seed).toBe(0)
    const open = targets(room.view.state!)
    expect(room.command(-1, true, { action: { type: 'pick', tile: open[0]! } }, 1100)).toBe(true)
    expect(room.view.state?.phase).toBe('push')
    expect(room.view.last?.events).toEqual([{ type: 'picked', tile: open[0]! }])
  })

  it('requires two founders without a TV, seats spectators, and enforces turn authority', () => {
    const room = new PivotRoom('PIV-DUEL', false, false, () => 0.1)
    const red = room.add('Alice') as number
    expect(room.command(red, true, { start: true }, 1000)).toBe(false)
    const blue = room.add('Bob') as number
    const spec = room.add('Charlie') as number
    expect(room.view.people.find(p => p.id === spec)?.side).toBeNull()
    expect(room.command(red, true, { startup: 'Turbo Toast' }, 1000)).toBe(true)
    expect(room.view.names[0]).toBe('TURBO TOAST')
    expect(room.command(blue, false, { random: 1 }, 1000)).toBe(true)
    expect(room.command(red, true, { start: true }, 1000)).toBe(true)
    expect(room.view.state?.active).toBe(0)

    const open = targets(room.view.state!)
    // Blue and spectator cannot act on Red's turn
    expect(room.command(blue, false, { action: { type: 'pick', tile: open[0]! } }, 1100)).toBe(false)
    expect(room.command(spec, false, { action: { type: 'pick', tile: open[0]! } }, 1100)).toBe(false)
    // Red picks and pushes until drawn > 0 (or re-runs on safe seed)
    expect(room.command(red, true, { action: { type: 'pick', tile: open[0]! } }, 1100)).toBe(true)
    expect(room.command(red, true, { action: { type: 'push' } }, 1200)).toBe(true)
    expect(room.view.state?.phase).toBe('push')
    // Shipping opens a dare fuse for Blue
    expect(room.command(red, true, { action: { type: 'ship' } }, 1300)).toBe(true)
    expect(room.view.state?.phase).toBe('dare')
    expect(room.view.end).toBe(1300 + PIVOT_DARE_MS + PIVOT_GRACE_MS)
    // Red cannot dare themselves
    expect(room.command(red, true, { action: { type: 'prove' } }, 1400)).toBe(false)
    // Pausing freezes the deadline and resuming shifts it forward
    expect(room.command(red, true, { pause: true }, 2300)).toBe(true)
    expect(room.view.paused).toBe(1300 + PIVOT_DARE_MS + PIVOT_GRACE_MS - 2300)
    expect(room.tick(10000)).toBe(false)
    expect(room.command(red, true, { pause: false }, 5000)).toBe(true)
    expect(room.view.end).toBe(5000 + (1300 + PIVOT_DARE_MS + PIVOT_GRACE_MS - 2300))
    // Letting the fuse expire auto-lands and advances to Blue's turn
    expect(room.tick(room.view.end)).toBe(true)
    expect(room.view.state?.active).toBe(1)
    expect(room.view.state?.phase).toBe('pick')
  })

  it('sanitizes deck order and supports rematch and returning to lobby', () => {
    const room = new PivotRoom('PIV-SAFE', true, false, () => 0.25)
    const p1 = room.add('Founder 1') as number
    const p2 = room.add('Founder 2') as number
    // TV can rename either startup via { startup, side }
    expect(room.command(-1, true, { startup: 'Alpha Labs', side: 0 }, 500)).toBe(true)
    expect(room.command(-1, true, { startup: 'Beta Corp', side: 1 }, 500)).toBe(true)
    expect(room.view.names).toEqual(['ALPHA LABS', 'BETA CORP'])
    expect(room.command(-1, true, { start: true }, 1000)).toBe(true)
    const deck = room.view.state!.deck
    // Canonically sorted so crash cards sit at the end and shuffle order is never exposed
    expect(deck.at(-1)).toBe('crash')
    expect(deck[0]).toBe(1)
    expect(room.command(-1, true, { rematch: true }, 2000)).toBe(true)
    expect(room.view.step).toBe(0)
    // Mark p2 offline before returning to lobby: seat vacates and custom name resets, but person stays for ticket reconnect
    room.online(p2, false)
    expect(room.command(-1, true, { lobby: true }, 3000)).toBe(true)
    expect(room.view.phase).toBe('lobby')
    expect(room.view.state).toBeUndefined()
    expect(room.view.people.find(p => p.id === p2)).toMatchObject({ online: false, side: null })
    expect(room.view.names[1]).toBe('BLUE')
    expect(room.view.people.find(p => p.id === p1)?.side).toBe(0)
  })

  it('handles mid-game leave, spectator claiming open seat, offline start guard, and invalid payloads', () => {
    const room = new PivotRoom('PIV-EDGE', false, false, () => 0.1)
    const red = room.add('Alice') as number
    const blue = room.add('Bob') as number
    const spec = room.add('Cara') as number
    // Offline seated founder prevents non-TV start
    room.online(blue, false)
    expect(room.command(red, true, { start: true }, 1000)).toBe(false)
    room.online(blue, true)
    // Seat switch and custom name reset when vacating in lobby
    expect(room.command(red, true, { startup: 'Custom Co' }, 1000)).toBe(true)
    expect(room.command(red, true, { side: null }, 1000)).toBe(true)
    expect(room.view.names[0]).toBe('RED')
    expect(room.command(red, true, { side: 0 }, 1000)).toBe(true)
    // Pause outside play is rejected
    expect(room.command(red, true, { pause: true }, 1000)).toBe(false)
    expect(room.command(red, true, { start: true }, 1000)).toBe(true)

    // Non-leader cannot pause, rematch, or return to lobby
    expect(room.command(blue, false, { pause: true }, 1100)).toBe(false)
    expect(room.command(blue, false, { rematch: true }, 1100)).toBe(false)
    expect(room.command(blue, false, { lobby: true }, 1100)).toBe(false)

    // Malformed actions (forged timeout, bad tiles) are rejected
    expect(room.command(red, true, { action: { type: 'timeout' } }, 1100)).toBe(false)
    expect(room.command(red, true, { action: { type: 'pick', tile: -1 } }, 1100)).toBe(false)
    expect(room.command(red, true, { action: { type: 'pick', tile: 18 } }, 1100)).toBe(false)
    expect(room.command(red, true, { action: { type: 'pick', tile: 1.5 } }, 1100)).toBe(false)
    expect(room.command(red, true, { action: { type: 'pick', tile: Number.NaN } }, 1100)).toBe(false)

    // Mid-game leave frees the seat so a spectator can step in
    room.leave(blue)
    expect(room.view.people.find(p => p.id === blue)).toBeUndefined()
    expect(room.command(spec, false, { side: 1 }, 1200)).toBe(true)
    expect(room.view.people.find(p => p.id === spec)?.side).toBe(1)
  })

  it('computes crash fuseAt delay and handles pivot -> repick and timeout -> bust', () => {
    const room = new PivotRoom('PIV-CRASH', true, false, () => 0.1)
    expect(room.command(-1, true, { start: true }, 1000)).toBe(true)
    const open = targets(room.view.state!)
    expect(room.command(-1, true, { action: { type: 'pick', tile: open[0]! } }, 1100)).toBe(true)
    // Push until a crash card appears
    let t = 1200
    while (room.view.state!.phase === 'push') {
      expect(room.command(-1, true, { action: { type: 'push' } }, t)).toBe(true)
      t += 100
    }
    expect(room.view.state!.phase).toBe('crash')
    expect(room.view.fuseMs).toBe(PIVOT_CRASH_MS)
    expect(room.view.fuseAt).toBeGreaterThan(t - 100)
    expect(room.view.end).toBe(room.view.fuseAt + PIVOT_CRASH_MS + PIVOT_GRACE_MS)
    // Pivoting enters repick, then picking another tile lands and advances turn
    expect(room.command(-1, true, { action: { type: 'pivot' } }, room.view.fuseAt + 100)).toBe(true)
    expect(room.view.state!.phase).toBe('repick')
    const alt = targets(room.view.state!)[0]!
    expect(room.command(-1, true, { action: { type: 'pick', tile: alt } }, room.view.fuseAt + 200)).toBe(true)
    expect(room.view.state!.phase).toBe('pick')
  })
})
