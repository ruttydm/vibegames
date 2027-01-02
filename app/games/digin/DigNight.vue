<script setup lang="ts">
import DigPic from './DigPic.vue'
import { CARDS, DEAD, LEAVES, STUFF } from './rules'

export interface Guest { k: number; n: number; fresh: boolean }
/** By day: who comes tonight, from how many graves, and the bell that lets them in. */
const props = defineProps<{ night: number; guests: Guest[]; boss: number; offer: number[]; mine: number; ready: number; people: number; clock: number; closing: boolean; graves: number; all: number; keys: boolean }>()
const emit = defineEmits<{ ring: [n: number]; close: [] }>()
const pick = ref(-1)
const shown = computed(() => pick.value >= 0 ? pick.value : props.boss >= 0 ? props.boss : props.guests.find(({ fresh }) => fresh)?.k ?? -1)
watch(() => props.night, () => void (pick.value = choice.value = -1))
/** The kind of night you would like. Nothing happens until you ring the bell. */
const choice = ref(-1)
const kind = computed(() => props.mine >= 0 ? props.mine : choice.value)
function choose(n: number) {
  choice.value = n
  // Whoever rang already changes their mind at once.
  if (props.mine >= 0) emit('ring', n)
}
/** What is mostly in their pockets, most of it first */
const carries = computed(() => (LEAVES[DEAD[shown.value]?.id ?? ''] ?? []).map((n, what) => ({ n, name: STUFF[what]! })).filter(({ n }, _, all) => n > 0 && n >= Math.max(...all.map(({ n }) => n)) * 0.4).sort((a, b) => b.n - a.n))
const el = useTemplateRef('el')
onMounted(() => el.value?.focus())
</script>

<template>
  <section ref="el" class="tonight panel" role="dialog" aria-label="Tonight" tabindex="-1">
    <header>
      <h2>Night {{ night }}</h2>
      <p>{{ graves }} of {{ all }} graves open</p>
      <button class="push" aria-label="Close" @click="emit('close')">✕</button>
    </header>
    <ul>
      <li v-if="boss >= 0"><button class="push red" :class="{ on: shown === boss }" :aria-label="DEAD[boss]!.name" @click="pick = boss"><DigPic :of="`zed:${DEAD[boss]!.id}`" :size="2" :max="48" /></button></li>
      <li v-for="{ k, n, fresh } in guests" :key="k"><button class="push" :class="{ on: shown === k }" :aria-label="`${n} × ${DEAD[k]!.name}${fresh ? ', new' : ''}`" @click="pick = k"><DigPic :of="`zed:${DEAD[k]!.id}`" :size="2" :max="48" /><b>{{ n }}</b><i v-if="fresh" /></button></li>
    </ul>
    <p v-if="shown >= 0" class="who"><b>{{ DEAD[shown]!.name }}{{ guests.some(guest => guest.k === shown && guest.fresh) ? ', new tonight' : '' }}.</b> {{ DEAD[shown]!.what }} <em>{{ DEAD[shown]!.answer }}</em><span v-if="carries.length" class="brings">Leaves <span v-for="{ name } in carries" :key="name" :title="name"><DigPic :of="`own:${name}`" :size="1" /><span class="sr-only">{{ name }}</span></span></span></p>
    <p v-else class="who">Nobody new tonight. Tap one to read about them.</p>

    <div class="how">
      <h3 v-if="offer.length">What kind of night?</h3>
      <div v-if="offer.length" class="two">
        <button v-for="(card, n) in offer" :key="card" class="push" :class="{ gold: kind === n }" :aria-pressed="kind === n" @click="choose(n)">
          <b>{{ CARDS[card]!.name }}</b><span>{{ CARDS[card]!.what }}</span><em>{{ CARDS[card]!.gain }}</em>
        </button>
      </div>
      <button class="push bell" :class="{ gold: mine < 0 && (!offer.length || choice >= 0) }" :disabled="mine < 0 && !!offer.length && choice < 0" @click="emit('ring', mine < 0 ? Math.max(0, choice) : -1)"><DigPic of="built:bell" :size="1" /><span><b>{{ mine < 0 ? 'Ring the bell' : 'Not yet' }}</b>{{ mine >= 0 ? 'You are ready. Press to wait.' : offer.length && choice < 0 ? 'First pick a kind of night' : keys && !offer.length ? 'Let the night begin (R)' : 'Let the night begin' }}</span></button>
    <p class="wait" role="status">{{ people > 1 ? `${ready} of ${people} ready. ` : '' }}{{ closing ? `Dark in ${clock} seconds.` : people > 1 ? '' : 'The day takes as long as you like.' }}</p>
    </div>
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
  top: -3px;
  right: -3px;
  width: 12px;
  height: 12px;
  background: #a6ee86;
  box-shadow: 0 0 0 3px var(--px-ink);
}
.who {
  min-height: 4.6em;
  margin-top: 8px;
  color: var(--px-dim);
}
.who b {
  color: var(--px-paper);
}
.brings {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: 6px;
  color: var(--px-gold);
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
.bell:disabled {
  border-image-source: var(--grey);
}
@media (max-width: 760px), (max-height: 560px) {
  .who {
    min-height: 0;
  }
}
/* Low and wide: who comes on the left, what you do about it on the right */
@media (max-height: 480px) {
  .tonight {
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: auto auto 1fr;
    gap: 0 12px;
  }
  header {
    grid-column: 1;
  }
  h2 {
    font-size: 26px;
  }
  .who {
    grid-column: 1;
    font-size: 18px;
    line-height: 1.1;
  }
  .how {
    grid-row: 1 / 4;
    grid-column: 2;
  }
  h3 {
    margin: 0;
    font-size: 22px;
  }
  .two span,
  .two em {
    font-size: 17px;
    line-height: 1.05;
  }
  .bell {
    margin-top: 5px;
    padding-block: 2px;
  }
  .wait {
    margin-top: 2px;
    font-size: 18px;
  }
}
</style>
