/** Everything small: what can be eaten, carried, worn or dropped. One shape for each kind, drawn as often as needed. */
import { DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import type { Kind } from '../rules'
import { blend, Clay, FLAT, glass, inkMaterial } from './ink'

type P = [number, number, number]
const INK = '#151a2e', PAPER = '#fdfaf0', RED = '#d92b1e', SUN = '#ffcf21'
export type Shape = Kind | 'egg' | 'chick' | 'brolly' | 'cakestand' | 'post' | 'nest1' | 'nest2' | 'nest3' | 'nest4' | 'nest5'
const disc = (c: Clay, r: number, y: number, tone: string, n = 12, h = .04) => c.post(0, y, 0, r, r, h, n, tone, { bottom: true })
/** A bowl of twigs, more of it with every twig */
const nest = (stage: number) => (c: Clay) => {
  const n = [5, 9, 13, 17, 22][stage - 1]!
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = .3 + (i % 4) * .035, y = .03 + Math.floor(i / 6) * .055, b = a + 1.5 + (i % 3) * .2
    c.bar([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * (r + .03), y + .03, Math.sin(b) * (r + .03)], .016, ['#8a5a38', '#6b4630', '#a5744a'][i % 3]!)
  }
  if (stage > 2) c.post(0, .01, 0, .28, .3, .05, 9, '#a5744a')
}
/** A few sizes are larger than life. You look at them from a roof. */
const SHAPES: Record<Shape, (c: Clay) => void> = {
  nest1: nest(1), nest2: nest(2), nest3: nest(3), nest4: nest(4), nest5: nest(5),
  twig: c => void c.bar([-.32, .03, 0], [.3, .05, .04], .022, '#8a5a38').bar([.02, .04, 0], [.2, .1, -.14], .014, '#8a5a38').ball(.22, .11, -.15, .04, .015, .06, '#4f9a4c', { n: 5, rows: 3 }),
  key: (c) => {
    for (let i = 0; i < 8; i++) c.bar([-.14 + Math.cos(i / 4 * Math.PI) * .09, .03, Math.sin(i / 4 * Math.PI) * .09], [-.14 + Math.cos((i + 1) / 4 * Math.PI) * .09, .03, Math.sin((i + 1) / 4 * Math.PI) * .09], .018, SUN)
    c.bar([-.05, .03, 0], [.26, .03, 0], .018, SUN).bar([.2, .03, 0], [.2, .03, .08], .018, SUN).bar([.25, .03, 0], [.25, .03, .07], .018, SUN)
  },
  ring: (c) => {
    for (let i = 0; i < 9; i++) c.bar([Math.cos(i / 4.5 * Math.PI) * .1, .1 + Math.sin(i / 4.5 * Math.PI) * .1, 0], [Math.cos((i + 1) / 4.5 * Math.PI) * .1, .1 + Math.sin((i + 1) / 4.5 * Math.PI) * .1, 0], .018, SUN)
    c.ball(0, .25, 0, .06, .05, .06, '#9ecbd6', { n: 6, rows: 4, kind: FLAT })
  },
  spoon: c => void c.bar([-.05, .03, 0], [.3, .03, 0], .018, '#c9d2da').ball(-.13, .035, 0, .1, .025, .065, '#dfe6ea', { n: 8, rows: 4 }),
  coin: c => void c.post(0, 0, 0, .12, .12, .03, 10, '#e6a92a', { top: SUN }),
  letter: c => void c.box(0, .02, 0, .42, .02, .28, PAPER, { bottom: true }).tri([-.21, .045, -.14], [0, .045, .04], [.21, .045, -.14], '#e9dfc9').box(.13, .04, .07, .08, .008, .08, RED),
  pants: c => void c.sheet([[-.26, .3, 0], [-.3, 0, 0], [-.08, -.02, 0], [0, .1, 0], [.08, -.02, 0], [.3, 0, 0], [.26, .3, 0]].reverse() as P[], PAPER, PAPER).sheet([[-.26, .3, .01], [-.27, .24, .01], [.27, .24, .01], [.26, .3, .01]], RED, RED).ball(-.12, .12, .01, .04, .04, .01, RED, { n: 6, rows: 3 }).ball(.13, .14, .01, .04, .04, .01, RED, { n: 6, rows: 3 }),
  sock: c => void c.sheet([[-.07, .36, 0], [-.07, .08, 0], [0, -.02, 0], [.2, -.02, 0], [.22, .07, 0], [.07, .12, 0], [.07, .36, 0]], '#2f7fd6', '#2f7fd6').sheet([[-.075, .36, .01], [-.075, .29, .01], [.075, .29, .01], [.075, .36, .01]], PAPER, PAPER).sheet([[-.075, .36, -.01], [.075, .36, -.01], [.075, .29, -.01], [-.075, .29, -.01]], PAPER, PAPER),
  shirt: c => void c.sheet([[-.2, .46, 0], [-.42, .32, 0], [-.34, .2, 0], [-.22, .28, 0], [-.22, -.1, 0], [.22, -.1, 0], [.22, .28, 0], [.34, .2, 0], [.42, .32, 0], [.2, .46, 0]], '#e9785c', '#e9785c'),
  gnome: (c) => {
    c.post(0, 0, 0, .2, .16, .3, 8, '#2f7fd6').box(0, 0, 0, .34, .06, .3, INK).ball(0, .4, 0, .13, .13, .13, '#f2b48a', { n: 8, rows: 6 }).ball(0, .32, -.07, .13, .15, .09, PAPER, { n: 7, rows: 5 }).post(0, .46, 0, .15, 0, .36, 8, RED).ball(0, .41, -.14, .035, .035, .035, '#e9785c', { n: 5, rows: 3 })
    for (const g of [-1, 1]) c.ball(g * .05, .44, -.12, .018, .018, .018, INK, { n: 5, rows: 3, kind: FLAT }).bar([g * .17, .27, 0], [g * .2, .1, -.1], .035, '#2f7fd6')
  },
  cone: c => void c.box(0, 0, 0, .5, .05, .5, '#f0882c').post(0, .05, 0, .19, .13, .22, 9, '#f0882c').post(0, .27, 0, .13, .1, .14, 9, PAPER).post(0, .41, 0, .1, .04, .24, 9, '#f0882c'),
  ball: c => void c.ball(0, .2, 0, .2, .2, .2, PAPER, { n: 10, rows: 8, shade: (v, i) => (Math.round(v * 7) * 3 + i) % 5 === 0 ? INK : PAPER }),
  flower: (c) => {
    c.bar([0, 0, 0], [0, .26, 0], .014, '#4f9a4c')
    for (let i = 0; i < 6; i++) c.ball(Math.cos(i * 1.047) * .07, .28, Math.sin(i * 1.047) * .07, .05, .02, .05, RED, { n: 5, rows: 3 })
    c.ball(0, .29, 0, .035, .03, .035, SUN, { n: 5, rows: 3 })
  },
  tophat: (c) => {
    disc(c, .3, 0, INK)
    c.post(0, .03, 0, .19, .2, .32, 12, INK).post(0, .05, 0, .196, .196, .07, 12, RED)
  },
  cap: c => void c.ball(0, .02, 0, .2, .17, .2, '#2f7fd6', { n: 10, rows: 6 }).sheet([[-.14, .05, -.13], [.14, .05, -.13], [.12, .03, -.34], [-.12, .03, -.34]], '#1f5fa8', '#1f5fa8').ball(0, .19, 0, .03, .02, .03, PAPER, { n: 5, rows: 3 }),
  sunhat: (c) => {
    disc(c, .38, .01, '#f3dca0', 14, .03)
    c.ball(0, .05, 0, .2, .16, .2, '#f3dca0', { n: 10, rows: 6 }).post(0, .04, 0, .206, .2, .05, 10, '#e9785c')
  },
  helmet: (c) => {
    disc(c, .25, .01, SUN, 12, .025)
    c.ball(0, .03, 0, .21, .19, .22, SUN, { n: 10, rows: 6 }).box(0, .1, 0, .06, .13, .4, '#e6a92a')
  },
  wig: (c) => {
    c.ball(0, .04, .03, .22, .17, .22, '#e9dfc9', { n: 9, rows: 6, soft: false })
    for (const g of [-1, 1]) for (let i = 0; i < 3; i++) c.ball(g * .2, -.02 - i * .1, .05, .07, .055, .09, i % 2 ? '#d8ccb0' : '#e9dfc9', { n: 6, rows: 4 })
  },
  glasses: (c) => {
    for (const g of [-1, 1]) c.box(g * .1, -.05, -.2, .15, .1, .02, INK, { bottom: true }).bar([g * .18, 0, -.2], [g * .19, 0, .02], .012, INK)
    c.bar([-.05, .01, -.2], [.05, .01, -.2], .012, INK)
  },
  phone: c => void c.box(0, .02, 0, .2, .03, .36, INK, { bottom: true }).box(0, .051, 0, .17, .004, .3, '#9ecbd6', { kind: FLAT }),
  chips: (c) => {
    c.quad([-.13, 0, .1], [.13, 0, .1], [.18, .24, .13], [-.18, .24, .13], RED).quad([.13, 0, -.1], [-.13, 0, -.1], [-.18, .3, -.13], [.18, .3, -.13], RED).quad([.13, 0, .1], [.13, 0, -.1], [.18, .3, -.13], [.18, .24, .13], '#b8241a').quad([-.13, 0, -.1], [-.13, 0, .1], [-.18, .24, .13], [-.18, .3, -.13], '#b8241a').quad([-.16, .2, .12], [.16, .2, .12], [.16, .2, -.12], [-.16, .2, -.12], '#e6a92a')
    for (let i = 0; i < 9; i++) c.bar([-.12 + (i % 3) * .12, .12, -.08 + Math.floor(i / 3) * .08], [-.15 + (i % 3) * .15, .34 + (i * 7 % 5) * .022, -.1 + Math.floor(i / 3) * .09], .024, i % 2 ? SUN : '#f6d86a')
  },
  icecream: c => void c.post(0, .22, 0, .1, 0, -.22, 8, '#e0aa5c').post(0, 0, 0, 0, .1, .24, 8, '#e0aa5c').ball(0, .28, 0, .13, .12, .13, '#f08ca8', { n: 9, rows: 6 }).ball(.02, .42, 0, .1, .09, .1, PAPER, { n: 8, rows: 5 }).bar([.05, .42, 0], [.12, .6, 0], .022, '#8a5a38').ball(-.03, .51, 0, .03, .03, .03, RED, { n: 5, rows: 3 }),
  sandwich: c => void c.tri([-.2, 0, .12], [.2, 0, .12], [0, 0, -.2], '#e0aa5c').tri([-.2, .15, .12], [.2, .15, .12], [0, .15, -.2], '#f4e3c4').quad([-.2, 0, .12], [.2, 0, .12], [.2, .05, .12], [-.2, .05, .12], '#f4e3c4').quad([-.22, .05, .14], [.22, .05, .14], [.22, .075, .14], [-.22, .075, .14], '#4f9a4c').quad([-.2, .075, .12], [.2, .075, .12], [.2, .1, .12], [-.2, .1, .12], SUN).quad([-.2, .1, .12], [.2, .1, .12], [.2, .15, .12], [-.2, .15, .12], '#f4e3c4').quad([.2, 0, .12], [0, 0, -.2], [0, .15, -.2], [.2, .15, .12], '#c98a4a').quad([0, 0, -.2], [-.2, 0, .12], [-.2, .15, .12], [0, .15, -.2], '#c98a4a'),
  crust: c => void c.ball(0, .06, 0, .18, .07, .11, '#c98a4a', { n: 8, rows: 5, soft: false }).ball(.03, .09, .02, .13, .05, .08, '#f4e3c4', { n: 7, rows: 4 }),
  apple: c => void c.post(0, 0, 0, .11, .05, .1, 8, RED).post(0, .1, 0, .05, .05, .08, 8, '#f4e3c4').post(0, .18, 0, .05, .11, .08, 8, RED).bar([0, .26, 0], [.03, .36, 0], .012, '#6b4630'),
  berries: (c) => {
    for (let i = 0; i < 9; i++) c.ball(Math.cos(i * 2.4) * .1 * Math.sqrt(i / 5), .07 + (i % 3) * .05, Math.sin(i * 2.4) * .1 * Math.sqrt(i / 5), .055, .055, .055, i % 2 ? '#6a3f86' : '#4a2a66', { n: 6, rows: 4 })
    c.ball(.1, .17, 0, .09, .015, .05, '#4f9a4c', { n: 5, rows: 3 })
  },
  grapes: (c) => {
    for (let i = 0; i < 12; i++) c.ball(Math.cos(i * 2.4) * .09 * (1 - i / 14), .22 - i * .016, Math.sin(i * 2.4) * .09 * (1 - i / 14), .05, .05, .05, i % 3 ? '#7fb13c' : '#9cc957', { n: 6, rows: 4 })
  },
  worm: (c) => {
    for (let i = 0; i < 7; i++) c.ball(-.18 + i * .06, .04 + Math.max(0, Math.sin(i * 1.2)) * .05, Math.sin(i * 1.4) * .03, .042, .04, .04, i === 2 ? '#f2a08a' : '#e9785c', { n: 6, rows: 4 })
  },
  fish: c => void c.ball(0, .09, 0, .28, .09, .07, '#8fb0c4', { n: 10, rows: 6, shade: v => v > .5 ? '#dfe9ee' : '#6f95ad' }).sheet([[.24, .09, 0], [.42, .2, 0], [.38, .09, 0], [.42, -.01, 0]], '#6f95ad', '#6f95ad').ball(-.2, .12, .05, .02, .02, .02, INK, { n: 5, rows: 3, kind: FLAT }).ball(-.2, .12, -.05, .02, .02, .02, INK, { n: 5, rows: 3, kind: FLAT }),
  cake: c => void c.tri([-.15, .2, .13], [.15, .2, .13], [0, .2, -.2], PAPER).quad([-.15, 0, .13], [.15, 0, .13], [.15, .09, .13], [-.15, .09, .13], '#f4e3c4').quad([-.15, .09, .13], [.15, .09, .13], [.15, .12, .13], [-.15, .12, .13], RED).quad([-.15, .12, .13], [.15, .12, .13], [.15, .2, .13], [-.15, .2, .13], '#f08ca8').quad([.15, 0, .13], [0, 0, -.2], [0, .2, -.2], [.15, .2, .13], '#f4e3c4').quad([0, 0, -.2], [-.15, 0, .13], [-.15, .2, .13], [0, .2, -.2], '#f4e3c4').ball(0, .23, .04, .045, .045, .045, RED, { n: 6, rows: 4 }),
  croissant: (c) => {
    for (let i = -3; i <= 3; i++) c.ball(i * .06, .07, Math.abs(i) * .035 - .04, .05, .075 - Math.abs(i) * .013, .075 - Math.abs(i) * .011, i % 2 ? '#d9963f' : '#e9b25f', { n: 7, rows: 5 })
  },
  beans: c => void c.post(0, 0, 0, .12, .12, .26, 10, '#2f9fb4', { top: '#f0882c' }).post(0, .05, 0, .123, .123, .13, 10, PAPER).ball(.03, .27, .02, .035, .02, .025, '#d9642a', { n: 5, rows: 3 }).ball(-.05, .27, -.02, .035, .02, .025, '#d9642a', { n: 5, rows: 3 }),
  egg: c => void c.ball(0, .17, 0, .13, .17, .13, '#eef1e4', { n: 10, rows: 8, shade: (v, i) => (Math.round(v * 9) * 5 + i * 3) % 11 === 0 ? '#a5b0a0' : '#eef1e4' }),
  chick: (c) => {
    c.ball(0, .16, 0, .15, .14, .16, SUN, { n: 9, rows: 6 }).ball(0, .34, -.05, .12, .12, .12, SUN, { n: 9, rows: 6 }).tri([-.05, .33, -.15], [0, .37, -.15], [0, .33, -.26], '#f0882c').tri([0, .37, -.15], [.05, .33, -.15], [0, .33, -.26], '#f0882c').tri([.05, .31, -.15], [-.05, .31, -.15], [0, .29, -.25], RED).bar([0, .45, -.03], [.03, .53, -.01], .012, SUN).bar([0, .45, -.03], [-.03, .52, 0], .012, SUN)
    for (const g of [-1, 1]) c.ball(g * .07, .38, -.14, .022, .026, .02, INK, { n: 6, rows: 4, kind: FLAT }).ball(g * .15, .19, .01, .04, .08, .1, '#e6b94a', { n: 6, rows: 4 })
  },
  brolly: (c) => {
    c.bar([0, -.7, 0], [0, .42, 0], .02, INK)
    for (let i = 0; i < 8; i++) {
      const p = (k: number): P => [Math.cos(k / 4 * Math.PI) * .78, .12, -Math.sin(k / 4 * Math.PI) * .78]
      c.sheet([p(i), p(i + 1), [0, .42, 0]], i % 2 ? RED : PAPER, i % 2 ? blend(RED, INK, .2) : '#e9dfc9')
    }
  },
  cakestand: (c) => {
    c.post(0, 0, 0, .75, .7, .82, 12, PAPER).post(0, .82, 0, .78, .78, .05, 14, '#e9dfc9').post(0, .87, 0, .5, .5, .4, 14, PAPER).post(0, 1.24, 0, .52, .52, .05, 14, '#f08ca8').post(0, 1.29, 0, .2, .2, .42, 10, PAPER).post(0, 1.7, 0, .22, .22, .05, 10, '#f08ca8').post(-.06, 1.75, 0, .05, 0, .22, 6, PAPER).ball(-.06, 1.97, 0, .035, .035, .035, '#eab58c', { n: 5, rows: 3 }).post(.06, 1.75, 0, .05, .04, .18, 6, INK).ball(.06, 1.97, 0, .035, .035, .035, '#96602f', { n: 5, rows: 3 })
  },
  post: c => void c.post(0, 0, 0, .28, .28, 1.35, 12, RED).ball(0, 1.35, 0, .32, .16, .32, '#b8241a', { n: 12, rows: 5 }).box(0, 1.02, -.27, .3, .06, .06, INK, { bottom: true }).box(0, .6, -.275, .24, .22, .02, PAPER, { kind: glass(.99) })
}
const M = new Matrix4(), Q = new Quaternion(), E = new Euler(0, 0, 0, 'YXZ'), AT = new Vector3(), SIZE = new Vector3()

export class Things {
  readonly group = new Group()
  private meshes = new Map<Shape, InstancedMesh>()
  private paint = inkMaterial()
  constructor(private most = 48) {}
  private mesh(kind: Shape) {
    let it = this.meshes.get(kind)
    if (!it) {
      const c = new Clay()
      SHAPES[kind](c)
      it = new InstancedMesh(c.done(), this.paint, this.most)
      it.instanceMatrix.setUsage(DynamicDrawUsage)
      it.castShadow = it.receiveShadow = true
      it.frustumCulled = false
      it.count = 0
      this.meshes.set(kind, it)
      this.group.add(it)
    }
    return it
  }
  begin() {
    for (const mesh of this.meshes.values()) mesh.count = 0
  }
  put(kind: Shape, x: number, y: number, z: number, h = 0, size = 1, pitch = 0, bank = 0) {
    const mesh = this.mesh(kind)
    if (mesh.count >= this.most) return
    mesh.setMatrixAt(mesh.count++, M.compose(AT.set(x, y, z), Q.setFromEuler(E.set(pitch, -h, -bank)), SIZE.setScalar(size)))
  }
  end() {
    for (const mesh of this.meshes.values()) {
      mesh.visible = mesh.count > 0
      if (mesh.count) mesh.instanceMatrix.needsUpdate = true
    }
  }
}
