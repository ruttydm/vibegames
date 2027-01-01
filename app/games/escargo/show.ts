import { beside, column, GARDENS, row, WAYS, type Way } from './gardens'
import { PACE } from './engine'
import type { Happened, Race, Snail } from './race'

/** Where something is drawn. 100 is a square; `turn` is in degrees, 0 looks up. */
export interface Pose { x: number; y: number; turn: number; size: number }
interface Key extends Pose { at: number }
export type Track = Key[]
export interface Show {
  /** By snail */
  snails: Record<number, Track>
  shell?: Track
  bird?: Track
  /** When the fire starts, the thunder rolls and so on */
  lasts: number
}
export const middle = (cell: number) => ({ x: column(cell) * 100 + 50, y: row(cell) * 100 + 50 })
const heading = (from: number, to: number) => {
  const a = middle(from), b = middle(to)
  return Math.atan2(b.x - a.x, a.y - b.y) * 180 / Math.PI
}
/** The way a snail looks when nothing moves: on, or to the finish when it hasn't gone anywhere */
export function rest({ cell, trail, side }: Snail): Pose {
  const last = trail.at(-1), near = last !== undefined && WAYS.some(way => beside(last, way) === cell)
  return { ...middle(cell), turn: near ? heading(last, cell) : side * 90, size: 1 }
}
/** The same direction, but turning there the short way round */
const near = (turn: number, from: number) => from + ((turn - from) % 360 + 540) % 360 - 180

/** What the screen has to do to get from how it was to how it is now */
export function show(race: Race, news: Happened[], was: Record<number, Pose>): Show {
  const play: Show = { snails: {}, lasts: 0 }, { pipes } = GARDENS[race.garden]!
  let now = 0
  for (const item of news) {
    if (item.kind === 'use') now += 250
    if (item.kind === 'crawl') {
      const track: Track = [{ ...was[item.id] ?? { ...middle(item.path[0]!), turn: 0, size: 1 }, at: now }]
      for (let i = 1; i < item.path.length; i++) {
        const from = item.path[i - 1]!, to = item.path[i]!, last = track.at(-1)!
        if (pipes[from] === to) {
          track.push({ ...last, size: 0, at: now += 160 }, { ...middle(to), turn: last.turn, size: 0, at: now += 120 }, { ...middle(to), turn: last.turn, size: 1, at: now += 160 })
          continue
        }
        const turn = near(heading(from, to), last.turn)
        // A little turn first, then the long push
        track.push({ ...last, turn, at: now + 60 })
        track.push({ ...middle(to), turn, size: item.hop && i === 1 ? 1.25 : 1, at: now += PACE.crawl })
      }
      play.snails[item.id] = track
    }
    if (item.kind === 'shell') {
      const track: Track = item.path.map((cell, i) => ({ ...middle(cell), turn: i * 170, size: 1, at: now + i * PACE.shell }))
      now += (item.path.length - 1) * PACE.shell
      track.push({ ...track.at(-1)!, size: item.hit === undefined ? 0 : 1.3, at: now + 160 }, { ...track.at(-1)!, size: 0, at: now + 260 })
      play.shell = track
      if (item.hit !== undefined) {
        const start = was[item.hit]!, knocked: Track = [{ ...start, at: now }]
        item.knocked.slice(1).forEach((cell, i) => {
          const last = knocked.at(-1)!, at = now + (i + 1) * 170, turn = start.turn + (i + 1) * 180
          if (pipes[item.knocked[i]!] === cell) knocked.push({ ...last, size: 0, at: at - 90 }, { ...middle(cell), turn, size: 0, at: at - 60 })
          knocked.push({ ...middle(cell), turn, size: 1.15, at })
        })
        knocked.push({ ...middle(item.knocked.at(-1)!), turn: start.turn + 360, size: 1, at: now + item.knocked.length * 170 })
        play.snails[item.hit] = knocked
        now += item.knocked.length * 170
      }
      now += 260
    }
    if (item.kind === 'thrush') {
      const a = middle(item.from), b = middle(item.to), turn = heading(item.from, item.to), third = PACE.thrush / 3
      play.bird = [
        { x: a.x - 700, y: a.y - 900, turn: 142, size: 1.6, at: now }, { ...a, turn: 142, size: 1, at: now + third },
        { ...a, turn: near(turn, 142), size: 1, at: now + third + 120 }, { ...b, turn: near(turn, 142), size: 1, at: now + third * 2 },
        { x: b.x + 800, y: b.y - 900, turn: 42, size: 1.6, at: now + PACE.thrush }
      ]
      const held = was[item.id] ?? { ...a, turn: 0, size: 1 }
      play.snails[item.id] = [{ ...held, at: now + third }, { ...held, size: 1.2, at: now + third + 120 }, { ...held, ...b, size: 1.2, at: now + third * 2 }, { ...held, ...b, size: 1, at: now + third * 2 + 120 }]
      now += PACE.thrush
    }
    if (item.kind === 'burn') now += 900 + Math.max(0, ...item.fences.map(({ after }) => after)) * PACE.burn
  }
  return { ...play, lasts: now }
}
export function pose(track: Track, at: number): Pose {
  const next = track.findIndex(key => key.at > at)
  if (next === 0) return track[0]!
  if (next < 0) return track.at(-1)!
  const a = track[next - 1]!, b = track[next]!, part = (at - a.at) / (b.at - a.at), k = part * part * (3 - 2 * part)
  const mix = (from: number, to: number) => from + (to - from) * k
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), turn: mix(a.turn, b.turn), size: mix(a.size, b.size) }
}
export type { Way }
