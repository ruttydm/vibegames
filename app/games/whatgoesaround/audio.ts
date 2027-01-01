import { Tone, getAudioEngine } from '~/audio/engine'
import { stepSong } from '~/audio/steps'

function ready() {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  return output && engine.isInitialized() ? output : undefined
}
function notes(type: 'sine' | 'square' | 'triangle', line: [note: string, at: number, length: number][], volume: number) {
  const output = ready()
  if (!output) return
  const synth = new Tone.PolySynth(Tone.Synth, { oscillator: { type }, envelope: { attack: 0.004, decay: 0.12, sustain: 0.25, release: 0.3 }, volume }).connect(output)
  const now = Tone.now()
  for (const [note, at, length] of line) synth.triggerAttackRelease(note, length, now + at)
  setTimeout(() => synth.dispose(), 3000)
}
function hiss(seconds: number, from: number, to: number, volume: number) {
  const output = ready()
  if (!output) return
  const filter = new Tone.Filter(from, 'bandpass').connect(output)
  const noise = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.02, decay: seconds, sustain: 0, release: 0.05 }, volume }).connect(filter)
  noise.triggerAttackRelease(seconds)
  filter.frequency.exponentialRampTo(to, seconds)
  setTimeout(() => {
    noise.dispose()
    filter.dispose()
  }, seconds * 1000 + 400)
}
function thump(note: string, volume: number) {
  const output = ready()
  if (!output) return
  const drum = new Tone.MembraneSynth({ pitchDecay: 0.06, octaves: 5, envelope: { attack: 0.001, decay: 0.5, sustain: 0, release: 0.1 }, volume }).connect(output)
  drum.triggerAttackRelease(note, 0.3)
  setTimeout(() => drum.dispose(), 1500)
}

export const orbitSfx = {
  'orbit.order': () => notes('triangle', [['G4', 0, 0.05], ['D5', 0.07, 0.09]], -14),
  'orbit.burn': () => hiss(0.9, 300, 1400, -12),
  'orbit.arrive': () => notes('sine', [['D5', 0, 0.1], ['A4', 0.1, 0.2]], -12),
  'orbit.built': () => notes('square', [['C5', 0, 0.05], ['G5', 0.06, 0.09]], -24),
  'orbit.took': () => notes('triangle', [['D4', 0, 0.12], ['G4', 0.12, 0.12], ['B4', 0.24, 0.12], ['D5', 0.36, 0.4]], -9),
  'orbit.gone': () => notes('triangle', [['B4', 0, 0.15], ['G4', 0.16, 0.15], ['D#4', 0.32, 0.5]], -9),
  'orbit.warn': () => notes('square', [['E5', 0, 0.09], ['E5', 0.16, 0.09], ['E5', 0.32, 0.14]], -20),
  'orbit.salvo': () => {
    hiss(0.25, 2400, 500, -8)
    thump('A1', -10)
  },
  'orbit.rock': () => {
    thump('C1', -2)
    hiss(1.1, 900, 120, -6)
  },
  'orbit.throw': () => hiss(0.5, 200, 2600, -10)
}

/** A music box for planets: three wheels that turn at their own speed. */
export const createOrbitSong = () => stepSong({
  bpm: 84,
  tone: 'sine',
  volume: -6,
  lead: `
    D5 - - A4 - - F4 - - A4 - - D5 - - -
    C5 - - G4 - - E4 - - G4 - - C5 - - -
    A#4 - - F4 - - D4 - - F4 - - A#4 - D5 -
    A4 - - - C5 - - E5 - - - - C5 - A4 -
    D5 - - A4 - - F5 - - A4 - - D5 - - -
    C5 - - G4 - - E5 - - G4 - - C5 - - -
    A#4 - - D5 - - G5 - - F5 - - D5 - - -
    E5 - - - C#5 - - A4 - - - - - - - -`,
  bass: `
    D2 - - - - - - - D3 - - - - - A2 -
    C2 - - - - - - - C3 - - - - - G2 -
    A#1 - - - - - - - A#2 - - - - - F2 -
    A1 - - - - - - - A2 - - - E2 - - -
    D2 - - - - - - - D3 - - - - - A2 -
    C2 - - - - - - - C3 - - - - - G2 -
    G1 - - - - - - - G2 - - - - - D2 -
    A1 - - - - - - - A2 - - - E2 - - -`,
  drums: 'k - - - - - h - - - h - - - - -'
})
