import * as THREE from 'three'

/**
 * Everybody and everything that stands on the field, built from simple solids. Sizes are in metres, feet on the ground, looking along +z. Every figure comes twice: with all
 * its buttons for when you look close, and with a tenth of the corners for the thousands further away.
 */
export type Vec = [x: number, y: number, z: number]
/** Which ink a part takes: its own, or one of the unit: coat, facings, trousers, the hide of a horse */
export const COAT = 1, FACING = 2, LEGS = 3, HIDE = 4
/** When a part shows: always, musket on the shoulder, aiming, loading, fighting on horseback, or with the horses in front of the gun */
export const UP = 1, AIM = 2, LOAD = 3, DRAWN = 4, TOWED = 5
export interface Part {
  g: THREE.BufferGeometry
  ink: string
  tint?: number
  when?: number
  /** Swings from this point: how far, and the height and depth of the joint. Cloth in the wind has 9. */
  swing?: Vec
  /** Steel and brass */
  metal?: boolean
}

const up = new THREE.Vector3(0, 1, 0)
export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
/** A round stick from one place to another */
export function stick(a: Vec, b: Vec, ra: number, rb = ra, sides = 6, closed = false) {
  const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from), long = way.length()
  return new THREE.CylinderGeometry(rb, ra, long, sides, 1, !closed).translate(0, long / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way.normalize())).translate(...a)
}
const strap = (a: Vec, b: Vec, wide: number, thick: number) => {
  const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from), long = way.length()
  return new THREE.BoxGeometry(wide, long, thick).translate(0, long / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way.normalize())).translate(...a)
}
export const ball = (x: number, y: number, z: number, rx: number, ry = rx, rz = rx, sides = 8, rings = 6) => new THREE.SphereGeometry(1, sides, rings).scale(rx, ry, rz).translate(x, y, z)
/** Turned on a lathe: radius and height from bottom to top */
const turned = (line: [number, number][], sides: number, deep = 1, x = 0, y = 0, z = 0) => new THREE.LatheGeometry(line.map(([r, h]) => new THREE.Vector2(Math.max(0.0001, r), h)), sides).scale(1, 1, deep).translate(x, y, z)

const SKIN = '#d9a27c', HAIR = '#3b2a1d', BLACK = '#1b1a1e', LEATHER = '#5d3f27', WOOD = '#6a4529', STEEL = '#aeb4bd', BRASS = '#c8a045', BELT = '#ece6d6', DARK = '#1f1713'

export type Hat = 'shako' | 'bear' | 'lancer' | 'helmet'
function head(hat: Hat, lift: number, fine: boolean): Part[] {
  const y = lift, n = fine ? 9 : 5
  const face: Part[] = fine
    ? [{ g: ball(0, 1.63 + y, 0.005, 0.088, 0.118, 0.1, 7, 5), ink: SKIN }, { g: ball(0, 1.655 + y, -0.028, 0.096, 0.105, 0.09, 7, 4), ink: HAIR }, { g: ball(0, 1.615 + y, 0.105, 0.016, 0.024, 0.02, 3, 2), ink: SKIN }, ...[-1, 1].map((s): Part => ({ g: box(0.02, 0.1, 0.05, s * 0.088, 1.61 + y, 0.035), ink: HAIR }))]
    : [{ g: box(0.18, 0.22, 0.19, 0, 1.63 + y), ink: SKIN }]
  if (hat === 'bear') return [...face, { g: turned([[0.1, 1.68], [0.135, 1.76], [0.15, 1.9], [0.13, 2.03], [0.05, 2.1], [0, 2.11]], n, 1.08, 0, y), ink: '#211a18' }, ...fine ? [{ g: stick([-0.12, 1.8 + y, 0.03], [-0.15, 2.16 + y, 0.02], 0.022, 0.034, 5, true), ink: '#b3261e' }, { g: box(0.1, 0.09, 0.02, 0, 1.79 + y, 0.145), ink: BRASS, metal: true }] : []]
  if (hat === 'lancer') return [...face, { g: turned([[0.1, 1.68], [0.095, 1.8], [0.08, 1.86]], n, 1, 0, y), ink: BLACK }, { g: new THREE.CylinderGeometry(0.17, 0.09, 0.14, 4).rotateY(0.3).translate(0, 1.91 + y, 0), ink: '#fff', tint: FACING }, ...fine ? [{ g: stick([-0.1, 1.95 + y, 0.06], [-0.12, 2.25 + y, 0.05], 0.02, 0.04, 5, true), ink: BELT }, { g: box(0.16, 0.015, 0.1, 0, 1.7 + y, 0.12), ink: BLACK }] : []]
  if (hat === 'helmet') return [...face, { g: turned([[0.11, 1.66], [0.115, 1.74], [0.09, 1.82], [0, 1.85]], n, 1.12, 0, y), ink: STEEL, metal: true }, { g: box(0.035, 0.13, 0.28, 0, 1.88 + y, -0.03), ink: fine ? BRASS : DARK, metal: fine }, { g: stick([0, 1.9 + y, -0.12], [0, 1.5 + y, -0.2], 0.05, 0.025, 5, true), ink: DARK }, ...fine ? [{ g: box(0.17, 0.015, 0.09, 0, 1.7 + y, 0.13), ink: BRASS, metal: true }, { g: stick([-0.11, 1.78 + y, 0], [-0.13, 2.1 + y, 0], 0.02, 0.032, 5, true), ink: '#b3261e' }] : []]
  return [...face, { g: turned(fine ? [[0.105, 1.69], [0.108, 1.72], [0.1, 1.76], [0.125, 1.95], [0.118, 1.965], [0, 1.96]] : [[0.1, 1.69], [0.125, 1.96], [0, 1.96]], n, 1, 0, y), ink: BLACK },
    ...fine ? [{ g: box(0.085, 0.095, 0.02, 0, 1.83 + y, 0.108), ink: BRASS, metal: true }, { g: box(0.17, 0.014, 0.1, 0, 1.7 + y, 0.13), ink: BLACK }, { g: stick([0, 1.93 + y, 0.105], [0, 2.13 + y, 0.095], 0.022, 0.036, 5, true), ink: '#fff', tint: FACING }, { g: turned([[0.121, 1.915], [0.129, 1.945]], n, 1, 0, y), ink: BELT }, { g: strap([-0.1, 1.9 + y, 0.065], [0.1, 1.9 + y, 0.065], 0.02, 0.1).translate(0, -0.03, 0.02), ink: BELT }] : [{ g: box(0.06, 0.09, 0.06, 0, 2.01 + y, 0.08), ink: '#fff', tint: FACING }]]
}
/** From the belt to the collar. `plate` is the steel of a cuirassier. */
function body(lift: number, fine: boolean, plate = false, guard = false): Part[] {
  const y = lift, n = fine ? 10 : 5, line: [number, number][] = [[0.155, 0.82], [0.165, 0.93], [0.15, 1.08], [0.18, 1.3], [0.17, 1.4], [0.11, 1.48], [0.06, 1.52]]
  const torso: Part[] = [{ g: turned(fine ? line : [line[0]!, line[3]!, line[6]!], n, 0.74, 0, y), ink: '#fff', tint: COAT }]
  if (plate) torso.push({ g: turned([[0.17, 1.0], [0.19, 1.28], [0.18, 1.4], [0.1, 1.47]], n, 0.82, 0, y), ink: '#c9ced6', metal: true })
  if (!fine) return plate ? torso : [...torso, { g: box(0.06, 0.52, 0.03, -0.01, 1.17 + y, 0.13).rotateZ(0), ink: BELT }]
  return [...torso,
    { g: turned([[0.068, 1.49], [0.078, 1.56]], 8, 1, 0, y), ink: '#fff', tint: FACING },
    ...[-1, 1].map((s): Part => ({ g: guard ? ball(s * 0.2, 1.445 + y, 0, 0.065, 0.035, 0.07, 6, 4) : box(0.1, 0.02, 0.09, s * 0.175, 1.46 + y, 0), ink: guard ? '#b3261e' : '#fff', tint: guard ? 0 : FACING })),
    ...plate ? [] : [
      { g: box(0.17, 0.36, 0.02, 0, 1.24 + y, 0.128), ink: '#fff', tint: FACING },
      { g: strap([-0.15, 1.43 + y, 0.1], [0.13, 0.92 + y, 0.135], 0.045, 0.02), ink: BELT }, { g: strap([0.15, 1.43 + y, 0.1], [-0.13, 0.92 + y, 0.135], 0.045, 0.02), ink: BELT },
      { g: box(0.035, 0.035, 0.03, 0, 1.18 + y, 0.147), ink: BRASS, metal: true }
    ],
    { g: turned([[0.17, 0.86], [0.172, 0.91]], 10, 0.76, 0, y), ink: BELT }]
}
const sleeve = (points: [Vec, Vec, Vec], when: number | undefined, fine: boolean, swing?: Vec): Part[] => {
  const [a, b, c] = points, n = fine ? 5 : 3, cuff: Vec = [b[0] + (c[0] - b[0]) * 0.72, b[1] + (c[1] - b[1]) * 0.72, b[2] + (c[2] - b[2]) * 0.72]
  return fine
    ? [{ g: stick(a, b, 0.06, 0.05, n), ink: '#fff', tint: COAT, when, swing }, { g: ball(...b, 0.053, 0.053, 0.053, 4, 3), ink: '#fff', tint: COAT, when, swing }, { g: stick(b, cuff, 0.05, 0.042, n), ink: '#fff', tint: COAT, when, swing }, { g: stick(cuff, c, 0.052, 0.046, n), ink: '#fff', tint: FACING, when, swing }, { g: ball(...c, 0.046, 0.046, 0.046, 4, 3), ink: SKIN, when, swing }]
    : [{ g: stick(a, c, 0.06, 0.045, n), ink: '#fff', tint: COAT, when, swing }]
}
/** Stock, barrel and bayonet */
const musket = (a: Vec, b: Vec, when: number, fine: boolean, swing?: Vec): Part[] => {
  const at = (t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  return fine
    ? [{ g: stick(a, at(0.3), 0.036, 0.024, 5, true), ink: WOOD, when, swing }, { g: stick(at(0.3), at(0.9), 0.022, 0.018, 5), ink: WOOD, when, swing }, { g: stick(at(0.3), at(1), 0.015, 0.013, 5).translate(0, 0.012, 0.012), ink: STEEL, when, swing, metal: true }, { g: stick(at(1), at(1.28), 0.011, 0.002, 4), ink: '#d5dae2', when, swing, metal: true }]
    : [{ g: stick(a, at(0.95), 0.03, 0.022, 3), ink: WOOD, when, swing }, { g: stick(at(0.95), at(1.27), 0.014, 0.006, 3), ink: '#d5dae2', when, swing }]
}

/** Legs that walk, and the tails of the coat */
function walks(fine: boolean, gaiters: string): Part[] {
  const hip = 0.88, parts: Part[] = []
  for (const s of [-1, 1]) {
    const swing: Vec = [s, hip, 0]
    if (fine) {
      parts.push({ g: stick([s * 0.085, hip, 0], [s * 0.09, 0.47, 0.01], 0.088, 0.064, 7), ink: '#fff', tint: LEGS, swing }, { g: stick([s * 0.09, 0.48, 0.01], [s * 0.09, 0.07, -0.01], 0.064, 0.046, 7), ink: gaiters, swing }, { g: box(0.088, 0.075, 0.25, s * 0.09, 0.038, 0.045), ink: BLACK, swing })
      // The tails of the coat, turned back
      parts.push({ g: box(0.13, 0.36, 0.03).rotateX(0.16).translate(s * 0.07, 0.69, -0.125), ink: '#fff', tint: COAT, swing: [s * 0.25, hip, 0] }, { g: box(0.05, 0.3, 0.012).rotateX(0.16).translate(s * 0.03, 0.68, -0.146), ink: '#fff', tint: FACING, swing: [s * 0.25, hip, 0] })
    } else parts.push({ g: stick([s * 0.09, hip, 0], [s * 0.09, 0.42, 0.01], 0.085, 0.06, 4), ink: '#fff', tint: LEGS, swing }, { g: stick([s * 0.09, 0.42, 0.01], [s * 0.09, 0, 0.02], 0.06, 0.055, 4), ink: gaiters, swing })
  }
  return parts
}

/** A soldier on foot. The crew of a gun has no musket. */
export function soldier(hat: Hat, fine: boolean, crew = false): Part[] {
  const parts: Part[] = [...head(hat, 0, fine), ...body(0, fine, false, hat === 'bear')]
  parts.push(...walks(fine, crew || hat === 'bear' ? '#26252b' : '#2a2a30'))
  if (crew) {
    parts.push(...sleeve([[-0.2, 1.42, 0], [-0.25, 1.15, 0.02], [-0.22, 0.9, 0.1]], UP, fine, [0.8, 1.42, 0]), ...sleeve([[0.2, 1.42, 0], [0.25, 1.15, 0.02], [0.22, 0.9, 0.1]], UP, fine, [-0.8, 1.42, 0]))
    // At the gun: some swab and ram, the others bring and point.
    parts.push(...sleeve([[-0.2, 1.42, 0], [-0.24, 1.22, 0.16], [-0.06, 1.2, 0.36]], LOAD, fine), ...sleeve([[0.2, 1.42, 0], [0.26, 1.22, 0.12], [0.1, 1.12, 0.3]], LOAD, fine), { g: stick([0.25, 1.0, -0.5], [-0.15, 1.28, 1.15], 0.018, 0.018, fine ? 5 : 3), ink: WOOD, when: LOAD }, { g: stick([-0.15, 1.28, 1.15], [-0.21, 1.32, 1.38], 0.06, 0.06, fine ? 7 : 4, true), ink: '#cfc4ad', when: LOAD })
    parts.push(...sleeve([[-0.2, 1.42, 0], [-0.25, 1.15, 0.02], [-0.2, 0.92, 0.12]], AIM, fine), ...sleeve([[0.2, 1.42, 0], [0.27, 1.28, 0.2], [0.2, 1.4, 0.48]], AIM, fine))
    return parts
  }
  if (fine) parts.push({ g: box(0.3, 0.27, 0.13, 0, 1.26, -0.2), ink: '#6f4c2f' }, { g: box(0.305, 0.13, 0.137, 0, 1.335, -0.2), ink: '#8b6541' }, { g: stick([-0.2, 1.45, -0.19], [0.2, 1.45, -0.19], 0.066, 0.066, 7, true), ink: '#8f887a' }, ...[-1, 1].map((s): Part => ({ g: box(0.02, 0.4, 0.15, s * 0.095, 1.325, -0.197), ink: '#cdbf9d' })), { g: box(0.21, 0.13, 0.08, 0.09, 0.84, -0.17), ink: BLACK }, { g: stick([-0.19, 0.98, -0.04], [-0.23, 0.45, -0.18], 0.018, 0.012, 4), ink: BLACK }, { g: ball(-0.2, 0.86, -0.07, 0.075, 0.09, 0.04, 6, 4), ink: '#b7ab90' })
  else parts.push({ g: box(0.3, 0.36, 0.14, 0, 1.3, -0.2), ink: '#7a5534' })
  // On the shoulder
  parts.push(...sleeve([[-0.2, 1.42, 0], [-0.26, 1.16, 0.0], [-0.17, 0.98, 0.17]], UP, fine), ...sleeve([[0.2, 1.42, 0], [0.25, 1.15, -0.01], [0.22, 0.88, 0.05]], UP, fine, [-0.7, 1.42, 0]), ...musket([-0.17, 0.93, 0.19], [-0.2, 2.2, -0.16], UP, fine))
  // Aiming
  parts.push(...sleeve([[0.2, 1.42, 0], [0.33, 1.3, 0.07], [0.12, 1.43, 0.16]], AIM, fine), ...sleeve([[-0.2, 1.42, 0], [-0.13, 1.28, 0.28], [0.04, 1.44, 0.55]], AIM, fine), ...musket([0.12, 1.43, 0.0], [0.04, 1.49, 1.2], AIM, fine))
  // Loading
  parts.push(...sleeve([[-0.2, 1.42, 0], [-0.24, 1.18, 0.14], [-0.05, 1.22, 0.3]], LOAD, fine), ...sleeve([[0.2, 1.42, 0], [0.3, 1.5, 0.16], [0.02, 1.78, 0.28]], LOAD, fine), ...musket([-0.06, 0.42, 0.34], [-0.03, 1.62, 0.28], LOAD, fine))
  return parts
}

function horse(fine: boolean, z0 = 0, x0 = 0, when?: number): Part[] {
  const n = fine ? 9 : 5, parts: Part[] = [], hide = (g: THREE.BufferGeometry, swing?: Vec) => parts.push({ g, ink: '#fff', tint: HIDE, swing, when }), dark = (g: THREE.BufferGeometry, swing?: Vec) => parts.push({ g, ink: DARK, swing, when })
  if (fine) {
    hide(ball(0, 1.17, -0.02, 0.27, 0.31, 0.74, n, 7))
    hide(ball(0, 1.2, 0.5, 0.25, 0.33, 0.32, n, 6))
    hide(ball(0, 1.24, -0.52, 0.28, 0.32, 0.38, n, 6))
    hide(ball(0, 1.5, 0.78, 0.13, 0.34, 0.22, 7, 5))
  } else hide(ball(0, 1.18, -0.02, 0.28, 0.33, 0.9, n, 4))
  hide(stick([0, 1.28, 0.62], [0, 1.92, 1.02], 0.21, 0.105, n))
  hide(stick([0, 1.95, 0.96], [0, 1.6, 1.4], 0.12, 0.066, n, true))
  if (fine) {
    hide(ball(0, 1.92, 1.02, 0.1, 0.115, 0.13, 7, 5))
    dark(ball(0, 1.6, 1.41, 0.06, 0.062, 0.05, 6, 4))
    for (const s of [-1, 1]) hide(new THREE.ConeGeometry(0.035, 0.14, 4).translate(s * 0.06, 2.07, 0.95))
    dark(strap([0, 1.42, 0.5], [0, 2.05, 0.9], 0.05, 0.16))
    dark(ball(0, 2.02, 1.06, 0.04, 0.05, 0.09, 5, 4))
    parts.push({ g: strap([-0.1, 1.72, 1.24], [0.1, 1.72, 1.24], 0.02, 0.15), ink: LEATHER, when })
  }
  dark(stick([0, 1.42, -0.84], [0, 1.15, -1.02], 0.05, 0.09, fine ? 6 : 3), [0.12, 1.4, -0.84])
  dark(stick([0, 1.15, -1.02], [0, 0.55, -1.04], 0.09, 0.03, fine ? 6 : 3), [0.12, 1.4, -0.84])
  for (const s of [-1, 1]) {
    const front: Vec = [s * 1.25, 1.05, 0.52], back: Vec = [-s * 1.25, 1.1, -0.55], x = s * 0.15
    hide(stick([x, 1.1, 0.54], [x, 0.58, 0.55], 0.12, 0.062, fine ? 6 : 4), front)
    dark(stick([x, 0.58, 0.55], [x, 0.04, 0.55], 0.055, 0.046, fine ? 6 : 3), front)
    hide(stick([x, 1.18, -0.58], [x, 0.62, -0.7], 0.16, 0.062, fine ? 6 : 4), back)
    dark(stick([x, 0.62, -0.7], [x, 0.04, -0.62], 0.058, 0.046, fine ? 6 : 3), back)
    if (fine) for (const [z, swing] of [[0.57, front], [-0.6, back]] as const) parts.push({ g: new THREE.CylinderGeometry(0.055, 0.075, 0.09, 7).translate(x, 0.045, z), ink: BLACK, swing, when })
  }
  for (const { g } of parts) g.translate(x0, 0, z0)
  for (const p of parts) if (p.swing && z0) p.swing = [p.swing[0], p.swing[1], p.swing[2] + z0]
  return parts
}
/** Somebody on a horse, with a sabre or a lance */
export function rider(hat: Hat, fine: boolean, lance = false): Part[] {
  const y = 0.6, parts: Part[] = [...horse(fine), ...head(hat, y, fine), ...body(y, fine, hat === 'helmet')]
  parts.push({ g: box(0.58, 0.3, 0.62, 0, 1.33, -0.12), ink: '#fff', tint: FACING }, { g: stick([-0.27, 1.58, -0.46], [0.27, 1.58, -0.46], 0.085, 0.085, fine ? 7 : 4, true), ink: '#fff', tint: COAT })
  if (fine) parts.push({ g: box(0.6, 0.03, 0.64, 0, 1.19, -0.12), ink: BELT }, { g: box(0.3, 0.1, 0.5, 0, 1.5, -0.05), ink: LEATHER })
  for (const s of [-1, 1]) {
    parts.push({ g: stick([s * 0.1, 1.5, -0.02], [s * 0.34, 1.26, 0.26], 0.095, 0.07, fine ? 7 : 4), ink: '#fff', tint: LEGS }, { g: stick([s * 0.34, 1.27, 0.26], [s * 0.35, 0.78, 0.1], 0.07, 0.052, fine ? 7 : 4), ink: BLACK })
    if (fine) parts.push({ g: box(0.085, 0.07, 0.25, s * 0.35, 0.75, 0.16), ink: BLACK })
  }
  const shoulder = 1.42 + y
  parts.push(...sleeve([[-0.2, shoulder, 0], [-0.27, shoulder - 0.26, 0.1], [-0.06, shoulder - 0.3, 0.36]], undefined, fine))
  if (fine) for (const s of [-1, 1]) parts.push({ g: stick([-0.06, shoulder - 0.3, 0.36], [s * 0.08, 1.66, 1.3], 0.009, 0.009, 3), ink: LEATHER })
  if (lance) {
    const pennon = (a: Vec, when: number, level: boolean): Part[] => [-1, 1].map((s): Part => ({ g: level ? box(0.015, 0.11, 0.55).translate(a[0], a[1] - 0.06 * s, a[2] - 0.3) : box(0.015, 0.12, 0.5).translate(a[0], a[1] + 0.065 * s, a[2] - 0.27), ink: s > 0 ? '#b3261e' : BELT, when }))
    parts.push(...sleeve([[0.2, shoulder, 0], [0.3, shoulder - 0.25, 0.02], [0.3, shoulder - 0.25, 0.26]], UP, fine), { g: stick([0.3, 0.85, 0.2], [0.3, 3.55, 0.28], 0.02, 0.016, fine ? 5 : 3), ink: WOOD, when: UP }, { g: stick([0.3, 3.55, 0.28], [0.3, 3.8, 0.29], 0.025, 0.003, 4), ink: STEEL, when: UP, metal: true }, ...pennon([0.3, 3.35, 0.27], UP, false))
    parts.push(...sleeve([[0.2, shoulder, 0], [0.33, shoulder - 0.2, -0.1], [0.3, shoulder - 0.26, 0.16]], DRAWN, fine), { g: stick([0.3, 1.78, -0.75], [0.26, 1.66, 2.3], 0.02, 0.016, fine ? 5 : 3), ink: WOOD, when: DRAWN }, { g: stick([0.26, 1.66, 2.3], [0.26, 1.65, 2.55], 0.025, 0.003, 4), ink: STEEL, when: DRAWN, metal: true }, ...pennon([0.26, 1.66, 2.15], DRAWN, true))
  } else {
    parts.push(...sleeve([[0.2, shoulder, 0], [0.29, shoulder - 0.25, 0.02], [0.25, shoulder - 0.28, 0.28]], UP, fine), { g: stick([0.25, shoulder - 0.28, 0.28], [0.24, shoulder + 0.5, 0.05], 0.016, 0.008, fine ? 4 : 3), ink: '#dfe4ea', when: UP, metal: true })
    parts.push(...sleeve([[0.2, shoulder, 0], [0.32, shoulder + 0.08, 0.2], [0.27, shoulder + 0.2, 0.46]], DRAWN, fine), { g: stick([0.27, shoulder + 0.2, 0.46], [0.18, shoulder + 0.5, 1.2], 0.018, 0.008, fine ? 4 : 3), ink: '#dfe4ea', when: DRAWN, metal: true })
  }
  return parts
}

const wheel = (x: number, y: number, z: number, r: number, fine: boolean, ink: string, when?: number): Part[] => {
  const spokes = fine ? 10 : 5
  return [
    { g: new THREE.TorusGeometry(r, r * 0.07, fine ? 5 : 3, fine ? 18 : 9).rotateY(Math.PI / 2).translate(x, y, z), ink, when },
    ...Array.from({ length: spokes }, (_, i): Part => ({ g: stick([x, y, z], [x, y + Math.cos(i / spokes * 6.283) * r, z + Math.sin(i / spokes * 6.283) * r], r * 0.06, r * 0.045, fine ? 4 : 3), ink, when })),
    { g: stick([x - 0.09, y, z], [x + 0.09, y, z], r * 0.15, r * 0.13, 7, true), ink: '#35302a', when }
  ]
}
/** A field gun with its muzzle along +z. With the horses in front of it the trail hangs on the limber. */
export function cannon(fine: boolean): Part[] {
  const n = fine ? 12 : 6, green = '#4f5f45', barrel = new THREE.LatheGeometry(([[0, -0.85], [0.05, -0.83], [0.06, -0.77], [0.12, -0.72], [0.155, -0.68], [0.15, -0.2], [0.13, -0.16], [0.125, 0.3], [0.108, 0.34], [0.095, 0.98], [0.125, 1.05], [0.115, 1.1], [0.07, 1.1], [0.06, 0.9]] as [number, number][]).map(([r, h]) => new THREE.Vector2(Math.max(0.0001, r), h)), n).rotateX(Math.PI / 2 - 0.05).translate(0, 1.02, 0.15)
  const parts: Part[] = [{ g: barrel, ink: '#b98f45', metal: true }]
  for (const s of [-1, 1]) {
    parts.push({ g: strap([s * 0.17, 0.98, 0.42], [s * 0.11, 0.16, -1.9], 0.085, 0.24), ink: green }, ...wheel(s * 0.62, 0.72, 0.1, 0.7, fine, green))
    if (fine) parts.push({ g: box(0.2, 0.22, 0.34, s * 0.4, 1.0, 0.05), ink: green }, { g: box(0.21, 0.03, 0.36, s * 0.4, 1.12, 0.05), ink: '#35302a' })
  }
  parts.push({ g: stick([-0.62, 0.72, 0.1], [0.62, 0.72, 0.1], 0.06, 0.06, 6), ink: '#35302a' }, { g: box(0.24, 0.1, 0.5, 0, 0.2, -1.75), ink: green })
  // The limber and its horses
  parts.push({ g: box(0.9, 0.42, 0.55, 0, 1.0, -2.25), ink: green, when: TOWED }, { g: stick([0, 0.66, -2.2], [0, 0.95, -5.6], 0.05, 0.04, 5), ink: WOOD, when: TOWED }, ...wheel(-0.6, 0.62, -2.25, 0.58, false, green, TOWED), ...wheel(0.6, 0.62, -2.25, 0.58, false, green, TOWED))
  for (const z of [-4, -6.9]) {
    for (const x of [-0.42, 0.42]) {
      // They look the other way: the muzzle points back.
      for (const p of horse(false, 0, 0, TOWED)) {
        p.g.rotateY(Math.PI).translate(x, 0, z)
        if (p.swing) p.swing = [-p.swing[0], p.swing[1], z - p.swing[2]]
        parts.push(p)
      }
    }
  }
  return parts
}

/** A flag on its pole, in the wind */
export function colours(team: number): Part[] {
  const w = 1.5, h = 1.35, y = 3.35, parts: Part[] = [{ g: stick([0, 0.4, 0], [0, 3.55, 0], 0.03, 0.022, 6), ink: WOOD }, { g: team % 2 ? stick([0, 3.55, 0], [0, 3.8, 0], 0.045, 0.004, 5) : ball(0, 3.62, 0, 0.06, 0.09, 0.06, 6, 5), ink: BRASS, metal: true }]
  const cloth = (a: number, b: number, top: number, low: number, ink: string, off = 0) => {
    for (const s of [-1, 1]) {
      const g = new THREE.PlaneGeometry(b - a, top - low, Math.max(1, Math.round((b - a) * 7)), Math.max(1, Math.round((top - low) * 3))).rotateY(s * Math.PI / 2).translate(s * (0.006 + off), y + (top + low) / 2, -(a + b) / 2)
      parts.push({ g, ink, swing: [9, y, 0] })
    }
  }
  if (team === 0) ['#2b4590', '#efe9dc', '#b3261e'].forEach((ink, i) => cloth(i * w / 3, (i + 1) * w / 3, 0.1, 0.1 - h, ink))
  else if (team === 1) {
    cloth(0, w, 0.1, 0.1 - h, '#22356f')
    cloth(0, w, 0.1 - h / 2 + 0.2, 0.1 - h / 2 - 0.2, '#efe9dc', 0.008)
    cloth(w / 2 - 0.2, w / 2 + 0.2, 0.1, 0.1 - h, '#efe9dc', 0.008)
    cloth(0, w, 0.1 - h / 2 + 0.11, 0.1 - h / 2 - 0.11, '#b3201c', 0.016)
    cloth(w / 2 - 0.11, w / 2 + 0.11, 0.1, 0.1 - h, '#b3201c', 0.016)
  } else if (team === 2) for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) cloth(i * w / 5, (i + 1) * w / 5, 0.1 - k * h / 4, 0.1 - (k + 1) * h / 4, (i + k) % 2 ? '#efe9dc' : '#4e8fca')
  else ['#b3261e', '#efe9dc', '#2b4590'].forEach((ink, i) => cloth(0, w, 0.1 - i * h / 3, 0.1 - (i + 1) * h / 3, ink))
  return parts
}
/** Logs, flames and a kettle */
export const campfire = (): Part[] => [
  ...[0, 1.05, 2.1].map((a): Part => ({ g: stick([Math.cos(a) * 0.45, 0.06, Math.sin(a) * 0.45], [-Math.cos(a) * 0.45, 0.14, -Math.sin(a) * 0.45], 0.07, 0.06, 4), ink: '#3b2a1e' })),
  { g: new THREE.ConeGeometry(0.24, 0.72, 5).translate(0, 0.42, 0), ink: '#ff7a1c' }, { g: new THREE.ConeGeometry(0.13, 0.5, 4).translate(0.05, 0.36, 0.12), ink: '#ffd45a' },
  ...[-1, 1].map((s): Part => ({ g: stick([s * 0.75, 0, 0], [s * 0.7, 1.15, 0], 0.025, 0.02, 3), ink: WOOD })), { g: stick([-0.8, 1.1, 0], [0.8, 1.1, 0], 0.02, 0.02, 3), ink: WOOD }, { g: ball(0, 0.84, 0, 0.17, 0.16, 0.17, 6, 4), ink: BLACK }
]
/** A white tent, its seams and the open flap */
export const canvasTent = (): Part[] => [
  { g: new THREE.ConeGeometry(1.95, 2.3, 8, 1, true).translate(0, 1.5, 0), ink: '#e6dfcb' }, { g: new THREE.CylinderGeometry(1.95, 2.02, 0.42, 8, 1, true).translate(0, 0.2, 0), ink: '#d8cfb6' },
  { g: new THREE.ConeGeometry(0.42, 1.5, 3, 1, true).scale(1, 1, 0.5).translate(0, 0.75, 1.62), ink: '#4b4234' }, { g: stick([0, 2.5, 0], [0, 2.95, 0], 0.04, 0.03, 5, true), ink: WOOD }
]
/** An officer on foot: a hat across his head, a sash, and a sword that points at the enemy. He carries no pack. */
export function officer(fine: boolean): Part[] {
  const n = fine ? 5 : 3, parts: Part[] = [...head('shako', 0, fine).filter((_, i) => i < (fine ? 5 : 1)), ...body(0, fine), ...walks(fine, BLACK)]
  parts.push({ g: turned([[0.1, 1.69], [0.085, 1.8], [0, 1.83]], fine ? 8 : 5), ink: BLACK }, ...[-1, 1].map((s): Part => ({ g: box(0.25, 0.17, 0.035).rotateZ(s * -0.35).rotateX(s * 0.1).translate(s * 0.1, 1.79, 0), ink: BLACK })), { g: stick([0.05, 1.84, 0.03], [0.07, 2.04, 0.03], 0.025, 0.038, n, true), ink: '#fff', tint: FACING })
  parts.push({ g: turned([[0.182, 0.9], [0.175, 1.0]], fine ? 9 : 5, 0.8), ink: '#b3261e' }, ...[-1, 1].map((s): Part => ({ g: ball(s * 0.2, 1.445, 0, 0.07, 0.035, 0.075, 5, 3), ink: BRASS, metal: true })))
  // At rest the blade lies against the shoulder; in a fight it points.
  parts.push(...sleeve([[-0.2, 1.42, 0], [-0.25, 1.15, 0.0], [-0.21, 0.9, 0.06]], undefined, fine, [0.6, 1.42, 0]))
  parts.push(...sleeve([[0.2, 1.42, 0], [0.26, 1.15, 0.02], [0.22, 1.08, 0.28]], UP, fine), { g: stick([0.22, 1.06, 0.29], [0.22, 1.9, 0.08], 0.02, 0.01, n), ink: '#dfe4ea', when: UP, metal: true })
  parts.push(...sleeve([[0.2, 1.42, 0], [0.28, 1.58, 0.2], [0.23, 1.78, 0.42]], DRAWN, fine), { g: stick([0.23, 1.78, 0.42], [0.16, 2.3, 1.1], 0.02, 0.01, n), ink: '#dfe4ea', when: DRAWN, metal: true })
  return parts
}
/** A drummer, in the coat of the unit turned inside out as they wore it, with a brass drum at his knee */
export function drummer(fine: boolean): Part[] {
  const parts: Part[] = [...head('shako', 0, fine), ...body(0, fine).map((p): Part => p.tint === COAT ? { ...p, tint: FACING } : p.tint === FACING ? { ...p, tint: COAT } : p), ...walks(fine, '#2a2a30')], drum = (y: number, h: number, r: number) => new THREE.CylinderGeometry(r, r, h, fine ? 10 : 6, 1).translate(0, y, 0).rotateX(0.3).translate(-0.06, 0.8, 0.3)
  parts.push({ g: drum(0, 0.3, 0.185), ink: BRASS, metal: true }, { g: drum(0.155, 0.05, 0.2), ink: '#b3261e' }, { g: drum(-0.155, 0.05, 0.2), ink: '#b3261e' }, { g: drum(0.184, 0.01, 0.18), ink: '#efe9dc' })
  for (const s of [-1, 1]) parts.push(...sleeve([[s * 0.2, 1.42, 0], [s * 0.27, 1.17, 0.06], [s * 0.15, 1.12, 0.3]], undefined, fine, [s * 0.16, 1.17, 0.06]), { g: stick([s * 0.15, 1.12, 0.3], [s * 0.02 - 0.06, 1.05, 0.5], 0.013, 0.013, 3), ink: WOOD, swing: [s * 0.3, 1.17, 0.06] })
  return parts
}
/** Somebody who fell, with the head along +z and the feet where the shader stands them up: on the back with the arms thrown wide, or on the face under the pack. The hat rolls on. */
export function dead(back: boolean): Part[] {
  const grey = '#a8a294', boot = '#26252b', coat = (a: Vec, b: Vec, ra: number, rb: number): Part => ({ g: stick(a, b, ra, rb, 5), ink: '#fff', tint: COAT }), hand = (x: number, y: number, z: number): Part => ({ g: ball(x, y, z, 0.05, 0.04, 0.055, 4, 3), ink: SKIN })
  const both: Part[] = [{ g: ball(0, 0.14, 0.78, 0.2, 0.13, 0.38, 7, 5), ink: '#fff', tint: COAT }, { g: turned([[0.105, 0], [0.13, 0.26], [0, 0.26]], 7).rotateX(1.35).translate(back ? 0.2 : -0.24, 0.13, back ? 1.42 : 1.46), ink: BLACK }]
  if (back) return [...both,
    { g: ball(0.03, 0.13, 1.27, 0.092, 0.1, 0.12, 6, 4), ink: SKIN }, { g: ball(0.03, 0.09, 1.31, 0.098, 0.085, 0.12, 5, 3), ink: HAIR },
    { g: box(0.17, 0.03, 0.36, 0, 0.255, 0.86), ink: BELT }, { g: strap([-0.15, 0.24, 1.02], [0.14, 0.24, 0.55], 0.05, 0.03), ink: BELT },
    { g: stick([-0.09, 0.13, 0.5], [-0.2, 0.09, -0.02], 0.09, 0.06, 5), ink: grey }, { g: stick([-0.2, 0.09, -0.02], [-0.25, 0.08, -0.4], 0.06, 0.05, 5, true), ink: boot },
    // One knee is still up.
    { g: stick([0.09, 0.14, 0.5], [0.2, 0.4, 0.14], 0.09, 0.065, 5), ink: grey }, { g: stick([0.2, 0.4, 0.14], [0.17, 0.05, -0.16], 0.065, 0.05, 5, true), ink: boot },
    coat([-0.17, 0.14, 1.0], [-0.58, 0.06, 1.2], 0.058, 0.045), hand(-0.63, 0.05, 1.22), coat([0.17, 0.14, 1.0], [0.55, 0.06, 0.74], 0.058, 0.045), hand(0.6, 0.05, 0.71),
    { g: stick([0.72, 0.05, 0.1], [0.5, 0.05, 1.3], 0.03, 0.018, 4), ink: WOOD }, { g: stick([0.5, 0.05, 1.3], [0.44, 0.05, 1.66], 0.014, 0.004, 3), ink: STEEL }]
  return [...both,
    { g: ball(-0.02, 0.12, 1.25, 0.096, 0.1, 0.12, 6, 4), ink: HAIR },
    { g: box(0.3, 0.13, 0.28, 0, 0.29, 0.84), ink: '#7a5534' }, { g: stick([-0.19, 0.29, 1.03], [0.19, 0.29, 1.03], 0.062, 0.062, 6, true), ink: '#a39b88' },
    { g: stick([-0.09, 0.12, 0.5], [-0.15, 0.09, 0.02], 0.09, 0.06, 5), ink: grey }, { g: stick([-0.15, 0.09, 0.02], [-0.12, 0.07, -0.4], 0.06, 0.05, 5, true), ink: boot },
    { g: stick([0.09, 0.12, 0.5], [0.33, 0.1, 0.16], 0.09, 0.06, 5), ink: grey }, { g: stick([0.33, 0.1, 0.16], [0.24, 0.07, -0.24], 0.06, 0.05, 5, true), ink: boot },
    coat([-0.17, 0.12, 1.02], [-0.36, 0.06, 1.44], 0.058, 0.045), hand(-0.38, 0.05, 1.5), coat([0.17, 0.12, 1.0], [0.44, 0.06, 0.86], 0.058, 0.045), hand(0.42, 0.05, 1.08),
    { g: stick([-0.62, 0.05, 0.5], [-0.3, 0.05, 1.66], 0.03, 0.018, 4), ink: WOOD }, { g: stick([-0.3, 0.05, 1.66], [-0.21, 0.05, 2.0], 0.014, 0.004, 3), ink: STEEL }]
}
/** A horse on its side, the saddle still on. The hooves are where the shader stands it up. */
export function deadHorse(): Part[] {
  return [...horse(false), { g: box(0.6, 0.28, 0.6, 0, 1.34, -0.12), ink: '#6e2a24' }, { g: box(0.32, 0.12, 0.46, 0, 1.52, -0.06), ink: LEATHER }].map(({ g, ink, tint }: Part) => ({ g: g.rotateZ(1.45).translate(0.85, 0.26, 0), ink, tint }))
}

/** One lump of geometry with everything the shader must know about its corners */
export function merge(parts: Part[], scale = 1, many = false) {
  const position: number[] = [], normal: number[] = [], colour: number[] = [], kind: number[] = [], swing: number[] = [], index: number[] = [], c = new THREE.Color()
  for (const { g, ink, tint = 0, when = 0, swing: [sway, sy, sz] = [0, 0, 0], metal } of parts) {
    const p = g.attributes.position!.array, n = g.attributes.normal!.array, first = position.length / 3
    for (let i = 0; i < (g.index?.count ?? p.length / 3); i++) index.push(first + (g.index ? g.index.array[i]! : i))
    c.set(ink)
    for (let i = 0; i < p.length; i += 3) {
      position.push(p[i]! * scale, p[i + 1]! * scale, p[i + 2]! * scale)
      normal.push(n[i]!, n[i + 1]!, n[i + 2]!)
      colour.push(c.r, c.g, c.b)
      kind.push(tint, when, metal ? 1 : 0)
      swing.push(sway, sy * scale, sz * scale)
    }
  }
  const out = many ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry()
  for (const [name, list] of [['position', position], ['normal', normal], ['color', colour], ['aPart', kind], ['aSwing', swing]] as const) out.setAttribute(name, new THREE.Float32BufferAttribute(list, 3))
  out.setIndex(index)
  return out
}

/** What each army wears: coat, facings and trousers. Line, light, guard and horse. */
type Dress = [coat: string, facing: string, legs: string]
const DRESS: Dress[][] = [
  [['#2a438f', '#b5302a', '#e4ddcb'], ['#2a438f', '#c9a63c', '#2f4683'], ['#1d2f6e', '#c03a30', '#e9e3d3'], ['#2f4a2f', '#b5302a', '#d8d0ba'], ['#2c4590', '#b5302a', '#7c2a25'], ['#26397c', '#b5302a', '#ddd6c4'], ['#263a75', '#b5302a', '#2b3b6c']],
  [['#b92a22', '#e2c878', '#8c8f94'], ['#2f5138', '#1c1f1d', '#35563d'], ['#b3201c', '#25397c', '#e4ddcb'], ['#2b3a6b', '#d9d2bf', '#8c8f94'], ['#2b3a6b', '#c03a30', '#8c8f94'], ['#b3201c', '#25397c', '#9a9da2'], ['#2a3f78', '#b5302a', '#8c8f94']],
  [['#5d92c9', '#b5302a', '#e4ddcb'], ['#3f6b45', '#b5302a', '#6a8f6d'], ['#4f86c0', '#e9e3d3', '#e4ddcb'], ['#3f6b45', '#b5302a', '#d8d0ba'], ['#5d92c9', '#b5302a', '#e4ddcb'], ['#e0d9c6', '#4e8fca', '#d8d0ba'], ['#2f3e63', '#b5302a', '#3a4a70']],
  [['#c96a2b', '#efe9dc', '#7f868f'], ['#3f5f45', '#d98a35', '#6b7378'], ['#b85a22', '#efe9dc', '#e4ddcb'], ['#33508a', '#d98a35', '#7f868f'], ['#c96a2b', '#33508a', '#7f868f'], ['#33508a', '#d98a35', '#d8d0ba'], ['#33508a', '#d98a35', '#7f868f']]
]
/** By the number of the kind in KINDS: line, light, guard, hussars, lancers, cuirassiers, and everybody at the guns */
export const dressOf = (team: number, kind: number) => DRESS[team % 4]![Math.min(6, kind)]!.map((ink) => {
  // Wool that has seen weather
  const c = new THREE.Color(ink), { h, s, l } = c.getHSL({ h: 0, s: 0, l: 0 })
  return c.setHSL(h, s * 0.84, l * 0.84)
}) as [THREE.Color, THREE.Color, THREE.Color]
