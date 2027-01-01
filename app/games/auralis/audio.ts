import { Tone, getAudioEngine } from '~/audio/engine'

/**
 * The music of Auralis. Each land has the tune it always had, now with a second part, chords under it and a small band that
 * comes in one by one. A bar is eight eighths, or six. In a tune "-" holds the note and "." is silence.
 */
type Voice = 'flute' | 'harp' | 'steel' | 'kalimba' | 'box' | 'oud' | 'ice' | 'horn' | 'choir'
interface Part { chords: string; tune: string; by: Voice }
interface Tune {
  bpm: number
  bar: 6 | 8
  a: Part
  b: Part
  /** How the chords go: up and down, off the beat, pulsing, or only held */
  under: 'roll' | 'offbeat' | 'pulse' | 'held'
  /** One bar or two: k drum, t tom, s snare, h shaker, r rim */
  drums?: string
  air?: 'sea' | 'wind'
  volume?: number
}
const TUNES: Record<string, Tune> = {
  town: {
    bpm: 88, bar: 6, under: 'roll', drums: 'k . h . h .',
    a: { by: 'flute', chords: 'D G D A D G A D', tune: 'F#4 - A4 D5 - A4 B4 - G4 B4 - D5 A4 - F#4 D4 - F#4 E4 - - - - . F#4 - A4 D5 - E5 F#5 - E5 D5 - B4 A4 - G4 E4 - C#4 D4 - - - - .' },
    b: { by: 'harp', chords: 'Bm G D A Bm G A A', tune: 'B4 - C#5 D5 - C#5 B4 - A4 G4 - - A4 - B4 A4 - F#4 E4 - F#4 E4 - - D5 - C#5 B4 - A4 G4 - A4 B4 - D5 C#5 - B4 A4 - G4 A4 - - - - .' }
  },
  steppe: {
    bpm: 84, bar: 8, under: 'roll', air: 'wind', drums: 'k . . h . . h .',
    a: { by: 'flute', chords: 'G C D G G Em C D', tune: 'G4 A4 B4 C5 B4 A4 G4 - E5 - D5 C5 B4 - G4 - D5 C5 B4 A4 G4 - A4 - B4 - - - - - . . G4 A4 B4 D5 C5 B4 A4 G4 E4 - G4 - B4 - A4 G4 C5 - B4 A4 G4 - E4 - D4 - - - - - . .' },
    b: { by: 'flute', chords: 'Em C G D Em C D D', tune: 'B4 - E5 - D5 B4 G4 - C5 - E5 - D5 C5 G4 - B4 - D5 - B4 A4 G4 - A4 - - - . . D4 - B4 - E5 - F#5 G5 E5 - C5 - E5 - D5 C5 A4 - D5 - - C5 B4 - A4 - A4 - - - - - . .' }
  },
  beach: {
    bpm: 98, bar: 8, under: 'offbeat', air: 'sea', drums: 'k . h t . k h . k . h t . h t .',
    a: { by: 'steel', chords: 'C C F C C Am F G', tune: 'C5 D5 E5 . G5 . E5 D5 C5 . E5 G5 A5 . G5 . F5 A5 G5 . F5 E5 D5 . C5 D5 E5 G5 C6 G5 E5 C5 E5 . G5 . A5 G5 E5 . C5 . A4 C5 E5 . D5 . F5 . A5 . G5 F5 D5 . G4 . B4 D5 G5 - - .' },
    b: { by: 'steel', chords: 'F G Em Am F G C C', tune: 'A5 . F5 . A5 . C6 . B5 . G5 . D5 . G5 . G5 . E5 . B4 . E5 . C5 - - . A4 . C5 . A4 C5 F5 . A5 . F5 . G5 . D5 . B4 . D5 . C5 . E5 G5 C6 - - . . . . . . . . .' }
  },
  boreal: {
    bpm: 74, bar: 8, under: 'roll', air: 'wind',
    a: { by: 'flute', chords: 'Dm Bb F A Dm Gm A Dm', tune: 'D5 - F5 - A5 - G5 - F5 - D5 - G5 - F5 - A5 - Bb5 - A5 - G5 - F5 - E5 - C#5 - - - F5 - - E5 D5 - A4 - Bb4 - D5 - F5 - G5 - A5 - G5 - E5 - C#5 - D5 - - - - - . .' },
    b: { by: 'flute', chords: 'F C Gm Dm Bb F A A', tune: 'C5 - F5 - A5 - C6 - Bb5 - A5 G5 E5 - C5 - D5 - G5 - Bb5 - A5 G5 A5 - F5 - D5 - . . D5 - F5 - Bb5 - A5 - C6 - A5 - F5 - - - E5 - - F5 G5 - E5 - A4 - - - - - . .' }
  },
  jungle: {
    bpm: 88, bar: 8, under: 'held', drums: 'k . . t . t . . k . t . . t h t',
    a: { by: 'kalimba', chords: 'Dm C Dm G Dm C Am Dm', tune: 'D5 . . F5 . G5 . A5 . G5 . E5 . C5 . . D5 . . F5 . A5 . C6 . B5 . G5 . . D5 . A5 . . G5 . F5 . D5 . E5 . C5 . G4 . . A4 . C5 . E5 . D5 C5 D5 - - - . . . .' },
    b: { by: 'flute', chords: 'F G Am Em F G A A', tune: 'A5 - - - C6 - A5 - B5 - - - G5 - - - C6 - B5 A5 E5 - - - G5 - - - - - . . F5 - A5 - C6 - D6 - B5 - G5 - D5 - G5 - A5 - - - - - - - . . . . . . . .' }
  },
  dark: {
    bpm: 62, bar: 8, under: 'held', air: 'wind',
    a: { by: 'box', chords: 'Dm Gm Cm Dm Dm Bb Gm A', tune: 'D5 . . F5 . G5 . . A5 - - . C6 . . Bb5 G5 . . Eb5 . F5 . . D5 - - - - . . . D5 . . F5 . A5 . . D6 - - . C6 . Bb5 . G5 . . Bb5 . A5 . G5 E5 - - - C#5 - - .' },
    b: { by: 'choir', chords: 'Bb F Gm Dm Bb F A A', tune: 'D5 - - - F5 - - - A5 - - - - - G5 - Bb5 - - - A5 - G5 - F5 - - - - - . . D5 - - - Bb4 - - - C5 - - - A4 - - - C#5 - - - E5 - - - A5 - - - - - . .' }
  },
  desert: {
    bpm: 92, bar: 8, under: 'pulse', drums: 'k . . r k . r . k . r r k . r .',
    a: { by: 'oud', chords: 'E F E E Am F E E', tune: 'E4 . . F4 . G#4 . A4 . B4 . C5 . D5 . C5 B4 . A4 . G#4 . F4 . E4 . G#4 . B4 . A4 . E5 . . D5 . C5 . B4 A4 . C5 . B4 A4 G#4 . F4 . G#4 . A4 . B4 . E4 - - - - - . .' },
    b: { by: 'flute', chords: 'Am G F E Am G F E', tune: 'E5 - A5 - G5 F5 E5 - D5 - G5 - F5 E5 D5 - C5 - F5 - E5 D5 C5 - B4 - - - G#4 - B4 - E5 - A5 - B5 C6 B5 - D6 - B5 - G5 - - - C6 - B5 A5 G#5 F5 - - E5 - - - - - . .' }
  },
  tundra: {
    bpm: 66, bar: 8, under: 'held', air: 'wind',
    a: { by: 'ice', chords: 'Bm G D A Bm G Em F#', tune: 'B5 - - D6 - - C#6 - B5 - - A5 - - G5 - F#5 - - A5 - - D5 - E5 - - - . . . . B5 - - D6 - - F#6 - E6 - - D6 - - B5 - G5 - - B5 - - A5 - F#5 - - - - - . .' },
    b: { by: 'choir', chords: 'G D A Bm G D F# F#', tune: 'D5 - - - B4 - - - A4 - - - F#5 - - - E5 - - - C#5 - - - D5 - - - - - . . B4 - - - D5 - - - F#5 - - - A5 - - - A#5 - - - C#6 - - - F#5 - - - - - . .' }
  },
  arena: {
    bpm: 104, bar: 8, under: 'pulse', drums: 'k . s s k . s . k . s s k s s s',
    a: { by: 'horn', chords: 'Am G F E Am C G E', tune: 'A4 - A4 E5 - E5 D5 C5 B4 - G4 B4 - - . . C5 - C5 F5 - E5 D5 C5 B4 - G#4 E4 - - . . A4 - A4 E5 - E5 F5 G5 E5 - C5 G4 - C5 E5 - D5 - B4 G4 - B4 D5 - E5 - - - - - . .' },
    b: { by: 'horn', chords: 'F G Am Em F G E E', tune: 'F5 - - E5 D5 C5 A4 - G4 - B4 - D5 - G5 - E5 - - D5 C5 - A4 - B4 - - - - - . . A4 - C5 - F5 - A5 - G5 - D5 - B4 - D5 - E5 - G#4 - B4 - E5 - E5 - - - - - . .' }
  },
  boss: {
    bpm: 140, bar: 8, under: 'pulse', drums: 'k h s h k k s h k h s h k k s s',
    a: { by: 'horn', chords: 'Dm Bb Dm A Dm Bb Gm A', tune: 'D4 - - . D4 F4 A4 - Bb4 - - A4 G4 - - . A4 - - . F4 A4 D5 - C#5 - - - A4 - - . D5 - - . D5 C5 A4 - Bb4 - - D5 F5 - - . G5 - F5 - D5 - Bb4 - A4 - - - - - . .' },
    b: { by: 'choir', chords: 'Gm Dm Eb A Gm Dm A A', tune: 'G5 - - - D5 - - - F5 - - - A5 - - - G5 - - - Eb5 - - - E5 - - - C#5 - - - D5 - - - G5 - - - F5 - - - D5 - - - E5 - - - A5 - - - C#5 - - - - - . .' }
  }
}
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], FLAT: Record<string, string> = { Bb: 'A#', Eb: 'D#', Ab: 'G#' }
/** The notes of a chord, from low to high, and its bass */
function chord(name: string) {
  const [, root, minor] = name.match(/^([A-G][#b]?)(m?)$/)!, n = NOTES.indexOf(FLAT[root!] ?? root!), at = (up: number, octave: number) => NOTES[(n + up) % 12] + String(octave + Math.floor((n + up) / 12)), third = minor ? 3 : 4
  const low = n > 5 ? 2 : 3
  return { bass: at(0, n > 7 ? 1 : 2), fifth: at(7, n > 7 ? 1 : 2), notes: [at(0, low), at(third, low), at(7, low), at(12, low), at(12 + third, low)] as [string, string, string, string, string] }
}
/** Each note with how long it lasts, by the eighth it starts on */
function line(text: string) {
  const marks = text.split(/\s+/)
  return marks.map((mark, i) => {
    if (mark === '-' || mark === '.') return
    let long = 1
    while (marks[i + long] === '-') long++
    return [mark, long] as const
  })
}

function instrument(voice: Voice) {
  const play = (synth: Tone.Synth | Tone.FMSynth | Tone.MonoSynth | Tone.PolySynth) => synth
  switch (voice) {
    case 'flute': return play(new Tone.FMSynth({ harmonicity: 1, modulationIndex: 0.9, oscillator: { type: 'sine' }, modulation: { type: 'triangle' }, envelope: { attack: 0.07, decay: 0.2, sustain: 0.7, release: 0.35 }, modulationEnvelope: { attack: 0.1, decay: 0.3, sustain: 0.4, release: 0.3 }, volume: -13 }))
    case 'harp': return play(new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: 0.003, decay: 0.9, sustain: 0, release: 0.7 }, volume: -10 }))
    case 'steel': return play(new Tone.FMSynth({ harmonicity: 2, modulationIndex: 3.2, oscillator: { type: 'sine' }, modulation: { type: 'sine' }, envelope: { attack: 0.002, decay: 0.55, sustain: 0.04, release: 0.5 }, modulationEnvelope: { attack: 0.002, decay: 0.16, sustain: 0.1, release: 0.3 }, volume: -12 }))
    case 'kalimba': return play(new Tone.FMSynth({ harmonicity: 5.1, modulationIndex: 1.1, oscillator: { type: 'sine' }, modulation: { type: 'sine' }, envelope: { attack: 0.002, decay: 0.6, sustain: 0, release: 0.4 }, modulationEnvelope: { attack: 0.001, decay: 0.07, sustain: 0, release: 0.1 }, volume: -9 }))
    case 'box': return play(new Tone.FMSynth({ harmonicity: 4, modulationIndex: 1.6, oscillator: { type: 'sine' }, modulation: { type: 'sine' }, envelope: { attack: 0.002, decay: 1.3, sustain: 0, release: 1 }, modulationEnvelope: { attack: 0.001, decay: 0.3, sustain: 0, release: 0.2 }, volume: -13 }))
    case 'oud': return play(new Tone.MonoSynth({ oscillator: { type: 'sawtooth' }, filter: { type: 'lowpass', Q: 1.4, rolloff: -24 }, envelope: { attack: 0.003, decay: 0.45, sustain: 0.06, release: 0.3 }, filterEnvelope: { attack: 0.002, decay: 0.2, sustain: 0.1, release: 0.3, baseFrequency: 260, octaves: 3.2 }, volume: -11 }))
    case 'ice': return play(new Tone.FMSynth({ harmonicity: 3.51, modulationIndex: 2.4, oscillator: { type: 'sine' }, modulation: { type: 'sine' }, envelope: { attack: 0.004, decay: 1.9, sustain: 0, release: 1.4 }, modulationEnvelope: { attack: 0.001, decay: 0.5, sustain: 0, release: 0.4 }, volume: -17 }))
    case 'horn': return play(new Tone.MonoSynth({ oscillator: { type: 'sawtooth' }, filter: { type: 'lowpass', Q: 0.7, rolloff: -24 }, envelope: { attack: 0.045, decay: 0.2, sustain: 0.75, release: 0.2 }, filterEnvelope: { attack: 0.06, decay: 0.25, sustain: 0.5, release: 0.3, baseFrequency: 320, octaves: 2.1 }, volume: -15 }))
    case 'choir': return play(new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'fattriangle', count: 3, spread: 22 }, envelope: { attack: 0.35, decay: 0.4, sustain: 0.7, release: 1.2 }, volume: -19 }))
  }
}

function song(name: string) {
  const { bpm, bar, a, b, under, drums, air, volume = 0 } = TUNES[name]!
  return () => {
    const output = getAudioEngine().getMasterOutput()
    if (!output) return { start() {}, stop() {}, dispose() {} }
    const room = new Tone.Reverb({ decay: name === 'boss' || name === 'arena' ? 1.6 : 3.2, wet: 0.3 }), all = new Tone.Volume(volume - 1)
    all.chain(room, output)
    const voices = new Map<Voice, ReturnType<typeof instrument>>()
    for (const { by } of [a, b]) if (!voices.has(by)) voices.set(by, instrument(by).connect(all))
    const harp = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: 0.004, decay: 0.7, sustain: 0, release: 0.6 }, volume: -20 }).connect(all)
    const pad = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'fattriangle', count: 2, spread: 14 }, envelope: { attack: 0.9, decay: 0.5, sustain: 0.6, release: 2 }, volume: -26 }).connect(all)
    const bass = new Tone.MonoSynth({ oscillator: { type: 'triangle' }, filter: { type: 'lowpass', Q: 1, rolloff: -12 }, envelope: { attack: 0.02, decay: 0.35, sustain: 0.35, release: 0.5 }, filterEnvelope: { attack: 0.01, decay: 0.2, sustain: 0.4, release: 0.4, baseFrequency: 150, octaves: 2 }, volume: -12 }).connect(all)
    const drum = new Tone.MembraneSynth({ pitchDecay: 0.045, octaves: 4, envelope: { attack: 0.001, decay: 0.28, sustain: 0, release: 0.2 }, volume: -17 }).connect(all)
    const shake = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.004, decay: 0.06, sustain: 0, release: 0.03 }, volume: -27 }).connect(all)
    const wash = air ? new Tone.Noise({ type: air === 'sea' ? 'brown' : 'pink', volume: air === 'sea' ? -30 : -40 }) : undefined, tide = air ? new Tone.AutoFilter({ frequency: air === 'sea' ? 0.11 : 0.07, baseFrequency: air === 'sea' ? 240 : 320, octaves: 2.4, wet: 1 }) : undefined
    if (wash && tide) wash.chain(tide, all)

    const parts = [a, b].map(part => ({ ...part, tune: line(part.tune), chords: part.chords.split(' ').map(chord) })), order = [0, 0, 1, 0], beats = drums?.split(' ') ?? [], eighth = 60 / bpm / 2
    let step = 0
    const loop = new Tone.Loop((time) => {
      const long = bar * 8, round = Math.floor(step / long), at = step % long, part = parts[order[round % 4]!]!, now = part.chords[Math.floor(at / bar)]!, i = at % bar, first = round % 8 === 0
      step++
      const note = part.tune[at]
      // The second time round, the tune takes a breath now and then.
      if (note) voices.get(part.by)!.triggerAttackRelease(note[0], eighth * note[1] * 0.94, time, 0.72 + (i === 0 ? 0.16 : 0))
      if (i === 0) {
        pad.triggerAttackRelease(now.notes.slice(0, 3), eighth * bar * 0.95, time)
        bass.triggerAttackRelease(now.bass, eighth * (under === 'pulse' ? 1.6 : bar / 2), time)
      } else if (i === bar / 2 && !first) bass.triggerAttackRelease(under === 'pulse' ? now.bass : now.fifth, eighth * 1.8, time, 0.7)
      else if (under === 'pulse' && i % 2 === 0) bass.triggerAttackRelease(now.bass, eighth * 0.9, time, 0.55)
      if (under === 'roll') harp.triggerAttackRelease(now.notes[[0, 1, 2, 3, 4, 3, 2, 1][i]!]!, eighth * 1.5, time, 0.6)
      else if (under === 'offbeat' && i % 2 && !first) harp.triggerAttackRelease(now.notes.slice(1, 4), eighth * 0.6, time, 0.5)
      else if (under === 'pulse' && (i === 3 || i === 6)) harp.triggerAttackRelease(now.notes.slice(0, 3), eighth * 0.7, time, 0.5)
      if (first && name !== 'boss') return
      const beat = beats[(at + (round % 2) * 0) % Math.max(1, beats.length)]
      if (beat === 'k') drum.triggerAttackRelease('G1', '8n', time, 0.9)
      else if (beat === 't') drum.triggerAttackRelease(i % 4 === 3 ? 'D2' : 'A2', '16n', time, 0.45)
      else if (beat === 'r') drum.triggerAttackRelease('E3', '32n', time, 0.3)
      if (beat === 'h' || beat === 's') shake.triggerAttackRelease(beat === 's' ? 0.11 : 0.04, time, beat === 's' ? 1 : 0.5)
    }, '8n')
    return {
      start() {
        Tone.getTransport().bpm.value = bpm
        wash?.start()
        tide?.start()
        loop.start(0.05)
        Tone.getTransport().start()
      },
      stop() {
        Tone.getTransport().stop()
        Tone.getTransport().position = 0
        loop.stop()
        wash?.stop()
      },
      dispose() {
        for (const part of [loop, ...voices.values(), harp, pad, bass, drum, shake, wash, tide, room, all]) part?.dispose()
      }
    }
  }
}
export const auralisSongs = {
  'auralis-town': song('town'), 'auralis-steppe': song('steppe'), 'auralis-beach': song('beach'), 'auralis-boreal': song('boreal'), 'auralis-jungle': song('jungle'), 'auralis-dark': song('dark'), 'auralis-desert': song('desert'), 'auralis-tundra': song('tundra'), 'auralis-arena': song('arena'), 'auralis-boss': song('boss')
}

// Sounds
type Shape = 'sine' | 'triangle' | 'square' | 'sawtooth'
/** A few notes after each other */
function notes(type: Shape, line: [note: string, at: number, long: number][], volume: number) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const synth = new Tone.PolySynth(Tone.Synth, { oscillator: { type }, envelope: { attack: 0.004, decay: 0.16, sustain: 0.2, release: 0.35 }, volume }).connect(output), now = Tone.now()
  for (const [note, at, long] of line) synth.triggerAttackRelease(note, long, now + at)
  setTimeout(() => synth.dispose(), 3200)
}
/** Air, cloth, fire, water: noise through a filter that moves from one pitch to another */
function swish(from: number, to: number, long: number, volume: number, type: 'pink' | 'white' | 'brown' = 'pink') {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const filter = new Tone.Filter({ type: 'bandpass', frequency: from, Q: 1.1 }).connect(output), noise = new Tone.NoiseSynth({ noise: { type }, envelope: { attack: long * 0.2, decay: long * 0.8, sustain: 0, release: 0.05 }, volume }).connect(filter)
  filter.frequency.exponentialRampTo(to, long)
  noise.triggerAttackRelease(long)
  setTimeout(() => {
    noise.dispose()
    filter.dispose()
  }, long * 1000 + 600)
}
function thud(note: string, volume: number, long = 0.2) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const drum = new Tone.MembraneSynth({ pitchDecay: 0.06, octaves: 4, envelope: { attack: 0.001, decay: long * 1.4, sustain: 0, release: 0.1 }, volume }).connect(output)
  drum.triggerAttackRelease(note, long)
  setTimeout(() => drum.dispose(), 1500)
}
function clang(pitch: number, volume: number, long = 0.5) {
  const engine = getAudioEngine(), output = engine.getMasterOutput()
  if (!output || !engine.isInitialized()) return
  const metal = new Tone.MetalSynth({ envelope: { attack: 0.001, decay: long, release: 0.1 }, harmonicity: 5.1, modulationIndex: 20, resonance: 3200, octaves: 1.2, volume }).connect(output)
  metal.triggerAttackRelease(pitch, long)
  setTimeout(() => metal.dispose(), 1800)
}
export const auralisSfx = {
  'auralis.hit': () => {
    thud('D2', -15, 0.1)
    swish(1900, 500, 0.12, -19)
  },
  'auralis.hit.big': () => {
    thud('A1', -9, 0.22)
    swish(2600, 300, 0.28, -14, 'white')
  },
  'auralis.hurt': () => {
    thud('G1', -12, 0.13)
    swish(700, 250, 0.14, -17)
  },
  'auralis.heal': () => notes('sine', [['E5', 0, 0.12], ['G#5', 0.08, 0.12], ['B5', 0.16, 0.25]], -20),
  'auralis.cast': () => swish(400, 1700, 0.3, -24),
  'auralis.cast.big': () => {
    swish(160, 900, 0.8, -16, 'brown')
    notes('sawtooth', [['D2', 0, 0.6]], -27)
  },
  'auralis.down': () => {
    thud('E1', -9, 0.35)
    swish(500, 120, 0.5, -17, 'brown')
  },
  'auralis.big': () => {
    thud('C1', -6, 0.6)
    swish(200, 1400, 0.9, -13, 'brown')
  },
  'auralis.fight': () => notes('triangle', [['A3', 0, 0.09], ['D4', 0.1, 0.16]], -15),
  'auralis.boss': () => {
    notes('sawtooth', [['D3', 0, 0.5], ['A3', 0, 0.5], ['D#3', 0.5, 0.9], ['A#3', 0.5, 0.9]], -24)
    thud('D1', -8, 0.5)
  },
  'auralis.won': () => notes('triangle', [['D5', 0, 0.09], ['F#5', 0.1, 0.09], ['A5', 0.2, 0.28]], -16),
  'auralis.lost': () => notes('triangle', [['D4', 0, 0.2], ['C4', 0.22, 0.2], ['A3', 0.44, 0.5]], -16),
  'auralis.level': () => notes('triangle', [['G4', 0, 0.1], ['C5', 0.12, 0.1], ['E5', 0.24, 0.1], ['G5', 0.36, 0.18], ['E5', 0.56, 0.1], ['G5', 0.68, 0.6], ['C6', 0.68, 0.6]], -13),
  'auralis.zone': () => notes('sine', [['G4', 0, 0.5], ['D5', 0.15, 0.6], ['A5', 0.3, 0.9]], -19),
  'auralis.pick': () => notes('sine', [['A5', 0, 0.05], ['E6', 0.06, 0.1]], -18),
  'auralis.quest': () => notes('triangle', [['D5', 0, 0.12], ['A5', 0.14, 0.12], ['F#5', 0.28, 0.12], ['D6', 0.42, 0.5]], -15),
  'auralis.accept': () => notes('triangle', [['A4', 0, 0.08], ['D5', 0.1, 0.18]], -17),
  'auralis.coins': () => notes('square', [['B5', 0, 0.03], ['E6', 0.05, 0.04], ['B5', 0.11, 0.03], ['G#6', 0.16, 0.06]], -28),
  'auralis.wear': () => {
    swish(900, 300, 0.16, -18)
    clang(190, -36, 0.12)
  },
  'auralis.hammer': () => [0, 210, 420].forEach((wait, i) => setTimeout(() => {
    clang(250 + i * 12, -25, 0.3)
    thud('G2', -17, 0.06)
  }, wait)),
  'auralis.forge.good': () => notes('sine', [['E5', 0, 0.12], ['B5', 0.09, 0.14], ['E6', 0.18, 0.6], ['G#6', 0.18, 0.6]], -16),
  'auralis.forge.bad': () => {
    swish(1400, 200, 0.5, -15, 'white')
    thud('C2', -14, 0.2)
  },
  'auralis.asked': () => notes('sine', [['E5', 0, 0.1], ['A5', 0.12, 0.2], ['E5', 0.4, 0.1], ['A5', 0.52, 0.2]], -15),
  'auralis.bell': () => notes('sine', [['A3', 0, 1.6], ['E4', 0, 1.1], ['C#5', 0, 0.6], ['A3', 1, 1.6], ['E4', 1, 1.1]], -12),
  'auralis.feed': () => notes('sine', [['C5', 0, 0.06], ['F5', 0.1, 0.06], ['C6', 0.2, 0.14]], -17),
  'auralis.train': () => notes('triangle', [['E5', 0, 0.07], ['G5', 0.08, 0.07], ['C6', 0.16, 0.24]], -17)
}
