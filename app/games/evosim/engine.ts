import { Circuit } from './neural'
import { type DNA, clamp, differences, mutate, template, traits, validDNA } from './genome'
export const HZ = 15,
  C = 48,
  R = 32,
  S = 64,
  W = C * S,
  H = R * S,
  TILES = C * R
export const habitats = [
  ['Sun lagoon', '#105467', 0.96, 0.6],
  ['Kelp forest', '#10463f', 0.76, 0.48],
  ['Open ocean', '#103d61', 0.59, 0.44],
  ['Coral reef', '#354169', 0.8, 0.65],
  ['Abyss', '#141936', 0.08, 0.19],
  ['Hydrothermal vents', '#492f48', 0.14, 0.96],
  ['Toxic marsh', '#344635', 0.58, 0.62],
  ['Polar shelf', '#265372', 0.38, 0.06]
] as const
export const modes = ['Sandbox', 'Evolution', 'Challenge', 'Arena'] as const
export type Mode = (typeof modes)[number]
export const goals = [
  'Reach generation 100',
  'Evolve a spike from a grazer',
  'Keep five lineages alive for 2 minutes',
  'Survive the ice age at 3 minutes',
  'Raise a newborn in the abyss',
  'Share food 50 times',
  'Coexist with hunters for 3 minutes'
]
export const tools = [
  'Inspect',
  'Algae',
  'Reef',
  'Warm',
  'Cool',
  'Current',
  'Radiation',
  'Mutate',
  'Disease',
  'Meteor',
  'Sanctuary',
  'Release'
]
export const maps = [
  'Natural',
  'Population',
  'Diversity',
  'Hunters',
  'Food',
  'Heat',
  'Energy',
  'Births',
  'Deaths',
  'Territory',
  'Scent'
]
export const defaultSettings = { mutation: 0.14, metabolism: 1, growth: 1, nutrition: 1, capacity: 650 }
export type Settings = typeof defaultSettings
export type Point = { x: number; y: number }
export type Brush = Point & { tool: number; radius: number; angle: number; dna?: DNA }
export const tile = (x: number, y: number) => Math.floor(x / S) + Math.floor(y / S) * C
export const center = (i: number) => ({ x: ((i % C) + 0.5) * S, y: (Math.floor(i / C) + 0.5) * S })
export const distance = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
export type Patch = {
  zone: number
  plants: number
  heat: number
  flowX: number
  flowY: number
  rock: boolean
  safe: boolean
  radiation: number
  scent: number
  births: number
  deaths: number
}
export type Animal = Point & {
  id: number
  parent: number
  group: number
  gen: number
  age: number
  angle: number
  energy: number
  cooldown: number
  poison: number
  sick: number
  pain: number
  memory: number
  kids: number
  meals: number
  kills: number
  target: number
  behavior: string
  linked: number
  cost: number
  turn: number
  thrust: number
}
export type Strain = {
  id: number
  parent: number
  root: number
  team: number
  name: string
  dna: DNA
  born: number
  extinct: number
  change: string
  pop: number
  peak: number
  births: number
  deaths: number
  lifetime: number
  cause: string
  record: number
  zone: number
}
export type Sample = {
  tick: number
  pop: number
  hunters: number
  diversity: number
  births: number
  deaths: number
}
export type Start = {
  seed: number
  mode: Mode
  dna?: DNA
  guests?: DNA[]
  rival?: DNA
  challenge?: number
  settings?: Settings
}
export function validSettings(s: Settings) {
  return (
    s &&
    [s.mutation, s.metabolism, s.growth, s.nutrition, s.capacity].every(Number.isFinite) &&
    s.mutation >= 0 &&
    s.mutation <= 1 &&
    s.metabolism >= 0.1 &&
    s.metabolism <= 4 &&
    s.growth >= 0 &&
    s.growth <= 6 &&
    s.nutrition >= 0.1 &&
    s.nutrition <= 4 &&
    Number.isInteger(s.capacity) &&
    s.capacity >= 50 &&
    s.capacity <= 5000
  )
}
export function validBrush(b: Brush) {
  return (
    b &&
    Number.isInteger(b.tool) &&
    b.tool > 0 &&
    b.tool < tools.length &&
    [b.x, b.y, b.radius, b.angle].every(Number.isFinite) &&
    b.x >= 0 &&
    b.x < W &&
    b.y >= 0 &&
    b.y < H &&
    b.radius >= 24 &&
    b.radius <= 260 &&
    (b.tool !== 11 || validDNA(b.dna!))
  )
}
function newState(o: Start) {
  return {
    version: 1,
    seed: o.seed,
    rng: o.seed >>> 0,
    mode: o.mode,
    challenge: o.challenge ?? 0,
    settings: { ...defaultSettings, ...o.settings },
    tick: 0,
    next: 0,
    births: 0,
    deaths: 0,
    record: 1,
    shares: 0,
    diverseTicks: 0,
    balancedTicks: 0,
    result: '',
    ice: false,
    events: [] as string[],
    awards: [] as string[],
    history: [] as Sample[],
    animals: [] as Animal[],
    strains: [] as Strain[],
    land: [] as Patch[],
    // Parent ID indexed by permanent individual ID, including dead ancestors.
    parents: [0]
  }
}
export type State = ReturnType<typeof newState>
type Body = ReturnType<typeof traits>
// Test the target against active cells in the swimmer's local coordinates.
function contact(a: Animal, target: Point, cells: DNA['cells'], radius: number) {
  const x = target.x - a.x,
    y = target.y - a.y
  const cos = Math.cos(a.angle),
    sin = Math.sin(a.angle)
  const dx = x * cos + y * sin,
    dy = y * cos - x * sin
  return cells.some((p) => (p.x - dx) ** 2 + (p.y - dy) ** 2 < (p.size + radius) ** 2)
}
type Decision = {
  a: Animal
  body: Body
  separationX: number
  separationY: number
  behavior: string
  victim?: Animal
  kin?: Animal
  food: number
  bite: boolean
  divide: boolean
  share: boolean
  attach: boolean
  send: boolean
  cloak: boolean
}
export class World {
  s: State
  circuits = new Map<number, Circuit>()
  bodies: Body[] = []
  bins = Array.from({ length: TILES }, () => [] as Animal[])
  signals: number[] = []
  watched = 0
  constructor(o: Start, restore?: State) {
    this.s = restore ?? newState(o)
    if (restore) {
      this.bodies = restore.strains.map((v) => traits(v.dna))
      return
    }
    const s = this.s
    for (let i = 0; i < TILES; i++) {
      const { x, y } = center(i)
      const z =
        Math.floor(clamp((x / W) * 4 + 0.19 * Math.sin(y / 160) + this.random() * 0.16, 0, 3.99)) +
        (y + Math.sin(x / 210) * 125 > H * 0.57 ? 4 : 0)
      const safeStart = (x - W / 2) ** 2 + (y - H / 2) ** 2 < 500 ** 2
      const zone = safeStart ? (x < W / 2 ? 0 : 1) : z
      const rock = !safeStart && this.random() < (z === 3 ? 0.21 : 0.06)
      const plants = rock
        ? 0
        : this.random() < (safeStart ? 0.74 : 0.38)
          ? Math.floor(4 + this.random() * 10)
          : 0
      s.land.push({
        zone,
        plants,
        heat: habitats[zone]![3],
        flowX: Math.sin(y / 193) * 0.27,
        flowY: Math.cos(x / 176) * 0.23,
        rock,
        safe: false,
        radiation: 0,
        scent: 0,
        births: 0,
        deaths: 0
      })
    }
    const starter = o.dna ?? template()
    const hunter = template(1)
    const stock =
      o.mode === 'Sandbox'
        ? [starter, ...(o.guests ?? []), hunter, template(2), template(3), template(4)]
        : o.mode === 'Arena'
          ? [starter, o.rival ?? template(3)]
          : o.mode === 'Challenge' && s.challenge === 6
            ? [starter, hunter]
            : [starter]
    for (const dna of stock) this.branch(dna, -1)
    const count = o.mode === 'Sandbox' ? 50 : o.mode === 'Arena' ? 40 : o.mode === 'Evolution' ? 1 : 12
    for (let j = 0; j < count; j++) {
      // Seed four specialist hunters in a standard sandbox to leave grazing refuges.
      const slot = j % stock.length
      const group = o.mode === 'Sandbox' && stock[slot] === hunter && j >= 4 * stock.length ? 0 : slot
      const a = j * 2.39996,
        r = j ? 80 + this.random() * 350 : 0
      const x = W / 2 + r * Math.cos(a),
        y = H / 2 + r * Math.sin(a)
      this.spawn(x, y, group, undefined, 92 + this.random() * 15)
    }
    this.note(o.mode + ' · ' + count + ' founders, no automatic replacements')
    this.sample()
  }
  random = () => {
    this.s.rng = (Math.imul(this.s.rng, 1664525) + 1013904223) >>> 0
    return this.s.rng / 4294967296
  }
  note(text: string) {
    this.s.events.unshift(Math.floor(this.s.tick / HZ) + 's · ' + text)
    this.s.events.length = Math.min(36, this.s.events.length)
  }
  award(text: string) {
    if (!this.s.awards.includes(text)) {
      this.s.awards.push(text)
      this.note(text)
    }
  }
  branch(dna: DNA, parent: number) {
    const s = this.s,
      id = s.strains.length,
      p = s.strains[parent]
    const suffix = ['nova', 'lucida', 'minor', 'rubra', 'alta', 'velox', 'aurea', 'luna'][id % 8]
    const name = p ? dna.name + ' ' + suffix + ' ' + id : dna.name
    const change = p ? differences(p.dna, dna) : 'Founder'
    s.strains.push({
      id,
      parent,
      root: p?.root ?? id,
      team: p?.team ?? id,
      name,
      dna,
      born: s.tick,
      extinct: -1,
      change,
      pop: 0,
      peak: 0,
      births: 0,
      deaths: 0,
      lifetime: 0,
      cause: '',
      record: 1,
      zone: 0
    })
    this.bodies.push(traits(dna))
    if (p && id < 100) this.note(name + ' · ' + change)
    return id
  }
  spawn(x: number, y: number, group: number, parent?: Animal, energy = 95) {
    const s = this.s,
      v = s.strains[group]!
    const a: Animal = {
      x: clamp(x, 1, W - 1),
      y: clamp(y, 1, H - 1),
      id: ++s.next,
      parent: parent?.id ?? 0,
      group,
      age: 0,
      gen: (parent?.gen ?? 0) + 1,
      angle: this.random() * Math.PI * 2,
      energy,
      cooldown: 60 + Math.floor(this.random() * 60),
      poison: 0,
      sick: 0,
      pain: 0,
      memory: 0,
      kids: 0,
      meals: 0,
      kills: 0,
      behavior: parent ? 'Hatching' : 'Drifting',
      target: 0,
      linked: 0,
      cost: 0,
      turn: 0,
      thrust: 0
    }
    if (parent && s.land[tile(a.x, a.y)]!.rock) {
      a.x = parent.x
      a.y = parent.y
    }
    s.animals.push(a)
    s.parents.push(a.parent)
    v.pop++
    v.extinct = -1
    v.peak = Math.max(v.peak, v.pop)
    v.record = Math.max(v.record, a.gen)
    v.zone = s.land[tile(a.x, a.y)]!.zone
    if (parent) {
      s.births++
      v.births++
      parent.kids++
      s.land[tile(a.x, a.y)]!.births++
      s.record = Math.max(s.record, a.gen)
      if (s.births === 1) this.award('First division')
      if (a.gen === 10) this.award('Ten generations')
      if (v.zone === 4) this.award('Abyss nursery')
      if (this.bodies[group]!.spike && !this.bodies[v.root]!.spike) this.award('New hunter')
    }
    return a
  }
  descends(id: number, ancestor: number) {
    if (ancestor <= 0) return false
    while (id > ancestor) id = this.s.parents[id] ?? 0
    return id === ancestor
  }
  follow(id: number) {
    return this.s.animals.find((a) => a.id === id) ?? this.s.animals.find((a) => this.descends(a.id, id))
  }
  setSettings(settings: Settings) {
    if (this.s.mode === 'Sandbox' && validSettings(settings)) this.s.settings = { ...settings }
  }
  paint(b: Brush) {
    const s = this.s
    if (s.mode !== 'Sandbox' || !validBrush(b)) return
    const { tool, radius, x, y } = b
    if (tool === 11) {
      if (s.strains.length >= 12000 || s.animals.length >= s.settings.capacity || s.land[tile(x, y)]!.rock)
        return
      const group = this.branch(b.dna!, -1)
      this.spawn(x, y, group)
      this.note('Released ' + b.dna!.name)
      s.result = ''
      return
    }
    if (tool === 8 || tool === 9 || tool === 7) {
      for (const a of s.animals)
        if (distance(a, b) <= radius ** 2 && !s.land[tile(a.x, a.y)]!.safe) {
          if (tool === 8) a.sick = 260
          if (tool === 9) {
            a.energy = 0
            a.behavior = 'Meteor'
          }
          if (tool === 7 && s.strains.length < 12000) {
            const old = s.strains[a.group]!
            if (--old.pop === 0) {
              old.extinct = s.tick
              old.cause = 'Mutation'
            }
            a.group = this.branch(mutate(old.dna, this.random), a.group)
            const v = s.strains[a.group]!
            v.pop = v.peak = 1
            v.record = a.gen
            v.zone = s.land[tile(a.x, a.y)]!.zone
          }
        }
      if (tool !== 9) return
      this.removeDead()
    }
    const toggle = !s.land[tile(x, y)]![tool === 2 ? 'rock' : 'safe']
    for (let i = 0; i < TILES; i++) {
      const p = s.land[i]!
      if (distance(center(i), b) > radius ** 2 && i !== tile(x, y)) continue
      if (tool === 1) {
        p.rock = false
        p.plants = Math.min(66, p.plants + 14)
      }
      if (tool === 2) {
        if (toggle && s.animals.some((a) => tile(a.x, a.y) === i)) continue
        p.rock = toggle
        if (toggle) p.plants = 0
      }
      if (tool === 3 || tool === 4) p.heat = clamp(p.heat + (tool === 3 ? 0.14 : -0.14), 0, 1)
      if (tool === 5) {
        p.flowX = Math.cos(b.angle) * 1.6
        p.flowY = Math.sin(b.angle) * 1.6
      }
      if (tool === 6) p.radiation = 1
      if (tool === 9 && !p.safe) p.plants = 0
      if (tool === 10) p.safe = toggle
    }
  }
  // The entire population senses a single pre-movement snapshot.
  sense(a: Animal): Decision {
    const s = this.s,
      body = this.bodies[a.group]!,
      strain = s.strains[a.group]!,
      idx = tile(a.x, a.y),
      p = s.land[idx]!
    const radius = body.vision,
      span = Math.ceil(radius / S)
    let food = -1,
      fd = radius ** 2,
      prey: Animal | undefined,
      pd = fd,
      threat: Animal | undefined,
      td = fd,
      kin: Animal | undefined,
      kd = fd,
      scent = 0
    const cx = idx % C,
      cy = Math.floor(idx / C)
    let toward = 0,
      separationX = 0,
      separationY = 0
    for (let y = Math.max(0, cy - span); y <= Math.min(R - 1, cy + span); y++) {
      for (let x = Math.max(0, cx - span); x <= Math.min(C - 1, cx + span); x++) {
        const j = y * C + x,
          patch = s.land[j]!,
          dx = (x + 0.5) * S - a.x,
          dy = (y + 0.5) * S - a.y,
          d = dx * dx + dy * dy
        if (patch.plants && body.mouth && d < fd) {
          food = j
          fd = d
        }
        if (patch.scent > scent && d < radius ** 2) {
          scent = patch.scent
          toward = Math.sin(Math.atan2(dy, dx) - a.angle) * scent
        }
        for (const o of this.bins[j]!) {
          if (o.id === a.id) continue
          const dd = distance(a, o)
          // Soft contact lets spikes reach rivals while separating crowded swimmers.
          if (dd < 38 * 38) {
            const overlap = (38 - Math.sqrt(dd)) * 0.1
            if (dd === 0) separationX += a.id < o.id ? -overlap : overlap
            else {
              const factor = overlap / Math.sqrt(dd)
              separationX += (a.x - o.x) * factor
              separationY += (a.y - o.y) * factor
            }
          }
          if (s.strains[o.group]!.root === strain.root) {
            if (dd < kd) {
              kd = dd
              kin = o
            }
          } else {
            const other = this.bodies[o.group]!
            if (other.spike > body.armor && dd < td) {
              td = dd
              threat = o
            }
            if (dd < pd && !patch.safe && !(o.behavior === 'Cloaked' && dd > 45 ** 2)) {
              pd = dd
              prey = o
            }
          }
        }
      }
    }
    let net = this.circuits.get(a.group)
    if (!net) {
      net = new Circuit(strain.dna.brain)
      this.circuits.set(a.group, net)
    }
    const v = net.signal
    const bearing = (x: number, y: number) => {
      const angle = Math.atan2(y - a.y, x - a.x) - a.angle
      return Math.atan2(Math.sin(angle), Math.cos(angle)) / Math.PI
    }
    v[0] = food < 0 ? 0 : bearing(((food % C) + 0.5) * S, (Math.floor(food / C) + 0.5) * S)
    v[1] = 1 - Math.sqrt(fd) / radius
    v[2] = prey ? bearing(prey.x, prey.y) : 0
    v[3] = 1 - Math.sqrt(pd) / radius
    v[4] = threat ? bearing(threat.x, threat.y) : 0
    v[5] = 1 - Math.sqrt(td) / radius
    v[6] = a.energy / body.max
    v[7] = a.pain
    v[8] = habitats[p.zone]![2]
    v[9] = p.heat
    v[10] = Math.sin(a.angle) * p.flowX - Math.cos(a.angle) * p.flowY
    v[11] = 1 - Math.sqrt(kd) / radius
    v[12] = toward
    v[13] = a.memory
    v[14] = 1
    const n = net.evaluate()
    if (a.id === this.watched) this.signals = Array.from(v)
    const fleeing = !!threat && v[n + 3]! > 0.42
    a.turn = v[n]!
    a.thrust = (v[n + 1]! + 1) / 2
    a.target = fleeing ? threat!.id : body.spike && prey ? prey.id : food >= 0 ? -food - 1 : 0
    const behavior = fleeing
      ? 'Fleeing'
      : a.target > 0
        ? 'Hunting'
        : food >= 0
          ? 'Foraging'
          : body.leaf
            ? 'Photosynthesis'
            : 'Exploring'
    if (fleeing && body.jet) a.thrust += body.jet * 0.6
    a.memory = a.memory * 0.87 + a.turn * 0.13
    return {
      a,
      body,
      separationX: clamp(separationX, -4, 4),
      separationY: clamp(separationY, -4, 4),
      behavior,
      victim: prey,
      kin,
      food,
      bite: v[n + 2]! > 0.1,
      divide: v[n + 4]! > 0,
      send: v[n + 5]! > 0.38,
      share: v[n + 6]! > 0.52,
      cloak: v[n + 7]! > 0.45,
      attach: v[n + 8]! > 0.6
    }
  }
  act(d: Decision) {
    const { a, body, victim: o, kin, food } = d,
      s = this.s
    if (a.energy <= 0) return
    const p = s.land[tile(a.x, a.y)]!,
      climate = s.ice ? 0.03 : p.heat
    a.behavior = d.behavior
    a.age++
    a.cooldown = Math.max(0, a.cooldown - 1)
    a.pain *= 0.91
    a.linked = 0
    const stress = Math.max(0, Math.abs(climate - 0.52) - 0.25) / (1 + body.armor)
    const upkeep = body.cost * (1 + stress * 4 + a.thrust ** 2 * 0.4) * s.settings.metabolism
    a.cost =
      upkeep +
      (a.poison > 0 ? 0.6 : 0) +
      (a.sick > 0 ? 0.45 : 0) +
      (p.zone === 6 && !body.venom ? 0.22 : 0) +
      0.00022 * a.age
    a.energy -= a.cost
    if (a.sick > 0) a.sick--
    if (a.poison > 0) a.poison--
    if (a.energy <= 0) {
      a.behavior = a.sick ? 'Disease' : a.poison ? 'Venom' : 'Starvation'
      return
    }
    if (body.leaf)
      a.energy +=
        (0.19 * body.leaf * (p.zone === 5 ? 0.8 : habitats[p.zone]![2]) * (s.ice ? 0.32 : 1)) /
        (1 + this.bins[tile(a.x, a.y)]!.length * 0.35)
    if (d.cloak && body.gland) {
      a.behavior = 'Cloaked'
      a.energy -= 0.09
    }
    if (d.send && body.gland) p.scent = Math.min(1, p.scent + 0.12 * body.gland)
    if (
      food >= 0 &&
      s.land[food]!.plants > 0 &&
      a.age % 5 === 0 &&
      contact(a, center(food), body.mouths, 17)
    ) {
      s.land[food]!.plants--
      a.energy += 9 * body.digest * s.settings.nutrition
      a.meals++
      a.behavior = 'Grazing'
    }
    if (
      o &&
      d.bite &&
      body.spike &&
      o.age > 25 &&
      o.energy > 0 &&
      !p.safe &&
      !s.land[tile(o.x, o.y)]!.safe &&
      a.age % 6 === 0 &&
      distance(a, o) < (body.reach + 19) ** 2 &&
      contact(a, o, body.spikes, 19)
    ) {
      const loss = Math.min(o.energy, (body.spike * 9) / (1 + this.bodies[o.group]!.armor * 0.75))
      o.energy -= loss
      o.pain = 1
      o.poison = Math.max(o.poison, body.venom * 30)
      a.energy += loss * body.digest - 0.45
      a.behavior = 'Biting'
      if (o.energy <= 0) {
        o.behavior = 'Predation'
        a.kills++
      }
    }
    if (kin && kin.energy > 0 && distance(a, kin) < 42 ** 2) {
      if (a.sick > 40 && !p.safe && this.random() < 0.015) kin.sick = 170
      if (body.gland && d.share && a.energy > kin.energy + 20 && a.energy > 50) {
        a.energy -= 4
        kin.energy += 3.8
        s.shares++
        a.behavior = 'Sharing'
      }
      if (d.attach && body.gland) {
        a.linked = kin.id
        a.angle += Math.sin(kin.angle - a.angle) * 0.14
      }
    }
    a.energy = Math.min(body.max, a.energy)
    a.angle += a.turn * 0.52 + (this.random() - 0.5) * 0.105
    const speed = a.thrust * body.speed * (p.zone === 1 ? 0.8 : 1)
    const x = a.x + Math.cos(a.angle) * speed + p.flowX + d.separationX,
      y = a.y + Math.sin(a.angle) * speed + p.flowY + d.separationY
    if (x <= 0 || x >= W || y <= 0 || y >= H || s.land[tile(x, y)]!.rock) {
      a.angle += 2.35
      if (p.rock) {
        a.x = clamp(x, 1, W - 1)
        a.y = clamp(y, 1, H - 1)
      }
    } else {
      a.x = x
      a.y = y
    }
    if (a.age > 1700 + body.armor * 130) {
      a.energy = 0
      a.behavior = 'Old age'
      return
    }
    if (d.divide && a.energy >= body.threshold && !a.cooldown && s.animals.length < s.settings.capacity) {
      let group = a.group
      if (this.random() < Math.min(1, s.settings.mutation + p.radiation) && s.strains.length < 12000) {
        group = this.branch(mutate(s.strains[group]!.dna, this.random), group)
      }
      const energy = a.energy
      a.energy = energy * 0.49
      a.cooldown = 140
      a.behavior = 'Dividing'
      const angle = this.random() * Math.PI * 2
      this.spawn(a.x + Math.cos(angle) * 14, a.y + Math.sin(angle) * 14, group, a, energy * 0.43)
    }
  }
  removeDead() {
    const s = this.s
    s.animals = s.animals.filter((a) => {
      if (a.energy > 0) return true
      const v = s.strains[a.group]!,
        p = s.land[tile(a.x, a.y)]!
      s.deaths++
      v.pop--
      v.deaths++
      p.deaths++
      v.lifetime += a.age
      if (!p.rock && a.behavior !== 'Meteor') p.plants = Math.min(66, p.plants + 1)
      if (!v.pop) {
        v.extinct = s.tick
        v.cause = a.behavior
        this.circuits.delete(a.group)
        if (v.peak > 3) this.note(v.name + ' lost · ' + v.cause)
      }
      return false
    })
  }
  sample() {
    const s = this.s,
      alive = s.strains.filter((v) => v.pop > 0)
    const hunters = alive.reduce((sum, v) => sum + (this.bodies[v.id]!.spike ? v.pop : 0), 0)
    const pop = s.animals.length
    s.history.push({
      tick: s.tick,
      pop,
      hunters,
      diversity: alive.length,
      births: s.births,
      deaths: s.deaths
    })
    if (s.history.length > 180) s.history.shift()
    if (alive.length >= 5) s.diverseTicks++
    else s.diverseTicks = 0
    if (hunters && hunters < pop) s.balancedTicks++
    else s.balancedTicks = 0
    if (pop >= 200) this.award('Bloom · 200 swimmers')
    if (s.mode === 'Challenge') {
      if (s.challenge === 3 && s.tick === 120 * HZ) {
        s.ice = true
        this.note('Ice age · sunlight falling')
      }
      if (
        pop &&
        [
          s.record >= 100,
          s.awards.includes('New hunter'),
          s.diverseTicks >= 120,
          s.tick >= 180 * HZ,
          s.awards.includes('Abyss nursery'),
          s.shares >= 50,
          s.balancedTicks >= 180
        ][s.challenge]
      ) {
        s.result = 'Challenge complete · ' + goals[s.challenge]
        this.award(goals[s.challenge]!)
      }
    }
    if (s.mode === 'Arena') {
      const left = alive.reduce((n, v) => n + (v.team === 0 ? v.pop : 0), 0),
        right = pop - left
      if (s.tick >= 120 * HZ || !left || !right)
        s.result =
          left === right ? 'Draw' : (left > right ? 'Team A' : 'Team B') + ' wins · ' + left + ' vs ' + right
    }
    if (s.mode === 'Evolution' && s.record >= 100) this.award('Century lineage')
  }
  indexAnimals() {
    for (const bin of this.bins) bin.length = 0
    for (const a of this.s.animals) this.bins[tile(a.x, a.y)]!.push(a)
  }
  inspect(id: number) {
    this.watched = id
    this.signals = []
    const animal = this.s.animals.find((a) => a.id === id)
    if (!animal) return
    this.indexAnimals()
    // Inspecting a paused swimmer must not change its memory or behavior.
    this.sense({ ...animal })
  }
  step() {
    const s = this.s
    if (s.result) return
    s.tick++
    if (s.tick % HZ === 0) {
      for (const p of s.land) {
        p.scent *= 0.8
        p.radiation *= 0.96
        if (p.rock) continue
        const light = habitats[p.zone]![2]
        const chance = (0.04 + 0.21 * (p.zone === 5 ? 0.8 : light)) * s.settings.growth * (s.ice ? 0.3 : 1)
        if (p.plants < 66 && this.random() < chance) p.plants++
      }
    }
    this.indexAnimals()
    const actions = s.animals.map((a) => this.sense(a))
    for (const action of actions) this.act(action)
    this.removeDead()
    if (s.tick % HZ === 0) this.sample()
    if (!s.animals.length && !s.result) s.result = 'Extinction · no survivors'
  }
}
