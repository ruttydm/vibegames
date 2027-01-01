import { Vector3, type PerspectiveCamera } from 'three/webgpu'
import type { Mood, Pose, Potato } from '../spud/potato'
import { createStage, type Look, type Stage, type Tier } from '../spud/stage'
import type { Extra } from './crowd'
import { Furrow, type News } from './engine'
import { Hill, SKIES, SKY } from './hill'
import { RATE } from './rules'
import { aftermath, clipOf, SCENES, type SceneId, type Voice } from './script'
import { Under } from './under'

/** x, y and z of the camera, then of what it looks at */
type Eye = [number, number, number, number, number, number]
interface Part { x: number; z?: number; /** Depth, when it is underground */ y?: number; yaw?: number; pose?: Pose; mood?: Mood; /** Walks along x, units a second */ go?: number }
interface Take {
  on: 'hill' | 'under'
  from: Eye
  to: Eye
  fov?: number
  cast?: [marrow?: Part, bramble?: Part]
  /** People around them */
  crowd?: (k: number, t: number) => Extra[]
  /** Open places in the soil that the players may not have dug */
  hollow?: { x: number; y: number; r: number }[]
  /** Anything else, every frame. `k` runs from 0 to 1. */
  also?: (house: Theatre, k: number, dt: number, t: number) => void
}
const TOP = -4.5
const person = (team: number, kind: number, x: number, y: number, z: number, yaw: number, act: number, t: number, more: Partial<Extra> = {}): Extra => ({ team, kind, x, y, z, yaw, act, size: 1.42, phase: t * 9 + x * 3, move: 0, seed: Math.abs(x * 7.13 + z * 3.7) % 1, ...more })
/** Two lines of people that push and shove */
const brawl = (house: () => Hill | undefined, middle: number) => (_: number, t: number) => Array.from({ length: 14 }, (_, i) => {
  const team = i % 2, row = Math.floor(i / 2), push = Math.sin(t * 3 + row) * .5, x = middle + (team ? 1 : -1) * (1.1 + row % 3 * 1.5) + push, z = (row % 4 - 1.5) * 1.5 + .3
  return person(team, [0, 1, 0, 2, 3, 0, 1][row]!, x, house()?.high(x, z) ?? TOP, z, team ? -1.3 : 1.3, 1, t, { move: .5 })
})
const talk = (x: number, side: number, far = 11.5, up = 2.9): Pick<Take, 'from' | 'to'> => ({ from: [x + side * 3, TOP + up + .6, far + 2.4, x, TOP + up, 0], to: [x + side * 2, TOP + up + .3, far, x, TOP + up + .1, 0] })

/** Where the one old potato lies */
const CRADLE = [41, 44, 47, 50, 53, 56, 59].map(x => ({ x, y: 32.4, r: 4 }))
/** The theatre that is drawing; the shots below ask it how high the grass is. */
let now: { hill?: Hill } = {}
const hill = () => now.hill
const TAKES: Record<SceneId, Take[]> = {
  prologue: [
    { on: 'hill', from: [36, 19, 104, 36, 2, 0], to: [36, 5, 66, 36, -1, 0] },
    { on: 'under', from: [36, -6, 84, 36, -14, 0], to: [36, -25, 62, 36, -25, 0], cast: [{ x: 12, y: 29, yaw: .8, mood: 'angry' }, { x: 60, y: 29, yaw: -.8, mood: 'angry' }], crowd: (_, t) => [9.6, 14.6, 57.4, 62.6].map((x, i) => person(i < 2 ? 0 : 1, i, x, -30.2, -2, i < 2 ? .9 : -.9, 1, t, { size: 1.02 })) },
    { on: 'hill', from: [27, 1.5, 25, 34, -3, 0], to: [43, .5, 22, 37, -3, 0], crowd: brawl(hill, 36) },
    { on: 'under', from: [52, -22, 30, 57, -27, 0], to: [61, -25, 20, 58.6, -27, 0], cast: [undefined, { x: 56.8, y: 29, yaw: .25, mood: 'smug', pose: 'hold' }] },
    { on: 'hill', from: [70, 3, 10, 92, 4, -80], to: [80, 2, -14, 94, 6, -80], also(house, k) {
      const { machine: o } = house.hill!
      house.hill!.sky = [SKIES.golden!, SKIES.night!, Math.min(.92, .45 + k * .7)]
      if (!o) return
      o.visible = true
      o.position.set(92, house.hill!.high(92, -76) + .5, -76)
      o.rotation.y = -1.25
      o.scale.setScalar(1)
      o.update(1 / 60, { night: k > .45 ? Math.min(.9, (k - .45) * 5) : 0, dead: k < .42 || (k > .5 && k < .55) ? 1 : 0, rage: k > .8 ? 1 : 0 })
      if (k > .45 && Math.random() < .3) house.hill!.puffs.puff({ at: [92 + Math.random() * 8, 4, -70], go: [-4, 1, 4], count: 1, spread: 2, size: [2, 9], life: [1, 2.5], tone: '#8a6a5a', alpha: .5 })
    } },
    { on: 'hill', ...talk(30, -1), cast: [{ x: 30, yaw: -.1, pose: 'salute', mood: 'smug' }] },
    { on: 'hill', ...talk(42, 1), cast: [undefined, { x: 42, yaw: .15, pose: 'hold', mood: 'happy' }] }
  ],
  act1: [
    { on: 'hill', from: [36, 16, 84, 36, 0, 0], to: [36, 3, 52, 36, -2, 0], crowd: (_, t) => [20, 24, 28, 44, 48, 52].map((x, i) => person(i < 3 ? 0 : 1, i % 4, x, hill()?.high(x, 0) ?? TOP, 0, i < 3 ? .6 : -.6, 2, t)) },
    { on: 'hill', ...talk(28, -1), cast: [{ x: 28, yaw: .55, mood: 'angry' }, { x: 44, yaw: -1, mood: 'smug' }] },
    { on: 'hill', ...talk(44, 1), cast: [{ x: 28, yaw: 1, mood: 'angry' }, { x: 44, yaw: -.55, mood: 'angry' }] },
    { on: 'hill', from: [24, -1, 24, 30, -2, 0], to: [31, 0, 20, 33, -2, 0], cast: [{ x: 31, z: 2, yaw: .9, pose: 'overhead', mood: 'brave' }], crowd: (_, t) => Array.from({ length: 9 }, (_, i) => person(0, i % 2, 21 + i % 5 * 2.1, hill()?.high(21 + i % 5 * 2.1, -1 - Math.floor(i / 5) * 2) ?? TOP, -1 - Math.floor(i / 5) * 2, 1.1, 2, t)) },
    { on: 'hill', from: [50, -1, 22, 43, -2, 0], to: [45, 0, 18, 42, -2, 0], cast: [undefined, { x: 42, yaw: -.3, pose: 'cheer', mood: 'smug' }], crowd: (_, t) => Array.from({ length: 9 }, (_, i) => person(1, i % 2, 46 + i % 5 * 2.1, hill()?.high(46 + i % 5 * 2.1, -1 - Math.floor(i / 5) * 2) ?? TOP, -1 - Math.floor(i / 5) * 2, -1.1, 2, t)) }
  ],
  act2: [
    { on: 'hill', from: [10, 12, 76, 36, 2, 0], to: [36, 8, 62, 36, 0, 0] },
    { on: 'hill', from: [20, 1, 30, 27, -3, 0], to: [24, -1, 22, 27, -4, 0], also: (house, _, dt) => {
      house.hill!.steam(27)
      if (Math.random() < dt * 22) house.hill!.puffs.puff({ at: [27 + Math.random() * 4 - 2, house.hill!.high(27, 2) + .6, 2], go: [.3, 3.4, 0], count: 1, spread: .8, size: [.5, 3.6], life: [1.2, 2.6], tone: '#ffe6b8', alpha: .6 })
    } },
    { on: 'hill', ...talk(44, 1), cast: [undefined, { x: 44, yaw: -.3, pose: 'cheer', mood: 'happy' }] },
    { on: 'hill', ...talk(28, -1), cast: [{ x: 28, yaw: .3, pose: 'free', mood: 'smug' }] },
    { on: 'hill', from: [47, 0, 16, 43, -1.6, 0], to: [45, -.6, 13, 43, -1.7, 0], cast: [{ x: 38, yaw: .8, mood: 'brave' }, { x: 44, yaw: -.5, mood: 'scared', pose: 'hold' }] }
  ],
  act3: [
    { on: 'hill', from: [36, 6, 40, 36, 6, -60], to: [36, 4, 8, 36, 9, -60], also: (house, k) => wake(house, k, 0) },
    { on: 'hill', from: [20, 0, -22, 34, 4, -60], to: [26, 1, -24, 36, 6, -60], also: (house, k) => wake(house, 1, k) },
    { on: 'hill', from: [70, -4, 24, 58, -7, 0], to: [60, -4, 20, 50, -6, 0], also: (house, k, _, t) => {
      wake(house, 1, 1)
      house.bugs = Array.from({ length: 11 }, (_, i) => {
        const x = 64 - k * 16 + i % 6 * 2.6, z = (i % 3) * 2.2 - 1.6
        return person(0, 0, x, house.hill!.high(x, z), z, -1.2, 1, t, { move: 1.3, size: 1.2 })
      })
    } },
    { on: 'hill', ...talk(43, 1, 12), cast: [{ x: 37.5, yaw: .7, mood: 'shock' }, { x: 43, yaw: -.3, mood: 'scared', pose: 'fall' }], also: house => wake(house, 1, 1) },
    { on: 'hill', from: [34, 0, 27, 36.4, -1.2, 5], to: [35.4, -.3, 23, 36.6, -1.2, 5], cast: [{ x: 33.6, z: 7, yaw: .6, mood: 'brave', pose: 'push' }, { x: 39.6, z: 7, yaw: -.7, mood: 'brave' }], also: house => wake(house, 1, 1) },
    { on: 'hill', from: [36, 2, 34, 36, -1, 0], to: [36, 0, 24, 36, 0, -6], cast: [{ x: 32.4, z: 7, yaw: .3, mood: 'scared', pose: 'fall' }, { x: 39.6, z: 7, yaw: -.3, mood: 'scared', pose: 'fall' }], also: house => wake(house, 1, 1) }
  ],
  act4: [
    { on: 'under', from: [36, -4, 60, 36, -6, 0], to: [36, -30, 46, 36, -27, 0] },
    { on: 'under', from: [66, -25, 24, 60, -27, 0], to: [59, -26, 18, 58.6, -27.2, 0], cast: [undefined, { x: 56.8, y: 29, yaw: -.4, mood: 'shock', pose: 'hold' }] },
    { on: 'under', from: [6, -25, 24, 12, -27, 0], to: [13, -26, 18, 13.4, -27.2, 0], cast: [{ x: 15.2, y: 29, yaw: .4, mood: 'brave', pose: 'push' }] },
    { on: 'under', from: [26, -18, 44, 36, -24, 0], to: [46, -22, 44, 36, -25, 0] },
    { on: 'under', from: [50, -24, 26, 59, -27, 0], to: [57, -26, 17, 58.6, -27, 0], cast: [undefined, { x: 56.8, y: 29, yaw: -.2, mood: 'happy', pose: 'salute' }] }
  ],
  act5: [
    { on: 'hill', from: [20, 14, 74, 72, 4, -10], to: [60, 6, 60, 72, 4, -10], also: (house, k) => roll5(house, k * 26 - 4) },
    { on: 'hill', from: [44, -3, 24, 34, 1.5, 0], to: [48, 0, 27, 42, 2.5, 0], also: (house, k) => roll5(house, 24 + k * 6) },
    { on: 'under', from: [60, -26, 40, 76, -28, 0], to: [68, -27, 30, 74, -28, 0], cast: [{ x: 66, y: 29, yaw: .9, mood: 'angry', pose: 'push' }, { x: 79, y: 29, yaw: -.9, mood: 'angry', pose: 'push' }] },
    { on: 'under', from: [10, -27, 30, 17, -28, 0], to: [21, -27, 20, 19, -29, 0], cast: [{ x: 20.4, y: 31, yaw: .3, mood: 'brave', pose: 'salute' }], crowd: (_, t) => [13, 23.4, 14.8, 25].map((x, i) => person(0, i % 2, x, -31.8, -2.4, .4, 2, t, { size: 1.02 })) },
    { on: 'hill', from: [72, 1, 40, 72, -3, 0], to: [72, 0, 26, 72, -3, 0], cast: [{ x: 69, yaw: .4, mood: 'angry', pose: 'cheer' }, { x: 75, yaw: -.4, mood: 'angry', pose: 'cheer' }], crowd: (_, t) => Array.from({ length: 22 }, (_, i) => {
      const s = i % 2 ? 1 : -1, x = 72 + s * (6 + Math.floor(i / 6) * 2.3), z = (i % 3 - 1) * 2
      return person(i % 2, i % 4, x, hill()?.high(x, z) ?? -8, z, s * -.5, 2, t)
    }), also: house => roll5(house, -60) }
  ],
  sunk1: [
    { on: 'hill', from: [60, -2, 32, 46, 0, 0], to: [56, 1, 38, 46, 0, 0], also: shudder },
    { on: 'under', from: [60, -24, 46, 72, -26, 0], to: [88, -24, 46, 78, -26, 0], cast: [{ x: 66, y: 29, yaw: 1.1, mood: 'brave', go: 5 }, { x: 76, y: 29, yaw: 1.1, mood: 'happy', go: 6 }] }
  ],
  sunk2: [
    { on: 'hill', from: [84, -2, 32, 98, 0, 0], to: [88, 1, 38, 98, 0, 0], also: shudder },
    { on: 'under', from: [62, -16, 46, 72, -18, 0], to: [68, -17, 30, 72, -18, 0], cast: [{ x: 64, y: 20, yaw: 1, mood: 'brave', pose: 'push' }, { x: 80, y: 20, yaw: -1, mood: 'brave', pose: 'push' }] }
  ],
  collapse: [
    { on: 'under', from: [72, -12, 46, 72, -11, 0], to: [72, -15, 62, 72, -12, 0], cast: [{ x: 62, y: 25, yaw: 1, mood: 'angry', pose: 'push' }, { x: 82, y: 25, yaw: -1, mood: 'angry', pose: 'push' }], also: (house, k, dt) => house.under!.cave(k, dt) },
    { on: 'hill', from: [50, 3, 40, 70, 0, -4], to: [60, -1, 26, 74, -3, -4], also(house, k, dt) {
      const o = house.hill!.machine!
      house.hill!.crater(2, 6)
      o.rotation.set(0, -.34, -.16)
      o.position.set(72, house.hill!.high(72, -4) - 5 - k * 1.5, -4)
      o.update(dt, { dead: Math.min(1, k * 1.3), night: 1 - k })
      if (Math.random() < dt * 26) house.hill!.puffs.puff({ at: [72 + Math.random() * 14 - 5, o.position.y + 9, 0], go: [0, 6, 0], count: 1, spread: 2, size: [1, 7], life: [1.4, 3], tone: '#f0ece4', alpha: .6 })
    } },
    { on: 'hill', from: [72, 9, 66, 72, 3, 0], to: [72, 15, 92, 72, 7, 0], also(house, _, dt) {
      const o = house.hill!.machine!
      o.position.set(72, house.hill!.high(72, -4) - 6.5, -4)
      o.update(dt, { dead: 1, night: 0 })
    }, cast: [{ x: 58, yaw: .3, mood: 'happy', pose: 'cheer' }, { x: 86, yaw: -.3, mood: 'happy', pose: 'cheer' }], crowd: (_, t) => Array.from({ length: 30 }, (_, i) => {
      const s = i % 2 ? 1 : -1, x = 72 + s * (16 + Math.floor(i / 6) * 2.4), z = (i % 3 - 1) * 2.2
      return person(Math.floor(i / 2) % 2, i % 4, x, hill()?.high(x, z) ?? -8, z, s * -.4, 2, t)
    }) }
  ],
  epilogue: [
    { on: 'hill', from: [72, 14, 90, 72, 2, 0], to: [72, 4, 64, 72, -1, 0], also: freeze },
    { on: 'under', from: [72, -10, 62, 72, -14, 0], to: [72, -19, 42, 72, -19, 0], also: warm },
    { on: 'under', from: [60, -20, 34, 66, -22, 0], to: [82, -20, 34, 78, -22, 0], also: warm, crowd: huddle, cast: [{ x: 64, y: 25, yaw: .8, mood: 'sleepy' }, { x: 80, y: 25, yaw: -.8, mood: 'sleepy' }] },
    { on: 'under', from: [84, -22, 24, 79, -23, 0], to: [82, -23, 17, 79, -23.4, 0], also: warm, crowd: huddle, cast: [undefined, { x: 79, y: 25, yaw: .6, mood: 'shock', pose: 'hold' }] },
    { on: 'under', from: [62, -32, 34, 62, -33, 0], to: [50, -33, 22, 50, -33.6, 0], also: seed, hollow: CRADLE },
    { on: 'under', from: [40, -32, 21, 44, -33, 0], to: [42, -32.6, 16, 45, -33.4, 0], also: seed, hollow: CRADLE, cast: [{ x: 44, y: 33.6, z: 2.6, yaw: .7, mood: 'sad' }] },
    { on: 'under', from: [60, -32, 21, 55, -33, 0], to: [58, -32.6, 16, 54.6, -33.4, 0], also: seed, hollow: CRADLE, cast: [{ x: 44, y: 33.6, z: 2.6, yaw: 1, mood: 'sad' }, { x: 56, y: 33.6, z: 2.6, yaw: -.6, mood: 'happy' }] },
    { on: 'under', from: [50, -32, 30, 50, -33.4, 0], to: [50, -31.6, 21, 50, -33.2, 0], also: seed, hollow: CRADLE, cast: [{ x: 45.4, y: 33.6, z: 3, yaw: .6, mood: 'happy', pose: 'push' }, { x: 54.6, y: 33.6, z: 3, yaw: -.6, mood: 'happy' }] }
  ]
}
/** The machine in the dusk, coming over the last field */
function wake(house: Theatre, eyes: number, near: number) {
  const { hill } = house, o = hill?.machine
  if (!hill || !o) return
  const z = -84 + near * 6
  o.position.set(36, hill.high(36, z) + 1, z)
  o.rotation.y = -Math.PI / 2
  o.update(1 / 60, { roll: .6, night: eyes > .55 ? .8 : 0, dead: eyes < .5 || (eyes > .6 && eyes < .66) ? 1 : 0, rage: near > .7 && near < 1 ? 1 : 0 })
}
function roll5(house: Theatre, x: number) {
  const { hill } = house, o = hill?.machine
  if (!hill || !o) return
  o.position.set(x, hill.high(Math.max(0, x), -4) + .2, -4.2)
  o.rotation.y = -.45
  o.update(1 / 60, { roll: 1, night: .9 })
  if (Math.random() < .5) hill.puffs.puff({ at: [x + Math.random() * 20 - 10, hill.high(Math.max(0, x), 0) + .6, 1], count: 1, spread: 4, size: [1, 6], life: [.8, 2], tone: '#c89a6c', alpha: .6 })
}
function shudder(house: Theatre, k: number, dt: number) {
  const hill = house.hill!, o = hill.machine!, x = house.f.machine!.x
  o.position.set(x, hill.high(x, -4) - 1.5 - Math.sin(Math.min(1, k * 2) * Math.PI) * 2, -4.2)
  o.rotation.set(0, -.34, Math.sin(k * 20) * .05 * (1 - k) - .09)
  o.update(dt, { roll: 1, night: .8, stalled: k < .6 })
  if (Math.random() < dt * 40) hill.bits.burst([x + Math.random() * 20 - 10, hill.high(x, 0), 1], 2, { up: 12, out: 8 })
}
function freeze(house: Theatre) {
  house.hill!.winter()
  house.hill!.crater(2, 5)
  if (house.hill!.machine) house.hill!.machine.visible = false
}
function warm(house: Theatre) {
  house.under!.fall = 1
}
function seed(house: Theatre) {
  house.under!.fall = 1
  house.under!.reveal(50, 33.6)
}
function huddle(_: number, t: number) {
  return Array.from({ length: 16 }, (_, i) => person(i % 2, i % 4, 62 + i * 1.35, -25.6, -2.4 + i % 3, i < 8 ? .7 : -.7, i % 5 ? 0 : 2, t, { size: 1.05 }))
}

/** One canvas with the shared world: the hill while you play, and wherever the story goes. */
export class Theatre {
  hill?: Hill
  under?: Under
  stage?: Stage
  bugs: Extra[] = []
  private act = -1
  private soil?: Furrow['ground']
  private key = ''
  private clock = 0
  private closed = false
  private eye = new Vector3()
  /** Fewer frames for the small picture */
  constructor(readonly f: Furrow, private canvas: HTMLCanvasElement, private options: { tv?: boolean; reduced?: boolean; tier?: Tier } = {}) {}

  async open() {
    this.raise()
    const { hill } = this, stage = await createStage({ canvas: this.canvas, scene: hill!.scene, camera: hill!.camera, sun: hill!.air.sun, look: hill!.look, tv: this.options.tv, tier: this.options.tier })
    if (this.closed) return stage.dispose()
    this.stage = stage
    hill!.reflect(stage.renderer)
    await this.prepare()
  }
  /** A new act has its own hill. */
  private raise() {
    const { f } = this, old = this.hill
    this.act = f.stage.act
    this.hill = new Hill(f, { reduced: this.options.reduced })
    this.hill.frame(0, this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight) || 16 / 9)
    this.key = ''
    old?.dispose()
  }
  /** Behind the curtain: everything that the next scene needs, drawn once. */
  private async prepare() {
    const { stage, f } = this, { scene } = f.stage
    if (!stage) return
    this.busy = true
    const rest = ['act5', 'prologue', 'act4'].includes(scene ?? '') || f.stage.act === 5
    for (const view of [rest ? this.below() : undefined, this.hill!]) {
      if (!view || this.closed) continue
      view.update(0, 0)
      this.show(view.scene, view.camera, 'air' in view ? view.air.sun : view.sun, view.look)
      await stage.warm()
    }
    this.busy = false
  }
  /** Still getting the next act ready */
  busy = false
  private build() {
    if (this.f.stage.act !== this.act) {
      this.raise()
      this.hill!.reflect(this.stage!.renderer)
      void this.prepare()
    }
    if (this.under && this.soil !== this.f.ground) {
      const old = this.under
      this.under = undefined
      old.dispose()
    }
  }
  private show(scene: Hill['scene'], camera: PerspectiveCamera, sun: Hill['air']['sun'], look: Partial<Look>) {
    this.stage?.cut({ scene, camera, sun, look })
  }
  private below() {
    if (!this.under) {
      this.soil = this.f.ground
      this.under = new Under(this.f, { team: -1, reduced: this.options.reduced })
      if (this.stage) this.under.reflect(this.stage.renderer)
    }
    return this.under
  }
  /** Which shot of which scene is on, and how far along */
  static shot(f: Furrow): { scene: SceneId; n: number; k: number; t: number } | undefined {
    const { stage } = f
    if (stage.mode !== 'scene' || !stage.scene) return
    let left = stage.t / RATE
    const shots = SCENES[stage.scene]
    for (const [n, { time }] of shots.entries()) {
      if (left < time || n === shots.length - 1) return { scene: stage.scene, n, k: Math.min(1, left / time), t: left }
      left -= time
    }
  }
  tell(item: News) {
    if (!this.f.buried(item)) this.hill?.tell(item)
    if (this.under && this.key.startsWith('under')) this.under.tell(item)
  }

  /** In the finale nobody has secrets left, so the TV cuts like live sports: down to the digging, and up when the hill needs somebody. */
  private directs(dt: number) {
    const { f } = this, { machine, clans, tick } = f
    if (!this.options.tv || !machine || f.stage.act !== 5 || f.stage.mode !== 'play') {
      this.low = false
      this.since = 9
      return false
    }
    const up = f.step5 === 'jam' || machine.radiator > tick || clans.some(({ state }) => state !== 'under' && state !== 'dizzy') || (f.step5 !== 'join' && tick - machine.moved < 3.4 * RATE)
    this.since += dt
    if (this.low === up && this.since > 1.8) {
      this.low = !up
      this.since = 0
    }
    return this.low
  }
  private low = false
  private since = 9

  /** Mouths move for as long as the recording goes on. */
  private speaks(said: { who: Voice; line: string } | undefined, t: number, heroes: Potato[]) {
    const on = !!said && t > .05 && t < (clipOf(said.who, said.line)?.[1] ?? 2.2)
    for (const [i, o] of heroes.entries()) o.talk = on && (said.who === 'both' || said.who === (i ? 'bramble' : 'marrow')) ? 1 : 0
    if (this.hill?.machine) this.hill.machine.talk = on && said.who === 'thresher'
  }
  render(ms: number, dt: number, part: number) {
    const { f, stage } = this
    if (!stage || this.busy) return
    this.clock += dt
    this.build()
    if (this.busy) return
    now = { hill: this.hill }
    this.hill!.thin(stage.tier === 'medium' ? .7 : stage.tier === 'low' ? .45 : 1)
    const shot = Theatre.shot(f), take = shot && TAKES[shot.scene][shot.n], hill = this.hill!, aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight)
    hill.acting = !!take
    this.bugs = []
    if (this.directs(dt)) {
      const view = this.below()
      if (this.key !== 'under') {
        this.key = 'under'
        view.acting = false
        view.light()
        view.camera.clearViewOffset()
        view.extras = []
        view.camera.fov = 26
        this.show(view.scene, view.camera, view.sun, view.look)
      }
      view.update(dt, part)
      view.watch(dt, aspect)
      stage?.render(ms)
      return
    }
    if (!shot || !take) {
      if (this.key !== 'hill') {
        this.key = 'hill'
        hill.sky = undefined
        hill.extras = []
        if (hill.machine && f.stage.act) hill.machine.visible = true
        this.show(hill.scene, hill.camera, hill.air.sun, hill.look)
        hill.camera.fov = 30
        hill.camera.clearViewOffset()
        hill.frame(0, aspect)
      }
      const t = f.stage.t / RATE, said = f.stage.mode === 'result' ? aftermath(f.stage.act, f.won).talks.findLast(({ from }) => t >= from) : undefined
      this.speaks(said, said ? t - said.from : 0, hill.heroes)
      hill.update(dt, part)
      hill.frame(dt, aspect)
      stage?.render(ms)
      return
    }
    const key = `${take.on}/${shot.scene}/${shot.n}`, fresh = key !== this.key, view = take.on === 'hill' ? hill : this.below(), { camera } = view
    if (fresh) {
      if (this.key.split('/')[0] !== take.on) this.show(view.scene, camera, 'air' in view ? view.air.sun : view.sun, view.look)
      this.key = key
      if (take.on === 'hill' && hill.sky) {
        hill.sky = undefined
        hill.air.turn(SKIES[SKY[this.act]!]!, SKIES[SKY[this.act]!]!, 0)
      }
    }
    view.acting = true
    const { k, t } = shot, ease = k * k * (3 - 2 * k), line = SCENES[shot.scene][shot.n]!
    this.speaks(line, t, view.heroes)
    take.also?.(this, k, dt, t)
    view.extras = take.crowd?.(k, this.clock) ?? []
    if (this.bugs.length) hill.swarm = this.bugs
    else hill.swarm = []
    for (const [i, o] of view.heroes.entries()) {
      const part = take.cast?.[i]
      o.visible = !!part
      if (!part) continue
      const x = part.x + (part.go ?? 0) * t, z = part.z ?? (take.on === 'hill' ? 0 : -1.4)
      o.position.set(x, take.on === 'hill' ? hill.high(x, z) : -(part.y ?? 28) - 1.5, z)
      o.rotation.set(0, part.yaw ?? 0, 0)
      o.pose = part.pose ?? 'free'
      o.mood = part.mood ?? 'brave'
      const speaks = line.who === 'both' || line.who === (i ? 'bramble' : 'marrow')
      if (speaks) o.mood = line.mood
      if (fresh) for (let n = 0; n < 12; n++) o.update(.05)
      o.update(dt, { speed: part.go ? part.go / 2.6 : 0 })
    }
    if (view instanceof Under) view.light(take.cast)
    const at = (n: number) => take.from[n]! + (take.to[n]! - take.from[n]!) * ease
    camera.fov = take.fov ?? (take.on === 'hill' ? 30 : 28)
    // Cinema frames are wide: on a narrower screen we step back.
    const back = Math.max(1, 1.5 / aspect)
    this.eye.set(at(3), at(4), at(5))
    camera.position.set(at(0), at(1), at(2)).sub(this.eye).multiplyScalar(back).add(this.eye)
    camera.lookAt(this.eye)
    // Faces stay above the words.
    camera.setViewOffset(aspect * 1000, 1000, 0, line.who === 'narrator' ? 40 : 105, aspect * 1000, 1000)
    if (view === hill) hill.air.follow(at(3), -8, Math.max(-60, at(5)))
    if (view instanceof Under) view.update(dt, part, { x: 0, y: 0, ahead: [...(take.cast ?? []).flatMap(one => one ? [{ x: one.x + (one.go ?? 0) * t, y: (one.y ?? 28) - .8, r: 3.3 }] : []), ...(take.hollow ?? [])] })
    else view.update(dt, part)
    stage?.render(ms)
  }
  dispose() {
    this.closed = true
    this.stage?.dispose()
    this.hill?.dispose()
    this.under?.dispose()
    now = {}
  }
}

/** While people are still in the lobby: make the shaders of the first act, so that the game opens in a few seconds on any computer. Returns how to stop. */
export function rehearse(act: number, { tv, tier }: { tv: boolean; tier?: Tier }) {
  let stopped = false
  const run = async () => {
    const f = new Furrow(1, 0, { bots: 0, skill: 1, act }), hill = new Hill(f, {}), under = new Under(f, { team: tv ? -1 : 0 })
    let stage: Stage | undefined
    try {
      stage = await createStage({ canvas: document.createElement('canvas'), scene: hill.scene, camera: hill.camera, sun: hill.air.sun, look: hill.look, tv, tier })
      if (stopped) return
      hill.reflect(stage.renderer)
      under.reflect(stage.renderer)
      await stage.rehearse()
      if (stopped) return
      stage.cut({ scene: under.scene, camera: under.camera, look: under.look })
      await stage.rehearse()
    } finally {
      stage?.dispose()
      hill.dispose()
      under.dispose()
    }
  }
  const soon = setTimeout(() => void run().catch(() => {}), 500)
  return () => {
    stopped = true
    clearTimeout(soon)
  }
}
