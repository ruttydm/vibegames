import { beastsOf } from './content/beasts'
import { SLOTS, fits, piecesOf, type ClassId, type Gear } from './content/items'
import { ZONES, type ZoneId } from './content/zones'
import { born, copyOfHero, learned, pointsLeft, rankOf, sideSize, teach, train, type Hero, type HiredHero, type Roll } from './hero'
import { MOST_PLUS, TOP, heartsOf, rarity, wearLevel } from './rules'

/** The regulars of the inn: heroes that were always there, so nobody has to wait for a crowd. */
export const REGULARS: [name: string, who: ClassId, look: 'm' | 'f'][] = [
  ['Bram', 'gladiator', 'm'], ['Sella', 'tidecaller', 'f'], ['Ashwin', 'mage', 'm'], ['Hild', 'warden', 'f'], ['Nerea', 'tidecaller', 'f'], ['Corvin', 'mage', 'm'], ['Tova', 'gladiator', 'f'], ['Rook', 'warden', 'm'],
  ['Ismene', 'mage', 'f'], ['Dario', 'tidecaller', 'm'], ['Vex', 'gladiator', 'm'], ['Linnet', 'warden', 'f'], ['Maud', 'mage', 'f'], ['Orrin', 'tidecaller', 'm'], ['Petra', 'gladiator', 'f'], ['Fenn', 'warden', 'm']
]
/** The best zone for somebody of this level to have gear from */
export const homeOf = (level: number): ZoneId => ZONES.slice(1).filter(zone => zone.from <= level).at(-1)!.id
/** A hero of some level, as they are on the road: gear of the last zone, a beast that likes them, points spent. */
export function readyMade(who: ClassId, look: 'm' | 'f', name: string, level: number, roll: Roll, keen = 0.5): Hero {
  const hero = born(who, look, name, 0), zone = homeOf(level), before = ZONES[Math.max(1, ZONES.findIndex(one => one.id === zone) - 1)]!.id, deep = (level - ZONES.find(one => one.id === zone)!.from) / 6
  hero.level = Math.max(1, Math.min(TOP, Math.round(level)))
  hero.bag = []
  for (const slot of SLOTS) {
    // Not everything is from here yet.
    const from = roll() < 0.35 + deep ? zone : before
    const gear = piecesOf(from).find((item): item is Gear => item.kind === 'gear' && item.slot === slot && !item.gift && fits(item, who) && wearLevel(item) <= level)
    if (gear && (slot === 'weapon' || roll() < 0.3 + level / 6)) hero.worn[slot] = { u: hero.next++, id: gear.id, r: rarity(roll() * (0.8 + keen * 0.2), 'forge'), p: Math.min(MOST_PLUS, Math.round((deep + roll() * 0.8) * (2 + keen * 4))) }
  }
  teach(hero)
  const skills = learned(hero).map(skill => skill.id).filter(id => hero.bar.includes(id))
  for (let i = 0; i < 60; i++) {
    const id = skills[i % skills.length]!
    if (rankOf(hero, id) <= pointsLeft(hero)) train(hero, id)
  }
  const near = [...beastsOf(before), ...beastsOf(zone)].filter(beast => beast.rank === 'common' && beast.level <= level)
  for (let i = 0; i < sideSize(hero) && level > 2 && near.length; i++) {
    const beast = near.splice(Math.floor(roll() * near.length), 1)[0]!
    hero.friends[beast.id] = { tame: 0, mine: 1, stars: level > 12 ? Math.floor(roll() * 3) : 0, bond: Math.round(roll() * level * 5) }
  }
  hero.side = Object.keys(hero.friends).filter(id => hero.friends[id]!.mine).sort((a, b) => heartsOf(hero.friends[b]!.bond!) - heartsOf(hero.friends[a]!.bond!)).slice(0, sideSize(hero))
  return hero
}
/** Steps of this fixed kind of dice give the same hero to everybody who asks in the same hour. */
export function diceOf(seed: number): Roll {
  let x = seed | 0
  return () => {
    x = (x + 0x6D2B79F5) | 0
    let y = Math.imul(x ^ (x >>> 15), x | 1)
    y ^= y + Math.imul(y ^ (y >>> 7), y | 61)
    return ((y ^ (y >>> 14)) >>> 0) / 4294967296
  }
}
export const regular = (i: number, level: number, keen = 0.5): HiredHero => {
  const [name, who, look] = REGULARS[i % REGULARS.length]!
  return copyOfHero(readyMade(who, look, name, level, diceOf(i * 977 + level * 31), keen))
}
