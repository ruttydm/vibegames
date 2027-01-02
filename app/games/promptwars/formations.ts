import { KINDS, type Arm } from './rules'

/** How one unit stands: its front in men (or horses, or guns), and how far apart they are. Everything else follows from that. */
export interface Shape { files: number; square: boolean; /** 1 is shoulder to shoulder, 3 is a loose screen */ gap: number }
export interface Body { kind: number; men: number; files: number; square: boolean; gap: number }

const MAN: Record<Arm, number> = { foot: 0.56, horse: 1.05, guns: 12, work: 0.8 }
const DEEP: Record<Arm, number> = { foot: 0.9, horse: 3.2, guns: 14, work: 1.2 }
export const ranksOf = ({ men, files, kind }: Body) => KINDS[kind]!.arm === 'guns' ? 1 : Math.max(1, Math.ceil(men / files))
/** Front and depth in metres */
export function sizeOf(u: Body): [front: number, depth: number] {
  const { arm } = KINDS[u.kind]!
  if (arm === 'guns') return [Math.max(1, u.files) * MAN.guns * u.gap, DEEP.guns * Math.ceil(gunsOf(u) / Math.max(1, u.files))]
  if (u.square) {
    const side = Math.max(12, u.men / 16 * MAN[arm] * u.gap + 8)
    return [side, side]
  }
  return [u.files * MAN[arm] * u.gap, Math.max(2, ranksOf(u) * DEEP[arm] * (0.6 + u.gap * 0.4))]
}
export const gunsOf = ({ men, kind }: { men: number; kind: number }) => Math.max(1, Math.round(men / KINDS[kind]!.men * (kind === 7 ? 10 : 8)))

/** How loose men stand, from 0 (shoulder to shoulder) to 1 (a screen). Every metre between them counts, for better and for worse. */
export const looseness = ({ gap }: { gap: number }) => Math.min(1, Math.max(0, (gap - 1.2) / 0.8))

/** The names are only shortcuts for numbers that an order can also give one by one. */
export const SHAPES = ['line', 'thin line', 'column', 'march', 'square', 'loose', 'deep'] as const
export type ShapeName = typeof SHAPES[number]
export function shapeOf(name: ShapeName, kind: number, men: number): Shape {
  const { arm } = KINDS[kind]!
  if (arm === 'guns') return { files: name === 'march' || name === 'column' ? 2 : gunsOf({ kind, men }), square: false, gap: name === 'loose' ? 1.8 : 1 }
  if (arm === 'horse') {
    const files = { 'line': men / 2, 'thin line': men, 'column': men / 6, 'march': 6, 'square': men / 2, 'loose': men / 2, 'deep': men / 4 }[name]
    return { files: Math.max(4, Math.round(files)), square: false, gap: name === 'loose' ? 2.5 : 1 }
  }
  const files = { 'line': men / 3, 'thin line': men / 2, 'column': Math.max(40, men / 9), 'march': 8, 'square': men / 3, 'loose': men / 2, 'deep': men / 6 }[name]
  return { files: Math.max(4, Math.round(files)), square: name === 'square', gap: name === 'loose' ? 2.4 : 1 }
}

/** Where each unit of a group goes, seen from the middle of the front: `x` to the right and `y` ahead, in metres. */
export interface Slot { x: number; y: number; face: number; shape?: ShapeName | Shape }
export const GROUPS = ['line', 'two lines', 'three lines', 'columns', 'column', 'mixed order', 'echelon left', 'echelon right', 'refused left', 'refused right', 'wedge', 'crescent', 'checkerboard', 'squares', 'grand battery', 'screen'] as const
export type GroupName = typeof GROUPS[number]
export const GROUP_ABOUT: Record<GroupName, string> = {
  'line': 'Everybody in one line; guns between, horse on the wings',
  'two lines': 'Two thirds in front in line, the rest behind in columns',
  'three lines': 'Line, supports, and a reserve',
  'columns': 'Battalion columns side by side: quick, ready to form anything',
  'column': 'One behind the other, for roads and bridges',
  'mixed order': 'Line, column, line, column: fire and shock together',
  'echelon left': 'The left strikes first, each next unit further back',
  'echelon right': 'The right strikes first, each next unit further back',
  'refused left': 'The left end is bent back, so nobody turns it',
  'refused right': 'The right end is bent back, so nobody turns it',
  'wedge': 'The middle in front, like an arrow',
  'crescent': 'The wings in front, to close around somebody',
  'checkerboard': 'Two lines with gaps, the back covers the gaps',
  'squares': 'Squares that cover each other, against horse',
  'grand battery': 'All guns in front side by side, the rest behind them',
  'screen': 'Light troops loose 150 m in front of a line'
}

export interface Spacing { gap?: number; depth?: number; shape?: ShapeName | Shape }
type Member = { kind: number; men: number }
const width = (m: Member, shape: ShapeName | Shape) => {
  const s = typeof shape === 'string' ? shapeOf(shape, m.kind, m.men) : shape
  return sizeOf({ ...m, ...s })[0]
}

/** Lay out a group. Guns go between the infantry and horse on the wings, unless the order says otherwise. */
export function arrange(name: GroupName, members: Member[], spacing: Spacing = {}): Slot[] {
  const gap = spacing.gap ?? 25, depth = spacing.depth ?? 160, out = members.map((): Slot => ({ x: 0, y: 0, face: 0 }))
  const all = members.map((_, i) => i), arm = (i: number) => KINDS[members[i]!.kind]!.arm
  const foot = all.filter(i => arm(i) === 'foot' || arm(i) === 'work'), guns = all.filter(i => arm(i) === 'guns'), horse = all.filter(i => arm(i) === 'horse')
  const row = (list: number[], y: number, shape: ShapeName | Shape | ((place: number) => ShapeName | Shape), space = gap) => {
    const shapes = list.map((_, i) => typeof shape === 'function' ? shape(i) : shape), wide = list.map((m, i) => width(members[m]!, shapes[i]!))
    let x = -(wide.reduce((a, b) => a + b, 0) + space * (list.length - 1)) / 2
    list.forEach((m, i) => {
      out[m] = { x: x + wide[i]! / 2, y, face: 0, shape: shapes[i] }
      x += wide[i]! + space
    })
    return -x + space
  }
  /** Horse left and right of a front that is this wide to each side */
  const wings = (half: number, y: number) => horse.forEach((m, i) => {
    const right = i % 2, wide = width(members[m]!, 'line')
    out[m] = { x: (right ? 1 : -1) * (Math.abs(half) + gap * 2 + wide / 2), y: y - Math.floor(i / 2) * 90, face: 0, shape: 'line' }
  })
  const between = (front: number[], batteries: number[]) => {
    const list = [...front]
    batteries.forEach((g, i) => list.splice(Math.round((i + 1) * (front.length + batteries.length) / (batteries.length + 1)), 0, g))
    return list
  }
  const use = spacing.shape
  if (name === 'column') {
    let y = 0
    for (const m of [...foot, ...guns, ...horse]) {
      const shape = use ?? 'march', s = typeof shape === 'string' ? shapeOf(shape, members[m]!.kind, members[m]!.men) : shape, long = sizeOf({ ...members[m]!, ...s })[1]
      out[m] = { x: 0, y: y - long / 2, face: 0, shape }
      y -= long + gap
    }
    return out
  }
  if (name === 'grand battery') {
    const half = row(guns, 0, 'line', 12)
    const reserve = row(foot, -depth, use ?? 'column')
    wings(Math.max(Math.abs(half), Math.abs(reserve)), -depth)
    return out
  }
  if (name === 'screen') {
    const light = foot.filter(i => members[i]!.kind === 1), rest = foot.filter(i => members[i]!.kind !== 1)
    row(light.length ? light : foot.slice(0, Math.ceil(foot.length / 3)), 150, 'loose', gap * 2)
    wings(row(between(light.length ? rest : foot.slice(Math.ceil(foot.length / 3)), guns), 0, use ?? 'line'), -60)
    return out
  }
  if (name === 'two lines' || name === 'three lines' || name === 'checkerboard') {
    const parts = name === 'three lines' ? [0.5, 0.3, 0.2] : name === 'checkerboard' ? [0.5, 0.5] : [0.65, 0.35]
    let from = 0, half = 0
    parts.forEach((part, line) => {
      const to = line === parts.length - 1 ? foot.length : from + Math.ceil(foot.length * part), list = foot.slice(from, to)
      from = to
      const space = name === 'checkerboard' ? gap + 110 : gap
      half = Math.max(half, Math.abs(row(line ? list : between(list, guns), -line * depth, use ?? (line ? 'column' : 'line'), space)))
      if (name === 'checkerboard' && line) for (const m of list) out[m]!.x += 70
    })
    wings(half, -depth / 2)
    return out
  }
  const shape = use ?? (name === 'columns' ? 'column' : name === 'squares' ? 'square' : 'line')
  const front = between(foot, guns), half = Math.abs(row(front, 0, name === 'mixed order' && !use ? i => i % 2 ? 'column' : 'line' : shape, name === 'squares' ? Math.max(gap, 90) : gap))
  const count = front.length, step = spacing.depth ?? 60
  front.forEach((m, i) => {
    const slot = out[m]!, across = count > 1 ? i / (count - 1) : 0.5, side = Math.abs(across - 0.5) * 2
    if (name === 'echelon left') slot.y = -i * step
    if (name === 'echelon right') slot.y = -(count - 1 - i) * step
    if (name === 'wedge') slot.y = -side * step * count / 2
    if (name === 'crescent') {
      slot.y = side * side * step * count / 3
      slot.face = (0.5 - across) * 50
    }
    if (name === 'squares') slot.y = -(i % 2) * Math.max(depth / 2, 90)
    const bent = name === 'refused left' ? Math.ceil(count / 3) - i : name === 'refused right' ? i - count + 1 + Math.ceil(count / 3) : 0
    if (bent > 0) {
      const wide = width(members[m]!, slot.shape!) + gap, hinge = name === 'refused left' ? slot.x + wide * bent : slot.x - wide * bent, sign = name === 'refused left' ? -1 : 1
      slot.x = hinge + sign * wide * bent * 0.68
      slot.y = -wide * (bent - 0.5) * 0.73
      slot.face = sign * 47
    }
  })
  wings(half, name.startsWith('echelon') ? -step * count / 2 : -40)
  return out
}
