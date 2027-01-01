import { Tone, getAudioEngine } from '~/audio/engine'
import { stepSong } from '~/audio/steps'

function ready() {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  return output && engine.isInitialized() ? output : undefined
}
function notes(type: 'sine' | 'square' | 'triangle' | 'sawtooth', line: [note: string, at: number, length: number][], volume: number) {
  const output = ready()
  if (!output) return
  const synth = new Tone.PolySynth(Tone.Synth, { oscillator: { type }, envelope: { attack: 0.004, decay: 0.1, sustain: 0.2, release: 0.15 }, volume }).connect(output)
  const now = Tone.now()
  for (const [note, at, length] of line) synth.triggerAttackRelease(note, length, now + at)
  setTimeout(() => synth.dispose(), 2500)
}
/** One note that slides */
function slide(type: 'sine' | 'triangle' | 'sawtooth', from: number, to: number, seconds: number, volume: number) {
  const output = ready()
  if (!output) return
  const synth = new Tone.Synth({ oscillator: { type }, envelope: { attack: 0.01, decay: seconds, sustain: 0, release: 0.05 }, volume }).connect(output)
  synth.triggerAttack(from)
  synth.frequency.exponentialRampTo(to, seconds)
  setTimeout(() => synth.dispose(), seconds * 1000 + 300)
}
function thump(note: string, volume: number) {
  const output = ready()
  if (!output) return
  const drum = new Tone.MembraneSynth({ pitchDecay: 0.03, octaves: 3, envelope: { attack: 0.001, decay: 0.16, sustain: 0, release: 0.05 }, volume }).connect(output)
  drum.triggerAttackRelease(note, 0.08)
  setTimeout(() => drum.dispose(), 800)
}

export const messSfx = {
  'mess.throw': () => slide('triangle', 240, 980, 0.16, -10),
  'mess.fly': () => slide('sine', 420, 760, 0.3, -24),
  'mess.land': () => thump('G2', -9),
  'mess.stick': () => slide('sine', 300, 120, 0.12, -10),
  'mess.truck': () => {
    thump('C2', -5)
    notes('square', [['E5', 0.05, 0.06], ['B5', 0.13, 0.16]], -20)
  },
  'mess.horn': () => notes('square', [['F4', 0, 0.12], ['A4', 0, 0.12], ['F4', 0.2, 0.3], ['A4', 0.2, 0.3]], -24),
  'mess.ring': () => notes('square', Array.from({ length: 12 }, (_, i) => [i % 2 ? 'E6' : 'C6', i * 0.055, 0.04] as [string, number, number]), -17),
  'mess.purr': () => slide('sawtooth', 62, 52, 0.22, -20),
  'mess.meow': () => slide('triangle', 820, 430, 0.34, -12),
  'mess.balloon': () => slide('sine', 380, 900, 0.5, -16),
  'mess.piano': () => notes('triangle', [['C2', 0, 0.9], ['C#2', 0, 0.9], ['G2', 0, 0.9], ['F#3', 0, 0.9], ['C4', 0.02, 0.9], ['D#4', 0.02, 0.9]], -12),
  'mess.lift': () => notes('triangle', [['C4', 0, 0.1], ['E4', 0.08, 0.1], ['G4', 0.16, 0.1], ['C5', 0.24, 0.1], ['E5', 0.32, 0.3]], -12),
  'mess.bell': () => notes('sine', [['E5', 0, 0.8], ['C5', 0.32, 1.2]], -6)
}

/** Somebody hums while they throw things at you. */
export const createMessSong = () => stepSong({
  bpm: 132,
  tone: 'square',
  volume: -4,
  lead: `
    C5 - E5 - G5 - E5 - A5 - - G5 E5 - - -
    D5 - F5 - A5 - F5 - G5 - - - - - - -
    C5 - E5 - G5 - E5 - C6 - - A5 G5 - E5 -
    F5 - D5 - B4 - D5 - C5 - - - G4 - - -`,
  bass: `
    C2 - G2 - C3 - G2 - F2 - C3 - F2 - C3 -
    D2 - A2 - D3 - A2 - G2 - D3 - G2 - B2 -
    C2 - G2 - C3 - G2 - A2 - E3 - A2 - E3 -
    F2 - C3 - G2 - D3 - C2 - G2 - C3 - G2 -`,
  drums: 'k - h - s - h - k k h - s - h h'
})
