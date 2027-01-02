<script setup lang="ts">
import { gameBySlug } from '~/catalog'
import { publicPath, type Matches } from '~/utils/matches'

/** The quickest way in: the public match that somebody who comes alone would get, and when it starts. */
const { data } = await useFetch<Matches>('/api/matches')
const { matches, seconds } = useMatches(data)
const best = computed(() => matches.value[0])
const when = computed(() => {
  if (!best.value) return ''
  const left = seconds(best.value), { people } = best.value
  return people ? people === 1 ? '1 person is in' : `${people} people are in` : left === undefined ? 'playing now' : left ? `starts in ${left} s` : 'starting now'
})
</script>

<template>
  <div class="now">
    <Button size="lg" icon="mdi:play" :to="publicPath(best?.game ?? 'snake')">Play now</Button>
    <p><template v-if="best"><i aria-hidden="true" /><b>{{ gameBySlug(best.game)!.label }}</b> {{ when }}</template></p>
  </div>
</template>

<style scoped>
.now {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 18px;
}
p {
  display: flex;
  align-items: center;
  gap: 0.4em;
  min-height: 1.5em;
  font-variant-numeric: tabular-nums;
}
i {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--accent);
}
@media (max-width: 560px) {
  .now {
    gap: 6px;
  }
  .now .btn {
    width: 100%;
    min-height: 54px;
  }
}
</style>
