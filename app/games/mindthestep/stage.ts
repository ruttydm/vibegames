import { BASKET, CHUTE, DOOR, DOORS, doorBetween, height, LOOT, outside, spot, stairs, type Dir } from './house'
import { lasts } from './film'
import { Raid, raid, type Cue, type Plan } from './raid'
import { NERVE, type Kind, type Trap } from './traps'

/** Where somebody stands: the middle of a tile, and how high. */
export type Point = readonly [x: number, y: number, z: number]
export const middle = (at: number): Point => {
  if (at >= DOOR) {
    const { a, b } = DOORS[at - DOOR]!, [x, y] = middle(a), [u, v] = middle(b)
    return [(x + u) / 2, (y + v) / 2, height(b)]
  }
  const [x, y] = spot(at)
  return [x + 0.5, y + 0.5, height(at)]
}
/** On the plan, right and up look right on the screen; down and left look left. */
export const facing = (dir: number) => dir === 0 || dir === 3 ? 1 : -1

export interface Actor {
  at: number
  face: 1 | -1
  bumps: number
  loot: number[]
  mode: 'in' | 'dizzy' | 'stuck' | 'out' | 'home' | 'away'
  /** What earlier traps did to his looks */
  paint: boolean
  flat: boolean
  honey: boolean
}
export interface State { actors: [Actor, Actor]; traps: Trap[]; loot: Map<number, number>; beat: number; links: number }
export interface Scene { cue: Cue; from: number; to: number; before: State }

const copy = ({ actors, traps, loot, beat, links }: State): State => ({ actors: actors.map(one => ({ ...one, loot: [...one.loot] })) as [Actor, Actor], traps: [...traps], loot: new Map(loot), beat, links })

function apply(state: State, cue: Cue) {
  const { actors } = state, gone = (at: number | undefined) => {
    state.traps = state.traps.filter(trap => trap.at !== at)
  }
  if (cue.cue === 'beat') {
    state.beat = cue.beat
    state.links = 0
    for (const act of cue.acts) {
      const one = actors[act.who]
      if (act.act === 'dizzy' || act.act === 'stuck') one.mode = act.act
      else {
        one.mode = 'in'
        one.flat = false
      }
      if (act.act === 'walk') {
        one.face = facing(act.chute ? 1 : middle(act.to)[0] > middle(act.from)[0] || middle(act.to)[1] < middle(act.from)[1] ? 0 : 1)
        one.at = act.to
      } else if (act.act === 'look' && act.found) {
        gone(act.at)
        gone(doorBetween(one.at, act.at))
      }
    }
    return
  }
  if (cue.cue === 'late') {
    for (const who of cue.who) actors[who].loot = []
    return
  }
  const one = actors[cue.who]
  if ('links' in cue) state.links = cue.links
  if ('bumps' in cue) one.bumps += cue.bumps
  switch (cue.cue) {
    case 'spring':
      gone(cue.at)
      if (cue.kind === 'paint') one.paint = true
      if (cue.kind === 'iron') one.flat = true
      if (cue.kind === 'honey') {
        one.honey = true
        one.mode = 'stuck'
      }
      break
    case 'slide':
      one.at = cue.path.at(-1)!
      if (cue.how !== 'thrown') one.face = facing(cue.dir)
      break
    case 'fly': one.at = cue.to; break
    case 'chute': one.at = cue.to; break
    case 'bowl': actors[cue.into].bumps++; break
    case 'rest': if (one.mode !== 'stuck') one.mode = 'dizzy'; break
    case 'grab':
      state.loot.delete(cue.loot)
      one.loot.push(cue.loot)
      break
    case 'help':
      actors[cue.other].mode = 'in'
      actors[cue.other].flat = false
      break
    case 'out':
      one.mode = 'out'
      for (const piece of cue.loot) state.loot.set(piece, one.at)
      one.loot = []
      break
    case 'home': one.mode = 'home'; break
  }
}

/** A raid as a film: what everything looked like before each cue, so a screen can start anywhere. */
export class Film {
  scenes: Scene[] = []
  end: State
  long = 0
  constructor(traps: readonly Trap[], plan: Plan, stands: readonly number[], cues: readonly Cue[] = raid(traps, plan, stands).cues) {
    const state: State = {
      actors: plan.map(({ way }) => ({ at: way[0] ?? 80, face: 1, bumps: 0, loot: [], mode: way.length > 1 ? 'in' : 'away', paint: false, flat: false, honey: false })) as unknown as [Actor, Actor],
      traps: [...traps], loot: new Map(stands.map((at, i) => [i, at])), beat: 0, links: 0
    }
    for (const one of state.actors) one.face = middle(one.at)[0] > 9 || middle(one.at)[1] < 7 ? -1 : 1
    for (const cue of cues) {
      this.scenes.push({ cue, from: this.long, to: this.long + lasts(cue), before: copy(state) })
      this.long += lasts(cue)
      apply(state, cue)
    }
    this.end = state
  }
  /** A try-out while the kid is still rigging: somebody steps here from that side. */
  static test(traps: readonly Trap[], at: number, dir: Dir, stands: readonly number[]) {
    const { from, cues } = Raid.test(traps, at, dir, stands), steps: Cue[] = at < DOOR && from !== undefined ? [{ cue: 'beat', beat: 0, acts: [{ who: 0, act: 'walk', from, to: at }] }] : []
    return new Film(traps, [{ way: [from ?? at, at], looks: [] }, { way: [], looks: [] }], stands, [...steps, ...cues])
  }
  /** The scene that is on, or nothing before and after the raid */
  at(time: number): Scene | undefined {
    if (time < 0 || time >= this.long) return
    let low = 0, high = this.scenes.length - 1
    while (low < high) {
      const mid = (low + high + 1) >> 1
      if (this.scenes[mid]!.from <= time) low = mid
      else high = mid - 1
    }
    return this.scenes[low]
  }
}

export type Eyes = 'open' | 'wide' | 'shut' | 'swirl'
export interface Pose {
  x: number
  y: number
  z: number
  face: 1 | -1
  /** Turned, in parts of a whole turn, round his belly */
  turn: number
  wide: number
  tall: number
  /** Where in a step the feet are; nothing when they stand still */
  step?: number
  /** Arms up in the air, 0 to 1 */
  arms: number
  eyes: Eyes
  prop?: 'board' | 'lens' | 'iron' | 'can' | 'puddle' | 'duck'
  found?: Kind | null
}
const ease = (p: number) => p * p * (3 - 2 * p)
const out = (p: number) => 1 - (1 - p) * (1 - p)
const mix = (a: Point, b: Point, p: number): Point => [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p]
/** How far his body goes past the middle of a tile when he hits a wall */
const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const
const lean = ([x, y, z]: Point, dir: number, far: number): Point => [x + WAYS[dir]![0] * far, y + WAYS[dir]![1] * far, z]

/** What somebody looks like, `p` of the way through a scene. `t` runs on, for whatever wobbles. */
export function pose(scene: Scene | undefined, state: State, who: 0 | 1, p: number, t: number): Pose | undefined {
  const one = state.actors[who], cue = scene?.cue
  if (one.mode === 'away' || (one.mode === 'home' && !(cue?.cue === 'home' && cue.who === who))) return
  const now: Pose = { x: 0, y: 0, z: 0, face: one.face, turn: 0, wide: 1, tall: one.flat ? 0.5 : 1, arms: 0, eyes: 'open' }
  let at = middle(one.at)
  // Sitting or lying there, unless this scene is about him
  if (one.mode === 'dizzy' || one.mode === 'stuck') Object.assign(now, { eyes: one.mode === 'dizzy' ? 'swirl' : 'wide', turn: Math.sin(t / 260 + who) * 0.025, prop: one.mode === 'stuck' ? 'puddle' : undefined })
  if (one.mode === 'out') Object.assign(now, { eyes: 'swirl', turn: -0.23 * one.face, tall: 0.9 })
  if (cue?.cue === 'beat') {
    const act = cue.acts.find(act => act.who === who)
    if (act && one.mode !== 'out') {
      now.turn = 0
      now.eyes = 'open'
      now.prop = undefined
      if (act.act === 'walk') {
        const from = middle(act.from), to = middle(act.to)
        now.tall = 1
        now.face = facing(to[0] > from[0] || to[1] < from[1] ? 0 : 1)
        if (act.chute) {
          const hole = middle(CHUTE)
          at = p < 0.45 ? mix(from, hole, p / 0.45) : mix([hole[0], hole[1], 0.7], middle(BASKET), (p - 0.45) / 0.55)
          now.arms = 1
        } else at = mix(from, to, p)
        now.step = p
      } else if (act.act === 'look') {
        at = lean(at, middle(act.at)[0] === at[0] ? middle(act.at)[1] > at[1] ? 1 : 3 : middle(act.at)[0] > at[0] ? 0 : 2, 0.18 * ease(Math.min(1, p * 4)))
        const to = middle(act.at)
        now.face = facing(to[0] > at[0] + 0.3 || to[1] < at[1] - 0.3 ? 0 : 1)
        now.tall = 0.92
        now.prop = 'lens'
        now.found = act.found ?? null
      } else if (act.act === 'dizzy') Object.assign(now, { eyes: 'swirl', turn: Math.sin(t / 260 + who) * 0.025 })
      else if (act.act === 'stuck') Object.assign(now, { eyes: p < 0.5 ? 'shut' : 'wide', tall: 1 + Math.sin(p * Math.PI) * 0.16, wide: 1 - Math.sin(p * Math.PI) * 0.08, prop: 'puddle', arms: Math.sin(p * Math.PI) })
      else now.step = undefined
    }
  } else if (cue && 'who' in cue && cue.who === who) {
    const { face } = one
    switch (cue.cue) {
      case 'spring': {
        now.eyes = 'wide'
        const { kind } = cue
        if (kind === 'marbles') Object.assign(now, { turn: Math.sin(p * 22) * 0.05, arms: 1, step: p * 5 })
        else if (kind === 'board') Object.assign(now, { prop: 'board', arms: 1, turn: Math.sin(p * 9) * 0.05 })
        else if (kind === 'paint') {
          const hit = p > 0.5
          Object.assign(now, { prop: 'can', eyes: hit ? 'shut' : 'wide', turn: hit ? -out((p - 0.5) * 2) * 0.12 * face : 0 })
        } else if (kind === 'spring') Object.assign(now, { tall: 1 - Math.sin(p * Math.PI) * 0.45, wide: 1 + Math.sin(p * Math.PI) * 0.2 })
        else if (kind === 'iron') {
          const hit = p > 0.42
          Object.assign(now, { prop: 'iron', eyes: hit ? 'shut' : 'wide', tall: hit ? 0.34 + 0.16 * ease((p - 0.42) / 0.58) : 1, wide: hit ? 1.45 - 0.35 * ease((p - 0.42) / 0.58) : 1 })
        } else if (kind === 'knob') {
          at = lean(at, cue.dir, 0.22 * (p < 0.3 ? p / 0.3 : 1))
          if (p > 0.3) Object.assign(now, { z: Math.abs(Math.sin((p - 0.3) * 13)) * 0.3, arms: 1, step: p * 8, eyes: p < 0.5 ? 'wide' : 'shut' })
        } else if (kind === 'honey') Object.assign(now, { prop: 'puddle', tall: 1 + Math.sin(p * 9) * 0.08 })
        else Object.assign(now, { prop: 'duck', z: Math.sin(Math.min(1, p * 2) * Math.PI) * 0.35, tall: 1 + Math.sin(p * Math.PI) * 0.1 })
        break
      }
      case 'slide': {
        const far = p * (cue.path.length - 1), i = Math.min(cue.path.length - 2, Math.floor(far))
        at = mix(middle(cue.path[i]!), middle(cue.path[i + 1]!), far - i)
        now.eyes = 'wide'
        now.arms = 1
        if (cue.how !== 'thrown') now.face = facing(cue.dir)
        const steep = stairs(cue.path[i]!) || stairs(cue.path[i + 1]!)
        if (steep) Object.assign(now, { turn: far * 0.9 * now.face, z: Math.abs(Math.sin(far * Math.PI)) * 0.25 })
        else if (cue.how === 'roll') Object.assign(now, { prop: 'board', turn: Math.sin(t / 60) * 0.03 })
        else if (cue.how === 'thrown') Object.assign(now, { z: Math.sin(p * Math.PI) * 0.4, turn: -0.16 * face })
        else Object.assign(now, { turn: -0.2 * now.face, step: far * 3 })
        break
      }
      case 'fly': {
        at = mix(middle(cue.from), middle(cue.to), p)
        Object.assign(now, { z: Math.sin(p * Math.PI) * 1.7, turn: p * (cue.from === cue.to ? 1 : 2) * facing(cue.dir), arms: 1, eyes: 'wide' })
        if (p > 0.93) Object.assign(now, { turn: 0, tall: 0.6, wide: 1.25 })
        break
      }
      case 'crash': {
        const hit = Math.min(1, p * 5)
        at = lean(at, cue.dir, 0.3 * hit * (1 - ease(Math.max(0, p * 1.4 - 0.4))))
        Object.assign(now, { face: facing(cue.dir), eyes: 'shut', wide: 1 - 0.45 * Math.sin(hit * Math.PI * 0.5) * (1 - ease(p)), tall: 1 + 0.18 * (1 - p), arms: 1 })
        break
      }
      case 'tumble': Object.assign(now, { eyes: 'shut', tall: 0.72 + 0.28 * p, wide: 1.2 - 0.2 * p, arms: 1 }); break
      case 'chute': {
        const hole = middle(CHUTE)
        at = p < 0.3 ? mix(middle(cue.from), hole, p / 0.3) : p < 0.6 ? [hole[0], hole[1], 0.2] : mix([hole[0], hole[1], 0.7], middle(cue.to), (p - 0.6) / 0.4)
        Object.assign(now, { arms: 1, eyes: 'wide', turn: 0.3 * p })
        if (p > 0.3 && p < 0.6) now.tall = 0
        break
      }
      case 'bowl': at = lean(at, cue.dir, 0.35 * (1 - p)); Object.assign(now, { eyes: 'shut', arms: 1, face: facing(cue.dir), turn: 0.06 * facing(cue.dir) }); break
      case 'rest': Object.assign(now, { eyes: 'swirl', turn: Math.sin(t / 200) * 0.04 }); break
      case 'grab': Object.assign(now, { arms: 1, z: Math.sin(p * Math.PI) * 0.25, prop: undefined, turn: 0, eyes: 'open' }); break
      case 'help': Object.assign(now, { arms: 0.6, turn: 0.04 * face }); break
      case 'out': Object.assign(now, { eyes: 'swirl', turn: -0.23 * face * out(p), tall: 1 - 0.1 * p }); break
      case 'home': at = [at[0], at[1] + (outside(one.at) && at[0] < 9 ? p * 1.1 : 0), at[2] * (1 - p)]; if (at[0] > 9) at = [at[0] + p * 1.1, at[1], at[2]]; Object.assign(now, { step: p * 4, tall: 1 }); break
      case 'hurry': Object.assign(now, { eyes: 'wide', z: Math.abs(Math.sin(p * 9)) * 0.15 }); break
    }
  } else if (cue?.cue === 'bowl' && cue.into === who) Object.assign(now, { eyes: 'wide', wide: 0.8 + 0.2 * p, arms: 1 })
  else if (cue?.cue === 'late' && one.mode !== 'out') Object.assign(now, { eyes: 'wide', arms: 1, tall: 1, turn: 0 })
  now.x = at[0]
  now.y = at[1]
  now.z += at[2]
  return now
}
export const beaten = (one: Actor) => one.bumps >= NERVE
export const worthOf = (pieces: readonly number[]) => pieces.reduce((sum, piece) => sum + LOOT[piece]!.worth, 0)
