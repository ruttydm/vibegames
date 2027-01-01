import { blob, dot, hash, INK, line, PAPER, picture, poly, put, rect, sheet, weave, type Ctx, type Picture } from '../overthetop/pixels'
import { bags, cottage, crow } from '../overthetop/art'
import { BOSS, boss, companion, dog, face, fallen, FIRE, GLOW, GOLD, hero, LIVE, PL, RED, SD, SL, STEEL, WATER, WD, WOOD, zed } from './figures'
export const CELL = 16
const SOIL = ['#80573a', '#64412f', '#4b2f2b', '#362127', '#261823']
export type Fill = 'dry' | 'boards' | 'water' | 'live' | 'oil' | 'fire' | 'stakes' | 'dead'
/** One cell of ditch. `n`, `s`, `w` and `e` say where it goes on. */
export function ditch(c: Ctx, cx: number, cy: number, fill: Fill, n: boolean, s: boolean, w: boolean, e: boolean) {
  const x = cx * CELL, y = cy * CELL
  const floor = fill === 'water' || fill === 'live' ? '#28509c' : fill === 'oil' ? '#1f1830' : fill === 'fire' ? '#5a1f2c' : SOIL[3]!
  rect(c, x, y, 16, 16, floor)
  if (fill === 'boards') for (let i = 0; i < 16; i += 4) { rect(c, x, y + i, 16, 3, '#8f5f38'); rect(c, x, y + i, 16, 1, '#b98350'); rect(c, x + 2, y + i + 1, 1, 1, '#64402c') }
  if (fill === 'dry' || fill === 'stakes' || fill === 'dead') weave(c, x, y, 16, 16, SOIL[2]!, 0.3)
  if (fill === 'water' || fill === 'live') for (let i = 0; i < 4; i++) { const k = hash(cx * 7 + cy * 13 + i); rect(c, x + k * 11, y + 3 + i * 4, 4, 1, k > 0.5 ? '#79aef5' : WATER) }
  if (fill === 'live') { let a = x, b = y + 8; for (let i = 0; i < 5; i++) { const nb = y + 8 + (hash(cx * 3 + cy * 5 + i) - 0.5) * 11; line(c, a, b, a + 3.2, nb, i & 1 ? PAPER : LIVE); a += 3.2; b = nb } }
  if (fill === 'oil') { rect(c, x + 3, y + 6, 5, 1, '#6d5488'); rect(c, x + 8, y + 11, 4, 1, '#4f7f8a'); rect(c, x + 5, y + 7, 3, 1, '#a84f9a') }
  if (!n) { rect(c, x, y, 16, 6, SOIL[1]!); rect(c, x, y, 16, 1, '#a8713f'); rect(c, x, y + 1, 16, 1, SOIL[0]!); for (let i = 0; i < 4; i++) rect(c, x + hash(cx * 5 + i) * 13, y + 2 + hash(cy + i) * 3, 2, 1, i & 1 ? SOIL[0]! : SOIL[2]!); rect(c, x, y + 6, 16, 1, SOIL[4]!) }
  if (!w) { rect(c, x, y, 2, 16, SOIL[1]!); rect(c, x, y, 1, 16, SOIL[0]!) }
  if (!e) { rect(c, x + 14, y, 2, 16, SOIL[2]!); rect(c, x + 15, y, 1, 16, SOIL[0]!) }
  if (!s) { rect(c, x, y + 14, 16, 2, SOIL[0]!); for (let i = 0; i < 3; i++) rect(c, x + hash(cx * 9 + i * 3) * 12, y + 15, 4, 2, '#a8713f') }
  if (fill === 'stakes') for (const [i, j] of [[3, 9], [8, 11], [12, 9], [5, 14], [11, 15]] as const) { poly(c, [x + i - 1, y + j, x + i + 0.5, y + j - 6, x + i + 2, y + j], PL); dot(c, x + i, y + j - 6, PAPER) }
}
const pic = (key: string, box: [number, number, number, number], draw: (c: Ctx) => void, bare = false) => picture('k' + key, box, draw, bare)
export const fire = (seed: number, big = 1) => pic(`fire${seed & 3}${big}`, [10, 22, 10, 2], (c) => { const s = seed & 3; for (const [dx, h, w] of [[-4, 8, 3], [3, 10, 3], [0, 14, 4]] as const) { const t = (h + (s * 3 + dx) % 4) * big; poly(c, [dx - w, 0, dx - w + 1, -t * 0.5, dx + (s & 1 ? 1 : -1), -t, dx + w - 1, -t * 0.4, dx + w, 0], FIRE) } poly(c, [-3, 0, -1, -7 * big, 2, -5 * big, 3, 0], GOLD); rect(c, -1, -3, 2, 3, PAPER) }, true)
export const boom = () => pic('boom', [26, 34, 26, 12], (c) => { for (let i = 0; i < 9; i++) { const a = i * 0.7; blob(c, Math.cos(a) * 15, -10 + Math.sin(a) * 11, 7, 6, '#5a2b35') } blob(c, 0, -11, 17, 14, '#c23a2c'); blob(c, 0, -11, 14, 11, FIRE); blob(c, 1, -12, 10, 8, GOLD); blob(c, 1, -12, 5, 4, PAPER); for (let i = 0; i < 12; i++) { const a = i * 0.53; rect(c, Math.cos(a) * 23, -11 + Math.sin(a) * 18, 2, 2, i % 3 ? FIRE : GLOW) } }, true)
export const brick = (front = true, hurt = 0) => pic(`brick${front}${hurt}`, [8, 24, 8, 1], (c) => { rect(c, -8, -18, 16, 18, '#a8503c'); for (let j = 0; j < 12; j += 3) for (let i = 0; i < 16; i += 5) rect(c, -8 + (i + (j % 2) * 2) % 15, -11 + j, 3, 1, j % 2 ? '#8a3c33' : '#c96b4c'); rect(c, -8, -19, 16, 7, '#d68a68'); rect(c, -8, -19, 16, 1, '#ecb091'); for (const x of [-5, 1, 6]) rect(c, x, -18, 1, 5, '#b5644a'); rect(c, -8, -12, 16, 1, '#6f3034'); if (hurt) { line(c, -3, -16, 1, -9, INK); line(c, 1, -9, -2, -3, INK); line(c, 1, -9, 5, -6, INK) } })
export const fence = (hurt = 0) => pic(`fence${hurt}`, [8, 18, 8, 1], (c) => { for (let i = 0; i < 4; i++) { const h = 14 + (i & 1) - (hurt && i === 2 ? 6 : 0); rect(c, -8 + i * 4, -h, 4, h, i & 1 ? '#a8713f' : '#94623a'); rect(c, -8 + i * 4, -h, 1, h, PL); rect(c, -8 + i * 4, -h, 4, 1, '#ecc98a') } rect(c, -8, -10, 16, 2, WD); rect(c, -8, -4, 16, 2, WD) })
export const gate = (open = false) => pic(`gate${open}`, [18, 26, 18, 1], (c) => { for (const x of [-17, 13]) { rect(c, x, -22, 4, 22, WOOD); rect(c, x, -22, 1, 22, PL); rect(c, x - 1, -24, 6, 2, GOLD) } if (!open) { rect(c, -13, -17, 26, 16, '#94623a'); for (let i = 0; i < 7; i++) rect(c, -13 + i * 4, -17, 1, 16, WD); line(c, -12, -3, 11, -15, PL, 2); rect(c, -13, -15, 26, 2, SD); rect(c, -13, -5, 26, 2, SD); rect(c, -1, -10, 3, 3, GOLD) } })
export const bank = (seed: number) => pic(`bank${seed & 3}`, [10, 14, 10, 3], (c) => { poly(c, [-9, 2, -7, -6, -3, -10, 3, -11, 7, -7, 9, 2], '#80573a'); poly(c, [-7, -5, -3, -10, 3, -11, 6, -7, 1, -6], '#a8713f'); for (let i = 0; i < 6; i++) rect(c, -7 + hash(i + seed) * 12, -6 + hash(i * 3 + seed) * 6, 2, 1, i & 1 ? '#64412f' : '#c99255'); rect(c, -2, -11, 1, 2, '#8dab4e') })
/** What a tree looks like from below */
export const roots = (seed: number) => pic(`roots${seed & 3}`, [10, 20, 10, 2], (c) => { const s = seed & 3; for (const [x, high, lean] of [[-6, 9, -2], [-2, 16, 1], [3, 13, 3], [7, 8, 1]] as const) { const h = high + (s * 5 + x) % 4, way = s & 1 ? -lean : lean; line(c, x, 1, x + way, -h, INK, 4); line(c, x, 0, x + way, -h, WD, 2); line(c, x, 0, x + way, -h, WOOD); dot(c, x + way, -h, PL) } line(c, -8, -3, 8, -6 - s, WD, 2); blob(c, -1, -1, 6, 3, WOOD); rect(c, -4, -3, 6, 1, PL) })
export const wire = (seed: number) => pic(`wire${seed & 1}`, [9, 12, 9, 1], (c) => { for (const x of [-7, 6]) { line(c, x - 2, 0, x + 1, -9, WOOD); line(c, x + 2, 0, x - 1, -9, WD) } for (let i = 0; i < 3; i++) { const o = i * 5 - 5; for (let a = 0; a < 12; a++) dot(c, o + Math.cos(a * 0.52) * 4, -5 + Math.sin(a * 0.52) * 4, a % 3 ? STEEL : PAPER) } })
export const lamp = (big = false) => pic(`lamp${big}`, [8, 40, 8, 1], (c) => { const h = big ? 34 : 24; rect(c, -1, -h, 2, h, '#3c3554'); rect(c, -1, -h, 1, h, '#6a5ca6'); rect(c, -3, -2, 6, 2, '#3c3554'); rect(c, -4, -h - 1, 8, 1, GOLD); rect(c, -3, -h - 6, 6, 5, GLOW); rect(c, -1, -h - 5, 2, 3, '#ffffff'); poly(c, [-5, -h - 6, 0, -h - 9, 5, -h - 6], '#3c3554') })
export const grave = (open: boolean) => pic(`gr${open}`, [20, 28, 20, 5], (c) => { if (open) { poly(c, [-17, 4, -12, -5, 12, -5, 17, 4], '#a8713f'); poly(c, [-13, 3, -9, -4, 9, -4, 13, 3], INK); weave(c, -9, -3, 18, 6, '#587f41', 0.5); rect(c, -4, -8, 2, 8, '#8fbf5a'); rect(c, -6, -10, 5, 3, '#8fbf5a'); rect(c, 4, -5, 2, 5, '#587f41') } else { poly(c, [-14, 3, -10, -4, 10, -4, 14, 3], '#a8713f'); rect(c, -11, -4, 22, 2, PL); line(c, -9, 2, 9, -5, WOOD, 2) } rect(c, -7, -24, 14, 19, '#8c93a1'); rect(c, -5, -26, 10, 2, '#8c93a1'); rect(c, -7, -24, 2, 19, '#b6bdc8'); rect(c, -5, -26, 10, 1, '#dfe7ef'); rect(c, 5, -24, 2, 19, '#5d6478'); rect(c, -1, -21, 2, 8, '#5d6478'); rect(c, -3, -19, 6, 2, '#5d6478') })
// ---- turrets
export const TURRET: Record<string, [[number, number, number, number], (c: Ctx) => void]> = {
  nest: [[14, 26, 20, 2], (c) => { put(c, bags(3, 1), 0, 0); rect(c, -3, -19, 7, 5, WOOD); rect(c, -3, -19, 7, 1, PL); rect(c, 4, -18, 12, 2, SD); rect(c, 4, -18, 12, 1, SL); blob(c, 1, -21, 2, 2, RED); rect(c, -5, -14, 10, 2, WD) }],
  /** The same without its gun, which the picture points itself */
  mount: [[14, 26, 20, 2], (c) => { put(c, bags(3, 1), 0, 0); rect(c, -3, -19, 7, 5, WOOD); rect(c, -3, -19, 7, 1, PL); blob(c, 0, -21, 2, 2, RED); rect(c, -5, -14, 10, 2, WD) }],
  coil: [[12, 38, 12, 2], (c) => { rect(c, -7, -5, 14, 5, SD); rect(c, -7, -5, 14, 1, STEEL); poly(c, [-4, -5, -2, -26, 2, -26, 4, -5], '#3c3554'); for (let y = -23; y < -5; y += 4) { rect(c, -5, y, 10, 2, '#d98b45'); rect(c, -5, y, 10, 1, '#ffb56a') } blob(c, 0, -29, 7, 5, STEEL); blob(c, 1, -30, 4, 2, PAPER); for (const w of [-1, 1]) { line(c, w * 6, -30, w * 9, -33, LIVE); line(c, w * 9, -33, w * 8, -27, LIVE) } }],
  hose: [[16, 32, 18, 2], (c) => { for (const x of [-9, 7]) rect(c, x, -14, 2, 14, WOOD); line(c, -8, -2, 7, -12, WD); rect(c, -11, -28, 22, 14, '#4a6fa0'); rect(c, -11, -28, 22, 2, '#7ba0cc'); for (const y of [-23, -18]) rect(c, -11, y, 22, 1, '#304a70'); rect(c, 10, -20, 7, 3, SD); rect(c, 16, -21, 2, 5, GOLD) }],
  flame: [[12, 22, 20, 2], (c) => { blob(c, -4, -8, 7, 8, RED); rect(c, -8, -12, 2, 7, '#ff8160'); rect(c, -6, -18, 4, 3, GOLD); line(c, 2, -8, 9, -14, SD, 3); rect(c, 9, -16, 8, 4, STEEL); rect(c, 9, -16, 8, 1, SL); rect(c, 17, -15, 2, 2, FIRE) }],
  mortar: [[14, 26, 16, 2], (c) => { blob(c, 0, -3, 12, 5, WD); blob(c, 0, -4, 10, 4, '#2c2740'); poly(c, [-5, -4, 3, -22, 9, -19, 3, -3], SD); line(c, -3, -5, 4, -21, SL); poly(c, [2, -23, 10, -19, 9, -17, 1, -21], STEEL); rect(c, -10, -4, 2, 3, GOLD) }],
  search: [[14, 34, 18, 2], (c) => { for (const x of [-7, 5]) line(c, x, 0, 0, -18, WD, 2); rect(c, -6, -9, 12, 1, WOOD); blob(c, 0, -23, 8, 8, SD); blob(c, 3, -23, 6, 7, GLOW); blob(c, 4, -23, 3, 4, '#ffffff'); rect(c, -8, -25, 3, 5, '#3c3554') }],
  crank: [[16, 24, 22, 2], (c) => { line(c, 0, -9, -6, 0, WD, 2); line(c, 0, -9, 6, 0, WD, 2); rect(c, -7, -16, 10, 7, GOLD); rect(c, -7, -16, 10, 1, '#fff3a8'); for (const y of [-16, -13, -11]) rect(c, 3, y, 15, 2, y === -13 ? SL : SD); line(c, -7, -12, -12, -12, SD); rect(c, -14, -16, 2, 5, RED) }],
  net: [[20, 32, 20, 2], (c) => { for (const x of [-18, 16]) { rect(c, x, -28, 2, 28, WOOD) } for (let i = 0; i < 9; i++) { line(c, -17 + i * 4, -28, -17 + i * 4, -16, '#c9b894'); if (i < 4) line(c, -16, -28 + i * 4, 16, -28 + i * 4, '#c9b894') } rect(c, -4, -24, 5, 2, '#b6bdc8'); dot(c, 1, -24, GOLD) }],
  catapult: [[20, 34, 20, 2], (c) => { rect(c, -16, -7, 32, 4, WOOD); rect(c, -16, -7, 32, 1, PL); for (const x of [-11, 11]) { blob(c, x, -4, 5, 5, INK); blob(c, x, -4, 4, 4, PL); blob(c, x, -4, 2, 2, WD) } rect(c, 2, -22, 3, 16, WD); line(c, 8, -8, -12, -26, PL, 2); poly(c, [-18, -27, -8, -27, -10, -22, -16, -22], WD); rect(c, -17, -30, 6, 3, '#8a5f8c'); rect(c, -11, -30, 3, 3, '#8fbf5a') }],
  gram: [[14, 32, 18, 2], (c) => { rect(c, -9, -10, 18, 10, WOOD); rect(c, -9, -10, 18, 2, PL); rect(c, -7, -12, 13, 2, INK); dot(c, 0, -12, RED); line(c, 3, -12, 1, -18, GOLD, 2); poly(c, [0, -17, 3, -19, 15, -29, 15, -13, 5, -16], GOLD); poly(c, [12, -27, 15, -29, 15, -13, 12, -16], '#b06f14'); line(c, 2, -19, 13, -28, '#fff3a8'); rect(c, -12, -6, 4, 2, SD) }],
}
export const turret = (k: string) => pic('t' + k, TURRET[k]![0], TURRET[k]![1])
// ---- buildings
export const BUILT: Record<string, [[number, number, number, number], (c: Ctx) => void]> = {
  store: [[18, 26, 18, 2], (c) => { rect(c, -14, -12, 14, 12, '#5f7a45'); rect(c, -14, -12, 14, 2, '#8ba765'); rect(c, -14, -6, 14, 1, '#42582f'); rect(c, -9, -9, 5, 3, GOLD); rect(c, 1, -9, 13, 9, WOOD); rect(c, 1, -9, 13, 2, PL); rect(c, 1, -4, 13, 1, WD); rect(c, -11, -21, 13, 9, '#94623a'); rect(c, -11, -21, 13, 2, PL); for (let i = 0; i < 4; i++) { rect(c, 3 + i * 3, -14, 2, 5, '#b98f3f'); rect(c, 3 + i * 3, -15, 2, 1, RED) } }],
  bench: [[18, 24, 18, 2], (c) => { for (const x of [-14, 11]) rect(c, x, -9, 3, 9, WD); rect(c, -16, -12, 32, 4, WOOD); rect(c, -16, -12, 32, 1, PL); rect(c, -12, -17, 7, 5, SD); rect(c, -14, -17, 11, 2, STEEL); line(c, 1, -13, 8, -17, WOOD, 2); rect(c, 7, -20, 4, 5, STEEL); rect(c, 11, -14, 3, 2, RED); rect(c, -1, -14, 2, 2, GOLD) }],
  kitchen: [[18, 28, 18, 2], (c) => { line(c, -12, 0, 0, -24, WOOD, 2); line(c, 12, 0, 0, -24, WOOD, 2); line(c, 0, -23, 0, -15, SD); blob(c, 0, -9, 8, 6, '#2c2740'); rect(c, -8, -14, 16, 2, SD); rect(c, -6, -15, 12, 1, '#c8692b'); poly(c, [-6, 0, -3, -4, 0, -1, 3, -5, 6, 0], FIRE); rect(c, -1, -2, 2, 2, GLOW) }],
  kiln: [[18, 34, 18, 2], (c) => { blob(c, 0, -10, 15, 14, '#a8503c'); rect(c, -15, -9, 30, 9, '#a8503c'); for (let j = 0; j < 20; j += 4) for (let i = 0; i < 24; i += 6) rect(c, -12 + i + (j & 4 ? 3 : 0), -19 + j, 3, 1, j & 4 ? '#8a3c33' : '#c96b4c'); rect(c, -3, -31, 6, 9, '#8a3c33'); rect(c, -4, -32, 8, 2, PAPER); rect(c, -6, -10, 12, 10, INK); rect(c, -4, -8, 8, 8, FIRE); rect(c, -2, -5, 4, 5, GLOW) }],
  still: [[18, 32, 18, 2], (c) => { blob(c, -4, -10, 9, 10, '#d98b45'); blob(c, -2, -13, 6, 6, '#ffb56a'); rect(c, -6, -24, 4, 5, '#d98b45'); line(c, -4, -24, 6, -24, '#d98b45', 2); line(c, 7, -23, 10, -10, '#d98b45', 2); rect(c, 7, -9, 8, 9, '#94231c'); rect(c, 7, -9, 8, 2, RED); rect(c, -10, -2, 12, 2, FIRE) }],
  pump: [[16, 30, 16, 2], (c) => { rect(c, -10, -3, 20, 3, '#8c93a1'); rect(c, -3, -20, 6, 18, '#3f6a4a'); rect(c, -3, -20, 2, 18, '#7fb07a'); rect(c, -4, -22, 8, 3, '#7fb07a'); line(c, 2, -21, 12, -26, SD, 2); rect(c, -9, -16, 6, 3, '#3f6a4a'); rect(c, -10, -14, 3, 3, '#3f6a4a'); rect(c, -9, -10, 1, 6, '#79aef5'); rect(c, -12, -4, 7, 4, '#4a6fa0') }],
  power: [[18, 26, 18, 2], (c) => { rect(c, -14, -15, 28, 13, '#3f6a4a'); rect(c, -14, -15, 28, 2, '#7fb07a'); blob(c, -6, -8, 5, 5, INK); blob(c, -6, -8, 4, 4, GOLD); blob(c, -6, -8, 1, 1, INK); for (let i = 0; i < 4; i++) rect(c, 2 + i * 3, -11, 1, 6, INK); rect(c, 8, -22, 3, 8, SD); rect(c, -12, -2, 24, 2, INK); poly(c, [-1, -24, -5, -18, -2, -18, -4, -14, 2, -20, -1, -20], GLOW) }],
  sawmill: [[18, 30, 18, 2], (c) => { for (const x of [-13, 11]) rect(c, x, -9, 3, 9, WD); rect(c, -16, -12, 32, 4, WOOD); rect(c, -16, -12, 32, 1, PL); blob(c, 2, -13, 8, 8, STEEL); blob(c, 2, -13, 6, 6, SL); blob(c, 2, -13, 2, 2, INK); for (let i = 0; i < 10; i++) rect(c, 2 + Math.cos(i * 0.63) * 8, -13 + Math.sin(i * 0.63) * 8, 1, 1, PAPER); rect(c, -16, -12, 14, 5, WOOD); rect(c, -16, -12, 14, 1, PL); blob(c, -14, -15, 3, 3, '#ecc98a'); blob(c, -9, -15, 3, 3, '#ecc98a'); rect(c, 5, -4, 9, 4, '#ecc98a') }],
  tower: [[18, 60, 18, 2], (c) => { for (const x of [-12, 9]) { line(c, x, 0, x + (x < 0 ? 3 : -3), -34, WOOD, 3) } line(c, -11, -4, 8, -18, WD); line(c, 9, -4, -9, -18, WD); rect(c, -11, -19, 22, 2, WD); rect(c, -14, -38, 28, 4, PL); rect(c, -14, -46, 28, 8, '#94623a'); for (let i = 0; i < 7; i++) rect(c, -14 + i * 4, -46, 1, 8, WD); rect(c, -14, -46, 28, 1, '#ecc98a'); for (const x of [-12, 10]) rect(c, x, -54, 2, 9, WOOD); poly(c, [-17, -53, 0, -59, 17, -53], '#4c5570'); poly(c, [-17, -53, 0, -59, 0, -53], '#7782a0') }],
  ear: [[16, 32, 16, 2], (c) => { rect(c, -10, -4, 20, 4, WD); line(c, -6, -4, 0, -14, WOOD, 2); line(c, 6, -4, 0, -14, WOOD, 2); poly(c, [-3, -12, -14, -24, -4, -29, 1, -14], GOLD); poly(c, [-14, -24, -4, -29, -6, -24], INK); poly(c, [3, -12, 14, -24, 4, -29, -1, -14], '#d9a62e'); poly(c, [14, -24, 4, -29, 6, -24], INK) }],
  bell: [[16, 36, 16, 2], (c) => { for (const x of [-12, 10]) rect(c, x, -30, 3, 30, WOOD); rect(c, -14, -32, 29, 3, PL); poly(c, [-7, -12, -5, -24, -2, -28, 2, -28, 5, -24, 8, -12], GOLD); rect(c, -8, -13, 17, 2, '#b06f14'); rect(c, -4, -24, 2, 10, '#fff3a8'); rect(c, -1, -11, 3, 3, INK) }],
}
export const built = (k: string) => pic('b' + k, BUILT[k]![0], BUILT[k]![1])
// ---- weapons, side on, 34 by 16
const W: Record<string, (c: Ctx) => void> = {
  handgun(c) { rect(c, 9, 4, 17, 4, SD); rect(c, 9, 4, 17, 1, SL); poly(c, [10, 8, 16, 8, 14, 15, 8, 15], WOOD); rect(c, 16, 8, 4, 3, INK); rect(c, 25, 3, 1, 1, GOLD) },
  spade(c) { line(c, 4, 12, 22, 5, WOOD, 2); rect(c, 2, 11, 4, 4, WD); poly(c, [21, 3, 30, 1, 33, 5, 28, 9, 22, 9], STEEL); line(c, 22, 4, 31, 3, SL) },
  shotgun(c) { poly(c, [1, 8, 10, 6, 10, 10, 3, 14], WOOD); rect(c, 10, 5, 20, 2, SD); rect(c, 10, 7, 20, 2, STEEL); rect(c, 14, 9, 8, 2, WOOD); rect(c, 30, 5, 2, 4, INK) },
  rifle(c) { poly(c, [0, 8, 9, 6, 9, 9, 2, 13], WOOD); rect(c, 8, 7, 14, 3, WOOD); rect(c, 18, 7, 16, 1, SL); rect(c, 18, 8, 16, 1, SD); rect(c, 12, 3, 9, 2, INK); dot(c, 20, 3, LIVE); rect(c, 13, 5, 1, 2, SD) },
  tommy(c) { poly(c, [1, 7, 9, 5, 9, 9, 3, 13], WOOD); rect(c, 9, 5, 12, 4, SD); rect(c, 21, 6, 11, 2, STEEL); blob(c, 17, 11.5, 4, 4, INK); blob(c, 17, 11.5, 3, 3, SD); rect(c, 22, 8, 3, 5, WOOD); for (let i = 0; i < 4; i++) rect(c, 23 + i * 2, 6, 1, 2, INK) },
  crossbow(c) { rect(c, 2, 7, 26, 3, WOOD); rect(c, 2, 7, 26, 1, PL); line(c, 24, 0, 27, 8, SD, 2); line(c, 27, 8, 24, 15, SD, 2); line(c, 24, 1, 12, 8, PAPER); line(c, 24, 15, 12, 8, PAPER); line(c, 12, 6, 32, 6, STEEL); rect(c, 31, 5, 2, 3, RED) },
  flare(c) { rect(c, 8, 4, 15, 6, RED); rect(c, 8, 4, 15, 1, '#ff8160'); rect(c, 21, 3, 3, 8, GOLD); poly(c, [9, 10, 15, 10, 13, 16, 7, 16], WD); for (const [x, y] of [[27, 6], [30, 3], [30, 9], [33, 6]] as const) rect(c, x, y, 2, 2, GLOW) },
  burner(c) { rect(c, 1, 3, 9, 11, RED); rect(c, 1, 3, 2, 11, '#ff8160'); rect(c, 4, 1, 3, 2, GOLD); line(c, 10, 11, 15, 8, INK); rect(c, 14, 6, 11, 3, SD); rect(c, 25, 5, 2, 5, GOLD); poly(c, [27, 5, 34, 3, 32, 7, 34, 11, 27, 9], FIRE); rect(c, 28, 6, 3, 2, GLOW) },
  hose(c) { for (const y of [4, 7, 10]) rect(c, 1, y, 13, 2, y === 7 ? '#c9a468' : '#a4937c'); rect(c, 13, 6, 9, 3, RED); rect(c, 21, 5, 4, 5, GOLD); for (let i = 0; i < 4; i++) rect(c, 26 + i * 2, 7 + (i & 1), 2, 2, i & 1 ? WATER : '#79aef5') },
  spark(c) { rect(c, 2, 6, 10, 6, '#3c5a58'); rect(c, 2, 6, 10, 1, '#688c82'); rect(c, 4, 12, 3, 4, WOOD); for (let i = 0; i < 4; i++) rect(c, 12 + i * 3, 6, 2, 6, '#d98b45'); blob(c, 26, 9, 3, 3, STEEL); line(c, 29, 8, 31, 4, LIVE); line(c, 31, 4, 33, 9, LIVE); line(c, 29, 10, 32, 14, LIVE) },
  thumper(c) { poly(c, [1, 7, 9, 6, 9, 10, 3, 13], WOOD); rect(c, 9, 4, 20, 7, '#4b5364'); rect(c, 9, 4, 20, 2, STEEL); rect(c, 28, 3, 3, 9, INK); rect(c, 12, 11, 4, 4, WOOD); rect(c, 13, 6, 4, 3, GOLD) },
  harpoon(c) { poly(c, [1, 8, 8, 6, 8, 11, 3, 14], WOOD); rect(c, 8, 7, 12, 4, SD); blob(c, 12, 13, 3, 2.5, PL); line(c, 18, 8, 29, 8, SL); poly(c, [28, 4, 34, 8, 28, 12, 30, 8], STEEL); line(c, 14, 13, 26, 10, PL) },
  nails(c) { rect(c, 8, 3, 15, 6, GOLD); rect(c, 8, 3, 15, 1, '#fff3a8'); poly(c, [9, 9, 15, 9, 13, 16, 8, 16], INK); rect(c, 23, 4, 3, 7, SD); rect(c, 17, 9, 3, 6, STEEL); for (const y of [5, 9]) { rect(c, 28, y, 5, 1, SL); rect(c, 28, y - 1, 1, 3, SL) } },
  elephant(c) { poly(c, [0, 7, 9, 4, 9, 11, 2, 15], WD); rect(c, 8, 4, 25, 5, SD); rect(c, 8, 4, 25, 1, SL); rect(c, 31, 2, 3, 9, GOLD); rect(c, 12, 9, 9, 3, WOOD); rect(c, 16, 2, 3, 2, INK) },
  bees(c) { blob(c, 11, 8, 8, 7, '#d9a62e'); for (const y of [4, 7, 10]) rect(c, 4, y, 14, 1, '#96701c'); rect(c, 15, 6, 4, 4, INK); rect(c, 18, 7, 4, 2, WOOD); for (const [x, y] of [[24, 4], [28, 8], [25, 12], [32, 5]] as const) { rect(c, x, y, 3, 2, GOLD); dot(c, x + 1, y, INK); dot(c, x + 1, y - 1, PAPER) } },
  records(c) { rect(c, 2, 7, 13, 6, WOOD); rect(c, 2, 7, 13, 1, PL); rect(c, 4, 13, 3, 3, WD); rect(c, 13, 8, 5, 2, SD); for (const [x, r] of [[24, 6], [9, 4]] as const) { blob(c, x, r === 4 ? 5 : 8, r, r - (r === 4 ? 2.5 : 0), INK); if (r === 6) { blob(c, x, 8, 5, 5, '#2c2740'); blob(c, x, 8, 2, 2, RED); dot(c, x - 3, 5, '#6a5ca6') } } },
}
export const GUNS = Object.keys(W)
export const weapon = (k: string) => pic('w' + k, [0, 0, 36, 17], W[k]!)
/** Small things without a place in the kit: ditches with something in them, and what you carry */
export function own(k: string): Picture {
  const fill = { dry: 1, boards: 1, water: 1, live: 1, oil: 1, fire: 1, stakes: 1, dead: 1 }
  if (k in fill) return picture('o' + k, [0, 4, 48, 30], (c) => { c.save(); for (let i = 0; i < 3; i++) ditch(c, i, 0, k as Fill, false, false, i > 0, i < 2); if (k === 'dead') for (let i = 0; i < 5; i++) put(c, fallen(i), 10 + i * 7, 9 + (i % 2) * 5, i & 1 ? 1 : -1); if (k === 'fire') for (let i = 0; i < 4; i++) put(c, fire(i), 7 + i * 11, 13); c.restore() })
  const I: Record<string, (c: Ctx) => void> = {
    earth(c) { poly(c, [0, 12, 3, 6, 7, 2, 11, 5, 15, 12], '#80573a'); poly(c, [3, 6, 7, 2, 11, 5, 7, 7], '#c99255'); for (const [x, y] of [[4, 9], [9, 8], [11, 10]]) dot(c, x!, y!, '#4b2f2b') },
    wood(c) { for (const [x, y] of [[0, 8], [7, 8], [3, 3]] as const) { rect(c, x, y, 9, 5, '#8a5631'); rect(c, x, y, 9, 1, '#c99255'); rect(c, x, y, 2, 5, '#ecc98a') } },
    scrap(c) { blob(c, 7, 7, 6, 6, '#a3afbf'); blob(c, 7, 7, 2, 2, INK); for (const [x, y] of [[6, 0], [6, 12], [0, 6], [12, 6]] as const) rect(c, x, y, 2, 2, '#d9e2ea') },
    fuel(c) { rect(c, 2, 3, 10, 11, RED); rect(c, 2, 3, 2, 11, '#ff8160'); rect(c, 8, 0, 3, 3, GOLD); rect(c, 5, 7, 5, 4, PAPER) },
    tooth(c) { poly(c, [1, 1, 5, 0, 9, 1, 10, 6, 8, 12, 6, 12, 5, 8, 4, 12, 2, 12, 0, 6], PAPER); rect(c, 1, 2, 2, 4, '#ffffff'); rect(c, 7, 6, 2, 3, GOLD) },
    petrol(c) { rect(c, 4, 5, 7, 9, '#6fd05a'); rect(c, 4, 5, 2, 9, '#a6ee86'); rect(c, 6, 1, 3, 4, '#3f9a5a'); rect(c, 7, 0, 2, 2, PAPER); rect(c, 9, -2, 3, 3, '#ff8a2b') },
    dynamite(c) { for (const x of [1, 5, 9]) { rect(c, x, 4, 4, 10, RED); rect(c, x, 4, 1, 10, '#ff8160') } rect(c, 0, 8, 14, 2, INK); line(c, 7, 4, 11, 0, PAPER); rect(c, 11, -2, 3, 3, GOLD) },
    alarm(c) { blob(c, 7, 8, 6, 6, RED); blob(c, 7, 8, 4, 4, PAPER); line(c, 7, 8, 7, 5, INK); line(c, 7, 8, 9, 8, INK); blob(c, 3, 2, 2, 2, GOLD); blob(c, 11, 2, 2, 2, GOLD) },
    glue(c) { rect(c, 2, 3, 11, 10, '#a3afbf'); rect(c, 2, 3, 2, 10, '#d9e2ea'); rect(c, 1, 1, 13, 3, PAPER); rect(c, 4, 4, 2, 6, PAPER); rect(c, 9, 4, 2, 4, PAPER) },
    smoke(c) { for (const [x, y, r] of [[4, 9, 4], [10, 8, 5], [7, 4, 4]] as const) blob(c, x, y, r, r, '#b6bdc8'); blob(c, 8, 5, 3, 2, PAPER) },
    ice(c) { rect(c, 2, 4, 11, 9, '#7ba0cc'); rect(c, 2, 4, 2, 9, '#dffbff'); rect(c, 3, 1, 5, 4, '#9fe8f0'); rect(c, 7, 2, 5, 4, '#dffbff') },
    buried(c) { rect(c, 1, 5, 13, 8, '#8a5631'); rect(c, 1, 5, 13, 1, '#c99255'); rect(c, 4, 0, 6, 2, GOLD); rect(c, 6, 1, 2, 5, INK); rect(c, 4, 8, 6, 3, RED) },
    rake(c) { line(c, 0, 12, 12, 1, '#8a5631', 2); line(c, 10, 0, 16, 5, '#a3afbf', 2); for (let i = 0; i < 4; i++) line(c, 10 + i * 2, 1 + i * 1.5, 8 + i * 2, 5 + i * 1.5, '#d9e2ea') },
    cans(c) { line(c, 0, 2, 18, 2, '#c9b894'); for (const x of [1, 7, 13]) { rect(c, x, 4, 4, 6, '#a3afbf'); rect(c, x, 6, 4, 2, x === 7 ? GOLD : RED) } },
    jaws(c) { blob(c, 8, 7, 8, 5, '#5d6880'); blob(c, 8, 7, 5, 3, INK); for (let i = 0; i < 6; i++) { rect(c, 2 + i * 2.4, 1 + (i % 2), 1, 3, '#d9e2ea'); rect(c, 2 + i * 2.4, 10, 1, 3, '#d9e2ea') } },
    spring(c) { rect(c, 0, 11, 16, 3, '#8a5631'); for (let i = 0; i < 3; i++) line(c, 4, 10 - i * 3, 12, 8 - i * 3, '#d9e2ea'); rect(c, 1, 0, 14, 2, '#c99255') },
    trapdoor(c) { rect(c, 0, 2, 17, 11, INK); rect(c, 0, 2, 8, 11, '#94623a'); rect(c, 0, 2, 8, 1, '#c99255'); line(c, 9, 4, 16, 9, '#c99255', 2) },
    log(c) { rect(c, 0, 3, 18, 8, '#8a5631'); rect(c, 0, 3, 18, 2, '#c99255'); blob(c, 17, 7, 3, 4, '#ecc98a'); blob(c, 17, 7, 1, 2, '#8a5631'); for (const x of [3, 8, 12]) rect(c, x, 1, 1, 3, '#d9e2ea') },
    mine(c) { blob(c, 8, 8, 8, 4, '#5f7a45'); blob(c, 8, 6, 6, 3, '#8ba765'); rect(c, 6, 2, 4, 3, RED) },
    hot(c) { for (const x of [1, 14]) rect(c, x, 0, 2, 14, '#8a5631'); for (const y of [3, 7, 11]) { rect(c, 2, y, 12, 1, '#a3afbf') } line(c, 4, 1, 7, 6, LIVE); line(c, 7, 6, 6, 8, LIVE); line(c, 6, 8, 11, 13, LIVE) },
    plank(c) { rect(c, 0, 3, 20, 7, '#c99255'); rect(c, 0, 3, 20, 1, '#ecc98a'); rect(c, 0, 6, 20, 1, '#8a5631') },
    roof(c) { poly(c, [0, 9, 4, 1, 20, 1, 24, 9], '#8c93a1'); for (let i = 0; i < 6; i++) line(c, 5 + i * 3, 1, 2 + i * 4, 8, '#d9e2ea'); rect(c, 2, 9, 2, 6, '#8a5631'); rect(c, 20, 9, 2, 6, '#8a5631') },
    hatch(c) { rect(c, 0, 0, 17, 14, '#5d6880'); rect(c, 2, 2, 13, 10, INK); for (let i = 0; i < 3; i++) rect(c, 4, 3 + i * 3, 9, 1, '#c99255') },
  }
  return picture('digin' + k, [1, 4, 26, 16], I[k]!)
}

/** A gate of one cell wide: two posts, and boards in between that swing away for you. */
export const door = (open: boolean, hurt = 0) => pic(`door${open}${hurt}`, [10, 24, 10, 1], (c) => {
  for (const x of [-9, 6]) { rect(c, x, -20, 3, 20, WOOD); rect(c, x, -20, 1, 20, PL); rect(c, x - 1, -22, 5, 2, GOLD) }
  if (open) { rect(c, -6, -14, 3, 13, '#94623a'); rect(c, 4, -14, 2, 13, '#94623a'); return }
  rect(c, -6, -15, 12, 14, '#94623a'); for (let i = 0; i < 3; i++) rect(c, -3 + i * 4, -15, 1, 14, WD)
  line(c, -6, -3, 5, -13, PL, 2); rect(c, -6, -13, 12, 2, SD); rect(c, -6, -4, 12, 2, SD); if (hurt) { line(c, -4, -14, 0, -7, INK); line(c, 0, -7, 3, -3, INK) }
})
/** Wire with current in it */
export const hotwire = (step: number) => pic(`hotw${step & 3}`, [9, 16, 9, 1], (c) => { for (const x of [-8, 6]) { rect(c, x, -14, 2, 14, WOOD); rect(c, x, -14, 1, 14, PL); rect(c, x - 1, -15, 4, 2, PAPER) } for (const y of [-12, -8, -4]) rect(c, -6, y, 12, 1, STEEL); const x = -5 + (step & 3) * 3; line(c, x, -13, x + 2, -9, LIVE); line(c, x + 2, -9, x, -6, LIVE) })

// ---- What grows and lies around

/** A tree, low enough to see who stands behind it. Every hit takes some of it away. */
export const oak = (seed: number, left = 5) => pic(`oak${seed % 6}${left}`, [13, 32, 13, 2], (c) => {
  const k = seed % 6, high = 9 + (k & 3), bark = '#5a3a2c'
  if (left < 2) { rect(c, -3, -5, 6, 5, bark); rect(c, -3, -6, 6, 2, PL); rect(c, -1, -5, 2, 1, WOOD); return }
  rect(c, -2, -high, 4, high, bark); rect(c, -2, -high, 1, high, '#85604a')
  const [dark, main, pale] = ([['#35633a', '#4e8a42', '#84b651'], ['#2f5f3c', '#45803f', '#76a94c'], ['#4f6a2f', '#73903b', '#a6c25c']] as const)[k % 3]!
  if (k === 5) { for (let i = 0; i < 3; i++) { poly(c, [-9 + i * 2, -5 - i * 7, 0, -18 - i * 5, 9 - i * 2, -5 - i * 7], dark); poly(c, [-6 + i * 2, -7 - i * 7, 0, -18 - i * 5, 4 - i, -7 - i * 7], main) } return }
  const r = 6 + Math.min(3, left - 1) * 0.8
  for (const [x, y, q] of left > 3 ? [[-5, 2, r - 1], [5, 3, r - 1], [0, 8, r]] as const : [[1, 4, r]] as const) { blob(c, x, -high - y, q + 1, q, dark); blob(c, x, -high - y - 1, q, q - 1, main); blob(c, x + 2, -high - y - 3, q - 3, q - 4, pale) }
})

export const car = (seed: number) => pic(`car${seed & 3}`, [18, 20, 18, 2], (c) => {
  const [main, light, dark] = [['#8a4a3a', '#b8705a', '#5b2f2b'], ['#4a6fa0', '#7ba0cc', '#304a70'], ['#7b8a4a', '#a9bb6a', '#525e30'], ['#8d8090', '#b9adbd', '#5d5468']][seed & 3] as [string, string, string]
  poly(c, [-16, -2, -15, -8, -8, -9, -5, -15, 6, -15, 9, -9, 15, -8, 16, -2], main); rect(c, -15, -8, 30, 1, light); rect(c, -16, -3, 32, 2, dark)
  poly(c, [-6, -9, -4, -13, 0, -13, 0, -9], INK); poly(c, [2, -9, 2, -13, 5, -13, 7, -9], '#3c5a58')
  for (const x of [-9, 9]) { blob(c, x, -2, 4, 4, INK); if (x > 0 || seed & 1) blob(c, x, -2, 2, 2, SD) }
  rect(c, 4, -7, 5, 2, '#a8503c'); rect(c, -12, -6, 3, 1, '#c8692b'); dot(c, 14, -6, GLOW)
})
export const rock = (seed: number) => pic(`rock${seed & 3}`, [12, 16, 12, 3], (c) => { const k = seed & 3; poly(c, [-9, 2, -8 + k, -6, -2, -10 - k, 5, -8, 9, -2, 8, 2], '#7c8394'); poly(c, [-8 + k, -6, -2, -10 - k, 5, -8, 0, -5], '#b6bdc8'); rect(c, -6, 0, 12, 2, '#5d6478'); line(c, 1, -5, 3, 0, '#5d6478') })
export const hedge = (seed: number) => pic(`hedge${seed & 3}`, [10, 16, 10, 2], (c) => { rect(c, -8, -10, 16, 11, '#3f6b38'); weave(c, -8, -10, 16, 11, '#2f5230', 0.4); rect(c, -8, -12, 16, 5, '#5c8f46'); for (let i = 0; i < 7; i++) rect(c, -7 + hash(seed + i) * 13, -12 + hash(seed * 3 + i) * 8, 2, 1, i & 1 ? '#84b651' : '#2f5230') })
export const shed = (seed: number) => cottage(seed % 5, 2)
export const ride = (seed: number) => pic(`ride${seed & 1}`, [16, 30, 16, 2], (c) => seed & 1
  ? (rect(c, -12, -4, 24, 4, RED), rect(c, -12, -4, 24, 1, '#ff8160'), rect(c, -1, -24, 2, 20, GOLD), poly(c, [-14, -18, 0, -28, 14, -18], RED), poly(c, [-5, -18, 0, -28, 5, -18], PAPER), rect(c, -14, -18, 28, 2, GOLD), rect(c, -9, -11, 6, 4, PAPER), rect(c, -5, -14, 3, 4, PAPER), rect(c, 5, -9, 6, 4, '#8a5f8c'), rect(c, 9, -12, 3, 4, '#8a5f8c'))
  : (rect(c, -12, -12, 24, 12, '#4a6fa0'), rect(c, -12, -12, 24, 1, '#7ba0cc'), rect(c, -14, -20, 28, 8, PAPER), [0, 1, 2, 3].forEach(i => rect(c, -14 + i * 8, -20, 4, 8, RED)), rect(c, -8, -8, 7, 8, INK), blob(c, 6, -6, 3, 3, GOLD)))
export const roof = () => pic('roofed', [9, 26, 9, 2], (c) => { rect(c, -7, -20, 1, 20, WOOD); rect(c, 6, -20, 1, 20, WOOD); rect(c, -8, -24, 16, 9, '#8c93a1'); for (let i = 0; i < 4; i++) { rect(c, -8 + i * 4, -24, 2, 9, '#b6bdc8'); rect(c, -6 + i * 4, -24, 1, 9, '#5d6478') } rect(c, -8, -24, 16, 1, '#dfe7ef'); rect(c, 1, -20, 3, 2, '#a8503c') })
export const crate = (what: number) => pic(`crate${what}`, [14, 34, 14, 2], (c) => { rect(c, -8, -12, 16, 12, WOOD); rect(c, -8, -12, 16, 2, PL); rect(c, -8, -6, 16, 1, WD); line(c, -7, -1, 6, -10, PL, 2); rect(c, -8, -12, 2, 12, PL); rect(c, 6, -12, 2, 12, PL); if (what) { poly(c, [0, -25, 2, -20, 7, -20, 3, -17, 5, -12, 0, -15, -5, -12, -3, -17, -7, -20, -2, -20], GOLD) } })
export const hill = (seed: number) => pic(`hill${seed & 1}`, [10, 8, 10, 4], (c) => { blob(c, 0, 0, 9, 4, '#64412f'); blob(c, 0, -2, 6, 3, '#80573a'); blob(c, 1, -3, 3, 1, '#a8713f'); for (let i = 0; i < 4; i++) rect(c, -8 + hash(i + seed) * 15, -3 + hash(i * 5 + seed) * 5, 2, 1, '#c99255') }, true)
export const hand = (step: number) => pic(`hand${step & 1}`, [8, 18, 8, 2], (c) => { const o = step & 1; rect(c, -2, -11, 4, 11, '#587f41'); rect(c, -2, -11, 1, 11, '#8fbf5a'); rect(c, -4, -15, 8, 5, '#8fbf5a'); for (let i = 0; i < 4; i++) rect(c, -4 + i * 2 + o * (i > 1 ? 1 : 0), -18 + (i === 0 ? 2 : 0), 1, 4, '#8fbf5a'); rect(c, 4, -14, 2, 2, '#8fbf5a') })
/** Flat things that lie on the ground, seen from above: their own drawing from `own`, a bit lower */
export const flat = (k: string) => own(k)
const SMALL: Record<string, (c: Ctx) => void> = {
  sawmill(c) { rect(c, 0, 7, 20, 6, WOOD); rect(c, 0, 7, 20, 1, PL); blob(c, 9, 6, 6, 6, STEEL); blob(c, 9, 6, 2, 2, INK); for (const [x, y] of [[9, 0], [3, 3], [15, 3], [4, 9], [14, 9]] as const) rect(c, x, y, 1, 2, PAPER) },
  floor(c) { rect(c, 0, 0, 16, 14, '#a8503c'); for (let j = 0; j < 14; j += 4) for (let i = 0; i < 16; i += 6) rect(c, i + (j & 4 ? 3 : 0) - 1, j, 1, 4, '#6f3034'); for (let j = 3; j < 14; j += 4) rect(c, 0, j, 16, 1, '#6f3034'); rect(c, 0, 0, 16, 1, '#d68a68') },
  ditch(c) { rect(c, 0, 3, 18, 11, SOIL[3]!); rect(c, 0, 3, 18, 3, SOIL[1]!); rect(c, 0, 3, 18, 1, '#a8713f'); line(c, 5, -2, 11, 7, WOOD, 2); poly(c, [10, 6, 14, 5, 15, 11, 11, 12], STEEL) },
  fill(c) { rect(c, 0, 4, 18, 10, SOIL[3]!); poly(c, [2, 14, 5, 6, 9, 3, 14, 7, 17, 14], '#80573a'); poly(c, [5, 6, 9, 3, 14, 7, 9, 8], '#c99255') },
  hold(c) { for (let i = 0; i < 4; i++) { rect(c, 2 + i * 3, i === 0 || i === 3 ? 2 : 0, 2, 8, '#f0c49a'); rect(c, 2 + i * 3, i === 0 || i === 3 ? 2 : 0, 1, 8, PAPER) } rect(c, 2, 7, 11, 6, '#f0c49a'); rect(c, 12, 5, 3, 5, '#f0c49a'); rect(c, 3, 13, 9, 2, RED) },
  pair(c) { for (const x of [0, 8]) { rect(c, x, 1, 5, 9, '#3f78d6'); rect(c, x, 1, 1, 9, '#79aef5'); rect(c, x, 9, 7, 4, '#28509c'); rect(c, x, 12, 8, 2, INK) } },
  raze(c) { line(c, 1, 1, 13, 13, RED, 3); line(c, 13, 1, 1, 13, RED, 3) },
  card(c) { rect(c, 1, 0, 12, 15, PAPER); rect(c, 1, 0, 12, 1, '#ffffff'); rect(c, 3, 3, 8, 9, RED); rect(c, 5, 5, 4, 5, GOLD) },
  heart(c) { poly(c, [1, 4, 3, 1, 6, 1, 8, 3, 10, 1, 13, 1, 15, 4, 15, 7, 8, 14, 1, 7], RED); rect(c, 3, 3, 3, 2, '#ff8160') },
  book(c) { rect(c, 0, 1, 15, 12, '#8a5f8c'); rect(c, 2, 2, 12, 9, PAPER); rect(c, 7, 2, 1, 10, '#c9a468'); for (let i = 0; i < 3; i++) { rect(c, 3, 4 + i * 2, 3, 1, '#9a8f7a'); rect(c, 9, 4 + i * 2, 4, 1, '#9a8f7a') } },
  moon(c) { blob(c, 8, 7, 7, 7, GLOW); blob(c, 11, 5, 5, 5, INK) },
  sun(c) { blob(c, 8, 7, 5, 5, GOLD); for (const [x, y] of [[8, -1], [8, 13], [0, 7], [15, 7], [2, 1], [13, 1], [2, 12], [13, 12]] as const) rect(c, x, y, 2, 2, GOLD) },
  spot(c) { rect(c, 6, 0, 4, 3, INK); blob(c, 8, 7, 6, 6, GOLD); rect(c, 7, 3, 2, 6, PAPER) },
  share(c) { poly(c, [1, 12, 3, 3, 9, 1, 14, 8, 9, 13], STEEL); line(c, 3, 3, 9, 12, SL); rect(c, 0, 12, 15, 2, WOOD) },
  pipe(c) { for (let i = 0; i < 4; i++) { rect(c, 1 + i * 4, 1 + i * 2, 3, 13 - i * 2, GOLD); rect(c, 1 + i * 4, 1 + i * 2, 1, 13 - i * 2, '#fff3a8'); rect(c, 2 + i * 4, 9, 1, 2, INK) } },
  boiler(c) { rect(c, 1, 4, 13, 9, SD); rect(c, 1, 4, 13, 2, STEEL); rect(c, 9, 0, 3, 4, INK); blob(c, 5, 9, 2, 2, FIRE); blob(c, 12, -1, 3, 2, PAPER) },
  claw(c) { blob(c, 7, 9, 5, 4, '#e0a674'); for (let i = 0; i < 4; i++) line(c, 3 + i * 3, 6, 1 + i * 4, 0, PAPER, 2) },
  feather(c) { line(c, 2, 14, 13, 1, PAPER); poly(c, [4, 11, 5, 4, 13, 0, 11, 8], '#4a3f78'); line(c, 5, 10, 12, 2, '#a79dc4') },
  chain(c) { for (const [x, y] of [[2, 2], [1, 6], [4, 10], [10, 10], [13, 6], [12, 2]] as const) blob(c, x, y, 2, 2, GOLD); blob(c, 7, 12, 3, 3, RED); dot(c, 7, 11, PAPER) },
  bulb(c) { blob(c, 7, 6, 5, 5, GLOW); blob(c, 6, 5, 2, 2, '#ffffff'); rect(c, 5, 10, 5, 4, SD); rect(c, 5, 11, 5, 1, STEEL) }
}
export const small = (k: string) => k in SMALL ? picture('digins' + k, [2, 4, 24, 18], SMALL[k]!) : own(k)

const urls = new Map<string, { src: string; wide: number; high: number }>()
/** Any drawing as an image for a button or a card: `turret:nest`, `weapon:rifle`, `own:rake`. Only the part with ink on it. */
export function image(key: string) {
  let made = urls.get(key)
  if (made) return made
  const [kind, name = ''] = key.split(':') as [string, string?], get: Record<string, (k: string) => Picture> = {
    weapon, turret, built, own: small, zed: k => k in BOSS ? boss(k) : k === 'dog' ? dog(0) : k === 'bird' ? crow(0, true) : zed(k, 1), face: (k) => { const [who, team] = k.split('.').map(Number); return face(who!, team ?? 0) }, person: k => hero(Number(k), 0, 'aim', 0, 1),
    bags: () => bags(3, 0), brick: () => brick(), fence: () => fence(), gate: () => gate(), wire: () => wire(0), bank: () => bank(0), lamp: () => lamp(), grave: k => grave(k === 'open'), dog: () => companion()
  }
  const { canvas } = get[kind]!(name), { width, height } = canvas, { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height)
  let [left, top, right, low] = [width, height, 0, 0]
  for (let i = 3; i < data.length; i += 4) if (data[i]) {
    const x = (i >> 2) % width, y = Math.floor((i >> 2) / width)
    ;[left, top, right, low] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(low, y + 1)]
  }
  const cut = sheet(Math.max(1, right - left), Math.max(1, low - top))
  cut.c.drawImage(canvas, -left, -top)
  made = { src: cut.canvas.toDataURL(), wide: cut.canvas.width, high: cut.canvas.height }
  urls.set(key, made)
  return made
}
