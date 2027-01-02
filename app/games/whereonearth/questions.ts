import inks from '../../../server/assets/whereonearth/inks.json'
import { pick, shuffle, type Random } from '../gutfeeling/cast'
import { CITIES, type City } from './cities'
import { COUNTRIES, COUNTRY, MISTAKES, NO_CAPITAL, NO_FLAG, SAME_NAME, TWINS, UNSETTLED, type Country, type Part } from './countries'
import type { Area, Input, Kind, Picture, Place, Told } from './kinds'
import { NAMES, type Help } from './mind'
import { apart, around, byNumber, capitalAt, km, middle, neighbours, number, spot, steps, touch, VIEWS, way } from './places'

/** Puts a flag or a plan away on the server, under a name that says nothing. */
export type Hide = (what: `flag:${string}` | `plan:${string}`) => string
/** Everything one player needs, and what is right for them */
export interface Sheet { input: Input; /** Which of their options is right */ answer: number; /** What the options are, when the screen must not know yet */ words?: string[] }
export interface Question {
  kind: Kind
  /** The country that it is about */
  iso: string
  part: Part
  fame: number
  ask: string
  picture?: Picture
  seconds: number
  fact: string
  truth?: string
  sheet: (help: Help) => Sheet
  /** How good an answer is, or nothing when it isn't one */
  judge: (sheet: Sheet, data: Answer) => Pick<Told, 'part' | 'said' | 'at' | 'shape' | 'path'> & { off?: number } | undefined
  /** What a computer player says */
  play: (sheet: Sheet, right: boolean) => Answer
  /** The picture with the answer in it */
  after?: () => Picture
}
export interface Answer { pick?: unknown; at?: unknown; shape?: unknown; path?: unknown }
export interface Maker { random: Random; area: Area; hide: Hide; /** About how good the players are, for a question that is the same for all: -2 to 2 */ level: number }

const INKS = inks as Record<string, string[]>
export const twins = (a: string, b: string) => TWINS.some(pair => pair.includes(a) && pair.includes(b))
const within = (area: Area) => COUNTRIES.filter(({ part }) => area === 'world' || part === area)
const citiesOf = (area: Area) => CITIES.filter(({ iso }) => area === 'world' || COUNTRY[iso]!.part === area)
const whole = (value: unknown, below: number): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) < below
const place = (at: unknown): Place | undefined => Array.isArray(at) && at.length === 2 && at.every(x => typeof x === 'number' && Number.isFinite(x)) && Math.abs(at[1]) <= 90
  ? [Math.round(((at[0] + 540) % 360 + 360) % 360 * 100 - 18000) / 100, Math.round(at[1] * 100) / 100]
  : undefined

/** Can we ask this kind of question about this country, without a second answer that somebody could defend? */
export function fits(kind: Kind, { iso, fame }: Country): boolean {
  const its = spot(iso)
  switch (kind) {
    case 'lit': case 'find': case 'post': return true
    case 'shape': return !UNSETTLED.has(iso) && its.size > 0.4 && !['KI', 'TV', 'MH', 'MV', 'FM', 'PW', 'SC', 'NR', 'TO'].includes(iso)
    case 'pieces': case 'flags': return !NO_FLAG.has(iso)
    case 'capital': case 'drop': return !NO_CAPITAL.has(iso) && !!its.capital && (kind === 'drop' ? its.size > 0.5 : !SAME_NAME.has(iso))
    case 'missing': return !UNSETTLED.has(iso) && neighbours(iso).length > 1 && its.size > 0.5
    case 'bigger': return !UNSETTLED.has(iso) && its.area! > 25000 && smaller({ iso, fame }, 'world').length > 1
    case 'plan': return CITIES.some(city => city.iso === iso)
    case 'route': return ends().has(iso)
  }
}
/** Clearly smaller, and not too small to show next to it */
const smaller = ({ iso, fame }: Pick<Country, 'iso' | 'fame'>, area: Area, [from, to]: [number, number] = [1.35, 1e6]) => within(area).filter((other) => {
  const times = spot(iso).area! / spot(other.iso).area!
  return other.iso !== iso && !UNSETTLED.has(other.iso) && spot(other.iso).area! > 25000 && other.fame <= Math.max(3, fame) && times >= from && times <= to
})
const known = new Map<string, [string, string][]>()
/** Two countries a good trip apart, and the shortest way is the same whichever borders you count */
export function trips(area: Area, between: [number, number]) {
  const key = [area, ...between].join(), old = known.get(key)
  if (old) return old
  const list = within(area).filter(({ iso, fame }) => fame < 4 && neighbours(iso).length > 0 && spot(iso).size > 2), out: [string, string][] = []
  for (const { iso } of list) {
    const sure = steps(iso), any = steps(iso, false)
    for (const other of list) {
      const far = sure.get(other.iso)
      if (far && far - 1 >= between[0] && far - 1 <= between[1] && any.get(other.iso) === far) out.push([iso, other.iso])
    }
  }
  known.set(key, out)
  return out
}
let goals: Set<string> | undefined
/** Where a trip over land can end */
const ends = () => goals ??= new Set(trips('world', [1, 6]).map(([, to]) => to))

/** Names to choose from. The more somebody knows, the more of them, and the closer together they lie. */
function others(target: Country, help: Help, { random, area }: Maker, skip: (country: Country) => boolean, like?: (country: Country) => number) {
  const count = NAMES[help] - 1, pool = within(area).filter(country => country.iso !== target.iso && !skip(country))
  const close = like ?? ((country: Country) => apart(country.iso, target.iso))
  const easy = pool.filter(({ fame }) => fame <= Math.max(3, target.fame)), sorted = (list: Country[]) => [...list].sort((a, b) => close(a) - close(b))
  const from = help === 0 ? shuffle(random, easy).sort((a, b) => Number(a.part === target.part) - Number(b.part === target.part))
    : help === 1 ? shuffle(random, sorted(easy.filter(({ part }) => part === target.part)).slice(0, 16))
      : help === 2 ? shuffle(random, sorted(pool).slice(0, 12)) : shuffle(random, sorted(pool).slice(0, 9))
  const list = from.slice(0, count)
  for (const country of shuffle(random, pool)) if (list.length < count && !list.includes(country)) list.push(country)
  return list
}
/** One right name among others */
function choice(random: Random, right: string, wrong: string[]): Sheet {
  const options = shuffle(random, [right, ...wrong])
  return { input: { t: 'choice', options }, answer: options.indexOf(right) }
}
const judgeChoice: Question['judge'] = ({ input, answer, words }, { pick }) => {
  if (input.t !== 'choice' || !whole(pick, input.options.length) || input.out?.includes(pick)) return
  return { part: Number(pick === answer), said: (words ?? input.options)[pick] }
}
const playChoice = (random: Random): Question['play'] => ({ input, answer }, right) => ({
  pick: right || input.t !== 'choice' ? answer : pick(random, input.options.map((_, i) => i).filter(i => i !== answer && !input.out?.includes(i)))
})
/** A point somewhere near this one */
const beside = (random: Random, [lon, lat]: Place, by: number): Place => [lon + (random() - 0.5) * by * 2, Math.max(-60, Math.min(80, lat + (random() - 0.5) * by))]

function tap(target: Country, maker: Maker, help: Help, at: Place): Extract<Input, { t: 'tap' }> {
  const { random, area } = maker
  return { t: 'tap', box: help === 0 ? around(target.iso, at, 13, random) : help === 1 ? around(target.iso, at, 26, random) : help === 2 || area !== 'world' ? VIEWS[target.part] : undefined }
}

/** How close is next door? */
export const nextDoor = (a: string, b: string) => touch(a, b) || apart(a, b) < 700
function find(target: Country, maker: Maker, kind: 'find' | 'post'): Question {
  const { random } = maker, { iso, name, part, fame, fact } = target, right = number(iso)
  return {
    kind, iso, part, fame, fact, ask: `Where is ${the(name)}?`, seconds: 28, picture: { t: 'map' },
    sheet: help => ({ input: tap(target, maker, help, middle(iso)), answer: right }),
    judge(_, { at, shape }) {
      const point = place(at), said = whole(shape, 195) ? byNumber(shape) : undefined
      if (!point || !said) return
      return { part: said.iso === iso ? 1 : nextDoor(said.iso, iso) ? 0.4 : 0, said: said.name, at: point, shape: shape as number }
    },
    play(_, yes) {
      const near = COUNTRIES.filter(country => country.iso !== iso && country.part === part).sort((a, b) => apart(a.iso, iso) - apart(b.iso, iso)).slice(0, 9)
      const said = yes ? iso : pick(random, near).iso
      return { at: beside(random, middle(said), spot(said).size * 0.12), shape: number(said) }
    }
  }
}
/** Some names want an article in a sentence. */
export const the = (name: string) => /^(Bahamas|Central|Comoros|DR |Dominican|Gambia|Maldives|Marshall|Netherlands|Philippines|Solomon|United)/.test(name) ? `the ${name}` : name

export function write(kind: Kind, target: Country, maker: Maker): Question {
  const { random, hide } = maker, { iso, name, part, fame, fact } = target, shape = number(iso)
  const base = { kind, iso, part, fame, fact, seconds: 22, judge: judgeChoice, play: playChoice(random) }
  const names = (skip: (country: Country) => boolean = () => false, like?: (country: Country) => number) => (help: Help) => choice(random, name, others(target, help, maker, skip, like).map(({ name }) => name))
  switch (kind) {
    case 'lit': return { ...base, ask: 'What is this country called?', picture: { t: 'map', lit: [shape], box: around(iso, middle(iso), 22, () => 0.5) }, sheet: names() }
    case 'find': case 'post': return find(target, maker, kind)
    case 'shape': return { ...base, ask: 'Which country has this form?', seconds: 26, picture: { t: 'shape', shape, way: random() < 0.5 ? 'turn' : 'draw', from: pick(random, [-150, -120, -90, 90, 120, 150]) }, sheet: names() }
    case 'pieces': {
      const looks = INKS[iso]!, like = ({ iso: other }: Country) => 1 - looks.filter(ink => INKS[other]!.includes(ink)).length / new Set([...looks, ...INKS[other]!]).size + random() * 0.15
      return {
        ...base, ask: 'Whose flag is this?', seconds: 26, picture: { t: 'flag', src: hide(`flag:${iso}`), order: shuffle(random, Array.from({ length: 12 }, (_, i) => i)), inks: looks },
        sheet: names(country => twins(iso, country.iso) || NO_FLAG.has(country.iso), like)
      }
    }
    case 'flags': {
      const looks = INKS[iso]!, like = ({ iso: other }: Country) => 1 - looks.filter(ink => INKS[other]!.includes(ink)).length / new Set([...looks, ...INKS[other]!]).size + random() * 0.15
      return {
        ...base, ask: `Which is the flag of ${the(name)}?`, picture: { t: 'map', lit: [shape], box: around(iso, middle(iso), 30, () => 0.5) },
        sheet(help) {
          // No two flags that are the same but for a shade, and no two that we would have to describe with the same words.
          const wrong: Country[] = []
          for (const country of others(target, 3, maker, other => twins(iso, other.iso) || NO_FLAG.has(other.iso), help > 1 ? like : () => random())) {
            if (wrong.every(other => !twins(other.iso, country.iso)) && wrong.length < [2, 3, 5, 5][help]!) wrong.push(country)
          }
          const list = shuffle(random, [target, ...wrong])
          return { input: { t: 'choice', options: list.map((_, i) => `Flag ${i + 1}`), flags: list.map(({ iso }) => ({ src: hide(`flag:${iso}`), inks: INKS[iso]! })) }, answer: list.indexOf(target), words: list.map(({ name }) => name) }
        }
      }
    }
    case 'capital': {
      const mistakes = MISTAKES[iso] ?? []
      return {
        ...base, ask: `What is the capital of ${the(name)}?`, truth: target.capital, picture: { t: 'map', lit: [shape], box: around(iso, middle(iso), 14, () => 0.5) },
        sheet(help) {
          const far = others(target, help, maker, country => !country.capital || SAME_NAME.has(country.iso) || NO_CAPITAL.has(country.iso)).map(({ capital }) => capital)
          const traps = help === 0 ? [] : shuffle(random, mistakes).slice(0, help === 1 ? 1 : 2)
          return choice(random, target.capital, [...traps, ...far].slice(0, NAMES[help] - 1))
        }
      }
    }
    case 'drop': {
      const at = capitalAt(iso)!
      return {
        ...base, ask: `Drop ${target.capital} on the map`, truth: target.capital, seconds: 28, picture: { t: 'map' },
        sheet: help => ({ input: { ...tap(target, maker, help, at), exact: true, lit: help === 0 ? [shape] : undefined }, answer: 0 }),
        judge(_, data) {
          const point = place(data.at)
          if (!point) return
          const off = km(point, at), part = off < 90 ? 1 : Math.exp(-(off - 90) / 900)
          return { part: part < 0.08 ? 0 : Math.round(part * 100) / 100, said: `${off.toLocaleString('en-US')} km off`, at: point, off }
        },
        play: (_, yes) => ({ at: beside(random, at, yes ? 1.5 : 14) })
      }
    }
    case 'missing': {
      const around = neighbours(iso), named = around.map(other => ({ at: middle(other), text: COUNTRY[other]!.name }))
      return { ...base, ask: 'Which country is missing here?', picture: { t: 'map', missing: shape, box: spot(iso).box as [number, number, number, number], names: named }, sheet: names(country => touch(iso, country.iso)) }
    }
    case 'bigger': {
      // For people who know a lot the sizes are closer together.
      const gap: [number, number] = maker.level > 0.8 ? [1.35, 2.2] : maker.level > -0.4 ? [1.5, 3.5] : [2, 8]
      const rest = [smaller(target, maker.area, gap), smaller(target, maker.area), smaller(target, 'world')].find(list => list.length > 1)!, list = shuffle(random, [target, ...shuffle(random, rest).slice(0, 2)])
      const shapes = list.map(other => ({ shape: number(other.iso), name: other.name })), answer = list.indexOf(target)
      return {
        ...base, ask: 'Which one is really the biggest?', truth: name, picture: { t: 'sizes', shapes },
        sheet: help => ({ input: { t: 'choice', options: list.map(({ name }) => name), out: help === 0 && list.length > 2 ? [list.findIndex((_, i) => i !== answer)] : undefined }, answer }),
        after: () => ({ t: 'sizes', shapes: list.map((other, i) => ({ ...shapes[i]!, area: `${(spot(other.iso).area!).toLocaleString('en-US')} km²` })) })
      }
    }
    case 'plan': return plan(pick(random, CITIES.filter(city => city.iso === iso)), maker)
    case 'route': return route(maker, target)
  }
}

export function plan(city: City, maker: Maker): Question {
  const { random, hide, area } = maker, { part } = COUNTRY[city.iso]!, src = hide(`plan:${city.key}`), all = citiesOf(area).filter(other => other !== city)
  return {
    kind: 'plan', iso: city.iso, part, fame: city.fame, fact: city.fact, truth: city.name, ask: 'Which city is this, from above?', seconds: 30, picture: { t: 'plan', src }, judge: judgeChoice, play: playChoice(random),
    sheet(help) {
      const same = all.filter(({ water }) => water === city.water), known = all.filter(({ fame }) => fame < 4), rest = [...same, ...CITIES.filter(other => other !== city)]
      const from = help === 0 ? shuffle(random, known.filter(({ water, fame }) => water !== city.water && fame < 3)) : help === 1 ? shuffle(random, known) : help === 2 ? [...shuffle(random, same).slice(0, 3), ...shuffle(random, all)] : [...shuffle(random, same), ...shuffle(random, all)]
      return choice(random, city.name, [...new Set([...from, ...shuffle(random, rest)])].slice(0, NAMES[help] - 1).map(({ name }) => name))
    },
    after: () => ({ t: 'plan', src, name: city.name })
  }
}

export function route(maker: Maker, home?: Country): Question {
  const { random, area, level } = maker, between: [number, number] = level > 0.8 ? [3, 6] : level > -0.4 ? [2, 4] : [1, 3]
  // To the country that was chosen, even when that takes a longer way or one through the next part of the world.
  const tries = [trips(area, between), trips(area, [1, 6]), trips('world', [1, 6])], list = tries.map(all => all.filter(([, to]) => !home || to === home.iso)).find(all => all.length) ?? tries[2]!
  const [from, to] = pick(random, list)
  const a = COUNTRY[from]!, b = COUNTRY[to]!, best = way(from, to)!, least = best.length - 2, start = number(from), goal = number(to)
  const here = steps(from, false), there = steps(to, false)
  const names = [a, b].map(({ iso, name }) => ({ at: middle(iso), text: name }))
  const count = (n: number) => n === 1 ? 'one country' : `${n} countries`
  return {
    kind: 'route', iso: to, part: b.part, fame: Math.max(a.fame, b.fame), fact: b.fact, truth: best.slice(1, -1).map(iso => COUNTRY[iso]!.name).join(', '),
    ask: `Go from ${the(a.name)} to ${the(b.name)}`, seconds: 60, picture: { t: 'route', from: start, to: goal, names },
    sheet(help) {
      const far = [1, 2, 3, 99][help]!, only = COUNTRIES.map(({ iso }) => iso).filter(iso => (here.get(iso) ?? 999) + (there.get(iso) ?? 999) <= best.length - 1 + far).map(number)
      return { input: { t: 'route', only: help === 3 ? undefined : only }, answer: least }
    },
    judge(_, { path }) {
      if (!Array.isArray(path) || path.length < 2 || path.length > 40 || !path.every(shape => whole(shape, 195))) return
      const isos = (path as number[]).map(shape => byNumber(shape)!.iso)
      if (isos[0] !== from || new Set(isos).size !== isos.length || isos.some((iso, i) => i > 0 && !touch(isos[i - 1]!, iso))) return
      if (isos.at(-1) !== to) return { part: 0, said: 'Still on the road', path: path as number[] }
      const more = isos.length - 2 - least
      return { part: more <= 0 ? 1 : more === 1 ? 0.75 : more === 2 ? 0.5 : 0.3, said: count(isos.length - 2), path: path as number[] }
    },
    play(_, yes) {
      if (yes) return { path: best.map(number) }
      // A way around: leave out one country of the best way.
      for (const skip of shuffle(random, best.slice(1, -1))) {
        const queue = [[from]], seen = new Set([from, skip])
        for (const path of queue) {
          if (path.at(-1) === to) return { path: path.map(number) }
          for (const next of neighbours(path.at(-1)!)) {
            if (seen.has(next)) continue
            seen.add(next)
            queue.push([...path, next])
          }
        }
      }
      return { path: best.slice(0, -1).map(number) }
    },
    after: () => ({ t: 'route', from: start, to: goal, least, names: best.map(iso => ({ at: middle(iso), text: COUNTRY[iso]!.name })) })
  }
}
