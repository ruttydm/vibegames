import { Box3, BufferAttribute, BufferGeometry, Color, ConeGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Quaternion, Scene, Sphere, SphereGeometry, SpriteNodeMaterial, Vector3, type Node, type Texture, type WebGPURenderer } from 'three/webgpu'
import { attribute, cross, float, mix, mx_fractal_noise_float, mx_noise_float, mx_worley_noise_float, positionGeometry, positionView, positionWorld, smoothstep, texture, time, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl'
import { glow, ink, moved, skin, soil as loam } from '../spud/materials'
import { dice, lump, type Potato } from '../spud/potato'
import { grass, Puffs } from '../spud/world'
import type { Look } from '../spud/stage'
import { Crowd, type Extra } from './crowd'
import { SKIES, SKY } from './hill'
import { BEETLES, CELL, DEEP, LANDMARKS, RATE, SEAM, WIDE, ZONE, ZONES } from './rules'
import { HILL, type Furrow, type News } from './engine'
import { Field } from './field'
import { Harvester } from './harvester'
import { Bits, greening, hero, landmark, lantern, leaf, mesh, trinket, tube, worm } from './props'
import { near } from './ground'
import { CLANS } from './room'

type F = Node<'float'>
type V3 = Node<'vec3'>
/** How far a tunnel goes into the picture */
const BORE = 3.7
/** Where everyone walks, in the middle of a tunnel */
const LANE = -1.75
/** Soil beside the field: enough for a picture three and a half times as wide as it is high */
const MARGIN = 40
/** It gets dark this far from the field */
const DUSK = 16
/** Columns of soil that are drawn, or left out, together */
const SLICE = 72

/** The soil as a face you look at: layers, pebbles and roots, and tunnels that carve away from a picture of distances. */
function face(field: Field, wide: number, lid: (x: number) => number) {
  const cols = Math.round((wide + MARGIN * 2) * 6), rows = 250, g = new BufferGeometry(), at = new Float32Array((cols + 1) * (rows + 1) * 3), deep = new Float32Array((cols + 1) * (rows + 1)), slices: number[][] = []
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const n = j * (cols + 1) + i, x = i / cols * (wide + MARGIN * 2) - MARGIN, top = lid(Math.max(0, Math.min(wide, x))) + .12, y = top + (DEEP + 12 - top) * (j / rows) ** 1.12
    at.set([x, -y, 0], n * 3)
    deep[n] = y - top
    if (i < cols && j < rows) (slices[Math.floor(i / SLICE)] ??= []).push(n, n + cols + 1, n + 1, n + 1, n + cols + 1, n + cols + 2)
  }
  g.setAttribute('position', new BufferAttribute(at, 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(at.length).map((_, i) => i % 3 === 2 ? 1 : 0), 3))
  g.setAttribute('deep', new BufferAttribute(deep, 1))

  const zone = uniform(new Color(0, 0, 0)), seam = uniform(0), dusk = uniform(1)
  const p = positionGeometry as unknown as V3, q = vec3(p.xy, 0) as unknown as V3
  const look = (xy: Node<'vec2'>) => texture(field.texture, xy.mul(vec2(1 / wide, -1 / DEEP)))
  const noisy = (s: number, octaves = 3) => mx_fractal_noise_float(q.mul(s) as never, octaves, 2.1, .5, 1) as unknown as F
  /** Distance to the wall with crumbled edges: above 0 is open. Four looks make the grid disappear. */
  const wall = (xy: Node<'vec2'>) => {
    const e = CELL * .5, raw = look(xy.add(vec2(e, e)) as never).r.add(look(xy.add(vec2(-e, e)) as never).r).add(look(xy.add(vec2(e, -e)) as never).r).add(look(xy.add(vec2(-e, -e)) as never).r).mul(.25) as unknown as F
    const rough = noisy(.85).mul(.42).add(noisy(3.1, 2).mul(.12))
    return raw.add(rough.mul(smoothstep(2.4, .2, raw.abs()))) as unknown as F
  }
  /** Round like a pipe inside, a crumbling lip outside */
  const bore = (d: F) => {
    const k = d.div(1.75).clamp(0, 1).oneMinus()
    return k.mul(k).oneMinus().max(0).sqrt().mul(BORE).add(smoothstep(-.55, .1, d).mul(.16)) as unknown as F
  }
  const m = new MeshStandardNodeMaterial()
  const d = wall(p.xy as never)
  m.positionNode = moved(vec3(p.xy, bore(d).negate()) as never) as never
  // The same again for each pixel, with the small stuff on top.
  const down = varying(attribute('deep', 'float') as never) as unknown as F, inside = smoothstep(.02, .5, d), cut = smoothstep(-.7, 0, d).mul(smoothstep(.5, .05, d))
  const big = noisy(.16), mid = noisy(.55), crumb = noisy(2.6), fine = noisy(9, 2), cell = mx_worley_noise_float(q.mul(1.15).add(mid.mul(.4)) as never) as unknown as F, tiny = mx_worley_noise_float(q.mul(3.4) as never) as unknown as F
  const pebble = smoothstep(.27, .19, cell).mul(smoothstep(.0, .22, noisy(.42, 2))), grit = smoothstep(.2, .1, tiny).mul(smoothstep(-.1, .3, mid))
  // Layers: black mould under the grass, warm loam, red clay, then old dark earth.
  const layer = down.add(big.mul(3.4)).add(mid.mul(.9)), strata = (layer.mul(1.9).add(crumb.mul(.5)).sin() as unknown as F).mul(.5).add(.5)
  let tone = mix(ink('#2a1b14'), ink('#6b4a30'), smoothstep(1.3, 2.8, layer)) as unknown as V3
  tone = mix(tone, ink('#8f6a45'), smoothstep(4, 9, layer)) as never
  tone = mix(tone, ink('#7d4c3a'), smoothstep(12.5, 14, layer)) as never
  tone = mix(tone, ink('#4f3a3e'), smoothstep(21, 23.5, layer)) as never
  tone = mix(tone, ink('#2e2b3f'), smoothstep(30, 34, layer)) as never
  tone = tone.mul(strata.mul(.22).add(.86)).mul(crumb.mul(.55).add(1)).mul(fine.mul(.25).add(1)) as never
  const stone = mix(ink('#9c8f86'), ink('#6d6470'), smoothstep(8, 26, down)).mul(fine.mul(.3).add(1))
  tone = mix(tone, stone, pebble.max(grit.mul(.75)).mul(inside.mul(.6).oneMinus())) as never
  // Fine pale roots near the top
  const hair = smoothstep(.045, .0, mx_noise_float(vec3(p.x.mul(1.5).add(mid.mul(1.2)), p.y.mul(.32), 4.2) as never).abs()).mul(smoothstep(6.5, 1, down)).mul(inside.oneMinus())
  tone = mix(tone, ink('#c9ab7a'), hair.mul(.6)) as never
  // Fresh cuts are lighter, and the back of a tunnel is darker and scraped.
  const lip = smoothstep(-.5, -.12, d).mul(smoothstep(.22, -.02, d))
  tone = mix(tone, tone.mul(1.7).add(vec3(.1, .065, .035)), lip.mul(.85).add(cut.mul(.2)).clamp(0, 1)) as never
  const scrape = (p.x.mul(5).add(p.y.mul(7)).add(mid.mul(5)).sin() as unknown as F).mul(.5).add(.5)
  tone = mix(tone, tone.mul(vec3(.36, .33, .42)).mul(scrape.mul(.3).add(.85)), inside) as never
  // Act 5: the block that carries the machine
  const block = smoothstep(.15, -.15, p.x.sub(zone.r).abs().sub(ZONE.half)).mul(smoothstep(-.15, .15, down.sub(ZONE.top))).mul(smoothstep(.15, -.15, down.sub(ZONE.deep))).mul(zone.g)
  const hatch = smoothstep(.1, .3, (p.x.add(p.y).mul(1.9).add(time.mul(.8)).sin() as unknown as F)), rim = smoothstep(.45, .1, p.x.sub(zone.r).abs().sub(ZONE.half).abs()).max(smoothstep(.45, .1, down.sub(ZONE.deep).abs())).mul(zone.g).mul(smoothstep(ZONE.half + .5, ZONE.half, p.x.sub(zone.r).abs())).mul(smoothstep(ZONE.deep + .5, ZONE.deep, down))
  tone = mix(tone, ink('#ff9a3a'), block.mul(hatch.mul(.2).add(.1)).mul(inside.oneMinus())) as never
  const wet = look(p.xy as never).g as unknown as F
  tone = mix(tone, tone.mul(vec3(.45, .6, .8)), wet.mul(.7)) as never
  m.colorNode = tone.mul(mix(float(1), float(.45), smoothstep(-1, -DUSK, p.x).add(smoothstep(wide + 1, wide + DUSK, p.x)))) as never
  // A damp shine, more so in the deep
  m.roughnessNode = mix(float(.95), float(.5), smoothstep(.1, .5, mid).mul(smoothstep(8, 30, down)).mul(.7).add(pebble.mul(.5)).add(wet.mul(.6)).clamp(0, 1)) as never
  m.emissiveNode = ink('#ff8a2a').mul(rim.mul(.55).add(block.mul(.02))).add(ink('#ffb25a').mul(seam).mul(smoothstep(1.6, 0, p.x.sub(SEAM).abs())).mul(smoothstep(9, 3, p.y.add(28).abs())).mul(.8)).mul(dusk) as never
  const depth = bore(d).negate().add(crumb.mul(.06).mul(smoothstep(-.3, .3, mid).mul(.8).add(.2))).add(fine.mul(.016)).add(mid.mul(.1)).add(pebble.mul(.2).mul(inside.oneMinus())).add(grit.mul(.07)).add(strata.mul(.03)).add(scrape.mul(inside).mul(.08))
  // The normal comes from the same height for each pixel, not from the coarse mesh.
  const flat = positionView.sub(vec3(0, 0, 0)), rise = depth.sub(varying(bore(d).negate() as never) as unknown as F), here = flat.add(vec3(0, 0, rise)) as unknown as V3
  m.normalNode = cross(here.dFdx(), here.dFdy()).normalize() as never
  // In slices, so the soil beside the picture costs nothing. Tunnels go further back than the flat mesh knows.
  const soil = new Group(), tall = DEEP + 12
  slices.forEach((index, i) => {
    const part = new BufferGeometry(), from = i * SLICE / 6 - MARGIN, to = Math.min(cols, (i + 1) * SLICE) / 6 - MARGIN
    for (const key of ['position', 'normal', 'deep']) part.setAttribute(key, g.attributes[key]!)
    part.setIndex(index)
    part.boundingBox = new Box3(new Vector3(from, -tall, -BORE - 1), new Vector3(to, 3, 1))
    part.boundingSphere = part.boundingBox.getBoundingSphere(new Sphere())
    const o = new Mesh(part, m)
    o.castShadow = o.receiveShadow = true
    soil.add(o)
  })
  return { mesh: soil, zone, seam, inside, dusk }
}

/** Water in the pockets and through the tunnels, in one sheet */
function sheet(field: Field, wide: number) {
  const m = new MeshPhysicalNodeMaterial({ transparent: true, roughness: .05, clearcoat: 1, clearcoatRoughness: .02, depthWrite: false })
  const p = positionWorld as unknown as V3, t = time
  const look = (x: unknown, y: unknown) => texture(field.texture, vec2(x as never, y as never).mul(vec2(1 / wide, -1 / DEEP)))
  const wave = (p.x.mul(1.9).add(t.mul(2.6)).sin() as unknown as F).mul(.11).add((p.x.mul(3.7).sub(t.mul(3.4)).sin() as unknown as F).mul(.06))
  const n = mx_fractal_noise_float(vec3(p.x.mul(.9), p.y.mul(.9).add(t.mul(.25)), t.mul(.35)) as never, 3, 2, .5, 1) as unknown as F
  const e = .3, y = p.y.add(wave), a = look(p.x, y), water = a.g.add(look(p.x.add(e), y).g).add(look(p.x.sub(e), y).g).add(look(p.x, y.add(e)).g).add(look(p.x, y.sub(e)).g).div(5) as unknown as F
  const above = look(p.x, y.add(.75)).g as unknown as F, edge = a.r.add(n.mul(.25)) as unknown as F, body = smoothstep(.35, .6, water).mul(smoothstep(-.12, .14, edge)), surface = body.mul(smoothstep(.75, .25, above)), ring = smoothstep(.7, .05, edge).mul(body)
  const caustic = smoothstep(.16, .0, n.abs()).mul(.5)
  m.colorNode = mix(mix(ink('#0b4a86'), ink('#2fb4ee'), surface.mul(.7).add(ring.mul(.45)).add(caustic.mul(.5))), ink('#eafcff'), surface.pow(3).mul(.7)) as never
  m.emissiveNode = mix(ink('#0a3f7a'), ink('#58d0ff'), caustic.add(surface.mul(.5)).add(ring.mul(.4))).mul(.34) as never
  m.opacityNode = body.mul(.86) as never
  const g = new PlaneGeometry(wide, DEEP)
  g.translate(wide / 2, -DEEP / 2, -.75)
  const o = new Mesh(g, m)
  o.renderOrder = 2
  return o
}

/** A soft ball of light without a lamp */
function halo(tone: string, size: number, power: number) {
  const m = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: 2 }), r = uv().sub(.5).length().mul(2), own = uniform(power)
  m.colorNode = vec4(ink(tone).mul(own) as never, smoothstep(1, 0, r).pow(2.2)) as never
  m.depthTest = false
  const o = new Mesh(new PlaneGeometry(size, size), m)
  o.renderOrder = 4
  return Object.assign(o, { power: own })
}

interface Walker { x: number; y: number; z: number; yaw: number; phase: number; px: number; py: number; act: number }

export interface UnderOptions {
  /** Whose screen this is; -1 sees everything, for a scene on the TV */
  team: number
  reduced?: boolean
}
/** The private cut through the hill. */
export class Under {
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(26, 16 / 10, 1, 400)
  readonly sun = new DirectionalLight('#ffe9cc', 2.3)
  readonly look: Partial<Look> = { exposure: 1.12, rays: 0, blur: 0, contact: 1.5, bloom: .34, vignette: .5, saturation: 1.02, contrast: 1.08, shadows: '#e8e0ff', lights: '#fff2dc', grain: .02 }
  readonly heroes: Potato[] = []
  field: Field
  private soil: ReturnType<typeof face>
  private crowd = new Crowd(90)
  private puffs = new Puffs(260, new Vector3(-.3, .6, .8))
  private bits = new Bits(260, loam('#8a5230', { scale: 2 }))
  private drops = new Bits(160, new MeshPhysicalNodeMaterial({ color: '#4fc4f4', roughness: .05, clearcoat: 1, emissive: '#1a6a9a' }), new SphereGeometry(.5, 10, 8))
  private lamps: PointLight[] = []
  private lanterns: Group[] = []
  private green: { value: number }[] = []
  private walkers = new Map<number, Walker>()
  private things: { o: Group | Mesh; x: number; y: number; fall: number; v: number }[] = []
  private roots: { o: Group; drops: Mesh[]; bulb: Mesh; shown: number; halo: ReturnType<typeof halo> }[] = []
  private lumps: { o: Mesh; x: number; y: number; pocket: number; halo: ReturnType<typeof halo> }[] = []
  private rocks = new Map<number, Mesh>()
  private knots: { bulb: Mesh; halo: ReturnType<typeof halo>; tone: Color }[] = []
  private trail: InstancedMesh
  private trailAt = 0
  private path: [number, number][] = []
  private machine?: Harvester
  private spikes: Mesh[] = []
  private clock = 0
  private shake = 0
  /** Crumbs fall from the top edge: look up! */
  nudge = 0
  private eye = new Vector3()
  /** In the finale a laptop shows one half */
  half = -1
  /** The camera follows the hero across, when there is no second laptop to walk to */
  follow = false
  private shift = 0
  /** A story scene puts the heroes and its own people where it wants. */
  acting = false
  extras: Extra[] = []
  /** How far the machine has fallen in, 0 to 1 */
  fall = 0
  /** The seed potato that everybody comes from */
  private seed?: Group
  private seen: number[] = [0, 0]

  constructor(private f: Furrow, private options: UnderOptions) {
    const { ground } = f, { scene } = this, { team } = options, wide = ground.wide, lid = (x: number) => ground.lid(Math.max(0, Math.min(wide, x)))
    this.field = new Field(f, team)
    this.soil = face(this.field, wide, lid)
    scene.add(this.soil.mesh, sheet(this.field, wide), this.crowd, this.puffs, this.bits, this.drops)
    this.sky(wide, lid)
    this.lights(wide)
    for (const clan of [0, 1]) {
      const one = hero(clan), lamp = lantern()
      one.scale.setScalar(1.42)
      one.grip.add(lamp)
      lamp.position.set(.55, -.25, .35)
      this.heroes.push(one)
      this.lanterns.push(lamp)
      this.green.push(greening(one))
      scene.add(one)
    }
    this.decorate(wide, lid)
    const arrow = new ConeGeometry(.2, .5, 4).rotateZ(-Math.PI / 2)
    this.trail = new InstancedMesh(arrow, glow(team >= 0 ? CLANS[team]! : '#fff', 2.4), 96)
    this.trail.frustumCulled = false
    scene.add(this.trail)
    if (f.stage.act === 5) {
      this.machine = new Harvester()
      scene.add(this.machine)
      const iron = new MeshStandardNodeMaterial({ color: '#8a8f96', metalness: .9, roughness: .35 })
      for (let i = 0; i < 4; i++) {
        const spike = mesh(scene, new ConeGeometry(.75, 20, 12).rotateX(Math.PI), iron)
        spike.visible = false
        this.spikes.push(spike)
      }
    }
    if (team >= 0 && wide > WIDE) this.half = team
  }

  private sky(wide: number, lid: (x: number) => number) {
    const { scene } = this, back = new MeshBasicNodeMaterial({ fog: false }), v = uv().y
    // The same time of day as on the hill
    const { horizon, middle, top: high } = SKIES[SKY[this.f.stage.act]!]!
    back.colorNode = mix(mix(ink(horizon as string), ink(middle as string), smoothstep(.18, .5, v)), ink(high as string), smoothstep(.45, 1, v)) as never
    const plane = new Mesh(new PlaneGeometry(wide + 160, 54), back)
    plane.position.set(wide / 2, 15, -26)
    scene.add(plane)
    // The lip of turf on top, going back into the hill
    const turf = new PlaneGeometry(wide + MARGIN * 2, 14, (wide + MARGIN * 2) * 2, 14).rotateX(-Math.PI / 2), p = turf.attributes.position!
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + wide / 2, z = p.getZ(i) - 7
      p.setXYZ(i, x, -lid(x) - .05 - Math.max(0, -z - 4) * .12, z)
    }
    turf.computeVertexNormals()
    const open = texture(this.field.texture, vec2(positionWorld.x, lidNode(wide, lid).add(.6)).mul(vec2(1 / wide, 1 / DEEP)) as never).r as unknown as F
    const ground = loam('#4f5a26', { scale: 1.2 })
    ground.opacityNode = smoothstep(.7, .2, open.sub(smoothstep(-2.6, -4.4, positionWorld.z).mul(5))) as never
    ground.alphaTest = .5
    const top = new Mesh(turf, ground)
    top.receiveShadow = true
    scene.add(top)
    const press = (at: Node<'vec2'>) => smoothstep(-.3, .5, texture(this.field.texture, vec2(at.x, lidNode(wide, lid, at.x as never).add(.6)).mul(vec2(1 / wide, 1 / DEEP)) as never).r).mul(smoothstep(-4.5, -3, at.y)) as unknown as F
    const blades = (count: number, from: number, to: number, height: number) => grass({ count, height, seed: count, tone: '#4f8a2a', tip: '#c4e05a', press, place: (roll) => {
      const x = roll(-MARGIN, wide + MARGIN), z = roll(from, to)
      return [x, -lid(x) - .12 - Math.max(0, -z - 4) * .12, z]
    } })
    const long = wide + MARGIN * 2
    scene.add(blades(Math.round(long * 24), -.25, .12, 1), blades(Math.round(long * 56), -9, -.2, 1.15))
  }
  private lights(wide: number) {
    const { scene, sun } = this
    sun.position.set(wide / 2 - 30, 34, 60)
    sun.target.position.set(wide / 2, -20, 0)
    sun.castShadow = true
    sun.shadow.mapSize.set(3072, 3072)
    Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 30, bottom: -30, near: 5, far: 140 })
    sun.shadow.normalBias = .06
    sun.shadow.bias = -.0006
    sun.shadow.radius = 4
    scene.add(sun, sun.target, new HemisphereLight('#c3cdf0', '#6a4a3a', 1.15))
    for (const [tone, power, reach] of [['#ffd29a', 90, 19], ['#ffd29a', 0, 19], ['#ffb089', 40, 15], ['#ffd68a', 40, 15]] as const) {
      const lamp = new PointLight(tone, power, reach, 1.7)
      this.lamps.push(lamp)
      scene.add(lamp)
    }
  }
  private glints?: { texture: Texture; dispose: () => void }
  reflect(renderer: WebGPURenderer) {
    // A plain warm room: enough for eyes, water and brass to catch something.
    const box = new Scene(), gen = new PMREMGenerator(renderer), m = new MeshBasicNodeMaterial({ side: DoubleSide })
    m.colorNode = mix(ink('#2a1610'), ink('#ffe0b0'), smoothstep(.1, .9, positionGeometry.y.mul(.5).add(.5)).pow(2)) as never
    box.add(new Mesh(new SphereGeometry(5, 24, 16), m))
    this.glints?.dispose()
    this.glints = gen.fromScene(box, .03)
    this.scene.environment = this.glints.texture
    this.scene.environmentIntensity = .5
    box.traverse(o => (o as Mesh).geometry?.dispose())
    m.dispose()
    gen.dispose()
  }

  private decorate(wide: number, lid: (x: number) => number) {
    const { scene, f } = this, { ground } = f, roll = dice(wide + f.stage.act * 7 + 5), { team } = this.options
    const marks = wide === WIDE ? LANDMARKS.map(({ x }, i) => ({ x, i })) : [9, 30, 58, 86, 114, 135].map((x, i) => ({ x, i }))
    for (const { x, i } of marks) {
      const { above, below } = landmark(i)
      above.position.set(x, -lid(x) - .1, -4.6)
      below.position.set(x, -lid(x), .1)
      below.scale.z = .7
      scene.add(above, below)
      if (i !== 1 && i !== 5) this.things.push({ o: below, x, y: -1, fall: 0, v: 0 })
    }
    const taken: [number, number, number][] = [...ground.rocks.map(r => [r.x, r.y, r.r + 1.2] as [number, number, number]), ...ground.pockets.map(p => [p.x, p.y, p.r + 1.5] as [number, number, number]), ...ground.homes.map(([x, y]) => [x!, y!, 7] as [number, number, number]), ...f.knots.map(k => [k.x, k.y, 4] as [number, number, number])]
    const spot = (r: number, low = 4, high = 34) => {
      for (let i = 0; i < 40; i++) {
        const x = roll(2, wide - 2), y = lid(x) + roll(low, high)
        if (y > DEEP - 2 || taken.some(([a, b, c]) => (a - x) ** 2 + (b - y) ** 2 < (c + r) ** 2)) continue
        taken.push([x, y, r])
        return [x, y] as const
      }
    }
    const put = (o: Group | Mesh, at: readonly [number, number] | undefined, size: number, z = -.12) => {
      if (!at) return
      o.position.set(at[0], -at[1], z)
      o.scale.multiplyScalar(size)
      scene.add(o)
      this.things.push({ o, x: at[0], y: at[1], fall: 0, v: 0 })
    }
    const many = wide / WIDE
    for (let i = 0; i < 20 * many; i++) put(trinket([0, 1, 1, 2, 3, 4, 5, 0][i % 8]!, roll(1, 999)), spot(1.1), roll(.62, 1))
    for (let i = 0; i < 2 * many; i++) put(trinket(2, i), spot(2.4, 15, 32), roll(1.3, 1.8))
    for (let i = 0; i < 9 * many; i++) {
      const o = worm(roll(1, 99), roll(1.6, 3))
      o.rotation.z = roll(-.9, .9)
      put(o, spot(2.2, 3), roll(.7, 1), .02)
    }
    const pale = loam('#b8946a', { scale: 3 })
    for (let i = 0; i < 16 * many; i++) {
      const x = roll(-4, wide + 4), y = lid(x), s = roll(-1, 1), long = roll(3, 8)
      const o = mesh(scene, tube([[0, .4, 0], [s, -long * .3, .1], [s * 2.4, -long * .65, 0], [s * 1.8 + roll(-1, 1), -long, 0]], roll(.1, .24), .1, 26), pale, x, -y, -.02)
      this.things.push({ o, x, y: -1, fall: 0, v: 0 })
    }
    // Stones
    for (const [i, rock] of ground.rocks.entries()) {
      const o = mesh(scene, lump({ size: [1.06, .98, .8], seed: i + 2, lumps: .4, eyes: 0, detail: 40, pear: 0 }), loam(rock.hp ? '#a39a94' : '#8f8780', { scale: .8 }), rock.x, -rock.y, rock.hp ? -1.2 : -.9, [0, 0, roll(0, 6)], rock.r * 1.08)
      o.userData.rock = rock
      this.rocks.set(i, o)
    }
    // Compost: warm crumbs in a hollow
    for (const [i, pocket] of ground.pockets.entries()) {
      if (!pocket.compost) continue
      const o = mesh(scene, lump({ size: [1, .9, .7], seed: i, lumps: .7, eyes: 0, detail: 40 }), glow('#ff9a2a', 1.3, .5), pocket.x, -pocket.y, -1.6, undefined, pocket.r * .8), h = halo('#ffa030', pocket.r * 5.5, .5)
      h.position.set(pocket.x, -pocket.y, -.2)
      scene.add(h)
      this.lumps.push({ o, x: pocket.x, y: pocket.y, pocket: i, halo: h })
    }
    for (const pocket of ground.pockets) {
      if (pocket.compost) continue
      const h = halo('#2fa8ff', pocket.r * 5, .3)
      h.position.set(pocket.x, -pocket.y, -.4)
      scene.add(h)
      this.lumps.push({ o: new Mesh(), x: pocket.x, y: pocket.y, pocket: ground.pockets.indexOf(pocket), halo: h })
    }
    // The mother root of each clan. The other one only shows when you broke in.
    for (const clan of [0, 1]) {
      const [x, y] = ground.homes[clan]!, o = new Group(), tone = clan ? '#e8b84a' : '#c2543a', bulb = mesh(o, lump({ size: [1.5, 1.15, .9], seed: clan + 3, lumps: .28, eyes: 12, detail: 60 }), skin(tone, { scale: 1.2, glow: 2 }), 0, 0, 0)
      const pipe = skin(tone, { scale: 2, dirt: .8 })
      for (let i = 0; i < 9; i++) {
        const a = -1.35 + i / 8 * 2.7
        mesh(o, tube([[Math.sin(a) * 1, Math.cos(a) * .8, 0], [Math.sin(a) * 2.2, Math.cos(a) * 1.9 + .3, -.4], [Math.sin(a) * 3.3 + roll(-.3, .3), Math.cos(a) * 3 + .8, -.9], [Math.sin(a) * 4 + roll(-.4, .4), Math.cos(a) * 3.9 + 1.6, -1]], .2, .2, 22), pipe)
      }
      const sprout = leaf('#8ad048')
      for (const s of [-1, 0, 1]) mesh(o, new SphereGeometry(.3, 12, 8), sprout, s * .5, 1.25, .3, [0, 0, -s * .7], [.55, 1.5, .2])
      // Ten drops around it: what you have is what shines.
      const drops: Mesh[] = []
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * 1.08 + i / 9 * Math.PI * .84, g = new SphereGeometry(.36, 18, 14), p = g.attributes.position!
        for (let n = 0; n < p.count; n++) if (p.getY(n) > 0) {
          const k = 1 - p.getY(n) / .36
          p.setXYZ(n, p.getX(n) * (k * .6 + .4) * (p.getY(n) > .3 ? .5 : 1), p.getY(n) * 1.7, p.getZ(n) * (k * .6 + .4))
        }
        g.computeVertexNormals()
        drops.push(mesh(o, g, new MeshPhysicalNodeMaterial({ color: '#39b4f2', roughness: .05, clearcoat: 1, emissive: '#1c86d8', emissiveIntensity: .9 }), Math.cos(a) * 3.1, Math.sin(a) * 2.75, .9))
      }
      const h = halo(tone, 15, .22)
      h.position.set(x, -y, -.5)
      scene.add(h)
      o.position.set(x, -y + .2, -2)
      o.scale.setScalar(.92)
      scene.add(o)
      this.roots.push({ o, drops, bulb, shown: 0, halo: h })
      if (team >= 0 && clan !== team) o.visible = h.visible = false
    }
    // Act 4: the taproot, all the way down the middle
    if (f.knots.length) {
      const bark = skin('#c99a5a', { scale: .6, dirt: 1 }), middle = wide / 2
      mesh(scene, tube([[middle, 0, -2.2], [middle - .6, -9, -2.3], [middle + .5, -20, -2.4], [middle - .3, -32, -2.4], [middle, -44, -2.5]], 1.25, .35, 70), bark)
      for (const { x, y } of f.knots) if (x !== middle) mesh(scene, tube([[middle, -y + 5, -2.3], [(middle * 2 + x) / 3, -y + 2.4, -2.3], [x, -y, -2]], .62, .6, 30), bark)
      for (const { x, y } of f.knots) {
        const m = new MeshPhysicalNodeMaterial({ roughness: .2, clearcoat: 1, emissiveIntensity: 1.2, color: '#d8f0ff', emissive: '#7fd0ff' }), bulb = mesh(scene, lump({ size: [1.35, 1.3, 1.1], seed: x, lumps: .25, eyes: 4, detail: 40 }), m, x, -y, -2), h = halo('#9fd8ff', 9, .45)
        h.position.set(x, -y, -.6)
        scene.add(h)
        this.knots.push({ bulb, halo: h, tone: new Color('#7fd0ff') })
      }
    }
  }

  // ---------------------------------------------------------------- what happens

  /** Something happened in the engine. Only what this screen may know gets here. */
  tell(item: News) {
    const { team } = this.options, mine = item.team === team || team < 0, y = -item.y
    const here = this.field.knows(this.f.ground.at(item.x, item.y))
    if (item.type === 'pocket' && mine) this.drops.burst([item.x, y, -1], 26, { up: 9, out: 6, size: [.2, .55] })
    else if (item.type === 'drained' && mine) this.puffs.puff({ at: [item.x, y, -1], count: 5, tone: item.n ? '#e8a04a' : '#7fc8f0', size: [.4, 1.6] })
    else if (item.type === 'flood' && (mine || here)) {
      this.drops.burst([item.x, y, -1], 60, { up: 12, out: 11, size: [.2, .6] })
      this.shake = .5
    } else if (item.type === 'washed' && here) this.drops.burst([item.x, y, -1], 12, { up: 8, out: 6, size: [.15, .4] })
    else if ((item.type === 'bump' || item.type === 'push' || item.type === 'heave' || item.type === 'smash') && here) {
      this.bits.burst([item.x, y, -.6], item.type === 'bump' ? 16 : 34, { up: 9, out: 9, size: [.15, .5] })
      this.puffs.puff({ at: [item.x, y, -.4], count: 8, spread: 3, tone: '#c89a6c', size: [.5, 2.2], alpha: .6 })
      this.shake = item.type === 'bump' ? .25 : item.type === 'push' ? .35 : .9
    } else if (item.type === 'hit' && here && item.y > this.f.ground.lid(item.x) + 1) this.puffs.puff({ at: [item.x, y + .4, -.6], count: 2, spread: 1.5, size: [.2, .7], tone: '#ffe9c0', life: [.2, .4] })
    else if (item.type === 'fell' && here && item.n !== 4 && item.y > this.f.ground.lid(item.x) + 1) this.puffs.puff({ at: [item.x, y, -1], count: 5, spread: 1.5, size: [.3, 1.2], tone: '#e8d0a8' })
    else if (item.type === 'exit' && mine) {
      this.bits.burst([item.x, -this.f.ground.lid(item.x), -1], 30, { up: 10, out: 6, size: [.15, .5] })
      this.puffs.puff({ at: [item.x, -this.f.ground.lid(item.x), -1], count: 6, go: [0, 2, 0], tone: '#e8c088', size: [.5, 1.8] })
    } else if (item.type === 'spike') {
      this.shake = .8
      this.bits.burst([item.x, -this.f.ground.lid(item.x) - 1, -1], 24, { up: 8, out: 8, size: [.2, .6] })
    } else if (item.type === 'joined') {
      this.shake = .9
      this.bits.burst([item.x, -28, -1], 80, { up: 12, out: 14, size: [.2, .8] })
      this.puffs.puff({ at: [item.x, -28, 0], count: 22, spread: 6, tone: '#ffcf8a', size: [1, 5], life: [.8, 2.4] })
    } else if (item.type === 'grow' && mine) this.puffs.puff({ at: [item.x, y, -1], count: 3, size: [.3, .9], tone: '#d8f0a0', life: [.3, .6] })
    else if (item.type === 'honk') this.shake = .25
    else if (item.type === 'sinking') this.shake = 1.4
    if (['sprout', 'burst', 'geyser', 'compost', 'headlights', 'radiator'].includes(item.type) && !(item.type === 'burst' && mine)) this.nudge = 1
  }

  /** `part` is how far we are into the next tick; `me` is the hero as this player already sees it, ahead of the server. */
  update(dt: number, part: number, me?: { x: number; y: number; ahead: { x: number; y: number; r: number }[] }) {
    const { f, options: { team } } = this, { ground } = f, wide = ground.wide
    this.clock += dt
    const t = this.clock, near = (x: number, y: number) => this.field.knows(ground.at(x, y)) && (team < 0 || f.truce || ground.open(x, y)), met = (x: number, y: number) => near(x, y) && (team < 0 || f.truce || (ground.by[ground.at(x, y)]! & (1 << team)) > 0 || ground.seen[team]![ground.at(x, y)] === 1)
    this.field.update(dt, me?.ahead)
    const mix1 = (a: number, b: number) => a + (b - a) * part

    if (!this.acting) for (const clan of f.clans) {
      const o = this.heroes[clan.team]!, lead = clan.team === team && me, x = lead ? me.x : mix1(clan.px, clan.x), y = lead ? me.y : mix1(clan.py, clan.y), up = clan.state === 'up', gone = clan.state === 'dizzy'
      // Another clan's hero only shows close to your own people, and never through soil.
      const close = team < 0 || clan.team === team || f.truce || (met(clan.x, clan.y) && (Math.hypot(clan.x - f.clans[team]!.x, clan.y - f.clans[team]!.y) < 11 || f.units.some(u => u.team === team && u.state < HILL && Math.hypot(u.x - clan.x, u.y - clan.y) < 7)))
      o.visible = close && !(up && clan.team !== team && !f.truce) && !gone
      const vx = (x - o.position.x) / Math.max(dt, .001), speed = Math.hypot(vx, (-y - 1.75 - o.position.y) / Math.max(dt, .001))
      o.position.set(x, up ? -ground.lid(x) : -y - 1.75, up ? -2.4 : LANE)
      const yaw = Math.abs(clan.dx) > .25 ? Math.sign(clan.dx) * .95 : .2 * Math.sign(clan.dx || 1)
      o.rotation.y += (yaw - o.rotation.y) * (1 - Math.exp(-dt * 12))
      o.rotation.z += ((clan.digging && !up ? -clan.dx * Math.max(0, -clan.dy) * .35 : 0) - o.rotation.z) * (1 - Math.exp(-dt * 9))
      o.pose = clan.stun > 0 ? 'fall' : clan.digging ? 'push' : up ? 'cheer' : 'free'
      o.mood = clan.stun > 0 ? 'shock' : clan.digging ? 'angry' : clan.water === 0 ? 'sad' : 'brave'
      const moving = speed > 1.5 ? Math.min(3, speed / 5) : 0
      o.update(dt, { speed: clan.digging ? 2.6 : moving, turn: 0 })
      this.green[clan.team]!.value = clan.sun
      const lamp = this.lamps[clan.team]!
      lamp.position.set(x + clan.dx * 1.6, -y + .6, 1.9)
      lamp.intensity = o.visible && !up ? 70 + Math.sin(t * 13) * 2 + Math.sin(t * 7.7) * 3 : 0
      if (o.visible && clan.digging && Math.random() < dt * 34) {
        this.bits.burst([x + clan.dx * 1.9, -y - clan.dy * 1.9, LANE + .6], 2, { up: 4, out: 4, size: [.1, .36], life: 1.1 })
        if (Math.random() < .5) this.puffs.puff({ at: [x + clan.dx * 1.7, -y - clan.dy * 1.7, -.6], count: 1, spread: 1.2, size: [.25, 1.1], tone: '#b98a5c', alpha: .45, life: [.4, .9] })
      }
    }
    this.people(dt, part, met)
    this.belongings(dt, near)
    if (this.seed) {
      this.lamps[3]!.position.copy(this.seed.position).add(blendTo.set(0, 5, 7))
      this.lamps[3]!.intensity = 34
      this.lamps[2]!.intensity = 0
    }
    this.route(t)
    this.finale(t, part)

    if (this.nudge > 0) {
      // Something happens on the TV: crumbs rain from the top of this screen.
      this.nudge -= dt * 1.5
      const x = this.camera.position.x + (Math.random() - .5) * 66
      if (Math.random() < dt * 50) this.bits.burst([x, -ground.lid(Math.max(0, Math.min(wide, x))) + 2.5, .8], 2, { up: 1, out: 2, size: [.12, .4], life: 1.8 })
    }
    this.bits.update(dt, this.floor)
    this.drops.update(dt, this.floor)
    this.puffs.update(dt, this.camera)
  }
  /** What a falling crumb lands on: the floor of the tunnel it is in */
  private floor = (x: number, z: number, y: number) => {
    const { ground } = this.f
    if (z > 0 || x < 0 || x > ground.wide || -y < ground.lid(x)) return -1e9
    for (let d = -y; d < -y + 3; d += CELL) if (!ground.open(x, d)) return -d
    return -1e9
  }

  private people(dt: number, part: number, near: (x: number, y: number) => boolean) {
    const { f, crowd, options: { team } } = this, living = new Set<number>()
    crowd.begin()
    for (const unit of f.units) {
      if (unit.state === HILL || unit.team === BEETLES || unit.state === 3) continue
      if (team >= 0 && unit.team !== team && !f.truce && !(near(unit.x, unit.y) && (Math.hypot(unit.x - f.clans[team]!.x, unit.y - f.clans[team]!.y) < 11 || f.units.some(u => u.team === team && u.state < HILL && Math.hypot(u.x - unit.x, u.y - unit.y) < 7)))) continue
      living.add(unit.id)
      const x = unit.px + (unit.x - unit.px) * part, y = -(unit.py + (unit.y - unit.py) * part) - 1.45 + (unit.id % 5) * .1
      let w = this.walkers.get(unit.id)
      if (!w) this.walkers.set(unit.id, w = { x, y, z: LANE - .5 + (unit.id * 7 % 10) / 10 * 1.5, yaw: unit.dir, phase: unit.id, px: x, py: y, act: 0 })
      const speed = Math.hypot(x - w.x, y - w.y) / Math.max(dt, .001)
      w.px = w.x
      w.py = w.y
      w.x = x
      w.y = y
      w.phase += dt * (3 + speed * 1.25)
      w.yaw += (unit.dir * (speed > 1 ? 1.1 : .3) - w.yaw) * (1 - Math.exp(-dt * 10))
      const age = (f.tick - unit.born + part) / RATE, grown = Math.min(1, age * 3), pop = 1 + 1.7 * (grown - 1) ** 3 + .7 * (grown - 1) ** 2
      crowd.put({ x, y, z: w.z, yaw: w.yaw, size: 1.02 * (unit.big ? 1.3 : 1) * pop, phase: w.phase, move: Math.min(1.3, speed / 7), act: f.tick - unit.fights < 14 ? 1 : 0, kind: unit.kind, team: unit.team, hurt: Math.max(0, 1 - (f.tick - unit.hurt) / 6), seed: unit.id * .618 % 1, px: w.px, py: w.py })
    }
    for (const one of this.extras) crowd.put(one)
    crowd.end()
    for (const id of this.walkers.keys()) if (!living.has(id)) this.walkers.delete(id)
  }

  private belongings(dt: number, near: (x: number, y: number) => boolean) {
    const { f } = this, { ground } = f, { team } = this.options, t = this.clock
    for (const [clan, root] of this.roots.entries()) {
      const { water } = f.clans[clan]!, [x, y] = ground.homes[clan]!
      if (team >= 0 && clan !== team) root.o.visible = root.halo.visible = f.truce || near(x, y - 3.4) && Math.hypot(f.clans[team]!.x - x, f.clans[team]!.y - y) < 14
      const was = this.seen[clan]!
      if (water > was) root.shown = 1
      this.seen[clan] = water
      root.shown = Math.max(0, root.shown - dt * 2.2)
      const beat = 1 + Math.sin(t * 2.4) * .02 + Math.sin(root.shown * 9) * root.shown * .1
      root.bulb.scale.set(beat, 2 - beat, beat)
      root.halo.power.value = .09 + root.shown * .3 + Math.sin(t * 2.4) * .03
      root.drops.forEach((drop, i) => {
        const full = i < water, size = full ? 1 + (i === water - 1 ? root.shown * .9 : 0) + Math.sin(t * 2 + i) * .04 : .34
        drop.scale.setScalar(drop.scale.x + (size - drop.scale.x) * (1 - Math.exp(-dt * 10)))
        const m = drop.material as MeshPhysicalNodeMaterial
        m.emissiveIntensity = full ? .9 : .05
        m.color.set(full ? '#39b4f2' : '#16405c')
      })
      const lamp = this.lamps[2 + clan]!
      lamp.position.set(x, -y + 1.5, 3)
      lamp.intensity = root.o.visible ? 34 + root.shown * 45 : 0
    }
    for (const thing of this.lumps) {
      const pocket = ground.pockets[thing.pocket]!, k = pocket.left / pocket.full
      thing.o.scale.setScalar(Math.max(.001, pocket.r * .8 * k ** .5))
      thing.halo.visible = k > 0
      thing.halo.power.value = (pocket.compost ? .3 : .1) * (1 + Math.sin(t * 2 + thing.x) * .18) * k
    }
    // Dig next to a marble and it drops out of the wall.
    for (const thing of this.things) {
      if (!thing.fall) {
        const y = thing.y < 0 ? ground.lid(thing.x) + 2.4 : thing.y
        if (ground.soil[ground.at(thing.x, y)]! < 40 && near(thing.x, y)) thing.fall = .001
        else continue
      }
      thing.fall += dt
      if (thing.y < 0) {
        // Roots and posts shrink back instead.
        thing.o.scale.y = Math.max(.001, thing.o.scale.y - dt * 2)
        continue
      }
      thing.v -= 26 * dt
      const { position } = thing.o
      position.z += (LANE - position.z) * (1 - Math.exp(-dt * 5))
      position.y += thing.v * dt
      thing.o.rotation.z += dt * thing.v * .3
      const low = this.floor(position.x, -1, position.y)
      if (position.y < low + .5) {
        position.y = low + .5
        thing.v = Math.abs(thing.v) > 3 ? -thing.v * .35 : 0
      }
      if (thing.fall > 5) thing.o.scale.multiplyScalar(Math.exp(-dt * 3))
    }
    for (const [i, o] of this.rocks) {
      const rock = o.userData.rock as { hp?: number; r: number }
      if (!ground.rocks.includes(rock as never)) {
        o.visible = false
        this.rocks.delete(i)
      }
    }
    for (const [i, knot] of this.knots.entries()) {
      const now = f.knots[i]
      if (!now) continue
      const { owner, tap, by } = now, goal = owner < 0 ? '#7fd0ff' : CLANS[owner]!
      knot.tone.lerp(blend.set(goal), 1 - Math.exp(-dt * 6))
      const m = knot.bulb.material as MeshPhysicalNodeMaterial, beat = 1 + Math.sin(t * 3 + i) * .05 + tap / 40 * .35
      if (tap && by >= 0) m.emissive.copy(knot.tone).lerp(blend.set(CLANS[by]!), (Math.sin(t * 20) * .5 + .5) * tap / 40)
      else m.emissive.copy(knot.tone)
      m.color.copy(knot.tone).lerp(blend.set('#fff'), .4)
      knot.bulb.scale.setScalar(beat)
      knot.halo.power.value = .35 + tap / 40 * .5
    }
  }

  /** Small arrows run along the way that the next troop will take. */
  private route(t: number) {
    const { f, options: { team } } = this, { ground } = f
    if (team < 0 || !f.playing || f.stage.act === 4) {
      this.trail.count = 0
      return
    }
    if (t > this.trailAt) {
      this.trailAt = t + .25
      this.path = []
      const exit = f.stage.act === 5 ? undefined : f.route(team)
      if (exit) {
        let [x, y] = ground.homes[team]! as [number, number]
        y -= 1
        for (let i = 0; i < 140; i++) {
          const way = ground.way(exit.map, x, y)
          if (!way) break
          x += way[0] * .6
          y += way[1] * .6
          this.path.push([x, y])
        }
        this.path.push([exit.x, exit.y - 1.5], [exit.x, exit.y - 3])
      }
    }
    const { path, trail } = this, n = Math.min(64, Math.floor(path.length / 3)), m = new Matrix4(), q = new Quaternion(), z = new Vector3(0, 0, 1), size = new Vector3()
    for (let i = 0; i < n; i++) {
      const at = (i * 3 + t * 9) % Math.max(1, n * 3), a = path[Math.floor(at)]!, b = path[Math.min(path.length - 1, Math.floor(at) + 1)]!, k = at % 1, angle = Math.atan2(-(b[1] - a[1]), b[0] - a[0])
      m.compose(new Vector3(a[0] + (b[0] - a[0]) * k, -(a[1] + (b[1] - a[1]) * k) - 1.2, -.9), q.setFromAxisAngle(z, angle), size.setScalar(.8 + Math.sin(at * .5) * .15))
      trail.setMatrixAt(i, m)
    }
    // Every way out is one way: arrows stream up through it. What comes out walks by itself.
    let count = n
    for (const exit of f.exits) {
      if (exit.team !== team || count > 92) continue
      for (let i = 0; i < 3; i++) {
        const k = (t * .8 + i / 3) % 1
        m.compose(new Vector3(exit.x, -exit.y - .6 + k * 4.6, .3), q.setFromAxisAngle(z, Math.PI / 2), size.setScalar(1.9 * Math.sin(k * Math.PI)))
        trail.setMatrixAt(count++, m)
      }
    }
    trail.count = count
    trail.instanceMatrix.needsUpdate = true
  }

  private finale(t: number, part: number) {
    const { f } = this, { machine } = f
    if (!machine || !this.machine) return
    const { ground } = f, x = machine.x, rolling = f.playing && (f.tick - machine.moved) < 5.5 * RATE && f.step5 !== 'join'
    this.machine.position.set(x, -ground.lid(Math.max(0, Math.min(ground.wide, x))) - machine.sink * 1.5 - this.fall * 11, this.fall ? -3.4 + this.fall * 1.6 : -3.4)
    this.machine.rotation.z = -this.fall * .16
    this.machine.update(1 / 60, { roll: rolling ? 1 : .15, rage: machine.radiator > f.tick ? 1 : 0, night: 1 - this.fall, stalled: machine.stalled > f.tick, dead: this.fall })
    this.soil.zone.value.setRGB(ZONES[f.zone]!, f.playing && f.step5 === 'under' && !rolling ? 1 : f.step5 === 'under' ? .4 : 0, 0)
    this.soil.seam.value = f.joined ? 0 : .6 + Math.sin(t * 3) * .4
    for (const [i, spike] of this.spikes.entries()) {
      const now = machine.spikes[i]
      spike.visible = !!now
      if (!now) continue
      const k = f.tick + part - now.at, top = -ground.lid(now.x)
      const down = k < 0 ? -1.2 + Math.sin(t * 60) * .15 : k < 4 ? -1.2 - k / 4 * 15 : -16.2 + Math.max(0, k - 12) * 1.3
      spike.position.set(now.x, top + 10 + down, -1.6)
      if (k < 0 && Math.random() < .5) this.puffs.puff({ at: [now.x, top - .4, -.4], count: 1, spread: 1, size: [.3, 1.2], tone: '#ff8a5a', alpha: .6, life: [.3, .6] })
    }
    if (rolling && Math.random() < .5) this.bits.burst([x + (Math.random() - .5) * 20, -ground.lid(Math.max(0, x)) - 1, 0], 2, { up: 2, out: 2, size: [.15, .5] })
  }

  /** Lanterns for heroes that a scene placed */
  light(cast?: ({ x: number; y?: number; z?: number } | undefined)[]) {
    for (const i of [0, 1]) {
      const one = cast?.[i], lamp = this.lamps[i]!
      lamp.intensity = one ? 30 + Math.sin(this.clock * 9 + i) * 2 : 0
      if (one) lamp.position.set(one.x + (i ? -1.6 : 1.6), -(one.y ?? 28) + 2.6, 5)
    }
    // Nothing stands in front of an actor.
    const free = (x: number, y: number, r: number) => !cast?.some(one => one && near(x, y, one.x, (one.y ?? 28) - .8, 3.6 + r))
    for (const o of this.rocks.values()) o.visible = free(o.position.x, -o.position.y, (o.userData.rock as { r: number }).r)
    for (const { o, x, y } of this.things) o.visible = y < 3 || free(x, y, .8)
  }
  /** The ground gives way; `k` is how far into that moment we are. */
  cave(k: number, dt: number) {
    const go = Math.max(0, k - .3) / .7, was = this.fall
    this.fall = Math.min(1, go * go * 1.15)
    if (this.fall > was) this.quake(72, .5 + this.fall, dt)
  }
  /** Everything comes down. */
  quake(x: number, power: number, dt: number) {
    this.shake = Math.max(this.shake, Math.min(1.3, power))
    const y = -this.f.ground.lid(x) - 4
    if (Math.random() < dt * 60) this.bits.burst([x + (Math.random() - .5) * 26, y - Math.random() * 8, 0], 6, { up: 5, out: 9, size: [.2, 1], life: 2.6 })
    if (Math.random() < dt * 40) this.puffs.puff({ at: [x + (Math.random() - .5) * 26, y - 12 * this.fall, .5], count: 2, spread: 6, size: [1.5, 7], life: [.8, 2.2], tone: '#b98a5c', alpha: .6 })
  }
  /** The end of the story: two old roots and the one potato between them */
  reveal(x: number, y: number) {
    if (this.seed) return this.seed
    const o = this.seed = new Group(), roll = dice(8)
    mesh(o, lump({ size: [2.6, 1.9, 1.5], seed: 12, lumps: .55, eyes: 26, detail: 130 }), skin('#a07a58', { scale: 1.6, dirt: 1 }))
    for (const s of [-1, 1]) {
      const bark = skin(s < 0 ? '#c2543a' : '#e8b84a', { scale: 1.4, dirt: .7 })
      mesh(o, tube([[s * 1.6, .2, .3], [s * 4, 1.4, .5], [s * 7, .2, .2], [s * 11, 2.2, .4], [s * 16, 1.4, 0], [s * 24, 4, -.4]], .62, .75, 90), bark)
      for (let i = 0; i < 7; i++) {
        const from = roll(3, 14)
        mesh(o, tube([[s * from, 1, .3], [s * (from + roll(.5, 2)), roll(-2.4, 3.2), .6], [s * (from + roll(1, 4)), roll(-4, 4.6), .2]], .15, .1, 16), bark)
      }
    }
    const glowing = halo('#ffd48a', 17, .2)
    glowing.position.z = -.8
    o.add(glowing)
    o.position.set(x, -y, 1.1)
    this.scene.add(o)
    this.field.calm = { x, y, r: 14 }
    for (const one of this.lumps) if (Math.hypot(one.x - x, one.y - y) < 14) {
      one.halo.scale.setScalar(.001)
      one.o.visible = false
    }
    return o
  }

  /** Fit the field in the window. A little parallax from the pointer gives depth. */
  frame(dt: number, aspect: number, pointer: [number, number] = [0, 0]) {
    const { camera, f, options } = this, wide = f.ground.wide, span = WIDE + 1.5, tan = Math.tan(camera.fov * Math.PI / 360), far = Math.max(span / aspect, DEEP + 3.4) / 2 / tan
    let middle = wide / 2
    if (this.half >= 0) {
      const home = WIDE / 2 + this.half * WIDE, clan = f.clans[options.team]!
      const to = this.follow && f.stage.act === 5 ? Math.max(WIDE / 2, Math.min(wide - WIDE / 2, this.heroes[options.team]!.position.x)) : home
      if (!this.shift) this.shift = to
      this.shift += (to - this.shift) * (1 - Math.exp(-dt * 3.2))
      middle = this.shift
      void clan
    }
    this.shake = Math.max(0, this.shake - dt * 1.8)
    const s = options.reduced ? 0 : this.shake ** 2, t = this.clock * 37
    const high = far * tan, low = DEEP + .2
    this.eye.set(middle + pointer[0] * (options.reduced ? 0 : 1.6) + Math.sin(t) * s, -low + high + pointer[1] * (options.reduced ? 0 : 1) + Math.sin(t * 1.3) * s, far)
    camera.position.lerp(this.eye, dt ? 1 - Math.exp(-dt * 14) : 1)
    camera.lookAt(camera.position.x - pointer[0] * 1.1, camera.position.y - pointer[1] * .7, 0)
    this.sun.position.x = middle - 30
    this.sun.target.position.x = middle
  }
  /** The finale on the TV: both diggers and the wall between them, and then everything around the machine */
  watch(dt: number, aspect: number) {
    const { camera, f, options } = this, { ground: { wide } } = f, [a, b] = f.clans, joining = f.step5 === 'join', x = joining ? (a.x + b.x) / 2 : f.machine!.x
    const width = joining ? Math.max(64, Math.min((DEEP + 28) * aspect, Math.abs(a.x - b.x) + 26)) : 76, high = width / aspect
    const middle = Math.max(width / 2 - 8, Math.min(wide + 8 - width / 2, x)), y = Math.max(high / 2 - DEEP - 1.4, joining ? Math.min(-7 - high * .2, high * .2 - Math.max(a.y, b.y)) : 7.5 - high / 2)
    const k = dt && this.pan ? 1 - Math.exp(-dt * 2.2) : 1, pan = this.pan ??= { x: middle, y, width }
    pan.x += (middle - pan.x) * k
    pan.y += (y - pan.y) * k
    pan.width += (width - pan.width) * k
    this.shake = Math.max(0, this.shake - dt * 1.8)
    const s = options.reduced ? 0 : this.shake ** 2, t = this.clock * 37, far = pan.width / 2 / Math.tan(camera.fov * Math.PI / 360) / aspect
    camera.position.set(pan.x + Math.sin(this.clock * .21) * 2 + Math.sin(t) * s, pan.y + 3 + Math.sin(t * 1.3) * s, far)
    camera.lookAt(pan.x, pan.y, 0)
    this.sun.position.x = pan.x - 30
    this.sun.target.position.x = pan.x
  }
  private pan?: { x: number; y: number; width: number }
  /** From a place on the screen (-1 to 1) to a place in the soil */
  where(nx: number, ny: number): [number, number] {
    const v = new Vector3(nx, ny, .5).unproject(this.camera).sub(this.camera.position).normalize(), k = (LANE - this.camera.position.z) / v.z
    return [this.camera.position.x + v.x * k, -(this.camera.position.y + v.y * k)]
  }
  at(x: number, y: number): [number, number] {
    const v = new Vector3(x, -y, LANE).project(this.camera)
    return [v.x, v.y]
  }
  dispose() {
    this.field.dispose()
    this.glints?.dispose()
    this.sun.dispose()
    for (const one of this.heroes) one.dispose()
    this.scene.traverse((o) => {
      const { geometry, material } = o as Mesh
      geometry?.dispose()
      for (const m of [material].flat()) m?.dispose?.()
    })
  }
}
const blend = new Color(), blendTo = new Vector3()

/** The lid as a formula for the shader: a small table, read with a straight line between. */
function lidNode(wide: number, lid: (x: number) => number, x: F = positionWorld.x as unknown as F) {
  const at = x.div(wide).clamp(0, 1), u = at.sub(.5).mul(2), q = u.mul(u)
  void lid
  if (wide === WIDE) return q.mul(q.mul(-.6).add(1.6)).mul(7.5).add(4.5) as unknown as F
  const v = u.abs().mul(-2).add(1), s = v.mul(v).oneMinus()
  return s.mul(s).mul(1.4).add(7) as unknown as F
}
