<script setup lang="ts">
import { gameBySlug } from '~/catalog'
import { publicPath, type Matches, type PublicMatch } from '~/utils/matches'

/** The public matches that are about to start, in a few games at once. For whoever comes alone. */
const { data } = await useFetch<Matches>('/api/matches')
const { matches, seconds } = useMatches(data)
const held = ref(false)
const shown = useShown(matches, held)
const when = (match: PublicMatch) => {
  const left = seconds(match)
  return left === undefined ? 'On now' : left ? `${left} s` : 'Go!'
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
  <section class="board" aria-labelledby="matches">
    <div>
      <h2 id="matches">Alone? Jump into a match.</h2>
      <p>A new one starts every 20 seconds or so. Computer players take the empty places, so it always goes ahead.</p>
    </div>
    <TransitionGroup
      tag="ul" name="swap" aria-label="Public matches"
      @pointerenter="hold(true)" @pointerleave="hold(false)" @pointerdown="hold(true)" @pointerup="hold(false)" @pointercancel="hold(false)" @focusin="hold(true)" @focusout="hold(false)"
    >
      <li v-for="match in shown" :key="match.id">
        <GameCard :game="gameBySlug(match.game)!" :to="publicPath(match.game)">
          <span class="band"><b>{{ when(match) }}</b><span>{{ match.people ? `${match.people} of ${match.size} in` : `${match.size} places` }}</span></span>
        </GameCard>
      </li>
    </TransitionGroup>
  </section>
</template>

<style scoped>
.board {
  display: grid;
  grid-template-columns: minmax(240px, 1fr) minmax(0, 1.7fr);
  align-items: center;
  gap: 20px clamp(24px, 4vw, 72px);
}
h2 {
  font-size: clamp(26px, 2.6vw, 38px);
}
p {
  margin-top: 12px;
  max-width: 44ch;
}
ul {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(10px, 1.5vw, 22px);
}
.band {
  display: flex;
  flex-wrap: wrap;
  flex: 1;
  align-items: center;
  justify-content: space-between;
  gap: 0 8px;
  margin: 0 -3cqw -3.4cqw -4cqw;
  padding: 0.5em 0.75em;
  font: 700 0.94em/1.1 var(--font-label);
  font-variant-numeric: tabular-nums;
  color: var(--color-paper);
  background: var(--color-match);
  border-top: 2px solid var(--line);
}
.band b {
  font: 400 1.05em/1.1 var(--font-display);
}
.swap-enter-active,
.swap-leave-active,
.swap-move {
  transition: opacity 0.3s, transform 0.3s;
}
.swap-leave-active {
  position: absolute;
  width: calc((100% - 2 * clamp(10px, 1.5vw, 22px)) / 3);
}
.swap-enter-from,
.swap-leave-to {
  opacity: 0;
  transform: translateY(14px);
}
@media (max-width: 860px) {
  .board {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 480px) {
  ul {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  li:nth-child(3) {
    display: none;
  }
  .swap-leave-active {
    width: calc(50% - 5px);
  }
}
</style>
