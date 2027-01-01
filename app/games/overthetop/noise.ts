import { getAudioEngine, Tone } from '~/audio/engine'

/** What sounds are made of. Everything is made on the spot: no recordings. */
export type Made = { dispose: () => unknown }[]
type Out = Tone.InputNode
/** The open air: everything loud comes back from the hills. Shared by the guns and the band, and it stays until the page is gone. */
let air: { room: Tone.Reverb; loud: Tone.Compressor; to: Out } | undefined
export function open(to: Out) {
  if (air?.to !== to) {
    const loud = new Tone.Compressor({ threshold: -16, ratio: 5, attack: 0.003, release: 0.2 }).connect(to), room = new Tone.Reverb({ decay: 3.2, preDelay: 0.035, wet: 1 }).connect(loud)
    air = { room, loud, to }
  }
  return air!
}

const last: Record<string, number> = {}
/** Plays something unless it just did: each has its own pause, so a thousand rifles don't turn into noise. `make` gets the near side and the hills. */
export function play(name: string, pause: number, life: number, make: (near: Out, far: Out, now: number) => Made) {
  const engine = getAudioEngine(), out = engine.getMasterOutput(), at = Date.now()
  if (!out || !engine.isInitialized() || at - (last[name] ?? 0) < pause) return
  last[name] = at
  const { room, loud } = open(out), parts = make(loud, room, Tone.now() + 0.01)
  setTimeout(() => parts.forEach(part => part.dispose()), life)
}

/** A burst of noise through a filter that closes, or opens. Volumes are parts of one. */
export function burst(outs: [Out, number][], at: number, { ink = 'white', kind = 'lowpass', from, to = from, q = 0.7, attack = 0.002, decay, hold = 0 }: { ink?: 'white' | 'pink' | 'brown'; kind?: 'lowpass' | 'highpass' | 'bandpass'; from: number; to?: number; q?: number; attack?: number; decay: number; hold?: number }): Made {
  const noise = new Tone.Noise(ink), filter = new Tone.Filter({ frequency: from, type: kind, Q: q }), shape = new Tone.Gain(0), gains = outs.map(([out, volume]) => new Tone.Gain(volume).connect(out))
  noise.chain(filter, shape)
  for (const gain of gains) shape.connect(gain)
  shape.gain.setValueAtTime(0, at).linearRampToValueAtTime(1, at + attack)
  if (hold) shape.gain.setValueAtTime(1, at + attack + hold)
  shape.gain.exponentialRampToValueAtTime(0.0008, at + attack + hold + decay)
  filter.frequency.setValueAtTime(from, at).exponentialRampToValueAtTime(to, at + attack + hold + decay)
  noise.start(at, Math.random()).stop(at + attack + hold + decay + 0.02)
  return [noise, filter, shape, ...gains]
}
/** One tone that slides from one height to another. */
export function slide(outs: [Out, number][], at: number, { shape = 'sine', from, to = from, attack = 0.002, decay, hold = 0, bend = decay, tremble = 0, deep = 0.5 }: { shape?: 'sine' | 'triangle' | 'square' | 'sawtooth'; from: number; to?: number; attack?: number; decay: number; hold?: number; bend?: number; tremble?: number; deep?: number }): Made {
  const tone = new Tone.Oscillator(from, shape), gain = new Tone.Gain(0), gains = outs.map(([out, volume]) => new Tone.Gain(volume).connect(out)), parts: Made = [tone, gain, ...gains]
  tone.connect(gain)
  let end: Tone.ToneAudioNode = gain
  if (tremble) {
    const swell = new Tone.Gain(1 - deep / 2), wave = new Tone.LFO({ frequency: tremble, min: 1 - deep, max: 1 }).connect(swell.gain).start(at)
    gain.connect(swell)
    end = swell
    parts.push(swell, wave)
  }
  for (const one of gains) end.connect(one)
  gain.gain.setValueAtTime(0, at).linearRampToValueAtTime(1, at + attack)
  if (hold) gain.gain.setValueAtTime(1, at + attack + hold)
  gain.gain.exponentialRampToValueAtTime(0.0008, at + attack + hold + decay)
  tone.frequency.setValueAtTime(from, at).exponentialRampToValueAtTime(to, at + attack + Math.max(0.01, bend))
  tone.start(at).stop(at + attack + hold + decay + 0.02)
  return parts
}
/** Metal: a few tones that do not fit together */
export const clang = (outs: [Out, number][], at: number, pitch: number, decay: number): Made => [1, 2.76, 5.4, 8.93].flatMap((step, i) => slide(outs.map(([out, volume]) => [out, volume / (1 + i * 1.3)]), at, { from: pitch * step, decay: decay / (1 + i * 0.7) }))
export const any = (least: number, most: number) => least + Math.random() * (most - least)
