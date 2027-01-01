<script setup lang="ts">
import type { Game } from '~/types/game'
import { gamePath, playerRange } from '~/composables/useGames'

/** A game: printed sleeve on top, drawer sticking out below with one match per possible player. */
withDefaults(defineProps<{ game: Game; dim?: boolean; heading?: 'h2' | 'h3' }>(), { dim: false, heading: 'h2' })
</script>

<template>
  <NuxtLink :to="gamePath(game)" class="box" :class="{ dim }">
    <div class="sleeve" :data-on="game.on" :style="{ '--ground': game.ground }">
      <img :src="game.thumbnail" alt="" width="320" height="180">
      <div class="plate">
        <component :is="heading">{{ game.label }}</component>
        <span class="tagline">{{ game.tagline }}</span>
      </div>
      <span class="framed" />
    </div>
    <span class="drawer">
      <span class="facts"><b>{{ playerRange(game) }}</b>{{ game.company }}</span>
      <span class="sticks" :class="{ many: (game.maxPlayers || 1) > 4, full: (game.maxPlayers || 1) > 10, packed: (game.maxPlayers || 1) > 20 }"><MatchStick v-for="i in game.maxPlayers || 1" :key="i" /></span>
    </span>
  </NuxtLink>
</template>

<style scoped>
.box {
  position: relative;
  display: flex;
  flex-direction: column;
}
.sleeve {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  border: 7px solid var(--color-paper);
  background: var(--ground);
  color: var(--on);
  container-type: inline-size;
  box-shadow: 0 2px 0 #151a2e40;
  transition: transform 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.2);
}
.sleeve > .framed {
  position: absolute;
  inset: 5px;
  pointer-events: none;
}
img {
  display: block;
  width: 100%;
  height: auto;
}
.plate {
  display: block;
  padding: 2px 20px 21px;
  text-align: center;
}
.plate > :first-child {
  font-size: clamp(20px, 9.6cqw, 40px);
  white-space: nowrap;
}
.tagline {
  display: block;
  font: 500 clamp(15px, 5.4cqw, 20px)/1.2 var(--font-label);
  margin-top: 5px;
}
.drawer {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  height: 70px;
  margin-inline: 11px;
  padding-inline: 14px;
  background: linear-gradient(#0000004d, #0000 14px), var(--color-tray);
  border: solid #fdfaf0;
  border-width: 0 5px 7px;
  color: var(--color-ink);
  animation: open 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.15) backwards;
  animation-delay: calc(120ms + var(--i, 0) * 70ms);
  transition: transform 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.2);
}
.facts {
  align-self: center;
  font: 500 16px/1.15 var(--font-label);
}
.facts b {
  display: block;
  white-space: nowrap;
  font-size: 18px;
  font-weight: 750;
}
.sticks {
  display: flex;
  flex: none;
  gap: 2px;
  height: 64px;
  transform: rotate(180deg) translateY(8px);
}
.many {
  gap: 0;
}
.many .match {
  margin-inline: -2.5px;
}
.full .match {
  margin-inline: -4.8px;
}
.packed .match {
  margin-inline: -5.4px;
}
.box:hover .sleeve,
.box:focus-visible .sleeve {
  transform: translateY(-9px);
}
.box:hover .drawer,
.box:focus-visible .drawer {
  transform: translateY(5px);
}
.sleeve,
.drawer {
  will-change: transform;
}
/* A box that doesn't fit the party stays shut */
.dim:not(:hover, :focus-visible) .drawer {
  transform: translateY(-58px);
}
.dim .sleeve {
  filter: grayscale(1);
}
@keyframes open {
  from {
    transform: translateY(-64px);
  }
}
</style>
