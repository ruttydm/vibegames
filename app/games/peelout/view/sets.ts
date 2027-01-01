import { type Scene, BackSide, CircleGeometry, Color, CylinderGeometry, Group, Mesh, MeshStandardNodeMaterial, PlaneGeometry, PointLight, SphereGeometry, SpotLight, TorusGeometry, Vector3, type Material, type Object3D } from 'three/webgpu';
import { float, mix, positionGeometry, smoothstep, time, uniform, uv, uniformArray, vec2, vec3 } from 'three/tsl'
import { ink } from '../../spud/materials'
import type { Puffs } from '../../spud/world'
import type { Frame } from '../ahead'
import type { News } from '../engine'
import { ROOMS } from '../rooms'
import { BEAM, beams, HINGES, RIM } from '../rooms/colander'
import { SHUT } from '../rooms/freezer'
import { PUMPS } from '../rooms/sink'
import { HOT } from '../rooms/stove'
import { DISHES } from '../rooms/stovetop'
import type { Solid } from '../solids'
import { bend, Build, lathe } from './build'
import { HOURS, type Hour } from './kitchen'
import type { F, Mats, V2, V3 } from './mats'
import { heap, props, slab } from './props'

const f = (v: unknown) => v as F, v2 = (v: unknown) => v as V2, v3 = (v: unknown) => v as V3
export interface Dressing {
  group: Group
  hour?: Hour
  /** Instead of the kitchen around it */
  closed?: (scene: Scene) => void
  update?: (frame: Frame, dt: number, t: number, tv: boolean) => void
  news?: (news: News) => void
  /** Only the TV shows these */
  secret: Object3D[]
  middle: number
}
interface Tools { mats: Mats; puffs: Puffs; act: number }

/** The moving parts: one object for each, with its origin in the middle of its top. */
function movers(make: (o: Solid, i: number) => Object3D | undefined, extra?: (o: Solid, it: Object3D, i: number, dt: number) => void) {
  const group = new Group(), all: (Object3D | undefined)[] = []
  return { group, all, update({ a, b, k }: Frame, dt: number) {
    b.movers.forEach((o, i) => {
      if (!(i in all)) {
        all[i] = make(o, i)
        if (all[i]) group.add(all[i]!)
      }
      const it = all[i]
      if (!it) return
      const was = a.movers[i]
      it.visible = !o.off
      if (o.off) return
      const from = was && !was.off && Math.abs(was.x - o.x) + Math.abs(was.z - o.z) < 2 ? was : o
      it.position.set(from.x + (o.x - from.x) * k, from.hi + (o.hi - from.hi) * k, from.z + (o.z - from.z) * k)
      extra?.(o, it, i, dt)
    })
  } }
}
const solo = (m: Material, g: ConstructorParameters<typeof Mesh>[0], x = 0, y = 0, z = 0) => {
  const o = new Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  return o
}
const built = (by: (b: Build) => void) => {
  const b = new Build()
  by(b)
  return b.group()
}
const find = (act: number, tag: string) => ROOMS[act]!.fixed.filter(o => o.tag === tag)

export function dress({ mats, puffs, act }: Tools): Dressing {
  return [lesson, sink, stove, colander, freezer, stovetop][act]!({ mats, puffs, act })
}

// ------------------------------------------------------------------ the lesson: morning on the worktop

function lesson({ mats, act }: Tools): Dressing {
  const b = new Build(), p = props(b, mats), group = new Group()
  const top = mats.tiles(['#efe3c9', '#e7d8b8', '#f4ebd6'], { plane: 'xz', size: [3, 3], gap: .045, wet: .4, rough: .16, grout: '#b8a888' }), oak = mats.timber('#a9703e', { board: 1.3, long: 9, gloss: .55 })
  b.box(top, 2, -.5, -.5, 110, 1, 22.6, .06).box(oak, 2, -.62, 11.3, 110, 1.3, 1.2, .16)
  const board = find(act, 'board')[0]!
  b.block(mats.timber('#b97c46', { along: 'z', board: 1.05, long: 5, gloss: .5, worn: .5 }), board.x, board.z, board.a, board.b, 0, board.hi, .15)
  const butter = find(act, 'butter')[0]!, gold = mats.butter('#ffd862', { melt: .6 })
  b.add(gold, bend(slab(butter.a * 2, 1.56, butter.b * 2, .16), (v) => {
    v.y -= Math.max(0, v.x - 1.2) * .08
    v.x += Math.sin(v.y * 3) * .02
  }), butter.x, 1.12, butter.z)
  b.add(mats.linen('#f6efdc'), bend(new PlaneGeometry(4.6, 3.5, 30, 24), (v) => {
    v.set(v.x, Math.sin(v.x * 5 + v.y * 3) * .025 + Math.max(0, Math.abs(v.x) - 1.9) ** 2 * .4 + Math.max(0, Math.abs(v.y) - 1.3) ** 2 * .5, -v.y)
  }), butter.x - .1, board.hi + .03, butter.z)
  for (let i = 0; i < 3; i++) b.add(gold, slab(1.3, .22, 2.3, .08), butter.x + 2.6 + i * .36, board.hi + .16 + i * .1, butter.z + .1, { rz: .28 + i * .05 })
  const mug = find(act, 'mug')[0]!, pin = find(act, 'pin')[0]!, tin = find(act, 'tin')[0]!
  p.mug(mug.x, mug.z, mug.a, mug.hi, 0, '#2f6f9a', -2.4)
  p.pin(pin.x, pin.z, pin.a, pin.b, 0, pin.c, pin.s)
  ;['jar1', 'jar2'].forEach((tag, i) => {
    const o = find(act, tag)[0]!
    p.jar(o.x, o.z, o.a, o.hi, 0, i ? '#d8a42a' : '#b8432a')
  })
  // A biscuit tin with a garden painted on it
  const green = p.gloss('#2f7d5c')
  b.block(green, tin.x, tin.z, tin.a - .1, tin.b - .1, 0, tin.hi - .5, .35).block(p.gloss('#e9c25a'), tin.x, tin.z, tin.a, tin.b, tin.hi - .62, tin.hi, .2)
  for (let i = 0; i < 5; i++) b.add(p.gloss(i % 2 ? '#f2e6cc' : '#e2663a'), new SphereGeometry(.36, 20, 12), tin.x - 2.2 + i * 1.1, 1.5 + (i % 2) * .5, tin.z + tin.b - .06, { s: [1, 1, .2] })
  p.exit(21.9, tin.hi, -1, 2.6, 2.6)
  b.box(p.gloss('#2f7d5c'), 24.2, 2, -1, 3.4, 4.1, 7, .3).box(p.plain('#123a22'), 23.4, 5, -1, .3, 2.7, 2.7, .05)
  p.clutter(-21, 0, 0, -1, 3)
  p.clutter(28, 0, 1, 1, 7)
  // Flour, a wooden box of eggs at the back, parsley in front
  p.bottle(-3, -8.6, 1, 6, 0, '#b8862a')
  p.mill(-15.6, -7.6, 1.1, 5, 0)
  p.garlic(6.8, 0, -8, 1.05)
  p.garlic(8.9, 0, -8.6, .85)
  p.tomato(15.5, 0, 6.4, 1.15)
  p.tomato(17.9, 0, 7.3, 1)
  p.tomato(17, 0, 5, .85)
  for (let i = 0; i < 60; i++) {
    const a = i * 2.4, r = Math.sqrt(i) * .22
    b.ball(p.leaf, -14 + Math.cos(a) * r, .1, 8 + Math.sin(a) * r * .7, .17 + (i % 4) * .05, { s: [1.3, .25, 1], ry: a, rz: Math.sin(i) * .4 })
  }
  group.add(b.group(), heap(ROOMS[act]!.piles!))
  const gate = new PointLight('#5aff8a', 0, 12, 1.6)
  gate.position.set(20.6, tin.hi + 1.6, -1)
  group.add(gate)
  const all = movers(o => o.tag === 'spoon' ? built((s) => {
    // A wooden spoon that fell against the jars
    const turn = Math.atan(o.gx), long = Math.hypot(o.a * 2, o.hi * 2)
    s.move(0, 0, 0, { rz: turn })
    s.add(mats.timber('#c58a4e', { gloss: .45 }), bend(slab(long * .76, .32, 1.5, .12), (v) => {
      v.z *= v.x > long * .24 ? 1.15 : 1
    }), long * .12, -.16, 0)
    s.add(mats.timber('#c58a4e', { gloss: .45 }), bend(new SphereGeometry(1.35, 40, 24), (v) => {
      v.x *= 1.25
      v.y *= .24
    }), -long * .34, -.1, 0)
  }) : undefined, (o, it, _i, dt) => {
    // It drops into place
    it.userData.fell = Math.min(1, (it.userData.fell ?? 0) + dt * 3)
    const k = it.userData.fell as number
    it.position.y += (1 - k) * (1 - k) * 7
    it.rotation.z = (1 - k) * 1.1
  })
  group.add(all.group)
  return { group, hour: HOURS.morning, middle: 2, secret: [], update(frame, dt) {
    all.update(frame, dt)
    gate.intensity += ((frame.b.step === 3 ? 9 : 0) - gate.intensity) * Math.min(1, dt * 3)
  } }
}

// ------------------------------------------------------------------ the sink: suds, drifting plates, three pumps

const PUMP_INKS = { pink: '#ff5f9e', blue: '#2f9bff', yellow: '#ffc81f' } as const
function sink({ mats, puffs, act }: Tools): Dressing {
  const b = new Build(), p = props(b, mats), group = new Group(), secret: Object3D[] = []
  const tile = mats.tiles(['#3a9a96', '#2f8a8c', '#57b0a6', '#f1e8d2'], { plane: 'xz', size: [2.4, 2.4], gap: .05, wet: .9, rough: .08, lean: .03 }), edge = mats.tiles(['#3a9a96', '#2f8a8c'], { plane: 'zy', size: [2.4, 2.4], wet: .9 }), chrome = mats.once('chrome', () => mats.steel('#dfe6ea', { rough: .07, stain: .12, brush: .3 })), basin = mats.steel('#b9c4c8', { rough: .2, stain: .2 })
  for (const way of [-1, 1]) {
    b.box(tile, way * 35.05, -.5, -.5, 40.1, 1, 22.8, .12)
    b.add(edge, new PlaneGeometry(22, 1), way * 15, -.5, 0, { ry: -way * Math.PI / 2 })
  }
  b.box(tile, 0, -.5, -10.8, 31, 1, 2.2, .1).box(tile, 0, -.5, 10.6, 31, 1, 2, .1).box(mats.timber('#a9703e', { board: 1.3, gloss: .5 }), 0, -.7, 12, 112, 1.6, .9, .16)
  // The basin
  for (const way of [-1, 1]) b.box(basin, way * 15.2, -4.2, 0, .5, 7, 19.6, .2).box(basin, 0, -4.2, way * 9.7, 31, 7, .5, .2)
  b.box(basin, 0, -7.6, 0, 31, .5, 20, .1)
  const sponge = find(act, 'sponge')[0]!, pores = mats.plain('#ffcf3a', .95)
  {
    const g = mats.noise(positionGeometry.xy.add(positionGeometry.z.mul(.8)).mul(.11)), cells = f(smoothstep(.16, .34, g.b))
    pores.colorNode = mix(ink('#b87a10'), mix(ink('#ffc62e'), ink('#ffe07a'), g.r), cells) as never
  }
  b.add(pores, bend(slab(sponge.a * 2, 1.9, sponge.b * 2, .32), (v) => {
    v.y -= Math.cos(v.x * .45) * Math.cos(v.z * .45) * .06
  }), 0, sponge.hi - .9, 0).box(mats.plain('#2f8a4a', 1), 0, sponge.hi - 2.3, 0, sponge.a * 2 - .1, .9, sponge.b * 2 - .1, .2)
  const dish = find(act, 'dish')[0]!
  b.lathe(p.porcelain, [[0, 0], [1.5, 0], [1.75, .35], [1.68, .42], [1.4, .2], [0, .2]], dish.x, dish.hi - .42, dish.z).can(chrome, dish.x, -3, dish.z, .25, .25, 5)
  const bottle = find(act, 'bottle')[0]!
  b.lathe(mats.once('soap-green', () => mats.gloss('#1f9a6a', { rough: .05 })), [[0, 0], [1.1, 0], [1.15, .3], [1.15, 8.2], [.7, 9.1], [.55, 9.6], [0, 9.6]], bottle.x, -5.8, bottle.z).add(p.plain('#f6efe0'), new CylinderGeometry(1.17, 1.17, 2.6, 30, 1, true, -1, 2), bottle.x, .6, bottle.z)
  // A tap like a castle: a fat body, and a pipe with a leak
  const tap = find(act, 'tap')[0]!, pipe = find(act, 'pipe')[0]!
  b.add(chrome, slab(tap.a * 2, 1.1, tap.b * 2, .3), tap.x, tap.hi - .55, tap.z).lathe(chrome, [[1.5, -6], [1.5, 4.2], [1.72, 4.4], [1.72, 4.9], [1.4, 5]], tap.x, 0, tap.z).lathe(chrome, [[2.1, -1.6], [2.1, -.6], [1.5, -.3]], tap.x, 0, tap.z)
  b.tube(chrome, [[tap.x - 1.2, 4.9, tap.z], [tap.x - 3.2, 5.3, tap.z], [tap.x - 4.3, 4.6, tap.z], [tap.x - 4.5, 3.4, tap.z]], .62, { around: 24 }).ring(chrome, tap.x - 4.5, 3.35, tap.z, .6, .14, { rx: Math.PI / 2 })
  b.box(chrome, pipe.x, pipe.hi - .36, pipe.z, pipe.a * 2, .72, pipe.b * 2, .34).ring(p.copper, 14.9, pipe.hi - .36, pipe.z, .66, .17, { ry: Math.PI / 2 }).ring(p.copper, 16.5, pipe.hi - .36, pipe.z, .66, .17, { ry: Math.PI / 2 }).can(chrome, 19.9, 2.7, pipe.z, .32, .32, 5.6)
  p.bottle(-20, -4.4, 1.35, 4.9, 0, '#e2663a')
  p.mug(17.9, -2.6, 1.5, 3.4, 0, '#e8b23a', .7)
  const brush = find(act, 'brush')[0]!, turn = -Math.atan2(brush.s, brush.c)
  b.box(mats.timber('#c58a4e', { gloss: .5 }), brush.x, .78, brush.z, brush.a * 2, .42, 1, .18, { ry: turn })
  for (let i = 0; i < 60; i++) {
    const u = (i % 12 - 5.5) * .29, w = (Math.floor(i / 12) - 2) * .17
    b.can(p.plain('#f4ead2'), brush.x + brush.c * u - brush.s * w, .3, brush.z + brush.s * u + brush.c * w, .045, .03, .62)
  }
  // The rack with clean plates
  for (const way of [-1, 1]) b.tube(chrome, [[20, .2, 6.6 + way * .6], [20, 2.1, 6.6 + way * .6], [24.8, 2.1, 6.6 + way * .6], [24.8, .2, 6.6 + way * .6]], .09)
  for (let i = 0; i < 5; i++) b.add(p.porcelain, lathe([[0, 0], [1, 0], [1.9, .3], [1.86, .38], [1, .1], [0, .1]], 40), 20.7 + i * .85, 2, 6.6, { rz: Math.PI / 2 - .12 })
  p.exit(27.4, 0, 2, 3, 2.8)
  b.box(mats.tiles(['#e9dfc8', '#f4ecd8', '#2f8f94'], { plane: 'zy', size: [2.4, 2.4] }), 29, 3, 0, 2.4, 6, 22.8, .1)
  p.clutter(-28, 0, 0, -1, 5)
  p.garlic(-25.6, 0, -6, 1)
  p.garlic(-23.8, 0, -7.6, .8)
  group.add(b.group(), heap(ROOMS[act]!.piles!))
  const water = solo(mats.water({ tone: '#4fb4b0', deep: '#0f5660', suds: .55, drain: [6.2, 6] }), new PlaneGeometry(30, 19, 1, 1), 0, -1, 0)
  water.rotation.x = -Math.PI / 2
  water.castShadow = false
  water.renderOrder = 2
  const hole = solo(mats.plain('#04141a', 1), new CircleGeometry(.95, 32), 6.2, -.98, 6)
  hole.rotation.x = -Math.PI / 2
  hole.renderOrder = 3
  group.add(water, hole)
  // Suds along the edges
  const suds = mats.once('suds', () => mats.foam()), rims = new Build()
  for (let i = 0; i < 90; i++) {
    const a = i * .618 * 30 % 30 - 15, way = i % 2 ? 1 : -1, back = i % 5 === 0
    rims.ball(suds, back ? way * (14.4 - i % 3 * .5) : a, -1.05, back ? (i * 3.7 % 17) - 8.5 : way * (9 - i % 3 * .45), .5 + (i * 7 % 10) * .06, { s: [1, .75, 1] })
  }
  group.add(rims.group())
  // The chain that opens the window, and the window
  const chain = built((c) => {
    for (let i = 0; i < 22; i++) c.ring(p.brass, 0, i * .42, 0, .2, .06, { ry: i % 2 * Math.PI / 2, s: [.8, 1.25, 1] })
    c.ball(p.gloss('#e2452b'), 0, -.55, 0, .5)
  })
  chain.position.set(21, 4.9, -4.2)
  const hatch = solo(p.gloss('#3fbf5a'), slab(.4, 2.8, 3), 26.6, 1.4, 2), gate = new PointLight('#5aff8a', 0, 14, 1.6)
  gate.position.set(25, 1.8, 2)
  group.add(chain, hatch, gate)
  // The order of the pumps hangs on the wall. Only the TV can read it.
  const card = new Group(), dots: Mesh[] = []
  card.add(built(c => c.box(p.plain('#fff6e0'), 0, 0, 0, 9.6, 4.2, .2, .1).box(p.gloss('#e2452b'), 0, 2.2, .05, 2.2, .7, .4, .12)))
  for (let i = 0; i < 3; i++) {
    const dot = solo(mats.plain('#ffffff', .6, .25), new CylinderGeometry(1.15, 1.15, .16, 40), (i - 1) * 2.95, -.15, .16)
    dot.rotation.x = Math.PI / 2
    dots.push(dot)
    card.add(dot)
  }
  card.position.set(7.6, 11.2, -31.4)
  card.scale.setScalar(1.35)
  secret.push(card)
  group.add(card)
  const all = movers((o, i) => {
    if (o.tag.startsWith('plate')) return built((c) => {
      c.lathe(p.porcelain, [[0, -.3], [.95, -.3], [1.05, -.24], [1.7, -.02], [1.66, .04], [1.05, -.06], [0, -.06]]).ring(p.gloss('#2f6f9a'), 0, .01, 0, 1.56, .035, { rx: Math.PI / 2, s: [1, 1, .5] })
    })
    if (o.tag.startsWith('pump')) return built((c) => {
      const tone = p.gloss(PUMP_INKS[PUMPS[Number(o.tag.slice(4))]!]), r = o.a
      c.lathe(tone, [[0, -.42], [r, -.42], [r * 1.06, -.3], [r * 1.04, -.08], [r * .9, 0], [0, .04]]).can(chrome, 0, -1.1, 0, r * .36, r * .36, 1.4).ring(chrome, 0, -.5, 0, r * .7, .08, { rx: Math.PI / 2 })
      c.tube(tone, [[r * .7, -.25, 0], [r * 1.35, -.22, 0], [r * 1.6, -.45, 0]], .16, { along: 12 })
    })
    if (o.tag === 'foam') return built((c) => {
      for (let n = 0; n < 46; n++) {
        const a = n * 2.4, r = Math.sqrt(n / 46) * 1.75
        c.ball(suds, Math.cos(a) * r, -.5 - (n % 5) * .16 - r * r * .07, Math.sin(a) * r, .5 + (n * 7 % 5) * .05)
      }
    })
    if (o.tag === 'valve') return built((c) => {
      const red = p.gloss('#e2452b')
      c.ring(red, 0, -.14, 0, .8, .15, { rx: Math.PI / 2 }).can(red, 0, -.16, 0, .3, .34, .26).can(chrome, 0, -.6, 0, .2, .2, .9)
      for (let n = 0; n < 5; n++) c.pill(red, Math.cos(n * 1.257) * .45, -.14, Math.sin(n * 1.257) * .45, .1, .7, { rz: Math.PI / 2, ry: -n * 1.257 })
    })
    void i
  }, (o, it, _i, dt) => {
    if (o.tag === 'valve') it.rotation.y += o.hi < 6.28 ? dt * 5 : 0
  })
  group.add(all.group)
  let drip = 0
  return { group, hour: HOURS.noon, middle: 0, secret, update(frame, dt, t) {
    all.update(frame, dt)
    const { n, step } = frame.b
    dots.forEach((dot, i) => {
      const tone = PUMP_INKS[PUMPS[n['card' + i] ?? 0]!]
      ;(dot.material as MeshStandardNodeMaterial) = mats.once('dot' + tone, () => mats.plain(tone, .5, .35))
      dot.scale.setScalar(step === 1 && n.right === i ? 1.12 + Math.sin(t * 5) * .1 : step > 1 || n.right! > i ? .62 : .9)
    })
    card.rotation.z = Math.sin(t * .9) * .015
    chain.rotation.z = Math.sin(t * 1.3) * .05 * (n.open ? 3 : 1)
    chain.position.y = 4.9 - (n.open ? .7 : 0)
    hatch.position.y += ((n.open ? 4.4 : 1.4) - hatch.position.y) * Math.min(1, dt * 5)
    gate.intensity += ((n.open ? 14 : 0) - gate.intensity) * Math.min(1, dt * 3)
    // The leak: a jet across the pipe until somebody turns the valve
    drip += dt
    if (drip > .016) {
      drip = 0
      if ((n.dry ?? 0) < 20) for (const x of [15.1, 15.7, 16.3]) puffs.puff({ at: [x, 5.6, -.9], go: [0, 3, 13], spread: .8, count: 2, size: [.14, .6], life: [.25, .5], tone: '#dff6ff', alpha: .6, lift: -16, drag: .6 })
      if (Math.random() < .3) puffs.puff({ at: [(Math.random() - .5) * 26, -.6, (Math.random() - .5) * 16], go: [0, 1, 0], spread: .3, count: 1, size: [.6, 2.6], life: [1.6, 3], tone: '#f4fbff', alpha: .14, lift: .5, drag: .5 })
    }
  } }
}

// ------------------------------------------------------------------ the stove: hot plates, a steam lift, swinging ladles

function stove({ mats, puffs, act }: Tools): Dressing {
  const b = new Build(), p = props(b, mats), group = new Group(), secret: Object3D[] = []
  const tile = mats.tiles(['#f0dfbe', '#e6d0a6', '#f6ead0'], { plane: 'xz', size: [2.6, 2.6], rough: .14, wet: .35 }), steel = mats.steel('#c4c9cc', { rough: .24 }), oak = mats.timber('#8a5230', { board: 1.3, gloss: .5 })
  b.box(tile, -40.1, -.5, -.5, 46, 1, 22, .1).box(oak, -40.1, -.7, 11, 46, 1.6, .9, .14)
  // The hob. `heat` has a number per plate: what burns, and for the TV what burns next.
  const heat = uniformArray(new Array(6).fill(0), 'float'), soon = uniformArray(new Array(6).fill(0), 'float')
  const hob = mats.hob((q) => {
    let light = v3(vec3(0))
    HOT.forEach(([x, z], i) => {
      const d = v2(q.sub(vec2(x, z))), r = f(d.length()), coil = f(smoothstep(.12, .03, r.mul(1.5).fract().sub(.5).abs().sub(.2))).mul(smoothstep(2.62, 2.5, r)).mul(smoothstep(.25, .35, r)), line = f(smoothstep(.07, .02, r.sub(2.68).abs()))
      const on = f((heat as unknown as { element: (i: number) => unknown }).element(i)), next = f((soon as unknown as { element: (i: number) => unknown }).element(i)).mul(f(mats.marks.seer)), beat = f(time.mul(9).add(r.mul(2)).sin()).mul(.1).add(.95)
      light = v3(light.add(ink('#ff3a0a').mul(coil.mul(5).add(smoothstep(2.9, .6, r).mul(.75))).mul(on).mul(beat)).add(ink('#ffb020').mul(line.mul(2.6).add(smoothstep(2.62, 1, r).mul(.22))).mul(next).mul(time.mul(7).sin().mul(.35).add(.65))).add(ink('#8a8f98').mul(line).mul(.28)))
    })
    return light
  })
  b.box(hob, -8, -.45, 0, 18, 1.2, 21, .1).box(steel, -8, -.52, 0, 18.5, 1.2, 21.6, .12)
  b.box(steel, 5.9, -.5, 0, 9.8, 1, 21.6, .1).box(steel, 5.9, -5, 10.6, 9.8, 9, .4, .1)
  // The grille where the steam comes up
  for (let i = -3; i < 4; i++) b.box(p.iron, 5.2 + i * .42, .05, -3.4, .2, .18, Math.sqrt(1.7 * 1.7 - (i * .42) ** 2) * 2, .05)
  b.ring(p.brass, 5.2, .06, -3.4, 1.75, .14, { rx: Math.PI / 2 })
  // A shelf of steel, high above
  const rail = find(act, 'rail')[0]!
  b.block(steel, rail.x, rail.z, rail.a, rail.b, rail.hi - .4, rail.hi, .14)
  for (const x of [-1.5, 1.5]) for (const z of [-4, 4]) b.can(steel, rail.x + x * .96, rail.hi / 2 - .2, rail.z + z, .16, .16, rail.hi - .3).ring(p.brass, rail.x + x * .96, .2, rail.z + z, .24, .09, { rx: Math.PI / 2 })
  const kettle = find(act, 'kettle')[0]!
  b.lathe(p.copper, [[0, 0], [1.75, 0], [1.9, .4], [1.85, 1.6], [1.2, 2.7], [.7, 2.9], [0, 3]], kettle.x, 0, kettle.z).ball(p.brass, kettle.x, 3.25, kettle.z, .3).tube(p.copper, [[1.6, 1.2, 0], [2.4, 1.6, 0], [2.9, 2.7, 0]], .28, {}, kettle.x, 0, kettle.z, { ry: -.9 }).tube(p.iron, [[-1.2, 2.5, 0], [-1, 3.9, 0], [1, 3.9, 0], [1.2, 2.5, 0]], .14, {}, kettle.x, 0, kettle.z, { ry: -.9 })
  p.bottle(-21, -4, 1.3, 5.3, 0, '#c8a02a')
  p.jar(-23.6, 4.6, 1.2, 3, 0, '#f6f2ea')
  p.clutter(-30, 0, 0, -1, 11)
  // The soup: a copper cauldron as wide as a street
  const wall = mats.steel('#d8804a', { rough: .17, stain: .5, side: true }), soup = mats.liquidish('#d8421a', '#7a1408')
  for (const way of [-1, 1]) b.box(wall, 15.95 + way * 5, -2.4, 0, .5, 4.6, 21, .2).pill(wall, 15.95 + way * 5, -.12, 0, .3, 20.6, { rx: Math.PI / 2 })
  b.box(wall, 15.95, -2.4, -10.4, 10.4, 4.6, .5, .2).box(wall, 15.95, -2.4, 10.4, 10.4, 4.6, .5, .2).pill(wall, 15.95, -.12, 10.4, .3, 10, { rz: Math.PI / 2 }).pill(wall, 15.95, -.12, -10.4, .3, 10, { rz: Math.PI / 2 })
  // The rail with the ladles
  b.tube(p.brass, [[8, 19.6, -.4], [24, 19.6, -.4]], .26, { along: 2 })
  // The high worktop
  const shelf = find(act, 'shelf')[0]!
  b.block(tile, shelf.x + 8, -.4, shelf.a + 8, 10.8, shelf.hi - 1, shelf.hi, .12).block(mats.timber('#6a3a24', { board: 2.2, along: 'y', long: 12 }), shelf.x + 8, -.4, shelf.a + 7.8, 10.5, -11, shelf.hi - 1, .1)
  const bowl = find(act, 'bowl')[0]!
  b.lathe(mats.gloss('#f6efe0', { side: true, speck: .2, band: ['#2f6f9a', bowl.hi - .9, bowl.hi - .5] }), [[0, 0], [2.3, 0], [2.5, .25], [3.1, 1.3], [3.35, 3.4], [3.42, 3.7], [3.2, 3.75], [2.95, 3.4], [2.7, 1.4], [0, .6]], bowl.x, bowl.lo, bowl.z, {}, 72)
  b.add(mats.powder('#fffaf0', { shadow: '#d8cbb8' }), bend(new SphereGeometry(2.92, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), (v) => {
    v.y = v.y * .14 + Math.sin(v.x * 2.2) * .07 + Math.cos(v.z * 2.7) * .06
  }), bowl.x, bowl.lo + 1.86, bowl.z)
  const roller = find(act, 'roller')[0]!, pepper = find(act, 'pepper')[0]!
  p.pin(roller.x, roller.z, roller.a * 1.25, roller.b, roller.lo, roller.c, roller.s)
  p.mill(pepper.x, pepper.z, pepper.a, 3.9, pepper.lo)
  p.exit(42.2, shelf.hi, 0, 3.2, 3)
  b.box(steel, 44.6, shelf.hi + 5, 0, 3.4, 10, 20, .3).box(p.plain('#0c2414'), 43.3, shelf.hi + 1.5, 0, .3, 3, 3.1, .05)
  p.clutter(48, shelf.hi, 2, 1, 21)
  group.add(b.group(), heap([ROOMS[act]!.piles![0]!]), heap([ROOMS[act]!.piles![2]!], shelf.hi))
  const pot = solo(soup, new PlaneGeometry(10, 20.6, 1, 1), 15.95, -1, 0)
  pot.rotation.x = -Math.PI / 2
  pot.castShadow = false
  group.add(pot)
  const glow = new PointLight('#ff5a1a', 60, 16, 1.5), gate = new PointLight('#5aff8a', 0, 14, 1.6), shine = new PointLight('#ff4a10', 0, 16, 1.5)
  glow.position.set(15.95, -1.6, 0)
  gate.position.set(40, shelf.hi + 1.8, 0)
  group.add(glow, gate, shine)
  const shut = solo(steel, slab(.4, 3, 3.2), 41.4, shelf.hi + 1.5, 0)
  group.add(shut)
  const all = movers((o) => {
    if (o.tag === 'bellows') return built((c) => {
      for (let i = 0; i < 4; i++) c.ring(p.gloss('#a8322a'), 0, -.16 - i * .13, 0, 1.32, .14, { rx: Math.PI / 2 })
      c.can(mats.timber('#b97c46', { gloss: .5 }), 0, -.07, 0, 1.5, 1.45, .2).tube(p.brass, [[.3, -.35, -1.2], [.7, -.35, -3], [1.3, -.35, -6.4]], .17)
    })
    if (o.tag === 'towel') return built((c) => {
      const g = new PlaneGeometry(5.9, 2.2, 50, 10)
      bend(g, (v) => {
        const k = v.x / 5.9 + .5
        v.set((k - .5) * 5.1, (k - .5) * 6.05 + Math.sin(k * 15) * .07 + .02, -v.y + Math.sin(k * 7) * .05)
      })
      c.add(mats.linen('#f6efdf', { stripe: '#c8321f', many: 5 }), g)
    })
    if (o.tag.startsWith('ladle')) return built((c) => {
      // A skimmer: a flat spoon full of holes, on a long handle
      c.lathe(steel, [[0, -.3], [1, -.26], [1.35, -.04], [1.3, .02], [.95, -.14], [0, -.18]]).ring(steel, 0, 0, 0, 1.33, .07, { rx: Math.PI / 2 })
      for (let i = 0; i < 18; i++) c.can(p.iron, Math.cos(i * 2.4) * Math.sqrt(i) * .22, -.16, Math.sin(i * 2.4) * Math.sqrt(i) * .22, .09, .09, .03)
      c.tube(steel, [[0, -.05, -1.3], [0, .5, -2], [0, 3, -2.2], [0, 9, -1.5], [0, 14.2, -.2]], .15).ring(p.brass, 0, 14.3, 0, .36, .11, { ry: Math.PI / 2 })
    })
    if (o.tag.startsWith('pad')) return built((c) => {
      c.lathe(p.gloss('#e9c25a'), [[0, -.3], [1.3, -.3], [1.3, -.08], [1.2, 0], [0, .03]]).ring(p.gloss('#a8322a'), 0, .02, 0, .8, .07, { rx: Math.PI / 2, s: [1, 1, .4] })
    })
  }, (o, it, _i, dt) => {
    if (o.tag === 'towel') {
      it.userData.fell = Math.min(1, (it.userData.fell ?? 0) + dt * 2.4)
      it.scale.x = .3 + .7 * it.userData.fell
    }
  })
  group.add(all.group)
  let tick = 0
  return { group, hour: HOURS.evening, middle: 6, secret, update(frame, dt, t) {
    all.update(frame, dt)
    const { n } = frame.b
    let burning = 0
    for (let i = 0; i < 6; i++) {
      const on = n.hot! >> i & 1, h = heat.array as number[], s = soon.array as number[]
      h[i]! += ((on ? 1 : 0) - h[i]!) * Math.min(1, dt * 7)
      s[i] = n.soon! >> i & 1 && n.beat! > 60 ? 1 : 0
      if (on) burning++
    }
    shine.intensity = burning * 30
    shine.position.set(-8, -2.5, 0)
    glow.intensity = 55 + Math.sin(t * 7) * 8
    gate.intensity += ((n.open ? 14 : 0) - gate.intensity) * Math.min(1, dt * 3)
    shut.position.y += (shelf.hi + (n.open ? 4.4 : 1.5) - shut.position.y) * Math.min(1, dt * 5)
    tick += dt
    if (tick < .03) return
    tick = 0
    if (n.steam! > 10) puffs.puff({ at: [5.2, .3, -3.4], go: [0, 9, 0], spread: 1.1, count: 3, size: [.5, 2.1], life: [.5, 1], tone: '#fff6ea', alpha: .5, lift: 2, drag: 1 })
    else if (Math.random() < .2) puffs.puff({ at: [5.2, .3, -3.4], go: [0, 1.6, 0], spread: .3, count: 1, size: [.3, 1.1], life: [.7, 1.2], tone: '#fff6ea', alpha: .25, lift: 1 })
    if (Math.random() < .5) puffs.puff({ at: [11.5 + Math.random() * 9, -.6, (Math.random() - .5) * 17], go: [0, 2, 0], spread: .4, count: 1, size: [.8, 3.4], life: [1.4, 2.6], tone: '#ffd9b8', alpha: .17, lift: 1.1, drag: .6 })
    if (n.cloud) puffs.puff({ at: [30 + (Math.random() - .5) * 8, shelf.hi + .8 + Math.random() * 2, (Math.random() - .5) * 8], go: [0, .6, 0], spread: .8, count: 2, size: [1, 3.2], life: [.9, 1.8], tone: '#fffaf0', alpha: .34, lift: .1 })
  } }
}

// ------------------------------------------------------------------ under the colander: dark, with three moving stars of light

function colander({ mats, puffs, act }: Tools): Dressing {
  const b = new Build(), p = props(b, mats), group = new Group(), secret: Object3D[] = []
  b.box(mats.timber('#9a6238', { board: 2.1, long: 11, gloss: .5, worn: .5 }), 0, -1, 0, 60, 2, 60, .1)
  const garlic = find(act, 'garlic')[0]!, thimble = find(act, 'thimble')[0]!, carrot = find(act, 'carrot')[0]!, cheese = find(act, 'cheese')[0]!
  p.garlic(garlic.x, 0, garlic.z, garlic.a * .98)
  b.lathe(p.brass, [[1, 0], [1.05, .15], [.86, 1.6], [.7, 1.86], [0, 1.9]], thimble.x, 0, thimble.z)
  for (let i = 0; i < 36; i++) b.ball(p.iron, thimble.x + Math.cos(i * 2.4) * (.98 - i * .0045), .35 + i * .035, thimble.z + Math.sin(i * 2.4) * (.98 - i * .0045), .06)
  p.carrot(carrot.x, carrot.z, carrot.a, carrot.b, 0, carrot.c, carrot.s)
  b.add(mats.butter('#ffc53a', { melt: .15, holes: true }), slab(cheese.a * 2, 1.5, cheese.b * 2, .14), cheese.x, .75, cheese.z, { ry: -Math.atan2(cheese.s, cheese.c) })
  group.add(b.group())
  // The colander itself: steel with rows of holes. Seen from outside you look right through its near side.
  const shell = new MeshStandardNodeMaterial({ metalness: 1, side: BackSide, alphaTest: .5 }), n = mats.noise(positionGeometry.xy.mul(.07)), q = uv()
  const rows = f(q.y.mul(22)), cols = f(q.x.mul(46).add(rows.floor().mod(2).mul(.5))), hole = f(vec2(cols.fract().sub(.5), rows.fract().sub(.5).mul(1.1)).length()), band = f(smoothstep(.16, .17, q.y).mul(smoothstep(.9, .89, q.y)))
  shell.opacityNode = hole.lessThan(.23).select(band.oneMinus(), float(1)) as never
  shell.colorNode = ink('#b8bfc4').mul(n.r.mul(.4).add(.75)) as never
  shell.roughnessNode = float(.28).add(n.r.mul(.25)) as never
  shell.emissiveNode = ink('#ffd9a0').mul(smoothstep(.3, .235, hole)).mul(band).mul(.55) as never
  mats.own(shell)
  const bowl = solo(shell, lathe([[10.15, 0], [10.3, 2.6], [9.9, 5.4], [8.6, 8.6], [6.2, 11], [3.2, 12.2], [0, 12.6]], 128, .6))
  group.add(bowl)
  const rim = built((c) => {
    c.ring(p.steel, 0, .2, 0, 10.25, .32, { rx: Math.PI / 2 })
    for (const [x, z] of HINGES) {
      const a = Math.atan2(z, x)
      c.box(p.brass, x * 1.1, .9, z * 1.1, 1, 1.9, 2.3, .16, { ry: -a }).can(p.iron, x * 1.03, 1, z * 1.03, .34, .34, 2.6)
    }
  })
  group.add(rim)
  const sign = solo(mats.glow('#ffb03a', 2.6), new TorusGeometry(1.15, .09, 10, 48))
  sign.rotation.x = Math.PI / 2
  sign.castShadow = false
  group.add(sign)
  // The moving light through the holes
  const lights = beams(0).map(() => {
    const light = new SpotLight('#ffe2b0', 420, 40, Math.atan(BEAM / 13), .35, 1.4), shaft = solo(mats.once('beam', () => mats.shaft('#ffe0a8', float(.2))), new CylinderGeometry(.45, BEAM, 13, 32, 1, true))
    shaft.castShadow = shaft.receiveShadow = false
    shaft.renderOrder = 4
    group.add(light, light.target, shaft)
    return { light, shaft }
  })
  const warm = new PointLight('#ffa04a', 0, 26, 1.4)
  warm.position.set(0, 1.5, 12)
  group.add(warm)
  return { group, middle: 0, secret, closed(scene) {
    scene.background = new Color('#241a14')
  }, update({ b: w }, dt, t) {
    const all = beams(w.t)
    lights.forEach(({ light, shaft }, i) => {
      const [x, z] = all[i]!, top = new Vector3(x * .55, 12.4, z * .55)
      light.position.copy(top)
      light.target.position.set(x, 0, z)
      shaft.position.set((x + top.x) / 2, 6.3, (z + top.z) / 2)
      shaft.lookAt(top)
      shaft.rotateX(Math.PI / 2)
      light.visible = shaft.visible = w.step === 0
    })
    // Once the pins are out, the edge lifts
    const lift = w.step === 1 || w.phase === 'won' ? w.n.push! / 130 : 0, up = w.phase === 'won' ? 1 : lift
    bowl.rotation.x = rim.rotation.x = -up * .3
    bowl.position.set(0, up * 2.1, -up * 1.2)
    rim.position.copy(bowl.position)
    warm.intensity = w.step ? 40 + up * 160 : 0
    const [hx, hz] = w.step ? RIM : HINGES[w.n.hinge ?? 0]!
    sign.position.set(hx * .97, .12 + Math.abs(Math.sin(t * 3)) * .1, hz * .97)
    sign.scale.setScalar(1 + Math.sin(t * 5) * .08)
    if (Math.random() < .12) puffs.puff({ at: [(Math.random() - .5) * 14, 2 + Math.random() * 5, (Math.random() - .5) * 14], spread: .1, count: 1, size: [.05, .1], life: [2, 4], tone: '#ffe6b8', alpha: .5, lift: -.02, drag: .1 })
  } }
}

// ------------------------------------------------------------------ the freezer: thin ice over the deep, peas, a door that falls shut

function freezer({ mats, puffs, act }: Tools): Dressing {
  const b = new Build(), p = props(b, mats), group = new Group(), secret: Object3D[] = []
  const snow = mats.powder('#f4fbff', { sparkle: 1.2, shadow: '#a9c8e8' }), ice = mats.ice({ clear: .3 }), frost = mats.powder('#dcecf8', { sparkle: .5, shadow: '#8fb4d8' }), wall = mats.ice({ clear: .12, tone: '#a8d4ee' })
  const drift = (x: number, z: number, w: number, d: number, seed: number) => b.add(snow, bend(new PlaneGeometry(w, d, 60, 50), (v) => {
    const u = v.x, q = -v.y, e = Math.min(1, (w / 2 - Math.abs(u)) * .9, (d / 2 - Math.abs(q)) * .9)
    v.set(u, (Math.sin(u * .9 + seed) * Math.cos(q * .7 + seed) * .1 + Math.sin(u * 2.3) * .03) * Math.max(0, e) - (1 - Math.max(0, e)) * .2, q)
  }), x, .02, z)
  b.block(frost, -26, -.3, 10, 10.4, -3, -.05, .2)
  drift(-26, -.3, 20, 20.6, 1)
  b.block(ice, 15, 0, 11, 9.4, -3, 0, .16)
  // Deep blue below
  b.box(mats.plain('#06203a', .4, .06), -6, -6, 0, 21, .5, 21, 0)
  for (let i = 0; i < 26; i++) b.ball(ice, -16 + i * .83, -3.6 - (i % 4) * .3, (i * 5.3 % 17) - 8.5, .8 + (i % 3) * .4, { s: [1.4, .5, 1], ry: i })
  // A chest freezer: he bends over its back edge
  b.box(wall, -4, 1, -12.3, 66, 9, 3.4, .5).box(wall, -37.2, 1, 0, 3.4, 9, 28, .5).box(mats.gloss('#e8eef2'), -4, 5.9, -12.5, 67, .9, 4.4, .35).box(mats.gloss('#e8eef2'), -37.4, 5.9, 0, 4.4, .9, 29, .35)
  for (let i = 0; i < 44; i++) {
    const long = 1 + (i * 7 % 10) * .28
    b.can(wall, -30 + i * 1.32, 5.5 - long / 2, -10.4, .2, .02, long)
  }
  for (let i = 0; i < 9; i++) {
    const x = -33 + i * 2.1 + (i > 3 ? 40 : 0)
    if (i % 3 === 0) b.box(p.gloss(['#3fa05a', '#d8482c', '#2f6f9a'][i / 3]!), x, 7.9, -12.6, 2, 3.4, 2.6, .5, { ry: .1 * i })
    else if (i % 3 === 1) b.can(p.gloss('#f2e6cc'), x, 7.3, -12.6, 1, .9, 2).can(p.gloss('#8a4a6a'), x, 8.4, -12.6, 1.06, 1.06, .3)
    else for (let n = 0; n < 5; n++) b.box(ice, x - .6 + n % 2 * 1.1, 6.9 + Math.floor(n / 2) * 1.1, -12.4, 1.1, 1.1, 1.1, .16, { ry: n })
  }
  const tray = find(act, 'tray')[0]!, tub = find(act, 'tub')[0]!, packet = find(act, 'packet')[0]!, fish = find(act, 'fish')[0]!
  b.block(p.gloss('#2f8fd0'), tray.x, tray.z, tray.a, tray.b, 0, tray.hi, .25)
  for (let i = 0; i < 8; i++) b.box(ice, tray.x - 1.55 + (i % 4) * 1.03, tray.hi - .1, tray.z - .55 + Math.floor(i / 4) * 1.1, .82, .5, .85, .14)
  b.lathe(p.gloss('#f2b8c8'), [[0, 0], [1.7, 0], [1.9, 2.4], [0, 2.4]], tub.x, 0, tub.z).lathe(p.gloss('#8a3a5a'), [[1.98, 2.35], [1.98, 2.9], [1.8, 3], [0, 3]], tub.x, 0, tub.z)
  b.add(p.gloss('#2f9a4a'), bend(slab(packet.a * 2, packet.hi, packet.b * 2, .7), (v) => {
    v.z *= 1 + Math.sin(v.x * 2 + v.y) * .08
    v.x *= 1 + Math.sin(v.y * 3) * .03
  }), packet.x, packet.hi / 2, packet.z).add(p.plain('#f2f8ec'), new SphereGeometry(1, 24, 16), packet.x, 1.8, packet.z - packet.b - .02, { s: [1.3, .9, .12] })
  for (let i = 0; i < 5; i++) b.ball(mats.once('pea', () => mats.gloss('#5fc03a', { rough: .25 })), packet.x - .5 + i * .26, 1.8 + Math.sin(i * 2) * .25, packet.z - packet.b - .12, .22)
  b.block(p.gloss('#3a6a9a'), fish.x, fish.z, fish.a, fish.b, 0, fish.hi, .14).box(p.plain('#f2e6cc'), fish.x, 1.2, fish.z + fish.b + .02, 2.6, 1, .06, .02)
  // The way out, with the warm kitchen behind it
  const frame = mats.steel('#c8d4dc', { rough: .25 })
  for (const way of [-1, 1]) b.block(frame, 25.6, way * 7.4, .7, 4.6, 0, 9, .2)
  b.box(frame, 25.6, 10.5, 0, 1.4, 3.2, 24, .2)
  for (let i = 0; i < 16; i++) b.can(wall, 24.9, 8.4 - (i * 7 % 5) * .2, -7.5 + i, .16, .02, 1 + (i * 7 % 5) * .35)
  const latch = new Build(), lp = props(latch, mats)
  latch.can(lp.gloss('#e2452b'), 0, 1, 0, .26, .32, 2).ball(lp.brass, 0, 2.2, 0, .42).box(lp.iron, 0, .15, 0, 1.3, .3, 1.3, .1)
  const lever = latch.group()
  lever.position.set(22.6, 0, 4.4)
  const outside = solo(mats.glow('#ffb45a', 1.15), new PlaneGeometry(30, 20), 34, 6, 0)
  outside.rotation.y = -Math.PI / 2
  outside.castShadow = false
  group.add(b.group(), lever, outside, heap([ROOMS[act]!.piles![0]!]))
  const warm = new PointLight('#ffb060', 150, 26, 1.5)
  warm.position.set(27, 7, 0)
  group.add(warm)
  const block = mats.ice({ see: true, clear: .55 }), clearSlab = mats.ice({ clear: .5, tone: '#8fd0f0' }), veins: Mesh[] = []
  const all = movers((o, i) => {
    if (o.tag === 'slab') {
      const it = new Group()
      it.add(solo(clearSlab, slab(3.94, 1, 3.94, .14), 0, -.5, 0))
      // Cracks: on thin ice, and only the TV sees them before you stand on it
      const m = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: .4 }), much = uniform(0), thin = uniform(0), g = uv().sub(.5), a = f(g.x.atan(g.y)), r = f(g.length())
      const web = f(smoothstep(.06, .01, a.mul(1.43).add(mats.noise(uv().mul(.4).add(i * .13)).r.mul(2.2)).fract().sub(.5).abs().mul(r.mul(2).add(.2)))).max(f(smoothstep(.05, .01, r.mul(5).add(mats.noise(uv().mul(.5).add(i * .2)).r.mul(1.4)).fract().sub(.5).abs())))
      m.colorNode = ink('#0a3a66') as never
      m.opacityNode = web.mul(f(much).max(f(thin).mul(f(mats.marks.seer)).mul(.6))).mul(smoothstep(.5, .42, g.x.abs().max(g.y.abs()))) as never
      mats.own(m)
      const vein = solo(m, new PlaneGeometry(3.9, 3.9), 0, .02, 0)
      vein.rotation.x = -Math.PI / 2
      vein.castShadow = false
      vein.userData = { much, thin }
      veins[i] = vein
      it.add(vein)
      return it
    }
    if (o.tag === 'cube') {
      const it = solo(block, slab(2.7, 2.7, 2.7, .2), 0, -1.35, 0), g = new Group()
      it.renderOrder = 3
      g.add(it)
      return g
    }
    if (o.tag === 'door') return built((c) => {
      c.box(frame, 0, -4, 0, .9, 8, 5.8, .3).box(p.iron, -.5, -4, -2.2, .3, 3, .5, .12)
      for (let n = 0; n < 7; n++) c.ball(snow, -.45, -7.2 + n * .9, 1.8 - (n % 3) * .5, .4, { s: [.4, 1, 1] })
    })
  }, (o, it, i, dt) => {
    if (o.tag === 'cube') it.rotation.y = Math.sin(performance.now() * .05) * .01 * (it.userData.hit ?? 0)
    void i
    void dt
  })
  group.add(all.group)
  return { group, hour: HOURS.cold, middle: 2, secret, update(frame, dt, t) {
    all.update(frame, dt)
    const { n } = frame.b
    veins.forEach((vein, i) => {
      const much = vein.userData.much as { value: number }, to = n['thin' + i] ? Math.min(1, (n['crack' + i] ?? 0) / 24) : 0;
      (vein.userData.thin as { value: number }).value = n['thin' + i] ? 1 : 0
      much.value += (to - much.value) * Math.min(1, dt * 10)
    })
    lever.rotation.x += ((n.latch ? .9 : 0) - lever.rotation.x) * Math.min(1, dt * 8)
    warm.intensity = 150 * (1 - .7 * Math.min(1, (n.shut ?? 0) / SHUT))
    if (Math.random() < .5) puffs.puff({ at: [(Math.random() - .5) * 46, 7 + Math.random() * 3, (Math.random() - .5) * 16], go: [-.4, -.9, 0], spread: .25, count: 1, size: [.04, .07], life: [4, 7], tone: '#ffffff', alpha: .9, lift: -.15, drag: .2 })
    if (n.blast) for (let i = 0; i < 3; i++) puffs.puff({ at: [18 - Math.random() * 3, .5 + Math.random() * 2, (Math.random() - .5) * 5], go: [-15, .5, 0], spread: 1.4, count: 2, size: [.5, 2.6], life: [.5, 1], tone: '#eaf8ff', alpha: .5, lift: 0, drag: 1 })
    else if (Math.random() < .25) puffs.puff({ at: [24 + Math.random() * 2, .2, (Math.random() - .5) * 8], go: [-1.6, .1, 0], spread: .2, count: 1, size: [.8, 3], life: [2, 3.4], tone: '#eaf6ff', alpha: .16, lift: .05, drag: .3 })
    void t
  } }
}

// ------------------------------------------------------------------ the boss: the stovetop at dusk

function stovetop({ mats, puffs, act }: Tools): Dressing {
  const b = new Build(), p = props(b, mats), group = new Group(), secret: Object3D[] = [], steel = mats.steel('#b8bcc4', { rough: .2 })
  const lit = uniform(1)
  const hob = mats.hob((q) => {
    let light = v3(vec3(0))
    for (const [x, z, r] of [[-10, 2, 3.4], [0, 4.6, 2.9], [10, 2, 3.4], [-6.5, -5, 2.6], [6.5, -5, 2.6]] as const) {
      const d = f(v2(q.sub(vec2(x, z))).length())
      light = v3(light.add(ink('#ff5a1a').mul(smoothstep(.1, .02, d.sub(r).abs()).mul(1.6).add(smoothstep(.06, .02, d.sub(r * .72).abs()).mul(.7)).add(smoothstep(r, 0, d).mul(.05))).mul(f(lit))))
    }
    return light
  })
  b.box(hob, 0, -.5, 0, 42, 1, 21, .1).box(steel, 0, -.6, 0, 43, 1, 22, .14)
  for (const way of [-1, 1]) b.box(mats.tiles(['#e8c890', '#dab878', '#f2dcae'], { plane: 'xz', size: [2.6, 2.6], wet: .3 }), way * 41, -.5, 0, 39, 1, 22, .1)
  for (let i = -2; i < 3; i++) b.can(p.gloss('#17181c'), i * 4, -1.4, 11.4, .9, 1, .8, { rx: Math.PI / 2 }).box(p.gloss('#e2452b'), i * 4, -1, 11.85, .18, .7, .1, .04)
  const pan = find(act, 'pan')[0]!, mug = find(act, 'mug')[0]!
  b.lathe(p.copper, [[0, 0], [1.6, 0], [1.8, .3], [1.8, 2.3], [1.9, 2.4], [1.7, 2.4], [1.65, .4], [0, .2]], pan.x, 0, pan.z).tube(p.iron, [[1.7, 1.9, 0], [3, 2.2, 0], [5, 2.4, 0]], .2, {}, pan.x, 0, pan.z, { ry: 2.6 })
  p.mug(mug.x, mug.z, mug.a, mug.hi, 0, '#c8a02a', .5)
  p.clutter(-25, 0, 0, -1, 31)
  p.clutter(25, 0, 0, 1, 32)
  // The soufflé on its stand, waiting behind him
  b.lathe(p.porcelain, [[0, 0], [4.2, 0], [4.4, .3], [4.6, 4.4], [4.9, 4.6], [4.9, 5], [4.4, 5]], 13, -.3, -26, {}, 72)
  for (let i = 0; i < 28; i++) b.box(p.porcelain, 13 + Math.cos(i * .2244) * 4.52, 2, -26 + Math.sin(i * .2244) * 4.52, .3, 3.8, .34, .12, { ry: -i * .2244 })
  b.add(mats.butter('#e8a040', { melt: .05 }), bend(new SphereGeometry(4.5, 72, 40, 0, Math.PI * 2, 0, Math.PI / 2), (v) => {
    const k = 1 + Math.sin(v.x * 1.4) * .04 + Math.cos(v.z * 1.9) * .05
    v.y = v.y * .85 * k + 1
  }), 13, 4.4, -26)
  group.add(b.group())
  const glow = new PointLight('#ff6a24', 90, 30, 1.4), back = new PointLight('#ff8a3a', 400, 44, 1.5)
  glow.position.set(0, -3.2, 2)
  back.position.set(-4, -7, -17)
  group.add(glow, back)
  const gold = mats.butter('#ffd24a', { melt: 1 }), pools = DISHES.map(([x, z], i) => {
    const pool = solo(gold, bend(new CircleGeometry(3.1, 72), (v) => {
      const a = Math.atan2(v.y, v.x), r = Math.hypot(v.x, v.y), k = 1 + Math.sin(a * 3 + i) * .09 + Math.sin(a * 7 + i * 2) * .05
      v.set(v.x * k, v.y * k, .1 * (1 - (r / 3.1) ** 4))
    }), x, .01, z)
    pool.rotation.x = -Math.PI / 2
    pool.castShadow = false
    group.add(pool)
    return pool
  })
  const all = movers((o) => {
    if (o.tag.startsWith('dish')) return built((c) => {
      c.lathe(p.porcelain, [[0, -.95], [1, -.95], [1.3, -.72], [1.35, -.4], [1.28, -.36], [1.1, -.66], [0, -.7]]).box(gold, 0, -.33, 0, 1.6, .7, 1.5, .14).box(gold, .25, .02, .1, 1, .12, .9, .05, { ry: .4 })
    })
    if (o.tag === 'mill') return built((c) => {
      props(c, mats).mill(0, 0, o.a, o.hi, -o.hi, '#6a3420')
      c.ring(p.brass, 0, -o.hi * .55, 0, 1.28, .12, { rx: Math.PI / 2 })
    })
  }, (o, it, _i, dt) => {
    if (o.tag !== 'mill') return
    it.userData.fell = Math.min(1, (it.userData.fell ?? 0) + dt * 2)
    const k = it.userData.fell as number
    it.position.y += (1 - k) ** 2 * 16
  })
  group.add(all.group)
  return { group, hour: HOURS.dusk, middle: 0, secret, update(frame, dt, t) {
    all.update(frame, dt)
    const { n } = frame.b
    pools.forEach((pool, i) => {
      const to = n['wet' + i] ? 1 : .001
      pool.scale.setScalar(Math.max(.001, pool.scale.x + (to - pool.scale.x) * Math.min(1, dt * 7)))
      pool.visible = pool.scale.x > .01
    })
    glow.intensity = 130 + Math.sin(t * 8) * 10 + Math.sin(t * 13) * 6
    back.intensity = 420 + Math.sin(t * 11) * 40
    if (Math.random() < .4) puffs.puff({ at: [-22 + Math.random() * 44, 0, -11], go: [0, 3, 0], spread: .5, count: 1, size: [.8, 3], life: [.9, 1.8], tone: '#8a7a88', hot: '#ff7a2a', glow: 3, alpha: .3, lift: 2 })
  } }
}
