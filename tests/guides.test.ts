import { expect, test } from 'bun:test'
import { gamePath, useGames } from '../app/composables/useGames'
import { GUIDE_SLUGS, loadGuide } from '../app/guides/load'
import { gameJsonLd, gameMarkdownPath, renderGameMarkdown, renderLlmsTxt, renderSitemapXml } from '../app/guides/render'
import { PUBLIC_GAMES } from '../server/utils/publicGames'

const webpSize = (bytes: ArrayBuffer) => {
  const data = new DataView(bytes)
  return [(data.getUint32(24, true) & 0xffffff) + 1, (data.getUint32(26, true) >>> 8) + 1] as const
}

test('sitemap.xml includes every game and category, and excludes play/TV routes', () => {
  const { getAllGames, getAllCategories } = useGames()
  const games = getAllGames()
  const categories = getAllCategories()
  const xml = renderSitemapXml(games, categories)

  expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>')
  expect(xml).toContain('<loc>https://games.gingermedia.biz/</loc>')
  expect(xml).toContain('<loc>https://games.gingermedia.biz/games</loc>')
  expect(xml).toContain('<loc>https://games.gingermedia.biz/multiplayer</loc>')
  expect(xml).toContain('<loc>https://games.gingermedia.biz/about</loc>')
  for (const category of categories) {
    expect(xml).toContain(`<loc>https://games.gingermedia.biz/category/${category.slug}</loc>`)
  }
  for (const game of games) {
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
  const { getAllGames, getAllCategories } = useGames()
  const games = getAllGames()
  const categories = getAllCategories()
  const guides = Object.fromEntries(await Promise.all(games.map(async game => [game.slug, await loadGuide(game.slug)] as const)))
  const text = renderLlmsTxt(games, categories, guides, new Set(Object.keys(PUBLIC_GAMES)))

  expect(text).toContain('# VibeGames')
  expect(text).toContain('?play=1')
  expect(text).toContain('?create=1')
  expect(text).toContain('?join=CODE')
  expect(text).toContain('?join=PUBLIC')
  expect(text).toContain('https://games.gingermedia.biz/mcp')
  expect(text).toContain('https://games.gingermedia.biz/pw')
  for (const game of games) {
    expect(text).toContain(`[${game.title}](https://games.gingermedia.biz${gameMarkdownPath(game)})`)
  }
})

test('every written guide has valid copy, structured data, Markdown, and screenshots on disk', async () => {
  const { getGameBySlug, getAllCategories } = useGames()
  const categories = getAllCategories()
  expect(GUIDE_SLUGS.length).toBeGreaterThan(0)

  for (const slug of GUIDE_SLUGS) {
    const game = getGameBySlug(slug)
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
    expect([slug, shots.length >= 2]).toEqual([slug, true])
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

    const ld = gameJsonLd(game!, guide, categories)
    const serialized = JSON.stringify(ld)
    expect(serialized).not.toContain('aggregateRating')
    expect(serialized).toContain('VideoGame')
    expect(serialized).toContain('BreadcrumbList')
    expect(serialized).toContain('FAQPage')

    const md = renderGameMarkdown(game!, guide, categories, slug in PUBLIC_GAMES)
    expect(md).toContain(`# ${game!.title}`)
    expect(md).toContain('## Walkthrough')
    expect(md).toContain('## Common questions')
    if (slug === 'promptwars') {
      expect(md).toContain('https://games.gingermedia.biz/mcp')
      expect(md).toContain('https://games.gingermedia.biz/pw')
    }
  }
})
