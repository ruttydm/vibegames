<script setup lang="ts">
import { lonely, rollCall, type RoundStart } from '~/games/battle'
import { ATTACK, CHARGE_AT, FIELDS, FORM, GUARD, GUNS, HALT, HORSE, LINE, RATE, sides, SQUARE, WaterlooBattle, type News, type Order, type Regiment } from '~/games/waterloo/engine'
import { lineUp, marchTo, together as inGroup } from '~/games/waterloo/orders'
import { GENERALS, GENERALS_MOST, type Setup } from '~/games/waterloo/room'
import { COATS, heart, WaterlooView, type Preview } from '~/games/waterloo/view'

const emit = defineEmits<{ exit: [] }>()
const { playerName, initPlayer } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { roomy } = useBigScreen()

const ARMIES = ['French', 'Allied']
const phase = ref<'setup' | 'count' | 'play' | 'paused' | 'over'>('setup')
const count = ref(3)
const setup = reactive<Setup>({ field: 'ridge', bots: 1, skill: 0, together: false })
/** Your own settings, kept while a room shows the host's. */
let mine: Setup | undefined
const canvas = ref<HTMLCanvasElement>()
const mySide = ref(0)
const hearts = ref([1, 1])
const lost = ref(false)
const taught = ref(false)
const outcome = ref({ title: '', text: '' })
const chosen = ref<number[]>([])
/** What the footer says about the regiments you picked. */
const report = ref('')
const canSquare = ref<'square' | 'line' | ''>('')

let battle: WaterlooBattle | undefined, view: WaterlooView | undefined
let me = 0, names: string[] = [], frame = 0, last = 0, due = 0, refreshed = 0
let counter: ReturnType<typeof setInterval> | undefined

const { mark } = usePlays()
const { tv, room, open, hosting, left, online, away, behind, relieved, trouble, problem, opening, enter, create, createWithTv, joinPublic, alone, done, order, advance, start: startRoom, settle } = useBattle<Setup, Order[]>('waterloo', {
  begin,
  play({ orders, hands }) {
    if (!battle) return
    for (const [team, computer] of hands ?? []) battle.hand(team, computer)
    for (const [team, list] of orders) battle.lead(team, list)
    battle.step()
  },
  played: () => battle?.tick,
  standing: () => ({ free: lonely(battle!.side, battle!.computer).filter(team => battle!.regiments.some(r => r.owner === team && !r.gone)), out: lost.value }),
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
  const { field, skill, together } = round.setup
  const next = battle = new WaterlooBattle(FIELDS.find(({ id }) => id === field)!, round.names.length, round.people, round.seed, together, skill)
  me = round.team
  names = round.names
  mySide.value = next.side[me]!
  hearts.value = [1, 1]
  lost.value = false
  taught.value = tv || returning
  setTimeout(() => {
    if (battle === next) taught.value = true
  }, 20000)
  choose([])
  const go = () => {
    phase.value = 'play'
    startSong('waterloo')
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
    if (!canvas.value || battle !== next) return
    view = new WaterlooView(canvas.value, next, tv ? -1 : me, mySide.value)
    last = performance.now()
    due = 0
    frame = requestAnimationFrame(loop)
  })
}
function halt() {
  battle = undefined
  fingers.clear()
  drag = undefined
  preview = {}
  cancelAnimationFrame(frame)
  clearInterval(counter)
  stopSong()
}

function loop(now: number) {
  if (!battle || !view) return
  frame = requestAnimationFrame(loop)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  if (phase.value === 'play') {
    if (online.value) advance(now, dt * RATE)
    else for (due += dt * RATE; due >= 1; due--) battle.step()
    for (const item of battle.news.splice(0)) heard(item, now)
    if (now - refreshed > 200 || battle.won !== -1) {
      refreshed = now
      refresh()
    }
    if (battle.won !== -1) decide()
  }
  view.draw(now, chosen.value, preview)
}

let quiet = 0
function heard(item: News, now: number) {
  if (!battle || !view || behind.value) return
  view.tell(item, now)
  const r = battle.regiments[item.id]!
  if (item.type === 'volley' && r.kind === GUNS) playSfx('waterloo.cannon')
  else if (item.type === 'volley' && now > quiet) {
    quiet = now + 90
    playSfx('waterloo.muskets')
  } else if (item.type === 'clash' && r.kind === HORSE) playSfx('waterloo.charge')
  else if (item.type === 'broke') playSfx('waterloo.rout')
}

const alive = (id: number) => {
  const r = battle?.regiments[id]
  return !!r && !r.gone && !r.routing && r.owner === me
}
const picked = () => chosen.value.filter(alive).map(id => battle!.regiments[id]!)
function choose(ids: number[]) {
  chosen.value = ids.filter(alive)
  describe()
}
function describe() {
  const group = picked(), foot = group.filter(r => r.kind <= GUARD)
  canSquare.value = foot.length ? foot.some(r => r.shape !== SQUARE) ? 'square' : 'line' : ''
  if (!group.length) {
    report.value = ''
    return
  }
  const [r] = group as [Regiment], men = Math.ceil(group.reduce((sum, { men }) => sum + men, 0))
  const mood = (r: Regiment) => r.melee ? 'fighting hand to hand' : r.nerve < 35 ? 'close to running' : r.shape === SQUARE ? 'in square' : r.speed > 2 ? 'marching' : battle!.target(r) ? 'firing' : 'ready'
  report.value = group.length > 1 ? `${group.length} regiments, ${men} men` : `${['Infantry', 'Guards', 'Cavalry', 'Cannon'][r.kind]}, ${men} men, ${mood(r)}`
}

function refresh() {
  if (!battle) return
  hearts.value = [0, 1].map(side => heart(battle!.strength(side)))
  if (chosen.value.some(id => !alive(id))) chosen.value = chosen.value.filter(alive)
  describe()
  lost.value = !battle.regiments.some(r => r.owner === me && !r.gone)
}

function decide() {
  if (!battle || phase.value === 'over') return
  const won = battle.won === mySide.value, own = battle.regiments.filter(r => r.owner === me), standing = own.filter(r => !r.gone).length
  phase.value = 'over'
  preview = {}
  stopSong()
  if (won && !tv && mySide.value === 0) mark('french')
  done({ won })
  playSfx(won ? 'waterloo.victory' : 'waterloo.defeat')
  const minutes = Math.max(1, Math.round(battle.tick / RATE / 60))
  if (tv) {
    outcome.value = { title: ARMIES[battle.won] + ' victory', text: 'The battle lasted ' + minutes + ' min.' }
    return
  }
  outcome.value = {
    title: won ? 'Victory' : 'Defeat',
    text: `${won ? `The ${ARMIES[1 - mySide.value]} army ran` : 'Your army ran'} after ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}. ${standing} of your ${own.length} regiments ${standing === 1 ? 'is' : 'are'} still on the field.`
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
  startSong('waterloo')
}
function hidden() {
  if (document.hidden) pause()
}

/** Online, an order takes effect when it comes back from the server. */
function command(list: Order[]) {
  if (!battle || !list.length || (phase.value !== 'play' && phase.value !== 'count')) return
  taught.value = true
  if (online.value) order(list.slice(0, 16), true)
  else battle.lead(me, list)
  playSfx('waterloo.order')
}
const attack = (foe: Regiment) => command(picked().map(r => [ATTACK, r.id, foe.id]))
function charge() {
  if (!battle) return
  // Everyone at whoever they were fighting, or else at the closest.
  command(picked().filter(r => r.kind !== GUNS).flatMap((r) => {
    let foe = battle!.regiments[r.foe], least = foe ? 0 : Infinity
    for (const other of battle!.regiments) {
      if (other.side === r.side || other.gone || other.routing) continue
      const gap = battle!.gap(r, other)
      if (gap < least) [foe, least] = [other, gap]
    }
    return foe ? [[CHARGE_AT, r.id, foe.id]] : []
  }))
}
const reshape = () => command(picked().filter(r => r.kind <= GUARD).map(r => [FORM, r.id, canSquare.value === 'square' ? SQUARE : LINE]))
const stand = () => command(picked().map(r => [HALT, r.id]))
function gather(...kinds: number[]) {
  if (!battle) return
  choose(battle.regiments.filter(r => !kinds.length || kinds.includes(r.kind)).map(r => r.id))
  playSfx('waterloo.pick')
}

// One finger or the mouse gives orders; two fingers, the wheel or the middle button move the view.
const fingers = new Map<number, { x: number; y: number }>()
let drag: { x: number; y: number; id: number; grabbed?: Regiment; moved: boolean; line: boolean; pan: boolean } | undefined
let preview: Preview = {}, tapped = { id: -1, at: 0 }

const spot = (event: PointerEvent | WheelEvent) => {
  const box = canvas.value!.getBoundingClientRect()
  return { x: event.clientX - box.left, y: event.clientY - box.top }
}
function press(event: PointerEvent) {
  if (!view || (phase.value !== 'play' && phase.value !== 'count')) return
  const at = spot(event)
  fingers.set(event.pointerId, at)
  canvas.value!.setPointerCapture(event.pointerId)
  if (fingers.size > 1) {
    drag = undefined
    preview = {}
    return
  }
  const touch = event.pointerType !== 'mouse', right = event.button === 2
  const grabbed = right || event.button === 1 ? undefined : view.pick(at.x, at.y, mySide.value, me, touch ? 30 : 16)
  drag = { ...at, id: event.pointerId, grabbed, moved: false, line: (touch || right) && picked().length > 0, pan: event.button === 1 }
}
function slide(event: PointerEvent) {
  const before = fingers.get(event.pointerId)
  if (!before || !view) return
  const at = spot(event)
  if (fingers.size === 2) {
    const other = [...fingers].find(([id]) => id !== event.pointerId)![1]
    const factor = Math.hypot(at.x - other.x, at.y - other.y) / Math.max(20, Math.hypot(before.x - other.x, before.y - other.y))
    view.look((at.x + other.x) / 2, (at.y + other.y) / 2, factor, (at.x - before.x) / 2, (at.y - before.y) / 2)
  }
  fingers.set(event.pointerId, at)
  if (!drag || drag.id !== event.pointerId) return
  if (drag.pan) return view.look(0, 0, 1, at.x - before.x, at.y - before.y)
  if (!drag.moved && Math.hypot(at.x - drag.x, at.y - drag.y) < 9) return
  if (!drag.moved && drag.grabbed && !chosen.value.includes(drag.grabbed.id)) choose([drag.grabbed.id])
  drag.moved = true
  preview = plan(at)
}
/** What letting go here would do. */
function plan(at: { x: number; y: number }): Preview {
  if (!drag || !view) return {}
  const group = picked()
  if (drag.grabbed) {
    if (!group.length) return {}
    const [x, y] = view.where(at.x, at.y), foe = view.pick(at.x, at.y, 1 - mySide.value, -1, 14)
    const from: [number, number] = [group.reduce((sum, r) => sum + r.x, 0) / group.length, group.reduce((sum, r) => sum + r.y, 0) / group.length]
    return foe ? { from, to: [foe.x, foe.y], foe: foe.id } : { from, to: [x, y], places: inGroup(group, x, y) }
  }
  if (drag.line && group.length) return { places: lineUp(group, ...view.where(drag.x, drag.y), ...view.where(at.x, at.y)) }
  return { box: [drag.x, drag.y, at.x, at.y] }
}
function release(event: PointerEvent) {
  fingers.delete(event.pointerId)
  if (!drag || drag.id !== event.pointerId || !view || !battle) return
  const { grabbed, moved, pan } = drag, at = spot(event), result = moved ? plan(at) : {}
  drag = undefined
  preview = {}
  if (pan) return
  if (moved) {
    if (result.foe !== undefined) attack(battle.regiments[result.foe]!)
    else if (result.places) command(marchTo(result.places))
    else if (result.box) choose([...(event.shiftKey ? chosen.value : []), ...view.inBox(result.box, me)])
    return
  }
  if (grabbed) {
    playSfx('waterloo.pick')
    const { id, kind } = grabbed, now = performance.now()
    if (tapped.id === id && now - tapped.at < 350) gather(kind)
    else if (event.shiftKey) choose(chosen.value.includes(id) ? chosen.value.filter(other => other !== id) : [...chosen.value, id])
    else choose(chosen.value.length === 1 && chosen.value[0] === id ? [] : [id])
    tapped = { id, at: now }
    return
  }
  const group = picked()
  if (!group.length) return
  const foe = view.pick(at.x, at.y, 1 - mySide.value, -1, 24)
  if (foe) attack(foe)
  else command(marchTo(inGroup(group, ...view.where(at.x, at.y))))
}
function drop(event: PointerEvent) {
  fingers.delete(event.pointerId)
  drag = undefined
  preview = {}
}
function wheel(event: WheelEvent) {
  const { x, y } = spot(event)
  view?.look(x, y, Math.exp(-event.deltaY * 0.0015))
}

function keydown(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || phase.value === 'setup' || phase.value === 'over') return
  const { code } = event
  if (code === 'KeyP' || code === 'Escape') {
    if (phase.value === 'paused') resume()
    else if (code === 'Escape' && chosen.value.length) choose([])
    else pause()
    return
  }
  const pan: Record<string, [number, number]> = { ArrowUp: [0, 60], ArrowDown: [0, -60], ArrowLeft: [60, 0], ArrowRight: [-60, 0] }
  const act: Record<string, () => void> = {
    Digit1: () => gather(0, GUARD), Digit2: () => gather(HORSE), Digit3: () => gather(GUNS), Digit4: () => gather(), KeyA: () => gather(),
    KeyS: reshape, KeyC: charge, KeyH: stand
  }
  if (pan[code]) {
    event.preventDefault()
    view?.look(0, 0, 1, ...pan[code])
  } else if (act[code] && !event.repeat) act[code]()
}
const mapOf = (id: string) => FIELDS.find(field => field.id === id)!
</script>

<template>
  <TvLobby v-if="tv && phase === 'setup'" :code="room?.code" :problem="problem" :people="room?.people" :count="room?.people.length ?? 0" :inks="sides(total, people, setup.together).map(side => COATS[side]!)">
    <Button v-if="room?.people.length && total >= 2" icon="mdi:play" :disabled="room.running" @click="start">Start on TV</Button>
  </TvLobby>
  <div v-else-if="phase === 'setup'" class="setup" data-on="paper">
    <div class="den">
      <section class="orders" aria-label="Battle settings">
        <h2 v-if="away">Getting you back into your battle…</h2>
        <BattleLobby v-else-if="room" :room="room" slug="waterloo" title="Waterloo" :left="left" :inks="room.people.map((_, i) => COATS[sides(Math.max(total, open ? setup.bots + 1 : 0), people, setup.together)[i]!]!)" rule="The army that keeps its nerve wins. Computer generals fill the empty places." />
        <template v-else>
          <h2>Break their nerve</h2>
          <p class="tip">Regiments run when they have lost too many men too fast. Hit them from the side, ride down their cannon, and form square when the cavalry comes.</p>
        </template>
        <template v-if="!open && !away">
          <fieldset :disabled="!hosting">
            <legend>Computer generals</legend>
            <label class="dial">
              <input v-model.number="setup.bots" type="range" :min="room ? 0 : 1" :max="GENERALS_MOST - 1" aria-label="Computer generals">
              <output>{{ setup.bots }}</output>
            </label>
            <p class="tip">{{ match ? `${match}. ` : '' }}{{ total > 2 ? 'Generals on one side share its regiments.' : 'You lead the whole army.' }}</p>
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
            <Button v-if="hosting" size="lg" icon="mdi:play" :disabled="total < 2 || room?.running" @click="start">Start the battle</Button>
            <Button v-if="!room" variant="line" icon="mdi:account-multiple-plus" :disabled="opening" @click="create({ ...setup })">{{ opening ? 'Opening room…' : 'Open a room' }}</Button>
            <Button v-if="!room && roomy" variant="line" icon="mdi:television" :disabled="opening" @click="createWithTv({ ...setup })">Laptop and TV</Button>
            <Button v-if="!room" variant="line" icon="mdi:sword-cross" :disabled="opening" @click="joinPublic">Join a public match</Button>
          </div>
          <p v-if="room?.running" role="status">A battle is on. You’re in the next one.</p>
          <p v-else-if="room && !hosting" role="status">The host picks the field and starts.</p>
          <p v-else-if="total < 2" role="status">You need an opponent. Add a computer general or wait for a friend.</p>
        </template>
        <p v-if="problem || trouble" class="problem" role="alert">{{ problem || trouble }}</p>
      </section>

      <fieldset class="fields" :disabled="!hosting">
        <legend>{{ hosting ? 'Pick a field' : 'The field' }}</legend>
        <label v-for="{ id, name } in FIELDS.filter(field => hosting || field.id === setup.field)" :key="id">
          <input v-model="setup.field" type="radio" name="field" :value="id">
          <svg viewBox="0 0 1200 800" aria-hidden="true">
            <path d="M0 0h1200v800H0z" fill="#a9c971" />
            <ellipse v-for="([x, y, rx, ry], i) in mapOf(id).hills" :key="'h' + i" :cx="x" :cy="y" :rx="rx" :ry="ry" fill="#d3e49e" stroke="#7f9c4e" stroke-width="8" />
            <path v-if="mapOf(id).bridges" d="M0 385h1200v30H0z" fill="#3f87b3" />
            <path v-for="x in mapOf(id).bridges" :key="x" :d="`M${x - 34} 372h68v56h-68z`" fill="#c99a5b" stroke="#151a2e" stroke-width="6" />
            <ellipse v-for="([x, y, rx, ry], i) in mapOf(id).woods" :key="'w' + i" :cx="x" :cy="y" :rx="rx" :ry="ry" fill="#2f6b3a" />
            <path v-for="([x, y], i) in mapOf(id).farms" :key="'f' + i" :d="`M${x - 34} ${y - 28}h68v56h-68z`" fill="#e4573d" stroke="#151a2e" stroke-width="6" />
          </svg>
          <b>{{ name }}</b>
        </label>
      </fieldset>
    </div>
  </div>

  <div v-else class="match">
    <div class="hud">
      <p v-for="side in [mySide, 1 - mySide]" :key="side" class="army" :class="{ theirs: side !== mySide }">
        <span>{{ tv ? ARMIES[side] : side === mySide ? 'You' : 'Enemy' }}<span v-if="!tv" class="wide">, {{ ARMIES[side] }}</span></span>
        <span class="heart" role="img" :aria-label="`${ARMIES[side]} strength ${Math.round(hearts[side]! * 100)}%`"><i :style="{ width: hearts[side]! * 100 + '%', background: side ? '#e5483d' : '#5b80ea' }" /></span>
      </p>
      <button v-if="!online" aria-label="Pause" @click="pause"><Icon name="mdi:pause" /></button>
    </div>
    <div class="board">
      <canvas ref="canvas" role="img" :aria-label="`Battlefield: ${mapOf(battle?.field.id ?? setup.field).name}`" @pointerdown="press" @pointermove="slide" @pointerup="release" @pointercancel="drop" @wheel.prevent="wheel" @contextmenu.prevent />
      <p v-if="phase === 'play' && !taught && !lost" class="teach">Drag a regiment to move it. Drop it on an enemy to attack.</p>
      <BattleNotes v-if="!tv && phase === 'play'" :away="away" :behind="behind" :relieved="relieved" :lost="lost" :open="!!open" :alone="!online" gone="Your regiments are gone." yours="The computer led your regiments while you were away. They’re yours again." @next="online ? joinPublic() : start()" />
    </div>
    <div v-if="!tv" class="foot">
      <div class="group" role="group" aria-label="Pick regiments">
        <button aria-label="Pick infantry" title="Infantry (1)" @click="gather(0, GUARD)"><svg viewBox="0 0 28 18"><path d="M1 1h26v16H1zM1 1l26 16M27 1L1 17" /></svg></button>
        <button aria-label="Pick cavalry" title="Cavalry (2)" @click="gather(HORSE)"><svg viewBox="0 0 28 18"><path d="M1 1h26v16H1zM27 1L1 17" /></svg></button>
        <button aria-label="Pick cannon" title="Cannon (3)" @click="gather(GUNS)"><svg viewBox="0 0 28 18"><path d="M1 1h26v16H1z" /><circle cx="14" cy="9" r="4" fill="currentColor" stroke="none" /></svg></button>
        <button @click="gather()">All</button>
      </div>
      <p class="report" role="status">{{ report || 'Nothing picked' }}</p>
      <div class="group" role="group" aria-label="Orders">
        <button :disabled="!canSquare" title="Square holds off cavalry (S)" @click="reshape"><Icon :name="canSquare === 'line' ? 'mdi:minus-thick' : 'mdi:square-outline'" /> <span>{{ canSquare === 'line' ? 'Line' : 'Square' }}</span></button>
        <button :disabled="!chosen.length" title="Charge the closest enemy (C)" @click="charge"><Icon name="mdi:sword" /> <span>Charge</span></button>
        <button :disabled="!chosen.length" title="Stand still (H)" @click="stand"><Icon name="mdi:hand-back-right" /> <span>Halt</span></button>
      </div>
    </div>
    <CountIn v-if="phase === 'count'" :count="count">
      <p v-if="!tv" class="lead">You lead <b :style="{ background: COATS[mySide] }">the {{ ARMIES[mySide] }} {{ names.length > 2 ? 'regiments with a white sign' : 'army' }}</b></p>
    </CountIn>
    <PlayCard v-if="phase === 'paused'" title="Paused">
      <dl>
        <div><dt>Drag a regiment</dt><dd>March there, or attack</dd></div>
        <div><dt>Drag open ground</dt><dd>Pick several with the mouse. With a finger or the right button: draw their new line</dd></div>
        <div><dt>1 2 3 4</dt><dd>Infantry, cavalry, cannon, all</dd></div>
        <div><dt>S C H</dt><dd>Square, charge, halt</dd></div>
        <div><dt>Wheel, two fingers</dt><dd>Zoom and move</dd></div>
      </dl>
      <template #actions>
        <Button icon="mdi:play" @click="resume">Keep going</Button>
        <Button variant="line" @click="toSetup">Change field</Button>
      </template>
    </PlayCard>
    <PlayCard v-if="phase === 'over'" over :title="outcome.title">
      <p>{{ outcome.text }}</p>
      <template v-if="open" #actions>
        <NextUp />
        <Button variant="line" @click="emit('exit')">Leave</Button>
      </template>
      <template v-else #actions>
        <Button v-if="hosting || tv" icon="mdi:replay" @click="start">Fight again</Button>
        <Button variant="line" @click="toSetup">{{ room ? 'Back to the room' : 'Change field' }}</Button>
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
.fields input:focus-visible + svg {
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
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  align-content: start;
  gap: 18px 16px;
}
.fields legend {
  grid-column: 1 / -1;
}
.fields label {
  position: relative;
}
.fields svg {
  display: block;
  width: 100%;
  border: 3px solid var(--color-stage-line);
  border-radius: 4px;
}
.fields label:hover svg {
  border-color: var(--color-stage-dim);
}
.fields input:checked + svg {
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
}
.hud,
.foot {
  display: flex;
  align-items: center;
  gap: 16px;
  flex: none;
  padding-inline: max(12px, env(safe-area-inset-left)) max(12px, env(safe-area-inset-right));
}
.hud {
  height: 48px;
}
.army {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 12px;
  white-space: nowrap;
}
.theirs {
  flex-direction: row-reverse;
}
.heart {
  display: flex;
  flex: 1;
  height: 16px;
  background: var(--color-stage-panel);
  border-radius: 2px;
  overflow: hidden;
}
.theirs .heart {
  justify-content: flex-end;
}
.heart i {
  transition: width 0.3s;
}
button {
  border-radius: 4px;
}
.hud button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  font-size: 26px;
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
.board canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}
.teach {
  position: absolute;
  bottom: 14px;
  left: 50%;
  translate: -50%;
  width: max-content;
  max-width: calc(100% - 24px);
  padding: 8px 14px;
  background: var(--color-stage);
  border-radius: 4px;
  text-align: center;
  pointer-events: none;
}
.foot {
  justify-content: space-between;
  min-height: 60px;
  padding-bottom: env(safe-area-inset-bottom);
}
.group {
  display: flex;
  gap: 6px;
}
.group button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 48px;
  height: 46px;
  padding-inline: 12px;
  background: var(--color-stage-panel);
  font-weight: 700;
}
.group button:hover:enabled {
  color: var(--color-sulphur);
}
.group button:disabled {
  opacity: 0.45;
  cursor: default;
}
.group svg {
  width: 28px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
}
.group :deep(.iconify) {
  font-size: 22px;
}
.report {
  overflow: hidden;
  color: var(--color-stage-dim);
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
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
  grid-template-columns: 150px 1fr;
  gap: 12px;
  padding-block: 6px;
  border-top: 1px solid var(--color-stage-line);
}
dt {
  font-weight: 700;
}
@media (max-width: 760px) {
  .den {
    grid-template-columns: minmax(0, 1fr);
  }
  .fields {
    grid-template-columns: repeat(2, 1fr);
  }
  .wide,
  .report {
    display: none;
  }
  .foot {
    flex-wrap: wrap;
    gap: 6px;
    padding-block: 6px;
  }
  .group {
    flex: 1 1 100%;
  }
  .group button {
    flex: 1;
    padding-inline: 6px;
  }
}
@media (max-height: 460px) {
  .teach {
    top: 10px;
    bottom: auto;
    padding-block: 4px;
  }
  .hud {
    height: 40px;
  }
  .foot {
    flex-wrap: nowrap;
    min-height: 50px;
  }
  .group {
    flex: 0 1 auto;
  }
  .group button {
    height: 44px;
    padding-inline: 8px;
  }
}
</style>
