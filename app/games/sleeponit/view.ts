import { DX, DY, pressed, SIZE, type Beat, type Level, type State } from './engine'

/** Draws the stacked rooms, and turns what happened in a round into movement. Flat inks only. */

const MID = (SIZE - 1) / 2, TILT = 0.24
const INK = '#151a2e', PAPER = '#fdfaf0', SULPHUR = '#ffcf21', MATCH = '#d92b1e', DIM = '#adb5d1'
export const PEOPLE = ['#ffcf21', '#8fd8ff'] as const
/** Per depth: two floor tones, two wall tones and the edge */
const ROOMS = [
  ['#eec88c', '#e5bc7b', '#f58220', '#d96a10', '#8a4a1c'],
  ['#ffb3d1', '#f9a3c5', '#c9578c', '#a83f71', '#6f2749'],
  ['#9fe3cd', '#8dd8c0', '#2f8f83', '#21736a', '#154a45']
] as const

interface Body { room: number; x: number; y: number; z: number; alpha: number; grip: boolean }
interface Pose { people: Body[]; beds: [number, number][]; crates: [number, number][][]; lean: [number, number][] }

/** A piece of film: from one state to the next, with the rooms that lean over meanwhile */
export interface Shot {
  from: State
  to: State
  length: number
  lean: (number | undefined)[]
  /** Somebody who changes rooms in this shot */
  falls?: { who: number; dir: number; cell: number }
  down?: number[]
  sounds: string[]
}

/** Cuts a round into shots: first the steps of a beat, then whatever they set sliding. */
export function film(start: State, beats: Beat[], slow: boolean): Shot[] {
  const shots: Shot[] = []
  let from = start
  for (const { state, news } of beats) {
    const lean: (number | undefined)[] = []
    let sounds: string[] = [], walked = false, moved = false, down: number[] = []
    const cut = (to: State, length: number, more: Partial<Shot> = {}) => {
      shots.push({ from, to, length: slow ? length : length / 2, lean: [...lean], sounds, ...more })
      from = to
      sounds = []
    }
    const steps = (to: State) => {
      if (moved || walked) cut(to, down.length ? 420 : 210, { down })
      walked = moved = false
      down = []
    }
    for (const event of news) {
      if (event.kind === 'tilt') {
        if (lean.some(dir => dir !== undefined)) cut(event.now, 260)
        else {
          moved = true
          steps(event.now)
        }
        lean[event.room] = event.dir
        sounds.push('sleep.tilt')
      } else if (event.kind === 'still') {
        cut(event.now, 380)
        lean[event.room] = undefined
      } else if (event.kind === 'wake') {
        const { who, dir } = event, before = { ...event.now, room: [...event.now.room] as [number, number], cell: [...event.now.cell] as [number, number] }
        before.room[who]!++
        before.cell[who] = event.from
        cut(before, 300)
        sounds.push('sleep.fall')
        cut(event.now, 620, { falls: { who, dir, cell: event.from } })
      } else if (event.kind === 'ring') {
        steps(event.now)
        sounds.push('sleep.ring')
        cut(event.now, 700)
      } else {
        // Grabbing the secret while you slide by is no step of its own
        if (event.kind !== 'secret' || lean.every(dir => dir === undefined)) walked = true
        if (event.kind === 'down') down.push(event.who)
        sounds.push(({ walk: 'sleep.step', push: 'sleep.push', nope: 'sleep.nope', hold: 'sleep.hold', down: 'sleep.down', set: 'sleep.set', secret: 'sleep.secret' } as const)[event.kind])
      }
    }
    steps(state)
    from = state
  }
  return shots
}

const at = (cell: number): [number, number] => [cell % SIZE, Math.floor(cell / SIZE)]
const ease = (t: number) => t * t * (3 - 2 * t)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const between = (a: number, b: number, t: number): [number, number] => {
  const [ax, ay] = at(a), [bx, by] = at(b)
  return [mix(ax, bx, t), mix(ay, by, t)]
}
const still = (s: State, who: number): Body => {
  const [x, y] = at(s.cell[who]!)
  return { room: s.room[who]!, x, y, z: 0, alpha: 1, grip: s.grip[who]! }
}

export function poseOf(s: State): Pose {
  return { people: [still(s, 0), still(s, 1)], beds: s.beds.map(at), crates: s.crates.map(row => row.map(at)), lean: s.crates.map(() => [0, 0]) }
}

function during({ from, to, lean, falls, down }: Shot, t: number): Pose {
  const e = ease(t)
  return {
    people: [0, 1].map(who => {
      if (falls?.who === who) {
        // Out through the window, and then from the ceiling into the room above
        if (t < 0.5) {
          const [x, y] = at(falls.cell), out = t * 2
          return { room: to.room[who]! + 1, x: x + DX[falls.dir]! * out * 1.3, y: y + DY[falls.dir]! * out * 1.3, z: -out * out * 2, alpha: 1 - Math.max(0, out - 0.6) / 0.4, grip: false }
        }
        return { ...still(to, who), z: Math.abs(Math.cos((t - 0.5) * 2 * Math.PI * 0.75)) * (1 - t) * 1.6 }
      }
      if (from.room[who] !== to.room[who]) {
        if (down?.includes(who) && t < 0.5) return { ...still(from, who), z: Math.sin(t * 2 * Math.PI) * 0.5, alpha: 1 - t * 2 }
        return { ...still(to, who), z: (1 - t) * 1.5, alpha: Math.min(1, t * 2 - 0.6) }
      }
      const [x, y] = between(from.cell[who]!, to.cell[who]!, e), hop = from.cell[who] !== to.cell[who] && !lean.some(dir => dir !== undefined)
      return { room: to.room[who]!, x, y, z: hop ? Math.sin(t * Math.PI) * 0.16 : 0, alpha: 1, grip: to.grip[who]! }
    }),
    beds: to.beds.map((bed, r) => between(from.beds[r]!, bed, e)),
    crates: to.crates.map((row, r) => row.map((crate, i) => between(from.crates[r]![i]!, crate, e))),
    lean: to.crates.map((_, r) => lean[r] === undefined ? [0, 0] : [DX[lean[r]!]!, DY[lean[r]!]!])
  }
}

export interface Plan { beats: Beat[]; end: State }

export class SleepView {
  private ctx: CanvasRenderingContext2D
  private u = 40
  private spots: [number, number][] = []
  private lean: [number, number][] = []
  private reel: Shot[] = []
  private clock = 0
  private last = 0
  private done?: () => void
  private frame = 0
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  level!: Level
  state!: State
  plan?: Plan
  /** The film stands still */
  held = false
  onSound: (name: string) => void = () => {}

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!
    this.frame = requestAnimationFrame(this.tick)
  }

  show(level: Level, state: State) {
    this.level = level
    this.state = state
    this.plan = undefined
    this.reel = []
    this.done = undefined
    this.lean = level.rooms.map(() => [0, 0])
    this.fit()
  }

  /** Plays a round and answers when it is over. */
  run(shots: Shot[], end: State) {
    return new Promise<void>(resolve => {
      this.plan = undefined
      this.reel = shots
      this.clock = 0
      shots[0]?.sounds.forEach(this.onSound)
      this.done = () => {
        this.state = end
        resolve()
      }
      if (!shots.length) this.finish()
    })
  }

  private finish() {
    const done = this.done
    this.reel = []
    this.done = undefined
    done?.()
  }

  stop() {
    cancelAnimationFrame(this.frame)
  }

  /** Side by side on a wide screen, under each other on a tall one */
  fit() {
    const { canvas, level } = this, rect = canvas.getBoundingClientRect(), sharp = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.round(rect.width * sharp)
    canvas.height = Math.round(rect.height * sharp)
    this.ctx.setTransform(sharp, 0, 0, sharp, 0, 0)
    if (!level) return
    const n = level.rooms.length, wide = (drop: number) => Math.min(rect.width / (n * 10.7), rect.height / (8 + (n - 1) * drop)), tall = Math.min(rect.width / 11, rect.height / (n * 7.3))
    const row = wide(0.9) >= tall
    this.u = row ? wide(0.9) : tall
    const u = this.u
    this.spots = level.rooms.map((_, i) => row
      ? [rect.width / 2 + (i - (n - 1) / 2) * 10.5 * u, rect.height / 2 + (0.7 + (i - (n - 1) / 2) * 0.9) * u]
      : [rect.width / 2, rect.height / 2 + (0.7 + (i - (n - 1) / 2) * 7.1) * u])
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick)
    const passed = Math.min(50, now - this.last)
    this.last = now
    if (!this.level) return
    let pose = poseOf(this.state), state = this.state
    if (this.reel.length) {
      if (!this.held) this.clock += passed
      while (this.reel.length && this.clock >= this.reel[0]!.length) {
        this.clock -= this.reel.shift()!.length
        this.reel[0]?.sounds.forEach(this.onSound)
      }
      const shot = this.reel[0]
      if (shot) {
        pose = during(shot, this.clock / shot.length)
        state = shot.to
      } else {
        this.finish()
        pose = poseOf(this.state)
        state = this.state
      }
    }
    for (const [i, lean] of this.lean.entries()) for (const axis of [0, 1] as const) {
      const want = this.calm ? 0 : pose.lean[i]![axis]
      lean[axis] += (want - lean[axis]) * Math.min(1, passed / 70)
    }
    this.draw(pose, state, now)
  }

  private point(room: number, x: number, y: number, z = 0): [number, number] {
    const [ox, oy] = this.spots[room]!, [lx, ly] = this.lean[room]!, { u } = this
    const dx = x - MID, dy = y - MID, up = z - TILT * (lx * dx + ly * dy)
    return [ox + (dx - dy) * u, oy + (dx + dy) * u / 2 - up * u]
  }

  private shape(points: [number, number][], fill: string, line?: string, width = 1.5) {
    const { ctx } = this
    ctx.beginPath()
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
    if (!line) return
    ctx.strokeStyle = line
    ctx.lineWidth = width
    ctx.lineJoin = 'round'
    ctx.stroke()
  }

  /** A flat piece of floor, from corner to corner */
  private flat(room: number, x0: number, y0: number, x1: number, y1: number, fill: string, line?: string, z = 0) {
    this.shape([this.point(room, x0, y0, z), this.point(room, x1, y0, z), this.point(room, x1, y1, z), this.point(room, x0, y1, z)], fill, line)
  }

  private box(room: number, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, [top, left, right]: readonly [string, string, string], line?: string) {
    const p = (x: number, y: number, z: number) => this.point(room, x, y, z)
    this.shape([p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1)], left, line)
    this.shape([p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1)], right, line)
    this.shape([p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)], top, line)
  }

  private draw(pose: Pose, s: State, now: number) {
    const { ctx, level, canvas } = this
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    level.rooms.forEach((_, room) => this.house(room, s))
    this.dreams(pose, now)
    const plan = this.reel.length ? undefined : this.plan
    level.rooms.forEach((_, room) => this.things(room, pose, s, now, plan))
    if (plan) this.trails(plan)
  }

  private house(room: number, s: State) {
    const { level } = this, { windows, rug } = level.rooms[room]!, [a, b, wall, dark, edge] = ROOMS[room]!
    const lo = -0.5, hi = SIZE - 0.5, high = 1.25
    this.box(room, lo, lo, hi, hi, -0.45, 0, [a, edge, edge])
    for (let cell = 0; cell < SIZE * SIZE; cell++) {
      const [x, y] = at(cell)
      if ((x + y) % 2) this.flat(room, x - 0.5, y - 0.5, x + 0.5, y + 0.5, b)
    }
    // The two walls at the back; the front ones are left out so you can look in
    const p = (x: number, y: number, z: number) => this.point(room, x, y, z)
    this.shape([p(lo, lo, 0), p(hi, lo, 0), p(hi, lo, high), p(lo, lo, high)], wall)
    this.shape([p(lo, lo, 0), p(lo, hi, 0), p(lo, hi, high), p(lo, lo, high)], dark)
    for (const [cell, dir] of windows) this.window(room, cell, dir)
    if (rug >= 0) {
      const [x, y] = at(rug)
      this.flat(room, x - 0.34, y - 0.34, x + 0.34, y + 0.34, PAPER)
      this.flat(room, x - 0.24, y - 0.24, x + 0.24, y + 0.24, wall)
    }
    if (!room) {
      const [x, y] = at(level.door), up = s.has >= 0
      this.flat(room, x - 0.42, y - 0.42, x + 0.42, y + 0.42, up ? MATCH : INK)
      this.label(room, x, y, 'OUT', PAPER)
    }
    if (room === level.rooms.length - 1 && level.plate !== undefined) {
      const [x, y] = at(level.plate), on = pressed(level, s)
      this.flat(room, x - 0.42, y - 0.42, x + 0.42, y + 0.42, INK)
      this.flat(room, x - 0.32, y - 0.32, x + 0.32, y + 0.32, on ? SULPHUR : DIM, undefined, on ? 0 : 0.08)
    }
  }

  /** Written flat on the floor */
  private label(room: number, x: number, y: number, text: string, ink: string) {
    const { ctx, u } = this, [px, py] = this.point(room, x, y)
    ctx.save()
    ctx.translate(px, py)
    ctx.scale(1, 0.6)
    ctx.fillStyle = ink
    ctx.font = `700 ${u * 0.5}px "Sofia Sans Condensed", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, 0, 0)
    ctx.restore()
  }

  private window(room: number, cell: number, dir: number) {
    const [x, y] = at(cell), fx = x + DX[dir]! * 0.5, fy = y + DY[dir]! * 0.5, sx = Math.abs(DY[dir]!) * 0.4, sy = Math.abs(DX[dir]!) * 0.4
    const p = (t: number, z: number) => this.point(room, fx + sx * t, fy + sy * t, z)
    const back = dir === 0 || dir === 3
    if (back) {
      this.shape([p(-1.15, 0), p(1.15, 0), p(1.15, 1.1), p(-1.15, 1.1)], PAPER)
      this.shape([p(-0.9, 0), p(0.9, 0), p(0.9, 0.98), p(-0.9, 0.98)], '#10131f')
    }
    // A sill that sticks out, and an arrow: this is the way up
    const ox = DX[dir]!, oy = DY[dir]!
    if (!back) this.shape([p(-1.1, 0), p(1.1, 0), this.point(room, fx + sx * 1.1 + ox * 0.22, fy + sy * 1.1 + oy * 0.22), this.point(room, fx - sx * 1.1 + ox * 0.22, fy - sy * 1.1 + oy * 0.22)], PAPER)
    if (back) return this.shape([p(0, 0.86), p(0.55, 0.46), p(-0.55, 0.46)], SULPHUR)
    const tip = this.point(room, fx + ox * 0.87, fy + oy * 0.87), one = this.point(room, fx + ox * 0.42 + sx * 0.75, fy + oy * 0.42 + sy * 0.75), two = this.point(room, fx + ox * 0.42 - sx * 0.75, fy + oy * 0.42 - sy * 0.75)
    this.shape([tip, one, two], SULPHUR)
  }

  /** Bubbles from each bed to the room that is dreamt in it */
  private dreams(pose: Pose, now: number) {
    const { ctx, u } = this
    pose.beds.forEach(([x, y], room) => {
      const [ax, ay] = this.point(room, x, y, 1), [cx, cy] = this.spots[room + 1]!, side = cx - ax > u * 6
      const bx = side ? cx - 4.3 * u : cx, by = side ? cy - 1.6 * u : cy - 4 * u
      for (let i = 1; i <= 5; i++) {
        const t = i / 5.6, lift = Math.sin(t * Math.PI) * u * (side ? 2.1 : 0.4), bob = this.calm ? 0 : Math.sin(now / 700 + i) * u * 0.06
        ctx.beginPath()
        ctx.arc(mix(ax, bx, t), mix(ay, by, t) - lift + bob, u * (0.07 + i * 0.035), 0, 7)
        ctx.fillStyle = ROOMS[room + 1]![0]
        ctx.fill()
      }
    })
  }

  private things(room: number, pose: Pose, s: State, now: number, plan?: Plan) {
    const { level, ctx } = this, { fixed } = level.rooms[room]!, [, , wall, dark, edge] = ROOMS[room]!
    const items: { depth: number; draw: () => void }[] = [], add = (x: number, y: number, draw: () => void, ahead = 0) => items.push({ depth: x + y + ahead, draw })
    for (const cell of fixed) {
      const [x, y] = at(cell)
      add(x, y, () => this.box(room, x - 0.5, y - 0.5, x + 0.5, y + 0.5, 0, 0.26, [wall, dark, edge]))
    }
    const crate = ([x, y]: [number, number], ghost = false) => () => {
      ctx.globalAlpha = ghost ? 0.4 : 1
      this.box(room, x - 0.4, y - 0.4, x + 0.4, y + 0.4, 0, 0.62, ['#d9a35c', '#a8713a', '#8a5a2c'], INK)
      this.shape([this.point(room, x - 0.4, y - 0.08, 0.62), this.point(room, x + 0.4, y - 0.08, 0.62), this.point(room, x + 0.4, y + 0.08, 0.62), this.point(room, x - 0.4, y + 0.08, 0.62)], PAPER)
      ctx.globalAlpha = 1
    }
    for (const where of pose.crates[room]!) add(...where, crate(where))
    const bed = pose.beds[room]
    if (bed) add(...bed, () => this.bed(room, bed, pose, s, now))
    pose.people.forEach((body, who) => {
      if (body.room === room && body.alpha > 0) add(body.x, body.y, () => this.person(body, who, s.has === who, now), 0.1)
    })
    if (room === level.rooms.length - 1 && s.has < 0) {
      const [x, y] = at(level.secret)
      add(x, y, () => this.secret(room, x, y, !pressed(level, s), now), 0.2)
    }
    if (plan) {
      const { end } = plan
      for (const cell of end.crates[room]!) if (!s.crates[room]!.includes(cell)) add(...at(cell), crate(at(cell), true))
      if (bed && end.beds[room] !== s.beds[room]) add(...at(end.beds[room]!), () => {
        ctx.globalAlpha = 0.4
        this.bed(room, at(end.beds[room]!), pose, { ...s, clock: -1 }, now)
        ctx.globalAlpha = 1
      })
      for (const who of [0, 1]) if (end.room[who] === room && (s.room[who] !== room || s.cell[who] !== end.cell[who])) {
        add(...at(end.cell[who]!), () => this.person({ ...still(end, who), alpha: 0.5 }, who, end.has === who, now), 0.1)
      }
    }
    for (const item of items.sort((a, b) => a.depth - b.depth)) item.draw()
  }

  private bed(room: number, [x, y]: [number, number], pose: Pose, s: State, now: number) {
    const { ctx, u } = this
    this.box(room, x - 0.44, y - 0.44, x + 0.44, y + 0.44, 0, 0.3, [PAPER, '#6b3f22', '#54301a'], INK)
    this.box(room, x - 0.2, y - 0.42, x + 0.42, y + 0.42, 0.3, 0.42, [MATCH, '#b3231a', '#931b14'])
    // Whoever is in a deeper room lies here
    pose.people.forEach((body, who) => {
      if (body.room <= room) return
      const [px, py] = this.point(room, x - 0.3, y + (who ? 0.2 : -0.2), 0.42)
      ctx.beginPath()
      ctx.arc(px, py, u * 0.17, 0, 7)
      ctx.fillStyle = '#f2c9a1'
      ctx.fill()
      ctx.beginPath()
      ctx.arc(px, py - u * 0.03, u * 0.18, Math.PI, 0)
      ctx.fillStyle = PEOPLE[who]!
      ctx.fill()
      const t = this.calm ? 0.4 : (now / 1800 + who / 2) % 1
      const alpha = ctx.globalAlpha
      ctx.globalAlpha = alpha * (1 - t)
      ctx.fillStyle = PAPER
      ctx.font = `700 ${u * (0.28 + t * 0.2)}px "Sofia Sans Condensed", sans-serif`
      ctx.fillText('z', px + t * u * 0.35, py - u * (0.25 + t * 0.7))
      ctx.globalAlpha = alpha
    })
    if (s.clock !== room) return
    // The alarm clock: how many rounds, and which way it will shove
    const [px, py] = this.point(room, x, y, 0.95), ring = s.clockLeft === 1 && !this.calm ? Math.sin(now / 45) * u * 0.03 : 0
    const tip = this.point(room, x + DX[s.clockDir]! * 1.02, y + DY[s.clockDir]! * 1.02, 0.5), ax = DY[s.clockDir]! * 0.24, ay = DX[s.clockDir]! * 0.24
    this.shape([tip, this.point(room, x + DX[s.clockDir]! * 0.58 + ax, y + DY[s.clockDir]! * 0.58 + ay, 0.5), this.point(room, x + DX[s.clockDir]! * 0.58 - ax, y + DY[s.clockDir]! * 0.58 - ay, 0.5)], SULPHUR, INK)
    for (const side of [-1, 1]) {
      ctx.beginPath()
      ctx.arc(px + side * u * 0.2 + ring, py - u * 0.28, u * 0.12, 0, 7)
      ctx.fillStyle = MATCH
      ctx.fill()
    }
    ctx.beginPath()
    ctx.arc(px + ring, py, u * 0.33, 0, 7)
    ctx.fillStyle = PAPER
    ctx.fill()
    ctx.lineWidth = Math.max(2, u * 0.06)
    ctx.strokeStyle = MATCH
    ctx.stroke()
    ctx.fillStyle = INK
    ctx.font = `800 ${u * 0.46}px "Sofia Sans Condensed", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(s.clockLeft), px + ring, py + u * 0.02)
  }

  private secret(room: number, x: number, y: number, locked: boolean, now: number) {
    const bob = locked || this.calm ? 0.25 : 0.3 + Math.sin(now / 350) * 0.07
    this.envelope(...this.point(room, x, y, bob), this.u)
    if (!locked) return
    const { ctx } = this
    ctx.globalAlpha = 0.35
    this.box(room, x - 0.4, y - 0.4, x + 0.4, y + 0.4, 0, 0.85, [PAPER, '#8fd8ff', '#8fd8ff'])
    ctx.globalAlpha = 1
  }

  private envelope(x: number, y: number, u: number) {
    const w = u * 0.3, h = u * 0.2
    this.shape([[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]], PAPER, INK)
    this.shape([[x - w, y - h], [x + w, y - h], [x, y + h * 0.3]], '#e8e0c8', INK)
    this.ctx.beginPath()
    this.ctx.arc(x, y + h * 0.1, u * 0.08, 0, 7)
    this.ctx.fillStyle = MATCH
    this.ctx.fill()
  }

  private person({ room, x, y, z, alpha, grip }: Body, who: number, carries: boolean, now: number) {
    const { ctx, u } = this, ink = PEOPLE[who]!
    const sway = this.calm ? 0 : Math.sin(now / 420 + who * 2) * 0.02, [px, floor] = this.point(room, x, y), py = floor - z * u
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha))
    ctx.beginPath()
    ctx.ellipse(px, floor, u * 0.34, u * 0.17, 0, 0, 7)
    ctx.fillStyle = '#151a2e55'
    ctx.fill()
    const tall = (grip ? 0.62 : 0.82) + sway, top = py - tall * u, wide = u * (grip ? 0.34 : 0.28)
    // Pyjamas
    ctx.beginPath()
    ctx.moveTo(px - wide, py)
    ctx.lineTo(px - wide * 0.72, top)
    ctx.lineTo(px + wide * 0.72, top)
    ctx.lineTo(px + wide, py)
    ctx.closePath()
    ctx.fillStyle = ink
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = INK
    ctx.stroke()
    if (grip) for (const side of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(px + side * wide * 0.6, top + u * 0.1)
      ctx.lineTo(px + side * u * 0.5, py + u * 0.02)
      ctx.lineWidth = u * 0.13
      ctx.lineCap = 'round'
      ctx.strokeStyle = ink
      ctx.stroke()
    }
    // Head, sleep mask pushed up, and a nightcap that hangs over
    const hy = top - u * 0.16
    ctx.beginPath()
    ctx.arc(px, hy, u * 0.24, 0, 7)
    ctx.fillStyle = '#f2c9a1'
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = INK
    ctx.stroke()
    ctx.fillStyle = INK
    for (const side of [-1, 1]) {
      ctx.beginPath()
      ctx.arc(px + side * u * 0.09, hy + u * 0.03, u * 0.035, 0, 7)
      ctx.fill()
    }
    this.shape([[px - u * 0.25, hy - u * 0.05], [px + u * 0.25, hy - u * 0.05], [px + u * 0.1, hy - u * 0.42], [px + u * 0.42, hy - u * 0.2], [px + u * 0.02, hy - u * 0.55]], ink, INK)
    ctx.beginPath()
    ctx.arc(px + u * 0.42, hy - u * 0.17, u * 0.085, 0, 7)
    ctx.fillStyle = PAPER
    ctx.fill()
    ctx.fillStyle = INK
    ctx.font = `800 ${u * 0.34}px "Sofia Sans Condensed", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(who + 1), px, py - tall * u * 0.45)
    if (carries) this.envelope(px - u * 0.34, py - tall * u * 0.5, u * 0.8)
    ctx.globalAlpha = 1
  }

  /** Dotted lines along the way you planned, room by room */
  private trails({ beats }: Plan) {
    const { ctx, u, state } = this
    for (const who of [0, 1]) {
      let room = state.room[who]!, line: [number, number][] = [this.point(room, ...at(state.cell[who]!))]
      const ink = () => {
        if (line.length > 1) {
          ctx.beginPath()
          line.forEach(([x, y], i) => i ? ctx.lineTo(x + (who ? 3 : -3), y) : ctx.moveTo(x + (who ? 3 : -3), y))
          ctx.setLineDash([u * 0.02, u * 0.2])
          ctx.lineCap = ctx.lineJoin = 'round'
          ctx.lineWidth = u * 0.14
          ctx.strokeStyle = INK
          ctx.stroke()
          ctx.lineWidth = u * 0.09
          ctx.strokeStyle = PEOPLE[who]!
          ctx.stroke()
          ctx.setLineDash([])
        }
        line = []
      }
      for (const { news, state: after } of beats) for (const event of [...news, { kind: 'end' as const, now: after }]) {
        if (event.kind === 'wake' && event.who === who) {
          line.push(this.point(room, ...at(event.from)), this.point(room, at(event.from)[0] + DX[event.dir]! * 0.8, at(event.from)[1] + DY[event.dir]! * 0.8))
        }
        if (event.now.room[who] !== room) {
          ink()
          room = event.now.room[who]!
        }
        line.push(this.point(room, ...at(event.now.cell[who]!)))
      }
      ink()
    }
  }
}
