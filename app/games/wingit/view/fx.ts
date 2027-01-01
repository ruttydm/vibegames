/** Drops, splats, feathers, rings and the lines behind fast wings */
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Quaternion, ShaderMaterial, Vector3, type PerspectiveCamera } from 'three'
import { topOf, solidsAt, ground } from '../land'
import { clamp } from '../maths'
import type { Splat } from '../room'
import { Clay, inkMaterial, rgb } from './ink'

const TINT = { pars: 'attribute vec3 aTone;', bend: 'vInk.rgb = aTone;' }
const M = new Matrix4(), Q = new Quaternion(), R = new Quaternion(), E = new Euler(0, 0, 0, 'YXZ'), AT = new Vector3(), SIZE = new Vector3(), UP = new Vector3(0, 1, 0), N = new Vector3()
/** One shape, many times, each in its own ink */
class Many {
  readonly mesh: InstancedMesh
  private tone
  constructor(c: Clay, readonly most: number, over = 0, both = false) {
    const g = c.done()
    this.tone = new InstancedBufferAttribute(new Float32Array(most * 3), 3).setUsage(DynamicDrawUsage)
    g.setAttribute('aTone', this.tone)
    this.mesh = new InstancedMesh(g, inkMaterial({ ...TINT, over, both }), most)
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
  }
  put(m: Matrix4, tone: string) {
    const i = this.mesh.count
    if (i >= this.most) return
    this.mesh.setMatrixAt(i, m)
    this.tone.setXYZ(i, ...rgb(tone))
    this.mesh.count++
  }
  done() {
    this.mesh.visible = this.mesh.count > 0
    if (!this.mesh.count) return
    this.mesh.instanceMatrix.needsUpdate = true
    this.tone.needsUpdate = true
  }
}
interface Bit { kind: 'dot' | 'feather' | 'paper' | 'wave'; x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; tone: string; spin: number }

export class Effects {
  readonly group = new Group()
  private bits: Bit[] = []
  private blots: Many
  private caps: Many
  private dots: Many
  private feathers: Many
  private papers: Many
  private waves: Many
  private ring: Mesh<BufferGeometry, ShaderMaterial>
  private mark: Mesh<BufferGeometry, ShaderMaterial>
  private shade: Mesh<BufferGeometry, ShaderMaterial>
  private trail: Mesh<BufferGeometry, ShaderMaterial>
  private tips: { l: Vector3; r: Vector3; k: number }[] = []

  constructor() {
    const blot = new Clay(), n = 18, rim = (i: number): [number, number, number] => {
      const k = i % n, a = k / n * Math.PI * 2, r = [1, .62, .8, 1.25, .66, .9, .58, 1.1, .7][k % 9]!
      return [Math.cos(a) * r, .02, -Math.sin(a) * r]
    }
    for (let i = 0; i < n; i++) blot.tri([0, .07, 0], rim(i), rim(i + 1), '#fff')
    blot.ball(1.5, .02, .5, .16, .03, .16, '#fff', { n: 6, rows: 3 }).ball(-1.3, .02, -.8, .2, .03, .2, '#fff', { n: 6, rows: 3 })
    this.blots = new Many(blot, 100, 9)
    // On a head it is a cap, with drips
    this.caps = new Many(new Clay().ball(0, 0, 0, .2, .1, .2, '#fff', { n: 9, rows: 5 }).ball(.15, -.07, -.1, .05, .12, .05, '#fff', { n: 6, rows: 4 }).ball(-.16, -.05, .03, .045, .1, .045, '#fff', { n: 6, rows: 4 }).ball(.02, -.06, .17, .05, .11, .05, '#fff', { n: 6, rows: 4 }), 60)
    this.dots = new Many(new Clay().ball(0, 0, 0, 1, 1, 1, '#fff', { n: 7, rows: 5 }), 160)
    this.feathers = new Many(new Clay().sheet([[0, 0, -1], [.24, 0, -.3], [.2, .03, .5], [0, 0, 1], [-.2, .03, .5], [-.24, 0, -.3]], '#fff'), 60)
    this.papers = new Many(new Clay().sheet([[-.5, 0, -.3], [.5, 0, -.3], [.5, 0, .3], [-.5, 0, .3]], '#fff'), 90)
    const wave = new Clay()
    for (let i = 0; i < 20; i++) {
      const p = (k: number, r: number): [number, number, number] => [Math.cos(k / 10 * Math.PI) * r, 0, -Math.sin(k / 10 * Math.PI) * r]
      wave.quad(p(i, .86), p(i, 1), p(i + 1, 1), p(i + 1, .86), '#fff')
    }
    this.waves = new Many(wave, 24, 4)
    const flat = (inner: number, tone: string, alpha: number, over: boolean) => {
      const spots: number[] = []
      for (let i = 0; i < 28; i++) {
        const [a, b] = [i / 14 * Math.PI, (i + 1) / 14 * Math.PI], p = (k: number, r: number) => [Math.cos(k) * r, 0, -Math.sin(k) * r]
        spots.push(...p(a, inner), ...p(a, 1), ...p(b, 1), ...p(a, inner), ...p(b, 1), ...p(b, inner))
      }
      const g = new BufferGeometry(), [r, gr, b] = rgb(tone)
      g.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3))
      const mesh = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, depthTest: !over, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -24, uniforms: { uA: { value: alpha } }, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform float uA; void main() { gl_FragColor = vec4(${r.toFixed(3)}, ${gr.toFixed(3)}, ${b.toFixed(3)}, uA); }` }))
      mesh.visible = false
      mesh.renderOrder = over ? 20 : 8
      this.group.add(mesh)
      return mesh
    }
    this.ring = flat(.72, '#ffcf21', .95, true)
    this.mark = flat(.6, '#fdfaf0', .9, true)
    this.shade = flat(0, '#151a2e', .3, false)
    const g = new BufferGeometry(), long = 22
    g.setAttribute('position', new BufferAttribute(new Float32Array(long * 4 * 3), 3).setUsage(DynamicDrawUsage))
    g.setAttribute('fade', new BufferAttribute(new Float32Array(long * 4), 1).setUsage(DynamicDrawUsage))
    const index: number[] = []
    for (let i = 0; i < long - 1; i++) for (const o of [0, 2]) index.push(i * 4 + o, i * 4 + o + 1, i * 4 + o + 4, i * 4 + o + 1, i * 4 + o + 5, i * 4 + o + 4)
    g.setIndex(index)
    this.trail = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, vertexShader: 'attribute float fade; varying float vF; void main() { vF = fade; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float vF; void main() { gl_FragColor = vec4(1., .99, .95, vF * .55); }' }))
    this.trail.frustumCulled = false
    this.group.add(this.trail, ...[this.blots, this.caps, this.dots, this.feathers, this.papers, this.waves].map(m => m.mesh))
  }

  private add(bit: Partial<Bit> & Pick<Bit, 'kind' | 'x' | 'y' | 'z' | 'tone'>) {
    if (this.bits.length < 260) this.bits.push({ vx: 0, vy: 0, vz: 0, age: 0, life: 1, size: .1, spin: Math.random() * 6, ...bit })
  }
  splash(x: number, y: number, z: number, tone: string, k = 1) {
    for (let i = 0; i < 9 * k; i++) {
      const a = Math.random() * 6.3, r = .6 + Math.random() * 1.6
      this.add({ kind: 'dot', x, y: y + .05, z, vx: Math.cos(a) * r, vy: 1.4 + Math.random() * 2.4, vz: Math.sin(a) * r, life: .55, size: .05 + Math.random() * .05, tone })
    }
  }
  wave(x: number, y: number, z: number, size = 1.6) {
    this.add({ kind: 'wave', x, y: y + .04, z, life: 1, size, tone: '#fdfaf0' })
  }
  feathers_(x: number, y: number, z: number, tone: string, n = 8) {
    for (let i = 0; i < n; i++) this.add({ kind: 'feather', x, y, z, vx: (Math.random() - .5) * 4, vy: Math.random() * 2.6, vz: (Math.random() - .5) * 4, life: 2.2 + Math.random(), size: .09 + Math.random() * .07, tone })
  }
  party(x: number, y: number, z: number) {
    for (let i = 0; i < 70; i++) this.add({ kind: 'paper', x, y, z, vx: (Math.random() - .5) * 9, vy: 3 + Math.random() * 6, vz: (Math.random() - .5) * 9, life: 3 + Math.random() * 1.6, size: .16, tone: ['#d92b1e', '#ffcf21', '#fdfaf0', '#3f9a98', '#2f7fd6'][i % 5]! })
  }
  dot(x: number, y: number, z: number, tone: string, size: number) {
    this.dots.put(M.compose(AT.set(x, y, z), Q.identity(), SIZE.set(size, size * 1.25, size)), tone)
  }

  begin() {
    for (const m of [this.blots, this.caps, this.dots, this.feathers, this.papers, this.waves]) m.mesh.count = 0
    this.ring.visible = this.mark.visible = this.shade.visible = false
  }
  /** A splat that stays on a roof or in the street */
  blot(s: Splat, size = .55) {
    N.set(0, 1, 0)
    const own = solidsAt(s.x, s.z).find((o) => {
      const top = topOf(o, s.x, s.z)
      return top !== undefined && Math.abs(top - s.y) < .1
    })
    if (own) {
      const d = .3, y = (x: number, z: number) => topOf(own, x, z) ?? s.y
      N.set(y(s.x - d, s.z) - y(s.x + d, s.z), 2 * d, y(s.x, s.z - d) - y(s.x, s.z + d)).normalize()
    } else N.set(ground(s.x - .5, s.z) - ground(s.x + .5, s.z), 1, ground(s.x, s.z - .5) - ground(s.x, s.z + .5)).normalize()
    this.blots.put(M.compose(AT.set(s.x, s.y + .05, s.z), Q.setFromUnitVectors(UP, N).multiply(R.setFromAxisAngle(UP, s.x * 9)), SIZE.setScalar(size)), s.ink)
  }
  cap(x: number, y: number, z: number, h: number, ink: string, size = 1) {
    this.caps.put(M.compose(AT.set(x, y, z), Q.setFromEuler(E.set(0, -h, 0)), SIZE.setScalar(size)), ink)
  }
  /** Where you would sit, or what you would take */
  target(x: number, y: number, z: number, camera: PerspectiveCamera, t: number, size = .5) {
    this.ring.visible = true
    this.ring.position.set(x, y, z)
    this.ring.quaternion.copy(camera.quaternion).multiply(R.setFromAxisAngle(AT.set(1, 0, 0), Math.PI / 2))
    this.ring.scale.setScalar(size * (1 + Math.sin(t * 7) * .07))
  }
  aim(x: number, y: number, z: number, size: number) {
    this.mark.visible = true
    this.mark.position.set(x, y + .12, z)
    this.mark.scale.setScalar(size)
  }
  /** The dark spot right below a bird tells how high it is */
  below(x: number, y: number, z: number, high: number, size: number) {
    this.shade.visible = high < 45
    this.shade.position.set(x, y + .06, z)
    this.shade.scale.setScalar(size * (1 + high * .025))
    this.shade.material.uniforms.uA!.value = .34 * clamp(1 - high / 45)
  }
  /** Two thin lines from the wing tips when it goes fast */
  lines(camera: PerspectiveCamera, l: [number, number, number] | undefined, r: [number, number, number] | undefined, k: number) {
    if (l && r) this.tips.unshift({ l: new Vector3(...l), r: new Vector3(...r), k })
    else this.tips.length = 0
    this.tips.length = Math.min(this.tips.length, 22)
    this.trail.visible = this.tips.some(p => p.k > .02)
    if (!this.trail.visible) return
    const p = this.trail.geometry.attributes.position as BufferAttribute, f = this.trail.geometry.attributes.fade as BufferAttribute, last = this.tips.at(-1)!
    for (let i = 0; i < 22; i++) {
      const at = this.tips[i] ?? last, fade = at.k * (1 - i / 21), w = .022 * (1 - i / 24)
      for (const [o, v] of [[0, at.l], [2, at.r]] as const) {
        AT.copy(camera.up).applyQuaternion(camera.quaternion).multiplyScalar(w)
        p.setXYZ(i * 4 + o, v.x + AT.x, v.y + AT.y, v.z + AT.z)
        p.setXYZ(i * 4 + o + 1, v.x - AT.x, v.y - AT.y, v.z - AT.z)
        f.setX(i * 4 + o, this.tips[i] ? fade : 0)
        f.setX(i * 4 + o + 1, this.tips[i] ? fade : 0)
      }
    }
    p.needsUpdate = f.needsUpdate = true
  }
  end(dt: number, t: number) {
    for (const b of this.bits) {
      b.age += dt
      const soft = b.kind === 'feather' || b.kind === 'paper'
      if (b.kind !== 'wave') b.vy -= (soft ? 3.2 : 9.8) * dt
      if (soft) {
        b.vy = Math.max(b.vy, -.9)
        b.vx *= 1 - 2.2 * dt
        b.vz *= 1 - 2.2 * dt
      }
      b.x += (b.vx + (soft ? Math.sin(t * 5 + b.spin) * .5 : 0)) * dt
      b.y += b.vy * dt
      b.z += b.vz * dt
      const k = b.age / b.life, size = b.size * (b.kind === 'wave' ? .3 + k * 1.2 : k > .8 ? (1 - k) * 5 : 1)
      if (k >= 1) continue
      AT.set(b.x, b.y, b.z)
      SIZE.setScalar(size)
      if (b.kind === 'dot') this.dots.put(M.compose(AT, Q.identity(), SIZE), b.tone)
      else if (b.kind === 'wave') this.waves.put(M.compose(AT, Q.identity(), SIZE), b.tone)
      else (b.kind === 'feather' ? this.feathers : this.papers).put(M.compose(AT, Q.setFromEuler(E.set(Math.sin(t * 4 + b.spin) * .9, b.spin + t * 2, t * (b.kind === 'paper' ? 7 : 2) + b.spin)), SIZE), b.tone)
    }
    this.bits = this.bits.filter(b => b.age < b.life)
    for (const m of [this.blots, this.caps, this.dots, this.feathers, this.papers, this.waves]) m.done()
  }
}
