/** A flag or the plan of a city, for a token out of a question. Nothing in here says whose it is. */
export default defineEventHandler(async (event) => {
  const what = concealed(getRouterParam(event, 'token') ?? ''), [kind, key] = what?.split(':') ?? []
  const assets = useStorage('assets:server')
  const found = kind === 'flag' ? (await assets.getItem<Record<string, string>>('whereonearth:flags.json'))?.[key!] : kind === 'plan' ? await assets.getItem<object>(`whereonearth:cities:${key}.json`) : undefined
  if (!found) throw createError({ statusCode: 404, statusMessage: 'Not here' })
  setHeaders(event, { 'cache-control': 'private, max-age=21600', 'x-content-type-options': 'nosniff', 'content-security-policy': 'default-src \'none\'; style-src \'unsafe-inline\'' })
  if (kind === 'flag') setHeader(event, 'content-type', 'image/svg+xml')
  return found
})
