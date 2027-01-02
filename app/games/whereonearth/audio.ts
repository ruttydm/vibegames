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

export const earthSfx = {
  'earth.tap': () => notes('triangle', [['G5', 0, 0.02]], -15),
  'earth.step': () => notes('triangle', [['E5', 0, 0.03], ['G5', 0.05, 0.03]], -14),
  'earth.lock': () => notes('triangle', [['C5', 0, 0.04], ['G5', 0.07, 0.07]], -11),
  'earth.stamp': () => notes('square', [['C3', 0, 0.05], ['C2', 0.03, 0.09]], -12),
  'earth.card': () => notes('square', [['E4', 0, 0.06], ['G4', 0.09, 0.06], ['B4', 0.18, 0.06], ['D5', 0.27, 0.18]], -20),
  'earth.fly': () => notes('triangle', [['D5', 0, 0.05], ['F#5', 0.06, 0.05], ['A5', 0.12, 0.05], ['D6', 0.18, 0.12]], -14),
  'earth.right': () => notes('triangle', [['D5', 0, 0.07], ['F#5', 0.08, 0.07], ['A5', 0.16, 0.07], ['D6', 0.24, 0.25]], -9),
  'earth.reveal': () => notes('triangle', [['A4', 0, 0.08], ['D5', 0.1, 0.08], ['F#5', 0.2, 0.25]], -10),
  'earth.wrong': () => notes('triangle', [['F4', 0, 0.1], ['C#4', 0.13, 0.25]], -8),
  'earth.final': () => notes('square', [['D4', 0, 0.09], ['F#4', 0.11, 0.09], ['A4', 0.22, 0.09], ['D5', 0.33, 0.2], ['B4', 0.55, 0.09], ['D5', 0.66, 0.5]], -17)
}

/** A train that goes east: a steady bass and a tune that looks out of the window. */
export const createEarthSong = () => stepSong({
  bpm: 124,
  tone: 'triangle',
  volume: -2,
  lead: `
    D5 - - - F#5 - A5 - - - F#5 - E5 - - -
    D5 - - - F#5 - B5 - - - A5 - - - - -
    G5 - - - B5 - A5 - - - G5 - F#5 - - -
    E5 - - - G5 - F#5 - - - E5 - D5 - - -`,
  bass: `
    D2 - D3 - A2 - D3 - D2 - D3 - A2 - D3 -
    B1 - B2 - F#2 - B2 - B1 - B2 - F#2 - B2 -
    G2 - G3 - D2 - G2 - G2 - G3 - D2 - G2 -
    A2 - A3 - E2 - A2 - A2 - A3 - C#3 - A2 -`,
  drums: 'k h h h s h h h k h h h s h h h'
})
