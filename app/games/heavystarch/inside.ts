import { ExtrudeGeometry, Group, MathUtils, Mesh, MeshStandardNodeMaterial, PerspectiveCamera, PlaneGeometry, PointLight, Scene, Shape, Vector3, type Material } from 'three/webgpu'
import { mix, mx_noise_float, positionGeometry, smoothstep, uniform, vec3 } from 'three/tsl'
import { fbm, glow, ink, wood } from '../spud/materials'
import { Potato, dice, type Mood } from '../spud/potato'
import { createStage, type Look, type Stage, type Tier } from '../spud/stage'
import { Puffs, WEATHER, outdoors } from '../spud/world'
import { Forge, TONES, ball, box, cog, inks, lamp, lathe, pill, pipe, ring, rivets, rock, rod, sign, thing } from './forge'
import { DECKS, HATCH_X, LADDER, PARTS, RACKS, STARCH, STATIONS, TRAPS, WIDE, type Body, type Part, type Shell, type StationId, type Thing } from './plan'
import { HULL, type HeavyStarch, type News } from './engine'
import { SIGNS } from './script'
import { dress } from './walker'

const { damp, lerp, clamp } = MathUtils
type V = [number, number, number]
const BACK = -4.2, FRONT = 1.05, TOP = 10.9
/** The cut hull: a squared-off half egg. Where its wall is at a height, in machine x. */
const CX = 16.6, CY = 5.05, RX = 18.5, RY = 7.7, N = 3.3
const wall = (y: number, inset = 0) => CX - (RX - inset) * Math.max(0, 1 - Math.abs((y - CY) / (RY - inset)) ** N) ** (1 / N)
const roof = (x: number, inset = 0) => (RY - inset) * Math.max(0, 1 - Math.abs((x - CX) / (RX - inset)) ** N) ** (1 / N)
const outline = (inset: number, steps = 46): [number, number][] => Array.from({ length: steps + 1 }, (_, i) => {
  const a = Math.PI / 2 + i / steps * Math.PI, c = Math.cos(a), s = Math.sin(a)
  return [CX - (RX - inset) * Math.abs(c) ** (2 / N), CY + (RY - inset) * Math.sign(s) * Math.abs(s) ** (2 / N)]
})
/** The colour of each station: its shell's colour, so the answer matches the threat. */
export const STATION_TONES: Record<StationId, string> = { rack0: TONES[0], rack1: TONES[1], rack2: TONES[2], shield: TONES[0], pad: TONES[1], whistle: TONES[2], cannon: '#fff1d0', boiler: '#ff7a2a', coal: '#ff7a2a', hatch: '#7fe0ff' }

export interface InsideFrame {
  /** Your potato, ahead of the server */
  me: Body
  /** How far we are between two ticks */
  part: number
  mood?: Mood
  /** The small picture of the world takes the outer top corner, so the machine moves over. */
  beside?: boolean
}

/** What you see on your laptop: your half of the walker, cut open. */
export class Inside {
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(24, 16 / 9, .5, 1500)
  private house = new Group()
  private f: Forge
  private side: 1 | -1
  readonly air
  private puffs = new Puffs(500, new Vector3(-.5, .6, .8))
  private potato: Potato
  private carried?: { kind: Thing; o: Group }
  private strips = {} as Record<StationId, ReturnType<typeof lamp>>
  private lit = {} as Record<StationId, number>
  private racks: Group[] = []
  private gun = new Group(); private gunGlow; private gunShells: Group[] = []; private gunShown = ''
  private aims: ReturnType<typeof lamp>[] = []; private arrow = new Group()
  private belly; private door = new Group(); private tube; private needle = new Group(); private fireLight = new PointLight('#ff7a2a', 30, 11, 1.8)
  private lever = new Group(); private cord = new Group(); private pedal = new Group(); private pistons: Group[] = []
  private hatch = new Group(); private hatchGlow; private crank = new Group(); private chevrons
  private traps: Record<number, Group> = {}; private trapOpen: Record<number, number> = { 1: 0, 2: 0 }
  private tiles: ReturnType<typeof lamp>[] = []
  private seals = new Map<StationId, Group>()
  private parts = new Map<Part, Group>()
  private beltRun = uniform(0)
  private room = 0
  private wounds = new Map<number, { o: Group; kind: string; x: number; deck: number; seen: number }>()
  private scars: Group[] = []
  private items = new Map<number, { o: Group; x: number; y: number; px: number; py: number; spin: number; thing: Thing }>()
  private trail
  private lanterns: { o: Group; light?: PointLight; swing: number }[] = []
  private land = new Group()
  private shake = 0; private recoil = 0; private roll = 0; private rollSpeed = 0; private lift = 0; private punch = 0; private bang = 0
  private edge = 0
  private clock = 0
  private dice = dice(7)
  private portholes
  private stun = 0
  private stars = new Group()
  private facing = 1
  stage!: Stage

  static look: Partial<Look> = { rays: .16, bloom: .24, contact: .9, exposure: 1.02, vignette: .3, blur: .9, focus: 34, depth: 16, saturation: 1.05, gloss: 1 }
  static async open(canvas: HTMLCanvasElement, team: number, options: { calm?: boolean; tier?: Tier } = {}) {
    const it = new Inside(team, options.calm)
    try {
      it.stage = await createStage({ canvas, scene: it.scene, camera: it.camera, sun: it.air.sun, tier: options.tier, look: Inside.look })
      it.air.reflect(it.stage.renderer, .5)
      await it.stage.warm()
      return it
    } catch (error) {
      it.dispose()
      throw error
    }
  }

  constructor(readonly team: number, private calm = false) {
    const side = this.side = team ? -1 : 1, s = inks(), f = this.f = new Forge(side), coat = team ? s.blue : s.red, trim = team ? s.copper : s.brass, h = this.house
    const { scene } = this, at = (x: number, y: number, z = 0): V => [x - 8, y, z]
    this.air = outdoors(scene, { ...WEATHER.golden, top: '#2a74ae', middle: '#6fb4cc', horizon: '#f6bf80', from: [-.5 * side, .52, .85], power: 2.5, clouds: .42, haze: [80, 420], fill: .42 }, 15)
    this.air.follow(0, 5, 0)
    scene.add(h, this.land, this.puffs)
    this.backdrop()

    // ------------------------------------------------------------ the shell, cut open
    const band = (from: number, to: number, material: Material, z0: number, z1: number) => {
      const shape = new Shape(), a = outline(from), b = outline(to).reverse()
      a.forEach(([x, y], i) => i ? shape.lineTo(x - 8, y) : shape.moveTo(x - 8, y))
      for (const [x, y] of b) shape.lineTo(x - 8, y)
      f.add(h, material, new ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2, steps: 1 }), { at: [0, 0, z0] })
    }
    band(-.42, .02, coat, BACK - .6, FRONT + .1)
    band(.02, .4, s.iron, BACK - .5, FRONT - .25)
    band(.4, .62, s.plank, BACK, FRONT - .6)
    f.add(h, trim, pipe(outline(-.2, 30).map(([x, y]) => at(x, y, FRONT + .2)), .15, 8, 130))
    for (const [x, y] of outline(.2, 62)) f.add(h, trim, ball(.085, 8), { at: at(x, y, FRONT - .2) })
    // Ribs on the curve inside
    for (const z of [-3, -1.4]) f.add(h, s.iron, pipe(outline(.7, 24).map(([x, y]) => at(x, y, z)), .12, 6, 90))
    // Back wall: planks, iron ribs, warm in the lamp light
    for (let x = -.6, i = 0; x < WIDE + .9; x += .74, i++) {
      const r = roof(x, .5)
      if (r > 1) f.add(h, i % 5 === 2 ? s.pole : s.plank, box(.71, r * 2, .2, .04), { at: at(x, CY, BACK - (i * 37 % 3) * .03) })
    }
    for (const x of [6, 12]) {
      f.add(h, s.iron, box(.3, roof(x, .5) * 2, .26, .05), { at: at(x, CY, BACK + .2) })
      for (let y = .4; y < TOP; y += .8) f.add(h, trim, ball(.07, 8), { at: at(x, y, BACK + .34) })
    }
    // The sawn side: what used to run through to the other half
    f.add(h, s.brass, box(.16, 11.6, .5, .04), { at: at(WIDE + .55, 5, FRONT - .1) })
    for (let y = -.6; y < 11; y += .55) f.add(h, s.brass, box(.24, .24, .5, .03), { at: at(WIDE + .44 + (Math.round(y / .55) % 2) * .1, y, FRONT - .1) })
    for (const [from, to] of [[-1.2, DECKS[1] - .3], [DECKS[2] - .2, 11.2]] as const) for (let z = BACK + .3, i = 0; z < FRONT; z += .7, i++) f.add(h, [s.plank, s.tin, s.pole][i % 3]!, box(.16, to - from, .66, .04), { at: at(WIDE + .5 + (i % 2) * .06, (from + to) / 2, z), turn: [0, 0, (i * 29 % 5 - 2) * .008] })

    // ------------------------------------------------------------ floors
    // Waxed by years of running feet: the lamps and the boiler shine in it.
    const waxed = ['#9a6236', '#6f4729'].map((tone) => {
      const m = wood(tone, { axis: 'z', scale: .7, gloss: 0 })
      m.roughnessNode = (m.roughnessNode as ReturnType<typeof fbm>).mul(.6) as never
      m.specularIntensity = .45
      m.specularColor.set('#d08a4c')
      return m
    })
    DECKS.forEach((y, deck) => {
      const left = Math.max(wall(y - .15, .6), wall(y - .6, .5)) + .1
      for (let x = left + .3, i = 0; x < WIDE + .35; x += .64, i++) {
        const hole = deck > 0 && Math.abs(x - LADDER) < .62, trap = Math.abs(x - (TRAPS[deck] ?? -9)) < .96
        const tone = (i * 7 + deck) % 4 === 0 ? waxed[1]! : waxed[0]!, plank = (z0: number, z1: number) => f.add(h, tone, box(.6, .2, z1 - z0, .04), { at: at(x, y - .11 - (i * 13 % 3) * .008, (z0 + z1) / 2) })
        if (hole) {
          plank(BACK, -1.75)
          plank(-.35, FRONT - .15)
        } else if (trap) plank(BACK, -1.25)
        else plank(BACK, FRONT - .15)
      }
      // The beam along the front, where the signs hang
      const from = wall(y - .2, .3)
      f.add(h, s.iron, box(WIDE + .5 - from, .5, .24, .06), { at: at((from + WIDE + .5) / 2, y - .34, FRONT - .06) })
      f.add(h, trim, box(WIDE + .5 - from, .07, .3, .03), { at: at((from + WIDE + .5) / 2, y - .08, FRONT - .04) }).add(h, trim, box(WIDE + .5 - from, .07, .3, .03), { at: at((from + WIDE + .5) / 2, y - .6, FRONT - .04) })
      rivets(f, h, trim, at(from + .4, y - .34, FRONT + .08), at(WIDE + .2, y - .34, FRONT + .08), 24, .045)
      for (const x of [3, 9.2, 14]) if (deck) f.add(h, s.pole, box(.3, .3, FRONT - BACK - .4, .05), { at: at(x, y - .36, (FRONT + BACK) / 2) })
    })
    // Trapdoors on a hinge, with a stripe you can't miss
    for (const deck of [1, 2]) {
      const g = this.traps[deck] = new Group()
      g.position.set(side * (TRAPS[deck]! - 8 - .95), DECKS[deck]! - .1, 0)
      h.add(g)
      for (let i = 0; i < 3; i++) f.add(g, s.tin, box(.6, .14, 2.1, .03), { at: [.34 + i * .62, 0, -.15] })
      for (const z of [-1.12, .84]) for (let i = 0; i < 6; i++) f.add(g, i % 2 ? s.dark : s.brass, box(.32, .06, .16, .01), { at: [.16 + i * .32, .08, z] })
      f.add(g, s.iron, rod(.07, 2.1), { turn: [Math.PI / 2, 0, 0] })
      for (const x of [.62, .95, 1.28]) f.add(g, s.brass, box(.1, .05, .5 - Math.abs(x - .95) * .9, .02), { at: [x, .09, -.1] })
    }
    // The ladder
    for (const x of [-.48, .48]) f.add(h, s.pole, rod(.09, DECKS[2] + 2.2, .09, 10), { at: at(LADDER + x, (DECKS[2] + 2.2) / 2, -1.25) })
    for (let y = .35; y < DECKS[2] + 2; y += .46) f.add(h, trim, rod(.055, .96, .055, 8), { at: at(LADDER, y, -1.2), turn: [0, 0, Math.PI / 2] })

    // ------------------------------------------------------------ stations
    for (const [id, st] of Object.entries(STATIONS) as [StationId, typeof STATIONS[StationId]][]) {
      const y = DECKS[st.deck]!, strip = this.strips[id] = lamp(STATION_TONES[id], 2.4), wide = id.startsWith('rack') ? 1.3 : 2.1
      this.lit[id] = 0
      f.add(h, strip, box(wide, .09, .12, .03), { at: at(Math.min(st.x, WIDE - .8), y + .0, FRONT - .02) })
      const words = SIGNS[id][team]
      if (words) this.plate(words, id === 'rack0' ? 2.9 : id === 'hatch' ? 14.9 : st.x, y - .34, id === 'rack0' ? 3.4 : 2.5)
    }
    this.plate(team ? 'Armour' : 'Still on', 9.35, DECKS[2] - .34, 1.6)

    // Shell rack: three bays, three colours
    for (const [i, id] of RACKS.entries()) {
      const x = STATIONS[id].x, y = DECKS[1]
      f.add(h, s.plankX, box(1.42, .14, 1.3, .04), { at: at(x, y + .5, -1.7) }).add(h, s.plankX, box(1.42, .12, 1.1, .04), { at: at(x, y + 2.35, -2.1) })
      for (const dx of [-.74, .74]) f.add(h, s.pole, box(.12, 2.7, 1.3, .04), { at: at(x + dx, y + 1.35, -1.9) })
      f.add(h, this.strips[id], box(1.2, .07, .08, .02), { at: at(x, y + 2.4, -1.5) }).add(h, this.strips[id], box(1.1, .5, .06, .02), { at: at(x, y + .24, -1.06) })
      const o = thing(i as Shell)
      o.position.set(side * (x - 8), y + 1.3, -1.45)
      h.add(o)
      this.racks.push(o)
      for (const [dx, z] of [[-.36, -2.35], [.36, -2.35]] as const) {
        const spare = thing(i as Shell)
        spare.position.set(side * (x + dx - 8), y + 2.78, z)
        spare.scale.setScalar(.62)
        spare.rotation.y = dx * 3
        h.add(spare)
      }
    }
    // The cannon: you stand behind it, so the breech looks at you.
    const cannon = STATIONS.cannon
    this.gun.position.set(side * (cannon.x - 8), DECKS[1] + 1.55, -1.9)
    h.add(this.gun)
    f.add(this.gun, s.iron, lathe([[0, -2.4], [.72, -2.4], [.86, -.9], [1, -.6], [1.12, 0], [1.1, .35], [.95, .5], [.62, .5], [.6, .2], [0, .2]], 40), { turn: [Math.PI / 2, 0, 0] })
    for (const [r, z] of [[1.12, .1], [.96, -.75], [.86, -1.6]] as const) f.add(this.gun, trim, ring(r, .1), { at: [0, 0, z] })
    for (let i = 0; i < 10; i++) f.add(this.gun, s.brass, ball(.075, 8), { at: [Math.cos(i * .628) * .82, Math.sin(i * .628) * .82, .5] })
    this.gunGlow = lamp('#ffffff', 2.4)
    f.add(this.gun, this.gunGlow, ring(.64, .07), { at: [0, 0, .5] }).add(this.gun, s.dark, rod(.58, .1), { at: [0, 0, .22], turn: [Math.PI / 2, 0, 0] })
    for (const x of [-1.15, 1.15]) f.add(h, coat, box(.28, 1.9, 2.1, .1), { at: at(cannon.x + x, DECKS[1] + .95, -2.4) }).add(h, trim, rod(.3, .2), { at: at(cannon.x + x * 1.12, DECKS[1] + 1.55, -2.1), turn: [0, 0, Math.PI / 2] })
    f.add(h, s.iron, box(2.9, .3, 2.4, .08), { at: at(cannon.x, DECKS[1] + .15, -2.5) })
    f.add(this.gun, s.brass, pipe([[1, .3, .2], [1.35, .55, .5], [1.35, .9, .55]], .07, 8)).add(this.gun, team ? s.blue : s.mitt, ball(.18, 14), { at: [1.35, 1, .55] })
    // Gun port in the wall, with daylight around the barrel
    f.add(h, trim, ring(1.25, .16), { at: at(cannon.x, DECKS[1] + 1.55, BACK + .16) })
    // Which deck of the other machine you aim at: a little portrait of it with three lamps
    const sight = new Group()
    sight.position.set(side * (cannon.x + 2.15 - 8), DECKS[1] + 2, -1.7)
    h.add(sight)
    f.add(sight, team ? s.red : s.blue, lathe([[0, -1.02], [.36, -.98], [.62, -.55], [.66, 0], [.56, .55], [.3, .95], [0, 1]], 28), { size: [1, 1, .3] }).add(sight, s.brass, ring(.74, .06), { size: [1, 1.38, 1] })
    for (const i of [0, 1, 2]) {
      const light = lamp('#fff1d0', 3)
      this.aims.push(light)
      f.add(sight, light, box(.78 - Math.abs(i - 1) * .12, .4, .1, .05), { at: [0, (i - 1) * .5, .2] })
    }
    f.add(this.arrow, s.brass, rod(.14, .42, .01, 4), { at: [-.96, 0, .2], turn: [0, 0, -Math.PI / 2] })
    sight.add(this.arrow)

    // Deck 0: coal, boiler, the gauge and the jump pad
    const coal = new MeshStandardNodeMaterial({ roughness: .85 })
    coal.colorNode = ink('#2c2725').mul(fbm(positionGeometry.mul(3) as never, 3).add(1.1)) as never
    f.add(h, s.rust, box(2.3, 1.1, .16, .04), { at: at(1.7, .55, -1.3) }).add(h, s.iron, box(2.5, .14, .24, .04), { at: at(1.7, 1.12, -1.3) })
    for (let i = 0; i < 34; i++) f.add(h, coal, rock(3 + i % 3, 1), { at: at(1.7 + (i * 53 % 21 / 10 - 1) * 1.05, .7 + (1 - Math.abs(i * 53 % 21 / 10 - 1)) * 1.1 - (i % 4) * .1, -1.8 - (i * 17 % 9) / 9 * 1.5), size: .28 + (i * 7 % 5) * .05, turn: [i, i * 2, 0] })
    const bx = STATIONS.boiler.x - 8
    f.add(h, coat, lathe([[0, 0], [1.25, 0], [1.42, .25], [1.46, 1.3], [1.3, 2.2], [.9, 2.75], [.4, 2.95], [0, 2.98]], 48), { at: [bx, .1, -2.3] })
    for (const [r, y] of [[1.47, .35], [1.48, 1.95 - .5], [1.2, 2.45]] as const) f.add(h, trim, ring(r, .09), { at: [bx, y + .1, -2.3], turn: [Math.PI / 2, 0, 0] })
    this.belly = lamp('#ff6a1e', 3.4)
    f.add(h, this.belly, rod(.62, .1), { at: [bx, 1.05, -.86], turn: [Math.PI / 2, 0, 0] }).add(h, trim, ring(.7, .13), { at: [bx, 1.05, -.84] })
    for (let i = -2; i <= 2; i++) f.add(h, s.iron, box(.07, 1.2 - Math.abs(i) * .16, .07, .02), { at: [bx + i * .24, 1.05, -.78] })
    this.door.position.set(side * (bx - .78), 1.05, -.74)
    h.add(this.door)
    f.add(this.door, s.iron, rod(.68, .1), { at: [.72, 0, 0], turn: [Math.PI / 2, 0, 0] }).add(this.door, trim, ring(.5, .06), { at: [.72, 0, .07] }).add(this.door, s.brass, pill(.07, .3), { at: [1.26, 0, .14] })
    // Heat climbs in a glass tube; above the red line the boiler blows.
    this.tube = { level: uniform(0), m: new MeshStandardNodeMaterial({ roughness: .15 }) }
    const up = positionGeometry.y.sub(bx * 0).sub(.5).div(2), full = smoothstep(.01, -.01, up.sub(this.tube.level as never))
    this.tube.m.emissiveNode = mix(ink('#1a1210'), mix(ink('#ffb02a'), ink('#ff2a10'), smoothstep(.55, .85, up)).mul(2.6), full) as never
    this.tube.m.colorNode = ink('#1a1210') as never
    f.add(h, this.tube.m, pill(.13, 1.9), { at: [bx + 1.75, 1.5, -1.6] })
    for (const y of [.42, 2.6]) f.add(h, trim, rod(.22, .2), { at: [bx + 1.75, y, -1.6] })
    f.add(h, s.red, box(.5, .06, .1, .02), { at: [bx + 1.75, .5 + 2 * .84, -1.42] })
    this.fireLight.position.set(side * bx, 1.2, .6)
    h.add(this.fireLight)
    // Steam: a clock you can read from across the room
    const gauge = new Group()
    gauge.position.set(side * (9.25 - 8), 1.9, -2.6)
    h.add(gauge)
    f.add(gauge, trim, lathe([[0, 0], [1, 0], [1.08, .1], [1.05, .3], [.92, .34], [.9, .2], [0, .2]], 44), { turn: [Math.PI / 2, 0, 0] }).add(gauge, s.paper, rod(.9, .04), { at: [0, 0, .2], turn: [Math.PI / 2, 0, 0] })
    for (let i = 0; i <= 10; i++) {
      const a = (1 - i / 10) * 4.2 - .53
      f.add(gauge, i < 3 ? s.red : s.iron, box(.07, i % 5 ? .14 : .24, .03, .01), { at: [Math.cos(a) * .74 * side, Math.sin(a) * .74, .24], turn: [0, 0, (a - Math.PI / 2) * side] })
    }
    gauge.add(this.needle)
    this.needle.position.z = .3
    const plain = new Forge()
    plain.add(this.needle, s.red, box(.09, .74, .05, .02), { at: [0, .3, 0] }).add(this.needle, s.brass, ball(.12, 14)).weld()
    const steamWord = sign('STEAM', { wide: 300, high: 90, font: '800 74px "Sofia Sans Condensed", sans-serif', wear: 0 })
    steamWord.scale.setScalar(.24)
    steamWord.position.set(0, -.5, .24)
    gauge.add(steamWord)
    // The jump pad: a big pedal on springs, and cables as thick as your arm down to the legs
    const px = STATIONS.pad.x - 8
    f.add(h, s.iron, lathe([[0, 0], [1.5, 0], [1.5, .14], [1.3, .2], [0, .2]], 40), { at: [px, 0, -.3] })
    this.pedal.position.set(side * px, .42, -.3)
    h.add(this.pedal)
    f.add(this.pedal, s.tape, lathe([[0, -.1], [1.2, -.1], [1.28, 0], [1.2, .1], [0, .12]], 40)).add(this.pedal, this.strips.pad, ring(1.22, .07), { turn: [Math.PI / 2, 0, 0] })
    for (const a of [-.5, .5]) f.add(this.pedal, s.brass, box(.14, .05, .8, .02), { at: [a * .55, .13, .05], turn: [0, a * 1.5, 0] })
    for (const [x, z] of [[-.7, -.7], [.7, -.7], [0, .5]] as const) f.add(h, trim, ring(.16, .05), { at: [px + x, .28, z - .3], turn: [Math.PI / 2, 0, 0] })
    const violet = glow(TONES[1], .5)
    for (const [dx, z] of [[-.55, -1.5], [0, -1.7], [.55, -1.5]] as const) {
      f.add(h, s.tar, pipe([[px + dx, .2, z + .4], [px + dx * 1.3, .5, -2.6], [px + 1.6 + dx * .5, 1.7, -3.3], [px + 2.3 + dx * .5, .6, -3.1], [px + 2.5 + dx * .5, -1.6, -2.8]], .17, 10, 40)).add(h, violet, pipe([[px + dx, .2, z + .6], [px + dx * 1.3, .68, -2.45], [px + 1.6 + dx * .5, 1.88, -3.12], [px + 2.3 + dx * .5, .75, -2.9], [px + 2.5 + dx * .5, -1.5, -2.62]], .045, 6, 40))
    }
    // The hip itself: two pistons that push when you jump
    for (const x of [13.3, 14.7]) {
      const p = new Group()
      p.position.set(side * (x - 8), .2, -2.9)
      h.add(p)
      this.pistons.push(p)
      f.add(h, s.iron, rod(.42, 1.3), { at: at(x, .5, -2.9) }).add(h, trim, ring(.44, .07), { at: at(x, 1.1, -2.9), turn: [Math.PI / 2, 0, 0] }).add(p, s.chrome, rod(.2, 2.4), { at: [0, 1.2, 0] }).add(p, trim, ball(.34, 18), { at: [0, 2.4, 0] })
    }
    f.add(h, coat, box(2.4, .5, .9, .14), { at: at(14, 2.9, -2.9) }).add(h, trim, cog(.5, .2, 10), { at: at(14, 2.95, -2.35) })

    // Deck 2: the shield lever and the whistle
    const sx = STATIONS.shield.x - 8, top = DECKS[2]
    f.add(h, s.iron, box(1.5, .5, .9, .12), { at: [sx, top + .25, -1.3] }).add(h, this.strips.shield, box(.2, .3, .6, .05), { at: [sx, top + .5, -1.3] })
    this.lever.position.set(side * sx, top + .45, -1.2)
    h.add(this.lever)
    f.add(this.lever, s.iron, rod(.1, 2, .08), { at: [0, 1, 0] }).add(this.lever, this.strips.shield, ball(.3, 20), { at: [0, 2.05, 0] }).add(this.lever, trim, ring(.16, .05), { at: [0, 1.5, 0], turn: [Math.PI / 2, 0, 0] })
    // A chain over a wheel to a small copy of the shield on the wall
    f.add(h, trim, cog(.6, .2, 12), { at: [sx - .5, top + 2.3, -3.4] }).add(h, s.iron, rod(.18, .6), { at: [sx - .5, top + 2.3, -3.5], turn: [Math.PI / 2, 0, 0] })
    for (let i = 0; i < 9; i++) f.add(h, s.iron, ring(.11, .035, Math.PI * 2, 12), { at: [sx + .08, top + .7 + i * .2, -3.3], turn: [0, i % 2 ? Math.PI / 2 : 0, 0] })
    f.add(h, team ? s.copper : s.tin, lathe([[0, .3], [.5, .24], [.9, .02], [.94, 0], [.9, -.03], [0, .2]], 40), { at: [sx + 1.75, top + 1.75, -3.7], turn: [Math.PI / 2, 0, 0] }).add(h, this.strips.shield, ring(.94, .05), { at: [sx + 1.75, top + 1.75, -3.7] })
    const wx = STATIONS.whistle.x - 8
    f.add(h, s.copper, pipe([[wx - .8, top, -3.5], [wx - .8, top + 1.9, -3.5], [wx - .2, top + 2.6, -3.2], [wx + .5, top + 2.2, -3.1]], .2, 12, 40)).add(h, s.brass, lathe([[0, 0], [.42, 0], [.46, .1], [.46, .9], [.36, 1.05], [.12, 1.15], [.1, 1.4], [0, 1.42]], 32), { at: [wx + .5, top + 1.5, -3] }).add(h, this.strips.whistle, ring(.47, .06), { at: [wx + .5, top + 1.8, -3], turn: [Math.PI / 2, 0, 0] }).add(h, s.dark, box(.5, .2, .2, .03), { at: [wx + .5, top + 2.2, -2.62] })
    this.cord.position.set(side * wx, top + 2.9, -1)
    h.add(this.cord)
    f.add(h, trim, rod(.08, 2.2), { at: [wx, top + 3, -2], turn: [Math.PI / 2, 0, 0] })
    f.add(this.cord, s.rope, rod(.05, 1.3, .05, 8), { at: [0, -.65, 0] }).add(this.cord, this.strips.whistle, box(.62, .2, .2, .08), { at: [0, -1.35, 0] })
    // Six tiles of armour: what is still on your sawn side
    for (let i = 0; i < 6; i++) {
      const light = lamp('#ffd98a', 1.7)
      this.tiles.push(light)
      f.add(h, light, box(.5, .46, .08, .05), { at: at(9.05 + (i % 2) * .6, top + .95 + Math.floor(i / 2) * .55, BACK + .34) })
    }
    f.add(h, trim, box(1.5, 1.95, .12, .1), { at: at(9.35, top + 1.5, BACK + .26) })

    // ------------------------------------------------------------ the hatch in the sawn side
    this.hatch.position.set(side * (WIDE + .5 - 8), DECKS[1], 0)
    h.add(this.hatch)
    for (let i = 0; i < 4; i++) f.add(this.hatch, s.rust, box(.3, .78, FRONT - BACK - .5, .05), { at: [0, .42 + i * .8, (FRONT + BACK) / 2] })
    for (const y of [.4, 1.7, 2.9]) f.add(this.hatch, s.iron, box(.42, .2, FRONT - BACK - .4, .04), { at: [0, y, (FRONT + BACK) / 2] })
    f.add(this.hatch, s.rope, pipe([[-.2, .3, FRONT - .2], [-.3, 1.6, FRONT], [-.2, 3, FRONT - .2]], .09, 8)).add(this.hatch, s.brass, ring(.3, .08), { at: [-.2, 1.6, FRONT + .02] })
    f.add(h, trim, box(.5, .26, FRONT - BACK, .05), { at: at(WIDE + .45, DECKS[1] + 3.3, (FRONT + BACK) / 2) })
    this.hatchGlow = lamp('#7fe0ff', 2)
    f.add(h, this.hatchGlow, box(.1, 3.1, .12, .04), { at: at(WIDE + .25, DECKS[1] + 1.6, FRONT - .1) })
    this.crank.position.set(side * (15.1 - 8), DECKS[1] + 1.35, -1.1)
    h.add(this.crank)
    f.add(this.crank, s.red, ring(.72, .1), {}).add(this.crank, s.brass, ball(.2, 14)).add(this.crank, s.brass, pill(.1, .36), { at: [.72, 0, .3], turn: [Math.PI / 2, 0, 0] })
    for (const a of [0, 1.05, 2.1]) f.add(this.crank, s.red, box(1.4, .1, .1, .03), { turn: [0, 0, a] })
    // Chevrons on the floor that run to the hatch
    const run = uniform(0), power = uniform(0), chev = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })
    const q = positionGeometry, wave = smoothstep(.45, .5, q.x.mul(1.1).sub(q.z.abs().mul(.9)).sub(run as never).fract())
    chev.emissiveNode = ink('#7fe0ff').mul(1.6) as never
    chev.opacityNode = wave.mul(power).mul(.85) as never
    const arrows = new Mesh(new PlaneGeometry(4.4, 1.2).rotateX(-Math.PI / 2), chev)
    arrows.scale.x = side
    chev.side = 2
    arrows.position.set(side * (13.6 - 8), DECKS[1] + .03, .1)
    h.add(arrows)
    this.chevrons = { run, power, o: arrows }

    // ------------------------------------------------------------ pipes, lamps and the brothers' own mess
    for (const [y, z] of [[3.05, -3.6], [2.8, -3.8]] as const) f.add(h, s.copper, pipe([at(2, y, z), at(7, y, z), at(11, y + .05, z)], .13, 8, 30))
    f.add(h, s.copper, pipe([[bx, 3, -2.6], [bx + .3, 4.8, -3.7], [bx + .2, 8.6, -3.8], [bx - .3, 11.4, -3.4]], .26, 12, 60))
    for (const y of [4.4, 6.5, 8.8]) f.add(h, trim, ring(.3, .07), { at: [bx + .28, y, -3.75], turn: [Math.PI / 2, 0, 0] })
    this.portholes = lamp('#bfe2e8', .95)
    for (const [x, y, r] of [[13.9, DECKS[1] + 2.05, .66], [5.7, 1.9, .5], [15, top + 1.9, .62]] as const) f.add(h, trim, ring(r, .15), { at: at(x, y, BACK + .22) }).add(h, this.portholes, rod(r, .05), { at: at(x, y, BACK + .16), turn: [Math.PI / 2, 0, 0] }).add(h, s.iron, box(.07, r * 2, .07, .02), { at: at(x, y, BACK + .24) }).add(h, s.iron, box(r * 2, .07, .07, .02), { at: at(x, y, BACK + .24) })
    for (const [x, y, z, strong] of [[5.6, DECKS[2] - .55, -.7, 1], [10.9, DECKS[1] - .55, -.9, 0], [8.5, DECKS[2] - .55, -.8, 1], [5.6, TOP + .9, -1, 1], [14.3, TOP + .5, -1, 0]] as const) {
      const o = new Group()
      o.position.set(side * (x - 8), y, z)
      h.add(o)
      f.add(o, s.iron, rod(.03, .5, .03, 6), { at: [0, -.25, 0] }).add(o, s.tin, lathe([[.1, 0], [.4, -.22], [.42, -.2], [.16, .05], [.08, .1]], 24), { at: [0, -.5, 0] }).add(o, s.window, ball(.17, 14), { at: [0, -.7, 0] })
      let light: PointLight | undefined
      if (strong) {
        light = new PointLight('#ffbf70', 17, 9.5, 1.9)
        light.position.set(0, -.95, .5)
        o.add(light)
      }
      this.lanterns.push({ o, light, swing: x })
    }
    if (team) this.russet(f, h, top)
    else this.kip(f, h, top)
    this.seal()
    f.weld()
    this.trail = this.floorTrail()

    // ------------------------------------------------------------ the pilot
    this.potato = new Potato({ seed: team + 2, tone: team ? '#a9614a' : '#d3a15e', kit: team ? '#2f7fd6' : '#e4412f', iris: team ? '#3a6a9a' : '#4a7a3a', gear: 'none' })
    dress(this.potato, team)
    this.potato.scale.setScalar(.98)
    h.add(this.potato)
    const star = glow('#ffe07a', 2)
    for (let i = 0; i < 4; i++) {
      const o = new Mesh(cog(.1, .05, 5), star)
      o.position.set(Math.cos(i * 1.57) * .7, 0, Math.sin(i * 1.57) * .7)
      this.stars.add(o)
    }
    this.stars.visible = false
    h.add(this.stars)
  }

  /** A sign on the beam in front of a station: Kip paints, Russet prints. */
  private plate(text: string, x: number, y: number, wide: number) {
    const o = sign(this.team ? text.toUpperCase() : text, this.team
      ? { wide: Math.round(wide * 220), high: 104, ground: '#1d3f70', tone: '#fff4dc', border: false, font: '800 72px "Sofia Sans Condensed", "Arial Narrow", sans-serif', wear: .2 }
      : { wide: Math.round(wide * 220), high: 104, ground: '#f3dfb4', tone: '#a82416', font: '900 62px "Dela Gothic One", Impact, sans-serif', tilt: (x * 7 % 3 - 1) * .012, wear: .2 })
    o.scale.setScalar(.47)
    o.position.set(this.side * (x - 8), y, FRONT + .15)
    if (!this.team) o.rotation.z = (x * 13 % 5 - 2) * .008
    this.house.add(o)
  }
  /** Kip lives in a heap: a hammock, boots, a kicked bucket and a picture he says he doesn't look at. */
  private kip(f: Forge, h: Group, top: number) {
    const s = inks(), c: V[] = [[-2.6, top + 2.1, -3], [-1.6, top + 1.3, -2.9], [-.6, top + 1.15, -2.9], [.1, top + 1.9, -3]]
    for (const dz of [-.4, 0, .4]) f.add(h, s.quilt, pipe(c.map(([x, y, z]) => [x, y, z + dz] as V), .2, 8, 24))
    f.add(h, s.mitt, box(.9, .2, .7, .1), { at: [-1, top + 1.35, -2.8], turn: [.1, .2, .1] })
    for (const [x, t] of [[6.4, .5], [7, -.3]] as const) f.add(h, s.red, box(.34, .5, .4, .1), { at: [x, top + .26, -2.4], turn: [0, t, 0] }).add(h, s.red, box(.34, .24, .62, .1), { at: [x, top + .13, -2.2], turn: [0, t, 0] })
    f.add(h, s.tin, lathe([[0, 0], [.3, 0], [.4, .7], [.36, .7], [.27, .05], [0, .05]], 24), { at: [-5.8, .42, .2], turn: [0, 0, 1.4] })
    f.add(h, s.mitt, cog(.3, .1, 8), { at: [3.3, 7.9, -3.8] })
    this.photo('#c22a1a', .05)
  }
  /** Russet labels his labels: wrenches by size, books by colour, one cup. */
  private russet(f: Forge, h: Group, top: number) {
    const s = inks()
    f.add(h, s.plankX, box(3, .12, .6, .03), { at: [-1, top + 1.5, -3.6] })
    for (let i = 0; i < 9; i++) f.add(h, [s.blue, s.cream, s.copper][i % 3]!, box(.22, .62 - (i % 4) * .05, .42, .03), { at: [-2.2 + i * .25, top + 1.86, -3.6] })
    f.add(h, s.ivory, lathe([[0, 0], [.16, 0], [.19, .3], [.16, .3], [.13, .04], [0, .04]], 20), { at: [.3, top + 1.56, -3.5] })
    for (let i = 0; i < 6; i++) f.add(h, s.chrome, box(.1, .5 + i * .11, .06, .02), { at: [-2.4 + i * .3, top + .95, -3.9] }).add(h, s.chrome, ring(.1, .04, 5, 16), { at: [-2.4 + i * .3, top + 1.24 + i * .055, -3.9] })
    f.add(h, s.quilt, box(1.6, .2, .9, .08), { at: [6.4, top + .3, -2.6] }).add(h, s.pole, box(1.7, .2, 1, .05), { at: [6.4, top + .12, -2.6] }).add(h, s.ivory, box(.5, .22, .7, .1), { at: [7, top + .46, -2.6] })
    this.photo('#234f86', 0)
  }
  /** The torn photograph: each brother kept his own half. */
  private photo(tone: string, tilt: number) {
    const o = sign(['GRANDPA', '& US'], { wide: 300, high: 340, ground: '#e9cf9a', tone, font: '800 66px "Sofia Sans Condensed", sans-serif', border: true, wear: .8 })
    o.scale.setScalar(1)
    o.position.set(this.side * (10.9 - 8), DECKS[2] + 1.7, BACK + .28)
    o.rotation.z = tilt
    this.house.add(o)
  }
  /** In the last fight the Appraiser closes some of your stations. */
  private seal() {
    for (const [id, st] of Object.entries(STATIONS) as [StationId, typeof STATIONS[StationId]][]) {
      if (id === 'hatch' || id === 'rack1' || id === 'rack2') continue
      const g = new Group(), x = id === 'rack0' ? 2.9 : st.x, wide = id === 'rack0' ? 4.6 : 2.3, s = inks()
      g.position.set(this.side * (x - 8), DECKS[st.deck]! + 1.35, -.72)
      this.house.add(g)
      const f = new Forge(this.side)
      for (const t of [.42, -.42]) f.add(g, s.tape, box(wide * 1.08, .26, .06, .02), { turn: [0, 0, t * (id === 'rack0' ? .6 : 1)] })
      f.weld()
      const paper = sign(['SEALED', 'form 12'], { wide: 440, high: 260, ground: '#f4efe2', tone: '#c3202a', border: true, tilt: -.1, font: '900 92px "Sofia Sans Condensed", sans-serif', wear: .3 })
      paper.scale.setScalar(.95)
      paper.position.z = .1
      g.add(paper)
      g.visible = false
      this.seals.set(id, g)
    }
  }
  /** Bolt a part on inside, where you can see it work. */
  private bolt(part: Part) {
    const g = new Group(), f = new Forge(this.side), s = inks(), top = DECKS[2]
    this.parts.set(part, g)
    this.house.add(g)
    if (part === 'double') {
      f.add(g, s.brass, ring(.5, .14), { at: [STATIONS.cannon.x - 8, DECKS[1] + 2.95, -1.5] }).add(g, s.iron, rod(.48, 1.4), { at: [STATIONS.cannon.x - 8, DECKS[1] + 2.95, -2.2], turn: [Math.PI / 2, 0, 0] })
    } else if (part === 'springs') {
      for (const x of [-.8, .8]) for (let i = 0; i < 6; i++) f.add(g, s.brass, ring(.3, .07), { at: [STATIONS.pad.x - 8 + x * 1.9, .2 + i * .18, -1.4], turn: [Math.PI / 2 + .1, 0, 0] })
    } else if (part === 'magnet') {
      f.add(g, s.red, ring(.6, .2, Math.PI, 28), { at: [5.4 - 8, top + 2.7, -2.4], turn: [0, 0, Math.PI] }).add(g, s.chrome, box(.42, .4, .42, .05), { at: [4.8 - 8, top + 2.85, -2.4] }).add(g, s.chrome, box(.42, .4, .42, .05), { at: [6 - 8, top + 2.85, -2.4] })
    } else if (part === 'pressure') {
      f.add(g, s.brass, lathe([[.16, 0], [.2, .9], [.5, 1.5], [1, 1.9], [1.04, 1.96], [.9, 1.9], [.4, 1.45], [.1, .8]], 36), { at: [STATIONS.whistle.x - 8 + 1.1, top + 1.4, -3], turn: [1.3, 0, -.4] })
    } else if (part === 'belt') {
      const m = new MeshStandardNodeMaterial({ roughness: .8 })
      m.colorNode = mix(ink('#221a16'), ink('#d9a441'), smoothstep(.72, .76, positionGeometry.x.mul(1.1 * this.side).sub(positionGeometry.z.abs().mul(.6)).sub(this.beltRun as never).fract())) as never
      f.add(g, m, box(9.4, .09, .8, .03), { at: [5.9 - 8, DECKS[1] + .05, .25] })
      for (const x of [1.1, 10.7]) f.add(g, s.iron, rod(.12, .95), { at: [x - 8, DECKS[1] + .06, .25], turn: [Math.PI / 2, 0, 0] })
    } else {
      DECKS.forEach((y) => {
        f.add(g, s.red, pipe([[2 - 8, y + 3.05, -1.6], [14.5 - 8, y + 3.05, -1.6]], .07, 8, 4))
        for (let x = 3; x < 15; x += 2.3) f.add(g, s.brass, lathe([[0, 0], [.14, 0], [.06, .2], [0, .2]], 12), { at: [x - 8, y + 2.84, -1.6] })
      })
    }
    f.weld()
  }

  /** The canyon behind it all: far away, soft, and it slides by. */
  private backdrop() {
    // Two rows of mesas on flat cards: soft focus does the rest.
    const p = positionGeometry
    const row = (z: number, high: number, seed: number, light: string, dark: string) => {
      const m = new MeshStandardNodeMaterial({ roughness: 1, transparent: true }), n = mx_noise_float(vec3(p.x.mul(.03), seed, 1)), small = mx_noise_float(vec3(p.x.mul(.3), seed, 4)).mul(.05)
      const mesa = smoothstep(-.02, .06, n).mul(.55).add(smoothstep(.22, .28, n).mul(.45)).add(.1).add(small).mul(high)
      const flute = mx_noise_float(vec3(p.x.mul(.45), p.y.mul(.05), seed)).mul(.5).add(.5), band = p.y.mul(.55).add(mx_noise_float(p.mul(.09)).mul(1.6)).sin()
      m.colorNode = mix(ink(dark), ink(light), smoothstep(-.4, .6, band).mul(.6).add(flute.mul(.45))) as never
      m.opacityNode = smoothstep(.3, -.3, p.y.sub(mesa as never)) as never
      const o = new Mesh(new PlaneGeometry(420, 90), m)
      o.position.set(0, -6, z)
      this.land.add(o)
    }
    row(-120, 34, 2, '#e8ab74', '#b0603c')
    row(-78, 15, 9, '#d98a52', '#8e4428')
    const sand = new MeshStandardNodeMaterial({ roughness: 1 })
    sand.colorNode = mix(ink('#b9744a'), ink('#e3ab6c'), mx_noise_float(p.mul(.14)).add(.5)) as never
    const floor = new Mesh(new PlaneGeometry(400, 160).rotateX(-Math.PI / 2), sand)
    floor.position.set(0, -9, -60)
    this.land.add(floor)
  }
  /** Footprints of light that lead to where you should be */
  private floorTrail() {
    const g = new Group(), m = lamp('#fff1d0', 2.2), dots: Mesh[] = []
    for (let i = 0; i < 12; i++) {
      const o = new Mesh(box(.34, .05, .34, .02), m)
      o.rotation.y = Math.PI / 4
      o.visible = false
      g.add(o)
      dots.push(o)
    }
    this.house.add(g)
    return { m, dots, show: 0 }
  }

  /** Where loose things were before this tick, for smooth drawing */
  step(game: HeavyStarch) {
    const m = game.machines[this.team]!
    for (const it of this.items.values()) {
      it.px = it.x
      it.py = it.y
    }
    for (const i of m.items) {
      const it = this.items.get(i.id)
      if (it) {
        it.x = i.x
        it.y = i.y
      } else {
        const o = thing(i.thing)
        o.scale.setScalar(i.thing === STARCH ? .85 : .78)
        this.house.add(o)
        this.items.set(i.id, { o, x: i.x, y: i.y, px: i.x, py: i.y, spin: 0, thing: i.thing })
      }
    }
    for (const [id, it] of this.items) if (!m.items.some(i => i.id === id)) {
      this.house.remove(it.o)
      this.items.delete(id)
    }
  }

  tell(n: News, game: HeavyStarch) {
    const mine = n.team === this.team, { puffs, side } = this, at = (x: number, y: number, z = 0): V => [side * (x - 8), y, z], giant = game.giant
    const cannon = at(STATIONS.cannon.x, DECKS[1] + 1.55, -1.2), boiler = at(STATIONS.boiler.x, 1.1, -.4)
    if (n.type === 'launch' && mine) {
      this.recoil = 1
      this.shake += .35
      this.bang = 1
      puffs.puff({ at: cannon, go: [0, .6, 4], spread: 2, count: 12, size: [.4, 1.5], life: [.5, 1.2], tone: '#d8cbb8', hot: TONES[n.kind ?? 0], glow: 3 })
    } else if (n.type === 'load' && mine) {
      this.recoil = .25
      puffs.puff({ at: cannon, go: [0, 0, 1.5], count: 4, size: [.15, .5], life: [.3, .5], tone: TONES[n.kind ?? 0], alpha: .6 })
    } else if (n.type === 'feed' && mine) {
      this.door.userData.open = 1
      puffs.puff({ at: boiler, go: [0, 1, 2.2], spread: 1.4, count: 12, size: [.15, .6], life: [.3, .7], tone: '#ff9a3a', hot: '#ffd060', glow: 4, lift: 3 })
    } else if (n.type === 'hit' && (mine || giant)) {
      this.shake += mine ? 1 : .5
      this.rollSpeed += (n.kind === 1 ? 2.2 : 1.5) * (n.x! > 8 ? -1 : 1)
      this.punch = mine ? 1 : .4
      if (mine && !this.calm) this.stage.flash(.28, TONES[n.kind ?? 0])
      if (mine) {
        const spot = at(n.x!, DECKS[n.deck!]! + 1.7, -2.6)
        puffs.puff({ at: spot, go: [0, 1, 6], spread: 4, count: 20, size: [.5, 2], life: [.5, 1.3], tone: '#8a7464', hot: TONES[n.kind ?? 0], glow: 4 })
        puffs.puff({ at: spot, go: [0, 2, 5], spread: 5, count: 14, size: [.12, .1], life: [.4, .9], tone: '#ffcf6a', hot: '#fff0b0', glow: 5, lift: -14, drag: .5, alpha: 1 })
      }
    } else if (['block', 'dodge', 'melt'].includes(n.type) && (mine || giant)) {
      this.shake += n.type === 'block' ? .5 : .2
      if (n.type === 'block') puffs.puff({ at: at(1, DECKS[2] + 2, -2), go: [3 * side, 0, 2], spread: 3, count: 12, size: [.1, .1], life: [.3, .7], tone: '#ffe08a', hot: '#fff', glow: 5, lift: -9, alpha: 1 })
    } else if (n.type === 'padjump' && mine) this.potato.thump(.7)
    else if (n.type === 'landed' && (mine || giant)) {
      this.shake += .8
      for (let i = 0; i < 3; i++) puffs.puff({ at: at(3 + i * 4, DECKS[i]! + 3.1, -1), count: 4, size: [.2, .7], life: [.5, 1], tone: '#c9a883', lift: -2, alpha: .5 })
    } else if (n.type === 'vent' && (mine || giant)) {
      for (const x of [3, 8, 13]) puffs.puff({ at: at(x, DECKS[2] + 2.9, -2.5), go: [0, 1, 2], spread: 2, count: 10, size: [.5, 2.4], life: [.6, 1.4], tone: '#ffffff', alpha: .5 })
    } else if (n.type === 'fixed' && mine) {
      this.scar(n.x!, n.deck!)
      puffs.puff({ at: at(n.x!, DECKS[n.deck!]! + .8, .2), go: [0, 1.5, 0], count: 8, size: [.15, .6], life: [.3, .7], tone: '#fff4d8', alpha: .7 })
    } else if ((n.type === 'boom' || n.type === 'blown') && mine) {
      this.shake += 1.1
      const spot = n.type === 'boom' ? at(n.x!, DECKS[n.deck!]! + .8) : boiler
      puffs.puff({ at: spot, go: [0, 2, 2], spread: 5, count: 26, size: [.5, 2.2], life: [.5, 1.3], tone: '#4a3a34', hot: '#ffb03a', glow: 5 })
      if (!this.calm) this.stage.flash(.3, '#ffb060')
    } else if (n.type === 'bite' && mine) {
      this.shake += .5
      puffs.puff({ at: at(8, DECKS[n.deck!]! + 2, -3), go: [0, 0, 5], spread: 4, count: 14, size: [.1, .1], life: [.3, .8], tone: '#ffd070', hot: '#fff', glow: 5, lift: -12, alpha: 1 })
    } else if (n.type === 'catch' && mine) {
      this.potato.thump(.5)
      puffs.puff({ at: at(game.pilots[this.team]!.body.x, game.pilots[this.team]!.body.y + 1.2, .6), count: 6, size: [.1, .5], life: [.2, .4], tone: '#fff', alpha: .7 })
    } else if (n.type === 'pass') {
      const a = at(WIDE, DECKS[1] + 1.6, .2)
      puffs.puff({ at: a, go: [mine ? 3 * side : -5 * side, 0, 0], spread: 1, count: 9, size: [.2, .8], life: [.3, .6], tone: '#bff0ff', alpha: .7 })
    } else if (n.type === 'phase') {
      for (const o of this.scars) this.house.remove(o)
      this.scars = []
    }
  }
  /** What a repair leaves behind: a plank and four nails */
  private scar(x: number, deck: number) {
    const g = new Group(), f = new Forge(), s = inks()
    f.add(g, s.cream, box(1.5, .3, .1, .03), { turn: [0, 0, .35] }).add(g, s.plank, box(1.5, .3, .1, .03), { at: [0, 0, .06], turn: [0, 0, -.45] })
    for (const [px, py] of [[-.6, -.2], [.6, .2], [-.55, .26], [.55, -.26]] as const) f.add(g, s.iron, ball(.05, 6), { at: [px, py, .14] })
    f.weld()
    g.position.set(this.side * (x - 8), DECKS[deck]! + 1.9, BACK + .3)
    this.house.add(g)
    this.scars.push(g)
    if (this.scars.length > 8) this.house.remove(this.scars.shift()!)
  }
  private wound(kind: string) {
    const g = new Group(), f = new Forge(), s = inks()
    if (kind === 'goo') {
      const m = new MeshStandardNodeMaterial({ roughness: .18 })
      m.colorNode = ink('#8a3ad8').mul(fbm(positionGeometry.mul(2) as never, 3).mul(.5).add(1)) as never
      m.emissiveNode = ink('#7a2ad0').mul(.25) as never
      for (const [x, y, z, r] of [[0, .08, 0, 1.1], [-.9, .06, -.4, .7], [.95, .06, .2, .75], [.3, .3, -.5, .55], [-.4, .25, -.9, .6], [.1, .05, .6, .6]] as const) f.add(g, m, ball(1, 18), { at: [x, y, z], size: [r, r * .34, r * .8] })
      for (const [x, y, r] of [[-.5, 1.9, .5], [.4, 2.3, .62], [.1, 1.4, .36]] as const) f.add(g, m, ball(1, 16), { at: [x, y, BACK + .25], size: [r, r * 1.15, .22] })
    } else {
      // A hole in the wall with daylight behind it
      const day = glow(kind === 'fire' ? '#ff8a3a' : '#ffe2a8', 1.5)
      f.add(g, day, rod(.5, .06, .5, 9), { at: [0, 1.9, BACK + .26], turn: [Math.PI / 2, .3, 0] })
      for (let i = 0; i < 9; i++) f.add(g, s.pole, box(.16, .62, .1, .02), { at: [Math.cos(i * .7) * .62, 1.9 + Math.sin(i * .7) * .62, BACK + .32], turn: [0, 0, i * .7 - 1.2] })
      if (kind === 'fire') {
        const ember = glow('#ff5a1a', 3, .6)
        for (let i = 0; i < 6; i++) f.add(g, i % 2 ? ember : s.dark, rock(4 + i, 1), { at: [(i - 2.5) * .36, .06, (i % 3) * .3 - .4], size: .2 })
      } else {
        f.add(g, s.copper, pipe([[-1.2, 2.5, -3.2], [-.3, 2.5, -3.2], [-.15, 2.2, -2.9]], .15, 10, 20)).add(g, s.copper, pipe([[.3, 2.15, -3], [.5, 2.5, -3.2], [1.3, 2.5, -3.2]], .15, 10, 20))
        const wet = new MeshStandardNodeMaterial({ color: '#6aa4b8', roughness: .05, transparent: true, opacity: .55 })
        f.add(g, wet, rod(1.2, .03, 1.15, 26), { at: [0, .02, 0], size: [1, 1, .6] })
      }
    }
    f.weld()
    return g
  }

  draw(ms: number, game: HeavyStarch, frame: InsideFrame) {
    this.paint(ms, game, frame)
    this.stage.render(ms)
  }
  paint(ms: number, game: HeavyStarch, { me, part, mood, beside = false }: InsideFrame) {
    const dt = Math.min(.05, ms / 1000), t = this.clock += dt, { side, team, puffs } = this, m = game.machines[team]!, c = game.core(team), p = game.pilots[team]!, giant = game.giant
    const X = (x: number) => side * (x - 8)

    // The machine moves, and everything in it with it.
    const walking = game.phase === 'raid' ? .6 : game.phase === 'duel' ? .35 : .1
    this.shake = Math.max(0, Math.min(1.6, this.shake) - dt * 2.4)
    this.punch = Math.max(0, this.punch - dt * 2.5)
    this.bang = Math.max(0, this.bang - dt * 5)
    this.rollSpeed += (-this.roll * 60 - this.rollSpeed * 6) * dt
    this.roll += this.rollSpeed * dt
    const quake = this.calm ? 0 : this.shake, jump = c.jump > 0 ? Math.sin(clamp((36 - c.jump + part) / 36, 0, 1) * Math.PI) : 0
    this.lift = damp(this.lift, jump, 20, dt)
    this.house.rotation.z = (this.calm ? 0 : this.roll * .018) + Math.sin(t * 1.9) * .002 * (1 + walking * 3)
    this.house.position.set(Math.sin(t * 71) * quake * .09, Math.sin(t * 83) * quake * .09 + Math.abs(Math.sin(t * 1.9)) * walking * .05, 0)
    this.land.position.y = -this.lift * 7
    this.land.position.x = Math.sin(t * .05) * 30

    // ------------------------------------------------------------ your potato
    const o = this.potato, speed = Math.abs(me.vx), stunned = me.stun > 0
    o.position.set(X(me.x), me.y, me.ladder ? -.62 : .12)
    this.facing = damp(this.facing, me.face * side, 16, dt)
    const busy = p.act !== '' && !me.ladder
    o.rotation.y = damp(o.rotation.y, me.ladder ? Math.PI : this.facing * (speed > 1 ? 1.25 : busy ? 1.1 : .72), 18, dt)
    o.rotation.z = damp(o.rotation.z, stunned && me.stun > 9 ? -side * me.face * 1.45 : 0, stunned ? 12 : 9, dt)
    if (stunned && !this.stun) o.thump(1)
    this.stun = me.stun
    o.pose = stunned ? 'fall' : me.ladder ? 'overhead' : p.hands !== null ? 'carry' : busy ? 'push' : 'free'
    if (me.ladder) o.position.x += Math.sin(me.y * 5) * .05
    const danger = game.threat(team)
    o.mood = mood ?? (stunned ? 'shock' : p.fuse > 0 && p.fuse < 100 ? 'scared' : m.damage.length > 2 ? 'scared' : danger && danger.wind === 0 ? 'shock' : busy ? 'angry' : 'brave')
    o.update(dt, { speed: me.ladder ? Math.abs(Math.sin(me.y * 4)) : speed * .42, grounded: me.ground || me.ladder, climb: me.vy })
    this.stars.visible = stunned
    this.stars.position.set(o.position.x - side * me.face * (me.stun > 9 ? -1.2 : 0), me.y + (me.stun > 9 ? 1.1 : 2.3), .2)
    this.stars.rotation.y = t * 7
    if (this.carried?.kind !== (p.hands ?? undefined)) {
      if (this.carried) o.grip.remove(this.carried.o)
      this.carried = p.hands === null ? undefined : { kind: p.hands, o: thing(p.hands) }
      if (this.carried) {
        this.carried.o.scale.setScalar(p.hands === STARCH ? 1.05 : .95)
        o.grip.add(this.carried.o)
      }
    }
    if (p.hands !== null && p.fuse > 0) this.fizz(new Vector3(0, .75, 0).applyMatrix4(o.grip.matrixWorld).sub(this.house.position), p.fuse, dt)

    // ------------------------------------------------------------ loose things
    for (const i of m.items) {
      const it = this.items.get(i.id)
      if (!it) continue
      const x = lerp(it.px, it.x, part), y = lerp(it.py, it.y, part)
      it.spin += dt * i.vx * 1.4 * side
      it.o.position.set(X(x), y + (it.thing === STARCH ? .95 : .55), .3)
      it.o.rotation.set(0, t * .6, i.still ? damp(it.o.rotation.z, 0, 8, dt) : -it.spin)
      if (i.fuse > 0) this.fizz(it.o.position.clone().add(new Vector3(0, .6, 0)), i.fuse, dt)
    }

    // ------------------------------------------------------------ stations
    const at = (id: StationId) => me.ground && Math.abs(me.y - DECKS[STATIONS[id].deck]!) < .3 && Math.abs(me.x - STATIONS[id].x) <= STATIONS[id].reach
    for (const id of Object.keys(STATIONS) as StationId[]) {
      const on = id === 'hatch' ? game.open || game.phase === 'stand' : game.usable(team, id)
      let level = on ? .5 : .02
      if (id.startsWith('rack')) level = on ? m.rack[Number(id[4]) as Shell] > 0 ? .05 : p.hands === null ? .75 : .3 : .02
      if (id === 'cannon') level = on ? p.hands !== null && p.hands !== 3 ? 1 : m.loaded.length && m.cool <= 0 ? .8 : .15 : .02
      if (id === 'boiler') level = on ? p.hands === 3 ? 1.2 : c.steam < 25 ? .5 + Math.sin(t * 8) * .3 : .2 : .02
      if (on && at(id)) level = 1.5 + Math.sin(t * 10) * .25
      this.lit[id] = damp(this.lit[id], level, 10, dt)
      this.strips[id].level.value = this.lit[id]
      const seal = this.seals.get(id)
      if (seal) seal.visible = giant && game.phase !== 'scene' && !game.working(team, id)
    }
    this.racks.forEach((r, i) => {
      const wait = m.rack[i as Shell], k = clamp(1 - wait / 40, 0, 1)
      r.visible = k > 0 && !(giant && !game.working(team, RACKS[i]!))
      r.scale.setScalar(Math.max(.01, k))
      r.rotation.y = t * .8 + i
      r.position.y = DECKS[1] + 1.22 + Math.sin(t * 2 + i) * .05
    })
    // Cannon
    const own = game.shots.find(s => s.from === team && s.wind > 0), wind = own ? 1 - own.wind / own.windFor : 0
    this.recoil = Math.max(0, this.recoil - dt * 3)
    this.gun.position.z = -1.9 + this.recoil ** 2 * 1.3 - wind * .35
    this.gun.rotation.x = damp(this.gun.rotation.x, (m.aim - 1) * -.13, 9, dt)
    this.gun.rotation.z = Math.sin(t * 60) * wind * .012
    const kind = m.loaded[0] ?? own?.kind
    if (kind !== undefined) this.gunGlow.tint.value.set(TONES[kind])
    this.gunGlow.level.value = damp(this.gunGlow.level.value, kind === undefined ? .05 : 1 + wind * 2 + Math.sin(t * 6) * .2, 10, dt)
    const show = m.loaded.join()
    if (show !== this.gunShown) {
      this.gunShown = show
      for (const g of this.gunShells) this.gun.remove(g)
      this.gunShells = m.loaded.map((k, i) => {
        const g = thing(k)
        g.scale.setScalar(k === STARCH ? .72 : .66)
        g.position.set(0, i ? 1.42 : 0, .55)
        g.rotation.x = Math.PI / 2 - .25
        this.gun.add(g)
        return g
      })
    }
    this.aims.forEach((a, i) => {
      a.level.value = damp(a.level.value, i === m.aim ? 1 + (at('cannon') ? Math.sin(t * 9) * .25 : 0) : .05, 16, dt)
    })
    this.arrow.position.y = damp(this.arrow.position.y, (m.aim - 1) * .5, 18, dt)
    // Boiler
    const heat = c.heat / 100, hot = c.heat >= 85
    this.belly.level.value = damp(this.belly.level.value, .18 + Math.min(1, c.burn / 300) * .55 + Math.max(0, heat - .6) * 1.6 + Math.sin(t * 13) * .05, 6, dt)
    this.fireLight.intensity = 10 + this.belly.level.value * 42 + Math.sin(t * 17) * 3
    this.tube.level.value = damp(this.tube.level.value, heat, 7, dt)
    this.door.userData.open = Math.max(0, (this.door.userData.open ?? 0) - dt * 1.6)
    this.door.rotation.y = damp(this.door.rotation.y, side * (p.hands === 3 || this.door.userData.open > 0 ? -2.1 : -.5), 9, dt)
    const turn = -((c.steam / 100) * 4.2 - 2.1) * 1
    this.needle.rotation.z = damp(this.needle.rotation.z, turn * side * 1, 7, dt) + Math.sin(t * 31) * (hot ? .02 : .003)
    if (hot && this.dice() < dt * 26) puffs.puff({ at: [X(STATIONS.boiler.x), 2.9, -1.8], go: [0, 3, 1], count: 2, size: [.2, .9], life: [.4, .9], tone: '#fff', alpha: .6 })
    // Levers
    const held = (act: string) => p.act === act ? 1 : 0
    this.lever.rotation.x = damp(this.lever.rotation.x, held('shield') ? 1.05 : -.35, 15, dt)
    this.cord.position.y = damp(this.cord.position.y, DECKS[2] + 2.9 - held('whistle') * .55, 14, dt)
    this.pedal.position.y = damp(this.pedal.position.y, c.jump > 24 ? .22 : .42 - (at('pad') ? .07 : 0), 22, dt)
    for (const q of this.pistons) q.position.y = damp(q.position.y, c.jump > 0 ? -.5 + jump * .9 : .2, 20, dt)
    for (const deck of [1, 2]) {
      const falling = me.through === deck
      this.trapOpen[deck] = falling ? 1 : Math.max(0, this.trapOpen[deck]! - dt * 2.4)
      this.traps[deck]!.rotation.z = damp(this.traps[deck]!.rotation.z, side * -1.7 * (this.trapOpen[deck]! > .4 ? 1 : 0), falling ? 30 : 11, dt)
    }
    const tiles = Math.ceil(c.hull / HULL * 6)
    this.tiles.forEach((l, i) => {
      l.level.value = damp(l.level.value, i < tiles ? tiles <= 2 ? .8 + Math.sin(t * 7) * .4 : .8 : .02, 8, dt)
      l.tint.value.set(tiles <= 2 ? '#ff6a3a' : '#ffd98a')
    })
    // Hatch and winch
    this.hatch.position.y = damp(this.hatch.position.y, DECKS[1] + (game.open ? 3.35 : 0), 4, dt)
    this.hatchGlow.level.value = damp(this.hatchGlow.level.value, game.open ? 1 + Math.sin(t * 5) * .3 : .02, 4, dt)
    this.chevrons.power.value = damp(this.chevrons.power.value, game.open && p.hands !== null && p.hands !== STARCH ? 1 : 0, 8, dt)
    this.chevrons.run.value = (this.chevrons.run.value + dt * 1.6) % 1
    this.crank.visible = game.phase === 'stand'
    if (held('winch')) this.crank.rotation.z -= dt * (game.cranking[0] && game.cranking[1] ? 7 : 1.6) * side
    // Parts
    for (const part of PARTS) if (!this.parts.has(part) && game.has(team, part)) this.bolt(part)
    this.beltRun.value = (this.beltRun.value + dt * 1.6) % 1

    // ------------------------------------------------------------ what is broken
    for (const d of m.damage) {
      let w = this.wounds.get(d.id)
      if (w && w.kind !== d.kind) {
        this.house.remove(w.o)
        w = undefined
      }
      if (!w) {
        w = { o: this.wound(d.kind), kind: d.kind, x: d.x, deck: d.deck, seen: 0 }
        w.o.position.set(X(d.x), DECKS[d.deck]!, 0)
        this.house.add(w.o)
        this.wounds.set(d.id, w)
      }
      w.seen += dt
      const k = Math.min(1, w.seen * 6) * (1 - d.fix / 40), y = DECKS[d.deck]!
      if (d.kind === 'goo') w.o.scale.set(k, k * (1 + Math.sin(t * 3 + d.id) * .06), 1)
      const rate = dt * k
      if (d.kind === 'fire') {
        if (this.dice() < rate * 34) puffs.puff({ at: [X(d.x) + this.dice(-.8, .8), y + .15, this.dice(-.7, .4)], go: [0, 2.4, 0], spread: .5, count: 1, size: [.55, .2], life: [.35, .8], tone: '#ff5a1a', hot: '#ffd24a', glow: 4, lift: 3, alpha: 1 })
        if (this.dice() < rate * 7) puffs.puff({ at: [X(d.x), y + 1.5, -.3], go: [0, 1.4, 0], spread: .4, count: 1, size: [.4, 1.5], life: [.9, 1.8], tone: '#4a4040', alpha: .55 })
      } else if (d.kind === 'leak') {
        if (this.dice() < rate * 46) puffs.puff({ at: [X(d.x), y + 2.1, -2.8], go: [side * 2.2, .2, 4], spread: 1, count: 1, size: [.14, .9], life: [.35, .8], tone: '#eaf8ff', lift: -1.5, alpha: .7 })
      } else if (this.dice() < rate * 3) puffs.puff({ at: [X(d.x) + this.dice(-.7, .7), y + .4, 0], count: 1, size: [.08, .2], life: [.3, .6], tone: '#c48aff', alpha: .9 })
    }
    for (const [id, w] of this.wounds) if (!m.damage.some(d => d.id === id)) {
      this.house.remove(w.o)
      this.wounds.delete(id)
    }

    // ------------------------------------------------------------ light
    for (const l of this.lanterns) {
      l.o.rotation.z = Math.sin(t * 2.1 + l.swing) * (.05 + walking * .08) + this.roll * .25
      if (l.light) l.light.intensity = (giant && game.phase === 'down' ? 3 : 15) + Math.sin(t * 9 + l.swing) * .7 - this.shake * 5 * Math.abs(Math.sin(t * 40))
    }
    this.portholes.level.value = .9 + this.bang * 1.4
    this.guide(game, me, dt)
    this.look(dt, me, giant, beside, game.phase === 'lesson' && !game.beat && !this.calm ? game.t : 999)
    puffs.update(dt, this.camera)
  }
  private fizz(at: Vector3, fuse: number, dt: number) {
    const near = fuse < 100
    if (this.dice() < dt * (near ? 60 : 22)) this.puffs.puff({ at: [at.x, at.y, at.z], go: [0, 1.4, 0], spread: near ? 2.4 : 1, count: 1, size: [.16, .05], life: [.15, .4], tone: near ? '#ff5a2a' : '#ffd27a', hot: '#fff6d0', glow: 5, alpha: 1, lift: -4 })
  }
  /** Lit floor tiles from your feet to the station you need, when you seem stuck */
  guide(game: HeavyStarch, me: Body, dt: number) {
    const goal = game.goal(this.team), p = game.pilots[this.team]!, wanted = goal && p.stuck > (game.phase === 'lesson' && game.beat < 1 ? 90 : 240), { trail } = this
    trail.show = damp(trail.show, wanted ? 1 : 0, 6, dt)
    trail.m.level.value = trail.show * (.7 + Math.sin(this.clock * 7) * .35)
    if (!goal || trail.show < .03) {
      for (const d of trail.dots) d.visible = false
      return
    }
    trail.m.tint.value.set(STATION_TONES[goal.station])
    // Along the floor, by the ladder when the station is on another deck
    const s = STATIONS[goal.station], here = me.y > DECKS[2] - .4 ? 2 : me.y > DECKS[1] - .4 ? 1 : 0, points: [number, number][] = [[me.x, DECKS[here]!]]
    if (here !== s.deck) points.push([LADDER, DECKS[here]!], [LADDER, DECKS[s.deck]!])
    points.push([s.x, DECKS[s.deck]!])
    let total = 0
    for (let i = 1; i < points.length; i++) total += Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1])
    trail.dots.forEach((dot, i) => {
      let far = ((i + this.clock * 1.5 % 1) / trail.dots.length) * total
      dot.visible = total > 1.2
      for (let j = 1; j < points.length; j++) {
        const [ax, ay] = points[j - 1]!, [bx, by] = points[j]!, long = Math.hypot(bx - ax, by - ay)
        if (far <= long || j === points.length - 1) {
          const k = long ? Math.min(1, far / long) : 1
          dot.position.set(this.side * (lerp(ax, bx, k) - 8), lerp(ay, by, k) + .05, ax === bx ? -.95 : .55)
          break
        }
        far -= long
      }
    })
  }
  /** `t`: how long practice is on. It starts far off, so you see whose machine you climb into. */
  private look(dt: number, me: Body, giant: boolean, beside: boolean, t: number) {
    const { camera, side } = this, aspect = camera.aspect, tan = Math.tan(camera.fov * Math.PI / 360)
    // Fit the height of three decks, or the width on a narrow screen
    this.room = damp(this.room, beside ? 1 : 0, 4, dt)
    const high = Math.max(13.9 + this.room, 20.2 / aspect), far = high / 2 / tan, wide = high * aspect
    // In the last fight the hatch sits right at the edge of the screen, so a shell flies out of it.
    this.edge = damp(this.edge, giant ? 1 : 0, 1.6, dt)
    const middle = lerp(lerp(7.2, Math.max(HATCH_X + .9 - wide / 2, 4.2), this.room), Math.max(HATCH_X - wide / 2, 4.2), this.edge) + (me.x - 8) * .035 * (1 - this.edge)
    camera.position.set(damp(camera.position.x, side * (middle - 8), 5, dt || 1), 5.05 + 3.1 + (me.y - 3.6) * .05, far * (1 + (1 - MathUtils.smootherstep(t, 10, 80)) * .55) - this.punch * (this.calm ? 0 : 1.1))
    camera.lookAt(camera.position.x, 4.95, 0)
    this.stage.look.focus = far - .5
  }
  /** Where a spot in the machine is on the screen, 0 to 1 */
  spot(x: number, y: number) {
    const v = new Vector3(this.side * (x - 8), y, .2).project(this.camera)
    return [v.x / 2 + .5, .5 - v.y / 2] as const
  }
  dispose() {
    this.air.dispose()
    this.potato.dispose()
    this.stage?.dispose()
    this.scene.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose()
    })
  }
}
