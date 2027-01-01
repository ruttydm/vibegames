<script setup lang="ts">
import QRCode from 'qrcode'
import { seatLook } from '~/games/brightspark/look'
import SparkFuse from '~/games/brightspark/SparkFuse.vue'
import { CLOSEST, LENGTHS, ranking, trust, type Guest, type GutMine, type GutView } from '~/games/gutfeeling/engine'
import GutLine from '~/games/gutfeeling/GutLine.vue'
import GutPad from '~/games/gutfeeling/GutPad.vue'
import GutPicture from '~/games/gutfeeling/GutPicture.vue'
import { comma, FORMATS, type Format } from '~/games/gutfeeling/question'

const emit = defineEmits<{ score: [score: number | undefined]; exit: [] }>()
const BEST = 'vibegames.gutfeeling.best'
const route = useRoute()
const { playerName, known, initPlayer, setPlayerName } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { copied, invite } = useInvite()
const { active, ticket } = useNight()
const { view, mine, you, tv, leading, left, seconds, problem, lost, opening, code, create, join, resume, send } = useTable<GutView, GutMine>('/gut', 'gutfeeling', ({ phase, people }, you) => phase === 'final' ? ranked(people.map(({ score }) => score), people.find(({ id }) => id === you)?.score ?? 0) : undefined)

/** With a TV in the room the phones stay quiet. */
const loud = computed(() => !!view.value && (tv.value || !view.value.tv))
const asking = ref(false)
const name = ref('')
const qr = ref('')
const address = ref('')
const typed = ref('')
const placed = ref<number>()
/** Somebody who can't see the TV */
const here = ref(false)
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
const format = computed(() => view.value?.format && FORMATS[view.value.format])
const input = computed(() => view.value?.input)
const result = computed(() => view.value?.result)
const picture = computed(() => view.value?.picture)
const me = computed(() => view.value?.people.find(({ id }) => id === you.value))
const standings = computed(() => ranking(view.value?.people ?? []))
const place = (person: Guest) => standings.value.filter(({ score }) => score > person.score).length + 1
const paused = computed(() => view.value?.paused != null)
const open = computed(() => (phase.value === 'ask' || phase.value === 'confess') && !!me.value && !me.value.ready && !paused.value && !lost.value)
const answered = computed(() => view.value?.people.filter(({ ready }) => ready).length ?? 0)
const last = computed(() => !!view.value && view.value.round === view.value.length - 1)
const clock = computed(() => view.value?.format === 'clock')
/** Everybody in the room should look up, not down. */
const lookUp = computed(() => phase.value === 'look' && !!view.value?.tv && !tv.value && !here.value)
const shown = computed(() => {
  const its = picture.value
  // Numbers that lie belong on the big screen.
  const silent = its?.t === 'noise' && (!its.on || !!result.value || (!!view.value?.tv && !tv.value))
  return lookUp.value || silent ? undefined : its
})
const since = computed(() => view.value ? view.value.duration - (left.value ?? view.value.duration) : 0)

/** An answer in words */
function said(pick: number | undefined) {
  if (pick === undefined) return ''
  const { t } = input.value!
  if (t === 'choice') return input.value!.t === 'choice' ? input.value!.options[pick] ?? '' : ''
  if (t === 'stop') return `${pick.toFixed(2)} s`
  if (t === 'slide') return picture.value?.t === 'rope' ? comma(Math.round(pick * picture.value.to / 100)) : `${Math.round(pick)}%`
  return input.value!.t === 'number' && input.value!.unit ? comma(pick) : String(pick)
}
const verdict = computed(() => {
  if (!result.value || !me.value) return
  const pick = result.value.picks[you.value], { gain } = me.value, { worth } = view.value!, near = result.value.closest.includes(you.value), part = (gain - (near ? CLOSEST * worth / 100 : 0)) / worth
  const title = pick === undefined ? 'Too late' : part === 1 ? input.value?.t === 'choice' ? 'Right!' : 'Spot on!' : near ? 'Closest!' : part >= 0.8 ? 'So close' : part >= 0.5 ? 'Not bad' : part > 0 ? 'Well…' : input.value?.t === 'choice' ? 'Nope' : 'Not even close'
  return { title, gain, good: part >= 0.5 || near }
})
const note = computed(() => {
  const its = result.value?.note
  if (!its) return ''
  return its.id === you.value ? `You ${its.text}` : `${view.value!.people.find(({ id }) => id === its.id)?.name ?? 'Somebody'} ${its.text}`
})
const pins = computed(() => {
  if (!result.value || input.value?.t !== 'slide') return []
  return view.value!.people.flatMap(({ id, name }) => result.value!.picks[id] === undefined ? [] : [{ id, name, at: result.value!.picks[id]!, ink: seatLook(id).ink }])
})
const pickers = (i: number) => result.value ? view.value!.people.filter(({ id }) => result.value!.picks[id] === i) : []
const winner = computed(() => standings.value[0])
const sure = computed(() => trust(me.value?.sheet))
const rank = (percent: number) => percent < 25 ? 'Gut of a brick' : percent < 40 ? 'Butterflies' : percent < 55 ? 'Trusty tummy' : percent < 70 ? 'Iron stomach' : percent < 85 ? 'Sixth sense' : 'Are you a witch?'
const sheet = computed(() => Object.entries(me.value?.sheet ?? {}) as [Format, number][])

const pass = computed(() => view.value && ticket(view.value.code))
watch(() => pass.value?.path, async (path) => {
  if (!path) return
  address.value = location.origin + path
  qr.value = await QRCode.toDataURL(address.value, { width: 480, margin: 2 })
})
/** When this screen first showed the question, for the clock in your head */
let began = 0
watch(() => view.value?.serial, () => {
  typed.value = ''
  placed.value = undefined
  began = performance.now() - since.value
}, { flush: 'post' })
watch(() => phase.value && phase.value !== 'lobby' ? me.value?.score : undefined, score => emit('score', score))

function answer(value: number) {
  if (!open.value) return
  send({ answer: value })
  playSfx('gut.lock')
}
const stop = () => answer((performance.now() - began) / 1000)
const skip = () => send({ skip: true })
function keys(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
  const key = event.key.toLowerCase(), press = key === 'enter' || key === ' ', button = event.target instanceof HTMLButtonElement
  if ((key === 'p' || key === 'escape') && leading.value && view.value?.end) send({ pause: !paused.value })
  else if (press && !button && open.value && input.value?.t === 'stop') stop()
  else if (press && !button && open.value && input.value?.t === 'slide' && placed.value !== undefined) answer(placed.value)
  else if (press && !button && leading.value && (phase.value === 'reveal' || phase.value === 'card')) skip()
  else if (open.value && input.value?.t === 'choice' && /^[1-9]$/.test(key) && Number(key) <= input.value.options.length) answer(Number(key) - 1)
  else return
  event.preventDefault()
}

// ---- Sound
watch(() => [loud.value, phase.value, view.value?.serial, paused.value] as const, ([on, phase, serial, paused], before) => {
  if (!on || paused) return stopSong()
  if (serial === before?.[2] && !before?.[3]) return
  // Music has a beat, and a beat helps you count.
  if ((phase === 'ask' || phase === 'look' || phase === 'confess') && !clock.value) void startSong('gutfeeling')
  else stopSong()
  if (serial === before?.[2]) return
  if (phase === 'card') playSfx('gut.card')
  else if (phase === 'ask') playSfx(clock.value ? 'countdown.go' : 'gut.curtain')
  else if (phase === 'reveal') {
    playSfx(tv.value || !verdict.value ? 'gut.reveal' : verdict.value.good ? 'gut.right' : 'gut.wrong')
    if (result.value?.note) playSfx('gut.wah')
  } else if (phase === 'final') playSfx('gut.final')
})
watch(() => paused.value || (phase.value !== 'ask' && phase.value !== 'card') || (phase.value === 'card') !== clock.value ? 9 : seconds.value ?? 9, (seconds) => {
  if (loud.value && seconds > 0 && seconds <= 3) playSfx('countdown.beep')
})

watch(phase, (now) => {
  if (now !== 'final' || !me.value?.sheet) return
  wasBest.value = sure.value > best.value
  if (!wasBest.value) return
  best.value = sure.value
  try {
    localStorage.setItem(BEST, String(best.value))
  } catch {
    // Without storage it is forgotten.
  }
})
const names = (people: Guest[]) => people.map(({ id, name }) => ({ id, name }))
const chip = (id: number) => ({ 'data-on': seatLook(id).on, 'style': { background: seatLook(id).ink } })
</script>

<template>
  <div class="game" :class="{ crowd: (view?.people.length ?? 0) > 6 }" data-on="ink">
    <!-- At the door -->
    <div v-if="!view" class="door">
      <form v-if="asking" class="box" @submit.prevent="enter">
        <h2>{{ code ? 'Come in' : 'Open a room' }}</h2>
        <label for="guest">What should we call you?</label>
        <input id="guest" v-model="name" class="text-field" maxlength="20" required autocomplete="nickname">
        <Button type="submit" size="lg" icon="mdi:door-open" :disabled="opening">{{ code ? `Join ${code}` : 'Open the room' }}</Button>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      </form>
      <div v-else class="box">
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
        <p v-else>Counting the sheep…</p>
        <Button v-if="problem" @click="begin">Try again</Button>
      </div>
    </div>

    <!-- Before the game -->
    <TvLobby v-else-if="phase === 'lobby' && tv" :code="view.code" :count="view.people.length" :people="names(view.people)" :inks="view.people.map(({ id }) => seatLook(id).ink)" tip="Look at the TV, guess on your phone. Nobody has to know anything.">
      <div class="lengths" role="group" aria-label="Length of the game">
        <button v-for="length in LENGTHS" :key="length" :class="{ on: view.length === length }" :aria-pressed="view.length === length" @click="send({ length })"><b>{{ length }}</b> rounds</button>
      </div>
      <Button size="lg" icon="mdi:play" :disabled="!view.people.length" @click="send({ start: true })">Start</Button>
    </TvLobby>
    <div v-else-if="phase === 'lobby'" class="lobby">
      <div class="inner">
        <section>
          <h2>{{ view.solo ? 'Trust your gut' : `Room ${pass?.code}` }}</h2>
          <ul v-if="!view.solo" class="list">
            <li v-for="person in view.people" :key="person.id" v-bind="chip(person.id)" :class="{ away: !person.online }">
              <b>{{ person.name }}</b><WornBy :id="person.id" /><span v-if="person.id === you">you</span>
              <button v-if="leading && person.id !== you" :aria-label="`Remove ${person.name}`" @click="send({ remove: person.id })"><Icon name="mdi:close" /></button>
            </li>
          </ul>
          <template v-if="leading">
            <div class="lengths" role="group" aria-label="Length of the game">
              <button v-for="length in LENGTHS" :key="length" :class="{ on: view.length === length }" :aria-pressed="view.length === length" @click="send({ length })"><b>{{ length }}</b> rounds</button>
            </div>
            <Button size="lg" icon="mdi:play" @click="send({ start: true })">Start</Button>
          </template>
          <p v-else>The first one in the room starts the game{{ view.tv ? ', or the TV does' : '' }}.</p>
          <p v-if="best">Your gut was right for <b>{{ best }}%</b> in your best game.</p>
        </section>
        <ul class="rules" :class="{ late: !view.solo && !view.tv }">
          <li><b>You don’t have to know anything.</b> Count sheep, smell a mistake, feel the seconds, guess a number that nobody knows.</li>
          <li><b>Close counts.</b> The closer you are, the more points you get.<template v-if="!view.solo"> The closest guess in the room gets {{ CLOSEST }} extra.</template></li>
          <li><b>Look at everything.</b> We may ask about the sheep. We may ask about the tree.</li>
          <li><b>The last round counts double.</b></li>
        </ul>
        <div v-if="!view.solo && !view.tv" class="ticket">
          <img v-if="qr" :src="qr" width="480" height="480" alt="QR code to join this room">
          <p class="code">{{ pass?.code }}</p>
          <Button variant="line" icon="mdi:share-variant" @click="invite('Gut Feeling', address)">{{ copied ? 'Copied' : 'Send the link' }}</Button>
        </div>
      </div>
    </div>

    <!-- What kind of round comes now -->
    <div v-else-if="phase === 'card' && format" :key="`card${view.serial}`" class="card" :data-on="format.on" :style="{ background: format.ground }">
      <p class="round">Round {{ view.round + 1 }} of {{ view.length }}<b v-if="last">Counts double</b></p>
      <Icon :name="format.icon" class="sign" />
      <h2>{{ format.title }}</h2>
      <p v-if="view.fresh || clock" class="how">{{ format.how }}</p>
      <p v-if="clock" class="soon">Starts in <b>{{ seconds }}</b></p>
      <Button v-if="leading && view.solo" icon="mdi:arrow-right" @click="skip">Go</Button>
    </div>

    <!-- The result -->
    <div v-else-if="phase === 'final'" class="final">
      <div class="head">
        <template v-if="view.solo">
          <p class="sure"><b>{{ sure }}%</b> right</p>
          <div>
            <h2>{{ rank(sure) }}</h2>
            <p>{{ me?.score }} points from the gut.<template v-if="wasBest"> Your best so far!</template></p>
          </div>
        </template>
        <div v-else-if="winner">
          <h2>{{ winner.id === you ? 'You have' : `${winner.name} has` }} the best gut in the room</h2>
          <p v-if="me">Yours was right for {{ sure }}%. {{ rank(sure) }}{{ sure < 85 ? '.' : '' }}</p>
        </div>
      </div>
      <ol v-if="!view.solo" class="podium">
        <li v-for="person in standings" :key="person.id" v-bind="chip(person.id)">
          <span class="n">{{ place(person) }}</span>
          <p><b>{{ person.id === you ? 'You' : person.name }}</b><template v-if="person.award"><strong>{{ person.award.title }}</strong><span>{{ person.award.line }}</span></template></p>
          <span class="n">{{ person.score }}</span>
        </li>
      </ol>
      <ul v-if="me" class="bars">
        <li v-for="[key, mark] in sheet" :key="key"><span>{{ FORMATS[key].title }}</span><i><i :style="{ width: mark + '%', background: FORMATS[key].ground }" /></i><b>{{ mark }}%</b></li>
      </ul>
      <PlayHaul />
      <div class="row">
        <Button v-if="leading" icon="mdi:replay" @click="send({ again: true })">Play again</Button>
        <NightNext big />
        <Button v-if="!tv" variant="line" @click="emit('exit')">Leave</Button>
      </div>
      <RateGame />
    </div>

    <!-- A round -->
    <div v-else-if="format" class="sheet" :class="{ plain: !shown, look: phase === 'look', shared: tv }">
      <header>
        <p class="tab" :data-on="format.on" :style="{ background: format.ground }">{{ format.title }}</p>
        <p>{{ view.round + 1 }}<span class="sr-only"> of </span><span aria-hidden="true">/</span>{{ view.length }}</p>
        <p class="worth">{{ last ? 'Double: ' : '' }}{{ view.worth }} points</p>
        <button v-if="leading && view.end && !tv" class="hold" aria-label="Pause" @click="send({ pause: true })"><Icon name="mdi:pause" /></button>
      </header>
      <SparkFuse v-if="view.end && phase !== 'reveal' && !(clock && phase === 'ask')" :key="view.serial" :left="left ?? 0" :duration="view.duration" :still="paused" />
      <div v-else class="nofuse" />
      <div v-if="!paused" :key="view.serial" class="work">
        <div v-if="shown" class="stand">
          <GutPicture v-if="input?.t === 'slide' && result" :model-value="result.answer" :picture="shown" :pins="pins" over />
          <GutPicture v-else v-model="placed" :picture="shown" :marks="result?.marks" :count="result?.count" :over="!!result" :since="since" :open="open && input?.t === 'slide'" />
        </div>
        <div class="talk">
          <template v-if="lookUp">
            <Icon name="mdi:television" class="sign" />
            <h2>Eyes on the TV</h2>
            <p>The question comes after the picture.</p>
            <Button variant="line" @click="here = true">I can’t see the TV</Button>
          </template>
          <h2 v-else :class="{ long: (view.ask?.length ?? 0) > 60 }">{{ view.ask }}</h2>

          <div v-if="input?.t === 'choice' && (!tv || phase === 'ask' || result)" class="options" :class="{ short: input.options.every(option => option.length < 13), many: input.options.length > 4 }">
            <button
              v-for="(option, i) in input.options" :key="i" class="option" :disabled="!open"
              :class="{ mine: mine?.pick === i, right: result?.right?.includes(i), wrong: result && !result.right?.includes(i) }" @click="answer(i)"
            >
              <b>{{ option }}</b>
              <span v-if="result && view.people.length > 1" class="seats"><i v-for="person in pickers(i)" :key="person.id" v-bind="chip(person.id)" :title="person.name">{{ person.name[0]!.toUpperCase() }}<span class="sr-only">{{ person.name.slice(1) }}</span></i></span>
            </button>
          </div>

          <template v-if="result">
            <p v-if="input?.t !== 'choice' || result.right?.length !== 1" class="truth"><small>{{ result.right ? 'The vote' : 'The answer' }}</small>{{ result.truth }}</p>
            <GutLine v-if="input?.t === 'number' || input?.t === 'stop'" :people="view.people" :result="result" :plain="input.t === 'number' && !input.unit" :digits="input.t === 'stop'" />
            <p v-if="verdict" class="verdict" :class="{ good: verdict.good }" role="status"><b>{{ verdict.title }}</b><span v-if="mine?.pick !== undefined && input?.t !== 'choice'">You said {{ said(mine.pick) }}</span><b>{{ verdict.gain ? `+${verdict.gain}` : '0' }}</b></p>
            <p v-if="result.why" class="why">{{ result.why }}</p>
            <p v-if="note && (view.people.length > 1 || note.startsWith('You'))" class="note">{{ note }}</p>
            <Button v-if="leading && !tv" class="next" icon="mdi:arrow-right" @click="skip">{{ last ? 'Results' : 'Next' }}</Button>
          </template>
          <template v-else-if="phase === 'ask' || phase === 'confess'">
            <p v-if="phase === 'confess'" class="hush"><Icon name="mdi:lock" /> This stays secret. We only show how many said yes.</p>
            <p v-if="me?.ready" role="status"><b>{{ clock ? 'Stopped.' : 'Your answer is in.' }}</b> {{ view.people.length > 1 ? `${answered} of ${view.people.length} are done.` : '' }}</p>
            <template v-else-if="me">
              <GutPad v-if="input?.t === 'number'" v-model="typed" :unit="input.unit" :big="input.big" :disabled="!open" @done="answer" @tap="loud && playSfx('gut.tap')" />
              <button v-else-if="input?.t === 'stop'" class="stop" :disabled="!open" @pointerdown.prevent="stop" @click="stop">Stop!</button>
              <template v-else-if="input?.t === 'slide'">
                <p>Drag in the picture.</p>
                <Button :disabled="placed === undefined || !open" icon="mdi:check-bold" @click="answer(placed!)">That’s it</Button>
              </template>
            </template>
            <p v-else-if="tv">{{ clock ? 'Count in your head, and press Stop on your phone.' : 'Answer on your phone.' }} {{ answered }} of {{ view.people.length }} are done.</p>
          </template>
        </div>
      </div>
      <footer v-if="tv">
        <ol>
          <li v-for="person in view.people" :key="person.id" v-bind="chip(person.id)" :class="{ away: !person.online, done: person.ready && !result, near: result?.closest.includes(person.id) }">
            <b>{{ person.name }}</b><Icon v-if="person.ready && !result" name="mdi:check-bold" aria-label="has answered" />
            <span v-if="result && person.gain" class="n">+{{ person.gain }}</span><span v-else class="n">{{ person.score }}</span>
          </li>
        </ol>
        <Button v-if="result" icon="mdi:arrow-right" @click="skip">{{ last ? 'Results' : 'Next' }}</Button>
        <Button v-else variant="line" icon="mdi:pause" @click="send({ pause: true })">Pause</Button>
      </footer>
    </div>

    <PlayCard v-if="paused" title="Hold that feeling">
      <p>The game is paused, and the picture is covered.</p>
      <template v-if="leading" #actions><Button icon="mdi:play" @click="send({ pause: false })">Go on</Button></template>
    </PlayCard>
    <p v-if="lost" class="lost" role="status">Lost the connection. Finding your seat again…</p>
  </div>
</template>

<style scoped>
.game {
  --coral: #ff7d6b;
  position: relative;
  container-type: size;
  height: 100%;
  color: var(--color-ink);
  background: var(--coral);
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
.box {
  display: grid;
  gap: 14px;
  width: min(100%, 420px);
}
.box h2 {
  font-size: clamp(32px, 9cqw, 48px);
}
.problem {
  padding: 12px 16px;
  background: var(--color-paper);
  border-left: 10px solid var(--color-match);
}

/* ---- Before the game */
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

/* ---- The card before a round */
.card {
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 2.4cqh;
  height: 100%;
  padding: 16px 6cqw;
  overflow: hidden;
  color: var(--on);
  font-size: clamp(19px, 3cqmin, 40px);
  line-height: 1.3;
  text-align: center;
}
.card h2 {
  font-size: clamp(44px, 14cqmin, 150px);
  line-height: 1;
}
.sign {
  font-size: clamp(72px, 22cqmin, 230px);
  animation: stamp 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.3) backwards;
}
.how {
  max-width: 34ch;
}
.round b {
  margin-left: 0.7em;
  padding: 0.15em 0.6em;
  color: var(--color-ink);
  background: var(--color-sulphur);
  border-radius: 4px;
}
.soon b {
  display: inline-block;
  min-width: 1.2em;
  font: 400 1.6em/1 var(--font-display);
}
@keyframes stamp {
  from {
    transform: scale(1.8) rotate(-16deg);
    opacity: 0;
  }
}

/* ---- A round */
.sheet {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto auto minmax(0, 1fr) auto;
  gap: clamp(6px, 1.4cqh, 20px);
  height: 100%;
  padding: clamp(8px, 1.6cqh, 28px) clamp(14px, 3cqw, 60px) max(10px, env(safe-area-inset-bottom));
  background: var(--color-paper);
}
.sheet header {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 36px;
  font-size: clamp(16px, 1.5cqw, 28px);
  font-weight: 700;
  white-space: nowrap;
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
  height: 2px;
}
.sheet > .fuse {
  margin-top: clamp(4px, 1cqh, 12px);
}
.work {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(150px, 1fr) auto;
  gap: clamp(8px, 1.6cqh, 20px);
  min-height: 0;
  margin: -4px;
  padding: 4px;
  overflow: hidden auto;
}
.stand {
  container-type: size;
  display: grid;
  place-items: center;
  min-height: 0;
  animation: pop 0.25s ease-out;
}
@keyframes pop {
  from {
    transform: scale(0.94);
    opacity: 0;
  }
}
.talk {
  display: grid;
  align-content: start;
  justify-items: start;
  gap: clamp(8px, 1.5cqh, 18px);
  min-width: 0;
  font-size: clamp(17px, 2.3cqh, 26px);
  line-height: 1.3;
}
.talk h2 {
  font-size: clamp(21px, min(5.8cqw, 3.6cqh), 46px);
  line-height: 1.16;
}
.talk h2.long {
  font-family: var(--font-body);
  font-weight: 700;
  font-size: clamp(20px, min(5.2cqw, 3.2cqh), 42px);
  letter-spacing: 0;
}
.talk > .btn {
  justify-self: end;
}
.plain .work {
  grid-template-rows: auto;
  align-content: safe center;
}
.look .talk {
  justify-items: center;
  text-align: center;
}
.look .talk > .btn {
  justify-self: center;
}
.options {
  display: grid;
  gap: clamp(7px, 1cqw, 14px);
  width: 100%;
}
.options.short {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.options.many {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.many .option b {
  min-width: 2em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.option {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 0.6em;
  min-height: clamp(50px, 7.4cqh, 96px);
  padding: 6px 14px;
  font-size: clamp(18px, min(4.6cqw, 2.8cqh), 36px);
  line-height: 1.15;
  text-align: left;
  background: #fff;
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.option b {
  flex: 1;
  min-width: min-content;
}
@media (hover: hover) {
  .option:not(:disabled):hover {
    background: var(--color-sulphur);
  }
}
.option.mine {
  box-shadow: 0 0 0 4px var(--color-ink);
}
.option.right {
  background: var(--color-sulphur);
  box-shadow: 0 0 0 4px var(--color-ink);
}
.option.wrong > b {
  opacity: 0.45;
}
.option.wrong.mine {
  box-shadow: 0 0 0 4px var(--color-match);
}
.seats {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
}
.seats i {
  display: grid;
  place-items: center;
  width: 1.7em;
  height: 1.7em;
  font: 400 clamp(13px, 1.3cqw, 22px)/1 var(--font-display);
  color: var(--on);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.truth {
  font: 400 clamp(25px, min(7cqw, 4.6cqh), 64px)/1.1 var(--font-display);
  color: var(--color-match);
}
.truth small {
  display: block;
  font: 700 clamp(16px, 2cqh, 24px)/1.2 var(--font-body);
  color: var(--color-ink);
}
.verdict {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 2px 16px;
  width: 100%;
  padding: 0.35em 0.7em;
  background: var(--color-ink);
  color: var(--color-paper);
  border-radius: 4px;
}
.verdict.good {
  background: #0f7a46;
}
.verdict b {
  font: 400 1.15em/1.2 var(--font-display);
}
.note {
  padding: 0.2em 0.6em;
  font-weight: 700;
  background: var(--color-sulphur);
  border-radius: 4px;
  rotate: -1deg;
}
.hush {
  display: flex;
  align-items: center;
  gap: 0.5em;
}
.stop {
  width: 100%;
  min-height: clamp(140px, 34cqh, 420px);
  font: 400 clamp(48px, 14cqmin, 120px)/1 var(--font-display);
  color: var(--color-paper);
  background: var(--color-match);
  border: 3px solid var(--color-ink);
  border-bottom-width: 14px;
  border-radius: 4px;
  touch-action: manipulation;
}
.stop:active {
  border-bottom-width: 3px;
  translate: 0 11px;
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
.near {
  box-shadow: 0 0 0 4px var(--color-sulphur);
}
.shared .option {
  cursor: default;
}

/* ---- The result */
.final {
  display: grid;
  align-content: safe center;
  justify-items: center;
  gap: clamp(14px, 2.6cqh, 36px);
  height: 100%;
  overflow-y: auto;
  padding: clamp(14px, 3cqh, 40px) clamp(14px, 4cqw, 72px);
}
.final > * {
  width: min(100%, 1100px);
}
.head {
  display: flex;
  align-items: center;
  gap: 8px 24px;
}
.head h2 {
  font-size: clamp(28px, 5.4cqmin, 68px);
}
.head p:not(.sure) {
  margin-top: 0.35em;
  font-size: clamp(17px, 2.5cqmin, 32px);
  line-height: 1.3;
}
.sure {
  flex: none;
  padding: 0.5em 0.7em;
  font-weight: 700;
  text-align: center;
  background: var(--color-paper);
  border: 3px solid var(--color-ink);
  border-radius: 4px;
  rotate: -3deg;
}
.sure b {
  display: block;
  font: 400 clamp(36px, 7cqmin, 80px)/1 var(--font-display);
  color: var(--color-match);
}
.podium {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 330px), 1fr));
  gap: 8px;
  font-size: clamp(16px, min(1.9cqw, 2.9cqh), 34px);
}
.crowd .podium {
  font-size: clamp(16px, min(1.5cqw, 2.3cqh), 28px);
}
.podium li {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 8px 14px;
  color: var(--on);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
  line-height: 1.25;
}
.podium p {
  flex: 1;
  display: grid;
  min-width: 0;
}
.podium b {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.podium strong {
  font: 400 1.05em/1.3 var(--font-display);
}
.bars {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 330px), 1fr));
  gap: 2px 36px;
}
.bars li {
  display: grid;
  grid-template-columns: 9em 1fr 3em;
  align-items: center;
  gap: 10px;
  min-height: 36px;
  font-weight: 600;
  line-height: 1.1;
}
.bars > li > i {
  height: 18px;
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.bars i i {
  display: block;
  height: 100%;
}
.bars b {
  text-align: right;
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

@container (min-width: 560px) and (min-aspect-ratio: 11/10) {
  .sheet:not(.plain, .look) .work {
    grid-template: minmax(0, 1fr) / minmax(0, 1.25fr) minmax(0, 1fr);
    gap: 3cqw;
  }
  .sheet:not(.plain, .look) .talk {
    align-content: safe center;
  }
  .talk {
    font-size: clamp(17px, min(1.8cqw, 3cqh), 34px);
  }
  .talk h2 {
    font-size: clamp(22px, min(2.9cqw, 5cqh), 60px);
  }
  .talk h2.long {
    font-size: clamp(20px, min(2.5cqw, 4.2cqh), 50px);
  }
  .option {
    font-size: clamp(18px, min(1.9cqw, 3.4cqh), 40px);
  }
  .plain .options.many {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .plain .talk {
    width: min(100%, 78cqw);
    margin-inline: auto;
  }
  .plain .talk h2 {
    font-size: clamp(25px, min(3.8cqw, 6.8cqh), 80px);
  }
  .plain .talk h2.long {
    font-size: clamp(22px, min(3.1cqw, 5.4cqh), 64px);
  }
}
/* A phone on its side */
@container (max-height: 420px) and (min-width: 560px) {
  .card .sign {
    font-size: 52px;
  }
  .sheet header {
    min-height: 32px;
  }
  .work {
    grid-template-rows: minmax(0, 1fr) auto;
  }
  .talk {
    gap: 7px;
    line-height: 1.2;
  }
  .plain .talk {
    width: 100%;
  }
  .plain .options {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .options {
    gap: 5px;
  }
  .option {
    min-height: 44px;
    padding-block: 2px;
  }
  .truth {
    font-size: 23px;
  }
  .verdict {
    padding-block: 3px;
    font-size: 16px;
  }
  .verdict span {
    display: none;
  }
  /* The way on stays in sight, next to the points. */
  .sheet {
    position: relative;
  }
  .talk > .next {
    position: absolute;
    top: 4px;
    right: calc(3cqw + 140px);
    min-height: 44px;
  }
  .stop {
    min-height: 120px;
  }
}
</style>
