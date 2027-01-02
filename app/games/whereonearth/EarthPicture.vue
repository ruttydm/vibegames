<script setup lang="ts">
import { opened, seat, type Picture } from './kinds'
import { layers, type CityPlan } from './plan'
import { silhouette, type World } from './world'

/** Everything that isn't on the map: a form, a flag in pieces, a city from above, or three countries side by side */
const props = defineProps<{ picture: Exclude<Picture, { t: 'map' | 'route' }>; world: World; /** Seconds since it began */ since: number; over?: boolean; still?: boolean }>()
const seconds = computed(() => props.over ? 99 : props.since)

// ---- A form
const shape = computed(() => props.picture.t === 'shape' ? silhouette(props.world.shapes[props.picture.shape]!) : undefined)
/** From 0 to 1 in fourteen seconds. Whoever wants less movement sees it jump in a few steps. */
const come = computed(() => {
  const part = Math.min(1, Math.max(0, seconds.value / 14))
  return props.still ? Math.floor(part * 4) / 4 : part
})

// ---- A flag
const pieces = computed(() => props.picture.t === 'flag' ? new Set(props.picture.order.slice(0, props.over ? 12 : opened(seconds.value, 12))) : new Set<number>())

// ---- A city
const plan = shallowRef<ReturnType<typeof layers>>()
const lost = ref(false)
watch(() => props.picture.t === 'plan' ? props.picture.src : undefined, async (src) => {
  plan.value = undefined
  lost.value = false
  if (!src) return
  try {
    const answer = await fetch(ownUrl(`/api/whereonearth/${src}`))
    if (!answer.ok) throw new Error('No plan')
    plan.value = layers(await answer.json() as CityPlan)
  } catch {
    lost.value = true
  }
}, { immediate: true })
/** Water first, then the big roads, the small ones and the rest */
const step = computed(() => seconds.value >= 11 ? 3 : seconds.value >= 7 ? 2 : seconds.value >= 3 ? 1 : 0)

// ---- Three countries
const sizes = computed(() => {
  if (props.picture.t !== 'sizes') return []
  const all = props.picture.shapes.map(its => ({ ...its, ...silhouette(props.world.shapes[its.shape]!) })), most = Math.max(...all.map(({ span }) => span))
  return all.map(its => ({ ...its, part: its.span / most }))
})
const inks = [1, 5, 4].map(id => seat(id).ink)
</script>

<template>
  <div class="picture" :class="[picture.t, { over, still }]">
    <svg v-if="picture.t === 'shape' && shape" viewBox="-8 -8 116 116" role="img" aria-label="The form of a country">
      <g v-if="picture.way === 'turn'" class="turn" :style="{ transform: `rotate(${picture.from * (1 - come)}deg) scale(${0.45 + come * 0.55})` }"><path :d="shape.d" /></g>
      <g v-else>
        <path class="line" :d="shape.d" pathLength="1" :style="{ strokeDashoffset: 1 - come }" />
        <path :d="shape.d" class="fill" :style="{ opacity: come >= 1 ? 1 : 0 }" />
      </g>
    </svg>

    <div v-else-if="picture.t === 'flag'" class="cloth">
      <img :src="ownUrl(`/api/whereonearth/${picture.src}`)" alt="A flag, piece by piece" width="640" height="480">
      <i v-for="i in 12" :key="i" :class="{ gone: pieces.has(i - 1) }" />
    </div>

    <figure v-else-if="picture.t === 'plan'">
      <svg viewBox="0 0 1000 1000" role="img" aria-label="A city from above, without names">
        <rect width="1000" height="1000" fill="#f3eedb" />
        <template v-if="plan">
          <g class="in"><path :d="plan.water" fill="#5fa6c6" /><path :d="plan.rivers" class="river" /></g>
          <path v-if="step > 2" :d="plan.parks" fill="#b6d79a" class="fade" />
          <path v-if="step > 1" :d="plan.small" class="small in" />
          <path v-if="step > 2" :d="plan.rail" class="rail fade" />
          <path v-if="step > 0" :d="plan.big" class="big in" />
        </template>
      </svg>
      <p v-if="picture.name" class="name">{{ picture.name }}</p>
      <p v-if="lost" class="lost">The plan got lost on the way. Guess anyway!</p>
      <figcaption><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></figcaption>
    </figure>

    <ul v-else-if="picture.t === 'sizes'">
      <li v-for="(its, i) in sizes" :key="its.shape">
        <svg viewBox="0 0 100 100" aria-hidden="true"><path :d="its.d" :fill="inks[i]" :style="{ transform: `scale(${over ? its.part : 1})` }" /></svg>
        <p><b>{{ its.name }}</b><span v-if="its.area">{{ its.area }}</span></p>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.picture {
  container-type: size;
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  min-height: 0;
}
svg {
  display: block;
  overflow: visible;
}
.shape svg {
  width: min(96cqw, 96cqh);
  height: min(96cqw, 96cqh);
}
.shape path {
  fill: var(--color-sulphur);
  stroke: var(--color-ink);
  stroke-width: 0.9;
  stroke-linejoin: round;
}
.turn {
  transform-origin: 50px 50px;
  transition: transform 0.27s linear;
}
.still .turn {
  transition: none;
}
.shape .line {
  fill: none;
  stroke: var(--color-sulphur);
  stroke-width: 1.3;
  stroke-dasharray: 1 1;
  transition: stroke-dashoffset 0.27s linear;
}
.fill {
  transition: opacity 0.4s;
}
.cloth {
  position: relative;
  display: grid;
  grid-template: repeat(3, 1fr) / repeat(4, 1fr);
  width: min(96cqw, 126cqh);
  aspect-ratio: 4 / 3;
  border: 3px solid var(--color-ink);
  background: var(--color-paper);
}
.cloth img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.cloth i {
  position: relative;
  background: var(--color-ink);
  border: 1px solid #3a4160;
  transition: transform 0.35s cubic-bezier(0.5, 0, 0.8, 0.4), opacity 0.35s;
}
.cloth .gone {
  transform: translateY(18%) rotate(9deg) scale(0.5);
  opacity: 0;
}
figure {
  position: relative;
  width: min(98cqw, 98cqh);
  aspect-ratio: 1;
  overflow: hidden;
  border: 3px solid var(--color-ink);
  border-radius: 4px;
}
figure svg {
  width: 100%;
  height: 100%;
}
.river,
.small,
.big,
.rail {
  fill: none;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.river {
  stroke: #5fa6c6;
  stroke-width: 7;
}
.small {
  stroke: #8d8a86;
  stroke-width: 1.6;
}
.big {
  stroke: var(--color-ink);
  stroke-width: 4.4;
}
.rail {
  stroke: var(--color-match);
  stroke-width: 2.6;
  stroke-dasharray: 9 7;
  stroke-linecap: butt;
}
.in {
  animation: open 1.6s ease-out backwards;
}
.fade {
  animation: show 0.6s backwards;
}
@keyframes open {
  from {
    clip-path: circle(0 at 50% 50%);
  }
  to {
    clip-path: circle(75% at 50% 50%);
  }
}
@keyframes show {
  from {
    opacity: 0;
  }
}
.name,
.lost {
  position: absolute;
  left: 12px;
  top: 12px;
  padding: 0.15em 0.5em;
  font: 400 clamp(24px, 9cqmin, 64px)/1.1 var(--font-display);
  background: var(--color-sulphur);
  border: 3px solid var(--color-ink);
  border-radius: 4px;
}
.lost {
  font: 700 18px/1.3 var(--font-body);
}
figcaption {
  position: absolute;
  right: 0;
  bottom: 0;
  padding: 2px 8px;
  font-size: 16px;
  line-height: 1.3;
  background: var(--color-paper);
}
figcaption a {
  text-decoration: underline;
}
ul {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 3cqw;
  align-items: end;
  width: 100%;
  padding-inline: 2cqw;
}
li {
  display: grid;
  justify-items: center;
  gap: 1.6cqh;
}
li svg {
  width: min(28cqw, 62cqh);
  height: min(28cqw, 62cqh);
}
li path {
  stroke: var(--color-ink);
  stroke-width: 1;
  stroke-linejoin: round;
  transform-origin: 50px 50px;
  transition: transform 1.6s cubic-bezier(0.3, 0, 0.2, 1) 0.3s;
}
li p {
  padding: 0.2em 0.5em;
  font-size: clamp(16px, 3.4cqmin, 30px);
  line-height: 1.2;
  text-align: center;
  background: var(--color-paper);
  border-radius: 4px;
}
li span {
  display: block;
  white-space: nowrap;
}
</style>
