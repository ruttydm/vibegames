import * as THREE from 'three'
import { ball, box, stick, type Part, type Vec } from './figures'
import { CELL, STREET, WOOD, type Land } from './land'

/** What stands on the land and never walks: trees, houses, walls, bridges and field works. In units of the scene. */

export const random = (seed: number) => {
  let s = seed | 0
  return () => {
    s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0
    return (s >>> 0) / 2 ** 32
  }
}

/** A crown: dark lumps inside, and bunches of leaves around them. From afar only fewer and larger bunches. */
export function tree(kind: 'oak' | 'poplar' | 'bush', fine: boolean): THREE.BufferGeometry {
  const rnd = random(kind.length * 31), poplar = kind === 'poplar'
  const lumps: [number, number, number, number][] = kind === 'oak'
    ? [[0, 5.6, 0, 2.5], [1.8, 4.6, 0.7, 1.8], [-1.6, 4.8, 1.1, 1.8], [0.2, 4.4, -1.8, 1.8], [-0.5, 7.2, -0.3, 1.7]]
    : poplar ? [[0, 3.8, 0, 1.12], [0.04, 5.9, 0.04, 1.19], [-0.02, 7.95, -0.06, 0.98], [0.04, 9.55, 0, 0.64]]
      : [[0, 0.9, 0, 1], [0.95, 0.7, 0.3, 0.75], [-0.75, 0.7, -0.4, 0.8]]
  const low = new THREE.Color(poplar ? '#455639' : '#414e2e'), top = new THREE.Color(poplar ? '#929e6b' : '#898e53'), bark = new THREE.Color(poplar ? '#756652' : '#634d38')
  const position: number[] = [], normal: number[] = [], colour: number[] = [], leaf: number[] = [], c = new THREE.Color(), high = Math.max(...lumps.map(l => l[1] + l[3])), middle = new THREE.Vector3(0, high * 0.55, 0), at = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), corner = new THREE.Vector3()
  for (const [x, y, z, r] of lumps) {
    // The cards hide most of the core. Save the rounder shape for the top of a close crown.
    const g = fine && y + r === high ? new THREE.IcosahedronGeometry(r * 0.8, 0) : new THREE.OctahedronGeometry(r * 0.92), p = g.attributes.position!
    for (let i = 0; i < p.count; i++) {
      at.fromBufferAttribute(p, i)
      n.copy(at).normalize()
      position.push(x + at.x, y + at.y * (poplar ? 1.6 : 0.9), z + at.z)
      normal.push(n.x, n.y, n.z)
      c.copy(low).lerp(top, 0.18 * y / high).multiplyScalar(0.76 + n.y * 0.16)
      colour.push(c.r, c.g, c.b)
      leaf.push(0, 0, -1)
    }
    const many = Math.round((fine ? 9 : 4) * r * (kind === 'bush' ? 1.5 : poplar ? 2 : 1)) + 3
    for (let i = 0; i < many; i++) {
      // Spread evenly over the lump
      const up = 1 - (i + 0.5) / many * 1.75, around = i * 2.4 + rnd(), flat = Math.sqrt(Math.max(0, 1 - up * up)), size = (fine ? 0.62 : 0.85) * r ** 0.7 * (0.8 + rnd() * 0.5), luck = rnd()
      n.set(Math.cos(around) * flat, up, Math.sin(around) * flat)
      at.set(x + n.x * r * 0.9, y + n.y * r * (poplar ? 1.55 : 0.85), z + n.z * r * 0.9)
      // The card looks mostly outward, and is lit as part of the round crown.
      a.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(n).normalize()
      b.copy(n).add(corner.set(rnd() - 0.5, rnd() + 0.3, rnd() - 0.5).multiplyScalar(0.9)).normalize().cross(a).normalize()
      a.crossVectors(b, n).normalize()
      corner.copy(at).sub(middle)
      if (poplar) corner.y *= 0.22
      n.multiplyScalar(0.55).addScaledVector(corner.normalize(), 0.6).add(corner.set(0, 0.35, 0)).normalize()
      c.copy(low).lerp(top, Math.max(0, Math.min(1, at.y / high * 0.6 + n.y * 0.35 + (luck - 0.5) * 0.3)))
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) {
        corner.copy(at).addScaledVector(a, u * size).addScaledVector(b, v * size)
        position.push(corner.x, Math.max(0.05, corner.y), corner.z)
        normal.push(n.x, n.y, n.z)
        colour.push(c.r, c.g, c.b)
        leaf.push(u, v, luck)
      }
    }
  }
  if (kind !== 'bush') {
    const limbs = [stick([0, -0.28, 0], [0, poplar ? 4.3 : 4.8, 0], poplar ? 0.25 : 0.41, poplar ? 0.1 : 0.16, 5)]
    if (fine) {
      if (poplar) limbs.push(stick([0, 1.85, 0], [0.65, 3.6, 0.3], 0.1, 0.035, 3), stick([0, 2.15, 0], [-0.56, 3.8, -0.22], 0.09, 0.03, 3))
      else limbs.push(stick([0, 2.4, 0], [1.6, 4.4, 0.6], 0.16, 0.08, 4), stick([0, 2.7, 0], [-1.4, 4.6, 0.9], 0.15, 0.08, 4))
    }
    for (const limb of limbs) {
      const g = limb.toNonIndexed()
      position.push(...g.attributes.position!.array)
      normal.push(...g.attributes.normal!.array)
      for (let i = 0; i < g.attributes.position!.count; i++) {
        at.fromBufferAttribute(g.attributes.position!, i)
        c.copy(bark).multiplyScalar(at.y < 0 ? 0.52 : 1.05)
        colour.push(c.r, c.g, c.b)
        leaf.push(at.x, at.z, -2)
      }
    }
  }
  const out = new THREE.BufferGeometry()
  for (const [name, list] of [['position', position], ['normal', normal], ['color', colour], ['aLeaf', leaf]] as const) out.setAttribute(name, new THREE.Float32BufferAttribute(list, 3))
  return out
}

const PLASTER = ['#c9bea4', '#bfae8a', '#cfc8b6', '#b09b76'], TILES = ['#7d4534', '#6f3d30', '#87533f'], THATCH = '#83734f', SLATE = '#525a68', BEAM = '#54402e', GLASS = '#2b3138', STONE = '#a39a86'
// Merged scenery uses negative tints for surface finishes. Positive tints belong to uniforms and horses.
export const FINISH = { plaster: -1, tile: -2, stone: -3, timber: -4, thatch: -5, deck: -6, glass: -7 } as const
/** A house with its long side along x. `y` is how high it stands. */
function house(x: number, y: number, z: number, w: number, d: number, h: number, turn: number, rnd: () => number, style: 'farm' | 'town' | 'barn' | 'hall' = 'farm'): Part[] {
  const parts: Part[] = [], wall = style === 'barn' ? '#8a6a48' : PLASTER[Math.floor(rnd() * 4)]!, roof = style === 'hall' ? SLATE : style === 'barn' || rnd() < 0.25 ? THATCH : TILES[Math.floor(rnd() * 3)]!, rise = d * (roof === THATCH ? 0.62 : 0.5)
  const put = (g: THREE.BufferGeometry, ink: string, tint = 0) => {
    g.rotateY(turn).translate(x, y, z)
    const part: Part = { g, ink, tint }
    if (tint === FINISH.glass) {
      // Reuse the joint attribute for the centre of the glazing bars.
      g.computeBoundingBox()
      part.swing = g.boundingBox!.getCenter(new THREE.Vector3()).toArray()
    }
    parts.push(part)
  }
  put(box(w, h + 3, d, 0, h / 2 - 1.5), wall, style === 'barn' ? FINISH.timber : FINISH.plaster)
  put(box(w + 0.12, 0.7, d + 0.12, 0, 0.2), STONE, FINISH.stone)
  // The roof: two slabs that stick out, and the gables under them
  const gable = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise)])
  put(new THREE.ExtrudeGeometry(gable, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2).translate(0, h, 0), wall, style === 'barn' ? FINISH.timber : FINISH.plaster)
  const long = Math.hypot(d / 2, rise) + 0.55, slope = Math.atan2(rise, d / 2)
  for (const s of [-1, 1]) put(box(w + 0.9, 0.24, long, 0, 0, 0).translate(0, 0, s * long / 2).rotateX(s * slope).translate(0, h + rise + 0.1, 0), roof, roof === THATCH ? FINISH.thatch : FINISH.tile)
  put(box(w + 0.95, 0.2, 0.34, 0, h + rise + 0.18), roof === THATCH ? '#7b6945' : roof === SLATE ? '#424954' : '#7c3d2c')
  if (style !== 'barn') {
    put(box(0.75, 2.1, 0.75, w * 0.3, h + rise + 0.3, 0), '#8e5a45')
    put(box(0.9, 0.2, 0.9, w * 0.3, h + rise + 1.4, 0), STONE)
    const floors = h > 4.6 ? [h * 0.28, h * 0.72] : [h * 0.52], n = Math.max(2, Math.floor(w / 2.3))
    for (const s of [-1, 1]) {
      for (const [k, fy] of floors.entries()) {
        for (let i = 0; i < n; i++) {
          const wx = ((i + 0.5) / n - 0.5) * w * 0.9
          if (k === 0 && i === (n >> 1)) put(box(0.95, 1.8, 0.1, wx, 0.95, s * (d / 2 + 0.03)), '#4b3626', FINISH.timber)
          else {
            // Thin panels only need the face we see.
            const panel = (width: number, height: number, offset: number) => new THREE.PlaneGeometry(width, height).rotateY(s < 0 ? Math.PI : 0).translate(wx + offset, fy, s * (d / 2 + 0.05))
            put(panel(0.72, 0.95, 0), GLASS, FINISH.glass)
            if (style !== 'hall') for (const e of [-1, 1]) put(panel(0.3, 0.98, e * 0.54), ['#5b6b55', '#6d4a38', '#4f5f73'][Math.floor(w * 7) % 3]!, FINISH.timber)
          }
        }
      }
    }
    if (style === 'farm' && rnd() < 0.5) for (const s of [-1, 1]) for (const bx of [-w / 2 + 0.1, -w / 6, w / 6, w / 2 - 0.1]) put(box(0.18, h, 0.08, bx, h / 2, s * (d / 2 + 0.03)), BEAM, FINISH.timber)
  } else for (const s of [-1, 1]) put(box(2, 2.4, 0.1, 0, 1.2, s * (d / 2 + 0.03)), '#4b3626', FINISH.timber)
  return parts
}

/** A town with its church, in the middle of its square. `high` gives the height of the ground beside the middle. */
export function town(seed: number, level: number, walls: boolean, high: (x: number, z: number) => number): Part[] {
  const rnd = random(seed * 77 + 5), parts: Part[] = [], count = 11 + level * 8
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + rnd() * 0.5, d = 11 + Math.sqrt(i) * 6, x = Math.cos(a) * d, z = Math.sin(a) * d, big = i < level * 3
    parts.push(...house(x, high(x, z), z, 5.5 + rnd() * 3.5, 4.4 + rnd() * 1.4, big ? 5 + rnd() : 3 + rnd() * 0.7, (rnd() < 0.5 ? 0.15 : 1.72) + (rnd() - 0.5) * 0.3, rnd, big ? 'town' : rnd() < 0.22 ? 'barn' : 'farm'))
  }
  // The church
  parts.push(...house(1.5, 0, 0, level > 1 ? 11 : 8, 5.6, 5.4, 0, rnd, 'hall'), { g: box(3.9, level > 1 ? 14 : 9, 3.9, -6.4, level > 1 ? 6 : 3.5), ink: '#b9ae97', tint: FINISH.plaster }, { g: box(4.3, 0.4, 4.3, -6.4, level > 1 ? 12.8 : 7.9), ink: STONE }, { g: new THREE.ConeGeometry(2.9, level > 1 ? 8 : 5, 4).rotateY(Math.PI / 4).translate(-6.4, level > 1 ? 17 : 10.5, 0), ink: SLATE, tint: FINISH.tile }, { g: stick([-6.4, level > 1 ? 20.5 : 12.6, 0], [-6.4, level > 1 ? 22.2 : 14.2, 0], 0.08, 0.05, 4), ink: '#c8a045', metal: true })
  for (const [x, z] of [[-8.4, 0], [-6.4, 2], [-6.4, -2]] as const) parts.push({ g: box(x < -7 ? 0.1 : 0.9, 1.7, x < -7 ? 0.9 : 0.1, x, level > 1 ? 10.5 : 6, z), ink: GLASS })
  // The well on the square
  const well = high(3, 7)
  parts.push({ g: new THREE.CylinderGeometry(0.9, 1, 1.4, 10).translate(3, well + 0.3, 7), ink: STONE, tint: FINISH.stone }, { g: new THREE.CylinderGeometry(0.7, 0.7, 0.1, 10).translate(3, well + 1, 7), ink: '#22303a' })
  if (walls) {
    const r = 48
    for (let i = 0; i < 4; i++) {
      const t = i * Math.PI / 2, flat = i % 2
      for (let k = -4; k <= 4; k++) {
        const x = Math.cos(t) * r - Math.sin(t) * k * 10.6, z = Math.sin(t) * r + Math.cos(t) * k * 10.6, y = high(x, z)
        if (!k) {
          // The gate, between two small towers
          for (const s of [-1, 1]) parts.push({ g: new THREE.CylinderGeometry(1.9, 2.2, 9, 8).translate(x + (flat ? s * 4 : 0), y + 3, z + (flat ? 0 : s * 4)), ink: '#a89f8a', tint: FINISH.stone })
          parts.push({ g: box(flat ? 6 : 2.4, 2.6, flat ? 2.4 : 6, x, y + 5.4, z), ink: '#a89f8a', tint: FINISH.stone })
          continue
        }
        parts.push({ g: box(flat ? 10.8 : 2.6, 7, flat ? 2.6 : 10.8, x, y + 1.2, z), ink: '#a89f8a', tint: FINISH.stone })
        for (let m = -2; m <= 2; m++) parts.push({ g: box(flat ? 1.2 : 0.7, 0.9, flat ? 0.7 : 1.2, x + (flat ? m * 2.1 : 0.9 * Math.cos(t)), y + 5.1, z + (flat ? 0.9 * Math.sin(t) : m * 2.1)), ink: '#b3aa95' })
      }
      const x = Math.cos(t + Math.PI / 4) * r * 1.414, z = Math.sin(t + Math.PI / 4) * r * 1.414, y = high(x, z)
      parts.push({ g: new THREE.CylinderGeometry(4, 4.7, 11, 12).translate(x, y + 3.5, z), ink: '#a89f8a', tint: FINISH.stone }, { g: new THREE.CylinderGeometry(4.4, 4.2, 1, 12).translate(x, y + 9.2, z), ink: '#b3aa95' })
    }
  }
  return parts
}

/** An earthwork, a heap of stores, a balloon: `h` is how far it is finished */
export function work(kind: string, h: number): Part[] {
  const parts: Part[] = [], rnd = random(9)
  if (kind === 'redoubt') {
    const ring = [[16, -8], [14, 3], [7, 10], [-7, 10], [-14, 3], [-16, -8]] as const
    for (const [i, [x, z]] of ring.slice(0, 5).entries()) {
      const [x2, z2] = ring[i + 1]!, l = Math.hypot(x2 - x, z2 - z), a = Math.atan2(x2 - x, z2 - z), bank = new THREE.Shape([new THREE.Vector2(-2, -1), new THREE.Vector2(3.2, -1), new THREE.Vector2(1.2, 2.1 * h), new THREE.Vector2(-0.6, 2.4 * h)])
      parts.push({ g: new THREE.ExtrudeGeometry(bank, { depth: l + 1.6, bevelEnabled: false }).translate(0, 0, -l / 2 - 0.8).rotateY(a).translate((x + x2) / 2, 0, (z + z2) / 2), ink: '#7b6142' })
      // Baskets of earth on the inside
      if (h > 0.6) for (let k = 0.8; k < l - 0.4; k += 1.35) parts.push({ g: new THREE.CylinderGeometry(0.66, 0.6, 2 * h, 8).translate(-1.3, 1.1 * h, k - l / 2).rotateY(a).translate((x + x2) / 2, 0, (z + z2) / 2), ink: '#8f7a52' })
    }
  } else if (kind === 'bridge') {
    for (let i = 0; i < 32 * h / 1.1; i++) parts.push({ g: box(1, 0.24, 8 + rnd() * 0.5, i * 1.1 - 16, 1.25), ink: i % 3 ? '#97774f' : '#85673f', tint: FINISH.timber })
    for (let i = 0; i < 6 * h; i++) parts.push({ g: box(2.1, 1.1, 10, i * 5.4 - 13.5, 0.55), ink: '#5d4a33', tint: FINISH.timber })
  } else if (kind === 'abatis') {
    for (let i = -14; i <= 14; i++) {
      const a: Vec = [i * 1.5 + rnd(), 0.2, -1.2], b: Vec = [i * 1.5 + rnd() * 2 - 1, 2.6 * h + rnd(), 2.2]
      parts.push({ g: stick(a, b, 0.2, 0.05, 5), ink: '#6b5138' }, { g: stick([(a[0] + b[0]) / 2, 1.3 * h, 0.5], [b[0] + 1.3, 1.9 * h, 1.7], 0.1, 0.02, 4), ink: '#6b5138' })
    }
  } else if (kind === 'depot') {
    for (const [x, z] of [[-4, 0], [-1, 0], [4, 1], [-2.4, 3.6], [3, 5]] as const) parts.push({ g: box(2.5, 2.1 * h, 2.5, x, h, z), ink: '#94724a' }, { g: box(2.6, 0.2, 2.6, x, 2.1 * h, z), ink: '#76593a' })
    for (let i = 0; i < 7 * h; i++) parts.push({ g: new THREE.CylinderGeometry(0.62, 0.62, 1.7, 9).translate(-6 + i % 4 * 1.5, 0.85, -3.4 - (i >> 2) * 1.5), ink: '#7a5534' })
    parts.push({ g: box(3, 1.2, 6, 8, 1.6, -2), ink: '#6f5436' })
  } else {
    const y = 42 * h
    parts.push({ g: ball(0, y, 0, 7.2, 8, 7.2, 20, 14), ink: '#d6b76a' }, { g: new THREE.CylinderGeometry(7.25, 7.25, 1.2, 20, 1, true).translate(0, y, 0), ink: '#a5392c' }, { g: new THREE.CylinderGeometry(4.2, 1.3, 7, 14, 1, true).translate(0, y - 8.6, 0), ink: '#c9a95e' }, { g: new THREE.CylinderGeometry(1.5, 1.25, 1.8, 9).translate(0, y - 15.5, 0), ink: '#7a5a38' }, { g: stick([0, 0, 0], [0, y - 16, 0], 0.07, 0.07, 4), ink: '#57432f' })
    for (const a of [0, 1.57, 3.14, 4.71]) parts.push({ g: stick([Math.cos(a) * 1.3, y - 14.6, Math.sin(a) * 1.3], [Math.cos(a) * 3.6, y - 6, Math.sin(a) * 3.6], 0.05, 0.05, 3), ink: '#57432f' })
  }
  return parts
}
/** A stone bridge over the river, along x */
export function bridge(): Part[] {
  const parts: Part[] = [{ g: box(37, 1, 9, 0, 0.5), ink: '#a2957c', tint: FINISH.stone }, { g: box(37.2, 0.16, 7.2, 0, 1.06), ink: '#a88f69', tint: FINISH.deck }]
  for (const s of [-1, 1]) {
    parts.push({ g: box(37, 1.1, 0.7, 0, 1.5, s * 4.3), ink: '#aea28b', tint: FINISH.stone }, { g: box(37.3, 0.2, 0.95, 0, 2.1, s * 4.3), ink: '#beb39c', tint: FINISH.stone })
    for (const x of [-18, -6, 6, 18]) parts.push({ g: box(1.3, 2, 1.3, x, 1.7, s * 4.3), ink: '#beb39c', tint: FINISH.stone })
  }
  for (const x of [-6, 6]) parts.push({ g: box(2.6, 4, 10.4, x, -1.6), ink: '#8f8570', tint: FINISH.stone })
  return parts
}

/** Where roads, streets, woods and the river run, each fading from its middle to its edge */
export function maskOf(land: Land, k: number): { data: Uint8Array; w: number; h: number } {
  const w = Math.round(land.w / k), h = Math.round(land.h / k), data = new Uint8Array(w * h * 4)
  const layer = (at: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const g = canvas.getContext('2d', { willReadFrequently: true })!
    g.fillStyle = '#000'
    g.fillRect(0, 0, w, h)
    g.scale(1 / k, 1 / k)
    g.lineJoin = g.lineCap = 'round'
    draw(g)
    const { data: from } = g.getImageData(0, 0, w, h)
    for (let i = 0; i < w * h; i++) data[i * 4 + at] = from[i * 4]!
  }
  const line = (g: CanvasRenderingContext2D, points: number[][], wide: number, light: number) => {
    g.beginPath()
    points.forEach(([x, y], i) => i ? g.lineTo(x!, y!) : g.moveTo(x!, y!))
    g.strokeStyle = `rgb(${light} ${light} ${light})`
    g.lineWidth = wide
    g.stroke()
  }
  // From wide and dark to narrow and light: a slope towards the middle
  layer(0, (g) => {
    for (let i = 1; i <= 12; i++) for (const { way } of land.roads) line(g, way, 26 * (1 - i / 13), i / 12 * 255)
    g.fillStyle = '#fff'
    for (const c of land.crossings) if (!c.ford) g.fillRect(c.x - 52, c.y - 11, 104, 22)
  })
  layer(3, (g) => {
    const river = Array.from({ length: Math.ceil(land.h / 40) + 12 }, (_, i) => [land.river(i * 40 - 200), i * 40 - 200])
    for (let i = 1; i <= 30; i++) line(g, river, 104 * (1 - i / 31), i / 30 * 255)
    // A ford is where you still see the bottom.
    for (const c of land.crossings) if (c.ford) for (let i = 0; i < 6; i++) line(g, [[c.x - 24, c.y], [c.x + 24, c.y]], 40 - i * 5, 88)
    // Nobody sees the water under a bridge, and who walks over it stays dry.
    g.fillStyle = '#000'
    for (const c of land.crossings) if (!c.ford) g.fillRect(c.x - 52, c.y - 11, 104, 22)
  })
  const { cover, cols, rows } = land, cell = (c: number, r: number, what: number) => cover[Math.min(rows - 1, Math.max(0, r)) * cols + Math.min(cols - 1, Math.max(0, c))] === what ? 1 : 0
  for (let py = 0; py < h; py++) {
    const v = (py + 0.5) * k / CELL - 0.5, r = Math.floor(v), b = v - r
    for (let px = 0; px < w; px++) {
      const u = (px + 0.5) * k / CELL - 0.5, c = Math.floor(u), a = u - c, at = (py * w + px) * 4
      for (const [i, what] of [[1, STREET], [2, WOOD]] as const) data[at + i] = 255 * ((cell(c, r, what) * (1 - a) + cell(c + 1, r, what) * a) * (1 - b) + (cell(c, r + 1, what) * (1 - a) + cell(c + 1, r + 1, what) * a) * b)
    }
  }
  return { data, w, h }
}
