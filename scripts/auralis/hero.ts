import { Accounts } from '../../server/utils/accounts'
import { Store } from '../../server/utils/auralis/store'
import { Database } from '../../server/utils/database'
import { beastsOf } from '../../app/games/auralis/content/beasts'
import { fits, piecesOf, type ClassId } from '../../app/games/auralis/content/items'
import { CHARTS } from '../../app/games/auralis/content/places'
import { QUESTS } from '../../app/games/auralis/content/story'
import { ZONES, type ZoneId } from '../../app/games/auralis/content/zones'
import { accept, finish } from '../../app/games/auralis/errands'
import { best, born, give, learn, make, pointsLeft, rankOf, train, wear, win, type Hero } from '../../app/games/auralis/hero'
import { diceOf } from '../../app/games/auralis/regulars'
import { TOP, need, wearLevel } from '../../app/games/auralis/rules'

/**
 * A hero who has been around, to look at the later lands without playing there for hours:
 *
 *   DATABASE_URL=… bun scripts/auralis/hero.ts <name> <password> <mage|gladiator|tidecaller|warden> <m|f> <land> <level>
 *
 * It makes the account when there is none, and puts the hero in the database of this box. Log in on the site to play it.
 */
export function seasoned(who: ClassId, look: 'm' | 'f', name: string, zone: ZoneId, level: number): Hero {
  const roll = diceOf(7), hero = born(who, look, name), here = ZONES.findIndex(one => one.id === zone)
  for (const [i, { id }] of ZONES.slice(0, here + 1).entries()) {
    const past = i < here, next = ZONES[i + 1]?.from ?? TOP
    hero.places.push(...CHARTS[id]!.places.filter(({ kind }) => past || kind === 'folk' || kind === 'road').map(spot => spot.id))
    hero.seen[id] = Array.from({ length: 200 }, (_, n) => n)
    for (const beast of i ? beastsOf(id) : []) if (past || beast.level < level) for (let n = 0; n < 12; n++) win(hero, beast, beast.level, roll)
    while (hero.level < Math.min(level, next)) learn(hero, need(hero.level))
    for (const gear of i ? piecesOf(id) : []) {
      if (gear.kind !== 'gear' || !fits(gear, who) || wearLevel(gear) > hero.level) continue
      const { gold } = hero
      hero.gold = 1e6
      for (const item in hero.stock) give(hero, item, 30)
      make(hero, gear.id, roll)
      hero.gold = gold
    }
    for (const u of best(hero)) wear(hero, u)
    hero.bag = hero.bag.slice(-14)
    for (let n = 0; n < 60 && pointsLeft(hero) > 0; n++) train(hero, [...hero.bar].sort((a, b) => rankOf(hero, a) - rankOf(hero, b))[0]!)
    // A quest can open another one
    for (let n = 0; past && n < 6; n++) for (const quest of QUESTS) {
      if (quest.level > next || !accept(hero, quest.id)) continue
      hero.quests[quest.id] = quest.steps.map(step => 'n' in step ? step.n : 1)
      for (const step of quest.steps) {
        if (step.do === 'bring') give(hero, step.item, step.n)
        if (step.do === 'go' && !hero.places.includes(step.place)) hero.places.push(step.place)
      }
      finish(hero, quest.id)
    }
  }
  hero.stock.healthpotion = 20
  hero.stock.manapotion = 10
  hero.level = level
  hero.gold = 300 * level
  hero.zone = zone
  hero.at = CHARTS[zone]!.places[0]!.at
  hero.hp = hero.mp = 1
  hero.side = Object.keys(hero.friends).filter(id => hero.friends[id]!.mine).slice(-1)
  return hero
}
/** Puts heroes in the database, each on an account with this name and password. */
export async function settle(heroes: { hero: Hero; password: string }[]) {
  const database = new Database(process.env.DATABASE_URL), accounts = new Accounts(database), store = new Store(database)
  await database.start()
  for (const { hero, password } of heroes) {
    await accounts.create(hero.name, password)
    const account = (await database.ask(sql => sql`select id from accounts where name = ${hero.name}`))?.[0]?.id as number | undefined
    if (!account) throw new Error('Nothing was saved: is DATABASE_URL right, and is the name free?')
    await store.drop(account, hero.who)
    await store.lease(account, hero.who, crypto.randomUUID(), () => hero)
  }
  await database.stop()
}

if (import.meta.main) {
  const [name, password, who, look, zone, level] = process.argv.slice(2) as [string, string, ClassId, 'm' | 'f', ZoneId, string]
  await settle([{ hero: seasoned(who, look, name, zone, Number(level)), password }])
  console.log(`${name} the ${who}, level ${level}, waits in ${zone}`)
}
