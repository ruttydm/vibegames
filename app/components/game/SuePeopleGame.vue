<script setup lang="ts">
import QRCode from 'qrcode'
import { other, type Mine, type Pulses, type SueView, type Who } from '~/games/suepeople/engine'
import FloorPlan from '~/games/suepeople/FloorPlan.vue'
import { canScrap, DOOR, DEEP, hasPlace, pieceFor, versionOf, type Spot } from '~/games/suepeople/floor'
import { BREATH, CELL, middle, push, RUN, TIME, WALK, type Pulse } from '~/games/suepeople/heist'
import { ICON } from '~/games/suepeople/icons'
import { CLEARS, costOf, FEATURE, FEATURES, HEIST, HOODS, LENGTHS, LEVELS, money, MONTH, NAMES_OF_MONTHS, OPENS, PATENT, PITCH_AT, priced, PRICES, quarterOf, ROBOTS, wants, WAGES, type Feature } from '~/games/suepeople/rules'
import SueCourt from '~/games/suepeople/SueCourt.vue'
import SuePitch from '~/games/suepeople/SuePitch.vue'
import { City, HOMES, LABELS } from '~/games/suepeople/view/city'
import { DEEP_TEAM } from '~/games/suepeople/view/inks'
import { Launch } from '~/games/suepeople/view/launch'
import { Night } from '~/games/suepeople/view/night'
import { Court, Meeting } from '~/games/suepeople/view/rooms'
import { Stage, type Shown } from '~/games/suepeople/view/stage'
import { because, CRIME, CUSTOMERS } from '~/games/suepeople/words'

const emit = defineEmits<{ score: [score: number | undefined]; exit: [] }>()
const route = useRoute()
const { playerName, known, initPlayer, setPlayerName } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { copied, invite } = useInvite()
const { active, ticket } = useNight()
const { mark } = usePlays()
const { view, mine, you, tv, leading, problem, lost, opening, now, seconds, left, code, create, join, resume, send, serverTime } = useTable<SueView, Mine>('/sue', 'suepeople', ({ phase, sides, result }, you) => {
  const side = sides.findIndex(({ id }) => id === you)
  if (phase === 'final' && result) return side < 0 ? {} : { won: result.winner === side }
}, undefined, moving)

const loud = computed(() => !!view.value && (tv.value || !view.value.tv))
const sound = (name: string) => void (loud.value && playSfx(name))
const asking = ref(false)
const name = ref('')
const qr = ref('')
const address = ref('')
function enter() {
  setPlayerName(name.value)
  if (code.value) join(code.value)
  else create()
}
function begin() {
  if (route.query.tv === '1' && !code.value) return create({ tv: true })
  if (route.query.play === '1') return create({ solo: true })
  if (active.value || known.value) return enter()
  asking.value = true
}
const pass = computed(() => view.value && ticket(view.value.code))
watch(() => pass.value?.path, async (path) => {
  if (!path) return
  address.value = location.origin + path
  qr.value = await QRCode.toDataURL(address.value, { width: 480, margin: 2 })
})

const phase = computed(() => view.value?.phase)
const paused = computed(() => view.value?.paused != null)
const who = computed<Who | undefined>(() => {
  const side = view.value?.sides.findIndex(({ id }) => id === you.value) ?? -1
  return side < 0 ? undefined : side as Who
})
const own = computed(() => who.value === undefined ? undefined : view.value!.sides[who.value]!)
const rival = computed(() => who.value === undefined ? undefined : view.value!.sides[other(who.value)]!)
const nameOf = (side: Who) => side === who.value ? 'You' : view.value!.sides[side]!.company
const playing = computed(() => phase.value === 'month' && !paused.value && !lost.value)

// ---- The clock of the city
const cityNow = () => {
  const table = view.value
  if (!table) return 0
  return table.frozen ?? Math.min(serverTime() - table.zero, table.month * MONTH)
}
/** Four times a second is enough for numbers. */
const city = computed(() => {
  void now.value
  return cityNow()
})
const toPay = computed(() => view.value ? Math.max(0, Math.ceil((view.value.month * MONTH - city.value) / 1000)) : 0)
const toPitch = computed(() => view.value && view.value.month % 2 === 0 ? Math.ceil(((view.value.month - 1) * MONTH + PITCH_AT - city.value) / 1000) : 0)
const quarter = computed(() => quarterOf(view.value?.month ?? 1))
const counts = computed(() => [0, 1].map(side => view.value!.folk.filter(({ at }) => at === side).length))
const sumsOf = (side: Who) => side === who.value ? mine.value?.money : view.value!.sides[side]!.money
const cashOf = (side: Who) => {
  const it = sumsOf(side)
  return it && it.cash + it.income * Math.max(0, city.value - it.since) / MONTH
}
const valueOf = (side: Who) => {
  const it = sumsOf(side)
  return it && it.worth + cashOf(side)!
}
const bank = computed(() => who.value === undefined ? 0 : cashOf(who.value) ?? 0)
const dear = (amount: number) => priced(amount, quarter.value)
const wages = computed(() => dear(WAGES.office + WAGES.room * (mine.value?.floor.rooms.reduce((sum, { version }) => sum + version, 0) ?? 0)))

// ---- Building
const plan = ref<InstanceType<typeof FloorPlan>>()
const why = ref<string>()
const picked = ref<Feature>()
const shifting = ref<Feature>()
const coarse = ref(false)
const cost = (feature: Feature) => costOf(view.value!.month, mine.value!.built, mine.value!.copies.includes(feature))
function stop(feature: Feature) {
  const { hand, built, floor } = mine.value!
  if (hand) return hand.feature === feature ? 'In hand' : 'Hand full'
  if (versionOf(floor, feature) === 2) return 'The best'
  if (built > 1) return 'Next month'
  if (!hasPlace(floor, feature)) return 'No room left'
  if (bank.value < cost(feature)) return money(cost(feature))
}
function build(feature: Feature) {
  if (!playing.value || stop(feature)) return
  send({ build: feature })
  sound('sue.pick')
}
function place(x: number, y: number, turns: number) {
  if (shifting.value) send({ move: shifting.value, x, y, turns })
  else send({ place: true, x, y, turns })
  shifting.value = undefined
  picked.value = undefined
  sound('sue.place')
}
function squash(cell: number) {
  if (mine.value!.cleared >= CLEARS) return void (why.value = 'Two bugs a month is the limit')
  send({ squash: cell })
  sound('sue.squash')
}
const handLeft = computed(() => mine.value?.hand ? Math.max(0, Math.ceil((mine.value.hand.until - city.value) / 1000)) : 0)
watch(() => mine.value?.hand?.feature, () => {
  shifting.value = undefined
  why.value = undefined
})
/** The little drawing of the room a feature needs */
const draw = (feature: Feature): readonly Spot[] => mine.value ? pieceFor(mine.value.floor, feature) : []

// ---- Dirty tricks
const menu = ref<'heist' | 'patent'>()
const heistStop = computed(() => {
  const { month } = view.value!, next = mine.value!.heistFrom
  if (month < OPENS.heist) return `Opens in ${NAMES_OF_MONTHS[OPENS.heist - 1]}`
  if (month < next) return `Lie low until ${NAMES_OF_MONTHS[(next - 1) % 12]}`
  if (!Object.keys(rival.value!.features).length) return 'They have nothing worth taking'
  if (toPitch.value > 0 && toPitch.value < 41) return 'After the big customer'
  if (toPay.value < 41) return 'Too late this month'
  if (bank.value < dear(HEIST.cost)) return `Costs ${money(dear(HEIST.cost))}`
  return ''
})
const robotStop = computed(() => {
  const { month } = view.value!, next = mine.value!.robotsFrom
  if (month < OPENS.robots) return `Opens in ${NAMES_OF_MONTHS[OPENS.robots - 1]}`
  if (month < next) return `Charging until ${NAMES_OF_MONTHS[(next - 1) % 12]}`
  if (!counts.value[other(who.value!)]) return 'They have no customers'
  if (toPitch.value > 0 && toPitch.value < 31) return 'After the big customer'
  if (toPay.value < 31) return 'Too late this month'
  if (bank.value < dear(ROBOTS.cost)) return `Costs ${money(dear(ROBOTS.cost))}`
  return ''
})
const ideas = computed(() => FEATURES.filter(feature => own.value?.features[feature] && !rival.value!.features[feature]))
const patentStop = computed(() => {
  if (view.value!.month < OPENS.patent) return `Opens in ${NAMES_OF_MONTHS[OPENS.patent - 1]}`
  if (own.value!.patent) return `You own ${FEATURE[own.value!.patent.feature].name} until ${NAMES_OF_MONTHS[(own.value!.patent.until - 1) % 12]}`
  if (!ideas.value.length) return 'You have nothing they don’t'
  if (bank.value < dear(PATENT.cost)) return `Costs ${money(dear(PATENT.cost))}`
  return ''
})
function trick(data: object, name: string) {
  send(data)
  menu.value = undefined
  sound(name)
}
const incoming = computed(() => view.value?.robots.find(({ by, state }) => by !== who.value && who.value !== undefined && state === 'coming'))
const searching = computed(() => mine.value?.tracks)
watch(() => view.value?.month, () => {
  menu.value = undefined
  picked.value = undefined
  shifting.value = undefined
})

// ---- What to think about now
const fresh = computed(() => ({ 2: 'New: a big customer. Guess what they want before your rival does.', 3: 'New: break-ins. Their best idea is on a whiteboard, and you have legs.', 4: 'New: robots and patents. And from now on, watch your own back door.' } as Record<number, string>)[view.value?.month ?? 0])
const tip = computed(() => {
  const own = mine.value, { month } = view.value!
  if (!own) return ''
  if (own.hand) return coarse.value ? 'Tap the floor, turn the room, and put it down. Rooms that touch get a door.' : 'Click the floor to put it down. R turns it. Rooms that touch get a door, and burglars use doors.'
  if (shifting.value) return 'Put the room in its new place.'
  if (searching.value) return 'Somebody was here last night. Shine your torch over the floor and click the footprint.'
  if (!own.built) return month === 1 ? 'Your first feature is free. Pick one: every feature is wanted in two neighbourhoods.' : 'This month you can build one thing. What do the people who aren’t yours want?'
  if (fresh.value && city.value < (month - 1) * MONTH + 20000) return fresh.value
  if (month === 1) return 'Watch who walks over, and why. You can change your price, and move your guards.'
  if (own.floor.bugs.length) return 'Click a bug to squash it. Burglars climb in through them.'
  return own.built < 2 ? 'A second thing this month costs double and brings two bugs.' : 'Nothing left to do? Skip to payday.'
})

// ---- The pictures
const canvas = ref<HTMLCanvasElement>()
const guarding = ref(false)
const scene = computed(() => {
  if (!view.value || phase.value === 'lobby') return undefined
  if (phase.value === 'pitch') return 'pitch'
  if (phase.value === 'court') return 'court'
  if (phase.value === 'final') return 'final'
  return mine.value?.visit ? 'heist' : mine.value?.guest && guarding.value ? 'guard' : 'city'
})
let stage: Stage | undefined, frame = 0, last = 0
const places: { city?: City; night?: Night; court?: Court; pitch?: Meeting; final?: Launch } = {}
const still = import.meta.client && matchMedia('(prefers-reduced-motion: reduce)').matches

const out = shallowRef<Pulse>()
const home = shallowRef<Pulse>()
function moving(pulse: unknown) {
  const now = pulse as Pulses
  out.value = now.out
  home.value = now.home
}
const self = { x: 0, y: 0, run: false, breath: BREATH, sent: 0, told: '', visit: -1 }
const breath = ref(BREATH)
const held = new Set<string>()
const finger = ref<{ id: number; x: number; y: number }>()
const running = ref(false)
/** Which way you want to go, as a direction on the floor */
function heading(x: number, y: number): [number, number] {
  const on = (...codes: string[]) => codes.some(code => held.has(code)) ? 1 : 0
  let dx = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), dy = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp')
  if (!dx && !dy && finger.value && stage && places.night) {
    const { left, top } = canvas.value!.getBoundingClientRect(), [gx, gz] = stage.ground(places.night.camera, finger.value.x - left, finger.value.y - top), [fx, fy] = places.night.place(gx, gz)
    dx = fx - x
    dy = fy - y
    if (Math.hypot(dx, dy) < 0.25) return [0, 0]
  }
  const far = Math.hypot(dx, dy)
  return far ? [dx / far, dy / far] : [0, 0]
}
/** You walk right away on your own screen; the server follows. */
function sneak(dt: number, time: number) {
  const visit = mine.value!.visit!, night = places.night!, pulse = out.value
  if (self.visit !== visit.start) {
    const start = visit.hole === undefined ? { x: middle(DOOR).x, y: DEEP * CELL - 0.7 } : middle(visit.hole)
    Object.assign(self, { ...start, visit: visit.start, breath: BREATH, run: false })
    out.value = undefined
  }
  const [dx, dy] = heading(self.x, self.y), go = cityNow() >= visit.start && !paused.value, fast = (held.has('ShiftLeft') || held.has('ShiftRight') || running.value) && self.breath > 0
  const moves = go && (dx || dy)
  self.run = !!moves && fast
  self.breath = self.run ? Math.max(0, self.breath - dt) : Math.min(BREATH, self.breath + dt * 0.5)
  if (self.breath === 0) running.value = false
  breath.value = self.breath
  if (moves) {
    const speed = (self.run ? RUN : WALK) * dt, [x, y] = push(night.office, self.x + dx * speed, self.y + dy * speed)
    self.x = x
    self.y = Math.min(DEEP * CELL + 0.6, y)
  }
  // The server didn't believe a step? Then it is right.
  if (pulse && Math.hypot(pulse.thief[0] - self.x, pulse.thief[1] - self.y) > 2.2) [self.x, self.y] = pulse.thief
  const told = `${self.x.toFixed(2)},${self.y.toFixed(2)},${self.run}`
  if (go && time - self.sent > 62 && told !== self.told) {
    self.sent = time
    self.told = told
    send({ at: [+self.x.toFixed(3), +self.y.toFixed(3)], run: self.run })
  }
  steps(self.run, !!moves, time)
  night.cast = { side: other(who.value!), thief: self, guards: pulse?.guards ?? [], copying: pulse?.copying ?? 0, prints: [], alarm: pulse?.alarm ?? false, owner: pulse?.owner ?? false }
}
let guardSent = 0, guardTold = '0,0', stepped = 0
function steps(run: boolean, moves: boolean, time: number) {
  if (!moves || time - stepped < (run ? 190 : 330)) return
  stepped = time
  sound(run ? 'sue.run' : 'sue.step')
}
function guard(time: number) {
  const pulse = home.value, night = places.night!
  if (!pulse) return
  const [x, y] = pulse.guards[0] ?? [0, 0], [dx, dy] = heading(x, y), told = `${dx.toFixed(1)},${dy.toFixed(1)}`
  if (told !== guardTold || ((dx || dy) && time - guardSent > 90)) {
    guardTold = told
    guardSent = time
    send({ guard: [+dx.toFixed(2), +dy.toFixed(2)] })
  }
  steps(true, !!(dx || dy), time)
  const [tx, ty] = pulse.thief
  chased.x += (tx - chased.x) * 0.35
  chased.y += (ty - chased.y) * 0.35
  night.cast = { side: who.value!, thief: chased, guards: pulse.guards, copying: pulse.copying, prints: [], alarm: true, owner: pulse.owner }
}
const chased = { x: 0, y: 0, run: true }
function catchThem() {
  guarding.value = true
  if (home.value) [chased.x, chased.y] = home.value.thief
  guardTold = ''
  send({ guard: [0, 0] })
}
watch(() => mine.value?.guest?.start, (now) => {
  if (now === undefined) {
    guarding.value = false
    home.value = undefined
  } else sound('sue.alarm')
})
watch([() => mine.value?.visit ?? (guarding.value ? mine.value?.guest : undefined), scene, canvas], ([visit, where]) => {
  if (!visit || !where || !canvas.value || who.value === undefined) return
  const night = places.night ??= new Night(still)
  night.build(visit, visit.known, where === 'heist' ? other(who.value) : who.value, visit.hole === undefined || where === 'guard')
}, { flush: 'post' })

const balloons = shallowRef<{ i: number; text: string; side: number; x: number; y: number }[]>([])
const signs = shallowRef<[number, number][]>([])
const homes = shallowRef<[number, number][]>([])
function render(time: number) {
  frame = requestAnimationFrame(render)
  const dt = Math.min(0.1, (time - last) / 1000), table = view.value, where = scene.value
  last = time
  if (!stage || !table || !where) return
  let shown: Shown | undefined
  if (where === 'heist' || where === 'guard') {
    if (!places.night?.office) return
    if (where === 'heist') sneak(dt, time)
    else guard(time)
    shown = places.night
  } else if (where === 'city') {
    const it = places.city
    if (!it) return
    it.time = cityNow()
    shown = it
  } else shown = places[where]
  if (!shown) return
  stage.draw(shown, paused.value ? 0 : dt, time)
  if (where !== 'city') return
  const { camera } = shown, spots = LABELS.map(([x, y, z]) => stage!.spot(camera, x, y, z))
  if (spots.some(([x, y], i) => Math.abs(x - (signs.value[i]?.[0] ?? -99)) + Math.abs(y - (signs.value[i]?.[1] ?? -99)) > 0.5)) {
    signs.value = spots
    homes.value = HOMES.map(([x, y, z]) => stage!.spot(camera, x, y, z))
  }
  const talk = places.city!.talking(cityNow())
  if (!talk.length && !balloons.value.length) return
  const said: typeof balloons.value = []
  for (const { i, why, at, x, z } of talk) {
    const [px, py] = stage.spot(camera, x, 1.25, z)
    // One at a time in the same spot, or nobody can read either of them.
    if (!said.some(other => Math.abs(other.x - px) < 170 && Math.abs(other.y - py) < 38)) said.push({ i, text: because(why!), side: at, x: px, y: py })
  }
  balloons.value = said
}
watch([view, canvas], ([table, el]) => {
  if (!el || !table || table.phase === 'lobby') {
    stage?.dispose()
    stage = undefined
    for (const name of Object.keys(places)) Reflect.deleteProperty(places, name)
    return
  }
  stage ??= new Stage(el, still)
  if (table.sides.length < 2) return
  const at = places.city ??= new City(still)
  at.set(table)
  if (table.pitch) {
    const it = places.pitch ??= new Meeting(still), { step, rounds, customer, winner } = table.pitch, now = rounds.at(-1)
    it.customer = customer
    it.say(CUSTOMERS[customer]!.name)
    it.signs = step === 'show' || step === 'signed' ? [now![0].right, now![1].right] : [0, 0]
    it.winner = step === 'signed' ? winner! : -1
  }
  if (table.court) {
    const it = places.court ??= new Court(still), { step, cases, at, sent } = table.court, trial = cases[at]
    it.say(trial ? `${table.sides[trial.by]!.company} against ${table.sides[1 - trial.by]!.company}` : `The case of the ${['first', 'second', 'third', 'last'][quarter.value - 1]} quarter`)
    it.folders = step === 'file' ? sent : [trial?.by === 0, trial?.by === 1]
    it.excited = step === 'answer' && trial ? trial.by : step === 'verdict' && trial ? (trial.outcome === 'empty' ? 1 - trial.by : trial.by) : -1
  }
  if (table.phase === 'final' && !places.final) {
    places.final = new Launch(still)
    places.final.set(table.sides, [0, 0])
    void reveal()
  } else if (table.phase !== 'final') places.final = undefined
}, { flush: 'post' })

// ---- Clicks and keys
function press(event: PointerEvent) {
  if (event.button || !['heist', 'guard'].includes(scene.value ?? '')) return
  canvas.value!.setPointerCapture(event.pointerId)
  finger.value = { id: event.pointerId, x: event.clientX, y: event.clientY }
}
function slide(event: PointerEvent) {
  if (finger.value?.id === event.pointerId) finger.value = { id: event.pointerId, x: event.clientX, y: event.clientY }
}
function release(event: PointerEvent) {
  if (finger.value?.id === event.pointerId) finger.value = undefined
}
const WALKING = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']
function keys(event: KeyboardEvent) {
  const { target, code } = event
  if (target instanceof HTMLInputElement || event.ctrlKey || event.metaKey || event.altKey) return
  const night = ['heist', 'guard'].includes(scene.value ?? ''), holding = playing.value && (mine.value?.hand || shifting.value)
  if (code === 'Escape' && (shifting.value || menu.value)) {
    shifting.value = undefined
    menu.value = undefined
  } else if (code === 'Escape' || code === 'KeyP') {
    if (!event.repeat && (leading.value || own.value) && ['month', 'pitch', 'court'].includes(phase.value ?? '')) send({ pause: !paused.value })
  } else if (night && WALKING.includes(code)) held.add(code)
  else if (holding && code === 'KeyR') plan.value?.turn()
  else if (holding && code.startsWith('Arrow')) plan.value?.nudge(Number(code === 'ArrowRight') - Number(code === 'ArrowLeft'), Number(code === 'ArrowDown') - Number(code === 'ArrowUp'))
  else if (holding && code === 'Enter' && !(target instanceof HTMLButtonElement)) plan.value?.put()
  else if (code === 'Space' && mine.value?.guest && !guarding.value) catchThem()
  else return
  event.preventDefault()
}
const lift = (event: KeyboardEvent) => void held.delete(event.code)
const letGo = () => {
  held.clear()
  finger.value = undefined
}
watch(scene, letGo)

// ---- What came of it
const told = ref<{ title: string; text: string }>()
let telling: ReturnType<typeof setTimeout> | undefined
function tell(title: string, text: string, long = 9000) {
  clearTimeout(telling)
  told.value = { title, text }
  telling = setTimeout(() => (told.value = undefined), long)
}
// On a phone the features are below the office: back up to where the room goes.
watch(() => mine.value?.hand?.feature ?? shifting.value, (held) => {
  if (held && coarse.value) void nextTick(() => document.querySelector('.office .tool')?.scrollIntoView({ block: 'end', behavior: still ? 'auto' : 'smooth' }))
})
watch(() => mine.value?.report?.n, (n) => {
  const report = mine.value?.report
  if (!n || !report) return
  const { ending, got, sold, prints } = report, names = got.map(feature => FEATURE[feature].name).join(' and '), trace = prints ? ` You left ${prints} ${prints > 1 ? 'footprints' : 'footprint'}.` : ' Nobody will ever know.'
  if (ending === 'caught') tell('Caught', 'They take it all back, and now they have proof. See you in court.')
  else if (ending === 'late') tell('The sun came up', 'The cleaners found you under a desk. Now they have proof.')
  else if (!got.length) tell('Out again, with nothing', `At least it was exciting.${trace}`)
  else tell(sold ? `You sold ${names}` : `You have ${names}`, `${sold ? `You already had it, so it went to a shady website for ${money(sold)}.` : 'Building it is free now. It only needs a place.'}${trace}`)
  sound(ending === 'out' ? got.length ? 'sue.loot' : 'sue.step' : 'sue.caught')
})
watch(() => mine.value?.evidence.length, (now = 0, before = 0) => {
  if (now > before && phase.value === 'month') {
    const { crime } = mine.value!.evidence.at(-1)!
    tell('You have proof', `${CRIME[crime]}. Keep it for court, at the end of the quarter.`)
    sound('sue.proof')
  }
})

// ---- The end of the year
const step = ref(0)
const rest = (ms: number) => new Promise(yes => setTimeout(yes, still ? 200 : ms))
async function reveal() {
  step.value = 0
  const { money: sums, winner } = view.value!.result!, most = Math.max(...sums.map(({ value }) => value), 1), it = places.final
  sound('sue.launch')
  await rest(2200)
  if (it !== places.final) return
  step.value = 1
  it!.goal = sums.map(({ worth }) => worth / most)
  await rest(4200)
  if (it !== places.final) return
  step.value = 2
  it!.goal = sums.map(({ value }) => value / most)
  sound('sue.cash')
  await rest(3400)
  if (it !== places.final) return
  step.value = 3
  sound(who.value !== undefined && winner !== who.value ? 'game.over' : 'victory')
}
const result = computed(() => view.value?.result)
const ended = computed(() => {
  const { winner, why } = result.value!, loser = other(winner)
  return why === 'sold' ? `${nameOf(loser)} sold the company.` : why === 'refused' ? `${nameOf(loser)} said no to the offer, and never came back from it.` : 'The year is over, and this is what both companies are worth.'
})
const awards = computed(() => {
  const { stats } = result.value!, all: { icon: string; text: string }[] = [], best = (pick: (score: typeof stats[0]) => number) => pick(stats[0]) === pick(stats[1]) ? undefined : (pick(stats[0]) > pick(stats[1]) ? 0 : 1) as Who
  const add = (icon: string, pick: (score: typeof stats[0]) => number, text: (n: number) => string) => {
    const side = best(pick)
    if (side !== undefined) all.push({ icon, text: `${view.value!.sides[side]!.company}: ${text(pick(stats[side]))}` })
  }
  add('mdi:domino-mask', ({ stolen }) => stolen, n => `${n} successful ${n > 1 ? 'burglaries' : 'burglary'}`)
  add('mdi:handcuffs', ({ caught }) => caught, n => `caught red-handed ${n > 1 ? `${n} times` : 'once'}`)
  add('mdi:drama-masks', ({ bluffs }) => bluffs, n => `won ${n} ${n > 1 ? 'cases' : 'case'} with an empty folder`)
  add('mdi:handshake', ({ signed }) => signed, n => `${n} big ${n > 1 ? 'customers' : 'customer'}`)
  return all
})
watch(() => view.value?.court?.step, (now) => {
  const court = view.value?.court
  if (!now || !court) return
  if (now === 'file' || now === 'verdict') {
    places.court?.bang()
    sound('sue.gavel')
  }
  if (now === 'answer') sound('sue.folder')
  const trial = court.cases[court.at]
  // They paid, and there was nothing in it.
  if (now === 'verdict' && trial?.by === who.value && trial?.outcome === 'settled' && mine.value?.lied) mark('bluff')
}, { flush: 'post' })
watch(() => view.value?.pitch?.step, now => now && sound(now === 'meet' ? 'sue.bell' : now === 'show' ? 'sue.reveal' : now === 'signed' ? 'sue.signed' : 'sue.pick'))
watch(() => who.value === undefined ? undefined : counts.value[who.value], (now, before) => {
  if (now === undefined || before === undefined || now === before || phase.value !== 'month') return
  sound(now > before ? 'sue.join' : 'sue.leave')
})
watch(() => view.value?.news.at(-1)?.n, () => view.value?.news.at(-1)?.kind === 'dirty' && sound('sue.news'))
watch(() => !!incoming.value, now => now && sound('sue.robots'))
watch(() => out.value?.alarm, now => now && sound('sue.alarm'))
watch(() => mine.value?.visit?.copied.length, now => now && sound('sue.copy'))
watch(() => loud.value && !paused.value && ['month', 'pitch', 'court'].includes(phase.value ?? ''), (on) => {
  if (on) void startSong('suepeople')
  else stopSong()
})
/** How far the clock of this step in court is */
const part = computed(() => {
  const trial = view.value?.court
  return trial?.step === 'verdict' ? 1 - Math.max(0, (left.value ?? 0)) / 13500 : 0
})

const COMPANIES_INK = (side: number) => ({ '--team': DEEP_TEAM[side as Who] })
const latest = computed(() => view.value?.news.slice(-1)[0])
onMounted(() => {
  initPlayer()
  name.value = playerName.value
  coarse.value = matchMedia('(pointer: coarse)').matches
  resume(code.value, begin)
  window.addEventListener('keydown', keys)
  window.addEventListener('keyup', lift)
  window.addEventListener('blur', letGo)
  frame = requestAnimationFrame(render)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  clearTimeout(telling)
  stage?.dispose()
  places.final = undefined
  window.removeEventListener('keydown', keys)
  window.removeEventListener('keyup', lift)
  window.removeEventListener('blur', letGo)
  stopSong()
  emit('score', undefined)
})
</script>

<template>
  <div class="game" data-on="paper">
    <!-- At the door -->
    <div v-if="!view" class="door">
      <form v-if="asking" class="sheet" @submit.prevent="enter">
        <h2>{{ code ? 'Take on your friend' : 'Invite a friend' }}</h2>
        <label for="guest">What’s your name?</label>
        <input id="guest" v-model="name" class="text-field" maxlength="20" required autocomplete="nickname">
        <Button type="submit" size="lg" icon="mdi:domain" :disabled="opening">{{ code ? `Join ${code}` : 'Open the room' }}</Button>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      </form>
      <div v-else class="sheet">
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
        <p v-else>Registering the company…</p>
        <Button v-if="problem" @click="begin">Try again</Button>
      </div>
    </div>

    <!-- Before the year -->
    <TvLobby v-else-if="phase === 'lobby' && tv" :code="view.code" :count="view.people.length" :people="view.people" tip="One company against another. Each of you plays on a laptop, and the city is up here. Alone, you play the computer.">
      <Button size="lg" icon="mdi:domain" :disabled="!view.people.length" @click="send({ start: true })">Start the year</Button>
    </TvLobby>
    <div v-else-if="phase === 'lobby'" class="lobby">
      <div class="inner">
        <section>
          <h2>{{ view.solo ? 'You against the computer' : `Room ${pass?.code}` }}</h2>
          <ul v-if="!view.solo" class="people">
            <li v-for="(person, i) in view.people" :key="person.id" :class="{ away: !person.online }" :style="COMPANIES_INK(i)">
              <span><b>{{ person.name }}</b>{{ person.id === you ? ' (you)' : '' }}</span><WornBy :id="person.id" />
              <button v-if="leading && person.id !== you" :aria-label="`Remove ${person.name}`" @click="send({ remove: person.id })"><Icon name="mdi:close" /></button>
            </li>
            <li v-if="view.people.length < 2" class="empty"><Icon name="mdi:account-clock" />Your rival goes here. Until then you play the computer.</li>
          </ul>
          <div v-if="leading" class="setting">
            <h3>How long</h3>
            <div class="choice" role="group" aria-label="How long">
              <button v-for="one in LENGTHS" :key="one.quarters" :aria-pressed="view.quarters === one.quarters" @click="send({ quarters: one.quarters })">{{ one.name }}<small>{{ one.about }}</small></button>
            </div>
          </div>
          <div v-if="leading && view.people.length < 2" class="setting">
            <h3>The computer is</h3>
            <div class="choice" role="group" aria-label="How good the computer is">
              <button v-for="(level, i) in LEVELS" :key="level.name" :aria-pressed="view.level === i" @click="send({ level: i })">{{ level.name }}</button>
            </div>
            <p>{{ LEVELS[view.level]!.about }}.</p>
          </div>
          <div v-else-if="leading" class="setting">
            <h3>A head start for</h3>
            <div class="choice" role="group" aria-label="Who gets a head start">
              <button v-for="(person, i) in view.people" :key="person.id" :aria-pressed="!!view.sides[i]?.help" @click="send({ help: i })">{{ person.name }}</button>
            </div>
            <p>The whole city likes them a little more.</p>
          </div>
          <Button v-if="leading" size="lg" icon="mdi:domain" @click="send({ start: true })">Start the year</Button>
          <p v-else>{{ view.tv ? 'The TV or the first one in starts the year.' : `${view.people[0]?.name ?? 'The first one in'} starts the year.` }}</p>
        </section>
        <section v-if="!view.solo && !view.tv" class="ticket">
          <img v-if="qr" :src="qr" width="480" height="480" alt="QR code to join this room">
          <p class="code">{{ pass?.code }}</p>
          <Button icon="mdi:share-variant" @click="invite('Move Fast, Sue People', address)">{{ copied ? 'Copied' : 'Send the link' }}</Button>
        </section>
        <section class="how">
          <h2>How to play</h2>
          <ol>
            <li><b>Build features people want.</b> Every feature is a room in your office. Customers walk to whoever suits them best.</li>
            <li><b>Your office is a real place.</b> Rooms that touch get a door, guards walk where you post them, and bugs are holes in the floor.</li>
            <li><b>Break in next door.</b> Sneak through the office they built, copy a whiteboard, and get out before a torch finds you.</li>
            <li><b>Talk your way into big contracts,</b> with things you may not have yet.</li>
            <li><b>Sue.</b> With proof, or with an empty folder and a straight face.</li>
          </ol>
          <p>The company that is worth the most at the end of the year wins. Each of you needs your own screen, and a laptop works best.</p>
        </section>
      </div>
    </div>

    <!-- The year -->
    <div v-else class="table" :class="[scene, { watching: who === undefined }]">
      <header v-if="scene !== 'final' && scene !== 'heist' && scene !== 'guard'" class="score">
        <div v-for="side in [0, 1] as const" :key="side" class="firm" :class="{ right: side }" :style="COMPANIES_INK(side)">
          <p class="who"><b>{{ view.sides[side]!.company }}</b><span>{{ side === who ? 'You' : view.sides[side]!.name }}</span><WornBy v-if="view.sides[side]!.id >= 0" :id="view.sides[side]!.id" /></p>
          <p v-if="valueOf(side) !== undefined" class="value" :title="`Six months of customers, the contracts, and the bank`"><b>{{ money(valueOf(side)!) }}</b><span>{{ money(sumsOf(side)!.income) }} a month</span></p>
          <p v-else class="value"><b>$ ? ? ?</b><span>Secret this month</span></p>
        </div>
        <div class="middle">
          <p class="month"><b>{{ NAMES_OF_MONTHS[view.month - 1] }}</b><span v-if="phase === 'month'">{{ city < 0 ? `Opens in ${Math.ceil(-city / 1000)}` : toPitch > 0 ? `Big customer in ${toPitch}` : `Payday in ${toPay}` }}</span><span v-else>{{ phase === 'pitch' ? 'The big customer' : 'Court' }}</span></p>
          <div class="tug" role="img" :aria-label="`${counts[0]} customers for ${view.sides[0]!.company}, ${counts[1]} for ${view.sides[1]!.company}`">
            <i :style="{ flexGrow: counts[0], background: DEEP_TEAM[0] }">{{ counts[0] || '' }}</i><i class="free" :style="{ flexGrow: 40 - counts[0]! - counts[1]! }" /><i :style="{ flexGrow: counts[1], background: DEEP_TEAM[1] }">{{ counts[1] || '' }}</i>
          </div>
        </div>
      </header>

      <div class="world">
        <canvas ref="canvas" :class="{ live: scene === 'heist' || scene === 'guard' }" role="img" :aria-label="scene === 'city' ? 'The city with its four neighbourhoods' : 'The office at night'" @pointerdown="press" @pointermove="slide" @pointerup="release" @pointercancel="release" />

        <template v-if="scene === 'city'">
          <div v-for="(hood, i) in HOODS" :key="hood.id" class="hood" :style="signs[i] && { transform: `translate(-50%, 0) translate(${signs[i]![0]}px, ${signs[i]![1]}px)` }">
            <b>{{ hood.name }}</b>
            <span v-for="feature in hood.wants" :key="feature" class="wish" :class="{ have: own?.features[feature] }" :style="{ '--ink': FEATURE[feature].ink, '--word': feature === 'ai' ? '#151a2e' : '#fff' }" :title="`${hood.name} wants ${FEATURE[feature].name}${own?.features[feature] ? ', and you have it' : ''}`"><Icon :name="ICON[feature]" /></span>
            <span v-if="hood.price > 1" class="cares" title="They look at the price"><Icon name="mdi:tag" /></span>
          </div>
          <p v-for="(spot, side) in homes" :key="side" class="hq" :style="{ transform: `translate(-50%, 0) translate(${spot[0]}px, ${spot[1]}px)`, ...COMPANIES_INK(side) }">{{ PRICES[view.sides[side]!.price]!.name }}</p>
          <p v-for="one in balloons" :key="one.i" class="balloon" :style="{ transform: `translate(-50%, -100%) translate(${one.x}px, ${one.y}px)`, '--team': one.side < 0 ? '#3a4262' : DEEP_TEAM[one.side as Who] }">{{ one.text }}</p>
          <p v-if="latest" :key="latest.n" class="news" :class="latest.kind" role="status"><b>News</b><span>{{ latest.text }}</span></p>
          <div v-if="mine?.guest && !guarding" class="urgent alarm" role="alert">
            <p><b>Somebody is in your office!</b></p>
            <Button icon="mdi:run-fast" @click="catchThem">{{ coarse ? 'Catch them' : 'Catch them (space)' }}</Button>
          </div>
          <div v-else-if="incoming && own" class="urgent" role="alert">
            <p><b>Robots on their way to {{ HOODS[incoming.hood]!.name }}</b> They look like customers, until your site falls over.</p>
            <Button icon="mdi:boxing-glove" :disabled="bank < dear(ROBOTS.bouncer)" @click="trick({ bouncer: true }, 'sue.cash')">Bouncer, {{ money(dear(ROBOTS.bouncer)) }}</Button>
          </div>
          <div v-else-if="told" class="urgent calm" role="status">
            <p><b>{{ told.title }}</b> {{ told.text }}</p>
            <button class="shut" aria-label="Close" @click="told = undefined"><Icon name="mdi:close" /></button>
          </div>
          <div v-if="city < 0" class="opening"><h2>{{ view.sides[0]!.company }}<span>against</span>{{ view.sides[1]!.company }}</h2></div>
        </template>

        <template v-else-if="scene === 'heist'">
          <div class="hud">
            <p class="time"><b>{{ Math.max(0, Math.ceil(TIME - (out?.t ?? 0))) }}</b> until the sun is up</p>
            <p class="loot"><template v-if="mine!.visit!.copied.length">In your bag: <b>{{ mine!.visit!.copied.map(feature => FEATURE[feature].name).join(', ') }}</b>. Get out!</template><template v-else-if="out?.copying">Copying…</template><template v-else>Stand at a whiteboard to copy it</template></p>
            <div class="meters">
              <span class="meter" role="img" :aria-label="`Breath: ${Math.round(breath / BREATH * 100)} percent`"><Icon name="mdi:run-fast" /><i><em :style="{ width: `${breath / BREATH * 100}%` }" /></i></span>
              <span class="meter eye" :class="{ hot: out?.alarm }" role="img" :aria-label="`Seen: ${Math.round((out?.seen ?? 0) * 100)} percent`"><Icon :name="out?.alarm ? 'mdi:bell-ring' : 'mdi:eye'" /><i><em :style="{ width: `${(out?.seen ?? 0) * 100}%` }" /></i></span>
            </div>
          </div>
          <p v-if="out?.alarm" class="shout">They saw you. Run!</p>
          <p class="hint">{{ coarse ? 'Hold your finger where you want to go' : 'W A S D or hold the mouse to walk. Shift to run: faster, louder, and it leaves footprints' }}</p>
          <button v-if="coarse" class="runner" :aria-pressed="running" @click="running = !running"><Icon name="mdi:run-fast" />Run</button>
        </template>
        <template v-else-if="scene === 'guard'">
          <div class="hud"><p class="loot"><b>You are the guard with the yellow hat.</b> Grab the burglar before they reach {{ mine!.guest!.hole === undefined ? 'the front door' : 'a way out' }}.</p></div>
          <p class="hint">{{ coarse ? 'Hold your finger where you want to go' : 'W A S D, or hold the mouse' }}</p>
        </template>

        <div v-else-if="scene === 'pitch'" class="desk"><SuePitch :view="view" :who="who" :seconds="seconds" @offer="(features, price) => { send({ offer: { features, price } }); sound('sue.stamp') }" @click="sound('sue.pick')" /></div>
        <div v-else-if="scene === 'court'" class="desk"><SueCourt :view="view" :mine="mine" :who="who" :seconds="seconds" :part="part" @sue="crime => { send({ sue: crime }); sound('sue.folder') }" @fight="yes => send({ fight: yes })" @buy="yes => send({ buy: yes })" @sell="yes => send({ sell: yes })" /></div>
        <div v-else-if="scene === 'final' && result" class="final">
          <div v-for="side in [0, 1] as const" :key="side" class="sum" :class="{ right: side }" :style="COMPANIES_INK(side)">
            <h3>{{ view.sides[side]!.company }}</h3>
            <p :class="{ on: step > 0 }"><span>Customers and contracts</span><b>{{ step > 0 ? money(result.money[side].worth) : '…' }}</b></p>
            <p :class="{ on: step > 1 }"><span>In the bank</span><b>{{ step > 1 ? money(result.money[side].cash) : '…' }}</b></p>
            <p class="total" :class="{ on: step > 1 }"><span>Worth</span><b>{{ step > 1 ? money(result.money[side].value) : '…' }}</b></p>
          </div>
          <div v-if="step > 2" class="veil">
            <div class="card">
              <h2>{{ nameOf(result.winner) }} {{ result.winner === who ? 'win' : 'wins' }} the year</h2>
              <p>{{ ended }}</p>
              <ul class="awards"><li v-for="award in awards" :key="award.icon"><Icon :name="award.icon" />{{ award.text }}</li></ul>
              <PlayHaul center />
              <div class="row">
                <Button v-if="leading || own" size="lg" icon="mdi:replay" @click="send({ again: true })">Another year</Button>
                <NightNext big />
                <Button v-if="leading" variant="line" @click="send({ lobby: true })">Settings</Button>
                <Button v-if="!tv" variant="line" @click="emit('exit')">Leave</Button>
              </div>
              <RateGame center />
            </div>
          </div>
        </div>
      </div>

      <template v-if="scene === 'city' && own && mine">
        <aside class="office">
          <div class="bank"><p><b>{{ money(bank) }}</b> in the bank</p><p>Wages on payday: {{ money(wages) }}</p></div>
          <FloorPlan ref="plan" :floor="mine.floor" :side="who!" :hand="mine.hand?.feature" :moving="shifting" :prints="searching?.prints" :picked="picked" :live="playing" @place="place" @pick="feature => { picked = feature; why = undefined }" @squash="squash" @post="(guard, end, cell) => send({ post: [guard, end, cell] })" @found="print => send({ print })" @why="reason => (why = reason)" />
          <div class="tool">
            <template v-if="mine.hand || shifting">
              <p><b v-if="mine.hand">{{ handLeft }}s</b> {{ why ?? (mine.hand ? `or your staff put ${FEATURE[mine.hand.feature].name} somewhere, with a bug` : 'Once a month') }}</p>
              <Button variant="line" icon="mdi:rotate-right" @click="plan?.turn()">Turn</Button>
              <Button v-if="coarse" icon="mdi:check" :disabled="!plan?.good" @click="plan?.put()">Put it here</Button>
              <Button v-if="shifting" variant="line" @click="shifting = undefined">Cancel</Button>
            </template>
            <p v-else-if="searching" class="torch"><b>{{ Math.max(0, Math.ceil((searching.until - city) / 1000)) }}s</b> to find a footprint, before your staff mop the floor</p>
            <template v-else-if="picked">
              <p><b>{{ FEATURE[picked].name }}</b> {{ FEATURE[picked].about }}</p>
              <Button variant="line" :disabled="mine.moved" @click="shifting = picked">{{ mine.moved ? 'Moved this month' : 'Move' }}</Button>
              <Button variant="line" :disabled="!canScrap(mine.floor, picked)" :title="canScrap(mine.floor, picked) ? undefined : 'You get to another room through here'" @click="send({ scrap: picked }); picked = undefined">{{ canScrap(mine.floor, picked) ? 'Scrap it' : 'Others need its door' }}</Button>
            </template>
            <p v-else>{{ why ?? tip }}</p>
          </div>
          <div class="prices" role="group" aria-label="Your price">
            <button v-for="(one, i) in PRICES" :key="one.name" :aria-pressed="own.price === i" :disabled="own.price !== i && (city < own.locked || !playing)" @click="own.price !== i && trick({ price: i }, 'sue.price')">{{ one.name }}<small>{{ own.price !== i && city < own.locked ? `in ${Math.ceil((own.locked - city) / 1000)}s` : ['Brings people in', 'The normal price', 'Pays more each'][i] }}</small></button>
          </div>
          <div v-if="menu === 'heist'" class="menu">
            <p><b>How do you get in?</b></p>
            <button @click="trick({ heist: 'front' }, 'sue.door')"><Icon name="mdi:door-open" /><span><b>Through the front door</b>And out again the same way</span></button>
            <button :disabled="!mine.holes" @click="trick({ heist: 'hole' }, 'sue.door')"><Icon name="mdi:bug" /><span><b>Through a bug</b>{{ mine.holes ? `They have ${mine.holes}. Out through the hole or the door` : 'They have none right now' }}</span></button>
            <button @click="trick({ heist: 'staff' }, 'sue.door')"><Icon name="mdi:account-tie-hat" /><span><b>Send somebody</b>Cheaper on the nerves, and worse at it</span></button>
            <Button variant="line" @click="menu = undefined">Rather not</Button>
          </div>
          <div v-else-if="menu === 'patent'" class="menu">
            <p><b>What did you invent first?</b> If they build it, they pay you {{ money(PATENT.fee) }} a month.</p>
            <button v-for="feature in ideas" :key="feature" @click="trick({ patent: feature }, 'sue.stamp')"><Icon :name="ICON[feature]" /><span><b>{{ FEATURE[feature].name }}</b>Yours for {{ PATENT.months }} months</span></button>
            <Button variant="line" @click="menu = undefined">Rather not</Button>
          </div>
          <div v-else class="tricks">
            <button :disabled="!!heistStop || !playing" @click="menu = 'heist'"><Icon name="mdi:domino-mask" /><b>Break in</b><small>{{ heistStop || money(dear(HEIST.cost)) }}</small></button>
            <button :disabled="!!robotStop || !playing" @click="trick({ robots: true }, 'sue.robots')"><Icon name="mdi:robot-angry" /><b>Send robots</b><small>{{ robotStop || money(dear(ROBOTS.cost)) }}</small></button>
            <button :disabled="!!patentStop || !playing" @click="menu = 'patent'"><Icon name="mdi:certificate" /><b>Patent</b><small>{{ patentStop || money(dear(PATENT.cost)) }}</small></button>
          </div>
          <ul v-if="own.contracts.length || mine.evidence.length || rival?.patent" class="papers">
            <li v-for="contract in own.contracts" :key="contract.customer"><Icon name="mdi:handshake" /><span>{{ contract.customer }}, {{ contract.left }} more {{ contract.left > 1 ? 'months' : 'month' }}<b v-if="contract.promised.length">. Build {{ contract.promised.map(feature => FEATURE[feature].name).join(' and ') }} before {{ NAMES_OF_MONTHS[contract.due % 12] }}</b></span></li>
            <li v-for="(one, i) in mine.evidence" :key="i"><Icon name="mdi:folder-lock" /><span>Proof: {{ CRIME[one.crime].toLowerCase() }}, {{ NAMES_OF_MONTHS[one.month - 1] }}</span></li>
            <li v-if="rival?.patent"><Icon name="mdi:certificate" /><span>They own {{ FEATURE[rival.patent.feature].name }} until {{ NAMES_OF_MONTHS[(rival.patent.until - 1) % 12] }}</span></li>
          </ul>
        </aside>

        <section class="deck" aria-label="Features">
          <div class="cards">
            <button v-for="feature in FEATURES" :key="feature" class="feature" :class="{ held: mine.hand?.feature === feature, yours: own.features[feature] }" :disabled="!!stop(feature) || !playing" :style="{ '--ink': FEATURE[feature].ink, '--word': feature === 'ai' ? '#151a2e' : '#fff' }" @click="build(feature)">
              <span class="head"><Icon :name="ICON[feature]" /><b>{{ FEATURE[feature].name }}</b></span>
              <span class="for"><span v-for="hood in HOODS.filter((_, i) => wants(i, feature))" :key="hood.id">{{ hood.name }}</span>
                <svg viewBox="0 0 4 3" preserveAspectRatio="xMaxYMin" aria-hidden="true"><rect v-for="([x, y], i) in draw(feature)" :key="i" :x="x" :y="y" width=".9" height=".9" /></svg></span>
              <span class="have"><i v-for="side in [0, 1] as const" :key="side" :style="{ background: view.sides[side]!.features[feature] ? DEEP_TEAM[side] : undefined }" :title="`${nameOf(side)}: ${view.sides[side]!.features[feature] ? `version ${view.sides[side]!.features[feature]}` : 'not yet'}`">{{ view.sides[side]!.features[feature] ?? '–' }}</i>
                <strong><Icon v-if="mine.copies.includes(feature) && !stop(feature)" name="mdi:domino-mask" title="You copied it" /> {{ stop(feature) ?? `${own.features[feature] ? 'v2 ' : ''}${cost(feature) ? money(cost(feature)) : 'Free'}` }}</strong></span>
            </button>
          </div>
          <Button class="skip" :variant="own.ready ? 'solid' : 'line'" :disabled="!playing || !!mine.hand || city < 0" @click="send({ ready: true })">{{ own.ready ? 'Waiting for them' : rival?.ready ? 'They are ready. Skip?' : toPitch > 0 ? 'Skip to the customer' : 'Skip to payday' }}</Button>
        </section>
      </template>
      <button v-if="(leading || own) && phase !== 'final'" class="stop" aria-label="Pause" @click="send({ pause: true })"><Icon name="mdi:pause" /></button>
    </div>

    <PlayCard v-if="paused" title="Paused">
      <p>{{ leading || own ? 'The whole city holds its breath.' : 'One of the players paused the game.' }}</p>
      <template v-if="leading || own" #actions><Button icon="mdi:play" @click="send({ pause: false })">Go on</Button></template>
    </PlayCard>
    <p v-if="lost" class="lost" role="status">Lost the connection. Finding your seat again…</p>
  </div>
</template>

<style scoped>
.game {
  position: relative;
  container-type: size;
  height: 100%;
  color: var(--color-paper);
  background: #14306f;
  --ground: #14306f;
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
  padding: 12px 16px;
  color: var(--color-ink);
  background: var(--color-sulphur);
}
.away {
  opacity: 0.55;
}

/* ---- Before the year */
.lobby {
  display: grid;
  height: 100%;
  overflow-y: auto;
  padding: clamp(16px, 3cqw, 56px);
}
.inner {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: 32px clamp(24px, 4cqw, 64px);
  width: min(100%, 1220px);
  margin: auto;
}
.inner section {
  display: grid;
  align-content: start;
  justify-items: start;
  gap: 18px;
}
.inner h2 {
  font-size: clamp(28px, 3cqw, 44px);
}
.inner h3 {
  font-size: 20px;
}
.setting {
  display: grid;
  gap: 8px;
  width: 100%;
}
.choice {
  display: flex;
  gap: 8px;
  width: 100%;
}
.choice button {
  flex: 1;
  display: grid;
  align-content: center;
  min-height: 48px;
  padding: 6px 8px;
  font-weight: 700;
  line-height: 1.15;
  overflow-wrap: anywhere;
  border: 2px solid var(--color-paper);
  border-radius: 4px;
}
.choice small {
  font: 600 15px/1.2 var(--font-label);
}
.choice [aria-pressed='true'] {
  color: var(--color-ink);
  background: var(--color-sulphur);
  border-color: var(--color-sulphur);
}
.people {
  display: grid;
  gap: 8px;
  width: 100%;
}
.people li {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 52px;
  padding-inline: 14px;
  color: #fff;
  background: var(--team);
  border-radius: 4px;
  overflow-wrap: anywhere;
}
.people .empty {
  background: none;
  border: 2px dashed;
  line-height: 1.25;
}
.people .empty .iconify {
  flex: none;
  width: 28px;
  height: 28px;
}
.people button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-left: auto;
}
.how ol {
  display: grid;
  gap: 12px;
  line-height: 1.35;
}
.how b {
  font: 400 1.08em/1.3 var(--font-display);
}
.inner .ticket {
  align-self: start;
  justify-items: center;
  gap: 10px;
  padding: 16px;
  color: var(--color-ink);
  background: var(--color-paper);
  border-radius: 4px;
  --on: var(--color-ink);
  --off: var(--color-paper);
}
.ticket img {
  width: min(100%, 220px);
  height: auto;
}
.code {
  font: 400 clamp(28px, 3cqw, 40px)/1 var(--font-display);
  white-space: nowrap;
  user-select: all;
}

/* ---- The year */
.table {
  position: relative;
  display: grid;
  grid-template: 'score score' auto 'world office' minmax(0, 1fr) 'deck office' auto / minmax(0, 1fr) clamp(350px, 32cqw, 480px);
  height: 100%;
  background: var(--color-stage);
  user-select: none;
  -webkit-user-select: none;
}
.watching,
.pitch,
.court {
  grid-template: 'score' auto 'world' minmax(0, 1fr) / minmax(0, 1fr);
}
.heist,
.guard,
.final {
  grid-template: 'world' minmax(0, 1fr) / minmax(0, 1fr);
}
.score {
  grid-area: score;
  display: grid;
  grid-template: 'left middle right' / minmax(0, 1fr) minmax(200px, 1.1fr) minmax(0, 1fr);
}
.firm {
  grid-area: left;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 16px;
  color: #fff;
  background: var(--team);
}
.firm.right {
  grid-area: right;
  flex-direction: row-reverse;
  padding-right: 64px;
}
.firm p {
  display: grid;
  min-width: 0;
  line-height: 1.15;
}
.firm .who {
  grid-template-columns: minmax(0, auto) auto;
  column-gap: 8px;
}
.who b,
.value b {
  font: 400 clamp(18px, 1.8cqw, 26px)/1.1 var(--font-display);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.who b {
  grid-column: 1 / -1;
}
.value {
  text-align: right;
}
.right .value {
  text-align: left;
}
.firm span {
  font: 600 16px/1.2 var(--font-label);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.middle {
  grid-area: middle;
  display: grid;
  align-content: center;
  gap: 5px;
  padding: 6px 14px;
}
.month {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 12px;
  white-space: nowrap;
}
.month b {
  font: 400 clamp(18px, 1.7cqw, 24px)/1.1 var(--font-display);
}
.month span {
  font: 700 17px/1 var(--font-label);
  color: var(--color-sulphur);
  font-variant-numeric: tabular-nums;
}
.tug {
  display: flex;
  height: 20px;
  background: var(--color-stage-line);
  border-radius: 4px;
  overflow: hidden;
}
.tug i {
  flex: 0 1 0;
  display: grid;
  place-items: center;
  min-width: 0;
  color: #fff;
  font: 700 16px/1 var(--font-label);
  transition: flex-grow 0.5s;
}
.stop {
  position: absolute;
  top: 6px;
  right: 8px;
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  color: #fff;
  border-radius: 4px;
}
.stop .iconify {
  width: 28px;
  height: 28px;
}
.stop:hover {
  background: #00000040;
}
.world {
  grid-area: world;
  position: relative;
  min-height: 0;
  overflow: hidden;
  background: #1157c8;
}
canvas {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}
.live {
  cursor: crosshair;
  touch-action: none;
}
.hood,
.hq,
.balloon {
  position: absolute;
  top: 0;
  left: 0;
  white-space: nowrap;
  pointer-events: none;
}
.hood {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 3px 4px 3px 10px;
  color: var(--color-ink);
  background: var(--color-paper);
  border-radius: 4px;
  pointer-events: auto;
}
.hood b {
  margin-right: 4px;
  font: 400 clamp(14px, 1.25cqw, 17px)/1 var(--font-display);
}
.wish,
.cares {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  color: var(--ink);
  border: 2px solid var(--ink);
  border-radius: 4px;
}
.wish.have {
  color: var(--word);
  background: var(--ink);
}
.wish .iconify {
  width: 17px;
  height: 17px;
}
.cares {
  width: 22px;
  border: 0;
}
.hq {
  padding: 3px 10px;
  color: #fff;
  font: 700 16px/1.2 var(--font-label);
  background: var(--team);
  border-radius: 4px;
}
.balloon {
  padding: 5px 10px;
  color: #fff;
  font: 700 17px/1.1 var(--font-body);
  background: var(--team);
  border: 2px solid #fff;
  border-radius: 4px;
}
.news {
  position: absolute;
  inset: 10px 10px auto;
  display: flex;
  width: fit-content;
  max-width: calc(100% - 20px);
  margin-inline: auto;
  color: var(--color-ink);
  background: var(--color-paper);
  border-radius: 4px;
  line-height: 1.3;
  overflow: hidden;
  animation: drop 0.3s;
}
.news b {
  display: grid;
  place-items: center;
  padding: 0 10px;
  color: #fff;
  font: 700 16px/1 var(--font-label);
  background: var(--color-ink);
}
.news span {
  padding: 6px 14px;
}
.news.dirty b {
  background: var(--color-match);
}
@keyframes drop {
  from {
    transform: translateY(-120%);
  }
}
.urgent {
  position: absolute;
  inset: auto 12px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: fit-content;
  max-width: 640px;
  margin-inline: auto;
  padding: 12px 14px 12px 18px;
  color: #fff;
  background: var(--color-match);
  border-radius: 4px;
  line-height: 1.3;
  animation: rise 0.25s;
}
@keyframes rise {
  from {
    transform: translateY(120%);
  }
}
.urgent b {
  display: block;
  font: 400 20px/1.2 var(--font-display);
}
.urgent.calm {
  color: var(--color-ink);
  background: var(--color-sulphur);
}
.shut {
  display: grid;
  place-items: center;
  flex: none;
  width: 44px;
  height: 44px;
}
.opening {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  text-align: center;
  pointer-events: none;
}
.opening h2 {
  display: grid;
  padding: 20px 36px;
  font-size: clamp(32px, 5cqw, 72px);
  line-height: 1.05;
  color: var(--color-ink);
  background: var(--color-paper);
  border-radius: 4px;
}
.opening span {
  font: 700 24px/1.6 var(--font-label);
}

/* ---- Your office */
.office {
  grid-area: office;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  padding: 12px 14px;
  overflow-y: auto;
  color: var(--color-ink);
  background: var(--color-paper);
  --on: var(--color-ink);
  --off: var(--color-paper);
}
.office > * {
  flex: none;
}
/* On a low screen the plan gives way, so the buttons stay in sight. */
.office .plan {
  flex: 0 1 auto;
  min-height: 200px;
}
.bank {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font: 600 16px/1 var(--font-label);
}
.bank b {
  font: 400 26px/1 var(--font-display);
}
.tool {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 48px;
}
.tool p {
  flex: 1;
  font-size: 16px;
  line-height: 1.25;
}
.prices {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.prices button,
.tricks button {
  display: grid;
  align-content: start;
  justify-items: center;
  padding: 7px 6px;
  text-align: center;
  font-weight: 700;
  line-height: 1.15;
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.office small {
  font: 600 15px/1.15 var(--font-label);
}
.prices [aria-pressed='true'] {
  background: var(--color-sulphur);
}
.prices :disabled,
.tricks :disabled {
  border-color: #151a2e59;
}
.prices :disabled,
.tricks :disabled b,
.tricks :disabled .iconify {
  opacity: 0.55;
}
.tricks {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.tricks button:not(:disabled):hover,
.prices button:not(:disabled, [aria-pressed='true']):hover {
  background: #e9e2cd;
}
.tricks button:not(:disabled) {
  color: var(--color-paper);
  background: var(--color-ink);
}
.tricks button:not(:disabled):hover {
  background: var(--color-match);
  border-color: var(--color-match);
}
.tricks .iconify {
  width: 26px;
  height: 26px;
}
.menu {
  display: grid;
  gap: 6px;
  font-size: 16px;
  line-height: 1.25;
}
.menu > button:not(.btn) {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 52px;
  padding: 6px 12px;
  text-align: left;
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.menu > button:not(.btn):hover:not(:disabled) {
  background: var(--color-sulphur);
}
.menu :disabled {
  opacity: 0.5;
}
.menu button .iconify {
  flex: none;
  width: 26px;
  height: 26px;
}
.menu span b {
  display: block;
}
.papers {
  display: grid;
  gap: 4px;
  font-size: 16px;
  line-height: 1.25;
}
.papers li {
  display: flex;
  gap: 8px;
}
.papers .iconify {
  flex: none;
  width: 20px;
  height: 20px;
}

/* ---- Features */
.deck .skip {
  width: 128px;
  align-self: stretch;
}
.deck {
  grid-area: deck;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: var(--color-stage-panel);
}
.cards {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
}
.feature {
  display: grid;
  align-content: space-between;
  gap: 4px;
  min-height: 104px;
  padding: 8px 10px;
  color: var(--word);
  text-align: left;
  line-height: 1.15;
  background: var(--ink);
  border: 3px solid var(--ink);
  border-radius: 4px;
  transition: transform 0.12s;
}
.feature:hover:not(:disabled) {
  transform: translateY(-4px);
  border-color: #fff;
}
.feature:disabled:not(.held) {
  color: var(--color-stage-text);
  background: var(--color-stage);
}
.held {
  border-color: #fff;
}
.head {
  display: flex;
  align-items: center;
  gap: 6px;
}
.head .iconify {
  flex: none;
  width: 20px;
  height: 20px;
}
.head b {
  font: 400 18px/1 var(--font-display);
}
.for {
  position: relative;
  display: grid;
  font: 600 15px/1.15 var(--font-label);
}
.for svg {
  position: absolute;
  inset: 2px 0 auto auto;
  width: 40px;
  height: 30px;
  fill: currentColor;
}
.have {
  display: flex;
  white-space: nowrap;
  align-items: center;
  gap: 4px;
  font: 700 15px/1.1 var(--font-label);
}
.have i {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  color: #fff;
  background: #00000073;
  border-radius: 4px;
}
.have strong {
  margin-left: auto;
}

/* ---- At night */
.hud {
  position: absolute;
  inset: 0 64px auto 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 32px;
  padding: 14px 20px;
  pointer-events: none;
}
.time b {
  font: 400 34px/1 var(--font-display);
}
.loot {
  flex: 1;
  font-size: 18px;
}
.meters {
  display: flex;
  gap: 20px;
}
.meter {
  display: flex;
  align-items: center;
  gap: 8px;
}
.meter .iconify {
  width: 28px;
  height: 28px;
}
.meter i {
  width: 110px;
  height: 14px;
  background: var(--color-stage-line);
  border-radius: 4px;
  overflow: hidden;
}
.meter em {
  display: block;
  height: 100%;
  background: #7fb8ff;
}
.eye em {
  background: var(--color-sulphur);
}
.hot {
  color: #ff6a4a;
}
.hot em {
  background: #ff3b1f;
}
.shout {
  position: absolute;
  inset: 76px 0 auto;
  width: fit-content;
  margin-inline: auto;
  padding: 8px 20px;
  font: 400 clamp(22px, 3cqw, 34px)/1.2 var(--font-display);
  background: var(--color-match);
  border-radius: 4px;
  pointer-events: none;
}
.hint {
  position: absolute;
  inset: auto 16px 10px;
  width: fit-content;
  margin-inline: auto;
  padding: 4px 14px;
  text-align: center;
  background: var(--color-ink);
  border-radius: 4px;
  pointer-events: none;
}
.runner {
  position: absolute;
  right: 16px;
  bottom: 52px;
  display: grid;
  place-items: center;
  width: 84px;
  height: 84px;
  font-weight: 700;
  color: var(--color-ink);
  background: var(--color-paper);
  border-radius: 4px;
}
.runner[aria-pressed='true'] {
  background: var(--color-sulphur);
}

/* ---- The customer and the court */
.desk {
  position: absolute;
  inset: 12px;
  display: grid;
  align-items: end;
  justify-items: center;
  pointer-events: none;
}
.desk > * {
  pointer-events: auto;
}

/* ---- The end */
.final .sum {
  position: absolute;
  bottom: 24px;
  left: clamp(12px, 1.6cqw, 64px);
  display: grid;
  gap: 6px;
  width: min(44%, 296px);
  padding: 16px 20px;
  color: #fff;
  background: var(--team);
  border-radius: 4px;
}
.final .right {
  right: clamp(12px, 1.6cqw, 64px);
  left: auto;
}
.sum h3 {
  font-size: clamp(20px, 2.4cqw, 32px);
}
.sum p {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 2px 12px;
  opacity: 0.6;
}
.sum .on {
  opacity: 1;
}
.sum .total b {
  font: 400 clamp(22px, 2.6cqw, 34px)/1 var(--font-display);
}
.veil {
  position: absolute;
  inset: 0;
  display: grid;
  align-items: start;
  justify-items: center;
  padding: 16px;
  overflow-y: auto;
}
.card {
  display: grid;
  justify-items: center;
  gap: 12px;
  width: min(100%, 620px);
  padding: 22px 24px;
  text-align: center;
  color: var(--color-ink);
  background: var(--color-paper);
  border-radius: 4px;
  --on: var(--color-ink);
  --off: var(--color-paper);
}
.card h2 {
  font-size: clamp(26px, 3.4cqw, 42px);
}
.awards {
  display: grid;
  gap: 4px;
}
.awards li {
  display: flex;
  align-items: center;
  gap: 8px;
}
.row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
}
.lost {
  position: absolute;
  inset: auto 0 0;
  padding: 10px 16px;
  text-align: center;
  color: var(--color-ink);
  background: var(--color-sulphur);
}

@container (max-width: 1340px) {
  .hood {
    gap: 3px;
    padding-left: 7px;
  }
  .hood b {
    margin-right: 2px;
  }
  .wish {
    width: 22px;
    height: 22px;
  }
  .wish .iconify {
    width: 14px;
    height: 14px;
  }
  .cares {
    width: 18px;
  }
  .for svg {
    width: 30px;
    height: 23px;
  }
}
@container (max-width: 1180px) {
  .feature {
    padding: 6px 7px;
  }
  .for svg {
    display: none;
  }
}
/* A phone or a small tablet: the city stays on top, the rest scrolls under it. */
@container (max-width: 860px) {
  .table.city {
    grid-template: 'score' auto 'world' 40cqh 'office' max-content 'deck' max-content / minmax(0, 1fr);
    align-content: start;
    overflow-y: auto;
  }
  .table.city.watching {
    grid-template: 'score' auto 'world' minmax(0, 1fr) / minmax(0, 1fr);
  }
  .city .world {
    position: sticky;
    top: 0;
    z-index: 1;
  }
  .office {
    overflow: visible;
  }
  .office .plan {
    flex: none;
  }
  .score {
    grid-template: 'left right' 'middle middle' / 1fr 1fr;
  }
  .firm {
    padding: 6px 10px;
  }
  .firm.right {
    padding-right: 10px;
  }
  .firm .who span {
    display: none;
  }
  .firm,
  .firm.right {
    flex-wrap: wrap;
    align-content: center;
    gap: 0 10px;
    min-height: 72px;
  }
  .middle {
    padding-right: 60px;
  }
  .tool {
    flex-wrap: wrap;
  }
  .tool p {
    flex: 1 1 100%;
  }
  .stop {
    top: 77px;
  }
  .heist .stop,
  .guard .stop {
    top: 6px;
  }
  .hood {
    flex-wrap: wrap;
    justify-content: center;
    width: 82px;
    padding: 3px;
    gap: 3px;
  }
  .hood b {
    flex-basis: 100%;
    margin: 0;
    text-align: center;
  }
  .cares {
    display: none;
  }
  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .news {
    font-size: 16px;
  }
  .deck {
    grid-template-columns: minmax(0, 1fr);
  }
  .deck .skip {
    width: auto;
  }
  .for svg {
    display: block;
  }
}
@media (prefers-reduced-motion: reduce) {
  .feature:hover:not(:disabled) {
    transform: none;
  }
}
</style>
