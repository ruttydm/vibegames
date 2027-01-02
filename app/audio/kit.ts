import { getAudioEngine, Tone } from './engine'

export type Wave = 'sine' | 'square' | 'triangle' | 'sawtooth'
export type NoteLine = [note: string, at: number, length: number][]
type Disposable = { dispose: () => unknown }
type TransportPart = Disposable & { start: (time?: number) => unknown; stop: () => unknown }

/** Master output when the audio engine is ready, or undefined. */
export function audioOut(): Tone.InputNode | undefined {
  const engine = getAudioEngine(), out = engine.getMasterOutput()
  return out && engine.isInitialized() ? out : undefined
}

/** Play a short line of notes on a temporary synth, then dispose it. */
export function playNotes(
  type: Wave,
  line: NoteLine,
  volume: number,
  options: { attack?: number; decay?: number; sustain?: number; release?: number; life?: number; mono?: boolean } = {}
) {
  const out = audioOut()
  if (!out) return
  const { attack = 0.005, decay = 0.12, sustain = 0.2, release = 0.25, life = 3500, mono = false } = options
  const opts = { oscillator: { type }, envelope: { attack, decay, sustain, release }, volume }
  const synth = (mono ? new Tone.Synth(opts) : new Tone.PolySynth(Tone.Synth, opts)).connect(out)
  const now = Tone.now()
  for (const [note, at, length] of line) synth.triggerAttackRelease(note, length, now + at)
  setTimeout(() => synth.dispose(), life)
}

/** Short sounds with per-name cooldowns, so crowds don't turn into noise. */
export function cooldownPlayer(lead = 0) {
  const last: Record<string, number> = {}
  return function play(name: string, pause: number, life: number, make: (out: Tone.InputNode, now: number) => Disposable[]) {
    const out = audioOut(), at = Date.now()
    if (!out || at - (last[name] ?? 0) < pause) return
    last[name] = at
    try {
      const parts = make(out, Tone.now() + lead)
      setTimeout(() => parts.forEach(part => part.dispose()), life)
    } catch {
      last[name] = 0
    }
  }
}

/** A song driven by Tone.getTransport() with clean start, stop and disposal. */
export function transportSong(bpm: number, build: (out: Tone.InputNode) => { parts: TransportPart[]; synths: Disposable[] }) {
  const out = getAudioEngine().getMasterOutput()
  let parts: TransportPart[] = [], synths: Disposable[] = [], on = false
  function start() {
    if (on || !out) return
    on = true
    const clock = Tone.getTransport()
    clock.stop()
    clock.position = 0
    clock.bpm.value = bpm
    ;({ parts, synths } = build(out))
    for (const part of parts) part.start(0)
    setTimeout(() => {
      if (on) clock.start()
    }, 100)
  }
  function stop() {
    if (!on) return
    on = false
    Tone.getTransport().stop()
    Tone.getTransport().position = 0
    for (const part of parts) part.stop()
    for (const thing of [...parts, ...synths]) thing.dispose()
    parts = []
    synths = []
  }
  return { start, stop, dispose: stop }
}
