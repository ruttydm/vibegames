import postgres from 'postgres'
import { LONGEST } from '../../app/utils/ratings'

/** Every table the site has, in the order they came. Add one at the end; never change one that is already there. */
const MIGRATIONS: [string, string][] = [
  ['001_ratings', `create table ratings (
    game text not null check (length(game) between 1 and 40),
    player uuid not null,
    stars smallint not null check (stars between 1 and 5),
    feedback text check (length(feedback) between 1 and ${LONGEST}),
    version text not null,
    kind text not null check (kind in ('solo', 'public', 'private')),
    people smallint not null check (people between 1 and 50),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    primary key (game, player)
  )`],
  ['002_accounts', `create table accounts (
    id integer generated always as identity primary key,
    name text not null check (name ~ '^[A-Za-z0-9_-]{3,16}$'),
    password text not null,
    joined date not null default current_date
  );
  create unique index accounts_name on accounts (lower(name));
  create table sessions (
    token bytea primary key,
    account integer not null references accounts on delete cascade,
    used date not null default current_date
  );
  create index sessions_account on sessions (account)`],
  ['003_plays', `alter table accounts add column sticks integer not null default 0 check (sticks >= 0);
  create table plays (
    id bigint generated always as identity primary key,
    account integer not null references accounts on delete cascade,
    game text not null check (length(game) between 1 and 40),
    kind text not null check (kind in ('solo', 'public', 'private')),
    people smallint not null check (people between 1 and 50),
    seconds integer not null check (seconds between 0 and 604800),
    ended text not null check (ended in ('won', 'lost', 'played', 'left')),
    place smallint,
    places smallint,
    score integer,
    sticks integer not null check (sticks >= 0),
    ended_at timestamptz not null default now()
  );
  create index plays_account on plays (account, ended_at desc)`],
  ['004_achievements', `alter table plays add column marks text[];
  create table achievements (
    account integer not null references accounts on delete cascade,
    achievement text not null check (length(achievement) between 1 and 40),
    got_at timestamptz not null default now(),
    primary key (account, achievement)
  )`],
  ['005_finds', `alter table accounts add column stamp text;
  create table collectors (
    account integer primary key references accounts on delete cascade,
    fuse integer not null default 1,
    chosen text not null,
    spares integer not null default 0 check (spares >= 0)
  );
  create table boxes (
    id bigint generated always as identity primary key,
    account integer not null references accounts on delete cascade,
    game text not null,
    made_at timestamptz not null default now()
  );
  create index boxes_account on boxes (account, id);
  create table finds (
    account integer not null references accounts on delete cascade,
    find text not null,
    found_at timestamptz not null default now(),
    primary key (account, find)
  )`],
  ['006_auralis', `create table auralis_heroes (
    account integer not null references accounts on delete cascade,
    class text not null check (length(class) between 1 and 20),
    level smallint not null,
    power integer not null,
    favour smallint,
    data jsonb not null,
    lease uuid not null,
    saved_at timestamptz not null default now(),
    primary key (account, class)
  );
  create index auralis_heroes_level on auralis_heroes (level, saved_at desc);
  create index auralis_heroes_favour on auralis_heroes (favour desc) where favour is not null;
  create table auralis_letters (
    id bigint generated always as identity primary key,
    account integer not null references accounts on delete cascade,
    data jsonb not null,
    sent_at timestamptz not null default now()
  );
  create index auralis_letters_account on auralis_letters (account);
  create table auralis_market (
    id bigint generated always as identity primary key,
    seller integer not null references accounts on delete cascade,
    zone text not null,
    slot text not null,
    data jsonb not null,
    price integer not null check (price > 0),
    offered_at timestamptz not null default now()
  );
  create index auralis_market_shelf on auralis_market (slot, zone, price);
  create index auralis_market_seller on auralis_market (seller);
  create table auralis_clans (
    id integer generated always as identity primary key,
    name text not null check (length(name) between 3 and 20),
    crest smallint not null,
    open boolean not null default true,
    points integer not null default 0,
    week text not null default '',
    done integer not null default 0
  );
  create unique index auralis_clans_name on auralis_clans (lower(name));
  create table auralis_members (
    account integer primary key references accounts on delete cascade,
    clan integer not null references auralis_clans on delete cascade,
    role text not null check (role in ('head', 'member')),
    points integer not null default 0,
    joined date not null default current_date
  );
  create index auralis_members_clan on auralis_members (clan)`],
  ['007_recovery', 'alter table accounts add column spare bytea'],
  // Guests' heroes that moved into an account: a random number for each, so none of them moves in twice. It points at nobody.
  ['008_moved', 'create table auralis_moved (tag uuid primary key)'],
  // Plays per game and day, of everybody: in all, by who was new to the game, and by who came back to it on another day. It begins with what accounts played.
  ['009_tally', `create table tally (
    game text not null check (length(game) between 1 and 40),
    day date not null default current_date,
    plays integer not null default 0,
    first integer not null default 0,
    back integer not null default 0,
    primary key (game, day)
  );
  insert into tally (game, day, plays, first, back)
    select game, day, sum(plays), count(*) filter (where nth = 1), count(*) filter (where nth > 1) from (
      select game, ended_at::date as day, count(*) as plays, row_number() over (partition by account, game order by ended_at::date) as nth
      from plays group by account, game, ended_at::date
    ) as days group by game, day`],
  // Passkeys (WebAuthn): public keys only, no email or personal details. `password` stays non-null for older copies.
  ['010_passkeys', `alter table accounts add column has_password boolean not null default true;
  alter table accounts add column handle bytea;
  create table passkeys (
    id text primary key,
    account integer not null references accounts on delete cascade,
    public_key bytea not null,
    counter bigint not null default 0 check (counter >= 0),
    transports text[],
    backed_up boolean not null default false,
    label text not null default '' check (length(label) <= 40),
    created_at date not null default current_date,
    used_at date not null default current_date
  );
  create index passkeys_account on passkeys (account)`]
]
/** What goes wrong in one question and says nothing about the database: bad data, a broken rule, two that waited for each other */
const ITS_OWN = /^(2[23]|40)|^(UNDEFINED_VALUE|NOT_TAGGED_CALL|MAX_PARAMETERS_EXCEEDED)$/

const LATE = new Error('no answer in time')

interface Options { /** Milliseconds before a question to the database is given up */ patience?: number; /** Between two tries to reach it */ pause?: number; schema?: string }

/**
 * The one connection to PostgreSQL, for everything that is kept for good. No game ever waits for it: without a
 * database, or with one that is down or slow, `open` is false and every question gets `undefined`.
 */
export class Database {
  open = false
  private sql?: postgres.Sql
  private timer?: ReturnType<typeof setTimeout>
  private busy = 0
  private ended = false
  private patience: number
  private pause: number

  constructor(url: string | undefined, { patience = 3000, pause = 30000, schema = 'public' }: Options = {}) {
    this.patience = patience
    this.pause = pause
    if (!url) return
    try {
      this.sql = postgres(url, {
        max: 1, idle_timeout: 5, connect_timeout: Math.ceil(patience / 1000), prepare: false, onnotice: () => {},
        connection: { application_name: 'vibegames', search_path: schema, statement_timeout: patience, lock_timeout: patience }
      })
    } catch {
      this.say('DATABASE_URL is not a PostgreSQL address')
    }
  }

  /** Look for the database, and keep looking. */
  async start() {
    const { sql } = this
    clearTimeout(this.timer)
    if (!sql || this.ended) return
    try {
      await this.inTime(this.patient(() => this.migrate(sql)))
      if (!this.open) this.say('open')
      this.open = true
    } catch (error) {
      this.fail(error)
    }
  }
  /** Ask or save something. `undefined` means that it didn't happen. */
  async ask<T>(work: (sql: postgres.Sql) => PromiseLike<T>): Promise<T | undefined> {
    const { sql } = this
    // A handful may wait for the one connection; more than that means it is stuck.
    if (!sql || !this.open || this.busy >= 20) return
    this.busy++
    try {
      return await this.inTime(this.patient(() => work(sql)))
    } catch (error) {
      // When the fault is in the question itself, nobody else may notice. Without a code it went wrong before it got to the database.
      const { code } = error as { code?: unknown }
      if (code === undefined && error !== LATE || ITS_OWN.test(String(code))) this.say('dropped one: ' + (code ?? (error instanceof Error ? error.name : 'error')))
      else this.fail(error)
    } finally {
      this.busy--
    }
  }
  /**
   * Several things, all of them or none. When it takes too long we stop waiting, but the database goes on: this way it doesn't
   * finish something that we already said didn't happen.
   */
  async whole<T>(work: (sql: postgres.TransactionSql) => Promise<T>): Promise<T | undefined> {
    let late = false
    const done = await this.ask(sql => sql.begin(async (sql) => {
      const result = await work(sql)
      if (late) throw Object.assign(new Error('too late'), { code: '22000' })
      return result
    }) as Promise<T>)
    late = true
    return done
  }
  async stop() {
    this.ended = true
    this.open = false
    clearTimeout(this.timer)
    await this.sql?.end({ timeout: 1 }).catch(() => {})
  }

  private async migrate(sql: postgres.Sql) {
    await sql.begin(async (sql) => {
      await sql`select pg_advisory_xact_lock(5990)`
      await sql`create table if not exists migrations (name text primary key, ran_at timestamptz not null default now())`
      const done = new Set((await sql`select name from migrations`).map(({ name }) => name))
      for (const [name, text] of MIGRATIONS) if (!done.has(name)) {
        await sql.unsafe(text)
        await sql`insert into migrations (name) values (${name})`
      }
    })
  }
  /**
   * Three copies of the site share two connections (DEPLOYMENT.md), so each gives its own back after a few seconds. When
   * both are taken, wait for one. That answer comes before any work has begun, so asking again does nothing twice.
   */
  private async patient<T>(work: () => PromiseLike<T>) {
    for (const end = Date.now() + this.patience; ;) {
      try {
        return await work()
      } catch (error) {
        if ((error as { code?: unknown }).code !== '53300' || Date.now() > end) throw error
        await new Promise(resolve => setTimeout(resolve, 150 + Math.random() * 200))
      }
    }
  }
  private async inTime<T>(work: Promise<T>) {
    let timer: ReturnType<typeof setTimeout> | undefined
    // When time is up we stop listening, so a late failure must not end the server.
    work.catch(() => {})
    try {
      return await Promise.race([work, new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(LATE), this.patience)
      })])
    } finally {
      clearTimeout(timer)
    }
  }
  private fail(error: unknown) {
    if (this.ended) return
    // Never the error itself: it can hold what somebody typed.
    this.say('closed for now: ' + (error === LATE ? LATE.message : (error as { code?: string }).code ?? 'error'))
    this.open = false
    clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.start(), this.pause)
    this.timer.unref?.()
  }
  private last = ''
  private say(text: string) {
    if (text !== this.last) console.info('Database: ' + text)
    this.last = text
  }
}

export const database = new Database(process.env.DATABASE_URL)
