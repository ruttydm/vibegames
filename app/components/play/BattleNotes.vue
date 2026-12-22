<script setup lang="ts">
/** What happened to you in a battle with others: gone, back, or beaten. */
withDefaults(defineProps<{ away: boolean; behind: number; relieved: boolean; lost: boolean; open: boolean; gone: string; yours: string; alone?: boolean }>(), { alone: false })
const emit = defineEmits<{ next: [] }>()
</script>

<template>
  <p v-if="away" class="note" role="status">The connection dropped. The computer plays for you while we get you back in…</p>
  <p v-else-if="behind" class="note" role="status">Catching up with the battle…</p>
  <div v-else-if="lost" class="note" data-on="paper" @pointerdown.stop>
    <p role="status">{{ gone }} {{ open ? 'Watch how it ends, or join the next battle.' : 'The battle goes on until one is left.' }}</p>
    <Button v-if="open || alone" :icon="open ? 'mdi:sword-cross' : 'mdi:replay'" @click="emit('next')">{{ open ? 'Next battle' : 'New round' }}</Button>
  </div>
  <p v-else-if="relieved" class="note" role="status">{{ yours }}</p>
</template>

<style scoped>
.note {
  position: absolute;
  top: 10px;
  left: 50%;
  translate: -50%;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 18px;
  width: max-content;
  max-width: calc(100% - 20px);
  padding: 8px 14px;
  background: var(--color-stage);
  color: var(--color-stage-text);
  border-radius: 4px;
  cursor: default;
}
</style>
