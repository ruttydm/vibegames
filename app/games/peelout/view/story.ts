import { MathUtils, Vector3 } from 'three/webgpu'
import { FPS } from '../keys'
import { ROOMS } from '../rooms'
import { SCENES, type Shot } from '../scenes'
import type { World } from '../engine'
import type { Eye } from './camera'
import { GARDEN, SEATS } from './garden'
import type { PeelView } from './view'

const { clamp, lerp, smootherstep } = MathUtils
/** Which shot is on, how far along it is, and who speaks the line */
export function shotOf(w: World) {
  const all = SCENES[w.phase === 'end' ? 'ending' : w.scene], end = all.at(-1)!
  // The results come over the last picture of the story
  if (w.phase === 'end') return { shot: end, n: all.length - 1, t: end.long, k: 1, last: true }
  if (w.phase !== 'scene') return undefined
  let t = w.pt / FPS
  for (const [n, shot] of all.entries()) {
    if (t < shot.long || n === all.length - 1) return { shot, n, t, k: clamp(t / shot.long, 0, 1), last: n === all.length - 1 }
    t -= shot.long
  }
  return undefined
}
/** The seat of whoever won the last sticker, and of the speaker: 0, 1, or -1 for the others */
export function speaker(w: World, shot: Shot, swap: boolean) {
  const won = w.scene === 'boss' ? w.hero : w.won.findLast(who => who >= 0) ?? 0, role = (team: number) => (swap ? 1 - team : team)
  const seat = shot.who === 'win' ? Math.max(0, won) : shot.who === 'lose' ? 1 - Math.max(0, won) : shot.who === 'V' ? role(0) : shot.who === 'L' ? role(1) : -1
  return { seat, line: typeof shot.say === 'string' ? shot.say : shot.say[role(seat) as 0 | 1] ?? shot.say[0], winner: won }
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
/** Where the two stand in front of the lens, per act: room around them and something nice behind */
const MARKS = [[-9.4, 4.4, .34], [-20.2, -.6, 0], [-26.3, .5, 0], [-3, .2, 0], [-22.5, .2, 0], [4.6, 4.4, 0]] as const
/** Shots in which they stand there */
const POSED = new Set(['bitter', 'shadow', 'gloat', 'sulk', 'thaw', 'warm', 'edge', 'shake', 'pin', 'butter', 'push', 'heave', 'clap', 'together'])
/** Camera and acting of every shot. `a` is who speaks or matters, `b` the other. */
export function stageShot(view: PeelView, w: World, swap: boolean): { eye: Eye; roll: number } | undefined {
  const now = shotOf(w)
  if (!now) return undefined
  const { shot, t, k } = now, { seat } = speaker(w, shot, swap), [one, two] = view.heroes, a = view.heroes[Math.max(0, seat) as 0 | 1], b = a === one ? two : one
  const ease = smootherstep(k, 0, 1), eye: Eye = { at: v(0, 6, 20), to: v(0, 2, 0), lens: 32 }, posed = POSED.has(shot.id), [mx, mz, my] = MARKS[w.act]!, mid = posed ? v(mx, my, mz) : one.position.clone().add(two.position).multiplyScalar(.5), says = Math.max(0, Math.sin(t * 17)) * (t < shot.long - .5 ? .8 : 0)
  const set = (at: Vector3, to: Vector3, lens: number) => Object.assign(eye, { at, to, lens }), cook = view.cook
  let roll = 0
  /** The hob has a wooden edge in front of it */
  const lift = w.act === 5 ? .9 : 0
  for (const o of view.heroes) o.part = { mood: 'brave' }
  cook.acting = undefined
  view.props = {}
  const V = one.role === 0 ? one : two, L = V === one ? two : one, n = (o: typeof a) => (o === one ? 0 : 1) as 0 | 1, seat3 = (i: 0 | 1, way: number): [number, number, number, number] => [GARDEN.x + SEATS[i][0], SEATS[i][1], SEATS[i][2], way], out = (x: number, y: number, z: number) => v(x, y, z).add(GARDEN)
  if (seat >= 0) a.part = { mood: 'smug', talk: says }
  /** On the speaker, with the friend at the edge of the picture */
  const close = (o: typeof a, high = 1.05, aim = .78, far = 3.9) => {
    const way = o === one ? 1 : -1, at = mid.clone().add(v(-way * .95, 0, 0))
    set(at.clone().add(v(way * (.9 - ease * .4), high + lift, far - ease * .3)), at.clone().add(v(way * .42, aim, 0)), 32)
  }
  const pair = (far = 5.6, high = 1.3, lens = 32, turn = 0) => set(mid.clone().add(v(Math.sin(turn) * far, high + lift, Math.cos(turn) * far)), mid.clone().add(v(0, .7, 0)), lens)
  switch (shot.id) {
    case 'kitchen':
      set(v(lerp(26, 14, ease), lerp(15, 10, ease), lerp(25, 22, ease)), v(lerp(-6, -1, ease), lerp(7, 8, ease), -14), 42)
      cook.acting = { temper: 'calm', look: [0, 0, -4], lean: .25, right: [1, 2.4, -6], left: [-4, .4, -7], grip: 'soft', tool: 'none' }
      break
    case 'weeping':
      set(v(lerp(7, 4, ease), 12.5, lerp(9, 4, ease)), v(0, 13.2, -18), 36)
      cook.acting = { temper: 'weep', look: [0, 2, -5], lean: .3, left: [-2.4, 11, -12], right: [2.6, 5, -9], tool: 'none', talk: 0 }
      break
    case 'bitter':
      pair(5.2 - ease * .7, .9, 32, -.2 + ease * .25)
      one.part = { mood: swap ? 'happy' : 'smug', pose: swap ? 'salute' : 'free', gaze: [.8, 0] }
      two.part = { mood: swap ? 'smug' : 'happy', pose: swap ? 'free' : 'salute', gaze: [-.8, 0] }
      break
    case 'doors': {
      const x = lerp(-8, 27, ease)
      set(v(x - 7, 6.4 - ease, 13 - ease * 4), v(x + 3, 3, -2), 44)
      roll = Math.sin(k * Math.PI) * .05
      for (const o of view.heroes) o.part = { mood: 'shock' }
      break
    }
    case 'shadow':
      set(mid.clone().add(v(-1.2, .5, 4.6)), mid.clone().add(v(.4, 2.2 + ease * 2, -3)), 48)
      cook.acting = { temper: 'rage', look: [mid.x, 1, mid.z], lean: .8, right: [mid.x + 3.5, lerp(15, 11, ease), -6], tool: 'masher', grip: 'fist' }
      for (const o of view.heroes) o.part = { mood: 'scared', gaze: [0, 1] }
      break
    case 'gloat':
      close(a, 1.2, 1.3, 4.6)
      a.part = { mood: 'smug', talk: says, pose: 'overhead' }
      view.props.gold = n(a)
      b.part = { mood: 'angry' }
      break
    case 'sulk': case 'thaw':
      close(a)
      a.part = { mood: shot.id === 'thaw' ? 'sad' : 'angry', talk: says }
      break
    case 'warm':
      close(a, 1)
      a.part = { mood: 'happy', talk: says, gaze: [-.8, .1] }
      break
    case 'over':
      set(mid.clone().add(v(lerp(-5, -3, ease), lerp(8, 5.4, ease), lerp(10, 7.6, ease))), mid.clone().add(v(lerp(6, 2.5, ease), 0, -1.5)), 40)
      a.part = { mood: 'shock', talk: says }
      break
    case 'edge': case 'shake': case 'pin': case 'butter': case 'push': case 'heave':
      pair(5.4 - ease * .6, 1.2, 32, shot.id === 'edge' ? .35 : -.3)
      a.part = { mood: shot.id === 'push' || shot.id === 'butter' ? 'angry' : 'smug', talk: says, gaze: [a === one ? .8 : -.8, .1] }
      b.part = { mood: shot.id === 'pin' ? 'angry' : 'brave', gaze: [a === one ? -.8 : .8, .1] }
      break
    case 'cook':
      set(v(cook.position.x + lerp(5, 3.4, ease), lerp(9, 11, ease), 5), v(cook.position.x, 13.5, -18), 40)
      cook.acting = { temper: w.scene === 'boss' ? 'rage' : 'weep', look: [0, 3, -4], talk: says, lean: .2, right: w.scene === 'boss' ? [5, 15, -10] : [2.5, 9, -12], tool: w.scene === 'boss' ? 'masher' : 'whisk', grip: 'fist' }
      break
    case 'clap':
      set(mid.clone().add(w.act === 3 ? v(-1.5, 2.6, 7) : v(0, 1.2, 8)), mid.clone().add(v(0, 3.4 - ease * 2.6, 0)), 46)
      roll = k > .5 && !view.options.calm ? Math.sin(t * 40) * .02 * (1 - k) : 0
      for (const o of view.heroes) o.part = { mood: 'scared', gaze: [0, 1] }
      break
    case 'hat':
      set(v(cook.position.x + 2, 10, 1), v(cook.position.x, 14.4, -18), 34)
      cook.acting = { temper: 'weep', bald: true, talk: says, look: [0, 8, 0], left: [cook.position.x - 2.9, 17.4, -16.4], right: [cook.position.x + 2.9, 17.4, -16.4], grip: 'flat', tool: 'none' }
      break
    case 'together':
      set(mid.clone().add(v(-.6 + ease, .5, 6)), mid.clone().add(v(-1.2, 3.1, -4)), 52)
      cook.acting = { temper: 'rage', look: [mid.x, 1, mid.z], lean: .5, right: [6, 14, -9], tool: 'masher', grip: 'fist' }
      for (const o of view.heroes) o.part = { mood: 'brave', gaze: [0, .5] }
      a.part = { mood: 'angry', talk: says }
      break
    case 'leaves': case 'crown': case 'last': {
      view.props.garden = true
      const gives = shot.id === 'crown' ? smootherstep(t, .4, 1.7) : shot.id === 'last' ? 1 : 0
      V.part = { mood: shot.id === 'leaves' ? 'happy' : 'smug', at: seat3(0, shot.id === 'leaves' ? .12 : .75), gaze: shot.id === 'leaves' ? [0, .5] : [.5, 0], pose: gives ? 'free' : 'overhead' }
      L.part = { mood: shot.id === 'crown' ? t < 1.6 ? 'shock' : 'happy' : 'happy', at: seat3(1, shot.id === 'leaves' ? -.12 : -.75), gaze: shot.id === 'leaves' ? [0, .3] : [-.5, 0], pose: shot.id === 'last' ? 'overhead' : 'free' }
      a.part!.talk = says
      view.props.gold = shot.id === 'leaves' ? n(V) : shot.id === 'last' ? n(L) : out(lerp(-.55, .5, gives), 3.15 + Math.sin(gives * Math.PI) * .35, .7)
      if (shot.id === 'leaves') set(out(lerp(7.5, 3.4, ease), lerp(4.4, 2.9, ease), lerp(11, 7.2, ease)), out(lerp(-1, 0, ease), 2.2, 0), 36)
      else if (shot.id === 'crown') set(out(-.9 + ease * .5, 2.9, 5.4), out(.1, 2.45, 0), 32)
      else set(out(lerp(.5, -3, ease), lerp(2.6, 4.2, ease), lerp(5, 12, ease)), out(lerp(0, .8, ease), lerp(2.3, 3.2, ease), 0), 34)
      break
    }
    case 'ruin':
      set(v(cook.position.x + lerp(3.4, 2.2, ease), 12.4, lerp(4, 1, ease)), v(cook.position.x, 13.6, -18), 36)
      cook.acting = { temper: 'weep', bald: true, pudding: true, talk: says, lean: .18, look: [cook.position.x, 4, 0], left: [cook.position.x - 2.6, 12.6, -12.6], right: [cook.position.x + 2.6, 12.6, -12.6], tool: 'none' }
      break
    case 'critic':
      set(v(lerp(1.5, .8, ease), 10.9, lerp(11.5, 9.6, ease)), v(-.2, 10.5, -4), 42)
      view.props.critic = t
      cook.acting = { temper: 'shock', bald: true, pudding: true, look: [-1, 10, 2], lean: .1, tool: 'none' }
      break
    case 'saved':
      set(v(cook.position.x - 2, lerp(9, 11, ease), lerp(3, 6, ease)), v(cook.position.x, 14, -18), 42)
      cook.acting = { temper: 'joy', bald: true, pudding: true, talk: says, look: [cook.position.x, 15 + Math.sin(t * 6), 4], left: [cook.position.x - 7, 19 + Math.sin(t * 9) * 1.2, -13], right: [cook.position.x + 7, 19 + Math.sin(t * 9 + 1) * 1.2, -13], grip: 'flat', tool: 'whisk' }
      break
    default:
      pair(5.5)
  }
  const floor = ROOMS[w.act]!.id === 'colander' ? 9.3 : 0
  if (floor) {
    const r = Math.hypot(eye.at.x, eye.at.z)
    if (r > floor) {
      eye.at.x *= floor / r
      eye.at.z *= floor / r
    }
  }
  if (posed) for (const [o, way] of [[one, 1], [two, -1]] as const) o.part = { ...o.part, at: [mx - way * .95, my, mz, way * (shot.id === 'clap' || shot.id === 'shadow' ? .15 : .5)] }
  return { eye, roll }
}
