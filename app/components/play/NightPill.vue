<script setup lang="ts">
import { gameBySlug } from '~/catalog'
/** On the rest of the site, while your game night goes on without you. */
const { night, home } = useNight()
const route = useRoute()
const game = computed(() => night.value?.phase === 'play' ? gameBySlug(night.value.game)?.label : undefined)
</script>

<template>
  <aside v-if="night && route.path !== home" class="pill" data-on="paper" aria-label="Your game night">
    <p>Your game night is still on{{ game ? `: ${game}` : '' }}.</p>
    <Button :to="home" icon="mdi:arrow-right">Back to it</Button>
  </aside>
</template>

<style scoped>
.pill {
  position: fixed;
  z-index: 8;
  inset: auto 12px max(12px, env(safe-area-inset-bottom));
  margin-inline: auto;
  width: fit-content;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 20px;
  padding: 10px 10px 10px 18px;
  background: var(--color-stage);
  color: var(--color-stage-text);
  border-radius: 4px;
  font-weight: 700;
}
</style>
