import { CHARGING, type News, type Squad, type War } from './engine'
import { ARMIES } from './papers'
import { dark, IDEAS, KINDS, monthName, SITES, spot, STATION, TANKS } from './rules'
import type { Shot } from './view'

/** One thing worth looking at. The lines come one after the other while it lasts. */
interface Scene {
  kind: string
  /** How much it matters: 1 is filling time, 10 is a mine going off. */
  weight: number
  lines: string[]
  /** Where it is, in paces. It may move. */
  x: () => number
  /** How many paces fit in the picture */
  wide: number
  /** Seconds it stays at least and at most */
  least: number
  most: number
  over?: () => boolean
  born: number
}
export interface Chapter { title: string; text: string }

const BLUE = ['Pickles', 'Crumb', 'Biscuit', 'Wobble', 'Tuppence', 'Marrow', 'Bramble', 'Pudding', 'Hobnail', 'Thimble', 'Kettle', 'Parsnip'], REDS = ['Noodle', 'Pretzel', 'Strudel', 'Radish', 'Dumpling', 'Turnip', 'Mustard', 'Pumpernickel', 'Gherkin', 'Button', 'Cabbage', 'Bratwurst']
const MACHINES = ['Gertrude', 'Hortense', 'Mildred', 'Winifred', 'Agatha', 'Brunhilde', 'Ottilie', 'Prudence']
const YEARS: Record<number, string> = {
  1914: 'Over by Christmas',
  1915: 'It was not over by Christmas',
  1916: 'One big push will surely end it',
  1917: 'The line has hardly moved',
  1918: 'Everyone is tired',
  1919: 'This should have been over by now',
  1920: 'What was it about again?',
  1921: 'The factories never sleep',
  1922: 'Somebody has to win this',
  1923: 'Still here'
}
const WEATHER = [
  [['It snows.', 'For a day the whole front is white.'], ['Winter. The spades bounce off the ground.']],
  [['Spring.', 'The snow melts, and the trenches fill up.'], ['Something flowers between the lines. Nobody knows who planted it.']],
  [['Summer. Dry ground.', 'The generals look at their maps again.'], ['Poppies, as far as you can see. Nobody is picking them.']],
  [['It starts to rain.', 'It does not stop for three months.'], ['Autumn. The mud takes boots, horses and tanks.']]
]
const pick = <T>(from: readonly T[]) => from[Math.floor(Math.random() * from.length)]!
const many = (count: number, one: string, more = one + 's') => `${count} ${count === 1 ? one : more}`

/** The TV tells the war as a story: it looks for what matters, goes there, and says a line about it. It only tells what both sides can see. */
export class Teller {
  line = ''
  chapter?: Chapter
  shot: Shot
  private scene?: Scene
  private waiting: Scene[] = []
  private now = 0
  private readonly seen: Record<string, number> = {}
  private shown = 0
  private year = 0
  private card = 0
  private season = -1
  private readonly heroes: (Squad | undefined)[] = [undefined, undefined]
  private readonly met = [0, 0]
  /** The attack that is going on, to count who comes back */
  private push?: { side: number; men: number; fell: number; front: number; lead: string }
  private monster = false

  constructor(private readonly war: War) {
    this.shot = { x: war.long / 2, wide: 1100 }
  }

  /** Every squad has somebody in charge, and every tank a name. */
  name = (s: Squad) => KINDS[s.kind]!.machine ? MACHINES[s.id % MACHINES.length]! : `Sergeant ${(s.side ? REDS : BLUE)[s.id % 12]}`
  private middle = () => (spot(this.war.front(0)) + spot(this.war.front(1))) / 2
  private centre(squads: Squad[]) {
    return squads.length ? squads.reduce((sum, s) => sum + s.x, 0) / squads.length : this.middle()
  }
  private chargers = (side: number) => this.war.squads.filter(s => s.side === side && s.task === CHARGING)

  private add(kind: string, weight: number, lines: string | string[], x: number | (() => number), wide: number, least = 3, most = 6, over?: () => boolean) {
    // The same thing again is less of a story.
    const before = this.seen[kind] ?? -Infinity, stale = this.now - before < 25000 ? 2.5 : this.now - before < 60000 ? 1 : 0
    this.waiting.push({ kind, weight: weight - stale, lines: Array.isArray(lines) ? lines : [lines], x: typeof x === 'number' ? () => x : x, wide, least, most, over, born: this.now })
  }

  tell(news: News, now: number) {
    this.now = now
    const { war } = this, side = 'side' in news ? news.side : 0, army = ARMIES[side]!, other = ARMIES[1 - side]!
    if (news.type === 'fell') {
      if (this.push?.side === news.side) this.push.fell += news.men
    } else if (news.type === 'whistle') {
      const men = this.chargers(side), tank = men.find(s => KINDS[s.kind]!.machine), lead = this.heroes[side]?.task === CHARGING ? this.heroes[side]! : men[0]
      if (!lead) return
      const count = Math.ceil(men.reduce((sum, s) => sum + (KINDS[s.kind]!.machine ? 0 : s.men), 0))
      if (!this.push) this.push = { side, men: count, fell: 0, front: war.front(side), lead: this.name(lead) }
      const over = () => !this.chargers(side).length, where = () => this.centre(this.chargers(side))
      if (tank && !this.monster) {
        this.monster = true
        this.add('monster', 11, [`Something is coming through the smoke.`, `${army} calls it a tank. This one is ${this.name(tank)}.`], () => tank.x, 420, 6, 11, () => tank.gone)
      } else this.add('charge', count > 40 ? 8 : 7, tank ? [`${this.name(tank)} leads the way. ${many(count, 'man', 'men')} walk behind her.`] : pick([[`${this.name(lead)} goes first. ${many(count, 'man', 'men')} go with him.`], ['The whistle.', `${many(count, 'man', 'men')} climb out of a trench.`], [`${army} goes over the top.`, `${this.name(lead)} says not to run. Everybody runs.`]]), where, 560, 4, 14, over)
    } else if (news.type === 'took') {
      const { push } = this, lost = push?.side === side ? Math.round(push.fell) : 0
      this.push = undefined
      this.add('took', 10, lost > 3 ? [`${army} has the trench.`, `It cost ${many(lost, 'man', 'men')}.`] : [`${army} has the trench.`, 'It faces the wrong way, so now they wait for the other side to come back.'], spot(news.slot), 430, 4.5, 7)
    } else if (news.type === 'mine') this.add('mine', 12, [`Somebody had been digging for weeks.`, `There was a trench of ${other} here.`], spot(news.slot), 700, 5, 7)
    else if (news.type === 'plane') this.add('plane', 5, `A plane of ${army} comes in low.`, () => war.planes.find(p => p.side === side)?.x ?? this.middle(), 620, 3, 6, () => !war.planes.some(p => p.side === side))
    else if (news.type === 'airship') this.add('airship', 7, [`An airship of ${army}. Everybody looks up.`, `It is going for ${spotName(war, news.slot, other)}.`], () => war.ships.find(s => s.side === side)?.x ?? spot(news.slot), 680, 5, 12, () => !war.ships.some(s => s.side === side))
    else if (news.type === 'burning') this.add('burning', 11, `The airship is burning. ${other} cheers, and then goes quiet.`, news.x, 560, 4, 6)
    else if (news.type === 'biggun') this.add('biggun', 6, [`Far behind the lines of ${army} somebody pulls a cord.`, `It lands on ${spotName(war, news.slot, other)}.`], spot(news.slot), 560, 5, 8)
    else if (news.type === 'wrecked') this.add('wrecked', 7, `That was a ${SITES[news.kind]!.name.toLowerCase()} of ${army}. It took them months.`, spot(news.slot), 480, 3.5, 5)
    else if (news.type === 'built') {
      const level = war.sites[news.slot]?.level ?? 1, what = SITES[news.kind]!.name.toLowerCase()
      this.add('built', 1.8 + level * 0.5, level > 3 ? `The ${what} of ${army} is the size of a town now.` : level > 1 ? `${army} makes its ${what} bigger.` : `${army} builds a ${what}. They expect to be here for a while.`, spot(news.slot), 460, 3.5, 5)
    } else if (news.type === 'idea') {
      const { name } = IDEAS[news.id]!
      if (news.id === TANKS) this.title('The machine', `${army} has built something that drives over trenches`)
      this.add('idea', 3.5, `${army} has thought of something: ${name.toLowerCase()}.`, spot(war.home(side)), 520, 3.5, 5)
    } else if (news.type === 'guns') this.add('guns', 4.5, pick([`The guns of ${army} start.`, `${other} gets its head down.`, 'You can hear this on the other side of the sea.']), spot(war.front(1 - side)), 520, 3, 6)
    else if (news.type === 'curtain') this.add('guns', 7, `A wall of shells, and ${army} walks right behind it.`, this.middle(), 620, 4, 8)
    else if (news.type === 'gas') this.add('gas', 7, [`A green fog comes out of the trench of ${army}.`, 'It goes where the wind goes.'], () => war.clouds.find(c => c.side === side)?.x ?? this.middle(), 560, 5, 10, () => !war.clouds.length)
    else if (news.type === 'wreck') this.add('wreck', 6, `${army} has lost a tank. The crew walks home.`, news.x, 420, 3, 5)
    else if (news.type === 'stuck') this.add('stuck', 4, `Stuck. In the mud everybody is equal.`, news.x, 380, 3, 5)
    else if (news.type === 'gaveup') this.add('gaveup', 4, 'Somebody has had enough, and puts his hands up.', news.x, 360, 3, 4)
    else if (news.type === 'abandoned') this.add('left', 5, `${army} falls back in the dark. Nobody notices until the morning.`, spot(news.slot), 520, 3.5, 5)
    else if (news.type === 'found') this.add('found', 6, `Two tunnels meet. That was a surprise for everyone.`, spot(news.slot), 420, 3.5, 5)
    else if (news.type === 'truce') {
      this.waiting = []
      this.push = undefined
      this.add('truce', 20, [`${monthName(war.month()).replace('December', 'Christmas Eve')}. Nobody shoots.`, 'Somebody sings. On the other side they know the words.', 'And somebody brought a ball.', 'Tomorrow it goes on. Nobody quite knows why.'], this.middle(), 640, 11, 13, () => !war.truce)
    } else if (news.type === 'naughty') this.add('naughty', 21, `${army} shot at Christmas. There goes the football.`, this.middle(), 620, 4, 5)
    else if (news.type === 'shaky') this.add('shaky', 3, `The letters home from ${army} are getting shorter.`, spot(war.front(side)), 340, 3.5, 5)
  }
  private title(title: string, text: string) {
    this.chapter = { title, text }
    this.card = this.now
  }

  /** Something to look at while nothing happens, which is most of the war. */
  private quiet() {
    const { war } = this, side = Math.random() < 0.5 ? 0 : 1, army = ARMIES[side]!, front = war.front(side), night = dark(war.tick).much > 0.7, months = war.month(), options: (() => void)[] = []
    const add = (kind: string, lines: string | string[], x: number | (() => number), wide: number, most = 6.5) => {
      if (this.now - (this.seen[kind] ?? -Infinity) > 20000) options.push(() => this.add(kind, 4, lines, x, wide, 4, most))
    }
    const hero = this.heroes[side]
    if (hero && !hero.gone) {
      const left = Math.ceil(hero.men)
      add('hero', left >= 6 ? `${this.name(hero)} checks his men. All of them are still here.` : [`${this.name(hero)} started with six.`, `Now there ${left === 1 ? 'is one' : `are ${left}`} left.`], () => hero.x, 300)
    }
    add('nothing', pick([['All quiet.', 'That is what the report will say.'], ['Nobody moves.', 'Everybody waits.'], ['Between the lines it is mostly mud.']]), this.middle(), 760)
    if (months > 6) add('rats', pick(['The rats are doing well.', 'The rats do not take sides.', 'Somebody has given the big one a name.']), this.middle(), 300)
    if (months > 10) add('moved', `In ${many(months, 'month')} the line of ${army} has moved ${many(Math.abs(front - war.home(side) - war.way(side) * war.camp), 'trench', 'trenches')}.`, this.middle(), 1300)
    const sites = war.sites.flatMap((site, slot) => site?.side === side && site.level ? [{ site, slot }] : []), best = [...sites].sort((a, b) => b.site.level - a.site.level)[0]
    if (best) add('town', night ? `Behind the lines of ${army} the lights stay on.` : sites.length > 5 ? `${army} has ${many(sites.length, 'building')} behind the front now. It began with a field.` : `Behind the front ${army} is building.`, spot(best.slot), 640)
    const station = sites.find(({ site }) => site.kind === STATION)
    if (station) add('train', pick(['The train brings new faces.', 'They sing when they get off the train.']), spot(station.slot), 420)
    if ((war.trenches[front]?.level ?? 0) > 2) add('deep', `${army} has beds down there, and a stove. They plan to stay.`, spot(front), 320)
    if (night) add('night', pick(['At night they bring the soup.', 'At night everybody hears things.', 'A star shell. For a moment it is day.']), spot(front), 460)
    options.sort(() => Math.random() - 0.5)[0]?.()
    if (!options.length) this.add('wait', 1, '', this.middle(), 900, 3, 6)
  }

  /** What to show now. */
  step(now: number) {
    this.now = now
    const { war, push } = this, year = 1914 + Math.floor((war.month() + 7) / 12)
    // Christmas goes on into the new year. Nobody wants to hear about that yet.
    if (year !== this.year && !war.truce) {
      this.year = year
      this.title(String(year), YEARS[year] ?? 'And on it goes')
      this.add('chapter', 5, '', this.middle(), 1200, 4, 5)
    }
    if (war.season() !== this.season) {
      const first = this.season < 0
      this.season = war.season()
      if (!first) this.add('season', 4.5, pick(WEATHER[this.season]!), this.middle(), 950, 4.5, 6)
    }
    if (this.chapter && now - this.card > 5200) this.chapter = undefined
    for (const side of [0, 1]) {
      const hero = this.heroes[side]
      // Only whoever was here long enough to be missed
      if (hero?.gone && now - this.met[side]! > 30000 && now - (this.seen.farewell ?? -Infinity) > 45000) this.add('farewell', 6, `Nobody from the squad of ${this.name(hero)} came back.`, hero.x, 380, 4, 6)
      // The one who has been here longest
      if (!hero || hero.gone) {
        this.heroes[side] = war.squads.find(s => s.side === side && !s.gone && s.kind === 0)
        this.met[side] = now
      }
    }
    // Who went, and who came back
    if (push && !this.chargers(push.side).length) {
      this.push = undefined
      const back = Math.max(0, Math.round(push.men - push.fell))
      if (push.men > 5 && push.fell > 2) this.add('back', 7.5, back ? [`${many(push.men, 'man', 'men')} went.`, `${many(back, 'man', 'men')} came back.`] : [`${many(push.men, 'man', 'men')} went.`, 'Nobody came back.'], spot(push.front) + war.way(push.side) * 90, 520, 4.5, 6)
    }
    const { scene } = this, age = scene ? (now - this.shown) / 1000 : Infinity
    this.waiting = this.waiting.filter(s => now - s.born < 6000)
    const next = this.waiting.reduce<Scene | undefined>((best, s) => !best || s.weight > best.weight ? s : best, undefined)
    const done = !scene || age > scene.most || (age > scene.least && !!scene.over?.())
    if (done || (next && ((age > scene.least && next.weight > scene.weight) || next.weight > scene.weight + 3))) {
      if (!next && done) this.quiet()
      const then = next ?? this.waiting.at(-1)
      if (then) {
        this.scene = then
        this.shown = now
        this.seen[then.kind] = now
        this.waiting = this.waiting.filter(s => s !== then)
      }
    }
    const { scene: shows } = this
    if (!shows) return
    const lines = shows.lines, long = Math.max(shows.least, Math.min(shows.most, 2.6 * lines.length)) / lines.length
    this.line = lines[Math.min(lines.length - 1, Math.floor((now - this.shown) / 1000 / long))]!
    const x = shows.x()
    this.shot = { x: Math.min(war.long - 60, Math.max(60, x)), wide: shows.wide }
  }
}
const spotName = (war: War, slot: number, army: string) => war.sites[slot] ? `the ${SITES[war.sites[slot]!.kind]!.name.toLowerCase()} of ${army}` : `the trenches of ${army}`
