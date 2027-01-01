import { CatmullRomCurve3, Color, CylinderGeometry, InstancedMesh, Matrix4, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type Material } from 'three/webgpu'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { skin } from '../../spud/materials'
import { dice, lump } from '../../spud/potato'
import { bend, lathe, type Build } from './build'
import type { Mats } from './mats'

/** Things that lie around in kitchens. Each puts itself in a Build at a place, with the sizes the engine uses. */
export const props = (b: Build, mats: Mats) => {
  const steel = mats.once('steel', () => mats.steel()), cork = mats.once('cork', () => mats.timber('#c99a66', { gloss: .1, along: 'y' })), copper = mats.once('copper', () => mats.steel('#e08a54', { rough: .16, stain: .45, side: true })), brass = mats.once('brass', () => mats.steel('#e2b04a', { rough: .18 }))
  const porcelain = mats.once('porcelain', () => mats.gloss('#f6efe0', { speck: .35, side: true })), clear = mats.once('clear', () => mats.glass()), iron = mats.once('iron', () => mats.steel('#4a4a50', { rough: .42 })), leaf = mats.once('leaf', () => mats.plain('#4f8f34', .7, .08))
  const gloss = (tone: string) => mats.once('gloss' + tone, () => mats.gloss(tone, { side: true })), plain = (tone: string) => mats.once('plain' + tone, () => mats.plain(tone, .9)), oak = (tone = '#a9703e') => mats.once('oak' + tone, () => mats.timber(tone, { gloss: .5 }))
  return {
    steel, cork, copper, brass, porcelain, clear, iron, leaf, gloss, plain, oak,
    mug(x: number, z: number, r: number, h: number, y = 0, tone = '#2f6f9a', turn = .5) {
      b.lathe(mats.once('mug' + tone, () => mats.gloss(tone, { speck: .5, speckTone: '#f4efe0', side: true })), [[0, 0], [r * .9, 0], [r, .25], [r, h - .1], [r - .06, h], [r - .2, h - .05], [r - .24, .5], [0, .4]], x, y, z)
      b.add(mats.once('mug' + tone, () => mats.gloss(tone)), new TorusGeometry(h * .27, .26, 14, 40, Math.PI * 1.15), x + Math.cos(turn) * r * .96, y + h * .5, z - Math.sin(turn) * r * .96, { ry: turn, rz: -Math.PI * .575 })
      b.can(mats.once('coffee', () => mats.gloss('#3a1d10', { rough: .03 })), x, y + h - .75, z, r - .2, r - .2, .08)
    },
    /** A jar of spice with a cork lid you can stand on */
    jar(x: number, z: number, r: number, h: number, y: number, tone: string, label = '#f2e6cc') {
      b.lathe(clear, [[0, 0], [r * .93, 0], [r, .2], [r, h - 1], [r * .86, h - .62], [r * .86, h - .3]], x, y, z)
      b.add(plain(tone), bend(new CylinderGeometry(r * .93, r * .9, h - 1.5, 40, 4), (v) => {
        if (v.y > 0) v.y += Math.sin(v.x * 2.3 + v.z) * .12
      }), x, y + (h - 1.5) / 2 + .12, z)
      b.can(cork, x, y + h - .36, z, r, r * .95, .72).ring(brass, x, y + h - .78, z, r * .9, .07, { rx: Math.PI / 2 })
      b.add(plain(label), new CylinderGeometry(r + .02, r + .02, h * .36, 24, 1, true, -.75, 1.5), x, y + h * .4, z).add(plain(tone), new CylinderGeometry(r + .03, r + .03, h * .09, 24, 1, true, -.55, 1.1), x, y + h * .42, z)
    },
    bottle(x: number, z: number, r: number, h: number, y: number, tone: string, cap = '#f2e6cc') {
      b.lathe(mats.once('bottle' + tone, () => mats.gloss(tone, { rough: .05 })), [[0, 0], [r, 0], [r, h * .62], [r * .36, h * .8], [r * .36, h * .9], [0, h * .9]], x, y, z).can(gloss(cap), x, y + h * .93, z, r * .42, r * .42, h * .14)
      b.add(plain('#f2e6cc'), new CylinderGeometry(r + .02, r + .02, h * .3, 24, 1, true, -.9, 1.8), x, y + h * .32, z)
    },
    pin(x: number, z: number, half: number, r: number, y: number, c: number, s: number, tone = '#d29a5e') {
      const ry = -Math.atan2(s, c), at = half * .74
      b.add(mats.once('pin' + tone, () => mats.timber(tone, { gloss: .5 })), lathe([[0, -at], [r * .96, -at], [r, -at + .2], [r, at - .2], [r * .96, at], [0, at]], 48), x, y + r, z, { ry, rz: Math.PI / 2 })
      for (const way of [-1, 1]) b.add(gloss('#c8321f'), lathe([[0, 0], [r * .3, .02], [r * .42, .25], [r * .46, half * .18], [r * .3, half * .26], [0, half * .27]], 28), x + c * at * way, y + r, z + s * at * way, { ry: ry + (way < 0 ? Math.PI : 0), rz: -Math.PI / 2 })
    },
    plate(x: number, y: number, z: number, r: number, rim = '#2f6f9a') {
      b.lathe(porcelain, [[0, 0], [r * .55, 0], [r * .62, .06], [r, .26], [r - .03, .32], [r * .62, .14], [0, .1]], x, y, z).ring(gloss(rim), x, y + .285, z, r * .93, .028, { rx: Math.PI / 2, s: [1, 1, .5] })
    },
    egg(x: number, y: number, z: number, tone = '#e8c6a0', put = {}) {
      b.add(mats.once('egg' + tone, () => mats.plain(tone, .55)), bend(new SphereGeometry(.72, 28, 20), (v) => {
        v.y *= 1.28 + (v.y > 0 ? .12 : 0)
      }), x, y, z, put)
    },
    garlic(x: number, y: number, z: number, r: number) {
      b.add(mats.once('garlic', () => mats.gloss('#f2e8dc', { rough: .4 })), bend(new SphereGeometry(r, 64, 40), (v) => {
        const a = Math.atan2(v.z, v.x), up = v.y / r, k = 1 + Math.abs(Math.sin(a * 4)) * .12 * (1 - Math.abs(up))
        v.x *= k
        v.z *= k
        if (up > .55) {
          const t = (up - .55) / .45
          v.x *= 1 - t * .55
          v.z *= 1 - t * .55
          v.y += t * r * .55
        } else v.y *= .85
      }), x, y + r * .8, z)
    },
    tomato(x: number, y: number, z: number, r: number) {
      b.add(gloss('#d8341f'), bend(new SphereGeometry(r, 40, 28), (v) => {
        const a = Math.atan2(v.z, v.x), k = 1 + Math.sin(a * 5) * .035
        v.x *= k
        v.z *= k
        v.y = v.y * .82 - Math.exp(-(v.x * v.x + v.z * v.z) / (r * r) * 9) * r * .16 * Math.sign(v.y)
      }), x, y + r * .8, z)
      for (let i = 0; i < 5; i++) b.add(leaf, new SphereGeometry(.12, 8, 6), x + Math.cos(i * 1.26) * r * .24, y + r * 1.52, z + Math.sin(i * 1.26) * r * .24, { ry: -i * 1.26, s: [2.6, .25, .9] })
    },
    carrot(x: number, z: number, half: number, r: number, y: number, c: number, s: number) {
      const ry = -Math.atan2(s, c)
      b.add(mats.once('carrot', () => mats.plain('#e8772a', .5)), bend(new CylinderGeometry(r * .62, r, half * 2, 36, 40), (v) => {
        const k = 1 + Math.sin(v.y * 7) * .025 + Math.sin(v.y * 2.3) * .03
        v.x *= k
        v.z *= k
      }), x, y + r, z, { ry, rz: Math.PI / 2 }).ball(mats.once('carrot', () => mats.plain('#e8772a', .5)), x - c * half, y + r, z - s * half, r * .62).ball(mats.once('carrot', () => mats.plain('#e8772a', .5)), x + c * half, y + r, z + s * half, r)
      for (let i = 0; i < 7; i++) b.tube(leaf, [[0, 0, 0], [.7, .3 + i * .05, (i - 3) * .12], [1.7, .5 + (i % 3) * .25, (i - 3) * .36]], .07, { along: 8, around: 6 }, x + c * (half + r * .7), y + r, z + s * (half + r * .7), { ry })
    },
    mill(x: number, z: number, r: number, h: number, y: number, tone = '#7a4426') {
      b.lathe(mats.once('mill' + tone, () => mats.timber(tone, { along: 'y', gloss: .6 })), [[0, 0], [r, 0], [r, h * .1], [r * .8, h * .18], [r * .62, h * .4], [r * .74, h * .6], [r * .9, h * .66], [r * .9, h * .7], [r * .55, h * .73], [r * .78, h * .8], [r * .8, h * .9], [r * .4, h * .98], [0, h]], x, y, z).ball(brass, x, y + h + r * .1, z, r * .2)
    },
    eggs(x: number, y: number, z: number, ry = 0) {
      b.box(plain('#b8a58a'), x, y + .45, z, 7, .9, 3.6, .3, { ry })
      const c = Math.cos(ry), s = Math.sin(ry)
      for (let i = 0; i < 4; i++) for (const w of [-.85, .85]) {
        const u = (i - 1.5) * 1.65
        if (i !== 2 || w < 0) this.egg(x + c * u + s * w, y + 1.2, z - s * u + c * w, i % 2 ? '#e8c6a0' : '#f4e6d2')
      }
    },
    bread(x: number, y: number, z: number, ry = 0) {
      const crust = mats.once('crust', () => mats.plain('#b06a2c', .7)), c = Math.cos(ry), s = Math.sin(ry)
      b.add(crust, bend(new SphereGeometry(2.3, 64, 40), (v) => {
        v.x *= 2.1
        v.y = Math.max(-1.2, v.y * .85)
        v.y += v.y > 0 ? Math.max(0, .22 - Math.abs(((v.x + v.z * .7 + 9) % 1.9) - .95) * .5) * -1.3 : 0
      }), x, y + 1.2, z, { ry })
      for (let i = 0; i < 3; i++) b.add(plain('#f0d8a8'), bend(new CylinderGeometry(1.9, 1.9, .55, 36), (v) => {
        v.z = Math.max(-1.35, v.z)
      }), x + c * (5.7 + i * .85), y + 1.35 - i * .08, z - s * (5.7 + i * .85), { ry, rz: Math.PI / 2 + .1 + i * .12 })
    },
    /** Glowing way out, as deep as it is high */
    exit(x: number, y: number, z: number, w: number, h: number, tone = '#3fbf5a') {
      const enamel = mats.once('exit' + tone, () => mats.gloss(tone))
      b.box(enamel, x, y + h + .25, z, 2.2, .7, w + 1.3, .18)
      for (const way of [-1, 1]) b.box(enamel, x, y + h / 2, z + way * (w / 2 + .3), 2.2, h + .1, .7, .18)
      b.box(iron, x + .5, y + .04, z, 2, .1, w, .03)
      for (const way of [-1, 1]) for (const up of [.35, h - .1]) b.ball(brass, x - 1.13, y + up, z + way * (w / 2 + .3), .13)
    },
    /** Two rows of shapes for the edge of the picture */
    clutter(x: number, y: number, z: number, way: number, seed = 1) {
      const roll = dice(seed)
      this.bread(x + way * 5, y, z - 4, .4 * way)
      this.eggs(x + way * 3.5, y, z + 3.6, -.2 * way)
      for (let i = 0; i < 4; i++) this.tomato(x + way * (.6 + roll(0, 1.6)), y, z - .6 + i * .9 - roll(0, .6), roll(.75, 1.05))
      this.garlic(x + way * 1.4, y, z - 6.6, 1)
      this.bottle(x + way * 10.5, z + 1.4, 1.2, 6.4, y, '#1f4a2c')
      this.jar(x + way * 12.6, z - 1.5, 1.5, 4.4, y, '#c8562a')
    }
  }
}
/** A heap of ordinary potatoes. From far away you can't tell a hero from the rest, and that is the idea. */
export function heap(piles: [number, number, number][], y = 0) {
  const shape = lump({ detail: 36, size: [.92, .74, .7], lumps: .18, eyes: 7 }), m = skin('#b98350', { scale: 1.1 }), all: Matrix4[] = [], tones: Color[] = [], roll = dice(9), q = new Quaternion(), axis = new Vector3()
  for (const [x, z, r] of piles) {
    if (r < .5) continue
    for (let i = 0; i < 15; i++) {
      // Around the middle, so there is room for one more
      const layer = i < 10 ? 0 : 1, a = i * 2.4 + roll(-.3, .3), far = layer ? r * .8 : r * (.72 + roll(0, .36)), s = roll(.44, .58)
      q.setFromAxisAngle(axis.set(roll(-1, 1), roll(-1, 1), roll(-1, 1)).normalize(), roll(0, 6))
      all.push(new Matrix4().compose(new Vector3(x + Math.cos(a) * far, y + s * .66 + layer * .62, z + Math.sin(a) * far), q, new Vector3(s, s, s)))
      tones.push(new Color().setScalar(roll(.72, 1.1)).multiply(new Color(1, roll(.9, 1), roll(.82, 1))))
    }
  }
  const o = new InstancedMesh(shape, m, Math.max(1, all.length))
  all.forEach((t, i) => {
    o.setMatrixAt(i, t)
    o.setColorAt(i, tones[i]!)
  })
  o.count = all.length
  o.castShadow = o.receiveShadow = true
  o.frustumCulled = false
  return o
}
export const rope = (points: [number, number, number][], r: number) => new TubeGeometry(new CatmullRomCurve3(points.map(p => new Vector3(...p))), 30, r, 10)
export const slab = (w: number, h: number, d: number, r = .1) => new RoundedBoxGeometry(w, h, d, 4, r)
export type Props = ReturnType<typeof props>
export type { Material }
