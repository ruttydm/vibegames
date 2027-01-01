/** The kit on show: potatoes in every mood, and every material on a ball. Look here before you change the kit. */
import { Group, Mesh, MeshStandardNodeMaterial, PerspectiveCamera, PlaneGeometry, PointLight, Scene, SphereGeometry, TorusKnotGeometry, CylinderGeometry, type Material } from 'three/webgpu'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { cloth, glaze, glow, liquid, metal, paint, skin, soil, wood } from '../../app/games/spud/materials'
import { Potato, lump, type Mood, type Pose } from '../../app/games/spud/potato'
import { Puffs, WEATHER, grass, outdoors, rimLight, type Weather } from '../../app/games/spud/world'
import { lab, type LabScene } from './lab'
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js'

const noise = new ImprovedNoise(), hill = (x: number, z: number) => noise.noise(x * .06, 0, z * .06) * 2.2 * Math.min(1, Math.hypot(x, z) / 14) + Math.max(0, -z - 30) * .12
function field(scene: Scene) {
  const g = new PlaneGeometry(200, 200, 200, 200)
  g.rotateX(-Math.PI / 2)
  const p = g.attributes.position!
  for (let i = 0; i < p.count; i++) p.setY(i, hill(p.getX(i), p.getZ(i)))
  g.computeVertexNormals()
  const o = new Mesh(g, soil('#8a5632', { scale: 1.1 }))
  o.receiveShadow = true
  scene.add(o, grass({ count: 60000, place: (roll) => {
    const x = roll(-36, 36), z = roll(-50, 8)
    return noise.noise(x * .12, 5, z * .12) > -.12 - Math.max(0, -z - 6) * .02 && Math.hypot(x * .55, z) > 3.6 ? [x, hill(x, z), z] : undefined
  } }))
}
function outside(weather: Weather, people: [Mood, Pose, number, number, number][], extra?: (scene: Scene, puffs: Puffs) => void): LabScene {
  const scene = new Scene(), camera = new PerspectiveCamera(34, 16 / 9, .1, 1500), air = outdoors(scene, weather, 16), puffs = new Puffs()
  camera.position.set(0, 2.5, 11.5)
  camera.lookAt(0, 1.45, 0)
  field(scene)
  rimLight(scene, weather.horizon, 2.4, [6, 5, -9])
  scene.add(puffs)
  const all = people.map(([mood, pose, x, z, speed], i) => {
    const o = new Potato({ seed: i * 1.7 + 1, tone: ['#c8975c', '#a9614a', '#dcb063', '#8d5a7c'][i % 4], kit: i % 2 ? '#2f7fd6' : '#e4412f', iris: ['#4a7a3a', '#3a6a9a', '#7a4a1a'][i % 3], gear: i % 2 ? 'pot' : 'goggles' })
    o.mood = mood
    o.pose = pose
    o.position.set(x, hill(x, z), z)
    o.rotation.y = speed ? .95 : -x * .07
    scene.add(o)
    return { o, speed }
  })
  extra?.(scene, puffs)
  return { scene, camera, sun: air.sun, look: { focus: 11.5, depth: 9, blur: 1.1, rays: .3 }, ready: r => air.reflect(r), update(dt, t) {
    for (const { o, speed } of all) {
      o.update(dt, { speed })
      if (speed && Math.random() < .25) puffs.puff({ at: [o.position.x - .5, o.position.y + .1, o.position.z], count: 1, size: [.12, .55], tone: '#c89a6c', alpha: .55 })
    }
    if (weather !== WEATHER.night && Math.floor(t * 60) % 3 === 0) puffs.puff({ at: [-7.5, .6, -5], go: [0, 2.4, 0], spread: .5, count: 2, size: [.5, 2.4], life: [1, 2.2], tone: '#6a5a52', hot: '#ff8a2a', glow: 5, lift: 1 })
    puffs.update(dt, camera)
  } }
}
function shelf(): LabScene {
  const scene = new Scene(), camera = new PerspectiveCamera(30, 16 / 9, .1, 400), air = outdoors(scene, { ...WEATHER.golden, haze: [300, 900] }, 12)
  camera.position.set(0, 4.6, 15)
  camera.lookAt(0, 1.6, 0)
  const floor = new Mesh(new RoundedBoxGeometry(40, 1, 20, 4, .1), wood('#8a5a38', { scale: .5 }))
  floor.position.y = -.5
  const wall = new Mesh(new PlaneGeometry(60, 30), new MeshStandardNodeMaterial({ color: '#2d5a5c', roughness: .9 }))
  wall.position.z = -6
  floor.receiveShadow = wall.receiveShadow = true
  scene.add(floor, wall)
  const mats: Material[] = [skin('#cf9350'), paint('#e4412f'), metal('#d9a441'), metal('#7d858e', { rough: .4 }), wood('#a5683a'), cloth('#2f7fd6'), soil('#74452b', { scale: 1.5 }), glaze('#3f9a98'), liquid('#4fc0e8'), glow('#ff8a2a', 5, .4)]
  mats.forEach((m, i) => {
    const x = (i % 5 - 2) * 2.5, z = i < 5 ? 1.6 : -2.2, g = new Group()
    for (const [shape, dx, y] of [[i % 5 === 0 && i < 5 ? lump({ size: [.8, .8, .7] }) : new SphereGeometry(.75, 64, 48), -.35, .75], [new RoundedBoxGeometry(.9, .9, .9, 5, .09), .75, .45]] as const) {
      const o = new Mesh(shape, m)
      o.position.set(dx, y, dx > 0 ? .5 : 0)
      o.rotation.y = .5
      o.castShadow = o.receiveShadow = true
      g.add(o)
    }
    g.position.set(x, 0, z)
    scene.add(g)
  })
  const lamp = new PointLight('#ff9a3a', 30, 9)
  lamp.position.set(5, 1.4, -1.2)
  scene.add(lamp, new Mesh(new TorusKnotGeometry(.01, .005), mats[2]), new Mesh(new CylinderGeometry(.01, .01, .01), mats[1]))
  return { scene, camera, sun: air.sun, look: { rays: 0 }, ready: r => air.reflect(r) }
}
void lab({
  golden: () => outside(WEATHER.golden, [['brave', 'free', -2.6, 0, 0], ['happy', 'cheer', 0, .2, 0], ['smug', 'salute', 2.6, 0, 0], ['scared', 'fall', 5, -1.4, 0], ['angry', 'push', -5, -1.2, 0]]),
  face: () => {
    const it = outside(WEATHER.golden, [['happy', 'free', -1.15, 0, 0], ['angry', 'free', 1.15, 0, 0]])
    it.camera.position.set(.3, 2, 5.6)
    it.camera.lookAt(0, 1.55, 0)
    it.look = { ...it.look, focus: 5.2, depth: 3 }
    return it
  },
  dusk: () => outside(WEATHER.dusk, [['shock', 'free', -3, 0, 2.6], ['brave', 'carry', 0, .5, 2], ['angry', 'free', 3, -.2, 3]]),
  shelf
})
