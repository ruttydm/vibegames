import { DirectionalLight, Group, IcosahedronGeometry, InstancedMesh, MathUtils, Matrix4, Mesh, PerspectiveCamera, PointLight, Quaternion, Scene, SphereGeometry, TorusGeometry, Vector3, type Object3D } from 'three/webgpu'
import { dice } from '../../spud/potato'
import { createStage, type Look, type Stage, type Tier } from '../../spud/stage'
import { Puffs } from '../../spud/world'
import type { Frame } from '../ahead'
import { SHOCK, WARN, WIDE, type Cook } from '../cook'
import { FRIEND, type News, type Thing, type World } from '../engine'
import { ROOMS } from '../rooms'
import { Bernard, gazeShaft } from './bernard'
import { Build } from './build'
import { aim, Chase, Director, type Eye } from './camera'
import { critic, garden, GARDEN } from './garden'
import { glimmer, kitchen, type Kitchen } from './kitchen'
import { Mats } from './mats'
import { dress, type Dressing } from './sets'
import { Hero, INKS, sticker, type Role } from './spuds'

const { clamp, damp, lerp, smoothstep } = MathUtils
const LOOK: Partial<Look> = { bloom: .24, blur: 0, contact: .9, vignette: .26, grain: .018, saturation: 1.06, contrast: 1.1 }
/** What only the TV shows is on a layer of its own. */
const SECRET = 1
export interface ViewOptions {
  /** The shared screen: his face, his mood and what only the TV knows */
  tv: boolean
  /** Your potato, or -1 on a TV */
  team: number
  swap: boolean
  /** Less movement of the camera, no slow motion */
  calm?: boolean
  tier?: Tier
}

/** Everything you see of the game, on one screen. */
export class PeelView {
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(40, 16 / 9, .15, 300)
  readonly chase = new Chase()
  readonly director = new Director()
  readonly heroes: [Hero, Hero]
  readonly cook: Bernard
  readonly puffs = new Puffs(620)
  private base = new Mats()
  private mats = new Mats(this.base)
  private sun = new DirectionalLight('#fff', 1)
  private set?: Dressing
  /** Only in the last act: where the story ends, and who decides about the restaurant */
  private end?: { garden: Group; critic: ReturnType<typeof critic> }
  /** What a story shot puts in the picture: the sticker in somebody's hands or somewhere, the garden, the critic (seconds since the page came up) */
  props: { gold?: 0 | 1 | Vector3; garden?: boolean; critic?: number } = {}
  private around?: Kitchen
  private act = -1
  private gaze
  private gold: Group
  private halo = new PointLight('#ffc84a', 0, 7, 1.6)
  private pin: Group
  private crumbs: InstancedMesh
  private peas: Mesh[] = []
  private dots: InstancedMesh
  private land: Group
  private tears: InstancedMesh
  private sieves: Group[] = []
  private drops: { p: Vector3; v: Vector3; age: number }[] = []
  private time = 0
  private shake = 0
  private wide = 0
  /** A camera for a story scene or a replay goes over the others. */
  eye?: Eye
  roll = 0
  stage?: Stage
  /** Dots on the ground that lead on, for this player only */
  trail: [number, number, number][] = []
  /** Where a throw would land */
  target?: [number, number, number]
  blur = 0

  constructor(private canvas: HTMLCanvasElement, readonly options: ViewOptions) {
    const { base } = this, { swap, tv } = options
    this.heroes = [new Hero(base, (swap ? 1 : 0) as Role), new Hero(base, (swap ? 0 : 1) as Role)]
    this.cook = new Bernard(base)
    this.gaze = gazeShaft(base)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.gold = sticker(base)
    this.pin = new Group()
    const brass = base.steel('#ffc64a', { rough: .12, stain: .1 }), rod = new Mesh(new SphereGeometry(.15, 20, 14), brass), ring = new Mesh(new TorusGeometry(.2, .06, 10, 28), brass)
    rod.scale.set(4, 1, 1)
    ring.position.x = .7
    this.pin.add(rod, ring)
    this.crumbs = new InstancedMesh(new IcosahedronGeometry(.14, 2), base.plain('#d9a860', .9), 40)
    this.dots = new InstancedMesh(new SphereGeometry(.13, 14, 10), base.glow('#ffe9b0', 1.7), 40)
    this.tears = new InstancedMesh(new SphereGeometry(.2, 12, 10), base.glass('#bfe6ff', { thick: .5 }), 24)
    this.land = new Group()
    const hoop = new Mesh(new TorusGeometry(.72, .055, 8, 48), base.glow('#ffffff', 1.5))
    hoop.rotation.x = Math.PI / 2
    this.land.add(hoop)
    for (const o of [this.crumbs, this.dots, this.tears]) {
      o.frustumCulled = false
      o.count = 0
    }
    this.crumbs.castShadow = this.crumbs.receiveShadow = true
    for (const o of [this.gold, this.pin]) o.traverse((x) => {
      x.castShadow = true
    })
    // A kitchen sieve drops over whoever gets caught
    for (let i = 0; i < 2; i++) {
      const b = new Build(), steel = base.steel('#d4dade', { rough: .2 })
      for (let n = 0; n < 9; n++) b.add(steel, new TorusGeometry(1.12, .018, 6, 48, Math.PI), 0, 0, 0, { ry: n * Math.PI / 9 })
      for (let n = 1; n < 7; n++) b.ring(steel, 0, 1.12 * Math.sin(n * .22), 0, 1.12 * Math.cos(n * .22), .018, { rx: Math.PI / 2 })
      b.ring(steel, 0, .04, 0, 1.16, .08, { rx: Math.PI / 2 }).tube(base.gloss('#c8321f'), [[1.1, .05, 0], [2, .2, 0], [3.4, .35, 0]], .13)
      const sieve = b.group()
      sieve.visible = false
      this.sieves.push(sieve)
      this.scene.add(sieve)
    }
    this.scene.add(...this.heroes, this.cook, this.cook.gaze, this.cook.gaze.target, this.puffs, this.sun, this.sun.target, this.gaze, this.gold, this.halo, this.pin, this.crumbs, this.dots, this.land, this.tears, this.camera)
    void tv
  }

  async ready(world: World) {
    this.furnish(world)
    this.stage = await createStage({ canvas: this.canvas, scene: this.scene, camera: this.camera, sun: this.sun, look: { ...LOOK, ...this.around?.look }, tier: this.options.tier, tv: this.options.tv })
    this.reflect()
    await this.compile()
    return this
  }
  /** The room is being made ready: nothing is drawn until then */
  busy = 0
  private async compile() {
    if (!this.stage) return
    this.busy++
    const hidden: Object3D[] = []
    this.scene.traverse((o) => {
      if (o.visible) return
      hidden.push(o)
      o.visible = true
    })
    try {
      const made = this.stage.ready()
      for (const o of hidden) o.visible = false
      await made
    } finally {
      for (const o of hidden) o.visible = false
      this.busy--
    }
  }

  /** The shared view in a corner, for a laptop without a TV */
  private small?: PerspectiveCamera
  async inset(on: boolean) {
    if (on === !!this.small || !this.stage) return
    const camera = on ? new PerspectiveCamera(36, 16 / 9, .15, 300) : undefined
    if (camera) {
      camera.userData.all = true
      camera.layers.enable(SECRET)
    }
    this.small = camera
    this.busy++
    try {
      await this.stage.inset(camera)
    } finally {
      this.busy--
    }
  }
  /** Who plays which potato */
  cast(team: number, swap: boolean) {
    Object.assign(this.options, { team })
    if (swap !== this.options.swap) this.heroes.reverse()
    this.options.swap = swap
  }

  /** Build the room of this act */
  private furnish(w: World) {
    const old = this.set, was = this.mats
    this.act = w.act
    this.around?.dispose()
    this.around = undefined
    if (old) {
      this.scene.remove(old.group)
      old.group.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose()
      })
      was.dispose()
    }
    this.mats = new Mats(this.base)
    const set = this.set = dress({ mats: this.mats, puffs: this.puffs, act: w.act })
    this.scene.add(set.group)
    for (const o of set.secret) o.traverse(x => x.layers.set(SECRET))
    if (set.hour) this.around = kitchen(this.scene, this.mats, set.hour, this.sun, { middle: set.middle })
    else {
      this.sun.intensity = 0
      this.scene.fogNode = null
      set.closed?.(this.scene)
    }
    if (this.end) this.scene.remove(this.end.garden, this.end.critic.group)
    this.end = undefined
    if (w.act === 5) {
      this.end = { garden: garden(this.mats), critic: critic(this.mats) }
      this.end.critic.group.position.set(-1.5, 10.2, 1)
      this.end.critic.group.rotation.set(-.12, .22, .04)
      this.scene.add(this.end.garden, this.end.critic.group)
    }
    if (this.stage) {
      Object.assign(this.stage.look, LOOK, { exposure: 1, rays: 0 }, this.around?.look)
      this.reflect()
      // What isn't ready is made while it is drawn: slower, but the game goes on
      this.compile().catch(console.error)
    }
    for (const o of this.peas) this.scene.remove(o)
    this.peas = []
    this.director.reset()
    const me = w.spuds[this.options.team as 0 | 1]
    if (me) this.chase.reset(me.x, me.y, me.z, ROOMS[w.act]!.way)
  }

  /** Steel and tiles mirror the kitchen itself. Only the kitchen: every material in a reflection is one more shader to compile. */
  private mirror?: () => void
  private reflect() {
    this.mirror?.()
    this.mirror = undefined
    if (!this.stage) return
    if (!this.around) return void (this.mirror = glimmer(this.stage.renderer, this.scene))
    const shown = this.scene.children.filter(o => o.visible && o !== this.around!.room && !('isLight' in o))
    for (const o of shown) o.visible = false
    this.around.reflect(this.stage.renderer)
    for (const o of shown) o.visible = true
  }

  /** Where a potato is on the screen, -1 to 1, and how far away */
  point(x: number, y: number, z: number) {
    const v = new Vector3(x, y, z).project(this.camera)
    return { x: v.x, y: v.y, front: v.z < 1 }
  }

  draw(frame: Frame, dt: number, ms = dt * 1000) {
    const { a, b, k } = frame, { options, heroes, mats } = this, { tv, team } = options
    this.time += dt
    if (b.act !== this.act) this.furnish(b)
    const c: Cook = { ...b.cook, x: lerp(a.cook.x, b.cook.x, k), gx: lerp(a.cook.gx, b.cook.gx, k), gz: lerp(a.cook.gz, b.cook.gz, k), hit: { ...b.cook.hit, t: b.cook.hit.t - 1 + k, x: a.cook.hit.kind ? lerp(a.cook.hit.x, b.cook.hit.x, k) : b.cook.hit.x, z: a.cook.hit.kind ? lerp(a.cook.hit.z, b.cook.hit.z, k) : b.cook.hit.z } }
    const gazing = c.mode === 'search' || c.mode === 'lock', room = ROOMS[b.act]!, closed = !this.set?.hour
    this.cook.visible = !closed
    this.cook.update(dt, c, { counter: room.wipeAt ?? 0, t: this.time })
    if (closed) this.cook.gaze.intensity = 0
    for (const i of [0, 1] as const) {
      const o = b.spuds[i], friend = b.spuds[i ? 0 : 1], near = Math.hypot(o.x - friend.x, o.z - friend.z) < 6
      const face: [number, number, number] | undefined = gazing && o.seen > .05 ? [this.cook.eye.x, this.cook.eye.y, this.cook.eye.z] : near ? [friend.x, friend.y + .6, friend.z] : undefined
      heroes[i].update(dt, a.spuds[i], o, k, frame.off[i]!, { face, scared: o.seen + (c.hit.kind && c.hit.who === i ? .7 : 0), pushing: this.pushes(b, i), heavy: b.things[o.hands]?.kind === 'prize', friend })
      this.trouble(b, i, dt)
    }
    // Carried friends sit in the hands, not next to them
    for (const i of [0, 1] as const) if (b.spuds[i].hands === FRIEND) {
      const up = heroes[i], other = heroes[i ? 0 : 1]
      other.position.set(up.position.x, up.position.y + 1.18, up.position.z)
      other.rotation.y = up.rotation.y + Math.PI / 2
    }
    for (const i of [0, 1] as const) {
      const sieve = this.sieves[i]!, o = b.spuds[i]
      if (o.jail && !sieve.visible) sieve.userData.up = 9
      sieve.visible = o.jail > 0
      if (!sieve.visible) continue
      sieve.userData.up = Math.max(0, sieve.userData.up - dt * 46)
      const rattle = o.keys >> 7 ? Math.sin(this.time * 60) * .05 : 0
      sieve.position.copy(heroes[i].position).add(new Vector3(rattle, sieve.userData.up + Math.abs(rattle), 0))
      sieve.rotation.set(rattle, .6, rattle)
    }
    this.things(a, b, k, dt)
    this.mark(c, gazing && !closed, dt)
    const { props, end } = this
    if (props.gold !== undefined) {
      this.gold.visible = true
      if (props.gold instanceof Vector3) this.gold.position.copy(props.gold)
      else {
        const h = heroes[props.gold]
        this.gold.position.copy(h.grip).y += .36
        this.gold.rotation.set(0, h.rotation.y, Math.sin(this.time * 3) * .05)
      }
      this.gold.scale.setScalar(1.05)
    }
    if (this.stage) this.stage.look.exposure = (this.around?.look.exposure ?? 1) * (props.garden ? 1.12 : 1)
    if (end) {
      end.garden.visible = !!props.garden
      end.critic.group.visible = props.critic !== undefined
      if (props.critic !== undefined) end.critic.write(props.critic)
    }
    if (this.around) this.around.follow(props.garden ? GARDEN.x : (b.spuds[0].x + b.spuds[1].x) / 2)

    // The camera
    const mine = b.spuds[team as 0 | 1], hero = heroes[team as 0 | 1]
    if (!tv && mine && hero) {
      const held = mine.held, lead = held ? heroes[team ? 0 : 1].position : hero.position
      this.wide = damp(this.wide, mine.hands === FRIEND ? 1 : mine.fly ? .9 : 0, 3, dt)
      this.chase.update(dt, lead, { vx: mine.vx, vz: mine.vz, grounded: mine.on >= 0 || held, fast: mine.roll > 0, way: room.way, solids: [room.fixed, b.movers], wide: this.wide, inside: closed ? 9.3 : 0 })
    }
    this.director.update(dt, b, { closed })
    this.set?.update?.(frame, dt, this.time, tv)
    this.dotted(dt)
    this.cry(dt, tv)
    this.shake = Math.max(0, this.shake - dt * 2.4)
    this.shoot(tv ? 'tv' : 'own')
    this.puffs.update(dt, this.camera)
    void mats
    const { stage } = this
    if (!stage || this.busy) return
    stage.look.focus = this.camera.position.distanceTo(this.eyeNow.to)
    stage.render(ms)
  }
  private eyeNow: Eye = this.director.eye
  /** Point the camera as this screen's own, or as the TV's */
  private shoot(as: 'tv' | 'own') {
    const e = this.eyeNow = this.eye ?? (as === 'tv' ? this.director.eye : this.chase.eye), much = this.options.calm ? 0 : this.shake ** 2 * .35
    aim(this.camera, e, this.roll)
    this.camera.position.x += Math.sin(this.time * 61) * much
    this.camera.position.y += Math.sin(this.time * 73 + 1) * much
    this.camera.updateMatrixWorld()
    this.camera.userData.all = as === 'tv' || !!this.eye
    if (this.camera.userData.all) this.camera.layers.enable(SECRET)
    else this.camera.layers.disable(SECRET)
    if (this.small) {
      aim(this.small, this.director.eye)
      this.small.aspect = this.camera.aspect
      this.small.updateProjectionMatrix()
      this.small.updateMatrixWorld()
    }
  }
  private pushes(w: World, i: number) {
    return w.phase === 'play' && ((w.act === 3 && w.step === 1) || (w.act === 5 && w.step === 2)) && !!((w.n.p ?? 0) >> i & 1)
  }

  /** What a potato leaves behind while it moves */
  private trouble(w: World, i: 0 | 1, dt: number) {
    const o = w.spuds[i], at = this.heroes[i].position, speed = Math.hypot(o.vx, o.vz)
    if (o.gone || o.held) return
    const often = (rate: number) => Math.random() < rate * dt
    if (o.on >= 0 && o.roll && often(34)) this.puffs.puff({ at: [at.x, at.y + .1, at.z], go: [-o.vx * .12, .6, -o.vz * .12], spread: .4, count: 1, size: [.1, .34], life: [.25, .5], tone: o.wet ? '#dff4ff' : '#eadfca', alpha: .5 })
    else if (o.on >= 0 && speed > 5 && often(9)) this.puffs.puff({ at: [at.x, at.y + .06, at.z], go: [0, .4, 0], spread: .2, count: 1, size: [.08, .26], life: [.25, .45], tone: '#eadfca', alpha: .3 })
    if (o.swim && speed > 1 && often(20)) this.puffs.puff({ at: [at.x, at.y + .7, at.z], go: [0, 1.2, 0], spread: .7, count: 1, size: [.08, .3], life: [.3, .6], tone: '#ffffff', alpha: .7, lift: -4 })
    if (o.flour && often(20)) this.puffs.puff({ at: [at.x, at.y + .7, at.z], spread: .4, count: 1, size: [.16, .6], life: [.5, 1.1], tone: '#fffaf0', alpha: .5, lift: -.3 })
    if (o.hot && often(26)) this.puffs.puff({ at: [at.x, at.y + .3, at.z], go: [0, 1.6, 0], spread: .3, count: 1, size: [.18, .8], life: [.5, 1], tone: '#5a4a44', hot: '#ff8a2a', glow: 3, alpha: .6, lift: 1 })
    if (o.fly && often(40)) this.puffs.puff({ at: [at.x, at.y + .5, at.z], spread: .15, count: 1, size: [.3, .06], life: [.25, .45], tone: INKS[this.heroes[i].role], alpha: .7, lift: 0 })
    if (o.butter && o.on >= 0 && speed > 2 && often(24)) this.puffs.puff({ at: [at.x, at.y + .05, at.z], go: [0, 1, 0], spread: .6, count: 1, size: [.08, .2], life: [.25, .5], tone: '#ffd24a', alpha: .9, lift: -6 })
  }

  private things(a: World, b: World, k: number, dt: number) {
    const spot = (it: Thing, i: number) => {
      const was = a.things[i], from = was && Math.abs(was.x - it.x) + Math.abs(was.z - it.z) < 3 ? was : it
      return [lerp(from.x, it.x, k), lerp(from.y, it.y, k), lerp(from.z, it.z, k)] as const
    }
    let crumbs = 0, peas = 0
    this.gold.visible = this.pin.visible = false
    this.halo.intensity = 0
    const t = this.time, m = new Matrix4(), q = new Quaternion(), roll = dice(4)
    b.things.forEach((it, i) => {
      const size = roll(.7, 1.35)
      if (it.off) return
      if (it.kind === 'crumb') {
        const [x, y, z] = spot(it, i)
        if (crumbs < 40 && b.phase !== 'scene') this.crumbs.setMatrixAt(crumbs++, m.compose(new Vector3(x, y, z), q.setFromAxisAngle(new Vector3(.5, .7, .5).normalize(), x * 3 + z * 2 + i), new Vector3(size, size * .8, size * 1.1)))
      } else if (it.kind === 'pea') {
        const pea = this.peas[peas] ??= this.add(new Mesh(new SphereGeometry(.72, 32, 24), this.base.once('pea', () => this.base.gloss('#62c23c', { rough: .22 }))))
        const [x, y, z] = spot(it, i)
        pea.visible = true
        pea.castShadow = true
        pea.rotateOnWorldAxis(new Vector3(it.vz, 0, -it.vx).normalize(), Math.hypot(it.vx, it.vz) * dt / .72)
        pea.position.set(x, y, z)
        peas++
      } else if (it.kind === 'prize' || it.kind === 'pin') {
        const o = it.kind === 'prize' ? this.gold : this.pin, held = it.by >= 0
        o.visible = true
        if (held) {
          const h = this.heroes[it.by as 0 | 1]
          o.position.copy(h.grip)
          o.position.y += it.kind === 'prize' ? .36 : .1
          o.rotation.y = h.rotation.y
          o.rotation.z = Math.sin(t * 9) * .06
        } else {
          const [x, y, z] = spot(it, i), calm = Math.hypot(it.vx, it.vz) < 1
          o.position.set(x, y + (calm ? .2 + Math.sin(t * 2.6) * .1 : 0), z)
          o.rotation.y += dt * (calm ? 1.7 : 9)
          o.rotation.z = 0
        }
        o.scale.setScalar(it.kind === 'prize' ? held ? 1.05 : 1.25 : 1.2)
        this.halo.position.copy(o.position)
        this.halo.intensity = it.kind === 'prize' ? 11 + Math.sin(t * 6) * 2 : 5
        if (Math.random() < dt * 16) {
          const r = .6
          this.puffs.puff({ at: [o.position.x + (Math.random() - .5) * r * 2, o.position.y + (Math.random() - .5) * r * 2, o.position.z + (Math.random() - .5) * r], go: [0, .5, 0], spread: .1, count: 1, size: [.11, .02], life: [.4, .8], tone: '#ffe28a', hot: '#fff0b0', glow: 5, alpha: 1, lift: 0 })
        }
      }
    })
    this.crumbs.count = crumbs
    this.crumbs.instanceMatrix.needsUpdate = true
    for (let i = peas; i < this.peas.length; i++) this.peas[i]!.visible = false
  }
  private add<T extends Object3D>(o: T) {
    this.scene.add(o)
    return o
  }

  /** Gaze, shadow and shock on the ground */
  private mark(c: Cook, gazing: boolean, dt: number) {
    const { gaze, shade, shock } = this.base.marks, { hit } = c, strikes = hit.kind === 'hand' || hit.kind === 'masher'
    const g = gaze.value
    g.set(c.gx, c.gz, c.r, damp(g.w, gazing ? c.mode === 'lock' ? 1.6 : 1 : 0, 9, dt))
    if (strikes) {
      const kind = hit.kind as 'hand', k = smoothstep(hit.t, 0, WARN[kind])
      shade.value.set(hit.x, hit.z, WIDE[kind] * lerp(2.1, 1.25, k), (1 - smoothstep(hit.t, WARN[kind] + 30, WARN[kind] + 55)) * lerp(.3, .78, k))
    } else shade.value.w = damp(shade.value.w, 0, 12, dt)
    const wave = hit.kind === 'masher' && hit.t > WARN.masher ? hit.t - WARN.masher : -1
    shock.value.set(hit.x, hit.z, WIDE.masher + wave * SHOCK, wave >= 0 ? 1.5 * Math.max(0, 1 - wave / 34) : 0)
    // The beam from his eyes
    const from = this.cook.gaze.position, to = new Vector3(c.gx, .05, c.gz), long = from.distanceTo(to)
    this.gaze.position.copy(from).add(to).multiplyScalar(.5)
    this.gaze.lookAt(from)
    this.gaze.rotateX(Math.PI / 2)
    this.gaze.scale.set(c.r, long, c.r)
    this.gaze.much.value = g.w
    this.gaze.visible = g.w > .02
  }

  private dotted(dt: number) {
    const m = new Matrix4(), q = new Quaternion(), t = this.time
    let n = 0
    const { trail } = this
    for (let i = 0; i + 1 < trail.length && n < 40; i++) {
      const [x, y, z] = trail[i]!, [u, v, w] = trail[i + 1]!, long = Math.hypot(u - x, v - y, w - z), many = Math.max(1, Math.round(long / .9)), hop = Math.abs(v - y) > 1 ? 1.6 : 0
      for (let j = 0; j < many && n < 40; j++) {
        const k = j / many, s = .55 + .6 * Math.max(0, Math.sin(t * 6 - n * .55))
        this.dots.setMatrixAt(n++, m.compose(new Vector3(lerp(x, u, k), lerp(y, v, k) + .25 + Math.sin(k * Math.PI) * hop, lerp(z, w, k)), q, new Vector3(s, s, s)))
      }
    }
    this.dots.count = n
    this.dots.instanceMatrix.needsUpdate = true
    this.land.visible = !!this.target
    if (this.target) {
      this.land.position.set(this.target[0], this.target[1] + .08, this.target[2])
      this.land.scale.setScalar(1 + Math.sin(t * 9) * .06)
    }
    void dt
  }

  /** He weeps, and it comes down in drops as big as your head. */
  private cry(dt: number, tv: boolean) {
    const weeps = this.cook.temper === 'weep' && this.cook.visible
    if (weeps && Math.random() < dt * 4) this.drops.push({ p: this.cook.eye.clone().add(new Vector3((Math.random() < .5 ? -1 : 1) * 1.1, 0, .6)), v: new Vector3((Math.random() - .5) * 2, 2, 1.5), age: 0 })
    const m = new Matrix4(), q = new Quaternion()
    this.drops = this.drops.filter((o) => {
      o.age += dt
      o.v.y -= 22 * dt
      o.p.addScaledVector(o.v, dt)
      return o.p.y > -2 && o.age < 3
    }).slice(-24)
    this.drops.forEach((o, i) => this.tears.setMatrixAt(i, m.compose(o.p, q, new Vector3(1, 1 + Math.abs(o.v.y) * .05, 1))))
    this.tears.count = this.drops.length
    this.tears.instanceMatrix.needsUpdate = true
    void tv
  }

  /** Something happened: sparks, dust, splashes and shakes */
  news({ kind, who, x, y, z, much }: News) {
    const { puffs } = this, hero = this.heroes[who as 0 | 1]
    hero?.feel(kind)
    const dust = (count: number, tone = '#eadfca', size: [number, number] = [.2, .8], spread = 2.2, alpha = .55) => puffs.puff({ at: [x, y + .1, z], go: [0, .6, 0], spread, count, size, life: [.35, .8], tone, alpha, drag: 4 })
    const sparks = (count: number, tone = '#ffe28a', spread = 5, glow = 5) => puffs.puff({ at: [x, y + .5, z], go: [0, 2, 0], spread, count, size: [.16, .03], life: [.3, .8], tone, hot: tone, glow, alpha: 1, lift: -7, drag: 1.5 })
    const drops = (count: number, tone: string, up = 5, spread = 3, size: [number, number] = [.14, .3]) => puffs.puff({ at: [x, y + .2, z], go: [0, up, 0], spread, count, size, life: [.4, .9], tone, alpha: .85, lift: -13, drag: .6 })
    const jolt = (power: number) => {
      const own = this.heroes[this.options.team as 0 | 1]?.position ?? this.director.eye.to, far = Math.hypot(own.x - x, own.z - z)
      this.shake = Math.max(this.shake, power * clamp(1.3 - far / 26, .12, 1))
    }
    switch (kind) {
      case 'jump': return dust(4, '#eadfca', [.14, .5], 1.4)
      case 'land': if (much > .35) dust(Math.round(4 + much * 8), '#eadfca', [.16, .7 + much * .4], 1.6 + much * 2.4)
        return
      case 'roll': return dust(5, '#eadfca', [.16, .6], 1.6)
      case 'throw': if (much > .5) {
        sparks(8, '#ffffff', 3, 2)
        dust(8)
      }
      return
      case 'bop': case 'boing': return dust(6, '#fff6d8', [.14, .5], 2)
      case 'tackle': case 'bonk': case 'pead': jolt(.45)
        sparks(12, '#fff2c0', 5)
        return dust(8)
      case 'prize': case 'did': case 'click': return sparks(18, '#ffd24a', 4)
      case 'won': return this.party(hero)
      case 'splash': return drops(Math.round(10 + much * 14), '#eafaff', 7, 3)
      case 'slap': jolt(1)
        return dust(26, '#eadfca', [.4, 1.9], 7)
      case 'slam': jolt(1.35)
        sparks(18, '#ffd0a0', 9)
        return dust(34, '#eadfca', [.5, 2.4], 9)
      case 'caught': jolt(.5)
        return sparks(14, '#ff8a6a', 5)
      case 'free': return sparks(14, '#bfffd0', 5)
      case 'burn': return sparks(22, '#ff8a2a', 6, 8)
      case 'boiled': return drops(26, '#ff6a3a', 9, 4, [.2, .5])
      case 'flushed': return drops(18, '#eafaff', 6, 2)
      case 'flour': jolt(.5)
        return puffs.puff({ at: [x, y, z], go: [0, 5, 0], spread: 7, count: 70, size: [.8, 4.4], life: [1.2, 3], tone: '#fffaf0', alpha: .8, lift: -.4, drag: 2 })
      case 'pump': return puffs.puff({ at: [x, y, z], go: [0, 5, 0], spread: 2.5, count: 16, size: [.2, .9], life: [.5, 1.1], tone: ['#ff9ec4', '#8ac8ff', '#ffe27a'][much] ?? '#fff', alpha: .85, lift: -4 })
      case 'foam': return puffs.puff({ at: [x, y + 1, z], go: [0, 4, 0], spread: 5, count: 40, size: [.4, 1.6], life: [.8, 1.6], tone: '#f8fdff', alpha: .8, lift: -2 })
      case 'chip': return drops(12, '#dff4ff', 5, 4)
      case 'shatter': jolt(.8)
        drops(46, '#dff4ff', 9, 7, [.24, .5])
        return sparks(24, '#bfe8ff', 8, 3)
      case 'crack': jolt(.3)
        return drops(20, '#dff4ff', 6, 4)
      case 'splat': jolt(1)
        return drops(40, '#ffd24a', 9, 6, [.26, .6])
      case 'hat': jolt(.9)
        sparks(30, '#ffffff', 8, 2)
        return dust(20, '#ffffff', [.4, 1.6], 6)
      case 'topple': jolt(1.5)
        return dust(40, '#fff0d8', [.6, 3], 10)
      case 'mill': jolt(1)
        return dust(30, '#eadfca', [.5, 2], 8)
      case 'door': case 'latch': case 'steam': case 'thaw': return sparks(20, '#9affb0', 5)
      default:
    }
  }
  private party(hero?: Hero) {
    const at = hero?.position ?? new Vector3()
    for (const tone of ['#ffd24a', '#ff6a8a', '#6ad0ff', '#8aff9a']) this.puffs.puff({ at: [at.x, at.y + 1.4, at.z], go: [0, 7, 0], spread: 5, count: 12, size: [.2, .14], life: [.9, 1.7], tone, hot: tone, glow: 1.6, alpha: 1, lift: -9, drag: .8 })
  }

  dispose() {
    this.mirror?.()
    this.around?.dispose()
    this.mats.dispose()
    this.base.dispose()
    for (const o of this.heroes) o.potato.dispose()
    this.stage?.dispose()
  }
}
