import type { Crew, Dig } from './engine'
import { far } from './math'
import { CONCRETE, DEAD, EARTH, GIFTS, GUNS, HABITS, HB, P, PAIRS, PARTS, RATE, T, THROWS, WOOD, Z } from './rules'

/** A picture for every habit, out of what the game has already */
const SIGNS: Record<string, string> = {
  left: 'weapon:spade', mole: 'own:ditch', magpie: 'own:tooth', mule: 'own:wood', owl: 'own:moon', pyro: 'own:fire', boots: 'own:water', butter: 'own:petrol', tidy: 'own:dead', patient: 'own:spot',
  restless: 'own:pair', loud: 'built:bell', hinges: 'gate', recycler: 'own:scrap', arms: 'own:rake', grudge: 'own:jaws', last: 'own:heart', warm: 'built:kitchen', plumber: 'built:pump', static: 'turret:coil'
}
export const sign = (habit: number) => SIGNS[HABITS[habit]!.id]!

/** What a gun wants to have around before it turns golden. Everybody has a first lamp, so that takes another. */
export const wants = (gun: typeof GUNS[number]) => gun.built === 'lamp' ? 'a second lamp' : `a ${PARTS[P[gun.built]!]!.name.toLowerCase()}`

export interface Choice { image: string; tag: string; name: string; text: string; more?: string; gold?: boolean }
/** What a card says. See `deal()` in the engine for the numbers. */
export function choice(game: Dig, c: Crew, [what = 6, which = 0, extra = 0]: number[]): Choice {
  const gun = GUNS[which], own = c.guns.find(({ k }) => k === which)
  if (what === 1) return { image: `weapon:${gun!.id}`, tag: 'New gun', name: gun!.name, text: gun!.what, more: `Golden with ${wants(gun!)}` }
  if (what === 2) {
    const rank = (own?.rank ?? 1) + 1
    return extra
      ? { image: `weapon:${gun!.id}`, tag: `${gun!.name}, rank 3`, name: gun!.sides[extra - 1]!, text: 'Pick a side. It hits a third harder too.' }
      : { image: `weapon:${gun!.id}`, tag: 'Better gun', name: `${gun!.name}, rank ${rank}`, text: rank === 4 ? 'Hits harder, and reaches a little farther.' : 'Hits harder, and a little quicker.', more: rank === 5 ? `Then: a boss gift and ${wants(gun!)}` : undefined }
  }
  if (what === 3) {
    const habit = HABITS[which]!, pair = PAIRS.find(({ a, b }) => (a === habit.id && game.crew.some(o => game.habit(o, b))) || (b === habit.id && game.crew.some(o => game.habit(o, a))))
    const other = pair && HABITS[HB[pair.a === habit.id ? pair.b : pair.a]!]!.name
    return { image: sign(which), tag: extra > 1 ? `Habit, step ${extra}` : 'New habit', name: habit.name, text: habit.what[(extra - 1) as 0 | 1 | 2], more: pair ? `With ${other}: ${pair.what}` : undefined }
  }
  if (what === 4) return { image: `weapon:${gun!.id}`, tag: `Your ${gun!.name.toLowerCase()} turns into`, name: gun!.gold, text: gun!.does, gold: true }
  if (what === 5) {
    const gift = GIFTS[extra]!
    return { image: `own:${gift.id}`, tag: `From ${DEAD[Z[gift.boss]!]!.name}`, name: gift.name, text: gift.what, more: `On your ${gun!.name.toLowerCase()}` }
  }
  if (what === 7) return { image: 'own:scrap', tag: 'For the store', name: 'A full cart', text: 'Six wood, six scrap and two fuel.' }
  return { image: 'built:kitchen', tag: 'To eat', name: 'Hot meal', text: 'You are as good as new.' }
}

/** One thing worth saying now, for whoever hasn't heard it yet. The first that fits wins. */
export function tip(game: Dig, me: number, touch: boolean): [id: string, text: string] | undefined {
  const c = game.crew[me]!, day = game.phase === 'day', has = (part: string) => game.things.some(i => game.kind[i] === P[part]), planned = game.plan.some(Boolean), near = game.dead.some(z => !z.under && far(z.x - c.x, z.y - c.y) < 6)
  const list: [id: string, when: boolean, text: string][] = [
    ['walk', !day && game.night === 1 && game.since > 8, touch ? 'Left thumb walks. Right thumb aims, or let go and you aim at the nearest.' : 'Walk with WASD or the arrows. Point with the mouse. Your guns fire by themselves.'],
    ['teeth', game.teeth.length > 0 && !day, 'They drop teeth, and the teeth come to you. Enough of them and you get a card.'],
    ['goods', !day && game.goods.length > 0 && game.since > RATE * 16, 'They leave wood and scrap too. Stay where you are: it comes to you, and the rest at dawn.'],
    ['light', !day && game.night === 1 && !game.lit[game.at(c.x, c.y)] && near, 'Stay near the lamp. In its light you see them coming.'],
    ['day', day && game.night === 2, game.ground[game.at(c.x, c.y)] === CONCRETE ? 'Morning. The footprints show where they come from tonight. Concrete here: build walls.' : 'Morning. The footprints show where they come from tonight. Open Build and draw a ditch across them.'],
    ['near', day && planned && game.since > 60, 'Whatever you drew gets made while you stand near it. No need to press anything.'],
    ['stakes', day && (game.counts.dug ?? 0) > 3 && game.stock[WOOD]! > 3, 'They climb out of an empty ditch. Put stakes in it, and build a fence behind.'],
    ['gather', day && game.stock[WOOD]! < 4 && !planned, 'Out of wood? No need to go anywhere. Tonight’s dead bring more.'],
    ['ring', day && !planned && game.since > RATE * 25, 'Nothing left to do? Ring the bell. There is no hurry, the night waits for you.'],
    ['bodies', day && game.bodies.some((n, i) => n > 2 && game.hole[i]), 'A ditch full of bodies is a bridge. Stand next to it to bury them.'],
    ['store', !day && game.night < 6 && c.guns.some(({ k, ammo }) => GUNS[k]!.ammo && ammo < 2), 'A gun is empty. It fills by itself in the light near your store.'],
    ['nest', day && game.night >= 2 && game.known(P.nest!) && !has('nest') && game.stock[2]! > 5, 'New: the rifle nest. Press where it goes, and pull to point it.'],
    ['grave', day && game.night > 3 && game.known(P.nest!), 'Graves can be closed for good. Bring dynamite by night or by day, and stay close for twelve seconds.'],
    ['last', day && game.closed > 0 && game.graves.filter(({ open }) => open).length === 1, 'One grave left. Close it and the Landlord wakes up. Beat him and you win.'],
    ['boss', day && game.night % 5 === 0, 'Tonight somebody leads them. Look at the list to see who, and what they can’t stand.'],
    ['lamp', day && game.night > 3 && game.things.filter(i => game.kind[i] === P.lamp).length < 2, 'You can build where there is light. A second lamp makes your garden bigger.'],
    ['earth', day && game.stock[EARTH]! > 11 && !has('bank'), 'So much earth. Make banks from it: they can’t be eaten.'],
    ['empty', !day && game.night < 4 && game.queue.length > 0 && game.since > RATE * 30 && !near && c.guns.length < 3, 'Quiet? More of them are still on their way.']
  ]
  const now = list.find(([id, when]) => when && !heard.has(id))
  return now && [now[0], now[2]]
}
/** What this screen has said already */
export const heard = new Set<string>()

/** Where a throw without a pointer should go: the grave for dynamite, else where most of them stand, else straight ahead. */
export function aimFor(game: Dig, me: number, what: number) {
  const c = game.crew[me]!, { reach } = THROWS[what]!
  if (what === T.dynamite) {
    const grave = game.graves.find(g => g.open && !g.charge && far(g.x + 0.5 - c.x, g.y + 0.5 - c.y) < reach + 2)
    if (grave) return { x: grave.x + 0.5, y: grave.y + 0.5 }
  }
  if (what === T.smoke) return { x: c.x, y: c.y }
  let best = { x: c.x + [1, 0, -1, 0][Math.round(c.look / 16) % 4]! * 4, y: c.y + [0, 1, 0, -1][Math.round(c.look / 16) % 4]! * 4 }, most = 0
  for (const z of game.dead) if (!z.under && !z.asleep && far(z.x - c.x, z.y - c.y) < reach) {
    const n = game.dead.filter(o => far(o.x - z.x, o.y - z.y) < 2).length + (what === T.petrol && far(z.x - c.x, z.y - c.y) < 2.4 ? -3 : 0)
    if (n > most) [most, best] = [n, { x: z.x, y: z.y }]
  }
  return best
}

/** Who got you down, and what would have helped: `A Paperboy got you. The spade, or wire.` */
export function culprit(game: Dig, me: number): string {
  const c = game.crew[me], kind = c && DEAD[c.felled]
  if (!kind) return ''
  return `${/^(The|Old) /.test(kind.name) ? kind.name : `${/^[AEIOU]/.test(kind.name) ? 'An' : 'A'} ${kind.name}`} got you. ${kind.answer}`
}
/** How it ended, in a few words */
export function ending(game: Dig): { title: string; text: string } {
  const nights = game.night - (game.phase === 'over' ? 1 : 0), many = nights === 1 ? 'one night' : `${nights} nights`
  if (game.won && !game.lost) return { title: 'The ground is yours', text: 'The last grave is closed and the Landlord is under it. New ones will open, if you like it here.' }
  if (game.won) return { title: `${nights} nights`, text: 'You beat the Landlord, and stayed anyway. Nobody can say you didn’t know.' }
  if (game.last) return { title: 'So close', text: `After ${many} every grave was shut. Only the Landlord was still standing.` }
  if (!nights) return { title: 'So soon', text: 'You did not see the sun come up. Stay near the lamp, and keep moving.' }
  return {
    title: nights > 9 ? `${nights} nights!` : `You lasted ${many}`,
    text: game.closed ? `You closed ${game.closed} of ${game.graves.length} graves. They remember that down there.` : nights < 4 ? 'Dig where the footprints are, and put stakes in it.' : 'The graves are still open. Dynamite closes them, one by one.'
  }
}
