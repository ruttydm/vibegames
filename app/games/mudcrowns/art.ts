import { ARCHER, BARRACKS, CASTLE, CATAPULT, CHAPEL, FARM, FOOD, GOLD, HALL, HOUSE, KNIGHT, MONK, RAM, RANGE, SMITHY, SPEAR, STABLE, STONE, STORE, SWORD, TOWER, VILLAGER, WALL, WOOD, WORKSHOP } from './rules'

/** Everything on the map, drawn in flat inks. One tile is 64 wide and 32 high, and the origin is the ground in the middle. */
export const INK = '#151a2e', PAPER = '#fdfaf0', SULPHUR = '#ffcf21', MATCH = '#d92b1e'
const SKIN = '#f2c196', TIMBER = '#8a5a33', TIMBER_DARK = '#5f3d22', STRAW = '#e9c765', IRON = '#c3cad9', IRON_DARK = '#8790a8'
/** Each town's colour, and its shade */
export const COLOURS: [string, string][] = [
  ['#d92b1e', '#a01c14'], ['#2f5fe0', '#2044a6'], ['#ffcf21', '#d09f0c'], ['#8a3fd1', '#62299a'],
  ['#f58220', '#b95a0c'], ['#14b3ab', '#0c807a'], ['#f58ab8', '#c45b8b'], ['#fdfaf0', '#bcbdc8']
]
/** Walls by age: mud, plaster, stone. The side in the light and the side in the shade. */
const WALLS: [string, string][] = [['#dcb783', '#b58b57'], ['#fbf0d6', '#d8c49b'], ['#d9dce5', '#a5abbd']]

type Ctx = CanvasRenderingContext2D
type Dot = [x: number, y: number]
/** From tiles and height to the picture */
const at = (x: number, y: number, z = 0): Dot => [(x - y) * 32, (x + y) * 16 - z]

function shape(ctx: Ctx, dots: Dot[], ink: string, line = 1.6) {
  ctx.beginPath()
  dots.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
  ctx.closePath()
  ctx.fillStyle = ink
  ctx.fill()
  if (!line) return
  ctx.strokeStyle = INK
  ctx.lineWidth = line
  ctx.stroke()
}
function stroke(ctx: Ctx, dots: Dot[], ink: string, width: number) {
  ctx.beginPath()
  dots.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
  ctx.strokeStyle = ink
  ctx.lineWidth = width
  ctx.stroke()
}
function disc(ctx: Ctx, x: number, y: number, rx: number, ry: number, ink: string, line = 1.6) {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, 7)
  ctx.fillStyle = ink
  ctx.fill()
  if (!line) return
  ctx.strokeStyle = INK
  ctx.lineWidth = line
  ctx.stroke()
}
/** A block: its two sides we can see, and the top when it has one. */
function block(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, [light, dark]: [string, string], top?: string) {
  shape(ctx, [at(x0, y1, z0), at(x1, y1, z0), at(x1, y1, z1), at(x0, y1, z1)], light)
  shape(ctx, [at(x1, y1, z0), at(x1, y0, z0), at(x1, y0, z1), at(x1, y1, z1)], dark)
  if (top) shape(ctx, [at(x0, y0, z1), at(x1, y0, z1), at(x1, y1, z1), at(x0, y1, z1)], top)
}
/** A roof with its ridge along x. */
function gable(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, z: number, high: number, [light, dark]: [string, string], wall: string, over = 0.12) {
  const ym = (y0 + y1) / 2
  shape(ctx, [at(x1, y0, z), at(x1, y1, z), at(x1, ym, z + high)], wall)
  shape(ctx, [at(x0 - over, y1 + over, z - 3), at(x1 + over, y1 + over, z - 3), at(x1 + over, ym, z + high), at(x0 - over, ym, z + high)], light)
  // The far slope shows as a dark edge over the gable.
  shape(ctx, [at(x1 + over, ym, z + high), at(x1 + over, y0 - over, z - 3), at(x1, y0 - over, z - 3), at(x1, ym, z + high - 3)], dark)
  for (const part of [0.36, 0.68]) {
    const y = y1 + over + (ym - y1 - over) * part, h = z - 3 + (high + 3) * part
    stroke(ctx, [at(x0 - over, y, h), at(x1 + over, y, h)], dark, 1.4)
  }
}
/** A pointed roof on a square tower. */
function point(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, z: number, high: number, [light, dark]: [string, string]) {
  const top = at((x0 + x1) / 2, (y0 + y1) / 2, z + high)
  shape(ctx, [at(x0, y1, z), at(x1, y1, z), top], light)
  shape(ctx, [at(x1, y1, z), at(x1, y0, z), top], dark)
}
function battlements(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, z: number, stone: [string, string], count: number, high = 6) {
  const wide = (x1 - x0) / (count * 2 - 1), deep = (y1 - y0) / (count * 2 - 1), thick = 0.12
  for (let i = 0; i < count; i++) block(ctx, x0 + i * 2 * wide, y0, x0 + (i * 2 + 1) * wide, y0 + thick, z, z + high, stone, stone[0])
  for (let i = 1; i < count; i++) block(ctx, x0, y0 + i * 2 * deep, x0 + thick, y0 + (i * 2 + 1) * deep, z, z + high, stone, stone[0])
  for (let i = 0; i < count; i++) block(ctx, x1 - thick, y0 + i * 2 * deep, x1, y0 + (i * 2 + 1) * deep, z, z + high, stone, stone[0])
  for (let i = 0; i < count; i++) block(ctx, x0 + i * 2 * wide, y1 - thick, x0 + (i * 2 + 1) * wide, y1, z, z + high, stone, stone[0])
}
function flag(ctx: Ctx, x: number, y: number, z: number, high: number, [light, dark]: [string, string]) {
  const [px, py] = at(x, y, z)
  stroke(ctx, [[px, py], [px, py - high]], INK, 2.4)
  shape(ctx, [[px, py - high], [px + 17, py - high + 4], [px + 11, py - high + 8], [px + 17, py - high + 12], [px, py - high + 13]], light)
  shape(ctx, [[px, py - high], [px + 5, py - high + 1.2], [px + 5, py - high + 13], [px, py - high + 13]], dark, 0)
}
/** A door or window on the side in the light (`y` side) or in the shade (`x` side). */
function hole(ctx: Ctx, side: 'x' | 'y', along: number, face: number, z: number, wide: number, high: number, ink = INK) {
  const p = (d: number, h: number) => side === 'y' ? at(along + d, face, h) : at(face, along + d, h)
  shape(ctx, [p(-wide / 2, z), p(wide / 2, z), p(wide / 2, z + high * 0.75), p(0, z + high), p(-wide / 2, z + high * 0.75)], ink, ink === INK ? 0 : 1.2)
}
function beams(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number) {
  for (const t of [0.02, 0.34, 0.66, 0.98]) {
    stroke(ctx, [at(x0 + (x1 - x0) * t, y1, z0), at(x0 + (x1 - x0) * t, y1, z1)], TIMBER, 2)
    stroke(ctx, [at(x1, y0 + (y1 - y0) * t, z0), at(x1, y0 + (y1 - y0) * t, z1)], TIMBER_DARK, 2)
  }
}
function wheel(ctx: Ctx, x: number, y: number, r: number) {
  disc(ctx, x, y, r, r, TIMBER_DARK, 1.8)
  disc(ctx, x, y, r * 0.62, r * 0.62, STRAW, 1.2)
  stroke(ctx, [[x - r * 0.6, y], [x + r * 0.6, y]], TIMBER_DARK, 1.4)
  stroke(ctx, [[x, y - r * 0.6], [x, y + r * 0.6]], TIMBER_DARK, 1.4)
}

/** How tall each building stands, for picking it with a finger */
export const HIGH = [64, 40, 0, 34, 46, 42, 44, 44, 70, 66, 18, 42, 78]

export function drawBuilding(ctx: Ctx, kind: number, age: number, colour: [string, string]) {
  ctx.lineJoin = ctx.lineCap = 'round'
  const wall = WALLS[age]!
  const shade = (half: number) => shape(ctx, [at(-half, -half), at(half + 0.25, -half), at(half + 0.25, half), at(-half, half)], '#151a2e2e', 0)
  const house = (x0: number, y0: number, x1: number, y1: number, high: number, roof: number, doors: () => void) => {
    block(ctx, x0, y0, x1, y1, 0, high, wall)
    if (age === 1) beams(ctx, x0, y0, x1, y1, 0, high)
    doors()
    gable(ctx, x0, y0, x1, y1, high, roof, colour, wall[1])
  }
  if (kind === FARM) {
    shape(ctx, [at(-0.96, -0.96), at(0.96, -0.96), at(0.96, 0.96), at(-0.96, 0.96)], '#b98a4b')
    for (let i = -4; i <= 4; i++) {
      stroke(ctx, [at(-0.84, i * 0.2), at(0.84, i * 0.2)], i % 2 ? '#8d6231' : '#7a9c35', 2.4)
      if (i % 2 === 0) for (let k = -4; k <= 4; k++) {
        const [x, y] = at(k * 0.2, i * 0.2)
        stroke(ctx, [[x, y], [x, y - 7]], '#d9a92a', 1.8)
        disc(ctx, x, y - 8, 1.6, 2.8, SULPHUR, 0)
      }
    }
    const [x, y] = at(0.8, 0.8)
    stroke(ctx, [[x, y], [x, y - 20]], TIMBER_DARK, 2.4)
    stroke(ctx, [[x - 8, y - 14], [x + 8, y - 14]], colour[0], 5)
    disc(ctx, x, y - 21, 3.6, 3.6, STRAW, 1.3)
    return
  }
  if (kind === WALL) {
    const stone: [string, string] = ['#d3d6e0', '#9da3b6']
    block(ctx, -0.5, -0.5, 0.5, 0.5, 0, 17, stone, '#e6e8ef')
    battlements(ctx, -0.5, -0.5, 0.5, 0.5, 17, stone, 2, 5)
    stroke(ctx, [at(-0.3, 0.5, 6), at(0, 0.5, 6)], '#9da3b6', 1.6)
    stroke(ctx, [at(0.5, 0.25, 9), at(0.5, 0, 9)], '#8087a0', 1.6)
    return
  }
  if (kind === TOWER) {
    const stone = WALLS[2]!
    shade(0.48)
    block(ctx, -0.42, -0.42, 0.42, 0.42, 0, 42, stone)
    hole(ctx, 'y', 0, 0.42, 20, 0.12, 11)
    hole(ctx, 'x', 0, 0.42, 20, 0.12, 11)
    block(ctx, -0.5, -0.5, 0.5, 0.5, 42, 47, stone, '#8790a8')
    battlements(ctx, -0.5, -0.5, 0.5, 0.5, 47, stone, 2)
    flag(ctx, 0, 0, 47, 24, colour)
    return
  }
  if (kind === HALL) {
    shade(1.4)
    block(ctx, -1.35, -1.35, 1.35, 1.35, 0, 5, WALLS[2]!, '#c9b388')
    block(ctx, -1.15, -0.95, 1.15, 0.95, 5, 27, wall)
    if (age === 1) beams(ctx, -1.15, -0.95, 1.15, 0.95, 5, 27)
    hole(ctx, 'y', 0.05, 0.95, 5, 0.5, 19)
    hole(ctx, 'y', -0.65, 0.95, 10, 0.24, 10, SULPHUR)
    hole(ctx, 'y', 0.75, 0.95, 10, 0.24, 10, SULPHUR)
    hole(ctx, 'x', 0, 1.15, 12, 0.26, 11, SULPHUR)
    gable(ctx, -1.15, -0.95, 1.15, 0.95, 27, 30, colour, wall[1], 0.16)
    if (age > 0) {
      const t = age > 1 ? 54 : 44
      block(ctx, -1.32, 0.5, -0.72, 1.1, 0, t, age > 1 ? WALLS[2]! : wall)
      hole(ctx, 'y', -1.02, 1.1, t - 18, 0.16, 11)
      if (age > 1) {
        block(ctx, -1.38, 0.44, -0.66, 1.16, t, t + 4, WALLS[2]!, IRON_DARK)
        battlements(ctx, -1.38, 0.44, -0.66, 1.16, t + 4, WALLS[2]!, 2, 5)
      } else point(ctx, -1.4, 0.42, -0.64, 1.18, t, 24, colour)
    }
    flag(ctx, 1.15, 0, 55, 24, colour)
    if (age > 1) {
      const [x, y] = at(0, 0, 60)
      shape(ctx, [[x - 13, y + 5], [x - 15, y - 9], [x - 7, y - 3], [x, y - 13], [x + 7, y - 3], [x + 15, y - 9], [x + 13, y + 5]], SULPHUR)
    }
    return
  }
  if (kind === CASTLE) {
    const stone = WALLS[2]!, turret = (x: number, y: number, high: number) => {
      block(ctx, x - 0.34, y - 0.34, x + 0.34, y + 0.34, 0, high, stone)
      hole(ctx, 'y', x, y + 0.34, high - 20, 0.14, 11)
      point(ctx, x - 0.42, y - 0.42, x + 0.42, y + 0.42, high, 24, colour)
    }
    shade(1.45)
    turret(-1.08, -1.08, 48)
    block(ctx, -0.6, -0.6, 0.6, 0.6, 0, 58, stone, IRON_DARK)
    battlements(ctx, -0.66, -0.66, 0.66, 0.66, 58, stone, 3)
    flag(ctx, 0, 0, 58, 28, colour)
    turret(1.08, -1.08, 48)
    turret(-1.08, 1.08, 48)
    block(ctx, -0.9, 0.85, 0.9, 1.15, 0, 30, stone, IRON)
    block(ctx, 0.85, -0.9, 1.15, 0.9, 0, 30, stone, IRON)
    hole(ctx, 'y', 0, 1.15, 0, 0.55, 23)
    for (const d of [-0.14, 0, 0.14]) stroke(ctx, [at(d, 1.15, 1), at(d, 1.15, 17)], IRON_DARK, 1.4)
    turret(1.08, 1.08, 48)
    return
  }
  if (kind === HOUSE) {
    shade(0.85)
    house(-0.72, -0.62, 0.72, 0.62, 17, 21, () => {
      hole(ctx, 'y', -0.25, 0.62, 0, 0.34, 15)
      hole(ctx, 'x', 0, 0.72, 7, 0.24, 9, SULPHUR)
    })
    block(ctx, -0.5, -0.1, -0.28, 0.12, 30, 45, WALLS[2]!, INK)
    return
  }
  if (kind === STORE) {
    shade(0.9)
    block(ctx, -0.75, -0.7, 0.55, -0.1, 0, 16, wall)
    gable(ctx, -0.8, -0.8, 0.6, 0.3, 17, 18, colour, wall[1], 0.06)
    stroke(ctx, [at(-0.75, 0.32), at(-0.75, 0.32, 15)], TIMBER_DARK, 3)
    stroke(ctx, [at(0.55, 0.32), at(0.55, 0.32, 15)], TIMBER_DARK, 3)
    for (const [x, z] of [[-0.5, 4], [-0.28, 4], [-0.39, 10]] as const) {
      const [px, py] = at(x, 0.78, z)
      disc(ctx, px, py, 4.6, 4.6, TIMBER)
      disc(ctx, px, py, 2, 2, STRAW, 0)
    }
    const [bx, by] = at(0.5, 0.6)
    shape(ctx, [[bx - 7, by - 14], [bx + 7, by - 14], [bx + 9, by - 7], [bx + 7, by], [bx - 7, by], [bx - 9, by - 7]], TIMBER)
    stroke(ctx, [[bx - 8, by - 10], [bx + 8, by - 10]], IRON, 2)
    stroke(ctx, [[bx - 8, by - 4], [bx + 8, by - 4]], IRON, 2)
    return
  }
  if (kind === BARRACKS) {
    shade(1.35)
    house(-1.3, -1.1, 1.3, 0.35, 21, 27, () => {
      hole(ctx, 'y', 0.1, 0.35, 0, 0.5, 19)
      hole(ctx, 'x', -0.4, 1.3, 8, 0.28, 11, SULPHUR)
    })
    const [x, y] = at(-0.1, 0.1, 37)
    stroke(ctx, [[x - 11, y - 13], [x + 11, y + 7]], INK, 4)
    stroke(ctx, [[x + 11, y - 9], [x - 11, y + 11]], INK, 4)
    stroke(ctx, [[x - 11, y - 13], [x + 11, y + 7]], IRON, 2)
    stroke(ctx, [[x + 11, y - 9], [x - 11, y + 11]], IRON, 2)
    shape(ctx, [[x - 6, y - 7], [x + 6, y - 5], [x + 5, y + 4], [x, y + 9], [x - 5, y + 2]], colour[0])
    // A straw man to practise on
    for (const d of [-0.5, 0.7]) {
      const [px, py] = at(d, 0.95)
      stroke(ctx, [[px, py], [px, py - 12]], TIMBER_DARK, 3)
      stroke(ctx, [[px - 9, py - 17], [px + 9, py - 17]], TIMBER_DARK, 3)
      disc(ctx, px, py - 15, 5, 7, STRAW)
      disc(ctx, px, py - 26, 4, 4, STRAW)
    }
    return
  }
  if (kind === RANGE) {
    shade(1.35)
    house(-1.3, -1.2, 0.9, -0.2, 18, 22, () => {
      hole(ctx, 'y', -0.2, -0.2, 0, 0.5, 16)
      hole(ctx, 'x', -0.7, 0.9, 6, 0.26, 10, SULPHUR)
    })
    for (const d of [-0.8, 0.15, 1.05]) {
      const [x, y] = at(d, 0.95)
      stroke(ctx, [[x - 6, y + 1], [x, y - 14]], TIMBER_DARK, 3)
      stroke(ctx, [[x + 6, y + 1], [x, y - 14]], TIMBER_DARK, 3)
      disc(ctx, x, y - 16, 9.5, 10.5, PAPER)
      disc(ctx, x, y - 16, 6.4, 7, colour[0], 0)
      disc(ctx, x, y - 16, 3, 3.3, PAPER, 0)
      stroke(ctx, [[x + 1, y - 16], [x - 10, y - 20]], INK, 1.8)
    }
    return
  }
  if (kind === STABLE) {
    shade(1.35)
    house(-1.3, -1.1, 1.3, 0.3, 19, 25, () => {
      for (const d of [-0.75, 0.15, 0.95]) hole(ctx, 'y', d, 0.3, 0, 0.5, 18)
      const [hx, hy] = at(0.15, 0.4, 9)
      horseHead(ctx, hx, hy, '#8a5a33')
      const [kx, ky] = at(-0.75, 0.4, 9)
      horseHead(ctx, kx, ky, PAPER)
    })
    for (let i = 0; i < 5; i++) {
      stroke(ctx, [at(-1.2 + i * 0.6, 1.2), at(-1.2 + i * 0.6, 1.2, 12)], TIMBER_DARK, 3)
    }
    stroke(ctx, [at(-1.25, 1.2, 9), at(1.25, 1.2, 9)], TIMBER, 2.6)
    stroke(ctx, [at(-1.25, 1.2, 4), at(1.25, 1.2, 4)], TIMBER, 2.6)
    const [sx, sy] = at(1, 0.7)
    disc(ctx, sx, sy - 5, 10, 7, STRAW)
    return
  }
  if (kind === SMITHY) {
    shade(0.9)
    house(-0.8, -0.8, 0.5, 0.25, 17, 20, () => {
      hole(ctx, 'y', -0.3, 0.25, 0, 0.42, 16, '#f58220')
    })
    block(ctx, 0.5, -0.65, 0.88, -0.2, 0, 42, WALLS[2]!, INK)
    const [x, y] = at(0.25, 0.75)
    shape(ctx, [[x - 6, y], [x + 6, y], [x + 4, y - 7], [x - 4, y - 7]], TIMBER)
    shape(ctx, [[x - 13, y - 14], [x + 9, y - 14], [x + 9, y - 10], [x + 4, y - 7], [x - 5, y - 7], [x - 6, y - 10]], IRON_DARK)
    return
  }
  if (kind === CHAPEL) {
    shade(0.9)
    block(ctx, -0.85, -0.85, -0.25, -0.25, 0, 48, wall)
    hole(ctx, 'y', -0.55, -0.25, 32, 0.2, 12)
    point(ctx, -0.92, -0.92, -0.18, -0.18, 48, 26, colour)
    const [x, y] = at(-0.55, -0.55, 74)
    stroke(ctx, [[x, y + 1], [x, y - 11]], INK, 4.4)
    stroke(ctx, [[x - 4.5, y - 7], [x + 4.5, y - 7]], INK, 4.4)
    stroke(ctx, [[x, y + 1], [x, y - 11]], SULPHUR, 2.2)
    stroke(ctx, [[x - 4.5, y - 7], [x + 4.5, y - 7]], SULPHUR, 2.2)
    house(-0.6, -0.5, 0.8, 0.6, 19, 24, () => {
      hole(ctx, 'x', 0.05, 0.8, 0, 0.4, 18)
      for (const d of [-0.3, 0.1, 0.5]) hole(ctx, 'y', d, 0.6, 5, 0.18, 11, '#8fd8ff')
    })
    return
  }
  if (kind === WORKSHOP) {
    shade(1.35)
    house(-1.3, -1.2, 0.6, 0.1, 19, 25, () => {
      hole(ctx, 'y', -0.4, 0.1, 0, 0.9, 17)
    })
    const [x, y] = at(-0.5, 0.85)
    wheel(ctx, x, y - 12, 13)
    const [px, py] = at(0.75, 0.75)
    stroke(ctx, [[px - 16, py], [px + 14, py - 30]], INK, 6.5)
    stroke(ctx, [[px - 16, py], [px + 14, py - 30]], TIMBER, 3.6)
    stroke(ctx, [[px + 14, py - 30], [px + 14, py - 16]], INK, 1.6)
    block(ctx, 0.75, 0.05, 1.15, 0.45, 0, 11, [TIMBER, TIMBER_DARK], STRAW)
    for (const [d, z] of [[0.2, 3], [0.36, 3], [0.28, 8]] as const) {
      const [lx, ly] = at(d, 1.2, z)
      disc(ctx, lx, ly, 4, 4, TIMBER)
    }
  }
}
function horseHead(ctx: Ctx, x: number, y: number, ink: string) {
  shape(ctx, [[x - 4, y + 7], [x - 5, y - 4], [x - 3, y - 9], [x - 1, y - 6], [x + 7, y + 1], [x + 5, y + 4], [x + 1, y + 2], [x + 3, y + 7]], ink, 1.4)
}

/** What a villager holds: nothing, an axe, a pick, a hoe or a hammer */
export const BARE = 0, AXE = 1, HOE = 3, HAMMER = 4
const PICK = 2
export const toolFor = (trade: number) => trade === WOOD ? AXE : trade === GOLD || trade === STONE ? PICK : trade === FOOD ? HOE : BARE
const SACK = ['#d9482b', '#8a5a33', SULPHUR, '#b9bfce']

/** Someone facing right. `pose` is standing, walking or at work, in four frames. `cargo` is what hangs over the shoulder, or -1. */
export function drawUnit(ctx: Ctx, kind: number, [light, dark]: [string, string], pose: number, frame: number, tool = BARE, cargo = -1) {
  ctx.lineJoin = ctx.lineCap = 'round'
  const step = pose === 1 ? [3.4, 0, -3.4, 0][frame]! : 0, bob = pose === 1 && frame % 2 ? -1 : 0
  /** From ready to through */
  const swing = pose === 2 ? [-1.5, -0.7, 0.5, 0.1][frame]! : 0
  const turned = (x: number, y: number, angle: number, draw: () => void) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    draw()
    ctx.restore()
  }
  if (kind === RAM) {
    disc(ctx, 0, 2, 30, 9, '#151a2e33', 0)
    turned(pose === 2 ? [-5, 0, 8, 3][frame]! : 0, -9, 0, () => {
      stroke(ctx, [[-20, 0], [30, 0]], INK, 10)
      stroke(ctx, [[-20, 0], [28, 0]], TIMBER, 6.5)
      shape(ctx, [[25, -6], [34, -4], [34, 4], [25, 6]], IRON)
    })
    wheel(ctx, -14, -5, 7)
    wheel(ctx, 12, -5, 7)
    shape(ctx, [[-25, -11], [22, -11], [15, -31], [-18, -31]], light)
    shape(ctx, [[-25, -11], [22, -11], [20, -16], [-23, -16]], dark, 0)
    for (const x of [-11, 0, 10]) stroke(ctx, [[x, -12], [x * 0.8, -30]], dark, 2)
    shape(ctx, [[-25, -11], [22, -11], [15, -31], [-18, -31]], '#0000')
    return
  }
  if (kind === CATAPULT) {
    disc(ctx, 0, 2, 27, 9, '#151a2e33', 0)
    const arm = pose === 2 ? [-0.1, -0.5, 0.95, 0.5][frame]! : -0.1
    turned(3, -12, arm, () => {
      stroke(ctx, [[4, 3], [-28, -12]], INK, 7)
      stroke(ctx, [[4, 3], [-28, -12]], TIMBER, 4)
      disc(ctx, -29, -15, 6, 5, arm > 0 ? TIMBER_DARK : IRON_DARK)
    })
    shape(ctx, [[-22, -6], [22, -6], [22, -12], [-22, -12]], TIMBER)
    shape(ctx, [[2, -12], [9, -12], [7, -30], [3, -30]], TIMBER)
    shape(ctx, [[7, -30], [24, -27], [18, -22], [7, -20]], light)
    wheel(ctx, -15, -5, 7)
    wheel(ctx, 15, -5, 7)
    return
  }
  if (kind === KNIGHT) {
    disc(ctx, 0, 1, 16, 5, '#151a2e33', 0)
    const coat = '#8a5a33'
    for (const [x, d] of [[-9, step], [-6, -step], [7, -step], [10, step]] as const) stroke(ctx, [[x, -9], [x + d * 1.1, 0]], INK, 3.6)
    stroke(ctx, [[-13, -15], [-18, -9 + bob]], INK, 4)
    shape(ctx, [[8, -19 + bob], [13, -28 + bob], [16, -29 + bob], [22, -22 + bob], [20, -19 + bob], [15, -20 + bob], [13, -11 + bob]], coat)
    shape(ctx, [[-14, -19 + bob], [11, -20 + bob], [13, -6 + bob], [7, -4 + bob], [-9, -4 + bob], [-15, -6 + bob]], light)
    stroke(ctx, [[-14, -8 + bob], [12, -8 + bob]], dark, 2.4)
    shape(ctx, [[-5, -31 + bob], [3, -31 + bob], [5, -19 + bob], [-6, -19 + bob]], IRON)
    disc(ctx, -0.5, -35 + bob, 4.4, 4.6, IRON)
    stroke(ctx, [[0, -35 + bob], [3.6, -35 + bob]], INK, 1.8)
    shape(ctx, [[-1, -39 + bob], [-8, -43 + bob], [-9, -37 + bob], [-4, -37 + bob]], light, 1.3)
    turned(1, -25 + bob, pose === 2 ? [-0.9, -0.5, 0.25, 0][frame]! : -0.95, () => {
      stroke(ctx, [[-8, 0], [28, 0]], INK, 3.8)
      stroke(ctx, [[-8, 0], [22, 0]], STRAW, 1.9)
      stroke(ctx, [[22, 0], [28, 0]], IRON, 2)
    })
    return
  }
  disc(ctx, 0, 0.5, 8, 3, '#151a2e33', 0)
  if (kind === MONK) {
    const robe = '#7a5230'
    shape(ctx, [[-4.5, -18 + bob], [4, -18 + bob], [7, 0], [-7, 0]], robe)
    shape(ctx, [[-5.2, -14 + bob], [4.8, -14 + bob], [5.6, -9 + bob], [-5.9, -9 + bob]], light, 1.2)
    disc(ctx, 0, -22.5 + bob, 4.4, 4.4, '#5d3b1e')
    disc(ctx, 0.9, -22 + bob, 3.2, 3.6, SKIN, 0)
    const up = pose === 2 ? [-6, -8, -9, -7][frame]! : 0
    stroke(ctx, [[9, 0 + up], [9, -27 + up]], INK, 3.4)
    stroke(ctx, [[9, 0 + up], [9, -27 + up]], SULPHUR, 1.6)
    disc(ctx, 9, -29 + up, 3.4, 3.4, SULPHUR, 1.4)
    stroke(ctx, [[2, -15 + bob], [9, -13 + up]], INK, 4.4)
    stroke(ctx, [[2, -15 + bob], [8, -13 + up]], robe, 2.4)
    return
  }
  stroke(ctx, [[-1.6, -8], [-1.6 - step, 0]], INK, 3.6)
  stroke(ctx, [[1.6, -8], [1.6 + step, 0]], INK, 3.6)
  if (cargo >= 0) disc(ctx, -6, -15 + bob, 5, 5.4, SACK[cargo]!)
  shape(ctx, [[-4, -18 + bob], [4, -18 + bob], [5.4, -6 + bob], [-5.4, -6 + bob]], light)
  stroke(ctx, [[-4.8, -9.5 + bob], [4.8, -9.5 + bob]], dark, 2)
  disc(ctx, 0.6, -22 + bob, 4, 4.2, SKIN)
  const arm = (angle: number, draw: () => void) => turned(1.5, -15 + bob, angle, () => {
    draw()
    stroke(ctx, [[0, 0], [6, 1]], INK, 4.2)
    stroke(ctx, [[0, 0], [5.6, 1]], light, 2.2)
  })
  if (kind === VILLAGER) {
    disc(ctx, 0.6, -24.4 + bob, 6.8, 2, STRAW, 1.3)
    shape(ctx, [[-2.6, -25 + bob], [-1.6, -28.6 + bob], [2.8, -28.6 + bob], [3.8, -25 + bob]], STRAW, 1.3)
    arm(tool ? swing - 0.2 : 0.7, () => {
      if (!tool) return
      stroke(ctx, [[6, 5], [6, -13]], INK, 3.4)
      stroke(ctx, [[6, 5], [6, -13]], TIMBER, 1.7)
      if (tool === AXE) shape(ctx, [[5, -14], [12, -15], [13, -7], [6, -9]], IRON, 1.3)
      else if (tool === PICK) {
        stroke(ctx, [[-1, -9], [6, -13], [13, -9]], INK, 4)
        stroke(ctx, [[-1, -9], [6, -13], [13, -9]], IRON, 2)
      } else if (tool === HOE) shape(ctx, [[5, -14], [13, -12], [12, -9], [6, -11]], IRON, 1.3)
      else shape(ctx, [[2, -15], [11, -15], [11, -10], [2, -10]], IRON_DARK, 1.3)
    })
  } else if (kind === SPEAR) {
    disc(ctx, 0.6, -25 + bob, 6.6, 2.2, IRON, 1.3)
    shape(ctx, [[-2.8, -25.5 + bob], [0.6, -29.5 + bob], [4, -25.5 + bob]], IRON, 1.3)
    turned(5, -12 + bob, pose === 2 ? [1.25, 1.3, 1.5, 1.45][frame]! : 0.06, () => {
      const out = pose === 2 ? [4, 0, -8, -4][frame]! : 0
      stroke(ctx, [[0, 13 + out], [0, -23 + out]], INK, 3.2)
      stroke(ctx, [[0, 13 + out], [0, -20 + out]], TIMBER, 1.5)
      shape(ctx, [[-2.6, -21 + out], [0, -29 + out], [2.6, -21 + out]], IRON, 1.3)
    })
    disc(ctx, -3.4, -12 + bob, 4.6, 5.4, dark)
    disc(ctx, -3.4, -12 + bob, 1.4, 1.6, SULPHUR, 0)
  } else if (kind === SWORD) {
    shape(ctx, [[-4, -20.5 + bob], [-3.4, -26 + bob], [0.8, -28.4 + bob], [4.8, -26 + bob], [5.2, -20.5 + bob], [3.4, -20.5 + bob], [3, -23 + bob], [-1, -23 + bob], [-1.4, -20.5 + bob]], IRON, 1.4)
    arm(pose === 2 ? swing : -0.5, () => {
      stroke(ctx, [[6, 2], [6, -15]], INK, 4.4)
      stroke(ctx, [[6, 0], [6, -15]], PAPER, 2.2)
      stroke(ctx, [[2.6, -1], [9.4, -1]], SULPHUR, 2.2)
    })
    shape(ctx, [[-9, -18 + bob], [0, -18 + bob], [-0.4, -10 + bob], [-4.5, -4.5 + bob], [-8.6, -10 + bob]], light)
    stroke(ctx, [[-4.5, -16.5 + bob], [-4.5, -7.5 + bob]], PAPER, 1.8)
    stroke(ctx, [[-7.6, -13.5 + bob], [-1.4, -13.5 + bob]], PAPER, 1.8)
  } else if (kind === ARCHER) {
    shape(ctx, [[-4.4, -19 + bob], [-5, -24 + bob], [-1, -28 + bob], [3.4, -26.6 + bob], [2, -22 + bob], [1, -18.4 + bob]], dark, 1.4)
    shape(ctx, [[-8, -19 + bob], [-4.6, -20 + bob], [-3, -11 + bob], [-6, -10 + bob]], TIMBER, 1.2)
    const pull = pose === 2 ? [5, 7, 0, 2][frame]! : 1
    ctx.beginPath()
    ctx.ellipse(6, -14 + bob, 5, 11.5, 0, -1.5, 1.5)
    ctx.strokeStyle = INK
    ctx.lineWidth = 3.6
    ctx.stroke()
    ctx.strokeStyle = TIMBER
    ctx.lineWidth = 1.6
    ctx.stroke()
    stroke(ctx, [[6.4, -25.4 + bob], [6.4 - pull, -14 + bob], [6.4, -2.6 + bob]], PAPER, 1.1)
    if (pose === 2 && frame < 2) stroke(ctx, [[6.4 - pull, -14 + bob], [14, -14 + bob]], INK, 1.6)
    stroke(ctx, [[0, -15 + bob], [9.6, -14 + bob]], INK, 3.8)
    stroke(ctx, [[0, -15 + bob], [9.2, -14 + bob]], light, 1.9)
  }
}

/** Trees in four sorts, berries, gold and stone. `poor` is a mine that is nearly empty. */
export function drawWild(ctx: Ctx, kind: number, look: number, poor: boolean) {
  ctx.lineJoin = ctx.lineCap = 'round'
  if (kind === WOOD) {
    const tall = [0, 5, -4, 2][look]!
    disc(ctx, 3, 2, 17, 7, '#151a2e33', 0)
    stroke(ctx, [[0, 1], [0, -12]], TIMBER_DARK, 6)
    if (look % 2) {
      disc(ctx, 0, -25 - tall, 17, 18 + tall / 2, '#2f6b3a', 1.8)
      disc(ctx, -5, -31 - tall, 8, 7, '#4f9455', 0)
      disc(ctx, 7, -22 - tall, 4, 3.4, '#4f9455', 0)
    } else {
      shape(ctx, [[-16, -9], [16, -9], [0, -36 - tall]], '#22583b', 1.8)
      shape(ctx, [[-12.5, -23 - tall / 2], [12.5, -23 - tall / 2], [0, -50 - tall]], '#2f7a4d', 1.8)
      shape(ctx, [[-11, -24 - tall / 2], [-3, -24 - tall / 2], [0, -48 - tall]], '#55a06a', 0)
    }
  } else if (kind === FOOD) {
    disc(ctx, 1, 2, 17, 7, '#151a2e33', 0)
    disc(ctx, 0, -8, 16, 11, '#3f8a43', 1.8)
    disc(ctx, -4, -12, 8, 5, '#66ad58', 0)
    for (const [x, y] of [[-9, -6], [-2, -3], [6, -6], [1, -11], [10, -10], [-6, -14], [5, -15]] as const) disc(ctx, x, y, 2.5, 2.5, MATCH, 1)
  } else {
    const [light, mid, dark] = kind === GOLD ? ['#fff0a0', SULPHUR, '#c9940c'] : ['#f1f2f6', '#c3cad9', '#8790a8'], s = poor ? 0.55 : 1, lean = look % 2 ? -1 : 1
    disc(ctx, 0, 3, 23 * s, 9 * s, '#151a2e33', 0)
    const rock = (x: number, y: number, w: number, h: number) => {
      shape(ctx, [[x - w, y], [x - w * 0.7, y - h * 0.7], [x - w * 0.1, y - h], [x + w * 0.65, y - h * 0.75], [x + w, y], [x + w * 0.3, y + h * 0.28], [x - w * 0.5, y + h * 0.24]].map(([a, b]): Dot => [a! * s * lean, b! * s]), mid)
      shape(ctx, [[x - w * 0.1, y - h], [x + w * 0.65, y - h * 0.75], [x + w, y], [x + w * 0.3, y + h * 0.28], [x + w * 0.15, y - h * 0.35]].map(([a, b]): Dot => [a! * s * lean, b! * s]), dark, 0)
      shape(ctx, [[x - w * 0.7, y - h * 0.7], [x - w * 0.1, y - h], [x + w * 0.15, y - h * 0.35], [x - w * 0.45, y - h * 0.25]].map(([a, b]): Dot => [a! * s * lean, b! * s]), light, 0)
      shape(ctx, [[x - w, y], [x - w * 0.7, y - h * 0.7], [x - w * 0.1, y - h], [x + w * 0.65, y - h * 0.75], [x + w, y], [x + w * 0.3, y + h * 0.28], [x - w * 0.5, y + h * 0.24]].map(([a, b]): Dot => [a! * s * lean, b! * s]), '#0000')
    }
    rock(-9, -4, 12, 17)
    rock(10, -2, 11, 13)
    rock(0, 5, 9, 9)
  }
}

/** A small picture for a button, the same drawing as on the map. */
const made = new Map<string, string>()
export function portrait(what: 'unit' | 'building', kind: number, team: number, age = 0) {
  const key = [what, kind, team, age].join()
  const old = made.get(key)
  if (old) return old
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!
  canvas.width = canvas.height = 112
  if (what === 'unit') {
    const big = kind === RAM || kind === CATAPULT, s = big ? 1.55 : kind === KNIGHT ? 2.1 : 3
    ctx.translate(big || kind === KNIGHT ? 52 : 52, big ? 80 : 100)
    ctx.scale(s, s)
    drawUnit(ctx, kind, COLOURS[team]!, 0, 0, kind === VILLAGER ? AXE : BARE)
  } else {
    const size = [3, 2, 2, 2, 3, 3, 3, 2, 2, 1, 1, 3, 3][kind]!, high = HIGH[kind]! + 14, s = Math.min(108 / (size * 64), 108 / (size * 32 + high))
    ctx.translate(56, 110 - size * 16 * s - (108 - (size * 32 + high) * s) / 2)
    ctx.scale(s, s)
    drawBuilding(ctx, kind, age, COLOURS[team]!)
  }
  const url = canvas.toDataURL()
  made.set(key, url)
  return url
}
