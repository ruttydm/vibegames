import { MathUtils, Vector3 } from 'three/webgpu'
import { FPS } from '../keys'
import { ROOMS } from '../rooms'
import { SCENES, type Shot } from '../scenes'
import type { World } from '../engine'
import type { Eye } from './camera'
import type { PeelView } from './view'

const { clamp, lerp, smootherstep } = MathUtils
/** Which shot is on, how far along it is, and who speaks the line */
export function shotOf(w: World) {
  if (w.phase !== 'scene') return undefined
  let t = w.pt / FPS
  const all = SCENES[w.scene]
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
/** Camera and acting of every shot. `a` is who speaks or matters, `b` the other. */
export function stageShot(view: PeelView, w: World, swap: boolean): { eye: Eye; roll: number } | undefined {
  const now = shotOf(w)
  if (!now) return undefined
  const { shot, t, k } = now, { seat } = speaker(w, shot, swap), [one, two] = view.heroes, a = view.heroes[Math.max(0, seat) as 0 | 1], b = a === one ? two : one
  const ease = smootherstep(k, 0, 1), eye: Eye = { at: v(0, 6, 20), to: v(0, 2, 0), lens: 32 }, mid = one.position.clone().add(two.position).multiplyScalar(.5), says = Math.max(0, Math.sin(t * 17)) * (t < shot.long - .5 ? .8 : 0)
  const set = (at: Vector3, to: Vector3, lens: number) => Object.assign(eye, { at, to, lens }), cook = view.cook
  let roll = 0
  for (const o of view.heroes) o.part = { mood: 'brave' }
  cook.acting = undefined
  if (seat >= 0) a.part = { mood: 'smug', talk: says }
  const close = (o: typeof a, side = 1, far = 3.4, high = 1.05, lens = 30) => set(o.position.clone().add(v(Math.sin(o.rotation.y + side * .5) * far, high, Math.cos(o.rotation.y + side * .5) * far)).add(v(0, 0, -k * .25)), o.position.clone().add(v(0, .72, 0)), lens)
  const pair = (far = 5.6, high = 1.3, lens = 32, turn = 0) => set(mid.clone().add(v(Math.sin(turn) * far, high, Math.cos(turn) * far)), mid.clone().add(v(0, .7, 0)), lens)
  switch (shot.id) {
    case 'kitchen':
      set(v(lerp(26, 14, ease), lerp(15, 10, ease), lerp(25, 22, ease)), v(lerp(-6, -1, ease), lerp(7, 8, ease), -14), 42)
      cook.acting = { temper: 'calm', look: [0, 0, -4], lean: .25, right: [1, 2.4, -6], left: [-4, .4, -7], grip: 'soft', tool: 'none' }
      break
    case 'weeping':
      set(v(lerp(4, 2.2, ease), 14.5, lerp(3, -1.6, ease)), v(0, 15.6, -19), 30)
      cook.acting = { temper: 'weep', look: [0, 2, -5], lean: .3, left: [-2.4, 11, -12], right: [2.6, 5, -9], tool: 'none', talk: 0 }
      break
    case 'bitter':
      pair(4.8 - ease * .7, .8, 32, -.2 + ease * .25)
      one.part = { mood: swap ? 'happy' : 'smug', pose: swap ? 'salute' : 'free', gaze: [swap ? -.6 : .8, 0] }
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
      close(a, .7)
      a.part = { mood: 'smug', talk: says, pose: t < 1 ? 'cheer' : 'free' }
      b.part = { mood: 'angry' }
      break
    case 'sulk': case 'thaw':
      close(a, -.7)
      a.part = { mood: shot.id === 'thaw' ? 'sad' : 'angry', talk: says }
      break
    case 'warm':
      close(a, .5, 3.1)
      a.part = { mood: 'happy', talk: says, gaze: [-.8, .1] }
      break
    case 'over':
      set(mid.clone().add(v(lerp(-5, -3, ease), lerp(8, 5.4, ease), lerp(10, 7.6, ease))), mid.clone().add(v(lerp(6, 2.5, ease), 0, -1.5)), 40)
      a.part = { mood: 'shock', talk: says }
      break
    case 'edge': case 'shake': case 'pin': case 'butter': case 'push': case 'heave':
      pair(5.4 - ease * .6, 1.2, 32, shot.id === 'edge' ? .35 : -.3)
      a.part = { mood: shot.id === 'push' || shot.id === 'butter' ? 'angry' : 'smug', talk: says, gaze: [a.position.x < b.position.x ? .8 : -.8, .1] }
      b.part = { mood: shot.id === 'pin' ? 'angry' : 'brave', gaze: [a.position.x < b.position.x ? -.8 : .8, .1] }
      break
    case 'cook':
      set(v(cook.position.x + lerp(5, 3.4, ease), lerp(9, 11, ease), 5), v(cook.position.x, 13.5, -18), 40)
      cook.acting = { temper: w.scene === 'boss' ? 'rage' : 'weep', look: [0, 3, -4], talk: says, lean: .2, right: w.scene === 'boss' ? [5, 15, -10] : [2.5, 9, -12], tool: w.scene === 'boss' ? 'masher' : 'whisk', grip: 'fist' }
      break
    case 'clap':
      set(mid.clone().add(v(0, 1.2, 8)), mid.clone().add(v(0, 3.4 - ease * 2.6, 0)), 46)
      roll = k > .5 ? Math.sin(t * 40) * .02 * (1 - k) : 0
      for (const o of view.heroes) o.part = { mood: 'scared', gaze: [0, 1] }
      break
    case 'hat':
      set(v(cook.position.x + 2, 10, 1), v(cook.position.x, 14.4, -18), 34)
      cook.acting = { temper: 'weep', bald: true, talk: says, look: [0, 8, 0], left: [cook.position.x - 3, 15, -15], right: [cook.position.x + 3, 15, -15], tool: 'none' }
      break
    case 'together':
      set(mid.clone().add(v(-1.5 + ease, .5, 5)), mid.clone().add(v(0, 1.8, -4)), 46)
      cook.acting = { temper: 'rage', look: [mid.x, 1, mid.z], lean: .5, right: [6, 14, -9], tool: 'masher', grip: 'fist' }
      for (const o of view.heroes) o.part = { mood: 'brave', gaze: [0, .5] }
      a.part = { mood: 'angry', talk: says }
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
  return { eye, roll }
}
