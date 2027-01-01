<script setup lang="ts">
import type { Words } from './announcer'
import { PART_WORDS } from './script'
import { BROTHERS, INKS } from './room'

/** The words over the shared picture. Read from three metres away: every size follows the height of the screen. */
const props = defineProps<{ words: Words; big: boolean; spots: (readonly [number, number])[]; still: boolean }>()
/** At most two lines, broken near the middle */
const lines = computed(() => {
  const text = props.words.caption?.text ?? ''
  if (text.length < 44) return [text]
  const spaces = [...text.matchAll(/ /g)].map(m => m.index), cut = spaces.reduce((best, at) => Math.abs(at - text.length / 2) < Math.abs(best - text.length / 2) ? at : best, 0)
  return [text.slice(0, cut), text.slice(cut + 1)]
})
</script>

<template>
  <div class="world" :class="{ big, boss: words.pips }">
    <template v-if="big">
      <i v-if="words.skips" class="bar top" /><i v-if="words.skips" class="bar low" />
      <p v-if="words.aim && !words.title" class="aim">{{ words.aim.tv }}</p>
      <ol v-if="words.pips" class="pips" :aria-label="`${words.pips.now} of ${words.pips.of} drawers broken`">
        <li v-for="i in words.pips.of" :key="i" :class="{ gone: i <= words.pips.now }"><Icon :name="i <= words.pips.now ? 'mdi:close-thick' : 'mdi:file-cabinet'" /></li>
      </ol>
      <div v-if="words.title" class="title" :class="{ still }">
        <span>{{ words.title.act }}</span>
        <h2>{{ words.title.name }}</h2>
      </div>
      <p v-if="words.shout && !words.title" :key="words.shout.id" class="shout" :class="{ still }" :style="{ '--tone': words.shout.tone }">{{ words.shout.text }}</p>
      <p v-if="words.bench" class="part">
        <b :style="{ background: INKS[words.bench.chooser] }">{{ BROTHERS[words.bench.chooser] }} {{ words.bench.taken ? 'takes' : 'picks' }}</b>
        <span>{{ PART_WORDS[words.bench.taken ?? words.bench.parts[words.bench.point] ?? 'double'].name }}</span>
      </p>
    </template>
    <template v-if="words.names">
      <b v-for="(spot, i) in spots" :key="i" class="name" :style="{ left: spot[0] * 100 + '%', top: Math.max(.1, spot[1]) * 100 + '%', background: INKS[i] }">{{ BROTHERS[i] }}</b>
    </template>
    <div v-for="sign in words.signs" :key="sign.id" class="sign" :class="{ near: sign.near && !still }" :style="{ left: (spots[sign.team]?.[0] ?? .5) * 100 + '%', top: Math.max(.1, spots[sign.team]?.[1] ?? .2) * 100 + '%', '--tone': sign.tone }">
      <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="43" /><circle class="left" cx="50" cy="50" r="43" pathLength="100" :stroke-dasharray="`${sign.left * 100} 100`" /></svg>
      <Icon :name="sign.icon" />
    </div>
    <p v-if="words.caption && big && !words.bench && !words.shout" class="caption" :class="{ story: words.caption.story }">
      <b v-if="words.caption.name" :style="{ color: words.caption.ink }">{{ words.caption.name }}</b>
      <span v-for="line in lines" :key="line">{{ line }}</span>
    </p>
  </div>
</template>

<style scoped>
.world {
  position: absolute;
  inset: 0;
  container-type: size;
  overflow: hidden;
  pointer-events: none;
  color: #fff3da;
}
.bar {
  position: absolute;
  inset-inline: 0;
  height: 7cqh;
  background: #0d0a08;
}
.bar.top {
  top: 0;
}
.bar.low {
  bottom: 0;
  height: 16.4cqh;
}
.aim {
  position: absolute;
  top: 2.4cqh;
  left: 50%;
  translate: -50%;
  padding: 0.25em 0.8em;
  background: #17110ce0;
  border-radius: 4px;
  font: 700 5cqh/1.1 var(--font-label);
  white-space: nowrap;
}
.pips {
  position: absolute;
  top: 11.6cqh;
  left: 50%;
  translate: -50%;
  display: flex;
  gap: 1.2cqh;
  font-size: 5cqh;
  line-height: 1;
}
.pips li {
  display: grid;
  place-items: center;
  width: 7.4cqh;
  height: 7.4cqh;
  background: #17110ce0;
  border-radius: 4px;
  color: #c9d3dc;
}
.pips .gone {
  background: #ffc629;
  color: #17110c;
}
.boss .aim,
.boss .pips {
  left: 2.4cqh;
  translate: 0;
}
.title {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  text-align: center;
  background: #0d0a08a8;
  animation: fade 3.2s both;
}
.title span {
  font: 700 6cqh/1 var(--font-label);
  color: #ffc629;
}
.title h2 {
  font: 400 14cqh/1.1 var(--font-display);
  text-wrap: balance;
}
@keyframes fade {
  0%, 100% {
    opacity: 0;
  }
  10%, 85% {
    opacity: 1;
  }
}
.shout {
  position: absolute;
  bottom: 5cqh;
  left: 50%;
  translate: -50%;
  width: max-content;
  max-width: 94cqw;
  padding: 0.16em 0.5em;
  background: var(--tone);
  color: #17110c;
  border-radius: 4px;
  rotate: -1.2deg;
  font: 400 8cqh/1.08 var(--font-display);
  text-align: center;
  animation: slam 0.22s cubic-bezier(0.2, 1.4, 0.4, 1);
}
.still {
  animation: none;
}
@keyframes slam {
  from {
    scale: 1.5;
    opacity: 0;
  }
}
.part {
  position: absolute;
  bottom: 9cqh;
  left: 50%;
  translate: -50%;
  display: flex;
  align-items: center;
  gap: 0.5em;
  padding-right: 0.6em;
  background: #17110ce8;
  border-radius: 4px;
  font: 400 6.4cqh/1 var(--font-display);
  white-space: nowrap;
}
.part b {
  padding: 0.35em 0.5em;
  border-radius: 4px 0 0 4px;
  color: #fff;
  font-weight: 400;
}
.name {
  position: absolute;
  translate: -50% -60%;
  padding: 0.2em 0.5em;
  border-radius: 4px;
  color: #fff;
  font: 400 5cqh/1.1 var(--font-display);
}
.world:not(.big) .name {
  font-size: 10cqh;
}
.sign {
  position: absolute;
  translate: -50% -60%;
  display: grid;
  place-items: center;
  width: 14cqh;
  height: 14cqh;
  border-radius: 50%;
  background: #17110cf0;
  color: var(--tone);
  font-size: 7.4cqh;
}
.world:not(.big) .sign {
  width: 27cqh;
  height: 27cqh;
  font-size: 14cqh;
}
.sign svg {
  position: absolute;
  inset: 0;
  rotate: -90deg;
}
.sign circle {
  fill: none;
  stroke: #4a3d33;
  stroke-width: 9;
}
.sign .left {
  stroke: var(--tone);
}
.near {
  animation: near 0.5s infinite alternate;
}
@keyframes near {
  to {
    scale: 1.16;
  }
}
.caption {
  position: absolute;
  bottom: 9cqh;
  left: 50%;
  translate: -50%;
  display: grid;
  justify-items: center;
  width: max-content;
  max-width: 88cqw;
  padding: 0.2em 0.7em 0.3em;
  background: #17110cd8;
  border-radius: 4px;
  font: 700 5.6cqh/1.15 var(--font-body);
  text-align: center;
  white-space: nowrap;
}
.caption b {
  font: 400 5cqh/1.2 var(--font-display);
}
.story {
  bottom: 1.2cqh;
  align-content: center;
  min-height: 14cqh;
  background: none;
}
.story b {
  position: absolute;
  bottom: 100%;
  margin-bottom: 1.2cqh;
  padding: 0.05em 0.5em;
  background: #0d0a08;
  border-radius: 4px;
}
</style>
