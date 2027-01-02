<script setup lang="ts">
import { endless, gameBySlug } from '~/catalog'
import type { Shelf } from '~~/server/utils/achievements'

/** What you played last, newest first. */
defineProps<{ plays: Shelf['last'] }>()
type Row = Shelf['last'][number]
const time = (seconds: number) => {
  const hours = Math.floor(seconds / 3600), minutes = Math.round(seconds / 60) % 60
  return hours ? `${hours} h ${minutes} min` : seconds < 60 ? `${seconds} s` : `${Math.round(seconds / 60)} min`
}
const when = (at: number) => {
  const day = (time: number) => new Date(time).toDateString()
  return day(at) === day(Date.now()) ? 'Today' : day(at) === day(Date.now() - 86400000) ? 'Yesterday' : new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
const how = ({ kind, people, ended, place, places, score }: Row) => [
  kind === 'public' ? 'Public match' : people > 1 ? `With ${people - 1} ${people === 2 ? 'other' : 'others'}` : 'Alone',
  ended === 'won' ? 'won' : ended === 'left' ? 'left early' : place && places && places > 2 ? `number ${place} of ${places}` : ended === 'lost' ? 'lost' : '',
  score !== null && ended === 'played' ? `${score.toLocaleString('en')} points` : ''
].filter(Boolean).join(', ')
</script>

<template>
  <ul class="plays">
    <li v-for="play in plays" :key="play.at">
      <NuxtLink :to="`/games/${play.game}`">
        <img :src="`/games/${play.game}/thumbnail.svg`" alt="" width="320" height="180" loading="lazy">
        <b>{{ gameBySlug(play.game)?.title ?? play.game }}</b>
      </NuxtLink>
      <span class="how">{{ endless(gameBySlug(play.game)) ? 'Alone' : how(play) }}</span>
      <span class="time">{{ when(play.at) }}, {{ time(play.seconds) }}</span>
      <span class="got"><template v-if="play.sticks">+{{ play.sticks }}<span class="sr-only"> sticks</span><MatchStick /></template></span>
    </li>
  </ul>
</template>

<style scoped>
li {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1.2fr) minmax(0, 1fr) 84px;
  align-items: center;
  gap: 4px 20px;
  padding-block: 10px;
  border-top: 2px solid var(--on);
}
li:last-child {
  border-bottom: 2px solid var(--on);
}
a {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 19px;
}
a:hover b {
  text-decoration: underline;
  text-underline-offset: 4px;
}
img {
  flex: none;
  width: 84px;
  height: auto;
  border: 3px solid var(--color-paper);
  outline: 1.5px solid var(--color-ink);
}
.got {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  font-weight: 700;
}
.got :deep(.match) {
  width: 7px;
  height: 30px;
}
@media (max-width: 720px) {
  li {
    grid-template-columns: 84px minmax(0, 1fr) auto;
    gap: 0 14px;
  }
  a {
    display: contents;
  }
  img {
    grid-row: 1 / 4;
  }
  .how,
  .time {
    grid-column: 2 / 4;
    line-height: 1.35;
  }
  .got {
    grid-column: 3;
    grid-row: 1;
  }
}
</style>
