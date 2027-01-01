/** Draws the people, the cars and the cats. Every person is the same shape with other colours, and the shader swings the arms. */
import { DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { CAKE, carAt, cars, catAt, cats, people, whereIs, type Where } from '../folk'
import { clamp, ease } from '../maths'
import type { TownState } from '../room'
import { Clay, depthMaterial, FLAT, inkMaterial, LAMP, rgb } from './ink'
import type { Things } from './things'

const INK = '#151a2e', PAPER = '#fdfaf0'
/** A colour that belongs to the person and not to the shape. Blue is full and green is empty, which no ink here ever is. */
const own = (slot: number) => `#0${slot}00ff`
const COAT = own(1), LEGS = own(2), SKIN = own(3), HAIR = own(4)
const PARTS = { body: 0, head: 1, armL: 2, armR: 3, legL: 4, legR: 5, skirt: 6, mouth: 7 }
const PICK = 'if (ink.g < .002 && ink.b > .998) { float slot = floor(ink.r * 255. + .5); vInk.rgb = slot < 1.5 ? aCoat : slot < 2.5 ? aLegs : slot < 3.5 ? aSkin : aHair; }'
const TURN = `
mat3 rx(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }`

function body() {
  const c = new Clay()
  c.part = PARTS.body
  c.ball(0, 1.12, 0, .25, .36, .2, COAT, { n: 9, rows: 7 }).post(0, .76, 0, .2, .245, .32, 9, COAT, { bottom: true })
  c.part = PARTS.head
  c.post(0, 1.38, 0, .07, .07, .1, 6, SKIN).ball(0, 1.6, 0, .2, .21, .2, SKIN, { n: 10, rows: 8 }).ball(0, 1.66, .035, .215, .18, .205, HAIR, { n: 10, rows: 6 }).ball(0, 1.58, -.2, .035, .045, .04, SKIN, { n: 5, rows: 4 })
  for (const g of [-1, 1]) c.ball(g * .075, 1.63, -.185, .022, .03, .02, INK, { n: 6, rows: 4, kind: FLAT })
  c.part = PARTS.mouth
  c.ball(0, 1.5, -.175, .05, .06, .03, INK, { n: 7, rows: 5, kind: FLAT })
  for (const g of [-1, 1]) {
    c.part = g < 0 ? PARTS.armL : PARTS.armR
    c.post(g * .29, .86, 0, .06, .075, .46, 7, COAT).ball(g * .29, 1.32, 0, .085, .08, .085, COAT, { n: 7, rows: 4 }).ball(g * .29, .82, 0, .065, .075, .065, SKIN, { n: 7, rows: 5 })
    c.part = g < 0 ? PARTS.legL : PARTS.legR
    c.post(g * .11, .06, 0, .075, .095, .74, 7, LEGS).box(g * .11, 0, -.05, .15, .09, .28, INK)
  }
  c.part = PARTS.skirt
  c.post(0, .42, 0, .34, .2, .46, 10, COAT, { bottom: true })
  return c.done(true)
}
const PERSON_PARS = `${TURN}
attribute float part; attribute vec3 aCoat, aLegs, aSkin, aHair; attribute vec4 aStep; attribute vec4 aHold;`
/** aStep: where the legs are, how far they swing, sitting 0 to 1, skirt or not. aHold: left arm, right arm, head, mouth. */
const PERSON = `${PICK}
  float g = mod(part, 2.) > .5 ? 1. : -1.;
  if (part > 6.5) { transformed = aHold.w > .5 ? (transformed - vec3(0., 1.5, -.175)) * aHold.w + vec3(0., 1.5, -.175) : vec3(0., 1.5, 0.); }
  if (part > 5.5 && part < 6.5) { transformed = aStep.w > .5 ? transformed : vec3(0., .8, 0.); transformed.z -= aStep.z * (.8 - transformed.y) * .8; }
  else if (part > 3.5 && part < 5.5) {
    vec3 hip = vec3(0., .8, 0.); mat3 r = rx(mix(sin(aStep.x + g * 1.57) * aStep.y, 1.5, aStep.z));
    transformed = r * (transformed - hip) + hip; objectNormal = r * objectNormal;
  } else if (part > 1.5 && part < 3.5) {
    vec3 s = vec3(0., 1.33, 0.); mat3 r = rx((part < 2.5 ? aHold.x : aHold.y) - sin(aStep.x + g * 1.57) * aStep.y * .8);
    transformed = r * (transformed - s) + s; objectNormal = r * objectNormal;
  }
  if ((part > .5 && part < 1.5) || part > 6.5) {
    vec3 k = vec3(0., 1.4, 0.); mat3 r = rx(aHold.z);
    transformed = r * (transformed - k) + k; objectNormal = r * objectNormal;
  }`

function carShape(look: typeof cars[number]['look']) {
  const c = new Clay(), W = '#3b5794'
  const wheels = (a: number, b: number, r: number, w: number) => {
    for (const z of [a, b]) for (const g of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const q = (k: number, x: number): [number, number, number] => [g * x, r + Math.sin(k / 5 * Math.PI) * r, z + Math.cos(k / 5 * Math.PI) * r]
        const [a, b] = g > 0 ? [i + 1, i] : [i, i + 1], hub = (k: number): [number, number, number] => [g * (w + .01), r + (q(k, w)[1] - r) * .58, z + (q(k, w)[2] - z) * .58]
        c.quad(q(a, w), q(a, w - .2), q(b, w - .2), q(b, w), INK).tri([g * w, r, z], q(a, w), q(b, w), INK).tri([g * (w + .01), r, z], hub(a), hub(b), '#c9d2da')
      }
    }
  }
  const lamps = (z: number, back: number, y: number, x: number) => {
    for (const g of [-1, 1]) c.box(g * x, y, z, .28, .18, .06, PAPER, { kind: LAMP }).box(g * x, y, back, .24, .16, .06, '#d92b1e', { kind: FLAT })
  }
  if (look === 'bus') {
    c.box(0, .4, 0, 2.2, 2.9, 8.6, COAT, { top: PAPER, bottom: true }).box(0, 1.1, 0, 2.24, .62, 7.9, W, { kind: 30 }).box(0, 2.3, 0, 2.24, .62, 7.9, W, { kind: 45 }).box(0, 1.1, -4.28, 1.9, .9, .1, W, { kind: 30 }).box(0, 2.3, -4.28, 1.9, .6, .1, W, { kind: 45 }).box(0, 2.02, -4.3, 1.1, .24, .08, INK).box(0, 1.9, 0, 2.25, .1, 8, PAPER)
    wheels(-2.7, 2.6, .48, 1.12)
    lamps(-4.33, 4.33, .62, .8)
  } else if (look === 'van' || look === 'icecream') {
    c.box(0, .35, .5, 1.9, look === 'van' ? 1.9 : 1.75, 3.7, COAT, { top: look === 'van' ? COAT : '#f08ca8', bottom: true }).box(0, .35, -1.85, 1.86, .75, 1.1, COAT).quad([-.9, 1.1, -2.38], [-.9, 1.1, -2.38], [-.85, 2, -1.34], [-.85, 2, -1.34], W)
    c.quad([.92, 1.08, -2.36], [-.92, 1.08, -2.36], [-.86, 2, -1.34], [.86, 2, -1.34], W, 30).tri([-.93, 1.08, -2.3], [-.93, 1.08, -1.34], [-.87, 2, -1.34], W).tri([.93, 1.08, -1.34], [.93, 1.08, -2.3], [.87, 2, -1.34], W)
    if (look === 'icecream') {
      c.box(-.96, 1.05, .6, .06, .8, 1.9, W, { kind: 40 }).sheet([[-.98, 1.95, -.4], [-.98, 1.95, 1.6], [-1.5, 1.7, 1.6], [-1.5, 1.7, -.4]], '#d92b1e', PAPER).box(0, .75, .5, 1.94, .14, 3.72, '#f08ca8').post(0, 2.1, 1.2, .04, .24, .55, 9, '#e0aa5c').ball(0, 2.75, 1.2, .32, .28, .32, '#f08ca8', { n: 9, rows: 6 })
    } else c.box(0, 1.2, .6, 1.94, .2, 3.4, PAPER)
    wheels(-1.5, 1.6, .38, .98)
    lamps(-2.42, 2.36, .6, .66)
  } else {
    c.box(0, .3, 0, 1.75, .62, look === 'taxi' ? 4.1 : 3.9, COAT, { nip: .96, bottom: true }).box(0, .92, .2, 1.56, look === 'taxi' ? .68 : .6, 2.1, W, { nip: .8, kind: 25, top: COAT }).box(0, look === 'taxi' ? 1.6 : 1.5, .2, 1.24, .05, 1.66, COAT)
    for (const g of [-1, 1]) c.bar([g * .74, .92, .2], [g * .62, 1.52, .2], .05, COAT)
    if (look === 'taxi') c.box(0, 1.65, -.2, .5, .2, .2, '#ffcf21', { kind: LAMP })
    wheels(-1.25, 1.25, .34, .9)
    lamps(-1.97, 1.97, .56, .6)
  }
  return c.done()
}
function catShape() {
  const c = new Clay()
  c.ball(0, .3, 0, .12, .13, .28, COAT, { n: 8, rows: 7, shade: v => v > .3 && v < .6 ? LEGS : COAT })
  c.part = 1
  c.ball(0, .47, -.3, .12, .11, .11, COAT, { n: 8, rows: 6 }).ball(0, .44, -.4, .05, .04, .04, PAPER, { n: 6, rows: 4 })
  for (const g of [-1, 1]) c.tri([g * .1, .53, -.3], [g * .02, .55, -.32], [g * .08, .67, -.29], COAT).tri([g * .02, .55, -.32], [g * .1, .53, -.3], [g * .08, .67, -.29], LEGS).ball(g * .05, .5, -.395, .018, .022, .012, '#ffcf21', { n: 5, rows: 3, kind: FLAT })
  c.part = 2
  c.bar([0, .34, .24], [0, .58, .4], .03, COAT).bar([0, .58, .4], [.03, .78, .38], .028, LEGS)
  for (const g of [-1, 1]) for (const z of [-.17, .17]) {
    c.part = (g > 0) === (z > 0) ? 4 : 5
    c.post(g * .07, 0, z, .032, .04, .26, 5, COAT)
  }
  return c.done(true)
}
const M = new Matrix4(), Q = new Quaternion(), E = new Euler(0, 0, 0, 'YXZ'), AT = new Vector3(), ONE = new Vector3()

/** What somebody's hands and head are doing, and where their hat goes */
interface Seen { at: Where; hand: [number, number, number]; head: [number, number, number] }
export class Crowd {
  readonly group = new Group()
  readonly seen: Seen[] = []
  private folk: InstancedMesh
  private step; private hold
  private autos: { mesh: InstancedMesh; ids: number[] }[] = []
  private catMesh: InstancedMesh
  private catStep
  private arms = people.map(() => [0, 0, 0] as [number, number, number])

  constructor() {
    const g = body(), n = people.length, fresh = (size: number, many = n) => new InstancedBufferAttribute(new Float32Array(many * size), size)
    const tint = (many: number, tones: (i: number) => [string, string, string, string], geo: typeof g) => {
      for (const [k, name] of ['aCoat', 'aLegs', 'aSkin', 'aHair'].entries()) {
        const a = fresh(3, many)
        for (let i = 0; i < many; i++) a.setXYZ(i, ...rgb(tones(i)[k]!))
        geo.setAttribute(name, a)
      }
    }
    tint(n, i => [people[i]!.coat, people[i]!.legs, people[i]!.skin, people[i]!.hair], g)
    this.step = fresh(4).setUsage(DynamicDrawUsage)
    this.hold = fresh(4).setUsage(DynamicDrawUsage)
    g.setAttribute('aStep', this.step)
    g.setAttribute('aHold', this.hold)
    this.folk = new InstancedMesh(g, inkMaterial({ pars: PERSON_PARS, bend: PERSON }), n)
    this.folk.customDepthMaterial = depthMaterial({ pars: PERSON_PARS + '\nattribute vec4 ink; vec4 vInk;', bend: PERSON })
    for (const look of ['car', 'van', 'bus', 'icecream', 'taxi'] as const) {
      const ids = cars.filter(c => c.look === look).map(c => c.id), geo = carShape(look)
      tint(ids.length, i => [cars[ids[i]!]!.tone, INK, INK, INK], geo)
      const pars = 'attribute vec3 aCoat, aLegs, aSkin, aHair;', mesh = new InstancedMesh(geo, inkMaterial({ pars, bend: PICK }), ids.length)
      this.autos.push({ mesh, ids })
    }
    const k = catShape(), catPars = `${TURN}\nattribute float part; attribute vec3 aCoat, aLegs, aSkin, aHair; attribute vec4 aStep;`, catBend = `${PICK}
      if (aStep.z > .01 && part > .5 && part < 1.5) transformed += vec3(0., .2, .22) * aStep.z;
      else if (aStep.z > .01 && part > 3.5 && transformed.z < 0.) { transformed.y *= 1. + .5 * aStep.z; transformed.z += .1 * aStep.z; }
      else if (aStep.z > .01 && part < 3.5) { vec3 b = vec3(0., .12, .2); mat3 r = rx(aStep.z * .75); transformed = r * (transformed - b) + b; objectNormal = r * objectNormal; }
      if (part > 3.5) { vec3 h = vec3(0., .28, transformed.z > 0. ? .17 : -.17); mat3 r = rx(sin(aStep.x + (part > 4.5 ? 3.14 : 0.)) * aStep.y); transformed = r * (transformed - h) + h; }
      else if (part > 1.5) transformed.x += sin(uTime * 2.2 + aStep.w) * (transformed.y - .3) * .4;`
    tint(cats.length, i => [cats[i]!.tone, cats[i]!.stripe, INK, INK], k)
    this.catStep = fresh(4, cats.length).setUsage(DynamicDrawUsage)
    k.setAttribute('aStep', this.catStep)
    this.catMesh = new InstancedMesh(k, inkMaterial({ pars: catPars, bend: catBend }), cats.length)
    this.catMesh.customDepthMaterial = depthMaterial({ pars: catPars + '\nattribute vec4 ink; vec4 vInk;', bend: catBend })
    for (const mesh of [this.folk, this.catMesh, ...this.autos.map(a => a.mesh)]) {
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      mesh.castShadow = mesh.receiveShadow = true
      mesh.frustumCulled = false
      this.group.add(mesh)
    }
  }

  /** Put everybody where they are, with what they hold */
  update(s: TownState, t: number, dt: number, rain: number, things: Things) {
    for (const p of people) {
      const at = whereIs(p, s.people[p.id]!, t), { mind, since } = at, i = p.id, lies = at.stance === 'lie', sits = at.stance === 'sit', wave = Math.sin(t * 17 + i)
      const has = p.holds && s.hands[i]! <= t ? p.holds : undefined, hat = p.hat && s.heads[i]! <= t ? p.hat : undefined, brolly = s.brollies[i]! > t || (rain > .25 && i % 3 !== 0 && !lies && at.stance !== 'jog')
      // Where the arms want to be, and the head
      let left = .08, right = has || brolly ? 1.25 : .08, head = 0, mouth = 0, hop = 0, swing = at.run ? clamp(at.run / 2.6, .3, .95) : 0
      if (at.stance === 'work') left = right = 1 + Math.sin(t * 3 + i) * .5
      if (sits) left = .7
      if (mind === 'hit') {
        const shock = since < .7
        left = shock ? 2.5 : .2
        right = 2.6 + wave * .35
        head = shock ? .5 : .28
        mouth = 1
        hop = since < .5 ? Math.sin(since / .5 * Math.PI) * .35 : 0
      } else if (mind === 'rob' || mind === 'scare') {
        left = 2.8 + wave * .3
        right = 2.8 - wave * .3
        mouth = 1.2
        head = mind === 'rob' ? .3 : -.1
      } else if (mind === 'laugh') {
        right = 1.5
        left = .9
        mouth = .9
        hop = Math.abs(Math.sin(since * 9)) * .06
        head = .15
      } else if (mind === 'look') head = .55
      else if (mind === 'wave') {
        right = 2.7 + wave * .25
        head = .3
      } else if (mind === 'what') {
        left = right = .9
        head = -.35
      } else if (mind === 'smug') right = 1.6
      const a = this.arms[i]!
      a[0] = ease(a[0], left, 14, dt)
      a[1] = ease(a[1], right, 14, dt)
      a[2] = ease(a[2], head, 12, dt)
      const scale = p.size, seat = sits ? -.32 * scale : 0
      if (lies) {
        // On their back, feet to the sea
        M.compose(AT.set(at.x - Math.sin(at.h) * .9, at.y + .2, at.z + Math.cos(at.h) * .9), Q.setFromEuler(E.set(Math.PI / 2, -at.h, 0)), ONE.setScalar(scale))
        swing = 0
      } else M.compose(AT.set(at.x, at.y + seat + hop, at.z), Q.setFromEuler(E.set(at.run > 2 ? -.12 : 0, -at.h, 0)), ONE.setScalar(scale))
      this.folk.setMatrixAt(i, M)
      this.step.setXYZW(i, at.step / scale * 2.5, swing, sits ? 1 : 0, p.skirt ? 1 : 0)
      this.hold.setXYZW(i, a[0], a[1], a[2], mouth)
      const place = (x: number, y: number, z: number): [number, number, number] => {
        V.set(x, y, z).applyMatrix4(M)
        return [V.x, V.y, V.z]
      }
      const hand = place(.29, 1.33 - Math.cos(a[1]) * .5, -Math.sin(a[1]) * .5), top = place(0, 1.4 + Math.cos(a[2]) * .36, .36 * Math.sin(a[2]))
      this.seen[i] = { at, hand, head: top }
      const tilt = lies ? Math.PI / 2 : a[2]
      if (hat === 'glasses') things.put(hat, ...place(0, 1.4 + .24 * Math.cos(a[2]), .24 * Math.sin(a[2])), at.h, scale, tilt)
      else if (hat) things.put(hat, ...top, at.h, scale, tilt)
      if (has) things.put(has, hand[0], hand[1] + .02, hand[2], at.h, scale)
      if (brolly) things.put('brolly', hand[0], hand[1] + .75, hand[2], at.h, scale)
    }
    things.put('cakestand', CAKE.x, 0, CAKE.z)
    for (const [x, z] of [[9.4, -38.9], [63.4, 8.7], [-64.6, 21.7]] as const) things.put('post', x, 0, z, Math.PI)
    for (const { mesh, ids } of this.autos) {
      ids.forEach((id, i) => {
        const c = cars[id]!, at = carAt(c, s.loops[c.loop]!, t), shake = at.on ? Math.sin(t * 23 + id) * .006 : Math.sin(t * 40) * .012
        mesh.setMatrixAt(i, M.compose(AT.set(at.x, .02 + shake, at.z), Q.setFromEuler(E.set(0, -at.h, 0)), ONE.setScalar(1)))
      })
      mesh.instanceMatrix.needsUpdate = true
    }
    cats.forEach((c, i) => {
      const at = catAt(c, s.cats[i]!, t), leap = at.mind === 'pounce' ? Math.sin(clamp((at.since - .45) / .6) * Math.PI) : 0, crouch = at.mind === 'pounce' && at.since < .45 ? .75 : 1
      this.catMesh.setMatrixAt(i, M.compose(AT.set(at.x + Math.sin(at.h) * leap, at.y + leap * .9, at.z - Math.cos(at.h) * leap), Q.setFromEuler(E.set(leap * .4, -at.h, 0)), ONE.set(1.25, 1.25 * crouch, 1.25)))
      this.catStep.setXYZW(i, at.step * 9, at.sits || at.mind ? 0 : .6, at.sits && !at.mind ? 1 : 0, i * 2)
    })
    for (const mesh of [this.folk, this.catMesh]) mesh.instanceMatrix.needsUpdate = true
    for (const a of [this.step, this.hold, this.catStep]) a.needsUpdate = true
  }
}
const V = new Vector3()
