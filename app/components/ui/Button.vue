<script setup lang="ts">
import { NuxtLink } from '#components'

withDefaults(defineProps<{
  to?: string
  /** solid: the one main action. line: everything else. */
  variant?: 'solid' | 'line'
  size?: 'md' | 'lg'
  icon?: string
}>(), { to: undefined, variant: 'solid', size: 'md', icon: undefined })
</script>

<template>
  <component :is="to ? NuxtLink : 'button'" :to="to" :type="to ? undefined : 'button'" class="btn" :class="[variant, size]">
    <Icon v-if="icon" :name="icon" />
    <span><slot /></span>
  </component>
</template>

<style scoped>
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex: none;
  min-height: 48px;
  max-width: 100%;
  padding: 8px 20px;
  border: 2px solid var(--on);
  border-radius: 8px;
  font: 700 18px/1.15 var(--font-body);
  transition: transform 0.12s, background-color 0.15s, color 0.15s;
}
.btn:active:not(:disabled) {
  transform: translateY(2px);
}
.btn > .iconify {
  flex: none;
  font-size: 1.35em;
}
.solid {
  background: var(--on);
  color: var(--off);
}
.solid:hover:not(:disabled) {
  background: var(--color-sulphur);
  color: var(--color-ink);
}
.line {
  color: var(--on);
}
.line:hover:not(:disabled) {
  background: var(--on);
  color: var(--off);
}
.lg {
  min-height: 60px;
  padding-inline: 26px;
  font-size: 21px;
}
.btn:disabled {
  opacity: 0.65;
}
.solid:disabled {
  background: none;
  color: var(--on);
}
</style>
