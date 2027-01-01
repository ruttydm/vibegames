import { a, between, CAST, INKS, named, pick, PLACES, role, shuffle, WIDE, type Kind, type Place, type Random, type Thing } from './cast'
import { counted, type Draft } from './question'

type Box = [left: number, top: number, right: number, bottom: number]
const box = ({ k, x, y, s }: Thing): Box => [x - CAST[k].w * s / 2, y - CAST[k].h * s, x + CAST[k].w * s / 2, y]
/** How much of the smaller one is under the other */
export function cover(one: Thing, two: Thing) {
  const a = box(one), b = box(two), size = ([l, t, r, b]: Box) => (r - l) * (b - t)
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1])
  return w > 0 && h > 0 ? w * h / Math.min(size(a), size(b)) : 0
}

/** Where the feet of this kind may be, and how big it is there. */
function spot(place: Place, kind: Kind, random: Random): [y: number, s: number] {
  const { zone } = role(kind), at = (low: number, high: number) => low + random() * (high - low)
  if (zone === 'sky') return kind === 'sun' || kind === 'moon' ? [at(46, 56), 1.1] : kind === 'balloon' ? [at(56, 84), 1] : [at(24, 86), at(0.75, 1.1)]
  if (zone === 'water') return place === 'deep' ? [at(36, 188), at(0.8, 1.25)] : [at(102, 134), at(0.75, 1)]
  if (place === 'deep') return [at(204, 234), at(0.9, 1.2)]
  if (place === 'town') {
    if (kind === 'house') return [142, 0.98]
    if (kind === 'car' || kind === 'bus') return [random() < 0.5 ? at(160, 168) : at(188, 196), 1]
    if (kind === 'lamp' || kind === 'signal' || kind === 'tree') return [at(204, 210), 0.95]
    return [at(214, 236), at(0.9, 1)]
  }
  if (kind === 'barn') return [at(116, 126), 1]
  const top = place === 'beach' ? 162 : 122, y = at(top, 235)
  return [y, 0.78 + 0.44 * (y - top) / (235 - top)]
}
const TIGHT = 0.1
export function settle(things: Thing[], place: Place, kind: Kind, random: Random, more: Partial<Thing> = {}) {
  for (let tries = 0; tries < 260; tries++) {
    const [y, s] = spot(place, kind, random), half = CAST[kind].w * s / 2
    const thing: Thing = { k: kind, x: half + 2 + random() * (WIDE - 2 * half - 4), y, s, f: random() < 0.5, ...more }
    if (role(kind).ink) thing.c ??= between(random, 0, INKS.length - 1)
    if (kind === 'house') thing.c ??= between(random, 0, 3)
    if (things.every(other => cover(thing, other) < (kind === 'house' ? 0.02 : TIGHT))) {
      things.push(thing)
      return thing
    }
  }
}
/** Far away first, so that what stands in front is drawn in front. */
export const stacked = (things: Thing[]) => things.sort((a, b) => Number(role(a.k).zone !== 'sky') - Number(role(b.k).zone !== 'sky') || a.y - b.y)

/** What can be where. The first list can come as a crowd. */
export const SETS: Record<Place, { herds: Kind[]; rest: [kind: Kind, low: number, high: number][] }> = {
  farm: { herds: ['sheep', 'sheep', 'pig', 'chicken', 'duck'], rest: [['barn', 0, 1], ['tractor', 0, 1], ['cow', 1, 2], ['tree', 1, 4], ['farmer', 0, 3], ['scarecrow', 0, 1], ['hay', 0, 4], ['dog', 0, 1], ['cat', 0, 2], ['flower', 2, 8], ['sun', 1, 1], ['cloud', 1, 4], ['bird', 0, 5], ['chicken', 0, 3]] },
  beach: { herds: ['crab', 'person', 'umbrella', 'ball'], rest: [['palm', 1, 2], ['boat', 1, 4], ['shark', 0, 1], ['umbrella', 1, 3], ['person', 1, 4], ['castle', 0, 3], ['dog', 0, 1], ['crab', 0, 3], ['ball', 0, 2], ['sun', 1, 1], ['cloud', 0, 4], ['bird', 1, 6]] },
  town: { herds: ['person', 'car'], rest: [['house', 2, 5], ['bus', 0, 1], ['car', 1, 2], ['signal', 1, 1], ['lamp', 0, 2], ['tree', 0, 1], ['dog', 0, 2], ['cat', 0, 1], ['person', 1, 5], ['sun', 1, 1], ['cloud', 0, 3], ['bird', 1, 5], ['balloon', 0, 1]] },
  snow: { herds: ['penguin', 'penguin', 'snowman'], rest: [['igloo', 1, 1], ['pine', 1, 5], ['snowman', 1, 2], ['person', 0, 3], ['sled', 0, 2], ['dog', 0, 1], ['moon', 1, 1], ['cloud', 0, 3], ['bird', 0, 4]] },
  deep: { herds: ['fish', 'fish', 'jelly'], rest: [['submarine', 0, 1], ['shark', 0, 1], ['octopus', 1, 1], ['diver', 0, 2], ['turtle', 0, 2], ['chest', 0, 1], ['weed', 2, 6], ['starfish', 1, 5], ['crab', 0, 3], ['jelly', 0, 3]] }
}
const SPOTTED = 9
function dress(thing: Thing | undefined, random: Random) {
  if (thing?.k === 'cow') thing.n = between(random, 3, SPOTTED)
  if (thing?.k === 'house') thing.n = between(random, 0, 6)
}

/** A busy place with a crowd in it. */
export function crowd(random: Random, place = pick(random, PLACES)) {
  const things: Thing[] = [], { herds, rest } = SETS[place], herd = pick(random, herds)
  const big = ['barn', 'house', 'igloo', 'submarine', 'bus', 'palm', 'tractor', 'balloon', 'sun', 'moon', 'signal', 'shark']
  const wanted = rest.filter(([kind]) => kind !== herd).sort((a, b) => Number(big.includes(b[0])) - Number(big.includes(a[0])))
  const room = herd === 'car' ? between(random, 4, 7) : herd === 'person' && place === 'town' ? between(random, 7, 13) : herd === 'umbrella' ? between(random, 5, 9) : herd === 'snowman' ? between(random, 7, 13) : between(random, 9, 22)
  const fill = (kinds: typeof wanted) => {
    for (const [kind, low, high] of kinds) for (let n = between(random, low, high); n > 0; n--) dress(settle(things, place, kind, random), random)
  }
  fill(wanted.filter(([kind]) => big.includes(kind)))
  const black = herd === 'sheep' && random() < 0.6, hats = !!role(herd).head && random() < 0.5
  for (let n = 0; n < room; n++) settle(things, place, herd, random, { ...(black && random() < 0.3 && { c: 1 }), ...(hats && random() < 0.3 && { hat: true }) })
  fill(wanted.filter(([kind]) => !big.includes(kind)))
  return { place, herd, things: stacked(things) }
}

/** You can tell which way these look. */
const SIDED: Kind[] = ['sheep', 'cow', 'pig', 'chicken', 'duck', 'dog', 'fish', 'car']
const indexes = (things: Thing[], test: (thing: Thing) => boolean) => things.flatMap((thing, i) => test(thing) ? i : [])
const names = (kinds: Kind[]) => kinds.map(kind => a(CAST[kind].one)).map(name => name[0]!.toUpperCase() + name.slice(1))
/** A choice out of these, with the right one somewhere in between */
export function choice(random: Random, right: string, wrong: readonly string[]) {
  const options = shuffle(random, [right, ...wrong])
  return { input: { t: 'choice' as const, options }, answer: options.indexOf(right) }
}

type Ask = Pick<Draft, 'ask' | 'input' | 'answer' | 'truth' | 'scale' | 'why' | 'worth'> & { marks: number[]; count?: boolean }
const howMany = (ask: string, marks: number[], unit: string, truth: string, why?: string): Ask => ({ ask, input: { t: 'number', unit }, answer: marks.length, scale: counted(marks.length), truth, why, marks, count: true })

/** Every question this picture can carry: first the one you expect, then the rest. */
export function asks(random: Random, { place, herd, things }: ReturnType<typeof crowd>): { plain: Ask; sly: Ask[] } {
  const all = (kind: Kind) => indexes(things, ({ k }) => k === kind), herdAt = all(herd), many = CAST[herd].many
  const count = (kind: Kind) => howMany(`How many ${CAST[kind].many} did you see?`, all(kind), CAST[kind].many, named(all(kind).length, kind))
  const sly: Ask[] = [], present = [...new Set(things.map(({ k }) => k))]
  const others = present.filter(kind => kind !== herd && !['sun', 'moon', 'signal', 'igloo'].includes(kind))
  for (const kind of shuffle(random, others).slice(0, 4)) sly.push(count(kind))
  const missing = SETS[place].rest.map(([kind]) => kind).filter(kind => !present.includes(kind))
  if (missing.length && random() < 0.4) sly.push({ ...count(pick(random, missing)), why: 'Not a single one. Did you see any?' })
  if (missing.length && present.length > 4) {
    const gone = pick(random, missing)
    sly.push({ ask: 'Which of these was not in the picture?', ...choice(random, names([gone])[0]!, names(shuffle(random, present.filter(kind => !['sun', 'moon'].includes(kind))).slice(0, 3))), truth: names([gone])[0]!, marks: [] })
  }
  const of = (word: string, test: (thing: Thing) => boolean, why?: string) => {
    const marks = herdAt.filter(i => test(things[i]!))
    if (marks.length) sly.push(howMany(`How many ${word}?`, marks, many, `${marks.length} of the ${herdAt.length} ${many}`, why))
  }
  if (herd === 'sheep') of('of the sheep were black', ({ c }) => !!c)
  of(`${many} wore a hat`, ({ hat }) => !!hat)
  if (herdAt.length < 17 && SIDED.includes(herd)) of(`of the ${many} looked to the left`, ({ f }) => !!f)
  if (herd === 'sheep' || herd === 'pig') sly.push({ ...count(herd), ask: `How many legs did the ${many} have, all together?`, input: { t: 'number', unit: 'legs' }, answer: herdAt.length * 4, scale: counted(herdAt.length * 4), truth: `${herdAt.length * 4} legs`, why: `There were ${herdAt.length} ${many}.` })
  for (const i of things.keys()) {
    const thing = things[i]!, { k, n = 0, x } = thing
    if (all(k).length > 1) continue
    if (k === 'cow') sly.push({ ask: 'How many spots were on the cow?', input: { t: 'number', unit: 'spots' }, answer: n, scale: counted(n), truth: `${n} spots`, why: 'You did look at the cow, did you?', marks: [i] })
    if (['car', 'balloon', 'umbrella', 'person'].includes(k)) {
      const inks = INKS.map(([name]) => name[0]!.toUpperCase() + name.slice(1)), right = inks[thing.c!]!, wrong = shuffle(random, inks.filter(name => name !== right)).slice(0, 3)
      sly.push({ ask: k === 'person' ? 'There was one person. What colour did they wear?' : `What colour was the ${CAST[k].one}?`, ...choice(random, right, wrong), truth: right, marks: [i] })
    }
    if (['barn', 'igloo', 'bus', 'sun', 'moon', 'octopus', 'submarine', 'palm'].includes(k) && Math.abs(x - WIDE / 2) > 36) {
      const left = x < WIDE / 2
      sly.push({ ask: `The ${CAST[k].one}: was it on the left or on the right?`, input: { t: 'choice', options: ['Left', 'Right'] }, answer: left ? 0 : 1, truth: left ? 'Left' : 'Right', worth: 50, marks: [i] })
    }
  }
  const houses = all('house'), lit = houses.reduce((sum, i) => sum + things[i]!.n!, 0)
  if (houses.length) sly.push({ ask: 'Behind how many windows was the light on?', input: { t: 'number', unit: 'windows' }, answer: lit, scale: counted(lit), truth: `${lit} windows`, marks: houses })
  return { plain: count(herd), sly }
}

export function glimpse(random: Random): Draft {
  const scene = crowd(random), { plain, sly } = asks(random, scene), expected = random() < 0.35
  const { marks, count, ...ask } = expected ? plain : pick(random, sly), picture = { t: 'scene' as const, place: scene.place, things: scene.things }
  const hint = random() < 0.5 ? 'Look well.' : `Keep an eye on the ${CAST[scene.herd].many}.`
  return { ...ask, look: { picture, seconds: between(random, 4, 6), hint }, after: { picture, marks, count }, seconds: 20 }
}

/** One of each, so that everyone is missed. */
export function calm(random: Random, place: Place, needs: Kind[] = [], size = 10) {
  const things: Thing[] = [], rest = SETS[place].rest.map(([kind]) => kind)
  const kinds = [...needs, ...shuffle(random, rest.filter(kind => !needs.includes(kind)))].slice(0, Math.max(needs.length, size))
  for (const kind of kinds) dress(settle(things, place, kind, random), random)
  return things
}
export function gone(random: Random): Draft {
  const place = pick(random, PLACES), before = calm(random, place, [], 7), left = pick(random, before), herd = SETS[place].herds[0]!, word = (kind: Kind) => 'The ' + CAST[kind].one
  // Some company that stays, so that the gap doesn't show.
  if (!before.some(({ k }) => k === herd)) for (let n = 0; n < 5; n++) settle(before, place, herd, random)
  stacked(before)
  const after = before.filter(thing => thing !== left), i = before.indexOf(left)
  const never = shuffle(random, SETS[place].rest.map(([kind]) => kind).filter(kind => !before.some(({ k }) => k === kind))).slice(0, 2)
  const stayed = shuffle(random, [...new Set(after.map(({ k }) => k))].filter(kind => kind !== herd)).slice(0, 3 - never.length)
  return {
    look: { picture: { t: 'scene', place, things: before }, seconds: 6, hint: 'Look well. Somebody is about to leave.' },
    ask: 'Somebody left. Who?', picture: { t: 'scene', place, things: after }, ...choice(random, word(left.k), [...never, ...stayed].map(word)), truth: word(left.k),
    after: { picture: { t: 'scene', place, things: before }, marks: [i] }, seconds: 12
  }
}

const WALKERS: Kind[] = ['sheep', 'cow', 'pig', 'chicken', 'duck', 'dog', 'cat', 'penguin', 'crab', 'farmer', 'snowman', 'person', 'octopus', 'car']
export function parade(random: Random): Draft {
  const kinds = shuffle(random, WALKERS).slice(0, between(random, 3, 5)), size = between(random, 9, 14)
  const things: Thing[] = Array.from({ length: size }, (_, i) => {
    const k = kinds[i] ?? pick(random, kinds.slice(0, 3))
    return { k, x: 0, y: 200, s: Math.min(2.7, 74 / CAST[k].h, 84 / CAST[k].w), f: SIDED.includes(k) && random() < 0.2, ...(role(k).head && random() < 0.3 && { hat: true }), ...(role(k).ink && { c: between(random, 0, 5) }), ...(k === 'cow' && { n: 6 }) }
  })
  const walk = shuffle(random, things), gap = 0.75, cross = 3.4, all = (test: (thing: Thing) => boolean) => indexes(walk, test)
  const seen = shuffle(random, kinds), of = (kind: Kind) => 'The ' + CAST[kind].one
  const which = (ask: string, i: number): Ask => ({ ask, ...choice(random, of(walk[i]!.k), shuffle(random, [...new Set([...kinds, ...shuffle(random, WALKERS)])].filter(kind => kind !== walk[i]!.k).slice(0, 3)).map(of)), truth: of(walk[i]!.k), marks: [i] })
  const list: Ask[] = seen.map(kind => howMany(`How many ${CAST[kind].many} walked past?`, all(({ k }) => k === kind), CAST[kind].many, named(all(({ k }) => k === kind).length, kind)))
  list.push(howMany('How many walked past, all together?', all(() => true), 'in all', `${size} in all`), which('Who came first?', 0), which('Who closed the parade?', size - 1))
  const hats = all(({ hat }) => !!hat), back = all(({ f }) => !!f)
  if (hats.length) list.push(...[1, 2].map(() => howMany('How many wore a hat?', hats, 'hats', hats.length === 1 ? '1 hat' : `${hats.length} hats`)))
  if (back.length) list.push(...[1, 2].map(() => howMany('How many walked backwards?', back, 'backwards', back.length === 1 ? 'Only one' : `${back.length} of them`)))
  const lone = walk.findIndex(({ k }, i) => i < size - 1 && all(thing => thing.k === k).length === 1)
  if (lone >= 0) list.push(which(`Who walked right behind the ${CAST[walk[lone]!.k].one}?`, lone + 1))
  const { marks, count, ...ask } = pick(random, list), picture = { t: 'parade' as const, things: walk, gap, cross }
  return { ...ask, look: { picture, seconds: Math.ceil((size - 1) * gap + cross), hint: 'Here they come.' }, after: { picture, marks, count }, seconds: 18 }
}
