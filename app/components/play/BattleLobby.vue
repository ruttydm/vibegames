<script setup lang="ts">
import type { RoomState } from '~/games/battle'

/** Who is in a battle with a code. A public match has its own lobby. */
const props = defineProps<{ room: RoomState; slug: string; title: string; left: number; inks: string[]; rule: string }>()
const { copied, invite } = useInvite()
const { place, roomy, open } = useBigScreen()
const { ticket, active } = useNight()
const pass = computed(() => ticket(props.room.code))
const host = location.host
const share = () => invite(`Play ${props.title} with me`, location.origin + pass.value.path)
</script>

<template>
  <MatchLobby v-if="room.open" :open="room.open" :slug="slug" :title="title" :left="left" :people="room.people" :you="room.you" :inks="inks" :rule="rule" />
  <div v-else class="lobby">
    <p class="dim">{{ active ? 'One code for the whole evening' : 'Room code' }}</p>
    <p class="code">{{ pass.code }}</p>
    <ul>
      <li v-for="(person, i) in room.people" :key="person.id">
        <i :style="{ background: inks[i] }" />
        {{ person.name }}{{ person.id === room.you ? ' (you)' : '' }}
        <span v-if="person.id === room.host">Host</span><WornBy :id="person.id" />
      </li>
    </ul>
    <Button variant="line" :icon="copied ? 'mdi:check' : 'mdi:link-variant'" @click="share">{{ copied ? 'Link copied' : 'Share invite link' }}</Button>
    <template v-if="place">
      <Button v-if="roomy" variant="line" :icon="room.screens ? 'mdi:television-play' : 'mdi:television'" @click="open">{{ room.screens ? 'Add another TV' : 'Add a TV' }}</Button>
      <p class="dim small" role="status">{{ room.screens ? 'Your TV is in the room and shows the whole battle.' : roomy ? 'Play here and watch the whole battle on the TV, with AirPlay or a cable.' : `Want it on a TV too? Open ${host}/tv there and type this code.` }}</p>
    </template>
  </div>
</template>

<style scoped>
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
.code {
  font: 400 46px/1.1 var(--font-code, var(--font-display));
  white-space: nowrap;
  user-select: all;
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
li span + .worn {
  margin-left: 0;
}
i {
  flex: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
}
</style>
