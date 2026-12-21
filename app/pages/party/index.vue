<script setup lang="ts">
import FeverStage from '~/components/party/shared/FeverStage.vue'
import { newYear, type Update } from '~/games/party/protocol'
import '~/games/party/fever.css'
definePageMeta({ layout: false })
useSeoMeta({
  title: 'Midnight Fever • NYE Party | VibeGames',
  description: 'Turn your TV into a New Year’s Eve game show for 2–10 friends. Join with your phone.',
})
const join = ref(false)
const code = ref('')
const busy = ref(false)
const error = ref('')
const now = ref(0)
let timer: ReturnType<typeof setInterval>
let socket: WebSocket | undefined
let timeout: ReturnType<typeof setTimeout>
onMounted(() => {
  now.value = Date.now()
  timer = setInterval(() => {
    now.value = Date.now()
  }, 1000)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  clearTimeout(timeout)
  socket?.close()
})
const countdown = computed(() => {
  const diff = Math.ceil((newYear(new Date(now.value)) - now.value) / 1000)
  if (diff <= 0) return 'Happy New Year!'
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
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/_party')
  socket = ws
  let ticket = ''
  function fail() {
    clearTimeout(timeout)
    error.value = 'Couldn’t open a room. Try again.'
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
      navigateTo('/party/' + data.show.code)
    }
  }
}
function enter() {
  if (/^[a-z0-9]{4}$/i.test(code.value)) navigateTo('/party/' + code.value.toUpperCase() + '/play')
}
</script>
<template>
  <div class="fever marquee">
    <FeverStage hero />
    <header class="rail">
      <NuxtLink to="/" class="brand"><Icon name="mdi:arrow-left" /> VIBEGAMES</NuxtLink>
      <span class="stamp"><Icon name="mdi:clock-outline" /> {{ now ? countdown : 'Midnight' }}</span>
    </header>
    <main class="poster">
      <div class="wordmark">
        <h1>Midnight <span>Fever</span></h1>
      </div>
      <div class="kicker">✦ &nbsp; New Year’s Eve Party &nbsp; ✦</div>
      <p>One TV. 2–10 phones. Zero dignity.</p>
      <div v-if="!join" class="actions">
        <button class="hot" :disabled="busy" @click="host">
          <Icon name="mdi:television-play" />{{ busy ? 'Opening…' : 'Host on TV' }}
        </button>
        <button class="ice" :disabled="busy" @click="join = true">
          <Icon name="mdi:cellphone" />Join game
        </button>
      </div>
      <form v-else class="actions" @submit.prevent="enter">
        <button type="button" class="soft" aria-label="Back" @click="join = false">
          <Icon name="mdi:arrow-left" />
        </button>
        <input
          v-model.trim="code"
          maxlength="4"
          placeholder="CODE"
          aria-label="Room code"
          class="code-field"
          autocomplete="off"
          required
        >
        <button class="hot" :disabled="code.length !== 4">Join <Icon name="mdi:arrow-right" /></button>
      </form>
      <p v-if="error" role="alert">{{ error }}</p>
    </main>
  </div>
</template>
