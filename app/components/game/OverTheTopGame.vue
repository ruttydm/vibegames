<script setup lang="ts">
import { lonely, rollCall, type RoundStart } from '~/games/battle'
import { COATS, portrait } from '~/games/overthetop/art'
import { setMood } from '~/games/overthetop/band'
import { BUILD, CHARGING, DIG, FIRE, INVENT, LEAVE, RAZE, sides, STRING, TRAIN, War, WHISTLE, type News, type Order } from '~/games/overthetop/engine'
import { icon, outlook } from '~/games/overthetop/icons'
import { ARMIES, describe, ending, farShot, paper, prize, suggest, telegramFor } from '~/games/overthetop/papers'
import { GENERALS, GENERALS_MOST, type Setup } from '~/games/overthetop/room'
import { BARRAGE, BOMBS, CURTAIN, dark, GASSING, GROUNDS, HELMETS, HIGHEST, IDEAS, KINDS, LANDSHIP, MINE, MONTH, monthName, POWERS, PURSE, RAID, RATE, SHELLING, TANKS, WILL, WIRE, WIRE_COST } from '~/games/overthetop/rules'
import { Teller, type Chapter } from '~/games/overthetop/teller'
import TopIdeas from '~/games/overthetop/TopIdeas.vue'
import TopTown from '~/games/overthetop/TopTown.vue'
import { town } from '~/games/overthetop/town'
import { TrenchView } from '~/games/overthetop/view'

const emit = defineEmits<{ exit: [] }>()
const { playerName, initPlayer } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { roomy } = useBigScreen()

/** Their buttons: a short name, a picture and a key. */
const GUNS = [
  { id: BARRAGE, name: 'Barrage', icon: 'barrage', key: 'B' },
  { id: CURTAIN, name: 'Creeping', icon: 'curtain', key: 'C' },
  { id: GASSING, name: 'Gas', icon: 'gas', key: 'G' },
  { id: MINE, name: 'Mine', icon: 'mine', key: 'M' },
  { id: RAID, name: 'Plane', icon: 'plane', key: 'A' },
  { id: SHELLING, name: 'Big gun', icon: 'biggun', key: 'R' },
  { id: BOMBS, name: 'Airship', icon: 'airship', key: 'Z' }
]
const phase = ref<'setup' | 'count' | 'play' | 'paused' | 'over'>('setup')
const count = ref(3)
const setup = reactive<Setup>({ ground: 'meadow', bots: 1, skill: 0, together: false })
/** Your own settings, kept while a room shows the host's. */
let mine: Setup | undefined
const canvas = ref<HTMLCanvasElement>()
const mySide = ref(0)
const chosen = ref(-1)
/** Which list is open over the battlefield */
const shelf = ref<'' | 'ideas' | 'town'>('')
const speed = ref(1)
const wire = ref('')
/** What the TV tells */
const tale = ref('')
const chapter = shallowRef<Chapter>()
const outcome = shallowRef<ReturnType<typeof ending>>()
const faces = shallowRef<string[]>([])

let war: War | undefined, view: TrenchView | undefined, teller: Teller | undefined
let me = 0, names: string[] = [], frame = 0, last = 0, due = 0, refreshed = 0, said = 0, stormy = 0, hushed = 0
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
  const spade = slot >= 0 ? slot : suggest(w, side), canDig = spade >= 0 && w.canDig(side, spade), wireAt = trench?.side === side ? slot : front, site = slot >= 0 && w.sites[slot]?.side === side ? w.sites[slot]! : undefined
  const ahead = slot >= 0 && (slot - front) * way > 0, aim = ahead && trench?.side === 1 - side ? slot : goal, target = ahead && (w.sites[slot]?.side === 1 - side || trench?.side === 1 - side) ? slot : prize(w, side) < 0 ? goal : prize(w, side), at = (id: number) => id === MINE ? goal : farShot(id) ? target : aim
  return {
    ground: [side, 1 - side].map(s => w.holds(s)), hearts: [side, 1 - side].map(s => Math.round(w.armies[s]!.will / WILL * 100)),
    date: monthName(w.month()), money, pay: w.pay(side) / w.crew(side), wind: w.wind * way, night: dark(w.tick).much > 0.6 || w.truce > 0,
    squads: w.count(me), share: w.share(side), men: Math.ceil(ready.reduce((sum, s) => sum + (KINDS[s.kind]!.machine ? 0 : s.men), 0)), tanks: ready.filter(s => KINDS[s.kind]!.machine).length, ready: ready.length,
    troops: KINDS.map((kind, id) => {
      const first = player.queue.slice(0, w.drills(side)).find(q => q.kind === id)
      return { id, ...kind, cost: w.kindCost(side, id), can: w.canTrain(side, id), queued: player.queue.filter(q => q.kind === id).length, done: first ? 1 - first.left / w.trainTime(side, id) : 0 }
    }).filter(k => k.can),
    full: w.count(me) >= w.share(side) || player.queue.length >= w.desks(side),
    guns: GUNS.filter(({ id }) => POWERS[id]!.idea === undefined || army.ideas[POWERS[id]!.idea!]).map(g => ({ ...g, cost: POWERS[g.id]!.cost, wait: Math.min(1, player.wait[g.id]! / w.powerWait(side, g.id)), at: at(g.id), can: w.canFire(side, g.id, at(g.id)) })),
    spade, canDig, digCost: spade >= 0 ? w.digCost(spade) : 0, deeper: spade >= 0 && (w.trenches[spade]?.level ?? 0) > 0,
    wireAt, canWire: w.canWire(side, wireAt), knowsWire: army.ideas[WIRE]!, aim, front,
    site: site && { slot, kind: site.kind, cost: w.siteCost(side, slot, site.kind), can: w.canBuild(side, slot, site.kind) && w.builders(side) > 0, state: site.work > 0 ? 'Building' : site.level >= HIGHEST ? 'Top level' : w.builders(side) > 0 ? `Level ${site.level + 1}` : 'No builders' },
    // Only worked out while the list is open
    town: shelf.value === 'town' ? town(w, side, slot) : undefined, earns: w.makes(side) / w.crew(side), loan: w.loan(side) / w.crew(side), crews: w.builders(side), free: slot >= 0 && !w.sites[slot] && w.hasPlace(side, slot), going: w.sites.filter(s => s?.side === side && s.work).length,
    canLeave: front !== w.home(side),
    idea: army.idea, ideaDone: army.idea < 0 ? 0 : Math.max(0, 1 - army.left / w.ideaTime(side, army.idea)),
    ideas: IDEAS.map((idea, id) => ({ id, ...idea, cost: w.ideaCost(side, id), known: army.ideas[id]!, now: w.month() >= idea.from, blocked: idea.after !== undefined && !army.ideas[idea.after] ? IDEAS[idea.after]!.name : '', theirs: w.armies[1 - side]!.ideas[id]! })),
    fresh: IDEAS.filter((_, id) => w.canInvent(side, id)).length,
    about: slot < 0 ? '' : describe(w, side, slot)
  }
}
const { tv, room, open, hosting, left, online, away, behind, relieved, trouble, problem, opening, enter, create, createWithTv, joinPublic, alone, done, order, advance, part, start: startRoom, settle } = useBattle<Setup, Order>('overthetop', {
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
  alone({ seed: Math.floor(Math.random() * 2 ** 31), names: rollCall([playerName.value], setup.bots, GENERALS), people: 1, setup: { ...setup }, team: 0, key: '' })
}
function begin(round: RoundStart<Setup>, returning = false) {
  halt()
  const { ground, skill, together } = round.setup, next = war = new War(ground, round.names.length, round.people, round.seed, together, skill)
  me = round.team
  names = round.names
  mySide.value = tv ? 0 : next.players[me]!.side
  chosen.value = -1
  shelf.value = ''
  speed.value = 1
  wire.value = tale.value = ''
  chapter.value = undefined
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
    view.visit = () => playSfx('overthetop.ufo')
    stormy = hushed = -1e6
    setMood('early')
    teller = tv ? new Teller(next) : undefined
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
  view = teller = undefined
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
  const runs = phase.value === 'play' && (online.value || !shelf.value)
  if (runs) {
    if (online.value) advance(now, dt * RATE)
    else for (due += dt * RATE * speed.value; due >= 1; due--) war.step()
    for (const item of war.news.splice(0)) heard(item, now)
    gunfire(war)
    if (teller) film(now)
    else coach(war)
    if (wire.value && now - said > 9000) wire.value = ''
    if (war.won >= 0) decide()
  }
  if (now - refreshed > 150) {
    refreshed = now
    desk.value = read()
    if (runs) conduct(war, now)
  }
  const { spade = -1, canDig = false, aim = -1, digCost = 0, money = 0 } = desk.value ?? {}, plays = phase.value === 'play' && !tv
  view.draw(now, online.value ? part() : Math.min(1, due), plays ? chosen.value : -1, plays && chosen.value < 0 && canDig && money >= digCost ? spade : -1, plays && war.tick > 3 * MONTH ? aim : -1)
}
/** The TV looks where the story is. */
function film(now: number) {
  if (!teller || !view || behind.value) return
  teller.step(now)
  view.shot = teller.shot
  tale.value = teller.line
  chapter.value = teller.chapter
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
  teller?.tell(item, now)
  const ours = 'side' in item && item.side === mySide.value && !tv, { type } = item
  if (type === 'shell' || type === 'guns' || type === 'mine' || type === 'whistle' || type === 'gas' || type === 'plane' || type === 'truce' || type === 'biggun' || type === 'airship' || type === 'wrecked' || type === 'razed' || type === 'burning' || type === 'wreck' || type === 'presents') playSfx(`overthetop.${type}`)
  else if (type === 'took') playSfx(ours || tv ? 'overthetop.took' : 'overthetop.lost')
  else if (type === 'built' && (ours || tv)) playSfx('overthetop.built')
  else if (type === 'dug' && ours) playSfx('overthetop.spade')
  else if (type === 'idea' && ours) {
    playSfx('overthetop.idea')
    if (item.id === HELMETS) paint(true)
  }
  const text = tv ? undefined : telegramFor(item, mySide.value)
  if (text) telegram(text, !['truce', 'took', 'wrecked', 'presents'].includes(type) && !(type === 'idea' && ours))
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
/** What the band should play. A big attack gets Mars, but not for long, and not again straight away. */
function conduct(w: War, now: number) {
  const over = w.squads.filter(s => s.task === CHARGING), machines = over.filter(s => KINDS[s.kind]!.machine).length, year = w.month()
  if (machines && !behind.value) playSfx('overthetop.engine')
  if (now > stormy + 130000 && over.length + machines * 2 >= 6) stormy = now
  // Some nights somebody takes out a harmonica, and plays until the morning.
  const { much, falls } = dark(w.tick)
  if (falls && much > 0.3 && now > hushed + 170000) hushed = now
  setMood(w.truce ? 'christmas' : now < stormy + 15000 ? 'battle' : now < hushed + 46000 ? 'night' : year < 13 ? 'early' : w.armies.some(a => a.ideas[TANKS]) ? 'late' : 'trench')
}
/** What the papers say, and a hint when it helps. */
function coach(w: War) {
  const news = phase.value === 'play' ? paper(w, me) : undefined
  if (!news || told.has(news[0])) return
  told.add(news[0])
  telegram(news[1])
}

function decide() {
  if (!war || phase.value === 'over') return
  phase.value = 'over'
  shelf.value = ''
  wire.value = tale.value = ''
  chapter.value = undefined
  stopSong()
  done({ won: war.won === mySide.value })
  playSfx(war.won === mySide.value || tv ? 'overthetop.victory' : 'overthetop.defeat')
  outcome.value = ending(war, mySide.value, tv)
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
  if (!d || d.full || d.money < (d.troops.find(k => k.id === id)?.cost ?? Infinity)) return no()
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
  // So you see what it does
  if (farShot(id)) view?.go(power.at)
  command([FIRE, id, power.at])
}
function whistle() {
  if (!desk.value?.ready) return no()
  command([WHISTLE])
}
function leave() {
  if (desk.value?.canLeave && command([LEAVE])) telegram('We fell back to the next trench. The men don’t like it.', false)
}
function invent(id: number) {
  if (command([INVENT, id], 'overthetop.pick') && !online.value) shelf.value = ''
}
/** A new building, or a bigger one. The picture goes there, next to the list. */
function raise(slot: number, kind: number) {
  if (slot < 0 || !command([BUILD, slot, kind], 'overthetop.hammer')) return
  const box = canvas.value?.clientWidth ?? 0
  view?.go(slot, shelf.value === 'town' && box >= 900 ? Math.min(740, box * 0.62) : 0)
}
function upgrade() {
  const site = desk.value?.site
  if (!site?.can || desk.value!.money < site.cost) return no()
  raise(site.slot, site.kind)
}
function raze() {
  const site = desk.value?.site
  if (site && command([RAZE, site.slot], 'overthetop.pick')) chosen.value = -1
}
function unfold(which: 'ideas' | 'town') {
  shelf.value = shelf.value === which ? '' : which
  desk.value = read()
  playSfx('overthetop.pick')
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
    else if (code === 'Escape' && shelf.value) shelf.value = ''
    else if (code === 'Escape' && chosen.value >= 0) chosen.value = -1
    else pause()
    return
  }
  if (phase.value !== 'play' || tv) return
  if (code === 'KeyI' || code === 'KeyT') return unfold(code === 'KeyI' ? 'ideas' : 'town')
  if (shelf.value) return
  if (code === 'ArrowLeft' || code === 'ArrowRight') {
    event.preventDefault()
    const step = (code === 'ArrowRight' ? 1 : -1) * (mySide.value ? -1 : 1), from = chosen.value < 0 ? desk.value?.front ?? 0 : chosen.value + step
    chosen.value = Math.min((war?.slots ?? 1) - 1, Math.max(0, from))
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
  const digit = /^Digit([1-9])$/.exec(code)
  if (digit) {
    if (war?.canTrain(mySide.value, Number(digit[1]) - 1)) train(Number(digit[1]) - 1)
    return
  }
  const gun = GUNS.find(({ key }) => code === 'Key' + key)
  if (gun) fire(gun.id)
  else if (code === 'KeyD') dig()
  else if (code === 'KeyW') string()
  else if (code === 'KeyU') upgrade()
  else if (code === 'KeyF') leave()
  else if (code === 'KeyX' && !online.value) speed.value = speed.value % 3 + 1
}

const looks = Object.fromEntries(GROUNDS.map(({ id }) => [id, outlook(id)]))
const nameOf = (id: string) => GROUNDS.find(ground => ground.id === id)!
const ink = (i: number) => COATS[sides(Math.max(total.value, open.value ? setup.bots + 1 : 0), people.value, setup.together)[i] ?? 0]![0]
</script>

<template>
  <TvLobby v-if="tv && phase === 'setup'" class="trenches" :code="room?.code" :problem="problem" :people="room?.people" :count="room?.people.length ?? 0" :inks="room?.people.map((_, i) => ink(i))">
    <Button v-if="room?.people.length && total >= 2" icon="mdi:play" :disabled="room.running" @click="start">Start on TV</Button>
  </TvLobby>
  <div v-else-if="phase === 'setup'" class="trenches setup" data-on="paper">
    <img class="far" :src="looks[setup.ground]" alt="">
    <div class="den">
      <section class="plans panel" aria-label="War settings">
        <h2 v-if="away">Getting you back into your war…</h2>
        <BattleLobby v-else-if="room" :room="room" slug="overthetop" title="Over the Top" :left="left" :inks="room.people.map((_, i) => ink(i))" rule="Take all the ground to win. There is no clock. Computer generals fill the empty places." />
        <template v-else>
          <h2>Over by Christmas?</h2>
          <p class="tip">Dig to the middle, then hold on. Behind your front you build factories, barracks and guns, for years if you like. Tanks come in 1916, and then the line slowly gives way. Whoever takes all the ground wins.</p>
        </template>
        <template v-if="!open && !away">
          <fieldset :disabled="!hosting">
            <legend>Computer generals</legend>
            <label class="dial">
              <input :key="room ? 1 : 0" v-model.number="setup.bots" type="range" :min="room ? 0 : 1" :max="GENERALS_MOST - 1" aria-label="Computer generals">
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
          <p v-else class="tip">A war ends when one side holds everything. Count on 15 to 25 minutes, and longer when you both build.</p>
        </template>
        <p v-if="problem || trouble" class="problem letter" role="alert">{{ problem || trouble }}</p>
      </section>

      <fieldset class="grounds" :disabled="!hosting">
        <legend>{{ hosting ? 'Pick the ground' : 'The ground' }}</legend>
        <label v-for="{ id, name, about } in GROUNDS.filter(ground => hosting || ground.id === setup.ground)" :key="id" class="tile">
          <input v-model="setup.ground" type="radio" name="ground" :value="id">
          <img :src="looks[id]" alt="" width="336" height="160">
          <b>{{ name }}</b>
          <small>{{ about.charAt(0).toUpperCase() + about.slice(1) }}</small>
        </label>
      </fieldset>
    </div>
  </div>

  <div v-else class="trenches front" :class="{ cinema: tv }" @click="letGo">
    <div class="hud">
      <p v-for="(side, i) in [mySide, 1 - mySide]" :key="side" class="army" :class="{ theirs: i }">
        <span>{{ tv ? ARMIES[side] : i ? 'Them' : 'You' }}</span>
        <span class="heart" title="Heart: men and trenches lost take it away. Without it an army fights badly."><img :src="icon('heart')" alt="" width="18" height="18">{{ desk?.hearts[i] ?? 100 }}<span class="sr-only">% heart</span></span>
        <span class="will" role="img" title="Ground held. All of it wins the war." :aria-label="`${ARMIES[side]} holds ${Math.round((desk?.ground[i] ?? 0) * 100)}% of the ground`"><i :style="{ width: (desk?.ground[i] ?? 0) * 100 + '%', background: COATS[side]![0] }" /><b>{{ Math.round((desk?.ground[i] ?? 0) * 100) }}%</b></span>
      </p>
      <p class="date"><i class="sky" :class="{ night: desk?.night }" role="img" :aria-label="desk?.night ? 'Night' : 'Day'" />{{ desk?.date.slice(0, 3) }}<span>{{ desk?.date.slice(3, -5) }}</span> {{ desk?.date.slice(-4) }}</p>
      <p v-if="!tv" class="purse" :title="`Supplies, and ${desk?.pay.toFixed(1)} more every second`"><img :src="icon('money')" alt="" width="36" height="36"><b>{{ desk?.money ?? PURSE }}</b><span>+{{ desk?.pay.toFixed(0) }}</span><span class="sr-only"> supplies</span></p>
      <p class="wind" :title="'The wind' + (desk?.wind ? desk.wind > 0 ? ' blows towards them' : ' blows towards you' : ' is still')"><img v-if="desk?.wind" :src="icon('wind')" alt="" width="36" height="36" :class="{ turned: desk.wind < 0 }"><span class="sr-only">{{ desk?.wind ? desk.wind > 0 ? 'Wind towards them' : 'Wind towards you' : 'No wind' }}</span></p>
      <button v-if="!online && !tv" class="push" :aria-label="`Speed ${speed}, change`" title="Speed (X)" @click="speed = speed % 3 + 1">{{ speed }}×</button>
      <button v-if="!online" class="push" aria-label="Pause" title="Pause (P)" @click="pause"><img :src="icon('pause')" alt="" width="18" height="18"></button>
    </div>

    <div class="board">
      <canvas ref="canvas" role="img" :aria-label="`The front: ${nameOf(setup.ground).name}`" @pointerdown="press" @pointermove="slide" @pointerup="release" @pointercancel="drop" @wheel.prevent="wheel" @contextmenu.prevent />
      <p v-if="wire && phase === 'play' && !away && !behind" class="telegram letter" role="status">{{ wire }}</p>
      <template v-if="tv && phase === 'play' && !behind">
        <div v-if="chapter" :key="chapter.title" class="chapter"><b>{{ chapter.title }}</b><span>{{ chapter.text }}</span></div>
        <p v-if="tale && !chapter" :key="tale" class="tale" role="status">{{ tale }}</p>
      </template>
      <p v-if="chosen >= 0 && desk?.about && phase === 'play' && !shelf" class="about tile">{{ desk.about }}</p>
      <BattleNotes v-if="!tv && phase === 'play'" :away="away" :behind="behind" :relieved="relieved" :lost="false" :open="!!open" :alone="!online" gone="" yours="The computer led your men while you were away. They’re yours again." @next="joinPublic()" />
      <TopIdeas v-if="shelf === 'ideas' && desk" :ideas="desk.ideas" :busy="desk.idea" :done="desk.ideaDone" :money="desk.money" :waits="!online" @close="shelf = ''" @invent="invent" />
      <TopTown v-if="shelf === 'town' && desk?.town" :list="desk.town" :side="mySide" :money="desk.money" :here="desk.free" :earns="desk.earns" :loan="desk.loan" :crews="desk.crews" :waits="!online" @close="shelf = ''" @build="raise" />
    </div>

    <div v-if="!tv && desk" class="desk">
      <div class="lists">
        <div class="row" role="group" aria-label="Train">
          <button v-for="kind in desk.troops" :key="kind.id" class="push card" :class="{ huge: kind.id === LANDSHIP }" :disabled="desk.full || desk.money < kind.cost" :title="`${kind.about} (${kind.id + 1})`" @click="train(kind.id)">
            <img :src="faces[kind.id]" alt="">
            <span class="name">{{ kind.name }}</span>
            <span class="cost">{{ kind.cost }}</span>
            <span v-if="kind.queued" class="queued">{{ kind.queued }}<span class="sr-only"> in training</span></span>
            <i v-if="kind.done" class="done" :style="{ width: kind.done * 100 + '%' }" />
          </button>
          <p class="squads" :class="{ full: desk.squads >= desk.share }"><img :src="icon('squads')" alt="" width="36" height="36"><span><b>{{ desk.squads }}</b>/{{ desk.share }}</span><span>squads</span></p>
        </div>
        <div class="row works" role="group" aria-label="Dig and fire">
          <template v-if="desk.site">
            <button class="push gold" :disabled="!desk.site.can || desk.money < desk.site.cost" title="Make this building bigger (U)" @click="upgrade"><img :src="icon('up')" alt="" width="36" height="36"><span class="name">{{ desk.site.state }}</span><span class="cost">{{ desk.site.can ? desk.site.cost : '–' }}</span></button>
            <button class="push" title="Pull it down. You get a third back" @click="raze"><img :src="icon('raze')" alt="" width="36" height="36"><span class="name">Pull down</span></button>
          </template>
          <button class="push" :disabled="!desk.canDig || desk.money < desk.digCost" title="Dig where the mark is, or where you tapped (D)" @click="dig"><img :src="icon('dig')" alt="" width="36" height="36"><span class="name">{{ desk.deeper ? 'Deeper' : 'Dig' }}</span><span class="cost">{{ desk.canDig ? desk.digCost : '–' }}</span></button>
          <button v-if="desk.knowsWire" class="push" :disabled="!desk.canWire || desk.money < WIRE_COST" title="Wire in front of this trench (W)" @click="string"><img :src="icon('wire')" alt="" width="36" height="36"><span class="name">Wire</span><span class="cost">{{ desk.canWire ? WIRE_COST : '–' }}</span></button>
          <button v-for="gun in desk.guns" :key="gun.id" class="push" :class="{ bad: gun.id === GASSING && desk.wind <= 0 }" :disabled="!gun.can || gun.wait > 0 || desk.money < gun.cost" :title="`${POWERS[gun.id]!.name} (${gun.key})${gun.id === GASSING ? desk.wind > 0 ? ', the wind is right' : ', the wind is wrong' : ''}`" @click="fire(gun.id)">
            <img :src="icon(gun.icon)" alt="" width="36" height="36"><span class="name">{{ gun.name }}</span><span class="cost">{{ gun.cost }}</span><i v-if="gun.wait > 0" class="wait" :style="{ width: gun.wait * 100 + '%' }" />
          </button>
          <button class="push" :disabled="!desk.canLeave" title="Leave the front trench and go back to the next one. It costs heart (F)" @click="leave"><img :src="icon('back')" alt="" width="36" height="36"><span class="name">Fall back</span></button>
        </div>
      </div>
      <div class="main">
        <button class="push think" :class="{ gold: desk.free }" :aria-expanded="shelf === 'town'" title="Build behind the front (T)" @click="unfold('town')">
          <img :src="icon('town')" alt="" width="36" height="36"><span>{{ desk.free ? 'Build here' : desk.going ? `${desk.going} going up` : 'Build' }}</span>
        </button>
        <button class="push think" :class="{ gold: desk.fresh && desk.idea < 0 }" :aria-expanded="shelf === 'ideas'" title="Ideas (I)" @click="unfold('ideas')">
          <img :src="icon('idea')" alt="" width="36" height="36"><span>{{ desk.idea >= 0 ? IDEAS[desk.idea]!.name : desk.fresh ? `${desk.fresh} ${desk.fresh === 1 ? 'idea' : 'ideas'}` : 'Ideas' }}</span>
          <i v-if="desk.idea >= 0" class="done" :style="{ width: desk.ideaDone * 100 + '%' }" />
        </button>
        <button class="push red whistle" :disabled="!desk.ready" title="Everyone in the front trench goes (Space)" @click="whistle">
          <img :src="icon('whistle')" alt="" width="36" height="36"><span><b>Over the top!</b><small>{{ desk.ready ? [desk.men && `${desk.men} men`, desk.tanks && `${desk.tanks} ${desk.tanks === 1 ? 'tank' : 'tanks'}`].filter(Boolean).join(', ') : 'Nobody is ready' }}</small></span>
        </button>
      </div>
    </div>

    <CountIn v-if="phase === 'count'" :count="count">
      <p v-if="!tv" class="lead">You lead <b :style="{ background: COATS[mySide]![0] }">the {{ ARMIES[mySide] }} {{ names.length > 2 ? 'squads with a yellow mark' : 'army' }}</b></p>
    </CountIn>
    <PlayCard v-if="phase === 'paused'" title="Paused">
      <dl>
        <div><dt>Tap the ground</dt><dd>Pick a trench, a building, or a free place</dd></div>
        <div><dt>Drag, wheel</dt><dd>Look along the front, and zoom</dd></div>
        <div class="key-row"><dt>1 – 9</dt><dd>Train a squad</dd></div>
        <div class="key-row"><dt>T, U</dt><dd>Build, make it bigger</dd></div>
        <div class="key-row"><dt>D W F</dt><dd>Dig, wire, fall back</dd></div>
        <div class="key-row"><dt>B C G M</dt><dd>Barrage, creeping barrage, gas, mine</dd></div>
        <div class="key-row"><dt>A R Z</dt><dd>Plane, railway gun, airship</dd></div>
        <div class="key-row"><dt>Space</dt><dd>Blow the whistle</dd></div>
        <div class="key-row"><dt>I, X</dt><dd>Ideas, speed</dd></div>
      </dl>
      <template #actions>
        <Button icon="mdi:play" @click="resume">Keep going</Button>
        <Button variant="line" @click="toSetup">Change ground</Button>
      </template>
    </PlayCard>
    <PlayCard v-if="phase === 'over' && outcome" over :title="outcome.title">
      <p>{{ outcome.text }}</p>
      <figure>
        <svg viewBox="0 -2 300 122" role="img" aria-label="Where the front was, month by month" shape-rendering="crispEdges">
          <path d="M0 0h300v100H0z" :fill="COATS[tv ? 1 : 1 - mySide]![0]" /><path :d="outcome.held" :fill="COATS[tv ? 0 : mySide]![0]" />
          <path :d="outcome.line" fill="#eec88c" />
          <g v-for="{ x, year } in outcome.years" :key="year"><path :d="`M${x} 0v104`" stroke="#1a1326" stroke-width="1" /><text :x="x + 3" y="116">{{ year }}</text></g>
        </svg>
        <figcaption>The land between the two front trenches</figcaption>
      </figure>
      <p>{{ outcome.fell[0] }} {{ tv ? 'Blue' : 'of your' }} men and {{ outcome.fell[1] }} {{ tv ? 'Red' : 'of theirs' }} did not come home.</p>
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

<style src="~/games/overthetop/look.css"></style>
<style scoped>
.setup {
  position: relative;
  height: 100%;
  overflow-y: auto;
  background: var(--px-night);
}
.far {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 100%;
  opacity: 0.38;
  pointer-events: none;
}
.den {
  position: relative;
  display: grid;
  grid-template-columns: minmax(300px, 430px) 1fr;
  align-items: start;
  gap: 24px clamp(20px, 3vw, 44px);
  max-width: 1280px;
  margin-inline: auto;
  padding: clamp(12px, 2vw, 28px) max(12px, env(safe-area-inset-right)) 32px max(12px, env(safe-area-inset-left));
}
.plans {
  padding: 8px 12px 12px;
}
.den h2 {
  font-size: clamp(32px, 3.2vw, 44px);
  line-height: 1.05;
  color: var(--px-gold);
}
.tip {
  margin-top: 10px;
  color: var(--px-dim);
}
.plans fieldset {
  margin-top: 18px;
}
fieldset .tip {
  margin-top: 0;
}
legend {
  margin-bottom: 8px;
  font: 700 23px/1.1 var(--font-display);
  text-shadow: 0 3px 0 var(--px-ink);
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
  background: none;
  appearance: none;
}
.dial input::-webkit-slider-runnable-track {
  height: 12px;
  background: var(--px-ink);
  box-shadow: 0 0 0 3px #6a5ca6;
}
.dial input::-moz-range-track {
  height: 12px;
  background: var(--px-ink);
  box-shadow: 0 0 0 3px #6a5ca6;
}
.dial input::-webkit-slider-thumb {
  width: 24px;
  height: 30px;
  margin-top: -9px;
  appearance: none;
  background: var(--px-gold);
  box-shadow: inset 0 -6px 0 #b06f14, 0 0 0 3px var(--px-ink);
}
.dial input::-moz-range-thumb {
  width: 24px;
  height: 30px;
  border: 0;
  border-radius: 0;
  background: var(--px-gold);
  box-shadow: inset 0 -6px 0 #b06f14, 0 0 0 3px var(--px-ink);
}
.dial input:focus-visible {
  outline: 3px solid var(--px-gold);
}
.dial output {
  min-width: 2ch;
  color: var(--px-gold);
  font-size: 30px;
  text-align: right;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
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
  min-height: 46px;
  padding-inline: 12px;
  border: 6px solid transparent;
  border-image: var(--card) 20 fill / 6px;
}
.chips input:checked + span {
  border-image-source: var(--gold);
  color: var(--px-ink);
}
.chips input:focus-visible + span,
.grounds label:has(input:focus-visible) {
  outline: 3px solid var(--px-gold);
  outline-offset: 2px;
}
.go {
  display: grid;
  gap: 6px;
  margin: 20px 0 10px;
}
.problem {
  margin-top: 12px;
  padding: 4px 10px;
}
.grounds {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  align-content: start;
  gap: 12px;
}
.grounds legend {
  grid-column: 1 / -1;
}
.grounds label {
  position: relative;
  padding-bottom: 6px;
}
.grounds img {
  display: block;
  width: 100%;
  height: auto;
}
.grounds label:hover {
  filter: brightness(1.12);
}
.grounds label:has(:checked) {
  border-image-source: var(--gold);
  color: var(--px-ink);
}
.grounds b,
.grounds small {
  display: block;
  padding-inline: 8px;
}
.grounds b {
  margin-top: 8px;
  font: 700 23px/1.1 var(--font-display);
}
.grounds small {
  color: var(--px-dim);
  font-size: 19px;
}
.grounds label:has(:checked) small {
  color: #4b3410;
}

.front {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--px-night);
}
.hud {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px 14px;
  min-height: 50px;
  padding-inline: max(10px, env(safe-area-inset-left)) max(10px, env(safe-area-inset-right));
  font-size: 22px;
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
  height: 24px;
  overflow: hidden;
  background: var(--px-ink);
  box-shadow: 0 0 0 3px var(--px-ink), 0 0 0 6px #6a5ca6;
}
.theirs .will {
  justify-content: flex-end;
}
.will i {
  box-shadow: inset 0 6px 0 #ffffff40, inset 0 -6px 0 #00000038;
  transition: width 0.3s steps(6);
}
.will b {
  position: absolute;
  inset: 0 8px;
  font: 400 22px/24px var(--font-label);
  text-shadow: 0 2px 0 var(--px-ink);
}
.theirs .will b {
  text-align: right;
}
.heart {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 52px;
}
.date {
  display: flex;
  align-items: center;
  justify-content: center;
  order: 1;
  min-width: 9em;
  white-space: pre;
}
.sky {
  flex: none;
  width: 18px;
  height: 18px;
  margin-right: 10px;
  background: var(--px-gold);
  box-shadow: 0 -3px 0 -3px, inset 0 -4px 0 #e08a1e;
  clip-path: polygon(33% 0, 67% 0, 67% 17%, 83% 17%, 83% 33%, 100% 33%, 100% 67%, 83% 67%, 83% 83%, 67% 83%, 67% 100%, 33% 100%, 33% 83%, 17% 83%, 17% 67%, 0 67%, 0 33%, 17% 33%, 17% 17%, 33% 17%);
}
.sky.night {
  background: #cfd8ff;
  box-shadow: inset 0 -4px 0 #8e9bd6;
  clip-path: polygon(33% 0, 67% 0, 50% 17%, 50% 67%, 100% 67%, 83% 83%, 67% 100%, 33% 100%, 17% 83%, 0 67%, 0 33%, 17% 17%);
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
  gap: 6px;
}
.purse b {
  min-width: 2em;
  color: var(--px-gold);
  font-size: 28px;
  font-weight: 400;
  text-shadow: 0 2px 0 var(--px-ink);
}
.purse > span {
  color: var(--px-dim);
}
.wind {
  min-width: 36px;
}
.turned {
  scale: -1 1;
}
.hud button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  font-size: 24px;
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
  top: 10px;
  left: 50%;
  translate: -50%;
  width: max-content;
  max-width: min(640px, calc(100% - 20px));
  padding: 2px 8px 4px;
  font-size: 21px;
  pointer-events: none;
}
.about {
  position: absolute;
  bottom: 44px;
  left: 8px;
  max-width: min(680px, calc(100% - 16px));
  padding: 2px 8px;
  pointer-events: none;
}
/* The TV tells: one line under the picture, and a card for every chapter */
.cinema .hud {
  min-height: 7vh;
  font-size: clamp(22px, 1.9vw, 44px);
}
.cinema .will {
  height: 1.3em;
}
.cinema .will b {
  font-size: inherit;
  line-height: 1.3em;
}
.tale {
  position: absolute;
  bottom: calc(40px + 3vh);
  left: 50%;
  translate: -50%;
  width: max-content;
  max-width: 84%;
  padding: 0.25em 0.7em 0.35em;
  background: #1a1326e0;
  color: var(--px-paper);
  font-size: clamp(24px, 2.7vw, 64px);
  text-align: center;
  text-wrap: balance;
  animation: type 0.5s steps(8);
}
.chapter {
  position: absolute;
  inset: 0 0 40px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  background: #1a13268c;
  animation: type 0.5s steps(6);
}
.chapter b {
  font: 700 clamp(70px, 13vw, 300px)/0.95 var(--font-display);
  color: var(--px-gold);
  text-shadow: 0 0.045em 0 #b06f14, 0 0.09em 0 var(--px-ink);
}
.chapter span {
  font-size: clamp(26px, 3.2vw, 76px);
  text-shadow: 0 0.1em 0 var(--px-ink);
}
@keyframes type {
  from {
    clip-path: inset(0 100% 0 0);
  }
  to {
    clip-path: inset(0);
  }
}

.desk {
  display: flex;
  flex: none;
  gap: 8px;
  padding: 6px max(8px, env(safe-area-inset-right)) max(6px, env(safe-area-inset-bottom)) max(8px, env(safe-area-inset-left));
}
.lists {
  display: grid;
  flex: 1;
  gap: 4px;
  min-width: 0;
}
.row {
  display: flex;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
}
.row button:disabled .cost {
  color: inherit;
}
.card {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: end;
  column-gap: 8px;
  min-width: 124px;
  padding: 0 4px 2px;
}
.card img {
  grid-column: 1 / -1;
  justify-self: center;
  width: 112px;
  height: 64px;
  margin: -6px -4px 2px;
  pointer-events: none;
}
.name {
  white-space: nowrap;
}
.cost {
  color: var(--px-gold);
  font-size: 22px;
}
.queued {
  position: absolute;
  top: 0;
  right: 0;
  min-width: 24px;
  padding-inline: 5px;
  background: var(--px-gold);
  color: var(--px-ink);
  font-size: 22px;
  line-height: 24px;
  text-align: center;
  text-shadow: none;
}
.done,
.wait {
  position: absolute;
  bottom: -2px;
  left: 0;
  height: 6px;
  background: var(--px-gold);
}
.wait {
  background: #ff6a4a;
}
.squads {
  display: grid;
  flex: none;
  align-content: center;
  justify-items: center;
  padding-inline: 8px;
  color: var(--px-dim);
}
.squads b {
  color: var(--px-paper);
  font-size: 24px;
  font-weight: 400;
}
.squads.full b {
  color: var(--px-gold);
}
.works button {
  display: grid;
  grid-template-columns: 36px auto;
  align-items: center;
  column-gap: 6px;
  height: 52px;
  padding-inline: 2px 6px;
}
.works img {
  grid-row: 1 / 3;
}
.works .name {
  align-self: end;
}
.works .name:last-child {
  grid-row: 1 / 3;
  align-self: center;
}
.works .cost {
  align-self: start;
}
.works .gold .cost {
  color: inherit;
}
.works .bad:enabled .cost {
  color: #ff9b8a;
}
.main {
  display: grid;
  flex: none;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: auto 1fr;
  gap: 4px;
  width: 292px;
}
.think {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 52px;
  overflow: hidden;
}
.think span {
  overflow: hidden;
  line-height: 0.95;
}
.main img {
  flex: none;
}
.whistle {
  display: flex;
  grid-column: 1 / -1;
  align-items: center;
  gap: 12px;
  min-height: 64px;
  padding: 2px 10px;
}
.whistle img {
  width: 54px;
  height: 54px;
}
.whistle b {
  display: block;
  font: 700 25px/1.1 var(--font-display);
  white-space: nowrap;
}
.whistle small {
  font-size: 20px;
}
.lead {
  font-size: 26px;
}
.lead b {
  padding: 2px 10px;
  font-weight: 400;
}
dl {
  text-align: left;
}
dl div {
  display: grid;
  grid-template-columns: 130px 1fr;
  gap: 12px;
  padding-block: 4px;
  border-top: 3px solid var(--px-line);
}
dt {
  color: var(--px-gold);
}
figure {
  margin: 12px 0 8px;
}
figure svg {
  display: block;
  width: 100%;
}
figure text {
  fill: var(--px-dim);
  font: 400 13px var(--font-label);
}
figcaption {
  color: var(--px-dim);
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
    gap: 8px;
  }
  .hud {
    flex-wrap: wrap;
    padding-block: 8px 2px;
  }
  .army {
    flex: 1 1 calc(50% - 8px);
  }
  .hud .army.theirs {
    order: 0;
  }
  .date {
    flex: none;
    order: 2;
    min-width: 0;
  }
  .date span {
    display: none;
  }
  .purse,
  .wind {
    order: 2;
  }
  .purse img,
  .wind img {
    width: 27px;
    height: 27px;
  }
  .hud {
    column-gap: 8px;
  }
  .purse {
    flex: 1;
    justify-content: center;
  }
  .desk {
    flex-direction: column;
    gap: 4px;
  }
  .main {
    grid-template-columns: 1fr 1fr 1.5fr;
    grid-template-rows: none;
    width: auto;
  }
  .think {
    justify-content: center;
    gap: 2px;
    padding-inline: 0;
  }
  .whistle {
    grid-column: auto;
    gap: 6px;
    min-height: 52px;
    padding-inline: 2px;
  }
  .whistle img {
    display: none;
  }
  .whistle span {
    flex: 1;
    text-align: center;
  }
  .whistle b {
    font-size: 21px;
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
    height: 40px;
  }
  .desk {
    flex-direction: row;
    padding-block: 3px;
  }
  .lists {
    display: flex;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .row {
    flex: none;
    overflow: visible;
  }
  .card {
    height: 62px;
    padding-bottom: 0;
  }
  .card img {
    width: auto;
    height: 32px;
    margin-block: -4px 0;
  }
  .works button {
    height: 62px;
  }
  .main {
    grid-template-columns: 50px 50px auto;
    grid-template-rows: none;
    width: auto;
  }
  .think span,
  .whistle img,
  .squads {
    display: none;
  }
  .think {
    justify-content: center;
    min-height: 0;
  }
  .whistle {
    grid-column: auto;
    min-height: 0;
    padding-inline: 6px;
  }
}
</style>
