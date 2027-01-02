import { Tone, getAudioEngine } from '~/audio/engine'
import { stepSong } from '~/audio/steps'

type Note = [note: string, at: number, length: number]
type Out = NonNullable<ReturnType<ReturnType<typeof getAudioEngine>['getMasterOutput']>>
function play<T extends { dispose: () => unknown }>(make: () => T, use: (synth: T, output: Out) => void, lasts = 1600) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const synth = make()
  use(synth, output)
  setTimeout(() => synth.dispose(), lasts)
}
const notes = (type: 'sine' | 'square' | 'triangle', line: Note[], volume: number) => play(() => new Tone.PolySynth(Tone.Synth, { oscillator: { type }, envelope: { attack: 0.003, decay: 0.09, sustain: 0.12, release: 0.12 }, volume }), (synth, output) => {
  synth.connect(output)
  const now = Tone.now()
  for (const [note, at, length] of line) synth.triggerAttackRelease(note, length, now + at)
})
/** From one note to another: up is a spring, down is a fall. */
const swoop = (from: string, to: string, length: number, volume: number, type: 'sine' | 'triangle' | 'square' = 'triangle', wait = 0) => play(() => new Tone.Synth({ oscillator: { type }, envelope: { attack: 0.004, decay: length, sustain: 0.05, release: 0.05 }, volume }), (synth, output) => {
  synth.connect(output)
  const now = Tone.now() + wait
  synth.triggerAttackRelease(from, length, now)
  synth.frequency.setValueAtTime(from, now)
  synth.frequency.exponentialRampToValueAtTime(to, now + length * 0.9)
}, 2000)
const puff = (length: number, volume: number, wait = 0, type: 'pink' | 'white' | 'brown' = 'pink') => play(() => new Tone.NoiseSynth({ noise: { type }, envelope: { attack: 0.002, decay: length, sustain: 0, release: 0.02 }, volume }), (noise, output) => {
  noise.connect(output)
  noise.triggerAttackRelease(length, Tone.now() + wait)
})
const clang = (note: string, volume: number, wait = 0) => play(() => new Tone.MetalSynth({ envelope: { attack: 0.001, decay: 0.5, release: 0.1 }, harmonicity: 5.1, modulationIndex: 24, resonance: 3200, octaves: 1.2, volume }), (synth, output) => {
  synth.connect(output)
  synth.triggerAttackRelease(note, 0.4, Tone.now() + wait)
})

/** Every link of a chain sounds a little higher than the one before. */
const LINKS = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6'] as const
export const stepSfx = {
  ...Object.fromEntries(LINKS.map((note, i) => [`step.link${i + 1}`, () => notes('square', [[note, 0, 0.07]], -20)])),
  'step.walk': () => puff(0.035, -34, 0, 'brown'),
  'step.put': () => notes('triangle', [['E5', 0, 0.04], ['A4', 0.05, 0.07]], -14),
  'step.off': () => notes('triangle', [['A4', 0, 0.04], ['E4', 0.05, 0.07]], -14),
  'step.no': () => notes('square', [['C3', 0, 0.09]], -20),
  'step.torch': () => notes('sine', [['B5', 0, 0.03], ['F#6', 0.04, 0.12]], -14),
  'step.marbles': () => notes('triangle', [0, 0.06, 0.1, 0.17, 0.22, 0.3].map((at, i): Note => [['E6', 'C6', 'F6', 'D6', 'G6', 'B5'][i]!, at, 0.03]), -16),
  'step.board': () => puff(0.42, -18, 0, 'brown'),
  'step.slide': () => swoop('G5', 'C5', 0.35, -20, 'sine'),
  'step.paint': () => {
    swoop('C5', 'G4', 0.34, -18, 'sine')
    clang('A3', -24, 0.37)
    puff(0.25, -12, 0.38)
  },
  'step.spring': () => swoop('G2', 'C5', 0.4, -12, 'triangle', 0.15),
  'step.iron': () => {
    swoop('C6', 'C4', 0.42, -20, 'sine')
    clang('D3', -14, 0.44)
    swoop('A2', 'D2', 0.3, -4, 'triangle', 0.44)
  },
  'step.knob': () => {
    puff(0.5, -18, 0.2, 'white')
    swoop('E5', 'B5', 0.45, -16, 'square', 0.34)
  },
  'step.honey': () => swoop('D3', 'A2', 0.3, -12, 'sine'),
  'step.duck': () => {
    swoop('G5', 'D6', 0.1, -13, 'square')
    swoop('D6', 'F5', 0.16, -13, 'square', 0.13)
  },
  'step.fly': () => swoop('C5', 'G3', 0.8, -18, 'sine'),
  'step.crash': () => {
    swoop('D3', 'C2', 0.2, -3)
    puff(0.18, -13)
  },
  'step.tumble': () => {
    for (let i = 0; i < 3; i++) swoop(['G3', 'E3', 'C3'][i]!, ['D3', 'B2', 'G2'][i]!, 0.09, -7, 'triangle', i * 0.11)
  },
  'step.chute': () => swoop('A4', 'A2', 0.7, -14, 'sine'),
  'step.bowl': () => {
    swoop('A3', 'C2', 0.2, -3)
    notes('square', [['G5', 0.02, 0.04], ['C6', 0.07, 0.04], ['E5', 0.11, 0.05]], -20)
  },
  'step.grab': () => notes('triangle', [['G5', 0, 0.05], ['C6', 0.06, 0.05], ['E6', 0.12, 0.12]], -14),
  'step.help': () => notes('triangle', [['C5', 0, 0.06], ['G5', 0.08, 0.1]], -14),
  'step.out': () => notes('square', [['E4', 0, 0.14], ['Eb4', 0.18, 0.14], ['D4', 0.36, 0.14], ['Db4', 0.54, 0.5]], -17),
  'step.home': () => notes('triangle', [['C5', 0, 0.07], ['E5', 0.08, 0.07], ['G5', 0.16, 0.16]], -13),
  'step.late': () => notes('square', [['F4', 0, 0.22], ['F4', 0.34, 0.5]], -16),
  'step.look': () => notes('sine', [['A5', 0, 0.05], ['C6', 0.1, 0.08]], -18),
  'step.found': () => notes('triangle', [['C6', 0, 0.05], ['G6', 0.07, 0.14]], -13),
  'step.pop': () => swoop('C4', 'C5', 0.07, -16),
  'step.chain': () => notes('square', [['C5', 0, 0.08], ['E5', 0.09, 0.08], ['G5', 0.18, 0.08], ['C6', 0.27, 0.3]], -15)
}

/** Somebody on tiptoe */
export const createStepSong = () => stepSong({
  bpm: 108, tone: 'triangle', volume: -7,
  lead: `
    A4 - - C5 - - E5 - - - D#5 - E5 - - -
    A4 - - C5 - - E5 - - - F5 - E5 - - -
    D5 - - F5 - - A5 - - - G#5 - A5 - - -
    E5 - D#5 - E5 - C5 - A4 - - - - - - -
    A4 - - C5 - - E5 - - - D#5 - E5 - - -
    G5 - - E5 - - C5 - - - B4 - C5 - - -
    D5 - - B4 - - G#4 - - - A4 - B4 - - -
    A4 - E4 - A4 - - - - - A5 - - - - -`,
  bass: `
    A2 - - - E3 - - - A2 - - - E3 - - -
    A2 - - - E3 - - - A2 - - - E3 - - -
    D3 - - - A2 - - - D3 - - - A2 - - -
    A2 - - - E3 - - - A2 - - - E2 - - -
    A2 - - - E3 - - - A2 - - - E3 - - -
    C3 - - - G2 - - - C3 - - - G2 - - -
    E3 - - - B2 - - - E2 - - - G#2 - - -
    A2 - - - E2 - - - A2 - - - - - - -`,
  drums: 'k - - h - - h - k - - h s - - -'
})
