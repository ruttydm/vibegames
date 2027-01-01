/** The camera behind the bird. It is a little late in every turn, so you see the bird lean, and it never ends up in a wall. */
import { Euler, PerspectiveCamera, Vector3 } from 'three'
import type { Bird } from '../birds'
import type { Flyer } from '../flight'
import { solidAt } from '../land'
import { clamp, ease, easeAngle, mix, smooth } from '../maths'

/** Where somebody looks with a mouse or a finger. `held` is how sure we are that they still mean it, 0 to 1. */
export interface Look { h: number; g: number; held: number }
const E = new Euler(0, 0, 0, 'YXZ')

export class Chase {
  readonly camera = new PerspectiveCamera(60, 1, .12, 2400)
  h = 0
  g = -.12
  /** How far it would like to be, and how much of that there is room for */
  private far = 7
  private room = 1
  private raise = 0
  private y = 0
  private fov = 58
  private bank = 0
  private jolt = 0
  calm = false

  /** Jump straight to where it belongs, for the first moment */
  reset(f: Flyer) {
    this.h = f.h
    this.g = -.12
    this.y = f.y
    this.room = 1
    this.raise = 0
  }
  /** A bump you feel */
  shake(k: number) {
    if (!this.calm) this.jolt = Math.max(this.jolt, k)
  }
  /** How much free way there is from the bird to the camera, 0 to 1 */
  free(x: number, y: number, z: number, h: number, g: number, far: number, up: number) {
    const dx = -Math.sin(h) * Math.cos(g) * far, dz = Math.cos(h) * Math.cos(g) * far, dy = -Math.sin(g) * far + up, n = Math.ceil(far / .35)
    for (let i = 1; i <= n; i++) {
      const k = i / n
      if (solidAt(x + dx * k, y + dy * k, z + dz * k, i < 3 ? .05 : .3)) return Math.max(0, (i - 1) / n)
    }
    return 1
  }
  follow(f: Flyer, b: Bird, look: Look, aspect: number, dt: number, t: number) {
    const fly = f.mode === 'air' || f.mode === 'tumble', fast = smooth(b.cruise * .95, 36, f.v), { held } = look
    if (fly) {
      this.h = easeAngle(this.h, held > 0 ? look.h : f.h + f.bank * .12, held > 0 ? mix(3.4, 13, held) : 3.3, dt)
      const own = clamp(f.g * .68 - .13, -1.15, .75)
      this.g = ease(this.g, held > 0 ? mix(own, look.g * .92 - .08, held) : own, held > 0 ? mix(2.6, 12, held) : f.mode === 'tumble' ? 1 : 2.6, dt)
    } else {
      // On its feet you look around, and it comes along slowly when you walk
      if (held > 0) {
        this.h = easeAngle(this.h, look.h, 16, dt)
        this.g = ease(this.g, look.g, 16, dt)
      } else if (f.pace > .2 || f.mode === 'perch') this.h = easeAngle(this.h, f.h, f.mode === 'perch' ? 1.5 : 1.3, dt)
      if (!held) this.g = ease(this.g, f.mode === 'perch' ? -.2 : -.24, 1.2, dt)
    }
    const tall = aspect < .8, want = (fly ? 1.25 + b.span * 1.05 + f.v * .042 : 1.7 + b.span * .95) * (tall ? 1.2 : 1), up = .36 + b.span * .2
    this.far = ease(this.far, want, 2.4, dt)
    this.y = Math.abs(this.y - f.y) > 6 ? f.y : ease(this.y, f.y, 15, dt)
    // Something behind you? First try from higher up, and come closer when that doesn't help either.
    let raise = 0, room = 0
    for (const r of [0, .3, .6, .95, 1.35]) {
      const k = this.free(f.x, this.y + .1, f.z, this.h, this.g - r, this.far, up)
      if (k > room + .12 || !r) {
        room = k
        raise = r
      }
      if (k > .8) break
    }
    this.raise = ease(this.raise, raise, raise > this.raise ? 9 : 1.6, dt)
    const real = this.free(f.x, this.y + .1, f.z, this.h, this.g - this.raise, this.far, up)
    this.room = real < this.room ? Math.max(real, ease(this.room, real, 22, dt)) : ease(this.room, real, 2.2, dt)
    this.room = Math.min(this.room, real + .06)
    const g = this.g - this.raise, far = this.far * this.room, { camera } = this
    this.jolt = ease(this.jolt, 0, 6, dt)
    const j = this.jolt * .22, rise = up * this.room
    camera.position.set(f.x - Math.sin(this.h) * Math.cos(g) * far + Math.sin(t * 71) * j, this.y - Math.sin(g) * far + rise + Math.sin(t * 83) * j, f.z + Math.cos(this.h) * Math.cos(g) * far + Math.sin(t * 67) * j)
    this.bank = ease(this.bank, fly && !this.calm ? f.bank * .26 : 0, 5, dt)
    camera.quaternion.setFromEuler(E.set(g + Math.min(.16, .5 / Math.max(1, far)) * (fly ? .3 : .6), -this.h, -this.bank))
    // Speed opens the view
    this.fov = ease(this.fov, (fly ? 57 : 50) + (this.calm ? 6 : 20) * (fly ? fast : 0), 3, dt)
    lens(camera, this.fov, aspect)
    return camera
  }
  /** Where a screen without a bird looks: slowly round the town */
  wander(t: number, aspect: number, still = false) {
    const a = (still ? 40 : t) * .035 + 2.4, r = 92 + Math.sin(t * .05) * 16, { camera } = this
    camera.position.set(-30 + Math.sin(a) * r, 42 + Math.sin(t * .07) * 7, 6 + Math.cos(a) * r)
    camera.lookAt(V.set(-30, 11, 0))
    lens(camera, 50, aspect)
    return camera
  }
}
const V = new Vector3()
/** `fov` is for a wide screen. An upright phone sees more up and down, or it would see too little to the sides. */
export function lens(camera: PerspectiveCamera, fov: number, aspect: number) {
  const wide = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * 1.1), tall = 2 * Math.atan(Math.tan(wide / 2) / aspect)
  const now = aspect >= 1.1 ? fov : Math.min(96, mix(fov, tall * 180 / Math.PI, .62))
  if (Math.abs(camera.fov - now) < .01 && camera.aspect === aspect) return
  camera.fov = now
  camera.aspect = aspect
  camera.updateProjectionMatrix()
}
