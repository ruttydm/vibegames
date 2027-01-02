import { LOOT } from './house'
import type { Kind } from './traps'

/** One flat shape: its path, what fills it, and how thick its outline is (4 when nothing is said, 0 for none) */
export type Shape = readonly [d: string, fill: string, line?: number]
export const INK = '#151a2e', PAPER = '#fdfaf0', SUN = '#ffcf21', RED = '#d92b1e', BLUE = '#2f7be0', ORANGE = '#f58220', GREY = '#9aa3bf', STEEL = '#c9d1e3', WOOD = '#c97f4a', HONEY = '#f2a516', PAINT = '#21a366', PINK = '#ff8fc0'
export const dot = (x: number, y: number, r: number, q = r) => `M${x - r} ${y}a${r} ${q} 0 1 0 ${2 * r} 0a${r} ${q} 0 1 0 ${-2 * r} 0Z`

/** A burglar in parts, because they all move by themselves. A tile is 100 wide, the feet are at (0, 0), and he looks to the right. */
export interface Puppet {
  name: string
  /** His colour on the plan */
  ink: string
  tail: Shape[]
  foot: Shape[]
  /** Where the two feet are */
  feet: [number, number]
  body: Shape[]
  arm: Shape[]
  shoulder: [number, number]
  head: Shape[]
  neck: [number, number]
  /** Where the eyes are, and how big */
  eyes: [number, number, number][]
  tall: number
}
export const RACCOON: Puppet = {
  name: 'Raccoon', ink: '#e8402f', tall: 112, feet: [-13, 13], shoulder: [20, -42], neck: [0, -50],
  tail: [['M-18 -18Q-50 -10 -60 -34Q-66 -60 -50 -68Q-38 -66 -38 -50Q-36 -36 -18 -36Z', GREY], ['M-62 -46L-38 -46L-37 -37L-60 -34ZM-58 -62Q-52 -69 -44 -66L-39 -56L-62 -56Z', INK, 0]],
  foot: [['M-9 -12H6V-6Q17 -7 17 1H-9Z', '#39415f']],
  body: [['M-27 -12Q-33 -52 0 -56Q33 -52 27 -12Q0 -2 -27 -12Z', PAPER], ['M-28 -42Q0 -34 28 -42L29 -33Q0 -25 -29.500 -33ZM-29 -24Q0 -16 29 -24L28 -15.500Q0 -7 -28 -15.500Z', INK, 0]],
  arm: [['M-6 -4Q2 -10 8 -2L18 16Q20 25 11 26Q3 26 0 18Z', GREY]],
  head: [
    ['M-32 -86L-36 -110Q-22 -112 -14 -98ZM32 -86L36 -110Q22 -112 14 -98Z', GREY], ['M-28 -92L-30 -103Q-24 -103 -20 -97ZM28 -92L30 -103Q24 -103 20 -97Z', PINK, 0],
    ['M-38 -70Q-40 -98 0 -100Q42 -98 42 -70Q36 -48 10 -46Q-32 -48 -38 -70Z', GREY],
    ['M-12 -58Q-10 -70 12 -70Q36 -68 36 -58Q28 -47 10 -47Q-6 -48 -12 -58Z', PAPER, 0],
    ['M-37 -72Q-34 -88 -8 -84Q4 -80 14 -82Q38 -88 42 -72Q38 -60 24 -62Q14 -62 11 -68Q4 -60 -14 -60Q-34 -60 -37 -72Z', INK, 0],
    [dot(22, -62, 6, 4.500), INK, 0], ['M22 -57V-53M14 -52Q18 -49 22 -53Q26 -49 31 -53', 'none', 3],
    ['M-28 -92Q-22 -122 4 -122Q30 -120 31 -91Q2 -100 -28 -92Z', RED], ['M-31 -88Q0 -99 34 -87L33 -96Q2 -108 -30 -97Z', '#a51c12']
  ],
  eyes: [[-9, -73, 7], [25, -73, 7]]
}
export const GOOSE: Puppet = {
  name: 'Goose', ink: '#2f7be0', tall: 146, feet: [-12, 8], shoulder: [-10, -42], neck: [18, -50],
  tail: [['M-22 -46L-52 -66Q-50 -36 -28 -26Z', PAPER]],
  foot: [['M-4 -18H4V-5L16 0V3H-8V-5H-4Z', ORANGE]],
  body: [['M-34 -40Q-36 -12 0 -11Q36 -12 34 -40Q32 -60 4 -58Q-30 -60 -34 -40Z', PAPER], ['M-33 -48Q0 -39 33 -48L35 -38Q0 -29 -35 -38ZM-33 -29Q0 -20 33 -29L29 -20Q0 -12 -28 -20Z', BLUE, 0]],
  arm: [['M-10 -6Q12 -14 24 2Q16 18 -4 16Q-16 12 -10 -6Z', PAPER], ['M6 9Q14 7 18 2M-2 12Q6 12 10 9', 'none', 3]],
  head: [
    ['M2 -48Q10 -68 4 -98Q2 -124 24 -126Q46 -126 46 -106Q46 -92 32 -88Q28 -66 36 -46Q18 -36 2 -48Z', PAPER],
    ['M43 -116Q70 -112 69 -104Q58 -97 42 -99Z', ORANGE], ['M44 -106H64', 'none', 3],
    ['M5 -113Q24 -122 46 -114L46 -101Q26 -96 4.500 -102Z', INK, 0],
    ['M3 -114Q4 -142 26 -142Q46 -140 46 -116Q24 -124 3 -114Z', BLUE], ['M0 -111Q24 -122 49 -112L48 -121Q24 -131 1 -120Z', '#1d56a8']
  ],
  eyes: [[18, -108, 6], [36, -108, 6]]
}
export const CREW = [RACCOON, GOOSE] as const

/** The one who lives here: a young goat in a nightcap. Only the head, because the rest hides. */
export const KID: Shape[] = [
  ['M-34 -44Q-66 -46 -70 -26Q-54 -14 -32 -30Z', '#f0d9b5'], ['M34 -44Q66 -46 70 -26Q54 -14 32 -30Z', '#f0d9b5'],
  ['M-36 -52Q-34 -78 0 -78Q34 -78 36 -52Q36 -26 22 -8Q0 8 -22 -8Q-36 -26 -36 -52Z', '#fff3dc'],
  ['M-19 -16Q0 -28 19 -16Q20 0 0 3Q-20 0 -19 -16Z', '#f6c9b0', 0], ['M-7 -12L-4 -8M7 -12L4 -8M-9 -4Q0 3 9 -4', 'none', 3],
  ['M-34 -62Q-30 -100 8 -104Q44 -104 58 -76Q40 -84 32 -62Q0 -74 -34 -62Z', PAINT], ['M-38 -56Q0 -72 38 -56L37 -68Q0 -84 -37 -68Z', PAPER], [dot(60, -72, 9), PAPER]
]
/** Eyes of a goat: the pupils lie on their side. */
export const KID_EYES: [number, number][] = [[-17, -38], [17, -38]]
export const kidPortrait: Shape[] = [...KID, ...KID_EYES.flatMap(([x, y]): Shape[] => [[dot(x, y, 9), SUN, 3], [`M${x - 5} ${y - 2}H${x + 5}V${y + 2}H${x - 5}Z`, INK, 0]])]

/** What lies and hangs about. Its middle is at (0, 0) and it is about 60 wide; what hangs has its rope drawn by the view. */
export const TRAPS: Record<Kind, Shape[]> = {
  marbles: ([[-20, 6, RED], [0, -8, BLUE], [18, 2, SUN], [-4, 14, PAINT], [26, 16, RED], [-28, -6, SUN], [10, 20, PINK]] as const).flatMap(([x, y, ink]): Shape[] => [[dot(x, y, 8), ink, 3], [dot(x - 2, y - 3, 2), PAPER, 0]]),
  board: [[dot(-20, 14, 7), SUN], [dot(20, 14, 7), SUN], ['M-38 -4Q-32 2 -24 3H24Q32 2 38 -4L41 1Q34 11 24 11H-24Q-34 11 -41 1Z', RED]],
  paint: [['M-20 -14Q0 -46 20 -14', 'none'], ['M-22 -14V18Q0 30 22 18V-14Z', STEEL], ['M-22 -14Q0 -24 22 -14Q0 -4 -22 -14Z', PAINT], ['M-22 -12Q-16 -8 -12 -8V6Q-8 12 -5 5V-6Q4 -5 10 -7V0Q14 5 17 -1V-10L22 -12V-2H22L20 2L-22 2Z', PAINT, 0]],
  spring: [['M-20 24H20M-18 18L18 12M-18 8L18 2M-18 -2L18 -8M-18 18L18 20M18 12L-18 8M18 2L-18 -2', 'none', 9], ['M-20 24H20M-18 18L18 12M-18 8L18 2M-18 -2L18 -8M18 12L-18 8M18 2L-18 -2', STEEL, -4], ['M-24 -18H24V-8H-24Z', BLUE]],
  iron: [['M-30 20Q-30 -8 0 -10H26V20Z', STEEL], ['M-34 20H28V27H-34Z', '#56608a'], ['M-14 -10Q-14 -28 4 -28H22Q30 -28 27 -10', 'none', 8]],
  knob: [['M-5 -6H5V14H-5Z', STEEL], [dot(0, -8, 17), RED], [dot(-5, -13, 5), SUN, 0], ['M-22 -24Q-28 -32 -22 -38M0 -32Q-6 -40 0 -46M22 -24Q16 -32 22 -38', 'none', 4]],
  honey: [['M-32 14Q-40 2 -20 0Q-10 -8 4 0Q34 -4 34 10Q36 24 8 22Q-24 28 -32 14Z', HONEY], ['M-16 -28H16V-22H-16ZM-18 -22H18L20 6Q0 12 -20 6Z', SUN], ['M-10 -14H10V-2H-10Z', PAPER, 3]],
  duck: [['M-28 4Q-32 24 0 24Q30 24 28 2Q20 6 10 0Q24 -8 18 -22Q8 -36 -6 -26Q-14 -16 -6 -2Q-20 4 -28 4Z', SUN], ['M17 -18L32 -14L18 -8Z', ORANGE], [dot(6, -17, 3.500), INK, 0], ['M-12 10Q0 18 10 8', 'none', 3]]
}
type Piece = typeof LOOT[number]['id']
export const PIECES: Record<Piece, Shape[]> = {
  piggy: [['M-18 12V24H-8V16H8V24H18V10Z', PINK], ['M-28 -2Q-26 -22 0 -22Q28 -22 29 0Q28 16 0 18Q-26 16 -28 -2Z', PINK], ['M12 -20L24 -28L24 -12Z', PINK], [dot(28, 0, 7, 8), '#ffb9d8', 3], [dot(15, -6, 3), INK, 0], ['M-8 -19H6', 'none', 5]],
  crown: [['M-26 18L-30 -16L-14 -2L0 -24L14 -2L30 -16L26 18Z', SUN], [dot(-30, -18, 5), RED, 3], [dot(0, -26, 5), BLUE, 3], [dot(30, -18, 5), RED, 3], ['M-26 10H26V19H-26Z', HONEY, 3]],
  horn: [['M-24 8H24V26H-24Z', WOOD], ['M0 8V-2L-8 -8Q-34 -12 -30 -36Q-8 -46 10 -26Q16 -12 8 4Z', SUN], ['M-30 -36Q-18 -24 10 -26', 'none', 3]],
  tea: [['M22 -6Q40 -14 36 8Q30 14 20 12', 'none', 6], ['M-20 -4L-38 -14L-32 2L-20 14Z', '#a5cdea'], ['M-24 2Q-22 -18 0 -18Q24 -18 24 2Q24 22 0 22Q-24 22 -24 2Z', '#a5cdea'], ['M-13 -16Q0 -28 13 -16Z', BLUE], [dot(0, -25, 4), RED, 3], [dot(0, 4, 6), RED, 0]],
  duck: [['M-20 14H20V26H-20Z', INK], ['M-26 -2Q-28 15 0 15Q27 15 25 -2Q18 2 10 -4Q22 -12 16 -24Q6 -36 -6 -28Q-13 -18 -6 -6Q-18 -2 -26 -2Z', HONEY], ['M15 -21L29 -17L16 -12Z', ORANGE], [dot(5, -20, 3), INK, 0], ['M-16 4Q-4 10 6 3', 'none', 3]]
}
export const pieceArt = (piece: number) => PIECES[LOOT[piece]!.id]
/** A whole burglar standing still, for the screens around the game */
export const portrait = ({ tail, foot, feet, body, arm, shoulder, head, eyes }: Puppet): { at: [number, number]; shapes: Shape[] }[] => [
  { at: [0, 0], shapes: tail }, ...feet.map(x => ({ at: [x, 0] as [number, number], shapes: foot })), { at: [0, 0], shapes: [...body, ...head, ...eyes.flatMap(([x, y, r]): Shape[] => [[dot(x, y, r), PAPER, 0], [dot(x + 2, y, r * 0.5), INK, 0]])] }, { at: shoulder, shapes: arm }
]
