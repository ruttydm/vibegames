import { gameBySlug } from '~/catalog'
import type { Router } from 'vue-router'
import { TV_SEAT, type NightNews, type NightView } from '~/utils/night'
import { roomPath } from '~/catalog/rooms'

interface Seat { code: string; ticket: string; tv: boolean }
const KEY = 'vibegames.night'
/** How long to knock on the door of a night that is gone: the server may be restarting. */
const PATIENCE = 30000

const night = shallowRef<NightView>()
const you = ref(0)
const seat = shallowRef<Seat>()
const problem = ref('')
const opening = ref(false)
const left = ref(0)

let router: Router | undefined, socket: WebSocket | undefined
let retry: ReturnType<typeof setTimeout> | undefined, clock: ReturnType<typeof setInterval> | undefined
let endsAt = 0, goneSince = 0
/** The game room we went to, the serial we opened one for, and the one that is open on this screen */
let aim = '', made = -1, mine: { slug: string; code: string; told?: boolean } | undefined
/** This screen is in tonight's game, so it goes along to the next one. */
let attached = false

const isGame = (path: string) => path.startsWith('/games/') || path.startsWith('/party/')
const tv = computed(() => !!seat.value?.tv)
const home = computed(() => tv.value ? '/tv' : `/night/${seat.value?.code}`)

// ---------------------------------------------------------------- the connection

function store(value?: Seat) {
  seat.value = value
  try {
    if (value) sessionStorage.setItem(KEY, JSON.stringify(value))
    else sessionStorage.removeItem(KEY)
    // Scanning the code again in a new tab gives you your own seat back.
    if (!value) localStorage.removeItem(KEY)
    else if (!value.tv) localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    // Storage is blocked; a reload then means a new seat.
  }
}
function recall(where: 'sessionStorage' | 'localStorage'): Seat | undefined {
  try {
    return JSON.parse(window[where].getItem(KEY) ?? 'null') ?? undefined
  } catch {
    return undefined
  }
}
function connect(message: Record<string, unknown>) {
  clearTimeout(retry)
  const old = socket
  opening.value = true
  problem.value = ''
  const ws = socket = new WebSocket(socketUrl('/_night', typeof message.join === 'string' ? message.join : seat.value?.code))
  old?.close()
  ws.onopen = () => ws.send(JSON.stringify(message))
  ws.onmessage = ({ data }) => {
    if (socket === ws) heard(JSON.parse(data))
  }
  ws.onclose = () => {
    if (socket !== ws) return
    socket = undefined
    opening.value = false
    if (seat.value) retry = setTimeout(back, 1500)
    else problem.value = 'We couldn’t reach the game server. Check your connection and try again.'
  }
}
function back() {
  if (!seat.value || socket) return
  const { code, ticket, tv } = seat.value
  connect({ join: code, back: ticket, tv, name: usePlayerName() || undefined })
}
function close() {
  const ws = socket
  socket = undefined
  clearTimeout(retry)
  ws?.close()
  store()
  night.value = undefined
  opening.value = false
  aim = ''
  made = -1
  goneSince = 0
  attached = false
}
function heard(news: NightNews | { error: string }) {
  opening.value = false
  if ('error' in news) {
    if (news.error === 'missing' && seat.value) {
      goneSince ||= Date.now()
      // The TV opens the night again under its old code, with the game that is on, and the others find it there.
      if (Date.now() - goneSince < PATIENCE) {
        const { code, tv } = seat.value, again = tv || (!night.value?.tv && night.value?.maker === you.value)
        const ws = socket
        socket = undefined
        ws?.close()
        retry = setTimeout(() => connect(again ? { create: true, code, tv, name: usePlayerName(), ...mine && { game: mine.slug, room: mine.code } } : { join: code, name: usePlayerName() }), again ? 300 : 2000)
        return
      }
    }
    close()
    problem.value = news.error === 'missing' ? 'That game night is over. Ask for a new code, or start one yourself.'
      : news.error === 'full' ? 'This game night is full.'
        : 'You opened this game night on another screen, so it stopped here.'
    return
  }
  goneSince = 0
  night.value = news.night
  you.value = news.you
  endsAt = news.night.end ? Date.now() + news.night.end - news.now : 0
  count()
  clock ??= setInterval(count, 250)
  if (seat.value?.ticket !== news.ticket) store({ code: news.night.code, ticket: news.ticket, tv: news.you === TV_SEAT })
  if (mine && news.night.room === mine.code) {
    // The room that is open here is tonight's game.
    mine.told = true
    aim = mine.code
    made = news.night.serial
    attached = true
  }
  report()
  void follow()
}
function count() {
  left.value = endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : 0
}
const send = (message: object) => {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ ...message, serial: night.value?.serial }))
}
let usePlayerName = () => ''

// ---------------------------------------------------------------- from game to game

/** Where tonight's game is for this screen. A TV can only come late to a battle. */
function target({ game, room }: NightView) {
  const path = room && roomPath(room)
  if (!path || !tv.value) return path
  return ['snake', 'liquidwar', 'waterloo', 'mudcrowns', 'overthetop', 'asteroids', 'treadlightly', 'heavystarch', 'deepfurrow', 'digin', 'peelout', 'promptwars', 'wingit'].includes(game!) ? path + '&tv=1' : undefined
}
async function follow() {
  const now = night.value
  if (!now || !router) return
  const { path, query } = router.currentRoute.value, inGame = attached && isGame(path)
  if (now.phase !== 'play') {
    aim = ''
    made = -1
    if (inGame) await router.replace(home.value)
    return
  }
  // Whoever went to look at something else isn't dragged along.
  if (!inGame && path !== home.value) return
  if (!now.room) {
    const game = gameBySlug(now.game)
    if (game?.sharedScreen) {
      if (!tv.value || made === now.serial) return
      made = now.serial
      attached = true
      await router.replace(`/games/${now.game}?play=1&tv=1`)
      return
    }
    if (now.maker !== you.value || made === now.serial) return
    made = now.serial
    attached = true
    await router.replace(now.game === 'party' ? '/party?host=1' : `/games/${now.game}?create=1${tv.value ? '&tv=1' : ''}`)
    return
  }
  if (aim === now.room) return
  aim = now.room
  // You opened it yourself, or came back to it with a reload.
  if (made === now.serial || (inGame && (query.join === now.room || (query.create && now.maker === you.value) || path.startsWith(`/party/${now.room}`)))) return
  await visit()
}
/** Go to the game that is on. */
async function visit() {
  const to = night.value && target(night.value)
  if (!to || !router) return
  aim = night.value!.room!
  // The same game in another room has to start afresh.
  if (router.currentRoute.value.path === to.split('?')[0]) await router.replace(home.value)
  attached = true
  await router.replace(to)
}
/** Tell the others which room this screen opened. Once, or an old room would come back at the next vote. */
function report() {
  const now = night.value
  if (!mine || mine.told || now?.maker !== you.value || now.room === mine.code) return
  if (now.phase === 'play' && now.game === mine.slug) send({ room: mine.code })
  // Between two games, or alone, whoever holds the evening can also open a room from the game's own page.
  else if (now.phase !== 'play' || now.guests.filter(({ on }) => on).length < 2) send({ adopt: mine.slug, room: mine.code })
}

/** One code for the whole evening. The same everywhere in this tab, so it lives on while the games change. */
export function useNight() {
  const { playerName } = usePlayer()

  /** Call once, when the app starts. */
  function wake() {
    router = useRouter()
    usePlayerName = () => playerName.value
    router.afterEach(({ path }) => {
      if (!isGame(path)) attached = false
      // After a wander, the night page picks the evening up again.
      if (night.value && path === home.value) nextTick(follow)
    })
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) back()
    })
    const old = recall('sessionStorage')
    if (!old) return
    seat.value = old
    const { pathname, search } = location, query = new URLSearchParams(search)
    attached = isGame(pathname) && (query.has('join') || query.has('create') || (old.tv && query.has('play')) || pathname.startsWith('/party/'))
    back()
  }
  /** A TV starts an evening, or takes the place of the TV in one. */
  function host(code?: string) {
    close()
    connect(code ? { join: code, tv: true } : { create: true, tv: true })
  }
  function start() {
    close()
    connect({ create: true, name: playerName.value })
  }
  function join(code: string) {
    const old = recall('localStorage')
    close()
    connect({ join: code, name: playerName.value, back: old?.code === code ? old.ticket : undefined })
  }
  function leave() {
    send({ leave: true })
    close()
  }
  /** A room opened on this screen, or closed again. Without a night, it starts one. */
  function opened(slug: string, code?: string, onTv = false) {
    if (!code) {
      if (mine?.slug === slug) mine = undefined
      return
    }
    if (mine?.code === code) return
    mine = { slug, code }
    if (seat.value) report()
    else connect({ create: true, tv: onTv, name: playerName.value, game: slug, room: code })
  }
  /** What to show people who want to join a room: tonight's code when that is where the night is. */
  function ticket(code: string) {
    const tonight = night.value?.room === code ? night.value.code : code
    return { code: tonight, path: roomPath(tonight) ?? '/multiplayer' }
  }

  return {
    night: readonly(night), you: readonly(you), tv, home, problem: readonly(problem), opening: readonly(opening), left: readonly(left),
    /** In a game night, even while the connection is away */
    active: computed(() => !!seat.value),
    me: computed(() => night.value?.guests.find(({ id }) => id === you.value)),
    /** This screen is in tonight's game, not somewhere else on the site. */
    along: () => attached,
    wake, host, start, join, leave, opened, ticket, visit,
    vote: (slug: string) => send({ vote: slug }),
    pick: (slug: string) => send({ pick: slug }),
    done: () => send({ done: true }),
    rename: () => socket?.readyState === WebSocket.OPEN && socket.send(JSON.stringify({ name: playerName.value }))
  }
}
