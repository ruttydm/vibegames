import { CREW, dot, GOOSE, HONEY, INK, KID, KID_EYES, PAINT, PAPER, pieceArt, PINK, RED, STEEL, SUN, TRAPS, WOOD, type Puppet, type Shape } from './art'
import { BASKET, CHUTE, column, DIRS, DOOR, DOORS, height, LINKS, LOOT, back, roomOf, row, spot, STEPS, tile, TILES, UP, W, H, WAYS, type Dir } from './house'
import { INTRO } from './film'
import { Raid, whole, type Cue, type Plan } from './raid'
import { middle, pose, type Film, type Point, type Pose, type Scene, type State } from './stage';
import type { Kind, Trap } from './traps'

// One tile is 100 wide and 58 deep on the paper, and a storey is 60 high.
const A = 50, B = 29, C = 60
const flat = (x: number, y: number, z = 0): [number, number] => [(x - y) * A, (x + y) * B - z * C]
/** What has to fit on the screen */
const LEFT = -462, RIGHT = 512, TOP = -116, BOTTOM = 560
const NIGHT = '#1d2a5c', LAWN = '#1f6b52', LAWN2 = '#267a5e', DARK = '#1b2347'

const ROOMS = [
  { floor: ['#9bd0f5', '#86c2ec'], wall: '#4f9bd6' },
  { floor: ['#f0cd95', '#e7bd7e'], wall: '#d99e5b' },
  { floor: ['#f9bdd2', '#f3a8c2'], wall: '#dc7199' },
  { floor: ['#a4dcb0', '#90d0a0'], wall: '#4cab74' },
  { floor: ['#fbdd86', '#f6cf68'], wall: '#eab02f' },
  { floor: ['#fdfaf0', '#dfe6f5'], wall: '#9db7e3' }
] as const

const shades = new Map<string, string>()
/** One ink with some of another in it */
export function blend(a: string, b: string, part: number) {
  const key = a + b + part, known = shades.get(key)
  if (known) return known
  const at = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
  const made = '#' + [0, 1, 2].map(i => Math.round(at(a, i) + (at(b, i) - at(a, i)) * part).toString(16).padStart(2, '0')).join('')
  shades.set(key, made)
  return made
}
const paths = new Map<string, Path2D>()
const pathOf = (d: string) => paths.get(d) ?? paths.set(d, new Path2D(d)).get(d)!

export interface Ghost { kind: Kind; at: number; dir: Dir }
/** Every side somebody can come from, and what this trap does to him then. The worst one is the last. */
export function throwsOf(traps: readonly Trap[], at: number) {
  const door = DOORS[at - DOOR]
  return DIRS.filter((dir) => {
    if (door) return LINKS[door.a]![dir]?.to === door.b || LINKS[door.b]![dir]?.to === door.a
    const from = LINKS[at]![back(dir)]
    return from && !from.chute
  }).map(dir => ({ dir, ...Raid.test(traps, at, dir, []) })).sort((a, b) => a.bumps - b.bumps)
}
const SAYS: Partial<Record<Cue['cue'] | Kind, string[]>> = {
  crash: ['Bonk!', 'Thud!', 'Oof!'], iron: ['Clang!'], paint: ['Splosh!'], spring: ['Boing!'], knob: ['Yowch!', 'Hot hot hot!'], marbles: ['Whoa!', 'Who plays with these?'], board: ['Wheee', 'Not a step!'],
  honey: ['Squelch', 'My shoes!'], duck: ['Squeak'], bowl: ['Strike!'], tumble: ['Bump bump bump'], chute: ['Whoosh'], fly: ['Aaah!']
}
const TALK = {
  out: ['I want to go home.', 'I quit.', 'No house is worth this.', 'Tell my mother I was brave.'], help: ['Up you get.', 'Walk it off.'], clear: ['Nothing.', 'All clear.'], found: ['Nice try, kid.', 'Ha! Saw that.'],
  hurry: ['Forget it, run!', 'It’s late!'], stuck: ['Nnngh!', 'A little help?'], grab: ['Mine!', 'Ooh, shiny.'], late: ['Headlights!']
}

export class HouseView {
  private c: CanvasRenderingContext2D
  /** Art units per CSS pixel, and what is in the middle */
  private scale = 1
  private cam = { x: 0, y: 0, zoom: 1, fresh: true }
  private wide = 0
  private high = 0
  private last = 0
  loot: readonly number[] = []
  traps: readonly Trap[] = []
  marks: readonly number[] = []
  /** Rooms with the light on; nothing means all of them */
  lit?: readonly number[]
  plan?: Plan
  active: 0 | 1 = 0
  ghost?: Ghost
  /** The trap whose work is shown */
  chosen?: number
  /** The places one may choose now */
  free?: (at: number) => boolean
  hover?: number
  film?: Film
  start = 0
  tell: (cue: Cue, scene: Scene) => void = () => {}
  private told = -1

  constructor(private canvas: HTMLCanvasElement, private calm: boolean) {
    this.c = canvas.getContext('2d')!
  }

  play(film: Film, start: number, now: number) {
    this.film = film
    this.start = start
    // Whoever comes in late doesn't hear everything from before.
    this.told = film.scenes.findLastIndex(({ from }) => from < now - start - INTRO)
  }
  stop() {
    this.film = undefined
    this.told = -1
  }
  /** What the film shows by now */
  state(time: number): State | undefined {
    const at = time - this.start - INTRO
    return this.film && (this.film.at(at)?.before ?? (at < 0 ? this.film.scenes[0]!.before : this.film.end))
  }

  private size() {
    const { clientWidth, clientHeight } = this.canvas, sharp = Math.min(2, devicePixelRatio || 1)
    if (this.wide !== clientWidth || this.high !== clientHeight || this.canvas.width !== Math.round(clientWidth * sharp)) {
      this.wide = clientWidth
      this.high = clientHeight
      this.canvas.width = Math.round(clientWidth * sharp)
      this.canvas.height = Math.round(clientHeight * sharp)
      this.cam.fresh = true
    }
    this.scale = Math.min(clientWidth / (RIGHT - LEFT), clientHeight / (BOTTOM - TOP))
    return sharp
  }
  /** The place closest to this point of the screen that `ok` agrees with */
  pick(clientX: number, clientY: number, ok: (at: number) => boolean): number | undefined {
    const box = this.canvas.getBoundingClientRect(), s = this.scale * this.cam.zoom
    const x = (clientX - box.left - this.wide / 2) / s + this.cam.x, y = (clientY - box.top - this.high / 2) / s + this.cam.y
    let best: number | undefined, near = 1.5
    for (const at of [...TILES, ...WAYS.map(({ step }) => step), ...DOORS.map((_, i) => DOOR + i)]) {
      if (!ok(at)) continue
      const [u, v] = flat(...middle(at)), far = Math.abs(u - x) / A + Math.abs(v - (at >= DOOR ? 22 : 0) - y) / B
      if (far < near) [near, best] = [far, at]
    }
    return best
  }

  // ---- Brushes
  private shape(shapes: readonly Shape[], dark = 0) {
    const { c } = this
    c.lineJoin = c.lineCap = 'round'
    for (const [d, fill, line = 4] of shapes) {
      const path = pathOf(d)
      if (fill !== 'none' && line >= 0) {
        c.fillStyle = dark ? blend(fill, DARK, dark) : fill
        c.fill(path)
      }
      if (line) {
        c.strokeStyle = line < 0 ? fill : INK
        c.lineWidth = Math.abs(line)
        c.stroke(path)
      }
    }
  }
  private put(at: readonly [number, number], scale: number, draw: () => void, turn = 0) {
    const { c } = this
    c.save()
    c.translate(...at)
    if (turn) c.rotate(turn)
    c.scale(scale, scale)
    draw()
    c.restore()
  }
  private poly(points: readonly (readonly [number, number])[], fill: string | undefined, line = 3, ink = INK) {
    const { c } = this
    c.beginPath()
    points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y))
    c.closePath()
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    if (line) {
      c.strokeStyle = ink
      c.lineWidth = line
      c.lineJoin = 'round'
      c.stroke()
    }
  }
  /** A box: its top, and the two sides that one sees */
  private box(x: number, y: number, w: number, d: number, z: number, h: number, ink: string, dark = 0, line = 3) {
    const top = z + h, shade = (part: number) => blend(blend(ink, INK, part), DARK, dark)
    this.poly([flat(x, y + d, top), flat(x + w, y + d, top), flat(x + w, y + d, z), flat(x, y + d, z)], shade(0.1), line)
    this.poly([flat(x + w, y, top), flat(x + w, y + d, top), flat(x + w, y + d, z), flat(x + w, y, z)], shade(0.26), line)
    this.poly([flat(x, y, top), flat(x + w, y, top), flat(x + w, y + d, top), flat(x, y + d, top)], shade(0), line)
  }
  private text(words: string, x: number, y: number, size: number, ink = INK, rim = '') {
    const { c } = this
    c.font = `400 ${size}px "Dela Gothic One", sans-serif`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.lineJoin = 'round'
    if (rim) {
      c.strokeStyle = rim
      c.lineWidth = size * 0.3
      c.strokeText(words, x, y)
    }
    c.fillStyle = ink
    c.fillText(words, x, y)
  }

  private darkness = (room: number) => !this.lit || this.lit.includes(room) ? 0 : 0.72

  // ---- The house itself
  private ground() {
    const { c } = this
    this.poly([flat(-1.1, 9.9), flat(-1.1, 2), flat(1, -0.9), flat(11.9, -0.9), flat(11.9, 9.9)], LAWN, 0)
    c.fillStyle = LAWN2
    for (let i = 0; i < 26; i++) {
      const [x, y] = flat(i * 3.7 % 12.4 - 0.8, i % 2 ? 8.5 + i * 0.37 % 1.2 : 9.2 - i * 0.29 % 1), tuft = flat(10.4 + i * 0.31 % 1.3, i * 2.3 % 9)
      for (const [u, v] of [[x, y], tuft] as const) c.fillRect(u - 9, v, 18, 4)
    }
    // The path from the garden gate, and a light in the sky
    this.poly([flat(5.05, 8), flat(5.95, 8), flat(5.95, 9.9), flat(5.05, 9.9)], '#a7aec4', 0)
  }
  private shell() {
    const wall = (from: readonly [number, number, number], to: readonly [number, number, number], h: number, ink: string, dark: number) =>
      this.poly([flat(...from), flat(...to), flat(to[0], to[1], to[2] + h), flat(from[0], from[1], from[2] + h)], blend(ink, DARK, dark), 3)
    const tiles = (from: number, to: number) => {
      for (let at = from * W; at < to * W; at++) {
        if (height(at) > 0 && height(at) < 1) continue
        const x = column(at), y = row(at), z = height(at), room = roomOf(at)
        this.poly([flat(x, y, z), flat(x + 1, y, z), flat(x + 1, y + 1, z), flat(x, y + 1, z)], blend(ROOMS[room]!.floor[(x + y) % 2]!, DARK, this.darkness(room)), 0)
      }
    }
    const pane = (x: number, y: number, z: number, along: 0 | 1, dark: number) => {
      const at = (u: number, v: number) => along ? flat(x, y + u, z + v) : flat(x + u, y, z + v)
      this.poly([at(0, 0), at(0.9, 0), at(0.9, 0.5), at(0, 0.5)], blend('#27387c', DARK, dark), 5, blend(PAPER, DARK, dark))
      this.poly([at(0.45, 0), at(0.45, 0.5)], undefined, 4, blend(PAPER, DARK, dark))
    }
    const picture = (x: number, y: number, z: number, ink: string, dark: number) => this.poly([flat(x, y, z), flat(x + 0.6, y, z), flat(x + 0.6, y, z + 0.42), flat(x, y, z + 0.42)], blend(ink, DARK, dark), 4, blend('#8a5224', DARK, dark))
    // Upstairs: the two walls at the back
    const h = 0.95
    wall([0, 0, 1], [0, UP, 1], h, ROOMS[0].wall, this.darkness(0))
    for (const [room, from, to] of [[0, 0, 4], [1, 4, 6], [2, 6, 10]] as const) wall([from, 0, 1], [to, 0, 1], h, blend(ROOMS[room].wall, PAPER, 0.14), this.darkness(room))
    pane(0, 1.1, 1.3, 1, this.darkness(0))
    pane(1.9, 0, 1.3, 0, this.darkness(0))
    picture(4.7, 0, 1.38, SUN, this.darkness(1))
    pane(9, 0, 1.3, 0, this.darkness(2))
    tiles(0, UP)
    // The laundry chute
    const [cx, cy] = [column(CHUTE), row(CHUTE)], dark = this.darkness(2)
    this.poly([flat(cx + 0.1, cy + 0.1, 1), flat(cx + 0.9, cy + 0.1, 1), flat(cx + 0.9, cy + 0.9, 1), flat(cx + 0.1, cy + 0.9, 1)], INK, 5, blend(STEEL, DARK, dark))
    // Under it: the wall at the back of the ground floor
    wall([0, UP, 0], [0, H, 0], 1, ROOMS[3].wall, this.darkness(3))
    for (const [room, from, to] of [[3, 0, 4], [4, 4, 6], [5, 6, 10]] as const) wall([from, UP, 0], [to, UP, 0], 1, blend(ROOMS[room].wall, PAPER, 0.14), this.darkness(room))
    pane(0, 5.1, 0.32, 1, this.darkness(3))
    picture(1.7, UP, 0.38, PINK, this.darkness(3))
    picture(2.7, UP, 0.38, SUN, this.darkness(3))
    tiles(UP, H)
    const out = flat(W, 0, 1)
    this.poly([out, flat(W, UP, 1), flat(W, UP, 0), flat(W, 0, 0)], blend('#8a5224', DARK, 0.25), 3)
    // Stairs
    const shade = this.darkness(4)
    for (let i = 0; i < 6; i++) this.box(4, UP + i / 3, 1, 1 / 3, 0, 1 - (i + 0.6) / 6.4, i % 2 ? '#d99e5b' : '#e7bd7e', shade, 2)
    const [bx, by] = [column(BASKET), row(BASKET)], kitchen = this.darkness(5)
    this.poly([flat(bx + 0.25, by, 0.72), flat(bx + 0.75, by, 0.72), flat(bx + 0.75, by, 0.98), flat(bx + 0.25, by, 0.98)], INK, 4, blend(STEEL, DARK, kitchen))
    this.poly([flat(bx + 0.1, by + 0.1), flat(bx + 0.9, by + 0.1), flat(bx + 0.9, by + 0.9), flat(bx + 0.1, by + 0.9)], blend(PAPER, DARK, kitchen), 3)
    for (const [u, v, ink] of [[0.35, 0.4, RED], [0.62, 0.58, '#2f7be0'], [0.4, 0.72, SUN]] as const) this.poly([flat(bx + u - 0.14, by + v), flat(bx + u, by + v - 0.12), flat(bx + u + 0.16, by + v), flat(bx + u, by + v + 0.14)], blend(ink, DARK, kitchen), 2)
    // Doormats, and the ladder to the window
    for (const { x, y } of WAYS.slice(0, 3)) this.poly([flat(x + 0.14, y + 0.2), flat(x + 0.86, y + 0.2), flat(x + 0.86, y + 0.8), flat(x + 0.14, y + 0.8)], '#8a5224', 3)
    this.c.lineCap = 'round'
    for (const [ink, thick] of [[INK, 11], [WOOD, 5]] as const) {
      this.c.strokeStyle = ink
      this.c.lineWidth = thick
      this.c.beginPath()
      for (const y of [1.22, 1.78]) {
        this.c.moveTo(...flat(11.1, y, 0))
        this.c.lineTo(...flat(10.05, y, 1.12))
      }
      for (let i = 1; i < 6; i++) {
        this.c.moveTo(...flat(11.1 - i * 0.18, 1.22, i * 0.19))
        this.c.lineTo(...flat(11.1 - i * 0.18, 1.78, i * 0.19))
      }
      this.c.stroke()
    }
  }

  /** Walls inside and at the front are low, so one can look over them. */
  private things(): { deep: number; draw: () => void }[] {
    const list: { deep: number; draw: () => void }[] = [], add = (x: number, y: number, draw: () => void) => list.push({ deep: x + y, draw })
    const T = 0.1, low = 0.4
    for (const [x, from, to, doors, left, right] of [[4, 0, 3, [1], 0, 1], [6, 0, 3, [1], 1, 2], [4, 3, 8, [6], 3, 4], [6, 3, 8, [4, 6], 4, 5], [10, 3, 8, [4], 5, 5], [10, 0, 3, [1], 2, 2]] as const) {
      const z = from ? 0 : 1, dark = Math.min(this.darkness(left), this.darkness(right)), h = x === 10 ? 0.2 : low
      for (let y = from as number; y < to; y++) {
        if ((doors as readonly number[]).includes(y)) continue
        add(x - 0.02, y + 0.5, () => this.box(x - T / 2, y, T, 1, z, h, '#fff3dc', dark, 2.500))
      }
    }
    for (const [y, from, to, doors] of [[3, 0, 4, []], [3, 5, 10, []], [8, 0, 10, [1, 5]]] as const) {
      const z = y === 3 ? 1 : 0
      for (let x = from as number; x < to; x++) {
        if ((doors as readonly number[]).includes(x)) continue
        const room = roomOf(tile(x, y - 1)), dark = this.darkness(room)
        add(x + 0.5, y - 0.02, () => this.box(x, y - T / 2, 1, T, z, 0.2, '#fff3dc', dark, 2.500))
      }
    }
    // The banister of the stairs
    add(4.98, 4, () => {
      const dark = this.darkness(4), { c } = this
      for (const [ink, thick] of [[INK, 9], [blend('#fff3dc', DARK, dark), 4]] as const) {
        c.strokeStyle = ink
        c.lineWidth = thick
        c.beginPath()
        c.moveTo(...flat(5, 3, 1.35))
        c.lineTo(...flat(5, 5, 0.4))
        for (let i = 0; i < 5; i++) {
          c.moveTo(...flat(5, 3.1 + i * 0.45, 1 - i * 0.22))
          c.lineTo(...flat(5, 3.1 + i * 0.45, 1.3 - i * 0.22))
        }
        c.stroke()
      }
    })
    for (const [i, { a, b }] of DOORS.entries()) {
      const [x, y, z] = middle(DOOR + i), across = middle(a)[1] === middle(b)[1]
      const dark = Math.min(...[a, b].map(at => roomOf(at)).filter(room => room >= 0).map(this.darkness)), ink = '#a5673a'
      // Posts behind and in front, so somebody walks through the middle.
      const post = (side: -1 | 1) => () => across ? this.box(x - 0.07, y + side * 0.43 - 0.06, 0.14, 0.12, z, 0.98, ink, dark, 2.500) : this.box(x + side * 0.43 - 0.06, y - 0.07, 0.12, 0.14, z, 0.98, ink, dark, 2.500)
      add(...(across ? [x, y - 0.44] : [x - 0.44, y]) as [number, number], post(-1))
      add(...(across ? [x, y + 0.44] : [x + 0.44, y]) as [number, number], () => {
        post(1)()
        if (across) this.box(x - 0.07, y - 0.49, 0.14, 0.98, z + 0.98, 0.1, ink, dark, 2.500)
        else this.box(x - 0.49, y - 0.07, 0.98, 0.14, z + 0.98, 0.1, ink, dark, 2.500)
      })
    }
    const room = (at: number) => this.darkness(roomOf(at)), put = (x: number, y: number, draw: (dark: number) => void, w = 1) => add(x + w / 2, y + 0.5, () => draw(room(tile(x, y))))
    // The kid's bed, a chest of drawers and the big bed
    put(0, 0, (d) => {
      this.box(0.08, 0.06, 0.84, 0.9, 1, 0.24, '#2f7be0', d)
      this.box(0.12, 0.1, 0.76, 0.28, 1.24, 0.1, PAPER, d)
    })
    put(2, 2, (d) => {
      this.box(2.14, 2.14, 0.72, 0.66, 1, 0.42, SUN, d)
      this.poly([flat(2.2, 2.8, 1.21), flat(2.8, 2.8, 1.21)], undefined, 3, blend(INK, DARK, d))
    })
    put(7, 0, (d) => {
      this.box(7.06, 0.04, 1.88, 0.12, 1, 0.62, WOOD, d)
      this.box(7.08, 0.14, 1.84, 0.82, 1, 0.24, '#8b4fd6', d)
      for (const x of [7.16, 8.06]) this.box(x, 0.2, 0.74, 0.26, 1.24, 0.1, PAPER, d)
    }, 2)
    // Living room
    put(0, 3, (d) => {
      this.box(0.06, 3.06, 0.7, 0.88, 0, 0.94, WOOD, d)
      for (const [i, ink] of [RED, SUN, '#2f7be0', PAPER, PAINT, PINK].entries()) this.poly([flat(0.76, 3.16 + i % 3 * 0.24, 0.2 + (i > 2 ? 0.38 : 0)), flat(0.76, 3.34 + i % 3 * 0.24, 0.2 + (i > 2 ? 0.38 : 0)), flat(0.76, 3.34 + i % 3 * 0.24, 0.46 + (i > 2 ? 0.38 : 0)), flat(0.76, 3.16 + i % 3 * 0.24, 0.46 + (i > 2 ? 0.38 : 0))], blend(ink, DARK, d), 2)
    })
    put(1, 5, (d) => {
      this.box(1.04, 5.08, 1.92, 0.24, 0, 0.56, RED, d)
      this.box(1.04, 5.3, 1.92, 0.6, 0, 0.28, '#e8402f', d)
      for (const x of [1.04, 2.76]) this.box(x, 5.3, 0.2, 0.62, 0, 0.42, RED, d)
    }, 2)
    put(0, 7, (d) => {
      this.box(0.28, 7.28, 0.44, 0.44, 0, 0.26, '#e0743a', d)
      const [x, y] = flat(0.5, 7.5, 0.3)
      this.put([x, y], 1, () => this.shape([['M0 0Q-34 -8 -38 -38Q-14 -36 0 -8Q-16 -44 2 -66Q18 -42 2 -8Q14 -40 40 -38Q34 -8 0 0Z', PAINT, 3]], d))
    })
    // Kitchen
    put(6, 3, (d) => {
      this.box(6.06, 3.06, 1.88, 0.8, 0, 0.5, '#5f8fd8', d)
      this.box(6.02, 3.02, 1.96, 0.88, 0.5, 0.08, PAPER, d)
      this.poly([flat(6.9, 3.25, 0.58), flat(7.5, 3.25, 0.58), flat(7.5, 3.65, 0.58), flat(6.9, 3.65, 0.58)], blend(STEEL, DARK, d), 3)
    }, 2)
    put(9, 3, (d) => {
      this.box(9.1, 3.08, 0.8, 0.76, 0, 1, PAPER, d)
      this.poly([flat(9.1, 3.84, 0.62), flat(9.9, 3.84, 0.62)], undefined, 3, blend(INK, DARK, d))
      this.poly([flat(9.22, 3.84, 0.72), flat(9.22, 3.84, 0.86)], undefined, 4, blend(INK, DARK, d))
    })
    put(7, 5, (d) => {
      for (const [x, y] of [[7.12, 5.14], [8.78, 5.14], [7.12, 5.76], [8.78, 5.76]] as const) this.box(x, y, 0.1, 0.1, 0, 0.4, WOOD, d, 2)
      this.box(7.04, 5.08, 1.92, 0.84, 0.4, 0.08, '#e7bd7e', d)
      this.put(flat(7.8, 5.4, 0.48), 0.62, () => this.shape([['M-30 0Q0 18 30 0L24 -4H-24Z', PAPER], [dot(-8, -8, 10), RED], [dot(10, -9, 10), SUN]], d))
    }, 2)
    put(8, 7, (d) => {
      this.box(8.1, 7.1, 0.8, 0.8, 0, 0.5, STEEL, d)
      for (const [u, v] of [[0.32, 0.32], [0.68, 0.68]] as const) {
        const [x, y] = flat(8 + u, 7 + v, 0.5)
        this.put([x, y], 1, () => this.shape([[dot(0, 0, 9, 5), INK, 0]], d))
      }
    })
    return list
  }

  // ---- What lies about
  private trap({ kind, at, dir }: Trap, t: number, alpha = 1, grown = 1) {
    const { c } = this, [x, y] = flat(...middle(at))
    c.save()
    c.globalAlpha = alpha
    if (kind === 'knob') {
      const { a, b } = DOORS[at - DOOR]!, across = middle(a)[1] === middle(b)[1], [u, v] = flat(...middle(at))
      this.put([u + (across ? 16 : -16), v - 24], 0.62 * grown, () => this.shape(TRAPS.knob))
    } else if (kind === 'paint' || kind === 'iron') {
      const sway = this.calm ? 0 : Math.sin(t / 700 + at) * 3, up = y - 62 * grown
      c.fillStyle = '#151a2e40'
      c.fill(pathOf(`M${x - 22} ${y}a22 12 0 1 0 44 0a22 12 0 1 0 -44 0Z`))
      c.strokeStyle = INK
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(x, up - 96)
      c.lineTo(x + sway, up - 24)
      c.stroke()
      this.put([x + sway, up], 0.9 * grown, () => this.shape(TRAPS[kind]))
    } else if (kind === 'board') this.board(x, y, dir!, grown)
    else this.put([x, y - (kind === 'spring' ? 12 : 6)], 0.9 * grown, () => this.shape(TRAPS[kind]))
    c.restore()
  }
  /** A skateboard lies along the tiles, so one sees where it goes. */
  private board(x: number, y: number, dir: Dir, grown = 1, arrow = true) {
    const [dx, dy] = STEPS[dir]!, at = (along: number, side: number, up = 7): [number, number] => {
      const [u, v] = flat(dx * along - dy * side, dy * along + dx * side)
      return [x + u * grown, y + v * grown - up]
    }
    for (const along of [-0.22, 0.22]) for (const side of [-0.1, 0.1]) this.put(at(along, side, 2), 0.7, () => this.shape([[dot(0, 0, 6), SUN]]))
    const ring: [number, number][] = [[-0.4, -0.08], [-0.34, -0.15], [0.34, -0.15], [0.4, -0.08], [0.4, 0.08], [0.34, 0.15], [-0.34, 0.15], [-0.4, 0.08]].map(([a, b]) => at(a!, b!))
    this.poly(ring, RED, 4)
    if (arrow) this.poly([at(0.3, 0), at(0.08, -0.12), at(0.08, -0.04), at(-0.28, -0.04), at(-0.28, 0.04), at(0.08, 0.04), at(0.08, 0.12)], PAPER, 0)
  }
  private piece(piece: number, x: number, y: number, t: number, still = false) {
    const lift = still || this.calm ? 0 : Math.abs(Math.sin(t / 600 + piece)) * 4
    this.c.fillStyle = '#151a2e40'
    if (!still) this.c.fill(pathOf(`M${x - 22} ${y + 2}a22 11 0 1 0 44 0a22 11 0 1 0 -44 0Z`))
    this.put([x, y - 16 - lift], 0.82, () => this.shape(pieceArt(piece)))
    // What it is worth, while somebody still has to choose
    if (!still && !this.film) this.put([x + 27, y - 40], 1, () => {
      this.shape([[dot(0, 0, 13), SUN, 3]])
      this.text(String(LOOT[piece]!.worth), 0, 1, 16)
    })
  }
  private mark(at: number, t: number) {
    const [x, y] = flat(...middle(at)), lift = this.calm ? 0 : Math.abs(Math.sin(t / 400 + at)) * 5
    this.put([x, y - (at >= DOOR ? 44 : 20) - lift], 1, () => {
      this.shape([[dot(0, 0, 18), SUN]])
      this.text('?', 0, 1, 24)
    })
  }

  private puppet(one: Puppet, now: Pose, { paint, honey, loot }: { paint: boolean; honey: boolean; loot: readonly number[] }, t: number) {
    const { c } = this, [x, y] = flat(now.x, now.y, now.z), S = 0.74, walk = now.step === undefined ? 0 : now.step * Math.PI * 2
    if (now.prop === 'puddle') this.put(flat(now.x, now.y, now.z), 1, () => this.shape([['M-36 4Q-40 -12 -14 -12Q10 -20 32 -8Q44 8 14 14Q-26 18 -36 4Z', HONEY]]))
    const ground = flat(now.x, now.y, Math.round(now.z - 0.35) > 0 ? 1 : 0)
    if (now.prop !== 'puddle' && now.prop !== 'board') {
      c.fillStyle = '#151a2e45'
      c.fill(pathOf(`M${ground[0] - 24} ${ground[1]}a24 11 0 1 0 48 0a24 11 0 1 0 -48 0Z`))
    }
    c.save()
    c.translate(x, y + 3)
    if (now.prop === 'board') c.translate(0, -10)
    if (now.turn) {
      c.translate(0, -34)
      c.rotate(now.turn * Math.PI * 2)
      c.translate(0, 34)
    }
    c.scale(S * now.face * now.wide, S * now.tall)
    const bob = walk ? Math.abs(Math.sin(walk)) * -5 : 0
    this.put([0, bob], 1, () => this.shape(one.tail), Math.sin(t / 300) * 0.05)
    one.feet.forEach((foot, i) => this.put([foot + Math.sin(walk + i * Math.PI) * (walk ? 11 : 0), walk ? Math.min(0, Math.cos(walk + i * Math.PI) * -9) : 0], 1, () => this.shape(one.foot)))
    c.translate(0, bob)
    this.shape(one.body)
    if (honey) this.put([0, -8], 0.8, () => this.shape([['M-34 2Q-30 -12 -10 -8Q8 -14 32 -4Q34 8 24 10L20 18L14 9L-6 12L-12 20L-18 10Q-34 12 -34 2Z', HONEY, 3]]))
    const nod = walk ? Math.sin(walk) * 0.04 : now.eyes === 'swirl' ? Math.sin(t / 240) * 0.1 : 0
    c.save()
    c.translate(...one.neck)
    c.rotate(nod)
    c.translate(-one.neck[0], -one.neck[1])
    this.shape(one.head)
    for (const [u, v, r] of one.eyes) this.eye(u, v, now.eyes === 'wide' ? r * 1.35 : r, now.eyes, t)
    if (paint) this.put([one === GOOSE ? 25 : 2, one === GOOSE ? -132 : -112], 1, () => this.shape([['M-30 4Q-30 -14 0 -16Q32 -14 32 4V22Q28 30 24 20V12Q18 8 14 16V34Q9 42 5 32V14Q-2 8 -8 14V26Q-14 34 -18 24V12Q-24 10 -26 16Q-32 16 -30 4Z', PAINT]]))
    c.restore()
    this.put(one.shoulder, 1, () => this.shape(one.arm), now.arms ? -now.arms * 2.3 + Math.sin(t / 45) * 0.3 * now.arms : walk ? Math.sin(walk) * 0.35 : 0)
    if (now.prop === 'lens') this.put([one.shoulder[0] + 30, one.shoulder[1] + 2], 1, () => this.shape([['M-14 22L-4 8', 'none', 10], [dot(6, -6, 15), '#d9efff', 5]]))
    c.restore()
    if (loot.length) this.put([x - now.face * 24, y - 30 * now.tall - 8], 0.5 + loot.length * 0.06, () => this.shape([['M-26 18Q-40 -10 -12 -24L-20 -38H16L10 -24Q38 -10 26 18Q0 30 -26 18Z', WOOD], ['M-14 -24H12', 'none', 6]]))
    if (now.eyes === 'swirl') for (let i = 0; i < 3; i++) {
      const a = t / 260 + i * 2.1, top = y - one.tall * S * now.tall - 4
      if (now.turn > 0.15 || now.turn < -0.15) this.star(x - now.face * 34 + Math.cos(a) * 22, y - 50 + Math.sin(a) * 8, 8)
      else this.star(x + Math.cos(a) * 30, top + Math.sin(a) * 9, 8)
    }
  }
  private star(x: number, y: number, r: number, ink = SUN, k = 5, inner = 0.45, line = 3) {
    const points = Array.from({ length: k * 2 }, (_, i): [number, number] => {
      const a = i * Math.PI / k - Math.PI / 2, q = i % 2 ? r * inner : r
      return [x + Math.cos(a) * q, y + Math.sin(a) * q]
    })
    this.poly(points, ink, line)
  }
  private eye(x: number, y: number, r: number, eyes: Pose['eyes'], t: number) {
    const { c } = this
    c.fillStyle = PAPER
    c.fill(pathOf(dot(x, y, r)))
    c.strokeStyle = INK
    c.lineWidth = 2.500
    if (eyes === 'shut') {
      c.beginPath()
      c.moveTo(x - r * 0.6, y - r * 0.6)
      c.lineTo(x + r * 0.5, y)
      c.lineTo(x - r * 0.6, y + r * 0.6)
      c.stroke()
    } else if (eyes === 'swirl') {
      c.beginPath()
      for (let i = 0; i < 14; i++) c.lineTo(x + Math.cos(t / 120 + i * 0.8) * i * r / 17, y + Math.sin(t / 120 + i * 0.8) * i * r / 17)
      c.stroke()
    } else {
      c.fillStyle = INK
      c.fill(pathOf(dot(eyes === 'wide' ? x : x + r * 0.3, y, r * (eyes === 'wide' ? 0.3 : 0.52))))
    }
  }

  // ---- What a scene adds: bangs, words and what hits somebody
  private bang(x: number, y: number, p: number, words: string, big = 1) {
    const grow = Math.min(1, p * 6), { c } = this
    if (p > 0.97) return
    c.save()
    c.translate(x, y)
    c.scale(big, big)
    this.star(0, 0, 46 * grow, SUN, 11, 0.62, 4)
    this.star(0, 0, 30 * grow, PAPER, 11, 0.62, 0)
    c.rotate(-0.1)
    this.text(words, 0, -2, 22 * grow + 0.01, INK, PAPER)
    c.restore()
  }
  private talk(words: string, x: number, y: number) {
    const { c } = this, size = 19
    c.font = `700 ${size}px "Sofia Sans", sans-serif`
    const w = c.measureText(words).width / 2 + 13
    this.poly([[x - w, y - 40], [x + w, y - 40], [x + w, y - 8], [x + 8, y - 8], [x, y + 4], [x - 6, y - 8], [x - w, y - 8]], PAPER, 3)
    c.fillStyle = INK
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(words, x, y - 23)
  }
  private effects(scene: Scene, state: State, p: number, i: number, poses: (Pose | undefined)[]) {
    const { cue } = scene, say = (list: readonly string[] | undefined) => list![i * 7 % list!.length]!
    const head = (who: 0 | 1, up = 0): [number, number] | undefined => {
      const now = poses[who]
      if (!now) return
      const [x, y] = flat(now.x, now.y, now.z)
      return [x, y - CREW[who].tall * 0.74 * now.tall - 8 - up]
    }
    if (cue.cue === 'beat') {
      for (const act of cue.acts) {
        const at = head(act.who)
        if (!at) continue
        if (act.act === 'look' && p > 0.4) this.talk(act.found ? say(TALK.found) : say(TALK.clear), ...at)
        else if (act.act === 'stuck' && cue.beat % 2) this.talk(say(TALK.stuck), ...at)
      }
      return
    }
    if (cue.cue === 'late') {
      for (const who of cue.who) {
        const at = head(who)
        if (at) this.talk(TALK.late[0]!, ...at)
      }
      return
    }
    const at = head(cue.who), now = poses[cue.who]
    if (!at || !now) return
    const [x, y] = flat(now.x, now.y, now.z)
    switch (cue.cue) {
      case 'spring': {
        const { kind } = cue
        if (kind === 'paint') {
          // It comes swinging at him from where he was going.
          const side = cue.dir === 0 || cue.dir === 3 ? 1 : -1, q = Math.min(1, p / 0.5), a = (1 - q * q) * 1.2 * side
          const [u, v] = [x, y - 190]
          this.c.strokeStyle = INK
          this.c.lineWidth = 3
          this.c.beginPath()
          this.c.moveTo(u, v)
          const end: [number, number] = [u + Math.sin(a) * 124 + side * 22, v + Math.cos(a) * 124]
          this.c.lineTo(end[0], end[1] - 20)
          this.c.stroke()
          this.put(end, 0.95, () => this.shape(TRAPS.paint), a * -0.7)
          if (p > 0.5) this.bang(at[0], at[1] + 18, (p - 0.5) * 2, say(SAYS.paint), 1.1)
        } else if (kind === 'iron') {
          const q = Math.min(1, p / 0.42), drop = at[1] - 150 * (1 - q * q)
          this.put([x, p > 0.42 ? at[1] - Math.abs(Math.sin((p - 0.42) * 8)) * 16 * (1 - p) : drop], 1, () => this.shape(TRAPS.iron))
          if (p > 0.42) this.bang(x, at[1] - 22, (p - 0.42) / 0.58, say(SAYS.iron), 1.3)
        } else if (kind === 'knob') {
          if (p > 0.3) this.bang(x, at[1] - 20, (p - 0.3) / 0.7, say(SAYS.knob), 1.15)
        } else if (kind === 'marbles') {
          for (let n = 0; n < 7; n++) this.put([x + Math.cos(n * 0.9) * p * 58, y + Math.sin(n * 0.9) * p * 30 - Math.sin(p * Math.PI) * 16], 1, () => this.shape([[dot(0, 0, 7), [RED, SUN, '#2f7be0', PAINT, PINK][n % 5]!, 3]]))
          this.talk(say(SAYS.marbles), ...at)
        } else if (kind === 'spring') this.put([x, y - 8], 1, () => this.shape(TRAPS.spring))
        else if (kind === 'duck') {
          this.put([x + 30, y - 6], 0.9, () => this.shape(TRAPS.duck))
          this.talk(say(SAYS.duck), x + 44, y - 26)
        } else this.talk(say(SAYS[kind]), ...at)
        break
      }
      case 'slide': {
        // Dust where he came from
        const [dx, dy] = STEPS[cue.dir]!, [u, v] = flat(dx, dy)
        for (let n = 1; n < 4; n++) this.put([x - u * 0.34 * n, y - v * 0.34 * n - n * 3], 1, () => this.shape([[dot(0, 0, 11 - n * 2), PAPER, 3]]))
        break
      }
      case 'fly': if (p < 0.5) this.bang(...flat(...middle(cue.from)), p * 2, say(SAYS.spring), 1.1); else if (p > 0.9) this.bang(x, y - 20, 0.5, say(SAYS.crash), 1); break
      case 'crash': {
        const [dx, dy] = STEPS[cue.dir]!, [u, v] = flat(dx, dy)
        this.bang(x + u * 0.5, y + v * 0.5 - 46, p, say(SAYS.crash), 1.1)
        break
      }
      case 'tumble': this.bang(x, y - 24, p, say(['Bump!']), 1); break
      case 'bowl': this.bang((x + flat(...middle(cue.hit))[0]) / 2, y - 50, p, say(SAYS.bowl), 1.25); break
      case 'chute': if (p > 0.3) this.talk(say(SAYS.chute), ...flat(...middle(BASKET))); break
      case 'grab': {
        this.piece(cue.loot, x, at[1] + 10 - p * 26, 0, true)
        break
      }
      case 'help': this.talk(say(TALK.help), ...at); break
      case 'out': this.talk(say(TALK.out), ...at); break
      case 'hurry': this.talk(say(TALK.hurry), ...at); break
      case 'rest': if (cue.links < 3 && state.actors[cue.who].mode === 'stuck') this.talk(say(SAYS.honey), ...at); break
    }
  }

  // ---- On top: the way somebody means to go, and where a trap would throw him
  private route(who: 0 | 1, t: number) {
    const { way, looks } = this.plan![who]
    if (!way.length) return
    const { c } = this, on = who === this.active, ink = CREW[who].ink, all = whole(way), shift = who ? 5 : -5
    const at = (i: number): [number, number] => {
      const [x, y] = flat(...middle(all[i]!))
      return [x + shift, y + shift * 0.5]
    }
    c.save()
    c.globalAlpha = on ? 1 : 0.55
    c.lineJoin = c.lineCap = 'round'
    for (const [colour, thick] of [[INK, on ? 13 : 9], [ink, on ? 7 : 4]] as const) {
      c.strokeStyle = colour
      c.lineWidth = thick
      c.beginPath()
      c.moveTo(...at(0))
      for (let i = 1; i < way.length; i++) c.lineTo(...at(i))
      c.stroke()
      // The way home goes by itself.
      c.setLineDash([2, 15])
      c.beginPath()
      c.moveTo(...at(way.length - 1))
      for (let i = way.length; i < all.length; i++) c.lineTo(...at(i))
      c.stroke()
      c.setLineDash([])
    }
    if (on && !this.calm && all.length > 1) {
      // Somebody small runs ahead, so one sees which way it goes.
      const far = t / 240 % (all.length - 1), i = Math.floor(far), [x, y] = at(i), [u, v] = at(i + 1)
      this.put([x + (u - x) * (far - i), y + (v - y) * (far - i)], 1, () => this.shape([[dot(0, 0, 8), PAPER, 4]]))
    }
    for (const i of looks) if (all[i] !== undefined) this.put([at(i)[0], at(i)[1] - 8], 1, () => this.shape([['M10 10L20 20', 'none', 11], ['M10 10L20 20', ink, -5], [dot(0, 0, 15), PAPER, 5], [dot(0, 0, 6), ink, 0]]))
    const end = at(all.length - 1)
    this.put(end, 1, () => this.shape([[dot(0, 0, 9), ink, 4]]))
    c.restore()
  }
  private throws(traps: readonly Trap[], chosen: number) {
    const { c } = this, door = DOORS[chosen - DOOR]
    const ways = throwsOf(traps, chosen)
    const ends: [number, number, number][] = []
    for (const [i, { cues, dir, bumps }] of ways.entries()) {
      const best = i === ways.length - 1, points: [number, number][] = [], stars: [number, number][] = []
      const add = (at: Point, up = 0) => points.push([flat(...at)[0], flat(...at)[1] - up])
      const [sx, sy] = door ? [0, 0] : STEPS[dir]!
      const begin = door ? middle(chosen) : middle(chosen)
      if (!door) points.push(flat(begin[0] - sx * 0.62, begin[1] - sy * 0.62, begin[2]))
      add(begin)
      for (const cue of cues) {
        if (cue.cue === 'slide') for (const at of cue.path) add(middle(at))
        else if (cue.cue === 'fly') for (let n = 1; n <= 8; n++) add([0, 1, 2].map(k => middle(cue.from)[k]! + (middle(cue.to)[k]! - middle(cue.from)[k]!) * n / 8) as unknown as Point, Math.sin(n / 8 * Math.PI) * 70)
        else if (cue.cue === 'chute') add(middle(cue.to))
        if ('bumps' in cue && cue.bumps) stars.push(points.at(-1)!)
      }
      c.globalAlpha = best ? 1 : 0.5
      c.lineJoin = c.lineCap = 'round'
      for (const [ink, thick] of [[INK, best ? 11 : 7], [best ? SUN : PAPER, best ? 5 : 3]] as const) {
        c.strokeStyle = ink
        c.lineWidth = thick
        c.beginPath()
        points.forEach(([x, y], n) => n ? c.lineTo(x, y) : c.moveTo(x, y))
        c.stroke()
      }
      for (const [x, y] of stars) this.star(x, y, best ? 15 : 10, RED, 8, 0.6, 3)
      if (!bumps) continue
      const [x, y] = points.at(-1)!, near = ends.filter(([u, v]) => Math.hypot(u - x, v - y) < 20).length
      ends.push([x, y, bumps])
      c.globalAlpha = best ? 1 : 0.8
      this.put([x + 26 + near * 30, y - 26], best ? 1 : 0.72, () => {
        this.shape([[dot(0, 0, 17), best ? SUN : PAPER, 4]])
        this.text(String(bumps), 0, 1, 21)
      })
      c.globalAlpha = 1
    }
  }
  private places(t: number) {
    const { c } = this
    for (const at of [...TILES, ...WAYS.map(({ step }) => step), ...DOORS.map((_, i) => DOOR + i)]) {
      if (!this.free!(at)) continue
      const [x, y] = flat(...middle(at)), hot = at === this.hover
      if (at >= DOOR) this.put([x, y - 26], 1, () => this.shape([[dot(0, 0, hot ? 15 : 10 + Math.sin(t / 250) * 1.500), SUN]]))
      else if (hot) {
        const [u, v] = spot(at), z = height(at)
        c.globalAlpha = 0.55
        this.poly([flat(u, v, z), flat(u + 1, v, z), flat(u + 1, v + 1, z), flat(u, v + 1, z)], SUN, 4)
        c.globalAlpha = 1
      } else if (at >= W * H) this.put([x, y], 1, () => this.shape([[dot(0, 0, 12 + Math.sin(t / 250) * 2, 8), SUN]]))
      else {
        c.fillStyle = '#151a2e38'
        c.fill(pathOf(`M${x - 5} ${y}a5 3 0 1 0 10 0a5 3 0 1 0 -10 0Z`))
      }
    }
  }

  private kid(t: number, glee: number) {
    const [x, y] = flat(11.35, 7.05), jump = glee ? Math.abs(Math.sin(t / 90)) * 16 * glee : 0
    this.put([x, y - 24 - jump - glee * 10], 0.62, () => {
      this.shape(KID)
      for (const [u, v] of KID_EYES) {
        if (glee > 0.5) this.shape([[`M${u - 8} ${v + 3}Q${u} ${v - 9} ${u + 8} ${v + 3}`, 'none', 5]])
        else this.shape([[dot(u, v, 9), SUN, 3], [`M${u - 5} ${v - 2}H${u + 5}V${v + 2}H${u - 5}Z`, INK, 0]])
      }
      if (glee > 0.5) this.shape([['M-12 -8Q0 -10 12 -8Q10 12 0 12Q-10 12 -12 -8Z', RED, 4]])
    })
    this.box(10.9, 6.67, 0.9, 0.9, 0, 0.42, '#d9a066', 0, 4)
    if (glee > 0.5) this.talk('Meh-heh-heh!', x - 10, y - 92)
  }

  draw(now: number, time: number) {
    const sharp = this.size(), { c } = this, dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    const at = time - this.start - INTRO, scene = this.film?.at(at), state = this.state(time), p = scene ? (at - scene.from) / (scene.to - scene.from) : 0
    const i = scene ? this.film!.scenes.indexOf(scene) : at < 0 ? -1 : this.film?.scenes.length ?? -1
    if (this.film) for (; this.told < Math.min(i, this.film.scenes.length - 1);) {
      const next = this.film.scenes[++this.told]!
      this.tell(next.cue, next)
    }
    const poses = state ? ([0, 1] as const).map(who => pose(scene, state, who, p, now)) : []
    if (poses[0] && poses[1]) {
      // Two on one tile stand next to each other.
      const [one, two] = poses as [Pose, Pose], near = Math.max(0, 1 - Math.hypot(one.x - two.x, one.y - two.y, one.z - two.z) / 0.9) * 0.24
      one.x -= near
      one.y += near
      two.x += near
      two.y -= near
    }
    this.aim(scene, state, poses, dt)
    const s = this.scale * this.cam.zoom * sharp
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillStyle = NIGHT
    c.fillRect(0, 0, this.canvas.width, this.canvas.height)
    // A short shake when something hits
    const hit = scene && !this.calm && (scene.cue.cue === 'crash' || scene.cue.cue === 'bowl' ? 1 - p * 3 : scene.cue.cue === 'spring' && scene.cue.kind === 'iron' && p > 0.42 ? 1.5 - (p - 0.42) * 5 : 0) || 0
    const shake = Math.max(0, hit) * 7
    c.setTransform(s, 0, 0, s, this.canvas.width / 2 - (this.cam.x + Math.sin(now / 11) * shake) * s, this.canvas.height / 2 - (this.cam.y + Math.cos(now / 13) * shake) * s)
    this.put([-400, -40], 1, () => this.shape([[dot(0, 0, 30), '#fff3dc', 0], [dot(13, -8, 26), NIGHT, 0]]))
    for (let n = 0; n < 16; n++) this.put([n * 149 % 1000 - 480, n * 67 % 190 - 130], 1, () => this.shape([[dot(0, 0, 2.500), '#fff3dc', 0]]))
    this.ground()
    this.shell()

    const list = this.things(), traps = state?.traps ?? this.traps, loot = state?.loot ?? new Map(this.loot.map((at, i) => [i, at]))
    const deep = (at: number, more = 0) => middle(at)[0] + middle(at)[1] + more
    // At the start they pop up one by one: now everybody knows what the burglars don't.
    const shown = (n: number) => this.film && at < 0 ? Math.max(0, Math.min(1, (at + INTRO - 1100 - n * 220) / 260)) : 1
    traps.forEach((trap, n) => {
      const grown = shown(n)
      if (grown) list.push({ deep: deep(trap.at, 0.02), draw: () => this.trap(trap, now, 1, grown < 1 ? grown * (1.9 - grown * 0.9) : 1) })
    })
    for (const [piece, at] of loot) if (this.darkness(roomOf(at)) < 1) list.push({ deep: deep(at, 0.01), draw: () => this.piece(piece, ...flat(...middle(at)), now) })
    if (state) poses.forEach((now_, who) => {
      if (now_) list.push({ deep: now_.x + now_.y + 0.05 + who * 0.01, draw: () => {
        if (now_.prop === 'board') {
          const cue = scene!.cue as Extract<Cue, { cue: 'slide' }>
          this.board(...flat(now_.x, now_.y, now_.z), cue.dir, 1, false)
        }
        this.puppet(CREW[who]!, now_, state.actors[who]!, now)
      } })
    })
    const merry = scene && 'links' in scene.cue && scene.cue.links > 2 ? 1 : 0
    list.push({ deep: 18.4, draw: () => this.kid(now, merry) })
    list.sort((a, b) => a.deep - b.deep)
    for (const { draw } of list) draw()

    for (const at of this.marks) this.mark(at, now)
    if (this.plan) for (const who of [1 - this.active, this.active] as (0 | 1)[]) this.route(who, now)
    if (this.free) this.places(now)
    if (this.ghost) {
      const { kind, at, dir } = this.ghost, ghost = kind === 'board' ? { kind, at, dir } : { kind, at }
      this.throws([...this.traps.filter(trap => trap.at !== at), ghost], at)
      this.trap(ghost, now, 0.85)
    } else if (this.chosen !== undefined && this.traps.some(({ at }) => at === this.chosen)) this.throws(this.traps, this.chosen)
    if (scene && state) this.effects(scene, state, p, i, poses)
  }

  /** The camera goes where the trouble is. */
  private aim(scene: Scene | undefined, state: State | undefined, poses: (Pose | undefined)[], dt: number) {
    const { cam } = this, mid = { x: (LEFT + RIGHT) / 2, y: (TOP + BOTTOM) / 2, zoom: 1 }, tall = this.high > this.wide * 1.1
    let goal = mid
    if (state) {
      const busy = scene && 'links' in scene.cue && !this.calm ? poses[scene.cue.cue === 'bowl' ? scene.cue.into : scene.cue.who] : undefined
      const both = poses.filter((now, who) => now && state.actors[who]!.mode !== 'out') as Pose[]
      if (busy) {
        const [x, y] = flat(busy.x, busy.y, busy.z)
        goal = { x, y: y - 50, zoom: tall ? 2.3 : 1.75 }
      } else if (tall && scene && both.length) {
        // On a phone the whole house is small: stay with whoever is up.
        const spots = both.map(now => flat(now.x, now.y, now.z)), apart = spots.length > 1 ? Math.hypot(spots[0]![0] - spots[1]![0], spots[0]![1] - spots[1]![1]) : 0
        goal = { x: spots.reduce((sum, [x]) => sum + x, 0) / spots.length * 0.8 + mid.x * 0.2, y: spots.reduce((sum, [, y]) => sum + y, 0) / spots.length - 40, zoom: Math.max(1.2, Math.min(1.7, 760 / (apart + 330))) }
      }
    }
    const near = cam.fresh ? 1 : 1 - Math.exp(-dt * (goal.zoom > 1.72 ? 7 : 3.5))
    cam.x += (goal.x - cam.x) * near
    cam.y += (goal.y - cam.y) * near
    cam.zoom += (goal.zoom - cam.zoom) * near
    cam.fresh = false
  }
}
