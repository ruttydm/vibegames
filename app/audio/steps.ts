import { Tone, getAudioEngine } from './engine'

export interface Steps {
  /** Beats per minute; every step is a sixteenth */
  bpm: number
  /** Space-separated notes. "-" is a rest. The lines may differ in length. */
  lead: string
  bass: string
  /** k kick, s snare, h hat */
  drums: string
  tone?: 'square' | 'triangle' | 'sawtooth' | 'sine'
  volume?: number
}

/** A small loop from three lines of text. */
export function stepSong({ bpm, lead, bass, drums, tone = 'square', volume = 0 }: Steps) {
  const output = getAudioEngine().getMasterOutput()
  if (!output) return { start() {}, stop() {}, dispose() {} }
  const lines = [lead, bass, drums].map(line => line.trim().split(/\s+/)) as [string[], string[], string[]]
  const high = new Tone.Synth({ oscillator: { type: tone }, envelope: { attack: 0.01, decay: 0.12, sustain: 0.2, release: 0.12 }, volume: volume - 16 }).connect(output)
  const low = new Tone.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.01, decay: 0.16, sustain: 0.35, release: 0.1 }, volume: volume - 9 }).connect(output)
  const kick = new Tone.MembraneSynth({ pitchDecay: 0.04, octaves: 4, envelope: { attack: 0.001, decay: 0.2, sustain: 0, release: 0.1 }, volume: volume - 11 }).connect(output)
  const noise = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.07, sustain: 0, release: 0.02 }, volume: volume - 22 }).connect(output)
  let step = 0
  const loop = new Tone.Loop((time) => {
    const [a, b, c] = lines.map(line => line[step % line.length]!)
    if (a !== '-') high.triggerAttackRelease(a!, '16n', time)
    if (b !== '-') low.triggerAttackRelease(b!, '8n', time)
    if (c === 'k') kick.triggerAttackRelease('C1', '16n', time)
    else if (c !== '-') noise.triggerAttackRelease(c === 's' ? '16n' : '64n', time)
    step++
  }, '16n')
  return {
    start() {
      Tone.getTransport().bpm.value = bpm
      loop.start(0)
      Tone.getTransport().start()
    },
    stop() {
      Tone.getTransport().stop()
      Tone.getTransport().position = 0
      loop.stop()
    },
    dispose() {
      for (const part of [loop, high, low, kick, noise]) part.dispose()
    }
  }
}
