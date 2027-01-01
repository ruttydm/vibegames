<script setup lang="ts">
import { enough } from '~/utils/night'

/** Tonight's way on: call for the next game. `big` is the button on a result, otherwise it sits in the bar. */
defineProps<{ big?: boolean }>()
const { night, me, tv, done } = useNight()
const here = computed(() => night.value?.guests.filter(({ on }) => on) ?? [])
const calls = computed(() => here.value.filter(({ done }) => done).length)
const need = computed(() => enough(here.value.length))
const on = computed(() => night.value?.phase === 'play')
const title = computed(() => tv.value || need.value < 2 ? 'Stop this game and vote for the next one' : `Vote for the next game as soon as ${need.value} of you want to`)
function press(event: MouseEvent) {
  if (event.detail) (event.currentTarget as HTMLElement).blur()
  done()
}
</script>

<template>
  <template v-if="on">
    <Button v-if="big" :variant="me?.done ? 'solid' : 'line'" :icon="me?.done ? 'mdi:check' : 'mdi:vote'" :title="title" @click="done">{{ me?.done ? `Waiting for the others (${calls} of ${need})` : calls ? `Next game (${calls} of ${need})` : 'Next game' }}</Button>
    <button v-else class="next" :class="{ on: me?.done }" :aria-pressed="tv ? undefined : !!me?.done" :title="title" @click="press">
      <Icon name="mdi:vote" /> <span class="word">Next game</span><span v-if="calls">{{ calls }}/{{ need }}</span>
    </button>
  </template>
</template>

<style scoped>
.next {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 44px;
  height: 44px;
  padding-inline: 10px 12px;
  font-weight: 700;
  border-radius: 4px;
  white-space: nowrap;
}
.next:hover,
.on {
  color: var(--color-sulphur);
}
.iconify {
  font-size: 24px;
}
@media (max-width: 760px) {
  .word {
    position: absolute;
    clip-path: inset(50%);
  }
}
</style>
