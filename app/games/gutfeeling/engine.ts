import { pick, shuffle, type Random } from './cast'
import { clock, eye } from './eye'
import { guess, hunch } from './facts'
import { COMPANY, secret, who } from './people'
import { closeness, comma, FORMATS, type Draft, type Format, type Input, type Picture, type Question, type Scale } from './question'
import { glimpse, gone, parade } from './scenes'
import { wrong } from './wrong'

export const SEATS = 12
export const LENGTHS = [10, 15, 20]
/** For whoever came closest, when there is somebody to beat */
export const CLOSEST = 30
/** Ten rounds: a bit of everything. The second ten starts again. */
const MIX: Format[] = ['glimpse', 'glimpse', 'parade', 'wrong', 'gone', 'eye', 'clock', 'guess', 'hunch', 'room']
const HALF: Format[] = ['glimpse', 'eye', 'guess', 'wrong', 'room']
export const PAUSES = { first: 7, again: 3.5, confess: 18, reveal: 11 }

const WRITERS: Record<Exclude<Format, 'room'>, (random: Random) => Draft> = { glimpse, parade, wrong: random => wrong(random), gone, eye, clock, guess, hunch }
export function write(random: Random, format: Format, used: Set<string>, names: string[] = []): Question {
  // Alone or as a pair there is no room to read.
  const its = format === 'room' && names.length < COMPANY ? 'guess' : format
  const make = () => its === 'room' ? random() < 0.5 ? secret(random) : who(random, names) : WRITERS[its](random)
  let draft = make()
  for (let tries = 0; draft.key && used.has(draft.key) && tries < 60; tries++) draft = make()
  if (draft.key) used.add(draft.key)
  return { worth: 100, ...draft, format: its }
}
/** The order of the rounds. It starts with a quick look, and nothing comes twice in a row. */
export function programme(random: Random, length: number): Format[] {
  const bag = [...Array.from({ length: Math.floor(length / 10) }, () => MIX).flat(), ...(length % 10 ? HALF : [])]
  for (;;) {
    const order = shuffle(random, bag)
    if (order[0] === 'glimpse' && order.every((format, i) => format !== order[i + 1])) return order
  }
}

export type Phase = 'lobby' | 'card' | 'look' | 'confess' | 'ask' | 'reveal' | 'final'
export interface Guest {
  id: number
  name: string
  online: boolean
  score: number
  gain: number
  ready: boolean
  /** What their gut is good at, at the end */
  award?: { title: string; line: string }
  /** Points out of 100 for each kind of round, at the end */
  sheet?: Partial<Record<Format, number>>
}
export interface Result {
  answer: number
  truth: string
  why?: string
  /** All right options: a vote can end level */
  right?: number[]
  scale?: Scale
  picks: Record<number, number>
  closest: number[]
  /** A word about the wildest guess */
  note?: { id: number; text: string }
  marks: number[]
  count?: boolean
}
export interface GutView {
  code: string
  tv: boolean
  solo: boolean
  phase: Phase
  serial: number
  end: number
  duration: number
  paused: number | null
  length: number
  round: number
  people: Guest[]
  format?: Format
  /** The first time this kind of round comes */
  fresh?: boolean
  worth: number
  /** What to do while looking, or the question */
  ask?: string
  picture?: Picture
  input?: Input
  /** How many answered the secret question */
  spoke?: number
  result?: Result
}
export interface GutMine { pick?: number }

const OVER = ['counted a few from another picture.', 'dreamed big.', 'rounded up. A lot.', 'guessed with both hands.', 'had a very full picture in mind.', 'did not hold back.']
const UNDER = ['blinked.', 'looked away for a second.', 'kept it modest.', 'rounded down. A lot.', 'missed a few. Or most.', 'guessed on an empty stomach.']
const LATE = ['enjoyed the silence.', 'went for a walk in between.', 'counted in dog years.'], EARLY = ['had a train to catch.', 'couldn’t wait.', 'counted like a hummingbird.']

interface Secret { pick?: number; yes?: boolean; marks: Partial<Record<Format, [sum: number, rounds: number]>> }
const blank = (): Secret => ({ marks: {} })

/** One game. The server runs it, so that the answers stay secret until the time is up. */
export class Guts {
  view: GutView
  private order: Format[] = []
  private question?: Question
  private secrets = new Map<number, Secret>()
  private used = new Set<string>()
  private seen = new Set<Format>()
  /** The wildest guess of the evening */
  private wildest?: { id: number; off: number; line: string }

  constructor(code: string, tv: boolean, solo: boolean, private random: Random = Math.random) {
    this.view = { code, tv, solo, phase: 'lobby', serial: 0, end: 0, duration: 0, paused: null, length: solo ? 10 : 15, round: -1, people: [], worth: 100 }
  }

  person(id: number) {
    return this.view.people.find(person => person.id === id)
  }
  has(id: number) {
    return !!this.person(id)
  }
  mine(id: number): GutMine | undefined {
    const secret = this.secrets.get(id)
    return secret && { pick: secret.pick }
  }
  add(name: string) {
    const { people, phase } = this.view
    if (people.length >= SEATS) return 'full' as const
    let id = 0
    while (this.person(id) || this.view.result?.picks[id] !== undefined) id++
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
    // The result stays on the wall until the next game.
    if (this.view.phase === 'final') this.online(id, false)
    else this.remove(id)
  }

  private phase(phase: Phase, seconds: number, now: number) {
    const { view } = this
    Object.assign(view, { phase, serial: view.serial + 1, duration: seconds * 1000, end: seconds ? now + seconds * 1000 : 0, paused: null })
    for (const person of view.people) person.ready = false
  }
  private clear() {
    Object.assign(this.view, { ask: undefined, picture: undefined, input: undefined, result: undefined, spoke: undefined })
  }
  lobby(now: number) {
    const { view } = this
    view.people = view.people.filter(({ online }) => online)
    for (const person of view.people) Object.assign(person, { score: 0, gain: 0, award: undefined, sheet: undefined })
    this.clear()
    Object.assign(view, { round: -1, format: undefined, worth: 100 })
    this.phase('lobby', 0, now)
  }
  start(now: number) {
    const { view } = this
    if (view.phase !== 'lobby' || !view.people.length) return
    this.order = programme(this.random, view.length)
    this.secrets = new Map(view.people.map(({ id }) => [id, blank()]))
    this.seen.clear()
    this.wildest = undefined
    this.next(now)
  }

  private next(now: number) {
    const { view } = this, format = this.order[view.round + 1]
    for (const person of view.people) person.gain = 0
    this.clear()
    if (!format) return this.finish(now)
    view.round++
    // Written now, because some rounds are about who is here.
    const question = this.question = write(this.random, format, this.used, view.people.filter(({ online }) => online).map(({ name }) => name))
    if (view.round === view.length - 1) question.worth *= 2
    Object.assign(view, { format: question.format, fresh: !this.seen.has(question.format), worth: question.worth })
    this.seen.add(question.format)
    for (const secret of this.secrets.values()) Object.assign(secret, { pick: undefined, yes: undefined })
    this.phase('card', view.fresh ? PAUSES.first : PAUSES.again, now)
  }
  private show(now: number) {
    const { view } = this, { look, confess, ask, picture, input, seconds } = this.question!
    if (view.phase === 'card' && look) {
      Object.assign(view, { ask: look.hint, picture: look.picture })
      return this.phase('look', look.seconds, now)
    }
    if (view.phase === 'card' && confess) {
      Object.assign(view, { ask: confess, input: { t: 'choice', options: ['Yes', 'No'] } })
      return this.phase('confess', PAUSES.confess, now)
    }
    if (confess) {
      const spoken = [...this.secrets.values()].filter(({ yes }) => yes !== undefined), yes = spoken.filter(({ yes }) => yes).length
      Object.assign(this.question!, { answer: yes, truth: `${yes} of the ${spoken.length}`, ask: `${confess} How many of the ${spoken.length} said yes?` })
      view.spoke = spoken.length
      // Nobody dared. Then there is nothing to guess.
      if (!spoken.length) return this.next(now)
    }
    Object.assign(view, { ask: confess ? this.question!.ask : ask, picture, input })
    this.phase('ask', seconds, now)
  }

  answer(id: number, data: Record<string, unknown>, now: number) {
    const { view } = this, person = this.person(id), secret = this.secrets.get(id), { input, phase } = view
    if (view.paused !== null || !person || !secret || person.ready || !input) return false
    const value = data.answer, whole = Number.isInteger(value) ? value as number : -1
    if (phase === 'confess') {
      if (whole !== 0 && whole !== 1) return false
      secret.yes = whole === 0
    } else if (phase !== 'ask') return false
    else if (input.t === 'stop') {
      // The screen measures, because the message takes a moment. The server only checks that it is possible.
      const passed = (now - view.end + view.duration) / 1000
      const told = typeof value === 'number' && Number.isFinite(value) ? value : passed
      secret.pick = Math.round(Math.min(passed, Math.max(passed - 0.7, told, 0)) * 100) / 100
    } else if (input.t === 'slide') {
      if (typeof value !== 'number' || !(value >= 0 && value <= 100)) return false
      secret.pick = Math.round(value * 10) / 10
    } else {
      if (whole < 0 || (input.t === 'choice' ? !input.options[whole] : whole > 999999999999)) return false
      secret.pick = whole
    }
    return person.ready = true
  }

  /** A vote has no right answer until everybody has voted. */
  private vote(options: string[]) {
    const votes = options.map((_, i) => [...this.secrets.values()].filter(({ pick }) => pick === i).length), most = Math.max(...votes)
    const right = most > 1 ? votes.flatMap((n, i) => n === most ? i : []) : [], names = right.map(i => options[i]!)
    return { right, truth: right.length ? `${names.join(' and ')}, with ${most} votes${right.length > 1 ? ' each' : ''}` : 'Nobody agreed', why: right.length ? 'The room has spoken.' : 'Everybody pointed somewhere else. No points for anyone.' }
  }
  private reveal(now: number) {
    const { view } = this, question = this.question!, { answer, format, scale, worth, input, after } = question
    const voted = format === 'room' && input.t === 'choice' ? this.vote(input.options) : undefined
    const right = voted?.right ?? (input.t === 'choice' ? [answer] : undefined), picks: Record<number, number> = {}
    const close = new Map<number, number>()
    for (const { id } of view.people) {
      const pick = this.secrets.get(id)!.pick
      if (pick === undefined) continue
      picks[id] = pick
      close.set(id, right ? Number(right.includes(pick)) : closeness(pick, answer, scale!))
    }
    const off = (id: number) => 'ratio' in scale! ? Math.abs(Math.log(Math.max(picks[id]!, 0.5) / answer)) : Math.abs(picks[id]! - answer)
    const ids = [...close.keys()], least = right || ids.length < 2 ? undefined : Math.min(...ids.map(off))
    const closest = least === undefined || ids.every(id => off(id) === least) ? [] : ids.filter(id => off(id) === least)
    for (const person of view.people) {
      const part = close.get(person.id) ?? 0, tally = this.secrets.get(person.id)!.marks[format] ??= [0, 0]
      tally[0] += part
      tally[1]++
      // Only exactly right is worth everything.
      person.gain = part === 1 ? worth : Math.min(worth * 0.95, Math.round(part * worth / 5) * 5)
      if (closest.includes(person.id)) person.gain += CLOSEST * worth / 100
      person.score += person.gain
    }
    let note: Result['note']
    const worst = !right && ids.length ? ids.reduce((a, b) => off(b) > off(a) ? b : a) : undefined
    if (worst !== undefined && close.get(worst)! < 0.25) {
      const more = picks[worst]! > answer
      note = { id: worst, text: pick(this.random, format === 'clock' ? more ? LATE : EARLY : more ? OVER : UNDER) }
      // A guess of nothing is as wild as half a sheep.
      const wild = Math.abs(Math.log(Math.max(picks[worst]!, 0.5) / Math.max(answer, 0.5)))
      if (input.t === 'number' && wild > (this.wildest?.off ?? 0.7)) this.wildest = { id: worst, off: wild, line: `Said ${comma(picks[worst]!)}. It was ${input.unit ? question.truth : answer}.` }
    }
    if (after) view.picture = after.picture
    view.result = { answer, truth: voted?.truth ?? question.truth, why: voted?.why ?? question.why, right, scale, picks, closest, note, marks: after?.marks ?? [], count: after?.count }
    // Alone you may take your time.
    this.phase('reveal', view.solo ? 0 : PAUSES.reveal, now)
  }

  private finish(now: number) {
    const { view } = this, taken = new Set<Format>()
    const average = (id: number, format: Format) => {
      const [sum, rounds] = this.secrets.get(id)?.marks[format] ?? [0, 0]
      return rounds ? sum / rounds : 0
    }
    const all = Object.keys(FORMATS) as Format[], played = all.filter(format => this.seen.has(format))
    for (const person of ranking(view.people)) {
      person.sheet = Object.fromEntries(played.map(format => [format, Math.round(average(person.id, format) * 100)]))
      const edge = (format: Format) => average(person.id, format) - view.people.reduce((sum, { id }) => sum + average(id, format), 0) / view.people.length
      const good = played.filter(format => average(person.id, format) > 0), free = good.filter(format => !taken.has(format))
      const best = (free.length ? free : good).sort((a, b) => edge(b) - edge(a) || average(person.id, b) - average(person.id, a))[0]
      if (this.wildest?.id === person.id && !view.solo) person.award = { title: 'Wildest guess', line: this.wildest.line }
      else if (best) {
        taken.add(best)
        person.award = { title: FORMATS[best].award, line: `Best at ${FORMATS[best].gut}.` }
      } else person.award = { title: 'Was also here', line: 'And that counts too.' }
    }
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
    return (phase !== 'ask' && phase !== 'confess') || people.some(({ online, ready }) => online && !ready) || !people.some(({ ready }) => ready)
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
    if (phase === 'card' || phase === 'look' || phase === 'confess') this.show(now)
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
      if (data.skip === true && view.paused === null && (view.phase === 'reveal' || view.phase === 'card')) return this.advance(now), true
    }
    return this.answer(id, data, now)
  }
}

/** Best first. The same score is the same place. */
export const ranking = (people: readonly Guest[]) => [...people].sort((a, b) => b.score - a.score || a.id - b.id)
/** How often your gut was right, out of 100: the points against all there was, without the extra for being closest. */
export const trust = (sheet: Guest['sheet']) => {
  const marks = Object.values(sheet ?? {})
  return marks.length ? Math.round(marks.reduce((sum, mark) => sum + mark, 0) / marks.length) : 0
}
