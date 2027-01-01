<script setup lang="ts">
import { comma } from './question'

/** A number pad, so that the keyboard of the phone stays away from the picture. */
const props = defineProps<{ unit: string; big?: boolean; disabled?: boolean }>()
const emit = defineEmits<{ done: [value: number]; tap: [] }>()
const typed = defineModel<string>({ required: true })
const value = computed(() => typed.value === '' ? undefined : Number(typed.value))
/** 4500000 is hard to read, "4.5 million" isn't. */
const words = computed(() => (value.value ?? 0) < 1000000 ? '' : new Intl.NumberFormat('en-US', { notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 2 }).format(value.value!))

function type(key: string) {
  if (props.disabled) return
  emit('tap')
  if (key === 'back') typed.value = typed.value.slice(0, -1)
  else if (typed.value.length + key.length <= (props.big ? 12 : 4)) typed.value = (typed.value + key).replace(/^0+(?=\d)/, '')
}
function done() {
  if (value.value !== undefined && !props.disabled) emit('done', value.value)
}
function keys(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (/^\d$/.test(event.key)) type(event.key)
  else if (event.key === 'Backspace') type('back')
  else if (event.key === 'Enter') done()
  else return
  event.preventDefault()
}
onMounted(() => window.addEventListener('keydown', keys))
onBeforeUnmount(() => window.removeEventListener('keydown', keys))
</script>

<template>
  <div class="pad">
    <div class="top">
      <output aria-live="polite"><b>{{ value === undefined ? '?' : unit ? comma(value) : value }}</b><small>{{ words || unit }}</small></output>
      <Button :disabled="value === undefined || disabled" icon="mdi:check-bold" @click="done">That’s it</Button>
    </div>
    <div class="keys">
      <button v-for="key in ['1', '2', '3', '4', '5', '6', '7', '8', '9']" :key="key" :disabled="disabled" @click="type(key)">{{ key }}</button>
      <button v-if="big" :disabled="disabled" aria-label="Three zeros" @click="type('000')">000</button><span v-else />
      <button :disabled="disabled" @click="type('0')">0</button>
      <button :disabled="disabled" aria-label="Rub out" @click="type('back')"><Icon name="mdi:backspace-outline" /></button>
    </div>
  </div>
</template>

<style scoped>
.pad {
  display: grid;
  gap: 7px;
  width: 100%;
  max-width: 560px;
}
.top {
  display: flex;
  gap: 8px;
}
output {
  flex: 1;
  display: flex;
  align-items: baseline;
  gap: 0.5em;
  min-width: 0;
  padding: 6px 12px;
  background: #fff;
  border: 2px solid var(--color-ink);
  border-radius: 4px;
  overflow: hidden;
  white-space: nowrap;
}
output b {
  font: 400 clamp(21px, 3.6cqh, 34px)/1.3 var(--font-display);
  font-variant-numeric: tabular-nums;
}
small {
  font-size: 16px;
}
.keys {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.keys button {
  display: grid;
  place-items: center;
  min-height: clamp(44px, 7.4cqh, 66px);
  font: 400 clamp(19px, 3cqh, 28px)/1 var(--font-display);
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
  touch-action: manipulation;
}
.keys button:active {
  background: var(--color-sulphur);
}
@container (max-height: 420px) and (min-width: 560px) {
  .pad {
    max-width: none;
  }
  .keys {
    grid-template-columns: repeat(6, 1fr);
  }
}
</style>
