import { ENOUGH_PLAY, kindOf } from '~/utils/ratings'

const KEY = 'vibegames.ratings'
interface Book {
  /** A random number for this browser. It says that two ratings come from one player, never who that is. */
  player: string
  stars: Record<string, number>
  /** Seconds played, for games that have no end to rate them at */
  played: Record<string, number>
}

/** Star ratings, and what this browser remembers about them. Nothing shows while the server can't keep a rating. */
export function useRatings() {
  const route = useRoute()
  const open = useState('ratings-open', () => false)
  const book = useState<Book | undefined>('ratings-book', () => undefined)
  /** The most people who played along this time */
  const people = useState('ratings-people', () => 1)

  function read() {
    if (book.value) return book.value
    let kept: Partial<Book> = {}
    try {
      kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}
    } catch {
      // Storage is blocked or broken; this visit counts as a new player.
    }
    return book.value = { player: kept.player ?? crypto.randomUUID(), stars: kept.stars ?? {}, played: kept.played ?? {} }
  }
  function write(change: (book: Book) => void) {
    const next = { ...read() }
    change(next)
    book.value = next
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      // Then it lasts as long as this page.
    }
  }

  /** Ask before there is a result, so the stars are there together with the rest of it. */
  async function look() {
    read()
    try {
      open.value = (await $fetch<{ open: boolean }>('/api/rating')).open
    } catch {
      open.value = false
    }
  }
  async function rate(game: string, stars: number, feedback?: string) {
    write((book) => {
      book.stars = { ...book.stars, [game]: stars }
    })
    try {
      // `keepalive`: the next match may start, and the page go away, right after the tap.
      await $fetch('/api/rating', { method: 'POST', keepalive: true, retry: 0, body: { game, player: read().player, stars, feedback, people: Math.min(50, people.value), kind: kindOf(route.query, people.value) } })
      return true
    } catch {
      return false
    }
  }
  return {
    open, look, rate,
    stars: (game: string) => book.value?.stars[game] ?? 0,
    /** Somebody has played this long enough to have an opinion, or had one before. */
    knows: (game: string) => !!book.value && (!!book.value.stars[game] || (book.value.played[game] ?? 0) >= ENOUGH_PLAY),
    /** A new game: forget who played along in the last one. */
    begin: () => void (people.value = 1),
    met: (count: number) => void (people.value = Math.max(people.value, count)),
    spent: (game: string, seconds: number) => write((book) => {
      book.played = { ...book.played, [game]: Math.min(86400, Math.round((book.played[game] ?? 0) + seconds)) }
    })
  }
}
