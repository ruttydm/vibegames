<script setup lang="ts">
import { artOf } from '~/catalog'

/** A phone or laptop in a game night: say who you are once, then vote. */
const route = useRoute()
const code = computed(() => String(route.params.code ?? '').toUpperCase())
const { night, you, me, active, opening, problem, left, start, join, leave, visit, rename } = useNight()
const { playerName, known, initPlayer, setPlayerName } = usePlayer()
const { copied, invite } = useInvite()
const { roomy, open } = useBigScreen()
const name = ref('')
const inside = computed(() => !!night.value && (!code.value || night.value.code === code.value))
const { game, title, shown, news } = useWinner()
const host = ref('')

usePageTheme('sulphur')
useSiteMeta('Game night', 'One code for the whole evening. Everybody joins once, plays along on their own phone and votes for the next game.')
useHead({ meta: [{ name: 'robots', content: 'noindex, follow' }] })
onMounted(() => {
  initPlayer()
  name.value = playerName.value
  host.value = location.host
})
watch(() => night.value?.code, (now) => {
  if (now && now !== code.value) void navigateTo(`/night/${now}`, { replace: true })
}, { immediate: import.meta.client })

function enter() {
  setPlayerName(name.value)
  if (code.value) join(code.value)
  else start()
}
function save() {
  setPlayerName(name.value)
  rename()
}
function quit() {
  leave()
  return navigateTo('/multiplayer')
}
const share = () => invite('Join our game night', `${location.origin}/night/${night.value!.code}`)
</script>

<template>
  <div class="wrap night">
    <form v-if="!inside" class="door" @submit.prevent="enter">
      <h1>{{ code ? 'Join the game night' : 'Start a game night' }}</h1>
      <p>{{ code ? 'You only do this once. After that your screen goes along from game to game.' : 'You get one code for the whole evening. Everybody joins once, and you vote for every next game together.' }}</p>
      <p v-if="known" class="you">You are <b>{{ playerName }}</b>.</p>
      <label v-else for="night-name">Your name</label>
      <div class="row">
        <input v-if="!known" id="night-name" v-model.trim="name" class="text-field" maxlength="20" autocomplete="off" required>
        <Button type="submit" icon="mdi:login" :disabled="opening || active">{{ opening || active ? 'One moment…' : code ? 'Join' : 'Start' }}</Button>
      </div>
      <p v-if="problem" role="alert"><b>{{ problem }}</b></p>
    </form>

    <template v-else-if="night">
      <header>
        <div>
          <p class="label">Game night</p>
          <p class="code">{{ night.code }}</p>
        </div>
        <div class="tools">
          <Button variant="line" :icon="copied ? 'mdi:check' : 'mdi:link-variant'" @click="share">{{ copied ? 'Link copied' : 'Invite' }}</Button>
          <Button v-if="roomy && !night.tv" variant="line" icon="mdi:television" @click="open">Add a TV</Button>
        </div>
      </header>

      <section v-if="night.phase === 'vote'">
        <h1>What’s next?</h1>
        <p role="status">{{ left ? `Your vote counts for ${left} more ${left === 1 ? 'second' : 'seconds'}.` : 'Tap a game to vote. The clock starts with the first vote.' }}</p>
        <NightVote />
      </section>
      <section v-else class="now">
        <img v-if="shown" :src="artOf(shown)" alt="" width="320" height="180">
        <div>
          <h1>{{ title }}</h1>
          <p role="status">{{ night.phase === 'next' ? news : night.room ? 'This game is on.' : game?.sharedScreen ? 'Playing on the TV. Put your phone down — or vote for the next game when you’re ready.' : 'Opening the room…' }}</p>
          <Button v-if="night.phase === 'play' && night.room" size="lg" icon="mdi:play" @click="visit">Join in</Button>
          <NightNext big />
        </div>
      </section>

      <section class="crew">
        <div>
          <h2>Who’s here</h2>
          <ul>
            <li v-for="guest in night.guests" :key="guest.id" :class="{ gone: !guest.on }">
              <Icon v-if="guest.vote || guest.done" name="mdi:check-bold" /> {{ guest.name }}{{ guest.id === you ? ' (you)' : '' }}<span v-if="!guest.on">, away</span>
            </li>
          </ul>
          <p v-if="!night.tv && !roomy">Want it on a TV? Open <b>{{ host }}/tv</b> there and type the code.</p>
        </div>
        <form v-if="!known" @submit.prevent="save">
          <label for="night-rename">Your name</label>
          <div class="row">
            <input id="night-rename" v-model.trim="name" class="text-field" maxlength="20" autocomplete="off" required>
            <Button type="submit" variant="line" :disabled="name === me?.name">Save</Button>
          </div>
        </form>
      </section>
      <Button variant="line" icon="mdi:exit-run" @click="quit">Leave the game night</Button>
    </template>
  </div>
</template>

<style scoped>
.night {
  padding-block: 24px 56px;
}
h1 {
  font-size: clamp(34px, 6vw, 84px);
}
p {
  font-size: 18px;
}
label {
  display: block;
  font-weight: 700;
  margin-bottom: 6px;
}
.door {
  max-width: 640px;
  padding-block: 4vh;
}
.door p {
  margin-block: 14px 24px;
  max-width: 50ch;
}
.row {
  display: flex;
  gap: 10px;
  max-width: 440px;
}
.text-field {
  min-width: 0;
}
header {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 12px 24px;
  margin-bottom: 26px;
}
.label {
  font-weight: 700;
}
.code {
  font: 400 clamp(30px, 4vw, 48px)/1.1 var(--font-display);
  user-select: all;
}
.tools {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
section > p {
  margin-block: 6px 18px;
}
.now {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
  align-items: center;
  gap: 24px clamp(24px, 5vw, 70px);
}
.now img {
  width: 100%;
  height: auto;
  border: 6px solid var(--on);
}
.now div {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.now h1,
.now p {
  flex-basis: 100%;
}
.crew {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px clamp(24px, 5vw, 70px);
  margin-block: 40px 28px;
}
.crew h2 {
  font-size: 26px;
  margin-bottom: 10px;
}
.crew ul {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.crew ul + p {
  margin-top: 14px;
}
.crew li {
  background: var(--tag);
  color: var(--color-paper);
  border-radius: 4px;
  padding: 5px 12px;
  overflow-wrap: anywhere;
}
.gone {
  opacity: 0.7;
}
@media (max-width: 760px) {
  .now,
  .crew {
    grid-template-columns: minmax(0, 1fr);
  }
  .night {
    padding-block: 12px 40px;
  }
}
</style>
