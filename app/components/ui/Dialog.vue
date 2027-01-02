<script setup lang="ts">
const open = defineModel<boolean>({ required: true })
defineProps<{ title: string; wide?: boolean }>()
const el = ref<HTMLDialogElement>()
const id = useId()

// The native element brings the focus trap, Escape and focus return.
watch(open, (on) => {
  if (on) el.value?.showModal()
  else el.value?.close()
}, { flush: 'post' })
</script>

<template>
  <dialog ref="el" :aria-labelledby="id" class="dialog" data-on="sheet" :class="{ wide }" @close="open = !!el?.open" @click.self="open = false">
    <div class="body">
      <h2 :id="id">{{ title }}</h2>
      <button class="close" aria-label="Close" @click="open = false"><Icon name="mdi:close" /></button>
      <slot />
    </div>
  </dialog>
</template>

<style scoped>
dialog {
  margin: auto;
  width: min(440px, calc(100vw - 32px));
  background: var(--sheet);
  color: var(--on);
  border: 2px solid var(--line);
  border-radius: 12px;
}
dialog.wide {
  width: min(660px, calc(100vw - 32px));
}
dialog::backdrop {
  background: #151a2ecc;
}
dialog[open] {
  animation: drop 0.22s cubic-bezier(0.2, 0.9, 0.3, 1);
}
@keyframes drop {
  from {
    transform: translateY(-24px);
    opacity: 0;
  }
}
.body {
  position: relative;
  padding: 28px;
}
h2 {
  font-size: 26px;
  margin: 0 48px 20px 0;
}
.close {
  position: absolute;
  top: 18px;
  right: 18px;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  font-size: 26px;
}
</style>
