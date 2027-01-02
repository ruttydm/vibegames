import type postgres from 'postgres'
import type { TransactionSql } from 'postgres'
import type { ClassId } from '../../../app/games/auralis/content/items'
import { copyOfHero, powerOf, revive, statsFor, type Hero, type HiredHero } from '../../../app/games/auralis/hero'
import { CLAN, MARKET, type Piece } from '../../../app/games/auralis/rules'
import type { ClanRow, Offer } from '../../../app/games/auralis/talk'
import type { Database } from '../database'

/**
 * What Auralis keeps for good. A hero lives in the memory of one server while somebody plays it, and is written down every
 * minute. Who opens a hero gets a new lease on it; whoever had the old one finds out at the next save, and stops.
 * Whatever goes from one person to another (a sale, a letter) is written in the same transaction as the hero.
 */
export interface Kept { account: number; who: ClassId; lease: string; hero: Hero; /** We stopped waiting while it was being written down: it may have happened, or not */ unsure?: boolean }
/** Something for somebody who may not be here: what was sold, what a hired hero earned */
export interface Letter { text: string; gold?: number; piece?: Piece; items?: [id: string, n: number][] }
/** Somebody else's hero, as it was when it was last saved */
export interface Copy { account: number; name: string; favour: number; copy: HiredHero }
interface Clan { id: number; name: string; crest: number; open: boolean; points: number; week: string; done: number }
export interface ClanBook extends Clan { people: { account: number; name: string; role: 'head' | 'member'; points: number }[] }
export type Goods = { piece: Piece } | { item: string; n: number }

/** Says no to a transaction: nothing of it happens, and nobody else notices. */
const no = (why: string): never => {
  throw Object.assign(new Error(why), { code: '22000' })
}
const row = ({ account, who, lease, hero }: Kept) => ({ account, class: who, level: hero.level, power: powerOf(statsFor(hero)), favour: hero.arena ? Math.round(hero.arena.favour) : null, data: JSON.stringify(hero), lease })

export class Store {
  constructor(private database: Pick<Database, 'ask' | 'open'>) {}
  get open() {
    return this.database.open
  }

  /** Everybody's heroes of one account */
  async list(account: number) {
    const rows = await this.database.ask(sql => sql`select data from auralis_heroes where account = ${account}`)
    return rows?.flatMap(({ data }) => revive(data) ?? [])
  }
  /**
   * Opens a hero: from now on only this lease can save it. Without one, `fresh` is a new hero. A guest's hero brings its `tag`,
   * which works once, also when that hero was deleted afterwards: otherwise one sealed hero would be as many as you like.
   */
  async lease(account: number, who: ClassId, lease: string, fresh?: () => Hero, tag?: string): Promise<Hero | 'none' | 'used' | undefined> {
    const open = async () => {
      const rows = await this.database.ask(sql => sql`update auralis_heroes set lease = ${lease} where account = ${account} and class = ${who} returning data`)
      return rows && (rows[0] ? revive(rows[0].data) ?? 'none' : 'none')
    }
    const old = await open()
    if (old !== 'none' || !fresh) return old
    const hero = fresh(), made = await this.database.ask(sql => sql.begin(async (sql) => {
      if (tag && !(await sql`insert into auralis_moved (tag) values (${tag}) on conflict do nothing returning 1`).length) return 'used' as const
      const rows = await sql`insert into auralis_heroes ${sql({ ...row({ account, who, lease, hero }), data: sql.json(hero as never) })} on conflict (account, class) do nothing returning 1`
      return rows.length ? 'made' as const : no('there is one')
    }))
    // Another tab made one at the same moment.
    return made === 'made' ? hero : made ?? await open()
  }
  /** Saves many at once. Tells which of them somebody else plays now, or nothing when it didn't work. */
  async save(list: Kept[]): Promise<Kept[] | undefined> {
    if (!list.length) return []
    const rows = list.map(row), kept = await this.database.ask(sql => sql`
      update auralis_heroes as old set level = new.level::smallint, power = new.power::integer, favour = new.favour::smallint, data = new.data::jsonb, saved_at = now()
      from (values ${sql(rows.map(one => [one.account, one.class, one.level, one.power, one.favour, one.data, one.lease]))}) as new (account, class, level, power, favour, data, lease)
      where old.account = new.account::integer and old.class = new.class and old.lease = new.lease::uuid returning old.account, old.class`)
    if (!kept) return
    const good = new Set(kept.map(one => `${one.account}:${one.class}`))
    return list.filter(one => !good.has(`${one.account}:${one.who}`))
  }
  async drop(account: number, who: ClassId) {
    return !!await this.database.ask(sql => sql`delete from auralis_heroes where account = ${account} and class = ${who}`)
  }
  /**
   * Work on a hero and on something else, both or neither. `work` says no by giving nothing back. When the database takes too
   * long we stop waiting, but it goes on: `still` ends it, so nothing happens that we said didn't. Ask it before you touch the hero.
   */
  private async both<T>(kept: Kept, work: (sql: TransactionSql, still: () => void) => Promise<T | undefined>): Promise<T | undefined> {
    let late = false, sent = false
    const still = () => late && no('too late'), done = await this.database.ask(sql => sql.begin(async (sql) => {
      still()
      const result = await work(sql, still)
      if (result === undefined) return
      still()
      const { level, power, favour, data } = row(kept)
      const saved = await sql`update auralis_heroes set level = ${level}, power = ${power}, favour = ${favour}, data = ${data}::text::jsonb, saved_at = now() where account = ${kept.account} and class = ${kept.who} and lease = ${kept.lease} returning 1`
      // Somebody else plays this hero by now: nothing of this happened.
      if (!saved.length) no('lease')
      still()
      sent = true
      return result
    }) as Promise<T | undefined>)
    late = true
    if (done === undefined && sent) kept.unsure = true
    return done
  }

  // Letters
  /** Gives the letters of this account to this hero. `read` may say no. */
  collect(kept: Kept, read: (letters: Letter[]) => boolean) {
    return this.both(kept, async (sql, still) => {
      const letters = await sql`delete from auralis_letters where account = ${kept.account} returning data`
      if (!letters.length) return
      still()
      if (!read(letters.map(one => one.data as Letter))) no('gone')
      return letters.length
    })
  }
  /** Which of these accounts have a letter waiting */
  async waiting(accounts: number[]) {
    return accounts.length ? (await this.database.ask(sql => sql`select distinct account from auralis_letters where account in ${sql(accounts)}`))?.map(one => one.account as number) ?? [] : []
  }
  /** The gold is paid already; the letter is for who it was paid to. */
  pay(kept: Kept, to: number, letter: Letter) {
    return this.both(kept, async (sql) => {
      await sql`insert into auralis_letters (account, data) values (${to}, ${JSON.stringify(letter)}::text::jsonb)`
      return true
    })
  }
  send(to: number[], letter: Letter) {
    return to.length ? this.database.ask(sql => sql`insert into auralis_letters ${sql(to.map(account => ({ account, data: sql.json(letter as never) })))}`) : undefined
  }

  // Others
  /** Heroes that were played lately, to hire or to meet in the arena */
  async copies(): Promise<Copy[] | undefined> {
    const rows = await this.database.ask(sql => sql`select account, data from auralis_heroes where level >= 3 order by saved_at desc limit 120`)
    return rows?.flatMap(({ account, data }) => {
      const hero = revive(data)
      return hero ? [{ account, name: hero.name, favour: hero.arena?.favour ?? 1000, copy: copyOfHero(hero) }] : []
    })
  }
  async standing(favour: number) {
    const rows = await this.database.ask(sql => sql`select count(*) filter (where favour > ${Math.round(favour)})::integer as above, count(*)::integer as all from auralis_heroes where favour is not null`)
    const top = await this.database.ask(sql => sql`select data->>'name' as name, class, favour from auralis_heroes where favour is not null order by favour desc limit 10`)
    return rows?.[0] && top && { place: rows[0].above + 1 as number, of: rows[0].all as number, top: top.map(one => ({ name: one.name as string, who: one.class as ClassId, favour: one.favour as number })) }
  }

  // The market
  async offers(slot: string | undefined, zone: string | undefined, me: number): Promise<{ offers: Offer[]; mine: Offer[] } | undefined> {
    const read = (one: postgres.Row): Offer => ({ id: Number(one.id), seller: one.name, price: one.price, n: 1, ...(one.data as object), ...one.seller === me && { mine: 1 } })
    const rows = await this.database.ask(sql => sql`
      select m.id, m.seller, m.price, m.data, a.name from auralis_market m join accounts a on a.id = m.seller
      where offered_at > now() - ${MARKET.days + ' days'}::interval and seller <> ${me} ${slot ? sql`and slot = ${slot}` : sql``} ${zone ? sql`and zone = ${zone}` : sql``} order by m.id desc limit 60`)
    const mine = await this.database.ask(sql => sql`select m.id, m.seller, m.price, m.data, a.name from auralis_market m join accounts a on a.id = m.seller where seller = ${me} order by m.id desc`)
    return rows && mine && { offers: rows.map(read), mine: mine.map(read) }
  }
  /** The goods are out of the bag already; the hero is saved without them. */
  offer(kept: Kept, goods: Goods, { slot, zone, price }: { slot: string; zone: string; price: number }) {
    return this.both(kept, async (sql) => {
      const [count] = await sql`select count(*)::integer as n from auralis_market where seller = ${kept.account}`
      if (count!.n >= MARKET.most) return
      await sql`insert into auralis_market (seller, zone, slot, data, price) values (${kept.account}, ${zone}, ${slot}, ${JSON.stringify(goods)}::text::jsonb, ${price})`
      return true
    })
  }
  /** Buys it, or takes back your own. `take` puts it in the bag, or says no. */
  take(kept: Kept, id: number, take: (goods: Goods, price: number, own: boolean) => boolean) {
    return this.both(kept, async (sql, still) => {
      const [one] = await sql`delete from auralis_market where id = ${id} returning seller, data, price`
      if (!one) return
      const goods = one.data as Goods, own = one.seller === kept.account
      still()
      if (!take(goods, one.price, own)) no('no')
      if (!own) await sql`insert into auralis_letters (account, data) values (${one.seller}, ${JSON.stringify({ text: 'sold', gold: Math.floor(one.price * (1 - MARKET.cut)), ...goods } satisfies Record<string, unknown>)}::text::jsonb)`
      return goods
    })
  }
  /** What nobody wanted goes home. */
  async sweep() {
    await this.database.ask(sql => sql`
      with old as (delete from auralis_market where offered_at < now() - ${MARKET.days + ' days'}::interval returning seller, data)
      insert into auralis_letters (account, data) select seller, jsonb_build_object('text', 'unsold') || data from old`)
  }

  // Clans
  async clans(): Promise<ClanRow[] | undefined> {
    const rows = await this.database.ask(sql => sql`select c.id, c.name, c.crest, c.points, c.open, count(m.account)::integer as people from auralis_clans c join auralis_members m on m.clan = c.id group by c.id order by c.points desc limit 50`)
    return rows?.map(one => ({ id: one.id, name: one.name, crest: one.crest, level: one.points, people: one.people, open: one.open }))
  }
  async clanOf(account: number): Promise<ClanBook | 'none' | undefined> {
    const clan = await this.database.ask(sql => sql`select c.* from auralis_clans c join auralis_members m on m.clan = c.id where m.account = ${account}`)
    if (!clan) return
    if (!clan[0]) return 'none'
    const people = await this.database.ask(sql => sql`select m.account, a.name, m.role, m.points from auralis_members m join accounts a on a.id = m.account where m.clan = ${clan[0]!.id} order by m.points desc`)
    return people && { ...clan[0] as unknown as Clan, people: people as unknown as ClanBook['people'] }
  }
  /** The gold is paid already. */
  found(kept: Kept, name: string, crest: number) {
    return this.both(kept, async (sql) => {
      if ((await sql`select 1 from auralis_members where account = ${kept.account}`).length) return
      const made = await sql`insert into auralis_clans (name, crest) values (${name}, ${crest}) on conflict do nothing returning id`
      if (!made[0]) return
      await sql`insert into auralis_members (account, clan, role) values (${kept.account}, ${made[0].id}, 'head')`
      return made[0].id as number
    })
  }
  join(account: number, clan: number) {
    return this.database.ask(sql => sql.begin(async (sql) => {
      const [one] = await sql`select open from auralis_clans where id = ${clan} for update`
      const [count] = await sql`select count(*)::integer as n from auralis_members where clan = ${clan}`
      if (!one?.open || count!.n >= CLAN.most) return false
      return (await sql`insert into auralis_members (account, clan, role) values (${account}, ${clan}, 'member') on conflict do nothing returning 1`).length > 0
    }))
  }
  /** Somebody goes. The next in line leads; the last one turns off the light. */
  leave(account: number, clan: number) {
    return this.database.ask(sql => sql.begin(async (sql) => {
      await sql`select 1 from auralis_clans where id = ${clan} for update`
      await sql`delete from auralis_members where account = ${account} and clan = ${clan}`
      const left = await sql`select account, role from auralis_members where clan = ${clan} order by points desc, joined`
      if (!left.length) await sql`delete from auralis_clans where id = ${clan}`
      else if (!left.some(one => one.role === 'head')) await sql`update auralis_members set role = 'head' where account = ${left[0]!.account}`
      return true
    }))
  }
  setOpen(clan: number, open: boolean) {
    return this.database.ask(sql => sql`update auralis_clans set open = ${open} where id = ${clan}`)
  }
  /** What people did for their clan. Gives back the clans that finished the week's task just now, or nothing when it didn't work. */
  async add(points: { account: number; clan: number; n: number }[], week: string, goal: number): Promise<number[] | undefined> {
    if (!points.length) return []
    const all = new Map<number, number>()
    for (const { clan, n } of points) all.set(clan, (all.get(clan) ?? 0) + n)
    return this.database.ask(sql => sql.begin(async (sql) => {
      const done: number[] = []
      for (const { account, n } of points) await sql`update auralis_members set points = points + ${n} where account = ${account}`
      for (const [clan, n] of [...all].sort((a, b) => a[0] - b[0])) {
        const [now] = await sql`update auralis_clans set points = points + ${n}, done = case when week = ${week} then done + ${n} else ${n} end, week = ${week} where id = ${clan} returning done`
        if (now && now.done >= goal && now.done - n < goal) {
          done.push(clan)
          await sql`update auralis_clans set points = points + 200 where id = ${clan}`
        }
      }
      return done
    }))
  }
}
