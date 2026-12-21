<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const missing = computed(() => props.error.statusCode === 404)

usePageTheme('match')
useHead({ title: missing.value ? 'Nothing in this box | VibeGames' : 'Something broke | VibeGames' })
</script>

<template>
  <NuxtLayout>
    <div class="wrap lost">
      <div>
        <h1>{{ missing ? 'Nothing left to strike' : 'That one didn’t light' }}</h1>
        <p v-if="missing">There’s no page at this address. The link may be old, or missing a letter.</p>
        <p v-else>Something went wrong on our side. Your saved games are safe. Try again, or pick another game.</p>
        <Button size="lg" icon="mdi:arrow-left" @click="clearError({ redirect: '/' })">Back to the games</Button>
      </div>
      <div class="tray" aria-hidden="true"><MatchStick color="#151a2e" /></div>
    </div>
  </NuxtLayout>
</template>

<style scoped>
.lost {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 48px;
  padding-block: 48px 96px;
}
h1 {
  font-size: clamp(42px, 7vw, 100px);
  max-width: 8em;
}
p {
  font-size: 21px;
  max-width: 40ch;
  margin: 20px 0 28px;
}
.tray {
  width: clamp(150px, 22vw, 300px);
  aspect-ratio: 2 / 3;
  position: relative;
  background: linear-gradient(#0005, #0000 30px), var(--color-tray);
  border: 14px solid var(--color-paper);
}
.tray .match {
  position: absolute;
  inset: 0;
  margin: auto;
  height: 62%;
  transform: rotate(14deg);
}
@media (max-width: 760px) {
  .lost {
    grid-template-columns: 1fr;
  }
}
</style>
