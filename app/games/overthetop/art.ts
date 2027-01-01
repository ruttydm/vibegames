import { blob, dot, hash, INK, line, PAPER, picture, poly, rect, weave, type Ctx, type Picture } from './pixels'
import { BARRACKS, FACTORY, FIELDGUN, GUN_PARK, GUNNERS, HORSE, HOSPITAL, LABORATORY, LANDSHIP, SAPPERS, STATION, STORM, TANK, WHIPPET, WORKS } from './rules'

/** Everyone and everything on the battlefield in small pixels, from the side. The origin is the ground under it; it looks to the right. */
export const GOLD = '#ffcf21', RED = '#e0372b'
/** Coat, light, shade and trousers of both armies */
export const COATS = [['#3f78d6', '#79aef5', '#28509c', '#1d3a70'], ['#d8402f', '#ff8160', '#94231c', '#5e1a20']] as const
const SKINS = ['#f4c59a', '#e0a674', '#b87a4e'], STEEL = '#a3afbf', STEEL_LIGHT = '#d9e2ea', STEEL_DARK = '#5d6880', WOODEN = '#8a5631', WOOD_DARK = '#5b3523', BOOT = '#2c2030', GLOW = '#ffe27a'
const BRICK = ['#a8503c', '#8a3c33', '#c96b4c'], STONE = ['#cdbf9f', '#a4937c', '#ece0c0'], GREY = ['#8c93a1', '#666d80', '#b6bdc8'], PLANK = ['#a8713f', '#7c4f30', '#c99255']

export type Pose = 'stand' | 'walk' | 'run' | 'aim' | 'duck' | 'crawl' | 'stab' | 'cheer' | 'fallen'
export interface Look {
  side: number
  kind: number
  /** Steel helmets instead of caps and spikes */
  steel: boolean
  /** Gas masks on */
  mask: boolean
}

function hat(c: Ctx, { side, kind, steel }: Look, x: number, y: number) {
  if (kind === STORM || steel) {
    const [main, light, dark] = side ? ['#6c7563', '#98a186', '#454c44'] : ['#8b94a4', '#c3ccd8', '#5d6577']
    rect(c, x - 2, y - 3, 5, 1, light!)
    rect(c, x - 3, y - 2, 7, 2, main!)
    if (side) rect(c, x - 4, y, 3, 2, dark!)
    rect(c, x - (side ? 3 : 4), y, side ? 8 : 9, 1, dark!)
  } else if (side) {
    rect(c, x - 2, y - 3, 5, 1, '#4a4460')
    rect(c, x - 3, y - 2, 7, 2, '#2c2740')
    rect(c, x - 3, y, 8, 1, GOLD)
    rect(c, x, y - 6, 1, 3, GOLD)
    dot(c, x + 1, y - 2, GOLD)
  } else {
    rect(c, x - 3, y - 4, 6, 2, RED)
    rect(c, x - 3, y - 2, 7, 2, COATS[0][0])
    rect(c, x - 3, y, 9, 1, '#1d2b52')
    dot(c, x + 1, y - 1, GOLD)
  }
}
/** Feet of every step: how far the back and the front foot are out, and how high the body bobs. */
const STEPS = [[-3, 2, 0], [-1, 0, 1], [2, -3, 0], [0, -1, 1]] as const

function man(c: Ctx, look: Look, pose: Pose, step: number, face: number) {
  const coat = COATS[look.side]!, skin = SKINS[face % 3]!, storm = look.kind === STORM, [main, light, dark] = storm ? [coat[2], coat[0], coat[3]] : coat, legs = storm ? '#3b3a3c' : coat[3]
  const head = (x: number, y: number) => {
    rect(c, x - 3, y, 6, 5, skin)
    rect(c, x - 3, y, 2, 4, face % 2 ? '#6b4024' : '#3a2a2a')
    dot(c, x + 1, y + 2, INK)
    dot(c, x + 3, y + 2, skin)
    if (look.mask) {
      rect(c, x - 1, y + 1, 5, 4, '#6f7a55')
      rect(c, x + 1, y + 2, 2, 1, PAPER)
      rect(c, x + 3, y + 4, 2, 2, '#3f4632')
    } else if (face === 1) rect(c, x + 1, y + 3, 3, 1, '#5a3520')
    else if (face === 2) rect(c, x - 1, y + 4, 4, 1, '#2b2130')
    else if (face === 3) rect(c, x + 3, y + 3, 2, 1, '#8a5631')
    hat(c, look, x, y)
  }
  if (pose === 'fallen') {
    rect(c, -8, -2, 4, 2, legs)
    rect(c, -5, -3, 7, 3, main)
    rect(c, -5, -1, 7, 1, dark)
    rect(c, 2, -3, 4, 3, skin)
    return
  }
  if (pose === 'crawl') {
    rect(c, -9 + step % 2, -3, 6, 2, legs)
    rect(c, -5, -5, 8, 3, main)
    rect(c, -5, -5, 8, 1, light)
    rect(c, -5, -3, 8, 1, dark)
    head(6, -9)
    line(c, 4, -3, 12, -4, WOODEN)
    return
  }
  const moves = pose === 'walk' || pose === 'run', [back, front, bob] = moves ? STEPS[step % 4]! : pose === 'duck' ? [-3, 1, 0] : pose === 'stab' ? [-4, 2, 0] : [-2, 1, 0], wide = pose === 'run' ? 1.5 : 1
  const down = pose === 'duck' ? 5 : 0, lean = pose === 'run' ? 2 : pose === 'stab' ? 2 : pose === 'duck' ? 1 : 0, top = -11 + down - bob
  // Legs and boots
  for (const [foot, hip, shade] of [[back * wide, -2, dark === legs ? INK : '#14192f'], [front * wide, 1, legs]] as const) {
    line(c, hip, top + 6, foot, -2, hip < 0 ? shade : legs, 2)
    rect(c, foot, -1, 3, 1, BOOT)
  }
  // Pack, body, belt
  if (pose !== 'duck' && !storm) {
    rect(c, lean - 6, top + 1, 3, 4, WOOD_DARK)
    rect(c, lean - 6, top, 3, 1, '#b99a6a')
  }
  rect(c, lean - 3, top, 6, 7, main)
  rect(c, lean - 3, top, 2, 7, dark)
  rect(c, lean, top, 3, 1, light)
  rect(c, lean - 3, top + 5, 6, 1, WOOD_DARK)
  dot(c, lean + 1, top + 5, GOLD)
  if (storm) rect(c, lean - 3, top + 2, 2, 2, '#b99a6a')
  head(lean, top - 5)
  const x = lean, y = top + 2
  if (pose === 'duck') {
    line(c, x - 2, y - 4, x + 5, y - 1, main, 2)
    return
  }
  if (pose === 'cheer') {
    line(c, x + 2, y, x + 5, y - 7, main, 2)
    rect(c, x + 5, y - 9, 2, 2, skin)
    line(c, x - 3, y, x - 5, y + 3, dark, 2)
    return
  }
  if (look.kind === SAPPERS) {
    line(c, x - 3, y + 4, x + 6, y - 4, WOODEN)
    rect(c, x + 6, y - 8, 3, 4, STEEL)
    dot(c, x + 7, y - 9, STEEL_LIGHT)
  } else if (pose === 'aim') {
    line(c, x - 1, y - 1, x + 5, y - 1, WOODEN, 2)
    line(c, x + 5, y - 1, x + 12, y - 1, STEEL_DARK)
  } else if (pose === 'run' || pose === 'stab') {
    const far = pose === 'stab' && step % 2 ? 3 : 0
    line(c, x - 3 + far, y + 3, x + 5 + far, y, WOODEN, 2)
    line(c, x + 6 + far, y, x + 11 + far, y - 2, STEEL_LIGHT)
  } else {
    line(c, x + 3, y + 6, x + 4, y - 7, WOODEN)
    line(c, x + 4, y - 8, x + 4, y - 11, STEEL_LIGHT)
  }
  rect(c, x, y, 3, 2, light)
  rect(c, x + 3, y, 2, 2, skin)
}
/** One soldier, about 19 high. There are four faces and four steps. */
export const soldier = (look: Look, pose: Pose, step: number, face: number): Picture => {
  const frame = ((Math.floor(step) % 4) + 4) % 4, own = face & 3
  return picture(`man${look.side}${look.kind === STORM || look.kind === SAPPERS ? look.kind : 0}${Number(look.steel)}${Number(look.mask)}${pose}${frame}${own}`, [12, 25, 18, 2], c => man(c, look, pose, frame, own))
}

/** Somebody nobody came back for: 0 just now, 1 a while ago, 2 mostly bones in a coat, 3 only bones */
export const remains = (side: number, steel: boolean, stage: number, seed: number) => picture(`rest${side}${Number(steel)}${stage}${seed & 3}`, [12, 8, 12, 2], (c) => {
  const [coat, , dark, legs] = COATS[side]!, bone = '#efe4c8', old = '#c9b894', look = { side, kind: 0, steel, mask: false }, turn = seed & 1
  if (stage < 2) {
    const skin = stage ? '#a8b07a' : SKINS[seed % 3]!
    rect(c, -8, -2, 4, 2, legs)
    rect(c, -9, -3, 2, 2, BOOT)
    rect(c, -5, -3, 7, 3, stage ? dark : coat)
    rect(c, -5, -1, 7, 1, dark)
    rect(c, 2, -3, 4, 3, skin)
    if (turn) rect(c, -2, -5, 2, 3, stage ? dark : coat)
    if (stage) for (const x of [-4, 0]) dot(c, x, -3, '#4a5a34')
    hat(c, look, 9, -1)
    return
  }
  // Ribs, a skull, and what the rats left of the coat
  rect(c, -9, -1, 5, 1, bone)
  dot(c, -9, -2, bone)
  for (let i = 0; i < 3; i++) rect(c, -3 + i * 2, -3, 1, 3, i % 2 ? old : bone)
  rect(c, -4, -1, 7, 1, old)
  rect(c, 3, -4, 4, 3, bone)
  rect(c, 4, -1, 2, 1, old)
  dot(c, 5, -3, INK)
  if (stage < 3) {
    rect(c, -5, -3, 4, 2, dark)
    hat(c, look, 10, -1)
  } else if (turn) line(c, -2, -5, 3, -4, bone)
})
export const rat = (step: number, still: boolean) => picture(`rat${step & 1}${Number(still)}`, [8, 6, 6, 1], (c) => {
  rect(c, -3, -3, 5, 2, '#6f6272')
  rect(c, -2, -4, 3, 1, '#8d8090')
  rect(c, 2, -3, 2, 2, '#8d8090')
  dot(c, 2, -4, '#d79aa0')
  dot(c, 3, -3, INK)
  dot(c, 4, -2, '#d79aa0')
  line(c, -4, -2, -7, still ? -1 : -3, '#d79aa0')
  for (const x of step & 1 ? [-3, 1] : [-2, 2]) dot(c, x, -1, '#4c4152')
})
export const crow = (step: number, still: boolean) => picture(`crow${step & 3}${Number(still)}`, [6, 7, 6, 5], (c) => {
  const ink = '#2f2740'
  if (still) {
    rect(c, -3, -4, 5, 3, ink)
    rect(c, 1, -6 + (step & 1) * 3, 3, 2, ink)
    dot(c, 4, -5 + (step & 1) * 3, GOLD)
    dot(c, 0, -1, GOLD)
    return
  }
  const up = [-3, -1, 2, -1][step & 3]!
  rect(c, -2, -1, 5, 2, ink)
  dot(c, 3, -1, GOLD)
  line(c, 0, 0, -3, up, ink)
  line(c, 1, 0, 4, up - 1, ink)
}, true)

/** A machine gun on its legs */
export const gun = (hot: number) => picture(`gun${hot}`, [8, 14, 22, 2], (c) => {
  line(c, 0, -6, -4, -1, STEEL_DARK)
  line(c, 0, -6, 4, -1, STEEL_DARK)
  rect(c, -5, -9, 8, 4, STEEL_DARK)
  rect(c, -5, -9, 8, 1, STEEL)
  rect(c, 3, -9, 8, 3, STEEL)
  rect(c, 3, -9, 8, 1, STEEL_LIGHT)
  rect(c, 11, -8, 2, 1, INK)
  rect(c, -3, -5, 4, 3, '#8f8a4c')
  if (hot) muzzle(c, 14, -8, hot)
})
function muzzle(c: Ctx, x: number, y: number, big: number) {
  rect(c, x, y - 1, 2 + big, 3, GOLD)
  rect(c, x, y, 4 + big * 2, 1, PAPER)
  dot(c, x + 2, y - 2 - big, GOLD)
  dot(c, x + 2, y + 2 + big, GOLD)
}
export const spark = (big: number) => picture(`muzzle${big}`, [2, 6, 12, 6], c => muzzle(c, 0, 0, big), true)

function wheel(c: Ctx, x: number, y: number, r: number, ink = WOODEN, turn = 0) {
  blob(c, x, y, r, r, INK)
  blob(c, x, y, r - 1, r - 1, ink)
  blob(c, x, y, r - 2, r - 2, '#2a2035')
  if (r > 3) for (const [dx, dy] of turn % 2 ? [[1, 1], [1, -1]] as const : [[1, 0], [0, 1]] as const) line(c, x - dx * (r - 2), y - dy * (r - 2), x + dx * (r - 3), y + dy * (r - 3), ink)
  rect(c, x - 1, y - 1, 2, 2, STEEL_LIGHT)
}
export const cannon = (side: number, kick: number) => picture(`cannon${side}${kick}`, [18, 18, 26, 2], (c) => {
  const k = -kick * 2
  line(c, -14 + k, -1, 0 + k, -7, STEEL_DARK, 2)
  rect(c, -4 + k, -11, 10, 4, STEEL_DARK)
  rect(c, 4 + k, -11, 14, 3, STEEL)
  rect(c, 4 + k, -11, 14, 1, STEEL_LIGHT)
  poly(c, [2 + k, -3, 1 + k, -15, 4 + k, -15, 6 + k, -3], COATS[side]![0])
  rect(c, 2 + k, -15, 1, 11, COATS[side]![1])
  wheel(c, k, -5, 5)
  if (kick) muzzle(c, 18 + k, -10, 2)
})
export const horse = (side: number, step: number, face: number, still: boolean) => {
  const frame = still ? 0 : Math.floor(step) & 3
  return picture(`horse${side}${frame}${face & 1}${Number(still)}`, [18, 32, 22, 2], (c) => {
    const [coat, light] = face & 1 ? ['#5a3826', '#7d5236'] : ['#9a6238', '#c2875a'], legs = still ? [0, 0, 0, 0] : [[-4, 3, 4, -2], [-1, 0, 1, 1], [3, -4, -3, 4], [0, 1, 0, -1]][frame]!
    for (const [i, x] of [-8, -5, 5, 8].entries()) {
      line(c, x, -8, x + legs[i]!, -2, i % 2 ? coat! : '#3c2620', 2)
      rect(c, x + legs[i]!, -1, 2, 1, INK)
    }
    rect(c, -10, -14, 20, 7, coat!)
    rect(c, -10, -14, 20, 2, light!)
    poly(c, [6, -10, 9, -20, 13, -22, 14, -14, 10, -8], coat!)
    rect(c, 10, -23, 8, 5, coat!)
    rect(c, 10, -23, 8, 1, light!)
    rect(c, 16, -20, 3, 2, '#3c2620')
    dot(c, 14, -21, INK)
    line(c, 8, -21, 6, -13, INK, 2)
    line(c, -11, -13, -14, -7 - (frame & 1) * 2, INK, 2)
    rect(c, -3, -15, 7, 4, COATS[side]![2])
    c.save()
    c.translate(0, -8)
    man(c, { side, kind: 0, steel: false, mask: false }, still ? 'stand' : 'stab', 0, face & 3)
    c.restore()
  })
}

function tracks(c: Ctx, dots: readonly number[], turn: number) {
  poly(c, dots, '#39404f')
  for (let i = 0; i < dots.length; i += 2) {
    const x1 = dots[i]!, y1 = dots[i + 1]!, x2 = dots[(i + 2) % dots.length]!, y2 = dots[(i + 3) % dots.length]!
    line(c, x1, y1 - 1, x2, y2 - 1, STEEL_DARK)
    const long = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))
    for (let d = turn % 3; d < long; d += 3) dot(c, x1 + (x2 - x1) * d / long, y1 - 1 + (y2 - y1) * d / long, STEEL_LIGHT)
  }
}
export const tank = (kind: number, side: number, turn: number, kick: number, stuck = false) => {
  const frame = ((Math.floor(turn) % 3) + 3) % 3, [coat, light, dark] = COATS[side]!
  if (kind === LANDSHIP) return picture(`ship${side}${frame}${kick}`, [52, 62, 62, 2], (c) => {
    // A house on tracks: two sets of them, three turrets, a bridge and a flag.
    tracks(c, [-46, -6, -40, 0, 32, 0, 50, -14, 46, -22, -40, -22, -48, -14], frame)
    for (let i = 0; i < 6; i++) wheel(c, -35 + i * 12, -6, 5, STEEL_DARK, frame)
    rect(c, -42, -33, 82, 14, coat)
    rect(c, -42, -33, 82, 2, light)
    rect(c, -42, -22, 82, 3, dark)
    for (let i = 0; i < 10; i++) dot(c, -38 + i * 8, -28, STEEL_LIGHT)
    rect(c, -32, -46, 42, 13, coat)
    rect(c, -32, -46, 42, 2, light)
    for (let i = 0; i < 5; i++) rect(c, -28 + i * 8, -42, 4, 3, GLOW)
    rect(c, -22, -55, 18, 9, dark)
    rect(c, -22, -55, 18, 1, light)
    rect(c, -18, -52, 10, 2, GLOW)
    for (const x of [-30, -26]) rect(c, x, -54, 3, 9, '#39404f')
    rect(c, -12, -61, 1, 7, STEEL_LIGHT)
    rect(c, -11, -61, 8, 4, light)
    rect(c, 12, -41, 16, 9, STEEL_DARK)
    rect(c, 12, -41, 16, 2, STEEL)
    for (const [x, y] of [[28, -39], [38, -30]] as const) {
      rect(c, x - kick * 3, y, 20, 4, STEEL_DARK)
      rect(c, x - kick * 3, y, 20, 1, STEEL_LIGHT)
      if (kick) muzzle(c, x + 18, y + 2, 3)
    }
    rect(c, -48, -30, 6, 4, STEEL_DARK)
  })
  if (kind === WHIPPET) return picture(`whip${side}${frame}${kick}`, [24, 26, 26, 2], (c) => {
    tracks(c, [-17, -3, -13, 0, 11, 0, 17, -5, 15, -9, -13, -9, -18, -6], frame)
    for (let i = 0; i < 4; i++) wheel(c, -10 + i * 7, -4, 3, STEEL_DARK, frame)
    poly(c, [-13, -8, -10, -14, 7, -14, 14, -8], coat)
    rect(c, -9, -14, 15, 1, light)
    rect(c, -5, -21, 10, 7, coat)
    rect(c, -5, -21, 10, 1, light)
    rect(c, -5, -15, 10, 1, dark)
    rect(c, 1, -18, 3, 1, INK)
    rect(c, 5 - kick, -19, 9, 2, STEEL_DARK)
    line(c, -14, -6, -20, -2, STEEL_DARK, 2)
    if (kick) muzzle(c, 13, -18, 1)
  })
  return picture(`tank${side}${frame}${kick}${Number(stuck)}`, [30, 30, 32, 2], (c) => {
    const hull = [-25, -7, -19, 0, 12, 0, 26, -14, 23, -20, 14, -21, -17, -14, -25, -11]
    tracks(c, hull, frame)
    poly(c, hull.map((v, i) => i % 2 ? v * 0.72 - 3 : v * 0.82), '#4b5364')
    poly(c, [-16, -4, -12, -12, 12, -15, 14, -8, 8, -4], coat)
    line(c, -11, -12, 11, -15, light)
    rect(c, -14, -5, 22, 1, dark)
    for (const x of [-10, -5, 0, 5]) dot(c, x, -7, STEEL_LIGHT)
    rect(c, -3, -23, 11, 7, coat)
    rect(c, -3, -23, 11, 1, light)
    rect(c, 3, -20, 4, 1, INK)
    rect(c, -3, -13, 7, 6, dark)
    rect(c, 3 - kick, -11, 15, 3, STEEL_DARK)
    rect(c, 3 - kick, -11, 15, 1, STEEL)
    if (kick) muzzle(c, 18, -10, 2)
  })
}
/** What is left of one */
export const wreck = (kind: number, seed: number) => picture(`wreck${kind}${seed & 3}`, [50, 46, 50, 2], (c) => {
  const big = kind === LANDSHIP ? 2 : kind === WHIPPET ? 0.75 : 1, dots = [-25, -5, -19, 0, 12, 0, 22, -9, 15, -14, 4, -9, -4, -15, -14, -10, -25, -11].map(v => Math.round(v * big))
  poly(c, dots, '#3a3340')
  for (let i = 0; i < dots.length - 2; i += 2) line(c, dots[i]!, dots[i + 1]! - 1, dots[i + 2]!, dots[i + 3]! - 1, '#57505f')
  for (let i = 0; i < 12 * big; i++) dot(c, (hash(i + seed) - 0.5) * 36 * big, -2 - hash(i + seed + 9) * 7 * big, i % 3 ? '#8a4a2c' : '#c06a3a')
  line(c, 2 * big, -8 * big, 12 * big, -15 * big, '#57505f', 2)
})

export const plane = (side: number, spin: number) => picture(`plane${side}${spin & 1}`, [24, 14, 16, 14], (c) => {
  const [coat, light, dark] = COATS[side]!
  poly(c, [-22, -2, 8, -4, 12, -1, 8, 4, -18, 1], coat)
  line(c, -18, -2, 8, -4, light)
  poly(c, [-23, -9, -19, -9, -15, -1, -22, 0], dark)
  for (const x of [-4, 5]) line(c, x, -10, x, 6, WOODEN)
  rect(c, -8, -11, 17, 2, PAPER)
  rect(c, -8, -9, 17, 1, '#c9b48d')
  rect(c, -7, 5, 17, 2, PAPER)
  rect(c, -7, 7, 17, 1, '#c9b48d')
  rect(c, -2, -8, 4, 4, SKINS[0]!)
  rect(c, -3, -8, 4, 2, WOOD_DARK)
  wheel(c, 1, 10, 3)
  blob(c, -12, -1, 2, 2, PAPER)
  dot(c, -12, -1, side ? INK : RED)
  rect(c, 12, spin & 1 ? -7 : -2, 1, spin & 1 ? 13 : 3, '#2c2030')
})
export const airship = (side: number, fire: number) => picture(`zep${side}${fire}`, [52, 20, 52, 24], (c) => {
  const [coat, light, dark] = COATS[side]!
  poly(c, [-50, -14, -40, -12, -32, 0, -40, 10, -50, 12, -44, 0], dark)
  blob(c, 0, 0, 48, 14, '#cfc3a4')
  blob(c, 2, -3, 45, 10, '#efe4c6')
  blob(c, 6, -7, 34, 4, PAPER)
  for (const x of [-30, -14, 2, 18, 33]) line(c, x, -12 + Math.abs(x) / 9, x, 12 - Math.abs(x) / 9, '#a8997a')
  rect(c, -22, -5, 40, 8, coat)
  rect(c, -22, -5, 40, 1, light)
  rect(c, -6, -3, 8, 4, PAPER)
  rect(c, -4, -2, 4, 2, side ? INK : RED)
  for (const x of [-20, 14]) {
    rect(c, x, 14, 14, 5, WOODEN)
    rect(c, x, 14, 14, 1, PLANK[2]!)
    for (let i = 0; i < 3; i++) rect(c, x + 2 + i * 4, 16, 2, 2, GLOW)
  }
  rect(c, -24, 15, 1, 5, STEEL)
  if (fire) for (let i = 0; i < 22 * fire; i++) {
    const x = (hash(i * 3 + fire) - 0.5) * 84, y = -4 - hash(i + fire * 7) * 12
    blob(c, x, y, 3 + hash(i) * 4, 4 + hash(i + 5) * 4, i % 3 ? '#ff8a2b' : i % 2 ? GOLD : '#c9341f')
  }
})
/** A visitor who heard there was something to see, with snacks. `look` is where the eyes go. */
export const saucer = (beat: number, look: number) => picture(`ufo${beat & 3}${look}`, [26, 24, 26, 8], (c) => {
  blob(c, 0, -7, 12, 11, '#9fe8f0')
  blob(c, -3, -10, 5, 5, '#dffbff')
  // Big head, big eyes, a bucket of popcorn
  blob(c, 0, -8, 6, 6, '#6fd05a')
  rect(c, -4, -12, 8, 2, '#a6ee86')
  for (const x of [-4, 1]) rect(c, x + look, -9, 3, 4, INK)
  for (const x of [-4, 1]) dot(c, x + look, -9, PAPER)
  rect(c, -1 + look, -4, beat & 1 ? 3 : 2, 1, '#2d6b35')
  rect(c, 6, -6, 5, 6, RED)
  rect(c, 8, -6, 1, 6, PAPER)
  rect(c, 6, -8, 5, 2, PAPER)
  if (beat & 2) dot(c, 5, -9, PAPER)
  poly(c, [-24, 1, -14, -3, 14, -3, 24, 1, 14, 5, -14, 5], '#9aa5b8')
  rect(c, -14, -3, 28, 1, '#dfe7ef')
  poly(c, [-20, 2, 20, 2, 12, 6, -12, 6], '#5d6880')
  for (let i = 0; i < 6; i++) rect(c, -17 + i * 6, 1, 3, 2, (i + beat) % 3 ? '#ffcf21' : '#ff5b8a')
})
/** Somebody in a basket looks at the other side through field glasses. */
export const balloon = (side: number) => picture(`balloon${side}`, [14, 46, 14, 2], (c) => {
  const [coat, light, dark] = COATS[side]!
  blob(c, 0, -33, 12, 12, coat)
  blob(c, 3, -36, 8, 7, light)
  blob(c, -5, -30, 5, 7, dark)
  poly(c, [-7, -23, 7, -23, 2, -14, -2, -14], dark)
  line(c, -3, -15, -3, -9, PAPER)
  line(c, 3, -15, 3, -9, PAPER)
  rect(c, -2, -12, 4, 4, SKINS[0]!)
  rect(c, -4, -8, 9, 6, WOODEN)
  rect(c, -4, -8, 9, 1, PLANK[2]!)
})

/** Bricks, a light top and lit windows */
function wall(c: Ctx, x: number, y: number, wide: number, high: number, [main, dark, light]: readonly string[], lit = 0.6, seed = 1, row = 7) {
  rect(c, x, y, wide, high, main!)
  for (let j = 1; j < high; j += 3) for (let i = (j % 2) * 2; i + 2 <= wide; i += 5) rect(c, x + i, y + j, 2, 1, dark!)
  rect(c, x, y, wide, 1, light!)
  rect(c, x + wide - 2, y + 1, 2, high - 1, dark!)
  for (let j = 3; j + 4 < high; j += row) for (let i = 2; i + 3 < wide - 1; i += 6) {
    rect(c, x + i, y + j, 3, 4, INK)
    if (hash(seed + i * 7 + j) < lit) rect(c, x + i, y + j, 3, 3, GLOW)
  }
}
function chimney(c: Ctx, x: number, top: number, wide = 4) {
  rect(c, x, top, wide, -top, BRICK[0]!)
  rect(c, x, top, 1, -top, BRICK[2]!)
  rect(c, x + wide - 1, top, 1, -top, BRICK[1]!)
  for (let y = top + 6; y < 0; y += 8) rect(c, x, y, wide, 1, BRICK[1]!)
  rect(c, x - 1, top, wide + 2, 2, PAPER)
}
function roof(c: Ctx, x: number, y: number, wide: number, high: number, [main, dark, light]: readonly string[]) {
  poly(c, [x - 2, y, x + high, y - high, x + wide - high, y - high, x + wide + 2, y], main!)
  for (let j = 2; j < high; j += 3) line(c, x + j, y - j, x + wide - j, y - j, dark!)
  line(c, x + high, y - high, x + wide - high, y - high, light!)
}
export const pennant = (side: number, wave: number) => picture(`flag${side}${wave}`, [3, 24, 12, 1], c => banner(c, 0, -22, side, wave, 1, 22))
function banner(c: Ctx, x: number, y: number, side: number, wave = 0, big = 1, pole = 10 * big) {
  rect(c, x, y, 1, pole, STEEL_LIGHT)
  const [coat, light] = COATS[side]!
  for (let i = 0; i < 8 * big; i++) rect(c, x + 1 + i, y + Math.round(Math.sin(i * 0.9 + wave * 2.1)), 1, 5 * big, i % 4 ? coat : light)
}
function heart(c: Ctx, x: number, y: number) {
  blob(c, x + 4, y + 4, 6, 6, PAPER)
  for (const [j, [a, b]] of ([[1, 7], [0, 8], [1, 7], [2, 6], [3, 5]] as const).entries()) rect(c, x + a, y + 2 + j, b - a, 1, RED)
  rect(c, x + 3, y + 2, 2, 1, PAPER)
}
function tent(c: Ctx, x: number, wide: number, high: number, [main, dark, light]: readonly string[]) {
  poly(c, [x, 0, x + wide / 2, -high, x + wide, 0], main!)
  poly(c, [x + wide / 2, -high, x + wide, 0, x + wide * 0.62, 0], dark!)
  line(c, x + 1, -1, x + wide / 2, -high, light!)
  poly(c, [x + wide * 0.38, 0, x + wide / 2, -high * 0.6, x + wide * 0.56, 0], INK)
}
const SLATE = ['#4c5570', '#353c55', '#7782a0'], TILE = ['#b4472f', '#7d2b25', '#de7450'], GREEN = ['#5f7a45', '#42582f', '#8ba765']

/** Where the smoke comes out, seen from the feet of a building */
export const SMOKE: Record<number, (level: number) => [number, number][]> = {
  [FACTORY]: level => [[-22, -30], [-12, -37], [14, -43], [22, -51]].slice(0, Math.min(4, level)) as [number, number][],
  [WORKS]: level => level > 1 ? [[-24, -32]] : [],
  [STATION]: () => []
}
/** A building behind the front. It gets bigger with every step, up to a whole block. */
export const building = (kind: number, side: number, level: number, wave: number, hurt: boolean) => picture(`site${kind}${side}${level}${wave}${Number(hurt)}`, [34, 84, 36, 2], (c) => {
  const [coat, light] = COATS[side]!
  if (!level) {
    // Poles and planks, and a heap of bricks.
    for (const x of [-20, -4, 12]) rect(c, x, -22, 2, 22, WOODEN)
    for (const y of [-8, -16, -22]) rect(c, -22, y, 38, 1, PLANK[2]!)
    line(c, -20, -8, -4, -16, WOODEN)
    poly(c, [18, 0, 23, -6, 30, 0], BRICK[0]!)
    return
  }
  if (kind === FACTORY) {
    const tops = [30, 37, 43, 51], xs = [-25, -15, 11, 19]
    for (let i = 0; i < Math.min(4, level); i++) chimney(c, xs[i]!, -tops[i]!, i > 1 ? 5 : 4)
    const bays = Math.min(4, level), wide = 14 * bays, x = -28
    wall(c, x, -16, wide, 16, BRICK, 0.8, 3)
    for (let i = 0; i < bays; i++) {
      poly(c, [x + i * 14, -15, x + i * 14, -25, x + i * 14 + 14, -15], SLATE[0]!)
      poly(c, [x + i * 14 + 1, -15, x + i * 14 + 1, -22, x + i * 14 + 5, -19, x + i * 14 + 5, -15], GLOW)
    }
    rect(c, x + 3, -8, 7, 8, INK)
    rect(c, x + 4, -7, 5, 7, '#ff9a3c')
    if (level > 4) {
      wall(c, -10, -34, 22, 20, BRICK, 1, 5)
      roof(c, -10, -33, 22, 5, SLATE)
      blob(c, 1, -40, 6, 6, GOLD)
      blob(c, 1, -40, 3, 3, INK)
      for (const [dx, dy] of [[-7, 0], [6, 0], [0, -7], [0, 6]] as const) rect(c, 1 + dx - 1, -40 + dy - 1, 3, 3, GOLD)
    }
    rect(c, x + wide - 13, -11, 9, 5, coat)
  } else if (kind === STATION) {
    rect(c, -32, -3, 64, 3, STONE[1]!)
    rect(c, -32, -3, 64, 1, STONE[2]!)
    const wide = [0, 24, 32, 38, 46, 56][level]!, high = [0, 12, 15, 17, 20, 22][level]!, x = -wide / 2
    c.save()
    c.translate(0, -3)
    wall(c, x, -high, wide, high, STONE, 0.7, 8, 9)
    roof(c, x, -high + 1, wide, 7, level > 3 ? SLATE : TILE)
    if (level > 1) {
      const top = -high - [0, 0, 8, 16, 20, 26][level]!
      wall(c, -6, top, 12, -top - 4, STONE, 0, 1)
      poly(c, [-8, top + 1, 0, top - 9, 8, top + 1], level > 3 ? SLATE[0]! : TILE[0]!)
      blob(c, 0, top + 6, 4, 4, PAPER)
      line(c, 0, top + 5, 0, top + 3, INK)
      line(c, 0, top + 5, 2, top + 5, INK)
    }
    if (level > 3) for (const at of [x + 2, x + wide - 10]) {
      wall(c, at, -high - 9, 8, 12, STONE, 1, at)
      poly(c, [at - 1, -high - 8, at + 4, -high - 15, at + 9, -high - 8], SLATE[0]!)
    }
    rect(c, -5, -8, 10, 8, INK)
    rect(c, -4, -7, 8, 7, '#a8713f')
    c.restore()
    for (const at of [-27, 26]) {
      rect(c, at, -14, 1, 12, INK)
      blob(c, at, -15, 2, 2, GLOW)
    }
  } else if (kind === BARRACKS) {
    if (level < 3) tent(c, -32, 20, 14, GREEN)
    if (level < 2) tent(c, -8, 22, 16, GREEN)
    if (level > 1) {
      const wide = [0, 0, 26, 40, 44, 50][level]!, high = [0, 0, 14, 20, 24, 30][level]!, x = level === 2 ? -6 : -30
      wall(c, x, -high, wide, high, level > 3 ? STONE : PLANK, 0.75, level)
      roof(c, x, -high + 1, wide, 6, level > 3 ? SLATE : GREEN)
      rect(c, x + wide / 2 - 4, -9, 8, 9, WOOD_DARK)
    }
    if (level > 3) {
      // A tower to look out from.
      const top = level > 4 ? -48 : -38
      wall(c, 18, top, 12, -top, STONE, 0.4, 2, 10)
      rect(c, 16, top - 3, 16, 5, STONE[1]!)
      for (let i = 0; i < 4; i++) rect(c, 16 + i * 4, top - 6, 3, 3, STONE[0]!)
      banner(c, 24, top - 17, side, wave, 1, 14)
    } else banner(c, 26, -24, side, wave, 1, 24)
  } else if (kind === HOSPITAL) {
    const white = ['#ece6da', '#b9b2ab', '#ffffff']
    if (level < 3) {
      poly(c, [-28, 0, -28, -10, -16, -19, 8 + level * 6, -19, 20 + level * 6, -10, 20 + level * 6, 0], white[0]!)
      poly(c, [-28, -10, -16, -19, 8 + level * 6, -19, 20 + level * 6, -10], white[2]!)
      weave(c, -28, -9, 46 + level * 6, 9, white[1]!, 0.25)
      rect(c, -8, -10, 9, 10, INK)
      heart(c, 6, -18)
    } else {
      const high = [0, 0, 0, 20, 28, 30][level]!, wide = level > 3 ? 58 : 44
      wall(c, -wide / 2, -high, wide, high, white, 0.8, 4)
      roof(c, -wide / 2, -high + 1, wide, 6, TILE)
      if (level > 4) {
        wall(c, -11, -42, 22, 14, white, 0.9, 2)
        blob(c, 0, -43, 11, 10, '#6fb0a5')
        blob(c, 3, -46, 6, 6, '#a9ddcf')
        rect(c, -11, -42, 22, 2, white[1]!)
        rect(c, 0, -58, 1, 6, GOLD)
      }
      rect(c, -5, -10, 10, 10, WOODEN)
      heart(c, -4, level > 4 ? -38 : -high - 3)
    }
  } else if (kind === GUN_PARK) {
    // Big barrels in a row, under nets, behind bags.
    const count = Math.min(3, level), big = level > 3 ? 1.5 : 1
    if (level > 2) {
      poly(c, [-32, -1, -30, -16, -12, -21, 14, -18, 30, -13, 32, 0], GREEN[1]!)
      weave(c, -30, -19, 60, 19, GREEN[0]!, 0.4)
    }
    for (let i = 0; i < count; i++) {
      const x = -24 + i * (level > 3 ? 20 : 19)
      line(c, x, -6, x + 15 * big, -6 - 15 * big, STEEL_DARK, big > 1 ? 5 : 4)
      line(c, x, -6, x + 15 * big, -6 - 15 * big, STEEL, big > 1 ? 2 : 1)
      wheel(c, x, -5, 5)
    }
    if (level > 4) {
      line(c, -22, -10, 20, -62, STEEL_DARK, 7)
      line(c, -22, -10, 20, -62, STEEL, 3)
      line(c, -23, -11, 19, -63, STEEL_LIGHT)
      rect(c, -32, -12, 30, 9, coat)
      rect(c, -32, -12, 30, 1, light)
      for (let i = 0; i < 4; i++) wheel(c, -28 + i * 8, -3, 3, STEEL_DARK)
    }
    for (let i = 0; i < 2 + level; i++) for (let j = 0; j < 2; j++) bag(c, -31 + i * 7 + j * 3, -1 - j * 3)
    for (let i = 0; i < level; i++) {
      rect(c, 20 + i % 3 * 4, -6 - (i > 2 ? 6 : 0), 3, 5, '#b98f3f')
      rect(c, 20 + i % 3 * 4, -7 - (i > 2 ? 6 : 0), 3, 1, GOLD)
    }
  } else if (kind === WORKS) {
    const wide = [0, 34, 42, 50, 56, 60][level]!, high = [0, 18, 21, 25, 29, 33][level]!, x = -wide / 2
    if (level > 1) chimney(c, -27, -32, 4)
    if (level > 2) {
      // The crane
      rect(c, 20, -high - 20, 2, 22, GOLD)
      rect(c, -4, -high - 20, 32, 2, GOLD)
      for (let i = 0; i < 6; i++) dot(c, -2 + i * 5, -high - 19, INK)
      line(c, 0, -high - 18, 0, -high - 6, INK)
      rect(c, -4, -high - 7, 9, 5, STEEL_DARK)
    }
    wall(c, x, -high, wide, high, GREY, 0.5, 6, 11)
    for (let i = 0; i < wide; i += 10) poly(c, [x + i, -high + 1, x + i + 5, -high - 5, Math.min(x + wide, x + i + 10), -high + 1], SLATE[0]!)
    rect(c, -13, -15, 26, 15, INK)
    rect(c, -13, -16, 26, 2, GOLD)
    for (let i = 0; i < 6; i++) rect(c, -11 + i * 4, -16, 2, 2, INK)
    weave(c, -12, -14, 24, 14, '#ff9a3c', 0.18)
    tracks(c, [-9, -4, -5, 0, 9, 0, 16, -7, 14, -11, -4, -8], 0)
    rect(c, -2, -12, 8, 4, coat)
    rect(c, x + 2, -high + 3, 8, 5, coat)
  } else if (kind === LABORATORY) {
    const white = ['#b9c6c4', '#82929a', '#e3efe9'], wide = [0, 24, 30, 36, 44, 50][level]!, high = [0, 13, 15, 19, 22, 24][level]!
    wall(c, -wide / 2, -high, wide, high, white, 0.9, 9)
    rect(c, -wide / 2 - 1, -high - 1, wide + 2, 2, SLATE[0]!)
    rect(c, -4, -9, 8, 9, WOOD_DARK)
    blob(c, wide / 2 - 5, -high - 5, 5, 5, '#63b7a4')
    blob(c, wide / 2 - 4, -high - 7, 2, 2, '#c5f2e1')
    if (level > 1) line(c, -wide / 2 + 3, -high - 1, -wide / 2 + 3, -high - 15, STEEL_LIGHT)
    if (level > 1) for (const y of [5, 9, 13]) rect(c, -wide / 2, -high - y, 7, 1, STEEL)
    if (level > 3) {
      blob(c, 2, -high - 4, 12, 9, SLATE[2]!)
      blob(c, 4, -high - 6, 8, 6, '#a5b0ca')
      line(c, 4, -high - 7, 14, -high - 17, STEEL_DARK, 3)
      rect(c, -11, -high, 26, 2, SLATE[1]!)
    }
    if (level > 2) {
      // A coil on a tower, with something in it that nobody should touch.
      const top = -high - (level > 4 ? 34 : 18), x = -wide / 2 + 12
      poly(c, [x - 4, -high, x - 1, top, x + 2, top, x + 5, -high], STEEL_DARK)
      for (let y = top + 4; y < -high; y += 4) rect(c, x - 3, y, 7, 1, '#d98b45')
      blob(c, x, top - 2, 5, 4, STEEL)
      blob(c, x + 1, top - 3, 2, 2, PAPER)
      for (let i = 0, at = x, y = top - 4; i < 5; i++) line(c, at, y, at += (hash(i + wave * 5) - 0.5) * 12, y -= 2 + hash(i + wave) * 3, '#9ff0ff')
    }
  }
  if (hurt) for (let i = 0; i < 9; i++) {
    const x = (hash(i * 3 + kind) - 0.5) * 48, y = -hash(i + 40) * (14 + level * 4)
    blob(c, x, y, 2 + hash(i) * 3, 2 + hash(i + 3) * 3, '#241a2c')
    dot(c, x - 1, y, '#ff8a2b')
  }
})
function bag(c: Ctx, x: number, y: number) {
  rect(c, x, y - 2, 6, 3, '#cdb484')
  rect(c, x + 1, y - 2, 4, 1, '#ecd9a8')
  rect(c, x, y, 6, 1, '#94794c')
  rect(c, x + 5, y - 1, 1, 1, INK)
}
export const bags = (rows: number, seed: number) => picture(`bags${rows}${seed & 3}`, [12, 20, 14, 1], (c) => {
  for (let row = 0; row < rows; row++) for (let i = 0; i < 3 - Number(row > 1); i++) bag(c, -9 + i * 6 + row * 2 + (hash(seed + row * 3 + i) < 0.3 ? 1 : 0), -1 - row * 3)
})

/** Headquarters: a castle that somebody rich moved out of. */
export const castle = (side: number, wave: number) => picture(`castle${side}${wave}`, [36, 96, 38, 2], (c) => {
  wall(c, -26, -32, 52, 32, STONE, 0.8, 7, 9)
  roof(c, -26, -31, 52, 12, SLATE)
  for (const x of [-34, 22]) {
    wall(c, x, -44, 12, 44, STONE, 0.5, x + 50, 10)
    poly(c, [x - 2, -43, x + 6, -60, x + 14, -43], SLATE[0]!)
    line(c, x - 1, -44, x + 6, -59, SLATE[2]!)
  }
  for (const x of [-12, 8]) {
    rect(c, x, -42, 6, 7, STONE[0]!)
    rect(c, x + 1, -40, 4, 4, GLOW)
    poly(c, [x - 1, -41, x + 3, -46, x + 7, -41], SLATE[1]!)
  }
  rect(c, -6, -13, 12, 13, INK)
  rect(c, -5, -12, 10, 12, WOODEN)
  rect(c, 0, -12, 1, 12, WOOD_DARK)
  rect(c, -9, -1, 18, 1, STONE[2]!)
  rect(c, -4, -50, 8, 8, SLATE[1]!)
  banner(c, -1, -78, side, wave, 2, 29)
})
/** A village house, whole or not */
export const cottage = (seed: number, hurt: number) => picture(`cot${seed % 7}${hurt}`, [14, 34, 14, 2], (c) => {
  const high = 12 + Math.floor(hash(seed) * 6), wide = 18, paint = [STONE, BRICK, PLANK][seed % 3]!
  if (!hurt) {
    chimney(c, 3, -high - 11, 3)
    wall(c, -9, -high, wide, high, paint, 0.5, seed, 9)
    roof(c, -9, -high + 1, wide, 7, seed % 2 ? TILE : SLATE)
    rect(c, 2, -7, 5, 7, WOOD_DARK)
    return
  }
  const left = hurt > 1 ? 5 : high - 2, right = hurt > 1 ? 3 : 7
  poly(c, [-9, 0, -9, -left - 3, -6, -left, -3, -left - 1, 0, -right - 2, 4, -right, 9, -right - 2, 9, 0], paint[0]!)
  for (let j = 2; j < left; j += 3) for (let i = 0; i < 5; i++) dot(c, -8 + i * 2 + j % 2, -j, paint[1]!)
  if (hurt < 2) rect(c, -6, -9, 3, 4, INK)
  for (let i = 0; i < 6; i++) rect(c, -10 + i * 4, -1 - hash(i + seed) * 2, 3, 2, paint[i % 3]!)
  if (hurt < 2) line(c, -2, -5, 6, -11, WOOD_DARK, 2)
})
/** A tree through the seasons and through the war: 0 winter, 1 spring, 2 summer, 3 autumn, 4 bare for good, 5 a stump */
export const tree = (seed: number, state: number) => picture(`tree${seed % 5}${state}`, [14, 44, 16, 2], (c) => {
  const high = 22 + Math.floor(hash(seed + 3) * 10), bark = '#4d3430', light = '#7a5542'
  if (state > 4) {
    rect(c, -2, -7, 4, 7, bark)
    rect(c, -2, -8, 1, 2, light)
    rect(c, 1, -10, 1, 4, bark)
    return
  }
  rect(c, -1, -high, 3, high, bark)
  rect(c, -1, -high, 1, high, light)
  line(c, 0, -high * 0.5, 7, -high * 0.8, bark, 2)
  line(c, 0, -high * 0.62, -7, -high * 0.9, bark)
  line(c, 1, -high, 4, -high - 5, bark)
  if (state === 4) return line(c, 5, -high * 0.7, 11, -high * 0.66, bark)
  const [main, pale, dark] = [['#dfeaf2', '#ffffff', '#a9bccd'], ['#7fae4b', '#b7d96b', '#4f7d3a'], ['#4e8a42', '#84b651', '#2f5f3c'], ['#c8692b', '#f0a03c', '#8e3b28']][state]!
  if (!state) {
    for (const [x, y] of [[-6, 0.9], [3, 0.8], [0, 1.02]] as const) rect(c, x, -high * y - 1, 5, 1, pale!)
    return
  }
  for (const [x, y, r] of [[-5, 0.82, 6], [7, 0.84, 6], [0, 1.08, 8]] as const) {
    blob(c, x, -high * y, r + 1, r, dark!)
    blob(c, x, -high * y - 1, r, r - 1, main!)
    blob(c, x + 2, -high * y - 3, r - 3, r - 4, pale!)
  }
})
export const grave = (side: number, seed: number) => picture(`grave${side}${seed & 1}`, [6, 14, 7, 1], (c) => {
  rect(c, 0, -9, 2, 9, PLANK[0]!)
  rect(c, -3, -7, 8, 2, PLANK[0]!)
  rect(c, -3, -7, 8, 1, PLANK[2]!)
  if (seed & 1) hat(c, { side, kind: 0, steel: true, mask: false }, 1, -9)
})

/** The night train: an engine and its wagons */
export const engine = (side: number, turn: number) => picture(`loco${side}${turn & 1}`, [18, 24, 18, 2], (c) => {
  rect(c, -15, -18, 9, 14, COATS[side]![0])
  rect(c, -16, -19, 11, 2, COATS[side]![1])
  rect(c, -13, -15, 4, 5, GLOW)
  rect(c, -6, -13, 20, 9, '#3b4254')
  rect(c, -6, -13, 20, 2, STEEL_DARK)
  rect(c, 8, -20, 4, 7, '#3b4254')
  rect(c, 7, -21, 6, 2, STEEL)
  rect(c, 14, -11, 1, 4, GOLD)
  poly(c, [12, 0, 12, -4, 17, 0], RED)
  for (const x of [-11, -2, 7]) wheel(c, x, -3, 3, RED, turn)
  rect(c, -11, -4 + (turn & 1), 18, 1, STEEL_LIGHT)
})
export const wagon = (side: number, turn: number, load: number) => picture(`wagon${side}${turn & 1}${load}`, [14, 24, 14, 2], (c) => {
  if (load < 2) for (const x of [-6, 0, 6]) {
    c.save()
    c.translate(x, -4)
    man(c, { side, kind: 0, steel: load > 0, mask: false }, 'duck', 0, Math.abs(x) % 4)
    c.restore()
  }
  else for (const x of [-7, -1, 4]) rect(c, x, -14, 5, 5, PLANK[x < 0 ? 0 : 2]!)
  rect(c, -12, -9, 24, 5, PLANK[1]!)
  rect(c, -12, -9, 24, 1, PLANK[2]!)
  for (const x of [-7, 7]) wheel(c, x, -3, 3, STEEL_DARK, turn)
})

/** Him, with more luggage than is allowed */
export const sleigh = () => picture('sleigh', [26, 32, 20, 4], (c) => {
  line(c, -20, 0, 14, 0, GOLD, 2)
  line(c, 14, 0, 18, -5, GOLD, 2)
  poly(c, [-20, -4, -22, -14, -8, -12, 6, -8, 14, -12, 12, -4], RED)
  line(c, -22, -14, -8, -12, GOLD)
  line(c, -8, -12, 6, -8, GOLD)
  for (const [x, y, ink, band] of [[-20, -19, '#3f9a5a', GOLD], [-14, -22, '#3f78d6', PAPER], [-12, -16, GOLD, RED]] as const) {
    rect(c, x, y, 7, 7, ink)
    rect(c, x + 3, y, 1, 7, band)
  }
  // Red coat, white beard, red cap
  rect(c, -3, -17, 9, 9, RED)
  rect(c, -3, -11, 9, 1, INK)
  rect(c, -3, -9, 9, 1, PAPER)
  rect(c, -2, -23, 7, 5, SKINS[0]!)
  rect(c, -2, -20, 7, 5, PAPER)
  rect(c, 1, -20, 2, 1, RED)
  dot(c, 3, -22, INK)
  rect(c, -3, -25, 9, 2, PAPER)
  poly(c, [-3, -25, 0, -30, 5, -29, 6, -25], RED)
  rect(c, -6, -30, 3, 3, PAPER)
  line(c, 5, -15, 11, -19, RED, 2)
  rect(c, 11, -21, 2, 2, PAPER)
})
export const reindeer = (step: number, first: boolean) => picture(`deer${step & 1}${Number(first)}`, [14, 24, 14, 2], (c) => {
  for (const [x, d] of step & 1 ? [[-7, -3], [-4, 2], [4, 3], [6, -2]] as const : [[-7, 1], [-4, -2], [4, -1], [6, 2]] as const) line(c, x, -6, x + d, -1, '#6b4028', 2)
  rect(c, -9, -11, 17, 6, '#9a6238')
  rect(c, -9, -11, 17, 1, '#c2875a')
  rect(c, -10, -12, 2, 3, PAPER)
  poly(c, [5, -8, 7, -16, 11, -16, 9, -7], '#9a6238')
  rect(c, 7, -18, 7, 4, '#9a6238')
  dot(c, 10, -17, INK)
  rect(c, 13, -17, 2, 2, first ? '#ff3b2b' : INK)
  line(c, 8, -19, 5, -23, '#e9d6a8')
  line(c, 8, -19, 10, -23, '#e9d6a8')
  rect(c, 3, -22, 2, 1, '#e9d6a8')
  rect(c, 1, -11, 2, 6, RED)
})
export const present = (seed: number, open: boolean) => picture(`gift${seed % 4}${Number(open)}`, [12, 30, 12, 1], (c) => {
  const [main, band] = [[RED, PAPER], ['#3f9a5a', GOLD], ['#3f78d6', PAPER], [GOLD, RED]][seed % 4]!
  rect(c, -4, -8, 9, 8, main!)
  rect(c, 0, -8, 1, 8, band!)
  rect(c, -4, -5, 9, 1, band!)
  rect(c, -2, -10, 2, 2, band!)
  rect(c, 1, -10, 2, 2, band!)
  if (!open) return
  blob(c, 0, -23, 10, 6, PAPER)
  rect(c, -11, -22, 22, 5, PAPER)
  for (const x of [-8, -1, 5]) rect(c, x, -28, 4, 9, RED)
  c.clearRect(-11, -19, 23, 3)
  line(c, -9, -20, -3, -11, PAPER)
  line(c, 9, -20, 3, -11, PAPER)
})
export const fir = (wave: number) => picture(`fir${wave}`, [14, 40, 14, 1], (c) => {
  rect(c, -1, -4, 3, 4, WOODEN)
  for (const [y, r] of [[-4, 12], [-12, 9], [-20, 7], [-27, 4]] as const) {
    poly(c, [-r, y, 0, y - 12, r, y], '#2f7a4a')
    poly(c, [-r, y, 0, y - 12, -1, y], '#4ba35f')
  }
  for (let i = 0; i < 9; i++) rect(c, (hash(i) - 0.5) * (18 - i * 1.4), -6 - i * 3, 2, 2, (i + wave) % 3 ? [RED, GOLD, '#79aef5'][i % 3]! : PAPER)
  rect(c, -1, -39, 2, 5, GOLD)
  rect(c, -3, -37, 6, 1, GOLD)
})

/** A small picture of a squad for its button. */
export function portrait(kind: number, side: number, steel = false) {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!
  const big = kind === LANDSHIP
  canvas.width = big ? 112 : 56
  canvas.height = big ? 64 : 32
  const look = { side, kind, steel, mask: false }, x = canvas.width / 2, y = canvas.height - 2, at = (dx: number, made: Picture) => c.drawImage(made.canvas, Math.round(x + dx) - made.x, y - made.y)
  if (kind === LANDSHIP || kind === TANK || kind === WHIPPET) at(big ? -4 : -1, tank(kind, side, 0, 0))
  else if (kind === HORSE) at(-2, horse(side, 0, 0, false))
  else if (kind === GUNNERS) {
    at(-9, soldier(look, 'duck', 0, 1))
    at(1, gun(0))
  } else if (kind === FIELDGUN) {
    at(-14, soldier(look, 'stand', 0, 1))
    at(1, cannon(side, 0))
  } else for (const [i, dx] of [-15, 11, -2].entries()) at(dx, soldier(look, kind === STORM ? 'run' : i < 2 ? 'stand' : 'walk', i, i))
  return canvas.toDataURL()
}
/** And of a building */
export function sketch(kind: number, side: number, level: number) {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!, { canvas: from } = building(kind, side, Math.max(1, level), 0, false), { width, height } = from, { data } = from.getContext('2d')!.getImageData(0, 0, width, height)
  let [left, top, right, low] = [width, height, 0, 0]
  for (let i = 3; i < data.length; i += 4) if (data[i]) {
    const x = (i >> 2) % width, y = Math.floor((i >> 2) / width);
    [left, top, right, low] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(low, y + 1)]
  }
  // As large as fits, in whole pixels
  const wide = right - left, high = low - top, size = Math.max(1, Math.floor(72 / Math.max(wide, high)))
  canvas.width = canvas.height = 72
  c.imageSmoothingEnabled = false
  c.drawImage(from, left, top, wide, high, Math.round((72 - wide * size) / 2), 72 - high * size, wide * size, high * size)
  return canvas.toDataURL()
}
