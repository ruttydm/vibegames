<script setup lang="ts">
/** A recovery code, shown this one time. */
const props = defineProps<{ code: string }>()
defineEmits<{ kept: [] }>()
const copied = ref(false)
async function copy() {
  copied.value = await navigator.clipboard?.writeText(props.code).then(() => true, () => false) ?? false
}
</script>

<template>
  <div>
    <p>This is your recovery code. If you ever lose your passkey or password, it lets you back in. We can’t show it again, and we can’t send it: we don’t have your email.</p>
    <output class="code">{{ code }}</output>
    <div class="actions">
      <Button icon="mdi:check" @click="$emit('kept')">I have it</Button>
      <Button variant="line" :icon="copied ? 'mdi:check' : 'mdi:content-copy'" @click="copy">{{ copied ? 'Copied' : 'Copy' }}</Button>
    </div>
  </div>
</template>

<style scoped>
p {
  margin: 0 0 16px;
  max-width: 52ch;
}
.code {
  display: block;
  padding: 16px 6px;
  border: 2px dashed;
  border-radius: 4px;
  font: 700 clamp(18px, 5.6vw, 26px)/1.2 ui-monospace, monospace;
  white-space: nowrap;
  text-align: center;
  user-select: all;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 18px;
}
</style>
