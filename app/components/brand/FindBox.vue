<script setup lang="ts">
import { artOf, gameBySlug } from '~/catalog'
/** A box with a find in it: the label of its game, and a drawer that nobody has opened yet. */
const props = defineProps<{ game: string; open?: boolean; count?: number }>()
const art = computed(() => artOf({ slug: gameBySlug(props.game) ? props.game : 'snake' }))
</script>

<template>
  <span class="find-box" :class="{ open }">
    <span class="tray" />
    <span class="sleeve"><img :src="art" alt="" width="320" height="180"></span>
    <b v-if="count && count > 1">×{{ count }}</b>
  </span>
</template>

<style scoped>
.find-box {
  position: relative;
  display: block;
  flex: none;
  width: var(--box, 132px);
  aspect-ratio: 1.42;
}
.sleeve {
  position: absolute;
  inset: 0 0 auto;
  border: calc(var(--box, 132px) * 0.035) solid var(--color-paper);
  box-shadow: 0 0 0 1.5px var(--color-ink);
  background: var(--color-paper);
  transition: transform 0.38s;
}
.sleeve img {
  display: block;
  width: 100%;
  height: auto;
}
.tray {
  position: absolute;
  inset: auto 5% 0;
  height: 60%;
  background: linear-gradient(#0000004d, #0000 30%), var(--color-tray);
  border: solid #fdfaf0;
  border-width: 0 calc(var(--box, 132px) * 0.035) calc(var(--box, 132px) * 0.045);
  box-shadow: 0 0 0 1.5px var(--color-ink);
  transition: transform 0.38s cubic-bezier(0.2, 0.9, 0.3, 1.15);
}
.open .sleeve {
  transform: translateY(-14%);
}
.open .tray {
  transform: translateY(42%);
}
b {
  position: absolute;
  top: -10px;
  right: -12px;
  padding: 5px 7px;
  font: 400 15px/1 var(--font-display);
  color: var(--color-paper);
  background: var(--color-match);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
</style>
