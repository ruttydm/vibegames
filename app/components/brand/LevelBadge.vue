<script setup lang="ts">
/** A level, on a small card. Its ink changes every ten levels. */
const props = defineProps<{ level: number }>()
const INKS = [['#ffcf21', '#151a2e'], ['#d92b1e', '#fdfaf0'], ['#0f7a46', '#fdfaf0'], ['#14508c', '#fdfaf0'], ['#5c1a3c', '#fdfaf0']] as const
const ink = computed(() => INKS[Math.min(INKS.length - 1, Math.floor(props.level / 10))]!)
</script>

<template>
  <svg class="level" role="img" :aria-label="`Level ${level}`" viewBox="0 0 30 32">
    <rect x="1.500" y="1.500" width="27" height="29" rx="5" :fill="ink[0]" stroke="#151a2e" stroke-width="2" />
    <text x="15" y="21.500" text-anchor="middle" :font-size="level > 99 ? 11 : 15" :fill="ink[1]">{{ level }}</text>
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
