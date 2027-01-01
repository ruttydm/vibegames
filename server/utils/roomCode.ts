import { copyOf } from '../../app/utils/copies'

const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const copy = process.env.NUXT_PUBLIC_COPY

/** Does this code lead to this copy of the site? Every new code must. */
export const leadsHere = (code: string) => !copy || copyOf(code) === copy

/** Four characters that don't look alike */
export const fourLetters = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), v => letters[v % letters.length]).join('')

/** A free code: `make` until one leads here and is not in use. */
export function freeCode(make: () => string, taken: { has: (code: string) => boolean }) {
  let code
  do {
    code = make()
  } while (!leadsHere(code) || taken.has(code))
  return code
}
/** A free code such as LIQ-7Q2B */
export const roomCode = (prefix: string, taken: { has: (code: string) => boolean }) => freeCode(() => prefix + '-' + fourLetters(), taken)
