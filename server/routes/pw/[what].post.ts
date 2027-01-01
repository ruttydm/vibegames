import { agentCall, caller, COMMANDS, LIMITS, type Command } from '../../utils/wars'

/** The agent API behind the command line tool: form fields or JSON in, plain text (or a picture) out. */
export default defineEventHandler(async (event) => {
  const what = getRouterParam(event, 'what') as Command
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  setHeader(event, 'Cache-Control', 'no-store')
  if (!COMMANDS.includes(what)) {
    setResponseStatus(event, 404)
    return `There is no "${String(what).slice(0, 20)}". Commands: ${COMMANDS.join(', ')}`
  }
  // Counted while it comes in, because not everybody says beforehand how long it is.
  const parts: Buffer[] = []
  let size = Number(getHeader(event, 'content-length') ?? 0)
  if (size <= LIMITS.body) {
    size = 0
    for await (const part of event.node.req) {
      size += part.length
      if (size > LIMITS.body) break
      parts.push(part)
    }
  }
  const raw = Buffer.concat(parts).toString('utf8')
  if (size > LIMITS.body) {
    setResponseStatus(event, 413)
    return 'Too much at once: 64 kB at most'
  }
  const json = getHeader(event, 'content-type')?.includes('json')
  const args: Record<string, unknown> = what === 'orders' && json ? { orders: raw } : json ? safe(raw) : Object.fromEntries(new URLSearchParams(raw))
  if (getQuery(event).dry) args.dry = true
  const gone = new AbortController()
  event.node.res.on('close', () => gone.abort())
  const { text, image, status } = await agentCall(getHeader(event, 'authorization')?.replace(/^Bearer /i, '') ?? '', what, args, caller(new Headers(getRequestHeaders(event) as Record<string, string>)) || (getRequestIP(event) ?? ''), gone.signal)
  setResponseStatus(event, status)
  if (!image) return text
  setHeader(event, 'Content-Type', 'image/png')
  return image
})
function safe(raw: string): Record<string, unknown> {
  try {
    const data = JSON.parse(raw)
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {}
  } catch {
    return {}
  }
}
