<script setup lang="ts">
import QRCode from 'qrcode'
import SparkCurve from '~/games/brightspark/SparkCurve.vue'
import SparkFigure from '~/games/brightspark/SparkFigure.vue'
import SparkFuse from '~/games/brightspark/SparkFuse.vue'
import SparkPeople from '~/games/brightspark/SparkPeople.vue'
import SparkTile from '~/games/brightspark/SparkTile.vue'
import { brighterThan, LENGTHS, MATCHES, POINTS, ranking, type Candidate, type SparkMine, type SparkView } from '~/games/brightspark/engine'
import type { Tile } from '~/games/brightspark/figures'
import { LETTERS, seatLook } from '~/games/brightspark/look'
import { ORDER, PAPERS, type Paper } from '~/games/brightspark/question'

const emit = defineEmits<{ score: [score: number | undefined]; exit: [] }>()
const BEST = 'vibegames.brightspark.best'
const route = useRoute()
const { playerName, known, initPlayer, setPlayerName } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { copied, invite } = useInvite()
const { active, ticket } = useNight()
const { view, mine, you, tv, leading, left, problem, lost, opening, code, create, join, resume, send } = useTable<SparkView, SparkMine>('/spark', 'brightspark', ({ phase, people }, you) => phase === 'final' ? ranked(people.map(({ score }) => score), people.find(({ id }) => id === you)?.score ?? 0) : undefined)

/** With a TV in the room the phones stay quiet. */
const loud = computed(() => !!view.value && (tv.value || !view.value.tv))
const asking = ref(false)
const name = ref('')
const qr = ref('')
const address = ref('')
const strike = ref(false)
const best = ref(0)
const wasBest = ref(false)

function enter() {
  setPlayerName(name.value)
  if (code.value) join(code.value)
  else create()
}
function begin() {
  if (route.query.tv === '1' && !code.value) return create({ tv: true })
  if (route.query.play === '1') return create({ solo: true })
  // Tonight's guests said who they are at the door.
  if (active.value || known.value) return enter()
  asking.value = true
}
onMounted(() => {
  initPlayer()
  name.value = playerName.value
  try {
    best.value = Number(localStorage.getItem(BEST)) || 0
  } catch {
    // Storage is blocked; the best score lasts as long as the page.
  }
  resume(code.value, begin)
  window.addEventListener('keydown', keys)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', keys)
  stopSong()
  emit('score', undefined)
})

const phase = computed(() => view.value?.phase)
const question = computed(() => view.value?.question)
const result = computed(() => view.value?.result)
const me = computed(() => view.value?.people.find(({ id }) => id === you.value))
const standings = computed(() => ranking(view.value?.people ?? []))
const place = (person: Candidate) => standings.value.filter(({ score }) => score > person.score).length + 1
const paper = computed(() => view.value?.paper && PAPERS[view.value.paper])
const paused = computed(() => view.value?.paused != null)
const points = computed(() => POINTS[(question.value?.level ?? 1) - 1]!)
const open = computed(() => phase.value === 'ask' && !!me.value && !me.value.ready && !paused.value && !lost.value)
const answered = computed(() => view.value?.people.filter(({ ready }) => ready).length ?? 0)
const withTiles = computed(() => typeof question.value?.options[0] !== 'string')
/** Columns for the answers, by how much room they need */
const columns = computed(() => {
  const options = question.value?.options ?? []
  if (withTiles.value) return options.length === 4 ? 4 : 3
  if (options.every(option => /^(\d+|.)$/.test(option as string))) return options.length > 4 ? 3 : 2
  return Math.max(...options.map(option => option.length)) < 17 ? 2 : 1
})
const pickers = (i: number) => result.value ? view.value!.people.filter(({ id }) => result.value!.picks[id] === i) : []
const verdict = computed(() => {
  if (!result.value || !me.value) return
  const pick = result.value.picks[you.value], right = pick === result.value.answer, lit = result.value.struck.includes(you.value), { gain } = me.value
  return { right, title: right ? lit ? 'Blazing!' : 'Right!' : pick === undefined ? 'Time’s up' : lit ? 'Burnt fingers' : 'Not this time', gain: gain ? (gain > 0 ? '+' : '−') + Math.abs(gain) : '' }
})
const winner = computed(() => standings.value[0])
const rank = (iq: number) => iq < 80 ? 'Damp match' : iq < 95 ? 'Slow burner' : iq < 106 ? 'Steady flame' : iq < 120 ? 'Bright spark' : iq < 134 ? 'Blowtorch' : 'Firework'
/** The paper someone did best, and how they did on each */
const sheet = (person: Candidate) => ORDER.flatMap(paper => person.papers?.[paper] ? [{ paper, right: person.papers[paper]![0], asked: person.papers[paper]![1] }] : [])
const strength = (person: Candidate) => {
  const top = [...sheet(person)].sort((a, b) => b.right / b.asked - a.right / a.asked)[0]
  return top?.right ? PAPERS[top.paper].short : ''
}
/** A sign for each paper's title page */
const EMBLEMS: Record<Paper, Tile> = {
  patterns: [{ s: 'circle', x: 27, y: 27, r: 15, c: 0 }, { s: 'square', x: 73, y: 27, r: 15, c: 2 }, { s: 'square', x: 27, y: 73, r: 15, c: 2 }, { s: 'circle', x: 73, y: 73, r: 15, c: 0 }],
  numbers: [{ s: 'cross', x: 28, y: 28, r: 15, c: 0 }, { s: 'bar', x: 72, y: 28, r: 14, c: 3 }, { s: 'cross', x: 28, y: 72, r: 15, c: 2, a: 45 }, { s: 'bar', x: 72, y: 65, r: 14, c: 3 }, { s: 'bar', x: 72, y: 79, r: 14, c: 3 }],
  space: [{ s: 'square', x: 30, y: 30, r: 13, c: 1 }, { s: 'square', x: 30, y: 54, r: 13, c: 1 }, { s: 'square', x: 54, y: 54, r: 13, c: 1 }, { s: 'square', x: 78, y: 54, r: 13, c: 1 }, { s: 'square', x: 54, y: 78, r: 13, c: 1 }],
  memory: [{ s: 'star', x: 30, y: 30, r: 16, c: 2 }, { s: 'moon', x: 72, y: 30, r: 15, c: 1 }, { s: 'heart', x: 30, y: 72, r: 15, c: 0 }, { s: 'rect', x: 71, y: 71, r: 17, h: 17, c: -1, f: 3 }],
  words: [{ s: 'rect', x: 50, y: 50, r: 34, h: 24, c: 2 }, { s: 'bar', x: 50, y: 42, r: 22, c: 3 }, { s: 'bar', x: 42, y: 58, r: 14, c: 3 }],
  knowledge: [{ s: 'circle', x: 50, y: 50, r: 34, c: 1 }, { s: 'star', x: 50, y: 50, r: 21, c: 2 }]
}

const pass = computed(() => view.value && ticket(view.value.code))
watch(() => pass.value?.path, async (path) => {
  if (!path) return
  address.value = location.origin + path
  qr.value = await QRCode.toDataURL(address.value, { width: 480, margin: 2 })
})
watch(() => view.value?.serial, () => {
  strike.value = false
})
watch(() => phase.value && phase.value !== 'lobby' ? me.value?.score : undefined, score => emit('score', score))

function answer(choice: number) {
  if (!open.value || choice >= question.value!.options.length) return
  send({ answer: choice, strike: strike.value })
  playSfx('spark.lock')
}
function light() {
  if (!open.value || !mine.value?.matches) return
  strike.value = !strike.value
  if (strike.value) playSfx('spark.strike')
}
const skip = () => send({ skip: true })
function keys(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
  const key = event.key.toLowerCase(), choice = '123456'.includes(key) ? Number(key) - 1 : LETTERS.toLowerCase().indexOf(key)
  if ((key === 'p' || key === 'escape') && leading.value && view.value?.end) send({ pause: !paused.value })
  else if (key === 'm') light()
  else if ((key === 'enter' || key === ' ') && leading.value && phase.value === 'reveal' && !(event.target instanceof HTMLButtonElement)) skip()
  else if (choice >= 0) answer(choice)
  else return
  event.preventDefault()
}

// ---- Sound
watch(() => [loud.value, phase.value, view.value?.serial, paused.value] as const, ([on, phase, serial, paused], before) => {
  if (!on || paused) return stopSong()
  if (serial === before?.[2] && !before?.[3]) return
  if (phase === 'ask' || phase === 'study') void startSong('brightspark')
  else stopSong()
  if (serial === before?.[2]) return
  if (phase === 'intro') playSfx('spark.paper')
  else if (phase === 'reveal') playSfx(tv.value || !verdict.value ? 'spark.reveal' : verdict.value.right ? 'spark.right' : 'spark.wrong')
  else if (phase === 'final') playSfx('spark.final')
})
watch(() => phase.value === 'ask' && !paused.value && left.value !== undefined ? Math.ceil(left.value / 1000) : 9, (seconds) => {
  if (loud.value && seconds > 0 && seconds <= 3) playSfx('countdown.beep')
})

watch(phase, (now) => {
  if (now !== 'final' || !me.value?.iq) return
  wasBest.value = me.value.iq > best.value
  if (!wasBest.value) return
  best.value = me.value.iq
  try {
    localStorage.setItem(BEST, String(best.value))
  } catch {
    // Without storage it is forgotten.
  }
})
const again = () => send({ again: true })
const names = (people: Candidate[]) => people.map(({ id, name }) => ({ id, name }))
</script>

<template>
  <div class="game" :class="{ crowd: (view?.people.length ?? 0) > 6 }" data-on="ink">
    <!-- At the door -->
    <div v-if="!view" class="door">
      <form v-if="asking" class="card" @submit.prevent="enter">
        <h2>{{ code ? 'Take your seat' : 'Open a room' }}</h2>
        <label for="candidate">What name goes on your paper?</label>
        <input id="candidate" v-model="name" class="text-field" maxlength="20" required autocomplete="nickname">
        <Button type="submit" size="lg" icon="mdi:pencil" :disabled="opening">{{ code ? `Join ${code}` : 'Open the room' }}</Button>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      </form>
      <div v-else class="card">
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
        <p v-else>Sharpening the pencils…</p>
        <Button v-if="problem" @click="begin">Try again</Button>
      </div>
    </div>

    <!-- Before the test -->
    <TvLobby v-else-if="phase === 'lobby' && tv" :code="view.code" :count="view.people.length" :people="names(view.people)" :inks="view.people.map(({ id }) => seatLook(id).ink)" tip="Everyone takes the same test on their own phone. Fast right answers earn the most.">
      <div class="lengths" role="group" aria-label="Length of the test">
        <button v-for="length in LENGTHS" :key="length" :class="{ on: view.length === length }" :aria-pressed="view.length === length" @click="send({ length })"><b>{{ length }}</b> questions</button>
      </div>
      <Button size="lg" icon="mdi:pencil" :disabled="!view.people.length" @click="send({ start: true })">Start the test</Button>
    </TvLobby>
    <div v-else-if="phase === 'lobby'" class="lobby">
      <div class="inner">
        <section>
          <h2>{{ view.solo ? 'Ready when you are' : `Room ${pass?.code}` }}</h2>
          <ul v-if="!view.solo" class="list">
            <li v-for="person in view.people" :key="person.id" :data-on="seatLook(person.id).on" :style="{ background: seatLook(person.id).ink }" :class="{ away: !person.online }">
              <b>{{ person.name }}</b><WornBy :id="person.id" /><span v-if="person.id === you">you</span>
              <button v-if="leading && person.id !== you" :aria-label="`Remove ${person.name}`" @click="send({ remove: person.id })"><Icon name="mdi:close" /></button>
            </li>
          </ul>
          <template v-if="leading">
            <div class="lengths" role="group" aria-label="Length of the test">
              <button v-for="length in LENGTHS" :key="length" :class="{ on: view.length === length }" :aria-pressed="view.length === length" @click="send({ length })"><b>{{ length }}</b> questions</button>
            </div>
            <Button size="lg" icon="mdi:pencil" @click="send({ start: true })">Start the test</Button>
          </template>
          <p v-else>The first one in the room starts the test{{ view.tv ? ', or the TV does' : '' }}.</p>
          <p v-if="best">Your best IQ so far: <b>{{ best }}</b></p>
        </section>
        <ul class="rules" :class="{ late: !view.solo && !view.tv }">
          <li><b>Six papers.</b> Patterns, words, memory, numbers, knowledge and space.</li>
          <li><b>One try, and the match is burning.</b> A right answer earns the most in the first seconds, and half at the end.</li>
          <li class="matchy"><span><MatchStick v-for="i in MATCHES" :key="i" /></span><span><b>You have {{ MATCHES }} matches.</b> Strike one before you answer and a right answer counts double. A wrong one costs you points.</span></li>
        </ul>
        <div v-if="!view.solo && !view.tv" class="ticket">
          <img v-if="qr" :src="qr" width="480" height="480" alt="QR code to join this room">
          <p class="code">{{ pass?.code }}</p>
          <Button variant="line" icon="mdi:share-variant" @click="invite('Bright Spark', address)">{{ copied ? 'Copied' : 'Send the link' }}</Button>
        </div>
      </div>
    </div>

    <!-- A new paper -->
    <div v-else-if="phase === 'intro' && paper" :key="view.serial" class="intro" :data-on="paper.on" :style="{ background: paper.ground }">
      <div class="title">
        <SparkTile :tile="EMBLEMS[view.paper!]" />
        <p>Paper {{ ORDER.indexOf(view.paper!) + 1 }} of {{ ORDER.length }}</p>
        <h2>{{ paper.title }}</h2>
        <p>{{ paper.line }}</p>
      </div>
      <ol v-if="view.round && view.people.length > 1" class="list">
        <li v-for="person in standings" :key="person.id" :data-on="seatLook(person.id).on" :style="{ background: seatLook(person.id).ink }" :class="{ away: !person.online }"><span>{{ place(person) }}</span><b>{{ person.id === you ? 'You' : person.name }}</b><span class="n">{{ person.score }}</span></li>
      </ol>
    </div>

    <!-- The result -->
    <div v-else-if="phase === 'final'" class="final" :class="{ shared: tv }">
      <div class="head">
        <template v-if="me?.iq">
          <p class="iq">IQ <b>{{ me.iq }}</b></p>
          <div>
            <h2>{{ rank(me.iq) }}</h2>
            <p>Brighter than {{ brighterThan(me.iq) }} of every 100 matches in the box.<template v-if="wasBest"> Your best so far!</template></p>
          </div>
        </template>
        <div v-else-if="winner">
          <h2>{{ winner.name }} is the brightest spark</h2>
          <p>An IQ of {{ winner.iq }} tonight<template v-if="strength(winner)">, and sharpest at {{ strength(winner) }}</template>.</p>
        </div>
      </div>
      <div class="bell"><SparkCurve :people="view.people" :me="you" /></div>
      <div class="after">
        <ul v-if="me" class="papers">
          <li v-for="{ paper: key, right, asked } in sheet(me)" :key="key"><span>{{ PAPERS[key].title }}</span><span class="dots" :aria-label="`${right} of ${asked} right`"><MatchStick v-for="i in asked" :key="i" :lit="i <= right" :color="i <= right ? undefined : '#151a2e'" /></span></li>
        </ul>
        <ol v-if="view.people.length > 1" class="list">
          <li v-for="person in standings" :key="person.id" :data-on="seatLook(person.id).on" :style="{ background: seatLook(person.id).ink }">
            <span>{{ place(person) }}</span><b>{{ person.id === you ? 'You' : person.name }}</b><small v-if="tv && strength(person)">{{ strength(person) }}</small><span class="n">{{ person.iq }}</span>
          </li>
        </ol>
        <PlayHaul />
        <div class="row">
          <Button v-if="leading" icon="mdi:replay" @click="again">Another test</Button>
          <NightNext big />
          <Button v-if="!tv" variant="line" @click="emit('exit')">Leave</Button>
        </div>
        <RateGame />
        <p class="small">Just for fun. A real IQ test takes an hour, a quiet room and a psychologist.</p>
      </div>
    </div>

    <!-- A question -->
    <div v-else-if="question" class="sheet" :class="{ plain: !question.figure, study: phase === 'study', shared: tv }">
      <header>
        <p class="tab" :data-on="PAPERS[question.paper].on" :style="{ background: PAPERS[question.paper].ground }">{{ PAPERS[question.paper].title }}</p>
        <p class="count">{{ view.round + 1 }} of {{ view.length }}</p>
        <p class="worth">{{ points }} points</p>
        <button v-if="leading && view.end && !tv" class="hold" aria-label="Pause" @click="send({ pause: true })"><Icon name="mdi:pause" /></button>
      </header>
      <SparkFuse v-if="view.end && phase !== 'reveal'" :key="view.serial" :left="left ?? 0" :duration="view.duration" :still="paused" />
      <div v-else class="nofuse" />
      <div v-if="!paused" :key="view.round + (phase === 'study' ? 's' : '')" class="work">
        <h2 :class="{ long: question.ask.length > 75 }">{{ question.ask }}</h2>
        <div v-if="question.figure" class="stand"><SparkFigure :figure="question.figure" :solution="result && question.options[result.answer]" /></div>
        <div v-if="question.options.length" class="options" :class="{ pictures: withTiles, four: columns === 4, one: columns === 1 }" :style="{ '--cols': columns }">
          <button
            v-for="(option, i) in question.options" :key="i" class="option" :disabled="!open"
            :class="{ mine: mine?.pick === i, right: result?.answer === i, wrong: result && result.answer !== i, hot: strike && open }"
            :aria-label="typeof option === 'string' ? undefined : `Answer ${LETTERS[i]}`" @click="answer(i)"
          >
            <i>{{ LETTERS[i] }}</i>
            <b v-if="typeof option === 'string'">{{ option }}</b><SparkTile v-else :tile="option" bare />
            <SparkPeople v-if="result && view.people.length > 1" :people="pickers(i)" :struck="result.struck" />
          </button>
        </div>
        <div v-if="phase !== 'study'" class="below">
          <template v-if="result">
            <p v-if="verdict" class="verdict" :class="{ right: verdict.right }" role="status"><b>{{ verdict.title }}</b><b>{{ verdict.gain }}</b></p>
            <p v-if="result.why" class="why">{{ result.why }}</p>
            <Button v-if="leading && !tv" icon="mdi:arrow-right" @click="skip">{{ view.round + 1 === view.length ? 'See the result' : 'Next' }}</Button>
          </template>
          <template v-else-if="me">
            <p v-if="me.ready" role="status"><b>Your answer is in.</b> {{ view.people.length > 1 ? `${answered} of ${view.people.length} are done.` : '' }}</p>
            <button v-else class="strike" :class="{ on: strike }" :disabled="!mine?.matches || !open" :aria-pressed="strike" @click="light">
              <span class="sticks"><MatchStick v-for="i in MATCHES" :key="i" :color="i > (mine?.matches ?? 0) ? '#8b8f9f' : undefined" :lit="strike && i === mine?.matches" /></span>
              <span v-if="!mine?.matches">No matches left</span>
              <span v-else-if="strike"><b>Lit!</b> Right: double. Wrong: −{{ points / 2 }}</span>
              <span v-else><b>Strike a match</b> for double</span>
            </button>
          </template>
        </div>
      </div>
      <footer v-if="tv">
        <ol>
          <li v-for="person in view.people" :key="person.id" :data-on="seatLook(person.id).on" :style="{ background: seatLook(person.id).ink }" :class="{ away: !person.online, done: person.ready && !result }">
            <b>{{ person.name }}</b><Icon v-if="person.ready && !result" name="mdi:check-bold" aria-label="has answered" />
            <span v-if="result && person.gain" class="n">{{ person.gain > 0 ? '+' : '−' }}{{ Math.abs(person.gain) }}</span><span v-else class="n">{{ person.score }}</span>
          </li>
        </ol>
        <Button v-if="result" icon="mdi:arrow-right" @click="skip">Next</Button>
        <Button v-else variant="line" icon="mdi:pause" @click="send({ pause: true })">Pause</Button>
      </footer>
    </div>

    <PlayCard v-if="paused" title="Pencils down">
      <p>The test is paused, and the question is face down.</p>
      <template v-if="leading" #actions><Button icon="mdi:play" @click="send({ pause: false })">Go on</Button></template>
    </PlayCard>
    <p v-if="lost" class="lost" role="status">Lost the connection. Finding your seat again…</p>
  </div>
</template>

<style scoped>
.game {
  --mint: #7fd8be;
  position: relative;
  container-type: size;
  height: 100%;
  color: var(--color-ink);
  background: var(--mint);
}
.game :focus-visible {
  outline-color: var(--color-ink);
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.n {
  font: 400 1.1em/1 var(--font-display);
  font-variant-numeric: tabular-nums;
}
.door {
  display: grid;
  place-items: center;
  height: 100%;
  padding: 16px;
}
.door .card {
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
  border-left: 10px solid var(--color-match);
}

/* ---- Before the test */
.lobby {
  display: grid;
  height: 100%;
  overflow-y: auto;
  padding: clamp(16px, 3cqw, 56px);
}
.inner {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 290px), 1fr));
  gap: 28px clamp(24px, 4cqw, 64px);
  width: min(100%, 1180px);
  margin: auto;
}
.lobby section {
  display: grid;
  align-content: start;
  gap: 14px;
}
.lobby h2 {
  font-size: clamp(28px, 3cqw, 44px);
}
.list {
  display: grid;
  align-content: start;
  gap: 5px;
}
.list li {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 2.4em;
  padding: 2px 12px;
  color: var(--on);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
  line-height: 1.2;
}
.list b {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.list button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-right: -12px;
}
.away {
  opacity: 0.55;
}
.lengths {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.lengths button {
  flex: 1;
  display: grid;
  justify-items: center;
  min-height: 62px;
  padding: 6px 10px;
  font-weight: 600;
  line-height: 1.15;
  border: 2px solid var(--color-ink);
  border-radius: 4px;
  white-space: nowrap;
}
.lengths b {
  font: 400 1.3em/1 var(--font-display);
}
.lengths .on {
  background: var(--color-sulphur);
  box-shadow: inset 0 0 0 2px var(--color-ink);
}
.rules {
  display: grid;
  align-content: start;
  gap: 16px;
  line-height: 1.4;
}
.rules b {
  display: block;
  font: 400 1.1em/1.3 var(--font-display);
}
.matchy {
  display: flex;
  gap: 16px;
}
.matchy > :first-child {
  display: flex;
  gap: 3px;
  height: 84px;
}
.ticket {
  display: grid;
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
  font: 400 clamp(28px, 3cqw, 44px)/1 var(--font-display);
  white-space: nowrap;
  user-select: all;
}

/* ---- A new paper */
.intro {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  align-content: center;
  justify-content: center;
  gap: 4cqh 8cqw;
  height: 100%;
  padding: 16px 5cqw;
  overflow: hidden;
  color: var(--on);
}
.title {
  flex: 0 1 560px;
  font-size: clamp(19px, 2.4cqmin, 34px);
  line-height: 1.3;
}
.title .tile {
  width: min(24cqmin, 260px);
  margin-bottom: 3cqh;
  rotate: -4deg;
  animation: stamp 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.3) backwards;
}
.title h2 {
  margin: 0.08em 0 0.2em;
  font-size: clamp(48px, 15cqmin, 170px);
}
.intro .title:only-child {
  flex-basis: 900px;
}
.intro .list {
  flex: 0 1 480px;
  min-width: min(100%, 280px);
  font-size: clamp(16px, min(2.2cqw, 3.2cqh), 30px);
}
@keyframes stamp {
  from {
    transform: scale(1.7) rotate(14deg);
    opacity: 0;
  }
}

/* ---- A question: a sheet of squared paper */
.sheet {
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr) auto;
  gap: clamp(8px, 1.6cqh, 20px);
  height: 100%;
  padding: clamp(10px, 1.8cqh, 28px) clamp(14px, 3cqw, 60px) max(12px, env(safe-area-inset-bottom));
  background: linear-gradient(#cde0f080 1px, #0000 1px) 0 0 / 26px 26px, linear-gradient(90deg, #cde0f080 1px, #0000 1px) 0 0 / 26px 26px, var(--color-paper);
}
.sheet header {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 36px;
  font-size: clamp(16px, 1.5cqw, 28px);
  font-weight: 700;
}
.tab {
  padding: 0.2em 0.7em;
  font: 400 1.05em/1.3 var(--font-display);
  color: var(--on);
  border-radius: 4px;
}
.worth {
  margin-left: auto;
}
.hold {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin: -6px -10px -6px -6px;
  font-size: 24px;
}
.nofuse {
  height: 12px;
}
.sheet > .fuse,
.nofuse {
  margin-top: clamp(4px, 1cqh, 12px);
}
.work {
  display: grid;
  grid-template-rows: auto minmax(112px, 1fr) auto auto;
  gap: clamp(8px, 1.8cqh, 22px);
  min-height: 0;
  margin: -5px;
  padding: 5px;
  overflow: hidden auto;
  animation: slide 0.35s ease-out;
}
@keyframes slide {
  from {
    transform: translateX(28px);
    opacity: 0;
  }
}
.work h2 {
  font-size: clamp(20px, min(5.4cqw, 3.4cqh), 46px);
  line-height: 1.18;
}
.work h2.long {
  font-family: var(--font-body);
  font-weight: 700;
  font-size: clamp(19px, min(5cqw, 3.2cqh), 42px);
  letter-spacing: 0;
}
.stand {
  container-type: size;
  display: grid;
  place-items: center;
  min-height: 0;
}
.plain .work {
  grid-template-rows: auto auto auto;
  align-content: center;
}
.options {
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  gap: clamp(7px, 1cqw, 16px);
}
.option {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 0.6em;
  min-height: clamp(52px, 8cqh, 104px);
  padding: 6px 12px;
  font-size: clamp(18px, min(4.6cqw, 2.9cqh), 38px);
  line-height: 1.15;
  text-align: left;
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.option b {
  flex: 1;
  min-width: min-content;
  overflow-wrap: break-word;
}
.option i {
  font: 400 0.8em/1 var(--font-display);
  color: #5d6379;
}
.pictures .option {
  justify-content: center;
  padding: 4px;
}
.pictures i {
  position: absolute;
  z-index: 1;
  left: 7px;
  top: 7px;
}
.pictures .tile {
  width: min(100%, 13.5cqh);
}
@media (hover: hover) {
  .option:not(:disabled):hover {
    background: var(--color-sulphur);
  }
}
.option.hot:not(:disabled) {
  border-color: var(--color-match);
  box-shadow: 0 0 0 2px var(--color-match);
}
.option.mine {
  box-shadow: 0 0 0 4px var(--color-ink);
}
.option.right {
  background: var(--color-sulphur);
  box-shadow: 0 0 0 4px var(--color-ink);
}
.option.right i {
  color: inherit;
}
.option.wrong > :not(.seats) {
  opacity: 0.38;
}
.option.wrong.mine {
  box-shadow: 0 0 0 4px var(--color-match);
}
.pictures .seats {
  position: absolute;
  inset: auto 5px 5px;
}
.below {
  display: grid;
  justify-items: start;
  gap: 8px;
  min-height: 54px;
  align-content: start;
}
.below p {
  font-size: clamp(17px, 2.5cqh, 32px);
  line-height: 1.3;
}
.below .btn {
  justify-self: end;
}
.verdict {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  padding: 0.35em 0.7em;
  background: var(--color-ink);
  color: var(--color-paper);
  border-radius: 4px;
}
.verdict.right {
  background: #0f7a46;
}
.verdict b {
  font: 400 1.15em/1.2 var(--font-display);
}
.strike {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  min-height: 54px;
  padding: 4px 14px;
  font-size: 18px;
  line-height: 1.2;
  text-align: left;
  border: 2px dashed var(--color-ink);
  border-radius: 4px;
  background: var(--color-paper);
}
.strike:disabled {
  border-color: #8b8f9f;
}
.strike.on {
  border-style: solid;
  background: var(--color-sulphur);
}
.sticks {
  display: flex;
  gap: 4px;
  height: 38px;
}
.study .work {
  grid-template-rows: auto minmax(0, 1fr);
  justify-items: center;
  text-align: center;
}
.study .stand {
  width: 100%;
  margin-bottom: 4cqh;
}
.sheet footer {
  display: flex;
  align-items: center;
  gap: 16px;
}
.sheet footer ol {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  font-size: clamp(15px, 1.3cqw, 26px);
}
.sheet footer li {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 1 13.2cqw;
  min-width: 0;
  padding: 0.25em 0.6em;
  color: var(--on);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
  line-height: 1.3;
}
.sheet footer li b {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.done {
  translate: 0 -5px;
}
.shared .option {
  cursor: default;
}

/* ---- The result */
.final {
  display: grid;
  align-content: safe center;
  justify-items: center;
  gap: clamp(14px, 3cqh, 36px);
  height: 100%;
  overflow-y: auto;
  padding: clamp(14px, 3cqh, 40px) clamp(14px, 4cqw, 72px);
}
.head {
  display: flex;
  align-items: center;
  gap: 8px 24px;
  width: min(100%, 1100px);
}
.head h2 {
  font-size: clamp(28px, 5cqmin, 68px);
}
.head p:not(.iq) {
  margin-top: 0.35em;
  font-size: clamp(17px, 2.5cqmin, 32px);
  line-height: 1.3;
}
.head .iq {
  padding: 0.35em 0.6em;
  font: 400 clamp(18px, 3cqmin, 30px)/1 var(--font-display);
  text-align: center;
  background: var(--color-paper);
  border: 3px solid var(--color-ink);
  border-radius: 4px;
  rotate: -3deg;
}
.iq b {
  display: block;
  margin-top: 4px;
  font-size: 2.5em;
  font-weight: 400;
  color: var(--color-match);
}
/* Low enough to see the way on without scrolling. */
.bell {
  width: min(100%, 1100px, 100cqh);
}
.after {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: 16px 32px;
  width: min(100%, 1100px);
}
.papers {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-content: start;
  gap: 4px 20px;
}
.papers li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
  border-bottom: 2px solid var(--color-ink);
  font-weight: 700;
}
.dots {
  display: flex;
  align-items: flex-end;
  gap: 7px;
  height: 26px;
}
.after .row,
.after .small {
  grid-column: 1 / -1;
}
.small {
  font-size: 16px;
}
.final.shared {
  grid-template-columns: minmax(0, 1.7fr) minmax(300px, 1fr);
  grid-template-rows: auto minmax(0, 1fr);
  align-content: stretch;
  justify-items: stretch;
  column-gap: 4cqw;
}
.shared .head,
.shared .bell,
.shared .after {
  width: 100%;
}
.shared .after {
  grid-area: 1 / 2 / 3 / 3;
}
.shared .bell {
  width: 100%;
  display: grid;
  align-items: end;
  min-height: 0;
}
.shared .after {
  grid-template-columns: minmax(0, 1fr);
  align-content: center;
  font-size: clamp(16px, min(1.6cqw, 2.9cqh), 32px);
}
.shared .list small {
  font: 500 0.85em/1 var(--font-label);
}
/* Twelve names fit on a TV of 720 lines. */
.crowd .intro .list {
  font-size: clamp(16px, min(2.2cqw, 2.8cqh), 30px);
}
.crowd .shared .after {
  font-size: clamp(16px, min(1.6cqw, 2.4cqh), 32px);
}
.crowd .shared .list li {
  min-height: 2.2em;
  padding-block: 0;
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

@container (min-width: 760px) and (min-aspect-ratio: 11/10) {
  .intro {
    flex-wrap: nowrap;
  }
  .sheet:not(.plain, .study) .work {
    grid-template: minmax(0, 1fr) auto auto auto minmax(0, 1fr) / minmax(0, 1.1fr) minmax(0, 1fr);
    column-gap: 4cqw;
  }
  .sheet:not(.plain, .study) .stand {
    grid-area: 1 / 1 / 6 / 2;
  }
  .sheet:not(.plain, .study) :is(h2, .options, .below) {
    grid-column: 2;
  }
  .sheet:not(.plain, .study) h2 {
    grid-row: 2;
  }
  .sheet:not(.plain, .study) .options {
    grid-row: 3;
  }
  .sheet:not(.plain, .study) .below {
    grid-row: 4;
  }
  .options.four {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .below p {
    font-size: clamp(18px, min(1.9cqw, 3.4cqh), 36px);
  }
  .work h2 {
    font-size: clamp(21px, min(2.7cqw, 4.6cqh), 56px);
  }
  .work h2.long {
    font-size: clamp(20px, min(2.5cqw, 4.2cqh), 50px);
  }
  .option {
    font-size: clamp(18px, min(2cqw, 3.6cqh), 42px);
  }
  .pictures .tile {
    width: min(100%, 15.5cqh);
  }
  .shared .pictures .tile {
    width: min(100%, 21cqh);
  }
  .crowd .shared .pictures .tile {
    width: min(100%, 16.5cqh);
  }
  .plain .work {
    width: min(100%, 86cqw);
    margin-inline: auto;
  }
  .plain .work h2 {
    font-size: clamp(24px, min(3.6cqw, 6.4cqh), 76px);
  }
  .plain .work h2.long {
    font-size: clamp(21px, min(3cqw, 5.2cqh), 62px);
  }
  .plain .option {
    min-height: 12cqh;
    padding-inline: 1.2em;
    font-size: clamp(19px, min(2.6cqw, 4.6cqh), 54px);
  }
  .plain .one .option {
    min-height: 9.5cqh;
  }
}
@container (max-width: 640px) {
  .intro {
    align-content: safe center;
    overflow-y: auto;
  }
  .title .tile {
    width: 20cqmin;
  }
  .rules.late {
    order: 1;
  }
}
</style>
