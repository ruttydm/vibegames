/** Page title, description, share card and canonical URL. */
export function useSiteMeta(title: string, description: string, image = '/og-image.png') {
  const url = SITE + useRoute().path.replace(/\/$/, '')
  useSeoMeta({
    title: `${title} | VibeGames`,
    description,
    ogTitle: title,
    ogDescription: description,
    ogUrl: url,
    ogImage: SITE + image,
    twitterCard: 'summary_large_image'
  })
  useHead({ link: [{ rel: 'canonical', href: url }] })
}
