<script setup lang="ts">
withDefaults(defineProps<{
  title: string
  text?: string
  open?: boolean
  canRestart?: boolean
  inRoom?: boolean
  againLabel?: string
  againIcon?: string
  againDisabled?: boolean
  setupLabel?: string
  nextLabel?: string
}>(), {
  text: undefined,
  open: false,
  canRestart: false,
  inRoom: false,
  againLabel: 'Play again',
  againIcon: 'mdi:replay',
  againDisabled: false,
  setupLabel: 'Change field',
  nextLabel: undefined
})

const emit = defineEmits<{ again: []; setup: []; exit: []; next: [] }>()
</script>

<template>
  <PlayCard over :title="title">
    <p v-if="text">{{ text }}</p>
    <slot />
    <template v-if="open" #actions>
      <Button v-if="nextLabel" icon="mdi:sword-cross" @click="emit('next')">{{ nextLabel }}</Button>
      <template v-else>
        <NextUp />
        <Button variant="line" @click="emit('exit')">Leave</Button>
      </template>
    </template>
    <template v-else #actions>
      <Button v-if="canRestart" :icon="againIcon" :disabled="againDisabled" @click="emit('again')">{{ againLabel }}</Button>
      <Button variant="line" @click="emit('setup')">{{ inRoom ? 'Back to the room' : setupLabel }}</Button>
      <Button v-if="!inRoom" variant="line" @click="emit('exit')">Leave</Button>
    </template>
  </PlayCard>
</template>
