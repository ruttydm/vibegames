import type { Cue } from './raid'

/** Milliseconds before the burglars move: everybody sees where the traps are. That is half the fun. */
export const INTRO = 4200
/** And after it: what it came to */
export const CURTAIN = 4200
/** One tile of a slide */
export const GLIDE = 105

const SPRING = { marbles: 520, board: 520, paint: 760, spring: 480, iron: 1050, knob: 1150, honey: 700, duck: 650 }
/** How long something takes on the screen */
export function lasts(cue: Cue): number {
  switch (cue.cue) {
    case 'beat': return cue.acts.some(({ act }) => act === 'look') ? 760 : cue.acts.some(({ act }) => act === 'walk') ? 340 : 300
    case 'spring': return SPRING[cue.kind]
    case 'slide': return (cue.path.length - 1) * GLIDE + 40
    case 'fly': return 900
    case 'crash': return 620
    case 'tumble': return 420
    case 'chute': return 950
    case 'bowl': return 560
    // A good chain may sink in.
    case 'rest': return cue.links > 2 ? 1700 : 600
    case 'grab': return 420
    case 'help': return 480
    case 'out': return 1500
    case 'home': return 900
    case 'hurry': return 800
    case 'late': return 2400
  }
}
export const reel = (cues: readonly Cue[]) => cues.reduce((sum, cue) => sum + lasts(cue), 0)
export const filmOf = (cues: readonly Cue[]) => INTRO + reel(cues) + CURTAIN
