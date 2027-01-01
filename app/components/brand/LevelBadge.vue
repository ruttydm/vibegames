<script setup lang="ts">
/** A level. Its ink changes every ten levels. */
const props = defineProps<{ level: number }>()
const INKS = [['#ffcf21', '#151a2e'], ['#d92b1e', '#fdfaf0'], ['#0f7a46', '#fdfaf0'], ['#14508c', '#fdfaf0'], ['#5c1a3c', '#fdfaf0']] as const
const ink = computed(() => INKS[Math.min(INKS.length - 1, Math.floor(props.level / 10))]!)
</script>

<template>
  <svg class="level" role="img" :aria-label="`Level ${level}`" viewBox="0 0 44 32">
    <rect x="1" y="1" width="42" height="30" rx="2" fill="#fdfaf0" stroke="#151a2e" stroke-width="1.500" />
    <rect x="4" y="4" width="36" height="18" :fill="ink[0]" />
    <rect x="4" y="23.500" width="36" height="4.500" fill="#3b1d28" />
    <text x="22" y="18.600" text-anchor="middle" :font-size="level > 99 ? 13 : 15" :fill="ink[1]">{{ level }}</text>
  </svg>
</template>

<style scoped>
.level {
  flex: none;
  display: inline-block;
  width: auto;
  height: var(--level, 26px);
  vertical-align: middle;
}
text {
  font-family: var(--font-display);
}
</style>
