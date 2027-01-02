import { Tone, getAudioEngine } from '~/audio/engine'
import { stepSong } from '~/audio/steps'

type Note = [note: string, at: number, length: number]
function notes(type: 'sine' | 'square' | 'triangle' | 'sawtooth', line: Note[], volume: number) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const synth = new Tone.PolySynth(Tone.Synth, { oscillator: { type }, envelope: { attack: 0.003, decay: 0.09, sustain: 0.12, release: 0.12 }, volume }).connect(output), now = Tone.now()
  for (const [note, at, length] of line) synth.triggerAttackRelease(note, length, now + at)
  setTimeout(() => synth.dispose(), 2600)
}
function thud(from: string, to: string, length: number, volume: number) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const synth = new Tone.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.002, decay: length, sustain: 0, release: 0.03 }, volume }).connect(output)
  synth.triggerAttackRelease(from, length)
  synth.frequency.rampTo(to, length * 0.8)
  setTimeout(() => synth.dispose(), 1400)
}
function hiss(length: number, volume: number, type: 'white' | 'pink' | 'brown' = 'pink') {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const noise = new Tone.NoiseSynth({ noise: { type }, envelope: { attack: 0.002, decay: length, sustain: 0, release: 0.02 }, volume }).connect(output)
  noise.triggerAttackRelease(length)
  setTimeout(() => noise.dispose(), length * 1000 + 900)
}

export const sueSfx = {
  'sue.pick': () => notes('triangle', [['E5', 0, 0.05]], -14),
  'sue.place': () => {
    thud('A3', 'A2', 0.16, -6)
    notes('triangle', [['C5', 0.06, 0.06], ['G5', 0.13, 0.12]], -12)
  },
  'sue.squash': () => {
    thud('E4', 'E2', 0.12, -6)
    hiss(0.08, -18)
  },
  'sue.price': () => notes('square', [['G5', 0, 0.04], ['D5', 0.06, 0.08]], -20),
  /** Somebody walks over to you, or away from you */
  'sue.join': () => notes('triangle', [['G5', 0, 0.05], ['C6', 0.07, 0.1]], -13),
  'sue.leave': () => notes('triangle', [['E4', 0, 0.07], ['B3', 0.09, 0.14]], -13),
  'sue.cash': () => notes('square', [['B5', 0, 0.05], ['E6', 0.07, 0.22]], -19),
  'sue.news': () => notes('square', [['D5', 0, 0.04], ['D5', 0.08, 0.04], ['D5', 0.16, 0.08]], -23),
  'sue.stamp': () => thud('D3', 'D2', 0.14, -3),
  'sue.bell': () => notes('sine', [['G5', 0, 0.3], ['E5', 0.32, 0.5]], -9),
  'sue.reveal': () => notes('triangle', [['C5', 0, 0.07], ['E5', 0.1, 0.07], ['G5', 0.2, 0.18]], -11),
  'sue.signed': () => notes('square', [['C5', 0, 0.08], ['E5', 0.1, 0.08], ['G5', 0.2, 0.08], ['C6', 0.3, 0.3]], -18),
  'sue.door': () => {
    thud('G2', 'C3', 0.3, -7)
    hiss(0.25, -24)
  },
  'sue.step': () => hiss(0.03, -30, 'brown'),
  'sue.run': () => thud('C3', 'G2', 0.05, -14),
  'sue.copy': () => notes('triangle', [['A5', 0, 0.05], ['C6', 0.07, 0.05], ['E6', 0.14, 0.16]], -10),
  'sue.alarm': () => notes('sawtooth', [['A5', 0, 0.14], ['E5', 0.17, 0.14], ['A5', 0.34, 0.14], ['E5', 0.51, 0.2]], -19),
  'sue.loot': () => notes('square', [['E4', 0, 0.06], ['A4', 0.08, 0.06], ['C5', 0.16, 0.06], ['E5', 0.24, 0.24]], -18),
  'sue.caught': () => {
    thud('C3', 'C2', 0.3, -3)
    notes('square', [['F4', 0.1, 0.12], ['E4', 0.25, 0.12], ['D#4', 0.4, 0.3]], -18)
  },
  'sue.proof': () => notes('triangle', [['D5', 0, 0.06], ['F5', 0.08, 0.06], ['A5', 0.16, 0.2]], -11),
  'sue.robots': () => notes('square', [['C3', 0, 0.1], ['C3', 0.16, 0.1], ['G3', 0.32, 0.1], ['C3', 0.48, 0.16]], -14),
  'sue.gavel': () => {
    thud('A2', 'E2', 0.16, 0)
    setTimeout(thud, 190, 'A2', 'E2', 0.2, 0)
  },
  'sue.folder': () => hiss(0.16, -20, 'white'),
  'sue.launch': () => hiss(3.2, -12, 'brown')
}

/** Office jazz from a very small orchestra that is up to something */
export const createSueSong = () => stepSong({
  bpm: 112, tone: 'triangle', volume: -7,
  lead: `
    D5 - - A4 - - C5 - A4 - - - G4 - G#4 -
    A4 - - - - - D4 - F4 - G4 - - - - -
    D5 - - A4 - - C5 - D5 - - - F5 - D5 -
    C5 - A4 - G4 - A4 - - - - - - - - -
    Bb4 - - F4 - - Bb4 - D5 - - - C5 - Bb4 -
    A4 - - - F4 - - - D4 - - - - - - -
    G4 - Bb4 - D5 - - G4 C#5 - E5 - - - A4 -
    D5 - - - - - - - - - A4 - D5 - - -`,
  bass: `
    D2 - - - A2 - - - C3 - - - A2 - - -
    D2 - - - A2 - - - F2 - - - E2 - - -
    D2 - - - A2 - - - C3 - - - A2 - - -
    F2 - - - C3 - - - A2 - - - A2 - - -
    Bb2 - - - F2 - - - Bb2 - - - D3 - - -
    D2 - - - A2 - - - D3 - - - C3 - - -
    G2 - - - D3 - - - A2 - - - C#3 - - -
    D2 - - - A2 - - - D2 - - - A2 - - -`,
  drums: 'k - h h s - h - k - h - s - h h'
})
