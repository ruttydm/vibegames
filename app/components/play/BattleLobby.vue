<script setup lang="ts">
import type { RoomState } from '~/games/battle'

/** Who is in, and when it starts. Both the public battle and a room with a code. */
const props = defineProps<{ room: RoomState; slug: string; title: string; left: number; inks: string[]; rule: string }>()
const { copied, invite } = useInvite()
const { place, roomy, open } = useBigScreen()
const { ticket, active } = useNight()
const pass = computed(() => ticket(props.room.code))
const host = location.host
const share = () => invite(`Play ${props.title} with me`, location.origin + (props.room.open ? `/games/${props.slug}?join=${props.room.code}` : pass.value.path))
</script>

<template>
  <div class="lobby">
    <template v-if="room.open">
      <h2>{{ room.open.name }}</h2>
      <p class="dim">{{ room.open.about.charAt(0).toUpperCase() + room.open.about.slice(1) }}. {{ rule }}</p>
      <p class="clock" role="timer">Starts in <b>{{ left }}</b> s</p>
      <h3>{{ room.people.length }} {{ room.people.length === 1 ? 'player' : 'players' }} in</h3>
    </template>
    <template v-else>
      <p class="dim">{{ active ? 'One code for the whole evening' : 'Room code' }}</p>
      <p class="code">{{ pass.code }}</p>
    </template>
    <ul>
      <li v-for="(person, i) in room.people" :key="person.id">
        <i :style="{ background: inks[i] }" />
        {{ person.name }}{{ person.id === room.you ? ' (you)' : '' }}
        <span v-if="!room.open && person.id === room.host">Host</span>
      </li>
    </ul>
    <Button variant="line" :icon="copied ? 'mdi:check' : 'mdi:link-variant'" @click="share">{{ copied ? 'Link copied' : room.open ? 'Bring a friend' : 'Share invite link' }}</Button>
    <template v-if="place">
      <Button v-if="roomy" variant="line" :icon="room.screens ? 'mdi:television-play' : 'mdi:television'" @click="open">{{ room.screens ? 'Add another TV' : 'Add a TV' }}</Button>
      <p class="dim small" role="status">{{ room.screens ? 'Your TV is in the room and shows the whole battle.' : roomy ? 'Play here and watch the whole battle on the TV, with AirPlay or a cable.' : `Want it on a TV too? Open ${host}/tv there and type this code.` }}</p>
    </template>
  </div>
</template>

<style scoped>
h2 {
  font-size: clamp(28px, 3vw, 42px);
}
h3 {
  font-size: 20px;
}
.dim {
  color: var(--color-stage-dim);
}
.lobby > .btn {
  margin: 10px 10px 0 0;
}
.small {
  margin-top: 10px;
  max-width: 44ch;
}
h2 + .dim {
  margin-top: 10px;
}
.code {
  font: 400 46px/1.1 var(--font-display);
  white-space: nowrap;
  user-select: all;
}
.clock {
  margin-block: 18px;
  font-size: 22px;
}
.clock b {
  display: inline-block;
  min-width: 2ch;
  text-align: right;
  font: 400 46px/1.1 var(--font-display);
  font-variant-numeric: tabular-nums;
  color: var(--color-sulphur);
}
ul {
  margin-block: 16px;
}
li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-block: 7px;
  border-top: 1px solid var(--color-stage-line);
  overflow-wrap: anywhere;
}
li span {
  margin-left: auto;
  color: var(--color-stage-dim);
}
i {
  flex: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
}
</style>
