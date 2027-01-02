import { gamePath, playerRange } from '../composables/useGames'
import type { Category, Game } from '../types/game'
import { ACHIEVEMENTS } from '../utils/achievements'
import { PICTURE_OF } from '../utils/finds'
import { publicPath } from '../utils/matches'
import { ROOM_EXAMPLES, WATCHABLE_TV } from '../utils/rooms'
import { SITE } from '../utils/site'
import type { GameGuide } from './types'

export interface Crumb {
  name: string
  to?: string
}

export const gameMarkdownPath = (game: Pick<Game, 'slug'>) =>
  game.slug === 'party' ? '/party.md' : `/games/${game.slug}.md`

export function gameBreadcrumbs(game: Game, categories: Category[]): Crumb[] {
  const primary = categories.find(category => category.slug === game.categories[0])
  return [
    { name: 'Home', to: '/' },
    { name: 'All games', to: '/games' },
    ...(primary ? [{ name: primary.name, to: `/category/${primary.slug}` }] : []),
    { name: game.title }
  ]
}

export function breadcrumbJsonLd(crumbs: Crumb[], currentPath: string) {
  return {
    '@type': 'BreadcrumbList',
    'itemListElement': crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      'position': index + 1,
      'name': crumb.name,
      'item': `${SITE}${(crumb.to ?? currentPath).replace(/\/$/, '') || '/'}`
    }))
  }
}

export function itemListJsonLd(name: string, games: Game[]) {
  return {
    '@type': 'ItemList',
    name,
    'numberOfItems': games.length,
    'itemListElement': games.map((game, index) => ({
      '@type': 'ListItem',
      'position': index + 1,
      'item': {
        '@type': 'VideoGame',
        'name': game.title,
        'description': game.description,
        'url': `${SITE}${gamePath(game)}`,
        'image': `${SITE}/games/${game.slug}/og.png`
      }
    }))
  }
}

export function gameJsonLd(game: Game, guide: GameGuide | undefined, categories: Category[]) {
  const path = gamePath(game)
  const url = `${SITE}${path}`
  const genres = game.categories.map(slug => categories.find(category => category.slug === slug)?.name ?? slug)
  const minPlayers = game.minPlayers ?? 1
  const maxPlayers = game.maxPlayers ?? 1
  const shots = (guide?.steps ?? [])
    .map(step => step.shot)
    .filter((shot): shot is NonNullable<typeof shot> => !!shot)
    .map(shot => ({
      '@type': 'ImageObject',
      'url': `${SITE}/games/${game.slug}/${shot.src}`,
      'width': shot.width,
      'height': shot.height,
      'caption': shot.caption
    }))

  const app: Record<string, unknown> = {
    '@type': ['VideoGame', 'WebApplication'],
    'name': game.title,
    url,
    'description': guide?.description ?? game.description,
    'image': `${SITE}/games/${game.slug}/og.png`,
    'genre': genres,
    'playMode': minPlayers > 1 ? 'MultiPlayer' : maxPlayers > 1 ? ['SinglePlayer', 'MultiPlayer'] : 'SinglePlayer',
    'numberOfPlayers': {
      '@type': 'QuantitativeValue',
      'minValue': minPlayers,
      'maxValue': maxPlayers
    },
    'gamePlatform': 'Web Browser',
    'applicationCategory': 'Game',
    'operatingSystem': 'Web Browser',
    'isAccessibleForFree': true,
    'offers': {
      '@type': 'Offer',
      'price': '0',
      'priceCurrency': 'USD',
      'availability': 'https://schema.org/InStock'
    },
    'publisher': {
      '@type': 'Organization',
      'name': 'VibeGames',
      'url': SITE
    }
  }
  if (shots.length) app.screenshot = shots

  const graph: Record<string, unknown>[] = [
    app,
    breadcrumbJsonLd(gameBreadcrumbs(game, categories), path)
  ]
  if (guide?.faq.length) {
    graph.push({
      '@type': 'FAQPage',
      'mainEntity': guide.faq.map(({ question, answer }) => ({
        '@type': 'Question',
        'name': question,
        'acceptedAnswer': {
          '@type': 'Answer',
          'text': answer
        }
      }))
    })
  }
  return { '@context': 'https://schema.org', '@graph': graph }
}

const GEAR_LABEL = {
  keyboard: 'Keyboard',
  touch: 'Touch',
  mouse: 'Mouse',
  tv: 'TV and phones'
} as const

export function gameLinks(game: Game, hasPublicMatch: boolean): { label: string; url: string; note?: string }[] {
  const base = `${SITE}${gamePath(game)}`
  const links: { label: string; url: string; note?: string }[] = [{ label: 'Game page', url: base }]
  if (game.slug === 'party') {
    links.push(
      { label: 'Host on TV', url: `${SITE}/party?host=1`, note: 'Opens a room directly on the shared screen.' },
      { label: 'Join from a phone', url: `${SITE}/party/CODE/play`, note: 'Replace CODE with the four characters on the TV, e.g. 7Q2B.' }
    )
    return links
  }
  links.push({ label: 'Play solo', url: `${base}?play=1` })
  if (game.mode === 'coop') {
    links.push({ label: 'Open a private room', url: `${base}?create=1` })
    if (game.plays.includes('tv')) {
      links.push({ label: 'Host on a TV', url: `${base}?create=1&tv=1`, note: 'Shows a QR code and room code for phones to join.' })
    }
    const example = ROOM_EXAMPLES[game.slug]
    if (example) {
      links.push({ label: 'Join by room code', url: `${base}?join=CODE`, note: `Code shape: ${example}.` })
    }
    if (WATCHABLE_TV.includes(game.slug)) {
      links.push({ label: 'Watch a running room on a TV', url: `${base}?tv=1&join=CODE`, note: 'Shows the match on a second screen without taking a player seat.' })
    }
  }
  if (hasPublicMatch) {
    links.push({ label: 'Join a public match', url: `${SITE}${publicPath(game.slug)}`, note: 'Starts within 20 seconds; computer players fill empty places.' })
  }
  return links
}

export function renderGameMarkdown(game: Game, guide: GameGuide | undefined, categories: Category[], hasPublicMatch: boolean): string {
  const lines: string[] = []
  const categoryNames = game.categories.map(slug => categories.find(category => category.slug === slug)?.name ?? slug)
  const feats = ACHIEVEMENTS.filter(one => one.game === game.slug)
  const picture = PICTURE_OF[game.slug]

  lines.push(`# ${game.title}`, '')
  lines.push(`> ${guide?.description ?? game.description}`, '')
  lines.push(`- **Players:** ${playerRange(game)} (${game.company})`)
  lines.push(`- **Categories:** ${categoryNames.join(', ')}`)
  lines.push(`- **Inputs:** ${game.plays.map(play => GEAR_LABEL[play]).join(', ')}`)
  lines.push('- **Price:** Free, in your browser, no account or download needed', '')

  lines.push('## Open and play', '')
  for (const link of gameLinks(game, hasPublicMatch)) {
    lines.push(`- **${link.label}:** ${link.url}${link.note ? ` — ${link.note}` : ''}`)
  }
  lines.push('')

  if (guide) {
    lines.push(`## What ${game.title} is`, '')
    for (const paragraph of guide.about) lines.push(paragraph, '')

    lines.push('## Walkthrough', '')
    guide.steps.forEach((step, index) => {
      lines.push(`### ${index + 1}. ${step.title}`, '')
      lines.push(step.body, '')
      if (step.shot) {
        lines.push(`![${step.shot.alt}](${SITE}/games/${game.slug}/${step.shot.src})`)
        lines.push(`*${step.shot.caption}*`, '')
      }
    })

    lines.push('## What beginners get wrong', '')
    for (const mistake of guide.mistakes) lines.push(`- ${mistake}`)
    lines.push('')

    lines.push('## Playing with others', '')
    for (const paragraph of guide.together) lines.push(paragraph, '')

    if (guide.agents) {
      lines.push(`## ${guide.agents.heading}`, '')
      lines.push(guide.agents.intro, '')
      for (const item of guide.agents.items) {
        lines.push(`- **${item.label}:** ${item.detail}`)
        if (item.code) lines.push(`  \`${item.code}\``)
      }
      lines.push('')
    }
  }

  lines.push('## Controls', '')
  lines.push('| Input | Action |')
  lines.push('| --- | --- |')
  for (const control of game.controls) {
    lines.push(`| ${control.key.replaceAll('|', '\\|')} | ${control.action.replaceAll('|', '\\|')} |`)
  }
  lines.push('')

  if (guide?.faq.length) {
    lines.push('## Common questions', '')
    for (const item of guide.faq) {
      lines.push(`### ${item.question}`, '')
      lines.push(item.answer, '')
    }
  }

  if (feats.length || picture) {
    lines.push('## Achievements and finds', '')
    for (const feat of feats) {
      lines.push(`- **${feat.name}:** ${feat.how.replace(/^[^:]+: (.)/, (_, letter) => letter.toUpperCase())}`)
    }
    if (picture) {
      lines.push(`- **Picture:** [${picture[1]}](${SITE}/pictures/${picture[0]})`)
    }
    lines.push('')
  }

  lines.push(`More games: [llms.txt](${SITE}/llms.txt) · [All games](${SITE}/games)`)
  return lines.join('\n') + '\n'
}

export function renderLlmsTxt(
  games: Game[],
  categories: Category[],
  guides: Record<string, GameGuide | undefined>,
  publicSlugs: ReadonlySet<string>
): string {
  const lines: string[] = [
    '# VibeGames',
    '',
    `> ${games.length} free browser games for 1 to 40 players on phones, laptops and TVs. No account, no download and no ads. Every game has a plain Markdown guide linked below.`,
    '',
    '## How links and rooms work',
    '',
    `- Open any game page at \`${SITE}/games/<slug>\` (Midnight Fever lives at \`${SITE}/party\`).`,
    `- Start solo immediately with \`${SITE}/games/<slug>?play=1\`.`,
    `- Create a private multiplayer room with \`${SITE}/games/<slug>?create=1\`, or host on a shared TV with \`${SITE}/games/<slug>?create=1&tv=1\`.`,
    `- Join an open room by link with \`${SITE}/games/<slug>?join=CODE\` (or enter any room code on \`${SITE}/multiplayer\`).`,
    `- Join a public match directly with \`${SITE}/games/<slug>?join=PUBLIC\` on games that support public matchmaking (${[...publicSlugs].join(', ')}).`,
    `- Run a multi-game evening with one shared code on a TV at \`${SITE}/tv\` or from a phone/laptop at \`${SITE}/night\`.`,
    '',
    '## AI agents in Prompt Wars',
    '',
    `Prompt Wars (\`${SITE}/games/promptwars\`, Markdown: ${SITE}/games/promptwars.md) is a real-time Napoleonic war commanded by players’ own AI agents.`,
    `- **MCP server (Streamable HTTP):** \`${SITE}/mcp\``,
    `  - Claude Code: \`claude mcp add --transport http prompt-wars ${SITE}/mcp\``,
    `  - Codex: \`codex mcp add prompt-wars --url ${SITE}/mcp\``,
    `- **Shell CLI (zero dependencies, curl only):** download \`${SITE}/pw\` (\`curl -fsSo pw ${SITE}/pw && chmod +x pw\`).`,
    '- A human opens a war room on the site, receives a secret army token (`pw-XXXX-…`), and hands it to their agent. Call `join` with your model name, then `manual`, `map`, `report`, `orders`, and `wait`.',
    '',
    '## Games',
    ''
  ]

  for (const game of games) {
    const guide = guides[game.slug]
    const mdUrl = `${SITE}${gameMarkdownPath(game)}`
    const webUrl = `${SITE}${gamePath(game)}`
    const bits = [playerRange(game), game.company]
    if (publicSlugs.has(game.slug)) bits.push('public matches')
    const summary = guide?.description ?? game.description
    lines.push(`- [${game.title}](${mdUrl}): ${summary} (${bits.join('; ')}; play: ${webUrl})`)
  }

  lines.push('', '## Site pages and categories', '')
  lines.push(`- [Home](${SITE}/): Full catalog with player-count filter and live public match board.`)
  lines.push(`- [All games](${SITE}/games): Searchable index of all ${games.length} games with player counts and input requirements.`)
  lines.push(`- [Play together](${SITE}/multiplayer): Enter any room code, join a public match or open a private room.`)
  lines.push(`- [About](${SITE}/about): How VibeGames, accounts, sticks, achievements and boxes work.`)
  for (const category of categories) {
    const count = games.filter(game => game.categories.includes(category.slug)).length
    lines.push(`- [${category.name} games](${SITE}/category/${category.slug}): ${category.description ?? `${count} free browser ${category.name.toLowerCase()} games.`}`)
  }

  return lines.join('\n') + '\n'
}

const escapeXml = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll('\'', '&apos;')

export function renderSitemapXml(games: Game[], categories: Category[]): string {
  const paths = [
    '/',
    '/games',
    '/multiplayer',
    '/about',
    ...categories.map(category => `/category/${category.slug}`),
    ...games.map(game => gamePath(game))
  ]
  const urls = paths.map(path => `  <url><loc>${escapeXml(SITE + (path === '/' ? '/' : path))}</loc></url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}
