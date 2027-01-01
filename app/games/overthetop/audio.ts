import { getAudioEngine, Tone } from '~/audio/engine'

/** Short sounds for a busy front: each has its own pause, so a thousand rifles don't turn into noise. */
const last: Record<string, number> = {}
function play(name: string, pause: number, life: number, make: (out: Tone.InputNode, now: number) => { dispose: () => unknown }[]) {
  const engine = getAudioEngine(), out = engine.getMasterOutput(), at = Date.now()
  if (!out || !engine.isInitialized() || at - (last[name] ?? 0) < pause) return
  last[name] = at
  const parts = make(out, Tone.now())
  setTimeout(() => parts.forEach(part => part.dispose()), life)
}
const pluck = (out: Tone.InputNode, type: 'triangle' | 'square' | 'sawtooth' | 'sine', volume: number, decay = 0.12, sustain = 0) => {
  const synth = new Tone.Synth({ oscillator: { type }, envelope: { attack: 0.004, decay, sustain, release: 0.08 } }).connect(out)
  synth.volume.value = volume
  return synth
}
const thud = (out: Tone.InputNode, volume: number, decay = 0.3) => {
  const synth = new Tone.MembraneSynth({ pitchDecay: 0.05, octaves: 4, oscillator: { type: 'sine' }, envelope: { attack: 0.001, decay, sustain: 0, release: 0.08 } }).connect(out)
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

export const topSfx = {
  'overthetop.pick': () => play('pick', 60, 300, (out, now) => {
    const s = pluck(out, 'triangle', -14, 0.06)
    tune(s, now, [['C5', 0, '32n']])
    return [s]
  }),
  'overthetop.order': () => play('order', 80, 400, (out, now) => {
    const s = pluck(out, 'triangle', -12, 0.07)
    tune(s, now, [['G4', 0, '32n'], ['C5', 0.06, '32n']])
    return [s]
  }),
  'overthetop.no': () => play('no', 200, 500, (out, now) => {
    const s = pluck(out, 'square', -22, 0.1)
    tune(s, now, [['E3', 0], ['C3', 0.1]])
    return [s]
  }),
  'overthetop.spade': () => play('spade', 150, 500, (out, now) => {
    const s = hiss(out, 'brown', -14, 0.09), k = thud(out, -16, 0.1)
    s.triggerAttackRelease(0.08, now)
    s.triggerAttackRelease(0.08, now + 0.17)
    k.triggerAttackRelease('C2', '32n', now + 0.17)
    return [s, k]
  }),
  /** The officer's whistle, with the pea in it */
  'overthetop.whistle': () => play('whistle', 900, 1400, (out, now) => {
    const wobble = new Tone.Vibrato({ frequency: 27, depth: 0.35 }).connect(out), s = pluck(wobble, 'sine', -15, 0.1, 0.9)
    s.triggerAttackRelease('B6', 0.72, now)
    return [s, wobble]
  }),
  'overthetop.rifles': () => play('rifles', 170, 300, (out, now) => {
    const s = hiss(out, 'white', -33 - Math.random() * 5, 0.05)
    s.triggerAttackRelease(0.04, now)
    if (Math.random() < 0.5) s.triggerAttackRelease(0.03, now + 0.07)
    return [s]
  }),
  'overthetop.gunners': () => play('gunners', 420, 700, (out, now) => {
    const s = hiss(out, 'pink', -27, 0.035)
    for (let i = 0; i < 5; i++) s.triggerAttackRelease(0.03, now + i * 0.075)
    return [s]
  }),
  'overthetop.shell': () => play('shell', 110, 900, (out, now) => {
    const s = thud(out, -13 - Math.random() * 4, 0.35), n = hiss(out, 'brown', -19, 0.4)
    s.triggerAttackRelease(['E1', 'F1', 'D1'][Math.floor(Math.random() * 3)]!, '8n', now)
    n.triggerAttackRelease(0.3, now)
    return [s, n]
  }),
  'overthetop.mine': () => play('mine', 800, 3600, (out, now) => {
    const s = thud(out, -3, 1.4), n = hiss(out, 'brown', -7, 2)
    tune(s, now, [['C1', 0, '2n'], ['A0', 0.22, '2n']])
    n.triggerAttackRelease(1.8, now)
    return [s, n]
  }),
  'overthetop.gas': () => play('gas', 900, 2400, (out, now) => {
    const n = hiss(out, 'white', -30, 1.7, 0.25)
    n.triggerAttackRelease(1.6, now)
    return [n]
  }),
  'overthetop.plane': () => play('plane', 1200, 3400, (out, now) => {
    const s = new Tone.Synth({ oscillator: { type: 'sawtooth' }, envelope: { attack: 0.8, decay: 0.2, sustain: 0.8, release: 1.2 } }).connect(out)
    s.volume.value = -30
    s.triggerAttackRelease('D2', 1.6, now)
    s.frequency.rampTo('B1', 1.8, now + 0.6)
    return [s]
  }),
  'overthetop.took': () => play('took', 500, 1600, (out, now) => {
    const s = pluck(out, 'sawtooth', -19, 0.2, 0.3)
    tune(s, now, [['G4', 0, '16n'], ['C5', 0.14, '16n'], ['E5', 0.28, '16n'], ['G5', 0.42, '4n']])
    return [s]
  }),
  'overthetop.lost': () => play('lost', 500, 1600, (out, now) => {
    const s = pluck(out, 'sawtooth', -20, 0.2, 0.3)
    tune(s, now, [['G4', 0, '8n'], ['Eb4', 0.2, '8n'], ['C4', 0.4, '4n']])
    return [s]
  }),
  'overthetop.telegram': () => play('telegram', 700, 900, (out, now) => {
    const s = pluck(out, 'square', -28, 0.05)
    for (const [at, long] of [[0, 0.03], [0.09, 0.03], [0.18, 0.1], [0.34, 0.03]] as const) s.triggerAttackRelease('A5', long, now + at)
    return [s]
  }),
  'overthetop.idea': () => play('idea', 500, 1400, (out, now) => {
    const s = pluck(out, 'triangle', -11, 0.25)
    tune(s, now, [['C5', 0], ['E5', 0.1], ['G5', 0.2], ['C6', 0.34, '8n']])
    return [s]
  }),
  /** A bit of a carol, far away */
  'overthetop.truce': () => play('truce', 5000, 8000, (out, now) => {
    const s = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'sine' }, envelope: { attack: 0.06, decay: 0.2, sustain: 0.5, release: 0.5 } }).connect(out)
    s.volume.value = -15
    for (const [chord, at, length] of [[['G4', 'E4'], 0, 0.75], [['A4', 'F4'], 0.75, 0.25], [['G4', 'E4'], 1, 0.5], [['E4', 'C4'], 1.5, 1.4], [['G4', 'E4'], 3, 0.75], [['A4', 'F4'], 3.75, 0.25], [['G4', 'E4'], 4, 0.5], [['E4', 'C4'], 4.5, 1.8]] as const) s.triggerAttackRelease([...chord], length, now + at)
    return [s]
  }),
  'overthetop.victory': () => play('victory', 500, 4200, (out, now) => {
    const s = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'sawtooth' }, envelope: { attack: 0.03, decay: 0.15, sustain: 0.45, release: 0.5 } }).connect(out)
    s.volume.value = -18
    for (const [chord, at, length] of [[['C4', 'E4', 'G4'], 0, '8n'], [['C4', 'F4', 'A4'], 0.3, '8n'], [['D4', 'G4', 'B4'], 0.6, '4n'], [['C4', 'E4', 'G4', 'C5'], 1.2, '1n']] as const) s.triggerAttackRelease([...chord], length, now + at)
    return [s]
  }),
  /** The last bugle call, for the side that lost; nobody really won */
  'overthetop.defeat': () => play('defeat', 500, 5200, (out, now) => {
    const s = new Tone.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.04, decay: 0.2, sustain: 0.6, release: 0.5 } }).connect(out)
    s.volume.value = -9
    tune(s, now, [['G4', 0, '8n'], ['G4', 0.32, '16n'], ['C5', 0.5, '2n'], ['G4', 1.7, '8n'], ['C5', 2.02, '16n'], ['E5', 2.2, '2n']])
    return [s]
  })
}

/** A tired march in A minor: a muffled drum, low brass and a harmonica that comes and goes. Quiet, because a war takes a while. */
export function createTopSong() {
  const out = getAudioEngine().getMasterOutput()
  let parts: { stop: () => unknown; dispose: () => unknown }[] = [], synths: { dispose: () => unknown }[] = [], on = false
  const BASS = ['A2', null, 'E2', null, 'A2', null, 'E2', null, 'F2', null, 'C2', null, 'G2', null, 'E2', null,
    'A2', null, 'E2', null, 'D2', null, 'A2', null, 'E2', null, 'B2', null, 'A2', null, 'E2', null]
  const MOUTH = ['A4', null, null, 'B4', 'C5', null, 'E5', null, 'D5', null, 'C5', null, 'B4', null, null, null,
    'A4', null, null, 'C5', 'F5', null, 'E5', null, 'D5', null, 'B4', null, 'A4', null, null, null]

  function start() {
    if (on || !out) return
    on = true
    const clock = Tone.getTransport()
    clock.stop()
    clock.position = 0
    clock.bpm.value = 78
    const brass = pluck(out, 'triangle', -17, 0.3), drum = hiss(out, 'pink', -36, 0.07), boom = thud(out, -22, 0.25)
    const mouth = new Tone.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.05, decay: 0.1, sustain: 0.6, release: 0.2 } }), sway = new Tone.Vibrato({ frequency: 5, depth: 0.12 }).connect(out)
    mouth.connect(sway)
    mouth.volume.value = -23
    synths = [brass, drum, boom, mouth, sway]
    let round = 0
    const bass = new Tone.Sequence((time, note: string | null) => {
      if (note) brass.triggerAttackRelease(note, '8n', time)
    }, BASS, '8n')
    const song = new Tone.Sequence((time, note: string | null) => {
      if (note && round % 3 !== 1) mouth.triggerAttackRelease(note, '8n', time)
    }, MOUTH, '8n')
    const roll = new Tone.Sequence((time, hit: number | null) => {
      if (hit) drum.triggerAttackRelease(0.05, time, hit)
    }, [1, null, 0.5, 0.5, 1, null, 0.6, null, 1, null, 0.5, 0.5, 1, 0.5, 0.6, 0.5], '16n')
    const step = new Tone.Loop(time => void boom.triggerAttackRelease('A1', '8n', time), '2n')
    const count = new Tone.Loop(() => void round++, '4m')
    parts = [bass, song, roll, step, count]
    for (const part of [bass, song, roll, step, count]) part.start(0)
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
