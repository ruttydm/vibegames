import * as THREE from 'three'
import { KINDS, SIZES, TEAMS, type Size } from './rules'
import { CELL, Land, OPEN, STREET, WOOD } from './land'
import { sizeOf } from './formations'
import { CAMP, MELEE, MOVES, RUNS, SQUARE_FLAG, type Frame, type Row, type TownRow, type WorkRow } from './room'

/**
 * The battlefield in 3D, seen like an old strategy game: no perspective, always the same slant, turned in quarters.
 * One unit of the scene is three metres, and the north-west corner of the map is at 0, 0. Soldiers are moved by the graphics card; the processor only tells it where each
 * battalion is.
 */
const M = 3, RISE = 1.5
const INK = '#151a2e', PAPER = '#fdfaf0'
const sx = (x: number) => x / M, sz = sx
export const toWorld = (x: number, z: number) => ({ x: x * M, y: z * M })
const FLAGS = [['#2747a8', PAPER, '#d92b1e'], ['#c9251b', PAPER, '#20398f'], [PAPER, '#4fa3d8', PAPER], ['#c9251b', PAPER, '#2747a8']]
const random = (seed: number) => {
  let s = seed | 0
  return () => {
    s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0
    return (s >>> 0) / 2 ** 32
  }
}

// ——— Shapes ———

type Part = [geometry: THREE.BufferGeometry, colour: string, tint?: number, when?: number]
/** When a part of a figure shows: always, only when the musket is up, or only when it is level */
const UP = 1, LEVEL = 2
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
function join(parts: Part[], many = false) {
  const position: number[] = [], normal: number[] = [], colour: number[] = [], tint: number[] = [], when: number[] = [], c = new THREE.Color()
  for (const [geometry, ink, t = 0, w = 0] of parts) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    position.push(...g.attributes.position!.array)
    normal.push(...g.attributes.normal!.array)
    c.set(ink)
    for (let i = 0; i < g.attributes.position!.count; i++) {
      colour.push(c.r, c.g, c.b)
      tint.push(t)
      when.push(w)
    }
  }
  const out = many ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  out.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3))
  out.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 1))
  out.setAttribute('whenPart', new THREE.Float32BufferAttribute(when, 1))
  return out
}
const SKIN = '#e9b48c', WOODEN = '#5a3d26', HAT = '#20202c'
const man = (bear = false): Part[] => [
  [box(1.1, 1.35, 0.75, 0, 1.6), '#fff', 1], [box(0.75, 0.95, 0.5, 0, 0.48), '#f4efe0'], [box(1.14, 0.2, 0.79, 0, 1.55), PAPER], [box(0.5, 0.45, 0.5, 0, 2.4), SKIN],
  [bear ? box(0.66, 1, 0.64, 0, 3.08) : box(0.52, 0.58, 0.52, 0, 2.86), HAT], [box(0.15, 2.6, 0.15, -0.5, 2.3), WOODEN, 0, UP], [box(0.15, 0.15, 2.3, -0.35, 1.95, 0.9), WOODEN, 0, LEVEL]
]
const horseman = (helm: string, lance: boolean): Part[] => [
  [box(0.95, 1.1, 2.7, 0, 1.75), '#4a2d1b'], [box(0.55, 1.3, 0.7, 0, 2.6, 1.45), '#4a2d1b'], [box(0.5, 0.55, 1.1, 0, 3.1, 1.9), '#3b2415'], [box(0.75, 1.3, 0.35, 0, 0.65, 1), '#3b2415'], [box(0.75, 1.3, 0.35, 0, 0.65, -1), '#3b2415'],
  [box(1.1, 1.35, 0.75, 0, 3.2), '#fff', 1], [box(0.5, 0.45, 0.5, 0, 4), SKIN], [box(0.52, 0.58, 0.52, 0, 4.46), helm],
  ...(lance ? [[box(0.12, 4.6, 0.12, -0.6, 4.6), WOODEN, 0, UP], [box(0.12, 0.12, 4.6, -0.6, 3.5, 2), WOODEN, 0, LEVEL], [box(0.1, 0.5, 0.9, -0.6, 6.3, -0.4), '#d92b1e', 0, UP]] : [[box(0.12, 0.12, 1.8, -0.7, 3.9, 1.1), '#eef0f6', 0, LEVEL]]) as Part[]
]
const gun = (): Part[] => [
  [new THREE.CylinderGeometry(0.28, 0.42, 3.2, 7).rotateX(Math.PI / 2).translate(0, 1.5, 0.8), '#c79a3a'], [box(0.5, 0.4, 3.4, 0, 0.8, -1.5), '#4c6b46'],
  [new THREE.CylinderGeometry(0.95, 0.95, 0.22, 9).rotateZ(Math.PI / 2).translate(-1, 0.95, 0), WOODEN], [new THREE.CylinderGeometry(0.95, 0.95, 0.22, 9).rotateZ(Math.PI / 2).translate(1, 0.95, 0), WOODEN]
]
const banner = (team: number): Part[] => [[box(0.26, 10.5, 0.26, 0, 5.2), WOODEN], ...FLAGS[team]!.map((ink, i): Part => team % 2 ? [box(0.12, 1.1, 5, 0, 9.5 - i * 1.1, -2.6), ink] : [box(0.12, 3.3, 1.7, 0, 8.4, -1 - i * 1.7), ink])]
const tent = (): Part[] => [[new THREE.ConeGeometry(3.4, 4.2, 4).rotateY(Math.PI / 4).translate(0, 2.1, 0), PAPER], [box(0.2, 1.2, 0.2, 0, 4.5), WOODEN]]

// ——— Shaders ———

interface Shared { uUnits: { value: THREE.DataTexture }; uHeight: { value: THREE.DataTexture }; uFog: { value: THREE.DataTexture }; /** Width and height of the land, and how many cells it has */ uLand: { value: THREE.Vector4 }; uTime: { value: number } }
const COMMON = /* glsl */`
  uniform sampler2D uUnits; uniform sampler2D uHeight; uniform vec4 uLand; uniform float uTime;
  varying vec2 vLand;
  float landHigh(vec2 p) { return textureLod(uHeight, (p / uLand.xy * uLand.zw + 0.5) / (uLand.zw + 1.0), 0.0).r; }
  vec2 landAt(vec2 p) { return p / uLand.xy; }
`
const FIGURE = /* glsl */`
  attribute vec4 aSpot; attribute vec3 aFrom; attribute vec4 aCoat; attribute float tint; attribute float whenPart;
  const float NONE = -900.0;
  bool on(float state, float bit) { return mod(floor(state / bit), 2.0) > 0.5; }
  vec2 spun(vec2 p, float d) { float c = cos(d), s = sin(d); return vec2(-p.x * c + p.y * s, -p.x * s - p.y * c); }
  vec3 figure(vec3 p) {
    if (aCoat.w < 0.0) return vec3(0.0, NONE, 0.0);
    vec4 u = texelFetch(uUnits, ivec2(int(aCoat.w + 0.5), 0), 0);
    float seed = aSpot.z, level = on(u.w, 8.0) ? 2.0 : 1.0;
    if (whenPart > 0.5 && abs(whenPart - level) > 0.5) return vec3(0.0, NONE, 0.0);
    vec2 local = mix(aFrom.xy, aSpot.xy, smoothstep(0.0, 1.0, clamp((uTime - aFrom.z - seed * 1.2) / 3.5, 0.0, 1.0)));
    float turn = aSpot.w, hop = 0.0;
    if (on(u.w, 4.0)) { local = local * (1.5 + seed) + vec2(sin(seed * 91.0) * 7.0, cos(seed * 57.0) * 9.0); hop = abs(sin(uTime * 11.0 + seed * 40.0)) * 0.5; }
    else if (on(u.w, 2.0)) { local += vec2(sin(uTime * 5.0 + seed * 60.0), cos(uTime * 6.0 + seed * 47.0)) * 0.55; turn += sin(uTime * 7.0 + seed * 30.0) * 0.5; }
    else if (on(u.w, 1.0)) hop = abs(sin(uTime * 7.0 + aSpot.x * 0.3 + seed * 1.5)) * 0.3;
    vec2 ground = u.xy + vec2(local.x * cos(u.z) + local.y * sin(u.z), local.x * sin(u.z) - local.y * cos(u.z));
    vec2 q = spun(p.xz, u.z + turn);
    vLand = landAt(ground);
    return vec3(ground.x + q.x, landHigh(ground) + p.y + hop, ground.y + q.y);
  }
`
/** Give a material the shade of the fog and, for figures, their place. */
function patch<T extends THREE.Material>(material: T, shared: Shared, kind: 'figure' | 'ground' | 'puff'): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared)
    let v = shader.vertexShader.replace('#include <common>', `#include <common>\n${COMMON}${kind === 'figure' ? FIGURE : kind === 'puff' ? PUFF : ''}`)
    if (kind === 'figure') {
      v = v.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; { float d = aCoat.w < 0.0 ? 0.0 : texelFetch(uUnits, ivec2(int(aCoat.w + 0.5), 0), 0).z + aSpot.w; vec2 q = spun(normal.xz, d); objectNormal.xz = q; }')
        .replace('#include <begin_vertex>', 'vec3 transformed = figure(position);').replace('#include <color_vertex>', 'vColor = vec4(mix(color, aCoat.rgb, tint), 1.0);')
    } else if (kind === 'puff') v = v.replace('#include <begin_vertex>', 'vec3 transformed = puff(position);')
    else v = v.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 spot = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nspot = instanceMatrix * spot;\n#endif\nvLand = landAt((modelMatrix * spot).xz); }')
    shader.vertexShader = v
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uFog; varying vec2 vLand;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.045, 0.055, 0.11), texture2D(uFog, vLand).r * 0.62);')
  }
  material.customProgramCacheKey = () => 'promptwars-' + kind
  return material
}
const PUFF = /* glsl */`
  attribute vec4 aBorn; attribute vec4 aPuff;
  vec3 puff(vec3 p) {
    float age = (uTime - aBorn.w) / aPuff.x;
    if (age < 0.0 || age > 1.0) return vec3(0.0, -900.0, 0.0);
    float size = aPuff.y * min(1.0, age * 7.0) * (1.0 - age * age) * 1.25;
    vec3 at = vec3(aBorn.x + aPuff.z * age + age * 3.0, landHigh(aBorn.xz) + aBorn.y + age * 4.0, aBorn.z + aPuff.w * age);
    vLand = landAt(at.xz);
    return at + p * size;
  }
`

/** Figures of one kind; every unit gets a block of them. */
class Pool {
  readonly mesh: THREE.Mesh
  private readonly spot: THREE.InstancedBufferAttribute
  private readonly from: THREE.InstancedBufferAttribute
  private readonly coat: THREE.InstancedBufferAttribute
  private readonly free: number[]
  constructor(parts: Part[], readonly block: number, blocks: number, shared: Shared, shadow: boolean) {
    const geometry = join(parts, true) as THREE.InstancedBufferGeometry, n = block * blocks, attribute = (size: number) => new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage)
    this.spot = attribute(4)
    this.from = attribute(3)
    this.coat = attribute(4)
    this.coat.array.fill(-1)
    geometry.setAttribute('aSpot', this.spot)
    geometry.setAttribute('aFrom', this.from)
    geometry.setAttribute('aCoat', this.coat)
    geometry.instanceCount = n
    this.free = Array.from({ length: blocks }, (_, i) => blocks - 1 - i)
    this.mesh = new THREE.Mesh(geometry, patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: false }), shared, 'figure'))
    this.mesh.frustumCulled = false
    this.mesh.castShadow = shadow
    if (shadow) this.mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial(), shared, 'figure')
  }
  take() {
    return this.free.pop() ?? -1
  }
  /** Where everybody of this block stands; who has no place disappears. */
  set(block: number, slot: number, coat: THREE.Color, spots: Spot[], seeds: number, time: number) {
    if (block < 0) return
    const a = this.spot.array as Float32Array, f = this.from.array as Float32Array, c = this.coat.array as Float32Array
    for (let i = 0; i < this.block; i++) {
      const at = block * this.block + i, p = spots[i], new_ = c[at * 4 + 3]! < 0
      if (!p) {
        c[at * 4 + 3] = -1
        continue
      }
      f[at * 3] = new_ || time < 0 ? p[0] : a[at * 4]!
      f[at * 3 + 1] = new_ || time < 0 ? p[1] : a[at * 4 + 1]!
      f[at * 3 + 2] = time
      a[at * 4] = p[0]
      a[at * 4 + 1] = p[1]
      a[at * 4 + 2] = ((i * 7919 + seeds * 104729) % 1000) / 1000
      a[at * 4 + 3] = p[2]
      c[at * 4] = coat.r
      c[at * 4 + 1] = coat.g
      c[at * 4 + 2] = coat.b
      c[at * 4 + 3] = slot
    }
    for (const [attribute, size] of [[this.spot, 4], [this.from, 3], [this.coat, 4]] as const) {
      attribute.addUpdateRange(block * this.block * size, this.block * size)
      attribute.needsUpdate = true
    }
  }
  give(block: number) {
    if (block < 0) return
    this.set(block, -1, new THREE.Color(), [], 0, 0)
    this.free.push(block)
  }
  /** After a picture the changed parts are on the card. */
  clear() {
    for (const a of [this.spot, this.from, this.coat]) a.clearUpdateRanges()
  }
}
type Spot = [right: number, ahead: number, turn: number]

/** The places of the figures: as wide as the real front, and deep enough to see. */
function places(row: Row, most: number, arm: string): Spot[] {
  const [, , kind, , , , men, files, flags, gap] = row, n = Math.max(3, Math.round(men / KINDS[kind]!.men * most)), out: Spot[] = [], jitter = (i: number, k: number) => (((i * k) % 17) / 17 - 0.5)
  if (flags & CAMP) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, d = 3 + Math.sqrt(i) * 1.15 + (i % 2)
      out.push([Math.cos(a) * d, Math.sin(a) * d, a * 3])
    }
    return out
  }
  if (flags & SQUARE_FLAG) {
    const side = Math.max(13, men / 16 * 0.56 / M + 7), each = Math.ceil(n / 8)
    for (let i = 0; i < n; i++) {
      const edge = i % 4, inner = Math.floor(i / 4) % 2, k = Math.floor(i / 8), a = ((k + 0.5) / each - 0.5) * side, b = side / 2 - inner * 1.6, t = edge * Math.PI / 2
      out.push([a * Math.cos(t) + b * Math.sin(t), -a * Math.sin(t) + b * Math.cos(t), t])
    }
    return out
  }
  const [front] = sizeOf({ kind, men, files, square: false, gap }), wide = Math.max(front / M, arm === 'horse' ? 5 : 3.2), space = (arm === 'horse' ? 2.1 : 1.3) * Math.max(1, gap * 0.8), columns = Math.min(n, Math.max(arm === 'horse' ? 3 : 3, Math.round(wide / space))), step = (arm === 'horse' ? 3.7 : 1.6) * (gap > 1.6 ? 1.9 : 1), rows = Math.ceil(n / columns)
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / columns), last = r === rows - 1 ? n - r * columns : columns, c = i % columns, loose = gap > 1.6 ? 2.2 : 0.14
    out.push([((c + 0.5) / last - 0.5) * (last / columns) * wide + jitter(i, 7) * loose, (rows - 1) / 2 * step - r * step + jitter(i, 11) * loose, 0])
  }
  return out
}

// ——— The view ———

interface Body { row: Row; slot: number; x: number; z: number; d: number; fx: number; fz: number; fd: number; tx: number; tz: number; td: number; at: number; span: number; shape: string; men: number; blocks: [Pool, number][]; fired: number; name?: string; corps?: string }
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
  private sun = new THREE.DirectionalLight('#fff3d6', 2.2)
  private shared: Shared
  private bodies = new Map<number, Body>()
  private pools: Record<'foot' | 'bear' | 'crew' | 'light' | 'lance' | 'heavy' | 'gun' | 'tent', Pool>
  private banners: Pool[]
  private slots = Array.from({ length: 512 }, (_, i) => 511 - i)
  private puffs: { mesh: THREE.Mesh; born: THREE.InstancedBufferAttribute; kind: THREE.InstancedBufferAttribute; next: number; low: number; high: number }
  private dust: FieldView['puffs']
  private fallen: THREE.InstancedMesh
  private fell = 0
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
    this.scene.background = new THREE.Color(INK)
    this.sun.castShadow = !light
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.bias = -0.0012
    this.scene.add(this.sun, this.sun.target, new THREE.HemisphereLight('#eaf3ff', '#9a8b62', 1.6))

    const high = new Float32Array((cols + 1) * (rows + 1))
    land.height.forEach((h, i) => {
      high[i] = h / M * RISE
    })
    const half = new Uint16Array(high.length)
    high.forEach((h, i) => {
      half[i] = THREE.DataUtils.toHalfFloat(h)
    })
    const texture = (data: Float32Array | Uint16Array | Uint8Array, w: number, h: number, format: THREE.PixelFormat, type: THREE.TextureDataType, filter: THREE.MagnificationTextureFilter) => {
      const t = new THREE.DataTexture(data, w, h, format, type)
      t.magFilter = filter
      t.minFilter = filter
      t.needsUpdate = true
      return t
    }
    this.shared = {
      uUnits: { value: texture(new Float32Array(512 * 4), 512, 1, THREE.RGBAFormat, THREE.FloatType, THREE.NearestFilter) },
      uHeight: { value: texture(half, cols + 1, rows + 1, THREE.RedFormat, THREE.HalfFloatType, THREE.LinearFilter) },
      uFog: { value: texture(new Uint8Array(cols / 2 * rows / 2), cols / 2, rows / 2, THREE.RedFormat, THREE.UnsignedByteType, THREE.LinearFilter) },
      uLand: { value: new THREE.Vector4(sx(land.w), sz(land.h), cols, rows) },
      uTime: { value: 0 }
    }
    this.paintGround(high)
    this.plant()
    const figures = light ? 42 : 81, most = 230, pool = (parts: Part[], block: number, blocks: number, shadow = !light) => {
      const p = new Pool(parts, block, blocks, this.shared, shadow)
      this.scene.add(p.mesh)
      return p
    }
    this.pools = {
      foot: pool(man(), figures, 200), bear: pool(man(true), figures, 50), crew: pool(man(), 22, 90), light: pool(horseman(HAT, false), light ? 20 : 36, 70), lance: pool(horseman('#d8b13a', true), light ? 20 : 36, 40),
      heavy: pool(horseman('#d8dbe6', false), light ? 20 : 36, 40), gun: pool(gun(), 10, 90), tent: pool(tent(), 6, most)
    }
    this.banners = TEAMS.map((_, t) => pool(banner(t), 1, most))
    const cloud = (ink: string, n: number) => {
      const shape = new THREE.IcosahedronGeometry(1, 1), geometry = new THREE.InstancedBufferGeometry(), born = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage), kind = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4).setUsage(THREE.DynamicDrawUsage)
      geometry.setAttribute('position', shape.attributes.position!)
      geometry.setAttribute('normal', shape.attributes.normal!)
      geometry.setAttribute('aBorn', born)
      geometry.setAttribute('aPuff', kind)
      geometry.instanceCount = n
      const mesh = new THREE.Mesh(geometry, patch(new THREE.MeshLambertMaterial({ color: ink }), this.shared, 'puff'))
      mesh.frustumCulled = false
      this.scene.add(mesh)
      return { mesh, born, kind, next: 0, low: n, high: -1 }
    }
    this.puffs = cloud('#f6f3ea', light ? 1400 : 4200)
    this.dust = cloud('#a98a5c', light ? 300 : 900)
    this.fallen = this.instances(box(0.9, 0.45, 2, 0, 0.25), light ? 700 : 2600, '#fff')
    this.riderMesh = this.instances(join(horseman(HAT, false)), 24, '#ffcf21')
    this.dashes = this.instances(box(0.8, 0.16, 2.6), 3000, '#ffcf21')
    this.dashes.castShadow = false
    this.scene.add(this.townGroup, this.workGroup, this.markGroup, this.camp)
    this.look = { x: sx(land.w / 2), z: sz(land.h / 2), wide: 420, turn: 0 }
    this.aim = { ...this.look }
  }
  private lambert(colour: string) {
    return patch(new THREE.MeshLambertMaterial({ color: colour, flatShading: true }), this.shared, 'ground')
  }
  private instances(geometry: THREE.BufferGeometry, n: number, colour: string) {
    const mesh = new THREE.InstancedMesh(geometry, this.lambert(colour), n)
    mesh.count = 0
    mesh.castShadow = !this.o.light
    mesh.frustumCulled = false
    this.scene.add(mesh)
    return mesh
  }
  high(x: number, z: number) {
    return this.land.high(x * M, z * M) / M * RISE
  }

  // ——— The land ———

  private paintGround(high: Float32Array) {
    const { land } = this, k = this.o.light ? 5 : 2.5, w = land.w / k, h = land.h / k, canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const g = canvas.getContext('2d')!, image = g.createImageData(w, h), inks = ['#a9c971', '#9fc067', '#dcc873', '#a9c971', '#b7cf7c', '#cdbb68', '#94b65f', '#c8a870'].map(ink => new THREE.Color(ink).convertLinearToSRGB()), hedge = new THREE.Color('#7fa04c').convertLinearToSRGB(), forest = new THREE.Color('#5d8a4b').convertLinearToSRGB(), street = new THREE.Color('#cdb98c').convertLinearToSRGB()
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const x = (px + 0.5) * k / M, z = (py + 0.5) * k / M, u = x + z * 0.18, v = z - x * 0.12, a = Math.floor(u / 46), shift = v + (a & 1) * 15, b = Math.floor(shift / 33), cover = land.cover[Math.floor(py * k / CELL) * land.cols + Math.floor(px * k / CELL)]
        const ink = cover === WOOD ? forest : cover === STREET ? street : u - a * 46 < 1.6 || shift - b * 33 < 1.6 ? hedge : inks[Math.abs(Math.imul(a * 73 + 11, b * 151 + 7) >> 2) % inks.length]!, grain = 1 + (((px * 7 + py * 13) * 2654435761 >>> 24) / 255 - 0.5) * 0.03, at = (py * w + px) * 4
        image.data[at] = ink.r * 255 * grain
        image.data[at + 1] = ink.g * 255 * grain
        image.data[at + 2] = ink.b * 255 * grain
        image.data[at + 3] = 255
      }
    }
    g.putImageData(image, 0, 0)
    g.scale(1 / k, 1 / k)
    g.lineJoin = g.lineCap = 'round'
    const line = (points: number[][], ink: string, wide: number) => {
      g.beginPath()
      points.forEach(([x, y], i) => i ? g.lineTo(x!, y!) : g.moveTo(x!, y!))
      g.strokeStyle = ink
      g.lineWidth = wide
      g.stroke()
    }
    const river = Array.from({ length: 90 }, (_, i) => [land.river(i * 50 - 200), i * 50 - 200])
    line(river, '#c9bd86', 92)
    line(river, '#4f8fb8', 66)
    line(river, '#68a5c9', 40)
    for (const { way } of land.roads) line(way, '#b59a68', 17)
    for (const { way } of land.roads) line(way, '#dcc594', 12)
    for (const c of land.crossings) {
      if (c.ford) for (let i = -3; i <= 3; i++) line([[c.x + i * 11 - 4, c.y - 16], [c.x + i * 11 + 3, c.y + 16]], '#a9c6cf', 5)
    }
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 4
    const geometry = new THREE.PlaneGeometry(sx(land.w), sz(land.h), land.cols, land.rows).rotateX(-Math.PI / 2).translate(sx(land.w / 2), 0, sz(land.h / 2)), p = geometry.attributes.position!
    for (let i = 0; i < p.count; i++) p.setY(i, high[i]!)
    geometry.computeVertexNormals()
    const ground = new THREE.Mesh(geometry, patch(new THREE.MeshLambertMaterial({ map }), this.shared, 'ground'))
    ground.receiveShadow = true
    this.scene.add(ground)
    for (const c of land.crossings) {
      if (c.ford) continue
      const deck = new THREE.Mesh(join([[box(36, 1, 9.5, 0, 0.6), '#b9a27c'], [box(36, 1.4, 0.8, 0, 1.6, 4.6), '#9c8660'], [box(36, 1.4, 0.8, 0, 1.6, -4.6), '#9c8660']]), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), this.shared, 'ground'))
      const [x, z] = [sx(c.x), sz(c.y)]
      deck.position.set(x, Math.max(this.high(x, z), this.high(x - 15, z), this.high(x + 15, z)) - 0.4, z)
      this.scene.add(deck)
    }
  }
  private plant() {
    const { land } = this, rnd = random(land.seed), crowns: number[][] = [], each = this.o.light ? 1 : 2.4
    for (let r = 0; r < land.rows; r++) {
      for (let c = 0; c < land.cols; c++) {
        const cover = land.cover[r * land.cols + c]
        const n = cover === WOOD ? each : cover === OPEN && rnd() < 0.006 ? 1 : 0
        for (let i = 0; i < n; i++) if (n !== 2.4 || i < 2 || rnd() < 0.4) crowns.push([sx((c + rnd()) * CELL), sz((r + rnd()) * CELL), 0.8 + rnd() * 0.6, rnd()])
      }
    }
    const top = new THREE.IcosahedronGeometry(2.6, 0), low = new THREE.IcosahedronGeometry(3, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color()
    for (const [geometry, y, s, inks] of [[top, 6.4, 0.8, ['#4f9455', '#3f8049']], [low, 3.9, 1, ['#2f6b3a', '#37753f']]] as const) {
      const mesh = this.instances(geometry, crowns.length, '#fff')
      mesh.count = crowns.length
      crowns.forEach(([x, z, size, a], i) => {
        m.compose(new THREE.Vector3(x!, this.high(x!, z!) + y * size!, z!), q.setFromAxisAngle(up, a! * 6), new THREE.Vector3().setScalar(size! * s))
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, c.set(inks[a! < 0.5 ? 0 : 1]))
      })
    }
  }
  private build() {
    this.townGroup.clear()
    this.land.sites.forEach((site, n) => {
      const town = this.towns[n]
      if (!town) return
      const rnd = random(n * 77 + 5), parts: Part[] = [], count = 5 + town.level * 5, X = sx(site.x), Z = sz(site.y), base = this.high(X, Z)
      const house = (x: number, z: number, w: number, d: number, h: number, turn: number, ink = '#f1e6cb', roof = '#b5472f') => {
        const y = this.high(X + x, Z + z) - base, tri = new THREE.Shape([new THREE.Vector2(-d / 2 - 0.6, 0), new THREE.Vector2(d / 2 + 0.6, 0), new THREE.Vector2(0, d * 0.55)]), place = (g: THREE.BufferGeometry) => g.rotateY(turn).translate(x, y, z)
        parts.push([place(box(w, h, d, 0, h / 2)), ink], [place(new THREE.ExtrudeGeometry(tri, { depth: w + 1, bevelEnabled: false }).translate(0, 0, -(w + 1) / 2).rotateY(Math.PI / 2).translate(0, h, 0)), roof])
      }
      for (let i = 0; i < count; i++) {
        const a = i * 2.4 + rnd() * 0.4, d = 9 + Math.sqrt(i) * 6.4
        house(Math.cos(a) * d, Math.sin(a) * d, 6 + rnd() * 4, 5 + rnd() * 2, 3.4 + rnd() * 1.6, rnd() < 0.5 ? 0.2 : 1.77, rnd() < 0.3 ? '#e2d3ae' : '#f1e6cb', rnd() < 0.25 ? '#8d5a3c' : '#b5472f')
      }
      if (town.level > 1) {
        const y = 0
        parts.push([box(5, 11, 5, 0, 5.5 + y), '#e2d3ae'], [new THREE.ConeGeometry(4, 8, 4).rotateY(Math.PI / 4).translate(0, 15 + y, 0), '#47506b'])
        house(7, 0, 11, 7, 5.5, 0, '#e2d3ae', '#47506b')
      }
      if (town.walls > 0) {
        const r = 48
        for (let i = 0; i < 4; i++) {
          const t = i * Math.PI / 2
          for (let k = -4; k <= 4; k++) {
            if (!k) continue
            const x = Math.cos(t) * r - Math.sin(t) * k * 10.6, z = Math.sin(t) * r + Math.cos(t) * k * 10.6
            parts.push([box(i % 2 ? 10.8 : 2.4, 5, i % 2 ? 2.4 : 10.8).translate(x, this.high(X + x, Z + z) - base + 2, z), '#b7ab8d'])
          }
          const x = Math.cos(t + Math.PI / 4) * r * 1.414, z = Math.sin(t + Math.PI / 4) * r * 1.414
          parts.push([new THREE.CylinderGeometry(4.4, 5, 9, 8).translate(x, this.high(X + x, Z + z) - base + 4, z), '#c6ba9b'])
        }
      }
      if (town.team >= 0) for (const [g, ink] of banner(town.team)) parts.push([g.scale(2.3, 2.3, 2.3).rotateY(2.3).translate(-13, 0, 11), ink])
      const mesh = new THREE.Mesh(join(parts), patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), this.shared, 'ground'))
      mesh.position.set(X, base, Z)
      mesh.castShadow = !this.o.light
      mesh.receiveShadow = true
      this.townGroup.add(mesh)
    })
  }
  private raise() {
    this.workGroup.clear()
    for (const w of this.works) {
      const parts: Part[] = [], h = 0.3 + w.built * 0.7
      if (w.kind === 'redoubt') for (const [x, z, a, l] of [[0, 9, 0, 16], [-11, 5, 0.9, 11], [11, 5, -0.9, 11], [-14, -3, 1.57, 9], [14, -3, 1.57, 9]] as const) parts.push([box(l, 3 * h, 2.6).rotateY(a).translate(x, 1.2 * h, z), '#8c6c43'])
      else if (w.kind === 'bridge') parts.push([box(32 * h, 1, 8, 0, 1), '#a07a4c'])
      else if (w.kind === 'abatis') for (let i = -8; i <= 8; i++) parts.push([box(0.5, 4.4 * h, 0.5).rotateX(0.9).rotateY(i * 0.5).translate(i * 2.4, 1.4, 0), '#6b4a2c'])
      else if (w.kind === 'depot') for (const [x, z] of [[-4, 0], [0, 0], [4, 1], [-2, 4], [3, 5]] as const) parts.push([box(3, 2.4 * h, 3, x, 1.2, z), '#9b7546'])
      else parts.push([new THREE.IcosahedronGeometry(7, 1).translate(0, 40 * h, 0), '#e9c46a'], [box(3, 2, 3, 0, 29 * h), WOODEN], [box(0.2, 30 * h, 0.2, 0, 15 * h), WOODEN])
      const mesh = new THREE.Mesh(join(parts), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), this.shared, 'ground')), [x, z] = [sx(w.x), sz(w.y)]
      mesh.position.set(x, w.kind === 'bridge' ? Math.max(this.high(x - 15, z), this.high(x + 15, z)) - 0.5 : this.high(x, z), z)
      mesh.rotation.y = Math.PI - w.dir * Math.PI / 180
      mesh.castShadow = !this.o.light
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
      b = { row, slot, ...at, d, fx: at.x, fz: at.z, fd: d, tx: at.x, tz: at.z, td: d, at: this.time, span, shape: '', men, blocks, fired: -99 }
      this.bodies.set(id, b)
    }
    Object.assign(b, { fx: b.x, fz: b.z, fd: b.d, tx: sx(x), tz: sz(y), td: b.d + Math.atan2(Math.sin(d - b.d), Math.cos(d - b.d)), at: this.time, span, row })
    const full = b.blocks[0]![0].block, count = Math.max(3, Math.round(men / KINDS[kind]!.men * full)), shape = [Math.round(files / 4), flags & (SQUARE_FLAG | CAMP), Math.round(gap * 3), count].join()
    if (shape === b.shape) return
    const fresh = !b.shape, coat = new THREE.Color(kind === 2 ? (team % 2 ? '#8d1710' : '#1d2f6e') : kind === 1 ? (team % 2 ? '#2f6b3a' : '#2b4fb0') : TEAMS[team]!.coat), time = fresh ? -99 : this.time
    // The fallen stay where they fell.
    if (!fresh && men < b.men) {
      for (let i = Math.min(6, Math.round((b.men - men) / KINDS[kind]!.men * full)); i > 0; i--) this.fall(b, coat)
    }
    b.shape = shape
    b.men = men
    for (const [pool, block] of b.blocks) {
      let spots: Spot[]
      if (pool === this.pools.gun) {
        const n = Math.max(1, Math.round(men / KINDS[kind]!.men * (kind === 7 ? 10 : 8))), march = files < 3
        spots = Array.from({ length: n }, (_, i): Spot => march ? [(i % 2 - 0.5) * 6, -Math.floor(i / 2) * 8 + 10, flags & CAMP ? i : Math.PI] : [((i + 0.5) / n - 0.5) * n * 4 * gap, 0, 0])
      } else if (pool === this.pools.crew) {
        const n = Math.round(men / KINDS[kind]!.men * 20)
        spots = Array.from({ length: n }, (_, i): Spot => [((i + 0.5) / n - 0.5) * (files < 3 ? 8 : 32), files < 3 ? -14 + i * 1.3 : -1.5 - (i % 3) * 1.6, 0])
      } else if (pool === this.pools.tent) spots = flags & CAMP ? Array.from({ length: 6 }, (_, i): Spot => [(i % 3 - 1) * 8, i < 3 ? 12 : -12, 0]) : []
      else if (pool.block === 1) spots = [[0, flags & (SQUARE_FLAG | CAMP) ? 0 : -3, 0]]
      else spots = places(row, pool.block, arm)
      pool.set(block, b.slot, coat, spots, id, time)
    }
  }
  private drop(id: number) {
    const b = this.bodies.get(id)
    if (!b) return
    for (const [pool, block] of b.blocks) pool.give(block)
    this.slots.push(b.slot)
    this.bodies.delete(id)
  }
  private fall(b: Body, coat: THREE.Color) {
    const [front] = sizeOf({ kind: b.row[2], men: b.row[6], files: b.row[7], square: !!(b.row[8] & SQUARE_FLAG), gap: b.row[9] }), a = (Math.random() - 0.5) * front / M, c = Math.cos(b.d), s = Math.sin(b.d), x = b.x + c * a + (Math.random() - 0.5) * 4, z = b.z + s * a + (Math.random() - 0.5) * 4
    const i = this.fell++ % this.fallen.instanceMatrix.count
    this.fallen.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, this.high(x, z), z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6), new THREE.Vector3(1, 1, 1)))
    this.fallen.setColorAt(i, coat)
    this.fallen.count = Math.min(this.fell, this.fallen.instanceMatrix.count)
    this.fallen.instanceMatrix.needsUpdate = true
    if (this.fallen.instanceColor) this.fallen.instanceColor.needsUpdate = true
  }
  private puff(cloud: FieldView['puffs'], x: number, y: number, z: number, wait: number, life: number, size: number, dx: number, dz: number) {
    const i = cloud.next++ % (cloud.born.array.length / 4)
    cloud.born.array.set([x, y, z, this.time + wait], i * 4)
    cloud.kind.array.set([life, size, dx, dz], i * 4)
    cloud.low = Math.min(cloud.low, i)
    cloud.high = Math.max(cloud.high, i)
  }
  private fire([type, x, y, tx, ty, wide, dir]: Frame['f'][number]) {
    const X = sx(x), Z = sz(y), d = dir * Math.PI / 180, fx = Math.sin(d), fz = -Math.cos(d), near = Math.hypot(X - this.look.x, Z - this.look.z) / this.look.wide
    this.heard(type, near)
    if (type === 'clash') return this.puff(this.dust, X + (Math.random() - 0.5) * 8, 0.6, Z + (Math.random() - 0.5) * 8, 0, 1.6, 1.6, 0, 0)
    const big = type !== 'volley', n = big ? 8 : Math.max(5, Math.round(wide / M / 1.9))
    for (let i = 0; i < n; i++) {
      const a = ((i + Math.random()) / n - 0.5) * wide / M, ahead = (big ? 4 : 2.6) + Math.random() * 2.2
      for (let k = 0; k < (big ? 3 : 1); k++) this.puff(this.puffs, X + -fz * a + fx * (ahead + k * 1.6), 1.9, Z + fx * a + fz * (ahead + k * 1.6), Math.random() * (big ? 1.4 : 0.5), 4.5 + Math.random() * 3, (big ? 1.9 : 1.3) * (0.7 + Math.random() * 0.7), fx * 3, fz * 3)
    }
    if (!big) return
    for (let i = 0; i < 5; i++) this.puff(this.dust, sx(tx) + (Math.random() - 0.5) * 14, 0.4, sz(ty) + (Math.random() - 0.5) * 14, 0.5 + Math.random(), 1.3, 1.3 + Math.random() * 1.4, 0, 0)
    if (near < 0.3) this.shake = Math.min(1, this.shake + 0.12)
  }
  private pitch(list: NonNullable<Frame['hq']>) {
    while (this.camp.children.length < list.length) {
      const g = new THREE.Group(), material = patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), this.shared, 'ground'), mesh = new THREE.Mesh(join([...tent().map(([p, ink]): Part => [p.scale(2.2, 2.2, 2.2).translate(-9, 0, 2), ink]), ...[0, 4.5, 8].flatMap((x, i) => horseman(HAT, false).filter(p => p[3] !== LEVEL).map(([p, ink, tint]): Part => [p.translate(x, 0, i * 2 - 2), tint ? '#8d8f98' : ink])), ...banner(list[this.camp.children.length]!.team).map(([p, ink]): Part => [p.scale(1.5, 1.5, 1.5).rotateY(2.3).translate(3, 0, 7), ink])]), material)
      mesh.castShadow = !this.o.light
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
      this.riderMesh.setMatrixAt(i, m.compose(new THREE.Vector3(X, this.high(X, Z) + (back ? 0 : 0.3), Z), q.setFromAxisAngle(up, i), new THREE.Vector3(1.6, 1.6, 1.6)))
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

  draw(dt: number) {
    const { canvas, calm } = this.o, w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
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
      const flags = b.row[8], moving = Math.hypot(b.tx - b.fx, b.tz - b.fz) > 0.12 || flags & MOVES, fight = ['attack', 'assault', 'occupy', 'hold', 'charge', 'pursue', 'skirmish', 'threaten'].includes(b.row[13])
      data.set([b.x, b.z, b.d, (moving ? 1 : 0) + (flags & MELEE ? 2 : 0) + (flags & RUNS ? 4 : 0) + ((flags & (MELEE | SQUARE_FLAG) || (!moving && fight) || this.time - b.fired < 9) ? 8 : 0)], b.slot * 4)
    }
    this.shared.uUnits.value.needsUpdate = true
    if (this.time - this.fogAt > 0.35) {
      this.fogAt = this.time
      this.shade()
    }
    for (const cloud of [this.puffs, this.dust]) {
      if (cloud.high < 0) continue
      for (const attribute of [cloud.born, cloud.kind]) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(cloud.low * 4, (cloud.high - cloud.low + 1) * 4)
        attribute.needsUpdate = true
      }
      cloud.low = Infinity
      cloud.high = -1
    }
    this.gl.render(this.scene, cam)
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

  dispose() {
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      mesh.geometry?.dispose()
      for (const m of [mesh.material ?? []].flat()) m.dispose()
    })
    for (const u of [this.shared.uFog, this.shared.uHeight, this.shared.uUnits]) u.value.dispose()
    this.gl.dispose()
    this.tags.forEach(t => t.remove())
  }
}
