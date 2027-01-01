import { BoxGeometry, type BufferAttribute, type BufferGeometry, CapsuleGeometry, CylinderGeometry, Group, LatheGeometry, MathUtils, Mesh, MeshPhysicalNodeMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3, type ColorRepresentation, type Material, type NodeFrame, type Node } from 'three/webgpu'
import { cross, float, mix, normalGeometry, positionGeometry, smoothstep, transformNormalToView, uniform, vec3 } from 'three/tsl'
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { cloth, ink, metal, moved, paint, skin } from './materials'

const perlin = new ImprovedNoise()
const { clamp, damp, lerp } = MathUtils
/** Seeded chance for shapes and the screen. Never for a rule: the engine has its own. */
export function dice(seed: number) {
  let s = Math.abs(Math.floor(seed * 7919)) % 2147483646 + 1
  return (least = 0, most = 1) => {
    s = s * 16807 % 2147483647
    return least + (most - least) * s / 2147483647
  }
}

export interface Lump { size?: [number, number, number]; seed?: number; lumps?: number; eyes?: number; detail?: number; pear?: number }
/** A potato's shape: uneven, a bit pear-like, with real potato eyes. About 2 units high. */
export function lump({ size = [.76, .98, .68], seed = 1, lumps = .15, eyes = 9, detail = 96, pear = .1 }: Lump = {}) {
  const g = new SphereGeometry(1, detail, Math.round(detail * .75)), p = g.attributes.position as BufferAttribute, v = new Vector3(), roll = dice(seed)
  const pits = Array.from({ length: eyes }, () => {
    // Keep them off the face
    const d = new Vector3()
    do d.set(roll(-1, 1), roll(-1, 1), roll(-1, 1)).normalize(); while (d.z > .55)
    return d
  })
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize()
    const calm = (1 - .65 * Math.max(0, v.z) ** 2) * (1 - .6 * v.y ** 4)
    let r = 1 + calm * (lumps * 1.6 * perlin.noise(v.x * 1.25 + seed * 3.7, v.y * 1.25, v.z * 1.25 - seed) + .035 * perlin.noise(v.x * 4, v.y * 4 + seed, v.z * 4))
    for (const q of pits) {
      const d = v.distanceTo(q)
      if (d < .2) r += .035 * Math.exp(-((d - .12) ** 2) / .0012) - .05 * Math.exp(-(d * d) / .004)
    }
    const fat = 1 - pear * v.y
    p.setXYZ(i, v.x * r * size[0] * fat, v.y * r * size[1], v.z * r * size[2] * fat)
  }
  g.computeVertexNormals()
  // Close the seam of the sphere
  const n = g.attributes.normal as BufferAttribute, row = detail + 1
  for (let y = 0; y < p.count / row; y++) {
    const a = y * row, b = a + detail
    v.fromBufferAttribute(n, a).add(new Vector3().fromBufferAttribute(n, b)).normalize()
    n.setXYZ(a, v.x, v.y, v.z)
    n.setXYZ(b, v.x, v.y, v.z)
  }
  return g
}

// Noodle limbs: one cylinder, bent along a curve in the vertex shader.
interface Bend { a: Vector3; b: Vector3; c: Vector3 }
const bendOf = (key: keyof Bend) => uniform(new Vector3()).onObjectUpdate((frame: NodeFrame) => (frame.object!.userData.bend as Bend)[key] as never) as unknown as Node<'vec3'>
function noodle(tone: ColorRepresentation) {
  const m = skin(tone, { scale: 1.3, dirt: .2 })
  const a = bendOf('a'), b = bendOf('b'), c = bendOf('c'), t = positionGeometry.y.add(.5)
  const q = a.mul(t.oneMinus().mul(t.oneMinus())).add(b.mul(t.mul(t.oneMinus()).mul(2))).add(c.mul(t.mul(t)))
  const along = b.sub(a).mul(t.oneMinus()).add(c.sub(b).mul(t)).normalize()
  const side = cross(along, vec3(.02, .05, 1)).normalize(), up = cross(side, along)
  const spread = (v: Node<'vec3'>) => side.mul(v.x).add(up.mul(v.z))
  m.positionNode = moved(q.add(spread(positionGeometry as never).mul(mix(float(1.18), float(.9), smoothstep(0, .5, t)))) as never) as never
  // The normal follows the bend; skin detail would need the bent shape, so limbs stay smooth.
  m.normalNode = transformNormalToView(spread(normalGeometry as never)).normalize() as never
  return m
}
const limbShape = new CylinderGeometry(.085, .085, 1, 14, 18, true)

const eyeBall = new SphereGeometry(.2, 40, 30)
function eyeMaterial(iris: ColorRepresentation) {
  const look = uniform(new Vector2()), wide = uniform(1)
  const m = new MeshPhysicalNodeMaterial({ roughness: .22, clearcoat: 1, clearcoatRoughness: .03 })
  const d = positionGeometry.normalize(), to = vec3(look.x, look.y, 1).normalize(), r = d.sub(to).length()
  const ring = smoothstep(.56, .52, r), pupil = smoothstep(wide.mul(.3).add(.02), wide.mul(.3).sub(.02), r)
  const fibres = d.sub(to).x.atan(d.sub(to).y).mul(17).sin().mul(.12).add(1)
  const shade = mix(ink('#fffaf0'), ink('#f0c8b0'), smoothstep(.8, 1.5, r))
  m.colorNode = mix(mix(shade, ink(iris).mul(fibres).mul(smoothstep(.56, .3, r).mul(.9).add(.35)), ring), ink('#0b0605'), pupil) as never
  const spark = smoothstep(.13, .1, d.sub(to.add(vec3(.2, .26, 0)).normalize()).length()).add(smoothstep(.065, .045, d.sub(to.add(vec3(-.2, -.18, 0)).normalize()).length()).mul(.5))
  m.emissiveNode = vec3(spark.mul(1.1)) as never
  return Object.assign(m, { look, wide })
}

export type Mood = 'happy' | 'brave' | 'angry' | 'scared' | 'sad' | 'smug' | 'shock' | 'sleepy'
//                                  smile open wide  brow lift, brow slope, lid, lower lid, pupil
const MOODS: Record<Mood, number[]> = {
  happy: [.9, .6, 1, .05, .12, 0, .14, 1.1], brave: [.45, 0, 1, -.02, -.3, .18, .1, 1], angry: [-.8, .3, 1.05, -.07, -.62, .3, .16, .8],
  scared: [-.55, .4, .8, .11, .5, 0, 0, .62], sad: [-.9, 0, .8, .03, .55, .26, 0, 1.2], smug: [.75, 0, .85, .03, -.14, .42, .2, 1],
  shock: [0, 1, .55, .15, .2, 0, 0, .55], sleepy: [.1, .1, .7, -.03, .2, .62, .1, 1]
}
/** Where the hands go. `free` swings with the feet. */
export type Pose = 'free' | 'carry' | 'overhead' | 'cheer' | 'push' | 'hold' | 'throw' | 'fall' | 'salute'
const POSES: Record<Exclude<Pose, 'free'>, [number, number, number][]> = {
  carry: [[-.36, 1.02, .88], [.36, 1.02, .88]], overhead: [[-.42, 2.5, .1], [.42, 2.5, .1]], cheer: [[-1.05, 2.3, .1], [1.05, 2.3, .1]],
  push: [[-.4, 1.35, 1.08], [.4, 1.35, 1.08]], hold: [[-.3, 1.55, 1], [.45, 1.2, .95]], throw: [[-.75, 1.5, .5], [.5, 2.1, 1]], fall: [[-1.25, 1.95, -.2], [1.25, 1.95, -.2]], salute: [[-.95, .85, .1], [.5, 2.02, .55]]
}

export interface PotatoOptions {
  tone?: ColorRepresentation
  kit?: ColorRepresentation
  iris?: ColorRepresentation
  seed?: number
  shape?: Lump
  /** What to wear. Build your own and add it to `potato.head` or `potato.body`. */
  gear?: 'goggles' | 'pot' | 'none'
  /** Triangles: lower for a crowd */
  detail?: number
}
export interface Motion {
  /** Ground speed in potato heights a second: 0 stands, 1 walks, 3 runs */
  speed?: number
  grounded?: boolean
  /** Up is positive; drives stretch and squash */
  climb?: number
  /** Turning, -1 to 1, leans into it */
  turn?: number
}

/** A potato that walks, breathes, blinks and feels things. Feet at y = 0, facing +z, about 2.4 high with a helmet. */
export class Potato extends Group {
  /** Squashes and leans; the face, arms and clothes hang on it. */
  readonly body = new Group()
  /** For hats */
  readonly head = new Group()
  /** Put a carried thing here; it sits between the hands. */
  readonly grip = new Group()
  mood: Mood = 'brave'
  pose: Pose = 'free'
  /** Where the eyes point: -1 to 1 each way. Set `gaze` to undefined to look around. */
  gaze?: [number, number]
  /** 0 to 1, moves the mouth */
  talk = 0
  /** Push this up for a knock; it springs back. */
  private squash = 0
  private speedOfSquash = 0
  private phase = 0
  private clock: number
  private blink = 0
  private nextBlink = 1
  private wander: [number, number] = [0, 0]
  private nextLook = 1
  private face = [...MOODS.brave]
  private lean = 0
  private pitch = 0
  private air = 0
  private lastClimb = 0
  private eyes: Mesh[] = []
  private lids: Group[] = []
  private brows: Mesh[] = []
  private hands: Group[] = []
  private feet: Group[] = []
  private arms: Mesh[] = []
  private legs: Mesh[] = []
  private skinned
  private eye
  private roll
  private owned: (Material | BufferGeometry)[] = []

  constructor({ tone = '#c8975c', kit = '#e4412f', iris = '#4a7a3a', seed = 1, shape, gear = 'goggles', detail = 96 }: PotatoOptions = {}) {
    super()
    this.roll = dice(seed + .5)
    this.clock = this.roll(0, 50)
    this.skinned = skin(tone, { face: { y: -.17 } })
    this.eye = eyeMaterial(iris)
    const limb = noodle(tone), lid = skin(tone, { scale: 1.4, dirt: 0 }), kitPaint = paint(kit, { scale: 1.5, wear: .35 }), rubber = cloth('#2c211c', { weave: 300 }), glove = cloth('#ead6ae'), hair = cloth('#3a2014', { weave: 90 }), sleeve = cloth(kit)
    const torso = lump({ seed, detail, ...shape })
    this.owned.push(this.skinned, this.eye, limb, lid, kitPaint, rubber, glove, hair, sleeve, torso)
    const add = (to: Group, g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => {
      const o = new Mesh(g, m)
      o.position.set(x, y, z)
      o.castShadow = o.receiveShadow = true
      to.add(o)
      if (g !== limbShape && g !== eyeBall) this.owned.push(g)
      return o
    }
    this.add(this.body)
    this.body.position.y = 1.38
    this.body.add(this.head, this.grip)
    add(this.body, torso, this.skinned)
    const lidShape = new SphereGeometry(.214, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), browShape = new CapsuleGeometry(.042, .2, 6, 14), ball = new SphereGeometry(.15, 24, 18), thumb = new CapsuleGeometry(.055, .09, 6, 12), cuff = new TorusGeometry(.1, .042, 10, 24)
    const bootShape = new RoundedBoxGeometry(.32, .26, .52, 5, .12), sole = new RoundedBoxGeometry(.345, .08, .53, 3, .035), shaft = new CylinderGeometry(.125, .14, .2, 24)
    for (const side of [-1, 1]) {
      const socket = new Group()
      socket.position.set(side * .235, .24, .525)
      socket.rotation.y = side * .1
      socket.scale.set(1, 1.14, .82)
      this.body.add(socket)
      const eye = add(socket, eyeBall, this.eye)
      eye.castShadow = false
      this.eyes.push(eye)
      const upper = new Group(), lower = new Group()
      add(upper, lidShape, lid)
      add(lower, lidShape, lid).rotation.x = Math.PI
      socket.add(upper, lower)
      this.lids.push(upper, lower)
      const brow = add(this.body, browShape, hair, side * .25, .56, .62)
      this.brows.push(brow)
      const hand = new Group(), palm = add(hand, ball, glove)
      palm.scale.set(.95, 1.08, .8)
      add(hand, thumb, glove, -side * .12, .07, .05).rotation.z = side * .7
      add(hand, cuff, sleeve, 0, -.1, 0).rotation.x = Math.PI / 2
      this.body.add(hand)
      this.hands.push(hand)
      const foot = new Group()
      add(foot, bootShape, kitPaint, 0, .17, .09)
      add(foot, sole, rubber, 0, .045, .09)
      add(foot, shaft, kitPaint, 0, .31, -.03)
      this.add(foot)
      this.feet.push(foot)
      for (const [list, to] of [[this.arms, this.body], [this.legs, this]] as const) {
        const o = add(to, limbShape, limb)
        o.userData.bend = { a: new Vector3(), b: new Vector3(), c: new Vector3() } satisfies Bend
        // Bent in the shader, so its own bounds are wrong.
        o.frustumCulled = false
        list.push(o)
      }
    }
    if (gear !== 'none') this.dress(gear, kit, add)
    this.update(0)
  }

  private dress(gear: 'goggles' | 'pot', kit: ColorRepresentation, add: (to: Group, g: BufferGeometry, m: Material, x?: number, y?: number, z?: number) => Mesh) {
    const brass = metal('#e0a83e', { scale: 2 }), leather = cloth('#5a3420', { weave: 260 }), woven = cloth(kit, { weave: 95 })
    this.owned.push(brass, leather, woven)
    if (gear === 'goggles') {
      const strap = add(this.head, new TorusGeometry(.53, .06, 12, 64), leather, 0, .7, -.02)
      strap.rotation.x = Math.PI / 2 - .16
      strap.scale.set(1, .9, 1.1)
      const glass = new MeshPhysicalNodeMaterial({ color: '#2c93b4', roughness: .05, clearcoat: 1, metalness: .2, emissive: '#0d3c4e' }), rim = new TorusGeometry(.165, .045, 14, 36), pane = new SphereGeometry(.17, 28, 14, 0, Math.PI * 2, 0, 1.1)
      this.owned.push(glass)
      for (const side of [-1, 1]) {
        const cup = new Group()
        cup.position.set(side * .2, .83, .47)
        cup.rotation.set(-.55, side * .16, 0)
        add(cup, rim, brass)
        const lens = add(cup, pane, glass, 0, 0, -.06)
        lens.rotation.x = Math.PI / 2
        lens.scale.y = .7
        this.head.add(cup)
      }
      add(this.head, new BoxGeometry(.1, .05, .05), brass, 0, .84, .53)
      for (const [size, y, tip] of [[.715, -.53, .07], [.7, -.4, -.05]] as const) {
        const wrap = add(this.body, new TorusGeometry(size, .095, 16, 72), woven, 0, y, .01)
        wrap.rotation.set(Math.PI / 2 + tip, tip * .8, 0)
        wrap.scale.set(1, .93, 1.05)
      }
      for (const [x, turn] of [[-.22, .3], [-.02, -.12]] as const) {
        const tail = add(this.body, new RoundedBoxGeometry(.22, .62, .07, 3, .03), woven, x, -.58, -.82)
        tail.rotation.set(-.85, 0, turn)
        tail.userData.tail = turn
      }
    } else {
      const shell = [[0, .42], [.44, .36], [.59, .2], [.64, -.01], [.7, -.055], [.77, -.07], [.765, -.035], [.7, 0], [.685, .1], [.66, .24], [.61, .33], [.53, .41], [.42, .46], [.28, .49], [.14, .5], [0, .503]].map(([x, y]) => new Vector2(x, y))
      const enamel = paint(kit, { scale: 1.2, wear: .8 })
      this.owned.push(enamel)
      const pot = new Group()
      pot.position.set(0, .6, -.02)
      pot.rotation.set(-.12, .5, .05)
      pot.scale.set(1.04, 1.16, 1)
      add(pot, new LatheGeometry(shell, 72), enamel)
      const handle = add(pot, new CapsuleGeometry(.055, .5, 8, 16), enamel, 1.02, .0, 0)
      handle.rotation.z = Math.PI / 2
      add(pot, new TorusGeometry(.07, .025, 10, 24), brass, 1.36, 0, 0)
      for (const a of [-.16, .16]) add(pot, new SphereGeometry(.035, 12, 10), brass, .75, .05, a)
      this.head.add(pot)
      const belt = add(this.body, new TorusGeometry(.755, .065, 12, 72), leather, 0, -.4, .01)
      belt.rotation.x = Math.PI / 2
      belt.scale.set(1, .92, 1.3)
      add(this.body, new RoundedBoxGeometry(.25, .2, .06, 3, .025), brass, 0, -.4, .73)
    }
  }

  /** Land, get hit, be picked up: 1 is a big thump, negative stretches. */
  thump(power = 1) {
    this.speedOfSquash += power * 7
  }

  update(dt: number, { speed = 0, grounded = true, climb = 0, turn = 0 }: Motion = {}) {
    dt = Math.min(dt, .05)
    this.clock += dt
    const t = this.clock, run = clamp(speed / 3, 0, 1.3), moving = clamp(speed * 2, 0, 1)
    if (grounded && this.air > .12) this.thump(clamp(-this.lastClimb / 9, .25, 1.2))
    this.air = grounded ? 0 : this.air + dt
    this.lastClimb = climb
    // Squash is a spring, and volume stays the same.
    this.speedOfSquash += (-this.squash * 210 - this.speedOfSquash * 13) * dt
    this.squash = clamp(this.squash + this.speedOfSquash * dt, -.4, .45)
    this.phase += dt * (speed ? 5 + speed * 3.1 : 0)
    const step = Math.sin(this.phase), bob = Math.abs(Math.cos(this.phase)) * moving * (.05 + run * .09)
    const breath = Math.sin(t * 2.3) * .012 * (1 - moving), stretch = grounded ? 0 : clamp(Math.abs(climb) * .018, 0, .14)
    const tall = 1 - this.squash + breath + stretch - bob * .25, thick = 1 / Math.sqrt(tall)
    this.body.scale.set(thick, tall, thick)
    this.body.position.y = 1.38 * (1 - this.squash * .55) + bob + breath
    this.lean = damp(this.lean, -turn * .28 * moving, 9, dt)
    this.pitch = damp(this.pitch, run * .24 + (grounded ? 0 : clamp(-climb * .012, -.2, .2)), 9, dt)
    this.body.rotation.set(this.pitch, step * .09 * moving, this.lean + step * .07 * moving + Math.sin(t * 1.1) * .015)

    for (const i of [0, 1]) {
      const side = i ? 1 : -1, foot = this.feet[i]!, beat = this.phase + (i ? Math.PI : 0), lift = Math.max(0, Math.cos(beat)) * moving
      if (grounded) {
        foot.position.set(side * (.29 - run * .05), lift * (.16 + run * .26), -Math.sin(beat) * -.0 + Math.sin(beat) * moving * (.24 + run * .36))
        foot.rotation.set(-Math.sin(beat - .6) * -moving * (.25 + run * .5), side * .16 * (1 - moving), 0)
      } else {
        foot.position.set(side * .33, damp(foot.position.y, climb > 0 ? .12 : .34, 10, dt), damp(foot.position.z, side * .18, 10, dt))
        foot.rotation.set(damp(foot.rotation.x, climb > 0 ? .7 : -.2, 10, dt), 0, 0)
      }
      const hip = (this.legs[i]!.userData.bend as Bend), top = this.body.position
      hip.a.set(side * .3, top.y - .74 * tall, 0)
      hip.c.set(foot.position.x, foot.position.y + .36, foot.position.z - .03)
      hip.b.copy(hip.a).add(hip.c).multiplyScalar(.5)
      hip.b.z += .1 + lift * .22
      hip.b.x += side * .05

      const hand = this.hands[i]!, arm = this.arms[i]!.userData.bend as Bend
      let x = side * (1.0 + run * .05), y = -.34 + run * .22 + Math.abs(step) * .1 * moving, z = -Math.sin(beat) * moving * (.3 + run * .5) + .12
      if (this.pose !== 'free') {
        [x, y, z] = POSES[this.pose][i]!
        y -= 1.38
        if (this.pose === 'cheer') y += Math.abs(Math.sin(t * 9 + i * .5)) * .22
        if (this.pose === 'fall') {
          y += Math.sin(t * 24 + i * 2) * .28
          z += Math.cos(t * 24 + i * 2) * .22
        }
        if (this.pose === 'push') z += step * side * .05
      } else if (!moving) y += Math.sin(t * 2.3 + .4) * .018
      const k = 1 - Math.exp(-(this.pose === 'throw' ? 34 : 17) * dt) || (dt ? 0 : 1)
      hand.position.set(lerp(hand.position.x, x, k), lerp(hand.position.y, y, k), lerp(hand.position.z, z, k))
      arm.a.set(side * .66, .02, .04)
      arm.c.copy(hand.position)
      arm.b.copy(arm.a).add(arm.c).multiplyScalar(.5)
      arm.b.x += side * .2
      arm.b.y -= .16
      hand.rotation.set(-z * .5, 0, side * clamp(.5 - (y + .3) * .5, -.4, .6))
    }
    this.grip.position.copy(this.hands[0]!.position).add(this.hands[1]!.position).multiplyScalar(.5)
    if (this.pose === 'overhead') this.grip.position.y += .18

    // The face
    const goal = MOODS[this.mood], face = this.face
    for (let i = 0; i < goal.length; i++) face[i] = damp(face[i]!, goal[i]!, 13, dt || 1)
    const [smile, open, wide, lift, slope, lid, under, pupil] = face as [number, number, number, number, number, number, number, number]
    const mouth = this.skinned.mouth!
    mouth.smile.value = smile
    mouth.open.value = clamp(open + this.talk * (.35 + .35 * Math.sin(t * 19) * Math.sin(t * 7.3)), 0, 1)
    mouth.wide.value = wide
    if ((this.nextBlink -= dt) < 0) {
      this.blink = 1
      this.nextBlink = this.roll(1.2, 4.5)
    }
    this.blink = Math.max(0, this.blink - dt * 7)
    if ((this.nextLook -= dt) < 0) {
      this.wander = [this.roll(-.45, .45), this.roll(-.15, .2)]
      this.nextLook = this.roll(.7, 2.6)
    }
    const [gx, gy] = this.gaze ?? this.wander, eye = this.eye.look.value
    eye.set(damp(eye.x, gx * .75, 20, dt || 1), damp(eye.y, gy * .6, 20, dt || 1))
    this.eye.wide.value = pupil
    const shut = Math.sin(this.blink * Math.PI)
    for (const i of [0, 1]) {
      const side = i ? 1 : -1
      // 0 is open behind the brow, 1 closes over the eye.
      this.lids[i * 2]!.rotation.x = lerp(-1.4, .42, Math.max(lid - gy * .08, shut))
      this.lids[i * 2 + 1]!.rotation.x = lerp(1.25, .1, Math.max(under, shut * .8))
      this.lids[i * 2]!.rotation.z = side * slope * .32
      const brow = this.brows[i]!
      brow.position.y = .555 + lift - shut * .02
      brow.rotation.z = Math.PI / 2 - side * slope * .8
      brow.rotation.y = side * .32
    }
    for (const o of this.body.children) if (o.userData.tail !== undefined) o.rotation.x = -.5 - run * .9 - Math.sin(t * (4 + run * 9) + o.userData.tail) * (.06 + run * .14)
  }

  override dispose() {
    for (const thing of this.owned) thing.dispose()
  }
}
