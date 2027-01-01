<script setup lang="ts">
import type { Card } from './MudCards.vue'
import { rollCall, type RoundStart } from '~/games/battle'
import { COLOURS, portrait } from '~/games/mudcrowns/art'
import { BUILD, CANCEL, FENCE, Feud, GATHER, gap, HOME, JOB, MARCH, MEET, REST, sides, TARGET, TRAIN, type Building, type News, type Order } from '~/games/mudcrowns/engine'
import { MAPS } from '~/games/mudcrowns/land'
import { place } from '~/games/mudcrowns/lords'
import { BAND, LORDS, LORDS_MOST, type Setup } from '~/games/mudcrowns/room'
import { AGE, AGES, ARMOUR, BARRACKS, BLADES, BUILDINGS, FARM, FOOD, GOODS, HALL, HOUSE, LESSONS, RATE, STORE, TOOLS, TOWER, UNITS, VILLAGER, WALL, type Cost } from '~/games/mudcrowns/rules'
import { mapPicture, MudView, type Ghost, type Picked } from '~/games/mudcrowns/view'

const emit = defineEmits<{ exit: [] }>()
const { playerName, initPlayer } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { roomy } = useBigScreen()

const GOOD_ICONS = ['mdi:food-drumstick', 'mdi:pine-tree', 'mdi:gold', 'mdi:terrain']
const LESSON_ICONS: Record<number, string> = { [AGE]: 'mdi:crown', [BLADES]: 'mdi:sword', [ARMOUR]: 'mdi:shield-half-full', [TOOLS]: 'mdi:pickaxe' }
const DEFENCES = [WALL, TOWER]
const TIPS = 'vibegames.mudcrowns.tips'

const phase = ref<'setup' | 'count' | 'play' | 'paused' | 'over'>('setup')
const count = ref(3)
const setup = reactive<Setup>({ map: 'meadow', bots: 1, skill: 0, pact: 0 })
/** Your own settings, kept while a room shows the host's. */
let mine: Setup | undefined
const canvas = ref<HTMLCanvasElement>(), mini = ref<HTMLCanvasElement>()
const outcome = ref({ title: '', text: '' })
const lost = ref(false)

/** What the buttons show, renewed a few times a second. */
interface Status { store: Cost; crews: number[]; heads: number; beds: number; age: number; idle: number; army: number; towns: { name: string; ink: string; gone: boolean; about: string }[] }
const hud = shallowRef<Status>({ store: [0, 0, 0, 0], crews: [0, 0, 0, 0], heads: 0, beds: 0, age: 0, idle: 0, army: 0, towns: [] })
const chosen = ref<number[]>([])
type Sheet = '' | 'build' | 'train' | 'learn' | 'house'
const sheet = ref<Sheet>('')
/** What you picked, in words and with a picture */
const report = shallowRef<{ name: string; text: string; picture?: string; own: boolean; people: boolean; villagers: boolean; building?: number; queue: { name: string; picture?: string; icon?: string; share: number }[]; rising: boolean } | undefined>()
const ghost = shallowRef<Ghost>()
/** The next tap sets a meeting point, or draws a box. */
const aiming = ref<'' | 'meet' | 'box'>('')
const hint = ref(''), alarm = ref(false)
const tips = ref(true)

let feud: Feud | undefined, view: MudView | undefined
let me = 0, names: string[] = [], frame = 0, last = 0, due = 0, refreshed = 0, drawn = 0, raided = { x: 0, y: 0, at: -1e9 }, army = { told: false }
let counter: ReturnType<typeof setInterval> | undefined
const held = new Set<string>()

const { tv, room, open, hosting, left, online, away, behind, relieved, trouble, problem, opening, enter, create, createWithTv, joinPublic, done, order, advance, part, start: startRoom, settle } = useBattle<Setup, Order>('mudcrowns', {
  begin,
  play({ orders, hands }) {
    if (!feud) return
    for (const [team, computer] of hands ?? []) feud.hand(team, computer)
    for (const [team, one] of orders) feud.lead(team, one)
    feud.step()
  },
  played: () => feud?.tick,
  standing: () => ({ free: feud!.towns.filter(({ gone }) => !gone).sort((a, b) => b.heads - a.heads).map(({ team }) => team), out: lost.value }),
  stop: toSetup,
  changed(room, joined) {
    if (joined) playSfx('ui.click')
    mine ??= { ...setup }
    Object.assign(setup, room.setup)
  }
})
const people = computed(() => room.value?.people.length ?? 1)
const total = computed(() => Math.min(LORDS_MOST, people.value + setup.bots))
const inks = COLOURS.map(([ink]) => ink)
const pictures = computed(() => MAPS.map(({ id }) => mapPicture(id, Math.max(2, total.value), inks)))
const pacts = computed(() => [
  { id: 0, name: 'Everyone alone' },
  ...(total.value > 2 ? [{ id: 2, name: 'Two sides' }] : []),
  ...(room.value ? [{ id: 1, name: 'Friends against the computer' }] : [])
])
watch(pacts, (list) => {
  if (hosting.value && !list.some(({ id }) => id === setup.pact)) setup.pact = 0
})

onMounted(() => {
  initPlayer()
  try {
    tips.value = localStorage.getItem(TIPS) !== 'off'
  } catch {
    // Storage is blocked; the tips stay on.
  }
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', keyup)
  document.addEventListener('visibilitychange', hidden)
  enter(() => ({ ...setup }))
})
onBeforeUnmount(() => {
  halt()
  window.removeEventListener('keydown', keydown)
  window.removeEventListener('keyup', keyup)
  document.removeEventListener('visibilitychange', hidden)
})
watch(setup, (next) => {
  const now = room.value?.setup
  if (now && hosting.value && JSON.stringify(now) !== JSON.stringify(next)) settle({ ...next })
})

function start() {
  if (room.value) return startRoom()
  begin({ seed: Math.floor(Math.random() * 2 ** 31), names: rollCall([playerName.value], setup.bots, LORDS), people: 1, setup: { ...setup }, team: 0, key: '' })
}
function begin(round: RoundStart<Setup>, returning = false) {
  halt()
  const { map, skill, pact } = round.setup
  const next = feud = new Feud(map, round.names.length, round.people, round.seed, pact, skill)
  me = round.team
  names = round.names
  lost.value = false
  army = { told: false }
  clear()
  refresh()
  const go = () => {
    phase.value = 'play'
    startSong('mudcrowns')
  }
  if (returning) go()
  else {
    phase.value = 'count'
    count.value = 3
    playSfx('countdown.beep')
    counter = setInterval(() => {
      playSfx(--count.value ? 'countdown.beep' : 'countdown.go')
      if (count.value) return
      clearInterval(counter)
      go()
    }, 1000)
  }
  void nextTick(() => {
    if (!canvas.value || feud !== next) return
    view = new MudView(canvas.value, next, tv ? -1 : me, round.people)
    scene = { x: view.x, y: view.y, until: 0, heat: 0, turn: -1 }
    last = performance.now()
    due = 0
    frame = requestAnimationFrame(loop)
  })
}
function halt() {
  feud = undefined
  view = undefined
  fingers.clear()
  held.clear()
  clearTimeout(pressing)
  drag = undefined
  box = undefined
  cancelAnimationFrame(frame)
  clearInterval(counter)
  stopSong()
}
function clear() {
  chosen.value = []
  sheet.value = ''
  ghost.value = undefined
  aiming.value = ''
  report.value = undefined
}

function loop(now: number) {
  if (!feud || !view) return
  frame = requestAnimationFrame(loop)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  if (phase.value === 'play') {
    if (online.value) advance(now, dt * RATE)
    else for (due += dt * RATE; due >= 1; due--) feud.step()
    for (const item of feud.news.splice(0)) heard(item, now)
    if (now - refreshed > 200 || feud.won !== -1) {
      refreshed = now
      refresh()
    }
    if (feud.won !== -1) decide()
  }
  const pan = 620 * dt
  for (const [code, dx, dy] of [['ArrowUp', 0, pan], ['ArrowDown', 0, -pan], ['ArrowLeft', pan, 0], ['ArrowRight', -pan, 0]] as const) if (held.has(code)) view.look(0, 0, 1, dx, dy)
  if (tv) direct(now, dt)
  if (ghost.value?.from === undefined && ghost.value) ghost.value = { ...ghost.value, fine: fits(ghost.value.kind, ghost.value.tile) }
  view.draw(now, online.value ? part() : Math.min(1, due), new Set(chosen.value), ghost.value, box)
  if (mini.value && now - drawn > 100) {
    drawn = now
    view.mini(mini.value, now)
  }
}

/** The camera on a TV: where they fight, or else from town to town. It only goes where the TV may look. */
let scene = { x: 0, y: 0, until: 0, heat: 0, turn: 0 }
function direct(now: number, dt: number) {
  if (!feud || !view) return
  if (now > scene.until) {
    const halls = feud.buildings.filter(b => b.kind === HALL && view!.sight.shows(b)), hall = halls[++scene.turn % halls.length]
    if (hall) scene = { ...scene, x: hall.x, y: hall.y, until: now + 9000, heat: 0 }
  }
  const near = 1 - Math.exp(-dt * 1.6)
  view.go(view.x + (scene.x - view.x) * near, view.y + (scene.y - view.y) * near)
}

function heard(item: News, now: number) {
  if (!feud || !view || behind.value) return
  view.tell(item, now)
  const ours = item.team === me && !tv, { x, y, type } = item, { sight } = view
  if (tv && sight.sees(x, y) && (type === 'hit' || type === 'fell' || type === 'turned')) {
    const heat = type === 'fell' ? 3 : 1
    if (!scene.heat || gap(x, y, scene.x, scene.y) < 6 || now > scene.until - 3000) scene = { ...scene, x, y, heat, until: now + 5000 }
  }
  const [px, py] = view.at(x, y), here = px > -40 && py > -40 && px < view.wide + 40 && py < view.high + 40 && sight.sees(x, y)
  if (type === 'raid' && (ours || (tv && sight.ours(item.team)))) {
    raided = { x, y, at: now }
    playSfx('mudcrowns.raid')
  } else if (type === 'learned' && (ours || (tv && item.kind === AGE && (sight.side < 0 || sight.ours(item.team))))) playSfx('mudcrowns.age')
  else if (type === 'made' && ours) playSfx('mudcrowns.made')
  else if (type === 'built' && ours) playSfx('mudcrowns.built')
  else if (type === 'laid' && ours) playSfx('mudcrowns.lay')
  else if (type === 'turned' && here) playSfx('mudcrowns.amen')
  else if (type === 'fell' && here) playSfx('mudcrowns.fell')
  else if (type === 'hit' && here) playSfx(item.kind === 6 ? 'mudcrowns.stone' : 'mudcrowns.clash')
}

// ---------------------------------------------------------------- what the buttons show

function refresh() {
  if (!feud) return
  const town = feud.towns[me]!, crews = [0, 0, 0, 0]
  let idle = 0, soldiers = 0
  for (const unit of feud.units) {
    if (unit.team !== me) continue
    if (unit.kind !== VILLAGER) soldiers++
    else if (unit.task === REST) idle++
    else if (unit.trade >= 0) crews[unit.trade]!++
  }
  hud.value = {
    store: [...town.store], crews, heads: town.heads, beds: town.beds, age: town.age, idle, army: soldiers,
    towns: feud.towns.map(({ gone, age, heads }, i) => ({ name: names[i]!, ink: inks[i]!, gone, about: gone ? 'Fallen' : !view ? '' : view.sight.ours(i) ? `${AGES[age]}, ${heads}` : view.sight.side < 0 ? AGES[age]! : '' }))
  }
  lost.value = !tv && town.gone
  if (lost.value) clear()
  const living = chosen.value.filter(id => feud!.find(id))
  if (living.length !== chosen.value.length) chosen.value = living
  describe()
  advise(idle, soldiers)
}

function describe() {
  const things = chosen.value.map(id => feud?.find(id)).filter(thing => !!thing), [first] = things
  if (!feud || !first) {
    report.value = undefined
    if (sheet.value === 'house') sheet.value = ''
    return
  }
  const own = first.team === me, { age } = feud.towns[first.team]!, hp = Math.ceil(first.hp)
  if ('built' in first) {
    const kind = BUILDINGS[first.kind]!, rising = first.built < 1
    const queue = own ? first.queue.map((item, i) => {
      const time = item >= AGE ? LESSONS[item]!.levels[feud!.level(feud!.towns[me]!, item)]?.time ?? 1 : UNITS[item]!.time
      return { name: item >= AGE ? LESSONS[item]!.name : UNITS[item]!.name, picture: item < AGE ? portrait('unit', item, me) : undefined, icon: LESSON_ICONS[item], share: i || first.left < 0 ? 0 : 1 - first.left / (time * RATE) }
    }) : []
    report.value = {
      name: own ? kind.name : `${kind.name} of ${names[first.team]}`, text: rising ? `${Math.floor(first.built * 100)}% built` : own && queue.length && first.left < 0 ? 'No room: build a house' : `${hp} of ${kind.hp} health`,
      picture: portrait('building', first.kind, first.team, age), own, people: false, villagers: false, building: first.id, queue, rising
    }
    return
  }
  const group = things.filter(thing => 'task' in thing), villagers = group.filter(({ kind }) => kind === VILLAGER).length, { name, hp: most } = UNITS[first.kind]!
  const same = group.every(({ kind }) => kind === first.kind)
  report.value = {
    name: group.length === 1 ? own ? name : `${name} of ${names[first.team]}` : same ? `${group.length} × ${name}` : `${group.length} people`,
    text: group.length === 1 ? `${hp} of ${most} health` : villagers === group.length ? 'Tap what they should do' : 'Tap where to go, or an enemy',
    picture: portrait('unit', first.kind, first.team), own, people: own, villagers: own && villagers > 0, queue: [], rising: false
  }
}

/** One thing a beginner could do next. */
function advise(idle: number, soldiers: number) {
  if (!feud || tv || lost.value) {
    hint.value = ''
    alarm.value = false
    return
  }
  const now = performance.now()
  alarm.value = now - raided.at < 7000
  if (alarm.value) {
    hint.value = 'You are under attack'
    return
  }
  const town = feud.towns[me]!, { store, heads, beds, age } = town, own = feud.buildings.filter(b => b.team === me), hall = own.find(b => b.kind === HALL), many = (kind: number) => own.filter(b => b.kind === kind).length
  const villagers = heads - soldiers, next = LESSONS[AGE]!.levels[age], learning = feud.learning(me, AGE)
  hint.value = !tips.value || !hall ? ''
    : beds < feud.limit && heads >= beds - 1 && !own.some(b => b.kind === HOUSE && b.built < 1) ? 'No room for more people. Build a house.'
      : villagers < 9 && !hall.queue.length && store[FOOD] >= 50 ? 'Train villagers. They find work by themselves.'
        : idle > 1 ? `${idle} villagers have nothing to do. Tap food, wood, gold or stone above to send one.`
          : many(FARM) < 2 && feud.closest(hall.x, hall.y, FOOD, 9)[0] < 0 ? 'The berries are gone. Build farms.'
            : villagers > 11 && hud.value.crews[FOOD]! < Math.min(8, villagers / 3) && !own.some(b => b.kind === FARM && !feud!.ploughed(b)) ? 'Short of food. Build more farms: each one feeds a villager.'
            : villagers >= 9 && !many(BARRACKS) ? 'Build barracks to train soldiers.'
              : next && !learning && feud.has(town, next.cost) ? `You can enter the ${AGES[age + 1]}. Tap Learn.`
                : villagers > 7 && !many(STORE) ? 'A storehouse next to the trees saves your villagers a walk.'
                  : soldiers > 9 && !army.told ? 'Tap Army, then tap an enemy or a place on the small map.' : ''
}
function hush() {
  tips.value = false
  hint.value = ''
  try {
    localStorage.setItem(TIPS, 'off')
  } catch {
    // Storage is blocked.
  }
}

const short = (cost: Cost) => cost.some((n, i) => hud.value.store[i]! < n)
const buildCards = computed<Card[]>(() => hud.value && BUILDINGS.map(({ name, about, cost, age }, id) => ({
  id, name, about, cost, picture: portrait('building', id, me, Math.max(age, hud.value.age)), short: short(cost), locked: age > hud.value.age ? AGES[age] : undefined
})).sort((a, b) => NEEDED.indexOf(a.id) - NEEDED.indexOf(b.id)))
/** The order you need them in */
const NEEDED = [HOUSE, FARM, STORE, BARRACKS, ...DEFENCES, 5, 6, 7, 11, 8, HALL, 12]
const queued = (item: number) => {
  const n = feud?.buildings.reduce((sum, b) => sum + (b.team === me ? b.queue.filter(one => one === item).length : 0), 0)
  return n ? String(n) : undefined
}
function unitCards(at?: number): Card[] {
  return UNITS.map((unit, id) => ({
    id, name: unit.name, about: unit.about, cost: unit.cost, picture: portrait('unit', id, me), short: short(unit.cost), note: queued(id), at: unit.at,
    locked: unit.age > hud.value.age ? AGES[unit.age] : feud?.buildings.some(b => b.team === me && b.kind === unit.at && b.built >= 1) ? undefined : unit.at === BARRACKS ? 'Needs barracks' : `Needs ${unit.at === 5 ? 'an' : 'a'} ${BUILDINGS[unit.at]!.name.toLowerCase()}`
  })).filter(card => at === undefined || card.at === at)
}
function lessonCards(at?: number): Card[] {
  const town = feud?.towns[me]
  return town ? Object.entries(LESSONS).flatMap(([key, { name, about, at: where, levels }]) => {
    const id = Number(key), step = feud!.level(town, id), level = levels[step]
    if (at !== undefined && where !== at) return []
    const title = id === AGE ? AGES[step + 1] ?? AGES[2]! : `${name} ${['I', 'II'][Math.min(1, step)]}`
    const locked = !level ? 'Done' : feud!.learning(me, id) ? 'Learning…' : level.age > town.age ? AGES[level.age] : feud!.buildings.some(b => b.team === me && b.kind === where && b.built >= 1) ? undefined : 'Needs a smithy'
    return [{ id, name: title, about, icon: LESSON_ICONS[id], cost: level?.cost ?? [0, 0, 0, 0] as Cost, short: !!level && short(level.cost), locked }]
  }) : []
}
const cards = computed<Card[]>(() => {
  // The stores change all the time, and the cards with them.
  void hud.value
  if (sheet.value === 'build') return buildCards.value
  if (sheet.value === 'train') return unitCards()
  if (sheet.value === 'learn') return lessonCards()
  const building = sheet.value === 'house' && report.value?.own && !report.value.rising ? feud?.building(report.value.building!) : undefined
  return building ? [...unitCards(building.kind), ...lessonCards(building.kind)] : []
})

// ---------------------------------------------------------------- orders

/** Online, an order takes effect when it comes back from the server. */
function command(one: Order) {
  if (!feud || lost.value || phase.value !== 'play') return
  if (online.value) order(one, true)
  else feud.lead(me, one)
}
function toggle(next: Sheet) {
  ghost.value = undefined
  aiming.value = ''
  sheet.value = sheet.value === next ? '' : next
  playSfx('mudcrowns.pick')
}
function pickCard(id: number) {
  if (!feud) return
  const card = cards.value.find(card => card.id === id)!
  if (card.short) {
    playSfx('mudcrowns.no')
    hint.value = `Not enough ${card.cost.map((n, i) => hud.value.store[i]! < n ? GOODS[i]!.toLowerCase() : '').filter(Boolean).join(' and ')}.`
    return
  }
  if (sheet.value === 'build') return plan(id)
  const building = sheet.value === 'house' ? report.value?.building : 0
  command([TRAIN, id, building ?? 0])
  playSfx('mudcrowns.order')
  refresh()
}
const villagersChosen = () => chosen.value.filter(id => feud?.unit(id)?.team === me && feud.unit(id)!.kind === VILLAGER).slice(0, BAND)
const myPeople = () => chosen.value.filter(id => feud?.unit(id)?.team === me).slice(0, BAND)

const fits = (kind: number, tile: number) => !!feud && !!view?.sight.known[tile] && feud.fits(kind, tile % feud.size, Math.floor(tile / feud.size))
/** Hold a building over the map, in a place where it fits. */
function plan(kind: number) {
  if (!feud || !view) return
  sheet.value = ''
  const spot = place(feud, kind, view.x, view.y, 0, 9, 0, () => 0) ?? [Math.floor(view.x), Math.floor(view.y)], tile = spot[1] * feud.size + spot[0]
  ghost.value = { kind, tile, fine: fits(kind, tile) }
}
/** The first tile of a building with its middle here */
function corner(kind: number, px: number, py: number) {
  const [x, y] = view!.where(px, py), { size } = BUILDINGS[kind]!
  return feud!.tileAt(x - size / 2 + 0.5, y - size / 2 + 0.5)
}
function moveGhost(px: number, py: number, end = false) {
  const now = ghost.value
  if (!now || !view) return
  const tile = corner(now.kind, px, py)
  ghost.value = now.kind === WALL && end && now.from === undefined ? { ...now, from: tile, tile, fine: true } : { ...now, tile, fine: now.from !== undefined || fits(now.kind, tile) }
}
function settleGhost(more = false) {
  const now = ghost.value
  if (!now || !feud) return
  if (!now.fine) return playSfx('mudcrowns.no')
  if (now.kind === WALL) command([FENCE, now.from ?? now.tile, now.tile, ...villagersChosen()])
  else command([BUILD, now.kind, now.tile, ...villagersChosen()])
  const rich = BUILDINGS[now.kind]!.cost.every((n, i) => hud.value.store[i]! >= n * 2)
  if (now.kind === WALL) ghost.value = { kind: WALL, tile: now.tile, from: now.tile, fine: true }
  else if (now.kind === FARM && rich && !more) {
    // Usually you want a few. Offer a spot next to this one.
    const { size } = BUILDINGS[FARM]!, x = now.tile % feud.size, y = Math.floor(now.tile / feud.size)
    const spot = [[size, 0], [0, size], [-size, 0], [0, -size]].map(([dx, dy]) => (y + dy!) * feud!.size + x + dx!).find(tile => fits(FARM, tile))
    ghost.value = spot === undefined ? undefined : { kind: FARM, tile: spot, fine: true }
  } else if (!more) ghost.value = undefined
}

function job(kind: number) {
  command([JOB, kind])
  playSfx('mudcrowns.order')
}
function choose(ids: number[]) {
  chosen.value = ids
  aiming.value = ''
  const building = ids.length === 1 ? feud?.building(ids[0]!) : undefined
  sheet.value = building?.team === me ? 'house' : ''
  describe()
}
function pickArmy() {
  const ids = feud?.units.filter(u => u.team === me && u.kind !== VILLAGER).map(u => u.id) ?? []
  army.told = true
  ghost.value = undefined
  choose(ids)
  playSfx('mudcrowns.pick')
}
let turn = 0
function pickIdle() {
  const idle = feud?.units.filter(u => u.team === me && u.kind === VILLAGER && u.task === REST) ?? [], one = idle[turn++ % Math.max(1, idle.length)]
  if (!one) return
  ghost.value = undefined
  choose([one.id])
  view?.go(one.x, one.y)
  playSfx('mudcrowns.pick')
}
function goHome() {
  const hall = feud?.buildings.find(b => b.team === me && b.kind === HALL)
  if (hall) view?.go(hall.x, hall.y)
}
function fallBack() {
  command([HOME, ...myPeople()])
  playSfx('mudcrowns.order')
}
function cancel() {
  if (report.value?.building) command([CANCEL, report.value.building])
  playSfx('mudcrowns.no')
}

/** Tell the people you picked what to do with this. */
function send(picked: Picked, px: number, py: number) {
  if (!feud || !view) return
  const ids = myPeople(), now = performance.now(), [x, y] = view.where(px, py)
  if (!ids.length) {
    const building = chosen.value.length === 1 ? feud.building(chosen.value[0]!) : undefined
    if (building?.team === me) meet(building, picked && 'tile' in picked ? picked.tile : feud.tileAt(x, y))
    return
  }
  playSfx('mudcrowns.order')
  if (picked && 'tile' in picked) {
    command([GATHER, picked.tile, ...ids])
    view.mark(picked.tile % feud.size + 0.5, Math.floor(picked.tile / feud.size) + 0.5, now)
  } else if (picked) {
    const thing = 'unit' in picked ? picked.unit : picked.building
    command([TARGET, thing.id, ...ids])
    view.mark(thing.x, thing.y, now, feud.foes(thing.team, me))
  } else {
    command([MARCH, Math.round(Math.max(0, x) * 10), Math.round(Math.max(0, y) * 10), ...ids])
    view.mark(x, y, now)
  }
}
function meet(building: Building, tile: number) {
  command([MEET, building.id, tile])
  aiming.value = ''
  playSfx('mudcrowns.order')
  view?.mark(tile % feud!.size + 0.5, Math.floor(tile / feud!.size) + 0.5, performance.now())
}

let tapped = { id: -1, at: 0 }
function tap(px: number, py: number, touch: boolean, more: boolean) {
  if (!feud || !view) return
  if (ghost.value) {
    moveGhost(px, py, true)
    if (!touch && (ghost.value.kind !== WALL || ghost.value.tile !== ghost.value.from)) settleGhost(more)
    return
  }
  const picked = view.pick(px, py, touch ? 24 : 15), ids = myPeople()
  if (aiming.value === 'meet') {
    const building = feud.building(chosen.value[0]!)
    if (building) meet(building, picked && 'tile' in picked ? picked.tile : view.tile(px, py))
    return
  }
  if (picked && 'unit' in picked && picked.unit.team === me) {
    const { id, kind } = picked.unit, now = performance.now()
    playSfx('mudcrowns.pick')
    if (tapped.id === id && now - tapped.at < 400) choose(feud.units.filter(u => u.team === me && u.kind === kind && onScreen(u.x, u.y)).map(u => u.id))
    else if (more) choose(ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id])
    else choose([id])
    tapped = { id, at: now }
    return
  }
  if (touch && ids.length) {
    // Your own buildings open, unless villagers have work there.
    const house = picked && 'building' in picked && picked.building.team === me ? picked.building : undefined
    const work = house && villagersChosen().length && (house.built < 1 || house.hp < BUILDINGS[house.kind]!.hp || house.kind === FARM)
    if (!house || work) return send(picked, px, py)
  }
  if (picked && !('tile' in picked)) {
    playSfx('mudcrowns.pick')
    choose(['unit' in picked ? picked.unit.id : picked.building.id])
  } else {
    choose([])
    if (picked) hint.value = `${GOODS[feud.land.kind[picked.tile]!]}: ${Math.max(0, feud.land.left[picked.tile]!)} left. Pick villagers to send them here.`
  }
}
const onScreen = (x: number, y: number) => {
  const [px, py] = view!.at(x, y)
  return px > 0 && py > 0 && px < view!.wide && py < view!.high
}

// One finger moves the map, a long press draws a box, two fingers zoom. The mouse draws a box, and its right button gives orders.
const fingers = new Map<number, { x: number; y: number }>()
let drag: { x: number; y: number; id: number; kind: 'pan' | 'box' | 'ghost'; moved: boolean; touch: boolean } | undefined
let box: [number, number, number, number] | undefined, pressing: ReturnType<typeof setTimeout> | undefined

const spot = (event: PointerEvent | WheelEvent | MouseEvent) => {
  const frame = canvas.value!.getBoundingClientRect()
  return { x: event.clientX - frame.left, y: event.clientY - frame.top }
}
function press(event: PointerEvent) {
  if (!view || tv || phase.value !== 'play') return
  const at = spot(event), touch = event.pointerType !== 'mouse'
  fingers.set(event.pointerId, at)
  canvas.value!.setPointerCapture(event.pointerId)
  clearTimeout(pressing)
  if (fingers.size > 1) {
    drag = undefined
    box = undefined
    return
  }
  if (event.button === 2) {
    if (ghost.value) ghost.value = undefined
    else send(view.pick(at.x, at.y, 15), at.x, at.y)
    return
  }
  let kind: 'pan' | 'box' | 'ghost' = touch || event.button === 1 ? 'pan' : 'box'
  if (ghost.value) {
    const { tile, kind: what } = ghost.value, half = BUILDINGS[what]!.size / 2, [gx, gy] = view.at(tile % feud!.size + half, Math.floor(tile / feud!.size) + half)
    if (touch && Math.hypot(gx - at.x, gy - at.y) < 34 + half * 34 * view.zoom) kind = 'ghost'
  } else if (aiming.value === 'box') kind = 'box'
  drag = { ...at, id: event.pointerId, kind, moved: false, touch }
  if (touch && kind === 'pan' && !ghost.value) pressing = setTimeout(() => {
    if (!drag || drag.moved) return
    drag.kind = 'box'
    navigator.vibrate?.(12)
    box = [drag.x, drag.y, drag.x, drag.y]
  }, 320)
}
function slide(event: PointerEvent) {
  if (!view) return
  const before = fingers.get(event.pointerId), at = spot(event)
  if (!before) {
    if (ghost.value && event.pointerType === 'mouse') moveGhost(at.x, at.y)
    return
  }
  if (fingers.size === 2) {
    const other = [...fingers].find(([id]) => id !== event.pointerId)![1]
    const factor = Math.hypot(at.x - other.x, at.y - other.y) / Math.max(20, Math.hypot(before.x - other.x, before.y - other.y))
    view.look((at.x + other.x) / 2, (at.y + other.y) / 2, factor, (at.x - before.x) / 2, (at.y - before.y) / 2)
  }
  fingers.set(event.pointerId, at)
  if (!drag || drag.id !== event.pointerId) return
  if (!drag.moved && Math.hypot(at.x - drag.x, at.y - drag.y) < (drag.touch ? 9 : 5)) return
  drag.moved = true
  if (drag.kind === 'pan') view.look(0, 0, 1, at.x - before.x, at.y - before.y)
  else if (drag.kind === 'ghost') moveGhost(at.x, at.y)
  else if (!ghost.value) box = [drag.x, drag.y, at.x, at.y]
}
function release(event: PointerEvent) {
  fingers.delete(event.pointerId)
  clearTimeout(pressing)
  if (!drag || drag.id !== event.pointerId || !view) return
  const { moved, kind, touch } = drag, at = spot(event)
  drag = undefined
  if (kind === 'box' && box && moved) {
    const ids = view.inBox(box, me)
    choose([...new Set([...(event.shiftKey ? myPeople() : []), ...ids])])
    if (ids.length) playSfx('mudcrowns.pick')
  } else if (!moved && !(kind === 'box' && box) && event.button !== 1) tap(at.x, at.y, touch, event.shiftKey)
  box = undefined
}
function drop(event: PointerEvent) {
  fingers.delete(event.pointerId)
  clearTimeout(pressing)
  drag = undefined
  box = undefined
}
function wheel(event: WheelEvent) {
  const { x, y } = spot(event)
  view?.look(x, y, Math.exp(-event.deltaY * 0.0015))
}
/** The small map: look there, or send the army when you are picking people. */
function jump(event: PointerEvent) {
  if (!view || !mini.value || tv) return
  const frame = mini.value.getBoundingClientRect()
  view.go(...view.fromMini(event.clientX - frame.left, event.clientY - frame.top, frame.width, frame.height))
}

function keydown(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || phase.value === 'setup' || phase.value === 'over' || tv) return
  const { code } = event
  if (code === 'KeyP' || code === 'Escape') {
    if (phase.value === 'paused') resume()
    else if (code === 'Escape' && (ghost.value || sheet.value || aiming.value || chosen.value.length)) {
      if (ghost.value) ghost.value = undefined
      else if (aiming.value) aiming.value = ''
      else choose([])
      sheet.value = ''
    } else pause()
    return
  }
  if (phase.value !== 'play') return
  if (code.startsWith('Arrow')) {
    event.preventDefault()
    held.add(code)
    return
  }
  const act: Record<string, () => void> = {
    KeyB: () => toggle('build'), KeyT: () => toggle('train'), KeyL: () => toggle('learn'), KeyI: pickIdle, KeyA: pickArmy, KeyH: goHome, KeyF: () => myPeople().length && fallBack()
  }
  if (act[code] && !event.repeat) act[code]()
}
const keyup = ({ code }: KeyboardEvent) => void held.delete(code)

// ---------------------------------------------------------------- start, pause, end

function decide() {
  if (!feud || phase.value === 'over') return
  const town = feud.towns[me]!, won = feud.won === town.side, minutes = Math.max(1, Math.round(feud.tick / RATE / 60)), time = `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
  const winners = feud.towns.filter(({ side }) => side === feud!.won).map(({ team }) => names[team]!)
  phase.value = 'over'
  clear()
  stopSong()
  if (online.value) done()
  playSfx(won || tv ? 'mudcrowns.victory' : 'mudcrowns.defeat')
  const who = winners.length > 1 ? `${winners.slice(0, -1).join(', ')} and ${winners.at(-1)}` : winners[0]
  outcome.value = {
    title: tv ? `${who} ${winners.length > 1 ? 'win' : 'wins'}` : won ? 'The crown is yours' : 'Your town fell',
    text: tv ? `The battle lasted ${time}.` : won ? `The last enemy hall fell after ${time}, in the ${AGES[town.age]}.` : `${who} won after ${time}.`
  }
}
function toSetup() {
  halt()
  clear()
  if (mine && !room.value) {
    Object.assign(setup, mine)
    mine = undefined
  }
  phase.value = 'setup'
}
function pause() {
  if (!online.value && phase.value === 'play') {
    phase.value = 'paused'
    held.clear()
    stopSong()
  }
}
function resume() {
  phase.value = 'play'
  startSong('mudcrowns')
}
function hidden() {
  if (document.hidden) pause()
}
function look(x: number, y: number) {
  view?.go(x, y)
}
</script>

<template>
  <TvLobby v-if="tv && phase === 'setup'" :code="room?.code" :problem="problem" :people="room?.people" :count="room?.people.length ?? 0" :inks="inks">
    <Button v-if="room?.people.length && total >= 2" icon="mdi:play" :disabled="room.running" @click="start">Start on TV</Button>
  </TvLobby>
  <div v-else-if="phase === 'setup'" class="setup" data-on="paper">
    <div class="den">
      <section class="orders" aria-label="Battle settings">
        <h2 v-if="away">Getting you back to your town…</h2>
        <BattleLobby v-else-if="room" :room="room" slug="mudcrowns" title="Mud & Crowns" :left="left" :inks="inks" rule="The last town standing wins. Computer lords fill the empty places." />
        <template v-else>
          <h2>Build a town, take a crown</h2>
          <p class="tip">Your villagers gather and build. Grow from mud huts to a castle, and knock down the other halls before they get to yours.</p>
        </template>
        <template v-if="!open && !away">
          <fieldset :disabled="!hosting">
            <legend>Computer lords</legend>
            <label class="dial">
              <input v-model.number="setup.bots" type="range" :min="room ? 0 : 1" :max="LORDS_MOST - 1" aria-label="Computer lords">
              <output>{{ setup.bots }}</output>
            </label>
          </fieldset>
          <fieldset :disabled="!hosting">
            <legend>Difficulty</legend>
            <div class="chips">
              <label v-for="(name, i) in ['Easy', 'Fair', 'Hard']" :key="name"><input v-model.number="setup.skill" type="radio" name="skill" :value="i"><span>{{ name }}</span></label>
            </div>
          </fieldset>
          <fieldset v-if="pacts.length > 1" :disabled="!hosting">
            <legend>Sides</legend>
            <div class="chips">
              <label v-for="{ id, name } in pacts" :key="id"><input v-model.number="setup.pact" type="radio" name="pact" :value="id" @change="id === 1 && (setup.bots ||= 1)"><span>{{ name }}</span></label>
            </div>
            <p v-if="setup.pact === 2" class="tip small">{{ sides(total, people, 2).filter(side => !side).length }} against {{ sides(total, people, 2).filter(side => side).length }}, in turns down the list.</p>
          </fieldset>
          <div class="go">
            <Button v-if="hosting" size="lg" icon="mdi:play" :disabled="total < 2 || room?.running" @click="start">Start the battle</Button>
            <Button v-if="!room" variant="line" icon="mdi:account-multiple-plus" :disabled="opening" @click="create({ ...setup })">{{ opening ? 'Opening room…' : 'Open a room' }}</Button>
            <Button v-if="!room && roomy" variant="line" icon="mdi:television" :disabled="opening" @click="createWithTv({ ...setup })">Laptop and TV</Button>
            <Button v-if="!room" variant="line" icon="mdi:sword-cross" :disabled="opening" @click="joinPublic">Join a public match</Button>
          </div>
          <p v-if="room?.running" role="status">A battle is on. You’re in the next one.</p>
          <p v-else-if="room && !hosting" role="status">The host picks the map and starts.</p>
          <p v-else-if="total < 2" role="status">You need an opponent. Add a computer lord or wait for a friend.</p>
        </template>
        <p v-if="problem || trouble" class="problem" role="alert">{{ problem || trouble }}</p>
      </section>

      <fieldset class="fields" :disabled="!hosting">
        <legend>{{ hosting ? 'Pick a map' : 'The map' }}</legend>
        <template v-for="({ id, name }, i) in MAPS" :key="id">
          <label v-if="hosting || id === setup.map">
            <input v-model="setup.map" type="radio" name="map" :value="id">
            <img :src="pictures[i]" alt="">
            <b>{{ name }}</b>
          </label>
        </template>
      </fieldset>
    </div>
  </div>

  <div v-else class="match" :class="{ tv }">
    <div v-if="!tv" class="hud">
      <button v-for="(n, i) in hud.store" :key="i" class="good" :title="`Send a villager to ${GOODS[i]!.toLowerCase()}`" @click="job(i)">
        <span class="sr-only">{{ GOODS[i] }}</span>
        <span><Icon :name="GOOD_ICONS[i]!" :class="'g' + i" /> <b>{{ n }}</b></span>
        <small><Icon name="mdi:account-hard-hat" />{{ hud.crews[i] }}<span class="sr-only"> villagers, send one more</span></small>
      </button>
      <p class="heads" :class="{ full: hud.heads >= hud.beds }"><span class="sr-only">People</span><span><Icon name="mdi:account-group" /> <b>{{ hud.heads }}/{{ hud.beds }}</b></span><small>{{ AGES[hud.age] }}</small></p>
      <button v-if="!online" class="pause" aria-label="Pause" @click="pause"><Icon name="mdi:pause" /></button>
    </div>
    <div class="board">
      <canvas ref="canvas" role="img" :aria-label="`The map: ${MAPS.find(({ id }) => id === setup.map)?.name}`" @pointerdown="press" @pointermove="slide" @pointerup="release" @pointercancel="drop" @wheel.prevent="wheel" @contextmenu.prevent />
      <div class="corner">
        <canvas ref="mini" class="mini" role="img" aria-label="Small map" @pointerdown="jump" @pointermove="$event.buttons && jump($event)" />
        <ul class="towns">
          <li v-for="town in hud.towns" :key="town.name" :class="{ gone: town.gone }">
            <i :style="{ background: town.ink }" /><span>{{ town.name }}</span><small v-if="tv">{{ town.about }}</small>
          </li>
        </ul>
      </div>
      <p v-if="hint && phase === 'play' && !ghost && !away && !behind" class="hint" :class="{ alarm }" role="status">
        {{ hint }}
        <button v-if="alarm" @click="look(raided.x, raided.y)">Look</button>
        <button v-else aria-label="Hide tips" @click="hush"><Icon name="mdi:close" /></button>
      </p>
      <BattleNotes v-if="!tv && phase === 'play'" :away="away" :behind="behind" :relieved="relieved" :lost="lost" :open="!!open" :alone="!online" gone="Your last hall fell." yours="The computer ran your town while you were away. It’s yours again." @next="online ? joinPublic() : start()" />
      <button v-if="!tv && !ghost && !lost" class="lasso" :class="{ on: aiming === 'box' }" :aria-pressed="aiming === 'box'" aria-label="Draw a box to pick people" title="Draw a box to pick people" @click="aiming = aiming === 'box' ? '' : 'box'"><Icon name="mdi:select-drag" /></button>

      <section v-if="sheet && !ghost && (sheet !== 'house' || report)" class="sheet" :aria-label="sheet === 'house' ? report!.name : sheet">
        <template v-if="sheet === 'house' && report">
          <div v-if="report.queue.length" class="queue">
            <span v-for="(item, i) in report.queue" :key="i" :title="item.name"><img v-if="item.picture" :src="item.picture" :alt="item.name"><Icon v-else :name="item.icon!" /><i v-if="!i" :style="{ width: item.share * 100 + '%' }" /></span>
            <button @click="cancel"><Icon name="mdi:undo-variant" /> Take one back</button>
          </div>
        </template>
        <MudCards v-if="cards.length" :cards="cards" @pick="pickCard" />
        <div v-if="sheet === 'house' && report?.own && (report.rising || cards.length)" class="extras">
          <button v-if="report.rising" @click="cancel"><Icon name="mdi:close" /> Stop building</button>
          <button v-else :class="{ on: aiming === 'meet' }" @click="aiming = aiming === 'meet' ? '' : 'meet'"><Icon name="mdi:flag-variant" /> {{ aiming === 'meet' ? 'Now tap the map' : 'Meeting point' }}</button>
        </div>
      </section>
    </div>

    <div v-if="!tv && ghost" class="foot placing">
      <button aria-label="Don’t build" @click="ghost = undefined"><Icon name="mdi:close" /></button>
      <p>{{ ghost.kind === WALL ? ghost.from === undefined ? 'Tap where the wall starts' : 'Tap where it ends' : ghost.fine ? `${BUILDINGS[ghost.kind]!.name}: drag it, or tap a place` : 'It doesn’t fit here' }}</p>
      <button class="main" :disabled="!ghost.fine" @click="settleGhost()"><Icon name="mdi:hammer" /> Build</button>
    </div>
    <div v-else-if="!tv && report" class="foot">
      <p class="who"><img v-if="report.picture" :src="report.picture" alt=""><span><b>{{ report.name }}</b><small>{{ report.text }}</small></span></p>
      <button v-if="report.villagers" :class="{ on: sheet === 'build' }" @click="toggle('build')"><Icon name="mdi:hammer" /><span>Build</span></button>
      <button v-if="report.people" title="Run home, don’t fight (F)" @click="fallBack"><Icon name="mdi:run-fast" /><span>Fall back</span></button>
      <button aria-label="Done" title="Done (Escape)" @click="choose([])"><Icon name="mdi:close" /></button>
    </div>
    <div v-else-if="!tv && !lost" class="foot">
      <button :class="{ on: sheet === 'build' }" :aria-expanded="sheet === 'build'" title="Build (B)" @click="toggle('build')"><Icon name="mdi:hammer" /><span>Build</span></button>
      <button :class="{ on: sheet === 'train' }" :aria-expanded="sheet === 'train'" title="Train (T)" @click="toggle('train')"><Icon name="mdi:account-plus" /><span>Train</span></button>
      <button :class="{ on: sheet === 'learn' }" :aria-expanded="sheet === 'learn'" title="Learn (L)" @click="toggle('learn')"><Icon name="mdi:crown" /><span>Learn</span></button>
      <button :disabled="!hud.idle" :class="{ call: hud.idle }" title="Villagers without work (I)" @click="pickIdle"><Icon name="mdi:sleep" /><span>Idle {{ hud.idle }}</span></button>
      <button :disabled="!hud.army" title="All soldiers (A)" @click="pickArmy"><Icon name="mdi:shield-sword" /><span>Army {{ hud.army }}</span></button>
    </div>

    <CountIn v-if="phase === 'count'" :count="count">
      <p v-if="!tv" class="lead">Your town is <b :style="{ background: inks[me], color: [2, 4, 5, 6, 7].includes(me) ? '#151a2e' : '#fdfaf0' }">{{ ['red', 'blue', 'yellow', 'purple', 'orange', 'green', 'pink', 'white'][me] }}</b></p>
    </CountIn>
    <PlayCard v-if="phase === 'paused'" title="Paused">
      <dl>
        <div><dt>Tap your people</dt><dd>Then tap a place, a tree, a mine or an enemy. With the mouse: right-click</dd></div>
        <div><dt>Hold, then drag</dt><dd>Draw a box to pick several</dd></div>
        <div><dt>Drag, two fingers</dt><dd>Move and zoom. Or the arrow keys and the wheel</dd></div>
        <div><dt>Food, wood, gold, stone</dt><dd>Tap one to send a villager there</dd></div>
        <div><dt>B T L I A F H</dt><dd>Build, train, learn, idle, army, fall back, home</dd></div>
      </dl>
      <template #actions>
        <Button icon="mdi:play" @click="resume">Keep going</Button>
        <Button variant="line" @click="toSetup">Change map</Button>
      </template>
    </PlayCard>
    <PlayCard v-if="phase === 'over'" over :title="outcome.title">
      <p>{{ outcome.text }}</p>
      <template v-if="open" #actions>
        <NextUp />
        <Button variant="line" @click="emit('exit')">Leave</Button>
      </template>
      <template v-else #actions>
        <Button v-if="hosting || tv" icon="mdi:replay" @click="start">Play again</Button>
        <Button variant="line" @click="toSetup">{{ room ? 'Back to the room' : 'Change map' }}</Button>
        <Button v-if="!room" variant="line" @click="emit('exit')">Leave</Button>
      </template>
    </PlayCard>
  </div>
</template>

<style scoped>
.setup {
  height: 100%;
  overflow-y: auto;
  color: var(--color-stage-text);
}
.den {
  display: grid;
  grid-template-columns: minmax(300px, 380px) 1fr;
  gap: 32px clamp(28px, 4vw, 64px);
  max-width: 1200px;
  margin-inline: auto;
  padding: clamp(18px, 3vw, 40px) max(16px, env(safe-area-inset-right)) 40px max(16px, env(safe-area-inset-left));
}
h2 {
  font-size: clamp(28px, 3vw, 42px);
}
.tip {
  margin-top: 10px;
  color: var(--color-stage-dim);
}
.orders fieldset {
  margin-top: 20px;
}
legend {
  font-weight: 700;
  margin-bottom: 8px;
}
.dial {
  display: flex;
  align-items: center;
  gap: 14px;
}
.dial input {
  flex: 1;
  min-width: 0;
  height: 44px;
  accent-color: var(--color-sulphur);
}
.dial output {
  min-width: 2ch;
  text-align: right;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chips label {
  position: relative;
}
.chips input,
.fields input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
.chips span {
  display: grid;
  place-items: center;
  min-height: 44px;
  padding-inline: 16px;
  border: 2px solid var(--color-stage-line);
  border-radius: 4px;
}
.chips input:checked + span {
  border-color: var(--color-sulphur);
  color: var(--color-sulphur);
}
.chips input:focus-visible + span,
.fields input:focus-visible + img {
  outline: 3px solid var(--color-sulphur);
  outline-offset: 2px;
}
.go {
  display: grid;
  gap: 10px;
  margin: 24px 0 12px;
}
.problem {
  background: var(--color-paper);
  color: var(--color-ink);
  border-left: 10px solid var(--color-match);
  padding: 10px 14px;
}
.fields {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  align-content: start;
  gap: 18px 16px;
}
.fields legend {
  grid-column: 1 / -1;
}
.fields label {
  position: relative;
}
.fields img {
  display: block;
  width: 100%;
  aspect-ratio: 2.1;
  object-fit: contain;
  padding: 8px;
  border: 3px solid var(--color-stage-line);
  border-radius: 4px;
}
.fields label:hover img {
  border-color: var(--color-stage-dim);
}
.fields input:checked + img {
  border-color: var(--color-sulphur);
}
.fields input:checked ~ b {
  color: var(--color-sulphur);
}

.match {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
button {
  border-radius: 4px;
}
button:disabled {
  cursor: default;
}
.hud {
  display: flex;
  flex: none;
  gap: 4px;
  padding: 4px max(6px, env(safe-area-inset-right)) 4px max(6px, env(safe-area-inset-left));
}
.good,
.heads {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  max-width: 130px;
  height: 46px;
  background: var(--color-stage-panel);
  border-radius: 4px;
  font-family: var(--font-label);
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
  white-space: nowrap;
}
.good:hover {
  outline: 2px solid var(--color-sulphur);
}
.good > span,
.heads > span:not(.sr-only) {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 18px;
}
.good small,
.heads small {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 14px;
  color: var(--color-stage-dim);
}
.heads {
  margin-left: auto;
}
.heads.full b {
  color: #ff9c8f;
}
.g0 {
  color: #ff8a7d;
}
.g1 {
  color: #7fca6e;
}
.g2 {
  color: var(--color-sulphur);
}
.g3 {
  color: #c3cad9;
}
.pause {
  display: grid;
  place-items: center;
  width: 44px;
  flex: none;
  font-size: 26px;
}
.pause:hover {
  color: var(--color-sulphur);
}
.board {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
.board > canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}
.corner {
  position: absolute;
  top: 6px;
  right: max(6px, env(safe-area-inset-right));
  pointer-events: none;
}
.mini {
  display: block;
  width: 136px;
  height: 68px;
  margin-left: auto;
  touch-action: none;
  pointer-events: auto;
  cursor: pointer;
}
.towns {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  margin-top: 4px;
  font: 15px/1.2 var(--font-label);
}
.towns li {
  display: flex;
  flex-direction: row-reverse;
  align-items: center;
  gap: 6px;
  padding: 1px 6px;
  background: #171c30cc;
  border-radius: 3px;
}
.towns i {
  width: 11px;
  height: 11px;
  border-radius: 2px;
}
.towns span {
  max-width: 13ch;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.gone {
  opacity: 0.65;
  text-decoration: line-through;
}
.hint {
  position: absolute;
  top: 6px;
  left: max(6px, env(safe-area-inset-left));
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: min(440px, calc(100% - 160px));
  padding-left: 12px;
  background: var(--color-stage);
  border-radius: 4px;
  line-height: 1.2;
}
.hint button {
  display: grid;
  place-items: center;
  flex: none;
  min-width: 44px;
  min-height: 44px;
  padding-inline: 10px;
  font-weight: 700;
}
.hint button:hover {
  color: var(--color-sulphur);
}
.alarm {
  background: var(--color-match);
  color: var(--color-paper);
  font-weight: 700;
}
.alarm button {
  text-decoration: underline;
}
.lasso {
  position: absolute;
  left: max(8px, env(safe-area-inset-left));
  bottom: 8px;
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  background: var(--color-stage);
  font-size: 24px;
}
.sheet {
  position: absolute;
  inset: auto 0 0;
  max-height: min(64%, 420px);
  margin-inline: auto;
  max-width: 900px;
  overflow-y: auto;
  padding: 8px max(8px, env(safe-area-inset-right)) 8px max(8px, env(safe-area-inset-left));
  background: var(--color-stage);
  border-top: 2px solid var(--color-stage-line);
  overscroll-behavior: contain;
}
.sheet:empty {
  display: none;
}
.queue,
.extras {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.queue {
  margin-bottom: 8px;
}
.extras {
  margin-top: 8px;
}
.extras:first-child {
  margin-top: 0;
}
.queue span {
  position: relative;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  background: var(--color-stage-panel);
  border-radius: 4px;
  overflow: hidden;
  font-size: 24px;
}
.queue i {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 5px;
  background: var(--color-sulphur);
}
.queue button,
.extras button {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding-inline: 12px;
  border: 2px solid var(--color-stage-line);
  font-weight: 700;
}
.queue button {
  margin-left: auto;
}
.foot {
  display: flex;
  flex: none;
  align-items: stretch;
  justify-content: center;
  gap: 6px;
  padding: 6px max(6px, env(safe-area-inset-right)) calc(6px + env(safe-area-inset-bottom)) max(6px, env(safe-area-inset-left));
}
.foot button {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 2px 8px;
  min-width: 46px;
  max-width: 150px;
  min-height: 50px;
  padding-inline: 6px;
  background: var(--color-stage-panel);
  font: 700 16px/1.1 var(--font-body);
  font-variant-numeric: tabular-nums;
}
.foot button[aria-label] {
  flex: 0 0 50px;
}
.foot :deep(.iconify) {
  flex: none;
  font-size: 23px;
}
.foot button:hover:enabled {
  color: var(--color-sulphur);
}
.foot button:disabled {
  opacity: 0.45;
}
.on,
.foot .on,
.extras .on {
  background: var(--color-sulphur);
  color: var(--color-ink);
}
.foot .on:hover:enabled {
  color: var(--color-ink);
}
.foot .call {
  color: var(--color-sulphur);
}
.foot .main {
  flex: 0 1 160px;
  background: var(--color-sulphur);
  color: var(--color-ink);
}
.foot .main:hover:enabled {
  color: var(--color-ink);
}
.placing p {
  flex: 1;
  align-self: center;
  max-width: 420px;
  line-height: 1.2;
  text-align: center;
}
.who {
  display: flex;
  flex: 2;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 420px;
}
.who img {
  flex: none;
  width: 46px;
  height: 46px;
  background: var(--color-stage-panel);
  border-radius: 4px;
}
.who span {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.2;
}
.who b {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.who small {
  font-size: 15px;
  color: var(--color-stage-dim);
}
.lead b {
  padding: 1px 8px;
  border-radius: 4px;
}
dl {
  text-align: left;
}
dl div {
  display: grid;
  grid-template-columns: 130px 1fr;
  gap: 12px;
  padding-block: 6px;
  border-top: 1px solid var(--color-stage-line);
}
dt {
  font-weight: 700;
}
.tv .mini {
  width: 320px;
  height: 160px;
}
.tv .towns {
  font-size: clamp(18px, 1.5vw, 30px);
  gap: 5px;
}
.tv .towns span {
  max-width: 24ch;
}
.tv .towns i {
  width: 18px;
  height: 18px;
}
.tv .towns small {
  margin-right: auto;
  color: var(--color-stage-dim);
}
@media (max-width: 760px) {
  .den {
    grid-template-columns: minmax(0, 1fr);
  }
  .fields {
    grid-template-columns: repeat(2, 1fr);
  }
  .foot button {
    flex-direction: column;
    font-size: 15px;
  }
  .foot .main {
    flex: 0 0 96px;
  }
  .heads,
  .good {
    max-width: none;
  }
  .towns span {
    max-width: 9ch;
  }
}
@media (max-height: 460px) {
  .hud {
    padding-block: 2px;
  }
  .good,
  .heads {
    height: 38px;
    flex-direction: row;
    gap: 8px;
  }
  .mini {
    width: 112px;
    height: 56px;
  }
  .foot {
    padding-block: 3px calc(3px + env(safe-area-inset-bottom));
  }
  .foot button {
    flex-direction: row;
    min-height: 44px;
  }
  .who img {
    width: 40px;
    height: 40px;
  }
  .towns li:nth-child(n + 5) {
    display: none;
  }
  .sheet {
    max-height: 78%;
  }
}
</style>
