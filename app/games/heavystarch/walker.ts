import { Group, MathUtils, Mesh, Vector3 } from 'three/webgpu'
import { Forge, TONES, ball, box, cog, cone, hang, inks, lamp, lampEye, lathe, pill, pipe, ring, rivets, rod, sign, thing } from './forge'
import { glow } from '../spud/materials'
import { Potato, type Mood } from '../spud/potato'
import { partModel } from './parts'
import { DECKS, STARCH, WIDE, type Part, type Thing } from './plan'

const { damp, lerp, clamp } = MathUtils
type V = [number, number, number]

/** The body's outline, from the keel up: a potato that became a kettle. y 0 is the keel, 9.6 the crown. */
const OUTLINE: [number, number][] = [[0, 0], [1.5, .05], [2.7, .5], [3.6, 1.5], [4.15, 2.9], [4.3, 4.2], [4.2, 5.5], [3.85, 6.9], [3.15, 8.2], [2.1, 9.15], [1, 9.55], [0, 9.62]]
const radius = (y: number) => {
  for (let i = 1; i < OUTLINE.length; i++) {
    const [r0, y0] = OUTLINE[i - 1]!, [r1, y1] = OUTLINE[i]!
    if (y <= y1) return r0 + (r1 - r0) * (y - y0) / (y1 - y0 || 1)
  }
  return 0
}
const slice = (from: number, to: number, grow: number) => {
  const points: [number, number][] = []
  for (let i = 0; i <= 10; i++) {
    const y = from + (to - from) * i / 10
    points.push([radius(y) + grow, y])
  }
  return points
}
/** Floors of the three decks inside the body */
export const FLOORS = [1.1, 3.9, 6.6]
export const KEEL = 6.4
export const PATCHES = 6
/** The order in which they come off */
const ORDER = [3, 0, 4, 1, 2, 5]

export interface WalkerPose {
  /** Ground speed, for the gait */
  walk?: number
  jump?: number
  shield?: number
  aim?: number
  loaded?: Thing[]
  /** 0 to 1 while a shot winds up */
  wind?: number
  hot?: boolean
  mood?: Mood
  talk?: number
  /** -1 tips back, 1 forward */
  lean?: number
  /** 0 stands, 1 lies crippled */
  down?: number
  look?: [number, number]
  /** No patches: you can look inside. */
  open?: boolean
  /** Joined with the other half: no patches, no crutch */
  whole?: boolean
  /** What you can see of the potato inside */
  rider?: { x: number; y: number; face: number; speed: number; carry: boolean; act: boolean }
}

/** Half of Grandpa's walker. Kip's is the left half (team 0), Russet's the right. It faces +z and stands on y = 0. */
export class Walker extends Group {
  readonly body = new Group()
  private frame = new Group()
  private gun = new Group()
  private barrel = new Group()
  private lid = new Group()
  private thigh = new Group(); private shin = new Group(); private foot = new Group()
  private crutch = new Group(); private wheel = new Group()
  private brow = new Group()
  private cap = new Group()
  private claw = new Group()
  private patches: { bone: Group; fall?: { v: Vector3; spin: Vector3; t: number } }[] = []
  private teeth
  private eye
  private chamber
  private shells: Group[] = []
  private muzzleGlow
  private guts = new Group()
  readonly rider: Potato
  private phase = 0
  private recoil = 0
  private shake = 0
  private wobble = 0
  private wobbleSpeed = 0
  private blink = 0
  private nextBlink = 2
  private gone = 0
  private shown?: string
  private clock = 0
  private side: 1 | -1
  private look = [0, 0]
  private bolted = new Map<Part, Group>()
  /** Called when a foot lands, with how hard */
  step?: (x: number, z: number, power: number) => void
  /** Where smoke comes out, in world space */
  readonly stacks: Group[] = []
  readonly muzzle = new Group()
  /** The middle of the sawn side */
  readonly seam = new Group()

  constructor(readonly team: number) {
    super()
    const s = inks(), side = this.side = team ? -1 : 1, f = new Forge(side), coat = team ? s.blue : s.red, trim = team ? s.copper : s.brass
    this.add(this.body, this.thigh, this.shin, this.foot, this.crutch)
    this.body.add(this.frame, this.guts)
    const b = this.frame

    // The hull: three painted tiers between riveted bands, open on the sawn side.
    for (const [from, to, tone] of [[.1, 3.3, coat], [3.3, 6.2, s.cream], [6.2, 9.5, coat]] as const) f.add(b, tone, lathe(slice(from, to, 0), 40, 0, Math.PI))
    f.add(b, s.dark, lathe(slice(.15, 9.5, -.22).reverse(), 32, 0, Math.PI))
    for (const y of [.55, 3.3, 6.2, 8.5]) {
      f.add(b, trim, lathe([[radius(y - .22) + .02, y - .24], [radius(y) + .17, y - .2], [radius(y) + .19, y], [radius(y) + .17, y + .2], [radius(y + .22) + .02, y + .24]], 40, 0, Math.PI))
      for (let i = 0; i <= 14; i++) {
        const a = i / 14 * Math.PI, r = radius(y) + .2
        f.add(b, s.iron, ball(.085, 8), { at: [Math.sin(a) * r, y, Math.cos(a) * r] })
      }
    }
    // Upright seams with bolts
    for (const a of [.62, 1.25, 1.9, 2.5]) for (let y = .9; y < 8.3; y += .42) {
      const r = radius(y)
      f.add(b, y % .84 < .42 ? trim : s.iron, box(.16, .4, .1, .03), { at: [Math.sin(a) * (r + .02), y, Math.cos(a) * (r + .02)], turn: [0, a, 0] })
    }
    // Portholes around the back and the outer side
    for (const [a, y] of [[1.57, 4.75], [2.2, 4.75], [1.57, 7.3], [2.25, 1.9], [.95, 7.35]] as const) {
      const r = radius(y) + .02, at: V = [Math.sin(a) * r, y, Math.cos(a) * r]
      f.add(b, trim, ring(.42, .11), { at, turn: [0, a, 0] }).add(b, s.window, rod(.38, .08), { at, turn: [Math.PI / 2, 0, -a] })
    }
    // The cut edge: bright brass where the saw went, with teeth marks that fit the other half
    const jag: V[] = []
    for (let i = 0; i <= 46; i++) {
      const y = .08 + i / 46 * 9.5, r = radius(y) - .05
      jag.push([0, y, r])
    }
    for (const z of [1, -1]) {
      f.add(b, s.brass, pipe(jag.map(([x, y, r]) => [x + .02, y, r * z] as V), .13, 6, 90))
      for (let i = 1; i < 30; i++) {
        const y = i / 30 * 9.3 + .15, r = radius(y)
        f.add(b, s.brass, box(.2, .17, .24, .02), { at: [i % 2 ? .08 : -.04, y, (r - .12) * z] })
      }
    }

    // The face: one eye and half a grin, on the front
    const a = .44, face = new Group()
    face.position.set(side * Math.sin(a) * (radius(6.5) - .05), 6.35, Math.cos(a) * (radius(6.5) - .05))
    face.rotation.set(-.1, side * a, 0)
    b.add(face)
    this.eye = lampEye(team ? '#4aa3e8' : '#e8803a')
    const glass = new Mesh(ball(1, 40), this.eye)
    glass.scale.set(1.18, 1.22, .55)
    glass.position.z = .12
    const ff = new Forge(side)
    ff.add(face, trim, ring(1.24, .24, Math.PI * 2, 48), { at: [0, 0, .12] }).add(face, s.iron, ring(1.46, .09), { at: [0, 0, 0] })
    for (let i = 0; i < 10; i++) ff.add(face, s.iron, ball(.1, 8), { at: [Math.cos(i / 10 * 6.28) * 1.26, Math.sin(i / 10 * 6.28) * 1.26, .34] })
    face.add(glass, this.brow)
    ff.add(this.brow, team ? s.copper : s.iron, box(2.7, .5, .55, .16), { at: [0, 0, 0] }).add(this.brow, trim, ball(.14, 8), { at: [-1, 0, .28] }).add(this.brow, trim, ball(.14, 8), { at: [1, 0, .28] })
    ff.weld()
    this.brow.position.set(0, 1.35, .55)
    this.teeth = lamp('#ffb04a', 1.2)
    for (let i = 0; i < 4; i++) {
      const t = .14 + i * .25, y = 3.92 + i * i * .07, r = radius(y) + .1
      const at: V = [Math.sin(t) * r, y, Math.cos(t) * r]
      f.add(b, s.ivory, box(.9, .98, .3, .12), { at, turn: [-.06, t, i * .1] }).add(b, this.teeth, box(1.1, 1.22, .16, .1), { at: [at[0] * .975, at[1], at[2] * .975], turn: [-.06, t, i * .1] })
    }
    f.add(b, trim, pipe([0, .25, .5, .78, 1.05].map((t, i) => [Math.sin(t) * (radius(4.5) + .15), [4.55, 4.56, 4.66, 4.98, 5.4][i]!, Math.cos(t) * (radius(4.5) + .15)] as V), .12))
    f.add(b, trim, pipe([0, .25, .5, .78, 1.05].map((t, i) => [Math.sin(t) * (radius(3.6) + .2), [3.3, 3.34, 3.5, 3.9, 5.4][i]!, Math.cos(t) * (radius(3.6) + .2)] as V), .12))

    // The gun on the shoulder
    this.gun.position.set(side * 1.75, 9.55, .1)
    b.add(this.gun)
    f.add(this.gun, s.iron, rod(1.15, .5, .95, 28), { at: [0, -.35, 0] }).add(this.gun, trim, ring(1.1, .1), { at: [0, -.14, 0], turn: [Math.PI / 2, 0, 0] })
    for (const x of [-.95, .95]) f.add(this.gun, coat, box(.28, 1.9, 1.7, .12), { at: [x, .55, 0] }).add(this.gun, trim, rod(.36, .2), { at: [x * 1.2, .95, 0], turn: [0, 0, Math.PI / 2] })
    this.barrel.position.set(0, .95, 0)
    this.gun.add(this.barrel)
    const tube = lathe([[0, -1.9], [.55, -1.9], [.86, -1.6], [.9, -1.2], [.84, .3], [.72, 2.2], [.68, 3.4], [.9, 3.7], [.98, 4], [.86, 4.3], [.6, 4.3], [.56, 3.6], [.56, 1]], 40)
    f.add(this.barrel, s.iron, tube, { turn: [Math.PI / 2, 0, 0] })
    for (const z of [-1.35, .1, 1.6, 2.9]) f.add(this.barrel, trim, ring(.84 - z * .035, .11), { at: [0, 0, z] })
    // The chamber: a lantern that shows what is loaded
    this.chamber = lamp('#ffffff', 2.6)
    for (const x of [-.62, .62]) f.add(this.barrel, this.chamber, pill(.26, 1), { at: [x * 1.12, .42, -.55], turn: [Math.PI / 2, 0, 0] }).add(this.barrel, trim, ring(.3, .06), { at: [x * 1.12, .42, .1] }).add(this.barrel, trim, ring(.3, .06), { at: [x * 1.12, .42, -1.2] })
    f.add(this.barrel, this.chamber, ring(.99, .09), { at: [0, 0, 4.02] })
    this.muzzleGlow = this.chamber
    this.muzzle.position.set(0, 0, 4.4)
    this.barrel.add(this.muzzle)

    // The arm that holds the shield: Kip's oven mitt, Russet's spare pot lid
    const arm = new Group()
    arm.position.set(side * 2.9, 5.2, 2.2)
    b.add(arm)
    arm.add(this.lid)
    f.add(arm, s.iron, ball(.62, 20)).add(arm, trim, ring(.62, .1), { turn: [0, Math.PI / 2, 0] })
    const plate = lathe([[0, .55], [.5, .52], [1.5, .35], [2.35, .02], [2.55, -.1], [2.6, -.02], [2.45, .12], [1.5, .48], [.5, .66], [0, .7]], 48)
    f.add(this.lid, s.iron, pipe([[0, 0, 0], [.1, .1, 1], [-.5, .1, 2.2]], .3, 10)).add(this.lid, team ? s.copper : s.tin, plate, { at: [-1.1, 0, 2.2], turn: [Math.PI / 2, 0, 0] })
      .add(this.lid, coat, ring(2.1, .13), { at: [-1.1, 0, 2.42], turn: [0, 0, 0] }).add(this.lid, trim, ball(.34, 16), { at: [-1.1, 0, 2.95] })
    const edge = glow(TONES[0], 1.5)
    f.add(this.lid, edge, ring(2.58, .1), { at: [-1.1, 0, 2.14] })
    if (!team) {
      // The red mitt, as big as a shed
      f.add(this.lid, s.mitt, ball(.8, 20), { at: [-.5, .1, 1.9], size: [1, 1.15, .7] }).add(this.lid, s.mitt, pill(.26, .5), { at: [-.05, .75, 1.95], turn: [0, 0, -.5] })
    }

    // On the roof: Russet's tall stack with its whistling lid, Kip's three stubby pipes and a claw
    const roof = (x: number, y: number, z: number) => {
      const g = new Group()
      g.position.set(side * x, y, z)
      b.add(g)
      this.stacks.push(g)
      return g
    }
    if (team) {
      f.add(b, s.copper, lathe([[.62, 0], [.66, .3], [.5, .7], [.46, 4.6], [.62, 4.9], [.66, 5.2], [.5, 5.25], [.4, 4.9], [.38, 1]], 32), { at: [2.1, 7.9, -1.9] })
      for (const y of [9.2, 10.6, 12]) f.add(b, s.brass, ring(.52, .08), { at: [2.1, y, -1.9], turn: [Math.PI / 2, 0, 0] })
      this.cap.position.set(side * 2.1, 13.3, -1.9)
      b.add(this.cap)
      f.add(this.cap, s.copper, lathe([[.78, 0], [.8, .08], [.66, .24], [.34, .46], [0, .52]], 32)).add(this.cap, s.brass, ball(.17, 12), { at: [0, .66, 0] })
      roof(2.1, 13.4, -1.9)
      // Everything has a label.
      f.add(b, s.iron, pipe([[.9, 9.4, -1.4], [.9, 11.4, -1.4]], .05)).add(b, s.iron, pipe([[.5, 11.2, -1.4], [1.3, 11.2, -1.4]], .04)).add(b, s.iron, pipe([[.6, 10.8, -1.4], [1.2, 10.8, -1.4]], .04))
    } else {
      for (const [x, z, h, t] of [[2.4, -1.7, 2.6, .25], [1.5, -2.2, 2, .12], [3, -.9, 1.6, .5]] as const) {
        f.add(b, s.iron, lathe([[.34, 0], [.34, h], [.48, h + .15], [.48, h + .35], [.34, h + .35], [.28, h]], 24), { at: [x, 7.9, z], turn: [0, 0, -t] }).add(b, s.mitt, ring(.37, .09), { at: [x + h * .7 * t, 7.9 + h * .7, z], turn: [Math.PI / 2, t, 0] })
        roof(x + h * t, 8.2 + h, z)
      }
      // The claw waves when Kip is happy.
      this.claw.position.set(side * 3.9, 5.3, -.6)
      b.add(this.claw)
      f.add(this.claw, s.iron, ball(.55, 18)).add(this.claw, coat, pipe([[0, 0, 0], [1.2, -.3, .3], [1.9, .7, .8]], .3, 12)).add(this.claw, s.mitt, ball(.62, 18), { at: [1.95, 1, .85], size: [1, 1.1, .8] })
      for (const t of [-.5, 0, .5]) f.add(this.claw, s.mitt, pill(.19, .55), { at: [1.95 + t * .75, 1.75 - Math.abs(t) * .3, .95], turn: [0, 0, -t] })
      f.add(this.claw, s.mitt, pill(.19, .4), { at: [1.3, 1.15, 1.2], turn: [0, 0, .9] })
    }
    // Small life: a washing line, a bucket, a flag
    f.add(b, s.pole, rod(.06, 3, .05, 8), { at: [.6, 10.9, -2.2] })
    const flag = new Group()
    flag.position.set(side * .6, 12.1, -2.2)
    b.add(flag)
    f.add(flag, coat === s.red ? s.mitt : s.quilt, box(.05, .8, 1.3, .02), { at: [0, 0, -.7] })

    // The sawn side: three decks that you see when the patches are gone
    const inner = new Forge(side), core = this.guts, back = lamp('#ff9a4a', 1.2)
    // A lit back wall that stays inside the curve of the hull
    const disc = lathe(slice(.3, 9.3, 0).map(([r, y]) => [Math.max(0, Math.sqrt(Math.max(0, r * r - 6.6)) - .25), y] as [number, number]), 24, 0, Math.PI)
    inner.add(core, back, disc, { size: [.12, 1, 1], at: [2.3, 0, 0] })
    for (const y of FLOORS) {
      const r = radius(y) - .28
      for (let z = -r; z < r; z += .62) inner.add(core, s.plankX, box(2.2, .16, .58, .03), { at: [1.25, y - .1, z + .3] })
    }
    inner.add(core, s.iron, rod(.9, 1.7, .8, 24), { at: [1.4, 2, -1.7] }).add(core, s.ember, rod(.42, .1), { at: [.55, 1.85, -1.7], turn: [0, 0, Math.PI / 2] }).add(core, s.copper, pipe([[1.4, 2.8, -1.7], [1.6, 5, -1.9], [1.5, 8.6, -1.5]], .2))
    inner.add(core, s.iron, rod(.55, 2.2, .7), { at: [1.3, 4.9, 1.4], turn: [Math.PI / 2, 0, 0] }).add(core, trim, ring(.62, .1), { at: [1.3, 4.9, .5] })
    for (const [i, tone] of [0, 1, 2].entries()) inner.add(core, glow(TONES[tone]!, 1.4), ball(.28, 12), { at: [1.5, 4.4, -2.9 + i * .7] })
    for (let i = 0; i < 12; i++) inner.add(core, s.rope, rod(.05, .9, .05, 6), { at: [.55, 1.4 + i * .48, .0], turn: [Math.PI / 2, 0, 0] })
    for (const z of [-.45, .45]) inner.add(core, s.pole, rod(.07, 6, .07, 8), { at: [.55, 4, z] })
    for (const y of [3.4, 6.1, 8.7]) inner.add(core, s.window, ball(.15, 10), { at: [.7, y, 1.5] }).add(core, s.window, ball(.15, 10), { at: [.7, y, -1.3] })
    inner.weld()
    this.rider = new Potato({ seed: team + 2, tone: team ? '#a9614a' : '#d3a15e', kit: team ? '#2f7fd6' : '#e4412f', iris: team ? '#3a6a9a' : '#4a7a3a', gear: 'none', detail: 24 })
    dress(this.rider, team)
    this.rider.scale.setScalar(.62)
    core.add(this.rider)
    // Six patches: each covers a piece of the cut and comes off when you get hit.
    this.patchUp(side)

    // The good leg, and the telegraph pole that Grandpa never saw
    f.add(b, s.iron, ball(.95, 24), { at: [2.35, .35, 0] }).add(b, trim, ring(.95, .13), { at: [2.35, .35, 0], turn: [0, Math.PI / 2, 0] })
    {
      const { thigh, shin, foot } = this
      f.add(thigh, s.iron, rod(.42, 3, .5, 20), { at: [0, -1.5, 0] }).add(thigh, coat, lathe([[.5, -2.3], [.78, -2], [.82, -.9], [.6, -.5]], 28)).add(thigh, trim, ring(.8, .09), { at: [0, -1.1, 0], turn: [Math.PI / 2, 0, 0] })
        .add(thigh, trim, ball(.74, 24), { at: [0, -3.1, 0] }).add(thigh, s.iron, rod(.3, 1.7), { at: [0, -3.1, 0], turn: [0, 0, Math.PI / 2] })
      f.add(shin, s.iron, rod(.36, 2.9, .44, 20), { at: [0, -1.5, 0] }).add(shin, s.brass, rod(.14, 2.5), { at: [.42, -1.4, .2] }).add(shin, s.brass, rod(.14, 2.5), { at: [-.42, -1.4, .2] }).add(shin, coat, lathe([[.5, -2.6], [.66, -2.3], [.6, -1.5], [.42, -1.2]], 24))
      f.add(foot, coat, box(1.9, .85, 2.9, .34), { at: [0, .62, .35] }).add(foot, s.rubber, box(2.05, .3, 3.1, .1), { at: [0, .15, .35] }).add(foot, trim, box(1.7, .5, .6, .2), { at: [0, .55, 1.75] }).add(foot, s.iron, ball(.5, 18), { at: [0, 1.15, -.25] })
    }
    const c = this.crutch
    f.add(c, s.pole, rod(.34, 6.6, .3, 14), { at: [0, -3, 0] }).add(c, s.pole, box(1.9, .22, .26, .04), { at: [0, -1.5, .3] }).add(c, s.pole, box(1.3, .2, .24, .04), { at: [0, -2.15, .3] })
    for (const x of [-.75, -.3, .3, .75]) f.add(c, s.ivory, lathe([[0, 0], [.1, 0], [.13, .1], [.08, .16], [.12, .24], [0, .3]], 12), { at: [x, -1.4, .3] })
    for (const y of [-.2, -.42, -.66, -4.9, -5.1, -5.3]) f.add(c, s.tape, ring(.36, .12), { at: [0, y, 0], turn: [Math.PI / 2 + (y * 7 % 1) * .2, .1, 0] })
    this.wheel.position.set(0, -6.1, 0)
    c.add(this.wheel)
    f.add(this.wheel, s.pole, ring(.98, .13, Math.PI * 2, 32), { turn: [0, Math.PI / 2, 0] }).add(this.wheel, s.iron, ring(1.1, .06, Math.PI * 2, 32), { turn: [0, Math.PI / 2, 0] }).add(this.wheel, s.iron, rod(.2, .7), { turn: [0, 0, Math.PI / 2] })
    for (let i = 0; i < 8; i++) f.add(this.wheel, s.pole, rod(.055, 1, .055, 8), { at: [0, Math.cos(i * .785) * .48, Math.sin(i * .785) * .48], turn: [i * .785, 0, 0] })
    f.weld()

    // Words on the machine
    const words = (text: string | string[], at: V, turn: number, size: number, options = {}) => {
      const o = sign(text, options)
      o.scale.setScalar(size)
      o.position.set(...at)
      o.rotation.y = turn
      b.add(o)
      return o
    }
    const r = radius(7.3)
    words(team ? 'UNIT 1-B' : 'KIP', [side * (r - .1), 7.9, .4], side * Math.PI / 2, 1.1, { tone: '#fff0d0', font: team ? '700 92px "Sofia Sans Condensed", sans-serif' : '900 120px "Dela Gothic One", Impact, sans-serif', tilt: team ? 0 : -.08 })
    this.seam.position.set(0, 4.8, 0)
    b.add(this.seam)
    this.body.position.y = KEEL
  }

  private patchUp(side: 1 | -1) {
    const s = inks(), f = new Forge(side)
    const spots: [y: number, z: number, w: number, h: number][] = [[7.85, -1.25, 2.9, 2.5], [7.85, 1.3, 2.7, 2.5], [4.95, -1.95, 3.9, 2.9], [4.95, 1.95, 3.9, 2.9], [1.95, -1.6, 3.4, 2.7], [1.95, 1.7, 3.5, 2.7]]
    spots.forEach(([y, z, w, h], i) => {
      const bone = new Group()
      bone.position.set(side * -.12, y, z)
      this.frame.add(bone)
      this.patches.push({ bone })
      const kind = (i * 5 + this.team * 2) % 4, inside = (py: number, pz: number) => Math.abs(z + pz) < radius(y + py) - .02
      if (kind === 0 || kind === 2) {
        // Planks, no two alike
        const n = Math.round(w / .58)
        for (let k = 0; k < n; k++) {
          const pz = (k - (n - 1) / 2) * .58
          let top = h / 2 + (k * 37 % 5) * .05, low = -h / 2 - (k * 53 % 4) * .06
          while (top > low + .3 && !inside(top, pz)) top -= .12
          while (top > low + .3 && !inside(low, pz)) low += .12
          if (top - low < .5) continue
          f.add(bone, kind ? s.plank : s.pole, box(.17, top - low, .53, .04), { at: [-.05 - (k % 2) * .05, (top + low) / 2, pz], turn: [(k * 29 % 7 - 3) * .012, 0, 0] })
          for (const e of [top - .2, low + .2]) f.add(bone, s.iron, ball(.055, 6), { at: [-.18 - (k % 2) * .05, e, pz] })
        }
        f.add(bone, s.plank, box(.14, .34, w * .82, .04), { at: [-.24, h * .18, 0], turn: [.1 * (i % 2 ? 1 : -1), 0, 0] }).add(bone, s.plank, box(.14, .34, w * .8, .04), { at: [-.24, -h * .22, 0], turn: [-.07, 0, 0] })
      } else if (kind === 1) {
        // Corrugated tin with a tyre patch
        const n = Math.round(w / .2)
        for (let k = 0; k < n; k++) {
          const pz = (k - (n - 1) / 2) * .2
          let top = h / 2, low = -h / 2
          while (top > low + .3 && !inside(top, pz)) top -= .1
          while (top > low + .3 && !inside(low, pz)) low += .1
          if (top - low > .4) f.add(bone, s.tin, rod(.115, top - low, .115, 8), { at: [-.06, (top + low) / 2, pz] })
        }
        f.add(bone, s.rust, box(.1, 1, 1.2, .03), { at: [-.2, -.3, .3], turn: [.2, 0, 0] })
        rivets(f, bone, s.brass, [-.27, .1, -.15], [-.27, .15, .8], 4)
        rivets(f, bone, s.brass, [-.27, -.7, -.15], [-.27, -.65, .85], 4)
      } else {
        // Somebody's front door, and a quilt against the draught
        f.add(bone, this.team ? s.red : s.blue, box(.16, h * .94, w * .46, .06), { at: [-.08, 0, -w * .2] }).add(bone, s.cream, box(.1, h * .34, w * .32, .05), { at: [-.15, h * .2, -w * .2] }).add(bone, s.cream, box(.1, h * .3, w * .32, .05), { at: [-.15, -h * .22, -w * .2] }).add(bone, s.brass, ball(.11, 12), { at: [-.26, 0, -w * .03] })
        f.add(bone, s.quilt, box(.13, h * .8, w * .42, .05), { at: [-.05, -.1, w * .2], turn: [.03, 0, 0] })
        for (const [dy, dz] of [[.5, .1], [-.4, .3], [.1, .28]] as const) f.add(bone, dy > 0 ? s.mitt : s.paper, box(.06, .5, .5, .02), { at: [-.13, dy, w * dz], turn: [.1, 0, 0] })
      }
      // Rope around it all
      f.add(bone, s.rope, pipe([[-.3, h * .4, -w * .42], [-.34, -.1, 0], [-.3, -h * .36, w * .44]], .07, 7)).add(bone, s.rope, ball(.15, 10), { at: [-.36, -.1, 0] })
    })
    f.weld()
    const words = this.team ? ['PRIVATE.', 'KEEP OUT'] : ['NO', 'BIG BROTHERS']
    const o = sign(words, { wide: 512, high: 300, tone: this.team ? '#f4ead0' : '#c22a1a', ground: this.team ? '#234f86' : '', font: this.team ? '700 110px "Sofia Sans Condensed", sans-serif' : '900 92px "Dela Gothic One", Impact, sans-serif', tilt: this.team ? 0 : -.1, border: !!this.team })
    o.scale.setScalar(this.team ? .9 : 1.5)
    o.position.set(side * -.36, .15, 0)
    o.rotation.y = side * -Math.PI / 2
    this.patches[3]!.bone.add(o)
  }

  /** How many patches are still on, 0 to 6. The one that goes flies toward `out` in world space. */
  armour(left: number, tell?: (at: Vector3) => void) {
    const off = PATCHES - left, order = ORDER
    for (let i = this.gone; i < off; i++) {
      const p = this.patches[order[i]!]!
      if (p.fall) continue
      p.fall = { v: new Vector3(-this.side * (5 + i), 7, (i % 2 ? 2 : -2)), spin: new Vector3(3, 2 + i, 4), t: 0 }
      tell?.(p.bone.getWorldPosition(new Vector3()))
    }
    if (off < this.gone) for (let i = off; i < this.gone; i++) {
      const p = this.patches[order[i]!]!
      p.fall = undefined
      p.bone.visible = true
      const k = order[i]!, [y, z] = [[7.85, -1.25], [7.85, 1.3], [4.95, -1.95], [4.95, 1.95], [1.95, -1.6], [1.95, 1.7]][k]!
      p.bone.position.set(-this.side * .12, y!, z!)
      p.bone.rotation.set(0, 0, 0)
    }
    this.gone = off
  }
  /** A seat on top of the cannon, for a brother who has something to say */
  seat(p: Group) {
    this.gun.add(p)
  }
  get saddle() {
    return this.bolted.has('double') ? 3.15 : 1.72
  }
  /** Bolt on what it won, where everyone can see it. */
  bolt(part: Part) {
    if (this.bolted.has(part)) return
    const o = partModel(part, this.side), { side } = this, at: Record<Part, [Group, V, V, number]> = {
      double: [this.barrel, [0, 1.3, .6], [0, 0, 0], 1.15], springs: [this.foot, [0, 1.3, -.3], [0, 0, 0], .95], magnet: [this.lid, [side * -1.1, .2, 3.2], [0, 0, Math.PI], 1.1],
      pressure: [this.frame, [side * 3.3, 9.3, .2], [-.15, side * .5, 0], 1.25], belt: [this.frame, [side * 4.3, 7.4, -.6], [0, Math.PI / 2, side * -.35], 1.05], sprinkler: [this.frame, [side * 3.6, 8.3, -2], [0, 0, side * -.3], 1.1]
    }
    const [bone, place, turn, size] = at[part]
    o.position.set(...place)
    o.rotation.set(...turn)
    o.scale.setScalar(size)
    o.userData.born = this.clock
    bone.add(o)
    this.bolted.set(part, o)
  }
  /** The kick of its own gun */
  kick() {
    this.recoil = 1
    this.wobbleSpeed -= 1.6
  }
  /** A hit, from the front */
  hit(power = 1) {
    this.shake = Math.min(1.4, this.shake + power)
    this.wobbleSpeed -= 2.6 * power
    this.blink = 1
  }

  pose(dt: number, { walk = 0, jump = 0, shield = 0, aim = 1, loaded = [], wind = 0, hot, mood = 'brave', talk = 0, lean = 0, down = 0, look = [0, 0], whole, open = whole, rider }: WalkerPose) {
    this.clock += dt
    const t = this.clock, side = this.side, moving = clamp(Math.abs(walk), 0, 1)
    const before = this.phase
    this.phase += dt * walk * 1.15
    for (const [beat, x] of [[Math.PI / 2, 2.35], [Math.PI * 1.5, .7]] as const) if (moving && Math.floor((before + beat) / 6.283) !== Math.floor((this.phase + beat) / 6.283)) this.step?.(side * x, .6, x > 1 ? 1 : .6)
    this.recoil = Math.max(0, this.recoil - dt * 2.4)
    this.shake = Math.max(0, this.shake - dt * 1.9)
    this.wobbleSpeed += (-this.wobble * 30 - this.wobbleSpeed * 4.5) * dt
    this.wobble = clamp(this.wobble + this.wobbleSpeed * dt, -.5, .5)

    // The body limps: high on the good leg, low on the pole.
    const limp = whole ? .5 : 1, bob = Math.sin(this.phase) * .42 * moving * limp + Math.sin(t * 1.7) * .05, crouch = jump > 0 && jump < .12 ? jump / .12 : 0
    const up = jump > 0 ? Math.sin(clamp((jump - .1) / .9, 0, 1) * Math.PI) * 5.2 : 0
    this.body.position.y = lerp(KEEL + bob - crouch * 1.1 + up, 1.1, down)
    this.body.rotation.set(this.wobble + lean * .2 + wind * -.07 + (hot ? Math.sin(t * 40) * .006 : 0), 0, side * (Math.sin(this.phase) * .085 * moving * limp + Math.sin(t * 1.1) * .01 + down * -.16) + Math.sin(t * 61) * this.shake * .03)
    this.body.position.x = Math.sin(t * 47) * this.shake * .12

    // Legs
    const hip = new Vector3(side * 2.35, .35, 0).applyEuler(this.body.rotation).add(this.body.position), lift = Math.max(0, Math.cos(this.phase)) * moving, stride = Math.sin(this.phase) * 1.9 * moving
    const plant = (thigh: Group, shin: Group, foot: Group, x: number, z: number, y: number, from: Vector3) => {
      foot.position.set(x, y + up * .82 + (down ? .1 : 0), z + down * 2.6)
      foot.rotation.x = lift * .3 * moving + (up > .5 ? .5 : 0)
      const ankle = new Vector3(x, foot.position.y + 1.15, foot.position.z - .25), d = ankle.clone().sub(from), far = clamp(d.length(), .8, 6.05), bend = Math.sqrt(Math.max(0, 3.1 * 3.1 - far * far / 4))
      const fore = new Vector3(0, d.z, -d.y).normalize()
      const knee = from.clone().addScaledVector(d, .5).addScaledVector(fore.z < 0 ? fore.negate() : fore, bend)
      hang(thigh, from, knee)
      hang(shin, knee, ankle)
    }
    plant(this.thigh, this.shin, this.foot, side * 2.45, stride, lift * 1.1, hip)
    this.crutch.visible = !whole
    if (!whole) {
      const lift2 = Math.max(0, -Math.cos(this.phase)) * moving, root = new Vector3(side * .75, .5, -.2).applyEuler(this.body.rotation).add(this.body.position)
      const far = -Math.sin(this.phase) * 1.3 * moving
      hang(this.crutch, root, new Vector3(side * (.7 + down * 3), Math.max(1.1, root.y - 6.1) * (1 - down) + down * 1 + lift2 * .5, far - down * 4))
      this.wheel.rotation.x += walk * dt * 1.6
    }

    // Gun, shield and lid
    const pitch = [.16, -.02, -.2][Math.round(aim)] ?? 0
    this.gun.rotation.y = Math.sin(t * .7) * .02
    this.barrel.rotation.x = damp(this.barrel.rotation.x, pitch, 7, dt)
    this.barrel.position.z = -this.recoil * 1.5 - wind * .5 + Math.sin(t * 50) * wind * .04
    const show = loaded.join()
    if (show !== this.shown) {
      this.shown = show
      for (const o of this.shells) this.barrel.remove(o)
      this.shells = loaded.slice(0, 2).map((kind, i) => {
        const o = thing(kind)
        o.scale.setScalar(kind === STARCH ? 1.5 : 1.1)
        o.position.set(0, 1.25 + i * 1.15, -.5)
        o.rotation.x = Math.PI / 2
        this.barrel.add(o)
        return o
      })
      if (loaded.length) this.chamber.tint.value.set(TONES[loaded[0]!])
    }
    this.chamber.level.value = damp(this.chamber.level.value, loaded.length || wind ? .9 + wind * 2.6 + Math.sin(t * 5) * .12 : .02, 9, dt)
    for (const [i, o] of this.shells.entries()) o.position.y = 1.3 + i * 1.15 + Math.sin(t * 3 + i) * .06
    this.lid.rotation.set(lerp(1.25, 0, shield), side * lerp(.9, .12, shield), 0)
    this.lid.position.set(-side * shield * .9, shield * .25, shield * .6)
    if (this.team) {
      const puff = hot ? .5 + Math.abs(Math.sin(t * 17)) * .5 : .08 + Math.max(0, Math.sin(t * 2.3)) * .1
      this.cap.position.y = 13.35 + puff * .45
      this.cap.rotation.z = Math.sin(t * 13) * puff * .3
    } else this.claw.rotation.set(Math.sin(t * 1.3) * .1, 0, Math.sin(t * (mood === 'happy' ? 9 : 1.6)) * (mood === 'happy' ? .35 : .08))

    // The face acts along
    if ((this.nextBlink -= dt) < 0) {
      this.blink = 1
      this.nextBlink = 2 + (t * 7.3 % 1) * 3
    }
    this.blink = Math.max(0, this.blink - dt * 5)
    const LIDS: Record<Mood, [lid: number, slope: number, lift: number]> = { happy: [.05, 0, .25], brave: [.2, -.22, -.05], angry: [.34, -.5, -.3], scared: [0, .4, .35], sad: [.3, .45, .1], smug: [.48, -.12, 0], shock: [-.1, .1, .5], sleepy: [.66, .1, -.1] }
    const [lid, slope, raise] = LIDS[mood]
    this.eye.lid.value = damp(this.eye.lid.value, Math.max(lid, Math.sin(this.blink * Math.PI)), 16, dt)
    this.eye.slope.value = damp(this.eye.slope.value, slope * side, 9, dt)
    this.look = [damp(this.look[0]!, look[0], 6, dt), damp(this.look[1]!, look[1], 6, dt)]
    this.eye.look.value.set(this.look[0]!, this.look[1]!)
    this.eye.lit.value = damp(this.eye.lit.value, down > .5 ? .25 + Math.max(0, Math.sin(t * 9)) * .2 : 1, 5, dt)
    this.brow.rotation.z = damp(this.brow.rotation.z, slope * side * -.7, 9, dt)
    this.brow.position.y = damp(this.brow.position.y, 1.4 + raise * .5 - Math.max(0, lid) * .35, 9, dt)
    this.teeth.level.value = damp(this.teeth.level.value, .35 + (mood === 'happy' ? .7 : 0) + talk * (.5 + .5 * Math.sin(t * 21)) + wind * .8, 12, dt)

    for (const p of this.patches) if (p.fall) {
      const o = p.fall
      o.t += dt
      o.v.y -= 22 * dt
      p.bone.position.addScaledVector(o.v, dt)
      p.bone.rotation.x += o.spin.x * dt
      p.bone.rotation.y += o.spin.y * dt
      p.bone.rotation.z += o.spin.z * dt
      if (o.t > 2.2) p.bone.visible = false
    }
    this.patches.forEach((p, i) => {
      if (!p.fall) p.bone.visible = !open && ORDER.indexOf(i) >= this.gone
    })

    // The little driver
    this.rider.visible = !!rider
    if (rider) {
      const k = rider.y / DECKS[2] * 2, i = Math.min(1, Math.floor(k)), y = lerp(FLOORS[i]!, FLOORS[i + 1]!, k - i)
      this.rider.position.set(side * .75, y, lerp(-radius(y + .6) + .9, radius(y + .6) - .9, rider.x / WIDE))
      this.rider.rotation.y = rider.act ? side * -Math.PI / 2 : rider.face > 0 ? 0 : Math.PI
      this.rider.pose = rider.carry ? 'carry' : rider.act ? 'push' : 'free'
      this.rider.mood = mood
      this.rider.update(dt, { speed: rider.speed })
    }
  }
}

/** The brothers' own clothes: Kip's oven mitts, Russet's whistling kettle lid */
export function dress(p: Potato, team: number) {
  const s = inks(), f = new Forge()
  if (team) {
    const lid = new Group()
    f.add(lid, s.copper, lathe([[0, .38], [.3, .33], [.58, .16], [.76, -.05], [.84, -.04], [.84, .02], [.78, .06], [.62, .26], [.34, .44], [.12, .5], [0, .5]], 48)).add(lid, s.brass, ball(.1, 16), { at: [0, .6, 0] }).add(lid, s.brass, rod(.05, .14), { at: [0, .52, 0] })
      .add(lid, s.brass, rod(.06, .2, .04), { at: [.42, .44, 0], turn: [0, 0, -.4] }).add(lid, s.brass, ring(.8, .035), { turn: [Math.PI / 2, 0, 0] })
    lid.position.set(0, .7, -.02)
    lid.rotation.set(-.1, 0, .07)
    p.head.add(lid)
    // Reading glasses on a cord, and a pencil behind the ear he doesn't have
    f.add(p.head, s.brass, rod(.035, .5, .035, 8), { at: [.72, .36, .2], turn: [1.2, 0, .3] }).add(p.head, s.mitt, rod(.04, .09, .04, 8), { at: [.79, .28, -.02], turn: [1.2, 0, .3] })
    f.add(p.body, s.blue, lathe([[.66, -.78], [.79, -.55], [.83, -.34], [.8, -.3], [.74, -.5]], 48), { size: [1, 1, .97] }).add(p.body, s.brass, box(.2, .15, .06, .03), { at: [0, -.42, .79] })
  } else {
    const wrap = new Group()
    for (const [r, y, tip] of [[.72, -.5, .08], [.71, -.38, -.06]] as const) f.add(wrap, s.mitt, ring(r, .1, Math.PI * 2, 56), { at: [0, y, .01], turn: [Math.PI / 2 + tip, tip, 0], size: [1, .94, 1] })
    p.body.add(wrap)
    for (const hand of p.body.children.filter((o): o is Group => o instanceof Group && o !== wrap && o !== p.head && o !== p.grip && Math.abs(o.position.x) > .8)) f.add(hand, s.mitt, ball(.24, 20), { size: [1, 1.18, .74] }).add(hand, s.mitt, pill(.085, .13), { at: [hand.position.x > 0 ? -.2 : .2, .1, .06], turn: [0, 0, hand.position.x > 0 ? .8 : -.8] }).add(hand, s.cream, ring(.17, .06), { at: [0, -.2, 0], turn: [Math.PI / 2, 0, 0] })
    // A shock of sprouts
    for (const [x, z, t] of [[0, 0, 0], [.16, -.05, -.5], [-.15, .04, .45], [.03, -.16, -.1]] as const) f.add(p.head, s.pole, rod(.035, .34, .05, 8), { at: [x, 1.02, z], turn: [z * 2, 0, t] })
  }
  f.weld()
}
export { cog, cone }
