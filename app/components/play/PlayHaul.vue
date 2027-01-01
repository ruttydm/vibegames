<script setup lang="ts">
import { levelOf } from '~/utils/levels'

/**
 * What a play brought, above the buttons of a result: sticks and your level, and under that the rest. It is there together
 * with the result and never changes its height, so no button moves when the answer of the server comes in.
 * A shared TV never shows it, and a play of under half a minute brings nothing.
 */
const props = defineProps<{ /** Only the play of this game */ game?: string; center?: boolean }>()
const STICKS = 34
const route = useRoute()
const { haul: last, waiting, found } = usePlays()
const { account, open, door } = useAccount()
const { shelf, unboxing, load } = useFinds()
const shared = computed(() => route.query.tv === '1' && route.query.play !== '1')
const haul = computed(() => shared.value || (props.game && last.value?.play.game !== props.game) ? undefined : last.value)

const time = (seconds: number) => {
  const hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds / 60) % 60
  return hours ? `${hours} h ${minutes} min` : minutes ? `${minutes} min ${seconds % 60} s` : `${seconds} s`
}
const why = computed(() => {
  const { worth, play } = haul.value!
  return [
    [worth.time, time(play.seconds)], [worth.end, 'playing to the end'], [worth.win, 'winning'], [worth.people, 'playing with real people']
  ].filter(([sticks]) => sticks) as [number, string][]
})
const level = computed(() => {
  const { before, got } = haul.value!
  if (before === undefined) return
  const was = levelOf(before), now = levelOf(before + got), up = now.level > was.level
  const share = (sticks: number) => Math.round(sticks / now.need * STICKS), all = Math.min(STICKS, Math.max(share(now.have), got && now.have ? 1 : 0))
  const old = up ? 0 : Math.min(share(was.have), got ? all - 1 : all)
  return { ...now, up, old, all }
})
/** Boxes of this play, or of everything from before when they just made an account. Once you opened them they make room. */
const joined = ref(false)
watch(account, async (now, before) => {
  if (!now || before || !haul.value) return
  await load()
  joined.value = true
})
const boxes = computed(() => {
  const brought = haul.value?.settled?.boxes
  return shelf.value && (brought || joined.value) ? shelf.value.boxes : Array.from({ length: brought ?? 0 }, () => haul.value!.play.game)
})
// An older answer knows nothing of the box that just came.
watch(() => haul.value?.settled, settled => settled?.boxes && void load(), { immediate: true })
</script>

<template>
  <section v-if="haul" class="haul" :class="{ center }" data-on="paper" aria-label="What you earned">
    <p class="sum" role="status">
      <LevelBadge v-if="level" :level="level.level" />
      <b>+{{ haul.got }} {{ haul.got === 1 ? 'stick' : 'sticks' }}</b>
      <span v-if="level">{{ level.up ? `Level ${level.level}!` : `${level.have} of ${level.need} to level ${level.level + 1}` }}</span>
    </p>
    <span v-if="level" class="tray" aria-hidden="true"><MatchStick v-for="i in STICKS" :key="i" :lit="i > level.old && i <= level.all" :class="{ none: i > level.all }" /></span>
    <!-- One row of a fixed height: first where the sticks come from, and instead of that what else this play brought. -->
    <div class="rest" :class="{ room: level }">
      <NewAchievements v-if="haul.achievements.length" :ids="haul.achievements" />
      <p v-else-if="haul.got < haul.worth.total" class="why">That’s all the sticks for today. Your games still count.</p>
      <p v-else class="why"><template v-for="([sticks, what], i) in why" :key="what">{{ i ? ', ' : '' }}<b>{{ sticks }}</b> for {{ what }}</template></p>
      <button v-if="boxes.length" type="button" class="found" @click="unboxing = boxes[0]"><FindBox :game="boxes[0]!" :count="boxes.length" /><span><i>Something rattles.</i> <b>Open it</b></span></button>
    </div>
    <p v-if="!level && open" class="keep"><MatchStick lit /><span>A box{{ found ? ',' : ' and' }} {{ waiting }} {{ waiting === 1 ? 'stick' : 'sticks' }}{{ found ? ` and ${found} ${found === 1 ? 'achievement' : 'achievements'}` : '' }} are waiting in this browser. <button type="button" @click="door = 'new'">Make an account</button> to keep them.</span></p>
  </section>
</template>

<style scoped>
.haul {
  --level: 32px;
  width: 100%;
  max-width: 460px;
  margin-block: 18px;
  padding: 14px 16px;
  text-align: left;
  background: var(--color-stage-panel);
  color: var(--color-stage-text);
  border: 1px solid var(--color-stage-line);
  border-radius: 4px;
}
.haul.center {
  margin-inline: auto;
}
.haul p {
  margin: 0;
}
.haul .sum {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 17px;
  line-height: 1.2;
}
.sum b {
  font: 400 26px/1.1 var(--font-display);
  color: var(--color-sulphur);
  white-space: nowrap;
}
.sum span {
  margin-left: auto;
  font-family: var(--font-label);
  text-align: right;
  color: var(--color-stage-dim);
}
.tray {
  display: flex;
  justify-content: center;
  height: 62px;
  margin-top: 10px;
  padding: 25px 10px 0;
  overflow: hidden;
  background: linear-gradient(#0000004d, #0000 12px), var(--color-tray);
  border: solid #fdfaf0;
  border-width: 0 5px 6px;
}
.tray :deep(.match) {
  flex: 0 1 16px;
  min-width: 0;
  width: 0;
  height: 72px;
}
.tray .none {
  opacity: 0.2;
}
.rest {
  margin-top: 9px;
}
.rest.room {
  display: grid;
  align-content: center;
  height: 60px;
  overflow: hidden;
}
.rest.room:has(.found) {
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
}
.found {
  --box: 62px;
  display: flex;
  align-items: center;
  gap: 18px;
  height: 60px;
  padding: 4px 4px 4px 6px;
  font: 500 17px/1.15 var(--font-label);
  text-align: left;
  color: var(--color-stage-text);
  animation: arrive 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.2) 0.9s backwards;
}
.found > span:last-child {
  width: 76px;
}
.found b {
  white-space: nowrap;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.found i {
  font-style: normal;
}
/* A narrow phone needs the room for what stands beside it. */
@media (max-width: 379px) {
  .found {
    gap: 8px;
  }
  .found > span:last-child {
    width: auto;
  }
  .found i {
    display: none;
  }
}
.found:hover :deep(.find-box) {
  animation: rattle 0.3s linear infinite;
}
@keyframes arrive {
  from {
    opacity: 0;
    transform: translateX(30px) rotate(8deg);
  }
}
@keyframes rattle {
  25% {
    rotate: -3deg;
  }
  75% {
    rotate: 3deg;
  }
}
.haul .why {
  font: 500 17px/1.3 var(--font-label);
  color: var(--color-stage-dim);
}
.why b {
  color: var(--color-stage-text);
}
.haul .keep {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--color-stage-line);
  font-size: 17px;
  line-height: 1.3;
}
.keep :deep(.match) {
  width: 10px;
  height: 42px;
  margin-top: 12px;
}
.keep button {
  padding-block: 4px;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 4px;
}
/* A phone on its side has no room for the drawer. */
@media (max-height: 480px) {
  .haul {
    margin-block: 8px;
    padding: 8px 12px;
  }
  .tray {
    display: none;
  }
}
</style>
