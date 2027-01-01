<script setup lang="ts">
import { lonely, rollCall, type RoundStart } from '~/games/battle'
import { COATS, portrait } from '~/games/overthetop/art'
import { DIG, FIRE, INVENT, LEAVE, sides, STRING, TRAIN, War, WHISTLE, type News, type Order } from '~/games/overthetop/engine'
import { GENERALS, GENERALS_MOST, type Setup } from '~/games/overthetop/room'
import { BARRAGE, CURTAIN, GASSING, GROUNDS, HELMETS, IDEAS, KINDS, LONG, MINE, MONTH, monthName, POWERS, PURSE, RAID, RATE, ROOM, SLOTS, TANKS, WATER, WILL, WIRE, WIRE_COST } from '~/games/overthetop/rules'
import { TrenchView } from '~/games/overthetop/view'

const emit = defineEmits<{ exit: [] }>()
const { playerName, initPlayer } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { roomy } = useBigScreen()

const ARMIES = ['Blue', 'Red'], LEVELS = ['', 'shallow', 'proper', 'deep']
/** Their buttons: a short name, a picture and a key. */
const GUNS = [
  { id: BARRAGE, name: 'Barrage', icon: 'mdi:bomb', key: 'B' },
  { id: CURTAIN, name: 'Creeping', icon: 'mdi:wave', key: 'C' },
  { id: GASSING, name: 'Gas', icon: 'mdi:weather-fog', key: 'G' },
  { id: MINE, name: 'Mine', icon: 'mdi:pickaxe', key: 'M' },
  { id: RAID, name: 'Plane', icon: 'mdi:airplane', key: 'A' }
]
const phase = ref<'setup' | 'count' | 'play' | 'paused' | 'over'>('setup')
const count = ref(3)
const setup = reactive<Setup>({ ground: 'meadow', bots: 1, skill: 0, together: false })
/** Your own settings, kept while a room shows the host's. */
let mine: Setup | undefined
const canvas = ref<HTMLCanvasElement>()
const mySide = ref(0)
const chosen = ref(-1)
const thinking = ref(false)
const speed = ref(1)
const wire = ref('')
const outcome = ref({ title: '', text: '', line: '', held: '', years: [] as { x: number; year: number }[], fell: [0, 0] })
const faces = shallowRef<string[]>([])

let war: War | undefined, view: TrenchView | undefined
let me = 0, names: string[] = [], frame = 0, last = 0, due = 0, refreshed = 0, said = 0
let counter: ReturnType<typeof setInterval> | undefined
const told = new Set<string>()

/** What the desk shows, read from the war a few times a second. */
const desk = shallowRef(read())
function read() {
  const side = mySide.value, w = war, player = w?.players[me], army = w?.armies[side]
  if (!w || !player || !army) return undefined
  const front = w.front(side), goal = w.front(1 - side), slot = chosen.value, trench = slot >= 0 ? w.trenches[slot] : null
  const ready = tv ? [] : w.ready(me), money = Math.floor(player.money), way = w.way(side)
  // Without a choice the spade goes where it does most good.
  const spade = slot >= 0 ? slot : suggest(w, side), canDig = spade >= 0 && w.canDig(side, spade), wireAt = trench?.side === side ? slot : front
  const aim = slot >= 0 && (slot - front) * way > 0 && trench?.side === 1 - side ? slot : goal
  return {
    ground: [side, 1 - side].map(s => w.holds(s)), hearts: [side, 1 - side].map(s => Math.round(w.armies[s]!.will / WILL * 100)),
    date: monthName(w.month()), money, pay: w.pay(side) / w.crew(side), wind: w.wind * way, truce: w.truce > 0,
    squads: w.count(me), share: w.share(side), men: Math.ceil(ready.reduce((sum, s) => sum + (KINDS[s.kind]!.machine ? 0 : s.men), 0)), tanks: ready.filter(s => KINDS[s.kind]!.machine).length, ready: ready.length,
    troops: KINDS.map((kind, id) => ({ id, ...kind, can: w.canTrain(side, id), queued: player.queue.filter(q => q.kind === id).length, done: player.queue[0]?.kind === id ? 1 - player.queue[0].left / kind.time : 0 })).filter(k => k.can),
    full: w.count(me) >= w.share(side) || player.queue.length >= 4,
    guns: GUNS.filter(({ id }) => POWERS[id]!.idea === undefined || army.ideas[POWERS[id]!.idea!]).map(g => ({ ...g, cost: POWERS[g.id]!.cost, wait: player.wait[g.id]! / (POWERS[g.id]!.wait * w.crew(side)), can: w.canFire(side, g.id, g.id === MINE ? goal : aim) })),
    spade, canDig, digCost: spade >= 0 ? w.digCost(Math.min(SLOTS - 1, spade)) : 0, deeper: spade >= 0 && (w.trenches[spade]?.level ?? 0) > 0,
    wireAt, canWire: w.canWire(side, wireAt), knowsWire: army.ideas[WIRE]!, aim, front,
    canLeave: front !== w.home(side),
    idea: army.idea, ideaDone: army.idea < 0 ? 0 : 1 - army.left / IDEAS[army.idea]!.time,
    ideas: IDEAS.map((idea, id) => ({ id, ...idea, known: army.ideas[id]!, now: w.month() >= idea.from, blocked: idea.after !== undefined && !army.ideas[idea.after] ? IDEAS[idea.after]!.name : '', theirs: w.armies[1 - side]!.ideas[id]! })),
    fresh: IDEAS.filter((_, id) => w.canInvent(side, id)).length,
    about: slot < 0 ? '' : describe(w, side, slot)
  }
}
/** Ahead while there is room, then deeper, then a second line. */
function suggest(w: War, side: number) {
  const front = w.front(side), way = w.way(side), goal = w.front(1 - side)
  if (w.trenches.some(t => t?.side === side && t.work > 0)) return -1
  if (Math.abs(goal - front) > 4) for (let jump = 3; jump > 0; jump--) if (!w.trenches[front + way * jump] && w.canDig(side, front + way * jump)) return front + way * jump
  if (w.canDig(side, front)) return front
  const second = w.behind(side, front)
  if (second >= 0 && Math.abs(front - second) > 2) return front - way * 2
  return second >= 0 && w.canDig(side, second) ? second : -1
}
function describe(w: War, side: number, slot: number) {
  const trench = w.trenches[slot], own = trench?.side === side, kinds = ['Open ground', 'Mud', 'A wood', 'A village', 'Water']
  if (!trench) return `${kinds[w.kind[slot]!]}. ${w.canDig(side, slot) ? 'You can dig here.' : w.kind[slot] === WATER ? 'Nobody can dig here.' : (slot - w.front(side)) * w.way(side) > 0 ? 'Too far, or too close to them.' : 'Nothing here.'}`
  const men = Math.ceil(w.squads.filter(s => s.post === slot && s.side === trench.side && w.inTrench(s)).reduce((sum, s) => sum + s.men, 0))
  const what = slot === w.home(trench.side) ? 'headquarters' : trench.level ? slot === w.front(trench.side) ? 'front trench' : 'trench' : 'digging'
  return [`${own ? 'Your' : 'Their'} ${what}`, trench.level && trench.work ? 'getting deeper' : LEVELS[trench.level], trench.level ? `${men} men` : '', own && trench.level && slot !== w.home(side) ? `room for ${ROOM[trench.level]} squads` : '', trench.wire > 8 ? 'wire' : '', trench.turned < 50 ? 'facing the wrong way' : ''].filter(Boolean).join(', ') + '.'
}

const { tv, room, open, hosting, left, online, away, behind, relieved, trouble, problem, opening, enter, create, createWithTv, joinPublic, done, order, advance, part, start: startRoom, settle } = useBattle<Setup, Order>('overthetop', {
  begin,
  play({ orders, hands }) {
    if (!war) return
    for (const [team, computer] of hands ?? []) war.hand(team, computer)
    for (const [team, what] of orders) war.lead(team, what)
    war.step()
  },
  played: () => war?.tick,
  standing: () => ({ free: lonely(war!.players.map(({ side }) => side), war!.players.map(({ computer }) => computer)), out: false }),
  stop: toSetup,
  changed(room, joined) {
    if (joined) playSfx('ui.click')
    mine ??= { ...setup }
    Object.assign(setup, room.setup)
  }
})
const people = computed(() => room.value?.people.length ?? 1)
const total = computed(() => Math.min(GENERALS_MOST, people.value + setup.bots))
const match = computed(() => {
  const all = sides(total.value, people.value, setup.together), first = all.filter(side => !side).length
  return total.value < 2 ? '' : `${first} against ${total.value - first}`
})

onMounted(() => {
  initPlayer()
  window.addEventListener('keydown', keydown)
  document.addEventListener('visibilitychange', hidden)
  enter(() => ({ ...setup }))
})
onBeforeUnmount(() => {
  halt()
  window.removeEventListener('keydown', keydown)
  document.removeEventListener('visibilitychange', hidden)
})
watch(setup, (next) => {
  const now = room.value?.setup
  if (now && hosting.value && JSON.stringify(now) !== JSON.stringify(next)) settle({ ...next })
})

function start() {
  if (room.value) return startRoom()
  begin({ seed: Math.floor(Math.random() * 2 ** 31), names: rollCall([playerName.value], setup.bots, GENERALS), people: 1, setup: { ...setup }, team: 0, key: '' })
}
function begin(round: RoundStart<Setup>, returning = false) {
  halt()
  const { ground, skill, together } = round.setup, next = war = new War(ground, round.names.length, round.people, round.seed, together, skill)
  me = round.team
  names = round.names
  mySide.value = tv ? 0 : next.players[me]!.side
  chosen.value = -1
  thinking.value = false
  speed.value = 1
  wire.value = ''
  said = 0
  told.clear()
  paint(false)
  desk.value = read()
  const go = () => {
    phase.value = 'play'
    startSong('overthetop')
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
    if (!canvas.value || war !== next) return
    view = new TrenchView(canvas.value, next, tv ? -1 : me, mySide.value)
    last = performance.now()
    due = 0
    frame = requestAnimationFrame(loop)
  })
}
const paint = (steel: boolean) => {
  faces.value = KINDS.map((_, kind) => portrait(kind, mySide.value, steel))
}
function halt() {
  war = undefined
  view = undefined
  fingers.clear()
  drag = undefined
  cancelAnimationFrame(frame)
  clearInterval(counter)
  stopSong()
}

function loop(now: number) {
  if (!war || !view) return
  frame = requestAnimationFrame(loop)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  const runs = phase.value === 'play' && (online.value || !thinking.value)
  if (runs) {
    if (online.value) advance(now, dt * RATE)
    else for (due += dt * RATE * speed.value; due >= 1; due--) war.step()
    for (const item of war.news.splice(0)) heard(item, now)
    gunfire(war)
    coach(war)
    if (wire.value && now - said > 9000) wire.value = ''
    if (war.won >= 0) decide()
  }
  if (now - refreshed > 150) {
    refreshed = now
    desk.value = read()
  }
  const { spade = -1, canDig = false, aim = -1, digCost = 0, money = 0 } = desk.value ?? {}, plays = phase.value === 'play' && !tv
  view.draw(now, online.value ? part() : Math.min(1, due), plays ? chosen.value : -1, plays && chosen.value < 0 && canDig && money >= digCost ? spade : -1, plays && war.tick > 3 * MONTH ? aim : -1)
}

/** A telegram: one line that stays a few seconds. */
function telegram(text: string, sound = true) {
  if (behind.value || wire.value === text) return
  wire.value = text
  said = performance.now()
  if (sound) playSfx('overthetop.telegram')
}
function heard(item: News, now: number) {
  if (!war || !view || behind.value) return
  view.tell(item, now)
  const ours = 'side' in item && item.side === mySide.value && !tv
  if (item.type === 'shell') playSfx('overthetop.shell')
  else if (item.type === 'mine') playSfx('overthetop.mine')
  else if (item.type === 'whistle') playSfx('overthetop.whistle')
  else if (item.type === 'gas') {
    playSfx('overthetop.gas')
    if (!ours && !tv) telegram('Gas! Watch the flag to see where it goes.')
  } else if (item.type === 'plane') playSfx('overthetop.plane')
  else if (item.type === 'truce') {
    playSfx('overthetop.truce')
    telegram('Christmas Eve. Nobody is shooting. Somebody brought a ball.', false)
  } else if (item.type === 'took') {
    playSfx(ours || tv ? 'overthetop.took' : 'overthetop.lost')
    if (tv) telegram(`${ARMIES[item.side]} took a trench.`, false)
    else telegram(ours ? 'We have their trench. It still faces the wrong way, so expect them back.' : 'They took our front trench. Hit back now, before they turn it around!', false)
  } else if (item.type === 'idea') {
    const { name, about } = IDEAS[item.id]!
    if (ours) {
      playSfx('overthetop.idea')
      telegram(`${name}. ${about}`, false)
      if (item.id === HELMETS) paint(true)
    } else telegram(`${tv ? `${ARMIES[item.side]} has something new` : 'They have something new'}: ${name.toLowerCase()}.`)
  } else if (item.type === 'digging' && !ours && !tv) telegram('There is digging under our front trench. Send sappers to find it, or fall back before it blows.')
  else if (item.type === 'found') telegram(ours ? 'Our sappers found their tunnel.' : 'They found our tunnel.')
  else if (item.type === 'shaky') telegram(tv ? `${ARMIES[item.side]} is losing heart.` : ours ? 'Your men are losing heart and shoot badly. Taking a trench helps.' : 'Their men are losing heart. Now is the time to push.')
  else if (item.type === 'dug' && ours) playSfx('overthetop.spade')
}
/** Rifles and machine guns: a sound when somebody near the middle of it shoots. */
function gunfire(w: War) {
  if (behind.value) return
  let rifles = false, gunners = false
  for (const s of w.squads) if (w.tick - s.shot < 2) {
    if (s.kind === 1) gunners = true
    else rifles = true
  }
  if (rifles && Math.random() < 0.3) playSfx('overthetop.rifles')
  if (gunners && Math.random() < 0.25) playSfx('overthetop.gunners')
}
/** What the papers say every January, and a hint when it helps. */
function coach(w: War) {
  const say = (key: string, text: string) => {
    if (told.has(key)) return
    told.add(key)
    telegram(text)
  }
  const year = Math.floor((w.month() + 7) / 12), first = (w.month() + 7) % 12 === 0
  if (w.tick < 60) say('start', tv ? 'August 1914. Everyone says it will be over by Christmas.' : 'August 1914. It will be over by Christmas! Dig ahead first: whoever gets to the middle keeps it.')
  if (first && year === 1) say('1915', 'January 1915. It was not over by Christmas.')
  if (first && year === 2) say('1916', 'January 1916. Both sides plan one big push that will surely end it.')
  if (first && year === 3) say('1917', 'January 1917. The line has hardly moved. It takes something new to break it.')
  if (first && year === 4) say('1918', 'January 1918. Everyone is tired. Tanks, shells and men together can break through now.')
  if (first && year === 5) say('1919', 'January 1919. This should have been over by now.')
  if (tv || phase.value !== 'play') return
  const side = mySide.value, player = w.players[me]!
  if (w.tick > 180 && w.count(me) < Math.min(7, w.share(side) / 3) && player.money > 40) say('men', 'Train riflemen. A trench without men is a ditch.')
  if (w.month() === 3 && w.canInvent(side, 1)) say('ideas', 'Open Ideas. Machine guns and wire will keep them out.')
  if (w.month() === 7) say('push', 'To attack: fire a barrage at their trench, then blow the whistle while their heads are down.')
  if (w.month() === 26 && !w.knows(side, TANKS)) say('tanks', 'There is talk of a machine that drives over trenches. Look under Ideas.')
}

/** The end: who, when, and how little the line moved for years. */
function decide() {
  if (!war || phase.value === 'over') return
  const { won, armies, story } = war, ours = won === mySide.value, months = war.month(), years = Math.floor(months / 12), rest = months % 12
  phase.value = 'over'
  thinking.value = false
  wire.value = ''
  stopSong()
  if (online.value) done()
  playSfx(ours || tv ? 'overthetop.victory' : 'overthetop.defeat')
  const winner = tv ? ARMIES[won] : ours ? 'You' : 'They', middle = (month: number) => (story[Math.min(month, story.length - 1)]![0] + story[Math.min(month, story.length - 1)]![1]) / 2
  const long = [years && `${years} ${years === 1 ? 'year' : 'years'}`, rest && `${rest} ${rest === 1 ? 'month' : 'months'}`].filter(Boolean).join(' and '), crept = Math.round(Math.abs(middle(28) - middle(5)))
  const flip = !tv && mySide.value === 1, x = (i: number) => i / Math.max(1, story.length - 1) * 300, y = (slot: number) => (flip ? SLOTS - 1 - slot : slot) / (SLOTS - 1) * 100
  outcome.value = {
    title: tv ? `${ARMIES[won]} wins` : ours ? 'All of it is yours' : 'They took all of it',
    text: `${winner} took the last trench in ${monthName(months)}, after ${long || 'a few weeks'}.${months > 30 ? ` In all of 1915 and 1916 the front moved ${crept ? `${crept} ${crept === 1 ? 'trench' : 'trenches'}` : 'nowhere'}.` : ''}`,
    // The land between the two front trenches, month by month.
    line: `M${story.map(([a], i) => `${x(i).toFixed(1)} ${y(a).toFixed(1)}`).join('L')}L${story.map(([, b], i) => `${x(i).toFixed(1)} ${y(b).toFixed(1)}`).reverse().join('L')}Z`,
    held: `M0 0L${story.map(([a, b], i) => `${x(i).toFixed(1)} ${y(flip ? b : a).toFixed(1)}`).join('L')}L300 0Z`,
    years: Array.from({ length: 7 }, (_, i) => ({ x: x(5 + i * 12), year: 1915 + i })).filter(mark => mark.x < 290),
    fell: (flip ? [1, 0] : [0, 1]).map(side => Math.round(armies[side]!.fallen))
  }
}

function toSetup() {
  halt()
  if (mine && !room.value) {
    Object.assign(setup, mine)
    mine = undefined
  }
  phase.value = 'setup'
}
function pause() {
  if (!online.value && phase.value === 'play') {
    phase.value = 'paused'
    stopSong()
  }
}
function resume() {
  phase.value = 'play'
  startSong('overthetop')
}
function hidden() {
  if (document.hidden) pause()
}

/** Online, an order takes effect when it comes back from the server. */
function command(what: Order, sound = 'overthetop.order') {
  if (!war || tv || phase.value !== 'play') return false
  if (online.value) order(what, true)
  else if (!war.lead(me, what)) {
    playSfx('overthetop.no')
    return false
  }
  playSfx(sound)
  desk.value = read()
  return true
}
const no = () => void playSfx('overthetop.no')
function train(id: number) {
  const d = desk.value
  if (!d || d.full || d.money < KINDS[id]!.cost) return no()
  command([TRAIN, id])
}
function dig() {
  const d = desk.value
  if (!d?.canDig || d.money < d.digCost) return no()
  if (chosen.value < 0) view?.go(d.spade)
  command([DIG, d.spade], 'overthetop.spade')
}
function string() {
  const d = desk.value
  if (!d?.canWire || d.money < WIRE_COST) return no()
  command([STRING, d.wireAt], 'overthetop.spade')
}
function fire(id: number) {
  const d = desk.value, power = d?.guns.find(g => g.id === id)
  if (!d || !power?.can || power.wait > 0 || d.money < power.cost) return no()
  command([FIRE, id, id === MINE && war ? war.front(1 - mySide.value) : d.aim])
}
function whistle() {
  if (!desk.value?.ready) return no()
  command([WHISTLE])
}
function leave() {
  if (desk.value?.canLeave && command([LEAVE])) telegram('We fell back to the next trench.', false)
}
function invent(id: number) {
  if (command([INVENT, id], 'overthetop.pick') && !online.value) thinking.value = false
}
function choose(slot: number) {
  chosen.value = slot === chosen.value ? -1 : slot
  desk.value = read()
  playSfx('overthetop.pick')
}

// Tap a place to pick it, drag to look around, two fingers or the wheel to zoom. The strip at the bottom jumps.
const fingers = new Map<number, { x: number; y: number }>()
let drag: { x: number; y: number; id: number; moved: boolean; strip: boolean } | undefined
const at = (event: PointerEvent | WheelEvent) => {
  const box = canvas.value!.getBoundingClientRect()
  return { x: event.clientX - box.left, y: event.clientY - box.top }
}
function press(event: PointerEvent) {
  if (!view || phase.value === 'over') return
  const spot = at(event)
  fingers.set(event.pointerId, spot)
  canvas.value!.setPointerCapture(event.pointerId)
  drag = fingers.size > 1 ? undefined : { ...spot, id: event.pointerId, moved: false, strip: view.onStrip(spot.y) }
  if (drag?.strip) view.strip(spot.x)
}
function slide(event: PointerEvent) {
  const before = fingers.get(event.pointerId)
  if (!before || !view) return
  const spot = at(event)
  if (fingers.size === 2) {
    const other = [...fingers].find(([id]) => id !== event.pointerId)![1]
    view.look((spot.x - before.x) / 2, Math.max(20, Math.abs(spot.x - other.x) + Math.abs(spot.y - other.y)) / Math.max(20, Math.abs(before.x - other.x) + Math.abs(before.y - other.y)), (spot.x + other.x) / 2)
  }
  fingers.set(event.pointerId, spot)
  if (!drag || drag.id !== event.pointerId) return
  if (drag.strip) return view.strip(spot.x)
  if (!drag.moved && Math.abs(spot.x - drag.x) < 8) return
  view.look(spot.x - (drag.moved ? before.x : drag.x))
  drag.moved = true
}
function release(event: PointerEvent) {
  fingers.delete(event.pointerId)
  if (!drag || drag.id !== event.pointerId || !view) return
  const { moved, strip } = drag
  drag = undefined
  if (!moved && !strip && !tv && phase.value === 'play') choose(view.slotAt(at(event).x))
}
function drop(event: PointerEvent) {
  fingers.delete(event.pointerId)
  drag = undefined
}
function wheel(event: WheelEvent) {
  if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) view?.look(-event.deltaX)
  else view?.look(0, Math.exp(-event.deltaY * 0.0015), at(event).x)
}
/** After a click with the mouse the button lets go, so Space blows the whistle. */
function letGo(event: MouseEvent) {
  if (event.detail) (document.activeElement as HTMLElement | null)?.blur()
}

function keydown(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || phase.value === 'setup' || phase.value === 'over') return
  const { code } = event, button = (event.target as HTMLElement).closest?.('button, a')
  if (code === 'KeyP' || code === 'Escape') {
    if (phase.value === 'paused') resume()
    else if (code === 'Escape' && thinking.value) thinking.value = false
    else if (code === 'Escape' && chosen.value >= 0) chosen.value = -1
    else pause()
    return
  }
  if (phase.value !== 'play' || tv) return
  if (code === 'KeyI') {
    thinking.value = !thinking.value
    return
  }
  if (thinking.value) return
  if (code === 'ArrowLeft' || code === 'ArrowRight') {
    event.preventDefault()
    const step = (code === 'ArrowRight' ? 1 : -1) * (mySide.value ? -1 : 1), from = chosen.value < 0 ? desk.value?.front ?? 0 : chosen.value + step
    chosen.value = Math.min(SLOTS - 1, Math.max(0, from))
    desk.value = read()
    view?.go(chosen.value)
    return
  }
  if (event.repeat) return
  if (code === 'Space') {
    if (button) return
    event.preventDefault()
    return whistle()
  }
  const digit = /^Digit([1-8])$/.exec(code)
  if (digit) {
    if (war?.canTrain(mySide.value, Number(digit[1]) - 1)) train(Number(digit[1]) - 1)
    return
  }
  const gun = GUNS.find(({ key }) => code === 'Key' + key)
  if (gun) fire(gun.id)
  else if (code === 'KeyD') dig()
  else if (code === 'KeyW') string()
  else if (code === 'KeyF') leave()
  else if (code === 'KeyX' && !online.value) speed.value = speed.value % 3 + 1
}

/** A small picture of a battlefield for the setup screen. */
function profile(id: string) {
  const { high, kind } = GROUNDS.find(ground => ground.id === id)!, both = (half: number[]) => [...half, ...half.slice(0, -1).reverse()]
  const tops = both(high).map((h, i) => 96 - h * 13 + (both(kind)[i] === WATER ? 14 : both(kind)[i] === 1 ? 5 : 0))
  return { path: `M0 140V${tops[0]}L${tops.map((y, i) => `${(i + 0.5) * LONG / SLOTS / 7} ${y}`).join('L')}L300 ${tops[20]}V140Z`, marks: both(kind).map((kind, i) => ({ kind, x: (i + 0.5) * 300 / SLOTS, y: tops[i]! })).filter(({ kind }) => kind) }
}
const profiles = Object.fromEntries(GROUNDS.map(({ id }) => [id, profile(id)]))
const nameOf = (id: string) => GROUNDS.find(ground => ground.id === id)!
const ink = (i: number) => COATS[sides(Math.max(total.value, open.value ? setup.bots + 1 : 0), people.value, setup.together)[i] ?? 0]![0]
const windIcon = (wind: number) => wind > 0 ? 'mdi:arrow-right-bold' : wind < 0 ? 'mdi:arrow-left-bold' : 'mdi:minus'
</script>

<template>
  <TvLobby v-if="tv && phase === 'setup'" :code="room?.code" :problem="problem" :people="room?.people" :count="room?.people.length ?? 0" :inks="room?.people.map((_, i) => ink(i))">
    <Button v-if="room?.people.length && total >= 2" icon="mdi:play" :disabled="room.running" @click="start">Start on TV</Button>
  </TvLobby>
  <div v-else-if="phase === 'setup'" class="setup" data-on="paper">
    <div class="den">
      <section class="plans" aria-label="War settings">
        <h2 v-if="away">Getting you back into your war…</h2>
        <BattleLobby v-else-if="room" :room="room" slug="overthetop" title="Over the Top" :left="left" :inks="room.people.map((_, i) => ink(i))" rule="Take all the ground to win. There is no clock. Computer generals fill the empty places." />
        <template v-else>
          <h2>Over by Christmas?</h2>
          <p class="tip">Dig to the middle, then hold on. Running at machine guns costs you a company every time. Shells, tunnels and gas win you a trench, and mostly you lose it again. Tanks come in 1916, and then the line slowly gives way. Whoever takes all the ground wins.</p>
        </template>
        <template v-if="!open && !away">
          <fieldset :disabled="!hosting">
            <legend>Computer generals</legend>
            <label class="dial">
              <input v-model.number="setup.bots" type="range" :min="room ? 0 : 1" :max="GENERALS_MOST - 1" aria-label="Computer generals">
              <output>{{ setup.bots }}</output>
            </label>
            <p class="tip">{{ match ? `${match}. ` : '' }}{{ total > 2 ? 'Generals on one side share the trenches and the supplies.' : 'You lead the whole army.' }}</p>
          </fieldset>
          <fieldset :disabled="!hosting">
            <legend>Difficulty</legend>
            <div class="chips">
              <label v-for="(name, i) in ['Easy', 'Fair', 'Hard']" :key="name"><input v-model.number="setup.skill" type="radio" name="skill" :value="i"><span>{{ name }}</span></label>
            </div>
          </fieldset>
          <fieldset v-if="room" :disabled="!hosting">
            <legend>You and your friends</legend>
            <div class="chips">
              <label><input v-model="setup.together" type="radio" name="together" :value="false"><span>Against each other</span></label>
              <label><input v-model="setup.together" type="radio" name="together" :value="true" :disabled="people >= GENERALS_MOST" @change="setup.bots ||= 1"><span>On one side</span></label>
            </div>
          </fieldset>
          <div class="go">
            <Button v-if="hosting" size="lg" icon="mdi:play" :disabled="total < 2 || room?.running" @click="start">Start the war</Button>
            <Button v-if="!room" variant="line" icon="mdi:account-multiple-plus" :disabled="opening" @click="create({ ...setup })">{{ opening ? 'Opening room…' : 'Open a room' }}</Button>
            <Button v-if="!room && roomy" variant="line" icon="mdi:television" :disabled="opening" @click="createWithTv({ ...setup })">Laptop and TV</Button>
            <Button v-if="!room" variant="line" icon="mdi:sword-cross" :disabled="opening" @click="joinPublic">Join a public match</Button>
          </div>
          <p v-if="room?.running" role="status">A war is on. You’re in the next one.</p>
          <p v-else-if="room && !hosting" role="status">The host picks the ground and starts.</p>
          <p v-else-if="total < 2" role="status">You need an opponent. Add a computer general or wait for a friend.</p>
          <p v-else class="tip">There is no clock: a war ends when one side holds everything. Most take 10 to 15 minutes.</p>
        </template>
        <p v-if="problem || trouble" class="problem" role="alert">{{ problem || trouble }}</p>
      </section>

      <fieldset class="grounds" :disabled="!hosting">
        <legend>{{ hosting ? 'Pick the ground' : 'The ground' }}</legend>
        <label v-for="{ id, name, about } in GROUNDS.filter(ground => hosting || ground.id === setup.ground)" :key="id">
          <input v-model="setup.ground" type="radio" name="ground" :value="id">
          <svg viewBox="0 0 300 140" aria-hidden="true">
            <path d="M0 0h300v140H0z" fill="#f4e3b2" />
            <path d="M0 92Q50 62 100 84T210 78T300 84V140H0z" fill="#d6c286" />
            <template v-for="({ kind, x, y }, i) in profiles[id]!.marks" :key="i">
              <path v-if="kind === 3" :d="`M${x - 8} ${y + 2}v-13l8-8 8 8v13z`" fill="#d8402f" />
              <path v-if="kind === 2" :d="`M${x - 6} ${y + 2}l3-26 3 12 4-20 4 34z`" fill="#4f7a38" />
            </template>
            <path :d="profiles[id]!.path" fill="#6b4a31" />
            <template v-for="({ kind, x, y }, i) in profiles[id]!.marks" :key="'w' + i">
              <path v-if="kind === 1 || kind === 4" :d="`M${x - 7} ${y - 2}h14v${kind === 4 ? 6 : 3}h-14z`" fill="#7fa9bd" />
            </template>
            <path d="M4 82V54l14 5-14 5" fill="#3f78d6" stroke="#151a2e" stroke-width="2" /><path d="M296 82V54l-14 5 14 5" fill="#d8402f" stroke="#151a2e" stroke-width="2" />
          </svg>
          <b>{{ name }}</b>
          <small>{{ about.charAt(0).toUpperCase() + about.slice(1) }}</small>
        </label>
      </fieldset>
    </div>
  </div>

  <div v-else class="front" @click="letGo">
    <div class="hud">
      <p v-for="(side, i) in [mySide, 1 - mySide]" :key="side" class="army" :class="{ theirs: i }">
        <span>{{ tv ? ARMIES[side] : i ? 'Them' : 'You' }}</span>
        <span class="heart" title="Heart: men and trenches lost take it away. Without it an army fights badly."><Icon name="mdi:heart" />{{ desk?.hearts[i] ?? 100 }}<span class="sr-only">% heart</span></span>
        <span class="will" role="img" title="Ground held. All of it wins the war." :aria-label="`${ARMIES[side]} holds ${Math.round((desk?.ground[i] ?? 0) * 100)}% of the ground`"><i :style="{ width: (desk?.ground[i] ?? 0) * 100 + '%', background: COATS[side]![0] }" /><b>{{ Math.round((desk?.ground[i] ?? 0) * 100) }}%</b></span>
      </p>
      <p class="date">{{ desk?.date.slice(0, 3) }}<span>{{ desk?.date.slice(3, -5) }}</span> {{ desk?.date.slice(-4) }}</p>
      <p v-if="!tv" class="purse" :title="`Supplies, and ${desk?.pay.toFixed(1)} more every second`"><Icon name="mdi:package-variant-closed" /> <b>{{ desk?.money ?? PURSE }}</b> <span>+{{ desk?.pay.toFixed(0) }}</span><span class="sr-only"> supplies</span></p>
      <p class="wind" :title="'The wind' + (desk?.wind ? desk.wind > 0 ? ' blows towards them' : ' blows towards you' : ' is still')"><Icon name="mdi:weather-windy" /><Icon :name="windIcon(desk?.wind ?? 0)" /><span class="sr-only">{{ desk?.wind ? desk.wind > 0 ? 'Wind towards them' : 'Wind towards you' : 'No wind' }}</span></p>
      <button v-if="!online && !tv" :aria-label="`Speed ${speed}, change`" title="Speed (X)" @click="speed = speed % 3 + 1">{{ speed }}×</button>
      <button v-if="!online" aria-label="Pause" title="Pause (P)" @click="pause"><Icon name="mdi:pause" /></button>
    </div>

    <div class="board">
      <canvas ref="canvas" role="img" :aria-label="`The front: ${nameOf(setup.ground).name}`" @pointerdown="press" @pointermove="slide" @pointerup="release" @pointercancel="drop" @wheel.prevent="wheel" @contextmenu.prevent />
      <p v-if="wire && phase === 'play' && !away && !behind" class="telegram" role="status">{{ wire }}</p>
      <p v-if="chosen >= 0 && desk?.about && phase === 'play'" class="about">{{ desk.about }}</p>
      <BattleNotes v-if="!tv && phase === 'play'" :away="away" :behind="behind" :relieved="relieved" :lost="false" :open="!!open" :alone="!online" gone="" yours="The computer led your men while you were away. They’re yours again." @next="joinPublic()" />
      <section v-if="thinking && desk" class="ideas" aria-label="Ideas">
        <header>
          <h2>Ideas</h2>
          <p>One at a time. {{ online ? 'The war goes on while you read.' : 'The war waits while you read.' }}</p>
          <button aria-label="Close ideas" @click="thinking = false"><Icon name="mdi:close" /></button>
        </header>
        <ul>
          <li v-for="idea in desk.ideas" :key="idea.id" :class="{ known: idea.known, later: !idea.now || idea.blocked }">
            <div>
              <h3>{{ idea.name }}</h3>
              <p>{{ idea.about }}</p>
              <p v-if="idea.theirs && !idea.known" class="warn">They have it already.</p>
            </div>
            <span v-if="idea.known" class="state"><Icon name="mdi:check" /> Done</span>
            <span v-else-if="desk.idea === idea.id" class="state busy"><i :style="{ width: desk.ideaDone * 100 + '%' }" />Busy</span>
            <span v-else-if="!idea.now" class="state">{{ monthName(idea.from) }}</span>
            <span v-else-if="idea.blocked" class="state">After {{ idea.blocked.toLowerCase() }}</span>
            <button v-else :disabled="desk.idea >= 0 || desk.money < idea.cost" @click="invent(idea.id)"><Icon name="mdi:package-variant-closed" /> {{ idea.cost }}</button>
          </li>
        </ul>
      </section>
    </div>

    <div v-if="!tv && desk" class="desk">
      <div class="lists">
        <div class="row" role="group" aria-label="Train">
          <button v-for="kind in desk.troops" :key="kind.id" class="card" :disabled="desk.full || desk.money < kind.cost" :title="`${kind.about} (${kind.id + 1})`" @click="train(kind.id)">
            <img :src="faces[kind.id]" alt="" width="66" height="45">
            <span class="name">{{ kind.name }}</span>
            <span class="cost">{{ kind.cost }}</span>
            <span v-if="kind.queued" class="queued">{{ kind.queued }}<span class="sr-only"> in training</span></span>
            <i v-if="kind.done" class="done" :style="{ width: kind.done * 100 + '%' }" />
          </button>
          <p class="squads" :class="{ full: desk.squads >= desk.share }"><b>{{ desk.squads }}</b>/{{ desk.share }}<br>squads</p>
        </div>
        <div class="row works" role="group" aria-label="Dig and fire">
          <button :disabled="!desk.canDig || desk.money < desk.digCost" title="Dig where the mark is, or where you tapped (D)" @click="dig"><Icon name="mdi:shovel" /><span class="name">{{ desk.deeper ? 'Dig deeper' : 'Dig' }}</span><span class="cost">{{ desk.canDig ? desk.digCost : '–' }}</span></button>
          <button v-if="desk.knowsWire" :disabled="!desk.canWire || desk.money < WIRE_COST" title="Wire in front of this trench (W)" @click="string"><Icon name="mdi:fence" /><span class="name">Wire</span><span class="cost">{{ desk.canWire ? WIRE_COST : '–' }}</span></button>
          <button v-for="gun in desk.guns" :key="gun.id" :class="{ bad: gun.id === GASSING && desk.wind <= 0 }" :disabled="!gun.can || gun.wait > 0 || desk.money < gun.cost" :title="`${POWERS[gun.id]!.name} (${gun.key})${gun.id === GASSING ? desk.wind > 0 ? ', the wind is right' : ', the wind is wrong' : ''}`" @click="fire(gun.id)">
            <Icon :name="gun.icon" /><span class="name">{{ gun.name }}</span><span class="cost">{{ gun.cost }}</span><i v-if="gun.wait > 0" class="wait" :style="{ width: gun.wait * 100 + '%' }" />
          </button>
          <button :disabled="!desk.canLeave" title="Blow up the front trench and go back to the next one (F)" @click="leave"><Icon name="mdi:arrow-u-left-top" /><span class="name">Fall back</span></button>
        </div>
      </div>
      <div class="main">
        <button class="think" :class="{ fresh: desk.fresh && desk.idea < 0 }" :aria-expanded="thinking" title="Ideas (I)" @click="thinking = !thinking">
          <Icon name="mdi:lightbulb-on" /><span>{{ desk.idea >= 0 ? IDEAS[desk.idea]!.name : desk.fresh ? `${desk.fresh} ${desk.fresh === 1 ? 'idea' : 'ideas'}` : 'Ideas' }}</span>
          <i v-if="desk.idea >= 0" class="done" :style="{ width: desk.ideaDone * 100 + '%' }" />
        </button>
        <button class="whistle" :disabled="!desk.ready" title="Everyone in the front trench goes (Space)" @click="whistle">
          <Icon name="mdi:whistle" /><span><b>Over the top!</b><small>{{ desk.ready ? [desk.men && `${desk.men} men`, desk.tanks && `${desk.tanks} ${desk.tanks === 1 ? 'tank' : 'tanks'}`].filter(Boolean).join(', ') : 'Nobody is ready' }}</small></span>
        </button>
      </div>
    </div>

    <CountIn v-if="phase === 'count'" :count="count">
      <p v-if="!tv" class="lead">You lead <b :style="{ background: COATS[mySide]![0] }">the {{ ARMIES[mySide] }} {{ names.length > 2 ? 'squads with a yellow mark' : 'army' }}</b></p>
    </CountIn>
    <PlayCard v-if="phase === 'paused'" title="Paused">
      <dl>
        <div><dt>Tap the ground</dt><dd>Pick a trench, or a place to dig</dd></div>
        <div><dt>Drag, wheel</dt><dd>Look along the front, and zoom</dd></div>
        <div class="key-row"><dt>1 – 8</dt><dd>Train a squad</dd></div>
        <div class="key-row"><dt>D W F</dt><dd>Dig, wire, fall back</dd></div>
        <div class="key-row"><dt>B C G M A</dt><dd>Barrage, creeping barrage, gas, mine, plane</dd></div>
        <div class="key-row"><dt>Space</dt><dd>Blow the whistle</dd></div>
        <div class="key-row"><dt>I, X</dt><dd>Ideas, speed</dd></div>
      </dl>
      <template #actions>
        <Button icon="mdi:play" @click="resume">Keep going</Button>
        <Button variant="line" @click="toSetup">Change ground</Button>
      </template>
    </PlayCard>
    <PlayCard v-if="phase === 'over'" over :title="outcome.title">
      <p>{{ outcome.text }}</p>
      <figure>
        <svg viewBox="0 -2 300 122" role="img" aria-label="Where the front was, month by month">
          <path d="M0 0h300v100H0z" :fill="COATS[tv ? 1 : 1 - mySide]![0]" /><path :d="outcome.held" :fill="COATS[tv ? 0 : mySide]![0]" />
          <path :d="outcome.line" fill="#eec88c" />
          <g v-for="{ x, year } in outcome.years" :key="year"><path :d="`M${x} 0v104`" stroke="#151a2e" stroke-width="1" /><text :x="x + 3" y="116">{{ year }}</text></g>
        </svg>
        <figcaption>The land between the two front trenches</figcaption>
      </figure>
      <p class="fell">{{ outcome.fell[0] }} {{ tv ? 'Blue' : 'of your' }} men and {{ outcome.fell[1] }} {{ tv ? 'Red' : 'of theirs' }} did not come home.</p>
      <template v-if="open" #actions>
        <NextUp />
        <Button variant="line" @click="emit('exit')">Leave</Button>
      </template>
      <template v-else #actions>
        <Button v-if="hosting || tv" icon="mdi:replay" @click="start">Again</Button>
        <Button variant="line" @click="toSetup">{{ room ? 'Back to the room' : 'Change ground' }}</Button>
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
  grid-template-columns: minmax(300px, 400px) 1fr;
  gap: 32px clamp(28px, 4vw, 64px);
  max-width: 1200px;
  margin-inline: auto;
  padding: clamp(18px, 3vw, 40px) max(16px, env(safe-area-inset-right)) 40px max(16px, env(safe-area-inset-left));
}
.den h2 {
  font-size: clamp(28px, 3vw, 42px);
}
.tip {
  margin-top: 10px;
  color: var(--color-stage-dim);
}
.plans fieldset {
  margin-top: 20px;
}
fieldset .tip {
  margin-top: 0;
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
.grounds input {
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
.grounds input:focus-visible + svg {
  outline: 3px solid var(--color-sulphur);
  outline-offset: 2px;
}
.go {
  display: grid;
  gap: 10px;
  margin: 24px 0 12px;
}
.problem {
  margin-top: 12px;
  padding: 10px 14px;
  background: var(--color-paper);
  border-left: 10px solid var(--color-match);
  color: var(--color-ink);
}
.grounds {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  align-content: start;
  gap: 18px 16px;
}
.grounds legend {
  grid-column: 1 / -1;
}
.grounds label {
  position: relative;
}
.grounds svg {
  display: block;
  width: 100%;
  border: 3px solid var(--color-stage-line);
  border-radius: 4px;
}
.grounds label:hover svg {
  border-color: var(--color-stage-dim);
}
.grounds input:checked + svg {
  border-color: var(--color-sulphur);
}
.grounds input:checked ~ b {
  color: var(--color-sulphur);
}
.grounds b,
.grounds small {
  display: block;
}
.grounds small {
  color: var(--color-stage-dim);
  font-size: 16px;
  line-height: 1.3;
}

.front {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
}
button {
  border-radius: 4px;
}
.hud {
  display: flex;
  flex: none;
  align-items: center;
  gap: 6px 16px;
  min-height: 48px;
  padding-inline: max(12px, env(safe-area-inset-left)) max(12px, env(safe-area-inset-right));
  white-space: nowrap;
}
.army {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 10px;
}
.theirs {
  flex-direction: row-reverse;
}
.will {
  display: flex;
  flex: 1;
  position: relative;
  min-width: 40px;
  height: 22px;
  overflow: hidden;
  background: var(--color-stage-panel);
  border-radius: 2px;
}
.theirs .will {
  justify-content: flex-end;
}
.will i {
  transition: width 0.3s;
}
.will b {
  position: absolute;
  inset: 0 8px;
  font: 700 16px/22px var(--font-label);
  font-variant-numeric: tabular-nums;
}
.theirs .will b {
  text-align: right;
}
.heart {
  display: flex;
  align-items: center;
  gap: 3px;
  color: var(--color-stage-dim);
  font-variant-numeric: tabular-nums;
}
.date {
  order: 1;
  min-width: 9.5em;
  font-weight: 700;
  text-align: center;
}
.hud .army.theirs {
  order: 2;
}
.purse,
.wind,
.hud button {
  order: 3;
}
.purse,
.wind {
  display: flex;
  align-items: center;
  gap: 5px;
  font-variant-numeric: tabular-nums;
}
.purse b {
  min-width: 2.2em;
  color: var(--color-sulphur);
  font-size: 21px;
}
.purse span {
  color: var(--color-stage-dim);
}
.wind {
  gap: 2px;
  font-size: 21px;
}
.hud button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  font-size: 24px;
  font-weight: 700;
}
.hud button:nth-last-child(2) {
  font-size: 18px;
}
.hud button:hover {
  background: var(--color-stage-panel);
  color: var(--color-sulphur);
}

.board {
  position: relative;
  flex: 1;
  min-height: 0;
  user-select: none;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}
.telegram {
  position: absolute;
  top: 12px;
  left: 50%;
  translate: -50%;
  width: max-content;
  max-width: min(620px, calc(100% - 24px));
  padding: 8px 16px;
  background: var(--color-paper);
  border-left: 8px solid var(--color-match);
  color: var(--color-ink);
  line-height: 1.3;
  pointer-events: none;
}
.about {
  position: absolute;
  bottom: 42px;
  left: 8px;
  max-width: calc(100% - 16px);
  padding: 4px 12px;
  background: var(--color-stage);
  border-radius: 4px;
  color: var(--color-stage-text);
  font-size: 16px;
  line-height: 1.3;
  pointer-events: none;
}

.desk {
  display: flex;
  flex: none;
  gap: 10px;
  padding: 8px max(10px, env(safe-area-inset-right)) max(8px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
}
.lists {
  display: grid;
  flex: 1;
  gap: 8px;
  min-width: 0;
}
.row {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
}
.row button,
.main button {
  position: relative;
  flex: none;
  overflow: hidden;
  background: var(--color-stage-panel);
  color: var(--color-stage-text);
}
.row button:hover:enabled,
.think:hover {
  background: var(--color-stage-line);
}
.row button:disabled {
  color: var(--color-stage-dim);
}
.row button:disabled img,
.row button:disabled .iconify {
  opacity: 0.45;
}
.card {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: end;
  width: 124px;
  padding: 3px 8px 5px;
  text-align: left;
}
.card img {
  grid-column: 1 / -1;
  justify-self: center;
  height: 45px;
  pointer-events: none;
}
.name {
  font: 600 16px/1.1 var(--font-label);
  white-space: nowrap;
}
.cost {
  color: var(--color-sulphur);
  font: 700 16px/1.1 var(--font-label);
  font-variant-numeric: tabular-nums;
}
button:disabled .cost {
  color: inherit;
}
.queued {
  position: absolute;
  top: 4px;
  right: 4px;
  min-width: 22px;
  padding-inline: 5px;
  background: var(--color-sulphur);
  border-radius: 2px;
  color: var(--color-ink);
  font-size: 16px;
  font-weight: 700;
  line-height: 22px;
  text-align: center;
}
.done,
.wait {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 4px;
  background: var(--color-sulphur);
}
.wait {
  background: var(--color-match);
}
.squads {
  align-self: center;
  padding-inline: 8px;
  color: var(--color-stage-dim);
  font: 600 16px/1.2 var(--font-label);
  text-align: center;
}
.squads b {
  color: var(--color-stage-text);
}
.squads.full b {
  color: var(--color-sulphur);
}
.works button {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 46px;
  padding-inline: 12px;
}
.works .iconify {
  font-size: 22px;
}
.works .bad:enabled .iconify {
  color: #ff8f7f;
}
.main {
  display: grid;
  flex: none;
  grid-template-rows: auto 1fr;
  gap: 8px;
  width: 230px;
}
.think {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 46px;
  padding-inline: 14px;
  font-weight: 700;
  text-align: left;
}
.think span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.main .iconify {
  flex: none;
  font-size: 24px;
}
.main .fresh {
  background: var(--color-sulphur);
  color: var(--color-ink);
}
.main .whistle {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 6px 14px;
  background: var(--color-match);
  color: var(--color-paper);
  text-align: left;
}
.main .whistle:hover:enabled {
  background: #b92217;
}
.main .whistle:disabled {
  background: var(--color-stage-panel);
  color: var(--color-stage-dim);
}
.whistle .iconify {
  font-size: 32px;
}
.whistle b {
  display: block;
  font: 400 18px/1.15 var(--font-display);
}
.whistle small {
  font-size: 16px;
  line-height: 1.2;
}

.ideas {
  position: absolute;
  inset: 0;
  z-index: 2;
  overflow-y: auto;
  padding: 14px max(14px, env(safe-area-inset-right)) 20px max(14px, env(safe-area-inset-left));
  background: var(--color-stage);
  color: var(--color-stage-text);
  user-select: text;
}
.ideas header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 16px;
  padding-right: 52px;
}
.ideas h2 {
  font-size: 30px;
}
.ideas header p,
.ideas li p {
  color: var(--color-stage-dim);
}
.ideas header button {
  position: absolute;
  top: 10px;
  right: 10px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  font-size: 26px;
}
.ideas ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 8px;
  margin-top: 12px;
}
.ideas li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  background: var(--color-stage-panel);
  border-radius: 4px;
}
.ideas h3 {
  font: 700 18px/1.2 var(--font-body);
  letter-spacing: 0;
}
.ideas li p {
  font-size: 16px;
  line-height: 1.3;
}
.ideas .warn {
  color: #ff8f7f;
}
.ideas li button {
  display: flex;
  flex: none;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding-inline: 14px;
  background: var(--color-sulphur);
  color: var(--color-ink);
  font-weight: 700;
}
.ideas li button:disabled {
  background: var(--color-stage-line);
  color: var(--color-stage-dim);
}
.state {
  position: relative;
  flex: none;
  max-width: 8em;
  padding: 6px 0;
  color: var(--color-stage-dim);
  font-size: 16px;
  line-height: 1.2;
  text-align: right;
}
.known .state {
  color: #8ed04b;
}
.later h3 {
  color: var(--color-stage-dim);
}
.busy {
  min-width: 90px;
  color: var(--color-sulphur);
}
.busy i {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 4px;
  background: var(--color-sulphur);
}

.lead b {
  padding: 1px 8px;
  border-radius: 4px;
  color: var(--color-paper);
}
dl {
  text-align: left;
}
dl div {
  display: grid;
  grid-template-columns: 140px 1fr;
  gap: 12px;
  padding-block: 5px;
  border-top: 1px solid var(--color-stage-line);
}
dt {
  font-weight: 700;
}
figure {
  margin: 14px 0 8px;
}
figure svg {
  display: block;
  width: 100%;
}
figure text {
  fill: var(--color-stage-dim);
  font: 600 11px var(--font-label);
}
figcaption {
  color: var(--color-stage-dim);
  font-size: 16px;
}
@media (hover: none) and (pointer: coarse), (max-height: 480px) {
  .key-row {
    display: none;
  }
}
@media (max-width: 760px) {
  .den {
    grid-template-columns: minmax(0, 1fr);
  }
  .grounds {
    grid-template-columns: repeat(2, 1fr);
  }
  .hud {
    flex-wrap: wrap;
    padding-block: 6px 4px;
  }
  .army {
    flex: 1 1 calc(50% - 8px);
  }
  .hud .army.theirs {
    order: 0;
  }
  .date {
    flex: 1;
    order: 2;
    min-width: 0;
    text-align: left;
  }
  .date span {
    display: none;
  }
  .purse,
  .wind {
    order: 2;
  }
  .hud button {
    height: 36px;
  }
  .desk {
    flex-direction: column;
    gap: 7px;
  }
  .card {
    width: 100px;
    padding-inline: 6px;
  }
  .main {
    grid-template-rows: none;
    grid-template-columns: 2fr 3fr;
    width: auto;
  }
  .think {
    padding-inline: 10px;
  }
}
@media (max-height: 480px) {
  .hud {
    flex-wrap: nowrap;
    min-height: 40px;
    padding-block: 0;
  }
  .hud .army,
  .hud .army.theirs {
    flex: 1;
    order: 0;
  }
  .hud button {
    height: 38px;
  }
  .desk {
    flex-direction: row;
    padding-block: 5px;
  }
  .lists {
    display: flex;
    overflow-x: auto;
    gap: 6px;
    scrollbar-width: none;
  }
  .row {
    flex: none;
    overflow: visible;
  }
  .card {
    height: 58px;
    padding: 2px 6px 3px;
    width: 100px;
  }
  .card img {
    width: auto;
    height: 30px;
  }
  .works button {
    height: 58px;
  }
  .main {
    grid-template-rows: none;
    grid-template-columns: 54px auto;
    width: auto;
  }
  .think span:not(.iconify) {
    display: none;
  }
  .think {
    justify-content: center;
    padding: 0;
  }
  .main .whistle {
    min-height: 0;
  }
  .squads {
    display: none;
  }
}
</style>
