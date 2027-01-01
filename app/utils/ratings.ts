/** Star ratings: what the browser sends and the server checks. */
export const KINDS = ['solo', 'public', 'private'] as const
export type Kind = typeof KINDS[number]
/** Characters of feedback */
export const LONGEST = 300
/** Seconds of play before a game's own page asks for stars, for games without an end and for people who leave halfway */
export const ENOUGH_PLAY = 150

export function kindOf(query: Record<string, unknown>, people: number): Kind {
  if (query.join === 'PUBLIC') return 'public'
  return query.play === '1' && people < 2 ? 'solo' : 'private'
}
