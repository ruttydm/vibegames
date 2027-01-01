import { getAudioEngine, Tone } from '~/audio/engine'

/** Short sounds for a crowded battlefield: each has its own pause, so a hundred swords don't turn into noise. */
const last: Record<string, number> = {}
function play(name: string, pause: number, life: number, make: (out: Tone.InputNode, now: number) => { dispose: () => unknown }[]) {
  const engine = getAudioEngine(), out = engine.getMasterOutput(), at = Date.now()
  if (!out || !engine.isInitialized() || at - (last[name] ?? 0) < pause) return
  last[name] = at
  const parts = make(out, Tone.now())
  setTimeout(() => parts.forEach(part => part.dispose()), life)
}
const pluck = (out: Tone.InputNode, type: 'triangle' | 'square' | 'sawtooth' | 'sine', volume: number, decay = 0.12) => {
  const synth = new Tone.Synth({ oscillator: { type }, envelope: { attack: 0.002, decay, sustain: 0, release: 0.05 } }).connect(out)
  synth.volume.value = volume
  return synth
}
const thud = (out: Tone.InputNode, volume: number, decay = 0.15) => {
  const synth = new Tone.MembraneSynth({ pitchDecay: 0.03, octaves: 3, oscillator: { type: 'sine' }, envelope: { attack: 0.001, decay, sustain: 0, release: 0.05 } }).connect(out)
  synth.volume.value = volume
  return synth
}
const tune = (synth: { triggerAttackRelease: (note: string, length: string, time: number) => unknown }, now: number, notes: [string, number, string?][]) =>
  notes.forEach(([note, at, length]) => synth.triggerAttackRelease(note, length ?? '16n', now + at))

export const mudSfx = {
  'mudcrowns.pick': () => play('pick', 60, 300, (out, now) => {
    const s = pluck(out, 'triangle', -12, 0.07)
    tune(s, now, [['D5', 0, '32n']])
    return [s]
  }),
  'mudcrowns.order': () => play('order', 80, 400, (out, now) => {
    const s = pluck(out, 'triangle', -11, 0.08)
    tune(s, now, [['A4', 0, '32n'], ['D5', 0.07, '32n']])
    return [s]
  }),
  'mudcrowns.no': () => play('no', 200, 500, (out, now) => {
    const s = pluck(out, 'square', -20, 0.1)
    tune(s, now, [['E3', 0], ['C3', 0.1]])
    return [s]
  }),
  'mudcrowns.lay': () => play('lay', 120, 500, (out, now) => {
    const s = thud(out, -10)
    tune(s, now, [['C3', 0], ['G2', 0.09]])
    return [s]
  }),
  'mudcrowns.built': () => play('built', 200, 900, (out, now) => {
    const s = pluck(out, 'triangle', -11, 0.18), k = thud(out, -12)
    tune(k, now, [['C3', 0], ['C3', 0.12]])
    tune(s, now, [['G4', 0.2], ['D5', 0.32, '8n']])
    return [s, k]
  }),
  'mudcrowns.made': () => play('made', 350, 500, (out, now) => {
    const s = pluck(out, 'sine', -12, 0.14)
    tune(s, now, [['F4', 0], ['A4', 0.08]])
    return [s]
  }),
  'mudcrowns.clash': () => play('clash', 110, 300, (out, now) => {
    const s = new Tone.MetalSynth({ envelope: { attack: 0.001, decay: 0.07, release: 0.03 }, harmonicity: 4.1, modulationIndex: 18, resonance: 3800, octaves: 1 }).connect(out)
    s.volume.value = -30
    s.triggerAttackRelease(190 + Math.random() * 90, 0.05, now)
    return [s]
  }),
  'mudcrowns.stone': () => play('stone', 200, 700, (out, now) => {
    const s = thud(out, -6, 0.35)
    tune(s, now, [['E1', 0, '8n']])
    return [s]
  }),
  'mudcrowns.fell': () => play('fell', 400, 1400, (out, now) => {
    const s = thud(out, -7, 0.4), n = new Tone.NoiseSynth({ noise: { type: 'brown' }, envelope: { attack: 0.01, decay: 0.6, sustain: 0, release: 0.1 } }).connect(out)
    n.volume.value = -14
    n.triggerAttackRelease('4n', now)
    tune(s, now, [['G1', 0], ['E1', 0.14], ['C1', 0.3, '8n']])
    return [s, n]
  }),
  'mudcrowns.amen': () => play('amen', 300, 1800, (out, now) => {
    const s = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'sine' }, envelope: { attack: 0.08, decay: 0.3, sustain: 0.3, release: 0.4 } }).connect(out)
    s.volume.value = -14
    s.triggerAttackRelease(['F4', 'A4', 'C5'], '4n', now)
    s.triggerAttackRelease(['E4', 'G4', 'C5'], '4n', now + 0.45)
    return [s]
  }),
  'mudcrowns.raid': () => play('raid', 6000, 1600, (out, now) => {
    const s = new Tone.Synth({ oscillator: { type: 'sawtooth' }, envelope: { attack: 0.03, decay: 0.1, sustain: 0.5, release: 0.15 } }).connect(out)
    s.volume.value = -16
    tune(s, now, [['D4', 0, '8n'], ['D4', 0.28, '8n'], ['A4', 0.56, '4n']])
    return [s]
  }),
  'mudcrowns.age': () => play('age', 500, 2600, (out, now) => {
    const s = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'sawtooth' }, envelope: { attack: 0.02, decay: 0.15, sustain: 0.4, release: 0.3 } }).connect(out)
    s.volume.value = -17
    const k = thud(out, -9, 0.3)
    for (const [chord, at, length] of [[['D4', 'A4'], 0, '8n'], [['D4', 'A4'], 0.18, '8n'], [['G4', 'B4'], 0.36, '8n'], [['A4', 'D5', 'F#5'], 0.6, '2n']] as const) s.triggerAttackRelease([...chord], length, now + at)
    tune(k, now, [['D2', 0], ['D2', 0.36], ['D2', 0.6]])
    return [s, k]
  }),
  'mudcrowns.victory': () => play('victory', 500, 3200, (out, now) => {
    const s = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'sawtooth' }, envelope: { attack: 0.02, decay: 0.15, sustain: 0.45, release: 0.4 } }).connect(out)
    s.volume.value = -15
    for (const [chord, at, length] of [[['D4', 'F#4', 'A4'], 0, '8n'], [['D4', 'F#4', 'A4'], 0.2, '8n'], [['G4', 'B4', 'D5'], 0.4, '4n'], [['A4', 'C#5', 'E5'], 0.85, '4n'], [['D4', 'A4', 'D5', 'F#5'], 1.3, '2n']] as const) s.triggerAttackRelease([...chord], length, now + at)
    return [s]
  }),
  'mudcrowns.defeat': () => play('defeat', 500, 3200, (out, now) => {
    const s = new Tone.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.05, decay: 0.3, sustain: 0.4, release: 0.5 } }).connect(out)
    s.volume.value = -9
    tune(s, now, [['A4', 0, '4n'], ['F4', 0.5, '4n'], ['E4', 1, '4n'], ['D4', 1.5, '2n']])
    return [s]
  })
}

/** A dance for lute, recorder and drum, in D dorian. It stays quiet, because a battle takes a while. */
export function createMudSong() {
  const out = getAudioEngine().getMasterOutput()
  let parts: { stop: () => unknown; dispose: () => unknown }[] = [], synths: { dispose: () => unknown }[] = [], on = false
  const LUTE = ['D3', 'A3', 'D4', 'A3', 'F4', 'A3', 'C3', 'G3', 'C4', 'G3', 'E4', 'G3', 'D3', 'A3', 'D4', 'A3', 'F4', 'A3', 'A2', 'E3', 'A3', 'E3', 'C4', 'E3',
    'F3', 'C4', 'F4', 'C4', 'A4', 'C4', 'C3', 'G3', 'C4', 'G3', 'E4', 'G3', 'G3', 'D4', 'G4', 'D4', 'B3', 'D4', 'D3', 'A3', 'D4', 'A3', 'F4', 'A3']
  const PIPE = ['A4', null, 'D5', null, 'C5', 'D5', 'E5', null, 'C5', null, 'G4', null, 'A4', null, 'F4', null, 'G4', 'A4', 'E4', null, null, null, null, null,
    'A4', null, 'C5', null, 'F5', 'E5', 'D5', 'C5', 'D5', 'E5', null, null, 'D5', null, 'B4', null, 'G4', 'B4', 'A4', null, null, null, null, null]

  function start() {
    if (on || !out) return
    on = true
    const clock = Tone.getTransport()
    clock.stop()
    clock.position = 0
    clock.bpm.value = 92
    const lute = pluck(out, 'triangle', -19, 0.25), pipe = new Tone.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.04, decay: 0.1, sustain: 0.5, release: 0.15 } }).connect(out), drum = thud(out, -21, 0.2)
    pipe.volume.value = -21
    synths = [lute, pipe, drum]
    let bar = 0
    const strings = new Tone.Sequence((time, note: string) => void lute.triggerAttackRelease(note, '16n', time), LUTE, '8n')
    const tune = new Tone.Sequence((time, note: string | null) => {
      // The recorder rests every other round.
      if (note && bar % 2) pipe.triggerAttackRelease(note, '8n', time)
    }, PIPE, '8n')
    const beat = new Tone.Sequence((time, note: string | null) => {
      if (note) drum.triggerAttackRelease(note, '16n', time)
    }, ['D2', null, null, 'A2', null, 'A2'], '8n')
    const round = new Tone.Loop(() => void bar++, '6m')
    strings.start(0)
    tune.start(0)
    beat.start(0)
    round.start(0)
    parts = [strings, tune, beat, round]
    setTimeout(() => {
      if (on) clock.start()
    }, 100)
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
