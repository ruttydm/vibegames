import { expect, test } from 'bun:test'
import { artOf, CATEGORIES, endless, GAMES, nightGames, picturesOf, seats, timeOf, type Game } from '../app/catalog'
import { chartsOf, likedOrder, NO_CHARTS } from '../app/catalog/charts'
import { ANY, find, queryOf, wishOf } from '../app/catalog/find'
import { exampleOf, roomPath } from '../app/catalog/rooms'

test('each listed game has a thumbnail and a playable category', async () => {
  expect(new Set(GAMES.map(game => game.slug)).size).toBe(GAMES.length)
  for (const game of GAMES) {
    // One world for everybody has no room that a TV could show
    expect(game.plays.includes('tv')).toBe(!game.world)
    expect(game.plays).toContain('touch')
    const art = await Bun.file('public' + artOf(game)).text()
    expect(art).toContain(`fill="${game.ground}" d="M0 0h320v180H0z"`)
    for (const file of ['card.svg', 'og.png']) expect([game.slug, file, await Bun.file(`public/games/${game.slug}/${file}`).exists()]).toEqual([game.slug, file, true])
    for (const picture of picturesOf(game)) {
      const file = Bun.file('public' + picture)
      expect([picture, await file.exists()]).toEqual([picture, true])
      // Somebody who looks at every box shouldn't load megabytes
      expect([picture, file.size < 25_000]).toEqual([picture, true])
      const data = new DataView(await file.arrayBuffer())
      // The way a browser writes a WebP: each side, less one, in three bytes
      expect([picture, (data.getUint32(24, true) & 0xffffff) + 1, (data.getUint32(26, true) >>> 8) + 1]).toEqual([picture, 480, 270])
    }
    if (game.slug !== 'party') expect(await Bun.file(`public/games/${game.slug}/hero.svg`).exists()).toBe(true)
    expect([game.slug, game.what.length < 28]).toEqual([game.slug, true])
    expect(game.since).toMatch(/^\d{4}-\d\d-\d\d$/)
    // A game has rooms or is a world; Midnight Fever has a page of its own.
    expect([game.slug, !!game.room !== !!game.world]).toEqual([game.slug, game.slug !== 'party'])
    if (game.minutes) expect([game.slug, game.minutes[0] > 0 && game.minutes[0] <= game.minutes[1]]).toEqual([game.slug, true])
  }
  // Every file in the folder is in the list.
  expect([...new Bun.Glob('*.ts').scanSync('app/catalog/games')].length).toBe(GAMES.length + 1)
  for (const { slug } of CATEGORIES) expect(GAMES.some(({ categories }) => categories.includes(slug))).toBe(true)
  expect(nightGames().map(game => game.slug)).toEqual(GAMES.map(({ slug }) => slug).filter(slug => slug !== 'auralis'))
  expect(GAMES.filter(endless).map(({ slug }) => slug).sort()).toEqual(['antcolony', 'auralis', 'evosim', 'wingit'])
})

test('a browser can read every label: each tag that opens also closes', async () => {
  for (const { slug } of GAMES) {
    for (const name of ['thumbnail', 'hero', 'card']) {
      const file = Bun.file(`public/games/${slug}/${name}.svg`), open: string[] = []
      if (!await file.exists()) continue
      for (const [, end, tag, alone] of (await file.text()).matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) {
        if (end) expect([slug, name, open.pop()]).toEqual([slug, name, tag])
        else if (!alone) open.push(tag!)
      }
      expect([slug, name, ...open]).toEqual([slug, name])
    }
  }
})

test('every kind of room code opens its own game', () => {
  for (const game of GAMES) if (game.room) expect(roomPath(exampleOf(game)!.toLowerCase())).toBe(`/games/${game.slug}?join=${exampleOf(game)}`)
  expect(roomPath(' snak-7q2b ')).toBe('/games/snake?join=SNAK-7Q2B')
  expect(roomPath('7Q2B')).toBe('/party/7Q2B/play')
  expect(roomPath('PRTY-7Q2B')).toBe('/party/7Q2B/play')
  for (const code of ['', 'SNAK-', 'EVO-ZZZZZ', '../admin', 'hello!']) expect(roomPath(code)).toBeNull()
})

test('the player picker finds games that seat the group', () => {
  const fits = (n: number) => GAMES.filter(game => seats(game, n)).map(game => game.slug)
  expect(fits(1)).not.toContain('party')
  expect(fits(1)).not.toContain('pivot')
  expect(fits(2)).toContain('asteroids')
  expect(fits(2)).toContain('pivot')
  expect(fits(2)).toContain('deepfurrow')
  expect(fits(2)).toContain('heavystarch')
  expect(fits(4)).toContain('digin')
  expect(fits(5)).toEqual(['snake', 'liquidwar', 'lunar', 'waterloo', 'mudcrowns', 'overthetop', 'auralis', 'wingit', 'whatgoesaround', 'auldlangsea', 'brightspark', 'gutfeeling', 'whereonearth', 'onemorerule', 'poker', 'notmymess', 'party'])
  expect(fits(9)).toEqual(['snake', 'liquidwar', 'auralis', 'wingit', 'brightspark', 'gutfeeling', 'party'])
})

const fake = (slug: string, more: Partial<Game> = {}): Game => ({ ...GAMES[0]!, slug, title: slug, label: slug, what: '', description: '', tagline: '', since: '2027-01-01', ...more })
test('the best liked first: stars, then plays, and a lone five stars beats nobody', () => {
  const games = ['lone', 'loved', 'played', 'quiet', 'hated'].map(slug => fake(slug)), stars = (game: string, average: number, ratings: number) => ({ game, stars: average * ratings, ratings })
  const rated = [stars('lone', 5, 1), stars('loved', 4.7, 50), stars('played', 4.2, 40), stars('hated', 2, 30)]
  expect(likedOrder(games, rated, [{ game: 'quiet', plays: 3, back: 0 }, { game: 'played', plays: 90, back: 30 }])).toEqual(['loved', 'played', 'lone', 'quiet', 'hated'])
  // Without stars it is plays, where coming back another day weighs more, and then the newest.
  expect(likedOrder([fake('old', { since: '2026-01-01' }), fake('new'), fake('once'), fake('again')], [], [{ game: 'once', plays: 10, back: 0 }, { game: 'again', plays: 8, back: 4 }])).toEqual(['again', 'once', 'new', 'old'])
  // Everybody sees the average from the first rating on, and how many there are.
  expect(chartsOf(games, rated, [{ game: 'lone', plays: 4, back: 1 }]).games).toMatchObject({ lone: { stars: 5, ratings: 1, plays: 4 }, loved: { stars: 4.7, ratings: 50, plays: 0 } })
  expect(chartsOf(games, [], []).games).toEqual({})
})
test('finding a game by word, people, time and kind', () => {
  const found = (wish: Partial<typeof ANY>, charts = NO_CHARTS) => find(GAMES, { ...ANY, ...wish }, charts).map(({ slug }) => slug)
  expect(found({})).toHaveLength(GAMES.length)
  expect(found({ text: 'snake' })[0]).toBe('snake')
  expect(found({ text: 'CHESS' })[0]).toBe('onemorerule')
  expect(found({ text: 'midnight fever' })).toEqual(['party'])
  expect(found({ text: 'dont' })).toContain('snake')
  expect(found({ text: 'zzz' })).toEqual([])
  expect(found({ people: 1 })).not.toContain('party')
  expect(found({ people: 9, kind: 'quiz' }).sort()).toEqual(['brightspark', 'gutfeeling'])
  expect(found({ time: 5 }).every(slug => GAMES.find(game => game.slug === slug)!.minutes![1] <= 5)).toBe(true)
  expect(found({ time: Infinity }).sort()).toEqual(['antcolony', 'auralis', 'evosim', 'wingit'])
  expect(found({ sort: 'liked' }, { games: {}, liked: ['poker', 'lunar'] }).slice(0, 2)).toEqual(['poker', 'lunar'])
  expect(found({ sort: 'played' }, { games: { mudcrowns: { ratings: 0, plays: 9 } }, liked: [] })[0]).toBe('mudcrowns')
  expect(found({ sort: 'quick' })[0]).toBe('treadlightly')
  expect(found({ sort: 'quick' }).slice(-4).sort()).toEqual(['antcolony', 'auralis', 'evosim', 'wingit'])
})
test('a search survives in the address, and nonsense in it is left out', () => {
  const kinds = CATEGORIES.map(({ slug }) => slug), wish = { text: 'war', people: 3, time: Infinity, kind: 'strategy', sort: 'new' } as const
  expect(wishOf(JSON.parse(JSON.stringify(queryOf(wish))), kinds)).toEqual(wish)
  expect(wishOf({ q: ['a'], players: 'x', time: '7', kind: 'nope', sort: 'toString' }, kinds)).toEqual(ANY)
  expect(JSON.stringify(queryOf(ANY))).toBe('{}')
})
test('time reads like on a box', () => {
  const time = (minutes: Game['minutes']) => timeOf({ minutes })
  expect([time([4, 4]), time([10, 20]), time([60, 120]), time(null)]).toEqual(['4 min', '10–20 min', '1–2 h', 'No end'])
})
