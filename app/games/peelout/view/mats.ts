import { AdditiveBlending, Color, DataTexture, DoubleSide, FrontSide, LinearFilter, LinearMipmapLinearFilter, MeshBasicNodeMaterial, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, RepeatWrapping, RGBAFormat, UnsignedByteType, Vector2, Vector4, type ColorRepresentation, type Material, type Node } from 'three/webgpu'
import { cameraPosition, float, floor, fract, mix, normalView, normalWorld, positionGeometry, positionViewDirection, positionWorld, smoothstep, texture, time, transformNormalToView, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import { relief } from '../../spud/materials'

type F = Node<'float'>
type V2 = Node<'vec2'>
type V3 = Node<'vec3'>
type V4 = Node<'vec4'>
/** Colours and amounts are parameters, not part of the shader: then blue enamel and red enamel are one shader, and there is far less to compile. */
const ink = (tone: ColorRepresentation) => uniform(new Color(tone)) as unknown as V3, num = (v: number) => uniform(v) as unknown as F
const f = (v: unknown) => v as F, v2 = (v: unknown) => v as V2, v3 = (v: unknown) => v as V3

/** Noise that repeats, baked once: clouds, fine clouds, cells and scratches. Reading it is far cheaper than making it per pixel, and it doesn't shimmer. */
function bake(size = 512) {
  const data = new Uint8Array(size * size * 4)
  let s = 7
  const roll = () => (s = s * 16807 % 2147483647) / 2147483647
  const fill = (channel: number, octaves: [x: number, y: number, much: number][]) => {
    const sum = new Float32Array(size * size)
    let all = 0
    for (const [nx, ny, much] of octaves) {
      const grid = Float32Array.from({ length: nx * ny }, roll)
      all += much
      for (let y = 0; y < size; y++) {
        const v = y / size * ny, j = Math.floor(v), q = v - j, fy = q * q * (3 - 2 * q), a = j * nx, b = (j + 1) % ny * nx
        for (let x = 0; x < size; x++) {
          const u = x / size * nx, i = Math.floor(u), p = u - i, fx = p * p * (3 - 2 * p), i2 = (i + 1) % nx
          sum[y * size + x]! += much * ((grid[a + i]! * (1 - fx) + grid[a + i2]! * fx) * (1 - fy) + (grid[b + i]! * (1 - fx) + grid[b + i2]! * fx) * fy)
        }
      }
    }
    for (let i = 0; i < sum.length; i++) data[i * 4 + channel] = Math.max(0, Math.min(255, ((sum[i]! / all - .5) * 1.7 + .5) * 255))
  }
  fill(0, [[4, 4, 1], [8, 8, .55], [16, 16, .3], [32, 32, .16], [64, 64, .08]])
  fill(1, [[32, 32, 1], [64, 64, .7], [128, 128, .5], [256, 256, .4]])
  fill(3, [[4, 256, 1], [8, 128, .8], [16, 256, .5], [2, 512, .6]])
  // Cells: how far the nearest point is
  const n = 14, points = Array.from({ length: n * n }, (): [number, number] => [roll(), roll()])
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size * n, v = y / size * n, i = Math.floor(u), j = Math.floor(v)
    let least = 9
    for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) {
      const [px, py] = points[(j + b + n) % n * n + (i + a + n) % n]!, dx = i + a + px - u, dy = j + b + py - v
      least = Math.min(least, dx * dx + dy * dy)
    }
    data[(y * size + x) * 4 + 2] = Math.min(255, Math.sqrt(least) * 230)
  }
  const t = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType)
  t.wrapS = t.wrapT = RepeatWrapping
  t.magFilter = LinearFilter
  t.minFilter = LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 8
  t.needsUpdate = true
  return t
}

/** Marks that fall over everything in the kitchen, whatever its shape: his gaze, the shadow of his hand, a shock. x, z, radius, strength. */
export const marks = () => ({ gaze: uniform(new Vector4(0, 0, 3, 0)), shade: uniform(new Vector4(0, 0, 2, 0)), shock: uniform(new Vector4(0, 0, 0, 0)), spill: uniform(new Vector4(0, 0, 0, 0)), heat: uniform(0),
  /** 1 for the camera of the TV, 0 for a player's own */
  seer: uniform(0).onRenderUpdate(({ camera }: { camera?: { userData: { all?: boolean } } | null }) => camera?.userData.all ? 1 : 0) })

export type Plane = 'xy' | 'xz' | 'zy'
export class Mats {
  readonly grit: DataTexture
  readonly marks: ReturnType<typeof marks>
  private made: Material[] = []
  private known = new Map<string, Material>()

  /** A room's own materials share the noise and the marks with the ones that stay. */
  constructor(private from?: Mats) {
    this.grit = from?.grit ?? bake()
    this.marks = from?.marks ?? marks()
  }
  /** One of each, however often you ask */
  once<T extends Material>(key: string, make: () => T) {
    if (!this.known.has(key)) this.known.set(key, make())
    return this.known.get(key) as T
  }
  private keep<T extends Material>(m: T) {
    this.made.push(m)
    return m
  }
  /** r clouds, g fine, b cells, a scratches along x */
  noise(p: unknown) { return texture(this.grit, v2(p) as never) as unknown as V4 }
  /** A place on a surface of any direction */
  private skew(scale: number) {
    const p = positionGeometry.mul(scale)
    return v2(p.xy.add(vec2(p.z.mul(.73), p.z.mul(-.61))))
  }
  private flat(plane: Plane) { return v2(plane === 'xy' ? positionGeometry.xy : plane === 'xz' ? positionGeometry.xz : positionGeometry.zy) }
  /** A tilt in the plane, as a normal for the screen */
  private tilt(plane: Plane, x: unknown, y: unknown) {
    const a = f(x), b = f(y), n = plane === 'xy' ? vec3(a, b, 1) : plane === 'xz' ? vec3(a, 1, b) : vec3(1, b, a)
    return transformNormalToView(n.normalize().mul(plane === 'zy' ? vec3(f(normalWorld.x.sign()), 1, 1) : vec3(1)) as never)
  }
  /** Darken, redden and ring: the marks of this moment */
  private finish<T extends MeshStandardNodeMaterial>(m: T, color: unknown, emissive?: unknown) {
    const { gaze, shade, shock } = this.marks, p = positionWorld.xz
    const far = (at: { xy: unknown }) => f(p.sub(at.xy as never).length())
    const g = gaze as unknown as V4, h = shade as unknown as V4, k = shock as unknown as V4
    const dark = smoothstep(h.z, h.z.mul(.45), far(h)).mul(h.w).oneMinus()
    m.colorNode = v3(color).mul(dark) as never
    const d = far(g), ring = smoothstep(.2, .02, d.sub(g.z).abs()).mul(.9), inside = smoothstep(g.z, g.z.mul(.2), d).mul(.1), wave = smoothstep(.55, 0, far(k).sub(k.z).abs()).mul(k.w)
    const up = smoothstep(.2, .7, normalWorld.y)
    let light = ink('#ff2a12').mul(ring.add(inside).mul(g.w).mul(up)).add(ink('#ffd9a0').mul(wave).mul(up))
    if (emissive) light = light.add(v3(emissive) as never) as never
    m.emissiveNode = light as never
    return this.keep(m)
  }

  /** Hand-made glazed tiles: every one a bit different in colour and lean, with wet, sharp highlights. */
  tiles(tones: ColorRepresentation[], { plane = 'xy' as Plane, size = [4, 4] as [number, number], gap = .05, grout = '#d8cdb8' as ColorRepresentation, lean = .035, rough = .1, brick = false, wet = 0 } = {}) {
    const m = new MeshStandardNodeMaterial(), p = this.flat(plane)
    const box = uniform(new Vector2(...size)) as unknown as V2, gaps = num(gap), leans = num(lean * 2)
    let q = v2(p.div(box))
    if (brick) q = v2(vec2(q.x.add(f(floor(q.y).mod(2)).mul(.5)), q.y))
    const cell = v2(floor(q)), at = v2(fract(q)), chance = this.noise(cell.mul(vec2(.1371, .2713))), other = this.noise(cell.mul(vec2(.2179, .0931)).add(.37))
    const edge = v2(at.sub(.5).abs().mul(-2).add(1).mul(box).mul(.5)), d = f(edge.x.min(edge.y)), body = f(smoothstep(gaps.mul(.5), gaps.mul(1.5), d))
    const cloud = this.noise(p.mul(.047)), fine = this.noise(p.mul(.21))
    let tone = v3(ink(tones[0]!))
    tones.slice(1).forEach((t, i) => {
      tone = v3(mix(tone, ink(t), smoothstep(0, .02, chance.r.sub(.5 + i * .09 + .03))))
    })
    // The glaze is thin on the edge and pools in the middle
    tone = v3(tone.mul(other.g.mul(.5).add(.72)).mul(smoothstep(0, .35, d).mul(.16).add(.86)).mul(cloud.r.mul(.3).add(.85)))
    const dull = ink(grout).mul(fine.r.mul(.5).add(.6))
    const bevel = f(smoothstep(gaps.mul(3.2), gaps, d)), sx = f(at.x.sub(.5).sign()), sy = f(at.y.sub(.5).sign()), nx = f(edge.x.lessThan(edge.y).select(1, 0))
    const wave = v2(this.noise(p.mul(.03)).rg.sub(.5))
    m.normalNode = this.tilt(plane,
      chance.g.sub(.5).mul(leans).add(wave.x.mul(.09)).add(bevel.mul(sx).mul(nx).mul(.55)),
      other.r.sub(.5).mul(leans).add(wave.y.mul(.09)).add(bevel.mul(sy).mul(nx.oneMinus()).mul(.55))) as never
    const puddle = wet ? f(smoothstep(.62 - wet * .3, .66 - wet * .3, cloud.r)) : f(float(0))
    m.roughnessNode = mix(mix(float(.85), num(rough).add(fine.g.mul(.12)).add(cloud.r.sub(.5).max(0).mul(.35)), body), float(.03), puddle) as never
    return this.finish(m, mix(dull, tone, body).mul(puddle.mul(-.25).add(1)))
  }
  /** Steel, copper, brass: brushed along x, with fingerprints and worn light edges. */
  steel(tone: ColorRepresentation = '#c9ced2', { rough = .2, brush = 1, stain = .3, side = false } = {}) {
    const m = new MeshStandardNodeMaterial({ metalness: 1, side: side ? DoubleSide : FrontSide }), a = this.noise(this.skew(.11)), b = this.noise(this.skew(.43))
    const stains = num(stain), smudge = f(smoothstep(.45, .8, a.r))
    m.roughnessNode = num(rough).add(smudge.mul(stains)).add(b.a.sub(.5).mul(num(.16 * brush))).clamp(.05, 1) as never
    m.normalNode = relief(f(b.a.mul(num(.004 * brush)).add(a.r.mul(.02)))) as never
    return this.finish(m, mix(ink(tone), ink(new Color(tone).multiplyScalar(.55).lerp(new Color('#6a4a2a'), .25)), smudge.mul(stains).mul(1.2)).mul(b.a.mul(.14).add(.93)))
  }
  /** The gold of the sticker. It shines a little by itself, so it is gold in every light and from every side. */
  gilt() {
    const m = new MeshPhysicalNodeMaterial({ metalness: .85, clearcoat: 1, clearcoatRoughness: .06 }), rim = f(normalView.dot(positionViewDirection).abs().oneMinus().pow(2))
    m.roughnessNode = float(.2) as never
    return this.finish(m, ink('#ffbe1e'), ink('#ffae0a').mul(rim.mul(.5).add(.3)))
  }
  /** Oiled staves. The grain runs along x or z; `board` is the width of one. */
  timber(tone: ColorRepresentation, { along = 'x' as 'x' | 'y' | 'z', board = 0, long = 14, gloss = .42, worn = .25 } = {}) {
    const m = new MeshStandardNodeMaterial(), g = positionGeometry
    const [u, w] = along === 'x' ? [g.x, g.z.add(g.y.mul(.6))] : along === 'z' ? [g.z, g.x.add(g.y.mul(.6))] : [g.y, g.x.add(g.z)]
    const plank = num(board || 1), length = num(long), row = board ? f(floor(f(w).div(plank))) : f(float(0)), shift = this.noise(vec2(row.mul(.137), .31)), part = board ? f(floor(f(u).div(length).add(shift.g.mul(5)))) : f(float(0)), chance = this.noise(vec2(row.mul(.211).add(part.mul(.377)), part.mul(.153)))
    const at = vec2(f(u).mul(.018).add(chance.r.mul(3)), f(w).mul(.13).add(chance.g.mul(7)))
    const flow = this.noise(at), grain = this.noise(vec2(f(u).mul(.03).add(chance.b), f(w).mul(.34))), rings = f(flow.r.mul(9).add(grain.g.mul(.5)).fract().sub(.5).abs().mul(2))
    let c = v3(mix(ink(new Color(tone).multiplyScalar(.5)), ink(new Color(tone).lerp(new Color('#ffd7a0'), .28)), rings.mul(.55).add(grain.a.mul(.45))).mul(chance.g.mul(.55).add(.72)))
    let seam = f(float(1))
    if (board) {
      const d = f(f(w).div(plank).fract().sub(.5).abs().mul(-2).add(1).mul(plank).mul(.5)), e = f(f(u).div(length).add(shift.g.mul(5)).fract().sub(.5).abs().mul(-2).add(1).mul(length).mul(.5))
      seam = f(smoothstep(.01, .05, d.min(e)))
      c = v3(c.mul(seam.mul(.6).add(.4)))
    }
    const spots = this.noise(vec2(f(u), f(w)).mul(.045)), use = f(smoothstep(.55, .75, spots.r)).mul(num(worn))
    m.roughnessNode = num(1 - gloss).add(rings.mul(-.1)).add(use.mul(.5)).add(grain.g.sub(.5).mul(.2)).clamp(.12, 1) as never
    m.normalNode = relief(f(rings.mul(.01).add(grain.a.mul(.012)).add(seam.mul(.03)))) as never
    return this.finish(m, mix(c, c.mul(1.25).add(.03), use))
  }
  /** Enamel, porcelain, plastic: smooth and wet, a little uneven. */
  gloss(tone: ColorRepresentation, { rough = .12, speck = 0, speckTone = '#3a2a22' as ColorRepresentation, band, side = false }: { rough?: number; speck?: number; speckTone?: ColorRepresentation; band?: [tone: ColorRepresentation, from: number, to: number]; side?: boolean } = {}) {
    const m = new MeshPhysicalNodeMaterial({ clearcoat: .7, clearcoatRoughness: .04, side: side ? DoubleSide : FrontSide }), a = this.noise(this.skew(.09)), b = this.noise(this.skew(.5))
    let c = v3(ink(tone).mul(a.r.mul(.24).add(.88)))
    if (speck) c = v3(mix(c, ink(speckTone), smoothstep(.16, .1, b.b).mul(num(speck))))
    if (band) c = v3(mix(c, ink(band[0]), smoothstep(num(band[1]), num(band[1] + .04), positionGeometry.y).mul(smoothstep(num(band[2]), num(band[2] - .04), positionGeometry.y))))
    m.roughnessNode = num(rough).add(a.g.mul(.14)) as never
    m.normalNode = relief(f(a.r.mul(.035))) as never
    return this.finish(m, c)
  }
  /** Woven cloth with stripes across `uv` */
  linen(tone: ColorRepresentation, { stripe, many = 6, side = true }: { stripe?: ColorRepresentation; many?: number; side?: boolean } = {}) {
    const m = new MeshPhysicalNodeMaterial({ roughness: .95, sheen: .6, sheenRoughness: .5, sheenColor: new Color(tone).lerp(new Color('#fff'), .5), side: side ? DoubleSide : FrontSide }), b = this.noise(this.skew(.6)), a = this.noise(this.skew(.07))
    let c = v3(ink(tone).mul(a.r.mul(.25).add(.86)).mul(b.g.mul(.2).add(.9)))
    if (stripe) {
      const s = uv().y.mul(num(many)).fract().sub(.5).abs()
      c = v3(mix(c, ink(stripe), smoothstep(.1, .08, s).mul(.9)))
    }
    m.normalNode = relief(f(b.g.mul(.02).add(a.r.mul(.12)))) as never
    return this.finish(m, c)
  }
  /** Thin glass: almost nothing, and bright on the rim */
  glass(tone: ColorRepresentation = '#cfeee8', { rough = .04, thick = .16, side = true } = {}) {
    const m = new MeshPhysicalNodeMaterial({ transparent: true, depthWrite: false, roughness: rough, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, side: side ? DoubleSide : FrontSide })
    const rim = f(normalView.dot(positionViewDirection).abs().oneMinus().pow(2.4))
    m.colorNode = ink(tone) as never
    m.opacityNode = rim.mul(.7).add(num(thick)) as never
    return this.keep(m)
  }
  /** Ice: deep and blue, cracked inside, frost on top, sparkling. `melt` is for the block with something in it. */
  ice({ clear = .25, tone = '#9fd8f0' as ColorRepresentation, see = false } = {}) {
    const m = new MeshPhysicalNodeMaterial({ clearcoat: 1, clearcoatRoughness: .08, transparent: see, depthWrite: true }), p = this.skew(.075), a = this.noise(p), b = this.noise(p.mul(3.1)), deep = this.noise(p.add(v2(positionViewDirection.xy).mul(.05)))
    const crack = f(smoothstep(.05, 0, deep.b.sub(a.r.mul(.25)).sub(.45).abs())), frost = f(smoothstep(num(clear + .25), num(clear + .55), a.r.add(b.g.mul(.25)))), rim = f(normalView.dot(positionViewDirection).abs().oneMinus().pow(2))
    const c = mix(mix(ink(new Color(tone).multiplyScalar(.45)), ink(tone), deep.r), ink('#f4fcff'), frost.mul(.85).add(crack.mul(.5)).clamp(0, 1))
    m.roughnessNode = mix(float(.05), float(.55), frost) as never
    m.normalNode = relief(f(a.r.mul(.12).add(frost.mul(b.g).mul(.03)))) as never
    if (see) m.opacityNode = frost.mul(.5).add(rim.mul(.6)).add(.32).add(crack.mul(.3)).clamp(0, .96) as never
    const spark = f(smoothstep(.93, 1, this.noise(p.mul(9)).g.mul(this.noise(p.mul(7).add(v2(positionViewDirection.xy).mul(.6))).g).mul(1.7)))
    return this.finish(m, c, ink(tone).mul(rim.mul(.2).add(.05)).add(spark.mul(1.2)))
  }
  /** Snow, flour, sugar: soft, bright and grainy */
  powder(tone: ColorRepresentation = '#fbf6ec', { sparkle = 0, shadow = '#b9c4d8' as ColorRepresentation } = {}) {
    const m = new MeshStandardNodeMaterial({ roughness: 1 }), a = this.noise(this.skew(.06)), b = this.noise(this.skew(.9))
    m.normalNode = relief(f(a.r.mul(.5).add(b.g.mul(.05)))) as never
    const spark = f(smoothstep(.9, 1, this.noise(this.skew(1.3)).g.mul(this.noise(this.skew(1.1).add(v2(positionViewDirection.xy).mul(.5))).g).mul(1.75)))
    return this.finish(m, mix(ink(shadow), ink(tone), a.r.mul(.5).add(.62).clamp(0, 1)), ink(tone).mul(.05).add(spark.mul(num(sparkle))))
  }
  /** Butter and cheese: waxy, soft light under the skin */
  butter(tone: ColorRepresentation = '#ffd65a', { melt = .3, holes = false } = {}) {
    const m = new MeshPhysicalNodeMaterial({ clearcoat: melt, clearcoatRoughness: .1 }), a = this.noise(this.skew(.1)), b = this.noise(this.skew(.5))
    const rim = f(normalView.dot(positionViewDirection).abs().oneMinus().pow(2)), hole = holes ? f(smoothstep(.34, .28, this.noise(this.skew(.055)).b)) : f(float(0))
    m.roughnessNode = num(.55 - melt * .4).add(a.r.mul(.25)) as never
    m.normalNode = relief(f(a.r.mul(.09).add(b.a.mul(.01)).sub(hole.mul(.12)))) as never
    return this.finish(m, mix(ink(tone), ink(new Color(tone).multiplyScalar(.55).lerp(new Color('#d07a10'), .4)), hole.mul(.75)).mul(a.r.mul(.16).add(.92)), ink(new Color(tone).lerp(new Color('#ff9a2a'), .5)).mul(rim.mul(.22).add(.07)))
  }
  /** Butter that has run out: a skin of gold over the glass */
  melted() {
    const m = new MeshPhysicalNodeMaterial({ clearcoat: .3, clearcoatRoughness: .05, roughness: .4, specularIntensity: .35 }), p = v2(positionWorld.xz), a = this.noise(p.mul(.05).add(time.mul(.01))), b = this.noise(p.mul(.11).sub(time.mul(.013)))
    const rim = f(normalView.dot(positionViewDirection).abs().oneMinus().pow(2))
    m.normalNode = relief(f(a.r.mul(.5).add(b.r.mul(.22)))) as never
    return this.finish(m, mix(ink('#6a3c00'), ink('#a06400'), smoothstep(.3, .62, a.r.mul(.7).add(b.r.mul(.4)))), ink('#ffc010').mul(rim.mul(.4).add(.22)))
  }
  /** Black glass over the hot plates; `cells` gives the light of each place. */
  hob(cells: (p: V2) => V3) {
    const m = new MeshPhysicalNodeMaterial({ clearcoat: 1, clearcoatRoughness: .02 }), a = this.noise(positionGeometry.xz.mul(.04)), b = this.noise(positionGeometry.xz.mul(.3))
    m.roughnessNode = float(.06).add(smoothstep(.5, .8, a.r).mul(.22)).add(b.g.mul(.05)) as never
    return this.finish(m, ink('#0b0c10').add(b.g.mul(.006)), cells(v2(positionGeometry.xz)))
  }
  /** Water in the sink: see-through near you, green far away, with suds on top */
  water({ tone = '#2f8f94' as ColorRepresentation, deep = '#0d4350' as ColorRepresentation, suds = .5, drain = [0, 0] as [number, number] } = {}) {
    const m = new MeshPhysicalNodeMaterial({ transparent: true, clearcoat: 1, clearcoatRoughness: .02, roughness: .06 }), p = v2(positionWorld.xz)
    const to = v2(p.sub(vec2(...drain))), d = f(to.length()), swirl = f(smoothstep(8, .5, d)), turn = f(time.mul(1.6).sub(d.mul(.55)).mul(swirl))
    const spun = v2(vec2(to.x.mul(turn.cos()).sub(to.y.mul(turn.sin())), to.x.mul(turn.sin()).add(to.y.mul(turn.cos()))).add(vec2(...drain)))
    const q = v2(mix(p, spun, swirl)), a = this.noise(q.mul(.06).add(vec2(time.mul(.012), time.mul(.007)))), b = this.noise(q.mul(.13).sub(vec2(time.mul(.02), time.mul(-.011))))
    const wave = f(a.r.add(b.r.mul(.5))), foam = f(smoothstep(.78 - suds * .3, .86 - suds * .3, a.r.mul(.7).add(b.r.mul(.45)).add(swirl.mul(swirl).mul(.22)))), cells = this.noise(q.mul(.42)), bubbles = f(smoothstep(.62, .2, cells.b))
    const rim = f(normalView.dot(positionViewDirection).abs().oneMinus().pow(3))
    m.normalNode = relief(f(wave.mul(.5).add(foam.mul(bubbles).mul(.14)))) as never
    m.roughnessNode = mix(float(.05), float(.5), foam) as never
    m.opacityNode = foam.mul(.9).max(rim.mul(.6).add(.55)).clamp(0, .97) as never
    return this.finish(m, mix(mix(ink(deep), ink(tone), wave.mul(.7)), mix(ink('#bfe0ea'), ink('#ffffff'), bubbles), foam), ink(tone).mul(.05))
  }
  /** Soup: thick, red and slowly boiling */
  liquidish(tone: ColorRepresentation, deep: ColorRepresentation) {
    const m = new MeshPhysicalNodeMaterial({ clearcoat: 1, clearcoatRoughness: .04, roughness: .2 }), p = v2(positionWorld.xz), a = this.noise(p.mul(.05).add(time.mul(.012))), b = this.noise(p.mul(.12).sub(time.mul(.02))), boil = this.noise(p.mul(.075).add(vec2(time.mul(.01), 0)))
    const bubble = f(smoothstep(.3, .0, boil.b.sub(f(time.mul(1.7).add(boil.r.mul(30)).sin()).mul(.14))))
    m.normalNode = relief(f(a.r.mul(.4).add(bubble.mul(.35)))) as never
    return this.finish(m, mix(mix(ink(deep), ink(tone), a.r.add(b.r.mul(.4)).mul(.85)), ink('#ffb04a'), smoothstep(.62, .72, b.r.mul(a.g.mul(.4).add(.8))).mul(.7)), ink(tone).mul(.12))
  }
  /** Suds you can stand on */
  foam(tone: ColorRepresentation = '#f4fbff') {
    const m = new MeshPhysicalNodeMaterial({ roughness: .8, clearcoat: .35, clearcoatRoughness: .3, sheen: 1, sheenRoughness: .6, sheenColor: new Color('#dff4ff') }), a = this.noise(this.skew(.17)), b = this.noise(this.skew(.4)), rim = f(normalView.dot(positionViewDirection).abs().oneMinus().pow(2))
    const film = vec3(f(rim.mul(7).add(a.r.mul(5)).sin()), f(rim.mul(7).add(a.r.mul(5)).add(2.1).sin()), f(rim.mul(7).add(a.r.mul(5)).add(4.2).sin())).mul(.05).add(.96) as never
    m.normalNode = relief(f(smoothstep(.7, .1, a.b).mul(.06).add(smoothstep(.7, .1, b.b).mul(.05)))) as never
    return this.finish(m, ink(tone).mul(film).mul(smoothstep(.0, .6, a.b).oneMinus().mul(.1).add(.92)), ink(tone).mul(.2))
  }
  /** One bubble: only its rim and two lights */
  bubble() {
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), n = normalView, rim = f(n.dot(positionViewDirection).abs().oneMinus()), t = f(rim.mul(9).add(positionGeometry.y.mul(2)).add(time.mul(.7)))
    const film = v3(vec3(t.sin(), t.add(2.1).sin(), t.add(4.2).sin()).mul(.35).add(.75))
    const spark = f(smoothstep(.965, .985, n.dot(vec3(-.45, .6, .66)))).add(f(smoothstep(.985, .993, n.dot(vec3(.4, -.45, .8)))).mul(.6))
    m.colorNode = film.add(spark.mul(3)) as never
    m.opacityNode = rim.pow(2.6).mul(.75).add(.05).add(spark) as never
    return this.keep(m)
  }
  /** Light itself. Above 1 it blooms. */
  glow(tone: ColorRepresentation, power = 3) {
    const m = new MeshBasicNodeMaterial()
    m.colorNode = ink(tone).mul(power) as never
    return this.keep(m)
  }
  /** A shaft of light or a gaze: thick at the start, thin at the end, with dust drifting through */
  shaft(tone: ColorRepresentation, much: unknown) {
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: false })
    const facing = f(normalView.dot(positionViewDirection).abs()), dust = this.noise(vec2(uv().x.mul(2).add(time.mul(.03)), uv().y.mul(1.4).sub(time.mul(.05))))
    m.colorNode = ink(tone).mul(dust.r.mul(.9).add(.5)) as never
    m.opacityNode = facing.pow(1.8).mul(smoothstep(0, .12, uv().y)).mul(smoothstep(1, .55, uv().y)).mul(f(much)).clamp(0, 1) as never
    return this.keep(m)
  }
  own<T extends Material>(m: T) { return this.keep(m) }
  /** Dress up a material of the kit so the marks fall on it too */
  plain(tone: ColorRepresentation, rough = .8, emissive = 0) {
    const m = new MeshStandardNodeMaterial()
    m.roughnessNode = float(rough).add(this.noise(this.skew(.3)).g.sub(.5).mul(.2)) as never
    return this.finish(m, ink(tone).mul(this.noise(this.skew(.1)).r.mul(.3).add(.85)), emissive ? ink(tone).mul(emissive) : undefined)
  }
  dispose() {
    for (const m of this.made) m.dispose()
    if (!this.from) this.grit.dispose()
  }
}
export const eyeFar = () => f(positionWorld.sub(cameraPosition).length())
export const white = vec4(1)
export type { F, V2, V3, V4 }
