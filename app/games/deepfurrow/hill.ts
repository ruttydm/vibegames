import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DataTexture, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, LinearFilter, Matrix4, Mesh, MeshBasicNodeMaterial, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, PerspectiveCamera, PlaneGeometry, PointLight, Quaternion, RedFormat, RingGeometry, Scene, SphereGeometry, SpotLight, SpriteNodeMaterial, Vector3, type Node, type WebGPURenderer } from 'three/webgpu'
import { float, instancedBufferAttribute, mix, mx_fractal_noise_float, mx_noise_float, normalView, positionGeometry, positionLocal, positionViewDirection, positionWorld, smoothstep, texture, time, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { cloth, glow, ink, moved, paint, relief, soil as loam, wood } from '../spud/materials'
import { dice, lump, type Potato } from '../spud/potato'
import { grass, outdoors, Puffs, rimLight, WEATHER, type Weather } from '../spud/world'
import type { Look } from '../spud/stage'
import { Crowd, type Extra } from './crowd'
import { SWEEP, WARN, type Furrow, type News, type Unit } from './engine'
import { surface } from './ground'
import { Harvester } from './harvester'
import { Bits, blade, fuse, greening, hero, landmark, leaf, Leaves, mesh, tube } from './props'
import { CLANS } from './room'
import { BEETLES, GATES, HOLD, LANDMARKS, RATE, SPROUT, WIDE, ZONES } from './rules'

type F = Node<'float'>
type V3 = Node<'vec3'>

export const SKIES: Record<string, Weather> = {
  winter: { top: '#2a4270', middle: '#7f9cc4', horizon: '#f2cfc0', ground: '#aebcd0', sun: '#ffe2cc', from: [-.5, .42, .6], power: 2.6, clouds: .6, cloudColor: '#f6f0f4', haze: [60, 260], fill: 1.6 },
  rain: { top: '#5f7f96', middle: '#9ab4bb', horizon: '#dfe2cf', ground: '#6a6250', sun: '#fff0d8', from: [-.5, .7, .55], power: 2.3, clouds: .86, cloudColor: '#dfe6e6', haze: [40, 190], fill: 1.5 },
  golden: { ...WEATHER.golden, haze: [70, 330] },
  autumn: { top: '#3f86b4', middle: '#a9cbc4', horizon: '#ffd69a', ground: '#8a6246', sun: '#ffd09a', from: [.66, .46, .55], power: 4.1, clouds: .62, cloudColor: '#fff2e0', haze: [60, 300], fill: .9 },
  dusk: { top: '#1c1d4a', middle: '#6a4a80', horizon: '#f08a5a', ground: '#4a3450', sun: '#ffb886', from: [-.72, .42, .55], power: 2.7, clouds: .6, cloudColor: '#ff9a7a', haze: [75, 340], fill: 1.5 },
  night: { ...WEATHER.night, top: '#0b1233', middle: '#1d3264', horizon: '#4a6a9a', from: [.45, .65, .6], power: 2.1, haze: [70, 320], fill: 1.5 },
  storm: { top: '#232447', middle: '#54507c', horizon: '#f0925a', ground: '#4a3a4a', sun: '#ffc28e', from: [-.7, .42, .6], power: 3.1, clouds: .8, cloudColor: '#d8807a', haze: [80, 360], fill: 1.5 }
}
/** What the sky looks like in each act */
export const SKY = ['golden', 'rain', 'autumn', 'dusk', 'night', 'storm'] as const
/** Where the front of the hill starts to fall away */
const DEPTH = 300

interface Fighter { x: number; y: number; z: number; yaw: number; phase: number; up: number; from: number; act: number }
interface Ghost { x: number; y: number; z: number; vx: number; vy: number; turn: number; spin: number; age: number; kind: number; team: number; seed: number }

/** The hill everybody sees. It knows nothing of the tunnels: only what came out of the ground. */
export class Hill {
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(30, 16 / 9, 1, 2400)
  readonly look: Partial<Look> = { exposure: 1.04, rays: .28, blur: 0, contact: 1.3, bloom: .26, vignette: .32, saturation: 1.06, contrast: 1.06, grain: .02 }
  readonly heroes: Potato[] = []
  readonly puffs = new Puffs(700, new Vector3(-.4, .7, .6))
  readonly bits: Bits
  readonly drops: Bits
  readonly air
  machine?: Harvester
  private crowd = new Crowd(150)
  private bugs = new Crowd(60, true)
  private green: { value: number }[] = []
  private fighters = new Map<number, Fighter>()
  private ghosts: Ghost[] = []
  private leaves = new Map<number, Leaves>()
  private wilting: Leaves[] = []
  private holes = new Map<number, Group>()
  private rings: { o: Mesh; age: number; size: number; fade: { value: number }; tone: { value: Color } }[] = []
  /** The dark of every burrow */
  private pit = new MeshBasicNodeMaterial({ color: '#0e0806' })
  private press: DataTexture
  private flat = new Float32Array(PW * PH)
  private bytes = new Uint8Array(PW * PH)
  private sag = ZONES.map(() => uniform(0))
  private wet = uniform(0)
  private rain: InstancedMesh
  private pebbles?: { set: (i: number, tone: string, lit: number) => void; flush: () => void }
  private puddle?: Mesh
  private heap?: { o: Group; pebbles: ReturnType<Hill['stones']>; place: number; grown: number }
  private gates: { o: Group; planks: Mesh[]; hp: number; x: number }[] = []
  private flower?: { petals: { o: Group; tone: Color; lamp: { value: Color } }[]; core: Mesh; o: Group }
  private spikes: Mesh[] = []
  private marks: Mesh[] = []
  private beam?: { o: Mesh; power: { value: number } }
  // Every hill has the same lamps, used or not: then the next act can keep the shaders of this one.
  private spot: SpotLight
  private lamp: PointLight
  private clock = 0
  private shake = 0
  private cheer = [0, 0]
  /** Middle and width of the cut below, when this is the strip on a laptop */
  align?: [number, number]
  private pan = { x: 0, width: WIDE, y: 0 }
  private hop = [0, 0]
  private wide: number
  /** Set by a story scene: the heroes stand where it says */
  acting = false
  /** More people for a story scene */
  extras: Extra[] = []
  swarm: Extra[] = []
  /** Two skies and how far from one to the other, when a scene says so */
  sky?: [Weather, Weather, number]
  private snow = uniform(0)
  private lawns: InstancedMesh[] = []
  /** Tall dry stalks: all that is left in winter */
  private stalks!: InstancedMesh
  private flakes?: InstancedMesh
  readonly reduced: boolean

  constructor(private f: Furrow, { reduced = false }: { reduced?: boolean } = {}) {
    this.reduced = reduced
    const { scene } = this, { act } = f.stage, wide = this.wide = f.wide
    this.pan.x = wide / 2
    this.air = outdoors(scene, SKIES[SKY[act]!]!, 52)
    this.spot = new SpotLight('#ffe6a8', 0, 0, .075, .4, 0)
    this.lamp = new PointLight('#ffe0a0', 0, 34, 1.6)
    this.press = new DataTexture(this.bytes, PW, PH, RedFormat)
    this.press.magFilter = this.press.minFilter = LinearFilter
    this.bits = new Bits(420, loam('#7a4c2e', { scale: 2 }))
    this.drops = new Bits(160, new MeshPhysicalNodeMaterial({ color: '#8fd8f8', roughness: .05, clearcoat: 1, transparent: true, opacity: .85 }), new SphereGeometry(.5, 8, 6))
    scene.add(this.spot, this.spot.target, this.lamp, this.puffs, this.bits, this.drops, this.crowd, this.bugs)
    rimLight(scene, act === 4 ? '#8fb4ff' : '#ffcf9a', act === 4 ? 2.2 : 1.6, [20, 14, -40])
    this.land(act)
    for (const clan of [0, 1]) {
      const one = hero(clan)
      one.scale.setScalar(1.75)
      this.heroes.push(one)
      this.green.push(greening(one))
      scene.add(one)
    }
    this.rain = this.falling(act === 1 ? 900 : 0)
    const marks = wide === WIDE ? LANDMARKS.map(({ x }, i) => ({ x, i })) : [9, 30, 58, 86, 114, 135].map((x, i) => ({ x, i }))
    for (const { x, i } of marks) {
      const { above } = landmark(i), z = i % 2 ? -5.4 : -4.6
      above.position.set(x, this.high(x, z) - .1, z)
      above.scale.setScalar(1.3)
      above.rotation.y = (36 - x) * .006
      scene.add(above)
    }
    this.wet.value = act === 1 && f.stage.round < 2 ? 1 : 0
    if (act === 1) this.air.turn(SKIES.golden!, SKIES.rain!, this.wet.value)
    if (act === 1 || act === 0) this.pool()
    if (act === 3) this.trench()
    if (act === 4) this.bloom()
    if (act >= 3 || act === 0) {
      this.machine = new Harvester()
      scene.add(this.machine)
      if (act < 5) {
        this.machine.position.set(wide / 2, this.high(wide / 2, -74) + 1, -74)
        this.machine.rotation.y = -Math.PI / 2
        this.machine.scale.setScalar(1.5)
        this.machine.visible = act > 0
      }
      if (act === 3) this.searchlight()
    }
    if (act === 5) {
      const iron = new MeshStandardNodeMaterial({ color: '#8a8f96', metalness: .9, roughness: .35 }), red = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
      red.colorNode = vec4(ink('#ff4a2a').mul(2) as never, smoothstep(1, .8, uv().sub(.5).length().mul(2)).mul(time.mul(14).sin().mul(.25).add(.6))) as never
      for (let i = 0; i < 4; i++) {
        this.spikes.push(mesh(scene, new ConeGeometry(.9, 16, 14).rotateX(Math.PI), iron, 0, 99, 0))
        const mark = mesh(scene, new PlaneGeometry(4.6, 3.4).rotateX(-Math.PI / 2), red)
        mark.castShadow = false
        mark.visible = false
        this.marks.push(mark)
      }
    }
  }

  /** Height of the ground. At z = 0 it is exactly the grass line that the laptops show. */
  high(x: number, z: number) {
    const { wide } = this, at = (x: number) => {
      const q = Math.min(1.33, ((x - wide / 2) / (wide / 2)) ** 2)
      return wide === WIDE ? 4.5 + 7.5 * q * (1.6 - .6 * q) : surface(Math.max(0, Math.min(wide, x)), wide)
    }
    const low = wide === WIDE ? 12.5 : 9, line = at(x), k = smooth(z > 0 ? (z - 3) / 20 : (-z - 5) / 30)
    let y = -(line + (low - line) * k) - Math.max(0, z - 6) * .1
    // Fields roll away behind it.
    const far = smooth((-z - 24) / 60) + smooth((Math.abs(x - wide / 2) - wide / 2 - 4) / 40) * .5
    y += far * (Math.sin(x * .031 + z * .017) * 3.4 + Math.sin(x * .071 - z * .043 + 2) * 1.3 + 2)
    if (this.f.stage.act < 2) y -= hollow(x, z) * .95
    for (const [i, zone] of ZONES.entries()) y -= this.sag[i]!.value * dip((x - zone) / 14) * smooth(1 - (Math.abs(z + 1) - 5) / 7)
    return y
  }

  private land(act: number) {
    const { scene, wide } = this, x0 = -DEPTH, x1 = wide + DEPTH, g = new BufferGeometry(), xs: number[] = [], zs: number[] = []
    // Fine where people walk, coarse in the distance
    for (let x = x0; x < x1;) {
      xs.push(x)
      x += Math.abs(x - wide / 2) < wide / 2 + 14 ? .5 : 5
    }
    for (let z = -DEPTH * 1.5; z < 40;) {
      zs.push(z)
      z += z > -14 && z < 14 ? .5 : z > -40 ? 1.6 : 7
    }
    const w = xs.length, at = new Float32Array(w * zs.length * 3), index: number[] = []
    zs.forEach((z, j) => xs.forEach((x, i) => {
      at.set([x, this.high(x, z), z], (j * w + i) * 3)
      if (i && j) index.push((j - 1) * w + i - 1, j * w + i - 1, j * w + i, (j - 1) * w + i - 1, j * w + i, (j - 1) * w + i)
    }))
    g.setAttribute('position', new BufferAttribute(at, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    const m = new MeshStandardNodeMaterial(), p = positionGeometry as unknown as V3
    const n = (s: number, octaves = 3) => mx_fractal_noise_float(p.mul(s) as never, octaves, 2.1, .5, 1) as unknown as F
    const big = n(.045), mid = n(.35), fine = n(2.4, 2), crumbs = n(7, 2), flat = this.flatAt(p.xz as never)
    const near = smoothstep(-34, -16, p.z).mul(smoothstep(0, 12, p.x.add(18))).mul(smoothstep(0, 12, float(wide + 18).sub(p.x)))
    const puddle = act < 2 ? smoothstep(-.35, .1, float(1).sub(vec2(p.x.sub(wide / 2).div(9.6), p.z.add(.6).div(6)).length()).add(mid.mul(.25))) : float(0)
    const bare = smoothstep(.12, .42, mid.add(big.mul(.5))).mul(.75).max(flat.mul(.9)).max(puddle).max(this.dips(p.x as never).mul(1.3).clamp(0, 1))
    const turf = mix(ink('#41551f'), ink('#7d8f38'), mid.mul(.8).add(.45).clamp(0, 1)), dirt = mix(ink('#5a3a24'), ink('#8a5f3a'), fine.add(.5).clamp(0, 1)).mul(crumbs.mul(.5).add(1))
    // Fields with rows in the distance
    const patch = mx_noise_float(vec3(p.x.mul(.018), p.z.mul(.024), 3) as never) as unknown as F, rows = (p.x.mul(1.1).add(p.z.mul(patch.step(0).mul(2).sub(1)).mul(.4)).sin() as unknown as F).mul(.5).add(.5)
    const field = mix(mix(ink('#c9a04a'), ink('#6f8a35'), smoothstep(-.05, .05, patch)), ink('#4a3420'), rows.mul(.35))
    m.colorNode = mix(mix(field, mix(turf, dirt, bare), near), ink('#e8eef8').mul(fine.mul(.08).add(1)), smoothstep(.0, .25, mid.mul(.4).add(this.snow as never).sub(.3)).mul(this.snow)).mul(this.wet.mul(-.3).mul(bare.mul(.7).add(.3)).add(1)) as never
    m.roughnessNode = mix(float(.95), float(.32), this.wet.mul(smoothstep(-.1, .35, mid.negate().add(puddle.mul(.5)))).mul(bare)) as never
    m.normalNode = relief(fine.mul(.05).add(crumbs.mul(.02)).mul(bare.mul(.9).add(.1)).mul(near), 1) as never
    m.positionNode = moved(positionLocal.sub(vec3(0, this.dropAt(p.xz as never), 0)) as never) as never
    const o = new Mesh(g, m)
    o.receiveShadow = true
    o.frustumCulled = false
    scene.add(o)
    const press = (at: Node<'vec2'>) => this.flatAt(at).max(act < 2 ? smoothstep(-.15, .12, float(1).sub(vec2(at.x.sub(wide / 2).div(9.6), at.y.add(.6).div(6)).length())) : float(0) as never).max(this.dips(at.x as never)) as unknown as F
    const drop = (at: Node<'vec2'>) => this.dropAt(at)
    const patchy = dice(4), bald = Array.from({ length: 26 }, () => [patchy(-4, wide + 4), patchy(-12, 9), patchy(1, 2.6)] as const)
    const blades = (count: number, seed: number, height: number, tone: string, tip: string, z0: number, z1: number, x0 = -16, x1 = wide + 16) => grass({ count, seed, height, tone, tip, press, drop, place: (roll) => {
      const x = roll(x0, x1), z = roll(z0, z1)
      return bald.some(([a, b, r]) => (a - x) ** 2 + (b - z) ** 2 < r * r * roll(.5, 1.2)) ? undefined : [x, this.high(x, z) - .03, z]
    } })
    // In strips, so grass beside the picture costs nothing.
    const strips = Math.ceil((wide + 32) / 36), lawn = (dense: number, seed: number, height: number, z0: number, z1: number) => Array.from({ length: strips }, (_, i) => {
      const at = (n: number) => -16 + (wide + 32) * n / strips
      return blades(Math.round(wide * dense / strips), seed * 10 + i, height, tone!, tip!, z0, z1, at(i), at(i + 1))
    })
    const [tone, tip] = act === 2 ? ['#7f7a2c', '#e6c85a'] : act === 3 || act === 5 ? ['#5a6a2c', '#d0b85a'] : act === 4 ? ['#2f5a4a', '#8fc49a'] : ['#477a26', '#c6e05a']
    this.stalks = blades(wide * 30, 5, 2.3, '#8a7a3a', '#f0d890', -20, -6)
    this.lawns.push(...lawn(560, 2, .95, -6, 10), ...lawn(340, 6, 1.3, 9, 24), ...lawn(520, 3, 1.25, -22, -5))
    for (const o of this.lawns) o.userData.full = o.count
    // Flowers, so the eye has something small to rest on
    for (const [shade, seed] of [['#fff4d8', 7], ['#ff9ab0', 8], ['#ffd84a', 9]] as const) this.lawns.push(this.flowers(shade, seed, wide * 3))
    scene.add(...this.lawns, this.stalks)
    this.hoops()
    this.distance()
    void act
  }
  /** Fewer blades for a computer that can't keep up */
  thin(part: number) {
    for (const o of this.lawns) if (o.userData.full) o.count = Math.round(o.userData.full * part)
  }
  private flatAt(at: Node<'vec2'>) {
    return texture(this.press, vec2(at.x.add(PX).div(this.wide + PX * 2), at.y.add(PZ).div(PD)) as never).r as unknown as F
  }
  private dips(x: F) {
    return this.sag.map((deep, i) => {
      const u = x.sub(ZONES[i]!).div(14).abs().oneMinus().clamp(0, 1)
      return smoothstep(.0, .5, u).mul(smoothstep(.2, 1.6, deep as never)) as unknown as F
    }).reduce((a, b) => a.max(b) as never)
  }
  private dropAt(at: Node<'vec2'>) {
    const side = smoothstep(0, 1, at.y.add(1).abs().sub(5).div(7).oneMinus()), rough = (mx_noise_float(vec3(at.x.mul(.5), at.y.mul(.5), 1) as never) as unknown as F).mul(.35).add(1)
    return this.sag.map((deep, i) => {
      const u = at.x.sub(ZONES[i]!).div(14).abs().oneMinus().clamp(0, 1)
      return u.mul(u).mul(u.mul(-2).add(3)).mul(deep as never).mul(side).mul(rough) as unknown as F
    }).reduce((a, b) => a.add(b) as never)
  }
  private flowers(shade: string, seed: number, count: number) {
    const roll = dice(seed), g = new SphereGeometry(.13, 7, 5), m = new MeshStandardNodeMaterial({ roughness: .6, side: DoubleSide }), o = new InstancedMesh(g, m, count), at = new Matrix4(), q = new Quaternion()
    m.colorNode = mix(ink(shade), ink('#f0b02a'), smoothstep(.06, .04, positionGeometry.xz.length())) as never
    m.emissiveNode = ink(shade).mul(.08) as never
    for (let i = 0; i < count; i++) {
      const cx = roll(-12, this.wide + 12), z = roll(-18, 9), x = cx + roll(-1, 1)
      if (this.f.stage.act < 2 && hollow(x, z) > 0) continue
      o.setMatrixAt(i, at.compose(new Vector3(x, this.high(x, z) + roll(.5, .95), z), q, new Vector3(1, .55, 1).multiplyScalar(roll(.7, 1.3))))
    }
    return o
  }
  /** Barn, trees, fence and mill: the world that the machine comes from */
  private distance() {
    const { scene, wide } = this, far = new Group(), roll = dice(12), put = (o: Group, x: number, z: number, size = 1, turn = 0) => {
      o.position.set(x, this.high(x, z) - .2, z)
      o.scale.setScalar(size)
      o.rotation.y = turn
      far.add(o)
    }
    const red = paint('#8e3a2a', { wear: 1 }), trim = paint('#eadcc0', { wear: .8 }), roof = paint('#4a4650', { wear: .9 }), dark = new MeshBasicNodeMaterial({ color: '#140c0c' })
    const barn = new Group()
    mesh(barn, new RoundedBoxGeometry(16, 9, 12, 2, .1), red, 0, 4.5, 0)
    for (const s of [-1, 1]) {
      mesh(barn, new RoundedBoxGeometry(6.2, .5, 13.4, 2, .1), roof, s * 6.4, 10.3, 0, [0, 0, -s * .95])
      mesh(barn, new RoundedBoxGeometry(6, .5, 13.4, 2, .1), roof, s * 2.7, 13.5, 0, [0, 0, -s * .42])
      mesh(barn, new RoundedBoxGeometry(3.3, 7, .3, 2, .05), red, s * 5.1, 3.6, 6.5, [0, s * -.5, 0])
      mesh(barn, new RoundedBoxGeometry(.3, 8, .25, 2, .05), trim, s * 5, 3.6, 6.7, [0, 0, s * .72])
      mesh(barn, new RoundedBoxGeometry(.4, 9, .4, 2, .05), trim, s * 7.9, 4.5, 6)
    }
    mesh(barn, new CylinderGeometry(6.4, 7.8, 5, 4, 1).rotateY(Math.PI / 4).scale(1.1, 1, .95), red, 0, 11, 0)
    mesh(barn, new PlaneGeometry(7, 7), dark, 0, 3.6, 6.06)
    put(fuse(barn) as Group, wide / 2 + 62, -92, 1.5, -.42)
    const mill = new Group()
    for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]] as const) mesh(mill, tube([[x, 0, z], [x * .3, 15, z * .3]], .16, .8, 4), trim)
    for (let i = 1; i < 5; i++) mesh(mill, new RoundedBoxGeometry(3.2 - i * .55, .14, 3.2 - i * .55, 1, .02), trim, 0, i * 3, 0)
    for (let i = 0; i < 14; i++) mesh(mill, new PlaneGeometry(.7, 3.2).translate(0, 2.4, 0).rotateY(.4), trim, 0, 15.5, .5, [0, 0, i / 14 * 6.283]).material.side = DoubleSide
    put(fuse(mill) as Group, wide / 2 - 58, -78, 1.25, .3)
    const bark = wood('#5f432f', { axis: 'y' }), leafy = [0, 1, 2].map(i => this.foliage(['#5f7f2c', '#7f8f34', '#4a6f36'][i]!))
    for (let i = 0; i < 26; i++) {
      const tree = new Group(), x = i % 2 ? roll(-120, wide / 2 - 30) : roll(wide / 2 + 26, wide + 120), z = -roll(44, 150), tall = roll(5, 9)
      mesh(tree, new CylinderGeometry(.35, .6, tall, 9), bark, 0, tall / 2, 0)
      for (let j = 0; j < 4; j++) mesh(tree, lump({ size: [2.6, 2.2, 2.4], seed: i * 4 + j, lumps: .5, eyes: 0, detail: 22 }), leafy[i % 3]!, roll(-1.6, 1.6), tall + roll(-.4, 2.6), roll(-1.3, 1.3), undefined, roll(.7, 1.15))
      put(fuse(tree) as Group, x, z, roll(1, 1.7))
    }
    const fence = new Group()
    for (let i = 0; i < 46; i++) {
      const x = -46 + i * 3.6, z = -27 - Math.sin(i * .21) * 4, y = this.high(x, z)
      mesh(fence, new RoundedBoxGeometry(.3, 2.3, .3, 1, .05), bark, x, y + .9, z, [roll(-.06, .06), 0, roll(-.1, .1)])
      for (const h of [.7, 1.5]) mesh(fence, new RoundedBoxGeometry(3.7, .2, .12, 1, .04), bark, x + 1.8, (y + this.high(x + 3.6, -27 - Math.sin((i + 1) * .21) * 4)) / 2 + h, z, [0, 0, Math.atan2(this.high(x + 3.6, z) - y, 3.6) + roll(-.03, .03)])
    }
    far.add(fuse(fence))
    for (let i = 0; i < 7; i++) {
      const bale = new Group()
      mesh(bale, new CylinderGeometry(1.5, 1.5, 2.4, 26).rotateX(Math.PI / 2), cloth('#d9b255', { weave: 30 }), 0, 1.45, 0)
      put(bale, roll(-34, wide + 34), -roll(31, 52), roll(1, 1.3), roll(-1, 1))
    }
    far.traverse((o) => {
      if (o.position.z < -40) o.castShadow = false
    })
    scene.add(far)
  }
  private foliage(tone: string) {
    const m = new MeshStandardNodeMaterial({ roughness: .9 }), n = mx_fractal_noise_float(positionGeometry.mul(1.6) as never, 3, 2.2, .6, 1) as unknown as F
    m.colorNode = mix(ink(new Color(tone).multiplyScalar(.45)), ink(new Color(tone).lerp(new Color('#ffe27a'), .25)), n.add(.5).clamp(0, 1)) as never
    m.normalNode = relief(n.mul(.5), 1) as never
    return m
  }
  /** Pebbles that light up in a clan's colour: a score you can read from across the room */
  private stones(list: [number, number][], size: number) {
    const g = lump({ size: [1, .8, .9], detail: 16, eyes: 0, lumps: .3, seed: 5 }), m = loam('#b5aca0', { scale: .7 }), o = new InstancedMesh(g, m, list.length), tone = new InstancedBufferAttribute(new Float32Array(list.length * 4), 4), at = new Matrix4(), q = new Quaternion(), blend = new Color(), roll = dice(9)
    const own = instancedBufferAttribute(tone as never) as unknown as Node<'vec4'>
    m.colorNode = mix(m.colorNode as never, own.rgb, own.a.mul(.85)) as never
    m.emissiveNode = own.rgb.mul(own.a).mul(.65) as never
    list.forEach(([x, z], i) => o.setMatrixAt(i, at.compose(new Vector3(x, this.high(x, z) + size * .3, z), q.setFromAxisAngle(new Vector3(0, 1, 0), roll(0, 6)), new Vector3(1, 1, 1).multiplyScalar(size * roll(.85, 1.15)))))
    o.castShadow = o.receiveShadow = true
    this.scene.add(o)
    return { o, set(i: number, shade: string, lit: number) {
      blend.set(shade)
      tone.setXYZW(i, blend.r, blend.g, blend.b, tone.getW(i) + (lit - tone.getW(i)) * .2)
    }, flush() {
      tone.needsUpdate = true
    } }
  }
  private pool() {
    const { scene, wide } = this, m = new MeshPhysicalNodeMaterial({ transparent: true, roughness: .03, clearcoat: 1, metalness: .1 }), p = positionWorld as unknown as V3
    const ring = (x: number, z: number, t: number) => {
      const d = p.xz.sub(vec2(wide / 2 + x, z)).length(), k = time.mul(.8).add(t).fract()
      return (d.sub(k.mul(3)).mul(9).sin() as unknown as F).mul(smoothstep(.7, 0, d.sub(k.mul(3)).abs())).mul(k.oneMinus()) as unknown as F
    }
    const waves = [[-4, 0, 0], [3, 1, .3], [0, -2, .6], [5, -1, .8], [-1.5, 1.6, .45]].map(([x, z, t]) => ring(x!, z!, t!)).reduce((a, b) => a.add(b) as never).mul(this.wet.mul(.9).add(.1)), ripple = mx_fractal_noise_float(vec3(p.x.mul(.9), p.z.mul(1.4), time.mul(.5)) as never, 2, 2, .5, 1) as unknown as F
    m.colorNode = mix(ink('#1f6fa8'), ink('#8fd4ee'), ripple.mul(.5).add(.35).add(waves.mul(.25)).clamp(0, 1)) as never
    m.emissiveNode = ink('#4ab4e8').mul(.16) as never
    m.normalNode = relief(ripple.mul(.06).add(waves.mul(.05)), 1) as never
    m.opacityNode = smoothstep(1, .93, vec2(positionGeometry.x.div(8.6), positionGeometry.z.div(5)).length().add((mx_noise_float(vec3(p.x.mul(.6), p.z.mul(.6), 2) as never) as unknown as F).mul(.1))).mul(.9) as never
    this.puddle = new Mesh(new PlaneGeometry(18, 11, 1, 1).rotateX(-Math.PI / 2), m)
    this.puddle.position.set(wide / 2, this.high(wide / 2, -.6) + .5, -.6)
    this.puddle.receiveShadow = true
    scene.add(this.puddle)
    // Each half of the ring belongs to one clan; it fills from its own side.
    const spots: [number, number][] = []
    for (const s of [-1, 1]) for (let i = 0; i < 13; i++) {
      // From the clan's own side to the middle, in front first
      const a = (Math.ceil(i / 2) * (i % 2 ? 1 : -1)) / 6.5 * 1.42
      spots.push([wide / 2 + s * Math.cos(a) * 9.1, -.6 + Math.sin(a) * 5.4])
    }
    this.pebbles = this.stones(spots, .72)
  }
  private trench() {
    const { scene, wide } = this, x0 = 3, x1 = wide - 3, n = 130, z = 4.6, board = wood('#8a623c', { axis: 'x', scale: .6 })
    const g = new PlaneGeometry(x1 - x0, 2.2, n, 2).rotateX(-Math.PI / 2), p = g.attributes.position!
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + (x0 + x1) / 2
      p.setXYZ(i, x, this.high(x, z) + .32, p.getZ(i) + z)
    }
    g.computeVertexNormals()
    const m = new MeshPhysicalNodeMaterial({ roughness: .05, clearcoat: 1 }), flow = mx_fractal_noise_float(vec3(positionGeometry.x.mul(.8).sub(time.mul(1.6)), positionGeometry.z.mul(2), time.mul(.4)) as never, 3, 2, .5, 1) as unknown as F
    m.colorNode = mix(ink('#14507f'), ink('#9fe0f6'), smoothstep(-.1, .7, flow)) as never
    m.emissiveNode = ink('#2f9ad8').mul(.2) as never
    m.normalNode = relief(flow.mul(.09), 1) as never
    scene.add(new Mesh(g, m))
    const sides = new Group()
    for (const s of [-1, 1]) for (let x = x0; x < x1; x += 3) mesh(sides, new RoundedBoxGeometry(3.05, .8, .22, 2, .05), board, x + 1.5, (this.high(x, z) + this.high(x + 3, z)) / 2 + .2, z + s * 1.15, [0, 0, Math.atan2(this.high(x + 3, z) - this.high(x, z), 3)])
    scene.add(fuse(sides))
    const post = wood('#6a4a30', { axis: 'y', scale: .6 }), plank = wood('#b07a44', { axis: 'x', scale: .7 })
    for (const x of GATES) {
      const o = new Group(), planks: Mesh[] = []
      for (const s of [-1, 1]) {
        mesh(o, new RoundedBoxGeometry(.5, 4.4, .5, 3, .08), post, s * 1.9, 1.8, 0)
        mesh(o, new SphereGeometry(.34, 14, 10), glow('#ffb04a', 2.2), s * 1.9, 4.2, 0)
      }
      mesh(o, new RoundedBoxGeometry(4.6, .4, .5, 3, .08), post, 0, 3.6, 0)
      for (let i = 0; i < 5; i++) planks.push(mesh(o, new RoundedBoxGeometry(3.5, .56, .26, 3, .06), plank, 0, .35 + i * .6, 0, [0, 0, (i % 2 - .5) * .05]))
      o.position.set(x, this.high(x, 3.4) - .1, 3.4)
      scene.add(o)
      this.gates.push({ o, planks, hp: 5, x })
    }
  }
  private searchlight() {
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, fog: false }), power = uniform(0), along = positionGeometry.z
    const rim = (normalView.dot(positionViewDirection) as unknown as F).abs().pow(1.6), dust = (mx_noise_float(positionWorld.mul(.12).add(vec3(time.mul(.3), 0, 0)) as never) as unknown as F).mul(.45).add(.7)
    m.colorNode = vec4(ink('#ffe29a') as never, rim.mul(dust).mul(power).mul(mix(float(.75), float(.22), along))) as never
    const o = new Mesh(new CylinderGeometry(6.4, 1, 1, 48, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5), m)
    o.frustumCulled = false
    o.renderOrder = 6
    this.scene.add(o)
    this.beam = { o, power }
  }
  /** Act 4 happens underground. What you see up here is the plant on top of it: one petal for each knot. */
  private bloom() {
    const o = new Group(), { wide, scene } = this, stem = leaf('#5a8a3a', { sway: .0 }), core = mesh(o, new SphereGeometry(1.25, 30, 20), glow('#ffe49a', 1.6, .2), 0, 11.2, .9, undefined, [1, 1, .6])
    mesh(o, tube([[0, -1, 0], [.8, 3, .2], [-.6, 7, .1], [0, 11, .5]], .62, .6, 50), stem)
    for (const [y, s] of [[2.6, 1], [4.6, -1], [6.8, 1]] as const) mesh(o, blade(4.6, 2.2, .5), stem, 0, y, .2, [.3, s * 1, -s * 1.05])
    const petals = [0, 1, 2, 3, 4].map((i) => {
      const petal = new Group(), lamp = uniform(new Color('#9fc4e8')), m = new MeshPhysicalNodeMaterial({ side: DoubleSide, roughness: .4, sheen: .5 })
      m.colorNode = mix((lamp as unknown as V3).mul(.55), lamp as unknown as V3, uv().y) as never
      m.emissiveNode = (lamp as unknown as V3).mul(uv().y.mul(.16).add(.03)) as never
      for (const [turn, size] of [[-.24, .9], [.24, .9], [0, 1.1]] as const) mesh(petal, blade(4.4 * size, 2.5, .28), m, 0, .6, 0, [0, 0, turn])
      petal.position.set(0, 11.2, .7)
      petal.rotation.z = -[0, 1, 4, 2, 3][i]! / 5 * 6.283
      o.add(petal)
      return { o: petal, tone: new Color('#9fc4e8'), lamp: lamp as unknown as { value: Color } }
    })
    o.position.set(wide / 2, this.high(wide / 2, -3), -3)
    scene.add(o)
    this.lamp.intensity = 90
    this.lamp.position.set(wide / 2, this.high(wide / 2, 0) + 11, 4)
    this.flower = { petals, core, o }
  }
  private falling(count: number) {
    const g = new PlaneGeometry(.045, 1.5), m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide }), roll = dice(3), root = new Float32Array(Math.max(1, count) * 4)
    for (let i = 0; i < count; i++) root.set([roll(0, 1), roll(0, 1), roll(0, 1), roll(.8, 1.25)], i * 4)
    const a = instancedBufferAttribute(new InstancedBufferAttribute(root, 4) as never) as unknown as Node<'vec4'>, t = time.mul(a.w).mul(1.05).add(a.y).fract()
    const x = a.x.mul(this.wide + 30).sub(15).add(t.mul(-5)), y = float(16).sub(t.mul(38)), z = a.z.mul(34).sub(18)
    const place = positionGeometry.add(vec3(x.add(positionGeometry.y.mul(.14)), y, z)) as unknown as V3
    m.positionNode = moved(place, place.add(vec3(.05, .6, 0)) as never) as never
    m.colorNode = vec4(ink('#dcecf4') as never, smoothstep(0, .3, uv().y).mul(smoothstep(1, .6, uv().y)).mul(.38).mul(this.wet)) as never
    const o = new InstancedMesh(g, m, Math.max(1, count))
    const one = new Matrix4()
    for (let i = 0; i < count; i++) o.setMatrixAt(i, one)
    o.frustumCulled = false
    o.visible = count > 0
    o.renderOrder = 4
    this.scene.add(o)
    return o
  }

  /** The ground gives way at one of the three places. */
  crater(place: number, deep: number) {
    this.sag[place]!.value = this.hole = deep
  }
  private hole = 0
  /** The same field, half a year later */
  winter() {
    if (this.flakes) return
    this.snow.value = 1
    this.puffs.update(99, this.camera)
    for (const o of this.lawns) o.visible = false
    this.sky = [SKIES.winter!, SKIES.winter!, 0]
    const roll = dice(6), count = 900, root = new Float32Array(count * 4), m = new SpriteNodeMaterial({ transparent: true, depthWrite: false })
    for (let i = 0; i < count; i++) root.set([roll(), roll(), roll(), roll(.5, 1.2)], i * 4)
    const a = instancedBufferAttribute(new InstancedBufferAttribute(root, 4) as never) as unknown as Node<'vec4'>, t = time.mul(a.w).mul(.07).add(a.y).fract()
    m.positionNode = vec3(a.x.mul(110).add(this.wide / 2 - 55).add((t.mul(20).add(a.z.mul(9)).sin() as unknown as F).mul(1.4)), float(20).sub(t.mul(34)), a.z.mul(44).sub(20)) as never
    m.scaleNode = a.w.mul(.3) as never
    m.colorNode = vec4(ink('#ffffff') as never, smoothstep(1, .2, uv().sub(.5).length().mul(2)).mul(.9)) as never
    const o = this.flakes = new InstancedMesh(new PlaneGeometry(1, 1), m, count), one = new Matrix4()
    for (let i = 0; i < count; i++) o.setMatrixAt(i, one)
    o.frustumCulled = false
    this.scene.add(o)
  }

  // ---------------------------------------------------------------- what happens

  /** A few rings of dust that take turns: a new one each time would be a new shader each time. */
  private hoops() {
    for (let i = 0; i < 8; i++) {
      const fade = uniform(1), tone = ink('#fff0c8'), m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide }), r = uv().sub(.5).length().mul(2)
      m.colorNode = vec4(tone as never, smoothstep(1, .9, r).mul(smoothstep(.62, .9, r)).mul(fade).mul(.8)) as never
      const o = new Mesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m)
      o.renderOrder = 3
      o.visible = false
      this.scene.add(o)
      this.rings.push({ o, age: 1, size: 1, fade: fade as unknown as { value: number }, tone: tone as unknown as { value: Color } })
    }
  }
  private ring(x: number, z: number, size: number, tone = '#fff0c8') {
    const ring = this.rings.reduce((a, b) => b.age > a.age ? b : a)
    Object.assign(ring, { age: 0, size })
    ring.tone.value.set(tone)
    ring.o.visible = true
    ring.o.position.set(x, this.high(x, z) + .5, z)
  }
  /** The ground breaks open. */
  burst(x: number, power = 1, tone?: string) {
    const y = this.high(x, 0), n = Math.round(46 * power)
    this.bits.burst([x, y, .2], n, { up: 15 * Math.sqrt(power), out: 7.5, size: [.14, .62], life: 2.4 })
    this.puffs.puff({ at: [x, y + .4, .3], go: [0, 5, 0], count: 12, spread: 5, size: [.8, 4.4], life: [.5, 1.5], tone: '#b98a5c', alpha: .8 })
    this.puffs.puff({ at: [x, y + .2, .6], count: 10, spread: 8, size: [.6, 2.6], life: [.3, .8], tone: '#d8b88a', lift: 0, alpha: .6 })
    this.ring(x, 0, 6 * power, tone ?? '#ffe9c0')
    this.stamp(x, 0, 3.2, 1)
    this.shake = Math.max(this.shake, .55 * power)
  }
  tell(item: News) {
    const { type, x, team, n } = item, tone = CLANS[team] ?? '#fff'
    if (type === 'burst') this.burst(x, .9 + Math.min(.6, n * .1), tone)
    else if (type === 'ambush') {
      this.burst(x, 1.7, tone)
      this.cheer[team] = 1.6
    } else if (type === 'heroUp') this.burst(x, 1.1, tone)
    else if (type === 'heroDown' && !n) this.burst(x, .6, tone)
    else if (type === 'slam') {
      this.ring(x, 0, 6.2, tone)
      this.puffs.puff({ at: [x, this.high(x, .5) + .2, .5], count: 14, spread: 11, size: [.5, 2.8], life: [.3, .9], tone: '#c8a070', lift: 0 })
      this.bits.burst([x, this.high(x, 0), 0], 20, { up: 8, out: 9, size: [.1, .4] })
      this.stamp(x, 0, 4, 1)
      this.shake = Math.max(this.shake, .7)
    } else if (type === 'stomp' || type === 'fooled') {
      this.cheer[type === 'stomp' ? team : 1 - team] = 1.4
      this.puffs.puff({ at: [x, this.high(x, .5) + .8, .5], count: 10, spread: 7, size: [.3, 1.5], life: [.4, 1], tone: type === 'stomp' ? '#8fc44a' : '#e8d8b0' })
    } else if (type === 'hit') {
      if (n === 9) return void this.puffs.puff({ at: [x, this.high(x, 0) + 2.4, 1], count: 4, spread: 4, size: [.3, 1], life: [.2, .4], tone: '#fff2c0' })
      if (item.y < this.f.ground.lid(x) + 1) this.puffs.puff({ at: [x, this.high(x, 0) + 1.6, .8], count: 2, spread: 3, size: [.25, .9], life: [.15, .35], tone: '#fff2c8' })
    } else if (type === 'fell' || type === 'caught') {
      if (item.y > this.f.ground.lid(x) + 1) return
      const s = this.ghosts.length % 2 ? 1 : -1
      this.ghosts.push({ x, y: this.high(x, 0) + .2, z: 0, vx: s * (3 + Math.random() * 4), vy: 9 + Math.random() * 4, turn: 0, spin: s * -(6 + Math.random() * 5), age: 0, kind: n, team, seed: Math.random() })
    } else if (type === 'geyser') {
      const y = this.high(x, 0)
      this.drops.burst([x, y, .2], 80, { up: 22, out: 5, size: [.2, .7], life: 2.2 })
      this.puffs.puff({ at: [x, y, .2], go: [0, 17, 0], count: 22, spread: 2.5, size: [.7, 3.4], life: [.5, 1.3], tone: '#dff4fc', lift: -6 })
      this.shake = .7
    } else if (type === 'stink') this.puffs.puff({ at: [x, this.high(x, 0) + 1, .5], count: 22, spread: 5, size: [1, 5], life: [2, 4], tone: '#9aae3a', lift: .2, alpha: .6 })
    else if (type === 'swayed') this.puffs.puff({ at: [x, this.high(x, 0) + 3, .5], count: 6, spread: 2, size: [.3, 1], tone: '#ffb0d0' })
    else if (type === 'green') this.puffs.puff({ at: [x, this.high(x, 0) + 2, .5], count: 14, spread: 4, size: [.5, 2.4], tone: '#a8d84a' })
    else if (type === 'grabbed') {
      this.burst(x, 1.3, tone)
      this.cheer[team] = 2.4
    } else if (type === 'gate') {
      this.puffs.puff({ at: [x, this.high(x, 3.4) + 1.5, 3.8], count: 3, spread: 3, size: [.2, .8], tone: '#d8b080', life: [.2, .5] })
      if (!n) {
        this.shake = .8
        this.drops.burst([x, this.high(x, 4), 4.4], 50, { up: 10, out: 9 })
      }
    } else if (type === 'knot') this.cheer[team] = 1
    else if (type === 'spike') {
      this.shake = Math.max(this.shake, .8)
      this.bits.burst([x, this.high(x, 0), 0], 18, { up: 10, out: 7 })
    } else if (type === 'stalled') {
      this.shake = 1
      if (this.machine) this.puffs.puff({ at: [x + 9, this.high(x, 0) + 9, 3], go: [6, 8, 2], count: 26, spread: 6, size: [1, 6], life: [.8, 2], tone: '#f4f4f0' })
    } else if (type === 'honk') this.shake = Math.max(this.shake, .3)
    else if (type === 'sinking' || type === 'joined') this.shake = 1.4
    else if (type === 'result' && (team === 0 || team === 1)) this.cheer[team] = 6
    else if (type === 'result' && team === 2) this.cheer = [6, 6]
  }
  /** Leave a mark in the grass */
  stamp(x: number, z: number, r: number, power: number) {
    const sx = PW / (this.wide + PX * 2), sz = PH / PD, cx = (x + PX) * sx, cz = (z + PZ) * sz
    for (let j = Math.max(0, Math.floor(cz - r * sz)); j <= Math.min(PH - 1, cz + r * sz); j++) for (let i = Math.max(0, Math.floor(cx - r * sx)); i <= Math.min(PW - 1, cx + r * sx); i++) {
      const d = Math.hypot((i - cx) / sx, (j - cz) / sz) / r
      if (d < 1) this.flat[j * PW + i] = Math.max(this.flat[j * PW + i]!, Math.min(1, power * (1 - d * d) * 1.4))
    }
  }

  update(dt: number, part: number) {
    const { f } = this
    this.clock += dt
    const t = this.clock, { act } = f.stage
    // Rain stops when the first round is over.
    const wet = act === 1 ? f.stage.round === 1 || f.stage.mode !== 'play' ? 1 : f.stage.round === 2 ? .45 : 0 : 0
    this.wet.value += (wet - this.wet.value) * (1 - Math.exp(-dt * .6))
    if (this.sky) this.air.turn(...this.sky)
    else if (act === 1) this.air.turn(SKIES.golden!, SKIES.rain!, Math.max(0, Math.min(1, this.wet.value * 1.15)))
    for (const [i, deep] of this.sag.entries()) {
      const m = f.machine, now = act === 5 && m ? f.zone > i || (i === f.zone && m.sink > 1) ? i === 2 && this.hole ? this.hole : 3.4 : i === f.zone && f.step5 !== 'join' ? Math.max(0, 1 - m.support) * 1.7 : 0 : 0
      deep.value += (now - deep.value) * (1 - Math.exp(-dt * 2.4))
    }
    this.people(dt, part)
    if (!this.acting) this.champions(dt, part)
    this.sprouts(dt)
    this.goals(dt, t)
    this.engine(dt, t, part)
    for (let i = 0; i < 2; i++) this.cheer[i] = Math.max(0, this.cheer[i]! - dt)
    for (const ring of this.rings) {
      ring.age += dt
      const k = Math.min(1, ring.age / .55), e = 1 - (1 - k) ** 3
      ring.o.scale.set(ring.size * e, 1, ring.size * e * .7)
      ring.fade.value = 1 - k
      ring.o.visible = k < 1
    }
    const floor = (x: number, z: number) => this.high(x, z)
    this.bits.update(dt, floor)
    this.drops.update(dt, floor)
    this.puffs.update(dt, this.camera)
    const heal = Math.exp(-dt * .16)
    for (let i = 0; i < this.flat.length; i++) this.bytes[i] = (this.flat[i]! *= heal) * 255
    this.press.needsUpdate = true
  }

  private lane(unit: Unit) {
    return ((unit.id * 7) % 11 - 5) / 5 * 2.7 + .5
  }
  private people(dt: number, part: number) {
    const { f, crowd, bugs } = this, living = new Set<number>(), roll = dice(5)
    crowd.begin()
    bugs.begin()
    for (const unit of f.units) {
      if (unit.state !== 2) continue
      living.add(unit.id)
      const x = unit.px + (unit.x - unit.px) * part, z = this.lane(unit)
      let w = this.fighters.get(unit.id)
      if (!w) this.fighters.set(unit.id, w = { x, y: 0, z, yaw: unit.dir, phase: unit.id, up: unit.team === BEETLES ? 1 : 0, from: x, act: 0 })
      const speed = Math.abs(x - w.x) / Math.max(dt, .001), goes = speed > 1, fights = f.tick - unit.fights < 16, size = unit.team === BEETLES ? 1.15 : 1.42 * (unit.big ? 1.35 : 1)
      w.up = Math.min(1, w.up + dt * 1.9)
      w.phase += dt * (3 + Math.min(14, speed) * 1.15)
      w.yaw += (unit.dir * (goes || fights ? 1.15 : .35) - w.yaw) * (1 - Math.exp(-dt * 10))
      const leap = Math.sin(w.up * Math.PI) * (3.4 + unit.id % 3), y = this.high(x, z) + leap, scared = f.clouds.some(c => c.team !== unit.team && Math.abs(c.x - x) < 5.5) || (f.lights && f.tick > f.lights.at - 40 && f.stage.act === 3)
      const act = unit.team === BEETLES ? fights ? 1 : 0 : this.cheer[unit.team]! > 0 && !fights ? 2 : scared ? -1 : fights ? 1 : w.up < 1 ? 2 : 0
      w.act += (act - w.act) * (1 - Math.exp(-dt * 14))
      const one = { x, y, z, yaw: w.yaw, size, phase: w.phase, move: w.up < 1 ? .2 : Math.min(1.5, speed / 5.5), act: w.act, kind: unit.kind, team: Math.min(1, unit.team), hurt: Math.max(0, 1 - (f.tick - unit.hurt) / 6), seed: unit.id * .618 % 1, tilt: w.up < 1 ? Math.sin(w.up * Math.PI) * unit.dir * -.5 : unit.stun > 14 ? Math.sin(this.clock * 18 + unit.id) * .14 : 0, px: w.x, py: w.y || y }
      ;(unit.team === BEETLES ? bugs : crowd).put(one)
      w.x = x
      w.y = y
      w.z = z
      if (w.up >= 1) this.stamp(x, z, 1.1, Math.min(.75, .25 + speed * .1))
      if (goes && Math.random() < dt * 3.5 && !this.wet.value) this.puffs.puff({ at: [x, y + .2, z], count: 1, size: [.2, .9], life: [.3, .7], tone: '#c8a478', alpha: .4 })
      else if (goes && Math.random() < dt * 7 && this.wet.value > .3 && hollow(x, z) > .3) this.drops.burst([x, y + .4, z], 3, { up: 5, out: 3, size: [.08, .25], life: .7 })
    }
    for (const id of this.fighters.keys()) if (!living.has(id)) this.fighters.delete(id)
    this.ghosts = this.ghosts.filter((o) => {
      o.age += dt
      o.vy -= 30 * dt
      const px = o.x, py = o.y
      o.x += o.vx * dt
      o.y += o.vy * dt
      o.turn += o.spin * dt
      ;(o.team === BEETLES ? bugs : crowd).put({ x: o.x, y: o.y, z: o.z + o.age * 3, yaw: .3, size: 1.35 * Math.min(1, (1.1 - o.age) * 3), phase: o.age * 30, move: 1, act: -1, kind: Math.min(3, o.kind), team: Math.min(1, Math.max(0, o.team)), tilt: o.turn, seed: o.seed, hurt: Math.max(0, .7 - o.age * 3), px, py })
      return o.age < 1.1
    })
    for (const one of this.extras) crowd.put(one)
    for (const one of this.swarm) bugs.put(one)
    // Those who stayed home stand on both flanks and shout.
    for (let i = 0; i < 26; i++) {
      const team = i % 2, x = team ? roll(this.wide - 3, this.wide + 11) : roll(-11, 3), z = roll(-11, -3.4), glad = this.cheer[team]! > 0, seed = roll()
      crowd.put({ x, y: this.high(x, z), z, yaw: team ? -.55 : .55, size: roll(1.1, 1.5), phase: this.clock * 3 + i, move: 0, act: glad ? 2 : Math.sin(this.clock * .5 + i * 2.1) > .8 ? 2 : 0, kind: Math.floor(roll(0, 4)), team, seed })
    }
    crowd.end()
    bugs.end()
  }

  private champions(dt: number, part: number) {
    const { f } = this
    for (const clan of f.clans) {
      const o = this.heroes[clan.team]!, here = clan.state === 'up' || (clan.state === 'dizzy' && clan.sun > .9)
      this.green[clan.team]!.value = clan.sun
      if (!here) {
        o.visible = false
        this.hop[clan.team] = 0
        continue
      }
      const x = clan.px + (clan.x - clan.px) * part, z = clan.team ? .4 : 1.1, first = !o.visible
      o.visible = true
      const rise = this.hop[clan.team] = Math.min(1, this.hop[clan.team]! + dt * 2.1), slam = (f.tick + part - clan.slam) / 9, speed = first ? 0 : Math.abs(x - o.position.x) / Math.max(dt, .001)
      const leap = Math.sin(rise * Math.PI) * 5.5 + (slam < 1 && slam >= 0 ? 0 : 0), wind = slam >= 0 && slam < 1.5
      o.position.set(x, this.high(x, z) + leap, z)
      if (clan.stun && clan.state === 'dizzy') o.position.y -= Math.max(0, 1 - clan.stun / 50) * 5
      const yaw = Math.abs(clan.dx) > .3 && speed > 1 ? Math.sign(clan.dx) * 1.05 : .15 * Math.sign(clan.dx || 1)
      o.rotation.y += (yaw - o.rotation.y) * (1 - Math.exp(-dt * 11))
      o.rotation.z = clan.stun ? Math.sin(this.clock * 9) * .16 : 0
      o.pose = clan.stun ? 'fall' : wind ? 'overhead' : rise < 1 ? 'cheer' : f.tick - clan.hitAt < 7 ? 'push' : 'free'
      o.mood = clan.stun ? 'shock' : clan.sun > .75 ? 'sleepy' : f.tick - clan.hitAt < 20 || wind ? 'angry' : 'brave'
      if (slam >= 0 && slam < .3) o.thump(.7)
      o.update(dt, { speed: Math.min(4, speed / 4.2), grounded: rise >= 1, climb: rise < .5 ? 8 : -8 })
      this.stamp(x, z, 1.6, .8)
      if (speed > 4 && Math.random() < dt * 14) this.puffs.puff({ at: [x, o.position.y + .2, z], count: 1, size: [.3, 1.3], life: [.3, .8], tone: '#c8a070', alpha: .5 })
      // The sun bites: steam, and little warnings
      if (clan.sun > .6 && Math.random() < dt * 16) this.puffs.puff({ at: [x, o.position.y + 4, z], go: [0, 3, 0], count: 1, spread: 1, size: [.2, .9], tone: '#b8e86a', alpha: .6 })
    }
  }

  private sprouts(dt: number) {
    const { f } = this, seen = new Set<number>()
    for (const sprout of f.sprouts) {
      seen.add(sprout.id)
      let o = this.leaves.get(sprout.id)
      const team = sprout.lesson ? 1 - (sprout.team - BEETLES - 1) : sprout.team, y = this.high(sprout.x, 0)
      if (!o) {
        o = new Leaves(CLANS[team]!)
        o.position.set(sprout.x, y, 0)
        o.rotation.y = sprout.x * 1.7
        this.leaves.set(sprout.id, o)
        this.scene.add(o)
        this.puffs.puff({ at: [sprout.x, y + .3, .4], count: 6, spread: 3, size: [.3, 1.3], life: [.3, .8], tone: '#b08a5c' })
        this.bits.burst([sprout.x, y, .2], 12, { up: 6, out: 3, size: [.1, .34] })
      }
      const k = sprout.lesson ? .45 : 1 - (sprout.until - f.tick) / SPROUT
      o.update(dt, k)
      o.scale.multiplyScalar(1.25)
      // The same crumbs for real and fake
      if (!sprout.lesson && Math.random() < dt * (4 + k * 22)) this.bits.burst([sprout.x, y, .2], 1, { up: 3 + k * 4, out: 2.4, size: [.1, .3], life: 1 })
    }
    for (const [id, o] of this.leaves) if (!seen.has(id)) {
      this.leaves.delete(id)
      o.wilt = 0
      this.wilting.push(o)
    }
    this.wilting = this.wilting.filter((o) => {
      o.update(dt, 1)
      o.scale.multiplyScalar(1.25)
      if (o.wilt < .9) return true
      o.removeFromParent()
      return false
    })
    for (const exit of f.exits) {
      if (!exit.used || this.holes.has(exit.id)) continue
      const o = new Group(), dirt = this.bits.material as MeshStandardNodeMaterial, roll = dice(exit.id)
      mesh(o, new RingGeometry(0, 1.25, 26).rotateX(-Math.PI / 2), this.pit, 0, .18, 0, undefined, [1, 1, .72]).castShadow = false
      for (let i = 0; i < 15; i++) {
        const a = i / 15 * 6.283
        mesh(o, lump({ size: [1, .7, .9], detail: 9, eyes: 0, lumps: .5, seed: i }), dirt, Math.cos(a) * 1.55, .12, Math.sin(a) * 1.15, [0, roll(0, 6), 0], roll(.42, .72))
      }
      const flag = mesh(o, new PlaneGeometry(1.3, .8, 6, 1).translate(.65, 0, 0), cloth(CLANS[exit.team]!, { weave: 40 }), -1.5, 2.3, -.7)
      ;(flag.material as MeshStandardNodeMaterial).side = DoubleSide
      mesh(o, new CylinderGeometry(.05, .06, 2.8, 7), wood('#8a623c', { axis: 'y' }), -1.5, 1.4, -.7)
      o.position.set(exit.x, this.high(exit.x, 0), 0)
      this.holes.set(exit.id, o)
      this.scene.add(o)
    }
    for (const [id, o] of this.holes) {
      const exit = f.exits.find(e => e.id === id)
      const goal = !exit ? 0 : exit.shut > f.tick ? .55 : 1
      o.scale.setScalar(Math.max(.001, o.scale.x + (goal - o.scale.x) * (1 - Math.exp(-dt * 8))))
      if (!exit && o.scale.x < .05) {
        o.removeFromParent()
        this.holes.delete(id)
      }
    }
  }

  private pile?: Group
  /** A compost heap for a story scene */
  steam(x: number) {
    this.pile ??= this.mound(x)
  }
  private mound(x: number) {
    const o = new Group(), dung = loam('#4a3320', { scale: 1.1 }), roll = dice(x)
    mesh(o, lump({ size: [2.9, 1.9, 2.1], detail: 50, eyes: 0, lumps: .6, seed: 3 }), dung, 0, .5, 0)
    mesh(o, lump({ size: [1.7, 1.3, 1.5], detail: 36, eyes: 0, lumps: .6, seed: 8 }), dung, .9, 1.4, .2)
    for (let i = 0; i < 16; i++) mesh(o, blade(roll(.5, 1.1), .35, .3), leaf(['#c98a2a', '#9ab03a', '#d8b04a', '#7a8a2a'][i % 4]!), roll(-2.2, 2.2), roll(1, 2.2), roll(.2, 1.7), [roll(-1, 1), roll(0, 6), roll(-1, 1)])
    fuse(o)
    o.position.set(x, this.high(x, 1.4) - .2, 1.4)
    this.scene.add(o)
    return o
  }
  private goals(dt: number, t: number) {
    const { f } = this, { act } = f.stage
    if (this.pebbles) {
      for (let i = 0; i < 26; i++) {
        const team = i < 13 ? 0 : 1, n = i % 13, lit = f.clans[team]!.meter / 100 * 13 - n
        this.pebbles.set(i, CLANS[team]!, act === 1 ? Math.max(0, Math.min(1, lit)) * (.85 + Math.sin(t * 5 + i) * .15) : 0)
      }
      this.pebbles.flush()
    }
    if (act === 2) {
      const now = f.heap
      if (this.pile && !this.acting) {
        this.pile.removeFromParent()
        this.pile = undefined
      }
      if (this.heap && this.heap.place !== now?.place) {
        this.heap.grown -= dt * 2
        this.heap.o.scale.setScalar(Math.max(.001, this.heap.grown))
        if (this.heap.grown <= 0) {
          this.heap.o.removeFromParent()
          this.heap.pebbles.o.removeFromParent()
          this.heap = undefined
        }
      } else if (now && !this.heap) {
        const o = this.mound(now.x), spots = Array.from({ length: 14 }, (_, i) => [now.x + Math.cos(i / 14 * 6.283 - 1.57) * 4.6, 1.2 + Math.sin(i / 14 * 6.283 + 1.57) * 3.1] as [number, number])
        this.heap = { o, pebbles: this.stones(spots, .5), place: now.place, grown: 0 }
      }
      if (now && this.heap && this.heap.place === now.place) {
        const ripe = Math.max(0, Math.min(1, 1 - (now.ripe - f.tick) / (4.5 * RATE)))
        this.heap.grown += (.25 + ripe * .85 - this.heap.grown) * (1 - Math.exp(-dt * 4))
        this.heap.o.scale.setScalar(this.heap.grown * (1 + Math.sin(t * 6) * .012 * ripe))
        for (let i = 0; i < 14; i++) this.heap.pebbles.set(i, CLANS[now.hold > 0 ? 0 : 1]!, Math.max(0, Math.min(1, Math.abs(now.hold) / HOLD * 14 - i)))
        this.heap.pebbles.flush()
        if (Math.random() < dt * (5 + ripe * 12)) this.puffs.puff({ at: [now.x + (Math.random() - .5) * 3, this.heap.o.position.y + 2.4 * this.heap.grown, 1.4], go: [.4, 3.4, 0], count: 1, spread: .8, size: [.5, 3.4], life: [1.2, 2.6], tone: ripe < 1 ? '#f0e8d8' : '#ffe6a8', alpha: .5 })
      }
    }
    for (const [i, gate] of this.gates.entries()) {
      const hp = Math.ceil((f.gates[i]?.hp ?? 0) / 28)
      while (gate.hp > hp) {
        const plank = gate.planks[--gate.hp]
        if (!plank) continue
        plank.visible = false
        this.bits.burst([gate.x, gate.o.position.y + 1.5, 3.6], 10, { up: 9, out: 7, size: [.15, .5] })
      }
      if (!hp && Math.random() < dt * 24) this.drops.burst([gate.x + (Math.random() - .5) * 3, gate.o.position.y + .6, 4.6], 2, { up: 4, out: 4, size: [.15, .4] })
      gate.o.rotation.z = Math.sin(t * 40) * .01 * (f.units.some(u => u.team === BEETLES && Math.abs(u.x - gate.x) < 2.4) ? 1 : 0)
    }
    if (this.flower) {
      const { petals, core, o } = this.flower
      for (const [i, petal] of petals.entries()) {
        const knot = f.knots[i]
        if (!knot) continue
        petal.tone.lerp(blend.set(knot.owner < 0 ? '#9fb8d8' : CLANS[knot.owner]!), 1 - Math.exp(-dt * 5))
        petal.lamp.value.copy(petal.tone)
        petal.o.scale.setScalar(1 + (knot.owner < 0 ? -.18 : .06) + knot.tap / 40 * .16 * (1 + Math.sin(t * 30) * .3))
      }
      core.scale.setScalar(1 + Math.sin(t * 3) * .04)
      o.rotation.z = Math.sin(t * .9) * .025
      if (Math.random() < dt * 5) this.puffs.puff({ at: [this.wide / 2 + (Math.random() - .5) * 8, o.position.y + 11, 1], go: [0, 1.4, 0], count: 1, spread: 1.4, size: [.1, .28], life: [1.5, 3], tone: '#fff0b0', glow: 2, hot: '#ffe08a', alpha: .8 })
    }
  }

  private engine(dt: number, t: number, part: number) {
    const { f, machine: o, beam } = this, m = f.machine
    if (!o || (this.acting && f.stage.act !== 5)) return
    if (m && f.stage.act === 5) {
      const rolling = f.playing && f.step5 !== 'join' && f.tick - m.moved < 5.5 * RATE, x = m.x, low = Math.min(this.high(x - 6, -3.4), this.high(x + 5, -3.4)), sink = m.sink > 1 ? 7 : 0
      // A story scene puts it where it wants.
      if (!this.acting) {
        o.position.set(x, o.position.y + (low - sink - o.position.y) * (1 - Math.exp(-dt * 5)), -4.2)
        o.rotation.y = -.34
        o.update(dt, { roll: rolling ? 1 : .1, rage: m.radiator > f.tick ? 1 : 0, night: .8, stalled: m.stalled > f.tick })
      }
      if (rolling) {
        this.shake = Math.max(this.shake, .28)
        if (Math.random() < dt * 40) this.puffs.puff({ at: [x + (Math.random() - .5) * 20, low + .5, 1], count: 1, spread: 4, size: [1, 5], life: [.8, 2], tone: '#c89a6c', alpha: .6 })
        for (const z of [-7, 1]) this.stamp(x, z, 2.6, 1)
      }
      for (const [i, [sx, sy, sz]] of o.stacks.entries()) if (o.visible && Math.random() < dt * (m.stalled > f.tick ? 30 : 13)) this.puffs.puff({ at: [o.position.x + sx * .95, o.position.y + sy, sz - 4 + i], go: [-1, 5, 0], count: 1, spread: .8, size: [.6, 4], life: [1, 2.6], tone: m.stalled > f.tick ? '#e8e8e4' : '#4a4048', alpha: .7 })
      for (const [i, spike] of this.spikes.entries()) {
        const now = m.spikes[i], mark = this.marks[i]!
        spike.visible = !!now && f.tick + part > now.at - 20
        mark.visible = !!now && f.tick < now.at
        if (!now) continue
        const k = f.tick + part - now.at, y = this.high(now.x, 0)
        mark.position.set(now.x, y + .6, .6)
        spike.position.set(now.x, y + 8 + (k < 0 ? 5 : k < 4 ? 5 - k * 2.6 : -5.4 + Math.max(0, k - 12) * 1.1), -.4)
      }
    } else {
      const ready = f.stage.act === 3 && !!f.lights, near = f.stage.act === 3 ? Math.min(1, f.stage.t / (100 * RATE)) : .2
      o.position.z = -86 + near * 30
      o.position.y = this.high(this.wide / 2, o.position.z) + 1
      o.update(dt, { roll: .25, night: 0, rage: 0, dead: f.stage.act === 4 ? .7 : ready ? 0 : .55 })
      if (o.visible && Math.random() < dt * 8) this.puffs.puff({ at: [o.position.x + (Math.random() - .5) * 10, o.position.y + 24, o.position.z], go: [-2, 5, 0], count: 1, spread: 2, size: [2, 9], life: [2, 4], tone: '#4a3a4a', alpha: .55 })
    }
    if (beam) {
      const at = f.beam(), warm = f.lights ? Math.max(0, Math.min(1, (f.tick - (f.lights.at - WARN)) / 20)) : 0, over = f.lights && f.tick > f.lights.at + SWEEP - 8
      const x = at ?? (f.lights ? f.lights.dir > 0 ? -16 : this.wide + 16 : this.wide / 2), y = this.high(x, 0), from = new Vector3(o.position.x, o.position.y + 13.5, o.position.z + 13)
      const power = over ? 0 : warm * (at === undefined ? (Math.sin(t * 9) > -.3 ? .8 : .45) : 1)
      beam.power.value += (power - beam.power.value) * (1 - Math.exp(-dt * 12))
      beam.o.visible = beam.power.value > .01
      beam.o.position.copy(from)
      const to = new Vector3(x, y, 1.5), long = from.distanceTo(to) + 14
      beam.o.lookAt(to)
      beam.o.scale.set(1, 1, long)
      this.spot.position.copy(from)
      this.spot.target.position.copy(to)
      this.spot.intensity = beam.power.value * 26
      if (at !== undefined && Math.random() < dt * 40) this.puffs.puff({ at: [x + (Math.random() - .5) * 8, y + 1 + Math.random() * 4, 1], count: 1, spread: 1, size: [.1, .3], life: [.4, .9], tone: '#fff0c0', glow: 2.4, hot: '#ffe9a0', alpha: .9 })
    }
  }

  // ---------------------------------------------------------------- camera

  /** Everything worth looking at, in one frame. Nothing important may fall off it. */
  frame(dt: number, aspect: number) {
    const { f, camera, pan, wide } = this, { act } = f.stage
    if (this.align) {
      // A strip right above the soil of a laptop: the same place above and below.
      const [x, width] = this.align, tan = Math.tan(camera.fov * Math.PI / 360), high = width / aspect, far = high / 2 / tan, tall = act === 5 ? 1.5 : 0
      Object.assign(pan, { x, width })
      this.shake = Math.max(0, this.shake - dt * 1.7)
      const s = this.reduced ? 0 : this.shake ** 2 * .3, t = this.clock * 34
      camera.position.set(x, -7 + tall + high * .3 + far * .1 + Math.sin(t) * s, far)
      camera.lookAt(x, -7 + tall + high * .3, 0)
      this.air.follow(x, -8, -2)
      return
    }
    let left = wide / 2 - 18, right = wide / 2 + 18
    const see = (x: number, room = 7) => {
      left = Math.min(left, x - room)
      right = Math.max(right, x + room)
    }
    if (act === 5) {
      const m = f.machine!, x = f.step5 === 'join' ? wide / 2 : Math.max(18, Math.min(wide - 18, m.x))
      left = x - 27
      right = x + 27
    } else if (act === 4) {
      left = wide / 2 - 31
      right = wide / 2 + 31
    } else if (act === 3) {
      left = 1
      right = wide - 1
    }
    for (const sprout of f.sprouts) see(sprout.x, 9)
    for (const clan of f.clans) if (clan.state === 'up') see(clan.x, 8)
    for (const unit of f.units) if (unit.state === 2) see(unit.x, 5)
    if (f.heap) see(f.heap.x, 11)
    const width = Math.min(act === 5 ? 96 : wide + 6, right - left), ease = dt ? 1 - Math.exp(-dt * (width > pan.width ? 3.2 : 1.6)) : 1
    pan.width += (width - pan.width) * ease
    pan.x += ((left + right) / 2 - pan.x) * ease
    this.shake = Math.max(0, this.shake - dt * 1.7)
    const tan = Math.tan(camera.fov * Math.PI / 360), far = pan.width / 2 / tan / aspect, s = this.reduced ? 0 : this.shake ** 2 * .7, t = this.clock * 34, tall = act === 5 ? 2.5 : act === 4 ? 2 : act === 3 ? 1 : 0
    const ground = act === 5 ? -7.5 : -7
    camera.position.set(pan.x + Math.sin(this.clock * .13) * 1.4 + Math.sin(t) * s, ground + far * .13 + 2 + tall + Math.sin(t * 1.3) * s, far * .99)
    camera.lookAt(pan.x + Math.sin(t) * s * .5, ground + tall + pan.width * .1, 0)
    this.air.follow(pan.x, -8, -2)
  }
  /** From a place on the screen, -1 to 1, to a place along the hill */
  where(nx: number) {
    const v = new Vector3(nx, -.2, .5).unproject(this.camera).sub(this.camera.position).normalize()
    return this.camera.position.x - v.x / v.z * this.camera.position.z
  }
  /** From a place on the hill to a place on the screen, -1 to 1 */
  at(x: number, up = 0): [number, number] {
    const v = new Vector3(x, this.high(x, 0) + up, 0).project(this.camera)
    return [v.x, v.y]
  }
  reflect(renderer: WebGPURenderer) {
    this.air.reflect(renderer, .6)
  }
  dispose() {
    for (const one of this.heroes) one.dispose()
    this.air.dispose()
    this.press.dispose()
    this.scene.traverse((o) => {
      const { geometry, material } = o as Mesh
      geometry?.dispose()
      for (const m of [material].flat()) m?.dispose?.()
    })
  }
}
const blend = new Color()
/** The trample map: how many points, and the part of the hill that it covers */
const PW = 256, PH = 56, PX = 16, PZ = 16, PD = 30
const smooth = (k: number) => {
  const x = Math.max(0, Math.min(1, k))
  return x * x * (3 - 2 * x)
}
const dip = (u: number) => smooth(1 - Math.abs(u))
/** The bowl of the puddle on the Summit Clod */
const hollow = (x: number, z: number) => smooth((1 - Math.hypot((x - WIDE / 2) / 9, (z + .6) / 5.4)) * 2.6)
