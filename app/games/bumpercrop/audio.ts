import { Tone, getAudioEngine } from '~/audio/engine'
import { stepSong } from '~/audio/steps'

type Note = [note: string, at: number, length: number]
function notes(type: 'sine' | 'square' | 'triangle', line: Note[], volume: number) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const synth = new Tone.PolySynth(Tone.Synth, { oscillator: { type }, envelope: { attack: 0.003, decay: 0.09, sustain: 0.12, release: 0.12 }, volume }).connect(output)
  const now = Tone.now()
  for (const [note, at, length] of line) synth.triggerAttackRelease(note, length, now + at)
  setTimeout(() => synth.dispose(), 2000)
}
/** Something round and soft hits something else: `to` is lower for a thud and higher for a spring. */
function boing(from: string, to: string, length: number, volume: number, type: 'sine' | 'triangle' = 'triangle') {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const synth = new Tone.Synth({ oscillator: { type }, envelope: { attack: 0.002, decay: length, sustain: 0, release: 0.03 }, volume }).connect(output)
  synth.triggerAttackRelease(from, length)
  synth.frequency.rampTo(to, length * 0.8)
  setTimeout(() => synth.dispose(), 1200)
}
function puff(length: number, volume: number) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const noise = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.002, decay: length, sustain: 0, release: 0.02 }, volume }).connect(output)
  noise.triggerAttackRelease(length)
  setTimeout(() => noise.dispose(), 1200)
}

/** One bite after another in the same shot climbs up the scale. */
const BITES = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6'] as const
export const cropSfx = {
  ...Object.fromEntries(BITES.map((note, i) => [`crop.bite${i}`, () => notes('square', [[note, 0, 0.05]], -20)])),
  'crop.launch': () => {
    boing('G2', 'G4', 0.22, -9)
    puff(0.16, -20)
  },
  'crop.bale': () => boing('A3', 'E4', 0.14, -10),
  'crop.tin': () => boing('E4', 'B4', 0.1, -13),
  'crop.fence': () => boing('D3', 'A2', 0.09, -11),
  'crop.prize': () => notes('triangle', [['G5', 0, 0.06], ['C6', 0.07, 0.06], ['E6', 0.14, 0.16]], -10),
  'crop.crash': () => {
    boing('C3', 'C2', 0.26, -3)
    puff(0.24, -12)
  },
  'crop.cough': () => boing('E5', 'G4', 0.2, -12),
  'crop.safe': () => notes('triangle', [['C6', 0, 0.1]], -12),
  'crop.set': () => notes('triangle', [['E5', 0, 0.05], ['A5', 0.06, 0.09]], -13),
  'crop.round': () => notes('square', [['G4', 0, 0.08], ['C5', 0.1, 0.08], ['E5', 0.2, 0.08], ['G5', 0.3, 0.26]], -17),
  'crop.lost': () => notes('square', [['E4', 0, 0.1], ['D4', 0.13, 0.1], ['B3', 0.26, 0.26]], -17)
}

/** A barrel organ at a country fair */
export const createCropSong = () => stepSong({
  bpm: 132, tone: 'square', volume: -6,
  lead: `
    G4 - C5 - E5 - C5 - D5 - B4 - G4 - - -
    G4 - B4 - D5 - F5 - E5 - C5 - C5 - - -
    A4 - C5 - F5 - A5 - G5 - E5 - C5 - - -
    D5 - E5 - D5 - B4 - C5 - - - - - - -
    E5 - E5 F5 G5 - E5 - D5 - D5 E5 F5 - D5 -
    C5 - C5 D5 E5 - G5 - F5 - D5 - B4 - - -
    A4 - C5 - F5 - A5 - G5 - E5 - C5 - - -
    D5 - B4 - G4 - B4 - C5 - - - C5 - - -`,
  bass: `
    C3 - - - G2 - - - G2 - - - D3 - - -
    G2 - - - D3 - - - C3 - - - G2 - - -
    F2 - - - C3 - - - C3 - - - G2 - - -
    G2 - - - D3 - - - C3 - - - G2 - - -
    C3 - - - G2 - - - G2 - - - D3 - - -
    C3 - - - G2 - - - G2 - - - D3 - - -
    F2 - - - C3 - - - C3 - - - G2 - - -
    G2 - - - G2 - - - C3 - - - C3 - - -`,
  drums: 'k - h - s - h - k - h - s - h h'
})
