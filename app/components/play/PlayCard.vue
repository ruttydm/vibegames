<script setup lang="ts">
/** Message over a game board: ready, paused, or `over`: finished, with the way on and the stars. */
defineProps<{ title: string; over?: boolean }>()
const el = ref<HTMLElement>()
onMounted(() => el.value?.querySelector<HTMLElement>('.actions button')?.focus({ focusVisible: false } as FocusOptions))
</script>

<template>
  <div ref="el" class="veil" data-on="paper">
    <div class="card" role="group" :aria-label="title">
      <h2>{{ title }}</h2>
      <slot />
      <div class="actions"><slot name="actions" /><NightNext v-if="over" big /></div>
      <RateGame v-if="over" center />
    </div>
  </div>
</template>

<style scoped>
.veil {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: grid;
  place-items: safe center;
  overflow-y: auto;
  padding: 12px;
  background: #10131fb8;
  text-align: center;
  color: var(--color-stage-text);
  --star: var(--color-sulphur);
}
.card {
  max-width: 460px;
}
h2 {
  font-size: clamp(26px, 5cqw, 52px);
  margin-bottom: 0.3em;
}
.card :deep(p) {
  font-size: clamp(16px, 2.4cqw, 20px);
  line-height: 1.35;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 22px;
}
@media (max-width: 600px) {
  .actions {
    margin-top: 12px;
  }
}
</style>
