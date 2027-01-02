/** Accounts: what a name and a password may look like, for the form and the server. */
export const NAME = /^[A-Za-z0-9_-]{3,16}$/
export const SHORTEST = 8
/** Longer than anybody types, short enough to read */
export const LONGEST_PASSWORD = 200
export const LONGEST_LABEL = 40

/** Why an account didn't open. The form says it in words. */
export type Refusal = 'name' | 'taken' | 'password' | 'common' | 'wrong' | 'often' | 'busy' | 'closed' | 'out' | 'passkey' | 'expired' | 'last' | 'full'
/** A recovery code: 16 signs in groups of four, without the ones people mix up. */
export const SIGNS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
/** What somebody typed from a note, however they wrote it down */
export const readCode = (code: unknown) => typeof code === 'string' && code.length < 100 ? code.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1') : ''
/** A short friendly name for a passkey (e.g. "Mac" or "iPhone"), without control characters. */
export const cleanLabel = (label: unknown) => typeof label === 'string' ? label.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, LONGEST_LABEL) : ''
export interface Me { name: string; /** Everything they earned; the level follows from it */ sticks: number }
export interface PasskeyInfo { id: string; label: string; backedUp: boolean; createdAt: string; usedAt: string }
export interface AccountKeysInfo { hasPassword: boolean; passkeys: PasskeyInfo[] }

const COMMON = ['password', 'password1', 'passw0rd', '12345678', '123456789', '1234567890', '11111111', '00000000', 'qwertyui', 'qwertyuiop', 'azertyui', 'azertyuiop', 'iloveyou', 'wachtwoord', 'sunshine', 'princess', 'football', 'baseball', 'superman', 'vibegames', 'abcd1234', 'abc12345', 'qwerty123', '87654321', 'letmein1', 'welcome1']

export function checkPassword(name: string, password: unknown): 'password' | 'common' | undefined {
  if (typeof password !== 'string' || [...password].length < SHORTEST || password.length > LONGEST_PASSWORD) return 'password'
  const plain = password.toLowerCase()
  return plain === name.toLowerCase() || COMMON.includes(plain) || /^(.)\1+$/u.test(plain) ? 'common' : undefined
}
