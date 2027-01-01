/** Accounts: what a name and a password may look like, for the form and the server. */
export const NAME = /^[A-Za-z0-9_-]{3,16}$/
export const SHORTEST = 8
/** Longer than anybody types, short enough to read */
export const LONGEST_PASSWORD = 200

/** Why an account didn't open. The form says it in words. */
export type Refusal = 'name' | 'taken' | 'password' | 'common' | 'wrong' | 'often' | 'busy' | 'closed' | 'out'
export interface Me { name: string; /** Everything they earned; the level follows from it */ sticks: number }

const COMMON = ['password', 'password1', 'passw0rd', '12345678', '123456789', '1234567890', '11111111', '00000000', 'qwertyui', 'qwertyuiop', 'azertyui', 'azertyuiop', 'iloveyou', 'wachtwoord', 'sunshine', 'princess', 'football', 'baseball', 'superman', 'vibegames', 'abcd1234', 'abc12345', 'qwerty123', '87654321', 'letmein1', 'welcome1']

export function checkPassword(name: string, password: unknown): 'password' | 'common' | undefined {
  if (typeof password !== 'string' || [...password].length < SHORTEST || password.length > LONGEST_PASSWORD) return 'password'
  const plain = password.toLowerCase()
  return plain === name.toLowerCase() || COMMON.includes(plain) || /^(.)\1+$/u.test(plain) ? 'common' : undefined
}
