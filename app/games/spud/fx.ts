import { AdditiveBlending, Color, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Quaternion, RingGeometry, SpriteNodeMaterial, Vector3, type BufferGeometry, type ColorRepresentation, type Material, type Node, type WebGPURenderer } from 'three/webgpu'
import { atan, cameraViewMatrix, deltaTime, Fn, hash, If, instancedArray, instanceIndex, mix, smoothstep, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import { dice } from './potato'

export interface Burst {
  at: [number, number, number]
  count?: number
  /** Which way they fly, and how far they fan out around it */
  go?: [number, number, number]
  spread?: number
  size?: number
  life?: number
  tone?: ColorRepresentation
}
/** Sparks, embers and splinters of light that live on the graphics card: thousands cost next to nothing. They bounce on `floor`. */
export class Sparks extends Mesh<PlaneGeometry, SpriteNodeMaterial> {
  private next = 0
  private queue: Required<Burst>[] = []
  private u = { from: uniform(0), count: uniform(0), at: uniform(new Vector3()), go: uniform(new Vector3()), spread: uniform(1), size: uniform(1), life: uniform(1), tone: uniform(new Color()), seed: uniform(0), pace: uniform(1) }
  private spawn
  private move
  constructor(private most = 4096, { gravity = 16, floor = 0, drag = .6 } = {}) {
    const place = instancedArray(most, 'vec4'), speed = instancedArray(most, 'vec4'), tint = instancedArray(most, 'vec4'), m = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending })
    super(new PlaneGeometry(1, 1), m)
    const { u } = this, i = instanceIndex
    // place.w is the age from 0 to 1, speed.w the life in seconds, tint.w the size.
    this.spawn = Fn(() => {
      const at = i.toFloat().sub(u.from).add(most).mod(most)
      If(at.lessThan(u.count), () => {
        const r = (k: number) => hash(i.add(u.seed.toUint()).add(k * 7919)), a = r(1).mul(6.283), h = r(2).mul(2).sub(1), flat = h.mul(h).oneMinus().sqrt()
        const ball = vec3(a.cos().mul(flat), h, a.sin().mul(flat)).mul(r(3).pow(.6).mul(u.spread))
        place.element(i).assign(vec4(u.at, 0))
        speed.element(i).assign(vec4(u.go.mul(r(4).mul(.7).add(.5)).add(ball), u.life.mul(r(5).mul(.8).add(.4))))
        tint.element(i).assign(vec4(u.tone.mul(r(6).mul(.5).add(.75)) as never, u.size.mul(r(7).mul(.8).add(.5))))
      })
    })().compute(most)
    this.move = Fn(() => {
      const p = place.element(i), v = speed.element(i), dt = deltaTime.min(.05).mul(u.pace)
      If(p.w.lessThan(1).and(v.w.greaterThan(0)), () => {
        v.xyz.mulAssign(dt.mul(-drag).exp())
        v.y.subAssign(dt.mul(gravity))
        p.xyz.addAssign(v.xyz.mul(dt))
        If(p.y.lessThan(floor + .05).and(v.y.lessThan(0)), () => {
          p.y.assign(floor + .05)
          v.y.mulAssign(-.38)
          v.x.mulAssign(.6)
          v.z.mulAssign(.6)
        })
        p.w.addAssign(dt.div(v.w))
      })
    })().compute(most)
    const p = place.toAttribute() as unknown as Node<'vec4'>, v = speed.toAttribute() as unknown as Node<'vec4'>, c = tint.toAttribute() as unknown as Node<'vec4'>
    const view = cameraViewMatrix.mul(vec4(v.xyz, 0)).xy, fast = view.length(), alive = smoothstep(1, .75, p.w).mul(v.w.greaterThan(0).select(1, 0))
    m.positionNode = p.xyz as never
    m.rotationNode = atan(view.y, view.x) as never
    // Stretched along its path, like a spark on film
    m.scaleNode = vec2(c.w.add(fast.mul(.028)), c.w).mul(alive) as never
    const d = uv().sub(.5).mul(2), heart = smoothstep(1, 0, d.length())
    m.colorNode = vec4(mix(c.rgb, vec3(1, .96, .85), heart.mul(p.w.oneMinus())).mul(heart.mul(3.2)), heart.mul(alive)) as never
    this.count = most
    this.frustumCulled = false
    this.renderOrder = 7
  }
  burst({ at, count = 60, go = [0, 4, 0], spread = 6, size = .12, life = .9, tone = '#ffb03a' }: Burst) {
    if (this.queue.length < 10) this.queue.push({ at, count, go, spread, size, life, tone })
  }
  /** `pace` below 1 is slow motion. */
  update(renderer: WebGPURenderer, pace = 1) {
    const { u } = this
    u.pace.value = pace
    for (const b of this.queue.splice(0)) {
      u.from.value = this.next
      u.count.value = b.count
      u.at.value.set(...b.at)
      u.go.value.set(...b.go)
      u.spread.value = b.spread
      u.size.value = b.size
      u.life.value = b.life
      u.tone.value.set(b.tone)
      u.seed.value = (u.seed.value + 12347) % 1e6
      this.next = (this.next + b.count) % this.most
      void renderer.compute(this.spawn)
    }
    void renderer.compute(this.move)
  }
}

interface Scrap { kind: number; p: Vector3; v: Vector3; q: Quaternion; spin: Vector3; size: number; age: number; life: number; float: number }
/** Pieces that break off, tumble, bounce and lie there for a while. Each shape is one draw. */
export class Scraps {
  readonly meshes: InstancedMesh[]
  private list: Scrap[] = []
  private roll = dice(5)
  private slot = new Map<number, number>()
  constructor(shapes: [BufferGeometry, Material][], private floor: (x: number, z: number) => number = () => 0, private most = 90) {
    this.meshes = shapes.map(([shape, material]) => {
      const o = new InstancedMesh(shape, material, most)
      o.castShadow = o.receiveShadow = true
      o.frustumCulled = false
      o.count = 0
      return o
    })
  }
  /** `float` above 0 makes it drift down like paper. */
  throw(kind: number, count: number, at: [number, number, number], { go = [0, 8, 0] as [number, number, number], spread = 6, size = 1, life = 5, float = 0 } = {}) {
    const { roll } = this
    for (let i = 0; i < count; i++) {
      if (this.list.length > this.most * 2) this.list.shift()
      this.list.push({ kind, p: new Vector3(...at).add(new Vector3(roll(-.5, .5), roll(-.5, .5), roll(-.5, .5))), v: new Vector3(...go).multiplyScalar(roll(.6, 1.2)).add(new Vector3(roll(-1, 1), roll(-.5, 1), roll(-1, 1)).multiplyScalar(spread)), q: new Quaternion().random(), spin: new Vector3(roll(-9, 9), roll(-9, 9), roll(-9, 9)), size: size * roll(.6, 1.3), age: 0, life: life * roll(.7, 1.2), float })
    }
  }
  update(dt: number) {
    const m = new Matrix4(), turn = new Quaternion(), s = new Vector3(), axis = new Vector3()
    this.slot.clear()
    this.list = this.list.filter(o => (o.age += dt) < o.life)
    for (const o of this.list) {
      const low = this.floor(o.p.x, o.p.z) + .12 * o.size
      if (o.float) {
        o.v.multiplyScalar(Math.exp(-dt * 1.6))
        o.v.y -= 2.4 * dt
        o.v.x += Math.sin(o.age * 3 + o.spin.x) * dt * 5 * o.float
      } else o.v.y -= 20 * dt
      o.p.addScaledVector(o.v, dt)
      if (o.p.y < low) {
        o.p.y = low
        o.v.y = Math.abs(o.v.y) > 2 && !o.float ? -o.v.y * .36 : 0
        o.v.x *= .7
        o.v.z *= .7
        o.spin.multiplyScalar(.55)
      }
      const fast = o.spin.length()
      if (fast > .05) o.q.premultiply(turn.setFromAxisAngle(axis.copy(o.spin).divideScalar(fast), fast * dt))
      const mesh = this.meshes[o.kind]!, n = this.slot.get(o.kind) ?? 0
      if (n >= this.most) continue
      this.slot.set(o.kind, n + 1)
      mesh.setMatrixAt(n, m.compose(o.p, o.q, s.setScalar(o.size * Math.min(1, (o.life - o.age) * 2))))
    }
    this.meshes.forEach((mesh, i) => {
      mesh.count = this.slot.get(i) ?? 0
      mesh.instanceMatrix.needsUpdate = true
    })
  }
}

/** A ring of pressure that races outward: one for a landing, two for a big hit. */
export class Shocks {
  readonly meshes: Mesh<RingGeometry, MeshBasicNodeMaterial>[] = []
  private live: { age: number; life: number; size: number; power: { value: number } }[] = []
  constructor(count = 6) {
    const ring = new RingGeometry(.5, 1, 64, 1)
    for (let i = 0; i < count; i++) {
      const power = uniform(0), tone = uniform(new Color('#fff0d0')), m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }), o = new Mesh(ring, m)
      const r = uv().sub(.5).mul(2).length()
      m.colorNode = vec4(tone, smoothstep(.5, .95, r).mul(smoothstep(1, .96, r)).mul(power)) as never
      o.visible = false
      o.renderOrder = 6
      o.userData.tone = tone
      this.meshes.push(o)
      this.live.push({ age: 1, life: 1, size: 1, power })
    }
  }
  /** `flat` lies on the ground; otherwise give the camera's rotation. */
  ring(at: [number, number, number], size = 12, { life = .5, tone = '#fff0d0' as ColorRepresentation, turn = undefined as Quaternion | undefined } = {}) {
    const i = this.live.reduce((best, o, j) => o.age / o.life > this.live[best]!.age / this.live[best]!.life ? j : best, 0), o = this.meshes[i]!
    Object.assign(this.live[i]!, { age: 0, life, size })
    o.position.set(...at)
    if (turn) o.quaternion.copy(turn)
    else o.rotation.set(-Math.PI / 2, 0, 0)
    ;(o.userData.tone as { value: Color }).value.set(tone)
  }
  update(dt: number) {
    this.live.forEach((o, i) => {
      o.age += dt
      const k = o.age / o.life, mesh = this.meshes[i]!
      mesh.visible = k < 1
      mesh.scale.setScalar(Math.max(.01, o.size * (1 - (1 - Math.min(1, k)) ** 3)))
      o.power.value = Math.max(0, 1 - k) ** 1.5 * .8
    })
  }
}
