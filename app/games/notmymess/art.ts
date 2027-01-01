import type { Kind } from './junk'

/** One flat shape: what it is filled with, and its outline when it has one. Drawn around (0, 0), about 46 in radius. */
export interface Ink { d: string; fill?: string; line?: string; w?: number }
const INK = '#151a2e', PAPER = '#fdfaf0', SUN = '#ffcf21', RED = '#e8402f', BLUE = '#2f7be0', GREEN = '#21a366', PINK = '#ff8fc0', BROWN = '#c97f4a', GREY = '#56608a'
const dot = (x: number, y: number, r: number, q = r) => `M${x - r} ${y}a${r} ${q} 0 1 0 ${2 * r} 0a${r} ${q} 0 1 0 ${-2 * r} 0Z`
const solid = (d: string, fill: string, w = 5): Ink => ({ d, fill, line: INK, w })
const flat = (d: string, fill = INK): Ink => ({ d, fill })
const line = (d: string, line = INK, w = 5): Ink => ({ d, line, w })

const cat = (calm: boolean): Ink[] => [
  line('M34 30Q54 22 46 2Q42 -8 48 -16', INK, 15), line('M34 30Q54 22 46 2Q42 -8 48 -16', '#f58220', 6),
  solid('M-38 40Q-46 6 -20 -2H18Q44 6 38 40Q0 48 -38 40Z', '#f58220'),
  line('M26 12Q32 16 33 24M16 6Q24 14 24 24', '#b9590a', 5),
  solid('M-38 -40L-22 -30Q-8 -36 6 -30L22 -40Q26 -24 22 -10Q14 10 -8 10Q-30 10 -38 -10Q-42 -24 -38 -40Z', '#f58220'),
  line('M-8 -32V-24M-16 -30L-15 -24M0 -30L-1 -24', '#b9590a', 4),
  ...calm
    ? [line('M-25 -12Q-20 -18 -15 -12M-1 -12Q4 -18 9 -12', INK, 4)]
    : [flat(dot(-20, -13, 6, 7), PAPER), flat(dot(4, -13, 6, 7), PAPER), flat(dot(-19, -12, 3, 5)), flat(dot(3, -12, 3, 5))],
  flat('M-11 -5H-5L-8 -1Z', PINK), line(calm ? 'M-15 1Q-11 6 -8 1Q-5 6 -1 1' : 'M-13 4Q-8 0 -3 4', INK, 3),
  solid(dot(-20, 40, 9, 6), PAPER, 4), solid(dot(6, 41, 9, 6), PAPER, 4)
]

export const ART: Record<Kind | 'calm', Ink[]> = {
  sneaker: [
    solid('M-43 20V-14Q-42 -24 -32 -22Q-22 -14 -10 -22L0 -31Q8 -35 12 -27Q20 -8 36 -4Q47 0 46 20Z', BLUE),
    solid('M-46 15H48V24Q47 33 38 33H-38Q-46 33 -46 24Z', PAPER),
    line('M6 -24L-4 -14M13 -14L3 -5M22 -6L13 2', PAPER, 4), flat('M-36 -8H-18L-22 8H-36Z', SUN)
  ],
  pizza: [
    solid('M-36 -24L-3 42Q0 46 3 42L36 -24Q0 -42 -36 -24Z', SUN), solid('M-41 -22Q0 -54 41 -22L34 -11Q0 -36 -34 -11Z', BROWN),
    flat(dot(-9, -7, 8), RED), flat(dot(12, 1, 7), RED), flat(dot(0, 20, 6), RED), flat('M8 -16l7 3M-16 4l5 5')
  ],
  sock: [
    solid('M-14 -42H20V4Q19 13 11 19L-8 35Q-23 46 -35 35Q-44 22 -32 11L-16 -3Q-14 -6 -14 -12Z', PAPER),
    flat('M-11 -26H17V-18H-11ZM-11 -11H17V-3H-14Z', RED), flat('M-31 13Q-20 20 -14 37Q-26 43 -34 33Q-40 23 -31 13Z', RED), solid('M-17 -44H23V-32H-17Z', RED)
  ],
  banana: [
    solid('M-37 -28Q-38 32 26 34Q43 32 41 20Q-4 16 -19 -33Z', SUN), solid('M-38 -27L-36 -40H-24L-18 -31Z', INK, 3),
    line('M-27 -24Q-22 16 24 25', '#d09e00', 4), flat('M30 34Q44 33 41 20L33 20Q36 28 30 34Z')
  ],
  bear: [
    solid(dot(-28, -28, 14), BROWN), solid(dot(28, -28, 14), BROWN), flat(dot(-28, -28, 6), PINK), flat(dot(28, -28, 6), PINK),
    solid(dot(0, 3, 40, 38), BROWN), flat(dot(0, 16, 18, 14), '#f0c795'), flat(dot(-15, -5, 5)), flat(dot(15, -5, 5)), flat(dot(0, 10, 7, 5)), line('M0 14V20Q-6 27 -11 21M0 20Q6 27 11 21', INK, 3.5)
  ],
  cactus: [
    line('M-13 4H-26Q-32 4 -32 -4V-12M13 -4H25Q31 -4 31 -12V-20', INK, 19), solid('M-14 16V-28Q-14 -43 0 -43Q14 -43 14 -28V16Z', GREEN),
    line('M-13 4H-26Q-32 4 -32 -4V-12M13 -4H25Q31 -4 31 -12V-20', GREEN, 10), line('M-4 -28v6M5 -14v6M-5 0v6M31 -14v4M-32 -8v4', PAPER, 3.5),
    flat(dot(0, -42, 8), PINK), flat(dot(0, -42, 3), SUN), solid('M-25 14H25L19 44H-19Z', RED), solid('M-29 10H29V20H-29Z', RED)
  ],
  bag: [
    solid('M-9 -26Q-46 -10 -45 18Q-44 42 0 42Q44 42 45 18Q46 -10 9 -26Z', GREY), solid('M-9 -26L-22 -42L-8 -38L0 -45L8 -38L22 -42L9 -26Z', GREY),
    line('M-13 -25H13', SUN, 6), line('M-31 6Q-28 -6 -18 -11', PAPER, 5), line('M4 -14Q4 0 12 8M-6 -14Q-8 -4 -14 2', INK, 3)
  ],
  duck: [
    solid('M-44 4Q-34 12 -20 6H12Q40 2 40 20Q38 40 0 40Q-42 40 -44 4Z', SUN), solid(dot(16, -14, 23), SUN), solid('M34 -18Q50 -18 48 -10Q44 -3 33 -6Z', '#f58220', 4),
    flat(dot(20, -20, 4.5)), line('M-18 18Q-4 34 14 20', '#d09e00', 5)
  ],
  clock: [
    line('M-24 30L-32 42M24 30L32 42', INK, 8), line('M0 -36V-44', INK, 7), solid('M-36 -18Q-44 -38 -24 -42Q-12 -42 -8 -34Z', SUN), solid('M36 -18Q44 -38 24 -42Q12 -42 8 -34Z', SUN),
    solid(dot(0, 4, 36), RED), flat(dot(0, 4, 26), PAPER), line('M0 -18v4M0 26v-4M-22 4h4M22 4h-4', INK, 4), flat(dot(0, 4, 4))
  ],
  cat: cat(false),
  calm: cat(true),
  gum: [solid('M-38 8Q-46 -16 -24 -22Q-22 -42 0 -36Q22 -44 28 -22Q48 -14 40 8Q46 30 22 32Q8 44 -8 34Q-36 42 -38 8Z', PINK), line('M-20 -12Q-14 -22 -4 -23', PAPER, 6), flat(dot(14, 10, 6), '#cf5b90'), flat(dot(-12, 14, 4), '#cf5b90')],
  balloon: [line('M0 38Q10 50 0 62Q-8 74 2 86', INK, 4), solid('M-7 44L0 34L7 44Z', '#a05be0'), solid('M0 38Q-38 14 -37 -12Q-35 -46 0 -46Q35 -46 37 -12Q38 14 0 38Z', '#a05be0'), flat('M0 -30L5 -17H19L8 -9L12 5L0 -3L-12 5L-8 -9L-19 -17H-5Z', SUN), line('M-25 -12Q-25 -26 -16 -32', PAPER, 5)]
}

/** Wider things: 200 by 120 */
export const PIANO: Ink[] = [
  solid('M-88 46h16v14h-16zM72 46h16v14h-16z', INK, 4), solid('M-96 -58H96V50H-96Z', '#7a3b2e'), solid('M-100 -62H100V-50H-100Z', '#9c5140'),
  solid('M-82 -40H-8V-8H-82ZM8 -40H82V-8H8Z', '#9c5140', 4), solid('M-100 2H100V28H-100Z', PAPER),
  flat(Array.from({ length: 15 }, (_, i) => i % 7 === 2 || i % 7 === 6 ? '' : `M${-92 + i * 12.5} 2h8v15h-8z`).join('')), line('M-82 38H82', '#9c5140', 5)
]
/** Drives to the right. The bin is open at the top, between -62 and 44. */
export const TRUCK_ART: Ink[] = [
  solid('M-74 -52H46V34H-88V-30Z', GREEN), flat('M-70 -52H42V-44H-74Z'), line('M-54 -34V24M-28 -34V24M-2 -34V24M24 -34V24', '#13744a', 6),
  solid('M46 -30H76Q84 -30 88 -20L96 4V34H46Z', SUN), solid('M56 -20H74L82 2H56Z', '#a9dcff', 4), solid('M-92 26H100V38H-92Z', INK, 3), flat('M90 12h8v9h-8z', PAPER),
  ...[-60, -28, 72].flatMap(x => [solid(dot(x, 42, 17), INK, 3), flat(dot(x, 42, 7), PAPER)]), line('M-14 -6h-16l4 -5M-30 -6l6 6M-26 4h18l-4 5M-8 4l-6 -6', PAPER, 4)
]

const paths = new Map<string, Path2D>()
/** Print the shapes with this radius. */
export function print(ctx: CanvasRenderingContext2D, art: Ink[], x: number, y: number, r: number, angle = 0, flip = false) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(flip ? -r / 46 : r / 46, r / 46)
  ctx.lineJoin = ctx.lineCap = 'round'
  for (const { d, fill, line, w } of art) {
    let path = paths.get(d)
    if (!path) paths.set(d, path = new Path2D(d))
    if (line) {
      ctx.strokeStyle = line
      ctx.lineWidth = w!
      ctx.stroke(path)
    }
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill(path)
    }
  }
  ctx.restore()
}
/** Where the things on a lump of gum sit, as parts of the gum's radius */
const SPOTS = [[0.85, -0.55, 0.5], [-0.8, 0.65, 2.3]] as const
export interface Drawn { kind: Kind; rings?: number; stuck?: { kind: Kind }[] }
export function junk(ctx: CanvasRenderingContext2D, item: Drawn, x: number, y: number, r: number, angle: number, now: number, calm = false) {
  if (item.stuck?.length) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    item.stuck.forEach(({ kind }, i) => print(ctx, ART[kind], SPOTS[i]![0] * r, SPOTS[i]![1] * r, r, SPOTS[i]![2]))
    print(ctx, ART.gum, 0, 0, r * 0.85)
    ctx.restore()
    return
  }
  const left = item.rings ? item.rings - now : Infinity
  // The last seconds shake
  const shiver = left < 5000 ? Math.sin(now / 28) * 0.16 * (1 - Math.max(left, 0) / 6000) : 0
  print(ctx, ART[calm ? 'calm' : item.kind], x, y, r, angle + shiver)
  if (!item.rings) return
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle + shiver)
  ctx.strokeStyle = left < 5000 ? RED : INK
  ctx.lineWidth = r * 0.12
  ctx.lineCap = 'round'
  ctx.beginPath()
  const hand = -Math.max(left, 0) / 18000 * Math.PI * 2 - Math.PI / 2
  ctx.moveTo(0, r * 0.09)
  ctx.lineTo(Math.cos(hand) * r * 0.44, r * 0.09 + Math.sin(hand) * r * 0.44)
  ctx.stroke()
  ctx.restore()
}
