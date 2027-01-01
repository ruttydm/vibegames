<script setup lang="ts">
import { screenLabel, shouldAskWhichScreen, type DetailedScreen } from '~/utils/screen'

/** In the TV's window while it is still on the laptop: how to get it onto the TV. */
const emit = defineEmits<{ full: [screen?: DetailedScreen]; hide: [] }>()

const { extended, candidates, requestScreens } = useBigScreen()
const sends = ref(false)
const refused = ref(false)
const choosing = ref(false)

const second = computed(() => extended.value)
const multiple = computed(() => candidates.value.length > 1 && (choosing.value || shouldAskWhichScreen(candidates.value)))
const primaryLabel = computed(() => {
  const name = candidates.value[0]?.label?.trim()
  return name ? `Show on ${name}` : 'Show it on the TV'
})

onMounted(() => {
  sends.value = 'getScreenDetails' in window
})

async function send() {
  try {
    const list = await requestScreens()
    if (!list?.length) return
    if (shouldAskWhichScreen(list)) {
      choosing.value = true
      return
    }
    emit('full', list[0])
  } catch {
    refused.value = true
  }
}
</script>

<template>
  <aside class="guide" data-on="paper" aria-label="Put this window on the TV">
    <div>
      <h2>{{ second === false ? 'Connect your TV first' : multiple ? 'Which screen is your TV?' : 'Put this window on the TV' }}</h2>
      <p v-if="second !== true">On a Mac: Control Center, Screen Mirroring, your TV, then <b>Use As Separate Display</b>. On Windows: press Win and K, pick your TV, then choose <b>Extend</b>.</p>
      <p v-if="multiple">Pick your TV below, or drag this window there. After that, click back in the game on your laptop.</p>
      <p v-else-if="second && sends && !refused">{{ candidates.length ? 'Move this window to your TV, or drag it there yourself. After that, click back in the game on your laptop.' : 'Your browser may ask if it can use your other screen. After that, click back in the game on your laptop.' }}</p>
      <p v-else-if="second !== false">Drag this window to the TV and click Full screen. After that, click back in the game on your laptop.</p>
    </div>
    <div class="actions">
      <template v-if="multiple">
        <Button icon="mdi:television-play" @click="emit('full', candidates[0])">{{ screenLabel(candidates[0]!, 0) }}</Button>
        <Button v-for="(one, i) in candidates.slice(1)" :key="i" variant="line" icon="mdi:television" @click="emit('full', one)">{{ screenLabel(one, i + 1) }}</Button>
      </template>
      <Button v-else-if="second && sends && !refused" icon="mdi:television-play" @click="send">{{ primaryLabel }}</Button>
      <Button v-else-if="second !== false" icon="mdi:fullscreen" @click="emit('full')">Full screen</Button>
      <Button variant="line" icon="mdi:close" @click="emit('hide')">Hide</Button>
    </div>
  </aside>
</template>

<style scoped>
.guide {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 28px;
  padding: 14px 18px;
  background: var(--color-stage-panel);
  border-bottom: 1px solid var(--color-stage-line);
}
.guide > div:first-child {
  flex: 1 1 380px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
h2 {
  font-size: 22px;
}
p {
  margin-top: 4px;
  max-width: 72ch;
}
</style>
