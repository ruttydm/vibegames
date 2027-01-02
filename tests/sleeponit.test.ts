import { describe, expect, test } from 'bun:test'
import { acts, clockAction, copy, HOLD, IN_POCKET, MOVE, opening, play, RUNG, SLEEP, step, WAIT, won, type Level, type News, type State } from '../app/games/sleeponit/engine'
import { draw, HEISTS, write } from '../app/games/sleeponit/heists'
import { ANY, solve } from '../app/games/sleeponit/solver'
import { film } from '../app/games/sleeponit/view'

const [N, E, S] = [MOVE, MOVE + 1, MOVE + 2] as const
const cell = (x: number, y: number) => y * 5 + x
const level = draw(['..... .1B.. ..2.. ..... ....D', 'r.... ..... ..... ..... ...*.'], ['east 1'], true)
/** Player 1 already sleeps, somewhere in the room below */
const asleep = (at: number, more: Partial<State> = {}): State => ({ ...opening(level), room: [1, 0], cell: [at, cell(1, 1)], ...more })

const places = ({ room, cell, beds, crates }: State) => ({ room, cell, beds, crates })
/** Plays a round, and checks that its film runs on without a jump, from how it was to how it ends. */
function filmed(level: Level, from: State, plans: [number[], number[]]) {
  const { beats, end } = play(level, from, plans), shots = film(from, beats, true)
  let last = from
  for (const shot of shots) {
    expect(places(shot.from)).toEqual(places(last))
    last = shot.to
  }
  expect(places(last)).toEqual(places(end))
  return end
}

describe('the rules', () => {
  test('a deeper room has more steps in a round', () => {
    const { level } = HEISTS[3]!, s = opening(level)
    expect(play(level, s, [[], []]).turns.map(turns => turns.length)).toEqual([1, 1])
    for (const [room, steps] of [[1, 2], [2, 4]] as const) expect(play(level, { ...s, room: [room, 0], cell: [level.rooms[room]!.rug, s.cell[1]] }, [[], []]).turns[0]).toHaveLength(steps)
  })

  test('you fall asleep beside a bed, and land on the rug', () => {
    const { end } = play(level, opening(level), [[SLEEP], []])
    expect([end.room, end.cell[0]]).toEqual([[1, 0], cell(0, 0)])
    expect(play(level, { ...opening(level), cell: [cell(0, 4), cell(2, 2)] }, [[SLEEP], []]).end.room[0]).toBe(0)
  })

  test('a shove lands after your last step, and slides you out of the window and awake', () => {
    const { end, beats } = play(level, asleep(cell(0, 0)), [[S, WAIT], [E]])
    expect(end.beds).toEqual([cell(3, 1)])
    // On the side of the bed you fell towards
    expect([end.room[0], end.cell[0]]).toEqual([0, cell(4, 1)])
    expect(beats[0]!.news.map(event => event.kind)).toEqual(['walk'])
  })

  test('whoever holds on stays put, until their next step', () => {
    expect(play(level, asleep(cell(0, 0)), [[S, HOLD], [E]]).end).toMatchObject({ room: [1, 0], cell: [cell(0, 1), cell(2, 1)] })
    expect(play(level, asleep(cell(0, 0)), [[HOLD, S], [E]]).end.room[0]).toBe(0)
  })

  test('without a window in line you only slide to the wall', () => {
    expect(play(level, asleep(cell(0, 2)), [[], [E]]).end).toMatchObject({ room: [1, 0], cell: [cell(4, 2), cell(2, 1)] })
  })

  test('a bed against something does not move, and then nothing tilts', () => {
    const s = asleep(cell(0, 2), { beds: [cell(4, 1)], cell: [cell(0, 2), cell(3, 1)] })
    expect(play(level, s, [[], [E]]).end).toMatchObject({ beds: [cell(4, 1)], cell: s.cell })
  })

  test('boxes close up like beads, and stop you', () => {
    const boxes: Level = { ...level, rooms: [level.rooms[0]!, { ...level.rooms[1]!, crates: [cell(1, 1), cell(3, 1)] }] }
    const s = { ...asleep(cell(0, 1)), crates: [[], [cell(1, 1), cell(3, 1)]] }
    expect(play(boxes, s, [[], [E]]).end).toMatchObject({ crates: [[], [cell(3, 1), cell(4, 1)]], room: [1, 0], cell: [cell(2, 1), cell(2, 1)] })
  })

  test('the clock goes off once, after the rounds you chose', () => {
    let s = play(level, opening(level), [[clockAction(1, 2)], []]).end
    expect([s.clock, s.clockLeft]).toEqual([0, 2])
    s = play(level, s, [[], []]).end
    expect([s.clockLeft, s.beds[0]]).toEqual([1, cell(2, 1)])
    s = play(level, s, [[], []]).end
    expect([s.clock, s.beds[0]]).toEqual([RUNG, cell(3, 1)])
    expect(opening(level).clock).toBe(IN_POCKET)
  })

  test('a bed that slides tilts the room below it too', () => {
    const deep = draw(['..... .1B.. ..2.. ..... ....D', 'r.... ..B.. ..... ..... .....', 'r.... ..... .*... ..... .....'], ['north 0', 'north 0'], false)
    const s: State = { ...opening(deep), room: [2, 0], cell: [cell(0, 3), cell(1, 1)] }, news: News[] = []
    for (let i = 0; i < 4; i++) step(deep, s, [WAIT, E], news)
    expect(s.beds).toEqual([cell(3, 1), cell(4, 1)])
    expect(s.cell[0]).toBe(cell(4, 3))
    expect(news.filter(event => event.kind === 'tilt').map(event => event.room)).toEqual([1, 2])
  })

  test('the secret stays under glass until the plate is pressed', () => {
    const glass = draw(['..... .1B.. ..2.. ..... ....D', 'r*=.. ..... ..... ..... .....'], ['east 1'], false)
    const s: State = { ...opening(glass), room: [1, 1], cell: [cell(0, 0), cell(2, 1)] }
    expect(play(glass, s, [[E], []]).end.has).toBe(-1)
    expect(play(glass, s, [[E], [N]]).end.has).toBe(0)
  })

  test('you only get out with both awake', () => {
    const s: State = { ...opening(level), has: 0, cell: [level.door, 0] }
    expect(won(level, s)).toBe(true)
    expect(won(level, { ...s, room: [0, 1] })).toBe(false)
  })

  test('two people can be tipped out by the same shove', () => {
    const s: State = { ...opening(level), room: [1, 1], cell: [cell(0, 1), cell(2, 1)], clock: 0, clockDir: 1, clockLeft: 1 }
    const { end } = play(level, s, [[], []])
    expect(end.room).toEqual([0, 0])
    expect(end.cell[0]).not.toBe(end.cell[1])
  })
})

describe('the heists', () => {
  test('a map reads back the way it was drawn', () => {
    for (const { level } of HEISTS) {
      const { maps, windows, clock } = write(level)
      expect(draw(maps, windows, clock)).toEqual(level)
      for (const [r, room] of level.rooms.entries()) for (const [at] of room.windows) expect([r, room.fixed.includes(at)]).toEqual([r, false])
    }
  })

  // One test per heist, so a slow one shows by name. The solver looks at every way to play.
  for (const { name, level, target } of HEISTS) {
    test(`${name}: nobody can do it in fewer rounds than its target`, () => {
      const found = solve(level)!
      expect(found.rounds).toBe(target)
      // Played the way people do it: a plan per round
      let s = opening(level), beat = 0
      while (beat < found.beats) {
        const plans: [number[], number[]] = [[], []], probe = copy(s)
        do {
          const pair = found.moves[beat++] ?? [WAIT, WAIT]
          for (const who of [0, 1] as const) if (acts(level, probe, who)) plans[who].push(pair[who])
          step(level, probe, pair)
        } while (probe.beat && !won(level, probe))
        s = filmed(level, s, plans)
      }
      expect(won(level, s)).toBe(true)
    }, 90_000)
  }

  test('each heist needs what it is about', () => {
    expect(solve(HEISTS[1]!.level, undefined, { banned: [HOLD] })!.rounds).toBeGreaterThan(HEISTS[1]!.target)
    expect(solve(HEISTS[2]!.level, undefined, { banned: [ANY] })).toBeNull()
    expect(solve(HEISTS[4]!.level, undefined, { banned: [ANY] })).toBeNull()
  }, 90_000)

  test('the solver also sees a bed that is shoved towards you just in time', () => {
    const bump = draw(['1B.2D ..... ..... ..... .....', 'r*... ..... ..... ..... .....'], ['east 0'], false)
    expect(play(bump, opening(bump), [[E], [SLEEP]]).end.room).toEqual([0, 1])
    expect(solve(bump)!.rounds).toBe(2)
  })

  test('the solver says so when a level is too big for it', () => {
    const [room] = HEISTS[1]!.level.rooms.slice(1)
    expect(() => solve({ ...HEISTS[1]!.level, rooms: [HEISTS[1]!.level.rooms[0]!, { ...room!, crates: [0, 1, 2, 3, 4, 5, 6, 7, 8] }] })).toThrow()
  })
})

test('the film of a round ends where the rules do, whatever you do', () => {
  let n = 7, falls = 0
  const rnd = (most: number) => (n = n * 48271 % 2147483647) % most
  for (const { level } of HEISTS) for (let game = 0; game < 40; game++) {
    let s: State = { ...opening(level), room: [1, 0], cell: [level.rooms[1]!.rug, level.start[1]] }
    for (let i = 0; i < 25; i++) {
      const before = s
      s = filmed(level, s, [0, 1].map(() => Array.from({ length: 4 }, () => rnd(4) ? 1 + rnd(6) : rnd(27))) as [number[], number[]])
      if (s.room.some((room, who) => room < before.room[who]!)) falls++
    }
  }
  expect(falls).toBeGreaterThan(0)
})
