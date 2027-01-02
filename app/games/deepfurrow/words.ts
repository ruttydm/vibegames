import type { Furrow, News } from './engine'
import { ROUND, RATE, TRUCE } from './rules'
import { aftermath, JINGLE, LESSON, OBJECTIVES, RESULTS, SCENES, SHOUTS, TITLES, type Shout, type Voice } from './script'
import { Theatre } from './theatre'

/** Everything the shared picture says, as plain values for the page. */
export interface Show {
  mode: Furrow['stage']['mode']
  act: number
  /** Changes with every shot, so the words fade in again */
  key: string
  caption?: { who: Voice; line: string }
  /** Said out loud when `key` changes, by whoever the caption names or else the storyteller */
  say?: string
  title?: string
  objective?: string
  result?: string
  lesson?: { text: string; done: [boolean, boolean]; beat: number }
  /** Both meters, 0 to 1, or nothing when there is no race */
  race?: [number, number]
  /** Rounds won */
  wins?: [number, number]
  /** Act 3 and 5: what both defend or dig away, 0 to 1 */
  shared?: { icon: string; left: number; danger: boolean }
  /** Seconds left in the round */
  left?: number
  clock?: number
  paused: boolean
  /** The soil closes over the picture for a moment: a new act, or new soil for a round */
  wipe: boolean
}
export type Step = keyof typeof OBJECTIVES
export function aim(f: Furrow): [tv: string, laptop: string] | undefined {
  const { act, mode } = f.stage
  if (mode !== 'play' || !act) return
  return OBJECTIVES[(act === 5 ? f.step5 : `act${act}`) as Step] as [string, string]
}
export function show(f: Furrow): Show {
  const { stage, clans: [a, b] } = f, { mode, act } = stage, over = stage.length - stage.t, base = { mode, act, paused: f.paused, wipe: (mode === 'result' || (mode === 'play' && act === 0)) && stage.length > 0 && over < .6 * RATE || (mode === 'scene' && !!stage.scene?.startsWith('act') && stage.t < 8) || (mode === 'play' && stage.round > 1 && act < 3 && stage.t < 8) }
  if (mode === 'scene') {
    const shot = Theatre.shot(f)!, { who, line } = SCENES[shot.scene][shot.n]!, first = shot.n === 0 && shot.scene !== 'prologue' && shot.scene.startsWith('act')
    return { ...base, key: `${shot.scene}${shot.n}`, caption: { who, line }, say: line, title: first ? TITLES[act] : undefined }
  }
  if (mode === 'result') {
    const t = stage.t / RATE, { result, talks } = aftermath(act, f.won), n = talks.findLastIndex(({ from }) => t >= from), said = talks[n]
    return {
      ...base, key: `result${act}${stage.round}${n}`, wins: act === 1 || act === 2 ? [a.wins, b.wins] : undefined,
      result, caption: said && { who: said.who, line: said.line }, say: said?.line ?? result
    }
  }
  if (mode === 'end') return { ...base, key: 'end', result: RESULTS.end, say: RESULTS.end }
  const left = stage.length ? Math.max(0, Math.ceil((stage.length - stage.t) / RATE)) : undefined, timed = act > 0 && act < 5 ? { left, clock: Math.max(0, 1 - stage.t / (act === 3 ? TRUCE : ROUND)) } : {}
  if (act === 0) {
    const beat = Math.min(a.lesson, b.lesson), now = LESSON[Math.min(3, beat)]!, text = beat > 3 ? now.done : now.tv
    return { ...base, key: `lesson${beat}`, say: text, lesson: { text, done: [a.lesson > beat || beat > 3, b.lesson > beat || beat > 3], beat } }
  }
  return {
    ...base, ...timed, key: `play${act}${stage.round}${f.step5}${f.zone}`, objective: aim(f)?.[0], say: aim(f)?.[0],
    race: act === 1 || act === 2 || act === 4 ? [a.meter / 100, b.meter / 100] : undefined, wins: act === 1 || act === 2 ? [a.wins, b.wins] : undefined,
    shared: act === 3 ? { icon: 'mdi:waves', left: f.gates.reduce((sum, { hp }) => sum + Math.max(0, hp), 0) / (f.gates.length * 140), danger: !!f.lights }
      : act === 5 && f.step5 !== 'join' && f.machine ? { icon: 'mdi:tractor', left: f.step5 === 'boulder' ? 0 : Math.max(0, Math.min(1, (f.machine.support - f.firm) / (1 - f.firm))), danger: f.machine.radiator > f.tick } : undefined
  }
}

/** Seconds before the same shout may come back. What decides a round always gets through. */
const REST: Partial<Record<Shout, number>> = { sprout: 14, burst: 9, heroUp: 12, lead: 9, beetles: 10, knot: 5, crossing: 9, honk: 9, clear: 5, grabbed: 0, fooled: 0, stomp: 3, ambush: 4, headlights: 0, radiator: 0, stalled: 0, refill: 16 }
const LOUD: Shout[] = ['fooled', 'stomp', 'ambush', 'headlights', 'grabbed', 'green', 'flood', 'stalled', 'radiator', 'joined', 'boulder', 'sinking', 'cracked', 'swayed', 'refill']
/** Picks what the TV shouts: one thing at a time, at most eight words with what else is on. */
export class Crier {
  private said = new Map<string, number>()
  private until = 0
  private weight = 0
  private turns = new Map<Shout, number>()
  /** `who` says `line`; the screen shows `text`. */
  cry(item: News, now: number): { text: string; who: Voice; line: string; team: number; x: number; loud: boolean } | undefined {
    const type = (item.type === 'geyser' ? 'flood' : item.type === 'heave' ? 'cracked' : item.type) as Shout, lines: string[] | undefined = SHOUTS[type]
    if (!lines || (item.type === 'flood') || (item.type === 'heroDown')) return
    const loud = LOUD.includes(type), rest = REST[type] ?? 4
    if (now - (this.said.get(type) ?? -1e9) < rest * 1000 || (now < this.until && !(loud && !this.weight))) return
    this.said.set(type, now)
    this.until = now + 1500
    this.weight = loud ? 1 : 0
    const n = this.turns.get(type) ?? 0, text = lines[n % lines.length]!
    this.turns.set(type, n + 1)
    return { text, ...(type === 'honk' ? { who: 'thresher', line: JINGLE[n % JINGLE.length]! } : { who: 'narrator', line: text }), team: item.team, x: item.x, loud }
  }
}
