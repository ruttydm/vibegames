import { getAudioEngine, Tone } from '~/audio/engine'

const last: Record<string, number> = {}
function play(name: string, pause: number, life: number, make: (out: Tone.InputNode, now: number) => { dispose: () => unknown }[]) {
  const engine = getAudioEngine(), out = engine.getMasterOutput(), at = Date.now()
  if (!out || !engine.isInitialized() || at - (last[name] ?? 0) < pause) return
  last[name] = at
  const parts = make(out, Tone.now())
  setTimeout(() => parts.forEach(part => part.dispose()), life)
}
const pluck = (out: Tone.InputNode, type: 'triangle' | 'square' | 'sine', volume: number, decay = 0.12) => {
  const synth = new Tone.Synth({ oscillator: { type }, envelope: { attack: 0.004, decay, sustain: 0, release: 0.08 } }).connect(out)
  synth.volume.value = volume
  return synth
}
const thud = (out: Tone.InputNode, volume: number, decay = 0.3) => {
  const synth = new Tone.MembraneSynth({ pitchDecay: 0.05, octaves: 4, envelope: { attack: 0.001, decay, sustain: 0, release: 0.08 } }).connect(out)
  synth.volume.value = volume
  return synth
}
/** Copper on copper: two notes that don't quite agree */
const clang = (name: string, pause: number, volume: number, notes: [string, string], decay: number) => () => play(name, pause, decay * 1000 + 400, (out, now) => {
  const a = pluck(out, 'square', volume - 8, decay), b = pluck(out, 'triangle', volume, decay)
  a.triggerAttackRelease(notes[0], decay, now)
  b.triggerAttackRelease(notes[1], decay, now + 0.015)
  return [a, b]
})
const tune = (name: string, notes: string[], gap: number, type: 'triangle' | 'square' = 'triangle') => () => play(name, 200, notes.length * gap * 1000 + 500, (out, now) => {
  const synth = pluck(out, type, type === 'square' ? -20 : -11, gap * 1.6)
  notes.forEach((note, i) => synth.triggerAttackRelease(note, gap, now + i * gap))
  return [synth]
})

export const sandSfx = {
  'treadlightly.pick': clang('pick', 40, -14, ['G5', 'C#6'], 0.12),
  'treadlightly.throw': tune('throw', ['D5', 'F5', 'A5'], 0.05),
  'treadlightly.land': clang('land', 60, -7, ['D5', 'G#5'], 0.5),
  'treadlightly.shove': clang('shove', 120, -9, ['A4', 'D#5'], 0.25),
  'treadlightly.home': tune('home', ['C5', 'E5', 'G5', 'C6'], 0.08),
  'treadlightly.swell': () => play('swell', 300, 1300, (out, now) => {
    const synth = thud(out, -7, 0.16)
    for (let i = 0; i < 6; i++) synth.triggerAttackRelease(i % 2 ? 'E1' : 'D1', '32n', now + i * 0.115)
    return [synth]
  }),
  'treadlightly.grab': () => play('grab', 300, 1300, (out, now) => {
    const synth = thud(out, -3, 0.7), sand = new Tone.NoiseSynth({ noise: { type: 'brown' }, envelope: { attack: 0.005, decay: 0.6, sustain: 0, release: 0.1 } }).connect(out)
    sand.volume.value = -9
    synth.triggerAttackRelease('C1', '4n', now)
    sand.triggerAttackRelease(0.5, now)
    return [synth, sand]
  }),
  'treadlightly.caught': tune('caught', ['A4', 'F4', 'D4', 'A3'], 0.11, 'square'),
  'treadlightly.won': tune('won', ['G4', 'C5', 'E5', 'G5', 'E5', 'C6'], 0.12)
}

/** A sneaking tune of our own in D minor: a bass on tiptoe, a spoon on a pot, and a tune that stops to listen. */
export function createSandSong() {
  const out = getAudioEngine().getMasterOutput()
  let parts: { stop: () => unknown; dispose: () => unknown }[] = [], synths: { dispose: () => unknown }[] = [], on = false
  const BASS = ['D2', null, null, 'A2', null, null, 'F2', null, 'D2', null, 'C#2', null, 'E2', null, 'A1', null, 'G2', null, null, 'D2', null, null, 'A#1', null, 'A1', null, 'C#2', null, 'D2', null, null, null]
  const TUNE = ['D4', null, 'F4', null, null, 'E4', 'D4', null, null, null, 'C#4', 'E4', null, null, null, null, 'A#4', null, 'G4', null, null, 'F4', 'D4', null, 'E4', 'C#4', null, null, 'D4', null, null, null]

  function start() {
    if (on || !out) return
    on = true
    const clock = Tone.getTransport()
    clock.stop()
    clock.position = 0
    clock.bpm.value = 116
    const low = pluck(out, 'triangle', -13, 0.22), high = pluck(out, 'triangle', -21, 0.16), spoon = pluck(out, 'square', -35, 0.03)
    synths = [low, high, spoon]
    let round = 0
    const bass = new Tone.Sequence((time, note: string | null) => {
      if (note) low.triggerAttackRelease(note, '8n', time)
    }, BASS, '8n')
    const song = new Tone.Sequence((time, note: string | null) => {
      if (note && round % 4 !== 3) high.triggerAttackRelease(note, '16n', time)
    }, TUNE, '8n')
    const tap = new Tone.Sequence((time, note: string | null) => {
      if (note) spoon.triggerAttackRelease(note, '32n', time)
    }, [null, null, 'D6', null, null, null, 'D6', 'A5'], '8n')
    const count = new Tone.Loop(() => void round++, '4m')
    parts = [bass, song, tap, count]
    for (const part of [bass, song, tap, count]) part.start(0)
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
