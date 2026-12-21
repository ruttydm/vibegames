const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** A free code such as LIQ-7Q2B, without characters that look alike. */
export function roomCode(prefix: string, taken: { has: (code: string) => boolean }) {
  let code
  do {
    code = prefix + '-' + Array.from(crypto.getRandomValues(new Uint8Array(4)), v => letters[v % letters.length]).join('')
  } while (taken.has(code))
  return code
}

export const guestName = (value: unknown) =>
  (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 20) : '') || 'Player'
