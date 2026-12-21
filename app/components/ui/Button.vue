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
    <span v-if="icon" class="strike" :class="{ striker: variant === 'solid' }"><Icon :name="icon" /></span>
    <span class="text"><slot /></span>
  </component>
</template>

<style scoped>
.btn {
  display: inline-flex;
  align-items: stretch;
  min-height: 48px;
  border-radius: 4px;
  overflow: hidden;
  flex: none;
  max-width: 100%;
  font: 700 18px/1.15 var(--font-body);
  text-align: left;
  transition: transform 0.12s;
}
.btn:active:not(:disabled) {
  transform: translateY(2px);
}
.solid {
  background: var(--on);
  color: var(--off);
}
.line {
  border: 2px solid var(--on);
  color: var(--on);
}
.line:hover:not(:disabled) {
  background: var(--on);
  color: var(--off);
}
.lg {
  min-height: 64px;
  font-size: 22px;
}
.strike {
  display: grid;
  place-items: center;
  flex: none;
  width: 48px;
  font-size: 24px;
  color: var(--color-paper);
  transition: background-color 0.15s, color 0.15s;
}
.line .strike {
  color: inherit;
  margin-right: -14px;
  width: 46px;
}
.lg .strike {
  width: 64px;
  font-size: 34px;
}
.solid:hover:not(:disabled) .strike,
.solid:focus-visible .strike {
  background-color: var(--color-match);
  color: var(--color-sulphur);
}
.text {
  display: flex;
  align-items: center;
  padding: 10px 20px;
}
.lg .text {
  padding-inline: 24px 28px;
}
.btn:disabled {
  opacity: 0.65;
}
.solid:disabled {
  background: none;
  color: var(--on);
  box-shadow: inset 0 0 0 2px var(--on);
}
.solid:disabled .strike {
  background: none;
  color: inherit;
}
</style>
