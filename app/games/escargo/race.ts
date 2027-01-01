import { at, beside, CELLS, column, GARDENS, home, row, STARTS, WAYS, type Side, type Way } from './gardens'

export type ItemId = 'spark' | 'coffee' | 'shell' | 'mole' | 'gust' | 'rain' | 'thrush'
/** What you have to point at before it works */
type Aim = 'fence' | 'way' | 'none'
export const ITEMS: Record<ItemId, { name: string; short: string; aim: Aim }> = {
  spark: { name: 'Spark', short: 'Set a fence on fire. Every fence that touches it burns too.', aim: 'fence' },
  coffee: { name: 'Espresso', short: 'Two goes in a row.', aim: 'none' },
  shell: { name: 'Runaway shell', short: 'Rolls straight on and bounces once. Knocks a snail two squares, and that can be you.', aim: 'way' },
  mole: { name: 'Mole', short: 'Crawl under a fence this turn.', aim: 'none' },
  gust: { name: 'Gust of wind', short: 'Blow a fence a quarter turn round.', aim: 'fence' },
  rain: { name: 'Rain', short: 'The whole garden is slippery until your next turn.', aim: 'none' },
  thrush: { name: 'Hungry thrush', short: 'Carries the snail in front four squares back.', aim: 'none' }
}
/** Squares a slime trail stays wet */
export const TRAIL = 8
/** How far a shell knocks you */
export const KNOCK = 2
const BACK = 4
/** Fences per snail, by the number of snails */
const STOCK = [0, 0, 7, 5, 4]
/** Rounds until a matchbox is back */
const REFILL = 2

export interface Snail { id: number; side: Side; cell: number; trail: number[]; fences: number; item?: ItemId }
/** `slot` says where: see `slotAt`. `by` is the snail that put it there. */
export interface Fence { slot: number; by: number }
export interface Race {
  garden: number
  /** In the order of their turns */
  snails: Snail[]
  fences: Fence[]
  /** Turns until each matchbox of the garden is back; 0 is there now */
  boxes: number[]
  /** Whose turn it is: a place in `snails` */
  turn: number
  /** How many goes are left in this turn */
  goes: number
  /** An item was used this turn */
  used: boolean
  /** This turn a mole digs under fences */
  dig: boolean
  /** Turns that it still rains */
  rain: number
  winner?: number
}
export type Happened =
  | { kind: 'crawl'; id: number; path: number[]; hop: boolean; slid: boolean }
  | { kind: 'box'; id: number; cell: number; item: ItemId }
  | { kind: 'fence'; id: number; slot: number }
  | { kind: 'use'; id: number; item: ItemId }
  /** How many fences the fire had to jump to get there */
  | { kind: 'burn'; fences: (Fence & { after: number })[] }
  | { kind: 'turn'; from: number; to: number }
  | { kind: 'shell'; id: number; path: number[]; sunk: boolean; hit?: number; knocked: number[] }
  | { kind: 'thrush'; id: number; from: number; to: number }
  | { kind: 'pass'; id: number }

// ---- Fences. One lies on two edges, with its middle on a crossing (1 to 8, both ways).
export const SLOTS = 128
export const slotAt = (x: number, y: number, upright: boolean) => ((y - 1) * 8 + x - 1) * 2 + (upright ? 1 : 0)
export const slotOf = (slot: number) => ({ x: (slot >> 1) % 8 + 1, y: (slot >> 4) + 1, upright: slot % 2 === 1 })
/** The edges a fence stands on, as a square and the way out of it */
function edges(slot: number): [cell: number, way: Way][] {
  const { x, y, upright } = slotOf(slot)
  return upright ? [[at(x - 1, y - 1), 1], [at(x - 1, y), 1]] : [[at(x - 1, y - 1), 2], [at(x, y - 1), 2]]
}
/** The two fences that could close this way out of a square */
export function closing(cell: number, way: Way) {
  const next = beside(cell, way), x = Math.max(column(cell), column(next)), y = Math.max(row(cell), row(next)), upright = way % 2 === 1
  return (upright ? [[x, y], [x, y + 1]] : [[x, y], [x + 1, y]])
    .filter(([x, y]) => x! >= 1 && x! <= 8 && y! >= 1 && y! <= 8).map(([x, y]) => slotAt(x!, y!, upright))
}
const ends = (slot: number) => {
  const { x, y, upright } = slotOf(slot)
  return [-1, 0, 1].map(i => upright ? x + (y + i) * 10 : x + i + y * 10)
}
export const touching = (a: number, b: number) => {
  const points = ends(a)
  return ends(b).some(point => points.includes(point))
}

/** Per square, a bit for every way that is closed by a fence */
export function wallsOf(fences: Fence[]) {
  const walls = new Uint8Array(CELLS)
  for (const { slot } of fences) {
    for (const [cell, way] of edges(slot)) {
      walls[cell]! |= 1 << way
      walls[beside(cell, way)]! |= 1 << (way + 2) % 4
    }
  }
  return walls
}
/** The gardens once more, as plain tables: the computer snails look at thousands of squares per turn. */
const GROUNDS = GARDENS.map(({ cabbages, water, ants, pipes }) => {
  const solid = new Uint8Array(CELLS), next = new Int8Array(CELLS * 4).fill(-1), ant = new Int8Array(CELLS).fill(-1), pipe = new Int8Array(CELLS).fill(-1)
  for (const cell of [...cabbages, ...water]) solid[cell] = 1
  for (let cell = 0; cell < CELLS; cell++) {
    ant[cell] = ants[cell] ?? -1
    pipe[cell] = pipes[cell] ?? -1
    for (const way of WAYS) {
      const to = beside(cell, way)
      if (to >= 0 && !solid[to]) next[cell * 4 + way] = to
    }
  }
  return { solid, next, ant, pipe }
})
const FINISH = ([0, 1, 2, 3] as const).map(side => Uint8Array.from({ length: CELLS }, (_, cell) => Number(home(side, cell))))
const solid = (race: Race, cell: number) => GROUNDS[race.garden]!.solid[cell] === 1
/** The square you get to, or -1 */
function step(race: Race, walls: Uint8Array, cell: number, way: Way, under = false) {
  if (!under && walls[cell]! & 1 << way) return -1
  return GROUNDS[race.garden]!.next[cell * 4 + way]!
}
/** Where the ants or a pipe bring you from here, or -1 */
function carried(race: Race, walls: Uint8Array, cell: number) {
  const { ant, pipe } = GROUNDS[race.garden]!, way = ant[cell]!
  return way < 0 ? pipe[cell]! : step(race, walls, cell, way as Way)
}

const first = new Int16Array(CELLS), after = new Int16Array(CELLS * 4), line = new Uint8Array(CELLS)
/** From every square, how many squares it is to the finish. Slime and other snails don't count. */
export function distances(race: Race, side: Side, walls: Uint8Array = wallsOf(race.fences)) {
  const away = new Int16Array(CELLS).fill(-1), finish = FINISH[side]!
  // Who can get to a square, as a chain of ways out: `first` by square, `after` by way
  first.fill(-1)
  let length = 0
  for (let cell = 0; cell < CELLS; cell++) {
    if (solid(race, cell)) continue
    for (const way of WAYS) {
      const next = step(race, walls, cell, way)
      if (next < 0) continue
      const on = finish[next] ? -1 : carried(race, walls, next), to = on < 0 ? next : on
      after[cell * 4 + way] = first[to]!
      first[to] = cell * 4 + way
    }
    if (finish[cell]) {
      away[cell] = 0
      line[length++] = cell
    }
  }
  for (let i = 0; i < length; i++) {
    for (let link = first[line[i]!]!; link >= 0; link = after[link]!) {
      const cell = link >> 2
      if (away[cell]! >= 0) continue
      away[cell] = away[line[i]!]! + 1
      line[length++] = cell
    }
  }
  return away
}
/** How many goes this snail needs when it uses all the slime on its way and nobody gets in between */
export function goesToGo(race: Race, { side, cell: start }: Snail, walls: Uint8Array) {
  const finish = FINISH[side]!, wet = new Uint8Array(CELLS).fill(race.rain ? 1 : 0), count = new Int16Array(CELLS).fill(-1)
  if (finish[start]) return 0
  for (const { trail } of race.snails) for (const cell of trail) wet[cell] = 1
  let length = 1
  line[0] = start
  count[start] = 0
  for (let i = 0; i < length; i++) {
    const cell = line[i]!
    for (const way of WAYS) {
      let to = cell
      for (let slide = 0; slide < 2; slide++) {
        to = step(race, walls, to, way)
        if (to < 0) break
        const on = finish[to] ? -1 : carried(race, walls, to), end = on < 0 ? to : on
        if (count[end]! < 0) {
          count[end] = count[cell]! + 1
          if (finish[end]) return count[end]!
          line[length++] = end
        }
        if (on >= 0 || !wet[to]) break
      }
    }
  }
  return 40
}
export const toGo = (race: Race, snail: Snail, walls?: Uint8Array) => home(snail.side, snail.cell) ? 0 : distances(race, snail.side, walls)[snail.cell]!

/** Why a fence can't go there, or undefined when it can. `without` is a fence that leaves its place for it. */
export function refusal(race: Race, slot: number, without?: number) {
  const fences = race.fences.filter(fence => fence.slot !== without), { x, y, upright } = slotOf(slot)
  const taken = (x: number, y: number, upright: boolean) => x >= 1 && y >= 1 && x <= 8 && y <= 8 && fences.some(fence => fence.slot === slotAt(x, y, upright))
  if (taken(x, y, true) || taken(x, y, false) || [-1, 1].some(i => upright ? taken(x, y + i, true) : taken(x + i, y, false))) return 'There’s a fence in the way.'
  const walls = wallsOf([...fences, { slot, by: -1 }])
  for (const { side } of race.snails) {
    const away = distances(race, side, walls)
    for (let cell = 0; cell < CELLS; cell++) if (away[cell]! < 0 && !solid(race, cell)) return 'That would close off a piece of the garden.'
  }
}

// ---- Crawling
export interface Crawl { to: number; path: number[]; hop: boolean; slid: boolean }
export const slimy = (race: Race, cell: number) => race.rain > 0 || race.snails.some(({ trail }) => trail.includes(cell))

/** Every place this snail can crawl to in one go */
export function crawls(race: Race, snail: Snail, walls: Uint8Array = wallsOf(race.fences)): Crawl[] {
  const found = new Map<number, Crawl>(), busy = (cell: number) => race.snails.some(other => other.cell === cell)
  function add(path: number[], hop: boolean, slid: boolean) {
    const last = path.at(-1)!, on = home(snail.side, last) ? -1 : carried(race, walls, last)
    const whole = on < 0 || busy(on) ? path : [...path, on], to = whole.at(-1)!
    if (!found.has(to)) found.set(to, { to, path: whole, hop, slid })
    return whole === path
  }
  const slides: number[][] = []
  for (const way of WAYS) {
    const next = step(race, walls, snail.cell, way, race.dig)
    if (next < 0) continue
    if (busy(next)) {
      // Over the other one's shell, or off to the side when there's no room behind it
      const over = step(race, walls, next, way)
      if (over >= 0 && !busy(over)) add([next, over], true, false)
      else for (const aside of [(way + 1) % 4, (way + 3) % 4] as Way[]) {
        const spot = step(race, walls, next, aside)
        if (spot >= 0 && !busy(spot)) add([next, spot], true, false)
      }
      continue
    }
    const stays = add([next], false, false)
    if (!stays || home(snail.side, next) || !slimy(race, next)) continue
    const on = step(race, walls, next, way)
    if (on >= 0 && !busy(on)) slides.push([next, on])
  }
  for (const path of slides) add(path, false, true)
  return [...found.values()]
}

// ---- The race
export function start(garden: number, ids: number[]): Race {
  const sides: Side[] = ids.length === 2 ? [0, 2] : [0, 1, 2, 3]
  return {
    garden, fences: [], boxes: GARDENS[garden]!.boxes.map(() => 0), turn: 0, goes: 1, used: false, dig: false, rain: 0,
    snails: ids.map((id, i) => ({ id, side: sides[i]!, cell: STARTS[sides[i]!], trail: [], fences: STOCK[ids.length]! }))
  }
}
export const copy = (race: Race): Race => ({
  ...race, boxes: race.boxes.slice(), fences: race.fences.slice(), snails: race.snails.map(snail => ({ ...snail, trail: snail.trail.slice() }))
})
export const current = (race: Race) => race.snails[race.turn]!
/** Who is closest to the finish, first in line first */
export function standings(race: Race) {
  const walls = wallsOf(race.fences)
  return race.snails.map(({ id, side, cell }, i) => ({
    id, togo: home(side, cell) ? 0 : distances(race, side, walls)[cell]!,
    // At the same distance, whoever moves sooner is ahead.
    wait: (i - race.turn + race.snails.length) % race.snails.length
  })).sort((a, b) => Number(b.id === race.winner) - Number(a.id === race.winner) || a.togo - b.togo || a.wait - b.wait)
}

/** The further behind, the better the matchbox. */
export function unpack(race: Race, snail: Snail, random: () => number): ItemId {
  const walls = wallsOf(race.fences), others = race.snails.filter(other => other !== snail)
  const gap = toGo(race, snail, walls) - Math.min(...others.map(other => toGo(race, other, walls)))
  const chances: Record<ItemId, number> = gap <= 0
    ? { spark: 2, coffee: 0.5, shell: 1.5, mole: 2, gust: 3, rain: 3, thrush: 0 }
    : gap <= 2
      ? { spark: 3, coffee: 2, shell: 3, mole: 2, gust: 2, rain: 1, thrush: 1 }
      : { spark: 2, coffee: 4, shell: 3, mole: 2, gust: 0.5, rain: 0.5, thrush: 4 }
  let pick = random() * Object.values(chances).reduce((a, b) => a + b)
  for (const [item, chance] of Object.entries(chances) as [ItemId, number][]) if ((pick -= chance) < 0) return item
  return 'coffee'
}

function endGo(race: Race) {
  if (race.winner !== undefined || --race.goes > 0) return
  race.turn = (race.turn + 1) % race.snails.length
  Object.assign(race, { goes: 1, used: false, dig: false, rain: Math.max(0, race.rain - 1) })
  const { boxes } = GARDENS[race.garden]!
  race.boxes = race.boxes.map((wait, i) => wait > 1 || (wait === 1 && !race.snails.some(({ cell }) => cell === boxes[i])) ? wait - 1 : wait)
}
const finish = (race: Race, snail: Snail) => {
  if (race.winner === undefined && home(snail.side, snail.cell)) race.winner = snail.id
}

/** Crawl, and say what happened; undefined when that isn't allowed. */
export function crawl(race: Race, to: number, random: () => number): Happened[] | undefined {
  const snail = current(race), way = crawls(race, snail).find(crawl => crawl.to === to)
  if (!way) return
  const news: Happened[] = [{ kind: 'crawl', id: snail.id, path: [snail.cell, ...way.path], hop: way.hop, slid: way.slid }]
  // A hop goes over the other snail: no slime there, and no matchbox from under it.
  const ground = way.hop ? way.path.slice(1) : way.path
  snail.trail = [...snail.trail, snail.cell, ...ground.slice(0, -1)].slice(-TRAIL)
  snail.cell = to
  race.dig = false
  GARDENS[race.garden]!.boxes.forEach((cell, i) => {
    if (race.boxes[i] || !ground.includes(cell) || snail.item) return
    snail.item = unpack(race, snail, random)
    race.boxes[i] = REFILL * race.snails.length
    news.push({ kind: 'box', id: snail.id, cell, item: snail.item })
  })
  finish(race, snail)
  endGo(race)
  return news
}
export function build(race: Race, slot: number): Happened[] | undefined {
  const snail = current(race)
  if (!snail.fences || !Number.isInteger(slot) || slot < 0 || slot >= SLOTS || refusal(race, slot)) return
  snail.fences--
  race.fences.push({ slot, by: snail.id })
  race.dig = false
  endGo(race)
  return [{ kind: 'fence', id: snail.id, slot }]
}
/** Only for a snail that can't go anywhere */
export function pass(race: Race): Happened[] | undefined {
  const snail = current(race)
  if (crawls(race, snail).length) return
  endGo(race)
  return [{ kind: 'pass', id: snail.id }]
}

/** The fire, fence by fence */
export function fire(race: Race, slot: number) {
  const first = race.fences.find(fence => fence.slot === slot)
  if (!first) return []
  const burning = [{ ...first, after: 0 }]
  for (const from of burning) {
    for (const fence of race.fences) {
      if (!burning.some(({ slot }) => slot === fence.slot) && touching(from.slot, fence.slot)) burning.push({ ...fence, after: from.after + 1 })
    }
  }
  return burning
}
/** Where a shell rolls, whom it hits and where that snail ends up */
export function roll(race: Race, way: Way) {
  const snail = current(race), walls = wallsOf(race.fences), { water } = GARDENS[race.garden]!, path = [snail.cell]
  let heading = way, cell = snail.cell, bounced = false, hit: Snail | undefined, sunk = false
  for (;;) {
    const next = walls[cell]! & 1 << heading ? -1 : beside(cell, heading)
    if (next >= 0 && water.includes(next)) {
      path.push(next)
      sunk = true
      break
    }
    if (next < 0 || solid(race, next)) {
      if (bounced) break
      bounced = true
      heading = (heading + 2) % 4 as Way
      // Against the fence right in front of you: it comes straight back.
      path.push(cell)
    } else path.push(cell = next)
    hit = race.snails.find(other => other.cell === cell)
    if (hit) break
  }
  const knocked: number[] = []
  if (hit) {
    for (let i = 0, spot = hit.cell; i < KNOCK; i++) {
      spot = step(race, walls, spot, heading)
      if (spot < 0 || race.snails.some(other => other.cell === spot)) break
      knocked.push(spot)
      if (home(hit.side, spot)) break
    }
    // Ants and pipes don't ask how you got there.
    const last = knocked.at(-1), on = last === undefined || home(hit.side, last) ? -1 : carried(race, walls, last)
    if (on >= 0 && !race.snails.some(other => other !== hit && other.cell === on)) knocked.push(on)
  }
  return { path, hit, knocked, sunk }
}
/** Whom the thrush takes, and where it drops them */
export function prey(race: Race) {
  const me = current(race), victim = standings(race).map(({ id }) => race.snails.find(snail => snail.id === id)!).find(snail => snail !== me)!
  const { trail } = victim, free = (cell: number) => !race.snails.some(snail => snail.cell === cell)
  // Somebody in the way? Then not quite as far back, never further.
  for (let i = Math.max(0, trail.length - BACK); i < trail.length; i++) if (free(trail[i]!)) return { victim, to: trail[i]!, i }
}
/** Can this item do anything right now? With a target: can it do it there? */
export function useful(race: Race, item: ItemId, target?: number): boolean {
  if (race.used) return false
  if (ITEMS[item].aim === 'fence') {
    if (target === undefined) return race.fences.some(({ slot }) => useful(race, item, slot))
    return race.fences.some(({ slot }) => slot === target) && (item === 'spark' || !refusal(race, target ^ 1, target))
  }
  if (item === 'shell') return target === undefined || WAYS.includes(target as Way)
  return item !== 'thrush' || !!prey(race)
}
/** Use what you're holding. It doesn't cost your turn. */
export function use(race: Race, target?: number): Happened[] | undefined {
  const snail = current(race), { item } = snail
  if (!item || (ITEMS[item].aim !== 'none' && target === undefined) || !useful(race, item, target)) return
  const news: Happened[] = [{ kind: 'use', id: snail.id, item }]
  snail.item = undefined
  race.used = true
  if (item === 'coffee') race.goes++
  if (item === 'mole') race.dig = true
  if (item === 'rain') race.rain = race.snails.length
  if (item === 'spark') {
    const fences = fire(race, target!)
    race.fences = race.fences.filter(({ slot }) => !fences.some(burnt => burnt.slot === slot))
    news.push({ kind: 'burn', fences })
  }
  if (item === 'gust') {
    race.fences = race.fences.map(fence => fence.slot === target ? { ...fence, slot: target ^ 1 } : fence)
    news.push({ kind: 'turn', from: target!, to: target! ^ 1 })
  }
  if (item === 'shell') {
    const { path, hit, knocked, sunk } = roll(race, target as Way)
    news.push({ kind: 'shell', id: snail.id, path, sunk, hit: hit?.id, knocked: hit ? [hit.cell, ...knocked] : [] })
    if (hit && knocked.length) {
      hit.cell = knocked.at(-1)!
      finish(race, hit)
    }
  }
  if (item === 'thrush') {
    const { victim, to, i } = prey(race)!
    news.push({ kind: 'thrush', id: victim.id, from: victim.cell, to })
    victim.trail = victim.trail.slice(0, i)
    victim.cell = to
  }
  return news
}
