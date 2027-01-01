import type { Crew, Dig } from './engine'
import { DAY_OPEN } from './engine'
import { far, floor } from './math'
import { CARDS, CREW, DEAD, FUEL, GUNS, HABITS, need, P, PARTS, RATE, T, THROWS } from './rules'
import { choice, culprit, sign, wants } from './words'

const words = (list: string[]) => list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0] ?? ''

/** Everything the screen shows next to the picture, read from the game a few times a second. */
export function read(game: Dig, me: number, names: readonly string[], more: { build: boolean; seen: ReadonlySet<number> }) {
  const c = game.crew[me], day = game.phase === 'day', awake = game.dead.filter(z => !z.asleep && z.hp > 0), boss = awake.filter(z => z.k >= Z_BOSS).sort((a, b) => b.max - a.max)[0]
  const people = game.crew.filter(({ bot }) => !bot), counts = new Map<number, number>()
  if (day) for (const k of game.queue) counts.set(k, (counts.get(k) ?? 0) + 1)
  const fuse = game.graves.find(({ charge }) => charge > 0)
  return {
    day, night: game.night, last: game.last, left: awake.length + game.queue.length, card: game.card < 0 ? undefined : CARDS[game.card]!,
    stock: game.stock.map(floor), load: c?.load.map(floor) ?? [], power: game.power, dry: game.power && game.stock[FUEL]! < 1,
    teeth: Math.min(1, game.teethSum / need(game.level, game.heads)), bite: `${floor(game.teethSum)}/${need(game.level, game.heads)}`, level: game.level,
    crew: game.crew.map((o, i) => ({ i, name: names[i] ?? '', who: o.who, hp: Math.max(0, o.hp / o.max), down: o.down, lift: o.lift / RATE / 3, bot: o.bot, ready: o.ready >= 0, cards: o.cards.length, kills: o.kills })),
    hp: c ? Math.max(0, Math.ceil(c.hp)) : 0, max: c?.max ?? 1, down: !!c?.down, by: c?.down ? culprit(game, me) : '', hold: !!c?.hold, doing: c?.doing ?? 0,
    guns: c?.guns.map(gun => ({ k: gun.k, id: GUNS[gun.k]!.id, name: gun.gold ? GUNS[gun.k]!.gold : GUNS[gun.k]!.name, rank: gun.rank, gold: gun.gold, gift: gun.gift, ammo: GUNS[gun.k]!.ammo ? Math.max(0, gun.ammo) / game.holds(c, gun) : -1, what: `${gun.gold ? GUNS[gun.k]!.does : GUNS[gun.k]!.what}${gun.gold ? '' : ` Golden at rank 5 with a boss gift and ${wants(GUNS[gun.k]!)}.`}` })) ?? [],
    habits: c ? c.habits.flatMap((rank, h) => rank ? [{ h, rank, image: sign(h), name: HABITS[h]!.name, what: HABITS[h]!.what.slice(0, rank).join(' ') }] : []) : [],
    throws: THROWS.flatMap((it, i) => it.night <= game.night ? [{ i, name: it.name, what: it.what, icon: it.icon, cost: it.cost, can: !!c && !c.down && game.afford(it.cost), wait: !!c && c.cool > 0 }] : []),
    cards: c?.cards.length ?? 0, hand: c?.cards[0]?.map(card => choice(game, c, card)),
    boss: boss && { name: DEAD[boss.k]!.name, hp: Math.max(0, boss.hp / boss.max) },
    fuse: fuse ? { left: Math.ceil(fuse.charge / RATE), held: game.crew.some(o => !o.down && far(o.x - fuse.x, o.y - fuse.y) < 9) } : undefined,
    guests: [...counts].map(([k, n]) => ({ k, n, fresh: DEAD[k]!.from === game.night && game.night > 1 })).sort((a, b) => Number(b.fresh) - Number(a.fresh) || b.k - a.k),
    tonight: game.boss, offer: game.offer, mine: c?.ready ?? -1, ready: people.filter(o => o.ready >= 0).length, people: people.length,
    clock: Math.max(0, Math.ceil(DAY_OPEN - game.since / RATE)), graves: game.graves.filter(({ open }) => open).length, all: game.graves.length,
    grave: !!c && nearGrave(game, c), closed: game.closed,
    plans: game.plan.some(Boolean), fresh: game.night > 1 && PARTS.some((part, id) => id && part.night === game.night && !more.seen.has(id)),
    pieces: more.build
      ? PARTS.map((part, id) => ({ id, known: game.known(id), can: game.afford(game.price(id)), cost: game.price(id), needs: part.needs && !game.things.some(t => game.kind[t] === P[part.needs!]) ? PARTS[P[part.needs]!]!.name.toLowerCase() : part.power && !game.power ? 'generator' : '', fresh: part.night === game.night && game.night > 1 && !more.seen.has(id) })).filter(({ id }) => id > 0)
      : []
  }
}
export type Desk = ReturnType<typeof read>
const Z_BOSS = DEAD.findIndex(({ id }) => id === 'ploughman')
/** An open grave that dynamite would reach from here */
const nearGrave = (game: Dig, c: Crew) => !c.down && game.known(P.ditch!) && THROWS[T.dynamite!]!.night <= game.night && game.graves.some(g => g.open && !g.charge && far(g.x + 0.5 - c.x, g.y + 0.5 - c.y) < THROWS[T.dynamite!]!.reach + 2)

/** What the last screen says about the whole stay. */
export function sums(game: Dig, me: number) {
  const n = (what: string) => floor(game.counts[what] ?? 0), c = game.crew[me]
  return {
    rows: [['Nights', n('nights')], ['Laid to rest', n('felled')], ['By you', c?.kills ?? 0], ['By what you built', n('trapped')], ['Ditch, in cells', n('dug')], ['Things built', n('built')], ['Buried', n('buried')], ['Teeth', n('teeth')], ['Graves closed', n('closed')], ['Lifted up', n('lifted')]].filter(([, n], i) => i < 3 || n) as [string, number][],
    guns: c?.guns.filter(({ k, rank, gold }) => k > 0 || rank > 1 || gold).map(gun => ({ id: GUNS[gun.k]!.id, rank: gun.rank, gold: gun.gold, name: gun.gold ? GUNS[gun.k]!.gold : GUNS[gun.k]!.name })) ?? [],
    who: words(game.crew.map(o => CREW[o.who]!.name))
  }
}
