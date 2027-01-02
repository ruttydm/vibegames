import art from './content/art.json'
import { beastOf } from './content/beasts'
import { skillOf } from './content/skills'
import type { ZoneId } from './content/zones'
import type { Actor, Beat } from './fight'

/**
 * A fight as you see it: the painting of the place, with depth; the figures, who breathe, throw a shadow and catch the light;
 * and in front of them what flies, glows and hurts. The paintings are flat. What makes them deep is where the horizon is.
 */
type RGB = [number, number, number]
interface Place { /** Where the ground ends, as a part of the painting's height: tall and wide */ h: [number, number]; light: [number, number]; sun: RGB; amb: RGB; rays?: number; edge?: 1; haze?: 1; sea?: 1; shade: number; bits: 'dust' | 'spray' | 'fly' | 'snow' | 'ember' | 'leaf' | 'mist' }
const DAY: Omit<Place, 'bits'> = { h: [0.48, 0.5], light: [0.1, -0.1], sun: [1, 0.86, 0.6], amb: [1, 0.97, 0.9], shade: 1 }
const PLACES: Record<string, Place> = {
  steppe: { ...DAY, h: [0.44, 0.5], haze: 1, rays: 0.16, bits: 'dust' }, 'steppe-lair': { ...DAY, h: [0.46, 0.5], light: [0.32, -0.1], rays: 0.4, amb: [0.92, 0.9, 0.9], bits: 'dust' },
  beach: { ...DAY, h: [0.45, 0.45], light: [0.85, -0.1], sun: [1, 0.96, 0.82], amb: [1, 1, 1], sea: 1, rays: 0.1, shade: 0.8, bits: 'spray' }, 'beach-lair': { ...DAY, h: [0.5, 0.52], light: [0.6, 0.2], sun: [0.6, 1, 0.95], amb: [0.86, 0.98, 1], rays: 0.22, bits: 'spray' },
  boreal: { ...DAY, h: [0.5, 0.52], light: [0.5, -0.1], sun: [0.95, 1, 0.75], amb: [0.9, 0.98, 0.9], rays: 0.24, bits: 'mist' }, 'boreal-lair': { ...DAY, h: [0.5, 0.52], light: [0.3, -0.1], sun: [1, 0.9, 0.5], rays: 0.4, bits: 'leaf' },
  jungle: { ...DAY, h: [0.52, 0.54], light: [0.6, -0.15], sun: [0.8, 1, 0.5], amb: [0.84, 1, 0.8], rays: 0.5, edge: 1, bits: 'fly' }, 'jungle-lair': { ...DAY, h: [0.55, 0.55], sun: [1, 0.8, 0.45], amb: [0.95, 0.95, 0.8], rays: 0.2, bits: 'fly' },
  dark: { ...DAY, h: [0.5, 0.52], light: [0.6, -0.1], sun: [0.55, 0.7, 1], amb: [0.66, 0.74, 0.92], rays: 0.16, shade: 0.7, bits: 'mist' }, 'dark-lair': { ...DAY, h: [0.5, 0.5], light: [0.5, 0.1], sun: [0.7, 0.82, 1], amb: [0.64, 0.72, 0.9], rays: 0.1, shade: 0.7, bits: 'mist' },
  desert: { ...DAY, h: [0.46, 0.48], light: [0.7, -0.1], sun: [1, 0.85, 0.55], haze: 1, bits: 'dust' }, 'desert-lair': { ...DAY, h: [0.5, 0.5], light: [0.5, -0.2], rays: 0.3, haze: 1, bits: 'dust' },
  tundra: { ...DAY, h: [0.44, 0.46], light: [0.3, -0.2], sun: [0.78, 0.9, 1], amb: [0.94, 0.98, 1.05], rays: 0.08, shade: 0.3, bits: 'snow' }, 'tundra-lair': { ...DAY, h: [0.5, 0.5], light: [0.5, 0.35], sun: [1, 0.8, 0.5], amb: [0.8, 0.92, 1.08], rays: 0.14, shade: 0.5, bits: 'snow' },
  arena: { ...DAY, h: [0.5, 0.5], light: [0.05, -0.1], sun: [1, 0.8, 0.45], rays: 0.3, haze: 1, bits: 'dust' }, 'arena-lair': { ...DAY, h: [0.5, 0.5], light: [0.5, 0.1], sun: [1, 0.5, 0.2], amb: [0.86, 0.7, 0.62], shade: 0.7, bits: 'ember' }
}
/** Where somebody can stand: below the sea, the trees and the stands. Parts of the painting's height again, tall and wide. */
const FLOOR: Record<string, [number, number]> = {
  'steppe': [0.47, 0.54], 'steppe-lair': [0.53, 0.6], 'beach': [0.57, 0.62], 'beach-lair': [0.6, 0.52], 'boreal': [0.56, 0.59], 'boreal-lair': [0.54, 0.55], 'jungle': [0.54, 0.57], 'jungle-lair': [0.49, 0.57],
  'dark': [0.55, 0.56], 'dark-lair': [0.58, 0.64], 'desert': [0.55, 0.6], 'desert-lair': [0.6, 0.62], 'tundra': [0.42, 0.54], 'tundra-lair': [0.57, 0.57], 'arena': [0.65, 0.67], 'arena-lair': [0.57, 0.65]
}
const SIZES = art as Record<string, number[]>
type Pose = '' | 'hit' | 'hurt'
interface Body {
  id: string
  side: 0 | 1
  /** The folder and the name of its painting */
  kind: 'heroes' | 'beasts'
  art: string
  /** How tall it stands, as a part of the picture; how far it hangs above the ground */
  size: number
  flies: number
  flip: boolean
  x: number
  feet: number
  hp: number
  pose: Pose
  until: number
  /** Moving forwards for a hit, flinching back */
  push: number
  blow: number
  flash: number
  burn: number
  glow: RGB
  alive: boolean
  fade: number
  cast?: { from: number; to: number; glow: string; heavy: boolean }
  shield: number
  stun: boolean
  phase: number
}
interface Bolt { from: string; to: string; k: number; long: number; glow: string; size: number; land?: () => void }
interface Spark { x: number; y: number; vx: number; vy: number; k: number; l: number; c: string; r: number; g: number }
interface Word { x: number; y: number; k: number; text: string; c: string; big: number }

const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const rgb = (hex: string): RGB => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as RGB
const pictures = new Map<string, Promise<HTMLImageElement>>()
export const ART = '/games/auralis/art/'
/** A painting, loaded once */
export function picture(path: string) {
  let one = pictures.get(path)
  if (!one) pictures.set(path, one = new Promise((resolve, reject) => {
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => resolve(image)
    image.onerror = () => {
      pictures.delete(path)
      reject(new Error(path))
    }
    image.src = ART + path + '.webp'
  }))
  return one
}
const poses = (kind: string, art: string) => (['', '-hit', '-hurt'] as const).map(pose => `${kind}/${art}${pose}`)

const VERTEX = '#version 300 es\nprecision highp float;\n'
const NOISE = 'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}'
const FULL = 'in vec2 a;out vec2 s;void main(){s=a;gl_Position=vec4(a.x*2.-1.,1.-a.y*2.,0,1);}'
const BACK = `in vec2 s;out vec4 o;uniform sampler2D tex;uniform vec2 par,view,mid,light;uniform vec3 glow,hit;uniform float t,h,edge,haze,sea,shade,ratio,dim;uniform vec4 feet[6];uniform int n;
${NOISE}
void main(){vec2 uv=mid+(s-.5)*view;float g=max(0.,(uv.y-h)/(1.-h)),d=.12+.95*g;d+=edge*.9*smoothstep(.1,.45,abs(uv.x-mid.x)/view.x)*(1.-g);
uv+=par*vec2(.05,.022)*view.x*2.2*d;uv.x+=haze*.0016*sin(uv.y*190.-t*5.)*exp(-pow((uv.y-h)*16.,2.));
float w=sea*smoothstep(h,h+.05,uv.y)*(1.-smoothstep(h+.14,h+.24,uv.y));uv+=w*vec2(.003*sin(uv.y*70.+t*1.4),.0035*sin(uv.x*26.-t*1.1+uv.y*30.));
vec3 c=texture(tex,clamp(uv,.002,.998)).rgb;
for(int i=0;i<n;i++){vec2 b=s-feet[i].xy+vec2(0.,.012);vec2 q=b/vec2(feet[i].z,feet[i].z*.16*ratio);q.x-=sign(.5-light.x)*.2;c*=1.-shade*.62*feet[i].w*exp(-dot(q,q)*1.3);vec2 k=b/vec2(feet[i].z*.8,feet[i].z*.11*ratio);c*=1.-shade*.34*feet[i].w*exp(-dot(k,k)*1.4);}
c*=.9+.16*(.5+.5*noise(s*vec2(5.,3.)+vec2(t*.12,0)));vec2 m=(s-hit.xy)*vec2(ratio,1.)*1.7;c+=c*glow*hit.z*1.8*exp(-dot(m,m)*7.);o=vec4(c*dim,1);}`
const FIGURE_V = `in vec2 a;out vec2 v;uniform vec2 foot,size,anchor;uniform float t,blow,flip,lean;void main(){v=vec2(mix(a.x,1.-a.x,flip),a.y);float ax=mix(anchor.x,1.-anchor.x,flip),k=(anchor.y-a.y)/anchor.y;vec2 p=vec2((a.x-ax)*size.x,-k*size.y);
float b=sin(t*1.9);p.y*=1.+.011*b*max(k,0.);p.x*=1.+.008*b*smoothstep(.3,.8,k);p.x+=size.x*.016*sin(t*1.05+k*1.4)*pow(max(k,0.),1.6);p.x+=size.x*(blow*.13+lean*.1)*k*k;p.y+=size.y*abs(blow)*.02*k;
p+=foot;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1);}`
const FIGURE = `in vec2 v;out vec4 o;uniform sampler2D tex;uniform vec3 sun,amb,glow,lit;uniform vec2 light;uniform float flash,burn,spell,fade,flip,stone;
void main(){vec4 c=texture(tex,v);vec2 d=normalize(vec2((light.x-.5)*mix(1.,-1.,flip),-.55))*.011;float rim=c.a*(1.-texture(tex,v+d).a)+.5*c.a*(1.-texture(tex,v+d*2.2).a);
vec3 r=c.rgb/max(c.a,.001);r*=amb*mix(1.06,.76,smoothstep(.55,1.,v.y));r+=sun*rim*.5;r+=r*glow*burn*.7+glow*burn*.06;float line=c.a*(1.-texture(tex,v+vec2(.006,0)).a*texture(tex,v-vec2(.006,0)).a*texture(tex,v+vec2(0,.006)).a);r+=lit*spell*(line*1.3+.16*(1.-v.y));
r=mix(r,vec3(1.,.9,.7),flash*.34);float hi=max(r.r,max(r.g,r.b));r*=hi>.82?(.82+.18*(1.-exp(-(hi-.82)*3.)))/hi:1.;r=mix(r,vec3(dot(r,vec3(.3,.5,.2))*1.1),stone);o=vec4(r*c.a,c.a)*fade;}`
const AIR = `in vec2 s;out vec4 o;uniform vec2 par,light;uniform vec3 sun;uniform float t,rays,ratio,wound;
${NOISE}
void main(){vec2 d=(s-light)*vec2(ratio,1.)*1.6;float a=atan(d.x,d.y)*9.;float r=noise(vec2(a*1.3+t*.10,t*.07))*.6+noise(vec2(a*3.1-t*.16,4.))*.4;r=smoothstep(.42,.9,r)*rays*(1.-smoothstep(.25,1.5,length(d)));
float e=length((s-.5)*vec2(1.05,1.15)),v=1.-.5*smoothstep(.45,1.05,e);float red=wound*smoothstep(.34,.85,e);o=vec4(sun*r*v+vec3(.42,.03,.01)*red,max(1.-v,red*.8));}`

interface Program { at: WebGLProgram; u: (name: string) => WebGLUniformLocation | null }
export interface Screen { mine: string; /** Turned around: you are the one on the other side */ turned: boolean }

export class Stage {
  private gl: WebGL2RenderingContext | null
  private fx: CanvasRenderingContext2D
  private programs?: { back: Program; figure: Program; air: Program }
  private quad?: [WebGLBuffer, number]
  private grid?: [WebGLBuffer, number]
  private textures = new Map<string, WebGLTexture>()
  private images = new Map<string, HTMLImageElement>()
  private flat?: CanvasRenderingContext2D
  private bodies: Body[] = []
  private place: Place = PLACES.steppe!
  private ground = ''
  /** Where the ground begins on the screen */
  private floor = 0
  private laid = 0
  private bits: { x: number; y: number; z: number; p: number; s: number }[] = []
  private bolts: Bolt[] = []
  private sparks: Spark[] = []
  private words: Word[] = []
  private rings: { id: string; k: number; c: string; up: boolean }[] = []
  private par: [number, number] = [0, 0]
  private aim?: [number, number]
  private shake = 0
  private light: { x: number; y: number; n: number; c: RGB } = { x: 0.5, y: 0.5, n: 0, c: [1, 0.5, 0.1] }
  private last = 0
  private frame = 0
  private slow = 0
  private quality = Math.min(2, typeof devicePixelRatio === 'number' ? devicePixelRatio : 1)
  private w = 0
  private h = 0
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private wound = 0
  private me = ''
  private stopped = false
  private turned = false
  wounded = 0
  /** Parts of the picture that are under panels: top and bottom */
  inset: [number, number] = [0, 0]
  onHit?: (who: 'hit' | 'hurt' | 'heal' | 'cast' | 'down' | 'big', heavy: boolean) => void

  constructor(private canvas: HTMLCanvasElement, over: HTMLCanvasElement) {
    this.fx = over.getContext('2d')!
    this.gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' })
    if (this.gl) this.build()
    else this.flat = canvas.getContext('2d') ?? undefined
    canvas.addEventListener('webglcontextlost', this.lost)
    canvas.addEventListener('webglcontextrestored', this.restored)
    this.frame = requestAnimationFrame(this.draw)
  }
  private lost = (event: Event) => event.preventDefault()
  private restored = () => {
    this.textures.clear()
    this.build()
  }
  stop() {
    this.stopped = true
    cancelAnimationFrame(this.frame)
    this.canvas.removeEventListener('webglcontextlost', this.lost)
    this.canvas.removeEventListener('webglcontextrestored', this.restored)
    const { gl } = this
    if (gl) for (const texture of this.textures.values()) gl.deleteTexture(texture)
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  }
  private build() {
    const gl = this.gl!
    const program = (vertex: string, fragment: string): Program => {
      const at = gl.createProgram()!
      for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const shader = gl.createShader(type)!
        gl.shaderSource(shader, VERTEX + source)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(shader))
        gl.attachShader(at, shader)
      }
      gl.bindAttribLocation(at, 0, 'a')
      gl.linkProgram(at)
      const known = new Map<string, WebGLUniformLocation | null>()
      return { at, u: (name) => {
        if (!known.has(name)) known.set(name, gl.getUniformLocation(at, name))
        return known.get(name)!
      } }
    }
    const mesh = (points: number[]): [WebGLBuffer, number] => {
      const buffer = gl.createBuffer()!
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW)
      return [buffer, points.length / 2]
    }
    this.programs = { back: program(FULL, BACK), figure: program(FIGURE_V, FIGURE), air: program(FULL, AIR) }
    this.quad = mesh([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1])
    const points: number[] = []
    for (let y = 0; y < 20; y++) for (let x = 0; x < 4; x++) {
      const [a, b, c, d] = [x / 4, (x + 1) / 4, y / 20, (y + 1) / 20]
      points.push(a, c, b, c, a, d, a, d, b, c, b, d)
    }
    this.grid = mesh(points)
  }

  // Who is there
  /** Loads what a fight needs, so nobody appears late. */
  static ready = (zone: ZoneId, lair: boolean, actors: Actor[]) => Promise.allSettled([...Stage.grounds(zone, lair), ...actors.flatMap(one => poses(one.kind === 'hero' || one.kind === 'hired' ? 'heroes' : 'beasts', one.art))].map(picture))
  private static grounds = (zone: ZoneId, lair: boolean) => {
    const name = `fields/${zone === 'town' ? 'steppe' : zone}${lair ? '-lair' : ''}`
    return [name, name + '-wide']
  }
  set(zone: ZoneId, lair: boolean, actors: Actor[], { mine, turned }: Screen) {
    this.ground = Stage.grounds(zone, lair)[0]!
    this.place = PLACES[this.ground.slice(7)] ?? PLACES.steppe!
    this.me = mine
    this.bodies = []
    this.bolts = []
    this.sparks = []
    this.words = []
    this.rings = []
    this.shake = this.light.n = this.wound = 0
    const many = { dust: 46, spray: 30, fly: 34, snow: 110, ember: 70, leaf: 26, mist: 12 }[this.place.bits]
    this.bits = Array.from({ length: many }, () => ({ x: rnd(-0.1, 1.1), y: rnd(0, 1), z: Math.random() ** 2, p: rnd(0, 6.3), s: rnd(0.6, 1.4) }))
    this.turned = turned
    for (const actor of actors) this.add(actor)
    this.arrange()
  }
  add(actor: Actor, turned = this.turned) {
    const human = actor.kind === 'hero' || actor.kind === 'hired', beast = human ? undefined : beastOf(actor.art), side = (turned ? 1 - actor.side : actor.side) as 0 | 1
    // Creatures look to the left. Heroes are painted from behind, looking to the upper right, and once more from the front for when they stand across from you.
    const kind = human ? 'heroes' as const : 'beasts' as const, front = human && side === 1 && SIZES[`heroes/${actor.art}-front`], name = front ? `${actor.art}-front` : actor.art
    this.bodies.push({
      id: actor.id, side, kind, art: name, size: human ? 0.34 : beast?.size ?? 0.4, flies: beast?.flies ?? 0, flip: human ? side === 1 && !front : side === 0, x: 0.5, feet: 0.8, hp: actor.hp / actor.stats.health, pose: '', until: 0, push: 0, blow: 0, flash: 0, burn: 0, glow: [1, 0.5, 0.1],
      alive: actor.hp > 0, fade: actor.hp > 0 ? 1 : 0, shield: actor.states.some(one => one.state === 'shield') ? 1 : 0, stun: false, phase: rnd(0, 6)
    })
    for (const path of poses(kind, name)) void picture(path).then(image => this.images.set(path, image), () => {})
  }
  drop(ids: string[]) {
    this.bodies = this.bodies.filter(body => !ids.includes(body.id))
    this.arrange()
  }
  /** Everybody gets a place: you in front on the left, your friends behind you, and the others across. */
  arrange() {
    const seen = this.backdrop()
    if (seen) this.window(seen.image!)
    this.laid = this.floor
    const wide = this.w > this.h * 1.1, ours = this.bodies.filter(body => body.side === 0), theirs = this.bodies.filter(body => body.side === 1)
    const [top, bottom] = this.inset, low = 1 - bottom, room = low - top, tall = wide ? low - Math.min(top, 0.14) : room
    const heroes = ours.filter(body => body.kind === 'heroes').sort((a, b) => Number(b.id === this.me) - Number(a.id === this.me)), pets = ours.filter(body => body.kind === 'beasts').sort((a, b) => Number(b.id.startsWith(this.me)) - Number(a.id.startsWith(this.me)))
    heroes.forEach((body, i) => {
      const row = Math.floor(i / 2)
      body.x = wide ? 0.27 - i * 0.045 + (i % 2) * 0.1 : i ? 0.1 + (i % 2 ? 0.42 : 0) - row * 0.02 : 0.25
      body.feet = low - 0.015 - (i ? 0.07 + row * 0.055 : 0)
      body.size = (i ? 0.25 - row * 0.02 : 0.36) * tall * (wide ? 1.3 : 1)
    })
    pets.forEach((body, i) => {
      const mine = body.id.startsWith(this.me), beast = beastOf(body.art)
      body.x = wide ? 0.4 + i * 0.05 - (mine ? 0 : 0.2) : mine ? 0.56 + i * 0.17 : 0.12 + i * 0.16
      body.feet = low - (mine ? 0.035 : 0.13 + i * 0.03) + (mine && i ? -0.03 : 0)
      body.size = Math.min(0.24, (beast?.size ?? 0.4) * 0.5) * tall * (wide ? 1.3 : 1)
    })
    theirs.forEach((body, i) => {
      const beast = body.kind === 'beasts' ? beastOf(body.art) : undefined, big = beast?.rank === 'world', pet = body.id.includes('.'), many = theirs.length > 1
      body.x = (wide ? 0.69 : 0.64) + (many && !big ? (i ? 0.17 : -0.1) * (wide ? 0.8 : 1) : 0)
      body.feet = Math.min(low - room * 0.14, Math.max(top + room * (big ? 0.7 : 0.6), this.floor + room * 0.06) + (i ? 0.035 : 0))
      body.size = (beast ? Math.max(0.24, beast.size) : 0.36) * (many && !big ? 0.82 : 1) * (pet ? 0.7 : 1) * tall * (wide ? 1.42 : 1.06)
    })
  }

  // What happens
  private of = (id?: string) => this.bodies.find(body => body.id === id)
  /** The middle of somebody */
  private heart(body: Body): [number, number] {
    return [body.x - this.slide(body), body.feet - this.lift(body) - body.size * 0.5]
  }
  /** `move` knows what somebody does; the stage only how it looks. */
  tell(beat: Beat, glowOf: (actor: string, move: string) => string | undefined) {
    const now = this.last
    if (beat.k === 'cast') {
      const body = this.of(beat.a), glow = glowOf(beat.a, beat.m) ?? '#ffcf7a'
      if (body) body.cast = { from: now, to: now + beat.for / 1000, glow, heavy: !!beat.heavy }
      this.onHit?.('cast', !!beat.heavy)
    } else if (beat.k === 'do') {
      const body = this.of(beat.a)
      if (!body) return
      body.cast = undefined
      const skill = skillOf(beat.m), glow = glowOf(beat.a, beat.m) ?? '#ffe3b0', others = (beat.to ?? []).map(this.of).filter(other => other && other.side !== body.side) as Body[]
      body.pose = 'hit'
      body.until = now + 0.42
      const far = body.kind === 'heroes' && /mage|tidecaller|warden/.test(body.art)
      if (!others.length) {
        this.rings.push({ id: body.id, k: 0, c: glow, up: true })
        return
      }
      if (far && !(skill && !skill.does.some(one => one.do === 'hit' || one.do === 'burn'))) for (const other of others) this.bolts.push({ from: body.id, to: other.id, k: 0, long: 0.22, glow, size: beat.m ? 1 : 0.55 })
      else body.push = 1
    } else if (beat.k === 'hit') {
      const to = this.of(beat.to), from = this.of(beat.a)
      if (!to) return
      // Let what flies arrive first.
      const wait = this.bolts.some(bolt => bolt.to === to.id && !bolt.land) ? this.bolts.filter(bolt => bolt.to === to.id && !bolt.land).at(-1) : undefined
      const land = () => this.strike(to, beat.n, !!beat.luck, beat.glow ?? '#ffcf7a', from)
      if (wait) wait.land = land
      else land()
      to.hp = beat.hp
    } else if (beat.k === 'burn') {
      const to = this.of(beat.to)
      if (!to) return
      const [x, y] = this.heart(to), glow = beat.glow ?? '#ff8a3c'
      for (let i = 0; i < 7; i++) this.sparks.push({ x: x + rnd(-0.05, 0.05), y: y + rnd(-0.02, 0.1), vx: rnd(-0.03, 0.03), vy: rnd(-0.28, -0.1), k: 0, l: rnd(0.4, 0.8), c: glow, r: rnd(1, 2.6), g: -0.1 })
      to.glow = rgb(glow)
      to.burn = Math.max(to.burn, 0.35)
      this.words.push({ x: x + rnd(-0.06, 0.06), y: y - 0.02, k: 0, text: String(beat.n), c: to.side ? '#ffb98a' : '#ff9a80', big: 0.62 })
    } else if (beat.k === 'heal') {
      const to = this.of(beat.to)
      if (!to) return
      const [x, y] = this.heart(to)
      if (!beat.small) this.rings.push({ id: to.id, k: 0, c: '#b8f09a', up: true })
      if (!beat.small || Math.random() < 0.5) this.words.push({ x: x + rnd(-0.05, 0.05), y: y - 0.04, k: 0, text: '+' + beat.n, c: '#c4f2a4', big: beat.small ? 0.55 : 0.8 })
      if (!beat.small) this.onHit?.('heal', false)
    } else if (beat.k === 'on') {
      const to = this.of(beat.to)
      if (!to) return
      if (beat.s === 'shield') to.shield = 1
      if (beat.s === 'stun') to.stun = true
      if (beat.s === 'might' || beat.s === 'haste') this.rings.push({ id: to.id, k: 0, c: '#ffd98a', up: true })
    } else if (beat.k === 'off') {
      const to = this.of(beat.to)
      if (to && beat.s === 'shield') to.shield = 0
      if (to && beat.s === 'stun') to.stun = false
    } else if (beat.k === 'miss') this.word(beat.to, 'Missed', '#e8dcc4', 0.7)
    else if (beat.k === 'stop') {
      const to = this.of(beat.to)
      if (to) to.cast = undefined
      this.word(beat.to, 'Interrupted', '#ffe9b0', 0.75)
    } else if (beat.k === 'down') {
      const to = this.of(beat.to)
      if (!to) return
      to.alive = false
      to.pose = 'hurt'
      to.until = Infinity
      to.cast = undefined
      to.stun = false
      to.shield = 0
      this.onHit?.('down', to.side === 1)
    } else if (beat.k === 'up') {
      this.rings.push({ id: beat.to, k: 0, c: '#ffe9a8', up: true })
      this.word(beat.to, 'Not yet', '#ffe9a8', 0.9)
    } else if (beat.k === 'angry') {
      const to = this.of(beat.to)
      if (!to) return
      to.glow = [1, 0.25, 0.1]
      to.burn = 1.4
      if (!this.calm) this.shake = 1.4
      this.word(beat.to, 'It’s angry now', '#ff8f6a', 0.85)
      this.onHit?.('big', true)
    } else if (beat.k === 'sip') this.rings.push({ id: beat.a, k: 0, c: beat.what === 'health' ? '#ff8f7a' : '#8fc4ff', up: true })
  }
  private word(id: string, text: string, c: string, big: number) {
    const body = this.of(id)
    if (!body) return
    const [x, y] = this.heart(body)
    this.words.push({ x: Math.min(0.78, Math.max(0.22, x)), y: y - body.size * 0.3, k: 0, text, c, big })
  }
  private strike(to: Body, n: number, lucky: boolean, glow: string, from?: Body) {
    const [x, y] = this.heart(to), colour = rgb(glow), away = (from?.x ?? 0.5) < to.x ? 1 : -1
    if (to.alive) {
      to.pose = 'hurt'
      to.until = this.last + 0.3
    }
    // A pale creature that is hit all the time would be a white shape.
    if (to.flash < 0.2) to.flash = 1
    to.blow = away * (lucky ? 1.5 : 1)
    to.burn = Math.max(to.burn, 0.6)
    to.glow = colour
    if (!this.calm) this.shake = Math.max(this.shake, to.id === this.me ? 0.9 : lucky ? 0.8 : 0.35)
    this.light = { x, y, n: lucky ? 1.3 : 0.8, c: colour }
    for (let i = 0; i < (lucky ? 34 : 18); i++) {
      const a = rnd(0, 6.3), v = rnd(0.08, lucky ? 0.8 : 0.5)
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 0.15, k: 0, l: rnd(0.25, 0.7), c: glow, r: rnd(0.8, 2.8), g: 0.6 })
    }
    this.words.push({ x: x + rnd(-0.08, 0.08), y: y - to.size * 0.18, k: 0, text: String(n), c: to.side ? lucky ? '#ffe08a' : '#fff0cf' : '#ff9a80', big: lucky ? 1.35 : 1 })
    this.onHit?.(to.side ? 'hit' : 'hurt', lucky)
  }
  /** Who stands at this point of the picture, on the other side */
  pick(x: number, y: number) {
    return this.bodies.filter(body => body.side === 1 && body.alive).map(body => ({ id: body.id, far: Math.hypot((x - this.heart(body)[0]) * this.w / this.h, y - this.heart(body)[1]) / Math.max(0.1, body.size) })).sort((a, b) => a.far - b.far).find(one => one.far < 0.7)?.id
  }
  look(x: number, y: number) {
    this.aim = [x, y]
  }
  away() {
    this.aim = undefined
  }

  // Drawing
  private lift = (body: Body) => body.flies ? body.flies * body.size + (this.calm ? 0 : Math.sin(this.last * 1.6 + body.phase) * 0.008) : 0
  /** How far somebody has stepped out of their place, and the small parallax of the ground under them */
  private slide = (body: Body) => this.par[0] * 0.05 * (0.2 + body.feet) - body.push * (body.side ? -0.09 : 0.09)
  private texture(path: string, image: HTMLImageElement) {
    const gl = this.gl!, old = this.textures.get(path)
    if (old) return old
    const texture = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    this.textures.set(path, texture)
    return texture
  }
  private ready(path: string) {
    const image = this.images.get(path)
    if (!image) void picture(path).then(image => this.images.set(path, image), () => {})
    return image
  }
  private draw = (ms: number) => {
    if (this.stopped) return
    this.frame = requestAnimationFrame(this.draw)
    const t = ms / 1000, dt = Math.min(0.05, t - this.last), took = t - this.last
    this.last = t
    // A phone that can't keep up gets fewer pixels, not fewer pictures.
    if (took < 0.2) this.slow = this.slow * 0.97 + took * 0.03
    if (this.slow > 0.026 && this.quality > 0.8) [this.quality, this.slow] = [this.quality * 0.8, 0.016]
    const w = Math.round(this.canvas.clientWidth * this.quality), h = Math.round(this.canvas.clientHeight * this.quality)
    if (!w || !h) return
    // The painting came in after the fighters did.
    if (this.floor !== this.laid && this.w === w && this.h === h) this.arrange()
    if (this.w !== w || this.h !== h) {
      this.canvas.width = this.fx.canvas.width = this.w = w
      this.canvas.height = this.fx.canvas.height = this.h = h
      this.arrange()
    }
    const goal = this.aim ?? (this.calm ? [0, 0] : [Math.sin(t * 0.5) * 0.8, 0.5 * Math.sin(t * 0.36)])
    for (const i of [0, 1] as const) this.par[i] += (goal[i]! - this.par[i]) * Math.min(1, dt * 4)
    this.shake = Math.max(0, this.shake - dt * 3.2)
    this.light.n = Math.max(0, this.light.n - dt * 2.2)
    this.wound += ((this.wounded) - this.wound) * Math.min(1, dt * 3)
    for (const body of this.bodies) {
      if (body.until && t > body.until) [body.pose, body.until] = ['', 0]
      body.push = Math.max(0, body.push - dt * 3.4)
      body.blow *= 1 - Math.min(1, dt * 6)
      body.flash = Math.max(0, body.flash - dt * 5)
      body.burn = Math.max(0, body.burn - dt * 1.6)
      body.fade = Math.max(0, Math.min(1, body.fade + (body.alive ? dt * 3 : -dt * 0.9)))
    }
    for (const bolt of this.bolts) bolt.k += dt / bolt.long
    for (const bolt of this.bolts) if (bolt.k >= 1) bolt.land?.()
    this.bolts = this.bolts.filter(bolt => bolt.k < 1)
    if (this.gl && this.programs) this.paint(t)
    else this.sketch()
    this.over(t, dt)
  }
  /** Which part of the painting is on the screen: always all of its ground */
  private window(image: HTMLImageElement) {
    const ratio = this.w / this.h, own = image.naturalWidth / image.naturalHeight, slack = 1.07, wide = own > 1
    const view: [number, number] = ratio > own ? [1 / slack, own / ratio / slack] : [ratio / own / slack, 1 / slack]
    const h = this.place.h[wide ? 1 : 0], floor = FLOOR[this.ground.slice(7)]![wide ? 1 : 0], [top, bottom] = this.inset
    // Keep the horizon about a third down, above the heads, and the ground below the middle.
    const y = Math.min(1 - view[1] / 2 - 0.01, Math.max(view[1] / 2 + 0.01, h + view[1] * (0.5 - (0.3 + top * 0.6)), floor - view[1] * (top + (1 - top - bottom) * 0.52 - 0.5)))
    this.floor = (floor - y) / view[1] + 0.5
    return { view, mid: [0.5, y] as [number, number], h }
  }
  private backdrop() {
    const wide = this.w > this.h
    return [this.ground + (wide ? '-wide' : ''), this.ground + (wide ? '' : '-wide')].map(path => ({ path, image: this.ready(path) })).find(one => one.image)
  }
  private paint(t: number) {
    const gl = this.gl!, { back, figure, air } = this.programs!, { place, w, h } = this, ground = this.backdrop(), ratio = w / h
    const sx = this.shake * 0.008 * Math.sin(t * 71), sy = this.shake * 0.006 * Math.sin(t * 93)
    const mesh = ([buffer, count]: [WebGLBuffer, number]) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
      gl.drawArrays(gl.TRIANGLES, 0, count)
    }
    gl.viewport(0, 0, w, h)
    gl.disable(gl.BLEND)
    if (!ground?.image) {
      gl.clearColor(0.09, 0.06, 0.04, 1)
      return gl.clear(gl.COLOR_BUFFER_BIT)
    }
    const { view, mid, h: horizon } = this.window(ground.image), bodies = [...this.bodies].filter(body => body.fade > 0.01).sort((a, b) => a.feet - b.feet), shadows = bodies.slice(-6)
    const texture = this.texture(ground.path, ground.image)
    gl.useProgram(back.at)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.uniform2f(back.u('par'), this.par[0] + sx * 14, this.par[1] + sy * 20)
    gl.uniform2fv(back.u('view'), view)
    gl.uniform2fv(back.u('mid'), mid)
    gl.uniform2fv(back.u('light'), place.light)
    gl.uniform3fv(back.u('glow'), this.light.c)
    gl.uniform3f(back.u('hit'), this.light.x, this.light.y, this.light.n)
    gl.uniform1f(back.u('t'), this.calm ? 0 : t)
    gl.uniform1f(back.u('h'), horizon)
    gl.uniform1f(back.u('edge'), place.edge ?? 0)
    gl.uniform1f(back.u('haze'), place.haze && !this.calm ? 1 : 0)
    gl.uniform1f(back.u('sea'), place.sea && !this.calm ? 1 : 0)
    gl.uniform1f(back.u('shade'), place.shade)
    gl.uniform1f(back.u('ratio'), ratio)
    gl.uniform1f(back.u('dim'), 1)
    gl.uniform1i(back.u('n'), shadows.length)
    gl.uniform4fv(back.u('feet'), new Float32Array(Array.from({ length: 6 }, (_, i) => {
      const body = shadows[i]
      if (!body) return [0, 0, 1, 0]
      const size = SIZES[`${body.kind}/${body.art}`] ?? [1, 1, 0.5, 1, 1]
      return [body.x - this.slide(body), body.feet, body.size * size[0]! / size[4]! / ratio * (body.flies ? 0.3 : 0.42), body.fade * (body.flies ? 0.6 : 1)]
    }).flat()))
    mesh(this.quad!)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.useProgram(figure.at)
    gl.uniform2fv(figure.u('light'), place.light)
    gl.uniform3fv(figure.u('sun'), place.sun)
    gl.uniform3fv(figure.u('amb'), place.amb)
    for (const body of bodies) {
      const path = `${body.kind}/${body.art}`, pose = path + (body.pose ? '-' + body.pose : ''), image = this.ready(pose) ?? this.ready(path), size = SIZES[path]
      if (!image || !size) continue
      const [pw, ph, ax, ay, tall] = size as [number, number, number, number, number], scale = body.size / tall, { cast } = body
      gl.bindTexture(gl.TEXTURE_2D, this.texture(image === this.images.get(pose) ? pose : path, image))
      gl.uniform2f(figure.u('foot'), body.x - this.slide(body) + sx, body.feet - this.lift(body) + sy - body.push * (body.side ? -0.03 : 0.05))
      gl.uniform2f(figure.u('size'), pw * scale / ratio, ph * scale * ay / ph)
      gl.uniform2f(figure.u('anchor'), ax / pw, ay / ph)
      gl.uniform1f(figure.u('t'), this.calm ? 0 : t + body.phase)
      gl.uniform1f(figure.u('blow'), this.calm ? 0 : body.blow)
      gl.uniform1f(figure.u('lean'), cast?.heavy && !this.calm ? (body.side ? 1 : -1) * Math.min(1, (t - cast.from) * 2) : 0)
      gl.uniform1f(figure.u('flip'), body.flip ? 1 : 0)
      gl.uniform3fv(figure.u('glow'), body.glow)
      gl.uniform3fv(figure.u('lit'), rgb(cast?.glow ?? '#ffffff'))
      gl.uniform1f(figure.u('spell'), cast ? Math.min(1, (t - cast.from) * 3) * (0.75 + 0.25 * Math.sin(t * 14)) : 0)
      gl.uniform1f(figure.u('flash'), body.flash)
      gl.uniform1f(figure.u('burn'), body.burn)
      gl.uniform1f(figure.u('fade'), body.fade)
      gl.uniform1f(figure.u('stone'), body.stun ? 0.6 : body.alive ? 0 : 0.5)
      mesh(this.grid!)
    }
    gl.useProgram(air.at)
    gl.uniform2fv(air.u('par'), this.par)
    gl.uniform2fv(air.u('light'), place.light)
    gl.uniform3fv(air.u('sun'), place.sun)
    gl.uniform1f(air.u('t'), this.calm ? 0 : t)
    gl.uniform1f(air.u('rays'), place.rays ?? 0)
    gl.uniform1f(air.u('ratio'), ratio)
    gl.uniform1f(air.u('wound'), this.wound)
    mesh(this.quad!)
  }
  /** Without WebGL: the same pictures, flat */
  private sketch() {
    const { flat, w, h } = this, ground = this.backdrop()
    if (!flat) return
    flat.fillStyle = '#17100b'
    flat.fillRect(0, 0, w, h)
    if (ground?.image) {
      const { view, mid } = this.window(ground.image), { naturalWidth: pw, naturalHeight: ph } = ground.image
      flat.drawImage(ground.image, (mid[0] - view[0] / 2) * pw, (mid[1] - view[1] / 2) * ph, view[0] * pw, view[1] * ph, 0, 0, w, h)
    }
    for (const body of [...this.bodies].sort((a, b) => a.feet - b.feet)) {
      const path = `${body.kind}/${body.art}`, image = this.ready(path + (body.pose ? '-' + body.pose : '')) ?? this.ready(path), size = SIZES[path]
      if (!image || !size || !body.fade) continue
      const scale = body.size * h / size[4]!
      flat.save()
      flat.globalAlpha = body.fade
      flat.translate((body.x - this.slide(body)) * w, (body.feet - this.lift(body)) * h)
      flat.scale(body.flip ? -scale : scale, scale)
      flat.drawImage(image, -size[2]!, -size[3]!)
      flat.restore()
    }
  }
  /** What is in the air in front of them */
  private over(t: number, dt: number) {
    const { fx: c, w, h, place } = this, unit = Math.min(w, h * 0.7), px = unit / 390
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, w, h)
    const COLOUR = { snow: '235,245,255', fly: '226,255,130', spray: '255,255,255', dust: '255,214,140', ember: '255,150,70', leaf: '230,180,70', mist: '220,230,240' }[place.bits]
    for (const bit of this.bits) {
      const speed = 0.3 + bit.z, { bits } = place
      if (!this.calm) {
        if (bits === 'snow') [bit.x, bit.y] = [bit.x - dt * 0.1 * speed, bit.y + dt * 0.144 * speed * bit.s]
        else if (bits === 'leaf') [bit.x, bit.y] = [bit.x + dt * 0.03 * Math.sin(t + bit.p), bit.y + dt * 0.05 * bit.s]
        else if (bits === 'ember') [bit.x, bit.y] = [bit.x + dt * 0.03 * Math.sin(t * 1.3 + bit.p), bit.y - dt * 0.09 * speed * bit.s]
        else if (bits === 'fly') [bit.x, bit.y] = [bit.x + dt * 0.018 * Math.sin(t * 0.7 + bit.p), bit.y + dt * 0.014 * Math.cos(t * 0.9 + bit.p * 2)]
        else [bit.x, bit.y] = [bit.x + dt * 0.03 * speed, bit.y - dt * 0.01 * bit.s]
      }
      if (bit.y > 1.05) bit.y = -0.05
      if (bit.y < -0.05) bit.y = 1.05
      if (bit.x > 1.15) bit.x = -0.15
      if (bit.x < -0.15) bit.x = 1.15
      const x = (bit.x - this.par[0] * 0.16 * bit.z) * w, y = (bit.y - this.par[1] * 0.08 * bit.z) * h, blink = 0.5 + 0.5 * Math.sin(t * 2.2 * bit.s + bit.p)
      const size = px * (bits === 'snow' ? 0.9 + 4 * bit.z : bits === 'mist' ? 46 + 60 * bit.s : 0.8 + 2.4 * bit.z), alpha = bits === 'snow' ? 0.75 - 0.4 * bit.z : bits === 'mist' ? 0.05 : bits === 'fly' ? blink * 0.9 : 0.16 + 0.34 * blink
      if (bits === 'mist' || bits === 'fly' || bits === 'ember') {
        const glow = c.createRadialGradient(x, y, 0, x, y, size * (bits === 'mist' ? 1 : 3.2))
        glow.addColorStop(0, `rgba(${COLOUR},${alpha})`)
        glow.addColorStop(1, `rgba(${COLOUR},0)`)
        c.fillStyle = glow
      } else c.fillStyle = `rgba(${COLOUR},${alpha * 0.8})`
      c.beginPath()
      if (bits === 'leaf') c.ellipse(x, y, size * 2.2, size * 1.1, t * bit.s + bit.p, 0, 7)
      else c.arc(x, y, size * (bits === 'mist' ? 1 : bits === 'fly' || bits === 'ember' ? 3.2 : 1), 0, 7)
      c.fill()
    }
    c.globalCompositeOperation = 'lighter'
    const blob = (x: number, y: number, r: number, colour: string, alpha: number) => {
      const glow = c.createRadialGradient(x, y, 0, x, y, r)
      glow.addColorStop(0, '#ffffff')
      glow.addColorStop(0.18, colour)
      glow.addColorStop(1, colour + '00')
      c.globalAlpha = alpha
      c.fillStyle = glow
      c.beginPath()
      c.arc(x, y, r, 0, 7)
      c.fill()
      c.globalAlpha = 1
    }
    for (const body of this.bodies) {
      const [x, y] = this.heart(body), { cast } = body
      if (cast && body.alive) {
        // Light gathers where the hand or the head is.
        const k = Math.min(1, (t - cast.from) / Math.max(0.1, cast.to - cast.from)), hx = x + (body.side ? -0.06 : 0.09) * (w > h ? 0.6 : 1), hy = y - body.size * 0.3
        blob(hx * w, hy * h, px * (10 + 34 * k) * (cast.heavy ? 1.5 : 1), cast.glow, 0.75)
        if (!this.calm && Math.random() < 0.7) {
          const a = rnd(0, 6.3), far = rnd(0.05, 0.13)
          this.sparks.push({ x: hx + Math.cos(a) * far, y: hy + Math.sin(a) * far * 0.7, vx: -Math.cos(a) * far * 2.4, vy: -Math.sin(a) * far * 1.7, k: 0, l: 0.4, c: cast.glow, r: 1.4, g: 0 })
        }
      }
      if (body.shield && body.alive) {
        const r = body.size * h * 0.56, ring = c.createRadialGradient(x * w, y * h, r * 0.72, x * w, y * h, r)
        ring.addColorStop(0, '#9fdcff00')
        ring.addColorStop(0.85, '#9fdcff33')
        ring.addColorStop(1, '#d9f2ff66')
        c.fillStyle = ring
        c.beginPath()
        c.ellipse(x * w, y * h, r * 0.86, r, 0, 0, 7)
        c.fill()
      }
      if (body.stun && body.alive) for (let i = 0; i < 3; i++) {
        const a = t * 3 + i * 2.1
        blob((x + Math.cos(a) * 0.06) * w, (y - body.size * 0.5 + Math.sin(a) * 0.012) * h, px * 7, '#ffe27a', 0.9)
      }
    }
    for (const bolt of this.bolts) {
      const from = this.of(bolt.from), to = this.of(bolt.to)
      if (!from || !to) continue
      const [ax, ay] = this.heart(from), [bx, by] = this.heart(to), e = bolt.k ** 1.3, sx = ax + 0.08, sy = ay - from.size * 0.32
      const x = sx + (bx - sx) * e, y = sy + (by - sy) * e - 0.06 * Math.sin(Math.PI * e)
      blob(x * w, y * h, px * 46 * bolt.size, bolt.glow, 0.95)
      this.light = { x, y, n: Math.max(this.light.n, 0.6 * bolt.size), c: rgb(bolt.glow) }
      for (let i = 0; i < 2; i++) this.sparks.push({ x: x + rnd(-0.015, 0.015), y: y + rnd(-0.01, 0.01), vx: rnd(-0.08, 0.02), vy: rnd(-0.03, 0.1), k: 0, l: rnd(0.2, 0.5), c: bolt.glow, r: rnd(1, 2.6) * bolt.size, g: 0.2 })
    }
    for (const ring of this.rings) {
      ring.k += dt * 1.5
      const body = this.of(ring.id)
      if (!body || ring.k > 1) continue
      const x = (body.x - this.slide(body)) * w, r = body.size * h * (0.3 + 0.2 * ring.k)
      c.globalAlpha = (1 - ring.k) * 0.9
      c.strokeStyle = ring.c
      c.lineWidth = px * 4 * (1 - ring.k) + 1
      c.beginPath()
      c.ellipse(x, (body.feet - body.size * ring.k * 0.8) * h, r, r * 0.26, 0, 0, 7)
      c.stroke()
      c.globalAlpha = 1
    }
    this.rings = this.rings.filter(ring => ring.k < 1)
    for (const spark of this.sparks) {
      spark.k += dt
      spark.x += spark.vx * dt
      spark.y += spark.vy * dt
      spark.vy += spark.g * dt
      c.globalAlpha = Math.max(0, 1 - spark.k / spark.l)
      c.fillStyle = spark.c
      c.beginPath()
      c.arc(spark.x * w, spark.y * h, px * spark.r, 0, 7)
      c.fill()
    }
    this.sparks = this.sparks.filter(spark => spark.k < spark.l).slice(-400)
    c.globalCompositeOperation = 'source-over'
    c.textAlign = 'center'
    c.lineJoin = 'round'
    for (const word of this.words) {
      word.k += dt
      const pop = Math.min(1, word.k * 8), size = px * (34 - 8 * pop) * word.big * (1 + (1 - pop) * 0.3)
      c.globalAlpha = Math.max(0, 1 - Math.max(0, word.k - 0.5) * 2)
      c.font = `700 ${Math.round(size)}px Almendra, Georgia, serif`
      c.lineWidth = px * 4
      c.strokeStyle = '#2a0d05'
      c.fillStyle = word.c
      const y = (word.y - (this.calm ? 0.02 : 0.09 * (1 - (1 - Math.min(1, word.k)) ** 2))) * h
      c.strokeText(word.text, word.x * w, y)
      c.fillText(word.text, word.x * w, y)
    }
    c.globalAlpha = 1
    this.words = this.words.filter(word => word.k < 1)
  }
}
