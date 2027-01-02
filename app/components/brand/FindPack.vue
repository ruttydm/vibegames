<script setup lang="ts">
import { artOf, gameBySlug } from '~/catalog'

/** A pack with a find in it, in the colours of its game. Nobody has opened it yet; then the top comes off. */
const props = defineProps<{ game: string; open?: boolean; count?: number }>()
const from = computed(() => gameBySlug(props.game) ?? gameBySlug('snake')!)
</script>

<template>
  <span class="find-pack" :class="{ open }" :style="{ '--ground': from.ground }">
    <span class="top" />
    <span class="bag"><img :src="artOf(from)" alt="" width="320" height="180"></span>
    <b v-if="count && count > 1">×{{ count }}</b>
  </span>
</template>

<style scoped>
.find-pack {
  position: relative;
  display: block;
  flex: none;
  width: calc(var(--box, 132px) * 0.78);
  aspect-ratio: 0.86;
}
.top,
.bag {
  position: absolute;
  inset-inline: 0;
  background: var(--ground);
  border: 2px solid var(--color-ink);
}
.top {
  top: 0;
  height: 20%;
  background: repeating-linear-gradient(90deg, var(--color-paper) 0 4px, #c9d2de 4px 7px);
  border-radius: 3px 3px 0 0;
  transition: transform 0.38s cubic-bezier(0.2, 0.9, 0.3, 1.15), opacity 0.38s;
}
.bag {
  top: calc(20% - 2px);
  bottom: 0;
  display: grid;
  align-items: center;
  overflow: hidden;
  border-radius: 0 0 5px 5px;
}
img {
  display: block;
  width: 150%;
  max-width: none;
  height: auto;
  margin-left: -25%;
}
.open .top {
  transform: translate(26%, -90%) rotate(24deg);
  opacity: 0;
}
b {
  position: absolute;
  top: -8px;
  right: -14px;
  padding: 5px 7px;
  font: 400 15px/1 var(--font-display);
  color: var(--color-paper);
  background: var(--color-match);
  border: 2px solid var(--color-ink);
  border-radius: 6px;
}
</style>
