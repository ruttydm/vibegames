import type { H3Event } from 'h3'
import { request, type IncomingMessage } from 'node:http'
import { copyOf, inCopy } from '../../app/utils/copies'
import { leadsHere } from './roomCode'

const PASS = ['content-type', 'accept', 'authorization', 'mcp-protocol-version', 'mcp-session-id', 'cf-connecting-ip', 'x-forwarded-for', 'x-forwarded-proto', 'host']

/** When this message is about a war in another copy of the site, ask that copy and pass its answer on. */
export async function elsewhere(event: H3Event, most: number) {
  const router = process.env.ROUTER
  if (!router || event.method !== 'POST' || !(Number(getHeader(event, 'content-length')) <= most)) return
  const body = await readRawBody(event) ?? '', code = body.match(/"pw-([A-Z0-9]{4})-\w{26}"/)?.[1]
  if (!code || leadsHere(code)) return
  const headers = Object.fromEntries(PASS.flatMap(name => getHeader(event, name) ? [[name, getHeader(event, name)!]] : []))
  const answer = await new Promise<IncomingMessage>((resolve, reject) => {
    const ask = request(router + inCopy('/mcp', copyOf(code)), { method: 'POST', headers: { ...headers, 'content-length': Buffer.byteLength(body) } }, resolve).on('error', reject)
    event.node.res.on('close', () => ask.destroy())
    ask.end(body)
  })
  setResponseStatus(event, answer.statusCode)
  setHeader(event, 'Content-Type', answer.headers['content-type'] ?? 'text/plain')
  return answer
}
