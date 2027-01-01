import { Group, MathUtils, Mesh, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu'
import { mix, positionGeometry, smoothstep } from 'three/tsl'
import { glow, ink, metal, paint } from '../spud/materials'
import { Potato } from '../spud/potato'
import { Forge, TONES, ball, box, cog, cone, inks, lamp, lampEye, lathe, pipe, ring, rivets, rod, sign, thing } from './forge'
import type { Shell, Thing } from './plan'

// Everything in the canyon that isn't yours: the county's machines, the practice dummies and Garnet.
const { damp, lerp, clamp } = MathUtils
type V = [number, number, number]

let set: ReturnType<typeof makeOffice> | undefined
/** Office colours: clean enamel, chrome and carbon paper */
const makeOffice = () => ({
  enamel: paint('#7f9a92', { scale: .22, wear: .25, rough: .26 }), pale: paint('#dfe3d6', { scale: .25, wear: .25, rough: .3 }), chrome: metal('#d9e0e6', { scale: .12, rough: .1, age: .1 }), steel: metal('#8b949c', { scale: .2, rough: .3, age: .35 }),
  hazard: (() => {
    const m = new MeshStandardNodeMaterial({ roughness: .5 }), p = positionGeometry
    m.colorNode = mix(ink('#1d1a18'), ink('#f2b01e'), smoothstep(.48, .52, p.x.add(p.y).add(p.z).mul(.55).fract())) as never
    return m
  })()
})
const office = () => set ??= makeOffice()
export function coolRig() {
  for (const m of Object.values(set ?? {})) m.dispose()
  set = undefined
}

export interface RigPose {
  /** Drawers that stand open, with the colour they want */
  drawers?: { deck: number; side: number; kind: Shell; open: number }[]
  /** Drawers broken so far in the whole fight, 0 to 12 */
  broken?: number
  wind?: { kind: Shell; k: number }
  talk?: number
  walk?: number
  /** Hold music: it sways and hums */
  music?: boolean
  /** Its vault is open and it is scared. */
  vault?: boolean
  /** 0 stands, 1 lies in pieces */
  fall?: number
  look?: [number, number]
}
/** Where the open drawers are, from the middle of its feet */
export const DRAWER_AT = (deck: number, side: number): V => [side ? 3.5 : -3.5, 13.2 + deck * 5.3, 5]

/** The Appraiser: a filing cabinet as high as a church, with crane legs and very good manners. It faces +z. */
export class Appraiser extends Group {
  readonly body = new Group()
  private head = new Group()
  private drawers: { o: Group; glow: ReturnType<typeof lamp>; out: number; smashed: number; home: Vector3 }[] = []
  private eyes
  private lids = new Group()
  private mouth = new Group(); private mouthGlow
  private hands = [new Group(), new Group()]
  private stampArm = new Group(); private stapleArm = new Group(); private jaw = new Group(); private pad
  private legs: { top: Group; low: Group; foot: Group; x: number; z: number }[] = []
  private vault; private vaultDoor = new Group()
  private shell?: { kind: Thing; o: Group }
  private clock = 0; private phase = 0; private shake = 0; private sway = 0; private speed = 0
  readonly muzzle = new Group()
  readonly cab = new Group()
  readonly garnet: Potato
  step?: (x: number, z: number, power: number) => void

  constructor() {
    super()
    const s = inks(), o = office(), f = new Forge(), b = this.body
    this.add(b)
    // Cabinet: rounded enamel, chrome corners
    f.add(b, o.enamel, box(15, 18.6, 9.4, .7), { at: [0, 18.6, -.6] }).add(b, o.pale, box(13.9, 17.2, .5, .2), { at: [0, 18.4, 4.1] })
    for (const x of [-7.3, 7.3]) for (const z of [-5, 3.8]) f.add(b, o.chrome, rod(.42, 18.8, .42, 16), { at: [x, 18.6, z] })
    for (const y of [9.3, 28]) f.add(b, o.chrome, box(15.5, .6, 9.9, .25), { at: [0, y, -.6] })
    rivets(f, b, o.chrome, [-7.2, 9.3, 4.4], [7.2, 9.3, 4.4], 18, .14)
    rivets(f, b, o.chrome, [-7.2, 28, 4.4], [7.2, 28, 4.4], 18, .14)
    f.add(b, o.hazard, box(15.2, 1.1, 9.6, .1), { at: [0, 8.4, -.6] })
    f.add(b, s.dark, box(.7, 16.6, .3, .05), { at: [0, 18.5, 4.35] })
    // Six drawers in two columns
    for (const side of [0, 1]) for (const deck of [0, 1, 2]) {
      const g = new Group(), x = DRAWER_AT(deck, side)[0], y = DRAWER_AT(deck, side)[1], light = lamp('#ffffff', 2.4), home = new Vector3(x, y, 4.5)
      g.position.copy(home)
      b.add(g)
      f.add(b, s.dark, box(6, 4.7, .3, .1), { at: [x, y, 4.28] })
      f.add(g, o.enamel, box(6.2, 4.8, .7, .25), { at: [0, 0, .2] }).add(g, o.chrome, box(2.6, 1, .25, .08), { at: [0, .9, .62] }).add(g, s.paper, box(2.2, .68, .1, .03), { at: [0, .9, .73] })
      f.add(g, o.chrome, pipe([[-1.2, -.5, .5], [-1, -.72, 1.15], [1, -.72, 1.15], [1.2, -.5, .5]], .17, 10, 20))
      f.add(g, light, box(6.4, .22, .3, .08), { at: [0, 2.45, .2] }).add(g, light, box(6.4, .22, .3, .08), { at: [0, -2.45, .2] }).add(g, light, box(.22, 4.9, .3, .08), { at: [-3.15, 0, .2] }).add(g, light, box(.22, 4.9, .3, .08), { at: [3.15, 0, .2] })
      // The tray behind it, full of other people's papers
      f.add(g, o.steel, box(5.6, .2, 5.4, .05), { at: [0, -2, -2.6] }).add(g, o.steel, box(.2, 3, 5.4, .05), { at: [-2.8, -.6, -2.6] }).add(g, o.steel, box(.2, 3, 5.4, .05), { at: [2.8, -.6, -2.6] })
      for (let i = 0; i < 9; i++) f.add(g, i % 4 === 2 ? s.red : i % 3 ? s.paper : s.ivory, box(5, 3.1 + (i * 7 % 3) * .22, .2, .03), { at: [0, -.4, -.6 - i * .52], turn: [(i * 13 % 5 - 2) * .05, 0, 0] })
      f.add(g, light, box(5.2, .1, 4.6, .03), { at: [0, -1.8, -2.5] })
      this.drawers.push({ o: g, glow: light, out: 0, smashed: 0, home })
      const label = sign(['DEBTS', 'FEES', 'FINES', 'LIENS', 'FORMS', 'SORRY'][side * 3 + deck]!, { wide: 360, high: 110, ground: '#f4efe2', tone: '#2a2f33', font: '800 84px "Sofia Sans Condensed", sans-serif', wear: .1 })
      label.scale.setScalar(.66)
      label.position.set(0, .9, .8)
      g.add(label)
    }
    // The vault between the columns, closed until the end
    this.vault = lamp('#ffdf9a', 3)
    this.vaultDoor.position.set(0, 18.4, 5.8)
    b.add(this.vaultDoor)
    f.add(this.vaultDoor, o.chrome, rod(2.1, .7, 1.9, 40), { turn: [Math.PI / 2, 0, 0] }).add(this.vaultDoor, s.brass, ring(1.5, .16), { at: [0, 0, .4] }).add(this.vaultDoor, s.red, cog(1, .3, 8), { at: [0, 0, .5] })
    for (let i = 0; i < 8; i++) f.add(this.vaultDoor, s.iron, ball(.17, 10), { at: [Math.cos(i * .785) * 1.8, Math.sin(i * .785) * 1.8, .36] })
    f.add(b, o.chrome, ring(2.05, .3), { at: [0, 18.4, 5.45] }).add(b, this.vault, rod(2, .6), { at: [0, 18.4, 5.3], turn: [Math.PI / 2, 0, 0] })

    // The head: a desk intercom with spectacles, and a wall clock for a hat
    this.head.position.set(0, 28.6, .6)
    b.add(this.head)
    const h = this.head
    f.add(h, o.chrome, rod(2.1, 1.6, 1.7), { at: [0, .4, -.6] }).add(h, o.pale, box(10.4, 6.2, 6, .8), { at: [0, 4, -.8] }).add(h, o.chrome, box(10.9, .5, 6.4, .2), { at: [0, 1, -.8] }).add(h, o.chrome, box(10.9, .5, 6.4, .2), { at: [0, 7, -.8] })
    this.eyes = lampEye('#3fae9a')
    for (const x of [-2.5, 2.5]) {
      const glass = new Mesh(ball(1, 36), this.eyes)
      glass.scale.set(1.35, 1.35, .6)
      glass.position.set(x, 5, 2.2)
      h.add(glass)
      f.add(h, o.chrome, ring(1.6, .2), { at: [x, 4.9, 2.55] }).add(h, s.iron, ring(1.5, .14), { at: [x, 5, 2.2] })
      // Brows like paper clips
      f.add(this.lids, o.chrome, pipe([[x - 1.3, 0, 0], [x + 1.3, 0, 0], [x + 1.35, .35, 0], [x - 1.1, .35, 0]], .11, 8, 30), {})
    }
    this.lids.position.set(0, 7.1, 3)
    h.add(this.lids)
    f.add(h, o.chrome, pipe([[-.95, 5, 2.7], [0, 5.35, 2.85], [.95, 5, 2.7]], .15, 8, 16))
    // A horn for a mouth
    this.mouth.position.set(0, 2.3, 2.1)
    h.add(this.mouth)
    f.add(this.mouth, s.brass, lathe([[.3, -1.4], [.42, -.4], [.8, .6], [1.5, 1.35], [1.9, 1.6], [1.96, 1.7], [1.8, 1.66], [1.3, 1.3], [.6, .5], [.2, -.4]], 44), { turn: [Math.PI / 2, 0, 0] })
    this.mouthGlow = lamp('#fff1d0', 2.6)
    f.add(this.mouth, this.mouthGlow, ring(1.88, .12), { at: [0, 0, 1.72] }).add(this.mouth, this.mouthGlow, rod(.5, .1), { at: [0, 0, .4], turn: [Math.PI / 2, 0, 0] })
    this.muzzle.position.set(0, 0, 2.6)
    this.mouth.add(this.muzzle)
    // Antennas, a pencil behind the ear, an in-tray
    for (const x of [-4.4, 4.4]) f.add(h, o.steel, rod(.08, 4.4, .05, 8), { at: [x, 9, -2], turn: [0, 0, -x * .05] }).add(h, s.red, ball(.28, 12), { at: [x * 1.05, 11.2, -2] })
    f.add(h, s.brass, rod(.28, 5, .28, 6), { at: [5.6, 5.4, -.4], turn: [1.3, 0, 0] }).add(h, s.ivory, cone(.28, .8, 6), { at: [5.6, 6.15, 2.35], turn: [1.3, 0, 0] }).add(h, s.mitt, rod(.3, .5), { at: [5.6, 4.7, -2.9], turn: [1.3, 0, 0] })
    const dial = new Group()
    dial.position.set(0, 10.2, .4)
    h.add(dial)
    f.add(dial, o.chrome, lathe([[0, -.5], [3.1, -.5], [3.3, 0], [3.1, .5], [2.8, .55], [2.75, .35], [0, .35]], 56), { turn: [Math.PI / 2, 0, 0] }).add(dial, s.paper, rod(2.75, .1, 2.75, 44), { at: [0, 0, .36], turn: [Math.PI / 2, 0, 0] }).add(h, o.chrome, rod(.8, 1, 1.2), { at: [0, 7.4, .4] })
    for (let i = 0; i < 12; i++) f.add(dial, i === 5 ? s.red : s.iron, box(i % 3 ? .16 : .28, i % 3 ? .4 : .62, .08, .02), { at: [Math.sin(i * .5236) * 2.25, Math.cos(i * .5236) * 2.25, .44], turn: [0, 0, -i * .5236] })
    f.add(this.hands[0]!, s.iron, box(.3, 1.5, .1, .05), { at: [0, .6, .5] }).add(this.hands[1]!, s.iron, box(.2, 2.2, .1, .04), { at: [0, .95, .58] }).add(dial, s.red, ball(.24, 14), { at: [0, 0, .55] })
    dial.add(...this.hands)

    // The cab at the back, where somebody has been sitting all this time
    this.cab.position.set(0, 29, -6.2)
    b.add(this.cab)
    f.add(this.cab, o.hazard, box(5, .5, 4, .1), {}).add(this.cab, o.pale, box(5, .4, 4, .1), { at: [0, 4.4, 0] })
    for (const x of [-2.3, 2.3]) for (const z of [-1.8, 1.8]) f.add(this.cab, o.steel, rod(.12, 4.2), { at: [x, 2.2, z] })
    f.add(this.cab, s.rubber, box(1.8, .5, 1.6, .15), { at: [0, .7, 0] })
    this.garnet = new Potato({ seed: 11, tone: '#b4532c', kit: '#3f5f4a', iris: '#6a4a2a', gear: 'none', shape: { size: [.7, 1.12, .64], pear: .25, lumps: .22 } })
    dressGarnet(this.garnet)
    this.garnet.scale.setScalar(1.3)
    this.garnet.position.set(0, .9, .1)
    this.garnet.rotation.y = Math.PI
    this.garnet.visible = false
    this.cab.add(this.garnet)

    // Arms: the rubber stamp and the stapler
    const arm = (g: Group, x: number) => {
      g.position.set(x, 24.6, 0)
      b.add(g)
      f.add(g, o.chrome, ball(1.25, 28)).add(g, o.steel, rod(.55, 6.4, .7), { at: [Math.sign(x) * 1.4, -2.6, 1], turn: [-.3, 0, Math.sign(x) * .42] }).add(g, o.chrome, ball(.95, 24), { at: [Math.sign(x) * 2.9, -5.6, 2] }).add(g, o.steel, rod(.42, 6, .55), { at: [Math.sign(x) * 2.9, -6.6, 4.8], turn: [1.25, 0, 0] })
      for (const k of [-.4, .4]) f.add(g, s.brass, rod(.14, 5.4), { at: [Math.sign(x) * 2.9 + k, -6.2, 4.9], turn: [1.25, 0, 0] })
    }
    arm(this.stampArm, 8.2)
    arm(this.stapleArm, -8.2)
    this.pad = lamp('#ff3a2a', 1.8)
    f.add(this.stampArm, s.pole, lathe([[0, 0], [.9, .1], [1.1, .9], [.6, 1.6], [.5, 2.6], [1.4, 3.2], [1.4, 3.5], [0, 3.5]], 32), { at: [2.9, -4.4, 8], turn: [Math.PI, 0, 0] }).add(this.stampArm, s.red, box(4.6, 1, 3, .2), { at: [2.9, -8.3, 8] }).add(this.stampArm, this.pad, box(4.3, .3, 2.7, .1), { at: [2.9, -8.95, 8] })
    f.add(this.stapleArm, s.red, box(1.7, 1.1, 5.4, .3), { at: [-2.9, -8.5, 9] }).add(this.stapleArm, o.chrome, box(1.3, .3, 5.6, .1), { at: [-2.9, -9.15, 9.1] })
    this.jaw.position.set(-2.9, -7.6, 6.4)
    this.stapleArm.add(this.jaw)
    f.add(this.jaw, s.red, box(1.8, 1, 5.8, .4), { at: [0, .6, 2.7] }).add(this.jaw, o.chrome, box(1.4, .3, 5.6, .1), { at: [0, .1, 2.7] })

    // Crane legs
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const leg = { top: new Group(), low: new Group(), foot: new Group(), x: x * 6.4, z: z * 3.4 - .6 }
      this.add(leg.top, leg.low, leg.foot)
      const lattice = (g: Group, long: number, w: number) => {
        for (const i of [-1, 1]) for (const j of [-1, 1]) f.add(g, o.hazard, box(.24, long, .24, .04), { at: [i * w, -long / 2, j * w] })
        for (let y = 0; y < long - .6; y += 1.1) f.add(g, o.steel, box(.1, 1.5, .1, .02), { at: [0, -y - .6, w], turn: [0, 0, .85] }).add(g, o.steel, box(.1, 1.5, .1, .02), { at: [0, -y - .6, -w], turn: [0, 0, -.85] }).add(g, o.steel, box(.1, 1.5, .1, .02), { at: [w, -y - .6, 0], turn: [.85, 0, 0] })
      }
      lattice(leg.top, 6, .62)
      lattice(leg.low, 6, .5)
      f.add(leg.low, o.chrome, ball(1, 24)).add(leg.low, s.brass, rod(.5, 2.4), { turn: [0, 0, Math.PI / 2] })
      f.add(leg.foot, o.chrome, lathe([[0, 1.5], [.7, 1.4], [1, .9], [2, .5], [2.1, .1], [2, 0], [0, 0]], 36)).add(leg.foot, o.hazard, ring(2.05, .16), { at: [0, .28, 0], turn: [Math.PI / 2, 0, 0] })
      this.legs.push(leg)
    }
    f.weld()
    const crest = sign(['COUNTY OFFICE', 'of sorry, but no'], { wide: 900, high: 240, tone: '#26423c', font: '800 104px "Sofia Sans Condensed", sans-serif', wear: .25 })
    crest.scale.setScalar(1.3)
    crest.position.set(0, 27.3, 5.2)
    b.add(crest)
  }

  hit(power = 1) {
    this.shake = Math.min(1.5, this.shake + power)
    this.speed -= power * 1.6
  }
  /** A drawer bursts. */
  smash(deck: number, side: number) {
    this.drawers[side * 3 + deck]!.smashed = 1
    this.hit(1.2)
  }
  /** Close every drawer again for the next round. */
  tidy() {
    for (const d of this.drawers) d.smashed = 0
  }

  pose(dt: number, { drawers = [], broken = 0, wind, talk = 0, walk = 0, music, vault, fall = 0, look = [0, 0] }: RigPose) {
    const t = this.clock += dt, s = Math.sin, c = Math.cos
    const before = this.phase
    this.phase += dt * walk * .9
    this.shake = Math.max(0, this.shake - dt * 1.7)
    this.speed += (-this.sway * 22 - this.speed * 3.4) * dt
    this.sway = clamp(this.sway + this.speed * dt, -.4, .4)
    const moving = clamp(Math.abs(walk), 0, 1), bob = Math.abs(s(this.phase)) * moving * .8
    this.body.position.set(s(t * 53) * this.shake * .18, bob + s(t * 1.2) * .16 - fall * 9 + (music ? Math.abs(s(t * 3.2)) * .35 : 0), 0)
    this.body.rotation.set(this.sway * -.5 + fall * .42, 0, s(this.phase) * .035 * moving + (music ? s(t * 1.6) * .035 : 0) + s(t * 47) * this.shake * .012 + fall * .2)
    this.head.rotation.set(-this.sway * .5 + s(t * 1.7) * .02 + (wind?.kind === 1 ? -.32 * wind.k : 0), look[0] * .3 + s(t * .6) * .06, (music ? s(t * 1.6 + .6) * .09 : 0) + s(t * 9) * talk * .012)

    for (const leg of this.legs) {
      const i = this.legs.indexOf(leg), beat = this.phase + (i === 0 || i === 3 ? 0 : Math.PI), lift = Math.max(0, c(beat)) * moving * 2.4, z = leg.z + s(beat) * 2.2 * moving, out = Math.sign(leg.x) * (1.4 + fall * 5)
      if (moving && Math.floor((before + (i === 0 || i === 3 ? 0 : Math.PI) - Math.PI / 2) / 6.283) !== Math.floor((this.phase + (i === 0 || i === 3 ? 0 : Math.PI) - Math.PI / 2) / 6.283)) this.step?.(leg.x + out, z, 2)
      leg.foot.position.set(leg.x + out, lift, z)
      const hip = new Vector3(leg.x, 8.2, leg.z).applyEuler(this.body.rotation).add(this.body.position), ankle = leg.foot.position.clone().setY(lift + 1.2), d = ankle.clone().sub(hip), far = clamp(d.length(), 1, 11.6), bend = Math.sqrt(Math.max(0, 36 - far * far / 4))
      const fore = new Vector3(Math.sign(leg.x) * .9, 0, Math.sign(leg.z + .6) * .5).normalize(), knee = hip.clone().addScaledVector(d, .5).addScaledVector(fore, bend)
      aim(leg.top, hip, knee)
      aim(leg.low, knee, ankle)
    }

    this.drawers.forEach((d, i) => {
      const deck = i % 3, side = Math.floor(i / 3), now = drawers.find(o => o.deck === deck && o.side === side)
      if (now) {
        d.glow.tint.value.set(TONES[now.kind])
        d.smashed = 0
      }
      d.out = damp(d.out, now ? 1 : d.smashed ? .7 : 0, now ? 5 : 9, dt)
      d.glow.level.value = damp(d.glow.level.value, now ? 1.1 + s(t * (now.open < 150 ? 16 : 5)) * .35 : 0, 9, dt)
      d.o.position.set(d.home.x, d.home.y - d.smashed * .7, d.home.z + d.out * 4.6)
      d.o.rotation.set(d.smashed * .24, 0, d.smashed * (side ? .2 : -.24) * (1 + s(t * 3 + i) * .05))
    })
    this.vaultDoor.position.x = damp(this.vaultDoor.position.x, vault ? 4.3 : 0, 3, dt)
    this.vaultDoor.position.z = damp(this.vaultDoor.position.z, vault ? 6.6 : 5.8, 5, dt)
    this.vault.level.value = damp(this.vault.level.value, vault ? 1.2 + s(t * 6) * .4 : 0, 4, dt)

    // The clock runs to five with every drawer you break.
    const minute = lerp(20, 60, clamp(broken / 12, 0, 1))
    this.hands[1]!.rotation.z = damp(this.hands[1]!.rotation.z, -minute / 60 * 6.283, 3, dt || 1)
    this.hands[0]!.rotation.z = damp(this.hands[0]!.rotation.z, -(4 + minute / 60) / 12 * 6.283, 3, dt || 1)
    this.eyes.look.value.set(damp(this.eyes.look.value.x, look[0], 5, dt), damp(this.eyes.look.value.y, look[1], 5, dt))
    const scared = vault ? 1 : 0
    this.eyes.lid.value = damp(this.eyes.lid.value, fall > .5 ? .8 : scared ? 0 : wind ? .3 : music ? .6 : .42, 6, dt)
    this.eyes.lit.value = fall > .5 ? .2 + Math.max(0, s(t * 11)) * .3 : 1
    this.lids.position.y = damp(this.lids.position.y, 7.1 + scared * .7 - (wind ? .5 : 0), 7, dt)
    this.lids.rotation.z = s(t * .9) * .03

    // It loads its horn with the colour of what comes next.
    this.mouth.scale.setScalar(1 + talk * (.06 + .07 * s(t * 23)) + (wind ? wind.k * .3 : 0))
    if (wind) this.mouthGlow.tint.value.set(TONES[wind.kind])
    else this.mouthGlow.tint.value.lerp(ink('#fff1d0').value as never, Math.min(1, dt * 3))
    this.mouthGlow.level.value = damp(this.mouthGlow.level.value, wind ? 1.2 + wind.k * 2 + s(t * 20) * .3 : talk ? .6 + s(t * 23) * .4 : .15, 12, dt)
    if (this.shell?.kind !== wind?.kind) {
      if (this.shell) this.muzzle.remove(this.shell.o)
      this.shell = wind ? { kind: wind.kind, o: thing(wind.kind) } : undefined
      if (this.shell) {
        this.shell.o.rotation.x = Math.PI / 2
        this.muzzle.add(this.shell.o)
      }
    }
    if (this.shell && wind) {
      this.shell.o.scale.setScalar(.4 + wind.k * 2.8)
      this.shell.o.rotation.z = t * 5
    }
    // Arms are never quite still: it stamps and staples to the music.
    const stamp = Math.max(0, s(t * (music ? 3.2 : 1.1))) ** 3
    this.stampArm.rotation.set(-.25 - stamp * .32 + (wind ? -.7 * wind.k : 0) + fall * .6, 0, s(t * .8) * .03)
    this.pad.level.value = .5 + stamp * .8
    this.stapleArm.rotation.set(-.1 + s(t * 1.3) * .05 + (wind ? .25 * wind.k : 0) + fall * .8, 0, 0)
    this.jaw.rotation.x = -.18 - Math.max(0, s(t * (music ? 6.4 : 2.2))) * .28
    this.garnet.visible = fall > .6
    if (this.garnet.visible) this.garnet.update(dt)
  }
}
const downward = new Vector3(0, -1, 0)
function aim(bone: Group, from: Vector3, to: Vector3) {
  bone.position.copy(from)
  bone.quaternion.setFromUnitVectors(downward, to.clone().sub(from).normalize())
}

/** Garnet: an old sweet potato with a bun, work goggles and a spanner that has been everywhere. */
export function dressGarnet(p: Potato) {
  const s = inks(), f = new Forge()
  f.add(p.head, s.paper, ball(.3, 20), { at: [0, 1.16, -.12] }).add(p.head, s.paper, ball(.5, 24), { at: [0, .82, -.2], size: [1.05, .62, .9] }).add(p.head, s.copper, rod(.03, .9, .03, 8), { at: [.05, 1.2, -.12], turn: [0, 0, 1.2] })
  for (const x of [-.24, .24]) f.add(p.head, s.brass, ring(.2, .035), { at: [x, .24, .74] })
  f.add(p.head, s.brass, rod(.025, .12), { at: [0, .28, .78], turn: [0, 0, Math.PI / 2] })
  const green = inks().quilt
  f.add(p.body, green, ring(.72, .12), { at: [0, -.5, 0], turn: [Math.PI / 2, 0, 0] }).add(p.body, green, box(.9, .8, .1, .05), { at: [0, -.4, .66], turn: [.12, 0, 0] }).add(p.body, s.chrome, box(.1, .7, .07, .03), { at: [.24, -.34, .76], turn: [0, 0, .3] })
  f.weld()
}

/** The flying office that brings the repo drones: a briefcase under four fans */
export class Carrier extends Group {
  private fans: Group[] = []
  private glow
  private shake = 0
  private clock = 0
  readonly muzzle = new Group()
  constructor() {
    super()
    const s = inks(), o = office(), f = new Forge(), g = new Group()
    f.add(g, s.tar, box(13, 7, 4.2, .8), {}).add(g, o.chrome, box(13.3, .5, 4.5, .2), { at: [0, .6, 0] }).add(g, o.pale, box(4.4, 1.7, .3, .15), { at: [0, -1.6, 2.15] })
    for (const x of [-4, 4]) f.add(g, s.brass, box(1.3, 1.7, .5, .15), { at: [x, .6, 2.2] }).add(g, s.brass, ball(.25, 12), { at: [x, .2, 2.5] })
    for (const x of [-6.3, 6.3]) for (const y of [-3.2, 3.2]) f.add(g, s.brass, ball(.75, 16), { at: [x, y, 1.7] })
    f.add(g, s.pole, pipe([[-2.4, 3.4, 0], [-2.2, 4.9, 0], [2.2, 4.9, 0], [2.4, 3.4, 0]], .42, 12, 24))
    this.glow = lamp('#ffffff', 2.4)
    f.add(g, s.brass, lathe([[.5, 0], [.8, 1], [1.5, 1.6], [1.6, 1.75], [1.3, 1.5], [.5, .8]], 32), { at: [0, -3.4, .6], turn: [Math.PI * .72, 0, 0] }).add(g, this.glow, ring(1.5, .12), { at: [0, -4.68, 1.9], turn: [.88, 0, 0] })
    this.muzzle.position.set(0, -4.9, 2.2)
    g.add(this.muzzle)
    for (const x of [-9, 9]) for (const z of [-1.8, 1.8]) {
      const fan = new Group()
      fan.position.set(x, 3.4, z * 1.5)
      g.add(fan)
      this.fans.push(fan)
      f.add(g, o.steel, rod(.24, 4.6), { at: [x * .8, 2.6, z * 1.2], turn: [0, 0, Math.sign(x) * -1.25] }).add(g, o.hazard, ring(2.3, .2), { at: [x, 3.4, z * 1.5], turn: [Math.PI / 2, 0, 0] })
      for (let i = 0; i < 4; i++) f.add(fan, o.chrome, box(4.2, .08, .4, .03), { at: [0, 0, 0], turn: [.25, i * .785, 0] })
      f.add(fan, s.brass, ball(.35, 14))
    }
    f.weld()
    const crest = sign(['COUNTY REPO', 'have a nice day'], { wide: 640, high: 230, tone: '#26423c', font: '800 96px "Sofia Sans Condensed", sans-serif', wear: .2 })
    crest.scale.setScalar(1.45)
    crest.position.set(0, -1.6, 2.34)
    g.add(crest)
    this.add(g)
  }
  hit() {
    this.shake = 1
  }
  pose(dt: number, { hull = 1, wind }: { hull?: number; wind?: { kind: Shell; k: number } }) {
    const t = this.clock += dt
    this.shake = Math.max(0, this.shake - dt * 1.8)
    for (const fan of this.fans) fan.rotation.y += dt * (26 - (1 - hull) * 12)
    this.rotation.set(Math.sin(t * 1.1) * .05 + Math.sin(t * 40) * this.shake * .04, Math.sin(t * .5) * .14, Math.sin(t * .9) * .05 + (1 - hull) * Math.sin(t * 5) * .09)
    if (wind) this.glow.tint.value.set(TONES[wind.kind])
    this.glow.level.value = damp(this.glow.level.value, wind ? 1 + wind.k * 2.4 : .15, 10, dt)
  }
}

/** A repo drone: a stapler with wings and an appetite */
export class Drone extends Group {
  private fan = new Group()
  private jaw = new Group()
  private eye
  private clock = Math.random() * 9
  constructor() {
    super()
    const s = inks(), o = office(), f = new Forge()
    f.add(this, o.pale, box(1.7, .9, 1.5, .35), { at: [0, .2, 0] }).add(this, o.chrome, box(1.5, .2, 1.9, .08), { at: [0, -.3, .2] }).add(this, s.red, box(1.1, .35, 1.2, .12), { at: [0, .75, -.1] })
    this.eye = lamp('#ff4a3a', 3)
    f.add(this, this.eye, rod(.3, .12), { at: [0, .28, .78], turn: [Math.PI / 2, 0, 0] }).add(this, s.brass, ring(.34, .07), { at: [0, .28, .8] })
    this.jaw.position.set(0, -.36, -.6)
    this.add(this.jaw)
    f.add(this.jaw, o.chrome, box(1.4, .2, 2.3, .08), { at: [0, -.2, .95] })
    for (const x of [-.5, -.17, .17, .5]) f.add(this.jaw, s.ivory, cone(.13, .32, 4), { at: [x, .02, 1.9] })
    this.fan.position.set(0, 1.25, -.1)
    this.add(this.fan)
    f.add(this, o.steel, rod(.07, .5), { at: [0, 1.02, -.1] })
    for (const a of [0, Math.PI / 2]) f.add(this.fan, o.chrome, box(3, .06, .26, .02), { turn: [.2, a, 0] })
    for (const x of [-.9, .9]) f.add(this, o.hazard, box(.3, .2, 1, .06), { at: [x, -.1, 0] })
    f.weld()
  }
  pose(dt: number, biting: number) {
    const t = this.clock += dt
    this.fan.rotation.y += dt * 34
    this.jaw.rotation.x = .12 + Math.max(0, Math.sin(t * (6 + biting * 12))) * (.3 + biting * .3)
    this.eye.level.value = .6 + biting * (.8 + Math.sin(t * 16) * .5)
  }
}

/** Practice: bales with a target, a scarecrow with a hammer, a log and a flock of crows. */
export class Dummy extends Group {
  readonly hay = new Group()
  readonly crow = new Group()
  readonly log = new Group()
  readonly flock: Group[] = []
  private arm = new Group()
  private head
  private hammer
  private logGlow
  private burst = 0
  constructor(team: number) {
    super()
    const s = inks(), f = new Forge(), straw = s.rope
    this.add(this.hay, this.crow, this.log)
    for (const [x, y, t] of [[-1.7, 1.1, .1], [1.7, 1.1, -.08], [0, 3.2, .04], [-.1, 5.3, .2]] as const) f.add(this.hay, straw, box(3.1, 2.1, 2.1, .3), { at: [x, y, 0], turn: [0, t, 0] }).add(this.hay, s.red, box(.16, 2.16, 2.16, .04), { at: [x - .7, y, 0], turn: [0, t, 0] }).add(this.hay, s.red, box(.16, 2.16, 2.16, .04), { at: [x + .7, y, 0], turn: [0, t, 0] })
    const white = s.paper
    f.add(this.hay, white, rod(2.3, .3, 2.3, 36), { at: [0, 4.4, 1.35], turn: [Math.PI / 2, 0, 0] }).add(this.hay, team ? s.blue : s.red, ring(1.6, .24), { at: [0, 4.4, 1.5] }).add(this.hay, team ? s.blue : s.red, rod(.62, .1), { at: [0, 4.4, 1.55], turn: [Math.PI / 2, 0, 0] })
    // The scarecrow, as tall as you
    const g = this.crow
    f.add(g, s.pole, rod(.5, 9, .4, 12), { at: [0, 4.5, 0] }).add(g, team ? s.red : s.blue, lathe([[0, 0], [2.4, 0], [2.1, 2.6], [1.5, 4.6], [.7, 5], [0, 5]], 24), { at: [0, 6.2, 0] }).add(g, s.pole, rod(.3, 8.6, .3, 10), { at: [0, 10, 0], turn: [0, 0, Math.PI / 2] })
    this.head = lampEye('#ffb81c')
    f.add(g, s.quilt, ball(1.9, 28), { at: [0, 13, 0], size: [1, .95, .95] }).add(g, straw, cone(3.3, .7, 24), { at: [0, 14.4, 0] }).add(g, straw, cone(1.5, 2.4, 20), { at: [0, 15.3, 0], turn: [.1, 0, .15] })
    for (let i = 0; i < 10; i++) f.add(g, straw, rod(.07, 1.6, .03, 6), { at: [-4.4 + (i % 5) * .1, 9.9 + (i % 3) * .2 - .5, (i - 5) * .12], turn: [i, 0, 1.3] })
    for (const x of [-.65, .65]) {
      const eye = new Mesh(ball(.5, 20), this.head)
      eye.position.set(x, 13.2, 1.55)
      g.add(eye)
    }
    f.add(g, s.dark, pipe([[-.9, 12.2, 1.62], [-.3, 12, 1.85], [.3, 12, 1.85], [.9, 12.2, 1.62]], .1, 8, 20))
    this.arm.position.set(3.2, 10, 0)
    g.add(this.arm)
    this.hammer = lamp(TONES[0], 2.4)
    f.add(this.arm, s.pole, rod(.24, 8, .2, 10), { at: [0, 4, 0] }).add(this.arm, s.iron, rod(1.3, 4, 1.3, 28), { at: [0, 8.2, 0], turn: [Math.PI / 2, 0, 0] })
    for (const z of [-1.6, 1.6]) f.add(this.arm, this.hammer, ring(1.34, .16), { at: [0, 8.2, z] })
    // The log
    f.add(this.log, s.pole, rod(1.25, 9, 1.15, 24), { turn: [Math.PI / 2, 0, 0] }).add(this.log, s.ivory, rod(1.05, 9.06, .98, 24), { turn: [Math.PI / 2, 0, 0] })
    this.logGlow = lamp(TONES[1], 2)
    for (const z of [-3.2, 0, 3.2]) f.add(this.log, this.logGlow, ring(1.3, .13), { at: [0, 0, z] })
    const feather = s.dark, eyes = glow(TONES[2], 3)
    for (let i = 0; i < 9; i++) {
      const c = new Group(), wings = new Group()
      f.add(c, feather, lathe([[0, -.8], [.3, -.4], [.36, .1], [.22, .6], [0, .8]], 14), { turn: [Math.PI / 2, 0, 0] }).add(c, feather, ball(.3, 14), { at: [0, .2, .85] }).add(c, s.brass, cone(.1, .5, 8), { at: [0, .18, 1.3], turn: [Math.PI / 2, 0, 0] })
      for (const x of [-.14, .14]) f.add(c, eyes, ball(.08, 8), { at: [x, .3, 1.06] })
      for (const x of [-1, 1]) f.add(wings, feather, box(1.3, .05, .7, .02), { at: [x * .75, .1, 0], turn: [0, x * .25, 0] })
      c.add(wings)
      c.userData.wings = wings
      this.add(c)
      this.flock.push(c)
    }
    f.weld()
  }
  pop() {
    this.burst = 1
  }
  pose(dt: number, t: number, { beat, wind, fly, kind, done }: { beat: number; wind: number; fly: number; kind?: Shell; done: boolean }, to: Vector3) {
    this.burst = Math.max(0, this.burst - dt * 1.2)
    this.hay.visible = beat === 0
    const k = this.burst * (1 - this.burst) * 4
    this.hay.scale.set(1 + k * .3, 1 - k * .35, 1 + k * .3)
    this.hay.rotation.z = Math.sin(this.burst * 20) * this.burst * .12
    this.crow.visible = beat === 1 || beat === 2
    const swing = kind === 0 ? wind < 1 ? -lerp(0, .9, wind) : lerp(-.9, 1.5, clamp(fly * fly * 1.05, 0, 1)) : -.2 + Math.sin(t) * .05
    this.arm.rotation.x = damp(this.arm.rotation.x, swing, kind === 0 && wind >= 1 ? 40 : 9, dt)
    this.crow.rotation.z = Math.sin(t * 1.3) * .03
    this.crow.position.z = kind === 0 ? fly * 2.5 : 0
    this.hammer.level.value = damp(this.hammer.level.value, kind === 0 ? .6 + wind * 1.4 + Math.sin(t * 15) * .3 : .1, 9, dt)
    this.head.slope.value = .3
    this.head.lit.value = done ? .4 : 1
    const roll = kind === 1
    this.log.visible = beat === 2
    this.log.position.lerpVectors(new Vector3(0, 1.3, 2), to.clone().setY(1.3), roll ? fly * 1.15 : 0)
    this.log.position.y += roll && wind < 1 ? wind * 1.2 : Math.abs(Math.sin(fly * 14)) * .4 * (1 - fly)
    this.log.rotation.set(0, Math.atan2(to.x, to.z) + Math.PI / 2, 0)
    this.log.rotateZ(-fly * 16)
    this.logGlow.level.value = damp(this.logGlow.level.value, roll ? .8 + wind : .25, 8, dt)
    this.flock.forEach((c, i) => {
      c.visible = beat === 3
      const a = t * 1.7 + i * .7, home = new Vector3(Math.cos(a) * 4.5, 14 + Math.sin(a * 1.3 + i) * 1.6 + (i % 3), Math.sin(a) * 4.5)
      const dive = kind === 2 ? clamp((fly * 1.25 - (i % 3) * .12), 0, 1) : 0
      c.position.copy(home).lerp(to.clone().add(new Vector3((i % 3 - 1) * 1.6, 9 + (i % 4) * 1.5, 1.5)), dive * dive)
      c.rotation.y = dive > 0 ? Math.atan2(to.x, to.z) : -a
      ;(c.userData.wings as Group).rotation.z = Math.sin(t * 15 + i) * .5
    })
  }
}
