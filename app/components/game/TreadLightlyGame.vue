<script setup lang="ts">
import { rollCall, type RoundStart } from '~/games/battle'
import { Desert, GOAL, RATE, RUN, THROW, TIME, toward, WORTH, type News } from '~/games/treadlightly/engine'
import { TINKERS, type Setup } from '~/games/treadlightly/room'
import { COATS, SandView } from '~/games/treadlightly/view'

const emit = defineEmits<{ exit: [] }>()
const { playerName, initPlayer } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { roomy } = useBigScreen()

const phase = ref<'setup' | 'count' | 'play' | 'paused' | 'over'>('setup')
const count = ref(3)
const setup = reactive<Setup>({ bots: 1, skill: 0 })
const canvas = ref<HTMLCanvasElement>()
const sides = shallowRef<{ name: string; score: number; pots: number }[]>([])
const left = ref(0)
const said = ref('')
const outcome = ref({ title: '', text: '' })
/** Two people on one keyboard */
const shared = ref(false)

let desert: Desert | undefined, view: SandView | undefined
/** Rounds won by name, because the seats may swap after a dropped connection */
let wins: Record<string, number> = {}
let me = 0, names: string[] = [], frame = 0, last = 0, due = 0
let counter: ReturnType<typeof setInterval> | undefined, saying: ReturnType<typeof setTimeout> | undefined

const { tv, room, open, hosting, left: starts, online, away, behind, relieved, trouble, problem, opening, enter, create, createWithTv, joinPublic, alone: practise, done, order, advance, part, start: startRoom, settle } = useBattle<Setup, number>('treadlightly', {
  begin,
  play({ orders, hands }) {
    if (!desert) return
    for (const [team, computer] of hands ?? []) desert.hand(team, computer)
    for (const [team, value] of orders) desert.lead(team, value)
    desert.step()
  },
  played: () => desert?.tick,
  stop: toSetup,
  changed(room, joined) {
    if (joined) playSfx('ui.click')
    Object.assign(setup, room.setup)
  }
})
const people = computed(() => room.value?.people.length ?? 1)
/** A rematch in a room needs somebody on the other side. */
const ready = computed(() => !room.value || people.value + setup.bots >= 2)

onMounted(() => {
  initPlayer()
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', keyup)
  window.addEventListener('blur', letGo)
  document.addEventListener('visibilitychange', hidden)
  enter(() => ({ ...setup, bots: 0 }))
})
onBeforeUnmount(() => {
  halt()
  clearTimeout(saying)
  window.removeEventListener('keydown', keydown)
  window.removeEventListener('keyup', keyup)
  window.removeEventListener('blur', letGo)
  document.removeEventListener('visibilitychange', hidden)
})
// The computer let go of the keys when it gave your side back, so say again what you hold.
watch(away, (gone) => {
  if (gone) return
  sent = [0, 0]
  steer()
})
watch(setup, ({ bots, skill }) => {
  const now = room.value?.setup
  if (now && hosting.value && (bots !== now.bots || skill !== now.skill)) settle(setup)
})

function start() {
  if (room.value) return startRoom()
  const names = shared.value ? ['Teal', 'Red'] : rollCall([playerName.value], 1, TINKERS)
  practise({ seed: Math.floor(Math.random() * 2147483646) + 1, names, people: shared.value ? 2 : 1, setup: { ...setup }, team: 0, key: '' })
}
function alone(two: boolean) {
  shared.value = two
  wins = {}
  start()
}

function begin(round: RoundStart<Setup>, returning = false) {
  halt()
  if (online.value) shared.value = false
  // The same two again? Then keep counting.
  if (round.names.toSorted().join('\n') !== names.toSorted().join('\n')) wins = {}
  const next = desert = new Desert(round.seed, round.people, round.setup.skill)
  me = round.team
  names = round.names
  said.value = ''
  letGo()
  sent = [0, 0]
  const go = () => {
    phase.value = 'play'
    startSong('treadlightly')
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
  refresh()
  void nextTick(() => {
    if (!canvas.value || desert !== next) return
    view = new SandView(canvas.value, next, names, tv || shared.value ? -1 : me)
    last = performance.now()
    due = 0
    frame = requestAnimationFrame(loop)
  })
}
function halt() {
  desert = undefined
  cancelAnimationFrame(frame)
  clearInterval(counter)
  stopSong()
}

function loop(now: number) {
  if (!desert || !view) return
  frame = requestAnimationFrame(loop)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  if (phase.value === 'play') {
    if (online.value) advance(now, dt * RATE)
    else for (due += dt * RATE; due >= 1; due--) desert.step()
    for (const item of desert.news.splice(0)) heard(item, now)
    refresh()
    if (desert.won !== -1) decide()
  }
  view.draw(now, phase.value === 'over' ? 1 : phase.value === 'count' ? 0 : online.value ? part() : due)
}

/** Does this screen play for this side? */
const ours = (team: number) => !tv && (shared.value || team === me)
function heard(item: News, now: number) {
  if (!view || behind.value) return
  const { type, x, y } = item
  if (type === 'land') {
    view.ring(x, y, 420, now)
    view.words('Clang!', x, y, '#c8622a', now)
  } else if (type === 'grab') view.dust(x, y, now)
  else if (type === 'home') view.words(`+${item.points}`, x, y, COATS[item.team]!, now)
  else if (type === 'shove') view.words('Oof!', x, y, COATS[item.team]!, now)
  if (type !== 'pick' || tv || ours(item.team)) playSfx('treadlightly.' + type)
  if (type === 'caught') say(ours(item.team) && !shared.value ? 'She spat you out. Your pots are still there.' : `She spat ${names[item.team]} out`)
}
function say(text: string) {
  said.value = text
  clearTimeout(saying)
  saying = setTimeout(() => {
    said.value = ''
  }, 2600)
}

function refresh() {
  if (!desert) return
  const seconds = Math.ceil((TIME - desert.tick) / RATE), now = desert.tinkers.map(({ score, pots }, team) => ({ name: !shared.value && ours(team) ? 'You' : names[team]!, score, pots }))
  if (seconds <= 0 && left.value > 0 && desert.won === -1) say('Level! The next pot home wins.')
  left.value = Math.max(0, seconds)
  if (JSON.stringify(now) !== JSON.stringify(sides.value)) sides.value = now
}

function decide() {
  if (!desert || phase.value === 'over') return
  const { won, tinkers } = desert, [a, b] = tinkers.map(({ score }) => score) as [number, number]
  letGo()
  phase.value = 'over'
  stopSong()
  // Two people on one keyboard: somebody won, but we can't say who of them is logged in.
  done({ won: won < 0 || shared.value ? undefined : won === me, score: shared.value ? undefined : [a, b][me] })
  if (won >= 0) wins[names[won]!] = (wins[names[won]!] ?? 0) + 1
  refresh()
  playSfx(won >= 0 && (tv || ours(won)) ? 'treadlightly.won' : 'game.over')
  const [one, two] = names.map(name => wins[name] ?? 0) as [number, number]
  const tally = names[0] !== names[1] && one + two > 1 ? ` Rounds so far: ${names[0]} ${one}, ${names[1]} ${two}.` : ''
  outcome.value = {
    title: won < 0 ? 'Nobody wins' : !shared.value && ours(won) ? 'You win' : `${names[won]} wins`,
    text: won < 0 ? 'Level to the very end. The Landlady keeps the rest.' : `${Math.max(a, b)} points against ${Math.min(a, b)}.${tally}`
  }
}

function toSetup() {
  halt()
  phase.value = 'setup'
}
function pause() {
  if (online.value || phase.value !== 'play') return
  letGo()
  phase.value = 'paused'
  stopSong()
}
function resume() {
  phase.value = 'play'
  startSong('treadlightly')
}
function hidden() {
  if (!document.hidden) return
  letGo()
  pause()
}

// ---------------------------------------------------------------- orders

/** What each side was told last, so an order only goes out when it changes */
let sent = [0, 0]
function tell(team: number, value: number) {
  if (!desert || tv || (phase.value !== 'play' && phase.value !== 'count')) return
  if (value !== THROW) {
    if (sent[team] === value) return
    sent[team] = value
  }
  if (online.value) order(value, true)
  else desert.lead(team, value)
}
// Nobody can move during the count, but a key that is already down counts from the start.
const held = new Set<string>()
const WAYS = [
  { up: 'KeyW', right: 'KeyD', down: 'KeyS', left: 'KeyA', run: 'KeyF', toss: 'KeyG' },
  { up: 'ArrowUp', right: 'ArrowRight', down: 'ArrowDown', left: 'ArrowLeft', run: 'KeyK', toss: 'KeyL' }
]
const KEYS = new Set([...WAYS.flatMap(way => Object.values(way)), 'Space', 'KeyE'])
/** What the finger or the keys say right now */
function steer() {
  const drag = from.value
  if (drag) {
    const far = Math.hypot(drag.dx, drag.dy)
    return tell(me, far < 12 ? 0 : toward(drag.dx, drag.dy) + (far > HURRY ? RUN : 0))
  }
  const wish = (ways: typeof WAYS, also = false) => {
    const on = (key: keyof typeof WAYS[0]) => Number(ways.some(way => held.has(way[key])))
    const dir = toward(on('right') - on('left'), on('down') - on('up'))
    return dir && (on('run') || (also && held.has('Space'))) ? dir + RUN : dir
  }
  if (shared.value) WAYS.forEach((way, team) => tell(team, wish([way])))
  else tell(me, wish(WAYS, true))
}
function keydown(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || phase.value === 'setup' || phase.value === 'over') return
  if (event.code === 'KeyP' || event.code === 'Escape') {
    if (event.repeat) return
    if (phase.value === 'paused') resume()
    else pause()
    return
  }
  if (phase.value === 'paused' || !KEYS.has(event.code)) return
  event.preventDefault()
  if (event.repeat) return
  const thrower = WAYS.findIndex(({ toss }) => toss === event.code)
  if (thrower >= 0 || event.code === 'KeyE') {
    if (phase.value === 'play' && (thrower >= 0 || !shared.value)) tell(shared.value ? thrower : me, THROW)
    return
  }
  held.add(event.code)
  steer()
}
function keyup(event: KeyboardEvent) {
  if (held.delete(event.code)) steer()
}
function letGo() {
  held.clear()
  from.value = undefined
  if (shared.value) WAYS.forEach((_, team) => tell(team, 0))
  else tell(me, 0)
}

/** Put a finger down and drag: a little to walk, further to run. */
const from = ref<{ id: number; x: number; y: number; dx: number; dy: number }>()
const HURRY = 58
function press(event: PointerEvent) {
  if (shared.value || tv || from.value) return
  from.value = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0 }
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function drag(event: PointerEvent) {
  const start = from.value
  if (start?.id !== event.pointerId) return
  const dx = event.clientX - start.x, dy = event.clientY - start.y, far = Math.hypot(dx, dy), most = Math.min(1, 80 / (far || 1))
  from.value = { ...start, dx: dx * most, dy: dy * most }
  steer()
}
function lift(event: PointerEvent) {
  if (from.value?.id !== event.pointerId) return
  from.value = undefined
  steer()
}
const stick = computed(() => {
  const box = canvas.value?.getBoundingClientRect()
  return from.value && box ? { left: from.value.x - box.left + 'px', top: from.value.y - box.top + 'px' } : undefined
})
const clock = computed(() => `${Math.floor(left.value / 60)}:${String(left.value % 60).padStart(2, '0')}`)
</script>

<template>
  <TvLobby v-if="tv && phase === 'setup'" :code="room?.code" :problem="problem" :people="room?.people" :count="people" :inks="COATS" tip="One phone each, for two. The first one in starts the round.">
    <Button v-if="ready" icon="mdi:play" :disabled="room?.running" @click="start">Start on TV</Button>
  </TvLobby>
  <div v-else-if="phase === 'setup'" class="setup" data-on="paper">
    <div class="den">
      <section aria-label="Start a round">
        <h2 v-if="away">Getting you back into your round…</h2>
        <template v-else-if="room">
          <BattleLobby :room="room" slug="treadlightly" title="Tread Lightly" :left="starts" :inks="COATS" rule="Bring home the most pots." />
          <label v-if="hosting && people < 2" class="tick"><input v-model="setup.bots" type="checkbox" :true-value="1" :false-value="0"> Play the computer while I wait</label>
          <div class="go">
            <Button v-if="hosting" size="lg" icon="mdi:play" :disabled="!ready || room.running" @click="start">Start</Button>
          </div>
          <p v-if="room.running" role="status">A round is on. You’re in the next one.</p>
          <p v-else-if="!hosting" role="status">The host starts the round.</p>
          <p v-else-if="people < 2" role="status">Send the code to the other tinker.</p>
        </template>
        <template v-else>
          <h2>Two tinkers, one light sleeper</h2>
          <div class="go">
            <Button v-if="roomy" size="lg" icon="mdi:keyboard" @click="alone(true)">Two on this keyboard</Button>
            <Button :size="roomy ? undefined : 'lg'" :variant="roomy ? 'line' : undefined" icon="mdi:account-multiple-plus" :disabled="opening" @click="create({ ...setup, bots: 0 })">{{ opening ? 'Opening room…' : 'Two phones or computers' }}</Button>
            <Button v-if="roomy" variant="line" icon="mdi:television" :disabled="opening" @click="createWithTv({ ...setup, bots: 0 })">Laptop and TV</Button>
            <Button variant="line" icon="mdi:robot" @click="alone(false)">Against the computer</Button>
          </div>
        </template>
        <fieldset v-if="!away && hosting && (!room || setup.bots)">
          <legend>The computer is</legend>
          <label v-for="(name, i) in ['Easy-going', 'Sly']" :key="name" class="tick"><input v-model="setup.skill" type="radio" name="skill" :value="i"> {{ name }}</label>
        </fieldset>
        <p v-if="problem || trouble" class="problem" role="alert">{{ problem || trouble }}</p>
      </section>
      <section class="rules" aria-label="How it works">
        <ul>
          <li><b>Fetch pots.</b> Walk over copper pots to pick them up, and bring them to the rock with your awning.</li>
          <li><b>Carry more, earn more.</b> <span class="worth"><span v-for="(points, pots) in WORTH.slice(1)" :key="pots">{{ pots + 1 }} → <strong>{{ points }}</strong></span></span></li>
          <li><b>She hears you.</b> The Landlady lives under the sand and goes for the loudest sound. Running is loud, and so is a stack of pots. Standing still makes no sound, and neither does walking on rock.</li>
          <li><b>When the sand swells, run.</b> She grabs everyone in the red circle and spits them out at home, without their pots. With three pots or more you’re too slow to get away from right above her, so watch her coming.</li>
          <li><b>Throw a pot.</b> It lands with a clang. Preferably next to the other tinker.</li>
        </ul>
        <p class="dim">First to {{ GOAL }} points, or the most after two minutes.</p>
        <dl v-if="roomy">
          <div><dt :style="{ background: COATS[0] }">Teal</dt><dd><kbd>W A S D</kbd> walk <kbd>F</kbd> run <kbd>G</kbd> throw</dd></div>
          <div><dt :style="{ background: COATS[1] }">Red</dt><dd><kbd>← ↑ ↓ →</kbd> walk <kbd>K</kbd> run <kbd>L</kbd> throw</dd></div>
          <div><dt>On your own</dt><dd>either, or <kbd>Space</kbd> run <kbd>E</kbd> throw</dd></div>
        </dl>
        <p v-else class="dim">Drag to walk, drag further to run.</p>
      </section>
    </div>
  </div>

  <div v-else class="round">
    <div class="hud">
      <p v-for="(side, team) in sides" :key="team" class="side" :class="{ right: team }">
        <i :style="{ background: COATS[team] }" /><span class="name">{{ side.name }}</span> <b>{{ side.score }}</b>
        <span v-if="side.pots" class="arms"><Icon name="mdi:pot" /> {{ side.pots }} <small>= {{ WORTH[side.pots] }}</small></span>
      </p>
      <p class="clock" :class="{ soon: left <= 20 }" role="timer">{{ left || phase === 'over' ? clock : 'Next pot wins' }}</p>
      <button v-if="!online" aria-label="Pause" @click="pause"><Icon name="mdi:pause" /></button>
    </div>
    <div class="sand" @pointerdown="press" @pointermove="drag" @pointerup="lift" @pointercancel="lift" @lostpointercapture="lift">
      <canvas ref="canvas" role="img" aria-label="A desert from above, with two tinkers, copper pots, rocks and a moving hump in the sand" />
      <span v-if="stick" class="stick" :style="stick" aria-hidden="true"><i :style="{ translate: `${from!.dx}px ${from!.dy}px` }" /></span>
      <p class="said" role="status">{{ said }}</p>
      <BattleNotes v-if="!tv && phase === 'play'" :away="away" :behind="behind" :relieved="relieved" :lost="false" :open="!!open" gone="" yours="The computer walked for you while you were away. It’s your turn again." />
      <button v-if="!tv && !shared" class="key toss" aria-label="Throw a pot" :disabled="!sides[me]?.pots" @pointerdown.stop.prevent="tell(me, THROW)" @contextmenu.prevent><Icon name="mdi:pot" /></button>
    </div>
    <CountIn v-if="phase === 'count'" :count="count">
      <p v-if="!tv" class="lead">
        <template v-if="shared"><b :style="{ background: COATS[0] }">Teal</b> has W A S D, F and G. <b :style="{ background: COATS[1] }">Red</b> has the arrows, K and L.</template>
        <template v-else>You wear the <b :style="{ background: COATS[me] }">{{ me ? 'red' : 'teal' }}</b> coat. <span class="keys">Space to run, E to throw.</span><span class="drags">Drag to walk, further to run.</span></template>
      </p>
    </CountIn>
    <PlayCard v-if="phase === 'paused'" title="Paused">
      <p>Hold your breath. She’s still down there.</p>
      <template #actions>
        <Button icon="mdi:play" @click="resume">Keep going</Button>
        <Button variant="line" @click="toSetup">Stop this round</Button>
      </template>
    </PlayCard>
    <PlayCard v-if="phase === 'over'" over :title="outcome.title">
      <p>{{ outcome.text }}</p>
      <template v-if="open" #actions>
        <Button icon="mdi:sword-cross" @click="joinPublic">Next battle</Button>
      </template>
      <template v-else #actions>
        <Button v-if="hosting || tv" icon="mdi:replay" :disabled="!ready" @click="start">Play again</Button>
        <Button variant="line" @click="toSetup">{{ room ? 'Back to the room' : 'Change players' }}</Button>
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
  grid-template-columns: minmax(300px, 400px) minmax(0, 1fr);
  gap: 32px clamp(28px, 5vw, 80px);
  max-width: 1100px;
  margin-inline: auto;
  padding: clamp(18px, 4vw, 56px) max(16px, env(safe-area-inset-right)) 40px max(16px, env(safe-area-inset-left));
}
h2 {
  font-size: clamp(28px, 3vw, 42px);
}
.go {
  display: grid;
  gap: 10px;
  margin: 24px 0 12px;
}
fieldset {
  margin-top: 20px;
}
legend {
  font-weight: 700;
}
.tick {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  margin-right: 22px;
  cursor: pointer;
}
.tick input {
  width: 20px;
  height: 20px;
  accent-color: var(--color-sulphur);
}
.problem {
  margin-top: 16px;
  background: var(--color-paper);
  color: var(--color-ink);
  border-left: 10px solid var(--color-match);
  padding: 10px 14px;
}
.rules ul {
  display: grid;
  gap: 14px;
  max-width: 58ch;
  margin-bottom: 18px;
}
.worth {
  display: inline-flex;
  flex-wrap: wrap;
  column-gap: 16px;
  font-variant-numeric: tabular-nums;
}
.worth strong {
  color: var(--color-sulphur);
}
.dim {
  color: var(--color-stage-dim);
}
dl {
  display: grid;
  gap: 10px;
  margin-top: 22px;
}
dl div {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 14px;
}
dt {
  min-width: 96px;
  padding: 2px 10px;
  border-radius: 4px;
  background: var(--color-stage-panel);
  color: var(--color-paper);
  font-weight: 700;
}
kbd {
  margin-left: 8px;
  padding: 2px 8px;
  border: 1px solid var(--color-stage-line);
  border-radius: 4px;
  background: var(--color-stage-panel);
  font: 700 16px var(--font-label);
}

.round {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
}
.hud {
  display: grid;
  grid-template-columns: 1fr auto 1fr auto;
  align-items: center;
  gap: 12px;
  height: 52px;
  flex: none;
  padding-inline: max(12px, env(safe-area-inset-left)) max(12px, env(safe-area-inset-right));
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.side {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  grid-area: 1 / 1;
}
.side.right {
  grid-area: 1 / 3;
  flex-direction: row-reverse;
}
.side i {
  flex: none;
  width: 16px;
  height: 16px;
  border: 2px solid var(--color-paper);
  border-radius: 50%;
}
.name {
  overflow: hidden;
  text-overflow: ellipsis;
}
.side b {
  font-size: 26px;
}
.arms {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--color-sulphur);
}
.arms small {
  font-size: 16px;
}
.clock {
  grid-area: 1 / 2;
  min-width: 4ch;
  text-align: center;
  font-size: 22px;
  font-weight: 700;
}
.soon {
  color: var(--color-sulphur);
}
.hud button {
  grid-area: 1 / 4;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  font-size: 26px;
  border-radius: 4px;
}
.hud button:hover {
  background: var(--color-stage-panel);
  color: var(--color-sulphur);
}
.sand {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  touch-action: none;
  user-select: none;
  -webkit-touch-callout: none;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
}
.stick {
  position: absolute;
  width: 116px;
  height: 116px;
  margin: -58px 0 0 -58px;
  border: 3px solid var(--color-ink);
  border-radius: 50%;
  display: grid;
  place-items: center;
  pointer-events: none;
  opacity: 0.6;
}
.stick i {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: var(--color-ink);
}
.said {
  position: absolute;
  bottom: 22px;
  left: 50%;
  translate: -50%;
  max-width: calc(100% - 220px);
  padding: 6px 14px;
  background: var(--color-stage);
  border-radius: 4px;
  text-align: center;
  pointer-events: none;
}
.said:empty {
  display: none;
}
.toss {
  position: absolute;
  right: max(16px, env(safe-area-inset-right));
  bottom: max(18px, env(safe-area-inset-bottom));
  width: 84px;
  height: 84px;
  font-size: 40px;
}
.toss:disabled {
  opacity: 0.45;
}
.lead {
  max-width: 44ch;
  text-wrap: balance;
  padding-inline: 16px;
}
.lead b {
  padding: 1px 8px;
  border-radius: 4px;
  color: var(--color-paper);
}
.drags {
  display: none;
}
@media (pointer: fine) {
  .toss {
    display: none;
  }
}
@media (pointer: coarse) {
  .keys {
    display: none;
  }
  .drags {
    display: inline;
  }
}
@media (max-width: 760px) {
  .den {
    grid-template-columns: minmax(0, 1fr);
  }
  .said {
    bottom: 120px;
    max-width: calc(100% - 24px);
  }
  .arms small {
    display: none;
  }
}
</style>
