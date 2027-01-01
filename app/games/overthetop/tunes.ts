import type { Tune } from './score'

/**
 * What people really sang, whistled and played in those years, taken from the sheet music of the time. The writers died long ago,
 * so the tunes belong to everybody. The melodies are theirs, note for note; the other voices are written for this band.
 */
export type TuneName = 'tipperary' | 'mademoiselle' | 'packup' | 'bogey' | 'overthere' | 'homefires' | 'mars' | 'silent' | 'victory' | 'defeat'

/** Boots on the road, a street drummer, and the whole drum corps. Eight marks in a bar of two beats. */
const BOOTS = 'o...o...', STREET = 'o...o... / ..x-..x-|..x-x-x-|..x-..x-|..x-====', CORPS = 'o...o...|o...o...|o...o...|o...o.o. / x.x-x.x-|x-x-x.x-|x.x-x.x-|x-x-x===|x.x-x.x-|x-x-x.x-|x.xxx.x-|x.====== / *.......|........|........|........|........|........|........|........'
const ROLL = 'o...o...|o.o.o... / x.x-x.x-|x.======'
const JIG = 'o..o.. / ..x..x|..x..x|..x..x|..x.xx', REEL = 'o..o.. / x.xx.x|x.xxxx|x.xx.x|x.x=== / *.....|......|......|......|......|......|......|......'

/** Holst's five beats that never stop: three quick ones and five slow ones */
const beat = (note: string) => [1 / 3, 1 / 3, 1 / 3, 1, 1, 0.5, 0.5, 1].map(long => `${note}:${long}`).join(' ')
const times = (count: number, bar: string) => Array(count).fill(bar).join(' | ')
/** Chords of the brass that climb in step, all voices together */
const climb = (a: string, b: string, c: string, d: string, e: string, f: string, g: string) => `${a}:1.5 ${b}:.5 ${c}:1.5 ${b}:.5 ${a}:1~ | ${a}:.5 ${d}:.5 ${e}:1.5 ${f}:.5 ${g}:1.5 ${f}:.5`
const HIGH = climb('Ab3', 'G3', 'Gb3', 'Bb3', 'C4', 'D4', 'Eb4'), MIDDLE = climb('F3', 'E3', 'Eb3', 'G3', 'A3', 'B3', 'C4'), LOW = climb('Db3', 'C3', 'B2', 'Eb3', 'F3', 'G3', 'Ab3')
const brass = (climbing: string) => `${times(11, 'r:5')} | ${climbing} | ${climbing} | ${times(3, 'r:5')} | ${climbing} | ${times(4, 'r:5')}`

export const TUNES: Record<TuneName, Tune> = {
  /** It's a Long Way to Tipperary, Jack Judge and Harry Williams, 1912: the chorus */
  tipperary: {
    bpm: 118, beats: 2, pickup: 1,
    chords: `r:1 | Bb:2 | Bb:2 | Bb:2 | Bb:2 | Eb:2 | Eb:2 | Bb:2 | Bb:2 | Bb:2 | Bb:2 | Bb:2 | Gm:1 G7:1 | C7:2 | C7:2 | F7:2
      | F7:2 | Bb:2 | Bb:2 | Bb:2 | Bb:2 | Eb:2 | Eb:1 Am7b5:1 | D:2 | D:2 | Bb:2 | Bb:2 | Bbdim7:2 | Bb:2 | Gm:2 | C7:1 F7:1 | Bb:2 | Bb:1`,
    lines: {
      song: `D4:.5 Eb4:.5 | F4:1 F4:1~ | F4:.5 F4:.5 G4:.5 A4:.5 | Bb4:1 D5:1~ | D5:1 D5:.5 C5:.5 | Bb4:1 G4:1~ | G4:1 Bb4:1 | F4:2~
        | F4:.5 r:.5 Bb4:.5 D4:.5 | F4:1 F4:1~ | F4:.5 F4:.5 G4:.5 A4:.5 | Bb4:1 D5:1~ | D5:1 Bb4:.5 B4:.5 | C5:1 G4:1 | A4:1 Bb4:1 | C5:2~
        | C5:1 r:1 | F4:1 F4:1~ | F4:1 G4:.5 A4:.5 | Bb4:1 D5:1~ | D5:1 r:1 | Eb5:1 G4:1 | Bb4:1 C5:1 | D5:2~
        | D5:.5 r:.5 Bb4:.5 C5:.5 | D5:1 D5:1 | D5:.5 Bb4:.5 C5:.5 Bb4:.5 | G4:2 | F4:1 Bb4:1 | D5:1 Bb4:1~ | Bb4:1 C5:1 | Bb4:2~ | Bb4:.5 r:.5`,
      low: `r:1 | D3:2 | F3:2 | Bb3:2 | Ab3:2 | G3:2 | Eb3:1 G3:1 | F3:1 F3:.5 G3:.5 | A3:.5 Bb3:1 F3:.5 | D3:2 | F3:2 | Bb3:2 | Bb3:1 B3:1 | C4:2 | Bb3:2 | A3:1 G3:1
        | F3:1 Eb3:1 | D3:2 | F3:2 | Bb3:2 | Ab3:2 | G3:2 | G3:1 Eb3:1 | Gb3:1 A3:1 | D4:1 C4:1 | Bb3:2 | F3:2 | E3:2 | D3:1 F3:1 | G3:2 | E3:1 Eb3:1 | D3:2 | Bb2:1`,
      fife: `r:1 | r:2 | r:2 | r:1 F5:.25 G5:.25 A5:.25 Bb5:.25 | D6:1 r:1 | r:1 G5:.25 A5:.25 Bb5:.25 C6:.25 | Eb6:1 D6:.5 C6:.5 | D6:.5 Bb5:.25 C6:.25 D6:.5 Bb5:.5
        | F5:1 r:1 | r:2 | r:2 | r:1 F5:.25 G5:.25 A5:.25 Bb5:.25 | D6:1 r:1 | E6:.5 C6:.5 G5:.5 C6:.5 | E6:1 D6:1 | C6:.5 A5:.25 Bb5:.25 C6:.5 D6:.5
        | Eb6:.5 C6:.5 A5:.5 F5:.5 | r:2 | r:2 | r:1 F5:.25 G5:.25 A5:.25 Bb5:.25 | D6:.25 Eb6:.25 D6:.25 C6:.25 Bb5:1 | Eb6:.5 D6:.5 C6:.5 Bb5:.5 | G5:1 A5:1 | D6:.5 C6:.25 D6:.25 A5:.5 Gb5:.5
        | A5:1 r:1 | D6:.5 F6:.5 D6:.5 Bb5:.5 | D6:.5 F6:.5 D6:.5 Bb5:.5 | E6:.5 Db6:.5 Bb5:.5 G5:.5 | F5:1 D6:1 | D6:.25 Eb6:.25 D6:.25 C6:.25 Bb5:.5 D6:.5 | C6:.5 E6:.5 C6:.5 A5:.5 | Bb5:.25 C6:.25 D6:.25 Eb6:.25 F6:1 | Bb5:.5 r:.5`
    },
    intro: ROLL,
    rounds: [
      { play: [['whistler', 'song', 12], ['trombone', 'low', 0, 0.35]], back: 'stroll', drums: BOOTS },
      { play: [['clarinet', 'song', 0, 0.8], ['cornet', 'song', 0, 0.5], ['trombone', 'low', 0, 0.6]], back: 'march', drums: STREET },
      { play: [['cornet', 'song', 0, 0.9], ['clarinet', 'song/2', 0, 0.7], ['trombone', 'low', 0, 0.8], ['piccolo', 'fife', 0, 0.8]], back: 'march', drums: CORPS }
    ]
  },

  /** Mademoiselle from Armentières, which nobody admits to have written. In six eighths, so a beat here is a quarter: three in a bar. */
  mademoiselle: {
    bpm: 166, beats: 3, pickup: 0,
    chords: 'F:3 | F:3 | C7:3 | C7:3 | C7:3 | C7:3 | F:3 | F:3 | F:1.5 D7:1.5 | Gm:1.5 C7:1.5 | F:1.5 G7:1.5 | C7:3 | C7:3 | G7:1.5 C7:1.5 | F:1.5 C7:1.5 | F:3',
    lines: {
      song: `F4:.5 F4:.5 F4:.5 F4:1 F4:.5 | F4:1 F4:.5 F4:1.5 | E4:2.5 F4:.5 | G4:2.5 C4:.5 | G4:.5 G4:.5 G4:.5 G4:1 G4:.5 | G4:1 G4:.5 G4:1.5 | F4:2.5 G4:.5 | A4:3
        | C5:.5 C5:.5 C5:.5 C5:1 A4:.5 | Bb4:1 Bb4:.5 Bb4:1 G4:.5 | A4:.5 A4:.5 A4:.5 A4:1 F4:.5 | G4:1 E4:.5 C4:1.5 | C5:1 D5:.5 C5:1 Bb4:.5 | A4:1.5 G4:1.5 | F4:3~ | F4:2 r:1`,
      low: `A3:1.5 C4:1.5 | A3:3 | G3:1.5 Bb3:1.5 | Bb3:3 | C4:1.5 Bb3:1.5 | G3:3 | A3:1.5 Bb3:1.5 | C4:3
        | A3:1.5 C4:1.5 | Bb3:1.5 Bb3:1.5 | A3:1.5 B3:1.5 | C4:1.5 Bb3:1.5 | E3:1.5 G3:1.5 | B3:1.5 Bb3:1.5 | A3:1.5 G3:1.5 | F3:2 r:1`,
      fife: `r:3 | r:1.5 C6:.5 D6:.5 E6:.5 | G6:.5 E6:.5 C6:.5 Bb5:1.5 | r:1.5 C6:.5 Bb5:.5 A5:.5 | G5:1.5 r:1.5 | r:1.5 G5:.5 A5:.5 Bb5:.5 | C6:1 A5:.5 C6:1 D6:.5 | F6:.5 C6:.5 A5:.5 F5:1.5
        | F6:1.5 D6:1.5 | G6:.5 F6:.5 D6:.5 E6:1.5 | F6:1 C6:.5 D6:1 B5:.5 | C6:.5 D6:.5 E6:.5 G6:1.5 | E6:1 F6:.5 E6:1 D6:.5 | B5:1.5 Bb5:1.5 | A5:.5 C6:.5 F6:.5 E6:.5 C6:.5 Bb5:.5 | A5:.5 C6:.5 E6:.5 F6:1 r:.5`
    },
    intro: '..x..x|..x=== / o..o..|o..o..',
    rounds: [
      { play: [['harmonica', 'song', 12]], back: 'jig', drums: 'o..o..' },
      { play: [['clarinet', 'song', 12, 0.8], ['trombone', 'low', 0, 0.5]], back: 'jig', drums: JIG },
      { play: [['cornet', 'song', 0, 0.85], ['clarinet', 'song/2', 12, 0.55], ['trombone', 'low', 0, 0.75]], back: 'jig', drums: JIG },
      { play: [['cornet', 'song', 0, 0.9], ['clarinet', 'song/2', 0, 0.7], ['trombone', 'low', 0, 0.8], ['piccolo', 'fife', 0, 0.7]], back: 'jig', drums: REEL }
    ]
  },

  /** Pack Up Your Troubles in Your Old Kit-Bag, Felix Powell, 1915: the chorus */
  packup: {
    bpm: 116, beats: 2, pickup: 0,
    chords: `G:2 | G:2 | G:2 | G:1 D7:1 | Em:2 | C:2 | G:2 | D7:2 | G:2 | G:2 | G:1 B7:1 | Em:2 | A7:2 | D:1 A7:1 | D7:2 | D7:2
      | G:2 | G:2 | D7:2 | D7:1 G7:1 | C:1 D7:1 | G:1 A7:1 | D7:2 | D7:2 | G:2 | G:2 | G:2 | G:1 C:1 | G/D:2 | D7:2 | G:2 | G:2`,
    lines: {
      song: `D4:1 D4:.5 E4:.5 | D4:.5 C4:.5 B3:.5 C4:.5 | D4:1 B4:1 | B4:1 A4:1 | G4:2 | E4:2 | D4:2~ | D4:2
        | D4:1 D4:.5 E4:.5 | D4:.5 C4:.5 B3:.5 C4:.5 | D4:1 B4:1 | G4:2 | A4:1 E4:1 | F#4:1 G4:1 | A4:2~ | A4:2
        | G4:1.5 A4:.5 | B4:1 G4:1 | F#4:.5 G4:.5 A4:1~ | A4:1 B4:1 | C5:1 A4:1 | B4:1 G4:1 | A4:2 | D5:2
        | D4:1 D4:.5 E4:.5 | D4:.5 C4:.5 B3:.5 C4:.5 | D4:1 D5:1 | D5:1 C5:1 | B4:2 | A4:2 | G4:2~ | G4:1 r:1`,
      low: `G3:2 | D3:2 | G3:1 B3:1 | B3:1 C4:1 | B3:2 | C4:2 | B3:1 A3:.5 G3:.5 | F#3:1 D3:1 | G3:2 | D3:2 | G3:1 F#3:1 | E3:2 | C#4:1 A3:1 | D4:1 C#4:1 | C4:1 B3:.5 A3:.5 | F#3:1 D3:1
        | B3:2 | D4:2 | C4:2 | C4:1 B3:1 | C4:1 C4:1 | B3:1 C#4:1 | D4:1 C4:1 | F#3:.5 G3:.5 A3:1 | G3:2 | D3:2 | G3:1 B3:1 | B3:1 C4:1 | B3:2 | C4:1 F#3:1 | G3:1 B3:.5 D4:.5 | G3:1 r:1`,
      fife: `r:2 | r:2 | r:1 G5:.25 A5:.25 B5:.25 C6:.25 | D6:1 C6:1 | B5:.25 C6:.25 B5:.25 A5:.25 G5:.5 B5:.5 | C6:.5 E6:.5 C6:.5 G5:.5 | B5:.5 D6:.5 B5:.5 G5:.5 | A5:.25 B5:.25 C6:.25 D6:.25 F#6:1
        | r:2 | r:2 | r:1 D#6:.5 F#6:.5 | G6:.5 E6:.5 B5:.5 G5:.5 | C#6:.5 E6:.5 C#6:.5 A5:.5 | D6:1 E6:1 | F#6:.5 D6:.5 A5:.5 D6:.5 | F#6:.25 E6:.25 D6:.25 C6:.25 A5:1
        | B5:.5 D6:.5 G6:1 | D6:.5 B5:.5 G5:1 | A5:.5 B5:.5 C6:1 | D6:1 F6:1 | E6:.5 C6:.5 D6:.5 A5:.5 | D6:.5 B5:.5 C#6:.5 E6:.5 | D6:.25 E6:.25 D6:.25 C#6:.25 D6:1 | F#6:.25 E6:.25 D6:.25 C6:.25 A5:1
        | r:2 | r:2 | r:1 G5:.25 A5:.25 B5:.25 D6:.25 | G6:1 E6:1 | D6:.5 B5:.5 G5:.5 B5:.5 | C6:.5 A5:.5 F#5:.5 A5:.5 | G5:.25 A5:.25 B5:.25 C6:.25 D6:.5 B5:.5 | G5:.5 D6:.5 G6:.5 r:.5`
    },
    intro: 'o...o...|o...o...',
    rounds: [
      { play: [['whistler', 'song', 12], ['trombone', 'low', 0, 0.3]], back: 'stroll', drums: BOOTS },
      { play: [['cornet', 'song', 0, 0.8], ['clarinet', 'song', 12, 0.5], ['trombone', 'low', 0, 0.65]], back: 'march', drums: STREET },
      { play: [['cornet', 'song', 0, 0.9], ['clarinet', 'song/2', 12, 0.55], ['trombone', 'low', 0, 0.8], ['piccolo', 'fife', 0, 0.75]], back: 'march', drums: CORPS }
    ]
  },

  /** Colonel Bogey, Kenneth Alford, 1914: the part that everybody whistles */
  bogey: {
    bpm: 116, beats: 2, pickup: 0,
    chords: `G:2 | G:2 | G:2 | G:2 | G:2 | G:2 | D7:2 | D7:2 | D7:2 | D7:2 | G:2 | G:1 C#m/G#:1 | D/A:2 | A7:2 | D7:2 | D7:2
      | G:2 | G:2 | G:2 | G:2 | G:2 | G:2 | D7:2 | D7:2 | D7:2 | D7:2 | G:2 | G:2 | C6:2 | D7:2 | G:2 | G:2`,
    lines: {
      song: `D5:.5 B4:.5 r:1 | r:.5 B4:.5 C5:.5 D5:.5 | B5:1 B5:1 | G5:2 | D5:.5 B4:.5 r:1 | r:.5 B4:.5 C5:.5 B4:.5 | D5:1 D5:1 | C5:2
        | C5:.5 A4:.5 r:1 | r:.5 A4:.5 B4:.5 C5:.5 | D5:.5 B4:.5 r:1 | r:.5 B4:.5 C#5:.75 B4:.25 | A4:.5 D5:.5 r:.5 B4:.5 | C#5:.5 A4:.5 r:.5 E5:.5 | D5:2~ | D5:2
        | D5:.5 B4:.5 r:1 | r:.5 B4:.5 C5:.5 D5:.5 | B5:1 B5:1 | G5:2 | D5:.5 B4:.5 r:1 | r:.5 B4:.5 C5:.5 B4:.5 | D5:1 D5:1 | C5:2
        | C5:.5 A4:.5 r:1 | r:.5 E5:.5 F#5:.5 E5:.5 | G5:.5 D5:.5 r:1 | r:.5 D5:.5 C5:.5 B4:.5 | A4:.5 E5:1 G4:.5 | F#4:.5 D5:1 F#5:.5 | G5:2 | r:2`,
      low: `r:1 G3:.5 B3:.5 | D4:1 r:1 | G3:1 F#3:1 | E3:.5 F#3:.5 G3:1 | r:1 G3:.5 B3:.5 | D4:1 r:1 | C4:1 B3:1 | A3:.5 B3:.5 C4:1
        | r:1 F#3:.5 A3:.5 | D4:1 r:1 | r:1 G3:.5 B3:.5 | D4:1 C#4:1 | D4:1 F#3:1 | E3:1 G3:1 | F#3:.5 G3:.5 A3:.5 B3:.5 | C4:.5 B3:.5 A3:.5 F#3:.5
        | r:1 G3:.5 B3:.5 | D4:1 r:1 | G3:1 F#3:1 | E3:.5 F#3:.5 G3:1 | r:1 G3:.5 B3:.5 | D4:1 r:1 | C4:1 B3:1 | A3:.5 B3:.5 C4:1
        | r:1 F#3:.5 A3:.5 | D4:1 r:1 | r:1 G3:.5 B3:.5 | D4:1 r:1 | E3:1 A3:1 | C4:1 A3:1 | B3:.5 D4:.5 G3:1 | r:.5 D3:.5 G2:.5 r:.5`,
      fife: `r:1 B5:.25 C6:.25 B5:.25 A5:.25 | G5:1 r:1 | D6:.5 G6:.5 D6:.5 B5:.5 | G5:.25 A5:.25 B5:.25 C6:.25 D6:1 | r:1 B5:.25 C6:.25 B5:.25 A5:.25 | G5:1 r:1 | F#6:.5 D6:.5 A5:.5 D6:.5 | F#6:.25 E6:.25 D6:.25 C6:.25 A5:1
        | r:1 A5:.25 B5:.25 A5:.25 G5:.25 | F#5:1 r:1 | r:1 B5:.25 C6:.25 B5:.25 A5:.25 | G5:1 r:1 | F#6:1 D6:1 | E6:1 C#6:1 | D6:.25 E6:.25 F#6:.25 E6:.25 D6:.5 A5:.5 | F#5:.25 A5:.25 D6:.25 F#6:.25 A6:1
        | r:1 B5:.25 C6:.25 B5:.25 A5:.25 | G5:1 r:1 | D6:.5 G6:.5 D6:.5 B5:.5 | G5:.25 A5:.25 B5:.25 C6:.25 D6:1 | r:1 B5:.25 C6:.25 B5:.25 A5:.25 | G5:1 r:1 | F#6:.5 D6:.5 A5:.5 D6:.5 | F#6:.25 E6:.25 D6:.25 C6:.25 A5:1
        | r:1 A5:.25 B5:.25 A5:.25 G5:.25 | F#5:1 r:1 | r:1 B5:.25 C6:.25 D6:.25 E6:.25 | D6:1 r:1 | E6:.5 C6:.5 G5:.5 E6:.5 | D6:.5 F#6:.5 D6:.5 A5:.5 | B5:.25 C6:.25 D6:.25 F#6:.25 G6:1 | r:.5 D6:.5 G6:.5 r:.5`
    },
    intro: 'o...o...|o...o...',
    rounds: [
      { play: [['whistler', 'song'], ['friend', 'song/2', 0, 0.55]], drums: BOOTS },
      { play: [['whistler', 'song'], ['friend', 'song/2', 0, 0.6], ['trombone', 'low', 0, 0.5]], back: 'march', drums: STREET },
      { play: [['cornet', 'song', 0, 0.85], ['clarinet', 'song/2', 0, 0.75], ['trombone', 'low', 0, 0.8], ['piccolo', 'fife', 0, 0.7]], back: 'march', drums: CORPS }
    ]
  },

  /** Over There, George M. Cohan, 1917: the chorus */
  overthere: {
    bpm: 122, beats: 2, pickup: 1,
    chords: `r:1 | Bb:2 | Bb:2 | Bb:2 | Bb:2 | Bb:2 | Bb:2 | Bb:2 | Bb:1 F7:1 | Eb:1 Bbaug:1 | F7:2 | Bb:1 F#dim7:1 | Gm:2 | F:1 F#dim7:1 | Gm:1 C7:1 | F7:2
      | F7:2 | Bb:2 | Bb:2 | Bb:2 | Bb:2 | Bb:2 | Bb:2 | Bb:2 | Bb:1 F7:1 | Bb:2 | Bb:2 | F7:2 | F7:2 | Bb:1 Bb7:1 | Eb:1 Gb7:1 | F7:2 | Bb:1`,
    lines: {
      song: `D5:.5 F4:.5 | Bb4:2~ | Bb4:.5 r:.5 D5:.5 F4:.5 | Bb4:2~ | Bb4:.5 r:.5 D5:.5 F4:.5 | Bb4:1 D5:.5 F4:.5 | Bb4:1 D5:.5 F4:.5 | Bb4:2~
        | Bb4:.5 r:.5 C5:.5 D5:.5 | Eb5:1 D5:1 | C5:.5 F5:1 Eb5:.5 | D5:1 C5:1 | Bb4:.5 D5:1 Bb4:.5 | A4:1 C5:1 | Bb4:.5 A4:.5 Bb4:.5 G4:.5 | C5:2~
        | C5:.5 r:.5 D5:.5 F4:.5 | Bb4:2~ | Bb4:.5 r:.5 D5:.5 F4:.5 | Bb4:2~ | Bb4:.5 r:.5 D5:.5 F4:.5 | Bb4:1 D5:.5 F4:.5 | Bb4:1 D5:.5 F4:.5 | Bb4:2~
        | Bb4:.5 r:.5 D5:.5 C5:.5 | Bb4:2 | F4:.5 D5:.5 C5:.5 Bb4:.5 | C5:2 | F4:1 G4:.5 A4:.5 | Bb4:1 Bb4:1 | Bb4:1 Bb4:.5 Bb4:.5 | Bb4:.5 A4:.5 G4:.5 A4:.5 | Bb4:1`,
      low: `r:1 | r:1 D4:.5 F3:.5 | Bb3:1 r:1 | r:1 D4:.5 F3:.5 | Bb3:1 r:1 | D3:1 F3:1 | D3:1 F3:1 | Bb3:1 A3:.5 G3:.5 | F3:1 A3:1 | G3:1 F#3:1 | A3:1 C4:1 | Bb3:1 A3:1 | G3:2 | A3:1 A3:1 | Bb3:1 E3:1 | F3:1 A3:.5 C4:.5
        | Eb4:.5 C4:.5 A3:1 | r:1 D4:.5 F3:.5 | Bb3:1 r:1 | r:1 D4:.5 F3:.5 | Bb3:1 r:1 | D3:1 F3:1 | D3:1 F3:1 | Bb3:1 A3:.5 G3:.5 | F3:1 A3:1 | Bb3:1 D4:1 | D4:1 Bb3:1 | A3:1 C4:1 | Eb4:1 C4:1 | D4:1 D4:1 | G3:1 Gb3:1 | F3:1 Eb3:1 | D3:1`,
      fife: `r:1 | r:1 D6:.25 Bb5:.25 F5:.25 Bb5:.25 | D6:1 r:1 | r:1 D6:.25 Bb5:.25 F5:.25 Bb5:.25 | D6:1 r:1 | r:2 | r:2 | D6:.25 Eb6:.25 D6:.25 C6:.25 Bb5:1 | r:2 | G6:1 F#6:1 | F6:.5 A5:.5 C6:.5 A5:.5 | Bb5:1 A5:1 | G5:.25 A5:.25 Bb5:.25 C6:.25 D6:1 | C6:1 Eb6:1 | D6:1 E6:1 | F6:.25 Eb6:.25 C6:.25 A5:.25 F5:1
        | A5:.25 Bb5:.25 C6:.25 D6:.25 Eb6:1 | r:1 D6:.25 Bb5:.25 F5:.25 Bb5:.25 | D6:1 r:1 | r:1 D6:.25 Bb5:.25 F5:.25 Bb5:.25 | D6:1 r:1 | r:2 | r:2 | D6:.25 Eb6:.25 D6:.25 C6:.25 Bb5:1 | r:2 | F6:.5 D6:.5 Bb5:.5 D6:.5 | F6:1 D6:1 | C6:.25 D6:.25 C6:.25 A5:.25 F5:1 | A5:1 C6:.5 Eb6:.5 | D6:1 Ab6:1 | G6:1 E6:1 | Eb6:.5 C6:.5 A5:.5 C6:.5 | Bb5:1`
    },
    intro: ROLL,
    rounds: [
      { play: [['bugle', 'song', 0, 0.7]], drums: 'o...o... / ..x-..x-' },
      { play: [['cornet', 'song', 0, 0.85], ['clarinet', 'song/2', 0, 0.7], ['trombone', 'low', 0, 0.7]], back: 'march', drums: STREET },
      { play: [['cornet', 'song', 0, 0.9], ['clarinet', 'song/2', 12, 0.55], ['trombone', 'low', 0, 0.85], ['piccolo', 'fife', 0, 0.75]], back: 'march', drums: CORPS }
    ]
  },

  /** Keep the Home Fires Burning, Ivor Novello, 1914: the chorus. Somebody in the trench has a harmonica. */
  homefires: {
    bpm: 80, beats: 4, pickup: 0,
    chords: 'G:4 | D6:2 D7:2 | Em:4 | B7#5:2 B7:2 | C:2 Am7:2 | G:4 | A7:4 | D7:4 | G:4 | D6:2 D7:2 | Em:4 | B7#5:2 B7:2 | C:2 Am7:2 | G:3 Cm6:1 | G/D:2 D7:2 | G:4',
    lines: {
      song: `B4:1.5 C5:.5 D5:1 B4:1 | B4:2 A4:2 | G4:1.5 A4:.5 B4:1 G4:1 | G4:2 F#4:2 | E4:1.5 F#4:.5 G4:1 E4:1 | D4:1 G4:1 B4:1 D5:1 | B4:2 A4:2 | A4:4
        | B4:1.5 C5:.5 D5:1 B4:1 | B4:2 A4:2 | G4:1.5 A4:.5 B4:1 G4:1 | G4:2 F#4:2 | E4:1.5 F#4:.5 G4:1 E4:1 | D4:1 G4:1 B4:1 D5:.75 C5:.25 | B4:2 A4:2 | G4:4`,
      low: `G3:2 B3:2 | B3:2 C4:2 | B3:4 | D#4:4 | E4:2 C4:2 | B3:4 | C#4:4 | C4:2 F#3:2 | G3:2 B3:2 | B3:2 C4:2 | B3:4 | D#4:4 | E4:2 C4:2 | B3:3 Eb4:1 | D4:2 C4:2 | B3:4`
    },
    rounds: [
      { play: [['harmonica', 'song', 0, 0.8]], back: 'night' },
      { play: [['clarinet', 'song', 0, 0.6], ['harmonica', 'song/2', 0, 0.5], ['trombone', 'low', 0, 0.28]], back: 'night' },
      { play: [['whistler', 'song', 12, 0.6], ['trombone', 'low', 0, 0.28]], back: 'night' }
    ]
  },

  /** Mars, the Bringer of War, Gustav Holst, 1914: the beat of the strings, the low theme, the climbing brass, the trumpets */
  mars: {
    bpm: 160, beats: 5, pickup: 0,
    chords: '',
    lines: {
      beat: `${times(11, beat('G3'))} | ${times(11, beat('C4'))} | ${times(2, beat('G3'))}`,
      theme: `r:5 | r:5 | G2:5~ | G2:3 D3:2 | Db3:5~ | Db3:4 r:1 | r:5 | G2:5~ | G2:3 D3:2 | Db3:3 Ab3:2 | G3:5 | ${times(11, 'r:5')} | Db3:5~ | Db3:4 r:1`,
      high: brass(HIGH), middle: brass(MIDDLE), deep: brass(LOW),
      calls: `${times(15, 'r:5')} | G5:1.5 F#5:.5 G5:1.5 E5:.5 F#5:1 | G5:1.5 F#5:.5 G5:1.5 E5:.5 Eb5:1~ | Eb5:.5 E5:.5 B4:1.5 C5:.5 F#4:1.5 G4:.5 | r:5 | r:5
        | C5:1 C5:1 C5:1 C5:1/3 B4:1/3 C5:1/3 C5:1/3 B4:1/3 C5:1/3 | Eb5:2 C5:.75 C5:.25 Eb5:2 | r:5 | r:5`,
      echo: `${times(15, 'r:5')} | E5:1.5 D#5:.5 E5:1.5 C#5:.5 D#5:1 | E5:1.5 D#5:.5 E5:1.5 C5:.5 B4:1~ | B4:.5 C5:.5 B3:1.5 C4:.5 F#3:1.5 G3:.5 | r:5 | r:5
        | G4:1 G4:1 G4:1 G4:1/3 F#4:1/3 G4:1/3 G4:1/3 F#4:1/3 G4:1/3 | Bb4:2 G4:.75 G4:.25 Bb4:2 | r:5 | r:5`
    },
    rounds: [{
      play: [['strings', 'beat', 0, 0.85], ['basses', 'beat', -12, 0.9], ['timpani', 'beat', -12, 0.6], ['trombone', 'theme', 0, 0.95], ['tuba', 'theme', 0, 0.8], ['cornet', 'high', 12, 0.8], ['trombone', 'high', 0, 0.8], ['horns', 'middle', 0, 0.9], ['horns', 'middle', 12, 0.6], ['horns', 'deep', 0, 0.9], ['cornet', 'calls', 0, 0.9], ['bugle', 'echo', 0, 0.6]],
      drums: `${times(10, '.....').replaceAll(' ', '')}|..===|*....|.....|*....|.....|*....|.....|..===|*....|.....|*.x.x|*.===|*....|..===`
    }]
  },

  /** Silent Night, Franz Xaver Gruber, 1818. Both sides knew it, and that is how it started. */
  silent: {
    bpm: 62, beats: 3, pickup: 0,
    chords: 'C:3 | C:3 | G7:3 | C:3 | F:3 | C:3 | F:3 | C:3 | G7:3 | C:3 | C:1.5 G7:1.5 | C:3',
    lines: {
      song: `G4:.75 A4:.25 G4:.5 E4:1.5 | G4:.75 A4:.25 G4:.5 E4:1.5 | D5:1 D5:.5 B4:1.5 | C5:1 C5:.5 G4:1.5 | A4:1 A4:.5 C5:.75 B4:.25 A4:.5 | G4:.75 A4:.25 G4:.5 E4:1.5
        | A4:1 A4:.5 C5:.75 B4:.25 A4:.5 | G4:.75 A4:.25 G4:.5 E4:1.5 | D5:1 D5:.5 F5:.75 D5:.25 B4:.5 | C5:1.5 E5:1 r:.5 | C5:.75 G4:.25 E4:.5 G4:.75 F4:.25 D4:.5 | C4:3`,
      second: `E4:.75 F4:.25 E4:.5 C4:1.5 | E4:.75 F4:.25 E4:.5 C4:1.5 | G4:1 G4:.5 F4:1.5 | E4:1 E4:.5 E4:1.5 | F4:1 F4:.5 A4:.75 G4:.25 F4:.5 | E4:.75 F4:.25 E4:.5 C4:1.5
        | F4:1 F4:.5 A4:.75 G4:.25 F4:.5 | E4:.75 F4:.25 E4:.5 C4:1.5 | G4:1 G4:.5 B4:.75 G4:.25 F4:.5 | E4:1.5 G4:1 r:.5 | E4:1 C4:.5 B3:.75 D4:.25 B3:.5 | C4:3`
    },
    rounds: [
      { play: [['harmonica', 'song', 0, 0.8], ['clarinet', 'second', 0, 0.35]], back: 'carol' },
      { play: [['bells', 'song', 12, 0.75]] },
      { play: [['cornet', 'song', 0, 0.45], ['clarinet', 'second', 0, 0.55], ['bells', 'song', 12, 0.45]], back: 'carol', rest: 3 }
    ]
  },

  /** The end of Tipperary, with everybody who can still play */
  victory: {
    bpm: 124, beats: 2, pickup: 1,
    chords: 'r:1 | Bb:2 | Bb:2 | Bbdim7:2 | Bb:2 | Gm:2 | C7:1 F7:1 | Bb:2 | Bb:1 F7:1 | Bb:2',
    lines: {
      song: 'Bb4:.5 C5:.5 | D5:1 D5:1 | D5:.5 Bb4:.5 C5:.5 Bb4:.5 | G4:2 | F4:1 Bb4:1 | D5:1 Bb4:1~ | Bb4:1 C5:1 | Bb4:2~ | Bb4:1 F4:.5 A4:.5 | Bb4:2',
      low: 'D4:.5 C4:.5 | Bb3:2 | F3:2 | E3:2 | D3:1 F3:1 | G3:2 | E3:1 Eb3:1 | D3:1 F3:.5 Ab3:.5 | G3:1 Eb3:1 | D3:2',
      fife: 'r:1 | D6:.5 F6:.5 D6:.5 Bb5:.5 | D6:.5 F6:.5 D6:.5 Bb5:.5 | E6:.5 Db6:.5 Bb5:.5 G5:.5 | F5:1 D6:1 | D6:.25 Eb6:.25 D6:.25 C6:.25 Bb5:.5 D6:.5 | C6:.5 E6:.5 C6:.5 A5:.5 | Bb5:.25 C6:.25 D6:.25 Eb6:.25 F6:1 | D6:.5 Bb5:.5 C6:.5 Eb6:.5 | D6:2'
    },
    intro: 'x.====== / ..o...o.',
    rounds: [{ play: [['cornet', 'song', 0, 1], ['clarinet', 'song/2', 0, 0.8], ['trombone', 'low', 0, 0.9], ['piccolo', 'fife', 0, 0.9]], back: 'march', drums: 'o...o... / x.x-x.x-|x-x-x.x-|x.x-x.x-|x.======|x.x-x.x-|x-x-x.x-|x-x-x.x-|x.======|x....... / *.......|........|........|........|*.......|........|*.......|........|*.......' }]
  },

  /** How the Last Post ends: a bugle on its own. It holds the long notes for as long as it likes. A bugle in B flat sounds a tone lower than written. */
  defeat: {
    bpm: 64, beats: 2, pickup: 0,
    chords: '',
    lines: { song: 'G5:1 E5:.5 C5:.5 G5:1 E5:.5 C5:.5 G4:1 G4:.75 G4:.25 G4:1.5 r:.5 C4:.5 G4:4 r:.5 C4:.5 G4:4 r:.5 G4:1 G4:.75 G4:.25 C5:3 E5:5' },
    rounds: [{ play: [['bugle', 'song', -2, 0.8]] }]
  }
}
