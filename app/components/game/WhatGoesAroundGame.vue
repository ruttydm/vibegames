<script setup lang="ts">
import QRCode from 'qrcode'
import CrewLine from '~/games/whatgoesaround/CrewLine.vue'
import type { Fleet, Goal, News, OrbitMine, OrbitView, World } from '~/games/whatgoesaround/engine'
import PlanPanel from '~/games/whatgoesaround/PlanPanel.vue'
import { aim, crewFor, crossing, Pilot, poolOf, reveal, type Deal, type Draft } from '~/games/whatgoesaround/plan'
import { heads, INKS, LEVELS, nobody, PLAYERS, TECH, WILDINK, worldName, type Crew, type Pace, type Tech } from '~/games/whatgoesaround/rules'
import type { Trip } from '~/games/whatgoesaround/trip'
import { Chart, type Mark, type Plan } from '~/games/whatgoesaround/view'
import WorldPanel from '~/games/whatgoesaround/WorldPanel.vue'

const emit = defineEmits<{ exit: [] }>()
const route = useRoute()
const { playerName, known, initPlayer, setPlayerName } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { copied, invite } = useInvite()
const { active, ticket } = useNight()
const { view: told, mine, you, tv, leading, problem, lost, opening, open: stage, wait, code, create, join, resume, send, serverTime } = useTable<OrbitView, OrbitMine>('/orbit', 'whatgoesaround', ({ phase, winner, people }, you) => {
  const side = (id?: number) => people.find(person => person.id === id)?.side, mine = people.filter(person => person.side === side(you))
  // Without worlds you can still win, as long as somebody on your side has one.
  return phase === 'final' ? { won: winner !== undefined && side(winner) === side(you) } : mine.every(({ out }) => out !== undefined) ? { won: false } : undefined
})

/** What everybody hears, with my own plans in it */
const view = computed(() => told.value && reveal(told.value, mine.value, you.value))

const asking = ref(false)
const name = ref('')
const qr = ref('')
const address = ref('')
const phase = computed(() => view.value?.phase)
const paused = computed(() => view.value?.paused != null)
const people = computed(() => view.value?.people ?? [])
const me = computed(() => people.value.find(({ id }) => id === you.value))
const person = (id: number | null | undefined) => people.value.find(other => other.id === id)
const ink = (id: number | null | undefined) => INKS[people.value.findIndex(other => other.id === id)] ?? WILDINK
const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`
/** Can this screen give orders? */
const plays = computed(() => phase.value === 'play' && !tv.value && !!me.value && me.value.out === undefined)
const foe = (id: number | null | undefined) => !!me.value && person(id) !== undefined && person(id)!.side !== me.value.side

function enter() {
  setPlayerName(name.value)
  if (code.value) join(code.value)
  else create()
}
function begin() {
  if (route.query.tv === '1' && !code.value) return create({ tv: true })
  if (route.query.play === '1') return create({ solo: true })
  // Tonight's guests said who they are at the door, and a public match doesn't wait.
  if (active.value || known.value || code.value === PUBLIC) return enter()
  asking.value = true
}

// ---- Time
/** The game's clock: everything that flies is where it is at this moment. */
function gameTime() {
  const { clock: at, paused: still } = view.value ?? {}
  return !at ? 0 : still != null ? at.t : at.t + Math.max(0, serverTime() - at.at) / 1000 * at.rate
}
/** The same, a few times a second, for words and numbers */
const t = ref(0)
const fast = computed(() => (view.value?.clock.rate ?? 1) > 2)

// ---- The chart
const root = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()
const panel = ref<HTMLElement>()
const chart = new Chart()
const box = reactive({ w: 0, h: 0, panel: 0 })
const wide = computed(() => box.w >= 720)
const close = ref<string>()
let still = false, frame = 0, last = 0, heard = -1
const unit = computed(() => tv.value ? Math.max(1, Math.min(2.4, Math.min(box.w / 1000, box.h / 620))) : wide.value ? Math.max(1, Math.min(1.35, box.h / 800)) : 1)
watch([box, phase, unit, tv], () => {
  if (!box.w) return
  const side = tv.value ? Math.min(340 * unit.value * 0.8, box.w * 0.27) : 348
  chart.sizes(box.w, box.h, wide.value || tv.value ? { right: side, top: tv.value ? 0 : box.h < 460 ? 52 : 20 } : { bottom: box.panel, top: 58 }, unit.value)
}, { flush: 'post' })

const chosen = ref<Mark>()
/** A target has to be picked, for these ships or this slinger. */
const aiming = ref<{ world?: string; fleet?: number; /** The world of the slinger */ sling?: string }>()
const draft = ref<Draft>()
const deal = shallowRef<Deal>()
const throwing = shallowRef<{ from: string; to: string; trip?: Trip; wait?: number; never?: boolean }>()
const pilot = new Pilot()

const plan = computed<Plan | undefined>(() => {
  const worlds = view.value?.worlds
  if (throwing.value?.trip) return { trip: throwing.value.trip, rock: true, label: `hits in ${clock(throwing.value.trip.arrive - t.value)}` }
  if (!draft.value || !deal.value) return undefined
  const target = worlds?.find(({ key }) => key === draft.value!.to.world)
  return { trip: deal.value.trip, bad: !!deal.value.trouble, target, open: deal.value.open, rock: draft.value.tow, label: target ? `in ${clock(draft.value.arrive - t.value)}` : undefined }
})
function draw(time: number) {
  frame = requestAnimationFrame(draw)
  const dt = Math.min(0.1, (time - last) / 1000), el = canvas.value
  last = time
  if (!el || !view.value || phase.value === 'lobby' || !box.w) return
  const k = Math.min(2, devicePixelRatio || 1), w = Math.round(box.w * k), h = Math.round(box.h * k)
  if (el.width !== w || el.height !== h) Object.assign(el, { width: w, height: h })
  const ctx = el.getContext('2d')!
  ctx.setTransform(k, 0, 0, k, 0, 0)
  chart.draw(ctx, { view: view.value, mine: mine.value, you: you.value, chosen: chosen.value, aiming: !!aiming.value, plan: plan.value, still }, gameTime(), dt)
  close.value = chart.close
}

// ---- Fingers and mice
const touches = new Map<number, { x: number; y: number }>()
let moved = 0, ringed = false, tapped = { at: 0, key: '' }
const spot = (event: PointerEvent | WheelEvent) => {
  const at = canvas.value!.getBoundingClientRect()
  return { x: event.clientX - at.left, y: event.clientY - at.top }
}
function down(event: PointerEvent) {
  canvas.value!.setPointerCapture(event.pointerId)
  const at = spot(event)
  touches.set(event.pointerId, at)
  moved = touches.size > 1 ? 99 : 0
  ringed = touches.size === 1 && !!draft.value && chart.grabs(at.x, at.y)
}
function drag(event: PointerEvent) {
  const was = touches.get(event.pointerId), at = spot(event)
  if (!was) return
  const other = [...touches].find(([id]) => id !== event.pointerId)?.[1]
  moved += Math.hypot(at.x - was.x, at.y - was.y)
  touches.set(event.pointerId, at)
  if (ringed) return meet(at)
  if (moved < 6) return
  if (other) chart.zoom(Math.hypot(at.x - other.x, at.y - other.y) / (Math.hypot(was.x - other.x, was.y - other.y) || 1), (at.x + other.x) / 2, (at.y + other.y) / 2)
  chart.pan((at.x - was.x) / (other ? 2 : 1), (at.y - was.y) / (other ? 2 : 1))
}
function up(event: PointerEvent) {
  const at = touches.get(event.pointerId), single = touches.size === 1
  touches.delete(event.pointerId)
  if (ringed && moved >= 4) {
    ringed = false
    return
  }
  ringed = false
  if (!at || !single || moved >= 8 || event.type === 'pointercancel') return
  const touch = event.pointerType !== 'mouse', mark = chart.pick(at.x, at.y, touch, aiming.value ? allowed : undefined)
  if (aiming.value) {
    if (mark) target(mark)
    return
  }
  if (draft.value || throwing.value) {
    if (mark) retarget(mark)
    return
  }
  const key = JSON.stringify(mark ?? '')
  if (mark?.world && tapped.key === key && performance.now() - tapped.at < 450) chart.look(mark.world)
  tapped = { at: performance.now(), key }
  choose(mark)
}
function wheel(event: WheelEvent) {
  const at = spot(event)
  chart.zoom(Math.exp(-event.deltaY * (event.deltaMode ? 0.05 : 0.0016)), at.x, at.y)
}
function meet({ x, y }: { x: number; y: number }) {
  const { value } = draft, spot = view.value?.worlds.find(({ key }) => key === value?.to.world)
  if (!value || !spot) return
  const arrive = chart.meets(x, y, spot, value.arrive)
  change({ how: 'hand', arrive: Math.max(value.leave + 6, Math.min(value.leave + 600, arrive)) })
}

// ---- Choosing
function choose(mark: Mark | undefined) {
  chosen.value = mark
  stopPlan()
}
function stopPlan() {
  draft.value = throwing.value = aiming.value = undefined
  deal.value = undefined
}
const world = computed(() => view.value?.worlds.find(({ key }) => key === chosen.value?.world))
const fleet = computed(() => view.value?.fleets.find(({ id }) => id === chosen.value?.fleet))
const rock = computed(() => view.value?.rocks.find(({ id }) => id === chosen.value?.rock))
/** What it is, without the fleets that merged or the rocks that are gone */
watch([world, fleet, rock], () => {
  // A group that leaves gets a number that everybody knows.
  const gone = chosen.value?.fleet, now = !fleet.value && gone !== undefined && gone < 0 && Object.entries(mine.value?.fleets ?? {}).find(([, { was }]) => was === gone)
  if (now) chosen.value = { fleet: Number(now[0]) }
  if (chosen.value && !world.value && !fleet.value && !rock.value) chosen.value = undefined
})
const myWorlds = computed(() => view.value?.worlds.filter(({ who }) => who === you.value) ?? [])
const myFleets = computed(() => view.value?.fleets.filter(({ who }) => who === you.value) ?? [])
const ships = computed(() => myFleets.value.reduce((sum, { crew }) => sum + heads(crew), 0) + Object.values(mine.value?.yards ?? {}).reduce((sum, list) => sum + list.length, 0))
const flying = computed(() => myFleets.value.filter(({ id, arc, strike }) => arc || strike || mine.value?.fleets[id]?.next))
const bases = computed(() => view.value && mine.value ? view.value.worlds.flatMap(({ key }) => {
  const pool = poolOf(view.value!, mine.value!, you.value, key)
  return pool && key !== draft.value?.to.world ? [{ key, crew: pool.crew }] : []
}) : [])

function allowed(mark: Mark) {
  const from = aiming.value
  if (!from) return false
  if (from.sling !== undefined) return mark.world !== undefined && mark.world !== from.sling && view.value?.worlds.find(({ key }) => key === mark.world)?.who !== you.value
  if (from.fleet !== undefined && myFleets.value.find(({ id }) => id === from.fleet)?.rock !== undefined) return mark.world !== undefined
  // Ships that wait over a world go along with that world.
  return !(from.world !== undefined && mark.world === from.world) && !(from.fleet !== undefined && mark.fleet === from.fleet) && (mark.fleet === undefined || !!view.value?.fleets.find(({ id }) => id === mark.fleet)?.arc)
}
function target(mark: Mark) {
  const from = aiming.value!
  aiming.value = undefined
  if (from.sling !== undefined) {
    throwing.value = { from: from.sling, to: mark.world! }
    return think()
  }
  plot(from.world ?? from.fleet!, { ...mark })
}
/** While you plan, another world is another target. */
function retarget(mark: Mark) {
  if (throwing.value) {
    if (mark.world && mark.world !== throwing.value.from) throwing.value = { from: throwing.value.from, to: mark.world }
    return think()
  }
  const { value } = draft
  if (!value || (mark.fleet !== undefined && !view.value?.fleets.find(({ id }) => id === mark.fleet)?.arc) || mark.fleet === value.from || mark.world === value.from || (value.tow && !mark.world)) return
  plot(value.from, { ...mark })
}
function plot(from: string | number, to: Goal) {
  if (!view.value || !mine.value) return
  const pool = typeof from === 'string' ? poolOf(view.value, mine.value, you.value, from) : undefined, own = typeof from === 'number' ? myFleets.value.find(({ id }) => id === from) : undefined
  const target = to.rock !== undefined ? view.value.rocks.find(({ id }) => id === to.rock) : undefined
  draft.value = { from, to, crew: pool ? crewFor(view.value, you.value, pool.crew, to) : own?.crew ?? nobody(), how: 'cheap', leave: 0, arrive: 0, air: false, boost: false, cross: false, tow: own?.rock !== undefined && to.world !== undefined, aside: !!target?.hit && view.value.worlds.find(({ key }) => key === target.hit!.key)?.who === you.value }
  if (to.rock !== undefined || to.fleet !== undefined) draft.value.how = 'fast'
  think()
}
/** From the target's side: which ships can best go there? */
function bring(to: Goal) {
  const list = bases.value.filter(({ key }) => key !== to.world), worth = ({ raider, lander, tug }: Crew) => to.rock !== undefined ? tug * 100 : lander * 3 + raider
  const from = [...list].sort((a, b) => worth(b.crew) - worth(a.crew))[0]
  if (from) plot(from.key, to)
  else say('No ships are waiting anywhere. Build some in a yard.')
}
function change(part: Partial<Draft>) {
  if (!draft.value) return
  if (part.leave !== undefined && view.value && mine.value) part.arrive = pilot.meets(draft.value, view.value, mine.value, part.leave)
  Object.assign(draft.value, part)
  think()
}
function think() {
  const { value: now } = view, { value: own } = mine
  if (!now || !own) return
  const at = gameTime()
  if (draft.value) {
    const pool = typeof draft.value.from === 'string' ? poolOf(now, own, you.value, draft.value.from) : undefined
    if (pool) for (const ship of ['raider', 'lander', 'tug'] as const) draft.value.crew[ship] = Math.min(draft.value.crew[ship], pool.crew[ship])
    else if (typeof draft.value.from === 'string' || !own.fleets[draft.value.from]) return stopPlan()
    const plan = { ...draft.value }
    deal.value = pilot.deal(plan, now, own, you.value, at)
    if (!deal.value) return stopPlan()
    if (plan.leave !== draft.value.leave || plan.arrive !== draft.value.arrive || plan.via !== draft.value.via) Object.assign(draft.value, plan)
  } else if (throwing.value) {
    const { from, to, trip } = throwing.value
    if (trip && trip.leave > at - 1.5) return
    const found = aim(now, own, from, to, at)
    throwing.value = 'trip' in found ? { from, to, trip: found.trip } : { from, to, wait: found.wait, never: found.wait === undefined }
  }
}
function past() {
  if (!draft.value || !view.value || !mine.value) return
  const plan = { ...draft.value }
  if (!pilot.past(plan, view.value, mine.value, gameTime())) return say('No way past Bellow in the next minutes.')
  draft.value = plan
  think()
}
function go() {
  if (!draft.value || !deal.value?.trip || deal.value.trouble) return
  send(pilot.order(draft.value))
  void playSfx('orbit.order')
  know('sent')
  stopPlan()
  chart.whole()
}
function fling() {
  if (!throwing.value?.trip) return
  const { from, to, trip } = throwing.value
  send({ throw: to, world: from, arrive: trip.arrive })
  void playSfx('orbit.throw')
  stopPlan()
}
function order(data: object) {
  send(data)
  void playSfx('orbit.order')
  if ('build' in data) know('built')
}
/** Fleets that come for your worlds, and rocks */
const threats = computed(() => {
  const now = view.value
  if (!now || !plays.value) return []
  const home = new Set(myWorlds.value.map(({ key }) => key)), list: { mark: Mark; who: number | null; crew?: Crew; world: string; at: number }[] = []
  for (const { id, who, crew, near } of now.fleets) if (foe(who) && near?.world && home.has(near.world) && crew.raider + crew.lander) list.push({ mark: { fleet: id }, who, crew, world: near.world, at: near.t })
  for (const { id, who, hit } of now.rocks) if (hit && home.has(hit.key)) list.push({ mark: { rock: id }, who, world: hit.key, at: hit.t })
  return list.sort((a, b) => a.at - b.at)
})
/** What a world of yours could do and doesn't */
function idle({ key, places }: World) {
  const free = places.filter(place => !place).length, yard = places.some(place => place?.kind === 'yard' && !place.done) && !mine.value?.yards[key]?.length
  return [free && `${free} free`, yard && 'yard waits'].filter(Boolean).join(', ') || 'busy'
}
const strike = shallowRef<ReturnType<typeof crossing>>()
const secret = computed(() => fleet.value && mine.value?.fleets[fleet.value.id])
const heading = (other: Fleet) => {
  const { near, at } = other
  if (at) return `Over ${worldName(at)}`
  if (!near) return 'Coasting round the sun'
  return near.world ? `Reaches ${worldName(near.world)} in ${clock(near.t - t.value)}` : `Meets ${near.rock !== undefined ? 'a rock' : 'ships'} in ${clock(near.t - t.value)}`
}
const course = (id: number) => {
  const own = mine.value?.fleets[id], next = own?.next ?? own?.course, dive = myFleets.value.find(other => other.id === id)?.strike
  if (dive) return dive.burn > t.value ? `Dives in ${clock(dive.burn - t.value)}` : 'Dives'
  if (!next) return 'No orders'
  const to = next.to.world ? worldName(next.to.world) : next.to.rock !== undefined ? 'a rock' : 'a fleet'
  return own!.next ? `To ${to}, leaves in ${clock(own!.next.leave - t.value)}` : `To ${to}, in ${clock(next.settled - t.value)}`
}

// ---- News
const lines = ref<{ n: number; text: string; ink: string; bad?: boolean }[]>([])
let own = -1
/** When this screen came into the war */
let came = 0
function say(text: string, color = 'var(--color-stage-text)', bad = false) {
  const n = own--
  lines.value = [...lines.value.slice(-3), { n, text, ink: color, bad }]
  setTimeout(() => {
    lines.value = lines.value.filter(line => line.n !== n)
  }, tv.value ? 9000 : 7000)
}
const who = (id: number | undefined) => id === undefined || id < 0 ? 'Nobody' : id === you.value ? 'You' : person(id)?.name ?? ''
const whom = (id: number | undefined) => id === you.value ? 'you' : who(id)
function report({ what, who: id, world: key, other, count = 0, kind, t: at }: News) {
  const place = key ? worldName(key) : '', by = id === you.value, hurt = other === you.value && !by, ours = by || hurt, color = ink(id)
  if (what === 'left' && by) void playSfx('orbit.burn')
  else if (what === 'arrived' && by) void playSfx('orbit.arrive')
  else if (what === 'built' && by) void playSfx('orbit.built')
  else if (what === 'learned' && by) say(`${TECH[kind as Tech].name}: done`, color)
  else if (what === 'landing' && hurt) {
    say(`${who(id)} lands on ${place}`, color, true)
    void playSfx('orbit.warn')
  } else if (what === 'took') {
    say(other === undefined ? `${who(id)} took ${place}` : `${who(id)} took ${place} from ${whom(other)}`, color, hurt)
    chart.effect({ what: 'flag', key, t: at, ink: color })
    if (ours || tv.value) void playSfx(hurt ? 'orbit.gone' : 'orbit.took')
    if (by) know('took')
  } else if (what === 'fight' && (ours || tv.value)) say(`${who(id)} and ${whom(other)} fight ${key ? `over ${place}` : 'between the worlds'}`, color, hurt)
  else if (what === 'salvo') {
    chart.effect({ what: 'salvo', key, fleet: key ? undefined : view.value?.fleets.find(({ who }) => who === other)?.id, t: at, ink: color })
    if (ours || tv.value) {
      say(`${who(id)} cut through ${whom(other)}${count ? ` and broke ${count} ${count === 1 ? 'ship' : 'ships'}` : ' and hit nothing'}`, color, hurt)
      void playSfx('orbit.salvo')
    }
  } else if (what === 'captured' && (ours || tv.value)) say(`${who(id)} captured ${count} ${count === 1 ? 'ship' : 'ships'} from ${whom(other)}`, color, hurt)
  else if (what === 'thrown' && !by && (hurt || tv.value)) {
    say(`${who(id)} threw a rock at ${place}`, color, hurt)
    void playSfx(hurt ? 'orbit.warn' : 'orbit.throw')
  } else if (what === 'rock') {
    chart.effect({ what: 'burst', key, t: at, ink: color })
    if (ours || tv.value) {
      say(`A rock hit ${place}${count ? ` and broke ${count} ${count === 1 ? 'building' : 'buildings'}` : ''}`, color, hurt)
      void playSfx('orbit.rock')
    }
  } else if (what === 'aside' && (by || tv.value)) say(`${who(id)} pushed a rock away from ${place}`, color)
  else if (what === 'missed' && by) say(key ? `Your ships at ${place} had too little fuel to leave` : count ? 'Your fleet had too little fuel for that burn' : 'Your ships found nothing there', color, true)
  else if (what === 'out') say(`${who(id)} ${by ? 'are' : 'is'} out`, color)
  else if (what === 'joined') say(by ? `You took the computer’s place: ${myWorlds.value.length} ${myWorlds.value.length === 1 ? 'world' : 'worlds'} and ${ships.value} ${ships.value === 1 ? 'ship' : 'ships'} are yours` : `${who(id)} took the computer’s place`, color)
}
watch(view, (now, before) => {
  if (!now || now.phase === 'lobby') return
  if (!before || before.phase === 'lobby' || before.serial !== now.serial) heard = now.phase === 'play' && gameTime() < 2 ? -1 : now.news.at(-1)?.n ?? -1
  if (!before && now.phase === 'play') {
    came = gameTime()
    // You missed what happened before you came, but not that you came.
    const joined = now.news.findLast(({ what, who }) => what === 'joined' && who === you.value)
    if (joined && came - joined.t < 5) report(joined)
  }
  for (const news of now.news) {
    if (news.n <= heard) continue
    heard = news.n
    report(news)
  }
})
watch(mine, (now, before) => {
  for (const note of now?.notes ?? []) if (before && note.n > (before.notes.at(-1)?.n ?? 0) && phase.value === 'play') report(note)
})
const dangers = computed(() => threats.value.map(({ mark }) => `${mark.fleet ?? ''}/${mark.rock ?? ''}`).join())
watch(dangers, (now, before) => {
  if (now.split(',').some(item => item && !before.split(',').includes(item))) void playSfx('orbit.warn')
})
watch(phase, (now, before) => {
  if (now === 'play') {
    chart.reset()
    choose(undefined)
    lines.value = []
  }
  if (now === 'final') {
    stopPlan()
    if (before === 'play') void playSfx('victory')
  }
})
watch(() => phase.value === 'play' && !paused.value, on => on ? void startSong('whatgoesaround') : stopSong())

// ---- The first minutes
const LEARNED = 'vibegames.orbit.learned'
const knows = reactive(new Set<string>())
function know(what: string) {
  if (knows.has(what)) return
  knows.add(what)
  try {
    localStorage.setItem(LEARNED, [...knows].join())
  } catch {
    // Then the tips come back next time.
  }
}
const tip = computed(() => {
  if (!plays.value || draft.value || aiming.value || throwing.value || t.value - came > 300) return ''
  const home = myWorlds.value[0]
  if (!home) return 'You have no world left. Land somewhere with a lander, and you are back.'
  if (!knows.has('built')) return chosen.value?.world === home.key ? !home.places.includes(null) ? '' : 'Tap a free place and build a mine. Metal is what you run out of first.' : `That’s your world: ${worldName(home.key)}. Tap it.`
  if (!knows.has('sent')) return !myFleets.value.some(({ at, crew }) => at && crew.lander) || !view.value?.worlds.some(({ who, guards }) => who === null && !guards) ? '' : 'A lander of yours waits in orbit. Tap a grey world that nobody guards, and send it there.'
  if (!knows.has('took')) return 'Ships leave when the planets stand right. Hurry makes the wait shorter.'
  return ''
})
const hint = computed(() => aiming.value ? aiming.value.sling !== undefined ? 'Throw it at which world?' : 'Where to? Tap a world, a fleet or a rock' : '')

// ---- At the table
const bots = computed(() => view.value?.bots ?? 0)
const PACE: Record<Pace, string> = { calm: 'Calm', normal: 'Normal', quick: 'Quick' }
const LEVEL = { easy: 'Gentle', normal: 'Fair', hard: 'Ruthless' }
const needs = computed(() => people.value.length < 2 || view.value?.together ? 1 : 0)
const standing = computed(() => [...people.value].map(({ id, name, out, bot, online, hurry }) => ({
  id, name, out, away: bot || !online, hurry, worlds: view.value!.worlds.filter(({ who }) => who === id).length, ships: view.value!.fleets.filter(({ who }) => who === id).reduce((sum, { crew }) => sum + heads(crew), 0)
})).sort((a, b) => b.worlds - a.worlds || b.ships - a.ships))
const winners = computed(() => {
  const first = person(view.value?.winner)
  return first ? people.value.filter(({ side }) => side === first.side) : []
})
const won = computed(() => winners.value.some(({ id }) => id === you.value))
const eager = computed(() => people.value.filter(({ bot, online, out }) => !bot && online && out === undefined))
const pass = computed(() => view.value && ticket(view.value.code))
watch(() => pass.value?.path, async (path) => {
  if (!path) return
  address.value = location.origin + path
  qr.value = await QRCode.toDataURL(address.value, { width: 480, margin: 2 })
})

function keys(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement || event.ctrlKey || event.metaKey || event.altKey || event.repeat || !view.value?.end) return
  const key = event.key.toLowerCase()
  if (key === 'escape' && !paused.value && (draft.value || aiming.value || throwing.value || chosen.value)) choose(draft.value || aiming.value || throwing.value ? chosen.value : undefined)
  else if (key === 'p' || key === 'escape') {
    if (!leading.value) return
    send({ pause: !paused.value })
  } else if (key === 'h' && plays.value) send({ hurry: !me.value!.hurry })
  else if (key === '0') chart.whole()
  else if (key === '+' || key === '=') chart.zoom(1.35)
  else if (key === '-') chart.zoom(1 / 1.35)
  else return
  event.preventDefault()
}
let watcher: ResizeObserver | undefined, beat: ReturnType<typeof setInterval>
onMounted(() => {
  initPlayer()
  name.value = playerName.value
  still = matchMedia('(prefers-reduced-motion: reduce)').matches
  try {
    for (const what of (localStorage.getItem(LEARNED) ?? '').split(',')) if (what) knows.add(what)
  } catch {
    // Everybody starts as a beginner.
  }
  watcher = new ResizeObserver(() => Object.assign(box, { w: root.value!.clientWidth, h: root.value!.clientHeight, panel: panel.value?.offsetHeight ?? 0 }))
  watcher.observe(root.value!)
  watch(panel, (el, was) => {
    if (was) watcher!.unobserve(was)
    if (el) watcher!.observe(el)
  }, { immediate: true })
  window.addEventListener('keydown', keys)
  frame = requestAnimationFrame(draw)
  beat = setInterval(() => {
    t.value = gameTime()
    if (phase.value !== 'play') return
    think()
    strike.value = fleet.value && foe(fleet.value.who) && view.value && mine.value ? crossing(view.value, mine.value, you.value, fleet.value, t.value) : undefined
  }, 200)
  resume(code.value, begin)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  clearInterval(beat)
  watcher?.disconnect()
  window.removeEventListener('keydown', keys)
  stopSong()
})
</script>

<template>
  <div ref="root" class="orbit" data-on="paper">
    <!-- At the door -->
    <div v-if="!view" class="door">
      <form v-if="asking" class="sheet" @submit.prevent="enter">
        <h2>{{ code ? 'Take a planet' : 'Open a room' }}</h2>
        <label for="pilot">What’s your name?</label>
        <input id="pilot" v-model="name" class="text-field" maxlength="20" required autocomplete="nickname">
        <Button type="submit" size="lg" icon="mdi:orbit" :disabled="opening">{{ code ? `Join ${code}` : 'Open the room' }}</Button>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      </form>
      <div v-else class="sheet">
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
        <p v-else>Looking for a sun…</p>
        <Button v-if="problem" @click="begin">Try again</Button>
      </div>
    </div>

    <!-- Before the war -->
    <MatchLobby v-else-if="phase === 'lobby' && stage" hall slug="whatgoesaround" title="What Goes Around" :open="stage" :left="wait" :people="people" :you="you" :inks="INKS" rule="Everything follows its orbit, so wait until the planets stand right and send your landers. Hold every world to win: about 25 minutes." />
    <TvLobby v-else-if="phase === 'lobby' && tv" :code="view.code" :count="people.length" :people="people" :inks="INKS" tip="Everybody gets a planet round the same sun. This screen shows everything that flies. What you plan stays on your phone.">
      <Button size="lg" icon="mdi:orbit" :disabled="!people.length" @click="send({ start: true })">Start the war</Button>
    </TvLobby>
    <div v-else-if="phase === 'lobby'" class="lobby">
      <div class="inner">
        <section>
          <h2>{{ view.solo ? 'One sun, and too many neighbours' : `Room ${pass?.code}` }}</h2>
          <ul v-if="!view.solo" class="people">
            <li v-for="(other, i) in people" :key="other.id" :class="{ away: !other.online }">
              <i :style="{ background: INKS[i] }" /><b>{{ other.id === you ? `${other.name} (you)` : other.name }}</b><WornBy :id="other.id" />
              <button v-if="leading && other.id !== you" :aria-label="`Remove ${other.name}`" @click="send({ remove: other.id })"><Icon name="mdi:close" /></button>
            </li>
          </ul>
          <template v-if="leading">
            <div class="field" role="group" aria-label="Computer players">
              <span>Computer players</span>
              <div class="count">
                <button aria-label="One less" :disabled="bots <= needs" @click="send({ bots: bots - 1 })"><Icon name="mdi:minus" /></button>
                <b>{{ Math.max(bots, needs) }}</b>
                <button aria-label="One more" :disabled="bots >= PLAYERS - people.length" @click="send({ bots: Math.max(bots, needs) + 1 })"><Icon name="mdi:plus" /></button>
              </div>
            </div>
            <div class="field" role="group" aria-label="How good they are">
              <span>They are</span>
              <div class="picks"><button v-for="level in LEVELS" :key="level" :aria-pressed="view.level === level" @click="send({ level })">{{ LEVEL[level] }}</button></div>
            </div>
            <div class="field" role="group" aria-label="Pace">
              <span>Pace</span>
              <div class="picks"><button v-for="(label, pace) in PACE" :key="pace" :aria-pressed="view.pace === pace" @click="send({ pace })">{{ label }}</button></div>
            </div>
            <div v-if="people.length > 1" class="field" role="group" aria-label="Sides">
              <span>Sides</span>
              <div class="picks"><button :aria-pressed="!view.together" @click="send({ together: false })">All alone</button><button :aria-pressed="view.together" @click="send({ together: true })">Us against the computer</button></div>
            </div>
            <Button size="lg" icon="mdi:orbit" @click="send({ start: true })">Start the war</Button>
          </template>
          <p v-else>{{ view.tv ? 'The first one in the room starts the war, or the TV does.' : 'The first one in the room starts the war.' }}</p>
        </section>
        <section class="how">
          <h3>What goes up</h3>
          <ul>
            <li><b>Everything follows its orbit.</b> Once a fleet has burned, everybody can see where it goes. Until then nobody sees which ships you picked, or when they leave.</li>
            <li><b>Wait for the window.</b> The same trip costs three times as much on the wrong day. The yellow bars show the price.</li>
            <li><b>Landers take worlds.</b> One for every guard, and one more. Raiders keep them alive.</li>
            <li><b>Rocks come back.</b> A rock that misses stays in orbit, and somebody else can push it.</li>
            <li><b>Hold every world.</b> There’s no clock. Half an hour for two, longer for six.</li>
          </ul>
        </section>
        <section v-if="!view.solo && !view.tv" class="ticket">
          <img v-if="qr" :src="qr" width="480" height="480" alt="QR code to join this room">
          <p class="code">{{ pass?.code }}</p>
          <Button variant="line" icon="mdi:share-variant" @click="invite('What Goes Around', address)">{{ copied ? 'Copied' : 'Send the link' }}</Button>
        </section>
      </div>
    </div>

    <!-- The war -->
    <template v-else>
      <canvas ref="canvas" role="img" aria-label="The sun, its worlds and everything that flies between them" @pointerdown="down" @pointermove="drag" @pointerup="up" @pointercancel="up" @wheel.prevent="wheel" @contextmenu.prevent />

      <div v-if="mine && plays" class="purse">
        <span title="Metal"><Icon name="mdi:gold" /><em>Metal</em><b>{{ mine.metal }}</b><small>+{{ mine.income[0].toFixed(1) }}</small></span>
        <span title="Fuel"><Icon name="mdi:fuel" /><em>Fuel</em><b>{{ mine.fuel }}</b><small>+{{ mine.income[1].toFixed(1) }}</small></span>
        <button v-if="close" class="tool" @click="chart.whole()"><Icon name="mdi:orbit" /><span>Whole system</span></button>
        <button class="tool" :class="{ on: me?.hurry }" :aria-pressed="!!me?.hurry" @click="send({ hurry: !me?.hurry })"><Icon name="mdi:fast-forward" /><span>{{ fast ? 'Hurrying' : me?.hurry ? `${eager.filter(({ hurry }) => hurry).length} of ${eager.length}` : 'Hurry' }}</span></button>
        <button v-if="leading" class="tool" aria-label="Pause" @click="send({ pause: true })"><Icon name="mdi:pause" /></button>
      </div>

      <div class="talk" :class="{ tv }" :style="wide || tv ? undefined : { bottom: `${box.panel}px` }">
        <button v-for="(threat, i) in threats.slice(0, wide ? 3 : 1)" :key="`${threat.mark.fleet}/${threat.mark.rock}`" class="threat" @click="choose(threat.mark)">
          <i :style="{ background: ink(threat.who) }" />
          <span><CrewLine v-if="threat.crew" :crew="threat.crew" /><template v-else>A rock</template> {{ threat.crew ? 'come to' : 'hits' }} {{ worldName(threat.world) }}</span><b>{{ clock(threat.at - t) }}</b><small v-if="!wide && !i && threats.length > 1">+{{ threats.length - 1 }}</small>
        </button>
        <TransitionGroup name="line">
          <p v-for="line in lines" :key="line.n" :class="{ bad: line.bad }" :style="{ '--ink': line.ink }" role="status">{{ line.text }}</p>
        </TransitionGroup>
        <p v-if="hint || tip" class="tip" role="status"><Icon :name="hint ? 'mdi:target' : 'mdi:lightbulb-on-outline'" />{{ hint || tip }}</p>
      </div>

      <!-- On the TV -->
      <aside v-if="tv" class="board" :style="{ fontSize: `${unit * 17}px` }">
        <ol>
          <li v-for="row in standing" :key="row.id" :class="{ out: row.out !== undefined }">
            <i :style="{ background: ink(row.id) }" /><b>{{ row.name }}</b><span v-if="row.out !== undefined">out</span><span v-else>{{ row.worlds }} {{ row.worlds === 1 ? 'world' : 'worlds' }}, {{ row.ships }} {{ row.ships === 1 ? 'ship' : 'ships' }}</span>
          </li>
        </ol>
        <p v-if="fast">Everybody is in a hurry</p>
      </aside>

      <!-- In your hands -->
      <aside v-else-if="phase === 'play'" ref="panel" class="panel" :class="{ low: !wide }">
        <template v-if="throwing">
          <header><h2>Rock for {{ worldName(throwing.to) }}</h2></header>
          <p v-if="throwing.trip">It gets there in {{ clock(throwing.trip.arrive - t) }}, and hits with {{ throwing.trip.closing.toFixed(1) }} km/s. Everybody can see it coming.</p>
          <p v-else-if="throwing.never" class="dim">{{ worldName(throwing.to) }} stays out of reach for this slinger. Better engines throw further.</p>
          <p v-else class="dim">{{ worldName(throwing.to) }} is out of reach now. Try again in {{ clock(throwing.wait ?? 0) }}.</p>
          <div class="row"><Button icon="mdi:meteor" :disabled="!throwing.trip" @click="fling">Throw it</Button><Button variant="line" @click="stopPlan">Never mind</Button></div>
        </template>
        <template v-else-if="draft && mine">
          <header>
            <h2>{{ typeof draft.from === 'string' ? worldName(draft.from) : 'Fleet' }} to {{ draft.to.world ? worldName(draft.to.world) : draft.to.rock !== undefined ? 'the rock' : who(view.fleets.find(({ id }) => id === draft!.to.fleet)?.who) }}</h2>
          </header>
          <p v-if="draft.tow" class="dim">They let go of the rock on its way to {{ worldName(draft.to.world!) }}.</p>
          <p v-else-if="draft.aside" class="dim">They push it aside as soon as they have it. The sooner, the cheaper.</p>
          <PlanPanel :draft="draft" :deal="deal" :view="view" :mine="mine" :you="you" :t="t" :pool="typeof draft.from === 'string' ? poolOf(view, mine, you, draft.from) : undefined" :bases="bases" @change="change" @base="plot($event, draft.to)" @swing="past" @send="go" @cancel="stopPlan" />
        </template>
        <template v-else-if="aiming">
          <header><h2>{{ hint.split('?')[0] }}?</h2></header>
          <p class="dim">Tap it on the map.</p>
          <div class="chips">
            <button v-for="other in view.worlds.filter(({ key }) => allowed({ world: key }))" :key="other.key" @click="target({ world: other.key })"><i :style="{ background: ink(other.who) }" />{{ worldName(other.key) }}</button>
          </div>
          <Button variant="line" @click="stopPlan">Never mind</Button>
        </template>
        <template v-else-if="world">
          <header>
            <h2>{{ worldName(world.key) }}</h2>
            <p><i :style="{ background: ink(world.who) }" />{{ world.who === null ? 'Nobody’s' : world.who === you ? 'Yours' : person(world.who)?.name }}</p>
            <button :aria-label="close === world.key ? 'Whole system' : `Look closer at ${worldName(world.key)}`" @click="close === world.key ? chart.whole() : chart.look(world.key)"><Icon :name="close === world.key ? 'mdi:magnify-minus-outline' : 'mdi:magnify-plus-outline'" /></button>
            <button aria-label="Close" @click="choose(undefined)"><Icon name="mdi:close" /></button>
          </header>
          <WorldPanel v-if="plays" :world="world" :view="view" :mine="mine" :you="you" :t="t" :inks="INKS" :ships="ships" @send="order" @fly="aiming = { world: world.key }" @here="bring({ world: world.key })" @throw="aiming = { sling: world.key }" />
        </template>
        <template v-else-if="fleet">
          <header>
            <h2>{{ fleet.who === you ? 'Your fleet' : person(fleet.who)?.name }}</h2>
            <button aria-label="Close" @click="choose(undefined)"><Icon name="mdi:close" /></button>
          </header>
          <p class="big"><CrewLine :crew="fleet.crew" :ink="ink(fleet.who)" /></p>
          <template v-if="fleet.who === you">
            <p>{{ fleet.at && !secret?.next && !fleet.strike ? heading(fleet) : course(fleet.id) }}<template v-if="secret">, {{ secret.range.toFixed(2) }} km/s of fuel left</template>.</p>
            <p v-if="fleet.rock !== undefined" class="dim">They hold a rock.</p>
            <div class="row">
              <Button v-if="secret?.next || (fleet.strike && fleet.strike.burn > t)" variant="line" icon="mdi:close" @click="order({ cancel: fleet.id })">Call it off</Button>
              <Button v-if="fleet.rock !== undefined && view.rocks.find(({ id }) => id === fleet!.rock)?.hit" icon="mdi:arrow-decision" @click="order({ aside: fleet.id })">Push it aside</Button>
              <Button v-if="fleet.arc" :variant="fleet.rock === undefined ? 'solid' : 'line'" icon="mdi:sign-direction" @click="aiming = { fleet: fleet.id }">{{ fleet.rock !== undefined ? 'Throw it at a world' : 'Change course' }}</Button>
              <Button v-else-if="fleet.at && !secret?.next && !fleet.air && !fleet.strike" icon="mdi:rocket-launch" @click="aiming = { world: fleet.at }">Send ships</Button>
            </div>
          </template>
          <template v-else>
            <p>{{ heading(fleet) }}</p>
            <template v-if="foe(fleet.who) && plays">
              <template v-if="strike">
                <p class="dim">Your {{ strike.guns }} {{ strike.guns === 1 ? 'raider' : 'raiders' }} can dive and cut through them with {{ strike.closing.toFixed(1) }} km/s, just before they arrive. They shoot back, but less. Nobody sees it until your engines burn.</p>
                <Button icon="mdi:sword-cross" @click="order({ strike: fleet.id, world: fleet.near!.world })">Cross them</Button>
              </template>
              <p v-else-if="threats.some(({ mark }) => mark.fleet === fleet!.id)" class="dim">{{ poolOf(view, mine!, you, fleet.near!.world!)?.crew.raider ? `Your raiders over ${worldName(fleet.near!.world!)} have no way to cross them. The sooner you order it, the more often it works.` : `Raiders over ${worldName(fleet.near!.world!)} could cross them, but you have none there.` }}</p>
              <Button v-if="fleet.arc" variant="line" icon="mdi:rocket-launch" @click="bring({ fleet: fleet.id })">Meet them on the way</Button>
            </template>
          </template>
        </template>
        <template v-else-if="rock">
          <header>
            <h2>{{ rock.who === null ? 'An old rock' : rock.who === you ? 'Your rock' : `${person(rock.who)?.name}’s rock` }}</h2>
            <button aria-label="Close" @click="choose(undefined)"><Icon name="mdi:close" /></button>
          </header>
          <p>{{ rock.hit ? `It hits ${worldName(rock.hit.key)} in ${clock(rock.hit.t - t)}.` : 'It hits nothing for the next ten minutes. Somebody could change that.' }}</p>
          <template v-if="plays">
            <p class="dim">A tug can catch it, and then push it aside or throw it at somebody.</p>
            <Button icon="mdi:rocket-launch" :disabled="!bases.some(({ crew }) => crew.tug)" @click="bring({ rock: rock.id })">{{ bases.some(({ crew }) => crew.tug) ? 'Send a tug' : 'You have no tug waiting' }}</Button>
          </template>
        </template>
        <template v-else>
          <header v-if="wide"><h2>{{ plays ? 'Yours' : 'The war goes on' }}</h2></header>
          <div v-if="plays && !wide" class="chips">
            <button v-for="other in myWorlds" :key="other.key" @click="choose({ world: other.key })"><i :style="{ background: ink(you) }" />{{ worldName(other.key) }}</button>
          </div>
          <ul v-else-if="plays" class="fleets">
            <li v-for="other in myWorlds" :key="other.key"><button @click="choose({ world: other.key })"><b>{{ worldName(other.key) }}</b><span>{{ idle(other) }}</span></button></li>
          </ul>
          <ul v-if="flying.length" class="fleets">
            <li v-for="other in flying.slice(0, wide ? 7 : 2)" :key="other.id"><button @click="choose({ fleet: other.id })"><CrewLine :crew="other.crew" :ink="ink(you)" /><span>{{ course(other.id) }}</span></button></li>
          </ul>
          <ol v-if="wide || !plays" class="ranks">
            <li v-for="row in standing" :key="row.id" :class="{ out: row.out !== undefined }"><i :style="{ background: ink(row.id) }" /><span>{{ row.id === you ? 'You' : row.name }}</span><b>{{ row.out !== undefined ? 'out' : `${row.worlds} of ${view.worlds.length}` }}</b></li>
          </ol>
          <p v-if="me?.out !== undefined" class="dim">Your last world is gone. Stay and see who gets it.</p>
          <template v-if="me?.out !== undefined"><PlayHaul /><div v-if="stage" class="row"><NextUp /></div><RateGame /></template>
        </template>
      </aside>

      <PlayCard v-if="phase === 'final'" over :title="won ? winners.length > 1 ? 'You hold the system together' : 'You hold the system' : `${winners.map(({ name }) => name).join(' and ')} ${winners.length > 1 ? 'hold' : 'holds'} the system`">
        <p>{{ won ? 'What goes around is yours.' : 'What goes around, comes around.' }} It took {{ view.clock.t < 90 ? 'a minute' : `${Math.round(view.clock.t / 60)} minutes` }}.</p>
        <template #actions>
          <Button v-if="leading" icon="mdi:replay" @click="send({ again: true })">Play again</Button>
          <NextUp v-if="stage" />
          <Button v-if="!tv" variant="line" @click="emit('exit')">Leave</Button>
        </template>
      </PlayCard>
    </template>

    <PlayCard v-if="paused" title="Paused">
      <p>Even the sun waits.</p>
      <template v-if="leading" #actions><Button icon="mdi:play" @click="send({ pause: false })">Go on</Button></template>
    </PlayCard>
    <p v-if="lost" class="lost" role="status">Lost the connection. Finding your planet again…</p>
  </div>
</template>

<style scoped>
.orbit {
  position: relative;
  container-type: size;
  height: 100%;
  overflow: hidden;
  background: var(--color-stage);
  color: var(--color-stage-text);
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}
i {
  flex: none;
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: 50%;
}
.door {
  display: grid;
  place-items: center;
  height: 100%;
  padding: 16px;
}
.sheet {
  display: grid;
  gap: 14px;
  width: min(100%, 420px);
}
.door h2 {
  font-size: clamp(32px, 9cqw, 48px);
}
.problem {
  padding-left: 12px;
  border-left: 4px solid var(--color-match);
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.dim {
  color: var(--color-stage-dim);
}

/* ---- Before the war */
.lobby {
  display: grid;
  height: 100%;
  overflow-y: auto;
  padding: 20px clamp(16px, 3cqw, 56px) 28px;
}
.inner {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: 32px clamp(28px, 5cqw, 72px);
  width: min(100%, 1120px);
  margin: auto;
}
.inner section {
  display: grid;
  align-content: start;
  justify-items: start;
  gap: 16px;
}
.inner h2 {
  font-size: clamp(28px, 3cqw, 42px);
}
.inner h3 {
  font-size: 22px;
}
.how ul {
  display: grid;
  gap: 12px;
  line-height: 1.35;
  color: var(--color-stage-dim);
}
.how b {
  color: var(--color-stage-text);
}
.people {
  display: grid;
  gap: 4px;
  width: 100%;
}
.people li {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  overflow-wrap: anywhere;
}
.people b {
  flex: 1;
}
.away {
  opacity: 0.55;
}
.people button,
.count button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 4px;
  font-size: 22px;
}
.field {
  display: grid;
  gap: 6px;
  width: 100%;
}
.field > span {
  color: var(--color-stage-dim);
}
.count {
  display: flex;
  align-items: center;
  gap: 14px;
}
.count button {
  border: 2px solid var(--color-stage-line);
}
.count button:disabled {
  opacity: 0.4;
}
.count b {
  min-width: 1.2em;
  font: 400 26px/1 var(--font-display);
  text-align: center;
}
.picks {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.picks button {
  min-height: 44px;
  padding: 0 14px;
  border: 2px solid var(--color-stage-line);
  border-radius: 4px;
  font-weight: 700;
}
.picks [aria-pressed='true'],
.tool.on {
  border-color: var(--color-sulphur);
  color: var(--color-sulphur);
}
.ticket img {
  width: min(100%, 240px);
  height: auto;
  border-radius: 4px;
}
.ticket .code {
  font: 400 32px/1 var(--font-display);
  user-select: all;
}

/* ---- Over the map */
.purse {
  position: absolute;
  top: 10px;
  left: 10px;
  display: flex;
  align-items: center;
  gap: 6px 14px;
  font-variant-numeric: tabular-nums;
}
.purse > span {
  display: flex;
  align-items: center;
  gap: 5px;
}
.purse b {
  font-size: 20px;
}
.purse small {
  font: 600 15px/1 var(--font-label);
  color: var(--color-stage-dim);
}
.purse em {
  font-style: normal;
  color: var(--color-stage-dim);
}
.purse > span .iconify {
  color: var(--color-sulphur);
  font-size: 20px;
}
.tool {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 44px;
  height: 44px;
  padding: 0 10px;
  background: var(--color-stage-panel);
  border: 2px solid var(--color-stage-line);
  border-radius: 4px;
  font-weight: 700;
  font-size: 16px;
  white-space: nowrap;
}
.tool:hover {
  border-color: var(--color-sulphur);
}
.tool .iconify {
  font-size: 22px;
}
.talk {
  position: absolute;
  bottom: 12px;
  left: 12px;
  display: grid;
  justify-items: start;
  gap: 6px;
  width: min(440px, calc(100cqw - 380px));
  pointer-events: none;
}
.talk > * {
  max-width: 100%;
  padding: 6px 12px;
  background: var(--color-stage-panel);
  border-left: 4px solid var(--ink, var(--color-stage-line));
  border-radius: 4px;
  font-size: 17px;
  line-height: 1.3;
}
.talk .bad {
  color: #ff8d7e;
}
.talk .tip {
  display: flex;
  align-items: center;
  gap: 10px;
  border-color: var(--color-sulphur);
}
.tip .iconify {
  flex: none;
  font-size: 22px;
  color: var(--color-sulphur);
}
.threat {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  background: var(--color-match);
  border-color: var(--color-match);
  color: var(--color-paper);
  text-align: left;
  pointer-events: auto;
}
.threat i {
  border: 2px solid var(--color-paper);
}
.threat span {
  display: flex;
  align-items: center;
  gap: 0.5em;
}
.threat b {
  font-variant-numeric: tabular-nums;
}
.talk.tv {
  bottom: 2cqh;
  left: 2cqw;
  width: 46cqw;
}
.talk.tv > * {
  font-size: clamp(18px, 1.7cqw, 34px);
}
.line-enter-active,
.line-leave-active {
  transition: opacity 0.2s;
}
.line-enter-from,
.line-leave-to {
  opacity: 0;
}

.panel {
  position: absolute;
  inset: 0 0 0 auto;
  display: grid;
  align-content: start;
  gap: 14px;
  width: 340px;
  padding: 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--color-stage-panel);
  border-left: 1px solid var(--color-stage-line);
}
.panel > * {
  min-width: 0;
}
.panel > p {
  font-size: 17px;
  line-height: 1.35;
}
.panel.low {
  inset: auto 0 0;
  width: auto;
  max-height: 47cqh;
  gap: 12px;
  padding: 12px 14px max(12px, env(safe-area-inset-bottom));
  border: 0;
  border-top: 1px solid var(--color-stage-line);
}
.panel header {
  display: flex;
  align-items: center;
  gap: 4px 12px;
}
.panel h2 {
  font-size: 22px;
}
.panel header p {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-right: auto;
}
.panel header h2:only-of-type:not(:has(+ p)) {
  margin-right: auto;
}
.panel header button {
  display: grid;
  place-items: center;
  flex: none;
  width: 44px;
  height: 44px;
  margin: -8px -8px -8px 0;
  border-radius: 4px;
  font-size: 24px;
}
.panel header button:hover {
  color: var(--color-sulphur);
}
.big {
  font-size: 24px !important;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chips button {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 12px;
  border: 2px solid var(--color-stage-line);
  border-radius: 4px;
  font-weight: 700;
}
.chips button:hover,
.fleets button:hover {
  border-color: var(--color-sulphur);
}
.fleets {
  display: grid;
  gap: 4px;
}
.fleets button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-height: 44px;
  padding: 4px 10px;
  border: 2px solid var(--color-stage-line);
  border-radius: 4px;
  font-size: 16px;
  line-height: 1.15;
  text-align: right;
}
.ranks,
.board ol {
  display: grid;
  gap: 6px;
}
.ranks li {
  display: flex;
  align-items: center;
  gap: 10px;
}
.ranks span {
  flex: 1;
  overflow-wrap: anywhere;
}
.out {
  opacity: 0.5;
}
.board {
  position: absolute;
  top: 2cqh;
  right: 1.6cqw;
  display: grid;
  gap: 1em;
  width: 25cqw;
  padding: 0.9em 1em 1em;
  background: var(--color-stage-panel);
  border: 1px solid var(--color-stage-line);
  border-radius: 4px;
  line-height: 1.2;
}
.board li {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 0 0.6em;
}
.board i {
  width: 0.9em;
  height: 0.9em;
}
.board b {
  overflow-wrap: anywhere;
}
.board li span {
  grid-column: 2;
  color: var(--color-stage-dim);
}
.lost {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 4;
  padding: 10px 16px;
  background: var(--color-match);
  color: var(--color-paper);
  text-align: center;
}
@container (max-width: 719px) {
  .purse em {
    position: absolute;
    clip-path: inset(50%);
  }
  .purse {
    right: 10px;
    gap: 6px 10px;
  }
  .tool > span:not(.iconify) {
    display: none;
  }
  .purse .tool:first-of-type {
    margin-left: auto;
  }
  .purse b {
    font-size: 18px;
  }
  .talk {
    right: 10px;
    left: 10px;
    width: auto;
    margin-bottom: 8px;
  }
  .talk > * {
    font-size: 16px;
  }
}
</style>
