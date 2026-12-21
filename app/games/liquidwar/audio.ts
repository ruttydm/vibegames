import { Tone, getAudioEngine } from '~/audio/engine'
import { stepSong } from '~/audio/steps'

/** A drop falling into deep water: an army is gone. */
export function playGulp(): void {
  const engine = getAudioEngine()
  const output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const synth = new Tone.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.005, decay: 0.3, sustain: 0, release: 0.05 }, volume: -4 }).connect(output)
  const now = Tone.now()
  synth.triggerAttackRelease('C5', 0.3, now)
  synth.frequency.exponentialRampTo('C2', 0.18, now)
  synth.frequency.exponentialRampTo('G3', 0.1, now + 0.19)
  setTimeout(() => synth.dispose(), 600)
}

export const createLiquidWarSong = () => stepSong({
  bpm: 112,
  tone: 'triangle',
  volume: 1,
  lead: `
    D4 - F4 - A4 - F4 - D5 - - A4 - - F4 -
    C4 - E4 - G4 - E4 - C5 - - G4 - - E4 -
    A#3 - D4 - F4 - D4 - A#4 - - F4 - - D4 -
    A3 - C#4 - E4 - G4 - A4 - G4 - E4 - C#4 -`,
  bass: `
    D2 - - D2 - - D2 - D2 - - D2 - - A2 -
    C2 - - C2 - - C2 - C2 - - C2 - - G2 -
    A#1 - - A#1 - - A#1 - A#1 - - A#1 - - F2 -
    A1 - - A1 - - A1 - A1 - - A1 - - E2 -`,
  drums: 'k - h - s - h k - k h - s - h h'
})
