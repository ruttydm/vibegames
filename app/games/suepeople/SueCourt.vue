<script setup lang="ts">
/** The Court of Big Feelings. Everybody may sue for anything; whether there is something in the folder is another matter. */
import FloorPlan from './FloorPlan.vue'
import { PROOF } from './icons'
import { COURT, CRIMES, money, NAMES_OF_MONTHS, quarterOf, type Crime } from './rules'
import { other, type Mine, type SueView, type Who } from './engine'
import { CRIME, TAUNTS, VERDICTS } from './words'

const props = defineProps<{ view: SueView; mine?: Mine; who?: Who; seconds?: number; /** How far the clock of this step is, from 0 to 1 */ part: number }>()
const emit = defineEmits<{ sue: [crime: Crime | null]; fight: [yes: boolean]; buy: [yes: boolean]; sell: [yes: boolean] }>()
const court = computed(() => props.view.court!)
const quarter = computed(() => quarterOf(props.view.month))
const trial = computed(() => court.value.cases[court.value.at])
const accused = computed(() => trial.value && other(trial.value.by))
const name = (who: Who) => who === props.who ? 'You' : props.view.sides[who]!.company
const sent = computed(() => props.who !== undefined && court.value.sent[props.who])
const cost = (base: number) => money(base * quarter.value)
/** Proof first: that is what you came for. */
const choices = computed(() => CRIMES.filter(crime => crime !== 'promise' || props.mine?.evidence.some(one => one.crime === crime)).map(crime => ({ crime, proof: props.mine?.evidence.find(one => one.crime === crime) })).sort((a, b) => Number(!!b.proof) - Number(!!a.proof)))
const did = computed(() => props.mine?.deeds.filter(({ crime }) => crime === trial.value?.crime) ?? [])
const quip = computed(() => {
  const { outcome } = trial.value!, lines = VERDICTS[outcome === 'settled' ? 'settled' : outcome === 'real' ? 'real' : 'empty']
  return lines[(props.view.month + court.value.at) % lines.length]
})
const payer = computed(() => trial.value?.outcome === 'empty' ? trial.value.by : accused.value!)
</script>

<template>
  <div class="paper">
    <p v-if="seconds !== undefined && court.step !== 'verdict' && court.step !== 'calm'" class="clock">{{ seconds }}</p>
    <template v-if="court.step === 'file'">
      <h2>{{ who === undefined ? 'Does anybody sue?' : sent ? 'Your folder is on the table' : 'Who do you want to sue today?' }}</h2>
      <div v-if="who !== undefined && !sent" class="crimes">
        <button v-for="{ crime, proof } in choices" :key="crime" :class="{ proof }" @click="emit('sue', crime)">
          <Icon :name="PROOF[crime]" /><b>{{ CRIME[crime] }}</b>
          <span>{{ proof ? `You have proof from ${NAMES_OF_MONTHS[proof.month - 1]}` : 'Nothing in the folder. They don’t know that' }}</span>
        </button>
        <button class="no" @click="emit('sue', null)"><Icon name="mdi:hand-wave" /><b>Nothing today</b><span>Costs nothing, brings nothing</span></button>
      </div>
      <p>{{ who !== undefined && !sent ? `They settle for ${cost(COURT.settle)}, or fight. Then a full folder brings you ${cost(COURT.guilty)}, and an empty one costs you ${cost(COURT.empty)}.` : 'Both lawyers are writing something down.' }}</p>
    </template>
    <template v-else-if="court.step === 'calm'">
      <h2>“{{ VERDICTS.calm[view.month % 2] }}”</h2>
    </template>
    <template v-else-if="court.step === 'answer' && trial">
      <h2>{{ name(trial.by) }} {{ trial.by === who ? 'sue' : 'sues' }} for {{ CRIME[trial.crime].toLowerCase() }}</h2>
      <p class="say">“{{ TAUNTS[trial.crime] }}”</p>
      <template v-if="accused === who">
        <p>{{ did.length ? `What you remember: ${did.map(({ month, note }) => `${NAMES_OF_MONTHS[month - 1]}. ${note}.`).join(' ')}` : 'You did nothing of the kind. So what could be in that folder?' }}</p>
        <div class="row">
          <Button size="lg" icon="mdi:cash" @click="emit('fight', false)">Settle for {{ cost(COURT.settle) }}</Button>
          <Button size="lg" variant="line" icon="mdi:boxing-glove" @click="emit('fight', true)">Fight it</Button>
        </div>
        <p class="small">Fight and there is proof: you pay {{ cost(COURT.guilty) }}. Fight and the folder is empty: they pay you {{ cost(COURT.empty) }}.</p>
      </template>
      <p v-else>{{ trial.by === who ? 'Look serious. They are thinking about it.' : `${view.sides[accused!]!.company} is thinking about it.` }}</p>
    </template>
    <div v-else-if="court.step === 'verdict' && trial" class="verdict" :class="{ film: trial.tape }">
      <FloorPlan v-if="trial.tape" :floor="{ rooms: trial.tape.rooms.map(cells => ({ cells })), bugs: trial.tape.bugs }" :side="trial.by" :trail="trial.tape.trail" :prints="trial.tape.prints" :part="Math.min(1, part * 1.25)" />
      <div>
        <h2>“{{ quip }}”</h2>
        <p v-if="trial.tape">This is what the guards found out about {{ NAMES_OF_MONTHS[trial.month! - 1] }}.</p>
        <p class="paid">{{ name(payer) }} {{ payer === who ? 'pay' : 'pays' }} <b>{{ money(trial.paid ?? 0) }}</b></p>
        <p v-if="trial.outcome === 'settled'">{{ trial.by === who && mine?.lied ? 'There was nothing in the folder. Nobody will ever know.' : 'What was in the folder stays in the folder.' }}</p>
      </div>
    </div>
    <template v-else-if="court.step === 'offer' || court.step === 'reply'">
      <h2>{{ name(court.leader!) }} {{ court.leader === who ? 'are' : 'is' }} far ahead</h2>
      <template v-if="court.step === 'offer' && court.leader === who">
        <p>You could buy {{ view.sides[other(court.leader!)]!.company }} for {{ money(court.price ?? 0) }} and win now. They may refuse, and then they have one quarter to catch up.</p>
        <div class="row"><Button size="lg" icon="mdi:briefcase" @click="emit('buy', true)">Make the offer</Button><Button size="lg" variant="line" @click="emit('buy', false)">Play on</Button></div>
      </template>
      <template v-else-if="court.step === 'reply' && court.leader !== who && who !== undefined">
        <p>They offer {{ money(court.price ?? 0) }} for your company. Sell, and the game is over. Refuse, and you have one quarter to come back to less than two and a half times behind, or you lose.</p>
        <div class="row"><Button size="lg" icon="mdi:fire" @click="emit('sell', false)">Never</Button><Button size="lg" variant="line" @click="emit('sell', true)">Sell</Button></div>
      </template>
      <p v-else>Somebody is on the phone with a lot of money.</p>
    </template>
  </div>
</template>

<style scoped>
.paper {
  position: relative;
  display: grid;
  gap: 12px;
  width: min(100%, 900px);
  max-height: 100%;
  overflow-y: auto;
  padding: 18px clamp(16px, 2.2cqw, 28px);
  color: var(--color-ink);
  background: var(--color-paper);
  border-radius: 4px;
  --on: var(--color-ink);
  --off: var(--color-paper);
}
h2 {
  padding-right: 64px;
  font-size: clamp(22px, 2.5cqw, 34px);
}
.clock {
  position: absolute;
  top: 18px;
  right: clamp(16px, 2.2cqw, 28px);
  font: 400 32px/1 var(--font-display);
}
.crimes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 8px;
}
.crimes button {
  display: grid;
  grid-template: 'icon name' auto 'text text' 1fr / auto 1fr;
  align-items: center;
  gap: 4px 8px;
  padding: 12px;
  text-align: left;
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.crimes .iconify {
  grid-area: icon;
  width: 28px;
  height: 28px;
}
.crimes b {
  font: 400 17px/1.15 var(--font-display);
}
.crimes span:not(.iconify) {
  grid-area: text;
  font-size: 16px;
  line-height: 1.25;
}
.crimes .proof {
  background: var(--color-sulphur);
}
.crimes button:hover {
  background: #e9e2cd;
}
.crimes .proof:hover {
  background: #ffdd5c;
}
.say {
  font: 400 clamp(18px, 1.9cqw, 24px)/1.3 var(--font-display);
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.small {
  font-size: 16px;
  line-height: 1.35;
}
.verdict > div {
  display: grid;
  gap: 10px;
}
.film {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 24px;
}
.film h2 {
  padding: 0;
}
.paid {
  font-size: 20px;
}
.paid b {
  font: 400 1.4em/1 var(--font-display);
}
@container (max-width: 700px) {
  .film {
    grid-template-columns: 1fr;
  }
}
</style>
