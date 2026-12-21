import { angleOf, lerp, wrap } from './flight'
import type { Body, Pad, Vec } from './model'

const SAMPLES = 2048
const FULL = Math.PI * 2
const PLACES = [-2.45, -1.25, 0.15, 1.35, 2.58]
const HALVES = [320, 280, 250, 230, 240]

export function hills(angle: number, { radius, scale, relief }: Body) {
  const s = angle * radius * scale
  return radius + relief * (Math.sin(s * 0.004) * 38 + Math.sin(s * 0.011 + 1.8) * 22 + Math.sin(s * 0.025 + 0.4) * 9 + Math.sin(s * 0.057 + 2.7) * 3.5)
}

/** The ground of a body: rolling hills with five flat landing decks. */
export class Terrain {
  readonly pads: Pad[]
  /** Distance from the centre, all the way round */
  readonly heights = new Float32Array(SAMPLES)

  constructor(readonly body: Body) {
    this.pads = PLACES.map((angle, i) => {
      // Small worlds get smaller decks, or the five would cover the whole horizon.
      const half = HALVES[i]! * Math.max(0.55, Math.min(1, body.radius / 3000))
      let deck = 0
      for (let s = 0; s <= 18; s++) deck = Math.max(deck, hills(angle + (s / 9 - 1) * half / body.radius, body))
      deck += 14
      return { name: body.pads[i]!, angle, half, deck, x: Math.cos(angle) * deck, y: Math.sin(angle) * deck }
    })
    for (let i = 0; i < SAMPLES; i++) this.heights[i] = this.raw(i / SAMPLES * FULL)
  }

  private raw(angle: number) {
    const base = hills(angle, this.body)
    for (const pad of this.pads) {
      const away = this.along(angle, pad.angle)
      // The deck runs on a little, so its edge falls between two samples without sagging.
      const edge = pad.half + 30
      if (away <= edge) return pad.deck
      if (away <= edge * 1.7) {
        const t = (away - edge) / (edge * 0.7)
        return lerp(pad.deck, base, t * t * (3 - 2 * t))
      }
    }
    return base
  }

  /** Distance over the ground between two angles. */
  along(a: number, b: number) {
    return Math.abs(wrap(a - b)) * this.body.radius
  }

  height(angle: number) {
    const at = ((angle / FULL) % 1 + 1) % 1 * SAMPLES
    const i = Math.floor(at)
    return lerp(this.heights[i % SAMPLES]!, this.heights[(i + 1) % SAMPLES]!, at - i)
  }

  /** Height of a point above the ground; negative below it. */
  above(point: Vec) {
    return Math.hypot(point.x, point.y) - this.height(angleOf(point))
  }

  surface(angle: number, lift = 0): Vec {
    const r = this.height(angle) + lift
    return { x: Math.cos(angle) * r, y: Math.sin(angle) * r }
  }

  padAt(point: Vec) {
    const angle = angleOf(point)
    return this.pads.find(pad => this.along(angle, pad.angle) <= pad.half)
  }
}
