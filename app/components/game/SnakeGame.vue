<script setup lang="ts">
import { rollCall, type RoundStart } from '~/games/battle'
import { CLOSE_WARNING, DOWN, FIELDS, GHOST, LEFT, RATE, RIGHT, SHEARS, SnakeBattle, SPRINT_OFF, SPRINT_ON, UP, type News } from '~/games/snake/engine'
import { mostBots, place, RIVALS, type Setup } from '~/games/snake/room'
import { INKS, SnakeView } from '~/games/snake/view'

const emit = defineEmits<{ score: [points: number | undefined]; exit: [] }>()
const { playerName, initPlayer } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { roomy } = useBigScreen()

const phase = ref<'setup' | 'count' | 'play' | 'paused' | 'over'>('setup')
const count = ref(3)
const setup = reactive<Setup>({ field: 'meadow', bots: 7 })
const canvas = ref<HTMLCanvasElement>()
const table = shallowRef<{ team: number; name: string; ink: string; length: number; alive: boolean }[]>([])
const lost = ref(false)
const ghost = ref(0)
const closing = ref(-1)
const outcome = ref({ title: '', text: '' })
const best = ref(0)
const said = ref('')
const most = computed(() => mostBots(setup.field))

let battle: SnakeBattle | undefined, view: SnakeView | undefined
let me = 0, watched = 0, names: string[] = [], frame = 0, last = 0, due = 0, refreshed = 0
let counter: ReturnType<typeof setInterval> | undefined, saying: ReturnType<typeof setTimeout> | undefined
const sprint = ref(false)

const { mark } = usePlays()
const { tv, room, open, hosting, left, online, away, behind, relieved, trouble, problem, opening, enter, create, createWithTv, joinPublic, alone, done, order, advance, part, start: startRoom, settle } = useBattle<Setup, number>('snake', {
  begin,
  play({ orders, hands }) {
    if (!battle) return
    for (const [team, computer] of hands ?? []) battle.hand(team, computer)
    for (const [team, turn] of orders) battle.lead(team, turn)
    battle.step()
  },
  played: () => battle?.tick,
  standing: () => ({ free: table.value.filter(({ alive }) => alive).map(({ team }) => team), out: lost.value }),
  stop: toSetup,
  changed(room, joined) {
    if (joined) playSfx('ui.click')
    Object.assign(setup, room.setup)
  }
})
const players = computed(() => (room.value?.people.length ?? 1) + setup.bots)
const alive = computed(() => table.value.filter(row => row.alive).length)

onMounted(() => {
  initPlayer()
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', keyup)
  window.addEventListener('blur', letGo)
  document.addEventListener('visibilitychange', hidden)
  try {
    best.value = Number(localStorage.getItem('vibegames.snake.best')) || 0
  } catch {
    // Storage is blocked; the best score lasts until you leave.
  }
  enter(() => ({ ...setup }))
})
onBeforeUnmount(() => {
  halt()
  clearTimeout(saying)
  window.removeEventListener('keydown', keydown)
  window.removeEventListener('keyup', keyup)
  window.removeEventListener('blur', letGo)
  document.removeEventListener('visibilitychange', hidden)
})
watch(setup, ({ field, bots }) => {
  if (bots > most.value) {
    setup.bots = most.value
    return
  }
  const now = room.value?.setup
  if (now && hosting.value && (field !== now.field || bots !== now.bots)) settle(setup)
})

function start() {
  if (room.value) return startRoom()
  alone({ seed: Math.floor(Math.random() * 2 ** 31), names: rollCall([playerName.value], setup.bots, RIVALS), people: 1, setup: { ...setup }, team: 0, key: '' })
}

function begin(round: RoundStart<Setup>, returning = false) {
  halt()
  const next = battle = new SnakeBattle(place(round.setup.field, round.names.length), round.names.length, round.people, round.seed)
  me = watched = round.team
  names = round.names
  lost.value = false
  said.value = ''
  letGo()
  const go = () => {
    phase.value = 'play'
    startSong('snake')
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
    if (!canvas.value || battle !== next) return
    view = new SnakeView(canvas.value, next, names, tv ? -1 : me)
    last = performance.now()
    due = 0
    frame = requestAnimationFrame(loop)
  })
}

function halt() {
  battle = undefined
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
    else {
      for (due += dt * RATE; due >= 1; due--) battle.step()
    }
    for (const item of battle.news.splice(0)) heard(item, now)
    if (now - refreshed > 200 || battle.won !== -1) {
      refreshed = now
      refresh()
    }
    if (battle.won !== -1) decide()
  }
  // Once you are out, follow whoever leads.
  if (!battle.snakes[watched]?.alive && names.length > 1 && now - refreshed < 20) watched = table.value.find(row => row.alive)?.team ?? watched
  view.draw(now, phase.value !== 'play' ? 0 : online.value ? part() : due, watched)
}

function heard(item: News, now: number) {
  if (!battle || !view || behind.value) return
  if (item.type === 'closed') return
  const mine = item.team === me
  if (item.type === 'died') {
    view.burst(item.at, INKS[item.team]!, 14, now)
    if (mine || item.by === me) playSfx('snake.die')
    if (mine && names.length > 1) say('')
    else if (item.by === me) say(`${names[item.team]} ran into you`)
    return
  }
  if (!mine) {
    if (item.food === SHEARS && battle.snakes[me]!.alive) {
      playSfx('snake.turn')
      say(`${names[item.team]} has the shears`)
    }
    return
  }
  view.burst(item.at, '#e08a2a', 6, now)
  playSfx(item.food === GHOST || item.food === SHEARS ? 'snake.speedup' : 'snake.eat')
  if (item.food === GHOST) say('Ghost: slip through the others')
  if (item.food === SHEARS) say('Snip! Everyone else loses half')
}
function say(text: string) {
  said.value = text
  clearTimeout(saying)
  saying = setTimeout(() => {
    said.value = ''
  }, 2600)
}

function refresh() {
  if (!battle) return
  table.value = battle.snakes
    .map(({ body, alive, died }, team) => ({ team, name: !tv && team === me ? 'You' : names[team]!, ink: INKS[team]!, length: body.length, alive, died }))
    .sort((a, b) => Number(b.alive) - Number(a.alive) || b.length - a.length || b.died - a.died)
  const mine = battle.snakes[me]!
  lost.value = !mine.alive && names.length > 1
  ghost.value = Math.ceil(mine.ghost / RATE)
  closing.value = battle.closing()
  if (!tv) emit('score', mine.score)
  if (!tv && mine.body.length >= 40) mark('long')
}

function decide() {
  if (!battle || phase.value === 'over') return
  const { won, snakes } = battle, { score, by } = snakes[me]!
  phase.value = 'over'
  letGo()
  stopSong()
  const place = table.value.findIndex(row => row.team === me) + 1
  done({ won: won === -2 ? undefined : won === me, place, of: names.length, score })
  if (tv) {
    outcome.value = { title: names[won] + ' wins', text: 'Last snake moving' }
    return
  }
  if (won === -2) {
    playSfx('snake.die')
    const record = score > best.value
    if (record) {
      best.value = score
      try {
        localStorage.setItem('vibegames.snake.best', String(score))
      } catch {
        // Storage is blocked; the score still shows.
      }
    }
    outcome.value = { title: record ? 'Your best yet' : 'Game over', text: `You scored ${score}. ${record ? 'Can you beat it?' : `Your best is ${best.value}.`}` }
    return
  }
  playSfx(won === me ? 'score.up' : 'game.over')
  outcome.value = won === me
    ? { title: 'Last snake moving', text: `You outlived ${names.length - 1} ${names.length === 2 ? 'other' : 'others'} and scored ${score}.` }
    : { title: `${names[won]} wins`, text: `You came in at number ${place} of ${names.length}. ${by < 0 ? 'A hedge got you.' : by === me ? 'You bit yourself.' : `${names[by]} got in your way.`}` }
}

function toSetup() {
  halt()
  phase.value = 'setup'
  emit('score', undefined)
}
function pause() {
  if (online.value || phase.value !== 'play') return
  letGo()
  phase.value = 'paused'
  stopSong()
}
function resume() {
  phase.value = 'play'
  startSong('snake')
}
function hidden() {
  if (document.hidden) pause()
}

/** Online, an order takes effect when it comes back from the server. */
function steer(value: number) {
  if (!battle || (phase.value !== 'play' && phase.value !== 'count')) return
  if (online.value) order(value, true)
  else battle.lead(me, value)
}
function rush(on: boolean) {
  if (sprint.value === on) return
  sprint.value = on
  steer(on ? SPRINT_ON : SPRINT_OFF)
}
function letGo() {
  from = undefined
  rush(false)
}

const keyFor: Record<string, number> = { ArrowUp: UP, KeyW: UP, ArrowRight: RIGHT, KeyD: RIGHT, ArrowDown: DOWN, KeyS: DOWN, ArrowLeft: LEFT, KeyA: LEFT }
function keydown(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || phase.value === 'setup') return
  if (event.code === 'KeyP' || event.code === 'Escape') {
    if (phase.value === 'paused') resume()
    else pause()
    return
  }
  const dir = keyFor[event.code]
  if (dir !== undefined) {
    event.preventDefault()
    if (!event.repeat) steer(dir)
  } else if (event.code === 'Space' && phase.value === 'play') {
    event.preventDefault()
    rush(true)
  }
}
function keyup(event: KeyboardEvent) {
  if (event.code === 'Space') rush(false)
}

/** Swipe anywhere; one drag can hold several turns. */
let from: { x: number; y: number } | undefined
function press(event: PointerEvent) {
  if (event.isPrimary) from = { x: event.clientX, y: event.clientY }
}
function swipe(event: PointerEvent) {
  if (!from || !event.isPrimary) return
  const dx = event.clientX - from.x, dy = event.clientY - from.y
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return
  steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? RIGHT : LEFT) : (dy > 0 ? DOWN : UP))
  from = { x: event.clientX, y: event.clientY }
}
const seconds = (ticks: number) => Math.ceil(ticks / RATE)
</script>

<template>
  <TvLobby v-if="tv && phase === 'setup'" :code="room?.code" :problem="problem" :people="room?.people" :count="room?.people.length ?? 0" :inks="INKS">
    <Button v-if="room?.people.length && players >= 2" icon="mdi:play" :disabled="room.running" @click="start">Start on TV</Button>
  </TvLobby>
  <div v-else-if="phase === 'setup'" class="setup" data-on="paper">
    <div class="den">
      <section class="orders" aria-label="Round settings">
        <h2 v-if="away">Getting you back into your battle…</h2>
        <BattleLobby v-else-if="room" :room="room" slug="snake" title="Snake" :left="left" :inks="INKS" rule="The last snake moving wins. Computer snakes fill the empty places." />
        <template v-else>
          <h2>Last snake moving wins</h2>
          <p class="tip">Eat to grow, make the others run into you, and stay off the hedge when it closes in. Hold Space or the sprint button to go faster: that costs length.</p>
        </template>
        <p v-if="room && !open && setup.field === 'garden' && players > 4" class="tip">The garden seats four. With more snakes you play in the meadow.</p>
        <template v-if="!open && !away">
          <fieldset :disabled="!hosting">
            <legend>Computer snakes</legend>
            <label class="dial">
              <input v-model.number="setup.bots" type="range" min="0" :max="most" aria-label="Computer snakes">
              <output>{{ setup.bots }}</output>
            </label>
          </fieldset>
          <p v-if="!setup.bots && !room" class="tip">On your own it’s classic Snake: every bite makes you faster.<template v-if="best"> Your best is {{ best }}.</template></p>
          <div class="go">
            <Button v-if="hosting" size="lg" icon="mdi:play" :disabled="(!!room && players < 2) || room?.running" @click="start">Start</Button>
            <Button v-if="!room" variant="line" icon="mdi:account-multiple-plus" :disabled="opening" @click="create({ ...setup })">{{ opening ? 'Opening room…' : 'Open a room' }}</Button>
            <Button v-if="!room && roomy" variant="line" icon="mdi:television" :disabled="opening" @click="createWithTv({ ...setup })">Laptop and TV</Button>
            <Button v-if="!room" variant="line" icon="mdi:sword-cross" :disabled="opening" @click="joinPublic">Join a public match</Button>
          </div>
          <p v-if="room?.running" role="status">A round is on. You’re in the next one.</p>
          <p v-else-if="room && !hosting" role="status">The host picks the field and starts.</p>
          <p v-else-if="room && players < 2" role="status">You need an opponent. Add a computer snake or wait for a friend.</p>
        </template>
        <p v-if="problem || trouble" class="problem" role="alert">{{ problem || trouble }}</p>
      </section>

      <fieldset class="fields" :disabled="!hosting">
        <legend>{{ hosting ? 'Pick a field' : 'The field' }}</legend>
        <label v-for="field in FIELDS.filter(({ id }) => hosting || id === setup.field)" :key="field.id">
          <input v-model="setup.field" type="radio" name="field" :value="field.id">
          <svg :viewBox="`${(field.w - 60) / 2} ${(field.h - 40) / 2} 60 40`" aria-hidden="true">
            <path :d="`M0 0h${field.w}v${field.h}H0z`" fill="#f3e3b8" />
            <template v-if="field.hedge">
              <template v-for="y in field.h" :key="y">
                <template v-for="x in field.w" :key="x"><rect v-if="field.hedge(x - 1, y - 1, field.w, field.h)" :x="x - 1" :y="y - 1" width="1.05" height="1.05" fill="#2f6b3a" /></template>
              </template>
            </template>
          </svg>
          <b>{{ field.name }}</b>
        </label>
      </fieldset>
    </div>
  </div>

  <div v-else class="match">
    <div class="hud">
      <p v-if="names.length > 1" class="count"><b>{{ alive }}</b> left</p>
      <ol v-if="names.length > 1" aria-label="Longest snakes">
        <li v-for="row in table" :key="row.team" :class="{ out: !row.alive, you: !tv && row.team === me }"><i :style="{ background: row.ink }" /><span>{{ row.name }}</span> <b>{{ row.alive ? row.length : 'out' }}</b></li>
      </ol>
      <p v-else class="count">Best <b>{{ best }}</b></p>
      <p v-if="closing >= 0" class="hedge" :class="{ soon: closing < CLOSE_WARNING }"><Icon name="mdi:arrow-collapse-all" /> <span class="sr-only">Hedge closes in </span>{{ seconds(closing) }} s</p>
      <button v-if="!online" aria-label="Pause" @click="pause"><Icon name="mdi:pause" /></button>
    </div>
    <div class="board" @pointerdown="press" @pointermove="swipe" @pointerup="from = undefined" @pointercancel="from = undefined">
      <canvas ref="canvas" role="img" :aria-label="`Snake field: ${FIELDS.find(({ id }) => id === setup.field)?.name}`" />
      <p v-if="!tv" class="said" role="status">{{ ghost ? `Ghost for ${ghost} s` : said }}</p>
      <BattleNotes v-if="!tv && phase === 'play'" :away="away" :behind="behind" :relieved="relieved" :lost="lost" :open="!!open" :alone="!online" gone="Your snake is out." yours="The computer steered while you were away. It’s your snake again." @next="online ? joinPublic() : start()" />
      <button v-if="!tv && !lost" class="key sprint" :class="{ held: sprint }" aria-label="Sprint" @pointerdown.stop.prevent="rush(true)" @pointerup="rush(false)" @pointercancel="rush(false)" @pointerleave="rush(false)" @contextmenu.prevent><Icon name="mdi:run-fast" /></button>
    </div>
    <CountIn v-if="phase === 'count'" :count="count">
      <p v-if="!tv" class="lead">You are the <b :style="{ background: INKS[me] }">{{ names.length > 1 ? 'snake in this colour' : 'snake' }}</b>. <span class="keys">Steer with the arrow keys.</span><span class="swipes">Swipe to steer.</span></p>
    </CountIn>
    <PlayCard v-if="phase === 'paused'" title="Paused">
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
        <Button v-if="hosting || tv" icon="mdi:replay" @click="start">Play again</Button>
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
.fields input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
.fields svg {
  display: block;
  width: 100%;
  background: #1d4a2a;
  border: 3px solid var(--color-stage-line);
  border-radius: 4px;
}
.fields label:hover svg {
  border-color: var(--color-stage-dim);
}
.fields input:checked + svg {
  border-color: var(--color-sulphur);
}
.fields input:focus-visible + svg {
  outline: 3px solid var(--color-sulphur);
  outline-offset: 2px;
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
.hud {
  display: flex;
  align-items: center;
  gap: 18px;
  height: 48px;
  flex: none;
  padding-inline: max(12px, env(safe-area-inset-left)) max(12px, env(safe-area-inset-right));
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.count b {
  font-size: 22px;
}
.hud ol {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  column-gap: 18px;
  height: 48px;
  overflow: hidden;
}
.hud li {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 48px;
}
.hud i {
  width: 14px;
  height: 14px;
  border: 2px solid #f3e3b8;
  border-radius: 50%;
}
/* A phone has room for one: that's you. */
.hud .you {
  order: -1;
}
.hud .you span {
  font-weight: 700;
}
.hud .out {
  color: var(--color-stage-dim);
}
.hedge {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
  min-width: 4.4ch;
}
.soon {
  color: var(--color-sulphur);
  font-weight: 700;
}
.hud button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-left: auto;
  font-size: 26px;
  border-radius: 4px;
}
.hedge + button {
  margin-left: 0;
}
.hud button:hover {
  background: var(--color-stage-panel);
  color: var(--color-sulphur);
}
.board {
  position: relative;
  flex: 1;
  min-height: 0;
  touch-action: none;
  user-select: none;
}
.board canvas {
  display: block;
  width: 100%;
  height: 100%;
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
}
.said:empty {
  display: none;
}
.sprint {
  position: absolute;
  right: max(16px, env(safe-area-inset-right));
  bottom: max(18px, env(safe-area-inset-bottom));
  width: 84px;
  height: 84px;
  font-size: 38px;
}
.lead {
  max-width: 34ch;
  padding-inline: 16px;
}
.lead b {
  padding: 1px 8px;
  border-radius: 4px;
  color: var(--color-paper);
}
.swipes {
  display: none;
}
@media (pointer: fine) {
  .sprint {
    display: none;
  }
}
@media (pointer: coarse) {
  .keys {
    display: none;
  }
  .swipes {
    display: inline;
  }
}
@media (max-width: 760px) {
  .den {
    grid-template-columns: minmax(0, 1fr);
  }
  .fields {
    grid-template-columns: repeat(2, 1fr);
  }
  .said {
    bottom: 120px;
    max-width: calc(100% - 24px);
  }
}
</style>
