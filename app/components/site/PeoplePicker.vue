<script setup lang="ts">
/** How many are playing? 0 means any, 5 means five or more. */
const people = defineModel<number>({ required: true })
defineProps<{ compact?: boolean }>()
const options = [1, 2, 3, 4, 5]
</script>

<template>
  <fieldset :class="{ compact }">
    <legend>How many are playing?</legend>
    <div class="row">
      <label v-for="n in options" :key="n" :class="{ on: people === n }">
        <input v-model="people" type="radio" name="people" :value="n" class="sr-only">
        <span class="sticks"><MatchStick v-for="i in n" :key="i" :lit="people === n && !compact" /></span>
        <span class="n">{{ n === 5 ? '5+' : n }}</span>
      </label>
      <button v-show="people" type="button" @click="people = 0">Show all</button>
    </div>
  </fieldset>
</template>

<style scoped>
legend {
  font-weight: 700;
  margin-bottom: 10px;
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: 8px;
}
label {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  min-width: 62px;
  padding: 12px 10px 7px;
  background: var(--color-tray);
  color: var(--color-ink);
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.15s;
}
label:hover {
  background: #86b6dc;
}
label.on {
  background: var(--color-ink);
  color: var(--color-paper);
}
label:has(:focus-visible) {
  outline: 3px solid var(--on);
  outline-offset: 3px;
}
.sticks {
  display: flex;
  gap: 2px;
  height: 46px;
}
.on .sticks {
  padding-top: 12px;
  animation: strike 0.25s;
}
@keyframes strike {
  from {
    transform: translateY(10px);
  }
}
.n {
  font: 400 20px/1 var(--font-display);
}
button {
  padding-inline: 10px;
  min-height: 44px;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 4px;
}
@media (max-width: 600px) {
  .row {
    gap: 6px;
  }
  label {
    flex: 1 1 auto;
    min-width: 0;
    padding-inline: 6px;
  }
  .sticks {
    gap: 1px;
  }
}
.compact label {
  flex-direction: row;
  align-items: center;
  justify-content: center;
  min-width: 52px;
  min-height: 48px;
  padding: 6px 12px;
}
.compact .sticks {
  display: none;
}
.compact legend {
  margin-bottom: 6px;
}
</style>
