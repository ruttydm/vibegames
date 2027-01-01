import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RGFormat } from 'three/webgpu'
import type { Furrow } from './engine'
import { FULL, near, OPEN } from './ground'
import { CELL } from './rules'

/** How far the wall is, in units: above 0 in a tunnel, below 0 in the soil. And how high the water stands, 0 to 1. */
const FAR = 4
/**
 * What one screen may know of the soil, as a picture for the graphics card: a distance to the tunnel walls and the water.
 * A tunnel of the other clan that you have not seen is solid here, so it can't be drawn by accident.
 */
export class Field {
  readonly texture: DataTexture
  /** Goes on a little behind the engine, so a tunnel opens in a few frames */
  private now: Float32Array
  private goal: Float32Array
  private wet: Float32Array
  private half: Uint16Array
  private version = -1
  private stamp = -1
  /** No water shows around here: the end of the story needs the place. */
  calm?: { x: number; y: number; r: number }
  readonly w: number
  readonly h: number

  constructor(private f: Furrow, private team: number) {
    const { w, h } = f.ground
    this.w = w
    this.h = h
    this.now = new Float32Array(w * h).fill(-FAR)
    this.goal = new Float32Array(w * h).fill(-FAR)
    this.wet = new Float32Array(w * h)
    this.half = new Uint16Array(w * h * 2)
    this.texture = new DataTexture(this.half, w, h, RGFormat, HalfFloatType)
    this.texture.magFilter = this.texture.minFilter = LinearFilter
    this.measure()
    this.now.set(this.goal)
    this.write()
  }
  /** Is this cell open, as far as this screen knows? */
  knows(i: number) {
    const { ground } = this.f, { team } = this
    return team < 0 || this.f.truce || ground.by[i] === 0 || (ground.by[i]! & (1 << team)) > 0 || ground.seen[team]![i] === 1
  }
  private soil(i: number) {
    return this.knows(i) ? this.f.ground.soil[i]! : FULL
  }
  private measure() {
    const { w, h, goal, f } = this, { ground } = f, { soil, top } = ground
    for (let x = 0; x < w; x++) {
      const lid = Math.ceil(top[x]! / CELL)
      for (let y = 0; y < h; y++) {
        const i = y * w + x, s = this.soil(Math.max(y, lid) * w + x)
        // Edges slope over .9 units, so the amount of soil already is a distance there.
        goal[i] = s >= FULL ? -FAR : s <= 0 ? FAR : (OPEN - s) / FULL * .95
      }
    }
    void soil
    // Two sweeps give everybody the distance to the nearest wall.
    const ease = (i: number, j: number, d: number) => {
      const a = goal[i]!, b = goal[j]!
      if (a > 0 && a > b + d) goal[i] = Math.max(.02, b + d)
      else if (a <= 0 && a < b - d) goal[i] = Math.min(-.02, b - d)
    }
    const one = CELL, two = CELL * 1.4142
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (x) ease(i, i - 1, one)
      if (y) {
        ease(i, i - w, one)
        if (x) ease(i, i - w - 1, two)
        if (x < w - 1) ease(i, i - w + 1, two)
      }
    }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x
      if (x < w - 1) ease(i, i + 1, one)
      if (y < h - 1) {
        ease(i, i + w, one)
        if (x < w - 1) ease(i, i + w + 1, two)
        if (x) ease(i, i + w - 1, two)
      }
    }
    // Water that nobody reached yet already shows through the soil.
    for (const pocket of ground.pockets) if (pocket.left > 0 && !this.still(pocket)) ground.each(pocket.x, pocket.y, pocket.r + 1, (i, d) => {
      goal[i] = Math.max(goal[i]!, pocket.r - d)
    })
  }
  private still(at: { x: number; y: number }) {
    return !!this.calm && near(at.x, at.y, this.calm.x, this.calm.y, this.calm.r)
  }
  private pour() {
    const { ground, floods } = this.f, { wet, w } = this
    wet.fill(0)
    for (const pocket of ground.pockets) {
      if (pocket.left <= 0 || pocket.compost || this.still(pocket)) continue
      const level = pocket.y + pocket.r - pocket.left / pocket.full * pocket.r * 1.75
      ground.each(pocket.x, pocket.y, pocket.r + 2.5, (i) => {
        if ((Math.floor(i / w) + .5) * CELL > level) wet[i] = 1
      })
    }
    for (const flood of floods) for (let i = 0; i < wet.length; i++) {
      const d = flood.map[i]!
      if (d >= 0 && d < flood.reach && d > flood.reach - 90 && this.knows(i)) wet[i] = 1
    }
  }
  private write() {
    const { half, now, wet } = this
    for (let i = 0; i < now.length; i++) {
      half[i * 2] = DataUtils.toHalfFloat(now[i]!)
      half[i * 2 + 1] = DataUtils.toHalfFloat(wet[i]!)
    }
    this.texture.needsUpdate = true
  }
  /** `ahead` is the digging that the server hasn't confirmed yet. */
  update(dt: number, ahead: { x: number; y: number; r: number }[] = []) {
    const { f, goal, now } = this, tick = Math.floor(f.tick / 2)
    if (f.ground.version !== this.version || tick !== this.stamp) {
      this.version = f.ground.version
      this.stamp = tick
      this.measure()
      this.pour()
    }
    for (const { x, y, r } of ahead) f.ground.each(x, y, r + .6, (i, d) => {
      goal[i] = Math.max(goal[i]!, r - d)
    })
    const k = 1 - Math.exp(-dt * 22)
    for (let i = 0; i < now.length; i++) now[i]! += (goal[i]! - now[i]!) * k
    this.write()
  }
  dispose() {
    this.texture.dispose()
  }
}
