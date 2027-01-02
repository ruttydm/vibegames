<script setup lang="ts">
withDefaults(defineProps<{
  label?: string
  problem?: string
  wide?: string
  side?: string
  sticky?: boolean
}>(), {
  label: 'Battle settings',
  problem: undefined,
  wide: '1200px',
  side: 'minmax(300px, 380px)',
  sticky: false
})
</script>

<template>
  <div class="setup" data-on="paper" :style="{ '--setup-wide': wide, '--setup-side': side }">
    <div class="den">
      <section class="orders" :class="{ sticky }" :aria-label="label">
        <slot />
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      </section>
      <slot name="side" />
    </div>
  </div>
</template>

<style scoped>
.setup {
  height: 100%;
  overflow-y: auto;
  color: var(--color-stage-text);
}
.den {
  display: grid;
  grid-template-columns: var(--setup-side) minmax(0, 1fr);
  gap: 32px clamp(28px, 4vw, 64px);
  max-width: var(--setup-wide);
  margin-inline: auto;
  padding: clamp(18px, 3vw, 40px) max(16px, env(safe-area-inset-right)) 40px max(16px, env(safe-area-inset-left));
}
.orders.sticky {
  position: sticky;
  top: clamp(18px, 3vw, 40px);
  align-self: start;
}
.problem {
  background: var(--color-paper);
  color: var(--color-ink);
  border-left: 10px solid var(--color-match);
  padding: 10px 14px;
}
.setup :deep(:where(h2)) {
  font-size: clamp(28px, 3vw, 42px);
}
.setup :deep(:where(.tip)) {
  margin-top: 10px;
  color: var(--color-stage-dim);
}
.orders :deep(:where(fieldset)) {
  margin-top: 20px;
}
.setup :deep(:where(fieldset .tip)) {
  margin-top: 0;
}
.setup :deep(:where(legend)) {
  font-weight: 700;
  margin-bottom: 8px;
}
.setup :deep(:where(.dial)) {
  display: flex;
  align-items: center;
  gap: 14px;
}
.setup :deep(:where(.dial input)) {
  flex: 1;
  min-width: 0;
  height: 44px;
  accent-color: var(--color-sulphur);
}
.setup :deep(:where(.dial output)) {
  min-width: 2ch;
  text-align: right;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.setup :deep(:where(.chips)) {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.setup :deep(:where(.chips label)) {
  position: relative;
}
.setup :deep(:where(.chips input, .fields input)) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
.setup :deep(:where(.chips span)) {
  display: grid;
  place-items: center;
  min-height: 44px;
  padding-inline: 16px;
  border: 2px solid var(--color-stage-line);
  border-radius: 4px;
}
.setup :deep(:where(.chips input:checked + span)) {
  border-color: var(--color-sulphur);
  color: var(--color-sulphur);
}
.setup :deep(:where(.chips input:focus-visible + span, .fields input:focus-visible + svg, .fields input:focus-visible + img)) {
  outline: 3px solid var(--color-sulphur);
  outline-offset: 2px;
}
.setup :deep(:where(.go)) {
  display: grid;
  gap: 10px;
  margin: 24px 0 12px;
}
.setup :deep(:where(.fields)) {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  align-content: start;
  gap: 18px 16px;
}
.setup :deep(:where(.fields legend)) {
  grid-column: 1 / -1;
}
.setup :deep(:where(.fields label)) {
  position: relative;
}
.setup :deep(:where(.fields svg, .fields img)) {
  display: block;
  width: 100%;
  border: 3px solid var(--color-stage-line);
  border-radius: 4px;
}
.setup :deep(:where(.fields label:hover svg, .fields label:hover img)) {
  border-color: var(--color-stage-dim);
}
.setup :deep(:where(.fields input:checked + svg, .fields input:checked + img)) {
  border-color: var(--color-sulphur);
}
.setup :deep(:where(.fields input:checked ~ b)) {
  color: var(--color-sulphur);
}
@media (max-width: 760px) {
  .den {
    grid-template-columns: minmax(0, 1fr);
  }
  .orders.sticky {
    position: static;
  }
  .setup :deep(:where(.fields)) {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
