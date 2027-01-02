<script setup lang="ts">
withDefaults(defineProps<{
  title: string
  code?: string
  qr: string
  address: string
  alt?: string
  solid?: boolean
  share?: boolean
}>(), {
  code: undefined,
  alt: 'QR code to join this room',
  solid: false,
  share: true
})
const { copied, invite } = useInvite()
</script>

<template>
  <section class="ticket" data-on="ink">
    <slot name="before" />
    <img v-if="qr" :src="qr" width="480" height="480" :alt="alt">
    <p class="code">{{ code }}</p>
    <Button v-if="share" :variant="solid ? 'solid' : 'line'" icon="mdi:share-variant" @click="invite(title, address)">{{ copied ? 'Copied' : 'Send the link' }}</Button>
    <slot />
  </section>
</template>

<style scoped>
.ticket {
  display: grid;
  justify-items: center;
  align-self: start;
  gap: 10px;
  padding: 16px;
  color: var(--color-ink);
  background: var(--color-paper);
  border-radius: 4px;
  text-align: center;
}
.ticket img {
  width: min(100%, 220px);
  height: auto;
}
.code {
  font: 400 clamp(28px, 3cqw, 40px)/1 var(--font-display);
  white-space: nowrap;
  user-select: all;
}
</style>
