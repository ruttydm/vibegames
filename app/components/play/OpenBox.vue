<script setup lang="ts">
import { PRICE, findArt, type Opened } from '~/utils/finds'

/** A box opens: it spins, the drawer slides out, and what was in it goes to its place in the picture. A tap skips the spin. */
const SPIN = 1000
const { shelf, unboxing, open: unpack, load } = useFinds()
const { playSfx } = useAudio()
const phase = ref<'spin' | 'out' | 'placed' | 'none' | 'lost'>('spin')
const box = ref<Opened>()
const game = ref('')
const row = ref<HTMLElement>()
let skip = () => {}
const open = computed({
  get: () => !!unboxing.value,
  set: (on) => {
    if (!on) unboxing.value = undefined
  }
})
const title = computed(() => ({
  spin: 'What’s in the box?', none: 'This box is empty', lost: 'The drawer is stuck', out: box.value?.name ?? '', placed: box.value?.title ?? ''
})[phase.value])
const picture = computed(() => shelf.value?.pictures.find(({ id }) => id === box.value?.picture))
const have = computed(() => picture.value?.finds.filter(({ have }) => have).map(({ id }) => id) ?? [])

async function spin(from: string) {
  game.value = from
  phase.value = 'spin'
  const pause = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : SPIN
  const [found] = await Promise.all([unpack(), new Promise<void>((done) => {
    skip = done
    setTimeout(done, pause)
  })])
  void load()
  if (!found || found === 'none') phase.value = found ?? 'lost'
  else {
    box.value = found
    phase.value = 'out'
    if (open.value) playSfx(found.rarity === 'rare' && !found.spare ? 'victory' : 'powerup')
  }
}
watch(unboxing, game => game && void spin(game))
// The button you need next is the one that Enter presses.
watch(phase, () => row.value?.querySelector('button')?.focus({ focusVisible: false } as FocusOptions), { flush: 'post' })
</script>

<template>
  <!-- The game behind this listens to the whole window. -->
  <Dialog v-model="open" :title="title" :wide="phase === 'placed'" @keydown.stop @keyup.stop>
    <div v-if="phase === 'placed' && box" class="frame"><FindPicture :id="box.picture" :title="box.title" :have="have" :fresh="box.find" /></div>
    <div v-else class="table" :class="phase" :data-on="picture && phase === 'out' ? picture.on : undefined" :style="{ '--ground': picture && phase === 'out' ? picture.ground : undefined }" @click="skip()">
      <FindBox :game="game" :open="phase === 'out'" />
      <img v-if="box && phase === 'out'" :src="findArt(box.find)" alt="" width="180" height="180">
    </div>

    <div class="said" role="status">
      <p v-if="phase === 'spin'" class="dim">Tap the box to skip this.</p>
      <p v-else-if="phase === 'none'">Maybe you opened it on another screen. Then the find is in its picture already.</p>
      <p v-else-if="phase === 'lost'">That didn’t get through. A box never gets lost: it waits on your own page.</p>
      <template v-else-if="box && phase === 'out'">
        <p>{{ box.text }} <FindKind :kind="box.rarity" /></p>
        <p v-if="box.spare" class="dim">You have this one already, so it’s a spare. {{ box.spares >= PRICE ? `You have ${box.spares}, and ${PRICE} buy any find you miss.` : `That makes ${box.spares} of the ${PRICE} that buy any find you miss.` }}</p>
      </template>
      <p v-else-if="box"><b>{{ box.have }} of 12.</b> {{ box.have === 12 ? 'The picture is complete, and now it moves. You can wear one of its finds beside your name.' : 'The holes show what is still out there.' }}</p>
      <NewAchievements v-if="box && phase === 'placed'" :ids="box.achievements" class="earned" />
    </div>

    <div v-if="phase !== 'spin'" ref="row" class="row">
      <Button v-if="phase === 'lost'" icon="mdi:replay" @click="spin(game)">Try again</Button>
      <Button v-else-if="box && phase === 'out' && !box.spare" icon="mdi:puzzle" @click="phase = 'placed'">Put it in the picture</Button>
      <Button v-else-if="box?.next" icon="mdi:package-variant" @click="spin(box.next)">Open the next one</Button>
      <Button v-if="phase === 'placed' && box?.have === 12" variant="line" :to="`/pictures/${box.picture}`" @click="open = false">See the picture</Button>
      <Button :variant="phase === 'out' && box && !box.spare || box?.next || phase === 'lost' ? 'line' : 'solid'" @click="open = false">{{ phase === 'none' || phase === 'lost' ? 'Close' : 'Done' }}</Button>
    </div>
  </Dialog>
</template>

<style scoped>
.table {
  --box: 190px;
  position: relative;
  display: grid;
  place-items: center;
  height: 290px;
  overflow: hidden;
  background: var(--ground, var(--color-drawer));
  border: 2px solid var(--color-ink);
  border-radius: 4px;
  transition: background-color 0.3s;
}
.spin :deep(.find-box) {
  animation: spin 1s cubic-bezier(0.3, 0.05, 0.2, 1);
}
.out :deep(.find-box) {
  translate: 0 128px;
  transition: translate 0.38s;
}
.table img {
  position: absolute;
  top: 14px;
  animation: rise 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.2) 0.12s backwards;
}
@keyframes spin {
  from {
    transform: rotate(-720deg);
  }
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(150px) scale(0.3);
  }
}
.frame {
  border: 5px solid var(--color-paper);
  box-shadow: 0 0 0 2px var(--color-ink);
}
.said {
  min-height: 62px;
  margin-top: 16px;
  line-height: 1.35;
}
.said p + p {
  margin-top: 6px;
}
.earned {
  --soft: var(--faint);
  margin-top: 12px;
}
.dim {
  color: var(--faint);
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
}
</style>
