<script setup lang="ts">
import { roomPath } from '~/catalog/rooms'

/** One field for every kind of room code. */
withDefaults(defineProps<{ example?: string }>(), { example: 'SNAK-7Q2B' })
const code = ref('')
const error = ref('')
const id = useId()

function join() {
  const path = roomPath(code.value)
  error.value = path ? '' : 'That doesn’t look like a room code. Copy it exactly as your friend sees it, for example SNAK-7Q2B.'
  if (path) return navigateTo(path)
}
</script>

<template>
  <form novalidate @submit.prevent="join">
    <label :for="id">Room code</label>
    <div class="row">
      <input
        :id="id"
        v-model="code"
        class="text-field"
        maxlength="12"
        :placeholder="example"
        autocomplete="off"
        autocapitalize="characters"
        spellcheck="false"
        :aria-invalid="!!error"
        :aria-describedby="error ? id + '-error' : undefined"
        @input="error = ''"
      >
      <Button type="submit" icon="mdi:login">Join</Button>
    </div>
    <p v-if="error" :id="id + '-error'" role="alert">{{ error }}</p>
  </form>
</template>

<style scoped>
label {
  display: block;
  font-weight: 700;
  margin-bottom: 6px;
}
.row {
  display: flex;
  gap: 10px;
  max-width: 440px;
}
.text-field {
  min-width: 0;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
p {
  margin-top: 10px;
  max-width: 46ch;
  font-weight: 600;
}
</style>
