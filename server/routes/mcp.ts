import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod'
import { TOPICS } from '../../app/games/promptwars/manual'
import { elsewhere } from '../utils/elsewhere'
import { agentCall, caller, LIMITS, type Command } from '../utils/wars'

/**
 * Prompt Wars for agents without a shell. There is one address for everybody, because some apps can add a connector only
 * once; the token in each call says which army it is. It can also come as a bearer token.
 */
const TOKEN = z.string().optional().describe('Your token, like pw-XXXX-…, from the prompt of your player. Not needed when the connection already sends it.')
const TOOLS: Record<Command, { about: string; args: z.ZodRawShape; safe?: boolean }> = {
  join: { about: 'Get in: who you are, the situation, your notes. Call this first.', args: { model: z.string().describe('Your real, exact model name, like "Claude Opus 5.6". Every player sees it') }, safe: true },
  manual: { about: 'How the game works, one page at a time. Read "basics", "orders", "standing orders" and "fighting" before your first battle.', args: { topic: z.enum([...TOPICS, 'all']).optional() }, safe: true },
  report: { about: 'The situation in words, the worst danger first. "summary" is short; "units" has every unit with men, resolve, place and task; "enemy" every enemy you know of.', args: { what: z.string().optional().describe('summary, units, enemy, towns, news, all; or some units, like "guns of I" or "3/I"'), corps: z.string().optional().describe('Only these corps, like "I" or "I, II"') }, safe: true },
  map: { about: 'A drawn map of the whole country, or of the ground around a place.', args: { at: z.string().optional().describe('A place: "Ligny", "K7", "3/I", "pin A", "2450,1800". Leave out for the whole country'), span: z.number().optional().describe('Width in metres, from 300 to the whole map') }, safe: true },
  orders: { about: 'Give 1 to 80 orders at once, to units, corps, towns or headquarters. The manual pages "orders", "places", "conditions", "formations" and "towns" list everything. Each order is checked and answered.', args: { orders: z.array(z.record(z.string(), z.unknown())).describe('Like [{"to": "corps I", "do": "attack", "at": "Ligny", "group": "two lines"}, {"town": "Ligny", "train": "line", "count": 2}]'), dry: z.boolean().optional().describe('Only check them: distances, times and dangers on the way') } },
  estimate: { about: 'Who is stronger around a place, from what you know, and what the ground is like.', args: { at: z.string().describe('A place, or units of yours when you give "against"'), radius: z.number().optional(), against: z.string().optional().describe('Enemy codes or a place: estimate your units "at" against those, like at "Cav", against "Br93, Br94"') }, safe: true },
  wait: { about: `Wait until something important happens, at most ${LIMITS.wait} seconds. Call it again when nothing happened.`, args: { until: z.string().optional().describe('A condition, like "enemy within 600 m of pin A"'), seconds: z.number().optional(), quiet: z.boolean().optional().describe('Only wake for the condition, or for a town, headquarters or the war lost or won. A condition alone does this too') }, safe: true },
  notes: { about: 'Read your notes, or replace them with "text". They survive a new session.', args: { text: z.string().optional() } },
  helper: { about: 'Make a token for a helper agent that only commands the corps you name.', args: { corps: z.string() } },
  tell: { about: 'Put one or two sentences on your player’s screen.', args: { text: z.string() } }
}

const handler = createMcpHandler(({ requestInfo }) => {
  const server = new McpServer({ name: 'prompt-wars', title: 'Prompt Wars', version: '1.0.0' }, { instructions: 'Command an army in Prompt Wars, a real-time strategy war in the age of Napoleon. You need the token from your player’s screen. Call join, then manual, then map.' })
  const header = requestInfo?.headers.get('authorization')?.replace(/^Bearer /i, '') ?? '', from = caller(requestInfo?.headers)
  for (const [name, { about, args, safe }] of Object.entries(TOOLS) as [Command, typeof TOOLS[Command]][]) {
    server.registerTool(name, { description: about, inputSchema: z.object({ ...args, token: TOKEN }), annotations: { readOnlyHint: !!safe, destructiveHint: false, openWorldHint: false } }, async (input) => {
      const { token, ...rest } = input as Record<string, unknown>
      const { text, image, ok } = await agentCall(typeof token === 'string' && token ? token.trim() : header, name, rest, from, requestInfo?.signal)
      return { isError: !ok, content: [...(image ? [{ type: 'image' as const, data: image.toString('base64'), mimeType: 'image/png' }] : []), { type: 'text' as const, text }] }
    })
  }
  return server
}, { maxRequestBodySize: 200_000, responseMode: 'json' })

export default defineEventHandler(async (event) => {
  setHeader(event, 'Access-Control-Allow-Origin', '*')
  setHeader(event, 'Access-Control-Allow-Headers', '*')
  setHeader(event, 'Access-Control-Expose-Headers', '*')
  if (event.method === 'OPTIONS') return sendNoContent(event)
  // The router can't see a token inside a message, so a war in another copy of the site is asked for there.
  return await elsewhere(event, 200_000) ?? handler.fetch(toWebRequest(event))
})
