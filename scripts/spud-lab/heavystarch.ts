/** Heavy Starch, piece by piece: bun scripts/spud-lab/shoot.ts scripts/spud-lab/heavystarch.ts walkers */
import { Mesh, PerspectiveCamera, PlaneGeometry, Scene, Vector3 } from 'three/webgpu'
import { soil } from '../../app/games/spud/materials'
import { WEATHER, outdoors } from '../../app/games/spud/world'
import { Walker } from '../../app/games/heavystarch/walker'
import { SPOTS, canyon } from '../../app/games/heavystarch/canyon'
import { HeavyStarch } from '../../app/games/heavystarch/engine'
import { Inside } from '../../app/games/heavystarch/inside'
import { Appraiser, Carrier, Drone, Dummy } from '../../app/games/heavystarch/rig'
import { Outside } from '../../app/games/heavystarch/outside'
import { SCENES, sceneLine, sceneTicks } from '../../app/games/heavystarch/script'
import { lab, type LabScene } from './lab'

function place(from: [number, number, number], at: [number, number, number], x = 0, gap = 12, fov = 30): LabScene {
  const scene = new Scene(), camera = new PerspectiveCamera(fov, 16 / 9, .5, 1500), air = outdoors(scene, { ...WEATHER.golden, haze: [70, 420] }, 46), land = canyon(scene)
  camera.position.set(...from)
  camera.lookAt(...at)
  air.follow(x, 0, 0)
  const pair = [new Walker(0), new Walker(1)]
  pair.forEach((o, i) => {
    o.position.set(x + (i ? 1 : -1) * gap, 0, 0)
    o.rotation.y = (i ? -1 : 1) * .72
    scene.add(o)
  })
  return { scene, camera, sun: air.sun, look: { rays: .3, contact: 1.6, blur: .6, focus: 50, depth: 60 }, ready: r => air.reflect(r), update(dt, t) {
    land.update(dt, t)
    pair.forEach((o, i) => {
      if (t > .1) o.armour(i ? 4 : 6)
      o.pose(dt, { aim: i ? 2 : 1, loaded: [i ? 1 : 0], shield: i ? 1 : 0, mood: i ? 'angry' : 'smug', rider: { x: 8, y: 3.6, face: 1, speed: 0, carry: true, act: false } })
    })
  } }
}

function walkers(from: [number, number, number], at: [number, number, number], turn: number, gap: number, whole = false): LabScene {
  const scene = new Scene(), camera = new PerspectiveCamera(30, 16 / 9, .5, 1500), air = outdoors(scene, WEATHER.golden, 30)
  camera.position.set(...from)
  camera.lookAt(...at)
  const floor = new Mesh(new PlaneGeometry(400, 400).rotateX(-Math.PI / 2), soil('#b87a4a', { scale: .3 }))
  floor.receiveShadow = true
  scene.add(floor)
  const pair = [new Walker(0), new Walker(1)]
  pair.forEach((o, i) => {
    o.position.set((i ? 1 : -1) * gap, 0, 0)
    o.rotation.y = (i ? -1 : 1) * turn
    if (whole) o.position.x *= -1
    scene.add(o)
  })
  return { scene, camera, sun: air.sun, look: { rays: .25, contact: 1.5 }, ready: r => air.reflect(r), update(dt, t) {
    pair.forEach((o, i) => {
      if (!whole && t > .1) o.armour(i ? 4 : 6)
      o.pose(dt, { aim: i ? 2 : 1, loaded: [i ? 1 : 0], shield: i ? 1 : 0, mood: i ? 'angry' : 'smug', whole, rider: { x: 8, y: 3.6, face: 1, speed: 0, carry: true, act: false } })
    })
  } }
}
/** A laptop in the middle of a game that the computer plays */
function inside(team: number, chapter: number, ticks: number): LabScene {
  const view = new Inside(team), game = new HeavyStarch(5, 0, { bots: 1, skill: 1, chapter })
  const play = () => {
    game.play()
    view.step(game)
    for (const n of game.news.splice(0)) view.tell(n, game)
  }
  let due = 0
  return { scene: view.scene, camera: view.camera, sun: view.air.sun, look: Inside.look, ready: (r, stage) => {
    view.stage = stage
    view.air.reflect(r, .5)
    for (let i = 0; i < ticks; i++) play()
  }, update(dt) {
    for (due += dt * 30; due >= 1; due--) play()
    view.paint(dt * 1000, game, { me: game.pilots[team]!.body, part: due })
  } }
}
/** The TV in the middle of a game: plays until `when` is true, then shows a second of it */
function tv(chapter: number, when: (game: HeavyStarch) => boolean, more = 0, seed = 5): LabScene {
  const view = new Outside(), game = new HeavyStarch(seed, 0, { bots: 1, skill: 1, chapter })
  let due = 0
  const play = () => {
    game.play()
    for (const n of game.news.splice(0)) view.tell(n, game)
  }
  return { scene: view.scene, camera: view.camera, sun: view.air.sun, look: Outside.look, ready: (r, stage) => {
    view.stage = stage
    view.air.reflect(r)
    for (let i = 0; i < 30000 && !when(game); i++) {
      game.play()
      game.news.length = 0
    }
    for (let i = 0; i < more; i++) game.play()
    for (let i = 0; i < 90; i++) view.paint(33, game, 0)
  }, update(dt) {
    for (due += dt * 30; due >= 1; due--) play()
    view.paint(dt * 1000, game, due)
  } }
}
const line = (id: string, t: number) => (g: HeavyStarch) => g.phase === 'scene' && g.scene === id && g.t >= t
function rig(what: 'boss' | 'vault' | 'small'): LabScene {
  const scene = new Scene(), camera = new PerspectiveCamera(30, 16 / 9, .5, 1500), air = outdoors(scene, { ...WEATHER.golden, haze: [90, 500] }, 46), floor = new Mesh(new PlaneGeometry(600, 600).rotateX(-Math.PI / 2), soil('#b87a4a', { scale: .3 }))
  floor.receiveShadow = true
  scene.add(floor)
  const o = new Appraiser(), ship = new Carrier(), drone = new Drone(), dummies = [new Dummy(0), new Dummy(1)]
  if (what === 'small') {
    ship.position.set(0, 17, -8)
    drone.position.set(0, 6, 12)
    dummies[0]!.position.set(-14, 0, 0)
    dummies[1]!.position.set(14, 0, 0)
    scene.add(ship, drone, ...dummies)
    camera.position.set(0, 9, 50)
    camera.lookAt(0, 10, 0)
  } else {
    scene.add(o)
    camera.position.set(18, 12, 62)
    camera.lookAt(0, 20, 0)
  }
  return { scene, camera, sun: air.sun, look: { rays: .2, contact: 1.6 }, ready: r => air.reflect(r), update(dt, t) {
    o.pose(dt, what === 'vault' ? { vault: true, broken: 11, music: true } : { drawers: [{ deck: 1, side: 0, kind: 1, open: 400 }, { deck: 2, side: 1, kind: 0, open: 400 }], broken: 4, wind: { kind: 2, k: .8 }, look: [.4, -.5] })
    ship.pose(dt, { hull: .6, wind: { kind: 0, k: 1 } })
    drone.pose(dt, 1)
    dummies.forEach((d, i) => d.pose(dt, t, { beat: i ? 2 : 1, wind: 1, fly: i ? .4 : .2, kind: i ? 1 : 0, done: false }, new Vector3(-10, 0, 0)))
  } }
}
void lab({
  duel: () => tv(1, g => g.phase === 'duel' && g.shots.some(s => s.wind === 1 && s.kind === 1), 40),
  hit: () => tv(1, g => g.phase === 'duel' && g.news.some(n => n.type === 'hit')),
  lesson: () => tv(0, g => g.phase === 'lesson' && g.beat === 1 && g.shots.some(s => s.wind < 9)),
  raid: () => tv(2, g => g.phase === 'raid' && g.wave > 3 && g.drones.length > 1, 60),
  stand: () => tv(4, g => g.phase === 'stand' && g.winch > .4),
  clamp: () => tv(4, line('clamp', 82)),
  clash: () => tv(5, g => g.phase === 'boss' && g.drawers.length > 0 && g.shots.some(s => s.from === 2 && s.wind > 5 && s.wind < 15)),
  smash: () => tv(5, g => g.phase === 'boss' && g.shots.some(s => s.to === 2 && s.t >= s.flight - 12)),
  pick: () => tv(1, g => g.phase === 'pick' && g.t > 20),
  ...Object.fromEntries(SCENES.prologue.map((_, i) => ['opening' + i, () => tv(0, g => g.phase === 'scene' && g.scene === 'prologue' && sceneLine('prologue', g.t).i === i && sceneLine('prologue', g.t).part > .45)])),
  ...Object.fromEntries([1, 50, 90, 125, 155, 185].map(t => ['flight' + t, () => tv(0, line('prologue', t))])),
  climb: () => inside(0, 0, sceneTicks('prologue') + 18),
  talk: () => tv(1, line('duel1_intro', 20)),
  talk2: () => tv(1, line('duel1_intro', 120)),
  garnet: () => tv(5, line('epilogue', 520)),
  boss: () => rig('boss'),
  vault: () => rig('vault'),
  small: () => rig('small'),
  kip: () => inside(0, 1, 700),
  russet: () => inside(1, 1, 900),
  hatch: () => inside(0, 5, 1200),
  yard: () => place([0, 6.5, 47], [0, 9.5, 0]),
  road: () => place([SPOTS.road - 20, 5, 44], [SPOTS.road - 8, 12, 0], SPOTS.road),
  cliff: () => place([SPOTS.cliff, 13, 48], [SPOTS.cliff, 7, 0], SPOTS.cliff, 15),
  town: () => place([SPOTS.town, 9, 52], [SPOTS.town, 12, 0], SPOTS.town),
  walkers: () => walkers([0, 7, 44], [0, 8.4, 0], .95, 11),
  red: () => walkers([-4, 8, 24], [-9, 9, 0], .9, 9),
  whole: () => walkers([10, 6, 30], [0, 9, 0], 0, 0, true)
})
