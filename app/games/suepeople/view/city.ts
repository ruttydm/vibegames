/** The city: four neighbourhoods between two head offices. Whoever buys from a company stands on its side, in its colour. */
import { Matrix4, Scene, type InstancedMesh } from 'three'
import { LEANS } from '../rules'
import type { Folk, SueView } from '../engine'
import { building, cloud, Flock, house, person, Pile, robot, seeded, somebody, stand, TEAM, tree, worker, type Looks } from './blocks'
import { rocket } from './rocket'
import { light, looking, sky, type Shown } from './stage'

const X = 2.85, NORTH = -3.1, SOUTH = 3.1, HOME = 9.1
/** The middle of each neighbourhood */
export const MIDDLE = [[-X, NORTH], [X, NORTH], [-X, SOUTH], [X, SOUTH]] as const
const PLATE = [5.1, 5.1] as const

/** Where somebody stands: on the left for the one company, on the right for the other, and at the back for nobody */
function spotOf(i: number, at: number): [number, number] {
  const hood = Math.floor(i / LEANS.length), n = i % LEANS.length, [x, z] = MIDDLE[hood]!, roll = seeded(i + 40)
  roll()
  const wobble = (roll() - 0.5) * 0.12, deep = (roll() - 0.5) * 0.14
  if (at < 0) return [x - 2.05 + n * 0.455 + wobble, z + 0.35 + deep]
  const column = n % 5, row = Math.floor(n / 5)
  return [x + (at ? 1 : -1) * (0.38 + column * 0.43) + wobble, z + 1.15 + row * 0.72 + deep]
}

export class City implements Shown {
  scene = new Scene()
  camera = looking([0, 17.4, 17.2], [0, 0, 0.55], 31, 1.62)
  private folk: { x: number; z: number; looks: Looks; own: Looks[]; joy: number; at: number }[] = []
  private flock = new Flock(this.scene, 1400)
  private rockets: (InstancedMesh | undefined)[] = [undefined, undefined]
  private built = ['', '']
  private crowd: { side: number; n: number; looks: Looks }[] = []
  private view?: SueView
  private shake = 0
  /** The city's clock on this screen */
  time = 0

  constructor(private still: boolean) {
    const { scene } = this, pile = new Pile(), white = new Pile()
    sky(scene, '#1157c8', '#8cc6fb')
    light(scene, { reach: 13 })
    const roll = seeded(5)
    for (let x = -20; x <= 20; x++) for (let z = -11; z <= 11; z++) {
      const edge = Math.max(Math.abs(x) - 18.6, Math.abs(z) - 10, Math.abs(x) + Math.abs(z) - 26)
      if (edge > roll() * 1.5) continue
      pile.add(undefined, x * 0.6, -0.3, z * 0.6, 0.6, 0.6, 0.6, '#aebbd2', 0.05)
      for (let y = 1; y < 5; y++) if (edge > -3.5 - y && edge < 2 - y * 0.8) pile.add(undefined, x * 0.6, -0.3 - y * 0.6, z * 0.6, 0.6, 0.6, 0.6, ['#8d9dbd', '#7c8db1', '#6c7da3', '#5d6e95'][y - 1]!)
    }
    for (let x = -14; x <= 14; x++) if (x % 2) pile.add(undefined, x * 0.6, 0.01, 0, 0.32, 0.03, 0.09, '#fff')
    for (let z = -8; z <= 8; z++) if (z % 2) pile.add(undefined, 0, 0.01, z * 0.6, 0.09, 0.03, 0.32, '#fff')
    const grounds = ['#7cc06a', '#dfe5ef', '#a8cf7e', '#4b3a8c']
    MIDDLE.forEach(([x, z], hood) => {
      pile.add(undefined, x, 0.05, z, PLATE[0], 0.2, PLATE[1], '#f3f5f9', 0)
      for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) pile.add(undefined, x + (a - 7.5) * 0.305, 0.13, z + (b - 7.5) * 0.305, 0.305, 0.14, 0.305, grounds[hood]!, 0.05)
    })
    const [campus, banks, town, arcade] = MIDDLE
    building(pile, campus[0], campus[1] - 1.45, 12, 4, 5, '#b9543a', '#ffe9b0', '#8c3a28')
    building(pile, campus[0], campus[1] - 1.35, 3, 5, 9, '#c8654a', '#ffe9b0', '#f4f1ea')
    tree(pile, campus[0] - 2.15, campus[1] - 0.6)
    tree(pile, campus[0] + 2.15, campus[1] - 0.6, 1.1)
    building(pile, banks[0] - 1.2, banks[1] - 1.4, 4, 4, 14, '#27406f', '#9fd0ff', '#ffcf21')
    building(pile, banks[0] + 0.5, banks[1] - 1.6, 5, 4, 10, '#e9edf5', '#4f86d8', '#27406f')
    building(pile, banks[0] + 1.85, banks[1] - 1.1, 3, 3, 6, '#3b5c97', '#ffe08a', '#ffcf21')
    house(pile, town[0] - 1.55, town[1] - 1.5, '#f6dfb4', '#c8553d')
    house(pile, town[0] + 0.1, town[1] - 1.75, '#e8b9a6', '#5f7fb5')
    house(pile, town[0] + 1.7, town[1] - 1.35, '#fbf3df', '#7a9a4a')
    building(pile, arcade[0], arcade[1] - 1.5, 12, 4, 6, '#6a3fd0', '#ff5fb0', '#2c1f63')
    for (const x of [-1.95, 1.95]) {
      pile.add(undefined, arcade[0] + x, 0.65, arcade[1] - 0.45, 0.5, 0.95, 0.5, '#ff5fb0')
      pile.add(undefined, arcade[0] + x, 0.85, arcade[1] - 0.18, 0.36, 0.3, 0.04, '#8ef0ff')
    }
    for (const side of [0, 1]) for (let a = -13; a <= 13; a++) for (let b = -13; b <= 13; b++) {
      const far = Math.hypot(a, b)
      if (far < 13) pile.add(undefined, (side ? 1 : -1) * HOME + a * 0.14, 0.1, b * 0.14 - 0.6, 0.14, 0.22, 0.14, far > 10.6 && far < 12.2 ? TEAM[side]! : '#fbfbfd', 0.03)
    }
    for (const [x, y, z, size] of [[-12, -4.5, -8, 0.8], [11, -5, -9, 0.9], [-10, -5, 7.5, 0.5], [11, -5, 8, 0.5]] as const) cloud(white, x, y, z, size)
    pile.build(scene)
    white.build(scene, undefined, false)
    for (const side of [0, 1]) for (let n = 0; n < 3; n++) this.crowd.push({ side, n, looks: worker(side, n) })
  }
  set(view: SueView) {
    const fresh = !this.folk.length || view.month === 1 && view.folk.every(({ at }) => at === -1)
    this.view = view
    view.folk.forEach((one: Folk, i) => {
      const own = somebody(i), [x, z] = spotOf(i, one.at)
      if (fresh || !this.folk[i]) this.folk[i] = { x, z, looks: own, own: [own, ...TEAM.map(shirt => ({ ...own, shirt, hat: shirt }))], joy: 0, at: one.at }
      const now = this.folk[i]!
      if (now.at !== one.at) {
        now.at = one.at
        now.joy = one.at === -1 ? 0 : 3.2
      }
      now.looks = now.own[one.at + 1]!
    })
    view.sides.forEach(({ features }, side) => {
      const parts = Object.values(features).reduce((sum, version) => sum + version, 0), key = `${parts}`
      if (key === this.built[side]) return
      this.built[side] = key
      const old = this.rockets[side], pile = new Pile()
      old?.removeFromParent()
      old?.dispose()
      rocket(pile, stand(new Matrix4(), (side ? 1 : -1) * HOME, 0.2, -0.6, side ? -0.45 : 0.45, 0.56), TEAM[side]!, { to: parts ? Math.min(1.01, 0.24 + parts / 13) : 0.13 })
      this.rockets[side] = pile.build(this.scene)
    })
  }
  frame(dt: number, now: number) {
    const { flock, view } = this, quick = this.still ? 99 : 1
    flock.begin()
    for (const [i, one] of this.folk.entries()) {
      const [x, z] = spotOf(i, one.at), dx = x - one.x, dz = z - one.z, far = Math.hypot(dx, dz), go = Math.min(far, 1.7 * dt * quick), walking = far > 0.02
      if (walking) {
        one.x += dx / far * go
        one.z += dz / far * go
      } else one.joy = Math.max(0, one.joy - dt)
      const happy = !walking && one.joy > 0, hop = happy && !this.still ? Math.abs(Math.sin(now / 130 + i)) * 0.22 : 0
      person(flock, one.x, 0.2 + hop, one.z, walking ? Math.atan2(dx, dz) : Math.sin(i * 7) * 0.35, one.looks, { size: 0.088, step: walking && !this.still ? now / 75 + i : undefined, arms: happy })
    }
    for (const { side, n, looks } of this.crowd) {
      const sway = this.still ? 0 : now / 2600 + n * 2.1 + side, x = (side ? 1 : -1) * HOME + Math.cos(sway) * 1.45, z = -0.6 + Math.sin(sway) * 1.45
      person(flock, x, 0.2, z, -sway, n ? looks : { ...looks, hat: '#ffcc22' }, { size: 0.105, step: this.still ? undefined : now / 110 })
    }
    this.shake = Math.max(0, this.shake - dt)
    for (const { by, hood, left, lands, state, until } of view?.robots ?? []) {
      const [hx, hz] = MIDDLE[hood]!, part = Math.min(1, Math.max(0, (this.time - left) / (lands - left))), start = (by ? 1 : -1) * (HOME - 1.4)
      for (let i = 0; i < 12; i++) {
        const roll = seeded(i + 3), a = roll() * 6.3, d = 0.5 + roll() * 1.5
        let x = start + (i % 3) * 0.3 * (by ? 1 : -1) + (hx - start) * part, z = (Math.floor(i / 3) - 1.5) * 0.32 + (hz + 1.4) * Math.max(0, part * 2.2 - 1.2), y = 0.05
        if (state === 'there') {
          const turn = this.still ? a : a + now / 900 * (i % 2 ? 1 : -1)
          x = hx + Math.cos(turn) * d * 1.1
          z = hz + 1.3 + Math.sin(turn) * d * 0.55
          y = 0.2
        } else if (state === 'bounced') {
          // Out they go.
          const fly = 1 - Math.max(0, until - this.time) / 5000
          x += (by ? 1 : -1) * fly * 7
          y += Math.sin(Math.min(1, fly) * Math.PI) * (2 + i % 4)
        }
        robot(flock, x, y, z, state === 'there' ? now / 300 + i : by ? -Math.PI / 2 : Math.PI / 2, this.still ? 0 : now / 70 + i, 0.085)
      }
    }
    flock.end()
  }
  /** Somebody who just changed their mind: the last few, for a balloon with their reason */
  talking(now: number) {
    return (this.view?.folk ?? []).flatMap((one, i) => one.why && one.since > 0 && now - one.since < 3600 ? [{ ...one, i, x: this.folk[i]!.x, z: this.folk[i]!.z }] : []).sort((a, b) => b.since - a.since).slice(0, 4)
  }
}
export const LABELS = MIDDLE.map(([x, z]) => [x, 0.25, z + PLATE[1] / 2 + 0.06] as const)
export const HOMES = [[-HOME, 0.2, 1.6], [HOME, 0.2, 1.6]] as const
