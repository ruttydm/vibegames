import { Tone, getAudioEngine } from '~/audio/engine'
import { stepSong } from '~/audio/steps'

function notes(type: 'sine' | 'square' | 'triangle', line: [note: string, at: number, length: number][], volume: number) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const synth = new Tone.PolySynth(Tone.Synth, { oscillator: { type }, envelope: { attack: 0.005, decay: 0.12, sustain: 0.2, release: 0.25 }, volume }).connect(output)
  const now = Tone.now()
  for (const [note, at, length] of line) synth.triggerAttackRelease(note, length, now + at)
  setTimeout(() => synth.dispose(), 3000)
}
/** Short bursts of filtered noise: cards, matches and the felt */
function brush(hits: [at: number, length: number][], pitch: number, volume: number) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const filter = new Tone.Filter(pitch, 'bandpass').connect(output)
  const noise = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.002, decay: 0.05, sustain: 0, release: 0.02 }, volume }).connect(filter)
  const now = Tone.now()
  for (const [at, length] of hits) noise.triggerAttackRelease(length, now + at)
  setTimeout(() => {
    noise.dispose()
    filter.dispose()
  }, 2500)
}

export const pokerSfx = {
  'poker.card': () => brush([[0, 0.04]], 2600, -6),
  'poker.deal': () => brush([[0, 0.04], [0.09, 0.04], [0.18, 0.04], [0.27, 0.04]], 2600, -6),
  'poker.bet': () => brush([[0, 0.02], [0.05, 0.02], [0.08, 0.02], [0.14, 0.02]], 5200, -3),
  'poker.check': () => notes('triangle', [['G2', 0, 0.04], ['G2', 0.13, 0.04]], -2),
  'poker.fold': () => brush([[0, 0.12]], 900, -6),
  'poker.turn': () => notes('sine', [['E5', 0, 0.1], ['B5', 0.1, 0.22]], -9),
  'poker.allin': () => notes('square', [['D4', 0, 0.1], ['F4', 0.12, 0.1], ['A4', 0.24, 0.1], ['D5', 0.36, 0.4]], -17),
  'poker.win': () => notes('triangle', [['D5', 0, 0.08], ['F#5', 0.09, 0.08], ['A5', 0.18, 0.08], ['D6', 0.27, 0.3]], -9),
  'poker.final': () => notes('square', [['D5', 0, 0.1], ['F#5', 0.12, 0.1], ['A5', 0.24, 0.1], ['F#5', 0.36, 0.1], ['A5', 0.48, 0.1], ['D6', 0.6, 0.5]], -16)
}

/** A quiet walking bass for a long evening. */
export const createPokerSong = () => stepSong({
  bpm: 84,
  tone: 'sine',
  volume: -4,
  lead: `
    - - - - A4 - - C5 - - D5 - - - - -
    - - - - F4 - - A4 - - G4 - - - - -
    - - - - D5 - - C5 - - A4 - - G4 - -
    F4 - - - - - - - - - - - - - - -
    - - - - A4 - - C5 - - E5 - - - - -
    - - - - D5 - - C5 - - A4 - - - - -
    - - G4 - - A4 - - C5 - - - A4 - - -
    D4 - - - - - - - - - - - - - - -`,
  bass: `
    D2 - - - F2 - - - A2 - - - C3 - - -
    G2 - - - B2 - - - D3 - - - B2 - - -
    D2 - - - E2 - - - F2 - - - A2 - - -
    Bb2 - - - A2 - - - G2 - - - E2 - - -`,
  drums: 'h - - h h - - h h - - h h - - h'
})
