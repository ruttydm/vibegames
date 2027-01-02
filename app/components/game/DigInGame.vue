<script setup lang="ts">
import { rollCall, type RoundStart } from '~/games/battle'
import { setNight } from '~/games/digin/audio'
import { Ahead } from '~/games/digin/ahead'
import { read, sums, type Desk } from '~/games/digin/desk'
import DigBook from '~/games/digin/DigBook.vue'
import DigBuild from '~/games/digin/DigBuild.vue'
import DigCards from '~/games/digin/DigCards.vue'
import DigNight from '~/games/digin/DigNight.vue'
import DigPic from '~/games/digin/DigPic.vue'
import DigSetup from '~/games/digin/DigSetup.vue'
import { Dig, type News, type Order, type Setup } from '~/games/digin/engine'
import { COAT } from '~/games/digin/figures'
import { Hands } from '~/games/digin/hands'
import { bank, keep, kept, open as notebook, person, place, told, type Kept } from '~/games/digin/notebook'
import { HELPERS } from '~/games/digin/room'
import { CARDS, DEAD, MAPS, P, PARTS, RATE, STUFF, T, THROWS, VERSION, W, type Tab } from '~/games/digin/rules'
import { groans, noise } from '~/games/digin/sounds'
import { aims, complaint, draft, isLine, RAZE, Trowel } from '~/games/digin/trowel'
import { map, NightView } from '~/games/digin/view'
import { aimFor, culprit, ending, heard as heardTips, tip } from '~/games/digin/words'

const emit = defineEmits<{ exit: [] }>()
const { playerName, initPlayer } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { roomy } = useBigScreen()

const LAST = 'digin.last'
const phase = ref<'setup' | 'play' | 'paused' | 'over'>('setup')
const setup = reactive<Setup>({ bots: 0, map: 0, hard: 1 })
/** Your own settings, kept while a room shows the host's. */
let mine: Setup | undefined
const who = ref(0)
const run = shallowRef<Kept>()
const canvas = ref<HTMLCanvasElement>()
const small = ref<HTMLCanvasElement>()
/** Which panel is open over the field */
const panel = ref<'' | 'build' | 'night' | 'book'>('')
const tab = ref<Tab>('dig')
/** What you draw with: a part, RAZE, or 0 for nothing */
const tool = ref(0)
const recent = ref<number[]>([])
/** What you are about to throw, or -1 */
const armed = ref(-1)
/** With friends: you opened your cards yourself */
const picking = ref(false)
const taken = ref('')
/** The guns choose by themselves, whatever the mouse does. */
const auto = ref(false)
const touch = ref(false)
const wide = ref(true)
const line = ref('')
const banner = shallowRef<{ id: number; title: string; text: string; bad?: boolean }>()
const moan = ref('')
const victory = ref(false)
const spoils = shallowRef<ReturnType<typeof sums>>()
const outcome = shallowRef<ReturnType<typeof ending> & ReturnType<typeof sums> & { news: string[]; by: string }>()
const desk = shallowRef<Desk>()
const sticks = shallowRef<{ x: number; y: number; dx: number; dy: number }[]>([])

let game: Dig | undefined, view: NightView | undefined, ahead: Ahead | undefined, trowel: Trowel | undefined
let me = 0, names: string[] = [], frame = 0, last = 0, due = 0, refreshed = 0, said = 0, hinted = 0, groaned = 0, moved = 0, moaned = 0, bannered = 0
let noted = '', sent = '', walking = 0, late = false, banked: Record<string, number> = {}, news: string[] = []
let pending: [number, Order][] = []
let hover: { x: number; y: number } | undefined
let walkPad: number | undefined
const hands = new Hands()
let solo = false
const seen = new Set<number>()

const { tv, room, open, hosting, left, online, away, behind, relieved, trouble, problem, opening, enter, create, createWithTv, joinPublic, alone: play, done, order, advance, part, settled, start: startRoom, settle } = useBattle<Setup, Order>('digin', {
  begin,
  play({ orders, hands: turns }) {
    if (!game) return
    for (const [team] of turns ?? []) if (team === me) {
      sent = ''
      ahead?.clear()
    }
    step({ orders, hands: turns })
  },
  played: () => game?.tick,
  standing: () => ({ free: game!.crew.flatMap((c, i) => c.bot ? [i] : []).sort((a, b) => Number(game!.crew[a]!.down) - Number(game!.crew[b]!.down)), out: false }),
  stop: toSetup,
  changed(now, joined) {
    if (joined) playSfx('ui.click')
    mine ??= { ...setup }
    Object.assign(setup, { bots: now.setup.bots, map: now.setup.map, hard: now.setup.hard })
  }
})
const plays = usePlays()
const playing = computed(() => phase.value === 'play')
const dealt = computed(() => JSON.stringify(desk.value?.hand ?? ''))
/** Alone the cards open by themselves, and so they do by day. At night with friends you open them when you dare. */
const choosing = computed(() => playing.value && !tv && !victory.value && !!desk.value?.hand && dealt.value !== taken.value && !tool.value && !panel.value && (!online.value || picking.value || desk.value.day))
/** Alone, everything waits while you read. */
const waits = computed(() => !online.value && (choosing.value || victory.value || panel.value === 'build' || panel.value === 'book'))
watch(waits, on => plays.rest('digin', on))
const inks = computed(() => room.value?.people.map((_, i) => COAT[i % 4]![0]) ?? [])

onMounted(() => {
  initPlayer()
  touch.value = matchMedia('(pointer: coarse)').matches
  auto.value = false
  measure()
  const book = notebook()
  try {
    const last = JSON.parse(localStorage.getItem(LAST) ?? 'null')
    if (last) {
      Object.assign(setup, { bots: last.bots ?? 0, hard: last.hard ?? 1, map: MAPS[last.map] && place(book, last.map) ? last.map : 0 })
      who.value = person(book, last.who) ? last.who : 0
      auto.value = !!last.auto
    } else if (!book.counts.nights) setup.hard = 0
  } catch {
    // No storage: the usual start.
  }
  for (const id of book.seen) heardTips.add(id)
  run.value = kept()
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', keyup)
  window.addEventListener('blur', drop)
  window.addEventListener('resize', measure)
  document.addEventListener('visibilitychange', hidden)
  enter(() => ({ ...setup }))
})
onBeforeUnmount(() => {
  store()
  halt()
  plays.rest('digin', false)
  window.removeEventListener('keydown', keydown)
  window.removeEventListener('keyup', keyup)
  window.removeEventListener('blur', drop)
  window.removeEventListener('resize', measure)
  document.removeEventListener('visibilitychange', hidden)
})
const measure = () => void (wide.value = innerWidth >= 900 && innerHeight >= 520)
const drop = () => hands.drop()
watch(setup, (next) => {
  const now = room.value?.setup
  if (now && hosting.value && (now.bots !== next.bots || now.map !== next.map || now.hard !== next.hard)) settle({ ...next })
})
function remember() {
  try {
    localStorage.setItem(LAST, JSON.stringify({ ...setup, who: who.value, auto: auto.value }))
  } catch {
    // Then next time starts with the usual.
  }
}

// ---- A stay, from the first night to the last

function start() {
  if (room.value) return startRoom()
  keep(undefined)
  byMyself({ seed: Math.floor(Math.random() * 2 ** 31), names: rollCall([playerName.value], setup.bots, HELPERS), people: 1, setup: { ...setup }, team: 0, key: '' })
}
/** Only what begins here is kept in this browser. A night with others never is, not even while you leave it. */
function byMyself(round: RoundStart<Setup>) {
  play(round)
  solo = true
}
/** Back to where you left. */
function carry() {
  const { value: old } = run
  if (!old) return
  byMyself({ seed: 1, names: rollCall([playerName.value], old.setup.bots, HELPERS), people: 1, setup: old.setup, team: 0, key: '', state: old.state } as RoundStart<Setup>)
  banked = { ...old.banked }
}
function begin(round: RoundStart<Setup>, returning = false) {
  halt()
  remember()
  const next = game = new Dig(round.setup, round.seed, round.people, round.names.length, round.state)
  me = round.team
  names = round.names
  late = returning || !!round.state
  banked = late ? { ...next.counts } : {}
  news = []
  noted = ''
  ahead = tv ? undefined : new Ahead(me)
  panel.value = ''
  tool.value = 0
  armed.value = -1
  picking.value = victory.value = false
  line.value = taken.value = moan.value = ''
  outcome.value = undefined
  banner.value = undefined
  seen.clear()
  PARTS.forEach((part, id) => part.night < next.night && seen.add(id))
  refresh()
  phase.value = 'play'
  setNight('night')
  startSong('digin')
  if (!late && who.value && !tv) command({ w: who.value })
  void nextTick(() => {
    if (!canvas.value || game !== next) return
    view = new NightView(canvas.value, next, tv ? -1 : me)
    last = performance.now()
    due = 0
    hinted = last + 1500
    if (!late) announce('Night 1', 'They come up out of the ground')
    frame = requestAnimationFrame(loop)
  })
}
function halt() {
  cancelAnimationFrame(frame)
  game = undefined
  solo = false
  view = ahead = trowel = undefined
  hover = undefined
  pending = []
  sent = ''
  hands.drop()
  sticks.value = []
  stopSong()
}
function refresh() {
  if (game) desk.value = read(game, tv ? -1 : me, names, { build: panel.value === 'build' || tool.value > 0, seen })
}

function step(beat: Parameters<Dig['step']>[0]) {
  if (!game) return
  game.step(beat)
  view?.tick()
  if (ahead) ahead.played(game.crew[me]!)
  const now = performance.now()
  for (const item of game.news) heard(item, now)
}
/** Alone: what you ordered happens in the next tick. */
function alone() {
  const orders = pending
  pending = []
  step({ orders })
}
function command(what: Order) {
  if (!game || tv) return
  if (online.value) order(what, true)
  else pending.push([me, what])
}

function loop(now: number) {
  if (!game || !view) return
  frame = requestAnimationFrame(loop)
  const ms = Math.min(120, now - last)
  last = now
  const runs = playing.value && !waits.value
  if (runs) {
    steer(now)
    if (online.value) advance(now, ms / 1000 * RATE)
    else for (due = Math.min(4, due + ms / 1000 * RATE); due >= 1 && game; due--) alone()
    if (!game || !view) return
    if (!behind.value) coach(now)
  }
  if (now - refreshed > 110) {
    refreshed = now
    refresh()
    if (wide.value || tv) paint()
    if (runs) setNight(game.phase === 'day' ? 'day' : desk.value?.boss ? 'boss' : game.night >= 10 || game.last ? 'deep' : 'night')
    if (runs && !behind.value && now > groaned) {
      groaned = now + 1800 + Math.random() * 3500
      if (groans(game, tv ? -1 : me)) playSfx('digin.groan')
    }
  }
  if (line.value && now - said > 7000) line.value = ''
  if (moan.value && now - moaned > 2600) moan.value = ''
  if (banner.value && now - bannered > 3600) banner.value = undefined
  const building = tool.value !== 0 && !choosing.value, throwing = armed.value >= 0 ? THROWS[armed.value] : undefined
  view.draw(now, online.value ? part() : Math.min(1, due), runs ? ms : 0, {
    me: tv || !runs || away.value || (online.value && !settled()) ? undefined : ahead?.body(game, ms), names,
    draft: building ? trowel?.draft() ?? (spot() && draft(game, tool.value, [game.at(spot()!.x, spot()!.y)])) : undefined,
    ring: building || panel.value === 'build',
    throws: throwing && hover ? { ...hover, reach: throwing.reach } : undefined,
    cover: panel.value === 'night' && wide.value ? { left: 0, right: 400, bottom: 0 } : undefined
  })
}
/** Where a click would build: under the mouse, or a step ahead of you when there is no mouse. */
function spot() {
  if (hover) return hover
  if (touch.value || !game) return
  const c = game.crew[me]!, a = c.look / 32 * Math.PI
  return { x: c.x + Math.cos(a) * 1.8, y: c.y + Math.sin(a) * 1.8 }
}
function paint() {
  const c = small.value?.getContext('2d')
  if (c && game) map(c, game, tv ? -1 : me)
}

// ---- Walking and looking

function steer(now: number) {
  if (!game || !view || tv || away.value || behind.value || (online.value && !settled())) return
  const c = game.crew[me]!
  if (c.bot) return
  if (hands.mouse) hover = view.spot(hands.mouse.x, hands.mouse.y)
  const walk = hands.walk(), at = view.place(c.x, c.y - 0.5), aim = auto.value && !hands.right ? 0 : tool.value ? 0 : hands.aim(at), key = `${walk} ${aim}`
  // A new way to walk goes out at once. Where you point changes all the time, so that waits for a beat.
  if (key === sent || (walk === walking && now - moved < 66)) return
  sent = key
  moved = now
  walking = walk
  command({ m: [walk, aim, ahead!.press(walk)] })
}

// ---- What happens

function tell(text: string) {
  line.value = text
  said = performance.now()
}
function announce(title: string, text: string, bad = false) {
  bannered = performance.now()
  banner.value = { id: bannered, title, text, bad }
}
function complain(text: string) {
  moan.value = text
  moaned = performance.now()
  playSfx('digin.no')
}
function heard(item: News, now: number) {
  if (!game) return
  const [what, , , a = 0] = item
  if (what === 'dawn') {
    record()
    store()
  } else if (what === 'lost') return finish()
  else if (what === 'won') {
    record()
    if (tv) announce('The ground is yours', 'The Landlord is down, and the last grave is closed.')
    else {
      victory.value = true
      tool.value = 0
      panel.value = ''
      spoils.value = sums(game, me)
      plays.end({ won: true, score: game.night })
    }
  }
  if (behind.value) return
  view?.tell(item, now)
  const sound = noise(game, tv ? -1 : me, item)
  if (sound) playSfx(sound)
  switch (what) {
    case 'dusk': {
      const card = CARDS[game.card]
      if (panel.value === 'night') panel.value = ''
      announce(`Night ${game.night}`, card ? `${card.name}. ${card.what}` : game.night < 3 ? 'They come up out of the graves' : `${game.queue.length} of them`)
      break
    }
    case 'dawn':
      announce('Morning', `You made it through night ${item[1]}`)
      if (wide.value && !tv && !tool.value && !victory.value) panel.value = online.value ? panel.value || 'night' : 'night'
      break
    case 'boss': announce(DEAD[a]!.name, DEAD[a]!.answer, true); break
    case 'bossdown': announce(`${DEAD[a]!.name} is down`, 'What was left behind hangs on your guns'); break
    case 'landlord': announce('The Landlord', 'All ground is his. This is the last night, one way or the other.', true); break
    case 'closed': announce('That one stays shut', game.graves.some(grave => grave.open) ? `${game.graves.filter(grave => grave.open).length} to go` : 'But something else woke up', false); break
    case 'fuse': tell('The fuse burns. Somebody has to stay close for twelve seconds.'); break
    case 'pinched': tell('They put the fuse out. Nobody was near.'); break
    case 'lampout': tell('A lamp went out. Stand next to it and it burns again.'); break
    case 'tax': tell('The Taxman is at your store. Stop him before he walks off.'); break
    case 'taxed': tell('He paid it all back, and the same again.'); break
    case 'crate': tell(a ? 'A card for you.' : 'Wood, scrap and fuel.'); break
    case 'broke': if (a === P.store || a === P.lamp) tell(a === P.store ? 'The store is gone, with much of what was in it.' : 'You lost a lamp. Where it is dark you can’t build.'); break
    case 'fall': if (a !== me && !tv && names[a]) tell(`${names[a]} is down. Stand close for three seconds.`); break
  }
}
/** A hint when it helps, and each only once in this browser. */
function coach(now: number) {
  if (!game || tv || now < hinted || line.value || banner.value || choosing.value || desk.value?.down) return
  hinted = now + 900
  const hint = tip(game, me, touch.value)
  if (!hint) {
    // What is new in the notebook can wait until there is nothing to learn.
    if (noted) tell(noted)
    noted = ''
    return
  }
  heardTips.add(hint[0])
  if (told(hint[0])) return
  tell(hint[1])
  hinted = now + 9000
}
/** What you did goes in the notebook. */
function record() {
  if (!game || tv) return
  const fresh = bank(game, banked)
  news.push(...fresh)
  if (fresh.length) noted = `In your notebook: ${fresh[0]}${fresh.length > 1 ? `, and ${fresh.length - 1} more` : ''}.`
}
/** Alone, a stay can go on another day. */
function store() {
  if (!game || !solo || phase.value === 'setup' || game.phase === 'over') return
  record()
  keep({ version: VERSION, setup: game.setup, state: game.save(), banked, night: game.night, map: game.setup.map, hard: game.setup.hard })
}
function finish() {
  if (!game || phase.value === 'over') return
  record()
  phase.value = 'over'
  panel.value = ''
  tool.value = 0
  armed.value = -1
  banner.value = undefined
  line.value = ''
  stopSong()
  // Whoever stayed after the Landlord has won already.
  done({ ...!game.won && { won: false }, score: game.night })
  if (solo) keep(undefined)
  playSfx('digin.lost')
  outcome.value = { ...ending(game), ...sums(game, me), news: [...new Set(news)], by: culprit(game, me) }
}

/** After the Landlord it goes on for as long as you like. */
function stay() {
  victory.value = false
  if (wide.value && desk.value?.day) panel.value = 'night'
  plays.begin('digin')
}
function toSetup() {
  store()
  halt()
  if (mine && !room.value) {
    Object.assign(setup, mine)
    mine = undefined
  }
  run.value = kept()
  panel.value = ''
  phase.value = 'setup'
}
function pause() {
  if (online.value || !playing.value) return
  phase.value = 'paused'
  hands.drop()
  store()
  stopSong()
}
function resume() {
  phase.value = 'play'
  startSong('digin')
}
function hidden() {
  if (!document.hidden) return
  hands.drop()
  pause()
}

// ---- Building, throwing, choosing

function toggle(which: 'build' | 'night' | 'book') {
  if (!playing.value || tv) return
  armed.value = -1
  panel.value = panel.value === which ? '' : which
  if (panel.value) tool.value = 0
  playSfx('digin.pick')
  refresh()
}
function take(id: number) {
  if (id > 0 && !game?.known(id)) return
  tool.value = id
  trowel = undefined
  panel.value = ''
  armed.value = -1
  if (id > 0) {
    tab.value = PARTS[id]!.tab
    recent.value = [id, ...recent.value.filter(other => other !== id)].slice(0, 6)
    for (const part of desk.value?.pieces ?? []) if (part.id === id) seen.add(id)
  }
  playSfx('digin.pick')
  refresh()
}
function putAway() {
  tool.value = 0
  trowel = undefined
  playSfx('digin.pick')
}
function shut() {
  for (const { id, known } of desk.value?.pieces ?? []) if (known && PARTS[id]!.tab === tab.value) seen.add(id)
  panel.value = ''
}
function lay(at: Trowel) {
  if (!game) return
  const plan = at.draft(), why = complaint(game, plan), good = plan.cells.filter((_, n) => plan.ok[n])
  if (why) complain(why)
  for (let n = 0; n < good.length; n += 40) command(plan.raze ? { x: good.slice(n, n + 40) } : { b: [plan.part, plan.dir, ...good.slice(n, n + 40)] })
}
function arm(what: number) {
  const it = desk.value?.throws.find(({ i }) => i === what)
  if (!it) return
  if (!it.can) return complain(desk.value?.down ? 'Not from down there.' : `Not enough ${STUFF[it.cost.findIndex((n, s) => desk.value!.stock[s]! < n)]}.`)
  tool.value = 0
  armed.value = armed.value === what ? -1 : what
  playSfx('digin.pick')
}
/** Throws it where you point, or where it does most good. */
function toss(what: number, at?: { x: number; y: number }) {
  const it = desk.value?.throws.find(({ i }) => i === what)
  if (!game || !it) return
  if (!it.can) return complain(`Not enough ${STUFF[it.cost.findIndex((n, s) => desk.value!.stock[s]! < n)] ?? 'of anything'}.`)
  if (it.wait) return
  const { x, y } = at ?? aimFor(game, me, what)
  command({ t: [what, Math.min(W - 1, Math.max(0, x)), Math.min(W - 1, Math.max(0, y))] })
  armed.value = -1
}
/** Cards can wait, and come back when you ask for them. */
function later() {
  picking.value = false
  taken.value = dealt.value
}
function pickUp() {
  taken.value = ''
  picking.value = true
}
function choose(n: number) {
  if (!choosing.value || !game) return
  taken.value = dealt.value
  command({ c: n })
  // Nothing moves while you choose alone, so this tick is only for the card.
  if (!online.value) {
    alone()
    taken.value = ''
  } else setTimeout(() => void (taken.value = ''), 1200)
  if (desk.value && desk.value.cards < 2) picking.value = false
  refresh()
}
function ring(n: number) {
  if (!game || game.phase !== 'day') return
  playSfx('digin.pick')
  command({ r: n })
}
function hold() {
  command({ h: !desk.value?.hold })
  playSfx('digin.pick')
}
function turnAuto() {
  auto.value = !auto.value
  remember()
  tell(auto.value ? 'Your guns aim by themselves.' : 'Your guns shoot where you point.')
}

// ---- Mouse and fingers

const at = (event: PointerEvent) => {
  const box = canvas.value!.getBoundingClientRect()
  return { x: event.clientX - box.left, y: event.clientY - box.top }
}
function press(event: PointerEvent) {
  if (!view || !game || tv || !playing.value) return
  const spotted = at(event), { x, y } = view.spot(spotted.x, spotted.y), mouse = event.pointerType === 'mouse'
  touch.value = !mouse
  if (mouse) {
    hands.mouse = spotted
    if (event.button === 2) {
      if (tool.value || armed.value >= 0) {
        putAway()
        armed.value = -1
      }
      return
    }
    if (event.button) return
  } else hands.mouse = undefined
  if (panel.value === 'build') shut()
  canvas.value!.setPointerCapture(event.pointerId)
  if (armed.value >= 0) return toss(armed.value, { x, y })
  if (tool.value) {
    if (trowel) return
    trowel = new Trowel(game, tool.value, x, y)
    drawing = event.pointerId
    return
  }
  if (!mouse) {
    hands.press(spotted.x < canvas.value!.clientWidth / 2 ? 'left' : 'right', event.pointerId, spotted.x, spotted.y)
    thumbs()
  }
}
let drawing = -1
function slide(event: PointerEvent) {
  if (!view || tv) return
  const spotted = at(event)
  if (event.pointerType === 'mouse') {
    hands.mouse = spotted
    hover = view.spot(spotted.x, spotted.y)
  }
  if (trowel && event.pointerId === drawing) {
    const { x, y } = view.spot(spotted.x, spotted.y)
    trowel.to(x, y)
  } else if (hands.slide(event.pointerId, spotted.x, spotted.y)) thumbs()
}
function release(event: PointerEvent) {
  if (trowel && event.pointerId === drawing) {
    lay(trowel)
    trowel = undefined
    drawing = -1
  }
  if (hands.release(event.pointerId)) thumbs()
}
function cancel(event: PointerEvent) {
  if (event.pointerId === drawing) {
    trowel = undefined
    drawing = -1
  }
  if (hands.release(event.pointerId)) thumbs()
}
function leave(event: PointerEvent) {
  if (event.pointerType === 'mouse' && !event.buttons) hover = undefined
}
const thumbs = () => void (sticks.value = [hands.left, hands.right].flatMap(stick => stick ? [{ x: stick.x, y: stick.y, dx: stick.dx, dy: stick.dy }] : []))
/** While you draw with one finger, another one walks. */
function pad(event: PointerEvent, on: boolean) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect(), x = box.width / 2, y = box.height / 2
  if (on && event.type === 'pointerdown') {
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
    walkPad = event.pointerId
    hands.press('left', walkPad, x, y)
  }
  if (walkPad !== event.pointerId) return
  if (on && hands.left) Object.assign(hands.left, { dx: event.clientX - box.left - x, dy: event.clientY - box.top - y })
  else if (!on) {
    hands.release(walkPad)
    walkPad = undefined
  }
  sticks.value = hands.left ? [{ x: 0, y: 0, dx: hands.left.dx, dy: hands.left.dy }] : []
}
watch(tool, () => {
  hands.drop()
  thumbs()
})
const wheel = (event: WheelEvent) => view?.nearer(event.deltaY > 0 ? -1 : 1)
/** After a click with the mouse the button lets go, so the keys work again. */
function letGo(event: MouseEvent) {
  if (event.detail) (document.activeElement as HTMLElement | null)?.blur()
}

// ---- Keys

function keyup(event: KeyboardEvent) {
  hands.key(event.code, false)
}
function keydown(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || phase.value === 'setup' || phase.value === 'over' || victory.value || tv) return
  const { code } = event, button = (event.target as HTMLElement).closest?.('button, a, input')
  if (code === 'KeyP' || code === 'Escape') {
    if (event.repeat) return
    if (phase.value === 'paused') resume()
    else if (code === 'Escape' && (panel.value || tool.value || armed.value >= 0 || picking.value)) {
      if (panel.value) shut()
      else if (tool.value) putAway()
      armed.value = -1
      picking.value = false
    } else pause()
    return
  }
  if (!playing.value) return
  if (hands.key(code, true)) {
    if (!button || !code.startsWith('Arrow')) touch.value = false
    event.preventDefault()
    return
  }
  if (event.repeat) return
  const digit = /^(?:Digit|Numpad)([1-7])$/.exec(code)
  if (digit) {
    const n = Number(digit[1]) - 1
    if (choosing.value) {
      if (n < 3) choose(n)
    } else if (panel.value !== 'book') toss(n, hover)
    return
  }
  switch (code) {
    case 'KeyB': return tool.value ? putAway() : toggle('build')
    case 'KeyN': return toggle('book')
    case 'KeyC': return !desk.value?.cards ? undefined : choosing.value ? later() : pickUp()
    case 'KeyX': return tool.value === RAZE ? putAway() : take(RAZE)
    case 'KeyG': return desk.value?.grave ? toss(T.dynamite!) : undefined
    case 'KeyF': return turnAuto()
    case 'KeyQ': case 'KeyE': {
      const list = recent.value, now = list.indexOf(tool.value), next = list[(now + (code === 'KeyE' ? 1 : -1) + list.length) % list.length]
      if (next) {
        const order = [...list]
        take(next)
        recent.value = order
      }
      return
    }
    case 'KeyR': case 'Enter': {
      if (button && code === 'Enter') return
      if (!desk.value?.day) return
      if (desk.value.offer.length && desk.value.mine < 0) return void (panel.value = 'night')
      return ring(desk.value.mine < 0 ? 0 : -1)
    }
    case 'Space': {
      if (button) return
      event.preventDefault()
      const here = spot()
      if (tool.value && here && game) return lay(new Trowel(game, tool.value, here.x, here.y))
      return hold()
    }
  }
}
const costs = (cost: readonly number[]) => cost.flatMap((n, s) => n ? [{ n, s, name: STUFF[s]! }] : [])
const toolText = computed(() => tool.value === RAZE ? 'Tap or draw over what has to go. You get half back.' : !tool.value ? '' : aims(tool.value) ? 'Press where it goes, and pull to point it.' : isLine(tool.value) ? 'Draw it on the ground, in the light.' : 'Tap where it goes, in the light.')
const work = ['', 'Building', 'Mending', 'Burying', 'Clearing', 'Helping up']
</script>

<template>
  <TvLobby v-if="tv && phase === 'setup'" class="trenches" :code="room?.code" :problem="problem" :people="room?.people" :count="room?.people.length ?? 0" :inks="inks" tip="Join on your phones. You all dig in together, against whoever comes up.">
    <Button v-if="(room?.people.length ?? 0) + setup.bots > 1" icon="mdi:play" :disabled="room?.running" @click="start">Start on TV</Button>
  </TvLobby>
  <DigSetup v-else-if="phase === 'setup' && !panel" :room="room" :open="!!open" :hosting="hosting" :away="away" :left="left" :setup="setup" :who="who" :kept="run" :opening="opening" :roomy="roomy" :problem="problem || trouble" @set="Object.assign(setup, $event)" @who="who = $event" @start="start" @create="create({ ...setup })" @create-tv="createWithTv({ ...setup })" @join="joinPublic()" @carry="carry" @book="panel = 'book'" />
  <div v-else-if="phase === 'setup'" class="trenches front"><DigBook @close="panel = ''" /></div>

  <div v-else class="trenches field" :class="{ cinema: tv, thumbs: touch, aside: panel === 'night' && wide, drawing: !!tool, hurt: desk && !tv && desk.hp < desk.max * 0.3, day: desk?.day }" @click="letGo">
    <canvas ref="canvas" class="ground" :class="{ busy: tool || armed >= 0 }" role="img" :aria-label="`${MAPS[game?.setup.map ?? setup.map]!.name}, ${desk?.day ? 'by day' : 'at night'}`" @pointerdown="press" @pointermove="slide" @pointerup="release" @pointercancel="cancel" @pointerleave="leave" @wheel.prevent="wheel" @contextmenu.prevent />

    <template v-if="desk">
      <div class="teeth" role="progressbar" aria-label="Teeth for the next card" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(desk.teeth * 100)"><i :style="{ width: desk.teeth * 100 + '%' }" /><DigPic of="own:tooth" :size="1" /></div>
      <div class="top">
        <ul class="stuff" aria-label="What you have">
          <li v-for="(n, s) in desk.stock" :key="s" :title="STUFF[s]" :class="{ none: !n }"><DigPic :of="`own:${STUFF[s]}`" :size="2" :max="30" /><b :key="n">{{ n }}</b><small v-if="desk.load[s]">+{{ desk.load[s] }}</small><span class="sr-only">{{ STUFF[s] }}</span></li>
          <li v-if="!tv" class="bite" title="Teeth for the next card"><DigPic of="own:tooth" :size="2" :max="24" /><b>{{ desk.bite }}</b><span class="sr-only">teeth for the next card</span></li>
        </ul>
        <p class="night"><b>{{ desk.day ? `Before night ${desk.night}` : desk.last ? 'The last night' : `Night ${desk.night}` }}</b><span v-if="!desk.day">{{ desk.left }} left</span><span v-else-if="tv">{{ desk.ready }} of {{ desk.people }} ready</span><span v-if="desk.card">{{ desk.card.name }}</span></p>
        <div class="corner">
          <button v-if="!tv" class="push" aria-label="Notebook" title="Notebook (N)" @click="toggle('book')"><DigPic of="own:book" :size="1" /></button>
          <button v-if="!online && !tv" class="push" aria-label="Pause" title="Pause (P)" @click="pause"><i class="bars" /></button>
        </div>
      </div>
      <div v-if="desk.boss" class="boss" role="img" :aria-label="`${desk.boss.name}: ${Math.round(desk.boss.hp * 100)}%`"><i :style="{ width: desk.boss.hp * 100 + '%' }" /><b>{{ desk.boss.name }}</b></div>
      <p v-if="desk.fuse" class="fuse" :class="{ bad: !desk.fuse.held }" role="status"><DigPic of="own:dynamite" :size="1" />{{ desk.fuse.held ? `${desk.fuse.left} seconds. Stay close.` : 'Somebody has to be near the grave!' }}</p>

      <div class="side">
        <ul class="crew">
          <li v-for="one in desk.crew" :key="one.i" :class="{ me: one.i === me && !tv, down: one.down }">
            <span class="face" :style="{ background: COAT[one.i % 4]![2] }"><DigPic :of="`face:${one.who}.${one.i % 4}`" :size="2" /></span>
            <span class="life"><span v-if="tv || one.i !== me" class="name">{{ one.name }}</span><span class="bar"><i :style="{ width: (one.down ? one.lift : one.hp) * 100 + '%' }" /><b v-if="one.i === me && !tv">{{ one.down ? 'Down' : desk.hp }}</b></span></span>
            <span v-if="desk.day && desk.people > 1 && !one.bot && one.ready" class="ok" title="Ready">✓<span class="sr-only">ready</span></span>
          </li>
        </ul>
        <ul v-if="!tv" class="guns">
          <li v-for="gun in desk.guns" :key="gun.k" tabindex="0" :class="{ golden: gun.gold, empty: gun.ammo >= 0 && gun.ammo < 0.04 }" :aria-label="`${gun.name}, rank ${gun.rank}. ${gun.what}`">
            <DigPic :of="`weapon:${gun.id}`" :size="touch || !wide ? 1 : 2" />
            <span class="rank"><i v-for="n in gun.rank" :key="n" /></span>
            <span v-if="gun.ammo >= 0" class="ammo"><i :style="{ width: gun.ammo * 100 + '%' }" /></span>
            <span class="tile hint"><b>{{ gun.name }}</b>{{ gun.what }}</span>
          </li>
        </ul>
        <ul v-if="!tv && desk.habits.length" class="habits">
          <li v-for="habit in desk.habits" :key="habit.h" tabindex="0" :aria-label="`${habit.name}, step ${habit.rank}. ${habit.what}`"><DigPic :of="habit.image" :size="1" :max="30" /><b>{{ habit.rank }}</b><span class="tile hint"><b>{{ habit.name }}</b>{{ habit.what }}</span></li>
        </ul>
      </div>
      <canvas v-if="wide || tv" ref="small" class="chart" width="96" height="96" role="img" aria-label="Map" />

      <div v-if="banner && !choosing" :key="banner.id" class="banner" :class="{ bad: banner.bad }" role="status"><b>{{ banner.title }}</b><span>{{ banner.text }}</span></div>
      <p v-if="line && playing && !choosing && !away && !behind && (!panel || (panel === 'night' && wide))" class="words letter" role="status">{{ line }}</p>
      <p v-if="desk.down && playing && !tv" class="downed"><b>You are down</b><span v-if="desk.by">{{ desk.by }}</span>{{ desk.crew.length > 1 ? 'Crawl to a friend: whoever stands next to you pulls you up.' : 'Hold on, the dog is coming. It does this once a night.' }}</p>

      <template v-if="!tv && playing">
        <div class="base">
          <p v-if="moan" class="moan" role="alert">{{ moan }}</p>
          <template v-if="tool">
            <div class="tools panel">
              <span class="now"><DigPic :of="tool === RAZE ? 'own:raze' : PARTS[tool]!.icon" :size="2" :max="44" /><span><b>{{ tool === RAZE ? 'Take down' : PARTS[tool]!.name }}</b><span class="cost"><span v-for="{ n, s, name } in costs(tool === RAZE ? [] : game?.price(tool) ?? [])" :key="s" :class="{ short: desk.stock[s]! < n }"><DigPic :of="`own:${name}`" :size="1" />{{ n }}</span></span></span></span>
              <span class="how">{{ toolText }}</span>
              <span class="again"><button v-for="id in recent.filter(id => id !== tool).slice(0, wide ? 5 : 2)" :key="id" class="push" :aria-label="PARTS[id]!.name" :title="PARTS[id]!.name" @click="take(id)"><DigPic :of="PARTS[id]!.icon" :size="2" :max="34" /></button></span>
              <button class="push more" @click="toggle('build')">All</button>
              <button class="push gold" title="Done (Escape)" @click="putAway">Done</button>
            </div>
          </template>
          <div v-else-if="panel !== 'build'" class="belt">
            <button class="push main" :class="{ gold: desk.day && !desk.plans }" title="Build (B)" @click="toggle('build')"><DigPic of="weapon:spade" :size="2" :max="34" /><span>Build</span><i v-if="desk.fresh" class="dot" /></button>
            <div class="throws" role="group" aria-label="Throw">
              <button v-for="it in desk.throws" :key="it.i" class="push" :class="{ gold: armed === it.i, poor: !it.can }" :title="`${it.name} (${it.i + 1}): ${it.what}`" :aria-label="`${it.name}, costs ${costs(it.cost).map(({ n, name }) => `${n} ${name}`).join(', ')}`" @click="arm(it.i)">
                <DigPic :of="it.icon" :size="2" :max="34" /><span class="cost"><span v-for="{ n, s, name } in costs(it.cost)" :key="s" :class="{ short: desk.stock[s]! < n }"><DigPic :of="`own:${name}`" :size="1" />{{ n }}</span></span><kbd v-if="!touch">{{ it.i + 1 }}</kbd>
              </button>
            </div>
            <button v-if="desk.grave" class="push red main" title="Close this grave (G)" @click="toss(T.dynamite!)"><DigPic of="own:dynamite" :size="2" :max="34" /><span>Close it</span></button>
            <button v-if="desk.cards && !choosing" class="push gold main pick" title="Pick a card (C)" @click="pickUp"><DigPic of="own:card" :size="2" :max="34" /><span>Pick{{ desk.cards > 1 ? ` ×${desk.cards}` : '' }}</span></button>
            <button v-if="desk.day" class="push main" :class="{ gold: desk.mine < 0 && panel !== 'night' }" :aria-expanded="panel === 'night'" title="Who comes tonight, and the bell" @click="toggle('night')"><DigPic of="built:bell" :size="2" :max="34" /><span>{{ open ? `${desk.clock} s` : 'Tonight' }}</span><i v-if="desk.guests.some(guest => guest.fresh) || desk.tonight >= 0" class="dot" /></button>
            <button v-else class="push main" :class="{ gold: desk.hold }" :aria-pressed="desk.hold" title="Hold your fire (Space)" @click="hold"><DigPic of="own:hold" :size="2" :max="34" /><span>{{ desk.hold ? 'Holding' : 'Hold' }}</span></button>
          </div>
        </div>
        <p v-if="desk.doing && !tool" class="doing">{{ work[desk.doing] }}</p>
        <div v-if="touch && tool" class="pad" aria-hidden="true" @pointerdown="pad($event, true)" @pointermove="pad($event, true)" @pointerup="pad($event, false)" @pointercancel="pad($event, false)"><i :style="{ translate: `${Math.max(-40, Math.min(40, sticks[0]?.dx ?? 0))}px ${Math.max(-40, Math.min(40, sticks[0]?.dy ?? 0))}px` }" /></div>
        <template v-else><div v-for="(stick, n) in sticks" :key="n" class="stick" :style="{ left: stick.x + 'px', top: stick.y + 'px' }"><i :style="{ translate: `${stick.dx}px ${stick.dy}px` }" /></div></template>

        <DigNight v-if="panel === 'night' && desk.day" class="nightly" :night="desk.night" :guests="desk.guests" :boss="desk.tonight" :offer="desk.offer" :mine="desk.mine" :ready="desk.ready" :people="desk.people" :clock="desk.clock" :closing="!!open" :graves="desk.graves" :all="desk.all" :keys="!touch" @ring="ring" @close="panel = ''" />
        <DigBuild v-if="panel === 'build'" :pieces="desk.pieces" :tab="tab" :stock="desk.stock" :waits="!online" @tab="tab = $event" @pick="take" @raze="take(RAZE)" @close="shut" />
        <DigCards v-if="choosing && desk.hand" :key="dealt" :hand="desk.hand" :more="desk.cards - 1" :waits="!online" :keys="!touch" @take="choose" @close="later" />
        <DigBook v-if="panel === 'book'" @close="panel = ''" />
      </template>
      <BattleNotes v-if="!tv && playing" :away="away" :behind="behind" :relieved="relieved" :lost="false" :open="!!open" :alone="!online" gone="" yours="The computer dug for you while you were away. It’s yours again." />
    </template>

    <PlayCard v-if="phase === 'paused'" title="Paused">
      <dl>
        <div class="key-row"><dt>WASD</dt><dd>Walk. Your guns fire by themselves</dd></div>
        <div class="key-row"><dt>Mouse</dt><dd>Point where to shoot (F: they choose)</dd></div>
        <div class="touch-row"><dt>Left thumb</dt><dd>Walk</dd></div>
        <div class="touch-row"><dt>Right thumb</dt><dd>Aim. Let go and you aim at the nearest</dd></div>
        <div class="key-row"><dt>B, X</dt><dd>Build, take down. Q and E: the last ones</dd></div>
        <div class="key-row"><dt>1 – 7</dt><dd>Throw something where you point</dd></div>
        <div class="key-row"><dt>C, R, N</dt><dd>Cards, bell, notebook</dd></div>
        <div class="key-row"><dt>Space</dt><dd>Hold your fire</dd></div>
        <div><dt>Stand still</dt><dd>Near a plan, a broken wall or a body: you build, mend or bury</dd></div>
      </dl>
      <p>Your night is saved. You can leave and carry on later.</p>
      <template #actions>
        <Button icon="mdi:play" @click="resume">Keep going</Button>
        <Button variant="line" @click="toSetup">Leave it for now</Button>
      </template>
    </PlayCard>
    <PlayCard v-else-if="victory && playing && !tv" over title="The ground is yours">
      <p>The last grave is closed, and the Landlord is under it. New ones will open tonight, if you like it here.</p>
      <dl v-if="spoils" class="sums"><div v-for="[name, n] in spoils.rows.slice(0, 8)" :key="name"><dt>{{ name }}</dt><dd>{{ n.toLocaleString('en') }}</dd></div></dl>
      <template #actions>
        <Button icon="mdi:shovel" @click="stay">Stay a while</Button>
        <Button variant="line" @click="emit('exit')">Go home</Button>
      </template>
    </PlayCard>
    <PlayCard v-else-if="phase === 'over' && outcome" over :title="outcome.title">
      <p>{{ outcome.text }}</p>
      <p v-if="outcome.by && !tv">{{ outcome.by }}</p>
      <ul v-if="!tv" class="arms"><li v-for="gun in outcome.guns" :key="gun.id" :class="{ golden: gun.gold }"><DigPic :of="`weapon:${gun.id}`" :size="1" /><span class="sr-only">{{ gun.name }}, rank</span>{{ gun.rank }}</li></ul>
      <dl class="sums"><div v-for="[name, n] in outcome.rows" :key="name"><dt>{{ name }}</dt><dd>{{ n.toLocaleString('en') }}</dd></div></dl>
      <p v-if="outcome.news.length" class="fresh"><b>New:</b> {{ outcome.news.slice(0, 6).join(', ') }}{{ outcome.news.length > 6 ? ' and more' : '' }}</p>
      <template v-if="open" #actions>
        <NextUp />
        <Button variant="line" @click="emit('exit')">Leave</Button>
      </template>
      <template v-else #actions>
        <Button v-if="hosting || tv" icon="mdi:replay" @click="start">Again</Button>
        <Button variant="line" @click="toSetup">{{ room ? 'Back to the room' : 'Somewhere else' }}</Button>
        <Button v-if="!room" variant="line" @click="emit('exit')">Leave</Button>
      </template>
    </PlayCard>
  </div>
</template>

<style src="~/games/overthetop/look.css"></style>
<style scoped src="~/games/digin/field.css"></style>
