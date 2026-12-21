// Fixed 20 Hz. Only simulation ticks consume random numbers.
export const HZ = 20,
  W = 1600,
  H = 1000,
  CELL = 20,
  COLS = W / CELL,
  SIZE = (COLS * H) / CELL
export const home = { x: 640, y: 500 }
export const biomes = [
  'Backyard',
  'Forest floor',
  'Tropical jungle',
  'Desert',
  'Kitchen',
  'Urban park',
  'Crystal caverns'
]
export const resources = ['Sugar', 'Protein', 'Leaves', 'Water', 'DNA']
export const castes = ['Worker', 'Scout', 'Soldier', 'Major', 'Nurse', 'Engineer']
export const tools = ['Forage', 'Attack', 'Return', 'Explore', 'Repel', 'Erase']
export const colors = ['#aff56e', '#ff7369', '#77caff', '#ffd45d', '#e899ff', '#ffffff']
export const goods = ['Crumbs', 'Strawberry', 'Carcass', 'Aphids', 'Seeds', 'Leaves', 'Dew', 'Prey']
export const yields = [0, 0, 1, 0, 0, 2, 3, 1]
export const chambers = [
  ['Nursery', 'Faster hatching and more brood', 12],
  ['Granary', 'Double storage and preserve winter reserves', 18],
  ['Barracks', 'Train soldiers and majors', 26],
  ['Fungus garden', 'Convert leaves to sugar and protein', 36],
  ['Laboratory', 'Unlock evolution and produce DNA', 45],
  ['Royal chamber', 'Found outposts and launch a flight', 70]
] as const
export const branches = [
  ['Logistics', 'Faster movement, extra cargo, longer trails'],
  ['Reproduction', 'Twins, faster laying, longer lives'],
  ['Warfare', 'Armor, acid range and stronger swarms'],
  ['Agriculture', 'Farm aphids and boost fungus and seeds'],
  ['Intelligence', 'Longer vision, danger memory and recruitment'],
  ['Engineering', 'Bridge ponds and excavate faster']
]
export const threats = ['Spider', 'Beetle', 'Centipede', 'Raiders', 'Anteater']
export const weather = ['Clear', 'Rain', 'Picnic', 'Drought', 'Winter']
export type Point = { x: number; y: number }
export type Ant = Point & {
  id: number
  role: number
  angle: number
  life: number
  wait: number
  cargo: number
  load: number
  goal: number
  path: number
  step: number
}
export type Food = Point & {
  kind: number
  left: number
  max: number
  seen: boolean
  until: number
  team: number
}
export type Route = { tool: number; points: Point[]; power: number; id: number }
export type Command = { op: string; i: number; value?: number; points?: Point[] }
export const dist = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const cell = (p: Point) => Math.floor(p.x / CELL) + COLS * Math.floor(p.y / CELL)
export function valid(c: Command) {
  return (
    c &&
    [
      'paint',
      'weight',
      'build',
      'evolve',
      'specialize',
      'outpost',
      'flight',
      'peace',
      'speed',
      'expand'
    ].includes(c.op) &&
    Number.isInteger(c.i) &&
    c.i >= 0 &&
    c.i <= 100 &&
    (c.op !== 'weight' || (Number.isInteger(c.value) && c.value! >= 0 && c.value! <= 100)) &&
    (c.op !== 'paint' ||
      (c.i < 6 &&
        Array.isArray(c.points) &&
        c.points.length > 0 &&
        c.points.length <= 120 &&
        c.points.every(
          (p) =>
            p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.x < W && p.y >= 0 && p.y < H
        )))
  )
}
export class Colony {
  seed: number
  rng: number
  biome: number
  genes: number
  ticks = 0
  speed = 1
  peaceful = false
  hp = 100
  energy = 100
  stock: [number, number, number, number, number] = [35, 10, 6, 20, 0]
  collected = 0
  minute = Array<number>(60).fill(0)
  ants: Ant[] = []
  eggs: { role: number; due: number }[] = []
  weights: [number, number, number, number, number, number] = [60, 15, 10, 5, 5, 5]
  rooms: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0]
  levels: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0]
  specialty = 0
  capacity = 60
  construction = -1
  progress = 0
  nextEgg = 60
  serial = 0
  routes: Route[] = []
  food: Food[] = []
  nests: Point[] = [home]
  ponds: (Point & { r: number; bridge: boolean })[] = []
  enemies: (Point & { kind: number; hp: number; max: number })[] = []
  kills = 0
  trails = new Float32Array(SIZE)
  explored = new Uint8Array(SIZE)
  // Rebuilt on load, indexed by map cell.
  index: number[][] = []
  movedFood = false
  counts: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0]
  event = 0
  message = 'Paint from the nest to the strawberry'
  noticeUntil = 160
  awards: string[] = []
  deliveries = 0
  painted = 0
  high = 0
  constructor(seed = 123, biome = 0, genes = 0) {
    this.seed = this.rng = seed
    this.biome = biome
    this.genes = genes
    this.addFood(810, 490, 1, 95)
    this.addFood(540, 370, 5, 80)
    this.addFood(480, 565, 4, 70)
    this.addFood(690, 665, 6, 60)
    this.addFood(835, 645, 7, 60)
    this.addFood(350, 310, 2, 38)
    this.addFood(1030, 345, 3, 90)
    for (const [x, y] of [
      [290, 640],
      [980, 700],
      [780, 215],
      [1300, 420]
    ] as const) {
      this.ponds.push({
        x: x + this.rand() * 60,
        y: y + this.rand() * 55,
        r: 55 + this.rand() * 40,
        bridge: false
      })
    }
    for (let i = 0; i < 32; i++) this.scatter(i % 8)
    this.reindex()
    for (let i = 0; i < 24; i++) this.hatch(i < 21 ? 0 : 1, true)
    this.reveal(home, 285)
  }
  rand() {
    this.rng = (Math.imul(this.rng, 1664525) + 1013904223) >>> 0
    return this.rng / 4294967296
  }
  get seconds() {
    return Math.floor(this.ticks / HZ)
  }
  get night() {
    if (this.biome === 6) return true
    return this.seconds % 240 >= 180
  }
  get stores() {
    return (this.rooms[1] ? 1200 : 600) + this.capacity * 3
  }
  get income() {
    return this.minute.reduce((a, b) => a + b, 0)
  }
  get won() {
    return this.rooms[5] && this.nests.length >= 2 && this.ants.length >= 100 && this.stock[4] >= 10
  }
  get nextRaid() {
    return 300 - (this.seconds % 300)
  }
  get objective() {
    if (!this.painted) return 'Draw a forage trail to food'
    if (this.collected < 30) return 'Gather food · ' + this.collected + ' / 30'
    if (!this.rooms[0]) return 'Excavate a nursery · Nest'
    if (!this.rooms[2]) return 'Build barracks to train soldiers'
    if (!this.rooms[4]) return 'Open a laboratory for evolution'
    if (!this.specialty) return 'Choose a lineage · Evolve'
    if (!this.rooms[5]) return 'Dig a royal chamber'
    if (this.nests.length < 2) return 'Place a satellite nest · Nest'
    if (this.capacity < 100) return 'Double population capacity · Nest'
    if (!this.won) return 'Raise 100 ants and bank 10 DNA'
    return 'Colony thriving · Launch a flight'
  }
  say(s: string) {
    this.message = s
    this.noticeUntil = this.ticks + 90
  }
  addFood(x: number, y: number, kind: number, max: number, until = 0) {
    const f = { x, y, kind, left: max, max, until, seen: dist(home, { x, y }) < 285 ** 2, team: 0 }
    const i = this.food.findIndex((v) => !v.left && v.kind !== 3)
    if (i >= 0) this.food[i] = f
    else if (this.food.length < 90) this.food.push(f)
  }
  scatter(kind: number, until = 0) {
    for (let i = 0; i < 25; i++) {
      const x = 55 + this.rand() * (W - 110),
        y = 55 + this.rand() * (H - 110)
      if (
        this.nests.some((n) => dist(n, { x, y }) < 140 ** 2) ||
        this.food.some((f) => f.left && dist(f, { x, y }) < 95 ** 2) ||
        this.ponds.some((p) => dist(p, { x, y }) < (p.r + 30) ** 2)
      )
        continue
      this.addFood(x, y, kind, kind === 1 ? 150 : 60, until)
      return
    }
  }
  reindex() {
    this.index = Array.from({ length: SIZE }, () => [])
    this.food.forEach((f, i) => {
      const r = 9
      for (
        let x = Math.max(0, Math.floor(f.x / CELL) - r);
        x <= Math.min(COLS - 1, Math.floor(f.x / CELL) + r);
        x++
      )
        for (
          let y = Math.max(0, Math.floor(f.y / CELL) - r);
          y <= Math.min(H / CELL - 1, Math.floor(f.y / CELL) + r);
          y++
        )
          this.index[y * COLS + x]!.push(i)
    })
  }
  reveal(p: Point, r: number) {
    const cx = Math.floor(p.x / CELL),
      cy = Math.floor(p.y / CELL),
      n = Math.ceil(r / CELL)
    for (let y = Math.max(0, cy - n); y <= Math.min(H / CELL - 1, cy + n); y++)
      for (let x = Math.max(0, cx - n); x <= Math.min(COLS - 1, cx + n); x++)
        if ((x - cx) ** 2 + (y - cy) ** 2 <= n * n) this.explored[y * COLS + x] = 1
  }
  nearest(p: Point) {
    let n = home
    for (const v of this.nests) if (dist(v, p) < dist(n, p)) n = v
    return n
  }
  hatch(role: number, start = false) {
    const nest = this.nests[this.serial % this.nests.length]!
    const angle = this.rand() * Math.PI * 2,
      r = 10 + this.rand() * 30
    this.ants.push({
      x: nest.x + Math.cos(angle) * r,
      y: nest.y + Math.sin(angle) * r,
      role,
      angle,
      id: ++this.serial,
      life: HZ * ((start ? 130 : 240) + this.rand() * 180 + this.levels[1] * 60),
      wait: 0,
      cargo: -1,
      load: 0,
      goal: -1,
      path: 0,
      step: 0
    })
    this.counts[role]!++
  }
  unlocked(i: number) {
    return i < 2 || (i < 4 ? !!this.rooms[2] : i === 4 ? !!this.rooms[0] : !!this.rooms[1])
  }
  evolveCost(i: number) {
    return 2 + 3 * this.levels[i]!
  }
  command(c: Command) {
    if (!valid(c)) return
    const i = c.i
    if (c.op === 'speed') {
      if ([0, 1, 2, 5].includes(i)) this.speed = i
      return
    }
    if (!this.hp) return
    switch (c.op) {
      case 'peace':
        this.peaceful = !this.peaceful
        this.enemies = []
        this.event = 0
        this.hp = 100
        break
      case 'weight':
        if (i < 6 && this.unlocked(i)) this.weights[i] = c.value!
        break
      case 'build': {
        if (i > 5 || this.rooms[i]! || this.construction !== -1) return
        const cost = chambers[i]![2]
        if (this.stock[2] < cost) return this.say('Gather ' + cost + ' leaves to dig')
        this.stock[2] -= cost
        this.construction = i
        this.progress = 0
        break
      }
      case 'expand':
        if (this.stock[2] >= 45 && this.capacity < 5000) {
          this.stock[2] -= 45
          this.capacity = Math.min(5000, this.capacity * 2)
        }
        break
      case 'evolve': {
        if (i > 5 || !this.rooms[4] || this.levels[i]! >= 3 || this.stock[4] < this.evolveCost(i)) return
        this.stock[4] -= this.evolveCost(i)
        this.levels[i]!++
        this.say(branches[i]![0] + ' evolved')
        break
      }
      case 'specialize':
        if (this.rooms[4] && !this.specialty && (i === 1 || i === 2)) this.specialty = i
        break
      case 'outpost': {
        const p = c.points?.[0]
        if (
          !p ||
          !Number.isFinite(p.x) ||
          !Number.isFinite(p.y) ||
          p.x < 40 ||
          p.y < 40 ||
          p.x > W - 40 ||
          p.y > H - 40 ||
          !this.rooms[5] ||
          this.stock[2] < 60 ||
          this.nests.length >= 5
        )
          return
        if (
          !this.explored[cell(p)]! ||
          dist(this.nearest(p), p) < 220 ** 2 ||
          this.ponds.some((v) => dist(v, p) < (v.r + 30) ** 2)
        )
          return this.say('Choose explored dry land farther from a nest')
        this.nests.push({ x: p.x, y: p.y })
        this.stock[2] -= 60
        this.say('Satellite nest founded')
        break
      }
      case 'flight':
        if (this.won) {
          const peaceful = this.peaceful,
            awards = this.awards
          Object.assign(this, new Colony(this.rng, (this.biome + 1) % biomes.length, this.genes + 1))
          this.peaceful = peaceful
          this.awards = awards
          this.say('New queen · +10% inherited speed')
        }
        break
      case 'paint':
        this.paint(i, c.points!)
        break
    }
  }
  paint(tool: number, input: Point[]) {
    const points: Point[] = []
    let cost = 0
    for (const p of input) {
      const last = points.at(-1),
        d = last ? Math.sqrt(dist(last, p)) : 0
      if (last && d < 7) continue
      if (tool !== 5 && cost + (last ? d / 13 : 4) > this.energy) break
      cost += last ? d / 13 : 4
      points.push({ x: p.x, y: p.y })
    }
    if (tool === 5) {
      this.routes = this.routes.filter((r) => !r.points.some((p) => points.some((v) => dist(p, v) < 40 ** 2)))
      for (const p of points) this.trails[cell(p)] = 0
      return
    }
    if (!points.length) return
    this.energy -= cost
    if (tool === 0 || tool === 3) {
      if (dist(points[0]!, this.nearest(points[0]!)) > dist(points.at(-1)!, this.nearest(points.at(-1)!)))
        points.reverse()
    }
    this.routes.push({ tool, points, power: 1, id: ++this.serial })
    if (this.routes.length > 14) this.routes.shift()
    this.painted++
    this.noticeUntil = 0
    for (const a of this.ants) {
      if (tool === 2 && points.some((p) => dist(p, a) < 80 ** 2)) {
        a.path = -1
        a.goal = -1
      }

      if (
        ((tool === 0 && a.role !== 2 && a.cargo < 0) ||
          (tool === 3 && a.role === 1) ||
          (tool === 1 && a.role === 2)) &&
        (tool === 1 || tool === 3 || dist(a, points[0]!) < 190 ** 2)
      ) {
        a.path = this.serial
        a.step = 0
        a.goal = -1
      }
    }
  }
  tick() {
    if (!this.hp) return
    this.ticks++
    if (this.ticks % HZ === 0) this.second()
    this.energy = Math.min(100, this.energy + 0.12)
    if (this.construction >= 0) {
      this.progress +=
        (1 + this.counts[5] * 0.22 + this.levels[5] * 0.5) /
        (HZ * 16 * (this.event === 1 && !this.levels[5] ? 2 : 1))
      if (this.progress >= 1) {
        this.rooms[this.construction] = 1
        this.say(chambers[this.construction]![0] + ' ready')
        this.construction = -1
        this.progress = 0
      }
    }
    if (this.ticks >= this.nextEgg && this.ants.length + this.eggs.length < this.capacity) {
      const recovery = this.ants.length < 12
      const rich = this.stock[0] > 10 && this.stock[1] > 2
      const batch = Math.min(40, 1 + Math.floor(this.ants.length / 90) + (this.levels[1] ? 1 : 0))
      for (let k = 0; k < batch && this.ants.length + this.eggs.length < this.capacity; k++) {
        if (!recovery && (!this.stock[0] || !this.stock[3])) break
        let best = -1,
          role = 0
        for (let i = 0; i < 6; i++) {
          if (!this.unlocked(i) || (i >= 2 && (!rich || !this.stock[1]))) continue
          const score =
            this.weights[i]! / (1 + this.counts[i]! + this.eggs.filter((e) => e.role === i).length)
          if (score > best) {
            best = score
            role = i
          }
        }
        if (recovery || this.counts[0] < 6) role = 0
        if (!recovery) {
          this.stock[0]--
          if (role >= 2) this.stock[1]--
        }
        this.eggs.push({
          role,
          due: this.ticks + Math.ceil(100 / (1 + this.rooms[0] + this.counts[4] * 0.1))
        })
      }
      this.nextEgg =
        this.ticks +
        Math.ceil(65 / (1 + this.rooms[0] * 0.5 + this.levels[1] * 0.4 + Math.min(3, this.counts[4] * 0.08)))
    }
    for (let i = this.eggs.length - 1; i >= 0; i--)
      if (this.eggs[i]!.due <= this.ticks) this.hatch(this.eggs.splice(i, 1)[0]!.role)
    for (const f of this.food) f.team = 0
    for (let i = this.ants.length - 1; i >= 0; i--) {
      const a = this.ants[i]!
      if (--a.life <= 0) {
        this.counts[a.role]!--
        this.ants[i] = this.ants[this.ants.length - 1]!
        this.ants.pop()
        continue
      }
      if (a.wait > 0) a.wait--
      else this.move(a)
    }
    if (this.movedFood) {
      this.reindex()
      this.movedFood = false
    }
    this.combat()
  }
  second() {
    const s = this.seconds
    this.minute[s % 60] = 0
    // Retrain one idle ant per second toward the requested proportions.
    const total = this.weights.reduce((sum, w, i) => sum + (this.unlocked(i) ? w : 0), 0) || 1
    const gap = this.weights.map(
      (w, i) => ((this.unlocked(i) ? w : 0) * this.ants.length) / total - this.counts[i]!
    )
    const need = gap.indexOf(Math.max(...gap)),
      surplus = gap.indexOf(Math.min(...gap))
    if (gap[need]! >= 1 && (surplus !== 0 || this.counts[0] > 6) && (need < 2 || this.stock[1] > 0)) {
      const a = this.ants.find((a) => a.role === surplus && a.cargo === -1)
      if (a) {
        if (need >= 2) this.stock[1]--
        this.counts[a.role]!--
        a.role = need
        this.counts[need]!++
        a.goal = -1
        a.path = 0
      }
    }
    this.high = Math.max(this.high, this.ants.length)
    for (let i = 0; i < SIZE; i++) this.trails[i]! *= this.event === 1 ? 0.68 : 0.94
    for (const r of this.routes) r.power -= (this.event === 1 ? 3 : 1) / (55 + this.levels[0] * 18)
    this.routes = this.routes.filter((r) => r.power > 0)
    for (const f of this.food) {
      if (f.until && this.ticks >= f.until) f.left = 0
      if (f.kind === 7 && f.left && !this.peaceful) {
        // Live prey wander and bite unescorted hunters.
        const old = cell(f)
        f.x = clamp(f.x + 7 * Math.cos(s + f.y), 30, W - 30)
        f.y = clamp(f.y + 7 * Math.sin(s + f.x), 30, H - 30)
        if (old !== cell(f)) this.movedFood = true
        if (f.seen && s % 3 === 0 && !this.ants.some((a) => a.role === 2 && dist(a, f) < 75 ** 2)) {
          const hunter = this.ants.find((a) => dist(a, f) < 38 ** 2)
          if (hunter) hunter.life -= 250
        }
      }
      if (f.kind === 3 && s % 4 === 0) f.left = Math.min(f.max, f.left + 1 + this.levels[3])
    }
    if (s % 15 === 0) {
      const kind = [0, 5, 6, 7, 4, 1, 2, 5][Math.floor(s / 15) % 8]!
      this.scatter(kind)
      if (this.ants.length > 100)
        for (let k = 0; k < Math.min(20, this.ants.length / 40); k++)
          this.scatter([0, 5, 6, 7, 4, 1, 2][(k + s) % 7]!)
      // Keep basic foraging within reach, even after a long, unattended session.
      for (const k of [0, 5, 6, 7]) {
        if (!this.food.some((f) => f.left && yields[f.kind]! === yields[k]! && dist(f, home) < 330 ** 2)) {
          const angle = this.rand() * Math.PI * 2
          this.addFood(
            home.x + Math.cos(angle) * 178,
            home.y + Math.sin(angle) * 178,
            k,
            Math.max(60, this.ants.length)
          )
        }
      }
      this.reindex()
    }
    if (
      this.rooms[3] &&
      this.stock[2] > 0 &&
      (this.stock[0] < this.stores || this.stock[1] < this.stores) &&
      s % 3 === 0
    ) {
      this.stock[2]--
      this.credit(0, 3 + this.levels[3])
      this.credit(1, 1 + this.levels[3])
    }
    if (this.rooms[4] && s % 25 === 0) this.credit(4, 1)
    if (this.specialty === 1 && s % 4 === 0) this.credit(0, 5)
    if (s % 10 === 0) {
      this.stock[3] = Math.max(
        0,
        this.stock[3] - (this.event === 3 ? 4 : this.biome === 3 ? 2 : 1) * Math.ceil(this.ants.length / 100)
      )
      if (this.event === 4 && !this.rooms[1]) this.stock[0] = Math.max(0, this.stock[0] - 5)
      if (!this.peaceful && (!this.stock[3] || !this.stock[0])) this.hp = Math.max(0, this.hp - 2)
      else if (!this.enemies.length) this.hp = Math.min(100, this.hp + 1)
    }
    if (s % 120 === 110 && !this.peaceful)
      this.say(weather[((Math.floor(s / 120) + this.biome) % 4) + 1]! + ' in 10 seconds')
    if (s % 120 === 0) {
      this.event = this.peaceful ? 2 : ((Math.floor(s / 120 - 1) + this.biome) % 4) + 1
      this.say(
        weather[this.event]! +
          ' · ' +
          [
            '',
            'Trails fade faster, digging slows',
            'Find fresh crumbs',
            'Water demand rises',
            'Protect sugar in a granary'
          ][this.event]!
      )
      if (this.event === 2) {
        for (let i = 0; i < 8; i++) this.scatter(0, this.ticks + HZ * 45)
        this.reindex()
      }
    } else if (s % 120 === 35) this.event = 0
    if (!this.peaceful) {
      if (this.nextRaid === 20) this.say('Raid in 20s · Rally soldiers with Attack')
      if (s % 300 === 0) this.raid((s / 300 - 1) % 5)
      if (this.night && s > 300 && s % 240 === 180) this.raid(0)
    }
    const milestones: [boolean, string][] = [
      [this.collected >= 30, 'First harvest'],
      [this.ants.length >= 50, 'Swarm'],
      [this.kills > 0, 'Defender'],
      [this.rooms.every(Boolean), 'Architect'],
      [!!this.won, 'Supercolony'],
      [this.genes > 0, 'New horizons']
    ]
    for (const [ok, title] of milestones)
      if (ok && !this.awards.includes(title)) {
        this.awards.push(title)
        this.say('Achievement · ' + title)
        this.credit(4, 2)
      }
  }
  credit(k: number, n: number) {
    this.stock[k] = Math.min(this.stores, this.stock[k]! + n)
  }
  raid(kind: number) {
    const max = [110, 250, 180, 90, 850][kind]! * (1 + this.biome * 0.2)
    for (let j = 0; j < (kind === 3 ? 5 : 1); j++)
      this.enemies.push({
        kind,
        x: kind === 2 ? home.x + 90 : 1150 + this.rand() * 170,
        y: kind === 2 ? home.y : 300 + this.rand() * 360,
        hp: max,
        max
      })
    this.say(threats[kind]! + ' approaching!')
  }
  combat() {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i]!
      if (e.hp <= 0) {
        this.kills++
        this.credit(4, 3)
        this.addFood(e.x, e.y, 2, 35)
        this.reindex()
        this.enemies.splice(i, 1)
        this.say(threats[e.kind]! + ' defeated')
        continue
      }
      // Raiders harvest exposed plots before approaching the queen.
      let victim: Point = home
      if (e.kind === 3) {
        const plot = this.food.find((f) => f.left > 0 && dist(e, f) < 135 ** 2)
        if (plot) {
          victim = plot
          if (dist(e, plot) < 38 ** 2) plot.left = Math.max(0, plot.left - 1)
        }
      }
      const d = Math.sqrt(dist(e, victim))
      if (d > 38) {
        e.x += ((victim.x - e.x) / d) * 1.65
        e.y += ((victim.y - e.y) / d) * 1.65
      } else if (victim === home && this.ticks % HZ === 0)
        this.hp = Math.max(0, this.hp - (e.kind === 4 ? 10 : 3))
      if (this.ticks % HZ === 0) {
        const prey = this.ants.find((a) => dist(a, e) < 35 ** 2)
        if (prey) prey.life -= prey.role === 2 ? 500 / (1 + this.levels[2]) : 5000
        if (e.kind === 3)
          for (const f of this.food) if (dist(e, f) < 80 ** 2) f.left = Math.max(0, f.left - 5)
      }
    }
  }
  move(a: Ant) {
    const n = this.nearest(a),
      d = dist(n, a),
      soldier = a.role === 2
    let target: Point | undefined
    let speed =
      (a.role === 1 ? 6.6 : a.role === 3 ? 3.5 : 4.7) *
      (1 + 0.12 * this.levels[0] + 0.1 * this.genes) *
      (this.event === 4 ? 0.75 : 1)
    if (a.cargo >= 0 || a.path === -1) {
      if (d < 34 ** 2) {
        if (a.cargo >= 0) {
          this.credit(a.cargo, a.load)
          this.collected += a.load
          this.minute[this.seconds % 60]! += a.load
          this.deliveries++
          const r = this.routes.find((r) => r.id === a.path)
          if (r) r.power = Math.min(1, r.power + 0.018)
        }
        a.wait = a.path > 0 ? 6 : 38
        a.cargo = -1
        a.path = 0
        a.goal = -1
        a.angle += Math.PI
      } else {
        target = n
        const r = this.routes.find((r) => r.id === a.path)
        if (r && a.step > 0) {
          if (dist(a, r.points[a.step]!) < 18 ** 2) a.step--
          target = r.points[a.step]!
        }
        const idx = cell(a)
        this.trails[idx] = Math.min(1, this.trails[idx]! + 0.09)
      }
    }
    if (!target && soldier) {
      let best = Infinity
      for (const e of this.enemies) {
        const ds = dist(e, a)
        if (ds < best && (ds < 180 ** 2 || !this.routes.some((r) => r.tool === 1))) {
          best = ds
          target = e
        }
        if (ds < (32 + this.levels[2] * 12) ** 2)
          e.hp -= (0.45 + 0.25 * this.levels[2]) * (this.specialty === 2 ? 2 : 1) * (e.kind === 1 ? 0.7 : 1)
      }
    }
    if (!target && a.role === 4) target = d > 60 ** 2 ? n : undefined
    if (!target && a.role !== 4) {
      let r = this.routes.find((r) => r.id === a.path)
      if (!r && d < 100 ** 2) {
        for (let i = this.routes.length - 1; i >= 0; i--) {
          const v = this.routes[i]!
          if (
            (soldier ? v.tool === 1 : a.role === 1 ? v.tool === 3 : v.tool === 0) &&
            (soldier || v.tool === 3 || dist(v.points[0]!, n) < 240 ** 2) &&
            this.rand() < 0.45
          ) {
            r = v
            a.path = v.id
            a.step = 0
            a.goal = -1
            break
          }
        }
      }
      if (r) {
        if (dist(a, r.points[a.step]!) < 16 ** 2 && a.step < r.points.length - 1) a.step++
        target = r.points[a.step]!
        if (a.step === r.points.length - 1 && dist(a, target) < 24 ** 2 && !soldier) {
          target = undefined
          if (
            r.tool === 3 ||
            !this.index[cell(a)]!.some(
              (j) =>
                this.food[j]!.left &&
                this.stock[yields[this.food[j]!.kind]!]! < this.stores &&
                dist(this.food[j]!, a) < 85 ** 2
            )
          ) {
            a.path = 0
            r.power -= 0.02
          }
        }
      }
      if (!target && soldier && d > 135 ** 2) target = n
      if (!target && !soldier) {
        let f = this.food[a.goal]
        if (!f?.left || dist(a, f) > 200 ** 2) {
          a.goal = -1
          let best = ((a.path > 0 ? 100 : 60) + 20 * this.levels[4]) ** 2
          for (const j of this.index[cell(a)]!) {
            const v = this.food[j]!
            if (!v.left) continue
            const ds = dist(a, v)
            if (ds < best && this.stock[yields[v.kind]!]! < this.stores) {
              best = ds
              a.goal = j
            }
          }
          f = this.food[a.goal]
        }
        if (f) {
          target = f
          if (dist(a, f) < 19 ** 2) {
            f.seen = true
            if (f.kind === 2 && dist(f, n) > 45 ** 2) {
              if (++f.team === 3 || (a.role === 3 && f.team === 2)) {
                const before = cell(f)
                const len = Math.sqrt(dist(f, n))
                f.x += ((n.x - f.x) * 2) / len
                f.y += ((n.y - f.y) * 2) / len
                if (before !== cell(f)) this.movedFood = true
              }
              return
            }
            a.cargo = yields[f.kind]!
            a.load = Math.min(f.left, (a.role === 3 ? 5 : 1) + this.levels[0])
            f.left -= a.load
            if (f.kind === 4) a.load *= 2 + this.levels[3]
            if (f.kind === 3) a.load += this.levels[3]
            a.goal = -1
            target = n
          }
        } else if (a.role !== 1 && d > 360 ** 2 && this.rand() < 0.06) target = n
      }
    }
    if (target) a.angle = Math.atan2(target.y - a.y, target.x - a.x)
    else {
      a.angle += (this.rand() - 0.5) * 0.45
      if (a.role === 0) {
        const s = cell(a),
          dx = Math.round(Math.cos(a.angle)),
          dy = Math.round(Math.sin(a.angle))
        const offset = dx * COLS - dy,
          front = s + dx + dy * COLS
        a.angle += ((this.trails[front + offset] || 0) - (this.trails[front - offset] || 0)) * 0.5
      }
    }
    if (!soldier && this.levels[4])
      for (const e of this.enemies) if (dist(e, a) < 110 ** 2) a.angle = Math.atan2(a.y - e.y, a.x - e.x)
    for (const r of this.routes)
      if (r.tool === 4 || r.tool === 2) {
        const p = r.points.find((v) => dist(v, a) < 40 ** 2)
        if (p && r.tool === 4) a.angle = Math.atan2(a.y - p.y, a.x - p.x)
        else if (p && a.cargo < 0 && a.path !== -1 && d > 110 ** 2) {
          a.path = -1
          a.goal = -1
        }
      }
    for (const p of this.ponds)
      if (!p.bridge && dist(a, p) < p.r ** 2) {
        if (a.role === 5 && this.levels[5] && this.stock[2] >= 8) {
          p.bridge = true
          this.stock[2] -= 8
          this.say('Bridge built')
        } else speed *= 0.23
      }
    a.x += Math.cos(a.angle) * speed
    a.y += Math.sin(a.angle) * speed
    if (a.x <= 1 || a.y <= 1 || a.x >= W - 1 || a.y >= H - 1) {
      a.angle += Math.PI
      a.x = clamp(a.x, 1, W - 1)
      a.y = clamp(a.y, 1, H - 1)
    }
    if ((this.ticks + a.id) % 10 === 0 && (a.role === 1 || !this.explored[cell(a)]!)) {
      this.reveal(a, a.role === 1 ? 130 : 65)
      for (const j of this.index[cell(a)]!) if (dist(this.food[j]!, a) < 145 ** 2) this.food[j]!.seen = true
    }
  }
}
