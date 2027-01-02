/** Somebody's office at night, with torches. The burglar and the owner see the same rooms. */
import { BufferAttribute, BufferGeometry, Matrix4, Mesh, MeshBasicMaterial, Scene, type InstancedMesh } from 'three'
import { DEEP, DOOR, spot, WIDE, type Floor } from '../floor'
import { ANGLE, CELL, COPY, middle, officeOf, reach, SIGHT, type Office, type Pulse } from '../heist'
import { FEATURE, type Feature } from '../rules'
import { Flock, person, Pile, stand, TEAM, tree, worker, type Looks } from './blocks'
import { light, looking, sky, type Shown } from './stage'

const LEFT = WIDE * CELL / 2, TOP = DEEP * CELL / 2, RAYS = 28
export interface Cast { /** Whose office */ side: 0 | 1; thief: { x: number; y: number; run: boolean }; guards: Pulse['guards']; copying: number; prints: [number, number][]; alarm: boolean; owner: boolean }

export class Night implements Shown {
  scene = new Scene()
  camera = looking([0, 19.5, 12.6], [0, -0.4, 0.7], 38, 1.75)
  office!: Office
  private still: InstancedMesh[] = []
  private flock = new Flock(this.scene, 260)
  private cones: Mesh<BufferGeometry, MeshBasicMaterial>[] = []
  private shown = new Map<number, { x: number; y: number; look: number; walk: number }>()
  private thief: Looks
  private heading = 0
  private was = { x: 0, y: 0 }
  private walked = 0
  cast?: Cast

  constructor(private calm: boolean) {
    sky(this.scene, '#050b18', '#0b1a3a')
    light(this.scene, { warm: '#a9c0ff', power: 2, from: [-6, 16, 6], reach: 14, sky: '#8fa6e8', ground: '#2a3450', fill: 2 })
    for (let i = 0; i < 2; i++) {
      const shape = new BufferGeometry(), cone = new Mesh(shape, new MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.55, depthWrite: false }))
      shape.setAttribute('position', new BufferAttribute(new Float32Array((RAYS + 1) * 3), 3))
      shape.setIndex(Array.from({ length: RAYS - 1 }, (_, n) => [0, n + 2, n + 1]).flat())
      cone.frustumCulled = false
      cone.renderOrder = 2
      this.cones.push(cone)
      this.scene.add(cone)
    }
    this.thief = { ...worker(0, 4), shirt: '#f4f1ea', legs: '#2a2f45', hair: '#15161c' }
  }
  /** Rooms you haven't been in don't say what they are. */
  build(floor: Pick<Floor, 'bugs'> & { rooms: number[][] }, known: (Feature | null)[], side: 0 | 1, door: boolean) {
    for (const mesh of this.still) {
      mesh.removeFromParent()
      mesh.dispose()
    }
    const plain: Floor = { rooms: floor.rooms.map(cells => ({ feature: 'chat', cells, version: 1 })), bugs: floor.bugs, guards: [[0, 0], [0, 0]] }
    const office = this.office = officeOf(plain), pile = new Pile(), { owner } = office.plan, wall = side ? '#1d6b5a' : '#8a3f22'
    for (let cell = 0; cell < WIDE * DEEP; cell++) {
      const [cx, cy] = spot(cell), feature = owner[cell]! >= 0 ? known[owner[cell]!] : undefined, ground = feature ? FEATURE[feature].ink : owner[cell]! >= 0 ? '#3d5077' : '#59729c'
      if (floor.bugs.includes(cell)) {
        for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) {
          const deep = a > 0 && a < 4 && b > 0 && b < 4
          pile.add(undefined, cx * CELL + 0.3 + a * 0.6 - LEFT, deep ? -0.75 : -0.15, cy * CELL + 0.3 + b * 0.6 - TOP, 0.6, 0.3, 0.6, deep ? '#05070d' : a % 2 === b % 2 ? '#59729c' : '#50688f')
        }
        continue
      }
      for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) pile.add(undefined, cx * CELL + 0.3 + a * 0.6 - LEFT, -0.15, cy * CELL + 0.3 + b * 0.6 - TOP, 0.6, 0.3, 0.6, ground, (a + b) % 2 ? 0.2 : 0.02)
    }
    for (const { x, y, to, down } of office.walls) {
      const long = to - (down ? y : x), px = down ? x : x + long / 2, pz = down ? y + long / 2 : y
      pile.add(undefined, px - LEFT, 0.55, pz - TOP, down ? 0.2 : long + 0.2, 1.1, down ? long + 0.2 : 0.2, wall, 0)
      pile.add(undefined, px - LEFT, 1.14, pz - TOP, down ? 0.26 : long + 0.26, 0.1, down ? long + 0.26 : 0.26, '#e8f0fb', 0)
    }
    office.desks.forEach(({ x, y, size }, i) => {
      const px = x - LEFT, pz = y - TOP
      if (i % 5 === 4) {
        pile.add(undefined, px, 0.3, pz, 0.7, 0.6, 0.7, '#e9edf3')
        return tree(pile, px, pz, 1.25, 0.5)
      }
      pile.add(undefined, px, 0.58, pz, size * 2, 0.12, size * 2, '#d9a066')
      for (const a of [-0.42, 0.42]) for (const b of [-0.42, 0.42]) pile.add(undefined, px + a, 0.27, pz + b, 0.1, 0.55, 0.1, '#8c5a34')
      pile.add(undefined, px, 0.88, pz - 0.15, 0.7, 0.48, 0.08, '#15161c')
      pile.add(undefined, px, 0.88, pz - 0.1, 0.6, 0.38, 0.03, '#7fb8ff')
    })
    office.boards.forEach(({ x, y }, i) => {
      const feature = known[i], px = x - LEFT, pz = y - TOP
      for (const a of [-0.75, 0.75]) pile.add(undefined, px + a, 0.5, pz - 0.95, 0.1, 1, 0.1, '#c98a52')
      pile.add(undefined, px, 1.1, pz - 0.95, 1.9, 1.15, 0.1, '#f4f1ea', 0)
      pile.add(undefined, px, 1.1, pz - 0.88, 1.66, 0.9, 0.05, feature ? FEATURE[feature].ink : '#1a4bd0', 0)
      for (let line = 0; line < 3; line++) pile.add(undefined, px - 0.2 + line * 0.1, 1.35 - line * 0.24, pz - 0.84, 0.9 - line * 0.2, 0.08, 0.03, '#fff', 0)
    })
    if (door) {
      const { x } = middle(DOOR)
      pile.add(undefined, x - LEFT, -0.1, TOP + 0.9, 3, 0.2, 1.6, '#3ee08f', 0.04)
    }
    this.still = [pile.build(this.scene)]
    this.shown.clear()
  }
  /** Nobody jumps: everything glides to where the server says it is. */
  frame(dt: number, now: number) {
    const { cast, flock, office } = this
    flock.begin()
    for (const cone of this.cones) cone.visible = false
    if (cast && office) {
      const { thief, guards, prints, copying, side, alarm, owner } = cast, moved = Math.hypot(thief.x - this.was.x, thief.y - this.was.y)
      if (moved > 0.004) this.heading = Math.PI / 2 - Math.atan2(thief.y - this.was.y, thief.x - this.was.x)
      this.walked = moved > 0.004 ? 0.15 : this.walked - dt
      this.was = { ...thief }
      for (const [x, y] of prints) for (const a of [-0.13, 0.13]) flock.add(undefined, x + a - LEFT, 0.02, y + a * 1.4 - TOP, 0.16, 0.03, 0.34, '#ffc527')
      person(flock, thief.x - LEFT, 0, thief.y - TOP, this.heading, this.thief, { size: 0.165, step: this.walked > 0 && !this.calm ? now / (thief.run ? 55 : 95) : undefined, arms: copying > 0 })
      // Stripes and a mask, so everybody sees who the burglar is
      const at = stand(new Matrix4(), thief.x - LEFT, 0, thief.y - TOP, this.heading, 0.165)
      for (const y of [2.3, 3.4, 4.5]) flock.add(at, 0, y, 0, 3.15, 0.5, 1.85, '#15161c')
      flock.add(at, 0, 6.3, 0, 3.35, 0.9, 2.95, '#15161c')
      for (const x of [-0.75, 0.75]) flock.add(at, x, 6.3, 1.5, 0.6, 0.45, 0.1, '#fff')
      flock.add(at, 0, 8.1, 0, 3.7, 0.7, 3.4, TEAM[1 - side]!)
      if (copying > 0) for (let i = 0; i < 10; i++) if (i / 10 < copying / COPY) flock.add(undefined, thief.x - LEFT - 0.9 + i * 0.2, 2, thief.y - TOP, 0.18, 0.18, 0.1, '#ffc527')
      guards.forEach(([x, y, look, mood], i) => {
        const at = this.shown.get(i) ?? { x, y, look, walk: 0 }, near = 1 - Math.exp(-dt * 11), dx = x - at.x, dy = y - at.y
        if (!this.shown.has(i)) this.shown.set(i, at)
        at.walk = Math.hypot(dx, dy) > 0.03 ? 0.2 : at.walk - dt
        at.x += dx * near
        at.y += dy * near
        at.look += Math.atan2(Math.sin(look - at.look), Math.cos(look - at.look)) * near
        person(flock, at.x - LEFT, 0, at.y - TOP, Math.PI / 2 - at.look, { ...worker(side, i + 5), hat: owner && !i ? '#ffc527' : '#15161c' }, { size: 0.165, step: at.walk > 0 && !this.calm ? now / (mood === 1 ? 60 : 110) : undefined })
        if (mood === 1 || (mood === 2 && !alarm)) flock.add(undefined, at.x - LEFT, 1.9 + (this.calm ? 0 : Math.sin(now / 90) * 0.08), at.y - TOP, 0.14, 0.5, 0.14, mood === 1 ? '#ff3b1f' : '#ffc527')
        const cone = this.cones[i]!, spots = cone.geometry.attributes.position as BufferAttribute
        cone.visible = true
        cone.material.color.set(mood === 1 ? '#ff6a4a' : '#ffe27a')
        spots.setXYZ(0, at.x - LEFT, 0.06, at.y - TOP)
        for (let ray = 0; ray < RAYS; ray++) {
          const turn = at.look - ANGLE + ray / (RAYS - 1) * ANGLE * 2, far = reach(office, at.x, at.y, turn, SIGHT)
          spots.setXYZ(ray + 1, at.x + Math.cos(turn) * far - LEFT, 0.06, at.y + Math.sin(turn) * far - TOP)
        }
        spots.needsUpdate = true
      })
    }
    flock.end()
  }
  /** From the canvas to a place on the floor */
  place = (x: number, y: number) => [x + LEFT, y + TOP] as const
}
