<script setup lang="ts">
/** What happened to you in a battle with others: gone, back, or beaten. */
withDefaults(defineProps<{ away: boolean; behind: number; relieved: boolean; lost: boolean; open: boolean; gone: string; yours: string; alone?: boolean }>(), { alone: false })
const emit = defineEmits<{ next: [] }>()
</script>

<template>
  <p v-if="away" class="note" role="status">The connection dropped. The computer plays for you while we get you back in…</p>
  <p v-else-if="behind" class="note" role="status">Catching up with the battle…</p>
  <div v-else-if="lost" class="note" data-on="paper" @pointerdown.stop>
    <p role="status">{{ gone }} {{ open ? 'Watch how it ends, or go on to the next match.' : 'The battle goes on until one is left.' }}</p>
    <NextUp v-if="open" small />
    <Button v-else-if="alone" icon="mdi:replay" @click="emit('next')">New round</Button>
    <!-- Many go on from here and never see the result. -->
    <RateGame slim />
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
  --star: var(--color-sulphur);
  border-radius: 4px;
  cursor: default;
}
/* The words of a rating open below it; what is beside it stays where it is. */
div.note {
  align-items: start;
}
@media (min-width: 900px) {
  div.note > p {
    display: flex;
    align-items: center;
    min-height: 48px;
  }
}
</style>
