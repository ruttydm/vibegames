<script setup lang="ts">
import type { Fleet, OrbitMine, OrbitView } from './engine'
import { AHEAD, canSwing, STEP, type Deal, type Draft } from './plan'
import { boostOf, heads, SHIP, SHIPS, type Crew } from './rules'
import ShipIcon from './ShipIcon.vue'
import { BODIES } from './worlds'

const props = defineProps<{ draft: Draft; deal?: Deal; view: OrbitView; mine: OrbitMine; you: number; t: number; /** The ships it can take, when it leaves from a world */ pool?: Fleet; /** Other worlds with ships that could go */ bases: { key: string; crew: Crew }[] }>()
const emit = defineEmits<{ change: [part: Partial<Draft>]; base: [key: string]; swing: []; send: []; cancel: [] }>()

const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`
const km = (v: number) => v.toFixed(2)
const target = computed(() => props.view.worlds.find(({ key }) => key === props.draft.to.world))
const hostile = computed(() => target.value && target.value.who !== props.you)
const short = computed(() => props.deal?.trouble === 'far')
const air = computed(() => target.value && BODIES[target.value.key]!.air)
const extra = computed(() => boostOf(props.draft.crew))
const poor = computed(() => props.mine.metal < extra.value.metal || props.mine.fuel < extra.value.fuel)
const wait = computed(() => props.draft.leave - props.t)
const filling = computed(() => {
  const { pool } = props
  return pool && props.mine.fleets[pool.id] && props.mine.fleets[pool.id]!.tank.fuel < SHIPS.reduce((sum, ship) => sum + pool.crew[ship] * SHIP[ship].tank, 0) * 0.9
})
const trouble = computed(() => {
  const { deal, draft } = props
  if (!deal) return 'There is no way there any more.'
  if (deal.trouble === 'empty') return 'Choose at least one ship.'
  if (deal.trouble === 'hot') return `Too fast for the air of ${target.value && BODIES[target.value.key]!.name}: over 2.2 km/s it burns you up. Arrive slower, or make heat shields.`
  if (deal.trouble === 'sun') return 'That way goes into the sun.'
  if (deal.trouble === 'none') return 'Nothing flies that way. Choose another moment.'
  if (deal.trouble !== 'far') return ''
  if (deal.least !== undefined && deal.least > deal.range) return `The cheapest way in the next four minutes costs ${km(deal.least)}, and you have ${km(deal.range)}. ${filling.value ? 'The tanks are still filling.' : !draft.boost && typeof draft.from === 'string' ? 'An extra tank may help.' : 'Wait for a better window.'}`
  return 'Too little fuel for this one. Leave at a cheaper moment, or take longer.'
})
const few = computed(() => hostile.value && !props.draft.tow && props.draft.crew.lander <= target.value!.guards && typeof props.draft.from === 'string')

// ---- The price of leaving at another moment
const strip = ref<SVGSVGElement>()
const top = computed(() => {
  const list = (props.deal?.bars ?? []).flatMap(({ total }) => total === undefined ? [] : [total]), low = Math.min(...list), { range = 1 } = props.deal ?? {}
  return Math.max(range * 1.25, Math.min(low * 2.6, Math.max(...list)), 0.5)
})
const X = (leave: number) => (leave - (props.deal?.bars[0]?.leave ?? 0)) / STEP / AHEAD * 300
const Y = (total: number) => 64 - Math.min(1, total / top.value) * 58
const marks = computed(() => [60, 120, 180].map(s => ({ s, x: X(props.t + s) })))
function slide(event: PointerEvent) {
  if (event.type === 'pointerdown') strip.value!.setPointerCapture(event.pointerId)
  else if (!strip.value!.hasPointerCapture(event.pointerId)) return
  const box = strip.value!.getBoundingClientRect(), leave = (props.deal?.bars[0]?.leave ?? 0) + Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * AHEAD * STEP
  moved(Math.max(props.t + 1.2, leave))
}
/** Another moment keeps the length of the flight, so the price moves the way the strip says. */
const moved = (leave: number) => emit('change', { how: 'hand', leave, arrive: leave + props.draft.arrive - props.draft.leave, via: undefined })
function nudge(event: KeyboardEvent) {
  const by = { ArrowLeft: -STEP, ArrowRight: STEP }[event.key]
  if (by === undefined) return
  event.preventDefault()
  event.stopPropagation()
  moved(Math.max(props.t + 1.2, props.draft.leave + by))
}
function step(ship: typeof SHIPS[number], by: number) {
  emit('change', { crew: { ...props.draft.crew, [ship]: Math.max(0, Math.min(props.pool?.crew[ship] ?? 0, props.draft.crew[ship] + by)) } })
}
const hand = ref(false)
</script>

<template>
  <div class="plan">
    <div v-if="bases.length > 1 && typeof draft.from === 'string'" class="bases" role="group" aria-label="Leave from">
      <button v-for="base in bases" :key="base.key" :aria-pressed="base.key === draft.from" @click="emit('base', base.key)">{{ BODIES[base.key]!.name }} <small>{{ heads(base.crew) }}</small></button>
    </div>
    <ul v-if="pool && typeof draft.from === 'string'" class="crew">
      <li v-for="ship in SHIPS.filter(ship => pool!.crew[ship])" :key="ship">
        <ShipIcon :of="ship" /><span>{{ SHIP[ship].name }}s</span>
        <button :aria-label="`One ${SHIP[ship].name.toLowerCase()} less`" :disabled="!draft.crew[ship]" @click="step(ship, -1)"><Icon name="mdi:minus" /></button>
        <b>{{ draft.crew[ship] }}<small>/{{ pool.crew[ship] }}</small></b>
        <button :aria-label="`One ${SHIP[ship].name.toLowerCase()} more`" :disabled="draft.crew[ship] >= pool.crew[ship]" @click="step(ship, 1)"><Icon name="mdi:plus" /></button>
      </li>
    </ul>
    <p v-if="few" class="warn">{{ target!.guards ? `${target!.guards} guards: you need ${target!.guards + 1} landers to take it.` : 'You need a lander to take it.' }}</p>

    <div class="two">
      <button :aria-pressed="draft.how === 'cheap'" @click="emit('change', { how: 'cheap' })">Cheap</button>
      <button :aria-pressed="draft.how === 'fast'" @click="emit('change', { how: 'fast' })">Fast</button>
      <button :aria-expanded="hand" :aria-pressed="draft.how === 'hand'" @click="hand = !hand">By hand</button>
    </div>

    <dl v-if="deal?.trip">
      <div><dt>Leave</dt><dd>{{ wait < 2 ? 'now' : `in ${clock(wait)}` }}</dd></div>
      <div><dt>There</dt><dd>in {{ clock(deal.trip.settled - t) }}</dd></div>
      <div><dt>Costs</dt><dd :class="{ short }">{{ km(deal.trip.total) }} <small>of {{ km(deal.range) }} km/s</small></dd></div>
    </dl>

    <div class="prices">
      <svg
        v-if="deal"
        ref="strip"
        viewBox="0 0 300 82"
        preserveAspectRatio="none"
        role="slider"
        tabindex="0"
        aria-label="When to leave"
        :aria-valuenow="Math.round(wait)"
        aria-valuemin="0"
        :aria-valuemax="AHEAD * STEP"
        :aria-valuetext="`In ${clock(wait)}`"
        @pointerdown="slide"
        @pointermove="slide"
        @keydown="nudge"
      >
        <rect v-for="(bar, i) in deal.bars" :key="bar.leave" :x="i * 300 / AHEAD + 0.6" :y="bar.total === undefined ? 62 : Y(bar.total)" :width="300 / AHEAD - 1.2" :height="bar.total === undefined ? 2 : 64 - Y(bar.total)" :class="{ dear: bar.total === undefined || bar.total > deal.range * 0.985 }" />
        <path :d="`M0 ${Y(deal.range)}H300`" class="limit" />
        <path v-for="mark in marks" :key="mark.s" :d="`M${mark.x} 64V69`" class="tick" />
        <path :d="`M${Math.max(1, X(draft.leave))} 0V68`" class="now" />
      </svg>
      <p class="scale" aria-hidden="true"><span>now</span><span v-for="mark in marks" :key="mark.s" :style="{ left: `${mark.x / 3}%` }">{{ mark.s / 60 }} min</span></p>
    </div>

    <p v-if="trouble" class="warn" role="status">{{ trouble }}</p>

    <div v-if="hand" class="hand">
      <p class="dim">Drag the ring on the map to meet sooner or later, and the bars to leave at another moment.</p>
      <p v-if="deal?.trip" class="dim">{{ km(deal.trip.out) }} to leave{{ deal.trip.turns.length ? `, ${km(deal.trip.turn)} at Bellow` : '' }}, {{ km(deal.trip.stop) }} to stop. You arrive with {{ km(deal.trip.closing) }} km/s.</p>
      <p v-if="deal?.trip?.turns.length && deal.least !== undefined" class="dim">{{ deal.trip.total < deal.least - 0.01 ? `Bellow saves you ${km(deal.least - deal.trip.total)} km/s.` : `The plain way costs ${km(deal.least)}, so Bellow only hides where you go.` }}</p>
      <label v-if="air"><input type="checkbox" :checked="draft.air" @change="emit('change', { air: !draft.air })"><span><b>Brake in the air</b><small>Saves most when you come in fast. Takes one more round</small></span></label>
      <label v-if="draft.to.fleet !== undefined"><input type="checkbox" :checked="draft.cross" @change="emit('change', { cross: !draft.cross })"><span><b>Cut across</b><small>One hard salvo at full speed, without stopping</small></span></label>
      <label v-if="typeof draft.from === 'string'"><input type="checkbox" :checked="draft.boost" :disabled="poor && !draft.boost" @change="emit('change', { boost: !draft.boost })"><span><b>Extra tank</b><small>{{ extra.metal }} metal and {{ extra.fuel }} fuel. Thrown away when it’s empty</small></span></label>
      <Button v-if="canSwing(draft)" variant="line" icon="mdi:rotate-orbit" @click="emit('swing')">Swing past Bellow</Button>
    </div>

    <div class="go">
      <Button icon="mdi:rocket-launch" :disabled="!deal?.trip || !!deal.trouble || (draft.boost && poor)" @click="emit('send')">{{ wait < 2 ? 'Send now' : 'Send' }}</Button>
      <Button variant="line" @click="emit('cancel')">Never mind</Button>
    </div>
  </div>
</template>

<style scoped>
.plan {
  display: grid;
  gap: 12px;
}
.dim {
  font-size: 16px;
  line-height: 1.25;
  color: var(--color-stage-dim);
}
.warn {
  padding-left: 10px;
  border-left: 4px solid var(--color-match);
  font-size: 16px;
  line-height: 1.25;
}
button {
  border-radius: 4px;
}
small {
  font: 400 15px/1.15 var(--font-label);
  color: var(--color-stage-dim);
}
.bases {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.bases button,
.two button {
  min-height: 44px;
  padding: 0 12px;
  border: 2px solid var(--color-stage-line);
  font-weight: 700;
  font-size: 16px;
}
.two {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.two button {
  padding: 0 4px;
}
button:hover:not(:disabled) {
  border-color: var(--color-stage-dim);
}
[aria-pressed='true'] {
  border-color: var(--color-sulphur) !important;
  color: var(--color-sulphur);
}
.crew {
  display: grid;
  gap: 4px;
}
.crew li {
  display: flex;
  align-items: center;
  gap: 8px;
}
.crew li > span {
  flex: 1;
}
.crew li > button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 2px solid var(--color-stage-line);
  font-size: 20px;
}
.crew b {
  min-width: 44px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
button:disabled {
  opacity: 0.4;
}
.prices svg {
  display: block;
  width: 100%;
  height: 82px;
  cursor: ew-resize;
  touch-action: none;
}
.prices {
  margin-bottom: 6px;
}
rect {
  fill: var(--color-sulphur);
}
.dear {
  fill: var(--color-stage-line);
}
.limit {
  stroke: var(--color-stage-dim);
  stroke-width: 1;
  stroke-dasharray: 4 4;
  vector-effect: non-scaling-stroke;
}
.tick {
  stroke: var(--color-stage-dim);
  vector-effect: non-scaling-stroke;
}
.now {
  stroke: var(--color-stage-text);
  stroke-width: 4;
  vector-effect: non-scaling-stroke;
}
.scale {
  position: relative;
  height: 15px;
  margin-top: -12px;
  font: 600 14px/1 var(--font-label);
  color: var(--color-stage-dim);
}
.scale span + span {
  position: absolute;
  transform: translateX(-50%);
}
dl {
  display: grid;
  grid-template-columns: auto auto 1fr;
  gap: 2px 18px;
  font-variant-numeric: tabular-nums;
}
dl div {
  display: grid;
  font-size: 18px;
  line-height: 1.2;
}
dl div:last-child {
  justify-self: end;
  text-align: right;
}
dt {
  font-size: 16px;
  color: var(--color-stage-dim);
}
dd {
  font-weight: 700;
}
.short {
  color: #ff5a45;
}
.hand {
  display: grid;
  gap: 10px;
  padding: 12px 0;
  border-block: 1px solid var(--color-stage-line);
}
label {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  cursor: pointer;
}
label span {
  display: grid;
}
label b {
  font-size: 17px;
  line-height: 1.2;
}
input {
  flex: none;
  width: 24px;
  height: 24px;
  accent-color: var(--color-sulphur);
}
.go {
  position: sticky;
  bottom: -16px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: -8px 0 -16px;
  padding: 8px 0 16px;
  background: var(--color-stage-panel);
}
</style>
