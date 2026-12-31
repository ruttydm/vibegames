import { Tone, getAudioEngine } from '~/audio/engine'
import { stepSong } from '~/audio/steps'

function notes(type: 'sine' | 'square' | 'triangle' | 'sawtooth', line: [note: string, at: number, length: number][], volume: number) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const synth = new Tone.Synth({ oscillator: { type }, envelope: { attack: 0.005, decay: 0.15, sustain: 0.25, release: 0.3 }, volume }).connect(output)
  const now = Tone.now()
  for (const [note, at, length] of line) synth.triggerAttackRelease(note, length, now + at)
  setTimeout(() => synth.dispose(), 3500)
}
function boom(volume = -6, at = 0) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const drum = new Tone.MembraneSynth({ pitchDecay: 0.09, octaves: 5, envelope: { attack: 0.001, decay: 0.45, sustain: 0, release: 0.2 }, volume }).connect(output)
  const smoke = new Tone.NoiseSynth({ noise: { type: 'brown' }, envelope: { attack: 0.002, decay: 0.4, sustain: 0, release: 0.1 }, volume: volume - 4 }).connect(output)
  const now = Tone.now() + at
  drum.triggerAttackRelease('A1', 0.3, now)
  smoke.triggerAttackRelease(0.4, now)
  setTimeout(() => {
    drum.dispose()
    smoke.dispose()
  }, 2500)
}

export const seaSfx = {
  'sea.card': () => notes('triangle', [['E5', 0, 0.04], ['A5', 0.05, 0.05]], -12),
  'sea.sail': () => notes('triangle', [['D4', 0, 0.1], ['A4', 0.12, 0.1], ['D5', 0.24, 0.2]], -10),
  'sea.raid': () => {
    boom(-6)
    boom(-10, 0.28)
  },
  'sea.win': () => notes('square', [['D5', 0, 0.08], ['F5', 0.1, 0.08], ['A5', 0.2, 0.22]], -16),
  'sea.bell': () => notes('sine', [['A4', 0, 0.7], ['E5', 0.01, 0.5], ['A4', 0.8, 0.9]], -6),
  'sea.pearl': () => notes('sine', [['A5', 0, 0.12], ['C#6', 0.1, 0.12], ['E6', 0.2, 0.12], ['A6', 0.3, 0.3]], -14),
  'sea.rocket': () => boom(-9)
}

/** What shall we do with the drunken sailor, a traditional shanty. */
export const createSeaSong = () => stepSong({
  bpm: 106,
  volume: -3,
  lead: `
    A4 - A4 A4 A4 - A4 A4 A4 - D4 - F4 - A4 -
    G4 - G4 G4 G4 - G4 G4 G4 - C4 - E4 - G4 -
    A4 - A4 A4 A4 - A4 A4 A4 - B4 - C5 - D5 -
    C5 - A4 - G4 - E4 - D4 - - - D4 - - -
    A4 - - - A4 - - - A4 - D4 - F4 - A4 -
    G4 - - - G4 - - - G4 - C4 - E4 - G4 -
    A4 - - - A4 - - - A4 - B4 - C5 - D5 -
    C5 - A4 - G4 - E4 - D4 - - - D4 - - -`,
  bass: `
    D2 - - - A2 - - - D2 - - - A2 - - -
    C2 - - - G2 - - - C2 - - - G2 - - -
    D2 - - - A2 - - - D2 - - - A2 - - -
    C2 - - - G2 - - - D2 - - - D2 - - -`,
  drums: 'k - h - s - h - k - h h s - h -'
})

/** Auld lang syne, for the last bell. */
export const createSyneSong = () => stepSong({
  bpm: 88,
  tone: 'triangle',
  volume: 5,
  lead: `
    C4 - - - F4 - - - - - F4 - F4 - - - A4 - - - G4 - - - - - F4 - G4 - - - A4 - - -
    F4 - - - - - F4 - A4 - - - C5 - - - D5 - - - - - - - - - - - D5 - - -
    C5 - - - - - A4 - A4 - - - F4 - - - G4 - - - - - F4 - G4 - - - A4 - - -
    F4 - - - - - D4 - D4 - - - C4 - - - F4 - - - - - - - - - - - D5 - - -
    C5 - - - - - A4 - A4 - - - F4 - - - G4 - - - - - F4 - G4 - - - D5 - - -
    C5 - - - - - A4 - A4 - - - C5 - - - D5 - - - - - - - - - - - D5 - - -
    C5 - - - - - A4 - A4 - - - F4 - - - G4 - - - - - F4 - G4 - - - A4 - - -
    F4 - - - - - D4 - D4 - - - C4 - - - F4 - - - - - - - - - - -`,
  bass: `
    - - - - F2 - - - - - - - F2 - - - - - - - C2 - - - - - - - C2 - - - - - - -
    F2 - - - - - - - F2 - - - - - - - A#1 - - - - - - - A#1 - - - - - - -
    F2 - - - - - - - F2 - - - - - - - C2 - - - - - - - C2 - - - - - - -
    D2 - - - - - - - A#1 - - - C2 - - - F2 - - - - - - - F2 - - - - - - -
    F2 - - - - - - - F2 - - - - - - - C2 - - - - - - - C2 - - - - - - -
    F2 - - - - - - - F2 - - - - - - - A#1 - - - - - - - A#1 - - - - - - -
    F2 - - - - - - - F2 - - - - - - - C2 - - - - - - - C2 - - - - - - -
    D2 - - - - - - - A#1 - - - C2 - - - F2 - - - - - - - - - - -`,
  drums: '-'
})
