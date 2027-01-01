import { getAudioEngine, Tone } from '~/audio/engine'

/** Brass, steam and boilerplate. Every shell has its own sound when it winds up, so you can hear which one comes. */
const last: Record<string, number> = {}
type Part = { dispose: () => unknown }
function play(name: string, pause: number, life: number, make: (out: Tone.InputNode, now: number) => Part[]) {
  const engine = getAudioEngine(), out = engine.getMasterOutput(), at = Date.now()
  if (!out || !engine.isInitialized() || at - (last[name] ?? 0) < pause) return
  last[name] = at
  // A browser that was busy for a moment may refuse a note. The game goes on.
  try {
    const parts = make(out, Tone.now() + .01)
    setTimeout(() => parts.forEach(part => part.dispose()), life)
  } catch {
    last[name] = 0
  }
}
type Wave = 'triangle' | 'square' | 'sawtooth' | 'sine'
const tone = (out: Tone.InputNode, type: Wave, volume: number, { attack = .003, decay = .14, sustain = 0, release = .06 } = {}) => {
  const s = new Tone.Synth({ oscillator: { type }, envelope: { attack, decay, sustain, release } }).connect(out)
  s.volume.value = volume
  return s
}
const thud = (out: Tone.InputNode, volume: number, decay = .2, octaves = 4) => {
  const s = new Tone.MembraneSynth({ pitchDecay: .04, octaves, oscillator: { type: 'sine' }, envelope: { attack: .001, decay, sustain: 0, release: .08 } }).connect(out)
  s.volume.value = volume
  return s
}
/** Steam, dust and fire: noise through a filter that may slide */
const hiss = (out: Tone.InputNode, now: number, { from, to, long, volume, type = 'bandpass', attack = .01, q = .8, colour = 'white' }: { from: number; to: number; long: number; volume: number; type?: BiquadFilterType; attack?: number; q?: number; colour?: 'white' | 'pink' | 'brown' }) => {
  const f = new Tone.Filter({ type, frequency: from, Q: q }).connect(out), n = new Tone.NoiseSynth({ noise: { type: colour }, envelope: { attack, decay: long, sustain: 0, release: .05 } }).connect(f)
  n.volume.value = volume
  f.frequency.setValueAtTime(from, now)
  f.frequency.exponentialRampToValueAtTime(to, now + attack + long)
  n.triggerAttackRelease(attack + long, now)
  return [n, f]
}
const clang = (out: Tone.InputNode, volume: number, decay = .4, pitch = 5.1) => {
  const s = new Tone.MetalSynth({ envelope: { attack: .001, decay, release: .1 }, harmonicity: pitch, modulationIndex: 22, resonance: 2600, octaves: 1.3 }).connect(out)
  s.volume.value = volume
  return s
}
/** A note that slides */
const slide = (s: Tone.Synth, now: number, from: number, to: number, long: number) => {
  s.triggerAttackRelease(from, long, now)
  s.frequency.setValueAtTime(from, now)
  s.frequency.exponentialRampToValueAtTime(to, now + long)
}
const tune = (s: { triggerAttackRelease: (note: string, length: number, time: number) => unknown }, now: number, notes: [note: string, at: number, long?: number][]) => notes.forEach(([note, at, long]) => s.triggerAttackRelease(note, long ?? .08, now + at))

/** A squeezebox with a voice per note of the chord. Tone's own PolySynth starts later notes from a timer, and trips over them after a stall. */
const reeds = (out: Tone.InputNode, voices: number, volume: number, envelope: Parameters<typeof tone>[3]) => Array.from({ length: voices }, () => tone(out, 'sawtooth', volume, envelope))
const squeeze = (box: Tone.Synth[], chord: readonly string[], long: number, time: number) => chord.forEach((note, i) => box[i]?.triggerAttackRelease(note, long, time))

const boom = (out: Tone.InputNode, now: number, size = 1) => {
  const k = thud(out, -5 + size * 2, .5 * size, 5)
  k.triggerAttackRelease(size > 1.2 ? 'C1' : 'F1', .3, now)
  return [k, ...hiss(out, now, { from: 1800, to: 120, long: .5 * size, volume: -11 + size * 2, type: 'lowpass', colour: 'brown', attack: .002 })]
}

export const starchSfx = {
  // ------------------------------------------------------------ what you look up for
  /** Low horn: something comes at you. The note tells which shell it is. */
  'heavystarch.look0': () => play('look', 300, 1900, (out, now) => {
    // Fry lance: a horn that climbs, over hot fat
    const s = tone(out, 'sawtooth', -17, { attack: .05, decay: .3, sustain: .6, release: .2 }), low = tone(out, 'triangle', -8, { attack: .05, decay: .3, sustain: .7, release: .2 })
    slide(s, now, 110, 233, 1.3)
    slide(low, now, 55, 116, 1.3)
    return [s, low, ...hiss(out, now, { from: 1800, to: 6500, long: 1.4, volume: -25, attack: .2, q: 1.6 })]
  }),
  'heavystarch.look1': () => play('look', 300, 1900, (out, now) => {
    // Mash mortar: two fat notes down, and a gulp
    const s = tone(out, 'sawtooth', -15, { attack: .04, decay: .2, sustain: .6, release: .2 }), low = tone(out, 'triangle', -6, { attack: .04, decay: .2, sustain: .7, release: .2 }), g = tone(out, 'sine', -9, { decay: .2 })
    tune(s, now, [['F2', 0, .42], ['B1', .5, .7]])
    tune(low, now, [['F1', 0, .42], ['B0', .5, .7]])
    for (const at of [.25, .8, 1.05]) slide(g, now + at, 150, 420, .12)
    return [s, low, g]
  }),
  'heavystarch.look2': () => play('look', 300, 1700, (out, now) => {
    // Tot swarm: three quick toots and a rattle
    const s = tone(out, 'square', -20, { attack: .01, decay: .1, sustain: .5, release: .05 }), low = tone(out, 'triangle', -8, { attack: .01, decay: .1, sustain: .6, release: .05 }), r = tone(out, 'triangle', -14, { decay: .03 })
    tune(s, now, [['D3', 0, .12], ['D3', .2, .12], ['A3', .4, .45]])
    tune(low, now, [['D2', 0, .12], ['D2', .2, .12], ['A1', .4, .45]])
    for (let i = 0; i < 14; i++) r.triggerAttackRelease(i % 2 ? 'G5' : 'D5', .02, now + .2 + i * .07)
    return [s, low, r]
  }),
  'heavystarch.look4': () => play('look', 300, 2600, (out, now) => {
    const s = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'sawtooth' }, envelope: { attack: .3, decay: .2, sustain: .8, release: .4 } }).connect(out)
    s.volume.value = -19
    s.triggerAttackRelease(['D2', 'A2', 'D3', 'F#3', 'A3'], 1.7, now)
    return [s, ...hiss(out, now, { from: 200, to: 7000, long: 1.7, volume: -18, attack: .5 })]
  }),
  // ------------------------------------------------------------ shots
  'heavystarch.launch0': () => play('launch0', 60, 900, (out, now) => {
    const s = tone(out, 'sawtooth', -15, { decay: .3 })
    slide(s, now, 1400, 160, .3)
    return [s, ...boom(out, now, .7), ...hiss(out, now, { from: 5000, to: 900, long: .5, volume: -18 })]
  }),
  'heavystarch.launch1': () => play('launch1', 60, 3600, (out, now) => {
    const s = tone(out, 'sine', -19, { attack: .3, decay: .5, sustain: .5, release: .2 }), g = tone(out, 'sine', -5, { decay: .25 })
    slide(g, now, 240, 60, .25)
    // The whistle of something heavy that comes back down
    slide(s, now + 1.3, 1500, 330, 2)
    return [s, g, ...boom(out, now, .9)]
  }),
  'heavystarch.launch2': () => play('launch2', 60, 900, (out, now) => {
    const s = thud(out, -7, .12)
    tune(s, now, [['C3', 0], ['E3', .1], ['G3', .2]])
    return [s, ...hiss(out, now, { from: 900, to: 3800, long: .5, volume: -19 })]
  }),
  'heavystarch.launch4': () => play('launch4', 60, 2200, (out, now) => {
    const s = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'sawtooth' }, envelope: { attack: .01, decay: .9, sustain: .1, release: .4 } }).connect(out)
    s.volume.value = -14
    s.triggerAttackRelease(['D3', 'A3', 'D4', 'F#4'], 1, now)
    return [s, ...boom(out, now, 1.9)]
  }),
  'heavystarch.hit0': () => play('hit', 50, 1500, (out, now) => {
    const c = clang(out, -19, .5)
    c.triggerAttackRelease(160, .3, now)
    return [c, ...boom(out, now, 1.3), ...hiss(out, now + .1, { from: 5200, to: 2200, long: .9, volume: -23 })]
  }),
  'heavystarch.hit1': () => play('hit', 50, 1600, (out, now) => {
    const g = tone(out, 'sine', -6, { decay: .3 })
    slide(g, now, 320, 50, .35)
    return [g, ...boom(out, now, 1.6), ...hiss(out, now + .05, { from: 700, to: 220, long: .5, volume: -9, q: 3 })]
  }),
  'heavystarch.hit2': () => play('hit2', 50, 1100, (out, now) => boom(out, now, .8)),
  'heavystarch.block': () => play('block', 60, 1500, (out, now) => {
    const c = clang(out, -15, 1, 3.1), s = tone(out, 'triangle', -9, { decay: .5 })
    c.triggerAttackRelease(330, .5, now)
    tune(s, now, [['D5', 0, .3], ['A5', .06, .4]])
    return [c, s]
  }),
  'heavystarch.dodge': () => play('dodge', 60, 1200, (out, now) => {
    const s = tone(out, 'triangle', -10, { decay: .3 })
    slide(s, now, 300, 900, .25)
    return [s, ...hiss(out, now, { from: 400, to: 2400, long: .35, volume: -14, attack: .08 })]
  }),
  'heavystarch.melt': () => play('melt', 60, 800, (out, now) => {
    const s = tone(out, 'triangle', -14, { decay: .06 })
    tune(s, now, [['G5', 0], ['E5', .07], ['C6', .13]])
    return [s, ...hiss(out, now, { from: 3000, to: 900, long: .35, volume: -15 })]
  }),
  'heavystarch.vent': () => play('vent', 200, 2200, (out, now) => {
    const s = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: .06, decay: .2, sustain: .7, release: .3 } }).connect(out)
    s.volume.value = -14
    s.triggerAttackRelease(['G4', 'B4', 'D5', 'F5'], 1, now)
    return [s, ...hiss(out, now, { from: 3800, to: 2200, long: 1.3, volume: -13, attack: .04 })]
  }),
  'heavystarch.boom': () => play('boom', 80, 1400, (out, now) => boom(out, now, 1.3)),
  'heavystarch.blown': () => play('blown', 300, 2200, (out, now) => {
    const c = clang(out, -17, 1)
    c.triggerAttackRelease(90, .8, now)
    return [c, ...boom(out, now, 1.7), ...hiss(out, now + .15, { from: 6000, to: 800, long: 1.4, volume: -14 })]
  }),
  'heavystarch.hay': () => play('hay', 60, 700, (out, now) => hiss(out, now, { from: 2600, to: 500, long: .4, volume: -9, q: .5 })),
  'heavystarch.hop': () => play('hop', 80, 1200, (out, now) => {
    const s = tone(out, 'sawtooth', -17, { decay: .3 })
    slide(s, now, 70, 260, .28)
    return [s, ...hiss(out, now, { from: 900, to: 4200, long: .4, volume: -13 })]
  }),
  'heavystarch.land': () => play('land', 80, 1500, (out, now) => {
    const c = clang(out, -25, .5)
    c.triggerAttackRelease(70, .3, now)
    return [c, ...boom(out, now, 1.5)]
  }),
  'heavystarch.step': () => play('step', 240, 600, (out, now) => {
    const s = thud(out, -15, .16, 3)
    s.triggerAttackRelease('D1', .1, now)
    return [s]
  }),
  // ------------------------------------------------------------ the county
  'heavystarch.ding': () => play('ding', 800, 1400, (out, now) => {
    // The desk bell, before every polite attack
    const s = tone(out, 'sine', -9, { decay: .9 })
    tune(s, now, [['B5', 0, .5], ['B5', .16, .6]])
    return [s]
  }),
  'heavystarch.drone': () => play('drone', 400, 1300, (out, now) => {
    const s = tone(out, 'sawtooth', -24, { attack: .2, decay: .3, sustain: .6, release: .3 })
    slide(s, now, 130, 190, .9)
    return [s]
  }),
  'heavystarch.bite': () => play('bite', 200, 700, (out, now) => {
    const c = clang(out, -24, .12)
    for (let i = 0; i < 4; i++) c.triggerAttackRelease(210 + i % 2 * 60, .06, now + i * .09)
    return [c]
  }),
  'heavystarch.dronedown': () => play('dronedown', 60, 900, (out, now) => {
    const s = tone(out, 'square', -20, { decay: .3 })
    slide(s, now, 900, 110, .35)
    return [s, ...boom(out, now, .6)]
  }),
  'heavystarch.carrierhit': () => play('carrierhit', 60, 1400, (out, now) => {
    const c = clang(out, -16, .7, 2.3)
    c.triggerAttackRelease(120, .5, now)
    return [c, ...boom(out, now, 1.1)]
  }),
  'heavystarch.bonk': () => play('bonk', 80, 500, (out, now) => {
    const s = thud(out, -8, .1, 1)
    tune(s, now, [['G3', 0], ['D3', .12]])
    return [s]
  }),
  /** A drawer slides open: a ratchet, then the note of its shell */
  'heavystarch.drawer': () => play('drawer', 80, 1100, (out, now) => {
    const c = clang(out, -25, .08), s = tone(out, 'triangle', -11, { decay: .35 })
    for (let i = 0; i < 6; i++) c.triggerAttackRelease(300, .03, now + i * .05)
    tune(s, now, [['E5', .34, .3], ['B5', .44, .3]])
    return [c, s]
  }),
  'heavystarch.drawerhit': () => play('drawerhit', 80, 2400, (out, now) => {
    const c = clang(out, -14, 1.2, 2.1), s = tone(out, 'sawtooth', -19, { decay: .5, sustain: .2, release: .3 })
    c.triggerAttackRelease(85, 1, now)
    tune(s, now, [['D4', .1, .1], ['F#4', .2, .1], ['A4', .3, .1], ['D5', .4, .5]])
    return [c, s, ...boom(out, now, 1.8)]
  }),
  'heavystarch.crank': () => play('crank', 120, 400, (out, now) => {
    const c = clang(out, -23, .06)
    c.triggerAttackRelease(140, .05, now)
    c.triggerAttackRelease(190, .05, now + .11)
    return [c]
  }),
  /** Six winters apart, and then this sound */
  'heavystarch.clamp': () => play('clamp', 1000, 5200, (out, now) => {
    const c = clang(out, -9, 2.4, 1.7), s = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'sawtooth' }, envelope: { attack: .02, decay: .6, sustain: .5, release: 1.2 } }).connect(out)
    s.volume.value = -17
    c.triggerAttackRelease(55, 2, now)
    s.triggerAttackRelease(['D2', 'A2', 'D3', 'F#3', 'A3', 'D4'], 2, now + .45)
    return [c, s, ...boom(out, now, 2.2)]
  }),
  'heavystarch.ko': () => play('ko', 500, 2600, (out, now) => {
    const s = tone(out, 'sawtooth', -15, { attack: .02, decay: .2, sustain: .5, release: .2 })
    tune(s, now, [['A3', .5, .14], ['D4', .68, .14], ['F#4', .86, .14], ['A4', 1.04, .7]])
    return [s, ...boom(out, now, 2)]
  }),
  // ------------------------------------------------------------ inside: dry, close and short
  'heavystarch.pick': () => play('pick', 40, 250, (out, now) => {
    const s = tone(out, 'triangle', -11, { decay: .06 })
    tune(s, now, [['E4', 0, .04], ['B4', .05, .05]])
    return [s]
  }),
  'heavystarch.drop': () => play('drop', 40, 300, (out, now) => {
    const s = thud(out, -13, .07, 2)
    s.triggerAttackRelease('A2', .05, now)
    return [s]
  }),
  /** The click for looking down again: your hands did it */
  'heavystarch.load': () => play('load', 40, 500, (out, now) => {
    const c = clang(out, -21, .07), k = thud(out, -8, .1, 2)
    c.triggerAttackRelease(420, .04, now)
    k.triggerAttackRelease('G2', .06, now + .06)
    c.triggerAttackRelease(620, .04, now + .11)
    return [c, k]
  }),
  'heavystarch.feed': () => play('feed', 60, 1000, (out, now) => {
    const k = thud(out, -9, .12, 2)
    k.triggerAttackRelease('C2', .08, now)
    return [k, ...hiss(out, now + .05, { from: 300, to: 1100, long: .6, volume: -9, type: 'lowpass', colour: 'brown', attack: .1 })]
  }),
  'heavystarch.trigger': () => play('trigger', 60, 300, (out, now) => {
    const c = clang(out, -23, .05)
    c.triggerAttackRelease(700, .03, now)
    return [c]
  }),
  'heavystarch.fixing': () => play('fixing', 100, 300, (out, now) => {
    const k = thud(out, -11, .05, 1)
    k.triggerAttackRelease(['A3', 'C4', 'B3'][Math.floor(Math.random() * 3)]!, .04, now)
    return [k]
  }),
  'heavystarch.fixed': () => play('fixed', 60, 600, (out, now) => {
    const s = tone(out, 'triangle', -10, { decay: .12 })
    tune(s, now, [['G4', 0], ['C5', .07], ['E5', .14, .16]])
    return [s]
  }),
  'heavystarch.nosteam': () => play('nosteam', 500, 800, (out, now) => {
    const s = tone(out, 'sawtooth', -20, { decay: .4 })
    slide(s, now, 150, 60, .4)
    return [s, ...hiss(out, now, { from: 1200, to: 300, long: .4, volume: -17 })]
  }),
  'heavystarch.hot': () => play('hot', 1200, 700, (out, now) => {
    const s = tone(out, 'square', -23, { decay: .1, sustain: .3 })
    tune(s, now, [['A5', 0, .1], ['E5', .15, .1], ['A5', .3, .1]])
    return [s]
  }),
  'heavystarch.throw': () => play('throw', 60, 400, (out, now) => hiss(out, now, { from: 700, to: 2600, long: .18, volume: -13, attack: .03 })),
  'heavystarch.catch': () => play('catch', 60, 500, (out, now) => {
    const s = tone(out, 'triangle', -8, { decay: .1 }), k = thud(out, -10, .07, 2)
    k.triggerAttackRelease('D3', .05, now)
    tune(s, now, [['D5', .03], ['A5', .09, .14]])
    return [s, k]
  }),
  /** Out of one laptop and into the other */
  'heavystarch.pass': () => play('pass', 60, 700, (out, now) => {
    const s = tone(out, 'sine', -12, { decay: .3 })
    slide(s, now, 420, 1500, .26)
    return [s, ...hiss(out, now, { from: 900, to: 5200, long: .25, volume: -17 })]
  }),
  'heavystarch.floored': () => play('floored', 100, 700, (out, now) => {
    const s = tone(out, 'triangle', -9, { decay: .3 }), k = thud(out, -9, .12, 2)
    slide(s, now, 700, 180, .3)
    k.triggerAttackRelease('E2', .1, now + .28)
    return [s, k]
  }),
  /** Not sure where to go? A friendly tap on the pipe */
  'heavystarch.guide': () => play('guide', 1500, 900, (out, now) => {
    const s = tone(out, 'sine', -11, { decay: .25 })
    tune(s, now, [['A5', 0, .12], ['D6', .13, .3]])
    return [s]
  }),
  'heavystarch.beat': () => play('beat', 200, 1400, (out, now) => {
    const s = tone(out, 'triangle', -8, { decay: .2 })
    tune(s, now, [['D5', 0], ['F#5', .09], ['A5', .18], ['D6', .27, .4]])
    return [s]
  }),
  'heavystarch.aim': () => play('aim', 40, 200, (out, now) => {
    const c = clang(out, -26, .04)
    c.triggerAttackRelease(900, .02, now)
    return [c]
  }),
  'heavystarch.part': () => play('part', 200, 1900, (out, now) => {
    const c = clang(out, -18, .2), s = tone(out, 'sawtooth', -18, { attack: .01, decay: .2, sustain: .4, release: .2 })
    for (const at of [0, .12, .24]) c.triggerAttackRelease(380, .05, now + at)
    tune(s, now, [['A4', .4, .12], ['D5', .54, .12], ['F#5', .68, .5]])
    return [c, s]
  }),
  'heavystarch.won': () => play('won', 1000, 4200, (out, now) => {
    const s = reeds(out, 4, -17, { attack: .02, decay: .2, sustain: .4, release: .4 })
    for (const [chord, at, long] of [[['D4', 'F#4', 'A4'], 0, .16], [['D4', 'F#4', 'A4'], .22, .16], [['G4', 'B4', 'D5'], .44, .4], [['A4', 'C#5', 'E5'], .9, .4], [['D4', 'A4', 'D5', 'F#5'], 1.4, 1.6]] as const) squeeze(s, chord, long, now + at)
    return s
  })
}

// ------------------------------------------------------------ voices
/** Music goes through here, so it can step back while somebody talks. */
let stage: Tone.Gain | undefined, quiet = false
const QUIET = .34
function hush(on: boolean) {
  quiet = on
  stage?.gain.rampTo(on ? QUIET : 1, on ? .12 : .5)
}
/** Recordings as they came in: small. They become sound only when somebody says them. */
const tapes = new Map<string, Promise<ArrayBuffer | undefined>>()
const fetchTape = (file: string) => {
  let tape = tapes.get(file)
  if (!tape) tapes.set(file, tape = fetch(`/games/heavystarch/voices/${file}`).then(r => r.ok ? r.arrayBuffer() : undefined).catch(() => undefined).then((data) => {
    // The connection was gone for a moment: ask again next time.
    if (!data) tapes.delete(file)
    return data
  }))
  return tape
}
/** Gets recordings in before somebody needs them, a few at a time and in this order. */
export function rehearse(files: string[]) {
  const todo = [...files]
  for (let i = 0; i < 4; i++) void (async () => {
    for (let file = todo.shift(); file; file = todo.shift()) await fetchTape(file)
  })()
}
let speaking: { stop: () => void } | undefined, turn = 0
/** One voice at a time: a new one cuts the old one short. */
export function say(file: string, seconds: number) {
  const engine = getAudioEngine(), out = engine.getMasterOutput(), asked = performance.now(), mine = ++turn
  speaking?.stop()
  if (!out || !engine.isInitialized()) return
  void fetchTape(file).then(async (tape) => {
    if (!tape || mine !== turn) return
    // The browser takes the data away when it reads it, so it gets a copy.
    const sound = await Tone.getContext().decodeAudioData(tape.slice(0)), late = (performance.now() - asked) / 1000
    if (mine !== turn || late > seconds * .5 || !engine.sounding()) return
    const player = new Tone.Player(new Tone.ToneAudioBuffer(sound)).connect(out)
    player.volume.value = 5
    player.fadeOut = .05
    hush(true)
    const end = () => {
      clearTimeout(over)
      if (speaking !== me) return
      speaking = undefined
      hush(false)
      player.stop()
      setTimeout(() => player.dispose(), 200)
    }, over = setTimeout(end, sound.duration * 1000 + 60), me = speaking = { stop: end }
    // A little late is fine; much later it starts where the speaker would be.
    player.start(Tone.now() + .01, late > .35 ? late : 0)
  }).catch(() => {})
}
export function silence() {
  turn++
  speaking?.stop()
}

// ------------------------------------------------------------ music
interface Tune {
  bpm: number
  /** Sixteenths, a note or `.`; every track loops by itself */
  bass: string
  lead?: string
  /** Chords for the squeezebox, `D4+F4` */
  box?: string
  kick?: string
  snare?: string
  hat?: string
  /** Anvil and chains */
  iron?: string
  leadWave?: Wave
  leadLong?: number
  /** The lead rests in every round but the nth */
  rest?: number
  volume?: number
}
const spread = (notes: string, by = 2) => notes.trim().split(/\s+/).flatMap(n => [n, ...Array.from({ length: by - 1 }, () => '.')])

function band(t: Tune) {
  const out = getAudioEngine().getMasterOutput()
  let things: Part[] = [], loop: Tone.Loop | undefined, on = false
  const track = (notes?: string) => notes ? notes.trim().split(/\s+/) : []
  function start() {
    if (on || !out) return
    on = true
    const clock = Tone.getTransport(), back = stage = new Tone.Gain(quiet ? QUIET : 1).connect(out), bus = new Tone.Gain(Tone.dbToGain(t.volume ?? 0)).connect(back)
    clock.stop()
    clock.position = 0
    clock.bpm.value = t.bpm
    const soft = new Tone.Filter({ type: 'lowpass', frequency: 1700 }).connect(bus), warm = new Tone.Filter({ type: 'lowpass', frequency: 700 }).connect(bus)
    const bass = tone(warm, 'sawtooth', -15, { attack: .005, decay: .22, sustain: .15, release: .06 }), lead = tone(soft, t.leadWave ?? 'square', -23, { attack: .01, decay: .16, sustain: .35, release: .1 })
    const box = reeds(soft, 3, -29, { attack: .02, decay: .1, sustain: .25, release: .08 })
    const kick = thud(bus, -13, .18), snare = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: .001, decay: .1, sustain: 0, release: .02 } }).connect(bus), hat = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: .001, decay: .025, sustain: 0, release: .01 } })
    const thin = new Tone.Filter({ type: 'highpass', frequency: 7000 }).connect(bus), iron = clang(bus, -33, .09)
    hat.connect(thin)
    snare.volume.value = -22
    hat.volume.value = -27
    things = [bass, lead, ...box, kick, snare, hat, thin, iron, soft, warm, bus, back]
    const T = { bass: track(t.bass), lead: track(t.lead), box: track(t.box), kick: track(t.kick), snare: track(t.snare), hat: track(t.hat), iron: track(t.iron) }, step = 60 / t.bpm / 4
    let i = 0, before = 0
    const at = (notes: string[]) => notes.length ? notes[i % notes.length]! : '.'
    loop = new Tone.Loop((now) => {
      // After a stall the late steps all land on this moment, and a synth can't start twice at once: leave them out.
      if (now < Math.max(before + .012, Tone.immediate())) {
        i++
        return
      }
      const time = before = now
      const b = at(T.bass), l = at(T.lead), c = at(T.box)
      if (b !== '.') bass.triggerAttackRelease(b, step * 1.7, time)
      if (l !== '.' && (!t.rest || Math.floor(i / T.lead.length) % t.rest)) lead.triggerAttackRelease(l, step * (t.leadLong ?? 1.6), time)
      if (c !== '.') squeeze(box, c.split('+'), step * 1.5, time)
      if (at(T.kick) !== '.') kick.triggerAttackRelease('B0', .1, time)
      if (at(T.snare) !== '.') snare.triggerAttackRelease(.08, time)
      if (at(T.hat) !== '.') hat.triggerAttackRelease(.02, time)
      if (at(T.iron) !== '.') iron.triggerAttackRelease(260, .05, time)
      i++
    }, '16n')
    loop.start(0)
    setTimeout(() => {
      if (on) clock.start()
    }, 80)
  }
  function stop() {
    if (!on) return
    on = false
    Tone.getTransport().stop()
    Tone.getTransport().position = 0
    loop?.stop()
    loop?.dispose()
    if (things.includes(stage!)) stage = undefined
    for (const thing of things) thing.dispose()
    things = []
  }
  return { start, stop, dispose: stop }
}
const eighths = (s: string) => spread(s, 2).join(' ')
const bars = (...list: string[]) => list.join(' ')

/** Two brothers, one tune: the same eight bars come back in every act, in another mood. */
export const starchSongs = {
  /** Porch, rocking chair, something about to go wrong */
  heavystarchyard: () => band({
    bpm: 96, rest: 2, leadWave: 'triangle', leadLong: 2.6,
    bass: eighths(bars('D2 . A2 . D2 . A2 .', 'G2 . D2 . G2 . D2 .', 'D2 . A2 . D2 . F#2 .', 'A2 . E2 . A2 . C#2 .')),
    box: eighths(bars('. D4+F#4+A4 . D4+F#4+A4 . D4+F#4+A4 . D4+F#4+A4', '. G4+B4+D5 . G4+B4+D5 . G4+B4+D5 . G4+B4+D5', '. D4+F#4+A4 . D4+F#4+A4 . D4+F#4+A4 . D4+F#4+A4', '. C#4+E4+A4 . C#4+E4+A4 . C#4+E4+G4 . C#4+E4+G4')),
    lead: eighths(bars('A4 . D5 E5 F#5 . D5 .', 'B4 . D5 . B4 A4 G4 .', 'A4 . D5 E5 F#5 . A5 .', 'G5 F#5 E5 . C#5 . . .')),
    kick: eighths('x . . . x . . .'), hat: eighths('. x . x . x . x')
  }),
  /** Two fools with cannons */
  heavystarchduel: () => band({
    bpm: 138, rest: 3, volume: 1,
    bass: eighths(bars('D2 D2 A2 D2 F2 D2 A2 C3', 'D2 D2 A2 D2 G2 F2 E2 C2', 'A#1 A#1 F2 A#1 D2 A#1 F2 G2', 'A1 A1 E2 A1 C#2 E2 G2 A2')),
    box: eighths(bars('. D4+F4+A4 . D4+F4+A4 . D4+F4+A4 . .', '. D4+F4+A4 . D4+F4+A4 . G4+A#4+D5 . .', '. D4+F4+A#4 . D4+F4+A#4 . D4+F4+A#4 . .', '. C#4+E4+A4 . C#4+E4+A4 . C#4+E4+G4 . .')),
    lead: eighths(bars('D5 . A4 D5 F5 . E5 D5', 'A4 . . D5 G5 F5 E5 .', 'D5 . A#4 D5 F5 . G5 F5', 'E5 . C#5 . A4 . . .')),
    kick: 'x . . . . . x . x . . . . . . .', snare: '. . . . x . . . . . . . x . . x', hat: '. . x . . . x . . . x . . . x x', iron: '. . . . . . . . . . . . . . x .'
  }),
  /** Brothers, back to back, and the sky full of clerks */
  heavystarchraid: () => band({
    bpm: 152, rest: 2, leadWave: 'sawtooth', volume: 1,
    bass: bars('E2 . E2 E2 . E2 . E2 E2 . E2 . G2 . F#2 .', 'E2 . E2 E2 . E2 . E2 E2 . E2 . B2 . A2 .', 'C2 . C2 C2 . C2 . C2 C2 . C2 . E2 . D2 .', 'B1 . B1 B1 . B1 . B1 B1 . D#2 . F#2 . A2 .'),
    lead: eighths(bars('E5 . . B4 E5 . G5 F#5', 'E5 . . . . . B4 D5', 'E5 . . C5 E5 . G5 A5', 'F#5 . . D#5 . . B4 .')),
    box: eighths(bars('E4+G4+B4 . . E4+G4+B4 . . E4+G4+B4 .', 'E4+G4+B4 . . E4+G4+B4 . . . .', 'C4+E4+G4 . . C4+E4+G4 . . C4+E4+G4 .', 'B3+D#4+F#4 . . B3+D#4+F#4 . . . .')),
    kick: 'x . . . x . . . x . . . x . . .', snare: '. . . . x . . . . . . . x . x .', hat: 'x . x x x . x x x . x x x . x x'
  }),
  /** Two halves, no legs */
  heavystarchstand: () => band({
    bpm: 84, leadWave: 'triangle', leadLong: 3.4, volume: 1,
    bass: eighths(bars('D2 . . D2 . . D2 .', 'A#1 . . A#1 . . A#1 .', 'G1 . . G1 . . G1 .', 'A1 . . A1 . . C#2 .')),
    lead: eighths(bars('. . A4 . . . D5 .', 'F5 . . . E5 D5 . .', '. . A#4 . . . D5 .', 'C#5 . . . A4 . . .')),
    box: eighths(bars('D4+F4+A4 . . . D4+F4+A4 . . .', 'D4+F4+A#4 . . . D4+F4+A#4 . . .', 'D4+G4+A#4 . . . D4+G4+A#4 . . .', 'C#4+E4+A4 . . . C#4+E4+G4 . . .')),
    kick: 'x . . . . . . x . . x . . . . .', iron: '. . . . x . . . . . . . x . x .'
  }),
  /** One walker again. The porch tune, at full steam */
  heavystarchboss: () => band({
    bpm: 148, rest: 4, leadWave: 'sawtooth', volume: 2,
    bass: bars('D2 . D2 D2 A2 . D2 . D2 . D2 D2 C3 . A2 .', 'G1 . G1 G1 D2 . G1 . G1 . G1 G1 B1 . D2 .', 'D2 . D2 D2 A2 . D2 . F#2 . F#2 F#2 A2 . D3 .', 'A1 . A1 A1 E2 . A1 . C#2 . C#2 C#2 E2 . G2 .'),
    lead: eighths(bars('A4 . D5 E5 F#5 . D5 .', 'B4 . D5 . B4 A4 G4 .', 'A4 . D5 E5 F#5 . A5 .', 'G5 F#5 E5 . C#5 . . .')),
    box: eighths(bars('. D4+F#4+A4 . D4+F#4+A4 . D4+F#4+A4 . D4+F#4+A4', '. G4+B4+D5 . G4+B4+D5 . G4+B4+D5 . G4+B4+D5', '. D4+F#4+A4 . D4+F#4+A4 . D4+F#4+A4 . D4+F#4+A4', '. C#4+E4+A4 . C#4+E4+A4 . C#4+E4+G4 . C#4+E4+G4')),
    kick: 'x . . . x . . . x . . . x . x .', snare: '. . . . x . . . . . . . x . . x', hat: 'x . x . x . x . x . x . x . x x', iron: '. . x . . . . . . . x . . . . .'
  }),
  /** Your seizure is important to us */
  heavystarchhold: () => band({
    bpm: 104, leadWave: 'sine', leadLong: 2.4, volume: 5,
    bass: eighths(bars('C2 . . G2 . . E2 .', 'A1 . . E2 . . C2 .', 'D2 . . A2 . . F2 .', 'G1 . . D2 . . F2 .')),
    lead: eighths(bars('E5 . G5 . E5 D5 . C5', '. . E5 . C5 B4 . A4', '. . F5 . D5 C5 . A4', 'B4 . D5 . F5 . E5 .')),
    box: eighths(bars('. C4+E4+B4 . C4+E4+B4 . . C4+E4+B4 .', '. C4+E4+A4 . C4+E4+A4 . . C4+E4+A4 .', '. D4+F4+C5 . D4+F4+C5 . . D4+F4+C5 .', '. D4+F4+B4 . D4+F4+B4 . . D4+F4+B4 .')),
    hat: 'x . . x x . . x x . . x x . . x'
  }),
  /** The kettle is on */
  heavystarchhome: () => band({
    bpm: 80, leadWave: 'triangle', leadLong: 3,
    bass: eighths(bars('D2 . . A2 . . D2 .', 'G2 . . D2 . . G2 .', 'D2 . . A2 . . F#2 .', 'A2 . . E2 . . A2 .')),
    lead: eighths(bars('A4 . D5 E5 F#5 . D5 .', 'B4 . D5 . B4 A4 G4 .', 'A4 . D5 E5 F#5 . A5 .', 'G5 F#5 E5 . D5 . . .')),
    box: eighths(bars('D4+F#4+A4 . . . . . . .', 'G4+B4+D5 . . . . . . .', 'D4+F#4+A4 . . . . . . .', 'C#4+E4+A4 . . . . . . .'))
  })
}
