<script setup lang="ts">
import { artOf, type Achievement } from '~/utils/achievements'

/** One achievement: a label in your album, or the empty place where it goes. */
defineProps<{ one: Achievement; /** When they got it */ got?: number; /** So many of its goal so far */ have?: number; goal?: number }>()
const day = (at: number) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
</script>

<template>
  <li class="achievement" :class="{ open: !got }">
    <span class="sleeve">
      <img v-if="got" :src="artOf(one)" alt="" width="320" height="180" loading="lazy">
      <span v-else class="pic"><img :src="artOf(one)" alt="" width="320" height="180" loading="lazy"><span v-if="goal && goal > 1" class="far"><b>{{ have ?? 0 }}</b> of {{ goal }}</span></span>
      <b class="name">{{ one.name }}</b>
    </span>
    <span class="how">{{ one.how }}</span>
    <span v-if="got" class="day">{{ day(got) }}</span>
    <span v-else class="sr-only">You don’t have this one yet.</span>
  </li>
</template>

<style scoped>
.achievement {
  min-width: 0;
}
.sleeve {
  display: block;
  padding: 6px 6px 0;
  text-align: center;
  color: var(--color-ink);
  background: var(--color-paper);
  outline: 1.5px solid var(--color-ink);
}
img,
.pic {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 9;
}
.pic {
  display: grid;
  place-content: center;
}
.pic {
  position: relative;
}
/* What it will look like */
.pic img {
  position: absolute;
  inset: 0;
  filter: grayscale(1);
  opacity: 0.2;
}
.far {
  position: relative;
  padding: 6px 10px;
  background: var(--color-paper);
  border-radius: 4px;
}
.pic b {
  font: 400 26px/1 var(--font-display);
}
.name {
  display: grid;
  align-items: center;
  min-height: 48px;
  padding: 4px 2px;
  font: 400 16px/1.1 var(--font-display);
  text-wrap: balance;
}
.open .sleeve {
  color: inherit;
  background: none;
  outline: 2px dashed currentColor;
  outline-offset: -2px;
}
.how,
.day {
  display: block;
  margin-top: 8px;
  font: 500 17px/1.25 var(--font-label);
}
.day {
  margin-top: 2px;
}
</style>
