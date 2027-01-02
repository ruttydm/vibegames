import { expect, test } from 'bun:test'
import { gamePictures, seats, useGames } from '../app/composables/useGames'
import { roomPath } from '../app/utils/rooms'

test('each listed game has a thumbnail and a playable category', async () => {
  const catalog = useGames()
  const games = catalog.getAllGames()
  expect(new Set(games.map(game => game.slug)).size).toBe(games.length)
  for (const game of games) {
    // One world for everybody has no room that a TV could show
    expect(game.plays.includes('tv')).toBe(!game.world)
    expect(game.plays).toContain('touch')
    const art = await Bun.file('public' + game.thumbnail).text()
    expect(art).toContain(`fill="${game.ground}" d="M0 0h320v180H0z"`)
    expect(await Bun.file(`public/games/${game.slug}/og.png`).exists()).toBe(true)
    for (const picture of gamePictures(game)) {
      const file = Bun.file('public' + picture)
      expect([picture, await file.exists()]).toEqual([picture, true])
      // Somebody who looks at every box shouldn't load megabytes
      expect([picture, file.size < 25_000]).toEqual([picture, true])
      const data = new DataView(await file.arrayBuffer())
      // The way a browser writes a WebP: each side, less one, in three bytes
      expect([picture, (data.getUint32(24, true) & 0xffffff) + 1, (data.getUint32(26, true) >>> 8) + 1]).toEqual([picture, 480, 270])
    }
    if (game.slug !== 'party') expect(await Bun.file(`public/games/${game.slug}/hero.svg`).exists()).toBe(true)
    for (const category of game.categories) expect(catalog.getCategoryBySlug(category)).toBeDefined()
  }
  for (const category of catalog.getAllCategories()) {
    expect(catalog.getGamesByCategory(category.slug).length).toBeGreaterThan(0)
  }
  expect(catalog.getMultiplayerGames().map(game => game.slug)).toEqual(['snake', 'asteroids', 'evosim', 'antcolony', 'liquidwar', 'lunar', 'waterloo', 'mudcrowns', 'deepfurrow', 'digin', 'overthetop', 'auralis', 'wingit', 'whatgoesaround', 'promptwars', 'auldlangsea', 'brightspark', 'gutfeeling', 'whereonearth', 'onemorerule', 'bumpercrop', 'mindthestep', 'escargo', 'pivot', 'suepeople', 'peelout', 'poker', 'notmymess', 'treadlightly', 'heavystarch', 'party'])
  expect(catalog.getNightGames().map(game => game.slug)).toEqual(catalog.getMultiplayerGames().filter(game => !game.world).map(game => game.slug))
})

test('a browser can read every label: each tag that opens also closes', async () => {
  for (const { slug } of useGames().getAllGames()) {
    for (const name of ['thumbnail', 'hero']) {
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
  expect(roomPath('rock-7q2b')).toBe('/games/asteroids?join=ROCK-7Q2B')
  expect(roomPath(' snak-7q2b ')).toBe('/games/snake?join=SNAK-7Q2B')
  expect(roomPath('EVO-3F0A9')).toBe('/games/evosim?join=EVO-3F0A9')
  expect(roomPath('sea-7q2b')).toBe('/games/auldlangsea?join=SEA-7Q2B')
  expect(roomPath('iq-7q2b')).toBe('/games/brightspark?join=IQ-7Q2B')
  expect(roomPath('card-7q2b')).toBe('/games/poker?join=CARD-7Q2B')
  expect(roomPath('4c07be')).toBe('/games/antcolony?join=4C07BE')
  expect(roomPath('liq-7q2b')).toBe('/games/liquidwar?join=LIQ-7Q2B')
  expect(roomPath('gut-7q2b')).toBe('/games/gutfeeling?join=GUT-7Q2B')
  expect(roomPath('map-7q2b')).toBe('/games/whereonearth?join=MAP-7Q2B')
  expect(roomPath('rule-7q2b')).toBe('/games/onemorerule?join=RULE-7Q2B')
  expect(roomPath('crop-7q2b')).toBe('/games/bumpercrop?join=CROP-7Q2B')
  expect(roomPath('step-7q2b')).toBe('/games/mindthestep?join=STEP-7Q2B')
  expect(roomPath('slow-7q2b')).toBe('/games/escargo?join=SLOW-7Q2B')
  expect(roomPath('orb-7q2b')).toBe('/games/whatgoesaround?join=ORB-7Q2B')
  expect(roomPath('wing-7q2b')).toBe('/games/wingit?join=WING-7Q2B')
  expect(roomPath('mess-7q2b')).toBe('/games/notmymess?join=MESS-7Q2B')
  expect(roomPath('wat-7q2b')).toBe('/games/waterloo?join=WAT-7Q2B')
  expect(roomPath('mud-7q2b')).toBe('/games/mudcrowns?join=MUD-7Q2B')
  expect(roomPath('furr-7q2b')).toBe('/games/deepfurrow?join=FURR-7Q2B')
  expect(roomPath('dig-7q2b')).toBe('/games/digin?join=DIG-7Q2B')
  expect(roomPath('sand-7q2b')).toBe('/games/treadlightly?join=SAND-7Q2B')
  expect(roomPath('top-7q2b')).toBe('/games/overthetop?join=TOP-7Q2B')
  expect(roomPath('peel-7q2b')).toBe('/games/peelout?join=PEEL-7Q2B')
  expect(roomPath('war-7q2b')).toBe('/games/promptwars?join=WAR-7Q2B')
  expect(roomPath('MOON-7Q2B')).toBe('/games/lunar?join=MOON-7Q2B')
  expect(roomPath('sue-7q2b')).toBe('/games/suepeople?join=SUE-7Q2B')
  expect(roomPath('piv-7q2b')).toBe('/games/pivot?join=PIV-7Q2B')
  expect(roomPath('spud-7q2b')).toBe('/games/heavystarch?join=SPUD-7Q2B')
  expect(roomPath('7Q2B')).toBe('/party/7Q2B/play')
  expect(roomPath('PRTY-7Q2B')).toBe('/party/7Q2B/play')
  for (const code of ['', 'SNAK-', 'EVO-ZZZZZ', '../admin', 'hello!']) expect(roomPath(code)).toBeNull()
})

test('the player picker finds games that seat the group', () => {
  const fits = (n: number) => useGames().getAllGames().filter(game => seats(game, n)).map(game => game.slug)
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
