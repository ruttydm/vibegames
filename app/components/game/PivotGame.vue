<script setup lang="ts">
import { mountPivot, type PivotHandle } from '~/games/pivot/director'

const props = defineProps<{ isFullscreen?: boolean }>()
const emit = defineEmits<{ fullscreen: []; exit: [] }>()

const { isMuted } = useAudio()
const host = ref<HTMLElement>()
let handle: PivotHandle | undefined

onMounted(() => {
  if (!host.value) return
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
})
</script>

<template>
  <div ref="host" class="pivot-stage" />
</template>
