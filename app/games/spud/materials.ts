import { Color, MeshPhysicalNodeMaterial, MeshSSSNodeMaterial, MeshStandardNodeMaterial, DoubleSide, type ColorRepresentation, type Node, type NodeBuilder, Vector3 } from 'three/webgpu'
import { cross, dot, float, Fn, mix, mx_fractal_noise_float, mx_noise_float, mx_worley_noise_float, normalView, positionGeometry, positionPrevious, positionView, sign, smoothstep, time, uniform, vec2, vec3 } from 'three/tsl'

/** Any kind of colour as a shader colour. Not a constant: then a red and a blue pot share one shader, and a scene starts many times sooner. */
export const ink = (tone: ColorRepresentation) => uniform(new Color(tone))
/** The same for a number that differs from one material to the next */
export const num = (n: number) => uniform(n) as unknown as Node<'float'>

type F = Node<'float'>
type V3 = Node<'vec3'>
/** A `positionNode` for shapes that bend or move in the shader. `before` is where the point was a frame ago; without it, motion blur and anti-aliasing would think it flew in from its unbent place. */
export const moved = (to: V3, before: V3 = to) => Fn((_: unknown, builder: NodeBuilder) => {
  const at = vec3(to).toVar()
  if ((builder as unknown as { needsPreviousData: () => boolean }).needsPreviousData()) positionPrevious.assign(before === to ? at : before)
  return at
})() as unknown as V3
/** Detail sits on the undeformed shape, so it doesn't swim when a potato squashes. */
const at = (scale: number | V3) => positionGeometry.mul(typeof scale === 'number' ? num(scale) as never : scale as never) as unknown as V3
const fbm = (p: V3, octaves = 3) => mx_fractal_noise_float(p, octaves, 2, .5, 1) as unknown as F
const noise = (p: V3) => mx_noise_float(p) as unknown as F

/** A normal from a height in world units, with no texture or UVs needed. */
export function relief(height: F, strength = 1) {
  const dx = positionView.dFdx(), dy = positionView.dFdy()
  const r1 = cross(dy, normalView), r2 = cross(normalView, dx), det = dot(dx, r1)
  const grad = sign(det).mul(height.dFdx().mul(r1).add(height.dFdy().mul(r2))).mul(strength)
  return det.abs().mul(normalView).sub(grad).normalize() as unknown as V3
}
/** 1 on bevels and corners, 0 on flat parts. Round your edges, or there is nothing to catch. */
const edges = (from = 3, to = 14) => smoothstep(from, to, normalView.fwidth().length().div(positionView.fwidth().length().max(1e-5))) as unknown as F

/** The mouth is drawn in the skin, so it can morph. `smile` -1 to 1, `open` 0 to 1, `wide` around 1. */
export interface Mouth { smile: { value: number }; open: { value: number }; wide: { value: number } }

/**
 * Potato skin: russet blotches, lenticels, earth in the folds and light that glows through thin edges.
 * With `face`, `mouth` morphs and `at` is the height of the mouth on the geometry.
 */
export function skin(tone: ColorRepresentation, { face, scale: size = 1, dirt = .5, glow = 1 }: { face?: { y: number }; scale?: number; dirt?: number; glow?: number } = {}) {
  const m = new MeshSSSNodeMaterial({ roughness: .58 })
  const base = new Color(tone), scale = num(size), p = at(scale as never)
  const blotch = fbm(p.mul(2.1), 3), fine = fbm(p.mul(13), 2), grain = noise(p.mul(64))
  // Lenticels: small raised corky dots
  const cell = mx_worley_noise_float(p.mul(9)) as unknown as F
  const dots = smoothstep(.2, .08, cell).mul(smoothstep(-.15, .25, noise(p.mul(3.3)))) as unknown as F
  const net = smoothstep(.05, 0, fbm(p.mul(7).add(blotch.mul(1.6)), 2).abs()).mul(smoothstep(.45, .1, positionGeometry.z)).mul(smoothstep(0, .4, blotch)) as unknown as F
  const dark = ink(base.clone().multiplyScalar(.52).lerp(new Color('#5a2a16'), .25)), light = ink(base.clone().lerp(new Color('#ffdc9a'), .32))
  let tint = mix(ink(base), light, smoothstep(-.1, .5, blotch).mul(.75)) as unknown as V3
  tint = mix(tint, dark, smoothstep(.05, .55, blotch.negate()).mul(.55).add(net.mul(.28))) as never
  tint = tint.mul(fine.mul(.22).add(1)) as never
  tint = mix(tint, dark, dots.mul(.6)) as never
  const soil = smoothstep(.1, .55, fbm(p.mul(1.4).add(7), 3).add(p.y.mul(-.22))).mul(num(dirt)) as unknown as F
  tint = mix(tint, ink('#4a2a1a'), soil.mul(.55)) as never
  let height = fine.mul(.0062).add(dots.mul(.007)).add(grain.mul(.0016)).add(net.mul(.0045)).div(scale) as unknown as F
  let rough = mix(float(.56), float(.9), soil).sub(blotch.mul(.1)) as unknown as F
  let mouth: Mouth | undefined
  if (face) {
    const smile = uniform(.5), open = uniform(0), wide = uniform(1)
    mouth = { smile, open, wide } as Mouth
    const q = positionGeometry, x = q.x.div(wide.mul(.27)), y = q.y.sub(face.y)
    const span = x.mul(x).oneMinus().max(0), bend = x.mul(x).sub(.45).mul(smile).mul(.13)
    const half = span.sqrt().mul(open.mul(.2).add(.013))
    const d = y.sub(bend).add(open.mul(.03)).abs().sub(half)
    const front = smoothstep(.1, .3, q.z), inside = smoothstep(.006, -.006, d).mul(smoothstep(1, .97, x.abs())).mul(front) as unknown as F
    const lip = smoothstep(.055, 0, d.abs()).mul(smoothstep(1.25, .9, x.abs())).mul(front) as unknown as F
    const low = y.sub(bend).add(open.mul(.03)).div(half.max(.001))
    const tongue = smoothstep(-.1, -.35, low.add(x.mul(x).mul(.5))).mul(smoothstep(.2, .5, open)), teeth = smoothstep(.52, .6, low).mul(smoothstep(.25, .45, open)).mul(smoothstep(.86, .8, x.abs()))
    const hole = mix(mix(ink('#2a0a0c'), ink('#d4515c'), tongue), ink('#fff4dc'), teeth)
    tint = mix(mix(tint, dark, lip.mul(.4)), hole, inside) as never
    height = height.mul(inside.oneMinus()).add(smoothstep(.06, 0, d).mul(-.03).mul(front)).add(lip.mul(.014)) as never
    rough = mix(rough, float(.3), inside) as never
    // Cheeks warm up with a smile
    const cheek = smoothstep(.2, .02, vec2(q.x.abs().sub(.4), q.y.sub(face.y.valueOf() + .12)).length()).mul(front)
    tint = mix(tint, tint.mul(vec3(1.25, .72, .62)), cheek.mul(smile.max(0).mul(.55).add(.2))) as never
  }
  m.colorNode = tint as never
  m.roughnessNode = rough as never
  m.normalNode = relief(height) as never
  m.sheen = .3
  m.sheenRoughness = .45
  m.sheenColor = new Color(tone).lerp(new Color('#ffd9a0'), .6)
  m.thicknessColorNode = ink(new Color(tone).lerp(new Color('#ff7a3a'), .35)).mul(num(.3 * glow)) as never
  m.thicknessDistortionNode = float(.35) as never
  m.thicknessAmbientNode = float(.06) as never
  m.thicknessAttenuationNode = float(.55) as never
  m.thicknessPowerNode = float(3) as never
  m.thicknessScaleNode = float(1.6) as never
  return Object.assign(m, { mouth })
}

/** Enamel paint on metal, chipped down to steel at the edges. */
export function paint(tone: ColorRepresentation, { wear: worn = .6, scale: size = 1, rough = .34 } = {}) {
  const m = new MeshPhysicalNodeMaterial({ clearcoat: .5, clearcoatRoughness: .25 })
  const scale = num(size), wear = num(worn + .35), p = at(scale as never), patch = fbm(p.mul(3.2), 3), fine = fbm(p.mul(17), 2)
  const chip = smoothstep(.42, .5, edges().mul(.75).add(patch.mul(.5)).add(fine.mul(.25)).mul(wear)) as unknown as F
  const rim = smoothstep(.34, .44, edges().mul(.75).add(patch.mul(.5)).add(fine.mul(.25)).mul(wear)).sub(chip).max(0)
  const dust = smoothstep(-.05, .5, patch.add(normalView.y.mul(.25)))
  m.colorNode = mix(mix(ink(tone).mul(patch.mul(.16).add(1)), ink(new Color(tone).lerp(new Color('#d9b98c'), .35)), dust.mul(.3)).mul(rim.mul(.45).oneMinus()), ink('#a9a39a'), chip) as never
  m.metalnessNode = mix(float(.05), float(.95), chip) as never
  m.roughnessNode = mix(num(rough).add(dust.mul(.22)).add(fine.mul(.06)), float(.42), chip) as never
  m.normalNode = relief(chip.mul(-.006).add(fine.mul(.0016)).div(scale) as never) as never
  return m
}
/** Brass, iron, steel: brushed, stained in the hollows, polished at the edges. */
export function metal(tone: ColorRepresentation = '#d9a441', { rough = .32, age = .5, scale: size = 1 } = {}) {
  const m = new MeshStandardNodeMaterial({ metalness: 1 })
  const scale = num(size), p = at(scale as never), stain = fbm(p.mul(2.6), 3), brush = noise(p.mul(vec3(6, 90, 6) as never) as never)
  const old = smoothstep(-.1, .55, stain).mul(num(age)), worn = edges()
  m.colorNode = mix(mix(ink(tone), ink(new Color(tone).multiplyScalar(.32).lerp(new Color('#4a3a22'), .35)), old), ink(new Color(tone).lerp(new Color('#ffffff'), .35)), worn.mul(.55)) as never
  m.metalnessNode = mix(float(1), float(.7), old) as never
  m.roughnessNode = num(rough).add(old.mul(.35)).add(brush.mul(.07)).sub(worn.mul(.1)).clamp(.12, 1) as never
  m.normalNode = relief(brush.mul(.0007).add(stain.mul(.004)).div(scale) as never) as never
  return m
}
/** Planks and handles. The grain runs along `axis`. */
export function wood(tone: ColorRepresentation = '#a5683a', { axis = 'x' as 'x' | 'y' | 'z', scale: size = 1, gloss = .25 } = {}) {
  const m = new MeshPhysicalNodeMaterial({ clearcoat: gloss, clearcoatRoughness: .45 })
  const scale = num(size), long = uniform({ x: new Vector3(.55, 5, 5), y: new Vector3(5, .55, 5), z: new Vector3(5, 5, .55) }[axis])
  const p = at(scale as never).mul(long as never) as unknown as V3
  const flow = fbm(p.mul(.55), 2), rings = p.y.add(p.z).add(flow.mul(1.1)).mul(3.1).sin().mul(.5).add(.5) as unknown as F, pore = noise(p.mul(vec3(7)) as never), worn = edges()
  m.colorNode = mix(mix(ink(new Color(tone).multiplyScalar(.5)), ink(new Color(tone).lerp(new Color('#ffd9a0'), .16)), rings.mul(.75).add(.2)).mul(pore.mul(.18).add(1)), ink(new Color(tone).lerp(new Color('#ffe2b0'), .5)), worn.mul(.5)) as never
  m.roughnessNode = float(.62).sub(rings.mul(.14)).add(pore.mul(.08)) as never
  m.normalNode = relief(rings.mul(.004).add(pore.mul(.0022)).div(scale) as never) as never
  return m
}
/** Cloth, rope, felt: soft edges and a weave. */
export function cloth(tone: ColorRepresentation, { weave = 150 } = {}) {
  const m = new MeshPhysicalNodeMaterial({ roughness: .92, sheen: 1, sheenRoughness: .4, sheenColor: new Color(tone).lerp(new Color('#fff'), .35), side: DoubleSide })
  const p = at(weave), threads = p.x.add(p.y).sin().mul(p.y.sub(p.z).sin()) as unknown as F
  m.colorNode = ink(tone).mul(fbm(at(5), 2).mul(.3).add(threads.mul(.1)).add(.97)) as never
  m.normalNode = relief(threads.mul(.0016)) as never
  return m
}
/** Loam with crumbs and pebbles, in world units: set `scale` to your scene's size. `wet` 0 to 1. */
export function soil(tone: ColorRepresentation = '#74452b', { scale: size = 1, wet: damp = 0 } = {}) {
  const m = new MeshStandardNodeMaterial()
  const scale = num(size), wet = num(damp), p = at(scale as never), big = fbm(p.mul(.8), 3), crumb = fbm(p.mul(6), 3), cell = mx_worley_noise_float(p.mul(3.4)) as unknown as F
  const stone = smoothstep(.24, .16, cell).mul(smoothstep(.1, .3, noise(p.mul(1.7)))) as unknown as F
  m.colorNode = mix(mix(ink(new Color(tone).multiplyScalar(.5)), ink(new Color(tone).lerp(new Color('#d79a62'), .28)), crumb.mul(.8).add(big.mul(.5)).add(.5)), ink('#a8988a'), stone).mul(wet.mul(-.4).add(1)) as never
  m.roughnessNode = mix(float(.97), float(.35), smoothstep(.1, .5, big).mul(wet)) as never
  m.normalNode = relief(crumb.mul(.085).add(stone.mul(.06)).add(big.mul(.05)).div(scale) as never) as never
  return m
}
/** Glazed tiles, cups, enamel pans */
export const glaze = (tone: ColorRepresentation) => {
  const m = new MeshPhysicalNodeMaterial({ clearcoat: 1, clearcoatRoughness: .06 })
  const n = fbm(at(2), 2)
  m.colorNode = ink(tone).mul(n.mul(.12).add(1)) as never
  m.roughnessNode = float(.28).add(n.mul(.08)) as never
  m.normalNode = relief(n.mul(.008)) as never
  return m
}
/** Something that gives light: above 1 it blooms. `flicker` for fire. */
export function glow(tone: ColorRepresentation, power = 4, flicker = 0) {
  const m = new MeshStandardNodeMaterial({ color: '#000', roughness: 1 })
  const beat = flicker ? noise(vec3(time.mul(7), positionGeometry.x, positionGeometry.y) as never).mul(num(flicker)).add(1) : float(1)
  m.emissiveNode = ink(tone).mul(num(power)).mul(beat) as never
  return m
}
/** Still water, oil or soup; ripples by itself. */
export function liquid(tone: ColorRepresentation, { deep = '#0a3a52' as ColorRepresentation, scale = 1, speed = 1, emissive = 0 } = {}) {
  const m = new MeshPhysicalNodeMaterial({ roughness: .06, transmission: 0, clearcoat: 1, clearcoatRoughness: .02 })
  const t = time.mul(.35 * speed), p = at(scale), wave = fbm(p.mul(2).add(vec3(t, t.mul(.7), t.mul(-.6)) as never) as never, 3)
  const rim = normalView.dot(positionView.normalize().negate()).oneMinus().pow(3)
  m.colorNode = mix(mix(ink(deep), ink(tone), wave.add(.55)), ink('#ffffff'), rim.mul(.25)) as never
  m.emissiveNode = ink(tone).mul(emissive) as never
  m.normalNode = relief(wave.mul(.06).div(scale) as never) as never
  return m
}
export { at as detail, edges, fbm, noise }
