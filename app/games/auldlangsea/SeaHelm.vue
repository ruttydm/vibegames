<script setup lang="ts">
import { bestHand, handName } from './cards'
import { ISLES, NEAR } from './chart'
import { extraCards, MAX_SAILS, TOASTS, type Answer, type Battle, type Call, type Captain, type Mine, type Orders, type Sail, type SeaView, type Water } from './engine'
import { look } from './room'
import SeaCard from './SeaCard.vue'
import SeaChart from './SeaChart.vue'

/** What a captain holds: the cards, the chart and the orders. */
const props = defineProps<{ sea: SeaView; mine: Mine; waters: Water[]; captains: Captain[]; revealed: boolean; seconds?: number; hour: string }>()
const emit = defineEmits<{ order: [orders: Orders, ready: boolean, reopen: boolean]; reply: [battle: number, answer: Answer | Call]; pearl: [index: number] }>()
const { playSfx } = useAudio()

const id = computed(() => props.mine.id)
const me = computed(() => props.captains.find(captain => captain.id === id.value)!)
const place = ref<Record<number, number>>({ ...props.mine.orders.place })
const sails = ref<Sail[]>([...props.mine.orders.sails])
const from = ref<number>()
const to = ref<number>()
const ships = ref(1)
const bet = ref(1)
const swapping = ref(false)
const planning = computed(() => props.sea.phase === 'orders')

watch(() => props.sea.round, () => {
  place.value = {}
  sails.value = []
  drop()
})
watch(() => props.sea.serial, () => {
  swapping.value = false
  drop()
})

const left = computed(() => props.mine.fresh - Object.values(place.value).reduce((sum, count) => sum + count, 0))
/** The chart as it will be after these orders */
const planned = computed(() => !planning.value
  ? props.waters
  : props.waters.map((water, i) => ({
      owner: water.owner, ships: water.ships + (place.value[i] ?? 0) - sails.value.reduce((sum, sail) => sum + (sail.from === i ? sail.ships : 0), 0)
    })))
const own = computed(() => props.waters.flatMap(({ owner }, i) => owner === id.value ? [i] : []))
const reach = computed(() => from.value === undefined ? [] : NEAR[from.value]!.filter(near => !sails.value.some(sail => sail.from === from.value && sail.to === near)))
const senders = computed(() => own.value.filter(isle => planned.value[isle]!.ships > 1))
const open = computed(() => {
  if (!planning.value || me.value.ready || props.sea.paused !== null) return []
  if (left.value) return own.value
  return [...new Set([...sails.value.length < MAX_SAILS ? senders.value : [], ...reach.value])]
})
const rival = computed(() => {
  if (to.value === undefined) return
  const { owner } = props.waters[to.value]!
  return owner === id.value ? undefined : owner
})
const most = computed(() => from.value === undefined ? 0 : planned.value[from.value]!.ships - 1)
const bets = computed(() => [...new Set([1, 3, 6].filter(coins => coins < me.value.coins).concat(me.value.coins))])

function save(ready = false, reopen = false) {
  emit('order', { place: place.value, sails: sails.value }, ready, reopen)
}
function drop() {
  from.value = to.value = undefined
}
function pick(isle: number) {
  if (left.value) {
    place.value = { ...place.value, [isle]: (place.value[isle] ?? 0) + 1 }
    playSfx('sea.card')
    return save()
  }
  if (from.value !== undefined && reach.value.includes(isle)) {
    to.value = isle
    ships.value = most.value
    bet.value = Math.min(1, me.value.coins)
  } else {
    to.value = undefined
    from.value = from.value === isle ? undefined : isle
  }
}
function placeAll() {
  // Everything goes to the island placed last, or to the front.
  const favourite = Number(Object.keys(place.value).at(-1) ?? [...own.value].sort((a, b) => strangers(b) - strangers(a))[0])
  place.value = { ...place.value, [favourite]: (place.value[favourite] ?? 0) + left.value }
  save()
}
const strangers = (isle: number) => NEAR[isle]!.filter(near => props.waters[near]!.owner !== id.value).length
function sail() {
  sails.value = [...sails.value, { from: from.value!, to: to.value!, ships: ships.value, bet: rival.value === undefined || rival.value < 0 ? 0 : bet.value }]
  playSfx('sea.sail')
  drop()
  save()
}
function undo() {
  if (sails.value.length) sails.value = sails.value.slice(0, -1)
  else place.value = {}
  drop()
  save()
}

const hand = computed(() => props.mine.hand.length ? bestHand([...props.mine.hand, ...props.sea.board]) : undefined)
const canSwap = computed(() => me.value.pearls > 0 && ['orders', 'answer', 'call'].includes(props.sea.phase) && props.sea.paused === null)
function swap(index: number) {
  if (!swapping.value) return
  swapping.value = false
  playSfx('sea.pearl')
  emit('pearl', index)
}

const name = (who: number) => who < 0 ? 'The mermaids' : props.sea.captains.find(captain => captain.id === who)?.name ?? ''
const raid = computed(() => props.sea.battles.find((battle) => {
  if (props.mine.answers[battle.id]) return false
  if (props.sea.phase === 'answer') return battle.sides[0]!.who === id.value
  return props.sea.phase === 'call' && battle.doubled && battle.sides.slice(1).some(side => side.who === id.value && side.state === 'in')
}))
const fleet = (battle: Battle) => battle.sides.find(side => side.who === id.value)!.ships
function draws(battle: Battle) {
  if (props.sea.toast === 'calm') return ''
  const inside = battle.sides.filter(side => side.state === 'in')
  const count = (who: number) => extraCards(inside.find(side => side.who === who)!.ships, inside.filter(side => side.who !== who).map(side => side.ships))
  const lucky = inside.find(side => count(side.who))
  if (!lucky) return 'The fleets are equal, so nobody draws an extra card.'
  const cards = count(lucky.who)
  return `${lucky.who === id.value ? 'Your fleet is bigger, so you draw' : name(lucky.who) + ' has the bigger fleet and draws'} ${cards === 1 ? 'one extra card' : 'two extra cards'}.`
}
const refuge = (battle: Battle) => NEAR[battle.isle]!.some(near => props.waters[near]!.owner === id.value)
const waitingFor = computed(() => props.sea.captains.filter(({ id: who, bot, online, ready }) => {
  if (bot || !online || ready || who === id.value) return false
  if (planning.value) return true
  return props.sea.battles.some(({ doubled, sides }) => props.sea.phase === 'answer' ? sides[0]!.who === who : doubled && sides.slice(1).some(side => side.who === who && side.state === 'in'))
}).map(captain => captain.name))
const twice = computed(() => props.sea.toast === 'swell' || props.sea.toast === 'midnight' ? 2 : 1)
const coins = (count: number) => `${count} ${count === 1 ? 'doubloon' : 'doubloons'}`
</script>

<template>
  <div class="helm">
    <div class="top">
      <p class="crew" :data-on="look(id).on" :style="{ background: look(id).ink }"><Icon :name="look(id).icon" /> <b>{{ me.name }}</b></p>
      <p class="purse"><Icon name="mdi:circle-multiple" /><b>{{ me.coins }}</b><span class="sr-only"> doubloons</span></p>
      <p class="purse"><i class="pearl" /><b>{{ me.pearls }}</b><span class="sr-only"> pearls</span></p>
      <p v-if="seconds !== undefined" class="clock" :class="{ soon: seconds <= 10 }" role="timer"><Icon name="mdi:clock" />{{ seconds }}</p>
    </div>

    <div class="table">
      <div>
        <p class="what">Your cards</p>
        <p class="cards mine">
          <template v-for="(card, i) in mine.hand" :key="card">
            <button v-if="swapping" class="swap" @click="swap(i)"><SeaCard :card="card" /></button>
            <SeaCard v-else :card="card" />
          </template>
        </p>
      </div>
      <div>
        <p class="what">On the table</p>
        <p class="cards"><SeaCard v-for="card in sea.board" :key="card" :card="card" /><SeaCard v-for="i in 5 - sea.board.length" :key="-i" /></p>
      </div>
      <p class="strength">
        <template v-if="swapping">Tap the card to throw back.</template>
        <template v-else-if="hand">You have: <b>{{ handName(hand) }}</b></template>
        <button v-if="canSwap" class="small" @click="swapping = !swapping">{{ swapping ? 'Keep both' : 'Swap a card' }}</button>
      </p>
    </div>

    <SeaChart
      class="chart" :sea="sea" :waters="planned" :me="id" :sails="planning ? sails : []" :open="open"
      :marked="left && planning && !me.ready ? own : reach" :selected="to ?? from" names @pick="pick"
    />

    <div class="orders" data-on="paper">
      <template v-if="planning && me.ready">
        <p><b>Your orders are in.</b> {{ waitingFor.length ? `Waiting for ${waitingFor.join(', ')}.` : 'Here we go.' }}</p>
        <Button variant="line" @click="save(false, true)">Change them</Button>
      </template>
      <template v-else-if="planning && to !== undefined && from !== undefined">
        <p><b>{{ ISLES[from]!.name }} to {{ ISLES[to]!.name }}.</b>{{ ' ' }}
          <template v-if="rival === undefined"> Your own island, so the ships just move.</template>
          <template v-else-if="rival < 0"> {{ waters[to]!.ships }} mermaid ships. Beat their <SeaCard v-for="card in sea.mermaids" :key="card" :card="card" class="tiny" /> and win 3 doubloons.</template>
          <template v-else> {{ name(rival) }} has {{ waters[to]!.ships }} {{ waters[to]!.ships === 1 ? 'ship' : 'ships' }} here now.</template>
        </p>
        <label class="amount">Ships <input v-model.number="ships" type="range" min="1" :max="most"> <b>{{ ships }}</b></label>
        <div v-if="rival !== undefined && rival >= 0 && me.coins" class="amount" role="group" aria-label="Your bet">
          Bet <button v-for="amount in bets" :key="amount" class="chip" :class="{ on: bet === amount }" :aria-pressed="bet === amount" @click="bet = amount">{{ amount === me.coins && amount > 1 ? `All ${amount}` : amount }}</button>
        </div>
        <div class="row"><Button icon="mdi:ferry" @click="sail">Set sail</Button><Button variant="line" @click="to = undefined">Not there</Button></div>
      </template>
      <template v-else-if="planning">
        <p v-if="left"><b>You have {{ left }} new {{ left === 1 ? 'ship' : 'ships' }}.</b> Tap your islands to place {{ left === 1 ? 'it' : 'them' }}.</p>
        <p v-else-if="from !== undefined"><b>From {{ ISLES[from]!.name }}.</b> Tap an island with a yellow ring to sail there.</p>
        <p v-else-if="sails.length < MAX_SAILS && senders.length"><b>{{ sails.length ? 'Another raid?' : 'Now raid.' }}</b> Tap one of your islands, then its neighbour. Good cards? Bet high. Bad cards? Bluff.</p>
        <p v-else><b>All set.</b> Tap Ready when you’re happy with your orders.</p>
        <div class="row">
          <Button v-if="left" icon="mdi:ferry" @click="placeAll">{{ Object.keys(place).length ? 'Rest here too' : 'Place for me' }}</Button>
          <Button v-else icon="mdi:check-bold" @click="save(true)">Ready</Button>
          <Button v-if="sails.length || Object.keys(place).length" variant="line" icon="mdi:undo" @click="undo">Undo</Button>
        </div>
      </template>
      <template v-else-if="raid && sea.phase === 'answer'">
        <p><b>{{ raid.sides.slice(1).map(side => `${name(side.who)} raids ${ISLES[raid!.isle]!.name} with ${side.ships}`).join('. ') }}.</b> You have {{ fleet(raid) }} there. The bet is {{ coins(raid.bet * twice) }}. {{ draws(raid) }}</p>
        <div class="row three">
          <Button variant="line" @click="emit('reply', raid.id, 'flee')">Flee<small>{{ refuge(raid) ? 'lose the island' : 'lose island and ships' }}</small></Button>
          <Button @click="emit('reply', raid.id, 'fight')">Fight<small>for {{ raid.bet * twice }}</small></Button>
          <Button variant="line" :disabled="me.coins <= raid.bet" @click="emit('reply', raid.id, 'double')">Double<small>for {{ raid.bet * 2 * twice }}</small></Button>
        </div>
      </template>
      <template v-else-if="raid">
        <p><b>{{ name(raid.sides[0]!.who) }} doubled the bet for {{ ISLES[raid.isle]!.name }}.</b> A bluff? {{ draws(raid) }}</p>
        <div class="row">
          <Button @click="emit('reply', raid.id, 'call')">Fight<small>for {{ raid.bet * 2 * twice }}</small></Button>
          <Button variant="line" @click="emit('reply', raid.id, 'back')">Turn back<small>pay {{ raid.bet * twice }}</small></Button>
        </div>
      </template>
      <template v-else-if="sea.phase === 'answer' || sea.phase === 'call'">
        <p><b>{{ sea.phase === 'answer' ? 'The fleets have sailed.' : 'Someone doubled a bet.' }}</b> {{ waitingFor.length ? `Waiting for ${waitingFor.join(', ')}.` : 'The last card is coming.' }}</p>
      </template>
      <template v-else-if="sea.phase === 'toll'">
        <p><b>The bell rings.</b> Your islands pay you {{ coins(me.pay) }}. You now have {{ me.coins }}.</p>
      </template>
      <slot />
      <p v-if="planning && sea.toast && (left || me.ready)" class="toast"><Icon name="mdi:glass-flute" /> {{ hour }}. <b>{{ TOASTS[sea.toast][0] }}:</b> {{ TOASTS[sea.toast][1] }} The mermaids hold <SeaCard v-for="card in sea.mermaids" :key="card" :card="card" class="tiny" /></p>
    </div>
  </div>
</template>

<style scoped>
.helm {
  display: grid;
  grid-template: auto auto minmax(0, 1fr) auto / minmax(0, 1fr);
  height: 100%;
}
.top {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 6px 12px;
  font-size: 18px;
  line-height: 1.2;
}
.top p {
  display: flex;
  align-items: center;
  gap: 5px;
}
.crew {
  min-width: 0;
  margin-right: auto;
  padding: 4px 10px;
  color: var(--on);
  border-radius: 4px;
}
.crew b {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.crew .iconify {
  flex: none;
}
.purse .iconify {
  color: var(--color-sulphur);
}
.pearl {
  width: 16px;
  height: 16px;
  background: var(--color-paper);
  border: 3px solid #ff9ccb;
  border-radius: 50%;
}
.clock {
  min-width: 56px;
  justify-content: flex-end;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.soon {
  color: var(--color-sulphur);
}
.table {
  --card: min(48px, 11.5vw);
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  padding: 2px 12px 8px;
}
.what {
  color: var(--color-stage-dim);
  font: 600 16px/1.3 var(--font-label);
}
.cards {
  display: flex;
  gap: 4px;
}
.swap {
  outline: 3px dashed var(--color-sulphur);
  outline-offset: 1px;
  border-radius: 4px;
}
.strength {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 14px;
  width: 100%;
  line-height: 1.25;
}
.small {
  min-height: 36px;
  color: var(--color-sulphur);
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 4px;
}
.orders {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 212px;
  padding: 12px 12px max(12px, env(safe-area-inset-bottom));
  border-top: 1px solid var(--color-stage-line);
  line-height: 1.3;
}
.row {
  display: flex;
  gap: 8px;
}
.row .btn {
  flex: 1 1 0;
}
.row :deep(.text) {
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
}
.three :deep(.text) {
  padding-inline: 10px;
}
small {
  font: 500 16px/1.15 var(--font-label);
}
.amount {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-weight: 700;
}
.amount input {
  flex: 1;
  height: 44px;
  accent-color: var(--color-sulphur);
}
.amount b {
  min-width: 1.5em;
  font: 400 24px/1 var(--font-display);
}
.chip {
  min-width: 48px;
  height: 44px;
  padding-inline: 12px;
  font-weight: 700;
  border: 2px solid var(--color-stage-text);
  border-radius: 4px;
}
.chip.on {
  background: var(--color-sulphur);
  border-color: var(--color-sulphur);
  color: var(--color-ink);
}
.toast {
  font-size: 16px;
  color: var(--color-stage-dim);
}
.toast b {
  color: var(--color-stage-text);
}
.tiny {
  --card: 25px;
  vertical-align: middle;
  margin-left: 3px;
  border-width: 1px;
}
@media (min-width: 760px) and (orientation: landscape), (max-height: 520px) and (orientation: landscape) {
  .helm {
    grid-template: auto auto minmax(0, 1fr) / minmax(0, 1fr) minmax(300px, 380px);
  }
  .chart {
    grid-area: 1 / 1 / 4 / 2;
  }
  .top,
  .table,
  .orders {
    grid-column: 2;
  }
  .orders {
    min-height: 0;
    overflow-y: auto;
  }
  .table {
    --card: min(48px, 5vw);
  }
}
@media (max-height: 740px) {
  .what {
    display: none;
  }
  .table {
    padding-top: 4px;
  }
  .orders {
    gap: 8px;
    min-height: 168px;
    padding-top: 8px;
  }
}
@media (max-height: 520px) {
  .table {
    --card: 34px;
  }
}
</style>
