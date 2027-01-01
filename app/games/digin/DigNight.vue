<script setup lang="ts">
import DigPic from './DigPic.vue'
import { CARDS, DEAD } from './rules'

export interface Guest { k: number; n: number; fresh: boolean }
/** By day: who comes tonight, from how many graves, and the bell that lets them in. */
const props = defineProps<{ night: number; guests: Guest[]; boss: number; offer: number[]; mine: number; ready: number; people: number; clock: number; closing: boolean; graves: number; all: number; keys: boolean }>()
const emit = defineEmits<{ ring: [n: number]; close: [] }>()
const pick = ref(-1)
const shown = computed(() => pick.value >= 0 ? pick.value : props.boss >= 0 ? props.boss : props.guests.find(({ fresh }) => fresh)?.k ?? -1)
watch(() => props.night, () => void (pick.value = -1))
</script>

<template>
  <section class="tonight panel" aria-label="Tonight">
    <header>
      <h2>Night {{ night }}</h2>
      <p>{{ graves }} of {{ all }} graves open</p>
      <button class="push" aria-label="Close" @click="emit('close')">✕</button>
    </header>
    <ul>
      <li v-if="boss >= 0"><button class="push red" :class="{ on: shown === boss }" :aria-label="DEAD[boss]!.name" @click="pick = boss"><DigPic :of="`zed:${DEAD[boss]!.id}`" :size="2" :max="48" /></button></li>
      <li v-for="{ k, n, fresh } in guests" :key="k"><button class="push" :class="{ on: shown === k }" :aria-label="`${n} × ${DEAD[k]!.name}${fresh ? ', new' : ''}`" @click="pick = k"><DigPic :of="`zed:${DEAD[k]!.id}`" :size="2" :max="48" /><b>{{ n }}</b><i v-if="fresh">New</i></button></li>
    </ul>
    <p v-if="shown >= 0" class="who"><b>{{ DEAD[shown]!.name }}.</b> {{ DEAD[shown]!.what }} <em>{{ DEAD[shown]!.answer }}</em></p>
    <p v-else class="who">Nobody new tonight. Tap one to read about them.</p>

    <template v-if="offer.length">
      <h3>What kind of night?</h3>
      <div class="two">
        <button v-for="(card, n) in offer" :key="card" class="push" :class="{ gold: mine === n }" :aria-pressed="mine === n" @click="emit('ring', mine === n ? -1 : n)">
          <b>{{ CARDS[card]!.name }}</b><span>{{ CARDS[card]!.what }}</span><em>{{ CARDS[card]!.gain }}</em>
        </button>
      </div>
    </template>
    <button v-else class="push bell" :class="{ gold: mine < 0 }" @click="emit('ring', mine < 0 ? 0 : -1)"><DigPic of="built:bell" :size="1" /><span><b>{{ mine < 0 ? 'Ring the bell' : 'Not yet' }}</b>{{ mine < 0 ? keys ? 'Let the night begin (R)' : 'Let the night begin' : 'You are ready. Press to wait.' }}</span></button>
    <p class="wait" role="status">{{ people > 1 ? `${ready} of ${people} ready. ` : '' }}{{ closing ? `Dark in ${clock} seconds.` : people > 1 ? '' : offer.length ? 'Pick one to begin. The day takes as long as you like.' : 'The day takes as long as you like.' }}</p>
  </section>
</template>

<style scoped>
.tonight {
  padding: 0 4px 4px;
}
header {
  display: flex;
  align-items: baseline;
  gap: 12px;
}
h2 {
  color: var(--px-gold);
  font: 400 34px/1 var(--font-label);
}
header p {
  flex: 1;
  color: var(--px-dim);
}
header .push {
  width: 44px;
  height: 44px;
  text-align: center;
}
ul {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}
li .push {
  display: grid;
  place-items: end center;
  width: 54px;
  height: 58px;
  padding: 0;
  border-image-source: var(--card);
}
li .red {
  border-image-source: var(--red);
}
li .on {
  border-image-source: var(--gold);
}
li b {
  position: absolute;
  right: -2px;
  bottom: -4px;
  min-width: 20px;
  background: var(--px-ink);
  color: var(--px-paper);
  font: 400 20px/20px var(--font-label);
  text-align: center;
  text-shadow: none;
}
li i {
  position: absolute;
  top: -6px;
  left: -2px;
  padding-inline: 3px;
  background: #a6ee86;
  color: var(--px-ink);
  font: 400 18px/1 var(--font-label);
  text-shadow: none;
}
.who {
  min-height: 4.6em;
  margin-top: 8px;
  color: var(--px-dim);
}
.who b {
  color: var(--px-paper);
}
em {
  color: #a6ee86;
  font-style: normal;
}
h3 {
  margin-top: 6px;
  font: 400 26px/1.1 var(--font-label);
}
.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
  margin-top: 4px;
}
.two .push {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 5px 7px 7px;
  border-image-source: var(--card);
}
.two .gold {
  border-image-source: var(--gold);
}
.two .gold em {
  color: #1f5a2c;
}
.two b,
.bell b {
  display: block;
  font: 400 25px/1.1 var(--font-label);
}
.bell {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  margin-top: 8px;
  padding: 5px 10px;
}
.wait {
  margin-top: 6px;
  color: var(--px-dim);
}
@media (max-width: 760px), (max-height: 560px) {
  .who {
    min-height: 0;
  }
}
</style>
