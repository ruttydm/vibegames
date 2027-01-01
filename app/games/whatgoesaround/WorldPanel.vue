<script setup lang="ts">
import CrewLine from './CrewLine.vue'
import type { OrbitMine, OrbitView, World } from './engine'
import { poolOf } from './plan'
import { BASE, BUILD, DIG, KINDS, MOST, SHIP, SHIPS, TECH, type Kind, type Tech } from './rules'
import ShipIcon from './ShipIcon.vue'
import { BODIES } from './worlds'

const props = defineProps<{ world: World; view: OrbitView; mine?: OrbitMine; you: number; t: number; inks: string[]; /** All the ships I have and have ordered */ ships: number }>()
const emit = defineEmits<{ send: [data: object]; fly: []; here: []; throw: [] }>()

const body = computed(() => BODIES[props.world.key]!)
const own = computed(() => props.world.who === props.you)
const pool = computed(() => props.mine && poolOf(props.view, props.mine, props.you, props.world.key))
const secret = computed(() => pool.value && props.mine?.fleets[pool.value.id])
const ready = (kind: Kind) => props.world.places.filter(place => place?.kind === kind && !place.done).length
const queue = computed(() => props.mine?.yards[props.world.key] ?? [])
const others = computed(() => props.view.fleets.filter(({ at, who }) => at === props.world.key && who !== props.you))
const slinger = computed(() => props.world.places.find(place => place?.kind === 'slinger' && !place.done && !place.ready) ?? props.world.places.find(place => place?.kind === 'slinger' && !place.done))
const most = computed(() => body.value.guards + ready('battery'))
const left = (until: number) => Math.max(0, Math.ceil(until - props.t))
const nameOf = (who: number) => props.view.people.find(({ id }) => id === who)?.name ?? ''
const inkOf = (who: number) => props.inks[props.view.people.findIndex(({ id }) => id === who)]

/** The place that is being filled or taken down */
const open = ref<number>()
watch(() => props.world.key, () => {
  open.value = undefined
})
const chosen = computed(() => open.value === undefined ? undefined : props.world.places[open.value])
const gives = (kind: Kind) => kind === 'mine' ? `+${(body.value.metal * DIG.metal).toFixed(1)} metal` : kind === 'still' ? `+${(body.value.fuel * DIG.fuel).toFixed(1)} fuel` : BUILD[kind].about
function build(kind: Kind) {
  emit('send', { build: kind, world: props.world.key, spot: open.value })
  open.value = undefined
}
function scrap() {
  emit('send', { scrap: open.value, world: props.world.key })
  open.value = undefined
}
const techs = computed(() => (Object.keys(TECH) as Tech[]).map((tech) => {
  const level = props.mine?.tech[tech] ?? 0
  return { tech, name: TECH[tech].name, about: TECH[tech].about[level] ?? '', cost: TECH[tech].cost[level] }
}))
const busy = computed(() => props.mine?.learning)
</script>

<template>
  <div class="world">
    <p class="about">{{ body.about }}. Gives {{ (body.metal * BASE).toFixed(1) }} metal and {{ (body.fuel * BASE).toFixed(1) }} fuel a second by itself.</p>
    <p class="about">{{ world.guards ? `${world.guards} of ${most} guards at home.` : 'Nobody guards it.' }} {{ own ? '' : `You need ${world.guards + 1} ${world.guards ? 'landers' : 'lander'} to take it.` }}</p>

    <section v-if="pool || others.length" class="sky">
      <h3>In orbit</h3>
      <p v-if="pool" class="line">
        <CrewLine :crew="pool.crew" :ink="inkOf(you)" />
        <span class="dim">{{ secret!.range.toFixed(1) }} km/s of fuel</span>
      </p>
      <p v-for="fleet in others" :key="fleet.id" class="line"><CrewLine :crew="fleet.crew" :ink="inkOf(fleet.who)" /><span class="dim">{{ nameOf(fleet.who) }}</span></p>
      <Button v-if="pool" icon="mdi:rocket-launch" @click="emit('fly')">Send ships</Button>
    </section>
    <Button v-if="!own && !pool" icon="mdi:rocket-launch" @click="emit('here')">Send ships here</Button>
    <Button v-else-if="!own" variant="line" icon="mdi:rocket-launch" @click="emit('here')">Send more here</Button>

    <section v-if="own">
      <h3>On the ground</h3>
      <ul class="places">
        <li v-for="(place, i) in world.places" :key="i">
          <button :class="{ open: open === i, free: !place }" :aria-expanded="open === i" @click="open = open === i ? undefined : i">
            <Icon :name="place ? BUILD[place.kind].icon : 'mdi:plus'" />
            <span>{{ place ? BUILD[place.kind].name : 'Free' }}</span>
            <small v-if="place?.done">{{ left(place.done) }} s</small>
            <small v-else-if="place?.ready">loads, {{ left(place.ready) }} s</small>
          </button>
        </li>
      </ul>
      <ul v-if="open !== undefined && !chosen" class="list">
        <li v-for="kind in KINDS" :key="kind">
          <button :disabled="(mine?.metal ?? 0) < BUILD[kind].metal" @click="build(kind)">
            <Icon :name="BUILD[kind].icon" /><span><b>{{ BUILD[kind].name }}</b><small>{{ gives(kind) }}</small></span><i>{{ BUILD[kind].metal }}</i>
          </button>
        </li>
      </ul>
      <Button v-else-if="chosen" variant="line" icon="mdi:delete-outline" @click="scrap">Take the {{ BUILD[chosen.kind].name.toLowerCase() }} down, +{{ Math.floor(BUILD[chosen.kind].metal / 2) }} metal</Button>
    </section>

    <section v-if="own && ready('yard')">
      <h3>Yard</h3>
      <div class="yard">
        <button v-for="ship in SHIPS" :key="ship" :disabled="(mine?.metal ?? 0) < SHIP[ship].metal || queue.length >= 8 || ships >= MOST" :title="SHIP[ship].about" @click="emit('send', { make: ship, world: world.key })">
          <ShipIcon :of="ship" /><b>{{ SHIP[ship].name }}</b><small>{{ SHIP[ship].about }}</small><i>{{ SHIP[ship].metal }}</i>
        </button>
      </div>
      <p v-if="queue.length" class="line queue"><span v-for="(item, i) in queue" :key="i"><ShipIcon :of="item.ship" /></span><span class="dim">next in {{ left(queue[0]!.done) }} s</span></p>
      <p v-else-if="ships >= MOST" class="dim">{{ MOST }} ships is all you can have.</p>
    </section>

    <section v-if="own && ready('slinger')">
      <h3>Slinger</h3>
      <Button variant="line" icon="mdi:meteor" :disabled="!!slinger?.ready || (mine?.metal ?? 0) < 40 || (mine?.fuel ?? 0) < 30" @click="emit('throw')">{{ slinger?.ready ? `Loads another rock, ${left(slinger.ready)} s` : 'Throw a rock' }}</Button>
      <p class="dim">40 metal and 30 fuel a throw. It breaks up to four buildings.</p>
    </section>

    <section v-if="own && ready('workshop')">
      <h3>Workshop</h3>
      <p v-if="busy" class="dim">Working on {{ TECH[busy.tech].name.toLowerCase() }}, {{ left(busy.done) }} s</p>
      <ul v-else class="list">
        <li v-for="{ tech, name, about, cost } in techs" :key="tech">
          <button :disabled="!cost || (mine?.metal ?? 0) < cost[0] || (mine?.fuel ?? 0) < cost[1]" @click="emit('send', { learn: tech })">
            <span><b>{{ name }}</b><small>{{ cost ? about : 'As good as it gets' }}</small></span><i v-if="cost">{{ cost[0] }} + {{ cost[1] }} fuel</i>
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.world,
section {
  display: grid;
  gap: 10px;
}
.world {
  gap: 16px;
}
.about {
  font-size: 16px;
  line-height: 1.3;
  color: var(--color-stage-dim);
}
.about + .about {
  margin-top: -10px;
  color: var(--color-stage-text);
}
@container (max-width: 719px) {
  .about:first-child:not(:only-child) {
    display: none;
  }
  .about + .about {
    margin-top: 0;
  }
}
h3 {
  font-size: 16px;
}
.dim {
  font-size: 16px;
  line-height: 1.25;
  color: var(--color-stage-dim);
}
.line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 14px;
  font-size: 18px;
  line-height: 1.2;
}
.queue {
  gap: 4px 6px;
}
button {
  min-height: 44px;
  border-radius: 4px;
}
.places {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.places button {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 2px;
  width: 100%;
  min-height: 68px;
  padding: 6px 2px;
  border: 2px solid var(--color-stage-line);
  font: 600 16px/1.1 var(--font-label);
}
.places .iconify {
  font-size: 24px;
}
.places .free {
  border-style: dashed;
  color: var(--color-sulphur);
}
.places button:hover,
.places .open {
  border-color: var(--color-sulphur);
}
small {
  font: 400 14px/1.15 var(--font-label);
  color: var(--color-stage-dim);
}
.list {
  display: grid;
  gap: 4px;
}
.list button {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 6px 10px;
  border: 2px solid var(--color-stage-line);
  text-align: left;
}
.list .iconify {
  flex: none;
  font-size: 24px;
}
.list span:not(.iconify) {
  flex: 1;
  display: grid;
}
b {
  font-size: 16px;
  line-height: 1.15;
}
i {
  font: 700 16px/1 var(--font-body);
  font-variant-numeric: tabular-nums;
  color: var(--color-sulphur);
  white-space: nowrap;
}
.list button:hover:not(:disabled),
.yard button:hover:not(:disabled) {
  border-color: var(--color-sulphur);
}
button:disabled {
  opacity: 0.45;
}
.yard {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.yard button {
  display: grid;
  justify-items: center;
  align-content: start;
  gap: 3px;
  padding: 8px 4px;
  border: 2px solid var(--color-stage-line);
  text-align: center;
}
.yard svg {
  font-size: 22px;
}
.yard i {
  align-self: end;
  margin-top: 2px;
}
</style>
