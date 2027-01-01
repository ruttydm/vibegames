import { getAudioEngine, Tone } from '~/audio/engine'

/** Every sound has its own pause, so a crowd doesn't turn into noise. Nothing in here may sound different for a fake sprout. */
type Thing = { dispose: () => unknown }
const last: Record<string, number> = {}
function play(name: string, pause: number, life: number, make: (out: Tone.InputNode, now: number) => Thing[]) {
  const engine = getAudioEngine(), out = engine.getMasterOutput(), at = Date.now()
  if (!out || !engine.isInitialized() || at - (last[name] ?? 0) < pause) return
  last[name] = at
  const parts = make(out, Tone.now() + .01)
  setTimeout(() => parts.forEach(part => part.dispose()), life)
}
const pluck = (out: Tone.InputNode, type: 'triangle' | 'square' | 'sawtooth' | 'sine', volume: number, decay = .12, attack = .002) => {
  const s = new Tone.Synth({ oscillator: { type }, envelope: { attack, decay, sustain: 0, release: .05 } }).connect(out)
  s.volume.value = volume
  return s
}
const thud = (out: Tone.InputNode, volume: number, decay = .2, octaves = 4) => {
  const s = new Tone.MembraneSynth({ pitchDecay: .04, octaves, oscillator: { type: 'sine' }, envelope: { attack: .001, decay, sustain: 0, release: .05 } }).connect(out)
  s.volume.value = volume
  return s
}
/** Earth, leaves, steam and water are all noise through a filter that moves. */
function hiss(out: Tone.InputNode, now: number, { tone = 'brown' as 'brown' | 'pink' | 'white', from = 600, to = 300, time = .3, volume = -14, type = 'bandpass' as 'bandpass' | 'lowpass' | 'highpass', attack = .01, q = 1 } = {}) {
  const f = new Tone.Filter({ type, frequency: from, Q: q }).connect(out), n = new Tone.NoiseSynth({ noise: { type: tone }, envelope: { attack, decay: time, sustain: 0, release: .05 } }).connect(f)
  n.volume.value = volume
  f.frequency.setValueAtTime(from, now)
  f.frequency.exponentialRampToValueAtTime(Math.max(20, to), now + time)
  n.triggerAttackRelease(time, now)
  return [n, f]
}
type Notes = [note: string, at: number, length?: string][]
const tune = (s: { triggerAttackRelease: (note: string, length: string, time: number) => unknown }, now: number, notes: Notes) => notes.forEach(([note, at, length]) => s.triggerAttackRelease(note, length ?? '16n', now + at))
const chorus = (out: Tone.InputNode, type: 'triangle' | 'sawtooth' | 'square' | 'sine', volume: number, attack = .02, release = .4) => {
  const s = new Tone.PolySynth(Tone.Synth, { oscillator: { type }, envelope: { attack, decay: .2, sustain: .5, release } }).connect(out)
  s.volume.value = volume
  return s
}
const any = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]!

/** A voice without words: a few vowels for each line */
const voice = (out: Tone.InputNode, now: number, low: number, high: number, type: 'sawtooth' | 'square' | 'triangle', vowels: number[], count: number, pace: number, volume: number) => {
  const f = new Tone.Filter({ type: 'bandpass', frequency: vowels[0], Q: 3.2 }).connect(out), s = new Tone.Synth({ oscillator: { type }, envelope: { attack: .015, decay: .06, sustain: .5, release: .04 } }).connect(f)
  s.volume.value = volume
  for (let i = 0; i < count; i++) {
    const at = now + i * pace + Math.random() * pace * .25
    f.frequency.setValueAtTime(any(vowels), at)
    s.triggerAttackRelease(low + Math.random() * (high - low) * (1 - i / count * .4), pace * .62, at)
  }
  return [s, f]
}

export const furrowSfx = {
  // ---- under the ground, on your own laptop
  'deepfurrow.dig': () => play('dig', 85, 260, (out, now) => hiss(out, now, { from: 380 + Math.random() * 500, to: 180, time: .09, volume: -15, q: 1.6 })),
  'deepfurrow.grow': () => play('grow', 60, 500, (out, now) => {
    const s = pluck(out, 'sine', -9, .13), n = 220 + Math.random() * 30
    s.triggerAttackRelease(n, '16n', now)
    s.frequency.exponentialRampToValueAtTime(n * 2.3, now + .11)
    return [s]
  }),
  'deepfurrow.no': () => play('no', 220, 400, (out, now) => {
    const s = pluck(out, 'square', -23, .09)
    tune(s, now, [['E3', 0], ['C3', .1]])
    return [s]
  }),
  'deepfurrow.switch': () => play('switch', 40, 200, (out, now) => {
    const s = pluck(out, 'triangle', -13, .05)
    tune(s, now, [['G4', 0, '32n'], ['C5', .05, '32n']])
    return [s]
  }),
  'deepfurrow.fake': () => play('fake', 120, 600, (out, now) => {
    const s = pluck(out, 'triangle', -13, .09)
    tune(s, now, [['E5', 0, '32n'], ['D5', .07, '32n'], ['G5', .14, '32n']])
    return [s, ...hiss(out, now, { tone: 'pink', from: 2600, to: 5200, time: .16, volume: -26 })]
  }),
  'deepfurrow.drop': () => play('drop', 160, 500, (out, now) => {
    const s = pluck(out, 'sine', -13, .16)
    s.triggerAttackRelease(980, '16n', now)
    s.frequency.exponentialRampToValueAtTime(1960, now + .07)
    return [s]
  }),
  'deepfurrow.pocket': () => play('pocket', 300, 1400, (out, now) => {
    const s = pluck(out, 'sine', -9, .2)
    tune(s, now, [['E5', 0], ['A5', .08], ['C6', .16], ['E6', .26, '8n']])
    return [s, ...hiss(out, now, { tone: 'white', from: 900, to: 3200, time: .5, volume: -24 })]
  }),
  'deepfurrow.exit': () => play('exit', 300, 900, (out, now) => {
    const s = pluck(out, 'triangle', -11, .2)
    tune(s, now, [['C5', .05], ['G5', .14, '8n']])
    return [s, ...hiss(out, now, { from: 300, to: 900, time: .25, volume: -11 })]
  }),
  'deepfurrow.thief': () => play('thief', 2200, 700, (out, now) => {
    const s = pluck(out, 'square', -19, .08)
    tune(s, now, [['A4', 0], ['A4', .12], ['F4', .24]])
    return [s]
  }),
  'deepfurrow.scratch': () => play('scratch', 220, 300, (out, now) => hiss(out, now, { tone: 'pink', from: 1800, to: 900, time: .12, volume: -27, q: 2 })),
  'deepfurrow.flood': () => play('flood', 400, 2600, (out, now) => [...hiss(out, now, { tone: 'white', type: 'lowpass', from: 300, to: 2600, time: 1.7, volume: -13, attack: .25 }), ...hiss(out, now, { from: 90, to: 220, time: 1.6, volume: -6, type: 'lowpass' })]),
  'deepfurrow.bump': () => play('bump', 400, 700, (out, now) => {
    const s = thud(out, -5), p = pluck(out, 'square', -20, .16)
    tune(s, now, [['C2', 0], ['G1', .08]])
    tune(p, now, [['B4', .02], ['F4', .1]])
    return [s, p]
  }),
  // ---- the hill: one strong sound for each moment to look up
  'deepfurrow.rustle': () => play('rustle', 260, 1200, (out, now) => {
    const parts: Thing[] = []
    for (let i = 0; i < 5; i++) parts.push(...hiss(out, now + i * .11, { tone: 'pink', from: 2300 + i * 260, to: 4200, time: .1, volume: -16 + i, q: 1.4 }))
    const s = pluck(out, 'triangle', -12, .1)
    tune(s, now, [['D4', 0, '32n'], ['F4', .16, '32n'], ['A4', .32, '32n']])
    return [...parts, s]
  }),
  'deepfurrow.burst': () => play('burst', 150, 1500, (out, now) => {
    const s = thud(out, -1, .4, 6), b = pluck(out, 'sawtooth', -17, .22)
    tune(s, now, [['F1', 0, '8n']])
    tune(b, now, [['F4', .05], ['A4', .12], ['C5', .19, '8n']])
    return [s, b, ...hiss(out, now, { from: 1500, to: 120, time: .65, volume: -4 })]
  }),
  'deepfurrow.ambush': () => play('ambush', 300, 2000, (out, now) => {
    const s = thud(out, 0, .6, 7), c = chorus(out, 'sawtooth', -20)
    tune(s, now, [['D1', 0, '4n'], ['D1', .14, '8n']])
    c.triggerAttackRelease(['D4', 'F4', 'A4'], '16n', now + .12)
    c.triggerAttackRelease(['G4', 'B4', 'D5'], '8n', now + .28)
    return [s, c, ...hiss(out, now, { from: 2400, to: 90, time: .9, volume: -2 })]
  }),
  'deepfurrow.up': () => play('up', 200, 1400, (out, now) => {
    const s = pluck(out, 'sawtooth', -15, .2), t = thud(out, -2, .35, 6)
    tune(t, now, [['A1', 0, '8n']])
    tune(s, now, [['A4', .03], ['D5', .1], ['F#5', .18, '8n']])
    return [s, t, ...hiss(out, now, { from: 1400, to: 200, time: .5, volume: -8 })]
  }),
  'deepfurrow.dive': () => play('dive', 200, 900, (out, now) => {
    const s = pluck(out, 'triangle', -11, .25)
    s.triggerAttackRelease(660, '8n', now)
    s.frequency.exponentialRampToValueAtTime(140, now + .22)
    return [s, ...hiss(out, now + .08, { from: 800, to: 120, time: .35, volume: -9 })]
  }),
  'deepfurrow.slam': () => play('slam', 120, 1000, (out, now) => {
    const s = thud(out, 1, .45, 7)
    tune(s, now, [['C1', 0, '8n']])
    return [s, ...hiss(out, now, { from: 900, to: 70, time: .5, volume: -4, type: 'lowpass' })]
  }),
  'deepfurrow.stomp': () => play('stomp', 200, 1300, (out, now) => {
    const s = pluck(out, 'square', -16, .14)
    tune(s, now, [['G4', .08], ['B4', .15], ['D5', .22], ['G5', .3, '8n']])
    return [s, ...hiss(out, now, { tone: 'white', from: 3600, to: 500, time: .16, volume: -12 })]
  }),
  /** The joke of the game: a sad slide for whoever fell for it */
  'deepfurrow.fooled': () => play('fooled', 300, 2000, (out, now) => {
    const s = new Tone.Synth({ oscillator: { type: 'sawtooth' }, envelope: { attack: .02, decay: .05, sustain: .7, release: .1 } }).connect(out)
    s.volume.value = -15
    for (const [note, at] of [[466, .1], [440, .36], [415, .62]] as const) s.triggerAttackRelease(note, .2, now + at)
    s.triggerAttackRelease(392, .7, now + .88)
    s.frequency.setValueAtTime(392, now + .95)
    s.frequency.linearRampToValueAtTime(330, now + 1.5)
    return [s]
  }),
  'deepfurrow.fade': () => play('fade', 300, 600, (out, now) => hiss(out, now, { tone: 'pink', from: 3000, to: 700, time: .35, volume: -20 })),
  'deepfurrow.clash': () => play('clash', 95, 300, (out, now) => {
    const s = thud(out, -15, .08, 2)
    s.triggerAttackRelease(150 + Math.random() * 190, '32n', now)
    return [s]
  }),
  'deepfurrow.pop': () => play('pop', 110, 400, (out, now) => {
    const s = pluck(out, 'sine', -12, .1), n = 620 + Math.random() * 260
    s.triggerAttackRelease(n, '16n', now)
    s.frequency.exponentialRampToValueAtTime(n * .35, now + .12)
    return [s]
  }),
  'deepfurrow.green': () => play('green', 500, 1500, (out, now) => {
    const s = pluck(out, 'triangle', -12, .3)
    tune(s, now, [['E5', 0], ['D#5', .14], ['D5', .28], ['C#5', .42, '4n']])
    return [s, ...hiss(out, now, { tone: 'white', type: 'highpass', from: 5000, to: 2500, time: .9, volume: -24 })]
  }),
  'deepfurrow.geyser': () => play('geyser', 300, 2200, (out, now) => [...hiss(out, now, { tone: 'white', from: 400, to: 3800, time: 1.3, volume: -9, attack: .05 }), ...hiss(out, now, { from: 130, to: 60, time: .6, volume: -2, type: 'lowpass' })]),
  'deepfurrow.stink': () => play('stink', 400, 1200, (out, now) => hiss(out, now, { from: 160, to: 420, time: .8, volume: -7, q: 5 })),
  'deepfurrow.sway': () => play('sway', 300, 1000, (out, now) => {
    const s = pluck(out, 'sine', -11, .22, .03)
    tune(s, now, [['C5', 0], ['E5', .12], ['G5', .24], ['B5', .36, '8n']])
    return [s]
  }),
  'deepfurrow.steam': () => play('steam', 500, 1800, (out, now) => {
    const s = chorus(out, 'triangle', -18)
    s.triggerAttackRelease(['G4', 'B4', 'E5'], '4n', now)
    return [s, ...hiss(out, now, { tone: 'pink', from: 500, to: 2400, time: 1.1, volume: -14, attack: .3 })]
  }),
  'deepfurrow.grabbed': () => play('grabbed', 500, 1800, (out, now) => {
    const s = chorus(out, 'square', -24)
    for (const [i, c] of [['C4', 'E4', 'G4'], ['F4', 'A4', 'C5'], ['G4', 'B4', 'D5']].entries()) s.triggerAttackRelease(c, i === 2 ? '4n' : '16n', now + i * .14)
    return [s]
  }),
  'deepfurrow.knot': () => play('knot', 200, 1600, (out, now) => {
    const s = chorus(out, 'sine', -12, .01, .9)
    for (const [i, c] of ['D5', 'A5', 'F#6'].entries()) s.triggerAttackRelease(c, '8n', now + i * .07)
    return [s]
  }),
  'deepfurrow.lead': () => play('lead', 1500, 1000, (out, now) => {
    const s = pluck(out, 'square', -19, .12)
    tune(s, now, [['C5', 0], ['C5', .1], ['G5', .2, '8n']])
    return [s]
  }),
  'deepfurrow.tick': () => play('tick', 700, 200, (out, now) => {
    const s = pluck(out, 'square', -20, .05)
    tune(s, now, [['A5', 0, '32n']])
    return [s]
  }),
  'deepfurrow.beat': () => play('beat', 200, 900, (out, now) => {
    const s = pluck(out, 'triangle', -10, .18)
    tune(s, now, [['G4', 0], ['C5', .09], ['E5', .18, '8n']])
    return [s]
  }),
  // ---- the machine
  'deepfurrow.lights': () => play('lights', 900, 3200, (out, now) => {
    const s = chorus(out, 'sawtooth', -17, .05, .3)
    s.triggerAttackRelease(['A2', 'D#3', 'A3'], '4n', now)
    s.triggerAttackRelease(['A2', 'D#3', 'A3'], '2n', now + .65)
    return [s, ...hiss(out, now, { from: 50, to: 130, time: 2.4, volume: 0, type: 'lowpass', attack: .5 })]
  }),
  'deepfurrow.sweep': () => play('sweep', 900, 3600, (out, now) => [...hiss(out, now, { tone: 'pink', from: 200, to: 1800, time: 1.6, volume: -12, attack: .9, q: 3 }), ...hiss(out, now + 1.3, { tone: 'pink', from: 1800, to: 160, time: 1.8, volume: -12, q: 3 })]),
  'deepfurrow.honk': () => play('honk', 700, 1400, (out, now) => {
    const s = chorus(out, 'sawtooth', -15, .01, .08)
    s.triggerAttackRelease(['F3', 'A3'], '16n', now)
    s.triggerAttackRelease(['F3', 'A3'], '8n', now + .22)
    return [s]
  }),
  'deepfurrow.spike': () => play('spike', 250, 1100, (out, now) => {
    const s = thud(out, 0, .4, 6), m = new Tone.MetalSynth({ envelope: { attack: .001, decay: .35, release: .1 }, harmonicity: 3.1, modulationIndex: 22, resonance: 2200, octaves: 1.2 }).connect(out)
    m.volume.value = -28
    tune(s, now, [['E1', 0, '8n']])
    m.triggerAttackRelease(110, .3, now)
    return [s, m, ...hiss(out, now, { from: 700, to: 90, time: .5, volume: -6 })]
  }),
  'deepfurrow.grille': () => play('grille', 900, 1900, (out, now) => {
    const s = pluck(out, 'square', -17, .1)
    tune(s, now, [['E5', 0], ['B5', .1], ['E5', .2], ['B5', .3]])
    return [s, ...hiss(out, now, { tone: 'white', from: 800, to: 3000, time: 1.1, volume: -17, attack: .2 })]
  }),
  'deepfurrow.stall': () => play('stall', 900, 2600, (out, now) => {
    const s = thud(out, -2, .2, 3)
    ;[0, .15, .33, .56, .86, 1.3].forEach((at, i) => s.triggerAttackRelease(120 - i * 13, '16n', now + at))
    return [s, ...hiss(out, now + .2, { tone: 'white', from: 2600, to: 400, time: 1.5, volume: -16 })]
  }),
  'deepfurrow.push': () => play('push', 120, 700, (out, now) => {
    const s = thud(out, -3, .25, 2)
    tune(s, now, [['G1', 0, '8n']])
    return [s, ...hiss(out, now, { from: 200, to: 90, time: .35, volume: -3, type: 'lowpass' })]
  }),
  'deepfurrow.heave': () => play('heave', 200, 1700, (out, now) => {
    const s = thud(out, 1, .6, 5), c = chorus(out, 'sawtooth', -21)
    tune(s, now, [['C1', 0, '4n']])
    c.triggerAttackRelease(['C4', 'G4', 'E5'], '8n', now + .04)
    return [s, c, ...hiss(out, now, { from: 600, to: 50, time: 1.1, volume: 0, type: 'lowpass' })]
  }),
  'deepfurrow.joined': () => play('joined', 900, 3600, (out, now) => {
    const c = chorus(out, 'triangle', -11, .05, 1.1)
    for (const [i, chord] of [['D4', 'F#4', 'A4'], ['G4', 'B4', 'D5'], ['A4', 'C#5', 'E5'], ['D5', 'F#5', 'A5']].entries()) c.triggerAttackRelease(chord, i === 3 ? '2n' : '8n', now + .2 + i * .2)
    return [c, ...hiss(out, now, { from: 1600, to: 60, time: 1.3, volume: -1, type: 'lowpass' })]
  }),
  'deepfurrow.cross': () => play('cross', 500, 1300, (out, now) => {
    const s = pluck(out, 'sine', -9, .26)
    tune(s, now, [['A4', 0], ['E5', .09], ['A5', .18], ['C#6', .28, '8n']])
    return [s]
  }),
  'deepfurrow.sink': () => play('sink', 900, 5200, (out, now) => {
    const s = new Tone.Synth({ oscillator: { type: 'sawtooth' }, envelope: { attack: .2, decay: .2, sustain: .7, release: .8 } }).connect(out), t = thud(out, 1, .9, 5)
    s.volume.value = -20
    s.triggerAttackRelease(180, 2.4, now)
    s.frequency.exponentialRampToValueAtTime(38, now + 2.5)
    tune(t, now, [['C1', .2, '4n'], ['A0', .9, '4n'], ['F0', 1.9, '2n']])
    return [s, t, ...hiss(out, now, { from: 1400, to: 40, time: 3.6, volume: 2, type: 'lowpass' })]
  }),
  'deepfurrow.win': () => play('win', 900, 3000, (out, now) => {
    const c = chorus(out, 'sawtooth', -19, .02, .4)
    for (const [chord, at, time] of [[['G4', 'B4'], 0, '16n'], [['G4', 'B4'], .13, '16n'], [['G4', 'C5', 'E5'], .28, '8n'], [['B4', 'D5', 'G5'], .58, '2n']] as [string[], number, string][]) c.triggerAttackRelease(chord, time, now + at)
    return [c]
  }),
  'deepfurrow.lose': () => play('lose', 900, 2600, (out, now) => {
    const s = pluck(out, 'triangle', -9, .4)
    tune(s, now, [['G4', 0, '8n'], ['F4', .25, '8n'], ['D#4', .5, '8n'], ['D4', .8, '4n']])
    return [s]
  }),
  // ---- who speaks
  'deepfurrow.marrow': () => play('marrow', 700, 2200, (out, now) => voice(out, now, 82, 128, 'sawtooth', [420, 560, 700, 900], 8, .15, -5)),
  'deepfurrow.bramble': () => play('bramble', 700, 2200, (out, now) => voice(out, now, 230, 390, 'triangle', [900, 1300, 1700, 2100], 9, .125, 0)),
  'deepfurrow.thresher': () => play('thresher', 700, 3400, (out, now) => {
    // A cracked radio that still loves its jingle
    const f = new Tone.Filter({ type: 'bandpass', frequency: 1500, Q: 2.4 }).connect(out), s = new Tone.Synth({ oscillator: { type: 'square' }, envelope: { attack: .01, decay: .08, sustain: .3, release: .05 } }).connect(f)
    s.volume.value = -9
    for (const [i, note] of ['C5', 'C5', 'E5', 'G5', 'A5', 'G5', 'E5', 'F5', 'D5', 'C5'].entries()) s.triggerAttackRelease(note, .09, now + [0, .16, .32, .48, .64, .92, 1.08, 1.24, 1.4, 1.6][i]!)
    return [s, f, ...hiss(out, now, { tone: 'white', from: 2400, to: 2000, time: 2.2, volume: -30 })]
  }),
  'deepfurrow.page': () => play('page', 400, 900, (out, now) => {
    const s = pluck(out, 'triangle', -14, .5, .01)
    tune(s, now, [[any(['D3', 'A3', 'F3']), 0, '4n']])
    return [s]
  })
}

// ---------------------------------------------------------------- a theme for each act

interface Theme {
  bpm: number
  /** Eighth notes of two lines and a bass; null rests */
  lead: (string | null)[]
  pluck: (string | null)[]
  bass: (string | null)[]
  /** x a kick, o a wooden tap, - nothing */
  drums: string
  tone: 'triangle' | 'sine' | 'square' | 'sawtooth'
  loud?: number
}
const _ = null
const line = (text: string) => text.trim().split(/\s+/).map(x => x === '.' ? _ : x)
const THEMES: Record<string, Theme> = {
  // A plucky march in G: two clans that take a puddle very seriously
  rain: { bpm: 138, tone: 'square', lead: line('G4 . B4 D5 . B4 G4 . A4 . C5 E5 . C5 A4 . B4 . D5 G5 . F#5 E5 D5 C5 . B4 A4 G4 . . . G4 . B4 D5 . G5 F#5 . E5 . C5 E5 . A5 G5 . F#5 . D5 F#5 . E5 D5 C5 B4 . A4 F#4 G4 . . .'), pluck: line('G3 D4 B3 D4 G3 D4 B3 D4 A3 E4 C4 E4 A3 E4 C4 E4 G3 D4 B3 D4 E3 B3 G3 B3 C4 G3 D4 F#3 G3 D4 B3 D4'), bass: line('G2 . D2 . G2 . D2 . A2 . E2 . A2 . E2 . G2 . D2 . E2 . B2 . C2 . D2 . G2 . D2 .'), drums: 'x-o-x-oox-o-xooo' },
  // Sneaky swing in E minor for the heaps
  gold: { bpm: 124, tone: 'triangle', loud: 3, lead: line('E4 . . G4 A4 . A#4 . B4 . . . G4 . E4 . D4 . . F#4 G4 . A4 . B4 . . . . . . . E5 . . D5 B4 . A#4 . A4 . . . G4 . A4 . B4 . G4 . F#4 . D#4 . E4 . . . . . . .'), pluck: line('. E3 . B3 . E3 . B3 . E3 . B3 . G3 . B3 . D3 . A3 . D3 . A3 . B3 . F#3 . B3 . D#4'), bass: line('E2 . . E2 G2 . A2 . E2 . . E2 G2 . B1 . D2 . . D2 F#2 . A2 . B1 . . B1 D#2 . F#2 .'), drums: 'x--ox--ox--ox-oo' },
  // A hunted pulse in D minor
  dusk: { bpm: 146, tone: 'sawtooth', loud: -5, lead: line('D4 . . . F4 . . . E4 . . . A3 . . . D4 . . . G4 . . . F4 . E4 . C#4 . . . D4 . . . A4 . . . G4 . . . D4 . . . A#4 . A4 . G4 . F4 . E4 . . . C#4 . . .'), pluck: line('D3 A3 D4 A3 D3 A3 D4 A3 C3 G3 C4 G3 C3 G3 C4 G3 A#2 F3 A#3 F3 A#2 F3 A#3 F3 A2 E3 A3 E3 A2 C#3 E3 A3'), bass: line('D2 D2 . D2 D2 . D2 . C2 C2 . C2 C2 . C2 . A#1 A#1 . A#1 A#1 . A#1 . A1 A1 . A1 A1 . A1 .'), drums: 'x-x-oxx-x-x-oxoo' },
  // Quick and glowing in A, down by the taproot
  root: { bpm: 152, tone: 'sine', loud: 5, lead: line('A4 C#5 E5 . A5 . E5 . F#5 . E5 C#5 . . B4 . D5 F#5 A5 . B5 . A5 . G#5 . E5 . . . . . A4 C#5 E5 . A5 . C#6 . B5 . A5 F#5 . . E5 . D5 . C#5 . B4 . G#4 . A4 . . . . . . .'), pluck: line('A3 E4 C#4 E4 A3 E4 C#4 E4 F#3 C#4 A3 C#4 F#3 C#4 A3 C#4 D3 A3 F#3 A3 D3 A3 F#3 A3 E3 B3 G#3 B3 E3 B3 G#3 B3'), bass: line('A2 . . A2 . . A2 . F#2 . . F#2 . . F#2 . D2 . . D2 . . D2 . E2 . . E2 . . E2 .'), drums: 'x-oxx-o-x-oxx-oo' },
  // Both clans in step: big, in D, for the whole hill
  engine: { bpm: 150, tone: 'square', lead: line('D5 . D5 D5 . A4 D5 . F#5 . E5 D5 . . A4 . B4 . B4 D5 . G5 F#5 . E5 . . . C#5 . E5 . D5 . D5 F#5 . A5 F#5 . G5 . F#5 E5 . . D5 . E5 . F#5 G5 . E5 C#5 . D5 . . . . . . .'), pluck: line('D3 A3 D4 A3 F#3 A3 D4 A3 D3 A3 D4 A3 F#3 A3 D4 A3 G3 D4 B3 D4 G3 D4 B3 D4 A3 E4 C#4 E4 A3 E4 C#4 E4'), bass: line('D2 D2 . D2 D2 . A1 . D2 D2 . D2 F#2 . D2 . G1 G1 . G1 B1 . D2 . A1 A1 . A1 C#2 . E2 .'), drums: 'x-oxx-o-xxoxx-oo' },
  // A lullaby for the start and the very end
  hearth: { bpm: 84, tone: 'sine', loud: 4, lead: line('G4 . . B4 D5 . . . C5 . B4 . A4 . . . B4 . . G4 E4 . . . A4 . G4 . D4 . . . G4 . . B4 D5 . G5 . E5 . D5 . C5 . . . B4 . A4 . F#4 . A4 . G4 . . . . . . .'), pluck: line('G3 D4 B3 D4 G3 D4 B3 D4 C3 G3 E4 G3 D3 A3 F#4 A3 E3 B3 G3 B3 C3 G3 E4 G3 D3 A3 F#4 A3 G3 D4 B3 D4'), bass: line('G2 . . . . . . . C2 . . . D2 . . . E2 . . . C2 . . . D2 . . . G2 . . .'), drums: '----------------' }
}
const song = (id: keyof typeof THEMES) => () => {
  const out = getAudioEngine().getMasterOutput(), { bpm, lead, pluck: picked, bass, drums, tone, loud = 0 } = THEMES[id]!
  let parts: { stop: () => unknown; dispose: () => unknown }[] = [], synths: Thing[] = [], on = false
  function start() {
    if (on || !out) return
    on = true
    const clock = Tone.getTransport()
    clock.stop()
    clock.position = 0
    clock.bpm.value = bpm
    const room = new Tone.Gain(.62).connect(out), soft = new Tone.Filter({ type: 'lowpass', frequency: 2600 }).connect(room)
    const a = pluck(soft, tone, -19 + loud, .26, .006), b = pluck(room, 'triangle', -20, .16), c = pluck(room, 'triangle', -12, .24), kick = thud(room, -12, .18), tap = pluck(room, 'square', -32, .03)
    synths = [a, b, c, kick, tap, soft, room]
    let struck = 0
    const loop = (notes: (string | null)[], s: { triggerAttackRelease: (note: string, length: string, time: number) => unknown }, length: string) => {
      // After a hiccup the clock hands out a few notes at once; the late ones stay silent.
      let before = 0
      return new Tone.Sequence((time, note: string | null) => {
        if (!note || time <= Math.max(before, Tone.immediate())) return
        before = time
        s.triggerAttackRelease(note, length, time)
      }, notes, '8n')
    }
    parts = [loop(lead, a, '8n'), loop(picked, b, '16n'), loop(bass, c, '8n'), new Tone.Sequence((time, hit: string) => {
      if (time <= Math.max(struck, Tone.immediate())) return
      struck = time
      if (hit === 'x') kick.triggerAttackRelease('C1', '16n', time)
      else if (hit === 'o') tap.triggerAttackRelease('G5', '64n', time)
    }, [...drums], '8n')]
    for (const part of parts) (part as Tone.Sequence).start(0)
    setTimeout(() => {
      if (on) clock.start()
    }, 80)
  }
  function stop() {
    if (!on) return
    on = false
    Tone.getTransport().stop()
    Tone.getTransport().position = 0
    for (const part of parts) part.stop()
    for (const thing of [...parts, ...synths]) thing.dispose()
    parts = []
    synths = []
  }
  return { start, stop, dispose: stop }
}
export const furrowSongs = { deepfurrowhearth: song('hearth'), deepfurrowrain: song('rain'), deepfurrowgold: song('gold'), deepfurrowdusk: song('dusk'), deepfurrowroot: song('root'), deepfurrowengine: song('engine') }
