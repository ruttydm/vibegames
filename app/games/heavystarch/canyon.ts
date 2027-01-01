import { BufferAttribute, CylinderGeometry, Group, InstancedBufferAttribute, InstancedMesh, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Vector3, type BufferGeometry, type Material, type Matrix4, type Scene } from 'three/webgpu'
import { attribute, instancedBufferAttribute, mix, mx_noise_float, positionGeometry, positionLocal, smoothstep, time, uniform, uv, vec3, vec4 } from 'three/tsl'
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js'
import { fbm, ink, soil } from '../spud/materials'
import { grass } from '../spud/world'
import { Forge, ball, box, cog, cone, fuse, inks, lathe, many, matrix, pill, pipe, ring, rock, rod, sign, strata } from './forge'
import { dice, lump } from '../spud/potato'

type V = [number, number, number]
const perlin = new ImprovedNoise(), { min, max, hypot, abs, sin, cos, PI } = Math
const ease = (a: number, b: number, x: number) => {
  const t = min(1, max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** Places along the valley, by x: the scrapyard, the gorge road, the cliff with the rails, the ground before the town */
export const SPOTS = { yard: 0, road: 122, cliff: 200, town: 330 } as const
const RIM = -15
/** Height of the ground */
export function ground(x: number, z: number) {
  const calm = ease(16, 46, abs(z - 2)), bump = perlin.noise(x * .035, 3, z * .035) * 3.4 + perlin.noise(x * .11, 7, z * .11) * .9
  let y = bump * calm + perlin.noise(x * .2, 1, z * .2) * .14 + ease(50, 150, abs(z)) * 16
  // The gorge behind the rails
  const gorge = ease(SPOTS.cliff - 78, SPOTS.cliff - 62, x) * (1 - ease(SPOTS.cliff + 58, SPOTS.cliff + 74, x)), edge = RIM - perlin.noise(x * .09, 2, 0) * 4
  y -= gorge * ease(edge, edge - 3.5, z) * (1 - ease(-70, -84, z)) * 62
  return y
}

/** One mesa: a fluted tower with ledges */
function mesa(x: number, z: number, r: number, h: number, seed: number) {
  const g = new CylinderGeometry(1, 1, 1, 88, 30, false), p = g.attributes.position as BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getX(i), p.getZ(i)), k = p.getY(i) + .5, own = hypot(p.getX(i), p.getZ(i))
    const flute = perlin.noise(sin(a) * 2.1 + seed, cos(a) * 2.1, k * .7) * .42 + perlin.noise(sin(a) * 7 + seed, cos(a) * 7, k * 1.6) * .16
    // Ledges: the wall steps back at the soft layers.
    const ledge = (Math.floor(k * 4.2 + perlin.noise(sin(a) + seed, cos(a), 5) * .5) / 4.2) * -.24 + ease(.14, 0, k) * .5
    const q = own * r * (1 + flute + ledge)
    p.setXYZ(i, sin(a) * q, k * h * (1 + perlin.noise(sin(a) * 1.3, cos(a) * 1.3, seed) * .12 * ease(.8, 1, k)) - 4, cos(a) * q * .8)
  }
  g.computeVertexNormals()
  return [g as BufferGeometry, matrix([x, ground(x, z), z])] as [BufferGeometry, Matrix4]
}

export interface Canyon { group: Group; update: (dt: number, t: number) => void; cheer: (level: number) => void; crate: Group; lidOfCrate: Group }

export function canyon(scene: Scene, lean = false): Canyon {
  const s = inks(), group = new Group(), roll = dice(11), f = new Forge(), still = new Group()
  scene.add(group)
  group.add(still)

  // ------------------------------------------------------------ land
  const wide = 620, deep = 330, land = new PlaneGeometry(wide, deep, lean ? 250 : 400, lean ? 130 : 210).rotateX(-PI / 2), p = land.attributes.position as BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + 165, z = p.getZ(i) - 40
    p.setXYZ(i, x, ground(x, z), z)
  }
  land.computeVertexNormals()
  const sand = soil('#b9794a', { scale: .42 }), steep = smoothstep(.55, .85, attribute<'vec3'>('normal').y)
  // Cliff faces show their layers, flat ground is dust with darker, trodden earth on the road.
  const cliff = strata('#a8583a'), pos = positionGeometry
  const road = smoothstep(9, 3, pos.z.sub(mx_noise_float(vec3(pos.x.mul(.02), 1, 2)).mul(5)).abs().sub(mx_noise_float(pos.mul(.25)).mul(2.5)))
  const dust = fbm(pos.mul(.09), 3), pale = mix(ink('#d79b62'), ink('#a5643e'), dust.add(.5))
  sand.colorNode = mix(cliff.colorNode as never, mix(mix(sand.colorNode as never, pale, .55), ink('#7c4a30'), road.mul(.5)), steep) as never
  const floor = new Mesh(land, sand)
  floor.receiveShadow = true
  group.add(floor)

  const stone = strata('#b0603a'), towers: [BufferGeometry, Matrix4][] = []
  for (const [x, z, r, h] of [[-120, -70, 34, 62], [-70, -118, 42, 88], [-15, -140, 30, 66], [34, -100, 17, 44], [70, -138, 46, 96], [122, -112, 20, 58], [150, -160, 40, 84], [181, -184, 13, 62], [224, -190, 10, 46], [262, -150, 24, 66], [296, -168, 26, 54], [345, -170, 30, 70], [400, -128, 34, 92], [455, -90, 30, 64],
    [-150, 20, 30, 70], [470, 20, 34, 76], [-60, 110, 40, 60], [60, 130, 44, 70], [190, 120, 46, 64], [330, 130, 44, 72], [18, -72, 6, 30], [110, -74, 7, 36], [268, -70, 6, 27]] as const) towers.push(mesa(x, z, r, h * (r > 10 ? .66 : .9), x * .13 + z))
  // An arch over the road
  const far = new Mesh(fuse(towers), stone)
  far.castShadow = far.receiveShadow = true
  group.add(far)
  const arch = new Mesh(pipe([[56, -6, -26], [58, 14, -23], [64, 27, -14], [74, 32, 0], [86, 27, 12], [92, 12, 21], [93, -6, 24]], 5.2, 22, 70), stone), ap = arch.geometry.attributes.position as BufferAttribute
  for (let i = 0; i < ap.count; i++) {
    const v = new Vector3().fromBufferAttribute(ap, i), n = perlin.noise(v.x * .16, v.y * .16, v.z * .16) * 3.2 + perlin.noise(v.x * .5, v.y * .5, v.z * .5) * .7
    ap.setXYZ(i, v.x + n, v.y + n * .7, v.z - n)
  }
  arch.geometry.computeVertexNormals()
  arch.castShadow = arch.receiveShadow = true
  group.add(arch)

  // ------------------------------------------------------------ loose stones, brush and grass
  const pebbles: Matrix4[][] = [[], [], []]
  for (let i = 0; i < (lean ? 700 : 1500); i++) {
    const x = roll(-90, 430), z = roll(-60, 34), near = abs(z) < 15, k = near ? roll(.08, .32) : roll(.1, 1) ** 2.4 * (z > 0 ? .9 : 3) + .15
    if (ground(x, z) < -6) continue
    pebbles[i % 3]!.push(matrix([x, ground(x, z) + k * .15, z], [roll(0, 6), roll(0, 6), roll(0, 6)], [k * roll(.8, 1.4), k * roll(.5, .9), k]))
  }
  // Big ones along the rim, so the edge looks broken
  for (let x = SPOTS.cliff - 66; x < SPOTS.cliff + 66; x += 2.6) {
    const k = roll(.6, 2.1), z = RIM - perlin.noise(x * .09, 2, 0) * 4 - .4
    pebbles[Math.floor(roll(0, 3)) % 3]!.push(matrix([x, -k * .35, z], [roll(0, 6), roll(0, 6), roll(0, 6)], [k * 1.3, k * .8, k]))
  }
  pebbles.forEach((places, i) => group.add(many(rock(i + 2, 1), stone, places)))
  const clump = (x: number, z: number) => perlin.noise(x * .07, 9, z * .07)
  const dry = grass({ count: lean ? 9000 : 26000, height: .85, wind: .9, tone: '#8a7a34', tip: '#e8c76a', seed: 4, place: (r) => {
    const x = r(-70, 420), z = r(-46, 26), y = ground(x, z)
    return clump(x, z) > .12 && abs(z) > 6.5 && y > -3 ? [x, y, z] : undefined
  } })
  // Front of the picture: taller and close to the lens
  const tall = grass({ count: lean ? 2500 : 6500, height: 1.5, wind: 1, tone: '#7d7230', tip: '#f2d27c', seed: 9, place: (r) => {
    const x = r(-60, 400), z = r(13, 30)
    return clump(x * 1.6, z) > .1 ? [x, ground(x, z), z] : undefined
  } })
  group.add(dry, tall)
  const sage = new MeshStandardNodeMaterial({ roughness: .95 })
  sage.colorNode = mix(ink('#4f6a3a'), ink('#a9b06a'), fbm(pos.mul(2), 2).add(.5).add(pos.y.mul(.4))) as never
  const tufts: Matrix4[] = []
  for (let i = 0; i < 260; i++) {
    const x = roll(-80, 420), z = roll(-52, 30), k = roll(.4, 1.3)
    if (abs(z) > 9 && ground(x, z) > -3) tufts.push(matrix([x, ground(x, z) + k * .3, z], [0, roll(0, 6), 0], [k, k * .75, k]))
  }
  group.add(many(rock(12, 1), sage, tufts))
  // Cacti with arms
  const cactus = fuse([[pill(.5, 4), matrix([0, 2.2, 0])], [pill(.3, 1.1), matrix([1.1, 2.9, 0])], [pill(.3, .5), matrix([.65, 2.3, 0], [0, 0, 1.57])], [pill(.28, .9), matrix([-1, 3.4, 0])], [pill(.28, .4), matrix([-.6, 2.9, 0], [0, 0, 1.57])]])
  const green = new MeshStandardNodeMaterial({ roughness: .8 })
  green.colorNode = mix(ink('#3f6b3a'), ink('#8fa850'), pos.x.mul(16).sin().mul(.5).add(.5)) as never
  group.add(many(cactus, green, Array.from({ length: 34 }, () => [roll(-80, 410), roll(-50, -19)] as const).filter(([x, z]) => ground(x, z) > -3).map(([x, z]) => matrix([x, ground(x, z), z], [0, roll(0, 6), 0], roll(.6, 1.5)))))

  // ------------------------------------------------------------ the scrapyard
  const junk: [BufferGeometry, Material, number, number][] = [
    [cog(1, .32, 12), s.brass, 46, 1.1], [cog(1, .3, 9), s.rust, 60, 1.5], [ring(1, .34, PI * 2, 24), s.rubber, 90, .85], [lathe([[0, 0], [1, 0], [1, 2.6], [.94, 2.6], [.94, .1], [0, .1]], 20), s.rust, 60, .62],
    [lathe([[.3, 0], [.3, 4], [.22, 4], [.22, 0]], 14), s.copper, 80, .9], [box(2.4, .12, 1.7, .03), s.tin, 90, 1], [box(1.6, 1.2, 1.2, .2), s.iron, 60, .9], [lathe([[0, 0], [.7, .05], [1, .6], [1.05, 1.3], [1, 1.3], [.92, .65], [0, .15]], 24), s.chrome, 26, .9], [rod(.16, 5, .16, 8), s.iron, 70, 1]
  ]
  const heaps: [number, number, number, number][] = [[-22, -25, 9, 8], [-6, -31, 12, 11], [12, -29, 10, 8.5], [27, -24, 8, 6.5], [-37, -20, 8, 7], [42, -30, 9, 8], [0, 15.5, 3, 1.3], [-27, 14, 4, 1.8], [25, 15, 4, 1.7]]
  const mound: [BufferGeometry, Matrix4][] = heaps.map(([x, z, r, h], i) => [rock(20 + i, 3), matrix([x, ground(x, z) - h * .15, z], [0, i, 0], [r * .8, h * .8, r * .62])])
  const heap = new Mesh(fuse(mound), s.rust)
  heap.castShadow = heap.receiveShadow = true
  group.add(heap)
  for (const [shape, material, count, k] of junk) group.add(many(shape, material, Array.from({ length: lean ? count / 2 : count }, () => {
    const [x, z, r, h] = heaps[Math.floor(roll(0, heaps.length)) % heaps.length]!, a = roll(0, PI * 2), d = roll() ** .6, size = k * roll(.6, 1.3) * (h < 3 ? .5 : 1)
    const px = x + cos(a) * d * r, pz = z + sin(a) * d * r * .78
    return matrix([px, ground(px, pz) + h * .72 * (1 - d * d) + .2, pz], [roll(0, 6), roll(0, 6), roll(0, 6)], size)
  })))

  // The crane with its magnet
  const crane = new Group()
  crane.position.set(33, ground(33, -36), -36)
  group.add(crane)
  const lattice = (bone: Group, from: V, to: V, w: number, n: number) => {
    const a = new Vector3(...from), b = new Vector3(...to), at = (k: number, i: number): V => {
      const q = a.clone().lerp(b, k)
      return [q.x + (i & 1 ? w : -w), q.y, q.z + (i & 2 ? w : -w)]
    }
    for (let i = 0; i < 4; i++) f.add(bone, s.rust, pipe([at(0, i), at(1, i)], .16, 6, 2))
    for (let k = 0; k < n; k++) for (const [i, j] of [[0, 1], [1, 3], [3, 2], [2, 0]] as const) f.add(bone, s.rust, pipe([at(k / n, i), at((k + 1) / n, j)], .08, 5, 2))
  }
  lattice(crane, [0, 0, 0], [0, 25, 0], 1.1, 9)
  f.add(crane, s.red, box(4.4, 3, 3.6, .3), { at: [0, 26.5, 0] }).add(crane, s.window, box(2.4, 1.2, .1, .05), { at: [0, 27, 1.85] })
  const jib = new Group()
  jib.position.y = 28.4
  crane.add(jib)
  for (const z of [-.8, .8]) f.add(jib, s.rust, pipe([[6, 0, z], [-27, 1.4, z]], .16, 6, 4))
  for (let i = 0; i < 16; i++) f.add(jib, s.rust, pipe([[6 - i * 2.1, i * .09, i % 2 ? .8 : -.8], [3.9 - i * 2.1, (i + 1) * .09, i % 2 ? -.8 : .8]], .08, 5, 2))
  f.add(jib, s.iron, box(3.4, 2.2, 2.4, .2), { at: [6, -.6, 0] }).add(jib, s.iron, rod(.06, 9, .06, 6), { at: [-22, -3.6, 0] }).add(jib, s.iron, rod(1.9, .8, 1.5, 28), { at: [-22, -8.4, 0] }).add(jib, s.red, ring(1.9, .14), { at: [-22, -8.7, 0], turn: [PI / 2, 0, 0] }).add(jib, s.brass, cog(1.3, .3, 11), { at: [-21.6, -9.6, .2], turn: [1, .3, 0] })

  // Houses, as big as a boot
  const house = (x: number, z: number, turn: number, k: number, wall: Material, roofing: Material) => {
    const g = new Group(), y = ground(x, z)
    g.position.set(x, y, z)
    g.rotation.y = turn
    g.scale.setScalar(k)
    group.add(g)
    for (let i = 0; i < 9; i++) f.add(g, wall, box(.56, 3.1, .18, .04), { at: [-2.24 + i * .56, 1.5, 1.7], turn: [0, 0, (i * 37 % 5 - 2) * .008] }).add(g, wall, box(.56, 3.1, .18, .04), { at: [-2.24 + i * .56, 1.5, -1.7] })
    for (const sx of [-2.5, 2.5]) for (let i = 0; i < 6; i++) f.add(g, wall, box(.18, 3.1 + (2.5 - abs(i - 2.5)) * .62, .6, .04), { at: [sx, 1.5 + (2.5 - abs(i - 2.5)) * .31, -1.5 + i * .6] })
    for (const sz of [-1, 1]) for (let i = 0; i < 10; i++) f.add(g, roofing, rod(.34, 2.9, .34, 8), { at: [-2.8 + i * .62, 3.95, sz * 1.05], turn: [sz * 1.0, 0, 0], size: [1, 1, .4] })
    f.add(g, s.window, box(.9, .9, .1, .03), { at: [-1.2, 1.9, 1.8] }).add(g, s.window, box(.9, .9, .1, .03), { at: [1.5, 1.9, 1.8] }).add(g, s.pole, box(1, 2.1, .14, .04), { at: [.2, 1.05, 1.8] }).add(g, s.brass, ball(.08, 8), { at: [.55, 1.05, 1.92] })
    for (const wx of [-1.2, 1.5]) f.add(g, s.cream, box(1.1, .12, .2, .03), { at: [wx, 1.38, 1.85] }).add(g, s.cream, box(.08, .95, .14, .02), { at: [wx, 1.9, 1.86] })
    f.add(g, s.iron, rod(.22, 1.6), { at: [1.6, 5.2, -.5] }).add(g, s.iron, cone(.4, .3), { at: [1.6, 6.15, -.5] }).add(g, s.pole, box(5.6, .16, 1.6, .04), { at: [0, .1, 2.5] })
  }
  for (const [x, z, t, k, a, b] of [[-14.5, -17.5, .35, .92, s.plank, s.tin], [15, -18.5, -.4, 1, s.cream, s.rust], [-45, -15, .7, 1.1, s.red, s.tin], [48, -17, -.3, 1, s.plank, s.rust], [64, -30, .2, 1.1, s.cream, s.tin], [-32, 17, 2.7, .8, s.plank, s.rust],
    // Spudville, behind the last battle
    [300, -33, .3, 1.2, s.cream, s.rust], [310, -40, -.2, 1.3, s.red, s.tin], [322, -35, .1, 1.1, s.plank, s.rust], [334, -42, .4, 1.4, s.cream, s.tin], [346, -35, -.3, 1.2, s.blue, s.rust], [357, -41, .2, 1.3, s.plank, s.tin], [369, -34, -.4, 1.2, s.red, s.rust], [290, -42, .5, 1.2, s.plank, s.tin], [381, -40, .3, 1.4, s.cream, s.rust]] as const) house(x, z, t, k, a, b)

  // The water tower, with the town's pride on it
  const tower = new Group()
  tower.position.set(-28, ground(-28, -33) - .5, -35)
  group.add(tower)
  for (const [x, z] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]] as const) f.add(tower, s.pole, rod(.3, 15, .22, 8), { at: [x * .9, 7.4, z * .9], turn: [z * .02, 0, -x * .02] })
  for (const y of [4, 9]) for (const t of [0, PI / 2]) f.add(tower, s.pole, box(5.4, .25, .25, .03), { at: [t ? 0 : 0, y, t ? 0 : 2.2], turn: [0, t, .35] })
  f.add(tower, s.plank, lathe([[0, 0], [3.9, 0], [4, .2], [4, 5.6], [3.9, 5.8], [0, 5.8]], 30), { at: [0, 15, 0] }).add(tower, s.tin, cone(4.6, 2.6, 30), { at: [0, 22, 0] })
  for (const y of [15.7, 17.8, 19.9]) f.add(tower, s.iron, ring(4.04, .1), { at: [0, y, 0], turn: [PI / 2, 0, 0] })
  const proud = sign(['SPUDVILLE', 'pop. 212, all good eyes'], { wide: 760, high: 260, tone: '#fff0d4', font: '900 92px "Dela Gothic One", Impact, sans-serif' })
  proud.scale.setScalar(2.1)
  proud.position.set(0, 18, 4.12)
  tower.add(proud)
  // The yard's gate
  const gate = new Group()
  gate.position.set(2, ground(2, -19), -20.5)
  group.add(gate)
  for (const x of [-6.5, 6.5]) f.add(gate, s.pole, rod(.3, 8, .24, 8), { at: [x, 4, 0] })
  f.add(gate, s.plank, box(14.5, 2.1, .25, .05), { at: [0, 7.6, 0], turn: [0, 0, .03] })
  const yard = sign('YUKON & SONS  SCRAP', { wide: 1300, high: 190, tone: '#fff0d4', font: '900 104px "Dela Gothic One", Impact, sans-serif' })
  yard.scale.setScalar(2)
  yard.position.set(0, 7.6, .16)
  yard.rotation.z = .03
  gate.add(yard)

  // Wind pumps
  const fans: Group[] = []
  for (const [x, z, k] of [[56, -42, 1.2], [-58, -34, 1.3], [302, -52, 1.5], [392, -46, 1.3], [128, -34, 1]] as const) {
    const pump = new Group(), fan = new Group()
    pump.position.set(x, ground(x, z), z)
    pump.scale.setScalar(k)
    fan.position.set(0, 16, 1)
    pump.add(fan)
    group.add(pump)
    fans.push(fan)
    lattice(pump, [0, 0, 0], [0, 15.5, 0], .9, 6)
    for (let i = 0; i < 14; i++) f.add(fan, s.tin, box(.9, 2.7, .07, .03), { at: [sin(i / 14 * PI * 2) * 2.3, cos(i / 14 * PI * 2) * 2.3, 0], turn: [0, .5, -i / 14 * PI * 2] })
    f.add(fan, s.iron, ring(2.5, .06), {}).add(fan, s.iron, ball(.3, 10)).add(pump, s.red, box(.08, 1.6, 2.6, .03), { at: [0, 16, -2.4] })
  }
  // Telegraph poles along the road. Two are missing, and you know where they went.
  const posts: V[] = []
  for (let i = 0; i < 24; i++) {
    const x = -75 + i * 21, z = -13, gone = i === 3 || i === 5
    // None at the crate: they would stand in front of it, or in the gorge.
    if (abs(x - SPOTS.cliff) < 50 || abs(x - SPOTS.town) < 26) continue
    f.add(still, s.pole, rod(.24, gone ? 1.3 : 12, .19, 8), { at: [x, ground(x, z) + (gone ? .5 : 5.8), z], turn: [0, 0, gone ? .2 : 0] })
    if (gone) continue
    posts.push([x, ground(x, z) + 11, z])
    for (const y of [10.9, 10]) f.add(still, s.pole, box(.2, .2, 2.8, .03), { at: [x, ground(x, z) + y, z] })
    for (const dz of [-1.2, -.5, .5, 1.2]) f.add(still, s.ivory, ball(.14, 8), { at: [x, ground(x, z) + 11.2, z + dz] })
  }
  for (let i = 1; i < posts.length; i++) {
    const a = posts[i - 1]!, b = posts[i]!
    if (b[0] - a[0] > 50) continue
    for (const dz of [-1.2, 1.2]) f.add(still, s.iron, pipe([[a[0], a[1] + .2, a[2] + dz], [(a[0] + b[0]) / 2, a[1] - 1.1, a[2] + dz], [b[0], b[1] + .2, b[2] + dz]], .03, 4, 12))
  }

  // ------------------------------------------------------------ the cliff: rails, a rope bridge, Grandpa's crate
  const railZ = -5.5, lay: [BufferGeometry, Matrix4][] = []
  for (let x = SPOTS.cliff - 50; x < SPOTS.cliff + 50; x += 1.5) lay.push([box(.5, .22, 3.6, .04), matrix([x, .08, railZ], [0, roll(-.05, .05), 0])])
  const sleepers = new Mesh(fuse(lay), s.pole)
  sleepers.receiveShadow = sleepers.castShadow = true
  group.add(sleepers)
  for (const z of [-1.1, 1.1]) f.add(still, s.iron, box(100, .2, .16, .03), { at: [SPOTS.cliff, .28, railZ + z] })
  for (const sx of [-1, 1]) f.add(still, s.red, box(.5, 1.6, 3, .1), { at: [SPOTS.cliff + sx * 50, .9, railZ] }).add(still, s.iron, rod(.3, 1, .4), { at: [SPOTS.cliff + sx * 49.4, 1.1, railZ - .8], turn: [0, 0, PI / 2] }).add(still, s.iron, rod(.3, 1, .4), { at: [SPOTS.cliff + sx * 49.4, 1.1, railZ + .8], turn: [0, 0, PI / 2] })
  const span: V[] = Array.from({ length: 30 }, (_, i) => [SPOTS.cliff + 40 + sin(i / 29 * PI) * 2, 1 - sin(i / 29 * PI) * 9, RIM - 2 - i / 29 * 66])
  for (const [x, y, z] of span) f.add(still, s.plank, box(3, .14, 1.2, .04), { at: [x, y, z], turn: [0, 0, roll(-.1, .1)] })
  for (const dx of [-1.5, 1.5]) for (const up of [0, 2]) f.add(still, s.rope, pipe(span.filter((_, i) => i % 4 === 0 || i === 29).map(([x, y, z]) => [x + dx, y + up, z] as V), .09, 6, 40))
  const crate = new Group(), lidOfCrate = new Group()
  crate.position.set(SPOTS.cliff, .35, railZ)
  group.add(crate)
  f.add(crate, s.iron, box(6.4, .5, 3.2, .1), { at: [0, .85, 0] })
  for (const x of [-2.2, 2.2]) for (const z of [-1.1, 1.1]) f.add(crate, s.iron, rod(.62, .3, .62, 24), { at: [x, .55, z], turn: [PI / 2, 0, 0] }).add(crate, s.brass, rod(.2, .4), { at: [x, .55, z], turn: [PI / 2, 0, 0] })
  for (let i = 0; i < 8; i++) for (const z of [-1.5, 1.5]) f.add(crate, s.plankX, box(5.4, .48, .2, .04), { at: [0, 1.4 + i * .5, z] })
  for (const x of [-2.7, 2.7]) for (let i = 0; i < 8; i++) f.add(crate, s.plankX, box(.2, .48, 3, .04), { at: [x, 1.4 + i * .5, 0] })
  for (const x of [-2.5, 0, 2.5]) for (const z of [-1.64, 1.64]) f.add(crate, s.brass, box(.34, 4.1, .14, .04), { at: [x, 3.2, z] })
  lidOfCrate.position.set(0, 5.4, -1.5)
  crate.add(lidOfCrate)
  for (let i = 0; i < 6; i++) f.add(lidOfCrate, s.plankX, box(5.7, .2, .52, .04), { at: [0, .05, .25 + i * .54] })
  for (const x of [-2.5, 2.5]) f.add(lidOfCrate, s.brass, box(.34, .14, 3.3, .04), { at: [x, .18, 1.55] })
  f.add(crate, s.brass, lathe([[0, 0], [.5, .05], [.5, .2], [0, .25]], 20), { at: [0, 5.05, 1.72], turn: [PI / 2, 0, 0] }).add(crate, s.iron, box(.9, 1, .4, .12), { at: [0, 4.5, 1.86] })
  const stamp = sign(['YUKON', 'do not open. I mean it.'], { wide: 760, high: 260, tone: '#3a1c10', font: '900 100px "Dela Gothic One", Impact, sans-serif', tilt: -.03 })
  stamp.scale.setScalar(1.35)
  stamp.position.set(0, 2.15, 1.68)
  crate.add(stamp)
  f.weld()

  // ------------------------------------------------------------ a small, loud public
  const shout = uniform(.25), folk = crowd(roll, shout)
  group.add(folk)
  // Birds that circle over the yard
  const wing = new PlaneGeometry(1, .34, 4, 1).rotateX(-PI / 2), feather = new MeshBasicNodeMaterial({ side: 2 }), count = 60
  const own = new InstancedBufferAttribute(new Float32Array(Array.from({ length: count * 4 }, () => roll())), 4)
  const q = instancedBufferAttribute<'vec4'>(own), turn = time.mul(q.x.mul(.16).add(.14)).add(q.y.mul(6.283)), wide2 = q.z.mul(40).add(16)
  const flap = time.mul(q.w.mul(5).add(7)).add(q.y.mul(40)).sin().mul(positionGeometry.x.abs()).mul(.75), heading = turn.negate()
  const local = vec3(positionGeometry.x.mul(heading.cos()).add(positionGeometry.z.mul(heading.sin())), flap, positionGeometry.z.mul(heading.cos()).sub(positionGeometry.x.mul(heading.sin())))
  feather.positionNode = local.mul(q.w.mul(.6).add(.8)).add(vec3(turn.cos().mul(wide2).add(q.y.sub(.3).mul(380)), q.z.mul(16).add(17).add(turn.mul(3).sin()), turn.sin().mul(wide2).mul(.7).sub(34))) as never
  feather.colorNode = ink('#3a2a2c') as never
  const birds = new InstancedMesh(wing, feather, count)
  birds.frustumCulled = false
  group.add(birds)
  // Dust in the light
  const mote = new PlaneGeometry(1, 1), haze = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
  const m = new InstancedBufferAttribute(new Float32Array(Array.from({ length: 500 * 4 }, () => roll())), 4), r = instancedBufferAttribute<'vec4'>(m)
  haze.positionNode = positionLocal.mul(r.w.mul(.05).add(.025)).add(vec3(r.x.mul(460).add(time.mul(1.2)).mod(460).sub(60), r.y.mul(15).add(time.mul(.4).add(r.z.mul(20)).sin()).add(.5), r.z.mul(46).sub(18))) as never
  haze.colorNode = vec4(ink('#ffe3ac').mul(1.5), smoothstep(.5, .1, uv().sub(.5).length()).mul(.55)) as never
  const motes = new InstancedMesh(mote, haze, 500)
  motes.frustumCulled = false
  motes.renderOrder = 6
  group.add(motes)

  let loud = .25
  return {
    group, crate, lidOfCrate,
    cheer(level) {
      loud = max(loud, level)
    },
    update(dt, t) {
      loud = max(.2, loud - dt * .35)
      shout.value = loud
      for (const [i, fan] of fans.entries()) fan.rotation.z += dt * (1.1 + sin(t * .4 + i) * .5)
      jib.rotation.y = .5 + sin(t * .09) * .35
    }
  }
}

/** Potatoes the size of a bootlace eyelet: one welded shape, a colour each, and they jump when it gets good. */
function crowd(roll: ReturnType<typeof dice>, shout: { value: number }) {
  const parts: [BufferGeometry, Matrix4, number][] = [
    [lump({ size: [.42, .54, .38], detail: 14, eyes: 3, seed: 3 }), matrix([0, .72, 0]), 0], [ball(.1, 10), matrix([-.14, .86, .33]), 1], [ball(.1, 10), matrix([.14, .86, .33]), 1], [ball(.05, 8), matrix([-.14, .86, .42]), 2], [ball(.05, 8), matrix([.14, .86, .42]), 2],
    [pill(.06, .5), matrix([-.5, 1.05, .05], [0, 0, .5]), 0], [pill(.06, .5), matrix([.5, 1.05, .05], [0, 0, -.5]), 0], [ball(.11, 10), matrix([-.66, 1.38, .05]), 3], [ball(.11, 10), matrix([.66, 1.38, .05]), 3],
    [box(.2, .2, .34, .06), matrix([-.16, .1, .05]), 3], [box(.2, .2, .34, .06), matrix([.16, .1, .05]), 3], [lathe([[.4, 0], [.56, -.04], [.56, 0], [.42, .05], [.3, .24], [0, .3]], 16), matrix([0, 1.12, 0], [-.1, 0, .05]), 3], [pill(.05, .16), matrix([0, .66, .36], [0, 0, 1.57]), 2]
  ]
  const kinds: number[] = []
  const body = fuse(parts.map(([g, m, kind]) => {
    const flat = g.index ? g.toNonIndexed() : g
    for (let i = 0; i < flat.attributes.position!.count; i++) kinds.push(kind)
    return [flat, m] as [BufferGeometry, Matrix4]
  }))
  body.setAttribute('kind', new BufferAttribute(new Float32Array(kinds), 1))
  const places: Matrix4[] = [], own: number[] = [], add = (x: number, z: number, side: number, turn: number) => {
    const k = roll(.85, 1.35)
    places.push(matrix([x, ground(x, z), z], [0, turn + roll(-.4, .4), 0], k))
    own.push(roll(), roll(), side, roll())
  }
  for (let i = 0; i < 46; i++) {
    const x = roll(-24, 24)
    add(x, 11.5 + roll(0, 3.4) + abs(x) * .05, x < 0 ? 0 : 1, PI)
  }
  for (let i = 0; i < 26; i++) add(roll(-20, 20), roll(-16.5, -12.5), roll() < .5 ? 0 : 1, 0)
  for (let i = 0; i < 20; i++) add(SPOTS.road + roll(-26, 26), 12 + roll(0, 3), roll() < .5 ? 0 : 1, PI)
  for (let i = 0; i < 30; i++) add(SPOTS.cliff + roll(-28, 28), 12 + roll(0, 3), roll() < .5 ? 0 : 1, PI)
  for (let i = 0; i < 60; i++) add(SPOTS.town + roll(-46, 46), roll(-31, -25), roll() < .5 ? 0 : 1, 0)
  const q = new InstancedBufferAttribute(new Float32Array(own), 4), o = instancedBufferAttribute<'vec4'>(q), kind = attribute<'float'>('kind')
  const m = new MeshStandardNodeMaterial({ roughness: .7 }), n = fbm(positionGeometry.mul(5), 2)
  const tan = mix(mix(ink('#c8975c'), ink('#a9614a'), smoothstep(.3, .34, o.x)), ink('#dcb063'), smoothstep(.66, .7, o.x)).mul(n.mul(.3).add(1)), coat = mix(ink('#e4412f'), ink('#2f7fd6'), o.z)
  m.colorNode = mix(mix(mix(tan, ink('#fff8ea'), smoothstep(.5, .6, kind)), ink('#20120c'), smoothstep(1.5, 1.6, kind)), coat, smoothstep(2.5, 2.6, kind)) as never
  const hop = time.mul(o.y.mul(3).add(7)).add(o.w.mul(20)).sin().max(0).mul(shout as never).mul(1.3), up = positionGeometry.y
  const sway = time.mul(3).add(o.w.mul(30)).sin().mul(.08)
  m.positionNode = positionLocal.add(vec3(sway.mul(up), (hop as never as ReturnType<typeof time.sin>).mul(1), 0)) as never
  const crowd = many(body, m, places)
  crowd.frustumCulled = false
  return crowd
}
