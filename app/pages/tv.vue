<script setup lang="ts">
const games = useGames().getMultiplayerGames()
const grid = ref<HTMLElement>()
usePageTheme('drawer')
useSiteMeta('Play on TV', 'Choose a game on the big screen, scan with your phones and play together.')

function move(event: KeyboardEvent) {
  const links = [...grid.value!.querySelectorAll('a')]
  const i = links.indexOf(document.activeElement as HTMLAnchorElement)
  if (i < 0) return
  const columns = links.filter(link => link.offsetTop === links[0]!.offsetTop).length
  const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key]
  if (!delta) return
  event.preventDefault()
  links[i + delta]?.focus()
}
onMounted(() => grid.value?.querySelector('a')?.focus({ preventScroll: true }))
</script>

<template>
  <div class="picker">
    <header>
      <h1>Play on TV</h1>
      <NuxtLink to="/">Exit <Icon name="mdi:close" /></NuxtLink>
    </header>
    <p>Pick a game. Scan the QR code on each phone to join.</p>
    <nav ref="grid" aria-label="Choose a TV game" @keydown="move">
      <NuxtLink
        v-for="game in games"
        :key="game.slug"
        :to="game.slug === 'party' ? '/party' : game.slug === 'pivot' ? '/games/pivot?play=1&tv=1' : '/games/' + game.slug + '?create=1&tv=1'"
        :data-on="game.on"
        :style="{ '--ground': game.ground }"
      >
        <img :src="game.thumbnail" alt="" width="320" height="180">
        <div>
          <strong>{{ game.label }}</strong>
          <span v-if="game.slug === 'pivot'"><Icon name="mdi:microphone" />2</span>
          <span v-else><Icon name="mdi:cellphone" />{{ ['asteroids', 'evosim', 'party'].includes(game.slug) ? 2 : 1 }}–{{ game.maxPlayers }}</span>
        </div>
      </NuxtLink>
    </nav>
  </div>
</template>

<style scoped>
.picker {
  width: min(91vw, 164vh);
  margin: auto;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding-block: 4vh;
}
header, nav div, header a, span {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: .3em;
}
h1 { font-size: clamp(32px, 6vw, 10vh) }
p, header a { font-size: clamp(18px, 2vw, 3.5vh) }
p { margin: 1vh 0 5vh }
nav {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: min(2vw, 3vh);
}
nav a {
  background: var(--ground);
  color: var(--on);
  border: min(.4vw, .7vh) solid var(--color-ink);
  box-shadow: .35vw .4vw var(--color-ink);
}
nav a:is(:hover, :focus) {
  outline: min(.65vw, 1vh) solid var(--color-paper);
  outline-offset: 0;
  transform: translateY(-.5vh);
}
img { width: 100%; height: auto }
nav div { padding: .5em; font-size: clamp(14px, 1.48vw, 2.5vh); line-height: 1.1 }
strong { font-family: var(--font-display); font-weight: 400 }
span { font-weight: 700; white-space: nowrap }
@media (max-aspect-ratio: 6/5), (max-width: 760px) {
  nav { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px }
  nav div { flex-wrap: wrap }
}
</style>
