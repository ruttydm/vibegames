<template>
  <div class="lobby">
    <div class="inner">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.lobby {
  display: grid;
  height: 100%;
  overflow-y: auto;
  padding: clamp(16px, 3cqw, 56px);
}
.inner {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: 32px clamp(24px, 4cqw, 64px);
  width: min(100%, var(--lobby-max, 1220px));
  margin: auto;
}
.inner > :deep(section:not(.ticket)) {
  display: grid;
  align-content: start;
  justify-items: start;
  gap: 18px;
}
.inner :deep(h2) {
  font-size: clamp(28px, 3cqw, 44px);
}
.inner :deep(h3) {
  font-size: 20px;
}
.inner :deep(.setting) {
  display: grid;
  gap: 8px;
  width: 100%;
}
.inner :deep(.choice) {
  display: flex;
  gap: 8px;
  width: 100%;
  margin-bottom: 4px;
}
.inner :deep(.choice button) {
  flex: 1;
  min-height: 48px;
  padding: 4px 8px;
  font-weight: 700;
  line-height: 1.15;
  border: 2px solid var(--on, var(--color-ink));
  border-radius: 4px;
}
.inner :deep(.choice [aria-pressed='true']) {
  color: var(--color-ink);
  background: var(--color-sulphur);
  box-shadow: inset 0 0 0 2px var(--color-ink);
}
.inner :deep(.rules p) {
  line-height: 1.4;
}
.inner :deep(.rules p b) {
  display: block;
  font: 400 1.1em/1.3 var(--font-display);
}
</style>
