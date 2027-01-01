import { CatmullRomCurve3, Group, MathUtils, Mesh, PerspectiveCamera, PointLight, Scene, Vector3 } from 'three/webgpu'
import { Scraps, Shocks, Sparks } from '../spud/fx'
import { Potato, dice, type Mood } from '../spud/potato'
import { createStage, type Look, type Stage, type Tier } from '../spud/stage'
import { Puffs, WEATHER, outdoors } from '../spud/world'
import { SPOTS, canyon, ground, type Canyon } from './canyon'
import { BOSS, CARRIER, CARRIER_HULL, GIANT, HAY, HULL, KO, type HeavyStarch, type News, type Shot } from './engine'
import { Forge, TONES, box, inks, rod, thing } from './forge'
import { partModel } from './parts'
import { BENCH, FRY, MASH, PARTS, STARCH, TOTS, WIDE, type Part, type Shell } from './plan'
import { Appraiser, Carrier, DRAWER_AT, Drone, Dummy } from './rig'
import { SCENES, sceneLead, sceneLine, type SceneId, type Speaker, type View } from './script'
import { FLOORS, PATCHES, Walker, dress } from './walker'

const { damp, lerp, clamp, smoothstep } = MathUtils
type V = [number, number, number]
const ORANGE = '#ffb35a', DUST = '#c99a6c'
/** The line of the opening at which something changes */
const from = (view: View) => SCENES.prologue.findIndex(line => line[3] === view), SAW = from('saw'), COUNTY = from('county')
/** The flight over the valley: from the town, over the cliff and under the arch's shadow, home to the yard */
const FLIGHT = [[372, 15, 40], [300, 24, 34], [214, 24, 32], [118, 27, 40], [28, 20, 44], [-15, 4, 31]].map(([x, y, z]) => new Vector3(x, y, z)), AHEAD = [[318, 15, -20], [236, 9, -34], [150, 9, -34], [56, 15, -22], [2, 11, -6], [0, 5, 0]].map(([x, y, z]) => new Vector3(x, y, z))
const route = [new CatmullRomCurve3(FLIGHT), new CatmullRomCurve3(AHEAD)] as const
/** One camera position: where it stands, what it looks at, how tight the lens is */
interface Eye { at: Vector3; to: Vector3; fov: number; blur?: number; roll?: number }
interface Flyer { shot: Shot; parts: Group[]; from: Vector3; to: Vector3; hit: boolean[] }

/** What everyone sees: the canyon, the two machines and the county. One per TV, or small on a laptop without a TV. */
export class Outside {
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(30, 16 / 9, .5, 1500)
  readonly air
  readonly walkers: [Walker, Walker]
  readonly actors: [Potato, Potato]
  stage!: Stage
  static look: Partial<Look> = { rays: .28, bloom: .26, contact: 1.6, blur: .7, focus: 48, depth: 55, vignette: .32, smear: 0, saturation: 1.06 }
  private land: Canyon
  private boss = new Appraiser()
  private ship = new Carrier()
  private dummies: [Dummy, Dummy] = [new Dummy(0), new Dummy(1)]
  private drones = new Map<number, { o: Drone; on: number; deck: number; side: number }>()
  private puffs = new Puffs(620, new Vector3(-.62, .5, .6))
  private sparks: Sparks
  private scraps: Scraps
  private shocks = new Shocks(7)
  private flyers = new Map<number, Flyer>()
  private passes: { o: Group; from: number; t: number }[] = []
  private lights = [new PointLight('#fff', 0, 26, 1.7), new PointLight('#fff', 0, 30, 1.7)]
  private blaze = [0, 0]
  private bench = new Group()
  /** The shell an open drawer asks for hangs in front of it, big enough to read from the couch. */
  private asks = new Map<string, { o: Group; k: number }>()
  private benchParts = new Map<Part, Group>()
  private chain = new Group()
  private mood: [Mood, Mood] = ['smug', 'angry']
  private moodFor = [0, 0]
  private talks = [0, 0]
  private bossTalk = 0
  private bossMood = { hurt: 0 }
  private dice = dice(21)
  private clock = 0
  private shake = 0
  private slow = 1
  private slowFor = 0
  private eye: Eye = { at: new Vector3(0, 8, 50), to: new Vector3(0, 9, 0), fov: 30 }
  private cutOn = ''
  private act = -1
  private joined = 0
  private patched = [PATCHES, PATCHES]
  private fallen = 0
  private twist = [0, 0]
  private lidUp = 0

  static async open(canvas: HTMLCanvasElement, options: { tv?: boolean; calm?: boolean; tier?: Tier; lean?: boolean } = {}) {
    const it = new Outside(options)
    try {
      it.stage = await createStage({ canvas, scene: it.scene, camera: it.camera, sun: it.air.sun, tier: options.tier, tv: options.tv, look: Outside.look })
      it.air.reflect(it.stage.renderer)
      await it.stage.warm()
      return it
    } catch (error) {
      it.dispose()
      throw error
    }
  }

  constructor(private options: { calm?: boolean; lean?: boolean } = {}) {
    const { scene } = this, s = inks()
    this.air = outdoors(scene, { ...WEATHER.golden, haze: [48, 270] }, 44)
    this.land = canyon(scene, options.lean)
    this.walkers = [new Walker(0), new Walker(1)]
    this.actors = [0, 1].map(team => new Potato({ seed: team + 2, tone: team ? '#a9614a' : '#d3a15e', kit: team ? '#2f7fd6' : '#e4412f', iris: team ? '#3a6a9a' : '#4a7a3a', gear: 'none' })) as [Potato, Potato]
    for (const team of [0, 1]) {
      const w = this.walkers[team]!, p = this.actors[team]!
      dress(p, team)
      p.scale.setScalar(1.35)
      w.seat(p)
      w.step = (x, z, power) => this.tread(w, x, z, power)
      scene.add(w)
    }
    this.boss.step = (x, z, power) => this.tread(this.boss, x, z, power)
    scene.add(this.boss, this.ship, ...this.dummies, this.puffs, this.bench, this.chain, ...this.lights)
    this.sparks = new Sparks(options.lean ? 1024 : 4096)
    this.scraps = new Scraps([[box(1.5, .3, .14, .03), s.plank], [rod(.16, .3, .16, 6), s.iron], [box(1, .9, .06, .02), s.tin], [box(.9, 1.2, .03, 0), s.paper], [box(.5, .12, .12, .02), s.rope], [box(.9, .7, .1, .04), s.brass]], ground)
    scene.add(this.sparks, ...this.scraps.meshes, ...this.shocks.meshes)
    // The workbench with the three parts you can win
    const f = new Forge()
    for (let i = 0; i < 4; i++) f.add(this.bench, s.plankX, box(17, .34, 1.1, .06), { at: [0, 3.6, -1.7 + i * 1.14] })
    for (const x of [-7.4, 7.4]) for (const z of [-1.4, 1.5]) f.add(this.bench, s.pole, box(.6, 3.6, .6, .08), { at: [x, 1.8, z] })
    for (const x of [-5, 0, 5]) f.add(this.bench, s.iron, rod(1.9, .3, 1.7, 32), { at: [x, 3.9, 0] })
    f.add(this.bench, s.red, box(.7, 1, .7, .1), { at: [8, 4.2, .3] }).add(this.bench, s.iron, box(2, .5, .6, .1), { at: [8, 4.9, .3] })
    f.weld()
    for (const part of PARTS) {
      const o = partModel(part)
      o.scale.setScalar(1.25)
      o.visible = false
      this.bench.add(o)
      this.benchParts.set(part, o)
    }
    // Two chains that pull the halves together
    const links = new Forge()
    for (const y of [-2, 2]) links.add(this.chain, s.iron, box(1, .22, .22, .04), { at: [0, y, 0] })
    links.weld()
    this.chain.visible = false
  }

  /** A foot comes down: dust, a thump, and the birds notice. */
  private tread(o: Group, x: number, z: number, power: number) {
    const at = o.localToWorld(new Vector3(x, 0, z))
    this.puffs.puff({ at: [at.x, .3, at.z], go: [0, .8, 0], spread: 2.6 * power, count: 5 + Math.round(power * 3), size: [.6 * power, 2.6 * power], life: [.7, 1.6], tone: DUST, alpha: .55 })
    this.shake = Math.min(1.5, this.shake + .07 * power)
  }

  // ------------------------------------------------------------ the stage plan
  /** The middle of the stage for this part of the story */
  private middle(game: HeavyStarch) {
    const id = game.scene
    if (game.phase === 'scene') return id.startsWith('raid') ? SPOTS.road : id.startsWith('duel2') ? SPOTS.cliff : ['prologue', 'duel1_intro', 'duel1_kipwins', 'duel1_russetwins'].includes(id) ? SPOTS.yard : SPOTS.town
    return [SPOTS.yard, SPOTS.yard, SPOTS.road, SPOTS.cliff, SPOTS.town, SPOTS.town][game.act]!
  }
  /** Where each machine stands, and which way it faces */
  private place(game: HeavyStarch, team: number): { x: number; z: number; turn: number; down: number; walk: number; gap?: number } {
    const side = team ? 1 : -1, t = game.t / 30, face = -side * .72, { phase, scene } = game
    if (phase === 'scene') {
      if (scene === 'prologue') {
        // First one walker, then the saw, then six winters apart
        const line = sceneLine(scene, game.t).i
        if (line < SAW) return { x: 0, z: 0, turn: 0, down: 0, walk: 0 }
        if (line > SAW) return { x: side * 12, z: 0, turn: SCENES.prologue[line]?.[3] === 'inside' ? -side * .95 : face, down: 0, walk: 0 }
        return { x: -side * smoothstep(t - this.since(scene, SAW), 1.2, 2.8) * 3.4, z: 0, turn: 0, down: 0, walk: 0 }
      }
      if (scene === 'stand_intro') return { x: side * (sceneLine(scene, game.t).i < 1 ? 11 : 7.5), z: 0, turn: Math.PI, down: sceneLine(scene, game.t).i < 1 ? 0 : 1, walk: sceneLine(scene, game.t).i < 1 ? .5 : 0 }
      if (scene === 'clamp') {
        const k = smoothstep(t, .4, 2.9)
        return { x: side * lerp(5, 0, k * k), z: 0, turn: Math.PI, down: 1 - smoothstep(t, .6, 2.7), walk: 0 }
      }
      if (game.giant) return { x: 0, z: 0, turn: Math.PI, down: 0, walk: 0 }
      if (scene.startsWith('raid')) return { x: side * 12, z: 0, turn: -side * .6, down: 0, walk: 0 }
      if (scene.startsWith('duel2_') && scene !== 'duel2_intro') {
        // The loser slips at the rim, and his brother holds on.
        const loser = scene === 'duel2_kipwins' ? 1 : 0, line = sceneLine(scene, game.t).i
        if (line < 2) return team === loser ? { x: side * 5.5, z: -9, turn: -side * .9, down: line < 1 ? .34 : .2, walk: 0 } : { x: side * 5, z: -5.5, turn: -side * 1.2, down: 0, walk: line < 0 ? 1 : 0 }
        return { x: side * 9.5, z: -2, turn: face * .8, down: 0, walk: 0 }
      }
      return { x: side * 12, z: 0, turn: face, down: 0, walk: 0 }
    }
    if (phase === 'stand') return { x: side * lerp(8.2, 5, game.winch), z: 0, turn: Math.PI, down: 1, walk: 0 }
    if (game.giant) return { x: -10, z: 0, turn: Math.PI - .2, down: phase === 'down' ? Math.sin(clamp(game.t / 190, 0, 1) * Math.PI) * .6 : 0, walk: .22 }
    if (phase === 'pick') return { x: side * 13, z: -2, turn: -side * .55, down: 0, walk: 0 }
    if (phase === 'raid') return { x: side * 12 + Math.sin(t * .5 + team) * .7, z: 1, turn: -side * .6, down: 0, walk: .3 }
    if (phase === 'lesson') return { x: side * 15, z: 0, turn: -side * .95, down: 0, walk: 0 }
    const pace = Math.sin(t * .42 + team * 2.1)
    if (phase === 'ko') {
      const lost = team !== game.winner
      return { x: side * (12 + (lost ? 1.4 : 0)), z: 0, turn: face, down: lost ? smoothstep(game.t, 12, 50) * .75 : 0, walk: 0 }
    }
    return { x: side * (12 + pace * 1.2), z: Math.cos(t * .3 + team) * .8, turn: face + Math.sin(t * .31 + team) * .05, down: 0, walk: Math.abs(Math.cos(t * .42 + team * 2.1)) > .45 ? Math.cos(t * .42 + team * 2.1) * side * -.9 : 0 }
  }
  /** Seconds into a scene at which a line starts */
  private since(id: SceneId, line: number) {
    let t = 0
    while (sceneLine(id, t).i < line && t < 9000) t += 3
    return t / 30
  }
  private spot(team: number, deck: number, out = 3.6) {
    const w = this.walkers[team]!
    return w.body.localToWorld(new Vector3((team ? -1 : 1) * 1.5, FLOORS[deck]! + 1.2, out))
  }
  private drawerSpot(deck: number, side: number) {
    return this.boss.body.localToWorld(new Vector3(...DRAWER_AT(deck, side)).add(new Vector3(0, 0, 2)))
  }

  // ------------------------------------------------------------ things that fly
  private path(game: HeavyStarch, s: Shot): Flyer {
    const muzzle = s.from === BOSS ? this.boss.muzzle : s.from === CARRIER ? this.ship.muzzle : this.walkers[s.from]!.muzzle
    const from = muzzle.getWorldPosition(new Vector3())
    let to: Vector3
    if (s.to === HAY) to = this.dummies[s.from]!.localToWorld(new Vector3(0, 4.4, 1.4))
    else if (s.to === CARRIER) to = this.ship.position.clone().add(new Vector3(0, -1, 2))
    else if (s.to === BOSS) {
      const d = game.drawers.find(d => d.kind === s.kind && (game.bossPhase < 3 || d.side === s.from))
      to = s.kind === STARCH ? this.boss.body.localToWorld(new Vector3(0, 18.4, 6)) : this.drawerSpot(s.kind === TOTS && d ? d.deck : s.deck, game.bossPhase === 3 ? s.from : d?.side ?? 1 - s.from)
    } else to = this.spot(s.to, s.deck)
    const parts = (s.kind === TOTS ? [0, 1, 2] : [0]).map((i) => {
      const o = thing(s.kind)
      o.scale.setScalar(s.kind === STARCH ? 2.4 : s.kind === TOTS ? 1.5 : s.kind === MASH ? 2.5 : 1.9)
      o.userData.i = i
      this.scene.add(o)
      return o
    })
    return { shot: s, parts, from, to, hit: parts.map(() => false) }
  }
  private fly(game: HeavyStarch, part: number, dt: number) {
    for (const s of game.shots) if (s.wind <= 0 && !this.flyers.has(s.id) && !(game.phase === 'lesson' && s.from === BOSS)) this.flyers.set(s.id, this.path(game, s))
    const ahead = new Vector3(), here = new Vector3()
    for (const [id, f] of this.flyers) {
      const s = f.shot
      if (!game.shots.some(o => o.id === id)) {
        for (const o of f.parts) this.scene.remove(o)
        this.flyers.delete(id)
        continue
      }
      // Aim where the target is now: machines pace about.
      if (s.to <= 1 && !s.kind2) f.to.lerp(this.spot(s.to, s.deck), .2)
      const at = (k: number, i: number, out: Vector3) => {
        out.lerpVectors(f.from, f.to, k)
        const far = f.from.distanceTo(f.to)
        if (s.kind === MASH) out.y += Math.sin(k * Math.PI) * Math.max(8, far * .44)
        else if (s.kind === TOTS) {
          const a = k * 9 + i * 2.1, wide = Math.sin(k * Math.PI) * 2.6
          out.y += Math.sin(k * Math.PI) * 4.5 + Math.sin(a) * wide
          out.z += Math.cos(a) * wide
        } else out.y += Math.sin(k * Math.PI) * (s.kind === STARCH ? 5 : 1)
        return out
      }
      f.parts.forEach((o, i) => {
        const due = s.kind === TOTS && s.to <= 1 && !s.kind2 ? s.flight - (2 - i) * 9 : s.flight, k = clamp((s.t + part) / due, 0, 1)
        o.visible = k < 1
        if (!o.visible) return
        at(k, i, here)
        at(Math.min(1, k + .02), i, ahead)
        o.position.copy(here)
        o.lookAt(ahead)
        o.rotateX(Math.PI / 2)
        if (s.kind === MASH) o.rotateY(this.clock * 7)
        else o.rotateY(this.clock * 13)
        const tone = TONES[s.kind]
        if (this.dice() < dt * (s.kind === FRY ? 75 : 48)) this.puffs.puff({ at: [here.x, here.y, here.z], spread: .7, count: 1, size: [s.kind === MASH ? 1.1 : .6, s.kind === MASH ? 2.5 : 1.5], life: [.35, .8], tone: s.kind === FRY ? '#e9d3a8' : tone, hot: tone, glow: 2.2, alpha: .7 })
        if (this.dice() < dt * 26) this.sparks.burst({ at: [here.x, here.y, here.z], go: [0, 1, 0], spread: 2.4, count: 8, size: .16, life: .6, tone })
        if (!i) {
          const l = this.lights[0]!
          l.position.copy(here)
          l.color.set(tone)
          this.blaze[0] = Math.max(this.blaze[0]!, 130)
        }
      })
    }
    // A shell that goes from one brother to the other, over the seam on the giant's back
    for (const p of [...this.passes]) {
      p.t += dt / .55
      if (p.t >= 1) {
        this.scene.remove(p.o)
        this.passes = this.passes.filter(o => o !== p)
        continue
      }
      const w = this.walkers[p.from]!, side = p.from ? 1 : -1, x = lerp(-side * 3.1, side * 3.1, p.t)
      p.o.position.copy(w.body.localToWorld(new Vector3(x, 5.4 + Math.sin(p.t * Math.PI) * 2.6, -4.9)))
      p.o.rotation.z = p.t * 9
      this.sparks.burst({ at: [p.o.position.x, p.o.position.y, p.o.position.z], count: 7, spread: 1.6, go: [0, 1, 0], size: .14, life: .6, tone: TONES[p.o.userData.kind as Shell] })
    }
  }

  private boom(at: Vector3, tone: string, power = 1, { smoke = '#6a5648', wood = 6, bolts = 5 } = {}) {
    const p: V = [at.x, at.y, at.z], lean = this.options.lean ? .5 : 1
    this.puffs.puff({ at: p, go: [0, 2.5, 3], spread: 8 * power, count: Math.round(18 * power * lean), size: [1.1 * power, 4.6 * power], life: [.5, 1.3], tone: smoke, hot: tone, glow: 5, lift: 2 })
    this.puffs.puff({ at: p, go: [0, 4, 0], spread: 4 * power, count: Math.round(8 * lean), size: [1.4 * power, 6.5 * power], life: [1.3, 2.8], tone: smoke, alpha: .5, lift: 2.5 })
    this.sparks.burst({ at: p, count: Math.round(190 * power * lean), go: [0, 6, 4], spread: 16 * power, size: .2, life: 1.3, tone })
    this.sparks.burst({ at: p, count: Math.round(70 * lean), go: [0, 3, 0], spread: 9 * power, size: .34, life: .5, tone: '#fff0c8' })
    if (wood) this.scraps.throw(0, wood, p, { go: [0, 9, 5], spread: 8 })
    if (bolts) this.scraps.throw(1, bolts, p, { go: [0, 8, 4], spread: 9, size: 1.3 })
    this.shocks.ring(p, 11 * power, { life: .42, tone, turn: this.camera.quaternion })
    this.blaze[1] = 420 * power
    this.lights[1]!.position.copy(at).add(new Vector3(0, 1, 3))
    this.lights[1]!.color.set(tone)
  }
  private ease(slow: number, seconds: number) {
    if (this.options.calm) return
    this.slow = Math.min(this.slow, slow)
    this.slowFor = Math.max(this.slowFor, seconds)
  }
  feel(team: number, mood: Mood, seconds = 1.6) {
    this.mood[team] = mood
    this.moodFor[team] = seconds
  }
  /** Someone says something between the story scenes. */
  speak(who: Speaker, seconds: number) {
    if (who === 'kip' || who === 'russet') this.talks[who === 'kip' ? 0 : 1] = seconds
    else if (who === 'appraiser') this.bossTalk = seconds
  }

  tell(n: News, game: HeavyStarch) {
    const { puffs, sparks, scraps, shocks, walkers } = this, team = n.team, w = walkers[team], tone = TONES[n.kind ?? 0]!, calm = this.options.calm
    if (n.type === 'launch') {
      if (team <= 1) {
        const at = w!.muzzle.getWorldPosition(new Vector3()), go = w!.muzzle.getWorldDirection(new Vector3()), p: V = [at.x, at.y, at.z]
        w!.kick()
        puffs.puff({ at: p, go: [go.x * 9, go.y * 9 + 1, go.z * 9], spread: 3, count: 14, size: [.7, 3.2], life: [.5, 1.5], tone: '#d9cab4', hot: tone, glow: 4 })
        sparks.burst({ at: p, go: [go.x * 16, go.y * 16 + 2, go.z * 16], spread: 6, count: 110, size: .17, life: .7, tone })
        this.blaze[1] = 420
        this.lights[1]!.position.copy(at)
        this.lights[1]!.color.set(tone)
        this.shake += n.kind === STARCH ? 1.2 : .28
        if (n.kind === STARCH) this.ease(.25, 1.1)
      } else if (game.phase !== 'lesson') this.shake += .3
    } else if (n.type === 'hit') {
      const at = this.spot(team, n.deck!)
      w!.hit(n.kind === MASH ? 1.3 : n.kind === TOTS ? .6 : 1)
      if (game.giant) walkers[1 - team]!.hit(.7)
      this.boom(at, tone, n.kind === MASH ? 1.25 : n.kind === TOTS ? .6 : 1, n.kind === MASH ? { smoke: '#8a5ab8', wood: 7, bolts: 4 } : {})
      this.shake += n.kind === TOTS ? .4 : .9
      if (!calm) this.stage?.flash(.16, tone)
      if (n.kind !== TOTS) this.ease(.3, .28)
      this.feel(team, n.kind === MASH ? 'shock' : 'angry')
      if (n.by! <= 1) this.feel(n.by!, 'happy')
      this.land.cheer(1)
    } else if (n.type === 'block') {
      const at = this.spot(team, 1, 5.4), p: V = [at.x, at.y, at.z]
      sparks.burst({ at: p, go: [0, 7, 7], spread: 13, count: 220, size: .17, life: 1, tone: '#ffd060' })
      shocks.ring(p, 9, { life: .35, tone: '#ffd98a', turn: this.camera.quaternion })
      scraps.throw(4, 7, p, { go: [0, 9, 6], spread: 6, size: 1.6 })
      this.blaze[1] = 620
      this.lights[1]!.position.copy(at)
      this.lights[1]!.color.set('#ffd060')
      w!.hit(.4)
      this.shake += .5
      this.feel(team, 'smug')
      this.land.cheer(.8)
    } else if (n.type === 'dodge') {
      const at = w!.position
      this.boom(new Vector3(at.x, 1, at.z + 1), tone, .9, { smoke: '#9a6ac0', wood: 0, bolts: 0 })
      this.feel(team, 'happy')
      this.land.cheer(.9)
    } else if (n.type === 'melt' || n.type === 'clash') {
      const at = this.spot(team, n.deck ?? 2, 7), p: V = [at.x, at.y, at.z]
      puffs.puff({ at: p, go: [0, 2, 3], spread: 5, count: 9, size: [.8, 3.4], life: [.5, 1.1], tone: '#f2ffe8', alpha: .7 })
      sparks.burst({ at: p, go: [0, 5, 0], spread: 9, count: 60, tone: TONES[n.kind ?? 2], size: .2 })
      this.feel(team, 'smug')
    } else if (n.type === 'vent') {
      const at = w!.position
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * 6.28
        puffs.puff({ at: [at.x + Math.sin(a) * 3, 13 + Math.sin(i * 3) * 2, at.z + Math.cos(a) * 3], go: [Math.sin(a) * 11, 4, Math.cos(a) * 11], spread: 2, count: 4, size: [1, 5.5], life: [.8, 1.7], tone: '#ffffff', alpha: .6 })
      }
      shocks.ring([at.x, 12, at.z], 22, { life: .7, tone: '#e9ffe0' })
      this.shake += .25
    } else if (n.type === 'padjump') {
      const at = w!.position
      puffs.puff({ at: [at.x, .6, at.z], go: [0, 2, 0], spread: 6, count: 12, size: [1, 3.6], life: [.5, 1.2], tone: DUST, alpha: .7 })
    } else if (n.type === 'landed') {
      const at = w!.position, hard = game.has(team, 'springs') ? 1.6 : 1
      shocks.ring([at.x, .3, at.z], 20 * hard, { life: .6, tone: '#f2cf9a' })
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * 6.28
        puffs.puff({ at: [at.x + Math.sin(a) * 2, .5, at.z + Math.cos(a) * 2], go: [Math.sin(a) * 9 * hard, 1, Math.cos(a) * 9 * hard], spread: 1, count: 2, size: [1, 3.6], life: [.7, 1.5], tone: DUST, alpha: .6 })
      }
      this.shake += .55 * hard
    } else if (n.type === 'dronedown') {
      for (const [id, d] of this.drones) if (d.on === team && d.deck === n.deck && !game.drones.some(o => o.id === id)) {
        this.boom(d.o.position.clone(), '#ffc25a', .62, { smoke: '#8a8478', wood: 0, bolts: 9 })
        scraps.throw(3, 6, [d.o.position.x, d.o.position.y, d.o.position.z], { spread: 4, float: 1 })
        break
      }
      if (n.by !== undefined && n.by <= 1) this.feel(n.by, 'smug')
      this.land.cheer(.7)
    } else if (n.type === 'carrierhit') {
      this.ship.hit()
      this.boom(this.ship.position.clone().add(new Vector3(0, -1, 2)), tone, 1, { wood: 0, bolts: 8 })
      scraps.throw(3, 12, [this.ship.position.x, this.ship.position.y, this.ship.position.z + 2], { spread: 7, float: 1 })
      this.shake += .6
      if (game.carrier <= 0) this.ease(.3, .7)
    } else if (n.type === 'bonk' || n.type === 'wrong') {
      const at = n.type === 'bonk' ? this.spot(team, n.deck ?? 1) : this.drawerSpot(n.deck ?? 1, game.bossPhase === 1 ? 1 : game.bossPhase === 2 ? 0 : team)
      puffs.puff({ at: [at.x, at.y, at.z], spread: 4, count: 7, size: [.6, 2], life: [.3, .7], tone: '#e4dccb' })
      scraps.throw(1, 2, [at.x, at.y, at.z], { spread: 5 })
    } else if (n.type === 'bite') {
      const at = this.spot(team, n.deck!)
      sparks.burst({ at: [at.x, at.y, at.z], go: [0, 4, 5], spread: 8, count: 90, tone: '#ffd070' })
      scraps.throw(0, 2, [at.x, at.y, at.z], { spread: 4 })
      w!.hit(.35)
      this.feel(team, 'scared')
    } else if (n.type === 'drawerhit') {
      const at = this.drawerSpot(n.deck!, n.by!)
      this.boss.smash(n.deck!, n.by!)
      this.boom(at, tone, 1.7, { smoke: '#b0a898', wood: 0, bolts: 9 })
      scraps.throw(3, 34, [at.x, at.y, at.z], { go: [0, 8, 8], spread: 10, size: 1.5, life: 8, float: 1 })
      this.bossMood.hurt = 1.4
      this.shake += 1.1
      if (!calm) this.stage?.flash(.18, tone)
      this.ease(.25, .5)
      for (const i of [0, 1]) this.feel(i, 'happy', 2.4)
      this.land.cheer(1)
    } else if (n.type === 'starch') {
      const at = this.boss.body.localToWorld(new Vector3(0, 18.4, 6))
      for (let i = 0; i < 4; i++) this.boom(at.clone().add(new Vector3(this.dice(-6, 6), this.dice(-8, 8), this.dice(0, 3))), i % 2 ? '#ffe9b0' : '#ffb35a', 2.1, { smoke: '#c8b89a', wood: 0, bolts: 10 })
      scraps.throw(3, 80, [at.x, at.y, at.z], { go: [0, 12, 8], spread: 16, size: 1.7, life: 10, float: 1 })
      this.boss.hit(1.5)
      this.shake += 1.6
      if (!calm) this.stage?.flash(.42, '#fff0cc')
      this.ease(.18, 1.6)
    } else if (n.type === 'hay') {
      const d = this.dummies[team]!, at = d.localToWorld(new Vector3(0, 4.4, 1.6))
      d.pop()
      scraps.throw(4, 40, [at.x, at.y, at.z], { go: [0, 9, 3], spread: 9, size: 1.5, life: 3.5 })
      this.boom(at, tone, .7, { smoke: '#e2c488', wood: 0, bolts: 0 })
      this.feel(team, 'happy')
    } else if (n.type === 'ko') {
      const at = this.spot(1 - team, 1)
      for (let i = 0; i < 3; i++) this.boom(at.clone().add(new Vector3(this.dice(-3, 3), this.dice(-4, 4), 0)), i ? '#ff9a3a' : '#fff0c8', 1.7, { wood: 9, bolts: 9 })
      scraps.throw(2, 6, [at.x, at.y, at.z], { go: [0, 10, 6], spread: 9, size: 1.6 })
      this.shake += 1.5
      if (!calm) this.stage?.flash(.3, '#fff0d0')
      this.ease(.16, 1.5)
      this.feel(team, 'happy', 6)
      this.feel(1 - team, 'shock', 6)
      this.land.cheer(1.6)
    } else if (n.type === 'blown') {
      const at = this.spot(team, 0, 2)
      this.boom(at, '#ff8a3a', 1.1, { smoke: '#3a3230' })
      this.shake += .8
      this.feel(team, 'shock')
    } else if (n.type === 'floored') this.feel(team, 'shock', 1.2)
    else if (n.type === 'boom') {
      const at = this.spot(team, n.deck ?? 1, 1)
      this.boom(at, '#ff8a3a', .7)
    } else if (n.type === 'pass') {
      const o = thing(n.kind as Shell)
      o.scale.setScalar(1.5)
      o.userData.kind = n.kind
      this.scene.add(o)
      this.passes.push({ o, from: team, t: 0 })
      this.feel(team, 'happy', 1)
    } else if (n.type === 'crank') {
      const at = new Vector3(SPOTS.town, 5.5, -1)
      sparks.burst({ at: [at.x, at.y, at.z], spread: 6, count: 40, tone: ORANGE })
      this.shake += .2
    } else if (n.type === 'part') {
      const part = BENCH.flat()[n.kind!]!, o = this.benchParts.get(part)
      if (o) {
        const at = o.getWorldPosition(new Vector3())
        sparks.burst({ at: [at.x, at.y, at.z], go: [0, 9, 2], spread: 8, count: 240, tone: '#ffe08a', size: .2, life: 1.4 })
        shocks.ring([at.x, at.y, at.z], 9, { turn: this.camera.quaternion, tone: '#ffe08a' })
      }
      this.feel(team, 'happy', 3)
    } else if (n.type === 'phase') this.fallen = 0
  }

  // ------------------------------------------------------------ cameras
  /** Close on one brother on his roof: 0 face to face, 1 low with the machine's grin, 2 over the other's shoulder */
  private onto(team: number, kind: number): Eye {
    const w = this.walkers[team]!, a = this.actors[team]!.getWorldPosition(new Vector3()), turn = w.rotation.y, side = team ? 1 : -1, front = new Vector3(Math.sin(turn), 0, Math.cos(turn)), right = new Vector3(front.z, 0, -front.x)
    if (kind === 1) return { at: w.position.clone().addScaledVector(front, 16).addScaledVector(right, -side * 3.5).setY(6.4), to: w.position.clone().addScaledVector(right, side * .5).setY(13.6), fov: 38, blur: .9 }
    if (kind === 2) return { at: a.clone().addScaledVector(front, 11).addScaledVector(right, side * 4.5).add(new Vector3(0, 2.3, 0)), to: a.clone().add(new Vector3(0, 1, 0)).addScaledVector(right, side * 1.2), fov: 36, blur: 1.2 }
    return { at: a.clone().addScaledVector(front, 8.2).addScaledVector(right, -side * 1.7).add(new Vector3(0, 1.7, 0)), to: a.clone().add(new Vector3(0, 1.45, 0)).addScaledVector(right, -side * .9), fov: 38, blur: 1.3 }
  }
  private wide(cx: number, t: number): Eye {
    return { at: new Vector3(cx + Math.sin(t * .13) * 3, 6.5, 48), to: new Vector3(cx, 9.6, 0), fov: 30 }
  }
  private story(game: HeavyStarch, cx: number): { key: string; eye: Eye } {
    const id = game.scene, { i, line, part } = sceneLine(id, game.t), t = game.t / 30, lead = sceneLead(id) / 30, k = clamp(part, 0, 1), who = (line ?? SCENES[id][i])?.[0]
    const v = (x: number, y: number, z: number) => new Vector3(cx + x, y, z), eye = (at: Vector3, to: Vector3, fov = 30, blur?: number): Eye => ({ at, to, fov, blur })
    const bossFace = (close = 1): Eye => {
      const b = this.boss.position, f = new Vector3(Math.sin(this.boss.rotation.y), 0, Math.cos(this.boss.rotation.y))
      // With the walker in front of it there is less room, so the camera comes closer with a wider lens.
      if (game.giant) return eye(b.clone().addScaledVector(f, 21 * close).add(new Vector3(-8, 19, 0)), b.clone().add(new Vector3(0, 30, 0)), 50, .8)
      return eye(b.clone().addScaledVector(f, 34 * close).add(new Vector3(-5, 15, 0)), b.clone().add(new Vector3(0, 31.5, 0)), 32, .8)
    }
    if (id === 'prologue') {
      const view = i < 0 ? 'valley' : SCENES.prologue[i]?.[3], shot = (at: Vector3, to: Vector3, fov = 30, blur?: number) => ({ key: view!, eye: eye(at, to, fov, blur) })
      if (view === 'valley') {
        // With reduced motion it is one still look over the yard.
        const way = this.options.calm ? 1 : clamp(t / this.since(id, 1), 0, 1), on = way * way * (3 - 2 * way)
        return shot(route[0].getPoint(on).add(v(0, 0, 0)), route[1].getPoint(on).add(v(0, 0, 0)), 42, .25)
      }
      if (view === 'arrive') return shot(v(lerp(-16, -9, k), lerp(2.2, 4, k), lerp(30, 23, k)), v(0, lerp(4, 11, smoothstep(k, 0, .8)), 0), 40)
      if (view === 'pair') return shot(v(lerp(6, 2.5, k), lerp(17, 18.4, k), lerp(17, 13.5, k)), v(0, 18, 0), 36, .8)
      if (view === 'empty') return shot(v(lerp(-3, -7, k), lerp(9, 7, k), lerp(28, 44, k)), v(0, 9.5, 0), 34)
      if (view === 'saw') return shot(v(0, 9, 30 + k * 6), v(0, 9.5, 0), 34)
      if (view === 'halves') return shot(v(0, lerp(3, 6.5, k), lerp(42, 50, k)), v(0, 9.5, 0), 30)
      // Close to the open side of the red half, and then over to the blue one
      if (view === 'inside') return shot(v(lerp(-9, 9, smoothstep(k, .45, .75)), 9, lerp(23, 20, k)), v(lerp(-12, 12, smoothstep(k, .45, .75)), 9.6, 0), 46, .4)
      if (view === 'crowd') return shot(v(lerp(-22, -14, k), 5, 46), v(lerp(-4, 0, k), 8.5, 0), 36)
      if (view === 'county') return shot(v(lerp(-8, -4, k), 3, 44), v(4, 20, -60), 30)
      if (view === 'goal') return shot(v(lerp(-3, 3, k), lerp(9, 6, k), 52), v(1, 14, -30), 36)
      if (who === 'appraiser') return { key: 'face', eye: bossFace(1.15) }
    }
    if (id === 'clamp') {
      if (i < 1 || t < 4.6) return { key: 'c0', eye: t < 2.9 ? eye(v(-9, 4, -24), v(0, 8, 0), 34) : eye(v(0, 6.5, -lerp(21, 27, clamp((t - 2.9) / 2, 0, 1))), v(0, 11, 0), 36) }
      if (i === 1) return { key: 'c1', eye: eye(v(lerp(-5, 5, k), 7.5, -24), v(0, 12.2, 0), 36, .8) }
    }
    if (id === 'stand_intro') {
      if (i < 1) return { key: 's0', eye: eye(v(-3, lerp(2.5, 8, clamp(t / 5, 0, 1)), 36), v(3, 17, -50), 36) }
      if (i === 2) return { key: 's2', eye: eye(v(0, 9, 25), v(0, 4, 0), 30, .8) }
    }
    if (id === 'epilogue') {
      if (i < 1) return { key: 'e0', eye: eye(v(lerp(-24, -17, clamp(t / 6, 0, 1)), 9, 32), v(3, 14, -26), 38) }
      if (who === 'garnet' || i === 1) {
        // The giant stands right in front of the cab: further off than this and the camera is inside it.
        const at = this.boss.garnet.getWorldPosition(new Vector3()), f = this.boss.garnet.getWorldDirection(new Vector3())
        return { key: 'e' + (i === 1 ? 'cab' : 'garnet' + i % 2), eye: eye(at.clone().addScaledVector(f, i === 1 ? lerp(10, 8, k) : 9).add(new Vector3(i % 2 ? 2 : -2.4, i === 1 ? 3.4 : 2, 0)), at.clone().add(new Vector3(0, 1.3, 0)), i === 1 ? 42 : 30, 1.1) }
      }
      if (who === 'grandpa') return { key: 'e9', eye: eye(v(lerp(-19, -7, (i - 8 + k) / 2), 8, -27), v(0, 12, 0), 36) }
    }
    if (id === 'duel2_intro' && i < 1) return { key: 'd2', eye: eye(v(lerp(-9, -3, clamp(t / 4, 0, 1)), 4.5, 15), v(0, 4.4, -5.5), 32, .8) }
    if (id.startsWith('duel2_') && id !== 'duel2_intro') {
      if (i < 2) return { key: 'dr', eye: eye(v(lerp(-13, -6, clamp(t / 4, 0, 1)), 8, 17), v(0, 6, -9), 36, .6) }
      if (i >= 3) return { key: 'dc', eye: eye(v(lerp(5, 2, k), 9, 9), v(0, 4.8, -5.5), 34, .9) }
    }
    if (id === 'raid_intro' && i < 2) return { key: 'r' + i, eye: i < 1 ? eye(v(-6, 3, 42), v(2, 19, -20), 34) : eye(v(4, 12, 20), v(0, 20.5, -12), 32, .8) }
    if (id === 'duel1_intro' && i < 0) return { key: 'd1', eye: eye(v(lerp(-26, -10, clamp(t / 1, 0, 1)), 5, 40), v(0, 8, 0), 32) }
    if (i < 0 || t < lead) return { key: 'w' + id, eye: game.giant ? eye(v(-14, 6, -26), v(0, 11, 0), 36) : this.wide(cx, t) }
    if (who === 'appraiser') return { key: 'a' + i, eye: this.ship.visible && id.startsWith('raid') ? eye(v(3 + i, 13, 16), v(0, 20, -12), 34, .8) : bossFace(i % 2 ? .85 : 1.1) }
    if (who === 'kip' || who === 'russet') {
      const e = this.onto(who === 'kip' ? 0 : 1, game.giant || id === 'clamp' || id === 'prologue' ? i % 2 ? 0 : 2 : [0, 1, 2][i % 3]!)
      e.at.lerp(e.to, k * .07)
      return { key: who + i, eye: e }
    }
    return { key: 'w' + i, eye: this.wide(cx, t) }
  }
  private film(game: HeavyStarch, cx: number, dt: number) {
    const t = this.clock, { camera } = this, v = (x: number, y: number, z: number) => new Vector3(cx + x, y, z)
    let key: string = game.phase, eye: Eye = this.wide(cx, t), pace = 2.2
    if (game.phase === 'scene') {
      const s = this.story(game, cx)
      key = game.scene + s.key
      eye = s.eye
      // The words sit in the lower bar, so the faces sit a little higher.
      eye.to.y -= Math.tan(eye.fov * Math.PI / 360) * eye.at.distanceTo(eye.to) * .07
      pace = 7
    } else if (game.phase === 'pick') {
      key = 'pick' + cx
      eye = { at: v(Math.sin(t * .3) * 1.5, 9.2, 27), to: v(0, 7.4, 4), fov: 31, blur: .6 }
    } else if (game.phase === 'ko') {
      const loser = this.walkers[1 - game.winner]!.position, k = smoothstep(game.t, 0, KO)
      key = 'ko'
      eye = { at: new Vector3(loser.x - (game.winner ? -1 : 1) * lerp(20, 9, k), lerp(5, 7, k), lerp(34, 25, k)), to: new Vector3(loser.x, lerp(9, 6, k), 0), fov: 34, blur: .8 }
      pace = 3.2
    } else if (game.phase === 'lesson') eye = { at: v(Math.sin(t * .2) * 1.5, 7, 51), to: v(0, 9.2, 0), fov: 30 }
    else if (game.phase === 'raid') eye = { at: v(Math.sin(t * .17) * 4, 8, 51), to: v(0, game.wave > 3 ? 13 : 11.5, -2), fov: 31 }
    else if (game.phase === 'stand') eye = { at: v(-2 + Math.sin(t * .2) * 1.5, 13, 41), to: v(2, 12.5, -24), fov: 38 }
    else if (game.giant) eye = { at: v(1 + Math.sin(t * .16) * 2, 14, 41), to: v(1.5, 14.8, -18), fov: 43 }
    // Lean toward what winds up, and follow a mortar into the sky.
    if (game.phase !== 'scene' && game.phase !== 'ko') for (const s of game.shots) {
      if (s.wind > 0) {
        const k = 1 - s.wind / s.windFor, x = s.from <= 1 ? this.walkers[s.from]!.position.x : s.from === BOSS && game.phase !== 'lesson' ? this.boss.position.x : cx
        eye.to.x = lerp(eye.to.x, x, .16 * k)
        eye.fov -= 1.6 * k
      } else if (s.kind === MASH && s.to <= 1) eye.to.y += Math.sin(clamp(s.t / s.flight, 0, 1) * Math.PI) * 2.4
    }
    if (game.phase === 'duel' && game.duelling === 2) eye.at.y += 4.5
    if (key !== this.cutOn && (!this.cutOn || game.phase === 'scene' || this.cutOn.includes('_') || this.cutOn.startsWith('prologue') || Math.abs(this.eye.at.x - eye.at.x) > 60 || key.startsWith('pick') || this.cutOn.startsWith('pick') || this.cutOn.startsWith('clamp') || this.cutOn.startsWith('epilogue'))) this.eye = { ...eye, at: eye.at.clone(), to: eye.to.clone() }
    this.cutOn = key
    const e = this.eye, near = 1 - Math.exp(-pace * dt)
    e.at.lerp(eye.at, near)
    e.to.lerp(eye.to, near)
    e.fov = lerp(e.fov, eye.fov, near)
    this.stage.look.blur = damp(this.stage.look.blur, eye.blur ?? .55, 5, dt)
    const q = this.options.calm ? 0 : Math.min(1.4, this.shake), far = e.at.distanceTo(e.to)
    camera.position.copy(e.at).add(new Vector3(Math.sin(t * .9) * .09 + Math.sin(t * 61) * q * .36, Math.cos(t * .7) * .07 + Math.sin(t * 73) * q * .36, 0))
    camera.position.y = Math.max(camera.position.y, ground(camera.position.x, camera.position.z) + 1)
    camera.up.set(Math.sin(t * 57) * q * .008, 1, 0)
    camera.lookAt(e.to)
    // A tall window needs a wider lens to keep both machines in the picture.
    const fov = camera.aspect < 1.6 ? 2 * Math.atan(Math.tan(e.fov * Math.PI / 360) * 1.6 / camera.aspect) * 180 / Math.PI : e.fov
    if (Math.abs(fov - camera.fov) > .01) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    this.stage.look.focus = far
    this.stage.look.depth = Math.max(5, far * .85)
  }

  /** Above a machine, as a part of the picture from 0 to 1: for the sign with the answer to what comes at it */
  over(team: number, giant = false) {
    const w = this.walkers[team]!, v = w.position.clone().add(new Vector3(giant ? 0 : team ? .8 : -.8, giant ? 21 : 19.4, 0)).project(this.camera)
    return [v.x / 2 + .5, .5 - v.y / 2] as const
  }

  /** `calls`: how many screens refreshes this picture takes, for the small picture that is drawn every other time */
  draw(ms: number, game: HeavyStarch, part: number, calls = 1) {
    this.paint(ms, game, part)
    this.stage.render(ms / calls)
  }
  paint(ms: number, game: HeavyStarch, part: number) {
    const real = Math.min(.05, ms / 1000)
    // Slow motion is only for the eye: the rules keep their own time.
    this.slowFor = Math.max(0, this.slowFor - real)
    this.slow = damp(this.slow, this.slowFor > 0 ? this.slow : 1, 5, real)
    const dt = real * this.slow, t = this.clock += dt, cx = this.middle(game), { phase } = game
    this.stage.look.smear = damp(this.stage.look.smear ?? 0, this.slow < .6 ? .8 : 0, 8, real)
    this.shake = Math.max(0, Math.min(1.6, this.shake) - real * 2.2)
    const scene = phase === 'scene' ? sceneLine(game.scene, game.t) : undefined, speaker = scene?.line?.[0], sceneMood = scene?.line?.[2]
    const cut = this.act !== cx
    this.act = cx
    if (cut) this.air.follow(cx, 0, 0)

    // ------------------------------------------------------------ the two machines
    const whole = game.giant && !(phase === 'scene' && game.scene === 'clamp' && game.t < 2.9 * 30) || (phase === 'scene' && game.scene === 'prologue' && scene!.i < SAW)
    /** The opening shows them at work inside. */
    const tour = phase === 'scene' && game.scene === 'prologue' && SCENES.prologue[scene!.i]?.[3] === 'inside'
    for (const team of [0, 1]) {
      const w = this.walkers[team]!, m = game.machines[team]!, c = game.core(team), p = game.pilots[team]!, goal = this.place(game, team), x = cx + goal.x
      const jumpy = cut || Math.abs(w.position.x - x) > 30 || (phase === 'scene' && game.t < 4)
      const before = w.position.x
      w.position.x = jumpy ? x : damp(w.position.x, x, 6, dt)
      w.position.z = jumpy ? goal.z : damp(w.position.z, goal.z, 5, dt)
      w.rotation.y = jumpy ? goal.turn : damp(w.rotation.y, goal.turn, 5, dt)
      const own = game.shots.find(s => s.from === team && s.wind > 0), wind = own ? 1 - (own.wind - part) / own.windFor : 0, jump = c.jump > 0 ? clamp((36 - c.jump + part) / 36, .01, 1) : 0
      const talking = speaker === (team ? 'russet' : 'kip') ? 1 : 0
      this.talks[team] = Math.max(0, this.talks[team]! - real)
      this.moodFor[team] = Math.max(0, this.moodFor[team]! - real)
      const hull = game.giant ? c.hull / GIANT : m.hull / HULL, resting: Mood = hull < .3 ? 'scared' : team ? 'angry' : 'smug'
      const mood: Mood = talking && sceneMood ? sceneMood : this.moodFor[team]! > 0 ? this.mood[team]! : phase === 'scene' ? team ? 'smug' : 'brave' : phase === 'stand' ? 'scared' : game.giant ? 'brave' : resting
      const face = phase === 'scene' && game.giant ? [0, 0] : [Math.sin(t * .7 + team) * .2 + (team ? .3 : -.3) * -1, game.shots.some(s => s.kind === MASH && s.wind <= 0) ? .8 : 0]
      const left = game.giant || phase === 'scene' && game.scene === 'clamp' ? PATCHES : Math.ceil(m.hull / HULL * PATCHES)
      if (left !== this.patched[team]) {
        w.armour(left, at => this.scraps.throw(0, 5, [at.x, at.y, at.z], { spread: 5 }))
        this.patched[team] = left
      }
      for (const part of m.parts) w.bolt(part)
      w.pose(dt, {
        walk: goal.walk || clamp((w.position.x - before) / Math.max(.001, dt) * .25 * Math.sign(Math.sin(goal.turn) || 1), -1.4, 1.4), jump, shield: game.giant && !whole ? 0 : c.shield, aim: own?.deck ?? m.aim,
        loaded: own ? [own.kind, ...m.loaded] : m.loaded, wind, hot: c.heat > 84, mood, talk: talking || (this.talks[team]! > 0 ? 1 : 0), down: goal.down, look: face as [number, number], whole, open: whole || tour || phase === 'lesson',
        rider: tour ? { x: 7.5 + Math.sin(t * 1.3 + team * 2) * 4, y: 3.6, face: Math.cos(t * 1.3 + team * 2) > 0 ? 1 : -1, speed: Math.abs(Math.cos(t * 1.3 + team * 2)) * 3, carry: Math.cos(t * 1.3 + team * 2) > 0, act: false } : whole || phase === 'scene' ? undefined : { x: p.body.x, y: p.body.y, face: p.body.face, speed: Math.abs(p.body.vx) * .4, carry: p.hands !== null, act: p.act !== '' }
      })
      // On the roof for a talk
      const a = this.actors[team]!
      a.visible = (phase === 'scene' && !tour) || phase === 'pick' || phase === 'over'
      if (a.visible) {
        a.position.set(0, w.saddle, .3)
        a.mood = mood
        a.talk = talking
        a.pose = mood === 'happy' && talking ? 'cheer' : mood === 'scared' ? 'fall' : talking && (mood === 'angry' || mood === 'brave') ? 'throw' : 'free'
        if (goal.down > .5) a.pose = talking ? 'fall' : 'free'
        this.twist[team] = damp(this.twist[team]!, game.giant || game.scene === 'clamp' ? (team ? 1 : -1) * -.45 : (team ? 1 : -1) * .12, 5, dt)
        a.rotation.y = this.twist[team]! + Math.sin(t * .8 + team) * .08
        a.gaze = talking ? undefined : [team ? .5 : -.5, 0]
        a.update(dt)
      }
      // Smoke tells the truth: white is steam, black is trouble.
      const smoke = c.heat > 84 ? 26 : m.hull < HULL * .35 && !game.giant ? 14 : 3.5 + c.burn / 120
      for (const stack of w.stacks) if (this.dice() < dt * smoke / w.stacks.length) {
        const at = stack.getWorldPosition(new Vector3())
        this.puffs.puff({ at: [at.x, at.y + .3, at.z], go: [.6, 3, 0], spread: .5, count: 1, size: [.6, 2.8], life: [1.1, 2.4], tone: m.hull < HULL * .35 ? '#3a3330' : '#efe6d8', alpha: .5, lift: 1.4 })
      }
      for (const d of m.damage) if (d.kind === 'fire' && this.dice() < dt * 13) {
        const at = this.spot(team, d.deck, lerp(-2.5, 3, d.x / WIDE))
        this.puffs.puff({ at: [at.x, at.y, at.z], go: [0, 3.4, 0], spread: .8, count: 1, size: [1, .5], life: [.35, .8], tone: '#ff5a1a', hot: '#ffd24a', glow: 4, lift: 4 })
      } else if (d.kind === 'leak' && this.dice() < dt * 9) {
        const at = this.spot(team, d.deck, lerp(-2.5, 3, d.x / WIDE))
        this.puffs.puff({ at: [at.x, at.y, at.z], go: [0, 1, 4], spread: 1, count: 1, size: [.4, 1.9], life: [.4, .9], tone: '#ffffff', alpha: .6 })
      }
      if (this.talks[team]! > 0) a.talk = 1
    }
    // The clamp: two halves of a grin meet.
    const shut = phase === 'scene' && game.scene === 'clamp' && game.t / 30 > 2.9 ? 1 : 0
    if (shut && !this.joined) {
      for (const y of [6, 11, 16]) this.sparks.burst({ at: [cx, y, 0], go: [0, 5, -9], spread: 20, count: 420, size: .24, life: 1.8, tone: y === 11 ? '#fff0c0' : ORANGE })
      this.shocks.ring([cx, .4, 0], 26, { life: .9 })
      this.scraps.throw(0, 16, [cx, 10, -1], { go: [0, 8, -7], spread: 9 })
      this.scraps.throw(2, 7, [cx, 10, -1], { go: [0, 9, -7], spread: 9, size: 1.5 })
      this.shake = 1.6
      if (!this.options.calm) this.stage.flash(.26, '#fff0c8')
      this.ease(.28, 1.2)
      this.land.cheer(2)
    }
    this.joined = shut
    if (phase === 'scene' && game.scene === 'prologue' && scene!.i === SAW) {
      // Grandpa's saw goes down the middle.
      const y = lerp(16, 6.5, clamp(scene!.part * 1.3, 0, 1))
      if (this.dice() < dt * 40) this.sparks.burst({ at: [cx, y, 4], go: [0, 3, 7], spread: 8, count: 60, tone: '#ffc050' })
      this.shake = Math.max(this.shake, .18)
    }

    // ------------------------------------------------------------ practice
    this.dummies.forEach((d, team) => {
      d.visible = phase === 'lesson' && game.beat < 4
      if (!d.visible) return
      const w = this.walkers[team]!, side = team ? 1 : -1
      d.position.set(cx + side * 3.6, 0, 1.5)
      const aim = w.position.clone().sub(d.position)
      d.rotation.y = Math.atan2(aim.x, aim.z) + (game.beat === 0 ? -side * .5 : 0)
      const s = game.shots.find(s => s.from === BOSS && s.to === team), fly = s && s.wind <= 0 ? clamp((s.t + part) / s.flight, 0, 1) : 0
      d.pose(dt, t, { beat: game.beat, wind: s ? 1 - s.wind / s.windFor : 0, fly, kind: s?.kind as Shell | undefined, done: game.done[team]! }, d.worldToLocal(w.position.clone().setY(0)))
    })

    // ------------------------------------------------------------ the county
    const { boss, ship } = this, id = game.scene, line = scene?.i ?? 0
    const shows = phase === 'stand' || (game.giant && !(phase === 'scene' && id === 'clamp')) || phase === 'over' || (phase === 'scene' && ((id === 'prologue' && line >= COUNTY) || id === 'stand_intro' || id === 'clamp'))
    boss.visible = shows
    if (shows) {
      const far = id === 'prologue' ? -62 : phase === 'stand' ? lerp(-64, -42, clamp(game.t / 1500, 0, 1)) : id === 'stand_intro' && phase === 'scene' ? -70 + Math.min(8, game.t / 40) : id === 'clamp' ? -44 : -34
      const side = id === 'prologue' ? 5 : game.giant && phase !== 'scene' ? 9 : phase === 'stand' ? 4 : 7, moving = (phase === 'scene' && (id === 'prologue' || id === 'stand_intro')) || phase === 'stand'
      if (cut || boss.position.distanceTo(new Vector3(cx + side, 0, far)) > 60) boss.position.set(cx + side, 0, far)
      boss.position.x = damp(boss.position.x, cx + side, 2.4, dt)
      boss.position.z = damp(boss.position.z, far, 2.4, dt)
      boss.rotation.y = damp(boss.rotation.y, game.giant && phase !== 'scene' ? -.28 : 0, 4, dt)
      this.fallen = damp(this.fallen, (id === 'epilogue' && phase === 'scene') || phase === 'over' || (game.bossPhase === 4 && game.broken) ? 1 : 0, 1.6, dt)
      this.bossTalk = Math.max(0, this.bossTalk - real)
      this.bossMood.hurt = Math.max(0, this.bossMood.hurt - dt)
      const own = phase === 'lesson' ? undefined : game.shots.find(s => s.from === BOSS && s.wind > 0), past = [0, 0, 4, 8, 11][game.bossPhase] ?? 0
      boss.pose(dt, {
        drawers: phase === 'boss' ? game.drawers : [], broken: game.giant ? (phase === 'scene' && id === 'boss_intro' ? 0 : past + Math.min(4, game.broken)) : 0, wind: own ? { kind: own.kind as Shell, k: 1 - own.wind / own.windFor } : undefined,
        talk: speaker === 'appraiser' || this.bossTalk > 0 ? 1 : 0, walk: moving ? .7 : .12, music: phase === 'boss' && game.music > 0 && game.broken < 4, vault: (phase === 'boss' && game.bossPhase === 4) || (phase === 'scene' && id === 'boss_final'),
        fall: this.fallen, look: [game.giant && phase !== 'scene' ? -.5 : 0, -.5]
      })
      if (this.fallen > .2 && this.dice() < dt * 20) this.puffs.puff({ at: [boss.position.x + this.dice(-8, 8), this.dice(6, 22), boss.position.z + 5], go: [0, 3, 1], spread: 1, count: 1, size: [1, 5], life: [1.5, 3], tone: '#5a524c', alpha: .55, lift: 2 })
      const garnet = boss.garnet
      if (garnet.visible) {
        garnet.talk = speaker === 'garnet' ? 1 : 0
        garnet.mood = speaker === 'garnet' ? sceneMood! : 'sleepy'
        garnet.rotation.y = 0
        garnet.pose = speaker === 'garnet' && sceneMood === 'smug' ? 'salute' : 'free'
      }
    }
    // The flying office and its drones
    ship.visible = (phase === 'raid' && game.carrier >= 0 && (game.wave >= 3 || game.t < 9999)) || (phase === 'scene' && (id === 'raid_intro' || id === 'raid_win'))
    if (ship.visible) {
      const fighting = phase === 'raid' && game.wave > 3, gone = (phase === 'scene' && id === 'raid_win') || (fighting && game.carrier <= 0), own = game.shots.find(s => s.from === CARRIER && s.wind > 0)
      const goal = new Vector3(cx + Math.sin(t * .4) * 3, fighting ? 20 : 24, fighting ? -11 : -30)
      if (phase === 'scene' && id === 'raid_intro') goal.set(cx + lerp(40, 0, smoothstep(game.t, 0, 90)), lerp(34, 21, smoothstep(game.t, 0, 90)), -13)
      if (gone) goal.set(ship.position.x + 1, Math.max(-16, ship.position.y - 7), ship.position.z - 3)
      if (cut || ship.position.distanceTo(goal) > 90) ship.position.copy(goal)
      ship.position.lerp(goal, 1 - Math.exp(-2.4 * dt))
      ship.pose(dt, { hull: fighting ? game.carrier / CARRIER_HULL : 1, wind: own ? { kind: own.kind as Shell, k: 1 - own.wind / own.windFor } : undefined })
      if (gone || (fighting && game.carrier < 5)) if (this.dice() < dt * 24) this.puffs.puff({ at: [ship.position.x + this.dice(-5, 5), ship.position.y, ship.position.z], go: [0, 2, 0], spread: 1, count: 1, size: [1, 4.4], life: [.9, 2], tone: '#3e3632', hot: '#ffa040', glow: gone ? 4 : 0, alpha: .7 })
    }
    for (const d of phase === 'boss' ? game.drawers : []) {
      const key = `${d.side}${d.deck}${d.kind}`
      if (!this.asks.has(key)) {
        const o = thing(d.kind)
        this.scene.add(o)
        this.asks.set(key, { o, k: 0 })
      }
    }
    for (const [key, ask] of this.asks) {
      const d = phase === 'boss' ? game.drawers.find(d => `${d.side}${d.deck}${d.kind}` === key) : undefined, hurry = d && d.open < 150 ? 1 + Math.sin(t * 16) * .12 : 1
      ask.k = damp(ask.k, d ? 1 : 0, d ? 6 : 14, dt)
      if (!d && ask.k < .03) {
        this.scene.remove(ask.o)
        this.asks.delete(key)
        continue
      }
      const at = this.drawerSpot(Number(key[1]), Number(key[0]))
      ask.o.position.set(at.x - 1.2, at.y + Math.sin(t * 2.4) * .25, at.z + 7)
      ask.o.rotation.set(0, t * 1.6, 0)
      ask.o.scale.setScalar(Math.max(.01, ask.k) * hurry * 3.9)
    }
    for (const d of game.drones) {
      let it = this.drones.get(d.id)
      if (!it) {
        it = { o: new Drone(), on: d.on, deck: d.deck, side: d.side }
        it.o.scale.setScalar(1.25)
        it.o.position.copy(ship.visible ? ship.position : new Vector3(cx + (d.on ? 40 : -40), 26, -20))
        this.scene.add(it.o)
        this.drones.set(d.id, it)
      }
      const w = this.walkers[d.on]!, on = w.body.localToWorld(new Vector3((d.on ? 1 : -1) * 1.1, FLOORS[d.deck]! + 1.2, lerp(-1.5, 3.6, d.side))), far = d.t < 0 ? 1 : 0
      const goal = far ? on.clone().add(new Vector3(Math.sin(t * 2 + d.id) * 5, 9 + Math.cos(t * 1.7 + d.id) * 3, 7)) : on.add(new Vector3(0, Math.sin(t * 9 + d.id) * .12, .5))
      it.o.position.lerp(goal, 1 - Math.exp(-(far ? 1.6 : 6) * dt))
      it.o.rotation.y = damp(it.o.rotation.y, far ? 0 : Math.PI + (d.on ? -.6 : .6), 6, dt)
      it.o.pose(dt, far ? 0 : 1)
      if (!far && this.dice() < dt * 12) this.sparks.burst({ at: [it.o.position.x, it.o.position.y, it.o.position.z], go: [0, 2, 3], spread: 4, count: 9, size: .13, life: .5, tone: '#ffd070' })
    }
    for (const [key, d] of this.drones) if (!game.drones.some(o => o.id === key)) {
      this.scene.remove(d.o)
      this.drones.delete(key)
    }

    // ------------------------------------------------------------ props
    this.land.crate.position.x = damp(this.land.crate.position.x, SPOTS.cliff + (phase === 'scene' && id === 'duel2_intro' ? 0 : phase === 'duel' && game.duelling === 2 || phase === 'ko' ? game.crate * .085 : 0), 3, dt)
    this.lidUp = damp(this.lidUp, phase === 'scene' && id.startsWith('duel2_') && id !== 'duel2_intro' && line >= 3 ? 1 : 0, 3, dt)
    this.land.lidOfCrate.rotation.x = -this.lidUp * 1.9
    this.bench.visible = phase === 'pick'
    if (this.bench.visible) {
      this.bench.position.set(cx, 0, 7)
      const all = BENCH.find(list => list.some(p => game.bench.includes(p))) ?? BENCH[0]
      for (const [part, o] of this.benchParts) {
        const slot = all.indexOf(part), there = game.bench.includes(part), on = game.bench[game.point] === part && !game.clock
        o.visible = slot >= 0 && there
        o.position.set((slot - 1) * 5, damp(o.position.y, on ? 7.3 + Math.sin(t * 3) * .2 : 5.9, 8, dt), 0)
        o.rotation.y += dt * (on ? 1.9 : .5)
        o.scale.setScalar(damp(o.scale.x, on ? 1.6 : 1.1, 9, dt))
      }
    }
    this.chain.visible = phase === 'stand' || (phase === 'scene' && id === 'clamp' && game.t < 88)
    if (this.chain.visible) {
      const gap = Math.abs(this.walkers[1].position.x - this.walkers[0].position.x)
      this.chain.position.set(cx, 6.2, 0)
      this.chain.scale.set(gap + 1, 1 + Math.sin(t * 30) * .02, 1)
    }

    this.fly(game, part, dt)
    this.land.update(dt, t)
    this.film(game, cx, real)
    this.air.follow(this.eye.to.x, 0, Math.max(-8, this.eye.to.z * .5))
    this.scraps.update(dt)
    this.shocks.update(dt)
    this.puffs.update(dt, this.camera)
    this.sparks.update(this.stage.renderer, this.slow)
    this.lights.forEach((l, i) => {
      l.intensity = this.blaze[i]!
      this.blaze[i] = damp(this.blaze[i]!, 0, 9, real)
    })
  }
  dispose() {
    this.air.dispose()
    for (const p of this.actors) p.dispose()
    this.stage?.dispose()
    this.scene.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose()
    })
  }
}
