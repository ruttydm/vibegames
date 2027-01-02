<script setup lang="ts">
import { cardOf, gamePath, playersOf, type Game } from '~/catalog'

/**
 * A game, everywhere on the site: its name and what it is, how many can play in the corner, and on the floor of its artwork how long
 * it takes and what people think of it. Everything follows the width of the card. The slot takes the place of the time and the stars.
 */
withDefaults(defineProps<{ game: Game; to?: string; heading?: 'h2' | 'h3' }>(), { to: undefined, heading: 'h3' })
</script>

<template>
  <NuxtLink :to="to ?? gamePath(game)" class="game-card" :data-on="game.on" :style="{ '--ground': game.ground }">
    <img :src="cardOf(game)" alt="" width="296" height="300" loading="lazy" decoding="async">
    <GameGlimpse :game="game" drifts />
    <span class="head">
      <span>
        <component :is="heading">{{ game.label }}</component>
        <span class="what">{{ game.what }}</span>
      </span>
      <span class="seats">
        <span class="sr-only">{{ playersOf(game) }}</span>
        <b aria-hidden="true">{{ game.world ? '∞' : game.maxPlayers }}</b>
        <Icon :name="game.minPlayers > 1 ? 'mdi:account-multiple' : 'mdi:account'" />
      </span>
    </span>
    <span class="foot"><slot><GameTime :game="game" /><GameStars :slug="game.slug" /></slot></span>
  </NuxtLink>
</template>

<style scoped>
.game-card {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  aspect-ratio: 4 / 5;
  min-width: 0;
  overflow: hidden;
  container-type: inline-size;
  color: var(--on);
  background: var(--ground);
  border: 2px solid var(--line);
  border-radius: 12px;
  transition: transform 0.2s cubic-bezier(0.2, 0.9, 0.3, 1.2);
}
.game-card:hover,
.game-card:focus-visible {
  transform: translateY(-6px) rotate(-1deg);
}
.game-card > img {
  position: absolute;
  inset: auto 0 0;
  width: 100%;
  height: auto;
}
/* Pictures of the game come under the name and over the artwork. */
.glimpse {
  top: 34%;
}
.head {
  position: relative;
  display: flex;
  justify-content: space-between;
  gap: 4cqw;
  padding: 6.5cqw 6.5cqw 0;
}
.head > :first-child {
  min-width: 0;
}
h2,
h3 {
  font-size: clamp(15px, 11.6cqw, 32px);
  line-height: 1.04;
}
.what {
  display: block;
  margin-top: 0.35em;
  font: 600 clamp(14px, 8.6cqw, 22px)/1.12 var(--font-label);
  text-wrap: balance;
}
.seats {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  font-size: clamp(20px, 14.5cqw, 42px);
}
.seats b {
  font: 400 1em/0.95 var(--font-display);
}
.seats .iconify {
  font-size: 0.86em;
}
.foot {
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  min-height: 27cqw;
  padding: 0 3cqw 3.4cqw 4cqw;
  font-size: clamp(14px, 8.6cqw, 22px);
}
.foot :deep(.time) {
  margin-bottom: 1cqw;
}
</style>
