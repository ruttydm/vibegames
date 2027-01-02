/**
 * Flat inks in 3D. Every colour is exactly the ink it was given; light only chooses between three plates: lit, half and shade.
 * Nothing is converted to another colour space, so the town matches the label.
 */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, FrontSide, ShaderMaterial, UniformsLib, UniformsUtils, Vector3, type IUniform } from 'three'

export type Rgb = [number, number, number]
const known = new Map<string, Rgb>()
export function rgb(hex: string): Rgb {
  let it = known.get(hex)
  if (!it) {
    const full = hex.length === 4 ? '#' + [...hex.slice(1)].map(c => c + c).join('') : hex
    known.set(hex, it = [1, 3, 5].map(i => parseInt(full.slice(i, i + 2), 16) / 255) as Rgb)
  }
  return it
}
export const blend = (a: string, b: string, k: number) => '#' + rgb(a).map((v, i) => Math.round((v + (rgb(b)[i]! - v) * k) * 255).toString(16).padStart(2, '0')).join('')
/** A colour as the shaders want it */
export const ink = (hex: string) => new Color().fromArray(rgb(hex))

/** How a face shines: not, as a window, as a lamp, or always the same ink */
export const LAMP = 200, FLAT = 255
const PLAIN = 0
/** A window. At night it is lit when its number is low enough. */
export const glass = (roll: number) => 1 + Math.floor(roll * 99)

/** What every ink in the town shares. Change a value and everything follows. */
export const air = {
  uSun: { value: new Vector3(.5, .7, .5) },
  uLight: { value: new Vector3(1, 1, 1) },
  uShade: { value: new Vector3(.64, .66, .86) },
  uHaze: { value: ink('#cfeee6') },
  uGleam: { value: ink('#ffe3b8') },
  uFar: { value: [120, 620] as [number, number] },
  uNight: { value: 0 },
  uTime: { value: 0 },
  uWet: { value: 0 },
  uWind: { value: [0, -3] as [number, number] }
} satisfies Record<string, IUniform>

const VERTEX = (pars: string, bend: string) => `
#include <common>
#include <shadowmap_pars_vertex>
attribute vec4 ink;
varying vec4 vInk;
varying vec3 vN;
varying vec3 vAt;
uniform float uTime;
uniform vec2 uWind;
${pars}
void main() {
  vInk = ink;
  vec3 objectNormal = normal;
  vec3 transformed = position;
  ${bend}
  #include <defaultnormal_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #if !defined( USE_ENVMAP ) && !defined( DISTANCE ) && !defined( USE_SHADOWMAP ) && !defined ( USE_TRANSMISSION ) && NUM_SPOT_LIGHT_COORDS == 0
  vec4 worldPosition = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
  worldPosition = instanceMatrix * worldPosition;
  #endif
  worldPosition = modelMatrix * worldPosition;
  #endif
  #include <shadowmap_vertex>
  vAt = worldPosition.xyz;
  vN = (vec4(transformedNormal, 0.) * viewMatrix).xyz;
}`
const FRAGMENT = (pars: string, paint: string) => `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
varying vec4 vInk;
varying vec3 vN;
varying vec3 vAt;
uniform vec3 uSun, uLight, uShade, uHaze, uGleam;
uniform vec2 uFar;
uniform float uNight, uTime, uWet;
${pars}
void main() {
  vec3 base = vInk.rgb;
  float kind = floor(vInk.a * 255. + .5);
  vec3 n = normalize(vN);
  #ifdef DOUBLE_SIDED
  if (!gl_FrontFacing) n = -n;
  #endif
  float alpha = 1.;
  ${paint}
  float d = dot(n, uSun), lit = smoothstep(.02, .07, d) * getShadowMask();
  vec3 dark = base * uShade * (.96 + .08 * n.y), half_ = mix(dark, base * uLight, .74);
  vec3 c = mix(dark, mix(half_, base * uLight, smoothstep(.34, .39, d)), lit);
  if (kind > .5 && kind < 101.) c = mix(c, vec3(1., .83, .42), step(kind, 62.) * smoothstep(kind / 100. * .6, kind / 100. * .6 + .1, uNight));
  else if (kind > 199. && kind < 201.) c = mix(c, vec3(1., .91, .6), smoothstep(.25, .4, uNight));
  else if (kind > 254.) c = base * mix(vec3(1.), uLight, .6);
  vec3 see = vAt - cameraPosition;
  float far = length(see);
  float haze = smoothstep(uFar.x, uFar.y, far) * (1. - .55 * smoothstep(10., 120., vAt.y));
  c = mix(c, mix(uHaze, uGleam, pow(max(dot(see / far, uSun), 0.), 5.) * .7), haze);
  gl_FragColor = vec4(c, alpha);
}`

export interface InkOptions {
  /** Moves the corners: change `transformed` and `objectNormal` */
  bend?: string
  pars?: string
  /** Changes `base`, `n`, `kind` or `alpha` for each dot */
  paint?: string
  paintPars?: string
  uniforms?: Record<string, IUniform>
  both?: boolean
  clear?: boolean
  over?: number
}
export function inkMaterial({ bend = '', pars = '', paint = '', paintPars = '', uniforms = {}, both, clear, over }: InkOptions = {}) {
  const m = new ShaderMaterial({
    vertexShader: VERTEX(pars, bend), fragmentShader: FRAGMENT(paintPars, paint), lights: true, side: both ? DoubleSide : FrontSide, transparent: !!clear, depthWrite: !clear,
    uniforms: { ...UniformsUtils.clone(UniformsLib.lights), ...air, ...uniforms }
  })
  if (over) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -over, polygonOffsetUnits: -over * 2 })
  return m
}
/** What the sun sees of the same bent shape */
export const depthMaterial = ({ bend = '', pars = '', uniforms = {}, both }: InkOptions) => new ShaderMaterial({
  vertexShader: `uniform float uTime;\nuniform vec2 uWind;\n${pars}\nvoid main() {\n  vec3 objectNormal = normal;\n  vec3 transformed = position;\n  ${bend}\n  #include <project_vertex>\n}`,
  fragmentShader: 'void main() { gl_FragColor = vec4(1.); }', uniforms: { ...air, ...uniforms }, side: both ? DoubleSide : FrontSide
})

type P = [number, number, number]
/** Builds shapes out of flat faces. Every face has one ink and one normal. */
export class Clay {
  private spots: number[] = []
  private normals: number[] = []
  private inks: number[] = []
  private extra: number[] = []
  /** Goes with every corner, for shaders that bend: which part of a body this is */
  part = 0
  private cos = 1
  private sin = 0
  private x = 0
  private y = 0
  private z = 0
  private s = 1

  get size() {
    return this.spots.length / 3
  }
  /** Everything after this stands here, turned by `a` */
  at(x = 0, y = 0, z = 0, a = 0, s = 1) {
    Object.assign(this, { x, y, z, s, cos: Math.cos(a), sin: Math.sin(a) })
    return this
  }
  private put([x, y, z]: P) {
    const { s } = this
    this.spots.push(this.x + (x * this.cos + z * this.sin) * s, this.y + y * s, this.z + (-x * this.sin + z * this.cos) * s)
  }
  tri(a: P, b: P, c: P, tone: string, kind = PLAIN, normals?: [P, P, P]) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const
    const n: P = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], long = Math.hypot(...n)
    if (!long) return this
    const [r, g, b2] = rgb(tone)
    for (const [i, p] of [a, b, c].entries()) {
      this.put(p)
      const m = normals?.[i] ?? n, l = normals ? Math.hypot(...m) || 1 : long
      this.normals.push((m[0] * this.cos + m[2] * this.sin) / l, m[1] / l, (-m[0] * this.sin + m[2] * this.cos) / l)
      this.inks.push(r * 255, g * 255, b2 * 255, kind)
      this.extra.push(this.part)
    }
    return this
  }
  quad(a: P, b: P, c: P, d: P, tone: string, kind = PLAIN) {
    return this.tri(a, b, c, tone, kind).tri(a, c, d, tone, kind)
  }
  /** A box that stands on `y0`. `nip` makes the top smaller. */
  box(x: number, y0: number, z: number, w: number, h: number, d: number, tone: string, { top = tone, nip = 1, kind = PLAIN, bottom = false, sides = true } = {}) {
    const a = w / 2, b = d / 2, c = a * nip, e = b * nip, y1 = y0 + h
    if (sides) {
      this.quad([x - a, y0, z + b], [x + a, y0, z + b], [x + c, y1, z + e], [x - c, y1, z + e], tone, kind)
      this.quad([x + a, y0, z - b], [x - a, y0, z - b], [x - c, y1, z - e], [x + c, y1, z - e], tone, kind)
      this.quad([x + a, y0, z + b], [x + a, y0, z - b], [x + c, y1, z - e], [x + c, y1, z + e], tone, kind)
      this.quad([x - a, y0, z - b], [x - a, y0, z + b], [x - c, y1, z + e], [x - c, y1, z - e], tone, kind)
    }
    this.quad([x - c, y1, z + e], [x + c, y1, z + e], [x + c, y1, z - e], [x - c, y1, z - e], top, kind)
    if (bottom) this.quad([x - a, y0, z - b], [x + a, y0, z - b], [x + a, y0, z + b], [x - a, y0, z + b], tone, kind)
    return this
  }
  /** A round post, or a cone when `r1` is 0. Smooth ones have soft sides. */
  post(x: number, y0: number, z: number, r0: number, r1: number, h: number, n: number, tone: string, { top = tone, kind = PLAIN, soft = true, bottom = false, ring = undefined as ((i: number) => string) | undefined } = {}) {
    const y1 = y0 + h, rise = (r0 - r1) / (h || 1), p = (i: number, r: number, y: number): P => [x + Math.cos(i / n * Math.PI * 2) * r, y, z - Math.sin(i / n * Math.PI * 2) * r], out = (i: number): P => [Math.cos(i / n * Math.PI * 2), rise, -Math.sin(i / n * Math.PI * 2)]
    for (let i = 0; i < n; i++) {
      const t = ring?.(i) ?? tone, [a, b] = soft ? [out(i), out(i + 1)] : [undefined, undefined]
      if (r0) this.tri(p(i, r0, y0), p(i + 1, r0, y0), p(i + 1, r1, y1), t, kind, a && b && [a, b, b])
      if (r1) this.tri(p(i, r0, y0), p(i + 1, r1, y1), p(i, r1, y1), t, kind, a && b && [a, b, a])
      if (r1) this.tri(p(i, r1, y1), p(i + 1, r1, y1), [x, y1, z], top, kind)
      if (bottom) this.tri(p(i + 1, r0, y0), p(i, r0, y0), [x, y0, z], tone, kind)
    }
    return this
  }
  /** A lump: a ball that may be flat or long */
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, tone: string, { n = 8, rows = 5, kind = PLAIN, soft = true, shade = undefined as ((v: number, i: number) => string) | undefined } = {}) {
    const p = (i: number, k: number): P => {
      const a = i / n * Math.PI * 2, b = k / rows * Math.PI
      return [Math.cos(a) * Math.sin(b), Math.cos(b), -Math.sin(a) * Math.sin(b)]
    }
    const go = ([a, b, c]: P): P => [x + a * rx, y + b * ry, z + c * rz], out = ([a, b, c]: P): P => [a / rx, b / ry, c / rz]
    for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) {
      const t = shade?.(k / (rows - 1), i) ?? tone, [a, b, c, d] = [p(i, k), p(i + 1, k), p(i + 1, k + 1), p(i, k + 1)]
      if (k < rows - 1) this.tri(go(a), go(d), go(c), t, kind, soft ? [out(a), out(d), out(c)] : undefined)
      if (k) this.tri(go(a), go(c), go(b), t, kind, soft ? [out(a), out(c), out(b)] : undefined)
    }
    return this
  }
  /** A thin thing seen from both sides, such as a feather. `under` is its other side. */
  sheet(points: P[], tone: string, under = tone, kind = PLAIN) {
    for (let i = 1; i < points.length - 1; i++) this.tri(points[0]!, points[i]!, points[i + 1]!, tone, kind).tri(points[0]!, points[i + 1]!, points[i]!, under, kind)
    return this
  }
  /** A bar from one place to another */
  bar(a: P, b: P, r: number, tone: string, kind = PLAIN) {
    const d: P = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], up: P = Math.abs(d[1]) > Math.hypot(d[0], d[2]) * 3 ? [1, 0, 0] : [0, 1, 0]
    const unit = (v: P): P => {
      const l = Math.hypot(...v) || 1
      return [v[0] / l * r, v[1] / l * r, v[2] / l * r]
    }
    const cross = (u: P, v: P): P => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], s = unit(cross(d, up)), t = unit(cross(s, d))
    const q = (p: P, i: number, k: number): P => [p[0] + s[0] * i + t[0] * k, p[1] + s[1] * i + t[1] * k, p[2] + s[2] * i + t[2] * k], ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const
    for (let i = 0; i < 4; i++) {
      const [e, f] = [ring[i]!, ring[(i + 1) % 4]!] as const
      this.quad(q(a, e[0], e[1]), q(a, f[0], f[1]), q(b, f[0], f[1]), q(b, e[0], e[1]), tone, kind)
    }
    return this
  }
  done(part = false) {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.spots), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3))
    g.setAttribute('ink', new BufferAttribute(new Uint8Array(this.inks), 4, true))
    if (part) g.setAttribute('part', new BufferAttribute(new Float32Array(this.extra), 1))
    return g
  }
}
