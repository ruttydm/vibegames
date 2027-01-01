import { beside, CELLS, home, WAYS, type Way } from './gardens'
import { build, closing, copy, crawl, crawls, current, distances, ITEMS, refusal, use, useful, wallsOf, type Race, type Snail } from './race'

/** noise: how wrong it judges. looks: how many plans it checks against your answer. builds: how often it thinks of a fence at all. */
export const LEVELS = [
  { name: 'Garden snail', noise: 3, looks: 0, builds: 0.3 },
  { name: 'Racing snail', noise: 0.5, looks: 0, builds: 0.65 },
  { name: 'Champion', noise: 0.08, looks: 7, builds: 1 }
] as const

export type Plan = { to: number } | { slot: number } | { use: true; target?: number } | { pass: true }
/** A box is opened with closed eyes: the bots only know that there is something in it. */
const blind = () => 0.5

/** How many goes this snail needs when it uses all the slime on its way. Nobody else is in the way. */
function goes(race: Race, snail: Snail, walls: Uint8Array) {
  if (home(snail.side, snail.cell)) return 0
  const alone = { ...race, snails: [{ ...snail, cell: -1, trail: race.snails.flatMap(({ trail }) => trail) }], dig: false }
  const count = new Int16Array(CELLS).fill(-1), line = [snail.cell]
  count[snail.cell] = 0
  for (let i = 0; i < line.length; i++) {
    const cell = line[i]!
    for (const { to } of crawls(alone, { ...snail, cell }, walls)) {
      if (count[to]! >= 0) continue
      count[to] = count[cell]! + 1
      if (home(snail.side, to)) return count[to]!
      line.push(to)
    }
  }
  return 40
}

/** How good this is for the snail with this id. Higher is better. */
function judge(race: Race, id: number) {
  if (race.winner !== undefined) return race.winner === id ? 1000 : -1000
  const walls = wallsOf(race.fences), me = race.snails.find(snail => snail.id === id)!, mover = current(race)
  const need = (snail: Snail) => goes(race, snail, walls) - (snail === mover ? race.goes : 0)
  const mine = need(me), others = race.snails.filter(snail => snail !== me).map(need)
  return Math.min(...others) * 1.1 + others.reduce((a, b) => a + b) / others.length * 0.3 - mine * 1.3 + me.fences * 0.12 + (me.item ? 1.3 : 0)
}

/** Fences that stand across somebody's shortest way */
function obstacles(race: Race, id: number) {
  const walls = wallsOf(race.fences), slots = new Set<number>()
  for (const snail of race.snails) {
    if (snail.id === id) continue
    const away = distances(race, snail.side, walls)
    let cell = snail.cell
    for (let i = 0; i < 30 && away[cell]! > 0; i++) {
      let best = -1, out: Way = 0
      for (const way of WAYS) {
        const next = walls[cell]! & 1 << way ? -1 : beside(cell, way)
        if (next >= 0 && away[next]! >= 0 && (best < 0 || away[next]! < away[best]!)) [best, out] = [next, way]
      }
      if (best < 0 || away[best]! >= away[cell]!) break
      for (const slot of closing(cell, out)) slots.add(slot)
      cell = best
    }
  }
  return [...slots].filter(slot => !refusal(race, slot))
}
function plans(race: Race, builds: boolean): Plan[] {
  const snail = current(race)
  return [...crawls(race, snail).map(({ to }) => ({ to })), ...(builds && snail.fences ? obstacles(race, snail.id).map(slot => ({ slot })) : [])]
}
export function carryOut(race: Race, plan: Plan, random: () => number) {
  if ('to' in plan) return crawl(race, plan.to, random)
  if ('slot' in plan) return build(race, plan.slot)
  if ('use' in plan) return use(race, plan.target)
}
function rank(race: Race, id: number, noise: number, random: () => number, builds = true) {
  return plans(race, builds).map((plan) => {
    const next = copy(race)
    carryOut(next, plan, blind)
    return { plan, next, score: judge(next, id) + random() * noise }
  }).sort((a, b) => b.score - a.score)
}
/** The best thing to do, and how good that is */
function best(race: Race, id: number, { noise, looks, builds }: { noise: number; looks: number; builds: boolean }, random: () => number) {
  const ranked = rank(race, id, noise, random, builds)
  if (!looks) return ranked[0]
  return ranked.slice(0, looks).map((option) => {
    if (option.next.winner !== undefined || current(option.next).id === id) return option
    // What the next snail would like best, and what that does to us
    const reply = rank(option.next, current(option.next).id, 0, random)[0]
    return reply ? { ...option, score: judge(reply.next, id) + random() * noise } : option
  }).sort((a, b) => b.score - a.score)[0]
}

export function think(race: Race, level: number, random: () => number): Plan {
  const snail = current(race), habits = LEVELS[level]!, { item } = snail, style = { ...habits, builds: random() < habits.builds }, plain = best(race, snail.id, style, random)
  if (!plain) return { pass: true }
  if (item && !race.used && (plain.next.winner !== snail.id)) {
    const targets = ITEMS[item].aim === 'fence' ? race.fences.map(({ slot }) => slot) : item === 'shell' ? [...WAYS] : [undefined]
    const uses = targets.filter(target => useful(race, item, target)).map((target) => {
      const next = copy(race)
      use(next, target)
      return { target, next, score: judge(next, snail.id) }
    }).sort((a, b) => b.score - a.score)
    const [top] = uses
    if (top?.next.winner === snail.id) return { use: true, target: top.target }
    const after = top && top.next.winner === undefined && best(top.next, snail.id, style, random)
    if (after && after.score > plain.score - 0.4) return { use: true, target: top.target }
  }
  return plain.plan
}
/** What a snail does when nobody tells it what to do: crawl on, the shortest way. */
export function wander(race: Race): Plan {
  const snail = current(race), away = distances(race, snail.side), [nearest] = crawls(race, snail).sort((a, b) => away[a.to]! - away[b.to]!)
  return nearest ? { to: nearest.to } : { pass: true }
}
