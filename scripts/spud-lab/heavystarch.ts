/** Heavy Starch, piece by piece: bun scripts/spud-lab/shoot.ts scripts/spud-lab/heavystarch.ts walkers */
import { Mesh, PerspectiveCamera, PlaneGeometry, Scene } from 'three/webgpu'
import { soil } from '../../app/games/spud/materials'
import { WEATHER, outdoors } from '../../app/games/spud/world'
import { Walker } from '../../app/games/heavystarch/walker'
import { SPOTS, canyon } from '../../app/games/heavystarch/canyon'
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
void lab({
  yard: () => place([0, 6.5, 47], [0, 9.5, 0]),
  road: () => place([SPOTS.road - 20, 5, 44], [SPOTS.road - 8, 12, 0], SPOTS.road),
  cliff: () => place([SPOTS.cliff, 13, 48], [SPOTS.cliff, 7, 0], SPOTS.cliff, 15),
  town: () => place([SPOTS.town, 9, 52], [SPOTS.town, 12, 0], SPOTS.town),
  walkers: () => walkers([0, 7, 44], [0, 8.4, 0], .95, 11),
  red: () => walkers([-4, 8, 24], [-9, 9, 0], .9, 9),
  whole: () => walkers([10, 6, 30], [0, 9, 0], 0, 0, true)
})
