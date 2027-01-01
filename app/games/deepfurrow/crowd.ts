import { BufferAttribute, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshPhysicalNodeMaterial, SphereGeometry, TorusGeometry, type BufferGeometry, type Node } from 'three/webgpu'
import { attribute, cos, float, mix, normalGeometry, positionGeometry, sin, smoothstep, time, transformNormalToView, varying, vec2, vec3 } from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { fbm, ink, moved, noise } from '../spud/materials'
import { lump } from '../spud/potato'

type F = Node<'float'>
type V3 = Node<'vec3'>
type V4 = Node<'vec4'>

// One potato is a handful of shapes baked into one geometry. Each shape knows which part it is, and the shader moves the parts.
const BODY = 0, FOOT_L = 1, FOOT_R = 2, HAND_L = 3, HAND_R = 4, EYE_L = 5, EYE_R = 6, BAND = 7, SPEAR = 8, FOIL = 9, CAP = 10, SHROOM = 11, BOW = 12, SPROUT = 13, ARM_L = 14, ARM_R = 15
/** Which troop wears what */
const ONLY: Record<number, number[]> = { [SPEAR]: [0], [SPROUT]: [0], [FOIL]: [1], [CAP]: [1], [SHROOM]: [2], [BOW]: [3], [BAND]: [0, 1, 2, 3] }

function bake(parts: [geometry: BufferGeometry, part: number][]) {
  const list = parts.map(([g, part]) => {
    const own = g.index ? g.toNonIndexed() : g, n = own.attributes.position!.count
    own.deleteAttribute('uv')
    own.setAttribute('part', new BufferAttribute(new Float32Array(n).fill(part), 1))
    const mask = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) mask[i * 4 + k] = !ONLY[part] || ONLY[part]!.includes(k) ? 1 : 0
    own.setAttribute('wear', new BufferAttribute(mask, 4))
    return own
  })
  return mergeGeometries(list)!
}
function potato() {
  const at = (g: BufferGeometry, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => g.scale(sx, sy, sz).translate(x, y, z)
  const sprig = [-.5, 0, .5].map((a, i) => at(new SphereGeometry(.16, 8, 6), 0, 0, 0, .55, 1.7 - i % 2 * .1, .22).translate(0, .24, 0).rotateZ(a * 1.3).rotateY(i).translate(0, 2.3, 0))
  const crimp = new CylinderGeometry(.5, .56, .14, 21, 1).rotateX(Math.PI / 2)
  return bake([
    [lump({ seed: 2.3, detail: 30, eyes: 6 }).translate(0, 1.38, 0), BODY],
    [at(new RoundedBoxGeometry(.32, .3, .54, 2, .12), -.3, .16, .08), FOOT_L], [at(new RoundedBoxGeometry(.32, .3, .54, 2, .12), .3, .16, .08), FOOT_R],
    [at(new SphereGeometry(.17, 10, 8), -1, 1.1, .12), HAND_L], [at(new SphereGeometry(.17, 10, 8), 1, 1.1, .12), HAND_R],
    [new CapsuleGeometry(.075, .32, 3, 7).rotateZ(-.9).translate(-.83, 1.24, .08), ARM_L], [new CapsuleGeometry(.075, .32, 3, 7).rotateZ(.9).translate(.83, 1.24, .08), ARM_R],
    [at(new SphereGeometry(.21, 14, 10), -.24, 1.64, .52, 1, 1.16, .8), EYE_L], [at(new SphereGeometry(.21, 14, 10), .24, 1.64, .52, 1, 1.16, .8), EYE_R],
    [at(new TorusGeometry(.72, .1, 7, 22).rotateX(Math.PI / 2), 0, .98, 0, 1, 1, .96), BAND], [at(new ConeGeometry(.17, .55, 6).rotateX(1.9), .2, .95, -.85), BAND],
    [new CylinderGeometry(.045, .045, 1.9, 6).translate(1.02, 1.45, .2), SPEAR], [new ConeGeometry(.15, .42, 7).translate(1.02, 2.55, .2), SPEAR], ...sprig.map(g => [g, SPROUT] as [BufferGeometry, number]),
    [lump({ seed: 2.3, detail: 22, eyes: 0, size: [.84, .78, .77], lumps: .3 }).translate(0, 1.02, -.02), FOIL], [crimp.translate(-.75, 1.1, .85), CAP], [at(new SphereGeometry(.3, 10, 6), -.75, 1.1, .9, 1, 1, .25), CAP],
    [new CylinderGeometry(.07, .1, .35, 7).translate(.25, 2.4, 0), SHROOM], [at(new SphereGeometry(.3, 12, 6, 0, 6.3, 0, 1.6), .25, 2.5, 0, 1, .75, 1), SHROOM], [at(new SphereGeometry(.2, 10, 5, 0, 6.3, 0, 1.6), -.3, 2.25, .1), SHROOM],
    [new ConeGeometry(.2, .36, 6).rotateZ(Math.PI / 2).translate(-.17, 1.02, .78), BOW], [new ConeGeometry(.2, .36, 6).rotateZ(-Math.PI / 2).translate(.17, 1.02, .78), BOW], [at(new SphereGeometry(.09, 8, 6), 0, 1.02, .82), BOW]
  ])
}
/** A Colorado beetle: striped back, six legs, two feelers, no manners */
function beetle() {
  const leg = (x: number, z: number, part: number) => [new CapsuleGeometry(.06, .5, 3, 6).rotateZ(x * .8).translate(x * .85, .35, z), part] as [BufferGeometry, number]
  return bake([
    [new SphereGeometry(.95, 26, 18).scale(.95, .78, 1.15).translate(0, .95, -.1), BODY], [new SphereGeometry(.5, 16, 12).scale(1.05, .9, .8).translate(0, .85, 1), BAND],
    [new SphereGeometry(.17, 12, 9).translate(-.24, 1.15, 1.28), EYE_L], [new SphereGeometry(.17, 12, 9).translate(.24, 1.15, 1.28), EYE_R],
    leg(-1, .6, FOOT_L), leg(1, .6, FOOT_R), leg(-1, 0, FOOT_R), leg(1, 0, FOOT_L), leg(-1, -.6, FOOT_L), leg(1, -.6, FOOT_R),
    [new CapsuleGeometry(.035, .5, 3, 5).rotateX(.9).rotateY(-.4).translate(-.25, 1.45, 1.35), BAND], [new CapsuleGeometry(.035, .5, 3, 5).rotateX(.9).rotateY(.4).translate(.25, 1.45, 1.35), BAND]
  ])
}

export interface Extra {
  x: number; y: number; z: number
  /** Which way it looks; 0 is to the camera */
  yaw: number
  size: number
  /** Steps taken, in radians */
  phase: number
  /** 0 stands, 1 walks, 1.5 runs */
  move: number
  /** -1 afraid, 0 calm, 1 fights, 2 cheers */
  act: number
  squash?: number
  /** Falls over, in radians */
  tilt?: number
  kind: number
  /** 0 red, 1 gold */
  team: number
  hurt?: number
  seed: number
  px?: number; py?: number
}

const TONES = [['#b4472f', '#e33a28'], ['#e6b548', '#ffc81e']] as const
/** Hundreds of potatoes, each with its own face, in one draw. */
export class Crowd extends Mesh<InstancedBufferGeometry, MeshPhysicalNodeMaterial> {
  private data: InstancedBufferAttribute[]
  private n = 0
  constructor(readonly most: number, bugs = false) {
    const shape = bugs ? beetle() : potato(), g = new InstancedBufferGeometry()
    for (const [name, value] of Object.entries(shape.attributes)) g.setAttribute(name, value)
    const data = ['ia', 'ib', 'ic', 'id'].map((name) => {
      const it = new InstancedBufferAttribute(new Float32Array(most * 4), 4)
      it.setUsage(DynamicDrawUsage)
      g.setAttribute(name, it)
      return it
    })
    g.instanceCount = 0
    super(g, dress(bugs))
    this.data = data
    this.frustumCulled = false
    this.castShadow = this.receiveShadow = true
  }
  begin() {
    this.n = 0
  }
  put({ x, y, z, yaw, size, phase, move, act, squash = 0, tilt = 0, kind, team, hurt = 0, seed, px = x, py = y }: Extra) {
    if (this.n >= this.most) return
    const [a, b, c, d] = this.data, i = this.n++
    a!.setXYZW(i, x, y, z, yaw)
    b!.setXYZW(i, phase % 62.8318, move, act, squash)
    c!.setXYZW(i, team, kind, size, hurt)
    d!.setXYZW(i, x - px, y - py, tilt, seed)
  }
  end() {
    for (const it of this.data) it.needsUpdate = true
    this.geometry.instanceCount = this.n
    this.visible = this.n > 0
  }
}

function dress(bugs: boolean) {
  const a = attribute('ia', 'vec4') as unknown as V4, b = attribute('ib', 'vec4') as unknown as V4, c = attribute('ic', 'vec4') as unknown as V4, d = attribute('id', 'vec4') as unknown as V4
  const part = attribute('part', 'float') as unknown as F, wear = attribute('wear', 'vec4') as unknown as V4
  const is = (...ids: number[]) => ids.map(id => part.sub(id).abs().lessThan(.5)).reduce((x, y) => x.or(y) as never)
  const pick = (test: unknown, yes: unknown, no: unknown) => (test as { select: (a: unknown, b: unknown) => unknown }).select(yes, no) as F
  const phase = b.x, move = b.y, act = b.z, seed = d.w, kind = c.y, team = c.x
  const fight = act.sub(1).abs().oneMinus().max(0), cheer = act.sub(1).clamp(0, 1), fear = act.negate().clamp(0, 1)
  const side = pick(is(FOOT_R, HAND_R, ARM_R, EYE_R, SPEAR), 1, -1), step = phase.add(pick(is(FOOT_R, HAND_L, ARM_L, CAP), Math.PI, 0)), swing = sin(step) as unknown as F
  const p = positionGeometry as unknown as V3, wide = seed.mul(37.7).fract().sub(.5).mul(.2), tall = seed.mul(91.3).fract().sub(.5).mul(.24)
  // Feet step, hands swing, punch or wave, the rest bobs on top.
  const foot = is(FOOT_L, FOOT_R), hand = is(HAND_L, HAND_R, ARM_L, ARM_R, SPEAR, CAP), share = pick(is(ARM_L, ARM_R), .5, 1)
  const lift = (cos(step) as unknown as F).max(0).mul(move).mul(.34), stride = swing.mul(move).mul(bugs ? .3 : .42)
  const bob = (cos(phase) as unknown as F).abs().mul(move).mul(.13).add((sin(time.mul(2.4).add(seed.mul(40))) as unknown as F).mul(.018))
  const jab = (sin(phase.mul(2.2)) as unknown as F).max(0).pow(2).mul(fight).mul(pick(is(HAND_R, ARM_R, SPEAR), 1, .2))
  const wave = (sin(time.mul(9).add(seed.mul(60)).add(side)) as unknown as F).mul(.18)
  const footway = vec3(0, lift, stride), handway = vec3(
    pick(is(SPEAR, CAP), 0, side.mul(cheer.mul(-.15).add(fear.mul(-.35)))) as never,
    swing.abs().mul(move).mul(.1).add(cheer.mul(float(1.15).add(wave))).add(fear.mul(.95)).add(jab.mul(.25)).mul(share) as never,
    swing.mul(move).mul(-.3).add(jab.mul(1.05)).add(fear.mul(.35)).mul(share) as never)
  const squash = b.w, hop = cheer.mul((sin(time.mul(7).add(seed.mul(50))) as unknown as F).max(0)).mul(.5)
  let q = p as V3
  if (!bugs) q = q.mul(vec3(wide.add(1), tall.mul(pick(foot, 0, 1)).add(1), 1).mul(vec3(squash.mul(.5).add(1), squash.oneMinus(), squash.mul(.5).add(1)))) as never
  q = q.add(pick(foot, footway, pick(hand, handway.add(vec3(0, bob, 0)), vec3(0, bob, 0)))) as never
  // Lean forward when running, and roll a little from foot to foot.
  const lean = move.mul(.16).add(jab.mul(.12)), roll = swing.mul(move).mul(bugs ? .03 : .08), high = q.y
  q = vec3(q.x.sub(high.mul(roll)), high.add(q.x.mul(roll)).add(hop), q.z.add(pick(foot, 0, high.sub(.3).max(0).mul(lean)))) as never
  // Falling over: around the middle, all the way round if need be
  const ct = cos(d.z) as unknown as F, st = sin(d.z) as unknown as F, mid = q.y.sub(1.2)
  q = vec3(q.x.mul(ct).sub(mid.mul(st)), q.x.mul(st).add(mid.mul(ct)).add(1.2), q.z) as never
  const cs = cos(a.w) as unknown as F, sn = sin(a.w) as unknown as F
  const turn = (v: V3) => vec3(v.x.mul(cs).add(v.z.mul(sn)), v.y, v.z.mul(cs).sub(v.x.mul(sn))) as unknown as V3
  const on = bugs ? float(1) : mix(mix(wear.x, wear.y, kind.step(.5) as never), mix(wear.z, wear.w, kind.step(2.5) as never), kind.step(1.5) as never)
  const place = turn(q.mul(c.z).mul(on as never) as never).add(a.xyz) as unknown as V3
  const m = new MeshPhysicalNodeMaterial({ clearcoat: 1, clearcoatRoughness: .1 })
  m.positionNode = moved(place, place.sub(vec3(d.x, d.y, 0)) as never) as never

  // ---- colours and faces
  const vSeed = varying(seed) as unknown as F, vTeam = varying(team) as unknown as F, vKind = varying(kind) as unknown as F, vAct = varying(act) as unknown as F, vPart = varying(part) as unknown as F, hurt = varying(c.w) as unknown as F
  const has = (...ids: number[]) => ids.map(id => vPart.sub(id).abs().lessThan(.5)).reduce((x, y) => x.or(y) as never)
  const kindIs = (k: number) => vKind.sub(k).abs().lessThan(.5)
  const spot = p.mul(2.2).add(vSeed.mul(70)) as unknown as V3, blotch = fbm(spot, 3), fine = noise(p.mul(17) as never)
  const clan = mix(ink(TONES[0][1]), ink(TONES[1][1]), vTeam), own = mix(ink(TONES[0][0]), ink(TONES[1][0]), vTeam)
  let tint: V3, rough: F, shiny: F = float(0) as never, metal: F = float(0) as never
  const eyes = has(EYE_L, EYE_R), eyeAt = vec3(pick(has(EYE_R), .24, -.24) as never, bugs ? 1.15 : 1.64, bugs ? 1.28 : .52), out = p.sub(eyeAt).mul(vec3(1, .86, 1.2)).normalize()
  const gaze = vec2((sin(time.mul(.7).add(vSeed.mul(90))) as unknown as F).mul(.3), -.05), ring = out.xy.sub(gaze).length().add(pick(out.z.lessThan(0), 2, 0))
  const open = vAct.negate().clamp(0, 1), pupil = smoothstep(.62, .56, ring), iris = smoothstep(open.mul(-.15).add(.42), open.mul(-.15).add(.36), ring), spark = smoothstep(.2, .15, out.xy.sub(gaze).sub(vec2(.17, .24)).length())
  // They blink, and an angry lid cuts the eye at a slope.
  const beat = time.mul(.37).add(vSeed.mul(33)).fract(), shut = smoothstep(.03, 0, beat.sub(.5).abs()), mad = vAct.sub(1).abs().oneMinus().max(0), lid = smoothstep(-.03, .03, out.y.sub(mix(float(.72), float(-.6), shut)).add(mad.mul(pick(has(EYE_R), out.x.negate(), out.x).mul(.5).add(.38))))
  if (bugs) {
    const stripe = smoothstep(-.25, .25, (sin(p.x.mul(11.5)) as unknown as F)), shell = mix(ink('#2a1710'), ink('#f4c64a'), stripe)
    tint = pick(has(BODY), shell, pick(has(BAND), mix(ink('#d9722c'), ink('#2a1710'), smoothstep(.1, .2, noise(p.mul(5) as never))), ink('#2a1710'))) as never
    rough = float(.35) as never
    shiny = float(.8) as never
  } else {
    const dark = own.mul(.45), rot = mix(ink('#4f5a2a'), ink('#2b2430'), smoothstep(-.1, .35, blotch)), sweet = mix(ink('#d4653a'), ink('#9a3a4a'), smoothstep(0, .5, blotch))
    let peel = mix(own.mul(blotch.mul(.5).add(1.05)), dark, smoothstep(.12, .5, blotch.negate()).mul(.5)) as unknown as V3
    peel = pick(kindIs(2), mix(rot, own, .18), pick(kindIs(3), mix(sweet, own, .15), peel)) as never
    peel = peel.mul(fine.mul(.18).add(1)) as never
    // The mouth, and brows that meet when it fights
    const x = p.x.div(.25), bend = x.mul(x).sub(.45).mul(mix(mix(float(.1), float(-.09), mad), float(-.06), open)), gape = mad.mul(.085).add(vAct.sub(1).clamp(0, 1).mul(.14)).add(open.mul(.09)).add(.014)
    const d2 = p.y.sub(1.2).sub(bend).abs().sub(x.mul(x).oneMinus().max(0).sqrt().mul(gape)), front = smoothstep(.15, .3, p.z), mouth = smoothstep(.02, -.01, d2).mul(front).mul(smoothstep(1, .95, x.abs()))
    const brow = smoothstep(.02, -.01, p.x.abs().sub(.25).abs().sub(.17)).mul(smoothstep(.055, .035, p.y.sub(1.95).sub(p.x.abs().sub(.25).mul(mix(float(-.15), float(.75), mad))).sub(open.mul(.06)).abs())).mul(front)
    peel = mix(mix(peel, ink('#2a0a0c'), mouth), ink('#3a2014'), brow) as never
    const foil = has(FOIL, CAP)
    tint = pick(has(BODY), peel, pick(has(BAND), clan.mul(fine.mul(.15).add(1)), pick(foil, mix(ink('#c9d2dc'), clan, pick(has(CAP), .62, .06)), pick(has(SPEAR), ink('#d8b078'), pick(has(SPROUT), ink('#7fc43c'), pick(has(SHROOM), mix(ink('#c7a9d6'), ink('#f4ead8'), smoothstep(.1, .2, noise(p.mul(6) as never))), pick(has(BOW), clan, pick(has(FOOT_L, FOOT_R), clan.mul(.62), pick(has(HAND_L, HAND_R), ink('#ecd9b2'), peel))))))))) as never
    metal = pick(foil, .92, 0)
    rough = pick(foil, .28, .62)
  }
  tint = mix(tint, mix(mix(mix(ink('#fffaf0'), ink('#5a3a1c'), pupil), ink('#0b0605'), iris), pick(has(EYE_L), tint, tint), 0), pick(eyes, 1, 0)) as never
  const lidTone = bugs ? ink('#d9722c') : pick(kindIs(2), ink('#3c4022'), pick(kindIs(3), ink('#b4503a'), own.mul(.8)))
  tint = mix(tint, lidTone as never, lid.mul(pick(eyes, 1, 0))) as never
  m.colorNode = mix(tint, ink('#ffffff'), hurt.mul(.55)) as never
  m.roughnessNode = pick(eyes, .2, rough) as never
  m.metalnessNode = metal as never
  m.clearcoatNode = pick(eyes, 1, shiny) as never
  m.emissiveNode = vec3(pick(eyes, spark.mul(lid.oneMinus()).mul(1.2), 0) as never).add(tint.mul(hurt).mul(.6)) as never
  // Foil is crumpled, skin is smooth enough at this size.
  const dent = bugs ? vec3(0) : pick(has(FOIL, CAP), 1, .12).mul(vec3(noise(p.mul(5) as never), noise(p.mul(5).add(9) as never), 0) as never)
  m.normalNode = transformNormalToView(turn(normalGeometry as never) as never).normalize().add(dent).normalize() as never
  return m
}
export const clanTone = (team: number) => new Color(TONES[team]?.[1] ?? '#fff')
