/**
 * Downward expander for shouted moves. Track the room over roughly two
 * seconds of 32 ms mic buffers. Leave louder bursts alone and attenuate
 * quieter speech between them so Vosk can hear word boundaries. Return
 * whether a recognition from this buffer should be considered for play.
 */
export function commandExpander() {
  const levels: number[] = []
  let gain = 1
  return (samples: Float32Array, rms: number) => {
    const floor = levels.length < 16 ? 0 : levels.slice().sort((a, b) => a - b)[Math.floor(levels.length * 0.65)]!
    levels.push(rms)
    if (levels.length > 60) levels.shift()

    // Open immediately for a shout, close slowly over trailing consonants.
    const target = floor ? Math.min(1, (rms / (1.7 * floor)) ** 3) : 1
    const next = Math.max(target, gain * 0.62)
    if (gain !== 1 || next !== 1) {
      const step = (next - gain) / samples.length
      for (let i = 0; i < samples.length; i++) samples[i] = samples[i]! * (gain + step * i)
    }
    gain = next

    // Two people talking continuously can produce very convincing guesses.
    // Compare three 640 ms windows of the original audio. A shout or a gap
    // should give at least a 3 dB change in power. Don't gate the first move
    // while the history fills up.
    if (levels.length < 60) return true
    const power = [0, 0, 0]
    for (let i = 0; i < levels.length; i++) {
      const window = Math.floor(i / 20)
      power[window] = power[window]! + levels[i]! ** 2
    }
    return Math.max(...power) > 2 * Math.min(...power)
  }
}
