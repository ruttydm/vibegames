<script setup lang="ts">
import QRCode from 'qrcode'
import RaceBoard, { type Ghost } from '~/games/escargo/RaceBoard.vue'
import SnailArt from '~/games/escargo/SnailArt.vue'
import { LEVELS } from '~/games/escargo/bot'
import { LENGTHS, LIGHTS, PLAYERS, type Racer, type SnailView } from '~/games/escargo/engine'
import { GARDENS } from '~/games/escargo/gardens'
import { ICONS, SHELLS } from '~/games/escargo/look'
import { crawls, current, ITEMS, standings, useful, type ItemId } from '~/games/escargo/race'
import { say } from '~/games/escargo/words'

const emit = defineEmits<{ score: [score: number | undefined]; exit: [] }>()
const route = useRoute()
const { playerName, known, initPlayer, setPlayerName } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { copied, invite } = useInvite()
const { active, ticket } = useNight()
/** After the last race: by points, then wins, then who was ahead in the last one. */
const ranking = ({ racers, places }: SnailView) => racers.slice().sort((a, b) => b.points - a.points || b.wins - a.wins || places.findIndex(({ id }) => id === a.id) - places.findIndex(({ id }) => id === b.id))
const { view, you, tv, leading, left, seconds, problem, lost, opening, open: stage, wait, code, create, join, resume, send } = useTable<SnailView, undefined>('/snail', 'escargo', (view, you) => {
  const order = ranking(view), place = order.findIndex(({ id }) => id === you) + 1
  return view.phase === 'podium' ? { won: place === 1, place, of: order.length, score: order[place - 1]?.points } : undefined
})

/** With a TV in the room the phones stay quiet. */
const loud = computed(() => !!view.value && (tv.value || !view.value.tv))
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
  // Tonight's guests said who they are at the door, and a public match doesn't wait.
  if (active.value || known.value || code.value === PUBLIC) return enter()
  asking.value = true
}
onMounted(() => {
  initPlayer()
  name.value = playerName.value
  resume(code.value, begin)
  window.addEventListener('keydown', keys)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', keys)
  for (const timer of timers) clearTimeout(timer)
  clearTimeout(finish)
  stopSong()
  emit('score', undefined)
})
const timers = new Set<ReturnType<typeof setTimeout>>()
function later(wait: number, action: () => void) {
  const timer = setTimeout(() => {
    timers.delete(timer)
    action()
  }, wait)
  timers.add(timer)
}

const phase = computed(() => view.value?.phase)
const racer = (id: number) => view.value!.racers.find(racer => racer.id === id)!
const me = computed(() => view.value?.racers.find(({ id }) => id === you.value))
watch(() => me.value?.points, points => emit('score', points))
const pausable = computed(() => ['grid', 'turn', 'line'].includes(phase.value ?? ''))
const paused = computed(() => view.value?.paused != null)
const driver = computed(() => phase.value === 'turn' ? racer(current(view.value!.race!).id) : undefined)
const snail = computed(() => view.value?.race?.snails.find(({ id }) => id === you.value))
const playing = computed(() => !!driver.value && driver.value.id === you.value && !paused.value && !lost.value)
const names = computed(() => view.value?.people.map(({ id, name }) => ({ id, name })) ?? [])
const bots = computed(() => Math.min(PLAYERS - names.value.length, Math.max(view.value!.bots, names.value.length < 2 ? 1 : 0)))
const order = computed(() => view.value?.race ? standings(view.value.race) : [])
/** In the order of their turns, with what you want to know about them */
const field = computed(() => view.value?.race?.snails.map(snail => ({ ...snail, ...racer(snail.id), ...order.value.find(({ id }) => id === snail.id)!, place: order.value.findIndex(({ id }) => id === snail.id) + 1 })) ?? [])
const podium = computed(() => view.value ? ranking(view.value) : [])
const called = ({ id, name }: Pick<Racer, 'id' | 'name'>) => id === you.value ? 'You' : name

const pass = computed(() => view.value && ticket(view.value.code))
watch(() => pass.value?.path, async (path) => {
  if (!path) return
  address.value = location.origin + path
  qr.value = await QRCode.toDataURL(address.value, { width: 480, margin: 2 })
})

// ---- Your turn
const board = ref<InstanceType<typeof RaceBoard>>()
const ghost = ref<Ghost>()
const aim = ref<ItemId>()
const item = computed(() => snail.value?.item)
const ready = computed(() => playing.value && !!item.value && useful(view.value!.race!, item.value))
const stuck = computed(() => playing.value && !crawls(view.value!.race!, snail.value!).length)
watch([() => view.value?.serial, playing], () => {
  aim.value = undefined
})
function take() {
  if (!ready.value || !item.value) return
  if (aim.value) aim.value = undefined
  else if (ITEMS[item.value].aim === 'none') send({ use: true })
  else aim.value = item.value
}
const hint = computed(() => {
  const { race } = view.value!
  if (phase.value === 'grid') return 'Get ready…'
  if (!driver.value) return ''
  if (!playing.value) return driver.value.bot ? `${driver.value.name} is thinking` : `${driver.value.name}’s turn`
  if (aim.value === 'shell') return 'Which way does it roll?'
  if (aim.value) return aim.value === 'spark' ? 'Which fence burns?' : 'Which fence turns?'
  if (ghost.value?.why) return ghost.value.why
  if (ghost.value?.sure) return 'Put the fence here?'
  if (stuck.value && !snail.value!.fences) return 'You’re stuck'
  if (race!.goes > 1) return 'Your turn: two goes'
  return race!.dig ? 'Your turn. Fences don’t stop you' : 'Your turn'
})
const line = computed(() => view.value ? say(view.value) : '')

function keys(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement || event.ctrlKey || event.metaKey || event.altKey) return
  const key = event.key.toLowerCase()
  // Enter and Space on a button belong to the button.
  if (event.target instanceof HTMLButtonElement && (key === 'enter' || key === ' ')) return
  if (!board.value?.key(event)) {
    if (event.repeat) return
    if (key === 'e' && ready.value) take()
    else if ((key === 'p' || key === 'escape') && leading.value && pausable.value) send({ pause: !paused.value })
    else return
  }
  event.preventDefault()
}

// ---- Start, finish and the time in between
/** The three matches, by the server's clock, so a pause holds them too */
const lit = computed(() => phase.value === 'grid' ? [2400, 1600, 800].filter(at => (left.value ?? LIGHTS) <= at).length : 0)
watch(lit, now => now && loud.value && playSfx('countdown.beep'))
const card = ref(false)
let finish: ReturnType<typeof setTimeout> | undefined
watch([phase, () => view.value?.heat], ([now]) => {
  clearTimeout(finish)
  card.value = false
  if (now === 'turn' && view.value?.beat === beats && loud.value) playSfx('countdown.go')
  // First see who crawls over the line.
  if (now === 'line') {
    finish = setTimeout(() => {
      card.value = true
    }, 1900)
  }
}, { immediate: true })

// ---- Sound
const sprint = computed(() => order.value.some(({ togo }) => togo <= 2))
watch([() => loud.value && !paused.value && phase.value === 'turn', sprint], ([on, fast]) => {
  if (on) void startSong(fast ? 'escargosprint' : 'escargo')
  else stopSong()
})
let beats = 0
watch(() => view.value?.beat, (beat = 0) => {
  const first = beat !== beats + 1
  beats = beat
  if (first || !loud.value) return
  for (const item of view.value!.news) {
    if (item.kind === 'crawl') playSfx(item.hop ? 'snail.hop' : item.path.length > 2 ? 'snail.slide' : 'snail.crawl')
    if (item.kind === 'box') later(300, () => playSfx('snail.box'))
    if (item.kind === 'fence') playSfx('snail.fence')
    if (item.kind === 'burn') playSfx('snail.fire')
    if (item.kind === 'turn') playSfx('snail.gust')
    if (item.kind === 'thrush') playSfx('snail.thrush')
    if (item.kind === 'use' && ['coffee', 'mole', 'rain'].includes(item.item)) playSfx(`snail.${item.item}`)
    if (item.kind === 'shell') {
      playSfx('snail.shell')
      if (item.hit !== undefined) later(250 + item.path.length * 75, () => playSfx('snail.knock'))
    }
  }
})
watch(() => playing.value && view.value?.serial, now => now && loud.value && later(350, () => playSfx('snail.turn')))
watch(phase, (now) => {
  if (now === 'line' && loud.value) later(900, () => playSfx(!me.value || view.value?.race?.winner === you.value ? 'victory' : 'score.up'))
  if (now === 'podium' && loud.value) playSfx('victory')
})
watch(() => playing.value && view.value!.end ? seconds.value ?? 99 : 99, (left) => {
  if (loud.value && left > 0 && left <= 5) playSfx('countdown.beep')
})
const nth = (place: number) => ['1st', '2nd', '3rd', '4th'][place - 1]
</script>

<template>
  <div class="game" data-on="ink">
    <!-- At the door -->
    <div v-if="!view" class="door">
      <form v-if="asking" class="sheet" @submit.prevent="enter">
        <h2>{{ code ? 'Crawl to the start' : 'Open a room' }}</h2>
        <label for="guest">What’s your name?</label>
        <input id="guest" v-model="name" class="text-field" maxlength="20" required autocomplete="nickname">
        <Button type="submit" size="lg" icon="mdi:flag-checkered" :disabled="opening">{{ code ? `Join ${code}` : 'Open the room' }}</Button>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      </form>
      <div v-else class="sheet">
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
        <p v-else>Waking the snails…</p>
        <Button v-if="problem" @click="begin">Try again</Button>
      </div>
    </div>

    <!-- Before the cup -->
    <MatchLobby v-else-if="phase === 'lobby' && stage" hall slug="escargo" title="Escargo!" :open="stage" :left="wait" :people="view.people" :you="you" :inks="[...SHELLS]" rule="Be the first across the garden. Every turn you crawl a square, or put a match in somebody’s way." />
    <TvLobby v-else-if="phase === 'lobby' && tv" :code="view.code" :count="view.people.length" :people="names" :inks="[...SHELLS]" tip="Race your snail to the other side and put matches in everyone’s way. Up to four snails, and the computer steers the rest.">
      <div class="choice" role="group" aria-label="How many races">
        <button v-for="(races, i) in LENGTHS" :key="races" :aria-pressed="view.length === i" @click="send({ length: i })">{{ races === 1 ? '1 race' : `${races} races` }}</button>
      </div>
      <Button size="lg" icon="mdi:flag-checkered" :disabled="!view.people.length" @click="send({ start: true })">Start the cup</Button>
    </TvLobby>
    <div v-else-if="phase === 'lobby'" class="lobby">
      <div class="inner">
        <section>
          <h2>{{ view.solo ? 'The slowest Grand Prix there is' : `Room ${pass?.code}` }}</h2>
          <ul class="grid">
            <li v-for="i in PLAYERS" :key="i" :class="{ empty: i > view.people.length + bots, away: view.people[i - 1] && !view.people[i - 1]!.online }">
              <svg viewBox="-50 -56 100 108" aria-hidden="true"><SnailArt :ink="i - 1" /></svg>
              <span><b>{{ view.people[i - 1]?.name ?? (i <= view.people.length + bots ? 'Computer' : 'Free') }}</b>{{ view.people[i - 1]?.id === you ? ' (you)' : '' }}</span><WornBy v-if="view.people[i - 1]" :id="view.people[i - 1]!.id" />
              <button v-if="leading && view.people[i - 1] && view.people[i - 1]!.id !== you" :aria-label="`Remove ${view.people[i - 1]!.name}`" @click="send({ remove: view.people[i - 1]!.id })"><Icon name="mdi:close" /></button>
            </li>
          </ul>
          <template v-if="leading">
            <div v-if="view.people.length < PLAYERS" class="setting">
              <h3>Computer snails</h3>
              <div class="choice" role="group" aria-label="Computer snails">
                <button v-for="n in PLAYERS - view.people.length + 1 - (view.people.length < 2 ? 1 : 0)" :key="n" :aria-pressed="bots === n - (view.people.length < 2 ? 0 : 1)" @click="send({ bots: n - (view.people.length < 2 ? 0 : 1) })">{{ n - (view.people.length < 2 ? 0 : 1) || 'None' }}</button>
              </div>
            </div>
            <div v-if="bots" class="setting">
              <h3>They drive like</h3>
              <div class="choice" role="group" aria-label="How good the computer snails are">
                <button v-for="(level, i) in LEVELS" :key="level.name" :aria-pressed="view.level === i" @click="send({ level: i })">{{ ['Garden snails', 'Racers', 'Champions'][i] }}</button>
              </div>
            </div>
            <div class="setting">
              <h3>The cup</h3>
              <div class="choice" role="group" aria-label="How many races">
                <button v-for="(races, i) in LENGTHS" :key="races" :aria-pressed="view.length === i" @click="send({ length: i })">{{ races === 1 ? '1 race' : `${races} races` }}</button>
              </div>
            </div>
            <Button size="lg" icon="mdi:flag-checkered" @click="send({ start: true })">Start the cup</Button>
          </template>
          <p v-else>The first one in the room starts the cup{{ view.tv ? ', or the TV does' : '' }}.</p>
        </section>
        <section class="rules">
          <p><b>Get to the other side first.</b> Every turn you crawl one square, or put a match in somebody’s way as a fence. You can’t close anyone in.</p>
          <p><b>Slime is fast.</b> Step onto a slime trail, anyone’s, and you can slide one square further. So think about the lane you leave behind.</p>
          <p><b>Fences are matches.</b> A spark burns one down, and the fire jumps to every fence that touches it.</p>
          <p><b>Open the matchboxes.</b> What’s inside is extra and doesn’t cost your turn. The further behind you are, the better it gets.</p>
          <ul class="items">
            <li v-for="(about, id) in ITEMS" :key="id"><Icon :name="ICONS[id]" /><span><b>{{ about.name }}</b>{{ about.short }}</span></li>
          </ul>
        </section>
        <section v-if="!view.solo && !view.tv" class="ticket">
          <img v-if="qr" :src="qr" width="480" height="480" alt="QR code to join this room">
          <p class="code">{{ pass?.code }}</p>
          <Button variant="line" icon="mdi:share-variant" @click="invite('Escargo!', address)">{{ copied ? 'Copied' : 'Send the link' }}</Button>
        </section>
      </div>
    </div>

    <!-- The cup is over -->
    <div v-else-if="phase === 'podium'" class="lobby">
      <div class="honour">
        <h2>{{ podium[0]!.id === you ? 'You win the cup' : `${podium[0]!.name} wins the cup` }}</h2>
        <p>{{ podium[0]!.points }} {{ podium[0]!.points === 1 ? 'point' : 'points' }} in {{ view.gardens.length === 1 ? 'one race' : `${view.gardens.length} races` }}, at an average of 0.003 km/h.</p>
        <ol class="podium" :style="{ '--n': podium.length }">
          <li v-for="(one, i) in podium" :key="one.id" :style="{ order: [1, 0, 2, 3][i], '--step': [1, 0.7, 0.5, 0.28][i] }">
            <svg viewBox="-50 -56 100 108" aria-hidden="true"><SnailArt :ink="one.ink" /></svg>
            <b>{{ called(one) }}</b>
            <div><strong>{{ i + 1 }}</strong><span>{{ one.points }} pts</span></div>
          </li>
        </ol>
        <PlayHaul center />
        <div class="row">
          <Button v-if="leading" size="lg" icon="mdi:replay" @click="send({ again: true })">Race again</Button>
          <NightNext big /><NextUp v-if="stage" />
          <Button v-if="!tv" variant="line" @click="emit('exit')">Leave</Button>
        </div>
        <RateGame center />
      </div>
    </div>

    <!-- The race -->
    <div v-else class="table" :class="{ shared: tv }">
      <ul class="field" :class="{ many: field.length > 2 }">
        <li v-for="one in field" :key="one.id" :class="{ turn: driver?.id === one.id, away: !one.online && !one.bot }">
          <svg viewBox="-50 -56 100 108" aria-hidden="true"><SnailArt :ink="one.ink" /></svg>
          <span class="who"><b>{{ called(one) }}</b><span><span class="nth">{{ nth(one.place) }}, </span>{{ one.togo }} to go</span></span>
          <Icon v-if="one.item" :name="ICONS[one.item]" class="held" :aria-label="ITEMS[one.item].name" />
          <span class="left" role="img" :aria-label="`${one.fences} fences left`"><MatchStick :color="SHELLS[one.ink]" />{{ one.fences }}</span>
        </li>
      </ul>

      <div class="garden">
        <RaceBoard ref="board" :view="view" :you="you" :playing="playing" :aim="aim" @crawl="send({ to: $event })" @build="send({ slot: $event })" @target="send({ use: true, target: $event })" @ghost="ghost = $event" @cancel="aim = undefined" />
        <div v-if="phase === 'grid'" class="intro" role="status">
          <p>{{ view.gardens.length > 1 ? `Race ${view.heat + 1} of ${view.gardens.length}` : 'One race, winner takes all' }}</p>
          <h2>{{ GARDENS[view.gardens[view.heat]!]!.name }}</h2>
          <p>{{ GARDENS[view.gardens[view.heat]!]!.about }}</p>
          <div class="lights"><MatchStick v-for="i in 3" :key="i" :lit="lit >= i" /></div>
        </div>
      </div>

      <div class="side">
        <div class="now">
          <p class="status" role="status">{{ hint }}</p>
          <b v-if="driver && !driver.bot && view.end && seconds !== undefined" class="clock" :class="{ late: seconds <= 5 }" role="timer">{{ seconds }}</b>
          <button v-if="leading && pausable" class="stop" aria-label="Pause" @click="send({ pause: true })"><Icon name="mdi:pause" /></button>
        </div>
        <div v-if="playing && (ghost?.sure || aim)" class="row">
          <template v-if="ghost?.sure">
            <Button :icon="aim ? ICONS[aim] : 'mdi:check-bold'" :disabled="!!ghost.why" @click="board?.confirm()">{{ aim === 'spark' ? 'Burn it' : aim ? 'Turn it' : 'Put it here' }}</Button>
            <Button v-if="!aim" variant="line" icon="mdi:rotate-right" @click="board?.spin()">Turn</Button>
          </template>
          <Button variant="line" @click="board?.clear(); aim = undefined">{{ aim ? 'Keep it' : 'Cancel' }}</Button>
        </div>
        <template v-else>
          <button v-if="item" class="item" :class="{ ready }" :disabled="!ready" @click="take">
            <Icon :name="ICONS[item]" /><span><b>{{ ITEMS[item].name }}</b>{{ ITEMS[item].short }}</span><strong v-if="ready">Use it</strong>
          </button>
          <Button v-if="stuck" icon="mdi:arrow-right" variant="line" @click="send({ pass: true })">Wait a turn</Button>
          <p v-else-if="playing && view.heat === 0 && !item" class="tip">Tap a dot to crawl. Tap a line between two squares to put a fence there{{ snail!.fences ? '' : ', but you have none left' }}.</p>
        </template>
        <p v-if="phase !== 'grid'" :key="view.beat" class="line">{{ line }}</p>
        <p v-if="view.race?.rain" class="wet"><Icon name="mdi:weather-pouring" /> Wet ground: everyone can slide</p>
      </div>

      <div v-if="phase === 'line' && card" class="veil">
        <div class="sheet label">
          <h2>{{ view.race!.winner === you ? 'You crawl over the line first!' : `${racer(view.race!.winner!).name} wins this race` }}</h2>
          <ol class="places">
            <li v-for="(place, i) in view.places" :key="place.id" :class="{ mine: place.id === you }">
              <strong>{{ i + 1 }}</strong>
              <svg viewBox="-50 -56 100 108" aria-hidden="true"><SnailArt :ink="racer(place.id).ink" /></svg>
              <span><b>{{ called(racer(place.id)) }}</b>{{ place.togo ? `${place.togo} ${place.togo === 1 ? 'square' : 'squares'} short` : 'Finished' }}</span>
              <span class="points"><b>{{ racer(place.id).points }}</b>{{ place.points ? `+${place.points}` : '' }}</span>
            </li>
          </ol>
          <div class="row">
            <Button v-if="tv || !me?.ready" :icon="view.heat + 1 < view.gardens.length ? 'mdi:arrow-right' : 'mdi:trophy'" @click="send({ ready: true })">{{ view.heat + 1 < view.gardens.length ? `Next: ${GARDENS[view.gardens[view.heat + 1]!]!.name.replace(/^T/, 't')}` : 'To the podium' }}</Button>
            <p v-else>Waiting for the others…</p>
            <p v-if="seconds !== undefined">{{ seconds }} s</p>
          </div>
        </div>
      </div>
    </div>

    <PlayCard v-if="paused" title="Red flag">
      <p>The race is paused. Hard to tell, we know.</p>
      <template v-if="leading" #actions><Button icon="mdi:play" @click="send({ pause: false })">Go on</Button></template>
    </PlayCard>
    <p v-if="lost" class="lost" role="status">Lost the connection. Finding your snail again…</p>
  </div>
</template>

<style scoped>
.game {
  position: relative;
  container-type: size;
  height: 100%;
  color: var(--color-ink);
  background: #d3e97a;
}
.game :focus-visible {
  outline-color: var(--color-ink);
}
.door {
  display: grid;
  place-items: center;
  height: 100%;
  padding: 16px;
}
.door .sheet {
  display: grid;
  gap: 14px;
  width: min(100%, 420px);
}
.door h2 {
  font-size: clamp(32px, 9cqw, 48px);
}
.problem {
  padding: 12px 16px;
  background: var(--color-paper);
}
.away {
  opacity: 0.55;
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

/* ---- Before the cup */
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
.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  width: 100%;
}
.grid li {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 60px;
  padding: 4px 8px;
  overflow-wrap: anywhere;
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.grid .empty {
  background: none;
  border-style: dashed;
}
.empty svg {
  opacity: 0.3;
}
.grid svg {
  flex: none;
  width: 42px;
}
.grid button {
  display: grid;
  place-items: center;
  flex: none;
  width: 44px;
  height: 44px;
  margin: 0 -8px 0 auto;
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
  margin-bottom: 4px;
}
.choice button {
  flex: 1;
  min-height: 48px;
  padding: 4px 8px;
  font-weight: 700;
  line-height: 1.15;
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.choice [aria-pressed='true'] {
  background: var(--color-sulphur);
  box-shadow: inset 0 0 0 2px var(--color-ink);
}
.rules p {
  line-height: 1.4;
}
.rules p b {
  display: block;
  font: 400 1.1em/1.3 var(--font-display);
}
.items {
  display: grid;
  width: 100%;
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.items li {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 12px;
  line-height: 1.25;
}
.items li + li {
  border-top: 1px solid #151a2e44;
}
.items .iconify {
  flex: none;
  font-size: 28px;
}
.items b {
  display: block;
}
.inner .ticket {
  justify-items: center;
  align-self: start;
  gap: 10px;
  padding: 16px;
  background: var(--color-paper);
  border-radius: 4px;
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

/* ---- The race */
.table {
  --board: min(100cqw - 8px, 100cqh - 214px);
  display: grid;
  grid-template: 'field' auto 'garden' auto 'side' minmax(0, 1fr) / var(--board);
  gap: 6px;
  justify-content: center;
  height: 100%;
  padding-top: 4px;
}
.field {
  grid-area: field;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
}
.field li {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  height: 44px;
  padding-inline: 4px 8px;
  border: 2px solid transparent;
  border-radius: 4px;
}
.field .turn {
  background: var(--color-paper);
  border-color: var(--color-ink);
}
.field svg:not(.match) {
  flex: none;
  width: 32px;
}
.who {
  flex: 1;
  min-width: 0;
  font-size: 16px;
  line-height: 1.1;
}
.who > * {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.held {
  flex: none;
  font-size: 22px;
}
.left {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 30px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.garden {
  grid-area: garden;
  position: relative;
}
.side {
  grid-area: side;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow-y: auto;
  padding: 0 6px max(8px, env(safe-area-inset-bottom));
}
.now {
  display: flex;
  align-items: center;
  gap: 8px;
}
.status {
  flex: 1;
  font: 400 clamp(19px, 2.6cqmin, 34px)/1.2 var(--font-display);
}
.clock {
  min-width: 2ch;
  text-align: right;
  font: 400 clamp(24px, 3.4cqmin, 46px)/1 var(--font-display);
  font-variant-numeric: tabular-nums;
}
.late {
  color: var(--color-match);
}
.stop {
  flex: none;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-block: -8px;
  font-size: 26px;
}
.item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 8px 12px;
  text-align: left;
  line-height: 1.2;
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.item.ready {
  background: var(--color-sulphur);
  box-shadow: inset 0 0 0 2px var(--color-ink);
}
.item .iconify {
  flex: none;
  font-size: 32px;
}
.item > span {
  flex: 1;
}
.item b {
  display: block;
}
.item strong {
  flex: none;
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 4px;
}
.tip,
.line {
  line-height: 1.3;
}
.line {
  font-weight: 700;
  animation: say 0.25s;
}
@keyframes say {
  from {
    transform: translateY(6px);
    opacity: 0;
  }
}
.wet {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
}
.wet .iconify {
  font-size: 24px;
}
.intro {
  position: absolute;
  inset: 50% 0 auto;
  translate: 0 -50%;
  display: grid;
  justify-items: center;
  gap: 6px;
  padding: clamp(14px, 3cqmin, 32px) 12px;
  font-size: clamp(16px, 2.2cqmin, 28px);
  font-weight: 700;
  text-align: center;
  color: var(--color-paper);
  background: var(--color-ink);
  animation: sweep 0.35s both;
}
.intro h2 {
  font-size: clamp(26px, 6cqmin, 68px);
}
.lights {
  display: flex;
  gap: 26px;
  height: clamp(64px, 11cqmin, 120px);
  margin-top: clamp(26px, 5cqmin, 56px);
}
@keyframes sweep {
  from {
    clip-path: inset(0 100% 0 0);
  }
  to {
    clip-path: inset(0);
  }
}

/* ---- The finish */
.veil {
  position: absolute;
  z-index: 2;
  inset: 0;
  display: grid;
  place-items: center;
  overflow-y: auto;
  padding: 12px;
  background: #10131fa6;
}
.label {
  display: grid;
  gap: 14px;
  width: min(100%, 540px);
  padding: clamp(16px, 2.6cqmin, 28px);
  background: var(--color-paper);
  border: 3px solid var(--color-ink);
  border-radius: 4px;
  animation: deal 0.3s cubic-bezier(0.2, 0.9, 0.3, 1.1) backwards;
}
.shared .label {
  width: min(70cqw, 900px);
  font-size: clamp(18px, 2.2cqmin, 30px);
}
@keyframes deal {
  from {
    transform: translateY(40px) rotate(-3deg);
    opacity: 0;
  }
}
.label h2 {
  font-size: clamp(25px, 4cqmin, 52px);
}
.places li {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 8px;
  line-height: 1.2;
}
.places li + li {
  border-top: 1px solid #151a2e44;
}
.places .mine {
  background: var(--color-sulphur);
}
.places svg {
  flex: none;
  width: 2.6em;
}
.places strong {
  min-width: 1ch;
  font: 400 1.5em/1 var(--font-display);
}
.places li > span {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.places b {
  display: block;
}
.places .points {
  flex: none;
  text-align: right;
}
.points b {
  font: 400 1.4em/1 var(--font-display);
}
.honour {
  display: grid;
  justify-items: center;
  gap: 16px;
  width: min(100%, 900px);
  margin: auto;
  text-align: center;
}
.honour h2 {
  font-size: clamp(32px, 7cqmin, 84px);
}
.honour > p {
  font-size: clamp(17px, 2.4cqmin, 30px);
}
.honour .row {
  justify-content: center;
}
.podium {
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  align-items: end;
  gap: 6px;
  width: 100%;
  height: clamp(250px, 50cqh, 560px);
}
.podium li {
  display: grid;
  grid-template-rows: auto auto calc(var(--step) * clamp(90px, 24cqh, 280px));
  justify-items: center;
  gap: 4px;
  font-size: clamp(16px, 2.4cqmin, 28px);
  overflow-wrap: anywhere;
}
.podium svg {
  width: clamp(64px, 15cqmin, 170px);
}
.podium div {
  display: grid;
  place-content: center;
  width: 100%;
  overflow: hidden;
  font-weight: 700;
  line-height: 1.1;
  color: var(--color-paper);
  background: var(--color-ink);
  border-radius: 4px 4px 0 0;
}
.podium strong {
  font: 400 1.5em/1 var(--font-display);
  color: var(--color-sulphur);
}
.lost {
  position: absolute;
  z-index: 6;
  inset: 0 0 auto;
  padding: 10px 16px;
  background: var(--color-sulphur);
  font-weight: 700;
  text-align: center;
}

@container (min-width: 480px) and (min-aspect-ratio: 11/10) {
  .table {
    --board: min(100cqh - 24px, 62cqw);
    grid-template: 'garden field' auto 'garden side' minmax(0, 1fr) / var(--board) minmax(0, 480px);
    align-content: center;
    gap: 16px clamp(16px, 2.6cqw, 52px);
    padding: 12px;
  }
  .field {
    grid-template-columns: 1fr;
    align-self: start;
  }
  .field li {
    height: clamp(44px, 8cqh, 84px);
    padding-inline: 10px 14px;
    gap: 12px;
  }
  .field svg:not(.match) {
    width: clamp(32px, 6cqh, 64px);
  }
  .who {
    font-size: clamp(16px, 2.6cqmin, 28px);
  }
  .held {
    font-size: clamp(24px, 4cqmin, 44px);
  }
  .left {
    height: clamp(30px, 5cqmin, 56px);
    font-size: clamp(18px, 2.8cqmin, 30px);
  }
  .side {
    gap: 14px;
  }
  .tip,
  .line,
  .wet {
    font-size: clamp(16px, 2.2cqmin, 26px);
  }
}
@container (min-width: 480px) and (min-aspect-ratio: 11/10) and (max-height: 480px) {
  .table {
    gap: 6px 14px;
    padding: 6px;
  }
  .field.many {
    grid-template-columns: 1fr 1fr;
  }
}
@container (min-width: 480px) and (max-width: 760px) and (min-aspect-ratio: 11/10) {
  .field li {
    gap: 5px;
    padding-inline: 4px;
  }
  .field svg:not(.match) {
    width: 24px;
  }
  .many .nth {
    display: none;
  }
}
</style>
