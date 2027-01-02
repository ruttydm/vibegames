<script setup lang="ts">
import type { Shelf } from '~~/server/utils/achievements'
import { ACHIEVEMENTS } from '~/utils/achievements'
import { levelOf } from '~/utils/levels'

/** Your own page: your level, your achievements and what you played. Nobody else can see it. */
const { account, open, door } = useAccount()
const level = computed(() => levelOf(account.value?.sticks ?? 0))
const STICKS = 34
const shelf = shallowRef<Shelf>(), away = ref(false)
async function look() {
  const name = account.value?.name
  if (!name) return
  try {
    const mine = await $fetch<Shelf>('/api/shelf', { retry: 0 })
    if (account.value?.name === name) shelf.value = mine
  } catch {
    away.value = !shelf.value
  }
}
watch(account, (now, before) => {
  if (import.meta.server || now?.name === before?.name) return
  shelf.value = undefined
  away.value = false
  void look()
}, { immediate: true })
// A box that they open here can bring an achievement.
const { unboxing } = useFinds()
watch(unboxing, box => box || void look())

const { getAllGames } = useGames()
const games = getAllGames().length
/** What you have first, newest in front; then the ones you are on your way to. */
const album = computed(() => {
  const { got, have } = shelf.value!
  return ACHIEVEMENTS.map(one => ({ one, got: got[one.id], have: have[one.id], goal: one.goal === Infinity ? games : one.goal }))
    .map((place, i) => ({ ...place, i }))
    .sort((a, b) => (b.got ?? 0) - (a.got ?? 0) || a.i - b.i)
})
const earned = computed(() => album.value.filter(({ got }) => got).length)
const time = computed(() => {
  const minutes = Math.round((shelf.value?.seconds ?? 0) / 60), hours = Math.floor(minutes / 60)
  return hours > 99 ? `${hours} h` : hours ? `${hours} h ${minutes % 60}` : `${minutes} min`
})
usePageTheme('drawer')
useSiteMeta('Your page', 'Your own page on VibeGames. Only you can see it.')
useHead({ meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <ClientOnly>
    <div v-if="account" class="me">
      <div class="wrap top">
        <section class="box" :aria-label="`Level ${level.level}`">
          <div class="lid"><div class="framed"><span>Level</span><strong>{{ level.level }}</strong><h1>{{ account.name }}</h1></div></div>
          <span class="tray" aria-hidden="true"><MatchStick v-for="i in STICKS" :key="i" :class="{ none: i > Math.floor(level.have / level.need * STICKS) }" /></span>
          <p><span>{{ level.have }} of {{ level.need }} sticks</span><span>{{ level.need - level.have }} to level {{ level.level + 1 }}</span></p>
        </section>
        <div>
          <dl v-if="shelf" class="sums">
            <div><dd>{{ shelf.plays.toLocaleString('en') }}</dd><dt>{{ shelf.plays === 1 ? 'game played' : 'games played' }}</dt></div>
            <div><dd>{{ shelf.games }}</dd><dt>of {{ games }} games tried</dt></div>
            <div><dd>{{ time }}</dd><dt>at play</dt></div>
          </dl>
          <p class="how">Every game gives five sticks a minute, won or lost, and a few more for playing to the end, for winning and with real people. Others see your name, your level and the stamp you choose, never this page.</p>
        </div>
      </div>

      <section class="sheet" data-on="ink">
        <div class="wrap">
          <template v-if="shelf">
            <h2>Achievements</h2>
            <p>{{ earned }} of {{ album.length }}</p>
            <ul class="album"><AchievementCard v-for="{ one, got, have, goal } in album" :key="one.id" v-bind="{ one, got, have, goal }" /></ul>
            <MyPictures />
            <h2>Last played</h2>
            <LastPlays v-if="shelf.last.length" :plays="shelf.last" />
            <p v-else>Nothing yet. <NuxtLink to="/">Pick a game</NuxtLink>, and it shows up here after half a minute of play.</p>
          </template>
          <p v-else role="status">{{ away ? 'Your achievements and games are out of reach for a moment. They are safe; come back a little later.' : 'Looking up your games…' }}</p>
        </div>
      </section>

      <div class="wrap">
        <AccountKeys>We keep your username, your password and recovery code in a form nobody can read, the day you joined, where you are logged in, your achievements, your boxes, finds and stamp, and the games you played: which, when, how long, with how many people and how it went. Nothing else. Only you see this page.</AccountKeys>
      </div>
    </div>
    <section v-else class="wrap nobody">
      <h1>Nobody is logged in here</h1>
      <p>{{ open ? 'You can play everything without an account. With one you keep your name, your sticks, your achievements and what you find, on every phone and computer.' : 'Accounts are closed for a moment. You can still play everything.' }}</p>
      <div v-if="open" class="row">
        <Button icon="mdi:fire" @click="door = 'new'">Make an account</Button>
        <Button variant="line" @click="door = 'login'">Log in</Button>
      </div>
    </section>
  </ClientOnly>
</template>

<style scoped>
.top {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  align-items: center;
  gap: 32px clamp(32px, 6vw, 84px);
  padding-block: 24px 56px;
}
.box {
  width: 100%;
  max-width: 420px;
}
.lid {
  position: relative;
  z-index: 1;
  padding: 7px;
  text-align: center;
  color: var(--color-ink);
  background: var(--color-sulphur);
  border: 7px solid var(--color-paper);
  outline: 1.5px solid var(--color-ink);
}
.lid span {
  display: block;
  font: 600 20px/1.2 var(--font-label);
}
.lid strong {
  display: block;
  margin-block: 2px 8px;
  font: 400 clamp(84px, 9vw, 116px) / 1 var(--font-display);
  letter-spacing: -0.03em;
}
.lid h1 {
  font-size: clamp(24px, 2.4vw, 32px);
  overflow-wrap: anywhere;
}
.tray {
  display: flex;
  justify-content: center;
  height: 78px;
  margin-inline: 11px;
  padding: 26px 10px 0;
  overflow: hidden;
  background: linear-gradient(#0000004d, #0000 12px), var(--color-tray);
  border: solid var(--color-paper);
  border-width: 0 5px 6px;
  outline: 1.5px solid var(--color-ink);
}
.tray :deep(.match) {
  flex: 0 1 16px;
  min-width: 0;
  width: 0;
  height: 76px;
}
.tray .none {
  opacity: 0.2;
}
.box p {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0 16px;
  margin: 12px 12px 0;
  font: 600 18px/1.3 var(--font-label);
}
.sums {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 44px;
  margin-bottom: 26px;
}
.sums dd {
  margin: 0;
  font: 400 clamp(30px, 3.4vw, 46px) / 1.05 var(--font-display);
}
.how {
  max-width: 52ch;
}
.sheet {
  padding-block: 48px 60px;
  margin-bottom: 48px;
  color: var(--color-ink);
  background: var(--color-paper);
}
.sheet h2 {
  font-size: clamp(26px, 3vw, 38px);
}
.sheet a:not(li a) {
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 4px;
}
.album {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 28px 22px;
  margin-block: 22px 56px;
}
.sheet h2 + .plays {
  margin-top: 20px;
}
.me {
  padding-bottom: 64px;
}
.nobody {
  padding-block: 24px 64px;
}
.nobody h1 {
  margin-bottom: 32px;
  font-size: clamp(36px, 7vw, 84px);
}
.nobody p {
  max-width: 56ch;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 22px;
}
@media (max-width: 720px) {
  .top {
    grid-template-columns: minmax(0, 1fr);
    padding-block: 16px 36px;
  }
  .sums {
    gap: 12px 28px;
  }
}
@media (max-width: 500px) {
  .album {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 22px 14px;
  }
}
</style>
