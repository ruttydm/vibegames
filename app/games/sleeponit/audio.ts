import { Tone, getAudioEngine } from '~/audio/engine'

type Wave = 'sine' | 'square' | 'triangle'
function notes(type: Wave, line: [note: string, at: number, length: number][], volume: number, slide?: string) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const now = Tone.now(), synth = new Tone.Synth({ oscillator: { type }, envelope: { attack: 0.004, decay: 0.12, sustain: 0.2, release: 0.08 }, volume }).connect(output)
  for (const [note, at, length] of line) synth.triggerAttackRelease(note, length, now + at)
  if (slide) synth.frequency.rampTo(slide, line[0]![2], now + 0.01)
  setTimeout(() => synth.dispose(), 2500)
}

export const sleepSfx = {
  'sleep.step': () => notes('triangle', [['E4', 0, 0.03]], -18),
  'sleep.push': () => notes('triangle', [['A2', 0, 0.12]], -8, 'D2'),
  'sleep.nope': () => notes('square', [['C3', 0, 0.05], ['B2', 0.07, 0.07]], -20),
  'sleep.hold': () => notes('triangle', [['C4', 0, 0.03], ['C3', 0.05, 0.05]], -12),
  'sleep.down': () => notes('sine', [['G4', 0, 0.5]], -10, 'G3'),
  'sleep.tilt': () => notes('triangle', [['C3', 0, 0.35]], -7, 'G2'),
  'sleep.fall': () => notes('sine', [['C6', 0, 0.3]], -14, 'C4'),
  'sleep.set': () => notes('square', [['C6', 0, 0.02], ['G5', 0.09, 0.02], ['C6', 0.18, 0.02]], -22),
  'sleep.ring': () => notes('square', [0, 1, 2, 3, 4, 5].map(i => [i % 2 ? 'E6' : 'C6', i * 0.08, 0.05]), -20),
  'sleep.secret': () => notes('triangle', [['G5', 0, 0.06], ['B5', 0.08, 0.06], ['E6', 0.16, 0.2]], -12),
  'sleep.won': () => notes('triangle', [['C5', 0, 0.1], ['E5', 0.12, 0.1], ['G5', 0.24, 0.1], ['C6', 0.36, 0.35]], -9)
}
