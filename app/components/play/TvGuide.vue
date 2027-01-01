<script setup lang="ts">
/** In the TV's window while it is still on the laptop: how to get it onto the TV. */
const emit = defineEmits<{ full: [screen?: Screen] }>()

interface Details { screens: Screen[]; currentScreen: Screen }
type Wide = Window & { getScreenDetails?: () => Promise<Details> }

/** Is there a second display? Undefined when the browser doesn't tell. */
const second = ref<boolean>()
const sends = ref(false)
const refused = ref(false)
const look = () => {
  second.value = (screen as Screen & { isExtended?: boolean }).isExtended
}
onMounted(() => {
  sends.value = 'getScreenDetails' in window
  look()
  // Chrome reports a display that comes or goes here; the others don't know.
  ;(screen as unknown as EventTarget).addEventListener?.('change', look)
})
onBeforeUnmount(() => (screen as unknown as EventTarget).removeEventListener?.('change', look))

async function send() {
  try {
    const { screens, currentScreen } = await (window as Wide).getScreenDetails!(), tv = screens.find(one => one !== currentScreen)
    if (tv) return emit('full', tv)
    second.value = false
  } catch {
    refused.value = true
  }
}
</script>

<template>
  <aside class="guide" data-on="paper" aria-label="Put this window on the TV">
    <div>
      <h2>{{ second === false ? 'Connect your TV first' : 'Put this window on the TV' }}</h2>
      <p v-if="second !== true">On a Mac: Control Center, Screen Mirroring, your TV, then <b>Use As Separate Display</b>. On Windows: press Win and K, pick your TV, then choose <b>Extend</b>.</p>
      <p v-if="second && sends && !refused">Your browser may ask if it can use your other screen. After that, click back in the game on your laptop.</p>
      <p v-else-if="second !== false">Drag this window to the TV and click Full screen. After that, click back in the game on your laptop.</p>
    </div>
    <Button v-if="second && sends && !refused" icon="mdi:television-play" @click="send">Show it on the TV</Button>
    <Button v-else-if="second !== false" icon="mdi:fullscreen" @click="emit('full')">Full screen</Button>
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
.guide > div {
  flex: 1 1 380px;
}
h2 {
  font-size: 22px;
}
p {
  margin-top: 4px;
  max-width: 72ch;
}
</style>
