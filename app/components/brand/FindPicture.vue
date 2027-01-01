<script setup lang="ts">
import type { Picture } from '~/finds/ink'
import { loadPicture } from '~/finds/load'
import { paint } from '~/finds/paint'

/** A picture with the finds somebody has in their places, and a hole for each of the others. A complete one moves. */
const props = defineProps<{ id: string; title: string; have: readonly string[]; /** It just came out of a box: watch it land */ fresh?: string }>()
const picture = shallowRef<Picture>()
const el = ref<SVGElement>()
const inside = computed(() => picture.value && paint(picture.value, id => props.have.includes(id)))
let eye: IntersectionObserver | undefined
async function load() {
  eye?.disconnect()
  const { id } = props, found = await loadPicture(id)
  if (id === props.id) picture.value = found
}
function land() {
  el.value?.querySelector(`[data-find="${props.fresh}"] > *`)?.parentElement?.classList.add('fresh')
}
watch(() => props.id, load)
watch([inside, () => props.fresh], () => props.fresh && land(), { flush: 'post' })
// A page with all pictures only fetches the ones you get to see.
onMounted(() => {
  eye = new IntersectionObserver(([seen]) => {
    if (seen?.isIntersecting) void load()
  }, { rootMargin: '300px' })
  eye.observe(el.value!)
})
onBeforeUnmount(() => eye?.disconnect())
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -- our own drawings, without a word from a player -->
  <svg ref="el" class="find-picture" viewBox="0 0 960 600" role="img" :aria-label="`${title}: ${have.length} of 12 finds`" v-html="inside" />
</template>

<style scoped>
.find-picture {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 1.6;
  background: #151a2e1f;
}
.find-picture :deep(.fresh) {
  animation: land 0.55s cubic-bezier(0.2, 0.9, 0.3, 1.2) 0.25s backwards;
  transform-box: fill-box;
  transform-origin: center;
}
@keyframes land {
  from {
    opacity: 0;
    scale: 1.8;
    translate: 0 -70px;
  }
}
/* A complete picture comes to life. Parts of a find only move with it. */
.find-picture:has(.mv-on) :deep([class*='mv-']) {
  animation: 3.2s ease-in-out infinite alternate both;
}
.find-picture :deep(g:nth-of-type(3n) .mv-on) {
  animation-duration: 2.3s !important;
}
.find-picture:has(.mv-on) :deep(.mv-sway) {
  animation-name: sway;
}
.find-picture:has(.mv-on) :deep(.mv-bob) {
  animation-name: bob;
}
.find-picture:has(.mv-on) :deep(.mv-hop) {
  animation: hop 4.1s ease-out infinite;
}
.find-picture:has(.mv-on) :deep(.mv-turn) {
  animation: turn 9s linear infinite;
}
.find-picture:has(.mv-on) :deep(.mv-puff) {
  animation: puff 2.6s ease-out infinite;
}
.find-picture:has(.mv-on) :deep(.mv-blink) {
  animation: blink 2.9s steps(1) infinite;
}
.find-picture:has(.mv-on) :deep(.mv-flick) {
  animation: flick 2.2s ease-in-out infinite;
}
@keyframes sway {
  from {
    transform: rotate(-2.5deg);
  }
  to {
    transform: rotate(2.5deg);
  }
}
@keyframes bob {
  from {
    transform: translateY(-3px) rotate(-1deg);
  }
  to {
    transform: translateY(3px) rotate(1deg);
  }
}
@keyframes hop {
  0%,
  72%,
  88%,
  100% {
    transform: none;
  }
  80% {
    transform: translateY(-9px) scale(0.98, 1.03);
  }
  94% {
    transform: translateY(-4px);
  }
}
@keyframes turn {
  to {
    transform: rotate(360deg);
  }
}
@keyframes puff {
  from {
    transform: translateY(4px);
    opacity: 0;
  }
  40% {
    opacity: 1;
  }
  to {
    transform: translateY(-7px);
    opacity: 0;
  }
}
@keyframes blink {
  82% {
    opacity: 0;
  }
  90% {
    opacity: 1;
  }
}
@keyframes flick {
  0%,
  70%,
  100% {
    transform: none;
  }
  80% {
    transform: rotate(-9deg);
  }
  90% {
    transform: rotate(6deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .find-picture :deep([class*='mv-']),
  .find-picture :deep(.fresh) {
    animation: none !important;
  }
}
</style>
