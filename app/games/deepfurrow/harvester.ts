import { AdditiveBlending, BoxGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, MeshBasicNodeMaterial, MeshPhysicalNodeMaterial, SphereGeometry, TorusGeometry, type Mesh, type Node } from 'three/webgpu'
import { float, mix, mx_noise_float, normalView, positionGeometry, positionViewDirection, positionWorld, smoothstep, time, uniform, uv, vec3, vec4 } from 'three/tsl'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { ink, metal, paint, soil } from '../spud/materials'
import { fuse, mesh, tube } from './props'

type F = Node<'float'>
/** Thresher #9: a combine harvester with a face. It looks along +x, stands on y = 0 and is about 17 high. */
export class Harvester extends Group {
  private reel = new Group()
  private wheels: { o: Group; r: number }[] = []
  private pulleys: Mesh[] = []
  private lids: Mesh[] = []
  private jaw = new Group()
  private beams: Mesh[] = []
  private bulk = new Group()
  private clock = 0
  /** It talks: the jaw goes up and down */
  talk = false
  private mood = 0
  private eye = uniform(3)
  private fire = uniform(.6)
  private cone = uniform(0)
  /** Where smoke and steam come out, in its own space */
  readonly stacks: [number, number, number][] = [[-3.2, 18.2, 1.6], [-4.9, 17.2, 1.6]]

  constructor() {
    super()
    const rust = paint('#2e6660', { wear: 1.5, scale: .5, rough: .5 }), red = paint('#9c4a26', { wear: 1.3, scale: .6, rough: .6 }), dark = metal('#4a4642', { age: .9, scale: .7, rough: .5 }), steel = metal('#9aa0a4', { age: .6, scale: .8 }), cream = paint('#e6d3a4', { wear: 1.1, scale: .6 }), black = soil('#211d1c', { scale: 1.2 }), brass = metal('#c9973e', { age: .7, scale: .8 })
    brass.side = DoubleSide
    const body = new Group(), { bulk } = this
    this.add(bulk)
    bulk.add(body)
    // Hull, hopper and cab
    mesh(body, new RoundedBoxGeometry(15, 4.6, 7.6, 5, .5), rust, -1, 6.2, 0)
    mesh(body, new RoundedBoxGeometry(14.4, .5, 8, 3, .12), cream, -1, 4.6, 0)
    mesh(body, new RoundedBoxGeometry(8.6, 4.4, 7, 5, .5), rust, -3.6, 10.4, 0)
    const hopper = new CylinderGeometry(6, 4.3, 2.6, 4, 1, true).rotateY(Math.PI / 4)
    mesh(body, hopper, cream, -3.6, 13.6, 0, undefined, [1.02, 1, .82]).material = cream
    for (const z of [-1, 1]) for (let i = 0; i < 5; i++) mesh(body, new RoundedBoxGeometry(.28, 4, .3, 2, .08), dark, -7.2 + i * 1.8, 10.4, z * 3.6)
    for (const z of [-1, 1]) {
      mesh(body, new RoundedBoxGeometry(6.4, 2.3, .3, 3, .1), dark, -3.4, 6.4, z * 3.9)
      for (let i = 0; i < 9; i++) mesh(body, new RoundedBoxGeometry(.3, 1.9, .24, 2, .06), steel, -6 + i * .66, 6.4, z * 4.05, [0, 0, .3])
    }
    // The number nobody forgets
    for (const z of [-1, 1]) {
      mesh(body, new CylinderGeometry(1.35, 1.35, .22, 40), cream, 2.5, 7, z * 3.86, [Math.PI / 2, 0, 0])
      mesh(body, new TorusGeometry(.42, .15, 10, 30), black, 2.5, 7.28, z * 4)
      mesh(body, tube([[2.9, 7.25, z * 4], [2.88, 6.7, z * 4], [2.5, 6.2, z * 4], [2.2, 6.3, z * 4]], .15, 1, 14), black)
    }
    const glass = new MeshPhysicalNodeMaterial({ roughness: .1, clearcoat: 1, color: '#3a2a16' })
    glass.emissiveNode = mix(ink('#ff7a1a'), ink('#ffcf6a'), uv().y).mul(this.fire).mul(.8) as never
    const cab = new Group()
    cab.position.set(3.8, 11.2, 0)
    body.add(cab)
    mesh(cab, new RoundedBoxGeometry(5, .6, 6.4, 3, .2), rust, 0, -2.1, 0)
    mesh(cab, new RoundedBoxGeometry(6.2, .7, 7.2, 4, .28), rust, .4, 2.6, 0, [0, 0, -.07])
    mesh(cab, new RoundedBoxGeometry(1.9, .35, 7.4, 3, .12), dark, 3.6, 2.25, 0, [0, 0, -.42])
    mesh(cab, new RoundedBoxGeometry(4.3, 4.2, 5.7, 3, .2), glass, 0, .2, 0, [0, 0, -.06])
    for (const x of [-2.2, 2.25]) for (const z of [-1, 1]) mesh(cab, new RoundedBoxGeometry(.42, 4.6, .42, 2, .1), rust, x, .2, z * 2.85, [0, 0, -.06])
    for (const z of [-1, 1]) mesh(cab, new CylinderGeometry(.06, .06, 3, 8), steel, 3, 3.9, z * 3, [0, 0, -.2 * z])
    // Horn, stacks, pipes
    mesh(body, new ConeGeometry(1, 2.2, 26, 1, true).rotateZ(Math.PI / 2), brass, 4.6, 15, -1.4)
    mesh(body, new ConeGeometry(.8, 1.8, 26, 1, true).rotateZ(Math.PI / 2), brass, 4.4, 15, 1.1)
    for (const [x, y] of this.stacks) {
      mesh(body, new CylinderGeometry(.48, .55, 5.6, 22), dark, x, y - 3, 1.6)
      mesh(body, new CylinderGeometry(.62, .62, .5, 22), steel, x, y - .5, 1.6)
      mesh(body, new CylinderGeometry(.6, .6, .3, 22), brass, x, y - 4.4, 1.6)
    }
    for (const z of [-1, 1]) {
      mesh(body, tube([[-8, 5, z * 3.4], [-9.2, 7, z * 3.2], [-8.6, 11, z * 3], [-6.6, 12.4, z * 2.6]], .36, 1, 24), steel)
      mesh(body, tube([[6.2, 8.6, z * 3.4], [7.2, 9.6, z * 3.9], [5.6, 10.6, z * 4], [3, 9.4, z * 3.9]], .17, 1, 24), black)
    }
    // The arm that used to pour grain is a tail now.
    mesh(body, tube([[-6, 12.6, -2], [-9, 14.4, -2.4], [-13, 14.8, -2.6], [-16, 13, -2.6]], .8, .62, 40), red)
    for (const [x, y, a] of [[-9, 14.4, .3], [-12.4, 14.9, 0], [-14.8, 14, -.6]] as const) mesh(body, new TorusGeometry(.78, .16, 8, 24), steel, x, y, -2.45, [0, Math.PI / 2, a])
    // Rivets catch the light.
    const rivets: [number, number, number][] = []
    for (const z of [-1, 1]) {
      for (let i = 0; i < 15; i++) rivets.push([-8 + i, 8.1, z * 3.82], [-8 + i, 4.75, z * 4.02])
      for (let i = 0; i < 9; i++) rivets.push([-7.6 + i, 12.3, z * 3.52])
    }
    for (const [x, y, z] of rivets) mesh(body, new SphereGeometry(.13, 8, 6), steel, x, y, z)
    // Face: a radiator mouth between two headlight eyes
    const face = new Group()
    face.position.set(6.6, 0, 0)
    body.add(face)
    mesh(face, new RoundedBoxGeometry(1.6, 5.6, 7.4, 4, .4), rust, 0, 7, 0)
    for (const z of [-1, 1]) {
      mesh(face, new CylinderGeometry(1.62, 1.35, 1.3, 40), dark, .9, 8.6, z * 2.25, [0, 0, -Math.PI / 2])
      mesh(face, new TorusGeometry(1.52, .2, 12, 44), brass, 1.5, 8.6, z * 2.25, [0, Math.PI / 2, 0])
    }
    const lamp = new MeshPhysicalNodeMaterial({ roughness: .1, clearcoat: 1 }), d = positionGeometry.y.pow(2).add(positionGeometry.z.pow(2)).sqrt()
    lamp.colorNode = ink('#ffe9b0') as never
    lamp.emissiveNode = mix(ink('#fff3c8'), ink('#ff9a2a'), smoothstep(.5, 1.4, d as never)).mul(this.eye).mul(smoothstep(.18, .3, d.sub(.32).abs() as never).mul(.55).add(.45)) as never
    for (const z of [-1, 1]) {
      mesh(bulk, new SphereGeometry(1.36, 30, 20), lamp, 7.8, 8.6, z * 2.25, undefined, [.5, 1, 1])
      const lid = mesh(bulk, new SphereGeometry(1.5, 30, 10, 0, Math.PI * 2, 0, Math.PI / 2), rust, 7.9, 8.6, z * 2.25, undefined, [.62, 1.04, 1.04])
      this.lids.push(lid)
      const beam = mesh(this, new CylinderGeometry(1.2, 8.5, 46, 40, 1, true).translate(0, -23, 0).rotateZ(Math.PI / 2 + .09), this.light(), 8.2, 8.6, z * 2.25, [0, -z * .05, 0])
      beam.castShadow = beam.receiveShadow = false
      beam.renderOrder = 6
      this.beams.push(beam)
    }
    const hot = new MeshBasicNodeMaterial()
    hot.colorNode = mix(ink('#ff4a10'), ink('#ffd060'), (mx_noise_float(vec3(positionGeometry.z.mul(.9), positionGeometry.y.mul(1.2).sub(time.mul(1.4)), time.mul(.5)) as never) as unknown as F).add(.4).clamp(0, 1)).mul(this.fire) as never
    mesh(face, new BoxGeometry(.3, 2.7, 5.6), black, .78, 5.6, 0)
    mesh(bulk, new BoxGeometry(.2, 2.3, 5.2), hot, 7.55, 5.6, 0)
    for (let i = 0; i < 9; i++) mesh(this.jaw, new RoundedBoxGeometry(.3, 2.9, .26, 2, .08), steel, 0, 0, -2.6 + i * .65)
    mesh(this.jaw, new RoundedBoxGeometry(.5, .5, 6.2, 3, .14), dark, 0, 1.45, 0)
    mesh(this.jaw, new RoundedBoxGeometry(.5, .6, 6.2, 3, .14), dark, 0, -1.45, 0)
    // Teeth, because it is a monster
    for (let i = 0; i < 7; i++) mesh(this.jaw, new ConeGeometry(.3, .8, 4), cream, .3, 1.05, -2.4 + i * .8, [Math.PI, .78, 0])
    fuse(this.jaw)
    this.jaw.position.set(7.9, 5.6, 0)
    bulk.add(this.jaw)
    // The header that eats the row, and the reel
    const header = new Group()
    for (const z of [-1, 1]) {
      mesh(header, new RoundedBoxGeometry(5.4, 3.6, .5, 4, .2), rust, 11, 2.6, z * 6.6, [0, 0, -.12])
      mesh(header, new RoundedBoxGeometry(5, .7, .8, 3, .2), dark, 8.4, 3.8, z * 2.6, [0, 0, -.35])
      mesh(header, new ConeGeometry(.9, 4.2, 20).rotateZ(-Math.PI / 2), red, 14.6, 1.2, z * 6.6)
    }
    mesh(header, new RoundedBoxGeometry(.6, 3.2, 13, 3, .2), rust, 8.8, 2.5, 0)
    mesh(header, new RoundedBoxGeometry(4.6, .4, 13, 3, .12), dark, 11, .8, 0, [0, 0, .06])
    for (let i = 0; i < 17; i++) mesh(header, new ConeGeometry(.26, 1.7, 4).rotateZ(-Math.PI / 2), steel, 14, .75, -6 + i * .75)
    fuse(header)
    bulk.add(header)
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2, x = Math.cos(a) * 2.5, y = Math.sin(a) * 2.5
      mesh(this.reel, new CylinderGeometry(.15, .15, 12.4, 10).rotateX(Math.PI / 2), cream, x, y, 0)
      for (const z of [-5.9, 0, 5.9]) mesh(this.reel, new RoundedBoxGeometry(2.6, .28, .2, 2, .06), red, x / 2, y / 2, z, [0, 0, a])
      for (let j = 0; j < 12; j++) mesh(this.reel, new ConeGeometry(.08, 1.2, 5), steel, x + .15, y - .55, -5.5 + j, [Math.PI, 0, 0])
    }
    mesh(this.reel, new CylinderGeometry(.35, .35, 12.8, 14).rotateX(Math.PI / 2), dark)
    fuse(this.reel)
    this.reel.position.set(12.2, 4.1, 0)
    bulk.add(this.reel)
    // Wheels with lugs, half clay by now
    const rubber = soil('#2a2322', { scale: 1.1 })
    for (const [x, r, deep] of [[4.4, 3.5, 2.3], [-6.8, 2.6, 1.7]] as const) for (const z of [-1, 1]) {
      const o = new Group()
      mesh(o, new TorusGeometry(r - .75, .8, 14, 46).scale(1, 1, deep / 1.6), rubber)
      mesh(o, new CylinderGeometry(r * .62, r * .62, deep * .7, 30).rotateX(Math.PI / 2), cream)
      mesh(o, new CylinderGeometry(r * .24, r * .3, deep * .95, 18).rotateX(Math.PI / 2), red)
      for (let i = 0; i < 8; i++) mesh(o, new SphereGeometry(.15, 8, 6), steel, Math.cos(i * .785) * r * .45, Math.sin(i * .785) * r * .45, z * deep * .38)
      for (let i = 0; i < 20; i++) {
        const a = i / 20 * Math.PI * 2
        for (const s of [-1, 1]) mesh(o, new RoundedBoxGeometry(.5, .75, deep * .55, 2, .12), rubber, Math.cos(a + s * .07) * (r - .08), Math.sin(a + s * .07) * (r - .08), s * deep * .26, [0, 0, a])
      }
      fuse(o)
      o.position.set(x, r, z * 4.9)
      bulk.add(o)
      this.wheels.push({ o, r })
    }
    fuse(body)
    for (const [x, y, r] of [[-5.6, 9.6, 1.1], [-2.6, 11.2, .7], [.2, 8.9, .85]] as const) {
      const wheel = new Group()
      mesh(wheel, new TorusGeometry(r, .16, 8, 30), dark)
      for (let i = 0; i < 4; i++) mesh(wheel, new RoundedBoxGeometry(r * 2, .2, .14, 2, .05), brass, 0, 0, 0, [0, 0, i * .785])
      fuse(wheel)
      wheel.position.set(x, y, 4.1)
      bulk.add(wheel)
      this.pulleys.push(...wheel.children as Mesh[])
    }
    const belt = mesh(bulk, tube([[-5.6, 10.7, 4.1], [-2.6, 11.9, 4.1], [.2, 9.75, 4.1], [0, 8.05, 4.1], [-5.6, 8.5, 4.1], [-6.7, 9.5, 4.1], [-5.6, 10.7, 4.1]], .1, 1, 60), black)
    belt.castShadow = false
  }
  /** Light in dusty air: thick in the middle, gone at the rim and far away */
  private light() {
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, fog: false })
    const along = positionGeometry.length().div(46), rim = (normalView.dot(positionViewDirection) as unknown as F).abs().pow(1.7), dust = (mx_noise_float(positionWorld.mul(.16).add(vec3(time.mul(.25), time.mul(-.08), 0)) as never) as unknown as F).mul(.5).add(.75)
    m.colorNode = vec4(ink('#ffdc8a') as never, rim.mul(smoothstep(1, .05, along)).mul(smoothstep(0, .03, along)).mul(dust).mul(this.cone).mul(float(.4))) as never
    return m
  }

  /** `roll` is how fast it goes, `rage` opens the radiator, `night` is how much you see the beams. */
  update(dt: number, { roll = 0, rage = 0, night = 1, stalled = false, dead = 0 }: { roll?: number; rage?: number; night?: number; stalled?: boolean; dead?: number } = {}) {
    this.clock += dt
    const t = this.clock, alive = 1 - dead, shake = stalled ? .03 : .05 + roll * .05
    this.mood += ((stalled ? -.4 : rage ? 1 : .35) - this.mood) * (1 - Math.exp(-dt * 7))
    this.bulk.position.set(Math.sin(t * 31) * shake * .5 * alive, (Math.sin(t * 43) * shake + Math.sin(t * 2.1) * .06) * alive, 0)
    this.bulk.rotation.z = (Math.sin(t * 1.7) * .006 + roll * Math.sin(t * 5) * .008) * alive
    this.reel.rotation.z -= dt * (stalled ? .3 : 2.2 + roll * 2) * alive
    for (const { o, r } of this.wheels) o.rotation.z -= dt * roll * 7 / r * alive
    for (const o of this.pulleys) o.rotation.z -= dt * (stalled ? 1 : 7) * alive
    for (const [i, lid] of this.lids.entries()) {
      const s = i ? 1 : -1
      // Angry brows slope to the nose; a stalled one looks surprised.
      lid.rotation.set(s * this.mood * .5, 0, -.35 + this.mood * -.42 + dead * -1.5)
    }
    this.jaw.position.y = 5.6 + (rage ? 1.35 + Math.sin(t * 24) * .08 : 0) + (Math.sin(t * 9) * .05 + (this.talk ? Math.max(0, .45 + .55 * Math.sin(t * 19) * Math.sin(t * 7.3)) : 0)) * alive
    this.fire.value = (rage ? 2.6 + Math.sin(t * 17) * .5 : stalled ? .25 : .75 + Math.sin(t * 7) * .12) * alive + dead * .55
    this.eye.value = (stalled ? .5 + Math.max(0, Math.sin(t * 21)) * 1.4 : 3.4) * alive + dead * .35
    this.cone.value = night * alive * (stalled ? .25 : 1)
    for (const beam of this.beams) beam.visible = this.cone.value > .02
  }
  override dispose() {
    this.traverse((o) => {
      const { geometry, material } = o as Mesh
      geometry?.dispose()
      for (const m of [material].flat()) m?.dispose?.()
    })
  }
}
