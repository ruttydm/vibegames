/**
 * Little Crumbing: where everything stands. Only data and sums, so the server knows the same town as the screens.
 * One unit is a metre, x goes east, z goes south to the sea, and the streets lie at height 0.
 */
import { clamp, dice, mix, pick, smooth } from './maths'

export const SEA = -3
/** You can't get further from the middle than this: the wind turns you round. */
export const EDGE = 400

export type Roof = 'flat' | 'gable' | 'hip' | 'cone'
export type Look = 'house' | 'shop' | 'hall' | 'church' | 'shed' | 'stone' | 'plain' | 'glass' | 'wood' | 'stall' | 'brick' | 'stripes'
/** Something you can bump into and stand on. Its front looks to its own +z, turned by `a`. */
export interface Solid {
  x: number
  z: number
  /** Turned this far, in radians */
  a: number
  w: number
  d: number
  /** From here to here, and the roof comes on top */
  y0: number
  y1: number
  roof: Roof
  rh: number
  look: Look
  wall: string
  top: string
  round?: boolean
  name?: string
}
export type PerchKind = 'wire' | 'lamp' | 'chimney' | 'tree' | 'top' | 'bench' | 'sign'
export interface Perch { x: number; y: number; z: number; kind: PerchKind; /** For the list of silly things */ name?: string }
export interface Tree { x: number; y: number; z: number; s: number; kind: 'round' | 'pine' | 'palm' | 'oak' }
export interface Prop { kind: 'lamp' | 'pole' | 'bench' | 'bin' | 'table' | 'parasol' | 'line' | 'goal' | 'gnome' | 'fence' | 'boat' | 'buoy' | 'deckchair' | 'towel' | 'grave' | 'flower' | 'sign' | 'bush' | 'rock' | 'sheep' | 'hay' | 'goalpost' | 'swing'; x: number; y: number; z: number; a: number; tone?: string; s?: number }
/** A flat shape on the ground: a road, a path, a lawn */
export interface Patch { points: [number, number][]; tone: string; /** Drawn over the ones with a lower number */ layer: number; y?: number }
export interface Wire { from: [number, number, number]; to: [number, number, number] }

export const INKS = {
  ink: '#151a2e', paper: '#fdfaf0', red: '#d92b1e', sun: '#ffcf21', blue: '#35508f', sky: '#9ecbd6', teal: '#3f9a98', coral: '#e9785c', peach: '#f2b48a', cream: '#f4e3c4', plum: '#6a4a5e',
  brick: '#a5372c', road: '#5d6582', pave: '#cfc6b4', cobble: '#e6d2aa', grass: '#8fbf5a', lawn: '#7db351', meadow: '#a5c862', sand: '#f3dca0', rock: '#b9ab98', snow: '#fbfaf4', wood: '#8a5a38', bark: '#6b4630', leaf: '#4f9a4c', pine: '#2f7550', sea: '#3f9fc4'
}
const I = INKS
const WALLS = [I.cream, I.peach, I.coral, '#f7f0df', I.sky, '#f6cf6a', '#d8dfc0', '#e8a9a0']
const ROOFS = ['#c9422f', I.brick, I.blue, I.plum, '#d9693a', '#b8502f']

// ---------------------------------------------------------------- the ground

export const HILL = { x: -60, z: -290, h: 104, r: 200 }
export const MILL = { x: 230, z: -190, h: 30, r: 120 }
export const ISLAND = { x: 170, z: 285, h: 13, r: 52 }
/** Where the land ends, for each x. West are the cliffs, then the beach, then the quay, and in the east it gets marshy. */
export const coast = (x: number) => x < -150 ? 112 + Math.sin(x * .03) * 14 - smooth(-150, -330, x) * 40 : x < 0 ? 118 - Math.sin((x + 150) / 150 * Math.PI) * 12 : x < 142 ? 104 : 104 + smooth(142, 230, x) * 30 + Math.sin(x * .05) * 7
export const POND = { x: -112, z: -62, rx: 17, rz: 12 }

/** How high the ground is, under everything that stands on it */
export function ground(x: number, z: number) {
  const hill = (1 - Math.min(1, Math.hypot(x - HILL.x, (z - HILL.z) * 1.15) / HILL.r)), mill = smooth(MILL.r, 0, Math.hypot(x - MILL.x, z - MILL.z)) * MILL.h
  let y = HILL.h * hill * hill * (1.9 - .9 * hill) + mill
  // Gentle waves in the fields, never in town
  const out = smooth(155, 230, Math.max(Math.abs(x), -z * 1.15, 0))
  y += out * (Math.sin(x * .031) * Math.cos(z * .027) * 3.5 + 2)
  // The cliffs rise towards the sea
  const cliff = smooth(-150, -205, x) * smooth(-40, 95, z) * 30
  y += cliff
  const shore = coast(x), past = z - shore
  if (x < -150) {
    const wall = mix(16, 3, smooth(-150, -200, x))
    y = past > 0 ? mix(y, SEA - 5, smooth(0, wall, past)) : y
  } else if (x < 0) y = z > 91 ? mix(y, SEA - 5, smooth(91, shore + 26, z)) : y
  else if (x < 142) y = past > 0 ? SEA - 6 : y
  else y = past > -30 ? mix(y, SEA - 4, smooth(-30, 14, past)) : y
  const isle = Math.hypot(x - ISLAND.x, z - ISLAND.z) / ISLAND.r
  if (isle < 1.3) y = Math.max(y, mix(ISLAND.h, SEA - 5, smooth(.35, 1.25, isle)))
  // It is an island, all of it
  y = mix(y, SEA - 7, smooth(425, 472, Math.hypot(x, z)))
  const pond = Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz)
  if (pond < 1.2) y -= smooth(1.15, .75, pond) * 1.6
  return y
}
/** The water above this place, or nothing */
export function water(x: number, z: number): number | undefined {
  if (Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz) < 1.05) return -.55
  return (z > 60 || Math.hypot(x, z) > 420) && ground(x, z) < SEA ? SEA : undefined
}

// ---------------------------------------------------------------- what stands on it

export const solids: Solid[] = []
export const perches: Perch[] = []
export const trees: Tree[] = []
export const props: Prop[] = []
export const patches: Patch[] = []
export const wires: Wire[] = []
/** Names for the news and the map */
export const PLACES: { name: string; x: number; z: number; r: number }[] = [
  { name: 'Market Square', x: -35, z: -15, r: 34 }, { name: 'the town hall', x: -35, z: -40, r: 14 }, { name: 'Crumb Park', x: -105, z: -45, r: 48 }, { name: 'the pier', x: -34, z: 150, r: 46 },
  { name: 'the harbour', x: 70, z: 105, r: 50 }, { name: 'the beach', x: -90, z: 108, r: 50 }, { name: 'the cliffs', x: -240, z: 80, r: 80 }, { name: 'the building site', x: 105, z: 45, r: 34 }, { name: 'the school', x: 105, z: -15, r: 34 },
  { name: 'High Street', x: 35, z: -15, r: 34 }, { name: 'St Loaf’s', x: -35, z: -75, r: 30 }, { name: 'the allotments', x: 105, z: -75, r: 34 }, { name: 'the windmill', x: 230, z: -190, r: 50 }, { name: 'Cold Crust Hill', x: -60, z: -290, r: 120 },
  { name: 'the lighthouse', x: 170, z: 285, r: 60 }, { name: 'Butter Lane', x: 35, z: -75, r: 34 }, { name: 'the brickworks', x: 190, z: 20, r: 50 }, { name: 'Jam Terrace', x: -105, z: 45, r: 36 }, { name: 'the fish market', x: 35, z: 45, r: 34 }
]
export function placeName(x: number, z: number) {
  let best = '', near = 1
  for (const { name, x: px, z: pz, r } of PLACES) {
    const d = Math.hypot(x - px, z - pz) / r
    if (d < near) {
      near = d
      best = name
    }
  }
  return best || (z > coast(x) ? 'the bay' : z < -140 ? 'the hills' : 'the fields')
}

const roll = dice(2027)
const some = <T>(list: readonly T[]) => pick(list, roll())
const solid = (s: Partial<Solid> & Pick<Solid, 'x' | 'z' | 'w' | 'd' | 'y1'>): Solid => {
  const it: Solid = { a: 0, y0: 0, roof: 'flat', rh: 0, look: 'plain', wall: I.cream, top: I.red, ...s }
  solids.push(it)
  return it
}
const at = ({ x, z, a }: { x: number; z: number; a: number }, i: number, k: number): [number, number] => [x + i * Math.cos(a) + k * Math.sin(a), z - i * Math.sin(a) + k * Math.cos(a)]
const prop = (kind: Prop['kind'], x: number, z: number, a = 0, more: Partial<Prop> = {}) => void props.push({ kind, x, y: ground(x, z), z, a, ...more })
const tree = (x: number, z: number, kind: Tree['kind'] = 'round', s = roll(.8, 1.25)) => {
  const y = ground(x, z)
  trees.push({ x, y, z, s, kind })
  perches.push({ x, y: y + { round: 6.6, pine: 9.3, palm: 7.2, oak: 11.4 }[kind] * s, z, kind: 'tree' })
}
const quad = (x0: number, z0: number, x1: number, z1: number): [number, number][] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
const disc = (x: number, z: number, rx: number, rz = rx, n = 28): [number, number][] => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * rx, z + Math.sin(i / n * Math.PI * 2) * rz])
const patch = (points: [number, number][], tone: string, layer: number, y = 0) => void patches.push({ points, tone, layer, y })

/** Streets between the blocks. Cars keep to the left. */
export const XS = [-140, -70, 0, 70, 140], ZS = [-105, -45, 15, 75], ROAD = 7.5
/** From the middle of the street to the house fronts */
const FRONT = 8.5
patch(quad(-149.5, -117, 141.5, 90.5), I.pave, 1)
patch(quad(141, -117, 152, 72), I.pave, 1)
patch(quad(0, 90, 141.5, 103.8), I.pave, 1)
for (const x of XS) patch(quad(x - ROAD / 2, ZS[0]! - ROAD / 2, x + ROAD / 2, ZS[3]! + ROAD / 2), I.road, 3)
for (const z of ZS) {
  // No street through the park
  if (z === -45) patch(quad(-70, z - ROAD / 2, 140, z + ROAD / 2), I.road, 3)
  else patch(quad(-140 - ROAD / 2, z - ROAD / 2, 140 + ROAD / 2, z + ROAD / 2), I.road, 3)
}
for (const x of [0, 70, 140]) for (const z of ZS.slice(1, 3)) for (let i = -2; i <= 2; i++) patch(quad(x - 5.6, z + i * 1.3 - .35, x - 4.1, z + i * 1.3 + .35), I.paper, 4)

/** A row of houses along one side of a block. It starts at `x`, `z` and runs to the right of somebody who looks at the fronts from the street. */
function row(x: number, z: number, long: number, a: number, { look = 'house' as Look, low = 6, high = 10.5, deep = 10, gap = .1, wide = [7, 10] as [number, number] } = {}) {
  let done = 0
  while (done < long - 5) {
    const w = Math.min(roll(...wide), long - done), left = long - done - w
    const width = left < 5 ? w + left : w
    if (roll() > gap || done === 0) {
      const [cx, cz] = at({ x, z, a }, done + width / 2, -deep / 2), tall = Math.round(roll(low, high) / 2.9) * 2.9 + .6, roof = roll() < .78 ? 'gable' as Roof : 'hip' as Roof
      house(solid({ x: cx, z: cz, a, w: width, d: deep, y1: tall, roof, rh: roll(2.8, 4.4), look, wall: some(WALLS), top: some(ROOFS) }))
    } else if (roll() < .6) tree(...at({ x, z, a }, done + width / 2, -deep / 2))
    done += width
  }
}
/** A chimney, and sometimes an aerial */
function house(s: Solid) {
  const side = roll() < .5 ? -1 : 1, [x, z] = at(s, side * (s.w / 2 - .9), 0), top = s.y1 + s.rh + 1.1
  solid({ x, z, a: s.a, w: .9, d: 1.1, y0: s.y1, y1: top, look: 'brick', wall: I.brick, top: I.ink })
  perches.push({ x, y: top, z, kind: 'chimney' })
  if (roll() < .3) {
    const [ax, az] = at(s, -side * (s.w / 2 - 2), 0)
    perches.push({ x: ax, y: s.y1 + s.rh + 2.2, z: az, kind: 'sign' })
  }
  return s
}
const N = Math.PI, E = Math.PI / 2, W = -Math.PI / 2, S = 0
/** Houses on all four sides of a block, with gardens in the middle */
function terrace(c: number, r: number, options: Parameters<typeof row>[4] = {}, sides = 'NESW') {
  const x0 = XS[c]! + FRONT, x1 = XS[c + 1]! - FRONT, z0 = ZS[r]! + FRONT, z1 = ZS[r + 1]! - FRONT, deep = options.deep ?? 10
  if (sides.includes('S')) row(x0, z1, x1 - x0, S, options)
  if (sides.includes('N')) row(x1, z0, x1 - x0, N, options)
  if (sides.includes('E')) row(x1, z1 - deep - 2, z1 - z0 - deep * 2 - 4, E, options)
  if (sides.includes('W')) row(x0, z0 + deep + 2, z1 - z0 - deep * 2 - 4, W, options)
  patch(quad(x0 + 2, z0 + 2, x1 - 2, z1 - 2), I.lawn, 2)
  return { x0: x0 + deep, x1: x1 - deep, z0: z0 + deep, z1: z1 - deep }
}
function gardens({ x0, x1, z0, z1 }: ReturnType<typeof terrace>, lines = 3) {
  const zm = (z0 + z1) / 2
  for (let x = x0 + 4; x < x1 - 2; x += 8.5) {
    prop('fence', x + 4.2, zm, E, { s: z1 - z0 })
    if (roll() < .55) tree(x + roll(-2, 2), zm + roll(-4, 4), 'round', roll(.6, .95))
    if (roll() < .5) prop('bush', x + roll(-2, 2), z0 + roll(1, 3), roll(0, 6), { s: roll(.7, 1.2) })
    if (roll() < .6) prop('gnome', x + roll(-2.5, 2.5), z1 - roll(1.5, 4), roll(0, 6))
  }
  for (let i = 0; i < lines; i++) prop('line', mix(x0 + 5, x1 - 5, (i + .5) / lines), zm + roll(-5, 5), roll(-.2, .2), { s: 7 })
}

// Butter Lane, the allotments side and Jam Terrace
gardens(terrace(2, 0))
gardens(terrace(0, 2, { high: 8 }))
// St Loaf's, with its graves, on the north side of town
{
  terrace(1, 0, { high: 8 }, 'NW')
  patch(quad(-58, -84, -10, -56), I.lawn, 2)
  solid({ x: -30, z: -70, w: 26, d: 11, y1: 9, roof: 'gable', rh: 6, look: 'church', wall: '#e9dfc9', top: I.blue, name: 'St Loaf’s' })
  solid({ x: -13.5, z: -70, w: 8, d: 8, y1: 21, look: 'church', wall: '#e9dfc9', top: '#e9dfc9' })
  solid({ x: -13.5, z: -70, w: 8.6, d: 8.6, y0: 21, y1: 21.4, roof: 'cone', rh: 15, look: 'plain', wall: I.paper, top: I.blue })
  perches.push({ x: -13.5, y: 37.7, z: -70, kind: 'top', name: 'weathercock' })
  for (let i = 0; i < 16; i++) prop('grave', -56 + (i % 8) * 4.4, i < 8 ? -82 : -58, roll(-.15, .15), { s: roll(.8, 1.2) })
  tree(-52, -70, 'oak', .7)
}
// The square: town hall with the clock, the statue, the market and a fountain
{
  patch(quad(-62, -37, -8, 7), I.cobble, 2)
  solid({ x: -35, z: -33.5, w: 30, d: 9, y1: 10.4, roof: 'hip', rh: 4, look: 'hall', wall: I.cream, top: I.blue, name: 'Town hall' })
  solid({ x: -35, z: -32, w: 7.4, d: 7.4, y1: 24, look: 'hall', wall: I.cream, top: I.cream, name: 'Clock tower' })
  solid({ x: -35, z: -32, w: 8.4, d: 8.4, y0: 24, y1: 25, look: 'plain', wall: I.paper, top: I.paper })
  solid({ x: -35, z: -32, w: 7, d: 7, y0: 25, y1: 25.3, roof: 'hip', rh: 11, look: 'plain', wall: I.blue, top: I.blue })
  perches.push({ x: -35, y: 37.6, z: -32, kind: 'top', name: 'clock tower' })
  for (const [x, z] of [[-38.6, -28.4], [-31.4, -28.4], [-31.4, -35.6], [-38.6, -35.6]] as const) perches.push({ x, y: 25, z, kind: 'top' })
  solid({ x: -35, z: -12, w: 3.4, d: 3.4, y1: 1.1, look: 'stone', wall: '#b9b3a2', top: '#c9c3b2' })
  solid({ x: -35, z: -12, w: 2, d: 2, y0: 1.1, y1: 3, look: 'stone', wall: '#d8d2bf', top: '#d8d2bf', name: 'Statue' })
  perches.push({ x: -35, y: 7.9, z: -12, kind: 'top', name: 'statue' })
  solid({ x: -52, z: -14, w: 7, d: 7, y1: .7, look: 'stone', wall: '#b9b3a2', top: I.sky, round: true, name: 'Fountain' })
  solid({ x: -52, z: -14, w: 1.2, d: 1.2, y0: .7, y1: 2.6, look: 'stone', wall: '#d8d2bf', top: '#d8d2bf', round: true })
  for (const [i, tone] of [I.red, I.sun, '#2f7fd6', I.red, I.teal, I.coral].entries()) {
    const x = -24 + (i % 3) * 6.2, z = i < 3 ? -6 : 1.5
    solid({ x, z, w: 3.6, d: 2, y1: 1, look: 'wood', wall: I.wood, top: I.wood })
    solid({ x, z, w: 4.6, d: 3.2, y0: 2.5, y1: 2.6, roof: 'gable', rh: .8, look: 'stall', wall: tone, top: tone })
  }
  for (let i = 0; i < 6; i++) {
    const x = -59 + (i % 3) * 4.4, z = i < 3 ? -2 : 3
    prop('table', x, z)
    if (i % 2 === 0) prop('parasol', x + .1, z + .1, 0, { tone: some([I.red, I.sun, I.teal]) })
  }
  for (const [x, z, a] of [[-44, -5, 0], [-28, -18, N], [-44, -20, N]] as const) prop('bench', x, z, a)
}
// High Street: shops with names
export const SHOPS = ['Crust & Sons', 'The Codfather', 'Hair Today', 'Wool I Never', 'Bread Zeppelin', 'Plaice to Be', 'Lettuce & Son', 'Curl Up & Dye', 'The Tea Cosy', 'Nice Buns', 'Abra Kebabra', 'Spex in the City']
gardens(terrace(2, 1, { look: 'shop', low: 8, high: 11.5, gap: 0 }), 1)
// The school and its pitch
{
  patch(quad(79, -24, 131, 5), I.grass, 2)
  for (const [x0, z0, x1, z1] of [[81, -22, 129, -21.6], [81, 2.6, 129, 3], [81, -22, 81.4, 3], [128.6, -22, 129, 3], [104.8, -22, 105.2, 3]] as const) patch(quad(x0, z0, x1, z1), I.paper, 3)
  for (const [x, a] of [[81.5, E], [128.5, W]] as const) {
    prop('goal', x, -9.5, a)
    perches.push({ x, y: 2.5, z: -9.5, kind: 'sign' })
  }
  solid({ x: 105, z: -32.5, w: 44, d: 8, y1: 6.4, roof: 'gable', rh: 3.4, look: 'hall', wall: I.coral, top: I.plum, name: 'School' })
  solid({ x: 105, z: -32.5, w: 2.6, d: 2.6, y0: 8, y1: 11.5, roof: 'cone', rh: 3, look: 'plain', wall: I.paper, top: I.red })
  perches.push({ x: 105, y: 14.6, z: -32.5, kind: 'top' })
}
// Allotments
{
  terrace(3, 0, { high: 8 }, 'N')
  for (let i = 0; i < 12; i++) {
    const x = 84 + (i % 6) * 8.4, z = i < 6 ? -78 : -62
    patch(quad(x - 3.4, z - 6, x + 3.4, z + 6), I.bark, 3)
    for (let k = -2; k <= 2; k++) patch(quad(x - 3, z + k * 2.3 - .5, x + 3, z + k * 2.3 + .5), some([I.leaf, I.lawn, '#c0392b', '#a5c862']), 4)
    if (i % 3 === 0) solid({ x: x + 4.3, z: z + 4, w: 2.2, d: 2.2, y1: 2.1, roof: 'gable', rh: .8, look: 'wood', wall: some([I.teal, I.wood, I.coral]), top: I.ink })
  }
  prop('gnome', 92, -70, 1)
  prop('gnome', 117, -70, 2)
}
// Sea front: the hotel and its neighbours
{
  const inside = terrace(1, 2, { low: 9, high: 13, gap: 0, wide: [9, 12] }, 'NEW')
  gardens(inside, 2)
  solid({ x: -35, z: 61, w: 40, d: 11, y1: 17.6, roof: 'hip', rh: 4.6, look: 'hall', wall: '#f7f0df', top: I.red, name: 'Grand Crumb Hotel' })
  for (const x of [-52, -18]) {
    solid({ x, z: 61, w: 7, d: 12.4, y1: 20.5, look: 'hall', wall: '#f7f0df', top: I.paper })
    solid({ x, z: 61, w: 7.4, d: 7.4, y0: 20.5, y1: 20.8, roof: 'cone', rh: 6.5, look: 'plain', wall: I.paper, top: I.red })
    perches.push({ x, y: 27.4, z: 61, kind: 'top' })
  }
}
// The fish market
{
  for (const [x, top] of [[18, I.teal], [33, I.blue], [48, I.teal]] as const) solid({ x, z: 52, w: 26, d: 13.4, a: E, y1: 6, roof: 'hip', rh: 3.4, look: 'shed', wall: I.peach, top })
  row(61.5, 23.5, 53, N, { look: 'shop', low: 6, high: 9 })
}
// The building site, its crane and the brickworks east of it
export const CRANE = { x: 92, z: 50, h: 46, long: 34, back: 12 }
{
  patch(quad(79, 24, 131, 66), '#d9b98a', 2)
  for (let f = 0; f < 4; f++) solid({ x: 114, z: 44, w: 20, d: 15, y0: f * 3.6, y1: f * 3.6 + .5, look: 'stone', wall: '#c9c3b2', top: '#d8d2bf' })
  for (const [x, z] of [[105, 37.5], [123, 37.5], [105, 50.5], [123, 50.5], [114, 44]] as const) solid({ x, z, w: .8, d: .8, y1: 14.4, look: 'stone', wall: '#b9b3a2', top: '#d8d2bf' })
  solid({ x: CRANE.x, z: CRANE.z, w: 1.6, d: 1.6, y1: CRANE.h, look: 'stripes', wall: I.sun, top: I.sun, name: 'Crane' })
  solid({ x: CRANE.x + 2.2, z: CRANE.z, w: 2.2, d: 2, y0: CRANE.h - 2.6, y1: CRANE.h, look: 'glass', wall: I.red, top: I.red })
  perches.push({ x: CRANE.x, y: CRANE.h + 4.2, z: CRANE.z, kind: 'top', name: 'crane' })
  for (const [x, z] of [[84, 30], [86, 31.5], [127, 60], [84, 62]] as const) solid({ x, z, w: 3, d: 1.6, y1: roll(.9, 1.6), look: 'brick', wall: I.coral, top: I.coral })
  patch(quad(156, -4, 226, 52), '#d9b98a', 1)
  solid({ x: 184, z: 16, w: 34, d: 16, y1: 7, roof: 'gable', rh: 4.4, look: 'shed', wall: I.coral, top: I.plum })
  solid({ x: 208, z: 30, w: 4.6, d: 4.6, y1: 38, look: 'brick', wall: I.brick, top: I.ink, round: true, name: 'Brickworks chimney' })
  for (const a of [0, 1.6, 3.1, 4.7]) perches.push({ x: 208 + Math.cos(a) * 2, y: 38, z: 30 + Math.sin(a) * 2, kind: 'chimney' })
  patch(quad(140, 11, 158, 19), I.road, 3)
}
// The park: pond, bandstand, oak, paths and the long bench
export const BANDSTAND = { x: -112, z: -12 }
{
  patch(quad(-133, -98, -77, 8), I.grass, 2)
  patch(disc(POND.x, POND.z, POND.rx + 3.4, POND.rz + 3.2), '#dcc89c', 3)
  for (const [a, b, c, d] of [[-79, -47, -93, -44], [-133, -30, -77, -26.6], [-106.6, -43, -103, 8], [-133, -90, -77, -86.6]] as const) patch(quad(Math.min(a, c), b, Math.max(a, c), d), '#dcc89c', 3)
  solid({ x: BANDSTAND.x, z: BANDSTAND.z, w: 9, d: 9, y1: .9, look: 'stone', wall: I.paper, top: I.peach, round: true })
  for (let i = 0; i < 6; i++) solid({ x: BANDSTAND.x + Math.cos(i * Math.PI / 3) * 3.9, z: BANDSTAND.z + Math.sin(i * Math.PI / 3) * 3.9, w: .25, d: .25, y0: .9, y1: 4.2, look: 'plain', wall: I.paper, top: I.paper })
  solid({ x: BANDSTAND.x, z: BANDSTAND.z, w: 10.4, d: 10.4, y0: 4.2, y1: 4.5, roof: 'cone', rh: 3, look: 'plain', wall: I.red, top: I.red, round: true })
  perches.push({ x: BANDSTAND.x, y: 7.7, z: BANDSTAND.z, kind: 'top' })
  tree(-88, -12, 'oak', 1.15)
  for (const [x, z] of [[-129, -94], [-118, -95], [-98, -94], [-84, -93], [-130, -76], [-131, -48], [-82, -74], [-80, -58], [-129, -18], [-130, 2], [-96, 3], [-82, 2], [-120, -36], [-96, -33], [-84, -34]] as const) tree(x + roll(-1, 1), z + roll(-1, 1), roll() < .25 ? 'pine' : 'round')
  for (const [x, z, a] of [[-90.5, -62, W], [-112, -45, N], [-110, -25, 0], [-98, -25, 0], [-112, -79.5, 0]] as const) {
    prop('bench', x, z, a)
    perches.push({ x, y: ground(x, z) + 1, z, kind: 'bench' })
  }
  for (let i = 0; i < 26; i++) prop('flower', -112 + Math.cos(i * .242) * 7.2, -12 + Math.sin(i * .242) * 7.2, 0, { tone: some([I.red, I.sun, I.paper, I.coral]) })
  prop('swing', -124, -6, .3)
}

// The sea front: promenade, pier with the big wheel, harbour
export const WHEEL = { x: -34, y: 15.5, z: 186, r: 12.5, cabins: 10, /** Seconds for one turn */ round: 90 }
{
  patch(quad(-149.5, 79, 141.5, 90.8), I.pave, 2)
  solid({ x: -34, z: 137.5, w: 9, d: 93, y0: -.5, y1: 0, look: 'wood', wall: I.wood, top: '#c99b6c', name: 'Pier' })
  solid({ x: -34, z: 187, w: 26, d: 20, y0: -.5, y1: 0, look: 'wood', wall: I.wood, top: '#c99b6c' })
  for (let z = 112; z < 198; z += 9) for (const x of z > 176 ? [-46, -34, -22] : [-37.5, -30.5]) solid({ x, z, w: .7, d: .7, y0: SEA - 5, y1: -.5, look: 'wood', wall: I.bark, top: I.bark })
  solid({ x: -34, z: 152, w: 6, d: 8, y1: 4, roof: 'hip', rh: 2.6, look: 'stall', wall: I.sun, top: I.red })
  solid({ x: -43, z: 193, w: 4.4, d: 4.4, y1: 11, roof: 'cone', rh: 4, look: 'stripes', wall: I.red, top: I.sun, round: true, name: 'Helter skelter' })
  perches.push({ x: -43, y: 15.2, z: 193, kind: 'top' })
  for (const x of [-37.4, -30.6]) for (let z = 104; z < 176; z += 12) {
    prop('lamp', x, z)
    props.at(-1)!.y = 0
    perches.push({ x, y: 5.2, z, kind: 'lamp' })
  }
  // Two arms into the harbour
  solid({ x: 24, z: 132, w: 6, d: 56, y0: SEA - 5, y1: 0, look: 'stone', wall: I.rock, top: I.pave })
  solid({ x: 138, z: 140, w: 7, d: 72, y0: SEA - 5, y1: 0, look: 'stone', wall: I.rock, top: I.pave })
  solid({ x: 105, z: 173, w: 60, d: 6, y0: SEA - 5, y1: 0, look: 'stone', wall: I.rock, top: I.pave })
  for (const [x, z, tone] of [[74, 173, I.red], [24, 158, I.leaf]] as const) {
    solid({ x, z, w: 2, d: 2, y1: 5.5, roof: 'cone', rh: 1.2, look: 'plain', wall: tone, top: tone, round: true })
    perches.push({ x, y: 6.9, z, kind: 'top' })
  }
  for (let i = 0; i < 26; i++) {
    const x = roll(-142, -12), z = 92 + roll(0, 13)
    if (Math.abs(x + 34) > 7) prop(roll() < .5 ? 'towel' : 'deckchair', x, z, roll(-.5, .5), { tone: some([I.red, I.sun, '#2f7fd6', I.teal, I.coral]) })
    if (i % 2 && Math.abs(x + 34) > 9) prop('parasol', x + 1.6, z + .4, 0, { tone: some([I.red, I.sun, I.paper, I.teal]) })
  }
  for (const x of [-140, -128, -116, -104]) solid({ x, z: 86.5, w: 3.4, d: 3, y1: 2.5, roof: 'gable', rh: 1.3, look: 'stripes', wall: some([I.red, I.sun, I.teal, I.coral]), top: I.paper })
}
/** Boats at their mooring. They bob, but you can stand on them. */
export const MOORED: { x: number; z: number; a: number; tone: string; big?: boolean }[] = [
  { x: 36, z: 112, a: E, tone: I.red, big: true }, { x: 56, z: 110, a: E, tone: '#2f7fd6', big: true }, { x: 82, z: 113, a: .2, tone: I.sun }, { x: 97, z: 112, a: -.1, tone: I.teal }, { x: 112, z: 112, a: .15, tone: I.paper }, { x: 126, z: 128, a: W, tone: I.coral }, { x: 34, z: 140, a: 1.4, tone: I.teal }, { x: 90, z: 160, a: E, tone: I.red, big: true }
]
for (const { x, z, big } of MOORED) if (big) perches.push({ x: x + 1.2, y: SEA + 9.4, z, kind: 'top' })
// The lighthouse on its island
{
  const y = ground(ISLAND.x, ISLAND.z)
  solid({ x: ISLAND.x, z: ISLAND.z, w: 6.4, d: 6.4, y0: y - 1, y1: y + 25, look: 'stripes', wall: I.red, top: I.paper, round: true, name: 'Lighthouse' })
  solid({ x: ISLAND.x, z: ISLAND.z, w: 8, d: 8, y0: y + 25, y1: y + 25.6, look: 'plain', wall: I.ink, top: I.paper, round: true })
  solid({ x: ISLAND.x, z: ISLAND.z, w: 4, d: 4, y0: y + 25.6, y1: y + 29, roof: 'cone', rh: 2.6, look: 'glass', wall: I.sun, top: I.red, round: true })
  perches.push({ x: ISLAND.x, y: y + 31.9, z: ISLAND.z, kind: 'top', name: 'lighthouse' })
  const [x, z] = [ISLAND.x - 13, ISLAND.z + 4]
  solid({ x, z, w: 9, d: 7, a: .4, y0: ground(x, z) - 2, y1: ground(x, z) + 3.4, roof: 'gable', rh: 2.8, look: 'house', wall: I.paper, top: I.red })
  for (let i = 0; i < 7; i++) prop('rock', ISLAND.x + Math.cos(i * .9) * roll(36, 50), ISLAND.z + Math.sin(i * .9) * roll(34, 50), roll(0, 6), { s: roll(1.2, 3) })
  tree(ISLAND.x + 15, ISLAND.z - 8, 'pine', .8)
  tree(ISLAND.x + 12, ISLAND.z + 12, 'pine', .7)
}
// The windmill, with a farm at its foot
export const SAILS = { x: 230, z: -183.6, y: 0, r: 10.5 }
{
  const y = ground(230, -190)
  SAILS.y = y + 12.5
  solid({ x: 230, z: -190, w: 8.4, d: 8.4, y0: y - 1, y1: y + 12, roof: 'cone', rh: 4.6, look: 'plain', wall: I.paper, top: I.red, round: true, name: 'Windmill' })
  perches.push({ x: 230, y: y + 16.8, z: -190, kind: 'top' })
  for (const [x, z, a, w, top] of [[196, -112, .3, 16, I.red], [212, -98, .3 + E, 20, I.plum]] as const) solid({ x, z, a, w, d: 9, y0: ground(x, z) - 1.5, y1: ground(x, z) + 5, roof: 'gable', rh: 4, look: 'shed', wall: I.coral, top })
  for (let i = 0; i < 9; i++) prop('hay', 236 + (i % 3) * 9, -112 + Math.floor(i / 3) * 9, roll(0, 3))
}
// Sheep and trees in the fields, pines up the hill, rocks under the cliffs
for (let i = 0; i < 16; i++) prop('sheep', -190 + roll(-45, 45), -60 + roll(-50, 50), roll(0, 6))
for (let i = 0; i < 260; i++) {
  const a = roll(0, Math.PI * 2), far = roll(165, 390), x = Math.cos(a) * far, z = Math.sin(a) * far * .95 - 20
  if (z > coast(x) - 24 || Math.hypot(x - 230, z + 190) < 24 || (x > 150 && x < 232 && z > -12 && z < 60) || Math.hypot(x - 204, z + 105) < 24) continue
  const y = ground(x, z)
  if (y > 74) continue
  const forest = Math.sin(x * .021 + 1) * Math.cos(z * .024) + (y > 22 ? .5 : 0)
  if (roll() < forest * .8 + .25) tree(x, z, y > 26 || roll() < .2 ? 'pine' : 'round', roll(.8, 1.5))
}
for (let i = 0; i < 40; i++) {
  const x = -60 + roll(-100, 100), z = -250 + roll(-50, 90), y = ground(x, z)
  if (y > 24 && y < 72) tree(x, z, 'pine', roll(.8, 1.4))
}
for (let i = 0; i < 22; i++) {
  const x = -350 + i * 9.5, z = coast(x) + roll(3, 14)
  prop('rock', x, z, roll(0, 6), { s: roll(1.6, 4.4) })
  props.at(-1)!.y = SEA - .8
}
// Fields like a quilt
for (const [x, z, w, d, tone] of [[-250, -60, 70, 60, '#c9d27a'], [-210, -130, 60, 50, '#e6cf78'], [270, -60, 80, 60, '#c9d27a'], [190, -60, 60, 50, '#e6cf78'], [-270, -150, 50, 70, '#a9b95a'], [300, 10, 60, 60, '#e6cf78'], [110, -170, 70, 54, '#a9b95a'], [60, -230, 60, 60, '#c9d27a'], [150, -240, 70, 60, '#e6cf78']] as const) patch(quad(x - w / 2, z - d / 2, x + w / 2, z + d / 2), tone, 1)

// Lamp posts along the streets, and telephone wires along two of them
for (const z of [-105, 15, 75]) for (let x = -128; x < 140; x += 23.3) {
  if (XS.some(cross => Math.abs(cross - x) < 6)) continue
  const k = z + 5
  prop('lamp', x, k, 0)
  perches.push({ x, y: 5.2, z: k, kind: 'lamp' })
}
for (const x of [-70, 0, 70]) for (const z of [-90, -60, -30, 0, 30, 60]) {
  prop('lamp', x - 5, z, E)
  perches.push({ x: x - 5, y: 5.2, z, kind: 'lamp' })
}
function line(points: [number, number][]) {
  points.forEach(([x, z], i) => {
    prop('pole', x, z)
    const y = ground(x, z) + 7.6
    perches.push({ x, y: y + .7, z, kind: 'sign' })
    const next = points[i + 1]
    if (!next) return
    for (const side of [-.7, .7]) {
      const along = Math.atan2(next[1] - z, next[0] - x), dx = -Math.sin(along) * side, dz = Math.cos(along) * side
      wires.push({ from: [x + dx, y, z + dz], to: [next[0] + dx, ground(...next) + 7.6, next[1] + dz] })
    }
  })
}
line([[-63, -110], [-40, -110], [-17, -110], [7, -110], [30, -110], [53, -110], [77, -110], [100, -110], [123, -110], [145, -110], [170, -116], [196, -128], [216, -146]])
line([[145, -90], [145, -66], [145, -40], [145, -14], [145, 26], [145, 50], [145, 70]])
line([[-135, 82.5], [-110, 82.5], [-85, 82.5], [-60, 82.5]])
/** A point on a wire, 0 to 1. Wires hang. */
export const onWire = ({ from, to }: Wire, k: number): [number, number, number] => [mix(from[0], to[0], k), mix(from[1], to[1], k) - Math.sin(k * Math.PI) * .9, mix(from[2], to[2], k)]
for (const wire of wires) {
  const long = Math.hypot(wire.to[0] - wire.from[0], wire.to[2] - wire.from[2]), n = Math.floor(long / 1.5)
  for (let i = 1; i < n; i++) {
    const [x, y, z] = onWire(wire, i / n)
    perches.push({ x, y, z, kind: 'wire' })
  }
}
for (const [x, z] of [[-66, -36], [-6, 8], [66, -40], [74, 20], [-76, 20], [-24, 79], [44, 79], [136, 20], [-64, 20]] as const) prop('bin', x, z)
// The very top of the hill
perches.push({ x: HILL.x, y: ground(HILL.x, HILL.z) + 3.1, z: HILL.z, kind: 'top', name: 'hilltop' })
solid({ x: HILL.x, z: HILL.z, w: 1.6, d: 1.6, y0: ground(HILL.x, HILL.z) - 1, y1: ground(HILL.x, HILL.z) + 2, roof: 'cone', rh: 1, look: 'stone', wall: I.rock, top: I.rock, round: true })

// ---------------------------------------------------------------- finding your way in it

const CELL = 16, cells = new Map<number, { solids: Solid[]; perches: Perch[] }>()
const key = (i: number, k: number) => (i + 512) * 1024 + k + 512
const cell = (i: number, k: number) => {
  let it = cells.get(key(i, k))
  if (!it) cells.set(key(i, k), it = { solids: [], perches: [] })
  return it
}
for (const s of solids) {
  const far = Math.hypot(s.w, s.d) / 2 + 1
  for (let i = Math.floor((s.x - far) / CELL); i <= Math.floor((s.x + far) / CELL); i++) for (let k = Math.floor((s.z - far) / CELL); k <= Math.floor((s.z + far) / CELL); k++) cell(i, k).solids.push(s)
}
for (const p of perches) cell(Math.floor(p.x / CELL), Math.floor(p.z / CELL)).perches.push(p)
const NONE: Solid[] = []
export const solidsAt = (x: number, z: number) => cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)))?.solids ?? NONE
/** Every perch within `far` metres, at most a cell away */
export function perchesNear(x: number, z: number, far: number): Perch[] {
  const found: Perch[] = [], i0 = Math.floor((x - far) / CELL), i1 = Math.floor((x + far) / CELL), k0 = Math.floor((z - far) / CELL), k1 = Math.floor((z + far) / CELL)
  for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) for (const p of cells.get(key(i, k))?.perches ?? []) if (Math.hypot(p.x - x, p.z - z) < far) found.push(p)
  return found
}
/** This place as the solid itself sees it */
export const inside = (s: Solid, x: number, z: number): [number, number] => {
  const dx = x - s.x, dz = z - s.z, c = Math.cos(s.a), n = Math.sin(s.a)
  return [dx * c - dz * n, dx * n + dz * c]
}
/** How high its top is here, or nothing when you are beside it */
export function topOf(s: Solid, x: number, z: number, room = 0): number | undefined {
  const [i, k] = inside(s, x, z), w = s.w / 2 + room, d = s.d / 2 + room
  const r = s.round || s.roof === 'cone' ? Math.hypot(i, k) / w : 0
  if (s.round ? r > 1 : Math.abs(i) > w || Math.abs(k) > d) return
  if (s.roof === 'gable') return s.y1 + s.rh * (1 - Math.abs(k) / d)
  if (s.roof === 'hip') return s.y1 + s.rh * clamp(Math.min(1 - Math.abs(k) / d, (w - Math.abs(i)) / d))
  if (s.roof === 'cone') return s.y1 + s.rh * clamp(1 - r)
  return s.y1
}
export interface Floor { y: number; on?: Solid; wet?: boolean }
/** What you would land on from height `y`: the highest top that isn't above you */
export function floor(x: number, z: number, y = Infinity): Floor {
  const wet = water(x, z), own = ground(x, z)
  const best: Floor = wet !== undefined && wet > own ? { y: wet, wet: true } : { y: own }
  for (const s of solidsAt(x, z)) {
    const top = topOf(s, x, z)
    if (top !== undefined && top > best.y && top <= y + .5) {
      best.y = top
      best.on = s
      best.wet = undefined
    }
  }
  return best
}
/** Inside something? Then how deep, and which way is out. */
export function bump(x: number, y: number, z: number, r: number): { nx: number; nz: number; deep: number; s: Solid } | undefined {
  let worst: ReturnType<typeof bump>
  for (const s of solidsAt(x, z)) {
    if (y + r * .6 < s.y0) continue
    const top = topOf(s, x, z, r)
    // A little above the eaves is landing, not bumping
    if (top === undefined || y > top - .35) continue
    const [i, k] = inside(s, x, z)
    let deep: number, ni = 0, nk = 0
    if (s.round) {
      const far = Math.hypot(i, k) || 1
      deep = s.w / 2 + r - far
      ni = i / far
      nk = k / far
    } else {
      const di = s.w / 2 + r - Math.abs(i), dk = s.d / 2 + r - Math.abs(k)
      deep = Math.min(di, dk)
      if (di < dk) ni = Math.sign(i) || 1
      else nk = Math.sign(k) || 1
    }
    if (worst && worst.deep > deep) continue
    const c = Math.cos(s.a), n = Math.sin(s.a)
    worst = { nx: ni * c + nk * n, nz: -ni * n + nk * c, deep, s }
  }
  return worst
}
/** Is there something solid at this point? For the camera. */
export function solidAt(x: number, y: number, z: number, room = .25) {
  if (y < ground(x, z) + room) return true
  for (const s of solidsAt(x, z)) {
    if (y < s.y0 - room) continue
    const top = topOf(s, x, z, room)
    if (top !== undefined && y < top + room) return true
  }
  return false
}
