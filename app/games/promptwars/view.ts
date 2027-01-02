import * as THREE from 'three'
import { KINDS, SIZES, TEAMS, type Size } from './rules'
import { CELL, Land, OPEN, WOOD } from './land'
import { sizeOf } from './formations'
import { CAMP, MELEE, MOVES, RUNS, SQUARE_FLAG, type Frame, type Row, type TownRow, type WorkRow } from './room'
import { box, campfire, cannon, canvasTent, colours, dead, deadHorse, dressOf, merge, rider, soldier, UP, type Part } from './figures'
import { bridge, maskOf, random, town as townOf, tree, work as workOf } from './scenery'
import { FIGHTS, FLEES, MOVING, ON_LIMBER, patch, READY, type Shared } from './paint'

/**
 * The battlefield in 3D, seen like an old strategy game: no perspective, always the same slant, turned in quarters.
 * One unit of the scene is three metres, and the north-west corner of the map is at 0, 0. Soldiers are moved by the graphics card; the processor only tells it where each
 * battalion is.
 */
const M = 3, RISE = 1.5
const sx = (x: number) => x / M, sz = sx
export const toWorld = (x: number, z: number) => ({ x: x * M, y: z * M })
/** Somebody of 1.75 metres is this many times as tall on the field, or nobody would see them */
const TALL = 1.3, GUN = 1.5, FLAG = 2.3
/** From how wide a picture on the figures lose their buttons */
const CLOSE = 150

/** Figures of one kind; every unit gets a block of them. Who is close to the camera is drawn a second time with all the details, and the plain one only throws the shadow. */
class Pool {
  readonly meshes: THREE.Mesh[] = []
  private readonly plain: [spot: THREE.InstancedBufferAttribute, from: THREE.InstancedBufferAttribute, slot: THREE.InstancedBufferAttribute]
  private readonly fine?: Pool['plain']
  private readonly fineShape?: THREE.InstancedBufferGeometry
  private readonly shape: THREE.InstancedBufferGeometry
  private readonly free: number[]
  private readonly spare: number[]
  private readonly close = new Map<number, number>()
  constructor(make: (fine: boolean) => Part[], scale: number, readonly block: number, blocks: number, shared: Shared, shadow: boolean, close: number) {
    const layer = (fine: boolean, n: number) => {
      const geometry = merge(make(fine), scale, true) as THREE.InstancedBufferGeometry, list = [4, 4, 1].map(size => new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage)) as Pool['plain']
      list[2].array.fill(-1);
      ['aSpot', 'aFrom', 'aSlot'].forEach((name, i) => geometry.setAttribute(name, list[i]!))
      geometry.instanceCount = n
      const mesh = new THREE.Mesh(geometry, patch(close ? new THREE.MeshStandardMaterial({ vertexColors: true }) : new THREE.MeshLambertMaterial({ vertexColors: true }), shared, 'figure'))
      mesh.frustumCulled = false
      mesh.castShadow = shadow && !fine
      mesh.receiveShadow = shadow && fine
      if (mesh.castShadow) mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial(), shared, 'figure', true)
      this.meshes.push(mesh)
      return [geometry, list] as const
    };
    [this.shape, this.plain] = layer(false, block * blocks)
    this.shape.instanceCount = 0
    if (close) {
      [this.fineShape, this.fine] = layer(true, block * close)
      this.fineShape.instanceCount = 0
    }
    this.free = Array.from({ length: blocks }, (_, i) => blocks - 1 - i)
    this.spare = Array.from({ length: close }, (_, i) => close - 1 - i)
  }
  take() {
    const block = this.free.pop() ?? -1
    this.shape.instanceCount = Math.max(this.shape.instanceCount, (block + 1) * this.block)
    return block
  }
  /** Where everybody of this block stands; who has no place disappears. Who already stood somewhere walks there. */
  set(block: number, slot: number, spots: Spot[], seeds: number, time: number) {
    if (block < 0) return
    const [a, f, s] = this.plain.map(l => l.array as Float32Array) as [Float32Array, Float32Array, Float32Array], id = this.close.has(block) ? slot + 1000 : slot
    for (let i = 0; i < this.block; i++) {
      const n = block * this.block + i, at = n * 4, p = spots[i], fresh = s[n]! < 0 || time < 0
      if (!p) {
        s[n] = -1
        continue
      }
      f.set([fresh ? p[0] : a[at]!, fresh ? p[1] : a[at + 1]!, 0, time], at)
      a.set([p[0], p[1], ((i * 7919 + seeds * 104729) % 1000) / 1000, p[2]], at)
      s[n] = id
    }
    this.send(block)
  }
  /** About turn: the front is now the other way, while everybody keeps the same place and turns around in it. */
  mirror(block: number, time: number) {
    if (block < 0) return
    const [a, f] = this.plain.map(l => l.array as Float32Array) as [Float32Array, Float32Array]
    for (let at = block * this.block * 4; at < (block + 1) * this.block * 4; at += 4) {
      a[at] = -a[at]!
      a[at + 1] = -a[at + 1]!
      f.set([a[at]!, a[at + 1]!, Math.PI, time], at)
    }
    this.send(block)
  }
  /** With or without the details */
  near(block: number, on: boolean) {
    if (!this.fine || block < 0 || on === this.close.has(block) || (on && !this.spare.length)) return
    if (on) {
      this.close.set(block, this.spare.splice(this.spare.indexOf(Math.min(...this.spare)), 1)[0]!)
      this.fineShape!.instanceCount = Math.max(...this.close.values()) * this.block + this.block
    } else {
      const at = this.close.get(block)!
      this.close.delete(block)
      this.spare.push(at)
      this.fineShape!.instanceCount = Math.max(-1, ...this.close.values()) * this.block + this.block
      this.fine[2].array.fill(-1, at * this.block, (at + 1) * this.block)
      this.touch(this.fine[2], at, 1)
    }
    const s = this.plain[2].array
    for (let n = block * this.block; n < (block + 1) * this.block; n++) if (s[n]! >= 0) s[n] = s[n]! % 1000 + (on ? 1000 : 0)
    this.send(block)
  }
  private send(block: number) {
    const close = this.close.get(block)
    this.plain.forEach((list, k) => {
      const size = k < 2 ? 4 : 1
      this.touch(list, block, size)
      if (close === undefined) return
      const from = list.array.subarray(block * this.block * size, (block + 1) * this.block * size), to = this.fine![k]!
      to.array.set(k < 2 ? from : from.map(n => n < 0 ? -1 : n % 1000), close * this.block * size)
      this.touch(to, close, size)
    })
  }
  private touch(list: THREE.InstancedBufferAttribute, block: number, size: number) {
    list.addUpdateRange(block * this.block * size, this.block * size)
    list.needsUpdate = true
  }
  give(block: number) {
    if (block < 0) return
    this.near(block, false)
    this.set(block, -1, [], 0, 0)
    this.free.push(block)
  }
  /** After a picture the changed parts are on the card. */
  clear() {
    for (const list of [...this.plain, ...this.fine ?? []]) list.clearUpdateRanges()
  }
}
type Spot = [right: number, ahead: number, turn: number]

const FIRES = 12, fire = (i: number) => [(i % 4 - 1.5) * 6.4 + (i >> 2) % 2 * 1.5, (Math.floor(i / 4) - 1) * 6.6] as const
/** The places of the figures: as wide as the real front, and deep enough to see. */
function places(row: Row, most: number, arm: string): Spot[] {
  const [, , kind, , , , men, files, flags, gap] = row, n = Math.max(3, Math.round(men / KINDS[kind]!.men * most)), out: Spot[] = [], jitter = (i: number, k: number) => (((i * k) % 17) / 17 - 0.5)
  if (flags & CAMP) {
    // Horses stand in rows along a rope, people sit around their fires.
    for (let i = 0; i < n; i++) {
      if (arm === 'horse') {
        const row = Math.floor(i / 15)
        out.push([(i % 15 - 7) * 1.5 + jitter(i, 7) * 0.5, 6 - row * 6 + jitter(i, 5) * 0.5, (row % 2) * Math.PI + jitter(i, 11) * 0.5])
      } else {
        const [x, z] = fire(i % FIRES), a = Math.floor(i / FIRES) * 0.58 + i * 0.9, d = 1.7 + (i * 7 % 5) * 0.32
        out.push([x + Math.sin(a) * d, z + Math.cos(a) * d, a + Math.PI + jitter(i, 13) * 1.3])
      }
    }
    return out
  }
  if (flags & SQUARE_FLAG) {
    const side = Math.max(13, men / 16 * 0.56 / M + 7), each = Math.ceil(n / 8)
    for (let i = 0; i < n; i++) {
      const edge = i % 4, inner = Math.floor(i / 4) % 2, k = Math.floor(i / 8), a = ((k + 0.5) / each - 0.5) * side, b = side / 2 - inner * 1.15, t = edge * Math.PI / 2
      out.push([a * Math.cos(t) + b * Math.sin(t), -a * Math.sin(t) + b * Math.cos(t), t])
    }
    return out
  }
  const [front] = sizeOf({ kind, men, files, square: false, gap }), wide = Math.max(front / M, arm === 'horse' ? 4.6 : 2.9), space = (arm === 'horse' ? 1.75 : 1.02) * Math.max(1, gap * 0.8), columns = Math.min(n, Math.max(arm === 'horse' ? 3 : 3, Math.round(wide / space))), step = (arm === 'horse' ? 4.1 : 1.3) * (gap > 1.6 ? 1.9 : 1), rows = Math.ceil(n / columns)
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / columns), last = r === rows - 1 ? n - r * columns : columns, c = i % columns, loose = gap > 1.6 ? 2.2 : 0.14
    out.push([((c + 0.5) / last - 0.5) * (last / columns) * wide + jitter(i, 7) * loose, (rows - 1) / 2 * step - r * step + jitter(i, 11) * loose, 0])
  }
  return out
}

// ——— The view ———

interface Body { row: Row; slot: number; x: number; z: number; d: number; fx: number; fz: number; fd: number; tx: number; tz: number; td: number; at: number; span: number; shape: string; men: number; blocks: [Pool, number][]; fired: number; pace: number; name?: string; corps?: string }
export interface Look { x: number; z: number; wide: number; turn: number }
export type Mark3 = NonNullable<Frame['marks']>[number]
export interface Options { canvas: HTMLCanvasElement; labels: HTMLElement; seed: number; size: Size; calm: boolean; /** Phones get fewer figures */ light: boolean; tv: boolean }

export class FieldView {
  readonly land: Land
  readonly look: Look
  private aim: Look
  private gl: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 3000)
  private sun = new THREE.DirectionalLight('#ffe6bf', 3.5)
  private shared: Shared
  private bodies = new Map<number, Body>()
  private pools: Record<'foot' | 'bear' | 'crew' | 'light' | 'lance' | 'heavy' | 'gun' | 'tent' | 'fire', Pool>
  private banners: Pool[]
  private slots = Array.from({ length: 512 }, (_, i) => 511 - i)
  private puffs: { mesh: THREE.Mesh; born: THREE.InstancedBufferAttribute; kind: THREE.InstancedBufferAttribute; next: number; low: number; high: number }
  private dust: FieldView['puffs']
  private flash: FieldView['puffs']
  private fallen: THREE.InstancedMesh
  private fallenHorses: THREE.InstancedMesh
  private fell = [0, 0]
  private looked = -9
  private townGroup = new THREE.Group()
  private workGroup = new THREE.Group()
  private markGroup = new THREE.Group()
  private camp = new THREE.Group()
  private riderMesh: THREE.InstancedMesh
  private dashes: THREE.InstancedMesh
  private towns: TownRow[] = []
  private yaw = 0
  private time = 0
  private fogAt = -9
  private shake = 0
  private tags: HTMLElement[] = []
  private size: [number, number] = [0, 0]
  private width = 0
  marks: Mark3[] = []
  works: WorkRow[] = []
  /** The points that our own units still have to pass */
  ways: NonNullable<Frame['ways']> = {}
  /** The side this screen belongs to, or -1 for everybody */
  team = -1
  side = -1
  sides: number[] = []
  /** Everything is in sight: the war is over, or this is the film */
  open = false
  showOrders = true
  /** Pixels at the left (or, negative, at the right) that lie behind a panel: the middle of the picture moves away from it */
  lean = 0
  chosen = -1
  /** Smoke and guns, for the sound */
  heard: (type: string, near: number) => void = () => {}
  moved = false

  constructor(private readonly o: Options) {
    const { canvas, seed, size, light } = o, land = this.land = new Land(seed, size), { cols, rows } = land
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: !light, powerPreference: 'high-performance' })
    this.gl.setPixelRatio(Math.min(light ? 1.6 : 2, devicePixelRatio || 1))
    this.gl.shadowMap.enabled = !light
    this.gl.shadowMap.type = THREE.PCFShadowMap
    this.gl.toneMapping = THREE.ACESFilmicToneMapping
    this.gl.toneMappingExposure = 0.92
    this.scene.background = new THREE.Color('#232833')
    this.sun.castShadow = !light
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.bias = -0.0006
    this.sun.shadow.normalBias = 0.06
    this.sun.shadow.radius = 2
    this.scene.add(this.sun, this.sun.target, new THREE.HemisphereLight('#cfe0f2', '#8b7b52', light ? 1.7 : 0.85))
    if (!light) this.sky()

    const high = new Float32Array((cols + 1) * (rows + 1))
    land.height.forEach((h, i) => {
      high[i] = h / M * RISE
    })
    const half = new Uint16Array(high.length)
    high.forEach((h, i) => {
      half[i] = THREE.DataUtils.toHalfFloat(h)
    })
    // Figures on a bridge walk over its deck.
    for (const c of land.crossings) {
      if (c.ford) continue
      const deck = THREE.DataUtils.toHalfFloat(this.deck(c) + 1.12)
      for (let r = 0; r <= rows; r++) for (let k = 0; k <= cols; k++) if (Math.abs(k * CELL - c.x) < 58 && Math.abs(r * CELL - c.y) < 26) half[r * (cols + 1) + k] = deck
    }
    const texture = (data: Float32Array | Uint16Array | Uint8Array, w: number, h: number, format: THREE.PixelFormat, type: THREE.TextureDataType, filter: THREE.MagnificationTextureFilter) => {
      const t = new THREE.DataTexture(data, w, h, format, type)
      t.magFilter = filter
      t.minFilter = filter
      t.needsUpdate = true
      return t
    }
    const mask = maskOf(land, light ? 7 : 4)
    this.shared = {
      uUnits: { value: texture(new Float32Array(512 * 4 * 4), 512, 4, THREE.RGBAFormat, THREE.FloatType, THREE.NearestFilter) },
      uHeight: { value: texture(half, cols + 1, rows + 1, THREE.RedFormat, THREE.HalfFloatType, THREE.LinearFilter) },
      uFog: { value: texture(new Uint8Array(cols / 2 * rows / 2), cols / 2, rows / 2, THREE.RedFormat, THREE.UnsignedByteType, THREE.LinearFilter) },
      uLand: { value: new THREE.Vector4(sx(land.w), sz(land.h), cols, rows) },
      uMask: { value: texture(mask.data, mask.w, mask.h, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter) },
      uLook: { value: new THREE.Vector3() },
      uTime: { value: 0 }
    }
    this.paintGround()
    this.plant()
    const figures = light ? 56 : 128, riders = light ? 24 : 44, most = 230, pool = (make: (fine: boolean) => Part[], scale: number, block: number, blocks: number, close = 0, shadow = !light) => {
      const p = new Pool(make, scale, block, blocks, this.shared, shadow, light ? 0 : close)
      this.scene.add(...p.meshes)
      return p
    }
    this.pools = {
      foot: pool(fine => soldier('shako', fine), TALL, figures, 200, 12), bear: pool(fine => soldier('bear', fine), TALL, figures, 50, 5), crew: pool(fine => soldier('shako', fine, true), TALL, 52, 90, 10), light: pool(fine => rider('shako', fine), TALL, riders, 70, 8), lance: pool(fine => rider('lancer', fine, true), TALL, riders, 40, 6),
      heavy: pool(fine => rider('helmet', fine), TALL, riders, 40, 6), gun: pool(cannon, GUN, 10, 90, 10), tent: pool(canvasTent, 1.45, 6, most), fire: pool(campfire, 1.3, FIRES, most, 0, false)
    }
    this.banners = TEAMS.map((_, t) => pool(() => colours(t), FLAG, 1, most))
    const cloud = (ink: string, n: number, solid: number, glows = false) => {
      const geometry = new THREE.InstancedBufferGeometry(), born = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage), kind = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4).setUsage(THREE.DynamicDrawUsage)
      geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
      geometry.setIndex([0, 1, 2, 0, 2, 3])
      geometry.setAttribute('aBorn', born)
      geometry.setAttribute('aPuff', kind)
      geometry.instanceCount = n
      const mesh = new THREE.Mesh(geometry, patch(new THREE.MeshBasicMaterial({ color: ink, transparent: true, opacity: solid, depthWrite: false, blending: glows ? THREE.AdditiveBlending : THREE.NormalBlending }), this.shared, 'puff'))
      mesh.frustumCulled = false
      mesh.renderOrder = glows ? 3 : 2
      this.scene.add(mesh)
      return { mesh, born, kind, next: 0, low: n, high: -1 }
    }
    this.puffs = cloud('#e9e4d8', light ? 1400 : 4200, 0.62)
    this.dust = cloud('#b09a74', light ? 300 : 1100, 0.5)
    this.flash = cloud('#ffb14a', light ? 200 : 700, 1, true)
    const bodies = (parts: Part[], n: number) => {
      const mesh = new THREE.InstancedMesh(merge(parts, TALL), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), this.shared, 'dead'), n)
      mesh.count = 0
      mesh.frustumCulled = false
      mesh.receiveShadow = !light
      this.scene.add(mesh)
      return mesh
    }
    this.fallen = bodies(dead(), light ? 700 : 2600)
    this.fallenHorses = bodies(deadHorse(), light ? 150 : 500)
    this.riderMesh = this.instances(merge(rider('shako', !light).filter(p => !p.when || p.when === UP).map(p => ({ ...p, ink: p.tint === 1 ? '#3f5f45' : p.tint === 4 ? '#5a351c' : p.tint ? '#d9a62e' : p.ink })), TALL), 24, '#fff', true)
    this.dashes = this.instances(box(0.8, 0.16, 2.6), 3000, '#ffcf21')
    this.dashes.castShadow = false
    this.scene.add(this.townGroup, this.workGroup, this.markGroup, this.camp)
    this.look = { x: sx(land.w / 2), z: sz(land.h / 2), wide: 420, turn: 0 }
    this.aim = { ...this.look }
  }
  /** A sky to shine in steel and water: blue above, bright at the sun, green and brown below */
  private sky() {
    const scene = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 v; void main() { v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 v; void main() { float sun = max(0.0, dot(v, normalize(vec3(-0.55, 0.78, 0.25)))); vec3 c = v.y > 0.0 ? mix(vec3(0.95, 0.92, 0.83), vec3(0.3, 0.5, 0.82), pow(v.y, 0.55)) : mix(vec3(0.42, 0.4, 0.26), vec3(0.2, 0.2, 0.11), -v.y); gl_FragColor = vec4(c + vec3(1.0, 0.85, 0.6) * (pow(sun, 24.0) * 2.5 + pow(sun, 400.0) * 18.0), 1.0); }' })), maker = new THREE.PMREMGenerator(this.gl)
    scene.add(dome)
    this.scene.environment = maker.fromScene(scene, 0.02).texture
    this.scene.environmentIntensity = 0.55
    maker.dispose()
    dome.geometry.dispose()
    dome.material.dispose()
  }
  private instances(geometry: THREE.BufferGeometry, n: number, colour: string, painted = false) {
    const mesh = new THREE.InstancedMesh(geometry, patch(new THREE.MeshLambertMaterial({ color: colour, vertexColors: painted }), this.shared, 'solid'), n)
    mesh.count = 0
    mesh.castShadow = !this.o.light
    mesh.frustumCulled = false
    this.scene.add(mesh)
    return mesh
  }
  /** Something that was built, as one lump */
  private solid(parts: Part[], scale = 1) {
    const mesh = new THREE.Mesh(merge(parts, scale), patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), this.shared, 'solid'))
    mesh.castShadow = mesh.receiveShadow = !this.o.light
    return mesh
  }
  /** How high a bridge lies */
  private deck(c: { x: number; y: number }) {
    const [x, z] = [sx(c.x), sz(c.y)]
    return Math.max(this.high(x, z), this.high(x - 15, z), this.high(x + 15, z)) - 0.4
  }
  high(x: number, z: number) {
    return this.land.high(x * M, z * M) / M * RISE
  }

  // ——— The land ———

  private paintGround() {
    // The land goes on a while behind its edge, in the dark, so the map never ends at a cliff.
    const { land } = this, w = sx(land.w), h = sz(land.h), rim = 360, more = Math.ceil(rim / (w / land.cols)), side = more * w / land.cols, geometry = new THREE.PlaneGeometry(w + side * 2, h + side * 2, land.cols + more * 2, land.rows + more * 2).rotateX(-Math.PI / 2).translate(w / 2, 0, h / 2), p = geometry.attributes.position!
    for (let i = 0; i < p.count; i++) p.setY(i, this.high(Math.min(w, Math.max(0, p.getX(i))), Math.min(h, Math.max(0, p.getZ(i)))))
    geometry.computeVertexNormals()
    const ground = new THREE.Mesh(geometry, patch(this.o.light ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial(), this.shared, 'ground'))
    ground.receiveShadow = true
    this.scene.add(ground)
    for (const c of land.crossings) {
      if (c.ford) continue
      const deck = this.solid(bridge()), [x, z] = [sx(c.x), sz(c.y)]
      deck.position.set(x, this.deck(c), z)
      this.scene.add(deck)
    }
  }
  private plant() {
    const { land } = this, { light } = this.o, rnd = random(land.seed), lists: Record<'oak' | 'poplar' | 'bush', number[][]> = { oak: [], poplar: [], bush: [] }, each = light ? 1 : 2.4
    for (let r = 0; r < land.rows; r++) {
      for (let c = 0; c < land.cols; c++) {
        const cover = land.cover[r * land.cols + c], n = cover === WOOD ? each : cover === OPEN && rnd() < 0.02 ? 1 : 0
        for (let i = 0; i < n; i++) {
          if (n === 2.4 && i === 2 && rnd() >= 0.4) continue
          const kind = cover === WOOD ? (rnd() < 0.14 ? 'bush' : rnd() < 0.1 ? 'poplar' : 'oak') : rnd() < 0.55 ? 'bush' : rnd() < 0.3 ? 'poplar' : 'oak'
          lists[kind].push([sx((c + rnd()) * CELL), sz((r + rnd()) * CELL), 0.72 + rnd() * 0.62, rnd()])
        }
      }
    }
    // Poplars along every other road, and gardens around the towns
    const clear = (x: number, y: number) => land.cover[Math.min(land.rows - 1, Math.max(0, Math.floor(y / CELL))) * land.cols + Math.min(land.cols - 1, Math.max(0, Math.floor(x / CELL)))] === OPEN
    for (const [r, { way }] of land.roads.entries()) {
      if (r % 4 > 1) continue
      for (let i = 1, left = 0; i < way.length; i++) {
        const [ax, ay] = way[i - 1]!, [bx, by] = way[i]!, l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l
        for (; left < l; left += 30) for (const s of [-1, 1]) {
          const x = ax + ux * left - uy * s * 19, y = ay + uy * left + ux * s * 19
          if (clear(x, y) && rnd() < 0.86) lists.poplar.push([sx(x), sz(y), 0.75 + rnd() * 0.25, rnd()])
        }
        left -= l
      }
    }
    for (const s of land.sites) {
      for (let i = 0; i < 26; i++) {
        const a = rnd() * 6.28, d = 108 + rnd() * 40, x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d
        if (land.roads.every(({ way }) => way.every(([px, py]) => Math.hypot(px - x, py - y) > 24))) lists[rnd() < 0.5 ? 'bush' : 'oak'].push([sx(x), sz(y), 0.5 + rnd() * 0.3, rnd()])
      }
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), leaves = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), this.shared, 'leaves'), shade = patch(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), this.shared, 'leaves', true)
    for (const kind of ['oak', 'poplar', 'bush'] as const) {
      // In pieces, so what is out of the picture costs nothing; each with and without the details
      const pieces = new Map<number, number[][]>(), shapes = light ? [tree(kind, false)] : [tree(kind, true), tree(kind, false)], across = sx(land.w) / 8
      for (const t of lists[kind]) {
        const key = Math.floor(t[0]! / across) * 100 + Math.floor(t[1]! / across)
        pieces.set(key, [...pieces.get(key) ?? [], t])
      }
      for (const list of pieces.values()) {
        const wood = shapes.map((shape) => {
          const mesh = new THREE.InstancedMesh(shape, leaves, list.length)
          mesh.castShadow = mesh.receiveShadow = !light
          mesh.customDepthMaterial = shade
          list.forEach(([x, z, size, a], i) => {
            m.compose(new THREE.Vector3(x!, this.high(x!, z!) - 0.1, z!), q.setFromAxisAngle(up, a! * 6), new THREE.Vector3(size!, size! * (0.85 + a! * 0.3), size!))
            mesh.setMatrixAt(i, m)
            mesh.setColorAt(i, c.setHSL(0.17 + a! * 0.1, 0.3, 0.72 + (a! * 7 % 1) * 0.24))
          })
          mesh.computeBoundingSphere()
          this.scene.add(mesh)
          return mesh
        })
        if (!light) this.woods.push(wood)
      }
    }
    if (light) return
    // Grass and corn, where you look
    const n = 48000, blade = new THREE.InstancedBufferGeometry(), points: number[] = [], spots = new Float32Array(n * 4)
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4, d = 0.1 + i * 0.07, x = Math.cos(a) * d, z = Math.sin(a) * d
      points.push(x - 0.06, 0, z + 0.04, x + 0.06, 0, z - 0.04, x * 1.9, 0.7 + i % 3 * 0.15, z * 1.9)
    }
    blade.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
    for (let i = 0; i < spots.length; i++) spots[i] = rnd()
    blade.setAttribute('normal', new THREE.Float32BufferAttribute(points.map((_, i) => i % 3 === 1 ? 1 : 0), 3))
    blade.setAttribute('aTuft', new THREE.InstancedBufferAttribute(spots, 4))
    blade.instanceCount = n
    this.grass = new THREE.Mesh(blade, patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), this.shared, 'blade'))
    this.grass.frustumCulled = false
    this.grass.receiveShadow = true
    this.scene.add(this.grass)
  }
  private grass?: THREE.Mesh
  private woods: THREE.Mesh[][] = []
  private build() {
    this.townGroup.clear()
    this.land.sites.forEach((site, n) => {
      const town = this.towns[n]
      if (!town) return
      const X = sx(site.x), Z = sz(site.y), base = this.high(X, Z), parts = townOf(n, town.level, town.walls > 0, (x, z) => this.high(X + x, Z + z) - base)
      if (town.team >= 0) for (const p of colours(town.team)) parts.push({ ...p, swing: undefined, g: p.g.scale(3.6, 3.6, 3.6).rotateY(2.3).translate(-14, 0, 11) })
      const mesh = this.solid(parts)
      mesh.position.set(X, base, Z)
      this.townGroup.add(mesh)
    })
  }
  private raise() {
    this.workGroup.clear()
    for (const w of this.works) {
      const mesh = this.solid(workOf(w.kind, 0.3 + w.built * 0.7)), [x, z] = [sx(w.x), sz(w.y)]
      mesh.position.set(x, w.kind === 'bridge' ? Math.max(this.high(x - 15, z), this.high(x + 15, z)) - 0.5 : this.high(x, z), z)
      mesh.rotation.y = Math.PI - w.dir * Math.PI / 180
      this.workGroup.add(mesh)
    }
  }

  // ——— What the server tells ———

  feed(frame: Frame, full = false, span = 0.42) {
    if (full) for (const id of [...this.bodies.keys()]) this.drop(id)
    for (const row of frame.u) this.place(row, span)
    for (const id of frame.x) this.drop(id)
    for (const [id, [name, corps]] of Object.entries(frame.names ?? {})) Object.assign(this.bodies.get(Number(id)) ?? {}, { name, corps })
    if (frame.towns) {
      const changed = frame.towns.some((t, i) => !this.towns[i] || t.team !== this.towns[i].team || t.level !== this.towns[i].level || !t.walls !== !this.towns[i].walls)
      this.towns = frame.towns
      if (changed) this.build()
    }
    if (frame.works) {
      this.works = frame.works
      this.raise()
    }
    if (frame.marks) {
      this.marks = frame.marks
      this.drawMarks()
    }
    if (frame.ways) this.ways = frame.ways
    if (frame.hq) this.pitch(frame.hq)
    this.ride(frame.riders ?? [])
    for (const f of frame.f) this.fire(f)
    this.dash()
  }
  private place(row: Row, span: number) {
    const [id, team, kind, x, y, dir, men, files, flags, gap] = row, d = dir * Math.PI / 180, { arm } = KINDS[kind]!
    let b = this.bodies.get(id)
    if (!b) {
      const slot = this.slots.pop() ?? 511, at = { x: sx(x), z: sz(y) }, p = this.pools, blocks: [Pool, number][] = []
      for (const pool of arm === 'horse' ? [kind === 4 ? p.lance : kind === 5 ? p.heavy : p.light] : arm === 'guns' ? [p.crew, p.gun] : [kind === 2 ? p.bear : p.foot]) blocks.push([pool, pool.take()])
      blocks.push([this.banners[team]!, this.banners[team]!.take()], [p.tent, p.tent.take()])
      if (arm !== 'horse') blocks.push([p.fire, p.fire.take()])
      b = { row, slot, ...at, d, fx: at.x, fz: at.z, fd: d, tx: at.x, tz: at.z, td: d, at: this.time, span, shape: '', men, blocks, fired: -99, pace: 0 }
      this.bodies.set(id, b)
      const data = this.shared.uUnits.value.image.data as unknown as Float32Array
      dressOf(team, kind).forEach((c, i) => data.set([c.r, c.g, c.b], (512 * (i + 1) + slot) * 4))
    }
    // Who suddenly looks the other way did an about turn: every man in his place.
    if (Math.abs(Math.atan2(Math.sin(d - b.d), Math.cos(d - b.d))) > 2 && !(flags & (RUNS | CAMP))) {
      b.d += Math.PI
      for (const [pool, block] of b.blocks) if (pool !== this.pools.tent && pool !== this.pools.fire && pool.block > 1) pool.mirror(block, this.time)
    }
    Object.assign(b, { pace: Math.hypot(sx(x) - b.x, sz(y) - b.z) * M / span, fx: b.x, fz: b.z, fd: b.d, tx: sx(x), tz: sz(y), td: b.d + Math.atan2(Math.sin(d - b.d), Math.cos(d - b.d)), at: this.time, span, row })
    // Over a bridge they go in a column, whatever their front is.
    const over = files > 5 && !(flags & (SQUARE_FLAG | CAMP | RUNS)) && Math.abs(x - this.land.river(y)) < 78 ? [...this.land.crossings.filter(c => !c.ford), ...this.works.filter(w => w.kind === 'bridge')].find(c => Math.abs(c.x - x) < 90 && Math.abs(c.y - y) < 34) : undefined, aside = over ? Math.round((over.y - y) / 5) * 5 : 0, lie = over ? [...row.slice(0, 7), 5, flags, 0.9, ...row.slice(10)] as unknown as Row : row
    const full = b.blocks[0]![0].block, count = Math.max(3, Math.round(men / KINDS[kind]!.men * full)), shape = [over ? `bridge ${Math.round(dir / 15)} ${aside}` : Math.round(files / 4), flags & (SQUARE_FLAG | CAMP), Math.round(gap * 3), count].join()
    if (shape === b.shape) return
    const fresh = !b.shape, time = fresh ? -99 : this.time
    // The fallen stay where they fell.
    if (!fresh && men < b.men) {
      for (let i = Math.min(6, Math.round((b.men - men) / KINDS[kind]!.men * full)); i > 0; i--) this.fall(b)
    }
    b.shape = shape
    b.men = men
    for (const [pool, block] of b.blocks) {
      let spots: Spot[]
      if (pool === this.pools.gun) {
        const n = Math.max(1, Math.round(men / KINDS[kind]!.men * (kind === 7 ? 10 : 8))), march = files < 3
        spots = Array.from({ length: n }, (_, i): Spot => march ? [(i % 2 - 0.5) * 7, -Math.floor(i / 2) * 15 + 20, flags & CAMP ? i : Math.PI] : [((i + 0.5) / n - 0.5) * n * 4 * gap, 0, 0])
      } else if (pool === this.pools.crew) {
        // Five at every gun, or beside it on the road
        const all = kind === 7 ? 10 : 8, here = flags & CAMP ? [] : Array.from({ length: Math.max(1, Math.round(men / KINDS[kind]!.men * all)) }, (_, i) => files < 3 ? [(i % 2 - 0.5) * 7, -Math.floor(i / 2) * 15 + 20] : [((i + 0.5) / Math.max(1, Math.round(men / KINDS[kind]!.men * all)) - 0.5) * Math.max(1, Math.round(men / KINDS[kind]!.men * all)) * 4 * gap, 0])
        spots = flags & CAMP ? places([id, team, 0, x, y, dir, men / KINDS[kind]!.men * 300, files, flags, gap, 0, 0, 0, '', 0, 0], 52, 'foot') : here.flatMap(([gx, gz]): Spot[] => (files < 3 ? [[-1.7, 2], [1.7, 2], [-1.7, -2], [1.7, -2], [-1.7, -4]] : [[-1.55, 1.3], [1.5, 1.1], [-1.6, -1.1], [1.45, -0.9], [0.5, -3.6]]).map(([a, b]): Spot => [gx! + a!, gz! + b!, files < 3 ? 0 : a! * -0.12]))
      } else if (pool === this.pools.tent) spots = flags & CAMP ? Array.from({ length: 6 }, (_, i): Spot => [(i % 3 - 1) * 8, i < 3 ? 15 : -15, i < 3 ? 0 : Math.PI]) : []
      else if (pool === this.pools.fire) spots = flags & CAMP ? Array.from({ length: arm === 'guns' ? 4 : Math.min(FIRES, count) }, (_, i): Spot => [...fire(i), 0]) : []
      else if (pool.block === 1) spots = [[0, flags & (SQUARE_FLAG | CAMP) ? 0 : -3, 0]]
      else spots = places(lie, pool.block, arm)
      // The column lies along the bridge, wherever they look.
      if (over && pool.block > 1 && arm !== 'guns') {
        const c = Math.cos(d), s = Math.sin(d), way = s < 0 ? -1 : 1
        spots = spots.map(([a, b]): Spot => [b * way * c + (a + sz(aside)) * s, b * way * s - (a + sz(aside)) * c, 0])
      }
      pool.set(block, b.slot, spots, id, time)
    }
  }
  private drop(id: number) {
    const b = this.bodies.get(id)
    if (!b) return
    for (const [pool, block] of b.blocks) pool.give(block)
    this.slots.push(b.slot)
    this.bodies.delete(id)
  }
  private fall(b: Body) {
    const [front] = sizeOf({ kind: b.row[2], men: b.row[6], files: b.row[7], square: !!(b.row[8] & SQUARE_FLAG), gap: b.row[9] }), a = (Math.random() - 0.5) * front / M, c = Math.cos(b.d), s = Math.sin(b.d), x = b.x + c * a + (Math.random() - 0.5) * 4, z = b.z + s * a + (Math.random() - 0.5) * 4
    // The river takes its own.
    if (Math.abs(x * M - this.land.river(z * M)) < 40) return
    const horse = KINDS[b.row[2]]!.arm === 'horse', [coat] = dressOf(b.row[1], b.row[2])
    for (const mounted of horse ? [1, 0] : [0]) {
      const mesh = mounted ? this.fallenHorses : this.fallen, i = this.fell[mounted]!++ % mesh.instanceMatrix.count, X = x + (horse && !mounted ? 2 : 0)
      mesh.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(X, this.high(X, z) - 0.02, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6), new THREE.Vector3(Math.random() < 0.5 ? 1 : -1, 1, 1)))
      mesh.setColorAt(i, mounted ? new THREE.Color(['#5a351c', '#7a4a26', '#241c18'][i % 3]!) : coat)
      mesh.count = Math.min(this.fell[mounted]!, mesh.instanceMatrix.count)
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
  private puff(cloud: FieldView['puffs'], x: number, y: number, z: number, wait: number, life: number, size: number, dx: number, dz: number) {
    const i = cloud.next++ % (cloud.born.array.length / 4)
    cloud.born.array.set([x, y, z, this.time + wait], i * 4)
    cloud.kind.array.set([life, size, dx, dz], i * 4)
    cloud.low = Math.min(cloud.low, i)
    cloud.high = Math.max(cloud.high, i)
  }
  private fire([type, x, y, tx, ty, wide, dir, team]: Frame['f'][number]) {
    const X = sx(x), Z = sz(y), d = dir * Math.PI / 180, fx = Math.sin(d), fz = -Math.cos(d), near = Math.hypot(X - this.look.x, Z - this.look.z) / this.look.wide
    this.heard(type, near)
    if (type === 'clash') return this.puff(this.dust, X + (Math.random() - 0.5) * 8, 0.6, Z + (Math.random() - 0.5) * 8, 0, 1.6, 1.6, 0, 0)
    const big = type !== 'volley', n = big ? 8 : Math.max(7, Math.round(wide / M / 1.3))
    // The unit behind this smoke just fired: its people still have the musket up.
    let who: Body | undefined, least = 30
    for (const b of this.bodies.values()) {
      const far = Math.hypot(b.x - X, b.z - Z)
      if (b.row[1] === team && far < least) [who, least] = [b, far]
    }
    if (who) who.fired = this.time
    for (let i = 0; i < n; i++) {
      const a = ((i + Math.random()) / n - 0.5) * wide / M, ahead = (big ? 3.2 : 2) + Math.random() * 0.8, wait = Math.random() * (big ? 1.4 : 0.6), px = X + -fz * a + fx * ahead, pz = Z + fx * a + fz * ahead
      this.puff(this.flash, px, big ? 1.1 : 1.7, pz, wait, 0.09 + Math.random() * 0.06, big ? 1.5 : 0.5, fx * 0.6, fz * 0.6)
      for (let k = 0; k < (big ? 4 : 2); k++) this.puff(this.puffs, px + fx * k * 1.1, big ? 1.3 : 1.8, pz + fz * k * 1.1, wait + k * 0.05, 5 + Math.random() * 5, (big ? 1.7 : 1) * (0.7 + Math.random() * 0.7), fx * (big ? 5 : 2.6) * Math.random(), fz * (big ? 5 : 2.6) * Math.random())
    }
    if (!big) return
    for (let i = 0; i < 7; i++) this.puff(this.dust, sx(tx) + (Math.random() - 0.5) * 14, 0.4, sz(ty) + (Math.random() - 0.5) * 14, 0.5 + Math.random(), 1.6, 1 + Math.random() * 1.2, 0, 0)
    if (near < 0.3) this.shake = Math.min(1, this.shake + 0.12)
  }
  private pitch(list: NonNullable<Frame['hq']>) {
    while (this.camp.children.length < list.length) {
      const g = new THREE.Group(), { team } = list[this.camp.children.length]!, [coat, facing] = dressOf(team, 2).map(c => '#' + c.getHexString()), mesh = this.solid([
        ...[[-9, 2], [-14, -5]].flatMap(([x, z]) => canvasTent().map((p): Part => ({ ...p, g: p.g.scale(2.3, 2.3, 2.3).translate(x!, 0, z!) }))),
        ...[0, 4.5, 8].flatMap((x, i) => rider(i ? 'shako' : 'bear', !this.o.light).filter(p => !p.when || p.when === UP).map((p): Part => ({ g: p.g.scale(1.6, 1.6, 1.6).translate(x, 0, i * 2 - 2), ink: p.tint === 1 ? coat! : p.tint === 2 ? facing! : p.tint === 3 ? '#e4ddcb' : p.tint === 4 ? ['#d9d4ca', '#5a351c', '#2a211b'][i]! : p.ink }))),
        ...colours(team).map((p): Part => ({ g: p.g.scale(3.3, 3.3, 3.3).rotateY(2.3).translate(3, 0, 7), ink: p.ink }))
      ])
      g.add(mesh)
      this.camp.add(g)
    }
    this.camp.children.forEach((g, i) => {
      g.visible = !!list[i]
      if (list[i]) g.position.set(sx(list[i].x), this.high(sx(list[i].x), sz(list[i].y)), sz(list[i].y))
    })
  }
  private ride(list: [number, number, number][]) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
    list.slice(0, 24).forEach(([x, y, back], i) => {
      const X = sx(x), Z = sz(y)
      this.riderMesh.setMatrixAt(i, m.compose(new THREE.Vector3(X, this.high(X, Z) + (back ? 0 : 0.3), Z), q.setFromAxisAngle(up, i), new THREE.Vector3(1.25, 1.25, 1.25)))
    })
    this.riderMesh.count = Math.min(24, list.length)
    this.riderMesh.instanceMatrix.needsUpdate = true
  }
  private dashed = -9
  /** The orders of our own army, as dashes on the grass */
  private dash() {
    if (this.time - this.dashed < 0.9) return
    this.dashed = this.time
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
    let n = 0
    if (this.showOrders && this.team >= 0 && !this.open) {
      // One line for everybody of a corps that goes the same way
      const lines = new Map<string, { x: number; z: number; tx: number; tz: number; n: number; way?: [number, number][] }>()
      for (const [id, b] of this.bodies) {
        const [, team, , , , , , , flags, , , , , doing, gx, gy] = b.row
        if (team !== this.team || !doing || flags & RUNS || (this.chosen >= 0 && this.chosen !== id)) continue
        const key = this.chosen >= 0 ? 'one' : `${b.corps}${doing}${Math.round(gx / 500)}.${Math.round(gy / 500)}`, l = lines.get(key) ?? { x: 0, z: 0, tx: 0, tz: 0, n: 0 }
        lines.set(key, { x: l.x + b.tx, z: l.z + b.tz, tx: l.tx + sx(gx), tz: l.tz + sz(gy), n: l.n + 1, way: l.way ?? this.ways[id] })
      }
      for (const l of lines.values()) {
        const x0 = l.x / l.n, z0 = l.z / l.n, dx = l.tx / l.n - x0, dz = l.tz / l.n - z0, far = Math.hypot(dx, dz)
        if (far < 24) continue
        const scale = new THREE.Vector3().setScalar(this.chosen >= 0 ? 1.3 : 2), stops = [[x0, z0], ...(l.way ?? []).map(([x, y]) => [sx(x), sz(y)]), [x0 + dx, z0 + dz]] as [number, number][]
        let head = 0
        for (let i = 1; i < stops.length; i++) {
          const [ax, az] = stops[i - 1]!, bx = stops[i]![0] - ax, bz = stops[i]![1] - az, long = Math.hypot(bx, bz)
          if (long < 1) continue
          head = Math.atan2(bx, bz)
          for (let a = i === 1 ? 12 : 4; a < long && n < 2990; a += this.chosen >= 0 ? 8 : 13) {
            const x = ax + bx * a / long, z = az + bz * a / long
            this.dashes.setMatrixAt(n++, m.compose(new THREE.Vector3(x, this.high(x, z) + 0.35, z), q.setFromAxisAngle(up, head), scale))
          }
        }
        for (const turn of [0.7, -0.7]) {
          const x = x0 + dx - Math.sin(head + turn) * 3.6, z = z0 + dz - Math.cos(head + turn) * 3.6
          this.dashes.setMatrixAt(n++, m.compose(new THREE.Vector3(x, this.high(x, z) + 0.35, z), q.setFromAxisAngle(up, head + turn), new THREE.Vector3(1.8, 1.8, 2.8)))
        }
      }
    }
    this.dashes.count = n
    this.dashes.instanceMatrix.needsUpdate = true
  }
  private sketched?: Mark3
  /** A mark that the player is still drawing */
  sketch(mark?: Mark3) {
    this.sketched = mark
    this.drawMarks()
  }
  private drawMarks() {
    for (const old of this.markGroup.children as THREE.Mesh[]) {
      old.geometry.dispose();
      (old.material as THREE.Material).dispose()
    }
    this.markGroup.clear()
    const ink = () => new THREE.MeshBasicMaterial({ color: '#ffcf21' })
    for (const m of this.sketched ? [...this.marks, this.sketched] : this.marks) {
      const x = sx(m.x), z = sz(m.y), x2 = sx(m.x2), z2 = sz(m.y2)
      if (m.kind === 'pin') {
        const pin = new THREE.Mesh(new THREE.ConeGeometry(3, 9, 4).rotateX(Math.PI).translate(0, 5, 0), ink())
        pin.position.set(x, this.high(x, z), z)
        this.markGroup.add(pin)
        continue
      }
      const points: [number, number, number?][] = [], far = Math.hypot(x2 - x, z2 - z)
      if (m.kind === 'route') {
        // Dashes from point to point
        m.points?.slice(1).forEach(([bx, by], i) => {
          const ax = sx(m.points![i]![0]), az = sz(m.points![i]![1]), dx = sx(bx) - ax, dz = sz(by) - az, long = Math.hypot(dx, dz)
          for (let a = 0; a < long; a += 7) points.push([ax + dx * a / long, az + dz * a / long, Math.atan2(dx, dz)])
        })
        if (!points.length) continue
      } else if (m.kind === 'line') for (let a = 0; a <= far; a += 4) points.push([x + (x2 - x) * a / far, z + (z2 - z) * a / far])
      else for (let a = 0; a < 6.283; a += 4 / Math.max(8, far)) points.push([x + Math.cos(a) * far, z + Math.sin(a) * far])
      const mesh = new THREE.InstancedMesh(box(1.6, 0.5, 4.2), ink(), points.length), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
      points.forEach(([px, pz, turn], i) => mesh.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(px, this.high(px, pz) + 0.5, pz), q.setFromAxisAngle(up, turn ?? (m.kind === 'line' ? Math.atan2(x2 - x, z2 - z) : Math.atan2(-(pz - z), px - x))), new THREE.Vector3(1, 1, 1))))
      mesh.frustumCulled = false
      this.markGroup.add(mesh)
    }
  }

  /** What our own can see stays bright. */
  private shade() {
    const { data } = this.shared.uFog.value.image as { data: Uint8Array }, { land } = this, wide = land.cols / 2, eyes: [number, number, number][] = []
    if (!this.open) {
      const mine = (team: number) => this.side < 0 || this.sides[team] === this.side
      for (const b of this.bodies.values()) if (mine(b.row[1])) eyes.push([b.row[3] / 50, b.row[4] / 50, (KINDS[b.row[2]]!.sight * (this.side < 0 ? 0.75 : 1) / 50) ** 2])
      this.land.sites.forEach((s, i) => {
        const t = this.towns[i]
        if (t && t.team >= 0 && mine(t.team)) eyes.push([s.x / 50, s.y / 50, ((420 + t.level * 60) / 50) ** 2])
      })
      for (const w of this.works) if (w.kind === 'balloon' && w.built >= 1 && mine(w.team)) eyes.push([w.x / 50, w.y / 50, 2500])
    }
    for (let y = 0; y < land.rows / 2; y++) {
      for (let x = 0; x < wide; x++) {
        const lit = this.open || eyes.some(([ex, ey, r]) => (ex - x - 0.5) ** 2 + (ey - y - 0.5) ** 2 < r), at = y * wide + x
        data[at] = data[at]! + ((lit ? 0 : 255) - data[at]!) * 0.5
      }
    }
    this.shared.uFog.value.needsUpdate = true
  }

  // ——— The camera ———

  /** Go somewhere, smoothly */
  go(to: Partial<{ x: number; y: number; wide: number; turn: number }>, now = false) {
    if (to.x !== undefined) this.aim.x = sx(to.x)
    if (to.y !== undefined) this.aim.z = sz(to.y)
    if (to.wide !== undefined) this.aim.wide = to.wide / M
    if (to.turn !== undefined) this.aim.turn = to.turn
    this.bound()
    if (now) {
      Object.assign(this.look, this.aim)
      this.yaw = this.aim.turn
    }
  }
  private bound() {
    const { w, h } = this.land
    this.aim.wide = Math.min((this.size[0] < this.size[1] ? 1300 : 2100) * w / SIZES.large.w, Math.max(55, this.aim.wide))
    this.aim.x = Math.min(sx(w), Math.max(0, this.aim.x))
    this.aim.z = Math.min(sz(h), Math.max(0, this.aim.z))
  }
  pan(dx: number, dy: number) {
    const s = this.look.wide / this.width, a = Math.PI / 4 + this.yaw * Math.PI / 2, u = -dx * s, v = -dy * s / Math.sin(0.62)
    this.aim.x += Math.cos(a) * u + Math.sin(a) * v
    this.aim.z += -Math.sin(a) * u + Math.cos(a) * v
    this.bound()
    this.moved = true
  }
  zoom(factor: number, px = this.width / 2, py = this.size[1] / 2) {
    const before = this.at(px, py), wide = this.aim.wide
    this.aim.wide *= factor
    this.bound()
    // The place under the finger stays there.
    const k = 1 - this.aim.wide / wide, p = before ? { x: sx(before.x), z: sz(before.y) } : this.aim
    this.aim.x += (p.x - this.aim.x) * k
    this.aim.z += (p.z - this.aim.z) * k
    this.bound()
    this.moved = true
  }
  rotate(step: number) {
    this.aim.turn = Math.round(this.aim.turn) + step
  }
  /** The place on the map under a point of the screen */
  at(px: number, py: number): { x: number; y: number } | undefined {
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2(px / this.width * 2 - 1, 1 - py / this.size[1] * 2), this.cam)
    const { origin: o, direction: d } = ray.ray
    let t = -o.y / d.y
    for (let i = 0; i < 4; i++) t = (this.high(o.x + d.x * t, o.z + d.z * t) - o.y) / d.y
    const at = toWorld(o.x + d.x * t, o.z + d.z * t)
    return at.x >= 0 && at.y >= 0 && at.x <= this.land.w && at.y <= this.land.h ? at : undefined
  }
  /** The four corners of what the camera sees, on the map */
  frameOnMap(): [number, number][] {
    const [w, h] = this.size, a = Math.PI / 4 + this.yaw * Math.PI / 2, s = this.look.wide / Math.max(1, w)
    return ([[-w, -h], [w, -h], [w, h], [-w, h]] as const).map(([px, py]) => {
      const u = px / 2 * s, v = py / 2 * s / Math.sin(0.62), { x, y } = toWorld(this.look.x + Math.cos(a) * u + Math.sin(a) * v, this.look.z - Math.sin(a) * u + Math.cos(a) * v)
      return [x, y]
    })
  }
  private project(x: number, y: number, z: number): [number, number] {
    const v = new THREE.Vector3(x, y, z).project(this.cam)
    return [(v.x + 1) / 2 * this.width, (1 - v.y) / 2 * this.size[1]]
  }
  /** The unit at this point of the screen */
  pick(px: number, py: number) {
    let best = -1, least = 42
    for (const [id, b] of this.bodies) {
      const [x, y] = this.project(b.x, this.high(b.x, b.z) + 3, b.z), d = Math.hypot(x - px, y - py)
      if (d < least) [best, least] = [id, d]
    }
    return best
  }
  info(id: number) {
    const b = this.bodies.get(id)
    return b ? { row: b.row, name: b.name, corps: b.corps } : undefined
  }
  list() {
    return [...this.bodies.values()].map(b => ({ row: b.row, name: b.name, corps: b.corps }))
  }
  get townRows() {
    return this.towns
  }

  /** A computer that can't keep up gets a plainer picture, step by step. */
  steady = false
  private thrift = 0
  private slow = 0
  private drawn = 0
  private save() {
    const now = performance.now(), took = now - this.drawn
    this.drawn = now
    if (this.steady || took > 400) return
    this.slow = took > 34 ? this.slow + 1 : Math.max(0, this.slow - 2)
    if (this.slow < 70 || this.thrift > 2) return
    this.slow = 0
    this.thrift++
    this.gl.setPixelRatio(Math.min(this.gl.getPixelRatio(), this.thrift === 1 ? 1.25 : this.thrift === 2 ? 1 : 0.8))
    this.size = [0, 0]
    if (this.thrift === 2) this.sun.castShadow = false
  }
  /** `blind` only lets the time pass. */
  draw(dt: number, blind = false) {
    const { canvas, calm } = this.o, w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    this.save()
    this.time += dt
    this.shared.uTime.value = this.time
    if (w !== this.size[0] || h !== this.size[1]) {
      this.size = [w, h]
      this.width = w
      this.gl.setSize(w, h, false)
      this.bound()
    }
    const ease = calm ? 1 : 1 - Math.exp(-dt * 7), { look, aim, cam } = this
    look.x += (aim.x - look.x) * ease
    look.z += (aim.z - look.z) * ease
    look.wide += (aim.wide - look.wide) * ease
    this.yaw += (aim.turn - this.yaw) * (calm ? 1 : 1 - Math.exp(-dt * 6))
    const a = Math.PI / 4 + this.yaw * Math.PI / 2, pitch = 0.62, d = 1200, half = look.wide / 2, lift = this.high(look.x, look.z)
    this.shake = Math.max(0, this.shake - dt * 1.5)
    const jolt = calm ? 0 : this.shake * look.wide * 0.0025 * Math.sin(this.time * 60)
    const off = this.lean / 2 * look.wide / w
    Object.assign(cam, { left: -half - off, right: half - off, top: half * h / w, bottom: -half * h / w })
    cam.updateProjectionMatrix()
    cam.position.set(look.x + Math.sin(a) * Math.cos(pitch) * d, lift + Math.sin(pitch) * d + jolt, look.z + Math.cos(a) * Math.cos(pitch) * d)
    cam.lookAt(look.x, lift + jolt, look.z)
    cam.updateMatrixWorld()
    const reach = Math.min(620, half * 1.5 + 30), shadow = this.sun.shadow.camera
    this.sun.position.set(look.x - 180, lift + 260, look.z + 80)
    this.sun.target.position.set(look.x, lift, look.z)
    Object.assign(shadow, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 1100 })
    shadow.updateProjectionMatrix()

    const data = this.shared.uUnits.value.image.data as unknown as Float32Array
    for (const b of this.bodies.values()) {
      const k = Math.min(1, (this.time - b.at) / b.span)
      b.x = b.fx + (b.tx - b.fx) * k
      b.z = b.fz + (b.tz - b.fz) * k
      b.d = b.fd + (b.td - b.fd) * k
      const flags = b.row[8], moving = Math.hypot(b.tx - b.fx, b.tz - b.fz) > 0.12 || flags & MOVES, fight = ['attack', 'assault', 'occupy', 'hold', 'charge', 'pursue', 'skirmish', 'threaten'].includes(b.row[13]), guns = KINDS[b.row[2]]!.arm === 'guns'
      const ready = flags & (MELEE | SQUARE_FLAG) || (!moving && fight) || this.time - b.fired < 9
      data.set([b.x, b.z, b.d, (moving ? MOVING : 0) + (flags & MELEE ? FIGHTS : 0) + (flags & RUNS ? FLEES : 0) + (ready ? READY : 0) + (guns && b.row[7] < 3 && !(flags & CAMP) ? ON_LIMBER : 0)], b.slot * 4)
      data[(512 + b.slot) * 4 + 3] = b.fired
      data[(1024 + b.slot) * 4 + 3] = moving ? b.pace : 0
    }
    // Who gets the details: whoever is in the picture, when it is close enough to see them
    if (this.time - this.looked > 0.25) {
      this.looked = this.time
      const close = look.wide < CLOSE && this.thrift < 2
      const room = 40 * w / look.wide, seen = new Set(!close ? [] : [...this.bodies.values()].filter((b) => {
        const [px, py] = this.project(b.x, this.high(b.x, b.z), b.z)
        return px > -room && py > -room && px < w + room && py < h + room
      }).sort((a, b) => Math.hypot(a.x - look.x, a.z - look.z) - Math.hypot(b.x - look.x, b.z - look.z)))
      for (const b of this.bodies.values()) if (!seen.has(b)) for (const [pool, block] of b.blocks) pool.near(block, false)
      for (const b of seen) for (const [pool, block] of b.blocks) pool.near(block, true)
      if (close && !calm) {
        for (const b of seen) {
          if (!(b.row[8] & CAMP) || KINDS[b.row[2]]!.arm === 'horse' || Math.random() < 0.5) continue
          const [x, z] = fire(Math.floor(Math.random() * (KINDS[b.row[2]]!.arm === 'guns' ? 4 : FIRES))), c = Math.cos(b.d), s = Math.sin(b.d)
          this.puff(this.puffs, b.x + x * c + z * s, 1, b.z + x * s - z * c, 0, 6 + Math.random() * 4, 0.45, 0, 0)
        }
      }
      for (const wood of this.woods) for (const [k, mesh] of wood.entries()) mesh.visible = k === (look.wide < CLOSE * 1.3 ? 0 : 1)
      if (this.grass) this.grass.visible = look.wide < 190 && !this.thrift
      // From high up a soldier's shadow is smaller than a pixel.
      for (const p of Object.values(this.pools)) p.meshes[0]!.castShadow = !this.o.light && look.wide < 340
    }
    this.shared.uLook.value.set(look.x, look.z, look.wide)
    this.shared.uUnits.value.needsUpdate = true
    if (this.time - this.fogAt > 0.35) {
      this.fogAt = this.time
      this.shade()
    }
    for (const cloud of [this.puffs, this.dust, this.flash]) {
      if (cloud.high < 0) continue
      for (const attribute of [cloud.born, cloud.kind]) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(cloud.low * 4, (cloud.high - cloud.low + 1) * 4)
        attribute.needsUpdate = true
      }
      cloud.low = Infinity
      cloud.high = -1
    }
    if (!blind) this.gl.render(this.scene, cam)
    for (const p of [...Object.values(this.pools), ...this.banners]) p.clear()
    this.write()
  }

  // ——— Names on the field ———

  private write() {
    const out: { x: number; y: number; text: string; kind: string; bar?: number }[] = [], { wide } = this.look, near = wide * 9 / Math.max(500, this.width) * 100, spot = (x: number, z: number, up: number) => this.project(x, this.high(x, z) + up, z)
    this.land.sites.forEach((s, i) => {
      const t = this.towns[i], [x, y] = spot(sx(s.x), sz(s.y), wide < 300 ? 26 : 20)
      if (t) out.push({ x, y, text: s.name + (t.taking ? ' …' : ''), kind: `town team${t.team}${t.alarm || t.taking ? ' alarm' : ''}` })
    })
    for (const m of this.marks) {
      const line = m.kind === 'line', [x, y] = spot(sx(line ? (m.x + m.x2) / 2 : m.x), sz(line ? (m.y + m.y2) / 2 : m.y), 12)
      out.push({ x, y, text: m.name.split(' ').pop()!, kind: 'mark' })
    }
    if (near < 330) {
      // Names never lie on top of each other; the chosen one and those who stand go first.
      const taken: [number, number, number][] = [], rank = ([id, b]: [number, Body]) => (id === this.chosen ? 0 : 1) + (b.row[8] & RUNS ? 2 : 0) + (b.name ? 0 : 0.5)
      for (const [id, b] of [...this.bodies].sort((a, c) => rank(a) - rank(c))) {
        const [, team, kind, , , , men, , flags, , resolve] = b.row, [x, y] = spot(b.x, b.z, KINDS[kind]!.arm === 'horse' ? 17 : 15)
        if (x < -60 || y < -20 || x > this.width + 60 || y > this.size[1] + 20) continue
        const text = `${b.name ?? KINDS[kind]!.name}${id === this.chosen || near < 150 ? ` ${Math.round(men)}` : ''}${flags & RUNS ? ' runs!' : ''}`, half = text.length * 3.6 + 7
        if (taken.some(([ox, oy, o]) => Math.abs(ox - x) < o + half && Math.abs(oy - y) < 21)) continue
        taken.push([x, y, half])
        out.push({ x, y, text, kind: `unit team${team}${id === this.chosen ? ' chosen' : ''}`, bar: resolve >= 0 ? resolve : undefined })
      }
    } else {
      const corps = new Map<string, { x: number; z: number; n: number; team: number }>()
      for (const b of this.bodies.values()) {
        if (!b.corps || b.corps === 'R') continue
        const key = b.row[1] + b.corps, c = corps.get(key) ?? { x: 0, z: 0, n: 0, team: b.row[1] }
        corps.set(key, { ...c, x: c.x + b.x, z: c.z + b.z, n: c.n + 1 })
      }
      for (const [key, c] of corps) {
        const [x, y] = spot(c.x / c.n, c.z / c.n, 24)
        out.push({ x, y, text: key.slice(1), kind: `corps team${c.team}` })
      }
    }
    while (this.tags.length < Math.min(110, out.length)) {
      const tag = document.createElement('div')
      tag.append(document.createElement('span'), document.createElement('i'))
      this.o.labels.append(tag)
      this.tags.push(tag)
    }
    this.tags.forEach((tag, i) => {
      const l = out[i]
      if (!l) {
        if (tag.style.display !== 'none') tag.style.display = 'none'
        return
      }
      const [text, bar] = tag.children as unknown as [HTMLElement, HTMLElement], name = 'pw-tag ' + l.kind
      tag.style.display = ''
      tag.style.transform = `translate(-50%, -100%) translate(${Math.round(l.x)}px, ${Math.round(l.y)}px)`
      if (tag.className !== name) tag.className = name
      if (text.textContent !== l.text) text.textContent = l.text
      const show = l.bar === undefined ? '' : `${l.bar}%`
      if (bar.dataset.v !== show) {
        bar.dataset.v = show
        bar.style.display = show ? '' : 'none'
        bar.style.setProperty('--w', show)
      }
    })
  }

  /** What the last picture cost, for the lab */
  cost() {
    const { calls, triangles } = this.gl.info.render
    return `${Math.round(triangles / 1000)} thousand triangles in ${calls} draws`
  }
  dispose() {
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      mesh.geometry?.dispose()
      for (const m of [mesh.material ?? []].flat()) m.dispose()
    })
    this.scene.environment?.dispose()
    for (const u of [this.shared.uFog, this.shared.uHeight, this.shared.uUnits, this.shared.uMask]) u.value.dispose()
    this.gl.dispose()
    this.tags.forEach(t => t.remove())
  }
}
