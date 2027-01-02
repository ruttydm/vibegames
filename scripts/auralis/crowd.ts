import { beastsOf } from '../../app/games/auralis/content/beasts'
import type { ClassId } from '../../app/games/auralis/content/items'
import { CHARTS } from '../../app/games/auralis/content/places'
import { ZONES } from '../../app/games/auralis/content/zones'
import { diceOf } from '../../app/games/auralis/regulars'
import type { News } from '../../app/games/auralis/talk'
import { Realm } from '../../server/utils/auralis/realm'
import { Store } from '../../server/utils/auralis/store'
import { seasoned } from './hero'

/**
 * Is the server fast enough for a full world? Puts people in it who walk, hunt, talk and answer the bell, and measures:
 * `bun scripts/auralis/crowd.ts [people] [minutes]`. The clock runs faster here, but the work is the same.
 */
const people = Number(process.argv[2] ?? 200), minutes = Number(process.argv[3] ?? 10)
const time = { now: Date.UTC(2027, 0, 5, 9, 57) }, roll = diceOf(3), said: Record<string, [n: number, bytes: number]> = {}
const realm = new Realm(new Store({ open: false, ask: async () => undefined }), { now: () => time.now, roll })
const send = (news: News) => {
  const one = said[news.t] ??= [0, 0]
  one[0]++
  one[1] += JSON.stringify(news).length
}
const ids: string[] = []
for (let i = 0; i < people; i++) {
  const zone = ZONES[1 + i % 8]!, who = (['mage', 'gladiator', 'tidecaller', 'warden'] as ClassId[])[i % 4]!
  const id = await realm.enter({ send, close: () => {} }, undefined, { do: 'enter', who, look: i % 2 ? 'm' : 'f', name: 'Nobody' + i })
  if (!id) throw new Error(`The world is full at ${i}`)
  Object.assign(realm.players.get(id)!.hero, seasoned(who, 'f', 'Nobody' + i, zone.id, zone.from + 2))
  ids.push(id)
}
const act = async (id: string) => {
  const hero = realm.players.get(id)?.hero, dice = roll()
  if (!hero) return
  const spots = CHARTS[hero.zone]!.places, wild = beastsOf(hero.zone).slice(0, 5)
  if (dice < 0.3) await realm.hear(id, { do: 'go', place: spots[Math.floor(roll() * spots.length)]!.id })
  else if (dice < 0.8 && wild.length) await realm.hear(id, { do: 'hunt', beast: wild[Math.floor(roll() * 3)]!.id })
  else if (dice < 0.9) await realm.hear(id, { do: 'mood', n: 1 })
  else await realm.hear(id, { do: 'bell' })
}
const took: number[] = []
for (let i = 0; i < minutes * 240; i++) {
  time.now += 250
  const began = performance.now()
  // Everybody does something every eight seconds or so.
  for (const id of ids) if (roll() < 1 / 32) await act(id)
  realm.tick()
  took.push(performance.now() - began)
}
took.sort((a, b) => a - b)
const bytes = Object.values(said).reduce((all, one) => all + one[1], 0)
console.log(`${realm.players.size} people for ${minutes} minutes: a tick takes ${(took.reduce((a, b) => a + b) / took.length).toFixed(2)} ms of the 250, 99% under ${took[Math.floor(took.length * 0.99)]!.toFixed(1)}, at most ${took.at(-1)!.toFixed(1)}`)
console.log(`${(bytes / people / minutes / 60 / 1024).toFixed(2)} kB a second for each of them, ${Math.round(process.memoryUsage().rss / 1e6)} MB`)
console.log(Object.entries(said).sort((a, b) => b[1][1] - a[1][1]).map(([t, [n, size]]) => `${t} ${n} (${Math.round(size / 1024)} kB)`).join(', '))
