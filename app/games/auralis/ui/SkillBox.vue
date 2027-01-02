<script setup lang="ts">
import { skillPicture } from '../play'

const props = defineProps<{ id: string }>()
const look = computed(() => {
  const at = skillPicture(props.id)
  return at ? { backgroundImage: `url(/games/auralis/art/${at.sheet}.webp)`, backgroundPosition: `${at.i % 3 * 50}% ${Math.floor(at.i / 3) * 50}%` } : {}
})
</script>

<template>
  <span class="skill" :style="look" />
</template>

<style scoped>
.skill {
  display: block;
  aspect-ratio: 1;
  background-color: #0d0805;
  background-size: 300% 300%;
}
</style>
