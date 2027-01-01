<script setup lang="ts">
/** After a public match: straight into another one, in one tap. */
defineProps<{ small?: boolean }>()
const here = String(useRoute().params.slug)
const { getGameBySlug } = useGames()
const { matches, seconds, look, go } = useMatches()
// Not a place in the match you just left.
const pick = () => matches.value.find(({ game, starts }) => starts !== null || game !== here)
const best = computed(pick)
const left = computed(() => best.value && seconds(best.value))
const busy = ref(false)
async function next() {
  busy.value = true
  if (!best.value) await look()
  await go(pick()?.game ?? here, true)
  busy.value = false
}
</script>

<template>
  <Button class="next" icon="mdi:fire" :disabled="busy" @click="next">
    Next match<template v-if="best">: {{ getGameBySlug(best.game)?.label }}<small>{{ best.people ? best.people === 1 ? '1 person in' : `${best.people} people in` : left ? `in ${left} s` : 'now' }}</small></template>
  </Button>
  <Button v-if="!small && best?.game !== here" variant="line" icon="mdi:replay" :disabled="busy" @click="go(here, true)">{{ getGameBySlug(here)?.label }} again</Button>
</template>

<style scoped>
small {
  display: inline-block;
  min-width: 4.4em;
  margin-left: 0.5em;
  font-size: 16px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
</style>
