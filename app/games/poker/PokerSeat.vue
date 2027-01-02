<script setup lang="ts">
import type { Player } from './engine'
import type { chair } from './look'
import PokerCard from './PokerCard.vue'
import PokerChip from './PokerChip.vue'

/** Somebody else at the table: their cards, their name and chips, and what they did last. The table says how wide (`--seat`, `--card`). */
const props = defineProps<{
  player: Player
  look: ReturnType<typeof chair>
  turn: boolean
  won: boolean
  dealer: boolean
  /** At the showdown: what they had */
  hand?: string
  /** During an all-in, in percent */
  chance?: number
  /** The part of their time that is left */
  time?: number
  /** The cards that won */
  lit: Set<number>
  /** No room to say what they did */
  quiet: boolean
}>()
const word = computed(() => {
  const { player, hand, turn } = props
  return hand ?? (player.state === 'out' && player.place ? 'Out' : !player.online ? 'Gone for a moment' : player.last ?? (turn ? 'Thinking…' : ''))
})
</script>

<template>
  <div class="seat" :class="{ turn, won, gone: player.state === 'folded' || player.state === 'out', away: !player.online || player.away }">
    <div class="cards" :style="{ '--n': Math.max(2, player.cards.length) }">
      <PokerCard v-for="(card, i) in player.cards" :key="i" :card="card" :lit="card !== null && lit.has(card)" :dim="!!lit.size && card !== null && !lit.has(card)" :style="{ animationDelay: `${i * 60}ms` }" />
    </div>
    <div class="plate" :style="{ '--ink': look.ink }">
      <PokerChip class="face" :ink="look.ink" :on="look.on" :name="player.name" />
      <b>{{ player.name }}</b>
      <span class="has">{{ player.stack }}<span class="sr-only"> chips</span></span>
      <i v-if="dealer" class="dealer" title="Dealer">D</i>
      <span v-if="chance !== undefined" class="chance">{{ chance }}%</span>
      <span v-if="time !== undefined" class="time"><i :style="{ transform: `scaleX(${time})` }" /></span>
    </div>
    <p v-if="word && !quiet" class="last" :class="{ all: player.state === 'allin' && !hand }">{{ word }}</p>
  </div>
</template>

<style scoped>
.seat {
  position: absolute;
  z-index: 1;
  display: grid;
  justify-items: center;
  width: var(--seat);
  translate: -50% -50%;
}
.cards {
  display: flex;
  justify-content: center;
  height: calc(var(--card) * 1.22);
}
/* However many there are, they stay within the chair. */
.cards > * + * {
  margin-left: min(var(--card) * -0.16, (var(--seat) - 10px - var(--card)) / (var(--n) - 1) - var(--card));
}
.plate {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 0.5em;
  width: 100%;
  padding: 0.3em 0.6em 0.35em 0.35em;
  font-size: clamp(15px, 1.4cqw, 25px);
  line-height: 1.2;
  background: var(--panel);
  border: 2px solid var(--color-ink);
  border-radius: 10px;
}
.face {
  grid-row: 1 / 3;
  align-self: center;
  font-size: 2.35em;
}
.plate > b {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.has {
  font: 400 1em/1.15 var(--font-display);
  font-variant-numeric: tabular-nums;
}
.turn .plate {
  outline: 4px solid var(--color-sulphur);
  outline-offset: -1px;
}
.won .plate {
  color: var(--color-ink);
  background: var(--color-sulphur);
  animation: cheer 0.5s ease-in-out 3;
}
@keyframes cheer {
  50% {
    transform: translateY(-5px);
  }
}
.gone .plate {
  color: var(--dim);
}
.gone .face {
  opacity: 0.4;
}
.dealer {
  position: absolute;
  right: -0.5em;
  top: -0.7em;
  display: grid;
  place-items: center;
  width: 1.65em;
  height: 1.65em;
  font: 400 0.85em/1 var(--font-display);
  color: var(--color-ink);
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 50%;
}
.chance {
  position: absolute;
  left: -0.5em;
  top: -0.9em;
  padding: 0.15em 0.45em;
  font: 400 0.95em/1.2 var(--font-display);
  color: var(--color-ink);
  background: var(--color-sulphur);
  border: 2px solid var(--color-ink);
  border-radius: 8px;
}
.time {
  position: absolute;
  inset: auto 8px 2px;
  height: 4px;
  overflow: hidden;
  background: var(--edge);
  border-radius: 2px;
}
.time i {
  display: block;
  height: 100%;
  background: var(--color-sulphur);
  transform-origin: left;
  transition: transform 0.25s linear;
}
.last {
  position: absolute;
  top: 100%;
  max-width: calc(var(--seat) * 1.15);
  margin-top: 4px;
  padding: 0.1em 0.5em 0.15em;
  font: 600 clamp(14px, 1.2cqw, 21px)/1.2 var(--font-label);
  text-align: center;
  color: var(--color-paper);
  background: #0a4d2d;
  border-radius: 6px;
}
.last.all {
  background: var(--color-match);
}

.tall .cards {
  height: calc(var(--card) * 1.15);
}
.tall .plate {
  column-gap: 5px;
  padding: 3px 5px 4px 4px;
}
/* Name and chips on one line, and the colour is the edge of the plate. */
.slim .plate {
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 5px;
  padding-inline: 6px;
  border-left: 7px solid var(--ink);
}
.slim .face {
  display: none;
}
.slim .has {
  font-size: 0.95em;
}
.tall.crowd .last {
  margin-top: 1px;
}
</style>
