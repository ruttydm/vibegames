import type { Opened, Swapped } from '../../../app/utils/finds'

/** Open a box, swap spares, put a picture on the table or wear a stamp. The server decides what was in a box. */
export default defineEventHandler(async (event): Promise<Opened | Swapped | object> => {
  const data = await posted(event), { find, picture } = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>
  const account = await player(getHeader(event, 'cookie'))
  if (!account) throw createError({ statusCode: accounts.open ? 401 : 503 })
  if (!turns.allow(String(account.id))) throw createError({ statusCode: 429 })
  const deed = getRouterParam(event, 'deed')
  const done = deed === 'open' ? await finds.open(account) : deed === 'swap' ? await finds.swap(account, find) : deed === 'table' ? await finds.choose(account, picture) : deed === 'stamp' ? await finds.wear(account, find) : null
  if (done === null) throw createError({ statusCode: 404 })
  if (!done) throw createError({ statusCode: 503 })
  if (done === 'none' || done === 'no') throw createError({ statusCode: 409 })
  return done === 'done' ? {} : done
})
