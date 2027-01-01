/** The music of Dig In: a slow tune on a broken fairground organ by day, and boots in the mud by night. `audio.ts` plays it. */

export type Mood = 'day' | 'night' | 'deep' | 'boss'

/** One bar: sixteen steps of bass, of chords, of melody and of drums. A dot is silence; notes are written as `D2`. */
interface Bar { bass: string; stab: string; tune?: string; drums: string }
const bar = (bass: string, stab: string, drums: string, tune?: string): Bar => ({ bass, stab, drums, tune })
export const PIECES: Record<Mood, { bpm: number; bars: Bar[] }> = {
  day: { bpm: 92, bars: [
    bar('D2 . . . . . A2 . D2 . . . A1 . . .', '. . . . F3,A3 . . . . . . . F3,A3 . . .', 'k . h . . . h . k . h . . . h .', 'A4 . . . D5 . . . C5 . A4 . F4 . . .'),
    bar('G1 . . . . . D2 . G1 . . . D2 . . .', '. . . . G3,A#3 . . . . . . . G3,A#3 . . .', 'k . h . . . h . k . h . . . h .', 'G4 . . . A#4 . A4 . G4 . . . . . . .'),
    bar('A1 . . . . . E2 . A1 . . . E2 . . .', '. . . . G3,C#4 . . . . . . . G3,C#4 . . .', 'k . h . . . h . k . h . . . h .', 'E4 . . . G4 . . . A4 . G4 . E4 . C#4 .'),
    bar('D2 . . . . . A1 . D2 . F2 . E2 . C#2 .', '. . . . F3,A3 . . . . . . . . . . .', 'k . h . . . h . k . h . s . h .', 'D4 . . . . . . . . . . . . . . .'),
    bar('A#1 . . . . . F2 . A#1 . . . F2 . . .', '. . . . D3,F3 . . . . . . . D3,F3 . . .', 'k . h . . . h . k . h . . . h .', 'D5 . . . F5 . . . E5 . D5 . C5 . . .'),
    bar('F1 . . . . . C2 . F1 . . . C2 . . .', '. . . . A3,C4 . . . . . . . A3,C4 . . .', 'k . h . . . h . k . h . . . h .', 'A4 . . . C5 . . . A4 . . . . . . .'),
    bar('G1 . . . . . D2 . A1 . . . E2 . . .', '. . . . G3,A#3 . . . . . . . G3,C#4 . . .', 'k . h . . . h . k . h . . . h .', 'A#4 . . . A4 . G4 . A4 . . . G4 . E4 .'),
    bar('D2 . . . A1 . . . D2 . . . . . . .', '. . . . F3,A3 . . . . . . . . . . .', 'k . h . . . h . k . . . s . s s', 'D4 . . . . . . . . . . . . . . .')
  ] },
  night: { bpm: 124, bars: [
    bar('D2 . D2 D2 . . D2 . F2 . . . E2 . C2 .', '. . . . . . . . . . . . . . . .', 'k . h . s . h . k . h h s . h .'),
    bar('D2 . D2 D2 . . D2 . A1 . . . C2 . C#2 .', '. . . . . . . . . . . . . . . .', 'k . h . s . h . k . h h s . h s'),
    bar('D2 . D2 D2 . . D2 . F2 . . . E2 . C2 .', 'D3,F3 . . . . . . . . . . . C3,E3 . . .', 'k . h . s . h . k . h h s . h .', 'D4 . . . . . . . . . . . C#4 . . .'),
    bar('A#1 . A#1 A#1 . . A#1 . A1 . . . A1 . C#2 .', 'D3,F3 . . . . . . . C#3,E3 . . . . . . .', 'k . h . s . h . k . h h s . s s', 'F4 . . . E4 . . . C#4 . . . . . . .'),
    bar('G1 . G1 G1 . . G1 . A#1 . . . A1 . G1 .', 'A#2,D3 . . . . . . . . . . . . . . .', 'k . h . s . h . k . h h s . h .', 'G4 . . . . . A#4 . A4 . . . G4 . . .'),
    bar('A1 . A1 A1 . . A1 . C#2 . . . E2 . G2 .', 'C#3,E3 . . . . . . . . . . . . . . .', 'k . h . s . h . k . h h s . h s', 'E4 . . . . . . . . . . . . . . .')
  ] },
  deep: { bpm: 138, bars: [
    bar('D2 D2 . D2 . D2 . D2 F2 . F2 . E2 . C2 .', 'D3,F3,A3 . . . . . D3,F3 . . . . . . . . .', 'k . h h s . h k k . h h s . h h', 'D5 . . . C5 . A4 . . . F4 . . . . .'),
    bar('D2 D2 . D2 . D2 . D2 A#1 . A#1 . A1 . A1 .', '. . . . . . . . D3,F3 . . . C#3,E3 . . .', 'k . h h s . h k k . h h s . s s', 'A4 . . . . . . . A#4 . . . A4 . . .'),
    bar('G1 G1 . G1 . G1 . G1 A#1 . A#1 . D2 . G1 .', 'A#2,D3,G3 . . . . . A#2,D3 . . . . . . . . .', 'k . h h s . h k k . h h s . h h', 'G4 . . . A#4 . D5 . . . C5 . A#4 . . .'),
    bar('A1 A1 . A1 . A1 . A1 C#2 . C#2 . E2 . G2 .', 'C#3,E3,A3 . . . . . . . C#3,G3 . . . . . . .', 'k . h h s . h k k . s . s . s s', 'A4 . . . G4 . . . E4 . . . C#4 . . .'),
    bar('D2 D2 . D2 . D2 . D2 C2 . C2 . A1 . C2 .', '. . . . . . . . . . . . . . . .', 'k . h h s . h k k . h h s . h h'),
    bar('A#1 A#1 . A#1 . A#1 . A#1 F2 . F2 . D2 . A#1 .', 'D3,F3,A#3 . . . . . D3,F3 . . . . . . . . .', 'k . h h s . h k k . h h s . h h', 'F4 . . . D4 . F4 . A#4 . . . A4 . . .'),
    bar('D#2 D#2 . D#2 . D#2 . D#2 G1 . G1 . A#1 . D#2 .', 'D#3,G3,A#3 . . . . . . . D#3,G3 . . . . . . .', 'k . h h s . h k k . h h s . s h', 'G4 . . . A#4 . . . D#5 . . . D5 . A#4 .'),
    bar('A1 A1 . A1 . A1 . A1 A1 A1 . A1 C#2 C#2 E2 E2', 'C#3,E3,G3 . . . . . . . . . . . C#3,E3,A3 . . .', 'k . h h s . h k k . s . s s s s', 'C#5 . . . . . . . A4 . G4 . E4 . C#4 .')
  ] },
  boss: { bpm: 152, bars: [
    bar('D1 . D2 . D1 . D2 . D1 . D2 D#2 . D2 . C#2', 'D3,G#3 . . . . . . . . . D3,G#3 . . . . .', 'k . s . k . s . k k s . k . s s', 'G#4 . . . A4 . . . . . D5 . . . C#5 .'),
    bar('D1 . D2 . D1 . D2 . F1 . F2 . G#1 . A1 .', 'F3,A3 . . . . . . . . . . . . . . .', 'k . s . k . s . k k s . k . s s', 'F4 . . . . . . . . . . . . . . .'),
    bar('A#1 . A#2 . A#1 . A#2 . A1 . A2 . A1 . G#1 .', 'D3,F3,A#3 . . . . . . . C#3,E3,A3 . . . . . . .', 'k . s . k . s . k k s . k . s s', 'D5 . . . F5 . . . E5 . . . C#5 . . .'),
    bar('D1 . D2 . D1 . D2 . D1 D1 D2 D2 D#1 D#1 E1 E1', 'D3,F3,A3 . . . . . . . . . . . . . . .', 'k . s . k . s . k k s k s k s s', 'D5 . . . . . . . . . . . . . . .'),
    bar('F1 . F2 . F1 . F2 . F1 . F2 F#2 . F2 . E2', 'F3,B3 . . . . . . . . . F3,B3 . . . . .', 'k . s . k . s . k k s . k . s s', 'B4 . . . C5 . . . . . F5 . . . E5 .'),
    bar('F1 . F2 . F1 . F2 . D#1 . D#2 . C1 . C2 .', 'F3,G#3,C4 . . . . . . . D#3,G3 . . . . . . .', 'k . s . k . s . k k s . k . s s', 'G#4 . . . . . . . G4 . . . . . . .'),
    bar('A#1 . A#2 . A#1 . A#2 . G1 . G2 . A1 . A2 .', 'D3,F3,A#3 . . . . . . . D3,G3 . . . C#3,E3 . . .', 'k . s . k . s . k k s . k . s s', 'F5 . . . D5 . . . A#4 . . . C#5 . . .'),
    bar('A1 . A2 . A1 . A2 . A1 A1 A2 A2 G#1 G#1 D#1 D#1', 'C#3,E3,G3 . . . . . . . . . . . . . . .', 'k . s . k . s . k k s k s s s s', 'E5 . . . C#5 . . . A4 . G#4 . A4 . . .')
  ] }
}

/** Every bar has sixteen steps, or the band falls apart. For the test. */
export const wrong = () => Object.entries(PIECES).flatMap(([name, { bars }]) => bars.flatMap((one, i) => [one.bass, one.stab, one.drums, one.tune ?? one.bass].some(line => line.split(' ').length !== 16) ? [`${name} ${i}`] : []))
