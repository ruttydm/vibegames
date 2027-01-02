import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import postgres from 'postgres'
import { timeAway } from '../app/games/auralis/away'
import { BEASTS, WORLD_BOSSES, beastOf, beastsOf } from '../app/games/auralis/content/beasts'
import { ITEMS, SHELVES, fits, gearOf, itemOf, piecesOf, type ClassId, type Gear } from '../app/games/auralis/content/items'
import { CHARTS } from '../app/games/auralis/content/places'
import { SKILLS, skillOf } from '../app/games/auralis/content/skills'
import { FOLK, QUESTS, SIGHTS, folkOf, questOf } from '../app/games/auralis/content/story'
import { ZONES } from '../app/games/auralis/content/zones'
import { accept, finish, happened, isReady, offers, stepOf } from '../app/games/auralis/errands'
import { begin, play } from '../app/games/auralis/fight'
import { best, born, fall, give, learn, make, petsFor, planFor, pointsLeft, rankOf, revive, sell, stuffOf, train, upgrade, wear, wildFor, win, type Hero } from '../app/games/auralis/hero'
import { REGULARS, diceOf, readyMade } from '../app/games/auralis/regulars'
import { far, lengthOf, netOf, route } from '../app/games/auralis/roads'
import { NODE_REST, PAIR, REST, TOP, wearLevel } from '../app/games/auralis/rules'
import type { Ask, News } from '../app/games/auralis/talk'
import { Accounts } from '../server/utils/accounts'
import { Database } from '../server/utils/database'
import { Realm, type Line } from '../server/utils/auralis/realm'
import { seal, unseal } from '../server/utils/auralis/seal'
import { Store } from '../server/utils/auralis/store'

const CLASSES: ClassId[] = ['mage', 'gladiator', 'tidecaller', 'warden']

test('everything in the world belongs to something that exists', () => {
  expect(BEASTS.length).toBe(56 + WORLD_BOSSES.length)
  for (const list of [BEASTS, ITEMS, QUESTS, FOLK, Object.values(SKILLS).flat()]) expect(new Set(list.map(one => one.id)).size).toBe(list.length)
  for (const beast of BEASTS) for (const id of beast.drops) expect([beast.id, id, itemOf(id)?.kind]).toEqual([beast.id, id, 'material'])
  for (const quest of QUESTS) {
    for (const who of [quest.who, quest.to ?? quest.who]) expect([quest.id, !!folkOf(who)]).toEqual([quest.id, true])
    for (const id of quest.after ?? []) expect([quest.id, id, !!questOf(id)]).toEqual([quest.id, id, true])
    for (const step of quest.steps) {
      if (step.do === 'win') expect([quest.id, !!beastOf(step.beast)]).toEqual([quest.id, true])
      if (step.do === 'bring') expect([quest.id, !!itemOf(step.item)]).toEqual([quest.id, true])
      if (step.do === 'go') expect([quest.id, !!SIGHTS[step.place]]).toEqual([quest.id, true])
    }
  }
})

test('on every map you can walk from anywhere to anywhere', () => {
  for (const { id } of ZONES) {
    const chart = CHARTS[id]
    if (!chart) continue
    const net = netOf(chart)
    for (const from of chart.places) for (const to of chart.places) {
      if (from === to) continue
      const path = route(net, from.at, to.id)
      expect([from.id, to.id, far(path.at(-1)!, to.at) < 0.01]).toEqual([from.id, to.id, true])
      expect(lengthOf(path)).toBeLessThan(5)
    }
    // A thumb has to find each of them.
    for (const one of chart.places) for (const other of chart.places) if (one !== other && one.kind !== 'road') expect([one.id, other.id, far(one.at, other.at) > 0.055]).toEqual([one.id, other.id, true])
  }
})

/** Somebody who does what you would do, without ever pressing a skill: hunts, makes gear, and tries the champion when it's time. */
function life(who: ClassId, seed: number) {
  const roll = diceOf(seed), hero = born(who, 'm', who, 0), champions: Record<string, number> = {}
  let clock = 0, fights = 0
  const fight = (id: string) => {
    const beast = beastOf(id)!, result = play(begin([planFor(hero, 'a'), ...petsFor(hero, 'a'), ...wildFor(beast, beast.level, { pair: beast.rank === 'common' && roll() < PAIR })], Math.floor(roll() * 1e9))), me = result.actors[0]!
    fights++
    clock += result.t / 1000 + 4
    give(hero, 'healthpotion', me.belt!.health - (hero.stock.healthpotion ?? 0))
    give(hero, 'manapotion', me.belt!.mana - (hero.stock.manapotion ?? 0))
    if (result.over === 'won') {
      win(hero, beast, beast.level, roll, { now: clock * 1000 })
      clock += Math.max(0, 0.85 - me.hp / me.stats.health) / REST
    } else {
      fall(hero)
      clock += 20
    }
    hero.hp = hero.mp = 1
    return result.over === 'won'
  }
  const care = (zone: Gear['zone']) => {
    for (const u of best(hero)) wear(hero, u)
    for (let i = 0; i < 40 && pointsLeft(hero) > 0; i++) train(hero, [...hero.bar].sort((a, b) => rankOf(hero, a) - rankOf(hero, b))[0]!)
    for (const piece of Object.values(hero.worn)) if (piece && piece.p < 5 && gearOf(piece.id)!.zone === zone) upgrade(hero, piece.u, roll)
    if (hero.bag.length > 30) sell(hero, hero.bag.map(piece => piece.u))
    for (const gear of piecesOf(zone)) if (gear.kind === 'gear' && !gear.gift && fits(gear, who) && wearLevel(gear) <= hero.level && (!hero.worn[gear.slot] || gearOf(hero.worn[gear.slot]!.id)!.zone !== zone)) {
      make(hero, gear.id, roll)
      for (const u of best(hero)) wear(hero, u)
    }
    while ((hero.stock.healthpotion ?? 0) < 5 && hero.gold > 40 + 8 * hero.level) {
      hero.gold -= 5 + 2 * hero.level
      give(hero, 'healthpotion', 1)
    }
  }
  for (const [i, { id: zone }] of ZONES.slice(1).entries()) {
    const beasts = beastsOf(zone), commons = beasts.slice(0, 5), champion = beasts[6]!, next = ZONES[i + 2]
    let node = 0, wait = 0
    while (!hero.won[champion.id] || (next && hero.level <= next.from)) {
      care(zone)
      if (clock > node) {
        node = clock + NODE_REST / 1000
        for (const id of stuffOf(zone).slice(3)) give(hero, id, 4)
        clock += 40
      }
      const open = commons.filter(beast => beast.level <= hero.level + 1), fresh = open.find(beast => !hero.won[beast.id])
      fight((fresh ?? open[open.length - 1 - (roll() < 0.45 ? Math.floor(roll() * Math.min(3, open.length)) : 0)] ?? commons[0]!).id)
      if (hero.rare) {
        if (beasts[5]!.level <= hero.level + 2) fight(beasts[5]!.id)
        delete hero.rare
      }
      // After a defeat you hunt a little first.
      if (!hero.won[champion.id] && hero.level >= champion.level - 1 && !commons.some(beast => !hero.won[beast.id]) && wait-- <= 0) {
        champions[champion.id] = (champions[champion.id] ?? 0) + 1
        if (!fight(champion.id)) wait = 8
      }
      if (fights > 3000) throw new Error(`${who} is stuck in ${zone} at level ${hero.level}`)
    }
  }
  return { hero, hours: clock / 3600, fights, champions }
}
test('each class gets from the first ostrich to the end of the story, without a wall on the way', { timeout: 60000 }, () => {
  for (const who of CLASSES) for (const seed of [7, 21]) {
    const { hero, hours, champions } = life(who, seed)
    expect(hero.level).toBeGreaterThanOrEqual(39)
    expect([who, hours > 5 && hours < 14]).toEqual([who, true])
    for (const [id, tries] of Object.entries(champions)) expect([who, id, tries, tries <= 12]).toEqual([who, id, tries, true])
    // Whatever somebody has comes back the same after it was kept.
    expect(revive(JSON.parse(JSON.stringify(hero)))).toEqual(JSON.parse(JSON.stringify(hero)))
  }
})
test('the same fight with the same dice goes the same way', () => {
  const plans = () => [planFor(born('mage', 'f', 'a', 0), 'a'), ...wildFor(beastOf('ostrich')!, 1)], run = (seed: number) => play(begin(plans(), seed)).t
  expect(run(5)).toBe(run(5))
  expect(new Set([1, 2, 3, 4, 5, 6].map(run)).size).toBeGreaterThan(1)
})
test('a quest counts, waits for what it asks, and pays once', () => {
  const hero = born('gladiator', 'f', 'Vera', 0)
  expect(offers(hero, 'thorne').map(quest => quest.id)).toEqual(['start'])
  accept(hero, 'start')
  expect(finish(hero, 'start')?.items).toEqual([['healthpotion', 3]])
  expect(finish(hero, 'start')).toBeUndefined()
  accept(hero, 'steppe1')
  for (let i = 0; i < 4; i++) happened(hero, { win: 'ostrich' })
  expect(stepOf(hero, questOf('steppe1')!, 0)).toEqual([3, 3])
  expect(isReady(hero, questOf('steppe1')!)).toBe(false)
  for (let i = 0; i < 3; i++) happened(hero, { win: 'jackal' })
  learn(hero, 1)
  expect(finish(hero, 'steppe1')?.quest).toBe('steppe1')
  accept(hero, 'steppe2')
  give(hero, 'sweetgrass', 5)
  for (let i = 0; i < 3; i++) happened(hero, { win: 'viper' })
  finish(hero, 'steppe2')
  expect(hero.stock.sweetgrass).toBe(2)
})
test('a night away brings something, and never rare things', () => {
  const hero = readyMade('warden', 'f', 'Hild', 10, diceOf(3))
  hero.hunt = { beast: 'crab', since: 0 }
  const report = timeAway(hero, 20 * 3600000, diceOf(4))!
  expect(report.seconds).toBe(8 * 3600)
  expect(report.wins).toBeGreaterThan(300)
  expect(report.wins).toBeLessThan(1500)
  expect(hero.bag.length).toBe(0)
  expect(hero.rare).toBeUndefined()
  expect(hero.hunt).toBeUndefined()
})
test('a guest’s hero comes back as it was, and nobody can write their own', () => {
  const hero = { ...readyMade('mage', 'm', 'Ash', 20, diceOf(9)), tag: crypto.randomUUID() }, text = seal(hero)
  expect(unseal(text)).toEqual(JSON.parse(JSON.stringify(hero)))
  expect(unseal(text.slice(0, -4) + 'AAAA')).toBeUndefined()
  expect(unseal('nonsense')).toBeUndefined()
})
test('a guest’s hero still comes in after the address of the database changed, when the old one is given', () => {
  const at = (file: string) => JSON.stringify(`${import.meta.dir}/../${file}`), start = `import { seal, unseal } from ${at('server/utils/auralis/seal.ts')}; import { born } from ${at('app/games/auralis/hero.ts')};`
  const run = (code: string, env: Record<string, string>) => Bun.spawnSync([process.execPath, '-e', start + code], { env: { PATH: process.env.PATH!, ...env } }).stdout.toString().trim()
  const sealed = run(`console.log(seal({ ...born('mage', 'f', 'Ann', 0), tag: crypto.randomUUID() }))`, { DATABASE_URL: 'old' }), open = `console.log(unseal('${sealed}')?.name ?? 'nobody')`
  expect([run(open, { DATABASE_URL: 'old' }), run(open, { DATABASE_URL: 'new' }), run(open, { DATABASE_URL: 'new', DATABASE_URL_BEFORE: 'old' })]).toEqual(['Ann', 'nobody', 'Ann'])
})
test('the regulars can look after themselves at any level', () => {
  for (const level of [1, 5, 12, 20, 28, 40]) for (const [name, who, look] of REGULARS.slice(0, 8)) {
    const hero = readyMade(who, look, name, level, diceOf(level * 7)), near = BEASTS.filter(beast => beast.rank === 'common' && beast.level <= Math.max(1, level - 1)).at(-1)!
    const wins = [1, 2, 3, 4, 5].filter(seed => play(begin([planFor(hero, 'a'), ...petsFor(hero, 'a'), ...wildFor(near, near.level)], seed)).over === 'won').length
    expect([name, level, wins >= 3]).toEqual([name, level, true])
  }
})

/** Somebody in the realm, with everything that was said to them */
class Guest implements Line {
  news: News[] = []
  closed = false
  id = ''
  constructor(private realm: Realm) {}
  send = (news: News) => void this.news.push(JSON.parse(JSON.stringify(news)))
  close = () => void (this.closed = true)
  say = (ask: Ask) => this.realm.hear(this.id, ask)
  last = <T extends News['t']>(t: T) => this.news.filter(one => one.t === t).at(-1) as Extract<News, { t: T }> | undefined
  get hero(): Hero {
    return this.realm.players.get(this.id)!.hero
  }
}
const nobody = { open: false, ask: async () => undefined } as unknown as Database
function world(database: Pick<Database, 'ask' | 'open'> = nobody, seed = 5) {
  const time = { now: Date.UTC(2027, 0, 5, 10, 10) }, realm = new Realm(new Store(database), { now: () => time.now, roll: diceOf(seed) })
  const pass = (seconds: number) => {
    for (let i = 0; i < seconds * 4; i++) {
      time.now += 250
      realm.tick()
    }
  }
  const come = async (who: ClassId, name: string, account?: { id: number; name: string }, sealed?: string) => {
    const guest = new Guest(realm)
    guest.id = await realm.enter(guest, account, { do: 'enter', who, look: 'f', name, sealed }) ?? ''
    return guest
  }
  return { time, realm, pass, come }
}
test('walk to the steppe, hunt, and get what it brings', async () => {
  const { come, pass } = world(), one = await come('gladiator', 'Vera')
  expect(one.last('in')!.hero.zone).toBe('town')
  await one.say({ do: 'travel', to: 'arena' })
  expect(one.last('note')!.bad).toBe(1)
  await one.say({ do: 'travel', to: 'steppe' })
  pass(40)
  expect(one.hero.zone).toBe('steppe')
  await one.say({ do: 'hunt', beast: 'ostrich' })
  pass(240)
  expect(one.hero.tally.wins).toBeGreaterThan(4)
  expect(one.last('over')!.won).toBe(true)
  expect(one.hero.level).toBeGreaterThan(1)
  // What the browser was told is what the server has.
  const seen = { ...one.last('in')!.hero } as Record<string, unknown>
  for (const news of one.news) if (news.t === 'hero') {
    Object.assign(seen, news.part)
    for (const key of news.gone ?? []) Reflect.deleteProperty(seen, key)
  }
  for (const key of ['level', 'xp', 'gold', 'bag', 'stock', 'won', 'friends', 'found'] as const) expect(seen[key]).toEqual(JSON.parse(JSON.stringify(one.hero[key])))
  await one.say({ do: 'stop' })
  pass(40)
  const wins = one.hero.tally.wins
  pass(60)
  expect(one.hero.tally.wins).toBe(wins)
})
test('whoever arrives in town gets a spot of their own, on the road', async () => {
  const { come } = world(), { ways } = CHARTS.town!, guests = []
  for (const name of ['Ada', 'Bea', 'Cleo', 'Dora', 'Edda', 'Fay', 'Gwen', 'Hild']) guests.push(await come('mage', name))
  const spots = guests.map(guest => guest.hero.at)
  for (const [i, spot] of spots.entries()) {
    expect(Math.min(...spots.filter((_, other) => other !== i).map(other => far(other, spot)))).toBeGreaterThan(0.06)
    expect(Math.min(...ways.flatMap(way => way.slice(1).flatMap((to, j) => Array.from({ length: 21 }, (_, k) => far(spot, [way[j]![0] + (to[0] - way[j]![0]) * k / 20, way[j]![1] + (to[1] - way[j]![1]) * k / 20])))))).toBeLessThan(0.02)
  }
  // With more people than spots they still get in.
  expect((await come('mage', 'Ines')).hero.zone).toBe('town')
})
test('a guest who reloads goes on with the very same hero, also when their browser has an older one', async () => {
  const { realm, come, pass } = world(), one = await come('mage', 'Vera'), old = seal(one.hero)
  await one.say({ do: 'travel', to: 'steppe' })
  pass(40)
  realm.lost(one.id, one)
  pass(5)
  const two = await come('mage', 'Vera', undefined, old)
  expect([two.id, two.hero.zone]).toEqual([one.id, 'steppe'])
  // And somebody else doesn't see two of them.
  const other = await come('warden', 'Nell')
  await other.say({ do: 'travel', to: 'steppe' })
  pass(40)
  expect(other.last('around')!.people.length).toBe(1)
})
test('friends see each other, walk together and share a fight', async () => {
  const { come, pass } = world(), one = await come('gladiator', 'Vera'), two = await come('tidecaller', 'Nell')
  pass(1)
  expect(one.last('around')!.people.map(other => other.name)).toEqual(['Nell'])
  await one.say({ do: 'invite', id: two.id })
  expect(two.last('asked')!.name).toBe('Vera')
  await two.say({ do: 'yes', id: one.id })
  expect(one.last('party')!.people.map(mate => mate.name)).toEqual(['Vera', 'Nell'])
  await one.say({ do: 'travel', to: 'steppe' })
  pass(45)
  expect(two.hero.zone).toBe('steppe')
  await one.say({ do: 'hunt', beast: 'ostrich' })
  pass(150)
  expect(one.last('fight')!.fight.actors.filter(actor => actor.kind === 'hero').length).toBe(2)
  // The party sees how far each of them is by now.
  expect(one.hero.level).toBeGreaterThan(1)
  expect(one.last('party')!.people.map(mate => mate.level)).toEqual([one.hero.level, two.hero.level])
  expect(two.hero.won.ostrich).toBe(one.hero.won.ostrich!)
  // Whoever decides for themselves doesn't follow any more.
  while (two.last('state')!.doing === 'fight') pass(1)
  await two.say({ do: 'go', at: [0.5, 1.2] })
  expect(one.last('party')!.people[1]!.follows).toBeUndefined()
  await two.say({ do: 'part' })
  expect(one.last('party')!.people).toEqual([])
})
test('a party that moves to a new version finds each other there, and hunts on', async () => {
  const old = world(), one = await old.come('gladiator', 'Vera'), two = await old.come('tidecaller', 'Nell')
  await one.say({ do: 'invite', id: two.id })
  await two.say({ do: 'yes', id: one.id })
  await one.say({ do: 'travel', to: 'steppe' })
  old.pass(45)
  await one.say({ do: 'hunt', beast: 'ostrich' })
  old.pass(60)
  const before = one.last('party')!.people.map(({ id: _, ...mate }) => mate)
  expect(before.map(mate => mate.name)).toEqual(['Vera', 'Nell'])
  expect(await old.realm.close()).toBe(true)
  const sealed = [one, two].map(guest => guest.last('sealed')!.data)
  expect([one, two].map(guest => guest.last('gone')!.why)).toEqual(['moved', 'moved'])
  // Whoever walks along is there first.
  const fresh = world()
  fresh.time.now = old.time.now + 5000
  const nell = await fresh.come('tidecaller', '', undefined, sealed[1])
  expect(nell.last('party')).toBeUndefined()
  const vera = await fresh.come('gladiator', '', undefined, sealed[0])
  for (const guest of [nell, vera]) expect(guest.last('party')!.people.map(({ id: _, ...mate }) => mate)).toEqual(before)
  fresh.pass(40)
  expect(vera.last('fight')!.fight.actors.filter(actor => actor.kind === 'hero').length).toBe(2)
  // Much later it's over.
  const late = world()
  late.time.now = old.time.now + 5 * 60000
  for (const [i, who] of (['gladiator', 'tidecaller'] as const).entries()) expect((await late.come(who, '', undefined, sealed[i])).last('party')).toBeUndefined()
})
test('the bell rings every hour, and one person is enough', async () => {
  const { come, pass, time } = world(), one = await come('mage', 'Ash')
  time.now = Date.UTC(2027, 0, 5, 10, 54, 58)
  await one.say({ do: 'here' })
  pass(5)
  expect(one.last('bell')).toBeDefined()
  await one.say({ do: 'bell' })
  pass(310)
  expect(one.last('fight')!.fight.kind).toBe('boss')
  expect(one.last('fight')!.fight.actors.filter(actor => actor.kind === 'hero').length).toBe(5)
  pass(240)
  expect(one.last('over')!.kind).toBe('boss')
  expect(one.last('over')!.won).toBe(true)
  expect(one.hero.bag.length).toBe(1)
  expect(one.last('quiet')).toBeDefined()
})
test('a duel in the arena, and one with a friend', async () => {
  const { come, pass, realm } = world(), one = await come('mage', 'Ash'), two = await come('warden', 'Hild')
  for (const guest of [one, two]) realm.players.get(guest.id)!.hero = readyMade(guest.hero.who, 'f', guest.hero.name, 12, diceOf(2))
  await one.say({ do: 'games' })
  const rival = one.last('games')!.rivals[0]!
  await one.say({ do: 'duel', id: rival.id })
  pass(200)
  const over = one.last('over')!
  expect(over.kind).toBe('duel')
  expect(over.won ? over.favour![1] > over.favour![0] : over.favour![1] < over.favour![0]).toBe(true)
  expect(one.hero.stock.laurels).toBeGreaterThan(0)
  await one.say({ do: 'dare', id: two.id })
  await two.say({ do: 'yes', id: one.id })
  pass(200)
  expect([one.last('over')!.won, two.last('over')!.won].sort()).toEqual([false, true])
  expect([one.last('over')!.kind, two.last('over')!.kind]).toEqual(['dare', 'dare'])
})
test('a guest keeps their hero, and it hunts on while they are away', async () => {
  const { come, pass, time, realm } = world(), one = await come('gladiator', 'Vera')
  await one.say({ do: 'travel', to: 'steppe' })
  pass(40)
  await one.say({ do: 'hunt', beast: 'ostrich' })
  pass(130)
  const kept = one.last('sealed')!.data
  realm.lost(one.id, one)
  pass(90)
  expect(realm.players.size).toBe(0)
  time.now += 3600000
  const again = await come('gladiator', 'Vera', undefined, kept)
  expect(again.last('away')!.report.wins).toBeGreaterThan(20)
  expect(again.hero.won.ostrich).toBeGreaterThan(20)
})
test('nonsense changes nothing, whatever it is called', async () => {
  const { come, pass, realm } = world(), one = await come('mage', 'Vera'), before = JSON.stringify([one.hero.bag, one.hero.worn, one.hero.rules, one.hero.gold, one.hero.stock])
  for (const word of ['constructor', '__proto__', 'toString', undefined, null, -7, {}, ['mage']]) {
    for (const ask of [{ do: 'doff', slot: word }, { do: 'rules', list: [[one.hero.bar[0], word]] }, { do: 'say', n: word }, { do: 'mood', n: 'length' }, { do: 'train', id: word }, { do: 'feed', id: word, food: word }, { do: 'sellstuff', id: word, n: 1 }, { do: 'apply', id: word }, { do: 'laurels', id: word }, { do: 'hire', id: word }, { do: 'duel', id: word }, { do: 'use', what: word }, { do: word }]) await one.say(ask as never)
    expect(await realm.enter(one, undefined, { do: 'enter', who: word as never, look: 'm', name: 'Nobody' })).toBeUndefined()
    expect(await realm.forget(1, word as never)).toBe(false)
  }
  pass(3)
  expect(JSON.stringify([one.hero.bag, one.hero.worn, one.hero.rules, one.hero.gold, one.hero.stock])).toBe(before)
  expect([realm.players.size, one.last('say')]).toEqual([1, undefined])
})
test('what somebody drinks in a fight is gone, also when they run, and what they buy meanwhile stays', async () => {
  const { come, pass, realm } = world(), one = await come('mage', 'Vera')
  await one.say({ do: 'travel', to: 'steppe' })
  pass(40)
  for (const ending of ['run', 'stay', 'leave']) {
    Object.assign(one.hero, { gold: 1000, sip: 0, stock: { healthpotion: 5 }, hp: 1 })
    await one.say({ do: 'hunt', beast: 'ostrich' })
    for (let i = 0; i < 40 && !realm.players.get(one.id)!.battle; i++) pass(1)
    const { hero } = one, me = realm.players.get(one.id)!.battle!.fight.actors.find(actor => actor.id === one.id)!
    await one.say({ do: 'buy', id: 'healthpotion', n: 3 })
    me.belt!.health -= 2
    if (ending === 'run') await one.say({ do: 'flee' })
    else if (ending === 'stay') {
      await one.say({ do: 'stop' })
      pass(60)
    } else await realm.close()
    expect([ending, hero.stock.healthpotion]).toEqual([ending, 6])
  }
})
test('one fight that breaks is only the problem of who is in it', async () => {
  const { come, pass, realm } = world(), quiet = console.error, one = await come('mage', 'Vera'), two = await come('warden', 'Nell')
  for (const guest of [one, two]) await guest.say({ do: 'travel', to: 'steppe' })
  pass(40)
  for (const guest of [one, two]) await guest.say({ do: 'hunt', beast: 'ostrich' })
  for (let i = 0; i < 60 && !realm.players.get(one.id)!.battle; i++) pass(1)
  realm.players.get(one.id)!.battle!.fight.actors = undefined as never
  console.error = () => {}
  pass(120)
  console.error = quiet
  expect([one.last('over')!.won, realm.players.get(one.id)!.battle]).toEqual([false, undefined])
  expect(two.hero.won.ostrich).toBeGreaterThan(0)
})
test('a line that another tab took over has nothing to say any more', async () => {
  const { come, realm } = world(), one = await come('mage', 'Vera'), two = await come('mage', 'Vera', undefined, seal(one.hero))
  two.hero.gold = 500
  await realm.hear(one.id, { do: 'buy', id: 'healthpotion', n: 1 }, one)
  expect(two.hero.gold).toBe(500)
  await realm.hear(two.id, { do: 'buy', id: 'healthpotion', n: 1 }, two)
  expect(two.hero.gold).toBeLessThan(500)
})

const url = process.env.DATABASE_URL
describe.skipIf(!url)('with a database', () => {
  const schema = 'test_' + crypto.randomUUID().slice(0, 8)
  let sql: postgres.Sql, database: Database, accounts: Accounts
  const people: { id: number; name: string }[] = []
  beforeAll(async () => {
    sql = postgres(url!, { max: 1, onnotice: () => {}, connection: { search_path: schema } })
    await sql`create schema ${sql(schema)}`
    database = new Database(url, { schema })
    await database.start()
    accounts = new Accounts(database)
    for (const name of ['Vera', 'Nell', 'Ash']) {
      const made = await accounts.create(name, 'nine lives of a cat')
      if (typeof made === 'string') throw new Error(made)
      people.push(made.account)
    }
  })
  afterAll(async () => {
    await database.stop()
    await sql`drop schema ${sql(schema)} cascade`
    await sql.end()
  })
  /** A database that is away when we say so, and that tells how many questions it had at once */
  const shaky = () => {
    const line = {
      away: false, most: 0, now: 0,
      get open() {
        return !line.away
      },
      ask: async (work: never) => {
        if (line.away) return
        line.most = Math.max(line.most, ++line.now)
        return database.ask(work).finally(() => line.now--)
      }
    }
    return line as typeof line & Pick<Database, 'ask' | 'open'>
  }
  /** Waits for what the database still has to do, and longer when the machine is busy */
  const settle = async (done = () => true) => {
    await new Promise(resolve => setTimeout(resolve, 60))
    for (const late = Date.now() + 5000; !done() && Date.now() < late;) await new Promise(resolve => setTimeout(resolve, 20))
  }

  test('a hero is there again after the server stopped, and only one server has it', async () => {
    const first = world(database), one = await first.come('mage', '', people[0])
    one.hero.gold = 777
    await first.realm.close()
    expect(one.last('gone')!.why).toBe('moved')
    const second = world(database), two = await second.come('mage', '', people[0])
    expect(two.hero.gold).toBe(777)
    expect(two.hero.name).toBe('Vera')
    // A third server opens it: the second finds out when it saves.
    const third = world(database), three = await third.come('mage', '', people[0])
    two.hero.gold = 1
    await two.say({ do: 'manual', on: true })
    second.pass(61)
    await settle(() => !second.realm.players.size)
    expect(two.last('gone')!.why).toBe('elsewhere')
    expect(second.realm.players.size).toBe(0)
    await third.realm.close()
    expect(await new Store(database).list(people[0]!.id).then(list => list![0]!.gold)).toBe(777)
    expect(three.closed).toBe(true)
  })
  test('another tab takes over in the same server', async () => {
    const { come, realm } = world(database), one = await come('mage', '', people[0]), two = await come('mage', '', people[0])
    expect(one.last('gone')!.why).toBe('elsewhere')
    expect(two.id).toBe(one.id)
    expect(realm.players.size).toBe(1)
  })
  test('a guest who makes an account takes their hero along', async () => {
    const { come } = world(database), guest = { ...readyMade('warden', 'f', 'Somebody', 9, diceOf(1)), tag: crypto.randomUUID() }, one = await come('warden', '', people[1], seal(guest))
    expect([one.hero.level, one.hero.name]).toEqual([9, 'Nell'])
    expect(Object.values(one.hero.worn).every(piece => piece!.b === 1)).toBe(true)
  })
  test('selling to each other: nothing is made and nothing gets lost', async () => {
    const { come, pass } = world(database), one = await come('gladiator', '', people[0]), two = await come('gladiator', '', people[1])
    for (const guest of [one, two]) Object.assign(guest.hero, { level: 10, gold: 1000 })
    one.hero.bag.push({ u: 90, id: 'beach-ring', r: 2, p: 3 })
    await one.say({ do: 'offer', u: 90, price: 400 })
    expect(one.hero.bag.length).toBe(0)
    expect(one.last('market')!.mine.length).toBe(1)
    await two.say({ do: 'market' })
    const offer = two.last('market')!.offers[0]!
    expect([offer.seller, offer.price, offer.piece!.r]).toEqual(['Vera', 400, 2])
    two.hero.gold = 100
    await two.say({ do: 'take', id: offer.id })
    expect([two.hero.gold, two.hero.bag.length]).toEqual([100, 0])
    two.hero.gold = 1000
    await Promise.all([two.say({ do: 'take', id: offer.id }), two.say({ do: 'take', id: offer.id })])
    expect([two.hero.gold, two.hero.bag.length]).toEqual([600, 1])
    pass(61)
    await settle(() => !!one.last('note'))
    expect(one.hero.gold).toBe(1380)
    expect(one.last('note')!.text).toContain('380')
    // Your own comes back for nothing.
    give(one.hero, 'coral', 8)
    await one.say({ do: 'offer', id: 'coral', n: 8, price: 50 })
    expect(one.hero.stock.coral).toBeUndefined()
    await one.say({ do: 'back', id: one.last('market')!.mine[0]!.id })
    expect([one.hero.stock.coral, one.hero.gold]).toEqual([8, 1380])
  })
  test('a clan: start one, join, work for it, and leave the light to somebody', async () => {
    const base = shaky(), { come, pass, realm } = world(base), one = await come('tidecaller', '', people[0])
    let two = await come('tidecaller', '', people[1])
    for (const guest of [one, two]) Object.assign(guest.hero, { level: 10, gold: 1000 })
    await one.say({ do: 'clan', deed: 'found', name: 'The Late Lions', crest: 3 })
    expect(one.hero.gold).toBe(500)
    expect(one.last('clans')!.mine!.name).toBe('The Late Lions')
    await two.say({ do: 'clan', deed: 'found', name: 'the late lions', crest: 3 })
    expect(two.hero.gold).toBe(1000)
    await two.say({ do: 'clan', deed: 'join', id: one.last('clans')!.mine!.id })
    expect(two.last('clans')!.mine!.people.length).toBe(2)
    await two.say({ do: 'travel', to: 'steppe' })
    pass(40)
    await two.say({ do: 'hunt', beast: 'ostrich' })
    pass(61)
    const earned = async (guest: typeof one, least: number) => {
      for (const late = Date.now() + 5000; ;) {
        await settle()
        await guest.say({ do: 'clans' })
        const { points } = guest.last('clans')!.mine!
        if (points >= least || Date.now() > late) return points
      }
    }
    const points = await earned(two, 1)
    expect(points).toBeGreaterThan(0)
    // What they did while the database was away, or just before they went, counts as well.
    for (const guest of [one, two]) realm.players.get(guest.id)!.work = 7
    base.away = true
    pass(61)
    await settle()
    base.away = false
    realm.players.get(two.id)!.work = 5
    realm.lost(two.id, two)
    pass(50)
    expect(await earned(one, points + 19)).toBeGreaterThanOrEqual(points + 19)
    two = await come('tidecaller', '', people[1])
    await settle()
    await one.say({ do: 'clan', deed: 'leave' })
    await two.say({ do: 'clans' })
    expect(two.last('clans')!.mine!.people.map(person => person.role)).toEqual(['head'])
  })
  test('a question that makes no sense is nobody else’s problem', async () => {
    for (const wrong of [undefined, () => 1, 'x'.repeat(50), 1e99]) expect(await database.ask(sql => sql`select * from auralis_heroes where account = ${wrong as never}`)).toBeUndefined()
    expect(await database.ask(() => {
      throw new TypeError('oops')
    })).toBeUndefined()
    expect(database.open).toBe(true)
  })
  test('a guest’s hero moves into an account once, and never again', async () => {
    const { come, realm } = world(database), sealed = seal({ ...readyMade('mage', 'f', 'Somebody', 20, diceOf(1)), gold: 9000, tag: crypto.randomUUID() }), one = await come('mage', '', people[2], sealed)
    // The browser lets go of it, or somebody would play on with a copy that can never move in.
    expect([one.hero.level, one.hero.gold, one.hero.tag, one.last('sealed')!.data]).toEqual([20, 9000, undefined, ''])
    await realm.forget(people[2]!.id, 'mage')
    const again = await come('mage', '', people[2], sealed)
    expect([again.hero.level, again.hero.gold < 1000, again.last('sealed')!.data]).toEqual([1, true, ''])
    await realm.forget(people[2]!.id, 'mage')
    // Without asking for a new one there is none.
    const guest = new Guest(realm)
    expect(await realm.enter(guest, people[2], { do: 'enter', who: 'mage', sealed })).toBeUndefined()
    expect(guest.last('heroes')!.list).toEqual([])
    expect(unseal(seal(readyMade('mage', 'f', 'Somebody', 20, diceOf(1))))).toBeUndefined()
  })
  test('two tabs at the same moment are one hero, and it stays', async () => {
    const { come, pass, realm } = world(database), [one, two] = await Promise.all([come('mage', '', people[2]), come('mage', '', people[2])])
    expect([two.id, realm.players.size]).toEqual([one.id, 1])
    pass(61)
    await settle(() => realm.players.size === 1 && (one.closed || two.closed))
    expect(realm.players.size).toBe(1)
    const [gone, here] = one.closed ? [one, two] : [two, one]
    expect([gone.closed, here.closed]).toEqual([true, false])
    // The first one was logged out afterwards. That says nothing about the other.
    realm.dismiss(one.id, 'out', gone)
    expect(here.closed).toBe(false)
    realm.dismiss(one.id, 'out', here)
    expect(here.last('gone')!.why).toBe('out')
    pass(2)
    expect(realm.players.size).toBe(0)
  })
  test('nobody loses anything while the database is away', async () => {
    const base = shaky(), { come, pass, realm } = world(base), one = await come('mage', '', people[2]), two = await come('warden', '', people[1])
    base.away = true
    one.hero.gold = 4321
    two.hero.gold = 1234
    realm.lost(one.id, one)
    pass(50)
    await settle(() => realm.players.size === 1)
    expect([realm.players.size, realm.awake]).toEqual([1, true])
    // A newer version is live, but nobody goes there with half a hero.
    expect(await realm.close()).toBe(false)
    expect([realm.players.size, two.closed]).toEqual([1, false])
    const early = new Guest(realm)
    expect(await realm.enter(early, people[2], { do: 'enter', who: 'mage' })).toBeUndefined()
    expect(early.last('gone')!.why).toBe('shut')
    base.away = false
    expect((await come('mage', '', people[2])).hero.gold).toBe(4321)
    expect(await realm.close()).toBe(true)
    expect([two.last('gone')!.why, realm.awake]).toEqual(['moved', false])
    expect((await new Store(database).list(people[1]!.id))!.find(hero => hero.who === 'warden')!.gold).toBe(1234)
  })
  test('what we gave up on doesn’t happen after all', async () => {
    const hasty = new Database(url, { schema, patience: 1500, pause: 100 }), info = console.info
    console.info = () => {}
    await hasty.start()
    const { come, realm } = world(hasty), one = await come('gladiator', '', people[0]), two = await come('gladiator', '', people[1])
    for (const guest of [one, two]) Object.assign(guest.hero, { level: 10, gold: 1000, bag: [] })
    const ring = { id: 'beach-ring', r: 2 as const, p: 3 }, count = async () => (await sql`select count(*)::int as n from auralis_market where data->'piece'->>'id' = 'beach-ring'`)[0]!.n
    one.hero.bag.push({ u: 90, ...ring })
    /** Holds on to a table until well after everybody gave up */
    const stuck = (work: () => Promise<unknown>) => sql.begin(async (sql) => {
      await sql`lock table auralis_heroes`
      await work()
    })
    await stuck(() => one.say({ do: 'offer', u: 90, price: 400 }) as Promise<unknown>)
    await Bun.sleep(400)
    await settle(() => hasty.open)
    expect([one.hero.bag.length, await count()]).toEqual([1, 0])
    await one.say({ do: 'offer', u: one.hero.bag[0]!.u, price: 400 })
    expect([one.hero.bag.length, await count()]).toEqual([0, 1])
    await two.say({ do: 'market' })
    const { id } = two.last('market')!.offers.find(offer => offer.piece?.id === 'beach-ring')!
    await stuck(() => two.say({ do: 'take', id }) as Promise<unknown>)
    await Bun.sleep(400)
    await settle(() => hasty.open)
    expect([two.hero.bag.length, two.hero.gold, await count()]).toEqual([0, 1000, 1])
    await two.say({ do: 'take', id })
    expect([two.hero.bag.length, two.hero.gold, await count()]).toEqual([1, 600, 0])
    await realm.close()
    await hasty.stop()
    console.info = info
  })
  test('somebody who keeps pressing waits for themselves, and not everybody for them', async () => {
    const base = shaky(), { come, realm } = world(base), one = await come('gladiator', '', people[0])
    await settle(() => !base.now && !realm.players.get(one.id)!.waits)
    base.most = 0
    await Promise.all(Array.from({ length: 25 }, () => one.say({ do: 'market' })))
    expect(base.most).toBe(1)
    expect(one.news.filter(news => news.t === 'market').length).toBe(4)
    await one.say({ do: 'market' })
    expect(one.news.filter(news => news.t === 'market').length).toBe(5)
  })
  test('hiring somebody real: they get their share, or nobody paid', async () => {
    const other = world(database), them = await other.come('tidecaller', '', people[1])
    them.hero.level = 10
    await other.realm.close()
    const base = shaky(), { come, realm } = world(base), one = await come('gladiator', '', people[0])
    Object.assign(one.hero, { level: 10, gold: 5000 })
    await one.say({ do: 'inn' })
    const real = one.last('inn')!.list.find(one => one.real && one.name === 'Nell')!
    base.away = true
    await one.say({ do: 'hire', id: real.id })
    expect([one.hero.gold, one.hero.ally]).toEqual([5000, undefined])
    base.away = false
    await one.say({ do: 'hire', id: real.id })
    expect([one.hero.gold, one.hero.ally!.name]).toEqual([5000 - real.price, 'Nell'])
    expect((await sql`select data from auralis_letters where account = ${people[1]!.id}`).some(({ data }) => data.text === 'hired' && data.gold > 0)).toBe(true)
    await realm.close()
  })
  test('deleting an account deletes its heroes too', async () => {
    const { come, realm } = world(database)
    await come('mage', '', people[2])
    await realm.close()
    await sql`delete from accounts where id = ${people[2]!.id}`
    expect((await sql`select 1 from auralis_heroes where account = ${people[2]!.id}`).length).toBe(0)
  })
})
test('every skill and every class has what it takes', () => {
  for (const who of CLASSES) {
    expect(SKILLS[who].length).toBe(9)
    for (const { id } of SKILLS[who]) expect(skillOf(id)).toBeDefined()
  }
  expect(TOP).toBe(40)
  for (const { id } of ZONES.slice(1)) expect(SHELVES[id]!.materials.length).toBe(5)
})
