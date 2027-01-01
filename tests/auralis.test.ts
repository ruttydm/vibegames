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
  const hero = readyMade('mage', 'm', 'Ash', 20, diceOf(9)), text = seal(hero)
  expect(unseal(text)).toEqual(JSON.parse(JSON.stringify(hero)))
  expect(unseal(text.slice(0, -4) + 'AAAA')).toBeUndefined()
  expect(unseal('nonsense')).toBeUndefined()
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
  expect(two.hero.won.ostrich).toBe(one.hero.won.ostrich!)
  // Whoever decides for themselves doesn't follow any more.
  while (two.last('state')!.doing === 'fight') pass(1)
  await two.say({ do: 'go', at: [0.5, 1.2] })
  expect(one.last('party')!.people[1]!.follows).toBeUndefined()
  await two.say({ do: 'part' })
  expect(one.last('party')!.people).toEqual([])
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
  const settle = () => new Promise(resolve => setTimeout(resolve, 60))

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
    await settle()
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
    const { come } = world(database), guest = readyMade('warden', 'f', 'Somebody', 9, diceOf(1)), one = await come('warden', '', people[1], seal(guest))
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
    await settle()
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
    const { come, pass } = world(database), one = await come('tidecaller', '', people[0]), two = await come('tidecaller', '', people[1])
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
    await settle()
    await two.say({ do: 'clans' })
    expect(two.last('clans')!.mine!.points).toBeGreaterThan(0)
    await one.say({ do: 'clan', deed: 'leave' })
    await two.say({ do: 'clans' })
    expect(two.last('clans')!.mine!.people.map(person => person.role)).toEqual(['head'])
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
