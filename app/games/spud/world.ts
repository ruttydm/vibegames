import { BackSide, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, DynamicDrawUsage, HemisphereLight, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, PMREMGenerator, Quaternion, Scene, SphereGeometry, SpriteNodeMaterial, Vector3, type ColorRepresentation, type WebGPURenderer, type Node } from 'three/webgpu'
import { cameraPosition, float, fog, instancedBufferAttribute, mix, mx_fractal_noise_float, mx_noise_float, positionGeometry, positionLocal, positionWorld, rotateUV, smoothstep, time, transformNormalToView, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import { ink, moved } from './materials'
import { dice } from './potato'

// Three.js keeps the shared uniforms of a shader in order of age, and makes this one only with the first shader. Made here, it is older than every scene,
// so a second scene like the first one has the very same shaders and starts at once.
;(cameraPosition as unknown as { shaderNode: { jsFunc: (builder: { camera: object }) => void } }).shaderNode.jsFunc({ camera: {} })

export interface Weather {
  top: ColorRepresentation
  middle: ColorRepresentation
  horizon: ColorRepresentation
  ground: ColorRepresentation
  sun: ColorRepresentation
  /** Where the sun stands: a direction, not a place */
  from: [number, number, number]
  power?: number
  /** 0 clear, 1 overcast */
  clouds?: number
  cloudColor?: ColorRepresentation
  /** Haze starts and ends here, in world units */
  haze?: [number, number]
  fill?: number
}
export const WEATHER = {
  golden: { top: '#2f78b0', middle: '#8cc4cf', horizon: '#ffcf8a', ground: '#8a6a50', sun: '#ffdcb4', from: [-.62, .5, .6], power: 3.9, clouds: .5, cloudColor: '#fff0dc', haze: [45, 260], fill: .8 },
  dusk: { top: '#1a1f4e', middle: '#8a5a96', horizon: '#ff9a68', ground: '#6a4658', sun: '#ffb07a', from: [-.8, .34, .3], power: 4.6, clouds: .55, cloudColor: '#ffa890', haze: [30, 190], fill: 1.5 },
  night: { top: '#060a1e', middle: '#122046', horizon: '#2c4a78', ground: '#141826', sun: '#9fc0ff', from: [.5, .7, .3], power: 1.7, clouds: .4, cloudColor: '#34487a', haze: [25, 150], fill: .6 },
  noon: { top: '#1f72c8', middle: '#63b0e6', horizon: '#d8eef2', ground: '#8a7a50', sun: '#fff2d6', from: [-.4, .85, .5], power: 4, clouds: .45, cloudColor: '#ffffff', haze: [60, 320], fill: .9 }
} satisfies Record<string, Weather>

/** Sky, sun, fill light, haze and reflections that all belong together. `reach` is how far shadows go. */
export function outdoors(scene: Scene, weather: Weather, reach = 40) {
  const { from, power = 4, clouds = .5, haze = [50, 250], fill = .8 } = weather
  const toSun = new Vector3(...from).normalize(), sunDir = uniform(toSun) as unknown as Node<'vec3'>
  // Uniforms, so the weather can turn while you play
  const tones = Object.fromEntries((['top', 'middle', 'horizon', 'ground', 'sun', 'cloudColor'] as const).map(key => [key, new Color(weather[key] ?? '#fff')])) as Record<'top' | 'middle' | 'horizon' | 'ground' | 'sun' | 'cloudColor', Color>
  const u = Object.fromEntries(Object.entries(tones).map(([key, tone]) => [key, uniform(tone)])) as unknown as Record<keyof typeof tones, Node<'vec3'>>
  const cover = uniform(clouds), near = uniform(haze[0]), rim = uniform(haze[1])
  const paintSky = (dir: Node<'vec3'>, detailed: boolean) => {
    const h = dir.y, air = mix(mix(u.horizon, u.middle, smoothstep(0, .28, h)), u.top, smoothstep(.15, .85, h))
    const toward = dir.dot(sunDir).max(0)
    let c = mix(air, u.ground, smoothstep(.0, -.12, h)) as unknown as Node<'vec3'>
    c = c.add(u.sun.mul(toward.pow(6).mul(.22).add(toward.pow(60).mul(.5)).add(smoothstep(.9992, .9997, toward).mul(detailed ? 30 : 0)))) as never
    if (detailed) {
      const p = vec3(dir.xz.div(h.max(.02).add(.12)), time.mul(.012)).mul(vec3(1.1, 1.1, 1))
      const shape = mx_fractal_noise_float(p, 5, 2.1, .52, 1) as unknown as Node<'float'>, shaded = mx_fractal_noise_float(p.add(vec3(sunDir.xz.mul(.16), 0)), 3, 2.1, .52, 1) as unknown as Node<'float'>
      const mass = smoothstep(cover.oneMinus().sub(.5), cover.oneMinus().add(.05), shape.add(.25)).mul(smoothstep(.015, .2, h)), lit = shape.sub(shaded).mul(1.5).add(.62).clamp(0, 1.3)
      c = mix(c, mix(mix(u.middle, u.ground, .3).mul(.9), u.cloudColor, lit).add(u.sun.mul(toward.pow(8).mul(.5))), mass.mul(.92)) as never
    }
    return c
  }
  const dome = (detailed: boolean) => {
    const m = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false, fog: false })
    m.colorNode = paintSky(positionGeometry.normalize() as never, detailed) as never
    const o = new Mesh(new SphereGeometry(1, 48, 32), m)
    o.scale.setScalar(900)
    o.frustumCulled = false
    return o
  }
  const sky = dome(true)
  sky.onBeforeRender = (_r, _s, camera) => {
    sky.position.setFromMatrixPosition(camera.matrixWorld)
    sky.updateMatrixWorld()
  }
  const sun = new DirectionalLight(weather.sun, power)
  sun.castShadow = true
  sun.shadow.mapSize.set(3072, 3072)
  sun.shadow.normalBias = .035
  sun.shadow.bias = -.0003
  sun.shadow.radius = 3
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 6 })
  /** Keep the shadows around what the camera looks at. */
  const follow = (x = 0, y = 0, z = 0) => {
    sun.target.position.set(x, y, z)
    sun.position.copy(toSun).multiplyScalar(reach * 3).add(sun.target.position)
    sun.target.updateMatrixWorld()
  }
  follow()
  const light = new HemisphereLight(new Color(weather.middle).lerp(new Color('#fff'), .35), weather.ground, fill)
  scene.add(sky, sun, sun.target, light)
  // Haze takes the colour of the sky behind it, warmer toward the sun and thicker near the ground.
  const view = positionWorld.sub(cameraPosition), far = view.length(), dir = view.normalize()
  const tint = mix(u.horizon, u.middle, .35).add(u.sun.mul(dir.dot(sunDir).max(0).pow(5).mul(.35)))
  const low = smoothstep(18, 0, positionWorld.y).mul(.45).add(.55)
  scene.fogNode = fog(tint as never, smoothstep(near, rim, far).mul(low).mul(.94) as never)
  let reflections: { dispose: () => void } | undefined
  /** Somewhere between two kinds of weather, 0 to 1. Call `reflect` again after a big change. */
  function turn(a: Weather, b: Weather, k: number) {
    for (const key of ['top', 'middle', 'horizon', 'ground', 'sun', 'cloudColor'] as const) tones[key].set(a[key] ?? '#fff').lerp(blend.set(b[key] ?? '#fff'), k)
    const between = (x: number, y: number) => x + (y - x) * k, [n1, f1] = a.haze ?? [50, 250], [n2, f2] = b.haze ?? [50, 250]
    cover.value = between(a.clouds ?? .5, b.clouds ?? .5)
    near.value = between(n1, n2)
    rim.value = between(f1, f2)
    toSun.set(...a.from).normalize().lerp(blendTo.set(...b.from).normalize(), k).normalize()
    sun.color.copy(tones.sun)
    sun.intensity = between(a.power ?? 4, b.power ?? 4)
    light.color.copy(tones.middle).lerp(blend.set('#fff'), .35)
    light.groundColor.copy(tones.ground)
    light.intensity = between(a.fill ?? .8, b.fill ?? .8)
  }
  const blend = new Color(), blendTo = new Vector3()
  return {
    sun, light, sky, follow, turn,
    /** Call once when the stage is there. */
    reflect(renderer: WebGPURenderer, strength = .55) {
      reflections?.dispose()
      const gen = new PMREMGenerator(renderer), box = new Scene()
      const copy = dome(false)
      copy.scale.setScalar(50)
      box.add(copy)
      const target = gen.fromScene(box, .02)
      reflections = target
      scene.environment = target.texture
      scene.environmentIntensity = strength
      copy.geometry.dispose()
      gen.dispose()
    },
    dispose() {
      reflections?.dispose()
      sky.geometry.dispose()
      sky.material.dispose()
      sun.dispose()
    }
  }
}

export interface GrassOptions { count?: number; place: (roll: (a?: number, b?: number) => number) => [x: number, y: number, z: number] | undefined; tone?: ColorRepresentation; tip?: ColorRepresentation; height?: number; wind?: number; seed?: number; /** How flat the grass lies at a place in the world, 0 to 1: footsteps, wheels, craters */ press?: (at: Node<'vec2'>) => Node<'float'>; /** How far the ground under it has sunk */ drop?: (at: Node<'vec2'>) => Node<'float'> }
/** Blades that bow in gusts. `place` gives a spot, or undefined to skip one. */
export function grass({ count = 20000, place, tone = '#3f6b24', tip = '#a9c94a', height = .7, wind = 1, seed = 1, press, drop }: GrassOptions) {
  const roll = dice(seed), blade = new BufferGeometry(), spots: number[] = []
  blade.setAttribute('position', new BufferAttribute(new Float32Array([-.035, 0, 0, .035, 0, 0, -.028, .4, .02, .028, .4, .02, -.016, .75, .08, .016, .75, .08, 0, 1, .18]), 3))
  blade.setAttribute('normal', new BufferAttribute(new Float32Array(Array.from({ length: 7 }, () => [0, .8, .6]).flat()), 3))
  blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6])
  const matrices: Matrix4[] = [], q = new Quaternion(), up = new Vector3(0, 1, 0)
  for (let i = 0; i < count; i++) {
    const spot = place(roll)
    if (!spot) continue
    const h = height * roll(.55, 1.25)
    matrices.push(new Matrix4().compose(new Vector3(...spot), q.setFromAxisAngle(up, roll(0, Math.PI * 2)), new Vector3(height * roll(1, 1.7), h, h)))
    spots.push(roll())
  }
  blade.setAttribute('shade', new InstancedBufferAttribute(new Float32Array(spots), 1))
  const roots = new Float32Array(matrices.length * 3)
  matrices.forEach((x, i) => roots.set(x.elements.slice(12, 15), i * 3))
  blade.setAttribute('root', new InstancedBufferAttribute(roots, 3))
  const m = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: .8 }), y = positionGeometry.y
  const gust = mx_noise_float(vec3(positionLocal.xz.mul(.11).add(time.mul(vec2(.55, .3)).mul(wind)), time.mul(.2))) as unknown as Node<'float'>
  const sway = gust.mul(.9).add(.25).add(time.mul(3.1).add(positionLocal.x.mul(2)).sin().mul(.07)).mul(y.mul(y)).mul(.55 * wind * height)
  const root = instancedBufferAttribute(blade.attributes.root as never) as unknown as Node<'vec3'>, stand = positionLocal.add(vec3(sway, sway.abs().mul(-.35), sway.mul(.4)))
  // Pressed blades lie down to one side, each a little differently.
  const flat = press?.(root.xz) ?? float(0), lie = flat.mul(y), turned = root.x.mul(7.1).add(root.z.mul(3.3)).sin()
  m.positionNode = moved(vec3(stand.x.add(lie.mul(height * .8).mul(turned)), mix(stand.y, root.y.add(y.mul(height * .1)).add(.02), flat.mul(.92)).sub(drop?.(root.xz) ?? 0), stand.z.add(lie.mul(height * .55))) as never) as never
  const own = instancedBufferAttribute(blade.attributes.shade as never) as unknown as Node<'float'>
  m.colorNode = mix(ink(new Color(tone).multiplyScalar(.45)), mix(ink(tone), ink(tip), own.mul(.6).add(gust.mul(.35)).clamp(0, 1)), y.pow(.8)).mul(flat.mul(.35).oneMinus()) as never
  m.normalNode = transformNormalToView(vec3(0, 1, 0)) as never
  m.emissiveNode = ink(tip).mul(y.mul(y)).mul(.06) as never
  const o = new InstancedMesh(blade, m, matrices.length)
  matrices.forEach((x, i) => o.setMatrixAt(i, x))
  o.receiveShadow = true
  return o
}

export interface Puff {
  at: [number, number, number]
  /** Units a second */
  go?: [number, number, number]
  /** Random extra speed */
  spread?: number
  count?: number
  size?: [from: number, to: number]
  life?: [number, number]
  tone?: ColorRepresentation
  /** Above 0 it burns from `hot` to `tone` */
  hot?: ColorRepresentation
  glow?: number
  /** Upward pull, negative falls */
  lift?: number
  drag?: number
  alpha?: number
}
/** Smoke, dust, steam, fire and spray: soft balls, lit by the sun and eaten away by noise. One per scene. */
export class Puffs extends InstancedMesh<PlaneGeometry, SpriteNodeMaterial> {
  private list: { p: Vector3; v: Vector3; age: number; life: number; size: [number, number]; turn: number; lift: number; drag: number; alpha: number; glow: number; tone: Color; hot: Color }[] = []
  private a; private b; private c; private d
  private roll = dice(3)
  constructor(private most = 700, toSun = new Vector3(-.5, .7, .5)) {
    const g = new PlaneGeometry(1, 1), attr = (size: number) => {
      const it = new InstancedBufferAttribute(new Float32Array(most * size), size)
      it.setUsage(DynamicDrawUsage)
      return it
    }
    const a = attr(4), b = attr(4), c = attr(4), d = attr(4), m = new SpriteNodeMaterial({ transparent: true, depthWrite: false })
    super(g, m, most)
    this.a = a
    this.b = b
    this.c = c
    this.d = d
    const pa = instancedBufferAttribute(a as never) as unknown as Node<'vec4'>, pb = instancedBufferAttribute(b as never) as unknown as Node<'vec4'>, pc = instancedBufferAttribute(c as never) as unknown as Node<'vec4'>, pd = instancedBufferAttribute(d as never) as unknown as Node<'vec4'>
    m.positionNode = pa.xyz as never
    m.scaleNode = pa.w as never
    const q = rotateUV(uv(), pb.x, vec2(.5)).sub(.5).mul(2), r = q.length(), age = pb.y
    const n = mx_fractal_noise_float(vec3(q.mul(1.3), pb.z.mul(37).add(age.mul(1.4))), 4, 2.2, .55, 1) as unknown as Node<'float'>
    const body = smoothstep(1, .25, r.add(n.mul(.5)).add(age.mul(.35))), ball = r.mul(r).oneMinus().max(0).sqrt()
    // Shade it as a lumpy ball in view space
    const s = toSun.clone().normalize(), screen = uv().sub(.5).mul(2)
    const lit = vec3(screen.x.add(n.mul(.5)), screen.y.add(n.mul(.5)), ball).dot(vec3(s.x, s.y, s.z)).mul(.5).add(.55).clamp(.25, 1.15)
    const fire = smoothstep(.55, .0, age.add(r.mul(.25)).sub(n.mul(.2)))
    m.colorNode = vec4(mix(pc.rgb.mul(lit), pd.rgb.mul(pd.a), fire.mul(smoothstep(0, .01, pd.a))) as never, body.mul(pb.w)) as never
    this.frustumCulled = false
    this.count = 0
    this.renderOrder = 5
  }

  puff({ at, go = [0, 0, 0], spread = .5, count = 6, size = [.3, 1.2], life = [.6, 1.4], tone = '#d8c8b4', hot = '#ffb03a', glow = 0, lift = .4, drag = 2, alpha = .85 }: Puff) {
    const { roll } = this
    for (let i = 0; i < count; i++) {
      if (this.list.length >= this.most) this.list.shift()
      const k = roll(.7, 1.3)
      this.list.push({
        p: new Vector3(...at).add(new Vector3(roll(-1, 1), roll(-1, 1), roll(-1, 1)).multiplyScalar(size[0] * .5)), v: new Vector3(...go).multiplyScalar(roll(.6, 1.1)).add(new Vector3(roll(-1, 1), roll(-.6, 1), roll(-1, 1)).multiplyScalar(spread)),
        age: 0, life: roll(...life), size: [size[0] * k, size[1] * k], turn: roll(0, 6.28), lift, drag, alpha, glow, tone: new Color(tone), hot: new Color(hot)
      })
    }
  }

  update(dt: number, camera: { matrixWorld: Matrix4 }) {
    const eye = new Vector3().setFromMatrixPosition(camera.matrixWorld)
    this.list = this.list.filter((o) => {
      o.age += dt
      o.v.multiplyScalar(Math.exp(-o.drag * dt))
      o.v.y += o.lift * dt
      o.p.addScaledVector(o.v, dt)
      return o.age < o.life
    })
    // Far ones first, or they cut holes in each other.
    const order = this.list.map(o => ({ o, d: o.p.distanceToSquared(eye) })).sort((x, y) => y.d - x.d)
    order.forEach(({ o }, i) => {
      const k = o.age / o.life, size = o.size[0] + (o.size[1] - o.size[0]) * (1 - (1 - k) ** 2.2)
      this.a.setXYZW(i, o.p.x, o.p.y, o.p.z, size * 1.6)
      this.b.setXYZW(i, o.turn + o.age * .35, k, o.turn / 6.28, o.alpha * Math.min(1, k * 12) * (1 - k * k))
      this.c.setXYZW(i, o.tone.r, o.tone.g, o.tone.b, 1)
      this.d.setXYZW(i, o.hot.r, o.hot.g, o.hot.b, o.glow)
    })
    for (const x of [this.a, this.b, this.c, this.d]) x.needsUpdate = true
    this.count = order.length
    this.visible = order.length > 0
  }
}

/** A tone for the outline of things against the light: add it to any scene with a backlight. */
export const rimLight = (scene: Scene, tone: ColorRepresentation, power: number, from: [number, number, number]) => {
  const light = new DirectionalLight(tone, power)
  light.position.set(...from)
  scene.add(light)
  return light
}
