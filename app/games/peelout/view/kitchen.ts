import { type DirectionalLight, BackSide, Color, Group, HemisphereLight, Mesh, MeshBasicNodeMaterial, PlaneGeometry, PMREMGenerator, PointLight, SphereGeometry, Vector3, type ColorRepresentation, type Node, type PerspectiveCamera, Scene, type WebGPURenderer } from 'three/webgpu';
import { cameraPosition, fog, mix, mx_noise_float, positionGeometry, positionWorld, smoothstep, uniform, uv, vec3 } from 'three/tsl'
import { ink } from '../../spud/materials'
import { dice } from '../../spud/potato'
import type { Look } from '../../spud/stage'
import { Build, lathe } from './build'
import type { Mats } from './mats'

/** How the kitchen is lit in an act */
export interface Hour {
  sun: ColorRepresentation
  power: number
  from: [number, number, number]
  sky: [ColorRepresentation, ColorRepresentation]
  fill: number
  fillSky: ColorRepresentation
  fillGround: ColorRepresentation
  env: number
  lamps: number
  haze: ColorRepresentation
  hazeFrom: [number, number]
  walls: ColorRepresentation[]
  look: Partial<Look>
}
export const HOURS: Record<'morning' | 'noon' | 'evening' | 'dusk' | 'cold', Hour> = {
  morning: { sun: '#ffe0b4', power: 5.6, from: [-.55, .62, -.5], sky: ['#fff1cf', '#9fd0e8'], fill: .7, fillSky: '#bcd8f4', fillGround: '#8a7462', env: .62, lamps: 9, haze: '#d8d3c2', hazeFrom: [34, 130], walls: ['#1f6f68', '#2b8378', '#175a58', '#e9d8b4'], look: { exposure: 1, rays: .16, raysColor: '#ffe6c0', saturation: 1.06, contrast: 1.1, shadows: '#e6ecff' } },
  noon: { sun: '#fff0d4', power: 4.9, from: [-.5, .68, -.5], sky: ['#f2fbff', '#8fd0f0'], fill: .62, fillSky: '#d4ecf6', fillGround: '#4a6a70', env: .85, lamps: 7, haze: '#c8dede', hazeFrom: [34, 130], walls: ['#e9dfc8', '#f4ecd8', '#d8ccb0', '#2f8f94'], look: { exposure: 1, rays: .15, raysColor: '#eaf6ff', saturation: 1.06, contrast: 1.1, shadows: '#e4f0ff' } },
  evening: { sun: '#ffb878', power: 5, from: [-.66, .48, -.5], sky: ['#ffd9a0', '#f0905a'], fill: .5, fillSky: '#c0b4d8', fillGround: '#6a4434', env: .6, lamps: 16, haze: '#c89878', hazeFrom: [32, 120], walls: ['#a8402c', '#bb4e34', '#8c3224', '#f0d8ac'], look: { exposure: 1, rays: .2, raysColor: '#ffc890', bloom: .28, contrast: 1.1, shadows: '#e6e4ff' } },
  cold: { sun: '#eaf4ff', power: 4.6, from: [-.5, .72, -.3], sky: ['#f2fbff', '#a8d4f0'], fill: .85, fillSky: '#c4e0ff', fillGround: '#5a7a9a', env: .8, lamps: 3, haze: '#b4d0e6', hazeFrom: [26, 90], walls: ['#8fb4c8', '#a4c4d4', '#7ba0b8', '#eaf2f4'], look: { exposure: .74, rays: .07, raysColor: '#dff0ff', saturation: 1.05, contrast: 1.12, shadows: '#dbe8ff', lights: '#f6fbff' } },
  dusk: { sun: '#ff9a5e', power: 4.2, from: [-.7, .42, -.45], sky: ['#ffb070', '#5a4a9a'], fill: .5, fillSky: '#8f9ae8', fillGround: '#54304a', env: .6, lamps: 20, haze: '#6a5484', hazeFrom: [30, 115], walls: ['#27406e', '#30508a', '#1c3058', '#e8c890'], look: { exposure: 1.05, rays: .22, raysColor: '#ffb080', bloom: .32, contrast: 1.12, shadows: '#dfe0ff' } }
}
const WALL = -33, FLOOR = -12, ROOF = 27

/** The room around the counter: walls of glazed tile, tall windows with the garden behind, copper, shelves and lamps. */
export function kitchen(scene: Scene, mats: Mats, hour: Hour, sun: DirectionalLight, { middle = 0, tall = 0 }: { middle?: number; tall?: number } = {}) {
  const b = new Build(), room = new Group(), roll = dice(5), lid = uniform(0).onRenderUpdate(({ camera }: { camera?: { userData: { all?: boolean } } | null }) => camera?.userData.all ? 0 : 1) as unknown as Node<'float'>
  const brass = mats.steel('#e2b04a', { rough: .18 }), copper = mats.steel('#e08a54', { rough: .16, stain: .5, side: true }), steel = mats.steel('#cdd2d6', { rough: .22, side: true }), iron = mats.steel('#4a4a50', { rough: .4 })
  const oak = mats.timber('#9a6238', { board: 1.6, long: 18 }), dark = mats.timber('#5a3420', { board: 2.4, long: 20 }), cream = mats.gloss('#f2e6cc'), paint = mats.plain('#2e4a44', .6)
  const wall = mats.tiles(hour.walls, { size: [2.6, 2.6], lean: .05, gap: .05 }), side = mats.tiles(hour.walls, { plane: 'zy', size: [2.6, 2.6], lean: .05, gap: .05 }), plaster = mats.plain('#ead9bb', .95)
  const floor = mats.tiles(['#e6d6b6', '#e6d6b6', '#4a2f26', '#4a2f26', '#4a2f26'], { plane: 'xz', size: [6, 6], gap: .09, rough: .22, lean: .012 })

  // Walls with three tall windows at the back, left of the middle
  const windows = [-37, -19, -1].map(x => x + middle), W = 6.4, LOW = 3.5, HIGH = 22
  const wallPart = (from: number, to: number, lo: number, hi: number) => b.add(wall, new PlaneGeometry(to - from, hi - lo), (from + to) / 2, (lo + hi) / 2, WALL)
  let x = middle - 95
  for (const at of windows) {
    wallPart(x, at - W, FLOOR, ROOF)
    wallPart(at - W, at + W, FLOOR, LOW)
    wallPart(at - W, at + W, HIGH, ROOF)
    x = at + W
  }
  wallPart(x, middle + 95, FLOOR, ROOF)
  for (const way of [-1, 1]) b.add(side, new PlaneGeometry(110, ROOF - FLOOR), middle + way * 72, (ROOF + FLOOR) / 2, WALL + 55, { ry: -way * Math.PI / 2 })
  b.add(plaster, new PlaneGeometry(190, 110), middle, ROOF, WALL + 55, { rx: Math.PI / 2 }).add(plaster, new PlaneGeometry(190, ROOF - FLOOR), middle, (ROOF + FLOOR) / 2, WALL + 105, { ry: Math.PI })
  b.add(floor, new PlaneGeometry(190, 110), middle, FLOOR, WALL + 55, { rx: -Math.PI / 2 })
  for (let i = -4; i < 5; i++) b.box(dark, middle + i * 21, ROOF - 1.1, WALL + 52, 2.2, 2.4, 104, .2)
  const bars = (to: Build) => {
    for (const at of windows) {
      for (const way of [-1, 1]) to.box(cream, at + way * W, (LOW + HIGH) / 2, WALL + .1, .9, HIGH - LOW + .9, 1.4, .14)
      for (const y of [LOW, HIGH]) to.box(cream, at, y, WALL + .1, W * 2 + .9, .9, 1.4, .14)
      to.box(cream, at, (LOW + HIGH) / 2, WALL + .1, .42, HIGH - LOW, .7, .1)
      for (const y of [8.6, 13.4, 18]) to.box(cream, at, y, WALL + .1, W * 2, .38, .6, .1)
      to.box(cream, at, LOW - .5, WALL + 1.2, W * 2 + 2.6, .5, 3, .14)
    }
  }
  bars(b)
  const day = new MeshBasicNodeMaterial({ fog: false }), leaves = mx_noise_float(vec3(positionGeometry.xy.mul(.3), 1)).add(mx_noise_float(vec3(positionGeometry.xy.mul(.9), 4)).mul(.6)), up = uv().y, light = mx_noise_float(vec3(positionGeometry.xy.mul(1.4), 9)).mul(.5).add(.5)
  day.colorNode = mix(mix(ink(hour.sky[0]).mul(2.4), ink(hour.sky[1]).mul(1.7), smoothstep(.35, 1, up)), mix(ink(new Color('#2f6a34').lerp(new Color(hour.sky[0]), .18)), ink(new Color('#a8c85a').lerp(new Color(hour.sky[0]), .35)).mul(1.5), light), smoothstep(-.12, .3, leaves.sub(up.mul(1.7)).add(.75))) as never
  mats.own(day)
  for (const at of windows) b.add(day, new PlaneGeometry(W * 2, HIGH - LOW), at, (LOW + HIGH) / 2, WALL - .4)
  b.quiet(day)

  // The worktop along the back wall, with cupboards
  b.box(oak, middle, -1, WALL + 4, 140, 1.3, 9, .14)
  for (let i = -8; i < 9; i++) {
    b.box(paint, middle + i * 8.2, -6.6, WALL + 7.6, 7.7, 9.4, .7, .16).box(paint, middle + i * 8.2, -6.6, WALL + 7.95, 5.9, 7.4, .3, .1)
    b.ring(brass, middle + i * 8.2 + 2.9, -5, WALL + 8.5, .42, .1)
  }
  // Copper pans on a rail
  const pan = (at: number, y: number, r: number) => {
    b.add(copper, lathe([[0, 0], [r * .92, 0], [r, r * .5], [r * 1.06, r * .5], [r * .97, -.08], [0, -.08]], 40), at, y, WALL + 2.2, { rx: Math.PI / 2 - .08 })
    b.box(iron, at, y + r + 1.5, WALL + 2, .34, 3.2, .14, .06).ring(iron, at, y + r + 3.3, WALL + 2, .24, .07)
  }
  const rail = middle + 23
  b.tube(brass, [[rail - 13, 18, WALL + 1.9], [rail, 17.9, WALL + 1.9], [rail + 15, 18, WALL + 1.9]], .16)
  ;[2.7, 2.2, 1.8, 2.5, 1.4, 2].forEach((r, i) => pan(rail - 11 + i * 4.9, 14.3 - r, r))
  // Shelves with plates, jars and bottles
  const shelf = (from: number, to: number, y: number) => {
    b.box(oak, (from + to) / 2, y, WALL + 2.2, to - from, .5, 4.2, .08)
    for (const at of [from + 1.4, to - 1.4]) b.tube(iron, [[at, y - .2, WALL + 3.9], [at, y - .5, WALL + 1.6], [at, y - 2.6, WALL + .3]], .13)
    for (let at = from + 1.4; at < to - 1;) {
      const kind = Math.floor(roll(0, 5)), r = roll(.55, 1), h = roll(1.5, 3)
      if (kind === 0) for (let i = 0; i < 6; i++) b.lathe(cream, [[0, 0], [.8, 0], [1.5, .2], [1.54, .28], [.8, .1], [0, .1]], at + .8, y + .25 + i * .17, WALL + 2.2)
      else if (kind === 1) b.lathe(mats.once('jar-glass', () => mats.glass('#d8efe6', { thick: .2 })), [[0, 0], [r, 0], [r, h], [r * .8, h + .1]], at + .4, y + .25, WALL + 2.2).can(mats.once('spice' + Math.floor(roll(0, 4)), () => mats.plain(['#c8562a', '#d8a42a', '#6a7a2a', '#8a3a2a'][Math.floor(roll(0, 4))]!, .9)), at + .4, y + .25 + h * .36, WALL + 2.2, r * .92, r * .92, h * .7).can(oak, at + .4, y + h + .5, WALL + 2.2, r * .84, r * .84, .5)
      else if (kind === 2) b.lathe(mats.once('bottle-green', () => mats.gloss('#1f4a2c', { rough: .05 })), [[0, 0], [.55, 0], [.55, 2], [.2, 2.8], [.2, 3.6], [.27, 3.6], [.27, 3.85], [0, 3.85]], at + .3, y + .25, WALL + 2.2)
      else if (kind === 3) b.lathe(mats.once('pot' + Math.floor(at) % 3, () => mats.gloss(['#d8482c', '#2f6f9a', '#e8b23a'][Math.floor(at + 300) % 3]!)), [[0, 0], [r, 0], [r * 1.15, h * .5], [r, h * .8], [r * .9, h * .8], [r, h * .5], [0, .2]], at + .4, y + .25, WALL + 2.2)
      else b.lathe(steel, [[0, 0], [r, 0], [r, h], [r * .5, h + .4], [0, h + .5]], at + .4, y + .25, WALL + 2.2)
      at += 1.9 + roll(0, 1)
    }
  }
  shelf(middle + 38, middle + 60, 15)
  shelf(middle + 38, middle + 60, 8.5)
  shelf(middle - 62, middle - 46, 13)
  // On the worktop: a knife block, scales, bread, a cauldron
  b.box(dark, middle + 32, 1.9, WALL + 3.4, 2.6, 4.4, 3, .2, { rx: -.28 })
  for (let i = 0; i < 4; i++) b.box(iron, middle + 31.2 + i * .55, 4.9, WALL + 2.8, .26, 2, .5, .1, { rx: -.28 })
  b.lathe(copper, [[0, 0], [3, 0], [3.6, 1], [3.6, 4.6], [3.9, 4.7], [3.9, 5], [3.4, 5], [3.3, 1]], middle + 16, -.35, WALL + 4)
  b.lathe(mats.gloss('#e8e0cc'), [[0, 0], [1.6, 0], [3, 2.4], [3.1, 2.4], [1.7, -.1]], middle + 9.5, -.35, WALL + 4)
  for (let i = 0; i < 7; i++) b.ball(mats.once('tomato', () => mats.gloss('#d8341f', { rough: .1 })), middle + 9.5 + Math.cos(i * 2.4) * 1.3, 2.3 + (i % 3) * .6, WALL + 4 + Math.sin(i * 2.4) * 1.2, .95)
  // Herbs on the window sill
  for (const at of windows) for (const way of [-3.4, 0, 3.4]) {
    b.lathe(mats.once('terracotta', () => mats.plain('#c46a3c', .9)), [[0, 0], [.75, 0], [1, 1.5], [1.1, 1.5], [1.1, 1.9], [.9, 1.9], [0, 1.6]], at + way, LOW - .2, WALL + 1.7)
    for (let i = 0; i < 26; i++) b.ball(mats.once('leaf', () => mats.plain('#4f8f34', .7, .08)), at + way + roll(-1, 1), LOW + 2.3 + roll(-.3, 1.5), WALL + 1.7 + roll(-.8, .8), roll(.22, .42), { s: [1, .5, 1.2], ry: roll(0, 3), rz: roll(-.6, .6) })
  }
  // Lamps over the counter
  const lamps: PointLight[] = [], bulbs = mats.glow('#ffd08a', 5)
  for (const at of [-18, 4, 26]) {
    const px = middle * .8 + at
    b.lathe(mats.once('shade', () => mats.gloss('#20463f', { side: true })), [[.5, 2.2], [.9, 2], [3.4, 0], [3.5, 0], [3.5, -.15], [3.3, -.15], [.9, 1.8]], px, 22.2, 4).ball(bulbs, px, 22.2, 4, .85).tube(iron, [[px, 24, 4], [px, ROOF, 4]], .08, { along: 2 })
    if (hour.lamps && at !== 26) {
      const light = new PointLight('#ffc27a', hour.lamps * 12, 60, 1.7)
      light.position.set(px, 20.6, 4)
      lamps.push(light)
      room.add(light)
    }
  }
  b.quiet(bulbs)
  const shell = b.group({ cast: false })
  room.add(shell)
  // What breaks the sun into patches: only its shadow is seen
  const gobo = new Build(), from = new Vector3(...hour.from).normalize(), away = 62
  const blind = mats.once('blind', () => {
    const m = new MeshBasicNodeMaterial()
    m.colorWrite = false
    m.depthWrite = false
    return mats.own(m)
  })
  for (let i = -5; i < 6; i++) {
    gobo.box(blind, i * 15, 0, 0, 3.4, 80, .2, 0)
    gobo.box(blind, i * 15 + 7.5, 0, 0, .5, 80, .2, 0)
  }
  for (let i = -4; i < 5; i++) gobo.box(blind, 0, i * 8, 0, 170, .45, .2, 0)
  const shades = gobo.group({ receive: false })
  shades.position.copy(from).multiplyScalar(away).add(new Vector3(middle, 0, 0))
  shades.lookAt(middle, 0, 0)
  room.add(shades)

  sun.color.set(hour.sun)
  sun.intensity = hour.power
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = .045
  sun.shadow.bias = -.0004
  sun.shadow.radius = 2.5
  const reach = 27
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach * .72, bottom: -reach * .72, near: 1, far: 130 })
  const fill = new HemisphereLight(hour.fillSky, hour.fillGround, hour.fill)
  room.add(fill)
  const step = reach * 2 / 2048 * 8
  /** In the garden the low sun is behind whoever watches */
  const outside = new Vector3(.62, .4, .68).normalize()
  const follow = (to: number) => {
    // In steps, or the edges of the shadows crawl
    sun.target.position.set(Math.round(to / step) * step, 0, -2)
    sun.color.set(to > 200 ? '#ffdca8' : hour.sun)
    sun.position.copy(to > 200 ? outside : from).multiplyScalar(70).add(sun.target.position)
    sun.target.updateMatrixWorld()
  }
  follow(middle)
  // Haze deepens the room; on a laptop a lid of steam also hides the cook's face.
  const view = positionWorld.sub(cameraPosition), steam = smoothstep(9 + tall, 14 + tall, positionWorld.y.add(mx_noise_float(positionWorld.mul(.12)).mul(3))).mul(lid).mul(smoothstep(6, 22, view.length()))
  scene.fogNode = fog(mix(ink(hour.haze), ink('#fff4e2'), lid.mul(.25)) as never, smoothstep(hour.hazeFrom[0], hour.hazeFrom[1], view.length()).mul(.62).max(steam.mul(.97)) as never)
  scene.background = new Color(hour.haze)
  scene.add(room)
  let mirror: { dispose: () => void } | undefined
  return {
    room, sun, follow, look: hour.look, hour,
    /** 1 on a laptop: his face is in the steam, and only the TV shows it */
    reflect(renderer: WebGPURenderer, x = middle) {
      const gen = new PMREMGenerator(renderer), keep = scene.fogNode
      scene.fogNode = null
      const target = gen.fromScene(scene, .01, .5, 200, { position: new Vector3(x, 3, 2) })
      scene.fogNode = keep
      scene.environment = target.texture
      scene.environmentIntensity = hour.env
      mirror?.dispose()
      mirror = target
      gen.dispose()
    },
    dispose() {
      mirror?.dispose()
      room.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose()
      })
      scene.remove(room)
    }
  }
}
export type Kitchen = ReturnType<typeof kitchen>
/** A dark ball around a closed place, like the inside of the freezer or under the colander */
export function dome(tone: ColorRepresentation, r = 120) {
  const m = new MeshBasicNodeMaterial({ side: BackSide, fog: false, color: tone })
  return new Mesh(new SphereGeometry(r, 24, 16), m)
}
export type Cam = PerspectiveCamera

/** What steel and skin mirror in a closed place: warm light from above, dark sides, a wooden floor. */
export function glimmer(renderer: WebGPURenderer, scene: Scene) {
  const small = new Scene(), m = new MeshBasicNodeMaterial({ side: BackSide }), y = positionGeometry.y.div(40), gen = new PMREMGenerator(renderer)
  const sides = mix(ink('#4a3020'), ink('#2c2a30'), smoothstep(-.5, .1, y)), slits = smoothstep(.55, .75, mx_noise_float(positionGeometry.mul(.16)).mul(.5).add(.5))
  m.colorNode = mix(sides, ink('#ffd8a0').mul(2.2), smoothstep(.45, 1, y)).add(ink('#ffc890').mul(slits).mul(3)) as never
  const ball = new Mesh(new SphereGeometry(40, 32, 20), m)
  small.add(ball)
  const target = gen.fromScene(small, .02, .5, 100)
  scene.environment = target.texture
  scene.environmentIntensity = .62
  gen.dispose()
  ball.geometry.dispose()
  m.dispose()
  return () => target.dispose()
}
