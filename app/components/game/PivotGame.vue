<script setup lang="ts">
import PivotRoomStage from '~/games/pivot/PivotRoomStage.vue'
import { mountPivot, type PivotHandle } from '~/games/pivot/director'

const props = defineProps<{ isFullscreen?: boolean }>()
const emit = defineEmits<{ fullscreen: []; score: [score: number | undefined]; exit: [] }>()

const route = useRoute()
const isRoom = computed(() => !!(route.query.create || route.query.join))

const { isMuted } = useAudio()
const host = ref<HTMLElement>()
let handle: PivotHandle | undefined

onMounted(() => {
  emit('score', undefined)
  if (isRoom.value || !host.value) return
  handle = mountPivot(host.value, {
    muted: isMuted.value,
    requestFullscreen: () => {
      if (!props.isFullscreen) emit('fullscreen')
    }
  })
})

watch(isMuted, (muted) => {
  handle?.setMuted(muted)
})

onBeforeUnmount(() => {
  handle?.dispose()
  handle = undefined
  emit('score', undefined)
})
</script>

<template>
  <PivotRoomStage
    v-if="isRoom"
    :is-fullscreen="isFullscreen"
    @fullscreen="emit('fullscreen')"
    @score="emit('score', $event)"
    @exit="emit('exit')"
  />
  <div v-else ref="host" class="pivot-stage" />
</template>

<style scoped>
.pivot-stage {
  position: relative;
  width: 100%;
  height: 100%;
}
</style>
