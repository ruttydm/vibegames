import { Tone, getAudioEngine } from '~/audio/engine'
import { stepSong } from '~/audio/steps'

function tone(type: 'sine' | 'square' | 'sawtooth', notes: [note: string, at: number, length: number][], volume: number, slideTo?: string) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const synth = new Tone.Synth({ oscillator: { type }, envelope: { attack: 0.01, decay: 0.2, sustain: 0.25, release: 0.12 }, volume }).connect(output)
  const now = Tone.now()
  for (const [note, at, length] of notes) synth.triggerAttackRelease(note, length, now + at)
  if (slideTo) synth.frequency.exponentialRampTo(slideTo, notes[0]![2], now)
  setTimeout(() => synth.dispose(), 1500)
}

export const playTouchdown = () => tone('sine', [['E4', 0, 0.12], ['B4', 0.12, 0.14], ['E5', 0.27, 0.26]], -8)
export const playAlarm = () => tone('sine', [['A5', 0, 0.07]], -14)
export const playShot = () => tone('square', [['G#4', 0, 0.1]], -18, 'C3')
export const playThud = () => tone('sawtooth', [['C2', 0, 0.35]], -8, 'C1')

/** The rocket motor: a low rumble that follows the throttle. Goes through the master volume, so mute works. */
export function createMotor() {
  const output = getAudioEngine().getMasterOutput()
  if (!output) return null
  const gain = new Tone.Gain(0).connect(output)
  const filter = new Tone.Filter(200, 'lowpass').connect(gain)
  const noise = new Tone.Noise('brown').connect(filter).start()
  return {
    set(power: number) {
      gain.gain.rampTo(power > 0.01 ? 0.25 + power * 0.65 : 0, 0.06)
      filter.frequency.rampTo(180 + power * 520, 0.08)
    },
    dispose() {
      for (const part of [noise, filter, gain]) part.dispose()
    }
  }
}

export const createLunarSong = () => stepSong({
  bpm: 84,
  tone: 'sine',
  volume: -2,
  lead: `
    E4 - - B4 - - G4 - - - F#4 - - - - -
    D4 - - A4 - - F#4 - - - E4 - - - - -
    C4 - - G4 - - E4 - - - D4 - - - - -
    B3 - - F#4 - - D#4 - - - B4 - - - - -`,
  bass: `
    E2 - - - - - - - E2 - - - - - B2 -
    D2 - - - - - - - D2 - - - - - A2 -
    C2 - - - - - - - C2 - - - - - G2 -
    B1 - - - - - - - B1 - - - - - F#2 -`,
  drums: '- - - - h - - - - - - - h - h -'
})
