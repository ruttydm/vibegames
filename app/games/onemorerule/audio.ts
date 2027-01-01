import { Tone, getAudioEngine } from '~/audio/engine'
import { stepSong } from '~/audio/steps'

function notes(type: 'sine' | 'square' | 'triangle', line: [note: string, at: number, length: number][], volume: number) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const synth = new Tone.PolySynth(Tone.Synth, { oscillator: { type }, envelope: { attack: 0.004, decay: 0.1, sustain: 0.15, release: 0.2 }, volume }).connect(output)
  const now = Tone.now()
  for (const [note, at, length] of line) synth.triggerAttackRelease(note, length, now + at)
  setTimeout(() => synth.dispose(), 2500)
}
/** Wood on wood */
function tock(note: string, volume: number) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const wood = new Tone.MembraneSynth({ pitchDecay: 0.012, octaves: 3, envelope: { attack: 0.001, decay: 0.09, sustain: 0, release: 0.03 }, volume }).connect(output)
  wood.triggerAttackRelease(note, 0.05)
  setTimeout(() => wood.dispose(), 800)
}

export const ruleSfx = {
  'rule.pick': () => tock('G4', -16),
  'rule.move': () => tock('C4', -8),
  'rule.take': () => {
    tock('G3', -5)
    setTimeout(tock, 70, 'C3', -4)
  },
  'rule.check': () => notes('triangle', [['A4', 0, 0.07], ['A4', 0.12, 0.12]], -10),
  'rule.card': () => notes('triangle', [['D5', 0, 0.06], ['F#5', 0.08, 0.06], ['A5', 0.16, 0.2]], -12),
  'rule.start': () => notes('square', [['A4', 0, 0.05], ['D5', 0.08, 0.05], ['G#5', 0.16, 0.22]], -19)
}

const TUNE = `
    D4 - F#4 - A4 - F#4 - G4 - - B4 A4 - - -
    D4 - F#4 - A4 - D5 - C#5 - - A4 B4 - - -
    G4 - B4 - D5 - B4 - A4 - - F#4 D4 - - -
    E4 - G4 - F#4 - E4 - D4 - - - - - - -`
const BASS = `
    D2 - - - A2 - - - G2 - - - A2 - - -
    D2 - - - F#2 - - - A2 - - - G2 - - -
    G2 - - - D2 - - - F#2 - - - B2 - - -
    A2 - - - A2 - - - D2 - - - A2 - - -`
/** A tidy little walk */
export const createRuleSong = () => stepSong({ bpm: 88, tone: 'triangle', volume: 0, lead: TUNE, bass: BASS, drums: 'k - - - h - - - k - - - h - h -' })
/** The same walk, in a hurry and a step out of line. The lines differ in length, so they drift apart. */
export const createRuleMess = () => stepSong({ bpm: 126, tone: 'square', volume: -3, lead: TUNE + ' G#4 - -', bass: BASS, drums: 'k - h - s - h k - h k - s - h' })
