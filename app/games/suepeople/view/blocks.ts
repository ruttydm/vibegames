/** Everything in this game is made of blocks. This is how they get on the screen, and what people and buildings are made of. */
import { BoxGeometry, CanvasTexture, Color, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, MeshLambertMaterial, MeshBasicMaterial, Quaternion, SRGBColorSpace, Vector3, type Material, type Object3D } from 'three'
import { TEAM } from './inks'

export { TEAM }
export const INK = '#14213d'
const SKIN = ['#f1c27d', '#8d5524', '#ffdbac', '#c68642', '#6b3f22'], HAIR = ['#2b1b12', '#5a3825', '#d9a441', '#1c1c22', '#b8482a', '#8a8f9c']
const SHIRT = ['#ffc233', '#f06ba8', '#7a5ae0', '#3b82f6', '#f4f1ea', '#e0483e', '#8bc34a']

/** The same picture every time, also for the small differences between blocks */
export function seeded(seed: number) {
  let at = seed * 7919 + 1
  return () => (at = at * 16807 % 2147483647) / 2147483647
}
const quaternion = new Quaternion(), euler = new Euler(), place = new Vector3(), size = new Vector3(), part = new Matrix4(), tint = new Color()
/** Where something stands, which way it looks, how big it is and how it leans */
export const stand = (out: Matrix4, x: number, y: number, z: number, turn = 0, scale = 1, forward = 0, aside = 0) =>
  out.compose(place.set(x, y, z), quaternion.setFromEuler(euler.set(forward, turn, aside, 'YXZ')), size.setScalar(scale))

let seams: CanvasTexture | undefined
/** A thin darker edge on every block, so you can count them */
function edges() {
  if (seams) return seams
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!
  canvas.width = canvas.height = 64
  pen.fillStyle = '#fff'
  pen.fillRect(0, 0, 64, 64)
  pen.strokeStyle = 'rgba(20,33,61,.2)'
  pen.lineWidth = 4
  pen.strokeRect(0, 0, 64, 64)
  seams = new CanvasTexture(canvas)
  seams.colorSpace = SRGBColorSpace
  seams.anisotropy = 4
  return seams
}
export const clay = (options: { opacity?: number; plain?: boolean } = {}) => new MeshLambertMaterial({ map: options.plain ? null : edges(), transparent: options.opacity !== undefined, opacity: options.opacity ?? 1, depthWrite: options.opacity === undefined })
export const shine = () => new MeshBasicMaterial()

/** Collects blocks that never move, and becomes one mesh. */
export class Pile {
  private spots: number[] = []
  private inks: number[] = []
  constructor(private random = seeded(3)) {}
  add(at: Matrix4 | undefined, x: number, y: number, z: number, wide: number, high: number, deep: number, ink: string | Color, uneven = 0.07) {
    part.makeScale(wide, high, deep).setPosition(x, y, z)
    if (at) part.premultiply(at)
    part.toArray(this.spots, this.spots.length)
    tint.set(ink).multiplyScalar(1 + (this.random() - 0.5) * uneven)
    this.inks.push(tint.r, tint.g, tint.b)
  }
  build(parent: Object3D, material: Material = clay(), shadow = true) {
    const count = this.inks.length / 3, mesh = new InstancedMesh(new BoxGeometry(), material, count)
    mesh.instanceMatrix.array.set(this.spots)
    mesh.setColorAt(0, tint)
    mesh.instanceColor!.array.set(this.inks)
    mesh.castShadow = mesh.receiveShadow = shadow
    mesh.frustumCulled = false
    parent.add(mesh)
    return mesh
  }
}

/** Blocks that move: fill it again every frame between `begin()` and `end()`. */
export class Flock {
  readonly mesh: InstancedMesh
  private count = 0
  constructor(parent: Object3D, private room: number, material: Material = clay(), shadow = true) {
    this.mesh = new InstancedMesh(new BoxGeometry(), material, room)
    this.mesh.setColorAt(0, tint)
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.castShadow = this.mesh.receiveShadow = shadow
    this.mesh.frustumCulled = false
    parent.add(this.mesh)
  }
  begin() {
    this.count = 0
  }
  add(at: Matrix4 | undefined, x: number, y: number, z: number, wide: number, high: number, deep: number, ink: string | Color) {
    if (this.count >= this.room) return
    part.makeScale(wide, high, deep).setPosition(x, y, z)
    if (at) part.premultiply(at)
    this.mesh.setMatrixAt(this.count, part)
    this.mesh.setColorAt(this.count++, tint.set(ink))
  }
  end() {
    this.mesh.count = this.count
    this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor!.needsUpdate = true
  }
}
interface Heap { add: Flock['add'] }

export interface Looks { shirt: string; skin: string; hair: string; legs: string; hat?: string; glasses?: boolean; tie?: string; wig?: boolean }
/** Somebody in the street. The same number is always the same person. */
export function somebody(number: number): Looks {
  const roll = seeded(number + 11)
  roll()
  const pick = (from: string[]) => from[Math.floor(roll() * from.length)]!
  return { shirt: pick(SHIRT), skin: pick(SKIN), hair: pick(HAIR), legs: pick(['#27324f', '#3a4a78', '#4a3b32']) }
}
export const worker = (team: number, number: number): Looks => ({ ...somebody(number * 31 + team * 7), shirt: TEAM[team]! })

const body = new Matrix4()
export interface Pose { /** Angle of the stride, for who walks */ step?: number; arms?: boolean; size?: number; forward?: number; aside?: number }
/** One person is about nine blocks, so a street full of them still moves smoothly. */
export function person(heap: Heap, x: number, y: number, z: number, turn: number, looks: Looks, { step, arms, size = 0.1, forward = 0, aside = 0 }: Pose = {}) {
  const at = stand(body, x, y, z, turn, size, forward, aside), swing = step === undefined ? 0 : Math.sin(step) * 1.1, { shirt, skin, hair } = looks
  heap.add(at, -0.75, 0.9 + Math.max(0, swing) * 0.3, swing, 1.1, 1.8, 1.2, looks.legs)
  heap.add(at, 0.75, 0.9 + Math.max(0, -swing) * 0.3, -swing, 1.1, 1.8, 1.2, looks.legs)
  heap.add(at, 0, 3.3, 0, 3, 3, 1.7, shirt)
  if (looks.tie) heap.add(at, 0, 3.7, 0.86, 0.7, 2, 0.12, looks.tie)
  for (const side of [-1, 1]) {
    if (arms) heap.add(at, side * 2, 5.5, 0, 0.9, 3.6, 1, shirt)
    else heap.add(at, side * 1.95, 2.9, side * swing, 0.9, 3.2, 1, shirt)
  }
  heap.add(at, 0, 6.1, 0, 3.2, 2.6, 2.8, skin)
  if (looks.glasses) heap.add(at, 0, 6.2, 1.43, 2.9, 0.75, 0.2, '#111')
  else for (const side of [-0.75, 0.75]) heap.add(at, side, 6.2, 1.42, 0.5, 0.75, 0.2, '#111')
  if (arms) heap.add(at, 0, 5.2, 1.42, 0.9, 0.5, 0.2, '#7a2f2a')
  heap.add(at, 0, 7.5, -0.25, 3.4, 1.3, 3.1, looks.wig ? '#f4f1ea' : hair)
  if (looks.wig) for (const side of [-1.9, 1.9]) heap.add(at, side, 5.6, 0.1, 1, 4, 2, '#f4f1ea')
  if (looks.hat) {
    heap.add(at, 0, 8.1, 0, 5, 0.5, 5, looks.hat)
    heap.add(at, 0, 9.1, 0, 3.2, 1.6, 3, looks.hat)
  }
}
/** A robot, which looks like a customer to a server and to nobody else */
export function robot(heap: Heap, x: number, y: number, z: number, turn: number, step: number, size = 0.1) {
  const at = stand(body, x, y, z, turn, size)
  for (const side of [-0.8, 0.8]) heap.add(at, side, 0.7, Math.sin(step) * side, 0.8, 1.4, 1, '#59627a')
  heap.add(at, 0, 3, 0, 3.4, 3.2, 2.4, '#9aa5bd')
  heap.add(at, 0, 6, 0, 3.6, 2.6, 2.8, '#c3ccdd')
  heap.add(at, 0, 6.1, 1.45, 2.8, 0.8, 0.1, '#ff2d1a')
  heap.add(at, 0, 7.9, 0, 0.3, 1.3, 0.3, '#59627a')
  heap.add(at, 0, 8.7, 0, 0.7, 0.7, 0.7, '#ff2d1a')
}

/** A building with windows, `wide` by `deep` by `high` blocks */
export function building(pile: Pile, x: number, z: number, wide: number, deep: number, high: number, wall: string, glass: string, roof: string) {
  const unit = 0.3
  for (let a = 0; a < wide; a++) for (let b = 0; b < deep; b++) for (let y = 0; y < high; y++) {
    if (a > 0 && a < wide - 1 && b > 0 && b < deep - 1 && y < high - 1) continue
    const front = b === deep - 1, side = a === 0 || a === wide - 1, window = y % 2 === 1 && y < high - 1 && (front ? a % 2 === 1 : side && b % 2 === 1)
    pile.add(undefined, x + (a - (wide - 1) / 2) * unit, 0.2 + (y + 0.5) * unit, z + (b - (deep - 1) / 2) * unit, unit, unit, unit, y === high - 1 ? roof : window ? glass : wall, window ? 0.25 : 0.05)
  }
}
export function tree(pile: Pile, x: number, z: number, scale = 1, y = 0.2) {
  pile.add(undefined, x, y + 0.25 * scale, z, 0.14 * scale, 0.5 * scale, 0.14 * scale, '#6e4a2c')
  for (let i = 0; i < 3; i++) pile.add(undefined, x, y + (0.6 + i * 0.25) * scale, z, (0.75 - i * 0.2) * scale, 0.27 * scale, (0.75 - i * 0.2) * scale, i % 2 ? '#3f9a4d' : '#4fb35c')
}
export function house(pile: Pile, x: number, z: number, wall: string, roof: string) {
  building(pile, x, z, 4, 3, 3, wall, '#ffe08a', roof)
  for (let i = 0; i < 3; i++) pile.add(undefined, x, 1.1 + i * 0.17, z, 1.4 - i * 0.1, 0.18, 1.1 - i * 0.34, roof)
  pile.add(undefined, x + 0.4, 1.45, z, 0.17, 0.5, 0.17, '#9a5a44')
}
export function cloud(pile: Pile, x: number, y: number, z: number, scale: number) {
  const at = stand(new Matrix4(), x, y, z, 0, scale), puffs = [[-3.4, 0, 2.2], [0, 0.8, 3.4], [3.2, 0.1, 2.4], [5.6, -0.5, 1.4]] as const
  const full = (a: number, b: number, c: number) => puffs.some(([px, py, r]) => Math.hypot(a - px, (b - py) * 1.15, c) < r)
  for (let a = -6; a < 8; a++) for (let b = -1; b < 5; b++) for (let c = -3; c < 4; c++) {
    if (full(a, b, c) && !(full(a + 1, b, c) && full(a - 1, b, c) && full(a, b + 1, c) && full(a, b - 1, c) && full(a, b, c + 1) && full(a, b, c - 1))) pile.add(at, a, b, c, 1, 1, 1, '#fff', 0.03)
  }
}
