import { expect, test } from 'bun:test'
import { paint, walking } from '../app/games/gutfeeling/pictures'
import { CAST, HIGH, PLACES, WIDE, type Kind, type Thing } from '../app/games/gutfeeling/cast'
import { CLOSEST, Guts, LENGTHS, programme, ranking, SEATS, trust, write } from '../app/games/gutfeeling/engine'
import { EYES } from '../app/games/gutfeeling/eye'
import { EITHER, GUESSES, STORIES } from '../app/games/gutfeeling/facts'
import { SECRETS, WHO } from '../app/games/gutfeeling/people'
import { closeness, counted, FORMATS, type Draft, type Format, type Question } from '../app/games/gutfeeling/question'
import { asks, cover, crowd, glimpse, gone, parade, SETS } from '../app/games/gutfeeling/scenes'
import { SLIPS, wrong } from '../app/games/gutfeeling/wrong'

function seeded(seed: number) {
  return () => {
    seed = seed + 0x6d2b79f5 | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 2 ** 32
  }
}
const ALL = Object.keys(FORMATS) as Format[]
const NAMES = ['Ann', 'Bo', 'Cy', 'Di']
const scene = (draft: Draft) => {
  const picture = draft.after!.picture
  if (picture.t !== 'scene' && picture.t !== 'parade') throw new Error(picture.t)
  return picture.things
}

test('every format writes questions that can be answered', () => {
  const random = seeded(1)
  for (const format of ALL) {
    for (let i = 0; i < 400; i++) {
      const question = write(random, format, new Set(), NAMES), { ask, truth, why = '', input, answer, scale, seconds, look } = question
      expect(question.format).toBe(format)
      expect(ask + truth + why + (look?.hint ?? '')).not.toMatch(/undefined|NaN|null|Infinity/)
      expect(ask.length).toBeGreaterThan(5)
      expect(seconds).toBeGreaterThan(9)
      if (input.t === 'choice') {
        expect(new Set(input.options).size).toBe(input.options.length)
        expect(input.options.length).toBeGreaterThanOrEqual(2)
        expect(input.options[answer]).toBeDefined()
      } else {
        expect(closeness(answer, answer, scale!)).toBe(1)
        expect(answer).toBeGreaterThanOrEqual(0)
        if (input.t === 'number') expect(Number.isInteger(answer)).toBe(true)
        if (input.t === 'slide') expect(answer).toBeLessThanOrEqual(100)
      }
      const { after } = question, art = [look?.picture, question.picture].map(picture => picture ? paint(picture, { at: 40 }) : '')
      if (after) art.push(paint(after.picture, { ...after, over: true }))
      expect(art.join('')).not.toMatch(/undefined|NaN/)
    }
  }
})

test('nobody in a picture hides behind somebody else, or outside', () => {
  const random = seeded(2)
  for (let i = 0; i < 300; i++) {
    const { things } = crowd(random)
    expect(things.length).toBeGreaterThan(8)
    for (const [i, thing] of things.entries()) {
      const { k, x, y, s } = thing
      expect(x - CAST[k].w * s / 2).toBeGreaterThanOrEqual(0)
      expect(x + CAST[k].w * s / 2).toBeLessThanOrEqual(WIDE)
      expect(y).toBeLessThanOrEqual(HIGH)
      for (const other of things.slice(i + 1)) expect(cover(thing, other)).toBeLessThan(0.1)
    }
  }
})

test('the answer to a quick look is what is in the picture', () => {
  const random = seeded(3), seen = new Set<string>()
  for (let i = 0; i < 300; i++) {
    const found = crowd(random), { plain, sly } = asks(random, found), { things } = found
    for (const { ask, answer, truth, input, marks } of [plain, ...sly]) {
      const many = ask.match(/^How many (.+) did you see\?$/)?.[1]
      const kind = (Object.keys(CAST) as Kind[]).find(kind => CAST[kind].many === many)
      if (kind) expect(answer).toBe(things.filter(({ k }) => k === kind).length)
      if (/spots/.test(ask)) expect(answer).toBe(things.find(({ k }) => k === 'cow')!.n!)
      if (/legs/.test(ask)) expect(answer).toBe(things.filter(({ k }) => k === found.herd).length * 4)
      if (/was not in the picture/.test(ask) && input.t === 'choice') {
        const there = new Set(things.map(({ k }) => CAST[k].one.replace(/^bits of /, '')))
        expect(input.options.filter(option => there.has(option.replace(/^(An? )/, '').toLowerCase()) || there.has(option.toLowerCase())).length).toBe(3)
        expect(input.options[answer]).toBe(truth)
      }
      for (const mark of marks) expect(things[mark]).toBeDefined()
      seen.add(ask.replace(/\b(sheep|pigs|ducks|chickens|crabs|penguins|people|fish|jellyfish|snowmen)\b/, 'X'))
    }
  }
  // Enough different ones that nobody knows what to look at.
  expect(seen.size).toBeGreaterThan(45)
})

test('every mistake can be made, and is the only one', () => {
  for (const [i, slip] of SLIPS.entries()) {
    for (const place of slip.in) {
      for (let n = 0; n < 12; n++) {
        const draft = wrong(seeded(i * 100 + n), place, slip), things = scene(draft)
        if (draft.input.t !== 'choice') throw new Error('choice')
        expect(draft.input.options[draft.answer]).toBe(slip.text)
        expect(draft.input.options.length).toBe(4)
        expect(things[draft.after!.marks[0]!]).toBeDefined()
        const suns = things.filter(({ k }) => k === 'sun' || k === 'moon').length
        if (!/sun|moon/i.test(slip.text)) expect(suns).toBeLessThanOrEqual(1)
        expect(things.filter(({ odd, u }) => odd || u).length).toBeLessThanOrEqual(1)
      }
    }
  }
  for (const place of PLACES) expect(SLIPS.filter(slip => slip.in.includes(place)).length).toBeGreaterThan(7)
  expect(new Set(SLIPS.map(({ text }) => text)).size).toBe(SLIPS.length)
})

test('whoever left is gone, and the others stayed', () => {
  for (let i = 0; i < 400; i++) {
    const draft = gone(seeded(i)), before = scene(draft), after = draft.picture!
    if (after.t !== 'scene' || draft.input.t !== 'choice') throw new Error(after.t)
    const left = before[draft.after!.marks[0]!]!
    expect(draft.truth).toBe('The ' + CAST[left.k].one)
    expect(before.filter(({ k }) => k === left.k).length).toBe(1)
    expect(after.things.length).toBe(before.length - 1)
    expect(after.things).not.toContain(left)
    expect(draft.input.options.length).toBe(4)
  }
})

test('the parade shows everybody before the question comes', () => {
  for (let i = 0; i < 300; i++) {
    const draft = parade(seeded(i)), picture = draft.look!.picture
    if (picture.t !== 'parade') throw new Error(picture.t)
    const seen = new Set<Kind>()
    let total = 0, last: Thing[] = []
    for (let time = 0; time <= draft.look!.seconds; time += 0.05) {
      last = walking(picture, time)
      total = Math.max(total, last.length)
      for (const { k } of last) seen.add(k)
    }
    expect(seen).toEqual(new Set(picture.things.map(({ k }) => k)))
    expect(total).toBeGreaterThan(2)
    expect(last.length).toBeLessThanOrEqual(1)
    const first = /came first/.test(draft.ask), final = /closed/.test(draft.ask)
    if (first || final) expect(draft.truth).toBe('The ' + CAST[picture.things.at(first ? 0 : -1)!.k].one)
  }
})

test('the lists have no doubles', () => {
  for (const list of [GUESSES.map(([ask]) => ask), EITHER.map(([ask, right, wrong]) => ask + right + wrong), STORIES.map(([story]) => story), SECRETS, WHO]) expect(new Set<string>(list).size).toBe(list.length)
  const real = STORIES.filter(([, real]) => real).length
  expect(Math.abs(real - STORIES.length / 2)).toBeLessThan(3)
  for (const { herds, rest } of Object.values(SETS)) {
    expect(new Set(rest.map(([kind]) => kind)).size).toBe(rest.length)
    expect(herds.length).toBeGreaterThan(1)
  }
  expect(Object.keys(EYES).length).toBe(7)
})

test('closer earns more', () => {
  expect(closeness(12, 10, counted(10))).toBeGreaterThan(closeness(14, 10, counted(10)))
  expect(closeness(0, 0, counted(0))).toBe(1)
  expect(closeness(2000, 1000, { ratio: 5 })).toBeCloseTo(closeness(500, 1000, { ratio: 5 }))
  expect(closeness(0, 1000, { ratio: 5 })).toBe(0)
  expect(closeness(9000, 1000, { ratio: 5 })).toBe(0)
})

test('the programme starts with a look and never repeats itself', () => {
  for (const length of LENGTHS) {
    for (let i = 0; i < 100; i++) {
      const order = programme(seeded(i), length)
      expect(order.length).toBe(length)
      expect(order[0]).toBe('glimpse')
      expect(order.every((format, i) => format !== order[i + 1])).toBe(true)
      expect(new Set(order).size).toBe(ALL.length)
    }
  }
})

/** Puts a question on the table. */
function table(people: number, question: Partial<Question>, random = seeded(7)) {
  const game = new Guts('GUT-TEST', true, false, random)
  for (let i = 0; i < people; i++) game.add(NAMES[i]!)
  game.start(0)
  Object.assign(game as unknown as { question: Question }, { question: { ask: 'How many?', input: { t: 'number', unit: 'sheep' }, answer: 20, scale: counted(20), truth: '20 sheep', seconds: 20, worth: 100, format: 'glimpse', ...question } })
  game.advance(1000)
  return game
}
const say = (game: Guts, id: number, answer: unknown, now = 2000) => game.command(id, false, { answer }, now)

test('the closest guess gets extra, and the wildest gets a word', () => {
  const game = table(3, {})
  expect(say(game, 0, 20)).toBe(true)
  expect(say(game, 0, 5)).toBe(false)
  expect(say(game, 1, -3)).toBe(false)
  expect(say(game, 1, 17)).toBe(true)
  expect(game.view.result).toBeUndefined()
  expect(JSON.stringify(game.view)).not.toContain('20 sheep')
  expect(say(game, 2, 900)).toBe(true)
  expect(game.tick(2001)).toBe(true)
  const { people, result } = game.view
  expect(people.map(({ gain }) => gain)).toEqual([100 + CLOSEST, 75, 0])
  expect(result!.closest).toEqual([0])
  expect(result!.note!.id).toBe(2)
})

test('nobody is the closest alone or when all say the same', () => {
  const alone = table(1, {})
  say(alone, 0, 19)
  alone.tick(3000)
  expect(alone.view.people[0]!.gain).toBe(90)
  const level = table(2, {})
  say(level, 0, 19)
  say(level, 1, 19)
  level.tick(3000)
  expect(level.view.result!.closest).toEqual([])
})

test('the clock trusts the screen only when it is possible', () => {
  const game = table(3, { input: { t: 'stop' }, answer: 10, scale: { plain: 4 }, format: 'clock', truth: '10 seconds', seconds: 20 })
  say(game, 0, 9.9, 11100)
  say(game, 1, 10, 17000)
  say(game, 2, 'x', 12000)
  game.tick(17001)
  const { picks, closest } = game.view.result!
  expect(picks[0]).toBe(9.9)
  expect(picks[1]).toBeCloseTo(15.3)
  expect(picks[2]).toBe(11)
  expect(closest).toEqual([0])
})

test('a secret stays a secret: only the number comes out', () => {
  const game = table(4, { confess: 'Do you sing?', ask: 'How many said yes?', input: { t: 'number', unit: 'said yes' }, answer: 0, scale: { plain: 3 }, truth: '', format: 'room' })
  expect(game.view.phase).toBe('confess')
  for (const [id, choice] of [[0, 0], [1, 1], [2, 0]] as const) expect(say(game, id, choice)).toBe(true)
  game.online(3, false)
  game.tick(2001)
  expect(game.view.phase).toBe('ask')
  expect(game.view.ask).toBe('Do you sing? How many of the 3 said yes?')
  expect(game.mine(0)).toEqual({ pick: undefined })
  expect(Object.keys(game.view.people[0]!).sort()).toEqual(['award', 'gain', 'id', 'name', 'online', 'ready', 'score', 'sheet'].filter(key => key in game.view.people[0]!))
  for (const id of [0, 1, 2]) say(game, id, 2, 3000)
  game.tick(3001)
  expect(game.view.result!.truth).toBe('2 of the 3')
  expect(game.view.people.map(({ gain }) => gain)).toEqual([100, 100, 100, 0])
})

test('a vote is right when most people chose the same', () => {
  const vote = { input: { t: 'choice' as const, options: NAMES }, answer: 0, truth: '', format: 'room' as const, scale: undefined }
  const game = table(4, vote)
  for (const [id, choice] of [[0, 2], [1, 2], [2, 1], [3, 3]] as const) say(game, id, choice)
  game.tick(2001)
  expect(game.view.result!.truth).toBe('Cy, with 2 votes')
  expect(game.view.people.map(({ gain }) => gain)).toEqual([100, 100, 0, 0])
  const split = table(4, vote)
  for (const id of [0, 1, 2, 3]) say(split, id, id)
  split.tick(2001)
  expect(split.view.result!.right).toEqual([])
  expect(split.view.people.every(({ gain }) => gain === 0)).toBe(true)
})

test('whole games end, alone and with a full room', () => {
  for (const people of [1, 2, 3, SEATS]) {
    for (const length of LENGTHS) {
      const random = seeded(people * 100 + length), game = new Guts('GUT-TEST', false, people === 1, random)
      for (let i = 0; i < people; i++) expect(game.add('Ann')).toBe(i)
      if (people === SEATS) expect(game.add('Late')).toBe('full')
      game.view.length = length
      let now = 0, asked = 0
      game.command(0, true, { start: true }, now)
      while (game.view.phase !== 'final') {
        const { view } = game, { phase, input } = view
        if (phase === 'ask' || phase === 'confess') {
          asked++
          expect(view.result).toBeUndefined()
          for (const { id } of view.people) if (random() < 0.9) say(game, id, input!.t === 'choice' ? 1 : input!.t === 'slide' ? random() * 100 : Math.floor(random() * 50), now + 3000)
          now += 3001
          if (!game.tick(now)) expect(game.tick(now = view.end)).toBe(true)
        } else if (phase === 'reveal' && people === 1) {
          expect(view.end).toBe(0)
          game.command(0, true, { skip: true }, now)
        } else expect(game.tick(now = view.end)).toBe(true)
        if (view.format === 'room') expect(people).toBeGreaterThan(2)
      }
      expect(asked).toBeGreaterThanOrEqual(length)
      for (const person of ranking(game.view.people)) {
        expect(person.award!.line).not.toMatch(/undefined|NaN/)
        expect(trust(person.sheet)).toBeLessThanOrEqual(100)
      }
      game.command(0, true, { again: true }, now)
      expect(game.view.phase).toBe('lobby')
      expect(game.view.people.every(({ score }) => score === 0)).toBe(true)
    }
  }
})

test('quick looks differ', () => {
  const random = seeded(9), asked = Array.from({ length: 200 }, () => glimpse(random).ask)
  expect(new Set(asked).size).toBeGreaterThan(40)
})
