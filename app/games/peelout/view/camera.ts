import { MathUtils, type PerspectiveCamera, Vector3 } from 'three/webgpu'
import type { World } from '../engine'
import type { Solid } from '../solids'
import { between, RING } from '../solids'

const { clamp, damp, lerp } = MathUtils
/** Where a camera stands, what it looks at, and its lens */
export interface Eye { at: Vector3; to: Vector3; lens: number }
export const eye = (): Eye => ({ at: new Vector3(0, 9, 26), to: new Vector3(), lens: 36 })
export const aim = (camera: PerspectiveCamera, { at, to, lens }: Eye, roll = 0) => {
  camera.position.copy(at)
  camera.up.set(Math.sin(roll), Math.cos(roll), 0)
  camera.lookAt(to)
  if (camera.fov !== lens) {
    camera.fov = lens
    camera.updateProjectionMatrix()
  }
}

/** Behind your own potato. It swings round with you like a dog on a lead, looks where the room goes, and never needs the mouse. */
export class Chase {
  readonly eye = eye()
  /** The way the camera looks, flat on the ground. Keys are read from here. */
  yaw = 0
  private pitch = .42
  private far = 6.4
  private near = 6.4
  private rest = 0
  private ground = 0
  private focus = new Vector3()
  private was = new Vector3()

  /** Back behind the potato, at once */
  reset(x: number, y: number, z: number, way: readonly [number, number]) {
    this.yaw = Math.atan2(way[0], -way[1])
    this.pitch = .42
    this.ground = y
    this.focus.set(x, y, z)
    this.was.copy(this.focus)
    this.near = this.far
  }
  mouse(dx: number, dy: number) {
    this.yaw += dx * .0042
    this.pitch = clamp(this.pitch + dy * .003, .12, 1.15)
    this.rest = 2.2
  }
  zoom(by: number) {
    this.far = clamp(this.far * (1 + by * .001), 4.4, 11)
  }
  update(dt: number, at: Vector3, { vx = 0, vz = 0, grounded = true, fast = false, way = [1, 0] as readonly [number, number], solids = [[]] as Solid[][], wide = 0, inside = 0 } = {}) {
    const fx = Math.sin(this.yaw), fz = -Math.cos(this.yaw), speed = Math.hypot(vx, vz)
    // Running across swings it round; running at the camera doesn't.
    this.rest = Math.max(0, this.rest - dt)
    const across = vx * -fz + vz * fx
    this.yaw += across * dt * .085 * (this.rest ? .3 : 1)
    if (!this.rest && speed > 3) {
      const want = Math.atan2(way[0], -way[1]), off = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)), along = (vx * way[0] + vz * way[1]) / speed
      if (along > .3) this.yaw += off * dt * .55 * along
    }
    if (!this.rest) this.pitch = damp(this.pitch, .42 + wide * .16, 1.2, dt)
    // Jumps don't shake the picture; only new ground moves it up or down.
    if (grounded) this.ground = damp(this.ground, at.y, 7, dt)
    else if (at.y < this.ground - .4) this.ground = damp(this.ground, at.y, 12, dt)
    else if (at.y > this.ground + 2.6) this.ground = damp(this.ground, at.y - 1.4, 5, dt)
    this.focus.x = damp(this.focus.x, at.x + vx * .11, 13, dt)
    this.focus.z = damp(this.focus.z, at.z + vz * .11, 13, dt)
    this.focus.y = this.ground
    if (at.distanceTo(this.was) > 5) this.focus.copy(at)
    this.was.copy(at)
    const far = this.far * (1 + wide * .5) + (fast ? .7 : 0), head = new Vector3(this.focus.x, this.focus.y + 1.15, this.focus.z), dir = new Vector3()
    // Seen from the potato itself: in a jump the point we look at is still below, often inside what you jump on
    const top = new Vector3(at.x, Math.max(at.y, this.focus.y) + 1.15, at.z)
    /** How far the camera can go back when it stands that way */
    const room = (yaw: number, pitch: number) => {
      dir.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      for (let d = .6; d < far; d += .4) {
        const p = head.clone().addScaledVector(dir, d + .35), side = Math.min(1, d * .3), u = Math.cos(yaw) * side, w = Math.sin(yaw) * side
        if ((inside && Math.hypot(p.x, p.z) > inside) || solids.some(list => list.some(o => !o.off && !o.ghost && !o.thin && o.k !== RING && (between(o, top.x, top.y, top.z, p.x, p.y, p.z) || between(o, top.x, top.y, top.z, p.x + u, p.y, p.z + w) || between(o, top.x, top.y, top.z, p.x - u, p.y, p.z - w))))) return d
      }
      return far
    }
    let free = room(this.yaw, this.pitch)
    if (free < 3.6) {
      // Something stands behind you: round it, to the side with the most room, or look from higher up
      let best = free + .6, turn = 0, lift = 0
      for (const [u, v] of [[.45, 0], [-.45, 0], [0, .4], [.9, .1], [-.9, .1], [0, .7], [1.4, .2], [-1.4, .2]] as const) {
        const d = room(this.yaw + u, clamp(this.pitch + v, .12, 1.15))
        if (d > best) {
          best = d + .8
          turn = u
          lift = v
        }
      }
      this.yaw += Math.sign(turn) * Math.min(Math.abs(turn), dt * 2.6)
      this.pitch = clamp(this.pitch + Math.min(lift, dt * 1.6), .12, 1.15)
      free = room(this.yaw, this.pitch)
    }
    // Never in its neck: with no room at all it looks down from above
    free = Math.max(2.8, free)
    dir.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch))
    this.near = free < this.near ? damp(this.near, free, 16, dt) : damp(this.near, free, 3, dt)
    const up = (far - this.near) / far * 1.5
    this.eye.at.copy(head).addScaledVector(dir, this.near)
    this.eye.at.y += up
    this.eye.to.copy(head).addScaledVector(dir, -1.6)
    this.eye.to.y = head.y - .1 + up * .3
    this.eye.lens = damp(this.eye.lens, 52 + (fast ? 5 : 0) + wide * 4, 5, dt)
    return this.eye
  }
}

/** The camera of the TV: both potatoes always in the picture, and the cook's face as soon as it matters. */
/** How much of the cook is in the picture while he has his back to you: enough to see his head, closer to the two of them */
const BUSY = .7
export class Director {
  readonly eye = eye()
  private x = 0
  private z = 0
  private y = 0
  private spread = 8
  private face = 1
  private cut = true
  reset() { this.cut = true }
  update(dt: number, w: World, { closed = false, freeze = false } = {}) {
    const [a, b] = w.spuds, c = w.cook, all = [a, b].filter(o => !o.gone), list = all.length ? all : [a, b]
    let left = Infinity, right = -Infinity, front = -Infinity, deep = Infinity, low = Infinity, high = -Infinity
    for (const o of list) {
      left = Math.min(left, o.x)
      right = Math.max(right, o.x)
      front = Math.max(front, o.z)
      deep = Math.min(deep, o.z)
      low = Math.min(low, o.y)
      high = Math.max(high, o.y)
    }
    // A second before he turns round the TV already shows him
    const looking = !['off', 'busy'].includes(c.mode) || (c.mode === 'busy' && c.t > c.long - 80), k = this.cut ? 1 : 1 - Math.exp(-2.4 * dt)
    if (looking && !closed) {
      const reach = c.hit.kind && c.hit.kind !== 'cloth' ? c.hit.x : c.gx
      left = Math.min(left, Math.max(reach, left - 8))
      right = Math.max(right, Math.min(reach, right + 8))
    }
    const wide = Math.max(right - left, (high - low) * 1.9, (front - deep) * 1.1)
    this.x = lerp(this.x, (left + right) / 2, k)
    this.y = lerp(this.y, (low + high) / 2, k)
    this.z = lerp(this.z, (front + deep) / 2, k)
    this.spread = lerp(this.spread, wide, wide > this.spread ? 1 - Math.exp(-3.4 * dt) || 1 : k * .5)
    this.face = this.cut ? (looking ? 1 : BUSY) : damp(this.face, looking || c.mode === 'lean' ? 1 : BUSY, looking ? 3 : 1.1, dt)
    this.cut = false
    const { eye: e, face } = this
    if (closed) {
      // From above and in front, into the round room
      e.at.set(this.x * .2, 16.5 + this.y * .4, 16.5 + this.z * .15)
      e.to.set(this.x * .22, 1 + this.y * .5, this.z * .2 - .6)
      e.lens = 44
      return e
    }
    const far = clamp(8.6 + this.spread * .68, 11, 34), pull = lerp(far, Math.max(far, 27), face)
    e.at.set(this.x + Math.sin(performance.now() * .00021) * .5, lerp(5.4 + far * .17, 8.6, face) + this.y * .55, this.z * .35 + pull)
    e.to.set(this.x, lerp(1.5, 7.1, face) + this.y * .6, lerp(this.z * .5 - 2.5, -9, face))
    e.lens = lerp(34, 45, face)
    if (freeze) e.at.lerp(e.to, .2)
    return e
  }
}
