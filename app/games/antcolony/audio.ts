import { Tone, getAudioEngine } from '~/audio/engine'
export function createColonySong() {
  const synth = new Tone.Synth({
    oscillator: { type: 'sine' },
    volume: -23,
    envelope: { attack: 0.03, decay: 0.32, sustain: 0.05, release: 1 }
  })
  const output = getAudioEngine().getMasterOutput()
  if (output) synth.connect(output)
  let step = 0,
    timer: ReturnType<typeof setInterval> | undefined
  const notes = ['D4', 'A4', 'E5', '', 'F4', 'C5', '', 'A4', 'G4', '', 'D5', 'A5', '', 'E5', 'C5', '']
  function stop() {
    clearInterval(timer)
    timer = undefined
    synth.triggerRelease()
  }
  return {
    start() {
      if (!timer)
        timer = setInterval(() => {
          const note = notes[step++ % notes.length]
          if (note) synth.triggerAttackRelease(note, 0.28)
          if (step % 12 === 0) synth.triggerAttackRelease('A6', 0.05, Tone.now() + 0.22, 0.22)
        }, 480)
    },
    stop,
    dispose() {
      stop()
      synth.dispose()
    }
  }
}
