import { FIELDGUN, GUNNERS, HORSE, SAPPERS, STORM, TANK, WHIPPET } from './rules'

/** Everyone and everything on the battlefield, from the side, in flat inks. The origin is the ground under it; it looks to the right. */
export const INK = '#151a2e', PAPER = '#fdfaf0', SULPHUR = '#ffcf21', MATCH = '#d92b1e'
/** Coat, shade and trousers of both armies */
export const COATS = [['#3f78d6', '#2a539c', '#23407a'], ['#d8402f', '#9c2519', '#6d2018']] as const
const SKIN = '#f2c196', STEEL = '#9aa5b1', STEEL_DARK = '#6b7684', WOODEN = '#7a4f2c', BOOT = '#2b2230'

type Ctx = CanvasRenderingContext2D
export function shape(c: Ctx, dots: readonly number[], ink: string, line = 0) {
  c.beginPath()
  for (let i = 0; i < dots.length; i += 2) c.lineTo(dots[i]!, dots[i + 1]!)
  c.closePath()
  c.fillStyle = ink
  c.fill()
  if (!line) return
  c.strokeStyle = INK
  c.lineWidth = line
  c.stroke()
}
export function stroke(c: Ctx, dots: readonly number[], ink: string, width: number) {
  c.beginPath()
  for (let i = 0; i < dots.length; i += 2) c.lineTo(dots[i]!, dots[i + 1]!)
  c.strokeStyle = ink
  c.lineWidth = width
  c.stroke()
}
export function disc(c: Ctx, x: number, y: number, rx: number, ry: number, ink: string, line = 0) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, 7)
  c.fillStyle = ink
  c.fill()
  if (!line) return
  c.strokeStyle = INK
  c.lineWidth = line
  c.stroke()
}

export type Pose = 'stand' | 'walk' | 'run' | 'aim' | 'duck' | 'crawl' | 'stab'
export interface Look {
  side: number
  kind: number
  /** Steel helmets instead of caps and spikes */
  steel: boolean
  /** Gas masks on */
  mask: boolean
}

function hat(c: Ctx, { side, kind, steel }: Look, x: number, y: number) {
  const shade = COATS[side]![1]
  if (kind === STORM || steel) {
    // A wide brim on one side, a deep one on the other.
    if (side) shape(c, [x - 5, y + 1.5, x - 4.5, y - 3.5, x, y - 6, x + 4, y - 3.5, x + 4.5, y - 0.5, x + 6, y + 1], STEEL_DARK)
    else {
      disc(c, x, y - 1.4, 4.4, 4, STEEL_DARK)
      shape(c, [x - 6.5, y + 0.6, x - 4, y - 1.6, x + 4.5, y - 1.6, x + 6.8, y + 0.6], STEEL)
    }
  } else if (side) {
    disc(c, x, y - 1.6, 4.4, 3.8, INK)
    stroke(c, [x, y - 4, x, y - 9], SULPHUR, 1.6)
  } else {
    shape(c, [x - 4.5, y - 0.5, x - 3.6, y - 6, x + 4, y - 5.2, x + 4.5, y - 0.5], MATCH)
    shape(c, [x - 4.5, y - 0.5, x - 4.2, y - 2.4, x + 4.4, y - 2.4, x + 7, y - 0.2], shade)
  }
}

/** One soldier, 24 high. `step` swings the legs. */
export function soldier(c: Ctx, look: Look, pose: Pose, step: number) {
  const [coat, shade, legs] = COATS[look.side]!, dark = look.kind === STORM
  const swing = Math.sin(step) * (pose === 'run' ? 5 : pose === 'walk' ? 3.5 : 0)
  if (pose === 'crawl') {
    c.save()
    c.rotate(-0.12)
    stroke(c, [-11, -2, -4, -4 + swing * 0.3], legs, 3.4)
    shape(c, [-6, -7, 5, -8, 6, -2.5, -6, -1.5], coat)
    disc(c, 8, -8, 3.4, 3.4, SKIN)
    hat(c, look, 8, -9.5)
    stroke(c, [3, -3, 16, -6], WOODEN, 2)
    c.restore()
    return
  }
  const down = pose === 'duck' ? 7 : 0, lean = pose === 'run' || pose === 'stab' ? 3 : pose === 'duck' ? 3 : 0
  // Legs, body, head.
  stroke(c, [-1, -9 + down * 0.6, -2 - swing - down * 0.5, -1], legs, 3.4)
  stroke(c, [1, -9 + down * 0.6, 2 + swing + down * 0.5, -1], legs, 3.4)
  stroke(c, [-2.5 - swing - down * 0.5, -0.8, 1 - swing - down * 0.5, -0.8], BOOT, 2.4)
  stroke(c, [1.5 + swing + down * 0.5, -0.8, 5 + swing + down * 0.5, -0.8], BOOT, 2.4)
  shape(c, [-3.8, -8 + down, -3 + lean, -18 + down, 3.6 + lean, -18 + down, 4, -8 + down], dark ? shade : coat)
  shape(c, [-3.8, -8 + down, -3 + lean, -18 + down, -0.8 + lean, -18 + down, -0.8, -8 + down], dark ? legs : shade)
  // Pack
  if (pose === 'walk' || pose === 'stand') shape(c, [-7, -11 + down, -6.6, -17 + down, -3, -17 + down, -3.4, -11 + down], WOODEN)
  const hx = 0.6 + lean * 1.3, hy = -20.5 + down
  disc(c, hx, hy, 3.5, 3.6, SKIN)
  if (look.mask) {
    disc(c, hx + 1, hy + 0.8, 3, 3, '#5f6b4a')
    disc(c, hx + 2, hy, 1.2, 1.2, PAPER)
  }
  hat(c, look, hx, hy - 1.6)
  if (pose === 'duck') return
  // What is in their hands.
  const ax = lean + 1, ay = -14
  if (look.kind === SAPPERS) {
    stroke(c, [ax - 4, ay + 6, ax + 8, ay - 5], WOODEN, 1.8)
    shape(c, [ax + 6, ay - 3, ax + 9, ay - 9, ax + 13, ay - 6, ax + 10, ay - 1], STEEL)
  } else if (pose === 'aim') stroke(c, [ax - 2, ay - 0.6, ax + 14, ay - 1.6], WOODEN, 2)
  else if (pose === 'stab' || pose === 'run') {
    stroke(c, [ax - 4, ay + 3, ax + 11, ay - 1], WOODEN, 2)
    stroke(c, [ax + 11, ay - 1, ax + 17, ay - 2.6], PAPER, 1.3)
  } else stroke(c, [ax - 6, ay + 6, ax + 1, ay - 9], WOODEN, 1.8)
  stroke(c, [lean, -15, ax + 5, ay], dark ? shade : coat, 2.8)
}

function wheel(c: Ctx, x: number, r: number, turn: number) {
  c.beginPath()
  c.arc(x, -r, r, 0, 7)
  c.strokeStyle = WOODEN
  c.lineWidth = 2.2
  c.stroke()
  for (let i = 0; i < 4; i++) {
    const a = turn + i * Math.PI / 4
    stroke(c, [x + Math.cos(a) * r, -r + Math.sin(a) * r, x - Math.cos(a) * r, -r - Math.sin(a) * r], WOODEN, 1)
  }
}
/** A machine gun on its legs */
export function gun(c: Ctx, hot: boolean) {
  stroke(c, [0, -9, -6, 0], STEEL_DARK, 1.8)
  stroke(c, [0, -9, 6, 0], STEEL_DARK, 1.8)
  shape(c, [-7, -13, 4, -13, 4, -8.5, -7, -8.5], STEEL_DARK)
  stroke(c, [4, -11, 17, -11], STEEL, 3.6)
  if (hot) disc(c, 20, -11, 3, 2.4, SULPHUR)
}
export function cannon(c: Ctx, side: number, kick: number) {
  stroke(c, [-16 - kick, -1, 2 - kick, -9], STEEL_DARK, 3)
  stroke(c, [-4 - kick * 2, -11, 23 - kick * 2, -13], STEEL, 4)
  shape(c, [3 - kick, -3, 2 - kick, -20, 6 - kick, -18, 7 - kick, -3], COATS[side]![1])
  wheel(c, -kick, 8, kick)
}
export function horse(c: Ctx, look: Look, pose: Pose, step: number) {
  const coat = look.side ? '#4a3226' : '#8a5a36', run = pose === 'run' || pose === 'walk' ? Math.sin(step) : 0, run2 = pose === 'run' || pose === 'walk' ? Math.cos(step) : 0
  for (const [x, s] of [[-9, run], [-6, -run2], [7, -run], [10, run2]] as const) stroke(c, [x, -11, x + s * 5, -5, x + s * 7 - 1, 0], coat, 2.6)
  disc(c, 0, -14, 13, 5.5, coat)
  shape(c, [7, -14, 13, -26, 17, -28, 23, -22, 21, -20, 16, -21, 13, -10], coat)
  shape(c, [8, -18, 12, -27, 15, -29, 12, -19], INK)
  stroke(c, [-12, -15, -18, -9 + run * 2], INK, 2.4)
  shape(c, [-5, -18, 4, -18, 5, -13, -5, -13], COATS[look.side]![1])
  c.save()
  c.translate(0, -10)
  soldier(c, { ...look, kind: HORSE }, pose === 'stand' ? 'stand' : 'stab', 0)
  c.restore()
}
/** The big one: tracks all the way round, a gun in each side. */
export function tank(c: Ctx, side: number, turn: number, kick: number) {
  const [coat, shade] = COATS[side]!, hull = [-36, -6, -30, 0, 20, 0, 40, -22, 34, -30, 22, -31, -26, -20, -37, -13]
  shape(c, hull, INK, 3)
  shape(c, hull.map((v, i) => v * (i % 2 ? 0.86 : 0.9) + (i % 2 ? -2 : 0)), STEEL_DARK)
  c.save()
  c.setLineDash([3, 4])
  c.lineDashOffset = -turn
  c.beginPath()
  for (let i = 0; i < hull.length; i += 2) c.lineTo(hull[i]!, hull[i + 1]!)
  c.closePath()
  c.strokeStyle = STEEL
  c.lineWidth = 2.6
  c.stroke()
  c.restore()
  shape(c, [-4, -26, 2, -35, 14, -36, 18, -30], shade)
  stroke(c, [10, -32, 14, -32], INK, 2)
  shape(c, [-12, -7, -10, -19, 8, -19, 12, -7], coat, 1.4)
  stroke(c, [6 - kick * 2, -13, 29 - kick * 2, -13], INK, 4)
}
/** The small one, with a turret and a tail. */
export function whippet(c: Ctx, side: number, turn: number, kick: number) {
  const [coat, shade] = COATS[side]!
  shape(c, [-20, 0, -24, -6, -19, -11, 14, -15, 24, -12, 22, -5, 14, 0], INK, 2.4)
  for (let i = 0; i < 4; i++) {
    disc(c, -14 + i * 9, -4.5, 3.4, 3.4, STEEL)
    stroke(c, [-14 + i * 9, -4.5, -14 + i * 9 + Math.cos(turn / 4) * 3, -4.5 + Math.sin(turn / 4) * 3], INK, 1)
  }
  shape(c, [-17, -11, -14, -20, 8, -21, 19, -13], coat, 1.4)
  shape(c, [-6, -20, -5, -30, 7, -30, 9, -20], shade, 1.4)
  stroke(c, [6 - kick * 2, -25, 20 - kick * 2, -26], INK, 3.4)
  stroke(c, [-18, -10, -29, -3], STEEL_DARK, 2.6)
}
export function plane(c: Ctx, side: number, spin: number) {
  const [coat, shade] = COATS[side]!
  shape(c, [-34, -3, 12, -6, 16, 0, 12, 5, -30, 2], coat, 1.4)
  shape(c, [-36, -12, -30, -14, -26, -2, -35, -1], shade, 1.4)
  stroke(c, [-6, -14, -4, 8], INK, 1.4)
  stroke(c, [6, -14, 8, 8], INK, 1.4)
  stroke(c, [-11, -14, 12, -15], PAPER, 4)
  stroke(c, [-9, 8, 14, 7], PAPER, 4)
  disc(c, -3, -7, 3, 3, SKIN)
  disc(c, 2, 12, 3, 3, INK)
  disc(c, -14, -1, 3.4, 3.4, PAPER)
  disc(c, -14, -1, 1.6, 1.6, side ? INK : MATCH)
  stroke(c, [18, -9 * Math.cos(spin), 18, 9 * Math.cos(spin)], INK, 2)
}

/** Headquarters: a house that somebody rich moved out of, with a flag. */
export function house(c: Ctx, side: number, wave: number) {
  const [coat, shade] = COATS[side]!
  shape(c, [-30, 0, -30, -38, 26, -38, 26, 0], '#efe3c8', 1.6)
  shape(c, [8, 0, 8, -38, 26, -38, 26, 0], '#cdbd99')
  shape(c, [-35, -37, -22, -58, 18, -58, 31, -37], shade, 1.6)
  for (const [x, y] of [[-24, -31], [-10, -31], [13, -31], [-24, -15], [13, -15]] as const) shape(c, [x, y, x + 7, y, x + 7, y + 10, x, y + 10], INK)
  shape(c, [-9, 0, -9, -16, 1, -16, 1, 0], WOODEN)
  shape(c, [-20, -56, -20, -66, -14, -66, -14, -57], '#b5573f')
  stroke(c, [4, -58, 4, -92], INK, 2.2)
  shape(c, [4, -92, 20, -90 + wave, 34, -92 - wave, 34, -78 - wave, 20, -76 + wave, 4, -78], coat, 1.4)
}

/** A small picture of a squad for its button. */
export function portrait(kind: number, side: number, steel = false) {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!
  canvas.width = 176
  canvas.height = 120
  c.scale(2, 2)
  c.lineCap = c.lineJoin = 'round'
  const look = { side, kind, steel, mask: false }, big = kind === TANK || kind === WHIPPET
  c.translate(44, 54)
  c.scale(big ? 1.05 : 1.55, big ? 1.05 : 1.55)
  const at = (x: number, draw: () => void) => {
    c.save()
    c.translate(x, 0)
    draw()
    c.restore()
  }
  if (kind === TANK) tank(c, side, 0, 0)
  else if (kind === WHIPPET) at(3, () => whippet(c, side, 0, 0))
  else if (kind === HORSE) horse(c, look, 'run', 1)
  else if (kind === GUNNERS) {
    at(-9, () => soldier(c, look, 'duck', 0))
    at(2, () => gun(c, false))
  } else if (kind === FIELDGUN) {
    at(-15, () => soldier(c, look, 'stand', 0))
    at(3, () => cannon(c, side, 0))
  } else {
    at(-14, () => soldier(c, look, kind === STORM ? 'run' : 'stand', 2))
    at(0, () => soldier(c, look, kind === STORM ? 'run' : 'walk', 1))
    at(13, () => soldier(c, look, kind === STORM ? 'run' : 'stand', 0))
  }
  return canvas.toDataURL()
}
