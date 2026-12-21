<script setup lang="ts">
const { lobbies, error, fetchLobbies, subscribeToLobbies } = useLobbies()
onMounted(() => {
  fetchLobbies()
  subscribeToLobbies()
})
</script>

<template>
  <div aria-live="polite">
    <ul v-if="lobbies.length">
      <li v-for="room in lobbies" :key="room.id">
        <span class="seats" aria-hidden="true">
          <MatchStick v-for="i in room.maxPlayers" :key="i" :lit="i <= room.players" :class="{ free: i > room.players }" />
        </span>
        <span class="what"><b>{{ room.gameName }}</b> {{ room.players }} of {{ room.maxPlayers }} players</span>
        <Button v-if="room.players < room.maxPlayers" :to="'/games/snake?join=' + room.id" variant="line">Join {{ room.id }}</Button>
        <span v-else>Full</span>
      </li>
    </ul>
    <p v-else-if="error">We couldn’t load the open rooms. Reload the page to try again.</p>
    <p v-else>Nobody is waiting right now. Open a Snake room and it shows up here for anyone to join.</p>
  </div>
</template>

<style scoped>
ul {
  margin-top: 12px;
}
li {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 18px;
  padding-block: 12px;
  border-bottom: 2px solid var(--on);
}
li:first-child {
  border-top: 2px solid var(--on);
}
.seats {
  display: flex;
  gap: 5px;
  height: 46px;
  padding-top: 14px;
}
.free {
  opacity: 0.35;
}
.what {
  flex: 1;
  min-width: 12ch;
}
.what b {
  display: block;
}
p {
  margin-top: 10px;
  max-width: 44ch;
}
</style>
