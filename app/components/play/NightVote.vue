<script setup lang="ts">
import { artOf, nightGames } from '~/catalog'
import { lot, misfit, RANDOM } from '~/utils/night'

/** Tonight's games with the votes on them. On a phone you vote; on the TV you pick at once. */
const { night, me, tv, vote, pick } = useNight()
const games = nightGames()
const here = computed(() => night.value?.guests.filter(({ on }) => on) ?? [])
const votersOf = (slug: string) => here.value.filter(guest => guest.vote === slug)
/** The first card: the server draws a game that fits. */
const random = computed(() => {
  const any = lot(games, here.value.length, !!night.value?.tv, night.value?.played.at(-1)).length
  return { game: RANDOM, voters: votersOf(RANDOM.slug), note: !any ? 'Nothing else fits' : here.value.length > 1 ? 'Fits all of you' : 'We pick one', shut: !night.value || !any, mine: me.value?.vote === RANDOM.slug }
})
const rows = computed(() => [random.value, ...games.map((game) => {
  const voters = votersOf(game.slug), why = misfit(game, Math.max(1, here.value.length), !!night.value?.tv)
  // The remote may pick a game before everybody is in.
  const note = why || (night.value?.played.at(-1) === game.slug ? 'Just played' : game.sharedScreen ? 'On the TV' : '')
  return { game, voters, note, shut: tv.value ? !night.value || (!game.sharedScreen && here.value.length > (game.maxPlayers)) : !!why, mine: me.value?.vote === game.slug }
})])
const most = computed(() => Math.max(0, ...rows.value.map(({ voters }) => voters.length)))
const grid = ref<HTMLElement>()
/** A remote control only has arrows. */
function move(event: KeyboardEvent) {
  const all = [...grid.value!.querySelectorAll('button')], i = all.indexOf(document.activeElement as HTMLButtonElement)
  if (i < 0) return
  const columns = all.filter(one => one.offsetTop === all[0]!.offsetTop).length
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key]
  if (!step) return
  event.preventDefault()
  for (let j = i + step; all[j]; j += step) if (!all[j]!.disabled) return all[j]!.focus()
}
// The cards of a TV open when the night does, and then the remote has to be on one.
watch(() => tv.value && !!night.value, (on) => {
  if (on && !grid.value?.contains(document.activeElement)) grid.value?.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true })
}, { immediate: import.meta.client, flush: 'post' })
</script>

<template>
  <div ref="grid" class="games" :class="{ tv }" role="group" aria-label="Choose the next game" @keydown="move">
    <button
      v-for="{ game, voters, note, shut, mine } in rows"
      :key="game.slug"
      :data-on="game.on"
      :style="{ '--ground': game.ground }"
      :class="{ mine, ahead: most && voters.length === most }"
      :disabled="shut"
      :aria-pressed="tv ? undefined : mine"
      @click="tv ? pick(game.slug) : vote(game.slug)"
    >
      <img :src="artOf(game)" alt="" width="320" height="180">
      <span class="name">
        <strong>{{ game.label }}</strong>
        <span v-if="'maxPlayers' in game" class="seats"><span class="sr-only">Up to </span>{{ game.maxPlayers }}<Icon name="mdi:account" /></span>
        <small v-if="note">{{ note }}</small>
      </span>
      <span v-if="voters.length" class="votes"><b><span class="sr-only">Votes: </span>{{ voters.length }}</b><span v-if="tv" class="who">{{ voters.map(({ name }) => name).join(', ') }}</span></span>
    </button>
  </div>
</template>

<style scoped>
.games {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 14px;
}
/* All of them on one screen: whoever holds the remote sees what there is. */
.games.tv {
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: min(0.9vw, 1.6vh);
}
button {
  position: relative;
  display: flex;
  flex-direction: column;
  text-align: left;
  background: var(--ground);
  color: var(--on);
  overflow: hidden;
  border: 3px solid var(--line);
  border-radius: 12px;
}
button:disabled {
  opacity: 0.45;
}
button:not(:disabled):is(:hover, :focus-visible),
.tv button:focus {
  outline: 4px solid var(--color-paper);
  outline-offset: 0;
}
.mine,
.ahead {
  border-color: var(--color-match);
}
img {
  width: 100%;
  height: auto;
}
.tv img {
  aspect-ratio: 16 / 7;
  object-fit: cover;
}
.name {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 1px 6px;
  padding: 7px 9px 8px;
  line-height: 1.15;
}
.tv .name {
  font-size: clamp(13px, 1.02vw, 2vh);
  padding: 0.3em 0.5em 0.35em;
}
.seats {
  display: inline-flex;
  align-items: center;
  gap: 0.15em;
  font-family: var(--font-display);
}
strong {
  font-family: var(--font-display);
  font-size: 0.92em;
  font-weight: 400;
  letter-spacing: -0.02em;
}
small {
  grid-column: 1 / -1;
  font-size: 0.94em;
  font-weight: 700;
}
.votes {
  position: absolute;
  top: 6px;
  right: 6px;
  display: flex;
  align-items: center;
  gap: 0.5em;
  max-width: calc(100% - 12px);
  background: var(--color-match);
  color: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 8px;
  padding: 1px 9px;
  font-size: 18px;
}
.tv .votes {
  font-size: clamp(16px, 1.3vw, 2.4vh);
}
.who {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
