/** What a token stands for, and until when. A phone only ever sees the token, so neither an address nor a file name gives an answer away. */
const LIFE = 6 * 3600000, MOST = 20000
const things = new Map<string, { what: string; until: number }>()

/** Put something away under a name that says nothing. */
export function conceal(what: string, now = Date.now()) {
  // The oldest come first, and every one lives as long as the next.
  for (const [token, { until }] of things) {
    if (until > now && things.size < MOST) break
    things.delete(token)
  }
  const token = crypto.randomUUID()
  things.set(token, { what, until: now + LIFE })
  return token
}
export function concealed(token: string, now = Date.now()) {
  const thing = things.get(token)
  return thing && thing.until > now ? thing.what : undefined
}
