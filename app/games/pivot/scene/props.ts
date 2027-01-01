/** One toy per market, built from primitives. Base at y=0, about 0.85 tall and 0.8 wide. */
import * as THREE from 'three'
import type { MarketId } from '../engine/markets'

type V3 = [number, number, number]
const mats = new Map<string, THREE.MeshStandardMaterial>()
const mat = (color: string, glow = 0) => {
  const key = color + glow
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0, emissive: color, emissiveIntensity: glow }))
  return mats.get(key)!
}

export function disposePropMaterials() {
  for (const material of mats.values()) material.dispose()
  mats.clear()
}

class Toy extends THREE.Group {
  put(geo: THREE.BufferGeometry, color: string, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: V3 | number = 1, glow = 0) {
    const m = new THREE.Mesh(geo, mat(color, glow))
    m.position.set(...at)
    m.rotation.set(...rot)
    if (typeof scale === 'number') m.scale.setScalar(scale)
    else m.scale.set(...scale)
    m.castShadow = true
    m.receiveShadow = true
    this.add(m)
    return this
  }
  ball(r: number, color: string, at: V3, scale: V3 | number = 1) { return this.put(new THREE.SphereGeometry(r, 28, 20), color, at, [0, 0, 0], scale) }
  box(w: number, h: number, d: number, color: string, at: V3, rot: V3 = [0, 0, 0]) { return this.put(new THREE.BoxGeometry(w, h, d), color, at, rot) }
  tube(top: number, bottom: number, h: number, color: string, at: V3, rot: V3 = [0, 0, 0]) { return this.put(new THREE.CylinderGeometry(top, bottom, h, 32), color, at, rot) }
  cone(r: number, h: number, color: string, at: V3, rot: V3 = [0, 0, 0], sides = 28) { return this.put(new THREE.ConeGeometry(r, h, sides), color, at, rot) }
  ring(r: number, t: number, color: string, at: V3, rot: V3 = [0, 0, 0], arc = Math.PI * 2) { return this.put(new THREE.TorusGeometry(r, t, 14, 40, arc), color, at, rot) }
  eyes(y: number, z: number, gap = 0.1, r = 0.035) { return this.ball(r, '#1b1512', [-gap, y, z]).ball(r, '#1b1512', [gap, y, z]) }
}

const flat = (pts: [number, number][], depth: number, bevel = 0.02) => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 })
  g.translate(0, 0, -depth / 2)
  return g
}
function heart() {
  const s = new THREE.Shape()
  s.moveTo(0, -0.38)
  s.bezierCurveTo(-0.62, 0.02, -0.4, 0.46, 0, 0.2)
  s.bezierCurveTo(0.4, 0.46, 0.62, 0.02, 0, -0.38)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 6, curveSegments: 24 })
  g.translate(0, 0, -0.08)
  return g
}
const P = Math.PI

const BUILD: Record<MarketId, (t: Toy) => unknown> = {
  pizza: (t) => t
    .put(flat([[0, -0.42], [-0.34, 0.3], [0.34, 0.3]], 0.07), '#ffcf5c', [0, 0.44, 0], [-0.25, 0, 0])
    .put(new THREE.CapsuleGeometry(0.075, 0.62, 8, 16), '#c9762f', [0, 0.76, -0.1], [0, 0, P / 2])
    .tube(0.085, 0.085, 0.05, '#d8341f', [-0.1, 0.64, 0.0], [P / 2 - 0.25, 0, 0])
    .tube(0.085, 0.085, 0.05, '#d8341f', [0.13, 0.57, 0.02], [P / 2 - 0.25, 0, 0])
    .tube(0.07, 0.07, 0.05, '#d8341f', [-0.02, 0.36, 0.07], [P / 2 - 0.25, 0, 0]),
  cats: (t) => t
    .ball(0.27, '#ff9d3c', [0, 0.24, 0], [1, 0.95, 0.9]).ball(0.24, '#ff9d3c', [0, 0.58, 0.06], [1.1, 0.95, 0.95])
    .cone(0.09, 0.18, '#ff9d3c', [-0.16, 0.82, 0.04], [0, 0, 0.25], 4).cone(0.09, 0.18, '#ff9d3c', [0.16, 0.82, 0.04], [0, 0, -0.25], 4)
    .ball(0.1, '#fff1d6', [0, 0.52, 0.26], [1.2, 0.8, 0.6]).ball(0.03, '#e2557a', [0, 0.56, 0.32]).eyes(0.64, 0.27, 0.1, 0.04)
    .ring(0.2, 0.05, '#ff9d3c', [0.28, 0.2, -0.08], [0, 0.4, -0.6], P * 1.1),
  robots: (t) => t
    .box(0.46, 0.36, 0.34, '#9fb4bd', [0, 0.26, 0]).box(0.4, 0.3, 0.32, '#c9d8de', [0, 0.62, 0])
    .box(0.3, 0.13, 0.04, '#1b1512', [0, 0.63, 0.16]).put(new THREE.SphereGeometry(0.04), '#63f2c2', [-0.07, 0.63, 0.18], [0, 0, 0], 1, 1).put(new THREE.SphereGeometry(0.04), '#63f2c2', [0.07, 0.63, 0.18], [0, 0, 0], 1, 1)
    .tube(0.015, 0.015, 0.14, '#5d6f77', [0, 0.84, 0]).ball(0.05, '#d8341f', [0, 0.92, 0])
    .tube(0.05, 0.05, 0.3, '#5d6f77', [-0.3, 0.28, 0], [0, 0, 0.25]).tube(0.05, 0.05, 0.3, '#5d6f77', [0.3, 0.42, 0], [0, 0, -2.6])
    .box(0.13, 0.1, 0.2, '#5d6f77', [-0.13, 0.05, 0.02]).box(0.13, 0.1, 0.2, '#5d6f77', [0.13, 0.05, 0.02]),
  space: (t) => t
    .put(new THREE.CapsuleGeometry(0.17, 0.3, 10, 28), '#fff8ea', [0, 0.5, 0]).cone(0.155, 0.24, '#d8341f', [0, 0.84, 0])
    .ball(0.085, '#3c8fd9', [0, 0.56, 0.13]).ring(0.085, 0.02, '#5d6f77', [0, 0.56, 0.155])
    .put(flat([[0, 0], [0.18, -0.16], [0.18, -0.3], [0, -0.18]], 0.04), '#d8341f', [0.14, 0.42, 0]).put(flat([[0, 0], [-0.18, -0.16], [-0.18, -0.3], [0, -0.18]], 0.04), '#d8341f', [-0.14, 0.42, 0])
    .put(new THREE.ConeGeometry(0.1, 0.22, 20), '#ff9d3c', [0, 0.11, 0], [P, 0, 0], 1, 0.9),
  coffee: (t) => t
    .tube(0.27, 0.19, 0.5, '#fff8ea', [0, 0.27, 0]).tube(0.275, 0.235, 0.2, '#8a4f2a', [0, 0.3, 0]).tube(0.29, 0.29, 0.07, '#3a2418', [0, 0.55, 0]).tube(0.22, 0.25, 0.06, '#3a2418', [0, 0.61, 0])
    .put(new THREE.CapsuleGeometry(0.022, 0.1, 6, 12), '#ffffff', [-0.07, 0.76, 0], [0, 0, 0.3]).put(new THREE.CapsuleGeometry(0.022, 0.14, 6, 12), '#ffffff', [0.07, 0.8, 0], [0, 0, -0.3]),
  dating: (t) => t.put(heart(), '#ff4f86', [0, 0.46, 0]).ball(0.05, '#ffd0de', [-0.2, 0.6, 0.13], [1.2, 1.6, 0.5]),
  crypto: (t) => t
    .tube(0.36, 0.36, 0.1, '#e8a317', [0, 0.42, 0], [P / 2, 0, 0]).ring(0.34, 0.04, '#c07f08', [0, 0.42, 0.05])
    .box(0.06, 0.38, 0.05, '#7a4d00', [-0.08, 0.42, 0.07]).ring(0.08, 0.032, '#7a4d00', [0, 0.51, 0.07], [0, 0, -P / 2], P).ring(0.09, 0.032, '#7a4d00', [0.01, 0.34, 0.07], [0, 0, -P / 2], P)
    .box(0.12, 0.05, 0.05, '#7a4d00', [-0.03, 0.59, 0.07]).box(0.12, 0.05, 0.05, '#7a4d00', [-0.03, 0.425, 0.07]).box(0.12, 0.05, 0.05, '#7a4d00', [-0.03, 0.25, 0.07]),
  weddings: (t) => t
    .tube(0.35, 0.35, 0.22, '#fff8ea', [0, 0.11, 0]).tube(0.25, 0.25, 0.2, '#ffd0de', [0, 0.32, 0]).tube(0.16, 0.16, 0.18, '#fff8ea', [0, 0.51, 0])
    .ring(0.35, 0.025, '#ff4f86', [0, 0.02, 0], [P / 2, 0, 0]).ring(0.25, 0.022, '#fff8ea', [0, 0.23, 0], [P / 2, 0, 0])
    .put(heart(), '#d8341f', [0, 0.74, 0], [0, 0, 0], 0.34),
  drones: (t) => {
    t.box(0.28, 0.13, 0.28, '#3b4a52', [0, 0.46, 0]).ball(0.08, '#d8341f', [0, 0.4, 0.14])
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const)
      t.box(0.05, 0.04, 0.34, '#3b4a52', [x * 0.18, 0.49, z * 0.16], [0, (x * z * P) / 4, 0]).tube(0.03, 0.03, 0.1, '#1b1512', [x * 0.29, 0.53, z * 0.27]).tube(0.17, 0.17, 0.015, '#c9d8de', [x * 0.29, 0.59, z * 0.27])
    return t.box(0.03, 0.22, 0.03, '#1b1512', [-0.12, 0.3, 0]).box(0.03, 0.22, 0.03, '#1b1512', [0.12, 0.3, 0]).box(0.24, 0.18, 0.2, '#c9762f', [0, 0.18, 0])
  },
  music: (t) => t
    .ball(0.13, '#8b4fd6', [-0.2, 0.16, 0], [1.25, 0.95, 0.9]).ball(0.13, '#8b4fd6', [0.2, 0.24, 0], [1.25, 0.95, 0.9])
    .tube(0.032, 0.032, 0.56, '#8b4fd6', [-0.08, 0.44, 0]).tube(0.032, 0.032, 0.56, '#8b4fd6', [0.32, 0.52, 0]).box(0.44, 0.14, 0.07, '#8b4fd6', [0.12, 0.74, 0], [0, 0, 0.2]),
  dinosaurs: (t) => t
    .ball(0.25, '#5fbf4a', [-0.02, 0.33, 0], [1.05, 1.1, 0.85]).ball(0.19, '#5fbf4a', [0.1, 0.68, 0.08], [1.15, 0.9, 0.95]).ball(0.13, '#5fbf4a', [0.22, 0.62, 0.12], [1.2, 0.75, 1])
    .ball(0.18, '#c9eda0', [0.04, 0.3, 0.13], [0.9, 1.1, 0.6]).eyes(0.76, 0.24, 0.0).ball(0.035, '#1b1512', [0.17, 0.76, 0.22])
    .cone(0.13, 0.42, '#5fbf4a', [-0.3, 0.2, -0.06], [0, 0, 1.9]).ball(0.1, '#4aa238', [-0.12, 0.07, 0.08], [1, 0.8, 1.4]).ball(0.1, '#4aa238', [0.14, 0.07, 0.08], [1, 0.8, 1.4])
    .cone(0.07, 0.14, '#ff9d3c', [-0.02, 0.86, 0], [0, 0, 0.3], 4).cone(0.08, 0.16, '#ff9d3c', [-0.18, 0.66, -0.02], [0, 0, 0.9], 4).cone(0.08, 0.16, '#ff9d3c', [-0.28, 0.46, -0.04], [0, 0, 1.2], 4)
    .ball(0.045, '#4aa238', [0.25, 0.4, 0.14]).ball(0.045, '#4aa238', [0.14, 0.38, 0.24]),
  grandmas: (t) => t
    .put(new THREE.ConeGeometry(0.33, 0.5, 32), '#8b4fd6', [0, 0.24, 0]).ball(0.22, '#ffd2a8', [0, 0.56, 0.02]).ball(0.24, '#e9e4ee', [0, 0.62, -0.05], [1.05, 0.95, 0.95]).ball(0.11, '#e9e4ee', [0, 0.87, -0.05])
    .ring(0.07, 0.016, '#1b1512', [-0.085, 0.56, 0.22]).ring(0.07, 0.016, '#1b1512', [0.085, 0.56, 0.22]).ball(0.022, '#1b1512', [-0.085, 0.56, 0.215]).ball(0.022, '#1b1512', [0.085, 0.56, 0.215])
    .ring(0.05, 0.014, '#d8341f', [0, 0.47, 0.205], [0, 0, P], P).ring(0.14, 0.03, '#fff8ea', [0, 0.38, 0.02], [P / 2, 0, 0]),
  toilets: (t) => t
    .tube(0.14, 0.18, 0.22, '#fff8ea', [0, 0.11, 0.04]).put(new THREE.SphereGeometry(0.27, 28, 16, 0, P * 2, P / 2, P / 2), '#fff8ea', [0, 0.38, 0.08], [0, 0, 0], [0.95, 0.8, 1.1])
    .ring(0.2, 0.05, '#3c8fd9', [0, 0.39, 0.09], [P / 2, 0, 0]).tube(0.17, 0.17, 0.02, '#a8def5', [0, 0.37, 0.09])
    .box(0.46, 0.36, 0.16, '#fff8ea', [0, 0.58, -0.22]).box(0.5, 0.05, 0.2, '#e4dccb', [0, 0.78, -0.22]).ball(0.035, '#9fb4bd', [0.14, 0.68, -0.12]),
  sushi: (t) => t
    .put(new THREE.CapsuleGeometry(0.17, 0.34, 10, 24), '#fffdf6', [0, 0.24, 0], [0, 0, P / 2], [1, 1, 1.15]).put(new THREE.CapsuleGeometry(0.17, 0.38, 10, 24), '#ff7847', [0, 0.38, 0], [0, 0, P / 2], [0.55, 1, 1.2])
    .box(0.14, 0.36, 0.44, '#16352a', [0, 0.3, 0]).box(0.03, 0.03, 0.42, '#ffd9c4', [-0.18, 0.475, 0], [0, 0.4, 0]).box(0.03, 0.03, 0.42, '#ffd9c4', [0.2, 0.475, 0], [0, 0.4, 0]).box(0.84, 0.06, 0.5, '#a9642e', [0, 0.04, 0]),
  ghosts: (t) => {
    t.ball(0.28, '#f4f0ff', [0, 0.52, 0]).tube(0.28, 0.3, 0.36, '#f4f0ff', [0, 0.34, 0])
    for (let i = 0; i < 7; i++) t.ball(0.09, '#f4f0ff', [Math.cos((i / 7) * P * 2) * 0.22, 0.15, Math.sin((i / 7) * P * 2) * 0.22])
    return t.eyes(0.54, 0.26, 0.1, 0.055).ball(0.05, '#1b1512', [0, 0.4, 0.28], [0.9, 1.4, 0.5]).ball(0.07, '#f4f0ff', [-0.31, 0.4, 0.06]).ball(0.07, '#f4f0ff', [0.31, 0.46, 0.06])
  },
  volcanos: (t) => t
    .tube(0.13, 0.4, 0.52, '#7b4b3a', [0, 0.26, 0]).put(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 24), '#ff6a1f', [0, 0.53, 0], [0, 0, 0], 1, 1)
    .put(new THREE.CapsuleGeometry(0.045, 0.24, 6, 14), '#ff6a1f', [0.07, 0.4, 0.19], [0.5, 0, 0.1], 1, 0.9).put(new THREE.CapsuleGeometry(0.035, 0.14, 6, 14), '#ff6a1f', [-0.11, 0.43, 0.14], [0.5, 0, -0.25], 1, 0.9)
    .ball(0.1, '#e9e4ee', [0.02, 0.67, 0]).ball(0.13, '#e9e4ee', [0.1, 0.8, -0.02]).ball(0.09, '#e9e4ee', [-0.08, 0.79, 0.02]),
  icecream: (t) => t
    .cone(0.17, 0.44, '#d99a4e', [0, 0.22, 0], [P, 0, 0]).ball(0.2, '#ff9ec2', [-0.09, 0.51, 0]).ball(0.19, '#a8f0d0', [0.13, 0.52, 0.02]).ball(0.19, '#fff3d0', [0.02, 0.7, 0]).ball(0.055, '#d8341f', [0.02, 0.9, 0.02]),
  beach: (t) => {
    t.put(new THREE.SphereGeometry(0.4, 32, 12, 0, P * 2, 0, P / 2), '#f0d492', [0, 0, 0], [0, 0, 0], [1, 0.3, 1]).tube(0.022, 0.022, 0.7, '#fff8ea', [0, 0.42, 0], [0, 0, 0.12])
    for (let i = 0; i < 8; i++) t.put(new THREE.SphereGeometry(0.38, 8, 12, (i / 8) * P * 2, P / 4, 0, P / 2.4), i % 2 ? '#fff8ea' : '#19b5a5', [-0.04, 0.5, 0], [0, 0, 0.12], [1, 0.85, 1])
    return t.ball(0.09, '#ff4f86', [0.27, 0.16, 0.2])
  },
}

export function makeProp(id: MarketId): THREE.Group {
  const toy = new Toy()
  BUILD[id](toy)
  return toy
}
