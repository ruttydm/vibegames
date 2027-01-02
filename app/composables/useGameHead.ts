import type { Ref } from 'vue'
import type { Game } from '~/catalog'
import type { Charts } from '~/catalog/charts'
import { gameJsonLd, gameMarkdownPath } from '~/guides/render'
import type { GameGuide } from '~/guides/types'

/**
 * Sets title, meta description, share card, canonical, Markdown alternate link,
 * optional noindex (for play/room/TV states) and JSON-LD (including public ratings when present).
 */
export function useGameHead(
  game: Game,
  guide: Ref<GameGuide | null | undefined>,
  options: { noindex?: Ref<boolean>; fallbackTitle?: string; fallbackDescription?: string } = {}
) {
  const markdownPath = gameMarkdownPath(game)
  const { data: charts } = useFetch<Charts>('/api/charts')

  useSiteMeta(
    guide.value?.title ?? options.fallbackTitle ?? `${game.title} – ${game.what}`,
    guide.value?.description ?? options.fallbackDescription ?? game.description,
    `/games/${game.slug}/og.png`
  )
  useHead(() => ({
    meta: options.noindex?.value ? [{ name: 'robots', content: 'noindex, follow' }] : [],
    link: [{ rel: 'alternate', type: 'text/markdown', href: SITE + markdownPath, title: `${game.title} (Markdown)` }],
    script: [{
      type: 'application/ld+json',
      innerHTML: JSON.stringify(gameJsonLd(game, guide.value ?? undefined, charts.value?.games[game.slug]))
    }]
  }))
}
