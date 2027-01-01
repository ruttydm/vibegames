import { type BufferAttribute, BoxGeometry, CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, Euler, Group, LatheGeometry, Matrix4, Mesh, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry, type Material } from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export interface Put { rx?: number; ry?: number; rz?: number; s?: number | [number, number, number] }
/** Gathers shapes per material and makes one mesh of each: a whole kitchen in a few draws. */
export class Build {
  private parts = new Map<Material, BufferGeometry[]>()
  /** Things that shouldn't throw a shadow */
  private flat = new Set<Material>()
  private at = new Matrix4()
  /** Move everything that follows */
  move(x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, s = 1 }: Put = {}) {
    this.at = matrix(x, y, z, { rx, ry, rz, s })
    return this
  }
  add(m: Material, g: BufferGeometry, x = 0, y = 0, z = 0, put: Put = {}) {
    g.applyMatrix4(matrix(x, y, z, put)).applyMatrix4(this.at)
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position!.count }, (_, i) => i))
    for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(key)) g.deleteAttribute(key)
    const list = this.parts.get(m) ?? []
    list.push(g)
    this.parts.set(m, list)
    return this
  }
  quiet(m: Material) {
    this.flat.add(m)
    return this
  }
  box(m: Material, x: number, y: number, z: number, w: number, h: number, d: number, r = .08, put: Put = {}) {
    return this.add(m, r ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new BoxGeometry(w, h, d), x, y, z, put)
  }
  /** From floor to top, by corners, as the engine has them */
  block(m: Material, x: number, z: number, a: number, b: number, lo: number, hi: number, r = .08, put: Put = {}) {
    return this.box(m, x, (lo + hi) / 2, z, a * 2, hi - lo, b * 2, r, put)
  }
  tube(m: Material, points: [number, number, number][], r: number, { closed = false, along = 40, around = 12 } = {}, x = 0, y = 0, z = 0, put: Put = {}) {
    return this.add(m, new TubeGeometry(new CatmullRomCurve3(points.map(p => new Vector3(...p)), closed), along, r, around, closed), x, y, z, put)
  }
  lathe(m: Material, points: [r: number, y: number][], x = 0, y = 0, z = 0, put: Put = {}, around = 48) {
    return this.add(m, lathe(points, around), x, y, z, put)
  }
  ball(m: Material, x: number, y: number, z: number, r: number, put: Put = {}) { return this.add(m, new SphereGeometry(r, 28, 20), x, y, z, put) }
  ring(m: Material, x: number, y: number, z: number, r: number, t: number, put: Put = {}, arc = Math.PI * 2) { return this.add(m, new TorusGeometry(r, t, 12, 48, arc), x, y, z, put) }
  pill(m: Material, x: number, y: number, z: number, r: number, long: number, put: Put = {}) { return this.add(m, new CapsuleGeometry(r, long, 8, 18), x, y, z, put) }
  can(m: Material, x: number, y: number, z: number, top: number, bottom: number, h: number, put: Put = {}, open = false) { return this.add(m, new CylinderGeometry(top, bottom, h, 36, 1, open), x, y, z, put) }

  group({ cast = true, receive = true } = {}) {
    const group = new Group()
    for (const [m, list] of this.parts) {
      const g = list.length > 1 ? mergeGeometries(list) : list[0]!
      const o = new Mesh(g, m)
      o.castShadow = cast && !this.flat.has(m) && !m.transparent
      o.receiveShadow = receive
      group.add(o)
    }
    this.parts.clear()
    return group
  }
}
function matrix(x: number, y: number, z: number, { rx = 0, ry = 0, rz = 0, s = 1 }: Put) {
  return new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s))
}
/** A turned shape with rounded corners: sharp points are cut off a little so they catch light. */
export function lathe(points: [r: number, y: number][], around = 48, soft = .06) {
  const out: Vector2[] = []
  points.forEach(([r, y], i) => {
    const before = points[i - 1], after = points[i + 1]
    if (!before || !after) return out.push(new Vector2(Math.max(0, r), y))
    const a = new Vector2(before[0] - r, before[1] - y), b = new Vector2(after[0] - r, after[1] - y), cut = Math.min(soft, a.length() * .4, b.length() * .4)
    a.setLength(cut)
    b.setLength(cut)
    for (const k of [0, .5, 1]) {
      const p = 1 - k
      out.push(new Vector2(Math.max(0, r + a.x * p * p + b.x * k * k), y + a.y * p * p + b.y * k * k))
    }
  })
  return new LatheGeometry(out, around)
}
/** Change a shape point by point */
export function bend(g: BufferGeometry, by: (v: Vector3, i: number) => void) {
  const p = g.attributes.position as BufferAttribute, v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    by(v, i)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}
