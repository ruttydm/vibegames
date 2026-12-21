// Midnight Fever • F# minor disco, 116 BPM, eight bars. MIDI pitches, 16 steps per bar.
const roots = [42, 38, 45, 40, 42, 38, 47, 37]
const chords = [
  [57, 61, 64, 68],
  [54, 57, 61, 64],
  [56, 59, 61, 64],
  [56, 59, 62, 66],
  [57, 61, 64, 68],
  [57, 61, 64, 66],
  [57, 62, 66, 69],
  [56, 59, 65, 68],
]
const hook = [
  [73, 0, 0, 76, 0, 73, 71, 0, 69, 0, 0, 68, 0, 66, 0, 0],
  [0, 0, 69, 0, 73, 0, 0, 76, 0, 0, 78, 0, 76, 0, 0, 0],
  [76, 0, 0, 73, 0, 71, 69, 0, 0, 0, 73, 0, 71, 0, 0, 0],
  [68, 0, 0, 71, 0, 0, 76, 0, 0, 0, 74, 0, 73, 0, 71, 0],
  [73, 0, 0, 76, 0, 73, 71, 0, 69, 0, 0, 68, 0, 66, 0, 0],
  [0, 0, 69, 0, 73, 0, 0, 76, 0, 0, 78, 0, 81, 0, 0, 0],
  [81, 0, 0, 78, 0, 76, 74, 0, 0, 0, 78, 0, 76, 0, 74, 0],
  [73, 0, 0, 68, 0, 71, 0, 0, 0, 0, 65, 0, 68, 0, 71, 0],
]
export type Cue = 'lobby' | 'play' | 'vote' | 'reveal' | 'final' | 'count' | 'cheers' | 'quiet'
export function createScore() {
  const ctx = new AudioContext()
  const bus = ctx.createGain()
  bus.gain.value = 0.5
  bus.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.2), ctx.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  let cue: Cue = 'lobby'
  let next = ctx.currentTime,
    step = 0
  const unit = 60 / 116 / 4
  function envelope(at: number, volume: number, length: number) {
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    gain.connect(bus)
    return gain
  }
  function note(at: number, key: number, length: number, volume: number, wave: OscillatorType = 'triangle') {
    const osc = ctx.createOscillator()
    osc.type = wave
    osc.frequency.value = 440 * 2 ** ((key - 69) / 12)
    osc.connect(envelope(at, volume, length))
    osc.start(at)
    osc.stop(at + length)
  }
  function drum(at: number, snare: boolean) {
    const source = ctx.createBufferSource()
    source.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = snare ? 1400 : 7400
    source.connect(filter).connect(envelope(at, snare ? 0.17 : 0.09, snare ? 0.18 : 0.08))
    source.start(at)
  }
  function schedule() {
    if (next < ctx.currentTime) next = ctx.currentTime
    while (next < ctx.currentTime + 0.12) {
      const bar = Math.floor(step / 16) % 8,
        i = step % 16
      const time = next + (i % 2 ? 0.012 : 0)
      step++
      next += unit
      if (cue === 'quiet' || cue === 'count') continue
      const full = ['lobby', 'final', 'cheers'].includes(cue)
      if (i % 4 === 0) {
        const kick = ctx.createOscillator()
        kick.frequency.setValueAtTime(158, time)
        kick.frequency.exponentialRampToValueAtTime(43, time + 0.1)
        kick.connect(envelope(time, 0.44, 0.32))
        kick.start(time)
        kick.stop(time + 0.32)
      }
      if (i % 8 === 4) drum(time, true)
      if (i % 4 === 2 || (cue === 'vote' && i % 2)) drum(time, false)
      if ([0, 3, 6, 8, 10, 14].includes(i))
        note(time, roots[bar]! + (i === 3 || i === 10 ? 12 : i === 14 ? 7 : 0), 0.32, 0.26)
      if ([2, 7, 10, 13].includes(i))
        chords[bar]!.forEach((key, k) => note(time + k * 0.006, key, 0.32, 0.058))
      const pitch = hook[bar]![i]
      if (pitch && full) {
        note(time, pitch, 0.48, 0.12)
        note(time + unit * 3, pitch, 0.35, 0.035, 'sine')
      }
      if (cue === 'vote' && i % 2 === 0) note(time, chords[bar]![(i / 2) % 4]! + 12, 0.16, 0.08, 'sine')
    }
  }
  const timer = setInterval(schedule, 35)
  const resume = () => ctx.resume().catch(() => {})
  void resume()
  return {
    resume,
    cue(value: Cue) {
      if (cue === value) return
      cue = value
      if (value === 'quiet' || value === 'count') return
      if (value === 'cheers' || value === 'final') step = 0
      const notes =
        value === 'reveal'
          ? [66, 73, 78, 81]
          : value === 'final' || value === 'cheers'
            ? [66, 69, 73, 76, 78, 81, 85, 90]
            : [73, 76]
      notes.forEach((key, i) => note(ctx.currentTime + i * 0.085, key, 0.62, 0.16))
    },
    bell(last: boolean) {
      note(ctx.currentTime, last ? 85 : 73, 0.38, 0.2, 'sine')
    },
    stop() {
      clearInterval(timer)
      void ctx.close()
    },
  }
}
