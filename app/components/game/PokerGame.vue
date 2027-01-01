<script setup lang="ts">
import QRCode from 'qrcode'
import { rankOf, RANKS, type Card } from '~/games/auldlangsea/cards'
import { keep, toss } from '~/games/poker/bots'
import { BOX, CLOCKS, HANDS_PER_LEVEL, LEVELS, SEATS, standings, type PokerMine, type PokerView } from '~/games/poker/engine'
import { chair, net } from '~/games/poker/look'
import PokerCard from '~/games/poker/PokerCard.vue'
import PokerMatches from '~/games/poker/PokerMatches.vue'
import PokerMenu from '~/games/poker/PokerMenu.vue'
import PokerRules from '~/games/poker/PokerRules.vue'
import PokerTable from '~/games/poker/PokerTable.vue'
import { gameName, isMix, MIXES, variant, type GameId } from '~/games/poker/variants'

const emit = defineEmits<{ score: [score: number | undefined]; exit: [] }>()
const route = useRoute()
const { playerName, known, initPlayer, setPlayerName } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { copied, invite } = useInvite()
const { active, ticket } = useNight()
const { view, mine, you, tv, leading, left, problem, lost, opening, open: stage, wait, code, create, join, resume, send } = useTable<PokerView, PokerMine>('/poker', 'poker', ({ players }, you) => {
  const me = players.find(({ id }) => id === you)
  return me?.place === undefined ? undefined : { place: me.place, of: players.length, won: me.place === 1, score: me.stack }
}, heard)

const { mark } = usePlays()
const asking = ref(false)
const name = ref('')
const qr = ref('')
const address = ref('')
const menu = ref(false)
const rules = ref(false)
const hidden = ref(false)
/** Fold or check as soon as it is your turn */
const early = ref(false)
const picked = ref<Card[]>([])
const to = ref(0)

const phase = computed(() => view.value?.phase)
const me = computed(() => view.value?.players.find(({ id }) => id === you.value))
const loud = computed(() => !!view.value && (tv.value || !view.value.tv))
const game = computed(() => variant(view.value?.variant ?? 'holdem'))
const choice = computed(() => view.value?.paused == null ? mine.value?.choice : undefined)
const myTurn = computed(() => !!view.value && view.value.turn === you.value && view.value.paused === null)
const sizes = computed(() => {
  const { min, max } = choice.value ?? {}
  if (!view.value || min === undefined || max === undefined || min === max) return []
  const pot = view.value.total + choice.value!.call, level = (share: number) => Math.round(view.value!.call + pot * share)
  return [{ name: 'Least', to: min }, { name: '½ pot', to: level(0.5) }, { name: '¾ pot', to: level(0.75) }, { name: 'Pot', to: level(1) }, { name: max === me.value!.bet + me.value!.stack ? 'All in' : 'Most', to: max }]
    .filter((size, i, all) => size.to >= min && size.to <= max && !all.slice(0, i).some(other => other.to >= size.to))
})
const tossing = computed(() => phase.value === 'toss' && me.value && !me.value.ready && mine.value?.cards.length ? game.value.streets[view.value!.street]!.toss! : 0)
const drawing = computed(() => phase.value === 'draw' && myTurn.value)
const choosing = computed(() => phase.value === 'choose' && myTurn.value)
const turnName = computed(() => view.value?.players.find(({ id }) => id === view.value!.turn)?.name)
const myWin = computed(() => phase.value === 'show' ? me.value?.won : 0)
const lit = computed(() => new Set(phase.value === 'show' ? view.value?.wins?.flatMap(({ cards }) => cards ?? []) : mine.value?.best))
const seconds = computed(() => left.value !== undefined && view.value?.end && (myTurn.value || tossing.value) && view.value.clock ? Math.ceil(left.value / 1000) : undefined)
const nextLevel = computed(() => view.value && view.value.format === 'knockout' && view.value.level < LEVELS.length - 1 ? HANDS_PER_LEVEL - (view.value.hand - 1) % HANDS_PER_LEVEL : undefined)
const ranked = computed(() => view.value ? standings(view.value) : [])
const played = computed(() => view.value?.hand === 1 ? 'one hand' : `${view.value?.hand} hands`)
const signed = (n: number) => n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0'
const FORMATS = { knockout: ['Knockout', 'Blinds go up. Play until one has it all.'], friendly: ['Friendly', 'Blinds stay low, and an empty box is filled again.'] } as const

const status = computed(() => {
  const now = view.value
  if (!now || !me.value) return ''
  if (now.phase === 'show') return myWin.value ? `You win ${myWin.value}!` : me.value.state === 'folded' ? 'You folded' : me.value.stack ? '' : now.format === 'knockout' ? 'Your box is empty' : 'Empty! You get a new box'
  if (me.value.place !== undefined && !me.value.stack) return 'You are out. Stay and watch'
  if (me.value.state === 'out') return now.phase === 'choose' ? `${turnName.value} picks the next game` : 'You play from the next hand'
  if (now.phase === 'toss') return me.value.ready ? 'Waiting for the others' : ''
  if (now.phase === 'choose') return `${turnName.value} picks the next game`
  if (me.value.state === 'folded') return 'You folded'
  if (me.value.state === 'allin') return 'You are all in'
  return now.turn === null ? '' : now.turn === you.value ? '' : `${turnName.value} is thinking`
})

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
  stopSong()
  emit('score', undefined)
})

const pass = computed(() => view.value && ticket(view.value.code))
watch(() => pass.value?.path, async (path) => {
  if (!path) return
  address.value = location.origin + path
  qr.value = await QRCode.toDataURL(address.value, { width: 480, margin: 2 })
})
watch(() => me.value && phase.value !== 'lobby' ? me.value.stack : undefined, stack => emit('score', stack))
watch(() => [view.value?.serial, choice.value?.min] as const, () => {
  to.value = choice.value?.min ?? 0
})
watch(() => [view.value?.serial, tossing.value, drawing.value] as const, () => {
  picked.value = []
})
watch(() => view.value?.hand, () => {
  early.value = false
})
// A tap in advance: it plays itself as soon as the turn comes.
watch(choice, (now) => {
  if (!now || !early.value) return
  early.value = false
  move(now.call ? 'fold' : 'check')
})

function move(what: 'fold' | 'check' | 'call' | 'raise') {
  if (!choice.value) return
  send(what === 'raise' ? { move: what, to: to.value } : { move: what })
}
function pick(card: Card) {
  if (!tossing.value && !drawing.value) return
  if (picked.value.includes(card)) picked.value = picked.value.filter(other => other !== card)
  else picked.value = [...picked.value, card].slice(tossing.value ? -tossing.value : 0)
}
function change() {
  if (drawing.value) send({ draw: picked.value })
  else if (picked.value.length === tossing.value) send({ toss: picked.value })
}
/** What the computer would throw away */
function tip() {
  const cards = mine.value!.cards.map(({ card }) => card)
  if (tossing.value) picked.value = toss(game.value, cards, tossing.value, view.value!.board, Math.random)
  else {
    const held = keep(game.value, cards, game.value.streets.slice(view.value!.street).filter(({ draw }) => draw).length)
    picked.value = cards.filter(card => !held.includes(card))
  }
}
function choose(id: GameId) {
  menu.value = false
  send(phase.value === 'lobby' ? { game: id } : { choose: id })
}
const resize = (step: number) => {
  const { min = 0, max = 0 } = choice.value ?? {}
  to.value = Math.min(max, Math.max(min, to.value + step * (view.value!.big / 2)))
}
function keys(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement && event.target.type !== 'range' || event.ctrlKey || event.metaKey || event.altKey || event.repeat || menu.value || rules.value || !view.value) return
  const key = event.key.toLowerCase(), cards = mine.value?.cards ?? [], at = Number(key) - 1
  if ((key === 'p' || key === 'escape') && leading.value && view.value.end) send({ pause: view.value.paused === null })
  else if (choice.value && key === 'f') move(choice.value.call ? 'fold' : 'check')
  else if (choice.value && key === 'c') move(choice.value.call ? 'call' : 'check')
  else if (choice.value?.min !== undefined && key === 'r') move('raise')
  else if (choice.value?.min !== undefined && (key === 'arrowup' || key === 'arrowdown')) resize(key === 'arrowup' ? 1 : -1)
  else if ((tossing.value || drawing.value) && cards[at]) pick(cards[at].card)
  else if ((tossing.value || drawing.value) && key === 'enter' && !(event.target instanceof HTMLButtonElement)) change()
  else if (phase.value === 'show' && leading.value && (key === ' ' || key === 'enter') && !(event.target instanceof HTMLButtonElement)) send({ skip: true })
  else return
  event.preventDefault()
}

// ---- Sound: what changed since the last message?
function heard(now: PokerView, last?: PokerView) {
  // Two cards only, or it wouldn't be the worst hand. My own are still those of the message before.
  const hand = mine.value?.cards.map(({ card }) => RANKS[rankOf(card)]) ?? []
  if (now.phase === 'show' && variant(now.variant).family === 'holdem' && hand.length === 2 && hand.includes('7') && hand.includes('2') && now.wins?.some(({ who }) => who.includes(you.value))) mark('seventwo')
  if (!last || now.serial === last.serial || (now.tv && you.value >= 0)) {
    if (last && now.serial !== last.serial && now.turn === you.value && now.turn !== last.turn) playSfx('poker.turn')
    return
  }
  const acted = now.players.find((player) => {
    const before = last.players.find(({ id }) => id === player.id)
    return before && player.last && (player.last !== before.last || player.bet !== before.bet) && player.last !== 'Small blind' && player.last !== 'Big blind'
  })
  if (now.phase === 'final') playSfx('poker.final')
  else if (now.phase === 'show') playSfx('poker.win')
  else if (now.phase === 'deal') playSfx(now.street ? 'poker.card' : 'poker.deal')
  else if (acted?.last === 'All in') playSfx('poker.allin')
  else if (acted?.last === 'Checks') playSfx('poker.check')
  else if (acted?.last === 'Folds') playSfx('poker.fold')
  else if (acted?.last?.startsWith('Drew')) playSfx('poker.card')
  else if (acted) playSfx('poker.bet')
  if (now.turn === you.value && now.turn !== last.turn) playSfx('poker.turn')
}
watch(() => loud.value && !!phase.value && !['lobby', 'final'].includes(phase.value) && view.value?.paused === null, (on) => {
  if (on) void startSong('poker')
  else stopSong()
})
watch(seconds, (now) => {
  if (now && now <= 5) playSfx('countdown.beep')
})
</script>

<template>
  <div class="game">
    <!-- At the door -->
    <div v-if="!view" class="door" data-on="paper">
      <form v-if="asking" class="card" @submit.prevent="enter">
        <h2>{{ code ? 'Take a chair' : 'Open a table' }}</h2>
        <label for="guest">What shall we call you?</label>
        <input id="guest" v-model="name" class="text-field" maxlength="20" required autocomplete="nickname">
        <Button type="submit" size="lg" icon="mdi:cards-playing-outline" :disabled="opening">{{ code ? `Join ${code}` : 'Open the table' }}</Button>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      </form>
      <div v-else class="card">
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
        <p v-else>Shuffling the cards…</p>
        <Button v-if="problem" @click="begin">Try again</Button>
      </div>
    </div>

    <!-- Before the game -->
    <MatchLobby v-else-if="phase === 'lobby' && stage" hall slug="poker" title="Matchstick Poker" :open="stage" :left="wait" :people="view.players" :you="you" :inks="view.players.map(({ id }) => chair(id).ink)" rule="Everyone gets a box of 100 matches, and they are never worth money." />
    <div v-else-if="phase === 'lobby'" class="lobby" :class="{ tv, solo: view.solo }" data-on="paper">
      <div class="inner">
        <div v-if="!view.solo" class="ticket" :class="{ late: !tv }">
          <p v-if="tv" class="scan">Scan to play</p>
          <img v-if="qr" :src="qr" width="480" height="480" alt="QR code to join this table">
          <p class="code">{{ pass?.code }}</p>
          <Button v-if="!tv" variant="line" data-on="ink" icon="mdi:share-variant" @click="invite('Matchstick Poker', address)">{{ copied ? 'Copied' : 'Send the link' }}</Button>
        </div>
        <section>
          <h2>At the table</h2>
          <ul class="people">
            <li v-for="player in view.players" :key="player.id" :data-on="chair(player.id).on" :style="{ background: chair(player.id).ink }" :class="{ away: !player.online }">
              <Icon v-if="player.bot" name="mdi:robot-outline" aria-label="Computer" /><b>{{ player.name }}</b><WornBy :id="player.id" /><span v-if="player.id === you">you</span>
              <button v-if="leading && player.id !== you" :aria-label="`Remove ${player.name}`" @click="send({ remove: player.id })"><Icon name="mdi:close" /></button>
            </li>
          </ul>
          <Button v-if="leading && view.players.length < SEATS" variant="line" icon="mdi:robot-outline" @click="send({ bot: true })">Add a computer player</Button>
        </section>
        <section>
          <h2>Tonight’s game</h2>
          <div class="chosen" data-on="ink">
            <b>{{ gameName(view.game) }}</b>
            <p>{{ isMix(view.game) ? MIXES[view.game].line : variant(view.game).line }}</p>
            <Button v-if="leading" variant="line" icon="mdi:cards" @click="menu = true">Choose another game</Button>
          </div>
          <template v-if="leading">
            <div class="options" role="group" aria-label="Kind of evening">
              <button v-for="([title, line], key) in FORMATS" :key="key" :class="{ on: view.format === key }" :aria-pressed="view.format === key" @click="send({ format: key })"><b>{{ title }}</b><span>{{ line }}</span></button>
            </div>
            <div class="options thin" role="group" aria-label="Time for a turn">
              <button v-for="clock in CLOCKS" :key="clock" :class="{ on: view.clock === clock }" :aria-pressed="view.clock === clock" @click="send({ clock })">{{ clock ? `${clock} seconds` : 'No clock' }}</button>
            </div>
            <Button size="lg" icon="mdi:cards-playing-outline" :disabled="view.players.length < 2" @click="send({ start: true })">{{ view.players.length < 2 ? 'Waiting for players' : 'Deal the cards' }}</Button>
          </template>
          <p v-else>{{ FORMATS[view.format][0] }}, {{ view.clock ? `${view.clock} seconds for a turn` : 'no clock' }}. The first one at the table starts the game{{ view.tv ? ', or the TV does' : '' }}.</p>
          <p class="note">Everyone gets a box of {{ BOX }} matches. They are never worth money.</p>
        </section>
      </div>
    </div>

    <!-- The end -->
    <div v-else-if="phase === 'final'" class="final" data-on="paper">
      <div class="inner">
        <div>
          <p class="crown" aria-hidden="true"><MatchStick lit /><MatchStick lit /><MatchStick lit /></p>
          <h2>{{ ranked[0]?.id === you ? 'You win' : `${ranked[0]?.name} wins` }}</h2>
          <p v-if="view.format === 'knockout'">{{ ranked[0]?.stack === view.players.length * BOX ? `All ${ranked[0]?.stack} matches, after ${played}.` : `${ranked[0]?.stack} matches after ${played}.` }}</p>
          <p v-else>{{ signed(net(ranked[0]!, view)) }} matches after {{ played }}.</p>
          <PlayHaul />
          <div class="row">
            <Button v-if="leading" icon="mdi:replay" @click="send({ again: true })">Another evening</Button>
            <NightNext big /><NextUp v-if="stage" />
            <Button v-if="!tv" variant="line" @click="emit('exit')">Leave</Button>
          </div>
          <RateGame />
        </div>
        <ol class="people">
          <li v-for="player in ranked" :key="player.id" :data-on="chair(player.id).on" :style="{ background: chair(player.id).ink }"><span>{{ player.place }}</span><b>{{ player.id === you ? 'You' : player.name }}</b><small v-if="view.format === 'friendly' && player.boxes > 1">{{ player.boxes }} boxes</small><PokerMatches :n="view.format === 'friendly' ? signed(net(player, view)) : player.stack" /></li>
        </ol>
      </div>
    </div>

    <!-- At the table -->
    <div v-else class="room" :class="{ shared: view.tv && !tv, roomy: view.bet !== 'fixed' }">
      <PokerTable v-if="tv || !view.tv" :view="view" :you="you" :left="left" />
      <div v-else class="glance" data-on="paper">
        <p class="what">{{ game.name }}</p>
        <div v-if="view.board.length" class="board"><PokerCard v-for="card in view.board" :key="card" :card="card" :lit="lit.has(card)" /></div>
        <p class="pot"><PokerMatches :n="view.total || (view.wins?.reduce((sum, { size }) => sum + size, 0) ?? 0)" /> <span>in the pot</span></p>
        <p v-if="view.wins" class="won">{{ view.wins.map(win => `${win.who.map(id => id === you ? 'You' : view!.players.find(player => player.id === id)?.name).join(' and ')}: ${win.hand ?? 'everyone else folded'}`).join('. ') }}</p>
      </div>

      <div v-if="me" class="hand" :class="{ turn: myTurn || tossing }" data-on="paper">
        <div class="who">
          <span class="stack"><PokerMatches :n="me.stack" /></span>
          <i v-if="view.players[view.button]?.id === you" class="dealer" title="You deal">D</i>
          <span v-if="me.bet && view.tv">bet {{ me.bet }}</span>
          <span v-else-if="!view.tv" class="what">{{ game.name }}<br>{{ view.ante ? `Ante ${view.ante}, bets ${view.big}/${view.big * 2}` : `Blinds ${view.big / 2}/${view.big}` }}{{ nextLevel === 1 ? ', last hand' : '' }}</span>
          <span v-if="seconds !== undefined" class="clock" :class="{ late: seconds <= 5 }">{{ seconds }}</span>
          <span class="tools">
            <button :aria-pressed="hidden" :aria-label="hidden ? 'Show my cards' : 'Hide my cards'" @click="hidden = !hidden"><Icon :name="hidden ? 'mdi:eye-off' : 'mdi:eye'" /></button>
            <button aria-label="Rules of this game" @click="rules = true"><Icon name="mdi:help-circle-outline" /></button>
            <button v-if="leading && view.end && !view.tv" aria-label="Pause" @click="send({ pause: true })"><Icon name="mdi:pause" /></button>
          </span>
        </div>
        <div v-if="me.stack || mine?.cards.length" class="mine" :class="{ folded: me.state === 'folded' }" :style="{ '--n': Math.max(4, mine?.cards.length ?? 0) }">
          <button
            v-for="({ card, up }, i) in mine?.cards" :key="card" class="own" :class="{ up, picked: picked.includes(card) }" :disabled="!tossing && !drawing" :aria-pressed="tossing || drawing ? picked.includes(card) : undefined"
            :style="{ animationDelay: `${i * 70}ms` }" @click="pick(card)"
          ><PokerCard :card="hidden ? null : card" :lit="!hidden && lit.has(card)" /><small v-if="up">open</small></button>
        </div>
        <p class="have" role="status"><b v-if="status">{{ status }}</b><span v-if="mine?.hand.length && !hidden && me.state !== 'folded'">{{ view.hands?.[you] ?? mine.hand.join(' · ') }}</span></p>

        <div class="actions">
          <template v-if="choice">
            <div v-if="sizes.length" class="sizing">
              <button class="step" aria-label="Less" @click="resize(-1)"><Icon name="mdi:minus" /></button>
              <div class="sizes"><button v-for="size in sizes" :key="size.name" :class="{ on: to === size.to }" @click="to = size.to">{{ size.name }}</button></div>
              <button class="step" aria-label="More" @click="resize(1)"><Icon name="mdi:plus" /></button>
              <input v-model.number="to" type="range" :min="choice.min" :max="choice.max" aria-label="Raise to">
            </div>
            <div class="moves">
              <button v-if="choice.call" class="move fold" @click="move('fold')">Fold</button>
              <button class="move" @click="move(choice.call ? 'call' : 'check')">{{ choice.call ? choice.call === me.stack ? 'All in' : 'Call' : 'Check' }}<PokerMatches v-if="choice.call" :n="choice.call" /></button>
              <button v-if="choice.min !== undefined" class="move raise" @click="move('raise')">{{ to >= me.bet + me.stack ? 'All in' : view.call ? 'Raise to' : 'Bet' }}<PokerMatches :n="to" /></button>
            </div>
          </template>
          <template v-else-if="(tossing || drawing) && view.paused === null">
            <p>{{ tossing ? `Throw ${tossing === 1 ? 'one card' : `${tossing} cards`} away. Tap ${tossing === 1 ? 'it' : 'them'}.` : 'Tap the cards you want to change.' }}</p>
            <div class="moves">
              <button class="move" @click="tip"><Icon name="mdi:lightbulb-on-outline" />Tip</button>
              <button class="move raise" :disabled="!!tossing && picked.length !== tossing" @click="change">{{ tossing ? 'Throw away' : picked.length ? `Change ${picked.length}` : 'Keep them all' }}</button>
            </div>
          </template>
          <NextUp v-else-if="stage && me.place !== undefined && !me.stack" />
          <button v-else-if="me.away" class="move raise back" @click="send({ back: true })">I’m back</button>
          <button v-else-if="phase === 'show' && leading" class="move" @click="send({ skip: true })">Next hand</button>
          <label v-else-if="me.state === 'in' && ['bet', 'deal', 'draw', 'settle'].includes(phase!) && !myTurn" class="early"><input v-model="early" type="checkbox"> Check or fold when it’s my turn</label>
          <button v-if="leading && !tv && view.format === 'friendly' && phase === 'show'" class="move" :aria-pressed="view.last" @click="send({ last: !view.last })">{{ view.last ? 'Play on after all' : 'Stop after this hand' }}</button>
        </div>
        <template v-if="me.place !== undefined && !me.stack"><PlayHaul /><RateGame /></template>
      </div>

      <footer v-if="tv" data-on="paper">
        <p>{{ nextLevel ? `Blinds go up in ${nextLevel} ${nextLevel === 1 ? 'hand' : 'hands'}` : view.format === 'friendly' ? 'Friendly table' : '' }}</p>
        <Button v-if="phase === 'show'" icon="mdi:arrow-right" @click="send({ skip: true })">Next hand</Button>
        <Button v-if="view.format === 'friendly'" variant="line" @click="send({ last: !view.last })">{{ view.last ? 'Play on after all' : 'Last hand' }}</Button>
        <Button variant="line" icon="mdi:help" @click="rules = true">Rules</Button>
        <Button v-if="view.end" variant="line" icon="mdi:pause" @click="send({ pause: true })">Pause</Button>
      </footer>
    </div>

    <PokerMenu v-if="menu || choosing" data-on="ink" :title="menu ? 'Choose a game' : 'You deal. What do we play?'" :mixes="menu" :closable="menu" :chosen="menu ? view?.game : view?.hand && view.hand > 1 ? view.variant : undefined" @pick="choose" @close="menu = false" />
    <Dialog v-if="view" v-model="rules" :title="game.name"><PokerRules :id="view.variant" :bet="view.bet" /></Dialog>
    <PlayCard v-if="view?.paused != null" title="Cards down">
      <p>The table is waiting.</p>
      <template v-if="leading" #actions><Button icon="mdi:play" @click="send({ pause: false })">Go on</Button></template>
    </PlayCard>
    <p v-if="lost" class="lost" role="status">Lost the connection. Finding your chair again…</p>
  </div>
</template>

<style scoped>
.game {
  position: relative;
  container-type: size;
  height: 100%;
  background: #10331f;
  color: var(--color-paper);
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
  color: var(--color-ink);
  background: var(--color-paper);
  border-left: 10px solid var(--color-match);
}

/* ---- Before the game */
.lobby,
.final {
  --star: var(--color-sulphur);
  display: grid;
  height: 100%;
  overflow-y: auto;
  padding: clamp(14px, 3cqh, 40px) clamp(14px, 4cqw, 64px);
}
.inner {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: 26px clamp(22px, 3.6cqw, 60px);
  width: min(100%, 1400px);
  margin: auto;
}
.solo .inner {
  max-width: 900px;
}
.lobby section {
  display: grid;
  align-content: start;
  justify-items: stretch;
  min-width: 0;
  gap: 12px;
}
.lobby section > .btn {
  justify-self: start;
}
.lobby h2 {
  font-size: clamp(24px, 2.4cqw, 42px);
}
.ticket {
  display: grid;
  justify-items: center;
  align-self: start;
  gap: 8px;
  padding: clamp(12px, 2cqh, 24px);
  text-align: center;
  color: var(--color-ink);
  background: var(--color-paper);
  border-radius: 4px;
}
.ticket img {
  width: min(100%, 220px);
  height: auto;
}
.tv .ticket img {
  width: min(100%, 52cqh);
}
.scan {
  font: 400 clamp(22px, 2.2cqw, 40px)/1.1 var(--font-display);
}
.code {
  font: 400 clamp(26px, 2.9cqw, 54px)/1 var(--font-display);
  white-space: nowrap;
  user-select: all;
}
.people {
  display: grid;
  gap: 5px;
}
.people li {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 2.5em;
  padding: 2px 12px;
  font-size: clamp(17px, 1.5cqw, 26px);
  line-height: 1.2;
  color: var(--on);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.people b {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.people button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 40px;
  margin-right: -12px;
}
.people .away {
  opacity: 0.55;
}
.chosen {
  display: grid;
  justify-items: start;
  gap: 6px;
  padding: 14px 16px 16px;
  line-height: 1.35;
  color: var(--color-ink);
  background: var(--color-sulphur);
  border-radius: 4px;
}
.chosen > b {
  font: 400 clamp(24px, 2.3cqw, 40px)/1.1 var(--font-display);
}
.chosen .btn {
  margin-top: 6px;
}
.options {
  display: flex;
  gap: 8px;
}
.options button {
  flex: 1;
  display: grid;
  align-content: start;
  gap: 2px;
  min-height: 48px;
  padding: 9px 12px;
  text-align: left;
  font-size: 16px;
  line-height: 1.25;
  border: 2px solid var(--color-paper);
  border-radius: 4px;
}
.options b {
  font: 400 18px/1.2 var(--font-display);
}
.options .on {
  color: var(--color-ink);
  background: var(--color-paper);
}
.thin button {
  align-content: center;
  justify-items: center;
  text-align: center;
  font-weight: 700;
}
.note {
  font-size: 16px;
}

/* ---- The end */
.final .inner {
  align-items: center;
  max-width: 1100px;
}
.final h2 {
  font-size: clamp(38px, 6cqw, 92px);
}
.final p {
  margin-block: 0.4em 1em;
  font-size: clamp(18px, 1.8cqw, 30px);
}
.final .crown {
  display: flex;
  gap: 10px;
  height: clamp(70px, 14cqh, 130px);
  margin: 40px 0 16px;
}

/* ---- At the table */
.room {
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  height: 100%;
}
.hand {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  padding: 8px 12px max(10px, env(safe-area-inset-bottom));
  background: var(--color-stage);
  border-top: 3px solid var(--color-stage-line);
}
.hand.turn {
  border-color: var(--color-sulphur);
}
.who {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 40px;
  font-size: 17px;
}
.stack {
  font-size: 22px;
}
.dealer {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  font: 400 15px/1 var(--font-display);
  color: var(--color-ink);
  background: var(--color-paper);
  border-radius: 50%;
}
.clock {
  min-width: 2.2em;
  padding: 3px 8px;
  font: 400 19px/1.2 var(--font-display);
  text-align: center;
  color: var(--color-ink);
  background: var(--color-sulphur);
  border-radius: 4px;
}
.clock.late {
  color: var(--color-paper);
  background: var(--color-match);
}
.who .what {
  min-width: 0;
  overflow: hidden;
  font: 600 15px/1.2 var(--font-label);
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--color-stage-dim);
}
.tools {
  display: flex;
  margin: 0 -8px 0 auto;
}
.tools button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  font-size: 25px;
}
.mine {
  --card: min(84px, 21cqw, (100cqw - 32px) / var(--n) - 5px);
  display: flex;
  justify-content: center;
  gap: 5px;
  min-height: calc(var(--card) * 1.4 + 10px);
  padding-top: 10px;
}
.shared .mine {
  --card: min(118px, 32cqw, (100cqw - 32px) / var(--n) - 5px);
}
.shared .mine:has(> :last-child:nth-child(2)),
.mine:has(> :last-child:nth-child(2)) {
  --n: 2;
}
.own {
  position: relative;
  transition: translate 0.15s;
  animation: deal 0.3s ease-out backwards;
}
@keyframes deal {
  from {
    transform: translateY(-50cqh) rotate(-20deg);
  }
}
.own small {
  position: absolute;
  inset: auto 0 -4px;
  margin-inline: auto;
  width: fit-content;
  padding: 0 5px;
  font: 700 14px/1.2 var(--font-label);
  color: var(--color-ink);
  background: var(--color-splint);
  border-radius: 2px;
}
.picked {
  translate: 0 -10px;
}
.picked :deep(.card) {
  outline: 4px solid var(--color-match);
}
.folded {
  opacity: 0.4;
}
.have {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 2px 12px;
  min-height: 1.35em;
  font-size: 17px;
  line-height: 1.35;
  text-align: center;
}
.have b {
  color: var(--color-sulphur);
}
.actions {
  display: grid;
  align-content: end;
  gap: 8px;
  min-height: 54px;
}
.actions > p {
  font-size: 17px;
  text-align: center;
}
.moves {
  display: flex;
  gap: 8px;
}
.move {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 2px 8px;
  min-height: 54px;
  padding: 6px 10px;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.1;
  border: 2px solid var(--color-paper);
  border-radius: 4px;
}
.raise {
  color: var(--color-ink);
  background: var(--color-sulphur);
  border-color: var(--color-sulphur);
}
.fold {
  flex: 0.7;
  border-color: var(--color-stage-dim);
}
.move:disabled {
  opacity: 0.45;
}
@media (hover: hover) {
  .move:not(:disabled):hover {
    color: var(--color-ink);
    background: var(--color-paper);
    border-color: var(--color-paper);
  }
}
.sizing {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.sizes {
  flex: 1;
  display: flex;
  gap: 6px;
}
.sizes button {
  flex: 1;
  min-height: 44px;
  padding-inline: 2px;
  font-size: 16px;
  font-weight: 700;
  white-space: nowrap;
  border: 2px solid var(--color-stage-line);
  border-radius: 4px;
}
.sizes .on {
  border-color: var(--color-sulphur);
  color: var(--color-sulphur);
}
.step {
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  height: 44px;
  font-size: 26px;
}
.sizing input {
  flex: 1 0 100%;
  height: 24px;
  min-width: 0;
  accent-color: var(--color-sulphur);
}
.early {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 54px;
  font-size: 17px;
}
.early input {
  width: 24px;
  height: 24px;
  accent-color: var(--color-sulphur);
}

/* ---- A phone next to a TV: your cards are what matters. */
.glance {
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 12px;
  min-height: 0;
  padding: 12px;
  overflow: hidden;
  text-align: center;
}
.glance .what {
  font: 400 clamp(22px, 7cqw, 34px)/1.1 var(--font-display);
}
.glance .board {
  --card: min(15cqw, 62px);
  display: flex;
  gap: 5px;
}
.glance .pot {
  font-size: 19px;
}
.glance .pot .matches {
  font-size: 30px;
}
.glance .won {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
}

.room footer {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px clamp(14px, 2cqw, 40px) 12px;
  font-size: clamp(16px, 1.4cqw, 26px);
}
.room footer p {
  margin-right: auto;
}
.lost {
  position: absolute;
  z-index: 9;
  inset: 0 0 auto;
  padding: 10px 16px;
  color: var(--color-ink);
  background: var(--color-sulphur);
  font-weight: 700;
  text-align: center;
}

@container (min-width: 760px) {
  .ticket.late {
    order: 2;
  }
  .room:not(.shared) .hand {
    grid-template: auto auto / minmax(0, 1fr) minmax(360px, 440px);
    gap: 4px 24px;
    padding-inline: clamp(14px, 3cqw, 48px);
  }
  .room:not(.shared) .who {
    grid-area: 1 / 2;
  }
  .room:not(.shared) .mine {
    grid-area: 1 / 1 / 3 / 2;
    --card: min(96px, 15cqh, 52cqw / var(--n) - 6px);
    align-items: center;
  }
  .room:not(.shared) .have {
    grid-area: 3 / 1;
  }
  .room:not(.shared) .actions {
    grid-area: 2 / 2 / 4 / 3;
    min-height: 116px;
  }
}
@container (min-width: 641px) and (min-height: 481px) {
  /* The corner of the table says it already. */
  .who .what {
    display: none;
  }
}
@container (max-width: 640px) {
  .ticket.late {
    order: 3;
  }
  /* The buttons do on a phone; the table needs the room more. */
  .sizing input {
    display: none;
  }
  .roomy .actions {
    min-height: 106px;
  }
}
@container (max-height: 620px) {
  .glance {
    gap: 6px;
  }
}
@container (max-height: 480px) {
  .sizing input {
    display: none;
  }
  .room:not(.shared) .hand {
    row-gap: 2px;
    padding-block: 4px 8px;
  }
  .room:not(.shared) .actions {
    min-height: 0;
  }
}
</style>
