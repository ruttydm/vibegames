<script setup lang="ts">
import { gamePath } from '~/composables/useGames'
import { PUBLIC, type NextBattle } from '~/games/battle'

/** The public match that is about to start, on any page. */
const { data: next } = await useFetch<NextBattle>('/api/next')
const game = computed(() => useGames().getGameBySlug(next.value?.game ?? 'liquidwar')!)
const starts = ref(0)
const left = useCountdown(starts)
let timer: ReturnType<typeof setInterval>

async function look() {
  if (document.hidden) return
  try {
    next.value = await $fetch<NextBattle>('/api/next')
    starts.value = next.value.starts === null ? 0 : Date.now() + next.value.starts
  } catch {
    next.value = undefined
  }
}
onMounted(() => {
  void look()
  timer = setInterval(look, 4000)
  document.addEventListener('visibilitychange', look)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', look)
})
</script>

<template>
  <section class="next" :data-on="game.on" :style="{ '--ground': game.ground }" aria-labelledby="next-match">
    <div class="wrap">
      <img :src="game.thumbnail" alt="" width="320" height="180">
      <div class="what">
        <h2 id="next-match">Next battle{{ next ? ': ' + next.name : '' }}</h2>
        <p>
          <template v-if="next">{{ next.title }}, {{ next.about }}. </template>
          <template v-if="next && starts"><b>{{ next.people }} {{ next.people === 1 ? 'player' : 'players' }} in, starts in {{ left }} s</b></template>
          <template v-else>Anyone can join. The last one standing wins.</template>
        </p>
      </div>
      <Button :to="`${gamePath(game)}?join=${PUBLIC}`" icon="mdi:sword-cross">Join the battle</Button>
    </div>
  </section>
</template>

<style scoped>
.next {
  background: var(--ground);
  color: var(--on);
}
.wrap {
  display: flex;
  align-items: center;
  gap: 14px 24px;
  min-height: 92px;
}
img {
  align-self: stretch;
  width: auto;
  height: 92px;
}
.what {
  flex: 1;
  min-width: 0;
}
h2 {
  font-size: clamp(20px, 2vw, 28px);
}
p {
  font-size: 18px;
  font-variant-numeric: tabular-nums;
}
@media (max-width: 760px) {
  img {
    display: none;
  }
  .wrap {
    flex-wrap: wrap;
    padding-block: 14px 16px;
  }
  .what {
    flex-basis: 100%;
    min-height: 78px;
  }
  .btn {
    width: 100%;
  }
}
</style>
