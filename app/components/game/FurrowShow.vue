<script setup lang="ts">
import { CLANS } from '~/games/deepfurrow/room'
import type { Show } from '~/games/deepfurrow/words'

/** The words on the shared picture of Deep Furrow: on the TV, or on a laptop that has none. */
const props = defineProps<{ show: Show; shout?: { text: string; team: number; loud: boolean; id: number } }>()
const fresh = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
// What to do stays big for a moment, and then the game gets the screen.
watch(() => props.show.mode === 'play' && props.show.key, (now) => {
  clearTimeout(timer)
  fresh.value = !!now
  timer = setTimeout(() => {
    fresh.value = false
  }, 3600)
}, { immediate: true })
onBeforeUnmount(() => clearTimeout(timer))
const names = { narrator: '', marrow: 'Marrow', bramble: 'Bramble', thresher: 'Thresher #9', both: 'Both' }
</script>

<template>
  <div class="show" :class="show.mode">
    <template v-if="show.mode === 'scene'">
      <i class="bar top" /><i class="bar low" />
      <h2 v-if="show.title" :key="show.title" class="title">{{ show.title }}</h2>
      <p v-if="show.caption" :key="show.key" class="caption" :class="show.caption.who" role="status"><b v-if="names[show.caption.who]">{{ names[show.caption.who] }}</b><span>{{ show.caption.line }}</span></p>
    </template>
    <template v-else-if="show.mode === 'play' || show.mode === 'result'">
      <div v-if="show.race || show.shared" class="score" aria-hidden="true">
        <span v-if="show.wins" class="pips red"><i v-for="n in 2" :key="n" :class="{ won: show.wins[0] >= n }" /></span>
        <div v-if="show.race" class="race">
          <i :style="{ width: Math.min(1, show.race[0]) * 50 + '%', background: CLANS[0] }" />
          <i :style="{ width: Math.min(1, show.race[1]) * 50 + '%', background: CLANS[1] }" />
          <b />
        </div>
        <div v-else-if="show.shared" class="race shared" :class="{ danger: show.shared.danger }"><Icon :name="show.shared.icon" /><i :style="{ width: show.shared.left * 100 + '%' }" /></div>
        <span v-if="show.wins" class="pips gold"><i v-for="n in 2" :key="n" :class="{ won: show.wins[1] >= n }" /></span>
        <svg v-if="show.clock !== undefined" class="clock" :class="{ late: (show.left ?? 99) <= 10 }" viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" /><path :d="`M20 20V3A17 17 0 ${show.clock > .5 ? 1 : 0} 1 ${20 + Math.sin(show.clock * 6.283) * 17} ${20 - Math.cos(show.clock * 6.283) * 17}Z`" /></svg>
      </div>
      <div v-if="show.lesson" class="lesson">
        <p :key="show.lesson.text" role="status">{{ show.lesson.text }}</p>
        <span><b v-for="(ok, i) in show.lesson.done" :key="i" :class="{ ok }"><FurrowTroop :kind="0" :team="i" /><Icon v-if="ok" name="mdi:check-bold" /></b></span>
      </div>
      <p v-else-if="show.mode === 'play' && fresh && show.objective" :key="show.objective" class="aim" role="status">{{ show.objective }}</p>
      <p v-if="show.result" class="aim result" role="status">{{ show.result }}</p>
      <p v-if="show.mode === 'result' && show.caption" :key="show.key" class="caption" :class="show.caption.who"><b>{{ names[show.caption.who] }}</b><span>{{ show.caption.line }}</span></p>
      <p v-if="shout && show.mode === 'play' && !show.lesson && !(fresh && show.objective)" :key="shout.id" class="shout" :class="{ loud: shout.loud }" :style="{ '--clan': CLANS[shout.team] ?? '#fff6dc' }" role="status">{{ shout.text }}</p>
    </template>
  </div>
</template>

<style scoped>
.show {
  position: absolute;
  inset: 0;
  overflow: hidden;
  container-type: size;
  pointer-events: none;
  color: #fff6dc;
  font-family: var(--font-display);
  text-align: center;
  line-height: 1.08;
  white-space: pre-line;
  --edge: #1b1210;
  text-shadow: 0 .05em 0 var(--edge), .05em 0 0 var(--edge), -.05em 0 0 var(--edge), 0 -.05em 0 var(--edge), .04em .1em 0 var(--edge), -.04em .1em 0 var(--edge);
}
.bar {
  position: absolute;
  left: 0;
  right: 0;
  height: 7cqh;
  background: #0d0908;
}
.bar.top {
  top: 0;
}
.bar.low {
  bottom: 0;
}
.title {
  position: absolute;
  top: 12cqh;
  left: 0;
  right: 0;
  font-size: min(15cqh, 10cqw);
  color: #fff;
  animation: rise .7s cubic-bezier(.2, 1.3, .4, 1) both;
}
.caption {
  position: absolute;
  left: 4cqw;
  right: 4cqw;
  bottom: 10cqh;
  display: grid;
  justify-items: center;
  gap: .25em;
  font-size: min(6cqh, 4.2cqw);
  animation: rise .35s ease-out both;
}
.caption b {
  padding: .1em .5em .16em;
  border-radius: 4px;
  background: #1b1210;
  font-size: .76em;
  font-weight: 400;
  text-shadow: none;
}
.marrow b {
  background: #e0452f;
  color: #fff;
}
.bramble b {
  background: #f2b824;
  color: #1b1210;
}
.thresher b {
  background: #2e6660;
  color: #ffe9b0;
}
.score {
  position: absolute;
  top: 3.2cqh;
  left: 50%;
  translate: -50%;
  display: flex;
  align-items: center;
  gap: 1.4cqw;
}
.race {
  position: relative;
  display: flex;
  justify-content: space-between;
  width: 46cqw;
  height: 4.6cqh;
  background: #1b1210cc;
  border: .55cqh solid #1b1210;
  border-radius: 4px;
}
.race i {
  transition: width .25s linear;
}
.race b {
  position: absolute;
  left: 50%;
  top: -1cqh;
  bottom: -1cqh;
  width: .7cqh;
  translate: -50%;
  background: #fff6dc;
}
.shared {
  justify-content: flex-start;
  width: 34cqw;
}
.shared i {
  background: #58c4f0;
}
.shared :deep(svg),
.shared .iconify {
  position: absolute;
  right: calc(100% + 1cqw);
  top: 50%;
  translate: 0 -50%;
  font-size: 7cqh;
}
.shared.danger i {
  background: #ff9a3a;
}
.pips {
  display: flex;
  gap: .7cqw;
}
.pips i {
  width: 4cqh;
  height: 4cqh;
  border-radius: 50%;
  background: #1b1210cc;
  border: .55cqh solid #1b1210;
}
.red .won {
  background: #e0452f;
}
.gold .won {
  background: #f2b824;
}
.clock {
  position: absolute;
  left: calc(100% + 1.6cqw);
  width: 7cqh;
  height: 7cqh;
}
.clock circle {
  fill: #1b1210;
}
.clock path {
  fill: #ffe08a;
}
.clock.late path {
  fill: #ff5a3a;
}
.aim {
  position: absolute;
  top: 13cqh;
  left: 3cqw;
  right: 3cqw;
  font-size: min(8cqh, 5.4cqw);
  animation: rise .5s cubic-bezier(.2, 1.4, .4, 1) both;
}
.lesson {
  position: absolute;
  top: 5cqh;
  left: 3cqw;
  right: 3cqw;
  display: grid;
  justify-items: center;
  gap: 1.6cqh;
}
.lesson p {
  font-size: min(8cqh, 5.4cqw);
  animation: rise .5s cubic-bezier(.2, 1.4, .4, 1) both;
}
.lesson span {
  display: flex;
  gap: 1.6cqw;
}
.lesson b {
  position: relative;
  opacity: .55;
}
.lesson b > :first-child {
  width: 11cqh;
  height: 11cqh;
}
.lesson .ok {
  opacity: 1;
  animation: pop .4s both;
}
.lesson .ok > :last-child {
  position: absolute;
  right: -3cqh;
  bottom: -1cqh;
  font-size: 8cqh;
  color: #8ee04a;
  filter: drop-shadow(0 .5cqh 0 #1b1210);
}
.shout {
  position: absolute;
  top: 12cqh;
  left: 2cqw;
  right: 2cqw;
  font-size: min(7cqh, 4.6cqw);
  color: #fff6dc;
  text-wrap: balance;
  animation: shout 2.4s both;
}
.shout.loud {
  font-size: min(8.6cqh, 5.4cqw);
  color: var(--clan);
}
@keyframes rise {
  from { opacity: 0; transform: translateY(.35em); }
}
@keyframes pop {
  from { transform: scale(1.7); }
}
@keyframes shout {
  0% { opacity: 0; transform: scale(1.5) rotate(-2deg); }
  12% { opacity: 1; transform: scale(1) rotate(-1deg); }
  82% { opacity: 1; transform: rotate(-1deg); }
  100% { opacity: 0; transform: translateY(-.3em) rotate(-1deg); }
}
</style>
