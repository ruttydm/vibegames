/** The birds: built from a few numbers each, and moved in the shader. One shape for each kind, however many fly around. */
import { DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three'
import { BIRDS, bird, type BirdId } from '../birds'
import { clamp, ease, mix } from '../maths'
import { blend, Clay, depthMaterial, FLAT, inkMaterial, rgb } from './ink'

type P = [number, number, number]
const INK = '#151a2e'
interface Plumage {
  /** Body length without the tail, height and width */
  long: number; tall: number; wide: number
  back: string; belly: string; head: string; neck: string; wing: string; tip: string; under: string; bar?: string; tail: string; tailEnd?: string; beak: string; leg: string; eye: string
  /** Size of the head, and how far it sticks out */
  skull: number; neckLong: number; neckUp: number
  bill: [long: number, tall: number, hook: number]
  /** How deep the wing is at the body, and how far its tip lies back */
  chord: number; sweep: number; fingers: number
  tailLong: number; tailWide: number; fork: number
  legs: number
  face?: 'owl' | 'cheek' | 'mask' | 'parrot'
}
const LOOKS: Record<BirdId, Plumage> = {
  pigeon: { long: .52, tall: .25, wide: .25, back: '#d5d9e8', belly: '#a5acc6', head: '#67708f', neck: '#3f9a7a', wing: '#c9cee0', tip: '#4a5270', under: '#e4e7f1', bar: INK, tail: '#8f97b5', tailEnd: INK, beak: '#f6cdb8', leg: '#e0503c', eye: '#f08a24', skull: .095, neckLong: .13, neckUp: .14, bill: [.1, .035, .2], chord: .32, sweep: .18, fingers: 3, tailLong: .28, tailWide: .2, fork: 0, legs: .12 },
  sparrow: { long: .3, tall: .2, wide: .19, back: '#a5683a', belly: '#e9dfc9', head: '#8a8f9c', neck: '#7a4226', wing: '#8a5230', tip: '#4a2f2a', under: '#d9c7a8', bar: '#fdfaf0', tail: '#5d4030', beak: INK, leg: '#c98a5a', eye: INK, skull: .1, neckLong: .07, neckUp: .09, bill: [.06, .045, .1], chord: .24, sweep: .1, fingers: 2, tailLong: .2, tailWide: .12, fork: .12, legs: .1, face: 'cheek' },
  gull: { long: .66, tall: .27, wide: .27, back: '#fdfaf0', belly: '#fdfaf0', head: '#fdfaf0', neck: '#fdfaf0', wing: '#a9b6c6', tip: INK, under: '#eef1f2', tail: '#fdfaf0', beak: '#ffcf21', leg: '#f0937a', eye: '#ffcf21', skull: .12, neckLong: .14, neckUp: .14, bill: [.18, .05, .5], chord: .31, sweep: .26, fingers: 1, tailLong: .26, tailWide: .2, fork: 0, legs: .17 },
  magpie: { long: .46, tall: .23, wide: .22, back: INK, belly: '#fdfaf0', head: INK, neck: INK, wing: '#2a5fa8', tip: '#fdfaf0', under: '#27335e', bar: INK, tail: '#1f7a6a', tailEnd: INK, beak: INK, leg: INK, eye: '#fdfaf0', skull: .1, neckLong: .1, neckUp: .11, bill: [.13, .05, .2], chord: .32, sweep: .06, fingers: 4, tailLong: .62, tailWide: .13, fork: -.3, legs: .17 },
  swift: { long: .42, tall: .17, wide: .17, back: '#3d3544', belly: '#4b4252', head: '#3d3544', neck: '#e9dfc9', wing: '#3d3544', tip: '#2a2533', under: '#5d5266', tail: '#2a2533', beak: INK, leg: '#3d3544', eye: INK, skull: .085, neckLong: .06, neckUp: .03, bill: [.045, .03, .3], chord: .2, sweep: .52, fingers: 0, tailLong: .24, tailWide: .09, fork: .5, legs: .04 },
  goose: { long: .88, tall: .4, wide: .38, back: '#8a6f5a', belly: '#e9dfc9', head: INK, neck: INK, wing: '#7a6250', tip: '#3d3544', under: '#c7b49c', bar: '#e9dfc9', tail: INK, tailEnd: '#fdfaf0', beak: INK, leg: INK, eye: '#fdfaf0', skull: .115, neckLong: .42, neckUp: .42, bill: [.17, .07, .1], chord: .42, sweep: .14, fingers: 4, tailLong: .22, tailWide: .2, fork: 0, legs: .24, face: 'mask' },
  owl: { long: .46, tall: .3, wide: .3, back: '#e0aa5c', belly: '#fdfaf0', head: '#e0aa5c', neck: '#f4e3c4', wing: '#e6b86e', tip: '#b98142', under: '#fdfaf0', bar: '#a9adb8', tail: '#e0aa5c', tailEnd: '#b98142', beak: '#f2b48a', leg: '#f4e3c4', eye: INK, skull: .18, neckLong: .1, neckUp: .13, bill: [.05, .04, .8], chord: .42, sweep: .04, fingers: 3, tailLong: .18, tailWide: .18, fork: 0, legs: .18, face: 'owl' },
  parrot: { long: .5, tall: .25, wide: .24, back: '#d92b1e', belly: '#d92b1e', head: '#d92b1e', neck: '#d92b1e', wing: '#ffcf21', tip: '#2457c5', under: '#e9785c', bar: '#2f9a5a', tail: '#2457c5', tailEnd: '#d92b1e', beak: INK, leg: '#8d8f99', eye: INK, skull: .125, neckLong: .09, neckUp: .13, bill: [.12, .1, 1.3], chord: .31, sweep: .12, fingers: 3, tailLong: .6, tailWide: .13, fork: -.35, legs: .12, face: 'parrot' }
}
/** Which part of the body a corner belongs to; the body itself is 0. Left is odd, right is even. */
const INNER = 1, OUTER = 3, HEAD = 5, TAIL = 6, LEG = 7, FOLDED = 9

interface Joints { shoulder: P; wrist: number; neck: P; tail: P; hip: P }
function build(id: BirdId): { g: BufferGeometry; joints: Joints; top: number } {
  const k = LOOKS[id], half = bird(id).span / 2, c = new Clay(), { long, tall, wide } = k, n = 10
  // The body: rings from the breast to the tail
  const rings: [z: number, y: number, rx: number, ry: number][] = [[-.5, .1, .02, .02], [-.44, .08, .55, .55], [-.28, .02, .9, .92], [-.05, 0, 1, 1], [.2, .02, .84, .8], [.4, .06, .5, .46], [.52, .1, .2, .16]]
  const at = ([z, y, rx, ry]: typeof rings[number], i: number): P => [Math.cos(i / n * 6.2832) * rx * wide / 2, y * tall + Math.sin(i / n * 6.2832) * ry * tall / 2, z * long], out = ([,,rx, ry]: typeof rings[number], i: number, lean: number): P => [Math.cos(i / n * 6.2832) / (rx * wide), Math.sin(i / n * 6.2832) / (ry * tall), lean]
  rings.slice(0, -1).forEach((a, r) => {
    const b = rings[r + 1]!
    for (let i = 0; i < n; i++) {
      const up = Math.sin((i + .5) / n * 6.2832), tone = up > -.2 ? r < 2 && k.neck !== k.back ? k.neck : k.back : k.belly, lean = (r - 2.4) * 1.2
      c.tri(at(a, i), at(b, i + 1), at(b, i), tone, 0, [out(a, i, lean), out(b, i + 1, lean + 1), out(b, i, lean + 1)]).tri(at(a, i), at(a, i + 1), at(b, i + 1), tone, 0, [out(a, i, lean), out(a, i + 1, lean), out(b, i + 1, lean + 1)])
    }
  })
  // Neck and head turn together
  const neck: P = [0, tall * .12, -long * .36], far = -long * .36 - k.neckLong, high = tall * .1 + k.neckUp, s = k.skull
  c.part = HEAD
  {
    const steps = k.neckUp > .3 ? 5 : 3
    for (let j = 0; j < steps; j++) {
      const p = (u: number): { o: P; r: number } => ({ o: [0, mix(neck[1] - .02, high, u ** (k.neckUp > .3 ? .8 : 1)), mix(neck[2], far, u < .5 && k.neckUp > .3 ? u * 1.5 : k.neckUp > .3 ? .75 + (u - .5) * .5 : u)], r: mix(Math.min(tall, wide) * (k.neckUp > .3 ? .3 : .42), s * .8, Math.min(1, u * 1.3)) }), a = p(j / steps), b = p((j + 1) / steps)
      for (let i = 0; i < n; i++) {
        const q = ({ o, r }: typeof a, i: number): P => [o[0] + Math.cos(i / n * 6.2832) * r, o[1] + Math.sin(i / n * 6.2832) * r * .8, o[2] - Math.sin(i / n * 6.2832) * r * .55], m = (i: number): P => [Math.cos(i / n * 6.2832), Math.sin(i / n * 6.2832), -.3]
        c.tri(q(a, i), q(a, i + 1), q(b, i + 1), k.neck, 0, [m(i), m(i + 1), m(i + 1)]).tri(q(a, i), q(b, i + 1), q(b, i), k.neck, 0, [m(i), m(i + 1), m(i)])
      }
    }
    c.ball(0, high, far, s, s * .95, s * 1.12, k.head, { n: 10, rows: 7, shade: k.face === 'cheek' ? v => v > .55 ? '#e9dfc9' : k.head : undefined })
    const [bl, bt, hook] = k.bill, tip: P = [0, high - .02 - bt * hook, far - s - bl], y0 = high - .015, z0 = far - s * .82
    if (k.face !== 'owl') {
      const w = bt * .9
      c.tri([-w, y0, z0], [0, y0 + bt, z0], tip, k.beak).tri([0, y0 + bt, z0], [w, y0, z0], tip, k.beak).tri([w, y0, z0], [0, y0 - bt, z0], tip, blend(k.beak, INK, .3)).tri([0, y0 - bt, z0], [-w, y0, z0], tip, blend(k.beak, INK, .3))
      if (id === 'gull') c.ball(0, high - .05, far - s - bl * .62, .026, .02, .026, '#d92b1e', { n: 5, rows: 3 })
      if (hook > 1) c.ball(0, y0 + bt * .2, z0 - bl * .22, w * 1.05, bt * 1.1, bl * .55, k.beak, { n: 7, rows: 5 })
    } else {
      // A heart for a face
      for (const g of [-1, 1]) c.ball(g * s * .42, high + .01, far - s * .5, s * .52, s * .74, s * .62, '#fdfaf0', { n: 9, rows: 6 })
      c.tri([-.03, y0 + .02, far - s * 1.1], [.03, y0 + .02, far - s * 1.1], [0, y0 - .07, far - s * 1.2], k.beak)
    }
    if (k.face === 'mask') for (const g of [-1, 1]) c.ball(g * s * .55, high - s * .25, far + s * .1, s * .52, s * .55, s * .6, '#fdfaf0', { n: 7, rows: 5 })
    if (k.face === 'parrot') for (const g of [-1, 1]) c.ball(g * s * .5, high, far - s * .35, s * .58, s * .6, s * .5, '#fdfaf0', { n: 7, rows: 5 })
    const ex = k.face === 'owl' ? s * .42 : s * .86, ez = k.face === 'owl' ? far - s * 1.02 : far - s * .42, er = k.face === 'owl' ? .036 : .026 + s * .05
    for (const g of [-1, 1]) {
      const light = k.eye !== INK
      c.ball(g * ex * (k.face === 'parrot' ? 1.12 : 1), high + s * .22, ez, er, er, er, k.eye, { n: 7, rows: 5, kind: FLAT })
      if (light) c.ball(g * (ex + er * .55), high + s * .22, ez - er * .35, er * .62, er * .62, er * .62, INK, { n: 6, rows: 4, kind: FLAT })
      else c.ball(g * (ex + er * .5), high + s * .22 + er * .4, ez - er * .5, er * .36, er * .36, er * .36, '#fdfaf0', { n: 5, rows: 3, kind: FLAT })
    }
  }
  // Wings. Seen from above, the front edge is at -z.
  const wrist = half * .44, x0 = wide * .28, front = -long * .24, ch = k.chord
  for (const g of [-1, 1] as const) {
    const sheet = (part: number, points: [number, number, number][], tone: string, under: string) => {
      c.part = part + (g > 0 ? 1 : 0)
      const list = points.map(([x, y, z]) => [x * g, y, z] as P)
      if (g > 0) c.sheet(list, under, tone)
      else c.sheet(list, tone, under)
    }
    const y = .015, lift = .035, back = front + ch
    // The arm: a thick front, covers and flight feathers
    sheet(INNER, [[x0 - .06, y, front], [x0 - .06, y + lift, front + ch * .28], [wrist, y + lift, front - ch * .02 + ch * .26], [wrist, y, front - ch * .1]], blend(k.wing, k.back, .6), k.under)
    sheet(INNER, [[x0 - .06, y + lift, front + ch * .28], [x0 - .04, y, front + ch * .68], [wrist, y, front + ch * .6], [wrist, y + lift, front + ch * .24]], k.wing, k.under)
    sheet(INNER, [[x0 - .04, y, front + ch * .68], [x0 - .02, y - .01, back], [wrist, y - .01, front + ch * .93], [wrist, y, front + ch * .6]], k.bar ?? blend(k.wing, k.tip, .35), blend(k.under, INK, .14))
    // The hand, with fingers at the end
    const s0 = k.sweep * half, tipX = half, mid = mix(wrist, tipX, .55), zf = (x: number) => front - ch * .1 + s0 * ((x - wrist) / (tipX - wrist)) ** 1.5
    sheet(OUTER, [[wrist, y, front - ch * .1], [wrist, y, front + ch * .6], [mid, y, zf(mid) + ch * .56], [mid, y, zf(mid)]], k.wing, k.under)
    sheet(OUTER, [[wrist, y, front + ch * .6], [wrist, y - .01, front + ch * .93], [mid, y - .01, zf(mid) + ch * .8], [mid, y, zf(mid) + ch * .56]], k.bar ?? k.tip, blend(k.under, INK, .14))
    if (k.fingers) {
      sheet(OUTER, [[mid, y, zf(mid)], [mid, y, zf(mid) + ch * .8], [mix(mid, tipX, .45), y, zf(mix(mid, tipX, .45)) + ch * .62], [mix(mid, tipX, .5), y, zf(mix(mid, tipX, .5))]], k.tip, blend(k.tip, k.under, .4))
      const count = k.fingers + 2
      for (let i = 0; i < count; i++) {
        const u = i / count, a = mix(mid, tipX, .44), root = zf(a) + ch * .6 * u, w = ch * .6 / count * .8, reach = tipX * (1 - .05 * Math.abs(i - 1)), z = zf(tipX) + ch * .62 * u
        sheet(OUTER, [[a, y, root], [a, y, root + w * 1.3], [reach - .04, y + .006 * i, z + w * .9], [reach, y + .006 * i, z + w * .2]], k.tip, blend(k.tip, k.under, .35))
      }
    } else sheet(OUTER, [[mid, y, zf(mid)], [mid, y, zf(mid) + ch * .8], [mix(mid, tipX, .6), y, zf(mix(mid, tipX, .6)) + ch * .36], [tipX, y, zf(tipX) + .04], [mix(mid, tipX, .6), y, zf(mix(mid, tipX, .6))]], k.tip, blend(k.tip, k.under, .3))
    // Folded, when it sits
    const w = wide * .5 + .012, f = (z: number, v: number, o = 0): P => [w * (1 - .35 * Math.max(0, z / long)) * (1 - .28 * v * v) + o - .02, tall * .34 * v + .02, z]
    sheet(FOLDED, [f(-long * .34, .3, .005), f(-long * .2, -.55, .012), f(long * .28, -.25, .012), f(long * .28, .75, .005), f(-long * .2, .95, .004)], k.wing, k.wing)
    if (k.bar) sheet(FOLDED, [f(long * .02, -.45, .018), f(long * .08, -.42, .018), f(long * .2, .7, .012), f(long * .13, .78, .012)], k.bar, k.bar)
    sheet(FOLDED, [f(long * .22, -.3, .012), f(long * .62, .25, -.03), f(long * .68, .5, -.05), f(long * .22, .8, .004)], k.tip, k.tip)
  }
  // A tail that opens like a fan: every feather knows how far out it is
  c.part = TAIL
  const tz = long * .42, ty = tall * .12, count = 7
  for (let i = 0; i < count; i++) {
    const u = (i - (count - 1) / 2) / ((count - 1) / 2), w = k.tailWide / count * 1.5, l = k.tailLong * (1 + k.fork * (Math.abs(u) - .5)), x = u * k.tailWide * .5, e = .82, lower = -Math.abs(u) * .012
    const p = (q: number, side: number): P => [x * (.35 + .65 * q) + side * w * (.4 + .4 * q), ty + lower + .002 * i, tz + l * q]
    c.sheet([p(0, -1), p(e, -1), p(e, 1), p(0, 1)], k.tail, blend(k.tail, k.under, .4)).sheet([p(e, -1), p(1, -.7), p(1, .7), p(e, 1)], k.tailEnd ?? k.tail, k.tailEnd ?? blend(k.tail, k.under, .4))
  }
  for (const g of [-1, 1]) {
    c.part = LEG + (g > 0 ? 1 : 0)
    const x = g * wide * .22, y0 = -tall * .38, y1 = -tall * .45 - k.legs, w = .009 + k.legs * .035
    c.bar([x, y0, .01], [x, y1, .01], w, k.leg)
    for (const a of [-.55, 0, .55]) c.bar([x, y1 + .01, .01], [x + Math.sin(a) * .1, y1 + .005, -.1 * Math.cos(a) - .01], w * .75, k.leg)
    c.bar([x, y1 + .01, .01], [x, y1 + .005, .06], w * .75, k.leg)
  }
  return { g: c.done(true), joints: { shoulder: [x0 - .05, .03, front + ch * .3], wrist, neck, tail: [0, ty, tz], hip: [wide * .22, -tall * .36, .01] }, top: tall * .45 + k.legs }
}

const PARS = ({ shoulder, wrist, neck, tail, hip }: Joints) => `
attribute float part; attribute vec4 aWing; attribute vec4 aPose; attribute vec4 aStep; attribute vec4 aMess;
varying vec4 vMess; varying vec3 vOwn;
mat3 tx(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
mat3 ty(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
mat3 tz(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
void bend(inout vec3 p, inout vec3 n) {
  float side = mod(part, 2.) > .5 ? -1. : 1.;
  float open = 1. - aWing.w;
  if (part > ${INNER - .5} && part < ${HEAD - .5}) {
    if (part > ${OUTER - .5}) {
      vec3 w = vec3(side * ${wrist.toFixed(3)}, .03, ${shoulder[2].toFixed(3)});
      mat3 r = tz(side * aWing.y) * ty(-side * aWing.z * 1.5);
      p = r * (p - w) + w; n = r * n;
    }
    vec3 s = vec3(side * ${shoulder[0].toFixed(3)}, ${shoulder[1].toFixed(3)}, ${shoulder[2].toFixed(3)});
    mat3 r = tz(side * aWing.x) * ty(-side * aWing.z * .55);
    p = r * (p - s) * step(.02, open) * mix(.45, 1., open) + s; n = r * n;
  } else if (part > ${FOLDED - .5}) p *= step(open, .6);
  else if (part > ${LEG - .5}) {
    vec3 h = vec3(side * ${hip[0].toFixed(3)}, ${hip[1].toFixed(3)}, ${hip[2].toFixed(3)});
    mat3 r = tx(aStep.y > .5 ? sin(aStep.x + side * 1.57) * .75 * aStep.z : mix(0., 1.45, aStep.w));
    p = r * (p - h) + h; n = r * n;
  } else if (part > ${TAIL - .5}) {
    vec3 t = vec3(${tail.map(v => v.toFixed(3)).join(', ')});
    p.x = p.x * mix(1., 2.5, aPose.w * clamp((p.z - t.z) * 4., 0., 1.));
    p.y += abs(p.x) * aPose.w * -.1;
    mat3 r = tx(aPose.z); p = r * (p - t) + t; n = r * n;
  } else if (part > ${HEAD - .5}) {
    vec3 k = vec3(${neck.map(v => v.toFixed(3)).join(', ')});
    mat3 r = ty(aPose.y) * tx(aPose.x); p = r * (p - k) + k; n = r * n;
    p.z -= aStep.y * sin(aStep.x * 2.) * .045 * aStep.z;
  }
}`
const BEND = 'bend(transformed, objectNormal);'

/** How one bird holds itself right now */
export interface Pose {
  x: number; y: number; z: number; h: number; pitch: number; bank: number
  /** Wings: up from the body, the hand on top of that, swept back 0 to 1, folded 0 to 1 */
  arm: number; hand: number; sweep: number; fold: number
  head: [pitch: number, yaw: number]
  tail: [pitch: number, fan: number]
  step: number; walking: number; tuck: number
  size: number
  /** Somebody else's opinion on its feathers: an ink and how much */
  mess?: [string, number]
}
class Flock {
  readonly mesh: InstancedMesh
  readonly feet: number
  private wing; private pose; private step; private mess
  constructor(readonly id: BirdId, readonly most: number) {
    const { g, joints, top } = build(id), pars = PARS(joints), make = (n: number) => new InstancedBufferAttribute(new Float32Array(most * n), n).setUsage(DynamicDrawUsage)
    this.feet = top
    this.wing = make(4)
    this.pose = make(4)
    this.step = make(4)
    this.mess = make(4)
    g.setAttribute('aWing', this.wing)
    g.setAttribute('aPose', this.pose)
    g.setAttribute('aStep', this.step)
    g.setAttribute('aMess', this.mess)
    const paint = 'float spot = sin(vOwn.x * 31.) * sin(vOwn.z * 23. + 1.) + sin(vOwn.x * 17. + vOwn.z * 11.) * .6; base = mix(base, vMess.rgb, step(1.45 - vMess.a * 1.25, spot) * step(.02, vMess.a) * step(.1, n.y));'
    this.mesh = new InstancedMesh(g, inkMaterial({ pars, bend: 'vMess = aMess; vOwn = position; ' + BEND, paintPars: 'varying vec4 vMess; varying vec3 vOwn;', paint }), most)
    this.mesh.customDepthMaterial = depthMaterial({ pars, bend: BEND })
    this.mesh.castShadow = this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.mesh.count = 0
  }
  put(p: Pose) {
    const i = this.mesh.count
    if (i >= this.most) return
    const s = p.size
    M.compose(AT.set(p.x, p.y + (this.feet - .12) * s * (1 - p.tuck), p.z), Q.setFromEuler(E.set(p.pitch, -p.h, -p.bank, 'YXZ')), SIZE.setScalar(s))
    this.mesh.setMatrixAt(i, M)
    this.wing.setXYZW(i, p.arm, p.hand, p.sweep, p.fold)
    this.pose.setXYZW(i, p.head[0], p.head[1], p.tail[0], p.tail[1])
    this.step.setXYZW(i, p.step, p.walking > .05 ? 1 : 0, Math.min(1, p.walking), p.tuck)
    const [r, g, b] = p.mess ? rgb(p.mess[0]) : [0, 0, 0]
    this.mess.setXYZW(i, r, g, b, p.mess?.[1] ?? 0)
    this.mesh.count++
  }
  done() {
    if (!this.mesh.count) return
    this.mesh.instanceMatrix.needsUpdate = true
    for (const a of [this.wing, this.pose, this.step, this.mess]) a.needsUpdate = true
  }
}
const M = new Matrix4(), Q = new Quaternion(), E = new Euler(), AT = new Vector3(), SIZE = new Vector3()

/** All birds of every kind */
export class Aviary {
  readonly group = new Group()
  private flocks = new Map<BirdId, Flock>()
  constructor(private most = 40) {}
  private flock(id: BirdId) {
    let it = this.flocks.get(id)
    if (!it) {
      this.flocks.set(id, it = new Flock(id, this.most))
      this.group.add(it.mesh)
    }
    return it
  }
  begin() {
    for (const { mesh } of this.flocks.values()) mesh.count = 0
  }
  put(id: BirdId, pose: Pose) {
    this.flock(id).put(pose)
  }
  end() {
    for (const flock of this.flocks.values()) flock.done()
  }
  /** Make every shape now, and not when the first one flies by */
  prepare() {
    for (const { id } of BIRDS) this.flock(id)
  }
}

/** What moves a bird: where it is and what it does. The feathers follow from that. */
export interface Moves { id: BirdId; x: number; y: number; z: number; h: number; g: number; bank: number; v: number; mode: string; beat: number; tuck: number; pace: number; roll?: number; dizzy?: number; up?: number; brake?: boolean; size?: number; mess?: [string, number] }
/** Turns moves into a pose, and remembers a little so nothing jumps */
export class Puppet {
  readonly pose: Pose = { x: 0, y: 0, z: 0, h: 0, pitch: 0, bank: 0, arm: 0, hand: 0, sweep: 0, fold: 1, head: [0, 0], tail: [0, 0], step: 0, walking: 0, tuck: 0, size: 1 }
  /** Since when it sits still, and where it looks */
  private still = 0
  private gaze = [0, 0]
  private next = 0
  private wave = 0
  private phase = 9
  private last = 0
  constructor(private seed = Math.random() * 9) {}
  move(m: Moves, dt: number, t: number) {
    const p = this.pose, b = bird(m.id), fly = m.mode === 'air' || m.mode === 'tumble', long = b.rhythm * 1.45
    Object.assign(p, { x: m.x, y: m.y, z: m.z, size: m.size ?? 1, mess: m.mess })
    p.h = m.h
    // A wing beat: down fast, up slower. Beats that follow each other become one movement.
    if (m.beat < this.last) this.phase = this.phase < long ? Math.max(0, this.phase - long) : 0
    this.last = m.beat
    this.phase += dt
    const k = this.phase / long, on = k < 1 ? 1 : 0, beat = k < 1 ? Math.cos(Math.PI * 2 * k ** .82) : 1
    this.wave = ease(this.wave, on, on ? 30 : 9, dt)
    p.fold = ease(p.fold, fly ? 0 : 1, fly ? 22 : 9, dt)
    const ruffle = Math.sin(t * 9 + this.seed) * .02 + Math.sin(t * 3.1 + this.seed) * .03, slow = fly ? clamp(1.25 - m.v / b.cruise) : 0
    const rest = .1 + .14 * slow + (m.up ?? 0) * .012 + ruffle, big = mix(.62, .95, slow)
    p.arm = m.mode === 'tumble' ? Math.sin(t * 23) * .9 : mix(rest, beat * big + .12, this.wave)
    p.hand = m.mode === 'tumble' ? Math.cos(t * 19) * .8 : mix(.05 + .1 * slow - .1 * m.tuck, (k < 1 ? Math.sin(Math.PI * 2 * k ** .82) : 0) * -.62 + .1, this.wave)
    p.sweep = ease(p.sweep, fly ? clamp(m.tuck * .95 + clamp((m.v - b.cruise) / 30) * .5) : 0, 9, dt)
    p.pitch = fly ? m.g * .82 + slow * .55 * (m.brake ? 1.5 : 1) : m.mode === 'water' ? .02 : .12
    if (m.mode === 'tumble') p.pitch = Math.sin(t * 7) * .8
    p.bank = m.bank + (m.roll ? m.roll * Math.PI * 2 : 0)
    p.tuck = ease(p.tuck, fly ? m.brake && slow > .35 ? .25 : 1 : m.mode === 'water' ? 1 : 0, 8, dt)
    p.tail = [fly ? -.1 - slow * .45 + (m.brake ? -.3 : 0) : -.05, ease(p.tail[1], fly ? clamp(.15 + slow * .9 + Math.abs(m.bank) * .4) : .03, 8, dt)]
    p.walking = fly ? 0 : clamp(m.pace / 1.2)
    p.step += dt * (b.hops ? 13 : 11) * (m.pace / b.walk)
    if (b.hops && p.walking > .1) p.y += Math.abs(Math.sin(p.step * .5)) * .1
    // Looks around when it has time
    this.still = fly || m.pace > .1 ? 0 : this.still + dt
    this.next -= dt
    if (this.next < 0) {
      this.next = .5 + Math.random() * 1.9
      this.gaze = this.still > .4 ? [(Math.random() - .55) * .7, (Math.random() - .5) * 2.1] : [0, 0]
    }
    if (fly || m.pace > .1) this.gaze = [-p.pitch * .75, clamp(m.bank * .4, -.4, .4)]
    p.head = [ease(p.head[0], this.gaze[0]!, 16, dt), ease(p.head[1], this.gaze[1]!, 16, dt)]
    return p
  }
}
