<script setup lang="ts">
withDefaults(defineProps<{
  asking: boolean
  code?: string
  opening: boolean
  problem?: string
  icon: string
  joinTitle: string
  openTitle?: string
  openLabel?: string
  prompt?: string
  loading: string
  inputId?: string
}>(), {
  code: undefined,
  problem: undefined,
  openTitle: 'Open a room',
  openLabel: 'Open the room',
  prompt: 'What’s your name?',
  inputId: 'guest'
})
const name = defineModel<string>('name', { required: true })
const emit = defineEmits<{ enter: []; retry: [] }>()
</script>

<template>
  <div class="door">
    <form v-if="asking" class="sheet" @submit.prevent="emit('enter')">
      <h2>{{ code ? joinTitle : openTitle }}</h2>
      <label :for="inputId">{{ prompt }}</label>
      <input :id="inputId" v-model="name" class="text-field" maxlength="20" required autocomplete="nickname">
      <Button type="submit" size="lg" :icon="icon" :disabled="opening">{{ code ? `Join ${code}` : openLabel }}</Button>
      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    </form>
    <div v-else class="sheet">
      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      <p v-else>{{ loading }}</p>
      <Button v-if="problem" @click="emit('retry')">Try again</Button>
    </div>
  </div>
</template>

<style scoped>
.door {
  display: grid;
  place-items: center;
  height: 100%;
  padding: 16px;
}
.sheet {
  display: grid;
  gap: 14px;
  width: min(100%, 420px);
}
h2 {
  font-size: clamp(32px, 9cqw, 48px);
}
.problem {
  padding: 12px 16px;
  color: var(--color-ink);
  background: var(--color-paper);
  border-left: 10px solid var(--color-match);
}
</style>
