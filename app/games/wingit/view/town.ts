/** Draws Little Crumbing: the ground, the houses and everything that stays where it is. All of it in a few big shapes, one per part of town. */
import { BufferAttribute, BufferGeometry, CanvasTexture, Group, InstancedMesh, LinearFilter, Matrix4, Mesh, PlaneGeometry, Quaternion, ShapeUtils, ShaderMaterial, Vector2, Vector3 } from 'three'
import { CRANE, ground, INKS as I, MOORED, onWire, patches, props, SAILS, SEA, SHOPS, solids, trees, WHEEL, wires, type Prop, type Solid } from '../land'
import { dice, pick } from '../maths'
import { air, blend, Clay, FLAT, glass, ink, inkMaterial, LAMP, rgb } from './ink'

type P = [number, number, number]
const PART = 130
const INK = I.ink

/** One builder for each part of town, so what is behind you costs nothing */
class Parts {
  readonly all = new Map<string, Clay>()
  at(x: number, z: number) {
    const key = Math.floor(x / PART) + '/' + Math.floor(z / PART)
    let it = this.all.get(key)
    if (!it) this.all.set(key, it = new Clay())
    return it
  }
}

const roll = dice(77)
/** Glass with a frame, flat on a wall that looks to +z at `z` */
function pane(c: Clay, x: number, y: number, z: number, w: number, h: number, side: 1 | -1, frame: string = I.paper) {
  const q = (i: number, j: number, k: number): P => [x + i * side, y + j, (z + k) * side], f = .12
  c.quad(q(-w / 2 - f, -f, .03), q(w / 2 + f, -f, .03), q(w / 2 + f, h + f, .03), q(-w / 2 - f, h + f, .03), frame)
  c.quad(q(-w / 2, 0, .06), q(w / 2, 0, .06), q(w / 2, h, .06), q(-w / 2, h, .06), '#3b5794', glass(roll()))
  c.quad(q(-w / 2, h * .48, .08), q(w / 2, h * .48, .08), q(w / 2, h * .48 + .08, .08), q(-w / 2, h * .48 + .08, .08), frame)
}
function roofOf(c: Clay, s: Solid) {
  const { y1, rh, top } = s, e = .45, w = s.w / 2 + e, d = s.d / 2 + e, y = y1 - .22, dark = blend(top, INK, .22)
  if (s.roof === 'gable') {
    const r = y1 + rh
    c.quad([-w, y, d], [w, y, d], [w, r, 0], [-w, r, 0], top).quad([w, y, -d], [-w, y, -d], [-w, r, 0], [w, r, 0], top)
    // Lines of tiles
    for (let k = .22; k < 1; k += .26) for (const g of [1, -1]) {
      const a = (q: number): [number, number] => [y + (r - y) * q + .03, d * (1 - q) * g], [ya, za] = a(k), [yb, zb] = a(k + .025)
      if (g > 0) c.quad([-w, ya, za], [w, ya, za], [w, yb, zb], [-w, yb, zb], dark)
      else c.quad([w, ya, za], [-w, ya, za], [-w, yb, zb], [w, yb, zb], dark)
    }
    c.quad([w, y - .22, d], [w, y, d], [w, r, 0], [w, r - .3, 0], I.paper).quad([w, y, -d], [w, y - .22, -d], [w, r - .3, 0], [w, r, 0], I.paper)
    c.quad([-w, y, d], [-w, y - .22, d], [-w, r - .3, 0], [-w, r, 0], I.paper).quad([-w, y - .22, -d], [-w, y, -d], [-w, r, 0], [-w, r - .3, 0], I.paper)
    c.quad([-w, y - .22, d], [w, y - .22, d], [w, y, d], [-w, y, d], I.paper).quad([w, y - .22, -d], [-w, y - .22, -d], [-w, y, -d], [w, y, -d], I.paper)
    const a = s.w / 2, b = s.d / 2
    c.tri([a, y1, b], [a, y1, -b], [a, r, 0], s.wall).tri([-a, y1, -b], [-a, y1, b], [-a, r, 0], s.wall)
  } else if (s.roof === 'hip') {
    const r = y1 + rh, i = Math.max(0, w - d)
    c.quad([-w, y, d], [w, y, d], [i, r, 0], [-i, r, 0], top).quad([w, y, -d], [-w, y, -d], [-i, r, 0], [i, r, 0], top).tri([w, y, d], [w, y, -d], [i, r, 0], top).tri([-w, y, -d], [-w, y, d], [-i, r, 0], top)
    for (const [a, b] of [[[-w, y, d], [w, y, d]], [[w, y, -d], [-w, y, -d]], [[w, y, d], [w, y, -d]], [[-w, y, -d], [-w, y, d]]] as [P, P][]) c.quad([a[0], y - .25, a[2]], [b[0], y - .25, b[2]], b, a, I.paper)
  } else if (s.roof === 'cone') c.post(0, y1, 0, s.w / 2 + .3, 0, rh, s.round ? 16 : 8, top, { bottom: true, ring: s.look === 'stripes' || top === I.red ? i => i % 2 ? top : blend(top, INK, .14) : undefined })
}
function house(c: Clay, s: Solid) {
  const { w, d, y0, y1, wall } = s, shop = s.look === 'shop', hall = s.look === 'hall' || s.look === 'church', h = y1 - y0
  c.box(0, y0, 0, w, h, d, wall, { top: blend(wall, INK, .2) })
  c.box(0, y0, 0, w + .12, .5, d + .12, blend(wall, INK, .3))
  const floors = Math.max(1, Math.round((h - (shop ? 3.4 : .4)) / 2.9)), across = Math.max(1, Math.floor((w - .8) / (hall ? 2.9 : 2.4)))
  for (const side of [1, -1] as const) {
    for (let f = 0; f < floors; f++) for (let i = 0; i < across; i++) {
      const x = (i + .5 - across / 2) * ((w - .8) / across), y = y0 + (shop ? 3.9 : .95) + f * 2.9
      if (y + 1.6 > y1) continue
      if (!shop && f === 0 && i === (s.name ? Math.floor(across / 2) : Math.floor(w * 7) % across)) {
        const q = (i: number, j: number, k: number): P => [x + i * side, y0 + j, (d / 2 + k) * side], tone = pick([I.red, I.blue, I.teal, I.ink, I.sun], (w * 13.7) % 1)
        c.quad(q(-.7, 0, .04), q(.7, 0, .04), q(.7, 2.35, .04), q(-.7, 2.35, .04), I.paper).quad(q(-.52, 0, .08), q(.52, 0, .08), q(.52, 2.15, .08), q(-.52, 2.15, .08), tone)
        c.box(x, y0, (d / 2 + .5) * side, 1.5, .22, 1, '#b9b3a2')
        continue
      }
      pane(c, x, y, d / 2, hall ? 1.3 : 1.05, hall ? 1.9 : 1.5, side)
      // A flower box here and there
      if (!hall && roll() < .16) c.box(x, y - .42, (d / 2 + .25) * side, 1.3, .28, .36, I.wood).box(x, y - .18, (d / 2 + .25) * side, 1.2, .26, .3, pick([I.red, I.coral, I.sun, I.leaf], roll()))
    }
    if (shop) {
      const q = (i: number, j: number, k: number): P => [i * side, y0 + j, (d / 2 + k) * side], tone = pick([I.red, I.teal, I.blue, I.ink, '#1f7a4a', I.plum], roll()), a = w / 2 - .35
      c.quad(q(-a, .1, .05), q(a, .1, .05), q(a, 3.3, .05), q(-a, 3.3, .05), tone).quad(q(-a + .4, .8, .09), q(a - 1.7, .8, .09), q(a - 1.7, 2.5, .09), q(-a + .4, 2.5, .09), '#f6dfa0', FLAT).quad(q(a - 1.4, .1, .09), q(a - .4, .1, .09), q(a - .4, 2.5, .09), q(a - 1.4, 2.5, .09), '#3b5794', glass(.1))
      // An awning in stripes
      const n = Math.round(w / .8), pale = roll() < .5 ? I.paper : I.sun
      for (let i = 0; i < n; i++) {
        const x0 = -w / 2 + i * w / n, x1 = x0 + w / n, t = i % 2 ? pale : tone
        c.sheet([[x0 * side, y0 + 3.05, (d / 2 + .05) * side], [x0 * side, y0 + 2.5, (d / 2 + 1.5) * side], [x1 * side, y0 + 2.5, (d / 2 + 1.5) * side], [x1 * side, y0 + 3.05, (d / 2 + .05) * side]], t, blend(t, INK, .3))
      }
    }
  }
  if (s.look === 'church') for (const side of [1, -1] as const) pane(c, 0, y0 + 2.2, d / 2, .9, 3.2, side, I.ink)
}
function shed(c: Clay, s: Solid) {
  const { w, d, y0, y1 } = s
  c.box(0, y0, 0, w, y1 - y0, d, s.wall, { top: blend(s.wall, INK, .2) })
  for (const side of [1, -1]) {
    const q = (i: number, j: number): P => [i * side, y0 + j, (d / 2 + .05) * side]
    c.quad(q(-1.6, 1.4), q(1.6, 1.4), q(1.6, 4.6), q(-1.6, 4.6), blend(s.top, INK, .15)).quad(q(-.06, 1.4), q(.06, 1.4), q(.06, 4.6), q(-.06, 4.6), I.paper)
  }
}
function draw(c: Clay, s: Solid) {
  const { x, z, a, w, d, y0, y1, wall, top } = s, h = y1 - y0
  c.at(x, 0, z, a)
  if (s.look === 'house' || s.look === 'shop' || s.look === 'hall' || s.look === 'church') house(c, s)
  else if (s.look === 'shed') shed(c, s)
  else if (s.look === 'stripes') {
    const n = Math.max(2, Math.round(h / (s.round ? 3.4 : 2.4)))
    if (s.name === 'Crane') crane(c, s)
    else for (let i = 0; i < n; i++) {
      const t = i % 2 ? I.paper : wall
      if (s.round) c.post(0, y0 + i * h / n, 0, w / 2 - i * .02, w / 2 - (i + 1) * .02, h / n, 18, t, { top })
      else c.box(0, y0 + i * h / n, 0, w, h / n, d, t, { top })
    }
  } else if (s.look === 'brick' && s.round) {
    c.post(0, y0, 0, w / 2 + .4, w / 2 - .5, h, 14, wall, { top: INK })
    for (const k of [.72, .84, .96]) c.post(0, y0 + h * k, 0, w / 2 - .2, w / 2 - .2, .8, 14, k > .9 ? I.ink : I.paper, { top: INK })
  } else if (s.look === 'brick' && w < 1.2) {
    c.box(0, y0 - .8, 0, w, h + .8, d, wall, { top: I.ink })
    c.box(0, y1 - .3, 0, w + .24, .22, d + .24, I.paper).post(-.18, y1, 0, .15, .13, .5, 6, I.coral, { top: INK }).post(.2, y1, 0, .15, .13, .5, 6, I.coral, { top: INK })
  } else if (s.look === 'glass') {
    c.post(0, y0, 0, w / 2, w / 2, h, 12, '#8fd0de', { kind: s.round ? LAMP : glass(.05) })
    for (let i = 0; i < 6; i++) c.bar([Math.cos(i) * w / 2, y0, Math.sin(i) * w / 2], [Math.cos(i) * w / 2, y1, Math.sin(i) * w / 2], .08, INK)
  } else if (s.name === 'Statue') {
    c.box(0, y0, 0, w, h, d, wall, { nip: .9 }).box(0, y1 - .1, 0, w, .2, d, blend(wall, INK, .15))
    mayor(c, y1)
  } else if (s.name === 'Fountain') {
    c.post(0, y0, 0, w / 2, w / 2, h, 20, wall, { top: wall }).post(0, y0 + .2, 0, w / 2 - .35, w / 2 - .35, h - .12, 20, '#7fc4da', { top: '#7fc4da' })
  } else if (s.look === 'stall') for (const i of [-1, 1]) for (const k of [-1, 1]) c.bar([i * w * .45, .5, k * d * .42], [i * w * .45, y0 + .1, k * d * .42], .06, I.paper)
  else if (s.round) c.post(0, y0, 0, w / 2, w / 2, h, 14, wall, { top })
  else c.box(0, y0, 0, w, h, d, wall, { top, bottom: y0 > 0 })
  roofOf(c, s)
  if (s.look === 'stall') {
    for (let k = -2; k < 2; k++) if (k % 2) c.quad([k * w / 4, y1 + .02, d / 2 + .46], [(k + 1) * w / 4, y1 + .02, d / 2 + .46], [(k + 1) * w / 4, y1 + s.rh + .03, 0], [k * w / 4, y1 + s.rh + .03, 0], I.paper).quad([(k + 1) * w / 4, y1 + .02, -d / 2 - .46], [k * w / 4, y1 + .02, -d / 2 - .46], [k * w / 4, y1 + s.rh + .03, 0], [(k + 1) * w / 4, y1 + s.rh + .03, 0], I.paper)
    for (let i = 0; i < 9; i++) c.ball((i % 5 - 2) * .6, 1.16, i < 5 ? .3 : -.35, .22, .2, .22, pick([I.red, I.sun, I.coral, '#a5c862', I.plum], roll()), { n: 6, rows: 4 })
  }
  if (s.name === 'Clock tower') {
    for (let q = 0; q < 4; q++) {
      c.at(x, 0, z, a + q * Math.PI / 2)
      // Its front and back stand free above the roof
      const face = (r: number, z: number, tone: string) => {
        for (let i = 0; i < 24; i++) c.tri([0, 19.6, d / 2 + z], [Math.cos(i / 12 * Math.PI) * r, 19.6 + Math.sin(i / 12 * Math.PI) * r, d / 2 + z], [Math.cos((i + 1) / 12 * Math.PI) * r, 19.6 + Math.sin((i + 1) / 12 * Math.PI) * r, d / 2 + z], tone, tone === I.paper ? LAMP : 0)
      }
      face(2.7, .06, INK)
      face(2.35, .1, I.paper)
      for (let i = 0; i < 12; i++) {
        const p = i / 6 * Math.PI, e = (r: number, side: number): P => [Math.sin(p) * r + Math.cos(p) * side, 19.6 + Math.cos(p) * r - Math.sin(p) * side, d / 2 + .13]
        c.quad(e(1.85, -.07), e(1.85, .07), e(2.15, .07), e(2.15, -.07), INK)
      }
    }
  }
  if (s.name === 'School') for (const i of [-14, -5, 5, 14]) c.at(x, 0, z, a).box(i, y1 - 1, d / 2 + .1, 2.4, .5, .1, I.sun)
  if (s.name === 'Lighthouse') for (let i = 0; i < 4; i++) c.at(x, 0, z).box(0, y0 + 6 + i * 5, w / 2, .7, 1.1, .3, '#3b5794', { kind: glass(.2) })
  if (s.name === 'Helter skelter') {
    for (let i = 0; i < 40; i++) {
      const p = i / 40, q = (k: number, r: number, up: number): P => [Math.cos(k * Math.PI * 7) * r, 10.4 - k * 10 + up, Math.sin(k * Math.PI * 7) * r]
      c.at(x, 0, z).sheet([q(p, w / 2, 0), q(p, w / 2 + 1.1, 0), q(p + 1 / 40, w / 2 + 1.1, 0), q(p + 1 / 40, w / 2, 0)], I.sun, blend(I.sun, INK, .3)).sheet([q(p, w / 2 + 1.1, 0), q(p, w / 2 + 1.1, .4), q(p + 1 / 40, w / 2 + 1.1, .4), q(p + 1 / 40, w / 2 + 1.1, 0)], I.paper)
    }
  }
}
/** The mayor in bronze. He chose the pose himself. */
function mayor(c: Clay, y: number) {
  const g = '#4f8f80', k = '#3f7a6c'
  c.box(-.34, y, .1, .42, 1.5, .5, g).box(.34, y, -.1, .42, 1.5, .5, g).post(0, y + 1.4, 0, .78, .95, 1, 10, g).post(0, y + 2.4, 0, .95, .5, .8, 10, g, { top: k })
  c.ball(0, y + 3.62, 0, .42, .5, .42, g).post(0, y + 3.9, 0, .72, .72, .08, 12, k, { top: k, bottom: true }).post(0, y + 3.95, 0, .44, .48, .72, 12, k, { top: k })
  c.bar([.8, y + 2.8, .1], [1.5, y + 3.3, .7], .17, g).bar([1.5, y + 3.3, .7], [1.9, y + 4, 1], .14, g).bar([-.8, y + 2.8, .1], [-1, y + 1.9, .5], .17, g)
  c.tri([-.16, y + 3.6, .4], [.16, y + 3.6, .4], [0, y + 3.5, .74], g).tri([-.16, y + 3.6, .4], [0, y + 3.5, .74], [0, y + 3.78, .4], g).tri([0, y + 3.5, .74], [.16, y + 3.6, .4], [0, y + 3.78, .4], g)
}
function crane(c: Clay, s: Solid) {
  const { h } = CRANE, r = s.w / 2
  for (const [i, k] of [[-r, -r], [r, -r], [r, r], [-r, r]] as const) c.bar([i, 0, k], [i, h, k], .13, I.sun)
  for (let y = 0; y < h - 1; y += 2.1) for (const [a, b] of [[[-r, -r], [r, -r]], [[r, -r], [r, r]], [[r, r], [-r, r]], [[-r, r], [-r, -r]]] as const) c.bar([a[0], y, a[1]], [b[0], y + 2.1, b[1]], .06, I.sun).bar([a[0], y, a[1]], [b[0], y, b[1]], .06, I.sun)
}

const TREES = {
  round(c: Clay) {
    c.post(0, 0, 0, .28, .2, 2.6, 6, I.bark)
    for (const [x, y, z, r, t] of [[0, 4, 0, 2.3, I.leaf], [1.2, 3.3, .5, 1.5, '#438a42'], [-1.1, 3.5, .7, 1.45, '#5fa955'], [.2, 5.3, -.4, 1.5, '#5fa955'], [-.3, 3.2, -1.3, 1.4, '#438a42']] as const) c.ball(x, y, z, r, r * .88, r, t, { n: 8, rows: 5 })
  },
  oak(c: Clay) {
    c.post(0, 0, 0, .8, .5, 4.5, 8, I.bark).bar([0, 3.6, 0], [2.6, 5.6, .6], .28, I.bark).bar([0, 3.4, 0], [-2.4, 5.8, -.8], .28, I.bark)
    for (const [x, y, z, r, t] of [[0, 8, 0, 3.6, '#438a42'], [3.1, 6.6, .8, 2.6, I.leaf], [-3, 6.9, -.8, 2.7, '#3a7d3c'], [.8, 6.5, -3, 2.5, I.leaf], [-.6, 6.6, 3, 2.6, '#5fa955'], [1.6, 9.5, 1, 2, '#5fa955'], [-1.5, 9.4, -1, 1.9, I.leaf]] as const) c.ball(x, y, z, r, r * .8, r, t, { n: 9, rows: 6 })
  },
  pine(c: Clay) {
    c.post(0, 0, 0, .25, .18, 1.6, 5, I.bark)
    for (const [y, r, h, t] of [[1, 2.2, 3.4, '#27664a'], [3.1, 1.75, 3.2, I.pine], [5.2, 1.3, 3.6, '#3c8a62']] as const) c.post(0, y, 0, r, .05, h, 8, t, { bottom: true })
  },
  palm(c: Clay) {
    c.post(0, 0, 0, .25, .18, 6.4, 6, I.bark)
  }
}

const THINGS: Partial<Record<Prop['kind'], (c: Clay, p: Prop) => void>> = {
  lamp: c => void c.post(0, 0, 0, .16, .07, 4.5, 6, I.ink).post(0, 0, 0, .24, .2, .5, 6, I.ink).post(0, 4.5, 0, .14, .3, .55, 6, '#fff2c4', { kind: LAMP, top: I.ink }).post(0, 5.05, 0, .38, .04, .3, 6, I.ink, { bottom: true }),
  pole: c => void c.post(0, 0, 0, .17, .12, 8.2, 6, I.bark).box(0, 7.4, 0, .18, .18, 1.9, I.bark, { bottom: true }),
  bench: (c) => {
    for (const k of [-.18, .1]) c.box(0, .48, k, 1.9, .07, .22, I.wood, { bottom: true })
    c.box(0, .72, -.34, 1.9, .28, .06, I.wood).box(-.8, 0, -.05, .09, .95, .5, I.ink).box(.8, 0, -.05, .09, .95, .5, I.ink)
  },
  bin: c => void c.post(0, 0, 0, .34, .42, .95, 9, I.teal, { top: I.ink }).post(0, .95, 0, .46, .46, .07, 9, I.ink, { bottom: true }),
  table: (c) => {
    c.post(0, 0, 0, .06, .06, .8, 5, I.ink).post(0, .78, 0, .55, .55, .05, 10, I.paper, { bottom: true })
    for (const a of [.4, 2.5]) c.box(Math.cos(a) * 1, 0, Math.sin(a) * 1, .42, .46, .42, I.red, { bottom: true }).box(Math.cos(a) * 1.2, .46, Math.sin(a) * 1.2, .1, .45, .42, I.red)
  },
  parasol: (c, p) => void c.post(0, 0, 0, .05, .05, 2.5, 5, I.paper).post(0, 2.1, 0, 1.55, .04, .62, 8, p.tone!, { bottom: true, ring: i => i % 2 ? I.paper : p.tone! }),
  gnome: c => void c.post(0, 0, 0, .2, .15, .36, 7, '#2f7fd6').ball(0, .46, 0, .15, .15, .15, '#f3cba6', { n: 7, rows: 4 }).post(0, .36, .05, .15, .02, .02, 6, I.paper).ball(0, .37, .09, .12, .14, .08, I.paper, { n: 6, rows: 4 }).post(0, .53, 0, .18, 0, .42, 7, I.red),
  grave: (c, p) => void c.box(0, 0, 0, .8 * p.s!, 1 * p.s!, .2, '#a9a59a').post(0, p.s! * .9, 0, .01, .01, .01, 3, I.rock),
  bush: (c, p) => void c.ball(0, .5 * p.s!, 0, 1 * p.s!, .75 * p.s!, .9 * p.s!, '#438a42', { n: 7, rows: 4 }).ball(.6 * p.s!, .4 * p.s!, .3, .6 * p.s!, .5 * p.s!, .6 * p.s!, I.leaf, { n: 6, rows: 4 }),
  flower: (c, p) => void c.post(0, 0, 0, .03, .03, .32, 3, I.leaf).ball(0, .38, 0, .16, .12, .16, p.tone!, { n: 5, rows: 3 }),
  rock: (c, p) => void c.ball(0, 0, 0, p.s!, p.s! * .7, p.s! * .8, I.rock, { n: 6, rows: 4, soft: false }),
  hay: c => void c.at(0, 0, 0).ball(0, 0, 0, 0, 0, 0, I.sun, { n: 3, rows: 2 }),
  deckchair: (c, p) => void c.sheet([[-.35, .15, .5], [.35, .15, .5], [.35, .45, -.1], [-.35, .45, -.1]], p.tone!, I.paper).sheet([[-.35, .45, -.1], [.35, .45, -.1], [.35, 1.15, -.55], [-.35, 1.15, -.55]], p.tone!, I.paper).bar([-.4, 0, .6], [-.4, 1.1, -.6], .03, I.wood).bar([.4, 0, .6], [.4, 1.1, -.6], .03, I.wood).bar([-.4, 0, -.7], [-.4, .6, .1], .03, I.wood).bar([.4, 0, -.7], [.4, .6, .1], .03, I.wood),
  towel: (c, p) => {
    for (let i = 0; i < 5; i++) c.quad([-.5, .05, 1 - i * .4], [.5, .05, 1 - i * .4], [.5, .05, .6 - i * .4], [-.5, .05, .6 - i * .4], i % 2 ? I.paper : p.tone!)
  },
  goal: (c) => {
    for (const x of [-3, 3]) c.bar([x, 0, 0], [x, 2.4, 0], .07, I.paper).bar([x, 2.4, 0], [x, 0, -1.3], .04, I.paper)
    c.bar([-3, 2.4, 0], [3, 2.4, 0], .07, I.paper).bar([-3, .05, -1.3], [3, .05, -1.3], .04, I.paper)
    for (let i = -2; i <= 2; i++) c.bar([i, 2.4, 0], [i, 0, -1.3], .02, I.paper)
  },
  fence: (c, p) => {
    for (const y of [.35, .85]) c.box(0, y, 0, p.s!, .09, .05, I.paper, { bottom: true })
    for (let i = -p.s! / 2; i <= p.s! / 2; i += .55) c.box(i, 0, .05, .13, 1.1, .04, I.paper)
  },
  line: (c, p) => {
    const w = p.s! / 2
    c.post(-w, 0, 0, .06, .06, 2.3, 5, I.ink).post(w, 0, 0, .06, .06, 2.3, 5, I.ink).bar([-w, 2.25, 0], [w, 2.25, 0], .02, I.paper)
  },
  swing: (c) => {
    for (const x of [-1.8, 1.8]) c.bar([x, 0, -1], [x, 2.8, 0], .07, I.red).bar([x, 0, 1], [x, 2.8, 0], .07, I.red)
    c.bar([-1.8, 2.8, 0], [1.8, 2.8, 0], .07, I.red)
    for (const x of [-.8, .8]) c.bar([x - .25, 2.8, 0], [x - .25, .55, .1], .02, I.ink).bar([x + .25, 2.8, 0], [x + .25, .55, .1], .02, I.ink).box(x, .5, .1, .6, .06, .28, I.sun, { bottom: true })
  }
}

/** Ground with its own sharp edges: sand by the sea, rock where it is steep, snow on top */
function land(group: Group) {
  const STEP = 5, HALF = 480, N = HALF * 2 / STEP, TILE = 32
  const mat = inkMaterial({
    paint: `
      float wobble = sin(vAt.x * .31) * sin(vAt.z * .27) + .5 * sin(vAt.x * .83 + vAt.z * .61);
      if (abs(vAt.x) > 152. || vAt.z < -117. || vAt.z > 104.) base = mix(base, vec3(.69, .8, .42), step(.55, sin(vAt.x * .017 + 1.3) * sin(vAt.z * .021) + .2 * wobble));
      float shore = vAt.z > 60. || length(vAt.xz) > 410. ? 1. : 0.;
      base = mix(base, ${sl(I.sand)}, shore * step(vAt.y, .7 + .25 * wobble) * step(.8, n.y));
      base = mix(base, ${sl(I.rock)}, step(n.y, .83 + .03 * wobble));
      base = mix(base, ${sl('#a3937f')}, step(n.y, .7 + .03 * wobble) * step(.2, sin(vAt.y * 2.2 + wobble)));
      base = mix(base, ${sl(I.snow)}, step(68. + 3. * wobble, vAt.y) * step(.55, n.y));
      base = mix(base, ${sl('#c9ac7c')}, step(vAt.y, -3.2));`
  })
  const normal = (x: number, z: number): P => {
    const a = ground(x + 2, z) - ground(x - 2, z), b = ground(x, z + 2) - ground(x, z - 2), l = Math.hypot(a, 4, b)
    return [-a / l, 4 / l, -b / l]
  }
  for (let i = 0; i < N; i += TILE) for (let k = 0; k < N; k += TILE) {
    const spots: number[] = [], normals: number[] = [], inks: number[] = [], index: number[] = [], w = Math.min(TILE, N - i), d = Math.min(TILE, N - k), [r, g, b] = rgb(I.grass)
    let high = -99
    for (let m = 0; m <= d; m++) for (let j = 0; j <= w; j++) {
      const x = (i + j) * STEP - HALF, z = (k + m) * STEP - HALF, y = ground(x, z)
      high = Math.max(high, y)
      spots.push(x, y, z)
      normals.push(...normal(x, z))
      inks.push(r * 255, g * 255, b * 255, 0)
      if (m < d && j < w) {
        const p = m * (w + 1) + j
        index.push(p, p + w + 1, p + 1, p + 1, p + w + 1, p + w + 2)
      }
    }
    if (high < SEA - 3) continue
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3))
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
    geo.setAttribute('ink', new BufferAttribute(new Uint8Array(inks), 4, true))
    geo.setIndex(index)
    const mesh = new Mesh(geo, mat)
    mesh.receiveShadow = true
    mesh.castShadow = high > 12
    group.add(mesh)
  }
  return normal
}
const sl = (hex: string) => `vec3(${rgb(hex).map(v => v.toFixed(3)).join(', ')})`

/** Roads, lawns and squares. Each layer lies a little over the one before. */
function flats(group: Group, normal: (x: number, z: number) => P) {
  for (const layer of [1, 2, 3, 4]) {
    const c = new Clay()
    for (const { points, tone, layer: own } of patches) {
      if (own !== layer) continue
      const faces = ShapeUtils.triangulateShape(points.map(([x, z]) => new Vector2(x, z)), []), up = .015 + layer * .02
      const far = points.some(([x, z]) => Math.abs(x) > 153 || z < -118)
      if (!far) for (const [a, b, d] of faces as [number, number, number][]) {
        const p = ([x, z]: [number, number]): P => [x, ground(x, z) + up, z], [q, r, s] = [points[a]!, points[b]!, points[d]!], flip = (r[0] - q[0]) * (s[1] - q[1]) - (r[1] - q[1]) * (s[0] - q[0]) > 0
        if (flip) c.tri(p(q), p(s), p(r), tone)
        else c.tri(p(q), p(r), p(s), tone)
      }
      else {
        // A field follows the hills
        const xs = points.map(([x]) => x), zs = points.map(([, z]) => z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), n = Math.ceil((x1 - x0) / 5), m = Math.ceil((z1 - z0) / 5)
        for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) {
          const p = (u: number, v: number): P => {
            const x = x0 + (x1 - x0) * u / n, z = z0 + (z1 - z0) * v / m
            return [x, ground(x, z) + .12 + layer * .03, z]
          }, t = i % 2 ? tone : blend(tone, I.paper, .12), [e, f, g, h] = [p(i, k), p(i, k + 1), p(i + 1, k + 1), p(i + 1, k)]
          c.tri(e, f, g, t, 0, [normal(e[0], e[2]), normal(f[0], f[2]), normal(g[0], g[2])]).tri(e, g, h, t, 0, [normal(e[0], e[2]), normal(g[0], g[2]), normal(h[0], h[2])])
        }
      }
    }
    if (!c.size) continue
    const mesh = new Mesh(c.done(), inkMaterial({ over: layer }))
    mesh.receiveShadow = true
    mesh.renderOrder = layer
    group.add(mesh)
  }
}

/** The names over the shops, on one sheet of paper */
function signs(group: Group) {
  const shops = solids.filter(({ look }) => look === 'shop'), canvas = document.createElement('canvas'), g = canvas.getContext('2d')!, H = 64
  canvas.width = 1024
  canvas.height = 1024
  const spots: number[] = [], uvs: number[] = []
  const boards: { s: Solid; side: number; i: number }[] = shops.flatMap((s, i) => [{ s, side: 1, i: i % SHOPS.length }])
  SHOPS.forEach((name, i) => {
    const x = i % 2 * 512, y = Math.floor(i / 2) * H
    g.fillStyle = pick([I.ink, '#1f5a3a', I.brick, I.blue], (i * .37) % 1)
    g.fillRect(x, y, 512, H)
    g.fillStyle = pick([I.sun, I.paper], (i * .61) % 1)
    g.font = '400 42px "Dela Gothic One", "Arial Black", sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(name, x + 256, y + H / 2 + 2, 480)
  })
  for (const { s, side, i } of boards) {
    const w = Math.min(s.w - .8, 6.4) / 2, h = w * 2 * H / 512, y = 3.15, d = s.d / 2 + .16, cos = Math.cos(s.a), sin = Math.sin(s.a)
    const p = (a: number, b: number) => [s.x + a * side * cos + d * side * sin, y + b, s.z - a * side * sin + d * side * cos], u = i % 2 * .5, v = 1 - Math.floor(i / 2) * H / 1024
    for (const [a, b, e, f] of [[-w, 0, 0, 1], [w, 0, 1, 1], [w, h, 1, 0], [-w, 0, 0, 1], [w, h, 1, 0], [-w, h, 0, 0]] as const) {
      spots.push(...p(a, b))
      uvs.push(u + e * .5, v - f * H / 1024)
    }
  }
  const geo = new BufferGeometry(), map = new CanvasTexture(canvas)
  map.minFilter = LinearFilter
  geo.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  const mesh = new Mesh(geo, new ShaderMaterial({
    uniforms: { ...air, map: { value: map } },
    vertexShader: 'varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 uLight, uHaze; uniform vec2 uFar; varying vec2 vUv; varying vec3 vAt; void main() { vec3 c = texture2D(map, vUv).rgb * mix(vec3(1.), uLight, .7); gl_FragColor = vec4(mix(c, uHaze, smoothstep(uFar.x, uFar.y, distance(vAt, cameraPosition))), 1.); }'
  }))
  group.add(mesh)
  return map
}

/** The sea, the pond: flat ink with short strokes of light, and foam where it gets shallow */
function sea(group: Group) {
  const N = 110, HALF = 560, geo = new PlaneGeometry(HALF * 2, HALF * 2, N, N)
  geo.rotateX(-Math.PI / 2)
  const p = geo.attributes.position!, deep = new Float32Array(p.count)
  for (let i = 0; i < p.count; i++) deep[i] = Math.min(12, SEA - ground(p.getX(i), p.getZ(i)))
  geo.setAttribute('deep', new BufferAttribute(deep, 1))
  const mat = new ShaderMaterial({
    uniforms: { ...air, uDeep: { value: ink('#2f86b4') }, uShallow: { value: ink('#58b7cc') } },
    vertexShader: 'attribute float deep; varying float vDeep; varying vec3 vAt; void main() { vDeep = deep; vAt = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.); }',
    fragmentShader: `
      uniform vec3 uSun, uLight, uShade, uHaze, uGleam, uDeep, uShallow; uniform vec2 uFar; uniform float uTime, uNight; varying float vDeep; varying vec3 vAt;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float strokes(vec2 p, float share, float pace) {
        p.y += sin(p.x * .22 + uTime * .5) * .35;
        vec2 cell = floor(p / vec2(7., 1.7)), at = fract(p / vec2(7., 1.7));
        float r = hash(cell), life = sin(uTime * pace + r * 40.) * .5 + .5, wide = .12 + .3 * life;
        return step(1. - share, r) * step(abs(at.x - .5), wide) * step(abs(at.y - .5), .09);
      }
      void main() {
        vec3 see = vAt - cameraPosition; float far = length(see); vec3 dir = see / far;
        float swell = sin(vAt.x * .11 + uTime * .6) * sin(vAt.z * .13 - uTime * .45);
        vec3 c = mix(uShallow, uDeep, step(2.3 + swell, vDeep));
        c = mix(c, mix(uDeep, uShallow, .5), step(6.5 + swell * 1.5, vDeep) * .35);
        float near = 1. - smoothstep(60., 300., far);
        c = mix(c, c * 1.16, strokes(vAt.xz, .3, 1.2) * near);
        c = mix(c, c * .88, strokes(vAt.xz + 31.7, .25, .9) * near);
        float glit = pow(max(dot(normalize(vec2(dir.x, dir.z)), normalize(uSun.xz)), 0.), 24.) * smoothstep(-.9, -.02, dir.y);
        c = mix(c, uGleam * 1.08, strokes(vAt.xz * .8 + 9., .75 * glit, 2.6) * step(.05, glit));
        float foam = step(vDeep, .42 + .34 * sin(uTime * .8 + vAt.x * .09 + sin(vAt.z * .2)));
        foam += step(abs(vDeep - 1.15 - .4 * sin(uTime * .8 + vAt.x * .09 - 1.)), .07);
        c = mix(c, vec3(1.), min(1., foam) * .85);
        c *= uLight * mix(1., .8, uNight);
        gl_FragColor = vec4(mix(c, mix(uHaze, uGleam, pow(max(dot(dir, uSun), 0.), 5.) * .7), smoothstep(uFar.x * 1.3, uFar.y * 1.5, far)), 1.);
      }`
  })
  const mesh = new Mesh(geo, mat)
  mesh.position.y = SEA
  const ring = new Mesh(new PlaneGeometry(6000, 6000), mat), pond = new PlaneGeometry(60, 50, 30, 25)
  ring.geometry.rotateX(-Math.PI / 2)
  ring.geometry.setAttribute('deep', new BufferAttribute(new Float32Array(4).fill(12), 1))
  ring.position.y = SEA - .25
  pond.rotateX(-Math.PI / 2)
  const q = pond.attributes.position!
  pond.setAttribute('deep', new BufferAttribute(new Float32Array(q.count).map((_, i) => Math.max(-1, (-.55 - ground(q.getX(i) - 112, q.getZ(i) - 62)) * 2.6)), 1))
  const pool = new Mesh(pond, mat)
  pool.position.set(-112, -.55, -62)
  group.add(mesh, ring, pool)
}

/** A boat, for the harbour and the bay */
export function boat(c: Clay, tone: string, big = false) {
  const l = big ? 4.6 : 2.5, w = big ? 1.7 : 1, h = big ? 1.5 : .8, rim: P[] = [[-w, h, l * .8], [w, h, l * .8], [w * 1.05, h, -l * .2], [0, h * 1.35, -l], [-w * 1.05, h, -l * .2]], keel: P[] = [[-w * .6, -.5, l * .7], [w * .6, -.5, l * .7], [w * .6, -.5, -l * .2], [0, -.4, -l * .8], [-w * .6, -.5, -l * .2]]
  for (let i = 0; i < 5; i++) {
    const k = (i + 1) % 5, m = (a: P, b: P, q: number): P => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q]
    c.quad(keel[i]!, keel[k]!, m(keel[k]!, rim[k]!, .7), m(keel[i]!, rim[i]!, .7), tone).quad(m(keel[i]!, rim[i]!, .7), m(keel[k]!, rim[k]!, .7), rim[k]!, rim[i]!, I.paper)
  }
  c.sheet([rim[0]!, rim[1]!, rim[2]!, rim[3]!, rim[4]!].map(([x, y, z]) => [x * .92, y - .18, z * .92]), '#c99b6c')
  if (big) c.box(0, h - .2, l * .25, w * 1.3, 1.9, 2.2, I.paper, { top: tone }).box(0, h + .7, l * .25, w * 1.34, .6, 2.24, '#3b5794', { kind: glass(.3), top: tone }).post(0, h, -l * .25, .09, .06, 7.4, 5, I.wood).bar([0, h + 1, -l * .25], [0, h + 5.4, l * .7], .05, I.wood)
  else c.box(0, h * .5, 0, w * 1.6, .1, .4, I.wood, { bottom: true })
}

export interface Moving { boats: Group[]; wheel: Group; cabins: Group; sails: Group; jib: Group; hands: readonly [Mesh[], Mesh[]]; lights: Mesh }
/** Everything that stands still, and the few big things that turn */
export function buildTown(quick: boolean) {
  const group = new Group(), normal = land(group), parts = new Parts(), plain = inkMaterial()
  flats(group, normal)
  sea(group)
  const map = signs(group)
  for (const s of solids) draw(parts.at(s.x, s.z), s)
  for (const p of props) {
    const c = parts.at(p.x, p.z).at(p.x, p.y, p.z, p.a)
    if (p.kind === 'hay') {
      // A roll on its side
      const n = 12
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, q = (u: number, x: number): P => [x, 1 + Math.sin(u) * 1, -Math.cos(u) * 1]
        c.quad(q(b, -.8), q(b, .8), q(a, .8), q(a, -.8), i % 2 ? '#e6b94a' : '#dcae40').tri([.8, 1, 0], q(a, .8), q(b, .8), '#f0cd6a').tri([-.8, 1, 0], q(b, -.8), q(a, -.8), '#f0cd6a')
      }
    } else if (p.kind !== 'gnome') THINGS[p.kind]?.(c, p)
  }
  for (const wire of wires) {
    const c = parts.at(wire.from[0], wire.from[2]).at()
    for (let i = 0; i < 8; i++) c.bar(onWire(wire, i / 8), onWire(wire, (i + 1) / 8), .035, I.ink)
  }
  for (const c of parts.all.values()) {
    const mesh = new Mesh(c.done(), plain)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  // Trees: a few shapes, many times
  const sway = inkMaterial({ bend: 'float s = max(0., position.y - 2.) * .012; transformed.x += sin(uTime * 1.3 + instanceMatrix[3][0]) * s * (1. + length(uWind) * .3); transformed.z += cos(uTime * 1.1 + instanceMatrix[3][2]) * s;' }), m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0)
  for (const kind of ['round', 'oak', 'pine'] as const) {
    const all = trees.filter(t => t.kind === kind), c = new Clay()
    TREES[kind](c)
    const mesh = new InstancedMesh(c.done(), sway, all.length)
    all.forEach((t, i) => mesh.setMatrixAt(i, m.compose(new Vector3(t.x, t.y - .1, t.z), q.setFromAxisAngle(up, t.x * 7 % 6.28), new Vector3(t.s, t.s, t.s))))
    mesh.castShadow = !quick
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    group.add(mesh)
  }
  const built = (make: (c: Clay) => void) => {
    const c = new Clay(), g = new Group()
    make(c)
    const mesh = new Mesh(c.done(), plain)
    mesh.castShadow = mesh.receiveShadow = true
    g.add(mesh)
    group.add(g)
    return g
  }
  const boats = MOORED.map(({ x, z, a, tone, big }) => {
    const g = built(c => boat(c, tone, big))
    g.position.set(x, SEA, z)
    g.rotation.y = a
    return g
  })
  const wheel = built((c) => {
    for (const z of [-1.4, 1.4]) for (let i = 0; i < 20; i++) {
      const p = (k: number, r: number): P => [Math.cos(k / 10 * Math.PI) * r, Math.sin(k / 10 * Math.PI) * r, z]
      c.bar(p(i, WHEEL.r), p(i + 1, WHEEL.r), .16, i % 2 ? I.red : I.paper)
      if (i % 2 === 0) c.bar(p(i, 0), p(i, WHEEL.r), .09, I.paper)
    }
    c.at(0, 0, 0, 0).bar([0, 0, -2.2], [0, 0, 2.2], .5, I.red)
  })
  wheel.position.set(WHEEL.x, WHEEL.y, WHEEL.z)
  built((c) => {
    for (const z of [-2.1, 2.1]) for (const x of [-7, 7]) c.bar([WHEEL.x + x, 0, WHEEL.z + z], [WHEEL.x, WHEEL.y, WHEEL.z + z], .25, I.blue)
  })
  const cabins = new Group(), cab = new Clay()
  cab.post(0, -2.3, 0, .9, 1, 1, 8, I.sun, { bottom: true }).post(0, -.5, 0, 1.25, .1, .5, 8, I.red, { bottom: true })
  for (const x of [-.9, .9]) cab.bar([x, -1.4, 0], [x, -.4, 0], .05, I.paper)
  const cabin = cab.done()
  for (let i = 0; i < WHEEL.cabins; i++) {
    const mesh = new Mesh(cabin, plain)
    mesh.castShadow = true
    cabins.add(mesh)
  }
  group.add(cabins)
  const sails = built((c) => {
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, p = (r: number, s: number, z = 0): P => [Math.cos(a) * r - Math.sin(a) * s, Math.sin(a) * r + Math.cos(a) * s, z]
      c.bar(p(0, 0), p(SAILS.r, 0), .14, I.wood).sheet([p(2, .1), p(SAILS.r, .1), p(SAILS.r, 1.9), p(2, 1.9)], I.paper, '#e9dfc9')
      for (let k = 2; k < SAILS.r; k += 1.7) c.bar(p(k, .1, .03), p(k, 1.9, .03), .05, I.wood)
    }
    c.bar([0, 0, -2], [0, 0, .4], .35, I.ink)
  })
  sails.position.set(SAILS.x, SAILS.y, SAILS.z)
  const jib = built((c) => {
    const { long, back } = CRANE, lattice = (x0: number, x1: number) => {
      const n = Math.round(Math.abs(x1 - x0) / 2)
      for (const [y, z] of [[0, -.7], [0, .7], [1.5, 0]] as const) c.bar([x0, y, z], [x1, y, z], .1, I.sun)
      for (let i = 0; i < n; i++) {
        const a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + .5) / n, e = x0 + (x1 - x0) * (i + 1) / n
        for (const z of [-.7, .7]) c.bar([a, 0, z], [b, 1.5, 0], .05, I.sun).bar([b, 1.5, 0], [e, 0, z], .05, I.sun)
      }
    }
    lattice(0, long)
    lattice(0, -back)
    c.box(-back + 1, -1.6, 0, 2.4, 1.9, 1.6, '#8d8f99').bar([0, 0, 0], [0, 4, 0], .25, I.sun).bar([0, 4, 0], [long * .7, 1.5, 0], .05, I.ink).bar([0, 4, 0], [-back + .5, 1.2, 0], .05, I.ink).bar([long * .8, 0, 0], [long * .8, -19, 0], .04, I.ink).box(long * .8, -20.2, 0, .8, 1.2, .8, I.red, { bottom: true })
  })
  jib.position.set(CRANE.x, CRANE.h, CRANE.z)
  // The town clock shows the time of the town, on all four sides
  const hand = (long: number, wide: number) => {
    const c = new Clay().quad([-wide, -.3, 0], [wide, -.3, 0], [wide * .6, long, 0], [-wide * .6, long, 0], I.ink).done()
    return [0, 1, 2, 3].map((q) => {
      const side = new Group(), mesh = new Mesh(c, plain)
      side.position.set(-35, 19.6, -32)
      side.rotation.y = q * Math.PI / 2
      mesh.position.z = 3.87
      group.add(side.add(mesh))
      return mesh
    })
  }
  const hands = [hand(1.35, .16), hand(2, .11)] as const
  const glow = new Clay(), edge = (i: number): P => [Math.cos(i / 6 * Math.PI) * 4.2, 0, -Math.sin(i / 6 * Math.PI) * 4.2]
  for (const p of props) if (p.kind === 'lamp') for (let i = 0; i < 12; i++) glow.at(p.x, p.y + .1, p.z).tri([0, 0, 0], edge(i), edge(i + 1), '#ffd98a', FLAT)
  const lights = new Mesh(glow.done(), inkMaterial({ clear: true, over: 6, paint: 'alpha = .34 * smoothstep(.3, .5, uNight);' }))
  lights.renderOrder = 6
  group.add(lights)
  return { group, moving: { boats, wheel, cabins, sails, jib, hands, lights } satisfies Moving, dispose: () => map.dispose() }
}
