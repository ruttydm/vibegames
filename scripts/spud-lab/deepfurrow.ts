/** Deep Furrow without the site: bun scripts/spud-lab/shoot.ts scripts/spud-lab/deepfurrow.ts under finale */
import { Group, Mesh, PerspectiveCamera, PlaneGeometry, Scene } from 'three/webgpu'
import { Crowd } from '../../app/games/deepfurrow/crowd'
import { Furrow } from '../../app/games/deepfurrow/engine'
import { Hill } from '../../app/games/deepfurrow/hill'
import { Harvester } from '../../app/games/deepfurrow/harvester'
import { hero, landmark, Leaves, trinket, worm } from '../../app/games/deepfurrow/props'
import { Under } from '../../app/games/deepfurrow/under'
import { soil } from '../../app/games/spud/materials'
import { outdoors, WEATHER, type Weather } from '../../app/games/spud/world'
import { lab, type LabScene } from './lab'

/** Two computers play until `seconds` into the act. */
export function match(act: number, seconds: number, seed = 5) {
  const f = new Furrow(seed, 0, { bots: 1, skill: 2, act: act as 1 })
  while (f.stage.mode !== 'play' && f.beats < 5000) f.step()
  for (let i = 0; i < seconds * 30 && f.playing; i++) f.step()
  return f
}
function table(weather: Weather, distance = 14, high = 3): { scene: Scene; camera: PerspectiveCamera; lab: LabScene } {
  const scene = new Scene(), camera = new PerspectiveCamera(30, 16 / 9, .1, 1500), air = outdoors(scene, weather, 24), floor = new Mesh(new PlaneGeometry(300, 300).rotateX(-Math.PI / 2), soil('#7a6a3a'))
  floor.receiveShadow = true
  scene.add(floor)
  camera.position.set(0, high + 1.5, distance)
  camera.lookAt(0, high * .7, 0)
  return { scene, camera, lab: { scene, camera, sun: air.sun, look: { rays: .2 }, ready: r => air.reflect(r) } }
}
function under(act: number, seconds: number, team: number, seed = 5): LabScene {
  const f = match(act, seconds, seed), it = new Under(f, { team })
  let time = 0
  it.frame(0, 16 / 10)
  return { scene: it.scene, camera: it.camera, sun: it.sun, look: it.look, ready: r => it.reflect(r), update(dt) {
    time += dt
    while (time > 1 / 30) {
      time -= 1 / 30
      f.step()
      for (const item of f.news.splice(0)) it.tell(item)
    }
    it.update(dt, time * 30)
    it.frame(dt, it.camera.aspect)
  } }
}
function hill(act: number, seconds: number, seed = 5): LabScene {
  const f = match(act, seconds, seed), it = new Hill(f)
  let time = 0
  it.frame(0, 16 / 9)
  return { scene: it.scene, camera: it.camera, sun: it.air.sun, look: it.look, ready: r => it.reflect(r), update(dt) {
    time += dt
    while (time > 1 / 30) {
      time -= 1 / 30
      f.step()
      for (const item of f.news.splice(0)) it.tell(item)
    }
    it.update(dt, time * 30)
    it.frame(dt, it.camera.aspect)
  } }
}
void lab({
  rain: () => hill(1, 24),
  heap: () => hill(2, 17),
  trench: () => hill(3, 15),
  bloom: () => hill(4, 15),
  field: () => hill(5, 34),
  under: () => under(1, 24, 0),
  close: () => {
    const it = under(1, 24, 0), { update } = it
    return { ...it, update(dt, t) {
      update!(dt, t)
      it.camera.position.set(17, -25, 46)
      it.camera.lookAt(17, -25, 0)
    } }
  },
  taproot: () => under(4, 14, 1),
  finale: () => under(5, 30, 0),
  heroes: () => {
    const it = table(WEATHER.golden, 9, 2), both = [hero(0), hero(1)]
    both.forEach((o, i) => {
      o.position.x = i ? 1.5 : -1.5
      o.mood = i ? 'happy' : 'brave'
      it.scene.add(o)
    })
    return { ...it.lab, update: dt => both.forEach(o => o.update(dt)) }
  },
  crowd: () => {
    const it = table(WEATHER.golden, 13, 2), crowd = new Crowd(40), bugs = new Crowd(5, true)
    it.scene.add(crowd, bugs)
    return { ...it.lab, update(_, t) {
      crowd.begin()
      bugs.begin()
      for (let i = 0; i < 18; i++) crowd.add({ x: (i % 6 - 2.5) * 2, y: 0, z: 2 - Math.floor(i / 6) * 2.6, yaw: (i % 3 - 1) * .4, size: 1, phase: t * 9 + i, move: i % 5 ? 0 : 1, act: [0, 1, 2, -1][i % 4]!, kind: i % 4, team: Math.floor(i / 3) % 2, seed: i * .618 % 1 })
      for (let i = 0; i < 3; i++) bugs.add({ x: (i - 1) * 3, y: 0, z: 4.6, yaw: .5, size: .8, phase: t * 9 + i, move: 1, act: 1, kind: 0, team: 0, seed: i * .3 })
      crowd.end()
      bugs.end()
    } }
  },
  signs: () => {
    const it = table(WEATHER.golden, 24, 5)
    for (let i = 0; i < 6; i++) {
      const { above, below } = landmark(i)
      above.position.set((i - 2.5) * 5, 5.4, 0)
      below.position.set((i - 2.5) * 5, 4.6, 0)
      below.scale.y = .55
      it.scene.add(above, below)
    }
    return it.lab
  },
  things: () => {
    const it = table(WEATHER.golden, 8, 2), all = new Group(), leaves = new Leaves('#e33a28')
    for (let i = 0; i < 6; i++) {
      const o = trinket(i, i + 1)
      o.position.set((i - 2.5) * 1.5, .9, 1)
      all.add(o)
    }
    const w = worm(2)
    w.position.set(2, 2.6, 0)
    leaves.position.set(-2, 2, 0)
    it.scene.add(all, w, leaves)
    return { ...it.lab, update: dt => leaves.update(dt, .6) }
  },
  machine: () => {
    const it = table({ ...WEATHER.dusk, haze: [30, 190] }, 44, 9), o = new Harvester()
    o.rotation.y = -.75
    it.scene.add(o)
    it.camera.fov = 34
    return { ...it.lab, update: dt => o.update(dt, { roll: 1, night: 1 }) }
  }
})
