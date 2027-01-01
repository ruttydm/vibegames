import { Tone, getAudioEngine } from '~/audio/engine'
import { stepSong } from '~/audio/steps'

const output = () => {
  const engine = getAudioEngine()
  return engine.isInitialized() ? engine.getMasterOutput() : undefined
}
function notes(type: 'sine' | 'square' | 'triangle', line: [note: string, at: number, length: number][], volume: number) {
  const out = output()
  if (!out) return
  const synth = new Tone.PolySynth(Tone.Synth, { oscillator: { type }, envelope: { attack: 0.004, decay: 0.1, sustain: 0.2, release: 0.15 }, volume }).connect(out), now = Tone.now()
  for (const [note, at, length] of line) synth.triggerAttackRelease(note, length, now + at)
  setTimeout(() => synth.dispose(), 2500)
}
/** From one note to another: squelches, whistles and things that fall */
function glide(type: 'sine' | 'triangle' | 'sawtooth', from: string, to: string, length: number, volume: number, after = 0) {
  const out = output()
  if (!out) return
  const synth = new Tone.Synth({ oscillator: { type }, envelope: { attack: 0.01, decay: 0.05, sustain: 0.7, release: 0.06 }, volume }).connect(out), now = Tone.now() + after
  synth.triggerAttackRelease(from, length, now)
  synth.frequency.exponentialRampToValueAtTime(Tone.Frequency(to).toFrequency(), now + length)
  setTimeout(() => synth.dispose(), (after + length) * 1000 + 600)
}
function hiss(type: 'white' | 'brown' | 'pink', length: number, volume: number, after = 0) {
  const out = output()
  if (!out) return
  const noise = new Tone.NoiseSynth({ noise: { type }, envelope: { attack: 0.01, decay: length, sustain: 0, release: 0.05 }, volume }).connect(out)
  noise.triggerAttackRelease(length, Tone.now() + after)
  setTimeout(() => noise.dispose(), (after + length) * 1000 + 600)
}
function tock(note: string, volume: number, after = 0) {
  const out = output()
  if (!out) return
  const wood = new Tone.MembraneSynth({ pitchDecay: 0.012, octaves: 3, envelope: { attack: 0.001, decay: 0.09, sustain: 0, release: 0.03 }, volume }).connect(out)
  wood.triggerAttackRelease(note, 0.05, Tone.now() + after)
  setTimeout(() => wood.dispose(), after * 1000 + 800)
}

export const snailSfx = {
  'snail.crawl': () => glide('sine', 'C3', 'G3', 0.16, -12),
  'snail.slide': () => glide('sine', 'C3', 'C5', 0.34, -12),
  'snail.hop': () => {
    glide('sine', 'G3', 'G4', 0.14, -12)
    glide('sine', 'G4', 'C3', 0.18, -12, 0.15)
  },
  'snail.fence': () => {
    tock('E4', -8)
    tock('A3', -7, 0.07)
  },
  'snail.box': () => notes('square', [['C5', 0, 0.05], ['E5', 0.07, 0.05], ['G5', 0.14, 0.05], ['C6', 0.21, 0.2]], -20),
  'snail.fire': () => {
    hiss('white', 0.25, -18, 0.2)
    hiss('brown', 0.9, -8, 0.35)
  },
  'snail.shell': () => hiss('pink', 0.5, -20, 0.25),
  'snail.knock': () => {
    tock('C3', -3)
    glide('triangle', 'A4', 'D4', 0.3, -14, 0.04)
  },
  'snail.coffee': () => notes('square', [['G4', 0, 0.05], ['G4', 0.09, 0.05], ['D5', 0.18, 0.05], ['G5', 0.27, 0.18]], -20),
  'snail.mole': () => {
    hiss('brown', 0.14, -8)
    hiss('brown', 0.14, -8, 0.2)
  },
  'snail.gust': () => hiss('pink', 0.8, -16),
  'snail.rain': () => hiss('white', 1.6, -24),
  'snail.thrush': () => {
    glide('sine', 'E6', 'B5', 0.12, -18)
    glide('sine', 'G6', 'D6', 0.12, -18, 0.18)
    glide('sine', 'E6', 'E5', 0.5, -18, 0.4)
  },
  'snail.turn': () => notes('triangle', [['E5', 0, 0.06], ['A5', 0.09, 0.14]], -14)
}

// A racing tune, at the speed of the racers
const TUNE = `
    C5 - - E5 - - G5 - A5 - G5 - E5 - - -
    F5 - - A5 - - G5 - E5 - C5 - D5 - - -
    C5 - - E5 - - G5 - A5 - C6 - A5 - - -
    G5 - F5 - E5 - D5 - C5 - - - - - - -`
const BASS = `
    C2 - - C3 - - G2 - C2 - - C3 - - G2 -
    F2 - - F3 - - C3 - G2 - - G3 - - D3 -
    C2 - - C3 - - G2 - A2 - - A3 - - E3 -
    G2 - - G3 - - D3 - C2 - - G2 - - C2 -`
export const createSnailSong = () => stepSong({ bpm: 84, tone: 'triangle', volume: -1, lead: TUNE, bass: BASS, drums: 'k - h - s - h k - k h - s - h -' })
/** Somebody is nearly there. */
export const createSnailSprint = () => stepSong({ bpm: 128, tone: 'square', volume: -4, lead: TUNE, bass: BASS, drums: 'k h h h s h h k h k h h s h s h' })
