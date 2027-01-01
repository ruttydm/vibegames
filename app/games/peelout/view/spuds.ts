import { BoxGeometry, CapsuleGeometry, Color, CylinderGeometry, DoubleSide, Group, MathUtils, Mesh, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry, type Material, type Object3D } from 'three/webgpu'
import { float, mix, normalLocal, positionGeometry, positionLocal, smoothstep, texture, uniform, uv, vec2, vec3 } from 'three/tsl'
import { ink, relief } from '../../spud/materials'
import { Potato, type Mood, type Pose } from '../../spud/potato'
import { FRIEND, type Spud } from '../engine'
import { bend, lathe } from './build'
import type { F, Mats, V3 } from './mats'

const { clamp, damp, lerp } = MathUtils
const f = (v: unknown) => v as F, v3 = (v: unknown) => v as V3
/** 0 is Violetta, 1 is Lump */
export type Role = 0 | 1
export const INKS = ['#b06cd8', '#ffb02e'] as const
const put = (to: Object3D, g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => {
  const o = new Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  to.add(o)
  return o
}

/** What a story scene wants of a potato */
export interface Part { mood?: Mood; pose?: Pose; gaze?: [number, number]; talk?: number; speed?: number; lean?: number
  /** Somewhere else than in the rules, and the way it faces */
  at?: [x: number, y: number, z: number, way: number]
}

/** One of the two heroes: the kit's potato in costume, moved by the engine's numbers. */
export class Hero extends Group {
  readonly potato: Potato
  private tumble = new Group()
  private cape?: { blow: { value: number }; lift: { value: number }; time: { value: number } }
  private flour = uniform(0)
  private wet = uniform(0)
  private cold = uniform(0)
  private heat = uniform(0)
  private heading = 0
  private turned = 0
  private rolled = 0
  private cheer = 0
  private shake = 0
  private was = { on: true, vy: 0, hands: -1, held: false }
  private stars = new Group()
  private block: Mesh
  /** Where its hands are, for what it carries */
  readonly grip = new Vector3()
  part?: Part

  constructor(mats: Mats, readonly role: Role) {
    super()
    const violet = role === 0
    this.potato = new Potato(violet
      ? { tone: '#7c4490', kit: '#f3eadb', iris: '#3f9a8a', seed: 3.2, gear: 'none', shape: { size: [.68, 1.04, .62], pear: .16, lumps: .1, eyes: 5 } }
      : { tone: '#c48a4c', kit: '#d8452c', iris: '#7a4a1a', seed: 8.1, gear: 'none', shape: { size: [.84, .92, .74], pear: .2, lumps: .21, eyes: 14 } })
    this.add(this.tumble)
    this.tumble.position.y = .5
    this.tumble.add(this.potato)
    this.potato.scale.setScalar(.47)
    this.potato.position.y = -.5
    if (violet) this.violetta(mats)
    else this.lump(mats)
    this.potato.traverse((o) => {
      if (o instanceof Mesh) this.powder(o.material as Material)
    })
    // Dizzy: peppercorns around the head
    for (let i = 0; i < 4; i++) put(this.stars, new SphereGeometry(.055, 12, 10), mats.once('pepper', () => mats.plain('#2a2220', .6)), Math.cos(i * 1.57) * .42, 0, Math.sin(i * 1.57) * .42)
    this.stars.position.y = 1.3
    this.add(this.stars)
    this.block = put(this, bend(new SphereGeometry(.72, 20, 14), (v) => {
      v.multiplyScalar(1 + Math.sin(v.x * 9) * .04 + Math.cos(v.z * 11 + v.y * 7) * .05)
      v.y = Math.max(-.5, v.y * 1.05)
    }), mats.once('block', () => mats.ice({ see: true, clear: .1 })), 0, .55, 0)
  }

  /** A purple heirloom with the paper frill of a fine cutlet round her neck */
  private violetta(mats: Mats) {
    const { body, head } = this.potato, paper = new MeshPhysicalNodeMaterial({ roughness: .8, sheen: .6, sheenColor: new Color('#fff'), side: DoubleSide }), gold = mats.steel('#f2c040', { rough: .12, stain: .1 })
    paper.colorNode = mix(ink('#cfc4d8'), ink('#fffdf6'), smoothstep(.55, 1.05, f(vec2(positionGeometry.x, positionGeometry.z).length()))) as never
    mats.own(paper)
    // The frill: three rings of pleats
    for (const [r, tall, y, many] of [[1.08, .2, -.36, 26], [.98, .15, -.3, 22]] as const) {
      const ring = new CylinderGeometry(1, 1, 1, many * 8, 5, true)
      bend(ring, (v) => {
        const a = Math.atan2(v.z, v.x), t = v.y + .5, wave = Math.sin(a * many)
        const out = .62 + (r - .62) * t
        v.set(Math.cos(a) * out, wave * tall * t * .55 + t * t * .3, Math.sin(a) * out * .95)
      })
      put(body, ring, paper, 0, y, .01)
    }
    put(body, new TorusGeometry(.645, .05, 10, 64), mats.linen('#5a2a78', { side: false }), 0, -.37, .01).rotation.x = Math.PI / 2
    const gem = put(body, new SphereGeometry(.1, 20, 16), mats.gloss('#38c0a0', { rough: .03 }), 0, -.42, .68)
    gem.scale.z = .6
    put(body, new TorusGeometry(.1, .025, 10, 28), gold, 0, -.42, .69)
    // Lashes, and a little paper crown
    for (const way of [-1, 1]) for (let i = 0; i < 3; i++) {
      const lash = put(body, new CapsuleGeometry(.016, .13, 4, 8), mats.once('lash', () => mats.plain('#1c0f20', .6)), way * (.4 + i * .035), .4 - i * .06, .62 - i * .02)
      lash.rotation.set(.5, 0, way * (-.9 - i * .28))
    }
    const mole = put(body, new SphereGeometry(.028, 12, 10), mats.once('lash', () => mats.plain('#1c0f20', .6)), .3, -.08, .66)
    mole.scale.z = .6
    const crown = new CylinderGeometry(.36, .29, .34, 72, 6, true)
    bend(crown, (v) => {
      const a = Math.atan2(v.z, v.x), t = clamp((v.y + .17) / .34, 0, 1)
      v.y = -.17 + t * (.2 + .16 * Math.abs(Math.sin(a * 5)))
      v.multiplyScalar(1 + t * .05)
    })
    const hat = put(head, crown, paper, 0, 1.06, -.04)
    hat.rotation.set(-.12, 0, .1)
    put(head, new TorusGeometry(.3, .035, 8, 40), gold, 0, .93, -.03).rotation.set(Math.PI / 2 - .12, .1, 0)
  }
  /** A bargain-bin russet: a bump on his cheek and a barcode for a cape */
  private lump(mats: Mats) {
    const { body, head } = this.potato
    const skin = (body.children.find(o => o instanceof Mesh) as Mesh).material as Material
    // The bump
    const bump = put(body, bend(new SphereGeometry(.3, 40, 30), (v) => {
      v.multiplyScalar(1 + Math.sin(v.x * 13) * .03 + Math.cos(v.y * 17) * .03)
    }), skin, .56, -.1, .42)
    bump.scale.set(1, .92, .85)
    for (const [x, y, z, r] of [[-.3, .8, .2, .1], [.12, .93, .05, .07], [-.62, -.3, .35, .09]] as const) put(body, new SphereGeometry(r, 16, 12), skin, x, y, z)
    // Three hairs that never lie down
    for (const [turn, long] of [[-.5, .22], [0, .32], [.45, .2]] as const) put(head, new CapsuleGeometry(.022, long, 4, 8), mats.once('root', () => mats.plain('#6a4426', .8)), turn * .16, .98 + long * .3, 0).rotation.set(-.15, 0, -turn)
    // The cape: a strip of label, tied with string
    const blow = uniform(0), lift = uniform(0), at = uniform(0)
    this.cape = { blow: blow as never, lift: lift as never, time: at as never }
    const g = new PlaneGeometry(1.5, 1.5, 24, 24), m = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: .55 }), t = f(uv().y.oneMinus()), x = f(uv().x.sub(.5).mul(2))
    const wave = f(at.mul(9).sub(t.mul(5)).add(x.mul(1.3)).sin()).mul(t).mul(blow.mul(.16).add(.035))
    const round = f(x.mul(x)).mul(.34), back = f(t.mul(blow.mul(.95).add(.14)).add(wave)), down = f(t.mul(t).mul(blow).mul(-.55).add(t).mul(-1.12)).add(f(t.mul(lift)).mul(1.1))
    m.positionNode = vec3(x.mul(t.mul(.34).add(.62)), down, back.mul(-1).add(round).sub(.02)) as never
    const bar = f(uv().x.mul(34)), code = f(smoothstep(.48, .5, texture(mats.grit, vec2(bar.floor().mul(.0831), .37)).g)), inside = f(smoothstep(.1, .11, uv().x).mul(smoothstep(.9, .89, uv().x)).mul(smoothstep(.22, .23, uv().y)).mul(smoothstep(.84, .83, uv().y)))
    const numbers = f(smoothstep(.5, .55, texture(mats.grit, vec2(uv().x.mul(1.9), .11)).g)).mul(f(smoothstep(.1, .11, uv().x).mul(smoothstep(.9, .89, uv().x)).mul(smoothstep(.1, .11, uv().y)).mul(smoothstep(.17, .16, uv().y)))), red = f(smoothstep(.885, .89, uv().y))
    m.colorNode = mix(mix(ink('#fbf7ea'), ink('#17130f'), inside.mul(code).max(numbers)), ink('#e2452b'), red) as never
    m.normalNode = relief(f(wave.mul(.15))) as never
    mats.own(m)
    const cape = put(body, g, m, 0, .42, -.5)
    cape.frustumCulled = false
    put(body, new TorusGeometry(.66, .035, 8, 48), mats.linen('#e2452b', { side: false }), 0, .36, .06).rotation.set(Math.PI / 2 + .32, 0, 0)
    for (const way of [-1, 1]) {
      const bow = put(body, new TorusGeometry(.09, .03, 8, 20), mats.linen('#e2452b', { side: false }), way * .1, .16, .74)
      bow.scale.set(1.2, .7, 1)
      bow.rotation.z = way * .3
    }
  }
  /** Flour, water, frost and soot over whatever it wears */
  private powder(m: Material) {
    if (m.userData.dusted || !(m instanceof MeshStandardNodeMaterial) || !m.colorNode) return
    m.userData.dusted = true
    const top = f(smoothstep(-.5, .6, normalLocal.y.add(positionLocal.y.mul(.3)))), c = v3(m.colorNode), rough = m.roughnessNode ? f(m.roughnessNode) : f(float(m.roughness))
    const white = f(this.flour).mul(top.mul(.45).add(.55)), ice = f(this.cold).mul(top.mul(.5).add(.3)), dark = f(this.heat)
    m.colorNode = mix(mix(mix(c, c.mul(vec3(.28, .2, .16)), dark.mul(.75)), ink('#fffaf0'), white), ink('#d4f0ff'), ice).mul(f(this.wet).mul(-.22).add(1)) as never
    m.roughnessNode = mix(rough, float(.12), f(this.wet).mul(.75)).add(white.mul(.3)).clamp(.04, 1) as never
    m.needsUpdate = true
  }

  /** What just happened to it */
  feel(kind: string) {
    if (kind === 'did' || kind === 'won' || kind === 'prize') this.cheer = 1.1
    if (kind === 'eyed' || kind === 'spotted' || kind === 'rattle') this.shake = .4
    if (['bop', 'close', 'wiped', 'shock', 'bonk'].includes(kind)) this.potato.thump(1)
  }

  /** a and b are two moments of the same potato, k how far between. */
  update(dt: number, a: Spud, b: Spud, k: number, off: readonly [number, number, number], { face, scared = 0, pushing = false, heavy = false, mood, friend }: { face?: [number, number, number]; scared?: number; pushing?: boolean; heavy?: boolean; mood?: Mood; friend?: Spud } = {}) {
    const far = Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) > 3, from = far ? b : a
    this.position.set(lerp(from.x, b.x, k) + off[0], lerp(from.y, b.y, k) + off[1], lerp(from.z, b.z, k) + off[2])
    this.visible = !b.gone || !!this.part?.at
    if (this.part?.at) this.position.fromArray(this.part.at)
    const { potato } = this, still = b.still > 8, speed = Math.sqrt(b.vx * b.vx + b.vz * b.vz), ground = b.on >= 0 || b.held
    const want = Math.atan2(b.fx, b.fz), before = this.heading
    this.heading = before + Math.atan2(Math.sin(want - before), Math.cos(want - before)) * (1 - Math.exp(-(b.roll ? 40 : 18) * dt))
    this.turned = damp(this.turned, clamp(Math.atan2(Math.sin(this.heading - before), Math.cos(this.heading - before)) / Math.max(dt, .004) * .16, -1, 1), 12, dt)
    if (this.part?.at) this.heading = this.part.at[3]
    this.rotation.y = this.heading

    // Rolling up: the potato turns over its own middle
    const { part } = this
    const curl = b.roll > 0 || b.fly
    if (curl) this.rolled += dt * (b.roll ? 15 : 11) * (b.fly ? .8 : 1)
    else {
      // Finish the turn
      const rest = Math.ceil(this.rolled / (Math.PI * 2) - .02) * Math.PI * 2
      this.rolled = rest - this.rolled < .02 ? 0 : damp(this.rolled, rest, 16, dt)
    }
    this.tumble.rotation.set(b.held ? -Math.PI / 2 : b.stun > 6 && !b.ice ? Math.sin(b.stun * .5) * .25 : this.rolled, 0, b.held ? 0 : Math.sin(this.rolled) * .05)
    this.tumble.position.y = damp(this.tumble.position.y, still && !part ? .32 : .5, 18, dt)
    this.shake = Math.max(0, this.shake - dt)
    this.tumble.position.x = this.shake ? Math.sin(this.shake * 90) * .03 : 0
    // Landing
    if (b.on >= 0 && !this.was.on) potato.thump(clamp(-this.was.vy / 16, .2, 1.3))
    if (b.vy > 7 && this.was.on && b.on < 0) potato.thump(-.55)
    this.was.on = b.on >= 0
    if (b.on < 0) this.was.vy = b.vy
    this.cheer = Math.max(0, this.cheer - dt)
    potato.pose = part?.pose ?? (b.held ? 'fall' : b.fly || b.stun > 4 ? 'fall' : b.hands === FRIEND ? 'overhead' : b.hands >= 0 ? 'overhead' : pushing ? 'push' : this.cheer > 0 ? 'cheer' : !ground && b.vy < -9 ? 'fall' : 'free')
    potato.mood = part?.mood ?? mood ?? (b.ice ? 'sad' : b.stun > 4 ? 'shock' : b.held ? (this.role ? 'happy' : 'shock') : b.fly ? 'shock' : scared > .55 ? 'scared' : still ? 'sleepy' : b.hands === FRIEND ? 'smug' : this.cheer > 0 ? 'happy' : b.roll ? 'angry' : heavy ? 'smug' : 'brave')
    potato.talk = part?.talk ?? 0
    // It looks at what matters: the cook when he searches, its friend when close
    if (part?.gaze) potato.gaze = part.gaze
    else if (face) {
      const dx = face[0] - this.position.x, dy = face[1] - this.position.y - .6, dz = face[2] - this.position.z, yaw = Math.atan2(Math.sin(Math.atan2(dx, dz) - this.heading), Math.cos(Math.atan2(dx, dz) - this.heading))
      potato.gaze = Math.abs(yaw) < 1.7 ? [clamp(yaw / .8, -1, 1), clamp(Math.atan2(dy, Math.hypot(dx, dz)) / .6, -1, 1)] : undefined
    } else potato.gaze = undefined
    void friend
    const motion = b.ice || still ? { speed: 0 } : { speed: part?.speed ?? (b.held ? 1 : speed / 2.5), grounded: ground && !b.fly, climb: b.held ? 0 : b.vy, turn: this.turned }
    potato.update(b.ice ? dt * .05 : dt, motion)
    if (still && !part) {
      // An ordinary potato: arms and legs in, eyes shut
      potato.scale.set(.5, .44, .5)
      for (const o of potato.children) o.visible = o === potato.body
      for (const o of potato.body.children) if (o instanceof Group && o !== potato.head) o.scale.setScalar(o.position.z > .4 && Math.abs(o.position.x) < .4 && o.position.y > 0 ? 1 : .01)
    } else if (this.hidden) {
      potato.scale.setScalar(.47)
      for (const o of potato.children) o.visible = true
      for (const o of potato.body.children) if (o instanceof Group && o !== potato.head) o.scale.set(1, o.position.z > .4 && Math.abs(o.position.x) < .4 && o.position.y > 0 ? 1.14 : 1, o.position.z > .4 && Math.abs(o.position.x) < .4 && o.position.y > 0 ? .82 : 1)
    }
    this.hidden = still && !part
    if (this.cape) {
      this.cape.time.value += dt * (1 + speed * .22)
      this.cape.blow.value = damp(this.cape.blow.value, clamp(speed / 8, 0, 1.2), 7, dt)
      this.cape.lift.value = damp(this.cape.lift.value, ground ? 0 : clamp(-b.vy * .06, -.2, 1), 9, dt)
    }
    // What sticks to it
    this.flour.value = damp(this.flour.value, b.flour ? Math.min(1, b.flour / 60) * .96 : 0, 5, dt)
    this.wet.value = damp(this.wet.value, b.wet || b.swim ? 1 : 0, 4, dt)
    this.cold.value = damp(this.cold.value, b.ice ? .9 : 0, 3, dt)
    this.heat.value = damp(this.heat.value, b.hot ? .9 : 0, 5, dt)
    this.stars.visible = b.stun > 10 && !b.ice
    this.stars.rotation.y += dt * 7
    this.block.visible = b.ice
    potato.updateMatrixWorld()
    potato.grip.getWorldPosition(this.grip)
    this.grip.y += .18
  }
  private hidden = false
}

/** The gold: a fat coin with a paper edge and the letter it is all about */
export function sticker(mats: Mats) {
  const o = new Group(), gold = mats.once('gold', () => mats.gilt()), deep = mats.once('gold-letter', () => mats.gloss('#b8261a', { rough: .2 }))
  const edge = bend(new CylinderGeometry(.5, .5, .1, 192, 1), (v) => {
    const a = Math.atan2(v.z, v.x), r = Math.hypot(v.x, v.z)
    if (r > .4) {
      const k = 1 + Math.sin(a * 24) * .035
      v.x *= k
      v.z *= k
    }
  })
  put(o, edge, gold).rotation.x = Math.PI / 2
  for (const way of [-1, 1]) {
    put(o, new TorusGeometry(.375, .025, 10, 64), deep, 0, 0, way * .05)
    put(o, lathe([[0, 0], [.34, 0], [.33, .025], [0, .03]], 48), gold, 0, 0, way * .045).rotation.x = way * Math.PI / 2
    const a = new Group()
    a.position.z = way * .085
    a.rotation.y = way < 0 ? Math.PI : 0
    for (const side of [-1, 1]) put(a, new BoxGeometry(.075, .42, .03), deep, side * .088, .01, 0).rotation.z = side * .38
    put(a, new BoxGeometry(.11, .06, .03), deep, 0, .185, 0)
    put(a, new BoxGeometry(.2, .06, .03), deep, 0, -.055, 0)
    o.add(a)
  }
  return o
}
