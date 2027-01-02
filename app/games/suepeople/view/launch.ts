/** The end of the year: both companies take off, and the one that is worth the most gets the furthest. */
import { Group, Matrix4, Scene, type PerspectiveCamera } from 'three'
import type { Side } from '../engine'
import { cloud, Flock, Pile, seeded, shine, stand, TEAM } from './blocks'
import { rocket } from './rocket'
import { light, looking, sky, type Shown } from './stage'

export class Launch implements Shown {
  scene = new Scene()
  camera: PerspectiveCamera = looking([0, 1, 25], [0, 1, 0], 32, 1.62)
  private ships = [new Group(), new Group()]
  private fire = new Flock(this.scene, 700, shine(), false)
  private sky = new Group()
  /** How far each of them is now, from 0 to 1 */
  height = [0, 0]
  /** Where they go */
  goal = [0, 0]
  constructor(private calm: boolean) {
    const { scene } = this, white = new Pile()
    sky(scene, '#0b2f86', '#ffb27a')
    light(scene, { warm: '#ffe6c4', power: 3, from: [-8, 10, 14], reach: 15 })
    for (const [x, y, z, size] of [[-12, -5, -3, 0.6], [2.5, -6.2, -2, 0.62], [11, -5.6, -2, 0.7], [-6, -7, 2, 0.5], [9, 5.3, -14, 0.6], [-14, 6, -12, 0.6], [6.5, -7, 3, 0.5], [0, 9, -6, 0.5], [-9, 13, -4, 0.6], [12, 16, -8, 0.7]] as const) cloud(white, x, y, z, size)
    white.build(this.sky, undefined, false)
    scene.add(this.sky, ...this.ships)
  }
  set(sides: Side[], bugs: readonly number[]) {
    this.ships.forEach((ship, side) => {
      ship.clear()
      const pile = new Pile()
      rocket(pile, stand(new Matrix4(), 0, 0, 0, side ? -0.5 : 0.5, 0.95), TEAM[side]!, { to: 1.01, holes: bugs[side] })
      pile.build(ship)
    })
    this.height = [0, 0]
  }
  frame(dt: number, now: number) {
    const { fire } = this
    fire.begin()
    this.ships.forEach((ship, side) => {
      const go = this.goal[side]! - this.height[side]!
      this.height[side]! += this.calm ? go : Math.sign(go) * Math.min(Math.abs(go), dt * 0.16)
      const rattle = this.calm ? 0 : Math.sin(now / 31 + side) * 0.03, x = (side ? 1 : -1) * 4.4, y = -5.6 + this.height[side]! * 7.4
      ship.position.set(x + rattle, y, 0)
      if (this.height[side]! < 0.01) return
      for (let i = 0; i < 300; i++) {
        const roll = seeded(i + side * 400 + (this.calm ? 0 : Math.floor(now / 55) * 31)), k = roll(), wide = (1 - k) * 0.7 + 0.1, turn = roll() * 6.3, far = Math.sqrt(roll()) * wide, size = 0.24 * (1.2 - k)
        fire.add(undefined, x + Math.cos(turn) * far, y - k * 2.6, Math.sin(turn) * far, size, size * 1.2, size, k < 0.25 ? '#fff3b0' : k < 0.6 ? '#ffb020' : '#f2541b')
      }
    })
    if (!this.calm) this.sky.position.y = -((now / 700) % 24) * Math.max(...this.height) * 0.3
    fire.end()
  }
}
