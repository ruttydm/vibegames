<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const missing = computed(() => props.error.statusCode === 404)

usePageTheme('red')
useHead({ title: missing.value ? 'Nothing here | VibeGames' : 'Something broke | VibeGames' })
</script>

<template>
  <NuxtLayout>
    <div class="wrap lost">
      <div>
        <h1>{{ missing ? 'This card isn’t in the deck' : 'Somebody dropped the cards' }}</h1>
        <p v-if="missing">There’s no page at this address. The link may be old, or missing a letter.</p>
        <p v-else>Something went wrong on our side. Your saved games are safe. Try again, or pick another game.</p>
        <Button size="lg" icon="mdi:arrow-left" @click="clearError({ redirect: '/' })">Back to the games</Button>
      </div>
      <div class="lone" aria-hidden="true"><b>?</b><Icon name="mdi:account-question" /></div>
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
.lone {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  width: clamp(150px, 22vw, 290px);
  aspect-ratio: 4 / 5;
  padding: 18px 22px;
  font-size: clamp(60px, 9vw, 120px);
  color: var(--color-ink);
  background: var(--color-sulphur);
  border: 3px solid var(--color-ink);
  border-radius: 16px;
  transform: rotate(8deg);
}
.lone b {
  font: 400 1em/0.9 var(--font-display);
}
.lone .iconify {
  font-size: 0.55em;
}
@media (max-width: 760px) {
  .lost {
    grid-template-columns: 1fr;
  }
}
</style>
