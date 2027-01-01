import { Tone, getAudioEngine } from '~/audio/engine'
import { stepSong } from '~/audio/steps'

function notes(type: 'sine' | 'square' | 'triangle' | 'sawtooth', line: [note: string, at: number, length: number][], volume: number) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const synth = new Tone.PolySynth(Tone.Synth, { oscillator: { type }, envelope: { attack: 0.005, decay: 0.1, sustain: 0.25, release: 0.15 }, volume }).connect(output)
  const now = Tone.now()
  for (const [note, at, length] of line) synth.triggerAttackRelease(note, length, now + at)
  setTimeout(() => synth.dispose(), 3500)
}
/** One note that slides down: for the guess that was really far off */
function slide(from: string, to: string, length: number) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const synth = new Tone.Synth({ oscillator: { type: 'sawtooth' }, envelope: { attack: 0.02, decay: 0.1, sustain: 0.6, release: 0.2 }, volume: -19 }).connect(output), now = Tone.now() + 0.7
  synth.triggerAttackRelease(from, length, now)
  synth.frequency.linearRampToValueAtTime(Tone.Frequency(to).toFrequency(), now + length)
  setTimeout(() => synth.dispose(), 3000)
}

export const gutSfx = {
  'gut.tap': () => notes('triangle', [['G5', 0, 0.02]], -16),
  'gut.lock': () => notes('triangle', [['D5', 0, 0.04], ['A5', 0.07, 0.07]], -11),
  'gut.card': () => notes('square', [['C4', 0, 0.06], ['C4', 0.1, 0.06], ['G4', 0.2, 0.06], ['E4', 0.3, 0.2]], -19),
  'gut.curtain': () => notes('triangle', [['E5', 0, 0.05], ['C5', 0.06, 0.05], ['A4', 0.12, 0.05], ['E4', 0.18, 0.15]], -11),
  'gut.right': () => notes('triangle', [['G4', 0, 0.07], ['C5', 0.08, 0.07], ['E5', 0.16, 0.07], ['G5', 0.24, 0.07], ['C6', 0.32, 0.25]], -9),
  'gut.reveal': () => notes('triangle', [['C5', 0, 0.08], ['F5', 0.1, 0.08], ['A5', 0.2, 0.25]], -10),
  'gut.wrong': () => notes('triangle', [['A3', 0, 0.1], ['G#3', 0.13, 0.25]], -6),
  'gut.wah': () => slide('D4', 'A2', 0.9),
  'gut.final': () => notes('square', [['G4', 0, 0.09], ['C5', 0.11, 0.09], ['E5', 0.22, 0.09], ['G5', 0.33, 0.2], ['E5', 0.55, 0.09], ['G5', 0.66, 0.5]], -17)
}

/** A tuba that is not quite sure, for looking and guessing. */
export const createGutSong = () => stepSong({
  bpm: 116,
  tone: 'square',
  volume: -3,
  lead: `
    - - G4 - - - A#4 - B4 - G4 - - - - -
    - - G4 - - - A#4 - B4 - D5 - - - - -
    - - C5 - - - D#5 - E5 - C5 - - - - -
    B4 - A4 - G4 - F#4 - G4 - - - - - D4 -`,
  bass: `
    G2 - - - D2 - - - G2 - - - D2 - - -
    G2 - - - D2 - - - G2 - B2 - D3 - - -
    C3 - - - G2 - - - C3 - - - G2 - - -
    D2 - - - F#2 - - - G2 - - - G2 - - -`,
  drums: 'k - h - s - h - k - h - s - h h'
})
