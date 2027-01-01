import { useGames } from '../../app/composables/useGames'
import type { Game } from '../../app/types/game'
import { enough, lot, misfit, RANDOM, SHOW, SHUFFLE, TV_SEAT, type NightView } from '../../app/utils/night'
import { roomPath } from '../../app/utils/rooms'
import { favourites } from './ratings'

/** From the first vote until the count, when not everybody has voted */
const VOTE = 20000
/** Everybody voted: a moment to change your mind */
const SURE = 3000
/** A TV opens the room at once; a person may have to choose something first. */
const OPEN = { tv: 20000, person: 180000 }
const MOST = 32

/** The rules of a game night. The sockets are in routes/_night.ts. */
export class Night {
  readonly view: NightView
  private next = 1

  constructor(
    code: string,
    private random: () => number = Math.random,
    private catalog: () => Pick<Game, 'slug' | 'maxPlayers' | 'sharedScreen'>[] = () => useGames().getNightGames(),
    /** Better rated games are drawn more often. */
    private luck: Pick<typeof favourites, 'look' | 'of'> = favourites
  ) {
    this.view = { code, phase: 'vote', serial: 1, guests: [], tv: false, maker: TV_SEAT, end: 0, played: [] }
    luck.look()
  }

  private get here() {
    return this.view.guests.filter(({ on }) => on)
  }
  private find(slug: unknown) {
    return this.catalog().find(game => game.slug === slug)
  }
  private get lot() {
    return lot(this.catalog(), this.here.length, this.view.tv, this.view.played.at(-1))
  }
  /** Draw a game and show everybody which one it is. */
  private draw(now: number) {
    const games = this.lot, weights = games.map(({ slug }) => this.luck.of(slug))
    let at = this.random() * weights.reduce((all, weight) => all + weight, 0)
    const game = games.find((_, i) => (at -= weights[i]!) < 0) ?? games.at(-1)
    if (!game) return this.vote(now)
    Object.assign(this.view, { game: game.slug, drawn: true })
    this.enter('next', now + SHUFFLE + SHOW)
  }
  private settle(now: number) {
    const { view, here } = this
    view.maker = view.tv ? TV_SEAT : here[0]?.id ?? TV_SEAT
    if (view.phase === 'play') {
      if (here.length && here.filter(({ done }) => done).length >= enough(here.length)) this.vote(now)
    } else if (view.phase === 'vote') {
      const votes = here.filter(({ vote }) => vote).length
      if (!votes) view.end = 0
      else {
        view.end ||= now + VOTE
        if (votes === here.length) view.end = Math.min(view.end, now + SURE)
      }
    }
  }
  private enter(phase: NightView['phase'], end: number) {
    this.view.phase = phase
    this.view.end = end
    this.view.serial++
  }
  private vote(now: number) {
    const { view } = this
    if (view.game) view.played.push(view.game)
    view.game = view.room = view.drawn = undefined
    this.luck.look()
    for (const guest of view.guests) {
      guest.vote = undefined
      guest.done = false
    }
    this.enter('vote', 0)
    this.settle(now)
  }
  private play(slug: string, now: number) {
    const game = this.find(slug)
    if (game?.sharedScreen && !this.view.tv) return this.vote(now)
    this.view.game = slug
    this.view.room = this.view.drawn = undefined
    // Shared-screen games play on the TV directly, with no phone room to wait for.
    this.enter('play', game?.sharedScreen ? 0 : now + (this.view.tv ? OPEN.tv : OPEN.person))
  }

  add(name: string, now: number) {
    if (this.view.guests.length >= MOST) return
    const id = this.next++
    this.view.guests.push({ id, name, on: false, done: false })
    this.settle(now)
    return id
  }
  online(id: number, on: boolean, now: number) {
    if (id === TV_SEAT) this.view.tv = on
    else for (const guest of this.view.guests) if (guest.id === id) guest.on = on
    this.settle(now)
  }
  remove(id: number, now: number) {
    this.view.guests = this.view.guests.filter(guest => guest.id !== id)
    this.settle(now)
  }
  rename(id: number, name: string) {
    for (const guest of this.view.guests) if (guest.id === id) guest.name = name
  }

  /** A room that is already open becomes the first game of the night. */
  adopt(slug: unknown, room: unknown, now: number) {
    const game = this.find(slug)
    if (!game || (game.sharedScreen && !this.view.tv)) return
    this.play(slug as string, now)
    this.opened(this.view.maker, room)
  }
  /** Whoever holds the evening opened a room from a game's own page. */
  take(id: number, slug: unknown, room: unknown, now: number) {
    const { view } = this
    if (id !== view.maker || (view.phase === 'play' && this.here.length > 1)) return
    if (view.phase === 'play' && (view.room || this.find(view.game)?.sharedScreen) && this.find(slug)) view.played.push(view.game!)
    this.adopt(slug, room, now)
  }
  /** Can this win the vote now? */
  private fits(slug: unknown): slug is string {
    if (slug === RANDOM.slug) return !!this.lot.length
    const game = this.find(slug)
    return !!game && !misfit(game, this.here.length, this.view.tv)
  }
  /** Vote for a game; the same one again takes the vote back. */
  choose(id: number, slug: unknown, now: number) {
    const { view } = this, guest = view.guests.find(guest => guest.id === id)
    if (view.phase !== 'vote' || !guest || !this.fits(slug)) return
    guest.vote = guest.vote === slug ? undefined : slug
    this.settle(now)
  }
  /** Whoever holds the TV's remote may pick without a vote, also before the others are in. */
  pick(id: number, slug: unknown, now: number) {
    const game = this.find(slug)
    if (id === TV_SEAT && this.view.phase === 'vote' && slug === RANDOM.slug && this.lot.length) this.draw(now)
    else if (id === TV_SEAT && this.view.phase !== 'play' && game && (game.sharedScreen || this.here.length <= (game.maxPlayers ?? 1))) this.play(game.slug, now)
  }
  /** Ready for the next game. The TV decides alone. */
  done(id: number, now: number) {
    const { view } = this
    if (view.phase !== 'play') return
    if (id === TV_SEAT) return this.vote(now)
    for (const guest of view.guests) if (guest.id === id) guest.done = !guest.done
    this.settle(now)
  }
  /** The maker opened the game's room. */
  opened(id: number, room: unknown) {
    const { view } = this, path = typeof room === 'string' ? roomPath(room) : null
    if (view.phase !== 'play' || id !== view.maker || this.find(view.game)?.sharedScreen || !path?.startsWith(view.game === 'party' ? '/party/' : `/games/${view.game}?`)) return
    view.room = room as string
    view.end = 0
  }

  /** Move on when the time has come; true when something changed. */
  tick(now: number) {
    const { view } = this
    if (!view.end || now < view.end) return false
    if (view.phase === 'vote') {
      const votes = new Map<string, number>()
      for (const { vote } of this.here) {
        // Somebody may have come or gone since.
        if (vote && this.fits(vote)) votes.set(vote, (votes.get(vote) ?? 0) + 1)
      }
      const best = Math.max(0, ...votes.values()), winners = [...votes.keys()].filter(slug => votes.get(slug) === best)
      const winner = winners[Math.floor(this.random() * winners.length)]
      if (!winner) this.vote(now)
      else if (winner === RANDOM.slug) this.draw(now)
      else {
        view.game = winner
        this.enter('next', now + SHOW)
      }
    } else if (view.phase === 'next') this.play(view.game!, now)
    else {
      // The room never opened.
      view.game = undefined
      this.vote(now)
    }
    return true
  }
}
