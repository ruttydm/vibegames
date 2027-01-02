/** The two places where both companies meet: the court, and the office of a big customer. */
import { Matrix4, Scene } from 'three'
import { Flock, person, Pile, seeded, somebody, stand, TEAM, worker, type Looks } from './blocks'
import { board, light, looking, sky, type Shown } from './stage'

const suit = (side: number, n: number): Looks => ({ ...worker(side, n), shirt: '#20263c', tie: TEAM[side]! })

export class Court implements Shown {
  scene = new Scene()
  camera = looking([0, 5.3, 13.6], [0, 1.45, 0], 34, 1.9)
  private flock = new Flock(this.scene, 420)
  private sign: (text: string) => void
  /** Who waves their arms */
  excited = -1
  /** Folders on the table of each side */
  folders = [false, false]
  private hit = 0
  constructor(private calm: boolean) {
    const { scene } = this, pile = new Pile(), wood = '#a5582c', dark = '#6e3217', pale = '#d08a4e'
    sky(scene, '#3b1a12', '#5a2a1a')
    light(scene, { warm: '#ffe2b4', power: 2.9, from: [-7, 13, 11], reach: 12, sky: '#ffe9d0', ground: '#8a5a44', fill: 1.5 })
    for (let x = -20; x <= 20; x++) for (let z = -6; z <= 14; z++) pile.add(undefined, x * 0.6, -0.15, z * 0.6, 0.6, 0.3, 0.6, Math.abs(x) < 2 ? '#b3261e' : (x + z) % 2 ? '#e9d9bd' : '#dcc7a2', 0.04)
    for (let x = -20; x <= 20; x++) for (let y = 0; y < 14; y++) pile.add(undefined, x * 0.6, 0.3 + y * 0.6, -3.9, 0.6, 0.6, 0.4, x % 4 === 0 ? dark : y === 6 ? pale : wood, 0.1)
    for (let x = -6; x <= 6; x++) for (let y = 0; y < 6; y++) pile.add(undefined, x * 0.45, 0.22 + y * 0.45, -1.7, 0.45, 0.45, 0.9, y === 5 ? pale : x % 3 === 0 ? dark : wood, 0.08)
    board(scene, stand(new Matrix4(), 0, 2.22, -1.235), 3.6, 0.46, '#f6ead2', '#5a2413')('Court of Big Feelings')
    this.sign = board(scene, stand(new Matrix4(), 0, 5.2, -3.66), 6, 0.85, '#1d0f0b', '#ffcf21')
    pile.add(undefined, 1.5, 2.83, -1.5, 0.6, 0.14, 0.6, dark)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) for (let y = 0; y < 2; y++) pile.add(undefined, side * 4.05 + (i - 2.5) * 0.45, 0.25 + y * 0.45, 1.9, 0.45, 0.45, 0.8, y ? pale : TEAM[side < 0 ? 0 : 1]!, 0.06)
      for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) pile.add(undefined, side * (4.1 + i * 0.95), 0.35 + row * 0.5, -1.5 - row * 0.95, 0.95, 0.7 + row, 0.5, wood)
    }
    pile.build(scene)
  }
  say(text: string) {
    this.sign(text)
  }
  bang() {
    this.hit = 1.1
  }
  frame(dt: number, now: number) {
    const { flock } = this, beat = this.calm ? 0 : now / 400
    this.hit = Math.max(0, this.hit - dt)
    flock.begin()
    person(flock, 0, 1.75, -2.3, Math.sin(beat / 5) * 0.25, { shirt: '#17171d', skin: '#f1c27d', hair: '#f4f1ea', legs: '#17171d', wig: true, glasses: true }, { size: 0.29 })
    const swing = this.hit > 0 && !this.calm ? Math.abs(Math.sin(this.hit * 9)) : 0.55, gavel = stand(new Matrix4(), 2.15, 3.1, -1.55, 0.2, 1, 0, 1.35 - swing * 1.5)
    flock.add(gavel, 0, 0.4, 0, 0.13, 1.1, 0.13, '#d08a4e')
    flock.add(gavel, 0, 1, 0, 0.95, 0.48, 0.48, '#6e3217')
    for (const side of [0, 1]) {
      const way = side ? 1 : -1
      person(flock, way * 3.6, 0.25, 1, -way * 0.5, suit(side, 1), { size: 0.24, arms: this.excited === side })
      person(flock, way * 4.95, 0.15, 1.05, -way * 0.4, suit(side, 2), { size: 0.21 })
      if (this.folders[side]) {
        const at = stand(new Matrix4(), way * 3.4, 1.35, 2.1, 0, 1, -0.35)
        flock.add(at, 0, 0, 0, 0.9, 0.95, 0.06, '#fff')
        flock.add(at, 0, 0, 0.04, 0.8, 0.85, 0.04, TEAM[side]!)
        flock.add(at, 0, 0.1, 0.08, 0.5, 0.08, 0.02, '#fff')
        flock.add(at, 0, -0.1, 0.08, 0.5, 0.08, 0.02, '#fff')
      }
      for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) {
        const n = side * 8 + row * 4 + i, loud = this.excited >= 0 && seeded(n + Math.floor(beat / 3))() > 0.6
        person(flock, way * (4.1 + i * 0.95), 0.45 + row * 0.85 + (loud && !this.calm ? Math.abs(Math.sin(beat * 2 + n)) * 0.08 : 0), -1.95 - row * 0.95, -way * 0.45 + Math.sin(beat / 4 + n) * 0.2, somebody(n + 3), { size: 0.19, arms: loud })
      }
    }
    flock.end()
  }
}

/** The customer sits at the far end of a long table, and both companies talk at the same time. */
export class Meeting implements Shown {
  scene = new Scene()
  camera = looking([0, 5.6, 12.6], [0, 0.1, 0], 36, 1.9)
  private flock = new Flock(this.scene, 300)
  private sign: (text: string) => void
  customer = 0
  /** How many signs went up for each side */
  signs = [0, 0]
  winner = -1
  constructor(private calm: boolean) {
    const { scene } = this, pile = new Pile()
    sky(scene, '#12336b', '#8cc6fb')
    light(scene, { warm: '#fff4e2', power: 2.8, from: [-6, 13, 10], reach: 12 })
    for (let x = -20; x <= 20; x++) for (let z = -6; z <= 14; z++) pile.add(undefined, x * 0.6, -0.15, z * 0.6, 0.6, 0.3, 0.6, (x + z) % 2 ? '#2b62c9' : '#2a5cbd', 0.03)
    // Windows over the city
    for (let x = -20; x <= 20; x++) for (let y = 0; y < 14; y++) if (y < 2 || y > 9 || x % 7 === 0) pile.add(undefined, x * 0.6, 0.3 + y * 0.6, -4.4, 0.6, 0.6, 0.4, '#e9edf5', 0.03)
    const roll = seeded(21)
    for (let i = 0; i < 26; i++) {
      const high = 2 + Math.floor(roll() * 9), x = (i - 12.5) * 1.05
      for (let y = 0; y < high; y++) pile.add(undefined, x, y * 0.6 - 1, -9 - roll(), 0.95, 0.6, 0.8, y % 2 ? '#3b5c97' : '#4f74b5', 0.1)
    }
    for (let x = -5; x <= 5; x++) for (let z = 0; z < 4; z++) pile.add(undefined, x * 0.6, 1, -0.9 + z * 0.6, 0.6, 0.25, 0.6, '#f0c187', 0.05)
    for (const x of [-2.9, 2.9]) for (const z of [-0.8, 0.8]) pile.add(undefined, x, 0.45, z, 0.25, 0.9, 0.25, '#a8703e')
    this.sign = board(scene, stand(new Matrix4(), 0, 4.9, -4.15), 6, 0.85, '#14213d', '#ffcf21')
    pile.build(scene)
  }
  say(text: string) {
    this.sign(text)
  }
  frame(_: number, now: number) {
    const { flock } = this, beat = this.calm ? 0 : now / 400
    flock.begin()
    const boss: Looks = { ...somebody(this.customer * 13 + 50), shirt: '#7a5ae0', tie: '#ffcf21', glasses: this.customer % 2 === 0, hat: this.customer % 3 === 1 ? '#14213d' : undefined }
    person(flock, 0, 0.75, -2.2, this.winner >= 0 ? (this.winner ? 0.6 : -0.6) : Math.sin(beat / 4) * 0.3, boss, { size: 0.3, arms: this.winner >= 0 })
    for (const side of [0, 1]) for (let n = 0; n < 3; n++) {
      const way = side ? 1 : -1, won = this.winner === side, x = way * (3.9 + (n % 2) * 1.15), z = -1.3 + n * 1.15
      person(flock, x, won && !this.calm ? Math.abs(Math.sin(beat * 2.4 + n)) * 0.3 : 0, z, -way * 1.1, n ? suit(side, n) : { ...suit(side, n), hat: TEAM[side]! }, { size: 0.215, arms: won || n < this.signs[side]! })
      // A sign for every thing they got right
      if (n < this.signs[side]!) {
        flock.add(undefined, x, 2.95, z, 0.08, 0.9, 0.08, '#a8703e')
        flock.add(undefined, x, 3.6, z, 0.75, 0.7, 0.1, '#ffcf21')
        flock.add(stand(new Matrix4(), x - 0.12, 3.52, z + 0.07, 0, 1, 0, 0.75), 0, 0, 0, 0.11, 0.28, 0.05, '#151a2e')
        flock.add(stand(new Matrix4(), x + 0.1, 3.62, z + 0.07, 0, 1, 0, -0.6), 0, 0, 0, 0.11, 0.5, 0.05, '#151a2e')
      }
    }
    for (let i = 0; i < 4; i++) flock.add(undefined, -1.8 + i * 1.2, 1.15, 0.4 - (i % 2) * 0.9, 0.5, 0.04, 0.66, '#fff')
    flock.end()
  }
}
