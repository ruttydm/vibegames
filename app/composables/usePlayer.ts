import type { Me } from '~/utils/accounts'

// Fun arcade-themed adjectives and nouns for random names
const adjectives = [
  'Neon', 'Pixel', 'Cyber', 'Retro', 'Turbo', 'Hyper', 'Ultra', 'Mega', 'Super', 'Power',
  'Cosmic', 'Laser', 'Atomic', 'Quantum', 'Binary', 'Digital', 'Electric', 'Sonic', 'Blazing', 'Shadow'
]

const nouns = [
  'Ninja', 'Wizard', 'Dragon', 'Phoenix', 'Panda', 'Tiger', 'Wolf', 'Falcon', 'Viper', 'Knight',
  'Warrior', 'Hunter', 'Ghost', 'Storm', 'Blaze', 'Thunder', 'Rider', 'Runner', 'Striker', 'Bomber'
]

function generateRandomName(): string {
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)]
  const noun = nouns[Math.floor(Math.random() * nouns.length)]
  const num = Math.floor(Math.random() * 100)
  return `${adj}${noun}${num}`
}

const STORAGE_KEY = 'vibegames_player_name'
const ACCOUNT = 'vibegames.account'

/** What this player is called: the name of their account, or the one they typed for tonight. */
export function usePlayer() {
  const guestName = useState<string>('playerName', () => '')
  /** Set while this browser is logged in. useAccount() keeps it right. */
  const account = useState<Me | undefined>('account', () => undefined)
  const playerName = computed(() => account.value?.name ?? guestName.value)
  const known = computed(() => !!account.value)

  function setAccount(me?: Me) {
    account.value = me
    try {
      if (me) localStorage.setItem(ACCOUNT, JSON.stringify(me))
      else localStorage.removeItem(ACCOUNT)
    } catch {
      // Storage is blocked; then the name comes back with the next answer of the server.
    }
  }
  const initPlayer = () => {
    if (!import.meta.client) return
    try {
      // The name is there at once, also when the server can't say who we are right now.
      account.value ??= JSON.parse(localStorage.getItem(ACCOUNT) ?? 'null') ?? undefined
      guestName.value ||= sessionStorage.getItem(STORAGE_KEY) ?? ''
    } catch {
      // Storage is blocked; a random name will do.
    }
    if (!guestName.value) setPlayerName(generateRandomName())
  }

  /** Only for guests: an account has one name. */
  const setPlayerName = (name: string) => {
    const trimmed = name.trim()
    if (known.value || !trimmed.length || trimmed.length > 20) return
    guestName.value = trimmed
    try {
      sessionStorage.setItem(STORAGE_KEY, trimmed)
    } catch {
      // Then it lasts as long as this page.
    }
  }

  return { playerName, /** Logged in, so nobody has to ask for a name. */ known, account: readonly(account), setAccount, initPlayer, setPlayerName, randomizeName: () => setPlayerName(generateRandomName()) }
}
