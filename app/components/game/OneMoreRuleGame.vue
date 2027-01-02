<script setup lang="ts">
import QRCode from 'qrcode'
import RuleBoard from '~/games/onemorerule/RuleBoard.vue'
import RuleCard from '~/games/onemorerule/RuleCard.vue'
import RuleMoves from '~/games/onemorerule/RuleMoves.vue'
import RulePiece from '~/games/onemorerule/RulePiece.vue'
import { LEVELS } from '~/games/onemorerule/bot'
import { COMPUTER, MATCHES, PACES, type RuleView } from '~/games/onemorerule/engine'
import type { Side } from '~/games/onemorerule/moves'
import { CARDS, lawsOf, type CardId } from '~/games/onemorerule/rules'

const emit = defineEmits<{ score: [score: number | undefined]; exit: [] }>()
const BEST = 'vibegames.onemorerule.best'
const COLOURS = ['White', 'Black'] as const
const route = useRoute()
const { playerName, known, initPlayer, setPlayerName } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { copied, invite } = useInvite()
const { active, ticket } = useNight()
const { view, you, tv, leading, seconds, problem, lost, opening, open: stage, wait, code, create, join, resume, send } = useTable<RuleView, undefined>('/rule', 'onemorerule', ({ result, people }, you) => result && { won: people.find(({ id }) => id === you)?.side === result.winner })

/** With a TV in the room the phones stay quiet. */
const loud = computed(() => !!view.value && (tv.value || !view.value.tv))
const asking = ref(false)
const name = ref('')
const qr = ref('')
const address = ref('')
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
  // Tonight's guests said who they are at the door, and a public match doesn't wait.
  if (active.value || known.value || code.value === PUBLIC) return enter()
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
  clearTimeout(fading)
  stopSong()
  emit('score', undefined)
})

const phase = computed(() => view.value?.phase)
const me = computed(() => view.value?.people.find(({ id }) => id === you.value))
/** Which side sits at the bottom */
const near = computed<Side>(() => me.value?.side ?? 0)
const far = computed(() => (1 - near.value) as Side)
const paused = computed(() => view.value?.paused != null)
const playing = computed(() => phase.value === 'move' && view.value!.mover === you.value && !paused.value && !lost.value)
const laws = computed(() => lawsOf(view.value?.cards ?? []))
const coming = computed(() => view.value?.next && lawsOf([...view.value.cards, view.value.next]))
const team = (side: Side) => view.value?.people.filter(person => person.side === side) ?? []
const names = computed(() => view.value?.people.map(({ id, name }) => ({ id, name })) ?? [])
const inks = computed(() => view.value?.people.map(({ side }) => side ? '#6b6f85' : '#fdfaf0'))
const mover = computed(() => view.value?.mover === COMPUTER ? 'The computer' : view.value?.people.find(({ id }) => id === view.value!.mover)?.name ?? '')
const burner = computed(() => view.value?.slip?.who === me.value?.name ? 'You' : view.value?.slip?.who)
const ready = computed(() => view.value?.people.filter(({ ready }) => ready).length ?? 0)
/** Newest first */
const book = computed(() => view.value?.cards.map((card, i) => ({ ...card, number: i + 1 })).reverse() ?? [])
const board = ref<{ alarm?: number }>()
const held = ref(false)
// A pause takes the board away, and the piece in your hand with it.
watch(playing, () => {
  held.value = false
})
const won = computed(() => me.value && view.value?.result ? view.value.result.winner === me.value.side : undefined)

const status = computed(() => {
  const { mover: who, turn, note } = view.value!
  if (phase.value !== 'move') return ''
  const warning = board.value?.alarm !== undefined ? 'Check! ' : ''
  if (playing.value) return warning + (held.value ? laws.value.dots ? 'Now tap a dot' : 'Where to?' : note ? note + ' Your move.' : 'Your move')
  return warning + (who === COMPUTER ? 'The computer is thinking' : `${mover.value} plays ${COLOURS[turn].toLowerCase()}`)
})

// ---- The rule book
const open = ref<CardId>()
const opened = computed(() => book.value.find(({ id }) => id === open.value))
// Two sources, not a list: the other side's move must not close the rule you are reading.
watch([phase, () => laws.value.book], () => {
  open.value = undefined
})
/** The rule that has just come into force */
const fresh = ref<{ id: CardId; number: number }>()
const { mark } = usePlays()
let fading: ReturnType<typeof setTimeout> | undefined
watch(() => view.value?.cards.length ?? 0, (now, before) => {
  if (now >= 8 && me.value && !view.value!.result) mark('eight')
  clearTimeout(fading)
  fresh.value = undefined
  const card = view.value?.cards.at(-1)
  if (!card || before === undefined || now !== before + 1) return
  fresh.value = { id: card.id, number: now }
  fading = setTimeout(() => {
    fresh.value = undefined
  }, 2400)
})

const pass = computed(() => view.value && ticket(view.value.code))
watch(() => pass.value?.path, async (path) => {
  if (!path) return
  address.value = location.origin + path
  qr.value = await QRCode.toDataURL(address.value, { width: 480, margin: 2 })
})

function move(from: number, to: number) {
  if (playing.value) send({ from, to })
}
const read = () => send({ ready: true })
const again = () => send({ again: true })
function keys(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
  const key = event.key.toLowerCase()
  if (key === 'escape' && open.value) open.value = undefined
  else if ((key === 'p' || key === 'escape') && leading.value && view.value?.end) send({ pause: !paused.value })
  else return
  event.preventDefault()
}

// ---- Sound
watch(() => [loud.value && !paused.value && (phase.value === 'move' || phase.value === 'card'), (view.value?.cards.length ?? 0) > 11] as const, ([on, messy]) => {
  if (on) void startSong(messy ? 'onemorerulemess' : 'onemorerule')
  else stopSong()
})
watch(view, (now, before) => {
  if (!loud.value || !now || now.serial === before?.serial) return
  const { phase, happened, slip, mover } = now
  if (phase === 'final') return playSfx(won.value === false ? 'game.over' : 'victory')
  if (phase === 'lobby') return
  // Only what is new: after a rule card, the last move is still there.
  if (slip && slip.n !== before?.slip?.n) return playSfx('spark.strike')
  if (happened && happened.n !== before?.happened?.n) {
    if (happened.bang) return playSfx('waterloo.cannon')
    playSfx(happened.took ? 'rule.take' : 'rule.move')
  }
  if (phase === 'card') setTimeout(playSfx, 260, 'rule.card')
  else if (mover === you.value && board.value?.alarm !== undefined) setTimeout(playSfx, 260, 'rule.check')
  // After the board, which knows whether the king is in danger.
}, { flush: 'post' })
watch(fresh, card => card && loud.value && playSfx('rule.start'))
watch(held, now => now && loud.value && playSfx('rule.pick'))
watch(() => playing.value && view.value!.end ? seconds.value ?? 9 : 9, (left) => {
  if (loud.value && left > 0 && left <= 3) playSfx('countdown.beep')
})

watch(phase, (now) => {
  if (now !== 'final' || !me.value || !view.value) return
  const { length } = view.value.cards
  wasBest.value = length > best.value
  if (!wasBest.value) return
  best.value = length
  try {
    localStorage.setItem(BEST, String(length))
  } catch {
    // Without storage it is forgotten.
  }
})
const count = (n: number) => !n ? 'No extra rules' : n === 1 ? '1 rule' : `${n} rules`
</script>

<template>
  <div class="game" data-on="ink">
    <!-- At the door -->
    <div v-if="!view" class="door">
      <form v-if="asking" class="sheet" @submit.prevent="enter">
        <h2>{{ code ? 'Sit down at the board' : 'Open a room' }}</h2>
        <label for="guest">What’s your name?</label>
        <input id="guest" v-model="name" class="text-field" maxlength="20" required autocomplete="nickname">
        <Button type="submit" size="lg" icon="mdi:chess-pawn" :disabled="opening">{{ code ? `Join ${code}` : 'Open the room' }}</Button>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      </form>
      <div v-else class="sheet">
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
        <p v-else>Setting up the board…</p>
        <Button v-if="problem" @click="begin">Try again</Button>
      </div>
    </div>

    <!-- Before the game -->
    <MatchLobby v-else-if="phase === 'lobby' && stage" hall slug="onemorerule" title="One More Rule" :open="stage" :left="wait" :people="view.people" :you="you" :inks="inks ?? []" rule="Take the king, and keep every rule in your head. The next person in sits across from you." />
    <TvLobby v-else-if="phase === 'lobby' && tv" :code="view.code" :count="view.people.length" :people="names" :inks="inks" tip="Two sides, up to four people each. Teammates take turns. Alone, you play the computer.">
      <div class="choice" role="group" aria-label="How fast new rules come">
        <button v-for="(pace, i) in PACES" :key="pace.name" :aria-pressed="view.pace === i" @click="send({ pace: i })">{{ pace.name }}</button>
      </div>
      <Button size="lg" icon="mdi:chess-pawn" :disabled="!view.people.length" @click="send({ start: true })">Start the game</Button>
    </TvLobby>
    <div v-else-if="phase === 'lobby'" class="lobby">
      <div class="inner">
        <section>
          <h2>{{ view.solo ? 'Three pieces. For now' : `Room ${pass?.code}` }}</h2>
          <div class="sides">
            <div v-for="side in ([0, 1] as const)" :key="side" class="camp" :class="{ mine: near === side }">
              <h3><span class="chip"><RulePiece type="king" :side="side" /></span>{{ COLOURS[side] }}</h3>
              <ul>
                <li v-for="person in team(side)" :key="person.id" :class="{ away: !person.online }">
                  <span><b>{{ person.name }}</b>{{ person.id === you ? ' (you)' : '' }}</span><WornBy :id="person.id" />
                  <button v-if="leading && person.id !== you" :aria-label="`Remove ${person.name}`" @click="send({ remove: person.id })"><Icon name="mdi:close" /></button>
                </li>
                <li v-if="!team(side).length">The computer</li>
              </ul>
              <Button v-if="near !== side" variant="line" @click="send({ side })">Play {{ COLOURS[side].toLowerCase() }}</Button>
            </div>
          </div>
          <template v-if="leading">
            <div class="setting">
              <h3>New rules come</h3>
              <div class="choice" role="group" aria-label="How fast new rules come">
                <button v-for="(pace, i) in PACES" :key="pace.name" :aria-pressed="view.pace === i" @click="send({ pace: i })">{{ ['Slowly', 'Steadily', 'Every round'][i] }}</button>
              </div>
            </div>
            <div v-if="!team(0).length || !team(1).length" class="setting">
              <h3>The computer is</h3>
              <div class="choice" role="group" aria-label="How good the computer is">
                <button v-for="(level, i) in LEVELS" :key="level.name" :aria-pressed="view.level === i" @click="send({ level: i })">{{ ['Forgetful', 'Sharp', 'An elephant'][i] }}</button>
              </div>
            </div>
            <Button size="lg" icon="mdi:chess-pawn" @click="send({ start: true })">Start the game</Button>
          </template>
          <p v-else>The first one in the room starts the game{{ view.tv ? ', or the TV does' : '' }}.</p>
          <p v-if="best">The most rules you’ve had on the table: <b>{{ best }}</b></p>
        </section>
        <section class="rules">
          <div class="trio"><RuleMoves v-for="type in (['pawn', 'rook', 'king'] as const)" :key="type" :type="type" :laws="lawsOf([])" /></div>
          <p><b>Take the king.</b> Dots show where a piece can go, crosses what it can take. That’s all you need to know.</p>
          <p><b>Then comes one more rule.</b> And another. They all stay, and after a while the board stops helping you.</p>
          <div class="matchy"><span><MatchStick v-for="i in MATCHES" :key="i" /></span><p><b>Don’t lose track.</b> A move that isn’t allowed burns a match, and so does running out of time. No matches left? You lose.</p></div>
        </section>
        <section v-if="!view.solo && !view.tv" class="ticket">
          <img v-if="qr" :src="qr" width="480" height="480" alt="QR code to join this room">
          <p class="code">{{ pass?.code }}</p>
          <Button variant="line" icon="mdi:share-variant" @click="invite('One More Rule', address)">{{ copied ? 'Copied' : 'Send the link' }}</Button>
        </section>
      </div>
    </div>

    <!-- The game -->
    <div v-else class="table" :class="{ shared: tv }">
      <div v-for="side in [far, near]" :key="side" class="strip" :class="[side === near ? 'near' : 'far', { turn: phase === 'move' && view.turn === side }]">
        <span class="chip"><RulePiece type="king" :side="side" /></span>
        <p class="who">
          <template v-for="(person, i) in team(side)" :key="person.id"><template v-if="i">, </template><span :class="{ on: team(side).length > 1 && view.mover === person.id && phase === 'move', away: !person.online }">{{ person.id === you ? 'You' : person.name }}</span></template>
          <template v-if="!team(side).length">The computer</template>
        </p>
        <span class="sticks" role="img" :aria-label="`${view.matches[side]} matches left`"><MatchStick v-for="i in MATCHES" :key="i" :class="{ burnt: i > view.matches[side] }" /></span>
        <b v-if="phase === 'move' && view.turn === side && view.mover !== COMPUTER && seconds !== undefined" class="clock" :class="{ late: seconds <= 5 }" role="timer">{{ seconds }}</b>
      </div>

      <div class="field">
        <RuleBoard v-if="!paused" ref="board" :view="view" :side="near" :playing="playing" @move="move" @picked="held = $event" />
        <p v-if="fresh && !view.result" :key="fresh.id" class="fresh" role="status"><span>Rule {{ fresh.number }}</span>{{ CARDS[fresh.id].title }}</p>
      </div>

      <div class="side">
        <template v-if="view.result">
          <div class="result" role="status">
            <h2>{{ won === undefined ? `${COLOURS[view.result.winner]} wins` : won ? 'You win' : 'You lose' }}</h2>
            <p v-if="view.slip"><b>{{ view.result.why }}.</b> {{ burner }} burned the last match. {{ view.slip.text }}</p>
            <p v-else><b>{{ view.result.why }}</b>, with {{ count(view.cards.length) }} on the table.</p>
            <p v-if="wasBest && view.cards.length">That’s the most you’ve had so far!</p>
            <PlayHaul />
            <div class="row">
              <Button v-if="leading" icon="mdi:replay" @click="again">Play again</Button>
              <NightNext big /><NextUp v-if="stage" />
              <Button v-if="!tv" variant="line" @click="emit('exit')">Leave</Button>
            </div>
            <RateGame />
          </div>
        </template>
        <template v-else>
          <p v-if="view.slip" :key="view.slip.n" class="slip" role="alert"><Icon name="mdi:fire" /><span><b>{{ burner }} burned a match.</b> {{ view.slip.text }}</span></p>
          <div class="now">
            <p class="status" role="status">{{ status }}</p>
            <button v-if="leading && view.end" class="stop" aria-label="Pause" @click="send({ pause: true })"><Icon name="mdi:pause" /></button>
          </div>
        </template>
        <div class="book">
          <h3>{{ count(view.cards.length) }}<span v-if="!view.left && !view.next && !view.result">The clock gets shorter every round</span></h3>
          <ol v-if="laws.book || view.result">
            <li v-if="view.next" class="soon"><span class="mark"><RulePiece v-if="CARDS[view.next.id].piece" :type="CARDS[view.next.id].piece!" :side="view.next.id === 'cow' ? 2 : 0" /><Icon v-else :name="CARDS[view.next.id].icon!" /></span><span><b>Next round: {{ CARDS[view.next.id].title }}</b>{{ CARDS[view.next.id].short }}</span></li>
            <li v-for="card in book" :key="card.id"><button @click="open = card.id"><span class="mark"><RulePiece v-if="CARDS[card.id].piece" :type="CARDS[card.id].piece!" :side="card.id === 'cow' ? 2 : 0" /><Icon v-else :name="CARDS[card.id].icon!" /></span><span><b>{{ CARDS[card.id].title }}</b>{{ CARDS[card.id].short }}</span></button></li>
            <li v-if="!view.cards.length && !view.next" class="none">A pawn, a rook and a king. Enjoy it while it lasts.</li>
          </ol>
          <template v-else>
            <p v-if="view.next" class="soon only"><b>Next round: {{ CARDS[view.next.id].title }}</b></p>
            <p class="none">The book is shut. You know them all. Don’t you?</p>
          </template>
        </div>
      </div>

      <!-- One more rule -->
      <div v-if="phase === 'card' && view.next && !paused" class="veil">
        <div class="sheet label">
          <RuleCard :id="view.next.id" :number="view.cards.length + 1" :laws="coming!">
            <div class="foot">
              <p>Starts next round{{ view.next.cells ? ', on the squares with a red edge' : '' }}.</p>
              <Button v-if="!me?.ready" icon="mdi:check-bold" @click="read">{{ tv ? 'Everyone got it' : 'Got it' }}</Button>
              <p v-if="view.people.length > 1" class="wait">{{ ready }} of {{ view.people.length }} got it. {{ seconds }} s</p>
            </div>
          </RuleCard>
        </div>
      </div>
      <div v-else-if="opened" class="veil" @click.self="open = undefined">
        <div class="sheet label">
          <RuleCard :id="opened.id" :number="opened.number" :laws="laws">
            <div class="foot">
              <Button icon="mdi:arrow-left" @click="open = undefined">Back to the board</Button>
              <p v-if="playing && seconds !== undefined" class="wait">Your move, {{ seconds }} s</p>
            </div>
          </RuleCard>
        </div>
      </div>
    </div>

    <PlayCard v-if="paused" title="Hands off the board">
      <p>The game is paused, and the board is covered.</p>
      <template v-if="leading" #actions><Button icon="mdi:play" @click="send({ pause: false })">Go on</Button></template>
    </PlayCard>
    <p v-if="lost" class="lost" role="status">Lost the connection. Finding your seat again…</p>
  </div>
</template>

<style scoped>
.game {
  position: relative;
  container-type: size;
  height: 100%;
  color: var(--color-ink);
  background: #c9b1ff;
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
  gap: 10px;
}
.chip {
  flex: none;
  width: 40px;
  height: 40px;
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
.sides {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  width: 100%;
}
.camp {
  display: grid;
  align-content: start;
  gap: 8px;
  padding: 10px 12px 12px;
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.camp.mine {
  background: var(--color-paper);
}
.camp h3 {
  display: flex;
  align-items: center;
  gap: 8px;
}
.camp li {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 32px;
  overflow-wrap: anywhere;
}
.camp li button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin: -6px -12px -6px auto;
}
.camp .btn {
  justify-self: start;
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
.trio {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  width: 100%;
}
.matchy {
  display: flex;
  gap: 16px;
}
.matchy > span {
  display: flex;
  gap: 3px;
  height: 84px;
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

/* ---- The game */
.table {
  --board: min(100cqw - 16px, 100cqh - 250px);
  display: grid;
  grid-template: 'far' 46px 'field' auto 'near' 46px 'side' minmax(0, 1fr) / var(--board);
  justify-content: center;
  height: 100%;
  padding-top: 4px;
}
.field {
  grid-area: field;
  position: relative;
  aspect-ratio: 1;
}
.near {
  grid-area: near;
}
.far {
  grid-area: far;
}
.side {
  grid-area: side;
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  padding-bottom: max(8px, env(safe-area-inset-bottom));
}
.strip {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding-inline: 6px;
  font-size: clamp(17px, 2.2cqmin, 28px);
  border-radius: 4px;
}
.strip .chip {
  width: 34px;
  height: 34px;
}
.turn {
  background: var(--color-sulphur);
}
.who {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 700;
}
.on {
  text-decoration: underline;
  text-decoration-thickness: 3px;
  text-underline-offset: 4px;
}
.sticks {
  display: flex;
  gap: 4px;
  height: 36px;
}
.burnt {
  opacity: 0.35;
  filter: grayscale(1) brightness(0.35);
}
.clock {
  min-width: 2ch;
  text-align: right;
  font: 400 clamp(26px, 3.4cqmin, 46px)/1 var(--font-display);
  font-variant-numeric: tabular-nums;
}
.late {
  color: var(--color-match);
}
.status {
  flex: 1;
  min-height: 1.3em;
  padding-inline: 6px;
  font: 400 clamp(19px, 2.6cqmin, 34px)/1.3 var(--font-display);
}
.slip {
  display: flex;
  gap: 10px;
  padding: 8px 12px;
  line-height: 1.3;
  color: var(--color-paper);
  background: var(--color-match);
  border-radius: 4px;
  animation: shake 0.35s;
}
.slip .iconify {
  flex: none;
  margin-top: 1px;
  font-size: 24px;
}
@keyframes shake {
  25% {
    transform: translateX(-7px);
  }
  60% {
    transform: translateX(6px);
  }
}
.result {
  display: grid;
  gap: 8px;
  padding: 2px 6px;
}
.result h2 {
  font-size: clamp(30px, 5cqmin, 64px);
}
.result .row {
  margin-block: 4px;
}
.book {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.book h3 {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 12px;
  padding: 7px 12px 5px;
  font-size: 18px;
  border-bottom: 2px solid var(--color-ink);
}
.book h3 span {
  font: 600 16px/1.3 var(--font-body);
  letter-spacing: 0;
}
.book ol {
  overflow-y: auto;
  overscroll-behavior: contain;
}
.book li + li {
  border-top: 1px solid #151a2e44;
}
.book li > button,
.soon {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 5px 12px 5px 8px;
  text-align: left;
  font-size: clamp(16px, 1.9cqmin, 24px);
  line-height: 1.25;
}
.book li > button:hover {
  background: #efe6ff;
}
.book li b,
.soon b {
  display: block;
}
.soon {
  background: var(--color-sulphur);
}
.soon.only {
  padding-left: 12px;
}
.mark {
  display: grid;
  place-items: center;
  flex: none;
  width: 38px;
  height: 38px;
  font-size: 26px;
}
.none {
  padding: 10px 12px;
  line-height: 1.35;
}
.now {
  display: flex;
  align-items: center;
  gap: 8px;
}
.stop {
  flex: none;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-block: -6px;
  font-size: 26px;
}
.fresh {
  position: absolute;
  inset: 50% 0 auto;
  translate: 0 -50%;
  padding: 0.5em 0.6em 0.6em;
  font: 400 clamp(25px, 5.4cqmin, 60px)/1.1 var(--font-display);
  text-align: center;
  color: var(--color-paper);
  background: var(--color-match);
  pointer-events: none;
  animation: fresh 2.4s both;
}
.fresh span {
  display: block;
  margin-bottom: 0.2em;
  font: 700 0.6em/1.2 var(--font-body);
}
@keyframes fresh {
  from {
    clip-path: inset(0 100% 0 0);
  }
  10%,
  80% {
    clip-path: inset(0);
  }
  to {
    clip-path: inset(0 0 0 100%);
  }
}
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
  width: min(100%, 560px);
  padding: clamp(16px, 2.6cqmin, 28px);
  background: var(--color-paper);
  border: 3px solid var(--color-ink);
  border-radius: 4px;
  animation: deal 0.3s cubic-bezier(0.2, 0.9, 0.3, 1.1) backwards;
}
.shared .label {
  width: min(70cqw, 900px);
}
@keyframes deal {
  from {
    transform: translateY(40px) rotate(-3deg);
    opacity: 0;
  }
}
.foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  /* Always on the screen, also under a long card. */
  position: sticky;
  bottom: -12px;
  padding-block: 12px;
  margin-bottom: -12px;
  background: var(--color-paper);
}
.foot p {
  font-weight: 700;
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
  .table {
    --board: min(100cqh - 32px, 62cqw);
    grid-template: 'field far' 56px 'field side' minmax(0, 1fr) 'field near' 56px / var(--board) minmax(0, 560px);
    align-content: center;
    gap: 12px clamp(16px, 2.4cqw, 48px);
    padding: 16px;
  }
  .field {
    align-self: center;
  }
  .side {
    gap: 12px;
    padding-bottom: 0;
  }
  .strip {
    padding-inline: 10px;
  }
  .sticks {
    height: 44px;
  }
  .status {
    min-height: 2.6em;
    display: flex;
    align-items: center;
  }
}
@container (min-width: 760px) and (min-aspect-ratio: 11/10) and (max-height: 480px) {
  .table {
    --board: calc(100cqh - 12px);
    grid-template-rows: 42px minmax(0, 1fr) 42px;
    gap: 4px 14px;
    padding: 6px;
  }
  .status {
    min-height: 0;
  }
}
@container (min-width: 600px) and (max-height: 440px) {
  .label {
    width: min(100%, 720px);
  }
}
</style>
