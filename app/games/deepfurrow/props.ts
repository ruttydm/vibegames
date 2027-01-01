import { type MeshStandardNodeMaterial, CapsuleGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshPhysicalNodeMaterial, Object3D, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type BufferGeometry, type ColorRepresentation, type Material, type Node } from 'three/webgpu';
import { mix, positionGeometry, positionLocal, smoothstep, time, uniform, uv, vec3 } from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { cloth, glow, ink, metal, moved, noise, num, paint, soil, wood } from '../spud/materials'
import { dice, lump, Potato } from '../spud/potato'

export const mesh = (to: Object3D, g: BufferGeometry, m: Material, x = 0, y = 0, z = 0, turn?: [number, number, number], size?: number | [number, number, number]) => {
  const o = new Mesh(g, m)
  o.position.set(x, y, z)
  if (turn) o.rotation.set(...turn)
  if (typeof size === 'number') o.scale.setScalar(size)
  else if (size) o.scale.set(...size)
  o.castShadow = o.receiveShadow = true
  to.add(o)
  return o
}
export const tube = (points: [number, number, number][], r: number, thin = .35, steps = 40) => {
  const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p))), g = new TubeGeometry(curve, steps, r, 9), p = g.attributes.position!, map = g.attributes.uv!, c = new Vector3()
  // Roots get thinner toward the tip.
  for (let i = 0; i <= steps; i++) {
    curve.getPointAt(i / steps, c)
    const k = 1 - (1 - thin) * i / steps
    for (let j = 0; j <= 9; j++) {
      const n = i * 10 + j
      p.setXYZ(n, c.x + (p.getX(n) - c.x) * k, c.y + (p.getY(n) - c.y) * k, c.z + (p.getZ(n) - c.z) * k)
      map.setXY(n, j / 9, i / steps)
    }
  }
  g.computeVertexNormals()
  return g
}
/** Bake everything that doesn't move into one mesh per material. */
export function fuse(group: Object3D, keep: (m: Material) => boolean = () => false) {
  const lists = new Map<Material, BufferGeometry[]>(), gone: Mesh[] = [], back = new Matrix4()
  group.updateMatrixWorld(true)
  back.copy(group.matrixWorld).invert()
  group.traverse((o) => {
    const one = o as Mesh, m = one.material as Material
    if (!one.isMesh || keep(m)) return
    const g = one.geometry.index ? one.geometry.toNonIndexed() : one.geometry.clone()
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
    g.applyMatrix4(new Matrix4().multiplyMatrices(back, one.matrixWorld))
    lists.set(m, [...lists.get(m) ?? [], g])
    gone.push(one)
  })
  for (const one of gone) one.removeFromParent()
  for (const [m, list] of lists) mesh(group, mergeGeometries(list)!, m)
  return group
}

/** Leaves: the light comes through, and they bob. */
export function leaf(tone: ColorRepresentation, { sway = .05, tip = '#d9f27a' as ColorRepresentation } = {}) {
  const m = new MeshPhysicalNodeMaterial({ side: DoubleSide, roughness: .5, sheen: .4, sheenColor: new Color(tip) })
  const y = uv().y, side = uv().x.sub(.5).abs(), vein = smoothstep(.05, .0, side).add(smoothstep(.75, 1, y.mul(26).add(side.mul(-22)).sin()).mul(.35))
  m.colorNode = mix(mix(ink(new Color(tone).multiplyScalar(.6)), ink(tone), y), ink(tip), vein.mul(.35)) as never
  m.emissiveNode = ink(tone).mul(.09) as never
  m.positionNode = moved(positionLocal.add(vec3((time.mul(2.2).add(y.mul(3)).sin() as unknown as Node<'float'>).mul(y).mul(num(sway * 1.2) as never) as never, 0, 0)) as never) as never
  return m
}
/** A leaf blade that bends over, root at 0, tip near y = `long` */
export function blade(long: number, wide: number, bend = .4) {
  const g = new SphereGeometry(1, 14, 12), p = g.attributes.position!, map = g.attributes.uv!
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + 1) / 2, across = p.getX(i) / Math.max(.2, Math.sqrt(1 - p.getY(i) ** 2)), w = Math.sin(Math.PI * Math.min(1, t * .96 + .04)) ** .8
    map.setXY(i, .5 + across / 2, t)
    p.setXYZ(i, across * w * wide * .5, t * long, p.getZ(i) * .03 + bend * t * t * long + Math.abs(p.getX(i)) * w * wide * .25)
  }
  g.computeVertexNormals()
  return g
}

// ---------------------------------------------------------------- what stands on the hill, and what it does below

export const SIGNS = ['#c98a4a', '#3d8fd1', '#e2574a', '#ffd23e', '#d8402f', '#9aa4ad']
/** Six landmarks. Above and below share a colour and a shape, so you find the place on the hill from your own tunnel. */
export function landmark(place: number): { above: Group; below: Group } {
  const above = new Group(), below = new Group(), roll = dice(place + 3)
  const plank = wood('#8a5d3b', { axis: 'y', scale: .7 }), bark = wood('#7a5236', { axis: 'y', scale: .6, gloss: 0 })
  if (place === 0) {
    const g = new CylinderGeometry(1.5, 2.2, 2.6, 26, 6), p = g.attributes.position!
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + Math.sin(a * 5) * .09 + Math.sin(a * 11) * .03 + (p.getY(i) < -.6 ? Math.max(0, Math.sin(a * 5)) * .4 : 0)
      p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k)
    }
    g.computeVertexNormals()
    mesh(above, g, bark, 0, 1.2, 0)
    mesh(above, new CylinderGeometry(1.42, 1.5, .12, 30), wood('#d9a86c', { axis: 'y', scale: 2 }), 0, 2.52, 0)
    for (const [x, y, s] of [[1.5, 1.4, .5], [1.75, .9, .7], [-1.4, 1.7, .45]] as const) mesh(above, new SphereGeometry(.8, 16, 8, 0, 6.3, 0, 1.5), paint('#e07a3a', { wear: .1 }), x, y, .9, [.3, 0, 0], [s, s * .5, s])
    for (let i = 0; i < 6; i++) {
      const s = (i - 2.5) * .9
      mesh(below, tube([[s * .8, 1, 0], [s * 1.2, -1.2, .3], [s * 2.1 + roll(-.6, .6), -3.4, 0], [s * 2.6 + roll(-1, 1), -6 - roll(0, 2.5), .1]], .42 - Math.abs(s) * .05, .15), bark)
    }
  } else if (place === 1) {
    const iron = paint('#2f7fc4', { wear: .7 })
    mesh(above, new CylinderGeometry(.42, .55, 3.2, 20), iron, 0, 1.6, 0)
    mesh(above, new CylinderGeometry(.62, .62, .25, 20), iron, 0, 3.1, 0)
    mesh(above, new SphereGeometry(.5, 20, 14), iron, 0, 3.4, 0)
    mesh(above, tube([[0, 2.6, .3], [0, 2.7, 1.1], [0, 2.4, 1.5], [0, 2, 1.55]], .2, 1, 16), iron)
    mesh(above, tube([[0, 3.6, -.2], [.2, 4.2, -1], [.9, 3.6, -1.9], [1.3, 2.3, -2.2]], .11, .8, 20), iron).rotation.y = 1.9
    mesh(above, new CylinderGeometry(.8, .62, .8, 18, 1, true), metal('#9aa3aa'), 0, .5, 1.7)
    mesh(below, new CylinderGeometry(.42, .42, 9, 16), paint('#2f7fc4', { wear: 1 }), 0, -4, 0)
    for (const y of [-1.5, -4.5, -7.5]) mesh(below, new CylinderGeometry(.6, .6, .35, 16), metal('#b9793a', { age: .9 }), 0, y, 0)
  } else if (place === 2) {
    const shirt = cloth('#c9392c', { weave: 30 }), straw = cloth('#e3bd62', { weave: 60 })
    mesh(above, new CylinderGeometry(.14, .17, 6, 9), plank, 0, 3, -.2)
    mesh(above, new CylinderGeometry(.11, .11, 4.6, 9), plank, 0, 3.6, -.15, [0, 0, Math.PI / 2 + .06])
    mesh(above, new RoundedBoxGeometry(1.5, 1.9, .8, 4, .3), shirt, 0, 3, 0)
    for (const s of [-1, 1]) {
      mesh(above, new CylinderGeometry(.34, .42, 1.3, 14), shirt, s * 1.3, 3.55, 0, [0, 0, s * (Math.PI / 2 - .15)])
      for (let i = 0; i < 6; i++) mesh(above, new ConeGeometry(.05, .8, 5), straw, s * 2.25, 3.6 + (i - 3) * .07, roll(-.2, .2), [roll(-.4, .4), 0, -s * 1.6 + roll(-.4, .4)])
    }
    mesh(above, new SphereGeometry(.68, 22, 16), cloth('#d8b88a', { weave: 40 }), 0, 4.65, .05, undefined, [1, 1.08, .95])
    for (const s of [-1, 1]) mesh(above, new CylinderGeometry(.11, .11, .06, 12), paint('#1f1a18'), s * .24, 4.75, .68, [1.5, 0, 0])
    mesh(above, tube([[-.25, 4.42, .68], [0, 4.34, .72], [.25, 4.42, .68]], .03, 1, 8), paint('#1f1a18'))
    mesh(above, new CylinderGeometry(1.15, 1.2, .08, 26), straw, 0, 5.12, 0, [.1, 0, .1])
    mesh(above, new CylinderGeometry(.45, .66, .75, 20), straw, .03, 5.45, -.03, [.1, 0, .1])
    mesh(below, new ConeGeometry(.26, 5, 9), plank, 0, -2, 0, [Math.PI, 0, 0])
    for (const y of [-.9, -1.3]) mesh(below, new TorusGeometry(.27, .09, 8, 16), shirt, 0, y, 0, [1.5, .2, 0])
  } else if (place === 3) {
    const stem = leaf('#5a9a34', { sway: .01 }), petal = leaf('#ffc21a', { sway: .02, tip: '#fff0a0' })
    mesh(above, tube([[0, 0, 0], [.2, 2, 0], [-.1, 4, 0], [.1, 5.3, .5]], .17, .8, 30), stem)
    const head = new Group()
    head.position.set(.1, 5.5, .75)
    head.rotation.set(.25, -.1, 0)
    mesh(head, new SphereGeometry(.85, 26, 14), soil('#5a3315', { scale: 5 }), 0, 0, 0, undefined, [1, 1, .32])
    for (let i = 0; i < 26; i++) mesh(head, blade(1.15, .5, .12 + i % 2 * .1), petal, Math.sin(i / 26 * 6.283) * .72, Math.cos(i / 26 * 6.283) * .72, -i % 2 * .08, [0, 0, -i / 26 * 6.283])
    above.add(head)
    for (const [y, s] of [[1.6, 1], [2.7, -1], [3.5, 1]] as const) mesh(above, blade(1.7, .95, .5), stem, 0, y, .1, [.2, s * 1.2, -s * 1])
    for (let i = 0; i < 7; i++) {
      const s = i - 3
      mesh(below, tube([[0, .6, 0], [s * .35, -1, .1], [s * .9 + roll(-.4, .4), -2.8, .1], [s * 1.3 + roll(-1, 1), -4.5 - roll(0, 2.5), 0]], .2, .15), cloth('#e8d9a8', { weave: 40 }))
    }
  } else if (place === 4) {
    const red = paint('#d8382a', { wear: .5 })
    mesh(above, new RoundedBoxGeometry(.34, 3, .34, 3, .05), plank, 0, 1.4, 0)
    mesh(above, new RoundedBoxGeometry(1.5, .9, 2.2, 4, .1), red, 0, 3.2, 0)
    mesh(above, new CylinderGeometry(.75, .75, 2.2, 24, 1, false, 0, Math.PI), red, 0, 3.62, 0, [Math.PI / 2, Math.PI / 2, 0])
    mesh(above, new RoundedBoxGeometry(.1, 1.2, .12, 2, .03), metal('#d9a441'), .84, 4, -.3)
    mesh(above, new RoundedBoxGeometry(.1, .45, .6, 2, .03), paint('#ffd23e'), .84, 4.5, -.05)
    mesh(above, new RoundedBoxGeometry(1, .04, .6, 1, .01), cloth('#f8f0dc'), 0, 3.35, 1.25, [.2, .2, 0])
    mesh(below, new RoundedBoxGeometry(.4, 4.6, .4, 3, .05), plank, 0, -1.8, 0)
    mesh(below, new RoundedBoxGeometry(1.4, .9, 1.1, 3, .15), soil('#9a958c', { scale: 2 }), 0, -3.6, 0)
    mesh(below, new RoundedBoxGeometry(.46, .5, .46, 3, .05), red, 0, -.6, 0)
  } else {
    const stone = soil('#a9a59b', { scale: 1.4 })
    for (let row = 0; row < 3; row++) for (let i = 0; i < 11; i++) {
      const a = (i + row % 2 * .5) / 11 * 6.283
      mesh(above, new RoundedBoxGeometry(1.02, .62, .6, 2, .16), stone, Math.sin(a) * 1.65, .3 + row * .62, Math.cos(a) * 1.65, [0, a, 0])
    }
    for (const s of [-1, 1]) mesh(above, new RoundedBoxGeometry(.24, 3.4, .24, 2, .05), plank, s * 1.55, 3, 0)
    for (const s of [-1, 1]) mesh(above, new RoundedBoxGeometry(4.3, .16, 1.6, 2, .05), wood('#9a4a34', { axis: 'x', scale: .8 }), 0, 4.9, s * .62, [s * .7, 0, 0])
    mesh(above, new CylinderGeometry(.16, .16, 3, 10), plank, 0, 3.9, 0, [0, 0, Math.PI / 2])
    mesh(above, new CylinderGeometry(.42, .34, .6, 16), metal('#9aa3aa'), .1, 2.7, 0)
    for (let row = 0; row < 12; row++) for (let i = 0; i < 3; i++) mesh(below, new RoundedBoxGeometry(1.15, .68, .7, 2, .16), stone, (i - 1) * 1.15 + (row % 2 - .5) * .5, -.2 - row * .7, i === 1 ? .1 : 0)
  }
  return { above: fuse(above) as Group, below: fuse(below) as Group }
}

// ---------------------------------------------------------------- lost and found

/** Small things in the soil: marbles, caps, a coin, a button, bones, a shell of stone. */
export function trinket(kind: number, seed: number) {
  const o = new Group(), roll = dice(seed)
  if (kind === 0) {
    const m = new MeshPhysicalNodeMaterial({ roughness: .04, clearcoat: 1, clearcoatRoughness: .02 }), p = positionGeometry.mul(3)
    const twist = (positionGeometry.y.mul(5).add(positionGeometry.x.atan(positionGeometry.z).mul(2)).add(noise(p as never).mul(1.5)).sin()) as unknown as Node<'float'>, tone = ['#3fa0e8', '#e8603f', '#58b848', '#c05ae0'][Math.floor(roll(0, 4))]!
    m.colorNode = mix(ink('#e8f4f0'), ink(tone), smoothstep(-.1, .2, twist)) as never
    m.emissiveNode = ink(tone).mul(.12) as never
    mesh(o, new SphereGeometry(.62, 28, 20), m)
  } else if (kind === 1) {
    const tone = ['#d8402f', '#2f9a5a', '#e8b82f', '#3f6fd0'][Math.floor(roll(0, 4))]!, m = paint(tone, { wear: .9, scale: 1.5 }), g = new CylinderGeometry(.62, .78, .24, 42, 1), p = g.attributes.position!
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) {
      const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + Math.sin(a * 21) * .05
      p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k)
    }
    g.computeVertexNormals()
    mesh(o, g, m, 0, 0, 0, [1.35, 0, .2])
    mesh(o, new TorusGeometry(.34, .045, 8, 30), paint('#f6efe0', { wear: .9 }), 0, .03, .14, [-.2, 0, 0])
  } else if (kind === 2) {
    // A shell that turned to stone
    const points: [number, number, number][] = []
    for (let i = 0; i <= 60; i++) {
      const a = i / 60 * 16, r = 1.25 * Math.exp(-i / 60 * 2.3)
      points.push([Math.cos(a) * r, Math.sin(a) * r, i / 60 * .25])
    }
    const g = tube(points, .36, .1, 150), p = g.attributes.position!, n = g.attributes.normal!
    for (let i = 0; i < p.count; i++) {
      const k = Math.sin(Math.floor(i / 10) * .9) * .035
      p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k, p.getZ(i) + n.getZ(i) * k)
    }
    g.computeVertexNormals()
    mesh(o, g, soil('#cbb894', { scale: 2.4 }))
  } else if (kind === 3) {
    const bone = soil('#e9dcc0', { scale: 4 })
    mesh(o, new CapsuleGeometry(.17, 1.3, 6, 14), bone)
    for (const y of [-.8, .8]) for (const x of [-.17, .17]) mesh(o, new SphereGeometry(.24, 14, 10), bone, x, y, 0)
  } else if (kind === 4) {
    mesh(o, new CylinderGeometry(.6, .6, .11, 34), metal('#d9a441', { age: .8, scale: 1.5 }), 0, 0, 0, [1.3, 0, 0])
    mesh(o, new TorusGeometry(.5, .035, 6, 34), metal('#d9a441', { age: .5 }), 0, .03, .07, [-.27, 0, 0])
  } else {
    const m = paint(['#3f9a98', '#e8a03f', '#d86a8a'][Math.floor(roll(0, 3))]!, { wear: .2 })
    mesh(o, new TorusGeometry(.46, .12, 10, 30), m)
    mesh(o, new CylinderGeometry(.46, .46, .1, 30), m, 0, 0, 0, [Math.PI / 2, 0, 0])
    for (const [x, y] of [[-.14, .14], [.14, .14], [-.14, -.14], [.14, -.14]] as const) mesh(o, new CylinderGeometry(.065, .065, .14, 10), soil('#1f120c'), x, y, .01, [Math.PI / 2, 0, 0])
  }
  fuse(o)
  o.rotation.z = roll(0, 6.28)
  return o
}
/** An earthworm that stretches and pulls itself along on the spot */
export function worm(seed: number, long = 2.6, tone = '#d98a84') {
  const g = new CapsuleGeometry(.2, long, 8, 12, 40).rotateZ(Math.PI / 2), m = new MeshPhysicalNodeMaterial({ roughness: .35, clearcoat: .6, clearcoatRoughness: .3 })
  const x = positionGeometry.x, t = time.mul(1.6).add(num(seed * 9) as never), pulse = (x.mul(2.2).sub(t.mul(1.7)).sin() as unknown as Node<'float'>).mul(.16).add(1), ring = (x.mul(34).sin() as unknown as Node<'float'>)
  const saddle = smoothstep(.34, .28, x.sub(num(long * .16) as never).abs())
  m.colorNode = mix(ink(tone).mul(ring.mul(.1).add(.95)), ink('#e8a890'), saddle) as never
  const bend = (x.mul(1.7).add(t).sin() as unknown as Node<'float'>).mul(.3)
  m.positionNode = moved(vec3(x, positionGeometry.y.mul(pulse).mul(saddle.mul(.25).add(1)).add(bend), positionGeometry.z.mul(pulse).add((x.add(t.mul(.6)).cos() as unknown as Node<'float'>).mul(.12))) as never) as never
  const o = new Mesh(g, m)
  o.castShadow = o.receiveShadow = true
  return o
}

/** Potato leaves breaking the ground. Real or fake: this is the only one there is. */
export class Leaves extends Group {
  private stalks: Group[] = []
  age = 0
  /** -1 while it lives; counts up when it wilts */
  wilt = -1
  constructor(tone: ColorRepresentation) {
    super()
    const green = leaf('#69b536', { sway: .05 }), stem = leaf('#8a5a7a', { sway: 0 }), ribbon = cloth(tone, { weave: 60 })
    for (let i = 0; i < 5; i++) {
      const o = new Group(), a = i / 5 * 6.283 + .4
      o.rotation.y = a
      const stalk = new Group()
      mesh(stalk, tube([[0, -.6, 0], [0, .6, .1], [0, 1.5, .45]], .11, .6, 12), stem)
      for (const [y, s, size] of [[1.35, 0, 1.5], [.95, 1, 1], [.95, -1, 1], [.55, 1, .7], [.55, -1, .7]] as const) mesh(stalk, blade(size * .95, size * .72, .35), green, 0, y, .3 * y, [.5 - (s ? .1 : 0), s * .9, -s * 1.05])
      o.add(fuse(stalk))
      this.stalks.push(stalk)
      this.add(o)
    }
    mesh(this, new TorusGeometry(.34, .13, 8, 20), ribbon, 0, .28, 0, [1.57, 0, 0])
    mesh(this, new ConeGeometry(.2, .9, 6), ribbon, .45, .1, .3, [0, 0, -2.2])
  }
  /** `grown` 0 to 1 while it comes up */
  update(dt: number, grown: number) {
    this.age += dt
    if (this.wilt >= 0) this.wilt += dt
    const up = Math.min(1, grown * 3.5), back = up - 1, pop = 1 + 2.7 * back ** 3 + 1.7 * back ** 2, tremble = Math.sin(this.age * 34) * .05 * grown, wilt = Math.max(0, this.wilt) * 2.4
    this.scale.setScalar(Math.max(.01, pop * (1 + grown * .35) * Math.max(0, 1 - Math.max(0, wilt - 1))))
    for (const [i, o] of this.stalks.entries()) o.rotation.set(.35 + tremble * (i % 2 ? 1 : -1) + Math.min(1.1, wilt * 1.3), 0, Math.sin(this.age * 3 + i) * .06)
  }
}

// ---------------------------------------------------------------- the two heroes

/** Marrow: a crest like a centurion, and a bronze band that is surely the lid of a jar */
function marrow() {
  const o = new Potato({ tone: '#b3482f', kit: '#8e1f1a', iris: '#5a7a3a', seed: 4.1, shape: { size: [.8, 1.02, .7], pear: .16 }, gear: 'none', detail: 80 })
  const crimson = leaf('#d4202c', { sway: .035, tip: '#ff8a6a' }), bronze = metal('#c98a3c', { scale: 2, age: .35 }), cape = cloth('#a51d1d', { weave: 70 })
  const head = new Group(), body = new Group()
  mesh(head, new SphereGeometry(.68, 36, 18, 0, 6.3, 0, 1.15), bronze, 0, .42, -.05, [-.12, 0, 0], [1, 1, .98])
  mesh(head, new TorusGeometry(.62, .05, 8, 44), bronze, 0, .69, -.03, [1.45, 0, 0], [1, .96, 1])
  for (const s of [-1, 1]) mesh(head, new RoundedBoxGeometry(.09, .5, .32, 3, .04), bronze, s * .67, .42, .2, [0, 0, s * .1])
  for (let i = 0; i < 9; i++) {
    const a = -1 + i / 8 * 2.1
    for (const s of [-1, 1]) mesh(head, blade(.85 - Math.abs(i - 3.6) * .05, .36, .16), crimson, s * .05, .48 + Math.cos(a) * .6, -.05 - Math.sin(a) * .62, [-a * .95, 0, s * -.12], [1, 1, s])
  }
  mesh(body, new TorusGeometry(.79, .1, 10, 50), cape, 0, -.44, .02, [1.57, .05, 0], [1, .93, 1])
  const back = mesh(o.body, new CylinderGeometry(.62, 1.02, 1.35, 30, 8, true, Math.PI * .62, Math.PI * .76), cape, 0, -.72, -.1)
  back.userData.tail = .3
  mesh(body, new CylinderGeometry(.15, .15, .07, 20), bronze, .32, -.43, .8, [1.5, 0, 0])
  o.head.add(fuse(head))
  o.body.add(fuse(body))
  return o
}
/** Bramble: a cloak of dandelion petals, and a worm who knows things */
function bramble() {
  const o = new Potato({ tone: '#e2b04a', kit: '#4f8a3a', iris: '#8a4a1a', seed: 7.7, shape: { size: [.72, .96, .66], pear: .06, lumps: .18 }, gear: 'none', detail: 80 })
  const petal = leaf('#ffc412', { sway: .04, tip: '#fff3a8' }), green = leaf('#5f9a38')
  const head = new Group(), body = new Group(), long = blade(.95, .3, .18), short = blade(.62, .26, .2)
  for (let row = 0; row < 3; row++) {
    const n = 26 - row * 4
    for (let i = 0; i < n; i++) {
      const a = (i + row * .5) / n * 6.283, front = Math.cos(a)
      if (row < 2 && front > .72) continue
      const one = mesh(body, row === 2 ? short : long, petal, Math.sin(a) * (.7 - row * .05), -.28 + row * .07, front * (.64 - row * .04), undefined, row === 0 ? 1.25 : 1)
      one.rotation.order = 'YXZ'
      one.rotation.set(Math.PI - .55 + row * .14, a, 0)
    }
  }
  mesh(body, new TorusGeometry(.71, .085, 8, 40), green, 0, -.4, .02, [1.57, 0, 0], [1, .95, 1])
  for (let i = 0; i < 5; i++) mesh(head, blade(.6, .3, .25), green, 0, .86, 0, [.9, i / 5 * 6.283, 0], 1).rotation.order = 'YXZ'
  const friend = worm(3, .7, '#e0958c')
  friend.scale.setScalar(.55)
  friend.position.set(.15, 1.12, .12)
  friend.rotation.set(0, .5, .9)
  o.head.add(friend, fuse(head))
  o.body.add(fuse(body))
  return o
}
/** A lantern to hold; the light itself comes from the scene. */
export function lantern() {
  const o = new Group(), brass = metal('#d9a441', { scale: 3 })
  mesh(o, new CylinderGeometry(.13, .13, .26, 14), glow('#ffb04a', 5, .25))
  for (const y of [-.17, .17]) mesh(o, new CylinderGeometry(.18, .2, .08, 16), brass, 0, y, 0)
  for (let i = 0; i < 4; i++) mesh(o, new CylinderGeometry(.018, .018, .34, 6), brass, Math.sin(i * 1.57) * .16, 0, Math.cos(i * 1.57) * .16)
  mesh(o, new TorusGeometry(.14, .02, 6, 18), brass, 0, .32, 0)
  return o
}
export const hero = (team: number) => team ? bramble() : marrow()

/** The sun turned it green: 0 to 1. One uniform per hero. */
export function greening(potato: Potato) {
  const share = uniform(0), sick = ink('#6fae2e')
  potato.traverse((o) => {
    const m = (o as Mesh).material as MeshStandardNodeMaterial | undefined
    if (!m?.colorNode || (m as unknown as { greens?: boolean }).greens || !('thicknessColorNode' in m)) return
    ;(m as unknown as { greens?: boolean }).greens = true
    m.colorNode = mix(m.colorNode as never, sick, share.mul(.8)) as never
  })
  return share
}

/** Loose stuff that flies, bounces and rolls: clods, pebbles, foil, shells */
export class Bits extends InstancedMesh {
  private list: { p: Vector3; v: Vector3; spin: Vector3; turn: Vector3; size: number; life: number }[] = []
  private next = 0
  constructor(private most: number, material: Material, shape: BufferGeometry = lump({ size: [1, .8, .9], detail: 9, eyes: 0, lumps: .5 })) {
    super(shape, material, most)
    this.frustumCulled = false
    this.castShadow = this.receiveShadow = true
    for (let i = 0; i < most; i++) this.list.push({ p: new Vector3(0, -999, 0), v: new Vector3(), spin: new Vector3(), turn: new Vector3(), size: 0, life: 0 })
    this.update(0, () => -1e9)
  }
  private roll = dice(8.2)
  burst(at: [number, number, number], n: number, { up = 9, out = 5, size = [.1, .4] as [number, number], life = 2.2, deep = 1 } = {}) {
    const { roll } = this
    for (let i = 0; i < n; i++) {
      const o = this.list[this.next++ % this.most]!, a = roll(0, 6.283), r = Math.sqrt(roll()) * out
      o.p.set(at[0] + Math.cos(a) * r * .1, at[1] + roll(0, .4), at[2] + Math.sin(a) * r * .1)
      o.v.set(Math.cos(a) * r, up * roll(.35, 1), Math.sin(a) * r * deep)
      o.spin.set(roll(-9, 9), roll(-9, 9), roll(-9, 9))
      o.size = roll(size[0], size[1]) * roll(.6, 1)
      o.life = life * roll(.6, 1.1)
    }
  }
  private m = new Matrix4()
  private q = new Quaternion()
  private probe = new Object3D()
  /** `floor` gives the height of the ground at a place */
  update(dt: number, floor: (x: number, z: number, y: number) => number) {
    const scale = new Vector3()
    for (const [i, o] of this.list.entries()) {
      if (o.life > 0) {
        o.life -= dt
        o.v.y -= 26 * dt
        o.p.addScaledVector(o.v, dt)
        o.turn.addScaledVector(o.spin, dt)
        const low = floor(o.p.x, o.p.z, o.p.y) + o.size * .5
        if (o.p.y < low) {
          o.p.y = low
          o.v.set(o.v.x * .55, Math.abs(o.v.y) > 2 ? -o.v.y * .32 : 0, o.v.z * .55)
          o.spin.multiplyScalar(.5)
        }
      }
      this.probe.rotation.set(o.turn.x, o.turn.y, o.turn.z)
      this.q.copy(this.probe.quaternion)
      this.m.compose(o.p, this.q, scale.setScalar(o.life > 0 ? o.size * Math.min(1, o.life * 4) : 0))
      this.setMatrixAt(i, this.m)
    }
    this.instanceMatrix.needsUpdate = true
  }
}
