/** A company is a rocket, the one of Founder Mode: it gets taller with every feature, and bugs are holes in it. */
import { Color, type Matrix4 } from 'three'
import { seeded, type Pile } from './blocks'

const R = 10.5, HULL = 10, TOP = 33, BOTTOM = -20, NOSE = 1.02
interface Block { x: number; y: number; z: number; ink: 'team' | 'dark' | 'white' | 'shade' | 'steel'; shade: number }
const wide = (y: number) => y < -1.72 ? 0.6 : y < -1.18 ? 0.86 + 0.14 * (y + 1.72) / 0.54 : y < NOSE ? 1 : Math.max(0, 1 - ((y - NOSE) / 2.18) ** 2) ** 0.72
const fin = (out: number, y: number) => out < 1 && y < -0.42 - 0.95 * out ** 0.8 && y > -2.18 - 0.34 * out

let design: { blocks: Block[]; height: number } | undefined
function draw() {
  if (design) return design
  const all = new Map<string, Omit<Block, 'shade'>>(), key = (x: number, y: number, z: number) => `${x},${y},${z}`
  const put = (x: number, y: number, z: number, ink: Block['ink']) => void all.set(key(x, y, z), { x, y, z, ink })
  for (let y = BOTTOM; y <= TOP; y++) {
    const up = y / R, width = wide(up) * R - 0.5, power = up < -1.72 ? 2.3 : 10 * 0.23 ** Math.min(1, Math.max(0, (up - NOSE) / 1.5)), most = Math.ceil(width)
    if (width < 0) continue
    for (let x = -most; x <= most; x++) for (let z = -most; z <= most; z++) {
      if (Math.abs(x) ** power + Math.abs(z) ** power > (width + 0.28) ** power) continue
      const tooth = ((Math.abs(x) >= Math.abs(z) ? z : x) % 4 + 4) % 4 < 2
      put(x, y, z, y <= -18 ? 'steel' : up < -1.12 || up > NOSE ? 'team' : up > NOSE - 0.2 ? tooth ? 'team' : 'dark' : up < -1 ? 'shade' : 'white')
    }
  }
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) for (let step = 1; step <= R * 1.05; step++) for (let y = Math.round(-2.6 * R); y < 0; y++) {
    const up = y / R
    if (!fin((step - 0.5) / R * (dz ? 1.45 : 1), up) || (dz && up > -1.02)) continue
    for (let along = -1; along <= 1; along++) put(dx * (HULL + step) + dz * along, y, dz * (HULL + step) + dx * along, !fin((step + 0.6) / R, up) || Math.abs(up + 1.75) < 0.12 ? 'dark' : 'team')
  }
  for (let i = 1; i <= 3; i++) put(0, TOP + i, 0, i === 3 ? 'white' : 'steel')
  const has = (x: number, y: number, z: number) => all.has(key(x, y, z)), random = seeded(11)
  const seen = [...all.values()].filter(({ x, y, z }) => !(has(x + 1, y, z) && has(x - 1, y, z) && has(x, y + 1, z) && has(x, y - 1, z) && has(x, y, z + 1) && has(x, y, z - 1)))
  const low = Math.min(...seen.map(({ y }) => y))
  design = { blocks: seen.map(block => ({ ...block, y: block.y - low, shade: 1 + (random() - 0.5) * 0.09 })), height: TOP + 4 - low }
  return design
}
/** Blocks of this size make a rocket of about six units high */
const SIZE = 0.1
export const ROCKET_HEIGHT = () => draw().height * SIZE

/** Put the part of a rocket between two heights (0 to 1) on a pile. `ghost` gets what is still to be built. */
export function rocket(pile: Pile, at: Matrix4, team: string, { from = 0, to = 1, holes = 0, ghost }: { from?: number; to?: number; holes?: number; ghost?: Pile } = {}) {
  const { blocks, height } = draw(), random = seeded(holes + 5), base = new Color(team), inks = { team: base, dark: base.clone().multiplyScalar(0.42), white: new Color('#faf1ee'), shade: new Color('#e8dbd6'), steel: new Color('#4b3a34') }, ink = new Color()
  const wounds = Array.from({ length: holes }, () => ({ side: Math.floor(random() * 2), a: (random() - 0.5) * 15, y: 16 + random() * 20 }))
  for (const { x, y, z, ink: name, shade } of blocks) {
    const up = y / height + (to < 1 ? (shade - 1) * 0.5 : 0)
    if (up < from) continue
    if (up >= to) {
      if ((x + y + z) % 2 === 0) ghost?.add(at, x * SIZE, y * SIZE, z * SIZE, SIZE * 0.9, SIZE * 0.9, SIZE * 0.9, '#9fc4ff', 0)
      continue
    }
    const hurt = wounds.some(({ side, a, y: high }) => (side ? x > 8 : z > 8) && Math.hypot((side ? z : x) - a, y - high) < 2.2), deep = hurt ? 0.9 : 1
    pile.add(at, x * SIZE * (hurt && Math.abs(x) > 8 ? deep : 1), y * SIZE, z * SIZE * (hurt && Math.abs(z) > 8 ? deep : 1), SIZE, SIZE, SIZE, hurt ? shade > 1 ? '#ff3b1f' : '#2a1410' : ink.copy(inks[name]).multiplyScalar(shade), 0)
  }
}
