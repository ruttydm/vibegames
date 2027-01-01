import { CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry, Group, LatheGeometry, MathUtils, Mesh, MeshPhysicalNodeMaterial, MeshSSSNodeMaterial, SphereGeometry, SpotLight, TorusGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry, type Material, type NodeFrame, type Object3D } from 'three/webgpu'
import { cross, float, mix, mx_noise_float, normalGeometry, positionGeometry, smoothstep, transformNormalToView, uniform, vec3 } from 'three/tsl'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { ink, relief } from '../../spud/materials'
import { dice } from '../../spud/potato'
import { WARN, type Cook } from '../cook'
import { bend, lathe } from './build'
import type { F, Mats, V3 } from './mats'

const { clamp, damp, lerp, smoothstep: ease } = MathUtils
const f = (v: unknown) => v as F, v3 = (v: unknown) => v as V3

/** What he feels. Only the TV shows it. */
export type Temper = 'calm' | 'hum' | 'weep' | 'suspect' | 'hunt' | 'rage' | 'pain' | 'shock' | 'joy' | 'sly'
//                                   smile open wide  brow lift, brow slope, lid, pupil, moustache
const TEMPERS: Record<Temper, number[]> = {
  calm: [.1, 0, 1, 0, 0, .3, 1, 0], hum: [.5, .12, .7, .1, .15, .5, 1, .12], weep: [-.9, .35, .9, .1, .75, .55, 1.1, -.3], suspect: [-.3, 0, .7, .02, -.35, .45, .8, -.05], hunt: [-.5, .1, 1.1, -.08, -.6, .2, .7, .1],
  rage: [-.8, .85, 1.25, -.12, -.85, .05, .55, .35], pain: [-1, .7, 1.1, .05, .6, .75, 1, .3], shock: [-.2, 1, .75, .28, .25, -.2, .45, .4], joy: [1, .5, 1.2, .16, .2, .15, 1.2, .35], sly: [.8, 0, 1.1, -.02, -.4, .45, .9, .25]
}
/** Hands: how far each finger curls, how far they spread, and the thumb */
type Grip = [curl: number, tip: number, spread: number, thumb: number]
const GRIPS = { rest: [.35, .35, .1, .3], flat: [.02, .05, .32, .1], claw: [.35, .75, .5, .5], fist: [1.5, 1.35, 0, 1.1], soft: [.55, .5, .12, .5], point: [1.5, 1.3, 0, 1] } satisfies Record<string, Grip>

/** What he does in a story scene, on top of the rules */
export interface Acting {
  temper?: Temper
  /** Where he looks, in the world */
  look?: [number, number, number]
  /** 0 faces us, 1 shows his back */
  turned?: number
  lean?: number
  left?: [number, number, number]
  right?: [number, number, number]
  grip?: keyof typeof GRIPS
  tool?: 'masher' | 'whisk' | 'none'
  talk?: number
  /** Without his hat */
  bald?: boolean
  /** His own soufflé, on his own head */
  pudding?: boolean
}

interface Bend { a: Vector3; b: Vector3; c: Vector3 }
const bendOf = (key: keyof Bend) => uniform(new Vector3()).onObjectUpdate((frame: NodeFrame) => (frame.object!.userData.bend as Bend)[key] as never) as unknown as V3
/** A sleeve, bent in the shader along a curve, with creases at the elbow */
function sleeve(mats: Mats, tone: string) {
  const m = new MeshPhysicalNodeMaterial({ roughness: .92, sheen: .5, sheenRoughness: .5, sheenColor: new Color('#fff') }), a = bendOf('a'), b = bendOf('b'), c = bendOf('c'), t = positionGeometry.y.add(.5)
  const q = a.mul(t.oneMinus().mul(t.oneMinus())).add(b.mul(t.mul(t.oneMinus()).mul(2))).add(c.mul(t.mul(t))), along = b.sub(a).mul(t.oneMinus()).add(c.sub(b).mul(t)).normalize(), side = cross(along, vec3(.05, .1, 1)).normalize(), up = cross(side, along)
  const crease = f(t.mul(46).add(positionGeometry.x.mul(1.1)).sin().mul(smoothstep(.34, 0, t.sub(.52).abs())).mul(.07)).add(f(t.mul(23).add(positionGeometry.z.mul(2)).sin()).mul(.03))
  const spread = (v: unknown) => v3(side.mul(v3(v).x).add(up.mul(v3(v).z)))
  m.positionNode = q.add(spread(positionGeometry).mul(crease.add(mix(float(1.28), float(.78), smoothstep(0, .9, t))))) as never
  m.normalNode = transformNormalToView(spread(normalGeometry).add(along.mul(f(t.mul(46).add(positionGeometry.x.mul(1.1)).cos().mul(smoothstep(.34, 0, t.sub(.52).abs())).mul(-.45))))).normalize() as never
  m.colorNode = ink(tone).mul(mats.noise(vec3(t.mul(1.5), positionGeometry.x.mul(.1), 0).xy).r.mul(.16).add(.9)) as never
  return mats.own(m)
}

/** Bernard: a clay giant. Shoulders, arms, hands, brows and moustache all act; the hat swings after him. */
export class Bernard extends Group {
  readonly head = new Group()
  readonly torso = new Group()
  readonly hat = new Group()
  private pudding = new Group()
  private face = new Group()
  private eyes: { look: { value: Vector2 }; wide: { value: number } }
  private lids: Group[] = []
  private brows: Group[] = []
  private whiskers: Group[] = []
  private arms: Mesh[] = []
  readonly hands: Hand[] = []
  private masher: Group
  private whisk: Group
  private rag: Group
  private mouth = { smile: uniform(0), open: uniform(0), wide: uniform(1) }
  private red = uniform(0)
  private glare = uniform(0)
  private mood = [...TEMPERS.calm]
  temper: Temper = 'calm'
  acting?: Acting
  /** His eyes on the counter: what the light doesn't reach, he doesn't see. */
  readonly gaze = new SpotLight('#ff3a1e', 0, 90, .1, .55, 0)
  private turn = 1
  private lean = 0
  private yaw = 0
  private nod = 0
  private tilt = new Vector2()
  private tiltSpeed = new Vector2()
  private was = new Vector3()
  private clock = 0
  private blink = 0
  private next = 2
  talk = 0
  /** For the view: where his eyes are */
  readonly eye = new Vector3()

  constructor(private mats: Mats, { shadows = true } = {}) {
    super()
    const white = mats.linen('#f6f0e4', { side: false }), apron = mats.linen('#e9dfcb'), red = mats.linen('#c8321f'), hair = mats.plain('#3a2218', .75), navy = mats.gloss('#1d2f4f'), steel = mats.steel('#d2d7da', { rough: .18 }), oak = mats.timber('#8a5230', { along: 'y', gloss: .6 })
    const put = (to: Object3D, g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => {
      const o = new Mesh(g, m)
      o.position.set(x, y, z)
      o.castShadow = o.receiveShadow = true
      to.add(o)
      return o
    }
    // The body: a big soft barrel with hunched shoulders
    this.add(this.torso)
    const barrel = bend(new LatheGeometry([[0, -11], [6.3, -11], [6.7, -6], [6.9, -1], [6.7, 3], [6.2, 6.5], [5.4, 9], [4, 10.8], [2.4, 11.8], [1.6, 12.4], [0, 12.4]].map(([r, y]) => new Vector2(r, y)), 64), (v) => {
      v.z *= v.z > 0 ? .86 : .72
      if (v.y > 5) v.z += (v.y - 5) * .24
      // Creases over the belly
      const k = 1 + Math.sin(v.y * 1.7 + v.x * .5) * .012 + Math.sin(v.x * 1.4 + v.y * .6) * .01
      v.x *= k
      v.z *= k
    })
    put(this.torso, barrel, white)
    for (const way of [-1, 1]) {
      const shoulder = put(this.torso, new SphereGeometry(2.5, 32, 24), white, way * 5.1, 8.6, .9)
      shoulder.scale.set(1.1, 1, 1)
      for (let i = 0; i < 4; i++) {
        const y = 1 + i * 2.1, at = Math.abs(way * 1.7), z = Math.sqrt(Math.max(0, 1 - (at / 6.8) ** 2)) * 5.75 + (y > 5 ? (y - 5) * .24 - (y - 5) * .34 : 0)
        const o = put(this.torso, new SphereGeometry(.34, 20, 14), navy, way * 1.7, y, z + .02)
        o.scale.z = .55
      }
      // Lapel
      const lapel = put(this.torso, new RoundedBoxGeometry(1.9, 4.6, .3, 3, .12), white, way * 1.35, 8.8, 4.4)
      lapel.rotation.set(-.42, way * .2, way * -.35)
    }
    const bib = put(this.torso, new CylinderGeometry(7.02, 7, 11, 48, 6, true, -1.15, 2.3), apron, 0, -5, 0)
    bib.scale.z = .88
    const knot = put(this.torso, new TorusGeometry(2.5, .62, 16, 48), red, 0, 11.4, 1.6)
    knot.rotation.x = Math.PI / 2 + .25
    knot.scale.set(1, .92, 1)
    for (const way of [-1, 1]) {
      const tail = put(this.torso, new RoundedBoxGeometry(.95, 2.3, .28, 3, .12), red, way * .55, 9.7, 4.5)
      tail.rotation.set(-.3, 0, way * .32)
      // Apron strings on his back
      const loop = put(this.torso, new TorusGeometry(1.15, .16, 8, 28), apron, way * 1.05, -.2, -4.95)
      loop.scale.set(1, .6, 1)
      const end = put(this.torso, new RoundedBoxGeometry(.34, 3.4, .1, 2, .04), apron, way * .6, -2, -5)
      end.rotation.z = way * .2
    }
    put(this.torso, new SphereGeometry(.42, 16, 12), apron, 0, -.2, -5.05)
    const band = put(this.torso, new TorusGeometry(6.85, .22, 8, 64), apron, 0, -.1, 0)
    band.rotation.x = Math.PI / 2
    band.scale.set(1, .74, 1)

    // The head, modelled around 1 and blown up
    this.add(this.head)
    this.head.add(this.face)
    this.face.scale.setScalar(3.1)
    const flesh = this.flesh(true), plain = this.flesh(false)
    const skull = bend(new SphereGeometry(1, 96, 72), (v) => {
      const low = clamp(-v.y, 0, 1), jaw = 1 + low * .2 - Math.max(0, v.y) * .1
      v.x *= jaw * .98
      v.z *= .94 + low * .1
      v.y *= 1.08
      // Jowls, chin and the bags under his eyes
      v.addScaledVector(new Vector3(v.x, 0, .5), .1 * Math.exp(-((Math.abs(v.x) - .55) ** 2 + (v.y + .5) ** 2) * 9))
      v.z += .16 * Math.exp(-(v.x ** 2 * 9 + (v.y + .88) ** 2 * 16)) * (v.z > 0 ? 1 : 0) + .05 * Math.exp(-((Math.abs(v.x) - .36) ** 2 + (v.y + .02) ** 2) * 40) * (v.z > 0 ? 1 : 0)
    })
    put(this.face, skull, flesh)
    const pie = mats.butter('#f0b860', { melt: .2 })
    put(this.pudding, bend(new SphereGeometry(1.28, 56, 36, 0, Math.PI * 2, 0, Math.PI * .62), (v) => {
      const a = Math.atan2(v.z, v.x), low = Math.max(0, -v.y)
      v.y = v.y * .62 - low * (.35 + Math.sin(a * 5) * .34 + Math.sin(a * 9 + 1) * .2) + Math.sin(v.x * 4) * Math.cos(v.z * 5) * .05
      v.y -= .22 * Math.exp(-(v.x ** 2 + v.z ** 2) * 2.5)
    }), pie, 0, .74, -.1)
    this.pudding.visible = false
    this.face.add(this.pudding)
    // Short hair at the back, up to the hat
    put(this.face, bend(new SphereGeometry(1.035, 56, 30, Math.PI * .96, Math.PI * 1.08, Math.PI * .24, Math.PI * .42), (v) => {
      v.x *= .98
      v.y = v.y * 1.08 + Math.sin(v.x * 21) * .012
      v.z *= .97
    }), hair)
    const nose = put(this.face, bend(new SphereGeometry(.31, 48, 36), (v) => {
      const k = 1 + .25 * Math.exp(-((Math.abs(v.x) - .2) ** 2 + (v.y + .12) ** 2) * 60)
      v.x *= k * 1.06
      if (v.y > 0) v.multiplyScalar(1 - v.y * .5)
    }), this.flesh(false, .8), 0, -.14, 1.06)
    nose.scale.set(1.05, 1.06, 1.12)
    for (const way of [-1, 1]) {
      const ear = put(this.face, new SphereGeometry(.24, 24, 18), plain, way * 1.0, -.08, -.02)
      ear.scale.set(.5, 1.15, .85)
      put(this.face, new TorusGeometry(.15, .045, 10, 24), plain, way * 1.1, -.04, .03).rotation.y = way * 1.2
      put(this.face, bend(new SphereGeometry(.3, 20, 16), (v) => {
        v.y *= 1.5
        v.x *= .45
      }), hair, way * .93, .1, -.1)
    }
    const look = uniform(new Vector2()), wide = uniform(1)
    this.eyes = { look: look as never, wide: wide as never }
    const eye = new MeshPhysicalNodeMaterial({ roughness: .12, clearcoat: 1, clearcoatRoughness: .02 }), d = positionGeometry.normalize(), to = vec3(look.x, look.y, 1).normalize(), r = f(d.sub(to).length()), veins = f(smoothstep(.05, 0, mx_noise_float(d.mul(5)).abs()).mul(smoothstep(.6, 1.2, r)))
    const iris = f(smoothstep(.44, .41, r)), pupil = f(smoothstep(wide.mul(.2).add(.02), wide.mul(.2).sub(.02), r)), rays = f(d.sub(to).x.atan(d.sub(to).y).mul(19).sin()).mul(.14).add(1)
    eye.colorNode = mix(mix(mix(ink('#fff8ea'), ink('#d8604a'), veins.mul(.55).add(smoothstep(.9, 1.5, r).mul(.3))), ink('#5a7a9a').mul(rays).mul(smoothstep(.44, .2, r).mul(.8).add(.45)), iris), ink('#0a0606'), pupil) as never
    eye.emissiveNode = vec3(smoothstep(.11, .08, d.sub(to.add(vec3(.2, .26, 0)).normalize()).length())).add(ink('#ff2a10').mul(iris).mul(this.glare).mul(1.1)) as never
    mats.own(eye)
    const shell = new SphereGeometry(.245, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2)
    for (const way of [-1, 1]) {
      const socket = new Group()
      socket.position.set(way * .355, .2, .82)
      socket.rotation.y = way * .2
      socket.scale.set(1, 1.18, .9)
      this.face.add(socket)
      put(socket, new SphereGeometry(.225, 40, 30), eye).castShadow = false
      const upper = new Group(), lower = new Group()
      put(upper, shell, plain)
      put(lower, shell, plain).rotation.x = Math.PI
      socket.add(upper, lower)
      this.lids.push(upper, lower)
      // Brows and moustache are bundles of hair
      const brow = new Group()
      brow.position.set(way * .37, .56, .98)
      this.hairs(brow, hair, 11, k => [[way * -.3, -.03 + k * .07, .02], [0, .06 + k * .05, .07], [way * .34, -.02 + k * .11, -.1]], .05, way)
      this.face.add(brow)
      this.brows.push(brow)
      const half = new Group()
      half.position.set(way * .05, -.44, 1.1)
      this.hairs(half, hair, 20, k => [[0, .03 - k * .03, .05], [way * .3, .03 - k * .13, .06 - k * .02], [way * .62, -.12 - k * .11, -.14], [way * .9, .02 + k * .04, -.34], [way * (1.0 - k * .1), .26 + k * .05, -.34]], .062, way)
      this.face.add(half)
      this.whiskers.push(half)
    }
    // The toque: a pleated band and a soft cloud on top
    this.head.add(this.hat)
    this.hat.position.set(0, 2.25, -.25)
    const crisp = mats.linen('#fffaf0', { side: false })
    put(this.hat, bend(new CylinderGeometry(2.85, 2.72, 3.4, 120, 8, true), (v) => {
      const a = Math.atan2(v.x, v.z), k = 1 + Math.sin(a * 30) * .018
      v.x *= k
      v.z *= k
    }), crisp, 0, 1.2, 0)
    put(this.hat, new TorusGeometry(2.78, .2, 12, 72), crisp, 0, -.4, 0).rotation.x = Math.PI / 2
    put(this.hat, bend(new SphereGeometry(3.5, 120, 80), (v) => {
      const a = Math.atan2(v.x, v.z), up = v.y / 3.5
      v.y = v.y * .72 + (v.y > 0 ? .3 : 0)
      const puff = 1 + .1 * Math.abs(Math.sin(a * 4.5 + up * 1.2)) * (1 - Math.max(0, up) ** 3) + (up < 0 ? up * .22 : 0) + Math.sin(a * 30) * .008 * (up < .2 ? 1 : 0)
      v.x *= puff
      v.z *= puff
      v.y += Math.sin(a * 2 + .7) * .25 * Math.max(0, up)
      v.x += Math.max(0, up) * .5
    }), crisp, 0, 4.4, 0)

    // Arms and hands
    const cloth = sleeve(mats, '#f6f0e4'), tube = new CylinderGeometry(1.45, 1.45, 1, 32, 40, true)
    for (const way of [-1, 1]) {
      const arm = put(this, tube, cloth)
      arm.userData.bend = { a: new Vector3(), b: new Vector3(), c: new Vector3() } satisfies Bend
      arm.frustumCulled = false
      this.arms.push(arm)
      const hand = new Hand(plain, white, way)
      this.add(hand)
      this.hands.push(hand)
    }
    // His tools
    this.masher = new Group()
    put(this.masher, new CylinderGeometry(.34, .42, 8, 24), oak, 0, 7.4, 0)
    put(this.masher, new SphereGeometry(.56, 20, 16), oak, 0, 11.4, 0)
    put(this.masher, new CylinderGeometry(.5, .3, .8, 24), steel, 0, 3.3, 0)
    const disc = new Group()
    for (let i = -3; i < 4; i++) {
      const long = Math.sqrt(2.3 * 2.3 - (i * .62) ** 2) * 2
      put(disc, new RoundedBoxGeometry(long, .34, .34, 2, .12), steel, 0, .17, i * .62)
    }
    put(disc, new TorusGeometry(2.25, .24, 12, 64), steel, 0, .2, 0).rotation.x = Math.PI / 2
    for (const a of [.8, 2.35, 3.95, 5.5]) {
      const leg = put(this.masher, new CapsuleGeometry(.17, 3.1, 6, 12), steel, Math.cos(a) * 1.05, 1.75, Math.sin(a) * 1.05)
      leg.rotation.set(Math.sin(a) * -.62, 0, Math.cos(a) * .62)
    }
    this.masher.add(disc)
    this.add(this.masher)
    this.whisk = new Group()
    put(this.whisk, new CylinderGeometry(.28, .34, 3.6, 20), oak, 0, 0, 0)
    for (let i = 0; i < 6; i++) {
      const wire = put(this.whisk, new TorusGeometry(.85, .05, 8, 40), steel, 0, 3, 0)
      wire.scale.y = 1.6
      wire.rotation.y = i * Math.PI / 6
    }
    this.add(this.whisk)
    // The cloth he wipes with is as long as the counter is deep
    this.rag = new Group()
    const wrung = bend(new RoundedBoxGeometry(3, 1.3, 16, 24, .5), (v) => {
      v.y += Math.sin(v.z * 1.3 + v.x) * .12 + Math.sin(v.z * .5) * .1
      v.x += Math.sin(v.z * .9) * .18
    })
    put(this.rag, wrung, mats.once('rag', () => mats.linen('#e9e2d0', { stripe: '#c83a2a', many: 3, side: false })), 0, .62, 0)
    this.add(this.rag)
    this.gaze.castShadow = shadows
    this.gaze.shadow.mapSize.set(1024, 1024)
    this.gaze.shadow.bias = -.0006
    this.gaze.shadow.camera.near = 6
  }

  /** Warm clay: ruddy on nose and cheeks, pores, and for the head a mouth that is drawn in the skin. */
  private flesh(head: boolean, ruddy = 0) {
    const m = new MeshSSSNodeMaterial({ roughness: .5 }), q = positionGeometry, n = mx_noise_float(q.mul(2.2)), pore = mx_noise_float(q.mul(26))
    let tone = v3(mix(ink('#eba27c'), ink('#f6bf98'), n.mul(.5).add(.5))), rough = f(float(.5).add(pore.mul(.06)))
    let high = f(pore.mul(.0035).add(n.mul(.01)))
    if (ruddy) tone = v3(mix(tone, ink('#e0603f'), ruddy * .6))
    if (head) {
      const cheek = f(smoothstep(.34, .05, vec3(q.x.abs().sub(.52), q.y.add(.2), 0).length()).mul(smoothstep(.2, .6, q.z)))
      tone = v3(mix(tone, ink('#e8684a'), cheek.mul(.6)))
      // Stubble
      tone = v3(mix(tone, ink('#9a7264'), smoothstep(-.3, -.75, q.y).mul(smoothstep(-.3, .4, q.z)).mul(pore.mul(.5).add(.5)).mul(.55)))
      const { smile, open, wide } = this.mouth, x = f(q.x.div(wide.mul(.36))), y = f(q.y.add(.66)), span = f(x.mul(x).oneMinus().max(0)), curve = f(x.mul(x).sub(.45).mul(smile).mul(.14)), half = f(span.sqrt().mul(open.mul(.22).add(.012))), off = f(y.sub(curve).add(open.mul(.06)))
      const e = f(off.abs().sub(half)), front = f(smoothstep(.3, .6, q.z)), inside = f(smoothstep(.008, -.008, e).mul(smoothstep(1, .97, x.abs())).mul(front)), lip = f(smoothstep(.07, 0, e.abs()).mul(smoothstep(1.25, .9, x.abs())).mul(front)), low = f(off.div(half.max(.001)))
      const tongue = f(smoothstep(-.1, -.4, low.add(x.mul(x).mul(.5))).mul(smoothstep(.2, .5, open))), teeth = f(smoothstep(.48, .56, low).mul(smoothstep(.2, .4, open)).mul(smoothstep(.9, .84, x.abs())))
      tone = v3(mix(mix(tone, ink('#b8503c'), lip.mul(.6)), mix(mix(ink('#2c0a0c'), ink('#d4515c'), tongue), ink('#fff2dc'), teeth), inside))
      high = f(high.mul(inside.oneMinus()).add(smoothstep(.07, 0, e).mul(-.04).mul(front)).add(lip.mul(.02)))
      rough = f(mix(rough, float(.3), inside))
      // Lines on his forehead
      high = f(high.add(f(q.y.mul(38).add(n.mul(2)).sin()).mul(smoothstep(.6, .72, q.y)).mul(smoothstep(.95, .85, q.y)).mul(.006)))
    }
    tone = v3(mix(tone, ink('#d8301c'), f(this.red).mul(.45)))
    m.colorNode = tone as never
    m.roughnessNode = rough as never
    m.normalNode = relief(high) as never
    m.thicknessColorNode = ink('#ff6a3a').mul(.35) as never
    m.thicknessDistortionNode = float(.35) as never
    m.thicknessAmbientNode = float(.06) as never
    m.thicknessAttenuationNode = float(.5) as never
    m.thicknessPowerNode = float(3) as never
    m.thicknessScaleNode = float(1.4) as never
    return this.mats.own(m)
  }
  private hairs(to: Group, m: Material, count: number, path: (k: number) => number[][], r: number, seed: number) {
    const roll = dice(seed * 3 + count)
    for (let i = 0; i < count; i++) {
      const k = i / (count - 1), wild = () => roll(-.025, .025), curve = new CatmullRomCurve3(path(k).map(([x, y, z]) => new Vector3(x! + wild(), y! + wild(), z! + Math.sin(k * Math.PI) * .07 + wild())))
      const g = new TubeGeometry(curve, 22, r * roll(.8, 1.2), 7), p = g.attributes.position!, v = new Vector3(), q = new Vector3()
      for (let j = 0; j < p.count; j++) {
        const t = g.attributes.uv!.getX(j), fat = .12 + 1.05 * Math.sin(Math.PI * clamp(t * .86 + .1, 0, 1))
        curve.getPoint(t, q)
        v.fromBufferAttribute(p, j).sub(q).multiplyScalar(fat).add(q)
        p.setXYZ(j, v.x, v.y, v.z)
      }
      const o = new Mesh(g, m)
      o.castShadow = true
      to.add(o)
    }
  }

  /** One step of acting. `world` gives the rules' cook; the acting of a scene goes over it. */
  update(dt: number, c: Cook, { back = -19, counter = 0, t = 0 } = {}) {
    dt = Math.min(dt, .05)
    this.clock += dt
    const now = this.clock, act = this.acting, { hit } = c, busy = c.mode === 'busy' || c.mode === 'off', searching = c.mode === 'search' || c.mode === 'lock'
    const striking = hit.kind && !act ? hit.kind : ''
    // He turns round as a whole: first the head, then the heavy rest
    const wantTurn = act ? act.turned ?? 0 : busy && !striking ? 1 : 0
    this.turn = damp(this.turn, wantTurn, wantTurn > this.turn ? 3 : 6.5, dt)
    const reach = striking === 'cloth' ? .22 : striking ? clamp((hit.z + 10) / 24, .1, .75) : 0, wantLean = act ? act.lean ?? .05 : c.mode === 'lean' ? 1.05 : searching ? Math.max(.24, reach) : c.mode === 'sore' ? -.05 : Math.max(.04, reach)
    this.lean = damp(this.lean, wantLean, 5, dt)
    this.position.set(c.x, 0, back)
    const spin = Math.PI * ease(this.turn, 0, 1), sway = Math.sin(now * 1.1) * .02 + (busy ? Math.sin(now * 5) * .012 : 0)
    this.torso.rotation.set(this.lean * (1 - 2 * ease(this.turn, .3, .7)), spin, sway, 'YXZ')
    this.torso.position.set(0, Math.sin(now * 1.6) * .06, 0)
    this.torso.updateMatrix()

    // The head looks at his gaze, or at what he cooks
    const neck = new Vector3(0, 14.5, 1.9).applyMatrix4(this.torso.matrix)
    const aim = act?.look ? new Vector3(...act.look) : striking && striking !== 'cloth' ? new Vector3(hit.x, 1, hit.z) : busy ? new Vector3(c.x + Math.sin(now * .7) * 2, 1, back - 12) : new Vector3(c.gx, 1, c.gz)
    aim.sub(this.position).sub(neck)
    const wantYaw = clamp(Math.atan2(aim.x, aim.z), -2.9, 2.9), side = busy && !act ? spin : wantYaw
    this.yaw = damp(this.yaw, act || !busy ? wantYaw : side, c.mode === 'turn' ? 9 : 7, dt)
    this.nod = damp(this.nod, clamp(Math.atan2(-aim.y, Math.hypot(aim.x, aim.z)), -.5, .95) * .62, 7, dt)
    this.head.position.copy(neck)
    this.head.rotation.set(this.nod + (busy ? Math.sin(now * 5) * .03 : 0), this.yaw, Math.sin(now * .9) * .03 + (this.temper === 'suspect' ? .12 : 0), 'YXZ')
    // The hat swings after
    const ax = (this.head.position.x + this.position.x - this.was.x) / Math.max(dt, .004), az = (this.head.position.z - this.was.z) / Math.max(dt, .004)
    this.was.set(this.head.position.x + this.position.x, 0, this.head.position.z)
    this.tiltSpeed.x += (-this.tilt.x * 60 - this.tiltSpeed.x * 5 + clamp(ax, -14, 14) * 1.3) * dt
    this.tiltSpeed.y += (-this.tilt.y * 60 - this.tiltSpeed.y * 5 - clamp(az, -14, 14) * 1.3) * dt
    this.tilt.addScaledVector(this.tiltSpeed, dt)
    this.hat.rotation.set(this.tilt.y - .05, 0, this.tilt.x + .04)
    this.hat.visible = !act?.bald
    this.pudding.visible = !!act?.pudding

    // Face
    const temper: Temper = act?.temper ?? (c.mode === 'lock' ? 'rage' : c.mode === 'sore' ? 'pain' : c.mode === 'lean' ? 'shock' : c.mode === 'search' ? 'hunt' : c.mode === 'turn' ? 'suspect' : c.mode === 'wipe' ? 'calm' : c.hum % 3 ? 'hum' : 'weep')
    this.temper = temper
    const goal = TEMPERS[temper], m = this.mood
    for (let i = 0; i < goal.length; i++) m[i] = damp(m[i]!, goal[i]!, 9, dt)
    const [smile, open, wide, lift, slope, lid, pupil, stache] = m as [number, number, number, number, number, number, number, number], talk = act?.talk ?? this.talk
    this.mouth.smile.value = smile
    this.mouth.open.value = clamp(open + talk * (.3 + .4 * Math.sin(now * 17) * Math.sin(now * 6.1)) + (temper === 'hum' ? Math.sin(now * 5) * .1 : 0), 0, 1)
    this.mouth.wide.value = wide
    this.red.value = damp(this.red.value, temper === 'rage' ? 1 : temper === 'hunt' ? .35 : 0, 4, dt)
    this.glare.value = damp(this.glare.value, searching && !act ? 1 : 0, 6, dt)
    if ((this.next -= dt) < 0) {
      this.blink = 1
      this.next = 1.6 + (now * 7.3 % 1) * 3
    }
    this.blink = Math.max(0, this.blink - dt * 6)
    const shut = Math.sin(this.blink * Math.PI), look = this.eyes.look.value
    look.x = damp(look.x, clamp(wantYaw - this.yaw, -.5, .5) + (temper === 'suspect' ? Math.sin(now * 3) * .35 : Math.sin(now * .8) * .05), 14, dt)
    look.y = damp(look.y, temper === 'weep' ? .3 : -.12, 10, dt)
    this.eyes.wide.value = pupil
    for (const i of [0, 1]) {
      const way = i ? 1 : -1
      this.lids[i * 2]!.rotation.x = lerp(-1.25, .5, Math.max(lid, shut))
      this.lids[i * 2 + 1]!.rotation.x = lerp(1.2, .1, Math.max(.12 + (temper === 'hunt' || temper === 'rage' ? .25 : 0), shut * .8))
      this.lids[i * 2]!.rotation.z = way * slope * .3
      const brow = this.brows[i]!
      brow.position.y = .56 + lift - shut * .03
      brow.rotation.z = way * -slope * .62
      const half = this.whiskers[i]!
      half.rotation.z = way * (stache * .5 + Math.sin(now * (talk || temper === 'hum' ? 13 : 1.7) + i) * (talk || temper === 'hum' ? .07 : .02))
      half.position.y = -.44 - this.mouth.open.value * .02
    }

    this.reachOut(dt, c, now, t, counter, striking)
    // His gaze
    this.head.updateMatrix()
    this.eye.set(0, .7, 2.9).applyMatrix4(this.head.matrix).add(this.position)
    this.gaze.position.set(c.x, 16.5, back + 2.4)
    this.gaze.target.position.set(c.gx, counter, c.gz)
    this.gaze.target.updateMatrixWorld()
    const far = this.gaze.position.distanceTo(this.gaze.target.position)
    this.gaze.angle = Math.atan((c.r + .35) / far)
    this.gaze.intensity = damp(this.gaze.intensity, searching && !act ? 9 + (c.mode === 'lock' ? 5 : 0) + Math.sin(now * 9) * .6 : 0, 8, dt)
  }

  private reachOut(dt: number, c: Cook, now: number, t: number, counter: number, striking: string) {
    const act = this.acting, { hit } = c, at = [new Vector3(), new Vector3()] as const, back = this.turn > .5
    const home = (i: number) => {
      const way = i ? 1 : -1
      // At his pots: one hand stirs, the other holds on. Facing us: knuckles on the counter's edge.
      const spot = back ? new Vector3(-way * 3.4 + (i ? 0 : Math.sin(now * 5) * 1.1), 3.4 + (i ? 0 : .5), -8.5 + (i ? 0 : Math.cos(now * 5) * .9)) : new Vector3(way * 6.4, counter + 1.15, 9 + Math.sin(now * 1.6 + i) * .05)
      return spot
    }
    at[0].copy(act?.left ? new Vector3(...act.left).sub(this.position) : home(0))
    at[1].copy(act?.right ? new Vector3(...act.right).sub(this.position) : home(1))
    let grip: keyof typeof GRIPS = act?.grip ?? (back ? 'fist' : 'soft'), flat = 0
    let tool: 'masher' | 'whisk' | 'none' = act ? act.tool ?? 'none' : back ? 'whisk' : 'none'
    let press = 0
    this.rag.visible = striking === 'cloth' && hit.t > WARN.cloth - 46
    if (striking === 'hand' || striking === 'masher') {
      // Up, a breath, and down. The last bit is fast.
      const warn = WARN[striking as 'hand'], up = ease(hit.t, 0, 30), wind = ease(hit.t, warn - 34, warn - 12), fall = clamp((hit.t - (warn - 9)) / 9, 0, 1) ** 2.4, off = ease(hit.t, warn + 34, warn + 55), low = striking === 'hand' ? .62 : 0
      const high = lerp(lerp(7 * up, 10.5, wind), low, fall) + off * 7, i = 1
      at[i].set(hit.x - this.position.x, counter + high, hit.z - this.position.z)
      flat = 1 - off
      press = fall
      if (striking === 'masher') {
        tool = 'masher'
        grip = 'fist'
        at[i].y += 9
      } else grip = fall > .8 ? 'flat' : 'claw'
      at[0].set(-6.4, counter + 1.2, 9)
    } else if (this.rag.visible) {
      const come = ease(hit.t, WARN.cloth - 46, WARN.cloth - 8), y = counter + 7 * (1 - come)
      this.rag.position.set(hit.x - this.position.x + Math.sin(now * 14) * .1, y, 0 - this.position.z)
      this.rag.rotation.z = Math.sin(now * 11) * .03
      at[0].set(hit.x - this.position.x - .2, y + 1.75, -4 - this.position.z)
      at[1].set(hit.x - this.position.x + .2, y + 1.75, 3 - this.position.z)
      grip = 'flat'
      flat = 1
    } else if (c.mode === 'sore' && !act) {
      // He shakes the sore hand and holds it
      at[1].set(2 + Math.sin(now * 30) * .7, 9 + Math.sin(now * 23) * .4, 7.5)
      at[0].set(.2, 8.4, 7.4)
      grip = 'claw'
    } else if (c.mode === 'lean' && !act) {
      at[0].set(-8, counter + .7, 11.5 + Math.sin(now * 9) * .3)
      at[1].set(8, counter + .7, 11.5 + Math.cos(now * 9) * .3)
      grip = 'claw'
      flat = 1
    }
    for (const i of [0, 1] as const) {
      const way = i ? 1 : -1, hand = this.hands[i]!, strikes = i === 1 && striking && striking !== 'cloth'
      const k = 1 - Math.exp(-(strikes ? 40 : 9) * dt)
      hand.position.lerp(at[i], dt ? k : 1)
      const shoulder = new Vector3(way * 5.5, 8.8, 1).applyMatrix4(this.torso.matrix), to = new Vector3(0, 0, 0).subVectors(hand.position, shoulder), far = to.length()
      // Palm down when it strikes or leans; otherwise along the arm
      const pitch = flat ? 0 : back ? -.9 : .15, yaw = Math.atan2(to.x, to.z)
      hand.rotation.set(damp(hand.rotation.x, (strikes || !striking) && !flat ? pitch : 0, 12, dt), dampAngle(hand.rotation.y, yaw, 12, dt), damp(hand.rotation.z, 0, 12, dt), 'YXZ')
      hand.pose(dt, GRIPS[strikes || !striking || striking === 'cloth' ? grip : 'soft'], strikes ? 26 : 10)
      hand.scale.setScalar(1.06)
      hand.scale.y = 1.06 * (1 - (strikes ? press * .12 * (1 - ease(hit.t, WARN[striking as 'hand'] + 4, WARN[striking as 'hand'] + 16)) : 0))
      const wrist = new Vector3(0, .25, -1.9).applyEuler(hand.rotation).add(hand.position), b = this.arms[i]!.userData.bend as Bend, sag = Math.max(0, 19 - far) * .42
      b.a.copy(shoulder)
      b.c.copy(wrist)
      b.b.copy(shoulder).add(wrist).multiplyScalar(.5)
      b.b.x += way * (1.5 + sag * .8)
      b.b.y += strikes ? 3.4 : -sag * .9 + 1.5
    }
    this.masher.visible = tool === 'masher'
    this.whisk.visible = tool === 'whisk'
    const right = this.hands[1]!, left = this.hands[0]!
    if (this.masher.visible) {
      this.masher.position.copy(right.position).add(new Vector3(0, -9, 0))
      this.masher.rotation.set(striking ? (1 - press) * .12 : .3, 0, (1 - press) * .1)
      right.rotation.set(0, right.rotation.y, 0)
    }
    if (this.whisk.visible) {
      const hold = act ? right : left
      this.whisk.position.copy(hold.position).add(new Vector3(0, act ? .8 : -.8, 0))
      this.whisk.rotation.set(act ? 0 : Math.PI + Math.cos(now * 5) * .2, 0, Math.sin(now * 5) * (act ? .05 : .2))
    }
    void t
  }
}
const dampAngle = (from: number, to: number, speed: number, dt: number) => {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from))
  return from + d * (1 - Math.exp(-speed * dt))
}

/** A big soft hand. Fingers point along +z, the palm looks down. */
class Hand extends Group {
  private fingers: [Group, Group][] = []
  private thumb: [Group, Group]
  private now: number[] = [...GRIPS.rest]
  constructor(flesh: Material, white: Material, private way: number) {
    super()
    const put = (to: Object3D, g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => {
      const o = new Mesh(g, m)
      o.position.set(x, y, z)
      o.castShadow = o.receiveShadow = true
      to.add(o)
      return o
    }
    const palm = put(this, bend(new SphereGeometry(1, 40, 30), (v) => {
      v.x *= 1.28 + v.z * .12
      v.y *= .56
      v.z *= 1.2
      if (v.y < 0) v.y *= .8
    }), flesh, 0, .1, -.1)
    palm.rotation.x = .06
    const cuff = put(this, lathe([[1.0, -1.2], [1.16, -1.1], [1.3, .3], [1.34, .5], [1.0, .56]], 40), white, 0, .2, -1.55)
    cuff.rotation.x = Math.PI / 2
    cuff.scale.set(1, 1.3, .82)
    const make = (x: number, z: number, r: number, one: number, two: number) => {
      const root = new Group(), tip = new Group()
      root.position.set(x, .12, z)
      put(root, new CapsuleGeometry(r, one, 10, 20), flesh, 0, 0, one / 2).rotation.x = Math.PI / 2
      tip.position.set(0, 0, one + r * .1)
      const end = put(tip, new CapsuleGeometry(r * .93, two, 10, 20), flesh, 0, 0, two / 2)
      end.rotation.x = Math.PI / 2
      const nail = put(tip, new SphereGeometry(r * .6, 16, 12), flesh, 0, r * .62, two + r * .1)
      nail.scale.set(.9, .35, 1.1)
      root.add(tip)
      this.add(root)
      return [root, tip] as [Group, Group]
    }
    for (let i = 0; i < 4; i++) this.fingers.push(make((i - 1.5) * .64, .85 - Math.abs(i - 1.35) * .12, .37 - (i === 3 || i === 0 ? .03 : 0), [.66, .82, .8, .6][way > 0 ? i : 3 - i]!, [.5, .62, .6, .45][way > 0 ? i : 3 - i]!))
    this.thumb = make(-way * 1.1, .0, .42, .6, .5)
  }
  pose(dt: number, [curl, tip, spread, thumb]: readonly number[], speed = 10) {
    const k = dt ? 1 - Math.exp(-speed * dt) : 1, n = this.now
    ;[curl, tip, spread, thumb].forEach((v, i) => {
      n[i] = lerp(n[i]!, v!, k)
    })
    this.fingers.forEach(([root, end], i) => {
      root.rotation.set(n[0]! * (1 + (i - 1.5) * .05), (i - 1.5) * n[2]! * .6, 0)
      end.rotation.x = n[1]!
    })
    this.thumb[0].rotation.set(n[3]! * .35, -this.way * (1.0 - n[3]! * .25) * 1, 0)
    this.thumb[1].rotation.set(0, this.way * n[3]! * .8, 0)
  }
}
export const gazeShaft = (mats: Mats) => {
  const much = uniform(0), o = new Mesh(new CylinderGeometry(.12, 1, 1, 40, 1, true), mats.shaft('#ff3a1a', f(much).mul(.16)))
  o.frustumCulled = false
  return Object.assign(o, { much: much as unknown as { value: number } })
}
