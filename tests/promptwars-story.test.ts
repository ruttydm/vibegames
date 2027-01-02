import { describe, expect, test } from 'bun:test'
import { Land } from '../app/games/promptwars/land'
import { MOVES, type Frame, type Row, type TownRow } from '../app/games/promptwars/room'
import { RATE } from '../app/games/promptwars/rules'
import { Storyteller } from '../app/games/promptwars/story'
import type { FieldView } from '../app/games/promptwars/view'

function stubView(rows: Row[], towns: TownRow[], size: 'small' | 'medium' | 'large' = 'large') {
  const land = new Land(7, size)
  const calls: { x?: number; y?: number; wide?: number; turn?: number; now: boolean }[] = []
  const view = {
    land,
    look: { x: land.w / 2, z: land.h / 2, wide: 400, turn: 0 },
    sides: [0, 1],
    townRows: towns,
    list: () => rows.map(row => ({ row, name: `U${row[0]}`, corps: 'I' })),
    info: (id: number) => {
      const row = rows.find(r => r[0] === id)
      return row ? { row, name: `U${row[0]}`, corps: 'I' } : undefined
    },
    go: (to: Partial<{ x: number; y: number; wide: number; turn: number }>, now = false) => {
      calls.push({ ...to, now })
      if (to.wide !== undefined) view.look.wide = to.wide / 3
      if (to.turn !== undefined) view.look.turn = to.turn
    }
  } as unknown as FieldView
  return { view, calls, rows, towns }
}

const unit = (id: number, team: number, kind: number, x: number, y: number, men: number, flags = 0): Row =>
  [id, team, kind, x, y, team === 0 ? 90 : 270, men, 80, flags, 1, 90, 0, 100, 'attack', 0, 0]

const makeTowns = (n: number, teamFor: (i: number) => number, walls = 0): TownRow[] =>
  Array.from({ length: n }, (_, i) => ({ team: teamFor(i), level: 2, taking: 0, walls, alarm: false, jobs: 0 }))

describe('Prompt Wars TV storyteller', () => {
  test('opens on free towns, frames battles broadside, and keeps calm mode static', () => {
    const { view, calls } = stubView([
      unit(1, 0, 0, 1200, 1800, 560, MOVES),
      unit(2, 1, 0, 1450, 1800, 560, MOVES)
    ], makeTowns(14, i => i < 5 ? 0 : i < 10 ? 1 : -1))
    const story = new Storyteller(view, true)
    const frame: Frame = { t: 5 * RATE, u: [], x: [], f: [], n: [] }
    story.feed(frame, true)
    story.step(0.1, 5 * RATE)
    expect(story.caption.kicker).toBe('OPENING')
    expect(calls[0]?.now).toBe(true)
    expect(calls.every(c => c.turn === calls[0]!.turn)).toBe(true)

    // Intense volley clash at 1325, 1800 triggers wide establishing shot then tight hero close-up
    const battle: Frame = {
      t: 20 * RATE,
      u: [unit(1, 0, 0, 1200, 1800, 510), unit(2, 1, 0, 1450, 1800, 490)],
      x: [],
      f: Array.from({ length: 6 }, () => ['volley', 1200, 1800, 1450, 1800, 120, 90, 0] as Frame['f'][number]),
      n: []
    }
    story.feed(battle)
    // Expire opening shot
    story.step(10, 20 * RATE)
    expect(story.caption.stats?.left).toBeGreaterThan(0)
    expect(story.caption.meta).toContain('vs')
    const wideShot = calls.at(-1)?.wide ?? 0
    // Next shot pushes into tight line-battle close-up (< 450 m so detailed soldiers show)
    story.feed(battle)
    story.step(8, 28 * RATE)
    const closeShot = calls.at(-1)?.wide ?? 9999
    expect(closeShot).toBeLessThan(wideShot)
    expect(closeShot).toBeLessThan(350)
  })

  test('coalesces simultaneous rout bursts into a single dramatic caption', () => {
    const { view } = stubView([
      unit(1, 0, 0, 1500, 1800, 300),
      unit(2, 1, 0, 1600, 1800, 300)
    ], makeTowns(14, i => i < 7 ? 0 : 1))
    const story = new Storyteller(view, false)
    story.feed({
      t: 100 * RATE,
      u: [],
      x: [],
      f: [],
      n: [
        { n: 1, tick: 100 * RATE, type: 'rout', text: '1/I broke', x: 1500, y: 1800, team: 0, drama: 6, loud: false },
        { n: 2, tick: 100 * RATE, type: 'rout', text: '2/I broke', x: 1600, y: 1820, team: 0, drama: 6, loud: false },
        { n: 3, tick: 100 * RATE, type: 'rout', text: '3/I broke', x: 1550, y: 1850, team: 0, drama: 6, loud: false }
      ]
    })
    story.step(0.1, 100 * RATE)
    expect(story.caption.title).toBe('The line gives way')
    expect(story.caption.line).toContain('3 battalions')
    expect(story.caption.kicker).toBe('LINE BREAKING')
  })

  test('spots active sieges and last stands with live balance counts', () => {
    const rows = [
      unit(1, 0, 0, 1200, 1800, 4000),
      unit(2, 1, 0, 1500, 1800, 1200)
    ]
    const towns = makeTowns(14, i => i === 0 ? 1 : 0, 1400)
    const { view } = stubView(rows, towns)
    const story = new Storyteller(view, false)
    story.feed({ t: 10 * RATE, u: rows, x: [], f: [], n: [], towns }, true)
    // Simulate casualties and walls falling
    const hurt: Row[] = [unit(1, 0, 0, 1200, 1800, 3600), unit(2, 1, 0, 1500, 1800, 800)]
    story.feed({ t: 120 * RATE, u: hurt, x: [], f: [], n: [], towns: makeTowns(14, i => i === 0 ? 1 : 0, 1200) })
    story.step(0.1, 120 * RATE)
    expect(story.caption.kicker).toBe('LAST STAND')
    expect(story.chapter).toContain('Last stand')
    expect(story.balance.towns).toEqual([13, 1])

    // Siege shot fires cleanly on the next turn when walls drop
    story.step(11, 131 * RATE)
    expect(story.caption.kicker).toBe('SIEGE')
    expect(story.caption.meta).toContain('Walls')
  })

  test('adapts overview framing for valley maps', () => {
    const { view, calls } = stubView([unit(1, 0, 0, 900, 1000, 500)], makeTowns(8, i => i < 4 ? 0 : 1), 'small')
    const story = new Storyteller(view, false)
    story.feed({ t: 120 * RATE, u: [unit(1, 0, 0, 900, 1000, 500)], x: [], f: [], n: [] }, true)
    story.step(0.1, 120 * RATE)
    expect(story.caption.kicker).toBe('OVERVIEW')
    expect(calls.at(-1)?.wide).toBeCloseTo(2400)
  })
})
