import { randomInt } from 'node:crypto'
import type { TransactionSql } from 'postgres'
import { PICTURES, pictureOf, type Picture } from '../../app/finds'
import { CHANCES, FUSE, PRICE, rarity, type Opened, type Shelf, type Swapped } from '../../app/utils/finds'
import type { Account } from './accounts'
import { award } from './achievements'
import { database, type Database } from './database'
import type { Step } from './plays'
import { Limit } from './ratings'

const FIRST = PICTURES[0]!
const SIZE = FIRST.finds.length
const byFind = new Map(PICTURES.flatMap(picture => picture.finds.map((find, i) => [find.id, { find, picture, rarity: rarity(i) }] as const)))
/** A find by its id, with the picture it belongs to */
export const findById = (id: unknown) => typeof id === 'string' ? byFind.get(id) : undefined

type Had = ReadonlySet<string>
const count = ({ finds }: Picture, had: Had) => finds.filter(({ id }) => had.has(id)).length
const full = (picture: Picture, had: Had) => count(picture, had) === SIZE
/** The picture that boxes are for: the one they chose, and once that is complete the one that is nearest to it. */
export function tableOf(chosen: string, had: Had): Picture | undefined {
  const mine = PICTURES.find(({ id }) => id === chosen)
  if (mine && !full(mine, had)) return mine
  return PICTURES.filter(picture => !full(picture, had)).sort((a, b) => count(b, had) - count(a, had))[0]
}

/** `no`: they can't have this, or not now */
type Did = 'done' | 'no'
interface Collector { fuse: number; chosen: string; spares: number }

/**
 * Boxes with a find in them. A play brings boxes by its sticks; what is inside is only decided when somebody opens one.
 * Nothing here gives sticks, costs money or runs out.
 */
export class Finds {
  constructor(private database: Database, private dice: (sides: number) => number = sides => randomInt(sides)) {}

  /** Runs when a play is settled: burn down the fuse, and put a box ready whenever it is through. */
  boxes: Step = async (sql, { account, play, got }) => {
    if (!got) return
    await sql`insert into collectors (account, chosen) values (${account.id}, ${(pictureOf(play.game) ?? FIRST).id}) on conflict do nothing`
    let fuse = (await this.lock(sql, account))!.fuse - got, made = 0
    for (; fuse <= 0; made++) fuse += FUSE[0] + this.dice(FUSE[1] - FUSE[0] + 1)
    await sql`update collectors set fuse = ${fuse} where account = ${account.id}`
    if (!made) return
    await sql`insert into boxes (account, game) select ${account.id}, ${play.game} from generate_series(1, ${made}::integer)`
    const [row] = await sql<{ all: number }[]>`select count(*)::integer as all from boxes where account = ${account.id}`
    return { boxes: row!.all }
  }

  /** Open the newest box: the one that just came out of a game. The box goes and the find comes in one transaction, so nothing gets lost or comes twice. */
  open(account: Account) {
    return this.write(account, async (sql, { chosen, spares }, had): Promise<Opened | 'none'> => {
      const [box] = await sql<{ game: string }[]>`delete from boxes where id = (select id from boxes where account = ${account.id} order by id desc limit 1) returning game`
      if (!box) return 'none'
      const { picture, place } = this.draw(box.game, chosen, had), { id, name, text } = picture.finds[place]!, spare = had.has(id)
      if (spare) await sql`update collectors set spares = spares + 1 where account = ${account.id}`
      const achievements = spare ? [] : await this.keep(sql, account, id, chosen, had)
      const rest = await sql<{ game: string }[]>`select game from boxes where account = ${account.id} order by id desc`
      return { find: id, name, text, rarity: rarity(place), picture: picture.id, title: picture.title, spare, have: count(picture, had) + (spare ? 0 : 1), left: rest.length, next: rest[0]?.game, spares: spares + (spare ? 1 : 0), achievements }
    })
  }
  /** Spares for a find they miss, from any picture and however rare */
  swap(account: Account, find: unknown) {
    return this.write(account, async (sql, { chosen, spares }, had): Promise<Swapped | 'no'> => {
      const wanted = findById(find)
      if (!wanted || had.has(wanted.find.id) || spares < PRICE) return 'no'
      await sql`update collectors set spares = spares - ${PRICE} where account = ${account.id}`
      return { achievements: await this.keep(sql, account, wanted.find.id, chosen, had) }
    })
  }
  /** Choose the picture that every other box is for. */
  choose(account: Account, picture: unknown) {
    return this.write(account, async (sql, _, had): Promise<Did> => {
      const wanted = PICTURES.find(({ id }) => id === picture)
      if (!wanted || full(wanted, had)) return 'no'
      await sql`update collectors set chosen = ${wanted.id} where account = ${account.id}`
      return 'done'
    })
  }
  /** Wear a find of a complete picture beside your name, or nothing. */
  async wear(account: Account, find: unknown) {
    const done = await this.write(account, async (sql, _, had): Promise<Did> => {
      const wanted = findById(find)
      if (find !== null && (!wanted || !full(wanted.picture, had))) return 'no'
      await sql`update accounts set stamp = ${wanted?.find.id ?? null} where id = ${account.id}`
      return 'done'
    })
    if (done === 'done') account.stamp = findById(find)?.find.id
    return done
  }
  /** Everything they have. Somebody without a single box yet has ten empty pictures. */
  async shelf(account: Account): Promise<Shelf | undefined> {
    const rows = await this.database.ask(sql => sql<{ spares: number; chosen: string; finds: string[]; boxes: string[] }[]>`
      select spares, chosen,
        array(select find from finds where finds.account = collectors.account) as finds,
        array(select game from boxes where boxes.account = collectors.account order by id desc) as boxes
      from collectors where account = ${account.id}`)
    if (!rows) return
    const { spares, chosen, finds, boxes } = rows[0] ?? { spares: 0, chosen: FIRST.id, finds: [], boxes: [] }, had = new Set(finds)
    return {
      boxes, spares, table: tableOf(chosen, had)?.id, stamp: account.stamp || undefined,
      pictures: PICTURES.map(({ id, title, games, ground, on, finds }) => ({
        id, title, games, ground, on,
        finds: finds.map(({ id, name, text, place }, i) => ({ id, place, rarity: rarity(i), have: had.has(id), ...had.has(id) && { name, text } }))
      }))
    }
  }

  /** Half of the boxes are for the picture of their own game, the other half for the one on the table. */
  draw(game: string, chosen: string, had: Had) {
    const own = pictureOf(game), table = tableOf(chosen, had)
    // With everything complete there is nothing left to find: spares for a picture that is still to come.
    const picture = own && !full(own, had) && this.dice(2) ? own : table ?? own ?? FIRST
    const roll = this.dice(100), kind = roll < CHANCES.common ? 'common' : roll < CHANCES.common + CHANCES.uncommon ? 'uncommon' : 'rare'
    const places = picture.finds.map((_, i) => i).filter(i => rarity(i) === kind)
    return { picture, place: places[this.dice(places.length)]! }
  }
  /** Something new, and the achievements it brings. When it completes the picture on the table, the next one goes there. */
  private async keep(sql: TransactionSql, { id }: Account, find: string, chosen: string, had: Had) {
    await sql`insert into finds (account, find) values (${id}, ${find})`
    const now = new Set([...had, find]), next = tableOf(chosen, now)
    if (next && next.id !== chosen) await sql`update collectors set chosen = ${next.id} where account = ${id}`
    return award(sql, id, ['find.first', ...PICTURES.some(picture => full(picture, now)) ? ['picture.first'] : [], ...next ? [] : ['picture.all']])
  }
  /** One screen at a time: whoever holds this row is the only one who changes what this account has. */
  private async lock(sql: TransactionSql, { id }: Account) {
    const [row] = await sql<Collector[]>`select fuse, chosen, spares from collectors where account = ${id} for update`
    return row
  }
  /** Nothing when the database is away */
  private async write<T>(account: Account, work: (sql: TransactionSql, collector: Collector, had: Had) => Promise<T>): Promise<T | 'none' | undefined> {
    if (account.gone) return
    return this.database.ask(sql => sql.begin(async (sql): Promise<T | 'none'> => {
      const collector = await this.lock(sql, account)
      if (!collector) return 'none'
      return work(sql, collector, new Set((await sql<{ find: string }[]>`select find from finds where account = ${account.id}`).map(({ find }) => find)))
    })) as Promise<T | 'none' | undefined>
  }
}

export const finds = new Finds(database)
/** Things one account may do with its boxes and pictures */
export const turns = new Limit(120, 20000, 10 * 60000)
