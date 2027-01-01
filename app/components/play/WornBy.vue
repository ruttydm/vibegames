<script setup lang="ts">
import { findArt } from '~/utils/finds'

/** What somebody in this room wears beside their name, by their number in it. Nothing for a guest, and nothing to click. */
defineProps<{ id: number }>()
const worn = useWorn()
</script>

<template>
  <span v-if="worn[id]" class="worn"><LevelBadge :level="worn[id]!.level" /><img v-if="worn[id]!.stamp" :src="findArt(worn[id]!.stamp!)" alt="" width="34" height="34"></span>
</template>

<style scoped>
.worn {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
img {
  margin-block: -6px;
}
</style>
