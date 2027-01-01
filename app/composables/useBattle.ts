import type { Beat, BattleSetup, FromRoom, RoomState, RoundStart } from '~/games/battle'
import type { Result } from '~/utils/levels'
import { PUBLIC } from '~/utils/matches'

const SEAT = 'vibegames.seat'
const PATIENCE = 5 * 60000

interface Hooks<S extends BattleSetup, O> {
  /** A round starts; `returning` when you come back into one that already runs. */
  begin: (start: RoundStart<S>, returning: boolean) => void
  /** Play one tick. */
  play: (beat: Beat<O>) => void
  /** Ticks played so far, or undefined while there is no battle to go on with. */
  played: () => number | undefined
  /** Back to the setup screen. */
  stop: () => void
  /** For public matches: teams that are still in it, the best one for a newcomer first, and whether yours is out. */
  standing?: () => { free: number[]; out: boolean }
  /** The room, or its settings, changed. */
  changed?: (room: RoomState<S>, joined: boolean) => void
}

/** The player's side of a battle room: joining, sending orders, and getting back in after a lost connection. */
export function useBattle<S extends BattleSetup, O>(slug: string, hooks: Hooks<S, O>) {
  const { playerName } = usePlayer()
  const route = useRoute()
  const tv = useTv(true)
  const big = useBigScreen()
  const evening = useNight()
  const { met } = useRatings()
  const plays = usePlays()
  const worn = useWorn()
  const room = shallowRef<RoomState<S> | null>(null)
  /** Set in a public match, where nobody is the host. */
  const open = computed(() => room.value?.open)
  const hosting = computed(() => !room.value || (!open.value && room.value.host === room.value.you))
  const starts = ref(0)
  const left = useCountdown(starts)
  /** A round with other people is on. */
  const online = ref(false)
  /** The connection is gone and we are trying to get back. */
  const away = ref(false)
  /** Ticks still to play while catching up. */
  const behind = ref(0)
  /** The round hasn't begun: a screen in the room still loads. */
  const waiting = ref(false)
  watch(waiting, on => plays.rest('waiting', on))
  /** The computer led your side while the tab was hidden. */
  const relieved = ref(false)
  const trouble = ref('')

  let seat: { code: string; key: string } | undefined
  let beats: Beat<O>[] = []
  let sent = '', heard = 0, awaySince = 0, due = 0, missed = 0
  /** Everybody's names, which the game shows too */
  let names: string[] = []
  let told = '', tellAt = 0
  let retry: ReturnType<typeof setTimeout> | undefined, relief: ReturnType<typeof setTimeout> | undefined
  let creating: (() => void) | undefined
  /** The seed of the last round, and for a TV: the room it shows and whether it saw the end. */
  let seed: number | undefined, shown: string | undefined, ended = false
  /** Open the TV's window as soon as the room is there. */
  let adding = false
  /** This screen can show the round. */
  let loaded = false
  /** This screen opened the room, so it tells the game night about it. */
  let made = false

  const link = useGameRoom<FromRoom<S, O>>('/battle', (message) => {
    if ('room' in message) {
      // Keep results up for a rematch, but show the QR again when the last player leaves.
      if (tv && online.value && !message.room.running && (!message.room.people.length || !room.value?.people.length)) {
        online.value = false
        hooks.stop()
      }
      if (tv) {
        shown = message.room.code
        if (away.value && !message.room.running) {
          // The round ended while the TV was gone.
          away.value = false
          if (online.value && !ended) {
            online.value = false
            hooks.stop()
          }
        }
      }
      const joined = !!room.value && message.room.people.length > room.value.people.length
      room.value = message.room
      met(message.room.people.length)
      worn.value = Object.fromEntries(message.room.people.map(({ id, worn }) => [id, worn]))
      if (message.room.open) starts.value = Date.now() + message.room.open.starts
      hooks.changed?.(message.room, joined)
      if (adding) {
        adding = false
        void nextTick(big.open)
      }
    } else if ('start' in message) {
      if (!tv) {
        seat = { code: room.value!.code, key: message.start.key }
        remember()
      }
      // A reload goes back to this room instead of opening another one.
      if (made) history.replaceState(history.state, '', `?${tv ? 'tv=1&' : ''}join=${room.value!.code}`)
      seed = message.start.seed
      names = message.start.names
      told = ''
      ended = loaded = false
      online.value = waiting.value = true
      beats = []
      missed = 0
      sent = ''
      due = 0
      heard = Infinity
      if (!tv) plays.begin(slug, String(seed))
      hooks.begin(message.start, away.value || !!message.start.late)
      // The tab was already hidden in the lobby: the computer plays until you look.
      if (document.hidden && !tv) link.send({ away: true })
    } else if ('missed' in message) {
      const { beats: count, log } = message.missed, from = beats.length
      for (let i = 0; i < count; i++) beats.push({ orders: [] })
      for (const [at, beat] of log) beats[from + at] = beat
      // The beat after these gives us our side back.
      missed = beats.length + 1
      if (count) waiting.value = false
      // The server only knows the connection that is gone.
      if (loaded) ready()
      away.value = false
      heard = performance.now()
      sent = ''
      if (document.hidden) link.send({ away: true })
    } else if ('beat' in message) {
      heard = performance.now()
      waiting.value = false
      beats.push(message.beat)
      if (document.hidden && beats.length < 50 && hooks.played() !== undefined) while (beats.length) play()
    } else if ('named' in message) {
      names[message.named[0]] = message.named[1]
    } else if ('moved' in message) {
      link.close()
      void navigateTo(`/games/${message.moved}?join=${PUBLIC}`, { replace: true })
    }
  })

  /** Follow the address: a code, a public match, or a new room. Goes back into a round that is still yours. */
  function enter(create?: () => S) {
    if (create) creating = () => {
      const setup = create()
      // A living room starts with just friends. The host can add bots.
      openRoom(tv ? { ...setup, bots: 0 } : setup)
    }
    const code = typeof route.query.join === 'string' ? route.query.join.toUpperCase() : ''
    seat = tv ? undefined : recall()
    if (seat && code && (code === PUBLIC || code === seat.code)) {
      lose()
      comeBack()
    } else follow()
  }
  function follow() {
    made = false
    if (typeof route.query.join === 'string') link.open({ game: slug, join: route.query.join.toUpperCase(), tv, name: playerName.value, fresh: wantsFresh() })
    else if (route.query.create === '1') creating?.()
  }
  function openRoom(setup: S) {
    trouble.value = ''
    made = true
    link.open({ game: slug, create: true, tv, name: playerName.value, setup })
  }
  /** A room for this laptop, with a window for the TV. */
  function createWithTv(setup: S) {
    adding = true
    openRoom(setup)
  }
  async function joinPublic() {
    if (await movedOn(publicPath(slug))) return
    trouble.value = ''
    resign()
    hooks.stop()
    made = false
    room.value = null
    if (route.query.join !== PUBLIC) await navigateTo(publicPath(slug), { replace: true })
    link.open({ game: slug, join: PUBLIC, name: playerName.value, fresh: true })
  }

  watch(link.status, (status) => {
    if (status !== 'closed') return
    adding = false
    evening.opened(slug)
    if (tv) {
      if (shown && !link.refused.value) {
        if (!away.value) lose()
        if (performance.now() - awaySince < PATIENCE) {
          retry = setTimeout(comeBack, 1500)
          return
        }
      }
      // A TV that opened the room itself opens another one; its phones have to scan again.
      const again = !!shown && !!link.refused.value && route.query.create === '1'
      shown = undefined
      away.value = false
      room.value = null
      if (online.value) {
        online.value = false
        hooks.stop()
      }
      if (again) creating?.()
      return
    }
    if (seat && link.refused.value) {
      // The round ended without us.
      const fresh = !online.value
      forget()
      if (fresh) return follow()
      trouble.value = 'That battle ended while you were away.'
    } else if (seat) {
      if (!away.value) lose()
      if (performance.now() - awaySince < PATIENCE) {
        retry = setTimeout(comeBack, 1500)
        return
      }
      forget()
    }
    room.value = null
    if (online.value) {
      online.value = false
      hooks.stop()
    }
  })

  function lose() {
    away.value = true
    awaySince = performance.now()
  }
  function comeBack() {
    const played = online.value ? hooks.played() : undefined
    if (shown) return link.open({ game: slug, join: shown, tv, seed, at: played === undefined ? undefined : played + beats.length })
    if (seat) link.open({ game: slug, join: seat.code, back: seat.key, at: played === undefined ? undefined : played + beats.length })
  }
  function forget() {
    clearTimeout(retry)
    if (tv) return
    seat = undefined
    away.value = false
    behind.value = 0
    remember()
  }
  /** Leave the round for good; the computer takes your side. */
  function resign() {
    if (seat) link.send({ quit: true })
    plays.leave()
    forget()
    online.value = false
  }
  /** This screen can't show the game: step out, so nobody waits for it or looks at it. */
  function giveUp(why: string) {
    resign()
    shown = undefined
    room.value = null
    link.close()
    hooks.stop()
    trouble.value = why
  }
  /** This screen has everything it needs. Only games with `waits` have to say so. */
  function ready() {
    loaded = true
    link.send({ ready: true })
  }
  /** A round against the computer, in this browser only. */
  function alone(start: RoundStart<S>) {
    plays.begin(slug)
    hooks.begin(start, false)
  }
  /** Your browser saw the end, of a round alone or with others. Say how it went for you. */
  function done(result?: Result) {
    if (!tv) plays.end(result)
    if (!online.value) return
    link.send({ done: true, seed })
    ended = true
    forget()
  }
  function remember() {
    try {
      if (seat) sessionStorage.setItem(SEAT, JSON.stringify(seat))
      else sessionStorage.removeItem(SEAT)
    } catch {
      // Storage is blocked; a reload then means a lost seat.
    }
  }
  function recall() {
    try {
      return JSON.parse(sessionStorage.getItem(SEAT) ?? 'null') ?? undefined
    } catch {
      return undefined
    }
  }

  /** Send an order when it differs from the last one, or always. */
  function order(value: O, again = false) {
    if (tv) return
    if (!again && JSON.stringify(value) === sent) return
    sent = JSON.stringify(value)
    link.send({ order: value })
  }

  /** Play what arrived at the normal pace, and hurry when a pile builds up. A long absence takes a few frames. */
  function play() {
    missed = Math.max(0, missed - 1)
    hooks.play(beats.shift()!)
  }
  /** After a drop or a reload: has this screen seen everything up to where its side came back? */
  const settled = () => !missed
  function advance(now: number, ticks: number) {
    due += ticks
    if (heard === Infinity) heard = now
    const until = performance.now() + 14
    // Before the first old beat, or its bangs still sound.
    behind.value = beats.length > 60 ? beats.length : 0
    for (; beats.length && (due >= 1 || (beats.length > 4 && performance.now() < until)); due = Math.max(0, due - 1)) play()
    if (!beats.length) due = Math.min(due, 1)
    behind.value = beats.length > 60 ? beats.length : 0
    if (open.value && seat && !behind.value && !away.value && now > tellAt) {
      // The server doesn't know the battle, so the browsers say which places a newcomer can take.
      tellAt = now + 2000
      const news = JSON.stringify(hooks.standing?.())
      if (news && news !== told) link.send(JSON.parse(told = news))
    }
    // A phone that was locked may still think it is connected.
    if ((seat || (shown && !ended)) && !away.value && now - heard > 5000) {
      lose()
      comeBack()
    }
  }
  /** How far we are into the next tick, from 0 to 1. */
  const part = () => Math.min(1, due)

  function hidden() {
    if (!seat) return
    link.send({ away: document.hidden })
    if (document.hidden) return
    sent = ''
    heard = Math.max(heard, performance.now() - 3500)
    relieved.value = true
    clearTimeout(relief)
    relief = setTimeout(() => {
      relieved.value = false
    }, 5000)
  }
  // The stage has the button that adds a TV, and the TV shows the code.
  watch(room, (now) => {
    big.place.value = now && !now.open ? { slug, code: now.code, screens: now.screens, tv } : undefined
    if (made && now && !now.open) evening.opened(slug, now.code, tv)
  })
  onMounted(() => document.addEventListener('visibilitychange', hidden))
  onBeforeUnmount(() => {
    plays.rest('waiting', false)
    big.place.value = undefined
    evening.opened(slug)
    resign()
    clearTimeout(relief)
    document.removeEventListener('visibilitychange', hidden)
  })

  return {
    tv, room, open, hosting, left, online, waiting, away, behind, relieved, trouble, problem: computed(() => trouble.value || link.problem.value),
    opening: computed(() => link.status.value === 'opening'),
    enter, alone, create: openRoom, createWithTv, joinPublic, resign, giveUp, ready, done, order, advance, settled, part,
    start: () => link.send({ start: true }),
    settle: (setup: S) => link.send({ setup })
  }
}
