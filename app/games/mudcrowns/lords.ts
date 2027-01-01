import { BUILD, FIGHTING, gap, HOME, JOB, MARCH, REST, TRAIN, type Building, type Feud, type Town, type Unit } from './engine'
import { AGE, ARCHER, ARMOUR, BARRACKS, BLADES, BUILDINGS, CASTLE, CATAPULT, CHAPEL, FARM, FOOD, GOLD, HALL, HOUSE, KNIGHT, LESSONS, MONK, RAM, RANGE, RATE, SMITHY, SPEAR, STABLE, STONE, STORE, SWORD, TOOLS, TOWER, UNITS, VILLAGER, WOOD, WORKSHOP, type Cost } from './rules'

/** What a computer lord remembers between two thoughts. */
export interface Mind {
  /** Attacks so far */
  wave: number
  /** Tick of the last change of plan */
  since: number
  foe: number
  /** The army is away */
  out: boolean
  /** From 0 to 1: every lord likes other soldiers */
  taste: number
  /** The soldier it is saving for */
  next?: number
  /** How to share out the villagers */
  want?: number[]
}

/** By skill: easy, fair, hard */
const VILLAGERS = [16, 26, 36], FIRST = [480, 330, 240], WAVE = [6, 11, 15], MORE = [2, 4, 6], ADVANCE = [[13, 18], [13, 22], [14, 24]]

/** One thought of a computer lord, once a second. It gives the same orders as a player, and gets no help. */
export function think(feud: Feud, town: Town) {
  const { team, skill, mind, store } = town, now = Math.floor(feud.tick / RATE)
  if (skill === 0 && now % 3) return
  const own = feud.buildings.filter(b => b.team === team), done = own.filter(b => b.built >= 1)
  const people = feud.units.filter(u => u.team === team), villagers = people.filter(u => u.kind === VILLAGER), army = people.filter(u => u.kind !== VILLAGER)
  const hall = done.find(b => b.kind === HALL)
  if (!hall) return
  const order = (...numbers: number[]) => feud.lead(team, numbers)
  const has = (kind: number) => done.some(b => b.kind === kind), many = (kind: number) => own.filter(b => b.kind === kind).length
  const reserve: Cost = [0, 0, 0, 0]
  const spare = (cost: Cost) => cost.every((n, i) => !n || store[i]! - n >= reserve[i]!)

  defend(feud, town, own, hall, army)

  // ---- the next age, and what to keep for it
  const goal = Math.min(VILLAGERS[skill]!, Math.round(feud.limit * 0.55)), ready = villagers.length >= Math.min(goal, ADVANCE[skill]![town.age] ?? 99)
  const learning = feud.learning(team, AGE), next = LESSONS[AGE]!.levels[town.age]
  if (next && ready && !learning && has(BARRACKS)) {
    if (feud.has(town, next.cost)) order(TRAIN, AGE, 0)
    else next.cost.forEach((n, i) => {
      reserve[i] = n
    })
  }

  // ---- villagers
  const want = mind.want = town.age === 0 ? [12, 9, ready ? 1 : 1.5, 0] : town.age === 1 ? [10, 7, 6, 2] : [10, 6, 8, 3]
  for (let i = 0; i < 4; i++) if (store[i]! > 700) want[i] = 0
  for (const unit of villagers) if (unit.task === REST) feud.employ(unit)
  if (now % 4 === 0) balance(feud, team, villagers, want)
  const training = hall.queue.filter(item => item === VILLAGER).length
  if (villagers.length + training < goal && training < (skill ? 2 : 1) && (store[FOOD] - 50 >= reserve[FOOD] || villagers.length < 10 + skill * 4)) order(TRAIN, VILLAGER, 0)

  // ---- buildings
  const rising = own.filter(b => b.built < 1), busy = (kind: number) => rising.some(b => b.kind === kind)
  const put = (kind: number, x = hall.x, y = hall.y, from = 3, to = 15, margin = 1) => {
    const { cost, age } = BUILDINGS[kind]!
    if (age > town.age || !spare(cost) || !feud.has(town, cost)) return false
    const spot = place(feud, kind, x, y, from, to, margin)
    if (!spot) return false
    order(BUILD, kind, spot[1] * feud.size + spot[0])
    return true
  }
  for (const b of rising) {
    // Something was left half done.
    if (feud.units.some(u => u.team === team && u.mark === b.id && u.kind === VILLAGER)) continue
    const unit = nearest(villagers, b.x, b.y)
    if (unit) feud.construct(unit, b)
  }
  if (town.beds < feud.limit && town.beds - town.heads < 3 + town.heads / 10 && rising.filter(b => b.kind === HOUSE).length < (town.heads > 35 ? 2 : 1)) put(HOUSE)
  if (rising.length < 3 + skill) {
    if (!busy(STORE)) for (const kind of [WOOD, GOLD, STONE]) {
      if (!want[kind] || (kind !== WOOD && villagers.length < 8)) continue
      const far = Math.min(...done.filter(b => b.kind === HALL || b.kind === STORE).map(b => feud.closest(b.x, b.y, kind, 5)[1]))
      if (far < 4.6) continue
      const [tile] = feud.closest(hall.x, hall.y, kind, 22)
      if (tile >= 0 && put(STORE, tile % feud.size + 0.5, Math.floor(tile / feud.size) + 0.5, 1, 4, 0)) break
    }
    const mouths = villagers.length * want[FOOD]! / (want[0]! + want[1]! + want[2]! + want[3]! || 1), bushes = feud.closest(hall.x, hall.y, FOOD, 9)[0] >= 0 ? 8 : 0
    if (many(FARM) + bushes < mouths && rising.filter(b => b.kind === FARM).length < 2) put(FARM, hall.x, hall.y, 2, 12, 0)
    if (!many(BARRACKS) && villagers.length >= 9) put(BARRACKS, hall.x, hall.y, 5)
    if (town.age > 0) {
      const first = mind.taste < 0.5 ? RANGE : STABLE, second = first === RANGE ? STABLE : RANGE
      if (!many(first)) put(first, hall.x, hall.y, 5)
      else if (!many(SMITHY)) put(SMITHY)
      else if (!many(WORKSHOP) && (skill > 0 || now > 900)) put(WORKSHOP, hall.x, hall.y, 5)
      else if (!many(second) && skill > 0) put(second, hall.x, hall.y, 5)
      else if (!many(CHAPEL) && skill > 0 && mind.taste > 0.35) put(CHAPEL)
      else if (many(TOWER) < skill + 1) put(TOWER, hall.x, hall.y, 5, 9)
      if (town.age > 1 && !many(CASTLE)) put(CASTLE, hall.x, hall.y, 5)
      // Too rich: more places to train, and a second hall.
      if (skill > 0 && store[WOOD] > 450 && own.length < 60) {
        const kind = [BARRACKS, first, second][Math.floor(feud.rnd() * 3)]!
        if (many(kind) < 1 + skill) put(kind, hall.x, hall.y, 5)
        if (many(HALL) < 2 && store[STONE] > 250 && villagers.length > 20) {
          const [tile] = feud.closest(feud.size / 2, feud.size / 2, GOLD, 30)
          if (tile >= 0 && gap(hall.x, hall.y, tile % feud.size, tile / feud.size) < 24) put(HALL, tile % feud.size, Math.floor(tile / feud.size), 3, 6)
        }
      }
    }
  }

  // ---- the smithy
  if (has(SMITHY) && now % 5 === 0) {
    for (const item of skill ? [BLADES, TOOLS, ARMOUR] : [BLADES]) {
      const price = feud.price(town, item)
      if (price && !feud.learning(team, item) && spare(price.cost) && army.length > 4) {
        order(TRAIN, item, 0)
        break
      }
    }
  }

  // ---- soldiers
  const scared = feud.tick - town.hurt < 150
  if (scared) reserve.fill(0)
  // Hands first: only a small guard until the town can feed more.
  const most = skill ? feud.limit : WAVE[0]! + mind.wave * MORE[0]! + 2
  const guard = villagers.length >= goal ? most : Math.floor(villagers.length * (now > FIRST[skill]! && skill ? 0.8 : 0.35))
  if ((scared || (villagers.length >= 10 && army.length < guard)) && town.heads < town.beds && army.length < feud.limit - goal + (villagers.length >= goal ? 0 : -3)) {
    const kind = mind.next ?? recruit(feud, town, done, army)
    mind.next = kind < 0 ? undefined : kind
    if (kind >= 0 && spare(UNITS[kind]!.cost) && feud.has(town, UNITS[kind]!.cost)) {
      order(TRAIN, kind, 0)
      mind.next = undefined
    } else if (scared || now % 20 === 0) mind.next = undefined
  }
  campaign(feud, town, hall, army, now)
}

function defend(feud: Feud, town: Town, own: Building[], hall: Building, army: Unit[]) {
  if (feud.tick - town.hurt > 60) return
  let foe: Unit | undefined, least = Infinity
  for (const b of own) {
    if (feud.tick - b.burnt > 60 && b !== hall) continue
    feud.near(b.x, b.y, b === hall ? 13 : 8, (unit) => {
      const far = gap(hall.x, hall.y, unit.x, unit.y)
      if (feud.foes(unit.team, town.team) && far < least) [foe, least] = [unit, far]
    })
  }
  if (!foe) return
  const { x, y } = foe, home = army.filter(u => u.task !== FIGHTING && gap(u.x, u.y, hall.x, hall.y) < 26)
  if (home.length) feud.lead(town.team, [MARCH, Math.round(x * 10), Math.round(y * 10), ...home.map(u => u.id)])
}

/** Move a villager when one group is far too big. */
function balance(feud: Feud, team: number, villagers: Unit[], want: number[]) {
  const have = [0, 0, 0, 0]
  for (const { trade } of villagers) if (trade >= 0) have[trade]!++
  const need = feud.need(team), over = have.map((n, i) => n ? n / (want[i] || 0.5) : 0), most = over.indexOf(Math.max(...over))
  if (most === need || have[most]! < 2 || !want[need] || over[most]! < (have[need]! + 1) / want[need]! * 1.4) return
  // Only when there is food to be had
  if (need === FOOD && feud.closest(villagers[0]!.x, villagers[0]!.y, FOOD, 9)[0] < 0 && !feud.buildings.some(b => b.team === team && b.kind === FARM && b.built >= 1 && !feud.ploughed(b))) return
  const one = villagers.find(u => u.trade === most && !u.load) ?? villagers.find(u => u.trade === most)
  if (one) feud.employ(one, need)
  else feud.lead(team, [JOB, need])
}

/** Which soldier next: what beats the enemy, or what this lord likes. */
function recruit(feud: Feud, town: Town, done: Building[], army: Unit[]) {
  const { skill, mind } = town, kinds = [SPEAR, SWORD, ARCHER, KNIGHT, RAM, CATAPULT, MONK], many = (kind: number) => army.filter(u => u.kind === kind).length
  const weight = [0, 0.9, 1.1, mind.taste < 0.5 ? 1.5 : 0.8, mind.taste < 0.5 ? 0.7 : 1.5, 0, 0, 0]
  if (skill > 1) {
    const theirs = new Array<number>(8).fill(0)
    for (const u of feud.units) if (feud.foes(u.team, town.team)) theirs[u.kind]!++
    const all = theirs.reduce((sum, n, i) => i ? sum + n : 0, 0) || 1
    weight[SPEAR]! += theirs[KNIGHT]! / all * 2.5
    weight[SWORD]! += theirs[SPEAR]! / all * 1.5
    weight[KNIGHT]! += theirs[ARCHER]! / all * 1.5
    weight[ARCHER]! += theirs[SWORD]! / all
  }
  const size = army.length
  if (size > 5) {
    weight[RAM] = many(RAM) < 1 + Math.floor(size / 7) ? 3 : 0
    weight[CATAPULT] = many(CATAPULT) < Math.floor(size / 9) ? 2 : 0
    weight[MONK] = many(MONK) < Math.floor(size / 10) ? 1.5 : 0
  }
  let sum = 0
  for (const kind of kinds) {
    if (!feud.price(town, kind) || !done.some(b => b.kind === UNITS[kind]!.at && b.queue.length < 2)) weight[kind] = 0
    sum += weight[kind]!
  }
  let pick = feud.rnd() * sum
  for (const kind of kinds) if (weight[kind]! > 0 && (pick -= weight[kind]!) <= 0) return kind
  return -1
}

/** Gather an army, march, and come home when too few are left. */
function campaign(feud: Feud, town: Town, hall: Building, army: Unit[], now: number) {
  const { mind, skill, team } = town, size = Math.min(WAVE[skill]! + mind.wave * MORE[skill]!, Math.round(feud.limit * (skill ? 0.36 : 0.25)))
  const halls = feud.buildings.filter(b => b.kind === HALL && feud.foes(b.team, team))
  if (!mind.out) {
    // Easy lords don't all come at once.
    if (now < FIRST[skill]! + (skill ? 0 : mind.taste * 240) || army.length < size || now - mind.since < 30) {
      // Wait together in front of the hall.
      if (now % 6 === 0) {
        const stray = army.filter(u => u.task === REST && gap(u.x, u.y, hall.x, hall.y) > 15)
        if (stray.length) feud.lead(team, [MARCH, Math.round(hall.mx * 10), Math.round(hall.my * 10), ...stray.map(u => u.id)])
      }
      return
    }
    let best: Building | undefined, least = Infinity
    for (const b of halls) {
      const far = gap(hall.x, hall.y, b.x, b.y) * (0.75 + feud.rnd() * 0.5)
      if (far < least) [best, least] = [b, far]
    }
    if (!best) return
    Object.assign(mind, { out: true, foe: best.id, since: now })
  }
  let goal = feud.building(mind.foe)
  if (!goal) {
    // That one fell. On to the next from here.
    goal = halls.sort((a, b) => gap(a.x, a.y, army[0]?.x ?? 0, army[0]?.y ?? 0) - gap(b.x, b.y, army[0]?.x ?? 0, army[0]?.y ?? 0) || a.id - b.id)[0]
    if (!goal) return
    mind.foe = goal.id
  }
  if (army.length < size * 0.35) {
    Object.assign(mind, { out: false, wave: mind.wave + 1, since: now })
    if (army.length) feud.lead(team, [HOME, ...army.map(u => u.id)])
    return
  }
  if (now % 4) return
  const idle = army.filter(u => u.task === REST)
  if (idle.length) feud.lead(team, [MARCH, Math.round(goal.x * 10), Math.round((goal.y + 2.4) * 10), ...idle.map(u => u.id)])
}

const nearest = (units: Unit[], x: number, y: number) => {
  let best: Unit | undefined, least = Infinity
  for (const unit of units) {
    const far = gap(x, y, unit.x, unit.y)
    if (far < least) [best, least] = [unit, far]
  }
  return best
}

/** A free place for a building, as close as possible, looking around in rings. The screen has to bring its own `rnd`: the battle's must stay the same for everyone. */
export function place(feud: Feud, kind: number, x: number, y: number, from: number, to: number, margin: number, rnd = feud.rnd): [number, number] | undefined {
  const { size } = BUILDINGS[kind]!, cx = Math.floor(x - size / 2 + 0.5), cy = Math.floor(y - size / 2 + 0.5)
  for (let r = from; r <= to; r++) {
    const spots: [number, number][] = []
    for (let d = -r; d <= r; d++) {
      for (const [tx, ty] of [[cx + d, cy - r], [cx + d, cy + r], [cx - r, cy + d], [cx + r, cy + d]] as const) if (feud.fits(kind, tx, ty, margin) && (kind === FARM || !plugs(feud, tx, ty, size))) spots.push([tx, ty])
    }
    if (spots.length) return spots[Math.floor(rnd() * spots.length)]
  }
}

/** Would a building here close a passage? It does when the open ground around it falls apart into pieces. */
function plugs(feud: Feud, tx: number, ty: number, size: number) {
  const ring: boolean[] = [], open = (x: number, y: number) => x >= 0 && y >= 0 && x < feud.size && y < feud.size && !feud.grid[y * feud.size + x]
  for (let i = -1; i < size; i++) ring.push(open(tx + i, ty - 1))
  for (let i = -1; i < size; i++) ring.push(open(tx + size, ty + i))
  for (let i = size; i > -1; i--) ring.push(open(tx + i, ty + size))
  for (let i = size; i > -1; i--) ring.push(open(tx - 1, ty + i))
  return ring.filter((free, i) => free && !ring[(i + 1) % ring.length]).length > 1
}
