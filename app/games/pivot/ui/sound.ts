/** Synthesised effects. Kept short and mostly outside the speech band so the mic can hear you over the TV. */
let ctx: AudioContext | null = null
let out: GainNode | null = null
let muted = false

export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume()
    return
  }
  ctx = new AudioContext()
  out = ctx.createGain()
  out.gain.value = muted ? 0 : 0.5
  out.connect(ctx.destination)
}

export function setPivotMuted(next: boolean) {
  muted = next
  if (out) out.gain.value = muted ? 0 : 0.5
}

export function closeAudio() {
  if (!ctx) return
  void ctx.close()
  ctx = null
  out = null
}

function tone(freq: number, ms: number, { type = 'triangle' as OscillatorType, vol = 0.3, to = freq, at = 0 } = {}) {
  if (!ctx || !out || muted) return
  const t = ctx.currentTime + at / 1000
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + ms / 1000)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000)
  o.connect(g).connect(out)
  o.start(t)
  o.stop(t + ms / 1000 + 0.05)
}

function noise(ms: number, { vol = 0.3, from = 2000, to = 200, at = 0 } = {}) {
  if (!ctx || !out || muted) return
  const t = ctx.currentTime + at / 1000
  const n = Math.floor((ctx.sampleRate * ms) / 1000)
  const buf = ctx.createBuffer(1, n, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
  const src = ctx.createBufferSource()
  const f = ctx.createBiquadFilter()
  const g = ctx.createGain()
  src.buffer = buf
  f.type = 'lowpass'
  f.frequency.setValueAtTime(from, t)
  f.frequency.exponentialRampToValueAtTime(to, t + ms / 1000)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000)
  src.connect(f).connect(g).connect(out)
  src.start(t)
}

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]
const note = (n: number) => 330 * 2 ** (SCALE[Math.min(n, SCALE.length - 1)]! / 12)

export const sound = {
  pick() {
    tone(440, 90)
    tone(660, 130, { at: 70 })
  },
  flip() {
    noise(90, { vol: 0.25, from: 5000, to: 1500 })
  },
  /** Rises with every safe card. */
  safe(n: number) {
    tone(note(n), 260, { vol: 0.32 })
    tone(note(n) * 2, 180, { vol: 0.1, at: 30 })
  },
  viral() {
    [0, 1, 2, 3, 4, 5].forEach(i => tone(note(i + 3), 160, { at: i * 55, vol: 0.25 }))
  },
  chip(n: number) {
    noise(35, { vol: 0.35, from: 6000, to: 2500 })
    tone(900 + n * 70, 50, { vol: 0.14 })
  },
  heartbeat() {
    tone(62, 130, { type: 'sine', vol: 0.9, to: 42 })
    tone(62, 150, { type: 'sine', vol: 0.7, to: 40, at: 190 })
  },
  dare() {
    tone(196, 220, { type: 'sawtooth', vol: 0.16 })
    tone(185, 420, { type: 'sawtooth', vol: 0.18, at: 200 })
  },
  tick() {
    tone(1500, 30, { type: 'square', vol: 0.05 })
  },
  crash() {
    noise(900, { vol: 0.9, from: 4200, to: 60 })
    tone(180, 800, { type: 'sawtooth', vol: 0.3, to: 32 })
  },
  pivot() {
    tone(220, 420, { type: 'sawtooth', vol: 0.16, to: 1200 })
    noise(380, { vol: 0.2, from: 500, to: 6000 })
    tone(1320, 260, { at: 380 })
  },
  bust() {
    [392, 370, 349, 262].forEach((f, i) => tone(f, i === 3 ? 600 : 200, { type: 'sawtooth', vol: 0.12, at: i * 210 }))
  },
  news() {
    [523, 523, 784].forEach((f, i) => tone(f, i === 2 ? 420 : 110, { type: 'square', vol: 0.09, at: i * 130 }))
  },
  deal() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 260, { at: i * 90, vol: 0.28 }))
  },
  turn() {
    tone(294, 110, { vol: 0.2 })
    tone(392, 180, { vol: 0.2, at: 90 })
  },
  alarm() {
    [0, 1, 2].forEach((i) => {
      tone(880, 150, { type: 'square', vol: 0.08, at: i * 300 })
      tone(660, 150, { type: 'square', vol: 0.08, at: i * 300 + 150 })
    })
  },
  win() {
    [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => {
      tone(f, 320, { at: i * 150, vol: 0.28 })
      tone(f / 2, 320, { at: i * 150, vol: 0.16 })
    })
  }
}
