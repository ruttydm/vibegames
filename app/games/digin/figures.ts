/** The people, the dead and the bosses of Dig In, all from rectangles. Everybody has their feet on 0, 0 and looks to the right. */
import { blob, dot, hash, INK, line, PAPER, picture, poly, rect, weave, type Ctx, type Picture } from '../overthetop/pixels'
export const GOLD = '#ffcf21', RED = '#e0372b', STEEL = '#a3afbf', SL = '#d9e2ea', SD = '#5d6880', WOOD = '#8a5631', WD = '#5b3523', PL = '#c99255', FIRE = '#ff8a2b', GLOW = '#ffe27a', LIVE = '#9ff0ff', WATER = '#3f78d6'
const GREEN = ['#8fbf5a', '#bfe07c', '#587f41'], GREY = ['#9fb39a', '#cbd8bd', '#647a6b'], PURPLE = ['#a98bc0', '#d2b6e0', '#6d5488']
type Coat = readonly [string, string, string]
interface Dress { coat: Coat; legs: string; skin?: readonly string[]; hat?: (c: Ctx, x: number, y: number) => void; over?: (c: Ctx, x: number, y: number) => void; arms?: 'out' | 'up' | 'down' | 'carry' | 'none'; fat?: number; eye?: string; skirt?: boolean }
const STEPS = [[-3, 2, 0], [-1, 0, 1], [2, -3, 0], [0, -1, 1]] as const
/** One of the dead: leans forward, arms out, one eye too bright */
function body(c: Ctx, d: Dress, step: number, run = false) {
  const [back, front, bob] = STEPS[step & 3]!, skin = d.skin ?? GREEN, [main, light, dark] = d.coat, fat = d.fat ?? 0, lean = run ? 3 : 1, top = -11 - bob
  for (const [foot, hip, ink] of [[back * (run ? 1.6 : 1), -2, INK], [front * (run ? 1.6 : 1), 1, d.legs]] as const) { line(c, hip, top + 6, foot, -2, ink, 2); rect(c, foot, -1, 3, 1, '#2c2030') }
  if (d.skirt) poly(c, [lean - 3, top + 4, lean + 3, top + 4, lean + 5, -2, lean - 6, -2], main)
  rect(c, lean - 3 - fat, top, 6 + fat * 2, 7 + (fat ? 1 : 0), main); rect(c, lean - 3 - fat, top, 2, 7 + (fat ? 1 : 0), dark); rect(c, lean, top, 3 + fat, 1, light)
  dot(c, lean - 1, top + 4, skin[0]!); dot(c, lean + 1, top + 6, skin[2]!)
  const x = lean + 1, y = top - 5
  rect(c, x - 3, y, 6, 5, skin[0]!); rect(c, x - 3, y, 2, 5, skin[2]!); rect(c, x, y, 3, 1, skin[1]!)
  rect(c, x, y + 1, 1, 2, INK); rect(c, x + 2, y + 1, 1, 2, d.eye ?? '#fff36b'); rect(c, x, y + 4, 3, 1, '#5a1f2c')
  d.hat?.(c, x, y)
  const ay = top + 2, arm = (dy: number, ink: string, s: string) => { line(c, x + 1, ay + dy, x + 5, ay + dy - 1, ink, 2); rect(c, x + 6, ay + dy - 1, 3, 2, s) }
  if ((d.arms ?? 'out') === 'out') { arm(-1, dark, skin[2]!); arm(2, main, skin[0]!) }
  else if (d.arms === 'up') { line(c, x + 1, ay, x + 4, ay - 8, main, 2); rect(c, x + 4, ay - 10, 2, 2, skin[0]!); line(c, x - 3, ay, x - 5, ay - 7, dark, 2); rect(c, x - 5, ay - 9, 2, 2, skin[2]!) }
  else if (d.arms === 'down') { line(c, x, ay, x + 2, ay + 5, light, 2); rect(c, x + 2, ay + 5, 2, 2, skin[0]!) }
  else if (d.arms === 'carry') { line(c, x, ay, x + 4, ay + 1, light, 2); rect(c, x + 4, ay + 1, 2, 2, skin[0]!) }
  d.over?.(c, x, top)
}
const COATS: Coat[] = [['#8a5f8c', '#b488b0', '#5c3d63'], ['#a06a3f', '#cf955c', '#6b4329'], ['#4f7f8a', '#7fb3b8', '#31545f'], ['#a84f4a', '#d97a66', '#6f3034'], ['#7a7f4a', '#a9ad6a', '#50543a']]
const brim = (ink: string, light: string, high = 3, wide = 8) => (c: Ctx, x: number, y: number) => { rect(c, x - 2, y - high, 5, high, ink); rect(c, x - 2, y - high, 5, 1, light); rect(c, x - wide / 2, y, wide, 1, ink) }
const cap = (ink: string, light: string) => (c: Ctx, x: number, y: number) => { rect(c, x - 3, y - 2, 6, 3, ink); rect(c, x - 3, y - 2, 6, 1, light); rect(c, x + 2, y, 4, 1, INK) }
const hair = (ink: string, wild = 0) => (c: Ctx, x: number, y: number) => { rect(c, x - 3, y - 1, 6, 2, ink); rect(c, x - 4, y, 2, 4, ink); if (wild) for (let i = 0; i < 4; i++) dot(c, x - 3 + i * 2, y - 2 - (i & 1), ink) }
const D: Record<string, { d: Dress; run?: boolean; box?: [number, number, number, number] }> = {
  paperboy: { run: true, d: { coat: ['#5f8a4a', '#8fbb66', '#3e5e38'], legs: '#8a6a45', hat: cap('#8a6a45', '#b9925e'), over: (c, x, y) => { poly(c, [x - 8, y + 2, x - 2, y + 2, x - 2, y + 8, x - 8, y + 8], '#c9a468'); rect(c, x - 7, y, 5, 3, PAPER); rect(c, x - 6, y + 1, 3, 1, '#8c93a1'); line(c, x - 7, y + 2, x + 2, y, WD) } } },
  butcher: { d: { coat: [PAPER, '#ffffff', '#c9b8ab'], legs: '#3b4254', fat: 2, arms: 'up', hat: brim(PAPER, '#ffffff', 2, 8), over: (c, x, y) => { for (const [a, b] of [[-2, 3], [1, 2], [2, 5], [-1, 6]] as const) rect(c, x + a, y + b, 2, 1, RED); rect(c, x + 3, y - 14, 6, 5, STEEL); rect(c, x + 3, y - 14, 6, 1, SL); rect(c, x + 4, y - 9, 1, 3, WOOD) } } },
  brewer: { d: { coat: ['#b06f34', '#e09a4c', '#744420'], legs: '#4a3a2c', fat: 5, hat: cap('#4a3a2c', '#7c5f45'), over: (c, x, y) => { blob(c, x - 1, y + 4, 8, 6, '#b06f34'); blob(c, x + 1, y + 2, 5, 3, '#e09a4c'); for (const [a, b] of [[-5, 4], [2, 6], [-1, 1], [4, 3]] as const) rect(c, x + a, y + b, 2, 2, '#c8e05a'); rect(c, x - 9, y + 4, 16, 1, WD) } } },
  mason: { d: { coat: ['#8c93a1', '#b6bdc8', '#5d6478'], legs: '#4b5364', fat: 1, arms: 'up', hat: cap('#c9a468', '#ecd9a8'), over: (c, x, y) => { rect(c, x + 1, y - 13, 8, 5, '#a8503c'); rect(c, x + 1, y - 13, 8, 1, '#c96b4c'); dot(c, x + 4, y - 11, '#8a3c33'); rect(c, x, y - 1, 4, 2, '#a8503c') } } },
  postman: { d: { coat: ['#2f4f9c', '#5f86d6', '#1d3264'], legs: '#1d3264', hat: cap('#2f4f9c', GOLD), arms: 'carry', over: (c, x, y) => { rect(c, x + 5, y, 7, 5, PAPER); line(c, x + 5, y, x + 8, y + 2, '#a4937c'); line(c, x + 11, y, x + 8, y + 2, '#a4937c'); rect(c, x - 9, y + 2, 5, 6, WOOD); rect(c, x - 9, y + 2, 5, 1, PL) } } },
  gravedigger: { box: [14, 30, 18, 2], d: { coat: ['#5a4a44', '#85705f', '#3b2f30'], legs: '#3b2f30', hat: brim('#3b2f30', '#6b5850', 3, 9), arms: 'carry', over: (c, x, y) => { line(c, x - 4, y + 7, x + 7, y - 7, WOOD); poly(c, [x + 5, y - 8, x + 9, y - 13, x + 12, y - 10, x + 8, y - 5], STEEL); dot(c, x + 9, y - 12, SL); blob(c, x - 3, 0, 6, 2, '#80573a') } } },
  milkman: { d: { coat: [PAPER, '#ffffff', '#b9c3cf'], legs: '#5d6880', hat: cap(PAPER, '#ffffff'), arms: 'up', over: (c, x, y) => { rect(c, x + 2, y - 15, 5, 6, '#c8e05a'); rect(c, x + 3, y - 17, 3, 2, SL); rect(c, x + 2, y - 15, 1, 6, '#f2ffb0'); rect(c, x - 9, y + 3, 5, 5, STEEL); for (const i of [0, 2, 4]) rect(c, x - 9 + i, y + 1, 1, 3, '#c8e05a') } } },
  sweep: { d: { coat: ['#2c2740', '#4f486a', '#1a1326'], legs: '#1a1326', skin: GREY, hat: brim('#2c2740', '#4f486a', 5, 8), arms: 'up', over: (c, x, y) => { line(c, x - 6, y + 6, x - 9, y - 12, WOOD); for (let i = 0; i < 7; i++) line(c, x - 9, y - 13, x - 13 + i * 1.4, y - 17 + Math.abs(i - 3), '#4f486a') } }, box: [16, 32, 16, 2] },
  huntsman: { d: { coat: [RED, '#ff8160', '#94231c'], legs: PAPER, hat: cap('#1a1326', '#4f486a'), arms: 'carry', over: (c, x, y) => { poly(c, [x + 5, y - 3, x + 9, y - 5, x + 9, y], GOLD); rect(c, x + 3, y - 2, 3, 1, GOLD) } } },
  lamplighter: { box: [14, 34, 18, 2], d: { coat: ['#3c5a58', '#688c82', '#263c40'], legs: '#263c40', hat: brim('#263c40', '#688c82', 5, 7), arms: 'carry', over: (c, x, y) => { line(c, x + 5, y + 6, x + 8, y - 16, WOOD); poly(c, [x + 5, y - 17, x + 12, y - 17, x + 9, y - 21], STEEL); weave(c, x + 3, y - 24, 11, 8, '#4f486a', 0.4) } } },
  pigeons: { box: [18, 32, 20, 2], d: { coat: ['#8a7a5a', '#b7a57c', '#5c503c'], legs: '#5c503c', hat: cap('#6b5850', '#92796a'), arms: 'up', over: (c, x, y) => { for (const [a, b] of [[7, -13], [-9, -11], [2, -20]] as const) { rect(c, x + a - 2, y + b, 5, 2, '#b6bdc8'); dot(c, x + a + 3, y + b, GOLD); line(c, x + a, y + b - 1, x + a - 3, y + b - 4, '#8c93a1'); line(c, x + a + 1, y + b - 1, x + a + 3, y + b - 4, PAPER) } } } },
  carpenter: { box: [22, 28, 24, 2], d: { coat: ['#4a6fa0', '#7ba0cc', '#304a70'], legs: '#304a70', hat: cap(PL, '#ecd9a8'), arms: 'up', over: (c, x, y) => { rect(c, x - 17, y - 10, 36, 3, PL); rect(c, x - 17, y - 10, 36, 1, '#ecc98a'); rect(c, x - 17, y - 7, 36, 1, WD) } } },
  nurse: { d: { coat: ['#dfe7ef', '#ffffff', '#a3b4c8'], legs: '#8c93a1', skirt: true, hat: (c, x, y) => { hair('#6b4024')(c, x, y); rect(c, x - 3, y - 4, 6, 3, '#ffffff'); rect(c, x - 1, y - 3, 2, 1, RED) }, over: (c, x, y) => { rect(c, x - 1, y + 1, 3, 1, RED); rect(c, x, y, 1, 3, RED); rect(c, x + 8, y - 2, 5, 2, '#9fe8a0'); rect(c, x + 13, y - 2, 2, 1, SL) } } },
  bride: { box: [18, 28, 20, 2], d: { coat: [PAPER, '#ffffff', '#d8c6cf'], legs: PAPER, skin: PURPLE, skirt: true, arms: 'out', hat: (c, x, y) => { hair('#3a2a2a')(c, x, y); poly(c, [x - 3, y - 2, x - 11, y + 12, x - 4, y + 10], '#ece0ea'); for (const i of [0, 2, 4]) dot(c, x - 2 + i, y - 2, '#ff9ab0') }, over: (c, x, y) => { rect(c, x + 1, y - 2, 2, 3, INK); for (const r of [4, 8]) { line(c, x + 4 + r, y - 5 - r / 2, x + 6 + r, y - 2, PAPER); line(c, x + 6 + r, y - 2, x + 4 + r, y + 1 + r / 2, PAPER) } } } },
  librarian: { d: { coat: ['#4a4460', '#6f678c', '#2c2740'], legs: '#2c2740', skin: PURPLE, skirt: true, arms: 'carry', hat: (c, x, y) => { hair('#8c93a1')(c, x, y); blob(c, x - 2, y - 2, 2, 2, '#b6bdc8') }, over: (c, x, y) => { rect(c, x + 3, y - 4, 1, 4, PURPLE[0]!); rect(c, x - 6, y + 3, 5, 6, '#94231c'); rect(c, x - 5, y + 3, 1, 6, GOLD) } } },
  taxman: { d: { coat: ['#2c2740', '#57507a', '#1a1326'], legs: '#3b3a3c', hat: (c, x, y) => { rect(c, x - 2, y - 5, 5, 5, INK); rect(c, x - 2, y - 2, 5, 1, RED); rect(c, x - 4, y, 9, 1, INK) }, arms: 'carry', over: (c, x, y) => { rect(c, x - 11, y + 2, 7, 7, '#c9a468'); rect(c, x - 10, y, 5, 2, '#a4937c'); dot(c, x - 8, y + 5, INK); rect(c, x + 4, y + 2, 6, 4, WOOD); rect(c, x + 6, y + 1, 2, 1, GOLD) } } },
  fisherman: { box: [14, 32, 24, 2], d: { coat: ['#d9a62e', '#ffd75a', '#96701c'], legs: '#96701c', skin: ['#7fb3a8', '#b3dccc', '#4f7f7a'], hat: brim('#d9a62e', '#ffd75a', 3, 10), arms: 'carry', over: (c, x, y) => { line(c, x + 4, y + 3, x + 16, y - 13, WOOD); line(c, x + 16, y - 13, x + 17, y - 1, SL); rect(c, x + 16, y - 1, 2, 2, STEEL); rect(c, x - 5, 0 - 3, 12, 1, '#79aef5') } } },
  electrician: { box: [14, 30, 20, 2], d: { coat: ['#c8692b', '#f0a03c', '#8e3b28'], legs: '#4b5364', hat: cap(GOLD, '#fff3a8'), eye: LIVE, over: (c, x, y) => { let a = x + 9, b = y; for (let i = 0; i < 5; i++) line(c, a, b, a += 2, b += i & 1 ? -5 : 3, LIVE); rect(c, x - 8, y, 4, 7, SD); rect(c, x - 8, y, 4, 1, SL); dot(c, x - 7, y - 2, LIVE) } } },
  undertaker: { box: [20, 30, 26, 2], d: { coat: ['#1f1a30', '#423a5c', INK], legs: INK, hat: brim(INK, '#423a5c', 7, 9), arms: 'carry', over: (c, x, y) => { poly(c, [x + 5, y - 7, x + 11, y - 10, x + 17, y - 6, x + 15, y + 11, x + 7, y + 11], WOOD); poly(c, [x + 7, y - 6, x + 11, y - 8, x + 15, y - 5, x + 13, y + 9, x + 9, y + 9], '#a8713f'); rect(c, x + 10, y - 4, 2, 9, GOLD); rect(c, x + 8, y - 2, 6, 2, GOLD) } } },
  conductor: { d: { coat: ['#94231c', '#d8402f', '#5e1a20'], legs: PAPER, hat: (c, x, y) => { rect(c, x - 3, y - 6, 6, 6, '#94231c'); rect(c, x - 3, y - 1, 7, 1, GOLD); rect(c, x - 1, y - 9, 2, 3, PAPER) }, arms: 'up', over: (c, x, y) => { line(c, x + 5, y - 9, x + 11, y - 15, PAPER); rect(c, x - 2, y + 1, 1, 5, GOLD); rect(c, x + 1, y + 1, 1, 5, GOLD) } }, box: [14, 30, 18, 2] },
}
export const ZEDS = ['villager', 'paperboy', 'butcher', 'brewer', 'mason', 'postman', 'gravedigger', 'milkman', 'sweep', 'huntsman', 'lamplighter', 'pigeons', 'carpenter', 'nurse', 'bride', 'librarian', 'taxman', 'fisherman', 'electrician', 'undertaker', 'scarecrow', 'pair', 'conductor', 'friend'] as const
export const dog = (step: number) => picture(`dog${step & 1}`, [10, 12, 12, 2], (c) => {
  for (const [x, d] of step & 1 ? [[-5, -3], [-2, 2], [3, 3], [5, -2]] as const : [[-5, 2], [-2, -2], [3, -2], [5, 3]] as const) line(c, x, -4, x + d, -1, '#587f41')
  rect(c, -6, -7, 12, 4, '#8fae62'); rect(c, -6, -7, 12, 1, '#bfd98a'); rect(c, -2, -5, 4, 1, PAPER); rect(c, 5, -10, 6, 4, '#8fae62'); rect(c, 9, -8, 3, 2, '#587f41'); rect(c, 7, -9, 1, 1, '#fff36b'); rect(c, 5, -11, 2, 2, '#587f41'); line(c, -6, -7, -9, -10, '#587f41')
})
export function zed(kind: string, step = 0, seed = 0): Picture {
  const s = step & 3
  if (kind === 'villager') return picture(`z${s}${seed % 15}`, [12, 24, 14, 2], c => body(c, { coat: COATS[seed % 5]!, legs: ['#4b5364', '#5b4636', '#3d3350'][seed % 3]!, skin: [GREEN, GREEN, GREY][seed % 3], hat: [hair('#4a3a2c', 1), hair('#8a5631'), cap('#6b5850', '#92796a'), hair('#c9b894', 1), undefined][seed % 5] }, s))
  if (kind === 'friend') return picture(`zf${s}`, [12, 24, 18, 2], (c) => { body(c, { coat: ['#3f78d6', '#79aef5', '#28509c'], legs: '#1d3a70', arms: 'carry', hat: (c, x, y) => { rect(c, x - 3, y - 3, 6, 3, GOLD); rect(c, x - 3, y - 3, 6, 1, '#fff3a8'); rect(c, x - 4, y, 9, 1, '#b06f14') }, over: (c, x, y) => { line(c, x + 2, y + 2, x + 12, y + 1, WOOD, 2); line(c, x + 8, y + 1, x + 14, y, SD) } }, s) })
  if (kind === 'pair') return picture(`zp${s}`, [18, 24, 20, 2], (c) => { c.save(); c.translate(-7, 0); body(c, { coat: COATS[3]!, legs: '#4b5364', arms: 'down', hat: hair('#4a3a2c', 1) }, s); c.restore(); c.save(); c.translate(6, 0); body(c, { coat: COATS[2]!, legs: '#5b4636', skin: GREY, hat: cap('#6b5850', '#92796a') }, s); c.restore(); for (const y of [-9, -7]) rect(c, -6, y, 12, 1, PL); rect(c, -2, -5, 4, 4, PL) })
  if (kind === 'scarecrow') return picture(`zs${s}`, [16, 30, 16, 2], (c) => {
    rect(c, 0, -10, 2, 10, WOOD); rect(c, -11, -16, 24, 2, WOOD); rect(c, -4, -17, 10, 9, '#a84f4a'); rect(c, -4, -17, 10, 1, '#d97a66'); rect(c, -9, -17, 6, 4, '#a84f4a'); rect(c, 5, -17, 6, 4, '#a84f4a'); rect(c, -1, -12, 3, 3, '#4f7f8a')
    for (const x of [-12, 11]) for (let i = 0; i < 3; i++) line(c, x, -15, x + (x < 0 ? -3 : 3), -17 + i * 2, GLOW)
    for (let i = 0; i < 5; i++) line(c, -3 + i * 2, -8, -4 + i * 2, -5, GLOW)
    rect(c, -3, -24, 8, 7, '#d9b56a'); rect(c, -3, -24, 8, 1, '#f5dc9a'); rect(c, -1, -22, 2, 2, INK); rect(c, 3, -22, 2, 2, '#ff5a2b'); line(c, 0, -18, 4, -18, INK); rect(c, -5, -25, 12, 1, WD); rect(c, -2, -29, 6, 4, WD); rect(c, -2, -26, 6, 1, RED)
  })
  const { d, run, box } = D[kind]!
  return picture(`z${kind}${s}`, box ?? [14, 28, 18, 2], c => body(c, d, s, run))
}
/** Lying where it fell */
export const fallen = (seed: number) => picture(`zl${seed % 6}`, [10, 8, 10, 2], (c) => { const [m, , d] = COATS[seed % 5]!, s = GREEN; rect(c, -8, -2, 4, 2, '#3d3350'); rect(c, -5, -3, 7, 3, m); rect(c, -5, -1, 7, 1, d); rect(c, 2, -3, 4, 3, s[0]!); dot(c, 4, -2, INK); if (seed & 1) line(c, -1, -4, 3, -6, s[2]!, 2) })

// ---- the crew
/** The coats of the four places: main, light, dark and legs */
export const COAT: [string, string, string, string][] = [['#3f78d6', '#79aef5', '#28509c', '#1d3a70'], ['#d8402f', '#ff8160', '#94231c', '#5e1a20'], ['#3f9a5a', '#7fd08a', '#28683e', '#1f4a34'], ['#d9a62e', '#ffe27a', '#96701c', '#5b4523']]
const SKIN = ['#f4c59a', '#e0a674', '#b87a4e', '#8a5a3a', '#f4c59a', '#b87a4e', '#f4c59a', '#e0a674', '#f4c59a', '#8fbf5a']
const HAIR = ['#3a2a2a', '#c8692b', '#1a1326', '#2c2030', '#1a1326', '#7a3a24', '#d9a62e', '#8d93a0', '#c8692b', '#587f41']
/** What everybody wears on their head, by the order of CREW in rules.ts */
const HATS: ((c: Ctx, x: number, y: number, coat: readonly string[]) => void)[] = [
  (c, x, y, [main, light]) => { rect(c, x - 3, y - 3, 6, 3, main!); rect(c, x - 3, y - 3, 6, 1, light!); rect(c, x - 3, y, 9, 1, INK); dot(c, x + 2, y - 2, GOLD) },
  (c, x, y) => { rect(c, x - 5, y, 11, 1, GLOW); rect(c, x - 3, y - 3, 7, 3, GLOW); rect(c, x - 3, y - 1, 7, 1, RED) },
  (c, x, y) => { rect(c, x - 3, y - 3, 7, 4, '#1a1326'); rect(c, x - 5, y, 4, 8, '#1a1326'); rect(c, x - 2, y - 3, 4, 1, '#57507a') },
  (c, x, y) => { rect(c, x - 3, y - 3, 7, 3, GOLD); rect(c, x - 3, y - 3, 7, 1, '#fff3a8'); rect(c, x + 3, y - 2, 2, 2, PAPER); rect(c, x - 3, y, 8, 1, '#96701c') },
  (c, x, y) => { rect(c, x - 3, y - 2, 7, 2, '#5d6880'); rect(c, x - 1, y + 1, 5, 2, LIVE); rect(c, x - 4, y + 1, 3, 1, INK); line(c, x - 1, y - 3, x - 3, y - 6, GOLD) },
  (c, x, y) => { rect(c, x - 3, y - 2, 7, 2, '#28509c'); rect(c, x + 2, y, 4, 1, INK); dot(c, x + 1, y - 1, GOLD); rect(c, x - 5, y + 1, 2, 5, '#7a3a24') },
  (c, x, y) => { rect(c, x - 3, y - 1, 7, 1, PAPER); blob(c, x, y - 4, 5, 3, PAPER); rect(c, x - 4, y - 3, 3, 2, '#d9d2c0') },
  (c, x, y) => { rect(c, x - 4, y - 1, 8, 7, '#5b3523'); rect(c, x - 2, y - 3, 5, 2, '#5b3523'); rect(c, x - 1, y + 1, 4, 4, '#e0a674'); dot(c, x + 1, y + 2, INK) },
  (c, x, y) => { rect(c, x - 3, y - 2, 6, 2, RED); dot(c, x, y - 3, PAPER); rect(c, x - 3, y, 6, 1, '#94231c') },
  (c, x, y) => { rect(c, x - 3, y - 3, 6, 1, INK); rect(c, x - 2, y - 6, 4, 3, INK); dot(c, x + 1, y + 2, '#fff36b') }
]
export type Pose = 'stand' | 'aim' | 'dig' | 'down' | 'run'
/** One of you: `who` from CREW, the coat of your place, and something short (0), long (1) or wide (2) in your hands */
export const hero = (who: number, team: number, pose: Pose, step = 0, arm = 0) => picture(`digger${who}${team}${pose}${step & 3}${arm}`, [14, 26, 20, 2], (c) => {
  const coat = COAT[team & 3]!, [main, light, dark, legs] = coat, skin = SKIN[who]!, small = who === 8 ? 1 : 0
  const head = (x: number, y: number) => { rect(c, x - 3, y, 6, 5, skin); dot(c, x + 1, y + 2, INK); rect(c, x - 3, y, 2, 4, HAIR[who]!); HATS[who]!(c, x, y, coat) }
  if (pose === 'down') { rect(c, -9, -3, 5, 2, legs); rect(c, -5, -5, 8, 4, main); rect(c, -5, -5, 8, 1, light); head(6, -8); line(c, 7, -3, 12, -4, SD, 2); return }
  const mv = pose === 'run' ? STEPS[step & 3]! : pose === 'dig' && step & 1 ? [-3, 2, 1] as const : [-2, 1, 0] as const, top = -11 + small - mv[2]
  line(c, -2, top + 6, mv[0], -2, INK, 2); line(c, 1, top + 6, mv[1], -2, legs, 2); rect(c, mv[0], -1, 3, 1, '#2c2030'); rect(c, mv[1], -1, 3, 1, '#2c2030')
  rect(c, -6, top + 1, 3, 4, WD); rect(c, -6, top, 3, 1, '#b99a6a'); rect(c, -3, top, 6, 7 - small, main); rect(c, -3, top, 2, 7 - small, dark); rect(c, 0, top, 3, 1, light); rect(c, -3, top + 5 - small, 6, 1, WD); head(0, top - 5)
  const y = top + 2
  if (pose === 'dig') {
    const d = step & 1 ? -4 : 0
    line(c, -2, y - 4, 8, y + 7 + d, WOOD); poly(c, [7, y + 5 + d, 11, y + 4 + d, 12, y + 9 + d, 8, y + 9 + d], STEEL); rect(c, 2, y, 2, 2, skin); rect(c, 4, y + 2 + d / 2, 2, 2, skin)
  } else if (arm === 1) { line(c, -2, y, 5, y - 1, WOOD, 2); line(c, 5, y - 1, 13, y - 1, SD, 2); line(c, 5, y - 1, 13, y - 1, STEEL); rect(c, 0, y, 3, 2, light); rect(c, 4, y, 2, 2, skin) }
  else if (arm === 2) { rect(c, 2, y - 2, 9, 4, SD); rect(c, 2, y - 2, 9, 1, STEEL); rect(c, 11, y - 3, 2, 6, GOLD); rect(c, 0, y, 3, 2, light); rect(c, 5, y + 1, 2, 2, skin) }
  else { line(c, 0, y, 5, y - 1, light, 2); rect(c, 5, y - 1, 2, 2, skin); rect(c, 6, y - 3, 6, 2, SD); rect(c, 6, y - 3, 6, 1, STEEL); rect(c, 6, y - 1, 2, 2, WD) }
})
/** Somebody's face, for the panels */
export const face = (who: number, team = 0) => picture(`diggerface${who}${team}`, [8, 10, 8, 10], (c) => { const coat = COAT[team & 3]!; rect(c, -5, 5, 10, 5, coat[0]); rect(c, -5, 5, 10, 1, coat[1]); rect(c, -3, 0, 6, 5, SKIN[who]!); dot(c, 1, 2, INK); rect(c, -3, 0, 2, 4, HAIR[who]!); HATS[who]!(c, 0, 0, coat) })
export const companion = (step = 0) => picture(`companion${step & 1}`, [10, 12, 12, 2], (c) => { for (const x of [-5, -2, 3, 5]) line(c, x, -4, x + (step & 1 ? (x < 0 ? 2 : -2) : 0), -1, '#7d5236'); rect(c, -6, -7, 12, 4, '#9a6238'); rect(c, -6, -7, 12, 1, '#c2875a'); rect(c, -1, -7, 4, 4, PAPER); rect(c, 5, -11, 6, 5, '#9a6238'); rect(c, 9, -9, 3, 2, PAPER); dot(c, 11, -9, INK); dot(c, 8, -10, INK); rect(c, 4, -11, 2, 4, '#5a3826'); line(c, -6, -7, -9, -11, '#9a6238'); rect(c, 4, -6, 3, 1, RED) })

// ---- bosses
export const BOSS: Record<string, { box: [number, number, number, number]; draw: (c: Ctx, s: number) => void }> = {
  ploughman: { box: [50, 40, 38, 3], draw: (c, s) => {
    for (const [dx, coat, light, legs] of [[6, '#6a7f5a', '#93ab78', '#42523e'], [0, '#8fae62', '#bfd98a', '#587f41']] as const) {
      const o = dx ? -3 : 0, k = (s + (dx ? 1 : 0)) & 1
      for (const [i, x] of [-6, -2, 13, 17].entries()) { line(c, x + dx, o - 9, x + dx + ((i + k) & 1 ? 3 : -3), o - 2, i & 1 ? coat : legs, 3); rect(c, x + dx + ((i + k) & 1 ? 2 : -4), o - 2, 5, 2, INK) }
      rect(c, -9 + dx, o - 21, 30, 12, coat); rect(c, -9 + dx, o - 21, 30, 2, light); for (const x of [-1, 4, 9]) rect(c, x + dx, o - 17, 2, 6, PAPER)
      poly(c, [16 + dx, o - 12, 19 + dx, o - 29, 26 + dx, o - 32, 26 + dx, o - 22, 21 + dx, o - 12], coat); rect(c, 21 + dx, o - 33, 12, 7, coat); rect(c, 21 + dx, o - 33, 12, 1, light); rect(c, 29 + dx, o - 29, 5, 3, legs); rect(c, 26 + dx, o - 31, 2, 2, '#ff5a2b'); line(c, 20 + dx, o - 31, 15 + dx, o - 14, INK, 2)
    }
    line(c, -36, -8, -6, -13, WD); line(c, -36, -4, 4, -11, WD); poly(c, [-34, -6, -18, -6, -12, 2, -26, 2], STEEL); poly(c, [-22, -6, -18, -6, -12, 2, -16, 2], SL); blob(c, -32, -3, 5, 5, INK); blob(c, -32, -3, 4, 4, WOOD); blob(c, -32, -3, 2, 2, INK); line(c, -32, -8, -42, -15, WOOD, 2)
    c.save(); c.translate(-44, 0); body(c, { coat: ['#7a5a3c', '#a8845c', '#503a28'], legs: '#3b2f30', hat: brim('#4a3a2c', '#7c5f45', 4, 11) }, s); c.restore()
  } },
  organist: { box: [30, 52, 30, 3], draw: (c, s) => {
    rect(c, -22, -26, 44, 26, WOOD); rect(c, -22, -26, 44, 2, PL); rect(c, -22, -8, 44, 2, WD); for (let i = 0; i < 9; i++) { const h = 12 + [2, 6, 11, 16, 20, 16, 11, 6, 2][i]!; rect(c, -20 + i * 4.6, -24 - h, 4, h, GOLD); rect(c, -20 + i * 4.6, -24 - h, 1, h, '#fff3a8'); rect(c, -18 + i * 4.6, -24 - h, 2, 3, INK); rect(c, -19 + i * 4.6, -28, 2, 3, INK) }
    rect(c, -12, -15, 26, 3, PAPER); for (let i = 0; i < 8; i++) rect(c, -10 + i * 3, -15, 1, 2, INK)
    c.save(); c.translate(-2, 1); body(c, { coat: ['#4a4460', '#8d83b8', '#2c2740'], legs: '#2c2740', skin: PURPLE, arms: 'up', hat: hair('#dfe7ef', 1) }, s); c.restore()
    for (const [x, y] of [[-26, -36], [24, -42], [26, -22]] as const) { rect(c, x, y, 3, 2, PURPLE[1]!); rect(c, x + 2, y - 6, 1, 6, PURPLE[1]!) }
  } },
  roller: { box: [36, 46, 36, 3], draw: (c, s) => {
    blob(c, 20, -12, 13, 12, INK); blob(c, 20, -12, 12, 11, SD); blob(c, 22, -14, 8, 7, STEEL); blob(c, 20, -12, 3, 3, GOLD); for (let i = 0; i < 4; i++) dot(c, 20 + [7, 0, -7, 0][(i + s) & 3]!, -12 + [0, 7, 0, -7][(i + s) & 3]!, INK)
    rect(c, -16, -24, 32, 11, '#3f6a4a'); rect(c, -16, -24, 32, 2, '#7fb07a'); rect(c, -14, -16, 28, 1, GOLD); rect(c, 8, -38, 5, 14, '#2c2740'); rect(c, 6, -40, 9, 3, GOLD); blob(c, 2, -25, 4, 3, GOLD)
    blob(c, -18, -10, 11, 10, INK); blob(c, -18, -10, 10, 9, RED); blob(c, -18, -10, 7, 6, '#2a2035'); line(c, -24, -10, -12, -10, RED, 2); line(c, -18, -16, -18, -4, RED, 2); rect(c, -30, -42, 26, 3, '#3f6a4a'); rect(c, -30, -42, 26, 1, '#7fb07a'); for (const x of [-28, -7]) rect(c, x, -39, 2, 16, STEEL)
    c.save(); c.translate(-17, -22); body(c, { coat: ['#8a5631', PL, WD], legs: WD, hat: cap('#2c2740', '#57507a') }, 0); c.restore(); weave(c, -12, -34, 4, 6, FIRE, 0.5)
  } },
  mole: { box: [38, 34, 38, 6], draw: (c) => {
    for (let i = 0; i < 16; i++) blob(c, -30 + i * 4, 2 - hash(i) * 3, 5, 3, i & 1 ? '#80573a' : '#64412f')
    blob(c, 0, -12, 24, 15, '#3d3350'); blob(c, 4, -16, 18, 10, '#5b4d78'); weave(c, -18, -12, 34, 10, '#2c2740', 0.3); blob(c, 21, -9, 7, 5, '#d79aa0'); blob(c, 26, -9, 3, 3, '#ffb8c0'); rect(c, 12, -16, 2, 2, '#fff36b'); rect(c, 15, -4, 8, 2, PAPER)
    for (const x of [-20, 10]) for (let i = 0; i < 4; i++) { line(c, x + i * 4, -6, x + 4 + i * 4, 2, '#d79aa0', 2); rect(c, x + 4 + i * 4, 1, 2, 4, PAPER) }
    for (const x of [-10, -2, 6]) { rect(c, x, -28, 2, 5, PAPER); rect(c, x - 1, -30, 4, 2, PAPER) }
  } },
  flock: { box: [36, 46, 36, 3], draw: (c, s) => {
    for (let i = 0; i < 62; i++) { const a = i * 2.4, r = 3 + Math.sqrt(i) * 3.9, x = Math.cos(a) * r, y = -22 + Math.sin(a) * r * 0.62, k = (i + s) & 1; line(c, x - 3, y - (k ? 2 : -1), x, y, '#1f1a30'); line(c, x, y, x + 3, y - (k ? 2 : -1), '#1f1a30'); rect(c, x - 1, y, 3, 1, i % 4 ? '#2f2740' : '#57507a'); if (i % 5 === 0) dot(c, x + 2, y, GOLD) }
    rect(c, -8, -26, 4, 4, '#ff5a2b'); rect(c, 5, -26, 4, 4, '#ff5a2b'); dot(c, -6, -25, GLOW); dot(c, 7, -25, GLOW)
  } },
  mayor: { box: [26, 42, 26, 3], draw: (c, s) => {
    c.save(); c.scale(1.7, 1.7); body(c, { coat: ['#94231c', RED, '#5e1a20'], legs: '#1a1326', fat: 3, arms: 'up', hat: (c, x, y) => { poly(c, [x - 7, y, x + 7, y, x + 4, y - 4, x - 4, y - 4], INK); rect(c, x - 2, y - 3, 3, 1, GOLD) } }, s); c.restore()
    for (let i = 0; i < 7; i++) rect(c, -5 + i * 2, -15 + [0, 2, 4, 5, 4, 2, 0][i]!, 2, 2, GOLD); rect(c, 0, -9, 4, 4, '#fff3a8'); rect(c, 9, -36, 3, 11, GOLD); rect(c, 8, -38, 5, 3, '#fff3a8')
  } },
  wheel: { box: [44, 86, 44, 3], draw: (c, s) => {
    const q = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i + s / 4) * Math.PI / 4; return [Math.cos(a) * 34, -42 + Math.sin(a) * 34] as const })
    for (let i = 0; i < 8; i++) { const [x, y] = q[i]!, [u, v] = q[(i + 1) & 7]!; line(c, 0, -42, x, y, SD); line(c, x, y, u, v, RED, 3); line(c, x, y - 1, u, v - 1, '#ff8160') }
    blob(c, 0, -42, 5, 5, GOLD); blob(c, 0, -42, 2, 2, INK)
    for (let i = 0; i < 8; i++) { const [x, y] = q[i]!; rect(c, x - 1, y - 2, 3, 3, i & 1 ? GLOW : LIVE); if (y > -14) continue; rect(c, x - 4, y + 1, 5, 5, GREEN[0]!); rect(c, x - 1, y + 2, 1, 2, '#fff36b'); rect(c, x - 5, y + 6, 11, 5, [RED, '#3f78d6', GOLD, '#3f9a5a'][i & 3]!); rect(c, x - 5, y + 6, 11, 1, PAPER) }
  } },
  landlord: { box: [58, 78, 58, 6], draw: (c) => {
    poly(c, [-52, 4, -44, -6, -26, -12, 26, -12, 46, -5, 54, 4], '#4b2f2b'); poly(c, [-44, 4, -30, -8, 30, -8, 44, 4], INK)
    poly(c, [-28, 2, -24, -40, -14, -50, 14, -50, 24, -40, 28, 2], '#3d3350'); poly(c, [6, 2, 8, -48, 14, -50, 24, -40, 28, 2], '#2c2740'); rect(c, -7, -48, 14, 48, PAPER); poly(c, [-4, -46, 4, -46, 2, -24, -2, -24], RED); rect(c, -24, -40, 2, 30, '#5b4d78'); for (const y of [-20, -12]) rect(c, 9, y, 2, 2, GOLD)
    rect(c, -13, -66, 26, 20, GREEN[0]!); rect(c, -13, -66, 26, 2, GREEN[1]!); rect(c, -13, -66, 5, 20, GREEN[2]!); rect(c, -6, -60, 5, 6, INK); rect(c, 4, -60, 5, 6, INK); rect(c, -4, -58, 2, 3, '#ff5a2b'); rect(c, 6, -58, 2, 3, '#ff5a2b'); rect(c, -6, -51, 16, 3, '#5a1f2c'); for (let i = 0; i < 5; i++) rect(c, -5 + i * 3, -51, 2, 2, i === 2 ? GOLD : PAPER); rect(c, -18, -68, 36, 3, INK); rect(c, -12, -77, 24, 10, INK); rect(c, -12, -71, 24, 2, '#94231c')
    for (const w of [-1, 1]) { line(c, w * 24, -38, w * 42, -22, '#3d3350', 7); line(c, w * 42, -22, w * 44, -6, '#3d3350', 6); rect(c, w * 46 - 6, -8, 14, 7, GREEN[0]!); for (let i = 0; i < 4; i++) rect(c, w * 46 - 6 + i * 4, -3, 2, 6, GREEN[1]!) }
    for (let i = 0; i < 5; i++) { rect(c, 36 + i * 3, -14 + (i & 1) * 2, 2, 5, GOLD) }
  } },
}
export const boss = (name: string, step = 0) => picture(`boss${name}${step & 3}`, BOSS[name]!.box, c => BOSS[name]!.draw(c, step & 3))
