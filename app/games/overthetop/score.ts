/** Reads the notes in tunes.ts and writes out what everybody in the band plays. It makes no sound itself: that is band.ts. */

/** Who can play a melody, one note at a time, and who plays chords. */
export type Player = 'cornet' | 'trombone' | 'clarinet' | 'piccolo' | 'whistler' | 'friend' | 'harmonica' | 'tuba' | 'bugle' | 'strings' | 'basses'
export type Section = 'horns' | 'choir' | 'bells' | 'guitar'
export type Drum = 'bass' | 'snare' | 'ghost' | 'roll' | 'crash' | 'timpani'
/** What goes under a melody: a march on the street, one in six eighths, a stroll with a guitar, a quiet night, a Christmas carol. */
export type Style = 'march' | 'jig' | 'stroll' | 'night' | 'carol'
export interface Tune {
  /** Beats a minute, beats in a bar, and beats before the first bar */
  bpm: number; beats: number; pickup: number
  /** Written like a melody: `Bb:2 | Eb:1 F7:1`. Empty for a bugle on its own. */
  chords: string
  lines: Record<string, string>
  /** Drums before the first round */
  intro?: string
  /** Who plays what each time around: [who, line, semitones up, how loud]. `name/2` is a second voice under that line, made from the chords. */
  rounds: { play: [Player | Section | 'timpani', string, number?, number?][]; back?: Style; drums?: string; rest?: number }[]
}
/** Something to play, on a beat counted from the start of the tune */
export interface Sound { at: number; who: Player | Section | Drum; note: string; long: number; loud: number }

const NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'], FLATS: Record<string, string> = { 'C#': 'Db', 'D#': 'Eb', 'F#': 'Gb', 'G#': 'Ab', 'A#': 'Bb', 'Cb': 'B', 'Fb': 'E', 'E#': 'F', 'B#': 'C' }
const KINDS: Record<string, number[]> = { '': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'm7': [0, 3, 7, 10], 'm7b5': [0, 3, 6, 10], 'dim7': [0, 3, 6, 9], 'aug': [0, 4, 8], '7#5': [0, 4, 8, 10], '6': [0, 4, 7, 9], 'm6': [0, 3, 7, 9] }
const pitch = (name: string) => NOTES.indexOf(FLATS[name] ?? name)
export const midi = (note: string) => {
  const [, name, octave] = /^([A-G][b#]?)(-?\d)$/.exec(note)!
  return pitch(name!) + 12 * (Number(octave) + 1)
}
const named = (n: number) => NOTES[((n % 12) + 12) % 12]! + (Math.floor(n / 12) - 1)
/** A chord by its name, as steps above its root. An unknown name is a mistake in tunes.ts. */
export function chord(name: string) {
  const [, root, kind, bass] = /^([A-G]b?(?![#b])|[A-G]#)([^/]*)(?:\/([A-G][b#]?))?$/.exec(name)!, base = pitch(root!)
  return { base, steps: KINDS[kind!]!, low: bass ? pitch(bass) : base }
}
/** `G4:1.5 A4:1/2 | E4:3` as notes with their beats. `r` is silence, and `~` holds a note on into the next one. */
export function read(text: string) {
  const notes: { at: number; note: string; long: number }[] = []
  let at = 0, tied = false
  for (const word of text.split(/[\s|]+/).filter(Boolean)) {
    const [note, time] = word.replace('~', '').split(':'), [a, b = 1] = time!.split('/').map(Number), long = a! / b
    if (tied) notes.at(-1)!.long += long
    else notes.push({ at, note: note!, long })
    tied = word.endsWith('~')
    at += long
  }
  return notes
}
export const length = (text: string) => Math.round(read(text).reduce((sum, one) => sum + one.long, 0) * 1000) / 1000
/** The closest notes of a chord around a height, so the horns don't jump. */
function voices({ base, steps }: ReturnType<typeof chord>, around: number, count = 3) {
  const all = steps.flatMap(step => [3, 4, 5, 6].map(octave => (base + step) % 12 + octave * 12)).sort((a, b) => Math.abs(a - around) - Math.abs(b - around) || a - b)
  return all.slice(0, count).sort((a, b) => a - b).map(named)
}
/** A second voice: under every note of the melody, the next note of the chord that is not too close. */
function second(melody: ReturnType<typeof read>, chords: ReturnType<typeof read>) {
  return melody.map((one) => {
    const name = [...chords].reverse().find(c => c.at <= one.at + 0.001 && c.note !== 'r')?.note ?? chords.find(c => c.note !== 'r')!.note
    if (one.note === 'r') return one
    const { base, steps } = chord(name)
    let n = midi(one.note) - 3
    while (!steps.some(step => (base + step) % 12 === n % 12)) n--
    return { ...one, note: named(n) }
  })
}

/** What goes with a melody: who keeps time, and how. */
function backing(tune: Tune, style: Style, from: number, add: (sound: Sound) => void) {
  const { beats, pickup } = tune
  for (const { at, note: name, long } of read(tune.chords)) {
    if (name === 'r') continue
    const made = chord(name), root = named(made.low + (made.low < 4 ? 48 : 36)), up = (made.base + made.steps[2]!) % 12, fifth = named(up + 36)
    const put = (who: Sound['who'], note: string, beat: number, time: number, loud: number) => add({ at: from + beat, who, note, long: time, loud })
    if (style === 'night' || style === 'carol') {
      put('tuba', root, at, long * 0.95, style === 'night' ? 0.42 : 0.38)
      for (const note of voices(made, style === 'night' ? 60 : 64)) put('choir', note, at, long * 0.98, style === 'night' ? 0.34 : 0.5)
    }
    const step = style === 'jig' ? 1.5 : 1
    for (let beat = at; beat < at + long - 0.01; beat += step) {
      const place = ((beat - pickup) % beats + beats) % beats, first = place < 0.01
      // Oom on the beat, pah after it
      if (style === 'march') {
        put('tuba', first || long < 1.5 ? root : fifth, beat, 0.5, first ? 0.95 : 0.8)
        for (const note of voices(made, 62)) put('horns', note, beat + 0.5, 0.26, 0.5)
      } else if (style === 'jig') {
        put('tuba', first || long < 2 ? root : fifth, beat, 0.8, first ? 0.95 : 0.8)
        for (const note of voices(made, 62)) put('horns', note, beat + 1, 0.3, 0.5)
      } else if (style === 'stroll') {
        put('tuba', first || long < 1.5 ? root : fifth, beat, 0.7, 0.6)
        voices(made, 60).forEach((note, i) => put('guitar', note, beat + 0.5 + i * 0.015, 0.4, 0.55))
      } else if (style === 'night') {
        const [a, b, c] = voices(made, 57) as [string, string, string]
        put('guitar', place % 2 ? c : a, beat, 1, 0.5)
        put('guitar', b, beat + 0.5, 1, 0.34)
      } else {
        // A music box that turns slowly
        const turn = voices(made, 79)
        for (const half of [0, 0.5]) put('bells', turn[[0, 1, 2, 1][Math.round((place + half) * 2) % 4]!]!, beat + half, 0.9, place + half ? 0.16 : 0.26)
      }
    }
  }
}
/** Drums: every bar is split evenly over its marks. o bass, x snare, `-` a soft snare, = a roll, * a cymbal, O timpani, `.` nothing. Bars are split by | and drummers by /. */
function drums(pattern: string, tune: Tune, from: number, bars: number, add: (sound: Sound) => void) {
  for (const line of pattern.split('/').map(text => text.split('|'))) for (let bar = 0; bar < bars; bar++) {
    const text = line[bar % line.length]!.trim(), each = tune.beats / text.length
    for (let i = 0; i < text.length; i++) {
      const at = from + bar * tune.beats + i * each, mark = text[i]
      if (mark === 'o') add({ at, who: 'bass', note: 'C2', long: 0.3, loud: i ? 0.75 : 0.9 })
      else if (mark === 'x') add({ at, who: 'snare', note: '', long: 0.1, loud: 0.8 })
      else if (mark === '-') add({ at, who: 'ghost', note: '', long: 0.05, loud: 0.35 })
      else if (mark === '=') add({ at, who: 'roll', note: '', long: each, loud: 0.3 + 0.3 * i / text.length })
      else if (mark === '*') add({ at, who: 'crash', note: '', long: 2, loud: 0.7 })
    }
  }
}
/** Writes out a whole tune: every round of it, with everybody who plays along. */
export function arrange(tune: Tune): { sounds: Sound[]; beats: number } {
  const sounds: Sound[] = [], add = (sound: Sound) => void sounds.push(sound), long = length(Object.values(tune.lines)[0]!)
  const line = (name: string) => name.endsWith('/2') ? second(read(tune.lines[name.slice(0, -2)]!), read(tune.chords)) : read(tune.lines[name]!)
  let from = 0
  if (tune.intro) {
    const bars = tune.intro.split('/')[0]!.split('|').length
    drums(tune.intro, tune, 0, bars, add)
    from = bars * tune.beats - tune.pickup
  }
  for (const round of tune.rounds) {
    for (const [who, name, by = 0, loud = 0.8] of round.play) for (const one of line(name)) {
      if (one.note === 'r') continue
      // A short breath between two notes, and the first beat of a bar a bit louder
      const place = (one.at - tune.pickup) % tune.beats, heavy = Math.abs(place) < 0.01 ? 1 : place % 1 < 0.01 ? 0.9 : 0.8
      add({ at: from + one.at, who, note: named(midi(one.note) + by), long: one.long * (one.long > 1 ? 0.94 : one.long > 0.4 ? 0.86 : 0.78), loud: loud * heavy })
    }
    if (round.back) backing(tune, round.back, from, add)
    if (round.drums) drums(round.drums, tune, from + tune.pickup, Math.ceil((long - tune.pickup) / tune.beats - 0.01), add)
    from += long + (round.rest ?? 0)
  }
  return { sounds: sounds.sort((a, b) => a.at - b.at), beats: from }
}
