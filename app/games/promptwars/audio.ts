import { getAudioEngine, Tone } from '~/audio/engine'

/** Sounds of a big battle. Each has its own pause, so two hundred battalions don't turn into noise. */
const last: Record<string, number> = {}
function play(name: string, pause: number, life: number, make: (out: Tone.InputNode, now: number) => { dispose: () => unknown }[]) {
  const engine = getAudioEngine(), out = engine.getMasterOutput(), at = Date.now()
  if (!out || !engine.isInitialized() || at - (last[name] ?? 0) < pause) return
  last[name] = at
  const parts = make(out, Tone.now())
  setTimeout(() => parts.forEach(part => part.dispose()), life)
}
const voice = (out: Tone.InputNode, type: 'triangle' | 'square' | 'sawtooth' | 'sine', volume: number, attack = 0.005, decay = 0.12, sustain = 0.2, release = 0.1) => {
  const synth = new Tone.Synth({ oscillator: { type }, envelope: { attack, decay, sustain, release } }).connect(out)
  synth.volume.value = volume
  return synth
}
const thud = (out: Tone.InputNode, volume: number, decay: number, octaves = 4) => {
  const synth = new Tone.MembraneSynth({ pitchDecay: 0.06, octaves, oscillator: { type: 'sine' }, envelope: { attack: 0.001, decay, sustain: 0, release: 0.1 } }).connect(out)
  synth.volume.value = volume
  return synth
}
const hiss = (out: Tone.InputNode, type: 'white' | 'pink' | 'brown', volume: number, decay: number, attack = 0.001) => {
  const synth = new Tone.NoiseSynth({ noise: { type }, envelope: { attack, decay, sustain: 0, release: 0.05 } }).connect(out)
  synth.volume.value = volume
  return synth
}
const tune = (synth: { triggerAttackRelease: (note: string, length: string, time: number) => unknown }, now: number, notes: [string, number, string?][]) =>
  notes.forEach(([note, at, length]) => synth.triggerAttackRelease(note, length ?? '16n', now + at))

export const promptWarsSfx = {
  /** A ragged crackle down the line, not one bang */
  'promptwars.volley': () => play('volley', 190, 900, (out, now) => {
    const s = hiss(out, 'pink', -19, 0.05)
    for (let i = 0; i < 7; i++) s.triggerAttackRelease(0.03, now + i * 0.045 + Math.random() * 0.03, 0.4 + Math.random() * 0.6)
    return [s]
  }),
  'promptwars.far': () => play('far', 420, 1200, (out, now) => {
    const low = new Tone.Filter(420, 'lowpass').connect(out), s = hiss(low, 'brown', -17, 0.35, 0.03)
    s.triggerAttackRelease(0.3, now + Math.random() * 0.2, 0.5 + Math.random() * 0.5)
    return [s, low]
  }),
  'promptwars.cannon': () => play('cannon', 230, 1400, (out, now) => {
    const s = thud(out, -9, 0.55), air = hiss(out, 'brown', -20, 0.5)
    s.triggerAttackRelease('D1', '8n', now)
    air.triggerAttackRelease(0.4, now + 0.02)
    return [s, air]
  }),
  'promptwars.clash': () => play('clash', 260, 500, (out, now) => {
    const s = new Tone.MetalSynth({ envelope: { attack: 0.001, decay: 0.07, release: 0.03 }, harmonicity: 4.1, modulationIndex: 20, resonance: 3200, octaves: 1.1 }).connect(out)
    s.volume.value = -31
    for (let i = 0; i < 3; i++) s.triggerAttackRelease(190 + Math.random() * 170, '32n', now + i * 0.09 + Math.random() * 0.04)
    return [s]
  }),
  /** The rider takes the paper */
  'promptwars.order': () => play('order', 900, 700, (out, now) => {
    const s = hiss(out, 'white', -30, 0.03)
    for (const [i, at] of [0, 0.07, 0.14, 0.24, 0.31, 0.38].entries()) s.triggerAttackRelease(0.02, now + at, i % 3 ? 0.45 : 1)
    return [s]
  }),
  'promptwars.mark': () => play('mark', 80, 400, (out, now) => {
    const s = voice(out, 'triangle', -14, 0.002, 0.07, 0)
    tune(s, now, [['D5', 0, '32n'], ['A5', 0.06, '32n']])
    return [s]
  }),
  /** Your chief of staff has arrived */
  'promptwars.staff': () => play('staff', 1500, 1900, (out, now) => {
    const s = voice(out, 'square', -25, 0.02, 0.1, 0.5)
    tune(s, now, [['D5', 0, '16n'], ['D5', 0.14, '16n'], ['G5', 0.28, '8n'], ['D5', 0.6, '16n'], ['G5', 0.74, '4n']])
    return [s]
  }),
  'promptwars.danger': () => play('danger', 5000, 1400, (out, now) => {
    const s = voice(out, 'sawtooth', -28, 0.02, 0.1, 0.5)
    tune(s, now, [['G4', 0, '16n'], ['G4', 0.15, '16n'], ['C5', 0.3, '8n'], ['G4', 0.55, '8n']])
    return [s]
  }),
  'promptwars.town': () => play('town', 2500, 2400, (out, now) => {
    const s = new Tone.MetalSynth({ envelope: { attack: 0.002, decay: 1.5, release: 0.3 }, harmonicity: 2.4, modulationIndex: 6, resonance: 900, octaves: 0.6 }).connect(out)
    s.volume.value = -27
    for (const at of [0, 0.5, 1]) s.triggerAttackRelease(310, '4n', now + at)
    return [s]
  }),
  'promptwars.victory': () => play('victory', 4000, 4200, (out, now) => {
    const a = voice(out, 'square', -21, 0.02, 0.1, 0.6), b = voice(out, 'triangle', -15, 0.02, 0.1, 0.6)
    tune(a, now, [['D5', 0, '8n'], ['D5', 0.25, '16n'], ['D5', 0.37, '16n'], ['G5', 0.5, '4n'], ['B5', 1, '8n'], ['A5', 1.25, '8n'], ['G5', 1.5, '8n'], ['D6', 1.8, '2n']])
    tune(b, now, [['G3', 0, '4n'], ['G3', 0.5, '4n'], ['D4', 1, '4n'], ['G3', 1.8, '2n']])
    return [a, b]
  }),
  'promptwars.defeat': () => play('defeat', 4000, 4600, (out, now) => {
    const s = voice(out, 'triangle', -12, 0.06, 0.2, 0.6, 0.5)
    tune(s, now, [['D4', 0, '4n'], ['C4', 0.6, '4n'], ['Bb3', 1.2, '4n'], ['A3', 1.8, '2n'], ['D3', 2.9, '2n']])
    return [s]
  })
}

/** A fife and a field drum, somewhere down the road. It comes, goes quiet for a while and comes back: a war takes long. */
export function createPromptWarsSong() {
  const out = getAudioEngine().getMasterOutput()
  let parts: { stop: () => unknown; dispose: () => unknown }[] = [], synths: { dispose: () => unknown }[] = [], on = false
  const FIFE = ['D5', null, 'G5', 'A5', 'B5', null, 'G5', null, 'A5', 'B5', 'C6', 'A5', 'B5', null, 'G5', null,
    'E5', null, 'A5', 'B5', 'C6', null, 'A5', null, 'F#5', 'G5', 'A5', 'F#5', 'G5', null, null, null,
    'B5', null, 'B5', 'C6', 'D6', null, 'B5', null, 'C6', 'B5', 'A5', 'G5', 'F#5', null, 'D5', null,
    'E5', 'F#5', 'G5', 'E5', 'D5', null, 'G5', null, 'A5', 'G5', 'F#5', 'A5', 'G5', null, null, null]
  const BASS = ['G2', 'D3', 'G2', 'D3', 'C3', 'G2', 'D3', 'D2']

  function start() {
    if (on || !out) return
    on = true
    const clock = Tone.getTransport()
    clock.stop()
    clock.position = 0
    clock.bpm.value = 92
    const fife = new Tone.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.03, decay: 0.08, sustain: 0.55, release: 0.12 } }), sway = new Tone.Vibrato({ frequency: 5.5, depth: 0.08 }).connect(out)
    fife.connect(sway)
    fife.volume.value = -25
    const bass = voice(out, 'triangle', -22, 0.01, 0.25, 0), drum = hiss(out, 'pink', -35, 0.06), boom = thud(out, -24, 0.25)
    synths = [fife, sway, bass, drum, boom]
    let round = 0
    const song = new Tone.Sequence((time, note: string | null) => {
      if (note && round % 4 < 2) fife.triggerAttackRelease(note, '8n', time)
    }, FIFE, '8n')
    const low = new Tone.Sequence((time, note: string) => {
      if (round % 4 < 2) bass.triggerAttackRelease(note, '8n', time)
    }, BASS, '2n')
    const roll = new Tone.Sequence((time, hit: number | null) => {
      if (hit && round % 4 !== 3) drum.triggerAttackRelease(0.04, time, hit * (round % 4 === 2 ? 0.5 : 1))
    }, [1, null, null, 0.4, 0.8, null, 0.4, 0.4, 1, null, null, 0.4, 0.8, 0.4, 0.5, 0.4], '16n')
    const step = new Tone.Loop((time) => {
      if (round % 4 !== 3) boom.triggerAttackRelease('G1', '8n', time)
    }, '2n')
    const count = new Tone.Loop(() => void round++, '8m')
    parts = [song, low, roll, step, count]
    round = -1
    for (const part of [count, song, low, roll, step]) part.start(0)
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
