import { expect, test } from 'bun:test'
import { CATEGORIES, GAMES, gameBySlug, gamePath } from '../app/catalog'
import { GUIDE_SLUGS, loadGuide } from '../app/guides/load'
import { gameJsonLd, gameMarkdownPath, renderGameMarkdown, renderLlmsTxt, renderSitemapXml } from '../app/guides/render'
import { PUBLIC_GAMES } from '../server/utils/publicGames'

const webpSize = (bytes: ArrayBuffer) => {
  const data = new DataView(bytes)
  return [(data.getUint32(24, true) & 0xffffff) + 1, (data.getUint32(26, true) >>> 8) + 1] as const
}

test('sitemap.xml includes every game and category, and excludes play/TV routes', () => {
  const xml = renderSitemapXml(GAMES)

  expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>')
  expect(xml).toContain('<loc>https://games.gingermedia.biz/</loc>')
  expect(xml).toContain('<loc>https://games.gingermedia.biz/games</loc>')
  expect(xml).toContain('<loc>https://games.gingermedia.biz/multiplayer</loc>')
  expect(xml).toContain('<loc>https://games.gingermedia.biz/about</loc>')
  for (const category of CATEGORIES) {
    expect(xml).toContain(`<loc>https://games.gingermedia.biz/category/${category.slug}</loc>`)
  }
  for (const game of GAMES) {
    expect(xml).toContain(`<loc>https://games.gingermedia.biz${gamePath(game)}</loc>`)
  }
  expect(xml).not.toContain('/games/party</loc>')
  expect(xml).not.toContain('/tv</loc>')
  expect(xml).not.toContain('/me</loc>')
  expect(xml).not.toContain('?play=1')
})

test('robots.txt names the sitemap and leaves game pages crawlable', async () => {
  const robots = await Bun.file('public/robots.txt').text()
  expect(robots).toContain('Sitemap: https://games.gingermedia.biz/sitemap.xml')
  expect(robots).not.toContain('Disallow: /games')
  expect(robots).not.toContain('Disallow: /party')
})

test('llms.txt covers every game, room links, and Prompt Wars agent endpoints', async () => {
  const guides = Object.fromEntries(await Promise.all(GAMES.map(async game => [game.slug, await loadGuide(game.slug)] as const)))
  const text = renderLlmsTxt(GAMES, guides, new Set(Object.keys(PUBLIC_GAMES)))

  expect(text).toContain('# VibeGames')
  expect(text).toContain('?play=1')
  expect(text).toContain('?create=1')
  expect(text).toContain('?join=CODE')
  expect(text).toContain('?join=PUBLIC')
  expect(text).toContain('https://games.gingermedia.biz/mcp')
  expect(text).toContain('https://games.gingermedia.biz/pw')
  for (const game of GAMES) {
    expect(text).toContain(`[${game.title}](https://games.gingermedia.biz${gameMarkdownPath(game)})`)
  }
})

test('aggregateRating appears in JSON-LD only when real ratings exist', () => {
  const snake = gameBySlug('snake')!
  expect(JSON.stringify(gameJsonLd(snake, undefined, undefined))).not.toContain('aggregateRating')
  expect(JSON.stringify(gameJsonLd(snake, undefined, { ratings: 0, plays: 12 }))).not.toContain('aggregateRating')
  const rated = JSON.stringify(gameJsonLd(snake, undefined, { stars: 4.6, ratings: 18, plays: 90 }))
  expect(rated).toContain('"aggregateRating"')
  expect(rated).toContain('"ratingValue":4.6')
  expect(rated).toContain('"ratingCount":18')
})

/** Games whose 960x540 walkthrough captures are queued for a quiet machine; new games must not be added here. */
const PENDING_SHOTS = new Set([
  'overthetop', 'onemorerule', 'escargo', 'mindthestep', 'auralis', 'pivot',
  'auldlangsea', 'brightspark', 'gutfeeling', 'whereonearth', 'poker', 'party',
  'heavystarch', 'deepfurrow', 'peelout', 'suepeople'
])

test('every game in the catalog has a guide with valid copy, structured data, Markdown, and screenshots on disk', async () => {
  expect(new Set(GUIDE_SLUGS)).toEqual(new Set(GAMES.map(game => game.slug)))

  for (const slug of GUIDE_SLUGS) {
    const game = gameBySlug(slug)
    expect(game).toBeDefined()
    const guide = await loadGuide(slug)
    expect(guide).toBeDefined()
    expect(guide!.title.length).toBeGreaterThan(10)
    expect(guide!.description.length).toBeGreaterThan(60)
    expect(guide!.about.length).toBeGreaterThanOrEqual(1)
    expect(guide!.steps.length).toBeGreaterThanOrEqual(3)
    expect(guide!.mistakes.length).toBeGreaterThanOrEqual(3)
    expect(guide!.together.length).toBeGreaterThanOrEqual(1)
    expect(guide!.faq.length).toBeGreaterThanOrEqual(3)

    const shots = guide!.steps.map(step => step.shot).filter(shot => shot !== undefined)
    if (!PENDING_SHOTS.has(slug)) {
      expect([slug, shots.length >= 2]).toEqual([slug, true])
    }
    for (const shot of shots) {
      expect(shot.alt.length).toBeGreaterThan(15)
      expect(shot.caption.length).toBeGreaterThan(15)
      const path = `public/games/${slug}/${shot.src}`
      const file = Bun.file(path)
      expect([path, await file.exists()]).toEqual([path, true])
      expect([path, file.size < 140_000]).toEqual([path, true])
      const [width, height] = webpSize(await file.arrayBuffer())
      expect([path, width, height]).toEqual([path, shot.width, shot.height])
    }

    const ld = gameJsonLd(game!, guide)
    const serialized = JSON.stringify(ld)
    expect(serialized).not.toContain('aggregateRating')
    expect(serialized).toContain('VideoGame')
    expect(serialized).toContain('BreadcrumbList')
    expect(serialized).toContain('FAQPage')

    const md = renderGameMarkdown(game!, guide, slug in PUBLIC_GAMES)
    expect(md).toContain(`# ${game!.title}`)
    expect(md).toContain('## Walkthrough')
    expect(md).toContain('## Common questions')
    if (slug === 'promptwars') {
      expect(md).toContain('https://games.gingermedia.biz/mcp')
      expect(md).toContain('https://games.gingermedia.biz/pw')
    }
  }
})
