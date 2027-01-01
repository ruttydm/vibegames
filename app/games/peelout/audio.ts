import { getAudioEngine, Tone } from '~/audio/engine'

/**
 * A kitchen orchestra: plucked bass, accordion, clarinet and pans. Everything is made here, there are no recordings.
 * Short sounds have a pause of their own, so rolling through crumbs doesn't rattle.
 */
type Part = { dispose: () => unknown }
type Out = Tone.InputNode
const last: Record<string, number> = {}
const sfx = (name: string, pause: number, life: number, make: (out: Out, now: number) => Part[]) => () => {
  const engine = getAudioEngine(), out = engine.getMasterOutput(), at = Date.now()
  if (!out || !engine.isInitialized() || at - (last[name] ?? 0) < pause) return
  last[name] = at
  const parts = make(out, Tone.now())
  setTimeout(() => parts.forEach(part => part.dispose()), life)
}
type Wave = 'sine' | 'triangle' | 'square' | 'sawtooth'
/** One voice that slides: from, to (Hz), seconds */
function slide(out: Out, now: number, wave: Wave, from: number, to: number, long: number, volume: number, at = 0) {
  const o = new Tone.Oscillator(from, wave), g = new Tone.Gain(0).connect(out)
  o.connect(g)
  const t = now + at
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(to, t + long)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(Tone.dbToGain(volume), t + .006)
  g.gain.exponentialRampToValueAtTime(.0001, t + long)
  o.start(t).stop(t + long + .02)
  return [o, g]
}
/** Air, water, flour: noise through a moving filter */
function hiss(out: Out, now: number, from: number, to: number, long: number, volume: number, { at = 0, q = 1, type = 'bandpass' as BiquadFilterType, color = 'white' as 'white' | 'pink' | 'brown', rise = .01 } = {}) {
  const n = new Tone.Noise(color), filter = new Tone.Filter(from, type), g = new Tone.Gain(0).connect(out), t = now + at
  filter.Q.value = q
  n.chain(filter, g)
  filter.frequency.setValueAtTime(from, t)
  filter.frequency.exponentialRampToValueAtTime(to, t + long)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(Tone.dbToGain(volume), t + rise)
  g.gain.exponentialRampToValueAtTime(.0001, t + long)
  n.start(t).stop(t + long + .02)
  return [n, filter, g]
}
/** A drum the size of a hand on a counter */
function boom(out: Out, now: number, note: string, volume: number, decay = .4, at = 0) {
  const s = new Tone.MembraneSynth({ pitchDecay: .05, octaves: 5, envelope: { attack: .001, decay, sustain: 0, release: .1 }, volume }).connect(out)
  s.triggerAttackRelease(note, decay, now + at)
  return [s]
}
/** Pans and lids: a few partials that don't fit together */
function clang(out: Out, now: number, base: number, volume: number, long = .6, at = 0) {
  return [1, 2.32, 3.87, 5.13].flatMap((k, i) => slide(out, now, 'sine', base * k, base * k * .996, long / (1 + i * .5), volume - i * 4, at))
}
function tune(out: Out, now: number, wave: Wave, volume: number, decay: number, notes: [note: string, at: number][]) {
  const s = new Tone.PolySynth(Tone.Synth, { oscillator: { type: wave }, envelope: { attack: .004, decay, sustain: .05, release: .12 }, volume }).connect(out)
  for (const [note, at] of notes) s.triggerAttackRelease(note, decay, now + at)
  return [s]
}
const soft = (name: string, pause: number, hz: number, to: number, long: number, volume: number, wave: Wave = 'triangle') => sfx(name, pause, long * 1000 + 300, (o, t) => slide(o, t, wave, hz, to, long, volume))

export const peelSfx: Record<string, () => void> = {
  // Your own body: crisp and quick
  'peelout.jump': sfx('jump', 60, 400, (o, t) => [...slide(o, t, 'triangle', 300, 640, .11, -14), ...hiss(o, t, 2400, 900, .05, -30)]),
  'peelout.land': sfx('land', 90, 400, (o, t) => [...boom(o, t, 'A1', -17, .1), ...hiss(o, t, 900, 300, .07, -27)]),
  'peelout.roll': sfx('roll', 120, 700, (o, t) => [...hiss(o, t, 420, 1100, .32, -20, { q: 2, color: 'pink' }), ...[0, .09, .18].flatMap(at => boom(o, t, 'D2', -24, .06, at))]),
  'peelout.lift': sfx('lift', 90, 400, (o, t) => [...slide(o, t, 'square', 220, 440, .09, -24), ...slide(o, t, 'triangle', 330, 660, .12, -15, .05)]),
  'peelout.take': sfx('take', 90, 400, (o, t) => slide(o, t, 'triangle', 420, 840, .1, -14)),
  'peelout.throw': sfx('throw', 90, 700, (o, t) => [...hiss(o, t, 500, 3200, .26, -14, { q: 1.4 }), ...slide(o, t, 'triangle', 240, 900, .3, -16)]),
  'peelout.miss': soft('miss', 120, 240, 170, .08, -24),
  'peelout.drop': soft('drop', 90, 300, 150, .1, -20),
  'peelout.bop': sfx('bop', 80, 500, (o, t) => slide(o, t, 'sine', 260, 620, .16, -11)),
  'peelout.boing': sfx('boing', 80, 700, (o, t) => [...slide(o, t, 'sine', 180, 720, .28, -9), ...slide(o, t, 'triangle', 90, 360, .3, -16)]),
  'peelout.bonk': sfx('bonk', 80, 500, (o, t) => [...boom(o, t, 'G2', -10, .14), ...slide(o, t, 'square', 320, 120, .1, -24)]),
  'peelout.tackle': sfx('tackle', 120, 700, (o, t) => [...boom(o, t, 'C2', -6, .2), ...hiss(o, t, 1800, 300, .16, -14), ...slide(o, t, 'sawtooth', 500, 130, .22, -22)]),
  'peelout.splash': sfx('splash', 90, 900, (o, t) => [...hiss(o, t, 1600, 420, .4, -13, { q: .7 }), ...[.03, .1, .17].flatMap((at, i) => slide(o, t, 'sine', 500 + i * 180, 1100 + i * 200, .07, -20, at))]),
  'peelout.wet': sfx('wet', 400, 500, (o, t) => slide(o, t, 'sine', 420, 900, .08, -26)),
  'peelout.slip': sfx('slip', 200, 700, (o, t) => slide(o, t, 'sine', 900, 260, .4, -15)),
  'peelout.hosed': sfx('hosed', 300, 800, (o, t) => hiss(o, t, 2600, 700, .5, -12)),
  'peelout.fell': sfx('fell', 200, 900, (o, t) => slide(o, t, 'triangle', 880, 110, .6, -14)),
  'peelout.rattle': sfx('rattle', 60, 400, (o, t) => clang(o, t, 760 + Math.random() * 160, -21, .12)),
  'peelout.hint': sfx('hint', 1500, 1200, (o, t) => [...slide(o, t, 'sine', 1180, 1560, .16, -18), ...slide(o, t, 'sine', 1560, 1320, .28, -18, .2)]),
  'peelout.replay': sfx('replay', 500, 1100, (o, t) => [...hiss(o, t, 3000, 300, .5, -18), ...slide(o, t, 'sawtooth', 300, 70, .5, -22)]),
  'peelout.pause': sfx('pause', 200, 600, (o, t) => tune(o, t, 'triangle', -14, .08, [['E5', 0], ['B4', .09]])),

  // The sticker
  'peelout.prize': sfx('prize', 200, 1600, (o, t) => tune(o, t, 'triangle', -9, .18, [['G5', 0], ['C6', .07], ['E6', .14], ['G6', .21], ['C7', .3]])),
  'peelout.loose': sfx('loose', 200, 1000, (o, t) => tune(o, t, 'square', -18, .1, [['C6', 0], ['G5', .07], ['D#5', .14], ['A4', .21]])),
  'peelout.back': sfx('back', 300, 800, (o, t) => tune(o, t, 'triangle', -14, .1, [['C5', 0], ['G5', .1]])),
  'peelout.did': sfx('did', 100, 900, (o, t) => tune(o, t, 'triangle', -11, .12, [['E5', 0], ['A5', .08], ['C#6', .16]])),
  'peelout.reveal': sfx('reveal', 300, 2400, (o, t) => [...tune(o, t, 'triangle', -10, .3, [['C5', 0], ['E5', .1], ['G5', .2], ['B5', .3], ['C6', .42], ['G6', .56]]), ...hiss(o, t, 5000, 9000, .9, -28)]),
  'peelout.won': sfx('won', 1000, 3200, (o, t) => [...tune(o, t, 'sawtooth', -21, .22, [['C4', 0], ['E4', 0], ['G4', 0], ['F4', .22], ['A4', .22], ['C5', .22], ['G4', .44], ['B4', .44], ['D5', .44], ['C5', .7], ['E5', .7], ['G5', .7], ['C6', .7]]), ...clang(o, t, 1040, -20, 1.4, .7), ...boom(o, t, 'C2', -8, .4, .7)]),
  'peelout.far': sfx('far', 500, 1400, (o, t) => tune(o, t, 'square', -19, .1, [['G4', 0], ['C5', .08], ['E5', .16], ['G5', .24], ['E5', .34], ['G5', .42]])),
  'peelout.close': sfx('close', 500, 900, (o, t) => [...slide(o, t, 'sine', 1400, 700, .2, -14), ...slide(o, t, 'sine', 1100, 500, .24, -16, .14)]),
  'peelout.freed': sfx('freed', 200, 900, (o, t) => tune(o, t, 'triangle', -11, .12, [['G4', 0], ['D5', .08], ['G5', .16]])),
  'peelout.free': sfx('free', 200, 1200, (o, t) => [...clang(o, t, 820, -12, .7), ...tune(o, t, 'triangle', -12, .12, [['G4', .05], ['D5', .13], ['G5', .21]])]),

  // The cook. These are the sounds to look up for.
  'peelout.turn': sfx('turn', 700, 2600, (o, t) => [...[0, .42, .84].flatMap(at => [...boom(o, t, 'E1', -3, .36, at), ...clang(o, t, 300, -30, .1, at)]), ...slide(o, t, 'sawtooth', 62, 92, 1.2, -18)]),
  'peelout.lock': sfx('lock', 700, 1600, (o, t) => [...tune(o, t, 'sawtooth', -15, .34, [['E3', 0], ['F3', 0], ['B3', 0], ['F4', 0]]), ...boom(o, t, 'E1', -3, .5)]),
  'peelout.eyed': sfx('eyed', 500, 700, (o, t) => slide(o, t, 'sawtooth', 190, 270, .24, -21)),
  'peelout.heard': sfx('heard', 500, 900, (o, t) => tune(o, t, 'square', -19, .14, [['D4', 0], ['G#4', .13]])),
  'peelout.spotted': sfx('spotted', 500, 1100, (o, t) => tune(o, t, 'sawtooth', -16, .16, [['C5', 0], ['F#5', 0], ['C5', .14], ['F#5', .14]])),
  'peelout.warn': sfx('warn', 400, 2000, (o, t) => [...slide(o, t, 'sawtooth', 70, 210, 1.3, -14), ...hiss(o, t, 200, 1600, 1.3, -20, { rise: 1 })]),
  'peelout.wipe': sfx('wipe', 500, 2200, (o, t) => [...boom(o, t, 'G1', -6, .3), ...hiss(o, t, 300, 1900, 1.5, -13, { rise: .8, color: 'pink' })]),
  'peelout.wiped': sfx('wiped', 200, 700, (o, t) => hiss(o, t, 800, 300, .35, -10)),
  'peelout.slap': sfx('slap', 200, 1400, (o, t) => [...boom(o, t, 'C1', 2, .5), ...hiss(o, t, 3200, 240, .2, -6), ...clang(o, t, 410, -19, .7, .03)]),
  'peelout.slam': sfx('slam', 200, 2000, (o, t) => [...boom(o, t, 'A0', 4, .8), ...clang(o, t, 230, -8, 1.3), ...hiss(o, t, 2400, 160, .4, -7)]),
  'peelout.shock': sfx('shock', 200, 900, (o, t) => hiss(o, t, 260, 900, .5, -16, { color: 'brown' })),
  'peelout.caught': sfx('caught', 300, 1800, (o, t) => [...clang(o, t, 620, -5, 1.1), ...tune(o, t, 'triangle', -12, .2, [['G4', .16], ['F#4', .34], ['F4', .52]])]),

  // Each room's own toys
  'peelout.spoon': sfx('spoon', 300, 1200, (o, t) => [...boom(o, t, 'D3', -6, .12), ...boom(o, t, 'F3', -9, .1, .14), ...boom(o, t, 'D3', -13, .09, .25)]),
  'peelout.pump0': sfx('pump0', 120, 900, (o, t) => [...slide(o, t, 'sine', 392, 523, .2, -8), ...hiss(o, t, 900, 2400, .22, -18)]),
  'peelout.pump1': sfx('pump1', 120, 900, (o, t) => [...slide(o, t, 'sine', 494, 659, .2, -8), ...hiss(o, t, 1000, 2600, .22, -18)]),
  'peelout.pump2': sfx('pump2', 120, 900, (o, t) => [...slide(o, t, 'sine', 587, 784, .2, -8), ...hiss(o, t, 1100, 2800, .22, -18)]),
  'peelout.foam': sfx('foam', 400, 2200, (o, t) => [...hiss(o, t, 500, 5200, 1.3, -14, { rise: .5 }), ...[0, .12, .24, .36, .48].flatMap((at, i) => slide(o, t, 'sine', 300 + i * 90, 600 + i * 130, .14, -15, at))]),
  'peelout.wrong': sfx('wrong', 200, 900, (o, t) => tune(o, t, 'square', -17, .15, [['D#4', 0], ['A3', .15]])),
  'peelout.flushed': sfx('flushed', 300, 1800, (o, t) => [...slide(o, t, 'sine', 620, 90, 1, -11), ...hiss(o, t, 1100, 200, 1, -17)]),
  'peelout.door': sfx('door', 400, 1800, (o, t) => [...clang(o, t, 520, -14, .5), ...tune(o, t, 'triangle', -9, .2, [['C5', .1], ['F5', .2], ['A5', .3], ['C6', .4]])]),
  'peelout.burner': sfx('burner', 150, 900, (o, t) => hiss(o, t, 240, 1300, .5, -19, { rise: .2 })),
  'peelout.burn': sfx('burn', 200, 900, (o, t) => [...hiss(o, t, 5200, 2200, .5, -12), ...slide(o, t, 'triangle', 500, 1250, .18, -12)]),
  'peelout.steam': sfx('steam', 300, 1500, (o, t) => [...hiss(o, t, 2200, 6000, .9, -15, { rise: .1 }), ...slide(o, t, 'sine', 900, 1900, .7, -23)]),
  'peelout.boiled': sfx('boiled', 300, 1200, (o, t) => [...hiss(o, t, 700, 260, .6, -11), ...[0, .1, .22].flatMap((at, i) => slide(o, t, 'sine', 140 + i * 50, 320 + i * 80, .12, -11, at))]),
  'peelout.flour': sfx('flour', 400, 2000, (o, t) => [...boom(o, t, 'F1', -5, .3), ...hiss(o, t, 1500, 300, 1.2, -11, { q: .5, color: 'pink' })]),
  'peelout.turnpin': soft('turnpin', 100, 500, 560, .06, -18, 'square'),
  'peelout.pin': sfx('pin', 200, 1200, (o, t) => clang(o, t, 1500, -13, .7)),
  'peelout.click': sfx('click', 200, 1400, (o, t) => [...clang(o, t, 980, -8, .5), ...tune(o, t, 'triangle', -10, .14, [['E5', .1], ['B5', .2]])]),
  'peelout.heave': sfx('heave', 200, 900, (o, t) => [...slide(o, t, 'sawtooth', 84, 128, .34, -14), ...hiss(o, t, 300, 620, .3, -20, { q: 3 })]),
  'peelout.creak': sfx('creak', 150, 700, (o, t) => slide(o, t, 'sawtooth', 210, 330, .22, -22)),
  'peelout.crack': sfx('crack', 100, 800, (o, t) => [...hiss(o, t, 6500, 1800, .12, -8, { q: 2 }), ...slide(o, t, 'triangle', 1700, 500, .12, -14)]),
  'peelout.pea': sfx('pea', 250, 900, (o, t) => [0, .11, .21].flatMap(at => boom(o, t, 'A2', -20, .08, at))),
  'peelout.pead': sfx('pead', 150, 700, (o, t) => [...boom(o, t, 'E2', -5, .2), ...slide(o, t, 'sine', 700, 220, .2, -13)]),
  'peelout.chip': sfx('chip', 100, 800, (o, t) => [...hiss(o, t, 7000, 3600, .16, -9), ...clang(o, t, 1900, -20, .3)]),
  'peelout.shatter': sfx('shatter', 300, 2200, (o, t) => [...hiss(o, t, 8000, 2400, .8, -6), ...[0, .05, .11, .18, .27, .38].flatMap((at, i) => slide(o, t, 'sine', 2200 + (i * 731 % 1700), 2000 + (i * 731 % 1700), .3, -17, at)), ...boom(o, t, 'D2', -5, .3)]),
  'peelout.frozen': sfx('frozen', 400, 2200, (o, t) => [...tune(o, t, 'sine', -11, .5, [['B5', 0], ['F6', .1], ['A#5', .2], ['E6', .3]]), ...hiss(o, t, 1500, 7000, 1, -16)]),
  'peelout.thaw': sfx('thaw', 400, 1600, (o, t) => tune(o, t, 'triangle', -10, .2, [['C5', 0], ['E5', .1], ['G5', .2], ['C6', .3]])),
  'peelout.latch': sfx('latch', 400, 2000, (o, t) => [...clang(o, t, 340, -3, .9), ...boom(o, t, 'C2', -4, .3), ...tune(o, t, 'triangle', -12, .4, [['E5', .3], ['C5', .6]])]),
  'peelout.splat': sfx('splat', 200, 1300, (o, t) => [...hiss(o, t, 900, 180, .4, -6, { q: .8 }), ...clang(o, t, 1300, -16, .4), ...slide(o, t, 'sine', 420, 90, .3, -10)]),
  'peelout.hat': sfx('hat', 400, 2200, (o, t) => [...boom(o, t, 'C2', -2, .4), ...slide(o, t, 'sine', 300, 1300, .5, -10), ...tune(o, t, 'sawtooth', -18, .25, [['G4', .1], ['C5', .1], ['E5', .1], ['G5', .28], ['C6', .28]])]),
  'peelout.mill': sfx('mill', 400, 1800, (o, t) => [...boom(o, t, 'A0', 2, .7), ...boom(o, t, 'D2', -6, .2, .22)]),
  'peelout.topple': sfx('topple', 600, 4000, (o, t) => [...slide(o, t, 'triangle', 900, 90, 1.1, -10), ...boom(o, t, 'G0', 6, 1.3, 1.1), ...hiss(o, t, 900, 140, 1.6, -4, { at: 1.1, q: .5 }), ...[1.2, 1.35, 1.55, 1.8].flatMap((at, i) => clang(o, t, 420 + i * 170, -15, .8, at))])
}

/** A little band. Every line is sixteenths: a note, "-" for silence, "." to hold on. Lines of different lengths run apart and meet again. */
interface Tune { bpm: number; lead: string; second?: string; chords?: string; bass: string; drums: string; mood: 'waltz' | 'strut' | 'dark' | 'cold' | 'chase' | 'soft' }
const SOUND: Record<Tune['mood'], { lead: Wave; second: Wave; cut: number; room: number }> = {
  waltz: { lead: 'sawtooth', second: 'triangle', cut: 1500, room: .18 }, strut: { lead: 'square', second: 'triangle', cut: 1900, room: .12 }, dark: { lead: 'triangle', second: 'sine', cut: 900, room: .4 },
  cold: { lead: 'sine', second: 'triangle', cut: 4200, room: .45 }, chase: { lead: 'sawtooth', second: 'square', cut: 2300, room: .1 }, soft: { lead: 'triangle', second: 'sine', cut: 2200, room: .3 }
}
const lineOf = (text: string) => text.trim().split(/\s+/)
function band({ bpm, lead, second = '-', chords = '-', bass, drums, mood }: Tune) {
  const output = getAudioEngine().getMasterOutput()
  if (!output) return { start() {}, stop() {}, dispose() {} }
  const s = SOUND[mood], bus = new Tone.Gain(.8).connect(output), echo = new Tone.FeedbackDelay({ delayTime: '8n.', feedback: .28, wet: s.room }).connect(bus), warm = new Tone.Filter(s.cut, 'lowpass').connect(echo)
  const one = new Tone.Synth({ oscillator: s.lead === 'sawtooth' ? { type: 'fatsawtooth', count: 3, spread: 18 } : { type: s.lead }, envelope: { attack: .02, decay: .14, sustain: .35, release: .16 }, volume: -17 } as never).connect(warm)
  const two = new Tone.Synth({ oscillator: { type: s.second }, envelope: { attack: .01, decay: .18, sustain: .12, release: .2 }, volume: -19 }).connect(echo)
  const pads = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: .008, decay: .16, sustain: .08, release: .12 }, volume: -22 }).connect(warm)
  // A plucked string. Tone's own PluckSynth needs a secure page, and a laptop on the home network doesn't have one.
  const low = new Tone.MonoSynth({ oscillator: { type: 'sawtooth' }, envelope: { attack: .002, decay: .3, sustain: 0, release: .12 }, filter: { Q: 1.5, type: 'lowpass', rolloff: -24 }, filterEnvelope: { attack: .001, decay: .11, sustain: .05, release: .1, baseFrequency: 130, octaves: 3.6 }, volume: -12 }).connect(bus), sub = new Tone.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: .006, decay: .22, sustain: .08, release: .1 }, volume: -13 }).connect(bus)
  const kick = new Tone.MembraneSynth({ pitchDecay: .03, octaves: 4, envelope: { attack: .001, decay: .2, sustain: 0, release: .1 }, volume: -13 }).connect(bus)
  const brush = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: .004, decay: .08, sustain: 0, release: .03 }, volume: -21 }).connect(bus), pan = new Tone.MetalSynth({ envelope: { attack: .001, decay: .12, release: .05 }, harmonicity: 4.1, modulationIndex: 14, resonance: 3200, octaves: 1.1, volume: -36 } as never).connect(bus)
  const a = lineOf(lead), b = lineOf(second), c = lineOf(chords), d = lineOf(bass), e = lineOf(drums), sixteenth = 15 / bpm
  const long = (line: string[], at: number) => {
    let n = 1
    while (n < 16 && line[(at + n) % line.length] === '.') n++
    return n * sixteenth * .92
  }
  let step = 0
  const note = (line: string[]) => {
    const x = line[step % line.length]!
    return x === '-' || x === '.' ? undefined : x
  }
  const loop = new Tone.Loop((time) => {
    // After a slow frame several notes come late at once. A voice can't start twice at the same moment, so those are left out.
    if (time < Tone.getContext().currentTime) return void step++
    const p = note(a), q = note(b), r = note(c), t = note(d), u = note(e)
    if (p) one.triggerAttackRelease(p, long(a, step % a.length), time)
    if (q) two.triggerAttackRelease(q, long(b, step % b.length), time)
    if (r) pads.triggerAttackRelease(r.split('+'), long(c, step % c.length), time)
    if (t) {
      low.triggerAttackRelease(t, '8n', time)
      sub.triggerAttackRelease(t, '8n', time)
    }
    if (u === 'k') kick.triggerAttackRelease('C1', '16n', time)
    else if (u === 's') brush.triggerAttackRelease('16n', time)
    else if (u === 'h') pan.triggerAttackRelease('C6', '32n', time, .5)
    else if (u === 'x') pan.triggerAttackRelease('G5', '16n', time, 1)
    step++
  }, '16n')
  return {
    start() {
      step = 0
      Tone.getTransport().bpm.value = bpm
      loop.start(0)
      Tone.getTransport().start()
    },
    stop() {
      Tone.getTransport().stop()
      Tone.getTransport().position = 0
      loop.stop()
    },
    dispose() {
      for (const part of [loop, one, two, pads, low, sub, kick, brush, pan, warm, echo, bus]) part.dispose()
    }
  }
}

export type PeelSong = keyof typeof peelSongs
export const peelSongs = {
  // The story: a music-hall waltz, three in a bar
  'peelout.story': () => band({ bpm: 132, mood: 'waltz',
    lead: 'E5 . . . D#5 . E5 . . . C5 . B4 . . . A4 . . . . . - - F5 . . . E5 . F5 . . . D5 . C5 . . . B4 . . . . . - - E5 . . . D#5 . E5 . . . G5 . F5 . . . D5 . . . . . - - C5 . . . B4 . G#4 . . . B4 . A4 . . . . . . . . . - -',
    chords: '- - - - C4+E4 - - - C4+E4 - - - - - - - C4+E4 - - - C4+E4 - - - - - - - D4+F4 - - - D4+F4 - - - - - - - D4+G#4 - - - D4+G#4 - - -',
    bass: 'A2 - - - - - - - - - - - E2 - - - - - - - - - - - D2 - - - - - - - - - - - E2 - - - - - - - - - - -', drums: 'k - - - s - - - s - - -' }),
  // The chopping board: a cheeky strut
  'peelout.0': () => band({ bpm: 108, mood: 'strut',
    lead: 'G4 - A4 C5 - - A4 - G4 - E4 - - - - - G4 - A4 C5 - - D5 - C5 - A4 - - - - - E5 - D5 C5 - - A4 - C5 - G4 - - - - - A4 - G4 E4 - - D4 - C4 . . - - - - -',
    chords: '- - E4+G4 - - - E4+G4 - - - E4+A4 - - - E4+A4 - - - F4+A4 - - - F4+A4 - - - F4+B4 - - - F4+B4 -', bass: 'C2 - - - G2 - - - A2 - - - E2 - - - D2 - - - A2 - - - G2 - - - B2 - - -', drums: 'k - h - s - h h k - h k s - h -' }),
  // The sink: bubbles and a limping harp
  'peelout.1': () => band({ bpm: 116, mood: 'soft',
    lead: 'D5 . - F#5 . - A5 . - F#5 . - B5 . A5 - G5 . - E5 . - G5 . - B5 . - A5 . . - F#5 . - D5 . - F#5 . - A5 . - G5 . E5 - C#5 . - E5 . - G5 . - E5 . - D5 . . -',
    second: 'D4 A4 D5 A4 D4 A4 F#5 A4 G3 D4 B4 D4 G3 D4 G4 D4 D4 A4 D5 A4 B3 F#4 D5 F#4 A3 E4 C#5 E4 A3 G4 C#5 G4', bass: 'D2 - - - - - D2 - G2 - - - - - G2 - B2 - - - - - B2 - A2 - - - - - A2 -', drums: 'k - - h - - s - k - h - s - - h' }),
  // The stove: hot club
  'peelout.2': () => band({ bpm: 138, mood: 'waltz',
    lead: 'A4 - C5 E5 - D5 - C5 B4 - G#4 - E4 . . - A4 - C5 E5 - F5 - E5 D5 . . - - - - - D5 - F5 A5 - G5 - F5 E5 - C5 - A4 . . - B4 - D5 F5 - E5 - G#4 A4 . . - - - - -',
    chords: '- - A3+C4+E4 - - - A3+C4+E4 - - - G#3+B3+E4 - - - G#3+B3+E4 - - - A3+C4+E4 - - - A3+C4+E4 - - - A3+D4+F4 - - - A3+D4+F4 -', bass: 'A2 - - - E2 - - - E2 - - - B2 - - - A2 - - - E2 - - - D2 - - - A2 - - -', drums: 'k - s - k - s h k - s - k h s h' }),
  // Under the colander: tiptoe in the dark
  'peelout.3': () => band({ bpm: 100, mood: 'dark',
    lead: 'D4 - - F4 - - G#4 - A4 . . . - - - - D4 - - F4 - - A4 - G#4 . . . - - - - C5 - - A4 - - F4 - G#4 . - F4 - - D4 - C#4 . . . . . - - - - - - - - - -',
    second: '- - - - D5 - - - - - - - G#5 - - -', bass: 'D2 - - - - - D2 - - - C#2 - - - - - D2 - - - - - F2 - - - A1 - - - - -', drums: 'k - - - - - h - - - - - s - - -' }),
  // The freezer: glass and breath
  'peelout.4': () => band({ bpm: 112, mood: 'cold',
    lead: 'E6 . . - B5 . . - G5 . F#5 . E5 . . . - - - - D6 . . - A5 . . - F#5 . G5 . A5 . . . - - - - C6 . . - G5 . . - E5 . D5 . B4 . . . - - - -',
    second: 'E5 B4 G4 B4 E5 B4 G4 B4 D5 A4 F#4 A4 D5 A4 F#4 A4 C5 G4 E4 G4 C5 G4 E4 G4 B4 F#4 D#4 F#4 B4 F#4 D#4 F#4', bass: 'E2 - - - - - - - D2 - - - - - - - C2 - - - - - - - B1 - - - - - B1 -', drums: 'k - h - h - h - s - h - h - h h' }),
  // The boss: all pans
  'peelout.5': () => band({ bpm: 152, mood: 'chase',
    lead: 'A4 - A4 - C5 - B4 A4 G#4 - B4 - E5 . . - F5 - E5 - D5 - C5 B4 C5 - A4 - E4 . . - D5 - D5 - F5 - E5 D5 C5 - E5 - A5 . . - B4 - C5 - D5 - G#4 B4 A4 . . - A5 . . -',
    chords: 'A3+C4+E4 - - A3+C4+E4 - - A3+C4+E4 - G#3+B3+E4 - - G#3+B3+E4 - - G#3+B3+E4 - A3+D4+F4 - - A3+D4+F4 - - A3+D4+F4 - A3+C4+E4 - - A3+C4+E4 - - A3+C4+E4 -', bass: 'A2 - A2 - A2 - A2 - E2 - E2 - E2 - G#2 - D2 - D2 - D2 - F2 - A2 - A2 - E2 - E2 -', drums: 'k h s h k k s h k h s h k k s x' })
}
