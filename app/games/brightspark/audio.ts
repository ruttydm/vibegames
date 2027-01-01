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
/** A match over the striker, and the flare after it */
function scratch() {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const filter = new Tone.Filter(3200, 'bandpass').connect(output)
  const noise = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.03, decay: 0.16, sustain: 0, release: 0.05 }, volume: -8 }).connect(filter)
  const flare = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.08, decay: 0.7, sustain: 0, release: 0.2 }, volume: -14 }).connect(filter)
  const now = Tone.now()
  noise.triggerAttackRelease(0.15, now)
  flare.triggerAttackRelease(0.6, now + 0.16)
  setTimeout(() => {
    for (const node of [noise, flare, filter]) node.dispose()
  }, 2500)
}

export const sparkSfx = {
  'spark.strike': scratch,
  'spark.lock': () => notes('triangle', [['E5', 0, 0.04], ['B5', 0.06, 0.06]], -12),
  'spark.right': () => notes('triangle', [['C5', 0, 0.08], ['E5', 0.09, 0.08], ['G5', 0.18, 0.08], ['C6', 0.27, 0.25]], -9),
  'spark.wrong': () => notes('triangle', [['E4', 0, 0.12], ['D#4', 0.14, 0.12], ['D4', 0.28, 0.3]], -8),
  'spark.reveal': () => notes('sine', [['G4', 0, 0.1], ['C5', 0.12, 0.1], ['E5', 0.24, 0.3]], -9),
  'spark.paper': () => notes('square', [['G4', 0, 0.07], ['G4', 0.12, 0.07], ['D5', 0.24, 0.3]], -18),
  'spark.final': () => notes('square', [['C5', 0, 0.1], ['E5', 0.12, 0.1], ['G5', 0.24, 0.1], ['E5', 0.36, 0.1], ['G5', 0.48, 0.1], ['C6', 0.6, 0.5]], -16)
}

/** Thinking music: a plucked line that keeps asking. */
export const createSparkSong = () => stepSong({
  bpm: 96,
  tone: 'triangle',
  volume: 1,
  lead: `
    A4 - - C5 - - E5 - D5 - - C5 B4 - - -
    G4 - - B4 - - D5 - C5 - - B4 A4 - - -
    F4 - - A4 - - C5 - B4 - - A4 G#4 - - -
    A4 - - - - - B4 - C5 - - - - - - -
    A4 - - C5 - - E5 - F5 - - E5 D5 - - -
    G4 - - B4 - - D5 - E5 - - D5 C5 - - -
    F4 - - A4 - - D5 - C5 - - B4 G#4 - - -
    A4 - - - E4 - - - A4 - - - - - - -`,
  bass: `
    A2 - - - E2 - - - A2 - - - E2 - - -
    G2 - - - D2 - - - G2 - - - D2 - - -
    F2 - - - C2 - - - E2 - - - B2 - - -
    A2 - - - E2 - - - A2 - - - E2 - - -`,
  drums: 'k - h - h - h - k - h - h h h -'
})
