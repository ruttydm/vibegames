import { createTopSong, endTune } from './band'
import { any, burst, clang, play, slide } from './noise'

export { createTopSong }

/** The war, heard from a few hundred metres away: a crack close by, and a long rumble that comes back from the hills. */
export const topSfx = {
  'overthetop.pick': () => play('pick', 50, 300, (near, _, now) => slide([[near, 0.336]], now, { shape: 'triangle', from: 740, to: 690, decay: 0.07 })),
  'overthetop.order': () => play('order', 80, 400, (near, _, now) => [
    ...slide([[near, 0.13]], now, { shape: 'triangle', from: 392, decay: 0.07 }),
    ...slide([[near, 0.15]], now + 0.06, { shape: 'triangle', from: 587, decay: 0.1 })
  ]),
  'overthetop.no': () => play('no', 200, 500, (near, _, now) => [
    ...slide([[near, 0.119]], now, { shape: 'square', from: 165, decay: 0.09 }),
    ...slide([[near, 0.119]], now + 0.1, { shape: 'square', from: 123, decay: 0.14 })
  ]),
  /** In it goes, and the earth lands next to it */
  'overthetop.spade': () => play('spade', 150, 900, (near, far, now) => [0, 0.34].flatMap(at => [
    ...burst([[near, 0.338]], now + at, { ink: 'pink', kind: 'bandpass', from: 1400, to: 3200, q: 1.2, attack: 0.02, decay: 0.09 }),
    ...burst([[near, 0.442], [far, 0.065]], now + at + 0.16, { ink: 'brown', from: 900, to: 160, decay: 0.13 })
  ])),
  'overthetop.hammer': () => play('hammer', 120, 1300, (near, far, now) => [0, 0.19, 0.38].flatMap((at, i) => [
    ...clang([[near, 0.07], [far, 0.03]], now + at, 1150 + i * 40, 0.16),
    ...burst([[near, 0.2]], now + at, { kind: 'bandpass', from: 520, q: 3, decay: 0.05 })
  ])),
  /** One more step ready: a last blow, and a small cheer of brass */
  'overthetop.built': () => play('built', 350, 1900, (near, far, now) => [
    ...clang([[near, 0.12], [far, 0.075]], now, 980, 0.3),
    ...[[262, 0.1], [330, 0.1], [392, 0.1], [523, 0.24], [659, 0.24]].flatMap(([from, at]) => slide([[near, 0.0675], [far, 0.045]], now + at!, { shape: 'sawtooth', from: from!, attack: 0.02, decay: 0.5 }))
  ]),
  /** The officer's whistle, with the pea in it */
  'overthetop.whistle': () => play('whistle', 900, 1700, (near, far, now) => [[2780, 0.075], [3120, 0.05], [5560, 0.012]].flatMap(([from, volume]) => slide([[near, volume!], [far, volume! * 0.9]], now, { from: from! * 0.94, to: from, bend: 0.06, attack: 0.02, hold: 0.62, decay: 0.12, tremble: 31, deep: 0.75 }))
    .concat(burst([[near, 0.04]], now, { kind: 'bandpass', from: 3000, q: 4, attack: 0.02, hold: 0.6, decay: 0.1 }))),
  'overthetop.rifles': () => play('rifles', 150, 900, (near, far, now) => Array.from({ length: 1 + Math.floor(Math.random() * 3) }, (_, i) => now + i * any(0.05, 0.13)).flatMap((at) => {
    const close = any(0.35, 1)
    return [
      ...burst([[near, 0.304 * close], [far, 0.19]], at, { kind: 'highpass', from: any(1500, 2600), decay: 0.035 }),
      ...burst([[near, 0.38 * close], [far, 0.304]], at, { ink: 'pink', kind: 'bandpass', from: any(700, 1000), to: 260, q: 0.9, decay: 0.11 })
    ]
  })),
  'overthetop.gunners': () => play('gunners', 620, 1500, (near, far, now) => {
    const pitch = any(0.85, 1.15), close = any(0.5, 1)
    return Array.from({ length: 7 }, (_, i) => now + i * 0.118).flatMap(at => [
      ...burst([[near, 0.374 * close], [far, 0.176]], at, { ink: 'pink', kind: 'bandpass', from: 1250 * pitch, to: 420, q: 1.1, decay: 0.065 }),
      ...slide([[near, 0.22 * close]], at, { shape: 'triangle', from: 190 * pitch, to: 90, decay: 0.05 })
    ])
  }),
  /** It comes down, and everybody knows that sound */
  'overthetop.guns': () => play('guns', 900, 3400, (near, far, now) => [
    ...[0, 0.16, 0.37].flatMap(at => burst([[near, 0.192], [far, 0.48]], now + at, { ink: 'brown', from: 420, to: 60, decay: 0.5 })),
    ...slide([[near, 0.045], [far, 0.048]], now + 0.5, { from: 2300, to: 620, bend: 1.1, attack: 0.5, hold: 0.45, decay: 0.15 })
  ]),
  'overthetop.shell': () => play('shell', 95, 2200, (near, far, now) => {
    const close = any(0.45, 1), low = any(0.8, 1.2)
    return [
      ...burst([[near, 1.155 * close], [far, 0.462]], now, { from: 5200 * close, to: 130, attack: 0.003, decay: 0.42 }),
      ...slide([[near, 1.26 * close], [far, 0.252]], now, { from: 118 * low, to: 31, bend: 0.22, decay: 0.5 }),
      // What went up comes down again
      ...Array.from({ length: 4 }, () => burst([[near, 0.105 * close]], now + any(0.2, 0.75), { ink: 'pink', kind: 'bandpass', from: any(500, 1900), q: 2, decay: 0.05 })).flat()
    ]
  }),
  'overthetop.mine': () => play('mine', 800, 6000, (near, far, now) => [
    ...burst([[near, 0.5], [far, 0.5]], now, { from: 3800, to: 60, attack: 0.02, hold: 0.2, decay: 2.6 }),
    ...burst([[near, 0.6], [far, 0.3]], now + 0.06, { ink: 'brown', from: 500, to: 45, hold: 0.5, decay: 3.2 }),
    ...slide([[near, 0.85], [far, 0.2]], now, { from: 74, to: 22, bend: 1.4, decay: 2.8 }),
    ...Array.from({ length: 16 }, () => burst([[near, 0.09]], now + any(0.7, 3.4), { ink: 'pink', kind: 'bandpass', from: any(240, 1500), q: 2, decay: any(0.05, 0.14) })).flat()
  ]),
  /** The rattle that means: masks on. And then the hiss. */
  'overthetop.gas': () => play('gas', 900, 3600, (near, far, now) => [
    ...Array.from({ length: 20 }, (_, i) => burst([[near, 0.288], [far, 0.09]], now + i * 0.043, { kind: 'bandpass', from: i % 2 ? 1500 : 1900, q: 5, decay: 0.022 })).flat(),
    ...burst([[near, 0.09], [far, 0.09]], now + 0.5, { kind: 'bandpass', from: 5200, to: 2300, q: 0.8, attack: 0.5, hold: 0.7, decay: 1.5 })
  ]),
  'overthetop.plane': () => play('plane', 1200, 4600, (near, far, now) => [[96, 0.085], [145, 0.04], [193, 0.03]].flatMap(([from, volume]) => slide([[near, volume!], [far, volume! * 0.5]], now, { shape: 'sawtooth', from: from! * 1.1, to: from! * 0.78, bend: 3.2, attack: 1.3, hold: 0.5, decay: 2, tremble: 23, deep: 0.6 }))),
  'overthetop.airship': () => play('airship', 3000, 7000, (near, far, now) => [[55, 0.15], [56.6, 0.15], [110.7, 0.06]].flatMap(([from, volume]) => slide([[near, volume!], [far, volume! * 0.5]], now, { shape: 'sawtooth', from: from! * 0.96, to: from, bend: 3, attack: 2, hold: 1.4, decay: 3, tremble: 7, deep: 0.35 }))),
  'overthetop.burning': () => play('burning', 1000, 5200, (near, far, now) => [
    ...burst([[near, 0.36], [far, 0.3]], now, { from: 240, to: 2600, attack: 0.5, hold: 0.3, decay: 2.8 }),
    ...slide([[near, 0.4]], now + 0.3, { from: 90, to: 28, decay: 1.4 }),
    ...Array.from({ length: 22 }, () => burst([[near, 0.07]], now + any(0.4, 3.4), { kind: 'highpass', from: any(1800, 4200), decay: 0.02 })).flat()
  ]),
  /** You hear it fire, far away. A while later it arrives by itself. */
  'overthetop.biggun': () => play('biggun', 900, 6000, (near, far, now) => [
    ...burst([[near, 0.391], [far, 0.632]], now, { ink: 'brown', from: 900, to: 48, hold: 0.1, decay: 1.9 }),
    ...slide([[near, 0.805], [far, 0.287]], now, { from: 62, to: 21, bend: 0.6, decay: 1.5 }),
    ...slide([[near, 0.034], [far, 0.057]], now + 0.7, { from: 1500, to: 300, bend: 1.9, attack: 0.9, hold: 0.8, decay: 0.2 })
  ]),
  'overthetop.wrecked': () => play('wrecked', 500, 4200, (near, far, now) => [
    ...burst([[near, 0.63], [far, 0.42]], now, { ink: 'brown', from: 1500, to: 70, attack: 0.05, hold: 0.25, decay: 1.6 }),
    ...Array.from({ length: 18 }, () => burst([[near, 0.182], [far, 0.042]], now + any(0.05, 1.7), { ink: 'pink', kind: 'bandpass', from: any(350, 1300), q: 2.5, decay: any(0.04, 0.1) })).flat()
  ]),
  'overthetop.razed': () => topSfx['overthetop.wrecked'](),
  'overthetop.wreck': () => play('wreck', 400, 3200, (near, far, now) => [
    ...burst([[near, 0.7], [far, 0.35]], now, { from: 4200, to: 90, decay: 0.7 }),
    ...slide([[near, 0.7]], now, { from: 100, to: 28, decay: 0.7 }),
    ...clang([[near, 0.168], [far, 0.14]], now + 0.05, 210, 0.9),
    ...clang([[near, 0.084], [far, 0.07]], now + 0.55, 330, 0.5)
  ]),
  /** A heavy engine in low gear */
  'overthetop.engine': () => play('engine', 1500, 3200, (near, _, now) => [
    ...slide([[near, 0.13]], now, { shape: 'sawtooth', from: 41, to: 44, attack: 0.5, hold: 0.8, decay: 0.8, tremble: 11, deep: 0.7 }),
    ...burst([[near, 0.09]], now, { ink: 'brown', from: 360, attack: 0.5, hold: 0.8, decay: 0.8 }),
    ...Array.from({ length: 9 }, (_, i) => burst([[near, 0.035]], now + 0.2 + i * 0.17, { kind: 'bandpass', from: 1700, q: 6, decay: 0.03 })).flat()
  ]),
  'overthetop.took': () => play('took', 500, 2600, (near, far, now) => [[392, 0], [523, 0.13], [659, 0.26], [784, 0.39], [659, 0.56], [784, 0.69]].flatMap(([from, at], i) => slide([[near, 0.105], [far, 0.105]], now + at!, { shape: 'sawtooth', from: from!, attack: 0.015, hold: i === 5 ? 0.35 : 0.03, decay: i === 5 ? 0.4 : 0.12 }))),
  'overthetop.lost': () => play('lost', 500, 2600, (near, far, now) => [[392, 0], [370, 0.22], [349, 0.44], [330, 0.66]].flatMap(([from, at], i) => slide([[near, 0.09], [far, 0.09]], now + at!, { shape: 'sawtooth', from: from!, to: i === 3 ? 311 : from, attack: 0.03, hold: i === 3 ? 0.5 : 0.08, decay: i === 3 ? 0.5 : 0.12, tremble: i === 3 ? 5.5 : 0, deep: 0.4 }))),
  /** Morse: dot dash, dash dash dash */
  'overthetop.telegram': () => play('telegram', 700, 900, (near, _, now) => [[0, 0.035], [0.1, 0.11], [0.27, 0.11], [0.44, 0.11]].flatMap(([at, hold]) => slide([[near, 0.035]], now + at!, { from: 880, attack: 0.003, hold, decay: 0.012 }))),
  'overthetop.idea': () => play('idea', 500, 2400, (near, far, now) => [[1047, 0], [1319, 0.09], [1568, 0.18], [2093, 0.3]].flatMap(([from, at]) => clang([[near, 0.06], [far, 0.06]], now + at!, from!, 0.9))),
  /** Sleigh bells, closer and closer */
  'overthetop.truce': () => play('truce', 5000, 6500, (near, far, now) => Array.from({ length: 20 }, (_, i) => i).flatMap(i => [4300, 5150, 6400].flatMap(from => slide([[near, 0.014 + i * 0.003], [far, 0.025]], now + 0.4 + i * 0.21 + (i % 2) * 0.03, { from: from * any(0.98, 1.02), decay: 0.09 })))),
  'overthetop.presents': () => play('presents', 2000, 3000, (near, far, now) => [784, 988, 1175, 1568].flatMap((from, i) => clang([[near, 0.05], [far, 0.06]], now + i * 0.12, from, 0.8))),
  /** Somebody from very far away */
  'overthetop.ufo': () => play('ufo', 9000, 9000, (near, far, now) => [[520, 1040, 0], [780, 620, 1.7], [900, 1250, 3.4]].flatMap(([from, to, at]) => slide([[near, 0.045], [far, 0.06]], now + at!, { from: from!, to, bend: 1.6, attack: 0.35, hold: 1, decay: 0.6, tremble: 7, deep: 0.5 }))),
  'overthetop.victory': () => endTune('victory'),
  /** Nobody really won. */
  'overthetop.defeat': () => endTune('defeat')
}
