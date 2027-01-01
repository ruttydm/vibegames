<script setup lang="ts">
import QRCode from 'qrcode'
import { roomPath } from '~/utils/rooms'

/** The TV of a game night: one code for the evening, who is in, and the vote. */
const route = useRoute()
const { night, tv, active, problem, left, ticket, host, leave } = useNight()
const { windowed, fill } = useBigScreen()
const full = ref(false)
const qr = ref(''), address = ref('')
const game = computed(() => useGames().getGameBySlug(night.value?.game ?? ''))
const here = computed(() => night.value?.guests.filter(({ on }) => on) ?? [])
const word = computed(() => {
  if (!night.value) return problem.value || 'Opening your game night…'
  if (night.value.phase === 'next') return 'This one won. Get ready…'
  if (night.value.phase === 'play') return night.value.room ? 'You are playing this on your own screens. This TV is back for the next game.' : 'Opening the room…'
  return left.value ? `Counting the votes in ${left.value}` : here.value.length ? 'Vote on your phone, or pick one here.' : 'Scan the code once. You stay together for every game.'
})
const sync = () => {
  full.value = !!document.fullscreenElement
}
usePageTheme('drawer')
useSiteMeta('Play on TV', 'One code on the big screen for the whole evening. Scan once to vote with your phones, or play PIVOT! with a shared mic.')

onMounted(() => {
  const code = typeof route.query.join === 'string' ? route.query.join.toUpperCase() : undefined
  // A phone that is already in a game night doesn't turn into a TV.
  if (active.value && !tv.value) return navigateTo(`/night/${night.value?.code ?? ''}`, { replace: true })
  if (!active.value || (code && night.value?.code !== code)) host(code)
  address.value = location.host + '/multiplayer'
  sync()
  document.addEventListener('fullscreenchange', sync)
})
onBeforeUnmount(() => document.removeEventListener('fullscreenchange', sync))
watch(() => night.value?.code, async (code) => {
  if (code) qr.value = await QRCode.toDataURL(location.origin + ticket(code).path, { width: 480, margin: 3 })
}, { immediate: import.meta.client })

/** Somewhere they are already playing: this screen takes the place of the TV there, or only watches. */
const code = ref(''), wrong = ref(false)
function change() {
  const path = roomPath(code.value)
  wrong.value = !path || !/^\/night\/|\/(asteroids|snake|liquidwar|waterloo|mudcrowns|overthetop|treadlightly)\?/.test(path)
  if (wrong.value) return
  if (path!.startsWith('/night/')) host(code.value.trim().toUpperCase())
  else {
    leave()
    return navigateTo(path + '&tv=1')
  }
  code.value = ''
}
</script>

<template>
  <div class="evening">
    <TvGuide v-if="windowed && !full" @full="fill" />
    <div class="picker">
      <aside>
        <div class="ticket">
          <h2>Scan once</h2>
          <img v-if="qr" :src="qr" alt="Scan with your phone to join this game night" width="480" height="480">
          <strong>{{ night?.code ?? '…' }}</strong>
          <p>or type it at<br>{{ address }}</p>
        </div>
        <ul v-if="night?.guests.length" aria-label="Who is here">
          <li v-for="guest in night.guests" :key="guest.id" :class="{ gone: !guest.on }"><Icon v-if="guest.vote" name="mdi:check-bold" />{{ guest.name }}</li>
        </ul>
      </aside>
      <section>
        <header>
          <h1>{{ game?.title ?? 'What’s next?' }}</h1>
          <NuxtLink to="/" @click="leave">Exit <Icon name="mdi:close" /></NuxtLink>
        </header>
        <p role="status">
          {{ word }}
          <NuxtLink v-if="!game && !here.length" to="/games/pivot?play=1&tv=1" @click="leave">
            <Icon name="mdi:microphone" /> <u>Play PIVOT!</u> Two players, one shared mic, no phones.
          </NuxtLink>
        </p>
        <div v-if="game" class="winner">
          <img :src="game.thumbnail" alt="" width="320" height="180">
          <NightNext big />
        </div>
        <NightVote v-else />
        <form v-if="!game && !here.length" novalidate @submit.prevent="change">
          <label for="watch">Already playing? Type that code</label>
          <input id="watch" v-model="code" class="text-field" maxlength="12" placeholder="PLAY-7Q2B" autocomplete="off" autocapitalize="characters" spellcheck="false" :aria-invalid="wrong" :aria-describedby="wrong ? 'watch-error' : undefined" @input="wrong = false">
          <Button type="submit" variant="line" icon="mdi:television-play">Show it</Button>
          <p v-if="wrong" id="watch-error" role="alert">Type the code of a game night, or of a room of Snake, Liquid War, Waterloo, Mud & Crowns or Asteroids.</p>
        </form>
      </section>
    </div>
  </div>
</template>

<style scoped>
.evening {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}
.picker {
  flex: 1;
  width: 94vw;
  margin: auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 3.4fr);
  align-items: center;
  gap: 3vw;
  padding-block: 3vh;
}
.ticket {
  text-align: center;
  background: white;
  color: var(--color-ink);
  padding: 2vh 0.8vw;
  border: 5px solid;
  box-shadow: 7px 8px 0 var(--color-ink);
}
.ticket h2 {
  font-size: clamp(22px, 2.1vw, 4vh);
}
.ticket img {
  display: block;
  margin: 1vh auto;
  width: min(100%, 38vh);
  height: auto;
}
.ticket strong {
  display: block;
  font: 400 clamp(20px, 2.1vw, 4vh)/1.2 var(--font-display);
  white-space: nowrap;
  user-select: all;
}
.ticket p {
  font-size: clamp(14px, 1.15vw, 2.2vh);
  overflow-wrap: anywhere;
}
aside ul {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4em;
  margin-top: 3.5vh;
  max-height: 26vh;
  overflow: hidden;
  font-size: clamp(16px, 1.25vw, 2.4vh);
}
li {
  display: flex;
  align-items: center;
  gap: 0.3em;
  background: var(--color-ink);
  color: var(--color-paper);
  border-radius: 4px;
  padding: 0.2em 0.6em;
  font-weight: 700;
  overflow-wrap: anywhere;
}
.gone {
  opacity: 0.6;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1em;
}
h1 {
  font-size: clamp(32px, 4.6vw, 8vh);
}
section > p,
header a {
  font-size: clamp(18px, 1.7vw, 3vh);
}
header a {
  display: flex;
  align-items: center;
  gap: 0.3em;
}
section > p {
  margin-block: 0.4vh 2vh;
  min-height: 1.5em;
}
.winner img {
  display: block;
  width: min(100%, 100vh);
  height: auto;
  margin-bottom: 3vh;
  border: 8px solid var(--color-ink);
}
form {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-top: 2vh;
}
label {
  font-size: clamp(16px, 1.3vw, 2.4vh);
  font-weight: 700;
}
.text-field {
  width: 9em;
  text-transform: uppercase;
}
form p {
  flex-basis: 100%;
}
@media (max-aspect-ratio: 6/5), (max-width: 760px) {
  .picker {
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
  }
  .ticket {
    width: min(100%, 340px);
    margin-inline: auto;
  }
  .games.tv {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
