<script setup lang="ts">
import type { Prompt, Words } from './announcer'
import { PART_WORDS } from './script'
import { BROTHERS, INKS } from './room'
import { DOWN, JUMP, LEFT, RIGHT, THROW, UP, USE } from './plan'

/** Your laptop: what to do, what your hands can do here, and the edge that calls you to look up. */
const props = defineProps<{ words: Words; me: number; prompt?: Prompt; at: readonly [number, number]; lost: boolean; /** Where the shared picture is */ above: 'tv' | 'corner' | 'full'; still: boolean; touch: boolean }>()
const emit = defineEmits<{ hold: [bit: number, on: boolean]; point: [index: number]; swap: [] }>()
const mine = computed(() => props.words.bench?.chooser === props.me)
const PADS = [
  { bit: LEFT, icon: 'mdi:arrow-left-bold', name: 'Left' }, { bit: RIGHT, icon: 'mdi:arrow-right-bold', name: 'Right' },
  { bit: UP, icon: 'mdi:arrow-up-bold', name: 'Up' }, { bit: DOWN, icon: 'mdi:arrow-down-bold', name: 'Down' }
]
const ACTS = [{ bit: THROW, name: 'Throw' }, { bit: JUMP, name: 'Jump' }, { bit: USE, name: 'Use' }]
/** On a touch screen the keys are buttons with a name. */
const plain = (text: string) => props.touch ? text.replace('W and S', 'the arrows').replace(/\bE\b/, 'Use').replace(/\bSpace\b/, 'Jump') : text
function press(event: PointerEvent, bit: number) {
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  emit('hold', bit, true)
}
</script>

<template>
  <div class="hands" :class="{ blue: me, touch }">
    <div v-if="words.look" class="edge" :class="{ still, corner: above === 'corner' }"><p v-if="above === 'tv'"><Icon name="mdi:arrow-up-thick" /> Look up</p></div>
    <p v-if="words.aim && above !== 'full' && !words.bench" class="aim">{{ plain(words.aim.laptop) }}</p>
    <p v-if="words.note && above !== 'full'" class="note" role="status">{{ plain(words.note) }}</p>

    <div v-if="prompt && above !== 'full'" class="badge" :class="{ lost: lost && !still }" :style="{ left: at[0] * 100 + '%', top: at[1] * 100 + '%' }">
      <p v-if="prompt.second"><kbd>{{ touch ? 'Up Down' : prompt.second.key }}</kbd> {{ prompt.second.text }}</p>
      <p>
        <kbd :class="{ long: prompt.hold }"><i v-if="prompt.hold" :style="{ width: Math.min(1, prompt.k) * 100 + '%' }" /><span>{{ touch ? { E: 'Use', F: 'Throw', Space: 'Jump', 'W S': 'Up', WASD: 'Arrows' }[prompt.key] : prompt.key }}</span></kbd>
        {{ prompt.hold ? 'Hold: ' : '' }}{{ prompt.hold ? prompt.text.charAt(0).toLowerCase() + prompt.text.slice(1) : prompt.text }}
      </p>
    </div>

    <template v-if="words.skips">
      <div v-if="above === 'tv'" class="up"><p><Icon name="mdi:television-play" /> Look at the TV</p></div>
      <button class="skip" type="button" @click="emit('swap')">{{ words.skips[me] ? 'Waiting for your brother' : touch ? 'Skip' : 'Space to skip' }}</button>
    </template>
    <p v-if="words.caption && above === 'corner'" class="caption"><b :style="{ color: words.caption.ink }">{{ words.caption.name }}</b> {{ words.caption.text }}</p>

    <section v-if="words.bench" class="bench" :class="{ low: above === 'full' }" aria-label="Pick a part">
      <h2>{{ words.bench.taken ? `${BROTHERS[words.bench.chooser]} takes the ${PART_WORDS[words.bench.taken].name.toLowerCase()}` : mine ? 'Pick a part for your machine' : `${BROTHERS[words.bench.chooser]} picks first` }}</h2>
      <ul v-if="!words.bench.taken">
        <li v-for="(part, i) in words.bench.parts" :key="part">
          <button type="button" :disabled="!mine" :class="{ on: i === words.bench.point }" @click="emit('point', i)">
            <Icon :name="PART_WORDS[part].icon" />
            <b>{{ PART_WORDS[part].name }}</b>
            <span>{{ PART_WORDS[part].does }}</span>
          </button>
        </li>
      </ul>
      <p v-if="mine && !words.bench.taken && !touch"><kbd>A</kbd> <kbd>D</kbd> choose <kbd>E</kbd> bolt it on</p>
    </section>

    <div v-if="touch && !words.bench && !words.skips" class="pads">
      <div class="cross">
        <button v-for="{ bit, icon, name } in PADS" :key="bit" type="button" :aria-label="name" :class="name.toLowerCase()" @pointerdown.prevent="press($event, bit)" @pointerup="emit('hold', bit, false)" @pointercancel="emit('hold', bit, false)" @contextmenu.prevent><Icon :name="icon" /></button>
      </div>
      <div class="acts">
        <button v-for="{ bit, name } in ACTS" :key="bit" type="button" :class="name.toLowerCase()" @pointerdown.prevent="press($event, bit)" @pointerup="emit('hold', bit, false)" @pointercancel="emit('hold', bit, false)" @contextmenu.prevent>{{ name }}</button>
      </div>
    </div>
    <span class="who" :style="{ background: INKS[me] }">{{ BROTHERS[me] }}</span>
  </div>
</template>

<style scoped>
.hands {
  position: absolute;
  inset: 0;
  z-index: 2;
  overflow: hidden;
  pointer-events: none;
  color: #fff3da;
  user-select: none;
}
button {
  pointer-events: auto;
}
.edge {
  position: absolute;
  inset: 0 0 auto;
  display: grid;
  justify-items: center;
  height: clamp(16px, 2.6vh, 34px);
  background: var(--color-sulphur);
  animation: call 0.7s infinite alternate;
}
.edge p {
  display: flex;
  align-items: center;
  gap: 6px;
  height: clamp(44px, 7.5vh, 96px);
  padding: 0 0.8em;
  background: var(--color-sulphur);
  color: var(--color-ink);
  border-radius: 0 0 4px 4px;
  font: 400 clamp(22px, 4.2vh, 54px) / 1 var(--font-display);
}
.edge.corner {
  display: none;
}
.still {
  animation: none;
}
@keyframes call {
  to {
    background: #ff8a1f;
  }
}
.aim {
  position: absolute;
  bottom: 14px;
  left: 50%;
  translate: -50%;
  max-width: calc(100% - 220px);
  padding: 8px 18px;
  background: #17110ce8;
  border-radius: 4px;
  font-size: clamp(18px, 2.4vh, 26px);
  font-weight: 700;
  line-height: 1.25;
  text-align: center;
  text-wrap: balance;
}
.touch .aim {
  top: 58px;
  bottom: auto;
  max-width: 60%;
}
.note {
  position: absolute;
  bottom: 74px;
  left: 50%;
  translate: -50%;
  max-width: calc(100% - 40px);
  padding: 6px 14px;
  background: var(--color-sulphur);
  color: var(--color-ink);
  border-radius: 4px;
  font-size: clamp(17px, 2.1vh, 22px);
  font-weight: 700;
  text-align: center;
}
.touch .note {
  top: 104px;
  bottom: auto;
}
/* A phone on its side: the words go between the thumbs. */
@media (max-height: 500px) {
  .touch .aim {
    top: auto;
    bottom: 10px;
    left: 42%;
    max-width: 48%;
    padding: 4px 12px;
    font-size: 16px;
  }
  .touch .note {
    top: 10px;
    left: 62%;
  }
  .touch .caption {
    display: none;
  }
}
.badge {
  position: absolute;
  translate: -50% -100%;
  display: grid;
  gap: 4px;
  justify-items: center;
}
.badge p {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 12px 4px 4px;
  background: #17110ce8;
  border-radius: 4px;
  font-size: clamp(16px, 2vh, 21px);
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
}
.lost {
  animation: hop 0.45s infinite alternate cubic-bezier(0.3, 0, 0.3, 1);
}
@keyframes hop {
  to {
    margin-top: -14px;
  }
}
kbd {
  position: relative;
  display: inline-grid;
  place-items: center;
  min-width: 32px;
  height: 32px;
  padding-inline: 8px;
  overflow: hidden;
  background: #fff3da;
  color: #17110c;
  border-radius: 4px;
  font: 400 18px/1 var(--font-display);
}
kbd.long {
  min-width: 52px;
}
kbd i {
  position: absolute;
  inset: 0 auto 0 0;
  background: var(--color-sulphur);
}
kbd span {
  position: relative;
}
.up {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: #10131fb8;
}
.up p {
  display: flex;
  align-items: center;
  gap: 14px;
  font: 400 clamp(28px, 5vh, 56px)/1.1 var(--font-display);
}
.skip {
  position: absolute;
  right: 14px;
  bottom: 14px;
  min-height: 44px;
  padding: 8px 16px;
  background: #17110ce8;
  border-radius: 4px;
  font-size: 18px;
  font-weight: 700;
}
.caption {
  position: absolute;
  top: calc(var(--corner-high, 200px) + 24px);
  left: 14px;
  max-width: var(--corner-wide, 340px);
  padding: 6px 12px;
  background: #17110ce0;
  border-radius: 4px;
  font-size: 18px;
  line-height: 1.25;
}
.blue .caption {
  right: 14px;
  left: auto;
}
.caption b {
  font-weight: 800;
}
.bench {
  position: absolute;
  inset: 0;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 18px;
  padding: 20px;
  background: #10131fb8;
  text-align: center;
}
.bench.low {
  align-content: end;
  background: none;
  gap: 10px;
}
.bench h2 {
  padding: 4px 14px;
  background: #17110ce8;
  border-radius: 4px;
  font-size: clamp(22px, 3.4vh, 38px);
}
.bench ul {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
}
.bench li button {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 2px 12px;
  width: min(330px, 84vw);
  height: 100%;
  padding: 12px 16px;
  background: #17110cf0;
  border: 3px solid #5b4c40;
  border-radius: 4px;
  text-align: left;
}
.bench li button .iconify {
  font-size: 34px;
  color: var(--color-sulphur);
}
.bench li b {
  font: 400 21px/1.1 var(--font-display);
}
.bench li span:last-child {
  grid-column: 1 / -1;
  font-size: 17px;
  line-height: 1.3;
}
.bench .on {
  border-color: var(--color-sulphur);
}
.bench > p {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: #17110ce8;
  border-radius: 4px;
  font-size: 18px;
}
.who {
  position: absolute;
  bottom: 14px;
  left: 14px;
  padding: 6px 12px;
  border-radius: 4px;
  color: #fff;
  font: 400 18px/1.1 var(--font-display);
}
.blue .who {
  right: 14px;
  left: auto;
}
.blue .skip {
  right: auto;
  left: 14px;
}
.touch .who {
  display: none;
}
.pads {
  position: absolute;
  inset: auto 0 max(10px, env(safe-area-inset-bottom));
  display: flex;
  align-items: end;
  justify-content: space-between;
  padding-inline: max(10px, env(safe-area-inset-left)) max(10px, env(safe-area-inset-right));
}
.pads button {
  display: grid;
  place-items: center;
  width: 62px;
  height: 56px;
  background: #17110cc8;
  border: 2px solid #fff3da66;
  border-radius: 4px;
  font: 400 17px/1 var(--font-display);
  touch-action: none;
}
.pads button:active {
  background: var(--color-sulphur);
  color: var(--color-ink);
}
.pads .iconify {
  font-size: 30px;
}
.cross {
  display: grid;
  grid-template: 'u u' auto 'l r' auto 'd d' auto / 1fr 1fr;
  justify-items: center;
  gap: 4px;
}
.cross .up {
  position: static;
  grid-area: u;
}
.cross .down {
  grid-area: d;
}
.cross .left {
  grid-area: l;
}
.cross .right {
  grid-area: r;
}
.acts {
  display: flex;
  align-items: end;
  gap: 8px;
}
.pads .acts button {
  width: 76px;
  height: 64px;
}
</style>
