<script setup lang="ts">
import { AREAS, CHOICES, KINDS, LENGTHS, SETUP, type Area, type Kind, type Setup } from './kinds'

/** For whoever wants something else. Start works without ever opening it. */
const props = defineProps<{ setup: Setup; solo?: boolean }>()
const emit = defineEmits<{ change: [setup: Setup] }>()
const open = ref(false)
const kinds = computed(() => CHOICES.filter(kind => !props.solo || kind !== 'post'))
const on = computed(() => kinds.value.filter(kind => props.setup.kinds.includes(kind)))
const mix = computed(() => on.value.length === kinds.value.length ? 'a bit of everything' : on.value.length > 3 ? `${on.value.length} kinds of questions` : on.value.map(kind => KINDS[kind].about.toLowerCase()).join(', '))
const usual = computed(() => props.setup.length === SETUP.length && props.setup.area === SETUP.area && on.value.length === kinds.value.length)
const change = (part: Partial<Setup>) => emit('change', { ...props.setup, ...part })
/** The last one that isn't a postcard stays on. */
const flip = (kind: Kind) => {
  const next = props.setup.kinds.includes(kind) ? props.setup.kinds.filter(other => other !== kind) : [...props.setup.kinds, kind]
  if (next.some(kind => kind !== 'post')) change({ kinds: next })
}
</script>

<template>
  <div class="setup">
    <p class="line"><span>{{ setup.length }} {{ solo ? 'stops' : 'rounds' }}, {{ AREAS[setup.area].toLowerCase().replace('europe', 'Europe').replace('africa', 'Africa').replace('asia', 'Asia').replace('oceania', 'Oceania').replace('americas', 'Americas') }}, {{ mix }}.</span>
      <button class="more" :aria-expanded="open" @click="open = !open">{{ open ? 'Close' : 'Change' }}</button>
    </p>
    <div v-if="open" class="choices">
      <div role="group" :aria-label="solo ? 'Number of stops' : 'Number of rounds'" class="set">
        <button v-for="length in LENGTHS" :key="length" :aria-pressed="setup.length === length" @click="change({ length })">{{ length }} {{ solo ? 'stops' : 'rounds' }}</button>
      </div>
      <div role="group" aria-label="Part of the world" class="set">
        <button v-for="(title, area) in AREAS" :key="area" :aria-pressed="setup.area === area" @click="change({ area: area as Area })">{{ title }}</button>
      </div>
      <div role="group" aria-label="Kinds of questions" class="set">
        <button v-for="kind in kinds" :key="kind" :aria-pressed="setup.kinds.includes(kind)" @click="flip(kind)"><Icon :name="setup.kinds.includes(kind) ? 'mdi:check-bold' : 'mdi:close'" />{{ KINDS[kind].about }}</button>
      </div>
      <button v-if="!usual" class="more" @click="emit('change', { ...SETUP, kinds: [...CHOICES] })">Back to the usual mix</button>
    </div>
  </div>
</template>

<style scoped>
.setup {
  display: grid;
  gap: 14px;
  font-size: max(17px, 1.25vw);
  line-height: 1.35;
  text-align: left;
}
.line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 14px;
}
.more {
  min-height: 44px;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
  justify-self: start;
}
.choices {
  display: grid;
  gap: 14px;
}
.set {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.set button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 4px 12px;
  font-weight: 600;
  border: 2px solid var(--on);
  border-radius: 4px;
}
.set [aria-pressed='true'] {
  color: var(--color-ink);
  background: var(--color-sulphur);
}
</style>
