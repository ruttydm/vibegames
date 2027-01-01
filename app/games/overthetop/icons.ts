import { COATS, GOLD, RED } from './art'
import { blob, dot, hash, INK, line, PAPER, picture, poly, rect, sheet, weave, woven, type Ctx } from './pixels'
import { GROUNDS, MUD, VILLAGE, WATER, WOOD } from './rules'

const STEEL = '#b9c4d4', DARK = '#6b7488', PLANK = '#a8703f', BARK = '#6f452b', FIRE = '#ff8a2b'
/** Small pictures for the buttons, 16 by 16. */
const ICONS: Record<string, (c: Ctx) => void> = {
  dig(c) {
    line(c, 2, 2, 9, 9, PLANK, 2)
    rect(c, 1, 1, 4, 2, BARK)
    rect(c, 1, 1, 2, 4, BARK)
    poly(c, [8, 10, 12, 6, 15, 10, 15, 15, 10, 15], STEEL)
    line(c, 10, 11, 13, 14, DARK)
  },
  wire(c) {
    for (const x of [3, 12]) rect(c, x, 2, 2, 13, PLANK)
    line(c, 0, 5, 15, 9, STEEL)
    line(c, 0, 9, 15, 5, STEEL)
    line(c, 0, 12, 15, 12, STEEL)
    for (const [x, y] of [[1, 3], [7, 5], [14, 3], [5, 10], [10, 10], [7, 13]] as const) rect(c, x, y, 1, 3, PAPER)
  },
  barrage(c) {
    poly(c, [3, 7, 9, 1, 14, 1, 14, 6, 8, 12], '#d9a62e')
    poly(c, [9, 1, 14, 1, 14, 6], RED)
    line(c, 5, 7, 10, 2, '#ffe27a')
    line(c, 2, 10, 5, 13, BARK, 2)
    for (const [x, y] of [[0, 15], [3, 15], [0, 12]] as const) dot(c, x, y, FIRE)
  },
  curtain(c) {
    for (const [x, y, r] of [[2, 11, 3], [7, 8, 4], [12, 5, 4]] as const) {
      blob(c, x, y, r, r, FIRE)
      blob(c, x, y, r - 1.5, r - 1.5, '#ffe27a')
    }
    rect(c, 0, 14, 16, 2, PLANK)
  },
  gas(c) {
    for (const [x, y, r] of [[5, 9, 5], [10, 7, 5], [11, 11, 4], [5, 12, 4]] as const) blob(c, x, y, r, r, '#a8c43a')
    blob(c, 7, 7, 4, 3, '#dbe86b')
    for (const x of [4, 9]) rect(c, x, 7, 3, 3, INK)
    for (const x of [6, 8]) rect(c, x, 12, 1, 2, INK)
  },
  mine(c) {
    for (const x of [2, 6, 10]) {
      rect(c, x, 5, 4, 10, RED)
      rect(c, x, 5, 1, 10, '#ff8160')
      rect(c, x + 1, 4, 2, 1, PAPER)
    }
    rect(c, 1, 9, 14, 2, INK)
    line(c, 8, 4, 12, 1, PAPER)
    rect(c, 13, 0, 2, 2, GOLD)
  },
  plane(c) {
    rect(c, 1, 6, 12, 4, '#7c9a54')
    rect(c, 3, 2, 8, 2, '#a9c477')
    rect(c, 3, 11, 8, 2, '#a9c477')
    for (const x of [4, 9]) rect(c, x, 3, 1, 9, PLANK)
    rect(c, 0, 4, 2, 4, '#a9c477')
    rect(c, 13, 3, 1, 10, STEEL)
    dot(c, 14, 8, GOLD)
    rect(c, 6, 5, 2, 2, PAPER)
  },
  biggun(c) {
    line(c, 4, 9, 13, 1, DARK, 3)
    line(c, 5, 8, 14, 0, STEEL)
    rect(c, 1, 10, 13, 2, DARK)
    for (const x of [2, 6, 10]) blob(c, x + 1.5, 13.5, 2, 2, BARK)
    rect(c, 0, 15, 16, 1, STEEL)
  },
  airship(c) {
    blob(c, 8, 6, 7, 4, '#e8dcb8')
    blob(c, 8, 4, 5, 1.5, PAPER)
    poly(c, [0, 2, 3, 5, 3, 7, 0, 10], RED)
    rect(c, 6, 10, 5, 2, BARK)
    rect(c, 8, 13, 1, 3, FIRE)
  },
  back(c) {
    poly(c, [0, 7, 6, 1, 6, 5, 12, 5, 15, 8, 15, 14, 11, 14, 11, 9, 6, 9, 6, 13], GOLD)
    rect(c, 7, 5, 5, 1, '#fff0a0')
  },
  up(c) {
    poly(c, [8, 1, 15, 8, 11, 8, 11, 15, 5, 15, 5, 8, 1, 8], '#8ed04b')
    line(c, 7, 2, 2, 7, '#d3f09a')
  },
  raze(c) {
    rect(c, 2, 7, 7, 8, '#a8503c')
    rect(c, 2, 7, 7, 1, '#c96b4c')
    rect(c, 4, 10, 3, 2, INK)
    poly(c, [9, 7, 13, 11, 12, 15, 9, 15], '#a8503c')
    line(c, 15, 0, 11, 4, STEEL)
    blob(c, 10, 5, 3, 3, DARK)
    dot(c, 9, 4, PAPER)
  },
  whistle(c) {
    blob(c, 6, 9, 5, 5, STEEL)
    rect(c, 6, 4, 10, 4, STEEL)
    rect(c, 6, 4, 10, 1, PAPER)
    blob(c, 6, 9, 2, 2, INK)
    dot(c, 6, 9, GOLD)
    rect(c, 9, 2, 2, 2, DARK)
    for (const [x, y] of [[1, 1], [4, 0], [0, 4]] as const) dot(c, x, y, GOLD)
  },
  idea(c) {
    blob(c, 8, 6, 5, 6, GOLD)
    blob(c, 7, 4, 2, 2, '#fff6c0')
    rect(c, 6, 11, 4, 2, STEEL)
    rect(c, 6, 13, 4, 1, DARK)
    rect(c, 7, 14, 2, 1, STEEL)
  },
  town(c) {
    rect(c, 11, 1, 3, 7, '#c96b4c')
    rect(c, 10, 0, 5, 1, PAPER)
    poly(c, [1, 15, 1, 6, 5, 9, 5, 6, 9, 9, 9, 6, 13, 9, 15, 9, 15, 15], '#a8503c')
    for (const x of [3, 7, 11]) rect(c, x, 11, 2, 2, '#ffe27a')
  },
  heart(c) {
    poly(c, [1, 4, 4, 1, 8, 4, 12, 1, 15, 4, 15, 8, 8, 15, 1, 8], RED)
    rect(c, 3, 4, 2, 2, '#ffb3a0')
  },
  money(c) {
    rect(c, 1, 4, 14, 11, PLANK)
    for (const x of [1, 7, 13]) rect(c, x, 4, 2, 11, BARK)
    rect(c, 1, 4, 14, 2, '#d39a5c')
    line(c, 3, 13, 12, 6, '#d39a5c')
  },
  wind(c) {
    for (const [y, far] of [[3, 11], [7, 14], [11, 9]] as const) {
      rect(c, 0, y, far, 2, PAPER)
      rect(c, far - 1, y - 2, 2, 3, PAPER)
      rect(c, far - 3, y - 2, 2, 1, PAPER)
    }
  },
  squads(c) {
    blob(c, 8, 6, 7, 5, '#8d97a8')
    blob(c, 6, 4, 3, 1.5, '#c5cfdd')
    rect(c, 0, 8, 16, 2, '#6b7488')
    rect(c, 4, 10, 8, 4, '#f0bf95')
    for (const x of [5, 9]) rect(c, x, 11, 2, 2, INK)
  },
  pause(c) {
    for (const x of [3, 9]) rect(c, x, 2, 4, 12, PAPER)
  },
  close(c) {
    line(c, 3, 3, 11, 11, RED, 3)
    line(c, 11, 3, 3, 11, RED, 3)
  },
  done(c) {
    line(c, 2, 8, 6, 12, '#8ed04b', 3)
    line(c, 6, 11, 13, 3, '#8ed04b', 3)
  },
  lock(c) {
    rect(c, 2, 7, 12, 8, DARK)
    rect(c, 4, 1, 2, 7, STEEL)
    rect(c, 10, 1, 2, 7, STEEL)
    rect(c, 5, 1, 6, 2, STEEL)
    rect(c, 7, 10, 2, 3, INK)
  }
}
const made: Record<string, string> = {}
export const icon = (name: string) => made[name] ??= picture(`icon ${name}`, [0, 0, 16, 16], ICONS[name]!).canvas.toDataURL()

/** A battlefield in miniature, for the setup screen: half as wide as it looks, every pixel counts. */
export function outlook(id: string) {
  const wide = 168, high = 80, { canvas, c } = sheet(wide, high), { high: tops, kind: kinds } = GROUNDS.find(ground => ground.id === id)!
  const both = (half: number[]) => [...half, ...half.slice(0, -1).reverse()], level = both(tops), kind = both(kinds), each = wide / level.length
  const dusk = ['meadow', 'ridge', 'river', 'bog', 'long'].indexOf(id), inks = [['#3d7cbf', '#63a1d6', '#95c6e3', '#fdeebb'], ['#4b3264', '#87406d', '#c65a59', '#fbd07a'], ['#3f7f93', '#64a6a4', '#9cc9a8', '#f6efbd'], ['#4d6f86', '#7c9791', '#b0b38f', '#e4cf9a'], ['#1b2458', '#3f4a8e', '#8a6aa4', '#f0a98a']][dusk]!
  inks.forEach((ink, i) => {
    rect(c, 0, i * 13, wide, high, ink)
    if (i) weave(c, 0, i * 13 - 4, wide, 4, ink, 0.5)
  })
  blob(c, wide * 0.74, 17, 8, 8, dusk === 4 ? '#fff6e0' : '#fff2b0')
  for (let i = 0; i < 4; i++) {
    const x = hash(i + dusk * 9) * wide, y = 6 + hash(i + 5 + dusk) * 14
    for (const [dx, r] of [[-7, 3], [0, 5], [7, 3]] as const) blob(c, x + dx, y, r + 2, r - 1, dusk === 1 || dusk === 4 ? inks[2]! : '#ffffff')
  }
  for (let x = 0; x < wide; x++) {
    const y = 44 + Math.round(Math.sin(x / 17 + dusk * 2) * 4 + Math.sin(x / 7) * 1.5)
    rect(c, x, y, 1, high, inks[1]!)
    if (woven(x, y, 0.5)) dot(c, x, y + 1, inks[2]!)
  }
  const ground = (x: number) => {
    const at = Math.min(level.length - 1.001, Math.max(0, x / each - 0.5)), i = Math.floor(at), part = at - i, tall = (k: number) => level[k]! * 5 - (kind[k] === WATER ? 4 : 0)
    return Math.round(61 - tall(i) - (tall(i + 1) - tall(i)) * part * part * (3 - 2 * part))
  }
  const mud = '#6e4c3a'
  for (let x = 0; x < wide; x++) {
    const y = ground(x), what = kind[Math.min(kind.length - 1, Math.floor(x / each))], far = Math.abs(x / wide - 0.5)
    rect(c, x, y, 1, high, '#80573a')
    rect(c, x, y, 1, 2, what === MUD || far < 0.1 ? mud : '#86b54a')
    for (let d = 5; d < high - y; d++) if (d > 14 || woven(x, d, (d - 4) / 12)) dot(c, x, y + d, '#4b2f2b')
    if (what === WATER) rect(c, x, 62, 1, 3, x % 3 ? '#63a1d6' : '#c9ecff')
  }
  kind.forEach((what, i) => {
    const x = Math.round((i + 0.5) * each), y = ground(x)
    if (i === 0 || i === kind.length - 1) {
      const [coat] = COATS[i ? 1 : 0]!
      rect(c, x - 3, y - 9, 8, 10, '#d9c79d')
      rect(c, x - 3, y - 9, 8, 2, '#4a5672')
      rect(c, x, y - 18, 1, 9, INK)
      rect(c, i ? x - 6 : x + 1, y - 18, 6, 4, coat)
    } else if (what === VILLAGE) for (const dx of [-5, 2]) {
      rect(c, x + dx, y - 5, 6, 6, '#efe0bd')
      poly(c, [x + dx - 1, y - 4, x + dx + 3, y - 9, x + dx + 7, y - 4], RED)
      rect(c, x + dx + 2, y - 3, 2, 2, INK)
    }
    else if (what === WOOD) for (const dx of [-5, 0, 5]) {
      rect(c, x + dx, y - 4, 1, 5, BARK)
      poly(c, [x + dx - 3, y - 3, x + dx + 0.5, y - 12, x + dx + 4, y - 3], '#3f7a45')
      rect(c, x + dx, y - 9, 1, 3, '#69a85a')
    }
  })
  return canvas.toDataURL()
}
