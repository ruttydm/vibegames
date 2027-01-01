import type { Settled } from '../../../app/utils/levels'

/** A game starts, goes on or ends for somebody with an account. */
export default defineEventHandler(async (event): Promise<{ id?: string; gone?: 'here' | 'elsewhere'; settled?: Settled }> => {
  const data = await posted(event), deed = getRouterParam(event, 'deed'), play = readPlay(data)
  const account = await player(getHeader(event, 'cookie'))
  if (!account) throw createError({ statusCode: 401 })
  if (!play) throw createError({ statusCode: 400 })
  const { id } = data as { id?: unknown }, gone = () => ({ gone: plays.elsewhere(account) ? 'elsewhere' as const : 'here' as const })
  switch (deed) {
    case 'begin':
      if (!starts.allow(String(account.id))) throw createError({ statusCode: 429 })
      return { id: plays.begin(account, play) }
    case 'beat': return plays.beat(account, id, play) ? {} : gone()
    case 'end': {
      const known = plays.beat(account, id, play)
      return known ? { settled: await plays.end(account, id, play) } : gone()
    }
  }
  throw createError({ statusCode: 404 })
})
