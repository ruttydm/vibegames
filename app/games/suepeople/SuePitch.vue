<script setup lang="ts">
/** The big customer: three secret wishes, three rounds, and both companies name their offer at the same moment. */
import { ICON } from './icons'
import { FEATURE, FEATURES, money, PITCH, PRICES, quarterOf, WORTH, type Feature } from './rules'
import type { SueView, Who } from './engine'
import { CUSTOMERS, HINTS } from './words'
import { DEEP_TEAM } from './view/inks'

const props = defineProps<{ view: SueView; who?: Who; seconds?: number }>()
const emit = defineEmits<{ offer: [features: Feature[], price: number]; click: [] }>()
const pitch = computed(() => props.view.pitch!)
const customer = computed(() => CUSTOMERS[pitch.value.customer]!)
const worth = computed(() => WORTH[quarterOf(props.view.month) - 1]!)
const chosen = ref<Feature[]>([])
const price = ref(1)
const has = (feature: Feature) => props.who !== undefined && !!props.view.sides[props.who]!.features[feature]
const sent = computed(() => props.who !== undefined && pitch.value.sent[props.who])
/** What can't be one of the three any more, by what was on the table */
const sure = computed(() => {
  const open: Feature[][] = [], { rounds, hint } = pitch.value
  for (const a of FEATURES) for (const b of FEATURES) for (const c of FEATURES) if (a < b && b < c) open.push([a, b, c])
  const left = open.filter(three => three.includes(hint) && rounds.flat().every(({ features, right }) => features.filter(feature => three.includes(feature)).length === right))
  return { left: left.length, out: FEATURES.filter(feature => !left.some(three => three.includes(feature))), in: FEATURES.filter(feature => left.every(three => three.includes(feature))) }
})
watch(() => pitch.value.round, () => (chosen.value = [pitch.value.hint]), { immediate: true })
function toggle(feature: Feature) {
  emit('click')
  if (chosen.value.includes(feature)) chosen.value = chosen.value.filter(one => one !== feature)
  else chosen.value = [...chosen.value.slice(-2), feature]
}
const missing = computed(() => chosen.value.filter(feature => !has(feature)))
const winner = computed(() => pitch.value.winner === undefined ? undefined : props.view.sides[pitch.value.winner]!)
const last = computed(() => pitch.value.rounds.at(-1))
</script>

<template>
  <div class="paper" :class="pitch.step">
    <header>
      <div>
        <h2>{{ customer.name }}</h2>
        <p>{{ customer.who }} Pays up to {{ money(PITCH.pays[2] * worth) }} a month for {{ PITCH.months }} months.</p>
      </div>
      <p v-if="pitch.step === 'offer'" class="clock"><b>{{ seconds }}</b> Round {{ pitch.round }} of {{ PITCH.rounds }}</p>
    </header>
    <div v-if="pitch.step === 'meet'" class="meet">
      <p class="hint">{{ HINTS[pitch.hint] }}</p>
      <p>They want three things, and let one slip: <b>{{ FEATURE[pitch.hint].name }}</b>. Guess the other two before your rival does. After every round you both see how many were right, also theirs.</p>
    </div>
    <template v-else>
      <ol v-if="pitch.rounds.length" class="rounds">
        <li v-for="(round, i) in pitch.rounds" :key="i">
          <div v-for="side in [0, 1]" :key="side" class="offered" :style="{ '--team': DEEP_TEAM[side] }">
            <b>{{ side === who ? 'You' : view.sides[side]!.company }}</b>
            <span class="picks"><i v-for="feature in round[side]!.features" :key="feature" :style="{ background: FEATURE[feature].ink, color: feature === 'ai' ? '#151a2e' : '#fff' }" :title="FEATURE[feature].name"><Icon :name="ICON[feature]" /></i></span>
            <span class="price">{{ PRICES[round[side]!.price]!.name }}</span>
            <strong>{{ round[side]!.right }} right</strong>
          </div>
        </li>
      </ol>
      <form v-if="pitch.step === 'offer' && who !== undefined" class="offer" @submit.prevent="emit('offer', chosen, price)">
        <div class="wishes" role="group" aria-label="Pick three things">
          <button v-for="feature in FEATURES" :key="feature" type="button" :aria-pressed="chosen.includes(feature)" :disabled="sent" :class="{ out: sure.out.includes(feature) }" :style="{ '--ink': FEATURE[feature].ink, '--word': feature === 'ai' ? '#151a2e' : '#fff' }" @click="toggle(feature)">
            <Icon :name="ICON[feature]" /><b>{{ FEATURE[feature].name }}</b>
            <span>{{ sure.in.includes(feature) ? 'They want it' : sure.out.includes(feature) ? 'Not this' : has(feature) ? 'You have it' : 'A promise' }}</span>
          </button>
        </div>
        <div class="send">
          <div class="choice" role="group" aria-label="Your price">
            <button v-for="(one, i) in PRICES" :key="one.name" type="button" :aria-pressed="price === i" :disabled="sent" @click="price = i">{{ one.name }}<small>{{ money(PITCH.pays[i]! * worth) }}</small></button>
          </div>
          <Button type="submit" size="lg" icon="mdi:handshake" :disabled="sent || chosen.length !== 3">{{ sent ? 'Waiting for the other side' : 'Make the offer' }}</Button>
        </div>
        <p class="small">{{ missing.length ? `You don’t have ${missing.map(feature => FEATURE[feature].name).join(' and ')} yet. Win with that, and you have ${missing.length > 1 ? `${missing.length} months` : 'one month'} to build it.` : chosen.length === 3 ? 'You can deliver all of this today.' : 'Pick three things.' }} With the same number right, the cheapest offer wins.</p>
      </form>
      <p v-else-if="pitch.step === 'offer'" class="wait">Both companies are writing their offer.</p>
      <p v-else-if="pitch.step === 'show' && winner" class="wait">They wanted {{ pitch.answer!.map(feature => FEATURE[feature].name).join(', ') }}.</p>
      <p v-else-if="pitch.step === 'show'" class="wait">{{ sure.left === 1 ? 'Now there is only one answer left.' : `Still ${sure.left} ways it could be.` }}</p>
      <div v-else-if="winner && last" class="wait">
        <h3>{{ pitch.winner === who ? 'You sign' : `${winner.company} signs` }} {{ customer.name }}</h3>
        <p v-if="winner.contracts.at(-1)?.promised.length">{{ pitch.winner === who ? 'You still have to build' : 'Still to build' }}: {{ winner.contracts.at(-1)!.promised.map(feature => FEATURE[feature].name).join(' and ') }}. Until then the contract adds nothing to what the company is worth.</p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.paper {
  display: grid;
  gap: 12px;
  width: min(100%, 920px);
  max-height: 100%;
  overflow-y: auto;
  padding: 16px clamp(14px, 2cqw, 24px);
  color: var(--color-ink);
  background: var(--color-paper);
  border-radius: 4px;
  --on: var(--color-ink);
  --off: var(--color-paper);
}
header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
}
h2 {
  font-size: clamp(22px, 2.4cqw, 32px);
}
h3 {
  font-size: clamp(22px, 2.2cqw, 30px);
}
.clock {
  flex: none;
  text-align: right;
  font: 700 16px/1.2 var(--font-label);
}
.clock b {
  display: block;
  font: 400 32px/1 var(--font-display);
}
.meet {
  display: grid;
  gap: 8px;
}
.hint {
  font: 400 clamp(20px, 2.3cqw, 30px)/1.25 var(--font-display);
}
.rounds {
  display: grid;
  gap: 6px;
}
.rounds li {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
  gap: 6px;
}
.offered {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 12px;
  color: #fff;
  background: var(--team);
  border-radius: 4px;
}
.offered > b {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.offered strong {
  font: 400 18px/1 var(--font-display);
  white-space: nowrap;
}
.picks {
  display: flex;
  gap: 4px;
}
.picks i {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 2px solid #fff;
  border-radius: 4px;
}
.picks .iconify {
  width: 20px;
  height: 20px;
}
.price {
  font: 700 16px/1 var(--font-label);
}
.offer {
  display: grid;
  gap: 10px;
}
.wishes {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
}
.wishes button {
  display: grid;
  justify-items: center;
  gap: 2px;
  padding: 10px 4px;
  border: 3px solid var(--ink);
  border-radius: 4px;
}
.wishes .iconify {
  width: 26px;
  height: 26px;
}
.wishes b {
  font: 400 18px/1.2 var(--font-display);
}
.wishes span {
  font: 600 15px/1.1 var(--font-label);
}
.wishes [aria-pressed='true'] {
  color: var(--word);
  background: var(--ink);
}
.wishes .out:not([aria-pressed='true']) {
  opacity: 0.4;
  text-decoration: line-through;
}
.send {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.choice {
  display: flex;
  gap: 6px;
}
.choice button {
  display: grid;
  min-width: 92px;
  padding: 6px 12px;
  font-weight: 700;
  line-height: 1.15;
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.choice small {
  font: 600 15px/1.1 var(--font-label);
}
.choice [aria-pressed='true'] {
  background: var(--color-sulphur);
}
.small {
  font-size: 16px;
  line-height: 1.35;
}
.wait {
  font-size: 18px;
}
@container (max-width: 700px) {
  .wishes {
    grid-template-columns: repeat(3, 1fr);
  }
  .send > * {
    flex: 1 1 100%;
  }
  .choice button {
    flex: 1;
  }
  .choice button {
    min-width: 0;
  }
}
</style>
