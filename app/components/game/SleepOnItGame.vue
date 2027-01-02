<script setup lang="ts">
import { bedBeside, clockAction, HOLD, IN_POCKET, LONGEST, MOVE, opening, play, SLEEP, stuck, WAIT, won, type State } from '~/games/sleeponit/engine'
import { HEISTS } from '~/games/sleeponit/heists'
import { film, PEOPLE, SleepView } from '~/games/sleeponit/view'

type Who = 0 | 1
type Plans = [number[], number[]]
const WHO: Who[] = [0, 1]
/** On the screen: up right, down right, down left, up left */
const WAYS = ['mdi:arrow-top-right', 'mdi:arrow-bottom-right', 'mdi:arrow-bottom-left', 'mdi:arrow-top-left']
const WAY_NAMES = ['up right', 'down right', 'down left', 'up left']
const ROOM_NAMES = ['Awake', 'First dream', 'Second dream']
/** By place on the keyboard, so they also fit under your hands on other layouts */
const KEYS = [
  { ways: ['KeyW', 'KeyD', 'KeyS', 'KeyA'], sleep: 'KeyQ', hold: 'KeyE', wait: 'KeyX', clock: 'KeyR', undo: 'KeyZ' },
  { ways: ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'], sleep: 'Comma', hold: 'Period', wait: 'KeyN', clock: 'Slash', undo: 'KeyM' }
]

const { playSfx } = useAudio()
const canvas = ref<HTMLCanvasElement>()
const view = shallowRef<SleepView>()
const number = ref(0)
const heist = computed(() => HEISTS[number.value]!)
const now = shallowRef<State>(opening(HEISTS[0]!.level))
const past = shallowRef<{ state: State; plans: Plans }[]>([])
const plans = ref<Plans>([[], []])
const screen = ref<'brief' | 'plan' | 'show' | 'won' | 'paused'>('brief')
/** What goes on after the pause */
const paused = ref<'plan' | 'show'>('plan')
const asking = ref<{ who: Who; dir?: number }>()
const best = ref<Record<string, number>>({})
const labels = ref<Record<string, string>>({})

const plan = computed(() => play(heist.value.level, now.value, plans.value))
/** How many steps each of you has this round; that changes when somebody falls asleep or wakes up */
const slots = computed(() => WHO.map(who => plan.value.turns[who].length))
// Your partner can wake you halfway, and then the steps you had left are gone
watch(slots, most => {
  for (const who of WHO) if (plans.value[who].length > most[who]!) plans.value[who].splice(most[who]!)
}, { flush: 'sync' })
/** Steps that don't work (any more), because of what the other one planned */
const fails = computed(() => WHO.map(who => plan.value.turns[who].map(beat => plan.value.beats[beat]!.news.some(event => event.kind === 'nope' && event.who === who))))
const shown = computed(() => screen.value === 'paused' ? paused.value : screen.value)
const round = computed(() => past.value.length + (shown.value === 'show' || shown.value === 'won' ? 0 : 1))
const ready = computed(() => WHO.every(who => plans.value[who].length >= slots.value[who]!))
const warning = computed(() => {
  if (screen.value !== 'plan') return ''
  if (stuck(now.value)) return 'You are both asleep and nothing can wake you. Undo a round.'
  return stuck(plan.value.end) ? 'Careful: after this round nothing upstairs can wake you.' : ''
})
const willWin = computed(() => won(heist.value.level, plan.value.end))

/** How everything stands when this player's next step comes */
function before(who: Who) {
  const beat = plan.value.turns[who][plans.value[who].length]
  return beat ? plan.value.beats[beat - 1]!.state : now.value
}
/** Would this step do anything, with what the other one has planned so far? */
function works(who: Who, action: number) {
  const beat = plan.value.turns[who][plans.value[who].length]
  if (beat === undefined) return false
  const tried = plans.value.map((steps, i) => i === who ? [...steps, action] : steps) as Plans
  return !play(heist.value.level, now.value, tried).beats[beat]!.news.some(event => event.kind === 'nope' && event.who === who)
}
const can = computed(() => WHO.map(who => {
  const s = before(who), more = plans.value[who].length < slots.value[who]!
  return {
    more,
    ways: [0, 1, 2, 3].map(dir => more && works(who, MOVE + dir)),
    sleep: more && works(who, SLEEP),
    hold: more && s.room[who] > 0,
    clock: more && s.clock === IN_POCKET && plan.value.end.clock === IN_POCKET && bedBeside(s, who) >= 0
  }
}))

function icon(action: number) {
  if (action === WAIT) return 'mdi:dots-horizontal'
  if (action === SLEEP) return 'mdi:sleep'
  if (action === HOLD) return 'mdi:hand-back-right'
  return action > HOLD ? 'mdi:alarm' : WAYS[action - MOVE]!
}

function add(who: Who, action: number) {
  if (screen.value !== 'plan') return
  if (action !== WAIT && !works(who, action) || plans.value[who].length >= slots.value[who]!) return void playSfx('sleep.nope')
  plans.value[who].push(action)
  asking.value = undefined
  void playSfx('sleep.step')
}
function takeBack(who: Who) {
  if (screen.value !== 'plan') return
  asking.value = undefined
  plans.value[who].pop()
}
function ask(who: Who) {
  if (screen.value !== 'plan' || !can.value[who]!.clock) return void playSfx('sleep.nope')
  asking.value = asking.value?.who === who ? undefined : { who }
}

async function go() {
  if (screen.value !== 'plan' || !view.value) return
  asking.value = undefined
  const { beats, end, turns } = plan.value, { level } = heist.value, mine = number.value
  // Steps that no longer exist, because somebody woke you first, are not part of the round
  past.value = [...past.value, { state: now.value, plans: plans.value.map((steps, who) => steps.slice(0, turns[who]!.length)) as Plans }]
  screen.value = 'show'
  await view.value.run(film(now.value, beats, !matchMedia('(prefers-reduced-motion: reduce)').matches), end)
  if (mine !== number.value || screen.value !== 'show') return
  now.value = end
  plans.value = [[], []]
  if (!won(level, end)) {
    screen.value = 'plan'
    return
  }
  screen.value = 'won'
  void playSfx('sleep.won')
  const rounds = past.value.length, was = best.value[heist.value.name]
  if (!was || rounds < was) best.value = { ...best.value, [heist.value.name]: rounds }
  try {
    localStorage.setItem('sleeponit', JSON.stringify(best.value))
  } catch {
    // Without storage you just lose your best rounds
  }
}

/** Back to the plan of the round before, so you only change what went wrong */
function back() {
  const last = past.value.at(-1)
  if (screen.value !== 'plan' || !last) return
  past.value = past.value.slice(0, -1)
  now.value = last.state
  plans.value = [[...last.plans[0]], [...last.plans[1]]]
  asking.value = undefined
  view.value?.show(heist.value.level, now.value)
}
function begin(n: number, at: 'brief' | 'plan' = 'brief') {
  number.value = n
  now.value = opening(HEISTS[n]!.level)
  past.value = []
  plans.value = [[], []]
  asking.value = undefined
  screen.value = at
  view.value?.show(HEISTS[n]!.level, now.value)
}

watch([plan, screen, view], () => {
  if (!view.value) return
  view.value.held = screen.value === 'paused'
  if (screen.value === 'plan') view.value.state = now.value
  view.value.plan = screen.value === 'plan' && plans.value.some(steps => steps.length) ? plan.value : undefined
})

function pressed(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  const { code } = event
  if (code === 'Escape' || code === 'KeyP') {
    if (asking.value) asking.value = undefined
    else if (screen.value === 'paused') screen.value = paused.value
    else if (screen.value === 'plan' || screen.value === 'show') {
      paused.value = screen.value
      screen.value = 'paused'
    }
    return
  }
  if (screen.value !== 'plan') return
  const open = asking.value, digit = /^(?:Digit|Numpad)([1-9])$/.exec(code)
  if (open && open.dir !== undefined && digit) {
    if (Number(digit[1]) <= LONGEST) add(open.who, clockAction(open.dir, Number(digit[1])))
    return event.preventDefault()
  }
  if (code === 'Space' || code === 'Enter') {
    // On a button these keys press that button
    if ((event.target as HTMLElement | null)?.closest?.('button, a')) return
    event.preventDefault()
    if (!event.repeat && !open) void go()
    return
  }
  if (code === 'Backspace') {
    event.preventDefault()
    return back()
  }
  for (const who of WHO) {
    const keys = KEYS[who]!, dir = keys.ways.indexOf(code)
    if (dir < 0 && ![keys.sleep, keys.hold, keys.wait, keys.clock, keys.undo].includes(code)) continue
    event.preventDefault()
    if (event.repeat) return
    if (dir >= 0) {
      if (open?.who === who) asking.value = { who, dir }
      else add(who, MOVE + dir)
    } else if (code === keys.sleep) add(who, SLEEP)
    else if (code === keys.hold) {
      if (can.value[who]!.hold) add(who, HOLD)
      else void playSfx('sleep.nope')
    } else if (code === keys.wait) add(who, WAIT)
    else if (code === keys.clock) ask(who)
    else takeBack(who)
  }
}
/** After a mouse click a button gives focus back, so Space plays the round again. */
function letGo(event: MouseEvent) {
  if (event.detail) (event.target as HTMLElement).closest('button')?.blur()
}
const US: Record<string, string> = { Comma: ',', Period: '.', Slash: '/' }
const key = (code: string) => (labels.value[code] ?? US[code] ?? code.replace('Key', '')).toUpperCase()

let size: ResizeObserver | undefined
onMounted(async () => {
  try {
    best.value = JSON.parse(localStorage.getItem('sleeponit') ?? '{}') ?? {}
  } catch {
    // Somebody else's text in our place: start again
  }
  const made = new SleepView(canvas.value!)
  made.onSound = name => void playSfx(name)
  made.show(heist.value.level, now.value)
  view.value = made
  size = new ResizeObserver(() => made.fit())
  size.observe(canvas.value!)
  addEventListener('keydown', pressed)
  const layout = await (navigator as Navigator & { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } }).keyboard?.getLayoutMap?.().catch(() => undefined)
  if (layout) labels.value = Object.fromEntries(layout)
})
onBeforeUnmount(() => {
  removeEventListener('keydown', pressed)
  size?.disconnect()
  view.value?.stop()
})
</script>

<template>
  <div class="heist">
    <div class="top">
      <p><b>{{ number + 1 }}. {{ heist.name }}</b></p>
      <p>Round {{ round }} <span>(possible in {{ heist.target }})</span></p>
      <p v-if="heist.level.clock"><Icon name="mdi:alarm" /> {{ now.clock === IN_POCKET ? 'In your pocket' : now.clock >= 0 ? `Rings in ${now.clockLeft}` : 'Used' }}</p>
    </div>
    <div class="world">
      <canvas ref="canvas" aria-label="The rooms, with both players, the beds and the boxes" />
      <p class="warning" role="status">{{ warning }}</p>
    </div>

    <div class="desk" :class="{ off: screen !== 'plan' }" :inert="screen !== 'plan'" @click="letGo">
      <section v-for="who in WHO" :key="who" class="player" :style="{ '--me': PEOPLE[who] }" :aria-label="`Player ${who + 1}`">
        <p class="name"><b>Player {{ who + 1 }}</b> <span>{{ ROOM_NAMES[now.room[who]] }}: {{ slots[who] }} {{ slots[who] === 1 ? 'step' : 'steps' }}</span></p>
        <div class="steps">
          <span v-for="n in slots[who]" :key="n" class="slot" :class="{ full: n <= plans[who].length, next: n === plans[who].length + 1, bad: n <= plans[who].length && fails[who]![n - 1] }">
            <Icon v-if="n <= plans[who].length" :name="icon(plans[who][n - 1]!)" />
          </span>
          <button class="key undo" :disabled="!plans[who].length" :aria-label="`Player ${who + 1}: take back a step`" :title="`Take back (${key(KEYS[who]!.undo)})`" @click="takeBack(who)"><Icon name="mdi:undo" /></button>
        </div>
        <div v-if="asking?.who === who" class="ask">
          <p>{{ asking.dir === undefined ? 'Which way should the clock shove the bed?' : 'After how many more rounds?' }}</p>
          <div v-if="asking.dir === undefined" class="row">
            <button v-for="(way, dir) in WAYS" :key="way" class="key" :aria-label="WAY_NAMES[dir]" @click="asking = { who, dir }"><Icon :name="way" /></button>
          </div>
          <div v-else class="row">
            <button v-for="n in LONGEST" :key="n" class="key num" @click="add(who, clockAction(asking.dir, n))">{{ n }}</button>
          </div>
        </div>
        <div v-else class="pad">
          <div class="ways">
            <button v-for="dir in [3, 0, 2, 1]" :key="dir" class="key" :disabled="!can[who]!.ways[dir]" :aria-label="`Player ${who + 1}: ${WAY_NAMES[dir]}`" @click="add(who, MOVE + dir)">
              <Icon :name="WAYS[dir]!" /><kbd v-if="who === 0">{{ key(KEYS[0]!.ways[dir]!) }}</kbd>
            </button>
          </div>
          <div class="acts">
            <button class="key" :disabled="!can[who]!.sleep" @click="add(who, SLEEP)"><Icon name="mdi:sleep" /> Sleep <kbd>{{ key(KEYS[who]!.sleep) }}</kbd></button>
            <button class="key" :disabled="!can[who]!.hold" @click="add(who, HOLD)"><Icon name="mdi:hand-back-right" /> Hold on <kbd>{{ key(KEYS[who]!.hold) }}</kbd></button>
            <button class="key" :disabled="!can[who]!.more" @click="add(who, WAIT)"><Icon name="mdi:dots-horizontal" /> Wait <kbd>{{ key(KEYS[who]!.wait) }}</kbd></button>
            <button v-if="heist.level.clock" class="key" :disabled="!can[who]!.clock" @click="ask(who)"><Icon name="mdi:alarm" /> Clock <kbd>{{ key(KEYS[who]!.clock) }}</kbd></button>
          </div>
        </div>
      </section>
      <div class="go" data-on="paper">
        <Button icon="mdi:play" :disabled="screen !== 'plan'" @click="go">{{ willWin ? 'Get out' : ready ? 'Play round' : 'Play anyway' }}</Button>
        <button class="back" :disabled="screen !== 'plan' || !past.length" @click="back"><Icon name="mdi:undo-variant" /> Undo round</button>
      </div>
    </div>

    <PlayCard v-if="screen === 'brief'" :title="heist.name">
      <p>{{ heist.brief }}</p>
      <ul v-if="number === 0" class="rules">
        <li>Plan your steps together, then play the round. Deeper rooms get more steps.</li>
        <li>Walk into a bed to shove it. That tilts the room below.</li>
        <li>Nobody dares to jump, so only a tilt gets you out of the window and awake.</li>
        <li>Take the secret to the mat that says OUT, with both of you awake.</li>
      </ul>
      <p class="list" role="group" aria-label="Choose a heist">
        <button v-for="(one, n) in HEISTS" :key="one.name" class="key" :class="{ held: n === number }" :aria-label="`${n + 1}. ${one.name}${best[one.name] ? `, done in ${best[one.name]} rounds` : ''}`" @click="begin(n)">
          {{ n + 1 }}<Icon v-if="best[one.name]" :name="best[one.name]! <= one.target ? 'mdi:star' : 'mdi:check'" />
        </button>
      </p>
      <template #actions><Button icon="mdi:play" @click="screen = 'plan'">Start</Button></template>
    </PlayCard>
    <PlayCard v-else-if="screen === 'paused'" title="Paused">
      <template #actions>
        <Button icon="mdi:play" @click="screen = paused">Go on</Button>
        <Button variant="line" icon="mdi:restart" @click="begin(number, 'plan')">Start over</Button>
        <Button variant="line" icon="mdi:format-list-numbered" @click="begin(number)">Other heists</Button>
      </template>
    </PlayCard>
    <PlayCard v-else-if="screen === 'won'" title="You got out">
      <p>The secret:</p>
      <p class="secret">{{ heist.secret }}</p>
      <p>{{ past.length }} rounds. {{ past.length <= heist.target ? 'Nobody can do it faster.' : `It can be done in ${heist.target}.` }}</p>
      <template #actions>
        <Button v-if="number < HEISTS.length - 1" icon="mdi:arrow-right" @click="begin(number + 1)">Next heist</Button>
        <Button :variant="number < HEISTS.length - 1 ? 'line' : 'solid'" icon="mdi:restart" @click="begin(number, 'plan')">Again</Button>
      </template>
    </PlayCard>
  </div>
</template>

<style scoped>
.heist {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  container-type: inline-size;
}
.top {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 2px 24px;
  padding: 8px 12px 0;
  font-size: 17px;
}
.top span,
.name span {
  color: var(--color-stage-dim);
}
.world {
  position: relative;
  flex: 1;
  min-height: 0;
}
canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.warning {
  position: absolute;
  inset: auto 0 0;
  width: fit-content;
  margin-inline: auto;
  padding: 2px 10px;
  text-align: center;
  font-size: clamp(16px, 2cqw, 18px);
  line-height: 1.25;
  background: var(--color-stage);
  color: var(--color-sulphur);
  pointer-events: none;
}
.desk {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: end;
  gap: 16px;
  padding: 0 16px 14px;
  max-width: 1180px;
  width: 100%;
  margin-inline: auto;
  transition: opacity 0.2s;
}
.desk.off {
  opacity: 0.35;
  pointer-events: none;
}
.player {
  grid-row: 1;
  border-top: 4px solid var(--me);
  padding-top: 8px;
}
.player + .player {
  grid-column: 3;
}
.go {
  grid-column: 2;
  grid-row: 1;
  display: grid;
  justify-items: center;
  gap: 8px;
}
.back {
  padding: 8px;
  font-size: 16px;
}
.back:disabled {
  opacity: 0.4;
}
.name {
  font-size: 16px;
  line-height: 1.2;
}
.steps {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 8px 0;
}
.slot {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border: 2px dashed var(--color-stage-line);
  border-radius: 4px;
  font-size: 24px;
}
.slot.next {
  border-color: var(--me);
}
.slot.full {
  border: 0;
  background: var(--me);
  color: var(--color-ink);
}
.slot.bad {
  background: none;
  border: 2px solid var(--color-match);
  color: var(--color-stage-text);
}
.key {
  border-radius: 4px;
}
.key:disabled {
  opacity: 0.35;
  color: var(--color-stage-text);
  background: var(--color-stage-panel);
}
.undo {
  width: 38px;
  height: 38px;
  margin-left: auto;
  font-size: 22px;
}
.pad {
  display: flex;
  gap: 10px;
}
.ways {
  display: grid;
  grid-template-columns: repeat(2, 52px);
  grid-auto-rows: 48px;
  gap: 4px;
}
.ways .key {
  position: relative;
  font-size: 26px;
}
.ways kbd {
  position: absolute;
  right: 3px;
  bottom: 1px;
}
kbd {
  border: 0;
  padding: 0;
  font-size: 13px;
  color: var(--color-stage-dim);
}
.acts {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(118px, 1fr));
  grid-auto-rows: 48px;
  gap: 4px;
}
.acts .key {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-inline: 10px;
  font: 600 16px/1 var(--font-body);
  white-space: nowrap;
}
.acts kbd {
  margin-left: auto;
}
.ask {
  min-height: 100px;
}
.ask p {
  font-size: 16px;
  margin-bottom: 8px;
}
.row {
  display: flex;
  gap: 6px;
}
.row .key {
  width: 48px;
  height: 48px;
  font-size: 24px;
}
.rules {
  margin: 14px 0 0;
  padding-left: 20px;
  list-style: disc;
  text-align: left;
  font-size: 17px;
  line-height: 1.35;
}
.rules li + li {
  margin-top: 6px;
}
.list {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-top: 18px;
}
.list .key {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 48px;
  font-size: 20px;
}
.heist .secret {
  font: 400 clamp(20px, 3.4cqw, 30px)/1.25 var(--font-display);
  color: var(--color-sulphur);
  margin: 4px 0 12px;
}
@container (max-width: 760px) {
  .desk {
    grid-template-columns: 1fr 1fr;
    gap: 8px 10px;
    padding: 0 8px 8px;
  }
  .player + .player {
    grid-column: 2;
  }
  .go {
    grid-column: 1 / 3;
    grid-row: 2;
    display: flex;
    justify-content: center;
  }
  .pad {
    flex-direction: column;
    gap: 4px;
  }
  .ways {
    grid-template-columns: 1fr 1fr;
    grid-auto-rows: 42px;
  }
  .acts {
    grid-template-columns: 1fr 1fr;
    grid-auto-rows: 42px;
  }
  .acts .key {
    gap: 4px;
    padding-inline: 6px;
    font-size: 14px;
  }
  .slot,
  .undo {
    width: 32px;
    height: 32px;
  }
  .steps {
    gap: 4px;
  }
  .row {
    flex-wrap: wrap;
  }
  .row .key {
    width: 42px;
    height: 42px;
  }
  kbd {
    display: none;
  }
}
/* A phone on its side: the controls go left and right, so the rooms keep the height */
@media (max-height: 560px) and (min-width: 600px) {
  .heist {
    display: grid;
    grid-template: auto minmax(0, 1fr) auto / 168px minmax(0, 1fr) 168px;
    gap: 0 10px;
    padding: 0 10px 6px;
  }
  .top {
    grid-area: 1 / 1 / 2 / 4;
    padding-top: 4px;
  }
  .world {
    grid-area: 2 / 2;
  }
  .desk {
    display: contents;
  }
  .desk.off > * {
    opacity: 0.35;
    pointer-events: none;
  }
  .player,
  .player + .player {
    grid-area: 2 / 1 / 4 / 2;
    align-self: end;
  }
  .player + .player {
    grid-column: 3;
  }
  .go {
    grid-area: 3 / 2;
    display: flex;
    flex-wrap: wrap;
    gap: 0 8px;
    justify-content: center;
  }
  .pad {
    flex-direction: column;
    gap: 4px;
  }
  .ways,
  .acts {
    grid-template-columns: 1fr 1fr;
    grid-auto-rows: 38px;
  }
  .acts .key {
    gap: 4px;
    padding-inline: 6px;
    font-size: 14px;
  }
  .row {
    flex-wrap: wrap;
  }
  .slot,
  .undo {
    width: 30px;
    height: 30px;
  }
  .steps {
    gap: 4px;
  }
  kbd {
    display: none;
  }
}
</style>
