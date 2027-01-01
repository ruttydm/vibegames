import { getAudioEngine, Tone } from '~/audio/engine'
import { any, burst, clang, play, slide, type Made } from '../overthetop/noise'

type Outs = Parameters<typeof burst>[0]
/** A shot: a crack, a body and what comes back from the hills */
const bang = (at: number, near: Outs, crack: number, body: number, decay: number, low = 0): Made => [
  ...burst(near.map(([out, v]) => [out, v * 0.8]), at, { kind: 'highpass', from: crack, decay: decay * 0.35 }),
  ...burst(near, at, { ink: 'pink', kind: 'bandpass', from: body, to: body * 0.3, q: 0.8, decay }),
  ...low ? slide(near.map(([out, v]) => [out, v * 0.9]), at, { from: low, to: low * 0.3, bend: decay, decay: decay * 1.6 }) : []
]
/** A throat: two reeds that don't agree, through the mouth of somebody who has been dead a while */
const groan = (near: Outs, at: number, from: number, to: number, long: number): Made => [
  ...slide(near, at, { shape: 'sawtooth', from, to, attack: long * 0.25, hold: long * 0.3, decay: long * 0.5, bend: long, tremble: 9 }),
  ...slide(near.map(([out, v]) => [out, v * 0.5]), at, { shape: 'square', from: from * 1.02, to: to * 0.97, attack: long * 0.3, hold: long * 0.25, decay: long * 0.5, bend: long, tremble: 13 }),
  ...burst(near.map(([out, v]) => [out, v * 0.7]), at, { ink: 'pink', kind: 'bandpass', from: from * 5, to: to * 4, q: 3, attack: long * 0.2, decay: long * 0.7 })
]
const notes = (near: Outs, now: number, list: readonly (readonly [pitch: number, at: number])[], shape: 'triangle' | 'square' | 'sawtooth' = 'triangle', decay = 0.2) => list.flatMap(([from, at]) => slide(near, now + at, { shape, from, decay }))

/** Everything you hear at the back of the garden. Each sound waits a moment before it sounds again, so a crowd stays a crowd. */
export const digSfx = {
  'digin.pick': () => play('dpick', 50, 300, (near, _, now) => slide([[near, 0.3]], now, { shape: 'triangle', from: 620, to: 560, decay: 0.07 })),
  'digin.no': () => play('dno', 220, 500, (near, _, now) => [...slide([[near, 0.11]], now, { shape: 'square', from: 165, decay: 0.09 }), ...slide([[near, 0.11]], now + 0.1, { shape: 'square', from: 123, decay: 0.14 })]),
  'digin.handgun': () => play('dhand', 90, 700, (near, far, now) => bang(now, [[near, 0.2], [far, 0.07]], any(1900, 2500), any(800, 1000), 0.1, 190)),
  'digin.tommy': () => play('dtommy', 85, 500, (near, far, now) => bang(now, [[near, 0.16], [far, 0.05]], any(2200, 2900), any(1000, 1300), 0.065, 210)),
  'digin.shotgun': () => play('dshot', 120, 1400, (near, far, now) => [...bang(now, [[near, 0.42], [far, 0.2]], 1300, 620, 0.24, 130), ...burst([[near, 0.1]], now + 0.28, { kind: 'bandpass', from: 1900, q: 3, decay: 0.04 }), ...burst([[near, 0.12]], now + 0.38, { kind: 'bandpass', from: 1300, q: 3, decay: 0.05 })]),
  'digin.rifle': () => play('drifle', 120, 1400, (near, far, now) => bang(now, [[near, 0.34], [far, 0.26]], 2400, 900, 0.17, 150)),
  'digin.elephant': () => play('delephant', 200, 2600, (near, far, now) => bang(now, [[near, 0.8], [far, 0.5]], 900, 420, 0.5, 92)),
  'digin.bow': () => play('dbow', 90, 500, (near, _, now) => [...slide([[near, 0.3]], now, { shape: 'triangle', from: 240, to: 90, decay: 0.12 }), ...burst([[near, 0.12]], now, { kind: 'bandpass', from: 2600, to: 700, q: 2, decay: 0.1 })]),
  'digin.pop': () => play('dpop', 110, 700, (near, far, now) => [...slide([[near, 0.4], [far, 0.1]], now, { from: 320, to: 90, decay: 0.13 }), ...burst([[near, 0.15]], now, { ink: 'pink', from: 1400, to: 300, decay: 0.1 })]),
  'digin.nails': () => play('dnails', 100, 300, (near, _, now) => [...burst([[near, 0.16]], now, { kind: 'bandpass', from: 3200, q: 4, decay: 0.03 }), ...slide([[near, 0.1]], now, { shape: 'square', from: 420, to: 260, decay: 0.03 })]),
  'digin.flames': () => play('dflames', 240, 900, (near, _, now) => burst([[near, 0.34]], now, { ink: 'brown', from: 900, to: 380, attack: 0.08, hold: 0.16, decay: 0.2 })),
  'digin.spray': () => play('dspray', 260, 900, (near, _, now) => burst([[near, 0.085]], now, { kind: 'bandpass', from: 2400, to: 1700, q: 0.6, attack: 0.08, hold: 0.18, decay: 0.16 })),
  'digin.zap': () => play('dzap', 130, 600, (near, far, now) => [0, 0.03, 0.07].flatMap((at, i) => [...slide([[near, 0.1]], now + at, { shape: 'sawtooth', from: any(900, 1700), to: 120 + i * 60, decay: 0.05 }), ...burst([[near, 0.12], [far, 0.05]], now + at, { kind: 'highpass', from: 3600, decay: 0.03 })])),
  'digin.hook': () => play('dhook', 200, 900, (near, _, now) => [...burst([[near, 0.2]], now, { ink: 'pink', kind: 'bandpass', from: 1500, to: 500, decay: 0.12 }), ...clang([[near, 0.05]], now + 0.06, 620, 0.2)]),
  'digin.buzz': () => play('dbuzz', 400, 1000, (near, _, now) => slide([[near, 0.05]], now, { shape: 'sawtooth', from: 210, to: 250, attack: 0.1, hold: 0.4, decay: 0.2, tremble: 27 })),
  'digin.record': () => play('drecord', 120, 500, (near, _, now) => slide([[near, 0.14]], now, { shape: 'triangle', from: 520, to: 1100, decay: 0.16, tremble: 22 })),
  'digin.clack': () => play('dclack', 90, 300, (near, _, now) => clang([[near, 0.05]], now, any(900, 1300), 0.08)),
  'digin.swing': () => play('dswing', 130, 500, (near, _, now) => burst([[near, 0.2]], now, { ink: 'pink', kind: 'bandpass', from: 500, to: 1700, q: 1.4, attack: 0.04, decay: 0.1 })),
  'digin.hit': () => play('dhit', 70, 300, (near, _, now) => burst([[near, 0.13]], now, { ink: 'brown', kind: 'bandpass', from: any(500, 900), to: 180, q: 1, decay: 0.06 })),
  'digin.die': () => play('ddie', 95, 900, (near, _, now) => [...burst([[near, 0.17]], now, { ink: 'brown', from: 800, to: 120, decay: 0.14 }), ...Math.random() < 0.4 ? groan([[near, 0.045]], now, any(150, 230), any(60, 90), 0.34) : []]),
  'digin.groan': () => play('dgroan', 1500, 2400, (near, far, now) => groan([[near, 0.028], [far, 0.05]], now, any(70, 130), any(55, 90), any(0.9, 1.5))),
  'digin.rise': () => play('drise', 260, 900, (near, far, now) => burst([[near, 0.12], [far, 0.07]], now, { ink: 'brown', from: 300, to: 900, attack: 0.1, decay: 0.24 })),
  'digin.bite': () => play('dbite', 160, 600, (near, _, now) => [...burst([[near, 0.3]], now, { ink: 'pink', kind: 'bandpass', from: 900, to: 260, q: 1.3, decay: 0.09 }), ...slide([[near, 0.2]], now, { shape: 'sawtooth', from: 190, to: 80, decay: 0.12 })]),
  'digin.chew': () => play('dchew', 190, 500, (near, _, now) => [0, 0.07].flatMap(at => burst([[near, 0.15]], now + at, { kind: 'bandpass', from: any(700, 1100), to: 300, q: 2.5, decay: 0.04 }))),
  'digin.broke': () => play('dbroke', 160, 1200, (near, far, now) => [0, 0.06, 0.15].flatMap(at => burst([[near, 0.3], [far, 0.1]], now + at, { ink: 'pink', kind: 'bandpass', from: any(500, 1200), to: 180, q: 1.4, decay: 0.16 }))),
  'digin.boom': () => play('dboom', 110, 2300, (near, far, now) => [...burst([[near, 0.95], [far, 0.4]], now, { from: any(2600, 4600), to: 120, attack: 0.003, decay: 0.42 }), ...slide([[near, 1], [far, 0.25]], now, { from: any(95, 130), to: 30, bend: 0.22, decay: 0.5 }), ...[0, 1, 2].flatMap(() => burst([[near, 0.08]], now + any(0.2, 0.7), { ink: 'pink', kind: 'bandpass', from: any(500, 1900), q: 2, decay: 0.05 }))]),
  'digin.smash': () => play('dsmash', 120, 1300, (near, far, now) => [...[2300, 3100, 4100].flatMap((from, i) => slide([[near, 0.05]], now + i * 0.02, { shape: 'triangle', from, decay: 0.1 })), ...burst([[near, 0.4], [far, 0.12]], now + 0.03, { ink: 'brown', from: 1300, to: 260, attack: 0.05, decay: 0.5 })]),
  'digin.splat': () => play('dsplat', 110, 500, (near, _, now) => burst([[near, 0.26]], now, { ink: 'pink', kind: 'bandpass', from: 1300, to: 300, q: 2.4, decay: 0.1 })),
  'digin.freeze': () => play('dfreeze', 200, 1200, (near, far, now) => notes([[near, 0.07], [far, 0.06]], now, [[2093, 0], [2637, 0.04], [3136, 0.08], [3951, 0.13]], 'triangle', 0.35)),
  'digin.steam': () => play('dsteam', 260, 800, (near, _, now) => burst([[near, 0.09]], now, { kind: 'highpass', from: 2600, attack: 0.03, decay: 0.36 })),
  'digin.splash': () => play('dsplash', 180, 700, (near, _, now) => burst([[near, 0.2]], now, { ink: 'pink', kind: 'bandpass', from: 600, to: 1900, q: 0.9, attack: 0.02, decay: 0.24 })),
  'digin.light': () => play('dlight', 200, 1500, (near, far, now) => slide([[near, 0.05], [far, 0.07]], now, { from: 900, to: 2300, attack: 0.04, decay: 0.7, bend: 0.4 })),
  'digin.spade': () => play('dspade', 150, 700, (near, far, now) => [...burst([[near, 0.26]], now, { ink: 'pink', kind: 'bandpass', from: 1400, to: 3200, q: 1.2, attack: 0.02, decay: 0.08 }), ...burst([[near, 0.34], [far, 0.05]], now + 0.13, { ink: 'brown', from: 900, to: 160, decay: 0.13 })]),
  'digin.hammer': () => play('dhammer', 170, 700, (near, far, now) => [...clang([[near, 0.05], [far, 0.02]], now, any(950, 1250), 0.12), ...burst([[near, 0.2]], now, { kind: 'bandpass', from: 520, q: 3, decay: 0.05 })]),
  'digin.chop': () => play('dchop', 150, 500, (near, far, now) => [...burst([[near, 0.3], [far, 0.06]], now, { ink: 'pink', kind: 'bandpass', from: 760, to: 300, q: 2.6, decay: 0.08 }), ...slide([[near, 0.16]], now, { shape: 'triangle', from: 230, to: 130, decay: 0.06 })]),
  'digin.built': () => play('dbuilt', 140, 800, (near, far, now) => notes([[near, 0.12], [far, 0.05]], now, [[392, 0], [587, 0.07]], 'triangle', 0.16)),
  'digin.plan': () => play('dplan', 60, 300, (near, _, now) => slide([[near, 0.16]], now, { shape: 'triangle', from: 430, to: 520, decay: 0.05 })),
  'digin.down': () => play('dtake', 150, 600, (near, _, now) => notes([[near, 0.12]], now, [[392, 0], [262, 0.07]], 'triangle', 0.14)),
  'digin.tooth': () => play('dtooth', 45, 300, (near, _, now) => slide([[near, 0.1]], now, { shape: 'triangle', from: any(1250, 1420), to: 1900, decay: 0.06 })),
  'digin.level': () => play('dlevel', 400, 1700, (near, far, now) => notes([[near, 0.11], [far, 0.08]], now, [[523, 0], [659, 0.07], [784, 0.14], [1047, 0.21]], 'square', 0.22)),
  'digin.chose': () => play('dchose', 120, 1100, (near, far, now) => notes([[near, 0.13], [far, 0.06]], now, [[587, 0], [880, 0.07]], 'triangle', 0.26)),
  'digin.gold': () => play('dgold', 500, 2600, (near, far, now) => notes([[near, 0.1], [far, 0.1]], now, [[523, 0], [784, 0.1], [1047, 0.2], [1319, 0.3], [1568, 0.45], [2093, 0.6]], 'square', 0.45)),
  'digin.crate': () => play('dcrate', 300, 1300, (near, far, now) => [...burst([[near, 0.28]], now, { ink: 'pink', kind: 'bandpass', from: 700, to: 260, q: 2, decay: 0.12 }), ...notes([[near, 0.1], [far, 0.06]], now + 0.12, [[784, 0], [988, 0.08], [1175, 0.16]], 'triangle', 0.24)]),
  'digin.fall': () => play('dfall', 400, 1600, (near, far, now) => [...slide([[near, 0.2], [far, 0.08]], now, { shape: 'sawtooth', from: 440, to: 82, bend: 0.6, decay: 0.7 }), ...burst([[near, 0.4]], now + 0.45, { ink: 'brown', from: 500, to: 90, decay: 0.2 })]),
  'digin.up': () => play('dup', 400, 1300, (near, far, now) => notes([[near, 0.14], [far, 0.06]], now, [[330, 0], [440, 0.09], [659, 0.18]], 'triangle', 0.26)),
  'digin.scream': () => play('dscream', 900, 2200, (near, far, now) => [...slide([[near, 0.11], [far, 0.16]], now, { shape: 'sawtooth', from: 900, to: 2100, bend: 0.3, attack: 0.04, hold: 0.5, decay: 0.4, tremble: 17 }), ...slide([[near, 0.05]], now, { shape: 'square', from: 940, to: 2230, bend: 0.3, attack: 0.04, hold: 0.5, decay: 0.4, tremble: 23 })]),
  'digin.organ': () => play('dorgan', 1800, 3600, (near, far, now) => [[147, 0], [175, 0], [220, 0], [139, 0.9], [165, 0.9], [208, 0.9]].flatMap(([from, at]) => slide([[near, 0.045], [far, 0.1]], now + at!, { shape: 'square', from: from!, attack: 0.03, hold: 0.6, decay: 0.5 }))),
  'digin.roar': () => play('droar', 900, 3200, (near, far, now) => groan([[near, 0.16], [far, 0.2]], now, 74, 44, 1.7)),
  'digin.speech': () => play('dspeech', 900, 1800, (near, far, now) => [0, 0.17, 0.3, 0.5].flatMap((at, i) => slide([[near, 0.1], [far, 0.07]], now + at, { shape: 'sawtooth', from: 180 + (i * 37) % 60, to: 130, decay: 0.13 }))),
  'digin.alarm': () => play('dalarm', 600, 1700, (near, far, now) => Array.from({ length: 12 }, (_, i) => clang([[near, 0.05], [far, 0.03]], now + i * 0.07, i & 1 ? 1800 : 1500, 0.07)).flat()),
  'digin.cans': () => play('dcans', 380, 700, (near, far, now) => [0, 0.06, 0.15].flatMap(at => clang([[near, 0.05], [far, 0.03]], now + at, any(1400, 2400), 0.07))),
  'digin.rake': () => play('drake', 140, 500, (near, _, now) => [...slide([[near, 0.3]], now, { shape: 'triangle', from: 900, to: 520, decay: 0.07 }), ...burst([[near, 0.2]], now, { kind: 'bandpass', from: 1400, q: 4, decay: 0.04 })]),
  'digin.snap': () => play('dsnap', 200, 700, (near, far, now) => clang([[near, 0.16], [far, 0.06]], now, 760, 0.2)),
  'digin.spring': () => play('dspring', 200, 900, (near, _, now) => slide([[near, 0.26]], now, { shape: 'triangle', from: 160, to: 620, bend: 0.2, decay: 0.42, tremble: 24 })),
  'digin.log': () => play('dlog', 600, 2600, (near, far, now) => Array.from({ length: 7 }, (_, i) => burst([[near, 0.5], [far, 0.15]], now + i * 0.17, { ink: 'brown', from: 260, to: 90, decay: 0.16 })).flat()),
  'digin.lob': () => play('dlob', 200, 1100, (near, far, now) => [...slide([[near, 0.5], [far, 0.16]], now, { from: 170, to: 52, decay: 0.2 }), ...burst([[near, 0.2]], now, { ink: 'pink', from: 900, to: 200, decay: 0.12 })]),
  'digin.bark': () => play('dbark', 400, 900, (near, _, now) => [0, 0.2].flatMap(at => [...slide([[near, 0.3]], now + at, { shape: 'sawtooth', from: 420, to: 200, decay: 0.1 }), ...burst([[near, 0.16]], now + at, { ink: 'pink', kind: 'bandpass', from: 1200, q: 1.5, decay: 0.07 })])),
  'digin.crow': () => play('dcrow', 900, 900, (near, far, now) => [0, 0.19].flatMap(at => slide([[near, 0.05], [far, 0.05]], now + at, { shape: 'sawtooth', from: 760, to: 520, decay: 0.13, tremble: 38 }))),
  'digin.fuse': () => play('dfuse', 400, 1200, (near, _, now) => burst([[near, 0.1]], now, { kind: 'highpass', from: 4200, attack: 0.1, hold: 0.5, decay: 0.3 })),
  /** The siren of every night, and the bird of every morning */
  'digin.dusk': () => play('ddusk', 1500, 5200, (near, far, now) => [[196, 0.09], [233, 0.06]].flatMap(([from, v]) => slide([[near, v!], [far, v! * 1.4]], now, { shape: 'sawtooth', from: from! * 0.5, to: from, bend: 1.3, attack: 0.6, hold: 1.3, decay: 1.5 }))),
  'digin.dawn': () => play('ddawn', 1500, 4200, (near, far, now) => [...notes([[near, 0.1], [far, 0.1]], now, [[523, 0], [392, 0.16], [523, 0.32], [659, 0.48], [784, 0.64]], 'triangle', 0.34), ...[1.2, 1.36, 1.95, 2.1, 2.26].flatMap(at => slide([[near, 0.035], [far, 0.05]], now + at, { from: 2700, to: any(3400, 4200), decay: 0.09 }))]),
  'digin.closed': () => play('dclosed', 900, 4200, (near, far, now) => [...burst([[near, 1.1], [far, 0.7]], now, { from: 3800, to: 80, decay: 1.1 }), ...slide([[near, 1]], now, { from: 82, to: 26, decay: 1 }), ...notes([[near, 0.1], [far, 0.1]], now + 0.5, [[392, 0], [523, 0.14], [659, 0.28], [784, 0.42]], 'square', 0.4)]),
  'digin.won': () => play('dwon', 2000, 6200, (near, far, now) => notes([[near, 0.11], [far, 0.1]], now + 0.5, [[523, 0], [523, 0.18], [523, 0.36], [659, 0.54], [784, 0.9], [659, 1.15], [784, 1.3], [1047, 1.5], [1319, 1.5]], 'square', 0.6)),
  'digin.lost': () => play('dlost', 2000, 5200, (near, far, now) => notes([[near, 0.12], [far, 0.12]], now, [[440, 0], [415, 0.34], [392, 0.68], [349, 1.02], [294, 1.5], [147, 1.5]], 'sawtooth', 0.7))
}

// ---- The music: a slow tune on a broken fairground organ by day, and boots in the mud by night

export type Mood = 'day' | 'night' | 'deep' | 'boss'
let mood: Mood = 'night'
/** What the band should play from the next bar on */
export const setNight = (next: Mood) => void (mood = next)

/** One bar: sixteen steps of bass, of chords, of melody and of drums. A dot is silence; notes are written as `D2`. */
interface Bar { bass: string; stab: string; tune?: string; drums: string }
const bar = (bass: string, stab: string, drums: string, tune?: string): Bar => ({ bass, stab, drums, tune })
const PIECES: Record<Mood, { bpm: number; bars: Bar[] }> = {
  day: { bpm: 92, bars: [
    bar('D2 . . . . . A2 . D2 . . . A1 . . .', '. . . . F3,A3 . . . . . . . F3,A3 . . .', 'k . h . . . h . k . h . . . h .', 'A4 . . . D5 . . . C5 . A4 . F4 . . .'),
    bar('G1 . . . . . D2 . G1 . . . D2 . . .', '. . . . G3,A#3 . . . . . . . G3,A#3 . . .', 'k . h . . . h . k . h . . . h .', 'G4 . . . A#4 . A4 . G4 . . . . . . .'),
    bar('A1 . . . . . E2 . A1 . . . E2 . . .', '. . . . G3,C#4 . . . . . . . G3,C#4 . . .', 'k . h . . . h . k . h . . . h .', 'E4 . . . G4 . . . A4 . G4 . E4 . C#4 .'),
    bar('D2 . . . . . A1 . D2 . F2 . E2 . C#2 .', '. . . . F3,A3 . . . . . . . . . . .', 'k . h . . . h . k . h . s . h .', 'D4 . . . . . . . . . . . . . . .'),
    bar('A#1 . . . . . F2 . A#1 . . . F2 . . .', '. . . . D3,F3 . . . . . . . D3,F3 . . .', 'k . h . . . h . k . h . . . h .', 'D5 . . . F5 . . . E5 . D5 . C5 . . .'),
    bar('F1 . . . . . C2 . F1 . . . C2 . . .', '. . . . A3,C4 . . . . . . . A3,C4 . . .', 'k . h . . . h . k . h . . . h .', 'A4 . . . C5 . . . A4 . . . . . . .'),
    bar('G1 . . . . . D2 . A1 . . . E2 . . .', '. . . . G3,A#3 . . . . . . . G3,C#4 . . .', 'k . h . . . h . k . h . . . h .', 'A#4 . . . A4 . G4 . A4 . . . G4 . E4 .'),
    bar('D2 . . . A1 . . . D2 . . . . . . .', '. . . . F3,A3 . . . . . . . . . . .', 'k . h . . . h . k . . . s . s s', 'D4 . . . . . . . . . . . . . . .')
  ] },
  night: { bpm: 124, bars: [
    bar('D2 . D2 D2 . . D2 . F2 . . . E2 . C2 .', '. . . . . . . . . . . . . . . .', 'k . h . s . h . k . h h s . h .'),
    bar('D2 . D2 D2 . . D2 . A1 . . . C2 . C#2 .', '. . . . . . . . . . . . . . . .', 'k . h . s . h . k . h h s . h s'),
    bar('D2 . D2 D2 . . D2 . F2 . . . E2 . C2 .', 'D3,F3 . . . . . . . . . . . C3,E3 . . .', 'k . h . s . h . k . h h s . h .', 'D4 . . . . . . . . . . . C#4 . . .'),
    bar('A#1 . A#1 A#1 . . A#1 . A1 . . . A1 . C#2 .', 'D3,F3 . . . . . . . C#3,E3 . . . . . . .', 'k . h . s . h . k . h h s . s s', 'F4 . . . E4 . . . C#4 . . . . . . .'),
    bar('G1 . G1 G1 . . G1 . A#1 . . . A1 . G1 .', 'A#2,D3 . . . . . . . . . . . . . . .', 'k . h . s . h . k . h h s . h .', 'G4 . . . . . A#4 . A4 . . . G4 . . .'),
    bar('A1 . A1 A1 . . A1 . C#2 . . . E2 . G2 .', 'C#3,E3 . . . . . . . . . . . . . . .', 'k . h . s . h . k . h h s . h s', 'E4 . . . . . . . . . . . . . . .')
  ] },
  deep: { bpm: 138, bars: [
    bar('D2 D2 . D2 . D2 . D2 F2 . F2 . E2 . C2 .', 'D3,F3,A3 . . . . . D3,F3 . . . . . . . . .', 'k . h h s . h k k . h h s . h h', 'D5 . . . C5 . A4 . . . F4 . . . . .'),
    bar('D2 D2 . D2 . D2 . D2 A#1 . A#1 . A1 . A1 .', '. . . . . . . . D3,F3 . . . C#3,E3 . . .', 'k . h h s . h k k . h h s . s s', 'A4 . . . . . . . A#4 . . . A4 . . .'),
    bar('G1 G1 . G1 . G1 . G1 A#1 . A#1 . D2 . G1 .', 'A#2,D3,G3 . . . . . A#2,D3 . . . . . . . . .', 'k . h h s . h k k . h h s . h h', 'G4 . . . A#4 . D5 . . . C5 . A#4 . . .'),
    bar('A1 A1 . A1 . A1 . A1 C#2 . C#2 . E2 . G2 .', 'C#3,E3,A3 . . . . . . . C#3,G3 . . . . . . .', 'k . h h s . h k k . s . s . s s', 'A4 . . . G4 . . . E4 . . . C#4 . . .')
  ] },
  boss: { bpm: 152, bars: [
    bar('D1 . D2 . D1 . D2 . D1 . D2 D#2 . D2 . C#2', 'D3,G#3 . . . . . . . . . D3,G#3 . . . . .', 'k . s . k . s . k k s . k . s s', 'G#4 . . . A4 . . . . . D5 . . . C#5 .'),
    bar('D1 . D2 . D1 . D2 . F1 . F2 . G#1 . A1 .', 'F3,A3 . . . . . . . . . . . . . . .', 'k . s . k . s . k k s . k . s s', 'F4 . . . . . . . . . . . . . . .'),
    bar('A#1 . A#2 . A#1 . A#2 . A1 . A2 . A1 . G#1 .', 'D3,F3,A#3 . . . . . . . C#3,E3,A3 . . . . . . .', 'k . s . k . s . k k s . k . s s', 'D5 . . . F5 . . . E5 . . . C#5 . . .'),
    bar('D1 . D2 . D1 . D2 . D1 D1 D2 D2 D#1 D#1 E1 E1', 'D3,F3,A3 . . . . . . . . . . . . . . .', 'k . s . k . s . k k s k s k s s', 'D5 . . . . . . . . . . . . . . .')
  ] }
}

export function createDigSong() {
  const out = getAudioEngine().getMasterOutput()
  if (!out) return { start() {}, stop() {}, dispose() {} }
  const wet = new Tone.Reverb({ decay: 2.2, wet: 0.22 }).connect(out)
  const bass = new Tone.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.005, decay: 0.2, sustain: 0.3, release: 0.08 }, volume: -12 }).connect(out)
  const reed = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'square' }, envelope: { attack: 0.02, decay: 0.18, sustain: 0.15, release: 0.2 }, volume: -28 }).connect(wet)
  const tune = new Tone.Synth({ oscillator: { type: 'pulse', width: 0.3 }, envelope: { attack: 0.03, decay: 0.25, sustain: 0.35, release: 0.35 }, volume: -24 })
  const shiver = new Tone.Vibrato({ frequency: 5.6, depth: 0.14 }).connect(wet)
  tune.connect(shiver)
  const kick = new Tone.MembraneSynth({ pitchDecay: 0.05, octaves: 4, envelope: { attack: 0.001, decay: 0.24, sustain: 0, release: 0.1 }, volume: -14 }).connect(out)
  const snare = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.001, decay: 0.1, sustain: 0, release: 0.02 }, volume: -22 }).connect(wet)
  const hat = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.025, sustain: 0, release: 0.01 }, volume: -32 }).connect(out)
  let step = 0, piece = PIECES[mood], playing = mood, lines: string[][] = []
  const loop = new Tone.Loop((time) => {
    const at = step % 16
    if (!at) {
      if (playing !== mood) {
        playing = mood
        piece = PIECES[mood]
        step = 0
        Tone.getTransport().bpm.rampTo(piece.bpm, 0.3, time)
      }
      const now = piece.bars[step / 16 % piece.bars.length]!
      lines = [now.bass, now.stab, now.tune ?? '', now.drums].map(line => line.split(' '))
    }
    const [b, s, t, d] = lines.map(line => line[at] || '.') as [string, string, string, string]
    if (b !== '.') bass.triggerAttackRelease(b, '16n', time)
    if (s !== '.') reed.triggerAttackRelease(s.split(','), playing === 'day' ? '16n' : '8n', time)
    if (t !== '.') tune.triggerAttackRelease(t, playing === 'day' ? '8n' : '4n', time)
    if (d === 'k') kick.triggerAttackRelease('C1', '16n', time)
    else if (d === 's') snare.triggerAttackRelease('16n', time)
    else if (d === 'h') hat.triggerAttackRelease('64n', time)
    step++
  }, '16n')
  return {
    start() {
      playing = mood
      piece = PIECES[mood]
      step = 0
      Tone.getTransport().bpm.value = piece.bpm
      loop.start(0)
      Tone.getTransport().start()
    },
    stop() {
      Tone.getTransport().stop()
      Tone.getTransport().position = 0
      loop.stop()
    },
    dispose() {
      for (const part of [loop, bass, reed, tune, shiver, kick, snare, hat, wet]) part.dispose()
    }
  }
}

/** Every bar has sixteen steps, or the band falls apart. For the test. */
export const wrong = () => Object.entries(PIECES).flatMap(([name, { bars }]) => bars.flatMap((one, i) => [one.bass, one.stab, one.drums, one.tune ?? one.bass].some(line => line.split(' ').length !== 16) ? [`${name} ${i}`] : []))
