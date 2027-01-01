import type { Drum, Player, Section } from './score'

/**
 * Builds the instruments of the band, note by note, from the sums of what real ones do: which overtones they have, how those come
 * in, how the breath sounds, how a string dies away. Each note is worked out once and then only played back, so a whole
 * band costs a phone hardly anything. No recordings, no browser needed.
 */
export const SAMPLES = 32000
/** One note: what to play, and the part that may repeat when somebody holds it. */
export interface Recorded { data: Float32Array<ArrayBuffer>; loop?: [number, number] }
export type Instrument = Player | Section | Exclude<Drum, 'roll' | 'ghost'> | 'softcornet' | 'softtrombone'

const TURN = Math.PI * 2, hertz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
/** A bump in the spectrum around a height; `wide` in octaves */
const bump = (f: number, around: number, wide: number) => Math.exp(-((Math.log2(f / around) / wide) ** 2))
/** Flat up to somewhere, and then down. That is what a brass bell does. */
const bell = (f: number, until: number, steep: number) => 1 / (1 + (f / until) ** steep)

interface Breath {
  /** How strong an overtone is: its number, and its height in hertz */
  tone: (k: number, f: number) => number
  /** Seconds until it speaks, and how much later each next overtone comes */
  attack: number; late?: number
  /** Starts this many cents too low */
  scoop?: number
  /** Vibrato: times a second, cents, and seconds before it starts */
  shake?: [number, number, number]
  /** More than one player, each a little off */
  players?: number
  /** Loudness that goes up and down with the vibrato */
  swell?: number
  /** Air: in the attack, and all the time */
  puff?: number; air?: number
  settle?: number; repeat?: number
}
/** Adds one wave that may die away: each point follows from the two before it, which is far quicker than a sine. */
function ripple(data: Float32Array, step: number, start: number, loud: number, keep: number, rise: number) {
  const a = 2 * keep * Math.cos(step), b = keep * keep
  let before = loud * Math.sin(start - step) / keep, now = loud * Math.sin(start)
  for (let i = 0; i < data.length; i++) {
    data[i]! += i < rise ? now * i / rise : now
    const next = a * now - b * before
    before = now
    now = next
  }
}
/** Anything that somebody blows or sings. The held part repeats without a seam, because every wave in it fits a whole number of times. */
function blow(midi: number, { tone, attack, late = 0.3, scoop = 0, shake = [5.3, 0, 0.3], players = 1, swell = 0, puff = 0, air = 0, settle = 0.5, repeat = 1 }: Breath): Recorded {
  const random = dice(midi * 977 + 13), cycles = Math.round(hertz(midi) * repeat), turn = Math.round(cycles * SAMPLES / hertz(midi)), f = cycles * SAMPLES / turn, long = turn / SAMPLES
  const from = Math.round(settle * SAMPLES), count = from + turn, data = new Float32Array(count), most = Math.min(48, Math.floor(11500 / f)), wave = Math.max(1, Math.round(shake[0] * long)) / long
  for (let p = 0; p < players; p++) {
    const off = p ? Math.ceil(p / 2) * (p % 2 ? 1 : -1) / long : 0, mine = f + off, wait = p * 0.009 * random(), deep = mine * (2 ** (shake[1] / 1200) - 1) / wave, start = random() * TURN, phase = players > 1 ? random() * TURN : 0
    const levels = Array.from({ length: most }, (_, i) => tone(i + 1, (i + 1) * mine)), times = levels.map((_, i) => attack * (1 + late * i) / 2.3), grown = new Float64Array(most)
    for (let i = Math.ceil(wait * SAMPLES); i < count; i++) {
      const t = i / SAMPLES, since = t - wait, swing = Math.min(1, Math.max(0, (since - shake[2] * 0.3) / Math.max(0.01, shake[2]))), quiver = Math.sin(TURN * wave * t + phase)
      const turned = start + TURN * mine * t + deep * swing * quiver - (scoop ? TURN * mine * (1 - 2 ** (-scoop / 1200)) * 0.03 * (1 - Math.exp(-since / 0.03)) : 0)
      // All overtones at once: each follows from the two before it
      const c = 2 * Math.cos(turned)
      let before = 0, now = Math.sin(turned), sum = 0
      if ((i % 32 === 0 && since < settle + 0.03) || since * SAMPLES < 1) for (let k = 0; k < most; k++) grown[k] = levels[k]! * (1 - Math.exp(-since / times[k]!)) * (1 + 0.3 * Math.exp(-since / 0.07))
      for (let k = 0; k < most; k++) {
        sum += now * grown[k]!
        const next = c * now - before
        before = now
        now = next
      }
      data[i]! += sum * (1 + swell * swing * quiver)
    }
  }
  if (air) for (let n = 0; n < 14; n++) {
    // Noise that fits the loop too
    const near = Math.round((f * (1 + (random() - 0.5) * 0.16)) * long) / long * (n % 3 ? 1 : 2), much = air * (0.4 + random())
    ripple(data, TURN * near / SAMPLES, random() * TURN, much, 1, attack * SAMPLES)
  }
  let power = 0
  for (let i = from; i < count; i++) power += data[i]! ** 2
  const scale = 0.16 / Math.sqrt(power / turn)
  for (let i = 0; i < count; i++) data[i]! *= scale
  if (puff) {
    let low = 0, high = 0
    const sharp = Math.min(0.7, f * 2.4 / SAMPLES * 4)
    for (let i = 0; i < 0.12 * SAMPLES; i++) {
      low += sharp * ((random() * 2 - 1) - low)
      high += 0.08 * (low - high)
      data[i]! += puff * (low - high) * Math.min(1, i / 60) * Math.exp(-i / SAMPLES / 0.028)
    }
  }
  return { data, loop: [from / SAMPLES, count / SAMPLES] }
}
/** Something that is hit or plucked: waves that each die in their own time. `parts` are [times the lowest, how loud, seconds]. */
function strike(f: number, seconds: number, parts: [number, number, number][], { drop = 0, fast = 0.03, attack = 0.001, seed = 1 } = {}): Float32Array<ArrayBuffer> {
  const data = new Float32Array(Math.ceil(seconds * SAMPLES)), random = dice(seed * 7919 + 1)
  for (const [step, loud, time] of parts) {
    if (!drop) {
      ripple(data, TURN * f * step / SAMPLES, random() * TURN, loud, Math.exp(-3 / time / SAMPLES), attack * SAMPLES)
      continue
    }
    const keep = Math.exp(-3 / time / SAMPLES), less = Math.exp(-1 / fast / SAMPLES)
    let phase = 0, now = loud, higher = drop
    for (let i = 0; i < data.length; i++) {
      phase += TURN * f * step * (1 + higher) / SAMPLES
      data[i]! += now * Math.sin(phase) * Math.min(1, i / SAMPLES / attack)
      now *= keep
      higher *= less
    }
  }
  return data
}
/** Noise between two heights that dies away, on top of what is there */
function hiss(data: Float32Array<ArrayBuffer>, loud: number, time: number, low: number, high: number, { seed = 5, attack = 0.0006, late = 0 } = {}) {
  const random = dice(seed * 104729 + 3), a = 1 - Math.exp(-TURN * high / SAMPLES), b = 1 - Math.exp(-TURN * low / SAMPLES)
  const keep = Math.exp(-3 / time / SAMPLES)
  let top = 0, second = 0, bottom = 0, now = loud
  for (let i = Math.round(late * SAMPLES), t = 0; i < data.length && now > loud / 2000; i++, t += 1 / SAMPLES) {
    top += a * ((random() * 2 - 1) - top)
    second += a * (top - second)
    bottom += b * (second - bottom)
    data[i]! += now * (second - bottom) * Math.min(1, t / attack)
    now *= keep
  }
  return data
}
/** The loudest point of something short, and no click at its end */
function level(data: Float32Array<ArrayBuffer>, peak: number): Recorded {
  let most = 0
  for (const v of data) most = Math.max(most, Math.abs(v))
  const last = Math.min(data.length, 600)
  for (let i = 0; i < data.length; i++) data[i]! *= peak / most * Math.min(1, (data.length - i) / last)
  return { data }
}
/** A plucked string: a burst of noise that runs around and loses a bit each time. */
function pluck(midi: number): Recorded {
  const f = hertz(midi), random = dice(midi * 31 + 7), around = SAMPLES / f - 0.5, size = Math.floor(around), part = around - size, line = new Float32Array(size + 1), data = new Float32Array(Math.round(1.5 * SAMPLES))
  let soft = 0
  for (let i = 0; i < line.length; i++) line[i] = soft += 0.45 * ((random() * 2 - 1) - soft)
  // Plucked near the hole: that takes out some overtones
  const from = Float32Array.from(line), pick = Math.floor(size * 0.21)
  for (let i = 0; i < line.length; i++) line[i] = from[i]! - from[(i + pick) % line.length]!
  const keep = 0.5 * 0.001 ** (1 / (f * (midi < 55 ? 2.6 : 1.9)))
  let at = 0, was = 0, box = 0, boxed = 0
  for (let i = 0; i < data.length; i++) {
    const next = (at + 1) % line.length, v = line[at]! * part + line[next]! * (1 - part)
    data[i] = v
    line[at] = keep * (v + was)
    was = v
    at = next
  }
  // The box hums along
  const w = TURN * 118 / SAMPLES, r = 0.992
  for (let i = 0; i < data.length; i++) {
    const out = data[i]! + 2 * r * Math.cos(w) * box - r * r * boxed
    boxed = box
    box = out
    data[i]! += out * 0.018
  }
  return level(data, 0.6)
}
/** A section that bounces the bow on the strings: a few players, never quite together, and the knock of the wood */
function bounce(midi: number, bright: number, time: number): Recorded {
  const f = hertz(midi), data = new Float32Array(Math.round(0.5 * SAMPLES)), random = dice(midi * 53 + 1)
  for (let player = 0; player < 5; player++) {
    const mine = f * (1 + (random() - 0.5) * 0.007), late = Math.round(random() * 0.013 * SAMPLES)
    const parts = Array.from({ length: Math.min(26, Math.floor(7000 / f)) }, (_, k): [number, number, number] => [k + 1, bell((k + 1) * mine, bright, 2.2) / (k + 1) ** 0.5, time / (1 + k * 0.06)])
    const one = strike(mine, 0.5, parts, { attack: 0.006, seed: player + midi })
    for (let i = late; i < data.length; i++) data[i]! += one[i - late]!
  }
  return level(hiss(data, 9, 0.02, 700, 2600, { seed: midi }), 0.62)
}

const brass = (until: number, steep: number) => (_: number, f: number) => bell(f, until, steep)
const WIND: Partial<Record<Instrument, Breath>> = {
  cornet: { tone: brass(1500, 2.6), attack: 0.032, late: 0.16, scoop: 35, shake: [5.4, 9, 0.35], swell: 0.05, puff: 0.5 },
  softcornet: { tone: brass(820, 3), attack: 0.05, late: 0.2, scoop: 25, shake: [5.1, 11, 0.3], swell: 0.07, puff: 0.3 },
  bugle: { tone: brass(1250, 2.4), attack: 0.036, late: 0.2, scoop: 45, shake: [4.9, 5, 0.6], swell: 0.05, puff: 0.6, settle: 0.8 },
  trombone: { tone: brass(720, 2.5), attack: 0.045, late: 0.1, scoop: 50, shake: [5, 7, 0.4], players: 2, puff: 0.5 },
  softtrombone: { tone: brass(430, 2.9), attack: 0.06, late: 0.12, scoop: 30, shake: [4.8, 9, 0.3], swell: 0.05, puff: 0.3 },
  tuba: { tone: brass(340, 2.6), attack: 0.035, late: 0.08, scoop: 40, puff: 0.5, settle: 0.4 },
  horns: { tone: brass(780, 2.7), attack: 0.022, late: 0.08, scoop: 20, puff: 0.35, settle: 0.35 },
  clarinet: { tone: (k, f) => bell(f, 1700, 2.4) * (k % 2 ? 1 : 0.1 + Math.min(0.4, k * 0.035)) / k ** 0.35, attack: 0.035, late: 0.1, shake: [4.6, 3, 0.4], swell: 0.03, puff: 0.25 },
  piccolo: { tone: k => [0, 1, 0.34, 0.1, 0.04][k] ?? 0, attack: 0.03, shake: [5.8, 10, 0.2], swell: 0.1, puff: 0.5, air: 0.014 },
  whistler: { tone: k => [0, 1, 0.025, 0.008][k] ?? 0, attack: 0.05, scoop: 70, shake: [5.2, 17, 0.22], swell: 0.1, puff: 0.25, air: 0.016 },
  friend: { tone: k => [0, 1, 0.04][k] ?? 0, attack: 0.06, scoop: 90, shake: [4.5, 21, 0.28], swell: 0.12, puff: 0.3, air: 0.024 },
  harmonica: { tone: (k, f) => (0.3 + bump(f, 1900, 0.9)) * bell(f, 3300, 3) / k ** 0.25, attack: 0.07, late: 0.05, scoop: 30, shake: [5, 4, 0.25], swell: 0.24, players: 2, puff: 0.3, air: 0.004 },
  choir: { tone: (k, f) => (bump(f, 520, 0.7) + 0.5 * bump(f, 1000, 0.4) + 0.1 * bump(f, 2700, 0.3)) / k ** 0.6, attack: 0.3, late: 0.02, shake: [5.1, 14, 0.4], swell: 0.06, players: 5, settle: 1.1, repeat: 1.8 }
}
const METAL = [1, 1.483, 1.932, 2.546, 2.63, 3.16, 3.9, 4.27, 5.08, 5.61, 6.4, 7.33, 8.21, 9.7, 11.3, 12.9]

/** Works out one note of one instrument. Drums don't mind which. */
export function record(who: Instrument, midi: number): Recorded {
  const wind = WIND[who]
  if (wind) return blow(midi, wind)
  if (who === 'guitar') return pluck(midi)
  if (who === 'strings') return bounce(midi, 1500, 0.24)
  if (who === 'basses') return bounce(midi, 700, 0.3)
  if (who === 'bells') return level(hiss(strike(hertz(midi), 2.4, [[1, 1, 2.6], [2.003, 0.1, 1.2], [2.756, 0.34, 1], [5.404, 0.16, 0.45], [8.93, 0.07, 0.2]]), 0.3, 0.008, 2000, 9000), 0.6)
  if (who === 'bass') return level(hiss(strike(52, 0.75, [[1, 1, 0.75], [1.59, 0.42, 0.4], [2.3, 0.2, 0.22], [3.6, 0.1, 0.1]], { drop: 0.9, fast: 0.022 }), 1.6, 0.05, 80, 1500), 0.9)
  // A drum with ropes, for the road: deeper than one on a stage, with the wires loose
  if (who === 'snare') return level(hiss(hiss(strike(176, 0.34, [[1, 0.8, 0.2], [1.6, 0.5, 0.13], [2.2, 0.35, 0.09], [3.1, 0.16, 0.05]], { drop: 0.5, fast: 0.012 }), 3.4, 0.22, 1700, 8500), 2, 0.03, 600, 5000, { seed: 9 }), 0.85)
  if (who === 'timpani') return level(hiss(strike(hertz(midi), 1.7, [[1, 1, 1.9], [1.5, 0.55, 1.5], [1.98, 0.4, 1], [2.44, 0.22, 0.7], [0.5, 0.1, 0.3]], { drop: 0.05, fast: 0.05, attack: 0.002 }), 1.4, 0.04, 100, 1100), 0.85)
  return level(hiss(hiss(strike(433, 2.2, METAL.map((step, i): [number, number, number] => [step, 0.11, 1.9 - i * 0.07]), { attack: 0.004 }), 1.9, 2, 3200, 13000, { attack: 0.012 }), 2.4, 0.3, 2500, 9000, { seed: 8 }), 0.7)
}
