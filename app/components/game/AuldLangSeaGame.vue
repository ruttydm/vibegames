<script setup lang="ts">
import QRCode from 'qrcode'
import SeaBattle from '~/games/auldlangsea/SeaBattle.vue'
import SeaCard from '~/games/auldlangsea/SeaCard.vue'
import SeaChart from '~/games/auldlangsea/SeaChart.vue'
import SeaSky from '~/games/auldlangsea/SeaSky.vue'
import SeaHelm from '~/games/auldlangsea/SeaHelm.vue'
import { CREWS, hourOf, LENGTHS, ranking, TOASTS } from '~/games/auldlangsea/engine'
import { look } from '~/games/auldlangsea/room'
import { newYear } from '~/games/party/protocol'

const emit = defineEmits<{ exit: [] }>()
const route = useRoute()
const { playerName, known, initPlayer, setPlayerName } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { copied, invite } = useInvite()
const { active, ticket } = useNight()
const { sea, mine, you, tv, leading, waters, captains, revealed, seconds, problem, now, lost, opening, open: stage, wait, code, create, join, resume, send, order, reply, pearl } = useSea()

/** With a TV in the room the phones stay quiet. */
const loud = computed(() => !!sea.value && (tv.value || !sea.value.tv))
const asking = ref(false)
const name = ref('')
const qr = ref('')
const address = ref('')

function board() {
  setPlayerName(name.value)
  if (code.value) join(code.value)
  else create()
}
function begin() {
  if (route.query.tv === '1' && !code.value) return create({ tv: true })
  if (route.query.play === '1') return create({ solo: true })
  // Tonight's guests said who they are at the door, and a public match doesn't wait.
  if (active.value || known.value || code.value === PUBLIC) return board()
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
  stopSong()
})
function keys(event: KeyboardEvent) {
  if (!['p', 'P', 'Escape'].includes(event.key) || event.target instanceof HTMLInputElement || !leading.value || !sea.value?.end) return
  event.preventDefault()
  send({ pause: sea.value.paused === null })
}

const pass = computed(() => sea.value && ticket(sea.value.code))
watch(() => pass.value?.path, async (path) => {
  if (!path) return
  address.value = location.origin + path
  qr.value = await QRCode.toDataURL(address.value, { width: 480, margin: 2 })
})

const phase = computed(() => sea.value?.phase)
const battle = computed(() => phase.value === 'battle' ? sea.value!.battles[sea.value!.current] : undefined)
const clockName = computed(() => sea.value ? `${hourOf(sea.value)} o’clock` : '')
const hoursLeft = computed(() => sea.value ? sea.value.rounds - sea.value.round + 1 : 0)
/** The five cards that won the battle on show */
const lit = computed(() => battle.value?.sides.find(side => side.who === battle.value!.result!.winner)?.hand?.best ?? [])
const standings = computed(() => sea.value ? ranking({ ...sea.value, captains: captains.value }) : [])
const isles = (id: number) => waters.value.filter(({ owner }) => owner === id).length
const winner = computed(() => standings.value[0])
const what = computed(() => {
  switch (phase.value) {
    case 'orders': return ['Give your orders', 'Place your ships and plan your raids on your phone.']
    case 'answer': return ['Raiders in sight', 'Under attack? Flee, fight or double the bet.']
    case 'call': return ['The bet is doubled', 'Raiders: call the bluff or turn back.']
    case 'toll': return ['The bell rings', 'Every island pays its captain.']
    default: return ['', '']
  }
})
const waiting = computed(() => (id: number) => {
  const { captains = [], battles = [], phase } = sea.value ?? {}
  const captain = captains.find(captain => captain.id === id)!
  if (captain.bot || captain.ready) return false
  if (phase === 'orders') return true
  if (phase === 'answer') return battles.some(({ sides }) => sides[0]!.who === id)
  return phase === 'call' && battles.some(({ doubled, sides }) => doubled && sides.slice(1).some(side => side.who === id && side.state === 'in'))
})

// ---- Sound
watch(() => [loud.value, phase.value, sea.value?.serial, sea.value?.paused] as const, ([on, phase, serial, paused], before) => {
  if (!on || paused !== null) return stopSong()
  if (serial === before?.[2] && before?.[3] === null) return
  if (phase === 'final') return void startSong('auldlangsyne')
  if (phase === 'orders') void startSong('auldlangsea')
  else stopSong()
  if (phase === 'answer') playSfx('sea.raid')
  else if (phase === 'call') playSfx('sea.sail')
  else if (phase === 'battle') playSfx('sea.card')
  else if (phase === 'toll') playSfx('sea.bell')
})
watch(revealed, (on) => {
  if (on && loud.value && battle.value && !battle.value.result!.quiet) playSfx('sea.win')
})

// ---- The real New Year: the game holds its breath for the last ten seconds.
const midnight = newYear(new Date())
const untilNew = computed(() => Math.ceil((midnight - now.value) / 1000))
const newYearNow = computed(() => untilNew.value <= 10 && untilNew.value > -15)
watch(newYearNow, (on) => {
  if (leading.value && sea.value?.end) send({ pause: on })
  if (loud.value && !on) stopSong()
})
watch(untilNew, (left) => {
  if (!loud.value) return
  if (left > 0 && left <= 10) playSfx('countdown.beep')
  if (left === 0) void startSong('auldlangsyne')
})
const realClock = computed(() => {
  const left = untilNew.value
  if (left <= 0 || left > 86400) return ''
  return [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60].map(n => String(n).padStart(2, '0')).join(':')
})
</script>

<template>
  <div class="game">
    <!-- At the door -->
    <div v-if="!sea" class="door" data-on="paper">
      <form v-if="asking" class="card" @submit.prevent="board">
        <h2>{{ code ? 'Come aboard' : 'Open a room' }}</h2>
        <label for="captain">What do they call you, captain?</label>
        <input id="captain" v-model="name" class="text-field" maxlength="20" required autocomplete="nickname" data-on="ink">
        <Button type="submit" size="lg" icon="mdi:ferry" :disabled="opening">{{ code ? `Join ${code}` : 'Open the room' }}</Button>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      </form>
      <div v-else class="card">
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
        <p v-else>Raising the sails…</p>
        <Button v-if="problem" @click="begin">Try again</Button>
      </div>
    </div>

    <!-- In the harbour -->
    <MatchLobby v-else-if="phase === 'lobby' && stage" hall slug="auldlangsea" title="Auld Lang Sea" :open="stage" :left="wait" :people="sea.captains" :you="you" :inks="sea.captains.map(({ id }) => look(id).ink)" rule="Raid islands with a hand of poker. The richest captain at midnight wins." />
    <div v-else-if="phase === 'lobby'" class="harbour" :class="{ tv }" data-on="paper">
      <div class="ticket" data-on="ink">
        <h2>{{ tv ? 'Scan to come aboard' : 'Bring your friends' }}</h2>
        <img v-if="qr" :src="qr" width="480" height="480" alt="QR code to join this room">
        <p class="code">{{ pass?.code }}</p>
        <Button v-if="!tv" variant="line" icon="mdi:share-variant" @click="invite('Auld Lang Sea', address)">{{ copied ? 'Copied' : 'Send the link' }}</Button>
      </div>
      <div class="list">
        <h2>{{ sea.captains.length ? 'On board' : 'Waiting for captains' }}</h2>
        <ul :class="{ pairs: sea.captains.length > 4 }">
          <li v-for="captain in sea.captains" :key="captain.id" :data-on="look(captain.id).on" :style="{ background: look(captain.id).ink }" :class="{ away: !captain.online }">
            <Icon :name="look(captain.id).icon" /> <b>{{ captain.name }}</b><WornBy :id="captain.id" />
            <span v-if="captain.id === you">you</span><Icon v-else-if="captain.bot" name="mdi:robot" aria-label="computer" />
            <button v-if="leading && captain.id !== you" :aria-label="`Remove ${captain.name}`" @click="send({ remove: captain.id })"><Icon name="mdi:close" /></button>
          </li>
        </ul>
        <template v-if="leading">
          <div class="row">
            <Button v-if="sea.captains.length < CREWS" variant="line" icon="mdi:robot" @click="send({ bot: true })">Add a computer captain</Button>
          </div>
          <div class="row length" role="group" aria-label="Length of the game">
            <button v-for="rounds in LENGTHS" :key="rounds" class="pick" :class="{ on: sea.rounds === rounds }" :aria-pressed="sea.rounds === rounds" @click="send({ rounds })">{{ rounds }} hours<small>about {{ rounds * 3 }} minutes</small></button>
          </div>
          <Button size="lg" icon="mdi:sail-boat" :disabled="sea.captains.length < 2" @click="send({ start: true })">Set sail</Button>
          <p v-if="sea.captains.length < 2">You need two captains. A computer captain counts.</p>
        </template>
        <p v-else>The first captain on board starts the game{{ sea.tv ? ', or the TV does' : '' }}.</p>
        <p v-if="tv && realClock" class="until"><b>{{ realClock }}</b> until midnight</p>
      </div>
      <ol class="rules">
        <li><b>Every hour, new cards.</b> You get two secret cards. The cards on the table count for everyone, in every battle.</li>
        <li><b>Raid the island next door.</b> Choose ships and a bet. A bigger fleet draws one extra card, twice the size draws two.</li>
        <li><b>Under attack?</b> Flee, fight or double the bet. The best poker hand takes the island and the money.</li>
        <li><b>Beware of the mermaids.</b> They guard the free islands and never flee. Their lagoons give pearls, and a pearl swaps a card.</li>
        <li><b>Every bell pays.</b> One doubloon per island, 3 more for a whole group. The richest captain at midnight wins.</li>
      </ol>
    </div>

    <!-- At sea, on the TV -->
    <div v-else-if="tv" class="screen">
      <SeaChart :sea="sea" :waters="waters" :me="-2" names :party="phase === 'final'" />
      <div class="side">
        <p class="hour"><b>{{ phase === 'final' ? 'Midnight' : clockName }}</b> {{ phase === 'final' ? 'The last bell has rung.' : hoursLeft === 1 ? 'The last hour before midnight' : `${hoursLeft} hours to midnight` }}</p>
        <div v-if="phase !== 'final'" class="now">
          <div>
            <h2>{{ battle ? `Battle ${sea.current + 1} of ${sea.battles.length}` : what[0] }}</h2>
            <p>{{ battle ? 'The best poker hand wins.' : what[1] }}</p>
          </div>
          <p v-if="!battle && seconds !== undefined" class="big" role="timer">{{ seconds }}</p>
        </div>
        <p v-if="sea.toast && phase !== 'final'" class="toast"><Icon name="mdi:glass-flute" /> <span><b>{{ TOASTS[sea.toast][0] }}.</b> {{ TOASTS[sea.toast][1] }}</span></p>
        <template v-if="phase !== 'final'">
          <p class="what">On the table</p>
          <p class="cards"><SeaCard v-for="card in sea.board" :key="card" :card="card" :lit="revealed && lit.includes(card)" /><SeaCard v-for="i in 5 - sea.board.length" :key="-i" /></p>
          <p class="mer"><Icon name="mdi:music-note" /> The mermaids hold <SeaCard v-for="card in sea.mermaids" :key="card" :card="card" /></p>
        </template>
        <ol class="ranks">
          <li v-for="captain in standings" :key="captain.id" :data-on="look(captain.id).on" :style="{ background: look(captain.id).ink }" :class="{ away: !captain.online }">
            <Icon :name="look(captain.id).icon" /> <b>{{ captain.name }}</b>
            <Icon v-if="waiting(captain.id)" name="mdi:dots-horizontal" class="think" aria-label="still thinking" />
            <span v-if="phase === 'toll'" class="pay">+{{ captain.pay }}</span>
            <span class="coins">{{ captain.coins }}</span>
          </li>
        </ol>
        <div class="row foot">
          <template v-if="phase === 'final'">
            <Button icon="mdi:replay" @click="send({ again: true })">Play again</Button>
            <NightNext big /><NextUp v-if="stage" />
          </template>
          <template v-else>
            <Button variant="line" icon="mdi:pause" @click="send({ pause: true })">Pause</Button>
            <Button v-if="phase === 'battle' || phase === 'toll'" variant="line" icon="mdi:skip-next" @click="send({ skip: true })">Next</Button>
          </template>
        </div>
      </div>
      <div v-if="battle" class="over"><SeaBattle :key="sea.serial" :sea="sea" :battle="battle" :me="tv ? -2 : you" :done="revealed" /></div>
      <div v-if="phase === 'final' && winner" class="over final"><h2>{{ winner.name }} rules the waves</h2><p>{{ winner.coins }} doubloons and {{ isles(winner.id) }} islands at midnight. Raise a glass!</p></div>
    </div>

    <!-- At sea, as a captain -->
    <div v-else-if="mine && phase !== 'final'" class="deck">
      <SeaHelm :sea="sea" :mine="mine" :waters="waters" :captains="captains" :revealed="revealed" :seconds="seconds" :hour="clockName" @order="order" @reply="reply" @pearl="pearl">
        <template v-if="phase === 'battle'">
          <p>Battle {{ sea.current + 1 }} of {{ sea.battles.length }}.</p>
        </template>
        <div v-if="leading && (phase === 'battle' || phase === 'toll')" class="row"><Button variant="line" icon="mdi:skip-next" @click="send({ skip: true })">Next</Button></div>
      </SeaHelm>
      <div v-if="battle" class="over"><SeaBattle :key="sea.serial" :sea="sea" :battle="battle" :me="tv ? -2 : you" :done="revealed" /></div>
    </div>

    <!-- Midnight, on a phone -->
    <div v-else class="deck">
      <SeaChart :sea="sea" :waters="waters" :me="you" party />
      <div class="over final">
        <h2>{{ winner?.id === you ? 'You rule the waves' : `${winner?.name} rules the waves` }}</h2>
        <ol class="ranks">
          <li v-for="captain in standings" :key="captain.id" :data-on="look(captain.id).on" :style="{ background: look(captain.id).ink }">
            <Icon :name="look(captain.id).icon" /> <b>{{ captain.id === you ? 'You' : captain.name }}</b> <span class="coins">{{ captain.coins }}</span>
          </li>
        </ol>
        <PlayHaul center />
        <div class="row">
          <Button v-if="leading" icon="mdi:replay" @click="send({ again: true })">Play again</Button>
          <NightNext big /><NextUp v-if="stage" />
          <Button variant="line" @click="emit('exit')">Leave</Button>
        </div>
        <RateGame center />
      </div>
    </div>

    <PlayCard v-if="sea?.paused != null && !newYearNow" title="Paused">
      <p>The sea lies still.</p>
      <template v-if="leading" #actions><Button icon="mdi:play" @click="send({ pause: false })">Resume</Button></template>
    </PlayCard>
    <div v-if="newYearNow" class="newyear" role="alert"><SeaSky v-if="untilNew <= 0" /><b>{{ untilNew > 0 ? untilNew : 'Happy New Year!' }}</b></div>
    <p v-if="lost" class="lost" role="status">Lost the connection. Getting you back on board…</p>
  </div>
</template>

<style scoped>
.game {
  position: relative;
  container-type: size;
  height: 100%;
  color: var(--color-stage-text);
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.door {
  display: grid;
  place-items: center;
  height: 100%;
  padding: 16px;
  background: #14508c;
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
  color: var(--color-ink);
  border-left: 10px solid var(--color-match);
}

.harbour {
  display: grid;
  grid-template-columns: auto minmax(280px, 1fr) minmax(280px, 1.1fr);
  align-content: safe center;
  gap: 28px clamp(20px, 3.5cqw, 64px);
  height: 100%;
  overflow-y: auto;
  padding: clamp(16px, 3cqw, 56px);
  background: #14508c;
}
.harbour h2 {
  font-size: clamp(22px, 2.3cqw, 44px);
}
.ticket {
  align-self: start;
  display: grid;
  justify-items: center;
  gap: 10px;
  width: clamp(220px, 24cqw, 460px);
  padding: 16px;
  background: var(--color-paper);
  color: var(--color-ink);
  border-radius: 4px;
  text-align: center;
}
.ticket img {
  width: 100%;
  height: auto;
}
.code {
  font: 400 clamp(26px, 2.5cqw, 48px)/1 var(--font-display);
  white-space: nowrap;
  user-select: all;
}
.list {
  display: grid;
  align-content: start;
  gap: 14px;
}
.harbour ul,
.ranks {
  display: grid;
  gap: 5px;
}
.harbour .pairs {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.harbour li .iconify {
  flex: none;
}
.pairs li {
  font-size: 0.86em;
}
.pairs [aria-label="computer"] {
  display: none;
}
.harbour li:not(.rules li),
.ranks li {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 2px 10px;
  color: var(--on);
  border-radius: 4px;
  line-height: 1.2;
}
.harbour li b,
.ranks b {
  margin-right: auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.harbour li button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-right: -10px;
}
.away {
  opacity: 0.55;
}
.pick {
  flex: 1;
  display: grid;
  padding: 8px 10px;
  border: 2px solid var(--color-paper);
  border-radius: 4px;
  font-weight: 700;
  line-height: 1.2;
  text-align: left;
}
.pick small {
  font: 500 16px/1.2 var(--font-label);
}
.pick.on {
  background: var(--color-sulphur);
  border-color: var(--color-sulphur);
  color: var(--color-ink);
}
.rules {
  display: grid;
  align-content: start;
  gap: 12px;
  font-size: clamp(17px, 1.35cqw, 26px);
  line-height: 1.35;
}
.rules b {
  display: block;
  font: 400 1.1em/1.3 var(--font-display);
  color: var(--color-sulphur);
}
.until b {
  color: var(--color-sulphur);
  font: 400 1.4em/1 var(--font-display);
  font-variant-numeric: tabular-nums;
}
.harbour.tv .list {
  font-size: clamp(18px, 1.5cqw, 28px);
}

.screen {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(280px, 25cqw, 560px);
  height: 100%;
}
.side {
  display: flex;
  flex-direction: column;
  gap: clamp(8px, 1.5cqh, 20px);
  min-height: 0;
  overflow-y: auto;
  padding: clamp(10px, 1.2cqw, 28px);
  font-size: clamp(16px, 1.25cqw, 27px);
  line-height: 1.25;
}
.hour b {
  display: block;
  font: 400 2em/1.05 var(--font-display);
}
.now {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.now h2 {
  font-size: 1.3em;
}
.big {
  font: 400 2.4em/1 var(--font-display);
  font-variant-numeric: tabular-nums;
  color: var(--color-sulphur);
}
.toast {
  display: flex;
  gap: 8px;
  padding: 0.5em 0.6em;
  background: var(--color-stage-panel);
  border-radius: 4px;
}
.toast .iconify {
  flex: none;
  font-size: 1.4em;
  color: var(--color-sulphur);
}
.what {
  margin-bottom: -6px;
  color: var(--color-stage-dim);
}
.cards {
  --card: clamp(40px, 4.2cqw, 94px);
  display: flex;
  gap: 5px;
}
.mer {
  --card: clamp(28px, 2.2cqw, 48px);
  display: flex;
  align-items: center;
  gap: 6px;
}
.side .ranks li {
  min-height: 1.8em;
}
.coins {
  font: 400 1.25em/1 var(--font-display);
  font-variant-numeric: tabular-nums;
}
.pay {
  font-weight: 700;
}
.foot {
  margin-top: auto;
}

.deck {
  position: relative;
  height: 100%;
}
.over {
  position: absolute;
  z-index: 2;
  inset: auto 0 0;
  display: grid;
  place-items: end center;
  padding: 10px;
}
.screen .over {
  right: clamp(280px, 25cqw, 560px);
  padding: 2cqh 2cqw;
}
.final {
  --star: var(--color-sulphur);
  gap: 14px;
  justify-items: stretch;
  padding: 22px 16px max(16px, env(safe-area-inset-bottom));
  background: var(--color-stage);
  text-align: center;
}
.final h2 {
  font-size: clamp(28px, 5cqmin, 72px);
}
.final p {
  font-size: clamp(18px, 2.6cqmin, 34px);
}
.final .row {
  justify-content: center;
}
.deck .final {
  max-height: 80%;
  overflow-y: auto;
}
.newyear {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: grid;
  place-items: center;
  background: var(--color-match);
  color: var(--color-paper);
  text-align: center;
}
.newyear b {
  position: relative;
  font: 400 clamp(56px, 24cqmin, 360px)/1 var(--font-display);
}
.lost {
  position: absolute;
  z-index: 6;
  inset: 0 0 auto;
  padding: 10px 16px;
  background: var(--color-sulphur);
  color: var(--color-ink);
  font-weight: 700;
  text-align: center;
}
@container (max-height: 700px) {
  .screen .what {
    display: none;
  }
  .side {
    gap: 7px;
  }
}
@container (max-width: 1000px) {
  .harbour {
    grid-template-columns: auto minmax(0, 1fr);
  }
  .rules {
    grid-column: 1 / -1;
  }
}
@container (max-width: 640px) {
  .harbour {
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
  }
  .list {
    order: -1;
  }
  .ticket {
    width: 100%;
  }
  .ticket img {
    width: min(100%, 220px);
  }
}
</style>
