<script setup lang="ts">
import { gameBySlug } from '~/catalog'
import QRCode from 'qrcode'

const props = defineProps<{ code?: string; count: number; people?: { id: number; name: string }[]; inks?: string[]; tip?: string; problem?: string }>()
const game = gameBySlug(String(useRoute().params.slug))!
const { ticket } = useNight()
/** The code of the evening, or of this room alone */
const pass = computed(() => props.code ? ticket(props.code) : undefined)
const qr = ref('')
const address = ref('')
onMounted(() => {
  address.value = location.host + '/multiplayer'
  watch(() => pass.value?.path, async path => {
    qr.value = path ? await QRCode.toDataURL(location.origin + path, { width: 480, margin: 4 }) : ''
  }, { immediate: true })
})
</script>

<template>
  <div class="tv-lobby" :class="{ crowd: (people?.length ?? 0) > 8 }" :data-on="game.on" :style="{ '--ground': game.ground }">
    <section v-if="!code" class="lost">
      <p class="label"><Icon name="mdi:television" /> Shared screen</p>
      <h2>{{ game.label }}</h2>
      <p role="status">{{ problem || 'Opening the room…' }}</p>
      <Button v-if="problem" to="/tv" icon="mdi:television">Pick a game</Button>
    </section>
    <div v-else class="pair">
      <div class="ticket">
        <h2>Scan to play</h2>
        <img v-if="qr" :src="qr" alt="Scan with your phone to join this game">
        <strong>{{ pass?.code }}</strong>
        <p>Or enter this code at<br>{{ address }}</p>
      </div>
      <section>
        <p class="label"><Icon name="mdi:television" /> Shared screen</p>
        <h2>{{ game.label }}</h2>
        <p>{{ tip || 'Join on your phones. The first player can choose the settings and start the game.' }}</p>
        <h3 aria-live="polite">{{ count ? count + (count === 1 ? ' player' : ' players') + ' connected' : 'Waiting for phones…' }}</h3>
        <ul v-if="people?.length">
          <li v-for="(person, i) of people" :key="person.id">
            <i v-if="inks?.[i]" :style="{ background: inks[i] }" />{{ person.name }}<WornBy :id="person.id" />
          </li>
        </ul>
        <slot />
      </section>
    </div>
  </div>
</template>

<style scoped>
.tv-lobby {
  position:absolute; inset:0; z-index:6; overflow:auto; display:grid; background:var(--ground); color:var(--on); padding:4vh 5vw;
}
.pair { margin:auto; width:min(100%,1450px); display:grid;grid-template-columns: 2fr 3fr;gap:7vw;align-items:center }
.lost { margin:auto }
.lost .btn { margin-top:4vh }
.ticket { text-align:center; background:white; color:var(--color-ink); padding:3vh 1vw; transform:rotate(-2deg); border:5px solid; box-shadow:9px 10px 0 var(--color-ink); }
.ticket h2, h3 { font:400 clamp(24px, 3vw, 58px)/1.15 var(--font-display) }
.ticket img { display:block; margin:auto; width:min(39vh,100%) }
.ticket strong { font:400 clamp(23px,2.9vw,56px)/1.3 var(--font-code, var(--font-display)); letter-spacing:.03em; white-space:nowrap; user-select:all }
.ticket p {font-size:clamp(14px,1.3vw,25px);overflow-wrap:anywhere;margin-top:8px}
section h2 { font:400 clamp(44px,7vw,136px)/1 var(--font-display); margin:1.6vh 0 3vh }
section p { font-size:clamp(18px,2vw,38px);max-width:38ch;line-height:1.3 }
.label {display:flex;align-items:center;gap:.5em;font-weight:700}
h3 { margin:4vh 0 2vh }
ul {max-height:24vh;overflow:auto;display:flex;flex-wrap:wrap;gap:8px;margin-bottom:2vh}
li {display:flex;align-items:center;gap:8px;background:var(--color-ink);color:var(--color-paper);border-radius:24px;padding:6px 14px;font-size:clamp(16px,1.5vw,26px);overflow-wrap:anywhere}
i {width:15px;height:15px;border-radius:50%;border:1px solid white}
.crowd section h2 {font-size:clamp(40px,4.8vw,92px);margin-bottom:2vh}
.crowd h3 {margin-top:2.5vh}
.crowd li {padding-block:4px}
@media (max-aspect-ratio: 1/1) {
 .pair {grid-template-columns:1fr;gap:4vh}
 .ticket {width:min(90%,420px);margin:auto}
 .ticket img {width:min(26vh,100%)}
}
</style>
