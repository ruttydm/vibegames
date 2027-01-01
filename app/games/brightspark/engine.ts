import type { Option, Random } from './figures'
import { ORDER, type Draft, type Level, type Paper, type Question } from './question'
import { knowledge } from './knowledge'
import { memory } from './memory'
import { numbers } from './numbers'
import { patterns } from './patterns'
import { space } from './space'
import { words } from './words'

export const CANDIDATES = 12
/** Questions per test, two to four from every paper */
export const LENGTHS = [12, 18, 24]
export const MATCHES = 3
export const POINTS = [100, 150, 200] as const
const LEVELS: Record<number, Level[]> = { 2: [1, 2], 3: [1, 2, 3], 4: [1, 2, 2, 3] }
const SECONDS: Record<Paper, readonly [number, number, number]> = {
  patterns: [30, 40, 50], numbers: [30, 45, 50], space: [30, 45, 50], memory: [15, 20, 25], words: [25, 30, 35], knowledge: [15, 20, 20]
}
const WRITERS: Record<Paper, (random: Random, level: Level) => Draft> = { patterns, numbers, space, memory, words, knowledge }
/** How long the other moments last, in seconds */
export const PAUSES = { first: 5, intro: 8, reveal: 10 }

export function write(random: Random, paper: Paper, level: Level, used: Set<string>): Question {
  let draft = WRITERS[paper](random, level)
  for (let tries = 0; draft.key && used.has(draft.key) && tries < 30; tries++) draft = WRITERS[paper](random, level)
  if (draft.key) used.add(draft.key)
  return { ...draft, paper, level, seconds: SECONDS[paper][level - 1]! }
}

/** What an answer earns: the full points in the first moments, half of them at the last second. */
export function worth(level: Level, spent: number) {
  const late = Math.min(1, Math.max(0, (spent - 0.15) / 0.85))
  return Math.round(POINTS[level - 1]! * (1 - late / 2) / 5) * 5
}
/** A party IQ: 100 for an average evening, 15 for each step above or below it. */
export const iqOf = (score: number, full: number) => Math.min(160, Math.max(55, Math.round(100 + 15 * (score / full - 0.45) / 0.17)))

export type Phase = 'lobby' | 'intro' | 'study' | 'ask' | 'reveal' | 'final'
export interface Candidate {
  id: number
  name: string
  online: boolean
  score: number
  /** What the last question brought */
  gain: number
  /** Has answered */
  ready: boolean
  /** Right answers and questions for each paper, once the test is over */
  papers?: Partial<Record<Paper, [right: number, asked: number]>>
  iq?: number
}
export interface SparkView {
  code: string
  tv: boolean
  solo: boolean
  phase: Phase
  serial: number
  end: number
  duration: number
  paused: number | null
  /** Questions in this test */
  length: number
  /** The question on the table, from 0 */
  round: number
  people: Candidate[]
  paper?: Paper
  /** The question without its answer */
  question?: Pick<Question, 'ask' | 'figure' | 'options' | 'level' | 'paper'>
  /** After the time is up */
  result?: { answer: number; why: string; picks: Record<number, number>; struck: number[] }
  /** The most points without a match */
  full: number
}
export interface SparkMine { matches: number; pick?: number; struck: boolean }

interface Secret { matches: number; pick?: number; struck: boolean; spent: number; papers: Partial<Record<Paper, [number, number]>> }
const blank = (): Secret => ({ matches: MATCHES, struck: false, spent: 1, papers: {} })

/** One test. The server runs it, so that nobody can look up the answer in their browser. */
export class Exam {
  view: SparkView
  private questions: Question[] = []
  private secrets = new Map<number, Secret>()
  private used = new Set<string>()

  constructor(code: string, tv: boolean, solo: boolean, private random: Random = Math.random) {
    this.view = { code, tv, solo, phase: 'lobby', serial: 0, end: 0, duration: 0, paused: null, length: solo ? 12 : 18, round: -1, people: [], full: 0 }
  }

  person(id: number) {
    return this.view.people.find(person => person.id === id)
  }
  has(id: number) {
    return !!this.person(id)
  }
  mine(id: number): SparkMine | undefined {
    const secret = this.secrets.get(id)
    return secret && { matches: secret.matches, pick: secret.pick, struck: secret.struck }
  }
  add(name: string) {
    const { people, phase } = this.view
    if (people.length >= CANDIDATES) return 'full' as const
    let id = 0
    while (this.person(id)) id++
    let free = name
    for (let n = 2; people.some(person => person.name === free); n++) free = `${name} ${n}`
    // Whoever comes late starts level with the last in line.
    const score = phase === 'lobby' || phase === 'final' || !people.length ? 0 : Math.min(...people.map(person => person.score))
    people.push({ id, name: free, online: true, score, gain: 0, ready: false })
    this.secrets.set(id, blank())
    return id
  }
  remove(id: number) {
    this.view.people = this.view.people.filter(person => person.id !== id)
    this.secrets.delete(id)
  }
  online(id: number, on: boolean) {
    const person = this.person(id)
    if (person) person.online = on
  }
  leave(id: number) {
    // The result stays on the wall until the next test.
    if (this.view.phase === 'final') this.online(id, false)
    else this.remove(id)
  }

  private phase(phase: Phase, seconds: number, now: number) {
    const { view } = this
    Object.assign(view, { phase, serial: view.serial + 1, duration: seconds * 1000, end: seconds ? now + seconds * 1000 : 0, paused: null })
  }
  lobby(now: number) {
    const { view } = this
    view.people = view.people.filter(({ online }) => online)
    for (const person of view.people) Object.assign(person, { score: 0, gain: 0, ready: false, papers: undefined, iq: undefined })
    Object.assign(view, { round: -1, question: undefined, result: undefined, paper: undefined })
    this.phase('lobby', 0, now)
  }
  start(now: number) {
    const { view } = this
    if (view.phase !== 'lobby' || !view.people.length) return
    const levels = LEVELS[view.length / ORDER.length]!
    this.questions = ORDER.flatMap(paper => levels.map(level => write(this.random, paper, level, this.used)))
    this.secrets = new Map(view.people.map(({ id }) => [id, blank()]))
    view.full = this.questions.reduce((sum, { level }) => sum + POINTS[level - 1]!, 0)
    this.next(now)
  }

  private next(now: number) {
    const { view } = this, question = this.questions[view.round + 1]
    for (const person of view.people) Object.assign(person, { ready: false, gain: 0 })
    Object.assign(view, { question: undefined, result: undefined })
    if (!question) return this.finish(now)
    view.round++
    if (question.paper !== this.questions[view.round - 1]?.paper) {
      view.paper = question.paper
      return this.phase('intro', view.round ? PAUSES.intro : PAUSES.first, now)
    }
    this.show(now)
  }
  private show(now: number) {
    const { view } = this, question = this.questions[view.round]!, { ask, figure, options, level, paper, study } = question
    for (const secret of this.secrets.values()) Object.assign(secret, { pick: undefined, struck: false, spent: 1 })
    if (study && view.phase !== 'study') {
      view.question = { ask: study.ask, figure: study.figure, options: [], level, paper }
      return this.phase('study', study.seconds, now)
    }
    view.question = { ask, figure, options, level, paper }
    this.phase('ask', question.seconds, now)
  }

  answer(id: number, choice: unknown, strike: boolean, now: number) {
    const { view } = this, person = this.person(id), secret = this.secrets.get(id)
    if (view.phase !== 'ask' || view.paused !== null || !person || !secret || person.ready) return false
    if (!Number.isInteger(choice) || !view.question!.options[choice as number]) return false
    Object.assign(secret, { pick: choice, struck: strike && secret.matches > 0, spent: 1 - (view.end - now) / view.duration })
    if (secret.struck) secret.matches--
    person.ready = true
    return true
  }

  private reveal(now: number) {
    const { view } = this, { answer, why, level, paper, study } = this.questions[view.round]!
    const picks: Record<number, number> = {}, struck: number[] = []
    for (const person of view.people) {
      const secret = this.secrets.get(person.id)!, right = secret.pick === answer, tally = secret.papers[paper] ??= [0, 0]
      tally[1]++
      if (right) tally[0]++
      if (secret.pick !== undefined) picks[person.id] = secret.pick
      if (secret.struck) struck.push(person.id)
      const gain = right ? worth(level, secret.spent) * (secret.struck ? 2 : 1) : secret.struck ? -POINTS[level - 1]! / 2 : 0
      // Nobody falls below nothing.
      person.gain = Math.max(gain, -person.score)
      person.score += person.gain
    }
    if (study) view.question = { ...view.question!, figure: study.figure }
    view.result = { answer, why, picks, struck }
    // Alone you may take your time to see why.
    this.phase('reveal', view.solo ? 0 : PAUSES.reveal, now)
  }
  private finish(now: number) {
    const { view } = this
    for (const person of view.people) Object.assign(person, { papers: this.secrets.get(person.id)!.papers, iq: iqOf(person.score, view.full) })
    this.phase('final', 0, now)
  }

  pause(now: number, on: boolean) {
    const { view } = this
    if (!view.end || on === (view.paused !== null)) return
    if (on) view.paused = Math.max(0, view.end - now)
    else {
      view.end = now + view.paused!
      view.paused = null
    }
  }
  private waiting() {
    const { phase, people } = this.view
    return phase !== 'ask' || people.some(({ online, ready }) => online && !ready) || !people.some(({ ready }) => ready)
  }
  /** True when something changed. */
  tick(now: number) {
    const { view } = this
    if (!view.end || view.paused !== null || (now < view.end && this.waiting())) return false
    this.advance(now)
    return true
  }
  advance(now: number) {
    const { phase } = this.view
    if (phase === 'intro' || phase === 'study') this.show(now)
    else if (phase === 'ask') this.reveal(now)
    else if (phase === 'reveal') this.next(now)
  }

  command(id: number, leads: boolean, data: Record<string, unknown>, now: number) {
    const { view } = this
    if (leads) {
      if (data.start === true && view.phase === 'lobby') return this.start(now), true
      if (data.again === true && view.phase === 'final') return this.lobby(now), true
      if (LENGTHS.includes(data.length as number) && view.phase === 'lobby') {
        view.length = data.length as number
        return true
      }
      if (typeof data.pause === 'boolean') return this.pause(now, data.pause), true
      if (data.skip === true && view.paused === null && (view.phase === 'reveal' || view.phase === 'intro')) return this.advance(now), true
    }
    return this.answer(id, data.answer, data.strike === true, now)
  }
}

/** Best first. The same score is the same place. */
export const ranking = (people: readonly Candidate[]) => [...people].sort((a, b) => b.score - a.score || a.id - b.id)
/** The part of a normal crowd with a lower IQ, in percent */
export function brighterThan(iq: number) {
  const z = Math.abs(iq - 100) / 15, t = 1 / (1 + 0.2316419 * z)
  const tail = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return Math.min(99, Math.max(1, Math.round(100 * (iq < 100 ? tail : 1 - tail))))
}
export type { Option, Paper, Question }
