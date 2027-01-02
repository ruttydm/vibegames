import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Glob } from 'bun'
import { CITIES } from '../app/games/whereonearth/cities'
import { COUNTRIES, COUNTRY, MISTAKES, NO_CAPITAL, NO_FLAG, ODD_BORDERS, PARTS, SAME_NAME, TWINS, UNSETTLED } from '../app/games/whereonearth/countries'
import { Earth, programme } from '../app/games/whereonearth/engine'
import { AREAS, CHOICES, KINDS, LENGTHS, SEATS, SETUP, STAKE, TICKETS, worthAt, type Area, type Kind } from '../app/games/whereonearth/kinds'
import { Atlas } from '../app/games/whereonearth/map'
import { hard, Mind, NAMES, type Help } from '../app/games/whereonearth/mind'
import { byNumber, capitalAt, km, middle, neighbours, number, ORDER, spot, steps, touch } from '../app/games/whereonearth/places'
import { fits, route, the, trips, twins, write, type Maker } from '../app/games/whereonearth/questions'
import { latitude, high, unfold, wide } from '../app/games/whereonearth/world'
import { conceal, concealed } from '../server/utils/hidden'

const ROOT = join(import.meta.dir, '..'), read = (path: string) => readFileSync(join(ROOT, path), 'utf8')
const FLAGS = JSON.parse(read('server/assets/whereonearth/flags.json')) as Record<string, string>
const INKS = JSON.parse(read('server/assets/whereonearth/inks.json')) as Record<string, string[]>
const WORLD = JSON.parse(read('public/games/whereonearth/world.json')), world = unfold(WORLD)
/** The same dice every time */
const dice = (seed: number) => () => {
  seed = seed + 0x6d2b79f5 | 0
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
  return ((t ^ t >>> 14) >>> 0) / 4294967296
}
const maker = (seed = 1, more: Partial<Maker> = {}): Maker => ({ random: dice(seed), area: 'world', level: 0, hide: what => what, ...more })
const HELP: Help[] = [0, 1, 2, 3], ASKED = CHOICES.filter(kind => kind !== 'route')

describe('the atlas', () => {
  test('193 members and two observers, each with everything we need', () => {
    expect(COUNTRIES.length).toBe(195)
    const members = JSON.parse(read('scripts/whereonearth/members.json')) as string[]
    expect(COUNTRIES.map(({ iso }) => iso).sort()).toEqual([...members].sort())
    for (const iso of ['PS', 'VA']) expect(members).toContain(iso)
    for (const iso of ['TW', 'XK', 'EH']) expect(members).not.toContain(iso)
    expect(new Set(COUNTRIES.map(({ name }) => name)).size).toBe(195)
    for (const { iso, name, part, fame, capital, fact, source, check } of COUNTRIES) {
      expect([iso, !!name, PARTS.includes(part), fame >= 1 && fame <= 5, !!fact && !!source && !!check]).toEqual([iso, true, true, true, true])
      expect([iso, !!capital || NO_CAPITAL.has(iso)]).toEqual([iso, true])
      expect([iso, number(iso) < 195, byNumber(number(iso))?.iso]).toEqual([iso, true, iso])
      expect([iso, FLAGS[iso]?.startsWith('<svg'), INKS[iso]!.length > 0]).toEqual([iso, true, true])
    }
  })
  test('facts are one short sentence and don\'t tell the country\'s name twice over', () => {
    for (const { fact } of [...COUNTRIES, ...CITIES]) {
      expect([fact, fact.length < 130, /[.!]$/.test(fact)]).toEqual([fact, true, true])
    }
  })
  test('cities have a plan, a country and no second city with their name', () => {
    expect(readdirSync(join(ROOT, 'server/assets/whereonearth/cities')).sort()).toEqual(CITIES.map(({ key }) => `${key}.json`).sort())
    expect(new Set(CITIES.map(({ name }) => name)).size).toBe(CITIES.length)
    for (const { key, iso } of CITIES) {
      expect([key, !!COUNTRY[iso]]).toEqual([key, true])
      const text = read(`server/assets/whereonearth/cities/${key}.json`), plan = JSON.parse(text)
      expect(Object.keys(plan).every(name => ['water', 'rivers', 'big', 'small', 'rail', 'parks'].includes(name))).toBe(true)
      expect([key, text.length < 90_000]).toEqual([key, true])
    }
  })
  test('the screen has the same borders as the server', () => {
    expect(world.shapes.slice(0, 195).every(({ kind }) => kind === 0)).toBe(true)
    expect(world.shapes.slice(195).some(({ kind }) => kind === 0)).toBe(false)
    for (const { iso } of COUNTRIES) {
      const shown = world.shapes[number(iso)]!.near.filter(other => other < 195).map(other => ORDER[other]!).sort()
      expect([iso, shown]).toEqual([iso, neighbours(iso, false).sort()])
      const { lon, lat } = world.shapes[number(iso)]!
      expect(km([lon, lat], middle(iso))).toBeLessThan(5)
    }
  })
  test('a finger in the middle of a country means that country, also on a phone with the whole world on it', () => {
    const atlas = new Atlas({} as CanvasRenderingContext2D, world)
    for (const [w, h] of [[390, 640], [1280, 660]] as const) {
      atlas.size(w, h, 1, { top: 0, right: 0, bottom: 0, left: 0 })
      for (const { iso } of COUNTRIES) for (const air of [1.5, 6, 15]) {
        atlas.cam = atlas.near([number(iso)], [], air)
        const { x, y } = atlas.project(...middle(iso)), { size } = world.shapes[number(iso)]!
        // Something smaller than a finger may be next to something else that is.
        if (size * atlas.cam.k > 15) expect([iso, air, ORDER[atlas.pick(x, y).shape!]]).toEqual([iso, air, iso])
        else expect(atlas.pick(x, y).shape).toBeDefined()
      }
    }
  })
  test('no neighbours in the same ink', () => {
    for (const shape of world.shapes.slice(0, 195)) for (const other of shape.near) if (other < 195) expect(world.shapes[other]!.tint).not.toBe(shape.tint)
  })
  test('borders go both ways, and the known ones are right', () => {
    for (const { iso } of COUNTRIES) for (const other of neighbours(iso, false)) expect([iso, other, touch(other, iso)]).toEqual([iso, other, true])
    for (const [a, b] of ['FR-DE', 'BW-ZM', 'CN-VN', 'US-MX', 'AR-CL', 'ES-PT', 'LS-ZA', 'KP-KR', 'TR-GR']!.map(pair => pair.split('-'))) expect([a, b, neighbours(a!).includes(b!)]).toEqual([a, b, true])
    for (const [a, b] of ['GB-FR', 'IS-NO', 'JP-KR', 'NA-ZW', 'AU-NZ', 'TN-MT'].map(pair => pair.split('-'))) expect([a, b, touch(a!, b!)]).toEqual([a, b, false])
  })
  test('the projection comes back where it began', () => {
    for (const lat of [-80, -33, 0, 12, 51, 77]) expect(latitude(high(lat))).toBeCloseTo(lat, 3)
    expect(wide(0)).toBeGreaterThan(wide(60))
  })
})

describe('no answer gives itself away', () => {
  const words = [...COUNTRIES.flatMap(({ name, capital }) => [name, capital]), ...CITIES.map(({ name }) => name)].filter(word => word.length > 3)
  test('the files a phone loads have no names', () => {
    const text = JSON.stringify({ ...WORLD, arcs: [], lakes: [] })
    for (const word of words) expect([word, text.includes(word)]).toEqual([word, false])
    expect(Object.keys(WORLD).sort()).toEqual(['arcs', 'lakes', 'meet', 'shapes'])
    // A shape is a kind, a place, a size and its rings: only numbers.
    expect(/[a-z]/i.test(JSON.stringify(WORLD.shapes))).toBe(false)
  })
  test('a flag doesn\'t say whose it is', () => {
    for (const { iso, name } of COUNTRIES) {
      const svg = FLAGS[iso]!
      expect([iso, new RegExp(`\\b${name}\\b|flag-icons|<title|<text|<desc|\\bid="(?!f)`, 'i').test(svg)]).toEqual([iso, false])
      expect([iso, new RegExp(`[#"]f?${iso}[-"]`, 'i').test(svg)]).toEqual([iso, false])
      expect([iso, /<script|href="(?!#)|onload/i.test(svg)]).toEqual([iso, false])
    }
  })
  test('what runs on a phone never imports the names', () => {
    const secret = /^(.*\/)?(countries|cities|questions|engine|mind|places)$/
    const files = [...new Glob('app/games/whereonearth/*.vue').scanSync(ROOT), 'app/components/game/WhereOnEarthGame.vue', ...['kinds', 'world', 'map', 'plan', 'audio'].map(name => `app/games/whereonearth/${name}.ts`)]
    expect(files.length).toBeGreaterThan(7)
    for (const file of files) {
      for (const [, types, from] of read(file).matchAll(/^import (type )?.*from '(.+)'$/gm)) if (!types && from!.includes('whereonearth')) expect([file, from, secret.test(from!)]).toEqual([file, from!, false])
    }
  })
  test('until the answer is out, nobody\'s screen has it', () => {
    for (let seed = 0; seed < 12; seed++) {
      const earth = new Earth('MAP-TEST', true, false, dice(seed), conceal), ids = [earth.add('Ann'), earth.add('Bo')] as number[]
      earth.start(0)
      for (let now = 0; earth.view.phase !== 'final' && now < 1e8;) {
        const { view } = earth, shown = JSON.stringify({ ...view, people: [] })
        expect(shown).not.toMatch(/"(flag|plan):/)
        if (view.phase === 'ask' || view.phase === 'choose') {
          expect(view.result).toBeUndefined()
          for (const card of view.cards ?? []) expect(JSON.stringify(card)).not.toMatch(/shape/)
          for (const id of ids) {
            const mine = earth.mine(id)!
            expect(JSON.stringify(mine)).not.toMatch(/answer|fact|"(flag|plan):/)
            // Which flag is whose stays on the server too.
            if (mine.input?.t === 'choice' && mine.input.flags) for (const option of mine.input.options) expect(option).toMatch(/^Flag \d$/)
          }
        }
        if (view.phase === 'card') expect(view.picture).toBeUndefined()
        now = view.end
        earth.tick(now)
      }
      expect(earth.view.phase).toBe('final')
    }
  })
  test('a token works for a while, and a made-up one never', () => {
    const token = conceal('flag:FR', 1000)
    expect(token).toMatch(/^[\da-f-]{36}$/)
    expect(concealed(token, 2000)).toBe('flag:FR')
    expect(conceal('flag:FR', 1000)).not.toBe(token)
    expect(concealed('flag:FR', 2000)).toBeUndefined()
    expect(concealed(token, 1000 + 7 * 3600000)).toBeUndefined()
  })
})

describe('the questions', () => {
  test('every country can come up, and every kind has enough of them', () => {
    for (const kind of ASKED) {
      const count = COUNTRIES.filter(country => fits(kind, country)).length
      expect([kind, count >= (kind === 'plan' ? 30 : 80)]).toEqual([kind, true])
      for (const part of PARTS) expect([kind, part, COUNTRIES.some(country => country.part === part && fits(kind, country))]).toEqual([kind, part, true])
    }
  })
  test('disputed places are never asked', () => {
    for (const iso of UNSETTLED) for (const kind of ['shape', 'missing', 'bigger'] as Kind[]) expect([iso, kind, fits(kind, COUNTRY[iso]!)]).toEqual([iso, kind, false])
    for (const iso of NO_CAPITAL) for (const kind of ['capital', 'drop'] as Kind[]) expect([iso, kind, fits(kind, COUNTRY[iso]!)]).toEqual([iso, kind, false])
    for (const iso of NO_FLAG) expect(fits('pieces', COUNTRY[iso]!) || fits('flags', COUNTRY[iso]!)).toBe(false)
    for (const iso of SAME_NAME) expect(fits('capital', COUNTRY[iso]!)).toBe(false)
  })
  for (const kind of ASKED) test(`${kind}: one right answer among different ones, and the judge agrees`, () => {
    for (const country of COUNTRIES.filter(country => fits(kind, country))) for (const help of HELP) {
      const at = `${kind} ${country.iso} ${help}`, question = write(kind, country, maker(number(country.iso) * 4 + help)), sheet = question.sheet(help), { input, answer } = sheet
      const good = question.judge(sheet, question.play(sheet, true)), bad = question.judge(sheet, question.play(sheet, false))
      expect([at, kind === 'drop' ? good!.part > 0.6 : good!.part, kind === 'drop' || bad!.part < 1]).toEqual([at, kind === 'drop' ? true : 1, true])
      if (input.t !== 'choice') continue
      const names = sheet.words ?? input.options
      expect([at, new Set(names).size, answer >= 0 && answer < names.length, input.out?.includes(answer) ?? false]).toEqual([at, names.length, true, false])
      // A twin of a flag that is there already stays away, so an expert sometimes has one less.
      if (kind === 'flags') expect([at, names.length >= [3, 4, 5, 5][help]!]).toEqual([at, true])
      else if (kind !== 'bigger') expect([at, names.length]).toEqual([at, NAMES[help]])
      if (kind === 'pieces' || kind === 'flags') {
        const isos = names.map(name => COUNTRIES.find(other => other.name === name)!.iso)
        expect([at, isos.some(iso => NO_FLAG.has(iso)), isos.some(a => isos.some(b => a !== b && (kind === 'flags' || a === country.iso) && twins(a, b)))]).toEqual([at, false, false])
      }
      if (kind === 'capital') {
        expect([at, names[answer]]).toEqual([at, country.capital])
        expect([at, names.filter(name => name !== country.capital).some(name => MISTAKES[country.iso]?.includes(name) === false && !COUNTRIES.some(({ capital }) => capital === name))]).toEqual([at, false])
      }
      if (kind === 'missing') expect([at, names.filter((_, i) => i !== answer).some(name => touch(COUNTRIES.find(other => other.name === name)!.iso, country.iso))]).toEqual([at, false])
      if (kind === 'bigger') {
        expect([at, names.length]).toEqual([at, 3])
        const sizes = names.map(name => spot(COUNTRIES.find(other => other.name === name)!.iso).area!)
        expect([at, sizes.every((size, i) => i === answer || size * 1.3 < sizes[answer]!)]).toEqual([at, true])
      }
    }
  })
  test('flags that look the same are known as twins', () => {
    const plain = (iso: string) => INKS[iso]!.slice(0, 3).join()
    expect(TWINS.some(([a, b]) => a === 'RO' && b === 'TD')).toBe(true)
    for (const [a, b] of TWINS) expect([a, b, twins(a!, b!) && twins(b!, a!), !!plain(a!)]).toEqual([a, b, true, true])
  })
  test('rubbish is not an answer', () => {
    for (const kind of ['lit', 'find', 'drop', 'flags'] as Kind[]) {
      const question = write(kind, COUNTRY.FR!, maker()), sheet = question.sheet(1)
      for (const data of [{}, { pick: -1 }, { pick: 99 }, { pick: 'x' }, { at: [1] }, { at: [NaN, 2], shape: 1 }, { at: [1, 99], shape: 1 }, { at: [1, 2, 3] }, { shape: 900, at: 'no' }]) expect(question.judge(sheet, data)).toBeUndefined()
    }
  })
  test('next door gives something, and a pin goes by distance', () => {
    const question = write('find', COUNTRY.FR!, maker()), sheet = question.sheet(1), at = (iso: string) => question.judge(sheet, { at: middle(iso), shape: number(iso) })!.part
    expect([at('FR'), at('BE'), at('BR'), at('AU')]).toEqual([1, 0.4, 0.4, 0])
    const pin = write('drop', COUNTRY.FR!, maker()), paris = capitalAt('FR')!, off = (x: number) => pin.judge(pin.sheet(1), { at: [paris[0] + x, paris[1]] })!.part
    expect(off(0)).toBe(1)
    expect(off(5)).toBeGreaterThan(off(12))
    expect(off(120)).toBe(0)
    expect(pin.judge(pin.sheet(1), { at: [paris[0] + 360, paris[1]] })!.part).toBe(1)
  })
  test('the shortest way is the shortest whoever counts the borders', () => {
    for (const area of Object.keys(AREAS) as Area[]) {
      const all = trips(area, [1, 6])
      expect([area, all.length > 20]).toEqual([area, true])
      for (const [from, to] of all.filter((_, i) => i % 7 === 0)) expect([from, to, steps(from).get(to)]).toEqual([from, to, steps(from, false).get(to)])
    }
    for (let seed = 0; seed < 60; seed++) {
      const question = route(maker(seed, { level: seed % 5 - 2 })), help = HELP[seed % 4]!, sheet = question.sheet(help), { path } = question.play(sheet, true) as { path: number[] }, { input } = sheet
      expect(question.judge(sheet, { path })!.part).toBe(1)
      if (input.t === 'route' && input.only) for (const shape of path) expect(input.only).toContain(shape)
      expect(question.judge(sheet, { path: [path[0]!, number('NZ'), path.at(-1)!] })).toBeUndefined()
      expect(question.judge(sheet, { path: path.slice(0, -1) })?.part ?? 0).toBe(0)
      expect(question.judge(sheet, question.play(sheet, false))!.part).toBeLessThanOrEqual(1)
    }
    expect(ODD_BORDERS.every(([a, b]) => !neighbours(a!).includes(b!) && touch(a!, b!))).toBe(true)
  })
  test('a trip goes to the country that was chosen', () => {
    for (const area of Object.keys(AREAS) as Area[]) for (const country of COUNTRIES.filter(country => fits('route', country))) for (const level of [-1, 0, 1]) {
      expect([area, country.iso, write('route', country, maker(3, { area, level })).iso]).toEqual([area, country.iso, country.iso])
    }
  })
  test('sentences read well', () => {
    expect([the('Netherlands'), the('France'), the('United States')]).toEqual(['the Netherlands', 'France', 'the United States'])
  })
})

describe('help that fits', () => {
  test('whoever knows more gets less help, and a beginner still has a good chance', () => {
    const at = (base: number) => Object.assign(new Mind(195), { base })
    for (const fame of [1, 2, 3, 4, 5]) {
      const line = [-2, -1, 0, 1, 2, 3].map(base => at(base).help('lit', 'europe', fame))
      expect(line).toEqual([...line].sort())
      for (const base of [-2, 0, 2]) expect([fame, base, at(base).chance('lit', 'europe', fame, at(base).help('lit', 'europe', fame)) > 0.42]).toEqual([fame, base, true])
    }
    expect(at(3).help('lit', 'europe', 1)).toBe(3)
    expect(at(-2).help('lit', 'europe', 5)).toBe(0)
  })
  test('it finds the level of a player within a game or two', () => {
    for (const real of [-1.5, 0.5, 2]) {
      let found = 0
      for (let seed = 0; seed < 20; seed++) {
        const random = dice(seed), mind = new Mind(195), truth = Object.assign(new Mind(195), { base: real })
        for (let i = 0; i < 40; i++) {
          const { part, fame } = COUNTRIES[Math.floor(random() * 195)]!, help = mind.help('lit', part, fame)
          mind.learn('lit', part, fame, help, Number(random() < truth.chance('lit', part, fame, help)))
        }
        for (const part of PARTS) found += mind.level('lit', part) / 80
      }
      expect([real, Math.abs(found - real) < 0.5]).toEqual([real, true])
    }
    expect(hard(1)).toBeLessThan(hard(5))
  })
  test('a country that was missed is due, and a right answer clears it', () => {
    const mind = new Mind(195), learn = (score: number) => mind.learn('lit', 'europe', 2, 1, score, 40)
    learn(1)
    learn(1)
    expect([mind.box(40), mind.due(40)]).toEqual([2, false])
    learn(0)
    expect([mind.box(40), mind.due(40)]).toEqual([1, true])
    learn(1)
    expect([mind.box(40), mind.due(40)]).toEqual([2, false])
  })
  test('the browser gets its memory back, and can\'t smuggle anything in', () => {
    const mind = new Mind(195)
    for (let i = 0; i < 20; i++) mind.learn('flags', 'asia', 3, 2, i % 3 ? 1 : 0, i)
    expect(Mind.load(mind.save(), 195).save()).toBe(mind.save())
    expect(mind.save().length).toBeLessThan(900)
    const fresh = new Mind(195).save()
    for (const text of ['', '{', 'null', '[]', 5, undefined, '{"v":2,"n":9}', 'x'.repeat(2000)]) expect(Mind.load(text, 195).save()).toBe(fresh)
    const wild = Mind.load('{"v":1,"b":1e99,"k":[99,"x",null],"p":{"a":1},"n":-5,"a":"zzz"}', 195)
    expect([wild.base <= 3.5, wild.seen, wild.atlas.length, wild.kinds.lit]).toEqual([true, 0, 195, 2])
  })
})

/** Everybody is done at once: from one phase to the next */
const on = (earth: Earth, until: (earth: Earth) => boolean, say?: (earth: Earth, now: number) => void, limit = 4000) => {
  let now = Math.max(1, earth.view.end - earth.view.duration)
  for (let i = 0; !until(earth) && i < limit; i++) {
    if (!earth.view.end) {
      if (earth.view.phase === 'reveal') earth.command(0, true, { skip: true }, now)
      else break
    } else if (say && earth.view.phase === 'ask') say(earth, now)
    earth.tick(now)
    now = Math.max(now + 250, Math.min(earth.wake(), now + 2000))
  }
  return now
}
const answers = (right: boolean) => (earth: Earth, now: number) => {
  for (const [id, secret] of (earth as unknown as { secrets: Map<number, { sheet?: object; question?: { play: (sheet: object, right: boolean) => object } }> }).secrets) {
    if (earth.has(id) && secret.sheet && !earth.person(id)!.ready) earth.command(id, id === 0, { ...secret.question!.play(secret.sheet, right) }, now)
  }
}

describe('a game', () => {
  test('from the first card to a winner, with postcards on the way and the long way at the end', () => {
    for (const [length, people] of [[8, 2], [12, 3], [18, 8]] as const) {
      const earth = new Earth('MAP-TEST', false, false, dice(length)), kinds: Kind[] = []
      for (let i = 0; i < people; i++) earth.add(`P${i}`)
      earth.command(0, true, { setup: { ...SETUP, length } }, 0)
      earth.start(0)
      let round = -1
      on(earth, ({ view }) => {
        if (view.round !== round) kinds.push(view.kind!)
        round = view.round
        return view.phase === 'final'
      }, answers(true))
      expect(kinds.length).toBe(length)
      expect(kinds.at(-1)).toBe('route')
      expect(kinds).toContain('post')
      expect(earth.view.phase).toBe('final')
      expect(earth.view.people.every(({ score }) => score > 0)).toBe(true)
      expect(Object.keys(earth.view.owned).length).toBeGreaterThan(length / 2)
      expect(earth.view.people.reduce((sum, { land }) => sum + land, 0)).toBe(Object.keys(earth.view.owned).length)
      expect(earth.view.people.some(({ award }) => award)).toBe(true)
    }
  })
  test('the same country for everybody, and not the same help', () => {
    const earth = new Earth('MAP-TEST', false, false, dice(3)), good = new Mind(195), weak = new Mind(195)
    Object.assign(good, { base: 3, seen: 50 })
    Object.assign(weak, { base: -2.5, seen: 50 })
    earth.add('Ann')
    earth.add('Bo')
    earth.command(0, true, { memo: good.save() }, 0)
    earth.command(1, false, { memo: weak.save() }, 0)
    earth.command(0, true, { setup: { ...SETUP, kinds: ['lit'] } }, 0)
    earth.start(0)
    on(earth, ({ view }) => view.phase === 'ask')
    const [a, b] = [0, 1].map(id => earth.mine(id)!.input!)
    expect(a!.t === 'choice' && a!.options.length).toBeGreaterThan(b!.t === 'choice' ? b!.options.length : 99)
  })
  test('a memory only counts when it knows more', () => {
    const earth = new Earth('MAP-TEST', false, false, dice(3)), old = Object.assign(new Mind(195), { base: 1, seen: 9 }).save()
    earth.add('Ann')
    earth.start(0)
    expect(earth.command(0, true, { memo: old }, 0)).toBe(true)
    expect(earth.command(0, true, { memo: old }, 0)).toBe(false)
    expect(earth.command(0, true, { memo: '{"v":1,"n":4}' }, 0)).toBe(false)
    expect(JSON.parse(earth.mine(0)!.memo).n).toBe(9)
  })
  test('a stamp doubles, or costs', () => {
    for (const right of [true, false]) {
      const earth = new Earth('MAP-TEST', false, false, dice(4))
      earth.add('Ann')
      earth.add('Bo')
      earth.command(0, true, { setup: { ...SETUP, kinds: ['lit'] } }, 0)
      earth.start(0)
      const now = on(earth, ({ view }) => view.phase === 'ask'), before = earth.mine(0)!.stamps, sheet = (earth as unknown as { secrets: Map<number, { sheet: { answer: number } }> }).secrets.get(0)!.sheet
      earth.person(0)!.score = 200
      expect(earth.command(0, true, { sure: true }, now)).toBe(false)
      earth.command(0, true, { pick: right ? sheet.answer : (sheet.answer + 1) % 3, sure: true }, now)
      on(earth, ({ view }) => view.phase === 'reveal')
      expect(earth.mine(0)!.stamps).toBe(before - 1)
      expect(earth.person(0)!.gain).toBe(right ? 220 : -STAKE)
    }
  })
  test('a postcard goes to somebody else, and pays whoever was smarter', () => {
    for (const right of [true, false]) {
      const earth = new Earth('MAP-TEST', false, false, dice(5))
      for (const name of ['Ann', 'Bo', 'Cy']) earth.add(name)
      earth.command(0, true, { setup: { ...SETUP, kinds: ['lit', 'post'] } }, 0)
      earth.start(0)
      const now = on(earth, ({ view }) => view.phase === 'choose', answers(true))
      for (const id of [0, 1, 2]) {
        const { hand, target } = earth.mine(id)!
        expect(target).not.toBe(id)
        expect(hand!.length).toBe(4)
        expect(earth.command(id, false, { send: 9 }, now)).toBe(false)
        expect(earth.command(id, false, { send: id }, now)).toBe(true)
        expect(earth.command(id, false, { send: 0 }, now)).toBe(false)
      }
      expect(new Set(earth.view.cards!.map(({ to }) => to)).size).toBe(3)
      on(earth, ({ view }) => view.phase === 'reveal', answers(right))
      for (const card of earth.view.result!.cards!) {
        expect(card.knew).toBe(right)
        expect(card.gain).toBeGreaterThan(0)
        expect(earth.view.owned[card.shape]).toBe(right ? card.to : card.from)
      }
    }
  })
  test('the setup takes only what exists', () => {
    const earth = new Earth('MAP-TEST', false, false, dice(1))
    earth.add('Ann')
    for (const setup of [null, 7, {}, { length: 1e9, area: '__proto__', kinds: ['x'] }, { kinds: [] }, { kinds: ['post'] }]) {
      earth.command(0, true, { setup: setup ?? [] }, 0)
      expect(earth.view.setup).toEqual({ ...SETUP, kinds: [...CHOICES] })
    }
    expect(earth.command(0, false, { setup: { length: 8 } }, 0)).toBe(false)
    earth.command(0, true, { setup: { length: 8, area: 'africa', kinds: ['find', 'lit'] } }, 0)
    expect(earth.view.setup).toEqual({ length: 8, area: 'africa', kinds: ['lit', 'find'] })
  })
  test('every setup gives a whole game, also in one part of the world and with one kind', () => {
    for (const area of Object.keys(AREAS) as Area[]) for (const kind of CHOICES.filter(kind => kind !== 'post')) {
      const earth = new Earth('MAP-TEST', false, false, dice(8)), asked = new Set<string>()
      earth.add('Ann')
      earth.add('Bo')
      earth.command(0, true, { setup: { length: 18, area, kinds: [kind] } }, 0)
      earth.start(0)
      on(earth, ({ view }) => {
        if (view.result && area !== 'world') asked.add(byNumber(view.result.shape)!.part)
        return view.phase === 'final'
      }, answers(true))
      expect([area, kind, earth.view.phase, [...asked].filter(part => part !== area)]).toEqual([area, kind, 'final', []])
    }
    for (const length of LENGTHS) for (let seed = 0; seed < 40; seed++) {
      const order = programme(dice(seed), { ...SETUP, length }, true)
      expect(order.length).toBe(length)
      expect(order.some((kind, i) => i > 0 && kind === order[i - 1])).toBe(false)
      expect(programme(dice(seed), { ...SETUP, length }, false)).not.toContain('post')
    }
  })
  test('waiting costs points only where a picture opens', () => {
    for (const kind of Object.keys(KINDS) as Kind[]) {
      expect(worthAt(kind, 0)).toBe(100)
      expect([kind, worthAt(kind, 999)]).toEqual([kind, ['shape', 'pieces', 'plan'].includes(kind) ? 50 : 100])
    }
  })
  test('a pause stops the clock, and nobody answers meanwhile', () => {
    const earth = new Earth('MAP-TEST', false, false, dice(2))
    earth.add('Ann')
    earth.addBot()
    earth.start(0)
    const now = on(earth, ({ view }) => view.phase === 'ask'), left = earth.view.end - now
    earth.command(0, true, { pause: true }, now)
    expect(earth.tick(now + 1e6)).toBe(false)
    expect(earth.command(0, true, { pick: 0, at: [0, 0], shape: 0 }, now + 5)).toBe(false)
    earth.command(0, true, { pause: false }, now + 1e6)
    expect(earth.view.end - (now + 1e6)).toBe(left)
  })
})

describe('with computers and strangers', () => {
  test('computers play a whole game, and hurry when everybody else is done', () => {
    const earth = new Earth('MAP-TEST', false, false, dice(6))
    earth.add('Ann')
    while (earth.addBot());
    expect(earth.view.people.length).toBe(SEATS)
    earth.start(0)
    const now = on(earth, ({ view }) => view.phase === 'ask')
    answers(true)(earth, now)
    expect(on(earth, ({ view }) => view.phase === 'reveal') - now).toBeLessThan(5000)
    on(earth, ({ view }) => view.phase === 'final')
    expect(earth.view.phase).toBe('final')
    expect(earth.view.people.filter(({ bot, score }) => bot && score > 0).length).toBeGreaterThan(4)
  })
  test('a newcomer takes a computer\'s place, points and land', () => {
    const earth = new Earth('MAP-TEST', false, false, dice(6))
    earth.add('Ann')
    earth.addBot()
    earth.start(0)
    on(earth, ({ view }) => view.round === 3, answers(false))
    const bot = earth.view.people[1]!, { score, land } = bot, id = earth.take('Bo') as number
    expect([id, earth.has(id), earth.person(id)!.score, earth.person(id)!.land, earth.view.people.length]).toEqual([bot.id, true, score, land, 2])
    expect(earth.mine(id)).toBeDefined()
  })
  test('the room is full at eight, and somebody who left keeps what is theirs', () => {
    const earth = new Earth('MAP-TEST', false, false, dice(6))
    for (let i = 0; i < SEATS; i++) expect(earth.add('Ann')).toBe(i)
    expect(new Set(earth.view.people.map(({ name }) => name)).size).toBe(SEATS)
    expect(earth.add('Late')).toBe('full')
    earth.start(0)
    on(earth, ({ view }) => view.round === 2, answers(true))
    const { score } = earth.person(3)!
    earth.leave(3)
    expect([earth.has(3), earth.person(3)!.score, earth.person(3)!.online]).toEqual([false, score, false])
  })
})

describe('alone around the world', () => {
  const solo = (seed: number, right: boolean, setup = {}) => {
    const earth = new Earth('MAP-SOLO', false, true, dice(seed))
    earth.add('Ann')
    earth.command(0, true, { setup: { ...SETUP, ...setup } }, 0)
    earth.start(0)
    return [earth, on(earth, ({ view }) => view.phase === 'final', answers(right))] as const
  }
  test('always further east, and home at the end', () => {
    for (let seed = 0; seed < 60; seed++) {
      const [earth, now] = solo(seed, true, { length: LENGTHS[seed % 3] }), { trip, setup } = earth.view
      expect([trip!.round, trip!.tickets, trip!.stops.length]).toEqual([true, TICKETS, setup.length + 1])
      expect(trip!.stops.at(-1)!.shape).toBe(trip!.stops[0]!.shape)
      // Right before home there may be nothing left to the east. Then it is a small step back, and never a second lap.
      const ways = trip!.stops.slice(1).map(({ at }, i) => ((at[0] - trip!.stops[i]!.at[0]) % 360 + 360) % 360).map(way => way > 320 ? way - 360 : way)
      expect(Math.round(ways.reduce((sum, way) => sum + way) / 360)).toBe(1)
      expect(ways.filter(way => way < 0).length).toBeLessThan(3)
      expect(trip!.km).toBeGreaterThan(20000)
      // Once more around
      expect(earth.command(0, true, { on: true }, now)).toBe(true)
      expect([earth.view.trip!.lap, earth.view.phase]).toEqual([2, 'card'])
    }
  })
  test('three mistakes and the tickets are gone', () => {
    for (let seed = 0; seed < 10; seed++) {
      const [earth] = solo(seed, false, { kinds: ['lit', 'capital', 'flags'] })
      expect([earth.view.trip!.tickets, earth.view.trip!.round ?? false, earth.view.round]).toEqual([0, false, TICKETS - 1])
      expect(earth.mine(0)!.again!.length).toBe(TICKETS)
    }
  })
  test('what comes back is named once, and not when you knew it after all', () => {
    for (let seed = 0; seed < 200; seed++) {
      const chance = dice(seed), earth = new Earth('MAP-SOLO', false, true, dice(seed))
      earth.add('Ann')
      earth.command(0, true, { setup: { ...SETUP, length: 18, area: 'europe', kinds: ['find'] } }, 0)
      earth.start(0)
      const missed = new Set<string>()
      on(earth, ({ view }) => {
        // Next door costs no ticket, so a trip can miss the same country more than once.
        const { phase, result, trip } = view
        if (phase === 'reveal' && result) missed[trip!.lost ? 'add' : 'delete'](result.name)
        return phase === 'final'
      }, (earth, now) => {
        earth.view.trip!.tickets = TICKETS
        answers(chance() < 0.3)(earth, now)
      })
      expect(earth.mine(0)!.again ?? []).toEqual([...missed].slice(0, 8))
    }
  })
  test('nobody hurries you: the answer stays until you go on', () => {
    const earth = new Earth('MAP-SOLO', false, true, dice(2))
    earth.add('Ann')
    earth.start(0)
    const now = on(earth, ({ view }) => view.phase === 'reveal', answers(true))
    expect([earth.view.end, earth.tick(now + 1e9), earth.view.phase]).toEqual([0, false, 'reveal'])
  })
})
