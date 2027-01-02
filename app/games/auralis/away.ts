import { beastOf } from './content/beasts'
import { begin, play } from './fight'
import { give, petsFor, planFor, wildFor, win, type Hero, type Loot, type Roll } from './hero'
import { happened } from './errands'
import { AWAY, PAIR, REST } from './rules'

/** What happened while nobody was looking */
export interface Report { beast: string; seconds: number; wins: number; falls: number; xp: number; gold: number; items: [id: string, n: number][]; pieces: number; levels: number; tamed: string[] }
const SAMPLES = 5
/** Between two fights: the walk, and getting your breath back */
export const pause = (left: number) => 3 + Math.max(0, 0.8 - left) / REST
/**
 * Somebody left while hunting, so their hero hunted on, at half the speed. A few fights are played for real; the rest went like
 * those. It stops when the hunt goes badly, so nobody comes home to a hundred defeats.
 */
export function timeAway(hero: Hero, now: number, roll: Roll): Report | undefined {
  const { hunt } = hero, beast = hunt && beastOf(hunt.beast)
  delete hero.hunt
  const seconds = hunt ? Math.min(AWAY.most, (now - hunt.since) / 1000) : 0
  if (!beast || beast.rank !== 'common' || seconds < AWAY.least) return
  let used = 0, won = 0, potions = 0
  for (let i = 0; i < SAMPLES; i++) {
    const fight = play(begin([planFor({ ...hero, hp: 0.85, mp: 0.9 }, 'me', { belt: false }), ...petsFor(hero, 'me'), ...wildFor(beast, beast.level, { pair: roll() < PAIR })], Math.floor(roll() * 2 ** 31)))
    const me = fight.actors[0]!
    used += fight.t / 1000 + (fight.over === 'won' ? pause(me.hp / me.stats.health) : 60)
    if (fight.over === 'won') won++
    else potions++
  }
  const report: Report = { beast: beast.id, seconds: Math.round(seconds), wins: 0, falls: 0, xp: 0, gold: 0, items: [], pieces: 0, levels: 0, tamed: [] }
  const fights = Math.floor(seconds * AWAY.rate / (used / SAMPLES)), wins = Math.round(fights * won / SAMPLES), got: Record<string, number> = {}
  report.falls = Math.min(fights - wins, potions ? Math.max(1, Math.round(potions * fights / SAMPLES)) : 0)
  for (let i = 0; i < wins; i++) {
    const loot: Loot = win(hero, beast, beast.level, roll, { away: true, now })
    happened(hero, { win: beast.id })
    report.wins++
    report.xp += loot.xp
    report.gold += loot.gold
    report.levels += loot.levels
    for (const [id, n] of loot.items) got[id] = (got[id] ?? 0) + n
    if (loot.tamed) report.tamed.push(loot.tamed)
  }
  // A pile of the same is worth less to you than to a merchant, so nobody needs more than this at home.
  report.items = Object.entries(got).sort((a, b) => b[1] - a[1])
  for (const [id] of report.items) if ((hero.stock[id] ?? 0) > 999) give(hero, id, 999 - hero.stock[id]!)
  hero.tally.seconds += Math.round(seconds)
  hero.hp = hero.mp = 1
  return report
}
