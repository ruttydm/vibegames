import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, Euler, Group, IcosahedronGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3, type ColorRepresentation, type Material, type Node } from 'three/webgpu'
import { float, mix, positionGeometry, smoothstep, time, uniform, vec3 } from 'three/tsl'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { cloth, fbm, detail, glaze, glow, ink, metal, paint, skin, wood } from '../spud/materials'
import { lump } from '../spud/potato'
import { COAL, FRY, MASH, STARCH, TOTS, type Thing } from './plan'

/** One colour for each shell, its answer and its station: gold, violet, green. Then coal and Heavy Starch. */
export const TONES = ['#ffb81c', '#a94dff', '#35d86a', '#3a3632', '#ffe9b0'] as const

type V = [number, number, number]
type Place = { at?: V; turn?: V; size?: V | number }

/**
 * Builds big things out of many small shapes and welds them into one mesh per material and bone,
 * so a machine of five hundred parts costs the graphics card a dozen draws.
 */
export class Forge {
  private bins = new Map<Group, Map<Material, BufferGeometry[]>>()
  /** `mirror` -1 builds the other half. */
  constructor(private mirror: 1 | -1 = 1) {}
  add(bone: Group, material: Material, shape: BufferGeometry, { at = [0, 0, 0], turn = [0, 0, 0], size = 1 }: Place = {}) {
    const g = shape.index ? shape.toNonIndexed() : shape.clone()
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
    const scale = typeof size === 'number' ? new Vector3(size, size, size) : new Vector3(...size)
    g.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), scale))
    if (this.mirror < 0) {
      const p = g.attributes.position as BufferAttribute, n = g.attributes.normal as BufferAttribute
      for (const a of [p, n]) for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i))
      // Mirrored triangles face the wrong way, so swap two corners.
      for (const a of [p, n]) for (let i = 0; i < a.count; i += 3) {
        const x = a.getX(i), y = a.getY(i), z = a.getZ(i)
        a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1))
        a.setXYZ(i + 1, x, y, z)
      }
    }
    let bin = this.bins.get(bone)
    if (!bin) this.bins.set(bone, bin = new Map())
    const list = bin.get(material) ?? []
    bin.set(material, [...list, g])
    return this
  }
  /** Weld it. Returns the meshes, for when you want to hide or light some. */
  weld(shadow = true) {
    const out: Mesh[] = []
    for (const [bone, bin] of this.bins) for (const [material, list] of bin) {
      const o = new Mesh(mergeGeometries(list)!, material)
      o.castShadow = shadow
      o.receiveShadow = true
      bone.add(o)
      out.push(o)
      for (const g of list) g.dispose()
    }
    this.bins.clear()
    return out
  }
}

// Shapes are made once and bent by Forge.
const memo = new Map<string, BufferGeometry>()
const once = (key: string, make: () => BufferGeometry) => {
  let g = memo.get(key)
  if (!g) memo.set(key, g = make())
  return g
}
export const box = (x: number, y: number, z: number, r = .06) => once(`b${x},${y},${z},${r}`, () => r ? new RoundedBoxGeometry(x, y, z, 2, Math.min(r, x / 2.01, y / 2.01, z / 2.01)) : new BoxGeometry(x, y, z))
export const rod = (r: number, h: number, r2 = r, sides = 20) => once(`c${r},${h},${r2},${sides}`, () => {
  const e = Math.min(.05, h * .12, r * .3), e2 = Math.min(e, r2 * .5)
  return new LatheGeometry([new Vector2(0, -h / 2), new Vector2(r - e, -h / 2), new Vector2(r, -h / 2 + e), new Vector2(r2, h / 2 - e2), new Vector2(Math.max(.001, r2 - e2), h / 2), new Vector2(0, h / 2)], sides)
})
export const ball = (r: number, detail = 20) => once(`s${r},${detail}`, () => new SphereGeometry(r, detail, Math.round(detail * .7)))
export const ring = (r: number, tube: number, arc = Math.PI * 2, sides = 40) => once(`t${r},${tube},${arc},${sides}`, () => new TorusGeometry(r, tube, 10, sides, arc))
export const pill = (r: number, h: number) => once(`p${r},${h}`, () => new CapsuleGeometry(r, h, 5, 12))
export const cone = (r: number, h: number, sides = 20) => once(`k${r},${h},${sides}`, () => new ConeGeometry(r, h, sides))
export const rock = (seed: number, detail = 2) => once(`r${seed},${detail}`, () => {
  const g = new IcosahedronGeometry(1, detail), p = g.attributes.position as BufferAttribute, v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const n = Math.sin(v.x * 3.1 + seed) * Math.sin(v.y * 2.7 + seed * 1.7) * Math.sin(v.z * 3.3 - seed) * .35 + Math.sin(v.x * 7 + v.z * 5 + seed * 3) * .07
    v.multiplyScalar(1 + n)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
})
export const lathe = (points: [number, number][], sides = 48, from = 0, arc = Math.PI * 2) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), sides, from, arc)
/** A pipe, rope or cable through these points */
export const pipe = (points: V[], r = .08, sides = 8, steps = 0) => new TubeGeometry(new CatmullRomCurve3(points.map(p => new Vector3(...p)), false, 'catmullrom', .2), steps || points.length * 8, r, sides)
/** Rivets and bolts along a line */
export function rivets(f: Forge, bone: Group, material: Material, from: V, to: V, count: number, r = .06) {
  for (let i = 0; i < count; i++) {
    const k = count > 1 ? i / (count - 1) : 0
    f.add(bone, material, ball(r, 8), { at: [0, 1, 2].map(j => from[j]! + (to[j]! - from[j]!) * k) as V })
  }
}
/** A cog with square teeth */
export const cog = (r: number, thick: number, teeth: number) => once(`g${r},${thick},${teeth}`, () => {
  const parts = [rod(r, thick, r, 32).clone().rotateX(Math.PI / 2).toNonIndexed()]
  const tooth = box(r * .3, r * .32, thick, .02).clone()
  for (let i = 0; i < teeth; i++) parts.push((tooth.index ? tooth.toNonIndexed() : tooth.clone()).translate(0, r * 1.08, 0).rotateZ(i / teeth * Math.PI * 2))
  for (const g of parts) for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
  return mergeGeometries(parts)!
})

/** Words painted on a plate or stencilled on planks. Wear eats at the paint. */
export function sign(text: string | string[], { wide = 512, high = 160, ground = '', tone = '#2b1a10', font = '700 92px "Sofia Sans Condensed", "Arial Narrow", sans-serif', tilt = 0, border = false, wear = .5 } = {}) {
  const canvas = document.createElement('canvas'), lines = Array.isArray(text) ? text : [text]
  canvas.width = wide
  canvas.height = high
  const c = canvas.getContext('2d')!
  if (ground) {
    c.fillStyle = ground
    c.fillRect(0, 0, wide, high)
  }
  c.fillStyle = c.strokeStyle = tone
  if (border) {
    c.lineWidth = 8
    c.strokeRect(14, 14, wide - 28, high - 28)
  }
  c.translate(wide / 2, high / 2)
  c.rotate(tilt)
  c.font = font
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const size = Number(/(\d+)px/.exec(font)?.[1] ?? 90)
  lines.forEach((line, i) => c.fillText(line, 0, (i - (lines.length - 1) / 2) * size * 1.02, wide - 50))
  if (wear) {
    // Scratches and flakes
    c.globalCompositeOperation = ground ? 'source-atop' : 'destination-out'
    c.fillStyle = ground ? '#00000030' : '#000'
    let s = lines.join('').length * 91 + 7
    const roll = () => (s = s * 16807 % 2147483647) / 2147483647
    for (let i = 0; i < 260 * wear; i++) {
      c.globalAlpha = roll() * .7
      c.fillRect((roll() - .5) * wide, (roll() - .5) * high, roll() * 16, roll() * 4)
    }
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const m = new MeshStandardNodeMaterial({ map, transparent: !ground, roughness: .75, polygonOffset: true, polygonOffsetFactor: -2 })
  const o = new Mesh(new PlaneGeometry(wide / high, 1), m)
  o.receiveShadow = true
  return o
}

/** Rock in layers, like a canyon: bands of rust and cream that follow the height, in world units. */
export function strata(base: ColorRepresentation = '#b0613a', scale = 1) {
  const m = new MeshStandardNodeMaterial({ roughness: .95 })
  const p = detail(1 / scale), big = fbm(p.mul(.05), 3), y = p.y.mul(.32).add(big.mul(2.4)) as unknown as Node<'float'>
  const band = y.sin().mul(.5).add(y.mul(2.3).add(1).sin().mul(.3)).add(y.mul(5.1).sin().mul(.2)) as unknown as Node<'float'>
  const grain = fbm(p.mul(vec3(.5, 2.2, .5) as never), 3), crack = fbm(p.mul(vec3(1.1, .18, 1.1) as never), 3)
  let c = mix(ink(base), ink('#e2a268'), smoothstep(.1, .55, band)) as unknown as Node<'vec3'>
  c = mix(c, ink('#7c3a26'), smoothstep(-.1, -.55, band).mul(.85)) as never
  c = mix(c, ink('#f0c890'), smoothstep(.62, .72, band).mul(.55)) as never
  m.colorNode = c.mul(grain.mul(.4).add(1)).mul(smoothstep(.12, -.1, crack.abs().sub(.02)).mul(.35).oneMinus()) as never
  return m
}

/** Cocky machine eye: a lamp behind glass with a pupil that looks around and a lid. */
export function lampEye(iris: ColorRepresentation) {
  const look = uniform(new Vector2()), lit = uniform(1), lid = uniform(0), slope = uniform(0)
  const m = new MeshPhysicalNodeMaterial({ roughness: .12, clearcoat: 1, clearcoatRoughness: .04 })
  const q = positionGeometry.xy, r = q.sub(look.mul(.32) as never).length()
  const ringed = smoothstep(.66, .6, r), pupil = smoothstep(.34, .3, r), spark = smoothstep(.13, .09, q.sub(vec3(.24, .3, 0).xy as never).length())
  const shut = smoothstep(.02, -.02, q.y.sub(float(1.05).sub(lid.mul(1.7))).add(q.x.mul(slope)) as never).oneMinus()
  const open = mix(mix(ink('#ffeccb'), ink(iris), ringed), ink('#1a0d08'), pupil)
  m.colorNode = mix(open, ink('#7a4a2a'), shut) as never
  m.emissiveNode = mix(mix(ink('#ffdf9c').mul(1.25), ink(iris).mul(1.1), ringed), ink('#000'), pupil).add(spark.mul(1.6)).mul(lit).mul(shut.oneMinus()) as never
  return Object.assign(m, { look, lit, lid, slope })
}
/** A lamp, a window or a gauge that you can turn up and down */
export function lamp(tone: ColorRepresentation, power = 3) {
  const level = uniform(1), tint = uniform(ink(tone).value.clone())
  const m = new MeshStandardNodeMaterial({ color: '#181210', roughness: .4 })
  m.emissiveNode = (tint as unknown as Node<'vec3'>).mul(level).mul(power) as never
  return Object.assign(m, { level, tint })
}

/** One set of materials for everything, because every new one costs a shader. */
let set: ReturnType<typeof makeInks> | undefined
function makeInks() {
  return {
    red: paint('#dc3a26', { scale: .42, wear: .55 }), blue: paint('#2a70cc', { scale: .42, wear: .55 }), cream: paint('#f0dcb4', { scale: .5, wear: .6 }),
    brass: metal('#e0a23a', { scale: .5, rough: .28 }), copper: metal('#d9774a', { scale: .45, rough: .26, age: .6 }), iron: metal('#5b5d62', { scale: .4, rough: .48, age: .7 }), chrome: metal('#cfd6dc', { scale: .25, rough: .14, age: .18 }), rust: metal('#8a4a2c', { scale: .5, rough: .75, age: .9 }),
    plank: wood('#a8703f', { axis: 'y', scale: .7 }), plankX: wood('#b98250', { axis: 'x', scale: .7 }), pole: wood('#7d5434', { axis: 'y', scale: .8, gloss: 0 }),
    tin: metal('#a9b0b0', { scale: .6, rough: .42, age: .75 }), rope: cloth('#cfae74', { weave: 26 }), tape: cloth('#b9bdb6', { weave: 60 }), quilt: cloth('#c98a5a', { weave: 40 }), rubber: cloth('#2a211d', { weave: 60 }), mitt: cloth('#d8301f', { weave: 34 }), paper: cloth('#f6ecd2', { weave: 50 }), tar: cloth('#3a2a22', { weave: 30 }),
    dark: new MeshStandardNodeMaterial({ color: '#1b1310', roughness: .9 }), ivory: glaze('#f7ead0'),
    window: glow('#ffbe5c', 2.6), ember: glow('#ff6a1e', 5, .5)
  }
}
export const inks = () => set ??= makeInks()
/** Throw the shared shaders away with the renderer that made them. */
export function coolForge() {
  for (const m of Object.values(set ?? {})) m.dispose()
  for (const g of memo.values()) g.dispose()
  memo.clear()
  set = undefined
  things.clear()
}

// ------------------------------------------------------------ the things you carry
const things = new Map<Thing, () => Group>()
/** A shell, a lump of coal or the Heavy Starch, about one unit long. Its colour glows, so you can read it from the sofa. */
export function thing(kind: Thing): Group {
  const made = things.get(kind)
  if (made) return made()
  const g = new Group(), f = new Forge(), s = inks(), tone = TONES[kind]
  const shine = (power: number) => {
    const m = new MeshPhysicalNodeMaterial({ roughness: .42, clearcoat: .6 }), n = fbm(detail(5), 3)
    m.colorNode = ink(tone).mul(n.mul(.35).add(.95)) as never
    m.emissiveNode = ink(tone).mul(n.mul(.4).add(power).add(time.mul(4).sin().mul(.08))) as never
    return m
  }
  if (kind === FRY) {
    // A crinkle-cut lance with a brass tip
    const body = shine(.55)
    for (let i = 0; i < 7; i++) f.add(g, body, box(.36 + (i % 2) * .07, .2, .36 + (i % 2) * .07, .05), { at: [0, -.6 + i * .18, 0] })
    f.add(g, s.brass, cone(.24, .42, 4), { at: [0, .8, 0], turn: [0, Math.PI / 4, 0] }).add(g, s.brass, box(.46, .12, .46, .03), { at: [0, -.72, 0] })
  } else if (kind === MASH) {
    const body = shine(.4)
    f.add(g, body, lump({ size: [.56, .5, .56], seed: 4, lumps: .5, detail: 32, eyes: 3 }))
    for (const a of [0, 2.1, 4.2]) f.add(g, body, ball(.24, 14), { at: [Math.cos(a) * .4, -.2 + a * .1, Math.sin(a) * .4] })
    f.add(g, s.brass, ring(.57, .07), { turn: [Math.PI / 2, 0, 0] })
  } else if (kind === TOTS) {
    const body = shine(.45)
    for (const [x, y, z, r] of [[-.25, -.28, .1, .3], [.25, -.24, -.05, -.4], [0, .16, .16, 1.1], [-.3, .22, -.2, .2], [.32, .24, .05, -.2], [.02, -.1, -.34, .7], [0, .56, -.04, .5]] as const) f.add(g, body, pill(.17, .17), { at: [x, y, z], turn: [r, 0, r * 1.5] })
    f.add(g, s.rope, ring(.47, .045), { at: [0, .02, 0], turn: [Math.PI / 2, .2, 0] })
  } else if (kind === COAL) {
    const coal = new MeshStandardNodeMaterial({ roughness: .5 })
    coal.colorNode = ink('#2b2624').mul(fbm(detail(4), 3).add(1)) as never
    f.add(g, coal, rock(3, 1), { size: .42 }).add(g, coal, rock(5, 1), { at: [.28, -.14, .2], size: .26 }).add(g, coal, rock(8, 1), { at: [-.26, -.16, .16], size: .24 })
  } else {
    // Grandpa's own: brass, cream enamel and a light inside
    const body = shine(1.1)
    f.add(g, s.cream, lathe([[0, -1.1], [.5, -1.1], [.62, -.95], [.62, .35], [.5, .8], [.2, 1.15], [0, 1.2]], 36)).add(g, body, ring(.63, .09), { at: [0, .1, 0], turn: [Math.PI / 2, 0, 0] })
      .add(g, s.brass, ring(.64, .07), { at: [0, -.8, 0], turn: [Math.PI / 2, 0, 0] }).add(g, s.brass, cone(.24, .4), { at: [0, 1.15, 0] })
  }
  f.weld()
  const label = kind === STARCH ? sign(['HEAVY', 'STARCH'], { wide: 400, high: 300, tone: '#b3271a', font: '900 130px "Dela Gothic One", Impact, sans-serif', wear: .3 }) : undefined
  if (label) {
    label.scale.setScalar(.66)
    label.position.set(0, -.38, .64)
    g.add(label)
  }
  const copy = () => g.clone()
  things.set(kind, copy)
  return copy()
}

/** Many of one thing. `place` gives a matrix for each. */
export function many(shape: BufferGeometry, material: Material, places: Matrix4[], shadow = true) {
  const o = new InstancedMesh(shape, material, Math.max(1, places.length))
  places.forEach((m, i) => o.setMatrixAt(i, m))
  o.count = places.length
  o.castShadow = shadow
  o.receiveShadow = true
  return o
}
export const matrix = (at: V, turn: V = [0, 0, 0], size: V | number = 1) => new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), typeof size === 'number' ? new Vector3(size, size, size) : new Vector3(...size))
/** Weld loose shapes of one material into one geometry. */
export function fuse(list: [BufferGeometry, Matrix4][]) {
  return mergeGeometries(list.map(([shape, m]) => {
    const g = shape.index ? shape.toNonIndexed() : shape.clone()
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
    return g.applyMatrix4(m)
  }))!
}
/** Points a bone that hangs down (-y) from one place at another. */
const down = new Vector3(0, -1, 0), dir = new Vector3()
export function hang(bone: Group, from: Vector3, to: Vector3) {
  bone.position.copy(from)
  bone.quaternion.setFromUnitVectors(down, dir.copy(to).sub(from).normalize())
}
export { skin, BufferAttribute, BufferGeometry }
