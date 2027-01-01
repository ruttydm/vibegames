<script setup lang="ts">
/** What somebody in this room wears beside their name, by their number in it. Nothing for a guest, and nothing to click. */
defineProps<{ id: number }>()
const worn = useWorn()
</script>

<template>
  <span v-if="worn[id]" class="worn"><LevelBadge :level="worn[id]!.level" /></span>
</template>

<style scoped>
.worn {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
</style>
