import { NAME, SHORTEST, checkPassword, type Me, type Refusal } from '~/utils/accounts'

const WORDS: Record<Refusal | 'lost', string> = {
  name: 'Use 3 to 16 letters, numbers, - or _. Some names are not allowed.',
  taken: 'Somebody already has that name. Try another one.',
  password: `Use at least ${SHORTEST} characters.`,
  common: 'That’s one of the first passwords people guess. Try a few words together.',
  wrong: 'That name and that password don’t go together.',
  often: 'That was a lot of tries. Wait ten minutes and try again.',
  busy: 'A lot of people are at the door. Try again in a moment.',
  closed: 'Accounts are closed for a moment. You can still play everything.',
  out: 'You are not logged in here any more.',
  lost: 'That didn’t get through. Check your connection and try again.'
}
export type Door = 'name' | 'new' | 'login' | 'lost' | 'code'

/** An account of a name and a password. Nobody needs one; while the server can't keep them, nothing offers one. */
export function useAccount() {
  const { account, known, setAccount, initPlayer } = usePlayer()
  const open = useState('accounts-open', () => false)
  const { pocket, emptyPocket } = usePlays()
  /** Which form is on the screen */
  const door = useState<Door | undefined>('account-door', () => undefined)

  /** A recovery code that was just made: we show it once, and the server can't show it again. */
  const code = useState<string | undefined>('account-code', () => undefined)

  /** Ask who we are, once for every visit. */
  async function look() {
    initPlayer()
    try {
      const news = await $fetch<{ open: boolean; me?: Me }>('/api/me')
      open.value = news.open
      // While the database is away the server doesn't know us, but we still do.
      if (news.open || news.me) setAccount(news.me)
    } catch {
      open.value = false
    }
  }
  /** Why it didn't work, in words, or nothing when it did. */
  async function post(deed: 'new' | 'login' | 'recover' | 'logout' | 'password' | 'code' | 'delete', body: object = {}) {
    try {
      const { me, code: fresh } = await $fetch<{ me?: Me; code?: string }>(`/api/account/${deed}`, { method: 'POST', retry: 0, body })
      if (fresh) code.value = fresh
      if (me) setAccount(me)
      else if (deed !== 'password') setAccount()
    } catch (error) {
      const reason = (error as { data?: { error?: Refusal } }).data?.error
      if (reason === 'out') setAccount()
      return WORDS[reason ?? 'lost'] ?? WORDS.lost
    }
  }
  return {
    open, door, account, known, code, look,
    /** What is wrong with these, before the server sees them */
    check: (name: string, password: string) => {
      const wrong = NAME.test(name) ? checkPassword(name, password) : 'name'
      return wrong && { wrong, text: WORDS[wrong] }
    },
    signUp: async (name: string, password: string) => {
      const problem = await post('new', { name, password, pocket: pocket.value })
      if (!problem) emptyPocket()
      return problem
    },
    logIn: (name: string, password: string) => post('login', { name, password }),
    /** Back in with the recovery code, and a new password */
    recover: async (name: string, code: string, password: string) => {
      const problem = await post('recover', { name, code, password })
      return problem === WORDS.wrong ? 'That name and that code don’t go together.' : problem
    },
    makeCode: () => post('code'),
    logOut: () => post('logout'),
    /** A new password also brings a new recovery code, because somebody may have made one with the old password. */
    setPassword: (password: string) => post('password', { password }),
    remove: async (password: string) => {
      const problem = await post('delete', { password })
      return problem === WORDS.wrong ? 'That’s not your password.' : problem
    }
  }
}
