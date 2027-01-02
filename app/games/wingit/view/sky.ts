/** The sky in flat bands, the sun, the clouds and the weather. One day takes a quarter of an hour. */
import { BackSide, BufferAttribute, BufferGeometry, DirectionalLight, DynamicDrawUsage, Group, InstancedMesh, LineSegments, Matrix4, Mesh, Quaternion, ShaderMaterial, SphereGeometry, Vector3, type Camera, type Color } from 'three'
import { clamp, dice, mix, smooth } from '../maths'
import { air, Clay, ink, inkMaterial } from './ink'

interface Hour { at: number; top: string; low: string; light: [number, number, number]; shade: [number, number, number]; gleam: string; night: number }
/** The colours of a day. `at` runs from 0, early morning, to 1, early morning again. */
const DAY: Hour[] = [
  { at: 0, top: '#5d9fd0', low: '#ffd9a8', light: [1.06, .97, .86], shade: [.68, .66, .87], gleam: '#ffe9b0', night: 0 },
  { at: .12, top: '#3f9fd6', low: '#cfeee6', light: [1.03, 1.02, .98], shade: [.7, .74, .92], gleam: '#fff3cf', night: 0 },
  { at: .42, top: '#3a97d2', low: '#d5efe2', light: [1.03, 1.02, .97], shade: [.7, .74, .91], gleam: '#fff3cf', night: 0 },
  { at: .56, top: '#4b8cc4', low: '#ffd28a', light: [1.08, .96, .78], shade: [.66, .59, .79], gleam: '#ffe08a', night: 0 },
  { at: .64, top: '#4f4f9c', low: '#ff9468', light: [1.06, .78, .68], shade: [.48, .44, .7], gleam: '#ffb45a', night: .3 },
  { at: .7, top: '#1f2860', low: '#7a5a92', light: [.66, .62, .86], shade: [.34, .35, .6], gleam: '#c98a9a', night: .85 },
  { at: .76, top: '#101638', low: '#2c4880', light: [.55, .63, .93], shade: [.28, .32, .58], gleam: '#9fc0ff', night: 1 },
  { at: .92, top: '#141b44', low: '#3a5590', light: [.55, .63, .93], shade: [.28, .32, .58], gleam: '#9fc0ff', night: 1 },
  { at: .97, top: '#4a5ca6', low: '#ffab86', light: [.94, .8, .78], shade: [.5, .48, .74], gleam: '#ffc08a', night: .35 },
  { at: 1, top: '#5d9fd0', low: '#ffd9a8', light: [1.06, .97, .86], shade: [.68, .66, .87], gleam: '#ffe9b0', night: 0 }
]
/** Seconds in a day */
export const DAYLONG = 900
export const dayAt = (t: number) => ((t / DAYLONG) % 1 + 1) % 1
/** What the town clock says, in hours */
export const hourAt = (t: number) => (7 + dayAt(t) * 24) % 24
/** 0 dry to 1 pouring, and 0 clear to 1 fog. The same for everybody in town. */
export function weatherAt(t: number): { rain: number; fog: number } {
  const a = Math.sin(t / 173 + 2.1) + Math.sin(t / 71 + .4) * .6, b = Math.sin(t / 211 + 4.4) + Math.sin(t / 97) * .5
  return { rain: smooth(1.12, 1.42, a), fog: smooth(1.1, 1.4, b) * .8 }
}

export class Sky {
  readonly group = new Group()
  readonly sun = new DirectionalLight('#fff', 1)
  /** Right now */
  night = 0
  rain = 0
  private dome: Mesh<SphereGeometry, ShaderMaterial>
  private clouds: InstancedMesh
  private drops: LineSegments<BufferGeometry, ShaderMaterial>
  private puffs: { x: number; y: number; z: number; a: number; s: number }[] = []
  private top = ink('#3f9fd6')
  private low = ink('#cfeee6')
  private cloudy = { value: 0 }
  private from = new Vector3()

  constructor(private reach: number, private map: number, quick: boolean) {
    const m = new ShaderMaterial({
      side: BackSide, depthWrite: false, depthTest: false,
      uniforms: { ...air, uTop: { value: this.top }, uLow: { value: this.low }, uCloudy: this.cloudy },
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.)).xyww; }',
      fragmentShader: `
        uniform vec3 uTop, uLow, uSun, uGleam; uniform float uNight, uTime, uCloudy; varying vec3 vDir;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y + sin(atan(d.z, d.x) * 3.) * .012, k = clamp(h * 1.55 + .02, 0., 1.);
          // Seven inks from the horizon to the top
          k = floor(sqrt(k) * 7.) / 6.;
          vec3 c = mix(uLow, uTop, clamp(k, 0., 1.));
          float s = dot(d, uSun);
          c = mix(c, uGleam, .32 * step(.965, s) * step(-.02, d.y));
          c = mix(c, uGleam, .4 * step(.984, s) * step(-.02, d.y));
          c = mix(c, mix(vec3(1., .97, .86), vec3(.96, .97, 1.), uNight), step(.9955, s) * (1. - uCloudy * .7));
          // A bite out of the moon
          vec3 b = normalize(uSun + vec3(.05, .03, 0.));
          c = mix(c, mix(uLow, uTop, .8), step(.9962, dot(d, b)) * step(.6, uNight));
          vec2 p = vec2(atan(d.z, d.x) * 34., asin(clamp(d.y, -1., 1.)) * 34.); vec2 i = floor(p), f = fract(p) - .5;
          float r = hash(i);
          c = mix(c, vec3(1., .97, .85), step(.9, r) * step(length(f - (vec2(hash(i + 3.), hash(i + 7.)) - .5) * .6), .045 + .05 * fract(r * 57.)) * step(.08, d.y) * smoothstep(.5, 1., uNight) * (.6 + .4 * sin(uTime * 2. + r * 90.)));
          gl_FragColor = vec4(c, 1.);
        }`
    })
    this.dome = new Mesh(new SphereGeometry(1, 40, 24), m)
    this.dome.frustumCulled = false
    this.dome.renderOrder = -10
    const { sun } = this
    sun.castShadow = map > 0
    sun.shadow.mapSize.set(map, map)
    sun.shadow.bias = -.0006
    sun.shadow.normalBias = .06
    sun.shadow.radius = 1
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 420 })
    // Clouds: a flat bottom and round heads
    const c = new Clay(), roll = dice(11)
    for (const [x, y, z, r] of [[0, 0, 0, 8], [8, -1.5, 1, 6], [-8.5, -1.2, -1, 6.4], [3.5, 2.4, -1.5, 6.5], [-4, 2, 1.5, 5.6], [14, -2.6, 0, 3.8], [-14.5, -2.4, .5, 4]] as const) c.ball(x, y, z, r, r * .72, r * .8, '#fdfaf0', { n: 10, rows: 7 })
    for (let i = 0; i < (quick ? 14 : 24); i++) this.puffs.push({ x: roll(-620, 620), y: roll(105, 175), z: roll(-620, 620), a: roll(0, 6.28), s: roll(.9, 2.3) })
    this.clouds = new InstancedMesh(c.done(), inkMaterial({ bend: 'transformed.y = max(transformed.y, -3.4); if (transformed.y < -3.3) objectNormal = vec3(0., -1., 0.);' }), this.puffs.length)
    this.clouds.frustumCulled = false
    // Rain: short strokes around the camera
    const n = quick ? 350 : 800, spots = new Float32Array(n * 6), g = new BufferGeometry()
    for (let i = 0; i < n; i++) {
      const x = roll(-24, 24), y = roll(0, 30), z = roll(-24, 24)
      spots.set([x, y, z, x, y + .01, z], i * 6)
    }
    g.setAttribute('position', new BufferAttribute(spots, 3).setUsage(DynamicDrawUsage))
    this.drops = new LineSegments(g, new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...air, uRain: { value: 0 } },
      vertexShader: 'uniform float uTime, uRain; uniform vec2 uWind; varying float vA; void main() { vec3 p = position; float end = fract(p.y * 100.) ; float first = mod(float(gl_VertexID), 2.); p.y -= first * .01; p.y = mod(p.y - uTime * 26. - cameraPosition.y, 30.) - 15.; p.xz = mod(p.xz - cameraPosition.xz + uWind * .03 * p.y, 48.) - 24.; p += vec3(uWind.x * .03, 1., uWind.y * .03) * first * .9; vA = uRain; gl_Position = projectionMatrix * viewMatrix * vec4(p + cameraPosition, 1.); }',
      fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(.93, .96, 1., .55 * vA); }'
    }))
    this.drops.frustumCulled = false
    this.group.add(this.dome, this.clouds, this.drops, sun, sun.target)
  }

  /** More or fewer dots for the shadows, or none */
  detail(reach: number, map: number) {
    const { shadow } = this.sun
    this.reach = reach
    this.sun.castShadow = map > 0
    if (map && map !== this.map) {
      shadow.mapSize.set(map, map)
      shadow.map?.dispose()
      shadow.map = null
    }
    this.map = map
    Object.assign(shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach })
    shadow.camera.updateProjectionMatrix()
  }

  update(t: number, camera: Camera, near: { x: number; y: number; z: number }, far: number) {
    const k = dayAt(t), i = Math.max(1, DAY.findIndex(h => h.at >= k)), a = DAY[i - 1]!, b = DAY[i]!, q = clamp((k - a.at) / (b.at - a.at)), { rain, fog } = weatherAt(t), grey = Math.max(rain, fog) * .75
    const tone = (c: Color, from: string, to: string, dull: string) => c.copy(ink(from)).lerp(C.copy(ink(to)), q).lerp(C.copy(ink(dull)).multiplyScalar(mix(1, .36, this.night)), grey)
    this.night = mix(a.night, b.night, q)
    this.rain = rain
    tone(this.top, a.top, b.top, '#8fa6b8')
    tone(this.low, a.low, b.low, '#cfd8d8')
    this.cloudy.value = grey
    air.uNight.value = this.night
    air.uTime.value = t % 3600
    air.uWet.value = rain
    air.uGleam.value.copy(ink(a.gleam)).lerp(C.copy(ink(b.gleam)), q).lerp(this.low, grey)
    air.uHaze.value.copy(this.low).lerp(this.top, .16)
    for (const [u, key] of [[air.uLight.value, 'light'], [air.uShade.value, 'shade']] as const) u.set(...a[key]).lerp(V.set(...b[key]), q)
    air.uLight.value.lerp(V.copy(air.uShade.value).lerp(air.uLight.value, .6), grey)
    air.uFar.value = [mix(far * .2, 14, fog), mix(far, 210, fog)]
    // The sun from east to west, and the moon the same way at night
    const up = k < .68 || k > .95, p = up ? ((k + .05) % 1) / .73 : (k - .68) / .27, arc = Math.PI * clamp(p, .03, .97)
    this.from.set(Math.cos(arc), Math.max(.2, Math.sin(arc) * .95), .52).normalize()
    air.uSun.value.copy(this.from)
    // Shadows stay around what you look at, in whole dots, or their edges crawl
    const step = this.reach * 2 / (this.map || 1024) * 4, { sun } = this
    sun.target.position.set(Math.round(near.x / step) * step, Math.round(near.y / step) * step, Math.round(near.z / step) * step)
    sun.position.copy(this.from).multiplyScalar(200).add(sun.target.position)
    const drift = t * 1.6
    this.puffs.forEach(({ x, y, z, a, s }, j) => {
      const wrap = (v: number) => ((v + 650) % 1300 + 1300) % 1300 - 650
      M.compose(V.set(wrap(x - drift * .35), y, wrap(z - drift)), Q.setFromAxisAngle(UP, a), W.setScalar(s * (1 + grey * .6)))
      this.clouds.setMatrixAt(j, M)
    })
    this.clouds.instanceMatrix.needsUpdate = true
    this.drops.visible = rain > .02
    this.drops.material.uniforms.uRain!.value = rain
  }
}
const C = ink('#000'), V = new Vector3(), W = new Vector3(), UP = new Vector3(0, 1, 0), M = new Matrix4(), Q = new Quaternion()
