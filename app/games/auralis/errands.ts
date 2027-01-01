import { FOLK, QUESTS, questOf, type Folk, type Quest, type Step } from './content/story'
import { give, learn, put, type Errand, type Hero } from './hero'
import { beastOf } from './content/beasts'
import { gearOf } from './content/items'
import { TOP, goldFor, need } from './rules'

/** Quests: what somebody asks, how far it is, and what it brings. The browser shows with this what the server decides with it. */
export type Deed = { win: string } | { make: 'piece' | 'plus' }

const done = (hero: Hero, id: string) => hero.quests[id] === 1
export const errandOf = (hero: Hero, id: string) => hero.quests[id] as Errand | 1 | undefined
export const isOpen = (hero: Hero, quest: Quest) => hero.quests[quest.id] === undefined && hero.level >= quest.level && (quest.after ?? []).every(id => done(hero, id))
export const running = (hero: Hero) => QUESTS.filter(quest => Array.isArray(hero.quests[quest.id]))
/** What somebody has to ask of you now */
export const offers = (hero: Hero, who: string) => QUESTS.filter(quest => quest.who === who && isOpen(hero, quest))
/** What you can tell them: these are done */
export const ready = (hero: Hero, who: string) => running(hero).filter(quest => (quest.to ?? quest.who) === who && isReady(hero, quest))
/** The next one of theirs that you are still too small for */
export const later = (hero: Hero, who: string) => QUESTS.find(quest => quest.who === who && hero.quests[quest.id] === undefined && hero.level < quest.level && (quest.after ?? []).every(id => done(hero, id)))

const only = (beast: string) => beastOf(beast)?.rank !== 'common'
/** How much of a step is done, out of how much */
export function stepOf(hero: Hero, quest: Quest, i: number): [have: number, of: number] {
  const step: Step = quest.steps[i]!, errand = hero.quests[quest.id]
  if (errand === 1) return 'n' in step ? [step.n, step.n] : [1, 1]
  const counted = errand?.[i] ?? 0
  if (step.do === 'bring') return [Math.min(step.n, hero.stock[step.item] ?? 0), step.n]
  if (step.do === 'go') return [hero.places.includes(step.place) ? 1 : 0, 1]
  // A rare one or a champion counts, also when you were faster than the question.
  if (step.do === 'win') return [Math.min(step.n, only(step.beast) ? hero.won[step.beast] ?? 0 : counted), step.n]
  if (step.do === 'tame') return [Math.min(step.n, Object.values(hero.friends).filter(friend => friend.mine).length - (hero.who === 'warden' ? 1 : 0)), step.n]
  if (step.do === 'make') return [Math.min(step.n, counted), step.n]
  // Talking is the last step, and it ends the quest.
  return [0, 1]
}
export const isReady = (hero: Hero, quest: Quest) => quest.steps.every((step, i) => {
  const [have, of] = stepOf(hero, quest, i)
  return step.do === 'talk' || have >= of
})
export function accept(hero: Hero, id: string): Quest | undefined {
  const quest = questOf(id)
  if (!quest || !isOpen(hero, quest)) return
  hero.quests[id] = quest.steps.map(() => 0)
  return quest
}
/** Something happened. Which quests go on because of it? */
export function happened(hero: Hero, deed: Deed): Quest[] {
  return running(hero).filter((quest) => {
    const errand = hero.quests[quest.id] as Errand
    let moved = false
    quest.steps.forEach((step, i) => {
      if (('win' in deed ? step.do === 'win' && step.beast === deed.win : step.do === 'make' && step.what === deed.make) && (errand[i] ?? 0) < (step as { n: number }).n) {
        errand[i] = (errand[i] ?? 0) + 1
        moved = true
      }
    })
    return moved
  })
}
export interface Thanks { quest: string; xp: number; gold: number; items: [id: string, n: number][]; levels: number; piece?: string }
export const rewardOf = (hero: Pick<Hero, 'level'>, quest: Quest) => ({
  xp: hero.level >= TOP ? 0 : Math.round(need(Math.min(hero.level, quest.level + 2)) * quest.xp), gold: Math.round(goldFor({ rank: 'common' }, quest.level) * 10 * quest.gold)
})
export function finish(hero: Hero, id: string): Thanks | undefined {
  const quest = questOf(id)
  if (!quest || !Array.isArray(hero.quests[id]) || !isReady(hero, quest)) return
  for (const step of quest.steps) if (step.do === 'bring') give(hero, step.item, -step.n)
  hero.quests[id] = 1
  const { xp, gold } = rewardOf(hero, quest), items = quest.items ?? []
  hero.gold += gold
  for (const [item, n] of items) {
    if (gearOf(item)) put(hero, item, 2, true)
    else give(hero, item, n)
  }
  return { quest: id, xp, gold, items, levels: learn(hero, xp) }
}
/** What somebody says when you come up to them: the last that fits */
export const hello = (hero: Hero, { hello }: Folk) => hello.filter(([after]) => !after || done(hero, after)).at(-1)![1]
export const asks = (hero: Hero, { asks }: Folk) => asks.filter(([,, after]) => !after || done(hero, after))
/** Stones that burn again, besides Thorne's */
export const stonesLit = (hero: Hero) => QUESTS.filter(quest => quest.stone && done(hero, quest.id)).map(quest => quest.stone!)
/** The mark above somebody: something to ask, something to thank you for */
export const markOf = (hero: Hero, who: string): '!' | '?' | undefined => ready(hero, who).length ? '?' : offers(hero, who).length ? '!' : undefined
export const folkIn = (zone: string) => FOLK.filter(one => one.zone === zone)
