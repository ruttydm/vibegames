<script setup lang="ts">
import GameGuide from '~/components/guide/GameGuide.vue'
import GuideCrumbs from '~/components/guide/GuideCrumbs.vue'
import FeverStage from '~/components/party/shared/FeverStage.vue'
import { loadGuide } from '~/guides/load'
import { gameBreadcrumbs } from '~/guides/render'
import { newYear, type Update } from '~/games/party/protocol'
const route = useRoute()
const catalog = useGames()
const game = catalog.getGameBySlug('party')!
const crumbs = gameBreadcrumbs(game, catalog.getAllCategories())
const { data: guide } = await useAsyncData('guide-party', () => loadGuide('party'))
const noindex = computed(() => route.query.host === '1')
usePageTheme(game)
useGameHead(game, guide, {
  noindex,
  fallbackTitle: 'Midnight Fever – New Year’s Eve party game for TV and phones',
  fallbackDescription: 'Turn your TV into a New Year’s Eve game show for 2 to 10 friends. Everyone joins with a phone.'
})
const busy = ref(false)
const error = ref('')
const now = ref(0)
let timer: ReturnType<typeof setInterval>
const atOnce = route.query.host === '1'
let socket: WebSocket | undefined
let timeout: ReturnType<typeof setTimeout>
onMounted(() => {
  now.value = Date.now()
  timer = setInterval(() => {
    now.value = Date.now()
  }, 1000)
  // A game night comes here to host.
  if (atOnce) host()
})
onBeforeUnmount(() => {
  clearInterval(timer)
  clearTimeout(timeout)
  socket?.close()
})
const countdown = computed(() => {
  const diff = Math.ceil((newYear(new Date(now.value)) - now.value) / 1000)
  if (diff <= 0) return ''
  return (
    (diff >= 86400 ? Math.floor(diff / 86400) + 'd ' : '') +
    [Math.floor(diff / 3600) % 24, Math.floor(diff / 60) % 60, diff % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':')
  )
})
function host() {
  busy.value = true
  error.value = ''
  const ws = new WebSocket(socketUrl('/_party'))
  socket = ws
  let ticket = ''
  function fail() {
    clearTimeout(timeout)
    error.value = 'The room didn’t open. Check your connection and try again.'
    busy.value = false
    ws.close()
  }
  timeout = setTimeout(fail, 8000)
  ws.onerror = fail
  ws.onopen = () => ws.send(JSON.stringify({ type: 'create', midnight: newYear(new Date()) }))
  ws.onmessage = (e) => {
    const data: Update = JSON.parse(e.data)
    if (data.error) return fail()
    if (data.ticket) ticket = data.ticket
    if (data.show) {
      clearTimeout(timeout)
      sessionStorage.setItem('fever-' + data.show.code + '-tv', ticket)
      navigateTo('/party/' + data.show.code, { replace: atOnce })
    }
  }
}
const rounds = [
  ['Hot Seat', 'One of you answers in secret. Everyone else guesses what they said.'],
  ['Fake News', 'Fill in the blank. The funniest line gets the votes.'],
  ['Bad Art', 'Draw the prompt on your phone and hope someone recognises it.'],
  ['Blind Drop', 'Hold the button and let go after exactly the right number of seconds.'],
  ['Last Toast', 'One closing line each, for double points.']
]
</script>

<template>
  <div>
    <section class="hero">
      <FeverStage hero class="show" />
      <div class="wrap">
        <div class="words">
          <GuideCrumbs :items="crumbs" />
          <h1>Midnight Fever</h1>
          <p class="about">{{ game.description }}</p>
          <div class="actions">
            <Button size="lg" icon="mdi:television-play" :disabled="busy" @click="host">{{ busy ? 'Opening room…' : 'Host on this screen' }}</Button>
          </div>
          <p v-if="error" class="problem" role="alert">{{ error }}</p>
          <p v-else-if="now && countdown" class="until"><b>{{ countdown }}</b> until midnight on New Year’s Eve</p>
        </div>
      </div>
    </section>

    <section class="inside" data-on="sheet">
      <div class="wrap cols">
        <div>
          <h2>Set it up in a minute</h2>
          <ol>
            <li><b>Open this page on your TV</b> or a laptop everyone can see, and host a room there.</li>
            <li><b>Scan the code with your phones.</b> Two to ten people can play, the host included.</li>
            <li><b>Start the show.</b> If you’re still playing at midnight, it stops the round and counts down with you.</li>
          </ol>
        </div>
        <div>
          <h2>Joining on a phone?</h2>
          <p class="hint">Type the four characters on the big screen.</p>
          <CodeForm example="7Q2B" />
        </div>
      </div>
      <div class="wrap programme">
        <div class="framed">
          <h2>Tonight’s programme</h2>
          <dl>
            <div v-for="[name, what] in rounds" :key="name">
              <dt>{{ name }}</dt>
              <dd>{{ what }}</dd>
            </div>
          </dl>
        </div>
      </div>
      <GameGuide :game="game" :guide="guide" />
      <MoreBoxes slug="party" />
    </section>
  </div>
</template>

<style scoped>
.hero {
  position: relative;
  overflow: hidden;
}
.show {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.hero .wrap {
  position: relative;
  display: grid;
  align-items: center;
  min-height: min(680px, calc(100dvh - 130px));
  padding-block: 24px 130px;
}
.words {
  width: 47%;
}
h1 {
  font-size: clamp(44px, 7.4vw, 116px);
  line-height: 0.98;
}
.about {
  font-size: clamp(19px, 1.5vw, 22px);
  margin: 20px 0 28px;
  max-width: 44ch;
}
.until,
.problem {
  margin-top: 20px;
}
.until b {
  color: var(--color-sulphur);
  font: 400 22px/1 var(--font-display);
  font-variant-numeric: tabular-nums;
  margin-right: 4px;
}
.problem {
  max-width: 44ch;
  background: var(--color-paper);
  color: var(--color-ink);
  border-left: 10px solid var(--color-match);
  padding: 12px 16px;
}
.inside {
  background: var(--shelf);
  color: var(--on);
  padding-block: 60px 72px;
}
h2 {
  font-size: clamp(26px, 2.4vw, 36px);
  margin-bottom: 16px;
}
.cols {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 48px clamp(32px, 7vw, 110px);
}
ol {
  counter-reset: step;
}
li {
  counter-increment: step;
  display: block;
  position: relative;
  padding: 14px 0 14px 56px;
  border-top: 2px solid var(--on);
}
li:last-child {
  border-bottom: 2px solid var(--on);
}
li::before {
  content: counter(step);
  position: absolute;
  left: 4px;
  top: 14px;
  font: 400 30px/1 var(--font-display);
}
.hint {
  margin-bottom: 18px;
}
.programme {
  margin-block: 56px 64px;
}
.programme .framed {
  background: var(--sheet);
  outline: 8px solid var(--sheet);
  outline-offset: -1px;
  padding: 18px clamp(4px, 2vw, 28px);
}
dl {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 20px 28px;
}
dt {
  font: 400 20px/1.2 var(--font-display);
  color: var(--violet);
  margin-bottom: 4px;
}
@media (max-width: 1100px) {
  dl {
    grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  }
}
@media (max-width: 860px) {
  .cols {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 759px) {
  .hero {
    display: flex;
    flex-direction: column-reverse;
  }
  .show {
    position: static;
    height: 330px;
  }
  .hero .wrap {
    min-height: 0;
    padding-block: 8px 24px;
  }
  .words {
    width: auto;
  }
  .hero .btn {
    width: 100%;
  }
}
</style>
