import { BackSide, BufferAttribute, ExtrudeGeometry, Group, Mesh, MeshBasicNodeMaterial, Shape, SphereGeometry, Vector3 } from 'three/webgpu'
import { mix, mx_fractal_noise_float, positionGeometry, smoothstep, vec3 } from 'three/tsl'
import { ink } from '../../spud/materials'
import { dice } from '../../spud/potato'
import { grass } from '../../spud/world'
import { bend, Build } from './build'
import type { F, Mats } from './mats'

/** Where the garden is: far from the kitchen, so neither is in the other's picture */
export const GARDEN = new Vector3(236, 0, 0)
/** Where the two sit */
export const SEATS = [[-.72, 1.62, .25], [.72, 1.62, .25]] as const

/** The evening garden behind the kitchen, for the end of the story. */
export function garden(mats: Mats) {
  const group = new Group(), b = new Build(), roll = dice(12), f = (v: unknown) => v as F
  const oak = mats.timber('#a8703c', { board: 1.05, long: 9, along: 'x', gloss: .15, worn: .5 }), fence = mats.plain('#f2ead8', .8), soil = mats.plain('#4a2f20', .98), stone = mats.plain('#b9a58c', .9), wall = mats.tiles(['#c98a5e', '#b87850', '#d49a6c', '#a86a46'], { size: [2.6, 1.1], brick: true, gap: .1, rough: .8, grout: '#8f7a66', lean: .06 })
  const leaf = mats.plain('#5f9f3c', .6, .1), pale = mats.plain('#a8c95a', .6, .12), glow = mats.glow('#ffd28a', 5), iron = mats.plain('#2a2420', .5)
  // The crate they sit on
  for (let i = 0; i < 3; i++) b.box(oak, 0, .28 + i * .5, 1, 4.4, .42, .14, .04).box(oak, 0, .28 + i * .5, -1, 4.4, .42, .14, .04)
  for (const x of [-2.15, 2.15]) for (let i = 0; i < 3; i++) b.box(oak, x, .28 + i * .5, 0, .14, .42, 2, .04)
  for (let i = 0; i < 4; i++) b.box(oak, 0, 1.55, -.78 + i * .52, 4.5, .14, .48, .04, { rz: roll(-.006, .006) })
  // Beds full of lettuce
  const head = (x: number, z: number, r: number) => {
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4, k = i / 15, lie = .25 + k * .95
      b.add(i < 6 ? pale : leaf, bend(new SphereGeometry(r * (.5 + k * .55), 18, 14), (v) => {
        const u = v.x / r, w = v.y / r
        v.z = v.z * .05 + (u * u + w * w) * r * .45 + Math.sin(u * 9 + i) * .05 * r * (.4 + Math.abs(w))
        v.y += r * .5
      }), x + Math.cos(a) * r * .22 * k, .1, z + Math.sin(a) * r * .22 * k, { ry: Math.PI / 2 - a, rx: lie })
    }
  }
  for (const [x, z, w] of [[-7.5, -3.4, 5.2], [7.6, -2.8, 5]] as const) {
    b.box(oak, x, .3, z + 1.7, w * 2, .7, .22, .05).box(oak, x, .3, z - 1.7, w * 2, .7, .22, .05).box(soil, x, .22, z, w * 2, .5, 3.3, .1)
    for (let i = 0; i < 4; i++) head(x - w + 1.3 + i * 2.5, z + (i % 2 ? -.4 : .35), roll(.95, 1.25))
  }
  head(-3.6, 1.5, .7)
  head(3.9, 1.9, .62)
  // Pots, a watering can
  for (const [x, z, r] of [[4.9, .4, .75], [-5, .1, .6], [6.3, 1.2, .55]] as const) {
    b.lathe(mats.once('terracotta', () => mats.plain('#c46a3c', .9)), [[0, 0], [r * .72, 0], [r, r * 1.4], [r * 1.12, r * 1.4], [r * 1.12, r * 1.75], [r * .9, r * 1.75], [0, r * 1.5]], x, 0, z)
    for (let i = 0; i < 16; i++) b.ball(leaf, x + roll(-r, r) * .8, r * 2 + roll(0, r), z + roll(-r, r) * .8, r * .34, { s: [1, .45, 1.3], ry: roll(0, 3), rz: roll(-.7, .7) })
  }
  // A white fence and the wall of the kitchen with its lit window
  for (let i = 0; i < 30; i++) b.box(fence, -4 + i * 1.5, 1.9, -11, .9, 3.8, .22, .08).box(fence, -4 + i * 1.5, 3.9, -11, .64, .64, .22, .05, { rz: Math.PI / 4 })
  b.box(fence, 18, 1.2, -11.2, 46, .4, .2, .05).box(fence, 18, 2.9, -11.2, 46, .4, .2, .05)
  b.box(wall, -17, 9, -11, 24, 18, 1, 0)
  const pane = mats.glow('#ffb45e', 1.6)
  b.quiet(pane).box(pane, -12.2, 8.2, -10.45, 6.4, 5.4, .1, 0)
  for (const x of [-15.5, -12.2, -8.9]) b.box(fence, x, 8.2, -10.3, .36, 6, .4, .06)
  for (const y of [5.3, 8.2, 11.1]) b.box(fence, -12.2, y, -10.3, 7, .36, .4, .06)
  b.box(stone, -12.2, 4.9, -9.9, 8, .4, 1.4, .1)
  // Lamps on a string
  const line: [number, number, number][] = []
  for (let i = 0; i <= 24; i++) line.push([-10 + i * 1.5, 9.4 - Math.sin((i % 8) / 8 * Math.PI) * 1.6, -8.5 + i * .1])
  b.tube(iron, line, .04, { along: 120, around: 6 }).quiet(glow)
  for (let i = 1; i < 24; i += 2) b.ball(glow, line[i]![0], line[i]![1] - .34, line[i]![2], .24)
  // The path
  for (let i = 0; i < 12; i++) b.lathe(stone, [[0, 0], [1, 0], [1, .1], [0, .14]], -1 + Math.sin(i) * .8 + (i % 2) * 2.1, -.02, 2.8 + i * 1.1, { s: [roll(.8, 1.1), 1, roll(.6, .9)], ry: roll(0, 3) }, 14)
  group.add(b.group())
  const ground = new Mesh(bend(new SphereGeometry(70, 48, 20), v => v.set(v.x, Math.max(v.y * .001, -.2) - .06, v.z)), mats.plain('#56702c', .95))
  ground.receiveShadow = true
  group.add(ground)
  const free = (x: number, z: number) => (Math.abs(x) > 2.5 || Math.abs(z) > 1.3) && (Math.abs(Math.abs(x) - 7.5) > 5.4 || Math.abs(z + 3.1) > 2) && (Math.abs(x) > 2.4 || z < 2.2)
  group.add(grass({ count: 15000, height: .62, wind: .6, tone: '#4f7f2a', tip: '#d8d45a', place: (r) => {
    const z = 8 - r() * 19, x = r(-1, 1) * 22
    return free(x, z) ? [x, -.05, z] : undefined
  } }))
  // Daisies
  const white = mats.plain('#fff8ec', .7, .1), yolk = mats.plain('#ffc22e', .7, .2)
  for (let i = 0; i < 60; i++) {
    const x = roll(-1, 1) * 14, z = roll(-9, 4.5), y = roll(.4, .7)
    if (!free(x, z)) continue
    for (let n = 0; n < 7; n++) b.ball(white, x + Math.cos(n * .9) * .09, y, z + Math.sin(n * .9) * .09, .06, { s: [1, .35, 1] })
    b.ball(yolk, x, y + .02, z, .05).tube(leaf, [[x, 0, z], [x + .03, y / 2, z], [x, y, z]], .012, { along: 4, around: 5 })
  }
  group.add(b.group({ cast: false }))
  // Evening sky
  const m = new MeshBasicNodeMaterial({ side: BackSide, fog: false }), up = f(positionGeometry.normalize().y), cloud = f(smoothstep(.05, .5, f(mx_fractal_noise_float(positionGeometry.normalize().mul(vec3(3, 11, 3)), 4)))).mul(smoothstep(0, .12, up)).mul(smoothstep(.7, .25, up))
  m.colorNode = mix(mix(mix(ink('#ffb060'), ink('#f0785a'), smoothstep(0, .16, up)), ink('#3c3a78'), smoothstep(.12, .6, up)), ink('#ffd0a0'), cloud.mul(.6)) as never
  const sky = new Mesh(new SphereGeometry(68, 40, 24), mats.own(m))
  group.add(sky)
  group.position.copy(GARDEN)
  group.visible = false
  return group
}

const star = (r: number) => {
  const s = new Shape()
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5 + Math.PI / 2, k = i % 2 ? r * .45 : r
    if (i) s.lineTo(Math.cos(a) * k, Math.sin(a) * k)
    else s.moveTo(Math.cos(a) * k, Math.sin(a) * k)
  }
  const g = new ExtrudeGeometry(s, { depth: .06, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 })
  // The same kind of shape as the others, to go in one mesh
  if (!g.attributes.uv) g.setAttribute('uv', new BufferAttribute(new Float32Array(g.attributes.position!.count * 2), 2))
  return g
}
/** The critic: all we ever see is a notebook, a cuff and a very fast pen. */
export function critic(mats: Mats) {
  const group = new Group(), b = new Build(), skin = mats.plain('#8a3030', .55), paper = mats.plain('#fff8e8', .9), line = mats.plain('#c9b48e', .9), gold = mats.plain('#ffb61e', .35, .35)
  b.box(skin, 0, 0, -.16, 5.4, 6.6, .24, .2).box(paper, 0, 0, 0, 4.9, 6.1, .14, .08)
  for (let i = 0; i < 9; i++) b.ring(mats.once('wire', () => mats.steel('#d8dce0', { rough: .2 })), -2.2 + i * .55, 3.1, .02, .2, .045, { ry: Math.PI / 2 })
  for (let i = 0; i < 6; i++) b.box(line, 0, -.6 - i * .46, .075, 4, .035, .01, 0)
  group.add(b.group())
  const stars = Array.from({ length: 5 }, (_, i) => {
    const o = new Mesh(star(.44), gold)
    o.position.set(-1.9 + i * .95, 1.35, .1)
    o.castShadow = true
    group.add(o)
    return o
  })
  const hand = new Group(), cloth = mats.linen('#24304e', { side: false }), cuff = mats.linen('#fbf7ee', { side: false }), glove = mats.plain('#f7f2e6', .75)
  b.pill(glove, 0, 0, 0, .52, .5, { rx: 1.2, s: [1, 1, .8] })
  for (let i = 0; i < 3; i++) b.pill(glove, -.28 + i * .28, .32 - i * .06, .5 - i * .05, .17, .5, { rx: 2.1, rz: .2 - i * .12 })
  b.pill(glove, -.5, .05, .32, .18, .46, { rx: 1.7, rz: -.7 })
  b.can(cuff, .25, -.85, -.1, .6, .66, .55, { rz: .25 }).can(cloth, .95, -3.1, -.2, .72, 1.15, 4.4, { rz: .3 }).ball(gold, .12, -.85, .58, .1)
  b.can(mats.gloss('#1a1a22'), -.42, .55, .55, .09, .09, 1.9, { rz: .5, rx: .5 }).can(gold, -.98, -.28, .1, .09, .02, .34, { rz: .5, rx: .5 })
  hand.add(b.group())
  group.add(hand)
  group.visible = false
  return { group, /** `t` in seconds since the page came up */ write(t: number) {
    stars.forEach((o, i) => {
      const k = Math.min(1, Math.max(0, (t - .35 - i * .42) * 6))
      o.scale.setScalar(k ? 1 + (1 - k) * 1.6 : .001)
      o.rotation.z = (1 - k) * 2
    })
    const at = Math.min(4, Math.max(0, (t - .2) / .42))
    hand.position.set(-.95 + at * .95 + Math.sin(t * 23) * .1, 1.15 + Math.abs(Math.sin(t * 15)) * .16, .55)
    hand.rotation.z = Math.sin(t * 19) * .05
  } }
}
