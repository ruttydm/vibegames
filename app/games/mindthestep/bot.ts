import { back, DIRS, DOOR, DOORS, LINKS, outside, roomOf, ROOMS, TILES, WAYS, wayTo, type Dir } from './house'
import { raid, Raid, whole, type Plan, type Route } from './raid'
import { COINS, costOf, fits, KINDS, LATE, LOOKS, ORDER, PEEKS, type Kind, type Trap } from './traps'

type Random = () => number
const any = <T>(list: readonly T[], random: Random) => list[Math.floor(random() * list.length)]!
const shuffled = <T>(list: readonly T[], random: Random) => list.map(one => [random(), one] as const).sort((a, b) => a[0] - b[0]).map(([, one]) => one)

/** What a burglar knows: what was bought, and where something stands in the rooms he looked into */
export interface Clues { receipt: readonly Kind[]; /** Rooms seen */ rooms: readonly number[]; /** Places in them where something is */ marks: readonly number[] }

/** How many houses and raids the computer goes through in its head */
export const LEVELS = [
  { name: 'Sleepy', about: 'sets its traps where it likes, and walks right in', rigs: 1, raids: 4 },
  { name: 'Nosy', about: 'a fair match', rigs: 10, raids: 24 },
  { name: 'Crafty', about: 'reads your receipt very carefully', rigs: 30, raids: 60 }
] as const

/** A raid that makes sense: some loot for each of the two, in a good order, and a look here and there. */
export function roam(loot: readonly number[], random: Random): Plan {
  const pieces = shuffled(loot.map((_, i) => i), random), split = 1 + Math.floor(random() * 3), idle = random() < 0.08
  const plan = [pieces.slice(0, split), pieces.slice(split, idle ? split : split + 1 + Math.floor(random() * 3))].map((wanted): Route => {
    for (let n = wanted.length; n > 0; n--) {
      const way: number[] = [any(WAYS, random).step]
      // Some wait for a moment, so the other one finds the traps first.
      if (random() < 0.2) for (let wait = Math.floor(random() * 5); wait > 0; wait--) way.push(way[0]!)
      let todo = wanted.slice(0, n).map(i => loot[i]!)
      while (todo.length) {
        const here = way.at(-1)!, [next] = todo.map(at => ({ at, far: wayTo(here, at)!.length * (0.8 + random() * 0.4) })).sort((a, b) => a.far - b.far)
        way.push(...wayTo(here, next!.at)!)
        todo = todo.filter(at => !way.includes(at))
      }
      if (random() < 0.35) way.push(...wayTo(way.at(-1)!, any(WAYS, random).step)!)
      const all = whole(way), spare = LATE - (all.length - 1)
      if (spare < 0) continue
      const steps = shuffled(all.flatMap((at, i) => i && !outside(at) && at !== all[i - 1] && !all.slice(0, i).includes(at) ? [i] : []), random)
      return { way, looks: steps.slice(0, Math.min(spare, LOOKS, Math.floor(random() * (LOOKS + 2)))).sort((a, b) => a - b) }
    }
    return { way: [], looks: [] }
  })
  return plan as Plan
}

const PLACES = TILES.filter(at => LINKS[at]!.some(Boolean))

/** Junk all over the house, as chains: most traps stand where the one before throws somebody. */
export function litter(loot: readonly number[], random: Random): Trap[] {
  const traps: Trap[] = []
  const put = (kind: Kind, at: number, dir?: Dir) => {
    if (!fits(kind, at, loot) || traps.some(trap => trap.at === at) || costOf(traps) + KINDS[kind].cost > COINS) return false
    traps.push(kind === 'board' ? { kind, at, dir: dir ?? any(DIRS, random) } : { kind, at })
    return true
  }
  for (let tries = 0; tries < 60 && costOf(traps) < COINS; tries++) {
    const last = traps.at(-1)
    if (last && last.kind !== 'knob' && random() < 0.8) {
      // See where that one ends, and put something there.
      const dir = any(DIRS.filter(dir => LINKS[last.at]![back(dir)]), random), ends = Raid.test(traps, last.at, dir, loot).cues.flatMap(cue => cue.cue === 'slide' ? cue.path.slice(-2) : cue.cue === 'fly' ? [cue.to] : [])
      if (ends.length && put(any(['iron', 'paint', 'board', 'spring', 'marbles', 'honey'] as const, random), any(ends, random))) continue
    }
    const kind = any(ORDER, random)
    put(kind, kind === 'knob' ? DOOR + Math.floor(random() * DOORS.length) : any(PLACES, random))
  }
  return traps
}

/** The best of some houses against a lot of raids */
export function rig(loot: readonly number[], rigs: number, random: Random): Trap[] {
  const raids = Array.from({ length: 30 }, () => roam(loot, random))
  let best: Trap[] = [], least = Infinity
  for (let i = 0; i < rigs; i++) {
    const traps = litter(loot, random), worth = rigs === 1 ? 0 : raids.reduce((sum, plan) => {
      const { worth, bumps, chain } = raid(traps, plan, loot)
      // It likes a good show as well.
      return sum + worth - (bumps[0] + bumps[1]) * 0.3 - chain * 0.3
    }, 0)
    if (worth < least) [least, best] = [worth, traps]
  }
  return best
}

/** Rooms worth a look: any of them, and rather one with loot. */
export const peek = (loot: readonly number[], random: Random) => shuffled(ROOMS.map((_, i) => i), random).sort((a, b) => +loot.some(at => roomOf(at) === b) - +loot.some(at => roomOf(at) === a)).slice(0, PEEKS)

/** What somebody sees who shines a torch into a room: that there is something, not what it is. */
export const marksIn = (traps: readonly Trap[], room: number) => traps.filter(({ at }) => roomsAt(at).includes(room)).map(({ at }) => at)
export const roomsAt = (at: number) => at >= DOOR ? [roomOf(DOORS[at - DOOR]!.a), roomOf(DOORS[at - DOOR]!.b)] : [roomOf(at)]

/** A house that could be this one, going by the receipt and what the torch showed */
export function guess({ receipt, rooms, marks }: Clues, loot: readonly number[], random: Random): Trap[] {
  const traps: Trap[] = [], known = [...marks]
  for (const kind of shuffled(receipt, random)) {
    const fit = known.filter(at => fits(kind, at, loot))
    let at = fit.length ? any(fit, random) : -1
    for (let tries = 0; at < 0 && tries < 20; tries++) {
      const other = kind === 'knob' ? DOOR + Math.floor(random() * DOORS.length) : any(PLACES, random)
      if (fits(kind, other, loot) && !traps.some(trap => trap.at === other) && !roomsAt(other).some(room => rooms.includes(room))) at = other
    }
    if (at < 0) continue
    known.splice(known.indexOf(at), known.includes(at) ? 1 : 0)
    traps.push(kind === 'board' ? { kind, at, dir: any(DIRS, random) } : { kind, at })
  }
  return traps
}

/** The raid that goes best in most of the houses this could be */
export function scheme(clues: Clues, loot: readonly number[], raids: number, random: Random): Plan {
  const houses = Array.from({ length: 16 }, () => guess(clues, loot, random))
  let best = roam(loot, random), most = -1
  for (let i = 0; i < raids; i++) {
    const plan = i ? roam(loot, random) : best, worth = houses.reduce((sum, traps) => sum + raid(traps, plan, loot).worth, 0)
    if (worth > most) [most, best] = [worth, plan]
  }
  return best
}
