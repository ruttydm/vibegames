/** The picture: the town, the sky and everything that moves through it. It decides nothing. */
import { LinearSRGBColorSpace, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { WHEEL } from '../land'
import { cabinAt, jibAt } from '../rides'
import { wind } from '../air'
import { Aviary } from './birds'
import { Crowd } from './folk'
import { Effects } from './fx'
import { air } from './ink'
import { hourAt, Sky } from './sky'
import { Things } from './things'
import { buildTown } from './town'

/** How much a computer can take. It starts in the middle and finds its own step. */
export interface Step { dots: number; shadow: number; reach: number; far: number }
export const STEPS: Step[] = [
  { dots: .7, shadow: 0, reach: 40, far: 420 },
  { dots: .85, shadow: 1024, reach: 42, far: 520 },
  { dots: 1, shadow: 1024, reach: 55, far: 640 },
  { dots: 1.5, shadow: 2048, reach: 65, far: 820 },
  { dots: 2, shadow: 2048, reach: 75, far: 960 }
]
export class View {
  readonly renderer: WebGLRenderer
  readonly scene = new Scene()
  readonly sky: Sky
  readonly birds: Aviary
  readonly crowd = new Crowd()
  readonly things = new Things()
  readonly fx = new Effects()
  /** The one that took the last picture */
  camera: PerspectiveCamera = new PerspectiveCamera()
  private town
  private step: Step
  private w = 1
  private h = 1
  private ratio = 1
  /** Frame times, for finding the right step */
  private slow = 0
  private quick = 0
  private beat = 0
  private best: number

  constructor(private canvas: HTMLCanvasElement, public level: number, touch: boolean) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false })
    this.renderer.outputColorSpace = LinearSRGBColorSpace
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    this.step = STEPS[level]!
    this.best = STEPS.length - 1
    this.sky = new Sky(this.step.reach, this.step.shadow, touch)
    this.town = buildTown(touch)
    this.birds = new Aviary(40)
    this.scene.add(this.sky.group, this.town.group, this.birds.group, this.crowd.group, this.things.group, this.fx.group)
    this.apply()
  }
  get aspect() {
    return this.w / this.h
  }
  private apply() {
    const { step, renderer, sky } = this, ratio = Math.min(step.dots, Math.max(1, this.ratio) * Math.min(1, step.dots))
    renderer.setPixelRatio(ratio)
    renderer.setSize(this.w, this.h, false)
    sky.detail(step.reach, step.shadow)
  }
  size(w: number, h: number, ratio: number) {
    if (w < 2 || h < 2 || (w === this.w && h === this.h && ratio === this.ratio)) return
    Object.assign(this, { w, h, ratio })
    this.apply()
  }
  /** One step down when it stutters, and up when there is plenty of time left */
  private judge(ms: number) {
    // The first seconds are for the shaders, and a long gap was somebody in another tab
    if (++this.beat < 90 || ms > 400) return
    this.slow = this.slow * .97 + (ms > 24 ? .03 : 0)
    this.quick = this.quick * .995 + (ms < 17.6 ? .005 : 0)
    const go = this.slow > .55 && this.level > 0 ? -1 : this.quick > .93 && this.level < this.best ? 1 : 0
    if (!go) return
    // What was too much once stays too much
    if (go < 0) this.best = this.level - 1
    this.level += go
    this.step = STEPS[this.level]!
    this.beat = this.slow = this.quick = 0
    this.apply()
  }
  /** Draw it. `near` is what the picture is about; the shadows are sharpest there. */
  draw(camera: PerspectiveCamera, near: { x: number; y: number; z: number }, t: number, ms: number) {
    const { moving } = this.town, [wx, wz] = wind(t)
    air.uWind.value = [wx, wz]
    this.camera = camera
    camera.updateMatrixWorld()
    this.sky.update(t, camera, near, this.step.far)
    moving.boats.forEach((boat, i) => {
      boat.position.y = -3 + Math.sin(t * .9 + i * 1.7) * .14
      boat.rotation.z = Math.sin(t * .7 + i * 2.3) * .035
      boat.rotation.x = Math.sin(t * .8 + i) * .025
    })
    const a = t / WHEEL.round * Math.PI * 2
    moving.wheel.rotation.z = a
    moving.cabins.children.forEach((cabin, i) => {
      const [x, y, z] = cabinAt(i, t)
      cabin.position.set(x, y, z)
      cabin.rotation.z = Math.sin(t * 1.1 + i) * .06
    })
    moving.sails.rotation.z = t * .32 + Math.sin(t / 61) * 2
    moving.jib.rotation.y = jibAt(t)
    const hour = hourAt(t)
    for (const hand of moving.hands[0]) hand.rotation.z = -hour / 12 * Math.PI * 2
    for (const hand of moving.hands[1]) hand.rotation.z = -(hour % 1) * Math.PI * 2
    moving.lights.visible = this.sky.night > .25
    this.renderer.render(this.scene, camera)
    this.judge(ms)
  }
  dispose() {
    this.town.dispose()
    this.scene.traverse((o) => {
      const it = o as { geometry?: { dispose: () => void }; material?: { dispose: () => void }; dispose?: () => void }
      it.geometry?.dispose()
      it.material?.dispose()
    })
    this.renderer.dispose()
  }
}
