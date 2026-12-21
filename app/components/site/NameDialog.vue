<script setup lang="ts">
const { playerName, isEditingName, setPlayerName, randomizeName, toggleEdit, closeEdit } = usePlayer()
const draft = ref('')
const open = computed({
  get: () => isEditingName.value,
  set: on => on ? toggleEdit() : closeEdit()
})
watch(open, () => {
  draft.value = playerName.value
})

function save() {
  setPlayerName(draft.value)
  closeEdit()
}
function shuffle() {
  randomizeName()
  draft.value = playerName.value
}
</script>

<template>
  <Dialog v-model="open" title="What should we call you?">
    <form @submit.prevent="save">
      <label for="player-name">Player name</label>
      <input id="player-name" v-model="draft" autofocus class="text-field" maxlength="20" autocomplete="off" required aria-describedby="player-hint">
      <p id="player-hint">Other players see this in shared rooms. It lasts until you close the tab.</p>
      <div class="actions">
        <Button type="submit" icon="mdi:check">Save name</Button>
        <Button variant="line" icon="mdi:dice-3" @click="shuffle">Surprise me</Button>
      </div>
    </form>
  </Dialog>
</template>

<style scoped>
label {
  display: block;
  font-weight: 700;
  margin-bottom: 6px;
}
p {
  font-size: 16px;
  margin: 8px 0 22px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
</style>
