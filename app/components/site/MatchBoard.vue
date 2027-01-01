<script setup lang="ts">
import { publicPath, type Matches, type PublicMatch } from '~/utils/matches'

/** The public matches that are about to start, in a few games at once. For whoever comes alone. */
withDefaults(defineProps<{ heading?: 'h1' | 'h2' }>(), { heading: 'h2' })
const { data } = await useFetch<Matches>('/api/matches')
const { matches, seconds } = useMatches(data)
const held = ref(false)
const shown = useShown(matches, held)
const best = computed(() => matches.value[0])
const { getGameBySlug } = useGames()
const look = (match: PublicMatch) => getGameBySlug(match.game)!
const crowd = (n: number) => n === 1 ? '1 person in' : `${n} people in`
const when = (match: PublicMatch) => {
  const left = seconds(match)
  return left === undefined ? 'playing now' : left ? `starts in ${left} s` : 'starting'
}

// A finger on the board holds everything in its place, and a moment longer for the tap itself.
let release: ReturnType<typeof setTimeout>
function hold(on: boolean) {
  clearTimeout(release)
  if (on) held.value = true
  else {
    release = setTimeout(() => {
      held.value = false
    }, 400)
  }
}
onBeforeUnmount(() => clearTimeout(release))
</script>

<template>
  <section class="board" data-on="paper" aria-labelledby="matches">
    <div class="wrap">
      <div class="go">
        <component :is="heading" id="matches">Alone? Jump into a match.</component>
        <p>A new match starts every 20 seconds or so. Computer players take the empty places, so it always goes ahead.</p>
        <Button size="lg" icon="mdi:fire" :to="publicPath(best?.game ?? 'snake')">Play now</Button>
        <p v-if="best" class="best">{{ look(best).label }}, {{ best.people ? crowd(best.people) : when(best) }}</p>
      </div>
      <TransitionGroup
        tag="ul" name="swap" aria-label="Public matches"
        @pointerenter="hold(true)" @pointerleave="hold(false)" @pointerdown="hold(true)" @pointerup="hold(false)" @pointercancel="hold(false)" @focusin="hold(true)" @focusout="hold(false)"
      >
        <li v-for="match in shown" :key="match.id">
          <NuxtLink :to="publicPath(match.game)" class="box" :class="{ busy: match.people }">
            <span class="label" :data-on="look(match).on" :style="{ '--ground': look(match).ground }">
              <img :src="look(match).thumbnail" alt="" width="320" height="180">
              <span class="words">
                <b>{{ look(match).label }}</b>
                <span class="about">{{ match.name }}, {{ match.about }}</span>
              </span>
              <span class="clock">
                <template v-if="seconds(match) === undefined"><b class="word">On now</b><span>jump in</span></template>
                <template v-else-if="seconds(match)"><b>{{ seconds(match) }}</b><span>seconds</span></template>
                <b v-else class="word">Go!</b>
              </span>
            </span>
            <span class="drawer">
              <MatchDrawer :size="match.size" :people="match.people" />
              <span class="who">{{ match.people ? crowd(match.people) : 'Nobody in yet' }}</span>
            </span>
          </NuxtLink>
        </li>
      </TransitionGroup>
    </div>
  </section>
</template>

<style scoped>
.board {
  background: var(--color-ink);
  color: var(--on);
}
.board > .wrap {
  display: grid;
  grid-template-columns: minmax(270px, 1fr) minmax(0, 2.6fr);
  align-items: center;
  gap: 24px clamp(24px, 3.4vw, 56px);
  padding-block: 28px 32px;
}
h1,
h2 {
  font-size: clamp(30px, 3vw, 46px);
}
.go > p {
  margin: 12px 0 18px;
}
.go > .best {
  min-height: 1.5em;
  margin: 10px 0 0;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
ul {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(12px, 1.6vw, 24px);
}
li {
  display: grid;
  container-type: inline-size;
}
.box {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.label {
  position: relative;
  z-index: 1;
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-rows: auto 1fr;
  align-items: center;
  border: 6px solid var(--color-paper);
  background: var(--ground);
  color: var(--on);
  transition: transform 0.2s;
}
.label img {
  grid-column: 1 / -1;
  width: 100%;
  height: auto;
}
.words {
  min-width: 0;
  padding: 8px 4px 12px 14px;
}
.words b {
  display: block;
  overflow: hidden;
  font: 400 clamp(15px, 6.3cqi, 24px)/1.25 var(--font-display);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.about {
  display: -webkit-box;
  height: 2.4em;
  margin-top: 4px;
  overflow: hidden;
  font: 500 17px/1.2 var(--font-label);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.clock {
  min-width: 76px;
  padding-right: 12px;
  font: 500 16px/1 var(--font-label);
  text-align: center;
}
.clock b {
  display: block;
  font: 400 clamp(30px, 2.8vw, 42px)/1.1 var(--font-display);
}
.clock .word {
  font-size: 19px;
  line-height: 1.3;
}
.drawer {
  display: block;
  margin-inline: 10px;
}
.drawer :deep(.tray) {
  border-bottom-width: 0;
}
.who {
  display: block;
  padding: 3px 10px;
  border: solid #fdfaf0;
  border-width: 0 5px 5px;
  background: #fdfaf0;
  color: var(--color-ink);
  font: 700 17px/1.4 var(--font-label);
  text-align: center;
}
.busy .who {
  background: var(--color-sulphur);
}
.box:hover .label,
.box:focus-visible .label {
  transform: translateY(-5px);
}
.swap-move {
  transition: transform 0.35s cubic-bezier(0.2, 0.9, 0.3, 1);
}
.swap-enter-active {
  transition: opacity 0.25s;
}
.swap-enter-from {
  opacity: 0;
}
/* The new one takes the place at once, so nothing below moves. */
.swap-leave-active {
  display: none;
}
@media (max-width: 1280px) {
  .board > .wrap {
    grid-template-columns: minmax(0, 1fr);
  }
  .go {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: 28px;
  }
  .go > p {
    grid-column: 1;
    margin-bottom: 0;
  }
  .go > .btn {
    grid-area: 1 / 2 / span 2;
    align-self: center;
  }
  .go > .best {
    grid-area: 3 / 2;
    margin-top: 0;
    text-align: center;
  }
}
@media (max-width: 860px) {
  .board > .wrap {
    gap: 16px;
    padding-block: 18px 22px;
  }
  .go {
    display: block;
  }
  .go > p {
    margin: 6px 0 12px;
  }
  .go > .btn {
    width: 100%;
  }
  .go > .best {
    margin: 6px 0 0;
  }
  ul {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }
  .label {
    grid-template-columns: clamp(76px, 27cqi, 160px) minmax(0, 1fr) auto;
    grid-template-rows: 1fr;
    border-width: 4px;
  }
  .label img {
    grid-column: auto;
    height: 100%;
    min-height: 74px;
    object-fit: cover;
  }
  .words {
    padding: 6px 4px 6px 12px;
  }
  .words b {
    font-size: clamp(16px, 5.3cqi, 22px);
  }
  .about {
    display: block;
    height: 1.2em;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .clock {
    min-width: 66px;
    padding-right: 8px;
  }
  .drawer {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 118px;
  }
  .drawer :deep(.tray) {
    --deep: 42px;
    padding-top: 20px;
    border-width: 0 0 5px 5px;
  }
  .who {
    display: grid;
    place-items: center;
    padding: 0 4px;
  }
}
</style>
