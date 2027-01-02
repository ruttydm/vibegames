<script setup lang="ts">
import { gameBySlug } from '~/catalog'
import { loadPicture } from '~/finds/load'
import { PRICE, findArt, rarity, type Spot } from '~/utils/finds'

/** One picture from close by: what you found, and the shape of what is still out there. */
const id = String(useRoute().params.id)
const found = await loadPicture(id)
if (!found) throw createError({ statusCode: 404, statusMessage: 'Picture not found' })
const picture = found
usePageTheme(picture)
useSiteMeta(picture.title, `A picture of twelve finds on VibeGames. They come out of the packs that games bring.`)

const { account, open, door } = useAccount()
const { shelf, load, swap, choose, wear } = useFinds()
onMounted(load)
watch(account, load)

const mine = computed(() => shelf.value?.pictures.find(other => other.id === id))
const spots = computed<Spot[]>(() => mine.value?.finds ?? picture.finds.map(({ id, place }, i) => ({ id, place, rarity: rarity(i), have: false })))
const have = computed(() => spots.value.filter(({ have }) => have).map(({ id }) => id))
const complete = computed(() => have.value.length === 12)
const onTable = computed(() => shelf.value?.table === id)
const stamp = computed(() => spots.value.find(({ id }) => id === shelf.value?.stamp))
const from = computed(() => picture.games.map(game => gameBySlug(game)?.title).filter(Boolean).join(', '))

const wanted = ref<Spot>(), fresh = ref<string>(), earned = ref<string[]>([]), dressing = ref(false), busy = ref(false), problem = ref('')
const asking = computed({
  get: () => !!wanted.value,
  set: (on) => {
    if (!on) wanted.value = undefined
  }
})
async function run<T>(what: Promise<T | undefined>) {
  busy.value = true
  problem.value = ''
  const done = await what
  busy.value = false
  if (!done) problem.value = 'That didn’t work. Try again in a moment.'
  return done
}
async function buy() {
  const { id } = wanted.value!, done = await run(swap(id))
  wanted.value = undefined
  if (!done) return
  fresh.value = id
  earned.value = done.achievements
  document.querySelector('.frame')?.scrollIntoView({ block: 'center' })
}
async function dress(find: string | null) {
  await run(wear(find))
  dressing.value = false
}
</script>

<template>
  <div class="wrap picture">
    <NuxtLink v-if="account" to="/me" class="link back">All your pictures</NuxtLink>
    <header>
      <div>
        <h1>{{ picture.title }}</h1>
        <p v-if="complete">Complete. Twelve of twelve.</p>
        <p v-else>{{ have.length }} of 12. {{ from ? `Its finds come from packs of ${from}, or from any pack while it is on your table.` : 'Its finds come from packs of every game while it is on your table.' }}</p>
      </div>
      <ClientOnly>
        <div v-if="shelf" class="row">
          <Button v-if="complete" icon="mdi:sticker-emoji" @click="dressing = true">{{ stamp ? 'Change your stamp' : 'Wear its stamp' }}</Button>
          <p v-else-if="onTable" class="table"><Icon name="mdi:check-bold" /> On your table</p>
          <Button v-else icon="mdi:image-frame" :disabled="busy" @click="run(choose(id))">Put it on my table</Button>
        </div>
        <div v-else-if="!account && open" class="row"><Button icon="mdi:fire" @click="door = 'new'">Make an account to fill it</Button></div>
      </ClientOnly>
    </header>
    <p v-if="problem" role="alert">{{ problem }}</p>
    <div class="frame"><FindPicture :id="id" :title="picture.title" :have="have" :fresh="fresh" /></div>
    <NewAchievements :ids="earned" class="earned" />

    <ul>
      <li v-for="spot in spots" :key="spot.id" :class="{ missing: !spot.have }">
        <img :src="findArt(spot.id)" alt="" width="84" height="84" loading="lazy">
        <div>
          <b>{{ spot.have ? spot.name : 'Still out there' }}</b>
          <span>{{ spot.have ? spot.text : `${spot.rarity[0]!.toUpperCase() + spot.rarity.slice(1)}, ${spot.place}` }}</span>
          <FindKind v-if="spot.have && spot.rarity !== 'common'" :kind="spot.rarity" />
          <button v-if="!spot.have && shelf && shelf.spares >= PRICE" type="button" class="link" @click="wanted = spot">Swap three spares</button>
        </div>
      </li>
    </ul>

    <Dialog v-model="asking" title="Swap three spares">
      <div v-if="wanted && shelf" class="swap">
        <img :src="findArt(wanted.id)" alt="" width="120" height="120">
        <p>You have {{ shelf.spares }}. Three of them buy the find that is missing {{ wanted.place }}. Common or rare, the price is the same.</p>
        <div class="row">
          <Button icon="mdi:swap-horizontal" :disabled="busy" @click="buy">Swap for this one</Button>
          <Button variant="line" @click="asking = false">Keep them</Button>
        </div>
      </div>
    </Dialog>
    <Dialog v-model="dressing" title="A stamp beside your name">
      <p>Everybody you play with sees it, next to your level. It does nothing else.</p>
      <div class="stamps">
        <button v-for="spot in spots" :key="spot.id" type="button" :aria-label="spot.name" :aria-pressed="spot.id === shelf?.stamp" :disabled="busy" @click="dress(spot.id)"><img :src="findArt(spot.id)" alt="" width="76" height="76"></button>
      </div>
      <Button v-if="shelf?.stamp" variant="line" :disabled="busy" @click="dress(null)">Wear nothing</Button>
    </Dialog>
  </div>
</template>

<style scoped>
.picture {
  max-width: 1180px;
  padding-block: 12px 64px;
}
.back {
  display: inline-block;
  padding-block: 8px;
  font-weight: 700;
}
header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: end;
  gap: 16px 32px;
  margin-block: 8px 20px;
}
header > div:first-child {
  flex: 1 1 380px;
}
h1 {
  margin-bottom: 8px;
  font-size: clamp(32px, 6vw, 64px);
}
header p {
  max-width: 60ch;
  line-height: 1.35;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.table {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 48px;
  font-weight: 700;
}
.frame {
  border: 9px solid var(--color-paper);
  box-shadow: 0 0 0 2px var(--color-ink);
}
.earned {
  --soft: currentColor;
  margin-top: 16px;
}
ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr));
  gap: 18px 24px;
  margin-top: 30px;
}
li {
  display: grid;
  grid-template-columns: 84px 1fr;
  align-items: center;
  gap: 12px;
  line-height: 1.25;
}
li b,
li div > span:not(.kind) {
  display: block;
}
li .kind {
  margin-top: 6px;
}
li .link {
  padding-block: 6px;
  font-weight: 700;
}
.missing img,
.swap img {
  filter: brightness(0);
  opacity: 0.3;
}
[data-on='paper'] .missing img {
  filter: brightness(0) invert(1);
}
@media (prefers-color-scheme: dark) {
  .missing img,
  .swap img {
    filter: brightness(0) invert(1);
  }
}
.swap .row {
  margin-top: 20px;
}
.stamps {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin-block: 18px;
}
.stamps button {
  display: grid;
  place-items: center;
  padding: 6px;
  border: 2px solid transparent;
  border-radius: 4px;
}
.stamps button:hover {
  border-color: var(--on);
}
.stamps [aria-pressed='true'] {
  background: var(--color-sulphur);
  border-color: var(--color-ink);
}
@media (max-width: 600px) {
  .frame {
    border-width: 5px;
  }
}
</style>
