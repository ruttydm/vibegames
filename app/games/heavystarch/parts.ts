import { Group } from 'three/webgpu'
import { Forge, TONES, ball, box, cog, inks, lathe, pipe, ring, rod } from './forge'
import { glow } from '../spud/materials'
import type { Part } from './plan'

/** The six things you can win, about three units big, as they lie on the bench and as they sit on the walker. */
export function partModel(part: Part, mirror: 1 | -1 = 1) {
  const g = new Group(), f = new Forge(mirror), s = inks()
  if (part === 'double') {
    f.add(g, s.iron, lathe([[0, -1.5], [.5, -1.5], [.66, -1.2], [.66, .3], [.54, 1.8], [.68, 2.1], [.7, 2.4], [.46, 2.4], [.42, 1.6], [.42, 1]], 32), { turn: [Math.PI / 2, 0, 0] })
    for (const z of [-1, .2, 1.4]) f.add(g, s.brass, ring(.66 - z * .04, .1), { at: [0, 0, z] })
    f.add(g, s.brass, box(.5, .5, 1.2, .1), { at: [0, -.72, -.4] })
  } else if (part === 'springs') {
    for (const x of [-.75, .75]) {
      const coil: [number, number, number][] = Array.from({ length: 41 }, (_, i) => [x + Math.cos(i * .785) * .5, -.9 + i * .05, Math.sin(i * .785) * .5])
      f.add(g, s.brass, pipe(coil, .12, 8, 160)).add(g, s.iron, rod(.7, .2), { at: [x, -1, 0] }).add(g, s.red, rod(.7, .24), { at: [x, 1.2, 0] })
    }
  } else if (part === 'magnet') {
    f.add(g, s.red, ring(.95, .36, Math.PI, 30), { at: [0, .1, 0] })
    for (const x of [-.95, .95]) f.add(g, s.red, rod(.36, .7), { at: [x, -.2, 0] }).add(g, s.chrome, rod(.38, .5), { at: [x, -.75, 0] })
    f.add(g, s.brass, cog(.4, .3, 8), { at: [0, 1.05, .2] })
  } else if (part === 'pressure') {
    f.add(g, s.brass, lathe([[.2, -1.3], [.26, -.2], [.5, .6], [1.1, 1.2], [1.3, 1.34], [1.34, 1.46], [1.2, 1.4], [.5, .8], [.14, 0]], 44), { turn: [Math.PI / 2, 0, 0] }).add(g, s.copper, rod(.5, .7), { at: [0, -.5, -.9] }).add(g, s.red, ball(.24, 14), { at: [0, .1, -1.35] })
    f.add(g, glow(TONES[2], 1.4), ring(.6, .07), { at: [0, 0, .7] })
  } else if (part === 'belt') {
    f.add(g, s.rubber, box(3, .18, 1.1, .06), { at: [0, .44, 0] }).add(g, s.rubber, box(3, .18, 1.1, .06), { at: [0, -.34, 0] })
    for (const x of [-1.4, 0, 1.4]) f.add(g, s.iron, rod(.34, 1.2), { at: [x, .05, 0], turn: [Math.PI / 2, 0, 0] }).add(g, s.brass, cog(.36, .14, 9), { at: [x, .05, .68] })
    for (let i = 0; i < 5; i++) f.add(g, s.brass, box(.12, .08, 1, .02), { at: [-1.2 + i * .6, .56, 0] })
    f.add(g, glow(TONES[0], 1), rod(.28, .5), { at: [.6, .9, 0] })
  } else {
    f.add(g, s.red, lathe([[0, -1], [.6, -.96], [.8, -.7], [.8, .6], [.6, .9], [.2, 1], [0, 1]], 32)).add(g, s.brass, ring(.81, .08), { at: [0, -.4, 0], turn: [Math.PI / 2, 0, 0] }).add(g, s.brass, ring(.81, .08), { at: [0, .4, 0], turn: [Math.PI / 2, 0, 0] })
    f.add(g, s.copper, pipe([[0, 1, 0], [0, 1.4, 0], [1, 1.5, 0], [1.3, 1, 0]], .1, 8, 24)).add(g, s.brass, lathe([[0, .2], [.12, .2], [.36, -.12], [.34, -.16], [0, 0]], 20), { at: [1.3, .9, 0] })
  }
  f.weld()
  return g
}
