import type { H3Event } from 'h3'

/** What a page of ours sent. JSON only, so another website can't send anything from its visitors. */
export async function posted(event: H3Event, most = 4096): Promise<unknown> {
  setHeader(event, 'Cache-Control', 'no-store')
  if (!/^application\/json\b/i.test(getHeader(event, 'content-type') ?? '')) throw createError({ statusCode: 415 })
  const size = Number(getHeader(event, 'content-length'))
  if (!(size > 0 && size <= most)) throw createError({ statusCode: 413 })
  try {
    return JSON.parse(await readRawBody(event) ?? '')
  } catch {
    // Not JSON after all.
  }
}
/** Where somebody comes from, only to count. It stays in memory and is never kept. */
export const sender = (event: H3Event) => addressKey(getRequestIP(event, { xForwardedFor: true }))
