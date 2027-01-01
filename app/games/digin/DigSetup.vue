<script setup lang="ts">
import type { RoomState } from '../battle'
import DigPic from './DigPic.vue'
import { COAT } from './figures'
import { open as notebook, person, place, towards, type Kept } from './notebook'
import type { Setup } from './room'
import { CREW, LEVELS, MAPS, SEATS } from './rules'

/** Before the first night: who you are, where you dig, and with whom. */
const props = defineProps<{ room: RoomState<Setup> | null; open: boolean; hosting: boolean; away: boolean; left: number; setup: Setup; who: number; kept?: Kept; opening: boolean; roomy: boolean; problem: string }>()
const emit = defineEmits<{ set: [part: Partial<Setup>]; who: [who: number]; start: []; create: []; createTv: []; join: []; carry: []; book: [] }>()
const book = notebook()
const people = computed(() => props.room?.people.length ?? 1)
const total = computed(() => Math.min(SEATS, people.value + props.setup.bots))
const opens = computed(() => CREW.map((_, i) => person(book, i)))
/** In a room the host's notebook counts. Whoever joins sees what was picked. */
const places = computed(() => MAPS.map((map, i) => ({ ...map, i, free: place(book, i) || (!props.hosting && props.setup.map === i) })).filter(({ i }) => props.hosting || props.setup.map === i))
const peek = ref(-1)
const shown = computed(() => CREW[peek.value < 0 ? props.who : peek.value]!)
const shut = computed(() => peek.value >= 0 && !opens.value[peek.value])
const secret = (text: string) => text.startsWith('Secret')
function pick(i: number) {
  peek.value = i
  if (opens.value[i]) emit('who', i)
}
</script>

<template>
  <div class="setup trenches">
    <div class="den">
      <section class="plans panel" aria-label="Before the night">
        <h2 v-if="away">Getting you back into your night…</h2>
        <BattleLobby v-else-if="room" :room="room" slug="digin" title="Dig In" :left="left" :inks="room.people.map((_, i) => COAT[i % 4]![0])" :rule="`You are all on the same side. Close every grave to win. ${open ? 'The days are short here.' : 'There is no clock.'}`" />
        <template v-else>
          <h2>It gets dark early here</h2>
          <p class="tip">At night they come up, and your guns fire by themselves. By day you dig, build and mend, for as long as you like. Close every grave, and the field is yours.</p>
        </template>

        <template v-if="!away">
          <button v-if="kept && !room" class="push gold carry" @click="emit('carry')">
            <DigPic of="own:moon" :size="2" /><span><b>Carry on</b>Night {{ kept.night }}, {{ MAPS[kept.map]!.name }}</span>
          </button>
          <fieldset>
            <legend>Who are you?</legend>
            <div class="faces">
              <button v-for="({ id, name }, i) in CREW" :key="id" class="push" :class="{ gold: who === i }" :aria-pressed="who === i" :aria-label="opens[i] ? name : 'Not here yet'" @click="pick(i)" @pointerenter="peek = i" @pointerleave="peek = -1">
                <DigPic :of="`face:${i}.0`" :size="2" :class="{ shut: !opens[i] }" />
              </button>
            </div>
            <p class="about"><template v-if="shut"><b>{{ secret(shown.unlock) ? '???' : shown.name }}</b> {{ secret(shown.unlock) ? 'Nobody knows who this is.' : `${shown.unlock}. You are at ${Math.floor(towards(book, shown.id) * 100)}%.` }}</template><template v-else><b>{{ shown.name }}</b> {{ shown.what }}</template></p>
          </fieldset>
          <template v-if="!open">
            <fieldset :disabled="!hosting">
              <legend>{{ room ? 'Computer helpers' : 'Helpers' }}</legend>
              <div class="chips">
                <label v-for="n in SEATS" :key="n"><input type="radio" name="bots" :checked="setup.bots === n - 1" :disabled="people + n - 1 > SEATS" @change="emit('set', { bots: n - 1 })"><span>{{ n === 1 ? room ? 'None' : 'Just the dog' : n - 1 }}</span></label>
              </div>
            </fieldset>
            <fieldset :disabled="!hosting">
              <legend>How dark?</legend>
              <div class="chips">
                <label v-for="({ name }, i) in LEVELS" :key="name"><input type="radio" name="hard" :checked="setup.hard === i" @change="emit('set', { hard: i })"><span>{{ name }}</span></label>
              </div>
              <p class="tip">{{ LEVELS[setup.hard]!.about }}</p>
            </fieldset>
            <div class="main">
              <p v-if="room?.running" role="status">A night is on. Wait here, or ask them to start again.</p>
              <p v-else-if="room && !hosting" role="status">The host picks the place and starts.</p>
              <p v-else-if="room && total < 2" role="status">Wait for a friend, or add a helper.</p>
              <Button v-if="hosting" size="lg" icon="mdi:play" :disabled="(room && total < 2) || room?.running" @click="emit('start')">Dig in</Button>
              <div v-if="!room" class="go">
                <button class="push" :disabled="opening" @click="emit('create')">{{ opening ? 'Opening room…' : 'With friends' }}</button>
                <button class="push" :disabled="opening" @click="emit('join')">With strangers</button>
                <button v-if="roomy" class="push" :disabled="opening" @click="emit('createTv')">Laptop and TV</button>
              </div>
            </div>
          </template>
          <button v-if="!room" class="push book" @click="emit('book')"><DigPic of="own:book" :size="2" />Notebook</button>
        </template>
        <p v-if="problem" class="problem letter" role="alert">{{ problem }}</p>
      </section>

      <fieldset class="places" :disabled="!hosting">
        <legend>{{ hosting ? 'Where?' : 'The place' }}</legend>
        <label v-for="{ id, i, name, what, unlock, free } in places" :key="id" class="tile" :class="{ shut: !free }">
          <input type="radio" name="map" :checked="setup.map === i" :disabled="!free" @change="emit('set', { map: i })">
          <img :src="`/games/digin/${id}.png`" alt="" width="320" height="160" loading="lazy">
          <b>{{ free || !secret(unlock) ? name : '???' }}</b>
          <small v-if="free">{{ what }}<template v-if="book.best[id]"> Best: night {{ book.best[id] }}.</template></small>
          <small v-else><DigPic of="own:moon" :size="1" /> {{ unlock }}{{ secret(unlock) ? '' : `: ${Math.floor(towards(book, id) * 100)}%` }}</small>
        </label>
      </fieldset>
    </div>
  </div>
</template>

<style scoped>
.setup {
  position: relative;
  height: 100%;
  overflow-y: auto;
  background: var(--px-night) url('/games/digin/field.png') 50% 100% / cover fixed;
  background-blend-mode: soft-light;
  image-rendering: pixelated;
}
.den {
  display: grid;
  grid-template-columns: minmax(300px, 460px) 1fr;
  align-items: start;
  gap: 24px clamp(20px, 3vw, 44px);
  max-width: 1280px;
  margin-inline: auto;
  padding: clamp(12px, 2vw, 28px) max(12px, env(safe-area-inset-right)) 32px max(12px, env(safe-area-inset-left));
}
.plans {
  padding: 8px 12px 12px;
}
h2 {
  color: var(--px-gold);
  font-size: clamp(32px, 3.2vw, 44px);
  line-height: 1.05;
}
.tip {
  margin-top: 8px;
  color: var(--px-dim);
}
.plans fieldset {
  margin-top: 12px;
}
legend {
  margin-bottom: 8px;
  font: 400 26px/1.1 var(--font-label);
  text-shadow: 0 3px 0 var(--px-ink);
}
.carry {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  margin-top: 14px;
  padding: 6px 10px;
}
.carry b {
  display: block;
  font: 400 28px/1.1 var(--font-label);
}
.faces {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(58px, 1fr));
  gap: 5px;
}
.faces .push {
  display: grid;
  place-items: end center;
  height: 60px;
  padding: 0;
  border-image-source: var(--card);
}
.faces .gold {
  border-image-source: var(--gold);
}
.faces .shut {
  filter: brightness(0) opacity(0.5);
}
.places .shut > img {
  filter: grayscale(0.8) brightness(0.45);
}
.about {
  min-height: 3.4em;
  margin-top: 4px;
  color: var(--px-dim);
}
.about b {
  display: block;
  color: var(--px-paper);
  font: 400 25px/1.2 var(--font-label);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chips label {
  position: relative;
}
.chips input,
.places input {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
.chips span {
  display: grid;
  place-items: center;
  min-width: 48px;
  min-height: 46px;
  padding-inline: 10px;
  border: 6px solid transparent;
  border-image: var(--card) 20 fill / 6px;
}
.chips input:checked + span {
  border-image-source: var(--gold);
  color: var(--px-ink);
}
.chips input:disabled:not(:checked) + span {
  border-image-source: var(--grey);
  color: #a79dc4;
}
.chips input:focus-visible + span,
.places label:has(input:focus-visible) {
  outline: 3px solid var(--px-gold);
  outline-offset: 2px;
}
/* Always in sight, however long the rest is */
.main {
  position: sticky;
  bottom: 0;
  z-index: 2;
  display: grid;
  gap: 6px;
  margin-block: 12px 8px;
  padding-block: 8px;
  background: var(--px-panel);
}
.go {
  display: flex;
  gap: 6px;
}
.go .push {
  flex: 1;
  min-height: 48px;
  padding-inline: 4px;
  border-image-source: var(--card);
  text-align: center;
}
.book {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding-inline: 10px;
  border-image-source: var(--card);
}
.problem {
  margin-top: 12px;
  padding: 4px 10px;
}
.places {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  align-content: start;
  gap: 12px;
}
.places legend {
  grid-column: 1 / -1;
}
.places label {
  position: relative;
  padding-bottom: 8px;
}
.places label > img {
  display: block;
  width: 100%;
  height: auto;
}
.places label:not(.shut):hover {
  filter: brightness(1.12);
}
.places label:has(:checked) {
  border-image-source: var(--gold);
  color: var(--px-ink);
}
.places b,
.places small {
  display: block;
  padding-inline: 8px;
}
.places b {
  margin-top: 8px;
  font: 400 26px/1.1 var(--font-label);
}
.places small {
  color: var(--px-dim);
  font-size: 19px;
}
.places label:has(:checked) small {
  color: #4b3410;
}
.places small img {
  display: inline;
  vertical-align: -3px;
}
@media (max-width: 760px) {
  .den {
    grid-template-columns: 1fr;
  }
  .places {
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
}
/* Too low for a button that stays */
@media (max-height: 480px) {
  .main {
    position: static;
  }
}
@media (max-width: 440px) {
  .places small {
    font-size: 18px;
  }
}
</style>
